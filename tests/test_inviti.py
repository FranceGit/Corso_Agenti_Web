"""PROTEZIONI P1: account personali a invito e scadenze (PROGETTO_PROTEZIONI §2.3.1, §2.3.3)."""
from __future__ import annotations

import json
from datetime import date, timedelta
import pytest

from corso.account import accedi, verifica_credenziali
from corso.app import crea_app
from corso.errori import CODICI_ACCESSO_SPIEGATI, ErroreAccesso, ErroreConfigurazione, ErroreDati
from corso.inviti import STATO_CHIUSO, STATO_REVOCATO, TabellaInviti, fine_del_giorno
from strumenti import inviti as strumento
from tests.conftest import codice_valido
from tests.protezioni_aiuti import (
    ALTRA_BETA, EMAIL_BETA, NDA, ClientBeta, app_beta, config_beta_inviti, controlla_permessi, entra, invita,
)


@pytest.fixture
def cfg_beta(dati_config, tmp_path):
    return config_beta_inviti(dati_config, tmp_path)


def tabella(cfg, orologio) -> TabellaInviti:
    return TabellaInviti(cfg, orologio, crea_se_manca=True)


def accesso(client, email, codice):
    return client.post("/api/accesso", json={"email": email, "codice": codice})


# ------------------------------------------------------------ tabella

def test_aggiungi_scrive_solo_l_impronta_mai_il_codice(cfg_beta, orologio):
    t = tabella(cfg_beta, orologio)
    invito, codice = t.aggiungi(" Tester@Esempio.IT ", nda=NDA, nota="prima ondata")
    assert invito.email == EMAIL_BETA and invito.stato == "attivo" and invito.nda_firmato == NDA
    assert len(codice) == cfg_beta.prendi("account", "inviti", "lunghezza_codice")
    assert set(codice) <= set(cfg_beta.prendi("account", "inviti", "alfabeto_codice"))
    assert invito.scade_il == orologio() + timedelta(days=cfg_beta.prendi("account", "inviti", "giorni_validita"))
    assert len(invito.id) == 2 * cfg_beta.prendi("account", "inviti", "byte_id")
    testo = t.percorso.read_text(encoding="utf-8")
    assert codice not in testo and codice.lower() not in testo.lower()
    assert invito.codice_impronta in testo and invito.codice_impronta != codice
    controlla_permessi(t.percorso, int(cfg_beta.prendi("account", "permessi_file"), 8))  # dati personali: solo chi fa girare il server
    # due inviti: codici, sali e id diversi
    altro, codice2 = t.aggiungi(ALTRA_BETA, nda=NDA, giorni=3)
    assert codice2 != codice and altro.sale != invito.sale and altro.id != invito.id
    assert altro.scade_il == orologio() + timedelta(days=3)
    assert [i.email for i in t.elenco()] == [EMAIL_BETA, ALTRA_BETA]


def test_invito_rifiutato_senza_nda_doppione_email_o_durata_sbagliate(cfg_beta, orologio, dati_config, tmp_path):
    t = tabella(cfg_beta, orologio)
    with pytest.raises(ErroreDati, match="riservatezza"):
        t.aggiungi(EMAIL_BETA)
    assert t.elenco() == []
    t.aggiungi(EMAIL_BETA, nda=NDA)
    with pytest.raises(ErroreDati, match="esiste gia'"):
        t.aggiungi(EMAIL_BETA.upper(), nda=NDA)
    with pytest.raises(ErroreDati, match="email non valida"):
        t.aggiungi("senza-chiocciola", nda=NDA)
    with pytest.raises(ErroreDati, match="almeno 1 giorno"):
        t.aggiungi(ALTRA_BETA, nda=NDA, giorni=0)
    with pytest.raises(ErroreDati, match="nessun invito"):
        t.revoca(ALTRA_BETA)
    with pytest.raises(ErroreDati, match="almeno 1 giorno"):
        t.proroga(EMAIL_BETA, 0)
    # interruttore spento: l'invito senza NDA passa (scelta esplicita di config)
    libera = tabella(config_beta_inviti(dati_config, tmp_path / "senza_nda", **{"account.inviti.richiede_nda": False}), orologio)
    assert libera.aggiungi(EMAIL_BETA)[0].nda_firmato is None


def test_verifica_giusto_sbagliato_sconosciuto_revocato_stesso_errore(cfg_beta, orologio):
    t = tabella(cfg_beta, orologio)
    invito, codice = t.aggiungi(EMAIL_BETA, nda=NDA)
    assert t.verifica(EMAIL_BETA, codice).id == invito.id
    assert t.verifica("  TESTER@esempio.it ", f" {codice.lower()} ").id == invito.id  # spazi e minuscole perdonati
    errori = []
    for email, cod in ((EMAIL_BETA, "SBAGLIATO"), ("ignoto@esempio.it", codice), ("non-email", codice), (EMAIL_BETA, "")):
        with pytest.raises(ErroreAccesso) as e:
            t.verifica(email, cod)
        errori.append((e.value.codice, str(e.value)))
    t.revoca(EMAIL_BETA)
    assert t.elenco()[0].stato == STATO_REVOCATO
    with pytest.raises(ErroreAccesso) as e:
        t.verifica(EMAIL_BETA, codice)
    errori.append((e.value.codice, str(e.value)))
    assert set(errori) == {("accesso_negato", "accesso negato")}  # un solo errore: non si scopre chi e' invitato


def test_email_sconosciuta_costa_una_scrypt_come_il_codice_sbagliato(cfg_beta, orologio, monkeypatch):
    t = tabella(cfg_beta, orologio)
    t.aggiungi(EMAIL_BETA, nda=NDA)
    chiamate = []
    vera = t._impronta
    monkeypatch.setattr(t, "_impronta", lambda c, s: chiamate.append(s) or vera(c, s))
    for email in (EMAIL_BETA, "ignoto@esempio.it"):
        with pytest.raises(ErroreAccesso):
            t.verifica(email, "SBAGLIATO")
    assert len(chiamate) == 2


def test_scadenza_non_ancora_valido_e_proroga(cfg_beta, orologio):
    t = tabella(cfg_beta, orologio)
    giorni = cfg_beta.prendi("account", "inviti", "giorni_validita")
    invito, codice = t.aggiungi(EMAIL_BETA, nda=NDA)
    _, futuro = t.aggiungi(ALTRA_BETA, nda=NDA, valido_dal=orologio() + timedelta(days=2))
    with pytest.raises(ErroreAccesso) as e:
        t.verifica(ALTRA_BETA, futuro)
    assert e.value.codice == "invito_non_ancora_valido"
    with pytest.raises(ErroreAccesso) as e:  # col codice sbagliato il motivo NON si scopre
        t.verifica(ALTRA_BETA, "SBAGLIATO")
    assert e.value.codice == "accesso_negato"
    orologio.avanza(24 * giorni - 1)  # il giorno prima della scadenza (un'ora prima)
    assert t.verifica(EMAIL_BETA, codice).id == invito.id
    t.controlla(invito.id)
    orologio.avanza(2)  # scaduto da un'ora
    with pytest.raises(ErroreAccesso) as e:
        t.verifica(EMAIL_BETA, codice)
    assert e.value.codice == "invito_scaduto"
    with pytest.raises(ErroreAccesso) as e:
        t.controlla(invito.id)
    assert e.value.codice == "invito_scaduto"
    with pytest.raises(ErroreAccesso) as e:
        t.verifica(EMAIL_BETA, "SBAGLIATO")
    assert e.value.codice == "accesso_negato"
    prorogato = t.proroga(EMAIL_BETA, 15)  # gia' scaduto: i 15 giorni partono da adesso
    assert prorogato.scade_il == orologio() + timedelta(days=15)
    assert t.verifica(EMAIL_BETA, codice).id == invito.id
    assert t.proroga(EMAIL_BETA, 5).scade_il == orologio() + timedelta(days=20)  # non scaduto: dalla scadenza
    with pytest.raises(ErroreAccesso) as e:
        t.controlla("inesistente")
    assert e.value.codice == "accesso_negato"
    with pytest.raises(ErroreAccesso):
        t.controlla(None)


def test_nuovo_codice_invalida_il_vecchio(cfg_beta, orologio):
    t = tabella(cfg_beta, orologio)
    invito, vecchio = t.aggiungi(EMAIL_BETA, nda=NDA)
    stesso, nuovo = t.nuovo_codice(EMAIL_BETA)
    assert stesso.id == invito.id and nuovo != vecchio and stesso.sale != invito.sale
    with pytest.raises(ErroreAccesso):
        t.verifica(EMAIL_BETA, vecchio)
    assert t.verifica(EMAIL_BETA, nuovo).id == invito.id


def test_fine_beta_globale(dati_config, tmp_path, orologio):
    oggi = orologio().date()
    cfg = config_beta_inviti(dati_config, tmp_path, **{"account.inviti.fine_beta": oggi.isoformat()})
    t = tabella(cfg, orologio)
    invito, codice = t.aggiungi(EMAIL_BETA, nda=NDA)
    assert t.fine_beta == fine_del_giorno(oggi)
    assert t.verifica(EMAIL_BETA, codice).id == invito.id  # il giorno di fine_beta vale ancora, fino a mezzanotte UTC
    orologio.ora = fine_del_giorno(oggi)
    for azione in (lambda: t.verifica(EMAIL_BETA, codice), lambda: t.controlla(invito.id)):
        with pytest.raises(ErroreAccesso) as e:
            azione()
        assert e.value.codice == "beta_conclusa"
    for sbagliata in ("30/11/2026", 20261130, True):
        with pytest.raises(ErroreConfigurazione, match="fine_beta"):
            tabella(config_beta_inviti(dati_config, tmp_path, **{"account.inviti.fine_beta": sbagliata}), orologio)


def test_parametri_sbagliati_fermano_l_avvio(dati_config, tmp_path, orologio):
    for chiave, valore in (("account.inviti.giorni_validita", 0), ("account.inviti.lunghezza_codice", True),
                           ("account.inviti.byte_id", "4"), ("account.inviti.alfabeto_codice", "AA"),
                           ("account.inviti.alfabeto_codice", "A B"), ("account.inviti.scrypt.n", 15),
                           ("account.inviti.scrypt.byte_sale", 0)):
        with pytest.raises(ErroreConfigurazione) as e:
            tabella(config_beta_inviti(dati_config, tmp_path, **{chiave: valore}), orologio)
        assert chiave.rsplit(".", 1)[0] in str(e.value), chiave
    dati = json.loads(json.dumps(config_beta_inviti(dati_config, tmp_path)._dati))
    del dati["account"]["inviti"]["scrypt"]["r"]
    from tests.conftest import config_da
    with pytest.raises(ErroreConfigurazione, match="account.inviti.scrypt.r"):
        tabella(config_da(dati), orologio)


def test_parametri_scrypt_veri_della_config(dati_config, tmp_path, orologio):
    """Una prova con i parametri veri (n = 16384): il resto delle prove usa un costo minimo per velocita'."""
    cfg = config_beta_inviti(dati_config, tmp_path, **{"account.inviti.scrypt.n": dati_config["account"]["inviti"]["scrypt"]["n"]})
    t = tabella(cfg, orologio)
    invito, codice = t.aggiungi(EMAIL_BETA, nda=NDA)
    assert len(bytes.fromhex(invito.codice_impronta)) == dati_config["account"]["inviti"]["scrypt"]["byte_impronta"]
    assert len(bytes.fromhex(invito.sale)) == dati_config["account"]["inviti"]["scrypt"]["byte_sale"]
    assert t.verifica(EMAIL_BETA, codice).id == invito.id


def test_file_mancante_illeggibile_o_con_doppioni(cfg_beta, orologio, dati_config, tmp_path):
    with pytest.raises(ErroreConfigurazione, match="file degli inviti non trovato"):
        TabellaInviti(cfg_beta, orologio)
    with pytest.raises(ErroreConfigurazione, match="file degli inviti non trovato"):  # il server non parte
        crea_app(cfg_beta, orologio=orologio, cartella_stato=tmp_path / "stato")
    t = tabella(cfg_beta, orologio)
    invito, _ = t.aggiungi(EMAIL_BETA, nda=NDA)
    riga = json.loads(invito.model_dump_json())
    t.percorso.write_text(json.dumps({"versione": 1, "inviti": [riga, riga]}), encoding="utf-8")
    with pytest.raises(ErroreDati, match="ripetuti"):
        t.elenco()
    t.percorso.write_text("{non json", encoding="utf-8")
    with pytest.raises(ErroreDati, match="illeggibile"):
        t.elenco()
    t.percorso.unlink()
    with pytest.raises(ErroreDati, match="sparito"):
        t.elenco()


def test_stub_e_inviti_non_si_mescolano(cfg, cfg_beta, orologio):
    assert accedi(EMAIL_BETA, codice_valido(), cfg, None) == (EMAIL_BETA, None)  # alpha: come sempre
    with pytest.raises(ErroreConfigurazione, match="inviti"):
        verifica_credenziali(EMAIL_BETA, codice_valido(), cfg_beta)
    t = tabella(cfg_beta, orologio)
    invito, codice = t.aggiungi(EMAIL_BETA, nda=NDA)
    assert accedi(EMAIL_BETA, codice, cfg_beta, t) == (EMAIL_BETA, invito.id)
    with pytest.raises(ErroreAccesso):  # il codice condiviso dell'alpha in beta non apre nulla (F3)
        accedi(EMAIL_BETA, codice_valido(), cfg_beta, t)


# ------------------------------------------------------------ HTTP in profilo beta

def test_http_accesso_con_codice_personale_e_rifiuti_indistinguibili(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    c = ClientBeta(app)
    rifiuti = [accesso(c, EMAIL_BETA, codice_valido()),      # il codice condiviso dell'alpha (F3)
               accesso(c, "chiunque@esempio.invalid", codice_valido()),
               accesso(c, EMAIL_BETA, "SBAGLIATO"),
               accesso(c, "ignoto@esempio.it", codice),
               accesso(c, "non-una-email", codice)]
    assert {r.status_code for r in rifiuti} == {401}
    assert len({r.text for r in rifiuti}) == 1 and rifiuti[0].json()["errore"] == "accesso_negato"
    assert all("set-cookie" not in r.headers for r in rifiuti)
    r = accesso(c, EMAIL_BETA, codice)
    assert r.status_code == 200 and r.json() == {"email": EMAIL_BETA}
    assert c.get("/api/stato?lingua=it").json()["email"] == EMAIL_BETA
    assert app.state.sessioni.sessione_di(c.cookies.get(cfg.prendi("account", "nome_cookie"))).invito == app.state.inviti.elenco()[0].id


def test_http_revoca_scadenza_e_fine_beta_valgono_a_sessione_aperta(dati_config, tmp_path, orologio):
    fine = (orologio() + timedelta(days=10)).date()
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **{"account.inviti.fine_beta": fine.isoformat(),
                                                                   "account.durata_sessione_ore": 24 * 400})
    codice_b = invita(cfg, orologio, ALTRA_BETA, giorni=3)
    codice_c = invita(cfg, orologio, "terza@esempio.it")
    a, b, terza = entra(app, EMAIL_BETA, codice), entra(app, ALTRA_BETA, codice_b), entra(app, "terza@esempio.it", codice_c)
    assert a.get("/api/stato?lingua=it").status_code == 200
    # revoca fatta con lo strumento mentre il server gira: vale dalla richiesta seguente
    assert strumento.main(["revoca", "--email", "terza@esempio.it"], cfg=cfg, orologio=orologio, stampa=lambda s: None) == 0
    r = terza.get("/api/stato?lingua=it")
    assert r.status_code == 401 and r.json()["errore"] == "accesso_negato"
    assert accesso(terza, "terza@esempio.it", codice_c).status_code == 401
    # l'invito di 3 giorni scade durante l'uso
    orologio.avanza(24 * 3 - 1)
    assert b.get("/api/percorso?lingua=it").status_code == 200
    orologio.avanza(2)
    r = b.get("/api/percorso?lingua=it")
    assert r.status_code == 401 and r.json()["errore"] == "invito_scaduto"
    assert b.get("/api/percorso?lingua=it").json()["errore"] == "accesso"  # la sessione e' finita
    assert accesso(b, ALTRA_BETA, codice_b).json()["errore"] == "invito_scaduto"
    assert a.get("/api/stato?lingua=it").status_code == 200
    # fine globale della beta
    orologio.ora = fine_del_giorno(fine) - timedelta(seconds=1)
    assert a.get("/api/stato?lingua=it").status_code == 200
    orologio.ora = fine_del_giorno(fine)
    r = a.get("/protetto/kit/kit_animazioni.js")
    assert r.status_code == 401 and r.json()["errore"] == "beta_conclusa"
    assert accesso(a, EMAIL_BETA, codice).json()["errore"] == "beta_conclusa"


def test_ogni_motivo_di_rifiuto_ha_il_suo_testo_nelle_due_lingue(dati_config, cfg, tmp_path, orologio):
    testi = json.loads(cfg.percorso_file("interfaccia").read_text(encoding="utf-8"))
    for codice in CODICI_ACCESSO_SPIEGATI:
        for lingua in cfg.lingue():
            assert testi[codice][lingua].strip(), (codice, lingua)
    # la shell conosce gli stessi motivi (elenco MOTIVI_ACCESSO di webapp/app.js)
    js = (cfg.percorso_file("cartella_webapp") / "app.js").read_text(encoding="utf-8")
    riga = next(r for r in js.splitlines() if r.startswith("const MOTIVI_ACCESSO"))
    assert json.loads(riga.split("=", 1)[1].rstrip(";")) == list(CODICI_ACCESSO_SPIEGATI)
    # un testo mancante ferma l'avvio
    senza = {k: v for k, v in testi.items() if k != "beta_conclusa"}
    f = tmp_path / "interfaccia.json"
    f.write_text(json.dumps(senza), encoding="utf-8")
    dati = json.loads(json.dumps(dati_config))
    dati["percorsi_file"]["interfaccia"] = str(f)
    from tests.conftest import config_da
    with pytest.raises(ErroreConfigurazione, match="beta_conclusa"):
        crea_app(config_da(dati), cartella_stato=tmp_path / "stato")


# ------------------------------------------------------------ strumento a riga di comando

def test_strumento_aggiungi_elenco_revoca_proroga_nuovo_codice(cfg_beta, orologio):
    righe: list[str] = []
    esegui = lambda *a: strumento.main(list(a), cfg=cfg_beta, orologio=orologio, stampa=righe.append)  # noqa: E731
    assert esegui("aggiungi", "--email", EMAIL_BETA) == 1 and "riservatezza" in righe[-1]  # senza NDA: rifiutato
    assert esegui("elenco") == 0 and righe[-1] == "inviti: 0"
    assert esegui("aggiungi", "--email", EMAIL_BETA, "--nda", "2026-11-10", "--giorni", "45", "--nota", "ondata 1") == 0
    codice = righe[-1].split(": ")[1]
    assert "CODICE PERSONALE" in righe[-1] and "ondata 1" in righe[-2]
    t = TabellaInviti(cfg_beta, orologio)
    assert t.verifica(EMAIL_BETA, codice).nda_firmato == date(2026, 11, 10)
    assert codice not in t.percorso.read_text(encoding="utf-8")
    assert esegui("elenco") == 0 and righe[-1] == "inviti: 1" and codice not in "".join(righe[-2:])
    assert esegui("proroga", "--email", EMAIL_BETA, "--giorni", "15") == 0
    assert t.elenco()[0].scade_il == orologio() + timedelta(days=60)
    assert esegui("nuovo-codice", "--email", EMAIL_BETA) == 0
    nuovo = righe[-1].split(": ")[1]
    assert nuovo != codice and t.verifica(EMAIL_BETA, nuovo)
    assert esegui("revoca", "--email", EMAIL_BETA) == 0 and "stato=revocato" in righe[-1]
    assert esegui("revoca", "--email", "ignoto@esempio.it") == 1 and righe[-1].startswith("ERRORE")
    with pytest.raises(SystemExit):
        esegui("proroga", "--email", EMAIL_BETA)  # --giorni obbligatorio


def test_strumento_elenco_senza_file_e_errore_dichiarato(cfg_beta, orologio):
    righe: list[str] = []
    assert strumento.main(["elenco"], cfg=cfg_beta, orologio=orologio, stampa=righe.append) == 1
    assert "file degli inviti non trovato" in righe[-1]
    assert strumento.orologio_utc().tzinfo is not None


def test_chiudi_beta_prova_a_secco_poi_cancella(dati_config, tmp_path, orologio, monkeypatch):
    # il server di prova tiene TUTTI i dati dove dice la config (cartelle temporanee), come il server vero
    monkeypatch.setenv("CORSO_LAB_CARTELLA_STATO", str(tmp_path / "lab"))
    monkeypatch.setenv("CORSO_OFFICINA_CARTELLA_STATO", str(tmp_path / "lab_officina"))
    cfg = config_beta_inviti(dati_config, tmp_path, **{"percorsi_file.cartella_stato_studenti": str(tmp_path / "stato"),
                                                       "officina.cartella_stato": str(tmp_path / "stato_officina")})
    codice = invita(cfg, orologio)
    codice_b = invita(cfg, orologio, ALTRA_BETA, giorni=100)
    app = crea_app(cfg, orologio=orologio)
    for email, cod in ((EMAIL_BETA, codice), (ALTRA_BETA, codice_b)):
        assert entra(app, email, cod).get("/api/stato?lingua=it").status_code == 200
    dati = strumento.dati_della_persona(cfg, EMAIL_BETA)
    assert len(dati) >= 4 and all(EMAIL_BETA not in str(p) and tmp_path in p.parents for p in dati)
    presenti = [p for p in dati if p.exists()]
    assert len(presenti) == 2  # stato del livello 1 e dell'Officina, creati dall'accesso
    laboratorio = next(p for p in dati if (tmp_path / "lab") in p.parents)
    laboratorio.mkdir(parents=True)  # come dopo aver aperto un esercizio
    (laboratorio / "e01.sqlite").write_text("dati", encoding="utf-8")
    altri = [p for p in strumento.dati_della_persona(cfg, ALTRA_BETA) if p.exists()]
    righe: list[str] = []
    esegui = lambda *a: strumento.main(list(a), cfg=cfg, orologio=orologio, stampa=righe.append)  # noqa: E731
    giorni = cfg.prendi("account", "inviti", "giorni_validita")
    orologio.avanza(24 * (giorni + 29))
    assert esegui("chiudi-beta", "--cancella-dopo-giorni", "30") == 0
    assert "inviti finiti da piu' di 30 giorni: 0 su 2" in righe[-1]  # 29 giorni dopo la scadenza: ancora nessuno
    orologio.avanza(24 * 2)
    assert esegui("chiudi-beta", "--cancella-dopo-giorni", "30") == 0
    assert righe[-1].startswith("PROVA A SECCO") and "30 giorni: 1 su 2" in righe[-1] and "dati: 3" in righe[-1]
    assert all(p.exists() for p in presenti + [laboratorio])  # a secco: nulla cancellato
    assert esegui("chiudi-beta", "--cancella-dopo-giorni", "30", "--esegui") == 0
    assert righe[-1].startswith("CANCELLATI") and "dati: 3" in righe[-1]
    assert not any(p.exists() for p in presenti + [laboratorio])
    assert altri and all(p.exists() for p in altri)  # i dati dell'altra persona restano
    t = TabellaInviti(cfg, orologio)
    assert {i.email: i.stato for i in t.elenco()} == {EMAIL_BETA: STATO_CHIUSO, ALTRA_BETA: "attivo"}
    with pytest.raises(ErroreAccesso) as e:  # invito chiuso: non si rientra; la riga resta per il rintraccio
        t.verifica(EMAIL_BETA, codice)
    assert e.value.codice == "accesso_negato"
    assert esegui("chiudi-beta", "--cancella-dopo-giorni", "30", "--esegui") == 0 and "30 giorni: 0 su 2" in righe[-1]
    assert esegui("chiudi-beta", "--cancella-dopo-giorni", "-1") == 1
