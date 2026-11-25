"""I due finali dell'Officina (LOTTO 3, nucleo di O10; corso/finale.py; config officina.finali).

Pieno = nuclei superati + esercizi guidati richiesti completati + progetto pratico superato; ridotto = tutto tranne il
progetto pratico («Corso teorico completo — progetto pratico finale non eseguito»); altrimenti quanto manca. Testi ed
etichette dalla config; errori di configurazione fermano l'avvio; senza esercizi il pieno non si raggiunge e la vista lo
dichiara.
"""
from __future__ import annotations

import copy

import pytest

from conftest import EMAIL, client_dentro_con, config_da
from corso.catalogo import Catalogo
from corso.errori import ErroreConfigurazione
from corso.finale import Finale
from corso.guidati import EserciziGuidati
from corso.motore import Motore
from corso.officina import config_officina
from corso.stato import Archivio


def costruisci(dati: dict, tmp_path, orologio, superati=None):
    cfg = config_da(dati)
    cat = Catalogo(config_officina(cfg))
    m = Motore(cat, Archivio(tmp_path / "s"), orologio)
    g = EserciziGuidati(cfg, cat, m)
    return Finale(cfg, cat, m, g, superati), m, g


def teoria_completa(m: Motore, g: EserciziGuidati, finale: Finale, guidati=True) -> None:
    """Tutti i moduli superati per equivalenza dello storico (le pillole di prima di ogni anello) e, se richiesto, gli
    esercizi guidati del finale completati."""
    st = m.stato(EMAIL)
    st.storico_superati = sorted({p for _, pillole in m.equivalenze for p in pillole})
    if guidati:
        st.guidati = {eid: [p.id for p in g.esercizi[eid].passi] for eid in finale.guidati_richiesti}
    m.archivio.salva(st)


def test_studente_nuovo_nessun_finale(dati_config, tmp_path, orologio):
    f, m, g = costruisci(dati_config, tmp_path, orologio, lambda email: set())
    v = f.stato(EMAIL, "it")
    testi = dati_config["officina"]["finali"]["in_corso"]
    assert v["tipo"] is None and v["etichetta"] == testi["etichetta"]["it"]
    assert v["teoria"]["completa"] is False and v["teoria"]["moduli_superati"] == 0
    assert v["teoria"]["guidati_totali"] == len(f.guidati_richiesti)
    assert f.guidati_richiesti == ["o10_tappa1_fondamenta", "o10_tappa2_strumenti", "o10_tappa3_versioni", "o10_tappa4_difese", "o10_consegna"]
    assert str(v["teoria"]["moduli_totali"]) in v["testo"] and "{" not in v["testo"]
    assert v["pratico"] == {"esercizio": dati_config["officina"]["esercizi_per_unita"]["O10"], "disponibile": True, "superato": False}


def test_teoria_completa_senza_pratico_finale_ridotto_e_con_pratico_pieno(dati_config, tmp_path, orologio):
    numero = dati_config["officina"]["esercizi_per_unita"]["O10"]
    superati: set[int] = set()
    f, m, g = costruisci(dati_config, tmp_path, orologio, lambda email: superati)
    teoria_completa(m, g, f)
    v = f.stato(EMAIL, "en")
    testi = dati_config["officina"]["finali"]
    assert v["tipo"] == "ridotto" and v["etichetta"] == testi["ridotto"]["etichetta"]["en"]
    assert str(numero) in v["testo"] and v["teoria"]["completa"] and v["teoria"]["guidati_mancanti"] == []
    assert f.stato(EMAIL, "it")["etichetta"] == "Corso teorico completo — progetto pratico finale non eseguito"
    superati.add(numero)
    v = f.stato(EMAIL, "it")
    assert v["tipo"] == "pieno" and v["etichetta"] == testi["pieno"]["etichetta"]["it"] and v["pratico"]["superato"]


def test_gli_esercizi_guidati_contano_per_il_finale_teorico(dati_config, tmp_path, orologio):
    f, m, g = costruisci(dati_config, tmp_path, orologio, lambda email: {16})
    teoria_completa(m, g, f, guidati=False)
    v = f.stato(EMAIL, "it")
    assert v["tipo"] is None and v["teoria"]["guidati_completati"] == 0
    assert v["teoria"]["guidati_mancanti"] == f.guidati_richiesti
    st = m.stato(EMAIL)
    st.guidati = {eid: [p.id for p in g.esercizi[eid].passi] for eid in f.guidati_richiesti[:-1]}
    st.guidati[f.guidati_richiesti[-1]] = [g.esercizi[f.guidati_richiesti[-1]].passi[0].id]  # a metà: non conta
    m.archivio.salva(st)
    v = f.stato(EMAIL, "it")
    assert v["tipo"] is None and v["teoria"]["guidati_mancanti"] == [f.guidati_richiesti[-1]]


def test_senza_esercizi_il_pieno_non_si_raggiunge_e_lo_dice(dati_config, tmp_path, orologio):
    f, m, g = costruisci(dati_config, tmp_path, orologio, None)
    teoria_completa(m, g, f)
    v = f.stato(EMAIL, "it")
    assert v["tipo"] == "ridotto" and v["pratico"] == {"esercizio": 16, "disponibile": False, "superato": False}


def test_tutto_il_nucleo_chiede_anche_gli_esercizi_guidati_degli_altri_anelli(dati_config, tmp_path, orologio):
    dati = copy.deepcopy(dati_config)
    dati["officina"]["finali"]["guidati_richiesti"] = "tutto_il_nucleo"
    f, m, g = costruisci(dati, tmp_path, orologio, lambda email: set())
    assert "o9_agente_al_sicuro" in f.guidati_richiesti and "o10_consegna" in f.guidati_richiesti
    assert len(f.guidati_richiesti) > 5


@pytest.mark.parametrize("modifica, errore", [
    (lambda f: f.update(guidati_richiesti="qualcuno"), "guidati_richiesti 'qualcuno' non previsto"),
    (lambda f: f["ridotto"].pop("testo"), r"finali\.ridotto\.testo: serve un testo"),
    (lambda f: f["pieno"]["etichetta"].pop("en"), r"finali\.pieno\.etichetta: manca il testo 'en'"),
    (lambda f: f["pieno"]["testo"].update(it="Bravo {nome}"), r"segnaposto sconosciuti \['nome'\]"),
    (lambda f: f.pop("in_corso"), "in_corso"),
])
def test_configurazione_sbagliata_ferma_l_avvio(dati_config, tmp_path, orologio, modifica, errore):
    dati = copy.deepcopy(dati_config)
    modifica(dati["officina"]["finali"])
    with pytest.raises(ErroreConfigurazione, match=errore):
        costruisci(dati, tmp_path, orologio, lambda email: set())


def test_unita_finale_senza_esercizio_ferma_l_avvio(dati_config, tmp_path, orologio):
    dati = copy.deepcopy(dati_config)
    dati["officina"]["esercizi_per_unita"]["O10"] = None
    with pytest.raises(ErroreConfigurazione, match="non ha un esercizio numerato"):
        costruisci(dati, tmp_path, orologio, lambda email: set())


def test_nessun_esercizio_guidato_da_richiedere_ferma_l_avvio(dati_config, tmp_path, orologio):
    dati = copy.deepcopy(dati_config)
    dati["officina"]["unita_progetto_finale"] = "O0"  # O0 non ha esercizi guidati
    dati["officina"]["esercizi_per_unita"]["O0"] = 6
    with pytest.raises(ErroreConfigurazione, match="nessun esercizio guidato di nucleo"):
        costruisci(dati, tmp_path, orologio, lambda email: set())


def test_rotta_del_finale(dati_config, tmp_path, orologio):
    c = client_dentro_con(config_da(dati_config), tmp_path, orologio)
    r = c.get("/api/officina/finale?lingua=it")
    assert r.status_code == 200, r.text
    v = r.json()
    assert v["tipo"] is None and v["pratico"]["disponibile"] is True and v["pratico"]["superato"] is False
    assert c.get("/api/officina/finale?lingua=fr").status_code == 400
    # il progetto pratico superato si legge dagli esercizi dell'Officina (tentativi del correttore)
    finale = c.app.state.finale_officina
    assert finale.esercizi_superati(EMAIL) == set()
