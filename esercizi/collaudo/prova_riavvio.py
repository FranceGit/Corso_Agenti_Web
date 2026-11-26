"""Prova «riavvio» della beta online (ONLINE-NEON, 26/11/2026): come Render gratuito, che a ogni riavvio azzera il disco.

1. Postgres LOCALE di prova (esercizi/collaudo/pg_prova.py), schema migrato.
2. Server beta vero in un processo (server_collaudo.py PORTA CARTELLA1 --beta, archivio postgres di collaudo): un tester
   entra con il suo invito, apre schede (consegna con quota), risponde a una domanda, consegna l'esercizio 1.
3. Server FERMATO, CARTELLA1 cancellata (disco azzerato).
4. Server riacceso su CARTELLA2 vuota (--beta-riavvio, nessun invito creato): lo stesso browser (stesso cookie) deve
   ritrovare sessione, progressi, quota, verbale dell'esercizio e registro; il suo codice d'invito vale ancora.
Uso: python esercizi/collaudo/prova_riavvio.py PORTA   (stampa i passi e "PROVA RIAVVIO: VERDE|ROSSO"; codice 0/1)
Parametri del collaudo da esercizi/collaudo/flusso_beta.json (file d'informazioni, attesa del server).
"""
from __future__ import annotations

import json
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx

RADICE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RADICE))

from corso import migrazioni_db  # noqa: E402
from corso.config import carica_config  # noqa: E402
from corso.protezioni import variabile_segreto_filigrana  # noqa: E402
from esercizi.collaudo.archivio_collaudo import variabili  # noqa: E402
from esercizi.collaudo.pg_prova import PostgresDiProva, controlla_locale, proteggi_ambiente  # noqa: E402

SERVER = Path(__file__).with_name("server_collaudo.py")


class Prova:
    def __init__(self):
        self.esiti: list[tuple[bool, str]] = []

    def controlla(self, condizione: bool, testo: str) -> None:
        self.esiti.append((bool(condizione), testo))
        print(("OK    " if condizione else "ERRORE ") + testo, flush=True)


def avvia(porta: int, cartella: Path, opzione: str, ambiente: dict, attesa: int) -> subprocess.Popen:
    proc = subprocess.Popen([sys.executable, str(SERVER), str(porta), str(cartella), opzione], cwd=RADICE, env=ambiente,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    percorso = carica_config().prendi("server", "percorso_controllo_salute", tipo=str)
    fine = time.time() + attesa
    while time.time() < fine:
        if proc.poll() is not None:
            raise RuntimeError(f"il server non e' partito: {proc.stdout.read()[-2000:]}")
        try:
            if httpx.get(f"http://127.0.0.1:{porta}{percorso}", timeout=2).status_code == 200:
                return proc
        except httpx.HTTPError:
            pass
        time.sleep(0.5)
    proc.terminate()
    raise RuntimeError(f"il server non risponde entro {attesa} s")


def ferma(proc: subprocess.Popen) -> None:
    proc.terminate()
    try:
        proc.wait(timeout=30)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait()


def registro(cartella: Path, ambiente: dict) -> list[dict]:
    uscita = subprocess.run([sys.executable, str(SERVER), "registro", str(cartella)], cwd=RADICE, env=ambiente,
                            capture_output=True, text=True, check=True).stdout
    return [json.loads(r) for r in uscita.splitlines() if r.strip()]


class Browser:
    """Client HTTP che rimanda il cookie di sessione anche su http (il cookie della beta e' Secure: dietro HTTPS il
    browser lo rimanda; qui la prova parla in chiaro su 127.0.0.1)."""

    def __init__(self, base: str, nome_cookie: str):
        self.base = base
        self.nome = nome_cookie
        self.token: str | None = None

    def richiesta(self, metodo: str, percorso: str, **kw) -> httpx.Response:
        intestazioni = {"Cookie": f"{self.nome}={self.token}"} if self.token else {}
        r = httpx.request(metodo, self.base + percorso, headers=intestazioni, timeout=60, **kw)
        nuovo = r.cookies.get(self.nome)
        if nuovo:
            self.token = nuovo
        return r


def main(argomenti: list[str]) -> int:
    porta = int(argomenti[0])
    cfg = carica_config()
    beta = json.loads((RADICE / "esercizi" / "collaudo" / "flusso_beta.json").read_text(encoding="utf-8"))
    attesa = beta["flusso"]["secondi_attesa_server"]
    ambiente = dict(os.environ)
    messaggio = proteggi_ambiente(cfg, ambiente)  # la DSN vera non arriva al server di prova
    if messaggio:
        print(messaggio)
        return 1
    var_archivio, var_dsn = variabili()
    variabile_segreto = variabile_segreto_filigrana(cfg)
    ambiente.setdefault(variabile_segreto, secrets.token_hex(
        cfg.prendi("protezioni", "filigrana_invisibile", "byte_minimi_segreto", tipo=int)))  # stesso segreto ai due avvii
    p = Prova()
    pg = PostgresDiProva()
    base = Path(tempfile.mkdtemp(prefix="prova_riavvio_"))
    proc = None
    try:
        dsn = controlla_locale(cfg, pg.avvia())
        migrazioni_db.applica(cfg, dsn, lambda _r: None)
        ambiente.update({var_archivio: "postgres", var_dsn: dsn, "PYTHONUTF8": "1"})
        disco1, disco2 = base / "disco1", base / "disco2"
        proc = avvia(porta, disco1, "--beta", ambiente, attesa)
        info = json.loads((disco1 / beta["flusso"]["file_info"]).read_text(encoding="utf-8"))
        tester = info["inviti"][0]
        b = Browser(f"http://127.0.0.1:{porta}", cfg.prendi("account", "nome_cookie", tipo=str))
        r = b.richiesta("POST", "/api/accesso", json={"email": tester["email"], "codice": tester["codice"]})
        p.controlla(r.status_code == 200 and b.token, f"primo avvio: il tester entra con il suo invito ({r.status_code})")
        pillole = [s["pillola"] for a in b.richiesta("GET", "/api/percorso?lingua=it").json()["anelli"] for s in a["spicchi"]]
        aperte = [b.richiesta("GET", f"/api/pillole/{pid}?lingua=it").status_code for pid in pillole[:3]]
        p.controlla(aperte == [200, 200, 200], f"primo avvio: 3 schede consegnate {aperte}")
        b.richiesta("POST", f"/api/spicchi/{pillole[0]}/inizia")
        b.richiesta("GET", f"/api/spicchi/{pillole[0]}/domanda?lingua=it")
        risposta = b.richiesta("POST", "/api/risposta?lingua=it", json={"posizione": 1})
        p.controlla(risposta.status_code == 200, "primo avvio: una risposta data")
        b.richiesta("GET", "/api/esercizi/1?lingua=it")
        verbale = b.richiesta("POST", "/api/esercizi/1/verifica").json()
        p.controlla("voto" in verbale, f"primo avvio: esercizio 1 consegnato (voto {verbale.get('voto')})")
        stato_prima = b.richiesta("GET", "/api/stato?lingua=it").json()
        righe_prima = registro(disco1, ambiente)
        p.controlla(len(righe_prima) > 0, f"primo avvio: registro con {len(righe_prima)} righe")

        ferma(proc)
        proc = None
        shutil.rmtree(disco1)  # disco azzerato, come Render a ogni riavvio
        p.controlla(not disco1.exists(), "server fermato e disco temporaneo cancellato")

        proc = avvia(porta, disco2, "--beta-riavvio", ambiente, attesa)
        r = b.richiesta("GET", "/api/stato?lingua=it")
        stato_dopo = r.json() if r.status_code == 200 else {}
        senza = lambda s: {k: v for k, v in s.items() if k != "filigrana"}  # noqa: E731
        p.controlla(r.status_code == 200, f"dopo il riavvio: la sessione vale ancora ({r.status_code})")
        p.controlla(senza(stato_dopo) == senza(stato_prima) and stato_prima,
                    f"dopo il riavvio: progressi identici (salute {stato_dopo.get('salute')})")
        rilettura = b.richiesta("GET", f"/api/pillole/{pillole[0]}?lingua=it").status_code
        p.controlla(rilettura == 200, "dopo il riavvio: una scheda gia' ricevuta si rilegge")
        tentativi = b.richiesta("GET", "/api/esercizi/1/tentativi").json().get("tentativi", [])
        p.controlla(len(tentativi) == 1 and tentativi[0]["voto"] == verbale.get("voto"),
                    f"dopo il riavvio: verbale dell'esercizio 1 presente ({tentativi})")
        righe_dopo = registro(disco2, ambiente)
        p.controlla(righe_dopo[:len(righe_prima)] == righe_prima, f"dopo il riavvio: registro conservato ({len(righe_dopo)} righe)")
        nuovo = Browser(b.base, b.nome)
        r = nuovo.richiesta("POST", "/api/accesso", json={"email": tester["email"], "codice": tester["codice"]})
        p.controlla(r.status_code == 200, f"dopo il riavvio: l'invito vale ancora ({r.status_code})")
        r = b.richiesta("GET", "/api/stato?lingua=it")
        p.controlla(r.status_code == 401 and r.json().get("errore") == "sessione_sostituita",
                    "dopo il riavvio: un dispositivo alla volta (il primo browser e' sostituito)")
        p.controlla(not (base / "disco2" / "inviti").exists() and not (base / "disco2" / "registro_accessi").exists(),
                    "dopo il riavvio: nessun invito o registro su disco (tutto nel database)")
        p.controlla(all("@" not in json.dumps(r) for r in righe_dopo), "registro senza email")
    except Exception as e:  # noqa: BLE001 (la prova dice perche' e' rossa)
        p.controlla(False, f"interrotta: {type(e).__name__}: {e}")
    finally:
        if proc is not None:
            ferma(proc)
        pg.ferma()
        shutil.rmtree(base, ignore_errors=True)
    verde = all(ok for ok, _ in p.esiti)
    print(f"PROVA RIAVVIO: {'VERDE' if verde else 'ROSSO'} ({sum(ok for ok, _ in p.esiti)}/{len(p.esiti)} controlli)")
    return 0 if verde else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
