"""Archivio su PostgreSQL (ONLINE-NEON, 26/11/2026): stesso contratto di corso/deposito.py, dati in un database.

Scelte (riprese da CWEG, gia' in produzione su Render free + Neon free) e perche':
  - psycopg3 diretto, nessun ORM: tre tabelle e SQL scritto a mano; psycopg si importa solo qui, quindi l'alpha e il
    PC di France con l'archivio su file non ne hanno bisogno;
  - documenti di testo opachi (colonna `text`, non `jsonb`): il database conserva il testo esattamente come lo
    scriverebbe il file (stesso JSON, stesso ordine delle chiavi). Nessuna richiesta guarda dentro un documento:
    i campi nuovi dello stato dello studente non chiedono migrazioni, come oggi sui file;
  - DSN normalizzata, mai indovinata: `postgres://` e `postgresql+psycopg://` diventano `postgresql://` e si aggiunge
    `sslmode` (archivio.postgres.sslmode_predefinito) se manca, tranne per gli host locali;
  - pool con prova della connessione prima dell'uso e vita breve (archivio.postgres.*): Neon gratuito si sospende
    dopo 5 minuti; la prima richiesta dopo il risveglio trova una connessione nuova invece di un errore;
  - versione dello schema verificata all'avvio: se il database non e' stato migrato o e' indietro, il server non
    parte e dice di lanciare strumenti/migrazioni_db.py. Un server che scrive in uno schema che non capisce perde dati.
Nei messaggi e nel log la DSN compare solo senza password (oscura_dsn).
"""
from __future__ import annotations

import functools
import logging
import re
import time
from datetime import date
from pathlib import Path
from typing import Mapping
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from .config import RADICE_PROGETTO, Config
from .deposito import BACKEND_POSTGRES, Allegati, Contenitore, Deposito, RigheDelGiorno, controlla_nome
from .errori import ErroreConfigurazione, ErroreDati
from .limiti import intero_positivo

log = logging.getLogger(__name__)

# Nomi delle tabelle e della riga della versione: una sola fonte per il codice; i file SQL di migrazioni_db/ li
# ripetono (prova: tests/test_archivio_contratto.py controlla che lo schema migrato abbia queste tabelle).
T_META = "corso_meta"
T_DOCUMENTI = "corso_documenti"
T_REGISTRO = "corso_registro"
T_MIGRAZIONI = "corso_migrazioni"
T_ALLEGATI = "corso_allegati"  # DISPOSITIVO-SEGNALAZIONI: migrazione 0002
CHIAVE_VERSIONE = "versione_schema"
SCHEMI_AMMESSI = ("postgres", "postgresql")
RE_MIGRAZIONE = re.compile(r"^(\d{4})_[a-z0-9_]+\.sql$")


def traduci_errori(funzione):
    """Un errore del database durante il servizio diventa ErroreDati (risposta 500 con il motivo, mai la DSN): una
    scrittura fallita non passa mai in silenzio, e chi chiama (es. il registro) riceve l'errore che gia' conosce."""
    @functools.wraps(funzione)
    def avvolta(self, *argomenti, **opzioni):
        try:
            return funzione(self, *argomenti, **opzioni)
        except Exception as e:
            if type(e).__module__.split(".")[0] in ("psycopg", "psycopg_pool"):
                raise ErroreDati(f"archivio postgres: {funzione.__name__} non riuscito ({type(e).__name__}: {e})") from e
            raise
    return avvolta


class ErroreArchivio(ErroreConfigurazione):
    """L'archivio postgres non si puo' usare (variabile mancante, database muto, schema vecchio): il server non parte."""


def dsn_da_ambiente(cfg: Config, ambiente: Mapping[str, str]) -> str:
    variabile = cfg.prendi("archivio", "variabile_dsn", tipo=str)
    dsn = (ambiente.get(variabile) or "").strip()
    if not dsn:
        raise ErroreArchivio(
            f"archivio.backend = 'postgres' ma la variabile d'ambiente {variabile} e' vuota o manca: il server non "
            f"parte (su Render: incollala in Environment; sul PC: $env:{variabile} nella finestra di PowerShell)")
    return dsn


def host_della_dsn(dsn: str) -> str:
    parti = urlsplit(dsn.strip())
    query = dict(parse_qsl(parti.query, keep_blank_values=True))
    return (parti.hostname or query.get("host", "") or "").lower()


def dsn_locale(cfg: Config, dsn: str) -> bool:
    """Vero se la DSN punta a questo computer (host_locali o socket)."""
    host = host_della_dsn(dsn)
    return host in cfg.prendi("archivio", "postgres", "host_locali", tipo=list) or host.startswith("/")


def normalizza_dsn(cfg: Config, grezza: str) -> str:
    """DSN che psycopg accetta, con sslmode esplicito (tranne per gli host locali). Errore se non e' postgres."""
    dsn = (grezza or "").strip()
    if not dsn:
        raise ErroreArchivio("la DSN del database e' vuota")
    parti = urlsplit(dsn)
    schema = parti.scheme.lower().split("+", 1)[0]
    if schema not in SCHEMI_AMMESSI:
        raise ErroreArchivio(f"la DSN del database non comincia con postgresql:// (schema {parti.scheme!r}): "
                             "copia dal pannello di Neon la stringa di connessione intera")
    parti = parti._replace(scheme="postgresql")
    query = dict(parse_qsl(parti.query, keep_blank_values=True))
    if "sslmode" not in query:
        if dsn_locale(cfg, dsn):
            log.info("archivio postgres: host locale, nessun sslmode aggiunto")
        else:
            query["sslmode"] = cfg.prendi("archivio", "postgres", "sslmode_predefinito", tipo=str)
    return urlunsplit(parti._replace(query=urlencode(query)))


def oscura_dsn(dsn: str) -> str:
    """La DSN senza password, per i messaggi e il log (mai la DSN intera)."""
    parti = urlsplit(dsn)
    if parti.password:
        parti = parti._replace(netloc=parti.netloc.replace(f":{parti.password}@", ":***@"))
    return urlunsplit(parti)


def file_migrazioni(cfg: Config) -> list[tuple[int, Path]]:
    """(numero, file) delle migrazioni, in ordine; numeri consecutivi da 1, altrimenti errore."""
    cartella = RADICE_PROGETTO / cfg.prendi("archivio", "postgres", "cartella_migrazioni", tipo=str)
    if not cartella.is_dir():
        raise ErroreConfigurazione(f"archivio.postgres.cartella_migrazioni: cartella {cartella} assente")
    trovate = []
    for f in sorted(cartella.iterdir()):
        m = RE_MIGRAZIONE.match(f.name)
        if m:
            trovate.append((int(m.group(1)), f))
    numeri = [n for n, _ in trovate]
    if not numeri or numeri != list(range(1, len(numeri) + 1)):
        raise ErroreConfigurazione(f"{cartella}: le migrazioni devono essere NNNN_nome.sql numerate da 0001 senza buchi "
                                   f"(trovate {numeri})")
    return trovate


def versione_attesa(cfg: Config) -> int:
    """La versione dello schema di questo codice: il numero dell'ultima migrazione."""
    return file_migrazioni(cfg)[-1][0]


class BancaDati:
    """Il collegamento al database: pool di connessioni, versione dello schema, misura per il controllo di salute."""

    def __init__(self, cfg: Config, dsn: str):
        self.cfg = cfg
        self.dsn = normalizza_dsn(cfg, dsn)
        self.minimo = cfg.prendi("archivio", "postgres", "pool_minimo", tipo=int)
        self.massimo = intero_positivo(cfg, "archivio", "postgres", "pool_massimo")
        if isinstance(self.minimo, bool) or not 0 <= self.minimo <= self.massimo:
            raise ErroreConfigurazione(f"{cfg.origine}: archivio.postgres.pool_minimo deve stare fra 0 e pool_massimo "
                                       f"({self.massimo}), trovato {self.minimo!r}")
        self.secondi = intero_positivo(cfg, "archivio", "postgres", "secondi_connessione")
        self.vita = intero_positivo(cfg, "archivio", "postgres", "secondi_vita_connessione")
        self.nome = cfg.prendi("archivio", "postgres", "nome_applicazione", tipo=str)
        self._pool = None

    def apri(self) -> "BancaDati":
        try:
            import psycopg  # noqa: F401
            from psycopg_pool import ConnectionPool
        except ImportError as e:  # pragma: no cover (i pacchetti sono in requirements.txt)
            raise ErroreArchivio("l'archivio postgres richiede psycopg e psycopg_pool (requirements.txt): "
                                 f"pip install -r requirements.txt ({e})") from e
        try:
            self._pool = ConnectionPool(
                conninfo=self.dsn, min_size=self.minimo, max_size=self.massimo,
                check=ConnectionPool.check_connection,  # connessione provata prima dell'uso: riconnessione dopo il risveglio
                max_lifetime=float(self.vita), timeout=float(self.secondi), open=True,
                kwargs={"connect_timeout": self.secondi, "application_name": self.nome})
            self._pool.wait(timeout=float(self.secondi))
        except Exception as e:  # noqa: BLE001 (tradotto e rilanciato con il motivo)
            self.chiudi()
            raise ErroreArchivio(f"il database {oscura_dsn(self.dsn)} non risponde entro {self.secondi} secondi "
                                 f"({type(e).__name__}): il server non parte") from e
        return self

    def connessione(self):
        if self._pool is None:
            raise ErroreDati("archivio postgres usato prima dell'apertura o dopo la chiusura")
        return self._pool.connection()

    def versione_schema(self) -> int | None:
        """Versione scritta dalle migrazioni; None se il database non e' mai stato migrato."""
        with self.connessione() as conn:
            esiste = conn.execute("SELECT to_regclass(%s) IS NOT NULL", (T_META,)).fetchone()[0]
            if not esiste:
                return None
            riga = conn.execute(f"SELECT valore FROM {T_META} WHERE chiave = %s", (CHIAVE_VERSIONE,)).fetchone()
        if riga is None:
            raise ErroreArchivio(f"la tabella {T_META} non ha la riga {CHIAVE_VERSIONE}: lo schema non viene dalle "
                                 "migrazioni del corso")
        return int(riga[0])

    def verifica_schema(self) -> int:
        attesa = versione_attesa(self.cfg)
        trovata = self.versione_schema()
        if trovata != attesa:
            stato = "non e' mai stato migrato" if trovata is None else f"ha lo schema versione {trovata}"
            raise ErroreArchivio(f"il database {stato}, questo codice vuole la versione {attesa}: applica le migrazioni "
                                 "(python strumenti/migrazioni_db.py applica) e riavvia: il server non parte")
        return trovata

    def misura(self) -> float:
        """Millisecondi di una richiesta minima (controllo di salute)."""
        inizio = time.perf_counter()
        with self.connessione() as conn:
            conn.execute("SELECT 1").fetchone()
        return round((time.perf_counter() - inizio) * 1000, 1)

    def chiudi(self) -> None:
        if self._pool is not None:
            self._pool.close()
            self._pool = None


class ContenitorePostgres(Contenitore):
    def __init__(self, banca: BancaDati, spazio: str):
        self.banca = banca
        self.spazio = spazio

    @traduci_errori
    def leggi(self, nome: str) -> str | None:
        with self.banca.connessione() as conn:
            riga = conn.execute(f"SELECT testo FROM {T_DOCUMENTI} WHERE spazio = %s AND nome = %s",
                                (self.spazio, controlla_nome(nome))).fetchone()
        return riga[0] if riga else None

    @traduci_errori
    def scrivi(self, nome: str, testo: str) -> None:
        with self.banca.connessione() as conn:
            conn.execute(
                f"INSERT INTO {T_DOCUMENTI} (spazio, nome, testo) VALUES (%s, %s, %s) "
                f"ON CONFLICT (spazio, nome) DO UPDATE SET testo = EXCLUDED.testo, "
                f"versione = {T_DOCUMENTI}.versione + 1, aggiornato = now()",
                (self.spazio, controlla_nome(nome), testo))

    @traduci_errori
    def cancella(self, nome: str) -> bool:
        with self.banca.connessione() as conn:
            cur = conn.execute(f"DELETE FROM {T_DOCUMENTI} WHERE spazio = %s AND nome = %s",
                               (self.spazio, controlla_nome(nome)))
            return cur.rowcount > 0

    @staticmethod
    def _filtro(prefisso: str, suffisso: str) -> tuple[str, tuple]:
        # confronto per inizio/fine senza LIKE: i nomi possono contenere «_» e «%», che per LIKE sono jolly
        return ("left(nome, %s) = %s AND right(nome, %s) = %s",
                (len(prefisso), prefisso, len(suffisso), suffisso))

    @traduci_errori
    def elenca(self, prefisso: str = "", suffisso: str = "") -> list[str]:
        filtro, valori = self._filtro(prefisso, suffisso)
        with self.banca.connessione() as conn:
            righe = conn.execute(f"SELECT nome FROM {T_DOCUMENTI} WHERE spazio = %s AND {filtro} ORDER BY nome COLLATE \"C\"",
                                 (self.spazio, *valori)).fetchall()
        return [r[0] for r in righe]

    @traduci_errori
    def leggi_molti(self, prefisso: str = "", suffisso: str = "") -> list[tuple[str, str]]:
        filtro, valori = self._filtro(prefisso, suffisso)
        with self.banca.connessione() as conn:
            righe = conn.execute(f"SELECT nome, testo FROM {T_DOCUMENTI} WHERE spazio = %s AND {filtro} "
                                 "ORDER BY nome COLLATE \"C\"", (self.spazio, *valori)).fetchall()
        return [(r[0], r[1]) for r in righe]

    @traduci_errori
    def impronta(self, nome: str):
        with self.banca.connessione() as conn:
            riga = conn.execute(f"SELECT versione FROM {T_DOCUMENTI} WHERE spazio = %s AND nome = %s",
                                (self.spazio, controlla_nome(nome))).fetchone()
        return riga[0] if riga else None

    @traduci_errori
    def peso(self, prefisso: str = "") -> int:
        filtro, valori = self._filtro(prefisso, "")
        with self.banca.connessione() as conn:
            return int(conn.execute(f"SELECT coalesce(sum(octet_length(testo)), 0) FROM {T_DOCUMENTI} "
                                    f"WHERE spazio = %s AND {filtro}", (self.spazio, *valori)).fetchone()[0])


class AllegatiPostgres(Allegati):
    """DISPOSITIVO-SEGNALAZIONI: allegati binari nella tabella corso_allegati (bytea), uno per riga."""

    def __init__(self, banca: BancaDati, spazio: str):
        self.banca = banca
        self.spazio = spazio

    @traduci_errori
    def scrivi(self, nome: str, dati: bytes) -> None:
        with self.banca.connessione() as conn:
            conn.execute(f"INSERT INTO {T_ALLEGATI} (spazio, nome, dati) VALUES (%s, %s, %s) ON CONFLICT (spazio, nome) "
                         "DO UPDATE SET dati = EXCLUDED.dati, aggiornato = now()", (self.spazio, controlla_nome(nome), dati))

    @traduci_errori
    def leggi(self, nome: str) -> bytes | None:
        with self.banca.connessione() as conn:
            riga = conn.execute(f"SELECT dati FROM {T_ALLEGATI} WHERE spazio = %s AND nome = %s",
                                (self.spazio, controlla_nome(nome))).fetchone()
        return bytes(riga[0]) if riga else None

    @traduci_errori
    def cancella(self, nome: str) -> bool:
        with self.banca.connessione() as conn:
            return conn.execute(f"DELETE FROM {T_ALLEGATI} WHERE spazio = %s AND nome = %s",
                                (self.spazio, controlla_nome(nome))).rowcount > 0

    @traduci_errori
    def elenca(self, prefisso: str = "") -> list[str]:
        with self.banca.connessione() as conn:
            righe = conn.execute(f"SELECT nome FROM {T_ALLEGATI} WHERE spazio = %s AND left(nome, %s) = %s "
                                 "ORDER BY nome COLLATE \"C\"", (self.spazio, len(prefisso), prefisso)).fetchall()
        return [r[0] for r in righe]

    @traduci_errori
    def peso(self) -> int:
        with self.banca.connessione() as conn:
            return int(conn.execute(f"SELECT coalesce(sum(octet_length(dati)), 0) FROM {T_ALLEGATI} WHERE spazio = %s",
                                    (self.spazio,)).fetchone()[0])


class RighePostgres(RigheDelGiorno):
    def __init__(self, banca: BancaDati):
        self.banca = banca

    @traduci_errori
    def prova_scrittura(self) -> None:
        # una riga provata e annullata: verifica il permesso di scrivere senza lasciare traccia
        with self.banca.connessione() as conn:
            with conn.transaction(force_rollback=True):
                conn.execute(f"INSERT INTO {T_REGISTRO} (giorno, riga) VALUES (CURRENT_DATE, '')")

    @traduci_errori
    def aggiungi(self, giorno: date, riga: str) -> None:
        with self.banca.connessione() as conn:
            conn.execute(f"INSERT INTO {T_REGISTRO} (giorno, riga) VALUES (%s, %s)", (giorno, riga))

    @traduci_errori
    def giorni(self) -> list[date]:
        with self.banca.connessione() as conn:
            return [r[0] for r in conn.execute(f"SELECT DISTINCT giorno FROM {T_REGISTRO} ORDER BY giorno").fetchall()]

    @traduci_errori
    def righe(self, giorno: date) -> list[str]:
        with self.banca.connessione() as conn:
            return [r[0] for r in conn.execute(f"SELECT riga FROM {T_REGISTRO} WHERE giorno = %s ORDER BY n",
                                               (giorno,)).fetchall()]

    @traduci_errori
    def cancella_giorno(self, giorno: date) -> None:
        with self.banca.connessione() as conn:
            conn.execute(f"DELETE FROM {T_REGISTRO} WHERE giorno = %s", (giorno,))


class DepositoPostgres(Deposito):
    backend = BACKEND_POSTGRES

    def __init__(self, banca: BancaDati):
        self.banca = banca

    @classmethod
    def apri(cls, cfg: Config, dsn: str) -> "DepositoPostgres":
        banca = BancaDati(cfg, dsn).apri()
        try:
            versione = banca.verifica_schema()
        except Exception:
            banca.chiudi()
            raise
        log.warning("archivio postgres pronto: %s (schema versione %d, connessioni %d-%d)",
                    oscura_dsn(banca.dsn), versione, banca.minimo, banca.massimo)
        return cls(banca)

    def contenitore(self, spazio: str, cartella: Path, permessi: int | None = None) -> Contenitore:
        return ContenitorePostgres(self.banca, spazio)

    def righe_registro(self, cartella: Path, permessi: int | None) -> RigheDelGiorno:
        return RighePostgres(self.banca)

    def allegati(self, spazio: str, cartella: Path, permessi: int | None = None) -> Allegati:
        return AllegatiPostgres(self.banca, spazio)

    @traduci_errori
    def stato(self) -> dict:
        return {"archivio": self.backend, "schema": self.banca.versione_schema(), "millisecondi": self.banca.misura()}

    def chiudi(self) -> None:
        self.banca.chiudi()
