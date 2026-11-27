"""ONLINE-NEON (26/11/2026): strumenti di France contro il database della beta online (qui: Postgres LOCALE di prova).

strumenti/inviti.py e strumenti/registro.py con --archivio postgres, strumenti/copia_dati.py (copia, verifica,
pulizia dei 14 giorni, ripristino solo in un database vuoto), online_neon.ps1 (controlli statici: su Linux non gira).
"""
from __future__ import annotations

import copy
import json
import re
import uuid
from datetime import date, datetime, timedelta, timezone

import pytest

from corso.config import RADICE_PROGETTO, Config
from corso.deposito import SPAZIO_CONSEGNE, SPAZIO_STATO_LIVELLO1
from corso.registro import Registro
from esercizi.motore.esecutore import pseudonimo
from strumenti import copia_dati, inviti as strumento_inviti, registro as strumento_registro
from tests.protezioni_aiuti import config_beta_inviti

VARIABILE_PROVA = "CORSO_DSN_DI_PROVA"
ORA = datetime(2026, 12, 20, 10, 30, tzinfo=timezone.utc)


def cfg_online(dati_config: dict, tmp_path) -> Config:
    """Config beta con l'archivio postgres e la DSN nella variabile DI PROVA (mai quella vera)."""
    cfg = config_beta_inviti(dati_config, tmp_path)
    dati = copy.deepcopy(cfg._dati)
    dati["archivio"]["variabile_dsn"] = VARIABILE_PROVA
    return Config(dati, "config di prova online")


@pytest.fixture
def online(dati_config, tmp_path, deposito_pg, pg_server, monkeypatch):
    monkeypatch.setenv(VARIABILE_PROVA, pg_server[1])
    return cfg_online(dati_config, tmp_path), deposito_pg


def esegui(modulo, argomenti, **kw) -> tuple[int, list[str]]:
    righe: list[str] = []
    return modulo.main(argomenti, stampa=righe.append, **kw), righe


def test_inviti_sul_database(online):
    cfg, deposito = online
    orologio = lambda: ORA  # noqa: E731
    codice, righe = esegui(strumento_inviti, ["--archivio", "postgres", "aggiungi", "--email", "Ada@Esempio.it",
                                              "--nda", "2026-12-01", "--giorni", "3"], cfg=cfg, orologio=orologio)
    assert codice == 0 and righe[-1].startswith("CODICE PERSONALE")
    id_invito = righe[0].split()[0]
    codice, righe = esegui(strumento_inviti, ["--archivio", "postgres", "elenco"], cfg=cfg, orologio=orologio)
    assert codice == 0 and righe[-1] == "inviti: 1" and "ada@esempio.it" in righe[0]
    # dati di studio della persona nel database (stato, consegne, verbali): chiudi-beta li trova e li cancella
    h = json.dumps({})
    email = "ada@esempio.it"
    from corso.stato import nome_documento
    deposito.contenitore(SPAZIO_STATO_LIVELLO1, RADICE_PROGETTO).scrivi(nome_documento(email), h)
    deposito.contenitore(SPAZIO_CONSEGNE, RADICE_PROGETTO).scrivi(nome_documento(email), h)
    deposito.contenitore("tentativi_esercizi", RADICE_PROGETTO).scrivi(f"{pseudonimo(email)}/tentativi/e01_0001.json", h)
    dopo = lambda: ORA + timedelta(days=40)  # noqa: E731
    codice, righe = esegui(strumento_inviti, ["--archivio", "postgres", "chiudi-beta", "--cancella-dopo-giorni", "30"],
                           cfg=cfg, orologio=dopo)
    assert codice == 0 and "dati presenti: 3" in righe[0] and righe[-1].startswith("PROVA A SECCO")
    codice, righe = esegui(strumento_inviti, ["--archivio", "postgres", "chiudi-beta", "--cancella-dopo-giorni", "30",
                                              "--esegui"], cfg=cfg, orologio=dopo)
    assert codice == 0 and righe[-1].startswith("CANCELLATI")
    assert deposito.contenitore(SPAZIO_STATO_LIVELLO1, RADICE_PROGETTO).elenca() == []
    assert deposito.contenitore("tentativi_esercizi", RADICE_PROGETTO).elenca() == []
    codice, righe = esegui(strumento_inviti, ["--archivio", "postgres", "elenco"], cfg=cfg, orologio=dopo)
    assert f"{id_invito}  ada@esempio.it  stato=chiuso" in righe[0]


def test_inviti_senza_variabile_si_ferma(dati_config, tmp_path, monkeypatch):
    monkeypatch.delenv(VARIABILE_PROVA, raising=False)
    codice, righe = esegui(strumento_inviti, ["--archivio", "postgres", "elenco"], cfg=cfg_online(dati_config, tmp_path))
    assert codice == 1 and righe[-1].startswith("ERRORE") and VARIABILE_PROVA in righe[-1]


def test_registro_sul_database(online):
    cfg, deposito = online
    reg = Registro(cfg, lambda: ORA, RADICE_PROGETTO / "stato_inesistente", deposito=deposito)
    reg.evento("accesso_ok", utente="ab12cd34")
    reg.evento("pillola_consegnata", oggetto="livello1:P1.1", utente="ab12cd34")
    reg.evento("accesso_ok", utente="ffff0000")
    codice, righe = esegui(strumento_registro, ["--archivio", "postgres", "--utente", "ab12cd34"], cfg=cfg)
    assert codice == 0 and righe[0].startswith("registro: database della beta online")
    assert any("pillole consegnate (1): livello1:P1.1" in r for r in righe)
    assert any(r.startswith("TOTALE  giorni 1  righe 2") for r in righe)
    deposito.righe_registro(None, None).aggiungi(ORA.date(), "non json")
    codice, righe = esegui(strumento_registro, ["--archivio", "postgres"], cfg=cfg)
    assert codice == 1 and "database, 2026-12-20:4: riga illeggibile" in righe[-1]


def test_copia_verifica_pulizia_e_ripristino(online, pg_server, tmp_path):
    cfg, deposito = online
    deposito.contenitore("inviti", RADICE_PROGETTO).scrivi("inviti.json", json.dumps({"versione": 1, "inviti": [{"id": "a"}]}))
    deposito.contenitore(SPAZIO_STATO_LIVELLO1, RADICE_PROGETTO).scrivi("h1.json", '{"salute": 7, "nome": "Lucía"}')
    deposito.righe_registro(None, None).aggiungi(date(2026, 12, 19), '{"evento": "accesso_ok"}')
    cartella = tmp_path / "copie"
    cartella.mkdir()
    prefisso = cfg.prendi("archivio", "copie", "prefisso_file")
    vecchia = cartella / f"{prefisso}{(ORA - timedelta(days=15)).strftime(copia_dati.FORMATO_DATA)}.json"
    recente = cartella / f"{prefisso}{(ORA - timedelta(days=13)).strftime(copia_dati.FORMATO_DATA)}.json"
    estraneo = cartella / f"{prefisso}non-una-data.json"
    for f in (vecchia, recente, estraneo):
        f.write_text("{}", encoding="utf-8")
    codice, righe = esegui(copia_dati, ["esporta", "--cartella", str(cartella)], cfg=cfg, orologio=lambda: ORA)
    assert codice == 0, righe
    nuova = cartella / f"{prefisso}2026-12-20_103000.json"
    assert nuova.is_file() and not vecchia.exists() and recente.exists() and estraneo.exists()
    assert "documenti: 2 (inviti 1, stato_livello1 1)" in righe and "inviti nella tabella: 1" in righe
    assert any(r.startswith("righe del registro: 1 in 1 giorni") for r in righe)
    codice, righe = esegui(copia_dati, ["verifica", "--file", str(nuova)], cfg=cfg, ambiente={})
    assert codice == 0 and "documenti: 2 (inviti 1, stato_livello1 1)" in righe
    # ripristino: mai sopra dati esistenti
    codice, righe = esegui(copia_dati, ["ripristina", "--file", str(nuova)], cfg=cfg)
    assert codice == 1 and "NON e' vuoto" in righe[-1]
    pg, _ = pg_server
    dsn_vuoto = pg.crea_database("ripristino_" + uuid.uuid4().hex[:8])
    from corso import migrazioni_db
    migrazioni_db.applica(cfg, dsn_vuoto, lambda _r: None)
    amb = {VARIABILE_PROVA: dsn_vuoto}
    codice, righe = esegui(copia_dati, ["ripristina", "--file", str(nuova)], cfg=cfg, ambiente=amb)
    assert codice == 0 and righe[-1].startswith("PROVA A SECCO")
    codice, righe = esegui(copia_dati, ["ripristina", "--file", str(nuova), "--esegui"], cfg=cfg, ambiente=amb)
    assert codice == 0 and righe[-1].startswith("RIPRISTINATA")
    codice, righe = esegui(copia_dati, ["esporta", "--cartella", str(tmp_path / "copie2")], cfg=cfg, ambiente=amb,
                           orologio=lambda: ORA)
    rifatta = json.loads((tmp_path / "copie2" / nuova.name).read_text(encoding="utf-8"))
    originale = json.loads(nuova.read_text(encoding="utf-8"))
    assert rifatta["documenti"] == originale["documenti"] and rifatta["registro"] == originale["registro"]
    # copia di uno schema diverso o file che non e' una copia
    originale["schema"] = 99
    diversa = tmp_path / "diversa.json"
    diversa.write_text(json.dumps(originale), encoding="utf-8")
    codice, righe = esegui(copia_dati, ["ripristina", "--file", str(diversa)], cfg=cfg, ambiente=amb)
    assert codice == 1 and "schema 99" in righe[-1]
    for testo in ("{rotto", "[]", json.dumps({"formato": "altro"})):
        diversa.write_text(testo, encoding="utf-8")
        codice, righe = esegui(copia_dati, ["verifica", "--file", str(diversa)], cfg=cfg, ambiente={})
        assert codice == 1 and righe[-1].startswith("ERRORE")


def test_pulizia_copie_rifiuta_giorni_non_validi(dati_config, tmp_path):
    cfg = cfg_online(dati_config, tmp_path)
    dati = copy.deepcopy(cfg._dati)
    dati["archivio"]["copie"]["giorni_conservazione"] = 0
    with pytest.raises(Exception, match="giorni_conservazione"):
        copia_dati.pulisci_copie(Config(dati, "x"), tmp_path, ORA, print)


def test_copia_senza_variabile_si_ferma(dati_config, tmp_path):
    codice, righe = esegui(copia_dati, ["esporta", "--cartella", str(tmp_path)], cfg=cfg_online(dati_config, tmp_path),
                           ambiente={})
    assert codice == 1 and VARIABILE_PROVA in righe[-1]


# ------------------------------------------------------------ online_neon.ps1 (su Linux non gira: controlli statici)

def test_script_powershell_di_france():
    testo = (RADICE_PROGETTO / "online_neon.ps1").read_text(encoding="utf-8")
    assert all(ord(c) < 128 for c in testo)  # Windows PowerShell 5.1 legge i .ps1 senza BOM come ANSI
    azioni = re.search(r'ValidateSet\(([^)]*)\)', testo).group(1)
    nomi = re.findall(r'"([a-z-]+)"', azioni)
    assert set(nomi) == {"migrazioni", "stato", "invito", "inviti", "revoca", "proroga", "nuovo-codice", "registro",
                         "copia", "verifica-copia", "salute",
                         "libera-dispositivo", "segnalazioni"}  # DISPOSITIVO-SEGNALAZIONI
    for nome in nomi:
        if nome != "salute":
            assert f'"{nome}" {{' in testo  # ogni azione ha il suo comando
    assert "$Config.archivio.variabile_dsn" in testo and "$Config.server.percorso_controllo_salute" in testo
    assert "postgresql://" not in testo and "postgres://" not in testo  # nessuna DSN scritta nello script
    assert 'StartsWith("CODICE PERSONALE")' in testo and "ESITO: VERDE" in testo and "ESITO: ROSSO" in testo
    assert "--archivio\", \"postgres\"" in testo
    assert strumento_inviti.__doc__ and "--archivio postgres" in strumento_inviti.__doc__
