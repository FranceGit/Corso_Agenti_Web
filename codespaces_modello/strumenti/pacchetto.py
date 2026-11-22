"""Pacchetto di consegna dell'Officina: raccoglie i file di un'unita' in un JSON da importare nel portale.

Uso, dalla radice del repo:   python strumenti/pacchetto.py o2
Progetto finale a tappe:      python strumenti/pacchetto.py o10 --tappa 1   (senza --tappa: tutto il progetto)
Scrive consegne/consegna_o2.json (cartella ignorata da git) e lo stampa: copialo nel portale, esercizio
dell'unita', riquadro «Importa il pacchetto». Il voto lo da' il portale; qui si controlla solo che i file ci
siano e che non contengano chiavi (se ne trova una, si ferma: una chiave non deve uscire dal codespace).
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
FORMATO = "consegna-officina/1"
UNITA = {
    "o1": (7, {"Dockerfile": "officina/o1/Dockerfile", "docker-compose.yml": "officina/o1/docker-compose.yml",
               ".dockerignore": "officina/o1/.dockerignore"}),
    "o2": (8, {"app/agents/response_classifier.py": "officina/o2/crm_adottato/app/agents/response_classifier.py",
               "requirements.txt": "officina/o2/crm_adottato/requirements.txt",
               "Dockerfile": "officina/o2/crm_adottato/Dockerfile",
               "docker-compose.yml": "officina/o2/crm_adottato/docker-compose.yml",
               ".env.example": "officina/o2/crm_adottato/.env.example"}),
    "o3": (9, {"lead-create-request.schema.json": "officina/o3/lead-create-request.schema.json",
               "permessi_agente.json": "officina/o3/permessi_agente.json"}),
    "o4": (10, {"mcp.json": "officina/o4/mcp.json", "server_crm.json": "officina/o4/server_crm.json"}),
    "o5": (11, {"assistente.json": "officina/o5/assistente.json", "schema_qualifica.json": "officina/o5/schema_qualifica.json"}),
    "o6": (12, {"devcontainer.json": "officina/o6/devcontainer.json"}),
    "o7": (13, {"ricetta.json": "officina/o7/ricetta.json",
               ".github/workflows/valuta_agente.yml": "officina/o7/valuta_agente.yml",
               "rilascio.json": "officina/o7/rilascio.json"}),
    "o8": (14, {"agente/strumentazione.py": "officina/o8/agente/strumentazione.py",
               "telemetria.json": "officina/o8/telemetria.json",
               "allarmi.json": "officina/o8/allarmi.json",
               "valutazione/casi.jsonl": "officina/o8/valutazione/casi.jsonl"}),
    "o9": (15, {"politica_agente.json": "officina/o9/politica_agente.json",
               "config_modello.json": "officina/o9/config_modello.json",
               ".gitignore": "officina/o9/gitignore_progetto",
               "registro.json": "officina/o9/registro.json"}),
    "o10": (16, {f: f"officina/o10/agente_crm/{f}" for f in (
        "Dockerfile", "docker-compose.yml", "requirements.txt", "app/agents/response_classifier.py", "schema/lead.schema.json",
        "strumenti_crm.json", "mcp.json", "assistente.json", ".devcontainer/devcontainer.json", "versioni.json",
        "istruzioni_smistatore.md", ".github/workflows/valutazioni.yml", "tracce.json", "politica_agente.json", "registro.json",
        "corpus_attacchi.json", "CONSEGNA.json")}),
}
# Progetto finale (O10): i file di ogni tappa (CONSEGNA.json va in ogni pacchetto di tappa)
TAPPE = {"o10": {
    1: ("Dockerfile", "docker-compose.yml", "requirements.txt", "app/agents/response_classifier.py", "schema/lead.schema.json"),
    2: ("strumenti_crm.json", "mcp.json", "assistente.json"),
    3: (".devcontainer/devcontainer.json", "versioni.json", "istruzioni_smistatore.md", ".github/workflows/valutazioni.yml", "tracce.json"),
    4: ("politica_agente.json", "registro.json", "corpus_attacchi.json"),
}}
FILE_COMUNI_TAPPA = ("CONSEGNA.json",)
FORME_CHIAVE = re.compile(r"(gsk_[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|sk-[A-Za-z0-9_-]{20,})")


def pacchetto(unita: str, tappa: int | None = None) -> dict:
    if unita not in UNITA:
        raise SystemExit(f"unita' '{unita}' sconosciuta: scegli fra {', '.join(UNITA)}")
    numero, mappa = UNITA[unita]
    if tappa is not None:
        if unita not in TAPPE or tappa not in TAPPE[unita]:
            raise SystemExit(f"--tappa vale solo per {', '.join(TAPPE)} (tappe {', '.join(map(str, sorted(TAPPE.get(unita, TAPPE['o10']))))})")
        scelti = TAPPE[unita][tappa] + FILE_COMUNI_TAPPA
        mappa = {k: v for k, v in mappa.items() if k in scelti}
    file = {}
    for nome, percorso in mappa.items():
        f = RADICE / percorso
        if not f.is_file():
            aiuto = " (copialo da officina/o2/env.example.iniziale e sistemalo)" if nome == ".env.example" else ""
            raise SystemExit(f"manca {percorso}{aiuto}")
        testo = f.read_text(encoding="utf-8")
        if FORME_CHIAVE.search(testo):
            raise SystemExit(f"{percorso} contiene qualcosa che sembra una chiave: toglila prima di consegnare (va nei segreti, non nei file)")
        file[nome] = testo
    p = {"formato": FORMATO, "esercizio": numero, "unita": unita.upper(), "file": file}
    if tappa is not None:
        p["tappa"] = tappa
    return p


def main(argv: list[str]) -> int:
    tappa = None
    if len(argv) == 4 and argv[2] == "--tappa" and argv[3].isdigit():
        tappa = int(argv[3])
        argv = argv[:2]
    if len(argv) != 2:
        print(__doc__)
        return 2
    p = pacchetto(argv[1].lower(), tappa)
    nome = argv[1].lower() + (f"_tappa{tappa}" if tappa is not None else "")
    uscita = RADICE / "consegne" / f"consegna_{nome}.json"
    uscita.parent.mkdir(exist_ok=True)
    testo = json.dumps(p, ensure_ascii=False, indent=1)
    uscita.write_text(testo, encoding="utf-8")
    print(testo)
    print(f"\n# salvato in {uscita.relative_to(RADICE)}: copia il JSON qui sopra nel portale (esercizio {p['esercizio']})", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
