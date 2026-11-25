"""Server del collaudo nel browser simulato: il portale vero, con stato in una cartella temporanea.

Le lezioni sono copiate solo se il loro modulo JS esiste (i cantieri paralleli delle lezioni lasciano a volte
file a meta' lavoro): cosi' il collaudo degli esercizi non dipende dal loro stato intermedio.
Uso: python esercizi/collaudo/server_collaudo.py PORTA CARTELLA_TEMPORANEA [--filigrana]
--filigrana (PROTEZIONI P4): applica le modifiche di esercizi/collaudo/filigrana_collaudo.json (filigrana visibile
accesa, profilo alpha con accesso stub), per tests_js/layout_chrome.mjs --filigrana.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import uvicorn  # noqa: E402

from corso.app import crea_app  # noqa: E402
from corso.config import Config  # noqa: E402
from corso.errori import ErroreConfigurazione  # noqa: E402
from esercizi.tests.conftest import config_portale  # noqa: E402

FILE_FILIGRANA = Path(__file__).with_name("filigrana_collaudo.json")
OPZIONE_FILIGRANA = "--filigrana"


def con_modifiche(cfg: Config, file: Path) -> Config:
    """La config con le modifiche del file ({"a.b.c": valore}; le chiavi _why... sono documentazione). Una chiave che
    non esiste nella config e' un errore che la nomina: nessuna chiave nuova inventata dal collaudo."""
    dati = json.loads(json.dumps(cfg._dati))
    for percorso, valore in json.loads(file.read_text(encoding="utf-8")).items():
        if percorso.startswith("_why"):
            continue
        *sopra, ultima = percorso.split(".")
        nodo = dati
        for chiave in sopra:
            nodo = nodo.get(chiave) if isinstance(nodo, dict) else None
        if not isinstance(nodo, dict) or ultima not in nodo:
            raise ErroreConfigurazione(f"{file}: la chiave '{percorso}' non esiste nella config")
        nodo[ultima] = valore
    return Config(dati, f"{cfg.origine} + {file.name}")


def main() -> int:
    porta, cartella = int(sys.argv[1]), Path(sys.argv[2])
    opzioni = sys.argv[3:]
    if any(o != OPZIONE_FILIGRANA for o in opzioni):
        raise SystemExit(f"opzioni ammesse dopo PORTA e CARTELLA: {OPZIONE_FILIGRANA} (trovate {opzioni})")
    cartella.mkdir(parents=True, exist_ok=True)
    cfg = config_portale(cartella)
    if OPZIONE_FILIGRANA in opzioni:
        cfg = con_modifiche(cfg, FILE_FILIGRANA)
    app = crea_app(cfg, cartella_stato=cartella / "studenti", cartella_esercizi=cartella / "esercizi")
    uvicorn.run(app, host="127.0.0.1", port=porta, log_level="warning")
    return 0


if __name__ == "__main__":
    sys.exit(main())
