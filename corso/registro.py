"""Registro degli accessi (PROTEZIONI P3, PROGETTO_PROTEZIONI §2.2.3; fuga F12).

Con `protezioni.registro.attivo` il server scrive una riga JSON per evento (sola aggiunta) nel file del giorno
`<cartella>/AAAA-MM-GG.jsonl` (giorno UTC). La cartella (`protezioni.registro.cartella`) sta ACCANTO alla cartella
di stato degli studenti, fuori dal repository (.gitignore).

Che cosa si scrive (il minimo necessario):
  - `ora` (UTC, ISO 8601), `evento` (uno di EVENTI);
  - `utente`: l'id dell'invito, MAI l'email (l'email sta solo nella tabella degli inviti); null quando chi chiama
    non e' riconoscibile (per esempio un accesso con un'email sconosciuta);
  - `oggetto`: id della pillola, del componente dell'animazione, dell'esercizio, nome del limite o motivo del
    rifiuto; nessun contenuto, nessuna domanda, nessuna risposta;
  - `ip`: indirizzo TRONCATO (`bit_ipv4` e `bit_ipv6` di config), mai intero; null se l'indirizzo della
    connessione non e' un indirizzo IP (per esempio il client di prova);
  - `dispositivo`: impronta breve (SHA-256 troncato) dell'intestazione del browser, mai l'intestazione intera;
    null se il browser non la manda.
Una riga che contiene un'email (il carattere «@» in utente o oggetto) non si scrive: errore esplicito.
I limiti superati si scrivono al piu' una volta ogni `secondi_fra_righe_limite` per limite, rete e persona: una
raffica respinta non riempie il disco (la prima riga basta a sapere chi e quando).

Conservazione: all'avvio e poi ogni `ore_tra_pulizie` si cancellano i file dei giorni piu' vecchi di
`giorni_conservazione`; la pulizia si scrive nel log del server.
Errori: cartella non scrivibile -> il server non parte (ErroreConfigurazione che nomina la chiave); una scrittura
fallita durante il servizio -> ErroreDati (risposta 500), mai una riga persa in silenzio.
Con l'interruttore spento nulla si scrive e nulla cambia (profilo alpha).

Il registro registra il «chi» (indirizzo, dispositivo, sessione) dal contesto della richiesta: `apri_contesto` si
chiama in un middleware del server per ogni richiesta; gli eventi nati dentro corso/limiti.py e corso/consegna.py
arrivano dai loro ascoltatori (`collega`).
"""
from __future__ import annotations

import hashlib
import ipaddress
import json
import logging
import os
import re
import threading
from contextvars import ContextVar, Token
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Callable

from .account import MODALITA_INVITI
from .config import Config
from .errori import ErroreAccesso, ErroreConfigurazione, ErroreDati
from .limiti import intero_positivo

log = logging.getLogger(__name__)

EVENTI = ("accesso_ok", "accesso_rifiutato", "uscita", "sessione_sostituita", "invito_scaduto",
          "pillola_consegnata", "animazione", "esercizio_scheda", "quota_superata", "limite_superato")
# motivi di un 401 (corso/errori.py, corso/inviti.py) -> evento del registro; gli altri 401 (es. «accesso»: nessuna
# sessione) non si registrano: sono la pagina d'accesso di chiunque, non un fatto di una persona
EVENTO_DEL_RIFIUTO = {
    "accesso_negato": "accesso_rifiutato",
    "invito_scaduto": "invito_scaduto",
    "invito_non_ancora_valido": "invito_scaduto",
    "beta_conclusa": "invito_scaduto",
    "sessione_sostituita": "sessione_sostituita",
}
RE_FILE_GIORNO = re.compile(r"^(\d{4}-\d{2}-\d{2})\.jsonl$")
SUFFISSO = ".jsonl"
SEPARATORE_OGGETTO = ":"
CARATTERE_EMAIL = "@"


@dataclass(frozen=True)
class Contesto:
    ip: str | None  # gia' troncato
    dispositivo: str | None  # gia' impronta
    token: str | None  # token della sessione dal cookie: serve solo a risalire all'id dell'invito, mai scritto


_contesto: ContextVar[Contesto | None] = ContextVar("contesto_registro", default=None)
_NESSUNO = object()  # «utente non indicato: prendilo dalla sessione della richiesta»


def file_del_giorno(cartella: Path, giorno: date) -> Path:
    return cartella / f"{giorno.isoformat()}{SUFFISSO}"


def giorno_del_file(percorso: Path) -> date | None:
    """Il giorno di un file del registro, None se il nome non e' quello di un file del registro."""
    m = RE_FILE_GIORNO.match(percorso.name)
    return date.fromisoformat(m.group(1)) if m else None


def cartella_del_registro(cfg: Config, cartella_stato: Path) -> Path:
    """Accanto alla cartella di stato degli studenti (stessa cartella madre), con il nome di config."""
    nome = cfg.prendi("protezioni", "registro", "cartella", tipo=str)
    if not nome or Path(nome).name != nome:
        raise ErroreConfigurazione(f"{cfg.origine}: protezioni.registro.cartella deve essere un solo nome di cartella "
                                   f"(accanto alla cartella di stato), trovato {nome!r}")
    return cartella_stato.parent / nome


class Registro:
    def __init__(self, cfg: Config, orologio: Callable[[], datetime], cartella_stato: Path):
        self.attivo = cfg.prendi("protezioni", "registro", "attivo", tipo=bool)
        self.adesso = orologio
        self.cartella = cartella_del_registro(cfg, cartella_stato)
        self.giorni = intero_positivo(cfg, "protezioni", "registro", "giorni_conservazione")
        self.ogni = timedelta(hours=intero_positivo(cfg, "protezioni", "registro", "ore_tra_pulizie"))
        self.bit_ipv4 = cfg.prendi("protezioni", "registro", "bit_ipv4", tipo=int)
        self.bit_ipv6 = cfg.prendi("protezioni", "registro", "bit_ipv6", tipo=int)
        for chiave, valore, massimo in (("bit_ipv4", self.bit_ipv4, 32), ("bit_ipv6", self.bit_ipv6, 128)):
            if isinstance(valore, bool) or not 0 <= valore < massimo:
                raise ErroreConfigurazione(f"{cfg.origine}: protezioni.registro.{chiave} deve stare fra 0 e "
                                           f"{massimo - 1} (un indirizzo intero non si scrive mai), trovato {valore!r}")
        self.caratteri_dispositivo = intero_positivo(cfg, "protezioni", "registro", "caratteri_dispositivo")
        self.intestazione_dispositivo = cfg.prendi("protezioni", "registro", "intestazione_dispositivo", tipo=str)
        permessi = cfg.prendi("protezioni", "registro", "permessi_file", tipo=str)
        try:
            self.permessi = int(permessi, 8)
        except ValueError as e:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.registro.permessi_file deve essere un numero "
                                       f"ottale (es. '600'), trovato {permessi!r}") from e
        self.pausa_limiti = timedelta(seconds=intero_positivo(cfg, "protezioni", "registro", "secondi_fra_righe_limite"))
        self._ultima_riga_limite: dict[tuple, datetime] = {}
        self._blocco = threading.Lock()
        self._ultima_pulizia: datetime | None = None
        self._utente_del_token: Callable[[str | None], str | None] = lambda _token: None
        if not self.attivo:
            return
        if cfg.prendi("account", "modalita", tipo=str) != MODALITA_INVITI:
            raise ErroreConfigurazione(
                f"{cfg.origine}: protezioni.registro.attivo = true richiede account.modalita = 'inviti': il registro "
                "riconosce le persone dall'id dell'invito e non scrive mai le email")
        self._prova_scrittura(cfg)
        self.pulisci()

    # ------------------------------------------------------------ avvio

    def _prova_scrittura(self, cfg: Config) -> None:
        prova = self.cartella / ".prova_scrittura"
        try:
            self.cartella.mkdir(parents=True, exist_ok=True)
            prova.write_text("", encoding="utf-8")
            prova.unlink()
        except OSError as e:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.registro.cartella: non si puo' scrivere in "
                                       f"{self.cartella} ({e}): il server non parte") from e

    def collega(self, limiti, consegna, utente_del_token: Callable[[str | None], str | None]) -> None:
        """Ascolta i limiti di velocita' e la consegna; `utente_del_token(token)` = id dell'invito della sessione."""
        self._utente_del_token = utente_del_token
        if not self.attivo:
            return
        limiti.ascoltatori.append(self._da_limiti)
        consegna.ascoltatori.append(self._da_consegna)

    # ------------------------------------------------------------ contesto della richiesta

    def tronca_ip(self, indirizzo: str | None) -> str | None:
        try:
            ip = ipaddress.ip_address(indirizzo or "")
        except ValueError:
            return None
        bit = self.bit_ipv4 if ip.version == 4 else self.bit_ipv6
        return str(ipaddress.ip_network(f"{ip}/{bit}", strict=False).network_address)

    def impronta_dispositivo(self, intestazione: str | None) -> str | None:
        if not intestazione:
            return None
        return hashlib.sha256(intestazione.encode("utf-8")).hexdigest()[:self.caratteri_dispositivo]

    def apri_contesto(self, indirizzo: str | None, intestazioni, token: str | None) -> Token:
        return _contesto.set(Contesto(self.tronca_ip(indirizzo),
                                      self.impronta_dispositivo(intestazioni.get(self.intestazione_dispositivo)), token))

    @staticmethod
    def chiudi_contesto(segno: Token) -> None:
        _contesto.reset(segno)

    # ------------------------------------------------------------ scrittura

    def evento(self, nome: str, oggetto: str | None = None, utente=_NESSUNO) -> None:
        if not self.attivo:
            return
        if nome not in EVENTI:
            raise ErroreDati(f"registro: evento '{nome}' non previsto {EVENTI}")
        contesto = _contesto.get() or Contesto(None, None, None)
        if utente is _NESSUNO:
            utente = self._utente_del_token(contesto.token)
        for campo, valore in (("utente", utente), ("oggetto", oggetto)):
            if valore is not None and CARATTERE_EMAIL in str(valore):
                raise ErroreDati(f"registro: il campo {campo} sembra un'email: nel registro non si scrivono email")
        adesso = self.adesso()
        riga = {"ora": adesso.isoformat(), "evento": nome, "utente": utente, "oggetto": oggetto,
                "ip": contesto.ip, "dispositivo": contesto.dispositivo}
        with self._blocco:
            if self._ultima_pulizia is None or adesso - self._ultima_pulizia >= self.ogni:
                self._pulisci(adesso)
            percorso = file_del_giorno(self.cartella, adesso.date())
            try:
                nuovo = not percorso.exists()
                with percorso.open("a", encoding="utf-8") as f:
                    f.write(json.dumps(riga, ensure_ascii=False) + "\n")
                if nuovo:
                    os.chmod(percorso, self.permessi)
            except OSError as e:
                raise ErroreDati(f"registro degli accessi: scrittura fallita in {percorso} ({e})") from e

    def uscita(self) -> None:
        """Uscita di una sessione valida (chi esce senza sessione non e' un fatto di nessuno)."""
        if not self.attivo:
            return
        contesto = _contesto.get()
        utente = self._utente_del_token(contesto.token if contesto else None)
        if utente is not None:
            self.evento("uscita", utente=utente)

    def errore_accesso(self, e: ErroreAccesso) -> None:
        """Un 401: si registra se il motivo e' un fatto di una persona (EVENTO_DEL_RIFIUTO)."""
        if self.attivo and e.codice in EVENTO_DEL_RIFIUTO:
            self.evento(EVENTO_DEL_RIFIUTO[e.codice], oggetto=e.codice, utente=e.invito)

    # ------------------------------------------------------------ ascoltatori (limiti, consegna)

    def _da_limiti(self, evento: str, dati: dict) -> None:
        """La chiave del limite (indirizzo intero o email) NON si scrive: solo il nome del limite. Una raffica
        respinta scriverebbe una riga per ogni richiesta (e riempirebbe il disco): per lo stesso limite, la stessa
        rete e la stessa persona si scrive al piu' una riga ogni `secondi_fra_righe_limite`."""
        contesto = _contesto.get() or Contesto(None, None, None)
        utente = self._utente_del_token(contesto.token)
        adesso = self.adesso()
        chiave = (dati["limite"], contesto.ip, utente)
        with self._blocco:
            ultima = self._ultima_riga_limite.get(chiave)
            if ultima is not None and adesso - ultima < self.pausa_limiti:
                return
            self._ultima_riga_limite = {k: t for k, t in self._ultima_riga_limite.items() if adesso - t < self.pausa_limiti}
            self._ultima_riga_limite[chiave] = adesso
        self.evento(evento, oggetto=dati["limite"], utente=utente)

    def _da_consegna(self, evento: str, dati: dict) -> None:
        self.evento(evento, oggetto=f"{dati['livello']}{SEPARATORE_OGGETTO}{dati['pillola']}")

    # ------------------------------------------------------------ conservazione

    def pulisci(self) -> int:
        with self._blocco:
            return self._pulisci(self.adesso())

    def _pulisci(self, adesso: datetime) -> int:
        self._ultima_pulizia = adesso
        limite = adesso.date() - timedelta(days=self.giorni)
        tolti = 0
        for percorso in sorted(self.cartella.glob(f"*{SUFFISSO}")):
            giorno = giorno_del_file(percorso)
            if giorno is not None and giorno < limite:
                percorso.unlink()
                tolti += 1
        if tolti:
            log.warning("registro degli accessi: cancellati %d file piu' vecchi di %d giorni (prima del %s)",
                        tolti, self.giorni, limite.isoformat())
        return tolti
