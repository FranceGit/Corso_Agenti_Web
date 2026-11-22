"""Esercizio 7 — Officina O1 «Docker da vicino»: sistemare Dockerfile e docker-compose.yml del CRM minimo.

Partenza (esercizi/officina/materiale/o1): immagine «latest», codice copiato prima delle dipendenze, una chiave
scritta nell'immagine, utente root; compose senza volume per i dati, porta aperta a tutta la rete, nessun
controllo di salute. Il correttore legge i file come TESTO (analisi statica, esercizi/officina/analisi.py):
nessun container viene avviato, quindi il voto e' identico in sandbox, sul PC e in Codespaces.
Versione 2.0 (PO1.3-PO1.4): anche il contesto di build (.dockerignore con .env, .git e dati/), la chiave che arriva
da fuori nel compose (${GROQ_API_KEY:?...} o secrets:) e due scelte su rete fra servizi e log.
"""
from __future__ import annotations

import fnmatch
import re

from ..motore.contratto import Controllo, Esito, testo
from ..officina import analisi as A
from ..officina.base import EsercizioOfficina, esito_si_no

CARTELLA_DATI = "/app/dati"
DOCKERIGNORE = ".dockerignore"
DA_ESCLUDERE = (".env", ".git", "dati")  # cio' che non deve arrivare al builder (PO1.3)
VARIABILE_CHIAVE = "GROQ_API_KEY"
# ${VAR:?messaggio} o ${VAR?messaggio}: se manca, compose si ferma e lo dice (mai un valore di ripiego)
OBBLIGATORIA = re.compile(r"^\$\{" + VARIABILE_CHIAVE + r":?\?[^}]*\}$")


def copre(righe: list[str], nome: str) -> bool:
    """Le regole di .dockerignore (in ordine, l'ultima che combacia vince; «!» re-include) escludono «nome»?"""
    escluso = False
    for grezza in righe:
        r = grezza.strip()
        if not r or r.startswith("#"):
            continue
        negata = r.startswith("!")
        schema = r[1:].strip() if negata else r
        schema = schema.lstrip("/")
        while schema.startswith("**/"):
            schema = schema[3:]
        schema = schema.rstrip("/")
        if schema.endswith("/**") or schema.endswith("/*"):
            schema = schema.rsplit("/", 1)[0]  # «dati/*» esclude il contenuto: per il builder e' come la cartella
        if schema and fnmatch.fnmatchcase(nome, schema):
            escluso = not negata
    return escluso


class DockerVicino(EsercizioOfficina):
    numero = 7
    id = "officina_docker_vicino"
    versione = "2.0"
    unita = "O1"
    titolo = testo("Officina O1 · Docker da vicino", "Workshop O1 · Docker up close")
    sottotitolo = testo(
        "Il CRM minimo parte, ma la ricostruzione è lenta, una chiave finisce nell'immagine e i lead spariscono a ogni riavvio. Sistema i due file.",
        "The minimal CRM starts, but rebuilding is slow, a key ends up in the image and the leads vanish at every restart. Fix the two files.")
    consegna = [
        testo("Leggi app.py: dove salva i lead?", "Read app.py: where does it save the leads?"),
        testo("Dockerfile: immagine di base con un tag fisso, dipendenze installate prima di copiare il codice, nessuna chiave scritta, utente non root.",
              "Dockerfile: base image with a pinned tag, dependencies installed before copying the code, no key written in it, non-root user."),
        testo("docker-compose.yml: un volume per /app/dati, porta pubblicata solo su 127.0.0.1, un controllo di salute su /salute.",
              "docker-compose.yml: a volume for /app/dati, port published only on 127.0.0.1, a health check on /salute."),
        testo(".dockerignore: escludi dal contesto almeno .env, .git e la cartella dati/.",
              ".dockerignore: exclude at least .env, .git and the dati/ folder from the context."),
        testo("docker-compose.yml: GROQ_API_KEY arriva da fuori con ${GROQ_API_KEY:?…} oppure come secrets:, mai scritta nel file.",
              "docker-compose.yml: GROQ_API_KEY comes from outside with ${GROQ_API_KEY:?…} or as secrets:, never written in the file."),
        testo("Rispondi alle quattro domande, poi premi «Verifica». Se lavori in Codespaces: python strumenti/pacchetto.py o1 e importa il pacchetto.",
              "Answer the four questions, then press «Check». If you work in Codespaces: python strumenti/pacchetto.py o1 and import the package."),
    ]
    FILE = [
        {"percorso": "Dockerfile", "iniziale": "o1/Dockerfile", "linguaggio": "dockerfile",
         "descrizione": testo("La ricetta dell'immagine del CRM minimo.", "The recipe for the minimal CRM image.")},
        {"percorso": "docker-compose.yml", "iniziale": "o1/docker-compose.yml", "linguaggio": "yaml",
         "descrizione": testo("Come si accende il servizio: porte, volumi, salute, chiave.", "How the service starts: ports, volumes, health, key.")},
        {"percorso": DOCKERIGNORE, "iniziale": "o1/dockerignore.iniziale", "linguaggio": "text",
         "descrizione": testo("Che cosa non deve arrivare al builder.", "What must not reach the builder.")},
    ]
    MATERIALE = [
        {"titolo": testo("app.py (corretto, non va cambiato)", "app.py (correct, do not change it)"), "percorso": "o1/app.py"},
        {"titolo": testo("requirements.txt (corretto)", "requirements.txt (correct)"), "percorso": "o1/requirements.txt"},
        {"titolo": testo("Comandi per provarlo", "Commands to try it"), "percorso": "o1/LEGGIMI.md"},
        {"titolo": testo("env.esempio (il modello del .env: il .env vero non entra nel repo)", "env.esempio (the .env template: the real .env never enters the repo)"),
         "percorso": "o1/env.esempio"},
    ]
    SCELTE = [
        {"id": "dati_senza_volume", "domanda": testo(
            "Senza volume: aggiungi 3 lead, poi «docker compose down» e «docker compose up -d». Quanti lead restituisce GET /lead?",
            "Without a volume: add 3 leads, then «docker compose down» and «docker compose up -d». How many leads does GET /lead return?"),
         "opzioni": [{"id": "zero", "testo": testo("0: il filesystem del container è stato cancellato con lui", "0: the container's filesystem was deleted with it")},
                     {"id": "tre", "testo": testo("3: Docker salva sempre i file del container", "3: Docker always saves the container's files")},
                     {"id": "dipende_immagine", "testo": testo("Dipende dal tag dell'immagine di base", "It depends on the base image tag")}]},
        {"id": "cambio_codice", "domanda": testo(
            "Con il Dockerfile sistemato cambi solo app.py e ricostruisci. Quali passi si rifanno?",
            "With the fixed Dockerfile you change only app.py and rebuild. Which steps are redone?"),
         "opzioni": [{"id": "dalla_copia_codice", "testo": testo("Solo dalla copia del codice in poi: l'installazione delle dipendenze resta in cache", "Only from the code copy onwards: the dependency install stays cached")},
                     {"id": "tutti", "testo": testo("Tutti, dall'immagine di base", "All of them, from the base image")},
                     {"id": "nessuno", "testo": testo("Nessuno: serve «--no-cache» per vedere il cambiamento", "None: you need «--no-cache» to see the change")}]},
        {"id": "rete_db", "domanda": testo(
            "Il CRM gira nel compose con un servizio «db» (Postgres, porta del container 5432, pubblicata come 127.0.0.1:5433:5432). Quale indirizzo usa il CRM per il database?",
            "The CRM runs in compose with a «db» service (Postgres, container port 5432, published as 127.0.0.1:5433:5432). Which address does the CRM use for the database?"),
         "opzioni": [{"id": "db_5432", "testo": testo("db:5432, nome del servizio e porta del container", "db:5432, service name and container port")},
                     {"id": "localhost_5433", "testo": testo("localhost:5433, la porta pubblicata", "localhost:5433, the published port")},
                     {"id": "db_5433", "testo": testo("db:5433, nome del servizio e porta pubblicata", "db:5433, service name and published port")},
                     {"id": "ip_fisso", "testo": testo("L'indirizzo IP del container letto con docker inspect", "The container IP address read with docker inspect")}]},
        {"id": "log_file", "domanda": testo(
            "Il CRM scrive i suoi log solo in /app/dati/crm.log. Che cosa mostra «docker compose logs crm»?",
            "The CRM writes its logs only to /app/dati/crm.log. What does «docker compose logs crm» show?"),
         "opzioni": [{"id": "poco", "testo": testo("Solo ciò che il processo scrive su stdout e stderr, quindi quasi nulla di utile", "Only what the process writes to stdout and stderr, so almost nothing useful")},
                     {"id": "tutto", "testo": testo("Anche il contenuto di crm.log, perché Docker legge i file di log", "Also the content of crm.log, because Docker reads log files")},
                     {"id": "errore", "testo": testo("Un errore: il servizio non ha un driver di log", "An error: the service has no logging driver")}]},
    ]
    RISPOSTE = {"dati_senza_volume": "zero", "cambio_codice": "dalla_copia_codice", "rete_db": "db_5432", "log_file": "poco"}
    PERCHE_SCELTE = {
        "dati_senza_volume": testo("down cancella i container e il loro filesystem", "down removes the containers and their filesystem"),
        "cambio_codice": testo("uno strato si rifà solo se cambia lui o uno prima di lui", "a layer is rebuilt only if it or an earlier one changes"),
        "rete_db": testo("fra servizi si usa il nome e la porta del container", "between services you use the name and the container port"),
        "log_file": testo("docker logs mostra stdout e stderr del processo", "docker logs shows the process's stdout and stderr"),
    }

    # ------------------------------------------------------------ controlli

    def controlli(self) -> list[Controllo]:
        return [
            Controllo("base_fissata", testo("Immagine di base con tag fisso", "Base image with pinned tag"), 8,
                      testo("Scrivi la versione nel FROM, per esempio python:3.12-slim: «latest» cambia da sola e una ricostruzione di domani può rompersi.",
                            "Write the version in FROM, for example python:3.12-slim: «latest» changes by itself and tomorrow's rebuild may break."),
                      self._c_base),
            Controllo("ordine_strati", testo("Dipendenze prima del codice", "Dependencies before code"), 15,
                      testo("Prima COPY requirements.txt e RUN pip install -r requirements.txt, solo dopo COPY . . : così cambiare il codice non reinstalla tutto.",
                            "First COPY requirements.txt and RUN pip install -r requirements.txt, only then COPY . . : changing the code no longer reinstalls everything."),
                      self._c_ordine),
            Controllo("nessun_segreto", testo("Nessuna chiave dentro l'immagine", "No key inside the image"), 18,
                      testo("Togli ENV/ARG con chiavi o token: chi ha l'immagine li legge con «docker history». La chiave si passa al container da fuori (variabile d'ambiente o env_file non versionato).",
                            "Remove ENV/ARG with keys or tokens: anyone with the image reads them with «docker history». The key is passed to the container from outside (environment variable or an unversioned env_file)."),
                      self._c_segreti, bloccante=True),
            Controllo("non_root", testo("Utente non root", "Non-root user"), 8,
                      testo("Crea un utente (RUN useradd ...) e passa a lui con USER prima del CMD.",
                            "Create a user (RUN useradd ...) and switch to it with USER before CMD."),
                      self._c_utente),
            Controllo("volume_dati", testo("I lead sopravvivono al container", "Leads survive the container"), 13,
                      testo(f"Nel servizio crm aggiungi un volume con destinazione {CARTELLA_DATI} (per esempio «dati_crm:{CARTELLA_DATI}») e dichiara il volume nominato in fondo, sotto «volumes:».",
                            f"In the crm service add a volume with target {CARTELLA_DATI} (for example «dati_crm:{CARTELLA_DATI}») and declare the named volume at the bottom, under «volumes:»."),
                      self._c_volume),
            Controllo("porta_locale", testo("Porta solo su questo computer", "Port only on this computer"), 8,
                      testo("Scrivi «127.0.0.1:8000:8000»: con «8000:8000» il CRM risponde a chiunque sia sulla tua rete.",
                            "Write «127.0.0.1:8000:8000»: with «8000:8000» the CRM answers anyone on your network."),
                      self._c_porta),
            Controllo("salute", testo("Controllo di salute", "Health check"), 5,
                      testo("Aggiungi «healthcheck:» al servizio (test che chiama /salute) oppure HEALTHCHECK nel Dockerfile.",
                            "Add «healthcheck:» to the service (a test that calls /salute) or HEALTHCHECK in the Dockerfile."),
                      self._c_salute),
            Controllo("contesto_pulito", testo("Contesto di build pulito", "Clean build context"), 10,
                      testo("Nel .dockerignore aggiungi una riga per .env, una per .git e una per dati/: ciò che è escluso non può finire nell'immagine nemmeno con COPY . .",
                            "In .dockerignore add a line for .env, one for .git and one for dati/: what is excluded cannot end up in the image even with COPY . ."),
                      self._c_contesto),
            Controllo("chiave_da_fuori", testo("La chiave arriva da fuori, e se manca si vede", "The key comes from outside, and if it is missing you see it"), 5,
                      testo("Nel servizio crm usa «GROQ_API_KEY: ${GROQ_API_KEY:?manca la chiave}» oppure un secrets: dichiarato in fondo; ${VAR:-…} con un valore finto è un ripiego silenzioso.",
                            "In the crm service use «GROQ_API_KEY: ${GROQ_API_KEY:?key missing}» or a secrets: declared at the bottom; ${VAR:-…} with a fake value is a silent fallback."),
                      self._c_chiave_fuori),
            self.controllo_scelte(10, testo("Previsioni (scelte)", "Predictions (choices)")),
        ]

    # ------------------------------------------------------------ aiuti di lettura

    @staticmethod
    def _istr(ctx) -> list:
        return A.istruzioni_dockerfile(ctx.foto["file"]["Dockerfile"])

    @staticmethod
    def _compose(ctx) -> dict:
        return A.carica_yaml(ctx.foto["file"]["docker-compose.yml"])

    def _crm(self, ctx) -> tuple[dict | None, str | None]:
        c = self._compose(ctx)
        if "errore" in c:
            return None, c["errore"]
        s = A.servizio(c["dati"], "crm")
        return (s, None) if s is not None else (None, "nel compose manca il servizio «crm»")

    def _c_base(self, ctx) -> Esito:
        img = A.immagine_base(self._istr(ctx))
        return esito_si_no(A.tag_fissato(img), f"Immagine di base fissata: {img}.", f"Pinned base image: {img}.",
                           f"Immagine di base senza tag fisso: {img or 'nessun FROM'}.", f"Base image without a pinned tag: {img or 'no FROM'}.")

    def _c_ordine(self, ctx) -> Esito:
        o = A.ordine_strati(self._istr(ctx))
        if o["ok"]:
            return Esito(True, testo("requirements.txt è copiato e installato prima del resto del codice.",
                                     "requirements.txt is copied and installed before the rest of the code."))
        if o["pip"] is None:
            return Esito(False, testo("Non trovo un RUN pip install -r requirements.txt.", "I cannot find a RUN pip install -r requirements.txt."))
        return Esito(False, testo("Il codice viene copiato prima dell'installazione delle dipendenze (o requirements.txt non è copiato a parte).",
                                  "The code is copied before the dependency install (or requirements.txt is not copied on its own)."))

    def _c_segreti(self, ctx) -> Esito:
        nomi = A.segreti_dockerfile(self._istr(ctx))
        schemi = sorted({s for t in ctx.foto["file"].values() for s in A.segreti_nel_testo(t)})
        s, _ = self._crm(ctx)
        if s:
            nomi += [k for k, v in A.variabili_servizio(s).items() if A.valore_sembra_segreto(k, v)]
        if not nomi and not schemi:
            return Esito(True, testo("Nessuna chiave scritta nei file.", "No key written in the files."))
        elenco = ", ".join(sorted(set(nomi)) + [f"forma di chiave {x}" for x in schemi])
        return Esito(False, testo(f"Chiavi scritte nei file: {elenco}.", f"Keys written in the files: {elenco}."))

    def _c_utente(self, ctx) -> Esito:
        u = A.utente_finale(self._istr(ctx))
        return esito_si_no(A.non_root(self._istr(ctx)), f"Il container gira come «{u}».", f"The container runs as «{u}».",
                           "Il container gira come root (nessun USER, o USER root).", "The container runs as root (no USER, or USER root).")

    def _c_volume(self, ctx) -> Esito:
        s, err = self._crm(ctx)
        if err:
            return Esito(False, testo(f"Compose illeggibile: {err}.", f"Unreadable compose: {err}."))
        vol = [v for v in A.volumi_servizio(s) if v["destinazione"] == CARTELLA_DATI]
        if not vol:
            return Esito(False, testo(f"Nessun volume monta {CARTELLA_DATI}: i lead vivono nel container e muoiono con lui.",
                                      f"No volume mounts {CARTELLA_DATI}: the leads live in the container and die with it."))
        v = vol[0]
        if v["tipo"] == "anonimo":
            return Esito(False, testo("Il volume è anonimo: «docker compose down -v» o un nuovo container lo perdono. Dagli un nome.",
                                      "The volume is anonymous: «docker compose down -v» or a new container lose it. Give it a name."))
        if v["tipo"] == "nominato" and v["sorgente"] not in (self._compose(ctx)["dati"].get("volumes") or {}):
            return Esito(False, testo(f"Il volume «{v['sorgente']}» non è dichiarato sotto «volumes:» in fondo al file.",
                                      f"The volume «{v['sorgente']}» is not declared under «volumes:» at the bottom of the file."))
        return Esito(True, testo(f"{CARTELLA_DATI} è nel volume «{v['sorgente']}».", f"{CARTELLA_DATI} is in the volume «{v['sorgente']}»."))

    def _c_porta(self, ctx) -> Esito:
        s, err = self._crm(ctx)
        if err:
            return Esito(False, testo(f"Compose illeggibile: {err}.", f"Unreadable compose: {err}."))
        porte = A.porte_pubblicate(s)
        if not porte:
            return Esito(False, testo("Il servizio non pubblica nessuna porta: dal browser non lo raggiungi.",
                                      "The service publishes no port: you cannot reach it from the browser."))
        aperte = [p for p in porte if p["ip"] not in ("127.0.0.1", "localhost")]
        return esito_si_no(not aperte, "Porte pubblicate solo su 127.0.0.1.", "Ports published only on 127.0.0.1.",
                           f"{len(aperte)} porta/e aperte a tutta la rete.", f"{len(aperte)} port(s) open to the whole network.")

    def _c_contesto(self, ctx) -> Esito:
        t = ctx.foto["file"].get(DOCKERIGNORE)
        if t is None:
            return Esito(False, testo(f"{DOCKERIGNORE} non è nella fotografia (tentativo di una versione precedente dell'esercizio).",
                                      f"{DOCKERIGNORE} is not in the snapshot (attempt from an earlier version of the exercise)."))
        righe = t.splitlines()
        mancano = [n for n in DA_ESCLUDERE if not copre(righe, n)]
        coperti = len(DA_ESCLUDERE) - len(mancano)
        return esito_si_no(not mancano, f"Il contesto esclude {', '.join(DA_ESCLUDERE)}.", f"The context excludes {', '.join(DA_ESCLUDERE)}.",
                           f"Arrivano ancora al builder: {', '.join(mancano)}.", f"Still reaching the builder: {', '.join(mancano)}.",
                           None if not mancano else coperti / len(DA_ESCLUDERE))

    def _c_chiave_fuori(self, ctx) -> Esito:
        s, err = self._crm(ctx)
        if err:
            return Esito(False, testo(f"Compose illeggibile: {err}.", f"Unreadable compose: {err}."))
        valore = A.variabili_servizio(s).get(VARIABILE_CHIAVE)
        if isinstance(valore, str) and OBBLIGATORIA.match(valore.strip()):
            return Esito(True, testo(f"{VARIABILE_CHIAVE} arriva dall'ambiente e, se manca, compose si ferma.",
                                     f"{VARIABILE_CHIAVE} comes from the environment and, if missing, compose stops."))
        dichiarati = self._compose(ctx)["dati"].get("secrets")
        dichiarati = dichiarati if isinstance(dichiarati, dict) else {}
        usati = [x.get("source") if isinstance(x, dict) else x for x in (s.get("secrets") or []) if isinstance(s.get("secrets"), list)]
        validi = [u for u in usati if isinstance(dichiarati.get(u), dict) and (dichiarati[u].get("file") or dichiarati[u].get("environment"))]
        if validi:
            return Esito(True, testo(f"La chiave arriva come segreto: {', '.join(map(str, validi))}.",
                                     f"The key arrives as a secret: {', '.join(map(str, validi))}."))
        if valore is None:
            return Esito(False, testo(f"Il servizio crm non riceve {VARIABILE_CHIAVE}: né ${{{VARIABILE_CHIAVE}:?…}} né secrets:.",
                                      f"The crm service does not receive {VARIABILE_CHIAVE}: neither ${{{VARIABILE_CHIAVE}:?…}} nor secrets:."))
        return Esito(False, testo(f"{VARIABILE_CHIAVE} non usa la forma ${{{VARIABILE_CHIAVE}:?…}}: se manca, il CRM parte senza dirlo.",
                                  f"{VARIABILE_CHIAVE} does not use the ${{{VARIABILE_CHIAVE}:?…}} form: if it is missing, the CRM starts without saying so."))

    def _c_salute(self, ctx) -> Esito:
        s, _ = self._crm(ctx)
        ok = A.ha_healthcheck(self._istr(ctx)) or bool(s and isinstance(s.get("healthcheck"), dict) and s["healthcheck"].get("test"))
        return esito_si_no(ok, "C'è un controllo di salute.", "There is a health check.",
                           "Nessun controllo di salute.", "No health check.")


ESERCIZIO = DockerVicino()
