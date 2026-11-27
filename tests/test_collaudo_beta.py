"""PROTEZIONI P6: collaudo d'insieme del profilo beta.

- strumenti/collaudo_beta.py: esito su file, codice 0 verde / 1 rosso, riga AVVISI (sostituto finto dei comandi:
  la misura delle fughe, il flusso nel browser e pytest veri girano nel collaudo stesso, non qui);
- esercizi/collaudo/server_collaudo.py --beta e «inviti»: config beta vera + modifiche del collaudo, tabella degli
  inviti nella cartella temporanea, orologio spostabile, file d'informazioni per flusso_beta.mjs.
"""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone

import pytest

from corso import permessi_file
from corso.config import RADICE_PROGETTO
from corso.errori import ErroreConfigurazione
from corso.config import carica_config
from corso.protezioni import variabile_segreto_filigrana
from strumenti import collaudo_beta as cb
from tests.protezioni_aiuti import ClientBeta

sys.path.insert(0, str(RADICE_PROGETTO / "esercizi" / "collaudo"))
import server_collaudo as sc  # noqa: E402

CFG = cb.leggi_config()


# ------------------------------------------------------------------ strumenti/collaudo_beta.py

class Finto:
    """Sostituto dei comandi: la misura scrive il JSON con gli esiti dati, node e pytest rispondono come detto."""

    def __init__(self, esiti=None, misura=0, flusso=(0, "50 passi, 0 errori\nAVVISI: prova saltata"), pytest_=0):
        self.esiti = {f: "CHIUSA" for f in CFG["fughe_da_chiudere"]} if esiti is None else esiti
        self.misura, self.flusso, self.pytest_ = misura, flusso, pytest_
        self.comandi: list[list[str]] = []

    def __call__(self, comando, secondi, ambiente):
        self.comandi.append(comando)
        assert secondi == CFG["secondi_massimi_passo"] and ambiente["PYTHONUTF8"] == "1"
        if str(cb.MISURA) in comando:
            if self.misura == 0:
                uscita = comando[comando.index("--uscita") + 1]
                json.dump({"esiti": {f: {"esito": e} for f, e in self.esiti.items()}}, open(uscita, "w", encoding="utf-8"))
            return self.misura, "misura\n"
        if str(cb.FLUSSO) in comando:
            assert ambiente[cb.VARIABILE_JSDOM]
            return self.flusso
        return self.pytest_, "pytest\n"


@pytest.fixture
def radice(tmp_path, monkeypatch):
    """Il file d'esito va in una cartella di prova, mai nella radice vera."""
    monkeypatch.setattr(cb, "RADICE", tmp_path)
    monkeypatch.setattr(cb, "in_ambiente_virtuale", lambda: True)
    jsdom = tmp_path / "jsdom"
    (jsdom / "node_modules" / "jsdom").mkdir(parents=True)
    return tmp_path, {cb.VARIABILE_JSDOM: str(jsdom)}


def esito(radice) -> list[str]:
    return (radice / CFG["file_esito"]).read_text(encoding="utf-8").splitlines()


def test_tutto_verde_con_avvisi(radice):
    cartella, amb = radice
    finto, righe = Finto(), []
    assert cb.main([], esegui=finto, ambiente=amb, node="node", stampa=righe.append) == 0
    testo = esito(cartella)
    assert "ESITO: VERDE" in testo
    avvisi = testo[-1]  # ultima riga del file: gli avvisi di tutti i passi (le uscite dei passi possono averne di propri)
    assert avvisi.startswith("AVVISI:") and "prova saltata" in avvisi and testo[-2] == "ESITO: VERDE"
    assert all(f"protezione {'.'.join(c[:-1])}" in avvisi for c in cb.NON_ANCORA_REALIZZATE)
    assert len(finto.comandi) == 3 and "--profilo" in finto.comandi[0] and "beta" in finto.comandi[0]
    assert finto.comandi[2][-len(CFG["prove_pytest"]):] == CFG["prove_pytest"]
    assert righe[-2].startswith("ESITO: VERDE") and righe[-1].startswith("AVVISI:")


def test_senza_protezioni_mancanti_nessun_avviso_di_protezione(radice, monkeypatch):
    cartella, amb = radice
    monkeypatch.setattr(cb, "NON_ANCORA_REALIZZATE", ())
    # sistema con permessi POSIX simulato: su Windows l'avviso dei permessi c'e' sempre (lo prova test_permessi_file)
    monkeypatch.setattr(permessi_file, "sistema", lambda: permessi_file.SISTEMA_POSIX)
    assert cb.avvisi_protezioni() == []
    assert cb.main([], esegui=Finto(flusso=(0, "ok")), ambiente=amb, node="node", stampa=lambda s: None) == 0
    assert esito(cartella)[-1] == "ESITO: VERDE"


def test_una_fuga_aperta_e_rosso(radice):
    cartella, amb = radice
    esiti = {f: "CHIUSA" for f in CFG["fughe_da_chiudere"]}
    esiti["F5"] = "APERTA"
    del esiti["F12"]  # una fuga assente dalla misura conta come non chiusa
    assert cb.main([], esegui=Finto(esiti=esiti), ambiente=amb, node="node", stampa=lambda s: None) == 1
    testo = esito(cartella)
    assert "ESITO: ROSSO" in testo and "Non chiuse: F5, F12" in testo


def test_misura_non_riuscita_e_rosso(radice):
    cartella, amb = radice
    assert cb.main([], esegui=Finto(misura=1), ambiente=amb, node="node", stampa=lambda s: None) == 1
    assert any("misura non riuscita (codice 1)" in r for r in esito(cartella))


@pytest.mark.parametrize("finto", [Finto(flusso=(1, "NO  qualcosa")), Finto(pytest_=1)])
def test_flusso_o_pytest_rossi_danno_rosso(radice, finto):
    cartella, amb = radice
    assert cb.main([], esegui=finto, ambiente=amb, node="node", stampa=lambda s: None) == 1
    assert "ESITO: ROSSO" in esito(cartella)


def test_senza_node_o_senza_jsdom_il_flusso_e_saltato_e_dichiarato(radice):
    cartella, amb = radice
    finto = Finto()
    assert cb.main([], esegui=finto, ambiente=amb, node=None, cerca_node=False, stampa=lambda s: None) == 0
    assert len(finto.comandi) == 2 and any("Node non installato" in r and CFG["come_installare_node"] in r
                                           for r in esito(cartella) if r.startswith("AVVISI:"))
    # jsdom: ne' JSDOM_DIR ne' node_modules/jsdom nella radice
    assert cb.main([], esegui=Finto(), ambiente={}, node="node", stampa=lambda s: None) == 0
    assert any("jsdom non trovato" in r and CFG["come_installare_jsdom"] in r for r in esito(cartella) if r.startswith("AVVISI:"))
    # node_modules/jsdom nella radice del progetto: usata quella
    (cartella / "node_modules" / "jsdom").mkdir(parents=True)
    assert cb.cartella_jsdom({}) == str(cartella)


def test_jsdom_dir_sbagliata_e_un_errore(radice):
    cartella, _ = radice
    righe = []
    assert cb.main([], esegui=Finto(), ambiente={cb.VARIABILE_JSDOM: str(cartella / "vuota")}, node="node", stampa=righe.append) == 1
    assert "non contiene node_modules/jsdom" in righe[-1]


def test_argomenti_e_ambiente_virtuale(radice, monkeypatch):
    righe = []
    assert cb.main(["--altro"], stampa=righe.append) == 1 and "nessun argomento" in righe[-1]
    monkeypatch.setattr(cb, "in_ambiente_virtuale", lambda: False)
    assert cb.main([], stampa=righe.append) == 1 and "ambiente virtuale" in righe[-1]


def test_in_ambiente_virtuale_legge_il_prefisso(monkeypatch):
    monkeypatch.setattr(sys, "prefix", "/a")
    monkeypatch.setattr(sys, "base_prefix", "/b")
    assert cb.in_ambiente_virtuale()
    monkeypatch.setattr(sys, "base_prefix", "/a")
    assert not cb.in_ambiente_virtuale()


def test_config_del_collaudo_controllata(tmp_path):
    f = tmp_path / "beta.json"
    f.write_text(json.dumps({"modifiche": {}}), encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="collaudo_beta"):
        cb.leggi_config(f)
    f.write_text(json.dumps({"collaudo_beta": {"porta_misura": 1}}), encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="fughe_da_chiudere"):
        cb.leggi_config(f)


def test_esegui_comando_vero_e_tetto_di_tempo():
    assert cb.esegui_comando([sys.executable, "-c", "print('ciao')"], 60, dict(os.environ)) == (0, "ciao\n")
    codice, testo = cb.esegui_comando([sys.executable, "-c", "import time; time.sleep(30)"], 1, dict(os.environ))
    assert codice == 1 and testo.startswith("INTERROTTO")


# ------------------------------------------------------------------ esercizi/collaudo/server_collaudo.py --beta

def test_flusso_beta_json_ha_le_sezioni(tmp_path):
    beta = sc.leggi_beta()
    assert beta["modifiche"]["protezioni.filigrana_invisibile.attiva"] is True  # P5 accesa nel collaudo
    f = tmp_path / "x.json"
    f.write_text(json.dumps({"modifiche": {}}), encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="flusso"):
        sc.leggi_beta(f)


def test_orologio_del_collaudo(tmp_path):
    o = sc.OrologioCollaudo(tmp_path / "scarto.txt")
    with pytest.raises(ErroreConfigurazione, match="orologio del collaudo"):
        o()
    o.file.write_text("x", encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="non intero"):
        o()
    o.file.write_text("7200", encoding="utf-8")
    scarto = (o() - datetime.now(timezone.utc)).total_seconds()
    assert 7190 < scarto < 7210


def test_server_beta_vero_con_inviti_e_informazioni(tmp_path, monkeypatch):
    avviati = []
    monkeypatch.setattr(sc.uvicorn, "run", lambda app, **kw: avviati.append((app, kw)))
    cartella = tmp_path / "c"
    monkeypatch.setattr(sys, "argv", ["server_collaudo.py", "9", str(cartella), "--beta"])
    assert sc.main() == 0
    app, kw = avviati[0]
    try:
        assert kw["host"] == "127.0.0.1" and kw["port"] == 9
        flusso = sc.leggi_beta()["flusso"]
        info = json.loads((cartella / flusso["file_info"]).read_text(encoding="utf-8"))
        a, b = info["inviti"]
        assert [a["email"], b["email"]] == [i["email"] for i in flusso["inviti"]] and a["codice"] != b["codice"]
        assert info["quota"] == carica_config().prendi("protezioni", "consegna", "pillole_nuove") and info["filigrana_invisibile_attiva"] is True
        assert len(info["pillole_l1"]) == len(info["modulo_di"]) and set(info["componente_di"]) <= set(info["pillole_l1"])
        assert info["cartella_registro"] == str(cartella / "registro_accessi")
        tabella = json.loads((cartella / "inviti" / "inviti.json").read_text(encoding="utf-8"))
        assert a["codice"] not in json.dumps(tabella)  # del codice solo l'impronta
        c = ClientBeta(app)
        assert c.post("/api/accesso", json={"email": a["email"], "codice": info["codice_condiviso"]}).status_code == 401
        assert c.post("/api/accesso", json={"email": a["email"], "codice": a["codice"]}).status_code == 200
        assert a["id"] in c.get("/api/stato?lingua=it").json()["trama"]["testo"]
        # revoca con strumenti/inviti.py sulla stessa tabella, dall'esterno
        monkeypatch.setattr(sys, "argv", ["server_collaudo.py", "inviti", str(cartella), "revoca", "--email", a["email"]])
        assert sc.main() == 0
        assert c.get("/api/stato?lingua=it").json()["errore"] == "accesso_negato"
        # orologio spostato oltre la durata dell'invito: B e' scaduto
        (cartella / flusso["file_orologio"]).write_text(str((info["giorni_validita"] + 1) * 86400), encoding="utf-8")
        r = ClientBeta(app).post("/api/accesso", json={"email": b["email"], "codice": b["codice"]})
        assert r.status_code == 401 and r.json()["errore"] == "invito_scaduto"
    finally:
        app.state.esercizi.chiudi()


def test_p5_accesa_e_segreto_di_collaudo_generato_se_manca(tmp_path, monkeypatch):
    VARIABILE_SEGRETO_FILIGRANA = variabile_segreto_filigrana(carica_config())
    prima = os.environ.pop(VARIABILE_SEGRETO_FILIGRANA, None)
    try:
        cfg, _, base = sc.prepara_beta(tmp_path)
        minimo = cfg.prendi("protezioni", "filigrana_invisibile", "byte_minimi_segreto", tipo=int)
        assert len(os.environ[VARIABILE_SEGRETO_FILIGRANA]) >= minimo and len(base["inviti"]) == 2
    finally:
        os.environ.pop(VARIABILE_SEGRETO_FILIGRANA, None)
        if prima is not None:
            os.environ[VARIABILE_SEGRETO_FILIGRANA] = prima


def test_invito_non_creato_e_un_errore(tmp_path, monkeypatch):
    monkeypatch.setattr(sc, "strumento_inviti", lambda cfg, orologio, argomenti: (1, ["ERRORE: qualcosa"]))
    with pytest.raises(ErroreConfigurazione, match="non creato"):
        sc.prepara_beta(tmp_path)


def test_opzioni_del_server_di_collaudo(tmp_path, monkeypatch):
    for opzioni in (["--altro"], ["--beta", "--filigrana"]):
        monkeypatch.setattr(sys, "argv", ["server_collaudo.py", "9", str(tmp_path), *opzioni])
        with pytest.raises(SystemExit, match="--beta"):
            sc.main()
    with pytest.raises(ErroreConfigurazione, match="inventata"):
        sc.applica_modifiche(sc.config_portale(tmp_path), {"_why": "x", "protezioni.inventata.chiave": 1}, "prova.json")


# ------------------------------------------------------------------ strumenti/inviti.py --profilo (difetto trovato in P6)

def test_inviti_legge_il_profilo_beta_come_il_server(tmp_path, monkeypatch):
    """Prima di P6 lo strumento leggeva solo config/piattaforma.json: una fine della beta scritta nel profilo
    (config/profilo_beta.json, account.inviti.fine_beta, come dice MANUTENZIONE §9.6) valeva per il server ma non per
    'chiudi-beta'. Con --profilo beta lo strumento legge la config come il server."""
    from corso.config import Config
    from strumenti import inviti
    from tests.protezioni_aiuti import SCRYPT_DI_PROVA, metti
    dati = json.loads((RADICE_PROGETTO / "config" / "piattaforma.json").read_text(encoding="utf-8"))
    metti(dati, "percorsi_file.inviti", str(tmp_path / "inviti" / "inviti.json"))
    metti(dati, "account.inviti.scrypt.n", SCRYPT_DI_PROVA)
    monkeypatch.setattr(inviti, "carica_config", lambda: Config(json.loads(json.dumps(dati)), "config di prova"))
    vera = inviti.config_di_profilo
    profili_letti = []

    def profilo_con_fine(cfg, nome):  # il profilo di France con la fine della beta gia' passata
        nuova = vera(cfg, nome)
        profili_letti.append(nome)
        metti(nuova._dati, "account.inviti.fine_beta", "2020-01-01")
        return nuova

    monkeypatch.setattr(inviti, "config_di_profilo", profilo_con_fine)
    righe = []
    assert inviti.main(["aggiungi", "--email", "x@esempio.it", "--nda", "2026-11-01"], stampa=righe.append) == 0
    assert inviti.main(["chiudi-beta", "--cancella-dopo-giorni", "0"], stampa=righe.append) == 0
    assert righe[-1].startswith("PROVA A SECCO") and ": 0 su 1" in righe[-1] and profili_letti == []
    assert inviti.main(["--profilo", "beta", "chiudi-beta", "--cancella-dopo-giorni", "0"], stampa=righe.append) == 0
    assert ": 1 su 1" in righe[-1] and profili_letti == ["beta"]
    assert inviti.main(["--profilo", "alpha", "elenco"], stampa=righe.append) == 0 and profili_letti == ["beta"]
