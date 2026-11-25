#!/usr/bin/env python3
"""Allinea il documento benchmark (CORSO_BENCHMARK_STRUTTURA.md, sul PC di France) a dati/corso_v1.json in UN passaggio:
progetti delle animazioni e obiettivi delle pillole, testi delle domande benchmark, opzioni e «perche'» del livello 2.

Uso (dalla radice del progetto; per France c'e' strumenti/allinea_benchmark.ps1 che fa tutto in ordine):
    python strumenti/allinea_documento_benchmark.py --documento <file .md> --ritocchi strumenti/ritocchi_v5/ritocchi_documento_v5.json --prova
    python strumenti/allinea_documento_benchmark.py --documento <file .md> --ritocchi strumenti/ritocchi_v5/ritocchi_documento_v5.json
    python strumenti/allinea_documento_benchmark.py --documento <file .md> --verifica [--ritocchi <file>] [--uscita <file .json>]

File dei ritocchi: lo prepara strumenti/prepara_ritocchi_documento.py confrontando campo per campo il corso al commit base
con quello di oggi: {"base", "conteggi", "opzioni_nel_documento", "voci": [{"id", "campo", "vecchi": [...], "nuovo"}]}.

Come trova e sostituisce (stesse regole con cui strumenti/estrai_corso.py legge il documento):
  * pillola «animazione.progetto»: nel blocco «#### <id> …» la sezione «- **Animazione: "…".**» fino al punto
    «- **» successivo (o «#», «---»); il testo e' quello che ne ricava l'estrattore (righe non vuote, spazi ai lati
    e enfasi tolti, marcature «[corretto — …]» tolte). Si sostituiscono le righe della sezione: una riga gia'
    presente con lo stesso testo resta com'era (grafica compresa), le altre si scrivono rientrate di due spazi;
  * pillola «obiettivo»: la riga «- **Obiettivo:** …»;
  * domanda (livello1.domanda, livello2.domanda, opzioni, livello2.perche): nel blocco della domanda (come
    applica_ritocchi_benchmark.blocchi_domande) la riga del campo, nel formato delle espressioni dell'estrattore;
    il «perche'» assente si aggiunge alla riga «**Corretta: x**» solo se la storia dice che li' mancava (vecchi: null).
Regole: il campo deve stare UNA e una sola volta nel suo blocco; il testo attuale (ripulito come fa l'estrattore)
deve essere uno dei «vecchi» (→ sostituito) o gia' il «nuovo» (→ già presente), altrimenti errore. Ogni «nuovo»
deve essere uguale al testo italiano di oggi in dati/corso_v1.json. Tutti gli errori si elencano insieme e non si
scrive nulla. Prima di scrivere: il documento allineato deve essere letto dall'estrattore e dare per ogni voce il
testo nuovo; poi copia di sicurezza accanto al documento (<nome>.<AAAAMMGG-HHMMSS>.bak.md) e una riga di registro
sotto il titolo. A capo (CRLF/LF) e BOM del file restano quelli di prima.

--verifica: estrae il documento come estrai_corso.py (senza scrivere dati/), conserva le domande del JSON
(conserva_domande) e confronta con dati/corso_v1.json e dati/knowledge_graph.json: deve essere identico.
Con --ritocchi controlla anche che ogni voce sia nel documento. Conta a parte (informazione, non errore) i testi
di opzioni e «perche'» del documento ancora diversi dal JSON: l'estrattore non li confronta.

Uscita 0 = verde, 1 = rosso. Ultima riga per le macchine:
    ESITO: OK prova=si|no sostituzioni=N gia_presenti=M        (allineamento)
    ESITO: OK verifica=identico voci_presenti=N altri_testi_diversi=K
    ESITO: ERRORE errori=N
"""
from __future__ import annotations

import argparse
import codecs
import copy
import datetime as dt
import json
import re
import sys
import tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from strumenti import applica_ritocchi_benchmark as arb  # noqa: E402
from strumenti import estrai_corso as ec  # noqa: E402

FILE_CORSO = Path("dati") / "corso_v1.json"
FILE_KG = Path("dati") / "knowledge_graph.json"
RE_ID_PILLOLA = re.compile(r"P\d+\.\d+")
CAMPI_PILLOLA = ("animazione.progetto", "obiettivo")
CAMPI_DOMANDA = ("livello1.domanda", "livello2.domanda", "livello1.opzioni.*.testo", "livello2.opzioni.*.testo", "livello2.perche")
PREFISSO_ANIMAZIONE = "- **Animazione:"
PREFISSO_OBIETTIVO = "- **Obiettivo:**"
RIENTRO_PROGETTO = "  "  # rientro delle righe nuove del progetto: dentro la sezione, mai «- **» o «#» a inizio riga
MOSTRA_MAX = 20  # differenze elencate per esteso nella verifica (le altre si contano)


class ErroreAllineamento(Exception):
    def __init__(self, errori: list[str]):
        super().__init__("\n  ".join(errori))
        self.errori = errori


def leggi(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


# ---------------------------------------------------------------- file dei ritocchi

def leggi_ritocchi(f: Path) -> dict:
    dati = leggi(f)
    if not isinstance(dati, dict) or not isinstance(dati.get("voci"), list) or not dati["voci"] or not isinstance(dati.get("base"), str):
        raise ErroreAllineamento([f"{f}: atteso un oggetto con «base» e un elenco non vuoto «voci»"])
    errori, visti = [], set()
    for n, v in enumerate(dati["voci"]):
        dove = f"{f.name} voce {n}"
        if not isinstance(v, dict) or set(v) != {"id", "campo", "vecchi", "nuovo"}:
            errori.append(f"{dove}: chiavi attese id, campo, vecchi, nuovo")
            continue
        dove = f"{dove} ({v['id']} {v['campo']})"
        sch, _ = arb.schema_campo(v["campo"]) if isinstance(v["campo"], str) else (None, None)
        if RE_ID_PILLOLA.fullmatch(str(v["id"])):
            if sch not in CAMPI_PILLOLA:
                errori.append(f"{dove}: campo di pillola non ammesso (ammessi {CAMPI_PILLOLA})")
        elif arb.RE_ID_BENCHMARK.fullmatch(str(v["id"])):
            if sch not in CAMPI_DOMANDA:
                errori.append(f"{dove}: campo di domanda non ammesso (ammessi {CAMPI_DOMANDA})")
        else:
            errori.append(f"{dove}: id ne' di pillola (P<m>.<n>) ne' di domanda benchmark (D<m>.<n>-<lettera>)")
        if not isinstance(v["nuovo"], str) or not v["nuovo"].strip():
            errori.append(f"{dove}: «nuovo» deve essere un testo non vuoto")
        if not isinstance(v["vecchi"], list) or not v["vecchi"] or not all(
                isinstance(x, str) or (x is None and v["campo"] == "livello2.perche") for x in v["vecchi"]):
            errori.append(f"{dove}: «vecchi» deve essere un elenco non vuoto di testi (null solo per livello2.perche)")
        if (v["id"], v["campo"]) in visti:
            errori.append(f"{dove}: voce ripetuta")
        visti.add((v["id"], v["campo"]))
    if errori:
        raise ErroreAllineamento(errori)
    return dati


def valore_nel_corso(corso: dict, ident: str, campo: str):
    """Testo italiano del campo in un corso (None se assente)."""
    if RE_ID_PILLOLA.fullmatch(ident):
        p = next((p for m in corso["moduli"] for p in m["pillole"] if p["id"] == ident), None)
        if p is None:
            return None
        return p["animazione"]["progetto"]["it"] if campo == "animazione.progetto" else p["obiettivo"]["it"]
    d = next((d for m in corso["moduli"] for p in m["pillole"] for d in p["domande"] if d["id"] == ident), None)
    if d is None:
        return None
    liv = d[campo.split(".")[0]]
    if campo.endswith(".perche"):
        return (liv.get("perche") or {}).get("it")
    if ".opzioni." in campo:
        o = [o for o in liv["opzioni"] if o["id"] == campo.split(".")[2]]
        return o[0]["testo"]["it"] if len(o) == 1 else None
    return liv["domanda"]["it"]


# ---------------------------------------------------------------- documento

def leggi_documento(p: Path) -> tuple[list[str], dict]:
    grezzo = p.read_bytes()
    bom = grezzo.startswith(codecs.BOM_UTF8)
    testo = grezzo[len(codecs.BOM_UTF8):].decode("utf-8") if bom else grezzo.decode("utf-8")
    forma = {"bom": bom, "a_capo": "\r\n" if b"\r\n" in grezzo else "\n", "finale": testo.endswith(("\n", "\r"))}
    return testo.splitlines(), forma


def scrivi_documento(p: Path, righe: list[str], forma: dict) -> None:
    testo = forma["a_capo"].join(righe) + (forma["a_capo"] if forma["finale"] else "")
    dati = (codecs.BOM_UTF8 if forma["bom"] else b"") + testo.encode("utf-8")
    tmp = p.with_name(p.name + ".tmp")
    tmp.write_bytes(dati)
    tmp.replace(p)


def blocchi_pillole(righe: list[str]) -> tuple[dict[str, tuple[int, int]], list[str]]:
    """id -> (riga del titolo, riga dopo il blocco), con i confini di estrai_corso.blocchi_pillole."""
    blocchi: dict[str, tuple[int, int]] = {}
    errori: list[str] = []
    corrente, inizio = None, 0
    fine_programma = next((i for i, r in enumerate(righe) if r.startswith("## 3.")), len(righe))
    for i in range(fine_programma + 1):
        r = righe[i] if i < fine_programma else "## 3."
        p = ec.RE_PILLOLA.match(r)
        if p or ec.RE_MODULO.match(r) or i == fine_programma:
            if corrente is not None:
                if corrente in blocchi:
                    errori.append(f"documento: pillola {corrente} presente due volte")
                blocchi[corrente] = (inizio, i)
            corrente, inizio = (p.group(1), i) if p else (None, i)
    return blocchi, errori


def fine_sezione(righe: list[str], i: int, fine_blocco: int) -> int:
    """Come estrai_corso.sezione: la sezione finisce al punto «- **» successivo, a un titolo «#» o a «---»."""
    for j in range(i + 1, fine_blocco):
        if righe[j].startswith("- **") or righe[j].startswith("#") or righe[j].strip() == "---":
            return j
    return fine_blocco


def testo_progetto(righe: list[str]) -> str:
    return "\n".join(ec.pulisci(r.strip()) for r in righe if r.strip())


def controlla_rappresentabile(nuovo: str, piu_righe: bool) -> str | None:
    """Il testo deve uscire identico dall'estrattore: niente righe vuote, spazi ai lati, enfasi o marcature."""
    righe = nuovo.split("\n")
    if not piu_righe and len(righe) > 1:
        return "testo su piu' righe in un campo di una riga"
    for r in righe:
        if not r.strip() or r != r.strip() or ec.pulisci(r) != r or r == "---":
            return f"riga non scrivibile tale e quale nel documento (vuota, spazi ai lati, enfasi o «---»): {r!r}"
    return None


def piano_voce(righe: list[str], v: dict, pillole: dict, domande: dict) -> tuple[dict | None, str | None]:
    """Restituisce (operazione, errore). Operazione: {da, a, righe, esito, nota}."""
    ident, campo, vecchi, nuovo = v["id"], v["campo"], v["vecchi"], v["nuovo"]
    dove = f"{ident} {campo}"
    problema = controlla_rappresentabile(nuovo, campo == "animazione.progetto")
    if problema:
        return None, f"{dove}: {problema}"
    if RE_ID_PILLOLA.fullmatch(ident):
        if ident not in pillole:
            return None, f"{dove}: pillola assente dal documento"
        a, b = pillole[ident]
        prefisso = PREFISSO_ANIMAZIONE if campo == "animazione.progetto" else PREFISSO_OBIETTIVO
        trovate = [i for i in range(a, b) if righe[i].startswith(prefisso)]
        if len(trovate) != 1:
            return None, f"{dove}: riga «{prefisso}» trovata {len(trovate)} volte nel blocco della pillola: attesa una e una sola"
        i = trovate[0]
        if campo == "obiettivo":
            grezzo = righe[i][len(prefisso):]
            attuale = ec.pulisci(grezzo)
            nuove = [f"{prefisso} {nuovo}"]
            da, a_ = i, i + 1
        else:
            j = fine_sezione(righe, i, b)
            corpo = righe[i + 1:j]
            attuale = testo_progetto(corpo)
            piene = [k for k, r in enumerate(corpo) if r.strip()]
            da, a_ = i + 1, (i + 1 + piene[-1] + 1) if piene else i + 1
            esistenti = {}
            for r in corpo:
                if r.strip():
                    esistenti.setdefault(ec.pulisci(r.strip()), r)
            nuove = [esistenti.get(L, RIENTRO_PROGETTO + L) for L in nuovo.split("\n")]
            if testo_progetto(nuove) != nuovo or any(r.startswith(("- **", "#")) or r.strip() == "---" for r in nuove):
                return None, f"{dove}: il testo nuovo non si rilegge identico con l'estrattore"
            grezzo = "\n".join(r.strip() for r in corpo if r.strip())
    else:
        if ident not in domande:
            return None, f"{dove}: domanda assente dal documento"
        a, b = domande[ident]
        sch, op = arb.schema_campo(campo)
        if sch == "livello2.perche":
            trovate = [(i, ec.RE_CORR_L2.match(righe[i])) for i in range(a, b) if ec.RE_CORR_L2.match(righe[i])]
            if len(trovate) != 1:
                return None, f"{dove}: riga «**Corretta: …**» del livello 2 trovata {len(trovate)} volte: attesa una e una sola"
            i, m = trovate[0]
            grezzo = m.group(2)
            attuale = ec.pulisci(grezzo) if grezzo is not None else None
            nuove = [f"      - **Corretta: {m.group(1)}** · *Perché:* {nuovo}"]
        else:
            re_riga = re.compile(f"^({arb.PREFISSI_DOCUMENTO[sch](ident, op)})(.+)$")
            trovate = [(i, re_riga.match(righe[i])) for i in range(a, b) if re_riga.match(righe[i])]
            if len(trovate) != 1:
                return None, f"{dove}: riga del campo trovata {len(trovate)} volte nel blocco della domanda: attesa una e una sola"
            i, m = trovate[0]
            grezzo = m.group(2)
            attuale = ec.pulisci(grezzo)
            nuove = [m.group(1) + nuovo]
        da, a_ = i, i + 1
    if attuale == nuovo:
        return {"da": da, "a": a_, "righe": None, "esito": "già presente", "dove": dove}, None
    if attuale in vecchi:
        nota = " (enfasi o marcatura del documento sostituite)" if grezzo is not None and grezzo.strip() != attuale else ""
        if attuale is None:
            nota = " (perché aggiunto: mancava)"
        return {"da": da, "a": a_, "righe": nuove, "esito": "sostituito", "dove": dove, "nota": nota}, None
    return None, (f"{dove}: il documento non contiene ne' un testo vecchio noto ne' il nuovo. "
                  f"Nel documento: {attuale!r}")


def allinea_righe(righe: list[str], ritocchi: dict, corso: dict) -> tuple[list[str], list[str], int, int]:
    errori: list[str] = []
    for v in ritocchi["voci"]:
        oggi = valore_nel_corso(corso, v["id"], v["campo"])
        if oggi != v["nuovo"]:
            errori.append(f"{v['id']} {v['campo']}: «nuovo» diverso dal testo di oggi in {FILE_CORSO} (file dei ritocchi da rigenerare)")
    pillole, err_p = blocchi_pillole(righe)
    errori += err_p
    try:
        domande = arb.blocchi_domande(righe)
    except arb.ErroreRitocco as e:
        domande = {}
        errori.append(str(e))
    if len([r for r in righe if arb.RE_TITOLO.match(r)]) != 1:
        errori.append("documento: titolo «# CORSO BENCHMARK…» non trovato una e una sola volta")
    operazioni: list[dict] = []
    for v in ritocchi["voci"]:
        op, err = piano_voce(righe, v, pillole, domande)
        if err:
            errori.append(err)
        else:
            operazioni.append(op)
    if errori:
        raise ErroreAllineamento(errori)
    nuove = list(righe)
    esito: list[str] = []
    limite = len(righe) + 1
    for op in sorted(operazioni, key=lambda o: o["da"], reverse=True):
        if op["righe"] is not None:
            if op["a"] > limite:
                raise ErroreAllineamento([f"{op['dove']}: si sovrappone a un'altra sostituzione"])
            nuove[op["da"]:op["a"]] = op["righe"]
            limite = op["da"]
    for op in sorted(operazioni, key=lambda o: o["da"]):
        esito.append(f"{op['esito']}: {op['dove']}{op.get('nota', '')}")
    n_sost = sum(1 for o in operazioni if o["esito"] == "sostituito")
    return nuove, esito, n_sost, len(operazioni) - n_sost


def estrai_da_righe(righe: list[str], nome: str) -> tuple[dict, dict]:
    """Estrazione vera (estrai_corso.estrai) su una copia temporanea con lo stesso nome del documento."""
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / nome
        p.write_text("\n".join(righe) + "\n", encoding="utf-8")
        return estrai_sicuro(p)


def estrai_sicuro(p: Path) -> tuple[dict, dict]:
    try:
        return ec.estrai(p)
    except Exception as e:  # noqa: BLE001 - qualsiasi guasto dell'estrattore diventa un errore dichiarato, mai ignorato
        raise ErroreAllineamento([f"l'estrattore non legge il documento: {type(e).__name__}: {e}"]) from e


def esegui(repo: Path, file_ritocchi: Path, documento: Path, prova: bool, adesso: dt.datetime | None = None) -> tuple[list[str], int, int]:
    ritocchi = leggi_ritocchi(file_ritocchi)
    corso = leggi(repo / FILE_CORSO)
    righe, forma = leggi_documento(documento)
    nuove, esito, n_sost, n_gia = allinea_righe(righe, ritocchi, corso)
    estratto, _ = estrai_da_righe(nuove, documento.name)
    non_letti = [f"{v['id']} {v['campo']}: dopo l'allineamento l'estrattore legge un testo diverso dal nuovo"
                 for v in ritocchi["voci"] if valore_nel_corso(estratto, v["id"], v["campo"]) != v["nuovo"]]
    if non_letti:
        raise ErroreAllineamento(non_letti)
    if prova or n_sost == 0:
        return esito, n_sost, n_gia
    adesso = adesso or dt.datetime.now()
    copia = documento.with_name(f"{documento.stem}.{adesso:%Y%m%d-%H%M%S}.bak{documento.suffix}")
    copia.write_bytes(documento.read_bytes())
    titolo = next(i for i, r in enumerate(nuove) if arb.RE_TITOLO.match(r))
    nuove[titolo + 1:titolo + 1] = ["", f"> Registro {adesso:%d/%m/%Y}: {n_sost} testi allineati a dati/corso_v1.json (base "
                                        f"{ritocchi['base']}) con allinea_documento_benchmark.py ({file_ritocchi.name}); copia di prima: {copia.name}."]
    scrivi_documento(documento, nuove, forma)
    esito.append(f"copia di sicurezza: {copia}")
    esito.append(f"documento scritto: {documento}")
    return esito, n_sost, n_gia


# ---------------------------------------------------------------- verifica

def differenze(a, b, percorso: str = "") -> list[str]:
    if type(a) is not type(b):
        return [percorso or "<radice>"]
    if isinstance(a, dict):
        out = []
        for k in sorted(set(a) | set(b), key=str):
            if k not in a or k not in b:
                out.append(f"{percorso}.{k}")
            else:
                out += differenze(a[k], b[k], f"{percorso}.{k}")
        return out
    if isinstance(a, list):
        if len(a) != len(b):
            return [f"{percorso} (lunghezza {len(a)} / {len(b)})"]
        out = []
        for n, (x, y) in enumerate(zip(a, b)):
            ident = x.get("id") if isinstance(x, dict) else None
            out += differenze(x, y, f"{percorso}[{ident or n}]")
        return out
    return [] if a == b else [percorso]


def testi_domande_diversi(estratto: dict, disco: dict) -> list[str]:
    """Testi del documento (opzioni presenti, perche' presente) diversi dal JSON: l'estrattore non li confronta."""
    json_d = {d["id"]: d for m in disco["moduli"] for p in m["pillole"] for d in p["domande"]}
    out = []
    for m in estratto["moduli"]:
        for p in m["pillole"]:
            for d in p["domande"]:
                j = json_d.get(d["id"])
                if j is None:
                    continue
                for liv in ("livello1", "livello2"):
                    opz = {o["id"]: o for o in j[liv]["opzioni"]}
                    for o in d[liv]["opzioni"]:
                        if o["id"] not in opz or o["testo"]["it"] != opz[o["id"]]["testo"]["it"] or o["corretta"] != opz[o["id"]]["corretta"]:
                            out.append(f"{d['id']} {liv}.opzioni.{o['id']}")
                if d["livello2"]["perche"] is not None and d["livello2"]["perche"]["it"] != (j["livello2"].get("perche") or {}).get("it"):
                    out.append(f"{d['id']} livello2.perche")
    return out


def verifica(repo: Path, documento: Path, file_ritocchi: Path | None, uscita: Path | None) -> tuple[list[str], int, int]:
    estratto, kg = estrai_sicuro(documento)
    disco = leggi(repo / FILE_CORSO)
    kg_disco = leggi(repo / FILE_KG)
    errori: list[str] = []
    try:
        unito = ec.conserva_domande(copy.deepcopy(estratto), copy.deepcopy(disco))
    except ec.ErroreEstrazione as e:
        unito = None
        errori.append(str(e))
    if unito is not None:
        diff = differenze(unito, disco)
        errori += [f"corso diverso da {FILE_CORSO}: {x}" for x in diff[:MOSTRA_MAX]]
        if len(diff) > MOSTRA_MAX:
            errori.append(f"... e altre {len(diff) - MOSTRA_MAX} differenze nel corso")
        if uscita is not None:
            uscita.parent.mkdir(parents=True, exist_ok=True)
            uscita.write_text(json.dumps(unito, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    diff_kg = differenze(kg, kg_disco)
    errori += [f"knowledge graph diverso da {FILE_KG}: {x}" for x in diff_kg[:MOSTRA_MAX]]
    n_voci = 0
    if file_ritocchi is not None:
        ritocchi = leggi_ritocchi(file_ritocchi)
        mancanti = [f"{v['id']} {v['campo']}: il documento non ha ancora il testo nuovo"
                    for v in ritocchi["voci"] if valore_nel_corso(estratto, v["id"], v["campo"]) != v["nuovo"]]
        errori += mancanti
        n_voci = len(ritocchi["voci"]) - len(mancanti)
    if errori:
        raise ErroreAllineamento(errori)
    altri = testi_domande_diversi(estratto, disco)
    righe = [f"estrazione di controllo: corso e knowledge graph identici a {FILE_CORSO} e {FILE_KG}"]
    if uscita is not None:
        righe.append(f"corso estratto (con le domande del JSON) scritto in {uscita}")
    if altri:
        righe.append(f"informazione: {len(altri)} testi di opzioni o «perché» nel documento diversi dal JSON "
                     f"(l'estrattore non li confronta; riscritti solo nel JSON prima del commit base), es. {', '.join(altri[:5])}")
    return righe, n_voci, len(altri)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", type=Path, default=RADICE)
    ap.add_argument("--documento", type=Path, required=True)
    ap.add_argument("--ritocchi", type=Path, help="file dei ritocchi del documento (obbligatorio per allineare)")
    ap.add_argument("--prova", action="store_true", help="controlla e conta, non scrive nulla")
    ap.add_argument("--verifica", action="store_true", help="estrazione di controllo, confronto con dati/")
    ap.add_argument("--uscita", type=Path, help="con --verifica: dove scrivere il corso estratto")
    a = ap.parse_args(argv)
    try:
        if a.verifica:
            if a.prova:
                raise ErroreAllineamento(["--verifica e --prova non vanno insieme"])
            righe, n_voci, n_altri = verifica(a.repo, a.documento, a.ritocchi, a.uscita)
            fine = f"ESITO: OK verifica=identico voci_presenti={n_voci} altri_testi_diversi={n_altri}"
        else:
            if a.ritocchi is None or a.uscita is not None:
                raise ErroreAllineamento(["per allineare servono --documento e --ritocchi (--uscita vale solo con --verifica)"])
            righe, n_sost, n_gia = esegui(a.repo, a.ritocchi, a.documento, a.prova)
            if not a.prova and n_sost == 0:
                righe.append("niente da sostituire: documento non toccato")
            fine = f"ESITO: OK prova={'si' if a.prova else 'no'} sostituzioni={n_sost} gia_presenti={n_gia}"
    except ErroreAllineamento as e:
        print("ERRORE: nessun file scritto. Casi:", file=sys.stderr)
        for x in e.errori:
            print(f"  - {x}", file=sys.stderr)
        print(f"ESITO: ERRORE errori={len(e.errori)}")
        return 1
    except (OSError, ValueError) as e:
        print(f"ERRORE: {type(e).__name__}: {e}", file=sys.stderr)
        print("ESITO: ERRORE errori=1")
        return 1
    for r in righe:
        print(r)
    print(fine)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
