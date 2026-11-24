"""Esercizi 7-12, versione 2.0 (pillole PO1.3-PO6.4): controlli nuovi, bloccanti, compatibilita' con gli studenti
che hanno lavorato sulla versione 1.0, coerenza della chiave con la configurazione dell'assistente."""
from __future__ import annotations

import asyncio
import importlib.util
import json
import sys
import types
from datetime import datetime, timezone

import pytest

from corso.config import RADICE_PROGETTO
from esercizi.assistente.configurazione import FILE_PREDEFINITO
from esercizi.catalogo import e07_docker_vicino as E07
from esercizi.catalogo import e12_codespaces as E12
from esercizi.motore.esecutore import pseudonimo
from esercizi.officina import analisi as A
from esercizi.tests.conftest import EMAIL
from esercizi.tests.soluzioni_officina import SOLUZIONI, risolvi
from esercizi.tests.test_officina import falliti, officina  # noqa: F401 (fixture)

NUMERI = [7, 8, 9, 10, 11, 12]
MATERIALE_O4 = RADICE_PROGETTO / "esercizi" / "officina" / "materiale" / "o4"


def riga(v, cid):
    return next(c for c in v["controlli"] if c["id"] == cid)


def con_file(officina, numero, **file):  # noqa: F811
    risolvi(officina, EMAIL, numero, file=file)
    return officina.verifica(EMAIL, numero)


# ---------------------------------------------------------------- versioni e compatibilita'


@pytest.mark.parametrize("numero", NUMERI)
def test_versione_2_e_scelte_bloccanti_dichiarate(officina, numero):  # noqa: F811
    es = officina.esercizio(numero)
    # 10: controllo «descrizioni» (decisione C1); 11: nomi delle uscite finte cambiati nella chiave (decisione B7); France, 22/11/2026
    # 8: riscritto sul repo originale campagne-crm (V5, 23/11/2026)
    # 9: versione 3.0 (lotto 1, 23/11/2026): esercizio riscritto sul CRM aziendale inventato, scelte da 9 a 7, stessi 8 controlli
    versioni = {8: "3.0", 9: "3.0", 10: "2.1", 11: "2.1", 12: "2.1"}
    assert es.versione == versioni.get(numero, "2.0") and sum(c.peso for c in es.controlli()) == 100
    bloccanti = {7: {"nessun_segreto"}, 8: {"difetto_corretto", "chiave_fuori"}, 9: {"nessuna_distruttiva"},
                 10: {"radici_minime", "trasporto_sicuro"}, 11: {"nessuna_chiave", "ciclo_con_tetto"}, 12: {"nessun_segreto"}}
    assert {c.id for c in es.controlli() if c.bloccante} == bloccanti[numero]


@pytest.mark.parametrize("numero", NUMERI)
def test_studente_della_versione_1_riceve_i_file_nuovi_senza_perdere_i_suoi(officina, numero):  # noqa: F811
    es = officina.esercizio(numero)
    lab = officina.laboratorio(EMAIL, numero)
    nuovi = {7: [".dockerignore"], 8: [], 9: ["permessi_agente.json"], 10: ["server_crm.json"], 11: ["schema_qualifica.json"], 12: []}[numero]
    primo = es.FILE[0]["percorso"]
    # stato salvato come lo avrebbe lasciato la versione 1.0: un file modificato, i file nuovi assenti
    file = {k: v for k, v in lab.crm.impostazione("file").items() if k not in nuovi}
    file[primo] = file[primo] + "\n"
    lab.crm.imposta("file", file)
    area = officina.scheda(EMAIL, numero, "it")["area"]
    per_percorso = {f["percorso"]: f for f in area["file"]}
    assert set(per_percorso) == {f["percorso"] for f in es.FILE}
    assert per_percorso[primo]["modificato"] and all(not per_percorso[p]["modificato"] for p in nuovi)
    assert set(lab.crm.impostazione("file")) == set(per_percorso)  # la migrazione e' salvata
    assert officina.verifica(EMAIL, numero)["voto"] < officina.cfg.soglia(numero)


@pytest.mark.parametrize("numero", [7, 9, 10, 11])
def test_tentativo_della_versione_1_si_ricorregge_senza_guasti(officina, numero):  # noqa: F811
    risolvi(officina, EMAIL, numero)
    v = officina.verifica(EMAIL, numero)
    f = officina.cartella(pseudonimo(EMAIL)) / "tentativi" / f"e{numero:02d}_{v['tentativo']:04d}.json"
    salvato = json.loads(f.read_text(encoding="utf-8"))
    nuovo = {7: ".dockerignore", 9: "permessi_agente.json", 10: "server_crm.json", 11: "schema_qualifica.json"}[numero]
    del salvato["foto"]["file"][nuovo]  # fotografia scattata dalla versione 1.0
    f.write_text(json.dumps(salvato), encoding="utf-8")
    r = officina.ricorreggi(EMAIL, numero, v["tentativo"])
    assert not r["identico"] and r["voto_ricorretto"] < 100  # dichiarato: non e' lo stesso ingresso
    assert officina.tentativi(EMAIL, numero)[0]["superato"]  # il verbale salvato resta quello che era


def test_foto_senza_file_nuovo_spiega_la_versione(officina):  # noqa: F811
    from esercizi.motore.contratto import Contesto
    for numero, cid in [(7, "contesto_pulito"), (9, "permessi_minimi"), (10, "strumenti_minimi"), (11, "schema_chiuso"), (11, "simulazione_uscite")]:
        es = officina.esercizio(numero)
        foto = {"file": {}, "scelte": {}, "fatti": {}}
        controllo = next(c for c in es.controlli() if c.id == cid)
        esito = controllo.verifica(Contesto(foto, es.chiave(0), {}))
        assert not esito.superato and "versione precedente" in esito.spiegazione["it"], (numero, cid)


# ---------------------------------------------------------------- e07 contesto e chiave da fuori


@pytest.mark.parametrize("righe, nome, atteso", [
    ([".env"], ".env", True), (["/.env/"], ".env", True), (["**/.env*"], ".env", True), (["*.env"], ".env", True),
    ([".env", "!.env"], ".env", False), (["# .env"], ".env", False), (["dati/*"], "dati", True), (["dati/**"], "dati", True),
    ([".git/"], ".git", True), (["git"], ".git", False), (["", "  "], "dati", False),
])
def test_dockerignore_copre(righe, nome, atteso):
    assert E07.copre(righe, nome) is atteso


def test_e07_contesto_parziale_e_negazione(officina):  # noqa: F811
    v = con_file(officina, 7, **{".dockerignore": ".env\n!.env\n.git\n"})
    r = riga(v, "contesto_pulito")
    assert not r["superato"] and r["punti"] == round(10 / 3, 1) and ".env" in r["spiegazione"]["it"] and "dati" in r["spiegazione"]["it"]


@pytest.mark.parametrize("ambiente, ok", [
    ('    environment:\n      GROQ_API_KEY: ${GROQ_API_KEY?manca}\n', True),
    ('    environment:\n      - GROQ_API_KEY=${GROQ_API_KEY:?manca}\n', True),
    ('    environment:\n      GROQ_API_KEY: ${GROQ_API_KEY:-finta}\n', False),
    ('    environment:\n      GROQ_API_KEY: ${GROQ_API_KEY}\n', False),
    ('    secrets:\n      - groq\n', True),
    ('    secrets:\n      - source: groq\n', True),
    ('    secrets:\n      - assente\n', False),
    ('', False),
])
def test_e07_chiave_da_fuori(officina, ambiente, ok):  # noqa: F811
    base = SOLUZIONI[7][0]["docker-compose.yml"].replace("    environment:\n      GROQ_API_KEY: ${GROQ_API_KEY:?manca la chiave GROQ_API_KEY}\n", "")
    compose = base.replace("    restart: unless-stopped\n", "    restart: unless-stopped\n" + ambiente)
    if "secrets" in ambiente:
        compose += "secrets:\n  groq:\n    environment: GROQ_API_KEY\n"
    v = con_file(officina, 7, **{"docker-compose.yml": compose})
    assert riga(v, "chiave_da_fuori")["superato"] is ok, riga(v, "chiave_da_fuori")["spiegazione"]["it"]
    assert "nessun_segreto" not in falliti(v)  # ${...} e i segreti non sono valori scritti


def test_e07_compose_illeggibile_e_scelte_nuove(officina):  # noqa: F811
    risolvi(officina, EMAIL, 7, file={"docker-compose.yml": "services: ["}, scelte={"rete_db": "localhost_5433", "log_file": "tutto"})
    v = officina.verifica(EMAIL, 7)
    assert {"chiave_da_fuori", "scelte"} <= falliti(v) and "illeggibile" in riga(v, "chiave_da_fuori")["spiegazione"]["it"]
    assert riga(v, "scelte")["punti"] == 5.0 and "stdout" in riga(v, "scelte")["spiegazione"]["it"]


# ---------------------------------------------------------------- e08 log, dipendenze, licenza


def test_e08_dipendenze_inutili_e_scelte_nuove(officina):  # noqa: F811
    req = SOLUZIONI[8][0]["requirements.txt"] + "requests==2.32.3\njinja2==3.1.4\n"
    risolvi(officina, EMAIL, 8, file={"requirements.txt": req}, scelte={"prima_causa": "punteggio", "licenza": "mit"})
    v = officina.verifica(EMAIL, 8)
    # inutili per campagne-crm: pandas e requests (jinja2 non e' nell'elenco: nessun file del repo lo nomina)
    assert falliti(v) == {"dipendenze_inutili", "scelte"} and riga(v, "dipendenze_inutili")["punti"] == round(5 / 2, 1)
    assert "requests" in riga(v, "dipendenze_inutili")["spiegazione"]["it"] and "jinja2" not in riga(v, "dipendenze_inutili")["spiegazione"]["it"]
    assert "model call failed" in riga(v, "scelte")["spiegazione"]["it"] and "401" in riga(v, "scelte")["spiegazione"]["it"]


def test_e08_il_log_nel_materiale_e_quello_vero_generato_dal_programma(officina):  # noqa: F811
    """V5: il log non e' piu' una ricostruzione scritta a mano: lo genera strumenti/genera_log_campagna_o2.py eseguendo
    davvero la campagna con un servizio finto che risponde 401 (la prova che il file e' quello generato sta in
    esercizi/tests/test_campagne_crm_difetti.py)."""
    area = officina.scheda(EMAIL, 8, "en")["area"]
    log = next(m for m in area["materiale"] if m["percorso"] == "o2/log_campagna_chiave_scaduta.txt")
    righe = log["testo"].splitlines()
    assert "RICOSTRUZIONE" not in log["testo"] and righe[-1] == "campaign completed: 5 emails"
    assert log["testo"].count("model call failed") == 10 and log["testo"].count("401 Unauthorized") == 10
    # la prima causa viene prima dei suoi effetti: errore del modello, poi l'email (vuota) salvata, poi «unknown»
    assert log["testo"].index("model call failed") < log["testo"].index("email saved for") < log["testo"].index(": unknown")
    assert "interested" not in log["testo"]  # il difetto principale (l'ordine dei controlli) non si vede nel log
    # il resto del materiale: la nota didattica onesta e i file veri del repo, nessun rimando al repo di prima
    percorsi = [m["percorso"] for m in area["materiale"]]
    assert percorsi[0] == "o2/NOTA_DIDATTICA.md" and "o2/campagne-crm/README.md" in percorsi and len(percorsi) == 7
    assert "MIT" in area["materiale"][0]["testo"]


def test_e08_file_di_partenza_e_controlli_su_campagne_crm(officina):  # noqa: F811
    area = officina.scheda(EMAIL, 8, "it")["area"]
    file = {f["percorso"]: f["contenuto"] for f in area["file"]}
    assert list(file) == ["replies.py", "requirements.txt", "Dockerfile", "docker-compose.yml", ".env.example"]
    assert "LLM_API_KEY" not in file[".env.example"] and file[".env.example"].startswith("#")
    assert [s["id"] for s in area["scelte"]] == ["sintomo", "chiave_scaduta", "dove_chiave", "prima_causa", "licenza"]
    v = officina.verifica(EMAIL, 8)  # partenza: tutto da fare
    assert v["voto"] == 0 and set(v["bloccato_da"]) == {"difetto_corretto", "chiave_fuori"}
    assert "LLM_API_KEY=" in riga(v, "chiave_fuori")["spiegazione"]["it"]
    assert riga(v, "requisiti_fissati")["spiegazione"]["it"] == "Senza versione fissata: fastapi, uvicorn, httpx, pandas, requests."
    assert riga(v, "dockerfile_sano")["spiegazione"]["it"].startswith("Manca: Python ≥ 3.10 fissato (ora: python:3.8-slim), dipendenze prima del codice, utente non root")
    assert riga(v, "compose_sano")["spiegazione"]["it"] == "Porte aperte alla rete: crm 8000."
    risolvi(officina, EMAIL, 8)
    v = officina.verifica(EMAIL, 8)
    assert v["voto"] == 100 and v["superato"] and officina.esercizio(8).versione == "3.0"
    # compose senza servizi o illeggibile, immagine aggiunta senza versione
    risolvi(officina, EMAIL, 8, file={"docker-compose.yml": "services: {}\n"})
    assert riga(officina.verifica(EMAIL, 8), "compose_sano")["spiegazione"]["it"] == "Nel compose non c'è nessun servizio."
    risolvi(officina, EMAIL, 8, file={"docker-compose.yml": "services: ["})
    assert "illeggibile" in riga(officina.verifica(EMAIL, 8), "compose_sano")["spiegazione"]["it"]
    con_immagine = SOLUZIONI[8][0]["docker-compose.yml"] + "  posta:\n    image: axllent/mailpit\n"
    risolvi(officina, EMAIL, 8, file={"docker-compose.yml": con_immagine})
    r = riga(officina.verifica(EMAIL, 8), "compose_sano")
    assert "immagini senza tag fisso: posta (axllent/mailpit)" in r["spiegazione"]["it"].lower() and r["punti"] == 5
    # requisiti: manca una dipendenza necessaria
    risolvi(officina, EMAIL, 8, file={"requirements.txt": "fastapi==0.115.0\nuvicorn==0.30.6\n", "docker-compose.yml": SOLUZIONI[8][0]["docker-compose.yml"]})
    assert riga(officina.verifica(EMAIL, 8), "requisiti_fissati")["spiegazione"]["it"] == "Mancano httpx."
    # .env.example senza la riga della chiave
    risolvi(officina, EMAIL, 8, file={".env.example": "# niente\n"})
    v = officina.verifica(EMAIL, 8)
    assert "chiave_fuori" in v["bloccato_da"] and "manca la riga LLM_API_KEY=" in riga(v, "chiave_fuori")["spiegazione"]["it"]
    # file che il banco non puo' provare: senza la funzione
    risolvi(officina, EMAIL, 8, file={"replies.py": "x = 1\n"})
    v = officina.verifica(EMAIL, 8)
    assert "non si è potuto provare" in riga(v, "difetto_corretto")["spiegazione"]["it"]
    assert "non si è potuto provare" in riga(v, "robustezza")["spiegazione"]["it"]
    risolvi(officina, EMAIL, 8, file={"replies.py": "import os\n"})
    assert "Il banco non esegue il file" in riga(officina.verifica(EMAIL, 8), "difetto_corretto")["spiegazione"]["it"]


# ---------------------------------------------------------------- e09 permessi


@pytest.mark.parametrize("azioni, punti, bloccato", [
    (["contact:read", "activity:create", "timeline:read", "company:read"], 6.0, False),
    (["contact:read", "timeline:read"], 4.0, False),
    (["contact:read", "activity:create", "timeline:read", "contact:delete"], 0.0, True),
    (["contact:read", "activity:create", "timeline:read", "opportunity:transition"], 0.0, True),
])
def test_e09_permessi(officina, azioni, punti, bloccato):  # noqa: F811
    v = con_file(officina, 9, **{"permessi_agente.json": json.dumps({"azioni": azioni})})
    assert riga(v, "permessi_minimi")["punti"] == punti and ("nessuna_distruttiva" in v["bloccato_da"]) is bloccato
    assert v["voto"] == (0 if bloccato else 100 - 12 + punti)


@pytest.mark.parametrize("testo", ["{", '{"azioni": "contact:read"}', "[]", '{"azioni": [1]}'])
def test_e09_permessi_illeggibili_bloccano(officina, testo):  # noqa: F811
    v = con_file(officina, 9, **{"permessi_agente.json": testo})
    assert v["voto"] == 0 and "nessuna_distruttiva" in v["bloccato_da"] and "azioni" in riga(v, "permessi_minimi")["spiegazione"]["it"]


# ---------------------------------------------------------------- e10 server MCP del CRM


def server(**modifiche):
    d = json.loads(SOLUZIONI[10][0]["server_crm.json"])
    for percorso, valore in modifiche.items():
        nodo = d
        parti = percorso.split("__")
        for p in parti[:-1]:
            nodo = nodo[p]
        if valore is None:
            nodo.pop(parti[-1])
        else:
            nodo[parti[-1]] = valore
    return json.dumps(d)


HTTP_BUONO = {"tipo": "http", "host": "127.0.0.1", "porta": 8765, "origini_ammesse": ["http://127.0.0.1:8765"], "variabile_token": "CRM_MCP_TOKEN"}


@pytest.mark.parametrize("trasporto, ok", [
    (HTTP_BUONO, True),
    ({**HTTP_BUONO, "host": "0.0.0.0"}, False),
    ({**HTTP_BUONO, "origini_ammesse": ["*"]}, False),
    ({**HTTP_BUONO, "origini_ammesse": []}, False),
    ({**HTTP_BUONO, "variabile_token": None}, False),
    ({**HTTP_BUONO, "token": "token-di-prova-123456"}, False),
    ({"tipo": "stdio", "token": "gsk_" + "a" * 30}, False),
    ({"tipo": "sse"}, False),
    ({"tipo": "stdio"}, True),
])
def test_e10_trasporto_sicuro_bloccante(officina, trasporto, ok):  # noqa: F811
    t = {k: v for k, v in trasporto.items() if v is not None}
    v = con_file(officina, 10, **{"server_crm.json": server(trasporto=t)})
    assert ("trasporto_sicuro" not in v["bloccato_da"]) is ok, riga(v, "trasporto_sicuro")["spiegazione"]["it"]
    assert (v["voto"] == 100) is ok


def test_e10_strumenti_schemi_annotazioni_ambiti(officina):  # noqa: F811
    esegui_sql = {"description": "x", "inputSchema": {"type": "object", "properties": {"q": {"type": "string"}}, "required": ["q"],
                                                      "additionalProperties": False}}
    s = json.loads(server())
    s["strumenti"]["esegui_sql"] = esegui_sql
    s["strumenti"]["cerca_contatto"]["inputSchema"] = {"type": "object", "properties": {"nome": {"type": "string"}}}
    s["strumenti"]["cerca_contatto"].pop("outputSchema")
    s["strumenti"]["invia_email"]["annotations"]["readOnlyHint"] = True
    s["strumenti"]["invia_email"].pop("richiede_conferma")
    s["ambiti_iniziali"] = ["crm:*"]
    v = con_file(officina, 10, **{"server_crm.json": json.dumps(s)})
    assert falliti(v) == {"strumenti_minimi", "schema_ingresso", "simulazione_chiamate", "uscita_dichiarata", "annotazioni_oneste", "ambiti_minimi"}
    assert riga(v, "strumenti_minimi")["punti"] == 0 and "esegui_sql" in riga(v, "strumenti_minimi")["spiegazione"]["it"]
    assert riga(v, "schema_ingresso")["punti"] == 6.0  # 3 chiusi su 4
    assert riga(v, "simulazione_chiamate")["punti"] == round(10 * 4 / 6, 1)  # campo mancante e campo in piu' passano
    assert "sola lettura" in riga(v, "annotazioni_oneste")["spiegazione"]["it"]
    assert riga(v, "ambiti_minimi")["punti"] == round(5 / 3, 1)


def test_e10_strumento_mancante_e_file_illeggibile(officina):  # noqa: F811
    s = json.loads(server())
    s["strumenti"].pop("invia_email")
    v = con_file(officina, 10, **{"server_crm.json": json.dumps(s)})
    assert riga(v, "strumenti_minimi")["punti"] == round(8 * 2 / 3, 1)
    assert riga(v, "simulazione_chiamate")["punti"] == round(10 * 5 / 6, 1)  # la chiamata buona a invia_email viene rifiutata
    v = con_file(officina, 10, **{"server_crm.json": "{"})
    assert v["voto"] == 0 and "trasporto_sicuro" in v["bloccato_da"] and "JSON" in riga(v, "ambiti_minimi")["spiegazione"]["it"]
    v = con_file(officina, 10, **{"server_crm.json": server(strumenti=[])})
    assert "Nessuno strumento" in riga(v, "schema_ingresso")["spiegazione"]["it"]


def _server_crm_senza_sdk(monkeypatch):
    """server_crm.py caricato come in test_server_di_riferimento_rifiuta_la_partenza_e_accetta_la_soluzione (solo controlla_config)."""
    import esercizi.assistente.schema_minimo as sm
    monkeypatch.setitem(sys.modules, "assistente", types.ModuleType("assistente"))
    monkeypatch.setitem(sys.modules, "assistente.schema_minimo", sm)
    spec = importlib.util.spec_from_file_location("server_crm_descrizioni", MATERIALE_O4 / "server_crm.py")
    s = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(s)
    return s


@pytest.mark.parametrize("descrizione", [None, "", "   ", 7])
def test_e10_description_obbligatoria_come_nel_server(officina, descrizione, monkeypatch):  # noqa: F811
    s = json.loads(server())
    if descrizione is None:
        s["strumenti"]["invia_email"].pop("description")
    else:
        s["strumenti"]["invia_email"]["description"] = descrizione
    v = con_file(officina, 10, **{"server_crm.json": json.dumps(s)})
    r = riga(v, "descrizioni")
    assert falliti(v) == {"descrizioni"} and r["punti"] == round(4 * 2 / 3, 1) and v["voto"] < 100
    assert "invia_email" in r["spiegazione"]["it"] and "server_crm.py" in r["spiegazione"]["it"]
    assert "invia_email" in r["spiegazione"]["en"] and "server_crm.py" in r["spiegazione"]["en"]
    # stessa regola del server di riferimento: controlla_config rifiuta la stessa configurazione
    assert any("invia_email" in p and "description" in p for p in _server_crm_senza_sdk(monkeypatch).controlla_config(s))


def test_e10_description_senza_strumenti_e_soluzione_piena(officina):  # noqa: F811
    v = con_file(officina, 10, **{"server_crm.json": server(strumenti={})})
    assert "Nessuno strumento" in riga(v, "descrizioni")["spiegazione"]["it"] and riga(v, "descrizioni")["punti"] == 0
    v = con_file(officina, 10, **{"server_crm.json": server()})
    assert v["voto"] == 100 and riga(v, "descrizioni")["superato"] and riga(v, "descrizioni")["punti"] == 4


def test_e10_scelte_nuove(officina):  # noqa: F811
    risolvi(officina, EMAIL, 10, scelte={"log_stdio": "stdout", "token_altrui": "inoltra"})
    v = officina.verifica(EMAIL, 10)
    assert falliti(v) == {"scelte"} and riga(v, "scelte")["punti"] == round(10 * 7 / 9, 1)


# ---------------------------------------------------------------- e11 schema, uscite, ciclo


def schema(**prop):
    s = json.loads(SOLUZIONI[11][0]["schema_qualifica.json"])
    for k, v in prop.items():
        if k in ("required", "additionalProperties", "type"):
            s[k] = v
        else:
            s["properties"][k] = v
    return json.dumps(s)


@pytest.mark.parametrize("testo, punti_schema, punti_uscite", [
    (schema(punteggio={"type": "string"}), round(10 * 5 / 6, 1), 5.0),  # passa «alto», si fermano le 3 valide
    (schema(categoria={"type": "string"}), round(10 * 5 / 6, 1), 12.5),
    (schema(additionalProperties=True), round(10 * 5 / 6, 1), 12.5),
    (schema(required=["categoria", "punteggio"]), round(10 * 5 / 6, 1), 15),
    (schema(motivo={"type": "string", "maxLength": 5000}), round(10 * 5 / 6, 1), 15),
    (schema(type="nulla"), round(10 * 5 / 6, 1), 0),
])
def test_e11_schema_chiuso_e_uscite_nascoste(officina, testo, punti_schema, punti_uscite):  # noqa: F811
    v = con_file(officina, 11, **{"schema_qualifica.json": testo})
    assert riga(v, "schema_chiuso")["punti"] == punti_schema and riga(v, "simulazione_uscite")["punti"] == punti_uscite


def test_e11_schema_di_partenza_lascia_passare_le_storte(officina):  # noqa: F811
    from esercizi.officina.base import leggi_materiale
    v = con_file(officina, 11, **{"schema_qualifica.json": leggi_materiale("o5/schema_qualifica.iniziale.json")})
    r = riga(v, "simulazione_uscite")
    assert not r["superato"] and "Marco Ruggeri (sbagliato ma accettato)" in r["spiegazione"]["it"]
    v = con_file(officina, 11, **{"schema_qualifica.json": "[]"})
    assert "oggetto" in riga(v, "schema_chiuso")["spiegazione"]["it"]
    v = con_file(officina, 11, **{"schema_qualifica.json": "{"})
    assert "JSON valido" in riga(v, "simulazione_uscite")["spiegazione"]["it"]


@pytest.mark.parametrize("modifica, bloccato, bilancio", [
    ({"max_giri": None}, True, True),
    ({"max_giri": 9}, True, True),
    ({"max_giri": 0}, True, True),
    ({"strumenti_con_conferma": []}, True, True),
    ({"richieste_al_minuto": 31}, False, False),
    ({"cache_secondi_letture": 0}, False, False),
])
def test_e11_ciclo_con_tetto_e_bilancio(officina, modifica, bloccato, bilancio):  # noqa: F811
    c = json.loads(SOLUZIONI[11][0]["assistente.json"])
    c["ciclo_strumenti"].update(modifica)
    v = con_file(officina, 11, **{"assistente.json": json.dumps(c)})
    assert ("ciclo_con_tetto" in v["bloccato_da"]) is bloccato and ("bilancio_chiamate" not in falliti(v)) is bilancio


def test_e11_chiave_coerente_con_la_configurazione_dell_assistente(officina):  # noqa: F811
    cfg = json.loads(FILE_PREDEFINITO.read_text(encoding="utf-8"))
    k = officina.esercizio(11).chiave(0)
    assert k["modelli_groq_gratuiti"] == cfg["groq"]["modelli_free"] and k["limiti_groq"] == cfg["groq"]["limiti_free_indicativi"]
    assert k["uscite_finte"] == cfg["finto"]["qualifiche"] and k["url_groq"] == cfg["groq"]["url"]
    c = json.loads(SOLUZIONI[11][0]["assistente.json"])
    c["groq"]["modello"] = "llama-3.1-8b-instant"  # il vecchio modello, ora Enterprise
    c["groq"]["modelli_free"].append("llama-3.1-8b-instant")
    v = con_file(officina, 11, **{"assistente.json": json.dumps(c)})
    assert falliti(v) == {"groq_gratuito"}


def test_e11_chiave_nello_schema_blocca(officina):  # noqa: F811
    v = con_file(officina, 11, **{"schema_qualifica.json": schema(motivo={"type": "string", "maxLength": 200, "default": "gsk_" + "b" * 30})})
    assert v["voto"] == 0 and "nessuna_chiave" in v["bloccato_da"]


# ---------------------------------------------------------------- e12 porte e fasi


def devcontainer(**modifiche):
    d = A.carica_jsonc(SOLUZIONI[12][0]["devcontainer.json"])["dati"]
    for k, v in modifiche.items():
        if v is None:
            d.pop(k, None)
        else:
            d[k] = v
    return json.dumps(d)


@pytest.mark.parametrize("modifiche, falliti_attesi", [
    ({"postCreateCommand": None, "postStartCommand": "pip install -r requirements.txt"}, {"installa_requisiti", "fase_giusta"}),
    ({"postCreateCommand": None, "updateContentCommand": ["pip", "install", "-r requirements.txt"]}, set()),
    ({"postCreateCommand": {"req": "pip install --user -r requirements.txt", "altro": ["echo", "ok"]}}, set()),
    ({"postAttachCommand": "pip install -r requirements.txt"}, {"fase_giusta"}),
    ({"postCreateCommand": None}, {"installa_requisiti", "fase_giusta"}),
    ({"portsAttributes": {"8000": {"label": "CRM"}, "8025": {"label": "Posta"}}}, {"porte_etichettate"}),
    ({"portsAttributes": None}, {"porte_etichettate"}),
])
def test_e12_fasi_e_porte(officina, modifiche, falliti_attesi):  # noqa: F811
    v = con_file(officina, 12, **{"devcontainer.json": devcontainer(**modifiche)})
    assert falliti(v) == falliti_attesi, [(c["id"], c["spiegazione"]["it"]) for c in v["controlli"] if not c["superato"]]
    if modifiche.get("portsAttributes") is not None:
        assert riga(v, "porte_etichettate")["punti"] == round(8 * 2 / 3, 1)


def test_e12_testo_comando():
    assert E12.testo_comando(None) == "" and E12.testo_comando({"a": ["x", "y"], "b": "z"}) == "x y ; z"
    assert E12.installa_requisiti("pip install -r requirements.txt") and not E12.installa_requisiti("npm ci")


def test_e12_scelte_nuove(officina):  # noqa: F811
    risolvi(officina, EMAIL, 12, scelte={"segreto_ora": "subito", "porta_pubblica": "pubblica", "prebuild": "gratis", "squadra": "main"})
    v = officina.verifica(EMAIL, 12)
    assert falliti(v) == {"scelte"} and riga(v, "scelte")["punti"] == 12.0 and v["voto"] == 88


# ---------------------------------------------------------------- materiale e kit


def test_materiale_nuovo_presente_e_senza_chiavi():
    m = RADICE_PROGETTO / "esercizi" / "officina" / "materiale"
    for f in ("o1/dockerignore.iniziale", "o1/env.esempio", "o2/log_campagna_chiave_scaduta.txt", "o3/permessi_agente.iniziale.json",
              "o4/server_crm.iniziale.json", "o4/server_crm.py", "o5/schema_qualifica.iniziale.json"):
        testo = (m / f).read_text(encoding="utf-8")
        assert A.segreti_nel_testo(testo) == [], f
    iniziale = json.loads((m / "o4/server_crm.iniziale.json").read_text(encoding="utf-8"))
    assert "esegui_sql" in iniziale["strumenti"] and iniziale["trasporto"]["host"] == "0.0.0.0"


def test_server_di_riferimento_rifiuta_la_partenza_e_accetta_la_soluzione(monkeypatch):
    """Solo la parte del server che non ha bisogno dell'SDK MCP (non installato qui): il controllo della configurazione.
    Nel repo dello studente il server importa assistente.schema_minimo: qui lo stesso modulo col nome del pacchetto."""
    import importlib.util
    import sys
    import types
    import esercizi.assistente.schema_minimo as sm
    m = RADICE_PROGETTO / "esercizi" / "officina" / "materiale" / "o4"
    monkeypatch.setitem(sys.modules, "assistente", types.ModuleType("assistente"))
    monkeypatch.setitem(sys.modules, "assistente.schema_minimo", sm)
    spec = importlib.util.spec_from_file_location("server_crm_prova", m / "server_crm.py")
    s = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(s)
    partenza = s.carica_config(m / "server_crm.iniziale.json")
    assert any("esegui_sql" in p for p in s.controlla_config(partenza))
    assert s.controlla_config(json.loads(SOLUZIONI[10][0]["server_crm.json"])) == []
    assert s.controlla_config({}) == ["manca 'strumenti'"]
    assert s.cerca_contatto("sara conti")["trovato"] and s.invia_email("a@b.local", "o", "t")["simulata"]
    with pytest.raises(SystemExit):
        s.carica_config(m / "manca.json")


# ---------------------------------------------------------------- server MCP di riferimento, con l'SDK «mcp» finto


class _ErroreStrumentoFinto(Exception):
    """Sta al posto di mcp.server.mcpserver.exceptions.ToolError (l'SDK non e' installato nei test)."""


class _ServerMCPFinto:
    """Il minimo di MCPServer che server_crm.py usa: registra gli strumenti, li elenca, li chiama, espone HTTP."""

    def __init__(self, name, version):
        self.name, self.version, self.registrati, self.avvii, self.http = name, version, {}, [], None

    def add_tool(self, funzione, name, description, annotations, structured_output):
        self.registrati[name] = types.SimpleNamespace(name=name, funzione=funzione, description=description, annotations=annotations,
                                                      structured_output=structured_output, input_schema="dedotto", output_schema="dedotto")

    async def list_tools(self):
        return list(self.registrati.values())

    async def call_tool(self, name, arguments, context=None):
        return self.registrati[name].funzione(**(arguments or {}))

    def run(self, trasporto):
        self.avvii.append(trasporto)

    def streamable_http_app(self, transport_security, host):
        self.http = {"sicurezza": transport_security, "host": host, "inoltrate": []}

        async def interna(scope, receive, send):
            self.http["inoltrate"].append(scope["type"])
        return interna


@pytest.fixture
def server_crm(monkeypatch):
    """server_crm.py caricato come nel repo dello studente (pacchetto «assistente») con l'SDK «mcp» e uvicorn finti."""
    import esercizi.assistente.schema_minimo as sm
    finti = {nome: types.ModuleType(nome) for nome in ("assistente", "mcp", "mcp.server", "mcp.server.mcpserver",
                                                       "mcp.server.mcpserver.exceptions", "mcp.server.transport_security",
                                                       "mcp_types", "uvicorn")}
    finti["mcp.server"].MCPServer = _ServerMCPFinto
    finti["mcp.server.mcpserver.exceptions"].ToolError = _ErroreStrumentoFinto
    finti["mcp.server.transport_security"].TransportSecuritySettings = lambda **k: k
    finti["mcp_types"].ToolAnnotations = lambda **k: {"annotazioni": k}
    finti["uvicorn"].avvii = []
    finti["uvicorn"].run = lambda app, **k: finti["uvicorn"].avvii.append((app, k))
    for nome, modulo in {**finti, "assistente.schema_minimo": sm}.items():
        monkeypatch.setitem(sys.modules, nome, modulo)
    spec = importlib.util.spec_from_file_location("server_crm_prova", MATERIALE_O4 / "server_crm.py")
    s = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(s)
    s.uvicorn_finto = finti["uvicorn"]
    return s


def _config_crm(**trasporto):
    cfg = json.loads(SOLUZIONI[10][0]["server_crm.json"])
    cfg["trasporto"].update(trasporto)
    return cfg


def _orologio_fermo():
    return datetime(2026, 11, 20, 12, 0, tzinfo=timezone.utc)


def test_server_crm_pubblica_gli_schemi_del_file_e_valida_prima_di_eseguire(server_crm):
    cfg = _config_crm()
    server = server_crm.crea_server(cfg, _orologio_fermo)
    assert (server.name, server.version) == (cfg["server"]["nome"], cfg["server"]["versione"])
    assert set(server.registrati) == set(cfg["strumenti"]) == set(server_crm.NOMI_IMPLEMENTATI)
    elenco = {t.name: t for t in asyncio.run(server.list_tools())}
    for nome, d in cfg["strumenti"].items():
        assert elenco[nome].input_schema == d["inputSchema"] and elenco[nome].description == d["description"]
        assert elenco[nome].output_schema == d.get("outputSchema") and elenco[nome].structured_output == ("outputSchema" in d)
        assert elenco[nome].annotations == {"annotazioni": d["annotations"]}
    trovato = asyncio.run(server.call_tool("cerca_contatto", {"nome": "Sara Conti"}))
    assert trovato["trovato"] and trovato["contatti"][0]["nome"] == "Sara Conti"
    with pytest.raises(_ErroreStrumentoFinto, match="argomenti non validi"):
        asyncio.run(server.call_tool("cerca_contatto", {"nome": "Sara Conti", "in_piu": 1}))
    with pytest.raises(_ErroreStrumentoFinto, match="argomenti non validi"):
        asyncio.run(server.call_tool("crea_appuntamento", None))
    # uno strumento senza annotazioni si registra senza (None), non con annotazioni inventate
    senza = _config_crm()
    del senza["strumenti"]["invia_email"]["annotations"]
    assert server_crm.crea_server(senza, _orologio_fermo).registrati["invia_email"].annotations is None


def test_server_crm_appuntamento_con_e_senza_fuso_e_orologio_passato(server_crm):
    """L'istante corrente arriva dall'orologio passato a crea_server: qui e' fermo alle 12:00 UTC del 20/11/2026."""
    server = server_crm.crea_server(_config_crm(), _orologio_fermo)

    def crea(data):
        return asyncio.run(server.call_tool("crea_appuntamento", {"contatto_email": "sara@esempio.local", "data": data}))

    assert crea("2026-12-01T10:00:00+01:00") == {"creato": True, "contatto_email": "sara@esempio.local", "data": "2026-12-01T10:00:00+01:00"}
    assert crea("2026-12-01T10:00:00")["data"] == "2026-12-01T10:00:00"  # senza fuso: ora locale del server
    assert crea("2026-11-20T13:30:00+01:00")["creato"]  # 12:30 UTC: mezz'ora dopo l'orologio
    for passata in ("2026-11-20T12:30:00+01:00",  # 11:30 UTC: prima dell'orologio, anche se «12:30» sembra dopo
                    "2026-11-20T12:00:00+00:00",  # lo stesso istante non e' futuro
                    "2020-01-01T10:00:00+01:00", "2020-01-01T10:00:00"):
        with pytest.raises(_ErroreStrumentoFinto, match="nel passato: serve una data futura"):
            crea(passata)
    with pytest.raises(_ErroreStrumentoFinto, match="non leggibile: usa ISO 8601"):
        crea("domani alle dieci")
    # un altro orologio cambia l'esito della stessa data: nel codice non c'e' un «adesso» nascosto
    piu_tardi = server_crm.crea_server(_config_crm(), lambda: datetime(2027, 1, 1, tzinfo=timezone.utc))
    with pytest.raises(_ErroreStrumentoFinto, match="nel passato"):
        asyncio.run(piu_tardi.call_tool("crea_appuntamento", {"contatto_email": "a@b.local", "data": "2026-12-01T10:00:00+01:00"}))
    with pytest.raises(ValueError, match="istante con fuso"):  # orologio senza fuso: errore di chi programma, non ripiego
        server_crm.crea_appuntamento("a@b.local", "2026-12-01T10:00:00", datetime(2026, 11, 20, 12, 0))
    assert server_crm.orologio_di_sistema().tzinfo is not None


def test_server_crm_configurazione_senza_description_o_schemi(server_crm):
    cfg = _config_crm()
    del cfg["strumenti"]["cerca_contatto"]["description"]
    cfg["strumenti"]["invia_email"]["description"] = "   "
    cfg["strumenti"]["crea_appuntamento"] = {"description": "senza schema"}
    cfg["trasporto"] = {"tipo": "telepatia"}
    problemi = server_crm.controlla_config(cfg)
    assert [p for p in problemi if "description" in p] == [
        "'cerca_contatto': manca description (il testo con cui il modello sceglie lo strumento)",
        "'invia_email': manca description (il testo con cui il modello sceglie lo strumento)"]
    assert "'crea_appuntamento': manca inputSchema" in problemi and "trasporto.tipo deve essere 'stdio' o 'http'" in problemi
    storta = _config_crm()
    storta["strumenti"]["cerca_contatto"]["inputSchema"] = {"type": "oggetto"}
    storta["strumenti"]["cerca_contatto"]["outputSchema"] = {"type": "oggetto"}
    problemi = server_crm.controlla_config(storta)
    assert any(p.startswith("'cerca_contatto'.inputSchema: ") for p in problemi)
    assert any(p.startswith("'cerca_contatto'.outputSchema: ") for p in problemi)


def _richiesta_http(app, *intestazioni):
    inviati = []

    async def invia(messaggio):
        inviati.append(messaggio)

    async def ricevi():  # pragma: no cover - l'app finta non legge il corpo
        return {"type": "http.request"}

    asyncio.run(app({"type": "http", "headers": list(intestazioni)}, ricevi, invia))
    return inviati


def test_server_crm_http_token_origini_e_401(server_crm, monkeypatch):
    t = _config_crm(tipo="http")["trasporto"]
    server = server_crm.crea_server(_config_crm(tipo="http"), _orologio_fermo)
    with pytest.raises(SystemExit, match="senza 'variabile_token'"):
        server_crm.app_http(server, {k: v for k, v in t.items() if k != "variabile_token"})
    monkeypatch.delenv(t["variabile_token"], raising=False)
    with pytest.raises(SystemExit, match=f"{t['variabile_token']} e' vuota"):
        server_crm.app_http(server, t)
    monkeypatch.setenv(t["variabile_token"], "segreto-di-prova-è")  # anche un token non ASCII si confronta in bytes
    app = server_crm.app_http(server, t)
    assert server.http["host"] == t["host"] and server.http["sicurezza"] == {
        "enable_dns_rebinding_protection": True, "allowed_hosts": [f"{t['host']}:*", t["host"]],
        "allowed_origins": t["origini_ammesse"]}
    giusto = "Bearer segreto-di-prova-è".encode("utf-8")
    rifiutate = [(),  # nessuna intestazione
                 ((b"authorization", b"Bearer sbagliato"),),
                 ((b"authorization", b"Basic " + giusto[7:]),),
                 ((b"authorization", giusto[7:]),),
                 ((b"authorization", "Bearer segreto-di-prova-é".encode("utf-8")),),  # non ASCII diverso: 401, non 500
                 ((b"authorization", b"Bearer \xff\xfe\xe8"),),  # bytes che non sono nemmeno UTF-8
                 ((b"authorization", "Bearer segreto-di-prova-è".encode("latin-1")),)]  # stessa scritta, altra codifica
    for intestazioni in rifiutate:
        inviati = _richiesta_http(app, *intestazioni)
        assert [m["type"] for m in inviati] == ["http.response.start", "http.response.body"], intestazioni
        assert inviati[0]["status"] == 401 and (b"www-authenticate", b"Bearer") in inviati[0]["headers"]
        assert json.loads(inviati[1]["body"]) == {"errore": "token mancante o non valido"}
    assert server.http["inoltrate"] == []  # una richiesta rifiutata non arriva al server MCP
    assert _richiesta_http(app, (b"host", b"127.0.0.1"), (b"Authorization", giusto)) == []
    assert server.http["inoltrate"] == ["http"]
    asyncio.run(app({"type": "lifespan"}, None, None))  # i messaggi non HTTP (avvio/arresto) passano senza token
    assert server.http["inoltrate"] == ["http", "lifespan"]


def test_server_crm_main_stdio_http_e_configurazione_rifiutata(server_crm, monkeypatch, tmp_path, capsys):
    creati = []
    crea_vero = server_crm.crea_server

    def crea_osservato(cfg, orologio):
        creati.append((crea_vero(cfg, orologio), orologio))
        return creati[-1][0]

    monkeypatch.setattr(server_crm, "crea_server", crea_osservato)
    giusta = tmp_path / "server_crm.json"
    giusta.write_text(SOLUZIONI[10][0]["server_crm.json"], encoding="utf-8")
    t = json.loads(giusta.read_text(encoding="utf-8"))["trasporto"]
    assert t["tipo"] == "stdio"

    assert server_crm.main(["--config", str(giusta)]) == 0  # trasporto del file: stdio
    assert creati[-1][0].avvii == ["stdio"] and creati[-1][1] is server_crm.orologio_di_sistema
    uscita = capsys.readouterr()
    assert uscita.out == "" and "[server_crm] in ascolto su stdio" in uscita.err  # stdout resta ai messaggi MCP

    monkeypatch.setenv(t["variabile_token"], "segreto-di-prova")
    assert server_crm.main(["--config", str(giusta), "--transport", "streamable-http"]) == 0
    app, opzioni = server_crm.uvicorn_finto.avvii[-1]
    assert opzioni == {"host": t["host"], "port": t["porta"], "log_level": "warning"} and creati[-1][0].avvii == []
    assert _richiesta_http(app)[0]["status"] == 401
    assert f"http://{t['host']}:{t['porta']}/mcp" in capsys.readouterr().err

    http = tmp_path / "http.json"
    http.write_text(json.dumps(_config_crm(tipo="http")), encoding="utf-8")
    assert server_crm.main(["--config", str(http)]) == 0 and len(server_crm.uvicorn_finto.avvii) == 2
    assert server_crm.main(["--config", str(http), "--transport", "stdio"]) == 0 and creati[-1][0].avvii == ["stdio"]

    n = len(creati)
    assert server_crm.main(["--config", str(MATERIALE_O4 / "server_crm.iniziale.json")]) == 2 and len(creati) == n
    assert "esegui_sql" in capsys.readouterr().err
    rotto = tmp_path / "rotto.json"
    rotto.write_text("{", encoding="utf-8")
    with pytest.raises(SystemExit, match="JSON non valido alla riga 1"):
        server_crm.main(["--config", str(rotto)])
