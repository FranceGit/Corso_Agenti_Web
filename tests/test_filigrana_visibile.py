"""PROTEZIONI P4: filigrana visibile (PROGETTO_PROTEZIONI §2.2.1). Testo costruito dal server in GET …/stato (id
dell'invito, email mascherata, data nella lingua), assente con l'interruttore spento (alpha identica), config
controllata all'avvio (colore, opacita', campi, formati), il profilo beta la pretende, e contrasto: ogni coppia di
colori di testo del tema gia' >= 4,5:1 resta >= 4,5:1 con la filigrana nel caso peggiore."""
from __future__ import annotations

import copy
import json
import re
import sys
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from corso.app import crea_app
from corso.config import RADICE_PROGETTO, Config
from corso.errori import ErroreConfigurazione
from corso.filigrana_visibile import CAMPI_PREVISTI, FiligranaVisibile
from corso.inviti import TabellaInviti
from corso.protezioni import NON_ANCORA_REALIZZATE, verifica_avvio
from tests.conftest import EMAIL, codice_valido, config_da
from tests.protezioni_aiuti import EMAIL_BETA, apri_officina, app_beta, config_beta, entra, metti

SEZIONE = "protezioni.filigrana_visibile"
SOGLIA_WCAG_AA = 4.5  # WCAG 2.x AA, testo normale (PROGETTO_PROTEZIONI §2.2.1 punto 5)
# Colori di testo e di fondo del tema (webapp/app.css :root) che la shell usa per scrivere e per le superfici
TESTI_TEMA = ["--inchiostro", "--tenue", "--tenue-2", "--primario", "--su-primario", "--ok", "--male", "--avviso",
              "--ora-il-perche", "--icona-coppa"]
FONDI_TEMA = ["--superficie", "--superficie-2", "--sfondo", "--sfondo-2", "--primario-chiaro", "--ok-chiaro",
              "--male-chiaro", "--avviso-chiaro", "--primario"]


def cfg_con(dati_config: dict, **modifiche) -> Config:
    dati = copy.deepcopy(dati_config)
    for percorso, valore in modifiche.items():
        metti(dati, percorso, valore)
    return config_da(dati)


def ora_fissa(giorno: int = 24):
    return lambda: datetime(2026, 11, giorno, 23, 30, tzinfo=timezone.utc)


def id_invito(cfg, orologio, email: str = EMAIL_BETA) -> str:
    return next(i.id for i in TabellaInviti(cfg, orologio).elenco() if i.email == email)


# ------------------------------------------------------------------ server: /stato

def test_alpha_di_oggi_nessun_campo_filigrana(dati_config, tmp_path, orologio):
    cfg = config_da(dati_config)
    assert cfg.prendi("protezioni", "profilo") == "alpha"
    assert cfg.prendi("protezioni", "filigrana_visibile", "attiva") is False
    app = crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "s", cartella_esercizi=tmp_path / "e")
    c = TestClient(app)
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": codice_valido()}).status_code == 200
    for base in ("/api", "/api/officina"):
        r = c.get(f"{base}/stato?lingua=it")
        assert r.status_code == 200, r.text
        assert "filigrana" not in r.json()
        assert "filigrana" not in r.text
    app.state.esercizi.chiudi()


def test_beta_testo_dal_server_con_invito_email_mascherata_e_data(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    io = id_invito(cfg, orologio)
    c = entra(app, EMAIL_BETA, codice)
    apri_officina(app)
    attesi = {"it": f"{io} · t…r@esempio.it · 16/11/2026", "en": f"{io} · t…r@esempio.it · 2026-11-16"}
    for base in ("/api", "/api/officina"):
        for lingua, testo in attesi.items():
            r = c.get(f"{base}/stato?lingua={lingua}")
            assert r.status_code == 200, r.text
            f = r.json()["filigrana"]
            assert f["testo"] == testo
            assert EMAIL_BETA not in f["testo"]  # mai l'email intera con i campi di oggi
            blocco = cfg.prendi("protezioni", "filigrana_visibile")
            for chiave in ("colore", "opacita", "opacita_stampa", "angolo_gradi", "passo_px", "dimensione_carattere_px"):
                assert f[chiave] == blocco[chiave]
    app.state.esercizi.chiudi()


def test_beta_due_inviti_testi_diversi_e_data_che_cambia(dati_config, tmp_path, orologio):
    from tests.protezioni_aiuti import ALTRA_BETA, invita
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    altro = invita(cfg, orologio, ALTRA_BETA)
    primo = entra(app, EMAIL_BETA, codice)
    a = primo.get("/api/stato?lingua=it").json()["filigrana"]["testo"]
    b = entra(app, ALTRA_BETA, altro).get("/api/stato?lingua=it").json()["filigrana"]["testo"]
    assert a != b and id_invito(cfg, orologio, ALTRA_BETA) in b and "c…a@esempio.it" in b
    orologio.avanza(24)
    c = entra(app, EMAIL_BETA, codice, chiave=primo.coppia)  # DISPOSITIVO-SEGNALAZIONI: stesso browser legato
    assert c.get("/api/stato?lingua=it").json()["filigrana"]["testo"].endswith("17/11/2026")
    app.state.esercizi.chiudi()


def test_profilo_beta_vero_accende_la_filigrana_e_la_pretende(dati_config):
    cfg = config_beta(dati_config)
    assert cfg.prendi("protezioni", "filigrana_visibile", "attiva") is True
    assert verifica_avvio(cfg) == "beta"
    with pytest.raises(ErroreConfigurazione, match="protezioni.filigrana_visibile.attiva"):
        verifica_avvio(config_beta(dati_config, **{f"{SEZIONE}.attiva": False}))
    assert ("protezioni", "filigrana_visibile", "attiva") not in NON_ANCORA_REALIZZATE


def test_beta_senza_piu_avviso_di_protezione_mancante(dati_config, caplog):
    with caplog.at_level("WARNING", logger="corso.protezioni"):
        verifica_avvio(config_beta(dati_config))
    assert not any("filigrana_visibile" in r.getMessage() for r in caplog.records)


# ------------------------------------------------------------------ modulo: testo e controlli d'avvio

def test_email_mascherata_mai_intera(dati_config):
    """Decisione di France del 25/11/2026: primo e ultimo carattere del nome sempre visibili, mai il nome intero."""
    f = FiligranaVisibile(config_da(dati_config), ora_fissa())
    assert f.email_mascherata("teresa@esempio.it") == "t…a@esempio.it"  # l'esempio di France
    assert f.email_mascherata("tester@esempio.it") == "t…r@esempio.it"
    assert f.email_mascherata("abc@esempio.it") == "a…c@esempio.it"  # 3 caratteri: uno solo nascosto
    assert f.email_mascherata("ab@esempio.it") == "a…@esempio.it"  # 2 caratteri: l'ultimo cade, mai intero
    assert f.email_mascherata("x@esempio.it") == "…@esempio.it"  # 1 carattere: solo il dominio
    assert f.email_mascherata("nome@sotto@esempio.it") == "n…o@esempio.it"  # il dominio e' dopo l'ultima @


def test_email_mascherata_parametri_in_config(dati_config):
    g = FiligranaVisibile(cfg_con(dati_config, **{f"{SEZIONE}.caratteri_email_iniziali": 2,
                                                  f"{SEZIONE}.caratteri_email_finali": 0}), ora_fissa())
    assert g.email_mascherata("tester@esempio.it") == "te…@esempio.it"  # la regola di prima del 25/11
    assert g.email_mascherata("ab@esempio.it") == "a…@esempio.it"
    h = FiligranaVisibile(cfg_con(dati_config, **{f"{SEZIONE}.caratteri_email_iniziali": 2,
                                                  f"{SEZIONE}.caratteri_email_finali": 2,
                                                  f"{SEZIONE}.caratteri_email_nascosti_minimi": 3}), ora_fissa())
    assert h.email_mascherata("teresa@esempio.it") == "te…a@esempio.it"  # 6 - 3 = 3 mostrabili: 2 iniziali, 1 finale
    assert h.email_mascherata("francesca@esempio.it") == "fr…ca@esempio.it"
    assert h.email_mascherata("abc@esempio.it") == "…@esempio.it"


def test_email_mascherata_errori(dati_config):
    f = FiligranaVisibile(config_da(dati_config), ora_fissa())
    for sbagliata in ("senza-chiocciola", "@esempio.it", "nome@"):
        with pytest.raises(ValueError):
            f.email_mascherata(sbagliata)


def test_campi_configurabili_email_intera_e_ordine(dati_config):
    f = FiligranaVisibile(cfg_con(dati_config, **{f"{SEZIONE}.campi": ["data", "email"], f"{SEZIONE}.separatore": " | "}),
                          ora_fissa())
    assert f.testo("tester@esempio.it", None, "en") == "2026-11-24 | tester@esempio.it"
    g = FiligranaVisibile(config_da(dati_config), ora_fissa())
    with pytest.raises(ValueError, match="id dell'invito"):
        g.testo("tester@esempio.it", None, "it")  # campo invito senza invito: errore, mai un testo monco


@pytest.mark.parametrize("percorso,valore,messaggio", [
    ("colore", "grigio", "colore"),
    ("colore", "#12345", "colore"),
    ("opacita", 0, "opacita"),
    ("opacita", 1.5, "opacita"),
    ("opacita", True, "opacita"),
    ("opacita_stampa", -0.1, "opacita_stampa"),
    ("angolo_gradi", 120, "angolo_gradi"),
    ("angolo_gradi", "30", "angolo_gradi"),
    ("passo_px", 0, "passo_px"),
    ("dimensione_carattere_px", -3, "dimensione_carattere_px"),
    ("campi", [], "campi"),
    ("campi", ["invito", "invito"], "campi"),
    ("campi", ["nome"], "campi"),
    ("campi", ["email", "email_mascherata"], "campi"),
    ("separatore", "  ", "separatore"),
    ("caratteri_email_iniziali", 0, "caratteri_email_iniziali"),
    ("caratteri_email_iniziali", True, "caratteri_email_iniziali"),
    ("caratteri_email_finali", -1, "caratteri_email_finali"),
    ("caratteri_email_finali", False, "caratteri_email_finali"),
    ("caratteri_email_nascosti_minimi", 0, "caratteri_email_nascosti_minimi"),
    ("segno_mascheramento", "", "segno_mascheramento"),
    ("formato_data", {"it": "%d/%m/%Y"}, "formato_data"),
    ("formato_data", {"it": "%d/%m/%Y", "en": ""}, "formato_data"),
])
def test_config_non_valida_ferma_l_avvio(dati_config, tmp_path, percorso, valore, messaggio):
    cfg = cfg_con(dati_config, **{f"{SEZIONE}.{percorso}": valore})
    with pytest.raises(ErroreConfigurazione, match=messaggio):
        crea_app(cfg, cartella_stato=tmp_path / "s", cartella_esercizi=tmp_path / "e")


@pytest.mark.parametrize("chiave", ["attiva", "campi", "separatore", "caratteri_email_iniziali", "caratteri_email_finali",
                                    "caratteri_email_nascosti_minimi", "segno_mascheramento",
                                    "formato_data", "colore", "opacita", "opacita_stampa", "angolo_gradi", "passo_px",
                                    "dimensione_carattere_px"])
def test_chiave_mancante_ferma_l_avvio_nominandola(dati_config, chiave):
    dati = copy.deepcopy(dati_config)
    del dati["protezioni"]["filigrana_visibile"][chiave]
    with pytest.raises(ErroreConfigurazione, match=f"filigrana_visibile.{chiave}"):
        FiligranaVisibile(config_da(dati), ora_fissa())


def test_campo_invito_senza_inviti_ferma_l_avvio_solo_se_accesa(dati_config):
    accesa = cfg_con(dati_config, **{f"{SEZIONE}.attiva": True})  # account stub, campi di oggi con 'invito'
    with pytest.raises(ErroreConfigurazione, match="account.modalita"):
        FiligranaVisibile(accesa, ora_fissa())
    assert FiligranaVisibile(config_da(dati_config), ora_fissa()).attiva is False  # spenta: alpha parte come oggi
    senza_invito = cfg_con(dati_config, **{f"{SEZIONE}.attiva": True, f"{SEZIONE}.campi": ["email_mascherata", "data"]})
    assert FiligranaVisibile(senza_invito, ora_fissa()).testo("tester@esempio.it", None, "it") == "t…r@esempio.it · 24/11/2026"


def test_ogni_chiave_della_sezione_ha_il_suo_why(dati_config):
    blocco = dati_config["protezioni"]["filigrana_visibile"]
    assert "_why" in blocco
    documentate = " ".join(v for k, v in blocco.items() if k.startswith("_why"))
    for chiave in blocco:
        if not chiave.startswith("_why") and chiave != "attiva":
            documentata = f"_why_{chiave}" in blocco or chiave in documentate
            assert documentata or isinstance(blocco[chiave], dict) and "_why" in blocco[chiave], chiave
    assert "_why" in blocco["formato_data"]
    assert set(blocco["campi"]) <= set(CAMPI_PREVISTI)


# ------------------------------------------------------------------ contrasto (WCAG AA) sui colori del tema

def _rgb(esadecimale: str) -> list[int]:
    h = esadecimale.lstrip("#")
    h = "".join(c * 2 for c in h) if len(h) == 3 else h
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def _luminanza(c) -> float:
    def lin(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(x) for x in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def rapporto(a, b) -> float:
    x, y = _luminanza(a), _luminanza(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)


def con_filigrana(c, w, alfa):
    return [w[i] * alfa + c[i] * (1 - alfa) for i in range(3)]


def peggiore(testo, fondo, w, alfa) -> float:
    """Lo strato sta SOPRA: un tratto della filigrana puo' cadere sul testo, sullo sfondo accanto o su entrambi."""
    return min(rapporto(con_filigrana(testo, w, alfa), con_filigrana(fondo, w, alfa)),
               rapporto(testo, con_filigrana(fondo, w, alfa)),
               rapporto(con_filigrana(testo, w, alfa), fondo))


def colori_del_tema() -> dict[str, str]:
    css = (RADICE_PROGETTO / "webapp" / "app.css").read_text(encoding="utf-8")
    radice = css[css.index(":root {"):css.index("}", css.index(":root {"))]
    return dict(re.findall(r"(--[\w-]+):\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b", radice))


def test_formula_del_contrasto_e_del_caso_peggiore():
    assert rapporto([0, 0, 0], [255, 255, 255]) == pytest.approx(21.0)
    assert rapporto([255, 255, 255], [255, 255, 255]) == pytest.approx(1.0)
    # una filigrana opaca dello stesso colore del testo annulla il contrasto: il caso peggiore lo vede
    assert peggiore([0, 0, 0], [255, 255, 255], [0, 0, 0], 1.0) == pytest.approx(1.0)
    assert peggiore([0, 0, 0], [255, 255, 255], [0, 0, 0], 0.07) < rapporto([0, 0, 0], [255, 255, 255])


def test_contrasto_del_tema_resta_aa_con_la_filigrana_della_config(dati_config):
    blocco = dati_config["protezioni"]["filigrana_visibile"]
    w = _rgb(blocco["colore"])
    tema = colori_del_tema()
    mancanti = [v for v in TESTI_TEMA + FONDI_TEMA if v not in tema]
    assert not mancanti, f"webapp/app.css: variabili del tema non trovate {mancanti}"
    controllate, cadute = 0, []
    for t in TESTI_TEMA:
        for f in FONDI_TEMA:
            base = rapporto(_rgb(tema[t]), _rgb(tema[f]))
            if base < SOGLIA_WCAG_AA:
                continue  # coppia gia' sotto soglia senza filigrana: non e' testo normale del tema (non di P4)
            controllate += 1
            p = peggiore(_rgb(tema[t]), _rgb(tema[f]), w, blocco["opacita"])
            if p < SOGLIA_WCAG_AA:
                cadute.append(f"{t} su {f}: {base:.2f} -> {p:.2f}")
    assert controllate >= 20
    assert cadute == []


def test_contrasto_rosso_con_l_opacita_proposta_dal_progetto(dati_config):
    """La prova sa diventare rossa: con l'opacita' 0,07 proposta dal progetto il testo rosso degli errori su bianco
    scende sotto 4,5:1 (per questo la config usa un valore piu' basso)."""
    tema = colori_del_tema()
    w = _rgb(dati_config["protezioni"]["filigrana_visibile"]["colore"])
    assert peggiore(_rgb(tema["--male"]), _rgb(tema["--superficie"]), w, 0.07) < SOGLIA_WCAG_AA


# ------------------------------------------------------------------ collaudo: server_collaudo.py --filigrana

def test_server_collaudo_con_filigrana_applica_solo_chiavi_esistenti(tmp_path, monkeypatch):
    sys.path.insert(0, str(RADICE_PROGETTO / "esercizi" / "collaudo"))
    import server_collaudo  # noqa: E402
    from esercizi.tests.conftest import config_portale
    cfg = server_collaudo.con_modifiche(config_portale(tmp_path), server_collaudo.FILE_FILIGRANA)
    assert cfg.prendi("protezioni", "filigrana_visibile", "attiva") is True
    assert cfg.prendi("protezioni", "profilo") == "alpha" and cfg.prendi("account", "modalita") == "stub"
    f = FiligranaVisibile(cfg, ora_fissa())
    assert f.testo("layout@esempio.it", None, "it") == "layout@esempio.it · 24/11/2026"
    sbagliato = tmp_path / "sbagliato.json"
    sbagliato.write_text(json.dumps({"_why": "prova", "protezioni.filigrana_visibile.inventata": 1}), encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="inventata"):
        server_collaudo.con_modifiche(config_portale(tmp_path), sbagliato)
    sbagliato.write_text(json.dumps({"protezioni.nessuna.chiave": 1}), encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="nessuna"):
        server_collaudo.con_modifiche(config_portale(tmp_path), sbagliato)
    # opzioni sconosciute rifiutate prima di avviare uvicorn
    monkeypatch.setattr(sys, "argv", ["server_collaudo.py", "9", str(tmp_path / "x"), "--altro"])
    with pytest.raises(SystemExit, match="--filigrana"):
        server_collaudo.main()
    # avvio vero con --filigrana (uvicorn sostituito: nessuna porta aperta)
    avviati = []
    monkeypatch.setattr(server_collaudo.uvicorn, "run", lambda app, **kw: avviati.append(app))
    monkeypatch.setattr(sys, "argv", ["server_collaudo.py", "9", str(tmp_path / "y"), "--filigrana"])
    assert server_collaudo.main() == 0
    c = TestClient(avviati[0])
    assert c.post("/api/accesso", json={"email": "layout@esempio.it", "codice": codice_valido()}).status_code == 200
    assert c.get("/api/stato?lingua=en").json()["filigrana"]["testo"].startswith("layout@esempio.it · ")
    avviati[0].state.esercizi.chiudi()
