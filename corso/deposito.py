"""Archivio dei dati che devono sopravvivere a un riavvio (ONLINE-NEON, 26/11/2026): contratto comune e archivio su file.

Due archivi con lo stesso contratto, scelti da `archivio.backend` (config/piattaforma.json):
  - "file" (questo modulo): le cartelle di sempre, gli stessi nomi di file e la stessa scrittura atomica di prima
    (file temporaneo + os.replace). Default dell'alpha e del PC di France: nulla cambia rispetto a prima;
  - "postgres" (corso/deposito_postgres.py): un database PostgreSQL (Neon sul server della beta su Render).

Il contratto ha due forme, quelle che il server usa davvero:
  - `Contenitore`: documenti di testo (JSON) con un nome, letti e riscritti per intero (stato degli studenti dei due
    livelli, consegne con quota, sessioni, inviti, verbali degli esercizi). Il nome e' quello del file di sempre
    (es. «<impronta dell'email>.json»), anche con sottocartelle («<studente>/tentativi/e01_0001.json»);
  - `RigheDelGiorno`: righe aggiunte in coda e raccolte per giorno (registro degli accessi), cancellabili un giorno
    alla volta (pulizia dei 90 giorni);
  - `Allegati` (DISPOSITIVO-SEGNALAZIONI, 27/11/2026): file binari con un nome (schermate delle segnalazioni).
Chi usa un contenitore non sa dove stanno i dati: lo stesso codice, le stesse garanzie (impronte e non email nei
nomi, nessun segreto in chiaro) su file e su database. Le prove di contratto (tests/test_archivio_contratto.py)
girano identiche sui due archivi.

Nessun ripiego: un archivio postgres che non risponde ferma il server (apri_deposito), mai un passaggio ai file.
"""
from __future__ import annotations

import os
from abc import ABC, abstractmethod
from datetime import date
from pathlib import Path
from typing import Mapping

from .config import Config
from .errori import ErroreConfigurazione, ErroreDati
from .permessi_file import applica as applica_permessi

BACKEND_FILE = "file"
BACKEND_POSTGRES = "postgres"
BACKENDS = (BACKEND_FILE, BACKEND_POSTGRES)
SUFFISSO_TEMPORANEO = ".tmp"
SEPARATORE = "/"

# Nomi degli spazi dei documenti nel database (come i nomi delle tabelle: parte dello schema, non parametri). Su file
# ogni spazio e' la cartella di sempre, scelta da chi crea il contenitore.
SPAZIO_STATO_LIVELLO1 = "stato_livello1"
SPAZIO_STATO_OFFICINA = "stato_officina"
SPAZIO_CONSEGNE = "consegne"
SPAZIO_SESSIONI = "sessioni"
SPAZIO_INVITI = "inviti"
PREFISSO_SPAZIO_TENTATIVI = "tentativi_"
# DISPOSITIVO-SEGNALAZIONI (27/11/2026): chiavi pubbliche dei browser legati agli inviti, segnalazioni dei tester
# (documenti) e loro schermate (allegati binari, tabella corso_allegati della migrazione 0002)
SPAZIO_DISPOSITIVI = "dispositivi"
SPAZIO_SEGNALAZIONI = "segnalazioni"


def backend_di(cfg: Config) -> str:
    nome = cfg.prendi("archivio", "backend", tipo=str)
    if nome not in BACKENDS:
        raise ErroreConfigurazione(f"{cfg.origine}: archivio.backend '{nome}' non previsto (disponibili: {', '.join(BACKENDS)})")
    return nome


def config_con_backend(cfg: Config, backend: str | None) -> Config:
    """La config con archivio.backend = `backend` (strumenti: --archivio postgres); None = la config com'e'."""
    if backend is None:
        return cfg
    if backend not in BACKENDS:
        raise ErroreConfigurazione(f"archivio '{backend}' non previsto (disponibili: {', '.join(BACKENDS)})")
    import copy
    dati = copy.deepcopy(cfg._dati)
    cfg.prendi("archivio", "backend")  # la chiave deve esistere
    dati["archivio"]["backend"] = backend
    return Config(dati, f"{cfg.origine} [archivio {backend}]")


def controlla_nome(nome: str) -> str:
    """Un nome di documento: relativo, senza «..», senza parti vuote (su file non deve uscire dalla sua cartella)."""
    parti = nome.split(SEPARATORE)
    if not nome or nome.startswith(SEPARATORE) or "\\" in nome or any(p in ("", ".", "..") for p in parti):
        raise ErroreDati(f"archivio: nome di documento non valido {nome!r}")
    return nome


class Contenitore(ABC):
    """Documenti di testo con un nome, letti e riscritti per intero."""

    @abstractmethod
    def leggi(self, nome: str) -> str | None:
        """Il testo del documento, None se non esiste."""

    @abstractmethod
    def scrivi(self, nome: str, testo: str) -> None:
        """Crea o sostituisce il documento per intero (chi legge vede il vecchio o il nuovo, mai un pezzo)."""

    @abstractmethod
    def cancella(self, nome: str) -> bool:
        """Toglie il documento; False se non c'era."""

    @abstractmethod
    def elenca(self, prefisso: str = "", suffisso: str = "") -> list[str]:
        """Nomi dei documenti che cominciano con `prefisso` e finiscono con `suffisso`, in ordine."""

    @abstractmethod
    def impronta(self, nome: str):
        """Valore che cambia quando il documento cambia (None se non esiste): per rileggerlo solo se serve."""

    def esiste(self, nome: str) -> bool:
        return self.impronta(nome) is not None

    def leggi_molti(self, prefisso: str = "", suffisso: str = "") -> list[tuple[str, str]]:
        """(nome, testo) dei documenti di `elenca`, in ordine (il database lo fa con una sola richiesta)."""
        coppie = []
        for nome in self.elenca(prefisso, suffisso):
            testo = self.leggi(nome)
            if testo is not None:
                coppie.append((nome, testo))
        return coppie

    def cancella_con_prefisso(self, prefisso: str) -> int:
        """Toglie tutti i documenti che cominciano con `prefisso` (es. i verbali di uno studente). Quanti ne ha tolti."""
        return sum(1 for nome in self.elenca(prefisso) if self.cancella(nome))

    def peso(self, prefisso: str = "") -> int:
        """Byte (UTF-8) dei documenti che cominciano con `prefisso` (DISPOSITIVO-SEGNALAZIONI: tetto dello spazio)."""
        return sum(len(testo.encode("utf-8")) for _nome, testo in self.leggi_molti(prefisso))


class ContenitoreFile(Contenitore):
    """Documenti come file in una cartella: nome del documento = percorso relativo del file."""

    def __init__(self, cartella: Path, permessi: int | None = None):
        self.cartella = cartella
        self.permessi = permessi  # None = permessi di sistema (come prima per stato e consegne)

    def percorso(self, nome: str) -> Path:
        return self.cartella / controlla_nome(nome)

    def leggi(self, nome: str) -> str | None:
        f = self.percorso(nome)
        return f.read_text(encoding="utf-8") if f.is_file() else None

    def scrivi(self, nome: str, testo: str) -> None:
        f = self.percorso(nome)
        f.parent.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(SUFFISSO_TEMPORANEO)
        tmp.write_text(testo, encoding="utf-8")
        if self.permessi is not None:
            applica_permessi(tmp, self.permessi)  # dove il sistema non ha permessi POSIX lo dichiara l'avvio
        os.replace(tmp, f)

    def cancella(self, nome: str) -> bool:
        f = self.percorso(nome)
        if not f.is_file():
            return False
        f.unlink()
        return True

    def elenca(self, prefisso: str = "", suffisso: str = "") -> list[str]:
        cartella_rel, _, inizio = prefisso.rpartition(SEPARATORE)
        cartella = self.cartella / cartella_rel if cartella_rel else self.cartella
        if not cartella.is_dir():
            return []
        radice = f"{cartella_rel}{SEPARATORE}" if cartella_rel else ""
        nomi = []
        for f in cartella.rglob("*"):
            if not f.is_file() or f.suffix == SUFFISSO_TEMPORANEO:
                continue
            rel = radice + f.relative_to(cartella).as_posix()
            if rel.startswith(prefisso) and rel.endswith(suffisso):
                nomi.append(rel)
        return sorted(nomi)

    def impronta(self, nome: str):
        try:
            st = self.percorso(nome).stat()
        except FileNotFoundError:
            return None
        return (st.st_mtime_ns, st.st_size)


class Allegati(ABC):
    """DISPOSITIVO-SEGNALAZIONI (27/11/2026): file binari con un nome (schermate delle segnalazioni), scritti una volta.
    Stesse regole dei nomi dei documenti (controlla_nome); su file sono file in una cartella, su postgres righe bytea."""

    @abstractmethod
    def scrivi(self, nome: str, dati: bytes) -> None:
        """Crea o sostituisce l'allegato per intero."""

    @abstractmethod
    def leggi(self, nome: str) -> bytes | None:
        """I byte dell'allegato, None se non esiste."""

    @abstractmethod
    def cancella(self, nome: str) -> bool:
        """Toglie l'allegato; False se non c'era."""

    @abstractmethod
    def elenca(self, prefisso: str = "") -> list[str]:
        """Nomi degli allegati che cominciano con `prefisso`, in ordine."""

    @abstractmethod
    def peso(self) -> int:
        """Byte di tutti gli allegati dello spazio (tetto dello spazio totale)."""


class AllegatiFile(Allegati):
    def __init__(self, cartella: Path, permessi: int | None = None):
        self.cartella = cartella
        self.permessi = permessi

    def percorso(self, nome: str) -> Path:
        return self.cartella / controlla_nome(nome)

    def scrivi(self, nome: str, dati: bytes) -> None:
        f = self.percorso(nome)
        f.parent.mkdir(parents=True, exist_ok=True)
        tmp = f.with_name(f.name + SUFFISSO_TEMPORANEO)
        tmp.write_bytes(dati)
        if self.permessi is not None:
            applica_permessi(tmp, self.permessi)
        os.replace(tmp, f)

    def leggi(self, nome: str) -> bytes | None:
        f = self.percorso(nome)
        return f.read_bytes() if f.is_file() else None

    def cancella(self, nome: str) -> bool:
        f = self.percorso(nome)
        if not f.is_file():
            return False
        f.unlink()
        return True

    def _file(self):
        if not self.cartella.is_dir():
            return []
        return [f for f in self.cartella.rglob("*") if f.is_file() and not f.name.endswith(SUFFISSO_TEMPORANEO)]

    def elenca(self, prefisso: str = "") -> list[str]:
        return sorted(n for n in (f.relative_to(self.cartella).as_posix() for f in self._file()) if n.startswith(prefisso))

    def peso(self) -> int:
        return sum(f.stat().st_size for f in self._file())


class RigheDelGiorno(ABC):
    """Righe di testo aggiunte in coda, raccolte per giorno (registro degli accessi)."""

    @abstractmethod
    def prova_scrittura(self) -> None:
        """All'avvio: solleva OSError (o l'errore dell'archivio) se non si puo' scrivere."""

    @abstractmethod
    def aggiungi(self, giorno: date, riga: str) -> None:
        """Aggiunge la riga in coda a quelle del giorno."""

    @abstractmethod
    def giorni(self) -> list[date]:
        """I giorni che hanno righe, in ordine."""

    @abstractmethod
    def righe(self, giorno: date) -> list[str]:
        """Le righe del giorno, nell'ordine in cui sono state aggiunte."""

    @abstractmethod
    def cancella_giorno(self, giorno: date) -> None:
        """Toglie tutte le righe del giorno."""


class Deposito(ABC):
    """Un archivio: fornisce i contenitori e le righe del registro, sapendo dove stanno i dati."""

    backend: str

    @abstractmethod
    def contenitore(self, spazio: str, cartella: Path, permessi: int | None = None) -> Contenitore:
        """Il contenitore dello `spazio`. `cartella` e `permessi` valgono solo per l'archivio su file (la cartella di
        sempre); il database usa lo spazio."""

    @abstractmethod
    def righe_registro(self, cartella: Path, permessi: int | None) -> RigheDelGiorno:
        """Le righe del registro degli accessi (`cartella` e `permessi` valgono solo su file)."""

    def allegati(self, spazio: str, cartella: Path, permessi: int | None = None) -> Allegati:
        """DISPOSITIVO-SEGNALAZIONI: gli allegati binari dello `spazio` (`cartella` e `permessi` valgono solo su file)."""
        raise NotImplementedError(f"archivio {self.backend}: allegati binari non previsti")

    def dati_su_disco(self) -> bool:
        """Vero se i dati personali (inviti, sessioni, registro) stanno in file del server (avviso dei permessi POSIX)."""
        return False

    def stato(self) -> dict:
        """Per il controllo di salute: backend e, dove serve, versione dello schema e tempo della prova."""
        return {"archivio": self.backend}

    def chiudi(self) -> None:
        """Rilascia le connessioni (database); su file non c'e' nulla da chiudere."""


class DepositoFile(Deposito):
    backend = BACKEND_FILE

    def contenitore(self, spazio: str, cartella: Path, permessi: int | None = None) -> Contenitore:
        return ContenitoreFile(cartella, permessi)

    def righe_registro(self, cartella: Path, permessi: int | None) -> RigheDelGiorno:
        from .registro import RigheFile  # il formato dei file del registro e' del registro
        return RigheFile(cartella, permessi)

    def allegati(self, spazio: str, cartella: Path, permessi: int | None = None) -> Allegati:
        return AllegatiFile(cartella, permessi)

    def dati_su_disco(self) -> bool:
        return True


def apri_deposito(cfg: Config, ambiente: Mapping[str, str] | None = None) -> Deposito:
    """L'archivio chiesto dalla config. Con 'postgres' si collega subito e verifica lo schema: variabile mancante,
    database che non risponde o schema non aggiornato fermano il server con un messaggio chiaro (mai i file)."""
    if backend_di(cfg) == BACKEND_FILE:
        return DepositoFile()
    from .deposito_postgres import DepositoPostgres, dsn_da_ambiente  # psycopg serve solo con questo archivio
    return DepositoPostgres.apri(cfg, dsn_da_ambiente(cfg, os.environ if ambiente is None else ambiente))
