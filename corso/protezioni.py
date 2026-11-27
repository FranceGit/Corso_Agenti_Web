"""Protezioni del corso per la beta: profilo di esercizio e controllo d'avvio (PROTEZIONI P0).

Il profilo (`protezioni.profilo`) e' un solo interruttore leggibile: "alpha" = il server di oggi (collaudo di
France, nessun vincolo), "beta" = il server NON parte se una delle protezioni obbligatorie non e' accesa.
Ogni protezione ha comunque il suo interruttore esplicito in config: il profilo serve solo a questo controllo.

La config del profilo beta non e' una seconda copia di config/piattaforma.json: e' un file di sole differenze
(`protezioni.file_profili`), applicato sopra la config base da `config_di_profilo`. Una chiave del file di
differenze che non esiste nella config base e' un errore che la nomina.
"""
from __future__ import annotations

import copy
import logging
import os
from typing import Mapping

from .config import RADICE_PROGETTO, Config, leggi_json
from .errori import ErroreConfigurazione

log = logging.getLogger(__name__)

PROFILO_ALPHA = "alpha"
PROFILO_BETA = "beta"
PROFILI = (PROFILO_ALPHA, PROFILO_BETA)
MODALITA_INVITI = "inviti"
PREFISSO_DOCUMENTAZIONE = "_why"  # chiavi di documentazione: ammesse nei file di differenze, mai applicate
# Interruttori che il controllo d'avvio pretende accesi in beta ma il cui effetto arriva con un lotto successivo.
# Finche' restano in questo elenco il server lo scrive nel log a ogni avvio: mai un interruttore acceso che non fa nulla in silenzio.
# Chi realizza il lotto toglie la sua voce. Oggi vuoto: realizzati P3 registro (corso/registro.py), P4 filigrana visibile
# (corso/filigrana_visibile.py), P5 filigrana invisibile (corso/filigrana.py).
NON_ANCORA_REALIZZATE: tuple[tuple[str, ...], ...] = ()


def variabile_segreto_filigrana(cfg: Config) -> str:
    """Nome della variabile d'ambiente con il segreto della filigrana invisibile (protezioni.filigrana_invisibile)."""
    return cfg.prendi("protezioni", "filigrana_invisibile", "variabile_segreto", tipo=str)


CHIAVI_MODO_DISPOSITIVO = ("protezioni", "dispositivo", "modo")
MODO_DISPOSITIVO_SPENTO = "spento"


def modo_dispositivo_del_profilo(cfg: Config) -> str:
    """DISPOSITIVO-SEGNALAZIONI: il modo del legame al dispositivo scritto nel file del profilo beta
    (protezioni.file_profili.beta, oggi 'blocco'). Il controllo d'avvio pretende QUEL valore: un file di aggiunte
    (--sopra) non lo puo' cambiare. Nel file deve esserci, e non puo' essere 'spento'."""
    percorso = RADICE_PROGETTO / cfg.prendi("protezioni", "file_profili", PROFILO_BETA, tipo=str)
    nodo = leggi_json(percorso)
    for chiave in CHIAVI_MODO_DISPOSITIVO:
        if not isinstance(nodo, dict) or chiave not in nodo:
            raise ErroreConfigurazione(f"{percorso}: manca la chiave '{'.'.join(CHIAVI_MODO_DISPOSITIVO)}' (modo del "
                                       "legame al dispositivo della beta): il server non parte")
        nodo = nodo[chiave]
    if not isinstance(nodo, str) or nodo == MODO_DISPOSITIVO_SPENTO:
        raise ErroreConfigurazione(f"{percorso}: '{'.'.join(CHIAVI_MODO_DISPOSITIVO)}' non puo' valere {nodo!r} nel "
                                   f"profilo beta (ammessi i modi diversi da '{MODO_DISPOSITIVO_SPENTO}'): il server non parte")
    return nodo


def profilo(cfg: Config) -> str:
    nome = cfg.prendi("protezioni", "profilo", tipo=str)
    if nome not in PROFILI:
        raise ErroreConfigurazione(f"{cfg.origine}: protezioni.profilo '{nome}' non previsto {PROFILI}")
    return nome


def _compatibile(base, nuovo) -> bool:
    """Stesso tipo della config base; null si puo' sostituire con un valore e un valore con null (chiavi
    «facoltative» dichiarate, es. account.sessioni_per_utente); dove la base e' decimale va bene un intero."""
    if base is None or nuovo is None:
        return True
    if isinstance(base, bool) or isinstance(nuovo, bool):
        return isinstance(base, bool) and isinstance(nuovo, bool)
    if isinstance(base, float):
        return isinstance(nuovo, (int, float))
    return type(base) is type(nuovo)


def _applica(base: dict, differenze: dict, percorso: str, origine: str) -> None:
    for chiave, valore in differenze.items():
        if chiave.startswith(PREFISSO_DOCUMENTAZIONE):
            continue
        dove = f"{percorso}.{chiave}" if percorso else chiave
        if chiave not in base:
            raise ErroreConfigurazione(f"{origine}: la chiave '{dove}' non esiste nella config base")
        if not _compatibile(base[chiave], valore):
            raise ErroreConfigurazione(
                f"{origine}: la chiave '{dove}' deve essere di tipo {type(base[chiave]).__name__}, "
                f"trovato {type(valore).__name__}")
        if isinstance(valore, dict) and isinstance(base[chiave], dict):
            _applica(base[chiave], valore, dove, origine)
        else:
            base[chiave] = copy.deepcopy(valore)


def config_di_profilo(cfg: Config, nome: str) -> Config:
    """La config `cfg` con sopra le differenze del profilo `nome` (file dichiarato in protezioni.file_profili)."""
    file_profili = cfg.prendi("protezioni", "file_profili", tipo=dict)
    if nome not in PROFILI or nome not in file_profili:
        raise ErroreConfigurazione(
            f"{cfg.origine}: profilo '{nome}' non previsto (protezioni.file_profili: "
            f"{[k for k in file_profili if not k.startswith(PREFISSO_DOCUMENTAZIONE)]})")
    percorso = RADICE_PROGETTO / file_profili[nome]
    differenze = leggi_json(percorso)
    if not isinstance(differenze, dict):
        raise ErroreConfigurazione(f"{percorso}: la radice deve essere un oggetto JSON")
    dati = copy.deepcopy(cfg._dati)
    _applica(dati, differenze, "", str(percorso))
    nuova = Config(dati, f"{cfg.origine} [profilo {nome}]")
    if profilo(nuova) != nome:
        raise ErroreConfigurazione(f"{percorso}: protezioni.profilo deve valere '{nome}'")
    return nuova


def config_con_aggiunte(cfg: Config, percorso_rel: str) -> Config:
    """ONLINE-NEON: la config `cfg` con sopra un file di aggiunte (stesse regole del file di un profilo: ogni chiave
    deve esistere nella config base, stesso tipo). Serve al server su Render (config/online_render.json: archivio
    postgres, indirizzo e porta del servizio, proxy di Render). Il controllo d'avvio (verifica_avvio) gira DOPO, sulla
    config finale: un file di aggiunte non puo' spegnere una protezione della beta."""
    percorso = RADICE_PROGETTO / percorso_rel
    differenze = leggi_json(percorso)
    if not isinstance(differenze, dict):
        raise ErroreConfigurazione(f"{percorso}: la radice deve essere un oggetto JSON")
    dati = copy.deepcopy(cfg._dati)
    _applica(dati, differenze, "", str(percorso))
    return Config(dati, f"{cfg.origine} + {percorso_rel}")


def _pretendi(cfg: Config, chiavi: tuple[str, ...], atteso) -> None:
    valore = cfg.prendi(*chiavi)  # la chiave deve esistere; il tipo sbagliato rientra in «deve valere»
    if valore != atteso or isinstance(valore, bool) != isinstance(atteso, bool):
        raise ErroreConfigurazione(
            f"{cfg.origine}: con protezioni.profilo = '{PROFILO_BETA}' la chiave '{'.'.join(chiavi)}' deve valere "
            f"{atteso!r}, trovato {valore!r}: il server non parte")


def verifica_avvio(cfg: Config, ambiente: Mapping[str, str] | None = None) -> str:
    """Controllo d'avvio. Restituisce il profilo. In beta solleva ErroreConfigurazione, nominando la chiave, se una
    protezione obbligatoria non e' accesa (PROGETTO_PROTEZIONI §2.0)."""
    nome = profilo(cfg)
    if nome != PROFILO_BETA:
        return nome
    ambiente = os.environ if ambiente is None else ambiente
    _pretendi(cfg, ("alpha", "modalita_alpha"), False)
    _pretendi(cfg, ("account", "modalita"), MODALITA_INVITI)
    _pretendi(cfg, ("protezioni", "limiti", "attivi"), True)
    _pretendi(cfg, ("protezioni", "consegna", "attiva"), True)
    _pretendi(cfg, ("protezioni", "registro", "attivo"), True)
    _pretendi(cfg, ("protezioni", "filigrana_visibile", "attiva"), True)
    _pretendi(cfg, ("account", "cookie_secure"), True)
    _pretendi(cfg, ("account", "sessioni_per_utente"), 1)
    _pretendi(cfg, ("protezioni", "filigrana_invisibile", "attiva"), True)  # PROTEZIONI P5
    _pretendi(cfg, ("protezioni", "dispositivo", "modo"), modo_dispositivo_del_profilo(cfg))  # DISPOSITIVO-SEGNALAZIONI
    _pretendi(cfg, ("protezioni", "file_senza_commenti", "attivo"), True)  # NASCONDI-PROTEZIONI
    variabile = variabile_segreto_filigrana(cfg)
    minimo = cfg.prendi("protezioni", "filigrana_invisibile", "byte_minimi_segreto", tipo=int)
    segreto = ambiente.get(variabile)
    if not segreto:
        raise ErroreConfigurazione(
            f"manca la variabile d'ambiente {variabile} (serve a "
            "protezioni.filigrana_invisibile.attiva = true): il server non parte")
    if len(segreto.encode("utf-8")) < minimo:
        raise ErroreConfigurazione(
            f"la variabile d'ambiente {variabile} e' piu' corta di "
            f"protezioni.filigrana_invisibile.byte_minimi_segreto = {minimo} byte: il server non parte")
    for chiavi in NON_ANCORA_REALIZZATE:
        if cfg.prendi(*chiavi, tipo=bool):
            log.warning("protezione %s accesa in config ma NON ancora realizzata in questo codice (lotto successivo)",
                        ".".join(chiavi[:-1]))
    return nome
