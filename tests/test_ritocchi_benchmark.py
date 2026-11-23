"""strumenti/applica_ritocchi_benchmark.py (V4 DOMANDE-CHIUSURA, 23/11/2026): ritocchi alle domande benchmark scritti nel
JSON e, con --documento, nel documento benchmark. Il documento vero sta solo sul PC di France: qui se ne costruisce una
copia finta con i testi attuali del JSON, nello stesso formato che legge estrai_corso.py, e si controlla che dopo la
sostituzione l'estrattore trovi nel documento la stessa impronta del JSON ritoccato."""
from __future__ import annotations

import datetime as dt
import json
import re
import shutil
from pathlib import Path

import pytest

from strumenti import applica_ritocchi_benchmark as arb
from strumenti import estrai_corso as ec

RADICE = Path(__file__).resolve().parent.parent
ADESSO = dt.datetime(2026, 11, 23, 10, 30, 0)


def domande_benchmark(corso: dict) -> dict:
    return {d["id"]: d for m in corso["moduli"] for p in m["pillole"] for d in p["domande"] if d["origine"] == "benchmark"}


def documento_finto(corso: dict) -> str:
    """Le domande benchmark nel formato del documento (righe lette da estrai_corso.estrai_domande)."""
    righe = ['# CORSO BENCHMARK: "Copia finta per la prova"', ""]
    for m in corso["moduli"]:
        for p in m["pillole"]:
            dd = [d for d in p["domande"] if d["origine"] == "benchmark"]
            if not dd:
                continue
            righe += [f"#### {p['id']} Pillola", "- **Verifica:**"]
            for d in dd:
                l1, l2 = d["livello1"], d["livello2"]
                righe.append(f"  - **{d['id']}** [L1] {l1['domanda']['it']}")
                righe += [f"    - {o['id']}) {o['testo']['it']}" for o in l1["opzioni"]]
                righe.append(f"    - **Corretta: {next(o['id'] for o in l1['opzioni'] if o['corretta'])}**")
                righe.append(f"    - [L2 · {l2['tipo']}] {l2['domanda']['it']}")
                righe += [f"      - {o['id']}) {o['testo']['it']}" for o in l2["opzioni"]]
                righe.append(f"      - **Corretta: {next(o['id'] for o in l2['opzioni'] if o['corretta'])}** · *Perché:* {l2['perche']['it']}")
            righe.append("")
    return "\n".join(righe) + "\n"


def impronte_dal_documento(testo: str, corso: dict) -> dict:
    righe = testo.splitlines()
    inizi = [i for i, r in enumerate(righe) if ec.RE_PILLOLA.match(r)]
    risultato = {}
    for a, b in zip(inizi, inizi[1:] + [len(righe)]):
        pid = ec.RE_PILLOLA.match(righe[a]).group(1)
        for d in ec.estrai_domande(pid, righe[a:b], ["C01"]):
            risultato[d["id"]] = ec._impronta(d)
    return risultato


@pytest.fixture
def repo(tmp_path):
    (tmp_path / "dati").mkdir()
    shutil.copy(RADICE / "dati" / "corso_v1.json", tmp_path / "dati" / "corso_v1.json")
    (tmp_path / "corso").symlink_to(RADICE / "corso", target_is_directory=True)
    return tmp_path


def ritocchi_di_prova(corso: dict) -> list:
    """Una domanda di livello 2, un'opzione originale, un perche', una voce di glossario e l'aiuto di una domanda."""
    q = domande_benchmark(corso)
    d = q["D1.1-a"]
    opz = next(o for o in d["livello2"]["opzioni"] if o["id"] == "a")
    con_glossario = next(x for x in q.values() if x.get("glossario"))
    voce = con_glossario["glossario"][0]
    return [
        {"domanda": "D1.1-a", "campo": "livello2.domanda", "vecchio": d["livello2"]["domanda"],
         "valore": {"it": "Domanda nuova di prova?", "en": "New test question?"}, "nel_documento": True},
        {"domanda": "D1.1-a", "campo": "livello2.opzioni.a.testo", "vecchio": opz["testo"],
         "valore": {"it": "Opzione nuova di prova", "en": "New test option"}, "nel_documento": True},
        {"domanda": "D1.1-a", "campo": "livello2.perche", "vecchio": d["livello2"]["perche"],
         "valore": {"it": "Perché nuovo di prova.", "en": "New test reason."}, "nel_documento": True},
        {"domanda": con_glossario["id"], "campo": "glossario", "termine": voce["termine"],
         "vecchio": {"it": voce["it"], "en": voce["en"]}, "valore": None, "nel_documento": False},
        {"domanda": "D1.1-a", "campo": "segmento_aiuto", "vecchio": d["segmento_aiuto"], "valore": d["segmento_aiuto"] + "-x",
         "nel_documento": False},
    ]


def scrivi_ritocchi(tmp_path: Path, voci: list) -> Path:
    f = tmp_path / "ritocchi.json"
    f.write_text(json.dumps(voci, ensure_ascii=False), encoding="utf-8")
    return f


def test_documento_finto_allineato_e_impronta_uguale_all_estrattore(repo, tmp_path):
    corso = json.loads((repo / "dati" / "corso_v1.json").read_text(encoding="utf-8"))
    doc = tmp_path / "CORSO_BENCHMARK_STRUTTURA.md"
    doc.write_text(documento_finto(corso), encoding="utf-8")
    assert impronte_dal_documento(doc.read_text(encoding="utf-8"), corso) == {i: ec._impronta(d) for i, d in domande_benchmark(corso).items()}
    voci = ritocchi_di_prova(corso)
    f = scrivi_ritocchi(tmp_path, voci)
    prima_doc = doc.read_text(encoding="utf-8")
    esito = arb.esegui(repo, f, doc, None, prova=True, adesso=ADESSO)
    assert doc.read_text(encoding="utf-8") == prima_doc, "--prova non deve scrivere"
    assert sum(e.startswith("documento, sostituito") for e in esito) == 3
    esito = arb.esegui(repo, f, doc, None, prova=False, adesso=ADESSO)
    nuovo_corso = json.loads((repo / "dati" / "corso_v1.json").read_text(encoding="utf-8"))
    nuovo_doc = doc.read_text(encoding="utf-8")
    q = domande_benchmark(nuovo_corso)
    assert q["D1.1-a"]["livello2"]["domanda"]["en"] == "New test question?"
    assert q["D1.1-a"]["segmento_aiuto"] == voci[4]["valore"]
    assert all(v["termine"] != voci[3]["termine"] for v in q[voci[3]["domanda"]].get("glossario") or [])
    assert "    - [L2 · " in nuovo_doc and "] Domanda nuova di prova?" in nuovo_doc
    assert "      - a) Opzione nuova di prova" in nuovo_doc and "*Perché:* Perché nuovo di prova." in nuovo_doc
    # l'estrattore legge dal documento ritoccato la stessa impronta del JSON ritoccato, per tutte le 120 domande
    assert impronte_dal_documento(nuovo_doc, nuovo_corso) == {i: ec._impronta(d) for i, d in q.items()}
    copia = tmp_path / "CORSO_BENCHMARK_STRUTTURA.20261123-103000.bak.md"
    assert copia.read_text(encoding="utf-8") == prima_doc
    assert nuovo_doc.splitlines()[2].startswith("> Registro 23/11/2026: 3 testi")
    # seconda volta: tutto «gia' presente», documento invariato (nessuna seconda riga di registro)
    esito = arb.esegui(repo, f, doc, None, prova=False, adesso=ADESSO + dt.timedelta(seconds=1))
    assert all("sostituito" not in e for e in esito) and doc.read_text(encoding="utf-8") == nuovo_doc


def test_vecchio_assente_dal_documento_nessun_file_scritto(repo, tmp_path):
    corso = json.loads((repo / "dati" / "corso_v1.json").read_text(encoding="utf-8"))
    doc = tmp_path / "doc.md"
    doc.write_text(documento_finto(corso), encoding="utf-8")
    voci = ritocchi_di_prova(corso)
    testo = doc.read_text(encoding="utf-8")
    vecchia_l2 = voci[0]["vecchio"]["it"]
    doc.write_text(testo.replace("] " + vecchia_l2, "] testo cambiato a mano"), encoding="utf-8")
    prima_json = (repo / "dati" / "corso_v1.json").read_text(encoding="utf-8")
    prima_doc = doc.read_text(encoding="utf-8")
    with pytest.raises(arb.ErroreRitocco, match="compare 0 volte"):
        arb.esegui(repo, scrivi_ritocchi(tmp_path, voci), doc, None, prova=False, adesso=ADESSO)
    assert (repo / "dati" / "corso_v1.json").read_text(encoding="utf-8") == prima_json
    assert doc.read_text(encoding="utf-8") == prima_doc
    assert not list(tmp_path.glob("*.bak.md"))


@pytest.mark.parametrize("guasto, messaggio", [
    (lambda v: v[0].update(nel_documento=False), "nel_documento deve essere true"),
    (lambda v: v[3].update(nel_documento=True), "esiste solo nel JSON"),
    (lambda v: v[0].update(vecchio={"it": "altro", "en": "other"}), "né il vecchio né il nuovo"),
    (lambda v: v[0].update(campo="livello2.tipo"), "campo non ammesso"),
    (lambda v: v[0].update(domanda="DA1.1-1"), "non di una domanda benchmark"),
    (lambda v: v[1].update(campo="livello2.opzioni.z.testo"), "inesistente"),
    (lambda v: v.append(dict(v[0])), "voce ripetuta"),
    (lambda v: v[0].update(valore={"it": "solo italiano"}), "due testi non vuoti"),
])
def test_errori_chiari(repo, tmp_path, guasto, messaggio):
    corso = json.loads((repo / "dati" / "corso_v1.json").read_text(encoding="utf-8"))
    voci = ritocchi_di_prova(corso)
    guasto(voci)
    prima = (repo / "dati" / "corso_v1.json").read_text(encoding="utf-8")
    with pytest.raises(arb.ErroreRitocco, match=messaggio):
        arb.esegui(repo, scrivi_ritocchi(tmp_path, voci), None, tmp_path / "x.md", prova=False)
    assert (repo / "dati" / "corso_v1.json").read_text(encoding="utf-8") == prima


def test_senza_documento_scrive_l_elenco_da_riportare_e_main(repo, tmp_path, capsys):
    corso = json.loads((repo / "dati" / "corso_v1.json").read_text(encoding="utf-8"))
    f = scrivi_ritocchi(tmp_path, ritocchi_di_prova(corso))
    md = tmp_path / "da_riportare.md"
    assert arb.main(["--repo", str(repo), "--da-riportare", str(md), str(f)]) == 0
    testo = md.read_text(encoding="utf-8")
    assert "Sostituzioni: 3" in testo and "nuovo: «Domanda nuova di prova?»" in testo
    assert arb.main(["--repo", str(repo), str(f)]) == 1  # ne' --documento ne' --da-riportare
    assert "esattamente uno" in capsys.readouterr().err
