"""Elenco per France delle fonti interne delle lezioni dell'Officina: lezione -> frase -> fonte (PILOTA, regola 7).

Legge le lezioni della cartella officina.cartella_lezioni (config/piattaforma.json) e, per ogni voce del campo
interno «fonti» (mai servito agli studenti), scrive una riga con pillola, lezione, segmento, campo, la frase intera
(testo italiano) e le sigle delle fonti (con il tipo: fatto o didattica). Le sigle si sciolgono in
docs/FONTI_OFFICINA_V2.md. Le lezioni senza tracciatura sono elencate in fondo (MD) o con tipo «nessuna» (CSV).

Uso:
    python strumenti/elenco_fonti.py --formato md  [--uscita elenco.md]  [--pillola PO1.N2]
    python strumenti/elenco_fonti.py --formato csv [--uscita elenco.csv]
Senza --uscita stampa sullo schermo. Codice d'uscita 0; 1 se la config o una lezione non si leggono.
"""
from __future__ import annotations

import argparse
import csv
import io
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.config import RADICE_PROGETTO, carica_config, leggi_json  # noqa: E402
from corso.errori import ErrorePiattaforma  # noqa: E402
from corso.modello import Lezione  # noqa: E402

COLONNE = ["pillola", "lezione", "segmento", "campo", "indice", "frase", "fonti", "tipo"]


def frase(lez: Lezione, segmento: str, campo: str, indice: int) -> str:
    s = next(x for x in lez.segmenti if x.id == segmento)
    if campo == "narrazione":
        return s.narrazione[indice].it
    valore = getattr(s.prova_tu, campo.split(".")[1])
    return (valore[indice] if isinstance(valore, list) else valore).it


def righe(cartella: Path, pillola: str | None = None) -> tuple[list[dict], list[str]]:
    """Righe dell'elenco e lezioni senza tracciatura (ordinate per file)."""
    esito, senza = [], []
    for f in sorted(cartella.glob("*.json")):
        lez = Lezione.model_validate(leggi_json(f))
        if pillola is not None and lez.pillola != pillola:
            continue
        if not lez.fonti:
            senza.append(f"{lez.pillola} {lez.id}")
            continue
        for v in lez.fonti:
            esito.append({"pillola": lez.pillola, "lezione": lez.id, "segmento": v.segmento, "campo": v.campo,
                          "indice": v.indice, "frase": frase(lez, v.segmento, v.campo, v.indice),
                          "fonti": " ".join(v.fonti), "tipo": v.tipo})
    return esito, senza


def in_md(esito: list[dict], senza: list[str]) -> str:
    out = ["# Fonti interne delle lezioni dell'Officina", "",
           "Generato da strumenti/elenco_fonti.py: non modificare a mano. Sigle: docs/FONTI_OFFICINA_V2.md.", ""]
    corrente = None
    for r in esito:
        if r["lezione"] != corrente:
            corrente = r["lezione"]
            out += ["", f"## {r['pillola']} · {r['lezione']}", "", "| Segmento | Campo | Frase | Fonti | Tipo |", "|---|---|---|---|---|"]
        testo = r["frase"].replace("|", "\\|")
        out.append(f"| {r['segmento']} | {r['campo']}[{r['indice']}] | {testo} | {r['fonti'] or '—'} | {r['tipo']} |")
    if senza:
        out += ["", "## Lezioni senza tracciatura", ""] + [f"- {x}" for x in senza]
    return "\n".join(out) + "\n"


def in_csv(esito: list[dict], senza: list[str]) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=COLONNE)
    w.writeheader()
    w.writerows(esito)
    for x in senza:
        pid, lid = x.split(" ", 1)
        w.writerow({"pillola": pid, "lezione": lid, "tipo": "nessuna"})
    return buf.getvalue()


def main(argv: list[str] | None = None) -> int:
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("--formato", choices=("md", "csv"), required=True)
    a.add_argument("--uscita", type=Path)
    a.add_argument("--pillola")
    a.add_argument("--config", type=Path, help="config alternativa (prove)")
    args = a.parse_args(argv)
    try:
        cfg = carica_config(args.config) if args.config else carica_config()
        cartella = RADICE_PROGETTO / cfg.prendi("officina", "cartella_lezioni", tipo=str)
        esito, senza = righe(cartella, args.pillola)
    except (ErrorePiattaforma, ValueError) as e:
        print(f"ERRORE: {e}", file=sys.stderr)
        return 1
    testo = in_md(esito, senza) if args.formato == "md" else in_csv(esito, senza)
    if args.uscita:
        args.uscita.write_text(testo, encoding="utf-8")
        print(f"scritto {args.uscita}: {len(esito)} frasi tracciate, {len(senza)} lezioni senza tracciatura")
    else:
        sys.stdout.write(testo)
    return 0


if __name__ == "__main__":
    sys.exit(main())
