"""Migrazioni dello schema del database della beta online (ONLINE-NEON; logica in corso/migrazioni_db.py).

Uso (dalla radice del progetto, con l'ambiente virtuale attivo e la DSN nella variabile d'ambiente
archivio.variabile_dsn, DATABASE_URL; su Windows online_neon.ps1 -Azione migrazioni fa tutto questo):
    python strumenti/migrazioni_db.py applica   applica le migrazioni mancanti (ripetibile: senza novita' non cambia nulla)
    python strumenti/migrazioni_db.py stato     versione attesa, versione nel database, migrazioni mancanti
    python strumenti/migrazioni_db.py sql       stampa il testo SQL di tutte le migrazioni (senza database)
Su Render il comando d'avvio lancia «applica» prima del server (render.yaml).
Codice d'uscita 0; 1 se la richiesta non si puo' eseguire o (stato) il database non e' aggiornato.
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path
from typing import Callable, Mapping

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso import migrazioni_db  # noqa: E402
from corso.config import Config, carica_config  # noqa: E402
from corso.deposito_postgres import dsn_da_ambiente, file_migrazioni  # noqa: E402
from corso.errori import ErrorePiattaforma  # noqa: E402

COMANDI = ("applica", "stato", "sql")


def main(argomenti: list[str] | None = None, cfg: Config | None = None, ambiente: Mapping[str, str] | None = None,
         stampa: Callable[[str], None] = print) -> int:
    ap = argparse.ArgumentParser(description="Migrazioni dello schema del database della beta online")
    ap.add_argument("comando", choices=COMANDI)
    a = ap.parse_args(argomenti)
    try:
        cfg = cfg or carica_config()
        if a.comando == "sql":
            for _, f in file_migrazioni(cfg):
                stampa(f"-- {f.name}")
                stampa(f.read_text(encoding="utf-8"))
            return 0
        dsn = dsn_da_ambiente(cfg, os.environ if ambiente is None else ambiente)
        if a.comando == "applica":
            migrazioni_db.applica(cfg, dsn, stampa)
            return 0
        return 0 if migrazioni_db.stato(cfg, dsn, stampa) else 1
    except ErrorePiattaforma as e:
        stampa(f"ERRORE: {e}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
