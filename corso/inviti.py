"""Account personali a invito (PROTEZIONI P1, PROGETTO_PROTEZIONI §2.3.1 e §2.3.3).

La tabella degli inviti e' un file fuori dal repository (`percorsi_file.inviti`, nel .gitignore), una voce per
persona. Il codice personale non si salva MAI in chiaro: solo la sua impronta scrypt (libreria standard) con un
sale per voce; il codice si stampa una volta sola quando lo si crea (strumenti/inviti.py).

Regole d'accesso:
  - email sconosciuta, codice sbagliato, invito revocato o chiuso -> stesso 401 `accesso_negato` (non si scopre
    chi e' invitato), con lo stesso lavoro di calcolo (una scrypt anche per l'email sconosciuta);
  - codice giusto ma invito scaduto / non ancora valido / beta conclusa -> 401 con il motivo
    (`invito_scaduto`, `invito_non_ancora_valido`, `beta_conclusa`): lo vede solo chi ha il codice giusto;
  - le stesse scadenze si ricontrollano a OGNI richiesta della sessione (`controlla`).
Il file si rilegge quando cambia su disco: una revoca fatta con lo strumento vale dalla richiesta seguente,
senza riavviare il server.
ONLINE-NEON: con l'archivio postgres la stessa tabella (stesso JSON) e' un documento del database (corso/deposito.py);
la sua versione cresce a ogni scrittura e il server la rilegge quando cambia, come il file su disco. Lo strumento
lanciato dal PC di France contro il database (--archivio postgres) vale quindi anche lui dalla richiesta seguente.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Callable, Literal, Optional

from pydantic import ValidationError

from .config import Config
from .deposito import SPAZIO_INVITI, BACKEND_FILE, DepositoFile
from .errori import ErroreAccesso, ErroreConfigurazione, ErroreDati
from .modello import Base
from .permessi_file import ottale

RE_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
STATO_ATTIVO = "attivo"
STATO_REVOCATO = "revocato"
STATO_CHIUSO = "chiuso"  # beta chiusa per questa persona: dati cancellati (strumenti/inviti.py chiudi-beta)
VERSIONE_FILE = 1
PARAMETRI_SCRYPT = ("n", "r", "p", "byte_impronta", "byte_sale")


class Invito(Base):
    id: str
    email: str
    codice_impronta: str  # scrypt del codice personale, esadecimale: mai il codice
    sale: str
    creato: datetime
    valido_dal: datetime
    scade_il: datetime
    stato: Literal["attivo", "revocato", "chiuso"] = STATO_ATTIVO
    nda_firmato: Optional[date] = None
    nota: str = ""


class FileInviti(Base):
    versione: Literal[1] = VERSIONE_FILE
    inviti: list[Invito]


def _intero_positivo(cfg: Config, *chiavi: str) -> int:
    v = cfg.prendi(*chiavi)
    if isinstance(v, bool) or not isinstance(v, int) or v < 1:
        raise ErroreConfigurazione(f"{cfg.origine}: la chiave '{'.'.join(chiavi)}' deve essere un intero >= 1, trovato {v!r}")
    return v


def fine_del_giorno(giorno: date) -> datetime:
    """Una data senza ora vale fino alla fine di quel giorno (UTC): l'istante restituito e' il primo NON valido."""
    return datetime(giorno.year, giorno.month, giorno.day, tzinfo=timezone.utc) + timedelta(days=1)


class TabellaInviti:
    def __init__(self, cfg: Config, orologio: Callable[[], datetime], crea_se_manca: bool = False, deposito=None):
        self.cfg = cfg
        self.adesso = orologio
        self.percorso: Path = cfg.percorso_file("inviti")
        self.richiede_nda = cfg.prendi("account", "inviti", "richiede_nda", tipo=bool)
        self.giorni_validita = _intero_positivo(cfg, "account", "inviti", "giorni_validita")
        self.lunghezza_codice = _intero_positivo(cfg, "account", "inviti", "lunghezza_codice")
        self.byte_id = _intero_positivo(cfg, "account", "inviti", "byte_id")
        self.alfabeto = cfg.prendi("account", "inviti", "alfabeto_codice", tipo=str)
        self.permessi = ottale(cfg, "account", "permessi_file")
        if len(set(self.alfabeto)) < 2 or len(set(self.alfabeto)) != len(self.alfabeto) or any(c.isspace() for c in self.alfabeto):
            raise ErroreConfigurazione(f"{cfg.origine}: account.inviti.alfabeto_codice deve avere almeno 2 caratteri "
                                       "diversi, senza ripetizioni e senza spazi")
        self.scrypt = {k: _intero_positivo(cfg, "account", "inviti", "scrypt", k) for k in PARAMETRI_SCRYPT}
        self.massima_email = cfg.prendi("account", "lunghezza_massima_email", tipo=int)
        fine = cfg.prendi("account", "inviti", "fine_beta")
        if fine is None:
            self.fine_beta: datetime | None = None  # nessuna fine globale: valgono solo le scadenze dei singoli inviti
        else:
            try:
                self.fine_beta = fine_del_giorno(date.fromisoformat(fine))
            except (TypeError, ValueError) as e:
                raise ErroreConfigurazione(f"{cfg.origine}: account.inviti.fine_beta deve essere null o una data "
                                           f"AAAA-MM-GG, trovato {fine!r}") from e
        self._impronta_file = None
        self._inviti: list[Invito] = []
        # deposito None = il file di sempre (percorsi_file.inviti); altrimenti l'archivio di config (corso/deposito.py)
        deposito = deposito or DepositoFile()
        self._su_file = deposito.backend == BACKEND_FILE
        self._contenitore = deposito.contenitore(SPAZIO_INVITI, self.percorso.parent, self.permessi)
        self._nome = self.percorso.name
        if not self._contenitore.esiste(self._nome):
            if not crea_se_manca:
                dove = f"file degli inviti non trovato: {self.percorso}" if self._su_file else \
                    "tabella degli inviti non trovata nel database"
                strumento = "strumenti/inviti.py aggiungi" if self._su_file else \
                    "strumenti/inviti.py --archivio postgres aggiungi (online_neon.ps1 -Azione invito)"
                raise ErroreConfigurazione(f"{dove} (account.modalita = 'inviti'). Crea il primo invito con {strumento}: "
                                           "il server non parte senza")
            self._scrivi([])
        self._prova_scrypt()
        self._rileggi()

    # ------------------------------------------------------------ file

    def _prova_scrypt(self) -> None:
        try:
            self._impronta("prova", "00")
        except ValueError as e:
            raise ErroreConfigurazione(f"{self.cfg.origine}: account.inviti.scrypt non valido ({e})") from e

    def _dove(self) -> str:
        return f"file {self.percorso}" if self._su_file else "documento inviti del database"

    def _sparito(self) -> ErroreDati:
        return ErroreDati(f"file degli inviti sparito: {self.percorso}" if self._su_file else
                          "tabella degli inviti sparita dal database (documento inviti): ricreala dalla copia di sicurezza")

    def _rileggi(self) -> list[Invito]:
        impronta = self._contenitore.impronta(self._nome)
        if impronta is None:
            raise self._sparito()
        if impronta != self._impronta_file:
            testo = self._contenitore.leggi(self._nome)
            if testo is None:  # pragma: no cover (cancellata fra le due letture)
                raise self._sparito()
            try:
                dati = FileInviti.model_validate(json.loads(testo))
            except (json.JSONDecodeError, ValidationError) as e:
                raise ErroreDati(f"tabella degli inviti illeggibile ({self._dove()}): {e}") from e
            email = [i.email for i in dati.inviti]
            ident = [i.id for i in dati.inviti]
            if len(set(email)) != len(email) or len(set(ident)) != len(ident):
                raise ErroreDati(f"tabella degli inviti ({self._dove()}): email o id ripetuti")
            self._inviti = dati.inviti
            self._impronta_file = impronta
        return self._inviti

    def _scrivi(self, inviti: list[Invito]) -> None:
        # su file: dati personali (email) leggibili solo da chi fa girare il server (corso/permessi_file.py)
        self._contenitore.scrivi(self._nome, FileInviti(inviti=inviti).model_dump_json(indent=1))
        self._impronta_file = None

    # ------------------------------------------------------------ codici

    def _impronta(self, codice: str, sale_hex: str) -> str:
        s = self.scrypt
        return hashlib.scrypt(codice.encode("utf-8"), salt=bytes.fromhex(sale_hex), n=s["n"], r=s["r"], p=s["p"],
                              dklen=s["byte_impronta"]).hex()

    def normalizza_codice(self, codice: str) -> str:
        codice = codice.strip()
        return codice if any(c.islower() for c in self.alfabeto) else codice.upper()

    def _nuovo_codice(self) -> tuple[str, str, str]:
        codice = "".join(secrets.choice(self.alfabeto) for _ in range(self.lunghezza_codice))
        sale = secrets.token_hex(self.scrypt["byte_sale"])
        return codice, sale, self._impronta(codice, sale)

    def normalizza_email(self, email: str) -> str:
        email = email.strip().lower()
        if len(email) > self.massima_email or not RE_EMAIL.match(email):
            raise ErroreDati(f"email non valida: {email!r}")
        return email

    # ------------------------------------------------------------ gestione (strumenti/inviti.py)

    def elenco(self) -> list[Invito]:
        return list(self._rileggi())

    def _trova(self, email: str) -> Invito:
        email = self.normalizza_email(email)
        for i in self._rileggi():
            if i.email == email:
                return i
        raise ErroreDati(f"nessun invito per {email}")

    def per_id(self, id_invito: str) -> Invito | None:
        return next((i for i in self._rileggi() if i.id == id_invito), None)

    def aggiungi(self, email: str, giorni: int | None = None, nda: date | None = None, nota: str = "",
                 valido_dal: datetime | None = None) -> tuple[Invito, str]:
        """Crea l'invito e restituisce (invito, codice personale in chiaro): il codice esiste solo qui."""
        email = self.normalizza_email(email)
        inviti = list(self._rileggi())
        if any(i.email == email for i in inviti):
            raise ErroreDati(f"esiste gia' un invito per {email} (usa proroga o nuovo-codice)")
        if self.richiede_nda and nda is None:
            raise ErroreDati("invito rifiutato: manca la data di firma dell'accordo di riservatezza "
                             "(account.inviti.richiede_nda = true: prima l'accordo, poi l'accesso)")
        giorni = self.giorni_validita if giorni is None else giorni
        if giorni < 1:
            raise ErroreDati(f"la durata dell'invito deve essere di almeno 1 giorno, trovato {giorni}")
        codice, sale, impronta = self._nuovo_codice()
        adesso = self.adesso()
        inizio = valido_dal or adesso
        ident = secrets.token_hex(self.byte_id)
        while any(i.id == ident for i in inviti):  # pragma: no cover (collisione di un id casuale)
            ident = secrets.token_hex(self.byte_id)
        invito = Invito(id=ident, email=email, codice_impronta=impronta, sale=sale, creato=adesso, valido_dal=inizio,
                        scade_il=inizio + timedelta(days=giorni), nda_firmato=nda, nota=nota)
        self._scrivi(inviti + [invito])
        return invito, codice

    def _aggiorna(self, email: str, **campi) -> Invito:
        vecchio = self._trova(email)
        nuovo = vecchio.model_copy(update=campi)
        self._scrivi([nuovo if i.id == vecchio.id else i for i in self._rileggi()])
        return nuovo

    def revoca(self, email: str) -> Invito:
        return self._aggiorna(email, stato=STATO_REVOCATO)

    def chiudi(self, email: str) -> Invito:
        return self._aggiorna(email, stato=STATO_CHIUSO)

    def proroga(self, email: str, giorni: int) -> Invito:
        """Sposta la scadenza di `giorni` in avanti, partendo dalla scadenza attuale o da adesso se e' gia' passata."""
        if giorni < 1:
            raise ErroreDati(f"la proroga deve essere di almeno 1 giorno, trovato {giorni}")
        vecchio = self._trova(email)
        return self._aggiorna(email, scade_il=max(vecchio.scade_il, self.adesso()) + timedelta(days=giorni))

    def nuovo_codice(self, email: str) -> tuple[Invito, str]:
        codice, sale, impronta = self._nuovo_codice()
        return self._aggiorna(email, codice_impronta=impronta, sale=sale), codice

    # ------------------------------------------------------------ accesso

    def _validita(self, invito: Invito | None) -> None:
        """Solleva ErroreAccesso con il motivo se l'invito non vale in questo istante (con l'id dell'invito, che va
        solo nel registro degli accessi: la risposta resta quella di sempre)."""
        if invito is None or invito.stato != STATO_ATTIVO:
            raise ErroreAccesso("accesso negato", codice="accesso_negato", invito=invito.id if invito else None)
        adesso = self.adesso()
        if self.fine_beta is not None and adesso >= self.fine_beta:
            raise ErroreAccesso("la beta e' conclusa", codice="beta_conclusa", invito=invito.id)
        if adesso < invito.valido_dal:
            raise ErroreAccesso("invito non ancora valido", codice="invito_non_ancora_valido", invito=invito.id)
        if adesso >= invito.scade_il:
            raise ErroreAccesso("invito scaduto", codice="invito_scaduto", invito=invito.id)

    def verifica(self, email: str, codice: str) -> Invito:
        """L'invito di chi entra, oppure ErroreAccesso. Stesso errore e stesso lavoro per email sconosciuta e
        codice sbagliato; il motivo della scadenza lo vede solo chi ha il codice giusto."""
        email = email.strip().lower()
        invito = next((i for i in self._rileggi() if i.email == email), None)
        # email sconosciuta: si calcola comunque un'impronta (sale fisso di sola forma), cosi' il tempo di risposta
        # non distingue chi e' invitato da chi non lo e'
        sale = invito.sale if invito else "00" * self.scrypt["byte_sale"]
        attesa = invito.codice_impronta if invito else ""
        calcolata = self._impronta(self.normalizza_codice(codice), sale)
        if invito is None or not hmac.compare_digest(calcolata, attesa):
            raise ErroreAccesso("accesso negato", codice="accesso_negato")
        self._validita(invito)
        return invito

    def controlla(self, id_invito: str | None) -> None:
        """A ogni richiesta di una sessione nata da un invito: revoca, scadenza e fine della beta valgono subito."""
        self._validita(self.per_id(id_invito) if id_invito else None)
