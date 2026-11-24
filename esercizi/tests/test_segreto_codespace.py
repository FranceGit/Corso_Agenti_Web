"""Il comando strumenti/codespaces/segreto.py (O6): le stesse prove del repo dello studente, eseguite sulla fonte del corso."""
from __future__ import annotations

import importlib.util

from corso.config import RADICE_PROGETTO

KIT = RADICE_PROGETTO / "strumenti" / "codespaces"
_spec = importlib.util.spec_from_file_location("test_segreto_kit", KIT / "test_segreto_kit.py")
_prove = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_prove)
_prove.PERCORSO = KIT / "segreto.py"  # nel corso il comando sta accanto alle sue prove, non in strumenti/codespaces/ del repo studente
globals().update({nome: valore for nome, valore in vars(_prove).items() if nome.startswith("test_")})


def test_il_repo_dello_studente_ha_comando_e_prove():
    modello = RADICE_PROGETTO / "codespaces_modello"
    assert (modello / "strumenti" / "codespaces" / "segreto.py").read_bytes() == (KIT / "segreto.py").read_bytes()
    assert (modello / "tests" / "test_segreto.py").read_bytes() == (KIT / "test_segreto_kit.py").read_bytes()
