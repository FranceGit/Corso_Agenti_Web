"""Rigioca un registro di richieste con la configurazione del canarino (O7): chi va sulla candidata e se va fermata.

Uso, dalla radice del repo:
    python strumenti/canarino.py [officina/o7/rilascio.json] [officina/o7/registro_richieste.jsonl]
Il registro e' illustrativo (valori inventati). Esce con 0 se il canarino puo' proseguire, 1 se va fermato o se mancano
i criteri di arresto.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from officina.agentops import leggi_jsonl, simula_canarino  # noqa: E402

RILASCIO = "officina/o7/rilascio.json"
REGISTRO = "officina/o7/registro_richieste.jsonl"


def main(argv: list[str]) -> int:
    rilascio_p = RADICE / (argv[1] if len(argv) > 1 else RILASCIO)
    registro_p = RADICE / (argv[2] if len(argv) > 2 else REGISTRO)
    rilascio = json.loads(rilascio_p.read_text(encoding="utf-8"))
    registro, errori = leggi_jsonl(registro_p.read_text(encoding="utf-8"))
    if errori:
        print("\n".join(errori))
        return 1
    try:
        r = simula_canarino(rilascio, registro)
    except ValueError as e:
        print(f"rilascio.json non valido: {e}")
        return 1
    m = r["metriche"]
    print(f"richieste sulla candidata: {m['richieste_candidata']} su {len(registro)}")
    print(f"tasso di errori {m['tasso_errori']:.2%}, costo medio x{m['costo_medio_rapporto']:.2f} rispetto alla stabile, passi medi {m['passi_medi']:.2f}")
    if r["lead_con_due_versioni"]:
        print(f"attenzione: {r['lead_con_due_versioni']} lead hanno visto entrambe le versioni (assegnazione non per lead)")
    print(r["decisione"])
    return 0 if r["decisione"].startswith("PROSEGUI") else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
