"""R2 di France (23/11/2026): il repo di terzi usato in O2 fino al V5 e' stato sostituito da un programma originale
(campagne-crm). Nome, autore e identificatori di quel repo non devono ricomparire in NESSUN file servito o consegnato
agli studenti: pagine e scene, dati dei due livelli, testi dell'interfaccia, esercizi e materiale, domande degli
autori, repo del Codespace.

Elenco delle stringhe, cartelle guardate ed eccezioni stanno in esercizi/config/campagne_crm.json → guardia_corso
(nessun valore qui). La prova fallisce anche se una cartella dell'elenco non esiste piu' o non contiene file, e se
un'eccezione dichiarata non serve piu': cosi' la guardia non puo' restare accesa su niente.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from corso.config import RADICE_PROGETTO

CFG = json.loads((RADICE_PROGETTO / "esercizi" / "config" / "campagne_crm.json").read_text(encoding="utf-8"))
G = CFG["guardia_corso"]
SALTA = set(G["cartelle_saltate"])
# LOTTO 1 (23/11/2026): la guardia cerca anche i nomi del progetto di terzi usato dal vecchio O3 (guardia_corso.terzi_o3)
TUTTE = G["stringhe"] + G["terzi_o3"]["stringhe"]


def _file_di(radice: Path) -> list[Path]:
    if radice.is_file():
        return [radice]
    return sorted(f for f in radice.rglob("*") if f.is_file() and not (set(f.relative_to(radice).parts) & SALTA))


def _testo(f: Path) -> str | None:
    """Il testo del file, o None se non e' un file di testo (immagini, caratteri: non contengono parole)."""
    try:
        return f.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return None


def _schema(stringhe: list[str]) -> re.Pattern:
    return re.compile("|".join(re.escape(s) for s in sorted(stringhe, key=len, reverse=True)), re.IGNORECASE)


def trovate(radici: list[str], stringhe: list[str], eccezioni: set[str], base: Path = RADICE_PROGETTO) -> tuple[list[str], dict[str, int]]:
    """(occorrenze «file: stringa» fuori dalle eccezioni, file di testo esaminati per radice)."""
    schema = _schema(stringhe)
    out: list[str] = []
    esaminati: dict[str, int] = {}
    for rel in radici:
        radice = base / rel
        assert radice.exists(), f"guardia_corso.radici: {rel} non esiste piu'"
        n = 0
        for f in _file_di(radice):
            testo = _testo(f)
            if testo is None:
                continue
            n += 1
            nome = f.relative_to(base).as_posix()
            if nome in eccezioni:
                continue
            out += [f"{nome}: {m}" for m in sorted({x.group(0) for x in schema.finditer(testo)}) + sorted(
                {x.group(0) for x in schema.finditer(f.name)})]
        esaminati[rel] = n
    return out, esaminati


def test_la_guardia_e_dichiarata_per_intero():
    assert G["_why"] and G["stringhe"] and G["radici"] and "patowari" in G["stringhe"]
    # ogni stringa lasciata fuori dall'elenco generale del repo vecchio ha il suo perche'
    generale = set(CFG["vietati_repo_vecchio"]["stringhe"])
    fuori = generale - set(G["stringhe"])
    assert fuori == set(G["non_guardate"]["stringhe"]) and G["non_guardate"]["_why"], sorted(fuori)
    assert set(G["stringhe"]) <= generale
    assert G["terzi_o3"]["_why"] and "nebula" in G["terzi_o3"]["stringhe"] and not set(G["terzi_o3"]["stringhe"]) & generale
    for e in G["eccezioni"]:
        assert e["file"] and e["_why"], e


def test_nessuna_stringa_del_repo_vecchio_nei_file_per_gli_studenti():
    eccezioni = {e["file"] for e in G["eccezioni"]}
    errori, esaminati = trovate(G["radici"], TUTTE, eccezioni)
    assert not errori, "\n".join(errori[:60])
    vuote = [r for r, n in esaminati.items() if n == 0]
    assert not vuote, f"radici senza file di testo: {vuote}"
    assert sum(esaminati.values()) >= G["file_minimi_attesi"], esaminati


def test_ogni_eccezione_serve_ancora():
    """Un'eccezione che non copre piu' nessuna occorrenza va tolta dal config: non deve restare una porta aperta."""
    for e in G["eccezioni"]:
        f = RADICE_PROGETTO / e["file"]
        assert f.is_file(), f"eccezione su un file che non esiste: {e['file']}"
        assert _schema(TUTTE).search(f.read_text(encoding="utf-8")), f"eccezione inutile: {e['file']}"


def test_il_nome_non_esce_dalle_rotte_nemmeno_dai_file_in_eccezione(client_dentro):
    """Le eccezioni sono file interni: quello che contengono non deve arrivare al browser (bibliografia spenta)."""
    r = client_dentro.get("/api/bibliografia?lingua=it")
    assert r.status_code == 404
    schema = _schema(TUTTE)
    for rotta in ("/api/livelli?lingua=it", "/api/officina/cornice?lingua=it", "/api/officina/percorso?lingua=it",
                  "/api/officina/esercizi/8?lingua=it", "/api/officina/esercizi/16?lingua=it", "/api/officina/pillole/PO2.N1?lingua=it",
                  "/api/officina/pillole/PO5.2?lingua=it", "/api/officina/pillole/PO10.1?lingua=en", "/api/officina/esercizi/9?lingua=it",
                  "/api/officina/pillole/PO3.N1?lingua=it", "/api/officina/pillole/PO3.1?lingua=en", "/api/officina/pillole/PO10.2?lingua=it"):
        risposta = client_dentro.get(rotta)
        assert risposta.status_code == 200, rotta
        assert not schema.search(risposta.text), f"{rotta}: {schema.search(risposta.text).group(0)}"


@pytest.mark.parametrize("stringa", ["patowari", "AI-Enhanced-Sales-Campaign-CRM", "crm_adottato", "REPO-PATOWARI",
                                     "nebula-insurance-crm", "NEBULA-CRM", "nebula-agents", "BrokerUser"])
def test_la_guardia_scatta_se_il_nome_ricompare(tmp_path, stringa):
    """Prova negativa: il nome rimesso in un file servito (testo, nome del file, maiuscole diverse) fa fallire la guardia."""
    (tmp_path / "webapp" / "animazioni").mkdir(parents=True)
    (tmp_path / "webapp" / "animazioni" / "scena.js").write_text(f"// tratto da {stringa.upper()}\n", encoding="utf-8")
    (tmp_path / "webapp" / "pulita.js").write_text("// niente da segnalare\n", encoding="utf-8")
    (tmp_path / "webapp" / "figura.png").write_bytes(b"\x89PNG\xff\xfe\x00")
    errori, esaminati = trovate(["webapp"], TUTTE, set(), base=tmp_path)
    assert len(errori) == 1 and errori[0].startswith("webapp/animazioni/scena.js: ") and esaminati == {"webapp": 2}
    assert trovate(["webapp"], TUTTE, {"webapp/animazioni/scena.js"}, base=tmp_path)[0] == []
    (tmp_path / "webapp" / f"{stringa}.txt").write_text("pulito\n", encoding="utf-8")
    assert any(e.startswith(f"webapp/{stringa}.txt: ") for e in trovate(["webapp"], TUTTE, set(), base=tmp_path)[0])
    with pytest.raises(AssertionError, match="non esiste piu'"):
        trovate(["cartella_sparita"], TUTTE, set(), base=tmp_path)


# ---------------------------------------------------------------------------------------------------------------------
# L1-ETICHETTE (decisione di France 25/11/2026, risposta 4.1 a): il Livello 1 usa le parole dell'Officina. Le etichette
# maiuscole del repo vecchio («Interested», «Not Interested»...) e «classificatore» non tornano nei testi visibili del
# Livello 1, salvo le eccezioni motivate. Radici, regole, chiavi saltate ed eccezioni: campagne_crm.json → guardia_livello1.

G1 = CFG["guardia_livello1"]
REGOLE_L1 = {r["nome"]: re.compile(r["schema"], 0 if r["maiuscole_contano"] else re.IGNORECASE) for r in G1["regole"]}


def file_livello1(base: Path = RADICE_PROGETTO) -> list[Path]:
    """I file del Livello 1 guardati: le radici dichiarate e le scene dei componenti delle lezioni."""
    out: list[Path] = []
    for rel in G1["radici"]:
        trovati = sorted(base.glob(rel))
        assert trovati, f"guardia_livello1.radici: {rel} non trova nessun file"
        for t in trovati:
            out += _file_di(t)
    for lezione in sorted((base / "dati" / "lezioni").glob("*.json")):
        componente = json.loads(lezione.read_text(encoding="utf-8"))["componente"]
        scena = base / G1["cartella_scene"] / f"{componente}.js"
        assert scena.is_file(), f"{lezione.name}: la scena {scena.name} non esiste"
        out.append(scena)
    return sorted(set(out))


def stringhe_visibili(nodo, percorso: str = ""):
    """(percorso, stringa) di ogni testo che puo' arrivare allo studente. Negli elenchi un oggetto con «id» e' [id=...]."""
    if isinstance(nodo, dict):
        for k, v in nodo.items():
            if k.startswith("_") or (k in G1["chiavi_riferimento"] and isinstance(v, str)):
                continue
            sotto = f"{percorso}.{k}" if percorso else k
            yield sotto, k
            yield from stringhe_visibili(v, sotto)
    elif isinstance(nodo, list):
        for x in nodo:
            yield from stringhe_visibili(x, percorso + (f"[id={x['id']}]" if isinstance(x, dict) and isinstance(x.get("id"), str) else "[*]"))
    elif isinstance(nodo, str):
        yield percorso, nodo


def occorrenze_livello1(base: Path = RADICE_PROGETTO) -> list[tuple[str, str, str, str]]:
    """(file, percorso, regola, parola trovata) per ogni occorrenza; per i file non JSON il percorso e' «riga N»."""
    out = []
    for f in file_livello1(base):
        nome = f.relative_to(base).as_posix()
        testo = f.read_text(encoding="utf-8")
        voci = (stringhe_visibili(json.loads(testo)) if f.suffix == ".json"
                else ((f"riga {n}", r) for n, r in enumerate(testo.splitlines(), 1)))
        for percorso, s in voci:
            for regola, schema in REGOLE_L1.items():
                out += [(nome, percorso, regola, m.group(0)) for m in schema.finditer(s)]
    return out


def _coperta(occ, e) -> bool:
    return occ[0] == e["file"] and occ[2] == e["regola"] and re.search(e["percorso"], occ[1]) is not None


def test_la_guardia_del_livello1_e_dichiarata_per_intero():
    assert G1["_why"] and G1["radici"] and G1["cartella_scene"] and G1["chiavi_riferimento"]
    assert set(REGOLE_L1) == {"etichette maiuscole del repo vecchio", "classificatore"}
    for e in G1["eccezioni"]:
        assert e["file"] and e["percorso"] and e["_why"] and e["regola"] in REGOLE_L1, e


def test_livello1_senza_etichette_maiuscole_ne_classificatore():
    occ = occorrenze_livello1()
    fuori = [o for o in occ if not any(_coperta(o, e) for e in G1["eccezioni"])]
    assert not fuori, "\n".join(f"{f} {p}: {r} «{m}»" for f, p, r, m in fuori[:60])


def test_ogni_eccezione_del_livello1_serve_ancora():
    occ = occorrenze_livello1()
    inutili = [e["file"] + " " + e["percorso"] for e in G1["eccezioni"] if not any(_coperta(o, e) for o in occ)]
    assert not inutili, f"eccezioni che non coprono piu' niente: {inutili}"


def test_il_livello1_usa_le_etichette_e_il_nome_dell_officina():
    """Le parole nuove ci sono davvero: etichette in minuscolo nel laboratorio P3.5 e «agente delle risposte» nella domanda."""
    scenario = json.loads((RADICE_PROGETTO / "dati/lezioni/trova_errore.json").read_text(encoding="utf-8"))["scenario"]
    assert {r["etichetta_llm"] for r in scenario["risposte"]} == {"interested", "not interested", "maybe interested"}
    lotto = (RADICE_PROGETTO / "strumenti/domande_autori/lotto_m3_trova_errore.json").read_text(encoding="utf-8")
    assert "agente delle risposte" in lotto and "reply agent" in lotto


@pytest.mark.parametrize("riga, regola", [('{"it": "L\'LLM scrive «Not Interested»"}', "etichette maiuscole del repo vecchio"),
                                          ('{"en": "Interested"}', "etichette maiuscole del repo vecchio"),
                                          ('{"it": "Il Classificatore delle risposte"}', "classificatore"),
                                          ('{"en": "The reply classifier"}', "classificatore")])
def test_la_guardia_del_livello1_scatta(tmp_path, riga, regola):
    """Prova negativa su una copia minima: la parola rimessa in un testo visibile viene trovata; in una chiave interna no."""
    (tmp_path / "dati" / "lezioni").mkdir(parents=True)
    (tmp_path / G1["cartella_scene"]).mkdir(parents=True)
    for rel in G1["radici"]:
        f = tmp_path / rel.replace("*", "x").replace("[1-6]", "1")
        f.parent.mkdir(parents=True, exist_ok=True)
        if not f.suffix:
            f.mkdir(exist_ok=True)
            continue
        f.write_text("{}" if f.suffix == ".json" else "", encoding="utf-8")
    (tmp_path / "dati" / "lezioni" / "l.json").write_text('{"componente": "scena", "_nota": "Not Interested", "id": "classificatore"}', encoding="utf-8")
    (tmp_path / G1["cartella_scene"] / "scena.js").write_text("// pulita\n", encoding="utf-8")
    assert occorrenze_livello1(tmp_path) == []
    (tmp_path / "dati" / "corso_v1.json").write_text(riga, encoding="utf-8")
    trovate = occorrenze_livello1(tmp_path)
    assert [(o[0], o[2]) for o in trovate] == [("dati/corso_v1.json", regola)]
