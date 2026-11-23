"""Dati di prova del PILOTA: l'Officina VERA (O0 «Il banco di lavoro», O1 con le schede di nucleo PO1.N1-PO1.N8 e le 4
pillole di prima come bonus) copiata in una cartella temporanea, piu' un esercizio guidato di prova con id suo
(o0_prova_guidata, collegato a PO0.2 solo nella copia) per provare le rotte dei passi senza dipendere dai testi veri.
Dal PILOTA-INTEGRAZIONE (23/11/2026) niente piu' O0 finto: le prove di nucleo/bonus, vocabolario, fonti e glossario usano
le schede vere.

`prepara(tmp_path, dati_config)` scrive corso, knowledge graph, lezioni, cornice, vocabolario ed esercizi guidati in
tmp_path e restituisce il dizionario di config che punta a quei file (la config vera non cambia).
Lo usa anche lo script delle foto del pilota (fuori dal repo: _lavoro/pilota/strumenti_piattaforma/server_prova.py).
"""
from __future__ import annotations

import copy
import json
import shutil
from pathlib import Path

from corso.config import RADICE_PROGETTO, leggi_json

_CONFIG = leggi_json(RADICE_PROGETTO / "config" / "piattaforma.json")
_CORSO = leggi_json(RADICE_PROGETTO / _CONFIG["officina"]["file_corso"])


def _pillole(modulo: str, fascia: str) -> tuple[str, ...]:
    """Id delle pillole vere di un modulo per fascia (fascia assente = percorso.fascia_predefinita della config)."""
    m = next(x for x in _CORSO["moduli"] if x["id"] == modulo)
    predefinita = _CONFIG["percorso"]["fascia_predefinita"]
    return tuple(p["id"] for p in m["pillole"] if p.get("fascia", predefinita) == fascia)


PILLOLE_O0 = _pillole("O0", "nucleo")
NUCLEO_O1 = _pillole("O1", "nucleo")
NUCLEO_O0_O1 = PILLOLE_O0 + NUCLEO_O1  # in ordine: per superare O0 e O1 col solo nucleo
NUOVA_O1 = NUCLEO_O1[0]  # la prima scheda di nucleo di O1 (PO1.N1)
BONUS_O1 = _pillole("O1", "bonus")
PILLOLA_GUIDATO = "PO0.2"  # nella copia di prova riceve l'esercizio guidato di prova
ESERCIZIO_GUIDATO = "o0_prova_guidata"


def _t(it: str, en: str) -> dict:
    return {"it": it, "en": en}


def esercizio_guidato() -> dict:
    return {
        "_why": "Esercizio guidato di prova (tests/pilota_dati.py).", "versione_schema": 1, "id": ESERCIZIO_GUIDATO,
        "pillola": "PO0.2", "titolo": _t("Il primo comando", "The first command"),
        "introduzione": _t("Un comando alla volta.", "One command at a time."),
        "passi": [
            {"id": "apri", "dove": _t("Nel browser.", "In the browser."), "fai": [_t("Apri la pagina.", "Open the page.")],
             "guarda": _t("Compare la pagina.", "The page appears."), "consegna": None, "errori": []},
            {"id": "versione", "dove": _t("Nel terminale.", "In the terminal."), "fai": [_t("Scrivi il comando e premi Invio.", "Type the command and press Enter.")],
             "comando": "docker --version", "guarda": _t("Una riga con Docker version.", "A line with Docker version."),
             "consegna": {"etichetta": _t("Incolla la risposta", "Paste the answer"),
                          "controllo": {"tipo": "contiene_tutti", "schemi": ["docker version \\d"]},
                          "esito_ok": _t("Docker c'è.", "Docker is there."),
                          "esito_no": _t("Non vedo la versione.", "I can't see the version.")},
             "errori": [{"se_compare": "command not found", "spiega": _t("Il comando non esiste qui.", "The command does not exist here."),
                         "fai": _t("Apri il terminale del Codespace.", "Open the Codespace terminal.")}]},
            {"id": "vuoto", "dove": _t("Nel terminale.", "In the terminal."), "fai": [_t("Scrivi il comando.", "Type the command.")],
             "comando": "curl localhost:8000/lead", "guarda": _t("Una lista vuota.", "An empty list."),
             "consegna": {"etichetta": _t("Incolla la risposta", "Paste the answer"), "controllo": {"tipo": "uguale", "valore": "[]"},
                          "esito_ok": _t("Lista vuota.", "Empty list."), "esito_no": _t("Non è una lista vuota.", "Not an empty list.")},
             "errori": []},
        ],
        "conclusione": _t("Fatto.", "Done."),
    }


def prepara(tmp_path: Path, dati_config: dict) -> dict:
    o = dati_config["officina"]
    corso = json.loads((RADICE_PROGETTO / o["file_corso"]).read_text(encoding="utf-8"))
    pg = next(p for m in corso["moduli"] for p in m["pillole"] if p["id"] == PILLOLA_GUIDATO)
    if pg.get("esercizio_guidato"):
        raise AssertionError(f"{PILLOLA_GUIDATO} ha gia' un esercizio guidato vero: scegliere un'altra pillola di prova")
    pg["esercizio_guidato"] = ESERCIZIO_GUIDATO
    cartella_lez = tmp_path / "lezioni"
    shutil.copytree(RADICE_PROGETTO / o["cartella_lezioni"], cartella_lez)
    cartella_g = tmp_path / "guidati"
    shutil.copytree(RADICE_PROGETTO / o["cartella_esercizi_guidati"], cartella_g)
    (cartella_g / f"{ESERCIZIO_GUIDATO}.json").write_text(json.dumps(esercizio_guidato(), ensure_ascii=False), encoding="utf-8")
    file = {"corso": tmp_path / "corso_pilota.json"}
    file["corso"].write_text(json.dumps(corso, ensure_ascii=False), encoding="utf-8")
    for nome, chiave in (("kg", "file_knowledge_graph"), ("cornice", "file_cornice"), ("vocabolario", "file_vocabolario")):
        file[nome] = tmp_path / f"{nome}_pilota.json"
        shutil.copyfile(RADICE_PROGETTO / o[chiave], file[nome])
    nuova = copy.deepcopy(dati_config)
    no = nuova["officina"]
    no.update(file_corso=str(file["corso"]), file_knowledge_graph=str(file["kg"]), cartella_lezioni=str(cartella_lez),
              file_cornice=str(file["cornice"]), file_vocabolario=str(file["vocabolario"]),
              cartella_esercizi_guidati=str(cartella_g))
    return nuova
