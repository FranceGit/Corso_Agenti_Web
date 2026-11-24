"""python -m assistente "domanda" [--config percorso]  — risponde con il backend configurato (predefinito: finto).

    python -m assistente --qualifica "Marco Ruggeri" [--schema officina/o5/schema_qualifica.json]
        uscita strutturata validata: con il backend finto alcune uscite sono storte apposta e vengono fermate;
    python -m assistente --ciclo "Scrivi a Marco Ruggeri"
        ciclo degli strumenti dimostrativi: tetto, conferma prima di invia_email, cache, ritmo.

Esce con 0 se ha risposto, 2 con un messaggio chiaro se la configurazione, il backend o l'uscita non vanno.
"""
from __future__ import annotations

import argparse
import json
import sys

from . import ErroreAssistente, crea_assistente


def chiedi_conferma(nome: str, argomenti: dict) -> bool:
    print(f"Il modello vuole usare {nome} con {json.dumps(argomenti, ensure_ascii=False)}")
    return input("Confermi? [s/N] ").strip().lower() in ("s", "si", "y", "yes")


def main(argv: list[str] | None = None, conferma=chiedi_conferma) -> int:
    p = argparse.ArgumentParser(prog="assistente", description="Assistente libero dell'Officina (finto / ollama / groq)")
    p.add_argument("domanda", nargs="*")
    p.add_argument("--config", default=None, help="percorso di assistente.json (predefinito: quello del pacchetto)")
    p.add_argument("--qualifica", default=None, metavar="NOME", help="qualifica un lead con una risposta strutturata")
    p.add_argument("--schema", default=None, help="schema della qualifica (predefinito: qualifica.schema della configurazione)")
    p.add_argument("--ciclo", default=None, metavar="DOMANDA", help="ciclo degli strumenti dimostrativi")
    a = p.parse_args(argv)
    modi = [x for x in (bool(a.domanda), a.qualifica is not None, a.ciclo is not None) if x]
    if len(modi) != 1:
        p.print_usage(sys.stderr)
        print("ERRORE: scegli una sola cosa: una domanda, --qualifica NOME oppure --ciclo DOMANDA", file=sys.stderr)
        return 2
    try:
        assistente = crea_assistente(a.config)
        if a.qualifica is not None:
            print(f"[{assistente.nome_backend}] {json.dumps(assistente.qualifica(a.qualifica, a.schema), ensure_ascii=False)}")
        elif a.ciclo is not None:
            esito, posta = assistente.ciclo(a.ciclo, conferma)
            for c in esito.chiamate:
                print(f"  giro: {c['strumento']} -> {c['esito']}")
            for email in posta:
                print(f"  (simulata) email a {email['a']}: {email['oggetto']}")
            print(f"[{assistente.nome_backend}] {esito.risposta} ({esito.giri} giri)")
        else:
            print(f"[{assistente.nome_backend}] {assistente.chiedi(' '.join(a.domanda))}")
    except ErroreAssistente as e:
        print(f"ERRORE: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
