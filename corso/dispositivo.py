"""Legame dell'invito al browser (DISPOSITIVO-SEGNALAZIONI, decisione di France del 27/11/2026; idea di CWEG).

Il problema: email + codice personale dicono CHI entra, non DA DOVE. Due persone che si passano l'invito sono, per il
server, la stessa persona (la sessione unica le alterna, non le ferma). Qui l'invito si lega a UN browser:
  - al primo accesso riuscito il browser crea una coppia di chiavi ECDSA P-256 NON esportabile (WebCrypto, custodita in
    IndexedDB: blocco DISPOSITIVO-SEGNALAZIONI di webapp/app.js) e firma una sfida del server; il server verifica la
    firma (prova che la chiave privata c'e') e registra la chiave PUBBLICA nel documento dell'invito;
  - agli accessi seguenti il browser firma una sfida nuova; una chiave diversa (un altro browser, un altro profilo,
    un altro computer) in modo `blocco` e' rifiutata con ErroreAccesso «dispositivo_rifiutato» (testo per il tester in
    config/interfaccia.json), in `solo_registro` entra con l'evento «dispositivo_diverso».
Il controllo sta in /api/accesso DOPO il codice (chi non ha il codice giusto non arriva mai qui: nessuna informazione
in piu' a chi prova codici) e PRIMA di creare la sessione (un browser rifiutato non chiude la sessione di quello legato).

Sfide: numeri casuali in memoria (un solo processo del server, come i limiti), validi `secondi_validita_sfida` e una
volta sola; il testo firmato <prefisso>|<email>|<sfida> lo compongono le due parti per conto loro (non viaggia).
Un riavvio del server fra sfida e accesso fa scadere la sfida: la shell ne chiede un'altra e riprova una volta.

Documento del legame (contenitore SPAZIO_DISPOSITIVI, nome <id dell'invito>.json; su file nella cartella di stato,
con postgres in corso_documenti): impronta e chiave pubblica, istante di registrazione e dell'ultimo uso. Mai email,
mai chiavi private (il server non le vede mai). France libera un invito con strumenti/inviti.py libera-dispositivo.
"""
from __future__ import annotations

import json
import secrets
import threading
from collections import OrderedDict
from datetime import datetime, timedelta
from pathlib import Path
from typing import Callable, Optional

from pydantic import BaseModel, ValidationError

from .account import MODALITA_INVITI
from .config import Config
from .deposito import SPAZIO_DISPOSITIVI, Contenitore, DepositoFile
from .dispositivo_chiavi import ALGORITMO, ErroreChiave, impronta_chiave, verifica
from .errori import ErroreAccesso, ErroreConfigurazione, ErroreDati
from .limiti import intero_positivo
from .modello import Base
from .permessi_file import ottale

MODO_SPENTO = "spento"
MODO_SOLO_REGISTRO = "solo_registro"
MODO_BLOCCO = "blocco"
MODI = (MODO_SPENTO, MODO_SOLO_REGISTRO, MODO_BLOCCO)
SENZA_CHIAVI_RIFIUTA = "rifiuta"
SENZA_CHIAVI_AMMETTI = "ammetti"
SENZA_CHIAVI = (SENZA_CHIAVI_RIFIUTA, SENZA_CHIAVI_AMMETTI)
SEPARATORE_FIRMA = "|"
SUFFISSO_DOCUMENTO = ".json"
# codici dei rifiuti (campo "errore" del 401; i primi due hanno il testo per il tester in config/interfaccia.json)
RIFIUTATO = "dispositivo_rifiutato"
NON_SUPPORTATO = "dispositivo_non_supportato"
SFIDA_SCADUTA = "dispositivo_sfida_scaduta"
# esiti del controllo (motivo nel registro, oggetto dell'evento)
ESITO_REGISTRATO = "registrato"
ESITO_RICONOSCIUTO = "riconosciuto"
ESITO_SPENTO = "spento"
MOTIVO_SENZA_CHIAVI = "senza_chiavi"
MOTIVO_FIRMA_NON_VALIDA = "firma_non_valida"
MOTIVO_SFIDA_SCADUTA = "sfida_scaduta"
MOTIVO_ALTRO_BROWSER = "altro_browser"


class ProvaDispositivo(BaseModel):
    """Quello che la shell manda con l'accesso (campo `dispositivo`; assente = shell che non lo sa fare)."""
    supportato: bool
    chiave_pubblica: Optional[str] = None
    sfida: Optional[str] = None
    firma: Optional[str] = None


class Chiave(Base):
    impronta: str
    chiave: str  # pubblica, base64url (65 byte 0x04||X||Y)
    registrata: datetime
    ultimo_uso: datetime


class DocumentoDispositivi(Base):
    versione: int = 1
    chiavi: list[Chiave]


class Esito(BaseModel):
    """Esito di un accesso accettato: evento da scrivere nel registro (None = niente) e motivo."""
    evento: Optional[str] = None
    motivo: str


def modo_di(cfg: Config) -> str:
    modo = cfg.prendi("protezioni", "dispositivo", "modo", tipo=str)
    if modo not in MODI:
        raise ErroreConfigurazione(f"{cfg.origine}: protezioni.dispositivo.modo '{modo}' non previsto {MODI}")
    return modo


def cartella_dispositivi(cfg: Config, cartella_stato: Path) -> Path:
    nome = cfg.prendi("protezioni", "dispositivo", "cartella", tipo=str)
    if not nome or Path(nome).name != nome:
        raise ErroreConfigurazione(f"{cfg.origine}: protezioni.dispositivo.cartella deve essere un solo nome di cartella, "
                                   f"trovato {nome!r}")
    return cartella_stato / nome


class Dispositivi:
    def __init__(self, cfg: Config, orologio: Callable[[], datetime], cartella_stato: Path, deposito=None):
        self.modo = modo_di(cfg)
        self.adesso = orologio
        self.massimo = intero_positivo(cfg, "protezioni", "dispositivo", "browser_per_invito")
        self.senza_chiavi = cfg.prendi("protezioni", "dispositivo", "senza_chiavi", tipo=str)
        if self.senza_chiavi not in SENZA_CHIAVI:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.dispositivo.senza_chiavi '{self.senza_chiavi}' non "
                                       f"previsto {SENZA_CHIAVI}")
        self.durata = timedelta(seconds=intero_positivo(cfg, "protezioni", "dispositivo", "secondi_validita_sfida"))
        self.sfide_massime = intero_positivo(cfg, "protezioni", "dispositivo", "sfide_massime_in_memoria")
        self.byte_sfida = intero_positivo(cfg, "protezioni", "dispositivo", "byte_sfida")
        self.prefisso = cfg.prendi("protezioni", "dispositivo", "prefisso_firma", tipo=str)
        if not self.prefisso or SEPARATORE_FIRMA in self.prefisso:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.dispositivo.prefisso_firma deve essere non vuoto e "
                                       f"senza '{SEPARATORE_FIRMA}'")
        self.caratteri_impronta = intero_positivo(cfg, "protezioni", "dispositivo", "caratteri_impronta")
        self.caratteri_campo = intero_positivo(cfg, "protezioni", "dispositivo", "caratteri_massimi_campo")
        self.cartella = cartella_dispositivi(cfg, cartella_stato)
        self.contenitore: Contenitore = (deposito or DepositoFile()).contenitore(
            SPAZIO_DISPOSITIVI, self.cartella, ottale(cfg, "account", "permessi_file"))
        self._sfide: OrderedDict[str, datetime] = OrderedDict()
        self._blocco = threading.Lock()
        if self.attivo and cfg.prendi("account", "modalita", tipo=str) != MODALITA_INVITI:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.dispositivo.modo = '{self.modo}' richiede "
                                       "account.modalita = 'inviti': il legame e' dell'invito")

    @property
    def attivo(self) -> bool:
        return self.modo != MODO_SPENTO

    # ------------------------------------------------------------ sfide

    def sfida(self) -> dict:
        """Per GET /api/dispositivo/sfida: la sfida da firmare (o attivo = false se il legame e' spento)."""
        if not self.attivo:
            return {"attivo": False}
        valore = secrets.token_urlsafe(self.byte_sfida)
        with self._blocco:
            adesso = self.adesso()
            self._togli_scadute(adesso)
            while len(self._sfide) >= self.sfide_massime:
                self._sfide.popitem(last=False)
            self._sfide[valore] = adesso + self.durata
        return {"attivo": True, "sfida": valore, "prefisso": self.prefisso, "algoritmo": ALGORITMO,
                "secondi": int(self.durata.total_seconds())}

    def _togli_scadute(self, adesso: datetime) -> None:
        while self._sfide and next(iter(self._sfide.values())) <= adesso:
            self._sfide.popitem(last=False)

    def _consuma(self, valore: str | None) -> bool:
        """Vero se la sfida esiste e non e' scaduta; in ogni caso non vale piu' (una volta sola)."""
        if not valore:
            return False
        with self._blocco:
            scade = self._sfide.pop(valore, None)
            return scade is not None and self.adesso() < scade

    @staticmethod
    def messaggio(prefisso: str, email: str, sfida: str) -> bytes:
        return SEPARATORE_FIRMA.join((prefisso, email.strip().lower(), sfida)).encode("utf-8")

    # ------------------------------------------------------------ documento del legame

    def _nome(self, invito: str) -> str:
        return f"{invito}{SUFFISSO_DOCUMENTO}"

    def chiavi(self, invito: str) -> list[Chiave]:
        testo = self.contenitore.leggi(self._nome(invito))
        if testo is None:
            return []
        try:
            return DocumentoDispositivi.model_validate(json.loads(testo)).chiavi
        except (json.JSONDecodeError, ValidationError) as e:
            raise ErroreDati(f"documento dei dispositivi dell'invito {invito} illeggibile: {e}") from e

    def _salva(self, invito: str, chiavi: list[Chiave]) -> None:
        self.contenitore.scrivi(self._nome(invito), DocumentoDispositivi(chiavi=chiavi).model_dump_json(indent=1))

    def libera(self, invito: str) -> int:
        """Toglie i browser legati all'invito (strumento di France): il prossimo accesso riuscito lega quello nuovo."""
        quante = len(self.chiavi(invito))
        self.contenitore.cancella(self._nome(invito))
        return quante

    # ------------------------------------------------------------ controllo all'accesso

    def _rifiuta_o_annota(self, invito: str, codice: str, motivo: str, ammetti_in_blocco: bool = False) -> Esito:
        if self.modo == MODO_BLOCCO and not ammetti_in_blocco:
            raise ErroreAccesso(f"accesso negato: {motivo}", codice=codice, invito=invito)
        return Esito(evento="dispositivo_diverso", motivo=motivo)

    def controlla(self, invito: str | None, email: str, prova: ProvaDispositivo | None) -> Esito:
        """Chiamata da /api/accesso dopo il codice giusto. Esito (con l'evento del registro) oppure ErroreAccesso."""
        if not self.attivo:
            return Esito(motivo=ESITO_SPENTO)
        if invito is None:  # pragma: no cover (impedito all'avvio: modo attivo solo con gli inviti)
            raise ErroreConfigurazione("legame al dispositivo senza invito")
        if prova is None or not prova.supportato or not prova.chiave_pubblica:
            return self._rifiuta_o_annota(invito, NON_SUPPORTATO, MOTIVO_SENZA_CHIAVI,
                                          ammetti_in_blocco=self.senza_chiavi == SENZA_CHIAVI_AMMETTI)
        if any(len(v or "") > self.caratteri_campo for v in (prova.chiave_pubblica, prova.sfida, prova.firma)):
            return self._rifiuta_o_annota(invito, RIFIUTATO, MOTIVO_FIRMA_NON_VALIDA)
        if not self._consuma(prova.sfida):
            if self.modo == MODO_BLOCCO:
                raise ErroreAccesso("sfida scaduta o gia' usata: chiedine un'altra", codice=SFIDA_SCADUTA, invito=invito)
            return Esito(evento="dispositivo_diverso", motivo=MOTIVO_SFIDA_SCADUTA)
        try:
            valida = bool(prova.firma) and verifica(prova.chiave_pubblica, self.messaggio(self.prefisso, email, prova.sfida),
                                                     prova.firma)
        except ErroreChiave:
            valida = False
        if not valida:
            return self._rifiuta_o_annota(invito, RIFIUTATO, MOTIVO_FIRMA_NON_VALIDA)
        with self._blocco:  # lettura e scrittura del legame insieme: due primi accessi simultanei non legano due browser
            chiavi = self.chiavi(invito)
            adesso = self.adesso()
            for i, c in enumerate(chiavi):
                if c.chiave == prova.chiave_pubblica:
                    chiavi[i] = c.model_copy(update={"ultimo_uso": adesso})
                    self._salva(invito, chiavi)
                    return Esito(motivo=ESITO_RICONOSCIUTO)
            if len(chiavi) < self.massimo:
                chiavi.append(Chiave(impronta=impronta_chiave(prova.chiave_pubblica, self.caratteri_impronta),
                                     chiave=prova.chiave_pubblica, registrata=adesso, ultimo_uso=adesso))
                self._salva(invito, chiavi)
                return Esito(evento="dispositivo_registrato", motivo=ESITO_REGISTRATO)
        return self._rifiuta_o_annota(invito, RIFIUTATO, MOTIVO_ALTRO_BROWSER)
