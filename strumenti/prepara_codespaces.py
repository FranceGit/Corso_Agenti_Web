"""Genera codespaces_modello/: il contenuto del repo che lo studente apre in GitHub Codespaces (FranceGit/corso-officina).

Uso (dalla radice del progetto):
    python strumenti/prepara_codespaces.py            # rigenera la cartella
    python strumenti/prepara_codespaces.py --verifica # esce con 1 se la cartella non corrisponde alle fonti

Fonti (uniche fonti di verita', la cartella generata NON si modifica a mano):
  - strumenti/codespaces/          devcontainer, README, requirements, .gitignore, pytest, strumenti (pacchetto, ricetta,
                                   valuta, canarino, codespaces/segreto.py di O6), test del repo studente
  - esercizi/assistente/           l'assistente libero (O5), diventa assistente/ in radice
  - esercizi/officina/materiale/   materiale e file di partenza delle unita' O1-O10, diventa officina/o1..o10
  - esercizi/officina/agentops.py, simulatore_recinto.py   codice del corso che il portale usa per correggere e lo
                                   studente per provare (O7-O8, O9-O10). Il banco dell'esercizio 8 NON va nel Codespace
                                   (V5): lo studente prova con officina/o2/test_risposte.py, che non ne ha bisogno
Solo esercizi e assistente: NON il corso (lezioni, domande, portale restano sul server).
Un test (esercizi/tests/test_officina_kit.py) verifica che la cartella sia allineata alle fonti.
"""
from __future__ import annotations

import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
DESTINAZIONE = RADICE / "codespaces_modello"
KIT = RADICE / "strumenti" / "codespaces"
MATERIALE = RADICE / "esercizi" / "officina" / "materiale"
# outbox: cartella che campagne-crm (O2) crea quando gira; una prova fatta per sbaglio dentro l'originale non deve
# finire nel Codespace
SALTA = {"__pycache__", ".pytest_cache", "outbox"}

INIZIO_OFFICINA = '"""Esercizi dell\'Officina (O1-O10): materiale, file di partenza e codice del corso condiviso con il portale."""\n'
# copie di lavoro: il file di partenza difettoso, col nome che lo studente modifica (e che pacchetto.py raccoglie)
COPIE_DI_LAVORO = {
    "officina/o1/.dockerignore": "o1/dockerignore.iniziale",
    "officina/o3/lead-create-request.schema.json": "o3/lead-create-request.iniziale.json",
    "officina/o3/permessi_agente.json": "o3/permessi_agente.iniziale.json",
    "officina/o4/mcp.json": "o4/mcp.iniziale.json",
    "officina/o4/server_crm.json": "o4/server_crm.iniziale.json",
    "officina/o5/assistente.json": "o5/assistente.iniziale.json",
    "officina/o5/schema_qualifica.json": "o5/schema_qualifica.iniziale.json",
    "officina/o6/devcontainer.json": "o6/devcontainer_da_sistemare.json",
    "officina/o7/ricetta.json": "o7/ricetta.iniziale.json",
    "officina/o7/valuta_agente.yml": "o7/valuta_agente.iniziale.yml",
    "officina/o7/rilascio.json": "o7/rilascio.iniziale.json",
    "officina/o8/agente/strumentazione.py": "o8/strumentazione.iniziale.py",
    "officina/o8/telemetria.json": "o8/telemetria.iniziale.json",
    "officina/o8/allarmi.json": "o8/allarmi.iniziale.json",
    "officina/o8/valutazione/casi.jsonl": "o8/casi.iniziale.jsonl",
    "officina/o9/politica_agente.json": "o9/politica_agente.iniziale.json",
    "officina/o9/config_modello.json": "o9/config_modello.iniziale.json",
    "officina/o9/gitignore_progetto": "o9/gitignore.iniziale",  # non «.gitignore»: dentro la cartella agirebbe davvero
    "officina/o9/registro.json": "o9/registro.iniziale.json",
}
# progetto finale (O10): la cartella del progetto parte dalle versioni difettose di O1-O9 (stessi file iniziali di e16)
_O10 = "officina/o10/agente_crm/"
COPIE_DI_LAVORO.update({_O10 + dest: sorgente for dest, sorgente in {
    "Dockerfile": "o10/partenza/Dockerfile",
    "docker-compose.yml": "o10/partenza/docker-compose.yml",
    "requirements.txt": "o10/partenza/requirements.txt",
    "app/replies.py": "o2/campagne-crm/replies.py",
    "schema/lead.schema.json": "o10/partenza/schema/lead.schema.json",
    "strumenti_crm.json": "o10/partenza/strumenti_crm.json",
    "mcp.json": "o10/partenza/mcp.json",
    "assistente.json": "o5/assistente.iniziale.json",
    ".devcontainer/devcontainer.json": "o6/devcontainer_da_sistemare.json",
    "versioni.json": "o10/partenza/versioni.json",
    "istruzioni_smistatore.md": "o10/partenza/istruzioni_smistatore.md",
    ".github/workflows/valutazioni.yml": "o10/partenza/valutazioni.yml",
    "tracce.json": "o10/partenza/tracce.json",
    "politica_agente.json": "o9/politica_agente.iniziale.json",
    "registro.json": "o9/registro.iniziale.json",
    "corpus_attacchi.json": "o10/partenza/corpus_attacchi.json",
    "CONSEGNA.json": "o10/partenza/CONSEGNA.json",
}.items()})
# codice del corso condiviso fra correttore e Codespace (stesse funzioni, stesso esito)
CODICE_CONDIVISO = {
    "officina/agentops.py": "agentops.py",
    "officina/simulatore_recinto.py": "simulatore_recinto.py",
}
STRUMENTI_KIT = {
    "strumenti/pacchetto.py": "pacchetto.py",
    "strumenti/ricetta.py": "ricetta.py",
    "strumenti/valuta.py": "valuta.py",
    "strumenti/canarino.py": "canarino.py",
    "tests/test_assistente.py": "test_assistente_kit.py",
    "tests/test_strumenti_officina.py": "test_strumenti_officina_kit.py",
    # O6 (LOTTO2, «La chiave nel segreto del Codespace»): il comando che dice «presente/assente» senza mai il valore;
    # la scheda PO6.N5 lo mostra come «python strumenti/codespaces/segreto.py NOME»
    "strumenti/codespaces/segreto.py": "segreto.py",
    "tests/test_segreto.py": "test_segreto_kit.py",
}


def _file_di(cartella: Path) -> list[Path]:
    return sorted(p for p in cartella.rglob("*") if p.is_file() and not (set(p.relative_to(cartella).parts) & SALTA))


def piano() -> dict[str, bytes]:
    """percorso relativo nella destinazione -> contenuto."""
    out: dict[str, bytes] = {}

    def da(f: Path) -> bytes:
        return f.read_bytes()

    out[".devcontainer/devcontainer.json"] = da(KIT / "devcontainer.json")
    out["README.md"] = da(KIT / "README.md")
    out["requirements.txt"] = da(KIT / "requirements.txt")
    out[".gitignore"] = da(KIT / "gitignore")
    out["pytest.ini"] = da(KIT / "pytest_kit.ini")
    out["conftest.py"] = da(KIT / "conftest_kit.py")
    for dest, sorgente in STRUMENTI_KIT.items():
        out[dest] = da(KIT / sorgente)
    for f in _file_di(RADICE / "esercizi" / "assistente"):
        out["assistente/" + f.relative_to(RADICE / "esercizi" / "assistente").as_posix()] = da(f)
    out["officina/__init__.py"] = INIZIO_OFFICINA.encode("utf-8")
    for dest, sorgente in CODICE_CONDIVISO.items():
        out[dest] = da(RADICE / "esercizi" / "officina" / sorgente)
    for f in _file_di(MATERIALE):
        out["officina/" + f.relative_to(MATERIALE).as_posix()] = da(f)
    for dest, sorgente in COPIE_DI_LAVORO.items():
        out[dest] = da(MATERIALE / sorgente)
    return out


def differenze(atteso: dict[str, bytes]) -> list[str]:
    presenti = {f.relative_to(DESTINAZIONE).as_posix() for f in _file_di(DESTINAZIONE)} if DESTINAZIONE.is_dir() else set()
    diff = [f"manca {p}" for p in sorted(set(atteso) - presenti)]
    diff += [f"in piu' {p}" for p in sorted(presenti - set(atteso))]
    diff += [f"diverso {p}" for p in sorted(set(atteso) & presenti)
             if (DESTINAZIONE / p).read_bytes().replace(b"\r\n", b"\n") != atteso[p].replace(b"\r\n", b"\n")]
    return diff


def scrivi(atteso: dict[str, bytes]) -> None:
    if DESTINAZIONE.is_dir():
        for f in _file_di(DESTINAZIONE):
            if f.relative_to(DESTINAZIONE).as_posix() not in atteso:
                f.unlink()
    for p, contenuto in atteso.items():
        f = DESTINAZIONE / p
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(contenuto)
    for d in sorted((d for d in DESTINAZIONE.rglob("*") if d.is_dir()), key=lambda d: -len(d.parts)):
        if not any(d.iterdir()):
            d.rmdir()


def main(argv: list[str]) -> int:
    atteso = piano()
    if "--verifica" in argv:
        diff = differenze(atteso)
        for d in diff:
            print(d)
        print("codespaces_modello allineato alle fonti" if not diff else f"{len(diff)} differenze: rigenera con python strumenti/prepara_codespaces.py")
        return 1 if diff else 0
    scrivi(atteso)
    print(f"scritti {len(atteso)} file in {DESTINAZIONE}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
