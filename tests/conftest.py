"""Fixture comuni: configurazione vera, varianti modificate, orologio controllabile, motore e client HTTP."""
from __future__ import annotations

import copy
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from corso.app import crea_app
from corso.catalogo import Catalogo
from corso.config import FILE_CONFIG, Config
from corso.motore import Motore
from corso.stato import Archivio

EMAIL = "studente@esempio.it"


class Orologio:
    """Orologio finto: parte da un istante fisso e si sposta solo quando lo dice il test."""

    def __init__(self):
        self.ora = datetime(2026, 11, 16, 9, 0, tzinfo=timezone.utc)

    def __call__(self) -> datetime:
        return self.ora

    def avanza(self, ore: float) -> None:
        self.ora += timedelta(hours=ore)


# PROTEZIONI P5: il profilo beta pretende il segreto della filigrana invisibile in una variabile d'ambiente. Nelle prove
# c'e' sempre un segreto DI PROVA (mai quello vero); le prove dell'assenza lo tolgono con monkeypatch.delenv.
SEGRETO_FILIGRANA_DI_PROVA = "segreto-di-prova-della-filigrana-" + "z" * 32
VARIABILE_SEGRETO_FILIGRANA = json.loads(FILE_CONFIG.read_text(encoding="utf-8"))["protezioni"]["filigrana_invisibile"]["variabile_segreto"]


# ONLINE-NEON: le prove non toccano MAI il database vero. Prima di tutto: una DSN non locale nella variabile
# archivio.variabile_dsn ferma le prove; una locale si toglie. Le prove sul database usano un Postgres locale creato qui
# (esercizi/collaudo/pg_prova.py) e lo passano al codice direttamente, mai attraverso quella variabile.
def pytest_configure(config):
    import os
    from esercizi.collaudo.pg_prova import proteggi_ambiente
    messaggio = proteggi_ambiente(Config(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), "config"), os.environ)
    if messaggio:
        pytest.exit(messaggio, returncode=1)


@pytest.fixture(scope="session")
def pg_server():
    """Server Postgres locale di prova per tutta la sessione (saltato, con il motivo, dove Postgres non c'e')."""
    from esercizi.collaudo.pg_prova import PostgresDiProva, binari
    if binari() is None:
        pytest.skip("Postgres non installato su questo computer: prove sull'archivio postgres saltate "
                    "(esercizi/collaudo/pg_prova.json, cartelle_binari)")
    pg = PostgresDiProva()
    dsn = pg.avvia()
    from corso import migrazioni_db
    migrazioni_db.applica(Config(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), "config"), dsn, lambda _r: None)
    yield pg, dsn
    pg.ferma()


@pytest.fixture
def deposito_pg(pg_server):
    """Archivio postgres sul database di prova, svuotato prima di ogni prova."""
    from corso.deposito_postgres import T_ALLEGATI, T_DOCUMENTI, T_REGISTRO, DepositoPostgres
    from esercizi.collaudo.pg_prova import controlla_locale
    cfg = Config(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), "config")
    deposito = DepositoPostgres.apri(cfg, controlla_locale(cfg, pg_server[1]))
    with deposito.banca.connessione() as conn:
        conn.execute(f"TRUNCATE {T_DOCUMENTI}, {T_REGISTRO}, {T_ALLEGATI}")  # T_ALLEGATI: DISPOSITIVO-SEGNALAZIONI
    yield deposito
    deposito.chiudi()


@pytest.fixture(params=["file", "postgres"])
def deposito(request, tmp_path):
    """Prove di contratto: la stessa prova gira sull'archivio su file e su quello postgres."""
    if request.param == "file":
        from corso.deposito import DepositoFile
        yield DepositoFile()
    else:
        yield request.getfixturevalue("deposito_pg")


@pytest.fixture(autouse=True)
def segreto_filigrana_di_prova(monkeypatch):
    monkeypatch.setenv(VARIABILE_SEGRETO_FILIGRANA, SEGRETO_FILIGRANA_DI_PROVA)


@pytest.fixture
def dati_config() -> dict:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))


def config_da(dati: dict) -> Config:
    return Config(copy.deepcopy(dati), "config di prova")


def config_con_corso(dati_config: dict, tmp_path: Path, modifica) -> Config:
    """Config che punta a una copia modificata del corso vero (KG, lezioni e webapp restano quelli veri)."""
    corso = json.loads(config_da(dati_config).percorso_file("corso").read_text(encoding="utf-8"))
    modifica(corso)
    f = tmp_path / "corso_modificato.json"
    f.write_text(json.dumps(corso, ensure_ascii=False), encoding="utf-8")
    dati = copy.deepcopy(dati_config)
    dati["percorsi_file"]["corso"] = str(f)
    return config_da(dati)


def senza_autori(*pillole: str):
    """Modifica del corso: toglie le domande scritte dagli autori (origine 'autori') nelle pillole indicate.

    Riporta quegli spicchi allo stato "in preparazione" di prima delle domande nuove: serve ai test che
    verificano il comportamento con uno spicchio non erogabile, ora che nel corso vero lo sono tutti.
    """
    def modifica(corso: dict) -> None:
        for m in corso["moduli"]:
            for p in m["pillole"]:
                if p["id"] in pillole:
                    p["domande"] = [d for d in p["domande"] if d["origine"] != "autori"]
    return modifica


@pytest.fixture
def cfg(dati_config) -> Config:
    return config_da(dati_config)


@pytest.fixture(scope="session")
def catalogo_vero() -> Catalogo:
    return Catalogo(Config(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), str(FILE_CONFIG)))


@pytest.fixture
def orologio() -> Orologio:
    return Orologio()


@pytest.fixture
def motore(catalogo_vero, tmp_path, orologio) -> Motore:
    return Motore(catalogo_vero, Archivio(tmp_path / "stato"), orologio)


def motore_con(dati_config: dict, tmp_path: Path, orologio, **modifiche) -> Motore:
    """Motore con una configurazione modificata: modifiche = {"sezione.chiave": valore}."""
    dati = copy.deepcopy(dati_config)
    for percorso, valore in modifiche.items():
        nodo = dati
        parti = percorso.split(".")
        for p in parti[:-1]:
            nodo = nodo[p]
        nodo[parti[-1]] = valore
    return Motore(Catalogo(config_da(dati)), Archivio(tmp_path / "stato_mod"), orologio)


def posizione(motore: Motore, email: str, giusta: bool, tipo: str | None = None) -> int:
    """Posizione (1..n) di un'opzione della domanda in corso: la giusta, oppure un distrattore (del tipo dato)."""
    st = motore.stato(email)
    ic = st.in_corso
    d = motore.cat.domanda(ic.domanda)
    liv = d.livello1 if ic.livello == 1 else d.livello2
    per_id = {o.id: o for o in liv.opzioni}
    for i, oid in enumerate(ic.ordine):
        o = per_id[oid]
        if giusta and o.corretta:
            return i + 1
        if not giusta and not o.corretta and (tipo is None or o.tipo_distrattore == tipo):
            return i + 1
    raise AssertionError(f"nessuna opzione {'giusta' if giusta else tipo} nella domanda {d.id}")


def rispondi_errore(motore: Motore, email: str, tipo: str | None = None, l2_giusta: bool = True,
                    lingua: str = "it") -> tuple[dict, dict]:
    """Livello 1 sbagliato (distrattore del tipo dato) e, se arriva (domande.l2_dopo_l1_errata, default true dal
    22/11/2026), il livello 2 giusto o sbagliato. Restituisce (esito del livello 1, esito finale della domanda)."""
    e1 = motore.rispondi(email, posizione(motore, email, False, tipo), lingua)
    if e1.get("prossimo") != "livello2":
        return e1, e1
    return e1, motore.rispondi(email, posizione(motore, email, l2_giusta), lingua)


def striscia_pulita(motore: Motore, email: str, pid: str, lingua: str = "it") -> dict:
    motore.domanda_spicchio(email, pid, lingua)
    e1 = motore.rispondi(email, posizione(motore, email, True), lingua)
    assert e1["prossimo"] == "livello2"
    return motore.rispondi(email, posizione(motore, email, True), lingua)


@pytest.fixture
def client(tmp_path, orologio) -> TestClient:
    return TestClient(crea_app(cartella_stato=tmp_path / "stato_http", orologio=orologio))


def codice_valido() -> str:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))["account"]["codici_stub"][0]


@pytest.fixture
def client_dentro(client) -> TestClient:
    r = client.post("/api/accesso", json={"email": EMAIL, "codice": codice_valido()})
    assert r.status_code == 200
    return client


def client_dentro_con(cfg: Config, tmp_path: Path, orologio) -> TestClient:
    """Client gia' entrato, su un'app costruita con una configurazione data (es. un corso modificato)."""
    c = TestClient(crea_app(cfg=cfg, cartella_stato=tmp_path / "stato_http_mod", orologio=orologio))
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": codice_valido()}).status_code == 200
    return c
