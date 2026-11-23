"""Test del corso sullo smistamento delle risposte di campagne-crm (file replies.py).

Uso, dalla radice del repo dello studente:  python -m pytest officina/o2/test_risposte.py -q

Nessuna rete e nessuna chiave: le etichette qui sotto sono quelle che un modello può restituire
(un modello finto, dichiarato). Il test controlla che cosa ne fa il programma.
Finché in replies.py i controlli sono nell'ordine sbagliato, questo test è ROSSO: è voluto.

Course test for the reply sorting of campagne-crm (replies.py). No network, no key: the labels
below are what a model may return (a declared fake model). Red until replies.py is fixed.
"""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent / "campagne-crm"))

from replies import status_from_label  # noqa: E402

# (etichetta restituita dal modello, stato atteso, gruppo)
CASI = [
    ("not interested", "not interested", "difetto"),
    ("Not Interested", "not interested", "robustezza"),
    ("  not interested ", "not interested", "robustezza"),
    (" Interested", "interested", "robustezza"),
    ("interested", "interested", "regressione"),
    ("call back", "call back", "regressione"),
    ("", "unknown", "regressione"),
    ("I am not sure", "unknown", "regressione"),
]


@pytest.mark.parametrize("etichetta, atteso, gruppo", CASI, ids=[f"{g}:{e!r}" for e, _, g in CASI])
def test_etichetta_diventa_stato(etichetta, atteso, gruppo):
    assert status_from_label(etichetta) == atteso
