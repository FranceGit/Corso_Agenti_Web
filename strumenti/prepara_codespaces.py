"""Genera codespaces_modello/: il contenuto del repo che lo studente apre in GitHub Codespaces (FranceGit/corso-officina).

Uso (dalla radice del progetto):
    python strumenti/prepara_codespaces.py            # rigenera la cartella
    python strumenti/prepara_codespaces.py --verifica # esce con 1 se la cartella non corrisponde alle fonti

Fonti (uniche fonti di verita', la cartella generata NON si modifica a mano):
  - strumenti/codespaces/          devcontainer, README, requirements, .gitignore, pytest, strumenti (pacchetto, ricetta,
                                   valuta, canarino, codespaces/segreto.py di O6), test del repo studente
  - esercizi/assistente/           l'assistente libero (O5), diventa assistente/ in radice
  - esercizi/officina/materiale/   materiale e file di partenza delle unita' O1-O10, diventa officina/o1..o10
  - strumenti/codespaces/modelli/    modelli dei file di materiale che portano valori della config: oggi il workflow
                                   dell'esercizio 13 (versioni delle actions da parametri_esercizi.13 di
                                   esercizi/config/officina.json). Il file in materiale/ e' GENERATO da qui: non a mano
  - esercizi/officina/agentops.py, simulatore_recinto.py   codice del corso che il portale usa per correggere e lo
                                   studente per provare (O7-O8, O9-O10). Il banco dell'esercizio 8 NON va nel Codespace
                                   (V5): lo studente prova con officina/o2/test_risposte.py, che non ne ha bisogno
Solo esercizi e assistente: NON il corso (lezioni, domande, portale restano sul server).
Un test (esercizi/tests/test_officina_kit.py) verifica che la cartella sia allineata alle fonti.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
DESTINAZIONE = RADICE / "codespaces_modello"
KIT = RADICE / "strumenti" / "codespaces"
MATERIALE = RADICE / "esercizi" / "officina" / "materiale"
# outbox: cartella che campagne-crm (O2) crea quando gira; una prova fatta per sbaglio dentro l'originale non deve
# finire nel Codespace
SALTA = {"__pycache__", ".pytest_cache", "outbox"}
CONFIG_ESERCIZI = RADICE / "esercizi" / "config" / "officina.json"

# O7-APPROFONDIMENTI (24/11/2026): file di materiale generati da un modello + config, cosi' un valore verificato in rete
# (versione di una action) sta in un posto solo. Segnaposto «<<versione NOME>>»; NOME e' una chiave di
# parametri_esercizi.<esercizio>.versioni_actions_verificate. Nessun ripiego: un nome senza versione ferma tutto.
# O8-APPROFONDIMENTI (24/11/2026): anche il workflow di partenza del progetto finale (O10) prende le versioni dalla
# stessa config di O7. Un difetto voluto dell'esercizio (un'action su un ramo invece che su una versione) si dichiara
# con «<<ramo NOME>>»: scritto nel modello, mai una versione scritta a mano.
# O10-APPROFONDIMENTI (25/11/2026): nel progetto finale il file del controllo prima del rilascio e' un PEZZO PRONTO
# (o10/pronti/valutazioni.yml, gia' giusto): lo genera il modello valutazioni.pronto.yml.
MODELLI_MATERIALE = {
    "o7/valuta_agente.iniziale.yml": ("modelli/valuta_agente.iniziale.yml", "13"),
    "o10/pronti/valutazioni.yml": ("modelli/valutazioni.pronto.yml", "13"),
}
SEGNAPOSTO = re.compile(r"<<versione ([\w./-]+)>>")
SEGNAPOSTO_RAMO = re.compile(r"<<ramo ([\w./-]+)>>")
USES_SCRITTO_A_MANO = re.compile(r"uses:\s*actions/[\w.-]+@(?!<<versione |<<ramo )")


def riempi_modello(testo: str, versioni: dict[str, str], nome: str) -> str:
    """Sostituisce i segnaposto con le versioni della config. Si ferma se un'action ha la versione scritta a mano nel
    modello, se un segnaposto non ha versione o se ne resta uno."""
    if USES_SCRITTO_A_MANO.search(testo):
        raise ValueError(f"{nome}: versione di un'action scritta a mano nel modello (usa <<versione NOME>>)")

    def una(m: re.Match) -> str:
        if m.group(1) not in versioni:
            raise ValueError(f"{nome}: nessuna versione in config per «{m.group(1)}»")
        return versioni[m.group(1)]

    out = SEGNAPOSTO_RAMO.sub(lambda m: m.group(1), SEGNAPOSTO.sub(una, testo))
    if "<<" in out:
        raise ValueError(f"{nome}: segnaposto non riconosciuto")
    return out


def materiale_generato(config: Path = CONFIG_ESERCIZI) -> dict[str, bytes]:
    """percorso in materiale/ -> contenuto generato dal modello e dalla config."""
    parametri = json.loads(config.read_text(encoding="utf-8"))["parametri_esercizi"]
    out: dict[str, bytes] = {}
    for dest, (modello, esercizio) in MODELLI_MATERIALE.items():
        versioni = parametri[esercizio]["versioni_actions_verificate"]
        out[dest] = riempi_modello((KIT / modello).read_text(encoding="utf-8"), versioni, modello).encode("utf-8")
    return out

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
# progetto finale (O10): la cartella del progetto parte dagli stessi file iniziali dell'esercizio 16: i pezzi di nucleo da
# sistemare (o10/partenza/, o9/) e i pezzi pronti gia' giusti (o10/pronti/, alcuni presi da o2, o5, o6)
_O10 = "officina/o10/agente_crm/"
COPIE_DI_LAVORO.update({_O10 + dest: sorgente for dest, sorgente in {
    "Dockerfile": "o10/partenza/Dockerfile",
    "docker-compose.yml": "o10/partenza/docker-compose.yml",
    "requirements.txt": "o10/pronti/requirements.txt",
    "app/replies.py": "o10/pronti/replies.py",
    "schema/lead.schema.json": "o10/partenza/schema/lead.schema.json",
    "strumenti_crm.json": "o10/partenza/strumenti_crm.json",
    "mcp.json": "o10/partenza/mcp.json",
    "assistente.json": "o10/pronti/assistente.json",
    ".devcontainer/devcontainer.json": "o10/pronti/devcontainer.json",
    "versioni.json": "o10/partenza/versioni.json",
    "istruzioni_agente_risposte.md": "o10/partenza/istruzioni_agente_risposte.md",
    ".github/workflows/valutazioni.yml": "o10/pronti/valutazioni.yml",
    "tracce.json": "o10/partenza/tracce.json",
    "politica_agente.json": "o9/politica_agente.iniziale.json",
    "registro.json": "o9/registro.iniziale.json",
    "corpus_attacchi.json": "o10/pronti/corpus_attacchi.json",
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
    generati = materiale_generato()

    def da(f: Path) -> bytes:
        rel = f.relative_to(MATERIALE).as_posix() if f.is_relative_to(MATERIALE) else None
        return generati[rel] if rel in generati else f.read_bytes()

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


def differenze_materiale() -> list[str]:
    """I file di materiale generati devono essere uguali a modello + config."""
    return [f"materiale da rigenerare: {p}" for p, b in materiale_generato().items()
            if not (MATERIALE / p).is_file() or (MATERIALE / p).read_bytes().replace(b"\r\n", b"\n") != b]


def differenze(atteso: dict[str, bytes]) -> list[str]:
    presenti = {f.relative_to(DESTINAZIONE).as_posix() for f in _file_di(DESTINAZIONE)} if DESTINAZIONE.is_dir() else set()
    diff = [f"manca {p}" for p in sorted(set(atteso) - presenti)]
    diff += [f"in piu' {p}" for p in sorted(presenti - set(atteso))]
    diff += [f"diverso {p}" for p in sorted(set(atteso) & presenti)
             if (DESTINAZIONE / p).read_bytes().replace(b"\r\n", b"\n") != atteso[p].replace(b"\r\n", b"\n")]
    return diff


def scrivi(atteso: dict[str, bytes]) -> None:
    for p, contenuto in materiale_generato().items():
        (MATERIALE / p).write_bytes(contenuto)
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
        diff = differenze_materiale() + differenze(atteso)
        for d in diff:
            print(d)
        print("codespaces_modello allineato alle fonti" if not diff else f"{len(diff)} differenze: rigenera con python strumenti/prepara_codespaces.py")
        return 1 if diff else 0
    scrivi(atteso)
    print(f"scritti {len(atteso)} file in {DESTINAZIONE}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
