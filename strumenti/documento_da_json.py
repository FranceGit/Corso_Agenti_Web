#!/usr/bin/env python3
"""«Rovescio» dell'estrattore: dal corso (JSON) e dal knowledge graph scrive un documento benchmark che
strumenti/estrai_corso.py accetta e da cui riestrae gli stessi campi.

Serve SOLO alle prove (tests/test_allinea_documento_benchmark.py): il documento vero sta sul PC di France e qui non
c'e'. Non riproduce la grafica del documento vero (enfasi, note, capitoli descrittivi): riproduce i campi che
l'estrattore legge, nello stesso formato delle sue espressioni regolari (RE_MODULO, RE_PILLOLA, RE_META, RE_DOMANDA, ...).

Opzioni delle domande: si scrivono solo quelle che il documento contiene (parametro «opzioni_nel_documento», per
livello l'insieme delle lettere; None = tutte). Le altre (aggiunte nel JSON con la regola delle bande) non stanno nel
documento. Il «perche'» del livello 2 si scrive se presente.

Uso da riga di comando (facoltativo):
    python strumenti/documento_da_json.py <corso.json> <knowledge_graph.json> <uscita.md>
"""
from __future__ import annotations

import json
import sys
from pathlib import Path


class ErroreRovescio(Exception):
    pass


def _riga_sicura(s: str, dove: str) -> str:
    if "\n" in s or not s.strip():
        raise ErroreRovescio(f"{dove}: atteso un testo di una riga, non vuoto")
    return s


def _corretta(livello: dict, dove: str) -> str:
    giuste = [o["id"] for o in livello["opzioni"] if o["corretta"]]
    if len(giuste) != 1:
        raise ErroreRovescio(f"{dove}: attesa una e una sola opzione corretta")
    return giuste[0]


def righe_scaletta(voci: list[dict], pid: str) -> list[str]:
    righe = ["- **Scaletta:**"]
    for n, v in enumerate(voci, 1):
        parti = v["it"].split("\n")
        righe.append(f"  {n}. {_riga_sicura(parti[0], pid + ' scaletta')}")
        for p in parti[1:]:
            _riga_sicura(p, pid + " scaletta")
            righe.append(f"     {p}")  # «- x» resta sotto-punto, il resto e' continuazione: l'estrattore li ricompone uguali
    return righe


def righe_domanda(d: dict, opzioni_nel_documento: dict | None) -> list[str]:
    l1, l2 = d["livello1"], d["livello2"]
    tieni = (lambda liv, o: True) if opzioni_nel_documento is None else (lambda liv, o: o["id"] in opzioni_nel_documento[liv])
    righe = [f"  - **{d['id']}** [L1] {_riga_sicura(l1['domanda']['it'], d['id'])}"]
    righe += [f"    - {o['id']}) {_riga_sicura(o['testo']['it'], d['id'])}" for o in l1["opzioni"] if tieni("livello1", o)]
    righe.append(f"    - **Corretta: {_corretta(l1, d['id'])}**")
    righe.append(f"    - [L2 · {l2['tipo']}] {_riga_sicura(l2['domanda']['it'], d['id'])}")
    righe += [f"      - {o['id']}) {_riga_sicura(o['testo']['it'], d['id'])}" for o in l2["opzioni"] if tieni("livello2", o)]
    perche = (l2.get("perche") or {}).get("it")
    righe.append(f"      - **Corretta: {_corretta(l2, d['id'])}**" + (f" · *Perché:* {_riga_sicura(perche, d['id'])}" if perche else ""))
    return righe


def documento(corso: dict, kg: dict, opzioni_nel_documento: dict | None = None) -> str:
    r = [f'# CORSO BENCHMARK: "{corso["titolo"]["it"]}"', "", "## 2. Programma", "", "### 2.0 Panoramica", "",
         "| Modulo | Titolo | Pillole | Anello (versione gamificata) |", "|---|---|---|---|"]
    for m in corso["moduli"]:
        ids = [p["id"] for p in m["pillole"]]
        r.append(f"| {m['id']} | {m['titolo']['it']} | {ids[0]}-{ids[-1]} | Anello {m['anello']} |")
    r.append("")
    for m in corso["moduli"]:
        if not m["id"].startswith("M") or not m["id"][1:].isdigit():
            raise ErroreRovescio(f"id di modulo non nel formato M<n>: {m['id']}")
        r += [f"### MODULO {m['id'][1:]}: {m['titolo']['it']}", ""]
        for p in m["pillole"]:
            pid = p["id"]
            pre = ", ".join(p["prerequisiti"]) if p["prerequisiti"] else "nessuno"
            r.append(f"#### {pid} {p['titolo']['it']}")
            r.append(f"- **Durata:** {p['durata_min']} min · **Prerequisiti:** {pre} · **Nodi:** {', '.join(p['concetti'])} · "
                     f"**Fonti:** {', '.join('[' + f + ']' for f in p['fonti'])}")
            r.append(f"- **Obiettivo:** {_riga_sicura(p['obiettivo']['it'], pid)}")
            r += righe_scaletta(p["scaletta"], pid)
            r.append(f'- **Animazione: "{p["animazione"]["titolo"]["it"]}".**')
            r += [f"  {_riga_sicura(x, pid + ' animazione')}" for x in p["animazione"]["progetto"]["it"].split("\n")]
            dd = [d for d in p["domande"] if d["origine"] == "benchmark"]
            r.append("- **Verifica:**")
            for d in dd:
                r += righe_domanda(d, opzioni_nel_documento)
            r.append("")
        r += ["---", ""]
    r += ["## 3. Domande di verifica", "", "## 4. Knowledge graph", "", "### 4.1 Nodi (concetti)",
          "| ID | Concetto | Pillola | Anello |", "|---|---|---|---|"]
    r += [f"| {n['id']} | {n['nome']['it']} | {', '.join(n['pillole'])} | {n['anello']} |" for n in kg["nodi"]]
    r += ["", "### 4.2 Collegamenti (archi tipizzati)", "| Da | Rel. | A | Nota |", "|---|---|---|---|"]
    r += [f"| {a['da']} | {a['tipo']} | {a['a']} | {(a['nota'] or {}).get('it') or ''} |" for a in kg["archi"]]
    r += ["", "### 4.3 Dal grafo agli anelli",
          "Peso suggerito degli archi: " + ", ".join(f"{t} {v}" for t, v in kg["pesi_per_tipo"].items()) + ".", ""]
    return "\n".join(r)


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(__doc__)
        return 2
    corso = json.loads(Path(argv[0]).read_text(encoding="utf-8"))
    kg = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    Path(argv[2]).write_text(documento(corso, kg), encoding="utf-8")
    print(f"scritto {argv[2]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
