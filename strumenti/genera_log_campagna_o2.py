"""Genera il log di una campagna di «campagne-crm» fatta con una chiave scaduta (materiale di O2).

Il log NON si scrive a mano: questo strumento esegue davvero POST /campaign del programma (in una copia temporanea,
così l'originale non si sporca), con un servizio del modello FINTO che rifiuta la chiave (nessuna rete), e salva
quello che il programma stampa. È il log vero del nostro programma.

Uso (dalla radice del progetto):
    python strumenti/genera_log_campagna_o2.py                    # scrive il file del materiale
    python strumenti/genera_log_campagna_o2.py --verifica         # esce con 1 se il file non è quello generato
    python strumenti/genera_log_campagna_o2.py --uscita <file>    # scrive altrove (non tocca il materiale)
Percorsi e modello finto: esercizi/config/campagne_crm.json.
"""
from __future__ import annotations

import argparse
import shutil
import sys
import tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import campagne_crm_prova as banco  # noqa: E402


def genera(cfg: dict) -> str:
    """Il testo del log: l'uscita standard del programma durante la campagna con la chiave rifiutata."""
    percorsi = cfg["percorsi"]
    origine = RADICE / percorsi["materiale_o2"] / percorsi["repo"]
    with tempfile.TemporaryDirectory() as tmp:
        copia = Path(tmp) / percorsi["repo"]
        shutil.copytree(origine, copia, ignore=shutil.ignore_patterns(*cfg["file_del_repo"]["cartelle_generate"]))
        esito = banco.esegui(copia, "chiave_scaduta", cfg)
    atteso = cfg["attesi"]["chiave_scaduta"]
    volte = esito["log"].count(atteso["frase_log"])
    previste = cfg["attesi"]["contatti"] * cfg["attesi"]["chiamate_per_contatto"]
    if esito["campagna"].get("stato") != 200 or volte != previste:
        raise RuntimeError(f"la campagna non è andata come previsto (stato {esito['campagna'].get('stato')}, "
                           f"«{atteso['frase_log']}» {volte} volte invece di {previste}): log non scritto")
    return esito["log"]


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--verifica", action="store_true")
    p.add_argument("--uscita")
    a = p.parse_args()
    cfg = banco.carica_config()
    file_log = Path(a.uscita) if a.uscita else RADICE / cfg["percorsi"]["materiale_o2"] / cfg["percorsi"]["log_chiave_scaduta"]
    testo = genera(cfg)
    if a.verifica:
        uguale = file_log.is_file() and file_log.read_text(encoding="utf-8").replace("\r\n", "\n") == testo
        print(f"ESITO: {'OK' if uguale else 'DIVERSO'} {file_log}")
        return 0 if uguale else 1
    file_log.parent.mkdir(parents=True, exist_ok=True)
    file_log.write_text(testo, encoding="utf-8", newline="\n")
    print(f"ESITO: SCRITTO {file_log} ({len(testo.splitlines())} righe)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
