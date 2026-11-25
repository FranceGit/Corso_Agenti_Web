"""V5 (regola di France del 25/11/2026, percorso.interruzione_anticipata): quando la soglia di superamento non e' piu'
raggiungibile nemmeno con tutte le domande rimaste giuste, la scheda si ferma subito, vale come non superata e mostra
che cosa ripassare (rimando alla lezione e perche' delle domande sbagliate, senza la risposta giusta con
domande.riscontro_dopo_errore = 'solo_perche'); il nuovo tentativo usa domande non ancora viste.
Interazioni: salute/convalescenza, bonus, ripasso distanziato, storico e sblocco, moduli superati (finale dell'Officina),
stati salvati prima del 25/11/2026, rotta HTTP."""
from __future__ import annotations

import copy

import pytest

from conftest import EMAIL, client_dentro_con, config_da, posizione
from corso.catalogo import Catalogo
from corso.errori import ErroreConfigurazione, ErroreFlusso
from corso.motore import Motore
from corso.officina import config_officina
from corso.stato import Archivio, EsitoStriscia, StatoSpicchio

SALUTE_ALTA = {"salute.iniziale": 100000, "salute.massima": 100000}  # nessuna convalescenza, salvo dove voluta
SBAGLIATA = "l1_errato_l2_errato"
GIUSTA = "l1_giusto_l2_giusto"


def dati_con(dati_config: dict, **modifiche) -> dict:
    dati = copy.deepcopy(dati_config)
    for percorso, valore in modifiche.items():
        nodo = dati
        *testa, ultima = percorso.split(".")
        for k in testa:
            nodo = nodo[k]
        nodo[ultima] = valore
    return dati


def motore(dati_config, tmp_path, orologio, livello=1, salute_alta=True, **modifiche) -> Motore:
    base = SALUTE_ALTA if salute_alta else {}
    cfg = config_da(dati_con(dati_config, **{**base, **modifiche}))
    return Motore(Catalogo(config_officina(cfg) if livello == 2 else cfg), Archivio(tmp_path / f"s{livello}"), orologio)


def gioca(m: Motore, pid: str, esito: str) -> dict:
    """Una striscia con l'esito dato (livello 2 sempre posto: domande.l2_dopo_l1_errata = true di default)."""
    m.domanda_spicchio(EMAIL, pid, "it")
    e1 = m.rispondi(EMAIL, posizione(m, EMAIL, esito.startswith("l1_giusto")), "it")
    if e1["prossimo"] != "livello2":
        return e1
    return m.rispondi(EMAIL, posizione(m, EMAIL, esito.endswith("l2_giusto")), "it")


def primo_erogabile(m: Motore, fascia: str | None = None) -> str:
    st = m.stato(EMAIL)
    for p in m.cat.corso.pillole():
        if fascia is not None and m.cat.fascia(p.id) != fascia:
            continue
        if m._strisce(st, p.id, 1).erogabile and m._chiusure(st)[p.id] is None:
            return p.id
    raise AssertionError(f"nessuno spicchio erogabile e aperto (fascia {fascia})")


def fino_all_interruzione(m: Motore, pid: str, esiti: list[str] | None = None) -> tuple[list[dict], dict]:
    """Gioca gli esiti dati, poi strisce sbagliate, fino alla fine della scheda; restituisce (tutti gli esiti, ultimo)."""
    m.inizia_spicchio(EMAIL, pid)
    coda = list(esiti or [])
    fatti = []
    while True:
        e = gioca(m, pid, coda.pop(0) if coda else SBAGLIATA)
        fatti.append(e)
        if e.get("spicchio_concluso") or e["prossimo"] == "debriefing":
            return fatti, e


def atteso_stop(m: Motore, punti: list[int], strisce: int) -> int | None:
    """Indice (da 1) della striscia dopo cui la formula ferma la scheda, o None se arriva alla fine."""
    massimo = m.punti_massimi_striscia
    for i in range(1, strisce):
        if (sum(punti[:i]) + massimo * (strisce - i)) * 10 < 7 * massimo * strisce:  # soglia di default 0.7
            return i
    return None


# ================================================================ configurazione


def test_config_di_default_con_why(dati_config):
    ia = dati_config["percorso"]["interruzione_anticipata"]
    assert ia["attiva"] is True and ia["voci_ripasso_massime"] == 5
    for chiave in ("_why", "_why_attiva", "_why_voci_ripasso_massime"):
        assert ia[chiave]
    assert "25/11/2026" in ia["_why"]
    # chiave per livello: l'Officina la dichiara di nuovo nel suo override (default si' per entrambi)
    assert dati_config["officina"]["override_config"]["percorso"]["interruzione_anticipata"] == {"attiva": True}


def test_regola_accesa_nei_due_livelli(dati_config, tmp_path, orologio):
    assert motore(dati_config, tmp_path, orologio, 1).interruzione_attiva is True
    assert motore(dati_config, tmp_path, orologio, 2).interruzione_attiva is True


@pytest.mark.parametrize("valore", [0, -1, True, "5"])
def test_voci_massime_non_valide_fermano_l_avvio(dati_config, tmp_path, orologio, valore):
    with pytest.raises(ErroreConfigurazione, match="voci_ripasso_massime"):
        motore(dati_config, tmp_path, orologio, **{"percorso.interruzione_anticipata.voci_ripasso_massime": valore})


def test_chiave_mancante_ferma_l_avvio(dati_config, tmp_path, orologio):
    dati = copy.deepcopy(dati_config)
    del dati["percorso"]["interruzione_anticipata"]["attiva"]
    with pytest.raises(ErroreConfigurazione, match="attiva"):
        Motore(Catalogo(config_da(dati)), Archivio(tmp_path / "s"), orologio)


def test_interruttore_non_booleano_ferma_l_avvio(dati_config, tmp_path, orologio):
    with pytest.raises(ErroreConfigurazione):
        motore(dati_config, tmp_path, orologio, **{"percorso.interruzione_anticipata.attiva": "si"})


# ================================================================ la formula (esempio di France)


def spicchio_finto(esiti: list[str], strisce: int) -> StatoSpicchio:
    return StatoSpicchio(pillola="X", tentativo=1, strisce=[f"D{i}" for i in range(strisce)], indice=len(esiti),
                         esiti=[EsitoStriscia(domanda=f"D{i}", concetto="c", pulito=e == GIUSTA, danno=0, esito=e)
                                for i, e in enumerate(esiti)])


def test_esempio_otto_domande_soglia_settanta(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    # servono 560 punti su 800: dopo 2 strisce a zero il massimo e' 600 (si continua), dopo 3 e' 500 (si ferma)
    assert m.soglia_irraggiungibile(spicchio_finto([SBAGLIATA] * 2, 8)) is False
    assert m.soglia_irraggiungibile(spicchio_finto([SBAGLIATA] * 3, 8)) is True
    # 20 + 0 + 0 = 20, massimo 20 + 500 = 520 < 560: ferma; 50 + 50 + 0 = 100 + 500 = 600: continua
    assert m.soglia_irraggiungibile(spicchio_finto(["l1_giusto_l2_errato", SBAGLIATA, SBAGLIATA], 8)) is True
    assert m.soglia_irraggiungibile(spicchio_finto(["l1_errato_l2_giusto", "l1_errato_l2_giusto", SBAGLIATA], 8)) is False
    # al limite esatto (560 raggiungibili) si continua: confronto esatto con le frazioni
    assert m.soglia_irraggiungibile(spicchio_finto(["l1_giusto_l2_errato", "l1_giusto_l2_errato", "l1_giusto_l2_errato"]
                                                   + [SBAGLIATA] * 0, 8)) is False  # 60 + 500 = 560
    # nessuna striscia rimasta: decide la conclusione normale, non l'interruzione
    assert m.soglia_irraggiungibile(spicchio_finto([SBAGLIATA] * 8, 8)) is False


# ================================================================ il flusso nel motore


def test_scheda_interrotta_appena_la_soglia_e_irraggiungibile(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    pid = primo_erogabile(m)
    fatti, ultimo = fino_all_interruzione(m, pid)
    st = m.stato(EMAIL)
    sp = st.spicchi[pid]
    assert len(fatti) == atteso_stop(m, [0] * len(sp.strisce), len(sp.strisce)) < len(sp.strisce)
    assert all(e["prossimo"] == "striscia_successiva" for e in fatti[:-1])
    assert ultimo["prossimo"] == "spicchio_interrotto" and ultimo["spicchio_concluso"] is True
    assert ultimo["risultato_percorso"] is None
    assert sp.stato == "non_superato" and sp.interrotto is True and sp.indice == len(fatti)
    assert ultimo["spicchio"]["stato"] == "non_superato" and ultimo["spicchio"]["interrotto"] is True
    # storico: le risposte restano, lo spicchio non e' superato, le domande sbagliate sono «da rivedere»
    assert len(sp.risposte) == 2 * len(fatti)
    assert pid not in st.storico_superati
    sbagliate = [e.domanda for e in sp.esiti]
    assert {x.domanda for x in st.da_rivedere} >= set(sbagliate)
    # nessuna domanda in corso: la verifica non si puo' proseguire
    assert st.in_corso is None
    with pytest.raises(ErroreFlusso, match="non e' in corso"):
        m.domanda_spicchio(EMAIL, pid, "it")
    # il percorso lo mostra come non superato e interrotto
    voce = next(s for a in m.vista_percorso(EMAIL, "it")["anelli"] for s in a["spicchi"] if s["pillola"] == pid)
    assert voce["stato"] == "non_superato" and voce["interrotto"] is True


def test_ripasso_senza_risposta_giusta_con_solo_perche(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    assert m.riscontro == "solo_perche"
    pid = primo_erogabile(m)
    fatti, ultimo = fino_all_interruzione(m, pid)
    r = ultimo["interruzione"]
    assert r["pillola"] == pid and r["riscontro_dopo_errore"] == "solo_perche"
    assert len(r["voci"]) == min(len(fatti), 5) and r["altre"] == len(fatti) - len(r["voci"])
    for v in r["voci"]:
        d = m.cat.domanda(v["domanda"])
        assert v["testo"] == d.livello1.domanda.it
        assert [L["livello"] for L in v["livelli"]] == [1, 2]
        for L in v["livelli"]:
            assert "risposta_giusta" not in L and L["corretta"] is False
            liv = d.livello1 if L["livello"] == 1 else d.livello2
            assert L["perche"] == liv.perche.it
            assert liv.corretta().testo.it not in str(v)  # la risposta giusta non compare da nessuna parte
        assert v["rimando"]["pillola"] == pid and v["rimando"]["tipo"] in ("segmento", "pillola_intera")
        if d.segmento_aiuto is not None:
            assert v["rimando"] == {"tipo": "segmento", "pillola": pid, "segmento": d.segmento_aiuto,
                                    **m.cat.riferimento_aiuto(d)}


def test_ripasso_in_inglese_dalla_rotta_del_motore(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    pid = primo_erogabile(m)
    fino_all_interruzione(m, pid)
    r = m.interruzione_spicchio(EMAIL, pid, "en")
    assert r["spicchio"]["interrotto"] is True and r["spicchio"]["pillola"] == pid
    for v in r["voci"]:
        d = m.cat.domanda(v["domanda"])
        assert v["testo"] == d.livello1.domanda.en


def test_con_opzione_e_perche_la_risposta_giusta_compare(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"domande.riscontro_dopo_errore": "opzione_e_perche"})
    pid = primo_erogabile(m)
    _, ultimo = fino_all_interruzione(m, pid)
    for v in ultimo["interruzione"]["voci"]:
        d = m.cat.domanda(v["domanda"])
        for L in v["livelli"]:
            liv = d.livello1 if L["livello"] == 1 else d.livello2
            assert L["risposta_giusta"] == liv.corretta().testo.it


def test_livello_giusto_senza_risposta_giusta_e_livello_non_posto(dati_config, tmp_path, orologio):
    """Livello 1 giusto e livello 2 sbagliato: il livello giusto e' segnato come tale; con l2_dopo_l1_errata = false
    il livello 2 mai posto non compare (il suo perche' spiegherebbe una risposta che puo' tornare)."""
    m = motore(dati_config, tmp_path, orologio, **{"domande.l2_dopo_l1_errata": False})
    pid = primo_erogabile(m)
    _, ultimo = fino_all_interruzione(m, pid, ["l1_giusto_l2_errato"])
    prima, seconda = ultimo["interruzione"]["voci"][:2]
    assert [(L["livello"], L["corretta"]) for L in prima["livelli"]] == [(1, True), (2, False)]
    assert [(L["livello"], L["corretta"]) for L in seconda["livelli"]] == [(1, False)]


def test_domanda_senza_segmento_d_aiuto_rimanda_alla_lezione_intera(dati_config, tmp_path, orologio, monkeypatch):
    """Una domanda che nel dato non dichiara segmento_aiuto: il ripasso rimanda alla lezione intera (come l'aiuto)."""
    m = motore(dati_config, tmp_path, orologio)
    pid = primo_erogabile(m)
    vera = m.cat.domanda
    monkeypatch.setattr(m.cat, "domanda", lambda did: vera(did).model_copy(update={"segmento_aiuto": None}))
    _, ultimo = fino_all_interruzione(m, pid)
    assert ultimo["interruzione"]["voci"]
    assert all(v["rimando"] == {"tipo": "pillola_intera", "pillola": pid} for v in ultimo["interruzione"]["voci"])


def test_voci_massime_e_altre(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"percorso.interruzione_anticipata.voci_ripasso_massime": 1})
    pid = primo_erogabile(m)
    fatti, ultimo = fino_all_interruzione(m, pid)
    r = ultimo["interruzione"]
    assert len(r["voci"]) == 1 and r["altre"] == len(fatti) - 1 >= 1
    assert r["voci"][0]["domanda"] == m.stato(EMAIL).spicchi[pid].esiti[0].domanda  # in ordine di risposta


def test_le_strisce_pulite_non_sono_nel_ripasso(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    pid = primo_erogabile(m)
    fatti, ultimo = fino_all_interruzione(m, pid, [GIUSTA])
    sp = m.stato(EMAIL).spicchi[pid]
    assert len(fatti) == atteso_stop(m, [100] + [0] * 20, len(sp.strisce))
    pulita = sp.esiti[0].domanda
    assert pulita not in [v["domanda"] for v in ultimo["interruzione"]["voci"]]
    assert ultimo["interruzione"]["altre"] + len(ultimo["interruzione"]["voci"]) == len(fatti) - 1


def test_regola_spenta_si_arriva_all_ultima_domanda(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"percorso.interruzione_anticipata.attiva": False})
    pid = primo_erogabile(m)
    fatti, ultimo = fino_all_interruzione(m, pid)
    sp = m.stato(EMAIL).spicchi[pid]
    assert len(fatti) == len(sp.strisce) and ultimo["prossimo"] == "spicchio_concluso"
    assert sp.stato == "non_superato" and sp.interrotto is False and "interruzione" not in ultimo
    with pytest.raises(ErroreFlusso, match="non e' stato interrotto"):
        m.interruzione_spicchio(EMAIL, pid, "it")


def test_mai_interrotta_finche_la_soglia_e_raggiungibile(dati_config, tmp_path, orologio):
    """Sequenze miste: si ferma esattamente dove la formula lo dice, mai prima."""
    sequenze = [["l1_errato_l2_giusto"] * 3, [GIUSTA, "l1_giusto_l2_errato", SBAGLIATA], [GIUSTA] * 2]
    for n, seq in enumerate(sequenze):
        m = motore(dati_config, tmp_path / str(n), orologio)
        pid = primo_erogabile(m)
        fatti, _ = fino_all_interruzione(m, pid, seq)
        sp = m.stato(EMAIL).spicchi[pid]
        punti = [m.punti_striscia[m.esito_registrato(sp, e)] for e in sp.esiti]
        atteso = atteso_stop(m, punti + [0] * len(sp.strisce), len(sp.strisce))
        assert len(fatti) == (atteso if atteso is not None else len(sp.strisce))
        assert sp.interrotto is (atteso is not None)


def test_superamento_normale_non_cambia(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    pid = primo_erogabile(m)
    sp_len = len(m._strisce(m.stato(EMAIL), pid, 1).domande)
    fatti, ultimo = fino_all_interruzione(m, pid, [GIUSTA] * sp_len)
    assert ultimo["prossimo"] == "spicchio_concluso" and ultimo["spicchio"]["stato"] == "superato"
    assert ultimo["spicchio"]["interrotto"] is False


# ================================================================ nuovo tentativo


def test_nuovo_tentativo_con_domande_non_viste(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    pid = primo_erogabile(m)
    fino_all_interruzione(m, pid)
    st = m.stato(EMAIL)
    vecchio = st.spicchi[pid]
    viste = vecchio.strisce
    # in coda tutte le strisce estratte nel tentativo interrotto, anche quelle mai poste (meccanismo invariato)
    assert m._viste_precedenti(st, pid, 2) == viste and vecchio.indice < len(viste)
    attese = m._strisce(st, pid, 2).domande
    nuovo = m.inizia_spicchio(EMAIL, pid)
    assert nuovo["tentativo"] == 2 and nuovo["risposte"] == 0 and nuovo["interrotto"] is False
    sp2 = m.stato(EMAIL).spicchi[pid]
    assert sp2.strisce == attese and sp2.interrotto is False
    # il ripasso dell'interruzione sparisce col nuovo tentativo
    with pytest.raises(ErroreFlusso, match="non e' stato interrotto"):
        m.interruzione_spicchio(EMAIL, pid, "it")


def test_senza_preferenza_non_viste_nessuna_vista(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"percorso.nuovo_tentativo_preferisce_non_viste": False})
    pid = primo_erogabile(m)
    fino_all_interruzione(m, pid)
    assert m._viste_precedenti(m.stato(EMAIL), pid, 2) == []


def test_interruzione_di_uno_spicchio_mai_interrotto(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    pid = primo_erogabile(m)
    with pytest.raises(ErroreFlusso, match="non e' stato interrotto"):
        m.interruzione_spicchio(EMAIL, pid, "it")


# ================================================================ interazioni


def test_stato_salvato_prima_del_25_11_resta_leggibile():
    vecchio = {"pillola": "P1.3", "tentativo": 1, "strisce": ["a", "b"], "indice": 2, "esiti": [], "stato": "non_superato"}
    assert StatoSpicchio.model_validate(vecchio).interrotto is False


def test_salute_a_zero_vale_il_flusso_di_convalescenza(dati_config, tmp_path, orologio):
    """Se l'errore che rende la soglia irraggiungibile azzera anche la salute, si va prima al debriefing; la scheda
    risulta comunque interrotta e il ripasso si riapre dopo (rotta dell'interruzione)."""
    m = motore(dati_config, tmp_path, orologio)  # salute altissima: nessuna convalescenza prima del punto voluto
    pid = primo_erogabile(m)
    m.inizia_spicchio(EMAIL, pid)
    n = len(m.stato(EMAIL).spicchi[pid].strisce)
    stop = atteso_stop(m, [0] * n, n)
    for _ in range(stop - 1):
        assert gioca(m, pid, SBAGLIATA)["prossimo"] == "striscia_successiva"
    st = m.stato(EMAIL)
    st.salute = 1  # il prossimo errore la azzera
    m.archivio.salva(st)
    e = gioca(m, pid, SBAGLIATA)
    st = m.stato(EMAIL)
    sp = st.spicchi[pid]
    assert st.convalescenza is True and e["prossimo"] == "debriefing" and e["spicchio_concluso"] is True
    assert sp.interrotto is True and sp.stato == "non_superato" and "interruzione" in e
    assert m.interruzione_spicchio(EMAIL, pid, "it")["voci"]
    with pytest.raises(ErroreFlusso, match="convalescenza"):
        m.inizia_spicchio(EMAIL, pid)


def test_bonus_nessun_punto_per_lo_spicchio_interrotto(dati_config, tmp_path, orologio):
    libero = {"officina.override_config.percorso.politica_sblocco": "libero",
              "officina.override_config.percorso.moduli_aperti_dopo_tutti": []}  # un approfondimento subito aperto
    m = motore(dati_config, tmp_path, orologio, 2, **libero)
    pid = primo_erogabile(m, "bonus")
    prima = m.punti_bonus(m.stato(EMAIL))
    fatti, ultimo = fino_all_interruzione(m, pid, [GIUSTA])
    st = m.stato(EMAIL)
    assert ultimo["prossimo"] == "spicchio_interrotto"
    dopo = m.punti_bonus(st)
    # la sola striscia pulita conta (una volta), lo spicchio interrotto non porta i punti dello spicchio superato
    assert st.bonus_domande_pulite == [st.spicchi[pid].esiti[0].domanda]
    assert dopo != prima
    assert pid not in st.storico_superati


def test_officina_moduli_e_finale_non_avanzano(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, 2)
    pid = primo_erogabile(m, "nucleo")
    modulo = next(mo.id for mo in m.cat.corso.moduli if pid in [p.id for p in mo.pillole])
    _, ultimo = fino_all_interruzione(m, pid)
    assert ultimo["prossimo"] == "spicchio_interrotto"
    assert m.moduli_superati(EMAIL)[modulo] is False
    assert pid not in m.superati_storico(m.stato(EMAIL))


# ================================================================ rotta HTTP


def test_rotta_http_dell_interruzione(dati_config, tmp_path, orologio):
    cfg = config_da(dati_con(dati_config, **SALUTE_ALTA))
    c = client_dentro_con(cfg, tmp_path, orologio)
    percorso = c.get("/api/percorso?lingua=it").json()
    pid = next(s["pillola"] for a in percorso["anelli"] for s in a["spicchi"] if s["erogabile"] and s["sbloccato"])
    r = c.get(f"/api/spicchi/{pid}/interruzione?lingua=it")
    assert r.status_code >= 400 and r.json()["errore"] == "nessuna_interruzione"
    assert c.post(f"/api/spicchi/{pid}/inizia").status_code == 200
    while True:
        assert c.get(f"/api/spicchi/{pid}/domanda?lingua=it").status_code == 200
        e = None
        for _ in range(2):
            e = c.post("/api/risposta?lingua=it", json={"posizione": sbagliata_http(c, pid)}).json()
            if e.get("prossimo") != "livello2":
                break
        if e.get("spicchio_concluso"):
            break
    assert e["prossimo"] == "spicchio_interrotto"
    r = c.get(f"/api/spicchi/{pid}/interruzione?lingua=en")
    assert r.status_code == 200 and r.json()["spicchio"]["interrotto"] is True and r.json()["voci"]


def sbagliata_http(c, pid: str) -> int:
    """Posizione di un'opzione sbagliata della domanda in corso (letta dallo stato del motore dell'app)."""
    m = c.app.state.motore
    return posizione(m, EMAIL, False)
