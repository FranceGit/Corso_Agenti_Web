"""Account e sessioni.

Due modalita' (`account.modalita`):
  - "stub" (alpha e collaudi): email + un codice elencato in config account.codici_stub;
  - "inviti" (beta, PROTEZIONI P1): email + codice personale della tabella degli inviti (corso/inviti.py).
Il token di sessione viaggia solo in un cookie HttpOnly; in memoria e su disco se ne tiene solo l'impronta SHA-256.

Sessioni (PROTEZIONI P1, PROGETTO_PROTEZIONI §2.3.2):
  - `account.sessioni_per_utente`: null = nessun vincolo (alpha); N = al piu' N sessioni per persona, un nuovo
    accesso chiude le piu' vecchie, che alla richiesta seguente ricevono 401 `sessione_sostituita`;
  - `account.persistenza_sessioni`: true = le sessioni si salvano in un file della cartella di stato (impronte,
    mai i token) e un riavvio del server non fa uscire nessuno; ONLINE-NEON: con l'archivio postgres lo stesso
    documento sta nel database (corso/deposito.py), cosi' sopravvive anche al disco azzerato di Render;
  - `controllo`: funzione chiamata a ogni richiesta con l'id dell'invito della sessione (scadenze, revoche).
"""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import threading
from datetime import datetime, timedelta
from pathlib import Path
from typing import Callable, Optional

from pydantic import ValidationError

from .config import Config
from .deposito import SPAZIO_SESSIONI, Contenitore, DepositoFile
from .errori import ErroreAccesso, ErroreConfigurazione, ErroreDati
from .modello import Base
from .permessi_file import ottale

RE_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MODALITA_STUB = "stub"
MODALITA_INVITI = "inviti"
MODALITA = (MODALITA_STUB, MODALITA_INVITI)


def modalita_account(cfg: Config) -> str:
    modalita = cfg.prendi("account", "modalita", tipo=str)
    if modalita not in MODALITA:
        raise ErroreConfigurazione(f"account.modalita '{modalita}' non prevista (disponibili: {', '.join(MODALITA)})")
    return modalita


def verifica_credenziali(email: str, codice: str, cfg: Config) -> str:
    """Modalita' stub: restituisce l'email normalizzata oppure solleva ErroreAccesso."""
    modalita = modalita_account(cfg)
    if modalita != MODALITA_STUB:
        raise ErroreConfigurazione(f"account.modalita '{modalita}': le credenziali si verificano con la tabella "
                                   "degli inviti (corso/inviti.py), non con i codici stub")
    email = email.strip().lower()
    if len(email) > cfg.prendi("account", "lunghezza_massima_email", tipo=int) or not RE_EMAIL.match(email):
        raise ErroreAccesso("email non valida")
    if codice.strip() not in cfg.prendi("account", "codici_stub", tipo=list):
        raise ErroreAccesso("codice di accesso non valido")
    return email


def accedi(email: str, codice: str, cfg: Config, inviti) -> tuple[str, str | None]:
    """(email, id dell'invito) di chi entra; l'id e' None in modalita' stub. `inviti` = TabellaInviti o None."""
    if inviti is None:
        return verifica_credenziali(email, codice, cfg), None
    invito = inviti.verifica(email, codice)
    return invito.email, invito.id


class Sessione(Base):
    email: str
    scade: datetime
    creata: datetime
    invito: Optional[str] = None
    ordine: int = 0  # progressivo di creazione: a parita' di istante decide quale sessione e' la piu' vecchia


class FileSessioni(Base):
    attive: dict[str, Sessione]  # impronta SHA-256 del token -> sessione
    sostituite: dict[str, datetime]  # impronta -> scadenza della sessione chiusa da un nuovo accesso
    progressivo: int = 0
    # PROTEZIONI P3: impronta -> id dell'invito della sessione sostituita (per il registro); assente nei file vecchi
    inviti_sostituite: dict[str, Optional[str]] = {}


def impronta_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class Sessioni:
    def __init__(self, cfg: Config, orologio: Callable[[], datetime], cartella: Path | None = None,
                 controllo: Callable[[str | None], None] | None = None, deposito=None):
        self.durata = timedelta(hours=cfg.prendi("account", "durata_sessione_ore", tipo=(int, float)))
        self.byte_token = cfg.prendi("account", "lunghezza_token_byte", tipo=int)
        self.adesso = orologio
        self.controllo = controllo
        massimo = cfg.prendi("account", "sessioni_per_utente")
        if massimo is not None and (isinstance(massimo, bool) or not isinstance(massimo, int) or massimo < 1):
            raise ErroreConfigurazione(f"{cfg.origine}: account.sessioni_per_utente deve essere null (nessun "
                                       f"vincolo) o un intero >= 1, trovato {massimo!r}")
        self.massimo: int | None = massimo
        self.permessi = ottale(cfg, "account", "permessi_file")
        self._attive: dict[str, Sessione] = {}
        self._sostituite: dict[str, datetime] = {}
        self._inviti_sostituite: dict[str, str | None] = {}
        self._progressivo = 0
        self._blocco = threading.Lock()
        self._contenitore: Contenitore | None = None
        self._nome = cfg.prendi("account", "file_sessioni", tipo=str)
        if cfg.prendi("account", "persistenza_sessioni", tipo=bool):
            if cartella is None:
                raise ErroreConfigurazione(f"{cfg.origine}: account.persistenza_sessioni = true richiede la cartella "
                                           "di stato in cui salvare le sessioni")
            # deposito None = file nella cartella di sempre (corso/deposito.py); il nome resta account.file_sessioni
            self._contenitore = (deposito or DepositoFile()).contenitore(
                SPAZIO_SESSIONI, cartella / cfg.prendi("account", "cartella_sessioni", tipo=str), self.permessi)
            self._carica()

    # ------------------------------------------------------------ file (solo impronte, mai i token)

    @property
    def _file(self) -> Path | None:
        """Percorso del file delle sessioni (solo archivio su file e persistenza accesa; prove e diagnosi)."""
        return self._contenitore.percorso(self._nome) if hasattr(self._contenitore, "percorso") else None

    def _carica(self) -> None:
        testo = self._contenitore.leggi(self._nome)
        if testo is None:
            return
        try:
            dati = FileSessioni.model_validate(json.loads(testo))
        except (json.JSONDecodeError, ValidationError) as e:
            raise ErroreDati(f"documento delle sessioni illeggibile ({self._nome}): {e}") from e
        adesso = self.adesso()
        self._attive = {k: s for k, s in dati.attive.items() if s.scade > adesso}
        self._sostituite = {k: scade for k, scade in dati.sostituite.items() if scade > adesso}
        self._inviti_sostituite = {k: v for k, v in dati.inviti_sostituite.items() if k in self._sostituite}
        self._progressivo = dati.progressivo

    def _salva(self) -> None:
        if self._contenitore is None:
            return
        # su file: permessi ristretti dove il sistema li ha (dichiarato all'avvio altrove, corso/permessi_file.py)
        self._contenitore.scrivi(self._nome, FileSessioni(
            attive=self._attive, sostituite=self._sostituite, progressivo=self._progressivo,
            inviti_sostituite=self._inviti_sostituite).model_dump_json(indent=1))

    def _togli_scadute(self, adesso: datetime) -> None:
        for k in [k for k, s in self._attive.items() if s.scade <= adesso]:
            del self._attive[k]
        for k in [k for k, scade in self._sostituite.items() if scade <= adesso]:
            del self._sostituite[k]
            self._inviti_sostituite.pop(k, None)

    # ------------------------------------------------------------ uso

    def crea(self, email: str, invito: str | None = None) -> str:
        token = secrets.token_urlsafe(self.byte_token)
        with self._blocco:
            adesso = self.adesso()
            self._togli_scadute(adesso)
            if self.massimo is not None:
                sue = sorted((k for k, s in self._attive.items() if s.email == email),
                             key=lambda k: (self._attive[k].creata, self._attive[k].ordine))
                while len(sue) >= self.massimo:
                    vecchia = sue.pop(0)
                    chiusa = self._attive.pop(vecchia)
                    self._sostituite[vecchia] = chiusa.scade
                    self._inviti_sostituite[vecchia] = chiusa.invito
            self._progressivo += 1
            self._attive[impronta_token(token)] = Sessione(email=email, scade=adesso + self.durata, creata=adesso,
                                                           invito=invito, ordine=self._progressivo)
            self._salva()
        return token

    def sessione_di(self, token: str | None) -> Sessione:
        """La sessione valida del token, oppure ErroreAccesso (con il motivo, se la shell lo deve spiegare)."""
        chiave = impronta_token(token) if token else None
        with self._blocco:
            if chiave is None or chiave not in self._attive:
                if chiave is not None and chiave in self._sostituite and self._sostituite[chiave] > self.adesso():
                    raise ErroreAccesso("sessione chiusa: il corso e' stato aperto su un altro dispositivo",
                                        codice="sessione_sostituita", invito=self._inviti_sostituite.get(chiave))
                raise ErroreAccesso("accesso richiesto")
            sessione = self._attive[chiave]
            if self.adesso() >= sessione.scade:
                del self._attive[chiave]
                self._salva()
                raise ErroreAccesso("sessione scaduta: accedi di nuovo")
            if self.controllo is not None:
                try:
                    self.controllo(sessione.invito)
                except ErroreAccesso:
                    del self._attive[chiave]  # invito scaduto o revocato durante l'uso: la sessione finisce qui
                    self._salva()
                    raise
            return sessione

    def email_di(self, token: str | None) -> str:
        return self.sessione_di(token).email

    def email_se_valida(self, token: str | None) -> str | None:
        """Sola lettura per i limiti di velocita': l'email della sessione se il token e' attivo e non scaduto,
        altrimenti None. Non controlla l'invito e non chiude nulla (lo fa `sessione_di` quando la rotta lo chiede)."""
        sessione = self.sessione_se_valida(token)
        return sessione.email if sessione is not None else None

    def sessione_se_valida(self, token: str | None) -> Sessione | None:
        """Sola lettura (limiti di velocita', registro degli accessi): la sessione se il token e' attivo e non
        scaduto, altrimenti None. Non controlla l'invito e non chiude nulla."""
        if not token:
            return None
        with self._blocco:
            sessione = self._attive.get(impronta_token(token))
            return sessione if sessione is not None and self.adesso() < sessione.scade else None

    def chiudi(self, token: str | None) -> None:
        if token:
            with self._blocco:
                if self._attive.pop(impronta_token(token), None) is not None:
                    self._salva()
