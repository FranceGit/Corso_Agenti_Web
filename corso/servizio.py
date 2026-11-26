"""Controllo di salute del server (ONLINE-NEON, 26/11/2026; idea da server/wake.py di CWEG).

Render gratuito spegne il servizio dopo 15 minuti senza richieste e lo riaccende alla prima (il browser vede intanto
la pagina d'attesa di Render, circa un minuto); Neon gratuito sospende il database dopo 5 minuti e lo risveglia alla
prima connessione. Il server apre la porta solo a catalogo caricato e archivio verificato (corso/app.py, crea_app):
quando risponde e' gia' pronto, quindi non serve una pagina d'attesa nostra.

Questa rotta pubblica (server.percorso_controllo_salute) serve a Render (healthCheckPath) e a France per una prova a
occhio: dice se l'archivio risponde, con quale backend e versione dello schema, e quanto ci mette (la prima chiamata
dopo una sospensione di Neon paga il risveglio del database). Non da' contenuti, non conta nei limiti, mai la DSN.
"""
from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.responses import JSONResponse

from .config import Config
from .errori import ErroreConfigurazione, ErrorePiattaforma

log = logging.getLogger(__name__)

STATO_PRONTO = "pronto"
STATO_ARCHIVIO_MUTO = "archivio_non_raggiungibile"


def monta_controllo_salute(app: FastAPI, cfg: Config, deposito) -> str:
    percorso = cfg.prendi("server", "percorso_controllo_salute", tipo=str)
    if not percorso.startswith("/") or percorso.startswith(("/api/", "/protetto/")):
        raise ErroreConfigurazione(f"{cfg.origine}: server.percorso_controllo_salute deve cominciare con '/' e stare fuori "
                                f"da /api/ e /protetto/ (trovato {percorso!r})")

    @app.get(percorso, include_in_schema=False)
    def controllo_salute():
        try:
            return {"stato": STATO_PRONTO, **deposito.stato()}
        except ErrorePiattaforma as e:
            log.warning("controllo di salute: archivio non raggiungibile (%s)", e)
            return JSONResponse({"stato": STATO_ARCHIVIO_MUTO, "archivio": deposito.backend,
                                 "motivo": type(e.__cause__ or e).__name__}, status_code=503)

    return percorso
