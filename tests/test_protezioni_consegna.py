"""PROTEZIONI P2: consegna registrata delle pillole con quota; animazioni ed esercizi solo per le pillole ricevute
(PROGETTO_PROTEZIONI §2.1.3; fughe F5, F6, F7). Profilo beta vero, orologio finto."""
from __future__ import annotations

import json
from datetime import datetime, timedelta

import pytest

from corso.app import crea_app
from corso.consegna import (
    LIVELLO_1, LIVELLO_OFFICINA, ArchivioConsegne, Consegna, unita_per_esercizio_da_config,
)
from corso.errori import ErroreConfigurazione, ErroreDati
from corso.limiti import ErroreLimite
from tests.conftest import config_da
from tests.protezioni_aiuti import (
    EMAIL_BETA, ALTRA_BETA, app_beta, apri_officina, chiudi_officina, config_beta_inviti, entra, invita, metti,
    pillole_del_percorso,
)


@pytest.fixture
def beta(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    return app, cfg, codice, entra(app, EMAIL_BETA, codice)


def pillola(c, pid, prefisso="/api", lingua="it"):
    return c.get(f"{prefisso}/pillole/{pid}?lingua={lingua}")


def componente(app, pid, livello=1):
    cat = app.state.catalogo if livello == 1 else app.state.catalogo_officina
    return cat.lezioni[pid].componente


def con_lezione(app, pids, livello=1):
    cat = app.state.catalogo if livello == 1 else app.state.catalogo_officina
    return [p for p in pids if p in cat.lezioni]


# ------------------------------------------------------------ quota

def test_quota_429_con_orario_e_rilettura_libera(beta, orologio):
    app, cfg, codice, c = beta
    massimo, ore = cfg.prendi("protezioni", "consegna", "pillole_nuove"), cfg.prendi("protezioni", "consegna", "finestra_ore")
    assert (massimo, ore) == (10, 24)  # valori scelti da France (config, non codice; 10 dal 27/11/2026)
    pids = pillole_del_percorso(c)
    assert len(pids) > massimo + 2
    inizio = orologio()
    for pid in pids[:massimo]:
        assert pillola(c, pid).status_code == 200, pid
        orologio.avanza(0.1)
    r = pillola(c, pids[massimo])
    assert r.status_code == 429
    corpo = r.json()
    assert corpo["errore"] == "ritmo_schede" and corpo["massimo"] == massimo and corpo["ore"] == ore
    assert datetime.fromisoformat(corpo["libera_alle"]) == inizio + timedelta(hours=ore)  # la prima consegna + 24 ore
    assert int(r.headers["Retry-After"]) == corpo["riprova_fra_secondi"] == int((inizio + timedelta(hours=ore) - orologio()).total_seconds())
    assert str(massimo) in corpo["messaggio"] and "{" not in corpo["messaggio"]
    assert r.headers["Cache-Control"].startswith("no-store")  # anche i 429 escono con le intestazioni di protezione
    assert "lezione" not in corpo and "scaletta" not in r.text  # nessun contenuto nel rifiuto
    en = pillola(c, pids[massimo], lingua="en").json()["messaggio"]
    assert en != corpo["messaggio"] and "cards" in en
    # le pillole gia' ricevute si rileggono sempre, in ogni lingua, anche oltre quota
    for pid in pids[:massimo]:
        assert pillola(c, pid).status_code == 200 and pillola(c, pid, lingua="en").status_code == 200
    assert pillola(c, pids[massimo + 1]).status_code == 429
    # il rifiuto non ha registrato nulla
    assert len(app.state.consegna.consegnate(EMAIL_BETA)) == massimo


def test_la_quota_si_libera_scorrendo_dopo_24_ore(beta, orologio):
    app, cfg, codice, c = beta
    massimo, ore = app.state.consegna.massimo, app.state.consegna.ore
    pids = pillole_del_percorso(c)
    meta = massimo // 2
    for pid in pids[:meta]:
        assert pillola(c, pid).status_code == 200
    orologio.avanza(10)
    for pid in pids[meta:massimo]:
        assert pillola(c, pid).status_code == 200
    assert pillola(c, pids[massimo]).status_code == 429
    orologio.avanza(ore - 10 - 0.01)  # un attimo prima delle 24 ore dalla prima consegna
    c = entra(app, EMAIL_BETA, codice, chiave=c.coppia)  # la sessione (12 ore) nel frattempo e' scaduta (stesso browser)
    assert pillola(c, pids[massimo]).status_code == 429
    orologio.avanza(0.02)  # passate 24 ore dalle prime: si liberano quei posti, non gli altri
    for pid in pids[massimo:massimo + meta]:
        assert pillola(c, pid).status_code == 200, pid
    r = pillola(c, pids[massimo + meta])
    assert r.status_code == 429
    assert datetime.fromisoformat(r.json()["libera_alle"]) == orologio() - timedelta(hours=0.01) + timedelta(hours=10)


def test_pillola_chiusa_resta_409_e_non_consuma_quota(beta):
    app, cfg, codice, c = beta
    apri_officina(app)
    chiuse = [s["pillola"] for a in c.get("/api/officina/percorso?lingua=it").json()["anelli"] for s in a["spicchi"]
              if s.get("chiuso") or s.get("bloccato") or s.get("motivo_chiusura")]
    tutte = pillole_del_percorso(c, "/api/officina")
    stati = {pid: pillola(c, pid, "/api/officina").status_code for pid in tutte[-3:]}
    assert 409 in stati.values(), (stati, chiuse[:3])  # in beta le ultime unita' dell'Officina sono chiuse
    chiusa = next(p for p, s in stati.items() if s == 409)
    assert pillola(c, chiusa, "/api/officina").json()["errore"] == "pillola_bloccata"
    assert (LIVELLO_OFFICINA, chiusa) not in app.state.consegna.consegnate(EMAIL_BETA)


def test_quota_unica_per_i_due_livelli_e_per_persona(beta, orologio):
    app, cfg, codice, c = beta
    massimo = app.state.consegna.massimo
    apri_officina(app)
    l1, l2 = pillole_del_percorso(c), pillole_del_percorso(c, "/api/officina")
    for pid in l1[:massimo - 1]:
        assert pillola(c, pid).status_code == 200
    assert pillola(c, l2[0], "/api/officina").status_code == 200  # l'ottava e' dell'Officina
    assert pillola(c, l1[massimo], "/api").status_code == 429  # ...e conta anche per il livello 1
    assert pillola(c, l2[0], "/api/officina").status_code == 200
    assert app.state.consegna.consegnate(EMAIL_BETA) == {(LIVELLO_1, p) for p in l1[:massimo - 1]} | {(LIVELLO_OFFICINA, l2[0])}
    # un'altra persona ha la sua quota intera
    altra = entra(app, ALTRA_BETA, invita(cfg, orologio, ALTRA_BETA))
    assert pillola(altra, l1[massimo]).status_code == 200


def test_ricomincia_il_percorso_non_azzera_la_quota(beta):
    app, cfg, codice, c = beta
    massimo = app.state.consegna.massimo
    pids = pillole_del_percorso(c)
    for pid in pids[:massimo]:
        assert pillola(c, pid).status_code == 200
    assert c.post("/api/percorso/ricomincia").status_code == 200
    nuove = [p for p in pillole_del_percorso(c) if p not in pids[:massimo]]
    assert pillola(c, nuove[0]).status_code == 429
    assert pillola(c, pids[0]).status_code == 200


def test_registro_delle_consegne_su_disco_senza_email(beta, tmp_path, orologio):
    app, cfg, codice, c = beta
    pid = pillole_del_percorso(c)[0]
    assert not any((tmp_path / "stato").rglob("consegne/*.json"))  # chi non ha aperto nulla non ha file
    assert c.get("/api/stato?lingua=it").status_code == 200  # stato «vecchio», senza consegne: si legge come sempre
    prima = orologio()
    assert pillola(c, pid).status_code == 200
    orologio.avanza(1)
    assert pillola(c, pid).status_code == 200  # la rilettura non sposta l'istante della prima consegna
    f = ArchivioConsegne.file_di(tmp_path / "stato", cfg, EMAIL_BETA)
    assert f.is_file() and EMAIL_BETA not in f.name and EMAIL_BETA not in f.read_text(encoding="utf-8")
    dati = json.loads(f.read_text(encoding="utf-8"))
    assert dati["consegne"] == [{"livello": LIVELLO_1, "pillola": pid, "prima": prima.isoformat().replace("+00:00", "Z")}]
    assert [x.name for x in (tmp_path / "stato").glob("*.json")] == [next((tmp_path / "stato").glob("*.json")).name]
    # file rovinato: errore dichiarato, mai «nessuna consegna» in silenzio
    f.write_text("{rotto", encoding="utf-8")
    r = pillola(c, pid)
    assert r.status_code == 500 and r.json()["errore"] == "dati" and "consegne" in r.json()["messaggio"]


# ------------------------------------------------------------ animazioni (F6)

def test_animazione_solo_delle_pillole_ricevute(beta):
    app, cfg, codice, c = beta
    pids = con_lezione(app, pillole_del_percorso(c))
    a, b = pids[0], next(p for p in pids[1:] if componente(app, p) != componente(app, pids[0]))
    assert c.get(f"/protetto/animazioni/{componente(app, a)}.js").status_code == 404  # prima della pillola
    assert pillola(c, a).status_code == 200
    r = c.get(f"/protetto/animazioni/{componente(app, a)}.js")
    assert r.status_code == 200 and "javascript" in r.headers["content-type"]
    negata = c.get(f"/protetto/animazioni/{componente(app, b)}.js")
    inesistente = c.get("/protetto/animazioni/non_esiste.js")
    assert negata.status_code == inesistente.status_code == 404
    # stessa risposta di un file che non c'e': non si conferma l'esistenza del modulo
    assert negata.json()["errore"] == inesistente.json()["errore"] == "non_trovato"
    assert negata.json()["messaggio"].replace(componente(app, b), "X") == inesistente.json()["messaggio"].replace("non_esiste", "X")
    assert c.get("/protetto/kit/kit_animazioni.js").status_code == 200  # il kit comune non ha contenuti: resta


def test_animazioni_dell_officina_solo_a_cancello_aperto(beta):
    """F6 misurata: 49 animazioni dell'Officina su 49 scaricabili a Officina chiusa. Ora: nessuna."""
    app, cfg, codice, c = beta
    solo_l2 = sorted({l.componente for l in app.state.catalogo_officina.tutte_le_lezioni()}
                     - {l.componente for l in app.state.catalogo.tutte_le_lezioni()})
    assert len(solo_l2) >= 40
    assert {c.get(f"/protetto/animazioni/{n}.js").status_code for n in solo_l2[:20]} == {404}
    apri_officina(app)
    pid = con_lezione(app, pillole_del_percorso(c, "/api/officina"), livello=2)[0]
    nome = componente(app, pid, livello=2)
    assert c.get(f"/protetto/animazioni/{nome}.js").status_code == 404  # cancello aperto ma pillola non ricevuta
    assert pillola(c, pid, "/api/officina").status_code == 200
    assert c.get(f"/protetto/animazioni/{nome}.js").status_code == 200
    chiudi_officina(app)  # pillola ricevuta ma cancello richiuso: di nuovo 404
    assert c.get(f"/protetto/animazioni/{nome}.js").status_code == 404


# ------------------------------------------------------------ esercizi (F7)

def test_esercizio_del_livello_1_solo_dopo_una_pillola_della_sua_unita(beta):
    app, cfg, codice, c = beta
    mappa = unita_per_esercizio_da_config(cfg, "protezioni", "consegna", "esercizi_livello1", inverti=False)
    elenco = c.get("/api/esercizi?lingua=it")
    assert elenco.status_code == 200  # l'elenco (titoli e stato) resta
    numeri = [e["numero"] for e in elenco.json()["esercizi"]]
    assert sorted(mappa) == sorted(numeri)
    for n in numeri:  # utente appena entrato: nessuna scheda (F7: prima erano 6 su 6)
        r = c.get(f"/api/esercizi/{n}?lingua=it")
        assert r.status_code == 409 and r.json()["errore"] == "esercizio_non_ancora", n
        assert mappa[n] in r.json()["messaggio"]
    n = numeri[0]
    assert "card" in c.get(f"/api/esercizi/{n}?lingua=en").json()["messaggio"]
    for metodo, indirizzo, corpo in (("post", f"/api/esercizi/{n}/azione?lingua=it", {"nome": "x", "parametri": {}}),
                                     ("post", f"/api/esercizi/{n}/verifica", None),
                                     ("post", f"/api/esercizi/{n}/ricomincia?lingua=it", None),
                                     ("get", f"/api/esercizi/{n}/tentativi", None),
                                     ("get", f"/api/esercizi/{n}/tentativi/1", None),
                                     ("post", f"/api/esercizi/{n}/tentativi/1/ricorreggi", None)):
        r = getattr(c, metodo)(indirizzo, **({"json": corpo} if corpo is not None else {}))
        assert r.status_code == 409 and r.json()["errore"] == "esercizio_non_ancora", indirizzo
    # una pillola dell'unita' dell'esercizio lo apre; gli esercizi delle altre unita' restano chiusi
    unita = mappa[n]
    pid = next(p.id for m in app.state.catalogo.corso.moduli if m.id == unita for p in m.pillole)
    assert pillola(c, pid).status_code == 200
    scheda = c.get(f"/api/esercizi/{n}?lingua=it")
    assert scheda.status_code == 200 and scheda.json()["numero"] == n
    assert c.get(f"/api/esercizi/{n}/tentativi").status_code == 200
    altro = next(k for k in numeri if mappa[k] != unita)
    assert c.get(f"/api/esercizi/{altro}?lingua=it").status_code == 409
    assert c.get("/api/esercizi/99?lingua=it").status_code == 404  # numero inesistente: l'errore di sempre
    app.state.esercizi.chiudi()


def test_esercizio_e_guidato_dell_officina_solo_dopo_la_pillola(beta):
    app, cfg, codice, c = beta
    apri_officina(app)
    mappa = unita_per_esercizio_da_config(cfg, "officina", "esercizi_per_unita", inverti=True)
    n = min(mappa)
    r = c.get(f"/api/officina/esercizi/{n}?lingua=it")
    assert r.status_code == 409 and r.json()["errore"] == "esercizio_non_ancora"
    guidati = app.state.guidati_officina.esercizi
    eid, guidato = next(iter(sorted(guidati.items())))
    aperte = pillole_del_percorso(c, "/api/officina")
    assert c.get(f"/api/officina/guidati/{eid}?lingua=it").status_code == 409
    r = c.post(f"/api/officina/guidati/{eid}/passi/x?lingua=it", json={"testo": "x"})
    assert r.status_code == 409 and r.json()["errore"] == "esercizio_non_ancora"
    assert c.get("/api/officina/guidati/non-esiste?lingua=it").status_code in (400, 404)  # l'errore di sempre
    assert guidato.pillola in aperte
    # pillole «ricevute» scritte nel registro come le scrive il server (in beta le unita' dopo la prima sono chiuse
    # per prerequisiti: arrivarci rispondendo richiederebbe centinaia di domande)
    assert app.state.consegna.registra_pillola(LIVELLO_OFFICINA, EMAIL_BETA, guidato.pillola) is True
    r = c.get(f"/api/officina/guidati/{eid}?lingua=it")
    assert r.json().get("errore") != "esercizio_non_ancora" and r.status_code in (200, 409)
    # esercizio numerato: una pillola di un'ALTRA unita' non basta, una della sua si'
    moduli = {m.id: [p.id for p in m.pillole] for m in app.state.catalogo_officina.corso.moduli}
    n = next(k for k in sorted(mappa) if guidato.pillola not in moduli[mappa[k]])
    assert c.get(f"/api/officina/esercizi/{n}?lingua=it").status_code == 409
    assert app.state.consegna.registra_pillola(LIVELLO_OFFICINA, EMAIL_BETA, moduli[mappa[n]][-1]) is True
    assert c.get(f"/api/officina/esercizi/{n}?lingua=it").status_code == 200
    app.state.esercizi.chiudi()
    app.state.esercizi_officina.chiudi()


# ------------------------------------------------------------ interruttore spento = oggi

def test_interruttore_spento_comportamento_di_oggi(client_dentro, tmp_path):
    app = client_dentro.app
    assert app.state.consegna.attiva is False
    pids = pillole_del_percorso(client_dentro)
    aperte = [p for p in pids if client_dentro.get(f"/api/pillole/{p}?lingua=it").status_code == 200]
    assert len(aperte) == len(pids) > app.state.consegna.massimo  # nessuna quota
    mai_aperta_l2 = next(iter(app.state.catalogo_officina.lezioni.values())).componente
    assert client_dentro.get(f"/protetto/animazioni/{mai_aperta_l2}.js").status_code == 200  # come oggi
    assert client_dentro.get("/api/esercizi/1?lingua=it").status_code == 200
    assert not any(tmp_path.rglob("consegne"))  # nulla si scrive
    assert app.state.consegna.registra_pillola(LIVELLO_1, "x@esempio.it", pids[0]) is False
    app.state.consegna.autorizza_guidato(LIVELLO_OFFICINA, "x@esempio.it", "PO1.N1")
    app.state.esercizi.chiudi()


# ------------------------------------------------------------ configurazione

def test_esercizio_attivo_senza_unita_ferma_l_avvio(dati_config, tmp_path, orologio):
    def avvia(**modifiche):
        cfg = config_beta_inviti(dati_config, tmp_path, **modifiche)
        invita(cfg, orologio, f"x{len(modifiche)}{abs(hash(str(modifiche)))}@esempio.it")
        return crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "s", cartella_esercizi=tmp_path / "e")

    mappa = {k: v for k, v in dati_config["protezioni"]["consegna"]["esercizi_livello1"].items()}
    senza = {k: v for k, v in mappa.items() if k != "3"}
    with pytest.raises(ErroreConfigurazione) as e:
        avvia(**{"protezioni.consegna.esercizi_livello1": senza})
    assert "esercizi_livello1" in str(e.value) and "esercizio 3" in str(e.value)
    with pytest.raises(ErroreConfigurazione) as e:
        avvia(**{"protezioni.consegna.esercizi_livello1": {**mappa, "3": "M99"}})
    assert "M99" in str(e.value)
    # Officina: stessa regola sulla mappa officina.esercizi_per_unita (qui provata sul collegamento diretto)
    app = avvia()
    with pytest.raises(ErroreConfigurazione) as e:
        app.state.consegna.collega_esercizi(LIVELLO_OFFICINA, app.state.catalogo_officina, {7: "O1"}, [7, 8],
                                            "officina.esercizi_per_unita")
    assert "officina.esercizi_per_unita" in str(e.value) and "esercizio 8" in str(e.value)
    app.state.esercizi.chiudi()
    app.state.esercizi_officina.chiudi()
    for sbagliata in (0, True, "8"):
        with pytest.raises(ErroreConfigurazione, match="protezioni.consegna.pillole_nuove"):
            avvia(**{"protezioni.consegna.pillole_nuove": sbagliata})


def test_mappa_esercizi_da_config_voci_non_valide(dati_config):
    def cfg_con(mappa):
        dati = json.loads(json.dumps(dati_config))
        metti(dati, "protezioni.consegna.esercizi_livello1", mappa)
        return config_da(dati)

    assert unita_per_esercizio_da_config(cfg_con({"_why": "x", "1": "M1", "2": "M3"}), "protezioni", "consegna",
                                         "esercizi_livello1", inverti=False) == {1: "M1", 2: "M3"}
    for sbagliata in ({"uno": "M1"}, {"1": 3}, {"1": "M1", "01": "M2"}):
        with pytest.raises(ErroreConfigurazione, match="esercizi_livello1"):
            unita_per_esercizio_da_config(cfg_con(sbagliata), "protezioni", "consegna", "esercizi_livello1", inverti=False)
    for sbagliata in ({"M1": True}, {"M1": "x"}, {"M1": 1, "M2": 1}):
        with pytest.raises(ErroreConfigurazione, match="esercizi_livello1"):
            unita_per_esercizio_da_config(cfg_con(sbagliata), "protezioni", "consegna", "esercizi_livello1", inverti=True)
    assert unita_per_esercizio_da_config(cfg_con({"M1": 1, "M0": None}), "protezioni", "consegna",
                                         "esercizi_livello1", inverti=True) == {1: "M1"}


def test_testi_mancanti_fermano_l_avvio_e_ascoltatori(dati_config, cfg, tmp_path, orologio):
    testi = json.loads(cfg.percorso_file("interfaccia").read_text(encoding="utf-8"))
    for chiave in ("ritmo_schede", "ritmo_schede_quando", "esercizio_non_ancora"):
        assert all(testi[chiave][lingua].strip() for lingua in cfg.lingue())
    with pytest.raises(ErroreConfigurazione, match="esercizio_non_ancora"):
        Consegna(cfg, orologio, tmp_path, {k: v for k, v in testi.items() if k != "esercizio_non_ancora"})
    dati = json.loads(json.dumps(dati_config))
    metti(dati, "protezioni.consegna.attiva", True)
    metti(dati, "protezioni.consegna.pillole_nuove", 1)
    consegna = Consegna(config_da(dati), orologio, tmp_path, testi)
    eventi = []
    consegna.ascoltatori.append(lambda evento, d: eventi.append((evento, d["pillola"])))
    assert consegna.registra_pillola(LIVELLO_1, EMAIL_BETA, "P1.1") is True
    assert consegna.registra_pillola(LIVELLO_1, EMAIL_BETA, "P1.1") is False
    with pytest.raises(ErroreLimite) as e:
        consegna.registra_pillola(LIVELLO_1, EMAIL_BETA, "P1.2", "en")
    assert e.value.codice == "ritmo_schede" and e.value.secondi == 24 * 3600
    assert eventi == [("pillola_consegnata", "P1.1"), ("quota_superata", "P1.2")]
