#!/usr/bin/env python3
"""Prepara il file versionato dei ritocchi del DOCUMENTO benchmark confrontando, campo per campo, il corso a un commit
base (l'ultimo allineato al documento) con dati/corso_v1.json di oggi.

Uso (dalla radice del progetto, con git; lo lancia chi prepara un cantiere, non France):
    python strumenti/prepara_ritocchi_documento.py --base 4027e7a --uscita strumenti/ritocchi_v5/ritocchi_documento_v5.json
        [--controlla strumenti/ritocchi_v4/ritocchi_benchmark_D.json strumenti/ritocchi_v5/ritocchi_benchmark_trenta_v01.json
                     strumenti/ritocchi_v5/ritocchi_indizi_l1_v01.json]

Cosa confronta: SOLO i campi che strumenti/estrai_corso.py legge dal documento (titolo del corso; titolo e anello dei
moduli; per pillola titolo, durata, prerequisiti, nodi, fonti, obiettivo, scaletta, titolo e progetto dell'animazione;
per domanda benchmark testo dei due livelli, tipo del livello 2, opzioni (insieme, testo, corretta), «perche'» del
livello 2; il knowledge graph). Campi che lo strumento di allineamento sa scrivere (CAMPI_GESTITI): progetto
dell'animazione e obiettivo delle pillole; testo delle domande, testo delle opzioni presenti nel documento e «perche'»
del livello 2. Qualsiasi altra differenza ferma la preparazione (uscita 1) nominandola: niente sfugge in silenzio.

«vecchi»: tutti i testi italiani che quel campo ha avuto nella storia di dati/corso_v1.json (tutti i commit fino a
HEAD; il primo e' quello del base, poi gli altri dal piu' recente al piu' vecchio; null = riga assente nel documento,
solo per il «perche'»; il testo nuovo non e' mai fra i vecchi). Perche' la storia: il documento puo' essere rimasto a un testo precedente per i campi che
l'estrattore non confronta (opzioni, «perche'»), che dal 16/11/2026 sono stati riscritti solo nel JSON.
Un'opzione che nel primo commit della storia (estrazione pura dal documento) non c'era, nel documento non sta:
si conta come «solo JSON» e non entra nel file.

--controlla: verifica che ogni voce «nel_documento» del file di ritocchi delle domande (formato di
applica_ritocchi_benchmark.py) abbia la sua voce qui con lo stesso testo nuovo e il vecchio fra i «vecchi», e che le
voci «nel_documento»: false non tocchino testi del documento. BENCHMARK TRENTA (25/11/2026): accetta piu' file, in
ordine di applicazione dal commit base (es. ritocchi_v4/ritocchi_benchmark_D.json poi
ritocchi_v5/ritocchi_benchmark_trenta_v01.json): per lo stesso campo conta il «vecchio» del primo file che lo tocca e il
«valore» dell'ultimo, ed e' «nel_documento» se almeno un file lo dichiara; ogni file deve partire dal testo lasciato dal
precedente (catena), altrimenti e' un errore.

--campi-fermi (CONSOLIDA 30/11/2026, decisione di France su D1.1-a/b/c): file JSON con la chiave «campi_fermi», elenco di
{"id", "campo", "_why"}: campi che nel documento sono rimasti a un testo PRECEDENTE al commit base (riscritti solo nel
JSON prima del base, quindi uguali fra base e oggi e assenti dal confronto). Per ciascuno si aggiunge una voce nello
stesso formato, con «vecchi» = i testi della storia diversi da quello di oggi (qui vecchi[0] NON e' il testo del base,
che e' gia' quello nuovo). Un campo dichiarato che e' cambiato dal base (voce gia' presente), che non esiste, che lo
strumento di allineamento non sa scrivere o senza testi precedenti ferma la preparazione. Il file dei ritocchi riporta
l'elenco in «campi_fermi», cosi' si rigenera passando lo stesso file a --campi-fermi.
"""
from __future__ import annotations

import argparse
import collections
import json
import re
import subprocess
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
FILE_CORSO = "dati/corso_v1.json"
FILE_KG = "dati/knowledge_graph.json"
RE_DOMANDA = re.compile(r"D\d+\.\d+-[a-z]")
CAMPI_GESTITI = ("animazione.progetto", "obiettivo", "livello1.domanda", "livello2.domanda",
                 "livello1.opzioni.*.testo", "livello2.opzioni.*.testo", "livello2.perche")


class ErrorePreparazione(Exception):
    pass


def git(repo: Path, *args: str) -> str:
    r = subprocess.run(["git", "-c", "safe.directory=*", "-C", str(repo), *args], capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise ErrorePreparazione(f"git {' '.join(args)}: {r.stderr.strip()}")
    return r.stdout


def campi_documento(corso: dict) -> dict[tuple[str, str], object]:
    """(id, campo) -> valore italiano, per tutti i campi che l'estrattore legge dal documento."""
    v: dict[tuple[str, str], object] = {("corso", "titolo"): corso["titolo"]["it"]}
    for m in corso["moduli"]:
        v[(m["id"], "titolo")] = m["titolo"]["it"]
        v[(m["id"], "anello")] = m["anello"]
        v[(m["id"], "pillole")] = [p["id"] for p in m["pillole"]]
        for p in m["pillole"]:
            pid = p["id"]
            for k in ("durata_min", "prerequisiti", "concetti", "fonti"):
                v[(pid, k)] = p[k]
            v[(pid, "titolo")] = p["titolo"]["it"]
            v[(pid, "obiettivo")] = p["obiettivo"]["it"]
            v[(pid, "scaletta")] = [s["it"] for s in p["scaletta"]]
            v[(pid, "animazione.titolo")] = p["animazione"]["titolo"]["it"]
            v[(pid, "animazione.progetto")] = p["animazione"]["progetto"]["it"]
            dd = [d for d in p["domande"] if d.get("origine", "benchmark") == "benchmark" and RE_DOMANDA.fullmatch(d["id"])]
            v[(pid, "domande_benchmark")] = [d["id"] for d in dd]
            for d in dd:
                did = d["id"]
                v[(did, "livello2.tipo")] = d["livello2"]["tipo"]
                for liv in ("livello1", "livello2"):
                    v[(did, f"{liv}.domanda")] = d[liv]["domanda"]["it"]
                    v[(did, f"{liv}.opzioni")] = [o["id"] for o in d[liv]["opzioni"]]
                    for o in d[liv]["opzioni"]:
                        v[(did, f"{liv}.opzioni.{o['id']}.testo")] = o["testo"]["it"]
                        v[(did, f"{liv}.opzioni.{o['id']}.corretta")] = o["corretta"]
                v[(did, "livello2.perche")] = (d["livello2"].get("perche") or {}).get("it")
    return v


def schema(campo: str) -> str:
    parti = campo.split(".")
    return f"{parti[0]}.opzioni.*.{parti[3]}" if len(parti) == 4 and parti[1] == "opzioni" else campo


def storia_di(storia_campi: list[dict], chiave: tuple[str, str], y: object) -> list[str | None]:
    """Testi che il campo ha avuto nella storia (in ordine: base, poi dal piu' recente), senza quello di oggi."""
    vecchi: list[str | None] = []
    for s in storia_campi:
        t = s.get(chiave)
        if t not in vecchi and t != y and (t is None or isinstance(t, str)):
            if t is None and chiave[1] != "livello2.perche":
                continue
            vecchi.append(t)
    return vecchi


def prepara(repo: Path, base: str, campi_fermi: list[dict] | None = None) -> dict:
    base_completo = git(repo, "rev-parse", "--verify", base + "^{commit}").strip()
    storia = git(repo, "log", "--format=%H", "HEAD", "--", FILE_CORSO).split()
    if not storia:
        raise ErrorePreparazione(f"nessun commit con {FILE_CORSO}")
    commit = [base_completo] + [c for c in storia if c != base_completo]  # il base, poi tutti gli altri dal piu' recente
    vecchio_corso = json.loads(git(repo, "show", f"{base_completo}:{FILE_CORSO}"))
    oggi = json.loads((repo / FILE_CORSO).read_text(encoding="utf-8"))
    kg_base = json.loads(git(repo, "show", f"{base_completo}:{FILE_KG}"))
    kg_oggi = json.loads((repo / FILE_KG).read_text(encoding="utf-8"))
    if kg_base != kg_oggi:
        raise ErrorePreparazione(f"{FILE_KG} cambiato dal {base}: differenza non gestita dallo strumento di allineamento")
    prima, dopo = campi_documento(vecchio_corso), campi_documento(oggi)
    storia_campi = [campi_documento(json.loads(git(repo, "show", f"{c}:{FILE_CORSO}"))) for c in commit]
    origine = storia_campi[-1]  # primo commit: estrazione pura dal documento
    non_gestite: list[str] = []
    voci: list[dict] = []
    solo_json: collections.Counter = collections.Counter()
    for chiave in sorted(set(prima) | set(dopo), key=lambda k: (k[0], k[1])):
        x, y = prima.get(chiave, "<assente>"), dopo.get(chiave, "<assente>")
        if x == y:
            continue
        ident, campo = chiave
        if schema(campo) not in CAMPI_GESTITI:
            non_gestite.append(f"{ident} {campo}")
            continue
        if ".opzioni." in campo and chiave not in origine:
            solo_json[schema(campo)] += 1  # opzione aggiunta nel JSON (regola delle bande): il documento non la contiene
            continue
        if not isinstance(y, str) or not y.strip():
            non_gestite.append(f"{ident} {campo}: valore nuovo vuoto o assente")
            continue
        vecchi = storia_di(storia_campi, chiave, y)
        if not vecchi or vecchi[0] != x:
            non_gestite.append(f"{ident} {campo}: il testo del commit base non apre la storia")
            continue
        voci.append({"id": ident, "campo": campo, "vecchi": vecchi, "nuovo": y})
    for f in campi_fermi or []:
        chiave = (f.get("id"), f.get("campo"))
        nome = f"campo fermo {chiave[0]} {chiave[1]}"
        if not f.get("_why"):
            non_gestite.append(f"{nome}: manca il _why")
        elif chiave not in dopo or schema(str(chiave[1])) not in CAMPI_GESTITI:
            non_gestite.append(f"{nome}: campo inesistente o che lo strumento di allineamento non sa scrivere")
        elif prima[chiave] != dopo[chiave]:
            non_gestite.append(f"{nome}: cambiato dal commit base, la voce c'e' gia'")
        elif not storia_di(storia_campi, chiave, dopo[chiave]):
            non_gestite.append(f"{nome}: nessun testo precedente nella storia")
        else:
            voci.append({"id": chiave[0], "campo": chiave[1], "vecchi": storia_di(storia_campi, chiave, dopo[chiave]), "nuovo": dopo[chiave]})
    if non_gestite:
        raise ErrorePreparazione("differenze non gestite dallo strumento di allineamento:\n  " + "\n  ".join(non_gestite))
    ordine = {pid: n for n, pid in enumerate(k[0] for k in dopo if k[1] == "titolo")}
    ordine_d = {}
    for (ident, campo), val in dopo.items():
        if campo == "domande_benchmark":
            for did in val:
                ordine_d[did] = ordine[ident]
    voci.sort(key=lambda v: (ordine.get(v["id"], ordine_d.get(v["id"])), v["id"], v["campo"]))
    conteggi = collections.Counter(schema(v["campo"]) for v in voci)
    lettere = {liv: sorted({o for (i, c), ids in origine.items() if c == f"{liv}.opzioni" for o in ids}) for liv in ("livello1", "livello2")}
    fermi = {"campi_fermi": campi_fermi} if campi_fermi else {}
    return {
        "_why": ("Ritocchi del documento benchmark (CORSO_BENCHMARK_STRUTTURA.md) dal commit base a oggi, calcolati da "
                 "strumenti/prepara_ritocchi_documento.py confrontando campo per campo i due dati/corso_v1.json. Li applica "
                 "strumenti/allinea_documento_benchmark.py. vecchi[0] = testo al commit base; gli altri = testi precedenti "
                 "della storia (null = riga assente nel documento). Non modificare a mano: rigenerare."
                 + (" Voci dei campi_fermi: campi rimasti nel documento a un testo precedente al base (vecchi = soli testi "
                    "precedenti); rigenerare passando questo file a --campi-fermi." if campi_fermi else "")),
        "base": base_completo[:7],
        "conteggi": {"voci": len(voci), **dict(sorted(conteggi.items())),
                     "opzioni_solo_json_escluse": dict(sorted(solo_json.items()))},
        "opzioni_nel_documento": lettere,
        "voci": voci,
        **fermi,
    }


def unisci_ritocchi_domande(files: list[Path]) -> tuple[list[tuple[str, int, dict]], list[str]]:
    """Le voci di piu' file di ritocchi delle domande, in ordine di applicazione: una voce di un file successivo che tocca
    un campo gia' toccato da un file precedente si unisce a quella («vecchio» del primo, «valore» dell'ultimo, nel
    documento se almeno uno lo dichiara); dentro lo stesso file ogni voce resta a se' (come con un solo file).
    ([(nome file, indice, voce)], errori di catena)."""
    risultato: list[tuple[str, int, dict]] = []
    ultimo: dict[tuple, tuple[int, int]] = {}  # campo -> (posizione in risultato, numero del file)
    errori: list[str] = []
    for nf, f in enumerate(files):
        for n, r in enumerate(json.loads(f.read_text(encoding="utf-8"))):
            k = (r["domanda"], r["campo"], (r.get("termine") or "").lower())
            if k in ultimo and ultimo[k][1] < nf:
                pos = ultimo[k][0]
                nome, n0, prima = risultato[pos]
                if prima["valore"] != r["vecchio"]:
                    errori.append(f"{f.name}[{n}] {k[:2]}: non parte dal testo lasciato da {nome}[{n0}] (catena rotta)")
                # nel documento se almeno un file lo dichiara (un ritocco del solo inglese non tocca il documento)
                risultato[pos] = (f"{nome}+{f.name}", n, dict(r, vecchio=prima["vecchio"],
                                                               nel_documento=prima["nel_documento"] or r["nel_documento"]))
                ultimo[k] = (pos, nf)
            else:
                risultato.append((f.name, n, dict(r)))
                ultimo[k] = (len(risultato) - 1, nf)
    return risultato, errori


def controlla_ritocchi_domande(dati: dict, file_d: Path | list[Path]) -> list[str]:
    files = [file_d] if isinstance(file_d, Path) else list(file_d)
    indice = {(v["id"], v["campo"]): v for v in dati["voci"]}
    voci, errori = unisci_ritocchi_domande(files)
    usate = set()
    nomi = "+".join(f.name for f in files)
    for nome, n, r in voci:
        k = (r["domanda"], r["campo"])
        file_d = Path(nome)
        if r["nel_documento"]:
            v = indice.get(k)
            if v is None:
                errori.append(f"{file_d.name}[{n}] {k}: voce nel documento senza corrispondenza nel confronto")
            elif v["nuovo"] != r["valore"]["it"] or (r["vecchio"] or {}).get("it") not in v["vecchi"]:
                errori.append(f"{file_d.name}[{n}] {k}: testo vecchio o nuovo diverso dal confronto")
            usate.add(k)
        elif k in indice:
            errori.append(f"{file_d.name}[{n}] {k}: «nel_documento» false ma il campo e' nel documento")
    fermi = {(f["id"], f["campo"]) for f in dati.get("campi_fermi", [])}  # testi precedenti al base: nessun file li tocca
    for k, v in indice.items():
        if RE_DOMANDA.fullmatch(k[0]) and k not in usate and k not in fermi:
            errori.append(f"{k}: differenza nel documento non coperta da {nomi}")
    return errori


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", type=Path, default=RADICE)
    ap.add_argument("--base", required=True, help="commit allineato al documento (es. 4027e7a)")
    ap.add_argument("--uscita", required=True, type=Path)
    ap.add_argument("--controlla", type=Path, nargs="+",
                    help="file di ritocchi delle domande da confrontare, in ordine di applicazione (facoltativo)")
    ap.add_argument("--campi-fermi", type=Path,
                    help="file JSON con la chiave «campi_fermi» (anche il file dei ritocchi stesso, per rigenerarlo)")
    a = ap.parse_args(argv)
    try:
        fermi = None
        if a.campi_fermi:
            fermi = json.loads(a.campi_fermi.read_text(encoding="utf-8")).get("campi_fermi")
            if not isinstance(fermi, list) or not fermi:
                raise ErrorePreparazione(f"{a.campi_fermi}: manca l'elenco non vuoto «campi_fermi»")
        dati = prepara(a.repo, a.base, fermi)
        if a.controlla:
            errori = controlla_ritocchi_domande(dati, a.controlla)
            if errori:
                raise ErrorePreparazione("\n  ".join(["controllo dei ritocchi delle domande:"] + errori))
    except (ErrorePreparazione, OSError, json.JSONDecodeError) as e:
        print(f"ERRORE: {e}", file=sys.stderr)
        print("ESITO: ERRORE")
        return 1
    a.uscita.parent.mkdir(parents=True, exist_ok=True)
    a.uscita.write_text(json.dumps(dati, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"scritto {a.uscita}: {json.dumps(dati['conteggi'], ensure_ascii=False)}")
    if a.controlla:
        print(f"controllo di {' + '.join(f.name for f in a.controlla)}: ogni voce nel documento coperta, nessuna differenza scoperta")
    print(f"ESITO: OK voci={dati['conteggi']['voci']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
