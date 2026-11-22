"""Strumentazione dello smistatore delle risposte: apre gli span di OpenTelemetry (O8, versione di partenza).

Il portale legge questo file come testo (albero sintattico): non lo esegue. Nel Codespace lo provano
i test di officina/o8 con un esportatore in memoria e un modello finto.
"""
from opentelemetry import trace
from opentelemetry.trace import Status, StatusCode

tracer = trace.get_tracer("smistatore_risposte")
RICETTA_VERSIONE = "1.4.0"
NOME_AGENTE = "smistatore_risposte"


def invoca_agente(lead, esegui):
    """Span radice: un'invocazione dell'agente per una risposta di un lead."""
    with tracer.start_as_current_span("passo") as span:
        span.set_attribute("gen_ai.operation.name", "invoke_agent")
        span.set_attribute("lead.email", lead["email"])
        return esegui(lead)


def chiama_modello(modello, prompt, client):
    """Una chiamata al modello. client.provider dice chi lo serve; la risposta porta i token usati."""
    with tracer.start_as_current_span("llm") as span:
        span.set_attribute("gen_ai.request.model", modello)
        span.set_attribute("prompt", prompt)
        risposta = client.chat(modello, prompt)
        return risposta


def esegui_strumento(nome, argomenti, strumenti):
    """Una chiamata a uno strumento del CRM (cerca_lead, aggiorna_stato_lead, crea_bozza)."""
    with tracer.start_as_current_span("tool") as span:
        try:
            return strumenti[nome](**argomenti)
        except Exception:
            pass
