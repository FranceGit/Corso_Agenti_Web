"""PILOTA: esercizi guidati a passi (corso/guidati.py, rotte /api/officina/guidati/*) ed elenco delle fonti interne
(strumenti/elenco_fonti.py). Dati di prova: tests/pilota_dati.py."""
from __future__ import annotations

import copy
import json

import pytest
from fastapi.testclient import TestClient

import pilota_dati
from conftest import EMAIL, config_da
from corso.app import crea_app
from corso.errori import ErroreConfigurazione
from strumenti import elenco_fonti

EID = pilota_dati.ESERCIZIO_GUIDATO


@pytest.fixture
def dati_pilota(tmp_path, dati_config) -> dict:
    return pilota_dati.prepara(tmp_path, dati_config)


def client(dati: dict, cartella) -> TestClient:
    c = TestClient(crea_app(config_da(dati), cartella_stato=cartella))
    assert c.post("/api/accesso", json={"email": EMAIL, "codice": "DEMO-AGENTI"}).status_code == 200
    return c


def test_esercizio_guidato_passo_per_passo(dati_pilota, tmp_path):
    c = client(dati_pilota, tmp_path / "s")
    v = c.get(f"/api/officina/guidati/{EID}?lingua=it").json()
    assert [p["numero"] for p in v["passi"]] == [1, 2, 3] and v["prossimo_passo"] == "apri" and not v["completato"]
    assert v["passi"][1]["comando"] == "docker --version"
    assert "schemi" not in json.dumps(v) and "se_compare" not in json.dumps(v)  # i controlli restano sul server
    # fuori ordine: no
    r = c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=it", json={"testo": "Docker version 27"})
    assert r.status_code == 409 and r.json()["errore"] == "passo_non_in_ordine"
    # passo senza consegna: basta dichiararlo fatto
    r = c.post(f"/api/officina/guidati/{EID}/passi/apri?lingua=it", json={"testo": None}).json()
    assert r["superato"] and r["prossimo_passo"] == "versione"
    # consegna: testo mancante, errore noto, risposta sbagliata, risposta giusta
    r = c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=it", json={"testo": "  "})
    assert r.status_code == 409 and r.json()["errore"] == "testo_mancante"
    r = c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=en", json={"testo": "bash: docker: command not found"}).json()
    assert not r["superato"] and r["errore_noto"] == {"spiega": "The command does not exist here.", "fai": "Open the Codespace terminal."}
    r = c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=it", json={"testo": "ciao"}).json()
    assert not r["superato"] and r["messaggio"] == "Non vedo la versione." and r["errore_noto"] is None
    r = c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=it", json={"testo": "Docker version 27.1.1, build x"}).json()
    assert r["superato"] and r["messaggio"] == "Docker c'è."
    r = c.post(f"/api/officina/guidati/{EID}/passi/vuoto?lingua=it", json={"testo": " [] \n"}).json()
    assert r["superato"] and r["completato"] and r["prossimo_passo"] is None
    # il server ricorda i passi superati, e un passo gia' superato si puo' rifare
    v = c.get(f"/api/officina/guidati/{EID}?lingua=en").json()
    assert v["completato"] and all(p["superato"] for p in v["passi"])
    assert c.post(f"/api/officina/guidati/{EID}/passi/apri?lingua=it", json={}).json()["superato"]


def test_esercizio_guidato_errori_di_rotta(dati_pilota, tmp_path):
    c = client(dati_pilota, tmp_path / "s")
    assert c.get("/api/officina/guidati/nessuno?lingua=it").status_code == 404
    assert c.post(f"/api/officina/guidati/{EID}/passi/nessuno?lingua=it", json={}).status_code == 404
    c.post(f"/api/officina/guidati/{EID}/passi/apri?lingua=it", json={})
    r = c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=it", json={"testo": "x" * 20001})
    assert r.status_code == 409 and r.json()["errore"] == "testo_troppo_lungo"


def test_esercizio_guidato_chiuso_come_la_sua_pillola(dati_pilota, tmp_path):
    dati = copy.deepcopy(dati_pilota)
    dati["alpha"]["modalita_alpha"] = False  # niente deroga: PO0.2 si apre dopo PO0.1
    dati["officina"]["politica_sblocco"] = "libero"
    c = client(dati, tmp_path / "s")
    r = c.get(f"/api/officina/guidati/{EID}?lingua=it")
    assert r.status_code == 409 and r.json()["errore"] == "pillola_bloccata"


def _con_guidato(dati_pilota, tmp_path, modifica):
    dati = copy.deepcopy(dati_pilota)
    cartella = tmp_path / "guidati_rotti"
    cartella.mkdir(exist_ok=True)
    e = pilota_dati.esercizio_guidato()
    nome = modifica(e, dati) or f"{EID}.json"
    (cartella / nome).write_text(json.dumps(e), encoding="utf-8")
    dati["officina"]["cartella_esercizi_guidati"] = str(cartella)
    return dati


@pytest.mark.parametrize("modifica, errore", [
    (lambda e, d: e["passi"][1]["consegna"]["controllo"].update(valore="x"), "niente 'valore'"),
    (lambda e, d: e["passi"][2]["consegna"]["controllo"].pop("valore") and None, "serve 'valore'"),
    (lambda e, d: e["passi"].append(copy.deepcopy(e["passi"][0])), "duplicati"),
    (lambda e, d: e.update(pillola="PO9.9"), "pillola PO9.9 inesistente"),
    (lambda e, d: e.update(pillola="PO0.1"), "non lo collega"),
    (lambda e, d: "altro_nome.json", "deve coincidere con il nome del file"),
    (lambda e, d: e["passi"][1]["errori"][0].update(se_compare="("), "non valido"),
])
def test_esercizio_guidato_non_valido_ferma_l_avvio(dati_pilota, tmp_path, modifica, errore):
    with pytest.raises(ErroreConfigurazione, match=errore):
        crea_app(config_da(_con_guidato(dati_pilota, tmp_path, modifica)), cartella_stato=tmp_path / "s")


@pytest.mark.parametrize("schemi, errore", [
    ({"it": ["x"]}, "schemi per lingua"),
    ({"it": ["x"], "en": []}, "schemi per lingua"),
    ({"it": ["x"], "en": ["("]}, "non valido|unterminated|missing"),
])
def test_schemi_per_lingua_sbagliati_fermano_l_avvio(dati_pilota, tmp_path, schemi, errore):
    """GIRO 2 STUDENTE O10: gli schemi per lingua devono coprire tutte le lingue di Testo, non vuoti e validi."""
    modifica = lambda e, d: e["passi"][1]["consegna"]["controllo"].update(schemi=schemi)  # noqa: E731
    with pytest.raises(ErroreConfigurazione, match=errore):
        crea_app(config_da(_con_guidato(dati_pilota, tmp_path, modifica)), cartella_stato=tmp_path / "s")


def test_schemi_per_lingua_la_pagina_accetta_le_parole_della_sua_lingua(dati_pilota, tmp_path):
    """GIRO 2 STUDENTE O10 (7.13): con gli schemi per lingua la pagina italiana accetta la parola italiana e non quella
    inglese, e viceversa; senza lingua il controllo non tira a indovinare."""
    from corso.guidati import Controllo
    _riscrivi_prova(dati_pilota, lambda e: e["passi"][1]["consegna"]["controllo"].update(schemi={"it": ["^cancello$"], "en": ["^delete$"]}))
    c = client(dati_pilota, tmp_path / "s")
    assert c.post(f"/api/officina/guidati/{EID}/passi/apri?lingua=it", json={"testo": None}).json()["superato"]
    r = c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=it", json={"testo": "delete"}).json()
    assert not r["superato"] and r["messaggio"] == "Non vedo la versione."
    assert c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=it", json={"testo": "Cancello"}).json()["superato"]
    r = c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=en", json={"testo": "cancello"}).json()
    assert not r["superato"] and r["messaggio"] == "I can't see the version."
    assert c.post(f"/api/officina/guidati/{EID}/passi/versione?lingua=en", json={"testo": "delete"}).json()["superato"]
    k = Controllo(tipo="contiene_tutti", schemi={"it": ["a"], "en": ["b"]})
    with pytest.raises(ErroreConfigurazione, match="lingua None assente"):
        k.supera("a")
    assert Controllo(tipo="contiene_tutti", schemi=["a"]).supera("A", "en")  # schemi comuni: valgono in ogni lingua


def test_pillola_che_cita_un_esercizio_guidato_assente(dati_pilota, tmp_path):
    dati = copy.deepcopy(dati_pilota)
    vuota = tmp_path / "vuota"
    vuota.mkdir()
    dati["officina"]["cartella_esercizi_guidati"] = str(vuota)
    with pytest.raises(ErroreConfigurazione, match="esercizio_guidato 'o0_prova_guidata' assente"):
        crea_app(config_da(dati), cartella_stato=tmp_path / "s")
    dati["officina"]["cartella_esercizi_guidati"] = str(tmp_path / "non_esiste")
    with pytest.raises(ErroreConfigurazione, match="cartella .* assente"):
        crea_app(config_da(dati), cartella_stato=tmp_path / "s")


def _riscrivi_prova(dati: dict, modifica) -> None:
    """Riscrive l'esercizio guidato di prova nella cartella temporanea (copia di quella vera) di dati_pilota."""
    from pathlib import Path
    f = Path(dati["officina"]["cartella_esercizi_guidati"]) / f"{EID}.json"
    e = json.loads(f.read_text(encoding="utf-8"))
    modifica(e)
    f.write_text(json.dumps(e, ensure_ascii=False), encoding="utf-8")


def test_rimando_alla_scheda_nella_vista(dati_pilota, tmp_path):
    """CORREZIONI-STUDENTE: il passo indica la scheda da riaprire; il server dà codice, titolo e passo nella lingua chiesta."""
    def rimandi(e):
        e["passi"][0]["scheda"] = {"pillola": "PO0.1", "segmento": "lampadina"}
        e["passi"][1]["scheda"] = {"pillola": "PO0.1"}
    _riscrivi_prova(dati_pilota, rimandi)
    c = client(dati_pilota, tmp_path / "s")
    v = c.get(f"/api/officina/guidati/{EID}?lingua=it").json()
    assert v["passi"][0]["scheda"] == {"pillola": "PO0.1", "codice": "O0 · 1", "titolo": "Le quattro finestre della lezione",
                                       "passo": "2. Agisci in una, guardi in due"}
    assert v["passi"][1]["scheda"]["passo"] is None and v["passi"][2]["scheda"] is None
    en = c.get(f"/api/officina/guidati/{EID}?lingua=en").json()
    assert en["passi"][0]["scheda"]["titolo"] == "The four windows of the lesson"


def test_riquadro_del_passo_nella_vista(dati_pilota, tmp_path):
    """GIRO 2 O8: il materiale da leggere (una traccia, la scheda di un allarme) sta in un riquadro a parte, nella lingua
    chiesta; un passo senza riquadro ha None; un riquadro senza righe ferma l'avvio."""
    riq = {"titolo": {"it": "La traccia", "en": "The trace"}, "righe": [{"it": "1. riga", "en": "1. row"}, {"it": "2. riga", "en": "2. row"}]}
    _riscrivi_prova(dati_pilota, lambda e: e["passi"][0].update(riquadro=riq))
    c = client(dati_pilota, tmp_path / "s")
    v = c.get(f"/api/officina/guidati/{EID}?lingua=it").json()
    assert v["passi"][0]["riquadro"] == {"titolo": "La traccia", "righe": ["1. riga", "2. riga"]}
    assert v["passi"][1]["riquadro"] is None
    assert c.get(f"/api/officina/guidati/{EID}?lingua=en").json()["passi"][0]["riquadro"]["righe"] == ["1. row", "2. row"]
    _riscrivi_prova(dati_pilota, lambda e: e["passi"][0].update(riquadro={"titolo": riq["titolo"], "righe": []}))
    with pytest.raises(ErroreConfigurazione):
        crea_app(config_da(dati_pilota), cartella_stato=tmp_path / "s1")


@pytest.mark.parametrize("scheda, errore", [
    ({"pillola": "PO9.9"}, "scheda PO9.9 inesistente"),
    ({"pillola": "PO0.1", "segmento": "nessuno"}, "non ha il passo 'nessuno'"),
])
def test_rimando_a_una_scheda_sbagliata_ferma_l_avvio(dati_pilota, tmp_path, scheda, errore):
    _riscrivi_prova(dati_pilota, lambda e: e["passi"][0].update(scheda=scheda))
    with pytest.raises(ErroreConfigurazione, match=errore):
        crea_app(config_da(dati_pilota), cartella_stato=tmp_path / "s")


def test_rimando_obbligatorio_dove_la_config_lo_chiede(dati_pilota, tmp_path):
    dati = copy.deepcopy(dati_pilota)
    dati["officina"]["esercizi_guidati_con_rimando_scheda"] = [EID]
    with pytest.raises(ErroreConfigurazione, match=r"i passi \['apri', 'versione', 'vuoto'\] non la indicano"):
        crea_app(config_da(dati), cartella_stato=tmp_path / "s")
    dati["officina"]["esercizi_guidati_con_rimando_scheda"] = ["non_esiste"]
    with pytest.raises(ErroreConfigurazione, match="'non_esiste' assente"):
        crea_app(config_da(dati), cartella_stato=tmp_path / "s1")
    _riscrivi_prova(dati, lambda e: [p.update(scheda={"pillola": "PO0.1"}) for p in e["passi"]])
    dati["officina"]["esercizi_guidati_con_rimando_scheda"] = [EID]
    assert client(dati, tmp_path / "s2").get(f"/api/officina/guidati/{EID}?lingua=it").status_code == 200


def test_gli_esercizi_veri_con_la_promessa_hanno_il_rimando(dati_config):
    """Chi promette «la scheda indicata nel passo» deve stare nell'elenco della config (e quindi indicarla in ogni passo)."""
    from corso.config import RADICE_PROGETTO
    cartella = RADICE_PROGETTO / dati_config["officina"]["cartella_esercizi_guidati"]
    promettono = sorted(f.stem for f in cartella.glob("*.json")
                        if "indicata nel passo" in json.loads(f.read_text(encoding="utf-8"))["introduzione"]["it"])
    assert promettono and set(promettono) <= set(dati_config["officina"]["esercizi_guidati_con_rimando_scheda"])


def test_la_cartella_vera_degli_esercizi_guidati_esiste(dati_config):
    from corso.config import RADICE_PROGETTO
    assert (RADICE_PROGETTO / dati_config["officina"]["cartella_esercizi_guidati"]).is_dir()


# ---------------------------------------------------------------- elenco delle fonti per France


def _lezioni(dati: dict) -> list[dict]:
    from pathlib import Path
    return [json.loads(f.read_text(encoding="utf-8")) for f in sorted(Path(dati["officina"]["cartella_lezioni"]).glob("*.json"))]


def test_elenco_fonti_md_e_csv(dati_pilota, tmp_path, capsys):
    """Sulle lezioni vere: una frase «fatto» di PO0.2 con la sua sigla, una lezione di prima senza tracciatura, i
    totali contati dai file (frasi tracciate, lezioni senza tracciatura) e le righe CSV di una sola pillola."""
    lezioni = _lezioni(dati_pilota)
    tracciate = [x for x in lezioni if x.get("fonti")]
    senza = [x for x in lezioni if not x.get("fonti")]
    assert tracciate and senza
    f = tmp_path / "config.json"
    f.write_text(json.dumps(dati_pilota), encoding="utf-8")
    uscita = tmp_path / "fonti.md"
    assert elenco_fonti.main(["--formato", "md", "--uscita", str(uscita), "--config", str(f)]) == 0
    md = uscita.read_text(encoding="utf-8")
    lez = next(x for x in lezioni if x["pillola"] == "PO0.2")
    voce = next(v for v in lez["fonti"] if v["tipo"] == "fatto" and v["campo"] == "narrazione")
    seg = next(sg for sg in lez["segmenti"] if sg["id"] == voce["segmento"])
    frase = seg["narrazione"][voce["indice"]]["it"]
    assert f"## PO0.2 · {lez['id']}" in md
    assert f"| {voce['segmento']} | narrazione[{voce['indice']}] | {frase} | {', '.join(voce['fonti'])} | fatto |" in md
    # V5: le lezioni di O2 sono tracciate (riscritte su campagne-crm); LOTTO 1: anche O3, O4, O5; LOTTO 2: O6, O7, O8; LOTTO 3: O9 e O10;
    # senza tracciatura resta solo PO1.2 (lezione di O1 scritta prima della tracciatura)
    assert "## Lezioni senza tracciatura" in md and "PO1.2 " in md.split("## Lezioni senza tracciatura")[1]
    for tracciata in ("PO3.1 ", "PO4.2 ", "PO5.4 ", "PO3.N1 ", "PO5.N8 ", "PO6.1 ", "PO6.4 ", "PO7.1 ", "PO7.4 ", "PO8.1 ", "PO8.4 ", "PO9.1 ", "PO9.4 ", "PO10.1 ", "PO10.4 "):
        assert tracciata not in md.split("## Lezioni senza tracciatura")[1], tracciata
    assert "## PO3.1 · L_pianta_crm" in md and "## PO5.1 · L_commutatore_backend" in md
    assert "L_mappa_repo" not in md.split("## Lezioni senza tracciatura")[1] and "## PO2.1 · L_mappa_repo" in md
    non_tracciate = {x["pillola"] for x in senza}
    assert "PO1.2" in non_tracciate and not {f"PO10.{k}" for k in range(1, 5)} & non_tracciate
    assert not {p for p in non_tracciate if p.startswith(("PO0.", "PO2.", "PO3.", "PO4.", "PO5.", "PO6.", "PO7.", "PO8.", "PO9.", "PO10."))}, "O0, O2-O10 sono tracciate per intero"
    assert f"{sum(len(x['fonti']) for x in tracciate)} frasi tracciate, {len(senza)} lezioni senza tracciatura" in capsys.readouterr().out
    assert elenco_fonti.main(["--formato", "csv", "--pillola", "PO0.2", "--config", str(f)]) == 0
    csv_testo = capsys.readouterr().out
    righe = csv_testo.strip().splitlines()
    assert righe[0] == ",".join(elenco_fonti.COLONNE) and len(righe) == 1 + len(lez["fonti"])
    rotta = tmp_path / "rotta.json"
    rotta.write_text("{}", encoding="utf-8")
    assert elenco_fonti.main(["--formato", "md", "--config", str(rotta)]) == 1


def test_elenco_fonti_csv_con_lezioni_senza_tracciatura(dati_config, capsys):
    # PO1.2 (lezione di prima della tracciatura) non ce l'ha; PO1.1, dal V5 PO2.1, dal LOTTO 1 PO3.1, dal LOTTO 2 PO6.1, PO7.1 e PO8.1 e dal LOTTO 3 PO9.1 e PO10.1 ce l'hanno
    assert elenco_fonti.main(["--formato", "csv", "--pillola", "PO1.2"]) == 0
    assert capsys.readouterr().out.strip().splitlines()[1].endswith(",nessuna")
    assert elenco_fonti.main(["--formato", "csv", "--pillola", "PO3.1"]) == 0
    righe_o3 = capsys.readouterr().out.strip().splitlines()[1:]
    assert righe_o3 and not any(r.endswith(",nessuna") for r in righe_o3) and any("CRM-AZIENDALE" in r for r in righe_o3)
    assert elenco_fonti.main(["--formato", "csv", "--pillola", "PO2.1"]) == 0
    righe = capsys.readouterr().out.strip().splitlines()[1:]
    assert righe and not any(r.endswith(",nessuna") for r in righe)
    # il programma di O2 e' una fonte interna con la sua sigla, mai il repo di terzi di prima
    assert any(",CAMPAGNE-CRM," in r or "CAMPAGNE-CRM" in r.split(",")[-2] for r in righe)
