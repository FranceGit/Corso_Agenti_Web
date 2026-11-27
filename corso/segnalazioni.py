"""Segnalazioni dei beta tester (DISPOSITIVO-SEGNALAZIONI, decisione di France del 27/11/2026; idea di CWEG).

Il pulsante fisso «Segnala» della shell (blocco DISPOSITIVO-SEGNALAZIONI di webapp/app.js, Livello 1 e Officina)
manda: categoria (config segnalazioni.categorie), testo obbligatorio (al piu' testo_caratteri_massimi), il contesto
dichiarato in config (segnalazioni.contesto.campi_shell) e, se il tester vuole, una schermata gia' ridotta e
compressa nel browser. Qui il server RICONTROLLA tutto e non si fida di nulla:
  - corpo della richiesta letto a pezzi e fermato oltre byte_massimi_richiesta (413) prima di decodificare;
  - categoria fra quelle di config, testo non vuoto e non troppo lungo, solo i campi di contesto dichiarati;
  - schermata: tipo fra tipi_ammessi, primi byte coerenti con il tipo (PNG o JPEG veri), misure lette dall'intestazione
    entro lato_massimo_px, peso entro byte_massimi;
  - tetti: segnalazioni al giorno per tester (429 segnalazioni_massimo), spazio totale (507 segnalazioni_spazio_pieno).
Chi segnala e' l'id dell'invito (nessun altro dato personale); in modalita' stub (alpha) un'impronta breve dell'email.
Il server aggiunge da se' l'ora UTC e la versione del corso.

Archivio (corso/deposito.py): il documento JSON nello spazio «segnalazioni» (<giorno>/<chi>_<id>.json, cosi' il
conteggio del giorno di un tester e' un elenco per prefisso), la schermata negli allegati binari dello stesso spazio
(schermate/<giorno>/<id>.<estensione>; con postgres la tabella corso_allegati, migrazione 0002). France le scarica con
strumenti/segnalazioni.py, che le segna come lette.
"""
from __future__ import annotations

import base64
import binascii
import hashlib
import json
import secrets
import struct
from datetime import datetime
from pathlib import Path
from typing import Callable, Optional

from pydantic import BaseModel, ValidationError

from .config import Config
from .deposito import SPAZIO_SEGNALAZIONI, Allegati, Contenitore, DepositoFile
from .errori import ErroreConfigurazione, ErroreDati, ErroreFlusso
from .limiti import ErroreLimite, intero_positivo
from .modello import Base
from .permessi_file import ottale

PREFISSO_TESTO_CATEGORIA = "segnala_categoria_"
CARTELLA_TESTI = "testi"  # archivio su file: documenti e schermate in due sottocartelle separate (mai un PNG letto come testo)
CARTELLA_SCHERMATE = "schermate"
SEPARATORE = "/"
SUFFISSO_DOCUMENTO = ".json"
FORMATO_GIORNO = "%Y%m%d"
PREFISSO_ALPHA = "alpha-"  # chi segnala in modalita' stub: impronta breve dell'email, mai l'email
CARATTERI_IMPRONTA_ALPHA = 8
# firme dei formati (primi byte del file): parte della norma dei formati, non parametri
FIRMA_PNG = b"\x89PNG\r\n\x1a\n"
FIRMA_JPEG = b"\xff\xd8\xff"
TIPO_PNG = "image/png"
TIPO_JPEG = "image/jpeg"
# codici delle risposte d'errore (la shell li traduce con i testi segnala_errore_*)
ERRORE_TESTO = "segnalazione_testo"
ERRORE_CATEGORIA = "segnalazione_categoria"
ERRORE_CONTESTO = "segnalazione_contesto"
ERRORE_IMMAGINE = "segnalazione_immagine"
ERRORE_TROPPO_GRANDE = "segnalazione_troppo_grande"
ERRORE_QUOTA = "segnalazioni_massimo"  # NASCONDI-PROTEZIONI: nome neutro (prima "segnalazioni_quota")
ERRORE_SPAZIO = "segnalazioni_spazio_pieno"


class ErroreSegnalazione(ErroreFlusso):
    """Segnalazione rifiutata: `stato` HTTP (400, 413, 507) e codice per la shell."""

    def __init__(self, codice: str, messaggio: str, stato: int):
        self.stato = stato
        super().__init__(codice, messaggio)


class ImmagineInviata(BaseModel):
    tipo: str
    dati: str  # base64 (standard) dei byte dell'immagine


class RichiestaSegnalazione(BaseModel):
    categoria: str
    testo: str
    contesto: dict[str, Optional[str | int | float | bool]] = {}
    immagine: Optional[ImmagineInviata] = None


class Schermata(Base):
    nome: str  # nome dell'allegato
    tipo: str
    byte: int
    larghezza: int
    altezza: int


class Segnalazione(Base):
    id: str
    creata: datetime
    utente: str  # id dell'invito (beta) o impronta breve dell'email (alpha): mai l'email
    categoria: str
    testo: str
    contesto: dict[str, Optional[str | int | float | bool]]
    versione_corso: str
    schermata: Optional[Schermata] = None
    letta: Optional[datetime] = None


# ------------------------------------------------------------ misure dell'immagine dall'intestazione

def misure_png(dati: bytes) -> tuple[int, int]:
    # 8 byte di firma, poi il blocco IHDR: lunghezza (4), tipo (4), larghezza (4), altezza (4)
    if len(dati) < 24 or dati[12:16] != b"IHDR":
        raise ErroreDati("PNG senza intestazione IHDR")
    return struct.unpack(">II", dati[16:24])


def misure_jpeg(dati: bytes) -> tuple[int, int]:
    """Larghezza e altezza dal primo segmento SOF (0xC0-0xCF tranne C4, C8, CC)."""
    i = 2
    while i + 4 <= len(dati):
        if dati[i] != 0xFF:
            raise ErroreDati("JPEG malformato (segmento senza marcatore)")
        marcatore = dati[i + 1]
        if marcatore == 0xFF:  # riempimento fra i segmenti
            i += 1
            continue
        if marcatore in (0xD8, 0x01) or 0xD0 <= marcatore <= 0xD7:  # segmenti senza lunghezza
            i += 2
            continue
        lunghezza = struct.unpack(">H", dati[i + 2:i + 4])[0]
        if 0xC0 <= marcatore <= 0xCF and marcatore not in (0xC4, 0xC8, 0xCC):
            if i + 9 > len(dati):
                break
            altezza, larghezza = struct.unpack(">HH", dati[i + 5:i + 9])
            return larghezza, altezza
        if lunghezza < 2:
            raise ErroreDati("JPEG malformato (lunghezza di segmento)")
        i += 2 + lunghezza
    raise ErroreDati("JPEG senza segmento con le misure (SOF)")


FORMATI = {TIPO_PNG: (FIRMA_PNG, misure_png), TIPO_JPEG: (FIRMA_JPEG, misure_jpeg)}


class Segnalazioni:
    def __init__(self, cfg: Config, orologio: Callable[[], datetime], cartella_stato: Path, interfaccia: dict,
                 versione_corso: str, deposito=None):
        self.attive = cfg.prendi("segnalazioni", "attive", tipo=bool)
        self.adesso = orologio
        self.categorie = cfg.prendi("segnalazioni", "categorie", tipo=list)
        if not self.categorie or len(set(self.categorie)) != len(self.categorie):
            raise ErroreConfigurazione(f"{cfg.origine}: segnalazioni.categorie deve essere un elenco non vuoto senza ripetizioni")
        mancanti = [c for c in self.categorie if PREFISSO_TESTO_CATEGORIA + c not in interfaccia]
        if mancanti:
            raise ErroreConfigurazione(f"config/interfaccia.json: mancano i testi delle categorie delle segnalazioni "
                                       f"{[PREFISSO_TESTO_CATEGORIA + c for c in mancanti]}")
        self.testo_massimo = intero_positivo(cfg, "segnalazioni", "testo_caratteri_massimi")
        self.per_giorno = intero_positivo(cfg, "segnalazioni", "per_giorno_per_tester")
        self.spazio_massimo = intero_positivo(cfg, "segnalazioni", "spazio_totale_byte")
        self.byte_richiesta = intero_positivo(cfg, "segnalazioni", "byte_massimi_richiesta")
        self.byte_id = intero_positivo(cfg, "segnalazioni", "byte_id")
        self.tipi = cfg.prendi("segnalazioni", "immagine", "tipi_ammessi", tipo=list)
        sconosciuti = [t for t in self.tipi if t not in FORMATI]
        if not self.tipi or sconosciuti:
            raise ErroreConfigurazione(f"{cfg.origine}: segnalazioni.immagine.tipi_ammessi: tipi non controllabili "
                                       f"{sconosciuti} (previsti {sorted(FORMATI)})")
        self.tipo_invio = cfg.prendi("segnalazioni", "immagine", "tipo_invio", tipo=str)
        if self.tipo_invio not in self.tipi:
            raise ErroreConfigurazione(f"{cfg.origine}: segnalazioni.immagine.tipo_invio deve stare in tipi_ammessi")
        self.byte_immagine = intero_positivo(cfg, "segnalazioni", "immagine", "byte_massimi")
        self.lato_massimo = intero_positivo(cfg, "segnalazioni", "immagine", "lato_massimo_px")
        self.qualita = cfg.prendi("segnalazioni", "immagine", "qualita", tipo=list)
        if not self.qualita or any(isinstance(q, bool) or not isinstance(q, (int, float)) or not 0 < q <= 1 for q in self.qualita):
            raise ErroreConfigurazione(f"{cfg.origine}: segnalazioni.immagine.qualita: elenco di numeri fra 0 e 1")
        self.estensioni = cfg.prendi("segnalazioni", "immagine", "estensioni", tipo=dict)
        if any(t not in self.estensioni for t in self.tipi):
            raise ErroreConfigurazione(f"{cfg.origine}: segnalazioni.immagine.estensioni: manca l'estensione di un tipo ammesso")
        self.campi = cfg.prendi("segnalazioni", "contesto", "campi_shell", tipo=list)
        self.caratteri_campo = intero_positivo(cfg, "segnalazioni", "contesto", "caratteri_massimi_campo")
        self.versione_corso = versione_corso
        self.cartella = cartella_segnalazioni(cfg, cartella_stato)
        permessi = ottale(cfg, "account", "permessi_file")
        deposito = deposito or DepositoFile()
        self.documenti: Contenitore = deposito.contenitore(SPAZIO_SEGNALAZIONI, self.cartella / CARTELLA_TESTI, permessi)
        self.allegati: Allegati = deposito.allegati(SPAZIO_SEGNALAZIONI, self.cartella / CARTELLA_SCHERMATE, permessi)

    # ------------------------------------------------------------ regole per la shell

    def regole(self) -> dict:
        """GET /api/segnalazioni/regole: quello che la finestra «Segnala» deve sapere (nessun valore nella shell)."""
        return {"categorie": self.categorie, "testo_caratteri_massimi": self.testo_massimo,
                "per_giorno_per_tester": self.per_giorno,
                "immagine": {"tipi_ammessi": self.tipi, "tipo_invio": self.tipo_invio, "byte_massimi": self.byte_immagine,
                             "lato_massimo_px": self.lato_massimo, "qualita": self.qualita},
                "contesto": {"campi_shell": self.campi}}

    # ------------------------------------------------------------ controlli

    def leggi_corpo(self, pezzi: bytes) -> RichiestaSegnalazione:
        try:
            return RichiestaSegnalazione.model_validate(json.loads(pezzi))
        except (json.JSONDecodeError, UnicodeDecodeError, ValidationError) as e:
            raise ErroreSegnalazione(ERRORE_CONTESTO, f"richiesta di segnalazione non valida: {str(e)[:200]}", 400) from e

    def _controlla_immagine(self, immagine: ImmagineInviata) -> tuple[bytes, int, int]:
        if immagine.tipo not in self.tipi:
            raise ErroreSegnalazione(ERRORE_IMMAGINE, f"tipo d'immagine non ammesso: {immagine.tipo[:40]!r}", 400)
        if len(immagine.dati) > (self.byte_immagine * 4) // 3 + 4:  # base64: 4 caratteri ogni 3 byte
            raise ErroreSegnalazione(ERRORE_TROPPO_GRANDE, f"immagine oltre {self.byte_immagine} byte", 413)
        try:
            dati = base64.b64decode(immagine.dati, validate=True)
        except (binascii.Error, ValueError) as e:
            raise ErroreSegnalazione(ERRORE_IMMAGINE, "immagine non in base64", 400) from e
        if len(dati) > self.byte_immagine:
            raise ErroreSegnalazione(ERRORE_TROPPO_GRANDE, f"immagine oltre {self.byte_immagine} byte", 413)
        firma, misure = FORMATI[immagine.tipo]
        if not dati.startswith(firma):
            raise ErroreSegnalazione(ERRORE_IMMAGINE, f"i byte dell'immagine non sono un {immagine.tipo}", 400)
        try:
            larghezza, altezza = misure(dati)
        except (ErroreDati, struct.error) as e:
            raise ErroreSegnalazione(ERRORE_IMMAGINE, f"immagine illeggibile: {e}", 400) from e
        if not (0 < larghezza <= self.lato_massimo and 0 < altezza <= self.lato_massimo):
            raise ErroreSegnalazione(ERRORE_IMMAGINE, f"immagine di {larghezza}x{altezza} px: il lato massimo e' "
                                     f"{self.lato_massimo}", 400)
        return dati, larghezza, altezza

    def _controlla_contesto(self, contesto: dict) -> dict:
        estranei = sorted(set(contesto) - set(self.campi))
        if estranei:
            raise ErroreSegnalazione(ERRORE_CONTESTO, f"campi di contesto non dichiarati in config: {estranei[:5]}", 400)
        troppo = [k for k, v in contesto.items() if v is not None and len(str(v)) > self.caratteri_campo]
        if troppo:
            raise ErroreSegnalazione(ERRORE_CONTESTO, f"campi di contesto troppo lunghi: {troppo}", 400)
        return {k: contesto[k] for k in self.campi if k in contesto}

    @staticmethod
    def utente_di(email: str, invito: str | None) -> str:
        if invito is not None:
            return invito
        return PREFISSO_ALPHA + hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()[:CARATTERI_IMPRONTA_ALPHA]

    def peso_totale(self) -> int:
        return self.documenti.peso() + self.allegati.peso()

    # ------------------------------------------------------------ invio

    def invia(self, email: str, invito: str | None, richiesta: RichiestaSegnalazione) -> Segnalazione:
        if richiesta.categoria not in self.categorie:
            raise ErroreSegnalazione(ERRORE_CATEGORIA, f"categoria non prevista: {richiesta.categoria[:40]!r}", 400)
        testo = richiesta.testo.strip()
        if not testo or len(testo) > self.testo_massimo:
            raise ErroreSegnalazione(ERRORE_TESTO, f"testo vuoto o oltre {self.testo_massimo} caratteri", 400)
        contesto = self._controlla_contesto(richiesta.contesto)
        immagine = self._controlla_immagine(richiesta.immagine) if richiesta.immagine is not None else None
        adesso = self.adesso()
        giorno = adesso.strftime(FORMATO_GIORNO)
        utente = self.utente_di(email, invito)
        gia = len(self.documenti.elenca(f"{giorno}{SEPARATORE}{utente}_", SUFFISSO_DOCUMENTO))
        if gia >= self.per_giorno:
            domani = datetime(adesso.year, adesso.month, adesso.day, tzinfo=adesso.tzinfo).timestamp() + 86400
            raise ErroreLimite(ERRORE_QUOTA, f"oltre {self.per_giorno} segnalazioni oggi", int(domani - adesso.timestamp()),
                               {"massimo": self.per_giorno})
        ident = secrets.token_hex(self.byte_id)
        schermata = None
        peso_nuovo = len(testo.encode("utf-8")) + (len(immagine[0]) if immagine else 0)
        if self.peso_totale() + peso_nuovo > self.spazio_massimo:
            raise ErroreSegnalazione(ERRORE_SPAZIO, f"spazio delle segnalazioni pieno ({self.spazio_massimo} byte)", 507)
        if immagine is not None:
            dati, larghezza, altezza = immagine
            nome = f"{giorno}{SEPARATORE}{ident}.{self.estensioni[richiesta.immagine.tipo]}"
            self.allegati.scrivi(nome, dati)
            schermata = Schermata(nome=nome, tipo=richiesta.immagine.tipo, byte=len(dati), larghezza=larghezza, altezza=altezza)
        voce = Segnalazione(id=ident, creata=adesso, utente=utente, categoria=richiesta.categoria, testo=testo,
                            contesto=contesto, versione_corso=self.versione_corso, schermata=schermata)
        self.documenti.scrivi(f"{giorno}{SEPARATORE}{utente}_{ident}{SUFFISSO_DOCUMENTO}", voce.model_dump_json(indent=1))
        return voce

    # ------------------------------------------------------------ lettura (strumenti/segnalazioni.py)

    def elenco(self) -> list[tuple[str, Segnalazione]]:
        voci = []
        for nome, testo in self.documenti.leggi_molti("", SUFFISSO_DOCUMENTO):
            try:
                voci.append((nome, Segnalazione.model_validate(json.loads(testo))))
            except (json.JSONDecodeError, ValidationError) as e:
                raise ErroreDati(f"segnalazione illeggibile ({nome}): {e}") from e
        return sorted(voci, key=lambda v: (v[1].creata, v[1].id))

    def segna_letta(self, nome: str, voce: Segnalazione) -> Segnalazione:
        letta = voce.model_copy(update={"letta": self.adesso()})
        self.documenti.scrivi(nome, letta.model_dump_json(indent=1))
        return letta


def cartella_segnalazioni(cfg: Config, cartella_stato: Path) -> Path:
    """Accanto alla cartella di stato degli studenti (come il registro), con il nome di config."""
    nome = cfg.prendi("segnalazioni", "cartella", tipo=str)
    if not nome or Path(nome).name != nome:
        raise ErroreConfigurazione(f"{cfg.origine}: segnalazioni.cartella deve essere un solo nome di cartella, trovato {nome!r}")
    return cartella_stato.parent / nome
