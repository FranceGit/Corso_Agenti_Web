"""Fixture degli esercizi: laboratorio in una cartella temporanea, finto-LLM, posta locale, orologio fisso."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from corso.config import FILE_CONFIG, Config
from esercizi.motore.configurazione import carica_laboratorio
from esercizi.motore.esecutore import MotoreEsercizi

EMAIL = "studente@esempio.it"
ALTRA = "collega@esempio.it"
ORA = datetime(2026, 11, 16, 9, 0, tzinfo=timezone.utc)


def orologio() -> datetime:
    return ORA


def pytest_configure(config):
    """ONLINE-NEON: come tests/conftest.py, le prove non partono con una DSN non locale nella variabile del database
    vero (archivio.variabile_dsn); una locale si toglie dall'ambiente."""
    import os
    from esercizi.collaudo.pg_prova import proteggi_ambiente
    messaggio = proteggi_ambiente(Config(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), "config"), os.environ)
    if messaggio:
        pytest.exit(messaggio, returncode=1)


@pytest.fixture
def cfg_lab(tmp_path):
    return carica_laboratorio(sostituzioni={"cartella_stato": str(tmp_path / "stato")}, ambiente={})


@pytest.fixture
def motore(cfg_lab):
    m = MotoreEsercizi(cfg_lab, orologio)
    yield m
    m.chiudi()


def config_portale(tmp_path: Path) -> Config:
    """Config vera del portale. Le lezioni dei due livelli si caricano tutte: una lezione senza modulo JS o un
    catalogo non valido sono errori (OFFICINA-V2, 20/11/2026: tolto il filtro dei cantieri paralleli, che nascondeva
    le lezioni incomplete)."""
    return Config(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), "config di prova esercizi")


@pytest.fixture
def client(tmp_path):
    from corso.app import crea_app
    app = crea_app(config_portale(tmp_path), orologio, cartella_stato=tmp_path / "studenti",
                   cartella_esercizi=tmp_path / "esercizi")
    c = TestClient(app)
    yield c
    app.state.esercizi.chiudi()


def entra(client, email: str = EMAIL):
    r = client.post("/api/accesso", json={"email": email, "codice": "DEMO-AGENTI"})
    assert r.status_code == 200, r.text
    return client
