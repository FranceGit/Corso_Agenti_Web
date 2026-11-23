"""Banco di prova del repo didattico «campagne-crm» (O2): esegue il programma VERO con un modello FINTO dichiarato.

Nessuna chiamata di rete: al posto del servizio del modello risponde un trasporto finto di httpx, con le risposte
scritte in esercizi/config/campagne_crm.json (modello_finto). Il programma non viene modificato: gli si sostituisce
solo il client HTTP (funzione ai._client, prevista apposta) e si accorciano le sue attese.

Due usi:
  1. come modulo:  esegui(repo, scenario, cfg, ...) lancia un processo separato e restituisce l'esito (dict).
     Il processo separato serve perché i file del repo hanno nomi comuni (server.py, settings.py) che si
     confonderebbero con quelli del portale.
  2. come processo figlio (lo lancia esegui):
        python -I strumenti/campagne_crm_prova.py --repo <cartella> --scenario <nome> --config <json> --esito <json>

Scenari:
  settings        importa settings.py e dice che cosa succede (con o senza chiave)
  campagna        POST /campaign e GET /health col modello finto che risponde bene
  chiave_scaduta  POST /campaign col servizio finto che rifiuta la chiave (stato di modello_finto.stato_chiave_scaduta)
  blocco          chiama la campagna mentre un compito concorrente conta i passi che riesce a fare

L'esito va nel file --esito; l'uscita standard del processo è il log vero del programma (i suoi print).
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

SCENARI = ("settings", "campagna", "chiave_scaduta", "blocco")
FILE_CONFIG = Path(__file__).resolve().parent.parent / "esercizi" / "config" / "campagne_crm.json"


def carica_config(percorso: Path = FILE_CONFIG) -> dict:
    return json.loads(Path(percorso).read_text(encoding="utf-8"))


# ------------------------------------------------------------------ lato chiamante


def esegui(repo: Path, scenario: str, cfg: dict, *, con_chiave: bool = True, file_config: Path = FILE_CONFIG,
           cartella_esito: Path | None = None) -> dict:
    """Lancia lo scenario in un processo separato. Restituisce l'esito con in più «log» (uscita standard del
    programma), «errori» (uscita di errore) e «codice» (codice di esito del processo)."""
    if scenario not in SCENARI:
        raise ValueError(f"scenario sconosciuto: {scenario} (ammessi: {SCENARI})")
    repo = Path(repo).resolve()
    file_esito = Path(cartella_esito or repo.parent) / f"esito_{scenario}_{os.getpid()}.json"
    if file_esito.exists():
        file_esito.unlink()
    ambiente = {"PATH": os.environ.get("PATH", ""), "SYSTEMROOT": os.environ.get("SYSTEMROOT", ""),
                "PYTHONIOENCODING": "utf-8", "PYTHONDONTWRITEBYTECODE": "1"}
    if con_chiave:
        ambiente[cfg["variabili"]["chiave"]] = cfg["modello_finto"]["chiave_finta"]
    r = subprocess.run(
        [sys.executable, "-I", str(Path(__file__).resolve()), "--repo", str(repo), "--scenario", scenario,
         "--config", str(file_config), "--esito", str(file_esito)],
        capture_output=True, text=True, encoding="utf-8", env=ambiente, cwd=str(repo),
        timeout=cfg["prova"]["tempo_massimo_processo_secondi"])
    if not file_esito.exists():
        raise RuntimeError(f"il banco non ha scritto l'esito (codice {r.returncode}):\n{r.stdout}\n{r.stderr}")
    esito = json.loads(file_esito.read_text(encoding="utf-8"))
    file_esito.unlink()
    esito.update({"log": r.stdout, "errori": r.stderr, "codice": r.returncode})
    return esito


# ------------------------------------------------------------------ lato processo figlio


def _descrivi(errore: BaseException) -> dict:
    return {"tipo": type(errore).__name__, "testo": str(errore),
            "come_nel_terminale": f"{type(errore).__name__}: {errore}"}


def _trasporto_finto(cfg: dict, scenario: str, registro: list):
    """Il modello finto: risponde alle richieste del programma senza rete, e annota ogni richiesta ricevuta."""
    import httpx

    finto = cfg["modello_finto"]

    def rispondi(richiesta: "httpx.Request") -> "httpx.Response":
        corpo = json.loads(richiesta.content.decode("utf-8"))
        domanda = corpo["messages"][0]["content"]
        registro.append({"indirizzo": str(richiesta.url), "autorizzazione": richiesta.headers.get("authorization", ""),
                         "modello": corpo.get("model"), "domanda": domanda})
        if not str(richiesta.url).endswith(finto["percorso_chiamata"]):
            return httpx.Response(404, json={"error": "indirizzo non previsto dal modello finto"})
        if scenario == "chiave_scaduta":
            return httpx.Response(finto["stato_chiave_scaduta"], json={"error": {"message": "Invalid API Key"}})
        etichetta = next((e for testo, e in finto["etichette"].items() if testo in domanda), None)
        risposta = etichetta if etichetta is not None else finto["email"]
        return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": risposta}}]})

    return httpx.MockTransport(rispondi)


def _accorcia_attese(tetto: float):
    """Le attese del programma (time.sleep e asyncio.sleep) durano al massimo «tetto» secondi.
    Restituisce l'attesa asincrona vera, per chi deve misurare il tempo senza essere accorciato."""
    import asyncio
    import time

    dormi_vero, attendi_vero = time.sleep, asyncio.sleep

    def dormi(secondi):
        dormi_vero(min(secondi, tetto))

    async def attendi(secondi, *a, **k):
        return await attendi_vero(min(secondi, tetto), *a, **k)

    time.sleep, asyncio.sleep = dormi, attendi
    return attendi_vero


def _posta_in_uscita(repo: Path) -> dict:
    cartella = repo / "outbox"
    if not cartella.is_dir():
        return {}
    return {f.name: f.read_text(encoding="utf-8") for f in sorted(cartella.iterdir()) if f.is_file()}


def _scenario_settings(repo: Path, cfg: dict) -> dict:
    try:
        import settings
    except BaseException as errore:  # anche SystemExit: è proprio quello che si vuole vedere
        return {"importato": False, "errore": _descrivi(errore)}
    return {"importato": True, "indirizzo": settings.BASE_URL, "modello": settings.MODEL,
            "chiave_letta": settings.API_KEY == cfg["modello_finto"]["chiave_finta"]}


def _scenario_campagna(repo: Path, cfg: dict, scenario: str) -> dict:
    import httpx

    _accorcia_attese(cfg["prova"]["tetto_attesa_campagna_secondi"])
    registro: list = []
    import ai
    import server
    from fastapi.testclient import TestClient

    trasporto = _trasporto_finto(cfg, scenario, registro)
    ai._client = lambda: httpx.Client(transport=trasporto)
    esito: dict = {}
    # un errore del programma non viene coperto da un «500»: lo si lascia arrivare qui, col suo messaggio
    with TestClient(server.app, raise_server_exceptions=True) as cliente:
        salute = cliente.get("/health")
        esito["salute"] = {"stato": salute.status_code, "corpo": salute.json()}
        try:
            risposta = cliente.post("/campaign")
            esito["campagna"] = {"stato": risposta.status_code,
                                 "corpo": risposta.json() if risposta.status_code == 200 else risposta.text}
        except BaseException as errore:
            esito["campagna"] = {"stato": None, "errore": _descrivi(errore)}
    esito["posta_in_uscita"] = _posta_in_uscita(repo)
    esito["richieste_al_modello"] = registro
    return esito


def _scenario_blocco(repo: Path, cfg: dict) -> dict:
    import asyncio
    import time

    import httpx

    prova = cfg["prova"]
    attendi_vero = _accorcia_attese(prova["tetto_attesa_blocco_secondi"])
    registro: list = []
    import ai
    import server

    trasporto = _trasporto_finto(cfg, "campagna", registro)
    ai._client = lambda: httpx.Client(transport=trasporto)

    async def prova_concorrente() -> dict:
        passi = 0

        async def compito():
            nonlocal passi
            while True:
                await attendi_vero(prova["passo_compito_secondi"])
                passi += 1

        altro = asyncio.create_task(compito())
        await attendi_vero(prova["passo_compito_secondi"] * 3)  # il compito concorrente è partito e avanza
        prima, inizio = passi, time.monotonic()
        corpo = await server.campaign()
        durante, durata = passi - prima, time.monotonic() - inizio
        altro.cancel()
        return {"passi_prima": prima, "passi_durante_la_campagna": durante, "durata_secondi": round(durata, 3),
                "corpo": corpo}

    return asyncio.run(prova_concorrente())


def _figlio(argomenti: list[str]) -> int:
    import argparse

    p = argparse.ArgumentParser()
    p.add_argument("--repo", required=True)
    p.add_argument("--scenario", required=True, choices=SCENARI)
    p.add_argument("--config", required=True)
    p.add_argument("--esito", required=True)
    a = p.parse_args(argomenti)
    repo = Path(a.repo).resolve()
    cfg = carica_config(Path(a.config))
    sys.path.insert(0, str(repo))  # i moduli del programma si importano come fa lui: dalla sua cartella
    os.chdir(repo)
    if a.scenario == "settings":
        esito = _scenario_settings(repo, cfg)
    elif a.scenario == "blocco":
        esito = _scenario_blocco(repo, cfg)
    else:
        esito = _scenario_campagna(repo, cfg, a.scenario)
    sys.stdout.flush()
    Path(a.esito).write_text(json.dumps(esito, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(_figlio(sys.argv[1:]))
