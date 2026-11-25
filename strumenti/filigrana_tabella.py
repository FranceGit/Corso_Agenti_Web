"""Copia leggibile della tabella delle varianti della filigrana invisibile (PROTEZIONI P5), con i punti utili misurati.

Scrive in Markdown: per ogni lingua i gruppi di forme equivalenti (attivi e spenti) con un esempio, le regole e il
numero di punti che ogni gruppo ha oggi nei testi serviti; poi i punti utili per scheda (lezione + obiettivo) e negli
enunciati delle domande. I numeri sono misurati sul corso com'e' adesso, con gli stessi passi del server
(corso/filigrana.py: testi_serviti e punti). Non serve il segreto.

Uso:  python strumenti/filigrana_tabella.py --uscita TABELLA_SINONIMI_v01.md
      python strumenti/filigrana_tabella.py --json        (solo i numeri, per i rapporti)
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso import filigrana as F  # noqa: E402
from corso.config import FILE_CONFIG, Config, carica_config  # noqa: E402
from corso.errori import ErrorePiattaforma  # noqa: E402

NOMI = {"it": "Italiano", "en": "Inglese"}
CONDIZIONI = {"non_dopo": "mai dopo", "non_prima": "mai prima di", "solo_dopo": "solo dopo", "solo_prima": "solo prima di",
              "solo_dopo_carattere": "solo dopo il segno", "solo_prima_carattere": "solo prima del segno"}


def misura(cfg: Config) -> dict:
    imp = F.impostazioni(cfg)
    fil = F.crea(cfg, imp, con_segreto=False)
    esito = {"impronta_tabella": fil.impronta, "lingue": {}}
    for lingua in cfg.lingue():
        schede: dict[str, int] = {}
        domande: dict[str, int] = {}
        gruppi: dict[str, int] = {}
        gruppi_domande: dict[str, int] = {}
        for origine, testo in F.testi_serviti(cfg, imp, lingua):
            pid = origine.split("/")[0]
            e_domanda = "/" in origine
            schede.setdefault(pid, 0)
            if e_domanda:
                domande.setdefault(origine, 0)
            for p in fil.punti(testo, lingua):
                if e_domanda:
                    domande[origine] += 1
                    gruppi_domande[p.gruppo] = gruppi_domande.get(p.gruppo, 0) + 1
                else:
                    schede[pid] += 1
                    gruppi[p.gruppo] = gruppi.get(p.gruppo, 0) + 1
        valori = list(schede.values())
        esito["lingue"][lingua] = {
            "schede": schede, "gruppi": gruppi, "gruppi_domande": gruppi_domande,
            "totale_schede": sum(valori), "mediana": statistics.median(valori), "minimo": min(valori),
            "massimo": max(valori),
            "schede_sotto_minimo": sorted(p for p, n in schede.items() if n < imp.punti_minimi_attribuzione),
            "enunciati": len(domande), "enunciati_con_punti": sum(1 for n in domande.values() if n),
            "totale_enunciati": sum(domande.values()),
        }
    esito["punti_minimi_attribuzione"] = imp.punti_minimi_attribuzione
    esito["tabella"] = fil.tabella
    return esito


def markdown(m: dict) -> str:
    tab: F.FileVarianti = m["tabella"]
    r = tab.regole_testo
    out = ["# Tabella dei sinonimi della filigrana invisibile — v01 (APPROVATA da France il 25/11/2026)", "",
           "Lotto PROTEZIONI P5. File vero: `dati/filigrana_varianti.json` del corso (impronta della tabella: "
           f"`{m['impronta_tabella']}`). Questo documento si rigenera con `strumenti/filigrana_tabella.py`.", "",
           "## 1. Come leggerla", "",
           "1. In ogni riga le forme sono equivalenti: in profilo beta il server ne sceglie una per ogni studente, "
           "sempre la stessa per lo stesso studente.",
           "2. «Si cambia da» dice quali forme, quando compaiono nel testo scritto dagli autori, possono essere cambiate. "
           "Se manca una forma, è perché il cambio al contrario non è sempre giusto.",
           "3. «Punti» = quante volte il gruppo si può usare oggi nei testi delle schede (narrazione, «Prova tu», "
           "sottotitolo, obiettivo) + negli enunciati delle domande.",
           "4. Per togliere un gruppo: `\"attivo\": false` nel file (non cancellarlo). I gruppi «DA VALUTARE» sono già "
           "spenti: accenderli dà più punti ma tocca lo stile.",
           "5. Dove la filigrana non entra mai: dentro " + ", ".join(f"{c.apre}…{c.chiude}" for c in r.coppie_protette)
           + "; attaccata a caratteri da codice o da nome di file; nelle parole tutte maiuscole; nei termini del "
           "vocabolario controllato; in scenario, comandi, codice, opzioni e risposte delle domande, glossario, titoli.", ""]
    for n, (lingua, gruppi) in enumerate(tab.lingue.items(), start=2):
        mis = m["lingue"][lingua]
        out += [f"## {n}. {NOMI.get(lingua, lingua)} ({lingua})", "",
                f"Punti utili oggi: **{mis['totale_schede']}** nelle {len(mis['schede'])} schede (mediana "
                f"**{mis['mediana']:g}** per scheda, minimo {mis['minimo']}, massimo {mis['massimo']}; "
                f"{len(mis['schede_sotto_minimo'])} schede sotto i {m['punti_minimi_attribuzione']} punti) e "
                f"**{mis['totale_enunciati']}** negli enunciati ({mis['enunciati_con_punti']} enunciati su "
                f"{mis['enunciati']} ne hanno almeno uno).", "",
                "| N. | Forme equivalenti | Si cambia da | Esempio | Punti (schede + domande) | Regole e motivo |",
                "|---|---|---|---|---|---|"]
        for i, g in enumerate(gruppi, start=1):
            cond = "; ".join(f"{CONDIZIONI[k]} {', '.join('«' + x + '»' for x in v)}"
                             for k, v in g.condizioni.model_dump().items() if v)
            punti = f"{mis['gruppi'].get(g.id, 0)} + {mis['gruppi_domande'].get(g.id, 0)}" if g.attivo else "spento"
            out.append(f"| {n}.{i} | {' / '.join('**' + f + '**' for f in g.forme)} | {', '.join(g.sorgenti)} | "
                       f"{g.esempio} | {punti} | {g.why}{' Condizioni: ' + cond + '.' if cond else ''} |".replace("^", "inizia con "))
        out.append("")
    n = len(tab.lingue) + 2
    out += [f"## {n}. Punti utili per scheda (misurati sul corso attuale)", "",
            "Una scheda = testi della lezione + obiettivo della pillola. Gli enunciati delle domande sono contati a parte.", "",
            "| Scheda | " + " | ".join(f"punti {l}" for l in tab.lingue) + " |", "|---|" + "---|" * len(tab.lingue)]
    schede = list(next(iter(m["lingue"].values()))["schede"])
    for pid in schede:
        out.append(f"| {pid} | " + " | ".join(str(m["lingue"][l]["schede"].get(pid, 0)) for l in tab.lingue) + " |")
    out.append("")
    return "\n".join(out)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Tabella leggibile delle varianti della filigrana, con i punti misurati.")
    ap.add_argument("--uscita", help="file Markdown da scrivere (senza: stampa sullo schermo)")
    ap.add_argument("--json", action="store_true", help="stampa solo i numeri in JSON")
    ap.add_argument("--config", default=str(FILE_CONFIG))
    a = ap.parse_args(argv)
    try:
        m = misura(carica_config(Path(a.config)))
    except ErrorePiattaforma as e:
        print(f"ERRORE: {e}", file=sys.stderr)
        return 1
    if a.json:
        testo = json.dumps({k: v for k, v in m.items() if k != "tabella"}, ensure_ascii=False, indent=1)
    else:
        testo = markdown(m)
    if a.uscita:
        Path(a.uscita).write_text(testo + "\n", encoding="utf-8")
    else:
        print(testo)
    return 0


if __name__ == "__main__":
    sys.exit(main())
