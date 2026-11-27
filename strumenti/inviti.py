"""Gestione degli inviti personali della beta (PROTEZIONI P1). La tabella sta in percorsi_file.inviti
(config/piattaforma.json), fuori dal repository; del codice personale si salva solo l'impronta.

Uso (dalla radice del progetto, con l'ambiente virtuale attivo):
    python strumenti/inviti.py aggiungi --email x@esempio.it --nda 2026-11-30 [--giorni 45] [--nota "..."]
        stampa UNA SOLA VOLTA il codice personale da mandare alla persona (non si puo' rileggere: se si perde,
        nuovo-codice). Senza --nda l'invito e' rifiutato (account.inviti.richiede_nda).
    python strumenti/inviti.py elenco
    python strumenti/inviti.py revoca --email x@esempio.it
    python strumenti/inviti.py proroga --email x@esempio.it --giorni 15
    python strumenti/inviti.py nuovo-codice --email x@esempio.it
    python strumenti/inviti.py libera-dispositivo --email x@esempio.it
        DISPOSITIVO-SEGNALAZIONI: toglie il browser legato all'invito (protezioni.dispositivo): il prossimo accesso
        riuscito lega il browser nuovo. Scrive l'evento dispositivo_liberato nel registro.
    python strumenti/inviti.py chiudi-beta --cancella-dopo-giorni 30 [--esegui]
        per gli inviti finiti (scaduti o beta conclusa) da piu' di N giorni: senza --esegui e' una PROVA A SECCO che
        stampa solo i conteggi; con --esegui cancella i dati di studio di quelle persone e segna l'invito «chiuso»
        (la riga dell'invito resta: serve a ricondurre una copia trovata dopo).
Revoche, proroghe e codici nuovi valgono dalla richiesta seguente, senza riavviare il server.
--profilo beta (PROTEZIONI P6, prima del comando: python strumenti/inviti.py --profilo beta chiudi-beta ...): legge la
config come la legge 'python server.py --profilo beta' (con config/profilo_beta.json), cosi' valori come
account.inviti.fine_beta scritti nel profilo valgono anche qui; senza, vale config/piattaforma.json com'e'.
--archivio postgres (ONLINE-NEON, prima del comando): lavora sulla tabella degli inviti nel database della beta online
(DSN nella variabile d'ambiente archivio.variabile_dsn, DATABASE_URL, mai su file); senza, l'archivio di config
(archivio.backend, «file» sul PC). Su Windows: online_neon.ps1 -Azione invito / inviti / revoca / proroga / nuovo-codice.
Codice d'uscita 0; 1 se la richiesta non si puo' eseguire (il motivo e' stampato).
"""
from __future__ import annotations

import argparse
import hashlib
import shutil
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.config import RADICE_PROGETTO, Config, carica_config  # noqa: E402
from corso.deposito import (  # noqa: E402
    BACKEND_FILE, BACKENDS, PREFISSO_SPAZIO_TENTATIVI, SPAZIO_CONSEGNE, SPAZIO_STATO_LIVELLO1, SPAZIO_STATO_OFFICINA,
    Deposito, apri_deposito, config_con_backend,
)
from corso.errori import ErrorePiattaforma  # noqa: E402
from corso.inviti import STATO_CHIUSO, Invito, TabellaInviti  # noqa: E402
from corso.protezioni import PROFILI, config_di_profilo, profilo as profilo_di  # noqa: E402
from corso.dispositivo import Dispositivi  # noqa: E402
from corso.registro import evento_da_strumento  # noqa: E402


def orologio_utc() -> datetime:
    return datetime.now(timezone.utc)


def leggi_argomenti(argomenti: list[str] | None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Inviti personali della beta del corso")
    ap.add_argument("--profilo", choices=PROFILI, default=None,
                    help="config del profilo (come server.py --profilo); senza, config/piattaforma.json com'e'")
    ap.add_argument("--archivio", choices=BACKENDS, default=None,
                    help="archivio degli inviti: postgres = database della beta online (DSN in DATABASE_URL); "
                         "senza, archivio.backend di config")
    sub = ap.add_subparsers(dest="comando", required=True)
    a = sub.add_parser("aggiungi")
    a.add_argument("--email", required=True)
    a.add_argument("--giorni", type=int, default=None, help="durata; senza, account.inviti.giorni_validita")
    a.add_argument("--nda", type=date.fromisoformat, default=None, help="data di firma dell'accordo, AAAA-MM-GG")
    a.add_argument("--nota", default="")
    sub.add_parser("elenco")
    for nome in ("revoca", "nuovo-codice", "libera-dispositivo"):
        sub.add_parser(nome).add_argument("--email", required=True)
    p = sub.add_parser("proroga")
    p.add_argument("--email", required=True)
    p.add_argument("--giorni", type=int, required=True)
    c = sub.add_parser("chiudi-beta")
    c.add_argument("--cancella-dopo-giorni", type=int, required=True)
    c.add_argument("--esegui", action="store_true", help="cancella davvero; senza, prova a secco con i conteggi")
    return ap.parse_args(argomenti)


def riga(i: Invito) -> str:
    nda = i.nda_firmato.isoformat() if i.nda_firmato else "-"
    return f"{i.id}  {i.email}  stato={i.stato}  scade={i.scade_il.isoformat()}  nda={nda}  {i.nota}".rstrip()


def dati_della_persona(cfg: Config, email: str) -> list[Path]:
    """File e cartelle con i dati di studio di una persona (esistenti o no): stato dei due livelli, registro delle
    consegne e laboratori degli esercizi. I nomi su disco sono impronte dell'email, mai l'email."""
    from corso.consegna import ArchivioConsegne
    from esercizi.motore.configurazione import carica_laboratorio
    from esercizi.motore.esecutore import pseudonimo
    nome = hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest() + ".json"
    stato = cfg.percorso_file("cartella_stato_studenti")
    percorsi = [stato / nome, RADICE_PROGETTO / cfg.prendi("officina", "cartella_stato", tipo=str) / nome,
                ArchivioConsegne.file_di(stato, cfg, email)]
    for file_lab in (cfg.prendi("esercizi", "file_laboratorio", tipo=str), cfg.prendi("officina", "file_laboratorio", tipo=str)):
        percorsi.append(carica_laboratorio(RADICE_PROGETTO / file_lab).cartella_stato() / "studenti" / pseudonimo(email))
    return percorsi


# Spazi dei laboratori degli esercizi nel database (portale: PREFISSO_SPAZIO_TENTATIVI + attributo dello stato dell'app)
ATTRIBUTI_LABORATORI = ("esercizi", "esercizi_officina")


class DatiNelDatabase:
    """I documenti di una persona nell'archivio postgres (stesso elenco di dati_della_persona, come documenti)."""

    def __init__(self, deposito: Deposito, email: str):
        from esercizi.motore.esecutore import pseudonimo
        nome = hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest() + ".json"
        segnaposto = Path(".")  # cartella dei file: non usata dal database
        self.documenti = [(deposito.contenitore(s, segnaposto), nome)
                          for s in (SPAZIO_STATO_LIVELLO1, SPAZIO_STATO_OFFICINA, SPAZIO_CONSEGNE)]
        self.tentativi = [(deposito.contenitore(PREFISSO_SPAZIO_TENTATIVI + a, segnaposto), pseudonimo(email) + "/")
                          for a in ATTRIBUTI_LABORATORI]

    def presenti(self) -> int:
        return sum(1 for c, n in self.documenti if c.esiste(n)) + sum(len(c.elenca(p)) for c, p in self.tentativi)

    def cancella(self) -> None:
        for c, n in self.documenti:
            c.cancella(n)
        for c, p in self.tentativi:
            c.cancella_con_prefisso(p)


def chiudi_beta(tabella: TabellaInviti, cfg: Config, giorni: int, esegui: bool, stampa: Callable[[str], None],
                deposito: Deposito | None = None) -> int:
    if giorni < 0:
        raise ErrorePiattaforma("--cancella-dopo-giorni deve essere >= 0")
    adesso = tabella.adesso()
    da_chiudere = []
    for i in tabella.elenco():
        fine = min(i.scade_il, tabella.fine_beta) if tabella.fine_beta else i.scade_il
        if i.stato != STATO_CHIUSO and adesso >= fine + timedelta(days=giorni):
            da_chiudere.append(i)
    file_trovati = 0
    su_file = deposito is None or deposito.backend == BACKEND_FILE
    for i in da_chiudere:
        if su_file:
            presenti = [p for p in dati_della_persona(cfg, i.email) if p.exists()]
            quanti = len(presenti)
        else:  # archivio postgres: documenti nel database (il laboratorio su disco del server e' temporaneo)
            nel_db = DatiNelDatabase(deposito, i.email)
            quanti = nel_db.presenti()
        file_trovati += quanti
        stampa(f"{i.id}  {i.email}  finito il {min(i.scade_il, tabella.fine_beta or i.scade_il).isoformat()}  "
               f"dati presenti: {quanti}")
        if esegui:
            if su_file:
                for p in presenti:
                    shutil.rmtree(p) if p.is_dir() else p.unlink()
            else:
                nel_db.cancella()
            # DISPOSITIVO-SEGNALAZIONI: anche le chiavi pubbliche dei browser legati (dati del dispositivo)
            Dispositivi(cfg, tabella.adesso, cfg.percorso_file("cartella_stato_studenti"), deposito=deposito).libera(i.id)
            tabella.chiudi(i.email)
    modo = "CANCELLATI" if esegui else "PROVA A SECCO (nulla cancellato; per cancellare aggiungi --esegui)"
    stampa(f"{modo}: inviti finiti da piu' di {giorni} giorni: {len(da_chiudere)} su {len(tabella.elenco())}; "
           f"file e cartelle di dati: {file_trovati}")
    return 0


def libera_dispositivo(tabella: TabellaInviti, cfg: Config, email: str, stampa: Callable[[str], None],
                       deposito: Deposito) -> int:
    """DISPOSITIVO-SEGNALAZIONI: toglie i browser legati all'invito di `email` e lo scrive nel registro."""
    email = tabella.normalizza_email(email)
    invito = next((i for i in tabella.elenco() if i.email == email), None)
    if invito is None:
        raise ErrorePiattaforma(f"nessun invito per {email}")
    cartella_stato = cfg.percorso_file("cartella_stato_studenti")
    tolti = Dispositivi(cfg, tabella.adesso, cartella_stato, deposito=deposito).libera(invito.id)
    evento_da_strumento(cfg, deposito, cartella_stato, "dispositivo_liberato", invito.id, str(tolti), tabella.adesso())
    stampa(riga(invito))
    stampa(f"browser legati tolti: {tolti} (il prossimo accesso riuscito lega il browser nuovo; evento "
           "dispositivo_liberato nel registro)")
    return 0


def main(argomenti: list[str] | None = None, cfg: Config | None = None,
         orologio: Callable[[], datetime] = orologio_utc, stampa: Callable[[str], None] = print) -> int:
    a = leggi_argomenti(argomenti)
    deposito = None
    try:
        if cfg is None:
            cfg = carica_config()
            if a.profilo is not None and a.profilo != profilo_di(cfg):
                cfg = config_di_profilo(cfg, a.profilo)
        cfg = config_con_backend(cfg, a.archivio)
        deposito = apri_deposito(cfg)
        tabella = TabellaInviti(cfg, orologio, crea_se_manca=(a.comando == "aggiungi"), deposito=deposito)
        if a.comando == "aggiungi":
            invito, codice = tabella.aggiungi(a.email, giorni=a.giorni, nda=a.nda, nota=a.nota)
            stampa(riga(invito))
            stampa(f"CODICE PERSONALE (mostrato solo ora, non e' salvato): {codice}")
        elif a.comando == "elenco":
            for i in tabella.elenco():
                stampa(riga(i))
            stampa(f"inviti: {len(tabella.elenco())}")
        elif a.comando == "revoca":
            stampa(riga(tabella.revoca(a.email)))
        elif a.comando == "proroga":
            stampa(riga(tabella.proroga(a.email, a.giorni)))
        elif a.comando == "nuovo-codice":
            invito, codice = tabella.nuovo_codice(a.email)
            stampa(riga(invito))
            stampa(f"CODICE PERSONALE (mostrato solo ora, non e' salvato): {codice}")
        elif a.comando == "libera-dispositivo":
            return libera_dispositivo(tabella, cfg, a.email, stampa, deposito)
        else:
            return chiudi_beta(tabella, cfg, a.cancella_dopo_giorni, a.esegui, stampa, deposito)
    except ErrorePiattaforma as e:
        stampa(f"ERRORE: {e}")
        return 1
    finally:
        if deposito is not None:
            deposito.chiudi()
    return 0


if __name__ == "__main__":
    sys.exit(main())
