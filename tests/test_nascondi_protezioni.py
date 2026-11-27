"""NASCONDI-PROTEZIONI (decisione di France del 27/11/2026): nulla di cio' che arriva al browser del beta tester
deve parlare delle protezioni della beta (invito e codice a parte).

Prova permanente: il server in profilo beta, un tester che entra e percorre il flusso (strumenti/misura_indizi.py,
qui con il client di prova), TUTTO cio' che il browser riceve passato al setaccio delle parole vietate di config
protezioni.indizi. Rossa se ne compare una: lo dimostra test_la_prova_diventa_rossa_senza_bonifica.
Poi: i file senza commenti (corso/senza_commenti.py), il codice neutro della sessione sostituita
(corso/risposte_pubbliche.py) e i controlli d'avvio.
"""
from __future__ import annotations

import json
import shutil
import socket
import subprocess
from pathlib import Path

import pytest

from corso.app import crea_app
from corso.config import RADICE_PROGETTO
from corso.errori import CODICI_ACCESSO_SPIEGATI, ErroreAccesso, ErroreConfigurazione, ErroreDati
from corso.protezioni import verifica_avvio
from corso.risposte_pubbliche import SOSTITUITA, RispostePubbliche, risposta_sostituita
from corso.senza_commenti import FileServiti, togli_commenti_css, togli_commenti_html, togli_commenti_js
from strumenti import misura_indizi
from strumenti.misura_indizi import Flusso, Regole, Risposta, censimento, indizi
from tests.conftest import SEGRETO_FILIGRANA_DI_PROVA, VARIABILE_SEGRETO_FILIGRANA
from tests.protezioni_aiuti import (
    EMAIL_BETA, ClientBeta, apri_officina, app_beta, config_beta, config_beta_inviti, entra, invita,
)

CODICI_ATTESI = {"avvio_interrotto", "avvio_non_riconosciuto", "ritmo_schede", "servizio_occupato", "accesso_negato"}


def righe(app) -> list[dict]:
    reg = app.state.registro
    return [json.loads(r) for g in reg.righe.giorni() for r in reg.righe.righe(g)]


@pytest.fixture()
def beta(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    yield app, cfg, codice
    app.state.esercizi.chiudi()


def percorri(app, cfg, codice) -> list[Risposta]:
    flusso = Flusso(cfg, lambda coppia, pronto: ClientBeta(app, chiave=coppia, dispositivo=pronto),
                    lambda: apri_officina(app), sorted(app.state.guidati_officina.esercizi))
    raffica = cfg.prendi("protezioni", "limiti", "richieste_per_utente", "massimo", tipo=int) + 5
    return flusso.percorri(EMAIL_BETA, codice, raffica)


# ------------------------------------------------------------ la prova permanente

def test_flusso_del_tester_senza_indizi(beta):
    app, cfg, codice = beta
    risposte = percorri(app, cfg, codice)
    trovati = indizi(risposte, Regole(cfg))
    assert trovati == [], "\n".join(f"{i.url} [{i.dove}] {i.parola}: {i.estratto}" for i in trovati[:20])
    # il flusso ha toccato davvero tutto: pagina, file statici, API, rifiuti di ogni tipo
    stati = {r.stato for r in risposte}
    assert {200, 401, 404, 409, 429} <= stati
    codici = {c.get("errore") for c in censimento(risposte)}
    assert CODICI_ATTESI <= codici, codici
    serviti = {r.url for r in risposte if r.stato == 200}
    for url in ("/", "/shell/app.js", "/shell/app.css", "/protetto/kit/kit_animazioni.js", "/protetto/esercizi/esercizi.js",
                "/protetto/esercizi/esercizi.css", "/api/interfaccia?lingua=en", "/api/officina/cornice?lingua=it"):
        assert url in serviti, url
    assert any(u.startswith("/protetto/animazioni/") for u in serviti)
    assert len(risposte) > 100
    # il registro, per France, tiene gli eventi veri
    eventi = {x["evento"] for x in righe(app)}
    assert {SOSTITUITA, "dispositivo_rifiutato"} <= eventi, eventi


def test_la_prova_diventa_rossa_senza_bonifica(beta, monkeypatch):
    """Rosso/verde: con i file serviti come sono su disco (commentati) la stessa prova trova gli indizi; e cosi' con
    il testo e il codice di prima della sessione sostituita e il campo di prima di GET …/stato."""
    app, cfg, codice = beta
    monkeypatch.setattr(FileServiti, "contenuto", lambda self, percorso: None)
    trovati = indizi(percorri(app, cfg, codice), Regole(cfg))
    dove = {i.url for i in trovati}
    assert {"/shell/app.js", "/shell/app.css", "/protetto/kit/kit_animazioni.js"} <= dove, dove
    assert {"filigran", "protezion"} <= {i.parola for i in trovati}
    vecchie = [Risposta("GET", "/api/interfaccia?lingua=it", 200, {}, "application/json",
                        json.dumps({"testi": {"sessione_sostituita": "Hai aperto il corso su un altro dispositivo"}})),
               Risposta("GET", "/api/stato?lingua=it", 200, {}, "application/json", json.dumps({"filigrana": {"testo": "x"}})),
               # un rifiuto su una rotta didattica si controlla con l'elenco completo (non e' contenuto)
               Risposta("GET", "/api/pillole/P1.9?lingua=it", 429, {}, "application/json", json.dumps({"errore": "quota_pillole"})),
               Risposta("POST", "/api/accesso", 401, {"x-nota": "registro degli accessi"}, "text/plain", "", {"avvio": {"sigillo": "x"}})]
    parole = {(i.url, i.dove, i.parola) for i in indizi(vecchie, Regole(cfg))}
    assert {("/api/interfaccia?lingua=it", "chiave", "sessione[ _-]?sostituit"), ("/api/interfaccia?lingua=it", "testo", "dispositiv"),
            ("/api/stato?lingua=it", "chiave", "filigran"), ("/api/pillole/P1.9?lingua=it", "testo", "\\bquot[ae]"),
            ("/api/accesso", "inviato", "sigill"), ("/api/accesso", "intestazione", "registr[oi][ _-]*(degli |dei )?accessi")} <= parole, parole


def test_regole_eccezioni_e_zone(cfg):
    regole = Regole(cfg)
    assert regole.cerca("Object.keys(x); e.key === 'Enter'; navigator.mediaDevices", False) == []
    assert [p for p, _ in regole.cerca("la chiave del tuo invito; a key", False)] == ["chiav[ei]", "\\bkeys?\\b"]
    assert regole.didattica("/api/pillole/P1.1?lingua=it") and not regole.didattica("/api/interfaccia?lingua=it")
    # nei contenuti didattici restano solo le parole che indicano soltanto le protezioni di questo servizio
    assert regole.cerca("la chiave delle API e i log", True) == []
    assert [p for p, _ in regole.cerca("una filigrana", True)] == ["filigran"]
    # risposta JSON illeggibile: si cerca nel testo
    assert indizi([Risposta("GET", "/api/x", 500, {}, "application/json", "{rotto filigrana")], regole)[0].dove == "testo"


@pytest.mark.parametrize("modifica, attesa", [
    ({"protezioni.indizi.ovunque": ["("]}, "espressione non valida"),
    ({"protezioni.indizi.nei_contenuti": []}, "non possono essere vuoti"),
    ({"protezioni.indizi.eccezioni": [{"parola": "device", "contesto": "x"}]}, "eccezioni\\[0\\]"),
    ({"protezioni.indizi.eccezioni": [{"parola": "inventata", "contesto": "x", "_why": "y"}]}, "eccezioni\\[0\\]"),
])
def test_regole_config_sbagliata(dati_config, modifica, attesa):
    with pytest.raises(ErroreConfigurazione, match=attesa):
        Regole(config_beta(dati_config, **modifica))


def porta_libera() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_strumento_con_server_vero(tmp_path, capsys):
    """strumenti/misura_indizi.py: server vero in profilo beta, HTTP vero, censimento scritto, nessun indizio."""
    uscita = tmp_path / "indizi.json"
    assert misura_indizi.main(["--porta", str(porta_libera()), "--uscita", str(uscita)]) == 0
    dati = json.loads(uscita.read_text(encoding="utf-8"))
    assert dati["indizi"] == [] and dati["risposte"] == len(dati["censimento"]) > 100
    assert {200, 401, 404, 409, 429} <= set(dati["stati"])
    assert CODICI_ATTESI <= {c.get("errore") for c in dati["censimento"]}
    assert capsys.readouterr().out.rstrip().endswith("INDIZI: 0")


def test_strumento_rosso_con_un_indizio(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(misura_indizi, "indizi", lambda risposte, regole: [misura_indizi.Indizio("/x", "testo", "filigran", "una filigrana")])
    assert misura_indizi.main(["--porta", str(porta_libera()), "--uscita", str(tmp_path / "i.json"), "--raffica", "3"]) == 1
    assert capsys.readouterr().out.rstrip().endswith("INDIZI: 1")


# ------------------------------------------------------------ file senza commenti

CASI_JS = [
    ("const a = 1; // commento\nconst b = 2;", "const a = 1;\nconst b = 2;"),
    ("// riga intera\n  // altra\nx();", "x();"),
    ("/* blocco */\nx();", "x();"),
    ("a /* in mezzo */ + b;", "a  + b;"),
    ("a/* attaccato */+b;", "a +b;"),
    ("a = 1 /* due\nrighe */ b = 2;", "a = 1 \n b = 2;"),
    ('const u = "http://x.it/*no*/"; // si', 'const u = "http://x.it/*no*/";'),
    ("const s = 'a // b';", "const s = 'a // b';"),
    ('const e = "\\" // ancora stringa";', 'const e = "\\" // ancora stringa";'),
    ("const r = /\\/\\/[/*]x/g.test(s); // via", "const r = /\\/\\/[/*]x/g.test(s);"),
    ("x = a / b / c; // divisioni", "x = a / b / c;"),
    ("return /ab+c/i.test(t);", "return /ab+c/i.test(t);"),
    ("const t = `a ${b /* dentro */ + `// ${c}`} // d`; // fuori", "const t = `a ${b  + `// ${c}`} // d`;"),
    ("const o = { a: `${ {x: 1}.x }` }; /* f */", "const o = { a: `${ {x: 1}.x }` };"),
    ("x = (a) / 2 /* y */;", "x = (a) / 2 ;"),
    ("x = .5 / 2; y = z[0] / 3; w = f() / 4;", "x = .5 / 2; y = z[0] / 3; w = f() / 4;"),
    ("const t = `a\\`b // c`;", "const t = `a\\`b // c`;"),
]


@pytest.mark.parametrize("sorgente, atteso", CASI_JS)
def test_togli_commenti_js(sorgente, atteso):
    assert togli_commenti_js(sorgente) == atteso
    assert togli_commenti_js(atteso) == atteso  # senza commenti: identico


@pytest.mark.parametrize("sorgente, cosa", [
    ("/* mai chiuso", "commento"), ("const s = 'aperta;\n", "stringa"), ("const s = 'aperta", "stringa"),
    ("const t = `aperto", "template"), ("x = /aperta\n", "espressione regolare"), ("x = /aperta", "espressione regolare"),
])
def test_js_non_chiuso_e_un_errore(sorgente, cosa):
    with pytest.raises(ErroreDati, match=cosa):
        togli_commenti_js(sorgente, "prova.js")


def test_togli_commenti_css_e_html():
    assert togli_commenti_css("/* testa */\na { b: 'c /* d */'; } /* e */ f {}") == "a { b: 'c /* d */'; }  f {}"
    assert togli_commenti_css("a{}/* e */b{}") == "a{} b{}"
    assert togli_commenti_css('.x { content: "\\"/*"; }') == '.x { content: "\\"/*"; }'
    with pytest.raises(ErroreDati, match="non chiuso"):
        togli_commenti_css("a { /* aperto")
    with pytest.raises(ErroreDati, match="stringa non chiusa"):
        togli_commenti_css("a { content: 'x }")
    html = ("<!doctype html>\n<!-- spiega\n tutto -->\n<p>a<!-- x -->b</p>\n  <!-- riga -->\n"
            "<script>// commento\nconst u = '<!-- no -->';</script><style>/* c */ p {}</style>")
    assert togli_commenti_html(html) == "<!doctype html>\n<p>ab</p>\n<script>const u = '<!-- no -->';</script><style> p {}</style>"
    with pytest.raises(ErroreDati, match="non chiuso"):
        togli_commenti_html("<p><!-- aperto</p>")


def test_tutti_i_file_della_webapp_restano_validi_senza_commenti(tmp_path):
    """Ogni file JS servito, senza commenti, passa il controllo di sintassi di Node; nessun commento resta; i file
    senza commenti non cambiano (la funzione non tocca altro)."""
    node = shutil.which("node")
    if node is None:
        pytest.skip("Node non installato: il controllo di sintassi dei file senza commenti gira dove c'e' Node")
    cartelle = [RADICE_PROGETTO / "webapp", RADICE_PROGETTO / "webapp" / "animazioni", RADICE_PROGETTO / "esercizi" / "webapp"]
    file_js = sorted(f for c in cartelle for f in c.glob("*.js"))
    assert len(file_js) > 100
    for f in file_js:
        senza = togli_commenti_js(f.read_text(encoding="utf-8"), str(f))
        assert togli_commenti_js(senza) == senza, f
        copia = tmp_path / (f.stem + ".mjs")
        copia.write_text(senza, encoding="utf-8")
        esito = subprocess.run([node, "--check", str(copia)], capture_output=True, text=True)
        assert esito.returncode == 0, (f, esito.stderr[:500])
    for f in [RADICE_PROGETTO / "webapp" / "app.css", RADICE_PROGETTO / "esercizi" / "webapp" / "esercizi.css"]:
        senza = togli_commenti_css(f.read_text(encoding="utf-8"), str(f))
        assert "/*" not in senza and senza.count("{") == senza.count("}"), f
    pagina = togli_commenti_html((RADICE_PROGETTO / "webapp" / "index.html").read_text(encoding="utf-8"))
    assert "<!--" not in pagina and '<script type="module" src="/shell/app.js"></script>' in pagina


def test_beta_serve_senza_commenti_alpha_come_su_disco(beta, client_dentro, cfg):
    app, _, codice = beta
    tester = entra(app, EMAIL_BETA, codice)
    webapp = cfg.percorso_file("cartella_webapp")
    disco = (webapp / "app.js").read_text(encoding="utf-8")
    servito = tester.get("/shell/app.js")
    assert servito.status_code == 200 and servito.headers["content-type"].startswith("text/javascript")
    assert servito.text == togli_commenti_js(disco) and len(servito.text) < len(disco)
    assert tester.get("/").text == togli_commenti_html((webapp / "index.html").read_text(encoding="utf-8"))
    assert tester.get("/shell/app.css").text == togli_commenti_css((webapp / "app.css").read_text(encoding="utf-8"))
    assert servito.headers["cache-control"].startswith("no-store")  # stesse intestazioni di protezione
    # alpha (France sul PC): i file escono commentati, come su disco
    assert client_dentro.get("/shell/app.js").text == disco
    assert client_dentro.get("/protetto/kit/kit_animazioni.js").text == (webapp / "kit_animazioni.js").read_text(encoding="utf-8")


def test_file_serviti_errori(cfg, dati_config, tmp_path):
    attivo = FileServiti(config_beta(dati_config))
    with pytest.raises(ErroreDati, match="non preparato"):
        attivo.contenuto(tmp_path / "x.js")
    (tmp_path / "x.txt").write_text("a", encoding="utf-8")
    with pytest.raises(ErroreDati, match="non previsto"):
        attivo.prepara({tmp_path / "x.txt": "text/plain"})
    spento = FileServiti(cfg)
    spento.prepara({tmp_path / "x.txt": "text/plain"})  # spento: non legge nulla
    assert spento.contenuto(tmp_path / "x.txt") is None and spento.testo_js("// a\nb", "x") == "// a\nb"
    assert attivo.testo_js("// a\nb", "x") == "b"


def test_server_vecchio_in_beta_senza_commenti(beta, monkeypatch):
    app, _, _ = beta
    monkeypatch.setattr(app.state.versione, "server_vecchio", lambda: True)
    r = ClientBeta(app).get("/shell/app.js")
    assert r.headers["x-corso-server-vecchio"] == "1" and "//" not in r.text and "server-vecchio" in r.text


def test_il_profilo_beta_pretende_i_file_senza_commenti(dati_config):
    ambiente = {VARIABILE_SEGRETO_FILIGRANA: SEGRETO_FILIGRANA_DI_PROVA}
    verifica_avvio(config_beta(dati_config), ambiente)
    with pytest.raises(ErroreConfigurazione, match="file_senza_commenti.attivo"):
        verifica_avvio(config_beta(dati_config, **{"protezioni.file_senza_commenti.attivo": False}), ambiente)


# ------------------------------------------------------------ sessione sostituita: codice neutro

def test_sessione_sostituita_codice_neutro_e_evento_vero(beta):
    app, cfg, codice = beta
    prima = entra(app, EMAIL_BETA, codice)
    entra(app, EMAIL_BETA, codice, chiave=prima.coppia)  # stesso browser, un'altra scheda
    r = prima.get("/api/stato?lingua=it")
    pubblica = cfg.prendi("protezioni", "sessione_unica", "risposta_pubblica", tipo=dict)
    assert r.status_code == 401 and r.json() == {"errore": pubblica["codice"], "messaggio": pubblica["messaggio"]}
    assert SOSTITUITA not in r.text
    testi = ClientBeta(app).get("/api/interfaccia?lingua=it").json()["testi"]
    assert pubblica["codice"] in testi and SOSTITUITA not in testi and "SYS-" in testi[pubblica["codice"]]
    assert any(x["evento"] == SOSTITUITA for x in righe(app))  # France vede il fatto vero


@pytest.mark.parametrize("modifica, attesa", [
    ({"protezioni.sessione_unica.risposta_pubblica.codice": " "}, "codice vuoto"),
    ({"protezioni.sessione_unica.risposta_pubblica.messaggio": ""}, "messaggio vuoto"),
    ({"protezioni.sessione_unica.risposta_pubblica.codice": SOSTITUITA}, "codice interno"),
    ({"protezioni.sessione_unica.risposta_pubblica.codice": "dispositivo_rifiutato"}, "codice interno"),
    ({"protezioni.sessione_unica.risposta_pubblica.codice": "inventato"}, "deve essere fra"),
])
def test_risposta_sostituita_config_sbagliata(dati_config, modifica, attesa):
    with pytest.raises(ErroreConfigurazione, match=attesa):
        risposta_sostituita(config_beta(dati_config, **modifica))


def test_config_sbagliata_ferma_l_avvio(dati_config, tmp_path, orologio):
    cfg = config_beta_inviti(dati_config, tmp_path, **{"protezioni.sessione_unica.risposta_pubblica.codice": "inventato"})
    invita(cfg, orologio)
    with pytest.raises(ErroreConfigurazione, match="sessione_unica"):
        crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "stato", cartella_esercizi=tmp_path / "esercizi")


def test_gli_altri_401_restano(beta):
    app, cfg, _ = beta
    risposte = RispostePubbliche(cfg, app.state.dispositivi)
    assert risposte.per_il_client(ErroreAccesso("x", codice="invito_scaduto")) == ("invito_scaduto", "x")
    assert risposte.per_il_client(ErroreAccesso("y", codice="dispositivo_rifiutato"))[0] == "avvio_non_riconosciuto"
    assert "avvio_interrotto" in CODICI_ACCESSO_SPIEGATI and SOSTITUITA not in CODICI_ACCESSO_SPIEGATI


def test_shell_sa_spiegare_il_codice_neutro_e_non_quello_interno(cfg):
    js = (cfg.percorso_file("cartella_webapp") / "app.js").read_text(encoding="utf-8")
    riga = next(r for r in js.splitlines() if r.startswith("const MOTIVI_ACCESSO"))
    motivi = json.loads(riga.split("=", 1)[1].rstrip(";"))
    assert cfg.prendi("protezioni", "sessione_unica", "risposta_pubblica", "codice") in motivi and SOSTITUITA not in motivi
    assert set(motivi) == set(CODICI_ACCESSO_SPIEGATI)



# ------------------------------------------------------------ copia del progetto senza commenti (prove JS e Chrome)

def test_copia_senza_commenti(tmp_path, capsys, monkeypatch):
    from strumenti import copia_senza_commenti as C
    radice = tmp_path / "progetto"
    (radice / "webapp" / "animazioni").mkdir(parents=True)
    (radice / "esercizi" / "webapp").mkdir(parents=True)
    (radice / ".git").mkdir()
    (radice / "webapp" / "app.js").write_text("// filigrana\nconst a = '//';\n", encoding="utf-8")
    (radice / "webapp" / "app.css").write_text("/* x */\na {}\n", encoding="utf-8")
    (radice / "webapp" / "index.html").write_text("<!-- y -->\n<p></p>\n", encoding="utf-8")
    (radice / "webapp" / "animazioni" / "a.js").write_text("x(); /* z */\n", encoding="utf-8")
    (radice / "esercizi" / "webapp" / "esercizi.js").write_text("y();\n", encoding="utf-8")
    (radice / "README.md").write_text("// resta\n", encoding="utf-8")
    dest = tmp_path / "copia"
    assert C.copia(dest, radice) == (5, len("// filigrana\n") + len("/* x */\n") + len("<!-- y -->\n") + len(" /* z */"))
    assert (dest / "webapp" / "app.js").read_text(encoding="utf-8") == "const a = '//';\n"
    assert (dest / "README.md").read_text(encoding="utf-8") == "// resta\n" and not (dest / ".git").exists()
    assert C.main([str(dest)]) == 1 and "esiste gia'" in capsys.readouterr().out
    assert C.main([]) == 1
    monkeypatch.setattr(C, "RADICE", radice)
    assert C.main([str(tmp_path / "vera")]) == 0 and "file ripuliti" in capsys.readouterr().out
