"""PROTEZIONI P3: registro degli accessi (PROGETTO_PROTEZIONI §2.2.3; fuga F12). Profilo beta vero, orologio finto,
client con indirizzo e browser noti: ogni evento scrive la sua riga con i soli campi previsti, senza email e senza
indirizzo intero; pulizia oltre la conservazione; interruttore spento = nessun file; cartella non scrivibile =
il server non parte."""
from __future__ import annotations

import hashlib
import json
import logging
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from corso.account import Sessioni
from corso.app import crea_app
from corso.config import Config
from corso.consegna import LIVELLO_1, LIVELLO_OFFICINA, unita_per_esercizio_da_config
from corso.errori import ErroreAccesso, ErroreConfigurazione, ErroreDati
from corso.inviti import TabellaInviti
from corso.protezioni import NON_ANCORA_REALIZZATE, verifica_avvio
from corso.registro import EVENTI, Registro, cartella_del_registro, file_del_giorno, giorno_del_file
from tests.conftest import EMAIL, codice_valido, config_da
from tests.protezioni_aiuti import (
    ALTRA_BETA, EMAIL_BETA, ClientBeta, app_beta, apri_officina, config_beta, config_beta_inviti, controlla_permessi, invita, metti,
    pillole_del_percorso,
)

IP = "203.0.113.77"
IP_TRONCATO = "203.0.113.0"
ALTRO_IP = "198.51.100.23"
BROWSER = "Mozilla/5.0 (prova del registro) Firefox/140.0"
ALTRO_BROWSER = "Mozilla/5.0 (secondo dispositivo) Chrome/150.0"
CAMPI = {"ora", "evento", "utente", "oggetto", "ip", "dispositivo"}


def impronta(testo: str) -> str:
    return hashlib.sha256(testo.encode("utf-8")).hexdigest()[:8]


def client(app, ip: str = IP, browser: str = BROWSER, chiave=None) -> ClientBeta:
    """browser "" = nessuna intestazione del browser (il client di prova altrimenti manda la sua).
    chiave = coppia di chiavi di un altro client (DISPOSITIVO-SEGNALAZIONI: lo stesso browser legato all'invito)."""
    return ClientBeta(app, client=(ip, 50000), headers={"User-Agent": browser}, chiave=chiave)


def entra(app, codice: str, email: str = EMAIL_BETA, **kw) -> ClientBeta:
    c = client(app, **kw)
    r = c.post("/api/accesso", json={"email": email, "codice": codice})
    assert r.status_code == 200, r.text
    return c


def righe(app) -> list[dict]:
    cartella = app.state.registro.cartella
    testo = "".join(f.read_text(encoding="utf-8") for f in sorted(cartella.glob("*.jsonl")))
    return [json.loads(r) for r in testo.splitlines()]


def testo_registro(app) -> str:
    return "".join(f.read_text(encoding="utf-8") for f in sorted(app.state.registro.cartella.glob("*.jsonl")))


def id_di(cfg, orologio, email: str = EMAIL_BETA) -> str:
    return next(i.id for i in TabellaInviti(cfg, orologio).elenco() if i.email == email)


@pytest.fixture
def beta(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    return app, cfg, codice


# ------------------------------------------------------------ ogni evento, con i soli campi previsti

def test_eventi_di_una_persona_senza_email_ne_indirizzo_intero(beta, orologio):
    app, cfg, codice = beta
    io = id_di(cfg, orologio)
    c = entra(app, codice)
    pid = pillole_del_percorso(c)[0]
    assert c.get(f"/api/pillole/{pid}?lingua=it").status_code == 200
    assert c.get(f"/api/pillole/{pid}?lingua=en").status_code == 200  # rilettura: nessuna seconda consegna
    comp = app.state.catalogo.lezioni[pid].componente
    assert c.get(f"/protetto/animazioni/{comp}.js").status_code == 200
    # esercizio del livello 1 della prima unita'
    mappa = unita_per_esercizio_da_config(cfg, "protezioni", "consegna", "esercizi_livello1", inverti=False)
    modulo = next(m.id for m in app.state.catalogo.corso.moduli if pid in {p.id for p in m.pillole})
    n = next(k for k, u in sorted(mappa.items()) if u == modulo)
    assert c.get(f"/api/esercizi/{n}?lingua=it").status_code == 200
    assert c.post("/api/uscita").status_code == 200
    assert c.post("/api/uscita").status_code == 200  # gia' uscito: nessuna seconda riga
    app.state.esercizi.chiudi()

    tutte = righe(app)
    # DISPOSITIVO-SEGNALAZIONI: al primo accesso il browser si lega all'invito (evento dispositivo_registrato)
    assert [r["evento"] for r in tutte] == ["accesso_ok", "dispositivo_registrato", "pillola_consegnata", "animazione",
                                            "esercizio_scheda", "uscita"]
    for r in tutte:
        assert set(r) == CAMPI
        assert r["utente"] == io and r["ip"] == IP_TRONCATO and r["dispositivo"] == impronta(BROWSER)
        assert r["ora"].startswith(orologio().date().isoformat()) and r["ora"].endswith("+00:00")
    assert tutte[0]["oggetto"] is None
    assert tutte[1]["oggetto"] == "registrato"
    assert tutte[2]["oggetto"] == f"{LIVELLO_1}:{pid}"
    assert tutte[3]["oggetto"] == comp
    assert tutte[4]["oggetto"] == f"{LIVELLO_1}:{n}"
    testo = testo_registro(app)
    assert "@" not in testo and EMAIL_BETA not in testo and IP not in testo and BROWSER not in testo
    # un solo file, quello del giorno (UTC), leggibile solo dall'utente del server
    (f,) = app.state.registro.cartella.glob("*.jsonl")
    assert f == file_del_giorno(app.state.registro.cartella, orologio().date())
    controlla_permessi(f, int(cfg.prendi("protezioni", "registro", "permessi_file"), 8), app)


def test_rifiuti_scadenze_sostituzioni_e_limiti(beta, dati_config, tmp_path, orologio):
    app, cfg, codice = beta
    io = id_di(cfg, orologio)
    anonimo = client(app, ip=ALTRO_IP, browser="")
    # email sconosciuta e codice sbagliato: stesso rifiuto, nessuna persona attribuita
    assert anonimo.post("/api/accesso", json={"email": "nessuno@esempio.it", "codice": codice}).status_code == 401
    assert anonimo.post("/api/accesso", json={"email": EMAIL_BETA, "codice": "SBAGLIATO"}).status_code == 401
    # secondo dispositivo: il primo riceve 401 sessione_sostituita
    primo = entra(app, codice)
    # DISPOSITIVO-SEGNALAZIONI: lo stesso browser legato (stessa chiave) da un'altra rete e con un'altra intestazione
    secondo = entra(app, codice, ip=ALTRO_IP, browser=ALTRO_BROWSER, chiave=primo.coppia)
    r = primo.get("/api/stato?lingua=it")
    assert r.status_code == 401 and r.json()["errore"] == "sessione_sostituita"
    # quota delle pillole
    massimo = cfg.prendi("protezioni", "consegna", "pillole_nuove", tipo=int)
    pids = pillole_del_percorso(secondo)
    for pid in pids[:massimo]:
        assert secondo.get(f"/api/pillole/{pid}?lingua=it").status_code == 200
    assert secondo.get(f"/api/pillole/{pids[massimo]}?lingua=it").status_code == 429
    # invito scaduto durante l'uso, poi all'accesso
    invito = next(i for i in TabellaInviti(cfg, orologio).elenco() if i.id == io)
    orologio.ora = invito.scade_il - timedelta(hours=1)
    terzo = entra(app, codice, chiave=primo.coppia)
    orologio.avanza(2)
    r = terzo.get("/api/stato?lingua=it")
    assert r.status_code == 401 and r.json()["errore"] == "invito_scaduto"
    assert client(app, chiave=primo.coppia).post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).json()["errore"] == "invito_scaduto"

    tutte = righe(app)
    eventi = [r["evento"] for r in tutte]
    assert eventi[:2] == ["accesso_rifiutato", "accesso_rifiutato"]
    assert all(r["utente"] is None and r["oggetto"] == "accesso_negato" for r in tutte[:2])
    assert tutte[0]["ip"] == "198.51.100.0" and tutte[0]["dispositivo"] is None
    sostituita = next(r for r in tutte if r["evento"] == "sessione_sostituita")
    assert sostituita["utente"] == io and sostituita["dispositivo"] == impronta(BROWSER)  # il dispositivo buttato fuori
    assert eventi.count("pillola_consegnata") == massimo and eventi.count("accesso_ok") == 3
    assert eventi.count("sessione_sostituita") == 1  # la sessione del secondo, chiusa dal terzo, non e' piu' usata
    quota = next(r for r in tutte if r["evento"] == "quota_superata")
    assert quota["utente"] == io and quota["oggetto"] == f"{LIVELLO_1}:{pids[massimo]}"
    scaduti = [r for r in tutte if r["evento"] == "invito_scaduto"]
    assert [(r["utente"], r["oggetto"]) for r in scaduti] == [(io, "invito_scaduto")] * 2
    assert "@" not in testo_registro(app)


def test_limite_superato_senza_la_chiave_del_limite(beta, orologio):
    app, cfg, codice = beta
    tentativi = cfg.prendi("protezioni", "limiti", "accesso_per_ip", "massimo", tipo=int)
    c = client(app)
    stati = [c.post("/api/accesso", json={"email": f"x{i}@esempio.it", "codice": "NO"}).status_code
             for i in range(tentativi + 50)]
    assert stati[tentativi:] == [429] * 50  # cinquanta rifiuti, una riga sola
    limite = [r for r in righe(app) if r["evento"] == "limite_superato"]
    assert len(limite) == 1 and limite[0]["oggetto"] == "accesso_per_ip" and limite[0]["utente"] is None
    assert limite[0]["ip"] == IP_TRONCATO and IP not in testo_registro(app) and "@" not in testo_registro(app)
    # limite per persona entrata: la riga porta l'id dell'invito, mai l'email (che e' la chiave del limite)
    orologio.avanza(1)
    dentro = entra(app, codice)
    per_utente = cfg.prendi("protezioni", "limiti", "richieste_per_utente", "massimo", tipo=int)
    for _ in range(per_utente):
        dentro.get("/api/lingue")
    assert dentro.get("/api/lingue").status_code == 429
    ultima = righe(app)[-1]
    assert ultima["evento"] == "limite_superato" and ultima["oggetto"] == "richieste_per_utente"
    assert ultima["utente"] == id_di(cfg, orologio) and "@" not in testo_registro(app)
    # passata la pausa fra due righe, un nuovo superamento si scrive di nuovo
    prima = len(righe(app))
    assert dentro.get("/api/lingue").status_code == 429 and len(righe(app)) == prima
    orologio.ora += timedelta(seconds=cfg.prendi("protezioni", "registro", "secondi_fra_righe_limite", tipo=int))
    for _ in range(per_utente + 1):
        dentro.get("/api/lingue")
    assert [r["oggetto"] for r in righe(app)[prima:]] == ["richieste_per_utente"]


def test_revoca_durante_l_uso_e_sessione_sostituita_dopo_il_riavvio(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    io = id_di(cfg, orologio)
    primo = entra(app, codice)
    entra(app, codice, ip=ALTRO_IP, chiave=primo.coppia)  # DISPOSITIVO-SEGNALAZIONI: stesso browser legato
    # riavvio del server: le sessioni sostituite tornano con il loro invito (file delle sessioni)
    app2 = crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "stato", cartella_esercizi=tmp_path / "esercizi")
    vecchio = client(app2)
    vecchio.cookies = primo.cookies
    assert vecchio.get("/api/stato?lingua=it").json()["errore"] == "sessione_sostituita"
    assert [(r["evento"], r["utente"]) for r in righe(app2) if r["evento"] == "sessione_sostituita"] == [("sessione_sostituita", io)]
    # revoca: la sessione aperta finisce, il rifiuto e' attribuito all'invito
    terzo = entra(app2, codice, chiave=primo.coppia)
    TabellaInviti(cfg, orologio).revoca(EMAIL_BETA)
    r = terzo.get("/api/stato?lingua=it")
    assert r.status_code == 401 and r.json()["errore"] == "accesso_negato"
    assert (righe(app2)[-1]["evento"], righe(app2)[-1]["utente"]) == ("accesso_rifiutato", io)
    app.state.esercizi.chiudi()
    app2.state.esercizi.chiudi()


def test_officina_scheda_dell_esercizio_e_guidato(beta, orologio, monkeypatch):
    app, cfg, codice = beta
    c = entra(app, codice)
    apri_officina(app)
    guidati = app.state.guidati_officina.esercizi
    eid, guidato = next(iter(sorted(guidati.items())))
    assert app.state.consegna.registra_pillola(LIVELLO_OFFICINA, EMAIL_BETA, guidato.pillola) is True
    # la pillola del guidato e' ancora chiusa per prerequisiti (409 pillola_bloccata, nessuna riga): arrivarci
    # rispondendo richiederebbe centinaia di domande; qui conta che una vista servita scriva la sua riga
    assert c.get(f"/api/officina/guidati/{eid}?lingua=it").status_code == 409
    assert not [r for r in righe(app) if r["evento"] == "esercizio_scheda"]
    monkeypatch.setattr(app.state.guidati_officina, "vista", lambda email, eid, lingua: {"id": eid})
    assert c.get(f"/api/officina/guidati/{eid}?lingua=it").status_code == 200
    mappa = unita_per_esercizio_da_config(cfg, "officina", "esercizi_per_unita", inverti=True)
    moduli = {m.id: [p.id for p in m.pillole] for m in app.state.catalogo_officina.corso.moduli}
    n = min(mappa)
    app.state.consegna.registra_pillola(LIVELLO_OFFICINA, EMAIL_BETA, moduli[mappa[n]][0])
    assert c.get(f"/api/officina/esercizi/{n}?lingua=it").status_code == 200
    schede = [r["oggetto"] for r in righe(app) if r["evento"] == "esercizio_scheda"]
    assert schede == [f"{LIVELLO_OFFICINA}:{eid}", f"{LIVELLO_OFFICINA}:{n}"]
    # le pillole registrate fuori da una richiesta (qui dalla prova) non hanno indirizzo ne' dispositivo
    consegne = [r for r in righe(app) if r["evento"] == "pillola_consegnata"]
    assert consegne and all(r["ip"] is None and r["dispositivo"] is None for r in consegne)
    app.state.esercizi.chiudi()
    app.state.esercizi_officina.chiudi()


# ------------------------------------------------------------ interruttore spento: profilo alpha di oggi

def test_alpha_nessun_file_di_registro(tmp_path, orologio):
    app = crea_app(cartella_stato=tmp_path / "stato", orologio=orologio)
    assert app.state.registro.attivo is False
    c = TestClient(app)
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": codice_valido()}).status_code == 200
    pid = pillole_del_percorso(c)[0]
    assert c.get(f"/api/pillole/{pid}?lingua=it").status_code == 200
    assert c.get(f"/protetto/animazioni/{app.state.catalogo.lezioni[pid].componente}.js").status_code == 200
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": "SBAGLIATO"}).status_code == 401
    assert c.post("/api/uscita").status_code == 200
    assert not app.state.registro.cartella.exists()
    assert not list(tmp_path.rglob("*.jsonl"))
    # chiamate dirette con l'interruttore spento: nulla
    app.state.registro.evento("animazione", oggetto="x")
    app.state.registro.uscita()
    app.state.registro.errore_accesso(ErroreAccesso("x", codice="accesso_negato"))
    assert not app.state.registro.cartella.exists()


def test_beta_pretende_il_registro_e_non_lo_segnala_piu_come_mancante(dati_config, caplog):
    assert ("protezioni", "registro", "attivo") not in NON_ANCORA_REALIZZATE
    with pytest.raises(ErroreConfigurazione, match="protezioni.registro.attivo"):
        verifica_avvio(config_beta(dati_config, **{"protezioni.registro.attivo": False}))
    with caplog.at_level(logging.WARNING):
        verifica_avvio(config_beta(dati_config))
    assert "protezioni.registro" not in caplog.text


# ------------------------------------------------------------ conservazione

def test_pulizia_all_avvio_e_una_volta_al_giorno(dati_config, tmp_path, orologio, caplog):
    cfg = config_beta_inviti(dati_config, tmp_path)
    giorni = cfg.prendi("protezioni", "registro", "giorni_conservazione", tipo=int)
    cartella = cartella_del_registro(cfg, tmp_path / "stato")
    cartella.mkdir(parents=True)
    oggi = orologio().date()
    vecchio = file_del_giorno(cartella, oggi - timedelta(days=giorni + 1))
    limite = file_del_giorno(cartella, oggi - timedelta(days=giorni))
    altro = cartella / "appunti.txt"
    for f in (vecchio, limite, altro):
        f.write_text("{}\n", encoding="utf-8")
    with caplog.at_level(logging.WARNING):
        registro = Registro(cfg, orologio, tmp_path / "stato")
    assert not vecchio.exists() and limite.exists() and altro.exists()
    assert "cancellati 1 file" in caplog.text
    # passate le ore fra due pulizie, la scrittura seguente ripulisce (il file al limite ora e' oltre)
    orologio.avanza(cfg.prendi("protezioni", "registro", "ore_tra_pulizie", tipo=int))
    registro.evento("animazione", oggetto="x", utente=None)
    assert not limite.exists() and file_del_giorno(cartella, orologio().date()).exists()
    # prima delle ore fra due pulizie nessun nuovo giro
    vecchissimo = file_del_giorno(cartella, oggi - timedelta(days=10 * giorni))
    vecchissimo.write_text("{}\n", encoding="utf-8")
    orologio.avanza(1)
    registro.evento("animazione", oggetto="x", utente=None)
    assert vecchissimo.exists()
    assert registro.pulisci() == 1 and not vecchissimo.exists()
    assert giorno_del_file(altro) is None and giorno_del_file(vecchio) == oggi - timedelta(days=giorni + 1)


# ------------------------------------------------------------ errori espliciti

def test_cartella_non_scrivibile_ferma_l_avvio(dati_config, tmp_path, orologio):
    cfg = config_beta_inviti(dati_config, tmp_path)
    invita(cfg, orologio)
    cartella_del_registro(cfg, tmp_path / "stato").write_text("un file al posto della cartella", encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="protezioni.registro.cartella.*non parte"):
        crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "stato", cartella_esercizi=tmp_path / "esercizi")


def test_scrittura_fallita_durante_il_servizio_e_errore_esplicito(dati_config, tmp_path, orologio):
    cfg = config_beta_inviti(dati_config, tmp_path)
    registro = Registro(cfg, orologio, tmp_path / "stato")
    registro.cartella.rmdir()
    registro.cartella.write_text("non piu' una cartella", encoding="utf-8")
    with pytest.raises(ErroreDati, match="scrittura fallita"):
        registro.evento("animazione", oggetto="x", utente=None)


@pytest.mark.parametrize("chiave,valore,messaggio", [
    ("protezioni.registro.bit_ipv4", 32, "bit_ipv4"),
    ("protezioni.registro.bit_ipv6", 128, "bit_ipv6"),
    ("protezioni.registro.bit_ipv4", True, "bit_ipv4"),
    ("protezioni.registro.permessi_file", "rw", "permessi_file"),
    ("protezioni.registro.cartella", "a/b", "protezioni.registro.cartella"),
    ("protezioni.registro.cartella", "", "protezioni.registro.cartella"),
    ("protezioni.registro.giorni_conservazione", 0, "giorni_conservazione"),
])
def test_config_non_valida_ferma_l_avvio(dati_config, tmp_path, orologio, chiave, valore, messaggio):
    cfg = config_beta_inviti(dati_config, tmp_path, **{chiave: valore})
    with pytest.raises(ErroreConfigurazione, match=messaggio):
        Registro(cfg, orologio, tmp_path / "stato")


def test_chiave_mancante_ferma_l_avvio(dati_config, tmp_path, orologio):
    dati = json.loads(json.dumps(dati_config))
    del dati["protezioni"]["registro"]["giorni_conservazione"]
    with pytest.raises(ErroreConfigurazione, match="giorni_conservazione"):
        Registro(config_da(dati), orologio, tmp_path / "stato")


def test_registro_acceso_senza_inviti_ferma_l_avvio(dati_config, tmp_path, orologio):
    dati = json.loads(json.dumps(dati_config))
    metti(dati, "protezioni.registro.attivo", True)
    with pytest.raises(ErroreConfigurazione, match="account.modalita"):
        Registro(config_da(dati), orologio, tmp_path / "stato")


def test_mai_un_email_ne_un_evento_non_previsto(dati_config, tmp_path, orologio):
    registro = Registro(config_beta_inviti(dati_config, tmp_path), orologio, tmp_path / "stato")
    with pytest.raises(ErroreDati, match="email"):
        registro.evento("animazione", oggetto="x", utente=EMAIL_BETA)
    with pytest.raises(ErroreDati, match="email"):
        registro.evento("animazione", oggetto=EMAIL_BETA, utente=None)
    with pytest.raises(ErroreDati, match="non previsto"):
        registro.evento("risposta_data", oggetto="x", utente=None)
    assert not list(registro.cartella.glob("*.jsonl"))
    assert len(EVENTI) == 15  # DISPOSITIVO-SEGNALAZIONI: + 4 eventi del dispositivo e la segnalazione


def test_indirizzi_e_dispositivi_troncati(dati_config, tmp_path, orologio):
    registro = Registro(config_beta_inviti(dati_config, tmp_path), orologio, tmp_path / "stato")
    assert registro.tronca_ip("192.0.2.200") == "192.0.2.0"
    assert registro.tronca_ip("2001:db8:abcd:1234:5678::1") == "2001:db8:abcd::"
    assert registro.tronca_ip("testclient") is None and registro.tronca_ip(None) is None
    assert registro.impronta_dispositivo(BROWSER) == impronta(BROWSER) and registro.impronta_dispositivo("") is None


def test_file_delle_sessioni_vecchio_senza_inviti_sostituite(dati_config, tmp_path, orologio):
    """Un file delle sessioni scritto prima di P3 (senza il campo nuovo) si rilegge: la sostituzione resta, senza id."""
    cfg = config_beta_inviti(dati_config, tmp_path)
    sessioni = Sessioni(cfg, orologio, cartella=tmp_path)
    token = sessioni.crea(EMAIL_BETA, "abcd1234")
    sessioni.crea(EMAIL_BETA, "abcd1234")
    f = tmp_path / cfg.prendi("account", "cartella_sessioni") / cfg.prendi("account", "file_sessioni")
    dati = json.loads(f.read_text(encoding="utf-8"))
    assert list(dati["inviti_sostituite"].values()) == ["abcd1234"]
    del dati["inviti_sostituite"]
    f.write_text(json.dumps(dati), encoding="utf-8")
    with pytest.raises(ErroreAccesso) as e:
        Sessioni(cfg, orologio, cartella=tmp_path).sessione_di(token)
    assert e.value.codice == "sessione_sostituita" and e.value.invito is None
    with pytest.raises(ErroreAccesso) as e:
        sessioni.sessione_di(token)
    assert e.value.invito == "abcd1234"
    # passata la durata della sessione, la sostituzione e il suo invito spariscono insieme
    orologio.avanza(cfg.prendi("account", "durata_sessione_ore", tipo=int) + 1)
    sessioni.crea(ALTRA_BETA)
    assert sessioni._inviti_sostituite == {} and sessioni.sessione_se_valida(token) is None
