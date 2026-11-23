"""R1 di France (23/11/2026): gli studenti non vedono MAI le fonti su cui poggia il corso.

- Il server toglie le citazioni di fonte («[REPO-PATOWARI]», «[WP3 p.12; STG p.14]») da OGNI risposta JSON delle rotte
  /api/ (corso/fonti_studente.py, config fonti_studente), con spazi e punteggiatura a posto; i dati non cambiano.
- La pagina «Bibliografia» non esiste per lo studente (presentazione.bibliografia.visibile = false): niente voce, 404.
- Lo strumento interno strumenti/elenco_fonti.py continua a funzionare.
La prova generale scorre le rotte usate dalla shell, nei due livelli e nelle due lingue.
"""
from __future__ import annotations

import copy
import json
import re
import subprocess
import sys

import pytest
from fastapi.testclient import TestClient

from conftest import EMAIL, config_da
from corso.app import crea_app
from corso.config import RADICE_PROGETTO
from corso.errori import ErroreConfigurazione
from corso.fonti_studente import Ripulitore, registro_sigle, _da_note, _da_registro_md

LINGUE = ("it", "en")
FILE_CONFIG = RADICE_PROGETTO / "config" / "piattaforma.json"


def _dati_veri() -> dict:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))


# Nomi propri che sono anche titoli di bibliografia e che oggi stanno ancora nei testi di O2: li riscrive il cantiere
# dell'anello 2 (R2 di France: il repo adottato si sostituisce con un artefatto originale). Non e' compito di questa
# prova: quando il cantiere O2 li toglie, la voce va tolta anche da qui.
TITOLI_IN_RISCRITTURA_O2 = {"AI-Enhanced-Sales-Campaign-CRM"}


def _nuova_app(cartella):
    app = crea_app(config_da(_dati_veri()), cartella_stato=cartella / "stato")
    c = TestClient(app)
    codice = _dati_veri()["account"]["codici_stub"][0]
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": codice}).status_code == 200
    return app, c


@pytest.fixture(scope="module")
def app_vera(tmp_path_factory):
    """App con la config vera (alpha: le pillole chiuse si aprono per il collaudo, cosi' si leggono tutte)."""
    cartella = tmp_path_factory.mktemp("fonti")
    app = crea_app(config_da(_dati_veri()), cartella_stato=cartella / "stato")
    c = TestClient(app)
    codice = _dati_veri()["account"]["codici_stub"][0]
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": codice}).status_code == 200
    return app, c


# ---------------------------------------------------------------- il ripulitore


@pytest.mark.parametrize("prima, dopo", [
    ("Il repo promette un CRM completo [REPO-PATOWARI].", "Il repo promette un CRM completo."),
    ("Testo [WP3 p.12-13; STG p.14], poi.", "Testo, poi."),
    ("x [NB1b celle 59-60].", "x."),
    ("[OAI] Frase.", "Frase."),
    ("Prima ([R11]) dopo", "Prima dopo"),
    ("Riga di log  con due spazi [DOCKER-DOC]", "Riga di log  con due spazi"),
])
def test_toglie_le_citazioni_e_sistema_la_punteggiatura(prima, dopo):
    r = Ripulitore({"REPO-PATOWARI", "WP3", "STG", "NB1b", "OAI", "R11", "DOCKER-DOC"})
    assert r.testo(prima) == dopo


@pytest.mark.parametrize("testo", ["Nome [EMAIL] e [Errno 111]", "[MASCHERATO]", "[50, 100]", "regex [A-Za-z0-9_]", "[R11 e altro testo]"])
def test_i_segnaposto_dei_contenuti_restano(testo):
    r = Ripulitore({"R11", "OAI"})
    assert r.testo(testo) == testo


def test_struttura_e_corpo_json_ripuliti_senza_toccare_il_resto():
    r = Ripulitore({"PY-DOC"})
    dati = {"a": ["ok [PY-DOC].", 3, None], "b": {"c": "niente da fare"}}
    assert r.struttura(dati) == {"a": ["ok.", 3, None], "b": {"c": "niente da fare"}}
    corpo = json.dumps({"x": "niente"}).encode()
    assert r.corpo_json(corpo) is corpo


def test_registro_dalle_tre_fonti(cfg):
    md = "| Voce | Sigle | URL |\n|---|---|---|\n| a | AAA-DOC, BBB-X | u |\n\ntesto\n"
    assert _da_registro_md(md) == {"AAA-DOC", "BBB-X"}
    assert _da_note("Sigla nelle fonti del corso: WP1, [G1]", "Sigla nelle fonti del corso:") == {"WP1", "G1"}
    assert _da_note("Sigla nelle fonti del corso: NB1a-NB2b", "Sigla nelle fonti del corso:") == {"NB1a", "NB1b", "NB2a", "NB2b"}
    assert _da_note("Sigla nelle fonti del corso: GDPR-UE (livello 2)", "Sigla nelle fonti del corso:") == {"GDPR-UE"}
    from corso.catalogo import Catalogo
    sigle = registro_sigle(cfg, [Catalogo(cfg).corso])
    assert {"R15", "OAI", "NB2a", "DOCKER-DOC", "PY-DOC", "GH-LICENZE"} <= sigle  # campo fonti, note, registro md
    assert not {"EMAIL", "NOME", "MASCHERATO", "ID"} & sigle


def test_registro_assente_ferma(dati_config, tmp_path):
    dati = copy.deepcopy(dati_config)
    dati["fonti_studente"]["registro_indirizzi"] = "docs/non_esiste.md"
    with pytest.raises(ErroreConfigurazione, match="registro_indirizzi"):
        crea_app(config_da(dati), cartella_stato=tmp_path / "s")


# ---------------------------------------------------------------- la prova generale sulle rotte della shell


def _testi(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, list):
        for v in x:
            yield from _testi(v)
    elif isinstance(x, dict):
        for v in x.values():
            yield from _testi(v)


def _chiavi(x) -> set[str]:
    if isinstance(x, dict):
        return set(x) | {k for v in x.values() for k in _chiavi(v)}
    if isinstance(x, list):
        return {k for v in x for k in _chiavi(v)}
    return set()


def _risposte_della_shell(c: TestClient, base: str, lingua: str, con_cornice: bool) -> list[tuple[str, object]]:
    """Le rotte che la shell chiama (webapp/app.js), con ogni pillola, una domanda, il riscontro, rivedi e riepilogo."""
    q = f"lingua={lingua}"
    raccolte: list[tuple[str, object]] = []

    def prendi(metodo: str, url: str, **kw):
        r = c.request(metodo, url, **kw)
        if r.status_code == 200 and "application/json" in r.headers.get("content-type", ""):
            raccolte.append((f"{metodo} {url}", r.json()))
            return r.json()
        return None

    for url in (f"/api/interfaccia?{q}", "/api/presentazione", f"/api/livelli?{q}", f"{base}/stato?{q}", "/api/debriefing"):
        prendi("GET", url)
    if con_cornice:
        prendi("GET", f"{base}/cornice?{q}")
    percorso = prendi("GET", f"{base}/percorso?{q}")
    assert percorso, f"{base}/percorso non risponde"
    for a in percorso["anelli"]:
        for s in a["spicchi"]:
            pid = s["pillola"]
            contenuto = prendi("GET", f"{base}/pillole/{pid}?{q}")
            if contenuto and contenuto.get("esercizio_guidato"):
                prendi("GET", f"{base}/guidati/{contenuto['esercizio_guidato']}?{q}")
            if not s["erogabile"]:
                continue
            prendi("POST", f"{base}/spicchi/{pid}/inizia")
            prendi("GET", f"{base}/spicchi/{pid}/domanda?{q}")
            prendi("POST", f"{base}/risposta?{q}", json={"posizione": 1})
            prendi("GET", f"{base}/spicchi/{pid}/rivedi/0?{q}")
            prendi("GET", f"{base}/spicchi/{pid}/riepilogo?{q}")
    esercizi = prendi("GET", f"{base}/esercizi?{q}")
    for e in (esercizi or {}).get("esercizi", []):
        if "numero" in e:
            prendi("GET", f"{base}/esercizi/{e['numero']}?{q}")
    return raccolte


@pytest.mark.parametrize("lingua", LINGUE)
def test_nessuna_risposta_della_shell_contiene_fonti_o_bibliografia(tmp_path, lingua):
    app, c = _nuova_app(tmp_path)  # uno studente nuovo per lingua: ogni pillola si inizia davvero
    rip: Ripulitore = app.state.ripulitore
    sigle_distintive = sorted(s for s in rip.sigle if "-" in s)  # quelle che non possono essere parole comuni
    titoli = [o["titolo"] for o in json.loads((RADICE_PROGETTO / "dati" / "bibliografia.json").read_text(encoding="utf-8"))["opere"]
              if isinstance(o.get("titolo"), str) and len(o["titolo"]) >= 25 and o["titolo"] not in TITOLI_IN_RISCRITTURA_O2]
    assert titoli, "la bibliografia vera deve esserci (altrimenti la prova sulle voci non prova niente)"
    raccolte = _risposte_della_shell(c, "/api", lingua, con_cornice=False) + \
        _risposte_della_shell(c, "/api/officina", lingua, con_cornice=True)
    # tutte le pillole dei due livelli sono state lette, e anche domande, riscontri ed esercizi
    n_pillole = sum(len(a["spicchi"]) for base in ("/api", "/api/officina") for a in c.get(f"{base}/percorso?lingua={lingua}").json()["anelli"])
    lette = [r for r, _ in raccolte if "/pillole/" in r]
    assert len(lette) == n_pillole, (len(lette), n_pillole)
    for pezzo in ("/domanda", "/risposta", "/esercizi", "/cornice", "/guidati/"):
        assert any(pezzo in r for r, _ in raccolte), f"nessuna risposta {pezzo}"
    errori = []
    for rotta, dati in raccolte:
        if "opere" in _chiavi(dati):
            errori.append(f"{rotta}: voci di bibliografia")
        for t in _testi(dati):
            for m in re.finditer(r"\[([^\[\]\n]{1,200})\]", t):
                if rip._e_citazione(m.group(1)):
                    errori.append(f"{rotta}: citazione «{m.group(0)}» in «{t[:80]}»")
            for s in sigle_distintive:
                if re.search(rf"(?<![\w-]){re.escape(s)}(?![\w-])", t):
                    errori.append(f"{rotta}: sigla {s} in «{t[:80]}»")
            for titolo in titoli:
                if titolo in t:
                    errori.append(f"{rotta}: titolo di bibliografia «{titolo}»")
    assert not errori, "\n".join(sorted(set(errori))[:40])


def test_i_dati_hanno_davvero_le_sigle_che_il_server_toglie(app_vera):
    """Senza sigle nei dati la prova generale non proverebbe niente: le citazioni ci sono (L1 e Officina)."""
    app, _ = app_vera
    rip: Ripulitore = app.state.ripulitore
    contate = {"l1": 0, "officina": 0}
    for chiave, file in (("l1", RADICE_PROGETTO / "dati" / "corso_v1.json"), ("officina", RADICE_PROGETTO / "dati" / "officina" / "corso_officina.json")):
        for t in _testi(json.loads(file.read_text(encoding="utf-8"))):
            contate[chiave] += sum(1 for m in re.finditer(r"\[([^\[\]\n]{1,200})\]", t) if rip._e_citazione(m.group(1)))
    for f in (RADICE_PROGETTO / "dati" / "officina" / "lezioni").glob("*.json"):
        dati = json.loads(f.read_text(encoding="utf-8"))
        dati.pop("fonti", None)
        contate["officina"] += sum(1 for t in _testi(dati) for m in re.finditer(r"\[([^\[\]\n]{1,200})\]", t) if rip._e_citazione(m.group(1)))
    assert contate["l1"] > 0 and contate["officina"] > 0, contate


def test_bibliografia_non_e_una_pagina_dello_studente(app_vera):
    _, c = app_vera
    assert _dati_veri()["presentazione"]["bibliografia"]["visibile"] is False
    assert c.get("/api/bibliografia?lingua=it").status_code == 404
    assert c.get("/api/presentazione").json()["bibliografia"]["visibile"] is False
    js = (RADICE_PROGETTO / "webapp" / "app.js").read_text(encoding="utf-8")
    assert re.search(r'acceso\("bibliografia\.visibile"\) \? h\("button", \{ class: `voce voce-bibliografia', js), "voce della barra solo se visibile"
    assert 'if (S.vista === "bibliografia" && acceso("bibliografia.visibile")) montaBibliografia(el);' in js


def test_risposta_ripulita_mantiene_cookie_e_intestazioni(app_vera, tmp_path):
    _, c = app_vera
    r = c.get("/api/stato?lingua=it")
    assert r.status_code == 200 and r.headers["cache-control"].startswith("no-store") and int(r.headers["content-length"]) == len(r.content)
    codice = _dati_veri()["account"]["codici_stub"][0]
    nuovo = TestClient(c.app)
    a = nuovo.post("/api/accesso", json={"email": "altro@example.com", "codice": codice})
    assert a.status_code == 200 and a.headers.get("set-cookie")


def test_lo_strumento_interno_elenco_fonti_funziona():
    r = subprocess.run([sys.executable, str(RADICE_PROGETTO / "strumenti" / "elenco_fonti.py"), "--formato", "csv"],
                       capture_output=True, text=True, cwd=RADICE_PROGETTO, timeout=120)
    assert r.returncode == 0, r.stderr
    righe = r.stdout.splitlines()
    assert righe[0].startswith("pillola,") and len(righe) > 50 and any("DOCKER-DOC" in x for x in righe)
