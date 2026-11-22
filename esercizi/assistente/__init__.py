"""Assistente libero dell'Officina (O5): un'interfaccia, tre backend (finto / ollama / groq), configurazione prima del codice.

Uso:
    from assistente import crea_assistente          # nel repo studente
    a = crea_assistente()                            # legge assistente.json (+ ASSISTENTE_BACKEND dall'ambiente)
    print(a.chiedi("Che cosa fa il classificatore delle risposte?"))
    print(a.qualifica("Marco Ruggeri"))              # uscita strutturata validata (PO5.3)
Da terminale:  python -m assistente "domanda"
               python -m assistente --qualifica "Marco Ruggeri" [--schema officina/o5/schema_qualifica.json]
               python -m assistente --ciclo "Scrivi a Marco Ruggeri"   (strumenti con tetto, conferma, cache, ritmo)
"""
from __future__ import annotations

from pathlib import Path
from typing import Callable, Mapping

from .backend import BackendFinto, BackendGroq, BackendOllama, Trasporto
from .ciclo import CicloStrumenti, EsitoCiclo, chiedi_strutturato, leggi_json, strumenti_demo
from .configurazione import FILE_PREDEFINITO, ErroreAssistente, carica, valida

__all__ = ["Assistente", "crea_assistente", "ErroreAssistente", "valida", "chiedi_strutturato"]


class Assistente:
    def __init__(self, config: dict, backend, cartella: Path | None = None):
        self.config = config
        self.backend = backend
        self.cartella = cartella or FILE_PREDEFINITO.parent  # i percorsi della configurazione sono relativi al suo file

    @property
    def nome_backend(self) -> str:
        return self.backend.nome

    def messaggi(self, domanda: str, storia: list[dict] | None = None) -> list[dict]:
        return [{"role": "system", "content": self.config["istruzioni_sistema"]}, *(storia or []),
                {"role": "user", "content": domanda}]

    def chiedi(self, domanda: str, storia: list[dict] | None = None) -> str:
        if not domanda or not domanda.strip():
            raise ErroreAssistente("domanda vuota: scrivi che cosa vuoi chiedere")
        risposta = self.backend.rispondi(self.messaggi(domanda, storia))
        if not risposta:
            raise ErroreAssistente(f"il backend '{self.nome_backend}' ha restituito una risposta vuota (nessun ripiego silenzioso)")
        return risposta

    def _sezione(self, nome: str) -> dict:
        s = self.config.get(nome)
        if not isinstance(s, dict):
            raise ErroreAssistente(f"in assistente.json manca la sezione '{nome}'")
        return s

    def _percorso(self, valore: str) -> Path:
        p = Path(valore)
        return p if p.is_absolute() else self.cartella / p

    def qualifica(self, nome: str, schema: Path | str | None = None) -> dict:
        """Qualifica del lead nella forma dello schema (sezione 'qualifica'), validata dal nostro lato."""
        if not nome or not nome.strip():
            raise ErroreAssistente("nome del lead vuoto: scrivi chi qualificare")
        q = self._sezione("qualifica")
        f = Path(schema) if schema else self._percorso(q["schema"])
        dati_schema = leggi_json(f, "schema della qualifica")
        domanda = q["domanda"].format(nome=nome.strip())
        return chiedi_strutturato(self.backend, self.messaggi(domanda), dati_schema, q["nome_schema"], nome.strip(),
                                  q["tentativi_dopo_errore"])

    def ciclo(self, domanda: str, conferma: Callable[[str, dict], bool], orologio=None, attendi=None) -> tuple[EsitoCiclo, list]:
        """Il ciclo degli strumenti dimostrativi con le regole di 'ciclo_strumenti'. Restituisce l'esito e la posta simulata."""
        if not domanda or not domanda.strip():
            raise ErroreAssistente("domanda vuota: scrivi che cosa vuoi chiedere")
        regole = self._sezione("ciclo_strumenti")
        if "file_strumenti" not in regole:
            raise ErroreAssistente("manca 'ciclo_strumenti.file_strumenti' (gli strumenti del ciclo)")
        posta: list = []
        extra = {k: v for k, v in (("orologio", orologio), ("attendi", attendi)) if v is not None}
        c = CicloStrumenti(self.backend, regole, strumenti_demo(self._percorso(regole["file_strumenti"]), posta), conferma, **extra)
        return c.esegui(self.messaggi(domanda)), posta


def crea_assistente(percorso: Path | str | None = None, ambiente: Mapping[str, str] | None = None,
                    trasporto: Trasporto | None = None) -> Assistente:
    cfg = carica(percorso, ambiente)
    b, t, m, s = cfg["backend"], float(cfg["temperatura"]), int(cfg["max_token"]), float(cfg["timeout_secondi"])
    if b == "finto":
        backend = BackendFinto(cfg["finto"])
    elif b == "ollama":
        backend = BackendOllama(cfg["ollama"], t, m, s, trasporto)
    else:
        backend = BackendGroq(cfg["groq"], t, m, s, ambiente, trasporto)
    return Assistente(cfg, backend, Path(percorso).parent if percorso else None)
