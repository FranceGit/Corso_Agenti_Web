"""Permessi dei file con dati personali: tabella degli inviti, sessioni salvate, registro degli accessi (PROTEZIONI).

Su un sistema con permessi POSIX (Linux, macOS: os.name == "posix") questi file si creano leggibili solo dall'utente
che fa girare il server (permessi letti dalla config). Su un sistema SENZA permessi POSIX (Windows) os.chmod cambia
solo l'attributo «sola lettura»: il codice non puo' restringere chi legge il file. Non e' un ripiego muto: il server lo
dichiara all'avvio con una riga d'avviso nel log (`dichiara_all_avvio`) e il collaudo beta lo scrive nella riga
AVVISI:, con il consiglio di tenere la cartella dei dati in un percorso accessibile solo all'utente del server.
"""
from __future__ import annotations

import logging
import os
from pathlib import Path

from .config import Config
from .errori import ErroreConfigurazione

log = logging.getLogger(__name__)

SISTEMA_POSIX = "posix"
AVVISO = ("sistema senza permessi POSIX (os.name = '{sistema}'): i file con dati personali (inviti, sessioni, "
          "registro degli accessi) NON ricevono permessi ristretti dal codice. Tieni la cartella dei dati del server "
          "in un percorso accessibile solo all'utente che fa girare il server")


def sistema() -> str:
    """Nome del sistema come lo vede Python (le prove lo sostituiscono per simulare Windows)."""
    return os.name


def permessi_posix() -> bool:
    return sistema() == SISTEMA_POSIX


def avviso() -> str | None:
    """La riga d'avviso se il sistema non ha permessi POSIX; None dove i permessi funzionano."""
    return None if permessi_posix() else AVVISO.format(sistema=sistema())


def ottale(cfg: Config, *chiavi: str) -> int:
    """Permessi scritti in config come numero ottale in una stringa (es. "600")."""
    valore = cfg.prendi(*chiavi, tipo=str)
    try:
        return int(valore, 8)
    except ValueError as e:
        raise ErroreConfigurazione(f"{cfg.origine}: {'.'.join(chiavi)} deve essere un numero ottale (es. '600'), "
                                   f"trovato {valore!r}") from e


def applica(percorso: Path, permessi: int) -> None:
    """Restringe i permessi del file dove il sistema li ha; altrove non fa nulla (dichiarato da dichiara_all_avvio)."""
    if permessi_posix():
        os.chmod(percorso, permessi)


def dichiara_all_avvio(usi: list[str]) -> str | None:
    """Riga d'avviso nel log se il server scrive file con dati personali (`usi`, es. ["inviti", "registro"]) su un
    sistema senza permessi POSIX. Restituisce la riga scritta (None se non serve)."""
    testo = avviso()
    if testo is None or not usi:
        return None
    riga = f"{testo} (file in uso: {', '.join(usi)})"
    log.warning(riga)
    return riga
