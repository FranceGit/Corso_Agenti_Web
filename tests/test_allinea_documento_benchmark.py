"""strumenti/allinea_documento_benchmark.py (V4 BENCHMARK-AUTO, 23/11/2026): un solo passaggio porta nel documento benchmark
TUTTI i testi cambiati dal commit base (progetti delle animazioni, domande, opzioni, «perche'»).

Prova di verita': il documento vero sta solo sul PC di France. Qui se ne ricostruisce uno finto con il «rovescio»
dell'estrattore (strumenti/documento_da_json.py) che riproduce il corso al commit base; si allinea con lo strumento, si
riestrae con estrai_corso e si controlla che il risultato sia IDENTICO a dati/corso_v1.json di oggi."""
from __future__ import annotations

import codecs
import copy
import datetime as dt
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from strumenti import allinea_documento_benchmark as adb
from strumenti import documento_da_json as dj
from strumenti import estrai_corso as ec
from strumenti import prepara_ritocchi_documento as prd

RADICE = Path(__file__).resolve().parent.parent
FILE_RITOCCHI = RADICE / "strumenti" / "ritocchi_v5" / "ritocchi_documento_v5.json"
FILE_RITOCCHI_D = RADICE / "strumenti" / "ritocchi_v4" / "ritocchi_benchmark_D.json"
# BENCHMARK TRENTA (25/11/2026): i file di ritocchi delle domande dal commit base, in ordine di applicazione
FILE_RITOCCHI_TRENTA = RADICE / "strumenti" / "ritocchi_v5" / "ritocchi_benchmark_trenta_v01.json"
# INDIZI-L1 (27/11/2026): poi le opzioni riscritte perche' la forma non suggerisca la risposta
FILE_RITOCCHI_INDIZI = RADICE / "strumenti" / "ritocchi_v5" / "ritocchi_indizi_l1_v01.json"
FILES_D = [FILE_RITOCCHI_D, FILE_RITOCCHI_TRENTA, FILE_RITOCCHI_INDIZI]
VOCI = 1031  # V4: 167; BENCHMARK TRENTA: + opzioni dei due livelli entro il 30% di lunghezza; INDIZI-L1: + 6; CONSOLIDA: + 3 campi fermi
NOME_DOC = "CORSO_BENCHMARK_STRUTTURA.md"  # l'estrattore scrive il nome del file nel campo «fonte»
ADESSO = dt.datetime(2026, 11, 23, 11, 0, 0)


def leggi(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


RITOCCHI = leggi(FILE_RITOCCHI)
CORSO = leggi(RADICE / "dati" / "corso_v1.json")
KG = leggi(RADICE / "dati" / "knowledge_graph.json")
OPZIONI_DOC = {k: set(v) for k, v in RITOCCHI["opzioni_nel_documento"].items()}
# CONSOLIDA (30/11/2026): campi rimasti nel documento a un testo precedente al commit base (perche' di D1.1-a/b/c)
FERMI = {(f["id"], f["campo"]) for f in RITOCCHI.get("campi_fermi", [])}


def imposta(corso: dict, ident: str, campo: str, testo: str | None) -> None:
    """Scrive il testo italiano di un campo (None = «perche'» assente)."""
    if ident.startswith("P"):
        p = next(p for m in corso["moduli"] for p in m["pillole"] if p["id"] == ident)
        (p["animazione"]["progetto"] if campo == "animazione.progetto" else p["obiettivo"])["it"] = testo
        return
    d = next(d for m in corso["moduli"] for p in m["pillole"] for d in p["domande"] if d["id"] == ident)
    liv = d[campo.split(".")[0]]
    if campo.endswith(".perche"):
        liv["perche"] = None if testo is None else {"it": testo, "en": (liv.get("perche") or {}).get("en") or "x"}
    elif ".opzioni." in campo:
        next(o for o in liv["opzioni"] if o["id"] == campo.split(".")[2])["testo"]["it"] = testo
    else:
        liv["domanda"]["it"] = testo


def corso_con(scelta, salta: set = frozenset()) -> dict:
    """Il corso di oggi con, per ogni voce, il testo vecchio scelto da «scelta(vecchi)» (le voci in «salta» restano nuove)."""
    c = copy.deepcopy(CORSO)
    for v in RITOCCHI["voci"]:
        if (v["id"], v["campo"]) not in salta:
            imposta(c, v["id"], v["campo"], scelta(v["vecchi"]))
    return c


def git_ok() -> bool:
    try:
        r = subprocess.run(["git", "-c", "safe.directory=*", "-C", str(RADICE), "cat-file", "-e", RITOCCHI["base"] + "^{commit}"],
                           capture_output=True)
    except OSError:
        return False
    return r.returncode == 0


def campi_dal_documento(corso: dict) -> dict:
    """Tutti i campi che vengono dal documento: pillole (titoli, meta, obiettivo, scaletta, animazione) e domande
    benchmark (testi, tipo, opzioni che il documento contiene con testo e corretta, «perche'» del livello 2)."""
    c = copy.deepcopy(corso)
    for m in c["moduli"]:
        for p in m["pillole"]:
            for d in p["domande"]:
                for liv in ("livello1", "livello2"):
                    d[liv]["opzioni"] = [o for o in d[liv]["opzioni"] if o["id"] in OPZIONI_DOC[liv]]
    return prd.campi_documento(c)


def scrivi_doc(tmp_path: Path, corso: dict, a_capo: str = "\n", bom: bool = False, ritocca=None) -> Path:
    testo = dj.documento(corso, KG, OPZIONI_DOC)
    if ritocca:
        testo = ritocca(testo)
    p = tmp_path / NOME_DOC
    p.write_bytes((codecs.BOM_UTF8 if bom else b"") + testo.replace("\n", a_capo).encode("utf-8"))
    return p


def test_conteggi_del_file_dei_ritocchi():
    c = RITOCCHI["conteggi"]
    assert c["voci"] == len(RITOCCHI["voci"]) == VOCI
    assert (c["animazione.progetto"], c["livello1.opzioni.*.testo"], c["livello2.domanda"], c["livello2.opzioni.*.testo"],
            c["livello2.perche"]) == (37, 524, 32, 434, 4)
    assert c["opzioni_solo_json_escluse"] == {'livello1.opzioni.*.testo': 8, 'livello2.opzioni.*.testo': 89}
    # ogni «nuovo» e' il testo di oggi; ogni vecchi[0] e' diverso dal nuovo
    for v in RITOCCHI["voci"]:
        assert adb.valore_nel_corso(CORSO, v["id"], v["campo"]) == v["nuovo"]
        assert v["vecchi"][0] != v["nuovo"]


@pytest.mark.skipif(not git_ok(), reason="git o il commit base non disponibili: il confronto con la storia non si puo' rifare")
def test_file_dei_ritocchi_completo_e_aggiornato():
    """Rifa' il confronto campo per campo base -> oggi: nessuna differenza scoperta e file versionato aggiornato."""
    dati = prd.prepara(RADICE, RITOCCHI["base"], RITOCCHI["campi_fermi"])
    assert dati == RITOCCHI, "rigenerare con strumenti/prepara_ritocchi_documento.py (MANUTENZIONE.md §2)"
    assert prd.controlla_ritocchi_domande(dati, FILES_D) == []


@pytest.mark.skipif(not git_ok(), reason="git o il commit base non disponibili")
def test_documento_ricostruito_uguale_a_quello_del_commit_base():
    """Il documento «al base» costruito dal JSON di oggi + vecchi[0] e' lo stesso costruito dal JSON del commit base
    (i campi fermi hanno al base gia' il testo nuovo: vecchi[0] e' un testo precedente al base)."""
    vecchio = json.loads(prd.git(RADICE, "show", f"{RITOCCHI['base']}:dati/corso_v1.json"))
    assert dj.documento(corso_con(lambda v: v[0], FERMI), KG, OPZIONI_DOC) == dj.documento(vecchio, KG, OPZIONI_DOC)
    for v in RITOCCHI["voci"]:
        if (v["id"], v["campo"]) in FERMI:
            assert adb.valore_nel_corso(vecchio, v["id"], v["campo"]) == v["nuovo"] and v["nuovo"] not in v["vecchi"]


def test_prova_di_verita_dal_base_a_oggi(tmp_path, capsys):
    doc = scrivi_doc(tmp_path, corso_con(lambda v: v[0]))
    prima = doc.read_bytes()
    # il documento al base e' accettato dall'estrattore ma la verifica e' rossa (domande cambiate)
    assert adb.main(["--documento", str(doc), "--verifica"]) == 1
    assert capsys.readouterr().out.strip().splitlines()[-1].startswith("ESITO: ERRORE errori=")
    # --prova: niente scritto, conta le sostituzioni
    assert adb.main(["--documento", str(doc), "--ritocchi", str(FILE_RITOCCHI), "--prova"]) == 0
    assert capsys.readouterr().out.strip().splitlines()[-1] == f"ESITO: OK prova=si sostituzioni={VOCI} gia_presenti=0"
    assert doc.read_bytes() == prima and not list(tmp_path.glob("*.bak.md"))
    # applicazione
    esito, n_sost, n_gia = adb.esegui(RADICE, FILE_RITOCCHI, doc, prova=False, adesso=ADESSO)
    assert (n_sost, n_gia) == (VOCI, 0)
    copia = tmp_path / "CORSO_BENCHMARK_STRUTTURA.20261123-110000.bak.md"
    assert copia.read_bytes() == prima
    assert doc.read_text(encoding="utf-8").splitlines()[2].startswith(f"> Registro 23/11/2026: {VOCI} testi allineati")
    # riestrazione: IDENTICO a dati/corso_v1.json per tutti i campi che vengono dal documento
    estratto, kg = ec.estrai(doc)
    assert kg == KG
    assert campi_dal_documento(estratto) == campi_dal_documento(CORSO)
    assert ec.conserva_domande(copy.deepcopy(estratto), copy.deepcopy(CORSO)) == CORSO
    assert adb.testi_domande_diversi(estratto, CORSO) == []
    assert adb.main(["--documento", str(doc), "--verifica", "--ritocchi", str(FILE_RITOCCHI), "--uscita", str(tmp_path / "u.json")]) == 0
    assert capsys.readouterr().out.strip().splitlines()[-1] == f"ESITO: OK verifica=identico voci_presenti={VOCI} altri_testi_diversi=0"
    assert leggi(tmp_path / "u.json") == CORSO
    # seconda volta: tutto «gia' presente», nessuna scrittura e nessuna copia nuova
    dopo = doc.read_bytes()
    assert adb.main(["--documento", str(doc), "--ritocchi", str(FILE_RITOCCHI)]) == 0
    assert capsys.readouterr().out.strip().splitlines()[-1] == f"ESITO: OK prova=no sostituzioni=0 gia_presenti={VOCI}"
    assert doc.read_bytes() == dopo and len(list(tmp_path.glob("*.bak.md"))) == 1


def test_documento_con_testi_d_origine_grafica_e_crlf(tmp_path):
    """Il documento vero puo' avere le opzioni del 15/11 (riscritte poi solo nel JSON), il «perche'» assente, enfasi e
    marcature [corretto], a capo Windows: lo strumento li riconosce come l'estrattore e conserva gli a capo."""
    corso = corso_con(lambda v: v[-1])
    voce_prog = next(v for v in RITOCCHI["voci"] if v["campo"] == "animazione.progetto"
                     and any(L.startswith("- ") and L in v["nuovo"].split("\n") for L in v["vecchi"][-1].split("\n")))
    comune = next(L for L in voce_prog["vecchi"][-1].split("\n") if L.startswith("- ") and L in voce_prog["nuovo"].split("\n"))
    in_grassetto = "  - **" + comune[2:] + "**"
    voce_opz = next(v for v in RITOCCHI["voci"] if ".opzioni." in v["campo"] and len(v["vecchi"]) > 1)
    marcata = voce_opz["vecchi"][-1] + " [corretto — fonte verificata: X p.1]"

    def ritocca(testo: str) -> str:
        assert testo.count("\n  " + comune + "\n") >= 1 and testo.count(") " + voce_opz["vecchi"][-1] + "\n") == 1
        testo = testo.replace("\n  " + comune + "\n", "\n" + in_grassetto + "\n", 1)
        return testo.replace(") " + voce_opz["vecchi"][-1] + "\n", ") " + marcata + "\n")

    assert any(v["vecchi"][-1] is None for v in RITOCCHI["voci"])  # il «perche'» che nel documento manca
    doc = scrivi_doc(tmp_path, corso, a_capo="\r\n", ritocca=ritocca)
    esito, n_sost, n_gia = adb.esegui(RADICE, FILE_RITOCCHI, doc, prova=False, adesso=ADESSO)
    assert (n_sost, n_gia) == (VOCI, 0)
    assert any("perché aggiunto" in e for e in esito) and any("marcatura" in e for e in esito)
    grezzo = doc.read_bytes()
    assert not grezzo.startswith(codecs.BOM_UTF8) and b"\r\n" in grezzo and b"\n" not in grezzo.replace(b"\r\n", b"")
    assert in_grassetto in grezzo.decode("utf-8")  # riga uguale al testo nuovo: resta com'era, grafica compresa
    righe, n_voci, _ = adb.verifica(RADICE, doc, FILE_RITOCCHI, None)
    assert n_voci == VOCI
    assert righe[0].startswith("estrazione di controllo: corso e knowledge graph identici")


def test_errori_elencati_insieme_e_nessuna_scrittura(tmp_path, capsys):
    corso = corso_con(lambda v: v[0])
    voce_a = next(v for v in RITOCCHI["voci"] if v["id"].startswith("P"))
    voce_b = next(v for v in RITOCCHI["voci"] if v["id"].startswith("D"))
    imposta(corso, voce_a["id"], voce_a["campo"], "testo cambiato a mano")
    imposta(corso, voce_b["id"], voce_b["campo"], "altro testo a mano")
    doc = scrivi_doc(tmp_path, corso)
    prima = doc.read_bytes()
    with pytest.raises(adb.ErroreAllineamento) as e:
        adb.esegui(RADICE, FILE_RITOCCHI, doc, prova=False, adesso=ADESSO)
    assert len(e.value.errori) == 2 and all("ne' un testo vecchio noto ne' il nuovo" in x for x in e.value.errori)
    assert adb.main(["--documento", str(doc), "--ritocchi", str(FILE_RITOCCHI)]) == 1
    cattura = capsys.readouterr()
    assert cattura.out.strip().splitlines()[-1] == "ESITO: ERRORE errori=2" and "testo cambiato a mano" in cattura.err
    assert doc.read_bytes() == prima and not list(tmp_path.glob("*.bak.md"))


@pytest.mark.parametrize("guasto, messaggio", [
    (lambda t, v: t.replace(f"#### {v['id']} ", f"#### {v['id']} Doppia\n- **Obiettivo:** x\n\n#### {v['id']} ", 1), "presente due volte"),
    (lambda t, v: t.replace('- **Animazione: "', '- **Animazione: "Doppia".**\n  - riga\n- **Animazione: "', 1), "una e una sola"),
    (lambda t, v: t.replace("# CORSO BENCHMARK", "# CORSO", 1), "titolo"),
])
def test_documento_ambiguo(tmp_path, guasto, messaggio):
    voce = next(v for v in RITOCCHI["voci"] if v["campo"] == "animazione.progetto")
    doc = scrivi_doc(tmp_path, corso_con(lambda v: v[0]), ritocca=lambda t: guasto(t, voce))
    with pytest.raises(adb.ErroreAllineamento, match=messaggio):
        adb.esegui(RADICE, FILE_RITOCCHI, doc, prova=True)


@pytest.mark.parametrize("guasto, messaggio", [
    (lambda d: d["voci"][0].update(nuovo="non e' il testo di oggi"), "da rigenerare"),
    (lambda d: d["voci"][0].update(campo="scaletta"), "non ammesso"),
    (lambda d: d["voci"].append(dict(d["voci"][0])), "voce ripetuta"),
    (lambda d: d["voci"][0].update(vecchi=[None]), "null solo per"),
    (lambda d: d["voci"][0].update(id="X1"), "ne' di pillola"),
    (lambda d: d.pop("base"), "base"),
])
def test_file_dei_ritocchi_sbagliato(tmp_path, guasto, messaggio):
    dati = copy.deepcopy(RITOCCHI)
    guasto(dati)
    f = tmp_path / "r.json"
    f.write_text(json.dumps(dati, ensure_ascii=False), encoding="utf-8")
    doc = scrivi_doc(tmp_path, corso_con(lambda v: v[0]))
    with pytest.raises(adb.ErroreAllineamento, match=messaggio):
        adb.esegui(RADICE, f, doc, prova=True)


def test_testo_non_scrivibile_e_obiettivo(tmp_path):
    """Un testo che l'estrattore cambierebbe (enfasi) e' un errore; l'obiettivo si sostituisce sulla sua riga."""
    assert "enfasi" in adb.controlla_rappresentabile("con **grassetto**", False)
    assert "piu' righe" in adb.controlla_rappresentabile("a\nb", False)
    assert adb.controlla_rappresentabile("riga uno\n- riga due", True) is None
    p = CORSO["moduli"][0]["pillole"][0]
    dati = {"base": "prova", "voci": [{"id": p["id"], "campo": "obiettivo", "vecchi": ["obiettivo vecchio"], "nuovo": p["obiettivo"]["it"]}]}
    f = tmp_path / "r.json"
    f.write_text(json.dumps(dati, ensure_ascii=False), encoding="utf-8")
    corso = copy.deepcopy(CORSO)
    imposta(corso, p["id"], "obiettivo", "obiettivo vecchio")
    doc = scrivi_doc(tmp_path, corso)
    esito, n_sost, n_gia = adb.esegui(RADICE, f, doc, prova=False, adesso=ADESSO)
    assert (n_sost, n_gia) == (1, 0) and f"- **Obiettivo:** {p['obiettivo']['it']}" in doc.read_text(encoding="utf-8")


def test_main_argomenti(tmp_path, capsys):
    doc = scrivi_doc(tmp_path, CORSO)
    assert adb.main(["--documento", str(doc)]) == 1
    assert "servono --documento e --ritocchi" in capsys.readouterr().err
    assert adb.main(["--documento", str(doc), "--verifica", "--prova"]) == 1
    assert adb.main(["--documento", str(tmp_path / "manca.md"), "--verifica"]) == 1
    assert capsys.readouterr().out.strip().splitlines()[-1].startswith("ESITO: ERRORE")


def test_rovescio_e_prepara_casi_limite(tmp_path):
    with pytest.raises(dj.ErroreRovescio):
        dj._riga_sicura("", "x")
    out = tmp_path / "d.md"
    c, k = tmp_path / "c.json", tmp_path / "k.json"
    shutil.copy(RADICE / "dati" / "corso_v1.json", c)
    shutil.copy(RADICE / "dati" / "knowledge_graph.json", k)
    assert dj.main([str(c), str(k), str(out)]) == 0 and out.read_text(encoding="utf-8").startswith("# CORSO BENCHMARK")
    assert prd.schema("livello2.opzioni.c.testo") == "livello2.opzioni.*.testo"
    with pytest.raises(prd.ErrorePreparazione):
        prd.git(tmp_path, "log")


def test_bom_e_a_capo_conservati(tmp_path):
    """Lettura e scrittura del documento: BOM, CRLF e a capo finale restano quelli del file (l'estrattore non accetta
    il BOM sul titolo: un documento con BOM si ferma gia' all'estrazione di controllo, dichiarato)."""
    p = tmp_path / "x.md"
    p.write_bytes(codecs.BOM_UTF8 + "a\r\nb".encode("utf-8"))
    righe, forma = adb.leggi_documento(p)
    assert righe == ["a", "b"] and forma == {"bom": True, "a_capo": "\r\n", "finale": False}
    adb.scrivi_documento(p, ["a", "c"], forma)
    assert p.read_bytes() == codecs.BOM_UTF8 + b"a\r\nc"
    with pytest.raises(adb.ErroreAllineamento, match="l'estrattore non legge"):
        adb.estrai_sicuro(p)


def test_controllo_dei_ritocchi_delle_domande(tmp_path):
    """Il confronto segnala voci del file D senza corrispondenza, con testi diversi, «nel_documento» sbagliato o mancanti."""
    voci_d = leggi(FILE_RITOCCHI_D)
    assert prd.controlla_ritocchi_domande(RITOCCHI, FILES_D) == []
    toccate_dopo = {(r["domanda"], r["campo"]) for f in FILES_D[1:] for r in leggi(f)}
    n_doc = next(n for n, r in enumerate(voci_d) if r["nel_documento"] and (r["domanda"], r["campo"]) not in toccate_dopo)
    guaste = copy.deepcopy(voci_d)
    guaste[n_doc]["valore"]["it"] = "diverso"
    guaste.append(dict(guaste[n_doc], campo="livello1.domanda"))  # nel documento ma assente dal confronto
    guaste.append(dict(voci_d[n_doc], nel_documento=False))  # campo del documento dichiarato solo JSON
    f = tmp_path / "d.json"
    f.write_text(json.dumps(guaste, ensure_ascii=False), encoding="utf-8")
    errori = prd.controlla_ritocchi_domande(RITOCCHI, [f, *FILES_D[1:]])
    assert any("diverso dal confronto" in e for e in errori) and any("senza corrispondenza" in e for e in errori)
    assert any("nel_documento" in e for e in errori)
    f.write_text(json.dumps([r for r in voci_d if r is not voci_d[n_doc]], ensure_ascii=False), encoding="utf-8")
    assert any("non coperta" in e for e in prd.controlla_ritocchi_domande(RITOCCHI, [f, *FILES_D[1:]]))


def test_catena_dei_file_di_ritocchi_delle_domande(tmp_path):
    """BENCHMARK TRENTA: piu' file in ordine; un file che non parte dal testo lasciato dal precedente e' un errore."""
    trenta = leggi(FILE_RITOCCHI_TRENTA)
    comuni = {(r["domanda"], r["campo"]) for r in leggi(FILE_RITOCCHI_D)}
    n = next(n for n, r in enumerate(trenta) if (r["domanda"], r["campo"]) in comuni)
    trenta[n]["vecchio"] = dict(trenta[n]["vecchio"], it="testo che nessun file ha lasciato")
    f = tmp_path / "t.json"
    f.write_text(json.dumps(trenta, ensure_ascii=False), encoding="utf-8")
    errori = prd.controlla_ritocchi_domande(RITOCCHI, [FILE_RITOCCHI_D, f])
    assert any("catena rotta" in e for e in errori)
    # un solo file (il primo) non copre le differenze portate dal secondo
    assert any("non coperta" in e for e in prd.controlla_ritocchi_domande(RITOCCHI, FILE_RITOCCHI_D))


@pytest.mark.skipif(not git_ok(), reason="git o il commit base non disponibili")
def test_prepara_main(tmp_path, capsys):
    out = tmp_path / "r.json"
    assert prd.main(["--base", RITOCCHI["base"], "--uscita", str(out), "--campi-fermi", str(FILE_RITOCCHI),
                     "--controlla", *map(str, FILES_D)]) == 0
    assert leggi(out) == RITOCCHI and capsys.readouterr().out.strip().splitlines()[-1] == f"ESITO: OK voci={VOCI}"
    assert prd.main(["--base", "commit-inesistente", "--uscita", str(tmp_path / "x.json")]) == 1
    assert capsys.readouterr().out.strip().splitlines()[-1] == "ESITO: ERRORE"
    vuoto = tmp_path / "d.json"
    vuoto.write_text("[]", encoding="utf-8")
    assert prd.main(["--base", RITOCCHI["base"], "--uscita", str(tmp_path / "y.json"), "--controlla", str(vuoto)]) == 1
    assert not (tmp_path / "y.json").exists()


def test_campi_fermi_d1_1_perche():
    """CONSOLIDA (30/11/2026): i tre «perche'» di D1.1-a/b/c nel documento sono quelli dell'estrazione del 15/11; le voci
    li portano al testo di oggi e il controllo dei file di ritocchi delle domande non li chiede (nessun file li tocca)."""
    assert FERMI == {(d, "livello2.perche") for d in ("D1.1-a", "D1.1-b", "D1.1-c")}
    assert all(f["_why"] for f in RITOCCHI["campi_fermi"])
    for v in RITOCCHI["voci"]:
        if (v["id"], v["campo"]) in FERMI:
            assert len(v["vecchi"]) == 1 and v["vecchi"][0].lstrip('"')[0].islower() and v["nuovo"].lstrip('"')[0].isupper()


@pytest.mark.skipif(not git_ok(), reason="git o il commit base non disponibili")
def test_campi_fermi_dichiarazioni_sbagliate(tmp_path, capsys):
    guaste = [{"id": "D1.1-a", "campo": "livello2.perche"},  # senza _why
              {"id": "D9.9-z", "campo": "livello2.perche", "_why": "x"},  # campo inesistente
              {"id": "D1.1-a", "campo": "livello2.tipo", "_why": "x"},  # campo che lo strumento non sa scrivere
              {"id": "D3.5-b", "campo": "livello2.perche", "_why": "x"},  # cambiato dal base: voce gia' presente
              {"id": "D1.1-a", "campo": "livello1.domanda", "_why": "x"}]  # mai cambiato: nessun testo precedente
    with pytest.raises(prd.ErrorePreparazione) as e:
        prd.prepara(RADICE, RITOCCHI["base"], guaste)
    testo = str(e.value)
    for atteso in ("manca il _why", "D9.9-z livello2.perche: campo inesistente", "D1.1-a livello2.tipo: campo inesistente",
                   "cambiato dal commit base", "nessun testo precedente"):
        assert atteso in testo, atteso
    senza = tmp_path / "s.json"
    senza.write_text("{}", encoding="utf-8")
    assert prd.main(["--base", RITOCCHI["base"], "--uscita", str(tmp_path / "z.json"), "--campi-fermi", str(senza)]) == 1
    assert "campi_fermi" in capsys.readouterr().err and not (tmp_path / "z.json").exists()
