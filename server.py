"""Avvio del server locale della piattaforma del corso.

Uso (dalla radice del progetto, con l'ambiente virtuale attivo):
    python server.py                  (config/piattaforma.json cosi' com'e': profilo alpha)
    python server.py --profilo beta   (con sopra le differenze di config/profilo_beta.json: protezioni accese)
    python server.py --profilo beta --sopra config/online_render.json
                                      (ONLINE-NEON: in piu' le aggiunte del server su Render: archivio postgres,
                                       indirizzo e porta del servizio, proxy di Render; comando d'avvio di render.yaml)
Il server NON apre il browser: stampa l'indirizzo da copiare nel browser che preferisci.
Se la porta e' gia' occupata (per esempio da un server rimasto acceso) lo dice e si ferma.
"""
from __future__ import annotations

import argparse
import socket
import sys

import uvicorn

from corso.app import crea_app
from corso.config import carica_config
from corso.protezioni import PROFILI, config_con_aggiunte, config_di_profilo


def porta_libera(host: str, porta: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind((host, porta))
        except OSError:
            return False
    return True


def leggi_argomenti(argomenti: list[str] | None = None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Server della piattaforma del corso")
    ap.add_argument("--profilo", choices=PROFILI, default=None,
                    help="applica le differenze del profilo (protezioni.file_profili); senza, vale la config com'e'")
    ap.add_argument("--sopra", default=None, metavar="FILE",
                    help="file di aggiunte applicato dopo il profilo (percorso relativo alla radice), es. config/online_render.json")
    return ap.parse_args(argomenti)


def config_di_avvio(profilo: str | None, sopra: str | None = None):
    cfg = carica_config()
    cfg = cfg if profilo is None or profilo == cfg.prendi("protezioni", "profilo", tipo=str) else config_di_profilo(cfg, profilo)
    return cfg if sopra is None else config_con_aggiunte(cfg, sopra)


def main(argomenti: list[str] | None = None) -> int:
    a = leggi_argomenti(argomenti)
    cfg = config_di_avvio(a.profilo, a.sopra)
    host = cfg.prendi("server", "host", tipo=str)
    porta = cfg.prendi("server", "porta", tipo=int)
    if not porta_libera(host, porta):
        print(f"La porta {porta} su {host} e' gia' occupata: probabilmente un altro server e' ancora acceso.")
        print("Chiudi quella finestra (o cambia server.porta in config/piattaforma.json) e rilancia.")
        return cfg.prendi("server", "codice_uscita_porta_occupata", tipo=int)
    app = crea_app(cfg)
    rapporto = app.state.catalogo.rapporto()
    print(f"Contenuti: {rapporto['pillole']} pillole, {rapporto['concetti']} concetti, "
          f"{rapporto['domande_erogabili']} domande erogabili su {rapporto['domande_totali']}, "
          f"lezioni interattive: {', '.join(rapporto['lezioni_interattive'])}")
    print(f"Profilo: {cfg.prendi('protezioni', 'profilo', tipo=str)}")
    # crea_app scrive lo stato della filigrana nel log prima che uvicorn configuri i log (livello info perso):
    # lo si stampa qui, accanto al profilo, cosi' si vede anche nei log di Render.
    print(app.state.filigrana_invisibile["messaggio"])
    print(f"Apri nel tuo browser: http://{host}:{porta}")
    print("Per fermare il server: Ctrl+C in questa finestra.")
    uvicorn.run(app, host=host, port=porta, log_level=cfg.prendi("server", "livello_log", tipo=str))
    return 0


if __name__ == "__main__":
    sys.exit(main())
