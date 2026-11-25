"""PROTEZIONI P5 — filigrana invisibile nei testi (corso/filigrana.py, dati/filigrana_varianti.json).

Che cosa si dimostra qui (ogni vincolo ha la sua prova rossa/verde):
- la tabella e' valida, e una tabella sbagliata (forma in due gruppi, maiuscole, termine del vocabolario) ferma tutto;
- le regole di testo: mai dentro «», backtick, virgolette, apici; mai attaccata a caratteri da codice; mai in una parola
  tutta maiuscola; mai dentro un termine del vocabolario; rispetto della maiuscola iniziale e delle condizioni;
- sul corso vero: fuori dai punti nessun carattere cambia, comandi e codice restano byte per byte, lo stesso invito
  riceve sempre lo stesso testo e inviti diversi ricevono testi diversi;
- il server: in alpha tutto come prima (e lo dichiara); in beta senza segreto non parte; in beta i campi ammessi
  escono con la filigrana e TUTTO il resto della risposta e' identico; opzioni delle domande intatte;
- i testi con la filigrana (ogni invito provato e la forma piu' lunga) restano entro i limiti di parole e non danno
  errori al controllo del vocabolario.
"""
from __future__ import annotations

import copy
import json
import re
import unicodedata

import pytest
from fastapi.testclient import TestClient

from corso import filigrana as F
from corso.app import crea_app
from corso.catalogo import Catalogo
from corso.config import FILE_CONFIG, RADICE_PROGETTO, Config
from corso.errori import ErroreConfigurazione
from corso.officina import config_officina
from corso.vocabolario import Vocabolario, controlla, prerequisiti_moduli, schede_dal_catalogo
from strumenti.filigrana_copia_prova import segna_dati
from tests.test_pilota_schede import deroga, parole_scheda
from tests import filigrana_aiuti as FA
from tests import protezioni_aiuti as PA

SEGRETO = "segreto-di-prova-" + "x" * 32
AMBIENTE = {"CORSO_FILIGRANA_SEGRETO": SEGRETO}
INVITI = [f"invito-{i:02d}" for i in range(20)]
SEME_INVITI_DUE_SERVER = 20261125   # id degli inviti di `due_server` fissati (FA.ids_fissati): con id casuali
# test_enunciato_con_filigrana_e_opzioni_intatte contava da 2 a 10+ enunciati cambiati su 40 secondo l'id estratto
PROTETTO = re.compile(r"«[^»]*»|`[^`]*`|\"[^\"]*\"|“[^”]*”")


def dati_veri() -> dict:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))


def config_profilo(profilo: str, **filigrana) -> Config:
    dati = dati_veri()
    dati["protezioni"]["profilo"] = profilo
    dati["protezioni"]["filigrana_invisibile"]["attiva"] = True   # come config/profilo_beta.json
    dati["protezioni"]["filigrana_invisibile"].update(filigrana)
    return Config(dati, "config di prova")


@pytest.fixture(scope="module")
def cfg_beta() -> Config:
    return config_profilo("beta")


@pytest.fixture(scope="module")
def imp(cfg_beta) -> F.Impostazioni:
    return F.impostazioni(cfg_beta)


@pytest.fixture(scope="module")
def fil(cfg_beta, imp) -> F.Filigrana:
    return F.crea(cfg_beta, imp, ambiente=AMBIENTE)


@pytest.fixture(scope="module")
def serviti(cfg_beta, imp) -> dict[str, list[tuple[str, str]]]:
    return {l: list(F.testi_serviti(cfg_beta, imp, l)) for l in cfg_beta.lingue()}


def tabella_di_prova(gruppi_it: list[dict], **regole) -> F.Filigrana:
    """Filigrana con una tabella piccola scritta nel test (le regole di testo sono quelle vere, salvo ritocchi)."""
    vera = json.loads((RADICE_PROGETTO / dati_veri()["protezioni"]["filigrana_invisibile"]["file_varianti"]).read_text(encoding="utf-8"))
    vera["regole_testo"].update(regole)
    completi = [{"sorgenti": g["forme"], "attivo": True, "condizioni": {}, "esempio": "x", "_why": "prova", **g} for g in gruppi_it]
    vera["lingue"] = {"it": completi}
    termini = {"it": [re.compile(r"\bporta\b", re.IGNORECASE)]}
    return F.Filigrana(F.FileVarianti.model_validate(vera), "tabella di prova", SEGRETO.encode(), termini)


def forme_possibili(f: F.Filigrana, testo: str, lingua: str = "it") -> set[str]:
    return {f.testo(testo, lingua, i) for i in INVITI}


# ------------------------------------------------------------------ tabella

def test_tabella_vera_valida_con_why_e_senza_termini_del_vocabolario(fil):
    assert set(fil.lingue) == {"it", "en"}
    for lingua, tab in fil.lingue.items():
        attivi = [g for g in tab.gruppi.values() if g.attivo]
        assert len(attivi) >= 10, f"{lingua}: gruppi attivi {len(attivi)}"
        for g in tab.gruppi.values():
            assert g.why.strip() and g.esempio.strip()
            assert len(set(g.forme)) == len(g.forme)
    assert F.forme_nel_vocabolario(fil) == []


def test_esempio_di_ogni_gruppo_attivo_contiene_un_punto_del_gruppo(fil):
    """L'esempio della tabella leggibile e' vero: nella frase d'esempio il gruppo trova davvero un punto."""
    for lingua, tab in fil.lingue.items():
        for g in tab.gruppi.values():
            if g.attivo:
                assert g.id in {p.gruppo for p in fil.punti(g.esempio, lingua)}, f"{lingua}/{g.id}: «{g.esempio}»"


@pytest.mark.parametrize("gruppi, atteso", [
    ([{"id": "a", "forme": ["quindi", "perciò"]}, {"id": "b", "forme": ["quindi", "dunque"]}], "due gruppi"),
    ([{"id": "a", "forme": ["Quindi", "perciò"]}], "minuscolo"),
    ([{"id": "a", "forme": ["per  esempio", "ad esempio"]}], "minuscolo"),
    ([{"id": "a", "forme": ["quindi", "perciò"], "sorgenti": ["dunque"]}], "sorgenti"),
    ([{"id": "a", "forme": ["quindi", "perciò"]}, {"id": "a", "forme": ["però", "tuttavia"]}], "ripetuti"),
])
def test_tabella_sbagliata_ferma_tutto(gruppi, atteso):
    with pytest.raises(ErroreConfigurazione, match=atteso):
        tabella_di_prova(gruppi)


def test_forma_che_tocca_il_vocabolario_ferma_l_avvio(cfg_beta, imp, tmp_path):
    tab = json.loads((RADICE_PROGETTO / imp.file_varianti).read_text(encoding="utf-8"))
    tab["lingue"]["it"][0]["forme"] = ["per esempio", "la porta"]     # «porta» e' una parola riservata del vocabolario
    tab["lingue"]["it"][0]["sorgenti"] = ["per esempio"]
    f = tmp_path / "tabella.json"
    f.write_text(json.dumps(tab, ensure_ascii=False), encoding="utf-8")
    cfg = config_profilo("beta", file_varianti=str(f))
    with pytest.raises(ErroreConfigurazione, match="vocabolario controllato.*it/per_esempio/la porta"):
        F.crea(cfg, ambiente=AMBIENTE)
    f.write_text("{}", encoding="utf-8")
    with pytest.raises(ErroreConfigurazione, match="tabella delle varianti non valida"):
        F.crea(cfg, ambiente=AMBIENTE)


# ------------------------------------------------------------------ regole di testo (tabella piccola)

DUE = [{"id": "quindi", "forme": ["quindi", "perciò"]}, {"id": "esempio", "forme": ["per esempio", "ad esempio"]}]


def test_fuori_dalle_protezioni_il_punto_cambia_e_rispetta_la_maiuscola():
    f = tabella_di_prova(DUE)
    assert forme_possibili(f, "Piove, quindi resto.") == {"Piove, quindi resto.", "Piove, perciò resto."}
    assert forme_possibili(f, "Quindi resto.") == {"Quindi resto.", "Perciò resto."}
    assert forme_possibili(f, "Resto. Per\n  esempio oggi.") == {"Resto. Per\n  esempio oggi.", "Resto. Ad esempio oggi."}


@pytest.mark.parametrize("testo", [
    "Premi «Avvia quindi ferma» e guarda.",                 # nome di pulsante
    "Scrivi `echo quindi` nel terminale.",                  # codice fra backtick
    'Il log dice "quindi" e basta.',                        # virgolette
    "Il log dice “quindi” e basta.",
    "Il log dice 'quindi' e basta.",                        # apici
    "Il log dice ‘quindi’ e basta.",
    "Apri il file quindi.txt adesso.",                      # nome di file
    "Apri cartella/quindi adesso.",                         # percorso
    "La variabile quindi_uno resta.",                       # parola con trattino basso
    "Usa --quindi come opzione.",                           # opzione di un comando
    "Imposta quindi=3 e riparti.",                          # assegnazione
    "Chiave quindi:valore nel file.",                       # coppia chiave:valore
    "La sigla QUINDI resta.",                               # tutto maiuscolo
    "L'quindi resta.",                                      # attaccata a un apostrofo
    "Citazione «aperta e mai chiusa, quindi fino in fondo",  # coppia mai chiusa: protetta fino alla fine
])
def test_mai_dentro_citazioni_codice_nomi_di_file_o_sigle(testo):
    f = tabella_di_prova(DUE)
    assert f.punti(testo, "it") == []
    assert forme_possibili(f, testo) == {testo}


def test_apostrofo_di_elisione_non_apre_una_citazione():
    f = tabella_di_prova(DUE)
    testo = "L'agente e l'utente, quindi, parlano dell'offerta."
    assert len(f.punti(testo, "it")) == 1 and len(forme_possibili(f, testo)) == 2


def test_punto_a_fine_frase_e_fra_parentesi_resta_un_punto():
    f = tabella_di_prova(DUE)
    for testo in ("Resto quindi. Poi esco.", "Resto (quindi esco) e basta.", "Resto, quindi: esco."):
        assert len(f.punti(testo, "it")) == 1, testo


def test_mai_dentro_un_termine_del_vocabolario():
    f = tabella_di_prova([{"id": "p", "forme": ["la porta", "il varco"], "sorgenti": ["il varco", "la porta"]},
                          {"id": "quindi", "forme": ["quindi", "perciò"]}])
    assert [p.gruppo for p in f.punti("Apri la porta, quindi entra.", "it")] == ["quindi"]
    assert [p.gruppo for p in f.punti("Apri il varco, quindi entra.", "it")] == ["p", "quindi"]


def test_condizioni_del_gruppo():
    g = lambda **c: tabella_di_prova([{"id": "solo", "forme": ["solo", "soltanto"], "condizioni": c}])
    assert g(non_dopo=["da"]).punti("Lavora da solo.", "it") == []
    assert len(g(non_dopo=["da"]).punti("Lavora solo oggi.", "it")) == 1
    assert g(non_prima=["^(tr|fr)"]).punti("Solo tre volte.", "it") == []
    assert g(non_dopo=["^\\d+$"]).punti("Il 3 solo.", "it") == []
    assert g(solo_dopo=["ma"]).punti("Lavora solo oggi.", "it") == []
    assert len(g(solo_dopo=["ma"]).punti("Lavora, ma solo oggi.", "it")) == 1
    assert g(solo_prima=["oggi"]).punti("Lavora solo ieri.", "it") == []
    assert len(g(solo_prima_carattere=[","], solo_dopo_carattere=[",", "("]).punti("Lavora, solo, oggi.", "it")) == 1
    assert g(solo_prima_carattere=[","]).punti("Lavora, solo oggi.", "it") == []
    assert g(solo_dopo_carattere=[","]).punti("Lavora solo, oggi.", "it") == []


def test_sorgenti_e_gruppi_spenti():
    f = tabella_di_prova([{"id": "cio", "forme": ["ciò che", "quello che"], "sorgenti": ["ciò che"]},
                          {"id": "qui", "forme": ["qui", "qua"], "attivo": False}])
    assert len(f.punti("Prendi ciò che serve qui.", "it")) == 1
    assert f.punti("Prendi quello che serve qui.", "it") == []
    # ma lo strumento di rintraccio le legge tutte (decide poi l'indice del corso)
    assert [o.gruppo for o in f.occorrenze("Prendi quello che serve qui.", "it")] == ["cio", "qui"]


def test_forma_piu_lunga_vince_e_il_contesto_e_canonico():
    f = tabella_di_prova([{"id": "ora", "forme": ["ora", "adesso"]}, {"id": "per_ora", "forme": ["per ora", "per adesso"]}])
    p = f.punti("Basta così, per ora quindi no.", "it")
    assert [x.gruppo for x in p] == ["per_ora"]
    # il contesto di un punto non cambia quando cambia la variante vicina: stessa chiave nei due testi
    a = f.punti("Prima ora poi per ora basta.", "it")
    b = f.punti("Prima adesso poi per adesso basta.", "it")
    assert [x.chiave() for x in a] == [x.chiave() for x in b]
    assert a[1].prima == ("prima", "§ora", "poi")


def test_scelta_stabile_per_invito_e_dipende_da_invito_lingua_e_segreto():
    f = tabella_di_prova(DUE)
    testo = "Piove, quindi resto; per esempio leggo, quindi imparo, e quindi cresco ogni giorno di più."
    assert f.testo(testo, "it", "a") == f.testo(testo, "it", "a")
    assert len(forme_possibili(f, testo)) > 4
    altro = F.Filigrana(f.tabella, "prova", b"un altro segreto" * 3, f.termini)
    assert [f.testo(testo, "it", i) for i in INVITI] != [altro.testo(testo, "it", i) for i in INVITI]
    with pytest.raises(ErroreConfigurazione, match="lingua «fr»"):
        f.testo(testo, "fr", "a")
    with pytest.raises(ErroreConfigurazione, match="invito vuoto"):
        f.testo(testo, "it", "")
    with pytest.raises(ErroreConfigurazione, match="manca il segreto"):
        F.Filigrana(f.tabella, "prova", None, f.termini).testo(testo, "it", "a")


def test_forma_forzata_uguale_per_tutti_e_senza_segreto():
    f = tabella_di_prova(DUE)
    lunga = F.Filigrana(f.tabella, "prova", None, f.termini, "piu_lunga")
    prima = F.Filigrana(f.tabella, "prova", None, f.termini, "prima")
    assert lunga.testo("Piove, quindi resto. Ad esempio leggo.", "it", "") == "Piove, quindi resto. Per esempio leggo."
    assert prima.testo("Piove, perciò resto. Ad esempio leggo.", "it", "") == "Piove, quindi resto. Per esempio leggo."
    with pytest.raises(ErroreConfigurazione, match="forza_forma"):
        F.Filigrana(f.tabella, "prova", None, f.termini, "corta")


def test_mai_una_forma_con_piu_parole_di_quella_scritta():
    """«di nuovo» puo' diventare «nuovamente», mai il contrario: la filigrana non allunga un testo (limiti di parole)."""
    gruppi = [{"id": "di_nuovo", "forme": ["di nuovo", "nuovamente"]}, {"id": "ogni_volta", "forme": ["ogni volta", "tutte le volte"]}]
    f = tabella_di_prova(gruppi)
    assert forme_possibili(f, "Premi di nuovo il tasto.") == {"Premi di nuovo il tasto.", "Premi nuovamente il tasto."}
    assert forme_possibili(f, "Premi nuovamente il tasto.") == {"Premi nuovamente il tasto."}
    assert f.punti("Premi nuovamente il tasto, ogni volta.", "it") == []          # una sola forma possibile: non e' un punto
    assert len(forme_possibili(f, "Premi tutte le volte il tasto.")) == 2
    libera = tabella_di_prova(gruppi, mai_piu_lunga_in_parole=False)
    assert forme_possibili(libera, "Premi nuovamente il tasto.") == {"Premi nuovamente il tasto.", "Premi di nuovo il tasto."}


def test_campi_ammessi_e_struttura():
    f = tabella_di_prova(DUE)
    campi = [F.leggi_campo("lezione.segmenti[].narrazione[]"), F.leggi_campo("obiettivo")]
    assert campi[0] == ("lezione", "segmenti", "[]", "narrazione", "[]")
    dati = {"obiettivo": "Resto, quindi leggo.", "titolo": "Resto, quindi leggo.", "lezione": {
        "scenario": {"riga": "Resto, quindi leggo."},
        "segmenti": [{"narrazione": ["Resto, quindi leggo.", None], "prova": "Resto, quindi leggo."}, {"narrazione": None}]},
        "laboratorio": None}
    invito = next(i for i in INVITI if f.testo("Resto, quindi leggo.", "it", i) != "Resto, quindi leggo.")
    nuovo = f.struttura(dati, campi, "it", invito)
    assert nuovo["obiettivo"] == "Resto, perciò leggo." == nuovo["lezione"]["segmenti"][0]["narrazione"][0]
    for intatto in (nuovo["titolo"], nuovo["lezione"]["scenario"]["riga"], nuovo["lezione"]["segmenti"][0]["prova"]):
        assert intatto == "Resto, quindi leggo."
    assert F.testi_dei_campi(dati, campi) == ["Resto, quindi leggo.", "Resto, quindi leggo."]
    corpo = json.dumps(dati).encode()
    assert f.corpo_json(corpo, [F.leggi_campo("titolo_che_non_esiste")], "it", invito) is corpo
    with pytest.raises(ErroreConfigurazione, match="non valido"):
        F.leggi_campo("lezione..x")


# ------------------------------------------------------------------ config e avvio

def test_config_vera_e_alpha_spenta_e_dichiarata(caplog):
    imp = F.impostazioni(Config(dati_veri(), "vera"))
    assert imp.profilo == "alpha"
    stato = F.stato_previsto(imp)
    assert stato["attiva"] is False and stato["motivo"] == "profilo_alpha"
    with caplog.at_level("INFO", logger="corso.filigrana"):
        app = crea_app(Config(dati_veri(), "vera"))
    assert app.state.filigrana_invisibile["attiva"] is False
    assert any("SPENTA" in r.getMessage() and "alpha" in r.getMessage() for r in caplog.records)
    assert not any(m.kwargs.get("dispatch").__name__ == "filigrana_invisibile" for m in app.user_middleware)


def test_alpha_non_legge_il_segreto_e_non_lo_pretende(monkeypatch, tmp_path):
    monkeypatch.delenv("CORSO_FILIGRANA_SEGRETO", raising=False)
    crea_app(config_profilo("alpha"), cartella_stato=tmp_path / "s")     # parte senza segreto


def test_beta_vera_senza_segreto_o_con_segreto_corto_non_parte(monkeypatch, tmp_path, orologio):
    """Server beta COMPLETO (config vera + config/profilo_beta.json): il profilo accende la filigrana e il controllo
    d'avvio pretende il segreto; con il segreto parte e la filigrana e' attiva."""
    cfg = PA.config_beta_inviti(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), tmp_path)
    assert cfg.prendi("protezioni", "filigrana_invisibile", "attiva") is True
    PA.invita(cfg, orologio)
    monkeypatch.delenv("CORSO_FILIGRANA_SEGRETO", raising=False)
    with pytest.raises(ErroreConfigurazione, match="manca la variabile d'ambiente CORSO_FILIGRANA_SEGRETO"):
        crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "s")
    monkeypatch.setenv("CORSO_FILIGRANA_SEGRETO", "corto")
    with pytest.raises(ErroreConfigurazione, match="CORSO_FILIGRANA_SEGRETO e' piu' corta di .*32 byte"):
        crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "s")
    monkeypatch.setenv("CORSO_FILIGRANA_SEGRETO", SEGRETO)
    app = crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "s")
    assert app.state.filigrana_invisibile["attiva"] is True and app.state.filigrana_invisibile["impronta_tabella"]


def test_beta_vera_con_interruttore_spento_non_parte(tmp_path, orologio):
    cfg = PA.config_beta_inviti(json.loads(FILE_CONFIG.read_text(encoding="utf-8")), tmp_path,
                                **{"protezioni.filigrana_invisibile.attiva": False})
    PA.invita(cfg, orologio)
    with pytest.raises(ErroreConfigurazione, match="filigrana_invisibile.attiva' deve valere True"):
        crea_app(cfg, orologio=orologio, cartella_stato=tmp_path / "s")


def test_segreto_vuoto_e_un_segreto_mancante():
    imp = F.impostazioni(config_profilo("beta"))
    with pytest.raises(ErroreConfigurazione, match="manca la variabile"):
        F.segreto_da_ambiente(imp, {"CORSO_FILIGRANA_SEGRETO": ""})


def test_innesto_con_interruttore_spento_e_dichiarato_spento(monkeypatch):
    """Il filtro stesso (senza il controllo d'avvio): interruttore spento = nessun filtro, stato dichiarato."""
    from fastapi import FastAPI
    monkeypatch.delenv("CORSO_FILIGRANA_SEGRETO", raising=False)
    app = FastAPI()
    stato = F.installa(app, config_profilo("beta", attiva=False), lambda r: "x")
    assert stato == {"attiva": False, "motivo": "interruttore_spento", "messaggio": stato["messaggio"]}
    assert app.state.filigrana_invisibile is stato and not app.user_middleware


def test_ogni_chiave_mancante_e_un_errore_che_la_nomina():
    base = dati_veri()
    for chiave in [k for k in base["protezioni"]["filigrana_invisibile"] if not k.startswith("_")]:
        dati = copy.deepcopy(base)
        del dati["protezioni"]["filigrana_invisibile"][chiave]
        with pytest.raises(ErroreConfigurazione, match=f"protezioni.filigrana_invisibile.{chiave}"):
            F.impostazioni(Config(dati, "prova"))
    dati = copy.deepcopy(base)
    del dati["protezioni"]["profilo"]
    with pytest.raises(ErroreConfigurazione, match="protezioni.profilo"):
        F.impostazioni(Config(dati, "prova"))


@pytest.mark.parametrize("modifica, atteso", [
    (lambda d: d["protezioni"].update(profilo="gamma"), "profilo «gamma» non previsto"),
    (lambda d: d["protezioni"]["filigrana_invisibile"].update(forza_forma="corta"), "forza_forma «corta»"),
    (lambda d: d["protezioni"]["filigrana_invisibile"]["rotte"][0]["campi"].append("lezione.scenario.testo"), "campi_esclusi"),
    (lambda d: d["protezioni"]["filigrana_invisibile"]["rotte"][1]["campi"].append("opzioni[].testo"), "campi_esclusi"),
    (lambda d: d["protezioni"]["filigrana_invisibile"]["rotte"][0].update(rotta="("), "espressione regolare"),
    (lambda d: d["protezioni"]["filigrana_invisibile"]["rotte"][0].update(tipo="altro"), "tipo «altro»"),
    (lambda d: d["protezioni"]["filigrana_invisibile"]["rotte"][0].pop("metodo"), "ogni voce ha tipo"),
])
def test_config_sbagliata_ferma_tutto(modifica, atteso):
    dati = dati_veri()
    modifica(dati)
    with pytest.raises(ErroreConfigurazione, match=atteso):
        F.impostazioni(Config(dati, "prova"))


def test_ogni_campo_ammesso_esiste_nel_corso(imp, serviti, cfg_beta):
    """Un campo scritto male in config non darebbe errori ma nemmeno filigrana: ogni campo deve trovare dei testi."""
    cat = Catalogo(config_officina(cfg_beta))
    from corso.lingua import risolvi
    dati = []
    for p in cat.corso.pillole():
        d = p.model_dump(exclude={"domande", "fonti", "codice_visibile"})
        lez = cat.lezioni.get(p.id)
        d["lezione"] = lez.model_dump(exclude={"domande", "fonti"}) if lez else None
        dati.append(risolvi(d, "it"))
    cat1 = Catalogo(cfg_beta)
    for p in cat1.corso.pillole():
        lez = cat1.lezioni.get(p.id)
        dati.append(risolvi({"lezione": lez.model_dump(exclude={"domande", "fonti"}) if lez else None}, "it"))
    for campo in imp.campi("pillola"):
        assert any(F.testi_dei_campi(d, [campo]) for d in dati), f"campo «{'.'.join(campo)}» mai trovato"
    assert sum(1 for o, _ in serviti["it"] if "/" in o) > 1000        # gli enunciati delle domande


# ------------------------------------------------------------------ sul corso vero

def test_i_testi_serviti_sono_nfc(serviti):
    for lingua, testi in serviti.items():
        for origine, t in testi:
            assert unicodedata.normalize("NFC", t) == t, f"{lingua} {origine}"


def test_capienza_misurata_sul_corso(fil, serviti, imp):
    """Abbastanza punti per scheda (mediana) in tutte e due le lingue. Misura del 25/11/2026 sul corso con 168 schede:
    mediana 7 (IT) e 4 (EN), PROTEZIONI_P5.md; soglie un po' sotto, perche' i testi del corso cambiano ancora."""
    import statistics
    for lingua, minimo in (("it", 6), ("en", 3)):
        per_scheda: dict[str, int] = {}
        for origine, t in serviti[lingua]:
            if "/" not in origine:
                per_scheda[origine] = per_scheda.get(origine, 0) + len(fil.punti(t, lingua))
        assert len(per_scheda) >= 100
        assert statistics.median(per_scheda.values()) >= minimo, lingua


def ricostruisci(fil: F.Filigrana, originale: str, segnato: str, lingua: str) -> bool:
    """Vero se `segnato` e' `originale` con, nei soli punti, una forma del gruppo (maiuscola iniziale rispettata)."""
    pos = 0
    fatto = 0
    for p in fil.punti(originale, lingua):
        tratto = originale[fatto:p.inizio]
        if not segnato.startswith(tratto, pos):
            return False
        pos += len(tratto)
        forme = fil.lingue[lingua].gruppi[p.gruppo].forme
        if originale[p.inizio].isupper():
            forme = [f[0].upper() + f[1:] for f in forme]
        scelta = next((f for f in sorted(forme + [originale[p.inizio:p.fine]], key=len, reverse=True)
                       if segnato.startswith(f, pos)), None)
        if scelta is None:
            return False
        pos += len(scelta)
        fatto = p.fine
    return segnato[pos:] == originale[fatto:]


def test_sul_corso_vero_cambiano_solo_i_punti_e_mai_citazioni_o_codice(fil, serviti):
    incollati = set(fil.regole.incollati_prima) | set(fil.regole.incollati_dopo)
    cambiati = 0
    for lingua, testi in serviti.items():
        for origine, t in testi:
            protetti = [m.span() for m in PROTETTO.finditer(t)]
            for p in fil.punti(t, lingua):
                assert not any(a < p.fine and p.inizio < b for a, b in protetti), f"{origine}: punto in una citazione: {t!r}"
                assert not (p.inizio and t[p.inizio - 1] in fil.regole.incollati_prima), f"{origine}: {t!r}"
                assert not (p.fine < len(t) and t[p.fine] in fil.regole.incollati_dopo), f"{origine}: {t!r}"
            for invito in INVITI[:4]:
                s = fil.testo(t, lingua, invito)
                cambiati += s != t
                assert ricostruisci(fil, t, s, lingua), f"{origine} ({lingua}): {t!r} -> {s!r}"
                assert PROTETTO.findall(s) == PROTETTO.findall(t), f"{origine}: citazione cambiata"
                assert len(s.split()) <= len(t.split()), f"{origine}: la filigrana ha allungato il testo"
    assert cambiati > 2000 and incollati


def test_stesso_invito_stesso_testo_inviti_diversi_testi_diversi(fil, serviti, imp):
    for lingua, testi in serviti.items():
        schede: dict[str, list[str]] = {}
        for origine, t in testi:
            if "/" not in origine:
                schede.setdefault(origine, []).append(t)
        versioni = {pid: {i: tuple(fil.testo(t, lingua, i) for t in ts) for i in INVITI} for pid, ts in schede.items()}
        primo = next(iter(schede))
        assert versioni[primo][INVITI[0]] == tuple(fil.testo(t, lingua, INVITI[0]) for t in schede[primo])   # sempre uguale
        assert len({tuple(versioni[pid][i] for pid in schede) for i in INVITI}) == len(INVITI)   # 20 inviti, 20 corsi diversi
        for pid, ts in schede.items():
            punti = sum(len(fil.punti(t, lingua)) for t in ts)
            if punti >= imp.punti_minimi_attribuzione:
                distinti = len(set(versioni[pid].values()))
                assert distinti >= 6, f"{lingua} {pid}: {punti} punti, solo {distinti} versioni su 20 inviti"


# ------------------------------------------------------------------ il server (HTTP)

@pytest.fixture(scope="module")
def due_server(tmp_path_factory):
    """Lo stesso invito sullo stesso corso: un server alpha (filigrana spenta) e uno beta (con la filigrana), che
    differiscono SOLO per protezioni.profilo (vedi tests/filigrana_aiuti.py). Restituisce i client e l'id dell'invito
    (la filigrana si sceglie con l'id dell'invito, mai con l'email)."""
    from corso import app as modulo_app
    mp = pytest.MonkeyPatch()
    mp.setenv("CORSO_FILIGRANA_SEGRETO", SEGRETO)
    inviti = tmp_path_factory.mktemp("inviti")
    cfg_a, cfg_b = FA.config_con_inviti(inviti, "alpha"), FA.config_con_inviti(inviti, "beta")
    with pytest.MonkeyPatch.context() as solo_inviti:
        FA.ids_fissati(solo_inviti, SEME_INVITI_DUE_SERVER)
        persone = FA.crea_inviti(cfg_a, ["tester.uno@esempio.it", "tester.due@esempio.it"])
    alpha_app = crea_app(cfg_a, cartella_stato=tmp_path_factory.mktemp("alpha") / "s")
    mp.setattr(modulo_app, "verifica_avvio", FA.solo_filigrana)
    beta_app = crea_app(cfg_b, cartella_stato=tmp_path_factory.mktemp("beta") / "s")
    (email, invito, codice), altra = persone
    alpha, beta = FA.entra(alpha_app, email, codice), FA.entra(beta_app, email, codice)
    yield alpha, beta, invito, FA.entra(beta_app, altra[0], altra[2])
    mp.undo()


def pillole_dei_livelli(c: TestClient) -> list[tuple[str, str]]:
    """Tutte le pillole dei due livelli (dai cataloghi del server), con la base delle loro rotte."""
    return [("/api", p.id) for p in c.app.state.catalogo.corso.pillole()] + \
        [("/api/officina", p.id) for p in c.app.state.catalogo_officina.corso.pillole()]


def test_in_beta_cambiano_solo_i_campi_ammessi_e_comandi_e_codice_restano_byte_per_byte(due_server, fil, imp):
    alpha, beta, invito, _ = due_server
    pillole = pillole_dei_livelli(alpha)
    assert len(pillole) >= 100
    campi = imp.campi("pillola")
    cambiate = scenari = 0
    for lingua in ("it", "en"):
        for base, pid in pillole:
            ra = alpha.get(f"{base}/pillole/{pid}", params={"lingua": lingua})
            rb = beta.get(f"{base}/pillole/{pid}", params={"lingua": lingua})
            assert ra.status_code == rb.status_code == 200, (pid, ra.text[:200], rb.text[:200])
            a, b = ra.json(), rb.json()
            # 1) la risposta beta e' la risposta alpha con la filigrana nei soli campi ammessi: tutto il resto e' uguale
            assert b == fil.struttura(a, campi, lingua, invito), f"{pid} {lingua}"
            # 2) scenario (comandi, codice, file, soluzioni delle attivita'), glossario e titoli: byte per byte
            for chiave in ("titolo", "codice", "glossario", "concetti", "laboratorio", "scaletta"):
                assert json.dumps(a.get(chiave), ensure_ascii=False) == json.dumps(b.get(chiave), ensure_ascii=False), (pid, chiave)
            if a["lezione"]:
                for chiave in ("scenario", "titolo", "componente"):
                    assert json.dumps(a["lezione"][chiave], ensure_ascii=False).encode() == \
                        json.dumps(b["lezione"][chiave], ensure_ascii=False).encode(), (pid, chiave)
                scenari += 1
                for sa, sb in zip(a["lezione"]["segmenti"], b["lezione"]["segmenti"]):
                    assert sa["titolo"] == sb["titolo"] and sa.get("stato_animazione") == sb.get("stato_animazione")
            cambiate += a != b
            assert rb.headers["cache-control"] == ra.headers["cache-control"]
            assert int(rb.headers["content-length"]) == len(rb.content)
    assert scenari >= 190 and cambiate >= 150, (scenari, cambiate)


def test_in_beta_due_studenti_ricevono_testi_diversi_e_lo_stesso_studente_sempre_lo_stesso(due_server):
    _, beta, _, altro = due_server
    base, pid = pillole_dei_livelli(beta)[0]
    uno = beta.get(f"{base}/pillole/{pid}", params={"lingua": "it"}).content
    assert beta.get(f"{base}/pillole/{pid}", params={"lingua": "it"}).content == uno
    diversi = sum(beta.get(f"{b}/pillole/{p}", params={"lingua": "it"}).content !=
                  altro.get(f"{b}/pillole/{p}", params={"lingua": "it"}).content for b, p in pillole_dei_livelli(beta)[:12])
    assert diversi >= 10


def test_enunciato_con_filigrana_e_opzioni_intatte(due_server, fil, imp):
    alpha, beta, invito, _ = due_server
    cambiati = visti = 0
    for base, pid in pillole_dei_livelli(alpha):
        if visti >= 40:
            break
        ia, ib = alpha.post(f"{base}/spicchi/{pid}/inizia"), beta.post(f"{base}/spicchi/{pid}/inizia")
        if ia.status_code != 200 or ib.status_code != 200:
            continue
        for lingua in ("it", "en"):
            a = alpha.get(f"{base}/spicchi/{pid}/domanda", params={"lingua": lingua}).json()
            rb = beta.get(f"{base}/spicchi/{pid}/domanda", params={"lingua": lingua})
            b = rb.json()
            visti += 1
            assert b["opzioni"] == a["opzioni"] and b["glossario"] == a["glossario"]
            assert b["testo"] == fil.testo(a["testo"], lingua, invito)
            assert {k: v for k, v in b.items() if k != "testo"} == {k: v for k, v in a.items() if k != "testo"}
            cambiati += b["testo"] != a["testo"]
    assert visti >= 20 and cambiati >= 3, (visti, cambiati)


def test_le_altre_rotte_escono_identiche_in_beta(due_server):
    alpha, beta, _, _ = due_server
    for rotta in ("/api/interfaccia", "/api/percorso", "/api/officina/percorso", "/api/livelli", "/api/officina/cornice",
                  "/api/presentazione"):
        ra, rb = alpha.get(rotta, params={"lingua": "it"}), beta.get(rotta, params={"lingua": "it"})
        assert ra.status_code == rb.status_code and ra.content == rb.content, rotta
    assert beta.get("/api/pillole/P1.1", params={"lingua": "xx"}).status_code == alpha.get("/api/pillole/P1.1", params={"lingua": "xx"}).status_code
    assert beta.get("/api/pillole/NON-ESISTE", params={"lingua": "it"}).content == alpha.get("/api/pillole/NON-ESISTE", params={"lingua": "it"}).content


def test_server_beta_completo_con_filigrana(dati_config, tmp_path, orologio, monkeypatch):
    """Server beta VERO (tutte le protezioni: inviti, quota, limiti, registro, filigrana visibile): la scheda arriva
    con la filigrana calcolata sull'id dell'invito della sessione (mai l'email), sempre uguale per lo stesso invito,
    diversa per un altro invito; il registro non contiene testi."""
    monkeypatch.setenv("CORSO_FILIGRANA_SEGRETO", SEGRETO)
    app, cfg, codice = PA.app_beta(dati_config, tmp_path, orologio)
    codice_altro = PA.invita(cfg, orologio, PA.ALTRA_BETA)
    tabella = app.state.inviti
    id_a, id_b = (next(i.id for i in tabella.elenco() if i.email == e) for e in (PA.EMAIL_BETA, PA.ALTRA_BETA))
    a, b = PA.entra(app, PA.EMAIL_BETA, codice), PA.entra(app, PA.ALTRA_BETA, codice_altro)
    pid = PA.pillole_del_percorso(a)[0]
    fil = F.crea(cfg, ambiente={"CORSO_FILIGRANA_SEGRETO": SEGRETO})
    campi = F.impostazioni(cfg).campi("pillola")
    originale = json.loads(json.dumps(app.state.ripulitore.struttura(app.state.motore.contenuto_pillola(PA.EMAIL_BETA, pid, "it"))))
    ra = a.get(f"/api/pillole/{pid}", params={"lingua": "it"})
    assert ra.status_code == 200, ra.text
    assert ra.json() == fil.struttura(originale, campi, "it", id_a) != originale
    assert ra.json() != fil.struttura(originale, campi, "it", PA.EMAIL_BETA)
    assert a.get(f"/api/pillole/{pid}", params={"lingua": "it"}).content == ra.content
    rb = b.get(f"/api/pillole/{pid}", params={"lingua": "it"})
    assert rb.json() == fil.struttura(originale, campi, "it", id_b) and rb.content != ra.content
    registro = "".join(f.read_text(encoding="utf-8") for f in app.state.registro.cartella.glob("*.jsonl"))
    assert "pillola_consegnata" in registro and originale["obiettivo"][:20] not in registro
    app.state.esercizi.chiudi()
    app.state.esercizi_officina.chiudi()


def test_senza_identificativo_dell_invito_il_contenuto_non_esce(tmp_path, monkeypatch):
    """Mai un testo senza filigrana in beta: se l'innesto non sa dire l'invito, la risposta e' un errore visibile."""
    from fastapi import FastAPI
    app = FastAPI()

    @app.get("/api/pillole/{pid}")
    def pillola(pid: str, lingua: str):
        return {"obiettivo": "Resto, quindi leggo."}

    stato = F.installa(app, config_profilo("beta"), lambda request: request.headers.get("x-invito"), ambiente=AMBIENTE)
    assert stato["attiva"] is True
    c = TestClient(app)
    assert c.get("/api/pillole/P1", params={"lingua": "it"}).status_code == 500
    assert c.get("/api/pillole/P1", params={"lingua": "it"}).json()["errore"] == "filigrana_non_applicabile"
    assert c.get("/api/pillole/P1", params={"lingua": "zz"}, headers={"x-invito": "a"}).status_code == 500
    testi = {c.get("/api/pillole/P1", params={"lingua": "it"}, headers={"x-invito": i}).json()["obiettivo"] for i in INVITI}
    assert testi == {"Resto, quindi leggo.", "Resto, perciò leggo."}


def test_forma_forzata_in_beta_da_a_tutti_lo_stesso_testo_e_lo_dichiara(caplog):
    from fastapi import FastAPI
    app = FastAPI()

    @app.get("/api/pillole/{pid}")
    def pillola(pid: str, lingua: str):
        return {"obiettivo": "Resto, perciò leggo: ad esempio un libro."}

    with caplog.at_level("WARNING", logger="corso.filigrana"):
        stato = F.installa(app, config_profilo("beta", forza_forma="piu_lunga"), lambda r: r.headers.get("x-invito"), ambiente={})
    assert stato["motivo"] == "forma_forzata" and any("FORZATA" in r.getMessage() for r in caplog.records)
    c = TestClient(app)
    assert {c.get("/api/pillole/P1", params={"lingua": "it"}, headers={"x-invito": i}).json()["obiettivo"]
            for i in INVITI} == {"Resto, quindi leggo: per esempio un libro."}


# ------------------------------------------------------------------ limiti di parole e vocabolario sui testi segnati

@pytest.mark.parametrize("forma, invito", [("piu_lunga", ""), (None, "invito-03"), (None, "invito-11")])
def test_testi_con_filigrana_entro_i_limiti_di_parole_e_senza_errori_di_vocabolario(forma, invito, tmp_path, cfg_beta, imp):
    """I dati con la filigrana scritta dentro (forma piu' lunga in ogni punto, poi due inviti) passano gli stessi
    controlli dei dati originali: parole massime delle schede di nucleo, parole massime delle lezioni, vocabolario."""
    import shutil
    dati = dati_veri()
    for chiave, sezione in (("corso", "percorsi_file"), ("cartella_lezioni", "percorsi_file"), ("file_corso", "officina"),
                            ("cartella_lezioni", "officina")):
        origine = RADICE_PROGETTO / dati[sezione][chiave]
        dest = tmp_path / dati[sezione][chiave]
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(origine, dest) if origine.is_dir() else shutil.copy(origine, dest)
    f = F.Filigrana(F.carica_tabella(imp), imp.file_varianti, SEGRETO.encode() if forma is None else None,
                    F.termini_protetti(cfg_beta), forma)
    cambiati = segna_dati(cfg_beta, tmp_path, f, invito)
    assert cambiati > 500
    for sezione, chiave in (("percorsi_file", "corso"), ("percorsi_file", "cartella_lezioni"), ("officina", "file_corso"),
                            ("officina", "cartella_lezioni")):
        dati[sezione][chiave] = str(tmp_path / dati[sezione][chiave])
    cfg = Config(dati, "config sui dati con la filigrana")
    vero = Config(dati_veri(), "config vera")
    regole = dati["regole_schede"]
    massimo_lezione = dati["regole_lezioni"]["parole_massime_lezione"]
    for c, c_vero in ((cfg, vero), (config_officina(cfg), config_officina(vero))):
        cat, cat_vero = Catalogo(c), Catalogo(c_vero)
        diverse = 0
        for p in cat.corso.pillole():
            lez = cat.lezioni.get(p.id)
            if lez is None:
                continue
            diverse += lez != cat_vero.lezioni[p.id]
            for lingua in c.lingue():
                n = parole_scheda(lez, lingua)
                assert n <= max(massimo_lezione, parole_scheda(cat_vero.lezioni[p.id], lingua)), f"{p.id} {lingua}: {n} parole"
                if p.regole == regole["regole_attive"] and cat.fascia(p.id) == "nucleo":
                    limite = deroga(regole, p.id, "parole_massime_nucleo") or regole["parole_massime_nucleo"]
                    assert n <= limite, f"{p.id} {lingua}: {n} parole con la filigrana (massimo {limite})"
        assert diverse > 30
    cat2 = Catalogo(config_officina(cfg))
    voc = Vocabolario.da_config(cfg)
    schede = schede_dal_catalogo(cat2, regole["regole_attive"])
    assert len(schede) >= 8
    assert controlla(schede, prerequisiti_moduli(cat2.corso), voc, {p.id for p in cat2.corso.pillole()}) == []
