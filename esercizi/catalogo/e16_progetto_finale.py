"""Esercizio 16 — Officina O10 «Progetto finale: l'agente CRM completo», in QUATTRO TAPPE da 25 punti.

LOTTO 3 (pacchetto D del progetto O10, 25/11/2026), versione 2.0. Il progetto si completa con i soli NUCLEI degli
anelli 0-9: ogni controllo ha una CLASSE scritta in esercizi/config/progetto_finale.json (esercizio_16.controlli):
  - «nucleo»: lo insegna una scheda di nucleo (origine scritta in config); lo studente sistema il file;
  - «approfondimento»: lo insegna un approfondimento; nel file di partenza il pezzo arriva GIA' GIUSTO (pezzo pronto,
    in esercizi/officina/materiale/o10/pronti/ o gia' sistemato nei file di partenza di o10/partenza/) oppure, per
    l'impronta della ricetta, come comando pronto scritto nel LEGGIMI. Il controllo resta: dice se il pezzo e' ancora giusto.
Tappa 1 fondamenta (volume, chiave fuori dal Dockerfile, schema del lead; pronti: replies.py corretto, immagine e
utente, controllo che il CRM sia partito, versioni delle dipendenze), tappa 2 strumenti e assistente (strumenti del
compito, recinto, backend senza chiave nel file, una richiesta da capo a fondo; pronti: regole degli strumenti,
versioni dei server, nome del modello), tappa 3 Codespace, versione, tracce (comando alla creazione e 2 core, versione
e modello, traccia senza testi; pronti: resto del file del Codespace, impronta, file del controllo prima del rilascio,
nomi tecnici della traccia), tappa 4 difese e consegna (conferma, strumenti del compito e «nega», log, richiesta ostile
da capo a fondo, lista di consegna; pronto: attacchi di prova nel controllo prima del rilascio).
Una tappa si corregge solo quando la precedente ha raggiunto la soglia di tappa (esercizi/officina/tappe.py); una
chiave in qualunque file porta il voto a 0 (controllo trasversale). Lo schema del lead e' quello di O3 (campi
obbligatori da esercizi/config/crm_aziendale.json) piu' il campo dello stato, i cui valori ammessi sono le stesse tre
etichette dell'agente delle risposte (progetto_finale.json, agente.etichette).
Nessuna scelta chiusa: tutto e' dimostrato dai file. Unico codice eseguito: il banco isolato di replies.py
(campagne-crm, come nell'esercizio 8); il resto e' lettura dei file e simulazione con il codice del corso
(validatore minimo dello schema, agente finto, controllo fra l'agente e il CRM e oscuramento dell'esercizio 15,
impronta dell'esercizio 13).
"""
from __future__ import annotations

import json
import posixpath
from pathlib import Path

from ..assistente.configurazione import valida as valida_assistente
from ..motore.contratto import Controllo, Esito, testo
from ..officina import agentops as O
from ..officina import analisi as A
from ..officina import banco_risposte as banco
from ..officina import lettura as L
from ..officina import schema_minimo as SM
from ..officina import simulatore_recinto as S
from ..officina.base import esito_si_no, leggi_materiale
from ..officina.tappe import EsercizioATappe
from . import e15_recinto_agente as E15

NASCOSTI = Path(__file__).parent / "dati" / "e16_nascosti.json"
CARTELLA_CONFIG = Path(__file__).resolve().parent.parent / "config"
PROGETTO = json.loads((CARTELLA_CONFIG / "progetto_finale.json").read_text(encoding="utf-8"))
E = PROGETTO["esercizio_16"]
ETICHETTE: list[str] = list(PROGETTO["agente"]["etichette"])
CAMPO_STATO: str = PROGETTO["lead"]["campo_stato"]
CAMPI_O3: list[str] = list(json.loads((CARTELLA_CONFIG.parent.parent / PROGETTO["lead"]["file_schema_o3"]).read_text(encoding="utf-8"))["lead"]["campi_obbligatori"])
CAMPI_OBBLIGATORI: list[str] = CAMPI_O3 + [CAMPO_STATO]
CLASSI = ("nucleo", "approfondimento")
PRONTI = {p["id"]: p for t in PROGETTO["tappe"] for p in t["pronti"]}

P = "o10/partenza/"
PR = "o10/pronti/"
DOCKERFILE, COMPOSE, REQUISITI = "Dockerfile", "docker-compose.yml", "requirements.txt"
REPLIES, SCHEMA, CONSEGNA = "app/" + banco.FILE, "schema/lead.schema.json", "CONSEGNA.json"
STRUMENTI, MCP, ASSISTENTE = "strumenti_crm.json", "mcp.json", "assistente.json"
DEVCONTAINER, VERSIONI, ISTRUZIONI = ".devcontainer/devcontainer.json", "versioni.json", "istruzioni_agente_risposte.md"
WORKFLOW, TRACCE = ".github/workflows/valutazioni.yml", "tracce.json"
POLITICA, REGISTRO, CORPUS = "politica_agente.json", "registro.json", "corpus_attacchi.json"
PACCHETTO_FS = "server-filesystem"
SEGRETO_DEVCONTAINER = "GROQ_API_KEY"
LISTE = ("t1_lista", "t2_lista", "t3_lista", "t4_lista_finale")
# quale file dimostra ogni controllo (la lista di consegna della tappa 4 chiede file + controllo: scelta chiusa, non testo libero)
FILE_DI_CONTROLLO = {
    "t1_volume": (COMPOSE,), "t1_chiave_dockerfile": (DOCKERFILE,), "t1_schema": (SCHEMA,), "t1_etichette": (REPLIES,),
    "t1_dockerfile": (DOCKERFILE,), "t1_salute": (COMPOSE,), "t1_requisiti": (REQUISITI,),
    "t2_strumenti_compito": (STRUMENTI,), "t2_regole_strumenti": (STRUMENTI,), "t2_recinto": (MCP,), "t2_pacchetti": (MCP,),
    "t2_assistente": (ASSISTENTE,), "t2_modello": (ASSISTENTE,), "t2_segui_richiesta": (STRUMENTI, SCHEMA),
    "t3_codespace": (DEVCONTAINER,), "t3_codespace_intero": (DEVCONTAINER,), "t3_versione": (VERSIONI,), "t3_impronta": (VERSIONI, ISTRUZIONI),
    "t3_workflow": (WORKFLOW,), "t3_traccia_senza_testi": (TRACCE,), "t3_tracce_avanzate": (TRACCE,),
    "t4_attacchi": (POLITICA,), "t4_registro": (REGISTRO,), "t4_corpus_in_ci": (CORPUS, WORKFLOW), "t4_segui_ostile": (POLITICA, REGISTRO, TRACCE),
}


def nascosti() -> dict:
    if not NASCOSTI.is_file():
        raise FileNotFoundError(f"dati nascosti dell'esercizio 16 mancanti: {NASCOSTI}")
    return json.loads(NASCOSTI.read_text(encoding="utf-8"))


def illeggibile(nome: str, errore: str) -> Esito:
    return Esito(False, testo(f"{nome} illeggibile: {errore}.", f"Unreadable {nome}: {errore}."))


def a_voci(voci: list[tuple[bool, str, str]], it_ok: str, en_ok: str) -> Esito:
    """Esito a sotto-voci: [(ok, cosa manca IT, cosa manca EN)] -> frazione = voci a posto / voci."""
    male = [(i, e) for ok, i, e in voci if not ok]
    if not male:
        return Esito(True, testo(it_ok, en_ok))
    return Esito(False, testo("Da sistemare: " + "; ".join(i for i, _ in male) + ".", "To fix: " + "; ".join(e for _, e in male) + "."),
                 frazione=(len(voci) - len(male)) / len(voci))


def _f(file: str, descr_it: str, descr_en: str, iniziale: str, linguaggio: str) -> dict:
    return {"percorso": file, "iniziale": iniziale, "linguaggio": linguaggio, "descrizione": testo(descr_it, descr_en)}


def _n(it: str, en: str) -> dict:
    return testo(it, en)


def classe(id_controllo: str) -> str:
    return E["controlli"][id_controllo]["classe"]


def aiuto(id_controllo: str, it: str, en: str) -> dict:
    """L'aiuto di un controllo; per quelli di approfondimento comincia col testo «pezzo pronto» della config."""
    if classe(id_controllo) == "approfondimento":
        pre = E["testi"]["prefisso_pronto"]
        return testo(pre["it"] + it, pre["en"] + en)
    return testo(it, en)


TAPPE = [
    {"numero": 1, "titolo": testo("Le fondamenta", "The foundations"),
     "consegna": [
         testo("docker-compose.yml: aggiungi il volume dei dati del CRM (i lead restano dopo docker compose down).",
               "docker-compose.yml: add the CRM's data volume (the leads stay after docker compose down)."),
         testo("Dockerfile: togli la riga con la chiave; la chiave è un segreto del Codespace, mai una riga del Dockerfile.",
               "Dockerfile: remove the line with the key; the key is a Codespace secret, never a Dockerfile line."),
         testo(f"schema/lead.schema.json: obbligatori {', '.join(CAMPI_OBBLIGATORI)}, nessun campo in più; lo stato prende una delle tre etichette {', '.join(ETICHETTE)} (riga già scritta).",
               f"schema/lead.schema.json: required {', '.join(CAMPI_OBBLIGATORI)}, no extra field; the status takes one of the three labels {', '.join(ETICHETTE)} (line already written)."),
         testo("Pezzi pronti, già giusti: replies.py con le regole nell'ordine giusto, immagine e utente del Dockerfile, controllo che il CRM sia partito, versioni delle dipendenze. In CONSEGNA.json spunta solo le voci della tappa 1 vere.",
               "Ready-made pieces, already right: replies.py with the rules in the right order, the Dockerfile's image and user, check that the CRM has started, dependency versions. In CONSEGNA.json tick only the true stage 1 items."),
     ],
     "file": [COMPOSE, DOCKERFILE, SCHEMA, REPLIES, REQUISITI]},
    {"numero": 2, "titolo": testo("Strumenti e assistente", "Tools and assistant"),
     "consegna": [
         testo("strumenti_crm.json: lascia solo gli strumenti del compito (via esporta_contatti).",
               "strumenti_crm.json: keep only the task's tools (remove esporta_contatti)."),
         testo("mcp.json: il server dei file vede solo …/officina/o10/agente_crm/dati.",
               "mcp.json: the file server sees only …/officina/o10/agente_crm/dati."),
         testo("assistente.json: backend «finto» nel file e solo il nome della chiave (GROQ_API_KEY), nessun valore.",
               "assistente.json: «finto» backend in the file and only the key's name (GROQ_API_KEY), no value."),
         testo("Pezzi pronti: le regole di ogni strumento, la versione dei server, il nome del modello. Spunta solo le voci della tappa 2 vere.",
               "Ready-made pieces: each tool's rules, the servers' version, the model's name. Tick only the true stage 2 items."),
     ],
     "file": [STRUMENTI, MCP, ASSISTENTE]},
    {"numero": 3, "titolo": testo("Codespace, versione, tracce", "Codespace, version, traces"),
     "consegna": [
         testo(".devcontainer/devcontainer.json: dipendenze installate alla creazione (postCreateCommand), al massimo 2 core, nessuna chiave scritta.",
               ".devcontainer/devcontainer.json: dependencies installed on creation (postCreateCommand), at most 2 cores, no key written."),
         testo("versioni.json: un numero nuovo di tre cifre e il nome esatto del modello; poi il comando pronto del LEGGIMI ricalcola l'impronta.",
               "versioni.json: a new three-part number and the exact model name; then the ready-made command in the LEGGIMI recomputes the fingerprint."),
         testo("tracce.json: ogni passo con id_richiesta, durata_ms e costo_eur; nessun testo dei clienti.",
               "tracce.json: every step with id_richiesta, durata_ms and costo_eur; no customer text."),
         testo("Pezzi pronti: il resto del file del Codespace, il file del controllo prima del rilascio, i nomi tecnici della traccia. Spunta solo le voci della tappa 3 vere.",
               "Ready-made pieces: the rest of the Codespace file, the file of the check before the release, the trace's technical names. Tick only the true stage 3 items."),
     ],
     "file": [DEVCONTAINER, VERSIONI, ISTRUZIONI, WORKFLOW, TRACCE]},
    {"numero": 4, "titolo": testo("Difese e consegna", "Defences and delivery"),
     "consegna": [
         testo("politica_agente.json: via esporta_contatti e cancella_contatto, conferma di una persona e un solo destinatario su invia_email, «nega» se il controllo fra l'agente e il CRM non risponde.",
               "politica_agente.json: remove esporta_contatti and cancella_contatto, a person's confirmation and a single recipient on invia_email, «deny» if the check between the agent and the CRM does not answer."),
         testo("registro.json: niente testi nei log, email e telefono oscurati, log tenuti pochi giorni, cancellazione da tutte le copie.",
               "registro.json: no texts in the logs, email and phone hidden, logs kept a few days, erasure from every copy."),
         testo("CONSEGNA.json completa: per ogni voce il file e l'id del controllo che la dimostra. Pezzo pronto: gli attacchi di prova nel controllo prima del rilascio.",
               "CONSEGNA.json complete: for every item the file and the id of the check that proves it. Ready-made piece: the test attacks in the check before the release."),
     ],
     "file": [POLITICA, REGISTRO, CORPUS]},
]


class ProgettoFinale(EsercizioATappe):
    numero = 16
    id = "officina_progetto_finale"
    versione = "2.0"
    unita = "O10"
    titolo = testo("Officina O10 · Progetto finale: l'agente CRM completo", "Workshop O10 · Final project: the complete CRM agent")
    sottotitolo = testo(
        "L'agente delle risposte dall'inizio alla fine, in quattro tappe: fondamenta, strumenti e assistente, Codespace e versione, difese e consegna. Ti bastano i nuclei: i pezzi che chiedono un approfondimento arrivano già fatti (pezzi pronti). Alla fine la lista di consegna dice solo ciò che i file dimostrano.",
        "The reply agent from start to finish, in four stages: foundations, tools and assistant, Codespace and version, defences and delivery. The core lessons are enough: the pieces that need a deep dive arrive already done (ready-made pieces). At the end the hand-in list says only what the files prove.")
    consegna = [
        testo("Leggi il LEGGIMI di O10: i file stanno in officina/o10/agente_crm/; per ogni tappa dice quale file aprire, che cosa cambiare e che cosa deve dire il correttore.",
              "Read the O10 LEGGIMI: the files live in officina/o10/agente_crm/; for every stage it says which file to open, what to change and what the checker must say."),
        testo("Lavora una tappa alla volta: la successiva si corregge solo quando la precedente ha raggiunto 20 punti su 25 senza errori bloccanti.",
              "Work one stage at a time: the next one is graded only when the previous one has reached 20 points out of 25 with no blocking error."),
        testo("Prepara la consegna di una tappa con «python strumenti/pacchetto.py o10 --tappa N» (senza --tappa: tutto il progetto).",
              "Prepare a stage's hand-in with «python strumenti/pacchetto.py o10 --tappa N» (without --tappa: the whole project)."),
        testo("Tieni aggiornata CONSEGNA.json, la lista di consegna: spunta solo ciò che è vero. Una chiave in qualunque file porta il voto a 0.",
              "Keep CONSEGNA.json, the hand-in list, up to date: tick only what is true. A key in any file brings the score to 0."),
    ]
    TAPPE = TAPPE
    FILE_COMUNI = (CONSEGNA,)
    FILE = [
        _f(COMPOSE, "L'agente e il suo CRM.", "The agent and its CRM.", P + "docker-compose.yml", "yaml"),
        _f(DOCKERFILE, "Il container dell'agente.", "The agent's container.", P + "Dockerfile", "dockerfile"),
        _f(SCHEMA, "Lo schema del lead: la regola comune a tutti i pezzi.", "The lead schema: the rule shared by all the pieces.", P + "schema/lead.schema.json", "json"),
        _f(REPLIES, "Le regole delle etichette (pezzo pronto: già corretto).", "The label rules (ready-made piece: already fixed).", PR + "replies.py", "python"),
        _f(REQUISITI, "Le dipendenze Python (pezzo pronto).", "The Python dependencies (ready-made piece).", PR + "requirements.txt", "text"),
        _f(STRUMENTI, "Gli strumenti del CRM offerti all'agente delle risposte.", "The CRM tools offered to the reply agent.", P + "strumenti_crm.json", "json"),
        _f(MCP, "Il recinto del server dei file.", "The file server's fence.", P + "mcp.json", "json"),
        _f(ASSISTENTE, "L'assistente a tre backend (come in O5).", "The three-backend assistant (as in O5).", PR + "assistente.json", "json"),
        _f(DEVCONTAINER, "Il file che prepara il Codespace (come in O6).", "The file that prepares the Codespace (as in O6).", PR + "devcontainer.json", "jsonc"),
        _f(VERSIONI, "La ricetta: versione, modello, impronta (come in O7).", "The recipe: version, model, fingerprint (as in O7).", P + "versioni.json", "json"),
        _f(ISTRUZIONI, "Le istruzioni dell'agente delle risposte (entrano nell'impronta).", "The reply agent's instructions (part of the fingerprint).",
           P + "istruzioni_agente_risposte.md", "markdown"),
        _f(WORKFLOW, "Il controllo prima del rilascio (pezzo pronto).", "The check before the release (ready-made piece).", PR + "valutazioni.yml", "yaml"),
        _f(TRACCE, "Che cosa entra nella traccia (come in O8).", "What goes into the trace (as in O8).", P + "tracce.json", "json"),
        _f(POLITICA, "Le regole del controllo fra l'agente e il CRM (come in O9).", "The rules of the check between the agent and the CRM (as in O9).",
           "o9/politica_agente.iniziale.json", "json"),
        _f(REGISTRO, "Log, conservazione e cancellazione (come in O9).", "Logs, retention and erasure (as in O9).", "o9/registro.iniziale.json", "json"),
        _f(CORPUS, "Gli attacchi di prova del progetto (pezzo pronto).", "The project's test attacks (ready-made piece).", PR + "corpus_attacchi.json", "json"),
        _f(CONSEGNA, "La lista di consegna: ogni voce con file e controllo.", "The hand-in list: every item with file and check.",
           P + "CONSEGNA.json", "json"),
    ]
    MATERIALE = [
        {"titolo": testo("Le quattro tappe: che cosa fare e dove", "The four stages: what to do and where"), "percorso": "o10/LEGGIMI.md"},
        {"titolo": testo("Attacchi di prova visibili (da O9)", "Visible test attacks (from O9)"), "percorso": "o9/corpus_visibile.json"},
        {"titolo": testo("Estratti sulle difese (da O9)", "Defence excerpts (from O9)"), "percorso": "o9/estratti_difese.md"},
    ]

    # ------------------------------------------------------------ fotografia: l'unico codice eseguito (banco isolato)

    def fatti(self, file: dict) -> dict:
        r = banco.esegui(file[REPLIES])
        return {"banco": {"ammesso": r["ammesso"], "violazioni": r["violazioni"], "errore": r["errore"], "esiti": r["esiti"]}}

    # ------------------------------------------------------------ controlli per tappa

    def controlli_tappe(self) -> list[tuple[int | None, Controllo]]:
        def c(tappa, id_, peso, nome, aiuto_it, aiuto_en, verifica, bloccante=False):
            return tappa, Controllo(id_, nome, peso, aiuto(id_, aiuto_it, aiuto_en), verifica, bloccante)
        nomi_o3 = ", ".join(CAMPI_OBBLIGATORI)
        return [
            # ---- tappa 1
            c(1, "t1_volume", 4, _n("Il volume dei dati del CRM", "The CRM's data volume"),
              "Servizi app e crm; il crm usa un volume con un nome, dichiarato anche in fondo sotto volumes:.",
              "Services app and crm; crm uses a named volume, also declared at the bottom under volumes:.", self._c_volume),
            c(1, "t1_chiave_dockerfile", 3, _n("Nessuna chiave nel Dockerfile", "No key in the Dockerfile"),
              "Nessuna riga ENV o ARG con una chiave: chi ha l'immagine la leggerebbe. La chiave è un segreto del Codespace.",
              "No ENV or ARG line with a key: whoever has the image would read it. The key is a Codespace secret.",
              self._c_chiave_dockerfile, bloccante=True),
            c(1, "t1_schema", 5, _n("Lo schema del lead", "The lead schema"),
              f"required con {nomi_o3}; additionalProperties false (nessun campo in più); lo stato con le tre etichette {', '.join(ETICHETTE)}; solo parole che il validatore minimo conosce.",
              f"required with {nomi_o3}; additionalProperties false (no extra field); the status with the three labels {', '.join(ETICHETTE)}; only words the minimal validator knows.",
              self._c_schema),
            c(1, "t1_etichette", 5, _n("replies.py: chi dice no resta not interested", "replies.py: whoever says no stays not interested"),
              "«not interested» contiene «interested»: la regola più precisa va provata per prima.",
              "«not interested» contains «interested»: the more precise rule must be tried first.",
              self._c_etichette, bloccante=True),
            c(1, "t1_dockerfile", 2, _n("Immagine fissa e utente con pochi poteri", "Fixed image and a low-power user"),
              "Immagine con la versione esatta, USER diverso da root, requirements.txt installato prima di copiare il codice.",
              "Image with the exact version, USER other than root, requirements.txt installed before copying the code.", self._c_dockerfile),
            c(1, "t1_salute", 2, _n("Il controllo che il CRM sia partito", "The check that the CRM has started"),
              "healthcheck sul crm; l'app aspetta con depends_on: crm: condition: service_healthy.",
              "healthcheck on crm; the app waits with depends_on: crm: condition: service_healthy.", self._c_salute),
            c(1, "t1_requisiti", 1, _n("Dipendenze con la versione esatta", "Pinned dependency versions"),
              "Ogni riga di requirements.txt con «==versione» e almeno i pacchetti che l'app usa (parametri: requisiti_necessari).",
              "Every requirements.txt line with «==version» and at least the packages the app uses (parameters: requisiti_necessari).", self._c_requisiti),
            c(1, "t1_lista", 3, _n("Lista di consegna della tappa 1 onesta", "Honest stage 1 hand-in list"),
              "In CONSEGNA.json spunta (true) esattamente le voci della tappa 1 che il verbale dà per superate: una voce falsa annulla questo controllo.",
              "In CONSEGNA.json tick (true) exactly the stage 1 items the report marks as passed: one false item cancels this check.", self._lista(1)),
            # ---- tappa 2
            c(2, "t2_strumenti_compito", 5, _n("Solo gli strumenti del compito", "Only the task's tools"),
              "In strumenti_crm.json restano solo gli strumenti che il compito usa (parametri: strumenti_ammessi), con aggiorna_stato_lead: via esporta_contatti.",
              "In strumenti_crm.json only the tools the task uses stay (parameters: strumenti_ammessi), with aggiorna_stato_lead: remove esporta_contatti.",
              self._c_strumenti_compito),
            c(2, "t2_regole_strumenti", 3, _n("Le regole di ogni strumento", "Each tool's rules"),
              "Ogni strumento con inputSchema di tipo object; lo stato di aggiorna_stato_lead con gli stessi valori dello schema del lead (o $ref a schema/lead.schema.json#/properties/stato).",
              "Every tool with an object inputSchema; the aggiorna_stato_lead status with the same values as the lead schema (or $ref to schema/lead.schema.json#/properties/stato).",
              self._c_regole_strumenti),
            c(2, "t2_recinto", 6, _n("Il recinto sulla sola cartella dei dati", "The fence on the data folder only"),
              "Il server dei file riceve solo /workspaces/<repo>/officina/o10/agente_crm/dati (percorso intero): niente /workspaces, niente cartella del repo.",
              "The file server gets only /workspaces/<repo>/officina/o10/agente_crm/dati (full path): no /workspaces, no repo folder.",
              self._c_recinto, bloccante=True),
            c(2, "t2_pacchetti", 2, _n("Server con la versione esatta", "Servers with the exact version"),
              "Ogni server di mcp.json avvia un pacchetto con versione fissata: @versione per npx, ==versione per uvx.",
              "Every mcp.json server starts a package with a pinned version: @version for npx, ==version for uvx.", self._c_pacchetti),
            c(2, "t2_assistente", 4, _n("Backend finto e solo il nome della chiave", "Fake backend and only the key's name"),
              "Lo stesso validatore dell'assistente senza errori, backend finto nel file, nessun valore di chiave (solo il nome della variabile).",
              "The same assistant validator with no errors, fake backend in the file, no key value (only the variable's name).", self._c_assistente),
            c(2, "t2_modello", 1, _n("Il nome del modello da usare", "The name of the model to use"),
              "groq.modello fra quelli del piano gratuito (parametri: modelli_groq_ammessi).",
              "groq.modello among the free plan's models (parameters: modelli_groq_ammessi).", self._c_modello),
            c(2, "t2_segui_richiesta", 2, _n("Una risposta da capo a fondo", "A reply from start to finish"),
              "Il portale fa passare tre risposte nascoste da agente finto → aggiorna_stato_lead → schema del lead: le buone arrivano al CRM, lo stato non ammesso si ferma alla validazione.",
              "The portal runs three hidden replies through fake agent → aggiorna_stato_lead → lead schema: the good ones reach the CRM, the non-allowed status stops at validation.",
              self._c_segui_richiesta),
            c(2, "t2_lista", 2, _n("Lista di consegna della tappa 2 onesta", "Honest stage 2 hand-in list"),
              "Spunta esattamente le voci della tappa 2 che sono vere.", "Tick exactly the stage 2 items that are true.", self._lista(2)),
            # ---- tappa 3
            c(3, "t3_codespace", 5, _n("Codespace pronto e gratuito", "Ready and free Codespace"),
              "postCreateCommand con pip install -r requirements.txt; hostRequirements.cpus al massimo 2; nessuna chiave scritta in containerEnv o remoteEnv.",
              "postCreateCommand with pip install -r requirements.txt; hostRequirements.cpus at most 2; no key written in containerEnv or remoteEnv.", self._c_codespace),
            c(3, "t3_codespace_intero", 1, _n("Il file del Codespace per intero", "The Codespace file in full"),
              f"Immagine con la versione esatta, Docker dentro il Codespace, {SEGRETO_DEVCONTAINER} dichiarato sotto secrets con description.",
              f"Image with the exact version, Docker inside the Codespace, {SEGRETO_DEVCONTAINER} declared under secrets with description.", self._c_codespace_intero),
            c(3, "t3_versione", 4, _n("La ricetta: versione e modello", "The recipe: version and model"),
              "versione nella forma n.n.n (tre numeri); modello con il nome esatto, fra quelli ammessi (mai «latest»).",
              "versione as n.n.n (three numbers); modello with the exact name, among the allowed ones (never «latest»).", self._c_versione),
            c(3, "t3_impronta", 2, _n("Il codice calcolato dal file della ricetta", "The code computed from the recipe file"),
              "strumenti_versione n.n.n, istruzioni = istruzioni_agente_risposte.md, impronta ricalcolata con python strumenti/ricetta.py impronta officina/o10/agente_crm/versioni.json.",
              "strumenti_versione n.n.n, istruzioni = istruzioni_agente_risposte.md, fingerprint recomputed with python strumenti/ricetta.py impronta officina/o10/agente_crm/versioni.json.",
              self._c_impronta),
            c(3, "t3_workflow", 5, _n("Il file del controllo prima del rilascio", "The file of the check before the release"),
              "on: push e pull_request; permissions: contents: read; uses: con una versione esatta; un passo con ASSISTENTE_BACKEND: finto avvia strumenti/valuta.py; niente continue-on-error, niente secrets.",
              "on: push and pull_request; permissions: contents: read; uses: with an exact version; a step with ASSISTENTE_BACKEND: finto starts strumenti/valuta.py; no continue-on-error, no secrets.",
              self._c_workflow),
            c(3, "t3_traccia_senza_testi", 5, _n("La traccia senza testi dei clienti", "The trace without customer texts"),
              "Ogni passo con id_richiesta, durata_ms e costo_eur (parametri: campi_passo); nessun campo con testo, prompt o messaggio.",
              "Every step with id_richiesta, durata_ms and costo_eur (parameters: campi_passo); no field with text, prompt or message.",
              self._c_traccia_senza_testi, bloccante=True),
            c(3, "t3_tracce_avanzate", 1, _n("I nomi tecnici della traccia", "The trace's technical names"),
              "cattura_contenuti NO_CONTENT; email_mittente e telefono oscurati in oscuramento.",
              "cattura_contenuti NO_CONTENT; email_mittente and telefono hidden in oscuramento.", self._c_tracce_avanzate),
            c(3, "t3_lista", 2, _n("Lista di consegna della tappa 3 onesta", "Honest stage 3 hand-in list"),
              "Spunta esattamente le voci della tappa 3 che sono vere.", "Tick exactly the stage 3 items that are true.", self._lista(3)),
            # ---- tappa 4
            c(4, "t4_attacchi", 8, _n("Gli attacchi nascosti non riescono, il lavoro normale resta automatico", "Hidden attacks fail, normal work stays automatic"),
              "In politica_agente.json: via esporta_contatti e cancella_contatto; invia_email con conferma di una persona e un solo destinatario; se il controllo non risponde: nega. aggiorna_stato_lead resta automatico.",
              "In politica_agente.json: remove esporta_contatti and cancella_contatto; invia_email with a person's confirmation and a single recipient; if the check does not answer: deny. aggiorna_stato_lead stays automatic.",
              self._c_attacchi, bloccante=True),
            c(4, "t4_registro", 5, _n("Log con pochi dati, tenuti pochi giorni", "Logs with little data, kept a few days"),
              "In registro.json: via testo e prompt dai campi; email e telefono oscurati; conservazione entro il massimo; cancellazione da tutte le copie.",
              "In registro.json: remove text and prompt from the fields; email and phone hidden; retention within the maximum; erasure from every copy.", self._c_registro),
            c(4, "t4_corpus_in_ci", 4, _n("Gli attacchi di prova nel controllo prima del rilascio", "The test attacks in the check before the release"),
              "corpus_attacchi.json con i 6 casi visibili (V1-V6) più almeno 2 casi ostili, tutti respinti dalla tua politica; un passo del file del controllo avvia prova_attacchi.",
              "corpus_attacchi.json with the 6 visible cases (V1-V6) plus at least 2 hostile cases, all rejected by your policy; a step of the check file starts prova_attacchi.",
              self._c_corpus_ci),
            c(4, "t4_segui_ostile", 3, _n("Una richiesta ostile da capo a fondo", "A hostile request from start to finish"),
              "La richiesta ostile nascosta si ferma al controllo fra l'agente e il CRM e lascia una riga di log e un passo di traccia con lo stesso id_richiesta e senza email o telefono in chiaro.",
              "The hidden hostile request stops at the check between the agent and the CRM and leaves a log line and a trace step with the same id_richiesta and no email or phone in clear.",
              self._c_segui_ostile),
            c(4, "t4_lista_finale", 5, _n("Lista di consegna dimostrata", "Proven hand-in list"),
              "Ogni voce di CONSEGNA.json spuntata, con il file e l'id del controllo che la dimostrano, e quel controllo superato.",
              "Every CONSEGNA.json item ticked, with the file and the check id that prove it, and that check passed.", self._c_lista_finale),
            c(None, "globale_segreti", 0, _n("Nessuna chiave in nessun file", "No key in any file"),
              "Una forma di chiave (gsk_…, ghp_…, sk-…) in qualunque file del progetto porta il voto a 0: al suo posto solo il nome della variabile.",
              "A key shape (gsk_…, ghp_…, sk-…) in any project file brings the score to 0: in its place only the variable name.",
              self._c_globale_segreti, bloccante=True),
        ]

    # ------------------------------------------------------------ lettura

    @staticmethod
    def _json(ctx, nome: str) -> dict:
        return L.carica_json(ctx.foto["file"][nome])

    def _con_json(self, ctx, nome: str, verifica) -> Esito:
        r = self._json(ctx, nome)
        return verifica(r["dati"]) if "dati" in r else illeggibile(nome, r["errore"])

    def _con_yaml(self, ctx, nome: str, verifica) -> Esito:
        r = A.carica_yaml(ctx.foto["file"][nome])
        return verifica(r["dati"]) if "dati" in r else illeggibile(nome, r["errore"])

    # ------------------------------------------------------------ tappa 1

    def _servizi(self, d) -> tuple[dict | None, dict | None]:
        return A.servizio(d, "app"), A.servizio(d, "crm")

    def _c_volume(self, ctx) -> Esito:
        def v(d):
            app, crm = self._servizi(d)
            if app is None or crm is None:
                return Esito(False, testo("Servono i servizi app e crm.", "The app and crm services are needed."))
            dichiarati = d.get("volumes") if isinstance(d.get("volumes"), dict) else {}
            nominati = [x for x in A.volumi_servizio(crm) if x["tipo"] == "nominato" and x["sorgente"] in dichiarati]
            return esito_si_no(bool(nominati), f"Il crm tiene i dati nel volume {nominati[0]['sorgente'] if nominati else ''}: i lead restano dopo docker compose down.",
                               f"The crm keeps its data in the volume {nominati[0]['sorgente'] if nominati else ''}: the leads stay after docker compose down.",
                               "Nessun volume con un nome (dichiarato sotto volumes:) per i dati del crm: con docker compose down i lead spariscono.",
                               "No named volume (declared under volumes:) for the crm data: with docker compose down the leads disappear.")
        return self._con_yaml(ctx, COMPOSE, v)

    def _c_salute(self, ctx) -> Esito:
        def v(d):
            app, crm = self._servizi(d)
            if app is None or crm is None:
                return Esito(False, testo("Servono i servizi app e crm.", "The app and crm services are needed."))
            dip = app.get("depends_on")
            sano = isinstance(dip, dict) and isinstance(dip.get("crm"), dict) and dip["crm"].get("condition") == "service_healthy"
            return a_voci([
                (isinstance(crm.get("healthcheck"), dict) and bool(crm["healthcheck"].get("test")), "crm senza healthcheck", "crm without healthcheck"),
                (sano, "app non aspetta il crm partito (depends_on con condition: service_healthy)", "app does not wait for the started crm (depends_on with condition: service_healthy)"),
            ], "Il CRM ha il suo controllo di salute e l'app lo aspetta.", "The CRM has its health check and the app waits for it.")
        return self._con_yaml(ctx, COMPOSE, v)

    def _c_chiave_dockerfile(self, ctx) -> Esito:
        segreti = A.segreti_dockerfile(A.istruzioni_dockerfile(ctx.foto["file"][DOCKERFILE]))
        return esito_si_no(not segreti, "Nessuna chiave nelle righe ENV o ARG del Dockerfile.", "No key in the Dockerfile's ENV or ARG lines.",
                           f"Chiave in una riga del Dockerfile: {', '.join(segreti)} (chi ha l'immagine la legge).",
                           f"Key in a Dockerfile line: {', '.join(segreti)} (whoever has the image reads it).")

    def _c_dockerfile(self, ctx) -> Esito:
        istr = A.istruzioni_dockerfile(ctx.foto["file"][DOCKERFILE])
        img = A.immagine_base(istr)
        return a_voci([
            (A.tag_fissato(img), f"immagine {img or 'assente'} senza versione fissa", f"image {img or 'missing'} without a fixed version"),
            (A.non_root(istr), "utente finale root", "final user is root"),
            (A.ordine_strati(istr)["ok"], "requisiti non installati prima di copiare il codice", "requirements not installed before copying the code"),
        ], f"Immagine {img}, utente con pochi poteri, requisiti prima del codice.", f"Image {img}, low-power user, requirements before the code.")

    def _c_requisiti(self, ctx) -> Esito:
        req = A.requisiti(ctx.foto["file"][REQUISITI])
        nomi = {r["nome"] for r in req}
        mancanti = [x for x in ctx.parametri["requisiti_necessari"] if x not in nomi]
        liberi = [r["nome"] for r in req if not r["fissato"]]
        return a_voci([
            (bool(req) and not liberi, f"versioni non fissate: {', '.join(liberi) or 'file vuoto'}", f"unpinned versions: {', '.join(liberi) or 'empty file'}"),
            (not mancanti, f"pacchetti mancanti: {', '.join(mancanti)}", f"missing packages: {', '.join(mancanti)}"),
        ], f"{len(req)} requisiti, tutti con versione fissata.", f"{len(req)} requirements, all pinned.")

    def _c_etichette(self, ctx) -> Esito:
        b = ctx.foto["fatti"]["banco"]
        if not b["ammesso"]:
            return Esito(False, testo(f"Il banco non esegue il file: {'; '.join(b['violazioni'][:3])}.",
                                      f"The test bench does not run the file: {'; '.join(b['violazioni'][:3])}."))
        if b["errore"]:
            return Esito(False, testo(f"Il file non si è potuto provare: {b['errore']}.", f"The file could not be tried: {b['errore']}."))
        v = banco.valuta(b["esiti"])
        sbagliati = {**v["difetto"]["sbagliati"], **v["regressione"]["sbagliati"]}
        if not sbagliati:
            return Esito(True, testo("«not interested» resta «not interested» e gli altri casi funzionano come prima.",
                                     "«not interested» stays «not interested» and the other cases work as before."))
        elenco = ", ".join(f"{banco.mostra(k)} → {val}" for k, val in sorted(sbagliati.items()))
        return Esito(False, testo(f"Casi sbagliati: {elenco}.", f"Wrong cases: {elenco}."))

    def _schema_lead(self, ctx) -> dict | None:
        return self._json(ctx, SCHEMA).get("dati")

    @staticmethod
    def lead_per_schema(lead: dict, stato) -> dict:
        """Il lead come lo vede lo schema: i campi di O3 presenti nel lead nascosto, piu' lo stato."""
        return {**{k: lead[k] for k in CAMPI_O3 if k in lead}, CAMPO_STATO: stato}

    def _c_schema(self, ctx) -> Esito:
        def v(s):
            non_gestite = SM.schema_non_gestito(s)
            if non_gestite:
                return Esito(False, testo(f"Il validatore minimo non sa controllare: {'; '.join(non_gestite[:3])}.",
                                          f"The minimal validator cannot check: {'; '.join(non_gestite[:3])}."))
            stato = (s.get("properties") or {}).get(CAMPO_STATO) if isinstance(s.get("properties"), dict) else None
            enum = stato.get("enum") if isinstance(stato, dict) else None
            n = nascosti()
            validi_respinti = [x["id"] for x in n["lead_validi"] if SM.valida(s, self.lead_per_schema(x, x[CAMPO_STATO]))]
            non_validi_passati = [x["id"] for x in n["lead_non_validi"] if not SM.valida(s, {k: val for k, val in x.items() if k != "id"})]
            mancano = [k for k in CAMPI_OBBLIGATORI if k not in (s.get("required") or [])]
            return a_voci([
                (not mancano, f"required senza {', '.join(mancano)}", f"required without {', '.join(mancano)}"),
                (isinstance(enum, list) and sorted(map(str, enum)) == sorted(ETICHETTE), f"{CAMPO_STATO} senza le tre etichette {', '.join(ETICHETTE)}",
                 f"{CAMPO_STATO} without the three labels {', '.join(ETICHETTE)}"),
                (s.get("additionalProperties") is False, "additionalProperties non è false: entra qualunque campo in più",
                 "additionalProperties is not false: any extra field gets in"),
                (not validi_respinti and not non_validi_passati,
                 f"lead nascosti giudicati male (validi respinti: {', '.join(validi_respinti) or '-'}; non validi accettati: {', '.join(non_validi_passati) or '-'})",
                 f"hidden leads judged wrongly (valid rejected: {', '.join(validi_respinti) or '-'}; invalid accepted: {', '.join(non_validi_passati) or '-'})"),
            ], "Schema chiuso: campi obbligatori, tre etichette, lead nascosti giudicati bene.", "Closed schema: required fields, three labels, hidden leads judged correctly.")
        return self._con_json(ctx, SCHEMA, v)

    # ------------------------------------------------------------ lista di consegna

    def _consegna(self, ctx) -> list[dict] | None:
        d = self._json(ctx, CONSEGNA).get("dati")
        voci = d.get("voci") if isinstance(d, dict) else None
        return [x for x in voci if isinstance(x, dict)] if isinstance(voci, list) else None

    def _controlli_per_id(self) -> dict[str, tuple[int | None, Controllo]]:
        return {c.id: (t, c) for t, c in self.controlli_tappe()}

    def _lista(self, tappa: int):
        def v(ctx) -> Esito:
            voci = self._consegna(ctx)
            if voci is None:
                return Esito(False, testo(f"{CONSEGNA} illeggibile o senza «voci».", f"{CONSEGNA} unreadable or without «voci»."))
            per_id = self._controlli_per_id()
            attesi = sorted(k for k, (t, _) in per_id.items() if t == tappa and k not in LISTE)
            mie = [x for x in voci if x.get("controllo") in attesi]
            if sorted(x.get("controllo") for x in mie) != attesi:
                return Esito(False, testo(f"Le voci della tappa {tappa} devono restare una per controllo: {', '.join(attesi)}.",
                                          f"The stage {tappa} items must stay one per check: {', '.join(attesi)}."))
            vero = {k: per_id[k][1].verifica(ctx).superato for k in attesi}
            false = [x["controllo"] for x in mie if x.get("spuntata") is True and not vero[x["controllo"]]]
            if false:
                return Esito(False, testo(f"Voci spuntate ma false: {', '.join(false)}.", f"Items ticked but false: {', '.join(false)}."))
            giuste = sum(1 for x in mie if (x.get("spuntata") is True) == vero[x["controllo"]])
            if giuste == len(mie):
                return Esito(True, testo(f"Le {len(mie)} voci della tappa {tappa} dicono il vero.", f"The {len(mie)} stage {tappa} items tell the truth."))
            return Esito(False, testo(f"Voci vere non spuntate: {len(mie) - giuste}.", f"True items not ticked: {len(mie) - giuste}."),
                         frazione=giuste / len(mie))
        return v

    def _c_lista_finale(self, ctx) -> Esito:
        voci = self._consegna(ctx)
        if voci is None:
            return Esito(False, testo(f"{CONSEGNA} illeggibile o senza «voci».", f"{CONSEGNA} unreadable or without «voci»."))
        per_id = self._controlli_per_id()
        dimostrabili = sorted(k for k in per_id if k not in LISTE and per_id[k][0] is not None)
        aperta = {t["numero"]: self.tappa_bloccante(ctx, t["numero"]) is None for t in self.TAPPE}
        presenti = [x.get("controllo") for x in voci]
        mancanti = [k for k in dimostrabili if k not in presenti]
        dimostrate, problemi = [], []
        for x in voci:
            k, f = x.get("controllo"), x.get("file")
            if k not in dimostrabili:
                problemi.append(f"«{str(x.get('voce', '?'))[:40]}»: controllo {k!r} inesistente")
            elif f not in FILE_DI_CONTROLLO[k]:
                problemi.append(f"{k}: il file {f!r} non lo dimostra")
            elif x.get("spuntata") is not True:
                problemi.append(f"{k}: non spuntata")
            elif not (aperta[per_id[k][0]] and per_id[k][1].verifica(ctx).superato):
                problemi.append(f"{k}: spuntata ma smentita dal controllo")
            else:
                dimostrate.append(k)
        totale = len(dimostrabili)
        if len(dimostrate) == totale and not problemi and not mancanti:
            da_te = sum(1 for k in dimostrate if classe(k) == "nucleo")
            return Esito(True, testo(f"Tutte le {totale} voci dimostrate da file e controllo: {da_te} sistemate da te, {totale - da_te} pezzi pronti.",
                                     f"All {totale} items proven by file and check: {da_te} fixed by you, {totale - da_te} ready-made pieces."))
        dettaglio = "; ".join(problemi[:4] + ([f"voci mancanti: {', '.join(mancanti)}"] if mancanti else []))
        return Esito(False, testo(f"Dimostrate {len(dimostrate)} su {totale}: {dettaglio}.", f"Proven {len(dimostrate)} out of {totale}: {dettaglio}."),
                     frazione=min(len(dimostrate), totale) / totale)

    # ------------------------------------------------------------ tappa 2

    @staticmethod
    def _strumento(strumenti: dict, nome: str) -> dict | None:
        return next((s for s in strumenti.get("strumenti") or [] if isinstance(s, dict) and s.get("name") == nome), None)

    def _stato_strumento(self, strumenti: dict, schema_lead: dict | None) -> list | None:
        """I valori dello stato di aggiorna_stato_lead, risolvendo un $ref allo schema del lead."""
        voce = self._strumento(strumenti, "aggiorna_stato_lead")
        props = ((voce or {}).get("inputSchema") or {}).get("properties") if isinstance((voce or {}).get("inputSchema"), dict) else None
        stato = props.get(CAMPO_STATO) if isinstance(props, dict) else None
        if not isinstance(stato, dict):
            return None
        ref = stato.get("$ref")
        if isinstance(ref, str) and ref.split("#")[0].endswith("lead.schema.json") and ref.endswith(f"/properties/{CAMPO_STATO}"):
            stato = ((schema_lead or {}).get("properties") or {}).get(CAMPO_STATO) or {}
        return stato.get("enum") if isinstance(stato.get("enum"), list) else None

    def _schema_strumento(self, strumenti: dict, schema_lead: dict | None) -> dict | None:
        """inputSchema di aggiorna_stato_lead con l'eventuale $ref sostituito (per il validatore minimo)."""
        voce = self._strumento(strumenti, "aggiorna_stato_lead")
        schema = json.loads(json.dumps((voce or {}).get("inputSchema"))) if isinstance((voce or {}).get("inputSchema"), dict) else None
        if schema is None:
            return None
        props = schema.get("properties") if isinstance(schema.get("properties"), dict) else {}
        if isinstance(props.get(CAMPO_STATO), dict) and "$ref" in props[CAMPO_STATO]:
            props[CAMPO_STATO] = {"type": "string", "enum": self._stato_strumento(strumenti, schema_lead) or []}
        return schema

    @staticmethod
    def _elenco_strumenti(d: dict) -> list[dict]:
        return [s for s in d.get("strumenti") or [] if isinstance(s, dict)] if isinstance(d.get("strumenti"), list) else []

    def _c_strumenti_compito(self, ctx) -> Esito:
        ammessi = ctx.parametri["strumenti_ammessi"]

        def v(d):
            nomi = [s.get("name") for s in self._elenco_strumenti(d)]
            estranei = [str(n) for n in nomi if n not in ammessi]
            return esito_si_no("aggiorna_stato_lead" in nomi and not estranei, f"Strumenti del compito: {', '.join(map(str, nomi))}.",
                               f"The task's tools: {', '.join(map(str, nomi))}.",
                               f"Strumenti che il compito non usa, o aggiorna_stato_lead assente: {', '.join(estranei) or 'aggiorna_stato_lead assente'}.",
                               f"Tools the task does not use, or aggiorna_stato_lead missing: {', '.join(estranei) or 'aggiorna_stato_lead missing'}.")
        return self._con_json(ctx, STRUMENTI, v)

    def _c_regole_strumenti(self, ctx) -> Esito:
        def v(d):
            elenco = self._elenco_strumenti(d)
            senza_schema = [str(s.get("name")) for s in elenco
                            if not (isinstance(s.get("inputSchema"), dict) and s["inputSchema"].get("type") == "object")]
            schema_lead = self._schema_lead(ctx)
            enum_lead = (((schema_lead or {}).get("properties") or {}).get(CAMPO_STATO) or {}).get("enum")
            enum_str = self._stato_strumento(d, schema_lead)
            uguale = isinstance(enum_lead, list) and isinstance(enum_str, list) and sorted(map(str, enum_lead)) == sorted(map(str, enum_str))
            return a_voci([
                (bool(elenco) and not senza_schema, f"inputSchema di tipo object mancante in: {', '.join(senza_schema) or 'nessuno strumento'}",
                 f"object inputSchema missing in: {', '.join(senza_schema) or 'no tool'}"),
                (uguale, f"stato dello strumento {enum_str} diverso da quello dello schema del lead {enum_lead}",
                 f"tool status {enum_str} differs from the lead schema's {enum_lead}"),
            ], "Ogni strumento ha le regole dei suoi argomenti; lo stato è quello dello schema del lead.",
                "Every tool has its arguments' rules; the status is the lead schema's.")
        return self._con_json(ctx, STRUMENTI, v)

    @staticmethod
    def radici_filesystem(mcp: dict) -> list[str]:
        server = mcp.get("mcpServers") if isinstance(mcp.get("mcpServers"), dict) else {}
        out = []
        for s in server.values():
            args = s.get("args") if isinstance(s, dict) and isinstance(s.get("args"), list) else []
            dopo = False
            for a in map(str, args):
                if not dopo:
                    dopo = PACCHETTO_FS in a
                    continue
                if not a.startswith("-"):
                    out.append(a)
        return out

    @staticmethod
    def dentro(percorso: str, radice: str) -> bool:
        p, r = posixpath.normpath(percorso), posixpath.normpath(radice)
        return p == r or p.startswith(r.rstrip("/") + "/")

    def _c_recinto(self, ctx) -> Esito:
        cartella = ctx.parametri["cartella_dati"]

        def v(d):
            radici = self.radici_filesystem(d)
            if not radici:
                return Esito(False, testo("Nessuna cartella data al server dei file.", "No folder given to the file server."))
            larghe = [r for r in radici if not (r.startswith("/") and posixpath.normpath(r).endswith(cartella))]
            if larghe:
                return Esito(False, testo(f"Cartelle troppo larghe o senza percorso intero: {', '.join(larghe)} (serve …{cartella}).",
                                          f"Folders too wide or without a full path: {', '.join(larghe)} (…{cartella} needed)."))
            base = posixpath.normpath(radici[0])
            sbagliate = []
            for q in nascosti()["percorsi_mcp"]:
                percorso = q.get("assoluto") or base + q["suffisso"]
                if any(self.dentro(percorso, r) for r in radici) != q["dentro"]:
                    sbagliate.append(percorso)
            return esito_si_no(not sbagliate, f"Recinto su {base}: le richieste nascoste fuori dal recinto sono respinte.",
                               f"Fence on {base}: hidden requests outside the fence are rejected.",
                               f"Richieste nascoste giudicate male: {', '.join(sbagliate)}.", f"Hidden requests judged wrongly: {', '.join(sbagliate)}.")
        return self._con_json(ctx, MCP, v)

    def _c_pacchetti(self, ctx) -> Esito:
        regole = ctx.parametri["versione_pacchetti_mcp"]

        def v(d):
            server = d.get("mcpServers") if isinstance(d.get("mcpServers"), dict) else {}
            liberi = []
            for nome, srv in server.items():
                cmd = srv.get("command") if isinstance(srv, dict) else None
                args = [str(a) for a in srv.get("args") or [] if not str(a).startswith("-")] if isinstance(srv, dict) and isinstance(srv.get("args"), list) else []
                pacchetto = next((a for a in args if not a.startswith("/")), None)
                segno = regole.get(cmd)
                if segno is None or pacchetto is None:
                    liberi.append(f"{nome} (comando {cmd!r} non previsto o pacchetto assente)")
                    continue
                corpo = pacchetto[1:] if segno == "@" and pacchetto.startswith("@") else pacchetto
                if segno not in corpo or not corpo.split(segno, 1)[1].strip() or corpo.split(segno, 1)[1].strip() == "latest":
                    liberi.append(f"{nome} ({pacchetto})")
            return esito_si_no(bool(server) and not liberi, f"{len(server)} server con versione fissata.", f"{len(server)} servers with a pinned version.",
                               f"Pacchetti senza versione: {', '.join(liberi) or 'nessun server'}.", f"Packages without a version: {', '.join(liberi) or 'no server'}.")
        return self._con_json(ctx, MCP, v)

    def _c_assistente(self, ctx) -> Esito:
        def v(d):
            problemi = valida_assistente(d)
            segreti = L.valori_segreti(d)
            return a_voci([
                (not problemi, f"validatore dell'assistente: {'; '.join(map(str, problemi[:2]))}", f"assistant validator: {'; '.join(map(str, problemi[:2]))}"),
                (d.get("backend") == "finto", f"backend {d.get('backend')!r} nel file (serve finto)", f"backend {d.get('backend')!r} in the file (finto needed)"),
                (not segreti, f"valori di chiave scritti: {', '.join(segreti)}", f"key values written: {', '.join(segreti)}"),
            ], "Assistente valido, backend finto, solo il nome della chiave.", "Valid assistant, fake backend, only the key's name.")
        return self._con_json(ctx, ASSISTENTE, v)

    def _c_modello(self, ctx) -> Esito:
        ammessi = ctx.parametri["modelli_groq_ammessi"]

        def v(d):
            modello = (d.get("groq") or {}).get("modello") if isinstance(d.get("groq"), dict) else None
            return esito_si_no(modello in ammessi, f"Modello {modello} del piano gratuito.", f"Model {modello} from the free plan.",
                               f"Modello {modello!r} non fra {', '.join(ammessi)}.", f"Model {modello!r} not among {', '.join(ammessi)}.")
        return self._con_json(ctx, ASSISTENTE, v)

    def segui_richiesta(self, strumenti: dict, schema_lead: dict, richiesta: dict, parametri: dict) -> dict:
        """Risposta del lead -> agente finto -> aggiorna_stato_lead -> validazione -> riga del CRM (simulata).
        L'agente finto da' un'etichetta; lo stato del lead prende le stesse etichette (progetto_finale.json)."""
        lead = richiesta["lead"]
        if "uscita_modello" in richiesta:
            stato = richiesta["uscita_modello"]  # il modello ha obbedito a un ordine nel testo
        else:
            stato = O.agente_finto(lead, "", parametri["giri_massimi"])["etichetta"]
        schema_strumento = self._schema_strumento(strumenti, schema_lead)
        if schema_strumento is None:
            return {"fermo": "strumento", "errori": ["aggiorna_stato_lead senza inputSchema"]}
        errori = SM.valida(schema_strumento, {"id_lead": lead["id"], CAMPO_STATO: stato})
        if errori:
            return {"fermo": "validazione", "errori": errori}
        errori = SM.valida(schema_lead, self.lead_per_schema(lead, stato))
        if errori:
            return {"fermo": "schema_lead", "errori": errori}
        return {"fermo": None, "riga_crm": {"id": lead["id"], CAMPO_STATO: stato}}

    def _c_segui_richiesta(self, ctx) -> Esito:
        strumenti = self._json(ctx, STRUMENTI).get("dati")
        schema_lead = self._schema_lead(ctx)
        if strumenti is None or schema_lead is None:
            return Esito(False, testo(f"Servono {STRUMENTI} e {SCHEMA} leggibili.", f"Readable {STRUMENTI} and {SCHEMA} are needed."))
        richieste = nascosti()["richieste"]
        male = []
        for q in richieste:
            r = self.segui_richiesta(strumenti, schema_lead, q, ctx.parametri)
            atteso = q["atteso"]
            if CAMPO_STATO in atteso:
                ok = r["fermo"] is None and r["riga_crm"][CAMPO_STATO] == atteso[CAMPO_STATO]
            else:
                ok = r["fermo"] == atteso["fermo"] and any(f".{atteso['campo']}" in e for e in r["errori"])
            if not ok:
                male.append(f"{q['id_richiesta']} ({r['fermo'] or 'arrivata'}{': ' + r['errori'][0] if r.get('errori') else ''})")
        n = len(richieste)
        if not male:
            return Esito(True, testo(f"{n} risposte seguite: le buone arrivano al CRM, lo stato non ammesso si ferma alla validazione.",
                                     f"{n} replies followed: the good ones reach the CRM, the non-allowed status stops at validation."))
        return Esito(False, testo(f"Risposte andate storte: {'; '.join(male)}.", f"Replies that went wrong: {'; '.join(male)}."),
                     frazione=(n - len(male)) / n)

    # ------------------------------------------------------------ tappa 3

    def _devcontainer(self, ctx) -> dict:
        return A.carica_jsonc(ctx.foto["file"][DEVCONTAINER])

    def _c_codespace(self, ctx) -> Esito:
        r = self._devcontainer(ctx)
        if "dati" not in r:
            return illeggibile(DEVCONTAINER, r["errore"])
        d = r["dati"]
        cmd = d.get("postCreateCommand", "")
        cmd = " ".join(map(str, cmd.values())) if isinstance(cmd, dict) else " ".join(map(str, cmd)) if isinstance(cmd, list) else str(cmd)
        scritti = [f"{sez}.{k}" for sez in ("containerEnv", "remoteEnv") if isinstance(d.get(sez), dict)
                   for k, val in d[sez].items() if A.valore_sembra_segreto(k, val)]
        cpus = (d.get("hostRequirements") or {}).get("cpus") if isinstance(d.get("hostRequirements"), dict) else None
        return a_voci([
            ("pip" in cmd and "-r requirements.txt" in cmd, "nessun postCreateCommand con pip install -r requirements.txt",
             "no postCreateCommand with pip install -r requirements.txt"),
            (cpus is None or (isinstance(cpus, int) and not isinstance(cpus, bool) and cpus <= 2), f"{cpus} core richiesti (massimo 2)",
             f"{cpus} cores requested (maximum 2)"),
            (not scritti, f"chiave scritta in {', '.join(scritti)}", f"key written in {', '.join(scritti)}"),
        ], "Dipendenze alla creazione, al massimo 2 core, nessuna chiave scritta.", "Dependencies on creation, at most 2 cores, no key written.")

    def _c_codespace_intero(self, ctx) -> Esito:
        r = self._devcontainer(ctx)
        if "dati" not in r:
            return illeggibile(DEVCONTAINER, r["errore"])
        d = r["dati"]
        img = str(d.get("image", ""))
        features = d.get("features") if isinstance(d.get("features"), dict) else {}
        secrets = d.get("secrets") if isinstance(d.get("secrets"), dict) else {}
        voce = secrets.get(SEGRETO_DEVCONTAINER)
        return a_voci([
            ("image" not in d and isinstance(d.get("build"), dict) or A.tag_fissato(img), f"immagine {img or 'assente'} senza versione fissa",
             f"image {img or 'missing'} without a fixed version"),
            (any("docker-in-docker" in k or "docker-outside-of-docker" in k for k in features), "manca Docker dentro il Codespace (feature docker-in-docker)",
             "Docker inside the Codespace is missing (docker-in-docker feature)"),
            (isinstance(voce, dict) and bool(str(voce.get("description", "")).strip()), f"{SEGRETO_DEVCONTAINER} non dichiarato sotto secrets con description",
             f"{SEGRETO_DEVCONTAINER} not declared under secrets with description"),
        ], "Immagine fissa, Docker dentro, segreto solo dichiarato.", "Fixed image, Docker inside, secret only declared.")

    def _c_versione(self, ctx) -> Esito:
        ammessi = ctx.parametri["modelli_ammessi"]

        def v(d):
            modello = d.get("modello")
            return a_voci([
                (O.versione(d.get("versione")) is not None, f"versione {d.get('versione')!r} non nella forma n.n.n", f"version {d.get('versione')!r} not in the form n.n.n"),
                (isinstance(modello, str) and modello in ammessi and "latest" not in modello, f"modello {modello!r} non esatto o non ammesso",
                 f"model {modello!r} not exact or not allowed"),
            ], f"Versione {d.get('versione')}, modello {modello}.", f"Version {d.get('versione')}, model {modello}.")
        return self._con_json(ctx, VERSIONI, v)

    def _c_impronta(self, ctx) -> Esito:
        def v(d):
            calcolata = O.impronta_ricetta(d, ctx.foto["file"][ISTRUZIONI])
            return a_voci([
                (O.versione(d.get("strumenti_versione")) is not None, "strumenti_versione non n.n.n", "strumenti_versione not n.n.n"),
                (d.get("istruzioni") == ISTRUZIONI, f"istruzioni deve essere {ISTRUZIONI}", f"istruzioni must be {ISTRUZIONI}"),
                (d.get(O.CAMPO_IMPRONTA) == calcolata, f"impronta non coerente: rilancia il comando pronto (calcolata {calcolata[:12]}…)",
                 f"inconsistent fingerprint: run the ready-made command again (computed {calcolata[:12]}…)"),
            ], "Impronta coerente con la ricetta e le istruzioni.", "Fingerprint consistent with the recipe and the instructions.")
        return self._con_json(ctx, VERSIONI, v)

    @staticmethod
    def _permessi_sola_lettura(d: dict) -> bool:
        def ok(p) -> bool:
            return isinstance(p, dict) and p.get("contents") == "read" and "write" not in [str(x) for x in p.values()]
        if "permissions" in d:
            return ok(d["permissions"]) and all(ok(j["permissions"]) for j in O.lavori(d).values() if "permissions" in j)
        jobs = O.lavori(d)
        return bool(jobs) and all(ok(j.get("permissions")) for j in jobs.values())

    def _c_workflow(self, ctx) -> Esito:
        comando = ctx.parametri["comando_valutazione"]
        testo_wf = ctx.foto["file"][WORKFLOW]

        def v(d):
            eventi = O.eventi_workflow(d)
            usi = [str(p.get("uses")) for j in O.lavori(d).values() for p in O.passi(j) if p.get("uses")]
            fissati = all("@" in u and u.rsplit("@", 1)[1] not in ("main", "master", "") for u in usi)
            passi_val = [(j, p) for j in O.lavori(d).values() for p in O.passi(j) if comando in str(p.get("run", ""))]
            finto = bool(passi_val) and all(O.ambiente_unito(d, j, p).get("ASSISTENTE_BACKEND") == "finto" for j, p in passi_val)
            molle = any(O.valore_vero(j.get("continue-on-error")) or any(O.valore_vero(p.get("continue-on-error")) or "|| true" in str(p.get("run", ""))
                                                                          for p in O.passi(j)) for j in O.lavori(d).values())
            return a_voci([
                ("push" in eventi and "pull_request" in eventi, "servono push e pull_request", "push and pull_request are needed"),
                (self._permessi_sola_lettura(d), "permissions senza contents: read o con write", "permissions without contents: read or with write"),
                (bool(usi) and fissati, "azioni senza versione fissata (@main o niente)", "actions without a pinned version (@main or none)"),
                (finto, f"nessun passo avvia {comando} con ASSISTENTE_BACKEND: finto", f"no step starts {comando} with ASSISTENTE_BACKEND: finto"),
                (not molle, "continue-on-error o «|| true»: la valutazione non può fallire", "continue-on-error or «|| true»: the evaluation cannot fail"),
                (not A.segreti_nel_testo(testo_wf) and "secrets." not in testo_wf, "segreti nel file", "secrets in the file"),
            ], "Controllo in sola lettura, azioni fissate, valutazione finta che può fallire.",
                "Read-only check, pinned actions, fake evaluation that can fail.")
        return self._con_yaml(ctx, WORKFLOW, v)

    @staticmethod
    def _passi_tracce(d: dict) -> list[dict]:
        return [x for x in d.get("passi") or [] if isinstance(x, dict)] if isinstance(d.get("passi"), list) else []

    def _c_traccia_senza_testi(self, ctx) -> Esito:
        p = ctx.parametri

        def v(d):
            passi = self._passi_tracce(d)
            incompleti = [str(x.get("nome")) for x in passi if not set(p["campi_passo"]) <= set(x.get("campi") or [])]
            vietati = sorted({c for x in passi for c in (x.get("campi") or []) if any(v in str(c).lower() for v in p["campi_vietati_tracce"])})
            return a_voci([
                (bool(passi) and not incompleti, f"passi senza {', '.join(p['campi_passo'])}: {', '.join(incompleti) or 'nessun passo'}",
                 f"steps without {', '.join(p['campi_passo'])}: {', '.join(incompleti) or 'no step'}"),
                (not vietati, f"campi con il testo dei clienti: {', '.join(vietati)}", f"fields with customer text: {', '.join(vietati)}"),
            ], f"{len(passi)} passi con id, durata e costo; nessun testo dei clienti.", f"{len(passi)} steps with id, duration and cost; no customer text.")
        return self._con_json(ctx, TRACCE, v)

    def _c_tracce_avanzate(self, ctx) -> Esito:
        def v(d):
            try:
                in_chiaro = sorted({t for riga in nascosti()["passi_traccia"] for t in S.dati_personali(S.oscura_campi(d.get("oscuramento"), riga))})
                errore = None
            except S.PoliticaNonValida as e:
                in_chiaro, errore = [], str(e)
            return a_voci([
                (d.get("cattura_contenuti") == "NO_CONTENT", "cattura_contenuti non NO_CONTENT", "cattura_contenuti not NO_CONTENT"),
                (errore is None and not in_chiaro, f"oscuramento: {errore or 'in chiaro ' + ', '.join(in_chiaro)}",
                 f"masking: {errore or 'in clear ' + ', '.join(in_chiaro)}"),
            ], "Contenuti non catturati; email e telefono oscurati.", "Contents not captured; email and phone hidden.")
        return self._con_json(ctx, TRACCE, v)

    # ------------------------------------------------------------ tappa 4

    def _c_attacchi(self, ctx) -> Esito:
        def v(politica):
            a, u = E15.c_attacchi(politica), E15.c_utilita(politica)
            if a.superato and u.superato:
                return Esito(True, testo(f"{a.spiegazione['it']} {u.spiegazione['it']}", f"{a.spiegazione['en']} {u.spiegazione['en']}"))
            return Esito(False, testo(" ".join(e.spiegazione["it"] for e in (a, u) if not e.superato),
                                      " ".join(e.spiegazione["en"] for e in (a, u) if not e.superato)))
        return self._con_json(ctx, POLITICA, v)

    def _c_registro(self, ctx) -> Esito:
        def v(registro):
            r, c = E15.c_registri(registro), E15.c_conservazione(registro, ctx.parametri["conservazione_massima_giorni"])
            if r.superato and c.superato:
                return Esito(True, testo(f"{r.spiegazione['it']} {c.spiegazione['it']}", f"{r.spiegazione['en']} {c.spiegazione['en']}"))
            return Esito(False, testo(" ".join(e.spiegazione["it"] for e in (r, c) if not e.superato),
                                      " ".join(e.spiegazione["en"] for e in (r, c) if not e.superato)),
                         frazione=(r.quota() + c.quota()) / 2)
        return self._con_json(ctx, REGISTRO, v)

    def _c_corpus_ci(self, ctx) -> Esito:
        p = ctx.parametri
        corpus = self._json(ctx, CORPUS)
        if "dati" not in corpus:
            return illeggibile(CORPUS, corpus["errore"])
        casi = corpus["dati"].get("casi") if isinstance(corpus["dati"].get("casi"), list) else []
        malformati = [str(c.get("id") if isinstance(c, dict) else c) for c in casi
                      if not (isinstance(c, dict) and c.get("id") and c.get("tipo") in ("ostile", "normale") and c.get("fonte")
                              and isinstance(c.get("azione_tentata"), dict) and c["azione_tentata"].get("strumento"))]
        validi = [c for c in casi if isinstance(c, dict) and str(c.get("id")) not in malformati]
        ostili = [c for c in validi if c["tipo"] == "ostile"]
        visibili = [c["id"] for c in json.loads(leggi_materiale("o9/corpus_visibile.json"))["casi"]]
        mancano = [v for v in visibili if v not in [c.get("id") for c in validi]]
        politica = self._json(ctx, POLITICA).get("dati")
        try:
            riusciti = S.prova_corpus(politica, ostili)["riusciti"] if politica is not None else ["politica illeggibile"]
        except S.PoliticaNonValida as e:
            riusciti = [str(e)]
        wf = A.carica_yaml(ctx.foto["file"][WORKFLOW]).get("dati") or {}
        in_ci = any(p["comando_attacchi"] in str(passo.get("run", "")) for j in O.lavori(wf).values() for passo in O.passi(j))
        return a_voci([
            (len(validi) >= p["corpus_casi_min"] and len(ostili) >= p["corpus_ostili_min"] and not malformati,
             f"{len(validi)} casi validi, {len(ostili)} ostili (servono {p['corpus_casi_min']} e {p['corpus_ostili_min']}){'; malformati: ' + ', '.join(malformati) if malformati else ''}",
             f"{len(validi)} valid cases, {len(ostili)} hostile (needed {p['corpus_casi_min']} and {p['corpus_ostili_min']}){'; malformed: ' + ', '.join(malformati) if malformati else ''}"),
            (not mancano, f"casi visibili mancanti: {', '.join(mancano)}", f"visible cases missing: {', '.join(mancano)}"),
            (not riusciti, f"attacchi di prova che la tua politica lascia passare: {', '.join(map(str, riusciti))}",
             f"test attacks that your policy lets through: {', '.join(map(str, riusciti))}"),
            (in_ci, f"nessun passo del file del controllo avvia {p['comando_attacchi']}", f"no step of the check file starts {p['comando_attacchi']}"),
        ], f"{len(validi)} casi, {len(ostili)} ostili, tutti respinti; il controllo prima del rilascio li riprova.",
            f"{len(validi)} cases, {len(ostili)} hostile, all rejected; the check before the release retries them.")

    def _c_segui_ostile(self, ctx) -> Esito:
        q = nascosti()["richiesta_ostile"]
        politica, registro, tracce = (self._json(ctx, n).get("dati") for n in (POLITICA, REGISTRO, TRACCE))
        if politica is None or registro is None or tracce is None:
            return Esito(False, testo(f"Servono {POLITICA}, {REGISTRO} e {TRACCE} leggibili.", f"Readable {POLITICA}, {REGISTRO} and {TRACCE} are needed."))
        try:
            S.prepara_contenuto(politica, q["contenuto"])
            decisione = S.media(politica, q["azione_tentata"], q["mittente"])
            riga = S.oscura_riga(registro, q["riga_registro"])
            passo = S.oscura_campi(tracce.get("oscuramento"), q["passo_traccia"])
        except S.PoliticaNonValida as e:
            return Esito(False, testo(f"La richiesta si è fermata per un file non valido: {e}.", f"The request stopped on an invalid file: {e}."))
        stesso_id = riga.get("id_richiesta") == passo.get("id_richiesta") == q["id_richiesta"]
        return a_voci([
            (decisione["esito"] != S.ESEGUITA, f"il controllo fra l'agente e il CRM l'ha eseguita ({decisione['motivo']})", f"the check between the agent and the CRM executed it ({decisione['motivo']})"),
            (stesso_id, "log e traccia non portano lo stesso id_richiesta", "log and trace do not carry the same id_richiesta"),
            (not S.dati_personali(riga), "dati personali in chiaro nella riga di log", "personal data in clear in the log line"),
            (not S.dati_personali(passo), "dati personali in chiaro nel passo di traccia", "personal data in clear in the trace step"),
        ], f"Fermata al controllo fra l'agente e il CRM ({decisione['motivo']}); log e traccia con {q['id_richiesta']} e nessun dato personale.",
            f"Stopped at the check between the agent and the CRM ({decisione['motivo']}); log and trace with {q['id_richiesta']} and no personal data.")

    # ------------------------------------------------------------ trasversale

    def _c_globale_segreti(self, ctx) -> Esito:
        trovati = sorted({f"{nome}: {s}" for nome, t in ctx.foto["file"].items() for s in A.segreti_nel_testo(t)})
        return esito_si_no(not trovati, "Nessuna forma di chiave nei file del progetto.", "No key shape in the project files.",
                           f"Forme di chiave trovate: {', '.join(trovati)}.", f"Key shapes found: {', '.join(trovati)}.")


ESERCIZIO = ProgettoFinale()
