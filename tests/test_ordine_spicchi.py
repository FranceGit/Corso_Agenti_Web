"""B11 di France (23/11/2026): nell'Officina l'ordine delle pillole dentro un anello segue la numerazione del corso
(percorso.ordine_spicchi = 'corso' via officina.override_config), sempre nel rispetto dei prerequisiti; il Livello 1
resta con l'ordine personale dal seme. Le domande restano personali (anti-memorizzazione)."""
from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest

from corso.catalogo import Catalogo
from corso.errori import ErroreConfigurazione
from corso.officina import config_officina
from corso.percorsi import genera_anelli, genera_strisce
from tests.conftest import config_da

SEMI = [f"seme-{i}" for i in range(40)]


@pytest.fixture(scope="module")
def catalogo_officina():
    dati = json.loads((Path(__file__).resolve().parents[1] / "config" / "piattaforma.json").read_text(encoding="utf-8"))
    return Catalogo(config_officina(config_da(dati)))


def test_config_vera_officina_ordine_corso_livello1_seme(cfg):
    assert cfg.prendi("percorso", "ordine_spicchi", tipo=str) == "seme"
    assert config_officina(cfg).prendi("percorso", "ordine_spicchi", tipo=str) == "corso"


def test_officina_anello_2_nell_ordine_della_numerazione(catalogo_officina):
    """Il caso di France: PO2.3 e PO2.4 dipendevano entrambe da PO2.2; prima si mostrava PO2.4 prima di PO2.3.
    V5: O2 ha 8 schede di nucleo e i 4 approfondimenti, che dipendono TUTTI dalla sola PO2.N8 (un approfondimento non
    puo' essere prerequisito di un altro): l'ordine A, B, C, D lo garantisce la numerazione, per ogni studente."""
    assert [catalogo_officina.pillola(f"PO2.{k}").prerequisiti for k in range(1, 5)] == [["PO2.N8"]] * 4
    for seme in SEMI:
        anelli = {a.numero: a.spicchi for a in genera_anelli(catalogo_officina, seme)}
        assert anelli[2] == [f"PO2.N{k}" for k in range(1, 9)] + ["PO2.1", "PO2.2", "PO2.3", "PO2.4"], seme


def test_officina_ogni_anello_segue_i_dati_e_uguale_per_tutti(catalogo_officina):
    attesi = {}
    for m in catalogo_officina.corso.moduli:
        attesi.setdefault(m.anello, []).extend(p.id for p in m.pillole)
    primo = None
    for seme in SEMI:
        ordini = {a.numero: a.spicchi for a in genera_anelli(catalogo_officina, seme)}
        primo = primo or ordini
        assert ordini == primo, "con 'corso' l'ordine non dipende dallo studente"
    for numero, membri in attesi.items():
        # i dati sono gia' in un ordine compatibile con i prerequisiti: l'ordine e' esattamente quello dei dati
        assert primo[numero] == membri, numero
    # O1: prima le 8 schede di nucleo, poi i 4 approfondimenti
    assert primo[1][:8] == [f"PO1.N{k}" for k in range(1, 9)] and primo[1][8:] == ["PO1.1", "PO1.2", "PO1.3", "PO1.4"]
    assert primo[2][:8] == [f"PO2.N{k}" for k in range(1, 9)] and primo[2][8:] == ["PO2.1", "PO2.2", "PO2.3", "PO2.4"]


def test_ordine_corso_rispetta_i_prerequisiti_se_la_numerazione_non_li_segue(catalogo_officina):
    """Se un prerequisito viene dopo nella numerazione, vince il prerequisito (mai un ordine impossibile)."""
    cat = copy.copy(catalogo_officina)
    corso = catalogo_officina.corso.model_copy(deep=True)
    o2 = next(m for m in corso.moduli if m.id == "O2")
    p3 = next(p for p in o2.pillole if p.id == "PO2.3")
    p3.prerequisiti = ["PO2.4"]
    cat.corso = corso
    cat.pillola = lambda pid: next(p for m in corso.moduli for p in m.pillole if p.id == pid)
    spicchi = {a.numero: a.spicchi for a in genera_anelli(cat, "x")}[2]
    assert spicchi.index("PO2.4") < spicchi.index("PO2.3")
    assert spicchi == [f"PO2.N{k}" for k in range(1, 9)] + ["PO2.1", "PO2.2", "PO2.4", "PO2.3"]


def test_le_domande_restano_personali_con_ordine_corso(catalogo_officina):
    estratte = {tuple(genera_strisce(catalogo_officina, "PO1.N1", s, 1).domande) for s in SEMI}
    assert len(estratte) > 1, "l'ordine delle pillole e' comune, le domande no"


def test_ordine_spicchi_sconosciuto_ferma(dati_config):
    dati = copy.deepcopy(dati_config)
    dati["percorso"]["ordine_spicchi"] = "alfabetico"
    with pytest.raises(ErroreConfigurazione, match="ordine_spicchi"):
        genera_anelli(Catalogo(config_da(dati)), "x")
