"""PROTEZIONI P3: strumenti/registro.py legge il registro degli accessi (riassunto per giorno, pillole consegnate,
indirizzi e dispositivi distinti), filtra per persona e per periodo, e si ferma con un errore chiaro."""
from __future__ import annotations

import json
from datetime import timedelta

from corso.registro import Registro, cartella_del_registro, file_del_giorno
from strumenti import registro as strumento
from tests.protezioni_aiuti import config_beta_inviti, metti


def registro_di_prova(dati_config, tmp_path, orologio):
    cfg = config_beta_inviti(dati_config, tmp_path)
    reg = Registro(cfg, orologio, tmp_path / "stato")
    reg.evento("accesso_ok", utente="aaaa1111")
    reg.evento("pillola_consegnata", oggetto="livello1:P1.1", utente="aaaa1111")
    reg.evento("pillola_consegnata", oggetto="livello1:P1.2", utente="bbbb2222")
    primo = orologio().date()
    orologio.avanza(24)
    reg.evento("pillola_consegnata", oggetto="officina:PO0.1", utente="aaaa1111")
    reg.evento("accesso_rifiutato", oggetto="accesso_negato", utente=None)
    # indirizzo e dispositivo scritti come li scrive il server (contesto della richiesta)
    f = file_del_giorno(reg.cartella, orologio().date())
    righe = [json.loads(r) for r in f.read_text(encoding="utf-8").splitlines()]
    righe[0].update(ip="192.0.2.0", dispositivo="1234abcd")
    f.write_text("".join(json.dumps(r) + "\n" for r in righe), encoding="utf-8")
    return cfg, reg, primo


def esegui(argomenti, **kw):
    uscita = []
    codice = strumento.main(argomenti, stampa=uscita.append, **kw)
    return codice, "\n".join(uscita)


def test_riassunto_per_giorno_e_totale(dati_config, tmp_path, orologio):
    cfg, reg, primo = registro_di_prova(dati_config, tmp_path, orologio)
    codice, testo = esegui(["--cartella", str(reg.cartella)])
    assert codice == 0
    assert f"{primo.isoformat()}  righe 3  persone 2" in testo
    assert "pillole consegnate (2): livello1:P1.1, livello1:P1.2" in testo
    assert "TOTALE  giorni 2  righe 5  pillole consegnate 3" in testo
    assert "persone: aaaa1111, bbbb2222" in testo
    assert "indirizzi (troncati): 192.0.2.0" in testo and "dispositivi (impronte): 1234abcd" in testo
    assert "filtro: nessuno" in testo


def test_filtri_per_persona_e_per_periodo(dati_config, tmp_path, orologio):
    cfg, reg, primo = registro_di_prova(dati_config, tmp_path, orologio)
    codice, testo = esegui(["--cartella", str(reg.cartella), "--utente", "aaaa1111"])
    assert codice == 0 and "TOTALE  giorni 2  righe 3  pillole consegnate 2" in testo and "bbbb2222" not in testo
    codice, testo = esegui(["--cartella", str(reg.cartella), "--dal", primo.isoformat(), "--al", primo.isoformat()])
    assert codice == 0 and "TOTALE  giorni 1  righe 3" in testo and "officina:PO0.1" not in testo
    codice, testo = esegui(["--cartella", str(reg.cartella), "--dal", (primo + timedelta(days=1)).isoformat()])
    assert codice == 0 and "TOTALE  giorni 1  righe 2" in testo
    codice, testo = esegui(["--cartella", str(reg.cartella), "--utente", "nessuno00"])
    assert codice == 0 and "TOTALE  giorni 0  righe 0" in testo and "persone: -" in testo


def test_cartella_di_config(dati_config, tmp_path, orologio):
    """Senza --cartella: quella di config, accanto alla cartella di stato degli studenti."""
    dati = json.loads(json.dumps(dati_config))
    metti(dati, "percorsi_file.cartella_stato_studenti", str(tmp_path / "stato"))
    cfg, reg, _ = registro_di_prova(dati, tmp_path, orologio)
    assert reg.cartella == cartella_del_registro(cfg, cfg.percorso_file("cartella_stato_studenti"))
    codice, testo = esegui([], cfg=cfg)
    assert codice == 0 and f"registro: {reg.cartella}" in testo and "righe 5" in testo


def test_errori_chiari(dati_config, tmp_path, orologio):
    cfg, reg, primo = registro_di_prova(dati_config, tmp_path, orologio)
    codice, testo = esegui(["--cartella", str(tmp_path / "non_esiste")])
    assert codice == 1 and "ERRORE: cartella del registro inesistente" in testo
    codice, testo = esegui(["--cartella", str(reg.cartella), "--dal", "2026-12-02", "--al", "2026-12-01"])
    assert codice == 1 and "dopo --al" in testo
    with file_del_giorno(reg.cartella, primo).open("a", encoding="utf-8") as f:
        f.write("non e' json\n")
    codice, testo = esegui(["--cartella", str(reg.cartella)])
    assert codice == 1 and f"{primo.isoformat()}.jsonl:4: riga illeggibile" in testo
    (reg.cartella / "appunti.txt").write_text("x", encoding="utf-8")  # file che non e' del registro: ignorato
    file_del_giorno(reg.cartella, primo).write_text('{"senza": "evento"}\n', encoding="utf-8")
    codice, testo = esegui(["--cartella", str(reg.cartella)])
    assert codice == 1 and "riga illeggibile" in testo
