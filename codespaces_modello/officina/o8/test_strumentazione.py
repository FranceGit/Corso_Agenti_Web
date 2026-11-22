"""Prova locale della strumentazione (O8): esegue il TUO agente/strumentazione.py con un esportatore in memoria.

Uso, dalla radice del repo studente:  python -m pytest officina/o8 -q
Servono opentelemetry-api e opentelemetry-sdk (pip install -r requirements.txt). Nessuna rete: il modello e' finto.
I test falliscono finche' strumentazione.py non e' sistemato (voluto, come quelli di officina/o2).
"""
import importlib.util
from pathlib import Path

import pytest

pytest.importorskip("opentelemetry.sdk")

from opentelemetry import trace  # noqa: E402
from opentelemetry.sdk.trace import TracerProvider  # noqa: E402
from opentelemetry.sdk.trace.export import SimpleSpanProcessor  # noqa: E402
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter  # noqa: E402
from opentelemetry.trace import StatusCode  # noqa: E402

FILE = Path(__file__).parent / "agente" / "strumentazione.py"
ESPORTATORE = InMemorySpanExporter()
_fornitore = TracerProvider()
_fornitore.add_span_processor(SimpleSpanProcessor(ESPORTATORE))
trace.set_tracer_provider(_fornitore)

PREFISSI = ("invoke_agent ", "chat ", "execute_tool ")
OBBLIGATORI = ("gen_ai.operation.name", "gen_ai.provider.name", "gen_ai.request.model", "gen_ai.usage.input_tokens",
               "gen_ai.usage.output_tokens", "gen_ai.tool.name", "ricetta.versione")
LEAD = {"id": "L-0457", "email": "anna.prova@cliente-esempio.local", "messaggio": "Mi interessa, richiamatemi"}
PROMPT = "Classifica la risposta: Mi interessa, richiamatemi"


class Risposta:
    testo = '{"etichetta": "Interested"}'
    token_ingresso = 120
    token_uscita = 9


class ModelloFinto:
    provider = "ollama"

    def chat(self, modello, prompt):
        return Risposta()


def _modulo():
    spec = importlib.util.spec_from_file_location("strumentazione_studente", FILE)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def _gira(strumenti=None):
    ESPORTATORE.clear()
    m = _modulo()
    strumenti = strumenti or {"cerca_lead": lambda email: {"id": "L-0457"}}

    def esegui(lead):
        m.chiama_modello("qwen2.5:3b", PROMPT, ModelloFinto())
        try:
            m.esegui_strumento("cerca_lead", {"email": lead["email"]}, strumenti)
        except Exception:
            pass
        return "fatto"

    m.invoca_agente(LEAD, esegui)
    return ESPORTATORE.get_finished_spans()


def test_nomi_secondo_le_convenzioni():
    nomi = [s.name for s in _gira()]
    assert len(nomi) == 3 and all(n.startswith(PREFISSI) for n in nomi), nomi


def test_attributi_obbligatori():
    chiavi = {k for s in _gira() for k in s.attributes}
    assert not [k for k in OBBLIGATORI if k not in chiavi], [k for k in OBBLIGATORI if k not in chiavi]


def test_nessun_testo_dei_clienti():
    for s in _gira():
        for k, v in s.attributes.items():
            assert "prompt" not in k.lower() and "email" not in k.lower(), k
            assert v not in (PROMPT, LEAD["email"]), k


def test_errore_resta_sullo_span():
    def rotto(email):
        raise ValueError("campo email mancante")

    spans = _gira({"cerca_lead": rotto})
    strumento = next(s for s in spans if s.name.startswith("execute_tool"))
    assert strumento.status.status_code == StatusCode.ERROR
    assert any(e.name == "exception" for e in strumento.events)
