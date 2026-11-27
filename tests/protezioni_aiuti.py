"""Aiuti comuni alle prove delle protezioni: config del profilo beta costruita come la costruisce server.py
(config vera + config/profilo_beta.json), con modifiche puntuali {"sezione.chiave": valore}."""
from __future__ import annotations

import copy

from corso.config import Config
from corso.protezioni import PROFILO_BETA, config_di_profilo


def metti(dati: dict, percorso: str, valore) -> None:
    nodo = dati
    parti = percorso.split(".")
    for p in parti[:-1]:
        nodo = nodo[p]
    nodo[parti[-1]] = valore


def config_beta(dati_config: dict, **modifiche) -> Config:
    """Config beta vera, poi le modifiche (chiavi con il punto: passarle come **{"a.b": v})."""
    beta = config_di_profilo(Config(copy.deepcopy(dati_config), "config di prova"), PROFILO_BETA)
    dati = copy.deepcopy(beta._dati)
    for percorso, valore in modifiche.items():
        metti(dati, percorso, valore)
    return Config(dati, "config di prova [beta]")


# ------------------------------------------------------------ profilo beta con inviti (PROTEZIONI P1)

from datetime import date  # noqa: E402
from pathlib import Path  # noqa: E402

from fastapi.testclient import TestClient  # noqa: E402

from corso.app import crea_app  # noqa: E402
from corso.dispositivo import CAMPO_ACCESSO, CAMPO_FIRMA, CAMPO_PRONTO, CAMPO_SIGILLO, Dispositivi  # noqa: E402
from corso.dispositivo_segnalazioni_rotte import ROTTA_SFIDA  # noqa: E402
from corso.dispositivo_chiavi import firma_di_prova, nuova_coppia_di_prova  # noqa: E402
from corso.inviti import TabellaInviti  # noqa: E402

EMAIL_BETA = "tester@esempio.it"
ALTRA_BETA = "collega@esempio.it"
SCRYPT_DI_PROVA = 16  # costo minimo: le prove fanno centinaia di accessi; i parametri veri hanno la loro prova
NDA = date(2026, 11, 10)


def config_beta_inviti(dati_config: dict, cartella: Path, **modifiche) -> Config:
    """Config beta con la tabella degli inviti in `cartella` (fuori dal repo) e scrypt leggero."""
    base = {"percorsi_file.inviti": str(cartella / "inviti" / "inviti.json"), "account.inviti.scrypt.n": SCRYPT_DI_PROVA}
    return config_beta(dati_config, **{**base, **modifiche})


def invita(cfg: Config, orologio, email: str = EMAIL_BETA, **opzioni) -> str:
    """Crea l'invito e restituisce il codice personale."""
    opzioni.setdefault("nda", NDA)
    return TabellaInviti(cfg, orologio, crea_se_manca=True).aggiungi(email, **opzioni)[1]


class ClientBeta(TestClient):
    """TestClient che manda i cookie Secure anche se la prova parla in http (come un browser dietro HTTPS).

    DISPOSITIVO-SEGNALAZIONI: ogni ClientBeta e' anche UN browser con la sua coppia di chiavi (sostituto dichiarato di
    WebCrypto: corso/dispositivo_chiavi.firma_di_prova). A ogni POST /api/accesso senza campo CAMPO_ACCESSO chiede la
    sfida e la firma come fa la shell (se il legame e' spento non manda niente). `chiave=altro.coppia` = lo stesso
    browser di `altro` (stesso profilo, un'altra scheda); `dispositivo=False` = un browser che non sa custodire chiavi."""

    def __init__(self, app, chiave=None, dispositivo: bool = True, **kw):
        kw.setdefault("base_url", "https://corso.esempio.it")
        super().__init__(app, **kw)
        self.coppia = chiave or nuova_coppia_di_prova()
        self.con_dispositivo = dispositivo

    def prova_dispositivo(self, email: str) -> dict | None:
        sfida = super().request("GET", ROTTA_SFIDA).json()
        if not sfida.get("attivo"):
            return None
        if not self.con_dispositivo:
            return {CAMPO_PRONTO: False}
        privata, pubblica = self.coppia
        messaggio = Dispositivi.messaggio(sfida["prefisso"], email, sfida["sfida"])
        return {CAMPO_PRONTO: True, CAMPO_SIGILLO: pubblica, "sfida": sfida["sfida"],
                CAMPO_FIRMA: firma_di_prova(privata, messaggio)}

    def request(self, method, url, *args, **kw):
        corpo = kw.get("json")
        if method.upper() == "POST" and str(url).endswith("/api/accesso") and isinstance(corpo, dict) \
                and CAMPO_ACCESSO not in corpo:
            prova = self.prova_dispositivo(str(corpo.get("email", "")))
            if prova is not None:
                kw["json"] = {**corpo, CAMPO_ACCESSO: prova}
        return super().request(method, url, *args, **kw)


def app_beta(dati_config: dict, cartella: Path, orologio, **modifiche):
    """(app, cfg, codice di EMAIL_BETA): server beta vero con un invito gia' creato."""
    cfg = config_beta_inviti(dati_config, cartella, **modifiche)
    codice = invita(cfg, orologio)
    app = crea_app(cfg, orologio=orologio, cartella_stato=cartella / "stato", cartella_esercizi=cartella / "esercizi")
    return app, cfg, codice


def entra(app, email: str, codice: str, chiave=None) -> ClientBeta:
    """Un browser (con la sua coppia di chiavi, o quella di `chiave`) che entra con email e codice."""
    c = ClientBeta(app, chiave=chiave)
    r = c.post("/api/accesso", json={"email": email, "codice": codice})
    assert r.status_code == 200, r.text
    return c


# ------------------------------------------------------------ consegna, limiti, fughe (PROTEZIONI P2)

def pillole_del_percorso(client, prefisso: str = "/api") -> list[str]:
    """Id delle pillole della mappa, nell'ordine del percorso (come le vede la shell)."""
    r = client.get(f"{prefisso}/percorso?lingua=it")
    assert r.status_code == 200, r.text
    return [s["pillola"] for anello in r.json()["anelli"] for s in anello["spicchi"]]


def apri_officina(app, email: str = EMAIL_BETA) -> None:
    """Apre il cancello dell'Officina come dopo un livello 1 completato (senza rispondere a centinaia di domande)."""
    motore = app.state.motore
    st = motore.stato(email)
    st.percorsi_completati = 1
    motore.archivio.salva(st)


def chiudi_officina(app, email: str = EMAIL_BETA) -> None:
    motore = app.state.motore
    st = motore.stato(email)
    st.percorsi_completati = 0
    motore.archivio.salva(st)


# ------------------------------------------------------------ permessi dei file (Windows; corso/permessi_file.py)

import stat  # noqa: E402

from corso import permessi_file  # noqa: E402


def controlla_permessi(percorso: Path, atteso: int, app=None) -> None:
    """Dove il sistema ha permessi POSIX: il file ha esattamente i permessi attesi. Dove non li ha (Windows) il codice
    non li puo' applicare: si controlla che l'avviso esista e, se c'e' il server, che l'abbia scritto all'avvio."""
    if permessi_file.permessi_posix():
        assert oct(stat.S_IMODE(percorso.stat().st_mode)) == oct(atteso)
    else:
        assert "accessibile solo all'utente" in permessi_file.avviso()
        if app is not None:
            assert app.state.avviso_permessi and "accessibile solo all'utente" in app.state.avviso_permessi
