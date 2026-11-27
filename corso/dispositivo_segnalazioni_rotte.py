"""Rotte del legame al dispositivo e delle segnalazioni (DISPOSITIVO-SEGNALAZIONI, 27/11/2026).

Montate da corso/app.py con un solo innesto (`monta`), per tenere piccoli i cambi dei file condivisi:
  - GET  ROTTA_SFIDA (nome neutro, MESSAGGI-SEGNALA: si legge nella scheda Rete del browser): pubblica (serve prima dell'accesso); con il legame spento risponde attivo = false;
  - GET  /api/segnalazioni/regole e POST /api/segnalazioni: solo dopo l'accesso e solo con segnalazioni.attive
    (spente = le rotte non esistono, 404). Passano dai limiti di velocita' (prefisso /api/) come le altre rotte.
Il controllo del dispositivo all'accesso sta in /api/accesso (corso/app.py), che chiama Dispositivi.controlla.
"""
from __future__ import annotations

from typing import Callable

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from .dispositivo import Dispositivi
from .segnalazioni import ERRORE_TROPPO_GRANDE, ErroreSegnalazione, Segnalazioni

INTESTAZIONE_LUNGHEZZA = "content-length"
ROTTA_SFIDA = "/api/avvio/sfida"  # MESSAGGI-SEGNALA: la stessa in webapp/app.js (chiediSfida)


def monta(app: FastAPI, dispositivi: Dispositivi, segnalazioni: Segnalazioni, chi_e: Callable[[Request], tuple[str, str | None]],
          registro) -> None:
    """`chi_e(request)` = (email, id dell'invito) della sessione valida, oppure ErroreAccesso (401)."""
    app.state.dispositivi = dispositivi
    app.state.segnalazioni = segnalazioni

    @app.exception_handler(ErroreSegnalazione)
    async def _segnalazione(_: Request, e: ErroreSegnalazione):
        return JSONResponse({"errore": e.codice, "messaggio": str(e)}, status_code=e.stato)

    @app.get(ROTTA_SFIDA)
    def api_sfida():
        return dispositivi.sfida()

    if not segnalazioni.attive:
        return

    @app.get("/api/segnalazioni/regole")
    def api_regole_segnalazioni(request: Request):
        chi_e(request)
        return segnalazioni.regole()

    @app.post("/api/segnalazioni")
    async def api_segnala(request: Request):
        email, invito = chi_e(request)  # prima l'accesso, poi si legge il corpo
        dichiarata = request.headers.get(INTESTAZIONE_LUNGHEZZA)
        if dichiarata is not None and dichiarata.isdigit() and int(dichiarata) > segnalazioni.byte_richiesta:
            raise ErroreSegnalazione(ERRORE_TROPPO_GRANDE, f"richiesta oltre {segnalazioni.byte_richiesta} byte", 413)
        corpo = bytearray()
        async for pezzo in request.stream():  # anche senza Content-Length (a pezzi): fermato appena supera il tetto
            corpo.extend(pezzo)
            if len(corpo) > segnalazioni.byte_richiesta:
                raise ErroreSegnalazione(ERRORE_TROPPO_GRANDE, f"richiesta oltre {segnalazioni.byte_richiesta} byte", 413)
        richiesta = segnalazioni.leggi_corpo(bytes(corpo))
        voce = await run_in_threadpool(segnalazioni.invia, email, invito, richiesta)
        registro.evento("segnalazione", oggetto=voce.categoria, utente=invito)
        return {"id": voce.id, "schermata": voce.schermata is not None}
