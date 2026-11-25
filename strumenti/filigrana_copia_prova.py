"""Copia di PROVA del progetto con la filigrana invisibile scritta dentro i dati (PROTEZIONI P5).

A che cosa serve: dimostrare che i testi con la filigrana rispettano le stesse regole dei testi originali. La copia ha
le lezioni, gli obiettivi e gli enunciati delle domande gia' cambiati (per un invito, oppure con la forma piu' lunga
in ogni punto: il caso peggiore per i limiti di parole e per l'impaginazione); sopra la copia si lanciano le prove
esistenti cosi' come sono (pytest dei contenuti, tests_js/misura_testi.mjs). Non e' il modo in cui lavora il server:
il server cambia i testi al momento di servirli e i dati del repo restano quelli degli autori.

Uso:
    python strumenti/filigrana_copia_prova.py --destinazione /tmp/copia --forma piu_lunga
    python strumenti/filigrana_copia_prova.py --destinazione /tmp/copia --invito tester-07   (serve il segreto)

La destinazione deve non esistere o essere vuota. Si copiano i file tracciati dal progetto tranne .git e le cartelle
di stato; stampa quanti testi sono cambiati. Codice d'uscita 0; 1 se la config o i dati non si leggono.
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso import filigrana as F  # noqa: E402
from corso.config import Config, carica_config  # noqa: E402
from corso.errori import ErroreConfigurazione, ErrorePiattaforma  # noqa: E402

ESCLUSE = (".git", "__pycache__", "node_modules", ".pytest_cache")


def segna_bilingue(x, campi: list[tuple[str, ...]], fil: F.Filigrana, invito: str, lingue: list[str], conta: list[int]):
    """Come Filigrana.struttura, ma sui dati d'origine: la foglia e' un testo {it, en} e ogni lingua ha la sua forma."""
    if any(len(c) == 0 for c in campi):
        if isinstance(x, dict) and set(x) == set(lingue):
            nuovo = {l: fil.testo(t, l, invito) if isinstance(t, str) else t for l, t in x.items()}
            conta[0] += sum(1 for l in x if nuovo[l] != x[l])
            return nuovo
        return x
    if isinstance(x, dict):
        return {k: segna_bilingue(v, [c[1:] for c in campi if c[0] == k], fil, invito, lingue, conta)
                if any(c[0] == k for c in campi) else v for k, v in x.items()}
    if isinstance(x, list):
        resto = [c[1:] for c in campi if c[0] == "[]"]
        return [segna_bilingue(v, resto, fil, invito, lingue, conta) for v in x] if resto else x
    return x


def riallinea_fonti(originale: dict, nuovo: dict, fil: F.Filigrana, invito: str) -> None:
    """La tracciatura interna delle fonti cita l'inizio di una frase in italiano («inizio»): nella copia la frase puo'
    avere una forma diversa, quindi «inizio» si riscrive con lo stesso tratto del testo con la filigrana."""
    segmenti = {s["id"]: s for s in originale.get("segmenti", [])}
    for voce in nuovo.get("fonti") or []:
        s = segmenti[voce["segmento"]]
        if voce["campo"] == "narrazione":
            testi = s["narrazione"]
        else:
            valore = s["prova_tu"][voce["campo"].split(".")[1]]
            testi = valore if isinstance(valore, list) else [valore]
        testo = testi[voce["indice"]]["it"]
        da = testo.find(voce["inizio"])
        a = da + len(voce["inizio"])
        nuovo_da, nuovo_a, scarto = da, a, 0
        for inizio, fine, forma in fil.sostituzioni(testo, "it", invito):
            if fine <= da:
                nuovo_da += len(forma) - (fine - inizio)
            if inizio < a:                      # il punto sta (anche solo in parte) nel tratto citato: si prende intero
                scarto += len(forma) - (fine - inizio)
                a = max(a, fine)
                if inizio < da:
                    da, nuovo_da = inizio, nuovo_da - (da - inizio)
        segnato = fil.testo(testo, "it", invito)
        voce["inizio"] = segnato[nuovo_da:a + scarto]


def segna_dati(cfg: Config, radice: Path, fil: F.Filigrana, invito: str) -> int:
    """Riscrive sotto `radice` i file dei due livelli (corso e lezioni) con la filigrana. Restituisce i testi cambiati."""
    imp = F.impostazioni(cfg)
    lingue = cfg.lingue()
    campi_pillola = [c for c in imp.campi("pillola") if c[0] != "lezione"]
    campi_lezione = [c[1:] for c in imp.campi("pillola") if c[0] == "lezione"]
    campi_domanda = [("domande", "[]", f"livello{n}", "domanda") for n in (1, 2) if ("testo",) in imp.campi("domanda")]
    conta = [0]
    corsi = [cfg.prendi("percorsi_file", "corso", tipo=str), cfg.prendi("officina", "file_corso", tipo=str)]
    cartelle = [cfg.prendi("percorsi_file", "cartella_lezioni", tipo=str), cfg.prendi("officina", "cartella_lezioni", tipo=str)]
    for rel in corsi:
        f = radice / rel
        dati = json.loads(f.read_text(encoding="utf-8"))
        campi = [("moduli", "[]", "pillole", "[]") + c for c in campi_pillola + campi_domanda]
        f.write_text(json.dumps(segna_bilingue(dati, campi, fil, invito, lingue, conta), ensure_ascii=False, indent=1),
                     encoding="utf-8")
    for rel in cartelle:
        for f in sorted((radice / rel).glob("*.json")):
            dati = json.loads(f.read_text(encoding="utf-8"))
            nuovo = segna_bilingue(dati, campi_lezione, fil, invito, lingue, conta)
            riallinea_fonti(dati, nuovo, fil, invito)
            f.write_text(json.dumps(nuovo, ensure_ascii=False, indent=1), encoding="utf-8")
    return conta[0]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Copia di prova del progetto con la filigrana scritta nei dati.")
    ap.add_argument("--destinazione", required=True)
    gruppo = ap.add_mutually_exclusive_group(required=True)
    gruppo.add_argument("--forma", choices=[f for f in F.FORZE if f], help="stessa forma per tutti (caso peggiore)")
    gruppo.add_argument("--invito", help="identificativo dell'invito (serve il segreto nella variabile d'ambiente)")
    a = ap.parse_args(argv)
    dest = Path(a.destinazione)
    try:
        if dest.exists() and any(dest.iterdir()):
            raise ErroreConfigurazione(f"{dest}: la destinazione esiste e non e' vuota")
        cfg = carica_config()
        imp = F.impostazioni(cfg)
        fil = F.Filigrana(F.carica_tabella(imp), imp.file_varianti,
                          F.segreto_da_ambiente(imp) if a.invito else None, F.termini_protetti(cfg), a.forma)
        shutil.copytree(RADICE, dest, dirs_exist_ok=True, ignore=shutil.ignore_patterns(*ESCLUSE, "stato_*"))
        cambiati = segna_dati(cfg, dest, fil, a.invito or "")
    except (ErrorePiattaforma, OSError) as e:
        print(f"ERRORE: {e}", file=sys.stderr)
        return 1
    print(f"copia scritta in {dest}: {cambiati} testi cambiati ({'forma ' + a.forma if a.forma else 'invito ' + a.invito})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
