"""Cornice del Livello 2 e presentazione: GET /api/officina/cornice e GET /api/presentazione (PIANO §2.3-§2.4).

La cornice di prova e' costruita qui dal corso vero (stessi id, stesso ordine), cosi' le prove non dipendono dai
testi del pacchetto contenuti; le tappe attese si ricalcolano nel test dai prerequisiti del corso (mai scritte a mano).
"""
from __future__ import annotations

import copy
import json
import logging
import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from conftest import client_dentro_con, config_da
from corso.app import crea_app
from corso.catalogo import Catalogo
from corso.config import RADICE_PROGETTO
from corso.cornice import (
    CHIAVI_PRESENTAZIONE, Cornice, carica_presentazione, deriva_tappe, senza_chiavi_interne, unita_senza_tappa,
)
from corso.errori import ErroreConfigurazione
from corso.modello import Corso
from corso.officina import config_officina


def corso_l2(dati_config: dict) -> dict:
    return json.loads((RADICE_PROGETTO / dati_config["officina"]["file_corso"]).read_text(encoding="utf-8"))


def t(etichetta: str) -> dict:
    return {"it": f"{etichetta} IT", "en": f"{etichetta} EN"}


def cornice_di_prova(dati_config: dict) -> dict:
    """Unita' senza esercizio numerato (PILOTA: O0, esercizi_per_unita = null): consegna e pezzo del progetto null."""
    finale = dati_config["officina"]["unita_progetto_finale"]
    esercizi = dati_config["officina"]["esercizi_per_unita"]
    return {
        "_why": "cornice di prova",
        "versione_schema": 1,
        "_regole": {"_why": "limiti", "parole_massime": {"promessa": 30}},
        "livello": {"promessa": t("promessa livello"), "come_si_lavora": [t("voce 1"), t("voce 2")]},
        "unita": [
            {"id": m["id"], "promessa": t(f"promessa {m['id']}"), "gancio": t(f"gancio {m['id']}"),
             "consegna": None if esercizi[m["id"]] is None else t(f"consegna {m['id']}"),
             "pezzo_progetto": None if m["id"] == finale or esercizi[m["id"]] is None else t(f"pezzo {m['id']}"),
             "pillole": [{"id": p["id"], "gancio": t(f"gancio {p['id']}")} for p in m["pillole"]]}
            for m in corso_l2(dati_config)["moduli"]
        ],
    }


def cast_di_prova() -> dict:
    return {
        "_why": "cast di prova",
        "personaggi": [
            {"nome": "Sofia Bianchi", "ruolo": "lead_esempio", "descrizione": t("lead")},
            {"nome": "Elena Vitale", "ruolo": "collega", "descrizione": t("collega")},
            {"nome": "Marta", "ruolo": "cliente", "descrizione": t("cliente")},
        ],
        "nomi_vietati": ["Sarah Chen"],
    }


def dati_con_file(dati_config: dict, tmp_path: Path, cornice: dict | None = None, cast: dict | None = None,
                  corso: dict | None = None) -> dict:
    dati = copy.deepcopy(dati_config)
    for chiave, contenuto, nome in (("file_cornice", cornice or cornice_di_prova(dati_config), "cornice.json"),
                                    ("file_cast", cast or cast_di_prova(), "cast.json"),
                                    ("file_corso", corso, "corso_l2.json")):
        if contenuto is None:
            continue
        f = tmp_path / nome
        f.write_text(json.dumps(contenuto, ensure_ascii=False), encoding="utf-8")
        dati["officina"][chiave] = str(f)
    return dati


def cornice_da(dati: dict) -> Cornice:
    cfg = config_da(dati)
    return Cornice(cfg, Catalogo(config_officina(cfg)))


def tappe_attese(corso: dict, finale: str) -> dict[int, list[str]]:
    """Ricalcolo indipendente: per ogni pillola dell'unita' finale con prerequisiti in altre unita' (LOTTO 3: le schede di
    tappa del nucleo di O10), le unita' dei suoi prerequisiti."""
    unita_di = {p["id"]: m["id"] for m in corso["moduli"] for p in m["pillole"]}
    ordine = [m["id"] for m in corso["moduli"]]
    modulo = next(m for m in corso["moduli"] if m["id"] == finale)
    attese = {}
    for p in modulo["pillole"]:
        fonti = {unita_di[x] for x in p["prerequisiti"]} - {finale}
        if fonti:
            attese[len(attese) + 1] = sorted(fonti, key=ordine.index)
    return attese


@pytest.fixture
def client_cornice(dati_config, tmp_path, orologio) -> TestClient:
    return client_dentro_con(config_da(dati_con_file(dati_config, tmp_path)), tmp_path, orologio)


# ---------------------------------------------------------------- rotta della cornice


@pytest.mark.parametrize("lingua", ["it", "en"])
def test_cornice_completa(client_cornice, dati_config, lingua):
    r = client_cornice.get(f"/api/officina/cornice?lingua={lingua}")
    assert r.status_code == 200, r.text
    v = r.json()
    corso = corso_l2(dati_config)
    pillole = [p for m in corso["moduli"] for p in m["pillole"]]
    kg = json.loads((RADICE_PROGETTO / dati_config["officina"]["file_knowledge_graph"]).read_text(encoding="utf-8"))
    nomi = {n["id"]: n["nome"][lingua] for n in kg["nodi"]}
    esercizi = dati_config["officina"]["esercizi_per_unita"]
    finale = dati_config["officina"]["unita_progetto_finale"]
    suff = lingua.upper()

    liv = v["livello"]
    assert set(liv) == {"titolo", "promessa", "come_si_lavora", "durata_lezioni_min", "numero_unita", "numero_pillole"}
    assert liv["titolo"] == corso["titolo"][lingua]
    assert liv["promessa"] == f"promessa livello {suff}"
    assert liv["come_si_lavora"] == [f"voce 1 {suff}", f"voce 2 {suff}"]
    assert liv["durata_lezioni_min"] == sum(p["durata_min"] for p in pillole)
    assert liv["numero_unita"] == len(corso["moduli"]) and liv["numero_pillole"] == len(pillole)

    assert [u["id"] for u in v["unita"]] == [m["id"] for m in corso["moduli"]]
    attese = tappe_attese(corso, finale)
    for u, m in zip(v["unita"], corso["moduli"]):
        assert set(u) == {"id", "titolo", "promessa", "gancio", "consegna", "esercizio", "pezzo_progetto",
                          "tappa_progetto", "concetti", "pillole"}
        assert u["titolo"] == m["titolo"][lingua]
        senza = esercizi[m["id"]] is None
        assert u["gancio"] == f"gancio {m['id']} {suff}"
        assert u["consegna"] == (None if senza else f"consegna {m['id']} {suff}")
        assert u["esercizio"] == esercizi[m["id"]]
        assert u["pezzo_progetto"] == (None if m["id"] == finale or senza else f"pezzo {m['id']} {suff}")
        prima = min((n for n, fonti in attese.items() if m["id"] in fonti), default=None)
        assert u["tappa_progetto"] == prima
        concetti_attesi = list(dict.fromkeys(c for p in m["pillole"] for c in p["concetti"]))
        assert u["concetti"] == [{"id": c, "nome": nomi[c]} for c in concetti_attesi]
        assert u["pillole"] == [{"id": p["id"], "titolo": p["titolo"][lingua], "gancio": f"gancio {p['id']} {suff}"}
                                for p in m["pillole"]]

    pf = v["progetto_finale"]
    modulo_finale = next(m for m in corso["moduli"] if m["id"] == finale)
    assert pf["unita"] == finale
    di_tappa = [p for p in modulo_finale["pillole"] if any(not x.startswith(f"P{finale}.") for x in p["prerequisiti"])]
    assert pf["tappe"] == [{"numero": n, "pillola": p["id"], "titolo": p["titolo"][lingua], "unita_fonte": attese[n]}
                           for n, p in enumerate(di_tappa, start=1)]


def test_tappe_con_i_dati_di_oggi(dati_config):
    """Controllo di realta' del PIANO §2.3 (i dati di oggi): coincide con il ricalcolo dai prerequisiti."""
    corso = corso_l2(dati_config)
    tappe, tappa_di = deriva_tappe(Corso.model_validate(corso), "O10")
    assert {t_["numero"]: t_["unita_fonte"] for t_ in tappe} == tappe_attese(corso, "O10") == {
        1: ["O1", "O2", "O3"], 2: ["O3", "O4", "O5"], 3: ["O6", "O7", "O8"], 4: ["O9"]}  # LOTTO 3: O3 porta i permessi anche alla tappa 2
    assert tappa_di["O10"] is None and tappa_di["O5"] == 2 and tappa_di["O3"] == 1
    assert [x["pillola"] for x in tappe] == ["PO10.N3", "PO10.N4", "PO10.N5", "PO10.N6"]


def test_cornice_dietro_il_cancello(dati_config, tmp_path, orologio):
    dati = dati_con_file(dati_config, tmp_path)
    dati["alpha"]["modalita_alpha"] = False
    dati["officina"]["politica_sblocco"] = "dopo_livello1"
    c = client_dentro_con(config_da(dati), tmp_path, orologio)
    r = c.get("/api/officina/cornice?lingua=it")
    assert r.status_code == 409 and r.json()["errore"] == "officina_bloccata"


def test_cornice_e_presentazione_richiedono_accesso(dati_config, tmp_path, orologio):
    c = TestClient(crea_app(cfg=config_da(dati_con_file(dati_config, tmp_path)), cartella_stato=tmp_path / "s",
                            orologio=orologio))
    assert c.get("/api/officina/cornice?lingua=it").status_code == 401
    assert c.get("/api/presentazione").status_code == 401


def test_cornice_lingua_non_prevista(client_cornice):
    assert client_cornice.get("/api/officina/cornice?lingua=fr").status_code == 400


def test_cornice_traduzione_mancante_dal_corso(dati_config, tmp_path, orologio):
    corso = corso_l2(dati_config)
    corso["moduli"][0]["pillole"][0]["titolo"]["en"] = None
    c = client_dentro_con(config_da(dati_con_file(dati_config, tmp_path, corso=corso)), tmp_path, orologio)
    assert c.get("/api/officina/cornice?lingua=it").status_code == 200
    r = c.get("/api/officina/cornice?lingua=en")
    assert r.status_code == 409 and r.json()["errore"] == "traduzione_mancante"


# ---------------------------------------------------------------- errori espliciti all'avvio


def _rompi(dati_config, tmp_path, modifica_cornice=None, modifica_cast=None, modifica_config=None):
    cornice, cast = cornice_di_prova(dati_config), cast_di_prova()
    if modifica_cornice:
        modifica_cornice(cornice)
    if modifica_cast:
        modifica_cast(cast)
    dati = dati_con_file(dati_config, tmp_path, cornice=cornice, cast=cast)
    if modifica_config:
        modifica_config(dati)
    with pytest.raises(ErroreConfigurazione) as e:
        cornice_da(dati)
    return str(e.value)


def _unita(c: dict, uid: str) -> dict:
    """Unita' della cornice per id (con O0 in testa gli indici non coincidono piu' con i numeri delle unita')."""
    return next(u for u in c["unita"] if u["id"] == uid)


def test_errore_unita_mancante(dati_config, tmp_path):
    msg = _rompi(dati_config, tmp_path, modifica_cornice=lambda c: c["unita"].remove(_unita(c, "O4")))
    assert "mancanti ['O4']" in msg


def test_errore_unita_fuori_ordine(dati_config, tmp_path):
    def scambia(c):
        c["unita"][0], c["unita"][1] = c["unita"][1], c["unita"][0]
    msg = _rompi(dati_config, tmp_path, modifica_cornice=scambia)
    assert "ordine atteso" in msg and "mancanti []" in msg


def test_errore_pillola_in_piu(dati_config, tmp_path):
    msg = _rompi(dati_config, tmp_path,
                 modifica_cornice=lambda c: _unita(c, "O2")["pillole"].append({"id": "PO2.9", "gancio": t("x")}))
    assert "unita' O2" in msg and "in piu' ['PO2.9']" in msg


def test_errore_testo_en_vuoto(dati_config, tmp_path):
    def svuota(c):
        _unita(c, "O3")["pillole"][1]["gancio"]["en"] = "  "
    msg = _rompi(dati_config, tmp_path, modifica_cornice=svuota)
    assert "unita[O3].pillole[PO3.N2].gancio.en" in msg  # LOTTO 1: la seconda pillola di O3 e' ora PO3.N2


def test_errore_testo_mancante_o_nullo(dati_config, tmp_path):
    def nullo(c):
        c["livello"]["promessa"]["en"] = None
    msg = _rompi(dati_config, tmp_path, modifica_cornice=nullo)
    assert "livello.promessa.en" in msg


def test_errore_chiave_in_piu(dati_config, tmp_path):
    msg = _rompi(dati_config, tmp_path, modifica_cornice=lambda c: c["unita"][0].update({"durata": 30}))
    assert "unita.0.durata" in msg


def test_errore_pezzo_nullo_fuori_dall_unita_finale(dati_config, tmp_path):
    msg = _rompi(dati_config, tmp_path, modifica_cornice=lambda c: _unita(c, "O5").update({"pezzo_progetto": None}))
    assert "unita' O5, pezzo_progetto nullo" in msg


def test_errore_unita_finale_sconosciuta(dati_config, tmp_path):
    msg = _rompi(dati_config, tmp_path,
                 modifica_config=lambda d: d["officina"].update({"unita_progetto_finale": "O99"}))
    assert "officina.unita_progetto_finale 'O99'" in msg


def test_errore_esercizio_mancante_per_unita(dati_config, tmp_path):
    msg = _rompi(dati_config, tmp_path, modifica_config=lambda d: d["officina"]["esercizi_per_unita"].pop("O6"))
    assert "manca l'unita' O6" in msg


def test_errore_file_mancante(dati_config, tmp_path):
    msg = _rompi(dati_config, tmp_path,
                 modifica_config=lambda d: d["officina"].update({"file_cornice": str(tmp_path / "non_c_e.json")}))
    assert "file non trovato" in msg and "non_c_e.json" in msg


@pytest.mark.parametrize("modifica, atteso", [
    (lambda c: c["personaggi"].pop(0), "esattamente un personaggio 'lead_esempio', trovati []"),
    (lambda c: c["personaggi"][1].update({"ruolo": "lead_esempio"}), "trovati ['Sofia Bianchi', 'Elena Vitale']"),
    (lambda c: c["personaggi"].append({"nome": "Elena Vitale", "ruolo": "lead", "descrizione": t("d")}),
     "nome 'Elena Vitale' ripetuto"),
    (lambda c: c["personaggi"].append({"nome": "Marco Bianchi", "ruolo": "lead", "descrizione": t("d")}),
     "cognome 'Bianchi' condiviso da 'Sofia Bianchi' e 'Marco Bianchi'"),
    (lambda c: c["personaggi"][2].update({"ruolo": "comparsa"}), "personaggi.2.ruolo"),
    (lambda c: c["personaggi"][2]["descrizione"].update({"it": ""}), "personaggi[Marta].descrizione.it"),
])
def test_errori_del_cast(dati_config, tmp_path, modifica, atteso):
    assert atteso in _rompi(dati_config, tmp_path, modifica_cast=modifica)


def test_server_non_parte_senza_cornice(dati_config, tmp_path, orologio):
    dati = dati_con_file(dati_config, tmp_path)
    dati["officina"]["file_cornice"] = str(tmp_path / "manca.json")
    with pytest.raises(ErroreConfigurazione, match="file non trovato"):
        crea_app(cfg=config_da(dati), cartella_stato=tmp_path / "s", orologio=orologio)


def test_officina_spenta_non_chiede_la_cornice(dati_config, tmp_path, orologio):
    dati = copy.deepcopy(dati_config)
    dati["officina"]["attiva"] = False
    dati["officina"]["file_cornice"] = str(tmp_path / "manca.json")
    c = client_dentro_con(config_da(dati), tmp_path, orologio)
    assert c.get("/api/officina/cornice?lingua=it").status_code == 404
    assert c.get("/api/presentazione").status_code == 200


def test_avviso_unita_che_non_alimenta_tappe(dati_config, tmp_path, caplog):
    corso = corso_l2(dati_config)
    pf = next(m for m in corso["moduli"] if m["id"] == "O10")
    con_o9 = next(p for p in pf["pillole"] if any(x.startswith("PO9.") for x in p["prerequisiti"]))  # LOTTO 3: la scheda della tappa 4
    con_o9["prerequisiti"] = [x for x in con_o9["prerequisiti"] if not x.startswith("PO9.")]
    esercizi = dati_config["officina"]["esercizi_per_unita"]
    senza_esercizio = [u for u in unita_senza_tappa(Corso.model_validate(corso), "O10") if esercizi[u] is None]
    assert unita_senza_tappa(Corso.model_validate(corso), "O10") == senza_esercizio + ["O9"]
    with caplog.at_level(logging.WARNING, logger="corso.cornice"):
        cornice = cornice_da(dati_con_file(dati_config, tmp_path, corso=corso))
    # PILOTA: le unita' senza esercizio numerato (O0) restano fuori dalle tappe per scelta: nessun avviso per loro
    assert cornice.avvisi == ["O9"]
    assert not any(u in r.getMessage() for u in senza_esercizio for r in caplog.records)
    assert any("O9" in r.getMessage() and "nessuna tappa" in r.getMessage() for r in caplog.records)
    o9 = next(u for u in cornice.vista("it")["unita"] if u["id"] == "O9")
    assert o9["tappa_progetto"] is None


# ---------------------------------------------------------------- presentazione


def test_presentazione_senza_chiavi_interne(client_cornice, dati_config):
    r = client_cornice.get("/api/presentazione")
    assert r.status_code == 200
    v = r.json()

    def nessuna_interna(d):
        if isinstance(d, dict):
            assert not any(k.startswith("_") for k in d), d
            for x in d.values():
                nessuna_interna(x)

    nessuna_interna(v)
    assert set(CHIAVI_PRESENTAZIONE) <= set(v)
    assert v == senza_chiavi_interne(dati_config["presentazione"])
    # V4-REGOLE (A.3.1): coriandoli solo alla chiusura d'unita' (e del percorso), non a ogni spicchio
    assert v["celebrazione"] == {"su_spicchio": False, "su_unita": True, "su_percorso": True} and v["coriandoli"]["pezzi"] == 140


def test_presentazione_valori_del_contratto(dati_config):
    """Valori iniziali = quelli che la shell aveva nel codice (PIANO §2.4); COLORI-RISERVA (27/11/2026): tavolozza fredda
    di sei anelli, «superato» blu notte (prima verde, confuso con gli anelli), spunta sugli spicchi superati."""
    p = carica_presentazione(config_da(dati_config))
    assert p["colori_anelli"][0] == "#0d9488" and len(p["colori_anelli"]) == 6
    assert p["colori_stati"] == {"da_iniziare": "#0d9488", "in_corso": "#f59e0b", "superato": "#0c1f3d",
                                 "non_superato": "#e11d48"}
    assert p["colori_stati"]["da_iniziare"] == p["colori_anelli"][0]  # il campione della legenda = il primo anello
    assert p["segno_superato"] == {"lato_px": 16, "scarto_px": 9, "tratto_px": 3}
    assert p["coriandoli"]["durata_ms"] == 2600 and len(p["coriandoli"]["colori"]) == 5
    assert p["icone_esito"]["chiusura_unita"] == "🏁"
    assert p["briefing_ingresso"] == {"attivo": True, "chiave_memoria_locale": "officina_briefing_visto_v1"}
    assert p["chiusura_unita"] == {"attiva": True}
    # PILOTA-CHIUSURA: il ponte delle pillole di nucleo di O1 lascia il posto al rimando all'esercizio guidato;
    # V5: lo stesso per O2 riscritto (esercizio 8 = approfondimento, esercizio guidato in PO2.N8)
    # LOTTO 1: lo stesso per O3, O4, O5 (esercizi 9, 10, 11 = approfondimento; esercizio guidato in PO<n>.N8)
    assert p["ponte_esercizio"] == {"attivo": True, "unita_solo_approfondimenti": ["O1", "O2", "O3", "O4", "O5", "O6", "O7", "O8", "O9", "O10"], "rimando_guidato": True}


@pytest.mark.parametrize("chiave", CHIAVI_PRESENTAZIONE)
def test_presentazione_chiave_mancante_ferma_l_avvio(dati_config, chiave):
    dati = copy.deepcopy(dati_config)
    del dati["presentazione"][chiave]
    with pytest.raises(ErroreConfigurazione, match=f"presentazione.{chiave}"):
        carica_presentazione(config_da(dati))


# ---------------------------------------------------------------- file veri (pacchetto contenuti)


def test_cornice_e_cast_veri_si_caricano(dati_config):
    cornice = cornice_da(dati_config)
    assert cornice.avvisi == []
    for lingua in ("it", "en"):
        v = cornice.vista(lingua)
        # LOTTO 1: O0 (8 schede) + O1-O5 (8 di nucleo + 4 approfondimenti ciascuno = 60) + O6-O10 (20) = 11 unita', 88 pillole;
        # LOTTO 2 (RIPRESA O6): + 8 schede di nucleo di O6 = 96; (RIPRESA O7): + 8 di O7 = 104; (RIPRESA O8): + 8 = 112
        # LOTTO 3 (RIPRESA O9): + 8 = 120; (NUCLEO O10): + 8 = 128
        assert v["livello"]["numero_unita"] == 11 and v["livello"]["numero_pillole"] == 128
        for n in (3, 4, 5):
            un = next(u for u in v["unita"] if u["id"] == f"O{n}")
            assert [p["id"] for p in un["pillole"]] == [f"PO{n}.N{k}" for k in range(1, 9)] + [f"PO{n}.{k}" for k in range(1, 5)]
        o2 = next(u for u in v["unita"] if u["id"] == "O2")
        assert [p["id"] for p in o2["pillole"]] == [f"PO2.N{k}" for k in range(1, 9)] + [f"PO2.{k}" for k in range(1, 5)]
    assert sum(1 for p in cornice.cast.personaggi if p.ruolo == "lead_esempio") == 1


def test_accesso_e_cornice_col_server_vero(client_dentro):
    r = client_dentro.get("/api/officina/cornice?lingua=it")
    assert r.status_code == 200 and r.json()["progetto_finale"]["unita"] == "O10"
    assert client_dentro.get("/api/presentazione").status_code == 200


# ---------------------------------------------------------------- revisione


@pytest.mark.parametrize("valore", ["7", 7.0, True])
def test_errore_esercizio_non_intero(dati_config, tmp_path, valore):
    msg = _rompi(dati_config, tmp_path, modifica_config=lambda d: d["officina"]["esercizi_per_unita"].update({"O2": valore}))
    assert "officina.esercizi_per_unita.O2 deve essere un numero intero" in msg


@pytest.mark.parametrize("modifica, atteso", [
    (lambda p: p["colori_anelli"].__setitem__(3, "rosso"), "presentazione.colori_anelli: 'rosso'"),
    (lambda p: p.update({"colori_anelli": []}), "presentazione.colori_anelli: serve almeno un colore"),
    (lambda p: p["colori_stati"].update({"superato": "#12345"}), "presentazione.colori_stati: '#12345'"),
    (lambda p: p["colori_in_preparazione"].update({"tratto": "d3d9e8"}), "presentazione.colori_in_preparazione: 'd3d9e8'"),
    (lambda p: p["coriandoli"]["colori"].append(5), "presentazione.coriandoli.colori: '5'"),
    (lambda p: p.update({"cornice": {}}), "presentazione.cornice.attiva"),
    # COLORI-RISERVA: misure della spunta sugli spicchi superati, numeri > 0 controllati all'avvio
    (lambda p: p["segno_superato"].update({"lato_px": 0}), "presentazione.segno_superato.lato_px: '0'"),
    (lambda p: p["segno_superato"].update({"scarto_px": -1}), "presentazione.segno_superato.scarto_px: '-1'"),
    (lambda p: p["segno_superato"].update({"tratto_px": "2"}), "presentazione.segno_superato.tratto_px: '2'"),
    (lambda p: p["segno_superato"].update({"tratto_px": True}), "presentazione.segno_superato.tratto_px: 'True'"),
    (lambda p: p["segno_superato"].pop("lato_px"), "presentazione.segno_superato.lato_px"),
    (lambda p: p.update({"cornice": {"attiva": "si"}}), "presentazione.cornice.attiva"),
    # PILOTA-CHIUSURA: ponte solo sugli approfondimenti e rimando all'esercizio guidato, tipi controllati all'avvio
    (lambda p: p["ponte_esercizio"].update({"attivo": 1}), "presentazione.ponte_esercizio.attivo"),
    (lambda p: p["ponte_esercizio"].update({"rimando_guidato": "si"}), "presentazione.ponte_esercizio.rimando_guidato"),
    (lambda p: p["ponte_esercizio"].pop("rimando_guidato"), "presentazione.ponte_esercizio.rimando_guidato"),
    (lambda p: p["ponte_esercizio"].update({"unita_solo_approfondimenti": "O1"}), "presentazione.ponte_esercizio.unita_solo_approfondimenti"),
    (lambda p: p["ponte_esercizio"].pop("unita_solo_approfondimenti"), "presentazione.ponte_esercizio.unita_solo_approfondimenti"),
    (lambda p: p["ponte_esercizio"].update({"unita_solo_approfondimenti": [1]}), "presentazione.ponte_esercizio.unita_solo_approfondimenti: '1'"),
])
def test_presentazione_colori_e_cornice_validati_all_avvio(dati_config, modifica, atteso):
    dati = copy.deepcopy(dati_config)
    modifica(dati["presentazione"])
    with pytest.raises(ErroreConfigurazione, match=re.escape(atteso)):
        carica_presentazione(config_da(dati))


def test_presentazione_colori_corti_ammessi(dati_config):
    dati = copy.deepcopy(dati_config)
    dati["presentazione"]["colori_in_preparazione"]["sfondo"] = "#fff"
    assert carica_presentazione(config_da(dati))["colori_in_preparazione"]["sfondo"] == "#fff"


def test_presentazione_espone_cornice_e_in_preparazione(client_cornice):
    v = client_cornice.get("/api/presentazione").json()
    assert v["cornice"] == {"attiva": True}
    assert v["colori_in_preparazione"] == {"sfondo": "#e8ecf5", "tratto": "#d3d9e8"}
    assert {"cornice", "colori_in_preparazione"} <= set(CHIAVI_PRESENTAZIONE)


# ---------------------------------------------------------------- PILOTA-CHIUSURA: ponte solo sugli approfondimenti


def _unita_senza_esercizio(dati_config: dict) -> str:
    return next(u for u, n in dati_config["officina"]["esercizi_per_unita"].items() if not u.startswith("_") and n is None)


@pytest.mark.parametrize("valore, atteso", [
    ("O99", "presentazione.ponte_esercizio.unita_solo_approfondimenti: 'O99' non e' un'unita' dell'Officina"),
    (None, "non ha un esercizio numerato"),
])
def test_ponte_solo_approfondimenti_unita_controllate(dati_config, tmp_path, valore, atteso):
    dati = dati_con_file(dati_config, tmp_path)
    uid = valore if valore is not None else _unita_senza_esercizio(dati_config)
    dati["presentazione"]["ponte_esercizio"]["unita_solo_approfondimenti"] = [uid]
    with pytest.raises(ErroreConfigurazione, match=re.escape(atteso)):
        cornice_da(dati)


def test_ponte_solo_approfondimenti_lista_vuota_ammessa(dati_config, tmp_path):
    dati = dati_con_file(dati_config, tmp_path)
    dati["presentazione"]["ponte_esercizio"]["unita_solo_approfondimenti"] = []
    cornice_da(dati)
    assert carica_presentazione(config_da(dati))["ponte_esercizio"]["unita_solo_approfondimenti"] == []


def test_ponte_solo_approfondimenti_unita_vere_hanno_bonus_e_guidato(dati_config):
    """Le unita' elencate hanno davvero approfondimenti (dove il ponte resta) e un esercizio guidato di nucleo (rimando)."""
    corso = corso_l2(dati_config)
    elenco = dati_config["presentazione"]["ponte_esercizio"]["unita_solo_approfondimenti"]
    assert elenco, "config: nessuna unita' col ponte solo sugli approfondimenti"
    predefinita = dati_config["percorso"]["fascia_predefinita"]
    for m in (m for m in corso["moduli"] if m["id"] in elenco):
        fasce = [p.get("fascia", predefinita) for p in m["pillole"]]
        assert "bonus" in fasce and "nucleo" in fasce, f"{m['id']}: servono pillole di nucleo e approfondimenti"
        assert any(p.get("esercizio_guidato") and p.get("fascia", predefinita) == "nucleo" for p in m["pillole"]), \
            f"{m['id']}: nessuna scheda di nucleo con esercizio guidato a cui rimandare"
