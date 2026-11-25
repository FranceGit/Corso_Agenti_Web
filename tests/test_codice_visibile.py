"""V5, A9 di France (23/11/2026): codice VISIBILE delle pillole distinto dall'id interno. Nell'Officina le schede di
nucleo sono «O1 · 1 … O1 · 8», gli approfondimenti «O1 · Approfondimento A … D» (EN «Deep dive»); gli id interni
(PO1.N7, PO1.4) restano per i progressi salvati e non arrivano piu' a schermo come codice. Livello 1: codice = id."""
from __future__ import annotations

import copy
import json
import re

import pytest
from fastapi.testclient import TestClient

import pilota_dati
from conftest import EMAIL, config_da
from corso.app import crea_app
from corso.catalogo import Catalogo
from corso.errori import ErroreConfigurazione, ErroreDati
from corso.officina import config_officina


@pytest.fixture
def dati_pilota(tmp_path, dati_config) -> dict:
    return pilota_dati.prepara(tmp_path, dati_config)


@pytest.fixture
def client_pilota(dati_pilota, tmp_path, orologio) -> TestClient:
    c = TestClient(crea_app(config_da(dati_pilota), orologio, cartella_stato=tmp_path / "stato_api"))
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": "DEMO-AGENTI"}).status_code == 200
    return c


def _corso(dati: dict) -> dict:
    return json.loads(open(dati["officina"]["file_corso"], encoding="utf-8").read())


def _con_corso(dati: dict, corso: dict, tmp_path) -> dict:
    f = tmp_path / "corso_codici.json"
    f.write_text(json.dumps(corso, ensure_ascii=False), encoding="utf-8")
    nuovi = copy.deepcopy(dati)
    nuovi["officina"]["file_corso"] = str(f)
    return nuovi


def test_config_vera_livello1_id_officina_dati(cfg):
    assert cfg.prendi("percorso", "codice_visibile", "fonte", tipo=str) == "id"
    assert config_officina(cfg).prendi("percorso", "codice_visibile", "fonte", tipo=str) == "dati"


def test_codici_di_o1_nucleo_numerato_e_approfondimenti_a_lettere(dati_pilota):
    cat = Catalogo(config_officina(config_da(dati_pilota)))
    it = [cat.codice(p, "it") for p in pilota_dati.NUCLEO_O1]
    assert it == [f"O1 · {k}" for k in range(1, 9)]
    assert [cat.codice(p, "it") for p in pilota_dati.BONUS_O1] == [f"O1 · Approfondimento {x}" for x in "ABCD"]
    assert [cat.codice(p, "en") for p in pilota_dati.BONUS_O1] == [f"O1 · Deep dive {x}" for x in "ABCD"]
    # LOTTO 3 (NUCLEO O10): non resta nessuna unita' da riscrivere; O0 non ha approfondimenti
    assert cat.codice("PO10.3", "it") == "O10 · Approfondimento C" and cat.codice("PO0.4", "en") == "O0 · 4"
    # LOTTO 1 (23/11/2026): O3, O4, O5 riscritti come O1 e O2 (8 schede numerate, 4 approfondimenti a lettere);
    # LOTTO 2 (RIPRESA O6, 24/11/2026): anche O6 (gli approfondimenti A-D aspettano la riscrittura del testo)
    # LOTTO 2 (RIPRESA O7, 24/11/2026): anche O7; (RIPRESA O8): anche O8; LOTTO 3 (RIPRESA O9): anche O9; (NUCLEO O10): O10
    for u in (3, 4, 5, 6, 7, 8, 9, 10):
        assert [cat.codice(f"PO{u}.N{k}", "it") for k in range(1, 9)] == [f"O{u} · {k}" for k in range(1, 9)]
        assert [cat.codice(f"PO{u}.{k}", "it") for k in range(1, 5)] == [f"O{u} · Approfondimento {x}" for x in "ABCD"]
        assert [cat.codice(f"PO{u}.{k}", "en") for k in range(1, 5)] == [f"O{u} · Deep dive {x}" for x in "ABCD"]
    # V5: O2 riscritto come O1 (8 schede di nucleo numerate, i 4 approfondimenti a lettere, in ordine di numerazione)
    assert [cat.codice(f"PO2.N{k}", "it") for k in range(1, 9)] == [f"O2 · {k}" for k in range(1, 9)]
    assert [cat.codice(f"PO2.{k}", "it") for k in range(1, 5)] == [f"O2 · Approfondimento {x}" for x in "ABCD"]
    assert [cat.codice(f"PO2.{k}", "en") for k in range(1, 5)] == [f"O2 · Deep dive {x}" for x in "ABCD"]
    # nessun codice visibile ricorda l'id interno
    assert not [c for d in cat.codici.values() for c in d.values() if re.search(r"\bPO\d", c)]


def test_livello1_codice_uguale_all_id(cfg):
    cat = Catalogo(cfg)
    assert cat.codice("P1.1", "it") == "P1.1" and cat.codice("P1.1", "en") == "P1.1"


def test_codice_mancante_o_diverso_dalla_regola_ferma(dati_pilota, tmp_path):
    corso = _corso(dati_pilota)
    p = corso["moduli"][1]["pillole"][2]
    del p["codice_visibile"]
    with pytest.raises(ErroreDati, match=r"pillola PO1\.N3: manca codice_visibile"):
        Catalogo(config_officina(config_da(_con_corso(dati_pilota, corso, tmp_path))))
    corso = _corso(dati_pilota)
    corso["moduli"][1]["pillole"][9]["codice_visibile"] = {"it": "O1 · Approfondimento C", "en": "O1 · Deep dive C"}
    with pytest.raises(ErroreDati, match=r"PO1\.2: codice_visibile .* diverso dalla regola"):
        Catalogo(config_officina(config_da(_con_corso(dati_pilota, corso, tmp_path))))


def test_fonte_sconosciuta_ferma(dati_config):
    dati = copy.deepcopy(dati_config)
    dati["percorso"]["codice_visibile"]["fonte"] = "a_caso"
    with pytest.raises(ErroreConfigurazione, match="codice_visibile.fonte"):
        Catalogo(config_da(dati))


@pytest.mark.parametrize("lingua", ["it", "en"])
def test_api_porta_il_codice_ovunque_lo_studente_lo_vede(client_pilota, lingua):
    j = client_pilota.get(f"/api/officina/percorso?lingua={lingua}").json()
    o1 = next(a for a in j["anelli"] if a["numero"] == 1)
    codici = {s["pillola"]: s["codice"] for s in o1["spicchi"]}
    assert codici["PO1.N7"] == "O1 · 7"
    assert codici["PO1.4"] == ("O1 · Approfondimento D" if lingua == "it" else "O1 · Deep dive D")
    # nucleo prima, approfondimenti dopo (ordine del corso)
    fasce = [s["fascia"] for s in o1["spicchi"]]
    assert fasce == sorted(fasce, key=lambda f: f != "nucleo")
    # i motivi di chiusura portano il codice delle pillole che mancano
    motivi = [p for a in j["anelli"] for s in a["spicchi"] if s["si_apre_dopo"] for p in s["si_apre_dopo"]["pillole"]]
    assert motivi and all(re.fullmatch(r"O\d+ · .+", p["codice"]) for p in motivi)
    if j["consigliata"]["pillola"]:
        assert j["consigliata"]["codice"] == next(s["codice"] for a in j["anelli"] for s in a["spicchi"] if s["pillola"] == j["consigliata"]["pillola"])
    c = client_pilota.get(f"/api/officina/pillole/PO1.N7?lingua={lingua}").json()
    assert c["codice"] == "O1 · 7" and "codice_visibile" not in c
