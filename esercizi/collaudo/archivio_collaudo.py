"""Archivio dei collaudi (ONLINE-NEON, 26/11/2026): file di sempre, oppure postgres LOCALE se il collaudo lo chiede.

strumenti/collaudo_beta.py --archivio postgres crea un Postgres di prova (esercizi/collaudo/pg_prova.py) e lo dice ai
processi figli con due variabili d'ambiente (esercizi/collaudo/flusso_beta.json, collaudo_beta.archivio_variabile e
archivio_variabile_dsn). Qui la config del collaudo diventa quella dell'archivio postgres, con la DSN letta dalla
variabile DI COLLAUDO (mai da archivio.variabile_dsn, quella del database vero) e controllata: solo host locali.
Senza la variabile (collaudi di sempre) la config non cambia.
"""
from __future__ import annotations

import copy
import json
import os
from pathlib import Path
from typing import Mapping

from corso.config import Config
from corso.deposito import BACKEND_POSTGRES
from esercizi.collaudo.pg_prova import controlla_locale

FILE_BETA = Path(__file__).with_name("flusso_beta.json")


def variabili() -> tuple[str, str]:
    sezione = json.loads(FILE_BETA.read_text(encoding="utf-8"))["collaudo_beta"]
    return sezione["archivio_variabile"], sezione["archivio_variabile_dsn"]


def archivio_chiesto(ambiente: Mapping[str, str] | None = None) -> str | None:
    ambiente = os.environ if ambiente is None else ambiente
    return ambiente.get(variabili()[0]) or None


def config_archivio_collaudo(cfg: Config, ambiente: Mapping[str, str] | None = None) -> Config:
    ambiente = os.environ if ambiente is None else ambiente
    var_archivio, var_dsn = variabili()
    chiesto = ambiente.get(var_archivio)
    if not chiesto:
        return cfg
    if chiesto != BACKEND_POSTGRES:
        raise ValueError(f"{var_archivio}={chiesto!r}: il collaudo conosce solo '{BACKEND_POSTGRES}'")
    controlla_locale(cfg, ambiente.get(var_dsn) or "")  # vuota o non locale: errore, il collaudo non parte
    dati = copy.deepcopy(cfg._dati)
    dati["archivio"]["backend"] = BACKEND_POSTGRES
    dati["archivio"]["variabile_dsn"] = var_dsn  # il server di collaudo legge la DSN di prova, mai quella vera
    return Config(dati, f"{cfg.origine} [archivio postgres di collaudo]")


def righe_del_registro(app) -> list[str]:
    """Tutte le righe del registro dell'app, dall'archivio in uso (file o database)."""
    righe = app.state.registro.righe
    return [r for giorno in righe.giorni() for r in righe.righe(giorno)]
