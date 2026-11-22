"""Impronta della ricetta dell'agente (O7, e versioni.json del progetto finale O10).

Uso, dalla radice del repo:
    python strumenti/ricetta.py impronta [officina/o7/ricetta.json]      # stampa l'impronta da copiare nel campo «impronta»
    python strumenti/ricetta.py verifica [officina/o7/ricetta.json]      # 0 se l'impronta scritta e' quella giusta, altrimenti 1
L'impronta copre la ricetta SENZA il campo «impronta» (chiavi ordinate) piu' il testo del file indicato in «istruzioni»
(percorso relativo alla cartella della ricetta). E' la stessa funzione che usa il portale (officina/agentops.py).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from officina.agentops import CAMPO_IMPRONTA, impronta_ricetta  # noqa: E402

PREDEFINITA = "officina/o7/ricetta.json"


def calcola(percorso: Path) -> tuple[dict, str]:
    ricetta = json.loads(percorso.read_text(encoding="utf-8"))
    if not isinstance(ricetta.get("istruzioni"), str):
        raise SystemExit(f"{percorso}: manca il campo «istruzioni» (percorso del file delle istruzioni)")
    istruzioni = percorso.parent / ricetta["istruzioni"]
    if not istruzioni.is_file():
        raise SystemExit(f"{percorso}: il file delle istruzioni {istruzioni} non esiste")
    return ricetta, impronta_ricetta(ricetta, istruzioni.read_text(encoding="utf-8"))


def main(argv: list[str]) -> int:
    if len(argv) < 2 or argv[1] not in ("impronta", "verifica"):
        print(__doc__)
        return 2
    percorso = RADICE / (argv[2] if len(argv) > 2 else PREDEFINITA)
    ricetta, impronta = calcola(percorso)
    if argv[1] == "impronta":
        print(impronta)
        return 0
    if ricetta.get(CAMPO_IMPRONTA) == impronta:
        print("impronta coerente con ricetta e istruzioni")
        return 0
    print(f"impronta NON coerente: scritta {str(ricetta.get(CAMPO_IMPRONTA))[:12]}..., giusta {impronta}")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
