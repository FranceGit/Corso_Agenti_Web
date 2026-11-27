"""Codici d'errore pubblici dei 401 (NASCONDI-PROTEZIONI, decisione di France del 27/11/2026).

Il tester non deve capire quale protezione lo ha fermato. Due casi hanno un codice interno che la rivelerebbe:
  - i rifiuti del legame al browser (corso/dispositivo.py CODICI_NASCOSTI -> protezioni.dispositivo.risposta_pubblica,
    MESSAGGI-SEGNALA);
  - la sessione chiusa da un nuovo accesso (corso/account.py, codice interno "sessione_sostituita": rivela la regola
    della sessione unica) -> protezioni.sessione_unica.risposta_pubblica.
Il registro degli accessi scrive l'evento vero PRIMA (corso/app.py, gestore dei 401); al browser va solo il codice
neutro, con il testo «Errore di avvio» della shell (config/interfaccia.json sotto la chiave del codice).
"""
from __future__ import annotations

from .config import Config
from .dispositivo import CODICI_NASCOSTI, Dispositivi
from .errori import CODICI_ACCESSO_SPIEGATI, ErroreAccesso, ErroreConfigurazione

SOSTITUITA = "sessione_sostituita"  # codice interno (corso/account.py); evento omonimo nel registro


def risposta_sostituita(cfg: Config) -> dict[str, str]:
    """Codice e messaggio pubblici della sessione sostituita (config), controllati: mai vuoti, mai un codice interno,
    sempre uno che la shell sa spiegare."""
    risposta = {}
    for campo in ("codice", "messaggio"):
        valore = cfg.prendi("protezioni", "sessione_unica", "risposta_pubblica", campo, tipo=str)
        if not valore.strip():
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.sessione_unica.risposta_pubblica.{campo} vuoto")
        risposta[campo] = valore
    if risposta["codice"] == SOSTITUITA or risposta["codice"] in CODICI_NASCOSTI:
        raise ErroreConfigurazione(f"{cfg.origine}: protezioni.sessione_unica.risposta_pubblica.codice non puo' essere un "
                                   f"codice interno ({SOSTITUITA}, {CODICI_NASCOSTI})")
    if risposta["codice"] not in CODICI_ACCESSO_SPIEGATI:
        raise ErroreConfigurazione(f"{cfg.origine}: protezioni.sessione_unica.risposta_pubblica.codice deve essere fra "
                                   f"{CODICI_ACCESSO_SPIEGATI} (la shell deve saperlo spiegare)")
    return risposta


class RispostePubbliche:
    def __init__(self, cfg: Config, dispositivi: Dispositivi):
        self.sostituita = risposta_sostituita(cfg)
        self.dispositivi = dispositivi

    def per_il_client(self, e: ErroreAccesso) -> tuple[str, str]:
        """(codice, messaggio) del 401 come li vede il browser; ogni altro 401 resta com'e'."""
        if e.codice == SOSTITUITA:
            return self.sostituita["codice"], self.sostituita["messaggio"]
        return self.dispositivi.per_il_client(e)
