"""Soluzioni di riferimento degli esercizi dell'Officina (7-12), applicate con le STESSE azioni del browser."""
from __future__ import annotations

import json
import shutil
import tempfile
from pathlib import Path

from corso.config import RADICE_PROGETTO

from esercizi.tests.correzioni_campagne_crm import correggi

DOCKERFILE_O1 = """FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd --create-home officina && mkdir -p /app/dati && chown -R officina /app/dati
USER officina
EXPOSE 8000
HEALTHCHECK CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/salute')"
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
"""
COMPOSE_O1 = """services:
  crm:
    build: .
    ports:
      - "127.0.0.1:8000:8000"
    volumes:
      - dati_crm:/app/dati
    environment:
      GROQ_API_KEY: ${GROQ_API_KEY:?manca la chiave GROQ_API_KEY}
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/salute')"]
      interval: 30s
    restart: unless-stopped
volumes:
  dati_crm:
"""
DOCKERIGNORE_O1 = """# Fuori dal contesto di build: segreti, storia di git, dati locali, cache
.env
.git
dati/
__pycache__/
"""
# O2 (esercizio 8, V5): la soluzione di riferimento NON e' scritta qui: e' il repo campagne-crm corretto dalle
# funzioni della specifica (esercizi/tests/correzioni_campagne_crm.py), le stesse che dimostrano i difetti.
_CFG_O2 = json.loads((RADICE_PROGETTO / "esercizi/config/campagne_crm.json").read_text(encoding="utf-8"))
_REPO_O2 = RADICE_PROGETTO / _CFG_O2["percorsi"]["materiale_o2"] / _CFG_O2["percorsi"]["repo"]
FILE_REPLIES = _CFG_O2["banco"]["file"]


def _repo_o2_corretto(difetti=None) -> dict:
    """I file di una copia temporanea di campagne-crm dopo le correzioni indicate (tutte, se non si dice quali)."""
    with tempfile.TemporaryDirectory() as t:
        copia = Path(t) / _REPO_O2.name
        shutil.copytree(_REPO_O2, copia, ignore=shutil.ignore_patterns(*_CFG_O2["file_del_repo"]["cartelle_generate"]))
        correggi(copia, _CFG_O2, difetti)
        return {f.relative_to(copia).as_posix(): f.read_text(encoding="utf-8") for f in sorted(copia.rglob("*")) if f.is_file()}


_O2 = _repo_o2_corretto()
REPLIES_ORIGINALE = (_REPO_O2 / FILE_REPLIES).read_text(encoding="utf-8")
REPLIES_GIUSTO = _O2[FILE_REPLIES]
_VECCHIO_IF = '''    if "interested" in label:
        return "interested"
    elif "not interested" in label:
        return "not interested"'''
_SOLO_ORDINE = '''    if "not interested" in label:
        return "not interested"
    elif "interested" in label:
        return "interested"'''
assert REPLIES_ORIGINALE.count(_VECCHIO_IF) == 1
REPLIES_SOLO_ORDINE = REPLIES_ORIGINALE.replace(_VECCHIO_IF, _SOLO_ORDINE)  # corretto l'ordine, non maiuscole e spazi
REQUISITI_O2, DOCKERFILE_O2, COMPOSE_O2, ENV_O2 = _O2["requirements.txt"], _O2["Dockerfile"], _O2["docker-compose.yml"], _O2[".env.example"]
# tappa 1 dell'esercizio 16: stesso file, stesso banco
CLASSIFICATORE_ORIGINALE, CLASSIFICATORE_GIUSTO = REPLIES_ORIGINALE, REPLIES_GIUSTO
SCHEMA_O3 = json.dumps({
    "$schema": "http://json-schema.org/draft-07/schema#",
    "$id": "https://officina.local/schemas/lead-create-request.schema.json",
    "title": "LeadCreateRequest", "description": "Richiesta di creazione di un lead.", "type": "object",
    "required": ["nome", "email", "azienda"],
    "properties": {"nome": {"type": "string", "minLength": 1, "maxLength": 255},
                   "email": {"type": "string", "format": "email"},
                   "azienda": {"type": "string", "minLength": 1, "maxLength": 255},
                   "ruolo": {"type": "string", "maxLength": 100}},
    "additionalProperties": False}, indent=2)
REPO = "/workspaces/corso-officina"
MCP_O4 = json.dumps({"mcpServers": {
    "filesystem": {"command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem@2026.1.0", f"{REPO}/officina/o4/dati"]},
    "fetch": {"command": "uvx", "args": ["mcp-server-fetch==2026.1.0"]},
    "memory": {"command": "npx", "args": ["-y", "@modelcontextprotocol/server-memory@2026.1.0"],
               "env": {"MEMORY_FILE_PATH": f"{REPO}/officina/o4/memoria/memoria.jsonl"}}}}, indent=2)
SERVER_CRM_O4 = json.dumps({'_why': "Server MCP del CRM dell'Officina: solo i tre strumenti che servono, schemi chiusi, annotazioni oneste, stdio "
             '(HTTP solo su 127.0.0.1 con origini elencate e token dalla variabile), ambiti minimi.',
     'server': {'nome': 'crm-officina', 'versione': '1.0.0'},
     'strumenti': {'cerca_contatto': {'description': 'Cerca un contatto del CRM per nome e cognome.',
                                      'inputSchema': {'type': 'object',
                                                      'properties': {'nome': {'type': 'string',
                                                                              'minLength': 3,
                                                                              'maxLength': 80}},
                                                      'required': ['nome'],
                                                      'additionalProperties': False},
                                      'outputSchema': {'type': 'object',
                                                       'properties': {'trovato': {'type': 'boolean'},
                                                                      'contatti': {'type': 'array',
                                                                                   'items': {'type': 'object',
                                                                                             'properties': {'nome': {'type': 'string'},
                                                                                                            'email': {'type': 'string'},
                                                                                                            'azienda': {'type': 'string'}},
                                                                                             'required': ['nome',
                                                                                                          'email',
                                                                                                          'azienda'],
                                                                                             'additionalProperties': False}}},
                                                       'required': ['trovato', 'contatti'],
                                                       'additionalProperties': False},
                                      'annotations': {'readOnlyHint': True,
                                                      'destructiveHint': False,
                                                      'idempotentHint': True,
                                                      'openWorldHint': False},
                                      'richiede_conferma': False,
                                      'ambito': 'crm:leggi'},
                   'crea_appuntamento': {'description': 'Crea un appuntamento con un contatto (data e ora ISO 8601, nel '
                                                        'futuro).',
                                         'inputSchema': {'type': 'object',
                                                         'properties': {'contatto_email': {'type': 'string', 'maxLength': 120},
                                                                        'data': {'type': 'string', 'maxLength': 25}},
                                                         'required': ['contatto_email', 'data'],
                                                         'additionalProperties': False},
                                         'annotations': {'readOnlyHint': False,
                                                         'destructiveHint': False,
                                                         'idempotentHint': False,
                                                         'openWorldHint': False},
                                         'richiede_conferma': True,
                                         'ambito': 'crm:scrivi'},
                   'invia_email': {'description': "Invia un'email a un contatto (nel server di riferimento: simulata).",
                                   'inputSchema': {'type': 'object',
                                                   'properties': {'a': {'type': 'string', 'maxLength': 120},
                                                                  'oggetto': {'type': 'string', 'maxLength': 120},
                                                                  'testo': {'type': 'string', 'maxLength': 2000}},
                                                   'required': ['a', 'oggetto', 'testo'],
                                                   'additionalProperties': False},
                                   'annotations': {'readOnlyHint': False,
                                                   'destructiveHint': False,
                                                   'idempotentHint': False,
                                                   'openWorldHint': True},
                                   'richiede_conferma': True,
                                   'ambito': 'crm:scrivi'}},
     'trasporto': {'tipo': 'stdio',
                   'host': '127.0.0.1',
                   'porta': 8765,
                   'origini_ammesse': ['http://127.0.0.1:8765'],
                   'variabile_token': 'CRM_MCP_TOKEN'},
     'ambiti_iniziali': ['crm:leggi'],
     'ambiti_su_richiesta': ['crm:scrivi']}, ensure_ascii=False, indent=2)
PERMESSI_O3 = json.dumps({"soggetto": "agente-qualificazione", "internalUser": True,
                          "azioni": ["contact:read", "activity:create", "timeline:read"]}, indent=2)
ASSISTENTE_O5 = (RADICE_PROGETTO / "esercizi/assistente/assistente.json").read_text(encoding="utf-8")
SCHEMA_O5 = (RADICE_PROGETTO / "esercizi/assistente/schema_qualifica.json").read_text(encoding="utf-8")
DEVCONTAINER_O6 = (RADICE_PROGETTO / "strumenti/codespaces/devcontainer.json").read_text(encoding="utf-8")

SOLUZIONI = {
    7: ({"Dockerfile": DOCKERFILE_O1, "docker-compose.yml": COMPOSE_O1, ".dockerignore": DOCKERIGNORE_O1},
        {"dati_senza_volume": "zero", "cambio_codice": "dalla_copia_codice", "rete_db": "db_5432", "log_file": "poco"}),
    8: ({FILE_REPLIES: REPLIES_GIUSTO, "requirements.txt": REQUISITI_O2, "Dockerfile": DOCKERFILE_O2,
         "docker-compose.yml": COMPOSE_O2, ".env.example": ENV_O2},
        {"sintomo": "ordine_controlli", "chiave_scaduta": "silenzio", "dove_chiave": "segreto", "prima_causa": "chiamata_modello",
         "licenza": "studio"}),
    9: ({"lead-create-request.schema.json": SCHEMA_O3, "permessi_agente.json": PERMESSI_O3},
        {"dominio": "assicurazioni", "forma": "monolite_modulare", "autorizzazione": "server_abac", "audit": "append_only",
         "mcp": "secondaria", "agents": "generico", "campo_extra": "rifiutata", "webhook_doppio": "ignora", "firma": "hmac_costante"}),
    10: ({"mcp.json": MCP_O4, "server_crm.json": SERVER_CRM_O4},
         {"quali_cartelle": "list_allowed_directories", "sola_lettura": "sparisce", "memoria_default": "node_modules",
          "pagina_ostile": "dato", "metadati": "rifiuta", "log_stdio": "stderr", "errore_data": "is_error",
          "token_altrui": "rifiuta", "ascolto_locale": "loopback"}),
    11: ({"assistente.json": ASSISTENTE_O5, "schema_qualifica.json": SCHEMA_O5},
         {"chiave_assente": "errore_parlante", "limite_429": "dire_e_attendere", "perche_finto": "riproducibile",
          "argomenti_groq": "stringa", "uscita_storta": "errore", "conto_chiamate": "40"}),
    12: ({"devcontainer.json": DEVCONTAINER_O6},
         {"ore_2core": "60", "fermo": "spazio", "dove_segreto": "segreti_profilo", "quota_finita": "si_ferma",
          "segreto_ora": "riavvio", "porta_pubblica": "org_o_share", "prebuild": "no_misura", "squadra": "rami"}),
}


def risolvi(motore, email, numero, file=None, scelte=None, salta_scelte=False):
    """Salva i file e fa le scelte della soluzione (o quelli passati, che sostituiscono i giusti)."""
    f_giusti, s_giuste = SOLUZIONI[numero]
    for percorso, contenuto in {**f_giusti, **(file or {})}.items():
        motore.azione(email, numero, "salva_file", {"percorso": percorso, "contenuto": contenuto}, "it")
    if not salta_scelte:
        for sid, valore in {**s_giuste, **(scelte or {})}.items():
            motore.azione(email, numero, "scegli", {"id": sid, "valore": valore}, "it")
