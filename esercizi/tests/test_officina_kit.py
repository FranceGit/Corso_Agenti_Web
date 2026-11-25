"""Kit Codespaces: codespaces_modello allineata alle fonti, senza chiavi ne' corso; PUBBLICA_OFFICINA.cmd sicuro."""
from __future__ import annotations

import importlib.util
import json
import re
import subprocess
import sys

import pytest

from corso.config import RADICE_PROGETTO
from esercizi.officina import analisi as A

MODELLO = RADICE_PROGETTO / "codespaces_modello"
CMD = RADICE_PROGETTO / "PUBBLICA_OFFICINA.cmd"


def _prepara():
    spec = importlib.util.spec_from_file_location("prepara_codespaces", RADICE_PROGETTO / "strumenti" / "prepara_codespaces.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def test_codespaces_modello_allineata_alle_fonti():
    m = _prepara()
    assert m.differenze(m.piano()) == [], "rigenera con: python strumenti/prepara_codespaces.py"


def test_contenuto_del_repo_studente():
    presenti = {p.relative_to(MODELLO).as_posix() for p in MODELLO.rglob("*") if p.is_file() and "__pycache__" not in p.parts}
    for atteso in (".devcontainer/devcontainer.json", "README.md", "requirements.txt", ".gitignore", "assistente/__init__.py",
                   "assistente/assistente.json", "strumenti/pacchetto.py",
                   "officina/o2/campagne-crm/replies.py", "officina/o2/NOTA_DIDATTICA.md", "officina/o2/LICENSE_campagne-crm.txt",
                   "officina/o2/test_risposte.py", "officina/o2/log_campagna_chiave_scaduta.txt", "officina/o10/agente_crm/app/replies.py",
                   "officina/o4/mcp.json", "officina/o6/devcontainer.json", "tests/test_assistente.py",
                   "officina/o1/.dockerignore", "officina/o3/permessi_agente.json", "officina/o4/server_crm.json",
                   "officina/o4/server_crm.py", "officina/o5/schema_qualifica.json", "assistente/schema_qualifica.json",
                   "assistente/ciclo.py", "assistente/schema_minimo.py", "assistente/strumenti_demo.json"):
        assert atteso in presenti, atteso
    # solo esercizi e assistente: niente corso, portale, domande o lezioni
    assert not any(p.startswith(("corso/", "dati/", "webapp/", "config/", "stato_")) for p in presenti)
    assert not any(p.endswith(".git") or "/.git/" in p for p in presenti)
    # V5: il repo di terzi di prima e il suo banco non sono piu' nel repo dello studente
    assert not any("crm_adottato" in p or "PROVENIENZA" in p or "banco_classificatore" in p or "test_classificatore" in p for p in presenti)
    o2 = sorted(p for p in presenti if p.startswith("officina/o2/campagne-crm/"))
    assert len(o2) == 12 and not any("/outbox/" in p for p in presenti), o2


def test_nessuna_chiave_nel_repo_studente_e_nella_radice():
    for f in list(MODELLO.rglob("*")) + [CMD, RADICE_PROGETTO / "esercizi" / "assistente" / "assistente.json"]:
        if f.is_file() and f.suffix not in (".pyc",):
            assert A.segreti_nel_testo(f.read_text(encoding="utf-8", errors="replace")) == [], f


def test_devcontainer_del_kit_rispetta_le_regole_dell_esercizio_12():
    d = A.carica_jsonc((MODELLO / ".devcontainer" / "devcontainer.json").read_text(encoding="utf-8"))["dati"]
    assert A.tag_fissato(d["image"]) and "latest" not in d["image"]
    assert d["hostRequirements"]["cpus"] <= 2 and "-r requirements.txt" in d["postCreateCommand"]
    assert any("docker-in-docker" in k for k in d["features"]) and "description" in d["secrets"]["GROQ_API_KEY"]
    assert "containerEnv" not in d and "remoteEnv" not in d


def test_requisiti_del_kit_fissati():
    req = A.requisiti((MODELLO / "requirements.txt").read_text(encoding="utf-8"))
    assert req and all(r["fissato"] for r in req)


def test_gitignore_del_kit_tiene_fuori_i_segreti():
    righe = (MODELLO / ".gitignore").read_text(encoding="utf-8").splitlines()
    assert ".env" in righe and "consegne/" in righe


def test_test_del_repo_studente_girano_senza_rete(tmp_path):
    """I test dell'assistente nel repo studente passano; quelli di O2 falliscono finche' il difetto c'e' (voluto)."""
    env = {"PATH": "", "SYSTEMROOT": __import__("os").environ.get("SYSTEMROOT", "")}
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "tests"], cwd=MODELLO,
                       capture_output=True, text=True, timeout=120, env=env)
    assert r.returncode == 0, r.stdout + r.stderr
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "officina/o2"], cwd=MODELLO,
                       capture_output=True, text=True, timeout=120, env=env)
    # test del corso: 4 casi rossi (il difetto e i tre di robustezza) e 4 verdi; i 2 test dell'autore del repo passano
    assert r.returncode == 1 and "test_etichetta_diventa_stato" in r.stdout, r.stdout + r.stderr
    assert r.stdout.splitlines()[0].split()[0] == "..FFFF....", r.stdout  # 2 dell'autore, poi 4 rossi e 4 verdi del corso
    for cache in MODELLO.rglob("__pycache__"):
        for f in cache.iterdir():
            f.unlink()
        cache.rmdir()


def test_pacchetto_del_repo_studente(tmp_path, monkeypatch):
    spec = importlib.util.spec_from_file_location("pacchetto", MODELLO / "strumenti" / "pacchetto.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    p = m.pacchetto("o1")
    assert p["formato"] == "consegna-officina/1" and p["esercizio"] == 7 and set(p["file"]) == {"Dockerfile", "docker-compose.yml", ".dockerignore"}
    assert set(m.pacchetto("o5")["file"]) == {"assistente.json", "schema_qualifica.json"}  # versione 2.0 dell'esercizio 11
    assert [m.UNITA[u][0] for u in ("o1", "o2", "o3", "o4", "o5", "o6")] == [7, 8, 9, 10, 11, 12]
    with pytest.raises(SystemExit, match=r"\.env\.example"):
        m.pacchetto("o2")  # va creato dallo studente copiando env.example.iniziale
    with pytest.raises(SystemExit):
        m.pacchetto("o99")  # o7-o10 esistono (esercizi 13-16)
    # una chiave nei file ferma il pacchetto
    finto = tmp_path / "officina" / "o4"
    finto.mkdir(parents=True)
    (finto / "mcp.json").write_text('{"k": "gsk_' + "x" * 30 + '"}', encoding="utf-8")
    monkeypatch.setattr(m, "RADICE", tmp_path)
    with pytest.raises(SystemExit, match="chiave"):
        m.pacchetto("o4")


# ---------------------------------------------------------------- PUBBLICA_OFFICINA.cmd


def test_pubblica_officina_segnaposto_e_token_mai_stampato():
    testo = CMD.read_text(encoding="ascii")
    righe = [r.strip() for r in testo.replace("\r\n", "\n").split("\n")]
    assert righe[0].lower() == "@echo off"
    assert 'set "OFFICINA_TOKEN=<INCOLLA_QUI_IL_TOKEN_GITHUB>"' in righe
    assert "FranceGit" in testo and "corso-officina" in testo and 'set "VISIBILITA=private"' in righe
    # nessuna riga che stampi il token (echo, o comandi senza redirezione che lo contengano nei parametri visibili)
    for r in righe:
        if r.lower().startswith("rem") or not r:
            continue
        if re.match(r"(?i)^(@?echo|>.*echo)", r):
            assert "OFFICINA_TOKEN%" not in r and "GH_TOKEN%" not in r and "OFFICINA_GITHUB_TOKEN%" not in r, r
    # il token non entra nell'URL del remoto: niente https://<qualcosa>@github.com
    assert not re.search(r"https://[^\s\"/]*@github\.com", testo)
    # i comandi git che toccano la rete sono zittiti, il token arriva dall'aiutante delle credenziali
    for r in righe:
        if re.match(r"^git .*(clone|push)", r):
            assert "credential.helper=%AIUTANTE%" in r and r.endswith(">nul 2>&1"), r
    assert "$OFFICINA_TOKEN" in testo and "push --force" not in testo and " -f " not in testo
    assert 'set "OFFICINA_TOKEN="' in righe  # pulizia finale


def test_pubblica_officina_blocchi_if_sintatticamente_sicuri():
    """Dentro un blocco if (...) una echo con parentesi non protette chiuderebbe il blocco prima del tempo."""
    profondita = 0
    for r in CMD.read_text(encoding="ascii").replace("\r\n", "\n").split("\n"):
        s = r.strip()
        if not s or s.lower().startswith("rem"):
            continue
        if profondita and s.lower().startswith("echo"):
            assert not re.search(r"(?<!\^)[()]", s), s
        if s.startswith(")"):
            profondita -= 1
        if re.search(r"\(\s*$", s):
            profondita += 1
    assert profondita == 0


def test_gitattributes_crlf_per_i_cmd():
    assert "*.cmd text eol=crlf" in (RADICE_PROGETTO / ".gitattributes").read_text(encoding="utf-8")


# ---------------------------------------------------------------- O7-APPROFONDIMENTI: versioni delle actions dalla config
def _versioni_13():
    cfg = json.loads((RADICE_PROGETTO / "esercizi" / "config" / "officina.json").read_text(encoding="utf-8"))
    return cfg["parametri_esercizi"]["13"]["versioni_actions_verificate"]


def test_workflow_o7_porta_le_versioni_della_config():
    versioni = _versioni_13()
    for f in (RADICE_PROGETTO / "esercizi" / "officina" / "materiale" / "o7" / "valuta_agente.iniziale.yml",
              MODELLO / "officina" / "o7" / "valuta_agente.yml", MODELLO / "officina" / "o7" / "valuta_agente.iniziale.yml"):
        testo = f.read_text(encoding="utf-8")
        usate = dict(re.findall(r"uses:\s*(actions/[\w.-]+)@(\S+)", testo))
        assert usate and usate == {k: v for k, v in versioni.items() if k in usate}, f
        assert "<<" not in testo, f


def test_modello_del_workflow_senza_versioni_scritte_a_mano():
    m = _prepara()
    for modello, _ in m.MODELLI_MATERIALE.values():
        testo = (m.KIT / modello).read_text(encoding="utf-8")
        assert m.SEGNAPOSTO.search(testo) and not m.USES_SCRITTO_A_MANO.search(testo), modello


def test_riempi_modello_si_ferma_senza_ripieghi():
    m = _prepara()
    assert m.riempi_modello("- uses: actions/checkout@<<versione actions/checkout>>\n", {"actions/checkout": "v9"}, "x") == "- uses: actions/checkout@v9\n"
    with pytest.raises(ValueError, match="scritta a mano"):
        m.riempi_modello("- uses: actions/checkout@v4\n", {"actions/checkout": "v9"}, "x")
    with pytest.raises(ValueError, match="nessuna versione"):
        m.riempi_modello("- uses: actions/checkout@<<versione actions/checkout>>\n", {}, "x")
    with pytest.raises(ValueError, match="non riconosciuto"):
        m.riempi_modello("valore: <<altro segnaposto>>\n", {}, "x")
    # difetto voluto dichiarato (O10): l'action resta sul ramo scritto nel segnaposto
    assert m.riempi_modello("- uses: actions/checkout@<<ramo main>>\n", {}, "x") == "- uses: actions/checkout@main\n"


def test_materiale_generato_segue_la_config(tmp_path):
    m = _prepara()
    cfg = json.loads((RADICE_PROGETTO / "esercizi" / "config" / "officina.json").read_text(encoding="utf-8"))
    cfg["parametri_esercizi"]["13"]["versioni_actions_verificate"] = {"actions/checkout": "v99.0.0", "actions/setup-python": "v98.0.0"}
    finta = tmp_path / "officina.json"
    finta.write_text(json.dumps(cfg), encoding="utf-8")
    testo = m.materiale_generato(finta)["o7/valuta_agente.iniziale.yml"].decode("utf-8")
    assert "actions/checkout@v99.0.0" in testo and "actions/setup-python@v98.0.0" in testo
    # O10 (LOTTO 3): il file del controllo prima del rilascio e' un pezzo pronto, con entrambe le versioni dalla stessa config
    o10 = m.materiale_generato(finta)["o10/pronti/valutazioni.yml"].decode("utf-8")
    assert "actions/setup-python@v98.0.0" in o10 and "actions/checkout@v99.0.0" in o10 and "@main" not in o10
    assert m.differenze_materiale() == []


def test_differenze_materiale_vede_un_file_cambiato_a_mano(tmp_path, monkeypatch):
    m = _prepara()
    (tmp_path / "o7").mkdir()
    monkeypatch.setattr(m, "MATERIALE", tmp_path)
    tutti = [f"materiale da rigenerare: {p}" for p in m.MODELLI_MATERIALE]
    assert m.differenze_materiale() == tutti
    (tmp_path / "o7" / "valuta_agente.iniziale.yml").write_text("uses: actions/checkout@v4\n", encoding="utf-8")
    assert m.differenze_materiale() == tutti
