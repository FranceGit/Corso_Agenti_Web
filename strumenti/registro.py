"""Lettura del registro degli accessi della beta (PROTEZIONI P3, corso/registro.py).

Uso (dalla radice del progetto, con l'ambiente virtuale attivo):
    python strumenti/registro.py                                  tutto il registro
    python strumenti/registro.py --utente 1a2b3c4d                una persona (id dell'invito: strumenti/inviti.py elenco)
    python strumenti/registro.py --dal 2026-12-01 --al 2026-12-07 un periodo (giorni UTC, estremi compresi)
    python strumenti/registro.py --cartella <percorso>            un'altra cartella (es. una copia di sicurezza)
Senza --cartella legge la cartella di config: protezioni.registro.cartella, accanto a percorsi_file.cartella_stato_studenti.
Stampa un riassunto per giorno (righe, eventi, pillole consegnate, persone, indirizzi e dispositivi distinti) e il
totale con gli indirizzi (troncati) e i dispositivi (impronte) distinti. Il registro non contiene email: per sapere
chi e' un id, strumenti/inviti.py elenco.
    python strumenti/registro.py --archivio postgres [--utente ...]  il registro nel database della beta online
                                                                  (ONLINE-NEON; DSN nella variabile DATABASE_URL)
Codice d'uscita 0; 1 se la richiesta non si puo' eseguire o il registro ha una riga illeggibile (motivo stampato).
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from datetime import date
from pathlib import Path
from typing import Callable

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.config import Config, carica_config  # noqa: E402
from corso.deposito import BACKEND_FILE, BACKENDS, RigheDelGiorno, apri_deposito, config_con_backend  # noqa: E402
from corso.errori import ErrorePiattaforma  # noqa: E402
from corso.registro import RigheFile, cartella_del_registro, file_del_giorno  # noqa: E402

EVENTO_CONSEGNA = "pillola_consegnata"


def leggi_argomenti(argomenti: list[str] | None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Registro degli accessi della beta del corso")
    ap.add_argument("--utente", default=None, help="id dell'invito")
    ap.add_argument("--dal", type=date.fromisoformat, default=None, help="primo giorno, AAAA-MM-GG")
    ap.add_argument("--al", type=date.fromisoformat, default=None, help="ultimo giorno, AAAA-MM-GG")
    ap.add_argument("--cartella", type=Path, default=None, help="cartella del registro; senza, quella di config")
    ap.add_argument("--archivio", choices=BACKENDS, default=None,
                    help="postgres = registro nel database della beta online (DSN in DATABASE_URL); senza, archivio.backend")
    return ap.parse_args(argomenti)


def righe_del_registro(fonte: RigheDelGiorno | Path, dal: date | None, al: date | None,
                       utente: str | None) -> dict[date, list[dict]]:
    """Righe per giorno da una cartella di file del registro o da un archivio (RigheDelGiorno, es. il database)."""
    if isinstance(fonte, Path):
        if not fonte.is_dir():
            raise ErrorePiattaforma(f"cartella del registro inesistente: {fonte}")
        fonte = RigheFile(fonte, None)
    if dal and al and dal > al:
        raise ErrorePiattaforma(f"--dal {dal} e' dopo --al {al}")
    per_giorno: dict[date, list[dict]] = {}
    for giorno in fonte.giorni():
        if (dal and giorno < dal) or (al and giorno > al):
            continue
        dove = file_del_giorno(fonte.cartella, giorno) if isinstance(fonte, RigheFile) else f"database, {giorno.isoformat()}"
        righe = []
        for n, testo in enumerate(fonte.righe(giorno), start=1):
            try:
                riga = json.loads(testo)
                riga["evento"]
            except (json.JSONDecodeError, TypeError, KeyError) as e:
                raise ErrorePiattaforma(f"{dove}:{n}: riga illeggibile ({e})") from e
            if utente is None or riga.get("utente") == utente:
                righe.append(riga)
        per_giorno[giorno] = righe
    return per_giorno


def distinti(righe: list[dict], campo: str) -> list[str]:
    return sorted({r[campo] for r in righe if r.get(campo)})


def riassunto(per_giorno: dict[date, list[dict]], stampa: Callable[[str], None]) -> None:
    tutte = [r for righe in per_giorno.values() for r in righe]
    for giorno, righe in per_giorno.items():
        if not righe:
            continue
        eventi = Counter(r["evento"] for r in righe)
        stampa(f"{giorno.isoformat()}  righe {len(righe)}  persone {len(distinti(righe, 'utente'))}  "
               f"indirizzi {len(distinti(righe, 'ip'))}  dispositivi {len(distinti(righe, 'dispositivo'))}")
        stampa("  eventi: " + ", ".join(f"{k} {v}" for k, v in sorted(eventi.items())))
        consegnate = [r["oggetto"] for r in righe if r["evento"] == EVENTO_CONSEGNA]
        if consegnate:
            stampa(f"  pillole consegnate ({len(consegnate)}): {', '.join(consegnate)}")
    stampa(f"TOTALE  giorni {sum(1 for r in per_giorno.values() if r)}  righe {len(tutte)}  "
           f"pillole consegnate {sum(r['evento'] == EVENTO_CONSEGNA for r in tutte)}")
    stampa(f"  persone: {', '.join(distinti(tutte, 'utente')) or '-'}")
    stampa(f"  indirizzi (troncati): {', '.join(distinti(tutte, 'ip')) or '-'}")
    stampa(f"  dispositivi (impronte): {', '.join(distinti(tutte, 'dispositivo')) or '-'}")


def main(argomenti: list[str] | None = None, cfg: Config | None = None, stampa: Callable[[str], None] = print) -> int:
    a = leggi_argomenti(argomenti)
    deposito = None
    try:
        fonte: RigheDelGiorno | Path | None = a.cartella
        nome = str(a.cartella)
        if a.cartella is None:
            cfg = config_con_backend(cfg or carica_config(), a.archivio)
            cartella = cartella_del_registro(cfg, cfg.percorso_file("cartella_stato_studenti"))
            deposito = apri_deposito(cfg)
            fonte, nome = (cartella, str(cartella)) if deposito.backend == BACKEND_FILE else \
                (deposito.righe_registro(cartella, None), "database della beta online")
        per_giorno = righe_del_registro(fonte, a.dal, a.al, a.utente)
        filtro = ", ".join(f"{k}={v}" for k, v in (("utente", a.utente), ("dal", a.dal), ("al", a.al)) if v) or "nessuno"
        stampa(f"registro: {nome}  file letti: {len(per_giorno)}  filtro: {filtro}")
        riassunto(per_giorno, stampa)
    except ErrorePiattaforma as e:
        stampa(f"ERRORE: {e}")
        return 1
    finally:
        if deposito is not None:
            deposito.chiudi()
    return 0


if __name__ == "__main__":
    sys.exit(main())
