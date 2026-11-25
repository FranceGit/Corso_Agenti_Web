"""PILOTA: fascia nucleo/bonus, superamento del modulo col solo nucleo, punti bonus, consigliata, compatibilita' con i
progressi salvati, fonti mai al browser, glossario, cornice con un'unita' senza esercizio (dati: pilota_dati, cioe' le
schede vere di O0 e O1 copiate in una cartella temporanea)."""
from __future__ import annotations

import copy
import json

import pytest
from fastapi.testclient import TestClient

import pilota_dati
from conftest import EMAIL, config_da, striscia_pulita
from corso.app import crea_app
from corso.catalogo import Catalogo
from corso.errori import ErroreConfigurazione, ErroreDati
from corso.motore import Motore
from corso.officina import config_officina
from corso.stato import Archivio
from corso.vocabolario import Vocabolario


@pytest.fixture
def dati_pilota(tmp_path, dati_config) -> dict:
    return pilota_dati.prepara(tmp_path, dati_config)


def motore_l2(dati: dict, tmp_path, orologio, sub="stato") -> Motore:
    cfg = config_da(dati)
    cfg2 = config_officina(cfg)
    return Motore(Catalogo(cfg2), Archivio(tmp_path / sub), orologio, vocabolario=Vocabolario.da_config(cfg))


def supera(m: Motore, pid: str) -> None:
    """Supera davvero lo spicchio rispondendo giusto (livello 1 e 2) a ogni striscia."""
    m.inizia_spicchio(EMAIL, pid)
    while True:
        e = striscia_pulita(m, EMAIL, pid)
        if e["prossimo"] != "striscia_successiva":
            assert e["spicchio"]["stato"] == "superato"
            return


# ---------------------------------------------------------------- fascia nei dati e nel catalogo


def test_fascia_predefinita_esplicita_e_pillole_bonus(dati_pilota, tmp_path, orologio):
    m = motore_l2(dati_pilota, tmp_path, orologio)
    assert {pid: m.cat.fascia(pid) for pid in pilota_dati.BONUS_O1} == {pid: "bonus" for pid in pilota_dati.BONUS_O1}
    # LOTTO 3 (NUCLEO O10): tutte le pillole dichiarano la fascia; il default di config vale per una pillola che non la dice
    assert all("fascia" in p for p in json.loads(open(dati_pilota["officina"]["file_corso"], encoding="utf-8").read())["moduli"][-1]["pillole"])
    # LOTTO 1: in O3, O4, O5 la fascia e' scritta nei dati, come in O1 e O2; LOTTO 2 (RIPRESA O6): anche in O6
    for u in (3, 4, 5, 6, 7, 8, 9, 10):  # LOTTO 2 (RIPRESA O7, O8): anche in O7 e O8; LOTTO 3: O9 e O10
        assert m.cat.nucleo(f"O{u}") == [f"PO{u}.N{k}" for k in range(1, 9)]
        assert [m.cat.fascia(f"PO{u}.{k}") for k in range(1, 5)] == ["bonus"] * 4
    # V5: in O2 la fascia e' scritta nei dati, come in O1
    assert m.cat.nucleo("O2") == [f"PO2.N{k}" for k in range(1, 9)]
    assert [m.cat.fascia(f"PO2.{k}") for k in range(1, 5)] == ["bonus"] * 4
    assert m.cat.nucleo("O1") == list(pilota_dati.NUCLEO_O1)
    assert m.cat.nucleo("O0") == list(pilota_dati.PILLOLE_O0)


def senza_fascia(dati: dict, pid: str) -> dict:
    """LOTTO 3: nessuna pillola dei dati veri e' piu' senza fascia; la prova la toglie da una copia del corso."""
    f = dati["officina"]["file_corso"]
    corso = json.loads(open(f, encoding="utf-8").read())
    for m in corso["moduli"]:
        for p in m["pillole"]:
            if p["id"] == pid:
                del p["fascia"]
    open(f, "w", encoding="utf-8").write(json.dumps(corso, ensure_ascii=False))
    return dati


def test_fascia_predefinita_vale_per_la_pillola_che_non_la_dice(dati_pilota, tmp_path, orologio):
    m = motore_l2(senza_fascia(dati_pilota, "PO10.N1"), tmp_path, orologio)
    assert m.cat.fascia("PO10.N1") == "nucleo"  # dal default di config (una scheda di nucleo: il codice resta «O10 · 1»)


def test_senza_fascia_e_senza_default_errore_che_nomina_la_pillola(dati_pilota):
    dati = copy.deepcopy(senza_fascia(dati_pilota, "PO10.N1"))
    del dati["percorso"]["fascia_predefinita"]
    with pytest.raises(ErroreConfigurazione, match=r"pillola PO10\.N1 senza 'fascia'.*fascia_predefinita"):
        Catalogo(config_officina(config_da(dati)))


def test_fascia_predefinita_non_prevista(dati_config):
    dati = copy.deepcopy(dati_config)
    dati["percorso"]["fascia_predefinita"] = "facoltativa"
    with pytest.raises(ErroreConfigurazione, match="fascia_predefinita 'facoltativa' non prevista"):
        Catalogo(config_da(dati))


def test_una_bonus_fra_i_prerequisiti_ferma_l_avvio(dati_pilota, tmp_path):
    corso = json.loads(open(dati_pilota["officina"]["file_corso"], encoding="utf-8").read())
    assert corso["moduli"][2]["pillole"][0]["id"] == "PO2.N1"
    corso["moduli"][2]["pillole"][0]["prerequisiti"] = ["PO1.2"]  # PO2.N1 dopo una bonus
    f = tmp_path / "corso_rotto.json"
    f.write_text(json.dumps(corso), encoding="utf-8")
    dati = copy.deepcopy(dati_pilota)
    dati["officina"]["file_corso"] = str(f)
    with pytest.raises(ErroreDati, match=r"PO2\.N1: prerequisiti bonus \['PO1\.2'\]"):
        Catalogo(config_officina(config_da(dati)))


def test_config_vera_officina_solo_nucleo_e_livello1_tutte(cfg):
    assert config_officina(cfg).prendi("percorso", "superamento", "modulo") == "solo_nucleo"
    assert cfg.prendi("percorso", "superamento", "modulo") == "tutte"


# ---------------------------------------------------------------- superamento, consigliata, O10, punti bonus


def test_modulo_superato_col_solo_nucleo_e_bonus_non_blocca(dati_pilota, tmp_path, orologio):
    m = motore_l2(dati_pilota, tmp_path, orologio)
    for pid in pilota_dati.NUCLEO_O0_O1:
        supera(m, pid)
    v = m.vista_percorso(EMAIL, "it")
    moduli = {x["id"]: x for x in v["moduli"]}
    assert moduli["O0"]["superato"] and moduli["O1"]["superato"]
    assert (moduli["O1"]["pillole_nucleo"], moduli["O1"]["pillole_bonus"]) == (len(pilota_dati.NUCLEO_O1), len(pilota_dati.BONUS_O1)) == (8, 4)
    spicchi = {s["pillola"]: s for a in v["anelli"] for s in a["spicchi"]}
    # le bonus restano aperte, da fare, e non tengono chiusa O2 (la sua prima scheda dipende dal nucleo di O1)
    assert all(spicchi[b]["fascia"] == "bonus" and spicchi[b]["sbloccato"] for b in pilota_dati.BONUS_O1)
    assert spicchi["PO2.N1"]["sbloccato"]
    # V5: gli approfondimenti di O2 si aprono dopo il nucleo di O2 (PO2.N8), non prima
    assert not spicchi["PO2.1"]["sbloccato"] and [x["id"] for x in spicchi["PO2.1"]["si_apre_dopo"]["pillole"]] == ["PO2.N8"]
    # la consigliata non propone una bonus finche' c'e' nucleo da fare
    assert v["consigliata"]["fascia"] == "nucleo"
    assert v["consigliata"]["pillola"] not in pilota_dati.BONUS_O1


def test_consigliata_propone_la_bonus_solo_senza_nucleo_da_fare(dati_pilota, tmp_path, orologio):
    dati = copy.deepcopy(dati_pilota)
    # un corso dove il solo nucleo e' O0: tolti tutti gli altri moduli tranne O1
    corso = json.loads(open(dati["officina"]["file_corso"], encoding="utf-8").read())
    corso["moduli"] = corso["moduli"][:2]
    kg = json.loads(open(dati["officina"]["file_knowledge_graph"], encoding="utf-8").read())
    tenute = {p["id"] for m in corso["moduli"] for p in m["pillole"]}
    kg["nodi"] = [dict(n, pillole=[p for p in n["pillole"] if p in tenute]) for n in kg["nodi"]]
    kg["nodi"] = [n for n in kg["nodi"] if n["pillole"]]
    ids = {n["id"] for n in kg["nodi"]}
    kg["archi"] = [a for a in kg["archi"] if a["da"] in ids and a["a"] in ids]
    lez = tmp_path / "lez_ridotte"
    lez.mkdir()
    for f in (tmp_path / "lezioni").glob("*.json"):
        if json.loads(f.read_text(encoding="utf-8"))["pillola"] in tenute:
            (lez / f.name).write_text(f.read_text(encoding="utf-8"), encoding="utf-8")
    for nome, d in (("file_corso", corso), ("file_knowledge_graph", kg)):
        f = tmp_path / f"{nome}_ridotto.json"
        f.write_text(json.dumps(d), encoding="utf-8")
        dati["officina"][nome] = str(f)
    dati["officina"]["cartella_lezioni"] = str(lez)
    dati["officina"]["override_config"]["percorso"]["moduli_aperti_dopo_tutti"] = []
    # nel corso ridotto restano O0 e O1: le equivalenze degli altri moduli (O2, dal V5) non hanno piu' il loro modulo
    sup = dati["officina"]["override_config"]["percorso"]["superamento"]
    sup["equivalenze_storico"] = [e for e in sup["equivalenze_storico"] if e["modulo"] in ("O0", "O1")]
    assert len(sup["equivalenze_storico"]) == 2
    m = motore_l2(dati, tmp_path, orologio)
    for pid in pilota_dati.NUCLEO_O0_O1:
        supera(m, pid)
    v = m.vista_percorso(EMAIL, "it")
    assert v["consigliata"]["pillola"] == "PO1.1" and v["consigliata"]["fascia"] == "bonus"
    # percorso completo col solo nucleo: il record c'e' gia'
    assert m.stato(EMAIL).percorsi_completati == 1
    dati["percorso"]["consigliata"]["bonus_dopo_nucleo"] = False
    m2 = motore_l2(dati, tmp_path, orologio)
    assert m2.vista_percorso(EMAIL, "it")["consigliata"]["pillola"] is None


def test_o10_guarda_solo_il_nucleo(dati_pilota, tmp_path, orologio):
    m = motore_l2(dati_pilota, tmp_path, orologio)
    st = m.stato(EMAIL)
    tutte = [p.id for mo in m.cat.corso.moduli if mo.id != "O10" for p in mo.pillole]
    st.storico_superati = sorted(pid for pid in tutte if m.cat.fascia(pid) == "nucleo")
    m.archivio.salva(st)
    chiusure = m._chiusure(m.stato(EMAIL))
    assert chiusure["PO10.N1"] is None or chiusure["PO10.N1"]["moduli"] == []  # LOTTO 3: la prima scheda di O10


def test_punti_bonus_separati_mai_sottratti_e_una_volta_per_domanda(dati_pilota, tmp_path, orologio):
    m = motore_l2(dati_pilota, tmp_path, orologio)
    for pid in pilota_dati.NUCLEO_O0_O1:
        supera(m, pid)
    assert m.vista_percorso(EMAIL, "it")["punti_bonus"]["punti"] == 0  # il nucleo non da' punti bonus
    supera(m, "PO1.1")
    pb = m.vista_percorso(EMAIL, "it")["punti_bonus"]
    pulite = len(m.stato(EMAIL).bonus_domande_pulite)
    assert pulite > 0
    # V5: gli approfondimenti erano 8 (4 di O1 + 4 di O2); LOTTO 1: 20 (4 per ognuna delle unita' O1-O5); LOTTO 2 (RIPRESA O6): 24
    # LOTTO 2 (RIPRESA O7): 28; (RIPRESA O8): 32; LOTTO 3 (RIPRESA O9): 36; (NUCLEO O10): 40
    assert pb == {"attivo": True, "punti": pulite * 1 + 5, "pillole_bonus": 40, "pillole_bonus_superate": 1}
    m.ricomincia(EMAIL)  # un nuovo giro non toglie punti
    assert m.vista_percorso(EMAIL, "it")["punti_bonus"]["punti"] == pb["punti"]


def test_punti_bonus_spenti_e_valori_non_validi(dati_pilota, tmp_path, orologio):
    dati = copy.deepcopy(dati_pilota)
    dati["punteggio"]["bonus"]["attivo"] = False
    assert motore_l2(dati, tmp_path, orologio).vista_percorso(EMAIL, "it")["punti_bonus"]["punti"] == 0
    dati["punteggio"]["bonus"]["punti_per_domanda_pulita"] = -1
    with pytest.raises(ErroreConfigurazione, match="punti_per_domanda_pulita deve essere un intero >= 0"):
        motore_l2(dati, tmp_path, orologio)


def test_superamento_non_previsto(dati_pilota, tmp_path, orologio):
    dati = copy.deepcopy(dati_pilota)
    dati["officina"]["override_config"]["percorso"]["superamento"]["modulo"] = "meta"
    with pytest.raises(ErroreConfigurazione, match="superamento.modulo 'meta' non prevista"):
        motore_l2(dati, tmp_path, orologio)


@pytest.mark.parametrize("voce, errore", [
    ({"modulo": "O99", "pillole": ["PO1.1"]}, "modulo 'O99' inesistente"),
    ({"modulo": "O1", "pillole": ["PO1.9"]}, r"pillole inesistenti \['PO1\.9'\]"),
    ({"modulo": "O1", "pillole": []}, "lista non vuota"),
    ({"modulo": "O1"}, "esattamente le chiavi"),
])
def test_equivalenze_controllate_all_avvio(dati_pilota, tmp_path, orologio, voce, errore):
    dati = copy.deepcopy(dati_pilota)
    dati["officina"]["override_config"]["percorso"]["superamento"]["equivalenze_storico"] = [voce]
    with pytest.raises(ErroreConfigurazione, match=errore):
        motore_l2(dati, tmp_path, orologio)


# ---------------------------------------------------------------- compatibilita' con i progressi salvati


def test_chi_ha_superato_o1_con_le_4_pillole_di_prima_non_rifa_nulla(dati_config, dati_pilota, tmp_path, orologio):
    """Lo studente supera PO1.1-PO1.4 con i dati di oggi; arrivano O0 e la scheda di nucleo nuova: O1 resta superato,
    O2 resta aperta, la consigliata non gli chiede di rifare O1 e lo stato salvato si legge senza migrazioni."""
    oggi = copy.deepcopy(dati_config)
    oggi["officina"]["override_config"]["percorso"]["moduli_aperti_dopo_tutti"] = ["O10"]
    m_oggi = motore_l2(oggi, tmp_path, orologio, sub="stato_comune")
    for pid in pilota_dati.BONUS_O1:
        supera(m_oggi, pid)
    assert m_oggi.vista_percorso(EMAIL, "it")["moduli"][0]["superato"]
    # stesso archivio, dati nuovi: la config vera estende l'equivalenza di O1 anche a O0 (PILOTA-INTEGRAZIONE, da ratificare)
    dati = copy.deepcopy(dati_pilota)
    assert {"modulo": "O0", "pillole": list(pilota_dati.BONUS_O1)} in \
        dati["officina"]["override_config"]["percorso"]["superamento"]["equivalenze_storico"]
    m = motore_l2(dati, tmp_path, orologio, sub="stato_comune")
    v = m.vista_percorso(EMAIL, "it")
    moduli = {x["id"]: x for x in v["moduli"]}
    spicchi = {s["pillola"]: s for a in v["anelli"] for s in a["spicchi"]}
    assert moduli["O0"]["superato"] and moduli["O1"]["superato"]
    for pid in pilota_dati.NUCLEO_O0_O1:
        assert spicchi[pid]["stato"] == "superato" and spicchi[pid]["per_equivalenza"]
    assert spicchi["PO2.N1"]["sbloccato"]
    assert v["consigliata"]["modulo"] not in ("O0", "O1")
    # le 4 pillole di prima restano superate (ora bonus) e danno i loro punti bonus
    assert all(spicchi[b]["stato"] == "superato" for b in pilota_dati.BONUS_O1)
    assert v["punti_bonus"]["pillole_bonus_superate"] == 4


def test_chi_aveva_superato_le_4_lezioni_di_prima_di_o2_non_rifa_il_nucleo_nuovo(dati_config, tmp_path, orologio):
    """V5 (23/11/2026): O2 e' riscritto (8 schede di nucleo PO2.N1-PO2.N8; PO2.1-PO2.4 tengono l'id e diventano
    approfondimenti). Chi le aveva superate tutte e quattro trova O2 superato, le schede nuove «per equivalenza» e le
    unita' che chiedono PO2.N8 (dal LOTTO 1: PO3.N1, PO5.N1, PO7.2, PO10.1) non restano chiuse per colpa di O2. Chi ne aveva superate solo
    tre no: l'equivalenza chiede tutte le pillole dell'elenco."""
    vecchie = [f"PO2.{k}" for k in range(1, 5)]
    assert {"modulo": "O2", "pillole": vecchie} in dati_config["officina"]["override_config"]["percorso"]["superamento"]["equivalenze_storico"]
    for sub, superate, atteso in (("tutte", vecchie, True), ("tre", vecchie[:3], False)):
        m = motore_l2(dati_config, tmp_path, orologio, sub=f"eq_o2_{sub}")
        st = m.stato(EMAIL)
        st.storico_superati = sorted(list(pilota_dati.NUCLEO_O0_O1) + superate)
        m.archivio.salva(st)
        v = m.vista_percorso(EMAIL, "it")
        moduli = {x["id"]: x for x in v["moduli"]}
        spicchi = {s["pillola"]: s for a in v["anelli"] for s in a["spicchi"]}
        assert moduli["O2"]["superato"] is atteso, sub
        for k in range(1, 9):
            s = spicchi[f"PO2.N{k}"]
            assert s["per_equivalenza"] is atteso and (s["stato"] == "superato") is atteso, (sub, k)
        # prerequisito PO2.N8: dal LOTTO 1 lo chiedono le prime schede di nucleo di O3 e O5 (PO5.1 ora chiede PO5.N8)
        assert spicchi["PO5.N1"]["sbloccato"] is atteso and spicchi["PO3.N1"]["sbloccato"] is atteso, sub
        assert spicchi["PO5.1"]["sbloccato"] is False, sub
        # le lezioni di prima, ora approfondimenti, restano aperte (gia' superate nello storico: non si richiudono mai)
        assert all(spicchi[p]["sbloccato"] and spicchi[p]["fascia"] == "bonus" for p in superate)
        assert spicchi["PO2.N1"]["sbloccato"]  # in entrambi i casi O2 e' aperta: il nucleo di O1 e' nello storico
        if atteso:
            assert v["consigliata"]["modulo"] != "O2"


@pytest.mark.parametrize("unita", [3, 4, 5])
def test_lotto1_chi_aveva_superato_le_4_lezioni_di_prima_ha_l_anello_superato(dati_config, tmp_path, orologio, unita):
    """LOTTO 1 (23/11/2026): O3, O4, O5 riscritti come O2. Chi aveva superato tutte e quattro le lezioni di prima trova
    l'unita' superata e le 8 schede nuove «per equivalenza»; con tre su quattro no."""
    vecchie = [f"PO{unita}.{k}" for k in range(1, 5)]
    assert {"modulo": f"O{unita}", "pillole": vecchie} in dati_config["officina"]["override_config"]["percorso"]["superamento"]["equivalenze_storico"]
    for sub, superate, atteso in (("tutte", vecchie, True), ("tre", vecchie[:3], False)):
        m = motore_l2(dati_config, tmp_path, orologio, sub=f"eq_o{unita}_{sub}")
        st = m.stato(EMAIL)
        st.storico_superati = sorted(list(pilota_dati.NUCLEO_O0_O1) + [f"PO2.N{k}" for k in range(1, 9)] + superate)
        m.archivio.salva(st)
        v = m.vista_percorso(EMAIL, "it")
        moduli = {x["id"]: x for x in v["moduli"]}
        spicchi = {s["pillola"]: s for a in v["anelli"] for s in a["spicchi"]}
        assert moduli[f"O{unita}"]["superato"] is atteso, sub
        for k in range(1, 9):
            s = spicchi[f"PO{unita}.N{k}"]
            assert s["per_equivalenza"] is atteso and (s["stato"] == "superato") is atteso, (sub, k)
        assert all(spicchi[p]["sbloccato"] and spicchi[p]["fascia"] == "bonus" for p in superate)
        assert spicchi[f"PO{unita}.N1"]["sbloccato"]


def test_senza_equivalenza_il_nucleo_nuovo_resta_da_fare(dati_config, dati_pilota, tmp_path, orologio):
    m_oggi = motore_l2(dati_config, tmp_path, orologio, sub="s2")
    supera(m_oggi, "PO1.1")
    dati = copy.deepcopy(dati_pilota)
    dati["officina"]["override_config"]["percorso"]["superamento"]["equivalenze_storico"] = []
    m = motore_l2(dati, tmp_path, orologio, sub="s2")
    v = m.vista_percorso(EMAIL, "it")
    spicchi = {s["pillola"]: s for a in v["anelli"] for s in a["spicchi"]}
    assert spicchi[pilota_dati.NUOVA_O1]["stato"] == "da_iniziare" and not spicchi[pilota_dati.NUOVA_O1]["per_equivalenza"]
    assert spicchi["PO1.1"]["stato"] == "superato"


# ---------------------------------------------------------------- API: fonti mai al browser, glossario, cornice


@pytest.fixture
def client_pilota(dati_pilota, tmp_path, orologio) -> TestClient:
    c = TestClient(crea_app(config_da(dati_pilota), orologio, cartella_stato=tmp_path / "stato_api"))
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": "DEMO-AGENTI"}).status_code == 200
    return c


def _chiavi(valore) -> set[str]:
    if isinstance(valore, dict):
        return set(valore) | {k for v in valore.values() for k in _chiavi(v)}
    if isinstance(valore, list):
        return {k for v in valore for k in _chiavi(v)}
    return set()


@pytest.mark.parametrize("pid", ["PO0.2", "PO1.N8"])
def test_le_fonti_non_arrivano_mai_al_browser(client_pilota, dati_pilota, pid):
    from pathlib import Path
    corso = json.loads(open(dati_pilota["officina"]["file_corso"], encoding="utf-8").read())
    pillola = next(p for m in corso["moduli"] for p in m["pillole"] if p["id"] == pid)
    lez = next(d for f in Path(dati_pilota["officina"]["cartella_lezioni"]).glob("*.json")
               if (d := json.loads(f.read_text(encoding="utf-8")))["pillola"] == pid)
    # la tracciatura c'e' davvero nei file (pillola e lezione): il server la toglie
    sigle = set(pillola["fonti"]) | {s for v in lez["fonti"] for s in v["fonti"]}
    assert pillola["fonti"] and lez["fonti"] and sigle
    for lingua in ("it", "en"):
        r = client_pilota.get(f"/api/officina/pillole/{pid}?lingua={lingua}")
        assert r.status_code == 200
        j = r.json()
        assert "fonti" not in _chiavi(j)
        assert not [s for s in sigle if s in r.text]  # nemmeno le sigle della pillola e della lezione
        assert j["fascia"] == "nucleo" and j["lezione"]["segmenti"][0]["prova_tu"]["fai"]


def test_glossario_solo_termini_gia_introdotti_e_nella_lingua_chiesta(client_pilota):
    g1 = client_pilota.get("/api/officina/pillole/PO0.1?lingua=it").json()["glossario"]
    assert "finestra" not in {x["id"] for x in g1}  # la introduce proprio PO0.1: non e' ancora «gia' introdotta»
    g2 = client_pilota.get("/api/officina/pillole/PO0.2?lingua=it").json()["glossario"]
    voce = next(x for x in g2 if x["id"] == "finestra")
    assert voce["definizione"].startswith("Una delle quattro zone") and voce["forme"]
    g2en = client_pilota.get("/api/officina/pillole/PO0.2?lingua=en").json()["glossario"]
    voce_en = next(x for x in g2en if x["id"] == "finestra")
    assert voce_en["definizione"].startswith("One of the four areas") and voce_en["forme"] == [r"\bwindows?\b"]
    # una bonus vede tutto il nucleo del suo modulo e dei moduli prima
    g_bonus = client_pilota.get("/api/officina/pillole/PO1.1?lingua=it").json()["glossario"]
    assert {"finestra", "file"} <= {x["id"] for x in g_bonus}


def test_glossario_assente_nel_livello_1(cfg, tmp_path, orologio):
    m = Motore(Catalogo(cfg), Archivio(tmp_path / "l1"), orologio)
    assert m.contenuto_pillola(EMAIL, "P1.1", "it")["glossario"] == []


def test_termine_introdotto_ignoto_ferma_l_avvio(dati_pilota, tmp_path, orologio):
    corso = json.loads(open(dati_pilota["officina"]["file_corso"], encoding="utf-8").read())
    corso["moduli"][0]["pillole"][0]["termini_introdotti"] = ["parola_che_non_esiste"]
    f = tmp_path / "corso_termine.json"
    f.write_text(json.dumps(corso), encoding="utf-8")
    dati = copy.deepcopy(dati_pilota)
    dati["officina"]["file_corso"] = str(f)
    with pytest.raises(ErroreConfigurazione, match=r"PO0\.1: termini_introdotti \['parola_che_non_esiste'\]"):
        motore_l2(dati, tmp_path, orologio)


def test_percorso_api_con_o0_prima_di_o1(client_pilota):
    j = client_pilota.get("/api/officina/percorso?lingua=it").json()
    assert [x["id"] for x in j["moduli"]][:2] == ["O0", "O1"]
    assert j["anelli"][0]["numero"] == 0 and {s["modulo"] for s in j["anelli"][0]["spicchi"]} == {"O0"}
    assert j["superamento_modulo"] == "solo_nucleo"
    cornice = client_pilota.get("/api/officina/cornice?lingua=en").json()
    u0 = cornice["unita"][0]
    assert (u0["id"], u0["consegna"], u0["esercizio"], u0["pezzo_progetto"]) == ("O0", None, None, None)
    livelli = client_pilota.get("/api/livelli?lingua=it").json()["livelli"][1]["unita"]
    assert livelli[0]["id"] == "O0" and livelli[0]["esercizio"] is None


def test_cornice_consegna_e_esercizio_devono_concordare(dati_pilota, tmp_path, orologio):
    dati = copy.deepcopy(dati_pilota)
    dati["officina"]["esercizi_per_unita"]["O0"] = 7
    with pytest.raises(ErroreConfigurazione, match="consegna nulla ma esercizio 7"):
        crea_app(config_da(dati), orologio, cartella_stato=tmp_path / "s3")
    dati["officina"]["esercizi_per_unita"]["O0"] = "sette"
    with pytest.raises(ErroreConfigurazione, match="intero o null"):
        crea_app(config_da(dati), orologio, cartella_stato=tmp_path / "s4")


def test_pezzo_progetto_nullo_solo_senza_tappa(dati_pilota, tmp_path, orologio):
    cornice = json.loads(open(dati_pilota["officina"]["file_cornice"], encoding="utf-8").read())
    next(u for u in cornice["unita"] if u["id"] == "O2")["pezzo_progetto"] = None
    f = tmp_path / "cornice_rotta.json"
    f.write_text(json.dumps(cornice), encoding="utf-8")
    dati = copy.deepcopy(dati_pilota)
    dati["officina"]["file_cornice"] = str(f)
    with pytest.raises(ErroreConfigurazione, match="unita' O2, pezzo_progetto nullo"):
        crea_app(config_da(dati), orologio, cartella_stato=tmp_path / "s5")


def test_id_di_pillola_con_n_solo_nel_livello_2_e_numero_del_modulo(dati_pilota):
    from corso.modello import Corso
    corso = json.loads(open(dati_pilota["officina"]["file_corso"], encoding="utf-8").read())
    Corso.model_validate(corso)
    sbagliato = copy.deepcopy(corso)
    sbagliato["moduli"][1]["pillole"][0]["id"] = "PO11.N1"  # sta in O1 (LOTTO 3: anche PO10.N1 esiste gia': sarebbe un doppione)
    for d in sbagliato["moduli"][1]["pillole"][0]["domande"]:
        d["pillola"] = "PO11.N1"
    with pytest.raises(ValueError, match="sta nel modulo O1 ma il numero non coincide"):
        Corso.model_validate(sbagliato)
