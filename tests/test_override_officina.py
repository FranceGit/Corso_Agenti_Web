"""officina.override_config: parametri di percorso, aiuti e ripasso sostituiti solo per il Livello 2 (AUDIT §3.9)."""
from __future__ import annotations

import copy

import pytest

from conftest import config_da
from corso.errori import ErroreConfigurazione
from corso.officina import SEZIONI_OVERRIDE, config_officina


def con_override(dati_config: dict, override: dict) -> dict:
    dati = copy.deepcopy(dati_config)
    dati["officina"]["override_config"] = override
    return dati


def test_override_vuoto_lascia_la_config_identica(dati_config):
    # V4-REGOLE: il default non e' piu' vuoto (sblocco per prerequisiti, A.3.2): l'override vuoto si imposta qui
    dati_config = con_override(dati_config, {})
    cfg2 = config_officina(config_da(dati_config))
    for sezione in SEZIONI_OVERRIDE:
        assert cfg2.prendi(sezione) == dati_config[sezione]
    attesi = copy.deepcopy(dati_config)
    for chiave, sorgente in (("corso", "file_corso"), ("knowledge_graph", "file_knowledge_graph"),
                             ("cartella_lezioni", "cartella_lezioni")):
        attesi["percorsi_file"][chiave] = dati_config["officina"][sorgente]
    assert cfg2._dati == attesi


def test_override_vale_solo_per_il_livello_2(dati_config):
    dati = con_override(dati_config, {"percorso": {"politica_sblocco": "sequenziale"}})
    cfg = config_da(dati)
    cfg2 = config_officina(cfg)
    assert cfg2.prendi("percorso", "politica_sblocco") == "sequenziale"
    assert cfg.prendi("percorso", "politica_sblocco") == "libero"
    assert {k: v for k, v in cfg2.prendi("percorso").items() if k != "politica_sblocco"} == \
        {k: v for k, v in cfg.prendi("percorso").items() if k != "politica_sblocco"}


def test_override_annidato_e_liste(dati_config):
    dati = con_override(dati_config, {
        "percorso": {"strisce_per_concetto": {"minimo": 3}, "soglia_superamento_spicchio": 0.8},
        "aiuti": {"scala": [{"dopo_fallimenti_consecutivi": 3, "tipo": "segmento"}]},
        "ripasso": {"intervalli_ore": [48, 96]},
    })
    cfg2 = config_officina(config_da(dati))
    assert cfg2.prendi("percorso", "strisce_per_concetto") == {
        "minimo": 3, "massimo": dati_config["percorso"]["strisce_per_concetto"]["massimo"]}
    assert cfg2.prendi("percorso", "soglia_superamento_spicchio") == 0.8
    assert cfg2.prendi("aiuti", "scala") == [{"dopo_fallimenti_consecutivi": 3, "tipo": "segmento"}]
    assert cfg2.prendi("ripasso", "intervalli_ore") == [48, 96]
    assert dati["ripasso"]["intervalli_ore"] == dati_config["ripasso"]["intervalli_ore"]


def test_override_numero_intero_al_posto_di_decimale(dati_config):
    cfg2 = config_officina(config_da(con_override(dati_config, {"percorso": {"soglia_superamento_spicchio": 1}})))
    assert cfg2.prendi("percorso", "soglia_superamento_spicchio") == 1


@pytest.mark.parametrize("override, atteso", [
    ({"percorso": {"politica_sbloco": "sequenziale"}}, "'percorso.politica_sbloco' non esiste"),
    ({"percorso": {"strisce_per_concetto": {"medio": 3}}}, "'percorso.strisce_per_concetto.medio' non esiste"),
    ({"percorso": {"politica_sblocco": 1}}, "'percorso.politica_sblocco' deve essere di tipo str"),
    ({"ripasso": {"politica_domanda": True}}, "'ripasso.politica_domanda' deve essere di tipo str"),
    ({"percorso": {"nuovo_tentativo_preferisce_non_viste": 0}}, "deve essere di tipo bool"),
    ({"percorso": {"peso_base_candidato": False}}, "deve essere di tipo int"),
    ({"salute": {"massima": 50}}, "sezione 'salute' non ammessa"),
    ({"aiuti": []}, "officina.override_config.aiuti deve essere un oggetto"),
])
def test_override_errori(dati_config, override, atteso):
    with pytest.raises(ErroreConfigurazione, match=atteso.replace(".", r"\.").replace("(", r"\(")):
        config_officina(config_da(con_override(dati_config, override)))


def test_override_config_deve_esistere(dati_config):
    dati = copy.deepcopy(dati_config)
    del dati["officina"]["override_config"]
    with pytest.raises(ErroreConfigurazione, match="officina.override_config"):
        config_officina(config_da(dati))


def test_override_sblocco_sequenziale_nel_server(dati_config, tmp_path, orologio):
    from conftest import client_dentro_con
    c = client_dentro_con(config_da(con_override(dati_config, {"percorso": {"politica_sblocco": "sequenziale"}})),
                          tmp_path, orologio)
    l2 = c.get("/api/officina/percorso?lingua=it").json()["anelli"]
    l1 = c.get("/api/percorso?lingua=it").json()["anelli"]
    assert [a["sbloccato"] for a in l2][:2] == [True, False]
    assert all(a["sbloccato"] for a in l1)
    r = c.post(f"/api/officina/spicchi/{l2[1]['spicchi'][0]['pillola']}/inizia")
    assert r.status_code == 409 and r.json()["errore"] == "anello_bloccato"


def test_override_decimale_dove_serve_un_intero(dati_config):
    for override in ({"percorso": {"peso_base_candidato": 1.5}},
                     {"percorso": {"strisce_per_concetto": {"minimo": 2.0}}}):
        with pytest.raises(ErroreConfigurazione, match="deve essere di tipo int, trovato float"):
            config_officina(config_da(con_override(dati_config, override)))


def test_override_accetta_e_ignora_le_chiavi_why(dati_config):
    dati = con_override(dati_config, {
        "_why": "sblocco a anelli solo in officina (prova)",
        "percorso": {"_why_politica_sblocco": "documentazione", "politica_sblocco": "sequenziale"},
    })
    cfg2 = config_officina(config_da(dati))
    attesa = {**dati_config["percorso"], "politica_sblocco": "sequenziale"}  # il _why della base resta il suo
    assert cfg2.prendi("percorso") == attesa
    assert set(cfg2._dati) == set(dati_config)


def test_override_chiave_interna_non_why_resta_un_errore(dati_config):
    with pytest.raises(ErroreConfigurazione, match="'percorso._nota' non esiste"):
        config_officina(config_da(con_override(dati_config, {"percorso": {"_nota": "x"}})))
