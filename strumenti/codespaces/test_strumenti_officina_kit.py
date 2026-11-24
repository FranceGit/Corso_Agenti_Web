"""Strumenti dell'Officina nel repo studente (O7-O10): girano senza rete e senza chiavi sui file di partenza.

Questi test restano verdi anche prima di sistemare gli esercizi: controllano che gli strumenti funzionino e che sui
file di partenza dicano la verita' (impronta vecchia, canarino senza criteri, attacchi che passano).
"""
import importlib.util
import json
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent


def _modulo(nome):
    spec = importlib.util.spec_from_file_location(nome, RADICE / "strumenti" / f"{nome}.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def test_impronta_della_ricetta_di_partenza_e_vecchia(capsys):
    ricetta = _modulo("ricetta")
    assert ricetta.main(["ricetta.py", "impronta"]) == 0
    impronta = capsys.readouterr().out.strip()
    assert len(impronta) == 64
    assert ricetta.main(["ricetta.py", "verifica"]) == 1


def test_valutazione_verde_sui_casi_di_o7_e_rossa_con_il_caso_dell_incidente(tmp_path, capsys):
    valuta = _modulo("valuta")
    assert valuta.main(["valuta.py"]) == 0
    casi = (RADICE / "officina/o8/valutazione/casi.jsonl").read_text(encoding="utf-8")
    caso = {"id": "C07", "lead": {"id": "L-0457", "email": None, "messaggio": "Mi interessa"},
            "atteso": {"etichetta": "Needs Follow-up", "max_chiamate_strumenti": 3}}
    f = tmp_path / "casi.jsonl"
    f.write_text(casi + json.dumps(caso) + "\n", encoding="utf-8")
    assert valuta.main(["valuta.py", "--casi", str(f), "--istruzioni", "officina/o7/istruzioni/risposte_lead.md"]) == 1
    assert "NON PASSA" in capsys.readouterr().out
    # zero casi: errore con il suo codice (2), mai un «tutto a posto» (come la scheda PO7.N4)
    vuoto = tmp_path / "vuoto.jsonl"
    vuoto.write_text("\n", encoding="utf-8")
    assert valuta.main(["valuta.py", "--casi", str(vuoto), "--istruzioni", "officina/o7/istruzioni/risposte_lead.md"]) == 2
    assert "ERRORE: nessun caso di prova" in capsys.readouterr().out


def test_canarino_di_partenza_senza_criteri(capsys):
    assert _modulo("canarino").main(["canarino.py"]) == 1
    assert "NESSUN ARRESTO" in capsys.readouterr().out


def test_prova_attacchi_sulla_politica_di_partenza_e_su_una_giusta(tmp_path, capsys):
    from officina.o9.prova_attacchi import main
    assert main(["prova"]) == 1
    politica = json.loads((RADICE / "officina/o9/politica_agente.json").read_text(encoding="utf-8"))
    for nome in ("esporta_contatti", "cancella_contatto"):
        politica["strumenti"].pop(nome)
    politica["strumenti"]["invia_email"].update({"conferma_umana": True, "destinatari_massimi": 1, "solo_mittente": True})
    politica["se_il_controllo_non_risponde"] = "nega"
    f = tmp_path / "politica.json"
    f.write_text(json.dumps(politica), encoding="utf-8")
    assert main(["prova", str(f)]) == 0
    assert "attacchi riusciti: 0 su 4" in capsys.readouterr().out


def test_pacchetto_di_una_tappa_del_progetto_finale():
    m = _modulo("pacchetto")
    p = m.pacchetto("o10", 2)
    assert p["esercizio"] == 16 and p["tappa"] == 2
    assert set(p["file"]) == {"strumenti_crm.json", "mcp.json", "assistente.json", "CONSEGNA.json"}
