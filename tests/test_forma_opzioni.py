"""RITOCCHI-BIBBIA (24/11/2026), regola R34 della Bibbia (C5 Q1: opzioni lunghe uguali): il validatore dei lotti
(strumenti/inserisci_domande.py) rifiuta, nelle pillole dell'Officina delle fasce in config
officina.domande_lunghezza_opzioni, un livello con un'opzione fuori dalla tolleranza di lunghezza dalla media."""
from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest

import strumenti.inserisci_domande as ins
from corso.config import FILE_CONFIG, RADICE_PROGETTO
from corso.errori import ErroreConfigurazione

FILE_CORSO_L2 = RADICE_PROGETTO / "dati" / "officina" / "corso_officina.json"
CARTELLA_LOTTI = RADICE_PROGETTO / "strumenti" / "domande_autori"


def config() -> dict:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))


def corso_l2() -> dict:
    return json.loads(FILE_CORSO_L2.read_text(encoding="utf-8"))


def domande_officina() -> list[dict]:
    return [d for f in sorted(CARTELLA_LOTTI.glob("lotto_o*.json")) for d in json.loads(f.read_text(encoding="utf-8"))]


def domanda(fascia: str) -> dict:
    """Una domanda vera di una pillola della fascia data (copia)."""
    fascia_di = {p["id"]: p.get("fascia") for m in corso_l2()["moduli"] for p in m["pillole"]}
    return copy.deepcopy(next(d for d in domande_officina() if fascia_di.get(d["pillola"]) == fascia))


def sbilancia(d: dict, lingua: str) -> dict:
    """Allunga la prima opzione del livello 1, in una lingua, fino a tre volte la media del livello."""
    ops = d["livello1"]["opzioni"]
    media = sum(len(o["testo"][lingua]) for o in ops) / len(ops)
    ops[0]["testo"][lingua] = ops[0]["testo"][lingua] + " x" * int(media)
    return d


def test_la_regola_sta_in_config_con_il_suo_perche():
    r = config()["officina"]["domande_lunghezza_opzioni"]
    assert r["_why"] and 0 < r["tolleranza"] < 1 and set(r["lingue"]) == {"it", "en"} and r["fasce"] == ["nucleo"]


def test_tutti_i_lotti_dell_officina_rispettano_la_forma_delle_opzioni():
    """Le schede di nucleo O0-O5 pareggiate nel giro di ritocchi; vale anche per i lotti degli anelli futuri."""
    assert ins.opzioni_fuori_misura(corso_l2(), domande_officina(), config()) == {}


@pytest.mark.parametrize("lingua", ["it", "en"])
def test_un_livello_sbilanciato_nel_nucleo_e_segnalato(lingua):
    d = sbilancia(domanda("nucleo"), lingua)
    esiti = ins.opzioni_fuori_misura(corso_l2(), [d], config())
    assert list(esiti) == [d["id"]]
    assert len(esiti[d["id"]]) == 1 and esiti[d["id"]][0].startswith(f"livello1 [{lingua}]")
    assert f"fuori {d['livello1']['opzioni'][0]['id']} " in esiti[d["id"]][0]


def test_le_fasce_fuori_regola_non_si_guardano():
    d = sbilancia(domanda("bonus"), "it")
    assert ins.opzioni_fuori_misura(corso_l2(), [d], config()) == {}


def test_regola_mancante_o_sbagliata_e_un_errore_esplicito():
    dati = config()
    del dati["officina"]["domande_lunghezza_opzioni"]["tolleranza"]
    with pytest.raises(ErroreConfigurazione, match="domande_lunghezza_opzioni.tolleranza"):
        ins.opzioni_fuori_misura(corso_l2(), [domanda("nucleo")], dati)
    dati = config()
    dati["officina"]["domande_lunghezza_opzioni"]["tolleranza"] = 1.5
    with pytest.raises(ins.ErroreInserimento, match="fuori da"):
        ins.opzioni_fuori_misura(corso_l2(), [domanda("nucleo")], dati)


@pytest.fixture
def corso_l2_temporaneo(tmp_path, monkeypatch):
    """Lo strumento scrive su una copia del corso dell'Officina, mai su dati/officina/corso_officina.json."""
    f = tmp_path / "corso_officina.json"
    f.write_text(FILE_CORSO_L2.read_text(encoding="utf-8"), encoding="utf-8")
    vero = ins.leggi_json

    def leggi(percorso):
        dati = vero(percorso)
        if Path(percorso).name == "piattaforma.json":
            dati["officina"]["file_corso"] = str(f)
        return dati
    monkeypatch.setattr(ins, "leggi_json", leggi)
    return f


def scrivi_lotto(tmp_path: Path, domande: list[dict]) -> Path:
    f = tmp_path / "lotto.json"
    f.write_text(json.dumps(domande, ensure_ascii=False), encoding="utf-8")
    return f


def test_il_validatore_ferma_un_lotto_fuori_misura(tmp_path, corso_l2_temporaneo, capsys):
    d = sbilancia(domanda("nucleo"), "en")
    prima = corso_l2_temporaneo.read_text(encoding="utf-8")
    assert ins.main(["x", str(scrivi_lotto(tmp_path, [d]))]) == 1
    out = capsys.readouterr().out
    assert f"OPZIONI FUORI MISURA {d['id']}: livello1 [en]" in out and "forma delle opzioni: 1 domande fuori misura" in out
    assert "corso NON modificato" in out
    assert corso_l2_temporaneo.read_text(encoding="utf-8") == prima


def test_il_validatore_lascia_passare_un_lotto_in_misura(tmp_path, corso_l2_temporaneo, capsys):
    d = domanda("nucleo")
    assert ins.main(["x", "--verifica", str(scrivi_lotto(tmp_path, [d]))]) == 0
    assert "forma delle opzioni: 0 domande fuori misura" in capsys.readouterr().out
