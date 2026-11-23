"""Prove di verità del repo didattico originale «campagne-crm» (O2, cantiere V5).

Per OGNI difetto piantato (D1-D9, specifica REPO_ORIGINALE_SPEC_v01 §4) due prove:
  * «presente»: il difetto C'È nel repo di partenza, col sintomo che lo studente vede;
  * «corretto»: in una copia temporanea, corretta qui applicando la correzione prevista, il sintomo sparisce.
Più: il programma funziona davvero (si avvia, risponde, fa la campagna), il test dell'autore è verde ma non guarda
lo smistamento, il test del corso è rosso finché D3 c'è, la finzione è dichiarata (nota e licenza vera fuori dalla
cartella), nessun nome del cast, del Livello 1 o del repo vecchio, nessuna forma di chiave.

Nessuna rete: il modello è sostituito da un finto DICHIARATO (strumenti/campagne_crm_prova.py). Il programma gira in
processi separati e sempre su copie: l'originale non si sporca. Tutti i valori vengono da
esercizi/config/campagne_crm.json. Il Dockerfile e il compose si controllano leggendoli: Docker qui non si esegue.
"""
from __future__ import annotations

import ast
import csv
import importlib.util
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx
import pytest

from corso.config import RADICE_PROGETTO as RADICE
from esercizi.officina import analisi as A
from esercizi.tests import correzioni_campagne_crm as C


def _modulo(nome: str):
    spec = importlib.util.spec_from_file_location(nome, RADICE / "strumenti" / f"{nome}.py")
    m = importlib.util.module_from_spec(spec)
    sys.modules[nome] = m
    spec.loader.exec_module(m)
    return m


BANCO = _modulo("campagne_crm_prova")
CFG = BANCO.carica_config()
PERCORSI = CFG["percorsi"]
O2 = RADICE / PERCORSI["materiale_o2"]
REPO = O2 / PERCORSI["repo"]
ATTESI = CFG["attesi"]
GENERATE = CFG["file_del_repo"]["cartelle_generate"]
TUTTE = tuple(C.CORREZIONI)


def _leggi(repo: Path, nome: str) -> str:
    return (repo / nome).read_text(encoding="utf-8")


def _file(repo: Path) -> list[str]:
    return sorted(f.relative_to(repo).as_posix() for f in repo.rglob("*")
                  if f.is_file() and not (set(f.relative_to(repo).parts) & set(GENERATE)))


@pytest.fixture(scope="module")
def officina(tmp_path_factory):
    """copia(difetti corretti) -> cartella del repo copiato (con accanto il test del corso), una per combinazione;
    corsa(difetti corretti, scenario, con_chiave) -> esito del banco, calcolato una volta sola."""
    copie, corse = {}, {}

    def copia(corretti=()) -> Path:
        chiave = tuple(corretti)
        if chiave not in copie:
            base = tmp_path_factory.mktemp("o2_" + ("_".join(chiave) or "partenza"))
            shutil.copytree(REPO, base / PERCORSI["repo"], ignore=shutil.ignore_patterns(*GENERATE))
            shutil.copy(O2 / PERCORSI["test_del_corso"], base / PERCORSI["test_del_corso"])
            C.correggi(base / PERCORSI["repo"], CFG, chiave)
            copie[chiave] = base / PERCORSI["repo"]
        return copie[chiave]

    def corsa(corretti, scenario, con_chiave=True) -> dict:
        chiave = (tuple(corretti), scenario, con_chiave)
        if chiave not in corse:
            repo = copia(corretti)
            shutil.rmtree(repo / "outbox", ignore_errors=True)
            corse[chiave] = BANCO.esegui(repo, scenario, CFG, con_chiave=con_chiave)
        return corse[chiave]

    class Officina:
        pass

    o = Officina()
    o.copia, o.corsa = copia, corsa
    return o


def _pytest_in(cartella: Path, *argomenti: str) -> subprocess.CompletedProcess:
    ambiente = {"PATH": os.environ.get("PATH", ""), "SYSTEMROOT": os.environ.get("SYSTEMROOT", ""),
                "PYTHONDONTWRITEBYTECODE": "1"}
    return subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", *argomenti], cwd=cartella,
                          capture_output=True, text=True, env=ambiente,
                          timeout=CFG["prova"]["tempo_massimo_processo_secondi"])


def _tabella_readme(testo: str) -> dict:
    """La tabella «Results from our last run» del README: {intestazione: numero}."""
    righe = [[c.strip() for c in r.strip().strip("|").split("|")] for r in testo.splitlines() if r.strip().startswith("|")]
    assert len(righe) == 3, "nel README serve una sola tabella: intestazioni, trattini, numeri"
    return {k: int(v) for k, v in zip(righe[0], righe[2])}


def _importati(repo: Path) -> set[str]:
    nomi = set()
    for f in repo.rglob("*.py"):
        for nodo in ast.walk(ast.parse(f.read_text(encoding="utf-8"))):
            if isinstance(nodo, ast.Import):
                nomi |= {a.name.split(".")[0] for a in nodo.names}
            elif isinstance(nodo, ast.ImportFrom) and nodo.module:
                nomi.add(nodo.module.split(".")[0])
    return nomi


def _attese_in_campaign(repo: Path) -> dict:
    """Che attese ci sono dentro «async def campaign»: {"bloccanti": n (time.sleep), "attese": n (await asyncio.sleep)}."""
    albero = ast.parse(_leggi(repo, "server.py"))
    funzione = next(n for n in ast.walk(albero) if isinstance(n, ast.AsyncFunctionDef) and n.name == "campaign")

    def chiama(nodo, modulo):
        return (isinstance(nodo, ast.Call) and isinstance(nodo.func, ast.Attribute) and nodo.func.attr == "sleep"
                and isinstance(nodo.func.value, ast.Name) and nodo.func.value.id == modulo)

    bloccanti = sum(chiama(n, "time") for n in ast.walk(funzione))
    attese = sum(isinstance(n, ast.Await) and chiama(n.value, "asyncio") for n in ast.walk(funzione))
    return {"bloccanti": bloccanti, "attese": attese}


def _ha_licenza(repo: Path) -> bool:
    finzione = CFG["finzione"]
    file_licenza = any((repo / n).exists() for n in finzione["nomi_file_licenza"])
    titoli = [r.lower() for r in _leggi(repo, "README.md").splitlines() if r.startswith("#")]
    return file_licenza or any(p in t for t in titoli for p in finzione["parole_licenza_readme"])


def _docker(repo: Path) -> dict:
    istruzioni = A.istruzioni_dockerfile(_leggi(repo, "Dockerfile"))
    base = A.immagine_base(istruzioni)
    return {"base": base, "python": A.versione_python(base), "ordine_ok": A.ordine_strati(istruzioni)["ok"],
            "non_root": A.non_root(istruzioni), "istruzioni": istruzioni}


def _porte(repo: Path) -> list[dict]:
    compose = A.carica_yaml(_leggi(repo, "docker-compose.yml"))["dati"]
    assert list(compose["services"]) == ["crm"], "un solo servizio: crm"
    return A.porte_pubblicate(A.servizio(compose, "crm"))


# ------------------------------------------------------------------ il repo c'è, è intero e funziona


def test_il_repo_ha_i_12_file_e_nient_altro():
    assert _file(REPO) == sorted(CFG["file_del_repo"]["elenco"]) and len(CFG["file_del_repo"]["elenco"]) == 12
    sporco = [g for g in GENERATE if list(REPO.rglob(g))]
    assert not sporco, f"cartelle generate dentro l'originale (finirebbero nel Codespace): {sporco}"


def test_i_file_di_contorno_sono_quelli_della_specifica():
    assert _leggi(REPO, ".gitignore").split() == [".env", "__pycache__/", "outbox/"]
    compose = A.carica_yaml(_leggi(REPO, "docker-compose.yml"))["dati"]
    assert compose == {"services": {"crm": {"build": ".", "ports": ["8000:8000"], "env_file": ".env"}}}
    assert [i for i, _ in _docker(REPO)["istruzioni"]] == ["FROM", "WORKDIR", "COPY", "RUN", "EXPOSE", "CMD"]
    assert "0.0.0.0" in _leggi(REPO, "Dockerfile") and "server:app" in _leggi(REPO, "Dockerfile")
    assert ast.parse(_leggi(REPO, "replies.py")).body and not _importati_da(REPO / "replies.py"), "replies.py senza import"
    righe = list(csv.DictReader((REPO / "contacts.csv").open(encoding="utf-8", newline="")))
    assert list(righe[0]) == ["name", "email", "role", "company", "employees", "reply"] and len(righe) == ATTESI["contatti"]
    assert all(r["email"].endswith(".example") for r in righe), "email solo sul dominio riservato agli esempi"
    assert sorted(r["reply"] for r in righe) == sorted(CFG["modello_finto"]["etichette"]), \
        "il modello finto deve conoscere tutte e sole le risposte dei contatti"


def _importati_da(file: Path) -> set[str]:
    return {type(n).__name__ for n in ast.walk(ast.parse(file.read_text(encoding="utf-8")))
            if isinstance(n, (ast.Import, ast.ImportFrom))}


def test_il_programma_fa_la_campagna_e_produce_il_riepilogo(officina):
    e = officina.corsa((), "campagna")
    assert e["codice"] == 0 and e["salute"] == {"stato": 200, "corpo": {"status": "ok"}}
    assert e["campagna"]["stato"] == 200 and set(e["campagna"]["corpo"]) == {"message", "emails_sent", "replies"}
    # due richieste al modello per contatto, all'indirizzo e col modello di settings.py, con la chiave nell'intestazione
    richieste = e["richieste_al_modello"]
    assert len(richieste) == ATTESI["contatti"] * ATTESI["chiamate_per_contatto"]
    assert {r["autorizzazione"] for r in richieste} == {"Bearer " + CFG["modello_finto"]["chiave_finta"]}
    assert all(r["indirizzo"].endswith(CFG["modello_finto"]["percorso_chiamata"]) for r in richieste)
    # il log (i print del programma) racconta la campagna, con i punteggi della specifica
    for nome, punti in ATTESI["punteggi"].items():
        assert f"{nome}: score {punti}" in e["log"]


def test_il_programma_si_avvia_davvero_e_risponde(officina):
    """Avvio vero con uvicorn (come nel README), su una porta libera di questo computer; poi lo si spegne."""
    repo = officina.copia(())
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        porta = s.getsockname()[1]
    ambiente = {"PATH": os.environ.get("PATH", ""), "SYSTEMROOT": os.environ.get("SYSTEMROOT", ""),
                "PYTHONDONTWRITEBYTECODE": "1", CFG["variabili"]["chiave"]: CFG["modello_finto"]["chiave_finta"]}
    processo = subprocess.Popen([sys.executable, "-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", str(porta)],
                                cwd=repo, env=ambiente, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        scadenza, risposta = time.monotonic() + CFG["prova"]["tempo_massimo_avvio_server_secondi"], None
        while time.monotonic() < scadenza and risposta is None and processo.poll() is None:
            try:
                risposta = httpx.get(f"http://127.0.0.1:{porta}/health", timeout=2)
            except httpx.HTTPError:
                time.sleep(0.2)
        assert risposta is not None and risposta.status_code == 200 and risposta.json() == {"status": "ok"}
    finally:
        processo.terminate()
        try:
            processo.wait(timeout=10)
        except subprocess.TimeoutExpired:
            processo.kill()
            processo.wait(timeout=10)
    assert processo.poll() is not None, "nessun server acceso alla fine"


def test_i_punteggi_sono_quelli_dichiarati(officina):
    spec = importlib.util.spec_from_file_location("scoring_campagne_crm", officina.copia(()) / "scoring.py")
    scoring = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(scoring)
    righe = list(csv.DictReader((REPO / "contacts.csv").open(encoding="utf-8", newline="")))
    assert {r["name"]: scoring.score(r) for r in righe} == ATTESI["punteggi"]
    assert scoring.QUALIFIED_FROM == ATTESI["soglia"]


# ------------------------------------------------------------------ D1 chiave obbligatoria senza istruzioni


def test_d1_presente_senza_chiave_si_ferma_e_non_dice_che_cosa_preparare(officina):
    e = officina.corsa((), "settings", con_chiave=False)
    assert e["importato"] is False and e["errore"]["come_nel_terminale"] == ATTESI["errore_senza_chiave"]
    assert CFG["variabili"]["chiave"] not in _leggi(REPO, "README.md"), "il README non nomina mai la chiave"
    assert ".env" not in _leggi(REPO, "README.md") and "groq" not in _leggi(REPO, "README.md").lower()
    assert not (REPO / ".env.example").exists()
    assert "env_file: .env" in _leggi(REPO, "docker-compose.yml"), "compose chiede un .env che nessuno spiega"
    assert officina.corsa((), "settings")["importato"] is True, "con la chiave parte"


def test_d1_corretto_messaggio_chiaro_esempio_e_riga_nel_readme(officina):
    repo, chiave = officina.copia(("D1",)), CFG["variabili"]["chiave"]
    e = officina.corsa(("D1",), "settings", con_chiave=False)
    assert e["importato"] is False and e["errore"]["tipo"] == "SystemExit"
    assert e["errore"]["testo"] == CFG["correzioni"]["messaggio_chiave_mancante"]
    assert chiave in _leggi(repo, "README.md")
    variabili = dict(r.split("=", 1) for r in _leggi(repo, ".env.example").splitlines() if r and not r.startswith("#"))
    assert variabili == {chiave: ""}, "nel file d'esempio la chiave c'è, vuota"
    assert officina.corsa(("D1",), "settings")["chiave_letta"] is True


# ------------------------------------------------------------------ D2 README che promette ciò che il codice non fa


def test_d2_presente_il_readme_promette_demo_e_soglia_ma_scrive_a_tutti(officina):
    readme = _leggi(REPO, "README.md")
    assert ATTESI["readme"]["promessa_demo"] in readme and ATTESI["readme"]["promessa_soglia"] in readme
    assert str(ATTESI["soglia"]) in ATTESI["readme"]["promessa_soglia"]
    assert "QUALIFIED_FROM" in _leggi(REPO, "scoring.py") and "QUALIFIED_FROM" not in _leggi(REPO, "server.py")
    e = officina.corsa((), "campagna")
    sotto_soglia = [n for n, p in ATTESI["punteggi"].items() if p < ATTESI["soglia"]]
    assert sotto_soglia and len(e["posta_in_uscita"]) == ATTESI["contatti"] == e["campagna"]["corpo"]["emails_sent"]
    assert all(testo for testo in e["posta_in_uscita"].values()), "5 email scritte, anche sotto la soglia"
    # la «demo senza chiave» non esiste: senza chiave il programma non parte (D1)
    assert officina.corsa((), "settings", con_chiave=False)["importato"] is False


def test_d2_corretto_sotto_la_soglia_nessuna_email(officina):
    repo = officina.copia(("D2",))
    e = officina.corsa(("D2",), "campagna")
    senza = ATTESI["corretto"]["senza_email"]
    assert e["campagna"]["corpo"]["emails_sent"] == ATTESI["corretto"]["emails_sent"] == ATTESI["contatti"] - len(senza)
    assert sorted(e["posta_in_uscita"]) == sorted(f"{r['email']}.txt" for r in csv.DictReader(
        (REPO / "contacts.csv").open(encoding="utf-8", newline="")) if r["email"] not in senza)
    assert "QUALIFIED_FROM" in _leggi(repo, "server.py")
    assert ATTESI["readme"]["promessa_demo"] not in _leggi(repo, "README.md")
    assert sum(e["campagna"]["corpo"]["replies"].values()) == ATTESI["contatti"], "le risposte si smistano tutte"


# ------------------------------------------------------------------ D3 controlli nell'ordine sbagliato


def _stato(repo: Path, etichetta: str) -> str:
    spazio: dict = {}
    exec(compile(_leggi(repo, "replies.py"), "replies.py", "exec"), spazio)  # nessun import: si esegue isolata
    return spazio["status_from_label"](etichetta)


def test_d3_presente_due_no_nei_contatti_ma_il_riepilogo_dice_zero(officina):
    assert _stato(REPO, "not interested") == "interested"
    e = officina.corsa((), "campagna")
    assert e["campagna"]["corpo"] == ATTESI["con_difetti"]
    risposte = e["campagna"]["corpo"]["replies"]
    assert (risposte["interested"], risposte["not interested"], risposte["call back"]) == (4, 0, 1)
    # nel file dei contatti due persone hanno detto di no (lo dice il modello finto, come lo direbbe uno vero)
    no_veri = sum(e == "not interested" for e in CFG["modello_finto"]["etichette"].values())
    assert no_veri == 2 == ATTESI["corretto"]["replies"]["not interested"]
    # e il README se ne vanta con gli stessi numeri
    readme = _leggi(REPO, "README.md")
    assert _tabella_readme(readme) == {k: v for k, v in risposte.items() if k != "unknown"}
    assert ATTESI["readme"]["vanto"] in readme
    sbagliati = [c[0] for c in CFG["banco"]["casi"] if _stato(REPO, c[0]) != c[1]]
    assert sbagliati == [c[0] for c in CFG["banco"]["casi"] if c[2] in ("difetto", "robustezza")]


def test_d3_corretto_i_no_tornano_no(officina):
    repo = officina.copia(("D3",))
    assert [(_stato(repo, c[0]), c[0]) for c in CFG["banco"]["casi"]] == [(c[1], c[0]) for c in CFG["banco"]["casi"]]
    assert officina.corsa(("D3",), "campagna")["campagna"]["corpo"]["replies"] == ATTESI["corretto"]["replies"]


def test_d3_il_test_del_corso_e_rosso_finche_il_difetto_c_e(officina):
    casi_del_file = ast.literal_eval(re.search(r"^CASI = (\[.*?^\])", _leggi(O2, PERCORSI["test_del_corso"]),
                                               re.S | re.M).group(1))
    assert [list(c) for c in casi_del_file] == CFG["banco"]["casi"]
    assert {g: sum(c[2] == g for c in casi_del_file) for g in ("difetto", "robustezza", "regressione")} == \
        {"difetto": 1, "robustezza": 3, "regressione": 4}
    rosso = _pytest_in(officina.copia(()).parent, PERCORSI["test_del_corso"])
    assert rosso.returncode == 1 and "4 failed, 4 passed" in rosso.stdout, rosso.stdout + rosso.stderr
    verde = _pytest_in(officina.copia(("D3",)).parent, PERCORSI["test_del_corso"])
    assert verde.returncode == 0 and "8 passed" in verde.stdout, verde.stdout + verde.stderr


# ------------------------------------------------------------------ D4 errore nascosto


def test_d4_presente_chiave_scaduta_ma_la_campagna_risulta_completata(officina):
    e = officina.corsa((), "chiave_scaduta")
    scaduta = ATTESI["chiave_scaduta"]
    assert e["campagna"]["stato"] == 200
    assert e["campagna"]["corpo"] == {k: scaduta[k] for k in ("message", "emails_sent", "replies")}
    assert len(e["posta_in_uscita"]) == ATTESI["contatti"] and set(e["posta_in_uscita"].values()) == {""}, "5 email vuote"
    chiamate = ATTESI["contatti"] * ATTESI["chiamate_per_contatto"]
    assert e["log"].count(scaduta["frase_log"]) == chiamate == 10 and e["log"].count(scaduta["frase_stato"]) == chiamate
    # la risposta del servizio è la stessa di una campagna andata bene, a parte i conteggi
    bene = officina.corsa((), "campagna")["campagna"]["corpo"]
    assert (bene["message"], bene["emails_sent"]) == (scaduta["message"], scaduta["emails_sent"])


def test_d4_corretto_l_errore_passa_e_la_campagna_si_ferma(officina):
    e = officina.corsa(("D4",), "chiave_scaduta")
    assert e["campagna"]["stato"] != 200, "niente più «Campaign completed» con la chiave rifiutata"
    assert e["posta_in_uscita"] == {}, "nessuna email vuota in uscita"
    assert ATTESI["chiave_scaduta"]["frase_log"] not in e["log"]
    assert CFG["correzioni"]["messaggio_chiave_non_valida"] in e["errori"] + json.dumps(e["campagna"], ensure_ascii=False)
    # con la chiave buona il programma corretto fa la campagna come prima
    assert officina.corsa(("D4",), "campagna")["campagna"]["corpo"] == ATTESI["con_difetti"]


# ------------------------------------------------------------------ D5 un'attesa che blocca tutto


def test_d5_presente_durante_la_campagna_il_resto_non_avanza(officina):
    assert _attese_in_campaign(REPO) == {"bloccanti": 1, "attese": 0}
    assert f"time.sleep({ATTESI['attesa_secondi']})" in _leggi(REPO, "server.py")
    e = officina.corsa((), "blocco")
    assert e["passi_prima"] > 0, "il compito concorrente stava avanzando"
    assert e["passi_durante_la_campagna"] == 0, "con l'attesa bloccante nessun altro lavora"
    durata_minima = ATTESI["contatti"] * CFG["prova"]["tetto_attesa_blocco_secondi"]
    assert e["durata_secondi"] >= durata_minima and e["corpo"] == ATTESI["con_difetti"]


def test_d5_corretto_durante_la_campagna_il_resto_avanza(officina):
    assert _attese_in_campaign(officina.copia(("D5",))) == {"bloccanti": 0, "attese": 1}
    e = officina.corsa(("D5",), "blocco")
    assert e["passi_durante_la_campagna"] >= CFG["prova"]["passi_minimi_corretto"]
    assert e["corpo"] == ATTESI["con_difetti"], "stessa campagna, senza bloccare"


# ------------------------------------------------------------------ D6 dipendenze senza versione, due inutili


def test_d6_presente_nessuna_versione_e_due_librerie_mai_usate():
    requisiti = A.requisiti(_leggi(REPO, "requirements.txt"))
    assert _leggi(REPO, "requirements.txt").split() == ATTESI["dipendenze"] and "==" not in _leggi(REPO, "requirements.txt")
    assert [r["nome"] for r in requisiti] == ATTESI["dipendenze"] and not any(r["fissato"] for r in requisiti)
    importati = _importati(REPO)
    assert not set(ATTESI["dipendenze_inutili"]) & importati and {"fastapi", "httpx"} <= importati
    assert "uvicorn" in _leggi(REPO, "Dockerfile"), "uvicorn serve: è il comando che accende il servizio"


def test_d6_corretto_versioni_fissate_e_niente_di_inutile(officina):
    repo = officina.copia(("D6",))
    requisiti = A.requisiti(_leggi(repo, "requirements.txt"))
    assert [r["nome"] for r in requisiti] == CFG["correzioni"]["dipendenze_tenute"] and all(r["fissato"] for r in requisiti)
    assert not set(ATTESI["dipendenze_inutili"]) & {r["nome"] for r in requisiti}


# ------------------------------------------------------------------ D7 Dockerfile, D8 porta


def test_d7_presente_base_vecchia_ordine_lento_utente_amministratore():
    d = _docker(REPO)
    assert d["base"] == ATTESI["base_docker"] and d["python"] == (3, 8)
    assert d["ordine_ok"] is False and d["non_root"] is False
    istruzioni = [f"{i} {a}" for i, a in d["istruzioni"]]
    assert istruzioni.index("COPY . .") < istruzioni.index("RUN pip install -r requirements.txt")
    assert not any(i == "USER" for i, _ in d["istruzioni"])


def test_d7_corretto_base_aggiornata_ordine_giusto_utente_normale(officina):
    d = _docker(officina.copia(("D7",)))
    assert d["base"] == CFG["correzioni"]["base_docker"] and A.tag_fissato(d["base"]) and d["python"] > (3, 8)
    assert d["ordine_ok"] is True and d["non_root"] is True
    assert A.utente_finale(d["istruzioni"]) == CFG["correzioni"]["utente_docker"]


def test_d8_presente_porta_aperta_a_tutta_la_rete():
    assert _porte(REPO) == [{"ip": "", "host": ATTESI["porta"], "container": ATTESI["porta"]}]
    assert "127.0.0.1" not in _leggi(REPO, "docker-compose.yml")


def test_d8_corretto_porta_solo_da_questo_computer(officina):
    assert _porte(officina.copia(("D8",))) == [
        {"ip": CFG["correzioni"]["indirizzo_porta"], "host": ATTESI["porta"], "container": ATTESI["porta"]}]


# ------------------------------------------------------------------ D9 nessuna licenza (nella finzione) e la verità accanto


def test_d9_presente_nella_cartella_del_repo_nessuna_licenza():
    assert _ha_licenza(REPO) is False
    for nome in CFG["file_del_repo"]["elenco"]:
        testo = _leggi(REPO, nome).lower()
        assert not any(p in testo for p in CFG["finzione"]["parole_licenza_readme"] + ["copyright", "mit "]), nome
    assert f"Made by {CFG['finzione']['autore_inventato']}" in _leggi(REPO, "README.md")


def test_d9_con_una_licenza_dell_autore_il_controllo_cambia_esito(tmp_path):
    """D9 non si corregge nel codice (si chiede il permesso o si cambia programma): qui si prova che il controllo
    «c'è una licenza?» non è cieco, cioè che in una copia dove l'autore ha messo una licenza dice di sì."""
    copia = tmp_path / PERCORSI["repo"]
    shutil.copytree(REPO, copia, ignore=shutil.ignore_patterns(*GENERATE))
    (copia / CFG["finzione"]["nomi_file_licenza"][0]).write_text("licenza scritta dall'autore\n", encoding="utf-8")
    assert _ha_licenza(copia) is True


def test_la_finzione_e_dichiarata_e_la_licenza_vera_sta_fuori_dalla_cartella():
    nota, licenza = _leggi(O2, PERCORSI["nota_didattica"]), _leggi(O2, PERCORSI["licenza"])
    for lingua, frasi in CFG["finzione"]["frasi_nota"].items():
        mancanti = [f for f in frasi if f not in nota]
        assert not mancanti, f"nota didattica [{lingua}]: manca {mancanti}"
    assert PERCORSI["licenza"] in nota and PERCORSI["repo"] in nota
    assert (O2 / PERCORSI["licenza"]).parent == REPO.parent, "accanto alla cartella, non dentro"
    vera = CFG["licenza"]
    assert licenza.startswith(vera["tipo"]) and f"Copyright (c) {vera['anno']} {vera['titolare']}" in licenza
    assert "Permission is hereby granted, free of charge" in licenza and 'PROVIDED "AS IS"' in licenza


# ------------------------------------------------------------------ l'indizio: il test dell'autore è verde ma guarda poco


def test_il_test_dell_autore_e_verde_ma_non_guarda_lo_smistamento(officina):
    repo = officina.copia(())
    r = _pytest_in(repo, "tests")  # senza chiave: importa solo scoring
    assert r.returncode == 0 and "2 passed" in r.stdout, r.stdout + r.stderr
    assert [f.name for f in (REPO / "tests").iterdir() if f.is_file()] == ["test_scoring.py"]
    assert "replies" not in _leggi(REPO, "tests/test_scoring.py")
    assert _importati(REPO / "tests") - {"sys", "pathlib"} == {"scoring"}


# ------------------------------------------------------------------ tutte le correzioni insieme


def test_con_tutte_le_correzioni_la_campagna_dice_il_vero(officina):
    repo = officina.copia(TUTTE)
    assert officina.corsa(TUTTE, "campagna")["campagna"]["corpo"] == {
        k: ATTESI["corretto"][k] for k in ("message", "emails_sent", "replies")}
    assert _pytest_in(repo, "tests").returncode == 0, "il test dell'autore resta verde"
    assert sorted(set(_file(repo)) - set(CFG["file_del_repo"]["elenco"])) == [".env.example"]


# ------------------------------------------------------------------ opera originale: nomi, stringhe, chiavi


def _testi_nuovi() -> dict[str, str]:
    testi = {f"{PERCORSI['repo']}/{n}": _leggi(REPO, n) for n in _file(REPO)}
    for nome in (PERCORSI["nota_didattica"], PERCORSI["licenza"], PERCORSI["test_del_corso"]):
        testi[nome] = _leggi(O2, nome)
    return testi


def _contatti_del_repo() -> set[str]:
    """I contatti di contacts.csv: le sole persone del repo che le lezioni di O2 citano (e che quindi stanno nel cast)."""
    return set(CFG["nomi"]["persone"]) - {CFG["finzione"]["autore_inventato"]}


def test_nel_repo_del_cast_ci_sono_solo_i_suoi_contatti():
    """V5-O2-INTEGRAZIONE: i 5 contatti di campagne-crm sono entrati nel cast perche' le lezioni di O2 li citano.
    Resta vietato tutto il resto: nessun ALTRO personaggio del cast e nessun nome vietato compare nel repo, e
    l'autore inventato non e' un personaggio del corso."""
    cast = json.loads((RADICE / "dati" / "officina" / "cast_officina.json").read_text(encoding="utf-8"))
    personaggi = {p["nome"] for p in cast["personaggi"]}
    contatti = _contatti_del_repo()
    assert contatti <= personaggi, f"contatti del repo assenti dal cast: {sorted(contatti - personaggi)}"
    assert CFG["finzione"]["autore_inventato"] not in personaggi
    assert {p["ruolo"] for p in cast["personaggi"] if p["nome"] in contatti} == {"lead"}
    nomi = (personaggi - contatti) | set(cast["nomi_vietati"])
    parole = nomi | {parte for n in nomi for parte in n.split()}
    assert len(parole) > len(cast["personaggi"]) - len(contatti)
    assert not parole & {parte for n in contatti for parte in n.split()}, "un altro personaggio ha il nome o il cognome di un contatto"
    trovati = [f"{file}: {p}" for file, testo in _testi_nuovi().items() for p in sorted(parole)
               if re.search(rf"(?<![A-Za-zÀ-ù]){re.escape(p)}(?![A-Za-zÀ-ù])", testo, re.I)]
    assert not trovati, "\n".join(trovati)


def test_solo_i_nomi_della_specifica_e_nessuno_di_loro_nel_cast_o_nel_livello_1():
    nomi = CFG["nomi"]
    righe = list(csv.DictReader((REPO / "contacts.csv").open(encoding="utf-8", newline="")))
    autore = CFG["finzione"]["autore_inventato"]
    assert sorted(r["name"] for r in righe) + [autore] == sorted(set(nomi["persone"]) - {autore}) + [autore]
    assert sorted(r["company"] for r in righe) == sorted(nomi["aziende"])
    for r in righe:  # l'email è fatta col nome della persona e la parola propria dell'azienda
        nome, cognome = r["name"].lower().split()
        assert re.fullmatch(rf"{nome}\.{cognome}@[a-z]+\.example", r["email"]), r["email"]
    # altrove nel repo, di persone si nomina solo l'autore inventato
    proprie = {p for n in nomi["persone"] for p in n.split()} | set(nomi["parole_proprie_aziende"])
    for file, testo in _testi_nuovi().items():
        if file.endswith("contacts.csv"):
            continue
        citate = {p for p in proprie if re.search(rf"\b{p}\b", testo)}
        assert citate <= set(autore.split()), f"{file}: {citate}"
    # nel cast dell'Officina: i contatti si' (solo come voci intere, vedi la prova sopra), l'autore e le aziende no
    piattaforma = json.loads((RADICE / "config" / "piattaforma.json").read_text(encoding="utf-8"))
    cast = json.loads((RADICE / piattaforma["officina"]["file_cast"]).read_text(encoding="utf-8"))
    testo_cast = json.dumps([p for p in cast["personaggi"] if p["nome"] not in _contatti_del_repo()] + cast["nomi_vietati"], ensure_ascii=False)
    nel_cast = sorted(p for p in proprie if re.search(rf"\b{p}\b", testo_cast, re.I))
    assert not nel_cast, f"parole del repo nel resto del cast: {nel_cast}"
    # nessuna di queste parole nei testi del Livello 1
    regola = json.loads((RADICE / "config" / "regola_cast_corso.json").read_text(encoding="utf-8"))
    fonti = [RADICE / piattaforma["percorsi_file"]["corso"]]
    for modello in regola["fonti_livello1"]["glob"]:
        trovate = sorted(RADICE.glob(modello))
        assert trovate, f"fonte del Livello 1 senza file: {modello}"
        fonti += trovate
    fonti += sorted((RADICE / "dati" / "lezioni").glob("*.json"))
    assert len(fonti) > len(regola["fonti_livello1"]["glob"]) + 1
    trovati = [f"{f.relative_to(RADICE)}: {p}" for f in fonti for p in sorted(proprie)
               if re.search(rf"\b{p}\b", f.read_text(encoding="utf-8", errors="replace"), re.I)]
    assert not trovati, "\n".join(trovati)


def test_nessuna_stringa_del_repo_vecchio():
    vietate = CFG["vietati_repo_vecchio"]["stringhe"]
    assert vietate and CFG["vietati_repo_vecchio"]["_why"]
    trovati = [f"{file}: {v}" for file, testo in _testi_nuovi().items() for v in vietate if v.lower() in testo.lower()]
    assert not trovati, "\n".join(trovati)


def test_nessuna_forma_di_chiave_nei_file_nuovi():
    for file, testo in _testi_nuovi().items():
        assert A.segreti_nel_testo(testo) == [], file
    assert A.segreti_nel_testo(json.dumps(CFG)) == [], "nemmeno la chiave finta delle prove ha la forma di una vera"
    assert not (REPO / ".env").exists()


# ------------------------------------------------------------------ il log della chiave scaduta è generato, non scritto a mano


def test_il_log_della_chiave_scaduta_si_genera_ed_e_ripetibile():
    generatore = _modulo("genera_log_campagna_o2")
    primo, secondo = generatore.genera(CFG), generatore.genera(CFG)
    assert primo == secondo, "stessa campagna, stesso log"
    scaduta = ATTESI["chiave_scaduta"]
    assert primo.count(scaduta["frase_log"]) == 10 and scaduta["frase_stato"] in primo
    assert primo.rstrip().splitlines()[-1] == f"campaign completed: {scaduta['emails_sent']} emails"


def test_il_log_nel_materiale_e_quello_generato():
    generatore = _modulo("genera_log_campagna_o2")
    assert _leggi(O2, PERCORSI["log_chiave_scaduta"]).replace("\r\n", "\n") == generatore.genera(CFG)
