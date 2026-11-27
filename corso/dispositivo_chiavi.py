"""Verifica di una firma ECDSA P-256 / SHA-256 (DISPOSITIVO-SEGNALAZIONI, 27/11/2026), in Python puro.

Ripresa dall'aritmetica di CWEG (server/device_keys.py, in produzione): prende una chiave PUBBLICA, un messaggio e
una firma e dice si' o no. Non genera le chiavi dei tester (le genera il browser, non esportabili, ed e' tutto il
punto: corso/dispositivo.py e il blocco DISPOSITIVO-SEGNALAZIONI di webapp/app.js) e non conserva niente.

Perche' senza librerie: la verifica e' una moltiplicazione scalare e un confronto; aggiungere `cryptography` vorrebbe
dire una ruota binaria in piu' su Render gratuito. La prova (tests/test_dispositivo.py) la confronta con il vettore
noto della RFC 6979 (A.2.5, P-256, SHA-256, messaggio «sample») e con firme vere di WebCrypto (browser simulato e
Chrome vero dei collaudi).

Formati (quelli di WebCrypto, senza ambiguita' di codifica):
  - chiave pubblica: i 65 byte 0x04 || X || Y di exportKey('raw'), in base64url;
  - firma: i 64 byte R || S di crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}), in base64url (non DER).
Non a tempo costante, e non serve: qui passano solo chiavi pubbliche e firme gia' pubbliche.

`firma_di_prova` e `nuova_coppia_di_prova` esistono SOLO per le prove e per gli strumenti che simulano un browser
(misura delle fughe, prova del riavvio): il server non firma mai nulla e non vede mai una chiave privata di un tester.
"""
from __future__ import annotations

import base64
import hashlib
import secrets
from typing import Optional, Tuple

# La curva P-256 (NIST FIPS 186-4, secp256r1): costanti pubbliche della norma, non scelte di questo progetto.
_P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff
_A = _P - 3
_B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b
_N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
_GX = 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296
_GY = 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5

BYTE_COORDINATA = 32
BYTE_CHIAVE = 1 + 2 * BYTE_COORDINATA  # 0x04 + X + Y
BYTE_FIRMA = 2 * BYTE_COORDINATA  # R + S
PREFISSO_NON_COMPRESSO = 0x04
ALGORITMO = "ECDSA-P256-SHA256"  # nome dichiarato a server e shell (risposta della sfida)


class ErroreChiave(ValueError):
    """Chiave o firma malformata: non un «no» della verifica, ma «non e' nemmeno una firma» (client rotto o
    messaggio manomesso). Chi chiama lo tratta come un rifiuto e lo distingue nel motivo."""


def b64u_codifica(grezzi: bytes) -> str:
    return base64.urlsafe_b64encode(grezzi).decode("ascii").rstrip("=")


def b64u_decodifica(testo: str) -> bytes:
    """Tollerante solo sul riempimento («=»), severa su tutto il resto."""
    if not isinstance(testo, str) or not testo.strip():
        raise ErroreChiave("stringa base64url vuota o non testuale")
    pulito = testo.strip()
    if any(c not in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_=" for c in pulito):
        raise ErroreChiave("carattere fuori dall'alfabeto base64url")
    try:
        return base64.urlsafe_b64decode(pulito.rstrip("=") + "=" * ((-len(pulito.rstrip("="))) % 4))
    except Exception as e:  # binascii.Error
        raise ErroreChiave(f"base64url non decodificabile: {e}") from e


# ------------------------------------------------------------ punti in coordinate jacobiane (un solo inverso alla fine)

_Punto = Optional[Tuple[int, int, int]]  # (X, Y, Z); None = punto all'infinito


def _raddoppia(pt: _Punto) -> _Punto:
    if pt is None:
        return None
    x, y, z = pt
    if y == 0:
        return None
    ysq = (y * y) % _P
    s = (4 * x * ysq) % _P
    m = (3 * x * x + _A * pow(z, 4, _P)) % _P
    nx = (m * m - 2 * s) % _P
    ny = (m * (s - nx) - 8 * ysq * ysq) % _P
    return (nx, ny, (2 * y * z) % _P)


def _somma(p1: _Punto, p2: _Punto) -> _Punto:
    if p1 is None:
        return p2
    if p2 is None:
        return p1
    x1, y1, z1 = p1
    x2, y2, z2 = p2
    u1 = (x1 * pow(z2, 2, _P)) % _P
    u2 = (x2 * pow(z1, 2, _P)) % _P
    s1 = (y1 * pow(z2, 3, _P)) % _P
    s2 = (y2 * pow(z1, 3, _P)) % _P
    if u1 == u2:
        return _raddoppia(p1) if s1 == s2 else None
    h = (u2 - u1) % _P
    r = (s2 - s1) % _P
    h2 = (h * h) % _P
    h3 = (h * h2) % _P
    u1h2 = (u1 * h2) % _P
    nx = (r * r - h3 - 2 * u1h2) % _P
    ny = (r * (u1h2 - nx) - s1 * h3) % _P
    return (nx, ny, (h * z1 * z2) % _P)


def _moltiplica(pt: _Punto, scalare: int) -> _Punto:
    if pt is None or scalare % _N == 0:
        return None
    risultato: _Punto = None
    addendo = pt
    k = scalare % _N
    while k:
        if k & 1:
            risultato = _somma(risultato, addendo)
        addendo = _raddoppia(addendo)
        k >>= 1
    return risultato


def _affine(pt: _Punto) -> Optional[Tuple[int, int]]:
    if pt is None:
        return None
    x, y, z = pt
    zinv = pow(z, _P - 2, _P)
    return ((x * zinv * zinv) % _P, (y * pow(zinv, 3, _P)) % _P)


# ------------------------------------------------------------ chiave pubblica

def leggi_chiave(codificata: str) -> Tuple[int, int]:
    """I 65 byte di exportKey('raw') in base64url -> il punto (x, y), VALIDATO (sulla curva, forma non compressa)."""
    grezzi = b64u_decodifica(codificata)
    if len(grezzi) != BYTE_CHIAVE:
        raise ErroreChiave(f"la chiave pubblica deve essere di {BYTE_CHIAVE} byte, trovati {len(grezzi)}")
    if grezzi[0] != PREFISSO_NON_COMPRESSO:
        raise ErroreChiave("la chiave pubblica deve essere in forma non compressa (0x04), come la esporta WebCrypto")
    x = int.from_bytes(grezzi[1:1 + BYTE_COORDINATA], "big")
    y = int.from_bytes(grezzi[1 + BYTE_COORDINATA:], "big")
    if not (0 <= x < _P and 0 <= y < _P):
        raise ErroreChiave("coordinate fuori dal campo della curva")
    if (y * y - (x * x * x + _A * x + _B)) % _P != 0:
        raise ErroreChiave("il punto non sta sulla curva P-256")
    return (x, y)


def impronta_chiave(codificata: str, caratteri: int) -> str:
    """Etichetta corta e non reversibile della chiave (per i documenti e gli strumenti; mai la chiave nei registri)."""
    return hashlib.sha256(codificata.encode("ascii", "ignore")).hexdigest()[:caratteri]


# ------------------------------------------------------------ verifica

def verifica(chiave: str, messaggio: bytes, firma: str) -> bool:
    """La firma `firma` su `messaggio` viene da `chiave`? `messaggio` lo compone il SERVER (mai preso dal client).

    Raises:
        ErroreChiave: chiave o firma non ben formate (chi chiama lo tratta come un rifiuto).
    """
    qx, qy = leggi_chiave(chiave)
    grezzi = b64u_decodifica(firma)
    if len(grezzi) != BYTE_FIRMA:
        raise ErroreChiave(f"la firma deve essere di {BYTE_FIRMA} byte (R || S), trovati {len(grezzi)}")
    r = int.from_bytes(grezzi[:BYTE_COORDINATA], "big")
    s = int.from_bytes(grezzi[BYTE_COORDINATA:], "big")
    if not (0 < r < _N and 0 < s < _N):
        return False
    e = int.from_bytes(hashlib.sha256(messaggio).digest(), "big")
    w = pow(s, _N - 2, _N)
    punto = _affine(_somma(_moltiplica((_GX, _GY, 1), (e * w) % _N), _moltiplica((qx, qy, 1), (r * w) % _N)))
    return punto is not None and punto[0] % _N == r


# ------------------------------------------------------------ SOLO prove e strumenti che simulano un browser

def chiave_pubblica_di(privata: int) -> str:
    x, y = _affine(_moltiplica((_GX, _GY, 1), privata))
    return b64u_codifica(bytes([PREFISSO_NON_COMPRESSO]) + x.to_bytes(BYTE_COORDINATA, "big") + y.to_bytes(BYTE_COORDINATA, "big"))


def nuova_coppia_di_prova() -> tuple[int, str]:
    """(privata, pubblica in base64url): un «browser» delle prove. Mai usata dal server."""
    privata = secrets.randbelow(_N - 1) + 1
    return privata, chiave_pubblica_di(privata)


def firma_di_prova(privata: int, messaggio: bytes, k: int | None = None) -> str:
    """Firma R || S in base64url, come WebCrypto. `k` fisso solo per il vettore noto della prova."""
    e = int.from_bytes(hashlib.sha256(messaggio).digest(), "big")
    while True:
        kk = k if k is not None else secrets.randbelow(_N - 1) + 1
        r = _affine(_moltiplica((_GX, _GY, 1), kk))[0] % _N
        s = (pow(kk, _N - 2, _N) * (e + r * privata)) % _N
        if r and s:
            return b64u_codifica(r.to_bytes(BYTE_COORDINATA, "big") + s.to_bytes(BYTE_COORDINATA, "big"))
        if k is not None:  # pragma: no cover (k del vettore noto: r e s non nulli)
            raise ErroreChiave("k non adatto")
