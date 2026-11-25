"""Permessi dei file con dati personali su sistemi con e senza permessi POSIX (corso/permessi_file.py).

Qui si gira su Linux: Windows si simula sostituendo il nome del sistema (`permessi_file.sistema`, una volta anche
os.name stesso). Si dimostra che dove i permessi esistono si applicano, e dove non esistono il codice NON fa finta:
non chiama chmod, scrive una riga d'avviso nel log all'avvio del server e il collaudo beta la mette in AVVISI.
"""
from __future__ import annotations

import json
import logging
import os
import stat

import pytest

from corso import permessi_file as P
from corso.app import crea_app
from corso.config import FILE_CONFIG, Config
from corso.errori import ErroreConfigurazione
from strumenti import collaudo_beta as cb
from tests.protezioni_aiuti import app_beta, controlla_permessi


@pytest.fixture
def windows(monkeypatch):
    monkeypatch.setattr(P, "sistema", lambda: "nt")


@pytest.fixture
def posix(monkeypatch):
    monkeypatch.setattr(P, "sistema", lambda: P.SISTEMA_POSIX)


# I bit dei permessi si possono verificare davvero solo dove il sistema li ha: su Windows (collaudo_beta.ps1 sul PC)
# queste prove si saltano in modo dichiarato (pytest -rs le elenca); il comportamento Windows ha le sue prove qui sotto.
solo_posix_vero = pytest.mark.skipif(os.name != P.SISTEMA_POSIX, reason="servono i permessi POSIX veri (os.name = 'posix')")


def test_il_sistema_si_riconosce_da_os_name(monkeypatch):
    assert P.permessi_posix() is (os.name == "posix")
    monkeypatch.setattr(os, "name", "nt")
    assert P.permessi_posix() is False and "os.name = 'nt'" in P.avviso()
    monkeypatch.setattr(os, "name", "posix")
    assert P.permessi_posix() is True and P.avviso() is None


@solo_posix_vero
def test_posix_applica_i_permessi_e_non_avvisa(tmp_path, caplog):
    f = tmp_path / "dati.json"
    f.write_text("{}", encoding="utf-8")
    os.chmod(f, 0o644)
    P.applica(f, 0o600)
    assert stat.S_IMODE(f.stat().st_mode) == 0o600
    with caplog.at_level(logging.WARNING, logger="corso.permessi_file"):
        assert P.dichiara_all_avvio(["inviti"]) is None
    assert not caplog.records


def test_windows_non_tocca_il_file_e_lo_dichiara(tmp_path, caplog, windows, monkeypatch):
    chiamate = []
    monkeypatch.setattr(P.os, "chmod", lambda *a: chiamate.append(a))
    f = tmp_path / "dati.json"
    f.write_text("{}", encoding="utf-8")
    P.applica(f, 0o600)
    assert chiamate == []  # niente chmod che sul sistema simulato non varrebbe nulla
    with caplog.at_level(logging.WARNING, logger="corso.permessi_file"):
        riga = P.dichiara_all_avvio(["inviti", "registro"])
    assert riga and "accessibile solo all'utente" in riga and "file in uso: inviti, registro" in riga
    assert [r.getMessage() for r in caplog.records] == [riga]
    assert P.dichiara_all_avvio([]) is None  # nessun file con dati personali: niente da dichiarare


def test_permessi_in_config_scritti_male_sono_un_errore():
    dati = json.loads(FILE_CONFIG.read_text(encoding="utf-8"))
    dati["account"]["permessi_file"] = "rw"
    with pytest.raises(ErroreConfigurazione, match="account.permessi_file deve essere un numero ottale"):
        P.ottale(Config(dati, "prova"), "account", "permessi_file")
    del dati["account"]["permessi_file"]
    with pytest.raises(ErroreConfigurazione, match="permessi_file"):
        P.ottale(Config(dati, "prova"), "account", "permessi_file")


def test_server_beta_su_windows_scrive_l_avviso_all_avvio(dati_config, tmp_path, orologio, windows, caplog):
    with caplog.at_level(logging.WARNING, logger="corso.permessi_file"):
        app, cfg, _ = app_beta(dati_config, tmp_path, orologio)
    try:
        assert "file in uso: inviti, sessioni, registro" in app.state.avviso_permessi
        assert any("accessibile solo all'utente" in r.getMessage() for r in caplog.records)
        # le prove dei permessi, su Windows, controllano l'avviso invece dei bit (che li' valgono 0o666)
        controlla_permessi(app.state.inviti.percorso, 0o600, app)
    finally:
        app.state.esercizi.chiudi()
        app.state.esercizi_officina.chiudi()


def test_server_alpha_su_windows_non_ha_file_personali_e_non_avvisa(tmp_path, windows, caplog):
    with caplog.at_level(logging.WARNING, logger="corso.permessi_file"):
        app = crea_app(Config(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), "vera"), cartella_stato=tmp_path / "s")
    assert app.state.avviso_permessi is None and not caplog.records


@solo_posix_vero
def test_server_beta_su_linux_applica_i_permessi_senza_avviso(dati_config, tmp_path, orologio):
    app, cfg, _ = app_beta(dati_config, tmp_path, orologio)
    try:
        assert app.state.avviso_permessi is None
        controlla_permessi(app.state.inviti.percorso, int(cfg.prendi("account", "permessi_file"), 8), app)
    finally:
        app.state.esercizi.chiudi()
        app.state.esercizi_officina.chiudi()


def test_controllo_delle_prove_su_windows_pretende_l_avviso(tmp_path, windows, monkeypatch):
    f = tmp_path / "x"
    f.write_text("", encoding="utf-8")
    os.chmod(f, 0o666)
    controlla_permessi(f, 0o600)  # su Windows i bit non contano: conta l'avviso
    monkeypatch.setattr(P, "avviso", lambda: "altro")
    with pytest.raises(AssertionError):
        controlla_permessi(f, 0o600)


def test_collaudo_beta_mette_l_avviso_dei_permessi_solo_su_windows(monkeypatch, posix):
    monkeypatch.setattr(cb, "NON_ANCORA_REALIZZATE", ())
    assert cb.avvisi_protezioni() == []
    monkeypatch.setattr(P, "sistema", lambda: "nt")
    (riga,) = cb.avvisi_protezioni()
    assert "senza permessi POSIX" in riga and "accessibile solo all'utente" in riga
