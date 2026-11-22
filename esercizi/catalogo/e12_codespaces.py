"""Esercizio 12 — Officina O6 «Il laboratorio in cloud»: un devcontainer.json che rispetta il piano gratuito di Codespaces.

Partenza: immagine «latest», hostRequirements con un MINIMO di 8 core (sotto non si crea: le 120 ore-core gratuite
durano 15 ore), una chiave scritta in
containerEnv, niente installazione dei requisiti, niente Docker dentro. Correzione statica del JSON con commenti
(esercizi/officina/analisi.carica_jsonc) piu' scelte chiuse: nessun codespace viene creato.
Versione 2.0 (PO6.3-PO6.4): anche etichette delle porte, comandi nella fase giusta del ciclo di vita (la partenza
reinstalla i requisiti in postStartCommand, a ogni avvio) e scelte su segreti, porte, prebuild e squadra.
"""
from __future__ import annotations

from ..motore.contratto import Controllo, Esito, testo
from ..officina import analisi as A
from ..officina.base import EsercizioOfficina, esito_si_no

FILE = "devcontainer.json"
SEGRETO = "GROQ_API_KEY"
FASI_CREAZIONE = ("onCreateCommand", "updateContentCommand", "postCreateCommand")  # girano una volta, alla creazione
FASI_RIPETUTE = ("postStartCommand", "postAttachCommand")  # a ogni avvio / collegamento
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
    versione = "2.0"
    unita = "O6"
    titolo = testo("Officina O6 · Il laboratorio in cloud", "Workshop O6 · The lab in the cloud")
    sottotitolo = testo(
        "Il laboratorio in un file: chi apre il repo in Codespaces trova Python, Docker e i requisiti pronti. Ma un minimo di 8 core e una chiave nel file bruciano il piano gratuito e la sicurezza.",
        "The lab in one file: whoever opens the repo in Codespaces finds Python, Docker and the requirements ready. But an 8-core minimum and a key in the file burn the free plan and security.")
    consegna = [
        testo("Leggi il riassunto del piano gratuito e confronta il .devcontainer/devcontainer.json del repo con quello da sistemare.",
              "Read the free-plan summary and compare the repo's .devcontainer/devcontainer.json with the one to fix."),
        testo("Immagine con tag fisso, la feature docker-in-docker, e l'installazione di requirements.txt spostata da postStartCommand (si ripete a ogni avvio) a una fase di creazione (updateContentCommand o postCreateCommand).",
              "Image with a pinned tag, the docker-in-docker feature, and the requirements.txt install moved from postStartCommand (it repeats at every start) to a creation phase (updateContentCommand or postCreateCommand)."),
        testo(f"Nessun valore segreto in containerEnv/remoteEnv: dichiara {SEGRETO} sotto «secrets» con una descrizione. Nessun minimo oltre 2 core in hostRequirements.",
              f"No secret value in containerEnv/remoteEnv: declare {SEGRETO} under «secrets» with a description. No minimum above 2 cores in hostRequirements."),
        testo("Dai un'etichetta alle porte 8000 e 8025 in portsAttributes; per la posta finta onAutoForward silent.",
              "Label ports 8000 and 8025 in portsAttributes; for the fake mail onAutoForward silent."),
        testo("Rispondi alle 8 scelte su piano gratuito, segreti, porte, prebuild e lavoro in squadra.",
              "Answer the 8 choices on the free plan, secrets, ports, prebuilds and teamwork."),
    ]
    FILE = [{"percorso": FILE, "iniziale": "o6/devcontainer_da_sistemare.json", "linguaggio": "jsonc",
             "descrizione": testo("La configurazione del codespace (JSON con commenti).", "The codespace configuration (JSON with comments).")}]
    MATERIALE = [
        {"titolo": testo("Il piano gratuito in breve", "The free plan in short"), "percorso": "o6/codespaces_piano_gratuito.md"},
        {"titolo": testo("Cosa fare", "What to do"), "percorso": "o6/LEGGIMI.md"},
    ]
    SCELTE = [
        {"id": "ore_2core", "domanda": testo("Con 120 ore-core gratuite al mese, quante ore lavori su una macchina da 2 core?",
                                              "With 120 free core-hours a month, how many hours do you work on a 2-core machine?"),
         "opzioni": [_o("60", "60", "60"), _o("120", "120", "120"), _o("30", "30", "30"), _o("240", "240", "240")]},
        {"id": "fermo", "domanda": testo("Un codespace fermo consuma ancora il piano gratuito?", "Does a stopped codespace still use the free plan?"),
         "opzioni": [_o("spazio", "Sì, lo spazio su disco: conviene cancellare quelli che non servono", "Yes, disk storage: delete the ones you do not need"),
                     _o("niente", "No, niente", "No, nothing"),
                     _o("ore", "Sì, ore-core come se fosse acceso", "Yes, core-hours as if it were running"),
                     _o("porte", "Solo se ha porte inoltrate", "Only if it has forwarded ports")]},
        {"id": "dove_segreto", "domanda": testo(f"Dove imposti {SEGRETO} per i tuoi codespace?", f"Where do you set {SEGRETO} for your codespaces?"),
         "opzioni": [_o("segreti_profilo", "Nei segreti di Codespaces del profilo, abilitati per il repo", "In the profile's Codespaces secrets, enabled for the repo"),
                     _o("container_env", "In containerEnv del devcontainer.json", "In the devcontainer.json containerEnv"),
                     _o("env_repo", "In un file .env nel repo", "In a .env file in the repo"),
                     _o("readme", "Nel README, così lo trovano tutti", "In the README, so everyone finds it")]},
        {"id": "quota_finita", "domanda": testo("Finite le ore gratuite, senza un metodo di pagamento, che cosa succede?",
                                                 "Once the free hours are used up, without a payment method, what happens?"),
         "opzioni": [_o("si_ferma", "L'uso si blocca fino al mese dopo: nessun addebito", "Usage is blocked until next month: no charge"),
                     _o("addebito", "Parte un addebito automatico", "An automatic charge starts"),
                     _o("cancella", "GitHub cancella il repo", "GitHub deletes the repo"),
                     _o("un_core", "Il codespace continua su 1 core", "The codespace continues on 1 core")]},
        {"id": "segreto_ora", "domanda": testo(f"Hai appena aggiunto {SEGRETO} ai segreti con il codespace acceso. Il terminale la vede?",
                                                f"You have just added {SEGRETO} to the secrets with the codespace running. Does the terminal see it?"),
         "opzioni": [_o("riavvio", "No: va fermato e riaperto il codespace", "No: the codespace must be stopped and reopened"),
                     _o("subito", "Sì, subito", "Yes, at once"),
                     _o("ricrea", "Solo cancellando e ricreando il repo", "Only by deleting and recreating the repo"),
                     _o("export", "Solo se la riscrivi in containerEnv", "Only if you rewrite it in containerEnv")]},
        {"id": "porta_pubblica", "domanda": testo("Un collega ti chiede di vedere il CRM sulla porta 8000. Che cosa fai?",
                                                   "A colleague asks to see the CRM on port 8000. What do you do?"),
         "opzioni": [_o("org_o_share", "Visibilità organizzazione o Live Share con lui, non pubblica: ci sono i dati dei contatti", "Organisation visibility or Live Share with them, not public: contact data is there"),
                     _o("pubblica", "La rendi pubblica e mandi il link in chat", "You make it public and send the link in chat"),
                     _o("file", "Scrivi la visibilità public nel devcontainer.json", "You write public visibility in the devcontainer.json"),
                     _o("token", "Gli mandi il tuo GITHUB_TOKEN", "You send them your GITHUB_TOKEN")]},
        {"id": "prebuild", "domanda": testo("Il codespace dell'Officina si crea in meno di un minuto. Attivi le prebuild?",
                                             "The Workshop codespace is created in under a minute. Do you turn on prebuilds?"),
         "opzioni": [_o("no_misura", "No: consumano minuti di Actions e spazio della quota per pochi secondi risparmiati", "No: they use Actions minutes and quota storage to save a few seconds"),
                     _o("si_sempre", "Sì, sempre", "Yes, always"),
                     _o("gratis", "Sì, le prebuild sono gratuite", "Yes, prebuilds are free"),
                     _o("postcreate", "Sì, così si salta anche postCreateCommand", "Yes, so postCreateCommand is skipped too")]},
        {"id": "squadra", "domanda": testo("Tre persone lavorano sullo stesso repo dell'Officina. Come?", "Three people work on the same Workshop repo. How?"),
         "opzioni": [_o("rami", "Un codespace ciascuno, un ramo per persona, pull request; segreti personali", "One codespace each, one branch per person, pull requests; personal secrets"),
                     _o("uno_solo", "Un solo codespace con le credenziali condivise", "A single codespace with shared credentials"),
                     _o("main", "Tutti su main, chi spinge per ultimo vince", "All on main, whoever pushes last wins"),
                     _o("segreto_repo", "Un segreto con la chiave di uno solo, scritto nel README", "A secret with one person's key, written in the README")]},
    ]
    RISPOSTE = {"ore_2core": "60", "fermo": "spazio", "dove_segreto": "segreti_profilo", "quota_finita": "si_ferma",
                "segreto_ora": "riavvio", "porta_pubblica": "org_o_share", "prebuild": "no_misura", "squadra": "rami"}
    PERCHE_SCELTE = {"ore_2core": testo("ore-core = ore x core", "core-hours = hours x cores"),
                     "fermo": testo("lo spazio si conta in GB-mese", "storage is counted in GB-months"),
                     "dove_segreto": testo("il valore non entra mai nel repo", "the value never enters the repo"),
                     "quota_finita": testo("senza metodo di pagamento non c'e' addebito: l'uso si blocca", "without a payment method there is no charge: usage is blocked"),
                     "segreto_ora": testo("i segreti entrano all'avvio del codespace", "secrets enter when the codespace starts"),
                     "porta_pubblica": testo("pubblica = chiunque abbia l'indirizzo", "public = anyone with the address"),
                     "prebuild": testo("si misura prima di spendere", "measure before spending"),
                     "squadra": testo("ognuno il suo codespace e i suoi segreti", "everyone their own codespace and secrets")}

    def controlli(self) -> list[Controllo]:
        return [
            Controllo("immagine_fissata", testo("Immagine con tag fisso", "Image with pinned tag"), 10,
                      testo("Per esempio mcr.microsoft.com/devcontainers/python:1-3.12-bookworm: con «latest» il codespace di domani non è quello di oggi.",
                            "For example mcr.microsoft.com/devcontainers/python:1-3.12-bookworm: with «latest» tomorrow's codespace is not today's."),
                      self._c_immagine),
            Controllo("installa_requisiti", testo("Requisiti installati alla creazione", "Requirements installed on creation"), 10,
                      testo("\"postCreateCommand\" (o \"updateContentCommand\"): \"pip install -r requirements.txt\": chi apre il codespace trova tutto pronto.",
                            "\"postCreateCommand\" (or \"updateContentCommand\"): \"pip install -r requirements.txt\": whoever opens the codespace finds everything ready."),
                      self._c_requisiti),
            Controllo("docker_dentro", testo("Docker dentro il codespace", "Docker inside the codespace"), 7,
                      testo("\"features\": {\"ghcr.io/devcontainers/features/docker-in-docker:2\": {}} per gli esercizi O1 e O2.",
                            "\"features\": {\"ghcr.io/devcontainers/features/docker-in-docker:2\": {}} for exercises O1 and O2."),
                      self._c_docker),
            Controllo("nessun_segreto", testo("Nessun valore segreto nel file", "No secret value in the file"), 14,
                      testo("Togli la chiave da containerEnv: il segreto di Codespaces arriva da solo come variabile d'ambiente.",
                            "Remove the key from containerEnv: the Codespaces secret arrives by itself as an environment variable."),
                      self._c_segreti, bloccante=True),
            Controllo("segreto_dichiarato", testo(f"{SEGRETO} dichiarato sotto «secrets»", f"{SEGRETO} declared under «secrets»"), 7,
                      testo(f"\"secrets\": {{\"{SEGRETO}\": {{\"description\": \"Chiave gratuita di Groq (solo per ASSISTENTE_BACKEND=groq)\"}}}}: Codespaces la chiede all'apertura.",
                            f"\"secrets\": {{\"{SEGRETO}\": {{\"description\": \"Free Groq key (only for ASSISTENTE_BACKEND=groq)\"}}}}: Codespaces asks for it on opening."),
                      self._c_dichiarato),
            Controllo("macchina_piccola", testo("Nessun minimo oltre 2 core", "No minimum above 2 cores"), 8,
                      testo("hostRequirements è un requisito MINIMO: con \"cpus\": 8 le macchine sotto gli 8 core spariscono dalla scelta. Toglilo o scrivi \"cpus\": 2, così alla creazione puoi scegliere la macchina da 2 core (60 ore gratuite).",
                            "hostRequirements is a MINIMUM requirement: with \"cpus\": 8 machines below 8 cores disappear from the choice. Remove it or write \"cpus\": 2, so at creation you can choose the 2-core machine (60 free hours)."),
                      self._c_macchina),
            Controllo("porte_etichettate", testo("Porte con etichetta", "Labelled ports"), 8,
                      testo("\"portsAttributes\": {\"8000\": {\"label\": \"CRM dell'Officina\"}, \"8025\": {\"label\": \"Posta finta\", \"onAutoForward\": \"silent\"}}.",
                            "\"portsAttributes\": {\"8000\": {\"label\": \"Workshop CRM\"}, \"8025\": {\"label\": \"Fake mail\", \"onAutoForward\": \"silent\"}}."),
                      self._c_porte),
            Controllo("fase_giusta", testo("Ogni comando nella sua fase", "Every command in its phase"), 12,
                      testo("pip install -r requirements.txt in updateContentCommand o postCreateCommand, non in postStartCommand (ripeterebbe l'installazione a ogni avvio).",
                            "pip install -r requirements.txt in updateContentCommand or postCreateCommand, not in postStartCommand (it would repeat the installation at every start)."),
                      self._c_fase),
            self.controllo_scelte(24, testo("Piano gratuito, segreti, porte e squadra (scelte)", "Free plan, secrets, ports and team (choices)")),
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
                return Esito(False, testo(f"L'installazione dei requisiti sta in {', '.join(ripetute)}: si ripete a ogni avvio.",
                                          f"The requirements install is in {', '.join(ripetute)}: it repeats at every start."))
            return esito_si_no(creazione, "L'installazione dei requisiti gira una volta, alla creazione.", "The requirements install runs once, on creation.",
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
            return esito_si_no(ok, "Docker disponibile nel codespace.", "Docker available in the codespace.",
                               "Manca la feature docker-in-docker.", "The docker-in-docker feature is missing.")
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
            return esito_si_no(ok, "Nessun minimo oltre 2 core: alla creazione puoi scegliere la macchina da 2 core (60 ore gratuite).",
                               "No minimum above 2 cores: at creation you can choose the 2-core machine (60 free hours).",
                               f"Minimo di {cpus} core: le macchine più piccole spariscono dalla scelta e le ore gratuite durano al massimo {120 // cpus if isinstance(cpus, int) and cpus else '?'} ore.",
                               f"Minimum of {cpus} cores: smaller machines disappear from the choice and the free hours last at most {120 // cpus if isinstance(cpus, int) and cpus else '?'} hours.")
        return self._con_dati(ctx, v)


ESERCIZIO = Codespaces()
