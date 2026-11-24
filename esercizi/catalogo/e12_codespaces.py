"""Esercizio 12 — Officina O6 «Il laboratorio in cloud»: un devcontainer.json che rispetta la quota gratuita di Codespaces.

Approfondimento facoltativo (il modulo si supera con le schede e l'esercizio guidato di PO6.N8). Partenza: immagine
«latest», hostRequirements con un MINIMO di 8 core (sotto non si crea: ogni ora costa 8 ore-core), una chiave scritta in
containerEnv, niente installazione delle dipendenze, niente Docker dentro. Correzione statica del JSON con commenti
(esercizi/officina/analisi.carica_jsonc) piu' scelte chiuse: nessun Codespace viene creato.
Versione 2.0 (PO6.3-PO6.4): anche etichette delle porte, comandi nella fase giusta (la partenza reinstalla i requisiti in
postStartCommand, a ogni accensione) e scelte su segreti, porte, prebuild e squadra.
Versione 2.1 (O6-APPROFONDIMENTI, 24/11/2026): testi allineati alle lezioni riscritte; nessun numero del piano gratuito
(la scelta «ore_2core» chiede il rapporto fra le macchine, non piu' le ore di un piano), nessun nome di prodotto di terzi.
"""
from __future__ import annotations

from ..motore.contratto import Controllo, Esito, testo
from ..officina import analisi as A
from ..officina.base import EsercizioOfficina, esito_si_no

FILE = "devcontainer.json"
SEGRETO = "GROQ_API_KEY"
FASI_CREAZIONE = ("onCreateCommand", "updateContentCommand", "postCreateCommand")  # si eseguono una volta, alla creazione
FASI_RIPETUTE = ("postStartCommand", "postAttachCommand")  # a ogni accensione / collegamento
PORTE = {"8000": None, "8025": "silent"}  # porta -> onAutoForward richiesto (None = basta l'etichetta)


def testo_comando(cmd) -> str:
    """Un comando del ciclo di vita in una riga: stringa, elenco di argomenti o oggetto di comandi paralleli."""
    if isinstance(cmd, dict):
        return " ; ".join(testo_comando(x) for x in cmd.values())
    if isinstance(cmd, list):
        return " ".join(str(x) for x in cmd)
    return "" if cmd is None else str(cmd)


def installa_requisiti(cmd) -> bool:
    t = testo_comando(cmd)
    return "pip" in t and "-r requirements.txt" in t


def _o(id_: str, it: str, en: str) -> dict:
    return {"id": id_, "testo": testo(it, en)}


class Codespaces(EsercizioOfficina):
    numero = 12
    id = "officina_codespaces"
    versione = "2.1"
    unita = "O6"
    titolo = testo("Officina O6 · Il laboratorio in cloud", "Workshop O6 · The lab in the cloud")
    sottotitolo = testo(
        "Approfondimento facoltativo. Il file che prepara il Codespace: chi lo crea trova Python, Docker e le dipendenze pronti. Ma un minimo di 8 core e una chiave nel file sprecano la quota gratuita e la chiave.",
        "Optional deep dive. The file that sets up the Codespace: whoever creates it finds Python, Docker and the dependencies ready. But an 8-core minimum and a key in the file waste the free quota and the key.")
    consegna = [
        testo("Leggi il riassunto della quota gratuita e confronta il file vero del repo, .devcontainer/devcontainer.json, con la copia da sistemare.",
              "Read the free-quota summary and compare the repo's real file, .devcontainer/devcontainer.json, with the copy to fix."),
        testo("Immagine con tag fisso, l'aggiunta docker-in-docker, e l'installazione di requirements.txt spostata da postStartCommand (si ripete a ogni accensione) a una fase di creazione (updateContentCommand o postCreateCommand).",
              "Image with a pinned tag, the docker-in-docker add-on, and the requirements.txt install moved from postStartCommand (it repeats at every switch-on) to a creation phase (updateContentCommand or postCreateCommand)."),
        testo(f"Nessun valore segreto in containerEnv/remoteEnv: dichiara {SEGRETO} sotto «secrets» con una descrizione. Nessun minimo oltre 2 core in hostRequirements.",
              f"No secret value in containerEnv/remoteEnv: declare {SEGRETO} under «secrets» with a description. No minimum above 2 cores in hostRequirements."),
        testo("Dai un'etichetta alle porte 8000 e 8025 in portsAttributes; per la posta finta onAutoForward silent.",
              "Label ports 8000 and 8025 in portsAttributes; for the fake mail onAutoForward silent."),
        testo("Rispondi alle 8 scelte su quota gratuita, segreti, porte, prebuild e lavoro in squadra.",
              "Answer the 8 choices on the free quota, secrets, ports, prebuilds and teamwork."),
    ]
    FILE = [{"percorso": FILE, "iniziale": "o6/devcontainer_da_sistemare.json", "linguaggio": "jsonc",
             "descrizione": testo("La configurazione del Codespace (JSON con commenti).", "The Codespace configuration (JSON with comments).")}]
    MATERIALE = [
        {"titolo": testo("La quota gratuita in breve", "The free quota in short"), "percorso": "o6/codespaces_piano_gratuito.md"},
        {"titolo": testo("Cosa fare", "What to do"), "percorso": "o6/LEGGIMI.md"},
    ]
    SCELTE = [
        {"id": "ore_2core", "domanda": testo("Con la stessa quota gratuita, quante ore di lavoro hai su una macchina da 2 core rispetto a una da 8?",
                                              "With the same free quota, how many working hours do you get on a 2-core machine compared with an 8-core one?"),
         "opzioni": [_o("quadruplo", "Il quadruplo", "Four times as many"), _o("stesse", "Le stesse", "The same"),
                     _o("quarto", "Un quarto", "A quarter"), _o("meta", "La metà", "Half")]},
        {"id": "fermo", "domanda": testo("Un Codespace fermo consuma ancora la quota gratuita?", "Does a stopped Codespace still use the free quota?"),
         "opzioni": [_o("spazio", "Sì, lo spazio dei suoi file: conviene cancellare quelli che non servono", "Yes, its files' space: delete the ones you do not need"),
                     _o("niente", "No, niente", "No, nothing"),
                     _o("ore", "Sì, ore-core come se fosse acceso", "Yes, core-hours as if it were running"),
                     _o("porte", "Solo se ha porte inoltrate", "Only if it has forwarded ports")]},
        {"id": "dove_segreto", "domanda": testo(f"Dove imposti {SEGRETO} per i tuoi Codespace?", f"Where do you set {SEGRETO} for your Codespaces?"),
         "opzioni": [_o("segreti_profilo", "In un segreto del Codespace, nelle impostazioni del tuo account", "In a Codespace secret, in your account settings"),
                     _o("container_env", "In containerEnv del devcontainer.json", "In the devcontainer.json containerEnv"),
                     _o("env_repo", "In un file .env nel repo", "In a .env file in the repo"),
                     _o("readme", "Nel README, così lo trovano tutti", "In the README, so everyone finds it")]},
        {"id": "quota_finita", "domanda": testo("Finita la quota gratuita, senza un modo di pagare registrato su GitHub, che cosa succede?",
                                                 "Once the free quota is used up, with no payment method registered on GitHub, what happens?"),
         "opzioni": [_o("si_ferma", "L'uso si blocca: fino al mese dopo non crei né riapri Codespace", "Usage is blocked: until next month you neither create nor reopen Codespaces"),
                     _o("addebito", "Parte un addebito automatico", "An automatic charge starts"),
                     _o("cancella", "GitHub cancella il repo", "GitHub deletes the repo"),
                     _o("un_core", "Il Codespace continua su 1 core", "The Codespace continues on 1 core")]},
        {"id": "segreto_ora", "domanda": testo(f"Hai appena aggiunto {SEGRETO} ai segreti con il Codespace acceso. Il terminale la vede?",
                                                f"You have just added {SEGRETO} to the secrets with the Codespace on. Does the terminal see it?"),
         "opzioni": [_o("riavvio", "No: va fermato e riaperto il Codespace", "No: the Codespace must be stopped and reopened"),
                     _o("subito", "Sì, subito", "Yes, at once"),
                     _o("ricrea", "Solo cancellando e ricreando il repo", "Only by deleting and recreating the repo"),
                     _o("export", "Solo se la riscrivi in containerEnv", "Only if you rewrite it in containerEnv")]},
        {"id": "porta_pubblica", "domanda": testo("Un collega ti chiede di vedere il CRM sulla porta 8000. Che cosa fai?",
                                                   "A colleague asks to see the CRM on port 8000. What do you do?"),
         "opzioni": [_o("org_o_share", "Visibilità organizzazione o una sessione condivisa con lui, non pubblica: ci sono i dati dei contatti", "Organisation visibility or a shared session with them, not public: contact data is there"),
                     _o("pubblica", "La rendi pubblica e mandi il link in chat", "You make it public and send the link in chat"),
                     _o("file", "Scrivi la visibilità public nel devcontainer.json", "You write public visibility in the devcontainer.json"),
                     _o("token", "Gli mandi il tuo GITHUB_TOKEN", "You send them your GITHUB_TOKEN")]},
        {"id": "prebuild", "domanda": testo("Il Codespace dell'Officina si crea in meno di un minuto. Accendi le prebuild?",
                                             "The Workshop Codespace is created in under a minute. Do you turn on prebuilds?"),
         "opzioni": [_o("no_misura", "No: consumano minuti di calcolo e spazio per pochi secondi risparmiati", "No: they use computing minutes and space to save a few seconds"),
                     _o("si_sempre", "Sì, sempre", "Yes, always"),
                     _o("gratis", "Sì, le prebuild sono gratuite", "Yes, prebuilds are free"),
                     _o("postcreate", "Sì, così si salta anche postCreateCommand", "Yes, so postCreateCommand is skipped too")]},
        {"id": "squadra", "domanda": testo("Tre persone lavorano sullo stesso repo dell'Officina. Come?", "Three people work on the same Workshop repo. How?"),
         "opzioni": [_o("rami", "Un Codespace ciascuno, un ramo per persona, pull request; segreti di ognuno", "One Codespace each, one branch per person, pull requests; everyone's own secrets"),
                     _o("uno_solo", "Un solo Codespace con le chiavi in comune", "A single Codespace with shared keys"),
                     _o("main", "Tutti su main, chi spinge per ultimo vince", "All on main, whoever pushes last wins"),
                     _o("segreto_repo", "Un segreto con la chiave di uno solo, scritto nel README", "A secret with one person's key, written in the README")]},
    ]
    RISPOSTE = {"ore_2core": "quadruplo", "fermo": "spazio", "dove_segreto": "segreti_profilo", "quota_finita": "si_ferma",
                "segreto_ora": "riavvio", "porta_pubblica": "org_o_share", "prebuild": "no_misura", "squadra": "rami"}
    PERCHE_SCELTE = {"ore_2core": testo("ore-core = ore x core", "core-hours = hours x cores"),
                     "fermo": testo("lo spazio si conta in GB-mese, anche a Codespace fermo", "space is counted in GB-months, even with the Codespace stopped"),
                     "dove_segreto": testo("il valore non entra mai nel repo", "the value never enters the repo"),
                     "quota_finita": testo("senza un modo di pagare, a quota finita l'uso si blocca fino al mese dopo", "without a payment method, once the quota ends usage is blocked until next month"),
                     "segreto_ora": testo("i segreti arrivano quando il Codespace si accende", "secrets arrive when the Codespace switches on"),
                     "porta_pubblica": testo("pubblica = chiunque abbia l'indirizzo", "public = anyone with the address"),
                     "prebuild": testo("si misura prima di spendere", "measure before spending"),
                     "squadra": testo("ognuno il suo Codespace e i suoi segreti", "everyone their own Codespace and secrets")}

    def controlli(self) -> list[Controllo]:
        return [
            Controllo("immagine_fissata", testo("Immagine con tag fisso", "Image with pinned tag"), 10,
                      testo("Per esempio mcr.microsoft.com/devcontainers/python:1-3.12-bookworm (Python 3.12): con «latest» il Codespace di domani non è quello di oggi.",
                            "For example mcr.microsoft.com/devcontainers/python:1-3.12-bookworm (Python 3.12): with «latest» tomorrow's Codespace is not today's."),
                      self._c_immagine),
            Controllo("installa_requisiti", testo("Requisiti installati alla creazione", "Requirements installed on creation"), 10,
                      testo("\"postCreateCommand\" (o \"updateContentCommand\"): \"pip install -r requirements.txt\": chi crea il Codespace trova tutto pronto.",
                            "\"postCreateCommand\" (or \"updateContentCommand\"): \"pip install -r requirements.txt\": whoever creates the Codespace finds everything ready."),
                      self._c_requisiti),
            Controllo("docker_dentro", testo("Docker dentro il Codespace", "Docker inside the Codespace"), 7,
                      testo("\"features\": {\"ghcr.io/devcontainers/features/docker-in-docker:2\": {}} per gli esercizi O1 e O2.",
                            "\"features\": {\"ghcr.io/devcontainers/features/docker-in-docker:2\": {}} for exercises O1 and O2."),
                      self._c_docker),
            Controllo("nessun_segreto", testo("Nessun valore segreto nel file", "No secret value in the file"), 14,
                      testo("Togli la chiave da containerEnv: il segreto del Codespace arriva da solo come variabile d'ambiente.",
                            "Remove the key from containerEnv: the Codespace secret arrives by itself as an environment variable."),
                      self._c_segreti, bloccante=True),
            Controllo("segreto_dichiarato", testo(f"{SEGRETO} dichiarato sotto «secrets»", f"{SEGRETO} declared under «secrets»"), 7,
                      testo(f"\"secrets\": {{\"{SEGRETO}\": {{\"description\": \"Chiave gratuita di Groq (solo per ASSISTENTE_BACKEND=groq)\"}}}}: alla creazione GitHub propone di impostarla.",
                            f"\"secrets\": {{\"{SEGRETO}\": {{\"description\": \"Free Groq key (only for ASSISTENTE_BACKEND=groq)\"}}}}: on creation GitHub offers to set it."),
                      self._c_dichiarato),
            Controllo("macchina_piccola", testo("Nessun minimo oltre 2 core", "No minimum above 2 cores"), 8,
                      testo("hostRequirements è un requisito MINIMO: con \"cpus\": 8 le macchine sotto gli 8 core spariscono dalla scelta. Toglilo o scrivi \"cpus\": 2, così alla creazione puoi scegliere la macchina da 2 core, quella che fa durare di più la quota.",
                            "hostRequirements is a MINIMUM requirement: with \"cpus\": 8 machines below 8 cores disappear from the choice. Remove it or write \"cpus\": 2, so at creation you can choose the 2-core machine, the one that makes the quota last longest."),
                      self._c_macchina),
            Controllo("porte_etichettate", testo("Porte con etichetta", "Labelled ports"), 8,
                      testo("\"portsAttributes\": {\"8000\": {\"label\": \"CRM dell'Officina\"}, \"8025\": {\"label\": \"Posta finta\", \"onAutoForward\": \"silent\"}}.",
                            "\"portsAttributes\": {\"8000\": {\"label\": \"Workshop CRM\"}, \"8025\": {\"label\": \"Fake mail\", \"onAutoForward\": \"silent\"}}."),
                      self._c_porte),
            Controllo("fase_giusta", testo("Ogni comando nella sua fase", "Every command in its phase"), 12,
                      testo("pip install -r requirements.txt in updateContentCommand o postCreateCommand, non in postStartCommand (ripeterebbe l'installazione a ogni accensione).",
                            "pip install -r requirements.txt in updateContentCommand or postCreateCommand, not in postStartCommand (it would repeat the installation at every switch-on)."),
                      self._c_fase),
            self.controllo_scelte(24, testo("Quota gratuita, segreti, porte e squadra (scelte)", "Free quota, secrets, ports and team (choices)")),
        ]

    def _dati(self, ctx) -> dict | None:
        r = A.carica_jsonc(ctx.foto["file"][FILE])
        return r.get("dati")

    def _con_dati(self, ctx, verifica) -> Esito:
        d = self._dati(ctx)
        if d is None:
            err = A.carica_jsonc(ctx.foto["file"][FILE])["errore"]
            return Esito(False, testo(f"devcontainer.json illeggibile: {err}.", f"Unreadable devcontainer.json: {err}."))
        return verifica(d)

    def _c_immagine(self, ctx) -> Esito:
        def v(d):
            if "image" not in d and isinstance(d.get("build"), dict):
                return Esito(True, testo("Immagine costruita da un Dockerfile del repo.", "Image built from a repo Dockerfile."))
            img = str(d.get("image", ""))
            return esito_si_no(A.tag_fissato(img), f"Immagine fissata: {img}.", f"Pinned image: {img}.",
                               f"Immagine senza tag fisso: {img or 'nessuna'}.", f"Image without a pinned tag: {img or 'none'}.")
        return self._con_dati(ctx, v)

    def _c_requisiti(self, ctx) -> Esito:
        def v(d):
            fasi = [f for f in FASI_CREAZIONE if installa_requisiti(d.get(f))]
            return esito_si_no(bool(fasi), f"I requisiti si installano alla creazione ({fasi[0] if fasi else ''}).",
                               f"Requirements are installed on creation ({fasi[0] if fasi else ''}).",
                               "Nessuna fase di creazione installa requirements.txt.", "No creation phase installs requirements.txt.")
        return self._con_dati(ctx, v)

    def _c_fase(self, ctx) -> Esito:
        def v(d):
            ripetute = [f for f in FASI_RIPETUTE if installa_requisiti(d.get(f))]
            creazione = any(installa_requisiti(d.get(f)) for f in FASI_CREAZIONE)
            if ripetute:
                return Esito(False, testo(f"L'installazione dei requisiti sta in {', '.join(ripetute)}: si ripete a ogni accensione.",
                                          f"The requirements install is in {', '.join(ripetute)}: it repeats at every switch-on."))
            return esito_si_no(creazione, "L'installazione dei requisiti si esegue una volta, alla creazione.", "The requirements install runs once, on creation.",
                               "Nessuna fase installa i requisiti.", "No phase installs the requirements.")
        return self._con_dati(ctx, v)

    def _c_porte(self, ctx) -> Esito:
        def v(d):
            attr = d.get("portsAttributes") if isinstance(d.get("portsAttributes"), dict) else {}
            male_it, male_en = [], []
            for porta, auto in PORTE.items():
                a = attr.get(porta) if isinstance(attr.get(porta), dict) else {}
                if not str(a.get("label", "")).strip():
                    male_it.append(f"{porta} senza etichetta")
                    male_en.append(f"{porta} without a label")
                if auto and a.get("onAutoForward") != auto:
                    male_it.append(f"{porta} senza onAutoForward {auto}")
                    male_en.append(f"{porta} without onAutoForward {auto}")
            prove = len(PORTE) + sum(1 for x in PORTE.values() if x)
            return esito_si_no(not male_it, "Porte etichettate; la posta finta si inoltra in silenzio.", "Labelled ports; the fake mail is forwarded silently.",
                               "Da sistemare: " + ", ".join(male_it) + ".", "To fix: " + ", ".join(male_en) + ".",
                               None if not male_it else (prove - len(male_it)) / prove)
        return self._con_dati(ctx, v)

    def _c_docker(self, ctx) -> Esito:
        def v(d):
            f = d.get("features") if isinstance(d.get("features"), dict) else {}
            ok = any("docker-in-docker" in k or "docker-outside-of-docker" in k for k in f)
            return esito_si_no(ok, "Docker disponibile nel Codespace.", "Docker available in the Codespace.",
                               "Manca l'aggiunta docker-in-docker sotto features.", "The docker-in-docker add-on under features is missing.")
        return self._con_dati(ctx, v)

    def _c_segreti(self, ctx) -> Esito:
        schemi = A.segreti_nel_testo(ctx.foto["file"][FILE])
        d = self._dati(ctx) or {}
        nomi = [f"{sez}.{k}" for sez in ("containerEnv", "remoteEnv") if isinstance(d.get(sez), dict)
                for k, val in d[sez].items() if A.valore_sembra_segreto(k, val)]
        if not schemi and not nomi:
            return Esito(True, testo("Nessun valore segreto nel file.", "No secret value in the file."))
        elenco = ", ".join(nomi + [f"forma di chiave {s}" for s in schemi])
        return Esito(False, testo(f"Valori segreti scritti: {elenco}.", f"Secret values written: {elenco}."))

    def _c_dichiarato(self, ctx) -> Esito:
        def v(d):
            s = d.get("secrets") if isinstance(d.get("secrets"), dict) else {}
            voce = s.get(SEGRETO)
            ok = isinstance(voce, dict) and bool(str(voce.get("description", "")).strip())
            return esito_si_no(ok, f"{SEGRETO} dichiarato con descrizione.", f"{SEGRETO} declared with a description.",
                               f"{SEGRETO} non dichiarato sotto «secrets» (con «description»).", f"{SEGRETO} not declared under «secrets» (with «description»).")
        return self._con_dati(ctx, v)

    def _c_macchina(self, ctx) -> Esito:
        def v(d):
            h = d.get("hostRequirements") if isinstance(d.get("hostRequirements"), dict) else {}
            cpus = h.get("cpus")
            ok = cpus is None or (isinstance(cpus, int) and cpus <= 2)
            return esito_si_no(ok, "Nessun minimo oltre 2 core: alla creazione puoi scegliere la macchina da 2 core, quella che fa durare di più la quota.",
                               "No minimum above 2 cores: at creation you can choose the 2-core machine, the one that makes the quota last longest.",
                               f"Minimo di {cpus} core: le macchine più piccole spariscono dalla scelta, e ogni ora costa almeno {cpus} ore-core.",
                               f"Minimum of {cpus} cores: smaller machines disappear from the choice, and every hour costs at least {cpus} core-hours.")
        return self._con_dati(ctx, v)


ESERCIZIO = Codespaces()
