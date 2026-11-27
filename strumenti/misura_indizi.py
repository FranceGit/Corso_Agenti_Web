"""Censimento di cio' che arriva al browser del tester e ricerca degli indizi sulle protezioni (NASCONDI-PROTEZIONI).

Decisione di France del 27/11/2026: in nessuna parte accessibile al beta tester devono esserci riferimenti alle
protezioni della beta (invito e codice a parte). Questo strumento percorre il flusso del tester come un browser,
raccoglie TUTTO cio' che riceve (pagina, file statici, testi dell'interfaccia, risposte delle API raggiunte, codici
d'errore 401/404/409/429, intestazioni; anche i nomi dei campi che il browser manda) e cerca le parole vietate di
config protezioni.indizi (eccezioni motivate in protezioni.indizi.eccezioni).

Uso (dalla radice del progetto, con l'ambiente virtuale attivo):
    python strumenti/misura_indizi.py --porta 9271 --uscita indizi_beta.json
Avvia il server VERO in profilo beta (uvicorn su 127.0.0.1, stato e inviti in una cartella temporanea nuova,
cancellata alla fine), percorre il flusso con HTTP vero e scrive il JSON del censimento (ogni risposta: metodo,
indirizzo, stato, byte) e degli indizi trovati. Ultima riga: "INDIZI: 0" (codice d'uscita 0) oppure
"INDIZI: <n>" con l'elenco (codice d'uscita 1). La stessa ricerca gira in pytest con il client di prova
(tests/test_nascondi_protezioni.py).
"""
from __future__ import annotations

import argparse
import copy
import json
import re
import shutil
import sys
import tempfile
import threading
import time
from dataclasses import asdict, dataclass
from datetime import date
from pathlib import Path
from typing import Callable
from urllib.parse import urlsplit

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.config import Config  # noqa: E402
from corso.errori import ErroreConfigurazione  # noqa: E402

LINGUE_PROVA = ("it", "en")
ESTRATTO = 40  # caratteri di contesto a sinistra e a destra di un indizio, nel rapporto


@dataclass
class Risposta:
    metodo: str
    url: str
    stato: int
    intestazioni: dict[str, str]
    tipo: str
    corpo: str
    inviato: dict | None = None  # corpo JSON mandato dal browser (si vede nella scheda Rete)


@dataclass
class Indizio:
    url: str
    dove: str  # intestazione | chiave | testo | inviato
    parola: str
    estratto: str


@dataclass
class Eccezione:
    parola: str
    contesto: re.Pattern


class Regole:
    """Le parole vietate e le eccezioni di config protezioni.indizi (ogni voce = espressione regolare)."""

    def __init__(self, cfg: Config):
        def compila(voce: str, dove: str) -> re.Pattern:
            try:
                return re.compile(voce, re.IGNORECASE)
            except re.error as e:
                raise ErroreConfigurazione(f"{cfg.origine}: protezioni.indizi.{dove}: espressione non valida {voce!r} ({e})") from e

        self.ovunque = [(v, compila(v, "ovunque")) for v in cfg.prendi("protezioni", "indizi", "ovunque", tipo=list)]
        self.nei_contenuti = [(v, compila(v, "nei_contenuti")) for v in cfg.prendi("protezioni", "indizi", "nei_contenuti", tipo=list)]
        if not self.ovunque or not self.nei_contenuti:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.indizi.ovunque e nei_contenuti non possono essere vuoti")
        noti = {v for v, _ in self.ovunque} | {v for v, _ in self.nei_contenuti}
        self.zone = cfg.prendi("protezioni", "indizi", "zone_didattiche", tipo=list)
        self.eccezioni: list[Eccezione] = []
        for i, e in enumerate(cfg.prendi("protezioni", "indizi", "eccezioni", tipo=list)):
            if not isinstance(e, dict) or e.get("parola") not in noti or not e.get("contesto") or not e.get("_why"):
                raise ErroreConfigurazione(f"{cfg.origine}: protezioni.indizi.eccezioni[{i}] deve avere 'parola' (una voce "
                                           "degli elenchi), 'contesto' e il suo '_why'")
            self.eccezioni.append(Eccezione(e["parola"], compila(e["contesto"], f"eccezioni[{i}].contesto")))

    def didattica(self, url: str) -> bool:
        percorso = urlsplit(url).path
        return any(percorso.startswith(z) for z in self.zone)

    def cerca(self, testo: str, didattico: bool) -> list[tuple[str, str]]:
        trovate = []
        for voce, schema in (self.nei_contenuti if didattico else self.ovunque):
            for m in schema.finditer(testo):
                if any(any(c.start() <= m.start() and m.end() <= c.end() for c in e.contesto.finditer(testo))
                       for e in self.eccezioni if e.parola == voce):
                    continue
                trovate.append((voce, testo[max(0, m.start() - ESTRATTO):m.end() + ESTRATTO].replace("\n", " ")))
        return trovate


def _chiavi_e_testi(valore, chiavi: list[str], testi: list[str]) -> None:
    if isinstance(valore, dict):
        for k, v in valore.items():
            chiavi.append(str(k))
            _chiavi_e_testi(v, chiavi, testi)
    elif isinstance(valore, list):
        for v in valore:
            _chiavi_e_testi(v, chiavi, testi)
    elif isinstance(valore, str):
        testi.append(valore)


def indizi(risposte: list[Risposta], regole: Regole) -> list[Indizio]:
    trovati: list[Indizio] = []

    def aggiungi(url, dove, coppie):
        trovati.extend(Indizio(url, dove, p, e) for p, e in coppie)

    for r in risposte:
        didattico = regole.didattica(r.url) and r.stato < 400  # un rifiuto non e' contenuto: elenco completo
        aggiungi(r.url, "intestazione", regole.cerca("\n".join(f"{k}: {v}" for k, v in r.intestazioni.items()), False))
        if r.inviato is not None:
            chiavi: list[str] = []
            _chiavi_e_testi(r.inviato, chiavi, [])
            aggiungi(r.url, "inviato", regole.cerca("\n".join(chiavi), False))
        if "json" in r.tipo:
            try:
                dati = json.loads(r.corpo)
            except ValueError:
                aggiungi(r.url, "testo", regole.cerca(r.corpo, didattico))
                continue
            chiavi, testi = [], []
            _chiavi_e_testi(dati, chiavi, testi)
            aggiungi(r.url, "chiave", regole.cerca("\n".join(chiavi), didattico))
            aggiungi(r.url, "testo", regole.cerca("\n".join(testi), didattico))
        else:
            aggiungi(r.url, "testo", regole.cerca(r.corpo, didattico))
    return trovati


# ------------------------------------------------------------ il flusso del tester

class Flusso:
    """Percorre il flusso del tester. `nuovo_browser(coppia=None, pronto=True)` restituisce un client (httpx.Client o
    TestClient) che a ogni POST /api/accesso aggiunge la prova d'avvio come la shell; `.coppia` = le sue chiavi.
    `apri_officina()` apre il cancello dell'Officina (come dopo il livello 1 completato); `guidati` = id degli
    esercizi guidati dell'Officina da aprire."""

    def __init__(self, cfg: Config, nuovo_browser: Callable, apri_officina: Callable[[], None], guidati: list[str]):
        self.cfg = cfg
        self.guidati = guidati
        self.nuovo_browser = nuovo_browser
        self.apri_officina = apri_officina
        self.risposte: list[Risposta] = []

    def chiama(self, client, metodo: str, url: str, json_inviato: dict | None = None) -> Risposta:
        r = client.request(metodo, url, json=json_inviato) if json_inviato is not None else client.request(metodo, url)
        tipo = r.headers.get("content-type", "")
        inviato = None
        if json_inviato is not None:
            inviato = json.loads(r.request.content.decode("utf-8")) if r.request.content else json_inviato
        risposta = Risposta(metodo, url, r.status_code, dict(r.headers), tipo, r.text, inviato)
        self.risposte.append(risposta)
        return risposta

    def get(self, client, url: str) -> Risposta:
        return self.chiama(client, "GET", url)

    def post(self, client, url: str, corpo: dict | None = None) -> Risposta:
        return self.chiama(client, "POST", url, corpo if corpo is not None else {})

    def entra(self, email: str, codice: str, coppia=None, pronto: bool = True):
        c = self.nuovo_browser(coppia, pronto)
        r = self.post(c, "/api/accesso", {"email": email, "codice": codice})
        return c, r

    def percorri(self, email: str, codice: str, raffica: int) -> list[Risposta]:
        cfg = self.cfg
        anonimo = self.nuovo_browser(None, True)
        for url in ("/", "/shell/index.html", "/shell/app.js", "/shell/app.css", "/api/lingue",
                    *(f"/api/interfaccia?lingua={x}" for x in LINGUE_PROVA), "/api/avvio/sfida",
                    cfg.prendi("server", "percorso_controllo_salute", tipo=str), "/robots.txt", "/favicon.ico",
                    "/pagina-inesistente", "/api/stato?lingua=it", "/protetto/kit/kit_animazioni.js",
                    "/protetto/esercizi/esercizi.js"):
            self.get(anonimo, url)
        self.post(anonimo, "/api/accesso", {"email": email, "codice": "SBAGLIATO-0000"})
        tester, r = self.entra(email, codice)
        if r.stato != 200:
            raise RuntimeError(f"accesso del tester rifiutato: {r.stato} {r.corpo[:200]}")
        coppia = tester.coppia
        for url in ("/api/presentazione", "/api/livelli?lingua=it", "/api/stato?lingua=it", "/api/stato?lingua=en",
                    "/api/percorso?lingua=it", "/protetto/kit/kit_animazioni.js", "/protetto/esercizi/esercizi.js",
                    "/protetto/esercizi/esercizi.css", "/api/segnalazioni/regole", "/api/esercizi?lingua=it",
                    "/api/officina/stato?lingua=it", "/api/debriefing", "/api/pillole/inesistente?lingua=it",
                    "/protetto/animazioni/inesistente.js"):
            self.get(tester, url)
        pids = self._pillole(tester, "/api")
        self._studia(tester, "/api", pids[0])
        self.get(tester, "/api/esercizi/1?lingua=it")
        self.post(tester, "/api/risposta?lingua=it", {"posizione": 0})  # fuori sequenza: 409
        # Officina (cancello aperto come dopo il livello 1)
        self.apri_officina()
        for url in ("/api/livelli?lingua=it", "/api/officina/stato?lingua=it", "/api/officina/cornice?lingua=it",
                    "/api/officina/esercizi?lingua=it", "/api/officina/finale?lingua=it"):
            self.get(tester, url)
        pids_l2 = self._pillole(tester, "/api/officina")
        self._studia(tester, "/api/officina", pids_l2[0])
        for eid in self.guidati:  # esercizi guidati dell'Officina (dopo la pillola che li collega, altrimenti 409)
            self.get(tester, f"/api/officina/guidati/{eid}?lingua=it")
        # schede nuove fino al rifiuto del ritmo di studio (429), dal livello 1
        for pid in pids[1:]:
            r = self.get(tester, f"/api/pillole/{pid}?lingua=it")
            if r.stato == 429:
                self.get(tester, f"/api/pillole/{pid}?lingua=en")
                break
        # sessione chiusa da un altro accesso dallo stesso browser (un'altra scheda): la vecchia riceve 401
        altra_scheda, _ = self.entra(email, codice, coppia)
        self.get(tester, "/api/stato?lingua=it")
        # un altro browser con email e codice giusti, poi una finestra anonima
        self.entra(email, codice)
        self.entra(email, codice, pronto=False)
        self.post(altra_scheda, "/api/uscita")
        self.get(altra_scheda, "/api/stato?lingua=it")  # dopo l'uscita: 401
        # raffica di richieste dalla stessa persona: rifiuto per troppe richieste (429)
        ultima, _ = self.entra(email, codice, coppia)
        for _ in range(raffica):
            r = self.chiama(ultima, "GET", "/api/stato?lingua=it")
            if r.stato == 429:
                break
        return self.risposte

    def _pillole(self, client, base: str) -> list[str]:
        r = self.get(client, f"{base}/percorso?lingua=it")
        return [s["pillola"] for anello in json.loads(r.corpo)["anelli"] for s in anello["spicchi"]]

    def _studia(self, client, base: str, pid: str) -> None:
        """Una scheda: contenuto (IT e EN), animazione, domanda, risposta, revisione e riepilogo."""
        vista = json.loads(self.get(client, f"{base}/pillole/{pid}?lingua=it").corpo)
        self.get(client, f"{base}/pillole/{pid}?lingua=en")
        componente = (vista.get("lezione") or {}).get("componente")
        if componente:
            self.get(client, f"/protetto/animazioni/{componente}.js")
        self.post(client, f"{base}/spicchi/{pid}/inizia")
        self.get(client, f"{base}/spicchi/{pid}/domanda?lingua=it")
        self.post(client, f"{base}/risposta?lingua=it", {"posizione": 0})
        self.get(client, f"{base}/spicchi/{pid}/rivedi/0?lingua=it")
        self.get(client, f"{base}/spicchi/{pid}/riepilogo?lingua=it")
        self.get(client, f"{base}/spicchi/{pid}/interruzione?lingua=it")


def censimento(risposte: list[Risposta]) -> list[dict]:
    return [{"metodo": r.metodo, "url": r.url, "stato": r.stato, "tipo": r.tipo.split(";")[0], "byte": len(r.corpo.encode("utf-8")),
             **({"errore": _errore(r)} if r.stato >= 400 and "json" in r.tipo else {})} for r in risposte]


def _errore(r: Risposta):
    try:
        return json.loads(r.corpo).get("errore") or json.loads(r.corpo).get("detail")
    except (ValueError, AttributeError):
        return None


# ------------------------------------------------------------ server vero (uso da riga di comando)

class BrowserHttp:
    """Client HTTP vero che si comporta come la shell: prova d'avvio all'accesso e cookie rimandato a mano (il
    cookie Secure non viaggia su http: come il browser dietro HTTPS)."""

    def __init__(self, base: str, nome_cookie: str, coppia=None, pronto: bool = True):
        import httpx
        from corso.dispositivo_chiavi import nuova_coppia_di_prova
        self.client = httpx.Client(base_url=base, timeout=60)
        self.nome_cookie = nome_cookie
        self.coppia = coppia or nuova_coppia_di_prova()
        self.pronto = pronto

    def request(self, metodo: str, url: str, json=None):
        if metodo == "POST" and url == "/api/accesso" and json is not None:
            json = {**json, **prova_avvio(lambda u: self.client.get(u).json(), json["email"], self.coppia, self.pronto)}
        r = self.client.request(metodo, url, json=json) if json is not None else self.client.request(metodo, url)
        valore = r.cookies.get(self.nome_cookie)
        if valore:
            self.client.headers["cookie"] = f"{self.nome_cookie}={valore}"
        return r


def prova_avvio(leggi_json: Callable[[str], dict], email: str, coppia, pronto: bool) -> dict:
    """Il campo d'avvio che la shell aggiunge all'accesso (vuoto se il legame e' spento)."""
    from corso.dispositivo import CAMPO_ACCESSO, CAMPO_FIRMA, CAMPO_PRONTO, CAMPO_SIGILLO, Dispositivi
    from corso.dispositivo_chiavi import firma_di_prova
    from corso.dispositivo_segnalazioni_rotte import ROTTA_SFIDA
    sfida = leggi_json(ROTTA_SFIDA)
    if not sfida.get("attivo"):
        return {}
    if not pronto:
        return {CAMPO_ACCESSO: {CAMPO_PRONTO: False}}
    privata, pubblica = coppia
    messaggio = Dispositivi.messaggio(sfida["prefisso"], email, sfida["sfida"])
    return {CAMPO_ACCESSO: {CAMPO_PRONTO: True, CAMPO_SIGILLO: pubblica, "sfida": sfida["sfida"],
                            CAMPO_FIRMA: firma_di_prova(privata, messaggio)}}


def main(argomenti: list[str] | None = None) -> int:
    import uvicorn

    from corso.app import crea_app
    from corso.config import carica_config
    from corso.inviti import TabellaInviti
    from corso.protezioni import PROFILO_BETA, config_di_profilo
    from strumenti.misura_fughe import Orologio, prepara_segreto_di_misura

    ap = argparse.ArgumentParser()
    ap.add_argument("--porta", type=int, required=True)
    ap.add_argument("--uscita", required=True)
    ap.add_argument("--raffica", type=int, default=None,
                    help="richieste di fila per arrivare al 429 (predefinito: il limite per utente di config + 5)")
    a = ap.parse_args(argomenti)
    tmp = Path(tempfile.mkdtemp(prefix="misura_indizi_"))
    server = None
    try:
        dati = copy.deepcopy(config_di_profilo(carica_config(), PROFILO_BETA)._dati)
        dati["percorsi_file"]["inviti"] = str(tmp / "inviti" / "inviti.json")  # tabella di prova, mai quella vera
        cfg = Config(dati, "config di misura indizi [beta]")
        prepara_segreto_di_misura(cfg)
        orologio = Orologio()
        email = "tester.indizi@esempio.invalid"
        codice = TabellaInviti(cfg, orologio, crea_se_manca=True).aggiungi(email, nda=date.today())[1]
        app = crea_app(cfg, orologio=orologio, cartella_stato=tmp / "stato", cartella_esercizi=tmp / "esercizi")
        server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=a.porta, log_level="error"))
        threading.Thread(target=server.run, daemon=True).start()
        for _ in range(200):
            if server.started:
                break
            time.sleep(0.1)
        base = f"http://127.0.0.1:{a.porta}"
        nome_cookie = cfg.prendi("account", "nome_cookie", tipo=str)

        def apri_officina():
            st = app.state.motore.stato(email)
            st.percorsi_completati = 1
            app.state.motore.archivio.salva(st)

        raffica = a.raffica or cfg.prendi("protezioni", "limiti", "richieste_per_utente", "massimo", tipo=int) + 5
        flusso = Flusso(cfg, lambda coppia, pronto: BrowserHttp(base, nome_cookie, coppia, pronto), apri_officina,
                        sorted(app.state.guidati_officina.esercizi))
        risposte = flusso.percorri(email, codice, raffica)
        trovati = indizi(risposte, Regole(cfg))
        stati = sorted({r.stato for r in risposte})
        uscita = {"risposte": len(risposte), "stati": stati, "censimento": censimento(risposte),
                  "indizi": [asdict(i) for i in trovati]}
        Path(a.uscita).write_text(json.dumps(uscita, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"risposte raccolte: {len(risposte)}, stati HTTP {stati}")
        for i in trovati:
            print(f"INDIZIO {i.url} [{i.dove}] {i.parola!r}: …{i.estratto}…")
        print(f"INDIZI: {len(trovati)}")
        return 0 if not trovati else 1
    finally:
        if server is not None:
            server.should_exit = True
            time.sleep(0.5)
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
