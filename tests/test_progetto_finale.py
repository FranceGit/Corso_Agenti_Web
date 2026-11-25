"""Dati del progetto finale (LOTTO 3, nucleo di O10): esercizi/config/progetto_finale.json e il suo legame col corso.

PROGETTO_O10_v01 §2.10 e §7.1.1: ogni pezzo porta la sua SCHEDA DI ORIGINE, che deve esistere ed essere di nucleo (chi ha
fatto solo i nuclei degli anelli 0-9 completa il progetto); ogni pezzo pronto rimanda a un approfondimento; le schede di
tappa dichiarano fra i prerequisiti proprio le unita' delle origini dei loro pezzi (le tappe del progetto si derivano dal
corso, corso/cornice.py); ogni tappa e la consegna hanno il loro esercizio guidato; etichette e schema del lead sono
quelli degli altri anelli (una sola lista, uno schema solo). Le prove che le lezioni dicano le stesse cose stanno in
tests_js/lezioni/banco_progetto.mjs.
"""
from __future__ import annotations

import json

import pytest

from corso.config import RADICE_PROGETTO

CFG = json.loads((RADICE_PROGETTO / "esercizi/config/progetto_finale.json").read_text(encoding="utf-8"))
CORSO = json.loads((RADICE_PROGETTO / "dati/officina/corso_officina.json").read_text(encoding="utf-8"))
PILLOLE = {p["id"]: p for m in CORSO["moduli"] for p in m["pillole"]}
MODULO_DI = {p["id"]: m["id"] for m in CORSO["moduli"] for p in m["pillole"]}
ORDINE = [m["id"] for m in CORSO["moduli"]]
LEZIONI = {}
for _f in (RADICE_PROGETTO / "dati/officina/lezioni").glob("*.json"):
    _d = json.loads(_f.read_text(encoding="utf-8"))
    LEZIONI[_d["pillola"]] = _d
PEZZI = [(t, p) for t in CFG["tappe"] for p in t["pezzi"]]
ID_PEZZI = {p["id"] for _, p in PEZZI}


def fascia(pid: str) -> str:
    return PILLOLE[pid].get("fascia", "nucleo")


def origini_di_nucleo() -> list[tuple[str, str]]:
    """(dove, pillola) per ogni scheda di origine citata dai dati del progetto."""
    out = []
    for t, p in PEZZI:
        out += [(f"{t['id']}/{p['id']}", p["origine"])] + [(f"{t['id']}/{p['id']} (anche)", a) for a in p["anche"]]
    out += [(f"segui/{s['id']}", s["origine"]) for s in CFG["segui"]["stazioni"] if s["origine"] is not None]
    out += [(f"segui/guasto {g['id']}", g["chi_origine"]) for g in CFG["segui"]["guasti"]]
    out += [("globale", o) for o in CFG["globale"]["origini"]]
    return out


@pytest.mark.parametrize("dove, pid", origini_di_nucleo())
def test_ogni_scheda_di_origine_esiste_ed_e_di_nucleo(dove, pid):
    assert pid in PILLOLE, f"{dove}: la scheda di origine {pid} non esiste nel corso"
    assert fascia(pid) == "nucleo", f"{dove}: {pid} è di fascia {fascia(pid)}: il progetto finale chiederebbe un approfondimento"
    assert MODULO_DI[pid] != "O10" or pid.startswith("PO10.N"), f"{dove}: {pid}"
    assert PILLOLE[pid].get("regole") == "pilota_v1" or MODULO_DI[pid] == "O0", f"{dove}: {pid} non è una scheda riscritta"


def test_la_frase_da_ricordare_esiste_nella_scheda_di_origine():
    for t, p in PEZZI:
        riassunto = next(s for s in LEZIONI[p["origine"]]["segmenti"] if s["id"] == "riassunto")
        assert 0 <= p["frase"] < len(riassunto["narrazione"]), f"{p['id']}: frase {p['frase']} fuori dal riassunto di {p['origine']}"


def test_ogni_pezzo_pronto_rimanda_a_un_approfondimento():
    for t in CFG["tappe"]:
        assert t["pronti"], f"{t['id']}: nessun pezzo pronto"
        for x in t["pronti"]:
            assert x["approfondimento"] in PILLOLE and fascia(x["approfondimento"]) == "bonus", (t["id"], x)


def test_tappe_schede_ed_esercizi_guidati():
    assert [t["numero"] for t in CFG["tappe"]] == list(range(1, len(CFG["tappe"]) + 1))
    for t in CFG["tappe"]:
        scheda = PILLOLE[t["scheda"]]
        assert MODULO_DI[t["scheda"]] == "O10" and fascia(t["scheda"]) == "nucleo"
        assert scheda["esercizio_guidato"] == t["guidato"], t["id"]
        assert (RADICE_PROGETTO / "dati/officina/esercizi_guidati" / f"{t['guidato']}.json").is_file()
        assert len(t["pezzi"]) == 4 and t["prova"]["comando"]["it"] and set(t["prova"]["pezzi"]) <= {p["id"] for p in t["pezzi"]}
    assert PILLOLE["PO10.N8"]["esercizio_guidato"] == "o10_consegna"


def test_le_schede_di_tappa_chiedono_le_unita_d_origine_dei_loro_pezzi():
    """Le tappe del progetto si derivano dai prerequisiti (corso/cornice.py): devono essere quelle dei pezzi."""
    for t in CFG["tappe"]:
        attese = sorted({MODULO_DI[p["origine"]] for p in t["pezzi"]}, key=ORDINE.index)
        esterne = [MODULO_DI[x] for x in PILLOLE[t["scheda"]]["prerequisiti"] if MODULO_DI[x] != "O10"]
        assert esterne == attese, (t["id"], esterne, attese)
        assert all(x == f"P{MODULO_DI[x]}.N8" for x in PILLOLE[t["scheda"]]["prerequisiti"] if MODULO_DI[x] != "O10")


def test_etichette_e_schema_del_lead_sono_quelli_del_corso():
    difese = json.loads((RADICE_PROGETTO / "esercizi/config/difese_agente.json").read_text(encoding="utf-8"))
    assert CFG["agente"]["etichette"] == difese["agente"]["etichette"], "una sola lista di etichette in tutto il corso"
    o3 = json.loads((RADICE_PROGETTO / CFG["lead"]["file_schema_o3"]).read_text(encoding="utf-8"))
    assert o3["lead"]["campi_obbligatori"], "lo schema del lead viene da O3"
    assert CFG["lead"]["campo_stato"] not in o3["lead"]["campi_obbligatori"], "lo stato è il campo in più del progetto finale"
    assert CFG["lead"]["etichetta_risposta"] in CFG["agente"]["etichette"]
    assert CFG["agente"]["valore_non_ammesso"]["it"] not in CFG["agente"]["etichette"]
    assert sum(r["nascosta"] for r in CFG["email_ostile"]["righe"]) == 1


def test_i_riferimenti_interni_sono_coerenti():
    for pid in CFG["mappa"]["origini"] + CFG["lista"]["voci"] + CFG["lista"]["giuste_da_subito"]:
        assert pid in ID_PEZZI, pid
    lista_t = next(t for t in CFG["tappe"] if t["id"] == CFG["lista"]["tappa"])
    assert set(CFG["lista"]["voci"]) <= {p["id"] for p in lista_t["pezzi"]}
    assert CFG["lista"]["pronto"] in {x["id"] for x in lista_t["pronti"]}
    casi = {c["id"]: c for c in CFG["casi"]["elenco"]}
    visti = []
    for passo in CFG["casi"]["passi"]:
        assert set(passo["offerti"]) <= ID_PEZZI and len(passo["offerti"]) == 4
        for c in passo["casi"]:
            visti.append(c)
            assert casi[c]["giusto"] in passo["offerti"] and set(casi[c]["spiega"]) == set(passo["offerti"]), c
    assert sorted(visti) == sorted(casi)
    stazioni = {s["id"] for s in CFG["segui"]["stazioni"]}
    for g in CFG["segui"]["guasti"]:
        assert g["ferma"] is None or g["ferma"] in stazioni
        assert set(g["cambia"]) <= stazioni
    assert set(CFG["segui"]["fatto"]) == stazioni
    assert CFG["guidati"]["consegna"]["voce"] in ID_PEZZI
    assert CFG["guidati"]["consegna"]["tappe"] == len(CFG["tappe"])
    assert CFG["guidati"]["t2"]["cartella_giusta"] in [c["percorso"] for c in CFG["guidati"]["t2"]["cartelle"]]
