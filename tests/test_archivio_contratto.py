"""Prove di contratto dell'archivio (ONLINE-NEON, 26/11/2026): le STESSE prove girano sull'archivio su file e su quello
postgres (fixture `deposito`, tests/conftest.py, con un Postgres LOCALE di prova), e alla fine si confronta che i due
archivi diano esiti identici sullo stesso caso d'uso del tester (accesso, studio, quota, esercizio, registro, riavvio).
"""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest

from corso.account import Sessioni
from corso.deposito import (
    SPAZIO_INVITI, BACKEND_FILE, ContenitoreFile, DepositoFile, RigheDelGiorno, controlla_nome,
)
from corso.errori import ErroreAccesso, ErroreConfigurazione, ErroreDati
from corso.inviti import TabellaInviti
from corso.registro import Registro
from esercizi.motore.configurazione import carica_laboratorio
from esercizi.motore.esecutore import MotoreEsercizi
from esercizi.tests.soluzioni import risolvi_e01
from tests.protezioni_aiuti import (
    ALTRA_BETA, EMAIL_BETA, NDA, ClientBeta, config_beta_inviti, pillole_del_percorso,
)

ORA = datetime(2026, 11, 26, 9, 0, tzinfo=timezone.utc)


class Orologio:
    def __init__(self):
        self.ora = ORA

    def __call__(self):
        return self.ora


# ------------------------------------------------------------ contenitore

def contenitore_di(deposito, tmp_path: Path, spazio: str = "prova"):
    return deposito.contenitore(spazio, tmp_path / spazio)


def test_contenitore_leggi_scrivi_sovrascrivi_impronta(deposito, tmp_path):
    c = contenitore_di(deposito, tmp_path)
    assert c.leggi("a.json") is None and c.impronta("a.json") is None and not c.esiste("a.json")
    c.scrivi("a.json", '{"x": 1, "b": [2]}')
    prima = c.impronta("a.json")
    assert c.leggi("a.json") == '{"x": 1, "b": [2]}' and c.esiste("a.json") and prima is not None
    c.scrivi("a.json", '{"x": 22}')
    assert c.leggi("a.json") == '{"x": 22}' and c.impronta("a.json") != prima
    accentato = '{"nome": "Lucía è già qui ✓"}'
    c.scrivi("b.json", accentato)
    assert c.leggi("b.json") == accentato


def test_contenitore_elenca_ordine_prefisso_suffisso_sottocartelle(deposito, tmp_path):
    c = contenitore_di(deposito, tmp_path)
    for nome in ("s1/tentativi/e01_0002.json", "s1/tentativi/e01_0001.json", "s1/tentativi/e02_0001.json",
                 "s2/tentativi/e01_0001.json", "z.json", "a_b%c.json"):
        c.scrivi(nome, nome)
    assert c.elenca("s1/tentativi/e01_", ".json") == ["s1/tentativi/e01_0001.json", "s1/tentativi/e01_0002.json"]
    assert c.elenca("s1/") == ["s1/tentativi/e01_0001.json", "s1/tentativi/e01_0002.json", "s1/tentativi/e02_0001.json"]
    assert c.elenca("a_b%") == ["a_b%c.json"]  # «_» e «%» non sono jolly
    assert c.elenca("manca/") == [] and c.elenca("s9") == []
    assert c.leggi_molti("s1/tentativi/e01_") == [("s1/tentativi/e01_0001.json", "s1/tentativi/e01_0001.json"),
                                                   ("s1/tentativi/e01_0002.json", "s1/tentativi/e01_0002.json")]
    assert c.cancella_con_prefisso("s1/") == 3 and c.elenca("s1/") == []
    assert c.cancella("z.json") and not c.cancella("z.json")


def test_contenitore_spazi_separati_e_nomi_non_validi(deposito, tmp_path):
    a, b = contenitore_di(deposito, tmp_path, "uno"), contenitore_di(deposito, tmp_path, "due")
    a.scrivi("x.json", "A")
    assert b.leggi("x.json") is None and b.elenca() == []
    for cattivo in ("", "/assoluto", "../fuori", "a//b", "a/./b", "a\\b"):
        with pytest.raises(ErroreDati, match="nome di documento non valido"):
            a.leggi(cattivo)
    assert controlla_nome("a/b.json") == "a/b.json"


# ------------------------------------------------------------ righe del registro

def test_righe_del_giorno(deposito, tmp_path):
    r: RigheDelGiorno = deposito.righe_registro(tmp_path / "registro", 0o600)
    r.prova_scrittura()
    assert r.giorni() == [] and r.righe(date(2026, 1, 2)) == []
    r.aggiungi(date(2026, 1, 2), '{"n": 1}')
    r.aggiungi(date(2026, 1, 1), '{"n": 0}')
    r.aggiungi(date(2026, 1, 2), '{"n": 2}')
    assert r.giorni() == [date(2026, 1, 1), date(2026, 1, 2)]
    assert r.righe(date(2026, 1, 2)) == ['{"n": 1}', '{"n": 2}']
    r.cancella_giorno(date(2026, 1, 1))
    r.cancella_giorno(date(2026, 1, 5))  # giorno senza righe: nulla da fare
    assert r.giorni() == [date(2026, 1, 2)]


# ------------------------------------------------------------ pezzi del server sopra il contenitore

def test_sessioni_sopravvivono_al_riavvio(deposito, tmp_path, dati_config):
    cfg = config_beta_inviti(dati_config, tmp_path)
    orologio = Orologio()
    prima = Sessioni(cfg, orologio, cartella=tmp_path / "stato", deposito=deposito)
    token = prima.crea(EMAIL_BETA, "id1")
    secondo = prima.crea(EMAIL_BETA, "id1")  # un dispositivo alla volta: il primo e' sostituito
    dopo = Sessioni(cfg, orologio, cartella=tmp_path / "stato_azzerata", deposito=deposito) \
        if deposito.backend != BACKEND_FILE else Sessioni(cfg, orologio, cartella=tmp_path / "stato", deposito=deposito)
    assert dopo.email_di(secondo) == EMAIL_BETA
    with pytest.raises(ErroreAccesso) as e:
        dopo.sessione_di(token)
    assert e.value.codice == "sessione_sostituita"
    testo = deposito.contenitore("sessioni", tmp_path / "stato" / "sessioni").leggi(cfg.prendi("account", "file_sessioni"))
    assert secondo not in testo and token not in testo  # solo impronte, mai i token


def test_inviti_revoca_da_un_altra_istanza_vale_subito(deposito, tmp_path, dati_config):
    cfg = config_beta_inviti(dati_config, tmp_path)
    orologio = Orologio()
    if deposito.backend != BACKEND_FILE:
        with pytest.raises(ErroreConfigurazione, match="tabella degli inviti non trovata nel database"):
            TabellaInviti(cfg, orologio, deposito=deposito)
    server = TabellaInviti(cfg, orologio, crea_se_manca=True, deposito=deposito)
    strumento = TabellaInviti(cfg, orologio, deposito=deposito)  # lo strumento di France, in un altro processo
    invito, codice = strumento.aggiungi(EMAIL_BETA, nda=NDA)
    assert server.verifica(EMAIL_BETA, codice).id == invito.id
    testo = deposito.contenitore(SPAZIO_INVITI, server.percorso.parent).leggi(server.percorso.name)
    assert codice not in testo and invito.codice_impronta in testo  # solo l'impronta scrypt
    strumento.revoca(EMAIL_BETA)
    with pytest.raises(ErroreAccesso):
        server.controlla(invito.id)


def test_inviti_illeggibili_o_spariti(deposito, tmp_path, dati_config):
    cfg = config_beta_inviti(dati_config, tmp_path)
    t = TabellaInviti(cfg, Orologio(), crea_se_manca=True, deposito=deposito)
    c = deposito.contenitore(SPAZIO_INVITI, t.percorso.parent)
    c.scrivi(t.percorso.name, "{non json")
    with pytest.raises(ErroreDati, match="illeggibile"):
        t.elenco()
    c.cancella(t.percorso.name)
    with pytest.raises(ErroreDati, match="spari"):
        t.elenco()


def test_registro_scrive_pulisce_e_non_scrive_email(deposito, tmp_path, dati_config):
    cfg = config_beta_inviti(dati_config, tmp_path)
    orologio = Orologio()
    reg = Registro(cfg, orologio, tmp_path / "stato", deposito=deposito)
    reg.evento("uscita", utente="ab12cd34")
    with pytest.raises(ErroreDati, match="email"):
        reg.evento("accesso_ok", utente="x@esempio.it")
    vecchio = ORA.date() - timedelta(days=200)
    reg.righe.aggiungi(vecchio, '{"evento": "accesso_ok"}')
    assert reg.righe.giorni() == [vecchio, ORA.date()]
    assert reg.pulisci() == 1 and reg.righe.giorni() == [ORA.date()]
    riga = json.loads(reg.righe.righe(ORA.date())[0])
    assert riga["evento"] == "uscita" and riga["utente"] == "ab12cd34"


def test_tentativi_degli_esercizi_sopravvivono_al_laboratorio_azzerato(deposito, tmp_path):
    def motore(cartella: Path) -> MotoreEsercizi:
        cfg_lab = carica_laboratorio(sostituzioni={"cartella_stato": str(cartella)}, ambiente={})
        return MotoreEsercizi(cfg_lab, Orologio(), tentativi=deposito.contenitore("tentativi_esercizi", cartella / "studenti"))

    m = motore(tmp_path / "lab1")
    risolvi_e01(m, EMAIL_BETA)
    v = m.verifica(EMAIL_BETA, 1)
    m.chiudi()
    # su Render il disco del laboratorio si azzera: il CRM si ricrea dal seme, i tentativi restano nell'archivio
    cartella2 = tmp_path / "lab1" if deposito.backend == BACKEND_FILE else tmp_path / "lab_azzerato"
    m2 = motore(cartella2)
    try:
        assert m2.tentativi(EMAIL_BETA, 1) == [{"tentativo": 1, "data": v["data"], "voto": 100, "superato": True}]
        assert m2.verbale(EMAIL_BETA, 1, 1)["impronta_esito"] == v["impronta_esito"]
        assert m2.ricorreggi(EMAIL_BETA, 1, 1)["identico"]
        assert next(e for e in m2.elenco(EMAIL_BETA, "it") if e["numero"] == 1)["superato"]
        assert m2.scheda(EMAIL_BETA, 1, "it")["ultimo_verbale"]["voto"] == 100
    finally:
        m2.chiudi()


# ------------------------------------------------------------ caso d'uso del tester: identico sui due archivi

def caso_del_tester(deposito, tmp_path: Path, dati_config: dict) -> dict:
    """Server beta vero sull'archivio dato: invito, accesso, studio fino alla quota, esercizio, uscita/rientro su un
    server NUOVO con le cartelle di disco azzerate (con l'archivio su file restano le stesse: sono loro l'archivio).
    Restituisce un riassunto confrontabile (niente token, niente istanti)."""
    from corso.app import crea_app
    cfg = config_beta_inviti(dati_config, tmp_path / "inviti_file")
    orologio = Orologio()
    tabella = TabellaInviti(cfg, orologio, crea_se_manca=True, deposito=deposito)
    codice = tabella.aggiungi(EMAIL_BETA, nda=NDA)[1]
    tabella.aggiungi(ALTRA_BETA, nda=NDA)

    def server(disco: Path):
        app = crea_app(cfg, orologio=orologio, cartella_stato=disco / "stato", cartella_esercizi=disco / "esercizi",
                       deposito=deposito)
        return app, ClientBeta(app)

    app, c = server(tmp_path / "disco1")
    assert c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).status_code == 200
    pillole = pillole_del_percorso(c)
    quota = cfg.prendi("protezioni", "consegna", "pillole_nuove", tipo=int)
    esiti = [c.get(f"/api/pillole/{p}?lingua=it").status_code for p in pillole[:quota + 1]]
    inizio = c.post(f"/api/spicchi/{pillole[0]}/inizia").json()
    domanda = c.get(f"/api/spicchi/{pillole[0]}/domanda?lingua=it").json()
    risposta = c.post("/api/risposta?lingua=it", json={"posizione": 1}).json()
    stato_prima = c.get("/api/stato?lingua=it").json()
    esercizio = c.get("/api/esercizi/1?lingua=it")
    verifica = c.post("/api/esercizi/1/verifica").json() if esercizio.status_code == 200 else None
    app.state.esercizi.chiudi()

    disco2 = tmp_path / ("disco1" if deposito.backend == BACKEND_FILE else "disco2_azzerato")
    app2, _ = server(disco2)
    c2 = ClientBeta(app2)
    c2.cookies = c.cookies  # stesso browser: la sessione deve valere ancora dopo il riavvio
    stato_dopo = c2.get("/api/stato?lingua=it")
    rilettura = c2.get(f"/api/pillole/{pillole[0]}?lingua=it").status_code
    oltre = c2.get(f"/api/pillole/{pillole[quota]}?lingua=it").status_code
    tentativi = c2.get("/api/esercizi/1/tentativi").json() if verifica else None
    righe = [json.loads(r) for g in app2.state.registro.righe.giorni() for r in app2.state.registro.righe.righe(g)]
    app2.state.esercizi.chiudi()

    def senza_istanti(stato: dict) -> dict:
        return {k: v for k, v in stato.items() if k not in ("filigrana",)}

    return {
        "esiti_pillole": esiti, "inizio": inizio, # il testo della domanda porta la filigrana invisibile dell'invito (id casuale, diverso fra i due giri): si
        # confrontano pillola, livello e opzioni, che la filigrana non tocca
        "domanda": {k: domanda[k] for k in ("pillola", "livello", "opzioni")},
        "risposta_corretta": risposta.get("corretta"), "stato_prima": senza_istanti(stato_prima),
        "stato_dopo_codice": stato_dopo.status_code, "stato_dopo": senza_istanti(stato_dopo.json()),
        "rilettura": rilettura, "oltre_quota": oltre,
        "verifica": {k: verifica[k] for k in ("voto", "superato", "impronta_ingresso")} if verifica else None,
        "tentativi": [{k: t[k] for k in ("tentativo", "voto", "superato")} for t in tentativi["tentativi"]] if tentativi else None,
        "eventi": sorted({r["evento"] for r in righe}), "righe_registro": len(righe),
        "email_nel_registro": any("@" in json.dumps(r) for r in righe),
    }


@pytest.fixture(scope="module")
def esiti_dei_due_archivi():
    return {}


def test_caso_del_tester(deposito, tmp_path, dati_config, esiti_dei_due_archivi):
    esito = caso_del_tester(deposito, tmp_path, dati_config)
    quota = len(esito["esiti_pillole"]) - 1
    assert esito["esiti_pillole"] == [200] * quota + [429]  # quota rispettata
    assert esito["stato_dopo_codice"] == 200 and esito["stato_dopo"] == esito["stato_prima"]  # progressi e sessione restano
    assert esito["rilettura"] == 200 and esito["oltre_quota"] == 429  # la quota sopravvive al riavvio
    assert esito["verifica"] is not None and esito["tentativi"] == [{"tentativo": 1, "voto": esito["verifica"]["voto"],
                                                                     "superato": esito["verifica"]["superato"]}]
    assert esito["risposta_corretta"] is not None and esito["stato_prima"]
    assert not esito["email_nel_registro"] and {"accesso_ok", "pillola_consegnata", "quota_superata"} <= set(esito["eventi"])
    esiti_dei_due_archivi[deposito.backend] = esito


def test_i_due_archivi_danno_lo_stesso_esito(esiti_dei_due_archivi):
    if set(esiti_dei_due_archivi) != {"file", "postgres"}:
        pytest.skip(f"servono i due archivi, girati: {sorted(esiti_dei_due_archivi)}")
    assert esiti_dei_due_archivi["file"] == esiti_dei_due_archivi["postgres"]


def test_contenitore_file_non_tocca_i_file_temporanei(tmp_path):
    c = ContenitoreFile(tmp_path, permessi=0o600)
    c.scrivi("x.json", "1")
    (tmp_path / "y.tmp").write_text("mezzo", encoding="utf-8")
    assert c.elenca() == ["x.json"] and DepositoFile().dati_su_disco()


def test_stato_dello_studente_mancante_o_illeggibile(deposito, tmp_path):
    from corso.stato import Archivio, nome_documento
    from corso.deposito import SPAZIO_STATO_LIVELLO1
    a = Archivio(tmp_path / "stato", deposito.contenitore(SPAZIO_STATO_LIVELLO1, tmp_path / "stato"))
    assert not a.esiste(EMAIL_BETA)
    with pytest.raises(ErroreDati, match="nessuno stato salvato"):
        a.carica(EMAIL_BETA)
    a.contenitore.scrivi(nome_documento(EMAIL_BETA), "{rotto")
    with pytest.raises(ErroreDati, match="illeggibile"):
        a.carica(EMAIL_BETA)
    assert EMAIL_BETA not in nome_documento(EMAIL_BETA)
