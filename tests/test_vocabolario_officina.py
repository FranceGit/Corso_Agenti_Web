"""Vocabolario controllato del Livello 2 (PILOTA, CONTRATTO_PILOTA_v01 §3, regole 1-5).

Si controllano le pillole che dichiarano regole_schede.regole_attive. Finche' nei dati veri non ce n'e' nessuna, il
controllo gira sulle schede di prova (tests/pilota_dati.py): non deve mai esaminare zero schede.
"""
from __future__ import annotations

import copy
import json

import pytest

import pilota_dati
from conftest import config_da
from corso.catalogo import Catalogo
from corso.config import RADICE_PROGETTO
from corso.errori import ErroreConfigurazione
from corso.officina import config_officina
from corso.vocabolario import (
    FileVocabolario, Vocabolario, controlla, modulo_di_scheda, prerequisiti_moduli, schede_dal_catalogo, testi_it,
)


def _catalogo_e_vocabolario(dati: dict) -> tuple[Catalogo, Vocabolario]:
    cfg = config_da(dati)
    return Catalogo(config_officina(cfg)), Vocabolario.da_config(cfg)


def _errori(cat: Catalogo, voc: Vocabolario, regole: str) -> tuple[list, list]:
    schede = schede_dal_catalogo(cat, regole)
    return schede, controlla(schede, prerequisiti_moduli(cat.corso), voc, {p.id for p in cat.corso.pillole()})


def test_schede_vere_o_di_prova_senza_errori(dati_config, tmp_path):
    regole = dati_config["regole_schede"]["regole_attive"]
    cat, voc = _catalogo_e_vocabolario(dati_config)
    schede, errori = _errori(cat, voc, regole)
    fonte = "dati veri"
    if not schede:  # nessuna scheda nuova nei dati: si prova il controllo sulle schede di prova
        cat, voc = _catalogo_e_vocabolario(pilota_dati.prepara(tmp_path, dati_config))
        schede, errori = _errori(cat, voc, regole)
        fonte = "schede di prova"
    assert schede, "il controllo del vocabolario ha esaminato zero schede"
    for e in voc.dati.eccezioni_dichiarate:
        print("eccezione dichiarata:", e)
    assert errori == [], f"{fonte}: {errori}"


def test_il_vocabolario_del_repo_e_valido_e_le_schede_di_o0_o1_sono_pillole():
    dati = json.loads((RADICE_PROGETTO / "dati/officina/vocabolario.json").read_text(encoding="utf-8"))
    voc = Vocabolario(FileVocabolario.model_validate(dati), "vocabolario")
    schede = {t.scheda_introduzione for t in voc.dati.termini}
    pilota = {s for s in schede if modulo_di_scheda(s) in ("O0", "O1")}
    assert pilota and all(s.startswith("PO") for s in pilota)
    # ogni termine del pilota ha la definizione inglese (il glossario in inglese non mostra mai l'italiano)
    senza_en = [t.id for t in voc.dati.termini if t.scheda_introduzione in pilota and not t.definizione.en]
    assert senza_en == []


VOC_PROVA = {
    "_why": "prova", "versione_schema": 2, "controllo": {}, "eccezioni_dichiarate": [{"scheda": "PO1.N4", "termine": "container"}],
    "vietate_nucleo": [{"parola": "gettone"}], "parole_riservate": {},
    "termini": [
        {"id": t, "termine": t, "forme_regex": [rf"\b{f}\b"], "forme_regex_en": [], "livello": liv, "scheda_introduzione": s,
         "definizione": {"it": "d", "en": None}, "sinonimi_vietati": sin}
        for t, f, liv, s, sin in [
            ("codespace", "codespace", "nucleo", "PO0.7", []),
            ("docker", "docker", "nucleo", "PO1.N1", []),
            ("container", "container", "nucleo", "PO1.N1", ["contenitore software", "scatola (di docker)"]),
            ("volume", "volume", "nucleo", "PO1.N4", []),
            ("cache", "cache", "bonus", "PO1.1", []),
            ("entita", "entità", "nucleo", "O3-N1", []),
            ("modello", "modello", "nucleo", "L1", []),
        ]],
}


def _scheda(sid, modulo, tipo, ordine, introduce, *testi):
    return {"id": sid, "modulo": modulo, "tipo": tipo, "ordine": ordine, "introduce": introduce, "testi": list(testi)}


def test_controllo_trova_ogni_tipo_di_errore():
    """Porta l'autoverifica del prototipo SINTESI-L2 (controlla_vocabolario.py prova) sui nomi di pillola."""
    voc = Vocabolario(FileVocabolario.model_validate(VOC_PROVA), "prova")
    schede = [
        _scheda("PO0.7", "O0", "nucleo", 0, ["codespace"], "Il Codespace è un computer in rete. Il modello risponde."),
        _scheda("PO1.N1", "O1", "nucleo", 0, ["docker", "container"], "Docker e container. Apri il Codespace."),
        _scheda("PO1.N2", "O1", "nucleo", 1, [], "Usa il volume e la cache."),
        _scheda("PO1.N4", "O1", "nucleo", 3, ["volume"], "Il volume resta. Segui il gettone. Un container, un contenitore software."),
        _scheda("PO1.1", "O1", "bonus", 8, ["cache"], "La cache e il volume."),
        _scheda("PO3.1", "O3", "nucleo", 0, ["entita"], "Le entità e il container."),
    ]
    prereq = {"O1": ["O0"], "O3": ["O0"]}
    attesi = {
        ("errore_1_prima_della_scheda", "PO1.N2", "volume"), ("errore_2_bonus_nel_nucleo", "PO1.N2", "cache"),
        ("errore_1_prima_della_scheda", "PO1.N2", "cache"), ("errore_4_parola_vietata_nucleo", "PO1.N4", "gettone"),
        ("errore_3_sinonimo_vietato", "PO1.N4", "container:contenitore software"),
        ("errore_1_prima_della_scheda", "PO3.1", "container"),
        # il vocabolario dice O3-N1 (scheda provvisoria della PROPOSTA, non ancora una pillola): tre segnali
        ("errore_5_introduzione_incoerente", "PO3.1", "entita"), ("errore_5_introduzione_mancante", "O3-N1", "entita"),
        ("errore_1_prima_della_scheda", "PO3.1", "entita"),
    }
    assert set(controlla(schede, prereq, voc)) == attesi


def test_eccezione_di_un_sinonimo_vale_solo_per_quella_scheda_e_quel_sinonimo():
    """PILOTA-INTEGRAZIONE: {scheda, termine, sinonimo} toglie l'errore 3 solo li' (es. PATH letterale di Linux)."""
    dati = copy.deepcopy(VOC_PROVA)
    dati["eccezioni_dichiarate"] = [{"scheda": "PO1.N4", "termine": "container", "sinonimo": "Contenitore software", "_why": "prova"}]
    voc = Vocabolario(FileVocabolario.model_validate(dati), "prova")
    schede = [_scheda("PO1.N4", "O1", "bonus", 0, [], "Un contenitore software."),
              _scheda("PO1.N5", "O1", "bonus", 1, [], "Un contenitore software.")]
    assert [e for e in controlla(schede, {}, voc) if e[0] == "errore_3_sinonimo_vietato"] == [
        ("errore_3_sinonimo_vietato", "PO1.N5", "container:contenitore software")]
    dati["eccezioni_dichiarate"] = [{"scheda": "PO1.N4", "sinonimo": "x"}]
    with pytest.raises(ValueError, match="eccezione del vocabolario non prevista"):
        controlla(schede, {}, Vocabolario(FileVocabolario.model_validate(dati), "prova"))


def test_errore_7_termine_introdotto_ma_mai_nominato():
    """PILOTA-INTEGRAZIONE (studente simulato): la scheda che introduce un termine lo deve nominare nel testo visibile."""
    voc = Vocabolario(FileVocabolario.model_validate(VOC_PROVA), "prova")
    senza = [_scheda("PO1.N1", "O1", "nucleo", 0, ["docker", "container"], "Un programma impacchettato.")]
    con = [_scheda("PO1.N1", "O1", "nucleo", 0, ["docker", "container"], "Docker accende un container.")]
    sette = lambda schede: {e for e in controlla(schede, {}, voc) if e[0].startswith("errore_7")}
    assert sette(senza) == {("errore_7_termine_introdotto_mai_nominato", "PO1.N1", "docker"),
                            ("errore_7_termine_introdotto_mai_nominato", "PO1.N1", "container")}
    assert sette(con) == set()


def test_errore_6_bonus_con_termine_di_un_modulo_successivo():
    """PILOTA-INTEGRAZIONE: un approfondimento non usa termini spiegati solo in un modulo dopo (salvo eccezione dichiarata)."""
    dati = copy.deepcopy(VOC_PROVA)
    voc = Vocabolario(FileVocabolario.model_validate(dati), "prova")
    schede = [_scheda("PO1.1", "O1", "bonus", 0, [], "Le entità del CRM.")]
    sei = lambda v: {e for e in controlla(schede, {}, v) if e[0].startswith("errore_6")}
    assert sei(voc) == {("errore_6_termine_di_un_modulo_successivo", "PO1.1", "entita")}
    dati["eccezioni_dichiarate"] = [{"scheda": "PO1.1", "termine": "entita", "_why": "prova"}]
    assert sei(Vocabolario(FileVocabolario.model_validate(dati), "prova")) == set()


def test_errore_5_introduzioni_mancanti_e_termini_ignoti():
    voc = Vocabolario(FileVocabolario.model_validate(VOC_PROVA), "prova")
    schede = [_scheda("PO1.N1", "O1", "nucleo", 0, ["docker", "inesistente"], "Docker.")]
    errori = set(controlla(schede, {}, voc, {"PO1.N1", "PO1.1"}))
    assert ("errore_5_introduzione_mancante", "PO1.N1", "inesistente") in errori
    assert ("errore_5_introduzione_mancante", "PO1.N1", "container") in errori  # il vocabolario la mette qui
    assert ("errore_5_introduzione_mancante", "PO1.N4", "volume") in errori  # scheda che non esiste nel corso


def test_vocabolario_non_valido_ferma_tutto(tmp_path, dati_config):
    rotto = copy.deepcopy(VOC_PROVA)
    rotto["termini"].append(dict(rotto["termini"][0]))
    with pytest.raises(ErroreConfigurazione, match="duplicati"):
        Vocabolario(FileVocabolario.model_validate(rotto), "prova")
    rotto = copy.deepcopy(VOC_PROVA)
    rotto["termini"][0]["forme_regex"] = ["("]
    with pytest.raises(ErroreConfigurazione, match="forma non valida"):
        Vocabolario(FileVocabolario.model_validate(rotto), "prova")
    rotto = copy.deepcopy(VOC_PROVA)
    rotto["termini"][0]["scheda_introduzione"] = "qualcosa"
    with pytest.raises(ErroreConfigurazione, match="non riconosciuta"):
        Vocabolario(FileVocabolario.model_validate(rotto), "prova")
    f = tmp_path / "v.json"
    f.write_text(json.dumps({"_why": "x"}), encoding="utf-8")
    dati = copy.deepcopy(dati_config)
    dati["officina"]["file_vocabolario"] = str(f)
    with pytest.raises(ErroreConfigurazione, match="vocabolario non valido"):
        Vocabolario.da_config(config_da(dati))


def test_testi_visibili_escludono_chiavi_interne():
    assert testi_it({"a": {"it": "uno", "en": "one"}, "_nota": {"it": "no"}, "l": [{"it": "due"}], "x": 3}) == ["uno", "due"]
