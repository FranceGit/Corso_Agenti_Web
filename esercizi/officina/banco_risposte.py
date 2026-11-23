"""Banco di prova del difetto di «campagne-crm» (O2, esercizio 8; tappa 1 dell'esercizio 16): il file replies.py.

Il difetto (piantato apposta nel repo didattico del corso, esercizi/officina/materiale/o2/campagne-crm): la funzione
status_from_label controlla `"interested" in label` PRIMA di `"not interested" in label`. Poiche' «not interested»
contiene «interested», ogni rifiuto diventa «interested» (il README del repo vanta «not interested: 0»).

Il banco ESEGUE il file dello studente, quindi:
  1. prima lo controlla sull'albero sintattico (import ammessi, niente eval/exec/open, niente attributi «__»);
  2. poi lo esegue in un processo Python separato e isolato (-I), con un tempo massimo, senza rete ne' file;
  3. restituisce SOLO, per ogni etichetta dei casi fissi, lo stato uscito (o «errore: Tipo»).
Gli esiti finiscono nella fotografia del tentativo: la correzione resta una funzione pura e la ricorrezione
identica, anche se il banco cambiasse in futuro.
Casi, funzione provata, import ammessi, nomi vietati e tempi stanno in esercizi/config/campagne_crm.json → banco
(nessun valore qui): se una chiave manca il modulo non si carica e l'errore la nomina.
"""
from __future__ import annotations

import ast
import json
import os
import subprocess
import sys
from pathlib import Path

FILE_CONFIG = Path(__file__).resolve().parent.parent / "config" / "campagne_crm.json"


def _config() -> dict:
    dati = json.loads(FILE_CONFIG.read_text(encoding="utf-8"))
    if "banco" not in dati:
        raise KeyError(f"{FILE_CONFIG}: manca la sezione 'banco'")
    banco = dati["banco"]
    attese = ("file", "funzione", "gruppi", "casi", "import_ammessi", "nomi_vietati", "lunghezza_massima_caratteri",
              "tempo_massimo_secondi", "variabili_ambiente_passate")
    mancanti = [k for k in attese if k not in banco]
    if mancanti:
        raise KeyError(f"{FILE_CONFIG}: nella sezione 'banco' mancano {mancanti}")
    etichette = [c[0] for c in banco["casi"]]
    if len(set(etichette)) != len(etichette):
        raise ValueError(f"{FILE_CONFIG}: banco.casi ha etichette ripetute")
    fuori = sorted({c[2] for c in banco["casi"]} ^ set(banco["gruppi"]))
    if fuori:
        raise ValueError(f"{FILE_CONFIG}: banco.gruppi e i gruppi dei casi non coincidono: {fuori}")
    return banco


_B = _config()
FILE = _B["file"]
FUNZIONE = _B["funzione"]
IMPORT_AMMESSI = set(_B["import_ammessi"])
NOMI_VIETATI = set(_B["nomi_vietati"])
LUNGHEZZA_MASSIMA = _B["lunghezza_massima_caratteri"]
TEMPO_MASSIMO = _B["tempo_massimo_secondi"]
# etichetta restituita dal modello -> stato atteso; e i casi di ogni gruppo, nell'ordine del config
CASI = {etichetta: atteso for etichetta, atteso, _ in _B["casi"]}
GRUPPI = {g: [etichetta for etichetta, _, gruppo in _B["casi"] if gruppo == g] for g in _B["gruppi"]}


def mostra(etichetta: str) -> str:
    """L'etichetta com'e' scritta, con gli spazi all'inizio e alla fine resi visibili (per i messaggi allo studente)."""
    corpo = etichetta.strip(" ")
    prima = len(etichetta) - len(etichetta.lstrip(" "))
    dopo = len(etichetta) - len(etichetta.rstrip(" ")) if corpo else 0
    return "«" + "␣" * prima + corpo + "␣" * dopo + "»"


def violazioni(codice: str) -> list[str]:
    """Cosa impedisce di eseguire il file (elenco vuoto = ammesso)."""
    if len(codice) > LUNGHEZZA_MASSIMA:
        return [f"file troppo lungo ({len(codice)} caratteri, massimo {LUNGHEZZA_MASSIMA})"]
    try:
        albero = ast.parse(codice)
    except SyntaxError as e:
        return [f"errore di sintassi alla riga {e.lineno}: {e.msg}"]
    out = []
    for nodo in ast.walk(albero):
        if isinstance(nodo, ast.Import):
            for a in nodo.names:
                if a.name not in IMPORT_AMMESSI:
                    out.append(f"riga {nodo.lineno}: import di '{a.name}' non ammesso")
        elif isinstance(nodo, ast.ImportFrom):
            if (nodo.module or "") not in IMPORT_AMMESSI or nodo.level:
                out.append(f"riga {nodo.lineno}: import da '{nodo.module}' non ammesso")
        elif isinstance(nodo, ast.Name) and nodo.id in NOMI_VIETATI:
            out.append(f"riga {nodo.lineno}: '{nodo.id}' non ammesso")
        elif isinstance(nodo, ast.Attribute) and nodo.attr.startswith("__"):
            out.append(f"riga {nodo.lineno}: attributo '{nodo.attr}' non ammesso")
        elif isinstance(nodo, ast.Constant) and isinstance(nodo.value, str) and "__" in nodo.value and "import" in nodo.value:
            out.append(f"riga {nodo.lineno}: stringa sospetta")
    return out


def _ambiente_minimo() -> dict:
    return {k: os.environ[k] for k in _B["variabili_ambiente_passate"] if k in os.environ}


def esegui(codice: str, timeout_secondi: float | None = None) -> dict:
    """{"ammesso": bool, "violazioni": [...], "esiti": {etichetta: stato uscito}, "errore": str|None}."""
    tempo = TEMPO_MASSIMO if timeout_secondi is None else timeout_secondi
    v = violazioni(codice)
    if v:
        return {"ammesso": False, "violazioni": v, "esiti": {}, "errore": None}
    ingresso = json.dumps({"codice": codice, "funzione": FUNZIONE, "file": FILE, "etichette": list(CASI)})
    try:
        r = subprocess.run([sys.executable, "-I", __file__], input=ingresso, capture_output=True, text=True,
                           timeout=tempo, env=_ambiente_minimo(), encoding="utf-8")
    except subprocess.TimeoutExpired:
        return {"ammesso": True, "violazioni": [], "esiti": {}, "errore": f"tempo scaduto ({tempo:g} s): c'e' un ciclo infinito?"}
    try:
        uscita = json.loads(r.stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        return {"ammesso": True, "violazioni": [], "esiti": {},
                "errore": "il file non si e' caricato: " + (r.stderr.strip().splitlines() or ["?"])[-1][:200]}
    return {"ammesso": True, "violazioni": [], "esiti": uscita.get("esiti", {}), "errore": uscita.get("errore")}


def valuta(esiti: dict) -> dict:
    """Per gruppo: casi giusti e sbagliati (con cosa e' uscito)."""
    out = {}
    for gruppo, casi in GRUPPI.items():
        giusti = [c for c in casi if esiti.get(c) == CASI[c]]
        out[gruppo] = {"giusti": giusti, "sbagliati": {c: esiti.get(c, "nessun esito") for c in casi if c not in giusti}}
    return out


# ---------------------------------------------------------------- processo figlio (python -I banco_risposte.py)

def _figlio() -> None:  # pragma: no cover - eseguito in un processo separato, coperto dai test tramite esegui()
    import builtins

    dati = json.loads(sys.stdin.read())
    esegui_codice, compila = builtins.exec, builtins.compile
    for nome in ("open", "eval", "exec", "compile", "input", "breakpoint", "help"):
        setattr(builtins, nome, None)
    spazio: dict = {"__name__": Path(dati["file"]).stem}
    try:
        esegui_codice(compila(dati["codice"], dati["file"], "exec"), spazio)  # codice gia' controllato
        funzione = spazio[dati["funzione"]]
        if not callable(funzione):
            raise TypeError("non e' una funzione")
    except Exception as e:
        print(json.dumps({"esiti": {}, "errore": f"il file non definisce una funzione {dati['funzione']} utilizzabile ({type(e).__name__}: {e})"}))
        return
    esiti = {}
    for etichetta in dati["etichette"]:
        try:
            r = funzione(etichetta)
            esiti[etichetta] = r if isinstance(r, str) else f"errore: restituisce {type(r).__name__}, non un testo"
        except Exception as e:
            esiti[etichetta] = f"errore: {type(e).__name__}"
    print(json.dumps({"esiti": esiti, "errore": None}))


if __name__ == "__main__":  # pragma: no cover
    _figlio()
