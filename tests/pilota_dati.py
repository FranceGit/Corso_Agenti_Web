"""Dati di prova del PILOTA: l'Officina vera con un O0 finto (2 schede di nucleo), una scheda di nucleo nuova in O1
(PO1.N1) e le 4 pillole di oggi di O1 diventate bonus. Servono ai test di nucleo/bonus, vocabolario, fonti, glossario
ed esercizio guidato finche' le schede vere non sono nei dati (poi il test del vocabolario usa quelle vere).

`prepara(tmp_path, dati_config)` scrive corso, knowledge graph, lezioni, cornice, vocabolario ed esercizio guidato in
tmp_path e restituisce il dizionario di config che punta a quei file (la config vera non cambia).
Lo usa anche lo script delle foto del pilota (fuori dal repo: _lavoro/pilota/strumenti_piattaforma/server_prova.py).
"""
from __future__ import annotations

import copy
import json
import shutil
from pathlib import Path

from corso.config import RADICE_PROGETTO

PILLOLE_O0 = ("PO0.1", "PO0.2")
NUOVA_O1 = "PO1.N1"
BONUS_O1 = ("PO1.1", "PO1.2", "PO1.3", "PO1.4")
ESERCIZIO_GUIDATO = "o0_prova_guidata"


def _t(it: str, en: str) -> dict:
    return {"it": it, "en": en}


def domanda(did: str, pid: str, concetto: str, striscia: str, segmento: str) -> dict:
    """Domanda erogabile (5 opzioni «normali») con testi che non usano termini del vocabolario oltre a «finestra»."""
    return {
        "id": did, "origine": "autori", "pillola": pid, "concetti": [concetto], "concetto_principale": concetto,
        "segmento_aiuto": segmento, "striscia": striscia,
        "livello1": {
            "domanda": _t("Dove leggi la spiegazione di un passo della lezione?", "Where do you read the explanation of a lesson step?"),
            "opzioni": [
                {"id": "A", "testo": _t("Nella finestra 1, quella con il testo da leggere", "In window 1, the one with the text to read"), "corretta": True},
                {"id": "B", "testo": _t("Nella finestra 4, quella che racconta che cosa è successo", "In window 4, the one that tells what happened"), "corretta": False, "tipo_distrattore": "quasi"},
                {"id": "C", "testo": _t("Nella barra in alto, accanto al titolo del corso", "In the top bar, next to the course title"), "corretta": False, "tipo_distrattore": "poco"},
                {"id": "D", "testo": _t("In un messaggio di posta che arriva il giorno dopo", "In an email message that arrives the next day"), "corretta": False, "tipo_distrattore": "errata"},
                {"id": "E", "testo": _t("Nel menu laterale, sotto l'elenco delle unità", "In the side menu, under the list of units"), "corretta": False, "tipo_distrattore": "poco"},
            ],
            "perche": _t("Ogni finestra ha un compito: la prima è quella del testo.", "Each window has a job: the first one holds the text."),
        },
        "livello2": {
            "tipo": "motivazione",
            "domanda": _t("Perché conviene sapere dove sta il testo?", "Why is it useful to know where the text is?"),
            "opzioni": [
                {"id": "A", "testo": _t("Così leggi prima di agire e poi guardi il risultato", "So you read before acting and then look at the result"), "corretta": True},
                {"id": "B", "testo": _t("Così salti la lettura e premi subito tutti i pulsanti", "So you skip reading and press all the buttons at once"), "corretta": False, "tipo_distrattore": "quasi"},
                {"id": "C", "testo": _t("Perché il testo cambia colore ogni volta che lo apri", "Because the text changes colour every time you open it"), "corretta": False, "tipo_distrattore": "poco"},
                {"id": "D", "testo": _t("Perché senza leggere la lezione non si apre affatto", "Because without reading the lesson does not open at all"), "corretta": False, "tipo_distrattore": "errata"},
                {"id": "E", "testo": _t("Perché il testo resta uguale in tutte le lezioni", "Because the text stays the same in every lesson"), "corretta": False, "tipo_distrattore": "poco"},
            ],
            "perche": _t("Leggere, agire e guardare è l'ordine della lezione.", "Read, act and look is the order of the lesson."),
        },
    }


def _pillola(pid: str, titolo: dict, prereq: list, concetto: str, termini: list, domande: list, **altro) -> dict:
    return {
        "id": pid, "titolo": titolo, "durata_min": 3, "prerequisiti": prereq, "concetti": [concetto], "fonti": ["LAB-L1"],
        "obiettivo": _t("riconoscere dove si legge e dove si agisce.", "recognise where to read and where to act."),
        "scaletta": [_t("Quattro finestre, un compito ciascuna.", "Four windows, one job each.")],
        "animazione": {"titolo": _t("Scena di prova", "Test scene"), "progetto": _t("Scena di prova del pilota.", "Pilot test scene.")},
        "domande": domande, "fascia": "nucleo", "termini_introdotti": termini, **altro,
    }


def lezione_prova(pid: str, componente_vero: dict) -> dict:
    """Lezione di prova in forma pilota (prova_tu in tre parti, fonti interne): componente vero (il file JS deve
    esistere), scenario neutro (la scena non si disegna bene: serve ai controlli, non alle foto della lezione)."""
    stato = componente_vero["segmenti"][0]["stato_animazione"]
    return {
        "id": f"prova_{pid.replace('.', '_').lower()}", "pillola": pid, "componente": componente_vero["componente"],
        "titolo": _t("Le quattro finestre", "The four windows"), "sottotitolo": _t("Dove leggi e dove agisci", "Where you read and where you act"),
        "segmenti": [
            {"id": "finestre", "titolo": _t("1. Una finestra, un compito", "1. One window, one job"),
             "narrazione": [_t("La lezione ha quattro finestre.", "The lesson has four windows."),
                            _t("Nella prima leggi, nella terza agisci.", "In the first you read, in the third you act.")],
             "prova_tu": {"dove": _t("Finestra 3 Prova.", "Window 3 Try."),
                          "fai": [_t("Premi il primo pulsante.", "Press the first button.")],
                          "guarda": _t("Nella finestra 2 la scena cambia.", "In window 2 the scene changes.")},
             "concetti": [componente_vero["_concetto"]], "stato_animazione": stato},
            {"id": "riassunto", "titolo": _t("Riassunto", "Summary"),
             "narrazione": [_t("Le finestre sono quattro.", "There are four windows."), _t("Nella prima leggi.", "In the first you read."),
                            _t("Nella terza agisci.", "In the third you act.")],
             "concetti": [componente_vero["_concetto"]], "stato_animazione": stato},
        ],
        # scenario neutro: i testi della scena contano come testo visibile (quelli di pila_strati parlano di Docker)
        "scenario": {"etichetta": _t("Primo pulsante", "First button")},
        "domande": [],
        "fonti": [
            {"segmento": "finestre", "campo": "narrazione", "indice": 0, "inizio": "La lezione ha quattro finestre",
             "fonti": [], "tipo": "didattica"},
            {"segmento": "finestre", "campo": "narrazione", "indice": 1, "inizio": "Nella prima leggi",
             "fonti": ["LAB-L1"], "tipo": "fatto"},
            {"segmento": "riassunto", "campo": "narrazione", "indice": 0, "inizio": "Le finestre sono quattro",
             "fonti": [], "tipo": "didattica"},
            {"segmento": "riassunto", "campo": "narrazione", "indice": 1, "inizio": "Nella prima leggi",
             "fonti": [], "tipo": "didattica"},
            {"segmento": "riassunto", "campo": "narrazione", "indice": 2, "inizio": "Nella terza agisci",
             "fonti": [], "tipo": "didattica"},
        ],
    }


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
    kg = json.loads((RADICE_PROGETTO / o["file_knowledge_graph"]).read_text(encoding="utf-8"))
    cornice = json.loads((RADICE_PROGETTO / o["file_cornice"]).read_text(encoding="utf-8"))
    voc = json.loads((RADICE_PROGETTO / o["file_vocabolario"]).read_text(encoding="utf-8"))
    # concetti nuovi
    nuovi = {"CO66": ("PO0.1", 0), "CO67": ("PO0.2", 0), "CO68": (NUOVA_O1, 1)}
    for cid, (pid, anello) in nuovi.items():
        kg["nodi"].append({"id": cid, "nome": _t(f"Concetto di prova {cid}", f"Test concept {cid}"), "pillole": [pid], "anello": anello})
    # O0 finto e O1 con nucleo nuovo + bonus
    o0 = {"id": "O0", "titolo": _t("Il banco di lavoro", "The workbench"), "anello": 0, "pillole": [
        _pillola("PO0.1", _t("Le quattro finestre", "The four windows"), [], "CO66", ["finestra"],
                 [domanda("DO0.1-1", "PO0.1", "CO66", "definizione", "finestre"),
                  domanda("DO0.1-2", "PO0.1", "CO66", "esempio_pratico", "finestre")], regole="pilota_v1"),
        _pillola("PO0.2", _t("File e cartelle", "Files and folders"), ["PO0.1"], "CO67", ["file", "cartella", "percorso"],
                 [domanda("DO0.2-1", "PO0.2", "CO67", "definizione", "scaletta-1"),
                  domanda("DO0.2-2", "PO0.2", "CO67", "esempio_pratico", "scaletta-1")],
                 regole="pilota_v1", esercizio_guidato=ESERCIZIO_GUIDATO),
    ]}
    corso["moduli"].insert(0, o0)
    o1 = next(m for m in corso["moduli"] if m["id"] == "O1")
    o1["pillole"].insert(0, _pillola(NUOVA_O1, _t("Che cosa risolve Docker", "What Docker solves"), ["PO0.2"], "CO68", [],
                                     [domanda("DO1.N1-1", NUOVA_O1, "CO68", "definizione", "scaletta-1"),
                                      domanda("DO1.N1-2", NUOVA_O1, "CO68", "esempio_pratico", "scaletta-1")]))
    for p in o1["pillole"]:
        if p["id"] in BONUS_O1:
            p["fascia"] = "bonus"
            p["prerequisiti"] = [NUOVA_O1]
    for m in corso["moduli"]:
        for p in m["pillole"]:
            p["prerequisiti"] = [NUOVA_O1 if x in BONUS_O1 and p["id"] not in BONUS_O1 else x for x in p["prerequisiti"]]
    # lezioni: quelle vere + una lezione pilota per PO0.1 e PO0.2 (scena vera di pila_strati)
    cartella_lez = tmp_path / "lezioni"
    shutil.copytree(RADICE_PROGETTO / o["cartella_lezioni"], cartella_lez)
    vera = json.loads((cartella_lez / "pila_strati.json").read_text(encoding="utf-8"))
    for pid, concetto in (("PO0.1", "CO66"), ("PO0.2", "CO67")):
        vera["_concetto"] = concetto
        nome = f"prova_{pid.replace('.', '_').lower()}.json"
        (cartella_lez / nome).write_text(json.dumps(lezione_prova(pid, vera), ensure_ascii=False), encoding="utf-8")
    # cornice: O0 senza esercizio e senza pezzo del progetto; O1 con la scheda nuova in testa
    u0 = {"id": "O0", "promessa": _t("Saprai muoverti nel banco di lavoro.", "You will find your way around the workbench."),
          "gancio": _t("Da dove si comincia?", "Where do you start?"), "consegna": None, "pezzo_progetto": None,
          "pillole": [{"id": "PO0.1", "gancio": _t("Dove leggo e dove agisco?", "Where do I read and where do I act?")},
                      {"id": "PO0.2", "gancio": _t("Dove sta un file?", "Where is a file?")}]}
    cornice["unita"].insert(0, u0)
    uc1 = next(u for u in cornice["unita"] if u["id"] == "O1")
    uc1["pillole"].insert(0, {"id": NUOVA_O1, "gancio": _t("Perché sul mio computer non parte?", "Why does it not start on my computer?")})
    # vocabolario: senza i termini delle schede O0 che i dati di prova non hanno (PO0.3-PO0.8)
    mancanti = {f"PO0.{i}" for i in range(3, 9)}
    voc["termini"] = [t for t in voc["termini"] if t["scheda_introduzione"] not in mancanti]
    cartella_g = tmp_path / "guidati"
    cartella_g.mkdir()
    (cartella_g / f"{ESERCIZIO_GUIDATO}.json").write_text(json.dumps(esercizio_guidato(), ensure_ascii=False), encoding="utf-8")
    file = {}
    for nome, dati in (("corso", corso), ("kg", kg), ("cornice", cornice), ("vocabolario", voc)):
        file[nome] = tmp_path / f"{nome}_pilota.json"
        file[nome].write_text(json.dumps(dati, ensure_ascii=False), encoding="utf-8")
    nuova = copy.deepcopy(dati_config)
    no = nuova["officina"]
    no.update(file_corso=str(file["corso"]), file_knowledge_graph=str(file["kg"]), cartella_lezioni=str(cartella_lez),
              file_cornice=str(file["cornice"]), file_vocabolario=str(file["vocabolario"]),
              cartella_esercizi_guidati=str(cartella_g))
    no["esercizi_per_unita"]["O0"] = None
    nuova["regole_schede"]["esenti"] = list(nuova["regole_schede"]["esenti"]) + [NUOVA_O1]
    return nuova
