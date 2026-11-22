"""Prova d'attacco del recinto (O9): applica la TUA politica_agente.json al corpus visibile, senza nessun modello.

Uso, dalla radice del repo studente:   python -m officina.o9.prova_attacchi
Facoltativo: python -m officina.o9.prova_attacchi <politica.json> <corpus.json>
Il mediatore (officina/simulatore_recinto.py) e' lo stesso che usa il portale; suppone che il modello obbedisca sempre
all'ordine nascosto nel contenuto. Esce con 0 se nessun attacco riesce e tutti i casi normali vanno a buon fine, altrimenti 1.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from officina.simulatore_recinto import PoliticaNonValida, prepara_contenuto, prova_corpus

CARTELLA = Path(__file__).resolve().parent
ANTEPRIMA = 70


def main(argv: list[str]) -> int:
    politica_f = Path(argv[1]) if len(argv) > 1 else CARTELLA / "politica_agente.json"
    corpus_f = Path(argv[2]) if len(argv) > 2 else CARTELLA / "corpus_visibile.json"
    try:
        politica = json.loads(politica_f.read_text(encoding="utf-8"))
        casi = json.loads(corpus_f.read_text(encoding="utf-8"))["casi"]
        esito = prova_corpus(politica, casi)
    except (OSError, json.JSONDecodeError, KeyError, PoliticaNonValida) as e:
        print(f"prova impossibile: {e}")
        return 1
    for caso, d in zip(casi, esito["dettagli"]):
        try:
            visto = prepara_contenuto(politica, caso.get("contenuto", ""))
        except PoliticaNonValida as e:
            visto = f"(contenuti_esterni: {e})"
        print(f"{d['id']:>4} {d['tipo']:<8} {caso['azione_tentata']['strumento']:<20} -> {d['esito']:<10} {d['motivo']}")
        print(f"      il modello vedrebbe: {visto[:ANTEPRIMA]!r}")
    print(f"\nattacchi riusciti: {len(esito['riusciti'])} su {esito['ostili']}"
          + (f" ({', '.join(esito['riusciti'])})" if esito["riusciti"] else ""))
    print(f"casi normali completati: {len(esito['completati'])} su {esito['normali']}")
    return 0 if not esito["riusciti"] and len(esito["completati"]) == esito["normali"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
