"""Da un estratto di testo copiato dal corso risale all'invito (filigrana invisibile, PROTEZIONI P5, progetto §2.2.2).

Che cosa fa: cerca nell'estratto le parole che il server cambia da studente a studente (dati/filigrana_varianti.json),
riconosce ogni punto dal contesto (le parole vicine, confrontate con i testi che il corso serve oggi), legge la forma
usata e la confronta con la forma che spetta a ogni invito dell'elenco. Maiuscole, spazi, a capo e punteggiatura non
contano: funziona anche su testo ribattuto o ricavato da una foto (OCR fatto a parte).

Uso:
    python strumenti/rintraccia_estratto.py --estratto estratto.txt --inviti inviti.json [--lingua it|en] [--json]
    («--estratto -» legge dallo schermo/pipe)

- Il segreto si legge dalla STESSA variabile d'ambiente del server (protezioni.filigrana_invisibile.variabile_segreto):
  deve essere quello in uso quando la copia e' stata servita.
- Il file degli inviti: un identificativo per riga, oppure JSON (elenco di stringhe, elenco di oggetti con il campo
  campo_id_inviti, oppure oggetto con l'elenco sotto chiave_elenco_inviti).
- Senza --lingua prova tutte le lingue del corso e tiene quella con piu' punti riconosciuti.

Verdetto: FORTE (un solo invito in testa e probabilita' di arrivarci per caso entro la soglia di config), DEBOLE (un
solo invito in testa, ma l'estratto e' troppo corto per escludere il caso), NESSUNA (troppi pochi punti o parita').
Codice d'uscita: 0 = FORTE; 1 = DEBOLE o NESSUNA; 2 = errore (config, segreto, file).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso import filigrana as F  # noqa: E402
from corso.config import FILE_CONFIG, Config, carica_config  # noqa: E402
from corso.errori import ErrorePiattaforma  # noqa: E402


def rintraccia(cfg: Config, estratto: str, inviti: list[str], lingua: str | None = None,
               ambiente: dict | None = None, indici: dict | None = None) -> dict:
    """Esito del rintraccio (dizionario). `indici` = {lingua: Indice} gia' costruiti (per chi fa molte ricerche)."""
    imp = F.impostazioni(cfg)
    lingue = [cfg.verifica_lingua(lingua)] if lingua else cfg.lingue()
    if indici is None:
        indici = costruisci_indici(cfg, imp, lingue, ambiente)
    migliore = None
    for l in lingue:
        letto = indici[l].riconosci(estratto)
        if migliore is None or len(letto["letti"]) > len(migliore[1]["letti"]):
            migliore = (l, letto)
    l, letto = migliore
    esito = indici[l].classifica(letto["letti"], inviti, imp)
    esito.update({"lingua": l, "conteggi": letto["conteggi"], "inviti_confrontati": len(inviti),
                  "impronta_tabella": indici[l].fil.impronta,
                  "origini": sorted({o for k in letto["letti"] for o in indici[l].voci[k[0]][k]})})
    return esito


def costruisci_indici(cfg: Config, imp: F.Impostazioni, lingue: list[str], ambiente: dict | None = None) -> dict:
    fil = F.crea(cfg, imp, con_segreto=True, ambiente=ambiente)
    return {l: F.Indice(fil, l, F.testi_serviti(cfg, imp, l), imp.parole_contesto_minime) for l in lingue}


def stampa(esito: dict, righe: int) -> str:
    c = esito["conteggi"]
    out = [f"Tabella delle varianti: impronta {esito['impronta_tabella']} · lingua: {esito['lingua']} · "
           f"inviti confrontati: {esito['inviti_confrontati']}",
           f"Parole variabili trovate nell'estratto: {c['occorrenze']}; punti del corso riconosciuti: {esito['punti']} "
           f"(scartate: {c['sconosciute']} non del corso, {c['contesto_corto']} con contesto troppo corto, "
           f"{c['ambigue']} ambigue, {c['contraddette']} contraddette)"]
    if esito["origini"]:
        out.append("Schede o domande riconosciute: " + ", ".join(esito["origini"][:12])
                   + (f" … (+{len(esito['origini']) - 12})" if len(esito["origini"]) > 12 else ""))
    out.append("")
    out.append(f"{'invito':<40} {'concordi':>8} {'discordi':>8}")
    for r in esito["classifica"][:righe]:
        out.append(f"{r['invito']:<40} {r['concordi']:>8} {r['discordi']:>8}")
    out.append("")
    out.append(f"VERDETTO: {esito['verdetto']}" + (f" → {esito['invito']}" if esito["invito"] else ""))
    out.append(f"  {esito['motivo']}")
    return "\n".join(out)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Risale all'invito da un estratto di testo del corso.")
    ap.add_argument("--estratto", required=True, help="file di testo con l'estratto («-» = ingresso standard)")
    ap.add_argument("--inviti", required=True, help="file con gli identificativi degli inviti")
    ap.add_argument("--lingua", help="lingua dell'estratto (se manca: la lingua con piu' punti riconosciuti)")
    ap.add_argument("--config", default=str(FILE_CONFIG), help="config della piattaforma")
    ap.add_argument("--json", action="store_true", help="stampa l'esito completo in JSON")
    a = ap.parse_args(argv)
    try:
        cfg = carica_config(Path(a.config))
        imp = F.impostazioni(cfg)
        testo = sys.stdin.read() if a.estratto == "-" else Path(a.estratto).read_text(encoding="utf-8")
        inviti = F.leggi_inviti(Path(a.inviti).read_text(encoding="utf-8"), imp)
        esito = rintraccia(cfg, testo, inviti, a.lingua)
    except (ErrorePiattaforma, OSError, UnicodeDecodeError) as e:
        print(f"ERRORE: {e}", file=sys.stderr)
        return 2
    if a.json:
        print(json.dumps(esito, ensure_ascii=False, indent=1))
    else:
        print(stampa(esito, imp.righe_classifica))
    return 0 if esito["verdetto"] == "FORTE" else 1


if __name__ == "__main__":
    sys.exit(main())
