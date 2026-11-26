"""Postgres LOCALE di prova (ONLINE-NEON, 26/11/2026): creato, usato e cancellato dalle prove.

Lezione di CWEG: durante le prove la DSN di produzione era rimasta impostata per sbaglio. Qui:
  - il server Postgres nasce in una cartella temporanea (initdb), ascolta solo su 127.0.0.1 su una porta libera e
    accetta solo connessioni da questo computer;
  - la DSN la costruisce questo modulo e passa da `controlla_locale`: una DSN con un host non locale (host_locali di
    config) e' un errore, mai usata;
  - chi lo usa passa la DSN al server di prova con una variabile d'ambiente DIVERSA da quella vera (archivio.variabile_dsn)
    cambiando la config della prova: il codice del server non vede mai DATABASE_URL durante le prove.
Parametri in esercizi/collaudo/pg_prova.json. Senza initdb/pg_ctl (PC di France) `binari()` restituisce None: chi lo usa
salta le prove sul database dicendolo.

Uso da riga di comando (collaudi): python esercizi/collaudo/pg_prova.py avvia CARTELLA  -> stampa la DSN
                                    python esercizi/collaudo/pg_prova.py ferma CARTELLA
"""
from __future__ import annotations

import glob
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from corso.config import Config  # noqa: E402
from corso.deposito_postgres import dsn_locale  # noqa: E402
from corso.errori import ErroreConfigurazione  # noqa: E402

FILE_PARAMETRI = Path(__file__).with_name("pg_prova.json")
FILE_DSN = "dsn.txt"
CARTELLA_DATI = "dati"


def parametri() -> dict:
    return json.loads(FILE_PARAMETRI.read_text(encoding="utf-8"))


def binari(par: dict | None = None) -> Path | None:
    """La cartella con initdb e pg_ctl (PATH o cartelle_binari, versione piu' alta), None se non c'e'."""
    par = par or parametri()
    da_path = shutil.which("initdb")
    if da_path and shutil.which("pg_ctl"):
        return Path(da_path).parent
    candidati = []
    for schema in par["cartelle_binari"]:
        for c in glob.glob(schema):
            if (Path(c) / "initdb").exists() or (Path(c) / "initdb.exe").exists():
                candidati.append(Path(c))
    return sorted(candidati, key=lambda p: [int(x) if x.isdigit() else x for x in p.parts])[-1] if candidati else None


def controlla_locale(cfg: Config, dsn: str) -> str:
    """La DSN se punta a questo computer; altrimenti errore: le prove non toccano mai un database vero."""
    if not dsn.strip() or not dsn_locale(cfg, dsn):
        raise ErroreConfigurazione("prove: la DSN e' vuota o non e' locale (host non in archivio.postgres.host_locali): "
                                   "le prove non toccano mai un database vero")
    return dsn


def proteggi_ambiente(cfg: Config, ambiente: dict) -> str | None:
    """Prima di ogni prova (tests/conftest.py, esercizi/tests/conftest.py, collaudi): la variabile della DSN vera
    (archivio.variabile_dsn) non deve arrivare al codice provato. Locale = tolta dall'ambiente (None); NON locale =
    restituisce il messaggio con cui le prove si rifiutano di partire (lezione di CWEG: DSN di produzione impostata
    per sbaglio). La DSN non compare mai nel messaggio."""
    variabile = cfg.prendi("archivio", "variabile_dsn", tipo=str)
    dsn = ambiente.get(variabile)
    if not dsn:
        return None
    if not dsn_locale(cfg, dsn):
        return (f"la variabile {variabile} punta a un database NON locale (forse quello vero di Neon): le prove non "
                f"partono. Chiudi questa finestra e lancia le prove da una finestra nuova, senza {variabile}.")
    ambiente.pop(variabile)
    return None


def porta_libera() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class PostgresDiProva:
    def __init__(self, cartella: Path | None = None, par: dict | None = None):
        self.par = par or parametri()
        self.bin = binari(self.par)
        if self.bin is None:
            raise ErroreConfigurazione("Postgres non installato su questo computer (initdb/pg_ctl non trovati: "
                                       f"{FILE_PARAMETRI.name}, cartelle_binari)")
        self.cartella = cartella or Path(tempfile.mkdtemp(prefix="pg_prova_"))
        self.dati = self.cartella / CARTELLA_DATI
        self.porta: int | None = None
        self.utente_sistema = self.par["utente_sistema_se_root"] if hasattr(os, "geteuid") and os.geteuid() == 0 else None

    def _esegui(self, *comando: str) -> subprocess.CompletedProcess:
        prima = ["runuser", "-u", self.utente_sistema, "--"] if self.utente_sistema else []
        return subprocess.run([*prima, *comando], capture_output=True, text=True,
                              timeout=self.par["secondi_avvio"], check=False)

    def avvia(self) -> str:
        self.cartella.mkdir(parents=True, exist_ok=True)
        if self.utente_sistema:
            shutil.chown(self.cartella, user=self.utente_sistema)
            os.chmod(self.cartella, 0o700)
        r = self._esegui(str(self.bin / "initdb"), "-D", str(self.dati), "-U", self.par["utente_database"],
                         "--auth=trust", "--encoding=UTF8", "--locale=C")
        if r.returncode != 0:
            raise ErroreConfigurazione(f"initdb non riuscito: {r.stderr.strip()[-500:]}")
        self.porta = porta_libera()
        opzioni = f"-c listen_addresses=127.0.0.1 -c port={self.porta} -c unix_socket_directories='{self.cartella}' -c fsync=off"
        r = self._esegui(str(self.bin / "pg_ctl"), "-D", str(self.dati), "-o", opzioni, "-l",
                         str(self.cartella / "server.log"), "-w", "-t", str(self.par["secondi_avvio"]), "start")
        if r.returncode != 0:
            log = (self.cartella / "server.log")
            raise ErroreConfigurazione(f"pg_ctl start non riuscito: {r.stderr.strip()[-300:]} "
                                       f"{log.read_text(errors='replace')[-500:] if log.exists() else ''}")
        base = f"postgresql://{self.par['utente_database']}@127.0.0.1:{self.porta}"
        r = self._esegui(str(self.bin / "createdb"), "-h", "127.0.0.1", "-p", str(self.porta), "-U",
                         self.par["utente_database"], self.par["nome_database"])
        if r.returncode != 0:
            raise ErroreConfigurazione(f"createdb non riuscito: {r.stderr.strip()[-300:]}")
        dsn = f"{base}/{self.par['nome_database']}"
        (self.cartella / FILE_DSN).write_text(dsn, encoding="utf-8")  # DSN locale senza password: non e' un segreto
        return dsn

    def crea_database(self, nome: str) -> str:
        """Un database in piu' nello stesso server (es. per provare il ripristino di una copia in un database vuoto)."""
        r = self._esegui(str(self.bin / "createdb"), "-h", "127.0.0.1", "-p", str(self.porta), "-U",
                         self.par["utente_database"], nome)
        if r.returncode != 0:
            raise ErroreConfigurazione(f"createdb {nome} non riuscito: {r.stderr.strip()[-300:]}")
        return f"postgresql://{self.par['utente_database']}@127.0.0.1:{self.porta}/{nome}"

    def ferma(self) -> None:
        if self.dati.exists():
            self._esegui(str(self.bin / "pg_ctl"), "-D", str(self.dati), "-m", "immediate", "-w", "stop")
        shutil.rmtree(self.cartella, ignore_errors=True)


def main(argomenti: list[str]) -> int:
    if len(argomenti) != 2 or argomenti[0] not in ("avvia", "ferma"):
        print("uso: pg_prova.py avvia|ferma CARTELLA")
        return 1
    pg = PostgresDiProva(Path(argomenti[1]))
    if argomenti[0] == "avvia":
        print(pg.avvia())
    else:
        pg.ferma()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
