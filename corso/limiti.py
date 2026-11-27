"""Limiti di velocita' delle richieste (PROTEZIONI P2, PROGETTO_PROTEZIONI §2.1.4; fuga F4).

Contatori a finestra scorrevole in memoria, tutti da config `protezioni.limiti` (massimo e finestra_secondi):
  - accesso_per_ip: tentativi di accesso (riusciti o no) per indirizzo;
  - accesso_falliti_per_email: accessi falliti per email; raggiunto il massimo quell'email aspetta la finestra;
  - richieste_per_utente: richieste alle rotte contate (prefissi_contati) per persona entrata;
  - richieste_per_ip: le stesse, per indirizzo (piu' persone possono stare dietro lo stesso indirizzo).
Superato un limite: ErroreLimite -> 429 con Retry-After. Una richiesta rifiutata non si conta: passata la finestra
si rientra da soli.

Indirizzo di chi chiama: quello della connessione. Solo se la connessione arriva da un indirizzo elencato in
`proxy_fidati` si legge l'intestazione `intestazione_proxy` (X-Forwarded-For) e si prende, da destra, il primo
indirizzo che non e' un proxy fidato; da qualunque altro indirizzo l'intestazione e' ignorata (si falsifica).
Una voce di `proxy_fidati` puo' essere un indirizzo, una rete («10.0.0.0/8», ONLINE-NEON: i proxy di Render non hanno
indirizzi fissi) o un nome esatto della connessione (il client delle prove); una voce con «/» che non e' una rete
valida ferma l'avvio.

Limiti dichiarati: i contatori stanno in memoria (un solo processo del server; al riavvio ripartono da zero);
le connessioni senza indirizzo (non capita con uvicorn) contano tutte insieme sotto SENZA_INDIRIZZO.
"""
from __future__ import annotations

import ipaddress
import math
import threading
from collections import deque
from datetime import datetime, timedelta
from typing import Callable, Mapping

from .config import Config
from .errori import ErroreConfigurazione, ErrorePiattaforma

SENZA_INDIRIZZO = "(senza indirizzo)"
ERRORE_TROPPE_RICHIESTE = "servizio_occupato"  # NASCONDI-PROTEZIONI: nome neutro (prima "troppe_richieste"), anche chiave del testo
FINESTRE = ("accesso_per_ip", "accesso_falliti_per_email", "richieste_per_utente", "richieste_per_ip")


class ErroreLimite(ErrorePiattaforma):
    """Limite superato: 429. `secondi` = attesa (Retry-After); `dati` = campi in piu' del corpo della risposta."""

    def __init__(self, codice: str, messaggio: str, secondi: int, dati: dict | None = None):
        self.codice = codice
        self.secondi = max(1, secondi)
        self.dati = dati or {}
        super().__init__(messaggio)


def intero_positivo(cfg: Config, *chiavi: str) -> int:
    v = cfg.prendi(*chiavi)
    if isinstance(v, bool) or not isinstance(v, int) or v < 1:
        raise ErroreConfigurazione(f"{cfg.origine}: la chiave '{'.'.join(chiavi)}' deve essere un intero >= 1, trovato {v!r}")
    return v


class Finestra:
    """Al piu' `massimo` eventi per chiave negli ultimi `secondi`."""

    def __init__(self, nome: str, massimo: int, secondi: int):
        self.nome = nome
        self.massimo = massimo
        self.durata = timedelta(seconds=secondi)
        self._eventi: dict[str, deque[datetime]] = {}

    def _vivi(self, chiave: str, adesso: datetime) -> deque[datetime]:
        coda = self._eventi.get(chiave)
        if coda is None:
            return deque()
        while coda and coda[0] + self.durata <= adesso:
            coda.popleft()
        if not coda:
            del self._eventi[chiave]
        return coda

    def attesa(self, chiave: str, adesso: datetime) -> int:
        """0 se c'e' posto; altrimenti i secondi (arrotondati in su) dopo i quali si libera un posto."""
        coda = self._vivi(chiave, adesso)
        if len(coda) < self.massimo:
            return 0
        return max(1, math.ceil((coda[len(coda) - self.massimo] + self.durata - adesso).total_seconds()))

    def segna(self, chiave: str, adesso: datetime) -> None:
        self._eventi.setdefault(chiave, deque()).append(adesso)

    def pulisci(self, adesso: datetime) -> None:
        for chiave in list(self._eventi):
            self._vivi(chiave, adesso)

    def chiavi(self) -> int:
        return len(self._eventi)


def proxy_fidati_da_config(cfg: Config) -> tuple[set[str], list]:
    """(nomi esatti, reti) da protezioni.limiti.proxy_fidati. Una voce con «/» deve essere una rete valida; un indirizzo
    IP diventa la rete di un solo indirizzo; il resto vale come nome esatto della connessione."""
    nomi: set[str] = set()
    reti: list = []
    for voce in cfg.prendi("protezioni", "limiti", "proxy_fidati", tipo=list):
        if not isinstance(voce, str) or not voce.strip():
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.limiti.proxy_fidati: voce non valida {voce!r}")
        try:
            reti.append(ipaddress.ip_network(voce, strict=False))
        except ValueError as e:
            if "/" in voce:
                raise ErroreConfigurazione(f"{cfg.origine}: protezioni.limiti.proxy_fidati: '{voce}' non e' una rete "
                                           f"valida ({e})") from e
            nomi.add(voce)
    return nomi, reti


class Limiti:
    def __init__(self, cfg: Config, orologio: Callable[[], datetime]):
        self.attivi = cfg.prendi("protezioni", "limiti", "attivi", tipo=bool)
        self.adesso = orologio
        self.finestre = {nome: Finestra(nome, intero_positivo(cfg, "protezioni", "limiti", nome, "massimo"),
                                        intero_positivo(cfg, "protezioni", "limiti", nome, "finestra_secondi"))
                         for nome in FINESTRE}
        self.prefissi = tuple(cfg.prendi("protezioni", "limiti", "prefissi_contati", tipo=list))
        if not self.prefissi or not all(isinstance(p, str) and p.startswith("/") for p in self.prefissi):
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.limiti.prefissi_contati deve elencare almeno un "
                                       "prefisso di rotta che comincia con '/'")
        self.proxy_fidati, self.reti_fidate = proxy_fidati_da_config(cfg)
        self.intestazione_proxy = cfg.prendi("protezioni", "limiti", "intestazione_proxy", tipo=str)
        self.pulizia_ogni = intero_positivo(cfg, "protezioni", "limiti", "pulizia_ogni_richieste")
        self._dall_ultima_pulizia = 0
        self._blocco = threading.Lock()
        # chi vuole sapere dei superamenti (es. il registro degli accessi, lotto P3): funzioni (evento, dati)
        self.ascoltatori: list[Callable[[str, dict], None]] = []

    # ------------------------------------------------------------ indirizzo

    def indirizzo(self, connessione: str | None, intestazioni: Mapping[str, str]) -> str:
        if not connessione:
            return SENZA_INDIRIZZO
        if not self.fidato(connessione):
            return connessione  # X-Forwarded-For da un indirizzo non fidato: ignorato
        inoltrati = [x.strip() for x in (intestazioni.get(self.intestazione_proxy) or "").split(",") if x.strip()]
        for candidato in reversed(inoltrati):
            if not self.fidato(candidato):
                return candidato
        return connessione  # il proxy fidato non dice per chi inoltra: conta lui

    def fidato(self, indirizzo: str) -> bool:
        """Vero se `indirizzo` e' un proxy fidato: nome esatto elencato o indirizzo IP dentro una rete elencata."""
        if indirizzo in self.proxy_fidati:
            return True
        try:
            ip = ipaddress.ip_address(indirizzo)
        except ValueError:
            return False
        return any(ip.version == rete.version and ip in rete for rete in self.reti_fidate)

    # ------------------------------------------------------------ controlli

    def _rifiuta(self, finestra: Finestra, chiave: str, secondi: int) -> None:
        for ascolta in self.ascoltatori:
            ascolta("limite_superato", {"limite": finestra.nome, "chiave": chiave, "secondi": secondi})
        raise ErroreLimite(ERRORE_TROPPE_RICHIESTE, f"limite {finestra.nome} superato: riprova fra {secondi} secondi", secondi)

    def _ammetti(self, coppie: list[tuple[Finestra, str]], adesso: datetime) -> None:
        """Tutte o nessuna: se una finestra e' piena la richiesta e' rifiutata e non si conta in nessuna."""
        for finestra, chiave in coppie:
            secondi = finestra.attesa(chiave, adesso)
            if secondi:
                self._rifiuta(finestra, chiave, secondi)
        for finestra, chiave in coppie:
            finestra.segna(chiave, adesso)

    def _forse_pulisci(self, adesso: datetime) -> None:
        self._dall_ultima_pulizia += 1
        if self._dall_ultima_pulizia >= self.pulizia_ogni:
            self._dall_ultima_pulizia = 0
            for finestra in self.finestre.values():
                finestra.pulisci(adesso)

    def contata(self, percorso: str) -> bool:
        return percorso.startswith(self.prefissi)

    def richiesta(self, percorso: str, ip: str, utente: str | None) -> None:
        """Da chiamare per ogni richiesta HTTP, prima di servirla."""
        if not self.attivi or not self.contata(percorso):
            return
        with self._blocco:
            adesso = self.adesso()
            self._forse_pulisci(adesso)
            coppie = [(self.finestre["richieste_per_ip"], ip)]
            if utente is not None:
                coppie.append((self.finestre["richieste_per_utente"], utente))
            self._ammetti(coppie, adesso)

    def prima_dell_accesso(self, ip: str, email: str) -> None:
        """Da chiamare prima di verificare le credenziali: conta il tentativo per indirizzo e ferma l'email che ha
        gia' sbagliato troppo (anche se questa volta il codice fosse giusto: chi prova codici non deve saperlo)."""
        if not self.attivi:
            return
        with self._blocco:
            adesso = self.adesso()
            falliti = self.finestre["accesso_falliti_per_email"]
            chiave = email.strip().lower()
            secondi = falliti.attesa(chiave, adesso)
            if secondi:
                self._rifiuta(falliti, chiave, secondi)
            self._ammetti([(self.finestre["accesso_per_ip"], ip)], adesso)

    def accesso_fallito(self, email: str) -> None:
        if not self.attivi:
            return
        with self._blocco:
            self.finestre["accesso_falliti_per_email"].segna(email.strip().lower(), self.adesso())
