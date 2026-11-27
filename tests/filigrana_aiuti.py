"""Aiuti delle prove della filigrana invisibile (PROTEZIONI P5).

`server_filigrana`: server con la config vera, accesso a INVITI (tabella in una cartella temporanea, scrypt leggero) e
profilo scelto, SENZA le altre protezioni della beta (consegna, limiti, alpha spenta): serve a esaminare in blocco
TUTTE le schede e i loro testi con la filigrana, cosa che la quota di schede nuove al giorno impedirebbe. In profilo beta il
controllo d'avvio pretenderebbe le altre protezioni accese: qui e' sostituito, dichiaratamente, da una funzione che
controlla solo la filigrana. Il server beta COMPLETO (tutte le protezioni) e' provato a parte
(test_filigrana_invisibile.py::test_server_beta_completo_con_filigrana e esercizi/collaudo/flusso_beta.mjs).
"""
from __future__ import annotations

import copy
import json
import random
import secrets
import types
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from corso import inviti as modulo_inviti
from corso.config import FILE_CONFIG, Config
from corso.inviti import TabellaInviti
from corso.app import orologio_utc

SCRYPT_DI_PROVA = 16
NDA = date(2026, 11, 10)


def dati_veri() -> dict:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))


def config_con_inviti(cartella: Path, profilo: str, dati: dict | None = None, **filigrana) -> Config:
    dati = copy.deepcopy(dati if dati is not None else dati_veri())
    dati["protezioni"]["profilo"] = profilo
    dati["protezioni"]["filigrana_invisibile"]["attiva"] = True
    dati["protezioni"]["filigrana_invisibile"].update(filigrana)
    dati["account"]["modalita"] = "inviti"
    dati["account"]["inviti"]["scrypt"]["n"] = SCRYPT_DI_PROVA
    dati["percorsi_file"]["inviti"] = str(cartella / "inviti" / "inviti.json")
    return Config(dati, f"config di prova [{profilo}, inviti]")


def crea_inviti(cfg: Config, email: list[str]) -> list[tuple[str, str, str]]:
    """(email, id dell'invito, codice personale) per ogni email."""
    tabella = TabellaInviti(cfg, orologio_utc, crea_se_manca=True)
    fatti = []
    for e in email:
        invito, codice = tabella.aggiungi(e, nda=NDA)
        fatti.append((e, invito.id, codice))
    return fatti


def ids_fissati(mp: pytest.MonkeyPatch, seme: int) -> None:
    """Id degli inviti (e sali) da un generatore con seme fisso al posto di `secrets.token_hex`, solo dentro
    corso.inviti e solo finche' `mp` resta attivo; i codici personali restano casuali (secrets.choice). Serve alle prove
    che contano le forme scelte dalla filigrana (HMAC dell'id dell'invito): con id casuali il conteggio cambiava da un
    giro all'altro (V5, 25/11/2026). Controlli invariati; misura su id casuali in
    _lavoro/v5/interruzione/strumenti/analizza_rintraccia.py e analizza_enunciati.py."""
    rnd = random.Random(seme)
    mp.setattr(modulo_inviti, "secrets", types.SimpleNamespace(token_hex=lambda n: rnd.randbytes(n).hex(),
                                                               choice=secrets.choice))


def solo_filigrana(cfg: Config, ambiente=None) -> str:
    """Al posto di corso.protezioni.verifica_avvio nelle prove «in blocco»: pretende solo il segreto della filigrana."""
    from corso.filigrana import impostazioni, segreto_da_ambiente
    imp = impostazioni(cfg)
    if imp.profilo == "beta" and imp.attiva:
        segreto_da_ambiente(imp, ambiente)
    return imp.profilo


def server_filigrana(cartella: Path, profilo: str, email: list[str], monkeypatch: pytest.MonkeyPatch,
                     dati: dict | None = None, **filigrana):
    """(app, inviti): server del profilo chiesto con gli inviti di `email` gia' creati (vedi il docstring del modulo)."""
    from corso import app as modulo_app
    cfg = config_con_inviti(cartella, profilo, dati, **filigrana)
    inviti = crea_inviti(cfg, email)
    monkeypatch.setattr(modulo_app, "verifica_avvio", solo_filigrana)
    app = modulo_app.crea_app(cfg, cartella_stato=cartella / "stato", cartella_esercizi=cartella / "esercizi")
    return app, inviti


def entra(app, email: str, codice: str) -> TestClient:
    c = TestClient(app)
    r = c.post("/api/accesso", json={"email": email, "codice": codice})
    assert r.status_code == 200, r.text
    return c
