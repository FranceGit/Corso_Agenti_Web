"""PROTEZIONI P2: limiti di velocita' con risposta 429 (PROGETTO_PROTEZIONI §2.1.4; fuga F4).
Ogni limite: sotto soglia passa, sopra 429 con Retry-After, dopo la finestra di nuovo ammesso (orologio finto)."""
from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from corso.app import crea_app
from corso.errori import ErroreConfigurazione
from corso.limiti import ERRORE_TROPPE_RICHIESTE, SENZA_INDIRIZZO, ErroreLimite, Finestra, Limiti
from tests.conftest import EMAIL, codice_valido, config_da
from tests.protezioni_aiuti import ALTRA_BETA, EMAIL_BETA, ClientBeta, app_beta, config_beta, entra, invita, metti


def limite(cfg, nome):
    return (cfg.prendi("protezioni", "limiti", nome, "massimo"), cfg.prendi("protezioni", "limiti", nome, "finestra_secondi"))


def accesso(c, email, codice, **kw):
    return c.post("/api/accesso", json={"email": email, "codice": codice}, **kw)


@pytest.fixture
def beta(dati_config, tmp_path, orologio):
    return app_beta(dati_config, tmp_path, orologio)


def test_valori_della_config(cfg):
    """I valori proposti dal progetto, letti dalla config (cambiarli non richiede codice)."""
    assert limite(cfg, "accesso_per_ip") == (10, 600)
    assert limite(cfg, "accesso_falliti_per_email") == (5, 3600)
    assert limite(cfg, "richieste_per_utente") == (120, 60)
    assert limite(cfg, "richieste_per_ip") == (300, 60)
    assert cfg.prendi("protezioni", "limiti", "proxy_fidati") == []


def test_accesso_per_indirizzo_429_poi_di_nuovo_ammesso(beta, orologio):
    """F4 misurata: 300 codici sbagliati in 0,6 secondi, 300 risposte 401. Ora dall'undicesimo: 429."""
    app, cfg, codice = beta
    massimo, finestra = limite(cfg, "accesso_per_ip")
    c = ClientBeta(app)
    raffica = 50  # (con 300 scatterebbe anche il limite di richieste per indirizzo, che ha la sua prova)
    stati = [accesso(c, f"x{i}@esempio.invalid", f"SBAGLIATO-{i}").status_code for i in range(raffica)]
    assert stati == [401] * massimo + [429] * (raffica - massimo)
    r = accesso(c, EMAIL_BETA, codice)  # anche col codice giusto: l'indirizzo aspetta
    assert r.status_code == 429 and r.json()["errore"] == ERRORE_TROPPE_RICHIESTE
    assert int(r.headers["Retry-After"]) == r.json()["riprova_fra_secondi"] == finestra
    assert "10 min" in r.json()["messaggio"] and "{" not in r.json()["messaggio"]
    assert r.headers["Cache-Control"].startswith("no-store") and "set-cookie" not in r.headers
    orologio.avanza((finestra - 1) / 3600)
    assert accesso(c, EMAIL_BETA, codice).status_code == 429
    orologio.avanza(2 / 3600)
    assert accesso(c, EMAIL_BETA, codice).status_code == 200  # passata la finestra si rientra da soli


def test_accessi_falliti_per_email_bloccano_anche_il_codice_giusto(beta, orologio):
    app, cfg, codice = beta
    massimo, finestra = limite(cfg, "accesso_falliti_per_email")
    codice_b = invita(cfg, orologio, ALTRA_BETA)
    c = ClientBeta(app)
    assert [accesso(c, f" {EMAIL_BETA.upper()} ", "SBAGLIATO").status_code for _ in range(massimo)] == [401] * massimo
    r = accesso(c, EMAIL_BETA, codice)
    assert r.status_code == 429 and int(r.headers["Retry-After"]) == finestra
    assert accesso(c, ALTRA_BETA, codice_b).status_code == 200  # le altre email non c'entrano
    orologio.avanza(finestra / 3600 + 0.001)
    assert accesso(c, EMAIL_BETA, codice).status_code == 200
    assert accesso(c, EMAIL_BETA, codice).status_code == 200  # un accesso riuscito non conta fra i falliti


def test_richieste_per_utente_429_dopo_la_soglia(beta, orologio):
    app, cfg, codice = beta
    massimo, finestra = limite(cfg, "richieste_per_utente")
    c = entra(app, EMAIL_BETA, codice)
    altra = entra(app, ALTRA_BETA, invita(cfg, orologio, ALTRA_BETA))
    orologio.avanza(1)  # fuori dalla finestra degli accessi appena fatti
    c = entra(app, EMAIL_BETA, codice, chiave=c.coppia)  # DISPOSITIVO-SEGNALAZIONI: stesso browser legato
    stati = [c.get("/api/stato?lingua=it").status_code for _ in range(massimo + 5)]
    assert stati == [200] * massimo + [429] * 5
    r = c.get("/api/percorso?lingua=en")
    assert r.status_code == 429 and r.json()["errore"] == ERRORE_TROPPE_RICHIESTE and "Too many" in r.json()["messaggio"]
    assert c.get("/protetto/kit/kit_animazioni.js").status_code == 429  # anche i moduli protetti contano
    assert c.get("/shell/app.css").status_code == 200  # la shell non ha contenuti: non conta
    assert altra.get("/api/stato?lingua=it").status_code == 200  # un'altra persona (stesso indirizzo) non e' toccata
    orologio.avanza(finestra / 3600 + 0.0001)
    assert c.get("/api/stato?lingua=it").status_code == 200


def test_richieste_per_indirizzo_rete_di_sicurezza(beta, orologio):
    app, cfg, codice = beta
    massimo, finestra = limite(cfg, "richieste_per_ip")
    c = ClientBeta(app)
    stati = [c.get("/api/lingue").status_code for _ in range(massimo + 3)]
    assert stati == [200] * massimo + [429] * 3
    assert c.get("/").status_code == 200 and c.get("/shell/app.js").status_code == 200
    orologio.avanza(finestra / 3600 + 0.0001)
    assert c.get("/api/lingue").status_code == 200


def test_x_forwarded_for_ignorato_da_indirizzo_non_fidato(beta):
    app, cfg, codice = beta
    massimo, _ = limite(cfg, "accesso_per_ip")
    c = ClientBeta(app)
    # chi falsifica l'intestazione cambiando «indirizzo» a ogni tentativo viene contato lo stesso
    stati = [accesso(c, f"x{i}@esempio.invalid", "NO", headers={"X-Forwarded-For": f"10.0.0.{i}"}).status_code
             for i in range(massimo + 2)]
    assert stati == [401] * massimo + [429] * 2


def test_x_forwarded_for_letto_dal_proxy_fidato(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **{"protezioni.limiti.proxy_fidati": ["testclient"]})
    massimo, _ = limite(cfg, "accesso_per_ip")
    c = ClientBeta(app)
    da = lambda ip, i: accesso(c, f"x{i}@esempio.invalid", "NO", headers={"X-Forwarded-For": ip}).status_code  # noqa: E731
    assert [da("203.0.113.7", i) for i in range(massimo + 1)] == [401] * massimo + [429]
    assert da("203.0.113.8", 0) == 401  # un altro indirizzo dietro lo stesso proxy ha il suo contatore
    assert da("198.51.100.1, 203.0.113.7", 1) == 429  # conta l'ultimo indirizzo aggiunto dal proxy, non quello dichiarato dal cliente
    assert da("203.0.113.7, testclient", 2) == 429  # i proxy fidati in catena si saltano


def test_indirizzo_di_chi_chiama(dati_config, orologio):
    dati = json.loads(json.dumps(dati_config))
    metti(dati, "protezioni.limiti.proxy_fidati", ["10.0.0.1", "10.0.0.2"])
    lim = Limiti(config_da(dati), orologio)
    assert lim.indirizzo("198.51.100.9", {"X-Forwarded-For": "1.2.3.4"}) == "198.51.100.9"
    assert lim.indirizzo("10.0.0.1", {"X-Forwarded-For": "1.2.3.4, 5.6.7.8"}) == "5.6.7.8"
    assert lim.indirizzo("10.0.0.1", {"X-Forwarded-For": "1.2.3.4, 10.0.0.2"}) == "1.2.3.4"
    assert lim.indirizzo("10.0.0.1", {}) == "10.0.0.1"  # il proxy non dice per chi inoltra: conta lui
    assert lim.indirizzo("10.0.0.1", {"X-Forwarded-For": " , 10.0.0.2"}) == "10.0.0.1"
    assert lim.indirizzo(None, {"X-Forwarded-For": "1.2.3.4"}) == SENZA_INDIRIZZO


def test_interruttore_spento_nessun_limite_come_oggi(client, tmp_path):
    """Profilo alpha: i collaudi fanno migliaia di richieste dallo stesso indirizzo, nessun 429."""
    assert client.app.state.limiti.attivi is False
    assert {client.post("/api/accesso", json={"email": EMAIL, "codice": "NO"}).status_code for _ in range(40)} == {401}
    assert client.post("/api/accesso", json={"email": EMAIL, "codice": codice_valido()}).status_code == 200
    assert {client.get("/api/stato?lingua=it").status_code for _ in range(400)} == {200}
    lim = client.app.state.limiti
    lim.richiesta("/api/x", "1.2.3.4", EMAIL)
    lim.prima_dell_accesso("1.2.3.4", EMAIL)
    lim.accesso_fallito(EMAIL)
    assert all(f.chiavi() == 0 for f in lim.finestre.values())  # spenti: non contano nemmeno


def test_richiesta_rifiutata_non_conta_e_ascoltatori(dati_config, orologio):
    dati = json.loads(json.dumps(dati_config))
    metti(dati, "protezioni.limiti.attivi", True)
    metti(dati, "protezioni.limiti.richieste_per_ip", {"massimo": 2, "finestra_secondi": 10})
    metti(dati, "protezioni.limiti.richieste_per_utente", {"massimo": 1, "finestra_secondi": 10})
    lim = Limiti(config_da(dati), orologio)
    eventi = []
    lim.ascoltatori.append(lambda evento, d: eventi.append((evento, d["limite"], d["chiave"])))
    lim.richiesta("/api/a", "ip1", "u1")
    with pytest.raises(ErroreLimite) as e:
        lim.richiesta("/api/a", "ip1", "u1")  # l'utente e' pieno: rifiutata e NON contata per l'indirizzo
    assert e.value.codice == ERRORE_TROPPE_RICHIESTE and e.value.secondi == 10
    lim.richiesta("/api/a", "ip1", "u2")
    with pytest.raises(ErroreLimite):
        lim.richiesta("/api/a", "ip1", None)
    lim.richiesta("/altro", "ip1", "u1")  # rotta non contata
    assert eventi == [("limite_superato", "richieste_per_utente", "u1"), ("limite_superato", "richieste_per_ip", "ip1")]
    orologio.avanza(5 / 3600)
    with pytest.raises(ErroreLimite) as e:
        lim.richiesta("/api/a", "ip1", "u3")
    assert e.value.secondi == 5


def test_pulizia_dei_contatori_vuoti(dati_config, orologio):
    dati = json.loads(json.dumps(dati_config))
    metti(dati, "protezioni.limiti.attivi", True)
    metti(dati, "protezioni.limiti.pulizia_ogni_richieste", 50)
    lim = Limiti(config_da(dati), orologio)
    for i in range(49):
        lim.richiesta("/api/a", f"ip{i}", None)
    assert lim.finestre["richieste_per_ip"].chiavi() == 49
    orologio.avanza(1)
    lim.richiesta("/api/a", "ultimo", None)  # la cinquantesima fa pulizia: gli indirizzi di un'ora fa spariscono
    assert lim.finestre["richieste_per_ip"].chiavi() == 1
    f = Finestra("prova", 2, 10)
    assert f.attesa("mai_vista", orologio()) == 0


def test_config_non_valida_ferma_l_avvio(dati_config, tmp_path, orologio):
    for chiave, valore in (("protezioni.limiti.accesso_per_ip.massimo", 0),
                           ("protezioni.limiti.richieste_per_ip.finestra_secondi", True),
                           ("protezioni.limiti.richieste_per_utente.massimo", "120"),
                           ("protezioni.limiti.pulizia_ogni_richieste", -1),
                           ("protezioni.limiti.prefissi_contati", []),
                           ("protezioni.limiti.prefissi_contati", ["api"])):
        dati = json.loads(json.dumps(dati_config))
        metti(dati, chiave, valore)
        with pytest.raises(ErroreConfigurazione) as e:
            crea_app(config_da(dati), cartella_stato=tmp_path / "stato")  # anche con i limiti spenti: config controllata
        assert ".".join(chiave.split(".")[:3]) in str(e.value), chiave
    dati = json.loads(json.dumps(dati_config))
    del dati["protezioni"]["limiti"]["accesso_falliti_per_email"]
    with pytest.raises(ErroreConfigurazione, match="protezioni.limiti.accesso_falliti_per_email"):
        Limiti(config_da(dati), orologio)


def test_testo_troppe_richieste_obbligatorio(dati_config, cfg, tmp_path):
    testi = json.loads(cfg.percorso_file("interfaccia").read_text(encoding="utf-8"))
    assert all("{minuti}" in testi[ERRORE_TROPPE_RICHIESTE][lingua] for lingua in cfg.lingue())
    f = tmp_path / "interfaccia.json"
    f.write_text(json.dumps({k: v for k, v in testi.items() if k != ERRORE_TROPPE_RICHIESTE}), encoding="utf-8")
    dati = json.loads(json.dumps(dati_config))
    dati["percorsi_file"]["interfaccia"] = str(f)
    with pytest.raises(ErroreConfigurazione, match=ERRORE_TROPPE_RICHIESTE):
        crea_app(config_da(dati), cartella_stato=tmp_path / "stato")


def test_sessione_scaduta_o_assente_non_conta_come_utente(beta, orologio):
    app, cfg, codice = beta
    s = app.state.sessioni
    token = s.crea(EMAIL_BETA, app.state.inviti.elenco()[0].id)
    assert s.email_se_valida(token) == EMAIL_BETA
    assert s.email_se_valida(None) is None and s.email_se_valida("inventato") is None
    orologio.avanza(cfg.prendi("account", "durata_sessione_ore") + 0.01)
    assert s.email_se_valida(token) is None
