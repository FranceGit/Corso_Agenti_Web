"""Cantiere V4 INTEGRAZIONE-2 (22/11/2026): livello 2 anche dopo un livello 1 sbagliato (A.3.3), prossima unita'
consigliata dell'Officina (percorso.consigliata.*), avviso del server vecchio (server.controllo_versione)."""
from __future__ import annotations

import copy
import json
import logging
import shutil
import subprocess

import pytest
from fastapi.testclient import TestClient

from conftest import EMAIL, client_dentro_con, config_da, posizione, rispondi_errore, striscia_pulita
from corso.app import TESTO_SERVER_VECCHIO, crea_app, js_server_vecchio
from corso.catalogo import Catalogo
from corso.errori import ErroreConfigurazione
from corso.motore import CRITERI_CONSIGLIATA, Motore
from corso.officina import config_officina
from corso.stato import Archivio


def dati_con(dati_config: dict, **modifiche) -> dict:
    dati = copy.deepcopy(dati_config)
    for percorso, valore in modifiche.items():
        nodo = dati
        *testa, ultima = percorso.split(".")
        for k in testa:
            nodo = nodo[k]
        nodo[ultima] = valore
    return dati


def motore(dati_config, tmp_path, orologio, livello=1, nome="s", **modifiche) -> Motore:
    cfg = config_da(dati_con(dati_config, **modifiche))
    return Motore(Catalogo(config_officina(cfg) if livello == 2 else cfg), Archivio(tmp_path / nome), orologio)


def inizia(m: Motore, pid: str) -> str:
    m.inizia_spicchio(EMAIL, pid)
    m.domanda_spicchio(EMAIL, pid, "it")
    return m.stato(EMAIL).in_corso.domanda


# ================================================================ A.3.3 livello 2 dopo un livello 1 sbagliato


def test_default_l2_dopo_l1_errata_e_motivato(dati_config):
    assert dati_config["domande"]["l2_dopo_l1_errata"] is True
    assert "A.3.3" in dati_config["domande"]["_why_l2_dopo_l1_errata"]


@pytest.mark.parametrize("livello, pid", [(1, "P1.3"), (2, "PO1.1")])
def test_l1_sbagliato_poi_l2_giusto_resta_errore(dati_config, tmp_path, orologio, livello, pid):
    m = motore(dati_config, tmp_path, orologio, livello)
    did = inizia(m, pid)
    concetto = m.cat.domanda(did).concetto_principale
    e1 = m.rispondi(EMAIL, posizione(m, EMAIL, False, "quasi"), "it")
    # livello 1: danno del suo distrattore, livello 2 in arrivo, nessun perche' (darebbe la risposta del livello 2)
    assert e1["corretta"] is False and e1["prossimo"] == "livello2" and e1["livello2"]["livello"] == 2
    assert "perche" not in e1 and e1["danno"] > 0 and "striscia_pulita" not in e1
    assert m.stato(EMAIL).in_corso.errore_precedente is True
    salute = e1["salute"]
    e2 = m.rispondi(EMAIL, posizione(m, EMAIL, True), "it")
    # livello 2 giusto: secondo riscontro (perche' del livello 2 e del livello 1), ma la striscia resta non pulita
    assert e2["corretta"] is True and e2["danno"] == 0 and e2["salute"] == salute
    assert e2["perche"] and e2["perche_livello1"] == m.cat.domanda(did).livello1.perche.it
    assert e2["striscia_pulita"] is False and e2["prossimo"] == "striscia_successiva"
    st = m.stato(EMAIL)
    assert [x.domanda for x in st.da_rivedere] == [did]  # la domanda torna nel ripasso
    assert st.padronanza[concetto].fallimenti_consecutivi == 1 and st.padronanza[concetto].puliti == 0
    assert [e.pulito for e in st.spicchi[pid].esiti] == [False]
    assert st.spicchi[pid].esiti[0].danno == e1["danno"]
    # memoria per «Domanda precedente» e riepilogo: le due risposte, livello 1 sbagliato e livello 2 giusto
    assert [(r.livello, r.corretta) for r in st.spicchi[pid].risposte] == [(1, False), (2, True)]


def test_l1_e_l2_sbagliati_sommano_i_danni(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    did = inizia(m, "P1.3")
    e1, e2 = rispondi_errore(m, EMAIL, "quasi", l2_giusta=False)
    assert e1["danno"] > 0 and e2["danno"] > 0
    assert e2["salute"] == 100 - e1["danno"] - e2["danno"]
    assert m.stato(EMAIL).spicchi["P1.3"].esiti[0].danno == e1["danno"] + e2["danno"]
    assert e2["perche_livello1"] and e2["striscia_pulita"] is False and m.stato(EMAIL).da_rivedere[0].domanda == did


def test_spicchio_con_tutti_i_livelli1_sbagliati_non_si_supera(dati_config, tmp_path, orologio):
    """Superamento: conta il passaggio pulito; un livello 2 giusto dopo un livello 1 sbagliato non lo e'."""
    m = motore(dati_config, tmp_path, orologio, **{"salute.iniziale": 100000, "salute.massima": 100000})
    m.inizia_spicchio(EMAIL, "P1.3")
    while True:
        m.domanda_spicchio(EMAIL, "P1.3", "it")
        _, e = rispondi_errore(m, EMAIL, "quasi")
        if e["prossimo"] != "striscia_successiva":
            break
    assert e["spicchio_concluso"] and e["spicchio"]["stato"] == "non_superato" and e["spicchio"]["puliti"] == 0


def test_se_l1_azzera_la_salute_niente_livello2(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    inizia(m, "P1.3")
    st = m.stato(EMAIL)
    st.salute = 1
    m.archivio.salva(st)
    e = m.rispondi(EMAIL, posizione(m, EMAIL, False, "errata"), "it")
    assert e["convalescenza"] is True and e["salute"] == 0
    assert e["prossimo"] == "debriefing" and "livello2" not in e and e["perche"]  # niente livello 2: perche' subito
    assert e["striscia_pulita"] is False and m.stato(EMAIL).in_corso is None


def test_ripasso_l1_sbagliato_poi_l2(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio)
    inizia(m, "P1.3")
    rispondi_errore(m, EMAIL, "poco")
    orologio.avanza(25)
    m.inizia_debriefing(EMAIL)
    m.domanda_debriefing(EMAIL, "it")
    e1 = m.rispondi(EMAIL, posizione(m, EMAIL, False), "it")
    assert e1["prossimo"] == "livello2" and e1["danno"] == 0 and "perche" not in e1  # nel ripasso nessun danno
    e2 = m.rispondi(EMAIL, posizione(m, EMAIL, True), "it")
    assert e2["prossimo"] == "debriefing_finito" and e2["recuperato"] == 0 and e2["perche_livello1"]
    assert m.stato(EMAIL).da_rivedere[0].gradino == 0  # livello 1 sbagliato: si riparte dal primo gradino


def test_l2_dopo_l1_errata_false_comportamento_benchmark(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, **{"domande.l2_dopo_l1_errata": False})
    inizia(m, "P1.3")
    e = m.rispondi(EMAIL, posizione(m, EMAIL, False, "quasi"), "it")
    assert e["prossimo"] == "striscia_successiva" and e["perche"] and e["striscia_pulita"] is False
    assert "livello2" not in e and "perche_livello1" not in e


def test_l2_dopo_l1_errata_tipo_controllato_all_avvio(dati_config, tmp_path, orologio):
    with pytest.raises(ErroreConfigurazione, match="l2_dopo_l1_errata"):
        motore(dati_config, tmp_path, orologio, **{"domande.l2_dopo_l1_errata": "si"})


def test_api_l1_sbagliato_poi_l2(dati_config, tmp_path, orologio):
    c = client_dentro_con(config_da(dati_config), tmp_path, orologio)
    assert c.post("/api/spicchi/P1.3/inizia").status_code == 200
    c.get("/api/spicchi/P1.3/domanda?lingua=en")
    m = c.app.state.motore
    e1 = c.post("/api/risposta?lingua=en", json={"posizione": posizione(m, EMAIL, False)}).json()
    assert e1["prossimo"] == "livello2" and "perche" not in e1 and e1["livello2"]["livello"] == 2
    e2 = c.post("/api/risposta?lingua=en", json={"posizione": posizione(m, EMAIL, True)}).json()
    assert e2["striscia_pulita"] is False and e2["perche_livello1"] and e2["prossimo"] == "striscia_successiva"


# ================================================================ prossima unita' consigliata


def consigliata_attesa(vista: dict, ordine: list[str]) -> str | None:
    """Regola scritta in modo indipendente dal motore: la prima pillola dell'ordine aperta allo studente (sbloccato),
    non superata e da fare (erogabile o gia' iniziata)."""
    sp = {s["pillola"]: s for a in vista["anelli"] for s in a["spicchi"]}
    for pid in ordine:
        s = sp[pid]
        if s["sbloccato"] and s["stato"] != "superato" and (s["erogabile"] or s["stato"] in ("in_corso", "non_superato")):
            return pid
    return None


def ordine_corso(m: Motore) -> list[str]:
    """Ordine del corso; PILOTA (percorso.consigliata.bonus_dopo_nucleo): prima tutte le pillole di nucleo, poi le bonus."""
    tutte = [p.id for mod in m.cat.corso.moduli for p in mod.pillole]
    return [x for x in tutte if m.cat.fascia(x) == "nucleo"] + [x for x in tutte if m.cat.fascia(x) == "bonus"]


def prime_due(m: Motore) -> tuple[str, str, str]:
    """Le prime due pillole del corso e il loro modulo (PILOTA: PO0.1, PO0.2 di O0; prima erano PO1.1, PO1.2 di O1)."""
    mod = m.cat.corso.moduli[0]
    return mod.pillole[0].id, mod.pillole[1].id, mod.id


def test_config_consigliata(dati_config):
    c = dati_config["percorso"]["consigliata"]
    assert c["attiva"] is False and c["criterio"] == "ordine_corso" and "_why" in c
    assert dati_config["officina"]["override_config"]["percorso"]["consigliata"] == {"attiva": True}
    cfg2 = config_officina(config_da(dati_config))
    assert cfg2.prendi("percorso", "consigliata", "attiva") is True
    assert cfg2.prendi("percorso", "consigliata", "criterio") == "ordine_corso"
    assert CRITERI_CONSIGLIATA == ("ordine_corso", "ordine_percorso")


@pytest.mark.parametrize("modifiche, atteso", [
    ({"percorso.consigliata": {"attiva": True, "criterio": "a_caso"}}, "percorso.consigliata.criterio 'a_caso' non prevista"),
    ({"percorso.consigliata": {"attiva": "si", "criterio": "ordine_corso"}}, "percorso.consigliata.attiva"),
    ({"percorso.consigliata": {"criterio": "ordine_corso"}}, "manca la chiave 'percorso.consigliata.attiva'"),
    ({"percorso.consigliata": {"attiva": True}}, "manca la chiave 'percorso.consigliata.criterio'"),
])
def test_consigliata_valori_controllati_all_avvio(dati_config, tmp_path, orologio, modifiche, atteso):
    with pytest.raises(ErroreConfigurazione, match=atteso):
        motore(dati_config, tmp_path, orologio, **modifiche)


def test_livello1_consigliata_spenta(dati_config, tmp_path, orologio):
    v = motore(dati_config, tmp_path, orologio).vista_percorso(EMAIL, "it")
    assert v["consigliata"] == {"attiva": False, "criterio": "ordine_corso", "pillola": None, "codice": None, "titolo": None,
                                "modulo": None, "titolo_modulo": None}


def test_officina_studente_nuovo_una_sola_consigliata_o1(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, 2, **{"alpha.modalita_alpha": False})
    v = m.vista_percorso(EMAIL, "it")
    c = v["consigliata"]
    prima, _, modulo = prime_due(m)
    assert c["attiva"] is True and c["pillola"] == prima and c["modulo"] == modulo
    assert c["titolo"] == m.cat.pillola(prima).titolo.it and c["titolo_modulo"] == m.cat.corso.moduli[0].titolo.it
    assert m.vista_percorso(EMAIL, "en")["consigliata"]["titolo"] == m.cat.pillola(prima).titolo.en
    # LOTTO 1 (23/11/2026): O3 e O4 non si aprono piu' da sole (PO3.N1 chiede PO2.N8, PO4.N1 chiede PO1.N8): lo studente
    # nuovo ha aperta solo la prima scheda, che e' la consigliata
    aperte = [s["pillola"] for a in v["anelli"] for s in a["spicchi"] if s["sbloccato"]]
    assert aperte == [prima] and c["pillola"] == consigliata_attesa(v, ordine_corso(m))
    # piu' pillole aperte (col nucleo di O0 e O1 superato: PO2.N1, PO4.N1 e gli approfondimenti di O1) ma una
    # (LOTTO 2, RIPRESA O6: PO6.1 non e' piu' fra le aperte: ora e' un approfondimento dopo PO6.N8, e PO6.N1 chiede PO2.N8)
    # sola consigliata, la prima in ordine O0 -> O10
    st = m.stato(EMAIL)
    st.storico_superati = sorted([f"PO0.{k}" for k in range(1, 9)] + [f"PO1.N{k}" for k in range(1, 9)])
    m.archivio.salva(st)
    v = m.vista_percorso(EMAIL, "it")
    aperte = [s["pillola"] for a in v["anelli"] for s in a["spicchi"] if s["sbloccato"]]
    assert {"PO2.N1", "PO4.N1"} <= set(aperte) and "PO3.N1" not in aperte and "PO6.N1" not in aperte
    # lo storico apre le pillole ma non le segna superate in questo giro: la consigliata resta la prima in ordine
    assert len(aperte) > 3 and v["consigliata"]["pillola"] == consigliata_attesa(v, ordine_corso(m)) == prima


def test_officina_consigliata_segue_l_ordine_mentre_si_supera(dati_config, tmp_path, orologio):
    """Superando sempre la consigliata, la sequenza segue l'ordine del corso O1 -> O10 e finisce con None."""
    m = motore(dati_config, tmp_path, orologio, 2, **{"alpha.modalita_alpha": True})
    viste = []
    for _ in range(len(ordine_corso(m)) + 1):
        v = m.vista_percorso(EMAIL, "it")
        c = v["consigliata"]
        assert c["pillola"] == consigliata_attesa(v, ordine_corso(m))
        if c["pillola"] is None:
            break
        viste.append(c["pillola"])
        m.assumi_superato(EMAIL, c["pillola"])
    assert viste == ordine_corso(m)  # con i dati di oggi l'ordine del corso e' anche un ordine di sblocco valido
    assert m.vista_percorso(EMAIL, "it")["consigliata"]["pillola"] is None


def test_consigliata_ignora_la_deroga_alpha(dati_config, tmp_path, orologio):
    """In alpha le pillole chiuse sono apribili (deroga), ma la consigliata e' sempre una pillola aperta davvero."""
    m = motore(dati_config, tmp_path, orologio, 2, **{"alpha.modalita_alpha": True})
    prima, seconda, _ = prime_due(m)
    m.assumi_superato(EMAIL, prima)
    m.inizia_spicchio(EMAIL, "PO10.1")  # chiusa: aperta solo per la deroga del collaudo
    v = m.vista_percorso(EMAIL, "it")
    assert v["sblocco"]["deroga_alpha"] is True
    c = v["consigliata"]["pillola"]
    s = {s["pillola"]: s for a in v["anelli"] for s in a["spicchi"]}
    assert s[c]["sbloccato"] is True and c == seconda


def test_consigliata_salta_le_pillole_in_preparazione(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, 2, **{"alpha.modalita_alpha": False})
    prima, seconda, _ = prime_due(m)
    for d in m.cat.domande_erogabili(prima):
        m.cat.motivi_non_erogabile[d.id] = ["resa non erogabile dalla prova"]
    v = m.vista_percorso(EMAIL, "it")
    s = {s["pillola"]: s for a in v["anelli"] for s in a["spicchi"]}
    assert s[prima]["stato"] == "in_preparazione"
    assert v["consigliata"]["pillola"] == consigliata_attesa(v, ordine_corso(m)) == seconda


def test_consigliata_pillola_iniziata_resta_consigliata(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, 2, **{"alpha.modalita_alpha": False})
    # LOTTO 1: serve una seconda pillola aperta oltre alla consigliata: col nucleo di O0 e O1 superato sono aperte
    # anche PO2.N1 e PO4.N1; la consigliata resta la prima in ordine
    st = m.stato(EMAIL)
    st.storico_superati = sorted([f"PO0.{k}" for k in range(1, 9)] + [f"PO1.N{k}" for k in range(1, 9)])
    m.archivio.salva(st)
    prima, _, _ = prime_due(m)
    assert m.vista_percorso(EMAIL, "it")["consigliata"]["pillola"] == prima
    m.inizia_spicchio(EMAIL, "PO4.N1")
    assert m.vista_percorso(EMAIL, "it")["consigliata"]["pillola"] == prima  # l'ordine del corso prevale
    m.inizia_spicchio(EMAIL, prima)
    assert m.vista_percorso(EMAIL, "it")["consigliata"]["pillola"] == prima


def test_consigliata_criterio_ordine_percorso(dati_config, tmp_path, orologio):
    m = motore(dati_config, tmp_path, orologio, 2, **{"alpha.modalita_alpha": False})
    m.consigliata_criterio = "ordine_percorso"  # stessa scelta della config, senza ricostruire il catalogo
    v = m.vista_percorso(EMAIL, "it")
    ordine = [s["pillola"] for a in v["anelli"] for s in a["spicchi"]]
    assert v["consigliata"]["criterio"] == "ordine_percorso"
    assert v["consigliata"]["pillola"] == consigliata_attesa(v, ordine)


def test_api_percorso_consigliata(dati_config, tmp_path, orologio):
    c = client_dentro_con(config_da(dati_con(dati_config, **{"alpha.modalita_alpha": True})), tmp_path, orologio)
    l1 = c.get("/api/percorso?lingua=it").json()["consigliata"]
    l2 = c.get("/api/officina/percorso?lingua=en").json()["consigliata"]
    assert l1["attiva"] is False and l1["pillola"] is None
    assert l2["attiva"] is True and l2["pillola"] == "PO0.1" and l2["modulo"] == "O0"  # PILOTA: O0 in testa


# ================================================================ server vecchio (server.controllo_versione)


def cfg_versione(dati_config, tmp_path, **cv):
    """Config con la shell in una copia temporanea (si puo' cambiare app.js dopo l'avvio) e altri_file temporanei."""
    webapp = tmp_path / "webapp"
    shutil.copytree(config_da(dati_config).percorso_file("cartella_webapp"), webapp)
    altro = tmp_path / "codice" / "modulo.py"
    altro.parent.mkdir()
    altro.write_text("x = 1\n", encoding="utf-8")
    dati = dati_con(dati_config, **{"percorsi_file.cartella_webapp": str(webapp)})
    dati["server"]["controllo_versione"].update({"altri_file": [str(altro.parent / "*.py")], **cv})
    return config_da(dati), webapp, altro


def test_config_controllo_versione(dati_config):
    cv = dati_config["server"]["controllo_versione"]
    assert cv["attivo"] is True and cv["altri_file"] == ["corso/*.py", "config/*.json"] and "_why" in cv
    interfaccia = json.loads((config_da(dati_config).percorso_file("interfaccia")).read_text(encoding="utf-8"))
    assert all(interfaccia[TESTO_SERVER_VECCHIO][l].strip() for l in dati_config["lingue"]["disponibili"])


def test_server_vecchio_dopo_un_cambio_di_app_js(dati_config, tmp_path, orologio, caplog):
    cfg, webapp, _ = cfg_versione(dati_config, tmp_path)
    c = TestClient(crea_app(cfg=cfg, cartella_stato=tmp_path / "st", orologio=orologio))
    r = c.get("/shell/app.js")
    assert r.status_code == 200 and r.text == (webapp / "app.js").read_text(encoding="utf-8")
    assert "x-corso-server-vecchio" not in r.headers
    # i file cambiano con il server acceso (aggiornamento del corso): il server e' ora di una versione precedente
    (webapp / "app.js").write_text((webapp / "app.js").read_text(encoding="utf-8") + "\n// versione nuova\n", encoding="utf-8")
    with caplog.at_level(logging.WARNING, logger="corso.app"):
        r = c.get("/shell/app.js")
        c.get("/shell/app.js")
    assert r.status_code == 200 and r.headers["x-corso-server-vecchio"] == "1"
    assert r.headers["content-type"].startswith("text/javascript")
    interfaccia = json.loads(cfg.percorso_file("interfaccia").read_text(encoding="utf-8"))
    for lingua in cfg.lingue():
        assert json.dumps(interfaccia[TESTO_SERVER_VECCHIO][lingua], ensure_ascii=False) in r.text
    assert "versione nuova" not in r.text
    assert sum("riavviare il server" in m for m in caplog.messages) == 1  # nel log una volta sola
    # le altre parti della shell e le API restano servite: l'avviso sta solo al posto di app.js
    assert c.get("/shell/app.css").status_code == 200 and c.get("/api/lingue").status_code == 200


def test_server_vecchio_dopo_un_cambio_del_codice_del_server(dati_config, tmp_path, orologio):
    cfg, _, altro = cfg_versione(dati_config, tmp_path)
    c = TestClient(crea_app(cfg=cfg, cartella_stato=tmp_path / "st", orologio=orologio))
    altro.write_text("x = 2\n", encoding="utf-8")
    assert c.get("/shell/app.js").headers.get("x-corso-server-vecchio") == "1"
    altro.write_text("x = 1\n", encoding="utf-8")  # tornato com'era all'avvio: di nuovo la shell vera
    assert "x-corso-server-vecchio" not in c.get("/shell/app.js").headers


def test_server_vecchio_file_cancellato(dati_config, tmp_path, orologio):
    cfg, _, altro = cfg_versione(dati_config, tmp_path)
    c = TestClient(crea_app(cfg=cfg, cartella_stato=tmp_path / "st", orologio=orologio))
    altro.unlink()
    assert c.get("/shell/app.js").headers.get("x-corso-server-vecchio") == "1"


def test_controllo_versione_spento(dati_config, tmp_path, orologio):
    cfg, webapp, _ = cfg_versione(dati_config, tmp_path, attivo=False)
    c = TestClient(crea_app(cfg=cfg, cartella_stato=tmp_path / "st", orologio=orologio))
    (webapp / "app.js").write_text("// cambiato\n", encoding="utf-8")
    r = c.get("/shell/app.js")
    assert "x-corso-server-vecchio" not in r.headers and r.text == "// cambiato\n"


def test_controllo_versione_schema_senza_file_ferma_l_avvio(dati_config, tmp_path, orologio):
    cfg, _, _ = cfg_versione(dati_config, tmp_path, altri_file=["nessuna_cartella/*.xyz"])
    with pytest.raises(ErroreConfigurazione, match="nessuna_cartella"):
        crea_app(cfg=cfg, cartella_stato=tmp_path / "st", orologio=orologio)


def test_controllo_versione_testo_mancante_ferma_l_avvio(dati_config, tmp_path, orologio):
    cfg, _, _ = cfg_versione(dati_config, tmp_path)
    interfaccia = json.loads(cfg.percorso_file("interfaccia").read_text(encoding="utf-8"))
    del interfaccia[TESTO_SERVER_VECCHIO]
    f = tmp_path / "interfaccia.json"
    f.write_text(json.dumps(interfaccia, ensure_ascii=False), encoding="utf-8")
    dati = copy.deepcopy(cfg._dati)
    dati["percorsi_file"]["interfaccia"] = str(f)
    with pytest.raises(ErroreConfigurazione, match=TESTO_SERVER_VECCHIO):
        crea_app(cfg=config_da(dati), cartella_stato=tmp_path / "st", orologio=orologio)


def test_modulo_dell_avviso_si_esegue_e_scrive_i_testi(tmp_path):
    """Il modulo mandato al posto di app.js gira davvero: con un documento finto, sostituisce #radice con l'avviso."""
    node = shutil.which("node")
    assert node, "serve node (gia' richiesto dalle prove tests_js)"
    js = js_server_vecchio({"it": "Riavvia «il server»", "en": "Restart the server"})
    prova = tmp_path / "prova.mjs"
    prova.write_text(
        "const figli = []; const radice = { replaceChildren: (...x) => figli.push(...x) };\n"
        "const crea = () => { const el = { attr: {}, figli: [], append(c) { this.figli.push(c); }, setAttribute(k, v) { this.attr[k] = v; } }; return el; };\n"
        "globalThis.document = { getElementById: (id) => (id === 'radice' ? radice : null), createElement: crea };\n"
        f"await import('data:text/javascript,' + encodeURIComponent({json.dumps(js)}));\n"
        "const s = figli[0];\n"
        "console.log(JSON.stringify({ id: s.id, classe: s.className, ruolo: s.attr.role, testi: s.figli.map((p) => p.textContent) }));\n",
        encoding="utf-8")
    uscita = subprocess.run([node, str(prova)], capture_output=True, text=True, timeout=60)
    assert uscita.returncode == 0, uscita.stderr
    esito = json.loads(uscita.stdout)
    assert esito == {"id": "server-vecchio", "classe": "scheda server-vecchio", "ruolo": "alert",
                     "testi": ["Riavvia «il server»", "Restart the server"]}
