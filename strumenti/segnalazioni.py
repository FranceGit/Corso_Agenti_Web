"""Segnalazioni dei beta tester (DISPOSITIVO-SEGNALAZIONI, corso/segnalazioni.py): le scarica sul PC di France.

Uso (dalla radice del progetto, con l'ambiente virtuale attivo):
    python strumenti/segnalazioni.py scarica --cartella C:\\Claude_desktop\\Segnalazioni_Corso [--tutte]
        scrive nella cartella un riassunto markdown (segnalazioni_AAAA-MM-GG_HHMMSS.md) e le schermate con il nome
        legato alla segnalazione (AAAAMMGG_HHMMSS_<id>.jpg|png), poi segna le segnalazioni come lette. Senza --tutte
        solo quelle nuove (mai scaricate); con --tutte anche quelle gia' lette (non cambia il loro stato).
    python strumenti/segnalazioni.py elenco
        quante segnalazioni ci sono (nuove e lette), per categoria, e lo spazio usato rispetto al tetto di config.
    python strumenti/segnalazioni.py cancella --fino-al 2027-07-31 [--esegui]
        conservazione (informativa: 6 mesi dopo la fine della beta): toglie testi e schermate delle segnalazioni dei
        giorni fino a quello indicato (compreso, UTC). Senza --esegui e' una PROVA A SECCO che stampa solo i conteggi.
--archivio postgres (prima del comando): le segnalazioni del database della beta online (DSN nella variabile
archivio.variabile_dsn, DATABASE_URL); senza, l'archivio di config («file» sul PC). --profilo beta: config del profilo.
Su Windows: online_neon.ps1 -Azione segnalazioni -Cartella C:\\...
Nel riassunto ci sono categoria, testo, contesto (pagina, scheda, anello, lingua, versione del corso) e l'id
dell'invito di chi ha scritto (per sapere chi e': strumenti/inviti.py elenco). Codice d'uscita 0; 1 se la richiesta
non si puo' eseguire (motivo stampato).
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Callable

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.config import Config, carica_config  # noqa: E402
from corso.deposito import BACKENDS, apri_deposito, config_con_backend  # noqa: E402
from corso.errori import ErrorePiattaforma  # noqa: E402
from corso.protezioni import PROFILI, config_di_profilo, profilo as profilo_di  # noqa: E402
from corso.segnalazioni import PREFISSO_TESTO_CATEGORIA, Segnalazione, Segnalazioni  # noqa: E402

PREFISSO_RIASSUNTO = "segnalazioni_"
FORMATO_ORA_FILE = "%Y%m%d_%H%M%S"
FORMATO_ORA_RIASSUNTO = "%Y-%m-%d_%H%M%S"
VERSIONE_STRUMENTO = "strumento"  # le segnalazioni portano gia' la versione del corso del momento dell'invio


def orologio_utc() -> datetime:
    return datetime.now(timezone.utc)


def leggi_argomenti(argomenti: list[str] | None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Segnalazioni dei beta tester del corso")
    ap.add_argument("--profilo", choices=PROFILI, default=None, help="config del profilo; senza, config/piattaforma.json")
    ap.add_argument("--archivio", choices=BACKENDS, default=None,
                    help="postgres = database della beta online (DSN in DATABASE_URL); senza, archivio.backend di config")
    sub = ap.add_subparsers(dest="comando", required=True)
    s = sub.add_parser("scarica")
    s.add_argument("--cartella", type=Path, required=True, help="cartella del PC in cui scrivere riassunto e schermate")
    s.add_argument("--tutte", action="store_true", help="anche quelle gia' lette")
    sub.add_parser("elenco")
    c = sub.add_parser("cancella")
    c.add_argument("--fino-al", type=date.fromisoformat, required=True, help="ultimo giorno da cancellare, AAAA-MM-GG")
    c.add_argument("--esegui", action="store_true", help="cancella davvero; senza, prova a secco con i conteggi")
    return ap.parse_args(argomenti)


def apri(cfg: Config, orologio, deposito) -> Segnalazioni:
    from corso.app import carica_interfaccia
    return Segnalazioni(cfg, orologio, cfg.percorso_file("cartella_stato_studenti"), carica_interfaccia(cfg),
                        VERSIONE_STRUMENTO, deposito=deposito)


def etichetta(interfaccia: dict, categoria: str, lingua: str) -> str:
    return interfaccia[PREFISSO_TESTO_CATEGORIA + categoria][lingua]


def blocco_markdown(n: int, voce: Segnalazione, file_immagine: str | None, interfaccia: dict, lingua: str) -> list[str]:
    righe = [f"## {n}. {etichetta(interfaccia, voce.categoria, lingua)} — {voce.creata.strftime('%Y-%m-%d %H:%M')} UTC",
             "", f"- id: `{voce.id}`", f"- invito: `{voce.utente}`", f"- versione del corso: `{voce.versione_corso}`"]
    if voce.letta is not None:
        righe.append(f"- gia' letta il {voce.letta.strftime('%Y-%m-%d %H:%M')} UTC")
    contesto = ", ".join(f"{k}={v}" for k, v in voce.contesto.items() if v not in (None, ""))
    righe.append(f"- contesto: {contesto or '-'}")
    if voce.schermata is not None:
        righe.append(f"- schermata: {file_immagine} ({voce.schermata.larghezza}x{voce.schermata.altezza} px, "
                     f"{voce.schermata.byte} byte)")
    righe += ["", *[f"> {r}" if r else ">" for r in voce.testo.splitlines()], ""]
    return righe


def scarica(seg: Segnalazioni, interfaccia: dict, lingua: str, cartella: Path, tutte: bool,
            stampa: Callable[[str], None]) -> int:
    voci = [(nome, v) for nome, v in seg.elenco() if tutte or v.letta is None]
    if not voci:
        stampa("nessuna segnalazione nuova" if not tutte else "nessuna segnalazione")
        return 0
    cartella.mkdir(parents=True, exist_ok=True)
    adesso = seg.adesso()
    righe = [f"# Segnalazioni dei beta tester — scaricate il {adesso.strftime('%Y-%m-%d %H:%M')} UTC", "",
             f"{len(voci)} segnalazioni" + (" (tutte, anche gia' lette)" if tutte else " nuove"), ""]
    immagini = 0
    for n, (_nome, voce) in enumerate(voci, 1):
        file_immagine = None
        if voce.schermata is not None:
            dati = seg.allegati.leggi(voce.schermata.nome)
            if dati is None:
                raise ErrorePiattaforma(f"schermata della segnalazione {voce.id} mancante nell'archivio ({voce.schermata.nome})")
            file_immagine = f"{voce.creata.strftime(FORMATO_ORA_FILE)}_{voce.id}.{seg.estensioni[voce.schermata.tipo]}"
            (cartella / file_immagine).write_bytes(dati)
            immagini += 1
        righe += blocco_markdown(n, voce, file_immagine, interfaccia, lingua)
    riassunto = cartella / f"{PREFISSO_RIASSUNTO}{adesso.strftime(FORMATO_ORA_RIASSUNTO)}.md"
    riassunto.write_text("\n".join(righe), encoding="utf-8")
    segnate = 0
    if not tutte:  # solo dopo aver scritto tutto: se la scrittura fallisce, restano nuove
        for nome, voce in voci:
            seg.segna_letta(nome, voce)
            segnate += 1
    stampa(f"riassunto: {riassunto}")
    stampa(f"segnalazioni scaricate: {len(voci)}, schermate: {immagini}, segnate come lette: {segnate}")
    return 0


def elenco(seg: Segnalazioni, interfaccia: dict, lingua: str, stampa: Callable[[str], None]) -> int:
    voci = [v for _n, v in seg.elenco()]
    nuove = sum(1 for v in voci if v.letta is None)
    stampa(f"segnalazioni: {len(voci)} (nuove {nuove}, lette {len(voci) - nuove}); con schermata: "
           f"{sum(1 for v in voci if v.schermata is not None)}")
    for categoria, quante in sorted(Counter(v.categoria for v in voci).items()):
        stampa(f"  {etichetta(interfaccia, categoria, lingua)}: {quante}")
    peso = seg.peso_totale()
    stampa(f"spazio usato: {peso} byte su {seg.spazio_massimo} (segnalazioni.spazio_totale_byte, "
           f"{100 * peso / seg.spazio_massimo:.1f}%)")
    return 0


def cancella(seg: Segnalazioni, fino_al: date, esegui: bool, stampa: Callable[[str], None]) -> int:
    voci = [(nome, v) for nome, v in seg.elenco() if v.creata.date() <= fino_al]
    schermate = [v.schermata.nome for _n, v in voci if v.schermata is not None]
    if esegui:
        for nome, _v in voci:
            seg.documenti.cancella(nome)
        for nome in schermate:
            seg.allegati.cancella(nome)
    modo = "CANCELLATE" if esegui else "PROVA A SECCO (nulla cancellato; per cancellare aggiungi --esegui)"
    stampa(f"{modo}: segnalazioni fino al {fino_al.isoformat()}: {len(voci)}, schermate: {len(schermate)}")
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
        seg = apri(cfg, orologio, deposito)
        from corso.app import carica_interfaccia
        interfaccia = carica_interfaccia(cfg)
        lingua = cfg.prendi("lingue", "predefinita", tipo=str)
        if a.comando == "scarica":
            return scarica(seg, interfaccia, lingua, a.cartella, a.tutte, stampa)
        if a.comando == "cancella":
            return cancella(seg, a.fino_al, a.esegui, stampa)
        return elenco(seg, interfaccia, lingua, stampa)
    except (ErrorePiattaforma, OSError) as e:
        stampa(f"ERRORE: {e}")
        return 1
    finally:
        if deposito is not None:
            deposito.chiudi()


if __name__ == "__main__":
    sys.exit(main())
