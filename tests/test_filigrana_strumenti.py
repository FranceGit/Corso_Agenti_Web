"""PROTEZIONI P5 — strumenti di contorno della filigrana invisibile: tabella leggibile con i punti misurati
(strumenti/filigrana_tabella.py) e copia di prova con la filigrana scritta nei dati (strumenti/filigrana_copia_prova.py)."""
from __future__ import annotations

import json

from corso.catalogo import Catalogo
from corso.config import Config
from strumenti import filigrana_copia_prova as C
from strumenti import filigrana_tabella as T

SEGRETO = "segreto-di-prova-" + "w" * 32


def test_tabella_leggibile_con_punti_per_scheda(tmp_path, capsys):
    uscita = tmp_path / "TABELLA.md"
    assert T.main(["--uscita", str(uscita)]) == 0
    testo = uscita.read_text(encoding="utf-8")
    for atteso in ("## 2. Italiano (it)", "## 3. Inglese (en)", "**per esempio** / **ad esempio**", "**for example** / **for instance**",
                   "Punti utili per scheda", "| P1.1 |", "spento", "APPROVATA"):
        assert atteso in testo, atteso
    assert T.main(["--json"]) == 0
    numeri = json.loads(capsys.readouterr().out)
    for lingua in ("it", "en"):
        mis = numeri["lingue"][lingua]
        assert len(mis["schede"]) >= 100 and mis["totale_schede"] == sum(mis["schede"].values()) == sum(mis["gruppi"].values())
        assert mis["mediana"] >= 3 and mis["totale_enunciati"] > 200
    assert T.main([]) == 0 and "Tabella dei sinonimi" in capsys.readouterr().out
    rotta = tmp_path / "config.json"
    rotta.write_text("{}", encoding="utf-8")
    assert T.main(["--config", str(rotta)]) == 1
    assert "ERRORE" in capsys.readouterr().err


def test_copia_di_prova_forma_piu_lunga_e_per_invito(tmp_path, capsys, monkeypatch):
    dest = tmp_path / "copia"
    assert C.main(["--destinazione", str(dest), "--forma", "piu_lunga"]) == 0
    assert "testi cambiati" in capsys.readouterr().out
    assert not (dest / ".git").exists() and (dest / "corso" / "filigrana.py").is_file()
    dati = json.loads((dest / "config" / "piattaforma.json").read_text(encoding="utf-8"))
    for sezione, chiave in (("percorsi_file", "corso"), ("percorsi_file", "cartella_lezioni"), ("percorsi_file", "knowledge_graph")):
        dati[sezione][chiave] = str(dest / dati[sezione][chiave])
    cat = Catalogo(Config(dati, "copia"))       # i dati della copia sono validi (tracciatura delle fonti compresa)
    assert len(list(cat.corso.pillole())) >= 40
    # destinazione non vuota: errore, niente sovrascritture
    assert C.main(["--destinazione", str(dest), "--forma", "prima"]) == 1
    assert "non e' vuota" in capsys.readouterr().err
    # per invito serve il segreto
    monkeypatch.delenv("CORSO_FILIGRANA_SEGRETO", raising=False)
    assert C.main(["--destinazione", str(tmp_path / "altra"), "--invito", "tester-07"]) == 1
    assert "CORSO_FILIGRANA_SEGRETO" in capsys.readouterr().err


def test_fonti_riallineate_quando_la_frase_citata_cambia():
    """«inizio» della tracciatura interna segue la frase con la filigrana (anche quando il punto sta nel tratto citato)."""
    from tests.test_filigrana_invisibile import tabella_di_prova
    fil = tabella_di_prova([{"id": "quindi", "forme": ["quindi", "perciò"]}, {"id": "esempio", "forme": ["per esempio", "ad esempio"]}])
    testo = "Piove forte, quindi resto qui; per esempio leggo un libro, quindi imparo molto."
    invito = next(f"i{n}" for n in range(200) if len(fil.sostituzioni(testo, "it", f"i{n}")) == 3)
    segnato = fil.testo(testo, "it", invito)
    for inizio in ("Piove forte, quindi resto", "resto qui; per esempio leggo", "leggo un libro", "Piove forte, qui", "imparo molto."):
        originale = {"segmenti": [{"id": "s", "narrazione": [{"it": testo, "en": "x"}], "prova_tu": {"guarda": {"it": testo, "en": "x"}}}]}
        nuovo = {"fonti": [{"segmento": "s", "campo": "narrazione", "indice": 0, "inizio": inizio},
                           {"segmento": "s", "campo": "prova_tu.guarda", "indice": 0, "inizio": inizio}]}
        C.riallinea_fonti(originale, nuovo, fil, invito)
        for voce in nuovo["fonti"]:
            assert voce["inizio"] in segnato and len(voce["inizio"]) >= 10, (inizio, voce["inizio"], segnato)


def test_misura_fughe_genera_un_segreto_di_misura_solo_se_manca(monkeypatch):
    from corso.config import carica_config
    from corso.protezioni import PROFILO_BETA, config_di_profilo
    from strumenti import misura_fughe as M
    beta = config_di_profilo(carica_config(), PROFILO_BETA)
    assert M.prepara_segreto_di_misura(beta) is False  # c'e' gia' (segreto di prova delle prove)
    monkeypatch.delenv("CORSO_FILIGRANA_SEGRETO")
    assert M.prepara_segreto_di_misura(carica_config()) is False  # alpha: filigrana spenta, nessun segreto
    assert M.prepara_segreto_di_misura(beta) is True
    import os
    assert len(os.environ["CORSO_FILIGRANA_SEGRETO"]) >= beta.prendi("protezioni", "filigrana_invisibile", "byte_minimi_segreto")
