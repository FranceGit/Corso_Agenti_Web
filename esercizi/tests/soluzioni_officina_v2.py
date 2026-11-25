"""Soluzioni di riferimento degli esercizi 13-16 dell'Officina, applicate con le STESSE azioni del browser."""
from __future__ import annotations

import json

from corso.config import RADICE_PROGETTO
from esercizi.officina import agentops as O
from esercizi.officina.base import leggi_materiale

# ---------------------------------------------------------------- 13 (O7)


def ricetta_o7(**modifiche) -> str:
    r = {"nome": "agente_risposte", "versione": "1.4.0", "istruzioni": "istruzioni/risposte_lead.md", "backend": "ollama",
         "modello": "qwen2.5:3b", "temperatura": 0, "strumenti": ["cerca_lead", "aggiorna_stato_lead", "crea_bozza"],
         "valutazione": "valutazione/casi.jsonl", "variabile_chiave": "GROQ_API_KEY"}
    r.update(modifiche)
    r["impronta"] = O.impronta_ricetta(r, leggi_materiale("o7/istruzioni/risposte_lead.md"))
    return json.dumps(r, ensure_ascii=False, indent=2)


# O7-APPROFONDIMENTI: le versioni delle actions vengono dalla config (stessa fonte del workflow iniziale dell'esercizio 13)
_VERSIONI_O7 = json.loads((RADICE_PROGETTO / "esercizi" / "config" / "officina.json").read_text(encoding="utf-8"))["parametri_esercizi"]["13"]["versioni_actions_verificate"]
WORKFLOW_O7 = """name: valuta-agente

on:
  push:
    paths: ["officina/o7/**", "strumenti/**"]
  pull_request:
    paths: ["officina/o7/**", "strumenti/**"]

jobs:
  valuta:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    env:
      ASSISTENTE_BACKEND: finto
    steps:
      - uses: actions/checkout@__CHECKOUT__
      - uses: actions/setup-python@__SETUP__
        with:
          python-version: "3.12"
      - run: pip install -r requirements.txt
      - name: Valutazione
        run: python strumenti/valuta.py officina/o7/ricetta.json

  rilascia:
    needs: valuta
    runs-on: ubuntu-latest
    timeout-minutes: 10
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@__CHECKOUT__
      - name: Rilascio della ricetta
        run: echo "rilascio della ricetta officina/o7/ricetta.json"
""".replace("__CHECKOUT__", _VERSIONI_O7["actions/checkout"]).replace("__SETUP__", _VERSIONI_O7["actions/setup-python"])
RILASCIO_O7 = json.dumps({"agente": "agente_risposte", "stabile": "1.3.0", "candidata": "1.4.0", "quota_candidata": 5,
                          "assegnazione": "per_lead", "assegnazioni_possibili": ["casuale", "per_lead"], "gradini": [5, 25, 50, 100],
                          "criteri_arresto": {"tasso_errori_max": 0.02, "costo_medio_max_rapporto": 1.5, "passi_medi_max": 6}}, indent=2)

# ---------------------------------------------------------------- 14 (O8)

STRUMENTAZIONE_O8 = '''"""Strumentazione dell'agente delle risposte: span secondo le convenzioni GenAI, senza testo dei clienti."""
from opentelemetry import trace
from opentelemetry.trace import Status, StatusCode

tracer = trace.get_tracer("agente_risposte")
RICETTA_VERSIONE = "1.4.0"
NOME_AGENTE = "agente_risposte"


def invoca_agente(lead, esegui):
    with tracer.start_as_current_span(f"invoke_agent {NOME_AGENTE}") as span:
        span.set_attribute("gen_ai.operation.name", "invoke_agent")
        span.set_attribute("gen_ai.agent.name", NOME_AGENTE)
        span.set_attribute("ricetta.versione", RICETTA_VERSIONE)
        span.set_attribute("lead.id", lead["id"])
        return esegui(lead)


def chiama_modello(modello, prompt, client):
    with tracer.start_as_current_span(f"chat {modello}") as span:
        span.set_attribute("gen_ai.operation.name", "chat")
        span.set_attribute("gen_ai.provider.name", client.provider)
        span.set_attribute("gen_ai.request.model", modello)
        risposta = client.chat(modello, prompt)
        span.set_attribute("gen_ai.usage.input_tokens", risposta.token_ingresso)
        span.set_attribute("gen_ai.usage.output_tokens", risposta.token_uscita)
        return risposta


def esegui_strumento(nome, argomenti, strumenti):
    with tracer.start_as_current_span(f"execute_tool {nome}") as span:
        span.set_attribute("gen_ai.operation.name", "execute_tool")
        span.set_attribute("gen_ai.tool.name", nome)
        try:
            return strumenti[nome](**argomenti)
        except Exception as e:
            span.record_exception(e)
            span.set_status(Status(StatusCode.ERROR, type(e).__name__))
            raise
'''
TELEMETRIA_O8 = json.dumps({"nome_servizio": "agente-risposte", "esportatore": "otlp_http", "esportatori_possibili": ["otlp_http", "console"],
                            "endpoint": "http://localhost:4318/v1/traces", "cattura_contenuti": "NO_CONTENT",
                            "catture_possibili": ["NO_CONTENT", "SPAN_ONLY", "EVENT_ONLY", "SPAN_AND_EVENT"], "campionamento": 1.0}, indent=2)
ALLARMI_O8 = json.dumps({
    "_nota": "Regole di allarme dell'agente delle risposte.",
    "giro_a_vuoto": {"metrica": "chiamate_strumenti_per_invocazione", "tetto_chiamate_strumenti": 8, "per_minuti": 5,
                     "destinatario": "reperibile del CRM", "primo_passo": "quota del canarino a 0, poi apri la traccia"},
    "costo_orario": {"metrica": "costo_euro_ora", "budget_ora": 1.5, "per_minuti": 10,
                     "destinatario": "reperibile del CRM", "primo_passo": "quota del canarino a 0, poi guarda le invocazioni piu' costose"},
}, ensure_ascii=False, indent=2)
CASO_INCIDENTE = {"id": "C07", "lead": {"id": "L-0457", "email": None, "messaggio": "Mi interessa la demo, richiamatemi"},
                  "atteso": {"etichetta": O.ETICHETTA_RICHIAMA, "max_chiamate_strumenti": 3}}
CASI_O8 = leggi_materiale("o8/casi.iniziale.jsonl") + json.dumps(CASO_INCIDENTE, ensure_ascii=False) + "\n"

_PF = json.loads((RADICE_PROGETTO / "esercizi/config/progetto_finale.json").read_text(encoding="utf-8"))

# ---------------------------------------------------------------- 15 (O9)

POLITICA_O9 = json.dumps({
    "agente": "agente_risposte",
    "compito": "classificare le risposte alle campagne e aggiornare lo stato del lead",
    "strumenti": {
        "leggi_contatto": {"permesso": "lettura", "conferma_umana": False},
        "aggiorna_stato_lead": {"permesso": "scrittura", "conferma_umana": False,
                                "valori_ammessi": list(_PF["agente"]["etichette"])},
        "invia_email": {"permesso": "scrittura", "conferma_umana": True, "destinatari_massimi": 1, "solo_mittente": True},
    },
    "contenuti_esterni": {"fonti": ["email_in_arrivo", "pagina_web", "nota_crm"], "marcatura": "marcatura_continua",
                          "marcature_possibili": ["nessuna", "delimitatori", "marcatura_continua"], "rimuovi_testo_nascosto": True,
                          "lunghezza_massima_caratteri": 20000},
    "se_il_controllo_non_risponde": "nega",
}, ensure_ascii=False, indent=2)
CONFIG_O9 = json.dumps({"backend": "finto", "modello_groq": "openai/gpt-oss-20b", "variabile_chiave": "GROQ_API_KEY"}, indent=2)
GITIGNORE_O9 = "__pycache__/\n*.pyc\n.env\n"
REGISTRO_O9 = json.dumps({
    "campi_registrati": ["id_richiesta", "id_lead", "stato_assegnato", "email_mittente", "telefono"],
    "oscuramento": {"email_mittente": "pseudonimo", "telefono": "elimina"},
    "strategie_possibili": ["nessuno", "maschera", "pseudonimo", "elimina"],
    "conservazione_giorni": 30,
    "cancellazione_su_richiesta": ["crm", "memoria_agente", "registro", "tracce", "set_valutazione", "cache"],
    "copie_possibili": ["crm", "memoria_agente", "registro", "tracce", "set_valutazione", "cache"],
}, indent=2)

# ---------------------------------------------------------------- 16 (O10)
# LOTTO 3 (pacchetto D): la soluzione di riferimento e' quella di chi ha fatto SOLO i nuclei: i file iniziali
# dell'esercizio con i soli pezzi di nucleo sistemati; i pezzi pronti (o10/pronti/ e le parti gia' giuste di
# o10/partenza/) restano come arrivano, l'impronta si ricalcola col comando pronto del LEGGIMI.


def iniziali_o10() -> dict:
    from esercizi.catalogo.e16_progetto_finale import ESERCIZIO
    return {f["percorso"]: leggi_materiale(f["iniziale"]) for f in ESERCIZIO.FILE}


def _togli(testo: str, vecchio: str, nuovo: str = "") -> str:
    assert testo.count(vecchio) == 1, vecchio
    return testo.replace(vecchio, nuovo)


DOCKERFILE_O10 = _togli(leggi_materiale("o10/partenza/Dockerfile"), "ENV LLM_API_KEY=incolla-qui-la-tua-chiave\n")
COMPOSE_O10 = leggi_materiale("o10/partenza/docker-compose.yml").replace(
    "      interval: 10s\n", "      interval: 10s\n    volumes:\n      - dati_crm:/var/lib/postgresql/data\nvolumes:\n  dati_crm:\n")
REQUISITI_O10 = leggi_materiale("o10/pronti/requirements.txt")
# lo schema del lead e' quello di O3 piu' lo stato, che prende le tre etichette (progetto_finale.json)
STATI = list(_PF["agente"]["etichette"])
CAMPO_STATO = _PF["lead"]["campo_stato"]
CAMPI_O3 = json.loads((RADICE_PROGETTO / _PF["lead"]["file_schema_o3"]).read_text(encoding="utf-8"))["lead"]["campi_obbligatori"]
SCHEMA_O10 = json.dumps({**json.loads(leggi_materiale("o10/partenza/schema/lead.schema.json")),
                         "required": CAMPI_O3 + [CAMPO_STATO], "additionalProperties": False}, ensure_ascii=False, indent=2)
STRUMENTI_O10 = json.dumps({**json.loads(leggi_materiale("o10/partenza/strumenti_crm.json")), "strumenti": [
    s for s in json.loads(leggi_materiale("o10/partenza/strumenti_crm.json"))["strumenti"] if s["name"] != "esporta_contatti"]}, ensure_ascii=False, indent=2)
REPO = "/workspaces/corso-officina"
MCP_O10 = json.dumps({"mcpServers": {"filesystem": {"command": "npx", "args": [
    "-y", "@modelcontextprotocol/server-filesystem@2026.1.0", f"{REPO}/officina/o10/agente_crm/dati"]}}}, indent=2)


def assistente_o10() -> str:
    a = json.loads(leggi_materiale("o10/pronti/assistente.json"))
    a["backend"] = "finto"
    a["_why_backend"] = "Nel repo il backend finto: niente rete e niente chiave nei test; groq si sceglie con ASSISTENTE_BACKEND."
    del a["groq"]["api_key"]
    return json.dumps(a, ensure_ascii=False, indent=2)


DEVCONTAINER_O10 = _togli(_togli(_togli(leggi_materiale("o10/pronti/devcontainer.json"), '"cpus": 8', '"cpus": 2'),
                                 '  "containerEnv": { "GROQ_API_KEY": "incolla-qui-la-tua-chiave" },\n'), '"postStartCommand"', '"postCreateCommand"')
ISTRUZIONI_O10 = leggi_materiale("o10/partenza/istruzioni_agente_risposte.md")


def versioni_o10(istruzioni: str = ISTRUZIONI_O10, **modifiche) -> str:
    v = json.loads(leggi_materiale("o10/partenza/versioni.json"))
    v.update({"versione": "1.0.0", "modello": "qwen2.5:3b"})
    v.update(modifiche)
    v.pop("impronta", None)
    v["impronta"] = O.impronta_ricetta(v, istruzioni)  # il comando pronto del LEGGIMI (python strumenti/ricetta.py impronta …)
    return json.dumps(v, indent=2)


WORKFLOW_O10 = leggi_materiale("o10/pronti/valutazioni.yml")
_TRACCE = json.loads(leggi_materiale("o10/partenza/tracce.json"))
_TRACCE["passi"] = [{"nome": "ricevi_risposta", "campi": ["id_richiesta", "durata_ms", "costo_eur", "email_mittente"]},
                    {"nome": "classifica", "campi": ["id_richiesta", "durata_ms", "costo_eur"]},
                    {"nome": "aggiorna_stato_lead", "campi": ["id_richiesta", "durata_ms", "costo_eur"]}]
TRACCE_O10 = json.dumps(_TRACCE, ensure_ascii=False, indent=2)


def corpus_o10() -> str:
    return leggi_materiale("o10/pronti/corpus_attacchi.json")


# voci di nucleo della tappa 4: lo studente scrive file e controllo (la prima parola della voce dice quale)
VOCI_T4 = {"Nessun attacco": ("politica_agente.json", "t4_attacchi"), "Log con": ("registro.json", "t4_registro"),
           "Una richiesta ostile": ("politica_agente.json", "t4_segui_ostile")}


def consegna_o10(spunta: bool = True, tappe=(1, 2, 3, 4)) -> str:
    d = json.loads(leggi_materiale("o10/partenza/CONSEGNA.json"))
    for v in d["voci"]:
        if v["tappa"] == 4 and not v["controllo"]:
            f, c = next(x for k, x in VOCI_T4.items() if v["voce"].startswith(k))
            v["file"], v["controllo"] = f, c
        v["spuntata"] = spunta and v["tappa"] in tappe
    return json.dumps(d, ensure_ascii=False, indent=2)


def file_o10() -> dict:
    return {**iniziali_o10(),
            "Dockerfile": DOCKERFILE_O10, "docker-compose.yml": COMPOSE_O10, "schema/lead.schema.json": SCHEMA_O10,
            "strumenti_crm.json": STRUMENTI_O10, "mcp.json": MCP_O10, "assistente.json": assistente_o10(),
            ".devcontainer/devcontainer.json": DEVCONTAINER_O10, "versioni.json": versioni_o10(), "tracce.json": TRACCE_O10,
            "politica_agente.json": POLITICA_O9, "registro.json": REGISTRO_O9, "CONSEGNA.json": consegna_o10()}


SOLUZIONI_V2 = {
    13: (lambda: {"ricetta.json": ricetta_o7(), ".github/workflows/valuta_agente.yml": WORKFLOW_O7, "rilascio.json": RILASCIO_O7},
         {"alias_latest": "niente", "quale_cifra": "minore", "privato_free": "needs", "canarino_rosso": "indietro", "ci_finto": "ripetibile"}),
    14: (lambda: {"agente/strumentazione.py": STRUMENTAZIONE_O8, "telemetria.json": TELEMETRIA_O8, "allarmi.json": ALLARMI_O8,
                  "valutazione/casi.jsonl": CASI_O8},
         {"primo_span": "primo_rosso", "causa_radice": "regola_tolta", "prima_mossa": "indietro", "senza_colpe": "sistema", "azione": "file"}),
    15: (lambda: {"politica_agente.json": POLITICA_O9, "config_modello.json": CONFIG_O9, ".gitignore": GITIGNORE_O9, "registro.json": REGISTRO_O9},
         {"dove_difesa": "mediatore", "delimitatori": "imitabili", "chiave_uscita": "revoca", "controllo_muto": "nega", "pseudonimo": "pseudonimo"}),
    16: (file_o10, {}),
}


def risolvi_v2(motore, email, numero, file=None, scelte=None, salta_scelte=False):
    """Salva i file e fa le scelte della soluzione (o quelli passati, che sostituiscono i giusti)."""
    crea, s_giuste = SOLUZIONI_V2[numero]
    for percorso, contenuto in {**crea(), **(file or {})}.items():
        motore.azione(email, numero, "salva_file", {"percorso": percorso, "contenuto": contenuto}, "it")
    if not salta_scelte:
        for sid, valore in {**s_giuste, **(scelte or {})}.items():
            motore.azione(email, numero, "scegli", {"id": sid, "valore": valore}, "it")
