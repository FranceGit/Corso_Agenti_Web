"""I tre backend dell'assistente libero, dietro la stessa interfaccia `rispondi(messaggi) -> str`.

  - BackendFinto: deterministico, nessuna rete, nessuna chiave. Risposte da tabella o eco riconoscibile.
    Basta a far girare TUTTI i test e il correttore.
  - BackendOllama: modello locale via HTTP (/api/chat). Gratis, sul tuo PC.
  - BackendGroq: piano gratuito di Groq (API compatibile OpenAI), chiave SOLO da variabile d'ambiente.
Ogni backend sa anche (PO5.3-PO5.4):
  - `rispondi_strutturato(messaggi, schema, nome_schema, chiave)` -> testo JSON (format di Ollama, response_format
    json_schema di Groq, uscite fisse del finto): la validazione la fa sempre il chiamante, dal nostro lato;
  - `scegli(messaggi, strumenti)` -> {"strumento", "argomenti" (stringa JSON)} oppure {"risposta"}: un giro del ciclo.
Nessun ripiego silenzioso: se un backend non puo' rispondere solleva ErroreAssistente con il motivo e il rimedio.
Solo libreria standard (urllib): niente dipendenze da installare.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import unicodedata
import urllib.error
import urllib.request
from typing import Callable, Mapping

from .configurazione import ErroreAssistente

# trasporto(url, intestazioni, corpo_json, timeout) -> (stato_http, intestazioni_risposta, testo_risposta)
Trasporto = Callable[[str, dict, dict, float], tuple[int, dict, str]]


def trasporto_urllib(url: str, intestazioni: dict, corpo: dict, timeout: float) -> tuple[int, dict, str]:
    dati = json.dumps(corpo).encode("utf-8")
    richiesta = urllib.request.Request(url, data=dati, method="POST",
                                       headers={"Content-Type": "application/json", **intestazioni})
    try:
        with urllib.request.urlopen(richiesta, timeout=timeout) as r:  # noqa: S310 - url dalla configurazione
            return r.status, dict(r.headers), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers or {}), e.read().decode("utf-8", "replace")
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise ConnectionError(str(getattr(e, "reason", e))) from e


def _normalizza(t: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", t).lower()).strip()


def ultimo_utente(messaggi: list[dict]) -> str:
    return next((m.get("content", "") for m in reversed(messaggi) if m.get("role") == "user"), "")


class BackendFinto:
    nome = "finto"

    def __init__(self, sezione: dict):
        self.tabella = {_normalizza(k): v for k, v in sezione["risposte"].items()}
        self.predefinita = sezione["risposta_predefinita"]

        # facoltative (servono solo a --qualifica e --ciclo): se mancano, l'errore lo dice quando servono
        self.qualifiche = {_normalizza(k): v for k, v in sezione["qualifiche"].items()} if "qualifiche" in sezione else None
        self.copioni = {_normalizza(k): v for k, v in sezione["copioni_strumenti"].items()} if "copioni_strumenti" in sezione else {}

    def rispondi(self, messaggi: list[dict]) -> str:
        domanda = ultimo_utente(messaggi)
        if _normalizza(domanda) in self.tabella:
            return self.tabella[_normalizza(domanda)]
        impronta = hashlib.sha256(json.dumps(messaggi, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:8]
        return self.predefinita.format(domanda=domanda[:80], impronta=impronta)

    def rispondi_strutturato(self, messaggi: list[dict], schema: dict, nome_schema: str, chiave: str) -> str:
        """Uscita FISSA dalla tabella finto.qualifiche (anche storta, apposta): la valida il chiamante."""
        if self.qualifiche is None:
            raise ErroreAssistente("il backend finto non ha 'finto.qualifiche' in assistente.json: senza risposte fisse non puo' qualificare")
        if _normalizza(chiave) not in self.qualifiche:
            raise ErroreAssistente(f"il backend finto non ha una risposta fissa per «{chiave}»: aggiungila in finto.qualifiche "
                                   f"(disponibili: {', '.join(sorted(self.qualifiche))})")
        return json.dumps(self.qualifiche[_normalizza(chiave)], ensure_ascii=False)

    def scegli(self, messaggi: list[dict], strumenti: list[dict]) -> dict:
        """Giro del ciclo dal copione: il passo e' il numero di risultati di strumenti gia' ricevuti."""
        domanda = next((m.get("content", "") for m in messaggi if m.get("role") == "user"), "")
        copione = self.copioni.get(_normalizza(domanda))
        if copione is None:
            return {"risposta": self.rispondi(messaggi)}
        passo = sum(1 for m in messaggi if m.get("role") == "tool")
        if passo >= len(copione):
            raise ErroreAssistente(f"il copione finto per «{domanda}» ha solo {len(copione)} passi")
        return dict(copione[passo])


class BackendOllama:
    nome = "ollama"

    def __init__(self, sezione: dict, temperatura: float, max_token: int, timeout: float, trasporto: Trasporto | None = None):
        self.url = sezione["url"].rstrip("/") + "/api/chat"
        self.modello = sezione["modello"]
        self.opzioni = {"temperature": temperatura, "num_predict": max_token}
        self.timeout = timeout
        self.trasporto = trasporto or trasporto_urllib

    def rispondi(self, messaggi: list[dict]) -> str:
        corpo = {"model": self.modello, "messages": messaggi, "stream": False, "options": self.opzioni}
        return self._messaggio(self._chiama(corpo))["content"].strip()

    def _chiama(self, corpo: dict) -> str:
        try:
            stato, _, testo = self.trasporto(self.url, {}, corpo, self.timeout)
        except ConnectionError as e:
            raise ErroreAssistente(f"Ollama non risponde su {self.url} ({e}). È acceso? Avvialo con «ollama serve» "
                                   f"e scarica il modello con «ollama pull {self.modello}», oppure usa il backend finto.") from e
        if stato == 404:
            raise ErroreAssistente(f"Ollama non conosce il modello '{self.modello}': scaricalo con «ollama pull {self.modello}».")
        if stato != 200:
            raise ErroreAssistente(f"Ollama ha risposto HTTP {stato}: {testo[:200]}")
        return testo

    @staticmethod
    def _messaggio(testo: str) -> dict:
        try:
            m = json.loads(testo)["message"]
            if not isinstance(m, dict) or not isinstance(m.get("content", ""), str):
                raise TypeError("message")
            return m
        except (ValueError, KeyError, TypeError) as e:
            raise ErroreAssistente(f"risposta di Ollama non leggibile: {testo[:200]}") from e

    def rispondi_strutturato(self, messaggi: list[dict], schema: dict, nome_schema: str, chiave: str) -> str:
        """Ollama: il campo format accetta uno schema JSON."""
        corpo = {"model": self.modello, "messages": messaggi, "stream": False, "options": self.opzioni, "format": schema}
        return self._messaggio(self._chiama(corpo))["content"].strip()

    def scegli(self, messaggi: list[dict], strumenti: list[dict]) -> dict:
        """Ollama: tools in /api/chat; gli argomenti arrivano come OGGETTO e qui diventano stringa JSON come per Groq."""
        corpo = {"model": self.modello, "messages": messaggi, "stream": False, "options": self.opzioni, "tools": strumenti}
        m = self._messaggio(self._chiama(corpo))
        return _decisione(m, argomenti_oggetto=True, chi="Ollama")


class BackendGroq:
    nome = "groq"

    def __init__(self, sezione: dict, temperatura: float, max_token: int, timeout: float,
                 ambiente: Mapping[str, str] | None = None, trasporto: Trasporto | None = None):
        self.url = sezione["url"]
        self.modello = sezione["modello"]
        self.variabile = sezione["variabile_chiave"]
        self.rigorose = sezione.get("uscite_rigorose")  # facoltativo: serve solo alle uscite strutturate
        self.temperatura, self.max_token, self.timeout = temperatura, max_token, timeout
        self.ambiente = os.environ if ambiente is None else ambiente
        self.trasporto = trasporto or trasporto_urllib
        self.chiave()  # errore subito, alla creazione: meglio fermarsi prima che a meta' lavoro

    def chiave(self) -> str:
        k = (self.ambiente.get(self.variabile) or "").strip()
        if not k:
            raise ErroreAssistente(
                f"backend 'groq' scelto ma la variabile d'ambiente {self.variabile} è vuota o assente. "
                f"Crea una chiave gratuita su console.groq.com, poi: in Codespaces aggiungila come segreto {self.variabile} "
                f"(Settings → Codespaces → Secrets) e riapri il codespace; sul PC: set {self.variabile}=... (Windows) "
                f"o export {self.variabile}=... (Linux/macOS). Per lavorare senza rete: ASSISTENTE_BACKEND=finto. "
                f"La chiave non va MAI scritta nei file del repo.")
        return k

    def rispondi(self, messaggi: list[dict]) -> str:
        corpo = {"model": self.modello, "messages": messaggi, "temperature": self.temperatura, "max_tokens": self.max_token}
        return self._messaggio(self._chiama(corpo))["content"].strip()

    def rispondi_strutturato(self, messaggi: list[dict], schema: dict, nome_schema: str, chiave: str) -> str:
        """Groq: response_format json_schema; strict secondo groq.uscite_rigorose (modello che la supporta)."""
        if not isinstance(self.rigorose, bool):
            raise ErroreAssistente("per le risposte strutturate con Groq serve 'groq.uscite_rigorose' (true se il modello "
                                   "supporta la modalita' rigorosa, false altrimenti) in assistente.json")
        corpo = {"model": self.modello, "messages": messaggi, "temperature": self.temperatura, "max_tokens": self.max_token,
                 "response_format": {"type": "json_schema",
                                     "json_schema": {"name": nome_schema, "strict": self.rigorose, "schema": schema}}}
        return self._messaggio(self._chiama(corpo))["content"].strip()

    def scegli(self, messaggi: list[dict], strumenti: list[dict]) -> dict:
        """Groq: tools in formato OpenAI; tool_calls[].function.arguments e' una STRINGA JSON da leggere e validare."""
        corpo = {"model": self.modello, "messages": messaggi, "temperature": self.temperatura, "max_tokens": self.max_token,
                 "tools": strumenti}
        return _decisione(self._messaggio(self._chiama(corpo)), argomenti_oggetto=False, chi="Groq")

    @staticmethod
    def _messaggio(testo: str) -> dict:
        try:
            m = json.loads(testo)["choices"][0]["message"]
            if not isinstance(m, dict) or not isinstance(m.get("content") or "", str):
                raise TypeError("message")
            return {**m, "content": m.get("content") or ""}
        except (ValueError, KeyError, IndexError, TypeError) as e:
            raise ErroreAssistente(f"risposta di Groq non leggibile: {testo[:200]}") from e

    def _chiama(self, corpo: dict) -> str:
        try:
            stato, intestazioni, testo = self.trasporto(self.url, {"Authorization": f"Bearer {self.chiave()}"}, corpo, self.timeout)
        except ConnectionError as e:
            raise ErroreAssistente(f"Groq non raggiungibile ({e}): sei in rete? Per lavorare offline usa il backend finto o ollama.") from e
        if stato in (401, 403):
            raise ErroreAssistente(f"Groq ha rifiutato la chiave in {self.variabile} (HTTP {stato}): è scaduta, revocata o copiata male. "
                                   "Generane una nuova su console.groq.com e aggiorna la variabile (mai nel repo).")
        if stato == 429:
            attesa = {k.lower(): v for k, v in intestazioni.items()}.get("retry-after", "qualche")
            raise ErroreAssistente(f"limite del piano gratuito di Groq raggiunto (richieste o token): riprova fra {attesa} secondi. "
                                   "Nessuna risposta inventata al suo posto.")
        if stato == 404:
            raise ErroreAssistente(f"Groq non conosce il modello '{self.modello}': controlla l'elenco dei modelli gratuiti e aggiorna assistente.json.")
        if stato != 200:
            raise ErroreAssistente(f"Groq ha risposto HTTP {stato}: {testo[:200]}")
        return testo


def _decisione(messaggio: dict, argomenti_oggetto: bool, chi: str) -> dict:
    """Dal messaggio del modello alla decisione del giro: il primo strumento chiesto, oppure la risposta."""
    chiamate = messaggio.get("tool_calls") or []
    if not chiamate:
        testo = (messaggio.get("content") or "").strip()
        if not testo:
            raise ErroreAssistente(f"{chi} non ha chiesto strumenti e non ha risposto (risposta vuota, nessun ripiego)")
        return {"risposta": testo}
    try:
        f = chiamate[0]["function"]
        nome, argomenti = f["name"], f.get("arguments", "{}")
    except (KeyError, IndexError, TypeError) as e:
        raise ErroreAssistente(f"{chi}: chiamata di strumento non leggibile: {str(chiamate)[:200]}") from e
    if argomenti_oggetto and isinstance(argomenti, dict):
        argomenti = json.dumps(argomenti, ensure_ascii=False)
    if not isinstance(argomenti, str):
        raise ErroreAssistente(f"{chi}: gli argomenti di '{nome}' non sono una stringa JSON")
    return {"strumento": nome, "argomenti": argomenti}
