"""Stato dello studente e suo archivio (un documento JSON per studente, scrittura atomica).

Il nome del documento e' l'impronta SHA-256 dell'email: l'email non compare nei nomi. ONLINE-NEON: il documento sta
in un contenitore (corso/deposito.py): un file nella cartella di sempre (archivio su file) o una riga del database
(archivio postgres), con lo stesso testo.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime
from pathlib import Path
from typing import Literal, Optional

from pydantic import Field, ValidationError

from .deposito import Contenitore, ContenitoreFile
from .errori import ErroreDati
from .modello import Base


# Esiti di una striscia per i punti della scheda (percorso.punti_striscia, decisione di France del 24/11/2026).
# Schema, non valori: i punti di ogni esito stanno in config.
ESITI_STRISCIA = ("l1_giusto_l2_giusto", "l1_errato_l2_giusto", "l1_giusto_l2_errato", "l1_errato_l2_errato",
                  "l2_non_posto")


class EsitoStriscia(Base):
    domanda: str
    concetto: str
    pulito: bool
    danno: int
    # esito dei due livelli (ESITI_STRISCIA). None = striscia salvata prima del 24/11/2026: il motore la ricostruisce
    # (percorso.punti_striscia.esito_storico_sconosciuto), gli stati salvati restano leggibili senza migrazione.
    esito: Optional[Literal["l1_giusto_l2_giusto", "l1_errato_l2_giusto", "l1_giusto_l2_errato",
                            "l1_errato_l2_errato", "l2_non_posto"]] = None


class RispostaData(Base):
    """Una risposta data nello spicchio (livello 1 o 2): serve a rivederla e al riepilogo, mai a ricalcolare la salute."""

    domanda: str
    livello: Literal[1, 2]
    ordine: list[str]  # id delle opzioni nell'ordine mostrato allo studente
    scelta: str  # id dell'opzione scelta
    corretta: bool


class StatoSpicchio(Base):
    pillola: str
    tentativo: int
    strisce: list[str]
    indice: int = 0
    esiti: list[EsitoStriscia] = Field(default_factory=list)
    stato: Literal["in_corso", "superato", "non_superato"] = "in_corso"
    risposte: list[RispostaData] = Field(default_factory=list)
    assunto: bool = False  # vero = superato con lo strumento di collaudo alpha "Assumi superato", non rispondendo
    # vero = tentativo fermato prima della fine perche' la soglia non era piu' raggiungibile
    # (percorso.interruzione_anticipata, regola di France del 25/11/2026); vale come non superato.
    # Default False: gli stati salvati prima restano leggibili senza migrazione.
    interrotto: bool = False


class Padronanza(Base):
    tentativi: int = 0
    puliti: int = 0
    fallimenti_consecutivi: int = 0


class DaRivedere(Base):
    domanda: str
    concetto: str
    pillola: str
    gradino: int
    scadenza: datetime


class DomandaInCorso(Base):
    contesto: Literal["spicchio", "ripasso"]
    pillola: str
    domanda: str
    livello: Literal[1, 2]
    ordine: list[str]  # id delle opzioni nell'ordine mostrato (posizione 1 = primo)
    errore_precedente: bool = False  # vero se il livello 1 era sbagliato (solo con l2_dopo_l1_errata)
    danno: int = 0


class Debriefing(Base):
    motivo: Literal["convalescenza", "ripasso"]
    elementi: list[str]  # id delle domande da rivedere
    indice: int = 0
    recuperato: int = 0
    # domanda alternativa presentata per ogni voce (id d'origine -> id presentato): due voci dello stesso concetto
    # non ricevono la stessa alternativa. Default vuoto: gli stati salvati prima restano leggibili.
    alternative: dict[str, str] = Field(default_factory=dict)


class Record(Base):
    quota_passaggi_puliti: float
    salute_finale: int
    giro: int
    data: datetime


class StatoStudente(Base):
    versione: Literal[1] = 1
    email: str
    seme: str
    creato: datetime
    giro: int = 1
    salute: int
    convalescenza: bool = False
    contatore_presentazioni: int = 0
    spicchi: dict[str, StatoSpicchio] = Field(default_factory=dict)
    padronanza: dict[str, Padronanza] = Field(default_factory=dict)
    da_rivedere: list[DaRivedere] = Field(default_factory=list)
    in_corso: Optional[DomandaInCorso] = None
    debriefing: Optional[Debriefing] = None
    record: Optional[Record] = None
    percorsi_completati: int = 0
    # storico delle pillole (sblocco per prerequisiti, V4-REGOLE): superate o aperte in qualsiasi giro, conservate da
    # «ricomincia». Default vuoti: gli stati salvati prima restano leggibili senza migrazione (il motore ricava il
    # resto da spicchi e percorsi_completati).
    storico_superati: list[str] = Field(default_factory=list)
    storico_aperti: list[str] = Field(default_factory=list)
    # PILOTA: domande delle pillole bonus con almeno una risposta pulita (punti bonus, mai sottratti) ed esercizi
    # guidati (id -> passi superati). Default vuoti: gli stati salvati prima restano leggibili.
    bonus_domande_pulite: list[str] = Field(default_factory=list)
    guidati: dict[str, list[str]] = Field(default_factory=dict)


def nome_documento(email: str) -> str:
    """Nome del documento di uno studente: impronta SHA-256 dell'email normalizzata, mai l'email."""
    return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest() + ".json"


class Archivio:
    def __init__(self, cartella: Path, contenitore: Contenitore | None = None):
        """`contenitore` None = file nella cartella (come sempre); altrimenti quello dell'archivio scelto in config."""
        self.cartella = cartella
        contenitore = contenitore or ContenitoreFile(cartella)
        if isinstance(contenitore, ContenitoreFile):
            self.cartella.mkdir(parents=True, exist_ok=True)  # come sempre: la cartella c'e' dal primo avvio
        self.contenitore = contenitore

    def _file(self, email: str) -> Path:
        """Percorso del file di uno studente (solo archivio su file: prove e strumenti che guardano il disco)."""
        return self.contenitore.percorso(nome_documento(email))

    def esiste(self, email: str) -> bool:
        return self.contenitore.esiste(nome_documento(email))

    def carica(self, email: str) -> StatoStudente:
        nome = nome_documento(email)
        testo = self.contenitore.leggi(nome)
        if testo is None:
            raise ErroreDati(f"nessuno stato salvato per questo studente ({nome})")
        try:
            return StatoStudente.model_validate(json.loads(testo))
        except (json.JSONDecodeError, ValidationError) as e:
            raise ErroreDati(f"stato dello studente illeggibile ({nome}): {e}") from e

    def salva(self, stato: StatoStudente) -> None:
        self.contenitore.scrivi(nome_documento(stato.email), stato.model_dump_json(indent=1))
