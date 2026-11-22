"""Valutazione dell'agente con il backend FINTO (O7, O8, O10): esce con 0 (si puo' rilasciare) o 1 (cancello chiuso).

Uso, dalla radice del repo:
    python strumenti/valuta.py [officina/o7/ricetta.json]
    python strumenti/valuta.py --casi officina/o8/valutazione/casi.jsonl          # O8: con il caso dell'incidente
    python strumenti/valuta.py --casi FILE.jsonl --istruzioni FILE.md [--base linea_base.json]
Nessuna rete, nessuna chiave: l'agente finto (officina/agentops.py) decide con regole fisse. La linea di base predefinita
e' officina/o7/valutazione/linea_base.json.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from officina.agentops import leggi_jsonl, valuta  # noqa: E402

RICETTA = "officina/o7/ricetta.json"
BASE = "officina/o7/valutazione/linea_base.json"


def opzione(argv: list[str], nome: str) -> str | None:
    if nome not in argv:
        return None
    i = argv.index(nome)
    if i + 1 >= len(argv):
        raise SystemExit(f"{nome} vuole un percorso")
    return argv[i + 1]


def main(argv: list[str]) -> int:
    posizionali = [a for k, a in enumerate(argv[1:], start=1) if not a.startswith("--") and not argv[k - 1].startswith("--")]
    ricetta_f = RADICE / (posizionali[0] if posizionali else RICETTA)
    ricetta = json.loads(ricetta_f.read_text(encoding="utf-8")) if ricetta_f.is_file() else {}
    casi_f = opzione(argv, "--casi")
    istr_f = opzione(argv, "--istruzioni")
    casi_p = RADICE / casi_f if casi_f else ricetta_f.parent / str(ricetta.get("valutazione", ""))
    istr_p = RADICE / istr_f if istr_f else ricetta_f.parent / str(ricetta.get("istruzioni", ""))
    base_p = RADICE / (opzione(argv, "--base") or BASE)
    for p, cosa in ((casi_p, "casi"), (istr_p, "istruzioni"), (base_p, "linea di base")):
        if not p.is_file():
            raise SystemExit(f"file dei {cosa} non trovato: {p}")
    casi, errori = leggi_jsonl(casi_p.read_text(encoding="utf-8"))
    if errori:
        print("\n".join(f"{casi_p.name}: {e}" for e in errori))
        return 1
    r = valuta(casi, istr_p.read_text(encoding="utf-8"), json.loads(base_p.read_text(encoding="utf-8")))
    for d in r["dettagli"]:
        print(f"{'OK ' if d['superato'] else 'NO '} {d['id']}  {'; '.join(d['motivi'])}")
    print(f"\naccuratezza {r['accuratezza']:.2f} (soglia {r['soglia']:.2f}) su {r['casi']} casi: "
          + ("VERDE, si puo' rilasciare" if r["ok"] else "ROSSA, il cancello resta chiuso"))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
