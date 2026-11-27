"""Server FastAPI: erogazione protetta dei contenuti, account stub, stato dello studente, quiz, percorso.

Regole di protezione:
  - i contenuti (pillole, lezioni, domande) escono SOLO dalle API, dopo l'accesso, con intestazioni no-store;
  - dati/ non e' mai servita come cartella statica; della webapp sono pubblici solo i file della shell
    (index.html, app.js, app.css): i moduli delle animazioni e il kit si caricano da /protetto/ con la sessione.
"""
from __future__ import annotations

import hashlib
import json
import logging
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from .account import MODALITA_INVITI, Sessioni, accedi, modalita_account
from .catalogo import Catalogo
from .deposito import SPAZIO_STATO_LIVELLO1, SPAZIO_STATO_OFFICINA, Deposito, apri_deposito
from .servizio import monta_controllo_salute
from .consegna import LIVELLO_1, LIVELLO_OFFICINA, Consegna, unita_per_esercizio_da_config
from .config import RADICE_PROGETTO, Config, carica_config, leggi_json
from .errori import (
    CODICI_ACCESSO_SPIEGATI, ErroreAccesso, ErroreConfigurazione, ErroreDati, ErroreFlusso, ErroreNonTrovato,
    TraduzioneMancante,
)
from .inviti import TabellaInviti
from .limiti import ERRORE_TROPPE_RICHIESTE, ErroreLimite, Limiti
from .lingua import testi_mancanti
from .motore import Motore
from .cornice import Cornice, carica_presentazione
from .filigrana_visibile import CAMPO_STATO as CAMPO_TRAMA, FiligranaVisibile
from .filigrana import installa as installa_filigrana_invisibile
from .permessi_file import dichiara_all_avvio as dichiara_permessi_file
from .officina import Cancello, config_officina, vista_livelli
from .protezioni import verifica_avvio
from .registro import SEPARATORE_OGGETTO, Registro
from .stato import Archivio
from .vocabolario import Vocabolario
from .guidati import EserciziGuidati
from .finale import Finale
from .fonti_studente import Ripulitore, registro_sigle
from .dispositivo import CAMPO_ACCESSO, Dispositivi, ProvaDispositivo  # DISPOSITIVO-SEGNALAZIONI
from .segnalazioni import Segnalazioni  # DISPOSITIVO-SEGNALAZIONI
from . import dispositivo_segnalazioni_rotte  # DISPOSITIVO-SEGNALAZIONI
from .risposte_pubbliche import RispostePubbliche  # NASCONDI-PROTEZIONI
from .senza_commenti import FileServiti  # NASCONDI-PROTEZIONI

FILE_SHELL = {"index.html": "text/html", "app.js": "text/javascript", "app.css": "text/css"}
# Moduli comuni della webapp serviti SOLO dopo l'accesso (come le animazioni): il kit delle animazioni, che la
# shell carica una volta e passa alle lezioni in contesto.kit (carta di stile: docs/CARTA_STILE_ANIMAZIONI.md).
FILE_KIT = {"kit_animazioni.js": "text/javascript"}
TIPO_ANIMAZIONE = "text/javascript"


log = logging.getLogger(__name__)
TESTO_SERVER_VECCHIO = "server_vecchio"  # chiave di config/interfaccia.json (obbligatoria con il controllo attivo)


class ControlloVersione:
    """Server vecchio (diagnosi V4 §3: file aggiornati su disco con il server ancora acceso).

    All'avvio calcola l'impronta (SHA-256) dei file della shell (FILE_SHELL in cartella_webapp) e dei file di
    server.controllo_versione.altri_file (schemi glob relativi alla radice del progetto). Quando la shell chiede
    app.js la ricalcola: se e' diversa, il server in memoria e' di una versione precedente ai file su disco."""

    def __init__(self, cfg: Config, cartella_webapp: Path):
        self.attivo = cfg.prendi("server", "controllo_versione", "attivo", tipo=bool)
        schemi = cfg.prendi("server", "controllo_versione", "altri_file", tipo=list)
        self.file = [cartella_webapp / nome for nome in FILE_SHELL]
        for schema in schemi:
            trovati = sorted(RADICE_PROGETTO.glob(schema)) if not Path(schema).is_absolute() else \
                sorted(Path(schema).parent.glob(Path(schema).name))
            if not trovati:
                raise ErroreConfigurazione(f"server.controllo_versione.altri_file: lo schema '{schema}' non trova nessun file")
            self.file.extend(trovati)
        self.impronta_avvio = self.impronta()
        self.segnalato = False

    def impronta(self) -> str:
        h = hashlib.sha256()
        for f in self.file:
            h.update(str(f).encode("utf-8") + b"\0")
            try:
                h.update(f.read_bytes())
            except FileNotFoundError:
                h.update(b"<file mancante>")
            h.update(b"\0")
        return h.hexdigest()

    def server_vecchio(self) -> bool:
        if not self.attivo or self.impronta() == self.impronta_avvio:
            return False
        if not self.segnalato:
            self.segnalato = True
            log.warning("i file del corso sono cambiati dopo l'avvio del server: chiudere e riavviare il server")
        return True


def js_server_vecchio(testi: dict[str, str]) -> str:
    """Modulo JS servito al posto di app.js quando il server e' vecchio: solo l'avviso, in tutte le lingue
    (prima dell'interfaccia non si sa quale lingua ha scelto lo studente)."""
    return ("// Avviso del server (corso/app.py, ControlloVersione): il server in esecuzione e' di una versione\n"
            "// precedente ai file su disco. Questo modulo sostituisce app.js finche' il server non viene riavviato.\n"
            f"const testi = {json.dumps(list(testi.values()), ensure_ascii=False)};\n"
            "const scheda = document.createElement(\"div\");\n"
            "scheda.className = \"scheda server-vecchio\";\n"
            "scheda.id = \"server-vecchio\";\n"
            "scheda.setAttribute(\"role\", \"alert\");\n"
            "for (const testo of testi) { const p = document.createElement(\"p\"); p.textContent = testo; scheda.append(p); }\n"
            "document.getElementById(\"radice\").replaceChildren(scheda);\n")


class Accesso(BaseModel):
    email: str
    codice: str
    dispositivo: ProvaDispositivo | None = Field(None, alias=CAMPO_ACCESSO)  # DISPOSITIVO-SEGNALAZIONI: prova del browser
    # (corso/dispositivo.py; in viaggio col nome neutro CAMPO_ACCESSO, MESSAGGI-SEGNALA)


class Risposta(BaseModel):
    posizione: int


class TestoPasso(BaseModel):
    testo: str | None = None  # null per i passi senza consegna (esercizi guidati, corso/guidati.py)


def orologio_utc() -> datetime:
    return datetime.now(timezone.utc)


def carica_interfaccia(cfg: Config) -> dict:
    dati = leggi_json(cfg.percorso_file("interfaccia"))
    testi = {k: v for k, v in dati.items() if not k.startswith("_")}
    for lingua in cfg.lingue():
        mancanti = testi_mancanti(testi, lingua)
        if mancanti:
            raise ErroreDati(f"interfaccia: testi senza traduzione '{lingua}': {mancanti}")
    return testi


CAMPI_OPERA = ("titolo", "autori", "anno", "editore", "tipo", "nota")


def _testo_opera(valore, lingua: str):
    """Un campo di un'opera: stringa/numero cosi' com'e', testo {it, en} nella lingua chiesta (None se manca)."""
    if isinstance(valore, dict) and set(valore) <= {"it", "en"}:
        return valore.get(lingua) or None
    if isinstance(valore, list):
        return ", ".join(str(v) for v in valore if v)
    return valore


def carica_bibliografia(cfg: Config, lingua: str) -> dict:
    """Opere della pagina Bibliografia, SENZA indirizzi web (nessun campo url/link esce dal server).

    File vero: dati/bibliografia.json (cantiere CONTENUTI-REV), come elenco di opere o oggetto {"opere": [...]}.
    Se non c'e' ancora: voci d'esempio di config, dichiarate con esempio = true.
    """
    vero = cfg.percorso_file("bibliografia")
    esempio = not vero.is_file()
    dati = leggi_json(cfg.percorso_file("bibliografia_esempio") if esempio else vero)
    opere_grezze = dati.get("opere") if isinstance(dati, dict) else dati
    if not isinstance(opere_grezze, list):
        raise ErroreDati(f"bibliografia: atteso un elenco di opere (o {{\"opere\": [...]}}) in {vero}")
    opere = []
    for i, o in enumerate(opere_grezze):
        if isinstance(o, str):
            o = {"titolo": o}
        if not isinstance(o, dict):
            raise ErroreDati(f"bibliografia: l'opera {i} non e' un oggetto")
        voce = {k: _testo_opera(o[k], lingua) for k in CAMPI_OPERA if o.get(k) not in (None, "", [])}
        if not voce.get("titolo"):
            continue  # titolo assente nella lingua chiesta: la voce non si mostra (mai l'altra lingua al suo posto)
        voce["id"] = str(o.get("id", i + 1))
        opere.append(voce)
    return {"esempio": esempio, "opere": opere}


def crea_app(cfg: Config | None = None, orologio: Callable[[], datetime] = orologio_utc,
             cartella_stato: Path | None = None, cartella_esercizi: Path | None = None,
             deposito: Deposito | None = None) -> FastAPI:
    cfg = cfg or carica_config()
    verifica_avvio(cfg)  # PROTEZIONI P0: in profilo beta il server non parte senza le protezioni obbligatorie
    catalogo = Catalogo(cfg)
    # ONLINE-NEON: archivio dei dati che sopravvivono al riavvio (archivio.backend: file di sempre o postgres).
    # Con postgres si collega e verifica lo schema QUI, prima di aprire la porta: variabile mancante, database muto o
    # schema vecchio fermano il server con il motivo (mai un ripiego sui file).
    deposito = deposito or apri_deposito(cfg)
    cartella_l1 = cartella_stato or cfg.percorso_file("cartella_stato_studenti")
    archivio = Archivio(cartella_l1, deposito.contenitore(SPAZIO_STATO_LIVELLO1, cartella_l1))
    motore = Motore(catalogo, archivio, orologio)
    # PROTEZIONI P1: con account.modalita = "inviti" si entra con il codice personale della tabella degli inviti
    # (file mancante = il server non parte) e ogni richiesta ricontrolla scadenza e revoca dell'invito
    inviti = TabellaInviti(cfg, orologio, deposito=deposito) if modalita_account(cfg) == MODALITA_INVITI else None
    sessioni = Sessioni(cfg, orologio, cartella=archivio.cartella, controllo=inviti.controlla if inviti else None,
                        deposito=deposito)
    cookie_secure = cfg.prendi("account", "cookie_secure", tipo=bool)
    interfaccia = carica_interfaccia(cfg)
    mancanti = [c for c in CODICI_ACCESSO_SPIEGATI if c not in interfaccia]
    if mancanti:
        raise ErroreConfigurazione(f"config/interfaccia.json: mancano i testi {mancanti} (motivi di un accesso rifiutato)")
    presentazione = carica_presentazione(cfg)
    filigrana = FiligranaVisibile(cfg, orologio)  # PROTEZIONI P4: config controllata sempre, campo in /stato solo se attiva
    nome_cookie = cfg.prendi("account", "nome_cookie", tipo=str)
    # PROTEZIONI P2: limiti di velocita' (corso/limiti.py) e consegna registrata con quota (corso/consegna.py).
    # Con gli interruttori spenti (alpha) non contano e non scrivono nulla.
    limiti = Limiti(cfg, orologio)
    consegna = Consegna(cfg, orologio, archivio.cartella, interfaccia, deposito=deposito)
    consegna.collega_catalogo(LIVELLO_1, catalogo)
    # PROTEZIONI P3: registro degli accessi (corso/registro.py); spento in alpha: non scrive nulla
    registro = Registro(cfg, orologio, archivio.cartella, deposito=deposito)
    registro.collega(limiti, consegna, lambda token: getattr(sessioni.sessione_se_valida(token), "invito", None))
    # DISPOSITIVO-SEGNALAZIONI: legame dell'invito al browser (spento in alpha: non controlla e non scrive nulla)
    dispositivi = Dispositivi(cfg, orologio, archivio.cartella, deposito=deposito)
    if dispositivi.risposta_pubblica["codice"] not in CODICI_ACCESSO_SPIEGATI:  # MESSAGGI-SEGNALA: la shell deve saperlo spiegare
        raise ErroreConfigurazione(f"protezioni.dispositivo.risposta_pubblica.codice deve essere fra {CODICI_ACCESSO_SPIEGATI}")
    risposte_pubbliche = RispostePubbliche(cfg, dispositivi)  # NASCONDI-PROTEZIONI: anche la sessione sostituita ha un codice neutro
    # file con dati personali su un sistema senza permessi POSIX (Windows): una riga d'avviso nel log, mai in silenzio
    # (con l'archivio postgres questi dati non stanno in file del server: nessun avviso)
    avviso_permessi = dichiara_permessi_file([nome for nome, in_uso in (
        ("inviti", inviti is not None), ("sessioni", cfg.prendi("account", "persistenza_sessioni", tipo=bool)),
        ("registro", registro.attivo)) if in_uso and deposito.dati_su_disco()])
    if ERRORE_TROPPE_RICHIESTE not in interfaccia:
        raise ErroreConfigurazione(f"config/interfaccia.json: manca il testo '{ERRORE_TROPPE_RICHIESTE}' (serve a protezioni.limiti)")
    intestazioni = cfg.prendi("protezione_contenuti", "intestazioni", tipo=dict)
    cartella_webapp = cfg.percorso_file("cartella_webapp")
    cartella_anim = cfg.percorso_file("cartella_animazioni")
    versione = ControlloVersione(cfg, cartella_webapp)
    # NASCONDI-PROTEZIONI: in beta i file statici escono senza commenti (copia in memoria fatta qui, all'avvio)
    file_serviti = FileServiti(cfg)
    file_serviti.prepara({**{cartella_webapp / n: tipo for n, tipo in {**FILE_SHELL, **FILE_KIT}.items()},
                          **{f: TIPO_ANIMAZIONE for f in sorted(cartella_anim.glob("*.js"))}})
    if versione.attivo and TESTO_SERVER_VECCHIO not in interfaccia:
        raise ErroreConfigurazione(f"config/interfaccia.json: manca il testo '{TESTO_SERVER_VECCHIO}' "
                                   "(serve a server.controllo_versione)")

    app = FastAPI(title=cfg.prendi("server", "titolo_api", tipo=str), docs_url=None, redoc_url=None, openapi_url=None)
    app.state.motore = motore
    app.state.catalogo = catalogo
    app.state.sessioni = sessioni
    app.state.inviti = inviti
    app.state.limiti = limiti
    app.state.consegna = consegna
    app.state.registro = registro
    app.state.avviso_permessi = avviso_permessi
    app.state.deposito = deposito
    app.router.on_shutdown.append(deposito.chiudi)  # connessioni del database rilasciate allo spegnimento
    monta_controllo_salute(app, cfg, deposito)  # ONLINE-NEON: rotta pubblica per Render (corso/servizio.py)

    def lingua_della_richiesta(request: Request) -> str:
        """Lingua dei messaggi dei limiti: quella chiesta (?lingua=) se e' prevista, altrimenti la predefinita."""
        chiesta = request.query_params.get("lingua")
        return chiesta if chiesta in cfg.lingue() else cfg.prendi("lingue", "predefinita", tipo=str)

    def indirizzo_di(request: Request) -> str:
        return limiti.indirizzo(request.client.host if request.client else None, request.headers)

    def risposta_limite(request: Request, e: ErroreLimite) -> JSONResponse:
        """429 con Retry-After. servizio_occupato (ERRORE_TROPPE_RICHIESTE): testo dell'interfaccia; la quota porta gia' il suo testo."""
        messaggio = str(e)
        if e.codice == ERRORE_TROPPE_RICHIESTE:
            messaggio = interfaccia[ERRORE_TROPPE_RICHIESTE][lingua_della_richiesta(request)].replace(
                "{minuti}", str(math.ceil(e.secondi / 60)))
        return JSONResponse({"errore": e.codice, "messaggio": messaggio, "riprova_fra_secondi": e.secondi, **e.dati},
                            status_code=429, headers={"Retry-After": str(e.secondi)})

    if limiti.attivi:
        # definito PRIMA di `protezione`: resta piu' interno, cosi' anche i 429 escono con le intestazioni no-store
        @app.middleware("http")
        async def limiti_velocita(request: Request, call_next):
            try:
                limiti.richiesta(request.url.path, indirizzo_di(request),
                                 sessioni.email_se_valida(request.cookies.get(nome_cookie)))
            except ErroreLimite as e:
                return risposta_limite(request, e)
            return await call_next(request)
    app.state.versione = versione
    app.state.file_serviti = file_serviti

    @app.middleware("http")
    async def protezione(request: Request, call_next):
        risposta = await call_next(request)
        for k, v in intestazioni.items():
            risposta.headers[k] = v
        return risposta

    if registro.attivo:
        # PROTEZIONI P3: piu' esterno dei limiti, cosi' anche i 429 dei limiti sanno indirizzo, dispositivo e sessione
        @app.middleware("http")
        async def contesto_registro(request: Request, call_next):
            segno = registro.apri_contesto(indirizzo_di(request), request.headers, request.cookies.get(nome_cookie))
            try:
                return await call_next(request)
            finally:
                registro.chiudi_contesto(segno)

    # ------------------------------------------------------------ errori espliciti

    @app.exception_handler(ErroreAccesso)
    async def _accesso(_: Request, e: ErroreAccesso):
        registro.errore_accesso(e)  # PROTEZIONI P3: rifiuti, inviti scaduti, sessioni sostituite
        codice, messaggio = risposte_pubbliche.per_il_client(e)  # MESSAGGI-SEGNALA, NASCONDI-PROTEZIONI: codici neutri di config
        return JSONResponse({"errore": codice, "messaggio": messaggio}, status_code=401)

    @app.exception_handler(ErroreLimite)
    async def _limite(request: Request, e: ErroreLimite):
        return risposta_limite(request, e)

    @app.exception_handler(ErroreFlusso)
    async def _flusso(_: Request, e: ErroreFlusso):
        return JSONResponse({"errore": e.codice, "messaggio": str(e)}, status_code=409)

    @app.exception_handler(TraduzioneMancante)
    async def _traduzione(_: Request, e: TraduzioneMancante):
        return JSONResponse(
            {"errore": "traduzione_mancante", "lingua": e.lingua, "percorsi": e.percorsi, "messaggio": str(e)},
            status_code=409,
        )

    @app.exception_handler(ErroreNonTrovato)
    async def _non_trovato(_: Request, e: ErroreNonTrovato):
        return JSONResponse({"errore": "non_trovato", "messaggio": str(e)}, status_code=404)

    @app.exception_handler(ErroreConfigurazione)
    async def _config(_: Request, e: ErroreConfigurazione):
        return JSONResponse({"errore": "configurazione", "messaggio": str(e)}, status_code=400)

    @app.exception_handler(ErroreDati)
    async def _dati(_: Request, e: ErroreDati):
        return JSONResponse({"errore": "dati", "messaggio": str(e)}, status_code=500)

    # ------------------------------------------------------------ dipendenze

    def studente(request: Request) -> str:
        return sessioni.email_di(request.cookies.get(nome_cookie))

    def lingua_valida(lingua: str) -> str:
        return cfg.verifica_lingua(lingua)

    # ------------------------------------------------------------ shell pubblica

    @app.get("/")
    def pagina():
        return file_serviti.risposta(cartella_webapp / "index.html", FILE_SHELL["index.html"])

    @app.get("/shell/{nome}")
    def shell(nome: str):
        if nome not in FILE_SHELL:
            raise ErroreNonTrovato(f"file di shell '{nome}' inesistente")
        if nome == "app.js" and versione.server_vecchio():
            testi = {lingua: interfaccia[TESTO_SERVER_VECCHIO][lingua] for lingua in cfg.lingue()}
            return Response(file_serviti.testo_js(js_server_vecchio(testi), "server_vecchio.js"), media_type=FILE_SHELL[nome],
                            headers={"X-Corso-Server-Vecchio": "1"})
        return file_serviti.risposta(cartella_webapp / nome, FILE_SHELL[nome])

    @app.get("/api/lingue")
    def api_lingue():
        return {"lingue": cfg.lingue(), "predefinita": cfg.prendi("lingue", "predefinita", tipo=str)}

    @app.get("/api/interfaccia")
    def api_interfaccia(lingua: str = Depends(lingua_valida)):
        return {
            "lingua": lingua,
            "lingue": cfg.lingue(),
            "testi": {k: v[lingua] for k, v in interfaccia.items()},
        }

    # ------------------------------------------------------------ account

    @app.post("/api/accesso")
    def api_accesso(dati: Accesso, request: Request):
        limiti.prima_dell_accesso(indirizzo_di(request), dati.email)  # PROTEZIONI P2 (F4): 429 oltre i limiti
        try:
            email, invito = accedi(dati.email, dati.codice, cfg, inviti)
        except ErroreAccesso:
            limiti.accesso_fallito(dati.email)
            raise
        # DISPOSITIVO-SEGNALAZIONI: dopo il codice giusto, prima della sessione (un browser rifiutato non chiude quella
        # del browser legato); un rifiuto e' un 401 con il motivo e l'evento dispositivo_rifiutato nel registro
        esito_dispositivo = dispositivi.controlla(invito, email, dati.dispositivo)
        motore.stato(email)
        if getattr(app.state, "motore_officina", None) is not None:
            # stato dell'Officina creato qui, una volta sola: la prima apertura fa richieste in parallelo
            # (stato + percorso) e due creazioni simultanee dello stesso file si scontrerebbero
            app.state.motore_officina.stato(email)
        token = sessioni.crea(email, invito)
        registro.evento("accesso_ok", utente=invito)
        if esito_dispositivo.evento is not None:
            registro.evento(esito_dispositivo.evento, oggetto=esito_dispositivo.motivo, utente=invito)
        risposta = JSONResponse({"email": email})
        risposta.set_cookie(nome_cookie, token, httponly=True, samesite="strict", secure=cookie_secure,
                            max_age=int(sessioni.durata.total_seconds()))
        return risposta

    @app.post("/api/uscita")
    def api_uscita(request: Request):
        registro.uscita()
        sessioni.chiudi(request.cookies.get(nome_cookie))
        risposta = JSONResponse({"uscito": True})
        risposta.delete_cookie(nome_cookie)
        return risposta

    # ------------------------------------------------------------ contenuti protetti

    @app.get("/protetto/kit/{nome}")
    def kit_webapp(nome: str, email: str = Depends(studente)):
        if nome not in FILE_KIT:
            raise ErroreNonTrovato(f"modulo del kit '{nome}' inesistente")
        return file_serviti.risposta(cartella_webapp / nome, FILE_KIT[nome])

    @app.get("/protetto/animazioni/{nome}.js")
    def animazione(nome: str, email: str = Depends(studente)):
        componenti = {lez.componente for lez in catalogo.tutte_le_lezioni()}
        if getattr(app.state, "catalogo_officina", None) is not None:
            componenti |= {lez.componente for lez in app.state.catalogo_officina.tutte_le_lezioni()}
        if nome not in componenti:
            raise ErroreNonTrovato(f"animazione '{nome}' inesistente")
        # PROTEZIONI P2 (F6): con la consegna accesa, solo le animazioni delle pillole gia' ricevute (404 altrimenti)
        cancello_l2 = getattr(app.state, "cancello_officina", None)
        consegna.autorizza_animazione(email, nome, lambda: cancello_l2 is not None and cancello_l2.stato(email)["sbloccato"])
        registro.evento("animazione", oggetto=nome)
        return file_serviti.risposta(cartella_anim / f"{nome}.js", TIPO_ANIMAZIONE)

    def monta_percorso(base: str, motore: Motore, catalogo: Catalogo, chi: Callable, livello: str) -> None:
        """Rotte del percorso (stato, pillole, spicchi, quiz, debriefing, riepilogo) di UN livello.

        Livello 1 su /api (indirizzi storici invariati), Officina su /api/officina con la dipendenza del cancello.
        """
        @app.get(f"{base}/stato")
        def api_stato(request: Request, lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            vista = motore.riepilogo(email, lingua)
            if filigrana.attiva:  # PROTEZIONI P4: testo costruito qui dai dati della sessione (id dell'invito)
                sessione = sessioni.sessione_se_valida(request.cookies.get(nome_cookie))
                vista[CAMPO_TRAMA] = filigrana.vista(email, sessione.invito, lingua)
            return vista

        @app.get(f"{base}/percorso")
        def api_percorso(lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            return motore.vista_percorso(email, lingua)

        @app.post(f"{base}/percorso/ricomincia")
        def api_ricomincia(email: str = Depends(chi)):
            return motore.ricomincia(email)

        @app.get(f"{base}/pillole/{{pid}}")
        def api_pillola(pid: str, lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            vista = motore.contenuto_pillola(email, pid, lingua)  # pillola chiusa: 409, come sempre
            consegna.registra_pillola(livello, email, pid, lingua)  # PROTEZIONI P2 (F5): quota -> 429 ritmo_schede
            return vista

        @app.post(f"{base}/spicchi/{{pid}}/inizia")
        def api_inizia(pid: str, email: str = Depends(chi)):
            return motore.inizia_spicchio(email, pid)

        @app.get(f"{base}/spicchi/{{pid}}/domanda")
        def api_domanda(pid: str, lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            return motore.domanda_spicchio(email, pid, lingua)

        @app.post(f"{base}/risposta")
        def api_risposta(dati: Risposta, lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            return motore.rispondi(email, dati.posizione, lingua)

        @app.get(f"{base}/debriefing")
        def api_debriefing(email: str = Depends(chi)):
            return motore.info_debriefing(email)

        @app.post(f"{base}/debriefing/inizia")
        def api_debriefing_inizia(email: str = Depends(chi)):
            return motore.inizia_debriefing(email)

        @app.get(f"{base}/debriefing/domanda")
        def api_debriefing_domanda(lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            return motore.domanda_debriefing(email, lingua)

        @app.post(f"{base}/debriefing/concludi")
        def api_debriefing_concludi(email: str = Depends(chi)):
            return motore.concludi_debriefing(email)

        @app.get(f"{base}/rapporto")
        def api_rapporto(email: str = Depends(chi)):
            motore._solo_alpha("leggere il rapporto dei contenuti")  # PROTEZIONI P0 (F10): informazione interna
            return catalogo.rapporto()

        # -------------------------------------------------------- collaudo alpha, riepilogo (ALPHA-FIX)

        @app.get(f"{base}/spicchi/{{pid}}/rivedi/{{indice}}")
        def api_rivedi(pid: str, indice: int, lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            return motore.rivedi_risposta(email, pid, indice, lingua)

        @app.get(f"{base}/spicchi/{{pid}}/riepilogo")
        def api_riepilogo(pid: str, lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            return motore.riepilogo_spicchio(email, pid, lingua)

        @app.get(f"{base}/spicchi/{{pid}}/interruzione")
        def api_interruzione(pid: str, lingua: str = Depends(lingua_valida), email: str = Depends(chi)):
            # scheda fermata perche' la soglia non era piu' raggiungibile (percorso.interruzione_anticipata): che cosa ripassare
            return motore.interruzione_spicchio(email, pid, lingua)

        @app.post(f"{base}/spicchi/{{pid}}/assumi_superato")
        def api_assumi_superato(pid: str, email: str = Depends(chi)):
            return motore.assumi_superato(email, pid)

    monta_percorso("/api", motore, catalogo, studente, LIVELLO_1)

    # ------------------------------------------------------------ livello 2 «Officina» (corso/officina.py)

    officina_attiva = cfg.prendi("officina", "attiva", tipo=bool)
    if officina_attiva:
        catalogo_l2 = Catalogo(config_officina(cfg))
        stato_l2 = cartella_stato.with_name(cartella_stato.name + "_officina") if cartella_stato else RADICE_PROGETTO / cfg.prendi("officina", "cartella_stato", tipo=str)
        motore_l2 = Motore(catalogo_l2, Archivio(stato_l2, deposito.contenitore(SPAZIO_STATO_OFFICINA, stato_l2)), orologio,
                           vocabolario=Vocabolario.da_config(cfg))
        cancello = Cancello(cfg, motore)
        cornice = Cornice(cfg, catalogo_l2)
        app.state.cornice_officina = cornice
        app.state.catalogo_officina = catalogo_l2
        app.state.motore_officina = motore_l2
        app.state.cancello_officina = cancello

        def studente_officina(request: Request) -> str:
            return cancello.verifica(studente(request))

        monta_percorso("/api/officina", motore_l2, catalogo_l2, studente_officina, LIVELLO_OFFICINA)
        consegna.collega_catalogo(LIVELLO_OFFICINA, catalogo_l2)

        @app.get("/api/officina/cornice")
        def api_cornice(lingua: str = Depends(lingua_valida), email: str = Depends(studente_officina)):
            return cornice.vista(lingua)

        guidati = EserciziGuidati(cfg, catalogo_l2, motore_l2)
        app.state.guidati_officina = guidati

        @app.get("/api/officina/guidati/{eid}")
        def api_guidato(eid: str, lingua: str = Depends(lingua_valida), email: str = Depends(studente_officina)):
            if eid in guidati.esercizi:  # PROTEZIONI P2: solo dopo aver ricevuto la pillola che lo collega
                consegna.autorizza_guidato(LIVELLO_OFFICINA, email, guidati.esercizi[eid].pillola, lingua)
            vista = guidati.vista(email, eid, lingua)
            registro.evento("esercizio_scheda", oggetto=f"{LIVELLO_OFFICINA}{SEPARATORE_OGGETTO}{eid}")
            return vista

        @app.post("/api/officina/guidati/{eid}/passi/{passo}")
        def api_guidato_passo(eid: str, passo: str, dati: TestoPasso, lingua: str = Depends(lingua_valida),
                              email: str = Depends(studente_officina)):
            if eid in guidati.esercizi:
                consegna.autorizza_guidato(LIVELLO_OFFICINA, email, guidati.esercizi[eid].pillola, lingua)
            return guidati.verifica_passo(email, eid, passo, dati.testo, lingua)

    # DISPOSITIVO-SEGNALAZIONI: sfida del legame al dispositivo e pulsante «Segnala» (corso/dispositivo_segnalazioni_rotte.py)
    def chi_e(request: Request) -> tuple[str, str | None]:
        sessione = sessioni.sessione_di(request.cookies.get(nome_cookie))
        return sessione.email, sessione.invito

    segnalazioni = Segnalazioni(cfg, orologio, archivio.cartella, interfaccia,
                                f"{catalogo.corso.id}#{versione.impronta_avvio[:cfg.prendi('segnalazioni', 'contesto', 'caratteri_versione', tipo=int)]}",
                                deposito=deposito)
    dispositivo_segnalazioni_rotte.monta(app, dispositivi, segnalazioni, chi_e, registro)

    @app.get("/api/presentazione")
    def api_presentazione(email: str = Depends(studente)):
        return presentazione

    @app.get("/api/livelli")
    def api_livelli(lingua: str = Depends(lingua_valida), email: str = Depends(studente)):
        if not officina_attiva:
            return {"livelli": [{"numero": 1, "titolo": catalogo.corso.titolo.model_dump()[lingua], "sbloccato": True}]}
        return vista_livelli(cfg, catalogo, catalogo_l2, cancello, email, lingua)

    # ------------------------------------------------------------ bibliografia (ALPHA-FIX)

    # V5 (R1): le fonti non arrivano mai allo studente. Con presentazione.bibliografia.visibile = false la rotta non
    # esiste (404); la bibliografia resta strumento interno (file di dati e strumenti/elenco_fonti.py)
    if cfg.prendi("presentazione", "bibliografia", "visibile", tipo=bool):
        @app.get("/api/bibliografia")
        def api_bibliografia(lingua: str = Depends(lingua_valida), email: str = Depends(studente)):
            return carica_bibliografia(cfg, lingua)

    # ------------------------------------------------------------ esercizi pratici (cantiere esercizi/)

    if cfg.prendi("esercizi", "attivi", tipo=bool):
        from esercizi.motore.portale import monta_esercizi
        # PROTEZIONI P2 (F7): con la consegna accesa un esercizio si apre solo dopo una pillola della sua unita'
        lab_l1 = monta_esercizi(app, cfg, studente, lingua_valida, orologio,
                                cartella_esercizi or (cartella_stato / "esercizi" if cartella_stato else None),
                                permesso=lambda email, numero, lingua: consegna.autorizza_esercizio(LIVELLO_1, email, numero, lingua),
                                file_serviti=file_serviti,
                                dopo_scheda=lambda numero: registro.evento("esercizio_scheda", oggetto=f"{LIVELLO_1}{SEPARATORE_OGGETTO}{numero}"),
                                deposito=deposito)
        if consegna.attiva:
            consegna.collega_esercizi(
                LIVELLO_1, catalogo, unita_per_esercizio_da_config(cfg, "protezioni", "consegna", "esercizi_livello1", inverti=False),
                sorted(lab_l1.esercizi), "protezioni.consegna.esercizi_livello1")
        if officina_attiva:
            # esercizi dell'Officina (7-12): stesso motore e stessa pagina, laboratorio e stato propri, dietro il cancello
            base = cartella_esercizi or (cartella_stato / "esercizi" if cartella_stato else None)
            app.state.esercizi_officina = monta_esercizi(
                app, cfg, studente_officina, lingua_valida, orologio, (base / "officina") if base else None,
                prefisso="/api/officina/esercizi", file_laboratorio=cfg.prendi("officina", "file_laboratorio", tipo=str),
                con_pagina=False, attributo_stato="esercizi_officina", file_serviti=file_serviti,
                permesso=lambda email, numero, lingua: consegna.autorizza_esercizio(LIVELLO_OFFICINA, email, numero, lingua),
                dopo_scheda=lambda numero: registro.evento("esercizio_scheda", oggetto=f"{LIVELLO_OFFICINA}{SEPARATORE_OGGETTO}{numero}"),
                deposito=deposito)
            if consegna.attiva:
                consegna.collega_esercizi(
                    LIVELLO_OFFICINA, catalogo_l2, unita_per_esercizio_da_config(cfg, "officina", "esercizi_per_unita", inverti=True),
                    sorted(app.state.esercizi_officina.esercizi), "officina.esercizi_per_unita")

    # ------------------------------------------------------------ i due finali dell'Officina (LOTTO 3, O10; corso/finale.py)
    if officina_attiva:
        esercizi_l2 = getattr(app.state, "esercizi_officina", None)
        lingua_finale = cfg.prendi("lingue", "predefinita", tipo=str)

        def superati_l2(email: str) -> set[int]:
            return {v["numero"] for v in esercizi_l2.elenco(email, lingua_finale) if v["superato"]}

        finale = Finale(cfg, catalogo_l2, motore_l2, guidati, superati_l2 if esercizi_l2 is not None else None)
        app.state.finale_officina = finale

        @app.get("/api/officina/finale")
        def api_finale(lingua: str = Depends(lingua_valida), email: str = Depends(studente_officina)):
            return finale.stato(email, lingua)

    # ------------------------------------------------------------ fonti mai allo studente (V5, R1; corso/fonti_studente.py)
    if cfg.prendi("fonti_studente", "togli_sigle", tipo=bool):
        corsi = [catalogo.corso] + ([catalogo_l2.corso] if officina_attiva else [])
        ripulitore = Ripulitore(registro_sigle(cfg, corsi), cfg.prendi("fonti_studente", "chiavi_fonte", tipo=list))
        app.state.ripulitore = ripulitore

        @app.middleware("http")
        async def senza_fonti(request: Request, call_next):
            risposta = await call_next(request)
            if not request.url.path.startswith("/api/") or "application/json" not in risposta.headers.get("content-type", ""):
                return risposta
            corpo = b"".join([pezzo async for pezzo in risposta.body_iterator])
            nuovo = ripulitore.corpo_json(corpo)
            pulita = Response(content=nuovo, status_code=risposta.status_code, media_type=risposta.media_type)
            # stesse intestazioni (cookie compresi, anche ripetuti), con la lunghezza del corpo nuovo
            pulita.raw_headers = [(k, v) for k, v in risposta.raw_headers if k.lower() != b"content-length"] + \
                [(b"content-length", str(len(nuovo)).encode("latin-1"))]
            return pulita

    # ------------------------------------------------------------ filigrana invisibile (PROTEZIONI P5; corso/filigrana.py)
    # DOPO il filtro delle fonti: l'ultimo filtro aggiunto lavora per ultimo, sul testo gia' ripulito (quello che lo
    # studente vede). In alpha non aggiunge nulla e lo dichiara nel log e in app.state.filigrana_invisibile.
    installa_filigrana_invisibile(
        app, cfg, lambda request: getattr(sessioni.sessione_se_valida(request.cookies.get(nome_cookie)), "invito", None))

    return app
