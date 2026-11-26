"""Collaudo del profilo BETA in un comando (PROTEZIONI P6, PROGETTO_PROTEZIONI_v01 §2.5).

Uso (dalla radice del progetto, con l'ambiente virtuale del progetto attivo):
    python strumenti/collaudo_beta.py
    python strumenti/collaudo_beta.py --archivio postgres
        (ONLINE-NEON) gli stessi tre passi con l'archivio postgres, su un Postgres LOCALE creato dal collaudo (un
        database nuovo per la misura e uno per il flusso, esercizi/collaudo/pg_prova.py) e cancellato alla fine; le
        prove pytest si allungano con "prove_pytest_postgres". Mai il database vero: la variabile della DSN vera non
        arriva ai passi. Dove Postgres non e' installato (PC di France) il collaudo e' ROSSO e lo dice.
Passi (valori in esercizi/collaudo/flusso_beta.json, sezione "collaudo_beta"):
  1. strumenti/misura_fughe.py --profilo beta (server vero, stato temporaneo): le fughe di "fughe_da_chiudere" devono
     risultare CHIUSE;
  2. esercizi/collaudo/flusso_beta.mjs (browser simulato con la shell vera): il caso d'uso del tester, dall'invito alla
     revoca. Serve Node e jsdom (variabile JSDOM_DIR, oppure node_modules/jsdom nella radice del progetto): se mancano
     il passo e' SALTATO e lo dice la riga AVVISI (come i test delle animazioni in collaudo.ps1);
  3. le prove pytest delle protezioni ("prove_pytest").
Scrive tutto nel file "file_esito" (radice del progetto). Ultime righe: "ESITO: VERDE" o "ESITO: ROSSO" e, se serve,
"AVVISI: ..." (cio' che manca senza essere un guasto: Node o jsdom assenti, con il modo di installarli; una protezione
non ancora realizzata; un sistema senza permessi POSIX, cioe' Windows, dove i file con dati personali non ricevono
permessi ristretti dal codice: corso/permessi_file.py).
Codice d'uscita: 0 = verde (anche con avvisi), 1 = rosso.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Callable

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.errori import ErroreConfigurazione  # noqa: E402
from corso.permessi_file import avviso as avviso_permessi  # noqa: E402
from corso.protezioni import NON_ANCORA_REALIZZATE  # noqa: E402

FILE_BETA = RADICE / "esercizi" / "collaudo" / "flusso_beta.json"
FLUSSO = RADICE / "esercizi" / "collaudo" / "flusso_beta.mjs"
MISURA = RADICE / "strumenti" / "misura_fughe.py"
PREFISSO_AVVISI = "AVVISI:"
VARIABILE_JSDOM = "JSDOM_DIR"


@dataclass
class Passo:
    titolo: str
    codice: int
    uscita: str
    avvisi: list[str] = field(default_factory=list)


Esegui = Callable[[list[str], int, dict], tuple[int, str]]


def esegui_comando(comando: list[str], secondi: int, ambiente: dict) -> tuple[int, str]:
    """Esegue il comando dalla radice del progetto; oltre il tetto di tempo il passo e' rosso (INTERROTTO)."""
    try:
        r = subprocess.run(comando, cwd=RADICE, env=ambiente, capture_output=True, text=True, encoding="utf-8",
                           errors="replace", timeout=secondi)
    except subprocess.TimeoutExpired as e:
        return 1, f"INTERROTTO: oltre {secondi} s (collaudo_beta.secondi_massimi_passo)\n{e.stdout or ''}{e.stderr or ''}"
    return r.returncode, r.stdout + r.stderr


def leggi_config(file: Path = FILE_BETA) -> dict:
    sezione = json.loads(file.read_text(encoding="utf-8")).get("collaudo_beta")
    if not isinstance(sezione, dict):
        raise ErroreConfigurazione(f"{file}: manca la sezione 'collaudo_beta'")
    chiavi = ("fughe_da_chiudere", "esito_chiusa", "porta_misura", "porta_flusso", "raffica_accessi", "prove_pytest",
              "file_esito", "secondi_massimi_passo", "come_installare_node", "come_installare_jsdom")
    mancanti = [k for k in chiavi if k not in sezione]
    if mancanti:
        raise ErroreConfigurazione(f"{file}: collaudo_beta senza le chiavi {mancanti}")
    return sezione


def passo_fughe(cfg: dict, python: str, esegui: Esegui, ambiente: dict, cartella: Path) -> Passo:
    uscita_json = cartella / "fughe_beta.json"
    codice, testo = esegui([python, str(MISURA), "--profilo", "beta", "--porta", str(cfg["porta_misura"]),
                            "--uscita", str(uscita_json), "--raffica", str(cfg["raffica_accessi"])],
                           cfg["secondi_massimi_passo"], ambiente)
    titolo = "MISURA DELLE FUGHE (profilo beta)"
    if codice != 0 or not uscita_json.is_file():
        return Passo(titolo, 1, testo + f"\nmisura non riuscita (codice {codice})")
    esiti = json.loads(uscita_json.read_text(encoding="utf-8"))["esiti"]
    aperte = [f for f in cfg["fughe_da_chiudere"] if esiti.get(f, {}).get("esito") != cfg["esito_chiusa"]]
    righe = [testo, f"Fughe che devono essere {cfg['esito_chiusa']}: {', '.join(cfg['fughe_da_chiudere'])}",
             f"Non chiuse: {', '.join(aperte) if aperte else 'nessuna'}"]
    return Passo(titolo, 1 if aperte else 0, "\n".join(righe))


def cartella_jsdom(ambiente: dict) -> str | None:
    """Cartella che contiene node_modules/jsdom: JSDOM_DIR se indicata (deve esserci jsdom), altrimenti la radice
    del progetto se ce l'ha (npm install --no-save jsdom); None = jsdom non disponibile."""
    indicata = ambiente.get(VARIABILE_JSDOM)
    if indicata:
        if not (Path(indicata) / "node_modules" / "jsdom").is_dir():
            raise ErroreConfigurazione(f"{VARIABILE_JSDOM}={indicata}: non contiene node_modules/jsdom")
        return indicata
    return str(RADICE) if (RADICE / "node_modules" / "jsdom").is_dir() else None


def passo_flusso(cfg: dict, python: str, esegui: Esegui, ambiente: dict, node: str | None) -> Passo:
    titolo = "FLUSSO DEL TESTER NEL BROWSER SIMULATO (flusso_beta.mjs)"
    jsdom = cartella_jsdom(ambiente)
    if node is None or jsdom is None:
        motivo = (f"Node non installato: {cfg['come_installare_node']}" if node is None
                  else f"jsdom non trovato (JSDOM_DIR o node_modules/jsdom nella radice): {cfg['come_installare_jsdom']}")
        return Passo(titolo, 0, f"SALTATO: {motivo}", [f"flusso nel browser simulato saltato: {motivo}"])
    codice, testo = esegui([node, str(FLUSSO), "--porta", str(cfg["porta_flusso"]), "--python", python],
                           cfg["secondi_massimi_passo"], {**ambiente, VARIABILE_JSDOM: jsdom})
    avvisi = [r[len(PREFISSO_AVVISI):].strip() for r in testo.splitlines() if r.startswith(PREFISSO_AVVISI)]
    return Passo(titolo, 0 if codice == 0 else 1, testo, avvisi)


def prepara_postgres(cfg: dict, ambiente: dict):
    """(server di prova, (ambiente della misura, ambiente del flusso)): un database locale nuovo e migrato per passo,
    indicato ai figli con le variabili del collaudo (mai con quella della DSN vera)."""
    from corso import migrazioni_db
    from corso.config import carica_config
    from esercizi.collaudo.pg_prova import PostgresDiProva, controlla_locale, proteggi_ambiente
    mancanti = [k for k in ("archivio_variabile", "archivio_variabile_dsn", "prove_pytest_postgres") if k not in cfg]
    if mancanti:
        raise ErroreConfigurazione(f"{FILE_BETA}: collaudo_beta senza le chiavi {mancanti} (servono a --archivio postgres)")
    config = carica_config()
    messaggio = proteggi_ambiente(config, ambiente)  # la DSN vera non arriva ai passi; una non locale ferma tutto
    if messaggio:
        raise ErroreConfigurazione(messaggio)
    pg = PostgresDiProva()
    try:
        pg.avvia()
        ambienti = []
        for nome in ("collaudo_misura", "collaudo_flusso"):
            dsn = controlla_locale(config, pg.crea_database(nome))
            migrazioni_db.applica(config, dsn, lambda _r: None)
            ambienti.append({**ambiente, cfg["archivio_variabile"]: "postgres", cfg["archivio_variabile_dsn"]: dsn})
    except Exception:
        pg.ferma()
        raise
    return pg, tuple(ambienti)


def passo_pytest(cfg: dict, python: str, esegui: Esegui, ambiente: dict, archivio: str = "file") -> Passo:
    prove = cfg["prove_pytest"] + (cfg["prove_pytest_postgres"] if archivio == "postgres" else [])
    codice, testo = esegui([python, "-m", "pytest", "-p", "no:cacheprovider", *prove],
                           cfg["secondi_massimi_passo"], ambiente)
    return Passo("PROVE DELLE PROTEZIONI (pytest)", 0 if codice == 0 else 1, testo)


def avvisi_protezioni() -> list[str]:
    """Protezioni pretese dal profilo beta ma non ancora realizzate (corso/protezioni.py, NON_ANCORA_REALIZZATE) e,
    su un sistema senza permessi POSIX (Windows), l'avviso sui file con dati personali (corso/permessi_file.py)."""
    avvisi = [f"protezione {'.'.join(c[:-1])} non ancora realizzata (il controllo d'avvio la segnala nel log)"
              for c in NON_ANCORA_REALIZZATE]
    permessi = avviso_permessi()
    return avvisi + ([permessi] if permessi else [])


def scrivi_esito(file: Path, passi: list[Passo], avvisi: list[str], archivio: str = "file") -> bool:
    verde = all(p.codice == 0 for p in passi)
    righe = [f"COLLAUDO BETA - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} - archivio {archivio}"]
    for p in passi:
        righe += ["", f"==================== {p.titolo} ====================", p.uscita.rstrip(), f"codice d'uscita: {p.codice}"]
    righe += ["", "==================== RIEPILOGO ===================="]
    righe += [f"{'VERDE' if p.codice == 0 else 'ROSSO'}  {p.titolo}" for p in passi]
    righe.append(f"ESITO: {'VERDE' if verde else 'ROSSO'}")
    if avvisi:
        righe.append(f"{PREFISSO_AVVISI} {' | '.join(avvisi)}")
    file.write_text("\n".join(righe) + "\n", encoding="utf-8")
    return verde


def in_ambiente_virtuale() -> bool:
    return sys.prefix != sys.base_prefix


def main(argomenti: list[str] | None = None, esegui: Esegui = esegui_comando, ambiente: dict | None = None,
         node: str | None = None, cerca_node: bool = True, stampa: Callable[[str], None] = print) -> int:
    archivio = "file"
    if argomenti == ["--archivio", "postgres"]:
        archivio = "postgres"
    elif argomenti:
        stampa(f"nessun argomento previsto oltre a '--archivio postgres' (trovati {argomenti}): i valori stanno in {FILE_BETA}")
        return 1
    if not in_ambiente_virtuale():
        stampa("attiva prima l'ambiente virtuale del progetto (.venv): il collaudo non parte senza")
        return 1
    try:
        cfg = leggi_config()
        ambiente = dict(os.environ if ambiente is None else ambiente)
        ambiente["PYTHONUTF8"] = "1"
        node = node or (shutil.which("node") if cerca_node else None)
        python = sys.executable
        cartella = Path(tempfile.mkdtemp(prefix="collaudo_beta_"))
        pg = None
        try:
            if archivio == "postgres":
                pg, ambienti = prepara_postgres(cfg, ambiente)
            else:
                ambienti = (ambiente, ambiente)
            passi = [passo_fughe(cfg, python, esegui, ambienti[0], cartella),
                     passo_flusso(cfg, python, esegui, ambienti[1], node),
                     passo_pytest(cfg, python, esegui, ambiente, archivio)]
        finally:
            if pg is not None:
                pg.ferma()
            shutil.rmtree(cartella, ignore_errors=True)
    except ErroreConfigurazione as e:
        stampa(f"ERRORE: {e}")
        return 1
    avvisi = [a for p in passi for a in p.avvisi] + avvisi_protezioni()
    file = RADICE / cfg["file_esito"]
    verde = scrivi_esito(file, passi, avvisi, archivio)
    for p in passi:
        stampa(f"{'VERDE' if p.codice == 0 else 'ROSSO'}  {p.titolo}")
    stampa(f"ESITO: {'VERDE' if verde else 'ROSSO'} (dettagli in {file})")
    if avvisi:
        stampa(f"{PREFISSO_AVVISI} {' | '.join(avvisi)}")
    return 0 if verde else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
