"""ONLINE-NEON (26/11/2026): server su Render gratuito + Neon gratuito.

Prove: render.yaml coerente con la config, file di aggiunte config/online_render.json (non puo' spegnere protezioni),
indirizzo vero del client dietro i proxy di Render, controllo di salute, archivio postgres che non parte senza
variabile / database / schema giusto (mai ripiego sui file), DSN normalizzata e mai stampata con la password,
migrazioni, protezione delle prove dal database vero.
"""
from __future__ import annotations

import copy
import json
import uuid
from pathlib import Path

import pytest
import yaml
from fastapi.testclient import TestClient

import server
from corso.app import crea_app
from corso.config import RADICE_PROGETTO, Config
from corso.deposito import DepositoFile, apri_deposito, backend_di, config_con_backend
from corso.deposito_postgres import (
    BancaDati, DepositoPostgres, ErroreArchivio, file_migrazioni, normalizza_dsn, oscura_dsn, versione_attesa,
)
from corso.errori import ErroreConfigurazione, ErroreDati
from corso.limiti import Limiti
from corso.protezioni import config_con_aggiunte, verifica_avvio
from esercizi.collaudo import pg_prova
from strumenti import migrazioni_db as strumento_migrazioni
from tests.protezioni_aiuti import EMAIL_BETA, ClientBeta, config_beta_inviti, invita

FILE_RENDER = "config/online_render.json"
VARIABILE_PROVA = "CORSO_DSN_DI_PROVA"


def con_var(cfg: Config, **modifiche) -> Config:
    """La config con archivio.variabile_dsn = VARIABILE_PROVA (le prove non usano MAI la variabile vera)."""
    dati = copy.deepcopy(cfg._dati)
    dati["archivio"]["variabile_dsn"] = VARIABILE_PROVA
    for percorso, valore in modifiche.items():
        nodo = dati
        *sopra, ultima = percorso.split(".")
        for k in sopra:
            nodo = nodo[k]
        nodo[ultima] = valore
    return Config(dati, "config di prova online")


@pytest.fixture
def cfg_base(dati_config) -> Config:
    return Config(copy.deepcopy(dati_config), "config di prova")


# ------------------------------------------------------------ render.yaml e file di aggiunte

def test_render_yaml_coerente_con_la_config():
    blueprint = yaml.safe_load((RADICE_PROGETTO / "render.yaml").read_text(encoding="utf-8"))
    (servizio,) = blueprint["services"]
    cfg = server.config_di_avvio("beta", FILE_RENDER)
    variabili = {v["key"]: v for v in servizio["envVars"]}
    assert servizio["plan"] == "free" and servizio["region"] == "frankfurt" and servizio["type"] == "web"
    assert str(variabili["PORT"]["value"]) == str(cfg.prendi("server", "porta"))
    assert servizio["healthCheckPath"] == cfg.prendi("server", "percorso_controllo_salute")
    migrazioni, avvio = servizio["startCommand"].split(" && ")
    assert migrazioni == "python strumenti/migrazioni_db.py applica"
    assert avvio == f"python server.py --profilo beta --sopra {FILE_RENDER}"
    for segreto in (cfg.prendi("archivio", "variabile_dsn"), cfg.prendi("protezioni", "filigrana_invisibile", "variabile_segreto")):
        assert variabili[segreto] == {"key": segreto, "sync": False}  # segreti solo nel pannello, mai valori qui
    assert server.leggi_argomenti(avvio.split()[2:]).sopra == FILE_RENDER


def test_config_online_render_passa_il_controllo_della_beta(monkeypatch):
    cfg = server.config_di_avvio("beta", FILE_RENDER)
    assert backend_di(cfg) == "postgres" and cfg.prendi("server", "host") == "0.0.0.0"
    assert verifica_avvio(cfg) == "beta"  # tutte le protezioni della beta restano accese
    assert cfg.prendi("account", "cookie_secure") is True


def test_file_di_aggiunte_non_inventa_chiavi_e_non_spegne_protezioni(tmp_path, cfg_base, monkeypatch):
    cattivo = tmp_path / "aggiunte.json"
    cattivo.write_text(json.dumps({"archivio": {"inventata": 1}}), encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="archivio.inventata"):
        config_con_aggiunte(cfg_base, str(cattivo))
    cattivo.write_text("[1]", encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="radice"):
        config_con_aggiunte(cfg_base, str(cattivo))
    spegne = tmp_path / "spegne.json"
    spegne.write_text(json.dumps({"protezioni": {"limiti": {"attivi": False}}}), encoding="utf-8")
    cfg = config_con_aggiunte(server.config_di_avvio("beta"), str(spegne))
    with pytest.raises(ErroreConfigurazione, match="protezioni.limiti.attivi"):
        verifica_avvio(cfg)


# ------------------------------------------------------------ indirizzo vero dietro i proxy di Render

def test_indirizzo_vero_dietro_i_proxy_di_render():
    cfg = server.config_di_avvio("beta", FILE_RENDER)
    lim = Limiti(cfg, lambda: None)
    xff = cfg.prendi("protezioni", "limiti", "intestazione_proxy")
    # proxy interno di Render (rete privata) + bordo Cloudflare: conta il cliente, non il proxy
    assert lim.indirizzo("10.17.3.4", {xff: "81.2.3.4, 104.16.0.5"}) == "81.2.3.4"
    # voce falsificata dal browser a sinistra: ignorata, vale quella scritta dall'ultimo proxy
    assert lim.indirizzo("10.17.3.4", {xff: "6.6.6.6, 81.2.3.4, 172.64.1.1"}) == "81.2.3.4"
    assert lim.indirizzo("10.17.3.4", {xff: "2a01:4f8::1, 2606:4700::6"}) == "2a01:4f8::1"
    # da un indirizzo pubblico non fidato l'intestazione non conta (chiunque puo' scriverla)
    assert lim.indirizzo("81.2.3.4", {xff: "1.1.1.1"}) == "81.2.3.4"
    # proxy fidato che non dice per chi inoltra: conta lui
    assert lim.indirizzo("10.17.3.4", {}) == "10.17.3.4"
    assert lim.fidato("10.0.0.1") and not lim.fidato("non-un-indirizzo") and not lim.fidato("8.8.8.8")


def test_proxy_fidati_reti_non_valide_fermano_l_avvio(cfg_base):
    for voce in ("10.0.0.0/33", "300.1.2.3/8", "", 5):
        cfg = con_var(cfg_base, **{"protezioni.limiti.proxy_fidati": [voce]})
        with pytest.raises(ErroreConfigurazione, match="proxy_fidati"):
            Limiti(cfg, lambda: None)
    cfg = con_var(cfg_base, **{"protezioni.limiti.proxy_fidati": ["testclient", "10.0.0.1", "fd00::/8"]})
    lim = Limiti(cfg, lambda: None)
    assert lim.fidato("testclient") and lim.fidato("10.0.0.1") and lim.fidato("fd00::5") and not lim.fidato("10.0.0.2")


# ------------------------------------------------------------ controllo di salute

def test_controllo_di_salute_su_file_e_fuori_dai_limiti(dati_config, tmp_path, orologio):
    cfg = config_beta_inviti(dati_config, tmp_path)
    invita(cfg, orologio)
    app = crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "stato", cartella_esercizi=tmp_path / "es")
    c = ClientBeta(app)
    percorso = cfg.prendi("server", "percorso_controllo_salute")
    massimo = cfg.prendi("protezioni", "limiti", "richieste_per_ip", "massimo")
    for _ in range(massimo + 5):  # Render la chiama spesso: non deve mai finire in un 429
        r = c.get(percorso)
    assert r.status_code == 200 and r.json() == {"stato": "pronto", "archivio": "file"}
    assert app.state.avviso_permessi is None or "inviti" in app.state.avviso_permessi


@pytest.mark.parametrize("percorso", ["servizio", "/api/salute", "/protetto/x"])
def test_percorso_di_salute_non_valido(cfg_base, tmp_path, percorso):
    cfg = con_var(cfg_base, **{"server.percorso_controllo_salute": percorso})
    with pytest.raises(ErroreConfigurazione, match="percorso_controllo_salute"):
        crea_app(cfg, cartella_stato=tmp_path / "s", cartella_esercizi=tmp_path / "e")


def test_controllo_di_salute_su_postgres_e_archivio_muto(dati_config, tmp_path, orologio, deposito_pg):
    cfg = config_beta_inviti(dati_config, tmp_path)
    from corso.inviti import TabellaInviti
    TabellaInviti(cfg, orologio, crea_se_manca=True, deposito=deposito_pg).aggiungi(EMAIL_BETA, nda=orologio().date())
    app = crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "stato", cartella_esercizi=tmp_path / "es",
                   deposito=deposito_pg)
    assert app.state.avviso_permessi is None  # niente dati personali in file del server
    with TestClient(app) as c:
        corpo = c.get(cfg.prendi("server", "percorso_controllo_salute")).json()
        assert corpo["stato"] == "pronto" and corpo["archivio"] == "postgres"
        assert corpo["schema"] == versione_attesa(cfg) and corpo["millisecondi"] >= 0
        deposito_pg.banca.chiudi()  # database che non risponde piu'
        r = c.get(cfg.prendi("server", "percorso_controllo_salute"))
        assert r.status_code == 503 and r.json()["stato"] == "archivio_non_raggiungibile"
        assert "postgresql" not in r.text  # mai la DSN


# ------------------------------------------------------------ archivio postgres: niente ripieghi

def test_postgres_senza_variabile_non_parte(cfg_base, monkeypatch):
    cfg = con_var(config_con_backend(cfg_base, "postgres"))
    monkeypatch.delenv(VARIABILE_PROVA, raising=False)
    with pytest.raises(ErroreArchivio, match=f"variabile d'ambiente {VARIABILE_PROVA}"):
        apri_deposito(cfg)
    with pytest.raises(ErroreArchivio):
        crea_app(cfg)  # il server non parte: nessun ripiego sui file


def test_postgres_che_non_risponde_non_parte(cfg_base):
    cfg = con_var(config_con_backend(cfg_base, "postgres"), **{"archivio.postgres.secondi_connessione": 1})
    porta = pg_prova.porta_libera()  # nessuno ascolta qui
    with pytest.raises(ErroreArchivio, match="non risponde") as e:
        apri_deposito(cfg, {VARIABILE_PROVA: f"postgresql://utente:segretissima@127.0.0.1:{porta}/x"})
    assert "segretissima" not in str(e.value) and "***" in str(e.value)


def test_postgres_non_migrato_o_indietro_non_parte(cfg_base, pg_server):
    pg, _ = pg_server
    cfg = con_var(config_con_backend(cfg_base, "postgres"))
    dsn = pg.crea_database("vuoto_" + uuid.uuid4().hex[:8])
    with pytest.raises(ErroreArchivio, match="mai stato migrato"):
        apri_deposito(cfg, {VARIABILE_PROVA: dsn})
    from corso import migrazioni_db
    migrazioni_db.applica(cfg, dsn, lambda _r: None)
    banca = BancaDati(cfg, dsn).apri()
    with banca.connessione() as conn:
        conn.execute("UPDATE corso_meta SET valore = '0' WHERE chiave = 'versione_schema'")
    with pytest.raises(ErroreArchivio, match="versione 0"):
        apri_deposito(cfg, {VARIABILE_PROVA: dsn})
    with banca.connessione() as conn:
        conn.execute("DELETE FROM corso_meta")
    with pytest.raises(ErroreArchivio, match="riga versione_schema"):
        apri_deposito(cfg, {VARIABILE_PROVA: dsn})
    # un errore del database durante il servizio diventa ErroreDati (500 con il motivo), mai un passaggio muto
    with banca.connessione() as conn:
        conn.execute("DROP TABLE corso_documenti")
    with pytest.raises(ErroreDati, match="archivio postgres: leggi non riuscito"):
        DepositoPostgres(banca).contenitore("x", Path(".")).leggi("a.json")
    banca.chiudi()
    with pytest.raises(ErroreDati, match="prima dell'apertura"):
        banca.connessione()


def test_dsn_normalizzata_e_oscurata(cfg_base):
    assert normalizza_dsn(cfg_base, "postgres://u:p@ep-x.eu-central-1.aws.neon.tech/db") == \
        "postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/db?sslmode=require"
    assert normalizza_dsn(cfg_base, "postgresql+psycopg://u@h.example/db?sslmode=verify-full").endswith("sslmode=verify-full")
    assert "sslmode" not in normalizza_dsn(cfg_base, "postgresql://u@127.0.0.1:5432/db")
    assert "sslmode" not in normalizza_dsn(cfg_base, "postgresql:///db?host=/tmp/sock")
    for cattiva in ("", "   ", "mysql://u@h/db", "h/db"):
        with pytest.raises(ErroreArchivio):
            normalizza_dsn(cfg_base, cattiva)
    assert oscura_dsn("postgresql://u:pw1@h/db") == "postgresql://u:***@h/db"
    assert oscura_dsn("postgresql://u@h/db") == "postgresql://u@h/db"


def test_parametri_del_pool_e_backend_non_validi(cfg_base):
    with pytest.raises(ErroreConfigurazione, match="pool_minimo"):
        BancaDati(con_var(cfg_base, **{"archivio.postgres.pool_minimo": 9}), "postgresql://u@127.0.0.1/db")
    with pytest.raises(ErroreConfigurazione, match="archivio.backend"):
        backend_di(con_var(cfg_base, **{"archivio.backend": "nuvola"}))
    with pytest.raises(ErroreConfigurazione, match="non previsto"):
        config_con_backend(cfg_base, "nuvola")
    assert config_con_backend(cfg_base, None) is cfg_base
    assert isinstance(apri_deposito(cfg_base), DepositoFile)


def test_migrazioni_numerate_senza_buchi(cfg_base, tmp_path):
    (tmp_path / "0001_a.sql").write_text("SELECT 1;", encoding="utf-8")
    (tmp_path / "0003_c.sql").write_text("SELECT 1;", encoding="utf-8")
    (tmp_path / "leggimi.txt").write_text("non una migrazione", encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="senza buchi"):
        file_migrazioni(con_var(cfg_base, **{"archivio.postgres.cartella_migrazioni": str(tmp_path)}))
    with pytest.raises(ErroreConfigurazione, match="assente"):
        file_migrazioni(con_var(cfg_base, **{"archivio.postgres.cartella_migrazioni": str(tmp_path / "manca")}))
    assert [n for n, _ in file_migrazioni(cfg_base)] == list(range(1, versione_attesa(cfg_base) + 1))


def test_strumento_delle_migrazioni(cfg_base, pg_server, monkeypatch):
    pg, _ = pg_server
    cfg = con_var(cfg_base)
    dsn = pg.crea_database("migra_" + uuid.uuid4().hex[:8])
    righe: list[str] = []
    assert strumento_migrazioni.main(["sql"], cfg=cfg, ambiente={}, stampa=righe.append) == 0
    assert "CREATE TABLE IF NOT EXISTS corso_documenti" in "\n".join(righe)
    assert strumento_migrazioni.main(["stato"], cfg=cfg, ambiente={}, stampa=righe.append) == 1
    assert righe[-1].startswith("ERRORE") and VARIABILE_PROVA in righe[-1]
    amb = {VARIABILE_PROVA: dsn}
    assert strumento_migrazioni.main(["stato"], cfg=cfg, ambiente=amb, stampa=righe.append) == 1
    assert "0001_schema_iniziale.sql" in righe[-1]
    assert strumento_migrazioni.main(["applica"], cfg=cfg, ambiente=amb, stampa=righe.append) == 0
    assert strumento_migrazioni.main(["applica"], cfg=cfg, ambiente=amb, stampa=righe.append) == 0
    assert righe[-1].endswith("(nulla da applicare)")
    assert strumento_migrazioni.main(["stato"], cfg=cfg, ambiente=amb, stampa=righe.append) == 0
    banca = BancaDati(cfg, dsn).apri()
    with banca.connessione() as conn:
        tabelle = {r[0] for r in conn.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'public'").fetchall()}
    banca.chiudi()
    assert tabelle == {"corso_meta", "corso_documenti", "corso_registro", "corso_migrazioni",
                       "corso_allegati"}  # DISPOSITIVO-SEGNALAZIONI: migrazione 0002


# ------------------------------------------------------------ le prove non toccano mai il database vero

def test_proteggi_ambiente(cfg_base):
    variabile = cfg_base.prendi("archivio", "variabile_dsn")
    amb = {variabile: "postgresql://u:p@ep-vero.eu-central-1.aws.neon.tech/neondb"}
    messaggio = pg_prova.proteggi_ambiente(cfg_base, amb)
    assert messaggio and "NON locale" in messaggio and "neon.tech" not in messaggio and variabile in amb
    amb = {variabile: "postgresql://u@127.0.0.1:5/x", "ALTRA": "1"}
    assert pg_prova.proteggi_ambiente(cfg_base, amb) is None and amb == {"ALTRA": "1"}
    assert pg_prova.proteggi_ambiente(cfg_base, {}) is None
    with pytest.raises(ErroreConfigurazione, match="non e' locale"):
        pg_prova.controlla_locale(cfg_base, "postgresql://u@db.esempio.it/x")


def test_le_prove_girano_senza_la_variabile_vera(cfg_base):
    import os
    assert not os.environ.get(cfg_base.prendi("archivio", "variabile_dsn"))


def test_postgres_di_prova_assente(monkeypatch, tmp_path):
    monkeypatch.setattr(pg_prova.shutil, "which", lambda _nome: None)
    par = {**pg_prova.parametri(), "cartelle_binari": [str(tmp_path / "nessuna" / "*")]}
    assert pg_prova.binari(par) is None
    with pytest.raises(ErroreConfigurazione, match="non installato"):
        pg_prova.PostgresDiProva(tmp_path / "pg", par)


# ------------------------------------------------------------ collaudo beta sull'archivio postgres di prova

def test_config_dell_archivio_di_collaudo(cfg_base):
    from esercizi.collaudo import archivio_collaudo as ac
    var_archivio, var_dsn = ac.variabili()
    assert ac.config_archivio_collaudo(cfg_base, {}) is cfg_base and ac.archivio_chiesto({}) is None
    cfg = ac.config_archivio_collaudo(cfg_base, {var_archivio: "postgres", var_dsn: "postgresql://u@127.0.0.1:5/x"})
    assert backend_di(cfg) == "postgres" and cfg.prendi("archivio", "variabile_dsn") == var_dsn
    assert var_dsn != cfg_base.prendi("archivio", "variabile_dsn")  # mai la variabile del database vero
    with pytest.raises(ErroreConfigurazione, match="non e' locale"):
        ac.config_archivio_collaudo(cfg_base, {var_archivio: "postgres", var_dsn: "postgresql://u@neon.tech/x"})
    with pytest.raises(ErroreConfigurazione, match="non e' locale"):
        ac.config_archivio_collaudo(cfg_base, {var_archivio: "postgres"})
    with pytest.raises(ValueError, match="solo 'postgres'"):
        ac.config_archivio_collaudo(cfg_base, {var_archivio: "file"})


def test_collaudo_beta_su_postgres_prepara_due_database_locali(pg_server, tmp_path, monkeypatch):
    from strumenti import collaudo_beta as cb
    cfg = cb.leggi_config()
    pg, ambienti = cb.prepara_postgres(cfg, {"PYTHONUTF8": "1"})
    try:
        dsn = [a[cfg["archivio_variabile_dsn"]] for a in ambienti]
        assert len(set(dsn)) == 2 and all(a[cfg["archivio_variabile"]] == "postgres" for a in ambienti)
        for d in dsn:
            assert pg_prova.dsn_locale(Config(json.loads((RADICE_PROGETTO / "config" / "piattaforma.json").read_text(
                encoding="utf-8")), "c"), d)
    finally:
        pg.ferma()
    with pytest.raises(ErroreConfigurazione, match="NON locale"):
        cb.prepara_postgres(cfg, {"DATABASE_URL": "postgresql://u:p@ep-x.neon.tech/db"})
    with pytest.raises(ErroreConfigurazione, match="archivio_variabile"):
        cb.prepara_postgres({k: v for k, v in cfg.items() if k != "archivio_variabile"}, {})
    # i tre passi ricevono l'archivio giusto e l'esito lo dice (comandi sostituiti, come nelle prove di sempre)
    monkeypatch.setattr(cb, "RADICE", tmp_path)
    monkeypatch.setattr(cb, "in_ambiente_virtuale", lambda: True)
    visti = []

    class Pg:
        def ferma(self):
            visti.append("fermato")

    monkeypatch.setattr(cb, "prepara_postgres", lambda c, a: (Pg(), ({**a, "X": "1"}, {**a, "X": "2"})))

    def finto(comando, secondi, ambiente):
        visti.append((comando[1] if len(comando) > 1 else comando[0], ambiente.get("X")))
        if str(cb.MISURA) in comando:
            uscita = comando[comando.index("--uscita") + 1]
            Path(uscita).write_text(json.dumps({"esiti": {f: {"esito": "CHIUSA"} for f in cfg["fughe_da_chiudere"]}}),
                                    encoding="utf-8")
        return 0, "ok\n"

    righe = []
    assert cb.main(["--archivio", "postgres"], esegui=finto, ambiente={}, node=None, cerca_node=False,
                   stampa=righe.append) == 0
    testo = (tmp_path / cfg["file_esito"]).read_text(encoding="utf-8")
    assert "archivio postgres" in testo.splitlines()[0] and visti[-1] == "fermato"
    assert any(v == (str(cb.MISURA), "1") for v in visti)  # la misura usa il suo database
    pytest_cmd = [v for v in visti if isinstance(v, tuple) and v[0] == "-m"]
    assert pytest_cmd and pytest_cmd[0][1] is None  # le prove pytest non ricevono l'archivio del collaudo


def test_server_di_collaudo_registro_e_riavvio(tmp_path, monkeypatch, capsys, pg_server):
    import sys as _sys
    sys_path = str(RADICE_PROGETTO / "esercizi" / "collaudo")
    if sys_path not in _sys.path:
        _sys.path.insert(0, sys_path)
    import server_collaudo as sc
    from esercizi.collaudo import archivio_collaudo as ac
    var_archivio, var_dsn = ac.variabili()
    monkeypatch.delenv(var_archivio, raising=False)
    # registro su file: le righe della cartella del collaudo
    (tmp_path / "registro_accessi").mkdir()
    (tmp_path / "registro_accessi" / "2026-11-26.jsonl").write_text('{"evento": "accesso_ok"}\n', encoding="utf-8")
    assert sc.main_registro([str(tmp_path)]) == 0
    assert capsys.readouterr().out.strip() == '{"evento": "accesso_ok"}'
    # --beta-riavvio senza archivio postgres: rifiutato
    monkeypatch.setattr(_sys, "argv", ["server_collaudo.py", "9999", str(tmp_path / "c"), "--beta-riavvio"])
    with pytest.raises(SystemExit, match="solo con l'archivio postgres"):
        sc.main()
    # --beta-riavvio con l'archivio postgres di prova: il server si costruisce dagli inviti gia' nel database
    pg, _ = pg_server
    dsn = pg.crea_database("riavvio_" + uuid.uuid4().hex[:8])
    from corso import migrazioni_db
    migrazioni_db.applica(Config(json.loads((RADICE_PROGETTO / "config" / "piattaforma.json").read_text(encoding="utf-8")),
                                 "c"), dsn, lambda _r: None)
    monkeypatch.setenv(var_archivio, "postgres")
    monkeypatch.setenv(var_dsn, dsn)
    cfg = sc.config_beta(tmp_path / "c", sc.leggi_beta())
    deposito = apri_deposito(cfg)
    from corso.inviti import TabellaInviti
    TabellaInviti(cfg, lambda: __import__("datetime").datetime.now(__import__("datetime").timezone.utc),
                  crea_se_manca=True, deposito=deposito).aggiungi(EMAIL_BETA, nda=__import__("datetime").date.today())
    deposito.chiudi()
    avviati = []
    monkeypatch.setattr(sc.uvicorn, "run", lambda app, **kw: avviati.append((app, kw)))
    assert sc.main() == 0
    app, kw = avviati[0]
    assert kw["port"] == 9999 and app.state.deposito.backend == "postgres"
    assert not (tmp_path / "c" / "inviti").exists()
    app.state.deposito.chiudi()
    app.state.esercizi.chiudi()
