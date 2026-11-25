"""Cantiere V4-REGOLE (decisioni di France del 22/11/2026): riscontro «solo il perche'» (A.1.1), celebrazione solo
alla chiusura d'unita' (A.3.1), unita' dell'Officina in sequenza con lo storico (A.3.2), danno senza numero (A.3.5)."""
from __future__ import annotations

import copy
import json

import pytest

from conftest import EMAIL, client_dentro_con, config_da, posizione, striscia_pulita
from corso.catalogo import Catalogo
from corso.cornice import carica_presentazione
from corso.errori import ErroreConfigurazione, ErroreFlusso
from corso.motore import Motore
from corso.officina import config_officina
from corso.stato import Archivio, StatoSpicchio
from strumenti import misura_gaming as mg

PRIMA = ["PO0.1"]  # pillole dell'Officina senza prerequisiti (PILOTA: PO0.1 al posto di PO1.1; LOTTO 1: O3 e O4 non si aprono piu' da sole)
# PILOTA: la catena di prova e' PO0.1 -> PO0.2 -> PO0.3 (prima PO1.1 -> PO1.2/PO1.3 -> PO1.4)
A, B, C = "PO0.1", "PO0.2", "PO0.3"


def dati_con(dati_config: dict, **modifiche) -> dict:
    dati = copy.deepcopy(dati_config)
    for percorso, valore in modifiche.items():
        nodo = dati
        *testa, ultima = percorso.split(".")
        for k in testa:
            nodo = nodo[k]
        nodo[ultima] = valore
    return dati


def motore_l2(dati_config, tmp_path, orologio, nome="l2", **modifiche) -> Motore:
    """Motore dell'Officina con la config vera (override compreso) e le modifiche date (beta = alpha spenta)."""
    cfg = config_da(dati_con(dati_config, **modifiche))
    return Motore(Catalogo(config_officina(cfg)), Archivio(tmp_path / nome), orologio)


def beta(dati_config, tmp_path, orologio, nome="l2") -> Motore:
    return motore_l2(dati_config, tmp_path, orologio, nome, **{"alpha.modalita_alpha": False})


def supera(m: Motore, pid: str) -> dict:
    m.inizia_spicchio(EMAIL, pid)
    while True:
        e = striscia_pulita(m, EMAIL, pid)
        if e["prossimo"] != "striscia_successiva":
            assert e["spicchio"]["stato"] == "superato"
            return e


def spicchi(vista: dict) -> dict:
    return {s["pillola"]: s for a in vista["anelli"] for s in a["spicchi"]}


def moduli_tranne(m: Motore, *esclusi: str) -> list[str]:
    return [p.id for mod in m.cat.corso.moduli if mod.id not in esclusi for p in mod.pillole]


# ================================================================ A.1.1 riscontro dopo l'errore


def test_default_riscontro_solo_perche(dati_config):
    assert dati_config["domande"]["riscontro_dopo_errore"] == "solo_perche"
    assert "A.1.1" in dati_config["domande"]["_why_riscontro_dopo_errore"]


@pytest.mark.parametrize("livello, pid", [(1, "P1.3"), (2, "PO1.1")])
def test_nessun_punto_rivela_la_risposta_giusta_di_una_domanda_sbagliata(dati_config, tmp_path, orologio, livello, pid):
    cfg = config_da(dati_config)
    m = Motore(Catalogo(config_officina(cfg) if livello == 2 else cfg), Archivio(tmp_path / "s"), orologio)
    assert m.riscontro == "solo_perche"
    m.inizia_spicchio(EMAIL, pid)
    m.domanda_spicchio(EMAIL, pid, "it")
    e = m.rispondi(EMAIL, posizione(m, EMAIL, False, "errata"), "it")
    # esito (A.3.3: segue il livello 2, il perche' del livello 1 arriva con l'esito del livello 2)
    assert e["corretta"] is False and "risposta_corretta" not in e and "posizione_corretta" not in e
    assert e["prossimo"] == "livello2" and "perche" not in e and e["scelta"]["spiegazione"]
    e2 = m.rispondi(EMAIL, posizione(m, EMAIL, False), "it")
    assert e2["corretta"] is False and "risposta_corretta" not in e2 and "posizione_corretta" not in e2
    assert e2["perche"] and e2["perche_livello1"]
    # «domanda precedente» (rivedi), livello 1 e livello 2
    for indice in (0, 1):
        v = m.rivedi_risposta(EMAIL, pid, indice, "it")
        assert v["corretta"] is False and "posizione_corretta" not in v and v["perche"]
    # riepilogo: livelli sbagliati senza risposta giusta, con il perche' (sono stati posti)
    r = m.riepilogo_spicchio(EMAIL, pid, "it")
    assert r["riscontro_dopo_errore"] == "solo_perche"
    l1, l2 = r["voci"][0]["livelli"]
    assert l1["corretta"] is False and "risposta_giusta" not in l1 and l1["perche"]
    assert l2["corretta"] is False and "risposta_giusta" not in l2 and l2["perche"]
    # domande non ancora affrontate: niente risposta giusta e niente perche'
    for voce in r["voci"][1:]:
        for liv in voce["livelli"]:
            assert "risposta_giusta" not in liv and "perche" not in liv
    # ripasso: l'esito di un errore nel ripasso non rivela nulla
    orologio.avanza(25)
    m.inizia_debriefing(EMAIL)
    m.domanda_debriefing(EMAIL, "it")
    er = m.rispondi(EMAIL, posizione(m, EMAIL, False), "it")
    assert er["corretta"] is False and "risposta_corretta" not in er and "posizione_corretta" not in er


def test_opzione_e_perche_riepilogo_completo_e_dichiarato(dati_config, tmp_path, orologio):
    cfg = config_da(dati_con(dati_config, **{"domande.riscontro_dopo_errore": "opzione_e_perche"}))
    m = Motore(Catalogo(cfg), Archivio(tmp_path / "s"), orologio)
    r = m.riepilogo_spicchio(EMAIL, "P1.3", "it")
    assert r["riscontro_dopo_errore"] == "opzione_e_perche"
    assert all("perche" in liv and "risposta_giusta" in liv for v in r["voci"] for liv in v["livelli"])


def test_testi_interfaccia_non_promettono_la_risposta_giusta():
    from conftest import FILE_CONFIG
    interfaccia = json.loads((FILE_CONFIG.parent / "interfaccia.json").read_text(encoding="utf-8"))
    # l'introduzione del riepilogo ha la variante per «solo il perche'», che non promette la risposta giusta
    testo = interfaccia["riepilogo_spiega_solo_perche"]
    assert "giust" not in testo["it"].lower() and "right" not in testo["en"].lower()
    # la versione storica resta per «opzione_e_perche» (e la dice: quella giusta)
    assert "giusta" in interfaccia["riepilogo_spiega"]["it"]


# ================================================================ A.3.1 e A.3.5 presentazione


def test_presentazione_default_v4(dati_config):
    p = carica_presentazione(config_da(dati_config))
    assert p["celebrazione"] == {"su_spicchio": False, "su_unita": True, "su_percorso": True}
    assert p["danno_salute"] == {"mostra_numero": False}
    assert "A.3.1" in dati_config["presentazione"]["_why_celebrazione"]
    assert "A.3.5" in dati_config["presentazione"]["_why_danno_salute"]


@pytest.mark.parametrize("percorso, valore, atteso", [
    ("presentazione.celebrazione", {"su_spicchio": False, "su_unita": True}, "celebrazione.su_percorso"),
    ("presentazione.celebrazione.su_unita", "si", "celebrazione.su_unita"),
    ("presentazione.danno_salute", {}, "danno_salute.mostra_numero"),
    ("presentazione.danno_salute.mostra_numero", 0, "danno_salute.mostra_numero"),
])
def test_interruttori_presentazione_controllati_all_avvio(dati_config, percorso, valore, atteso):
    with pytest.raises(ErroreConfigurazione, match=atteso.replace(".", r"\.")):
        carica_presentazione(config_da(dati_con(dati_config, **{percorso: valore})))


def test_presentazione_senza_danno_salute_non_parte(dati_config):
    dati = copy.deepcopy(dati_config)
    del dati["presentazione"]["danno_salute"]
    with pytest.raises(ErroreConfigurazione, match="danno_salute"):
        carica_presentazione(config_da(dati))


# ================================================================ A.3.2 sblocco: config


def test_override_officina_di_default(dati_config):
    ov = dati_config["officina"]["override_config"]
    # PILOTA (23/11/2026): anche il superamento del modulo col solo nucleo e l'equivalenza di O1 con i progressi salvati
    # V5 (23/11/2026): ordine delle pillole secondo la numerazione (B11) e codice visibile dai dati (A9)
    assert ov["percorso"] == {"politica_sblocco": "prerequisiti", "ordine_spicchi": "corso", "codice_visibile": {"fonte": "dati"},
                              "moduli_aperti_dopo_tutti": ["O10"],
                              "deroga_alpha_sblocco": True, "consigliata": {"attiva": True},
                              # V5 (25/11/2026): interruzione anticipata della scheda dichiarata per livello
                              "interruzione_anticipata": {"attiva": True},
                              "superamento": {"modulo": "solo_nucleo", "equivalenze_storico": [
                                  {"modulo": "O0", "pillole": ["PO1.1", "PO1.2", "PO1.3", "PO1.4"]},
                                  {"modulo": "O1", "pillole": ["PO1.1", "PO1.2", "PO1.3", "PO1.4"]},
                                  # V5: chi aveva superato le 4 lezioni di prima di O2 non rifa' il nucleo nuovo
                                  {"modulo": "O2", "pillole": ["PO2.1", "PO2.2", "PO2.3", "PO2.4"]},
                                  # LOTTO 1: lo stesso per O3, O4, O5
                                  {"modulo": "O3", "pillole": ["PO3.1", "PO3.2", "PO3.3", "PO3.4"]},
                                  {"modulo": "O4", "pillole": ["PO4.1", "PO4.2", "PO4.3", "PO4.4"]},
                                  {"modulo": "O5", "pillole": ["PO5.1", "PO5.2", "PO5.3", "PO5.4"]},
                                  # LOTTO 2 (RIPRESA O6): lo stesso per O6
                                  {"modulo": "O6", "pillole": ["PO6.1", "PO6.2", "PO6.3", "PO6.4"]},
                                  # LOTTO 2 (RIPRESA O7): lo stesso per O7
                                  {"modulo": "O7", "pillole": ["PO7.1", "PO7.2", "PO7.3", "PO7.4"]},
                                  # LOTTO 2 (RIPRESA O8): lo stesso per O8
                                  {"modulo": "O8", "pillole": ["PO8.1", "PO8.2", "PO8.3", "PO8.4"]},
                                  # LOTTO 3 (RIPRESA O9): lo stesso per O9
                                  {"modulo": "O9", "pillole": ["PO9.1", "PO9.2", "PO9.3", "PO9.4"]},
                                  # LOTTO 3 (NUCLEO O10): lo stesso per O10
                                  {"modulo": "O10", "pillole": ["PO10.1", "PO10.2", "PO10.3", "PO10.4"]}]}}
    cfg = config_da(dati_config)
    assert cfg.prendi("percorso", "politica_sblocco") == "libero"  # il Livello 1 resta com'e'
    assert cfg.prendi("percorso", "moduli_aperti_dopo_tutti") == [] and cfg.prendi("percorso", "deroga_alpha_sblocco") is False
    cfg2 = config_officina(cfg)
    assert cfg2.prendi("percorso", "politica_sblocco") == "prerequisiti"
    assert cfg2.prendi("percorso", "moduli_aperti_dopo_tutti") == ["O10"]


@pytest.mark.parametrize("modifiche, atteso", [
    ({"percorso.politica_sblocco": "a_scelta"}, "percorso.politica_sblocco 'a_scelta' non prevista"),
    ({"percorso.moduli_aperti_dopo_tutti": ["O99"]}, r"\['O99'\] non sono moduli del corso"),
    ({"percorso.deroga_alpha_sblocco": "si"}, "deroga_alpha_sblocco"),
    ({"percorso.moduli_aperti_dopo_tutti": "O10"}, "moduli_aperti_dopo_tutti"),
])
def test_valori_dello_sblocco_controllati_all_avvio(dati_config, tmp_path, orologio, modifiche, atteso):
    dati = dati_con(dati_config, **{"officina.override_config": {}})
    with pytest.raises(ErroreConfigurazione, match=atteso):
        motore_l2(dati, tmp_path, orologio, **modifiche)


def test_moduli_finali_solo_con_prerequisiti_e_non_tutti(dati_config, tmp_path, orologio):
    dati = dati_con(dati_config, **{"officina.override_config": {}})
    with pytest.raises(ErroreConfigurazione, match="vale solo con politica_sblocco 'prerequisiti'"):
        motore_l2(dati, tmp_path, orologio, **{"percorso.moduli_aperti_dopo_tutti": ["O10"]})
    tutti = [f"O{i}" for i in range(0, 11)]  # PILOTA: O0-O10
    with pytest.raises(ErroreConfigurazione, match="tutti i moduli"):
        motore_l2(dati, tmp_path, orologio, **{"percorso.politica_sblocco": "prerequisiti",
                                               "percorso.moduli_aperti_dopo_tutti": tutti})


def test_livello1_invariato(motore):
    assert motore.politica_sblocco == "libero" and motore.moduli_dopo_tutti == [] and not motore.deroga_sblocco_attiva()
    v = motore.vista_percorso(EMAIL, "it")
    assert all(s["sbloccato"] and s["apribile"] and s["si_apre_dopo"] is None for s in spicchi(v).values())
    assert all(mo["sbloccato"] for mo in v["moduli"]) and v["sblocco"] == {"politica": "libero", "deroga_alpha": False}


# ================================================================ A.3.2 sblocco: regole


def test_studente_nuovo_vede_solo_le_pillole_senza_prerequisiti(dati_config, tmp_path, orologio):
    m = beta(dati_config, tmp_path, orologio)
    v = m.vista_percorso(EMAIL, "it")
    aperte = sorted(pid for pid, s in spicchi(v).items() if s["sbloccato"])
    assert aperte == PRIMA
    assert v["sblocco"] == {"politica": "prerequisiti", "deroga_alpha": False}
    s = spicchi(v)[B]
    assert not s["apribile"] and s["si_apre_dopo"]["tipo"] == "prerequisiti"
    assert s["si_apre_dopo"]["pillole"] == [{"id": A, "codice": m.cat.codice(A, "it"), "titolo": m.cat.pillola(A).titolo.it}]  # V5: anche il codice visibile
    assert s["si_apre_dopo"]["moduli"] == []
    # LOTTO 3 (NUCLEO O10): la scheda della tappa 1 chiede la scheda prima e l'ultima scheda di nucleo di O1, O2, O3
    finale = spicchi(v)["PO10.N3"]["si_apre_dopo"]
    assert [x["id"] for x in finale["pillole"]] == ["PO10.N2", "PO1.N8", "PO2.N8", "PO3.N8"]
    assert [x["id"] for x in finale["moduli"]] == [f"O{i}" for i in range(0, 10)]
    with pytest.raises(ErroreFlusso, match=f"{B} si apre dopo") as e:
        m.inizia_spicchio(EMAIL, B)
    assert e.value.codice == "pillola_bloccata"
    with pytest.raises(ErroreFlusso, match="si apre dopo"):
        m.contenuto_pillola(EMAIL, "PO10.1", "it")
    with pytest.raises(ErroreFlusso, match="alpha"):
        m.assumi_superato(EMAIL, B)


def test_vista_dei_moduli_con_il_motivo_d_ingresso(dati_config, tmp_path, orologio):
    m = beta(dati_config, tmp_path, orologio)
    mod = {x["id"]: x for x in m.vista_percorso(EMAIL, "en")["moduli"]}
    assert [k for k, x in mod.items() if x["sbloccato"]] == ["O0"]  # LOTTO 1: O3 dopo O2, O4 dopo O1
    assert [p["id"] for p in mod["O3"]["si_apre_dopo"]["pillole"]] == ["PO2.N8"]
    assert [p["id"] for p in mod["O4"]["si_apre_dopo"]["pillole"]] == ["PO1.N8"]
    assert [p["id"] for p in mod["O5"]["si_apre_dopo"]["pillole"]] == ["PO2.N8"]  # O5 non chiede O3 (decisione del coordinatore)
    assert [p["id"] for p in mod["O2"]["si_apre_dopo"]["pillole"]] == ["PO1.N8"]
    assert mod["O2"]["si_apre_dopo"]["pillole"][0]["titolo"] == m.cat.pillola("PO1.N8").titolo.en
    assert [p["id"] for p in mod["O7"]["si_apre_dopo"]["pillole"]] == ["PO5.N8"]  # LOTTO 1: prima PO5.1 e PO5.2
    assert len(mod["O10"]["si_apre_dopo"]["moduli"]) == 10 and mod["O10"]["si_apre_dopo"]["moduli"][0]["titolo"]
    assert not mod["O10"]["apribile"]


def test_superata_una_pillola_si_aprono_le_successive(dati_config, tmp_path, orologio):
    m = beta(dati_config, tmp_path, orologio)
    e = supera(m, A)
    assert e["spicchio"]["stato"] == "superato"
    s = spicchi(m.vista_percorso(EMAIL, "it"))
    assert s[B]["sbloccato"] and not s[C]["sbloccato"]
    assert m.stato(EMAIL).storico_superati == [A]
    m.inizia_spicchio(EMAIL, B)  # ora si apre


def test_lo_storico_sopravvive_a_ricomincia(dati_config, tmp_path, orologio):
    m = beta(dati_config, tmp_path, orologio)
    supera(m, A)
    m.inizia_spicchio(EMAIL, B)  # aperta ma non finita
    m.ricomincia(EMAIL)
    st = m.stato(EMAIL)
    assert st.spicchi == {} and st.storico_superati == [A] and st.storico_aperti == [A, B]
    s = spicchi(m.vista_percorso(EMAIL, "it"))
    # nuovo giro: PO0.1 torna da fare ma non serve rifarla per aprire PO0.2 (mai richiedere cio' che e' superato)
    assert s[A]["stato"] == "da_iniziare" and s[B]["sbloccato"] and not s[C]["sbloccato"]
    m.inizia_spicchio(EMAIL, B)


def test_stato_salvato_vecchio_resta_leggibile_e_non_chiude_nessuno(dati_config, tmp_path, orologio):
    """Uno stato salvato prima dello storico (senza i campi nuovi), con pillole aperte quando era tutto libero."""
    m = beta(dati_config, tmp_path, orologio)
    st = m.stato(EMAIL)
    st.spicchi["PO10.1"] = StatoSpicchio(pillola="PO10.1", tentativo=1, strisce=["x"], stato="non_superato")
    st.spicchi["PO5.3"] = StatoSpicchio(pillola="PO5.3", tentativo=1, strisce=["x"], indice=1, stato="superato")
    m.archivio.salva(st)
    f = m.archivio._file(EMAIL)
    grezzo = json.loads(f.read_text(encoding="utf-8"))
    for campo in ("storico_superati", "storico_aperti"):
        del grezzo[campo]
    f.write_text(json.dumps(grezzo), encoding="utf-8")
    vecchio = m.archivio.carica(EMAIL)
    assert vecchio.storico_superati == [] and vecchio.storico_aperti == []
    s = spicchi(m.vista_percorso(EMAIL, "it"))
    assert s["PO10.1"]["sbloccato"] and s["PO5.3"]["sbloccato"]  # gia' aperte: non si richiudono
    # LOTTO 1: PO5.4 non chiede piu' PO4.3 (O5 senza O4): resta il solo nucleo di O5
    assert s["PO5.4"]["si_apre_dopo"]["pillole"] == [{"id": "PO5.N8", "codice": "O5 · 8", "titolo": m.cat.pillola("PO5.N8").titolo.it}]  # V5: codice visibile
    m.ricomincia(EMAIL)  # il nuovo giro porta nello storico che cosa era aperto o superato
    st = m.stato(EMAIL)
    assert st.storico_aperti == ["PO10.1", "PO5.3"] and st.storico_superati == ["PO5.3"]
    assert spicchi(m.vista_percorso(EMAIL, "it"))["PO10.1"]["sbloccato"]


def test_percorso_completato_una_volta_apre_tutto(dati_config, tmp_path, orologio):
    m = beta(dati_config, tmp_path, orologio)
    st = m.stato(EMAIL)
    st.percorsi_completati = 1
    m.archivio.salva(st)
    v = m.vista_percorso(EMAIL, "it")
    assert all(s["sbloccato"] for s in spicchi(v).values()) and all(x["sbloccato"] for x in v["moduli"])


def test_o10_si_apre_solo_dopo_o1_o9(dati_config, tmp_path, orologio):
    m = beta(dati_config, tmp_path, orologio)
    st = m.stato(EMAIL)
    tutte = moduli_tranne(m, "O10")
    # LOTTO 2 (RIPRESA O6): PO6.4 e' un approfondimento e non chiude il modulo; la pillola mancante e' di O7 (non riscritto)
    # LOTTO 2 (RIPRESA O7): anche PO7.4 e' un approfondimento; la pillola mancante e' di O8 (non riscritto)
    # LOTTO 2 (RIPRESA O8): anche PO8.4 e' un approfondimento; la pillola mancante e' di O9 (non riscritto)
    # LOTTO 3 (RIPRESA O9): anche PO9.4 e' un approfondimento; mancano la scheda di nucleo PO9.N8 e PO9.4 (senza
    # PO9.4 non vale nemmeno l'equivalenza dello storico di O9): O9 resta da finire
    st.storico_superati = sorted(p for p in tutte if p not in ("PO9.N8", "PO9.4"))
    m.archivio.salva(st)
    # LOTTO 3 (NUCLEO O10): la prima scheda di O10 non ha prerequisiti propri: la apre solo la fine di O0-O9
    s = spicchi(m.vista_percorso(EMAIL, "it"))["PO10.N1"]
    assert not s["sbloccato"] and s["si_apre_dopo"]["pillole"] == [] and [x["id"] for x in s["si_apre_dopo"]["moduli"]] == ["O9"]
    st = m.stato(EMAIL)
    st.storico_superati = sorted(tutte)
    m.archivio.salva(st)
    s = spicchi(m.vista_percorso(EMAIL, "it"))
    assert s["PO10.N1"]["sbloccato"] and not s["PO10.N2"]["sbloccato"] and not s["PO10.1"]["sbloccato"]
    assert [x["id"] for x in s["PO10.N2"]["si_apre_dopo"]["pillole"]] == ["PO10.N1"] and s["PO10.N2"]["si_apre_dopo"]["moduli"] == []


def test_pillola_in_preparazione_non_blocca(dati_config, tmp_path, orologio):
    m = beta(dati_config, tmp_path, orologio)
    for d in m.cat.domande_erogabili(A):
        m.cat.motivi_non_erogabile[d.id] = ["resa non erogabile dalla prova"]
    v = m.vista_percorso(EMAIL, "it")
    s = spicchi(v)
    assert not s[A]["erogabile"] and s[B]["sbloccato"]  # PO0.1 non si puo' superare: non blocca PO0.2
    st = m.stato(EMAIL)
    st.storico_superati = sorted(p for p in moduli_tranne(m, "O10") if p != A)
    m.archivio.salva(st)
    assert spicchi(m.vista_percorso(EMAIL, "it"))["PO10.N1"]["sbloccato"]  # LOTTO 3: la prima scheda di O10


def test_deroga_alpha_apre_tutto_e_lo_dichiara(dati_config, tmp_path, orologio):
    m = motore_l2(dati_config, tmp_path, orologio)  # config vera: alpha accesa, deroga dell'Officina accesa
    assert m.modalita_alpha() and m.deroga_sblocco_attiva()
    v = m.vista_percorso(EMAIL, "it")
    s = spicchi(v)["PO10.4"]
    assert s["sbloccato"] is False and s["apribile"] is True and s["si_apre_dopo"]
    assert v["sblocco"]["deroga_alpha"] is True and all(x["apribile"] for x in v["moduli"])
    m.contenuto_pillola(EMAIL, "PO10.4", "it")
    r = m.assumi_superato(EMAIL, "PO1.1")
    # il prossimo spicchio segue lo sblocco dello studente (anche con la deroga): una pillola davvero aperta
    assert spicchi(m.vista_percorso(EMAIL, "it"))[r["prossimo_spicchio"]]["sbloccato"]
    m.assumi_superato(EMAIL, "PO10.4")  # «Assumi superato» anche su una pillola chiusa (collaudo)
    assert "PO10.4" in m.stato(EMAIL).storico_superati


def test_prossimo_spicchio_salta_le_chiuse(dati_config, tmp_path, orologio):
    m = beta(dati_config, tmp_path, orologio)
    # LOTTO 1: PO4.N1 si apre col nucleo di O1 (prima PO4.1 era aperta da subito)
    st = m.stato(EMAIL)
    st.storico_superati = sorted([f"PO0.{k}" for k in range(1, 9)] + [f"PO1.N{k}" for k in range(1, 9)])
    m.archivio.salva(st)
    e = supera(m, "PO4.N1")
    aperte = {pid for pid, s in spicchi(m.vista_percorso(EMAIL, "it")).items() if s["sbloccato"]}
    prossimo = m.prossimo_spicchio(m.stato(EMAIL), "PO4.N1")
    assert e["spicchio"]["stato"] == "superato" and prossimo in aperte and prossimo != "PO4.N1"
    # dopo l'ultima pillola di O4 vengono le pillole chiuse di O5: si saltano fino alla prima aperta
    ultima_o4 = [pid for a in m.anelli(m.stato(EMAIL)) if a.numero == 4 for pid in a.spicchi][-1]
    dopo = m.prossimo_spicchio(m.stato(EMAIL), ultima_o4)
    assert dopo in aperte and not dopo.startswith("PO5")


def test_sequenziale_dichiara_il_motivo_d_anello(dati_config, tmp_path, orologio):
    m = Motore(Catalogo(config_da(dati_con(dati_config, **{"percorso.politica_sblocco": "sequenziale"}))),
               Archivio(tmp_path / "s"), orologio)
    v = m.vista_percorso(EMAIL, "it")
    s = spicchi(v)["P4.1"]
    assert not s["sbloccato"] and s["si_apre_dopo"]["tipo"] == "anello" and s["si_apre_dopo"]["anello"] == 3
    assert not next(x for x in v["moduli"] if x["id"] == "M4")["sbloccato"]


def test_api_officina_sblocco(dati_config, tmp_path, orologio):
    c = client_dentro_con(config_da(dati_con(dati_config, **{"alpha.modalita_alpha": False,
                                                             "officina.politica_sblocco": "libero"})), tmp_path, orologio)
    v = c.get("/api/officina/percorso?lingua=it").json()
    assert v["sblocco"] == {"politica": "prerequisiti", "deroga_alpha": False}
    assert {x["id"]: x["sbloccato"] for x in v["moduli"]}["O10"] is False
    r = c.post(f"/api/officina/spicchi/{B}/inizia")
    assert r.status_code == 409 and r.json()["errore"] == "pillola_bloccata" and A in r.json()["messaggio"]
    l1 = c.get("/api/percorso?lingua=it").json()
    assert l1["sblocco"]["politica"] == "libero" and all(m["sbloccato"] for m in l1["moduli"])


# ================================================================ misura dei bot


def test_misura_forza_lo_sblocco_libero(dati_config):
    cfg2 = config_officina(config_da(dati_config))
    comb = mg.combinazioni()[0]
    c = mg.config_combinazione(cfg2, comb)
    assert c.prendi("percorso", "politica_sblocco") == "libero" and c.prendi("percorso", "moduli_aperti_dopo_tutti") == []
    assert cfg2.prendi("percorso", "politica_sblocco") == "prerequisiti"  # la config dell'Officina non cambia
    r = mg.misura(config_da(dati_con(dati_config, **{"alpha.modalita_alpha": False})), 1, spicchi=["PO10.4"], combs=[comb])
    assert r["sblocco_misura"] == "libero" and len(r["righe"]) == len(mg.BOT)
