"""Punti della scheda (decisione di France del 24/11/2026, MANDATO_PUNTEGGIO_SCHEDA_v01): ogni striscia vale punti
secondo l'esito dei due livelli (percorso.punti_striscia); spicchio superato se somma dei punti / (strisce x punteggio
massimo) >= percorso.soglia_superamento_spicchio. Livello 1 e Officina, compatibilita' con gli stati salvati."""
from __future__ import annotations

import copy
import itertools
import json
import typing
from fractions import Fraction

import pytest

from conftest import EMAIL, client_dentro_con, config_da, posizione
from corso.catalogo import Catalogo
from corso.config import RADICE_PROGETTO
from corso.errori import ErroreConfigurazione
from corso.motore import Motore, esito_striscia
from corso.officina import config_officina
from corso.stato import ESITI_STRISCIA, Archivio, EsitoStriscia, StatoStudente

SALUTE_ALTA = {"salute.iniziale": 100000, "salute.massima": 100000}  # nessuna convalescenza durante le prove
DECISIONE_FRANCE = {"l1_giusto_l2_giusto": 100, "l1_errato_l2_giusto": 50, "l1_giusto_l2_errato": 20,
                    "l1_errato_l2_errato": 0, "l2_non_posto": 0}


def dati_con(dati_config: dict, **modifiche) -> dict:
    dati = copy.deepcopy(dati_config)
    for percorso, valore in modifiche.items():
        nodo = dati
        *testa, ultima = percorso.split(".")
        for k in testa:
            nodo = nodo[k]
        if valore is None:
            del nodo[ultima]
        else:
            nodo[ultima] = valore
    return dati


def motore(dati_config, tmp_path, orologio, livello=1, **modifiche) -> Motore:
    cfg = config_da(dati_con(dati_config, **{**SALUTE_ALTA, **modifiche}))
    return Motore(Catalogo(config_officina(cfg) if livello == 2 else cfg), Archivio(tmp_path / f"s{livello}"), orologio)


def gioca_striscia(m: Motore, pid: str, esito: str) -> dict:
    """Risponde alla striscia in corso in modo da ottenere l'esito dato; restituisce l'esito finale della domanda."""
    m.domanda_spicchio(EMAIL, pid, "it")
    l1 = esito.startswith("l1_giusto")
    e1 = m.rispondi(EMAIL, posizione(m, EMAIL, l1), "it")
    if esito == "l2_non_posto":
        assert e1["prossimo"] != "livello2"
        return e1
    assert e1["prossimo"] == "livello2"
    return m.rispondi(EMAIL, posizione(m, EMAIL, esito.endswith("l2_giusto")), "it")


# ================================================================ configurazione


def test_default_della_decisione_di_france(dati_config):
    ps = dati_config["percorso"]["punti_striscia"]
    assert {e: ps[e] for e in ESITI_STRISCIA} == DECISIONE_FRANCE
    assert dati_config["percorso"]["soglia_superamento_spicchio"] == 0.7
    assert "24/11/2026" in ps["_why"] and "24/11/2026" in dati_config["percorso"]["_why_soglia"]
    for chiave in ("l2_non_posto", "esito_storico_sconosciuto", "decimali_percentuale"):
        assert ps[f"_why_{chiave}"]
    assert ps["esito_storico_sconosciuto"] in ESITI_STRISCIA and ps["decimali_percentuale"] == 0


def test_lo_schema_dello_stato_ha_gli_stessi_esiti():
    letterale = typing.get_args(typing.get_args(EsitoStriscia.model_fields["esito"].annotation)[0])
    assert tuple(letterale) == ESITI_STRISCIA


def test_officina_usa_la_stessa_regola_di_default(dati_config, tmp_path, orologio):
    m1 = motore(dati_config, tmp_path, orologio, 1)
    m2 = motore(dati_config, tmp_path, orologio, 2)
    assert m1.punti_striscia == m2.punti_striscia == DECISIONE_FRANCE
    assert m1.soglia_superamento == m2.soglia_superamento == Fraction(7, 10)


def test_officina_puo_avere_punti_propri_con_l_override(dati_config, tmp_path, orologio):
    over = copy.deepcopy(dati_config["officina"]["override_config"])
    over["percorso"]["punti_striscia"] = {"l1_errato_l2_giusto": 40}
    over["percorso"]["soglia_superamento_spicchio"] = 0.8
    m2 = motore(dati_config, tmp_path, orologio, 2, **{"officina.override_config": over})
    m1 = motore(dati_config, tmp_path, orologio, 1, **{"officina.override_config": over})
    assert m2.punti_striscia["l1_errato_l2_giusto"] == 40 and m2.soglia_superamento == Fraction(4, 5)
    assert m1.punti_striscia == DECISIONE_FRANCE and m1.soglia_superamento == Fraction(7, 10)


@pytest.mark.parametrize("modifica, messaggio", [
    ({"percorso.punti_striscia.l1_errato_l2_giusto": None}, "manca la chiave 'percorso.punti_striscia.l1_errato_l2_giusto'"),
    ({"percorso.punti_striscia.l2_non_posto": None}, "percorso.punti_striscia.l2_non_posto"),
    ({"percorso.punti_striscia.l1_giusto_l2_errato": -1}, "intero >= 0"),
    ({"percorso.punti_striscia.l1_giusto_l2_errato": 2.5}, "l1_giusto_l2_errato"),
    ({"percorso.punti_striscia.l1_giusto_l2_errato": True}, "intero >= 0"),
    ({"percorso.punti_striscia.l1_giusto_l2_giusto": 0, "percorso.punti_striscia.l1_errato_l2_giusto": 0,
      "percorso.punti_striscia.l1_giusto_l2_errato": 0}, "almeno un esito"),
    ({"percorso.punti_striscia.l1_bene": 3}, "chiavi sconosciute"),
    ({"percorso.punti_striscia": None}, "manca la chiave 'percorso.punti_striscia'"),
    ({"percorso.punti_striscia.esito_storico_sconosciuto": "pulito"}, "esito_storico_sconosciuto"),
    ({"percorso.punti_striscia.esito_storico_sconosciuto": None}, "esito_storico_sconosciuto"),
    ({"percorso.punti_striscia.decimali_percentuale": -1}, "decimali_percentuale"),
    ({"percorso.punti_striscia.decimali_percentuale": None}, "decimali_percentuale"),
    ({"percorso.soglia_superamento_spicchio": 0}, "maggiore di 0 e al massimo 1"),
    ({"percorso.soglia_superamento_spicchio": 1.2}, "maggiore di 0 e al massimo 1"),
    ({"percorso.soglia_superamento_spicchio": True}, "maggiore di 0 e al massimo 1"),
    ({"percorso.soglia_superamento_spicchio": "70%"}, "soglia_superamento_spicchio"),
])
def test_config_sbagliata_ferma_l_avvio(dati_config, tmp_path, orologio, modifica, messaggio):
    with pytest.raises(ErroreConfigurazione, match=messaggio.replace(".", r"\.").replace("(", r"\(")):
        motore(dati_config, tmp_path, orologio, **modifica)


def test_soglia_uno_intero_ammessa(dati_config, tmp_path, orologio):
    assert motore(dati_config, tmp_path, orologio, **{"percorso.soglia_superamento_spicchio": 1}).soglia_superamento == 1


# ================================================================ calcolo


@pytest.mark.parametrize("l1, l2, atteso", [
    (True, True, "l1_giusto_l2_giusto"), (False, True, "l1_errato_l2_giusto"),
    (True, False, "l1_giusto_l2_errato"), (False, False, "l1_errato_l2_errato"),
    (False, None, "l2_non_posto"), (True, None, "l2_non_posto"),
])
def test_esito_striscia_tutti_i_casi(l1, l2, atteso):
    assert esito_striscia(l1, l2) == atteso


@pytest.mark.parametrize("punti, massimi, atteso", [
    (70, 100, True), (69, 100, False), (700, 1000, True), (699, 1000, False), (350, 500, True), (340, 500, False),
    (100, 100, True), (0, 100, False), (490, 700, True), (480, 700, False),
])
def test_confine_del_70_per_cento_senza_errori_di_arrotondamento(dati_config, tmp_path, orologio, punti, massimi, atteso):
    assert motore(dati_config, tmp_path, orologio).supera_soglia(punti, massimi) is atteso


def test_confine_con_una_soglia_non_rappresentabile_in_binario(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"percorso.soglia_superamento_spicchio": 0.3})
    # 0.3 in virgola mobile e' un po' meno di 3/10: 3 su 10 supera, 2,9999 su 10 no
    assert m.supera_soglia(30, 100) is True and m.supera_soglia(29999, 100000) is False


@pytest.mark.parametrize("decimali, punti, possibili, atteso", [
    (0, 139, 200, 69), (1, 139, 200, 69.5), (0, 200, 300, 66), (1, 200, 300, 66.6), (2, 200, 300, 66.66),
    (0, 140, 200, 70), (0, 0, 100, 0), (0, 100, 100, 100),
])
def test_percentuale_mostrata_per_difetto(dati_config, tmp_path, orologio, decimali, punti, possibili, atteso):
    m = motore(dati_config, tmp_path, orologio, **{"percorso.punti_striscia.decimali_percentuale": decimali})
    assert m._percentuale(punti, possibili) == atteso


# ================================================================ nel motore, livello 1 e Officina


@pytest.mark.parametrize("livello, pid", [(1, "P1.3"), (2, "PO1.1")])
@pytest.mark.parametrize("esito", [e for e in ESITI_STRISCIA if e != "l2_non_posto"])
def test_punti_di_ogni_esito_registrati(dati_config, tmp_path, orologio, livello, pid, esito):
    m = motore(dati_config, tmp_path, orologio, livello)
    m.inizia_spicchio(EMAIL, pid)
    e = gioca_striscia(m, pid, esito)
    assert e["punti_striscia"] == {"esito": esito, "punti": DECISIONE_FRANCE[esito], "massimo": 100}
    assert e["striscia_pulita"] is (esito == "l1_giusto_l2_giusto")  # la striscia pulita resta quella di prima
    sp = e["spicchio"]
    assert sp["punti"] == DECISIONE_FRANCE[esito] and sp["punti_possibili_finora"] == 100
    assert sp["percentuale"] == DECISIONE_FRANCE[esito] and sp["punti_massimi"] == 100 * sp["strisce"]
    assert m.stato(EMAIL).spicchi[pid].esiti[0].esito == esito


def test_livello2_non_posto_per_config(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"domande.l2_dopo_l1_errata": False})
    m.inizia_spicchio(EMAIL, "P1.3")
    e = gioca_striscia(m, "P1.3", "l2_non_posto")
    assert e["punti_striscia"]["esito"] == "l2_non_posto" and e["punti_striscia"]["punti"] == 0


def test_livello2_non_posto_per_convalescenza(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"salute.iniziale": 100, "salute.massima": 100})
    m.inizia_spicchio(EMAIL, "P1.3")
    m.domanda_spicchio(EMAIL, "P1.3", "it")
    st = m.stato(EMAIL)
    st.salute = 1
    m.archivio.salva(st)
    e = m.rispondi(EMAIL, posizione(m, EMAIL, False), "it")
    assert e["prossimo"] == "debriefing" and e["punti_striscia"]["esito"] == "l2_non_posto"


def combinazione(n: int, bersaglio: int, sopra: bool) -> list[str]:
    """Esiti di n strisce con la somma piu' vicina al bersaglio: la piu' bassa >= bersaglio (sopra) o la piu' alta sotto."""
    migliore = None
    for conta in itertools.product(range(n + 1), repeat=3):
        if sum(conta) > n:
            continue
        esiti = (["l1_giusto_l2_giusto"] * conta[0] + ["l1_errato_l2_giusto"] * conta[1]
                 + ["l1_giusto_l2_errato"] * conta[2])
        esiti += ["l1_errato_l2_errato"] * (n - len(esiti))
        somma = sum(DECISIONE_FRANCE[x] for x in esiti)
        if (somma >= bersaglio) is not sopra:
            continue
        if migliore is None or abs(somma - bersaglio) < abs(migliore[0] - bersaglio):
            migliore = (somma, esiti)
    assert migliore is not None, "combinazione non trovata"
    return migliore[1]


@pytest.mark.parametrize("livello, pid", [(1, "P1.3"), (2, "PO1.1")])
@pytest.mark.parametrize("sopra", [True, False])
def test_spicchio_al_confine_della_soglia(dati_config, tmp_path, orologio, livello, pid, sopra):
    m = motore(dati_config, tmp_path, orologio, livello)
    n = m.inizia_spicchio(EMAIL, pid)["strisce"]
    bersaglio = n * 70  # 70% di n x 100
    esiti = combinazione(n, bersaglio, sopra)
    for x in esiti:
        e = gioca_striscia(m, pid, x)
    sp = e["spicchio"]
    punti = sum(DECISIONE_FRANCE[x] for x in esiti)
    assert e["spicchio_concluso"] and sp["punti"] == punti
    assert sp["stato"] == ("superato" if sopra else "non_superato")
    assert sp["percentuale"] == (punti * 100) // (n * 100)
    assert (sp["percentuale"] >= 70) is sopra  # lo schermo non dice 70% a chi non ha superato


def test_rimediare_con_il_livello2_puo_bastare(dati_config, tmp_path, orologio):
    """Con la regola nuova un livello 1 sbagliato non condanna lo spicchio: prima ogni striscia non pulita valeva 0."""
    m = motore(dati_config, tmp_path, orologio)
    n = m.inizia_spicchio(EMAIL, "P1.3")["strisce"]
    puliti = -(-(n * 70 - n * 50) // 50)  # strisce pulite che, con le altre recuperate al livello 2, arrivano al 70%
    esiti = ["l1_giusto_l2_giusto"] * puliti + ["l1_errato_l2_giusto"] * (n - puliti)
    for x in esiti:
        e = gioca_striscia(m, "P1.3", x)
    assert puliti / n < 0.7  # con la regola di prima (strisce pulite) non sarebbe passato
    assert e["spicchio"]["stato"] == "superato"


def test_assumi_superato_vale_punteggio_pieno(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"alpha.modalita_alpha": True})
    r = m.assumi_superato(EMAIL, "P1.3")
    assert r["spicchio"]["percentuale"] == 100 and r["spicchio"]["punti"] == r["spicchio"]["punti_massimi"]


def test_vista_spicchio_prima_di_rispondere(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    v = m.inizia_spicchio(EMAIL, "P1.3")
    assert v["punti"] == 0 and v["punti_possibili_finora"] == 0 and v["percentuale"] is None


# ================================================================ storico e compatibilita'


def stato_vecchio(m: Motore, pid: str, stato: str, esiti: list[dict], risposte: list[dict]) -> None:
    """Scrive uno stato come lo salvava il server prima del 24/11/2026 (esiti senza il campo 'esito')."""
    strisce = [x["domanda"] for x in esiti] or [d.id for d in m.cat.domande_erogabili(pid)][:3]
    grezzo = StatoStudente(email=EMAIL, seme="s", creato=m.adesso(), salute=100).model_dump(mode="json")
    grezzo["spicchi"] = {pid: {"pillola": pid, "tentativo": 1, "strisce": strisce, "indice": len(esiti),
                               "esiti": esiti, "stato": stato, "risposte": risposte}}
    m.archivio.salva(StatoStudente.model_validate(json.loads(json.dumps(grezzo))))


def test_spicchio_gia_superato_resta_superato(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    dids = [d.id for d in m.cat.domande_erogabili("P1.3")][:4]
    # 3 pulite su 4 (75%, superato con la regola di prima) e una senza risposte salvate
    esiti = [{"domanda": d, "concetto": "c", "pulito": i < 3, "danno": 0} for i, d in enumerate(dids)]
    stato_vecchio(m, "P1.3", "superato", esiti, [])
    vista = {s["pillola"]: s for a in m.vista_percorso(EMAIL, "it")["anelli"] for s in a["spicchi"]}
    assert vista["P1.3"]["stato"] == "superato"
    with pytest.raises(Exception, match="gia' superato"):
        m.inizia_spicchio(EMAIL, "P1.3")
    sp = m.stato(EMAIL).spicchi["P1.3"]
    assert [m.esito_registrato(sp, e) for e in sp.esiti] == ["l1_giusto_l2_giusto"] * 3 + ["l2_non_posto"]


def test_spicchio_vecchio_in_corso_ricostruito_dalle_risposte(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    a, b, c = [d.id for d in m.cat.domande_erogabili("P1.3")][:3]
    esiti = [{"domanda": x, "concetto": "c", "pulito": False, "danno": 1} for x in (a, b, c)]
    risposte = [
        {"domanda": a, "livello": 1, "ordine": ["x"], "scelta": "x", "corretta": False},
        {"domanda": a, "livello": 2, "ordine": ["x"], "scelta": "x", "corretta": True},
        {"domanda": b, "livello": 1, "ordine": ["x"], "scelta": "x", "corretta": True},
        {"domanda": b, "livello": 2, "ordine": ["x"], "scelta": "x", "corretta": False},
        {"domanda": c, "livello": 1, "ordine": ["x"], "scelta": "x", "corretta": False},
    ]
    stato_vecchio(m, "P1.3", "in_corso", esiti, risposte)
    sp = m.stato(EMAIL).spicchi["P1.3"]
    assert [m.esito_registrato(sp, e) for e in sp.esiti] == ["l1_errato_l2_giusto", "l1_giusto_l2_errato", "l2_non_posto"]
    assert m.punteggio_spicchio(sp)["punti"] == 70


def test_esito_storico_sconosciuto_dichiarato_in_config(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"percorso.punti_striscia.esito_storico_sconosciuto": "l1_errato_l2_giusto"})
    (a,) = [d.id for d in m.cat.domande_erogabili("P1.3")][:1]
    stato_vecchio(m, "P1.3", "in_corso", [{"domanda": a, "concetto": "c", "pulito": False, "danno": 0}], [])
    sp = m.stato(EMAIL).spicchi["P1.3"]
    assert m.punteggio_spicchio(sp)["punti"] == 50


# ================================================================ API e testi


def test_api_risposta_con_punti(dati_config, tmp_path, orologio):
    c = client_dentro_con(config_da(dati_con(dati_config, **SALUTE_ALTA)), tmp_path, orologio)
    assert c.post("/api/spicchi/P1.3/inizia").json()["percentuale"] is None
    c.get("/api/spicchi/P1.3/domanda?lingua=en")
    m = c.app.state.motore
    c.post("/api/risposta?lingua=en", json={"posizione": posizione(m, EMAIL, False)})
    e = c.post("/api/risposta?lingua=en", json={"posizione": posizione(m, EMAIL, True)}).json()
    assert e["punti_striscia"] == {"esito": "l1_errato_l2_giusto", "punti": 50, "massimo": 100}
    assert e["spicchio"]["percentuale"] == 50 and e["spicchio"]["soglia"] == 0.7


def test_testi_dei_punti_in_italiano_e_inglese():
    testi = json.loads((RADICE_PROGETTO / "config" / "interfaccia.json").read_text(encoding="utf-8"))
    chiavi = ["punti_su", "punti_striscia", "punti_scheda_finora"] + [f"punti_esito_{e}" for e in ESITI_STRISCIA]
    for k in chiavi:
        assert testi[k]["it"] and testi[k]["en"], k
    for k in [f"punti_esito_{e}" for e in ESITI_STRISCIA]:
        assert not any(ch.isdigit() for ch in testi[k]["it"] + testi[k]["en"]), "le frasi non citano i punti (config)"
    assert "puliti_su" not in testi
