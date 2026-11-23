#!/usr/bin/env python3
"""Applica i ritocchi di struttura del Livello 1 (liste {pillola, campo, valore}).

Uso (dalla radice del progetto; --repo e' facoltativo: di default la radice che contiene questo strumento):
    python strumenti/applica_ritocchi_l1.py --benchmark-md <file .md con i testi IT> ritocchi_L1_M1.json [...] [--prova]
Ogni file di ritocchi e' un elenco JSON di voci {"pillola": "P1.1", "campo": "obiettivo" | "animazione.progetto",
"valore": {"it": "...", "en": "..."}}. Con --prova controlla e dice per ogni voce «applicato» o «già presente»
senza scrivere nulla (nemmeno --benchmark-md).

Perché tre destinazioni (vedi ARCHITETTURA.md §3):
  * `dati/corso_v1.json` è GENERATO da `strumenti/estrai_corso.py` a partire dal
    documento benchmark (italiano, sul PC di France: F:\\A\\CD\\Game_Development\\
    000_PROGETTO\\CORSO_BENCHMARK_STRUTTURA.md) e da `strumenti/traduzioni_en_pillole.json`
    (inglese). Il documento non è nella sandbox, quindi non si può rigenerare qui:
    lo strumento scrive il JSON generato E la fonte inglese, e produce in
    `--benchmark-md` i testi italiani da riportare nel documento benchmark
    (altrimenti una nuova estrazione riporterebbe l'italiano vecchio).
  * Campi ammessi: quelli che `estrai_corso.applica_traduzioni_pillole` copia
    dalla fonte inglese (tabella CAMPI_CON_FONTE_EN, struttura dello strumento,
    non un valore di contenuto). Un campo diverso è un errore esplicito.

Controlli: pillola esistente, percorso del campo esistente, tipo del valore
invariato (e stesse chiavi se è un oggetto it/en), stessa pillola+campo non
ripetuti fra i file. Ritocco già presente: segnalato, non riscritto.
Uscita 0 = tutto applicato (o già presente); 1 = errore, nessun file scritto.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

# Campo della pillola (percorso puntato in corso_v1.json) -> chiave nella fonte
# inglese strumenti/traduzioni_en_pillole.json (vedi estrai_corso.applica_traduzioni_pillole).
CAMPI_CON_FONTE_EN = {"animazione.progetto": "animazione", "obiettivo": "obiettivo"}
FILE_CORSO = Path("dati") / "corso_v1.json"
FILE_TRADUZIONI = Path("strumenti") / "traduzioni_en_pillole.json"


class ErroreRitocco(Exception):
    pass


def leggi(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def scrivi(p: Path, dati) -> None:
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(dati, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.replace(p)


def nodo_padre(radice: dict, percorso: str, dove: str):
    parti = percorso.split(".")
    nodo = radice
    for i, k in enumerate(parti[:-1]):
        if not isinstance(nodo, dict) or k not in nodo:
            raise ErroreRitocco(f"{dove}: il campo {'.'.join(parti[:i + 1])!r} non esiste")
        nodo = nodo[k]
    if not isinstance(nodo, dict) or parti[-1] not in nodo:
        raise ErroreRitocco(f"{dove}: il campo {percorso!r} non esiste")
    return nodo, parti[-1]


def controlla_tipo(vecchio, nuovo, dove: str) -> None:
    if type(vecchio) is not type(nuovo):
        raise ErroreRitocco(f"{dove}: tipo cambiato ({type(vecchio).__name__} -> {type(nuovo).__name__})")
    if isinstance(vecchio, dict):
        if set(vecchio) != set(nuovo):
            raise ErroreRitocco(f"{dove}: chiavi diverse ({sorted(vecchio)} -> {sorted(nuovo)})")
        for k in vecchio:
            controlla_tipo(vecchio[k], nuovo[k], f"{dove}.{k}")


def applica(repo: Path, file_ritocchi: list[Path], benchmark_md: Path, prova: bool) -> list[str]:
    corso = leggi(repo / FILE_CORSO)
    traduzioni = leggi(repo / FILE_TRADUZIONI)
    pillole = {p["id"]: p for m in corso["moduli"] for p in m["pillole"]}
    visti: dict[tuple[str, str], Path] = {}
    righe_md: list[str] = []
    esito: list[str] = []
    for f in file_ritocchi:
        lista = leggi(f)
        if not isinstance(lista, list) or not lista:
            raise ErroreRitocco(f"{f}: atteso un elenco non vuoto di ritocchi")
        for n, r in enumerate(lista):
            dove = f"{f.name}[{n}]"
            if set(r) != {"pillola", "campo", "valore"}:
                raise ErroreRitocco(f"{dove}: chiavi attese pillola/campo/valore, trovate {sorted(r)}")
            pid, campo, valore = r["pillola"], r["campo"], r["valore"]
            dove = f"{dove} {pid} {campo}"
            if (pid, campo) in visti:
                raise ErroreRitocco(f"{dove}: già presente in {visti[(pid, campo)].name}")
            visti[(pid, campo)] = f
            if pid not in pillole:
                raise ErroreRitocco(f"{dove}: pillola inesistente in {FILE_CORSO}")
            if campo not in CAMPI_CON_FONTE_EN:
                raise ErroreRitocco(f"{dove}: campo senza fonte nota (ammessi {sorted(CAMPI_CON_FONTE_EN)})")
            padre, chiave = nodo_padre(pillole[pid], campo, dove)
            controlla_tipo(padre[chiave], valore, dove)
            if pid not in traduzioni:
                raise ErroreRitocco(f"{dove}: pillola assente in {FILE_TRADUZIONI}")
            chiave_en = CAMPI_CON_FONTE_EN[campo]
            if chiave_en not in traduzioni[pid]:
                raise ErroreRitocco(f"{dove}: {FILE_TRADUZIONI} non ha {pid}.{chiave_en}")
            gia = padre[chiave] == valore and traduzioni[pid][chiave_en] == valore["en"]
            padre[chiave] = valore
            traduzioni[pid][chiave_en] = valore["en"]
            esito.append(f"{'già presente' if gia else 'applicato'}: {pid} {campo} ({f.name})")
            righe_md += [f"## {pid} — {campo}", "",
                         "Righe che seguono il titolo `- **Animazione: \"…\".**` nel documento benchmark"
                         if campo == "animazione.progetto" else "Testo italiano nel documento benchmark", "",
                         "```text", valore["it"], "```", ""]
    if not prova:
        scrivi(repo / FILE_CORSO, corso)
        scrivi(repo / FILE_TRADUZIONI, traduzioni)
        benchmark_md.parent.mkdir(parents=True, exist_ok=True)
        testa = ["# Testi italiani da riportare in CORSO_BENCHMARK_STRUTTURA.md", "",
                 "Generato da applica_ritocchi_l1.py. Già scritti in dati/corso_v1.json (IT+EN) e in",
                 "strumenti/traduzioni_en_pillole.json (EN). Finché il documento benchmark non li contiene,",
                 "una nuova `estrai_corso.py` riporterebbe l'italiano vecchio.", "",
                 "File di ritocchi: " + ", ".join(f.name for f in file_ritocchi), ""]
        benchmark_md.write_text("\n".join(testa + righe_md), encoding="utf-8")
    return esito


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    # radice del progetto: la cartella sopra strumenti/ (dove sta questo file), se non indicata
    ap.add_argument("--repo", type=Path, default=Path(__file__).resolve().parent.parent)
    ap.add_argument("--benchmark-md", required=True, type=Path)
    ap.add_argument("--prova", action="store_true", help="controlla soltanto, non scrive")
    ap.add_argument("ritocchi", nargs="+", type=Path)
    a = ap.parse_args(argv)
    try:
        for riga in applica(a.repo, a.ritocchi, a.benchmark_md, a.prova):
            print(riga)
    except (ErroreRitocco, OSError, json.JSONDecodeError) as e:
        print(f"ERRORE: {e}", file=sys.stderr)
        return 1
    print("PROVA: nessun file scritto" if a.prova else "OK")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
