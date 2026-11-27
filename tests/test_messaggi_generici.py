"""MESSAGGI-SEGNALA (decisione di France del 27/11/2026): il tester non deve capire quale protezione lo ha fermato.

I due rifiuti del legame al browser (browser diverso da quello legato; browser che non puo' custodire la chiave, per
esempio una finestra anonima) arrivano al browser IDENTICI: stesso stato, stesso corpo JSON (codice e messaggio neutri
di config protezioni.dispositivo.risposta_pubblica), stesse intestazioni, e la shell mostra lo stesso testo generico.
Niente di cio' che il browser riceve o mostra per questi casi contiene le parole che rivelano la protezione
(config protezioni.dispositivo.parole_che_rivelano, IT/EN). Il registro, per France, tiene gli eventi veri.
"""
from __future__ import annotations

import json
import re

import pytest

from corso.app import crea_app
from corso.config import Config
from corso.dispositivo import CAMPO_ACCESSO, CAMPO_PRONTO, CODICI_NASCOSTI, Dispositivi, NON_SUPPORTATO, RIFIUTATO, SFIDA_SCADUTA
from corso.dispositivo_segnalazioni_rotte import ROTTA_SFIDA
from corso.errori import CODICI_ACCESSO_SPIEGATI, ErroreAccesso, ErroreConfigurazione
from tests.protezioni_aiuti import EMAIL_BETA, ClientBeta, app_beta, config_beta_inviti, entra, invita

# intestazioni che cambiano da una risposta all'altra per natura (ora, lunghezza): non dicono nulla della protezione
INTESTAZIONI_VARIABILI = {"date", "content-length"}


def parole(cfg: Config) -> list[str]:
    return cfg.prendi("protezioni", "dispositivo", "parole_che_rivelano", tipo=list)


def ammesse(cfg: Config) -> list[str]:
    return cfg.prendi("protezioni", "dispositivo", "parole_ammesse_nel_testo", tipo=list)


def trovate(testo: str, vietate: list[str]) -> list[str]:
    basso = testo.lower()
    return [p for p in vietate if p.lower() in basso]


def righe(app) -> list[dict]:
    reg = app.state.registro
    return [json.loads(r) for g in reg.righe.giorni() for r in reg.righe.righe(g)]


def intestazioni(r) -> dict:
    return {k.lower(): v for k, v in r.headers.items() if k.lower() not in INTESTAZIONI_VARIABILI}


@pytest.fixture()
def beta(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    yield app, cfg, codice
    app.state.esercizi.chiudi()


def test_i_due_rifiuti_arrivano_identici_e_senza_parole_che_rivelano(beta):
    app, cfg, codice = beta
    legato = entra(app, EMAIL_BETA, codice)
    # (a) un altro browser con email e codice giusti
    diverso = ClientBeta(app).post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice})
    # (b) un browser che non sa custodire la chiave (finestra anonima: la shell dichiara pronto = false)
    anonimo = ClientBeta(app, dispositivo=False).post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice})
    # (c) client senza il campo (shell vecchia o client a mano)
    senza_campo = ClientBeta(app).post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice, CAMPO_ACCESSO: None})
    pubblica = cfg.prendi("protezioni", "dispositivo", "risposta_pubblica", tipo=dict)
    for r in (diverso, anonimo, senza_campo):
        assert r.status_code == 401
        assert r.json() == {"errore": pubblica["codice"], "messaggio": pubblica["messaggio"]}
        assert r.content == diverso.content  # byte per byte
        assert intestazioni(r) == intestazioni(diverso)
        visibile = r.text + json.dumps(dict(r.headers))
        assert trovate(visibile, parole(cfg)) == [], visibile
    assert legato.get("/api/stato?lingua=it").status_code == 200  # il browser legato resta dentro
    # registro (per France): i fatti veri, distinti
    eventi = [(x["evento"], x["oggetto"]) for x in righe(app)]
    assert ("dispositivo_rifiutato", RIFIUTATO) in eventi
    assert eventi.count(("dispositivo_rifiutato", NON_SUPPORTATO)) == 2


def test_il_testo_mostrato_e_lo_stesso_e_non_rivela(beta):
    app, cfg, _ = beta
    codice_pubblico = cfg.prendi("protezioni", "dispositivo", "risposta_pubblica", "codice", tipo=str)
    vietate_nel_testo = [p for p in parole(cfg) if p not in ammesse(cfg)]
    c = ClientBeta(app)
    for lingua in cfg.lingue():
        testi = c.get(f"/api/interfaccia?lingua={lingua}").json()["testi"]
        # la shell mostra testi[codice] (webapp/app.js testoAccesso): uno solo per i due casi
        assert testi[codice_pubblico].strip()
        assert trovate(testi[codice_pubblico], vietate_nel_testo) == [], (lingua, testi[codice_pubblico])
        # i codici interni non hanno un testo: nessuna frase che spieghi il legame arriva al browser
        for interno in CODICI_NASCOSTI:
            assert interno not in testi
        # nessun testo dell'interfaccia racconta il legame dell'invito al browser (la vecchia nota e i vecchi rifiuti)
        for chiave, testo in testi.items():
            assert not re.search(r"\blega(to)?\b|\bsi lega\b|\bbound\b|\binvitation key\b|\bchiave del tuo invito\b",
                                 testo, re.IGNORECASE), (lingua, chiave, testo)
        # nota della pagina d'accesso: generica (France: «Usa il browser di tutti i giorni, non una finestra anonima.»)
        assert trovate(testi["accesso_nota_finestra"], ["invit", "legat", "bound", "chiave", "key", "dispositivo", "device"]) == []


def test_sfida_e_rotta_neutre(beta):
    app, cfg, _ = beta
    assert ROTTA_SFIDA == "/api/avvio/sfida" and not trovate(ROTTA_SFIDA, parole(cfg))
    r = ClientBeta(app).get(ROTTA_SFIDA)
    assert r.status_code == 200 and r.json()["attivo"] is True
    assert trovate(r.text + json.dumps(dict(r.headers)), parole(cfg)) == [], r.text
    assert not trovate(SFIDA_SCADUTA, parole(cfg)) and not trovate(CAMPO_ACCESSO + CAMPO_PRONTO, parole(cfg))


def test_gli_altri_401_restano_come_prima(beta):
    app, cfg, codice = beta
    r = ClientBeta(app).post("/api/accesso", json={"email": EMAIL_BETA, "codice": "SBAGLIATO00"})
    assert r.status_code == 401 and r.json()["errore"] == "accesso_negato"
    d = app.state.dispositivi
    assert d.per_il_client(ErroreAccesso("x", codice="invito_scaduto")) == ("invito_scaduto", "x")
    assert d.per_il_client(ErroreAccesso("accesso negato: altro_browser", codice=RIFIUTATO))[0] == \
        cfg.prendi("protezioni", "dispositivo", "risposta_pubblica", "codice")


def test_shell_conosce_il_codice_pubblico(cfg):
    js = (cfg.percorso_file("cartella_webapp") / "app.js").read_text(encoding="utf-8")
    riga = next(r for r in js.splitlines() if r.startswith("const MOTIVI_ACCESSO"))
    motivi = json.loads(riga.split("=", 1)[1].rstrip(";"))
    assert cfg.prendi("protezioni", "dispositivo", "risposta_pubblica", "codice") in motivi
    assert not set(CODICI_NASCOSTI) & set(motivi)
    # niente di cio' che la shell scrive nella console o manda in rete nomina il legame (rotta, campi, magazzino)
    blocco = js[js.index("/* DISPOSITIVO-SEGNALAZIONI inizio"):js.index("/* DISPOSITIVO-SEGNALAZIONI fine")]
    for messaggio in re.findall(r'console\.error\("([^"]*)"', blocco):
        assert trovate(messaggio, parole(cfg)) == [], messaggio
    for nome in re.findall(r'const DISPOSITIVO_(?:MAGAZZINO|ARCHIVIO|RIGA|ROTTA_SFIDA|SFIDA_SCADUTA) = "([^"]*)"', blocco):
        assert trovate(nome, parole(cfg)) == [], nome
    assert len(re.findall(r'const DISPOSITIVO_(?:MAGAZZINO|ARCHIVIO|RIGA|ROTTA_SFIDA|SFIDA_SCADUTA) = "', blocco)) == 5


@pytest.mark.parametrize("modifica, attesa", [
    ({"protezioni.dispositivo.risposta_pubblica.codice": "  "}, "risposta_pubblica.codice vuoto"),
    ({"protezioni.dispositivo.risposta_pubblica.messaggio": ""}, "risposta_pubblica.messaggio vuoto"),
    ({"protezioni.dispositivo.risposta_pubblica.codice": RIFIUTATO}, "codice interno"),
])
def test_errori_di_config_della_risposta_pubblica(dati_config, tmp_path, orologio, modifica, attesa):
    with pytest.raises(ErroreConfigurazione, match=attesa):
        Dispositivi(config_beta_inviti(dati_config, tmp_path, **modifica), orologio, tmp_path / "stato")


def test_codice_pubblico_che_la_shell_non_sa_spiegare_ferma_l_avvio(dati_config, tmp_path, orologio):
    cfg = config_beta_inviti(dati_config, tmp_path, **{"protezioni.dispositivo.risposta_pubblica.codice": "inventato"})
    assert "inventato" not in CODICI_ACCESSO_SPIEGATI
    invita(cfg, orologio)  # la tabella degli inviti esiste: l'avvio arriva fino al controllo del codice pubblico
    with pytest.raises(ErroreConfigurazione, match="CODICI_ACCESSO_SPIEGATI|deve essere fra"):
        crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "stato", cartella_esercizi=tmp_path / "esercizi")
