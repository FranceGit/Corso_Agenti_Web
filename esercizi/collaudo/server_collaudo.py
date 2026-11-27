"""Server del collaudo nel browser simulato: il portale vero, con stato in una cartella temporanea.

Le lezioni sono copiate solo se il loro modulo JS esiste (i cantieri paralleli delle lezioni lasciano a volte
file a meta' lavoro): cosi' il collaudo degli esercizi non dipende dal loro stato intermedio.
Uso: python esercizi/collaudo/server_collaudo.py PORTA CARTELLA_TEMPORANEA [--filigrana | --segnala | --beta]
--segnala (MESSAGGI-SEGNALA): applica le modifiche di esercizi/collaudo/segnala_collaudo.json (pulsante «Segnala»
acceso, profilo alpha con accesso stub), per tests_js/segnala_testata_chrome.mjs.
--filigrana (PROTEZIONI P4): applica le modifiche di esercizi/collaudo/filigrana_collaudo.json (filigrana visibile
accesa, profilo alpha con accesso stub), per tests_js/layout_chrome.mjs --filigrana.
--beta (PROTEZIONI P6): profilo BETA vero (config/profilo_beta.json) con sopra la sezione "modifiche" di
esercizi/collaudo/flusso_beta.json; tabella degli inviti in CARTELLA (mai quella vera), inviti creati con
strumenti/inviti.py, orologio del collaudo spostabile (file CARTELLA/<flusso.file_orologio>, secondi di scarto) e
un file d'informazioni per esercizi/collaudo/flusso_beta.mjs (CARTELLA/<flusso.file_info>: codici degli inviti di
prova, quota, pillole). Tutto sta nella cartella temporanea, che flusso_beta.mjs cancella alla fine.
Uso degli strumenti degli inviti sulla stessa tabella (es. revoca durante il collaudo):
    python esercizi/collaudo/server_collaudo.py inviti CARTELLA_TEMPORANEA revoca --email x@esempio.invalid
Righe del registro degli accessi del collaudo beta (una riga JSON per evento, dall'archivio in uso):
    python esercizi/collaudo/server_collaudo.py registro CARTELLA_TEMPORANEA
Segnalazioni del collaudo beta (DISPOSITIVO-SEGNALAZIONI, strumenti/segnalazioni.py sullo stesso archivio):
    python esercizi/collaudo/server_collaudo.py segnalazioni CARTELLA_TEMPORANEA scarica --cartella USCITA
ONLINE-NEON: con le variabili d'ambiente del collaudo postgres (esercizi/collaudo/archivio_collaudo.py) il profilo
beta usa l'archivio postgres LOCALE di prova invece dei file della cartella temporanea.
--beta-riavvio (ONLINE-NEON): il server beta di prima riacceso su una CARTELLA nuova (disco azzerato, come Render) senza
creare inviti ne' file d'informazioni: inviti, sessioni, progressi e registro devono arrivare dall'archivio postgres
(esercizi/collaudo/prova_riavvio.py).
"""
from __future__ import annotations

import json
import os
import secrets
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import uvicorn  # noqa: E402

from corso.app import crea_app  # noqa: E402
from corso.config import Config  # noqa: E402
from corso.errori import ErroreConfigurazione  # noqa: E402
from corso.protezioni import PROFILO_BETA, PREFISSO_DOCUMENTAZIONE, config_di_profilo, variabile_segreto_filigrana  # noqa: E402
from esercizi.tests.conftest import config_portale  # noqa: E402
from esercizi.collaudo.archivio_collaudo import config_archivio_collaudo  # noqa: E402

FILE_FILIGRANA = Path(__file__).with_name("filigrana_collaudo.json")
FILE_SEGNALA = Path(__file__).with_name("segnala_collaudo.json")  # MESSAGGI-SEGNALA
FILE_BETA = Path(__file__).with_name("flusso_beta.json")
OPZIONE_FILIGRANA = "--filigrana"
OPZIONE_BETA = "--beta"
OPZIONE_RIAVVIO = "--beta-riavvio"  # ONLINE-NEON: stesso server beta, senza creare inviti (prova «riavvio» sul database)
OPZIONE_SEGNALA = "--segnala"  # MESSAGGI-SEGNALA: alpha con il pulsante «Segnala» acceso (prova geometrica della testata)
OPZIONI = (OPZIONE_FILIGRANA, OPZIONE_BETA, OPZIONE_RIAVVIO, OPZIONE_SEGNALA)
COMANDO_INVITI = "inviti"
COMANDO_REGISTRO = "registro"
COMANDO_SEGNALAZIONI = "segnalazioni"  # DISPOSITIVO-SEGNALAZIONI: strumenti/segnalazioni.py sull'archivio del collaudo
CARTELLA_STUDENTI = "studenti"
PREFISSO_CODICE = "CODICE PERSONALE"  # riga stampata da strumenti/inviti.py aggiungi: "...: <codice>"


def applica_modifiche(cfg: Config, modifiche: dict, origine: str) -> Config:
    """La config con le modifiche {"a.b.c": valore} (le chiavi _why... sono documentazione). Una chiave che non esiste
    nella config e' un errore che la nomina: nessuna chiave nuova inventata dal collaudo."""
    dati = json.loads(json.dumps(cfg._dati))
    for percorso, valore in modifiche.items():
        if percorso.startswith(PREFISSO_DOCUMENTAZIONE):
            continue
        *sopra, ultima = percorso.split(".")
        nodo = dati
        for chiave in sopra:
            nodo = nodo.get(chiave) if isinstance(nodo, dict) else None
        if not isinstance(nodo, dict) or ultima not in nodo:
            raise ErroreConfigurazione(f"{origine}: la chiave '{percorso}' non esiste nella config")
        nodo[ultima] = valore
    return Config(dati, f"{cfg.origine} + {Path(origine).name}")


def con_modifiche(cfg: Config, file: Path) -> Config:
    return applica_modifiche(cfg, json.loads(file.read_text(encoding="utf-8")), str(file))


def leggi_beta(file: Path = FILE_BETA) -> dict:
    """flusso_beta.json: sezioni "modifiche" (config) e "flusso" (dati del collaudo); una sezione mancante e' un errore."""
    dati = json.loads(file.read_text(encoding="utf-8"))
    for sezione in ("modifiche", "flusso"):
        if not isinstance(dati.get(sezione), dict):
            raise ErroreConfigurazione(f"{file}: manca la sezione '{sezione}'")
    return dati


class OrologioCollaudo:
    """Ora vera + scarto in secondi letto dal file del collaudo a ogni chiamata (flusso_beta.mjs lo scrive per far
    passare finestre dei limiti, quota e scadenze senza aspettare). File assente o illeggibile = errore."""

    def __init__(self, file: Path):
        self.file = file

    def scarto(self) -> int:
        try:
            return int(self.file.read_text(encoding="utf-8").strip())
        except (OSError, ValueError) as e:
            raise ErroreConfigurazione(f"orologio del collaudo: file {self.file} assente o non intero ({e})") from e

    def __call__(self) -> datetime:
        return datetime.now(timezone.utc) + timedelta(seconds=self.scarto())


def config_beta(cartella: Path, beta: dict) -> Config:
    """Config del collaudo beta: config vera del portale + profilo beta + modifiche del collaudo, inviti in CARTELLA."""
    cfg = applica_modifiche(config_di_profilo(config_portale(cartella), PROFILO_BETA), beta["modifiche"], str(FILE_BETA))
    dati = json.loads(json.dumps(cfg._dati))
    dati["percorsi_file"]["inviti"] = str(cartella / "inviti" / "inviti.json")  # tabella di prova, mai quella vera
    # DISPOSITIVO-SEGNALAZIONI: gli strumenti (libera-dispositivo, segnalazioni) trovano i dati dove li scrive il server
    dati["percorsi_file"]["cartella_stato_studenti"] = str(cartella / CARTELLA_STUDENTI)
    return config_archivio_collaudo(Config(dati, f"{cfg.origine} [collaudo beta]"))


def strumento_inviti(cfg: Config, orologio, argomenti: list[str]) -> tuple[int, list[str]]:
    """strumenti/inviti.py sulla tabella del collaudo; restituisce (codice d'uscita, righe stampate)."""
    from strumenti import inviti
    righe: list[str] = []
    return inviti.main(argomenti, cfg=cfg, orologio=orologio, stampa=righe.append), righe


def prepara_beta(cartella: Path) -> tuple[Config, OrologioCollaudo, dict]:
    """Prepara la cartella del collaudo beta: orologio a scarto zero, inviti di prova, file d'informazioni."""
    beta = leggi_beta()
    flusso = beta["flusso"]
    orologio = OrologioCollaudo(cartella / flusso["file_orologio"])
    orologio.file.write_text("0", encoding="utf-8")
    cfg = config_beta(cartella, beta)
    variabile = variabile_segreto_filigrana(cfg)
    if cfg.prendi("protezioni", "filigrana_invisibile", "attiva", tipo=bool) and not os.environ.get(variabile):
        # solo collaudo: segreto casuale lungo quanto chiede la config, mai scritto su disco (il server vero lo pretende)
        os.environ[variabile] = secrets.token_hex(
            cfg.prendi("protezioni", "filigrana_invisibile", "byte_minimi_segreto", tipo=int))
    inviti = []
    for voce in flusso["inviti"]:
        codice_uscita, righe = strumento_inviti(cfg, orologio, ["aggiungi", "--email", voce["email"],
                                                                "--nda", date.today().isoformat()])
        codici = [r.split(": ", 1)[1] for r in righe if r.startswith(PREFISSO_CODICE)]
        if codice_uscita != 0 or len(codici) != 1:
            raise ErroreConfigurazione(f"collaudo beta: invito di {voce['email']} non creato: {righe}")
        inviti.append({**voce, "codice": codici[0], "id": righe[0].split()[0]})
    return cfg, orologio, {"inviti": inviti}


def informazioni(app, cfg: Config, base: dict) -> dict:
    """Quello che flusso_beta.mjs deve sapere e non puo' leggere dai file del repo (pillole e componenti dal catalogo
    caricato, codici degli inviti appena creati); i valori vengono dalla config effettiva, mai scritti nel copione."""
    catalogo = app.state.catalogo
    pillole = [(m.id, p.id) for m in catalogo.corso.moduli for p in m.pillole]
    return {**base,
            "pillole_l1": [p for _, p in pillole],
            "modulo_di": {p: m for m, p in pillole},
            "componente_di": {pid: lez.componente for pid, lez in catalogo.lezioni.items()},
            "quota": cfg.prendi("protezioni", "consegna", "pillole_nuove", tipo=int),
            "finestra_ore": cfg.prendi("protezioni", "consegna", "finestra_ore", tipo=int),
            "esercizi_livello1": {k: v for k, v in cfg.prendi("protezioni", "consegna", "esercizi_livello1", tipo=dict).items()
                                  if not k.startswith(PREFISSO_DOCUMENTAZIONE)},
            "giorni_validita": cfg.prendi("account", "inviti", "giorni_validita", tipo=int),
            "secondi_finestra_limiti": max(cfg.prendi("protezioni", "limiti", n, "finestra_secondi", tipo=int)
                                           for n in ("richieste_per_utente", "richieste_per_ip", "accesso_per_ip")),
            "codice_condiviso": cfg.prendi("account", "codici_stub", tipo=list)[0],
            "filigrana_invisibile_attiva": cfg.prendi("protezioni", "filigrana_invisibile", "attiva", tipo=bool),
            "cartella_registro": str(app.state.registro.cartella)}


def main_inviti(argomenti: list[str]) -> int:
    cartella = Path(argomenti[0])
    beta = leggi_beta()
    orologio = OrologioCollaudo(cartella / beta["flusso"]["file_orologio"])
    codice_uscita, righe = strumento_inviti(config_beta(cartella, beta), orologio, argomenti[1:])
    for r in righe:
        print(r)
    return codice_uscita


def main_segnalazioni(argomenti: list[str]) -> int:
    """strumenti/segnalazioni.py sull'archivio del collaudo beta (file della cartella o database di prova)."""
    from strumenti import segnalazioni
    cartella = Path(argomenti[0])
    beta = leggi_beta()
    orologio = OrologioCollaudo(cartella / beta["flusso"]["file_orologio"])
    return segnalazioni.main(argomenti[1:], cfg=config_beta(cartella, beta), orologio=orologio)


def main_registro(argomenti: list[str]) -> int:
    """Stampa le righe del registro del collaudo beta (file della cartella o database di prova)."""
    from corso.deposito import apri_deposito
    from corso.registro import cartella_del_registro
    cartella = Path(argomenti[0])
    cfg = config_beta(cartella, leggi_beta())
    deposito = apri_deposito(cfg)
    try:
        righe = deposito.righe_registro(cartella_del_registro(cfg, cartella / CARTELLA_STUDENTI), None)
        for giorno in righe.giorni():
            for r in righe.righe(giorno):
                print(r)
    finally:
        deposito.chiudi()
    return 0


def main() -> int:
    if len(sys.argv) > 2 and sys.argv[1] == COMANDO_INVITI:
        return main_inviti(sys.argv[2:])
    if len(sys.argv) > 2 and sys.argv[1] == COMANDO_REGISTRO:
        return main_registro(sys.argv[2:])
    if len(sys.argv) > 2 and sys.argv[1] == COMANDO_SEGNALAZIONI:
        return main_segnalazioni(sys.argv[2:])
    porta, cartella = int(sys.argv[1]), Path(sys.argv[2])
    opzioni = sys.argv[3:]
    if any(o not in OPZIONI for o in opzioni) or len(opzioni) > 1:
        raise SystemExit(f"opzioni ammesse dopo PORTA e CARTELLA: una fra {OPZIONI} (trovate {opzioni})")
    cartella.mkdir(parents=True, exist_ok=True)
    if OPZIONE_RIAVVIO in opzioni:
        from esercizi.collaudo.archivio_collaudo import archivio_chiesto
        if archivio_chiesto() != "postgres":
            raise SystemExit(f"{OPZIONE_RIAVVIO} vale solo con l'archivio postgres di collaudo (esercizi/collaudo/archivio_collaudo.py)")
        beta = leggi_beta()
        orologio = OrologioCollaudo(cartella / beta["flusso"]["file_orologio"])
        orologio.file.write_text("0", encoding="utf-8")
        cfg = config_beta(cartella, beta)
        app = crea_app(cfg, orologio=orologio, cartella_stato=cartella / CARTELLA_STUDENTI, cartella_esercizi=cartella / "esercizi")
    elif OPZIONE_BETA in opzioni:
        cfg, orologio, base = prepara_beta(cartella)
        app = crea_app(cfg, orologio=orologio, cartella_stato=cartella / CARTELLA_STUDENTI, cartella_esercizi=cartella / "esercizi")
        file_info = cartella / leggi_beta()["flusso"]["file_info"]
        file_info.write_text(json.dumps(informazioni(app, cfg, base), ensure_ascii=False, indent=1), encoding="utf-8")
    else:
        cfg = config_portale(cartella)
        if OPZIONE_FILIGRANA in opzioni:
            cfg = con_modifiche(cfg, FILE_FILIGRANA)
        if OPZIONE_SEGNALA in opzioni:
            cfg = con_modifiche(cfg, FILE_SEGNALA)
        app = crea_app(cfg, cartella_stato=cartella / CARTELLA_STUDENTI, cartella_esercizi=cartella / "esercizi")
    uvicorn.run(app, host="127.0.0.1", port=porta, log_level="warning")
    return 0


if __name__ == "__main__":
    sys.exit(main())
