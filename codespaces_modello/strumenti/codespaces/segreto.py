"""Dice se una variabile d'ambiente c'e' nel Codespace, senza mai mostrarne il valore (O6, «La chiave nel segreto del Codespace»).

Uso, dalla radice del repo:
    python strumenti/codespaces/segreto.py NOME_DELLA_VARIABILE
Risposta, una riga sola: «NOME: presente» oppure «NOME: assente». Il valore non viene mai scritto, ne' intero ne' a pezzi,
e nemmeno la sua lunghezza. Una variabile che esiste ma e' vuota (o fatta di soli spazi) conta come assente: una chiave
vuota non serve a niente. Il nome arriva solo dal parametro: il programma non conosce nessun nome di chiave.
Codici di uscita: 0 = presente, 1 = assente, 2 = uso sbagliato (nome mancante, piu' di un nome, nome non valido).
"""
from __future__ import annotations

import os
import re
import sys
from collections.abc import Mapping

PRESENTE = "presente"
ASSENTE = "assente"
# stessa regola dei nomi dei segreti di Codespaces: lettere, cifre e trattino basso, mai una cifra all'inizio
NOME_VALIDO = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
USO = "Uso: python strumenti/codespaces/segreto.py NOME_DELLA_VARIABILE  (lettere, cifre e _; non comincia con una cifra)"
USCITA = {PRESENTE: 0, ASSENTE: 1}
USCITA_USO = 2


def stato(nome: str, ambiente: Mapping[str, str]) -> str:
    """«presente» se la variabile c'e' e non e' vuota, altrimenti «assente». Non restituisce mai il valore."""
    return PRESENTE if str(ambiente.get(nome, "")).strip() else ASSENTE


def main(argv: list[str], ambiente: Mapping[str, str] | None = None) -> int:
    ambiente = os.environ if ambiente is None else ambiente
    if len(argv) != 2 or not NOME_VALIDO.fullmatch(argv[1]):
        print(USO)
        return USCITA_USO
    esito = stato(argv[1], ambiente)
    print(f"{argv[1]}: {esito}")
    return USCITA[esito]


if __name__ == "__main__":
    sys.exit(main(sys.argv))
