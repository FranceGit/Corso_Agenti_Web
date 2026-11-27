"""Aggancio degli esercizi al server del portale: API protette (stessa sessione del resto) e moduli della pagina.

Tutte le rotte richiedono l'accesso (dipendenza `studente` del portale). La chiave di correzione e i dati
nascosti non escono mai: le API danno solo consegna, area di lavoro, esito delle azioni e verbale.
"""
from __future__ import annotations

from pathlib import Path
from typing import Callable

from fastapi import Depends, FastAPI
from pydantic import BaseModel, Field

from corso.config import RADICE_PROGETTO, leggi_json
from corso.deposito import PREFISSO_SPAZIO_TENTATIVI
from corso.errori import ErroreDati, ErroreNonTrovato
from corso.lingua import testi_mancanti

from .configurazione import carica_laboratorio
from .esecutore import CARTELLA_STUDENTI, MotoreEsercizi

FILE_PAGINA = {"esercizi.js": "text/javascript", "esercizi.css": "text/css"}
CARTELLA_PAGINA = RADICE_PROGETTO / "esercizi" / "webapp"


class Azione(BaseModel):
    nome: str = Field(max_length=40)
    parametri: dict = Field(default_factory=dict)


def carica_testi(percorso: Path, lingue: list[str]) -> dict:
    dati = {k: v for k, v in leggi_json(percorso).items() if not k.startswith("_")}
    for lingua in lingue:
        mancanti = testi_mancanti(dati, lingua)
        if mancanti:
            raise ErroreDati(f"interfaccia esercizi: testi senza traduzione '{lingua}': {mancanti}")
    return dati


def monta_esercizi(app: FastAPI, cfg, studente: Callable, lingua_valida: Callable, orologio: Callable,
                   cartella_stato: Path | None = None, *, prefisso: str = "/api/esercizi",
                   file_laboratorio: str | None = None, con_pagina: bool = True,
                   attributo_stato: str = "esercizi",
                   permesso: Callable[[str, int, str | None], None] | None = None,
                   dopo_scheda: Callable[[int], None] | None = None, deposito=None,
                   file_serviti) -> MotoreEsercizi:
    """Monta un laboratorio di esercizi sotto `prefisso`.

    Livello 1: /api/esercizi con esercizi/config/laboratorio.json (indirizzi storici). Officina: /api/officina/esercizi
    con il suo laboratorio e la dipendenza `studente` del cancello; la pagina JS (/protetto/esercizi/*) e' una sola.

    `file_serviti` (NASCONDI-PROTEZIONI, corso/senza_commenti.FileServiti): come escono i file della pagina (senza
    commenti nel profilo beta); obbligatorio, mai un ripiego sul file com'e'.
    `permesso(email, numero, lingua)` (PROTEZIONI P2, corso/consegna.py): chiamato prima di ogni rotta di UN esercizio,
    solleva l'errore se lo studente non puo' ancora averlo; None = nessun controllo in piu' (comportamento di sempre).
    `dopo_scheda(numero)` (PROTEZIONI P3, corso/registro.py): chiamato dopo aver costruito la scheda di un esercizio
    (registro degli accessi); None = nulla.
    `deposito` (ONLINE-NEON, corso/deposito.py): archivio dei tentativi (spazio «tentativi_<attributo_stato>»); None =
    i file di sempre. Il laboratorio (CRM, posta) resta su disco e si ricrea dal seme dopo un riavvio.
    """
    def consenti(email: str, numero: int, lingua: str | None = None) -> None:
        if permesso is not None:
            permesso(email, numero, lingua)

    sostituzioni = {"cartella_stato": str(cartella_stato)} if cartella_stato else None
    file_lab = file_laboratorio or cfg.prendi("esercizi", "file_laboratorio", tipo=str)
    cfg_lab = carica_laboratorio(RADICE_PROGETTO / file_lab, sostituzioni=sostituzioni)
    tentativi = None if deposito is None else deposito.contenitore(
        PREFISSO_SPAZIO_TENTATIVI + attributo_stato, cfg_lab.cartella_stato() / CARTELLA_STUDENTI)
    motore = MotoreEsercizi(cfg_lab, orologio, tentativi=tentativi)
    testi = carica_testi(RADICE_PROGETTO / cfg.prendi("esercizi", "file_interfaccia", tipo=str), cfg.lingue())
    setattr(app.state, attributo_stato, motore)

    if con_pagina:
        file_serviti.prepara({CARTELLA_PAGINA / nome: tipo for nome, tipo in FILE_PAGINA.items()})

        @app.get("/protetto/esercizi/{nome}")
        def pagina_esercizi(nome: str, email: str = Depends(studente)):
            if nome not in FILE_PAGINA:
                raise ErroreNonTrovato(f"file '{nome}' inesistente")
            return file_serviti.risposta(CARTELLA_PAGINA / nome, FILE_PAGINA[nome])

    @app.get(prefisso)
    def api_esercizi(lingua: str = Depends(lingua_valida), email: str = Depends(studente)):
        return {"esercizi": motore.elenco(email, lingua), "testi": {k: v[lingua] for k, v in testi.items()}}

    @app.get(f"{prefisso}/{{numero}}")
    def api_esercizio(numero: int, lingua: str = Depends(lingua_valida), email: str = Depends(studente)):
        consenti(email, numero, lingua)
        vista = motore.scheda(email, numero, lingua)
        if dopo_scheda is not None:
            dopo_scheda(numero)
        return vista

    @app.post(f"{prefisso}/{{numero}}/azione")
    def api_azione(numero: int, dati: Azione, lingua: str = Depends(lingua_valida), email: str = Depends(studente)):
        consenti(email, numero, lingua)
        return motore.azione(email, numero, dati.nome, dati.parametri, lingua)

    @app.post(f"{prefisso}/{{numero}}/verifica")
    def api_verifica(numero: int, email: str = Depends(studente)):
        consenti(email, numero)
        return motore.verifica(email, numero)

    @app.post(f"{prefisso}/{{numero}}/ricomincia")
    def api_ricomincia(numero: int, lingua: str = Depends(lingua_valida), email: str = Depends(studente)):
        consenti(email, numero, lingua)
        motore.ricomincia(email, numero)
        return motore.scheda(email, numero, lingua)

    @app.get(f"{prefisso}/{{numero}}/tentativi")
    def api_tentativi(numero: int, email: str = Depends(studente)):
        consenti(email, numero)
        return {"tentativi": motore.tentativi(email, numero)}

    @app.get(f"{prefisso}/{{numero}}/tentativi/{{k}}")
    def api_verbale(numero: int, k: int, email: str = Depends(studente)):
        consenti(email, numero)
        return motore.verbale(email, numero, k)

    @app.post(f"{prefisso}/{{numero}}/tentativi/{{k}}/ricorreggi")
    def api_ricorreggi(numero: int, k: int, email: str = Depends(studente)):
        consenti(email, numero)
        return motore.ricorreggi(email, numero, k)

    return motore
