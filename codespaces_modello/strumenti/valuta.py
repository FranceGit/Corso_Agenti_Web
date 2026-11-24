"""Casi di prova dell'agente con il backend FINTO (O7, O8, O10): codice di esito 0 (PASSA), 1 (NON PASSA) o 2 (ERRORE:
nessun caso da provare, come nella scheda PO7.N4 del nucleo di O7: zero casi non e' mai un «tutto a posto»).

Uso, dalla radice del repo:
    python strumenti/valuta.py [officina/o7/ricetta.json]
    python strumenti/valuta.py --casi officina/o8/valutazione/casi.jsonl          # O8: con il caso dell'incidente
    python strumenti/valuta.py --casi FILE.jsonl --istruzioni FILE.md [--base linea_base.json]
Nessuna rete, nessuna chiave: l'agente finto (officina/agentops.py) decide con regole fisse. La linea di base predefinita
e' officina/o7/valutazione/linea_base.json.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from officina.agentops import leggi_jsonl, valuta  # noqa: E402

RICETTA = "officina/o7/ricetta.json"
BASE = "officina/o7/valutazione/linea_base.json"
# codici di esito: le stesse parole e gli stessi numeri delle schede di O7 (PO7.N4, approfondimento PO7.2)
PASSA, NON_PASSA, ERRORE = 0, 1, 2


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
        return NON_PASSA
    if not casi:
        print(f"ERRORE: nessun caso di prova in {casi_p.name}: non posso dire che va bene (codice di esito {ERRORE})")
        return ERRORE
    r = valuta(casi, istr_p.read_text(encoding="utf-8"), json.loads(base_p.read_text(encoding="utf-8")))
    for d in r["dettagli"]:
        print(f"{'OK ' if d['superato'] else 'NO '} {d['id']}  {'; '.join(d['motivi'])}")
    minimi = math.ceil(r["soglia"] * r["casi"] - 1e-9)
    esito = PASSA if r["ok"] else NON_PASSA
    print(f"\n{r['giusti']} giusti su {r['casi']}; il criterio ne chiede almeno {minimi} (linea di base e tolleranza): "
          + ("PASSA" if r["ok"] else "NON PASSA") + f", codice di esito {esito}")
    return esito


if __name__ == "__main__":
    sys.exit(main(sys.argv))
