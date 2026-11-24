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
