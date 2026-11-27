"""PROTEZIONI P2: lo strumento strumenti/misura_fughe.py (server vero su una porta libera, HTTP vero) deve dare,
fuga per fuga, APERTA nel profilo alpha di oggi e CHIUSA nel profilo beta (rosso/verde di ogni protezione)."""
from __future__ import annotations

import json
import socket

import pytest

from corso.config import carica_config
from strumenti import misura_fughe

QUOTA = carica_config().prendi("protezioni", "consegna", "pillole_nuove")  # schede nuove al giorno (config, non codice)

CHIUSE_IN_BETA = ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F9", "F10", "F12",
                  "DISPOSITIVO"]  # DISPOSITIVO-SEGNALAZIONI: secondo browser con lo stesso invito


def porta_libera() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def misura(profilo: str, tmp_path, capsys) -> dict:
    uscita = tmp_path / f"{profilo}.json"
    assert misura_fughe.main(["--profilo", profilo, "--porta", str(porta_libera()), "--raffica", "40",
                              "--uscita", str(uscita)]) == 0
    stampato = capsys.readouterr().out
    dati = json.loads(uscita.read_text(encoding="utf-8"))
    for fuga, voce in dati["esiti"].items():
        assert f"{fuga:4} {voce['esito']}" in stampato
    return dati


def test_profilo_alpha_di_oggi_fughe_aperte_come_misurato(tmp_path, capsys):
    """Il profilo di France resta quello di oggi: nessuna protezione scatta (stessi numeri del progetto, §1.2)."""
    dati = misura("alpha", tmp_path, capsys)
    esiti = {k: v["esito"] for k, v in dati["esiti"].items()}
    assert all(esiti[f] == "APERTA" for f in CHIUSE_IN_BETA), esiti
    assert dati["F12_righe_di_registro"] == 0 and dati["F12_file_di_registro"] == 0  # alpha: il registro non scrive
    assert dati["F4_raffica_accessi_sbagliati"]["stati"] == {"401": 40}
    assert dati["F5_pillole_livello1"]["stati"] == {"200": dati["F5_pillole_livello1"]["in_mappa"]}
    assert dati["F9_due_dispositivi"] == [200, 200] and dati["F9_cookie_secure"] is False


def test_profilo_beta_fughe_chiuse(tmp_path, capsys):
    dati = misura("beta", tmp_path, capsys)
    esiti = {k: v["esito"] for k, v in dati["esiti"].items()}
    assert all(esiti[f] == "CHIUSA" for f in CHIUSE_IN_BETA), esiti
    assert esiti["F8"] == "FUORI DAL SERVER" and esiti["F11"] == "APERTA (voluta)"
    # PROTEZIONI P3: registro scritto, con gli eventi della misura, senza email ne' indirizzo intero
    assert dati["F12_email_nel_registro"] == 0 and dati["F12_indirizzi_interi_nel_registro"] == 0
    assert {"accesso_ok", "accesso_rifiutato", "sessione_sostituita", "pillola_consegnata", "quota_superata",
            "animazione", "limite_superato", "dispositivo_registrato", "dispositivo_rifiutato"} <= set(dati["F12_eventi"]), dati["F12_eventi"]
    secondo = dati["DISPOSITIVO_secondo_browser"]  # DISPOSITIVO-SEGNALAZIONI
    # MESSAGGI-SEGNALA: il browser riceve il codice neutro (avvio_non_riconosciuto), il registro l'evento vero (sopra)
    assert secondo == {"accesso": 401, "errore": "avvio_non_riconosciuto", "sessione_secondo_browser": 401,
                       "sessione_browser_legato": 200, "modo": "blocco"}
    off = dati["F5_officina_dopo_livello1"]  # PROTEZIONI P6: Officina aperta dopo il livello 1, il giorno dopo
    assert off["percorso"] == 200 and 0 < off["stati"]["200"] <= QUOTA and off["animazioni"]["scaricati"] <= off["stati"]["200"]
    assert off["schede_esercizi"]["scaricate"] < off["schede_esercizi"]["esercizi"]
    assert dati["F12_eventi"]["pillola_consegnata"] == QUOTA + off["stati"]["200"] and dati["F12_utenti_distinti"] == 1
    assert dati["accesso_utente_di_prova"] == 200 and dati["F3_accesso_codice_condiviso_email_qualunque"] == 401
    assert dati["F5_pillole_livello1"]["stati"]["200"] == QUOTA and "429" in dati["F5_pillole_livello1"]["stati"]
    assert dati["F4_raffica_accessi_sbagliati"]["stati"] == {"401": 10, "429": 30}
    assert dati["F6_animazioni_senza_pillole"]["livello1"]["scaricati"] == 0
    assert dati["F6_animazioni_senza_pillole"]["officina"]["scaricati"] == 0
    assert dati["F6_animazioni_dopo_le_pillole"] <= QUOTA
    assert dati["F9_due_dispositivi"] == [401, 200] and dati["F9_cookie_secure"] is True


def test_argomenti_obbligatori():
    with pytest.raises(SystemExit):
        misura_fughe.main(["--profilo", "gamma", "--porta", "1", "--uscita", "x", "--raffica", "1"])
