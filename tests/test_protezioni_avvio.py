"""PROTEZIONI P0: profilo di esercizio e controllo d'avvio (PROGETTO_PROTEZIONI §2.0).

Ogni condizione del profilo beta ha la sua prova rossa/verde: la config beta vera parte; con una sola condizione
violata il server non parte e l'errore nomina la chiave."""
from __future__ import annotations

import copy
import json

import pytest
from fastapi.testclient import TestClient

import server
from corso.app import crea_app
from corso.config import RADICE_PROGETTO, Config
from corso.errori import ErroreConfigurazione
from corso.protezioni import (
    NON_ANCORA_REALIZZATE, PROFILO_ALPHA, PROFILO_BETA, config_di_profilo, profilo, variabile_segreto_filigrana,
    verifica_avvio,
)
from tests.conftest import EMAIL, VARIABILE_SEGRETO_FILIGRANA, codice_valido, config_da
from tests.protezioni_aiuti import config_beta

# il profilo beta pretende la filigrana invisibile (P5) e quindi il suo segreto: ambiente con un segreto di prova
AMB = {VARIABILE_SEGRETO_FILIGRANA: "s" * 64}

# condizione violata -> chiave che l'errore deve nominare
CONDIZIONI = [
    ("alpha.modalita_alpha", True),
    ("account.modalita", "stub"),
    ("protezioni.limiti.attivi", False),
    ("protezioni.consegna.attiva", False),
    ("protezioni.registro.attivo", False),
    ("protezioni.filigrana_visibile.attiva", False),
    ("protezioni.filigrana_invisibile.attiva", False),
    ("account.cookie_secure", False),
    ("account.sessioni_per_utente", None),
    ("account.sessioni_per_utente", 2),
    ("account.sessioni_per_utente", True),
]


def test_config_di_oggi_e_profilo_alpha_e_parte_senza_vincoli(cfg):
    assert profilo(cfg) == PROFILO_ALPHA
    assert verifica_avvio(cfg, {}) == PROFILO_ALPHA
    # in alpha tutte le protezioni sono spente: il server di France resta quello di oggi
    for chiavi in (("limiti", "attivi"), ("consegna", "attiva"), ("registro", "attivo"),
                   ("filigrana_visibile", "attiva"), ("filigrana_invisibile", "attiva")):
        assert cfg.prendi("protezioni", *chiavi, tipo=bool) is False
    assert cfg.prendi("account", "modalita", tipo=str) == "stub"
    assert cfg.prendi("account", "cookie_secure", tipo=bool) is False
    assert cfg.prendi("account", "sessioni_per_utente") is None


def test_config_beta_vera_supera_il_controllo(dati_config):
    assert verifica_avvio(config_beta(dati_config), AMB) == PROFILO_BETA


@pytest.mark.parametrize("chiave,valore", CONDIZIONI)
def test_beta_non_parte_con_una_condizione_violata(dati_config, chiave, valore):
    with pytest.raises(ErroreConfigurazione) as e:
        verifica_avvio(config_beta(dati_config, **{chiave: valore}), AMB)
    assert chiave in str(e.value) and "non parte" in str(e.value)


@pytest.mark.parametrize("chiave,valore", CONDIZIONI[:2])
def test_crea_app_si_ferma_in_beta(dati_config, tmp_path, chiave, valore):
    """Il controllo scatta davvero all'avvio del server (crea_app), prima di caricare i contenuti."""
    with pytest.raises(ErroreConfigurazione) as e:
        crea_app(config_beta(dati_config, **{chiave: valore}), cartella_stato=tmp_path / "stato")
    assert chiave in str(e.value)


def test_segreto_della_filigrana_invisibile(dati_config):
    cfg = config_beta(dati_config, **{"protezioni.filigrana_invisibile.attiva": True})
    minimo = cfg.prendi("protezioni", "filigrana_invisibile", "byte_minimi_segreto", tipo=int)
    with pytest.raises(ErroreConfigurazione) as e:
        verifica_avvio(cfg, {})
    assert VARIABILE_SEGRETO_FILIGRANA in str(e.value)
    with pytest.raises(ErroreConfigurazione) as e:
        verifica_avvio(cfg, {VARIABILE_SEGRETO_FILIGRANA: "x" * (minimo - 1)})
    assert "byte_minimi_segreto" in str(e.value)
    assert verifica_avvio(cfg, {VARIABILE_SEGRETO_FILIGRANA: "x" * minimo}) == PROFILO_BETA
    # P5: il nome della variabile sta in config, il profilo beta accende la filigrana e il segreto vuoto non vale
    assert variabile_segreto_filigrana(cfg) == VARIABILE_SEGRETO_FILIGRANA
    assert config_beta(dati_config).prendi("protezioni", "filigrana_invisibile", "attiva") is True
    with pytest.raises(ErroreConfigurazione, match="manca la variabile"):
        verifica_avvio(cfg, {VARIABILE_SEGRETO_FILIGRANA: ""})
    dati = copy.deepcopy(dati_config)
    dati["protezioni"]["filigrana_invisibile"]["variabile_segreto"] = "ALTRA_VARIABILE_DI_PROVA"
    altra = config_beta(dati)
    with pytest.raises(ErroreConfigurazione, match="ALTRA_VARIABILE_DI_PROVA"):
        verifica_avvio(altra, AMB)
    assert verifica_avvio(altra, {"ALTRA_VARIABILE_DI_PROVA": "s" * minimo}) == PROFILO_BETA


def test_segreto_letto_dall_ambiente_vero(dati_config, monkeypatch):
    cfg = config_beta(dati_config, **{"protezioni.filigrana_invisibile.attiva": True})
    monkeypatch.delenv(VARIABILE_SEGRETO_FILIGRANA, raising=False)
    with pytest.raises(ErroreConfigurazione):
        verifica_avvio(cfg)
    monkeypatch.setenv(VARIABILE_SEGRETO_FILIGRANA, "s" * 64)
    assert verifica_avvio(cfg) == PROFILO_BETA


def test_protezioni_non_ancora_realizzate_dichiarate_nel_log(dati_config, caplog):
    with caplog.at_level("WARNING", logger="corso.protezioni"):
        verifica_avvio(config_beta(dati_config), AMB)
    accese = [c for c in NON_ANCORA_REALIZZATE if config_beta(dati_config).prendi(*c)]
    assert len(caplog.records) == len(accese)
    for chiavi in accese:
        assert any(".".join(chiavi[:-1]) in r.getMessage() for r in caplog.records)


def test_profilo_sconosciuto_e_chiave_mancante(dati_config):
    dati = copy.deepcopy(dati_config)
    dati["protezioni"]["profilo"] = "gamma"
    with pytest.raises(ErroreConfigurazione) as e:
        verifica_avvio(config_da(dati), {})
    assert "protezioni.profilo" in str(e.value)
    del dati["protezioni"]["profilo"]
    with pytest.raises(ErroreConfigurazione) as e:
        verifica_avvio(config_da(dati), {})
    assert "protezioni.profilo" in str(e.value)


def test_file_di_differenze_chiave_inesistente_o_tipo_sbagliato(dati_config, tmp_path):
    def con_file(contenuto) -> Config:
        f = tmp_path / "profilo.json"
        f.write_text(json.dumps(contenuto), encoding="utf-8")
        dati = copy.deepcopy(dati_config)
        dati["protezioni"]["file_profili"]["beta"] = str(f)
        return config_da(dati)

    with pytest.raises(ErroreConfigurazione) as e:
        config_di_profilo(con_file({"protezioni": {"profilo": "beta", "inventata": 1}}), "beta")
    assert "protezioni.inventata" in str(e.value)
    with pytest.raises(ErroreConfigurazione) as e:
        config_di_profilo(con_file({"protezioni": {"profilo": "beta"}, "alpha": {"modalita_alpha": "no"}}), "beta")
    assert "alpha.modalita_alpha" in str(e.value)
    with pytest.raises(ErroreConfigurazione) as e:
        config_di_profilo(con_file({"account": {"durata_sessione_ore": True}}), "beta")
    assert "account.durata_sessione_ore" in str(e.value)
    with pytest.raises(ErroreConfigurazione) as e:
        config_di_profilo(con_file(["non", "oggetto"]), "beta")
    assert "oggetto JSON" in str(e.value)
    with pytest.raises(ErroreConfigurazione) as e:  # il file del profilo beta deve dichiarare il profilo beta
        config_di_profilo(con_file({"_why": "nessuna differenza"}), "beta")
    assert "protezioni.profilo" in str(e.value)
    with pytest.raises(ErroreConfigurazione) as e:
        config_di_profilo(config_da(dati_config), "gamma")
    assert "gamma" in str(e.value)
    # un decimale si puo' sostituire con un intero; le chiavi _why del file non si applicano
    cfg = config_di_profilo(con_file({"protezioni": {"profilo": "beta"}, "_why": "x",
                                      "account": {"durata_sessione_ore": 6, "_why_durata": "prova"}}), "beta")
    assert cfg.prendi("account", "durata_sessione_ore") == 6
    assert "_why_durata" not in cfg.prendi("account", tipo=dict)


def test_file_profilo_beta_del_repo_tocca_solo_chiavi_previste(dati_config):
    differenze = json.loads((RADICE_PROGETTO / dati_config["protezioni"]["file_profili"]["beta"]).read_text("utf-8"))
    assert differenze["protezioni"]["profilo"] == PROFILO_BETA
    beta = config_di_profilo(config_da(dati_config), "beta")
    # tutto cio' che il file non nomina resta identico alla config base
    for sezione, valore in dati_config.items():
        if sezione not in differenze:
            assert beta.prendi(sezione) == valore, sezione


def test_server_sceglie_il_profilo_dalla_riga_di_comando(dati_config):
    assert server.leggi_argomenti([]).profilo is None
    assert server.leggi_argomenti(["--profilo", "beta"]).profilo == "beta"
    with pytest.raises(SystemExit):
        server.leggi_argomenti(["--profilo", "gamma"])
    assert profilo(server.config_di_avvio(None)) == PROFILO_ALPHA
    assert profilo(server.config_di_avvio("alpha")) == PROFILO_ALPHA
    assert profilo(server.config_di_avvio("beta")) == PROFILO_BETA


def test_rapporto_solo_in_alpha(dati_config, tmp_path, orologio, client_dentro):
    assert client_dentro.get("/api/rapporto").status_code == 200  # alpha: come oggi
    dati = copy.deepcopy(dati_config)
    dati["alpha"]["modalita_alpha"] = False
    c = TestClient(crea_app(config_da(dati), cartella_stato=tmp_path / "stato_no_alpha", orologio=orologio))
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": codice_valido()}).status_code == 200
    r = c.get("/api/rapporto")
    assert r.status_code == 409 and r.json()["errore"] == "solo_alpha"
    assert "domande_totali" not in r.text
    r2 = c.get("/api/officina/rapporto")  # Officina chiusa (409 officina_bloccata) oppure solo_alpha: mai 200
    assert r2.status_code == 409


def test_x_robots_tag_su_ogni_risposta(client):
    for indirizzo in ("/", "/api/lingue", "/api/stato?lingua=it", "/shell/app.js", "/inesistente"):
        r = client.get(indirizzo)
        assert r.headers["X-Robots-Tag"] == "noindex, nofollow", indirizzo
