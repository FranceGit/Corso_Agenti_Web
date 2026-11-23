"""Aiuti comuni alle prove delle protezioni: config del profilo beta costruita come la costruisce server.py
(config vera + config/profilo_beta.json), con modifiche puntuali {"sezione.chiave": valore}."""
from __future__ import annotations

import copy

from corso.config import Config
from corso.protezioni import PROFILO_BETA, config_di_profilo


def metti(dati: dict, percorso: str, valore) -> None:
    nodo = dati
    parti = percorso.split(".")
    for p in parti[:-1]:
        nodo = nodo[p]
    nodo[parti[-1]] = valore


def config_beta(dati_config: dict, **modifiche) -> Config:
    """Config beta vera, poi le modifiche (chiavi con il punto: passarle come **{"a.b": v})."""
    beta = config_di_profilo(Config(copy.deepcopy(dati_config), "config di prova"), PROFILO_BETA)
    dati = copy.deepcopy(beta._dati)
    for percorso, valore in modifiche.items():
        metti(dati, percorso, valore)
    return Config(dati, "config di prova [beta]")
