"""Regole delle schede brevi del PILOTA (CONTRATTO_PILOTA_v01 §3, regole 6-9 e §3.4-3.6; config regole_schede).

Valgono per le pillole che dichiarano regole_schede.regole_attive. Senza schede nei dati veri si provano le schede
di prova (tests/pilota_dati.py): il controllo non deve mai esaminare zero schede. Ogni regola ha anche una prova
negativa su una copia rotta della scheda di prova.
"""
from __future__ import annotations

import copy
import re

import pytest

import pilota_dati
from conftest import config_da
from corso.catalogo import Catalogo
from corso.modello import Lezione
from corso.officina import config_officina

PAROLA_FINESTRA = re.compile(r"\b(finestra|window)\b", re.IGNORECASE)
NOME_FRA_CAPORALI = re.compile(r"«([^»]+)»")
SIGLA = re.compile(r"\[[A-Z0-9][A-Z0-9-]+\]")


def parole_scheda(lez: Lezione, lingua: str) -> int:
    n = 0
    for s in lez.segmenti:
        testi = [getattr(t, lingua) or "" for t in s.narrazione]
        if s.prova_tu is not None:
            testi += [getattr(s.prova_tu.dove, lingua) or "", getattr(s.prova_tu.guarda, lingua) or ""]
            testi += [getattr(t, lingua) or "" for t in s.prova_tu.fai]
        n += sum(len(t.split()) for t in testi)
    return n


def testi_scenario(valore, letterali: tuple[str, ...] = ()) -> set[str]:
    """Nomi che un «fai» puo' citare fra «»: i testi {it, en} dello scenario e, per i nomi propri uguali in tutte le
    lingue, le stringhe semplici sotto le chiavi di regole_schede.chiavi_etichetta_letterale."""
    if isinstance(valore, dict):
        return {v for k, v in valore.items() if k in ("it", "en") and isinstance(v, str)} | \
            {v for k, v in valore.items() if k in letterali and isinstance(v, str)} | \
            {x for k, v in valore.items() if not k.startswith("_") for x in testi_scenario(v, letterali)}
    if isinstance(valore, list):
        return {x for v in valore for x in testi_scenario(v, letterali)}
    return set()


def deroga(regole: dict, pid: str, regola: str):
    voci = [d for d in regole["deroghe"] if d["pillola"] == pid and d["regola"] == regola]
    return voci[0]["valore"] if voci else None


def violazioni(cat: Catalogo, regole: dict, cfg) -> list[str]:
    """Tutte le violazioni delle regole 6-9 e del fabbisogno di domande, per le schede che dichiarano le regole."""
    errori: list[str] = []
    minimo = cfg.prendi("percorso", "strisce_per_concetto", "minimo", tipo=int)
    for p in cat.corso.pillole():
        if p.regole != regole["regole_attive"]:
            continue
        nucleo = cat.fascia(p.id) == "nucleo"
        lez = cat.lezioni.get(p.id)
        if lez is None:
            errori.append(f"{p.id}: manca la lezione")
            continue
        if nucleo:
            limite = deroga(regole, p.id, "termini_nuovi_massimi_nucleo") or regole["termini_nuovi_massimi_nucleo"]
            if len(p.termini_introdotti or []) > limite:
                errori.append(f"{p.id}: {len(p.termini_introdotti)} termini nuovi (massimo {limite})")
            limite = deroga(regole, p.id, "parole_massime_nucleo") or regole["parole_massime_nucleo"]
            for lingua in cfg.lingue():
                n = parole_scheda(lez, lingua)
                if n > limite:
                    errori.append(f"{p.id}: {n} parole in {lingua} (massimo {limite})")
        etichette = testi_scenario(lez.scenario, tuple(regole["chiavi_etichetta_letterale"]))
        for s in lez.segmenti:
            if s.prova is not None:
                errori.append(f"{p.id}/{s.id}: «Prova tu» in forma di testo (serve prova_tu con dove, fai, guarda)")
            if s.id != cfg.prendi("regole_lezioni", "id_segmento_riassunto", tipo=str) and s.prova_tu is None:
                errori.append(f"{p.id}/{s.id}: manca prova_tu")
            if s.prova_tu is None:
                continue
            for lingua in cfg.lingue():
                if not PAROLA_FINESTRA.search(getattr(s.prova_tu.dove, lingua) or ""):
                    errori.append(f"{p.id}/{s.id}: «dove» ({lingua}) non nomina una finestra")
                for t in s.prova_tu.fai:
                    for nome in NOME_FRA_CAPORALI.findall(getattr(t, lingua) or ""):
                        if nome not in etichette:
                            errori.append(f"{p.id}/{s.id}: pulsante «{nome}» assente dallo scenario")
        if nucleo:
            tracciate = {(v.segmento, v.indice) for v in (lez.fonti or []) if v.campo == "narrazione"}
            for s in lez.segmenti:
                for i, t in enumerate(s.narrazione):
                    if (s.id, i) not in tracciate:
                        errori.append(f"{p.id}/{s.id}: narrazione[{i}] senza voce di fonte")
                    for lingua in cfg.lingue():
                        if SIGLA.search(getattr(t, lingua) or ""):
                            errori.append(f"{p.id}/{s.id}: sigla di fonte nel testo visibile")
            for c in p.concetti:
                domande = [d for d in cat.domande_erogabili(p.id) if d.concetto_principale == c]
                strisce = {d.striscia for d in domande}
                if len(domande) < minimo or len(strisce) < regole["strisce_distinte_minime_nucleo"]:
                    errori.append(f"{p.id}: concetto {c} con {len(domande)} domande erogabili e {len(strisce)} strisce")
    return errori


def esenzioni_non_valide(cat: Catalogo, regole: dict) -> list[str]:
    pillole = {p.id: p for p in cat.corso.pillole()}
    errori = []
    for pid in regole["esenti"]:
        if pid not in pillole:
            errori.append(f"esenzione inutile: {pid} non esiste")
        elif pillole[pid].regole == regole["regole_attive"]:
            errori.append(f"esenzione inutile: {pid} dichiara gia' {regole['regole_attive']}")
    for pid, p in pillole.items():
        if p.regole != regole["regole_attive"] and pid not in regole["esenti"]:
            errori.append(f"{pid}: non dichiara {regole['regole_attive']} e non e' fra gli esenti")
    for d in regole["deroghe"]:
        if d.get("pillola") not in pillole or not d.get("_why"):
            errori.append(f"deroga non valida: {d}")
    return errori


def _catalogo(dati: dict) -> tuple[Catalogo, object]:
    cfg2 = config_officina(config_da(dati))
    return Catalogo(cfg2), cfg2


@pytest.fixture
def dati_prova(tmp_path, dati_config) -> dict:
    return pilota_dati.prepara(tmp_path, dati_config)


def test_schede_vere_o_di_prova_rispettano_le_regole(dati_config, dati_prova):
    regole = dati_config["regole_schede"]
    cat, cfg2 = _catalogo(dati_config)
    if not any(p.regole == regole["regole_attive"] for p in cat.corso.pillole()):
        cat, cfg2 = _catalogo(dati_prova)
    esaminate = [p.id for p in cat.corso.pillole() if p.regole == regole["regole_attive"]]
    assert esaminate, "nessuna scheda esaminata"
    assert violazioni(cat, regole, cfg2) == []


def test_esenzioni_della_config_vera_servono_tutte(dati_config):
    cat, _ = _catalogo(dati_config)
    assert esenzioni_non_valide(cat, dati_config["regole_schede"]) == []


def test_esenzione_inutile_o_mancante_e_rilevata(dati_prova):
    regole = copy.deepcopy(dati_prova["regole_schede"])
    cat, _ = _catalogo(dati_prova)
    assert esenzioni_non_valide(cat, regole) == []
    regole["esenti"] += ["PO0.1", "PO99.1"]
    # O10-APPROFONDIMENTI (25/11/2026): nessuna pillola e' piu' esente; per provare «non dichiara e non e' esente» si toglie
    # la dichiarazione a una pillola vera (PO10.1) nella copia del catalogo
    cat.corso.pillola("PO10.1").regole = None
    regole["deroghe"] = [{"pillola": "PO0.1", "regola": "parole_massime_nucleo", "valore": 300}]
    errori = esenzioni_non_valide(cat, regole)
    assert any("PO0.1 dichiara gia'" in e for e in errori)
    assert any("PO99.1 non esiste" in e for e in errori)
    assert any(e.startswith("PO10.1: non dichiara") for e in errori)
    # V5 + LOTTO 1 + LOTTO 2 + LOTTO 3: nessuna pillola e' esente (tutte dichiarano le regole del pilota)
    assert dati_prova["regole_schede"]["esenti"] == []
    assert any(e.startswith("deroga non valida") for e in errori)


def test_ogni_regola_ha_la_sua_prova_negativa(dati_prova):
    regole = copy.deepcopy(dati_prova["regole_schede"])
    cat, cfg2 = _catalogo(dati_prova)
    p = cat.corso.pillola("PO0.1")
    lez = cat.lezioni["PO0.1"]
    p.termini_introdotti = ["finestra", "file", "cartella", "percorso"]
    seg = lez.segmenti[0]
    seg.narrazione.append(seg.narrazione[0].model_copy(update={"it": "parola " * 260 + "[DOCKER-DOC]", "en": "word " * 10}))
    aggiunta = len(seg.narrazione) - 1  # indice della frase aggiunta (la lezione vera ne ha gia' piu' d'una)
    seg.prova_tu.dove = seg.prova_tu.dove.model_copy(update={"en": "Somewhere."})
    seg.prova_tu.fai.append(seg.prova_tu.fai[0].model_copy(update={"it": "Premi «Inesistente»."}))
    lez.segmenti[1].prova = lez.segmenti[1].narrazione[0]
    cat._banca["PO0.1"] = cat._banca["PO0.1"][:1]
    errori = violazioni(cat, regole, cfg2)
    attesi = ["4 termini nuovi (massimo 3)", "parole in it (massimo 250)", "«dove» (en) non nomina una finestra",
              "pulsante «Inesistente» assente", "in forma di testo", f"narrazione[{aggiunta}] senza voce di fonte",
              "sigla di fonte nel testo visibile", "concetto CO66 con 1 domande erogabili e 1 strisce"]
    for a in attesi:
        assert any(a in e for e in errori), (a, errori)
    # le deroghe dichiarate alzano i limiti
    # (in coda alle deroghe vere della config: senza di loro PO0.4, PO0.6... superano il limite)
    regole["deroghe"] = regole["deroghe"] + [{"pillola": "PO0.1", "regola": "termini_nuovi_massimi_nucleo", "valore": 4, "_why": "prova"}]
    assert not any("termini nuovi" in e for e in violazioni(cat, regole, cfg2))
    del lez.segmenti[0].prova_tu
    lez.segmenti[0].prova_tu = None
    assert any("manca prova_tu" in e for e in violazioni(cat, regole, cfg2))
    del cat.lezioni["PO0.1"]
    assert any("PO0.1: manca la lezione" in e for e in violazioni(cat, regole, cfg2))


def test_modello_rifiuta_prova_doppia_e_fonti_incoerenti(dati_prova):
    import json
    # lezione vera di PO0.2 (percorso_cartelle): fonti[0] e' un «fatto» con sigla, fonti[1] una frase didattica
    lez = json.loads(open(dati_prova["officina"]["cartella_lezioni"] + "/percorso_cartelle.json", encoding="utf-8").read())
    Lezione.model_validate(lez)
    assert lez["fonti"][0]["tipo"] == "fatto" and lez["fonti"][0]["fonti"]
    casi = []
    a = copy.deepcopy(lez); a["segmenti"][0]["prova"] = {"it": "x", "en": "x"}; casi.append((a, "insieme"))
    b = copy.deepcopy(lez); b["fonti"][0]["inizio"] = "Frase che non c'e'"; casi.append((b, "non si trova"))
    c = copy.deepcopy(lez); c["fonti"][0]["fonti"] = []; casi.append((c, "senza fonti"))
    d = copy.deepcopy(lez); d["fonti"][0]["segmento"] = "nessuno"; casi.append((d, "segmento inesistente"))
    e = copy.deepcopy(lez); e["fonti"][0]["indice"] = 9; casi.append((e, "fuori dai"))
    f = copy.deepcopy(lez); f["fonti"].append({"segmento": "riassunto", "campo": "prova_tu.fai", "indice": 0,
                                               "inizio": "x", "fonti": [], "tipo": "didattica"}); casi.append((f, "non ha prova_tu"))
    g = copy.deepcopy(lez); g["fonti"].append({"segmento": "file", "campo": "prova_tu.guarda", "indice": 0,
                                               "inizio": "il foglio si apre", "fonti": [], "tipo": "didattica"})
    Lezione.model_validate(g)  # fonte su una parte del «Prova tu»: valida
    for dati, errore in casi:
        with pytest.raises(ValueError, match=errore):
            Lezione.model_validate(dati)
