"""Uscite strutturate e ciclo degli strumenti dell'assistente (PO5.3, PO5.4). Solo libreria standard.

Uscite strutturate: il modello riceve lo schema (format di Ollama, response_format json_schema di Groq), ma la
validazione la facciamo SEMPRE noi (schema_minimo): un'uscita storta e' un errore che nomina il campo; al massimo un
nuovo tentativo, dichiarato nel messaggio. Mai un valore aggiustato in silenzio («alto» non diventa 80).

Ciclo degli strumenti, con le regole lette da assistente.json (ciclo_strumenti):
  - tetto: al giro max_giri senza risposta si ferma con un errore (nessuna risposta inventata);
  - argomenti: arrivano come STRINGA JSON, si leggono e si validano contro lo schema dello strumento prima di eseguire;
    se sono storti, il modello riceve l'errore come risultato e puo' correggersi al giro dopo;
  - conferma: gli strumenti in strumenti_con_conferma eseguono solo con il si' di una persona;
  - cache: le letture uguali entro cache_secondi_letture si servono dalla cache (mai gli strumenti che scrivono);
  - ritmo: fra due chiamate al modello passano almeno 60/richieste_al_minuto secondi.
Orologio e attesa si iniettano: i test girano senza aspettare davvero.
"""
from __future__ import annotations

import json
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from .configurazione import ErroreAssistente
from .schema_minimo import errori_schema, valida_valore


def leggi_json(percorso: Path, cosa: str) -> dict:
    if not percorso.is_file():
        raise ErroreAssistente(f"{cosa} non trovato: {percorso}")
    try:
        dati = json.loads(percorso.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ErroreAssistente(f"{cosa} ({percorso}): JSON non valido alla riga {e.lineno} ({e.msg})") from e
    if not isinstance(dati, dict):
        raise ErroreAssistente(f"{cosa} ({percorso}): serve un oggetto JSON")
    return dati


def chiedi_strutturato(backend, messaggi: list[dict], schema: dict, nome_schema: str, chiave: str, tentativi_dopo_errore: int) -> dict:
    """Uscita del modello nella forma dello schema, validata dal nostro lato. Errore parlante se resta storta."""
    problemi = errori_schema(schema)
    if problemi:
        raise ErroreAssistente("lo schema non e' scritto bene: " + "; ".join(problemi))
    storia = list(messaggi)
    for tentativo in range(tentativi_dopo_errore + 1):
        testo = backend.rispondi_strutturato(storia, schema, nome_schema, chiave)
        try:
            dati = json.loads(testo)
            errori = valida_valore(dati, schema)
        except json.JSONDecodeError:
            dati, errori = None, [f"(radice): non e' JSON valido: {testo[:80]!r}"]
        if not errori:
            return dati
        if tentativo < tentativi_dopo_errore:
            storia = storia + [{"role": "assistant", "content": testo},
                               {"role": "user", "content": "La risposta non rispetta lo schema: " + "; ".join(errori) + ". Correggila."}]
    tentativi = tentativi_dopo_errore + 1
    raise ErroreAssistente(f"risposta del modello non valida dopo {tentativi} tentativ{'o' if tentativi == 1 else 'i'} "
                           f"(nessun valore aggiustato): " + "; ".join(errori))


@dataclass
class Strumento:
    nome: str
    descrizione: str
    schema: dict
    scrive: bool
    esegui: Callable[[dict], dict]

    def dichiarazione(self) -> dict:
        """Forma «function» di Groq/OpenAI, accettata anche da Ollama."""
        return {"type": "function", "function": {"name": self.nome, "description": self.descrizione, "parameters": self.schema}}


@dataclass
class EsitoCiclo:
    risposta: str
    giri: int
    chiamate: list = field(default_factory=list)  # [{"strumento", "argomenti", "esito": eseguito|cache|rifiutato|argomenti_storti}]


class CicloStrumenti:
    def __init__(self, backend, regole: dict, strumenti: list[Strumento], conferma: Callable[[str, dict], bool],
                 orologio: Callable[[], float] = time.monotonic, attendi: Callable[[float], None] = time.sleep):
        self.backend = backend
        self.max_giri = regole["max_giri"]
        self.con_conferma = set(regole["strumenti_con_conferma"])
        self.cache_secondi = float(regole["cache_secondi_letture"])
        self.intervallo = 60.0 / regole["richieste_al_minuto"]
        self.strumenti = {s.nome: s for s in strumenti}
        self.conferma = conferma
        self.orologio, self.attendi = orologio, attendi
        self._cache: dict[str, tuple[float, dict]] = {}
        self._ultima_chiamata: float | None = None

    def _ritmo(self) -> None:
        adesso = self.orologio()
        if self._ultima_chiamata is not None:
            attesa = self.intervallo - (adesso - self._ultima_chiamata)
            if attesa > 0:
                self.attendi(attesa)
                adesso = self.orologio()
        self._ultima_chiamata = adesso

    def _esegui(self, s: Strumento, argomenti: dict) -> tuple[dict, str]:
        if s.nome in self.con_conferma and not self.conferma(s.nome, argomenti):
            return {"errore": f"l'utente non ha confermato {s.nome}: non eseguito"}, "rifiutato"
        if s.scrive or s.nome in self.con_conferma:
            return s.esegui(argomenti), "eseguito"
        chiave = s.nome + ":" + json.dumps(argomenti, sort_keys=True, ensure_ascii=False)
        adesso = self.orologio()
        if chiave in self._cache and adesso - self._cache[chiave][0] <= self.cache_secondi:
            return self._cache[chiave][1], "cache"
        risultato = s.esegui(argomenti)
        self._cache[chiave] = (adesso, risultato)
        return risultato, "eseguito"

    def esegui(self, messaggi: list[dict]) -> EsitoCiclo:
        storia = list(messaggi)
        chiamate = []
        dichiarazioni = [s.dichiarazione() for s in self.strumenti.values()]
        for giro in range(1, self.max_giri + 1):
            self._ritmo()
            decisione = self.backend.scegli(storia, dichiarazioni)
            if "risposta" in decisione:
                return EsitoCiclo(decisione["risposta"], giro, chiamate)
            nome, testo_argomenti = decisione["strumento"], decisione["argomenti"]
            if nome not in self.strumenti:
                raise ErroreAssistente(f"il modello ha chiesto lo strumento '{nome}', che non esiste "
                                       f"(disponibili: {', '.join(sorted(self.strumenti))})")
            s = self.strumenti[nome]
            try:
                argomenti = json.loads(testo_argomenti)
                errori = valida_valore(argomenti, s.schema)
            except json.JSONDecodeError:
                argomenti, errori = None, ["(radice): gli argomenti non sono JSON valido"]
            if errori:
                risultato, esito = {"errore": "argomenti non validi: " + "; ".join(errori)}, "argomenti_storti"
            else:
                risultato, esito = self._esegui(s, argomenti)
            chiamate.append({"strumento": nome, "argomenti": argomenti, "esito": esito})
            id_chiamata = f"chiamata_{giro}"
            storia += [{"role": "assistant", "content": "",
                        "tool_calls": [{"id": id_chiamata, "type": "function", "function": {"name": nome, "arguments": testo_argomenti}}]},
                       {"role": "tool", "tool_call_id": id_chiamata, "content": json.dumps(risultato, ensure_ascii=False)}]
        raise ErroreAssistente(f"tetto di {self.max_giri} giri raggiunto senza una risposta (ciclo_strumenti.max_giri): "
                               "fermato, nessuna risposta inventata")


def strumenti_demo(percorso: Path, posta_uscita: list) -> list[Strumento]:
    """Gli strumenti dimostrativi di strumenti_demo.json: cerca_contatto legge, invia_email NON spedisce (simula)."""
    dati = leggi_json(percorso, "file degli strumenti")
    try:
        contatti = {c["nome"].lower(): c for c in dati["contatti"]}
        definizioni = dati["strumenti"]
        cerca, invia = definizioni["cerca_contatto"], definizioni["invia_email"]
    except (KeyError, TypeError, AttributeError) as e:
        raise ErroreAssistente(f"file degli strumenti ({percorso}): manca {e}") from e

    def cerca_contatto(a: dict) -> dict:
        c = contatti.get(a["nome"].strip().lower())
        return {"trovato": True, **c} if c else {"trovato": False, "nome": a["nome"]}

    def invia_email(a: dict) -> dict:
        posta_uscita.append(dict(a))
        return {"inviata": True, "simulata": True, "a": a["a"]}

    return [Strumento("cerca_contatto", cerca["descrizione"], cerca["schema"], bool(cerca["scrive"]), cerca_contatto),
            Strumento("invia_email", invia["descrizione"], invia["schema"], bool(invia["scrive"]), invia_email)]
