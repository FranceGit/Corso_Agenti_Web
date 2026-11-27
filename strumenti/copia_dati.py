"""Copia di sicurezza dei dati della beta online (ONLINE-NEON, 26/11/2026): dal database a un file del PC, e ritorno.

Uso (dalla radice del progetto, ambiente virtuale attivo, DSN nella variabile archivio.variabile_dsn = DATABASE_URL;
su Windows online_neon.ps1 -Azione copia / verifica-copia fanno tutto questo):
    python strumenti/copia_dati.py esporta --cartella C:\\Claude_desktop\\Backup_Corso_Agenti_Web
        scrive <cartella>/<archivio.copie.prefisso_file>AAAA-MM-GG_HHMMSS.json con TUTTI i documenti (stato dei due
        livelli, consegne, sessioni, inviti, verbali degli esercizi) e TUTTE le righe del registro, poi cancella le
        copie della cartella piu' vecchie di archivio.copie.giorni_conservazione giorni (14, come l'informativa).
    python strumenti/copia_dati.py verifica --file <copia>.json
        rilegge la copia (senza database) e stampa i conteggi: prova che la copia e' leggibile e completa.
    python strumenti/copia_dati.py ripristina --file <copia>.json [--esegui]
        rimette la copia in un database VUOTO e gia' migrato (mai sopra dati esistenti): senza --esegui e' una prova a
        secco che stampa solo i conteggi.
La copia contiene dati personali (email negli inviti): va tenuta su un disco cifrato, come le copie di sempre.
Le DSN non compaiono mai per intero (senza password). Codice d'uscita 0; 1 se la richiesta non si puo' eseguire.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import sys
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Callable, Mapping

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.config import Config, carica_config  # noqa: E402
from corso.deposito import SPAZIO_INVITI  # noqa: E402
from corso.deposito_postgres import (  # noqa: E402
    T_ALLEGATI, T_DOCUMENTI, T_REGISTRO, BancaDati, dsn_da_ambiente, oscura_dsn, traduci_errori,
)
from corso.errori import ErroreDati, ErrorePiattaforma  # noqa: E402

FORMATO = "copia-corso-agenti/1"
FORMATO_DATA = "%Y-%m-%d_%H%M%S"
SUFFISSO = ".json"


def orologio_utc() -> datetime:
    return datetime.now(timezone.utc)


class Copia:
    """Legge e scrive il database per la copia (un'unica transazione di sola lettura: una fotografia coerente)."""

    def __init__(self, banca: BancaDati):
        self.banca = banca

    @traduci_errori
    def leggi_tutto(self) -> dict:
        with self.banca.connessione() as conn:
            with conn.transaction():
                conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
                documenti = [{"spazio": r[0], "nome": r[1], "testo": r[2], "versione": r[3]} for r in conn.execute(
                    f"SELECT spazio, nome, testo, versione FROM {T_DOCUMENTI} ORDER BY spazio, nome COLLATE \"C\"").fetchall()]
                registro = [{"giorno": r[0].isoformat(), "riga": r[1]} for r in conn.execute(
                    f"SELECT giorno, riga FROM {T_REGISTRO} ORDER BY n").fetchall()]
                # DISPOSITIVO-SEGNALAZIONI: le schermate delle segnalazioni (migrazione 0002), in base64 nella copia
                allegati = [{"spazio": r[0], "nome": r[1], "dati": base64.b64encode(bytes(r[2])).decode("ascii")}
                            for r in conn.execute(f"SELECT spazio, nome, dati FROM {T_ALLEGATI} "
                                                  "ORDER BY spazio, nome COLLATE \"C\"").fetchall()]
        return {"documenti": documenti, "registro": registro, "allegati": allegati}

    @traduci_errori
    def vuoto(self) -> bool:
        with self.banca.connessione() as conn:
            return not conn.execute(f"SELECT EXISTS (SELECT 1 FROM {T_DOCUMENTI}) OR EXISTS (SELECT 1 FROM {T_REGISTRO}) "
                                    f"OR EXISTS (SELECT 1 FROM {T_ALLEGATI})").fetchone()[0]

    @traduci_errori
    def scrivi_tutto(self, dati: dict) -> None:
        with self.banca.connessione() as conn:
            with conn.transaction():
                for d in dati["documenti"]:
                    conn.execute(f"INSERT INTO {T_DOCUMENTI} (spazio, nome, testo, versione) VALUES (%s, %s, %s, %s)",
                                 (d["spazio"], d["nome"], d["testo"], d["versione"]))
                for r in dati["registro"]:
                    conn.execute(f"INSERT INTO {T_REGISTRO} (giorno, riga) VALUES (%s, %s)",
                                 (date.fromisoformat(r["giorno"]), r["riga"]))
                for a in dati["allegati"]:
                    conn.execute(f"INSERT INTO {T_ALLEGATI} (spazio, nome, dati) VALUES (%s, %s, %s)",
                                 (a["spazio"], a["nome"], base64.b64decode(a["dati"])))


def conteggi(dati: dict) -> list[str]:
    per_spazio = Counter(d["spazio"] for d in dati["documenti"])
    inviti = next((d for d in dati["documenti"] if d["spazio"] == SPAZIO_INVITI), None)
    n_inviti = len(json.loads(inviti["testo"])["inviti"]) if inviti else 0
    giorni = sorted({r["giorno"] for r in dati["registro"]})
    righe = [f"documenti: {len(dati['documenti'])} (" + ", ".join(f"{k} {v}" for k, v in sorted(per_spazio.items())) + ")",
             f"inviti nella tabella: {n_inviti}",
             f"righe del registro: {len(dati['registro'])} in {len(giorni)} giorni"
             + (f" (dal {giorni[0]} al {giorni[-1]})" if giorni else ""),
             f"allegati (schermate delle segnalazioni): {len(dati['allegati'])}"]
    return righe


def leggi_copia(file: Path) -> dict:
    try:
        dati = json.loads(file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        raise ErroreDati(f"copia illeggibile: {file} ({e})") from e
    if not isinstance(dati, dict) or dati.get("formato") != FORMATO or not isinstance(dati.get("documenti"), list) \
            or not isinstance(dati.get("registro"), list) or not isinstance(dati.get("schema"), int):
        raise ErroreDati(f"{file}: non e' una copia del corso (formato atteso {FORMATO})")
    # DISPOSITIVO-SEGNALAZIONI: le copie dello schema 1 non hanno allegati (la tabella nasce con la migrazione 0002)
    dati.setdefault("allegati", [])
    if not isinstance(dati["allegati"], list):
        raise ErroreDati(f"{file}: il campo allegati deve essere un elenco")
    return dati


def pulisci_copie(cfg: Config, cartella: Path, adesso: datetime, stampa: Callable[[str], None]) -> int:
    """Cancella le copie (solo i file con il prefisso di config) piu' vecchie dei giorni di conservazione; la data e'
    quella scritta nel nome del file, non quella del disco (una copia spostata non ringiovanisce)."""
    prefisso = cfg.prendi("archivio", "copie", "prefisso_file", tipo=str)
    giorni = cfg.prendi("archivio", "copie", "giorni_conservazione", tipo=int)
    if isinstance(giorni, bool) or giorni < 1:
        raise ErroreDati(f"{cfg.origine}: archivio.copie.giorni_conservazione deve essere un intero >= 1")
    limite = adesso - timedelta(days=giorni)
    tolte = 0
    for f in sorted(cartella.glob(f"{prefisso}*{SUFFISSO}")):
        try:
            quando = datetime.strptime(f.name[len(prefisso):-len(SUFFISSO)], FORMATO_DATA).replace(tzinfo=timezone.utc)
        except ValueError:
            continue  # non e' una copia di questo strumento: non si tocca
        if quando < limite:
            f.unlink()
            tolte += 1
            stampa(f"cancellata la copia vecchia {f.name} (piu' di {giorni} giorni)")
    return tolte


def esporta(cfg: Config, banca: BancaDati, cartella: Path, adesso: datetime, stampa: Callable[[str], None]) -> Path:
    cartella.mkdir(parents=True, exist_ok=True)
    dati = {"formato": FORMATO, "creata": adesso.isoformat(), "schema": banca.verifica_schema(), **Copia(banca).leggi_tutto()}
    file = cartella / f"{cfg.prendi('archivio', 'copie', 'prefisso_file', tipo=str)}{adesso.strftime(FORMATO_DATA)}{SUFFISSO}"
    tmp = file.with_suffix(".tmp")
    tmp.write_text(json.dumps(dati, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, file)
    leggi_copia(file)  # riletta subito: una copia che non si rilegge non e' una copia
    stampa(f"copia scritta: {file}")
    for r in conteggi(dati):
        stampa(r)
    pulisci_copie(cfg, cartella, adesso, stampa)
    return file


def ripristina(banca: BancaDati, file: Path, esegui: bool, stampa: Callable[[str], None]) -> None:
    dati = leggi_copia(file)
    versione = banca.verifica_schema()
    if dati["schema"] != versione:
        raise ErroreDati(f"la copia e' dello schema {dati['schema']}, il database e' allo schema {versione}")
    copia = Copia(banca)
    if not copia.vuoto():
        raise ErroreDati("il database di destinazione NON e' vuoto: il ripristino non scrive mai sopra dati esistenti "
                         "(crea un progetto/database nuovo, applica le migrazioni, poi ripeti)")
    for r in conteggi(dati):
        stampa(r)
    if not esegui:
        stampa("PROVA A SECCO: nulla scritto (per scrivere aggiungi --esegui)")
        return
    copia.scrivi_tutto(dati)
    stampa("RIPRISTINATA: dati scritti nel database")


def main(argomenti: list[str] | None = None, cfg: Config | None = None, ambiente: Mapping[str, str] | None = None,
         orologio: Callable[[], datetime] = orologio_utc, stampa: Callable[[str], None] = print) -> int:
    ap = argparse.ArgumentParser(description="Copia di sicurezza dei dati della beta online")
    sub = ap.add_subparsers(dest="comando", required=True)
    sub.add_parser("esporta").add_argument("--cartella", type=Path, required=True)
    sub.add_parser("verifica").add_argument("--file", type=Path, required=True)
    r = sub.add_parser("ripristina")
    r.add_argument("--file", type=Path, required=True)
    r.add_argument("--esegui", action="store_true")
    a = ap.parse_args(argomenti)
    banca = None
    try:
        cfg = cfg or carica_config()
        if a.comando == "verifica":
            dati = leggi_copia(a.file)
            stampa(f"copia: {a.file} (creata {dati.get('creata')}, schema {dati['schema']})")
            for riga in conteggi(dati):
                stampa(riga)
            return 0
        banca = BancaDati(cfg, dsn_da_ambiente(cfg, os.environ if ambiente is None else ambiente)).apri()
        stampa(f"database: {oscura_dsn(banca.dsn)}")
        if a.comando == "esporta":
            esporta(cfg, banca, a.cartella, orologio(), stampa)
        else:
            ripristina(banca, a.file, a.esegui, stampa)
    except ErrorePiattaforma as e:
        stampa(f"ERRORE: {e}")
        return 1
    finally:
        if banca is not None:
            banca.chiudi()
    return 0


if __name__ == "__main__":
    sys.exit(main())
