"""Letture statiche comuni agli esercizi 13-16 dell'Officina (JSON, JSONL, segreti nei valori, .gitignore).

Come esercizi/officina/analisi.py: funzioni pure, mai un'eccezione su un file scritto male (restituiscono un esito
leggibile), perche' un file rotto e' un risultato da correggere, non un guasto del correttore.
"""
from __future__ import annotations

import json
import re

from . import analisi as A

NOME_VARIABILE = re.compile(r"^[A-Z][A-Z0-9_]{2,}$")  # «GROQ_API_KEY»: il NOME di una variabile, non un valore


def carica_json(testo: str) -> dict:
    """{"dati": oggetto} oppure {"errore": "..."}."""
    try:
        dati = json.loads(testo or "")
    except json.JSONDecodeError as e:
        return {"errore": f"JSON non valido alla riga {e.lineno}: {e.msg}"}
    if not isinstance(dati, dict):
        return {"errore": "serve un oggetto JSON { ... }"}
    return {"dati": dati}


def valori_segreti(nodo, percorso: str = "") -> list[str]:
    """Percorsi dei campi (testo) dal nome «da segreto» con un valore che non e' un segnaposto ne' il nome di una variabile."""
    out: list[str] = []
    if isinstance(nodo, dict):
        for k, v in nodo.items():
            p = f"{percorso}.{k}" if percorso else str(k)
            if isinstance(v, (dict, list)):
                out += valori_segreti(v, p)
            elif (isinstance(v, str) and not str(k).startswith("_") and A.valore_sembra_segreto(str(k), v)
                  and not NOME_VARIABILE.match(v.strip())):
                out.append(p)  # numeri (max_token: 512) e spiegazioni (_why_...) non sono chiavi
    elif isinstance(nodo, list):
        for i, v in enumerate(nodo):
            out += valori_segreti(v, f"{percorso}[{i}]")
    return out


def env_ignorato(gitignore: str) -> bool:
    """Una riga del .gitignore esclude il file .env (forme comuni: .env, /.env, .env*, *.env)."""
    righe = {r.strip() for r in (gitignore or "").splitlines() if r.strip() and not r.strip().startswith("#")}
    return bool(righe & {".env", "/.env", ".env*", "*.env", "**/.env"})


def contiene_valore(nodo, valore: str) -> bool:
    if isinstance(nodo, dict):
        return any(contiene_valore(v, valore) for v in nodo.values())
    if isinstance(nodo, list):
        return any(contiene_valore(v, valore) for v in nodo)
    return nodo == valore
