#!/usr/bin/env python3
"""Applica ritocchi alle domande benchmark (id «D…») di dati/corso_v1.json e, se richiesto, al documento benchmark.

Uso (dalla radice del progetto; --repo e' facoltativo: di default la radice che contiene questo strumento):
    python strumenti/applica_ritocchi_benchmark.py ritocchi_benchmark_D.json --da-riportare <file .md> [--prova]
    python strumenti/applica_ritocchi_benchmark.py ritocchi_benchmark_D.json --documento <CORSO_BENCHMARK_STRUTTURA.md> [--prova]

Perche' (ARCHITETTURA.md §3, MANUTENZIONE.md §2): le 120 domande benchmark vivono in dati/corso_v1.json, che e' la loro
fonte di verita' anche per l'inglese, la classificazione dei distrattori e il glossario (strumenti/traduzioni_en_pillole.json
contiene solo obiettivo, scaletta e animazione delle pillole: per le domande la fonte inglese e' il JSON stesso).
Il documento benchmark (italiano, sul PC di France) ne e' l'origine storica: estrai_corso.py confronta la loro «impronta»
(testo italiano della domanda di livello 1 e 2, lettera corretta dei due livelli, tipo del livello 2) e si ferma se
documento e JSON divergono. Per questo un ritocco al testo di una domanda va scritto nei DUE posti con la stessa frase.

File di ritocchi: elenco JSON di voci
    {"domanda": "D1.1-b", "campo": <campo>, "vecchio": {"it", "en"} | null, "valore": {"it", "en"} | null,
     "nel_documento": true | false, "termine": "<solo per glossario>", "nota": "<facoltativa>"}
Campi ammessi (CAMPI): livello1.domanda, livello2.domanda, livello2.perche, livello1.perche,
livello1.opzioni.<id>.testo, livello2.opzioni.<id>.testo, livello1.opzioni.<id>.spiegazione,
livello2.opzioni.<id>.spiegazione, glossario, segmento_aiuto.
  * «vecchio» e' il testo attuale (IT+EN): il JSON deve contenere il vecchio (la voce si applica) oppure gia' il nuovo
    («gia' presente»), altrimenti errore. Cosi' il file e' ripetibile e porta con se' il testo da cercare nel documento.
  * segmento_aiuto: vecchio e valore sono stringhe (id del passo della lezione o «scaletta-N»); estrai_corso.py non lo
    legge dal documento (lo mette a null e poi conserva quello del JSON), quindi vive solo nel JSON.
  * glossario: vecchio null = voce nuova, valore null = voce tolta, entrambi = definizione cambiata.
  * «nel_documento»: obbligatorio. Vero per i testi che il documento contiene (domande dei due livelli: sempre, sono
    nell'impronta; opzioni originali e «Perche'» del livello 2: se presenti nel documento). Falso per cio' che esiste
    solo nel JSON (glossario, perche' del livello 1, spiegazioni, opzioni aggiunte con la regola delle bande).
Il ritocco non puo' cambiare la lettera corretta, il tipo del livello 2, ne' aggiungere o togliere opzioni.

Documento: con --documento ogni voce «nel_documento» sostituisce, dentro il blocco della sua domanda
(«  - **<id>** [L1] …» fino alla domanda successiva), la riga del campo (stesso formato che legge estrai_corso.py)
il cui testo e' esattamente il vecchio italiano con il nuovo. Errore se il vecchio non c'e' una e una sola volta
(il nuovo gia' presente una volta = «gia' presente»). Tutti gli errori vengono elencati insieme e non si scrive nulla.
Prima di scrivere: copia di sicurezza accanto al documento (<nome>.<AAAAMMGG-HHMMSS>.bak.md) e una riga di registro
in testa (dopo il titolo «# CORSO BENCHMARK…»), come chiede MANUTENZIONE.md §2.
Senza --documento serve --da-riportare: lo strumento scrive li' l'elenco «vecchio → nuovo» da riportare a mano.
ATTENZIONE (V4 BENCHMARK-AUTO, 23/11/2026): qui il «vecchio» e' il testo del JSON, ma molte opzioni sono state
riscritte solo nel JSON il 16/11/2026 e nell'estrazione del 15/11 il documento aveva il «perche'» del livello 2 solo
in 3 domande: nel documento vero c'e' spesso un testo precedente (o nessuna riga) e --documento si fermerebbe.
Per allineare il documento si usa strumenti/allinea_documento_benchmark.py (per France strumenti/allinea_benchmark.ps1),
che accetta tutti i testi della storia e porta anche i testi delle pillole; questo strumento resta quello del JSON.

Uscita 0 = tutto applicato (o gia' presente); 1 = errore, nessun file scritto.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import shutil
import sys
from pathlib import Path

FILE_CORSO = Path("dati") / "corso_v1.json"
RE_ID_BENCHMARK = re.compile(r"D\d+\.\d+-[a-z]")
# campo -> (dove sta nel documento: None = solo nel JSON; "facoltativo" = il documento puo' averlo)
CAMPI = {
    "livello1.domanda": "sempre",
    "livello2.domanda": "sempre",
    "livello2.perche": "facoltativo",
    "livello1.perche": None,
    "livello1.opzioni.*.testo": "facoltativo",
    "livello2.opzioni.*.testo": "facoltativo",
    "livello1.opzioni.*.spiegazione": None,
    "livello2.opzioni.*.spiegazione": None,
    "glossario": None,
    "segmento_aiuto": None,
}
# righe del documento per campo (stessi formati di estrai_corso.py: RE_DOMANDA, RE_OPZ_L1, RE_L2, RE_OPZ_L2, RE_CORR_L2)
PREFISSI_DOCUMENTO = {
    "livello1.domanda": lambda did, op: re.escape(f"  - **{did}** [L1] "),
    "livello2.domanda": lambda did, op: r"    - \[L2 · [a-z-]+\] ",
    "livello2.perche": lambda did, op: r"      - \*\*Corretta: [a-g]\*\* · \*Perché:\* ",
    "livello1.opzioni.*.testo": lambda did, op: re.escape(f"    - {op}) "),
    "livello2.opzioni.*.testo": lambda did, op: re.escape(f"      - {op}) "),
}
RE_INIZIO_DOMANDA = re.compile(r"^  - \*\*(D\d+\.\d+-[a-z])\*\* \[L1\] ")
RE_TITOLO = re.compile(r"^# CORSO BENCHMARK")


class ErroreRitocco(Exception):
    pass


def leggi(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def scrivi_json(p: Path, dati) -> None:
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(dati, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.replace(p)


def testo_it_en(v, dove: str, nullo_ammesso: bool) -> dict | None:
    if v is None:
        if nullo_ammesso:
            return None
        raise ErroreRitocco(f"{dove}: valore mancante")
    if not isinstance(v, dict) or set(v) != {"it", "en"} or not all(isinstance(v[k], str) and v[k].strip() for k in v):
        raise ErroreRitocco(f"{dove}: atteso un oggetto {{\"it\", \"en\"}} con due testi non vuoti")
    return v


def schema_campo(campo: str) -> tuple[str, str | None]:
    """'livello2.opzioni.c.testo' -> ('livello2.opzioni.*.testo', 'c')."""
    parti = campo.split(".")
    if len(parti) == 4 and parti[1] == "opzioni":
        return f"{parti[0]}.opzioni.*.{parti[3]}", parti[2]
    return campo, None


def _impronta(d: dict) -> tuple:
    corretta = lambda liv: next(o["id"] for o in liv["opzioni"] if o["corretta"])  # noqa: E731
    return (d["livello1"]["domanda"]["it"], corretta(d["livello1"]), d["livello2"]["tipo"],
            d["livello2"]["domanda"]["it"], corretta(d["livello2"]))


def applica_al_corso(corso: dict, ritocchi: list) -> tuple[list[str], list[dict]]:
    """Applica in memoria; restituisce (righe d'esito, sostituzioni per il documento)."""
    domande = {d["id"]: d for m in corso["moduli"] for p in m["pillole"] for d in p["domande"]}
    visti: set[tuple] = set()
    esito: list[str] = []
    per_documento: list[dict] = []
    for n, r in enumerate(ritocchi):
        dove = f"voce {n}"
        if not isinstance(r, dict):
            raise ErroreRitocco(f"{dove}: attesa un oggetto")
        ammesse = {"domanda", "campo", "vecchio", "valore", "nel_documento", "termine", "nota"}
        obbligatorie = {"domanda", "campo", "vecchio", "valore", "nel_documento"}
        if not obbligatorie <= set(r) or not set(r) <= ammesse:
            raise ErroreRitocco(f"{dove}: chiavi attese {sorted(obbligatorie)} (+ termine, nota), trovate {sorted(r)}")
        did, campo = r["domanda"], r["campo"]
        dove = f"voce {n} ({did} {campo}{' «' + r['termine'] + '»' if r.get('termine') else ''})"
        if not isinstance(did, str) or not RE_ID_BENCHMARK.fullmatch(did):
            raise ErroreRitocco(f"{dove}: id non di una domanda benchmark (atteso D<m>.<n>-<lettera>)")
        if did not in domande or domande[did]["origine"] != "benchmark":
            raise ErroreRitocco(f"{dove}: domanda benchmark inesistente in {FILE_CORSO}")
        d = domande[did]
        schema, op = schema_campo(campo)
        if schema not in CAMPI:
            raise ErroreRitocco(f"{dove}: campo non ammesso (ammessi: {sorted(CAMPI)})")
        if not isinstance(r["nel_documento"], bool):
            raise ErroreRitocco(f"{dove}: nel_documento deve essere true o false")
        posto = CAMPI[schema]
        if posto == "sempre" and not r["nel_documento"]:
            raise ErroreRitocco(f"{dove}: il testo della domanda e' nell'impronta di estrai_corso.py: nel_documento deve essere true")
        if posto is None and r["nel_documento"]:
            raise ErroreRitocco(f"{dove}: questo campo esiste solo nel JSON: nel_documento deve essere false")
        chiave = (did, campo, (r.get("termine") or "").lower())
        if chiave in visti:
            raise ErroreRitocco(f"{dove}: voce ripetuta")
        visti.add(chiave)
        if schema == "glossario":
            termine = r.get("termine")
            if not isinstance(termine, str) or not termine.strip():
                raise ErroreRitocco(f"{dove}: per il glossario serve «termine»")
            vecchio = testo_it_en(r["vecchio"], dove + " vecchio", True)
            nuovo = testo_it_en(r["valore"], dove + " valore", True)
            if vecchio is None and nuovo is None:
                raise ErroreRitocco(f"{dove}: vecchio e valore entrambi nulli")
            gl = d.get("glossario") or []
            trovate = [v for v in gl if v["termine"] == termine]
            if len(trovate) > 1:
                raise ErroreRitocco(f"{dove}: termine ripetuto nel glossario della domanda")
            attuale = {"it": trovate[0]["it"], "en": trovate[0]["en"]} if trovate else None
            if attuale == nuovo:
                esito.append(f"già presente: {did} glossario «{termine}»")
                continue
            if attuale != vecchio:
                raise ErroreRitocco(f"{dove}: il JSON non contiene né il vecchio né il nuovo (attuale: {attuale})")
            if nuovo is None:
                d["glossario"] = [v for v in gl if v["termine"] != termine]
            elif trovate:
                trovate[0]["it"], trovate[0]["en"] = nuovo["it"], nuovo["en"]
            else:
                d["glossario"] = gl + [{"termine": termine, "it": nuovo["it"], "en": nuovo["en"]}]
            esito.append(f"applicato: {did} glossario «{termine}» ({'tolta' if nuovo is None else 'nuova' if vecchio is None else 'definizione'})")
            continue
        if r.get("termine") is not None:
            raise ErroreRitocco(f"{dove}: «termine» vale solo per il glossario")
        if schema == "segmento_aiuto":
            for k in ("vecchio", "valore"):
                if not isinstance(r[k], str) or not r[k].strip():
                    raise ErroreRitocco(f"{dove}: {k} deve essere l'id di un passo (stringa non vuota)")
            if d["segmento_aiuto"] == r["valore"]:
                esito.append(f"già presente: {did} segmento_aiuto")
            elif d["segmento_aiuto"] == r["vecchio"]:
                d["segmento_aiuto"] = r["valore"]
                esito.append(f"applicato: {did} segmento_aiuto")
            else:
                raise ErroreRitocco(f"{dove}: il JSON non contiene né il vecchio né il nuovo (attuale: {d['segmento_aiuto']!r})")
            continue
        vecchio = testo_it_en(r["vecchio"], dove + " vecchio", False)
        nuovo = testo_it_en(r["valore"], dove + " valore", False)
        livello = d[campo.split(".")[0]]
        if op is not None:
            opz = [o for o in livello["opzioni"] if o["id"] == op]
            if len(opz) != 1:
                raise ErroreRitocco(f"{dove}: opzione {op!r} inesistente")
            padre, k = opz[0], campo.split(".")[3]
        else:
            padre, k = livello, campo.split(".")[1]
        if k not in padre:
            raise ErroreRitocco(f"{dove}: il campo non esiste nella domanda")
        attuale = padre[k]
        if attuale == nuovo:
            esito.append(f"già presente: {did} {campo}")
        elif attuale == vecchio:
            padre[k] = dict(nuovo)
            esito.append(f"applicato: {did} {campo}")
        else:
            raise ErroreRitocco(f"{dove}: il JSON non contiene né il vecchio né il nuovo (attuale: {attuale})")
        if r["nel_documento"]:
            per_documento.append({"domanda": did, "campo": campo, "schema": schema, "opzione": op,
                                  "vecchio": vecchio["it"], "nuovo": nuovo["it"], "dove": dove})
    return esito, per_documento


def blocchi_domande(righe: list[str]) -> dict[str, tuple[int, int]]:
    """id della domanda -> (prima riga, riga dopo l'ultima) del suo blocco nel documento («  - **<id>** [L1] …» fino
    alla domanda successiva o alla fine della sezione, come la delimita estrai_corso.sezione). Usata anche da
    strumenti/allinea_documento_benchmark.py."""
    blocchi: dict[str, tuple[int, int]] = {}
    inizio = None
    corrente = None
    for i, r in enumerate(righe + ["#"]):
        m = RE_INIZIO_DOMANDA.match(r)
        if m or r.startswith("#") or r.startswith("- **") or r.strip() == "---":
            if corrente is not None:
                blocchi[corrente] = (inizio, i)
                corrente = None
            if m:
                if m.group(1) in blocchi:
                    raise ErroreRitocco(f"documento: domanda {m.group(1)} presente due volte")
                corrente, inizio = m.group(1), i
    return blocchi


def applica_al_documento(righe: list[str], sostituzioni: list[dict]) -> tuple[list[str], list[str]]:
    """Restituisce (righe nuove, esito). Raccoglie TUTTI gli errori prima di fermarsi."""
    blocchi = blocchi_domande(righe)
    nuove = list(righe)
    errori: list[str] = []
    esito: list[str] = []
    for s in sostituzioni:
        if s["domanda"] not in blocchi:
            errori.append(f"{s['dove']}: domanda assente dal documento")
            continue
        a, b = blocchi[s["domanda"]]
        prefisso = PREFISSI_DOCUMENTO[s["schema"]](s["domanda"], s["opzione"])
        re_vecchio = re.compile(f"^({prefisso})" + re.escape(s["vecchio"]) + "$")
        re_nuovo = re.compile(f"^({prefisso})" + re.escape(s["nuovo"]) + "$")
        con_vecchio = [i for i in range(a, b) if re_vecchio.match(nuove[i])]
        con_nuovo = [i for i in range(a, b) if re_nuovo.match(nuove[i])]
        if len(con_vecchio) == 1:
            i = con_vecchio[0]
            nuove[i] = re_vecchio.match(nuove[i]).group(1) + s["nuovo"]
            esito.append(f"documento, sostituito: {s['domanda']} {s['campo']}")
        elif not con_vecchio and len(con_nuovo) == 1:
            esito.append(f"documento, già presente: {s['domanda']} {s['campo']}")
        else:
            errori.append(f"{s['dove']}: nel documento il testo vecchio compare {len(con_vecchio)} volte "
                          f"(e il nuovo {len(con_nuovo)}) nel blocco della domanda: atteso una e una sola volta")
    if errori:
        raise ErroreRitocco("documento non modificato:\n  " + "\n  ".join(errori))
    return nuove, esito


def elenco_da_riportare(sostituzioni: list[dict], file_ritocchi: Path) -> str:
    righe = ["# Testi italiani da riportare in CORSO_BENCHMARK_STRUTTURA.md (domande benchmark)", "",
             f"Generato da strumenti/applica_ritocchi_benchmark.py con `{file_ritocchi.name}`. Già scritti in",
             "dati/corso_v1.json (IT+EN). Finché il documento non li contiene, `estrai_corso.py` si ferma sulle domande",
             "con il testo della domanda cambiato (impronta). Il modo più semplice di riportarli: rilanciare lo strumento",
             "con `--documento <percorso del documento>` (sostituzioni esatte, copia di sicurezza accanto al file).", "",
             f"Sostituzioni: {len(sostituzioni)}", ""]
    for n, s in enumerate(sostituzioni, 1):
        righe += [f"{n}. {s['domanda']} — {s['campo']}", f"   - vecchio: «{s['vecchio']}»", f"   - nuovo: «{s['nuovo']}»", ""]
    return "\n".join(righe)


def esegui(repo: Path, file_ritocchi: Path, documento: Path | None, da_riportare: Path | None, prova: bool,
           adesso: dt.datetime | None = None) -> list[str]:
    if (documento is None) == (da_riportare is None):
        raise ErroreRitocco("indicare esattamente uno fra --documento e --da-riportare")
    ritocchi = leggi(file_ritocchi)
    if not isinstance(ritocchi, list) or not ritocchi:
        raise ErroreRitocco(f"{file_ritocchi}: atteso un elenco non vuoto di ritocchi")
    corso = leggi(repo / FILE_CORSO)
    prima = {d["id"]: _impronta(d) for m in corso["moduli"] for p in m["pillole"] for d in p["domande"] if d["origine"] == "benchmark"}
    corretti_prima = {d["id"]: [(liv, [(o["id"], o["corretta"]) for o in d[liv]["opzioni"]]) for liv in ("livello1", "livello2")]
                      for m in corso["moduli"] for p in m["pillole"] for d in p["domande"] if d["origine"] == "benchmark"}
    esito, sostituzioni = applica_al_corso(corso, ritocchi)
    for m in corso["moduli"]:
        for p in m["pillole"]:
            for d in p["domande"]:
                if d["origine"] != "benchmark":
                    continue
                if [(liv, [(o["id"], o["corretta"]) for o in d[liv]["opzioni"]]) for liv in ("livello1", "livello2")] != corretti_prima[d["id"]]:
                    raise ErroreRitocco(f"{d['id']}: opzioni o lettere corrette cambiate (non ammesso)")
                cambiati = {i for i, (x, y) in enumerate(zip(prima[d["id"]], _impronta(d))) if x != y}
                attesi = {0} if any(s["domanda"] == d["id"] and s["schema"] == "livello1.domanda" for s in sostituzioni) else set()
                attesi |= {3} if any(s["domanda"] == d["id"] and s["schema"] == "livello2.domanda" for s in sostituzioni) else set()
                if not cambiati <= attesi:
                    raise ErroreRitocco(f"{d['id']}: impronta cambiata senza la sostituzione corrispondente nel documento")
    sys.path.insert(0, str(repo))
    from corso.modello import Corso  # noqa: E402  (validazione con il modello vero del corso)
    Corso.model_validate(corso)
    righe_doc = None
    if documento is not None:
        testo = documento.read_text(encoding="utf-8")
        righe_doc, esito_doc = applica_al_documento(testo.splitlines(), sostituzioni)
        esito += esito_doc
        titolo = [i for i, r in enumerate(righe_doc) if RE_TITOLO.match(r)]
        if len(titolo) != 1:
            raise ErroreRitocco("documento: titolo «# CORSO BENCHMARK…» non trovato una e una sola volta")
    if prova:
        return esito
    adesso = adesso or dt.datetime.now()
    scrivi_json(repo / FILE_CORSO, corso)
    if documento is not None:
        copia = documento.with_name(f"{documento.stem}.{adesso:%Y%m%d-%H%M%S}.bak{documento.suffix}")
        shutil.copy2(documento, copia)
        cambiate = sum(1 for e in esito if e.startswith("documento, sostituito"))
        if cambiate:
            nota = (f"> Registro {adesso:%d/%m/%Y}: {cambiate} testi di domande benchmark sostituiti con "
                    f"applica_ritocchi_benchmark.py ({file_ritocchi.name}); copia di prima: {copia.name}.")
            righe_doc.insert(titolo[0] + 1, "")
            righe_doc.insert(titolo[0] + 2, nota)
        documento.write_text("\n".join(righe_doc) + ("\n" if testo.endswith("\n") else ""), encoding="utf-8")
        esito.append(f"copia di sicurezza: {copia}")
    else:
        da_riportare.parent.mkdir(parents=True, exist_ok=True)
        da_riportare.write_text(elenco_da_riportare(sostituzioni, file_ritocchi), encoding="utf-8")
        esito.append(f"elenco da riportare: {da_riportare}")
    return esito


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", type=Path, default=Path(__file__).resolve().parent.parent)
    ap.add_argument("--documento", type=Path, help="documento benchmark da allineare (sostituzioni esatte)")
    ap.add_argument("--da-riportare", type=Path, help="file .md in cui scrivere l'elenco «vecchio → nuovo»")
    ap.add_argument("--prova", action="store_true", help="controlla soltanto, non scrive nulla")
    ap.add_argument("ritocchi", type=Path)
    a = ap.parse_args(argv)
    try:
        esito = esegui(a.repo, a.ritocchi, a.documento, a.da_riportare, a.prova)
    except (ErroreRitocco, OSError, json.JSONDecodeError) as e:
        print(f"ERRORE: {e}", file=sys.stderr)
        return 1
    for riga in esito:
        print(riga)
    print(f"voci: {sum(1 for e in esito if e.startswith(('applicato', 'già presente:')))}; "
          + ("PROVA: nessun file scritto" if a.prova else "OK"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
