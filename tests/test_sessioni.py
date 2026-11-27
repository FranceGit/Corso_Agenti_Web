"""PROTEZIONI P1: sessione su un solo dispositivo, sessioni che sopravvivono al riavvio, cookie Secure
(PROGETTO_PROTEZIONI §2.3.2)."""
from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from corso.account import Sessioni, impronta_token
from corso.app import crea_app
from corso.errori import ErroreAccesso, ErroreConfigurazione, ErroreDati
from tests.conftest import EMAIL, codice_valido, config_da
from tests.protezioni_aiuti import (
    ALTRA_BETA, EMAIL_BETA, ClientBeta, app_beta, config_beta_inviti, controlla_permessi, entra, invita, metti,
)


def cfg_con(dati_config, **modifiche):
    dati = json.loads(json.dumps(dati_config))
    for k, v in modifiche.items():
        metti(dati, k, v)
    return config_da(dati)


def file_sessioni(cfg, cartella):
    return cartella / cfg.prendi("account", "cartella_sessioni") / cfg.prendi("account", "file_sessioni")


# ------------------------------------------------------------ un dispositivo alla volta

def test_alpha_nessun_vincolo_due_dispositivi_insieme(client, tmp_path):
    """Profilo di oggi: la stessa email entra da due browser e restano validi tutti e due (come sempre)."""
    altro = TestClient(client.app)
    for c in (client, altro):
        assert c.post("/api/accesso", json={"email": EMAIL, "codice": codice_valido()}).status_code == 200
    assert [c.get("/api/stato?lingua=it").status_code for c in (client, altro)] == [200, 200]
    assert "secure" not in client.post("/api/accesso", json={"email": EMAIL, "codice": codice_valido()}).headers["set-cookie"].lower()
    assert not any(tmp_path.rglob("sessioni_attive.json"))  # alpha: sessioni solo in memoria


def test_beta_il_secondo_accesso_chiude_il_primo(dati_config, tmp_path, orologio):
    # DISPOSITIVO-SEGNALAZIONI: telefono e PC sono due browser diversi, quindi l'invito ne lega due (con uno solo il PC
    # sarebbe rifiutato prima di arrivare alla sessione: tests/test_dispositivo.py). La sessione unica resta la stessa.
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **{"protezioni.dispositivo.browser_per_invito": 2})
    codice_b = invita(cfg, orologio, ALTRA_BETA)
    telefono = entra(app, EMAIL_BETA, codice)
    collega = entra(app, ALTRA_BETA, codice_b)
    assert telefono.get("/api/stato?lingua=it").status_code == 200
    pc = entra(app, EMAIL_BETA, codice)
    r = telefono.get("/api/stato?lingua=it")
    assert r.status_code == 401 and r.json()["errore"] == "sessione_sostituita"
    assert telefono.get("/api/percorso?lingua=it").json()["errore"] == "sessione_sostituita"  # lo ripete finche' non rientra
    assert pc.get("/api/stato?lingua=it").status_code == 200
    assert collega.get("/api/stato?lingua=it").status_code == 200  # le altre persone non c'entrano
    # il telefono rientra: ora e' il PC a essere chiuso (si buttano fuori a vicenda)
    assert telefono.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).status_code == 200
    assert telefono.get("/api/stato?lingua=it").status_code == 200
    assert pc.get("/api/stato?lingua=it").json()["errore"] == "sessione_sostituita"
    # passata la durata della sessione il vecchio token e' solo «accesso richiesto»
    orologio.avanza(cfg.prendi("account", "durata_sessione_ore") + 0.01)
    assert pc.get("/api/stato?lingua=it").json()["errore"] == "accesso"


def test_con_due_sessioni_restano_le_due_piu_recenti(dati_config, orologio):
    s = Sessioni(cfg_con(dati_config, **{"account.sessioni_per_utente": 2}), orologio)
    primo, secondo = s.crea(EMAIL), s.crea(EMAIL)  # stesso istante: decide l'ordine di creazione
    altro = s.crea("altra@esempio.it")
    assert s.email_di(primo) == s.email_di(secondo) == EMAIL
    terzo = s.crea(EMAIL)
    with pytest.raises(ErroreAccesso) as e:
        s.email_di(primo)
    assert e.value.codice == "sessione_sostituita"
    assert s.email_di(secondo) == s.email_di(terzo) == EMAIL and s.email_di(altro) == "altra@esempio.it"


def test_uscita_non_lascia_la_sessione_come_sostituita(dati_config, orologio):
    s = Sessioni(cfg_con(dati_config, **{"account.sessioni_per_utente": 1}), orologio)
    token = s.crea(EMAIL)
    s.chiudi(token)
    s.chiudi(token)  # due volte: nessun errore
    with pytest.raises(ErroreAccesso) as e:
        s.email_di(token)
    assert e.value.codice == "accesso"
    nuovo = s.crea(EMAIL)  # nessuna sessione da sostituire
    assert s.email_di(nuovo) == EMAIL and s._sostituite == {}


@pytest.mark.parametrize("valore", [0, -1, True, "1", 1.5])
def test_sessioni_per_utente_non_valido_ferma_l_avvio(dati_config, orologio, valore):
    with pytest.raises(ErroreConfigurazione, match="account.sessioni_per_utente"):
        Sessioni(cfg_con(dati_config, **{"account.sessioni_per_utente": valore}), orologio)


# ------------------------------------------------------------ persistenza

def test_sessioni_ritrovate_dopo_il_riavvio_senza_token_su_disco(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    c = entra(app, EMAIL_BETA, codice)
    vecchio = entra(app, EMAIL_BETA, codice, chiave=c.coppia)  # DISPOSITIVO-SEGNALAZIONI: stesso browser legato
    token_chiuso, token = c.cookies.get(cfg.prendi("account", "nome_cookie")), vecchio.cookies.get(cfg.prendi("account", "nome_cookie"))
    f = file_sessioni(cfg, tmp_path / "stato")
    testo = f.read_text(encoding="utf-8")
    assert token not in testo and token_chiuso not in testo  # mai il token: solo l'impronta
    assert impronta_token(token) in testo and impronta_token(token_chiuso) in testo
    controlla_permessi(f, int(cfg.prendi("account", "permessi_file"), 8), app)
    # riavvio: una nuova app sulla stessa cartella di stato
    riavviata = crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "stato", cartella_esercizi=tmp_path / "esercizi")
    dopo = ClientBeta(riavviata)
    dopo.cookies.set(cfg.prendi("account", "nome_cookie"), token)
    assert dopo.get("/api/stato?lingua=it").json()["email"] == EMAIL_BETA
    sostituito = ClientBeta(riavviata)
    sostituito.cookies.set(cfg.prendi("account", "nome_cookie"), token_chiuso)
    assert sostituito.get("/api/stato?lingua=it").json()["errore"] == "sessione_sostituita"
    # l'uscita si salva: dopo un altro riavvio la sessione non torna
    assert dopo.post("/api/uscita").status_code == 200
    ancora = ClientBeta(crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "stato", cartella_esercizi=tmp_path / "esercizi"))
    ancora.cookies.set(cfg.prendi("account", "nome_cookie"), token)
    assert ancora.get("/api/stato?lingua=it").json()["errore"] == "accesso"


def test_al_riavvio_le_sessioni_scadute_non_tornano(dati_config, tmp_path, orologio):
    cfg = cfg_con(dati_config, **{"account.persistenza_sessioni": True, "account.sessioni_per_utente": 1})
    s = Sessioni(cfg, orologio, cartella=tmp_path)
    vecchia = s.crea(EMAIL)
    viva = s.crea(EMAIL)
    orologio.avanza(1)
    recente = s.crea("altra@esempio.it")
    orologio.avanza(cfg.prendi("account", "durata_sessione_ore") - 0.5)
    dopo = Sessioni(cfg, orologio, cartella=tmp_path)
    assert dopo.email_di(recente) == "altra@esempio.it"
    for token in (vecchia, viva):
        with pytest.raises(ErroreAccesso) as e:
            dopo.email_di(token)
        assert e.value.codice == "accesso"
    assert dopo._sostituite == {}
    # la scadenza scoperta durante l'uso si salva
    orologio.avanza(1)
    with pytest.raises(ErroreAccesso, match="scaduta"):
        dopo.email_di(recente)
    assert json.loads(file_sessioni(cfg, tmp_path).read_text(encoding="utf-8"))["attive"] == {}


def test_persistenza_senza_cartella_o_file_rovinato(dati_config, tmp_path, orologio):
    cfg = cfg_con(dati_config, **{"account.persistenza_sessioni": True})
    with pytest.raises(ErroreConfigurazione, match="persistenza_sessioni"):
        Sessioni(cfg, orologio)
    Sessioni(cfg, orologio, cartella=tmp_path).crea(EMAIL)
    file_sessioni(cfg, tmp_path).write_text("{rotto", encoding="utf-8")
    with pytest.raises(ErroreDati, match="illeggibile"):
        Sessioni(cfg, orologio, cartella=tmp_path)


def test_controllo_dell_invito_a_ogni_richiesta_chiude_la_sessione(dati_config, orologio):
    visti = []

    def controllo(invito):
        visti.append(invito)
        if len(visti) > 1:
            raise ErroreAccesso("invito scaduto", codice="invito_scaduto")

    s = Sessioni(cfg_con(dati_config), orologio, controllo=controllo)
    token = s.crea(EMAIL, "inv1")
    assert s.sessione_di(token).invito == "inv1"
    with pytest.raises(ErroreAccesso) as e:
        s.email_di(token)
    assert e.value.codice == "invito_scaduto" and visti == ["inv1", "inv1"]
    with pytest.raises(ErroreAccesso) as e:
        s.email_di(token)
    assert e.value.codice == "accesso" and len(visti) == 2


# ------------------------------------------------------------ cookie

def test_cookie_secure_secondo_config(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    primo = ClientBeta(app)
    r = primo.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice})
    cookie = r.headers["set-cookie"].lower()
    assert "secure" in cookie and "httponly" in cookie and "samesite=strict" in cookie
    assert codice.lower() not in cookie
    # su http (senza HTTPS) il browser non rimanda un cookie Secure: la sessione non si apre
    in_chiaro = ClientBeta(app, base_url="http://testserver", chiave=primo.coppia)  # DISPOSITIVO-SEGNALAZIONI: stesso browser
    assert in_chiaro.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).status_code == 200
    assert in_chiaro.get("/api/stato?lingua=it").status_code == 401


def test_file_delle_sessioni_non_e_uno_stato_studente(dati_config, tmp_path, orologio):
    """Il file delle sessioni sta in una sottocartella: chi elenca gli stati (*.json) non lo incontra."""
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    entra(app, EMAIL_BETA, codice)
    assert file_sessioni(cfg, tmp_path / "stato").is_file()
    assert [f.name for f in (tmp_path / "stato").glob("*.json")] == [next((tmp_path / "stato").glob("*.json")).name]
    assert config_beta_inviti(dati_config, tmp_path).prendi("account", "persistenza_sessioni") is True
