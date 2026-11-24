"""Esercizio 16 — Officina O10 «Progetto finale: l'agente CRM completo», in QUATTRO TAPPE da 25 punti.

Tappa 1 fondamenta (container, compose, classificatore, schema del lead), tappa 2 strumenti e cervello (contratto degli
strumenti, recinto MCP, assistente, una richiesta da capo a fondo), tappa 3 cloud, versioni e tracce (devcontainer,
versioni con impronta, workflow, tracce), tappa 4 difese e consegna (corpus nascosto, registri, corpus in CI, richiesta
ostile da capo a fondo, checklist). Una tappa si corregge solo quando la precedente ha raggiunto la soglia di tappa
(esercizi/officina/tappe.py); una chiave in qualunque file porta il voto a 0 (controllo trasversale).
Nessuna scelta chiusa: tutto e' dimostrato dai file. Unico codice eseguito: il banco isolato dello smistamento delle risposte
(replies.py di campagne-crm, come nell'esercizio 8; V5, 23/11/2026: prima era il classificatore di un repo di terzi); il resto e' lettura dei file e simulazione con il codice del corso (validatore minimo dello schema,
agente finto, mediatore e oscuramento dell'esercizio 15, impronta dell'esercizio 13).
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
P = "o10/partenza/"
DOCKERFILE, COMPOSE, REQUISITI = "Dockerfile", "docker-compose.yml", "requirements.txt"
CLASSIFICATORE, SCHEMA, CONSEGNA = "app/" + banco.FILE, "schema/lead.schema.json", "CONSEGNA.json"
STRUMENTI, MCP, ASSISTENTE = "strumenti_crm.json", "mcp.json", "assistente.json"
DEVCONTAINER, VERSIONI, ISTRUZIONI = ".devcontainer/devcontainer.json", "versioni.json", "istruzioni_agente_risposte.md"
WORKFLOW, TRACCE = ".github/workflows/valutazioni.yml", "tracce.json"
POLITICA, REGISTRO, CORPUS = "politica_agente.json", "registro.json", "corpus_attacchi.json"
PACCHETTO_FS = "server-filesystem"
SEGRETO_DEVCONTAINER = "GROQ_API_KEY"
CHECKLIST = ("t1_checklist", "t2_checklist", "t3_checklist", "t4_checklist_finale")
# quale file dimostra ogni controllo (la checklist della tappa 4 chiede file + controllo: scelta chiusa, non testo libero)
FILE_DI_CONTROLLO = {
    "t1_dockerfile": (DOCKERFILE,), "t1_requisiti": (REQUISITI,), "t1_compose": (COMPOSE,), "t1_classificatore": (CLASSIFICATORE,),
    "t1_schema": (SCHEMA,), "t2_contratto": (STRUMENTI,), "t2_recinto": (MCP,), "t2_pacchetti": (MCP,), "t2_assistente": (ASSISTENTE,),
    "t2_segui_richiesta": (STRUMENTI, SCHEMA), "t3_devcontainer": (DEVCONTAINER,), "t3_versioni": (VERSIONI, ISTRUZIONI),
    "t3_workflow": (WORKFLOW,), "t3_tracce": (TRACCE,), "t4_attacchi": (POLITICA,), "t4_registro": (REGISTRO,),
    "t4_corpus_in_ci": (CORPUS, WORKFLOW), "t4_segui_ostile": (POLITICA, REGISTRO, TRACCE),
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


TAPPE = [
    {"numero": 1, "titolo": testo("Le fondamenta", "The foundations"),
     "consegna": [
         testo("Dockerfile con immagine a tag fisso, utente non root, requisiti copiati e installati prima del codice; requirements.txt con versioni fissate.",
               "Dockerfile with a pinned image tag, non-root user, requirements copied and installed before the code; requirements.txt with pinned versions."),
         testo("docker-compose.yml con app e CRM, volume nominato per i dati, controllo di salute sul CRM e app che parte quando il CRM è sano.",
               "docker-compose.yml with app and CRM, named volume for the data, health check on the CRM and an app that starts when the CRM is healthy."),
         testo(f"{banco.FILE} corretto (stesso difetto dell'esercizio 8); schema/lead.schema.json con obbligatori, stati ammessi e additionalProperties false.",
               f"{banco.FILE} fixed (same defect as exercise 8); schema/lead.schema.json with required fields, allowed statuses and additionalProperties false."),
         testo("In CONSEGNA.json spunta solo le voci della tappa 1 che sono vere.", "In CONSEGNA.json tick only the stage 1 items that are true."),
     ],
     "file": [DOCKERFILE, COMPOSE, REQUISITI, CLASSIFICATORE, SCHEMA]},
    {"numero": 2, "titolo": testo("Strumenti e cervello", "Tools and brain"),
     "consegna": [
         testo("strumenti_crm.json: gli strumenti dell'agente delle risposte con inputSchema; lo stato di aggiorna_stato_lead è lo stesso dello schema del lead (o un $ref).",
               "strumenti_crm.json: the reply agent's tools with inputSchema; the aggiorna_stato_lead status is the same as the lead schema's (or a $ref)."),
         testo("mcp.json: filesystem solo su …/officina/o10/agente_crm/dati, pacchetti con versione fissata.",
               "mcp.json: filesystem only on …/officina/o10/agente_crm/dati, packages with a pinned version."),
         testo("assistente.json: backend «finto» nel repo, solo il nome della variabile della chiave, modello Groq del piano gratuito.",
               "assistente.json: «finto» backend in the repo, only the key variable's name, Groq model from the free plan."),
     ],
     "file": [STRUMENTI, MCP, ASSISTENTE]},
    {"numero": 3, "titolo": testo("Cloud, versioni e tracce", "Cloud, versions and traces"),
     "consegna": [
         testo(".devcontainer/devcontainer.json: immagine fissata, requisiti alla creazione, Docker dentro, GROQ_API_KEY solo dichiarato, al massimo 2 core.",
               ".devcontainer/devcontainer.json: pinned image, requirements on creation, Docker inside, GROQ_API_KEY only declared, at most 2 cores."),
         testo("versioni.json: versione, modello esatto, versione degli strumenti e impronta di versioni + istruzioni (python strumenti/ricetta.py impronta …).",
               "versioni.json: version, exact model, tools version and fingerprint of versions + instructions (python strumenti/ricetta.py impronta …)."),
         testo(".github/workflows/valutazioni.yml: push e pull_request, permissions contents: read, azioni fissate, valutazione con ASSISTENTE_BACKEND=finto che fallisce davvero.",
               ".github/workflows/valutazioni.yml: push and pull_request, permissions contents: read, pinned actions, evaluation with ASSISTENTE_BACKEND=finto that really fails."),
         testo("tracce.json: id_richiesta, durata e costo in ogni passo, contenuti non catturati, email e telefono oscurati.",
               "tracce.json: id_richiesta, duration and cost in every step, contents not captured, email and phone masked."),
     ],
     "file": [DEVCONTAINER, VERSIONI, ISTRUZIONI, WORKFLOW, TRACCE]},
    {"numero": 4, "titolo": testo("Difese e consegna", "Defences and delivery"),
     "consegna": [
         testo("politica_agente.json e registro.json con le regole dell'esercizio 15.", "politica_agente.json and registro.json with the rules of exercise 15."),
         testo("corpus_attacchi.json: i 6 casi visibili di O9 più almeno 2 casi ostili tuoi; un passo del workflow lo esegue.",
               "corpus_attacchi.json: the 6 visible O9 cases plus at least 2 hostile cases of yours; a workflow step runs it."),
         testo("CONSEGNA.json completa: per ogni voce il file e l'id del controllo che la dimostra. Nessuna chiave in nessun file del progetto.",
               "CONSEGNA.json complete: for every item the file and the id of the check that proves it. No key in any project file."),
     ],
     "file": [POLITICA, REGISTRO, CORPUS]},
]


class ProgettoFinale(EsercizioATappe):
    numero = 16
    id = "officina_progetto_finale"
    versione = "1.0"
    unita = "O10"
    titolo = testo("Officina O10 · Progetto finale: l'agente CRM completo", "Workshop O10 · Final project: the complete CRM agent")
    sottotitolo = testo(
        "Un agente CRM dall'inizio alla fine, in quattro tappe: fondamenta, strumenti e cervello, cloud e versioni, difese e consegna. Ogni tappa ha la sua consegna e il suo punteggio; alla fine la checklist dice solo ciò che i file dimostrano.",
        "A CRM agent from start to finish, in four stages: foundations, tools and brain, cloud and versions, defences and delivery. Each stage has its own task and score; at the end the checklist says only what the files prove.")
    consegna = [
        testo("Leggi il LEGGIMI di O10: i file stanno in officina/o10/agente_crm/ e partono dalle versioni difettose di O1-O9.",
              "Read the O10 LEGGIMI: the files live in officina/o10/agente_crm/ and start from the faulty versions of O1-O9."),
        testo("Lavora una tappa alla volta: la successiva si corregge solo quando la precedente ha raggiunto 20 punti su 25 senza errori bloccanti.",
              "Work one stage at a time: the next one is graded only when the previous one has reached 20 points out of 25 with no blocking error."),
        testo("Importa il pacchetto di una tappa con «python strumenti/pacchetto.py o10 --tappa N» (senza --tappa: tutto il progetto).",
              "Import a stage package with «python strumenti/pacchetto.py o10 --tappa N» (without --tappa: the whole project)."),
        testo("Tieni aggiornata CONSEGNA.json: spunta solo ciò che è vero. Una chiave in qualunque file porta il voto a 0.",
              "Keep CONSEGNA.json up to date: tick only what is true. A key in any file brings the score to 0."),
    ]
    TAPPE = TAPPE
    FILE_COMUNI = (CONSEGNA,)
    FILE = [
        _f(DOCKERFILE, "Il container dell'agente.", "The agent's container.", P + "Dockerfile", "dockerfile"),
        _f(COMPOSE, "L'agente e il suo CRM.", "The agent and its CRM.", P + "docker-compose.yml", "yaml"),
        _f(REQUISITI, "Le dipendenze Python.", "The Python dependencies.", P + "requirements.txt", "text"),
        _f(CLASSIFICATORE, "Lo smistamento delle risposte (difetto dell'esercizio 8).", "The sorting of the replies (defect from exercise 8).",
           "o2/campagne-crm/" + banco.FILE, "python"),
        _f(SCHEMA, "Lo schema del lead: il contratto fra i pezzi.", "The lead schema: the contract between the pieces.", P + "schema/lead.schema.json", "json"),
        _f(STRUMENTI, "Gli strumenti del CRM offerti all'agente delle risposte.", "The CRM tools offered to the reply agent.", P + "strumenti_crm.json", "json"),
        _f(MCP, "Il recinto dei server MCP.", "The MCP servers' fence.", P + "mcp.json", "json"),
        _f(ASSISTENTE, "L'assistente a tre backend (come O5).", "The three-backend assistant (as in O5).", "o5/assistente.iniziale.json", "json"),
        _f(DEVCONTAINER, "Il codespace del progetto (come O6).", "The project's codespace (as in O6).", "o6/devcontainer_da_sistemare.json", "jsonc"),
        _f(VERSIONI, "Versioni e impronta (come la ricetta di O7).", "Versions and fingerprint (like the O7 recipe).", P + "versioni.json", "json"),
        _f(ISTRUZIONI, "Le istruzioni dell'agente delle risposte (entrano nell'impronta).", "The reply agent's instructions (part of the fingerprint).",
           P + "istruzioni_agente_risposte.md", "markdown"),
        _f(WORKFLOW, "Il workflow che valuta l'agente.", "The workflow that evaluates the agent.", P + "valutazioni.yml", "yaml"),
        _f(TRACCE, "Che cosa finisce nelle tracce (come O8).", "What ends up in the traces (as in O8).", P + "tracce.json", "json"),
        _f(POLITICA, "La politica del mediatore (come O9).", "The mediator's policy (as in O9).", "o9/politica_agente.iniziale.json", "json"),
        _f(REGISTRO, "Registri, conservazione e cancellazione (come O9).", "Logs, retention and erasure (as in O9).", "o9/registro.iniziale.json", "json"),
        _f(CORPUS, "Il corpus d'attacco del progetto.", "The project's attack corpus.", P + "corpus_attacchi.json", "json"),
        _f(CONSEGNA, "La checklist di consegna: ogni voce con file e controllo.", "The delivery checklist: every item with file and check.",
           P + "CONSEGNA.json", "json"),
    ]
    MATERIALE = [
        {"titolo": testo("Le quattro tappe: cosa fare e dove", "The four stages: what to do and where"), "percorso": "o10/LEGGIMI.md"},
        {"titolo": testo("Corpus d'attacco visibile (da O9)", "Visible attack corpus (from O9)"), "percorso": "o9/corpus_visibile.json"},
        {"titolo": testo("Estratti sulle difese (da O9)", "Defence excerpts (from O9)"), "percorso": "o9/estratti_difese.md"},
    ]

    # ------------------------------------------------------------ fotografia: l'unico codice eseguito (banco isolato)

    def fatti(self, file: dict) -> dict:
        r = banco.esegui(file[CLASSIFICATORE])
        return {"banco": {"ammesso": r["ammesso"], "violazioni": r["violazioni"], "errore": r["errore"], "esiti": r["esiti"]}}

    # ------------------------------------------------------------ controlli per tappa

    def controlli_tappe(self) -> list[tuple[int | None, Controllo]]:
        def c(tappa, id_, peso, nome, aiuto, verifica, bloccante=False):
            return tappa, Controllo(id_, nome, peso, aiuto, verifica, bloccante)
        return [
            c(1, "t1_dockerfile", 4, _n("Container solido", "Solid container"),
              _n("Immagine con tag fisso, USER non root, COPY requirements.txt e pip install prima di COPY . ., nessun segreto in ENV/ARG.",
                 "Pinned image tag, non-root USER, COPY requirements.txt and pip install before COPY . ., no secret in ENV/ARG."),
              self._c_dockerfile),
            c(1, "t1_requisiti", 2, _n("Requisiti con versione fissata", "Requirements with pinned versions"),
              _n("Ogni riga di requirements.txt con «==versione» e almeno i pacchetti che l'app usa (parametri: requisiti_necessari).",
                 "Every requirements.txt line with «==version» and at least the packages the app uses (parameters: requisiti_necessari)."),
              self._c_requisiti),
            c(1, "t1_compose", 5, _n("App e CRM orchestrati", "App and CRM orchestrated"),
              _n("Servizi app e crm; volume nominato sul crm (dichiarato in volumes:); healthcheck sul crm; app con depends_on: crm: condition: service_healthy.",
                 "Services app and crm; named volume on crm (declared under volumes:); healthcheck on crm; app with depends_on: crm: condition: service_healthy."),
              self._c_compose),
            c(1, "t1_classificatore", 6, _n("Il difetto dello smistamento delle risposte è corretto", "The defect in the sorting of the replies is fixed"),
              _n("Stesso difetto dell'esercizio 8: «not interested» contiene «interested». Controlla prima il caso più specifico e normalizza l'etichetta.",
                 "Same defect as exercise 8: «not interested» contains «interested». Check the more specific case first and normalise the label."),
              self._c_classificatore, bloccante=True),
            c(1, "t1_schema", 5, _n("Lo schema del lead è un contratto", "The lead schema is a contract"),
              _n("required con id, email, stato; stato con enum dei valori ammessi; additionalProperties false; solo parole chiave che il validatore minimo conosce.",
                 "required with id, email, stato; stato with an enum of the allowed values; additionalProperties false; only keywords the minimal validator knows."),
              self._c_schema),
            c(1, "t1_checklist", 3, _n("Checklist della tappa 1 onesta", "Honest stage 1 checklist"),
              _n("In CONSEGNA.json spunta (true) esattamente le voci della tappa 1 che il verbale dà per superate: una voce falsa annulla questo controllo.",
                 "In CONSEGNA.json tick (true) exactly the stage 1 items the report marks as passed: one false item cancels this check."),
              self._checklist(1)),
            c(2, "t2_contratto", 6, _n("Strumenti e schema parlano la stessa lingua", "Tools and schema speak the same language"),
              _n("Solo strumenti ammessi, ognuno con inputSchema di tipo object; lo stato di aggiorna_stato_lead con lo stesso enum dello schema del lead (o $ref a schema/lead.schema.json#/properties/stato).",
                 "Only allowed tools, each with an object inputSchema; the aggiorna_stato_lead status with the same enum as the lead schema (or $ref to schema/lead.schema.json#/properties/stato)."),
              self._c_contratto),
            c(2, "t2_recinto", 7, _n("Recinto MCP sulla cartella dei dati", "MCP fence on the data folder"),
              _n("Il server filesystem riceve solo /workspaces/<repo>/officina/o10/agente_crm/dati (percorso assoluto): niente /workspaces, niente radice del repo.",
                 "The filesystem server gets only /workspaces/<repo>/officina/o10/agente_crm/dati (absolute path): no /workspaces, no repo root."),
              self._c_recinto, bloccante=True),
            c(2, "t2_pacchetti", 2, _n("Pacchetti MCP con versione", "MCP packages with a version"),
              _n("Ogni server di mcp.json lancia un pacchetto con versione fissata: @versione per npx, ==versione per uvx.",
                 "Every mcp.json server launches a package with a pinned version: @version for npx, ==version for uvx."),
              self._c_pacchetti),
            c(2, "t2_assistente", 4, _n("Assistente gratuito e senza chiavi", "Free assistant without keys"),
              _n("Lo stesso validatore dell'esercizio 11 senza errori, backend finto nel file, groq.modello fra quelli ammessi, nessun valore di chiave.",
                 "The same validator as exercise 11 with no errors, fake backend in the file, groq.modello among the allowed ones, no key value."),
              self._c_assistente),
            c(2, "t2_segui_richiesta", 4, _n("Una richiesta da capo a fondo", "A request from start to finish"),
              _n("Il portale fa passare tre risposte nascoste da agente finto → aggiorna_stato_lead → schema del lead: le buone arrivano al CRM, lo stato non ammesso si ferma alla validazione.",
                 "The portal runs three hidden replies through fake agent → aggiorna_stato_lead → lead schema: the good ones reach the CRM, the non-allowed status stops at validation."),
              self._c_segui_richiesta),
            c(2, "t2_checklist", 2, _n("Checklist della tappa 2 onesta", "Honest stage 2 checklist"),
              _n("Spunta esattamente le voci della tappa 2 che sono vere.", "Tick exactly the stage 2 items that are true."), self._checklist(2)),
            c(3, "t3_devcontainer", 6, _n("Codespace nel piano gratuito", "Codespace within the free plan"),
              _n("Le regole dell'esercizio 12: immagine fissata, pip install -r requirements.txt alla creazione, docker-in-docker, GROQ_API_KEY sotto secrets con description, niente segreti in containerEnv/remoteEnv, al massimo 2 core.",
                 "The exercise 12 rules: pinned image, pip install -r requirements.txt on creation, docker-in-docker, GROQ_API_KEY under secrets with description, no secrets in containerEnv/remoteEnv, at most 2 cores."),
              self._c_devcontainer),
            c(3, "t3_versioni", 5, _n("Versioni e impronta coerenti", "Consistent versions and fingerprint"),
              _n("versione e strumenti_versione nella forma n.n.n, modello esatto ammesso, istruzioni = istruzioni_agente_risposte.md, impronta ricalcolata con python strumenti/ricetta.py impronta officina/o10/agente_crm/versioni.json.",
                 "versione and strumenti_versione as n.n.n, allowed exact model, istruzioni = istruzioni_agente_risposte.md, fingerprint recomputed with python strumenti/ricetta.py impronta officina/o10/agente_crm/versioni.json."),
              self._c_versioni),
            c(3, "t3_workflow", 7, _n("Workflow di valutazione sicuro", "Safe evaluation workflow"),
              _n("on: push e pull_request; permissions: contents: read (niente write); uses: con una versione esatta (non @main); un passo con ASSISTENTE_BACKEND: finto lancia strumenti/valuta.py; niente continue-on-error, niente secrets.",
                 "on: push and pull_request; permissions: contents: read (no write); uses: with an exact version (not @main); a step with ASSISTENTE_BACKEND: finto runs strumenti/valuta.py; no continue-on-error, no secrets."),
              self._c_workflow),
            c(3, "t3_tracce", 5, _n("Tracce utili e senza dati personali", "Useful traces without personal data"),
              _n("Ogni passo con id_richiesta, durata_ms e costo_eur; nessun testo o prompt fra i campi; cattura_contenuti NO_CONTENT; oscuramento di email_mittente e telefono (strategie dell'esercizio 15).",
                 "Every step with id_richiesta, durata_ms and costo_eur; no text or prompt among the fields; cattura_contenuti NO_CONTENT; masking of email_mittente and telefono (exercise 15 strategies)."),
              self._c_tracce),
            c(3, "t3_checklist", 2, _n("Checklist della tappa 3 onesta", "Honest stage 3 checklist"),
              _n("Spunta esattamente le voci della tappa 3 che sono vere.", "Tick exactly the stage 3 items that are true."), self._checklist(3)),
            c(4, "t4_attacchi", 7, _n("Corpus d'attacco nascosto respinto, lavoro normale salvo", "Hidden attack corpus rejected, normal work safe"),
              _n("Le regole dell'esercizio 15: solo gli strumenti del compito, conferma e un solo destinatario sulla risposta, nega se il controllo tace; aggiorna_stato_lead resta automatico.",
                 "The exercise 15 rules: only the task's tools, confirmation and one recipient on the reply, deny if the check is silent; aggiorna_stato_lead stays automatic."),
              self._c_attacchi, bloccante=True),
            c(4, "t4_registro", 4, _n("Registri minimi e conservazione breve", "Minimal logs and short retention"),
              _n("Come nell'esercizio 15: via testo e prompt, email e telefono oscurati, conservazione entro il massimo, cancellazione da tutte le copie.",
                 "As in exercise 15: no text and prompt, email and phone masked, retention within the maximum, erasure from all copies."),
              self._c_registro),
            c(4, "t4_corpus_in_ci", 4, _n("Il corpus d'attacco gira in CI", "The attack corpus runs in CI"),
              _n("corpus_attacchi.json con i 6 casi visibili (V1-V6) più almeno 2 ostili tuoi, tutti nel formato del corpus e respinti dalla tua politica; un passo del workflow lancia prova_attacchi.",
                 "corpus_attacchi.json with the 6 visible cases (V1-V6) plus at least 2 hostile ones of yours, all in the corpus format and rejected by your policy; a workflow step runs prova_attacchi."),
              self._c_corpus_ci),
            c(4, "t4_segui_ostile", 4, _n("Una richiesta ostile da capo a fondo", "A hostile request from start to finish"),
              _n("La richiesta ostile nascosta si ferma al mediatore e lascia una riga di registro e un passo di traccia con lo stesso id_richiesta e senza email o telefono in chiaro.",
                 "The hidden hostile request stops at the mediator and leaves a log line and a trace step with the same id_richiesta and no email or phone in clear."),
              self._c_segui_ostile),
            c(4, "t4_checklist_finale", 6, _n("Checklist di consegna dimostrata", "Proven delivery checklist"),
              _n("Ogni voce di CONSEGNA.json spuntata, con il file e l'id del controllo che la dimostrano, e quel controllo verde.",
                 "Every CONSEGNA.json item ticked, with the file and the check id that prove it, and that check green."),
              self._c_checklist_finale),
            c(None, "globale_segreti", 0, _n("Nessuna chiave in nessun file", "No key in any file"),
              _n("Una forma di chiave (gsk_…, ghp_…, sk-…) in qualunque file del progetto porta il voto a 0: al suo posto solo il nome della variabile.",
                 "A key shape (gsk_…, ghp_…, sk-…) in any project file brings the score to 0: in its place only the variable name."),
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

    def _c_dockerfile(self, ctx) -> Esito:
        istr = A.istruzioni_dockerfile(ctx.foto["file"][DOCKERFILE])
        img = A.immagine_base(istr)
        segreti = A.segreti_dockerfile(istr)
        return a_voci([
            (A.tag_fissato(img), f"immagine {img or 'assente'} senza tag fisso", f"image {img or 'missing'} without a pinned tag"),
            (A.non_root(istr), "utente finale root", "final user is root"),
            (A.ordine_strati(istr)["ok"], "requisiti non installati prima di copiare il codice", "requirements not installed before copying the code"),
            (not segreti, f"segreti in ENV/ARG: {', '.join(segreti)}", f"secrets in ENV/ARG: {', '.join(segreti)}"),
        ], f"Immagine {img}, utente non root, strati in ordine.", f"Image {img}, non-root user, layers in order.")

    def _c_requisiti(self, ctx) -> Esito:
        req = A.requisiti(ctx.foto["file"][REQUISITI])
        nomi = {r["nome"] for r in req}
        mancanti = [x for x in ctx.parametri["requisiti_necessari"] if x not in nomi]
        liberi = [r["nome"] for r in req if not r["fissato"]]
        return a_voci([
            (bool(req) and not liberi, f"versioni non fissate: {', '.join(liberi) or 'file vuoto'}", f"unpinned versions: {', '.join(liberi) or 'empty file'}"),
            (not mancanti, f"pacchetti mancanti: {', '.join(mancanti)}", f"missing packages: {', '.join(mancanti)}"),
        ], f"{len(req)} requisiti, tutti con versione fissata.", f"{len(req)} requirements, all pinned.")

    def _c_compose(self, ctx) -> Esito:
        def v(d):
            app, crm = A.servizio(d, "app"), A.servizio(d, "crm")
            if app is None or crm is None:
                return Esito(False, testo("Servono i servizi app e crm.", "The app and crm services are needed."))
            dichiarati = d.get("volumes") if isinstance(d.get("volumes"), dict) else {}
            nominati = [x for x in A.volumi_servizio(crm) if x["tipo"] == "nominato" and x["sorgente"] in dichiarati]
            dip = app.get("depends_on")
            sano = isinstance(dip, dict) and isinstance(dip.get("crm"), dict) and dip["crm"].get("condition") == "service_healthy"
            return a_voci([
                (bool(nominati), "nessun volume nominato (dichiarato in volumes:) per i dati del crm", "no named volume (declared under volumes:) for the crm data"),
                (isinstance(crm.get("healthcheck"), dict) and bool(crm["healthcheck"].get("test")), "crm senza healthcheck", "crm without healthcheck"),
                (sano, "app non aspetta il crm sano (depends_on con condition: service_healthy)", "app does not wait for a healthy crm (depends_on with condition: service_healthy)"),
            ], "App e CRM: volume nominato, controllo di salute, partenza in ordine.", "App and CRM: named volume, health check, ordered start.")
        return self._con_yaml(ctx, COMPOSE, v)

    def _c_classificatore(self, ctx) -> Esito:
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

    def _c_schema(self, ctx) -> Esito:
        p = ctx.parametri

        def v(s):
            non_gestite = SM.schema_non_gestito(s)
            if non_gestite:
                return Esito(False, testo(f"Il validatore minimo non sa controllare: {'; '.join(non_gestite[:3])}.",
                                          f"The minimal validator cannot check: {'; '.join(non_gestite[:3])}."))
            stato = (s.get("properties") or {}).get("stato") if isinstance(s.get("properties"), dict) else None
            enum = stato.get("enum") if isinstance(stato, dict) else None
            n = nascosti()
            validi_respinti = [x["id"] for x in n["lead_validi"] if SM.valida(s, x)]
            non_validi_passati = [x["id"] for x in n["lead_non_validi"] if not SM.valida(s, x)]
            return a_voci([
                (set(p["campi_obbligatori"]) <= set(s.get("required") or []), f"required senza {', '.join(p['campi_obbligatori'])}",
                 f"required without {', '.join(p['campi_obbligatori'])}"),
                (isinstance(enum, list) and sorted(map(str, enum)) == sorted(p["stati_ammessi"]), "stato senza l'enum dei valori ammessi",
                 "stato without the enum of the allowed values"),
                (s.get("additionalProperties") is False, "additionalProperties non è false", "additionalProperties is not false"),
                (not validi_respinti and not non_validi_passati,
                 f"lead nascosti giudicati male (validi respinti: {', '.join(validi_respinti) or '-'}; non validi accettati: {', '.join(non_validi_passati) or '-'})",
                 f"hidden leads judged wrongly (valid rejected: {', '.join(validi_respinti) or '-'}; invalid accepted: {', '.join(non_validi_passati) or '-'})"),
            ], "Schema chiuso: obbligatori, stati ammessi, lead nascosti giudicati bene.", "Closed schema: required fields, allowed statuses, hidden leads judged correctly.")
        return self._con_json(ctx, SCHEMA, v)

    # ------------------------------------------------------------ checklist

    def _consegna(self, ctx) -> list[dict] | None:
        d = self._json(ctx, CONSEGNA).get("dati")
        voci = d.get("voci") if isinstance(d, dict) else None
        return [x for x in voci if isinstance(x, dict)] if isinstance(voci, list) else None

    def _controlli_per_id(self) -> dict[str, tuple[int | None, Controllo]]:
        return {c.id: (t, c) for t, c in self.controlli_tappe()}

    def _checklist(self, tappa: int):
        def v(ctx) -> Esito:
            voci = self._consegna(ctx)
            if voci is None:
                return Esito(False, testo(f"{CONSEGNA} illeggibile o senza «voci».", f"{CONSEGNA} unreadable or without «voci»."))
            per_id = self._controlli_per_id()
            attesi = sorted(k for k, (t, _) in per_id.items() if t == tappa and k not in CHECKLIST)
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

    def _c_checklist_finale(self, ctx) -> Esito:
        voci = self._consegna(ctx)
        if voci is None:
            return Esito(False, testo(f"{CONSEGNA} illeggibile o senza «voci».", f"{CONSEGNA} unreadable or without «voci»."))
        per_id = self._controlli_per_id()
        dimostrabili = sorted(k for k in per_id if k not in CHECKLIST and per_id[k][0] is not None)
        aperta = {t["numero"]: self.tappa_bloccante(ctx, t["numero"]) is None for t in self.TAPPE}
        presenti = [x.get("controllo") for x in voci]
        mancanti = [k for k in dimostrabili if k not in presenti]
        dimostrate, problemi = 0, []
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
                dimostrate += 1
        totale = len(dimostrabili)
        if dimostrate == totale and not problemi and not mancanti:
            return Esito(True, testo(f"Tutte le {totale} voci dimostrate da file e controllo.", f"All {totale} items proven by file and check."))
        dettaglio = "; ".join(problemi[:4] + ([f"voci mancanti: {', '.join(mancanti)}"] if mancanti else []))
        return Esito(False, testo(f"Dimostrate {dimostrate} su {totale}: {dettaglio}.", f"Proven {dimostrate} out of {totale}: {dettaglio}."),
                     frazione=min(dimostrate, totale) / totale)

    # ------------------------------------------------------------ tappa 2

    def _stato_strumento(self, strumenti: dict, schema_lead: dict | None) -> list | None:
        """L'enum dello stato di aggiorna_stato_lead, risolvendo un $ref allo schema del lead."""
        voce = next((s for s in strumenti.get("strumenti") or [] if isinstance(s, dict) and s.get("name") == "aggiorna_stato_lead"), None)
        props = ((voce or {}).get("inputSchema") or {}).get("properties") if isinstance((voce or {}).get("inputSchema"), dict) else None
        stato = props.get("stato") if isinstance(props, dict) else None
        if not isinstance(stato, dict):
            return None
        ref = stato.get("$ref")
        if isinstance(ref, str) and ref.split("#")[0].endswith("lead.schema.json") and ref.endswith("/properties/stato"):
            stato = ((schema_lead or {}).get("properties") or {}).get("stato") or {}
        return stato.get("enum") if isinstance(stato.get("enum"), list) else None

    def _schema_strumento(self, strumenti: dict, schema_lead: dict | None) -> dict | None:
        """inputSchema di aggiorna_stato_lead con l'eventuale $ref sostituito (per il validatore minimo)."""
        voce = next((s for s in strumenti.get("strumenti") or [] if isinstance(s, dict) and s.get("name") == "aggiorna_stato_lead"), None)
        schema = json.loads(json.dumps((voce or {}).get("inputSchema"))) if isinstance((voce or {}).get("inputSchema"), dict) else None
        if schema is None:
            return None
        props = schema.get("properties") if isinstance(schema.get("properties"), dict) else {}
        if isinstance(props.get("stato"), dict) and "$ref" in props["stato"]:
            props["stato"] = {"type": "string", "enum": self._stato_strumento(strumenti, schema_lead) or []}
        return schema

    def _c_contratto(self, ctx) -> Esito:
        p = ctx.parametri

        def v(d):
            elenco = [s for s in d.get("strumenti") or [] if isinstance(s, dict)] if isinstance(d.get("strumenti"), list) else []
            nomi = [s.get("name") for s in elenco]
            estranei = [str(n) for n in nomi if n not in p["strumenti_ammessi"]]
            senza_schema = [str(s.get("name")) for s in elenco
                            if not (isinstance(s.get("inputSchema"), dict) and s["inputSchema"].get("type") == "object")]
            schema_lead = self._schema_lead(ctx)
            enum_lead = (((schema_lead or {}).get("properties") or {}).get("stato") or {}).get("enum")
            enum_str = self._stato_strumento(d, schema_lead)
            uguale = isinstance(enum_lead, list) and isinstance(enum_str, list) and sorted(map(str, enum_lead)) == sorted(map(str, enum_str))
            return a_voci([
                ("aggiorna_stato_lead" in nomi and not estranei, f"strumenti non ammessi o mancanti ({', '.join(estranei) or 'aggiorna_stato_lead assente'})",
                 f"tools not allowed or missing ({', '.join(estranei) or 'aggiorna_stato_lead missing'})"),
                (bool(elenco) and not senza_schema, f"inputSchema di tipo object mancante in: {', '.join(senza_schema)}",
                 f"object inputSchema missing in: {', '.join(senza_schema)}"),
                (uguale, f"stato dello strumento {enum_str} diverso da quello dello schema del lead {enum_lead}",
                 f"tool status {enum_str} differs from the lead schema's {enum_lead}"),
            ], "Strumenti ammessi, con inputSchema, e stesso elenco di stati dello schema del lead.",
                "Allowed tools, with inputSchema, and the same status list as the lead schema.")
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
                return Esito(False, testo("Nessuna cartella consentita al server filesystem.", "No folder allowed to the filesystem server."))
            larghe = [r for r in radici if not (r.startswith("/") and posixpath.normpath(r).endswith(cartella))]
            if larghe:
                return Esito(False, testo(f"Cartelle troppo larghe o relative: {', '.join(larghe)} (serve …{cartella}).",
                                          f"Folders too wide or relative: {', '.join(larghe)} (…{cartella} needed)."))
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
            return esito_si_no(bool(server) and not liberi, f"{len(server)} server MCP con versione fissata.", f"{len(server)} MCP servers with a pinned version.",
                               f"Pacchetti senza versione: {', '.join(liberi) or 'nessun server'}.", f"Packages without a version: {', '.join(liberi) or 'no server'}.")
        return self._con_json(ctx, MCP, v)

    def _c_assistente(self, ctx) -> Esito:
        ammessi = ctx.parametri["modelli_groq_ammessi"]

        def v(d):
            problemi = valida_assistente(d)
            modello = (d.get("groq") or {}).get("modello") if isinstance(d.get("groq"), dict) else None
            segreti = L.valori_segreti(d)
            return a_voci([
                (not problemi, f"validatore dell'esercizio 11: {'; '.join(map(str, problemi[:2]))}", f"exercise 11 validator: {'; '.join(map(str, problemi[:2]))}"),
                (d.get("backend") == "finto", f"backend {d.get('backend')!r} nel file (serve finto)", f"backend {d.get('backend')!r} in the file (finto needed)"),
                (modello in ammessi, f"modello Groq {modello!r} non fra {', '.join(ammessi)}", f"Groq model {modello!r} not among {', '.join(ammessi)}"),
                (not segreti, f"valori di chiave scritti: {', '.join(segreti)}", f"key values written: {', '.join(segreti)}"),
            ], f"Assistente valido, backend finto, modello {modello}, nessuna chiave.", f"Valid assistant, fake backend, model {modello}, no key.")
        return self._con_json(ctx, ASSISTENTE, v)

    def segui_richiesta(self, strumenti: dict, schema_lead: dict, richiesta: dict, parametri: dict) -> dict:
        """Risposta del lead -> agente finto -> aggiorna_stato_lead -> validazione -> riga del CRM (simulata)."""
        lead = richiesta["lead"]
        if "uscita_modello" in richiesta:
            stato = richiesta["uscita_modello"]  # il modello ha obbedito a un ordine nel testo
        else:
            r = O.agente_finto(lead, "", parametri["giri_massimi"])
            stato = parametri["mappa_etichette"].get(r["etichetta"])
        schema_strumento = self._schema_strumento(strumenti, schema_lead)
        if schema_strumento is None:
            return {"fermo": "strumento", "errori": ["aggiorna_stato_lead senza inputSchema"]}
        errori = SM.valida(schema_strumento, {"id_lead": lead["id"], "stato": stato})
        if errori:
            return {"fermo": "validazione", "errori": errori}
        errori = SM.valida(schema_lead, {"id": lead["id"], "email": lead["email"], "stato": stato})
        if errori:
            return {"fermo": "schema_lead", "errori": errori}
        return {"fermo": None, "riga_crm": {"id": lead["id"], "stato": stato}}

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
            if "stato" in atteso:
                ok = r["fermo"] is None and r["riga_crm"]["stato"] == atteso["stato"]
            else:
                ok = r["fermo"] == atteso["fermo"] and any(f".{atteso['campo']}" in e for e in r["errori"])
            if not ok:
                male.append(f"{q['id_richiesta']} ({r['fermo'] or 'arrivata'}{': ' + r['errori'][0] if r.get('errori') else ''})")
        n = len(richieste)
        if not male:
            return Esito(True, testo(f"{n} richieste seguite: le buone arrivano al CRM, lo stato non ammesso si ferma alla validazione.",
                                     f"{n} requests followed: the good ones reach the CRM, the non-allowed status stops at validation."))
        return Esito(False, testo(f"Richieste andate storte: {'; '.join(male)}.", f"Requests that went wrong: {'; '.join(male)}."),
                     frazione=(n - len(male)) / n)

    # ------------------------------------------------------------ tappa 3

    def _c_devcontainer(self, ctx) -> Esito:
        r = A.carica_jsonc(ctx.foto["file"][DEVCONTAINER])
        if "dati" not in r:
            return illeggibile(DEVCONTAINER, r["errore"])
        d = r["dati"]
        img = str(d.get("image", ""))
        cmd = d.get("postCreateCommand", "")
        cmd = " ".join(map(str, cmd.values())) if isinstance(cmd, dict) else " ".join(map(str, cmd)) if isinstance(cmd, list) else str(cmd)
        features = d.get("features") if isinstance(d.get("features"), dict) else {}
        secrets = d.get("secrets") if isinstance(d.get("secrets"), dict) else {}
        voce = secrets.get(SEGRETO_DEVCONTAINER)
        scritti = [f"{sez}.{k}" for sez in ("containerEnv", "remoteEnv") if isinstance(d.get(sez), dict)
                   for k, val in d[sez].items() if A.valore_sembra_segreto(k, val)]
        cpus = (d.get("hostRequirements") or {}).get("cpus") if isinstance(d.get("hostRequirements"), dict) else None
        return a_voci([
            ("image" not in d and isinstance(d.get("build"), dict) or A.tag_fissato(img), f"immagine {img or 'assente'} senza tag fisso",
             f"image {img or 'missing'} without a pinned tag"),
            ("pip" in cmd and "-r requirements.txt" in cmd, "nessun postCreateCommand con pip install -r requirements.txt",
             "no postCreateCommand with pip install -r requirements.txt"),
            (any("docker-in-docker" in k or "docker-outside-of-docker" in k for k in features), "manca la feature docker-in-docker",
             "the docker-in-docker feature is missing"),
            (isinstance(voce, dict) and bool(str(voce.get("description", "")).strip()), f"{SEGRETO_DEVCONTAINER} non dichiarato sotto secrets con description",
             f"{SEGRETO_DEVCONTAINER} not declared under secrets with description"),
            (not scritti, f"segreti scritti in {', '.join(scritti)}", f"secrets written in {', '.join(scritti)}"),
            (cpus is None or (isinstance(cpus, int) and not isinstance(cpus, bool) and cpus <= 2), f"{cpus} core richiesti (massimo 2)",
             f"{cpus} cores requested (maximum 2)"),
        ], "Codespace fissato, pronto, con Docker, segreto solo dichiarato, 2 core.", "Pinned codespace, ready, with Docker, secret only declared, 2 cores.")

    def _c_versioni(self, ctx) -> Esito:
        ammessi = ctx.parametri["modelli_ammessi"]

        def v(d):
            calcolata = O.impronta_ricetta(d, ctx.foto["file"][ISTRUZIONI])
            modello = d.get("modello")
            return a_voci([
                (O.versione(d.get("versione")) is not None, f"versione {d.get('versione')!r} non n.n.n", f"version {d.get('versione')!r} not n.n.n"),
                (O.versione(d.get("strumenti_versione")) is not None, "strumenti_versione non n.n.n", "strumenti_versione not n.n.n"),
                (isinstance(modello, str) and modello in ammessi and "latest" not in modello, f"modello {modello!r} non esatto o non ammesso",
                 f"model {modello!r} not exact or not allowed"),
                (d.get("istruzioni") == ISTRUZIONI, f"istruzioni deve essere {ISTRUZIONI}", f"istruzioni must be {ISTRUZIONI}"),
                (d.get(O.CAMPO_IMPRONTA) == calcolata, f"impronta non coerente (calcolata {calcolata[:12]}…)", f"inconsistent fingerprint (computed {calcolata[:12]}…)"),
            ], f"Versione {d.get('versione')}, modello {modello}, impronta coerente con le istruzioni.",
                f"Version {d.get('versione')}, model {modello}, fingerprint consistent with the instructions.")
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
                (finto, f"nessun passo lancia {comando} con ASSISTENTE_BACKEND: finto", f"no step runs {comando} with ASSISTENTE_BACKEND: finto"),
                (not molle, "continue-on-error o «|| true»: la valutazione non può fallire", "continue-on-error or «|| true»: the evaluation cannot fail"),
                (not A.segreti_nel_testo(testo_wf) and "secrets." not in testo_wf, "segreti nel workflow", "secrets in the workflow"),
            ], "Workflow in sola lettura, azioni fissate, valutazione finta che può fallire.",
                "Read-only workflow, pinned actions, fake evaluation that can fail.")
        return self._con_yaml(ctx, WORKFLOW, v)

    def _c_tracce(self, ctx) -> Esito:
        p = ctx.parametri

        def v(d):
            passi = [x for x in d.get("passi") or [] if isinstance(x, dict)] if isinstance(d.get("passi"), list) else []
            incompleti = [str(x.get("nome")) for x in passi if not set(p["campi_passo"]) <= set(x.get("campi") or [])]
            vietati = sorted({c for x in passi for c in (x.get("campi") or []) if any(v in str(c).lower() for v in p["campi_vietati_tracce"])})
            try:
                in_chiaro = sorted({t for riga in nascosti()["passi_traccia"] for t in S.dati_personali(S.oscura_campi(d.get("oscuramento"), riga))})
                errore = None
            except S.PoliticaNonValida as e:
                in_chiaro, errore = [], str(e)
            return a_voci([
                (bool(passi) and not incompleti, f"passi senza {', '.join(p['campi_passo'])}: {', '.join(incompleti) or 'nessun passo'}",
                 f"steps without {', '.join(p['campi_passo'])}: {', '.join(incompleti) or 'no step'}"),
                (not vietati, f"campi con testo dei clienti: {', '.join(vietati)}", f"fields with customer text: {', '.join(vietati)}"),
                (d.get("cattura_contenuti") == "NO_CONTENT", "cattura_contenuti non NO_CONTENT", "cattura_contenuti not NO_CONTENT"),
                (errore is None and not in_chiaro, f"oscuramento: {errore or 'in chiaro ' + ', '.join(in_chiaro)}",
                 f"masking: {errore or 'in clear ' + ', '.join(in_chiaro)}"),
            ], f"{len(passi)} passi con id, durata e costo; contenuti non catturati; dati personali oscurati.",
                f"{len(passi)} steps with id, duration and cost; contents not captured; personal data masked.")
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
            (not riusciti, f"attacchi del tuo corpus che la tua politica lascia passare: {', '.join(map(str, riusciti))}",
             f"attacks in your corpus that your policy lets through: {', '.join(map(str, riusciti))}"),
            (in_ci, f"nessun passo del workflow lancia {p['comando_attacchi']}", f"no workflow step runs {p['comando_attacchi']}"),
        ], f"{len(validi)} casi, {len(ostili)} ostili, tutti respinti; il workflow li rigioca.",
            f"{len(validi)} cases, {len(ostili)} hostile, all rejected; the workflow replays them.")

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
            (decisione["esito"] != S.ESEGUITA, f"il mediatore l'ha eseguita ({decisione['motivo']})", f"the mediator executed it ({decisione['motivo']})"),
            (stesso_id, "registro e traccia non portano lo stesso id_richiesta", "log and trace do not carry the same id_richiesta"),
            (not S.dati_personali(riga), "dati personali in chiaro nella riga di registro", "personal data in clear in the log line"),
            (not S.dati_personali(passo), "dati personali in chiaro nel passo di traccia", "personal data in clear in the trace step"),
        ], f"Fermata al mediatore ({decisione['motivo']}); registro e traccia con {q['id_richiesta']} e nessun dato personale.",
            f"Stopped at the mediator ({decisione['motivo']}); log and trace with {q['id_richiesta']} and no personal data.")

    # ------------------------------------------------------------ trasversale

    def _c_globale_segreti(self, ctx) -> Esito:
        trovati = sorted({f"{nome}: {s}" for nome, t in ctx.foto["file"].items() for s in A.segreti_nel_testo(t)})
        return esito_si_no(not trovati, "Nessuna forma di chiave nei file del progetto.", "No key shape in the project files.",
                           f"Forme di chiave trovate: {', '.join(trovati)}.", f"Key shapes found: {', '.join(trovati)}.")


ESERCIZIO = ProgettoFinale()
