"""Il comando segreto.py: dice «presente» o «assente» e non mostra mai il valore. Gira senza rete e senza chiavi vere."""
import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest

# nel repo dello studente questo file sta in tests/ e il comando in strumenti/codespaces/
PERCORSO = Path(__file__).resolve().parent.parent / "strumenti" / "codespaces" / "segreto.py"
NOME = "CHIAVE_DI_PROVA_DEL_TEST"
VALORE = "valore-finto-che-non-deve-mai-comparire-0123456789"


def _modulo():
    spec = importlib.util.spec_from_file_location("segreto_kit", PERCORSO)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def test_presente_senza_mostrare_il_valore(capsys):
    m = _modulo()
    assert m.main(["segreto.py", NOME], {NOME: VALORE}) == 0
    uscita = capsys.readouterr()
    assert uscita.out == f"{NOME}: presente\n" and uscita.err == ""
    for pezzo in (VALORE, VALORE[:6], VALORE[-6:], str(len(VALORE))):
        assert pezzo not in uscita.out


@pytest.mark.parametrize("ambiente", [{}, {NOME: ""}, {NOME: "   "}, {"ALTRO_NOME": VALORE}])
def test_assente_se_manca_o_e_vuota(capsys, ambiente):
    m = _modulo()
    assert m.main(["segreto.py", NOME], ambiente) == 1
    uscita = capsys.readouterr().out
    assert uscita == f"{NOME}: assente\n" and VALORE not in uscita


@pytest.mark.parametrize("argomenti", [[], ["1NOME"], ["NOME CON SPAZI"], ["NOME=valore"], ["A", "B"], [""], ["NOME\n"]])
def test_uso_sbagliato(capsys, argomenti):
    m = _modulo()
    assert m.main(["segreto.py", *argomenti], {"A": VALORE, "B": VALORE}) == 2
    uscita = capsys.readouterr().out
    assert uscita.startswith("Uso:") and VALORE not in uscita and "presente" not in uscita and "assente" not in uscita


def test_il_nome_viene_solo_dal_parametro():
    m = _modulo()
    assert m.stato("UNA", {"UNA": "x"}) == m.PRESENTE and m.stato("DUE", {"UNA": "x"}) == m.ASSENTE
    sorgente = PERCORSO.read_text(encoding="utf-8")
    assert "GROQ" not in sorgente and "API_KEY" not in sorgente, "nessun nome di chiave scritto nel programma"


def test_da_terminale_legge_l_ambiente_vero(monkeypatch):
    monkeypatch.setenv(NOME, VALORE)
    r = subprocess.run([sys.executable, str(PERCORSO), NOME], capture_output=True, text=True, timeout=60)
    assert (r.returncode, r.stdout, r.stderr) == (0, f"{NOME}: presente\n", "")
    monkeypatch.delenv(NOME)
    r = subprocess.run([sys.executable, str(PERCORSO), NOME], capture_output=True, text=True, timeout=60)
    assert (r.returncode, r.stdout) == (1, f"{NOME}: assente\n")
    m = _modulo()
    monkeypatch.setenv(NOME, VALORE)
    assert m.main(["segreto.py", NOME]) == 0
