"""Consegna registrata delle pillole con quota (PROTEZIONI P2, PROGETTO_PROTEZIONI §2.1.3; fughe F5, F6, F7).

Con `protezioni.consegna.attiva`:
  - ogni pillola servita a uno studente si registra (id e istante della PRIMA consegna); una pillola gia' consegnata
    si rilegge sempre, una pillola NUOVA si serve solo se quelle nuove delle ultime `finestra_ore` sono meno di
    `pillole_nuove` (altrimenti 429 `ritmo_schede`, prima `quota_pillole`, con l'istante in cui si libera un posto). La quota e' UNA per
    persona e somma i due livelli;
  - un'animazione si serve solo se appartiene alla lezione di una pillola gia' consegnata a quello studente (per
    l'Officina anche a cancello aperto); altrimenti 404, come un file inesistente (non si conferma che c'e');
  - scheda, azioni e verifica di un esercizio (e un esercizio guidato) si servono solo a chi ha gia' ricevuto
    almeno una pillola dell'unita' dell'esercizio (409 `esercizio_non_ancora`).
Con l'interruttore spento nulla di tutto questo scatta e nulla si scrive: il comportamento e' quello di sempre.

Le consegne NON stanno nello stato dello studente ma in un file proprio per persona
(<cartella di stato>/<cartella>/<impronta dell'email>.json): cosi' «ricomincia il percorso» non azzera la quota,
la quota e' unica per i due livelli (che hanno stati separati) e una richiesta di studio contemporanea non puo'
sovrascrivere il registro. Il nome del file e' l'impronta dell'email, mai l'email.
"""
from __future__ import annotations

import hashlib
import json
import math
import threading
from datetime import datetime, timedelta
from pathlib import Path
from typing import Callable

from pydantic import Field, ValidationError

from .catalogo import Catalogo
from .config import Config
from .deposito import SPAZIO_CONSEGNE, Contenitore, ContenitoreFile
from .errori import ErroreConfigurazione, ErroreDati, ErroreFlusso, ErroreNonTrovato
from .limiti import ErroreLimite, intero_positivo
from .modello import Base

LIVELLO_1 = "livello1"
LIVELLO_OFFICINA = "officina"
ERRORE_QUOTA = "ritmo_schede"  # NASCONDI-PROTEZIONI: nome neutro (prima "quota_pillole"), anche chiave del testo
ERRORE_ESERCIZIO = "esercizio_non_ancora"
TESTO_QUANDO = "ritmo_schede_quando"
TESTI = (ERRORE_QUOTA, TESTO_QUANDO, "esercizio_non_ancora")
PREFISSO_DOCUMENTAZIONE = "_why"


class PillolaConsegnata(Base):
    livello: str
    pillola: str
    prima: datetime  # istante della prima consegna: e' quello che conta per la quota


class ConsegneStudente(Base):
    versione: int = 1
    consegne: list[PillolaConsegnata] = Field(default_factory=list)


class ArchivioConsegne:
    def __init__(self, cartella: Path, contenitore: Contenitore | None = None):
        """`contenitore` None = file nella cartella (come sempre); altrimenti quello dell'archivio di config."""
        self.cartella = cartella
        self.contenitore = contenitore or ContenitoreFile(cartella)

    @staticmethod
    def cartella_di(cartella_stato: Path, cfg: Config) -> Path:
        return cartella_stato / cfg.prendi("protezioni", "consegna", "cartella", tipo=str)

    @staticmethod
    def file_di(cartella_stato: Path, cfg: Config, email: str) -> Path:
        impronta = hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()
        return ArchivioConsegne.cartella_di(cartella_stato, cfg) / f"{impronta}.json"

    @staticmethod
    def nome(email: str) -> str:
        return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest() + ".json"

    def carica(self, email: str) -> ConsegneStudente:
        nome = self.nome(email)
        testo = self.contenitore.leggi(nome)
        if testo is None:
            return ConsegneStudente()  # nessuna consegna ancora: e' lo stato vero di chi non ha aperto nulla
        try:
            return ConsegneStudente.model_validate(json.loads(testo))
        except (json.JSONDecodeError, ValidationError) as e:
            raise ErroreDati(f"registro delle consegne illeggibile ({nome}): {e}") from e

    def salva(self, email: str, dati: ConsegneStudente) -> None:
        self.contenitore.scrivi(self.nome(email), dati.model_dump_json(indent=1))


class Consegna:
    def __init__(self, cfg: Config, orologio: Callable[[], datetime], cartella_stato: Path, interfaccia: dict,
                 deposito=None):
        self.cfg = cfg
        self.attiva = cfg.prendi("protezioni", "consegna", "attiva", tipo=bool)
        self.adesso = orologio
        self.massimo = intero_positivo(cfg, "protezioni", "consegna", "pillole_nuove")
        self.ore = intero_positivo(cfg, "protezioni", "consegna", "finestra_ore")
        self.finestra = timedelta(hours=self.ore)
        cartella = ArchivioConsegne.cartella_di(cartella_stato, cfg)
        # ONLINE-NEON: deposito None = file nella cartella di sempre; altrimenti l'archivio di config (corso/deposito.py)
        self.archivio = ArchivioConsegne(cartella, None if deposito is None else deposito.contenitore(SPAZIO_CONSEGNE, cartella))
        mancanti = [k for k in TESTI if k not in interfaccia]
        if mancanti:
            raise ErroreConfigurazione(f"config/interfaccia.json: mancano i testi {mancanti} (servono a protezioni.consegna)")
        self.testi = {k: interfaccia[k] for k in TESTI}
        self.lingua_predefinita = cfg.prendi("lingue", "predefinita", tipo=str)
        self._blocco = threading.Lock()
        # componente dell'animazione -> pillole (livello, id) la cui lezione lo usa
        self._componenti: dict[str, set[tuple[str, str]]] = {}
        # (livello, numero dell'esercizio) -> pillole dell'unita'; esercizio guidato dell'Officina -> la sua pillola
        self._esercizi: dict[tuple[str, int], tuple[str, frozenset[str]]] = {}
        # chi vuole sapere delle consegne (es. il registro degli accessi, lotto P3): funzioni (evento, dati)
        self.ascoltatori: list[Callable[[str, dict], None]] = []

    # ------------------------------------------------------------ collegamenti (all'avvio)

    def collega_catalogo(self, livello: str, catalogo: Catalogo) -> None:
        for pid, lezione in list(catalogo.lezioni.items()) + list(catalogo.laboratori.items()):
            self._componenti.setdefault(lezione.componente, set()).add((livello, pid))

    def collega_esercizi(self, livello: str, catalogo: Catalogo, unita_per_esercizio: dict[int, str],
                         numeri_attivi: list[int], origine: str) -> None:
        """Ogni esercizio attivo deve avere la sua unita' (chiave `origine` di config): altrimenti il server si ferma."""
        moduli = {m.id: frozenset(p.id for p in m.pillole) for m in catalogo.corso.moduli}
        for numero in numeri_attivi:
            if numero not in unita_per_esercizio:
                raise ErroreConfigurazione(f"{self.cfg.origine}: {origine}: l'esercizio {numero} e' attivo ma non ha "
                                           "la sua unita' (serve a protezioni.consegna)")
            unita = unita_per_esercizio[numero]
            if unita not in moduli or not moduli[unita]:
                raise ErroreConfigurazione(f"{self.cfg.origine}: {origine}: l'unita' '{unita}' dell'esercizio {numero} "
                                           "non esiste nel corso o non ha pillole")
            self._esercizi[(livello, numero)] = (unita, moduli[unita])

    # ------------------------------------------------------------ pillole

    def _testo(self, chiave: str, lingua: str | None, **valori) -> str:
        testo = self.testi[chiave][lingua or self.lingua_predefinita]
        for nome, valore in valori.items():
            testo = testo.replace("{" + nome + "}", str(valore))
        return testo

    def consegnate(self, email: str) -> set[tuple[str, str]]:
        return {(c.livello, c.pillola) for c in self.archivio.carica(email).consegne}

    def registra_pillola(self, livello: str, email: str, pid: str, lingua: str | None = None) -> bool:
        """Da chiamare quando una pillola (aperta) sta per essere servita. True = prima consegna, registrata.
        Solleva ErroreLimite 429 `ritmo_schede` (ERRORE_QUOTA) se e' nuova e la quota delle ultime ore e' piena."""
        if not self.attiva:
            return False
        with self._blocco:
            dati = self.archivio.carica(email)
            if any(c.livello == livello and c.pillola == pid for c in dati.consegne):
                return False  # gia' consegnata: rileggere non costa quota
            adesso = self.adesso()
            recenti = sorted(c.prima for c in dati.consegne if c.prima + self.finestra > adesso)
            if len(recenti) >= self.massimo:
                libera = recenti[len(recenti) - self.massimo] + self.finestra
                secondi = max(1, math.ceil((libera - adesso).total_seconds()))
                for ascolta in self.ascoltatori:
                    ascolta("quota_superata", {"email": email, "livello": livello, "pillola": pid})
                raise ErroreLimite(ERRORE_QUOTA, self._testo(ERRORE_QUOTA, lingua, massimo=self.massimo, ore=self.ore),
                                   secondi, {"massimo": self.massimo, "ore": self.ore, "libera_alle": libera.isoformat()})
            dati.consegne.append(PillolaConsegnata(livello=livello, pillola=pid, prima=adesso))
            self.archivio.salva(email, dati)
        for ascolta in self.ascoltatori:
            ascolta("pillola_consegnata", {"email": email, "livello": livello, "pillola": pid})
        return True

    # ------------------------------------------------------------ animazioni

    def autorizza_animazione(self, email: str, componente: str, officina_aperta: Callable[[], bool]) -> None:
        """404 (come un file inesistente) se il componente non e' di una pillola gia' consegnata a questo studente."""
        if not self.attiva:
            return
        sue = self.consegnate(email) & self._componenti.get(componente, set())
        if any(livello != LIVELLO_OFFICINA for livello, _ in sue) or (sue and officina_aperta()):
            return
        raise ErroreNonTrovato(f"animazione '{componente}' inesistente")

    # ------------------------------------------------------------ esercizi

    def autorizza_esercizio(self, livello: str, email: str, numero: int, lingua: str | None = None) -> None:
        if not self.attiva or (livello, numero) not in self._esercizi:
            return  # un numero che il livello non ha riceve il suo errore dalla rotta degli esercizi
        unita, pillole = self._esercizi[(livello, numero)]
        if not any(l == livello and p in pillole for l, p in self.consegnate(email)):
            raise ErroreFlusso(ERRORE_ESERCIZIO, self._testo("esercizio_non_ancora", lingua, unita=unita))

    def autorizza_guidato(self, livello: str, email: str, pillola: str, lingua: str | None = None) -> None:
        """Esercizio guidato di una pillola: solo dopo aver ricevuto quella pillola."""
        if self.attiva and (livello, pillola) not in self.consegnate(email):
            raise ErroreFlusso(ERRORE_ESERCIZIO, self._testo("esercizio_non_ancora", lingua, unita=pillola))


def unita_per_esercizio_da_config(cfg: Config, *chiavi: str, inverti: bool) -> dict[int, str]:
    """Mappa numero dell'esercizio -> unita', da una chiave di config.

    inverti=False: {"1": "M1", ...} (protezioni.consegna.esercizi_livello1); inverti=True: {"O1": 7, "O0": null, ...}
    (officina.esercizi_per_unita: le unita' senza esercizio, valore null, si saltano)."""
    grezza = {k: v for k, v in cfg.prendi(*chiavi, tipo=dict).items() if not k.startswith(PREFISSO_DOCUMENTAZIONE)}
    dove = ".".join(chiavi)
    mappa: dict[int, str] = {}
    for k, v in grezza.items():
        numero, unita = (v, k) if inverti else (k, v)
        if inverti and numero is None:
            continue
        try:
            if isinstance(numero, bool):
                raise ValueError
            numero = int(numero)
        except (TypeError, ValueError) as e:
            raise ErroreConfigurazione(f"{cfg.origine}: {dove}: '{numero}' non e' un numero di esercizio") from e
        if not isinstance(unita, str) or numero in mappa:
            raise ErroreConfigurazione(f"{cfg.origine}: {dove}: voce non valida o esercizio ripetuto ({k!r}: {v!r})")
        mappa[numero] = unita
    return mappa
