"""RITOCCHI-BIBBIA (24/11/2026), regola R34 della Bibbia (C5 Q1: opzioni lunghe uguali): il validatore dei lotti
(strumenti/inserisci_domande.py) rifiuta, nelle pillole dell'Officina delle fasce in config
officina.domande_lunghezza_opzioni, un livello con un'opzione fuori dalla tolleranza di lunghezza dalla media.
L1 TRENTA (25/11/2026): la stessa regola vale per tutti i lotti del Livello 1 (livello1, eccezioni_livello1).
BENCHMARK TRENTA (25/11/2026): e per le 120 domande «benchmark» di dati/corso_v1.json (stesse eccezioni_livello1), con la
posizione della giusta per lunghezza misurata sul loro insieme (officina.domande_posizione_giusta.benchmark)."""
from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest

import strumenti.inserisci_domande as ins
from corso.config import FILE_CONFIG, RADICE_PROGETTO
from corso.errori import ErroreConfigurazione

FILE_CORSO_L2 = RADICE_PROGETTO / "dati" / "officina" / "corso_officina.json"
CARTELLA_LOTTI = RADICE_PROGETTO / "strumenti" / "domande_autori"


def config() -> dict:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))


def corso_l2() -> dict:
    return json.loads(FILE_CORSO_L2.read_text(encoding="utf-8"))


def domande_officina() -> list[dict]:
    return [d for f in sorted(CARTELLA_LOTTI.glob("lotto_o*.json")) for d in json.loads(f.read_text(encoding="utf-8"))]


def domanda(fascia: str) -> dict:
    """Una domanda vera di una pillola della fascia data (copia)."""
    fascia_di = {p["id"]: p.get("fascia") for m in corso_l2()["moduli"] for p in m["pillole"]}
    return copy.deepcopy(next(d for d in domande_officina() if fascia_di.get(d["pillola"]) == fascia))


def sbilancia(d: dict, lingua: str) -> dict:
    """Allunga la prima opzione del livello 1, in una lingua, fino a tre volte la media del livello."""
    ops = d["livello1"]["opzioni"]
    media = sum(len(o["testo"][lingua]) for o in ops) / len(ops)
    ops[0]["testo"][lingua] = ops[0]["testo"][lingua] + " x" * int(media)
    return d


def test_la_regola_sta_in_config_con_il_suo_perche():
    r = config()["officina"]["domande_lunghezza_opzioni"]
    assert r["_why"] and 0 < r["tolleranza"] < 1 and set(r["lingue"]) == {"it", "en"} and r["fasce"] == ["nucleo"]


def test_tutti_i_lotti_dell_officina_rispettano_la_forma_delle_opzioni():
    """Le schede di nucleo O0-O5 pareggiate nel giro di ritocchi; vale anche per i lotti degli anelli futuri."""
    assert ins.opzioni_fuori_misura(corso_l2(), domande_officina(), config(), livello=2) == {}


@pytest.mark.parametrize("lingua", ["it", "en"])
def test_un_livello_sbilanciato_nel_nucleo_e_segnalato(lingua):
    d = sbilancia(domanda("nucleo"), lingua)
    esiti = ins.opzioni_fuori_misura(corso_l2(), [d], config(), livello=2)
    assert list(esiti) == [d["id"]]
    assert len(esiti[d["id"]]) == 1 and esiti[d["id"]][0].startswith(f"livello1 [{lingua}]")
    assert f"fuori {d['livello1']['opzioni'][0]['id']} " in esiti[d["id"]][0]


def test_le_fasce_fuori_regola_non_si_guardano():
    d = sbilancia(domanda("bonus"), "it")
    assert ins.opzioni_fuori_misura(corso_l2(), [d], config(), livello=2) == {}


def test_regola_mancante_o_sbagliata_e_un_errore_esplicito():
    dati = config()
    del dati["officina"]["domande_lunghezza_opzioni"]["tolleranza"]
    with pytest.raises(ErroreConfigurazione, match="domande_lunghezza_opzioni.tolleranza"):
        ins.opzioni_fuori_misura(corso_l2(), [domanda("nucleo")], dati, livello=2)
    dati = config()
    dati["officina"]["domande_lunghezza_opzioni"]["tolleranza"] = 1.5
    with pytest.raises(ins.ErroreInserimento, match="fuori da"):
        ins.opzioni_fuori_misura(corso_l2(), [domanda("nucleo")], dati, livello=2)


@pytest.fixture
def corso_l2_temporaneo(tmp_path, monkeypatch):
    """Lo strumento scrive su una copia del corso dell'Officina, mai su dati/officina/corso_officina.json."""
    f = tmp_path / "corso_officina.json"
    f.write_text(FILE_CORSO_L2.read_text(encoding="utf-8"), encoding="utf-8")
    vero = ins.leggi_json

    def leggi(percorso):
        dati = vero(percorso)
        if Path(percorso).name == "piattaforma.json":
            dati["officina"]["file_corso"] = str(f)
        return dati
    monkeypatch.setattr(ins, "leggi_json", leggi)
    return f


def scrivi_lotto(tmp_path: Path, domande: list[dict]) -> Path:
    f = tmp_path / "lotto.json"
    f.write_text(json.dumps(domande, ensure_ascii=False), encoding="utf-8")
    return f


def test_il_validatore_ferma_un_lotto_fuori_misura(tmp_path, corso_l2_temporaneo, capsys):
    d = sbilancia(domanda("nucleo"), "en")
    prima = corso_l2_temporaneo.read_text(encoding="utf-8")
    assert ins.main(["x", str(scrivi_lotto(tmp_path, [d]))]) == 1
    out = capsys.readouterr().out
    assert f"OPZIONI FUORI MISURA {d['id']}: livello1 [en]" in out and "forma delle opzioni: 1 domande fuori misura" in out
    assert "corso NON modificato" in out
    assert corso_l2_temporaneo.read_text(encoding="utf-8") == prima


def test_il_validatore_lascia_passare_un_lotto_in_misura(tmp_path, corso_l2_temporaneo, capsys):
    d = domanda("nucleo")
    assert ins.main(["x", "--verifica", str(scrivi_lotto(tmp_path, [d]))]) == 0
    assert "forma delle opzioni: 0 domande fuori misura" in capsys.readouterr().out


# GIRO 2 STUDENTE O10 (25/11/2026): la posizione per lunghezza della risposta giusta non e' un segnale (config
# officina.domande_posizione_giusta: soglia_massima, lingue, lotti).
def posizioni_della_giusta(lotti: list[dict], lingue: list[str]) -> dict[int, int]:
    """Per ogni livello e lingua: 1 + numero di opzioni strettamente piu' lunghe della giusta (1 = la piu' lunga)."""
    conta: dict[int, int] = {}
    for d in lotti:
        for lv in ("livello1", "livello2"):
            if lv not in d:
                continue
            ops = d[lv]["opzioni"]
            for l in lingue:
                g = next(len(o["testo"][l]) for o in ops if o["corretta"])
                p = 1 + sum(len(o["testo"][l]) > g for o in ops)
                conta[p] = conta.get(p, 0) + 1
    return conta


def test_la_regola_della_posizione_sta_in_config_con_il_suo_perche():
    r = config()["officina"]["domande_posizione_giusta"]
    assert r["_why"] and 0 < r["soglia_massima"] < 1 and set(r["lingue"]) == {"it", "en"} and r["lotti"]
    assert all((CARTELLA_LOTTI / f).is_file() for f in r["lotti"])


def test_nessuna_posizione_per_lunghezza_della_giusta_oltre_la_soglia():
    r = config()["officina"]["domande_posizione_giusta"]
    dati = [d for f in r["lotti"] for d in json.loads((CARTELLA_LOTTI / f).read_text(encoding="utf-8"))]
    conta = posizioni_della_giusta(dati, r["lingue"])
    n = sum(conta.values())
    oltre = {p: round(c / n, 3) for p, c in conta.items() if c / n > r["soglia_massima"]}
    assert not oltre, f"posizioni oltre la soglia {r['soglia_massima']}: {oltre} (distribuzione {dict(sorted(conta.items()))})"


def test_la_misura_della_posizione_vede_un_lotto_tutto_uguale():
    """Un lotto in cui la giusta e' sempre la seconda per lunghezza: la misura lo vede (quota 1 sulla posizione 2)."""
    ops = [{"id": k, "testo": {"it": "x" * n, "en": "y" * n}, "corretta": k == "B"} for k, n in zip("ABCDE", (50, 40, 30, 20, 10))]
    assert posizioni_della_giusta([{"livello1": {"opzioni": ops}}], ["it", "en"]) == {2: 2}


# RIEQUILIBRIO O (25/11/2026): la misura sull'insieme di «lotti» puo' nascondere un lotto sbilanciato dietro gli altri;
# i lotti di officina.domande_posizione_giusta.lotti_uno_per_uno si misurano anche ciascuno da solo.
def quote_oltre_la_soglia(domande: list[dict], soglia: float, lingue: list[str]) -> dict[int, float]:
    """Le posizioni per lunghezza della giusta la cui quota supera la soglia (vuoto = in regola)."""
    conta = posizioni_della_giusta(domande, lingue)
    n = sum(conta.values())
    return {p: round(c / n, 3) for p, c in conta.items() if c / n > soglia}


def test_la_lista_dei_lotti_uno_per_uno_sta_in_config_con_il_suo_perche():
    r = config()["officina"]["domande_posizione_giusta"]
    assert r["_why_lotti_uno_per_uno"] and r["lotti_uno_per_uno"]
    assert len(set(r["lotti_uno_per_uno"])) == len(r["lotti_uno_per_uno"])
    assert all((CARTELLA_LOTTI / f).is_file() for f in r["lotti_uno_per_uno"])
    assert set(r["lotti_uno_per_uno"]) <= set(r["lotti"])


@pytest.mark.parametrize("lotto", config()["officina"]["domande_posizione_giusta"]["lotti_uno_per_uno"])
def test_ogni_lotto_da_solo_sotto_la_soglia(lotto):
    r = config()["officina"]["domande_posizione_giusta"]
    domande = json.loads((CARTELLA_LOTTI / lotto).read_text(encoding="utf-8"))
    oltre = quote_oltre_la_soglia(domande, r["soglia_massima"], r["lingue"])
    assert not oltre, f"{lotto}: posizioni oltre la soglia {r['soglia_massima']}: {oltre}"


def test_la_misura_per_lotto_vede_un_lotto_sbilanciato_anche_se_l_insieme_e_in_regola():
    """Due lotti: uno con la giusta sempre seconda, uno con la giusta sempre quarta. Insieme 50% e 50%, da soli 100%."""
    def lotto(posizione_giusta: int) -> list[dict]:
        ops = [{"id": k, "testo": {"it": "x" * n, "en": "y" * n}, "corretta": i + 1 == posizione_giusta}
               for i, (k, n) in enumerate(zip("ABCDE", (50, 40, 30, 20, 10)))]
        return [{"livello1": {"opzioni": ops}}]
    a, b = lotto(2), lotto(4)
    assert quote_oltre_la_soglia(a + b, 0.5, ["it", "en"]) == {}
    assert quote_oltre_la_soglia(a, 0.5, ["it", "en"]) == {2: 1.0}
    assert quote_oltre_la_soglia(b, 0.5, ["it", "en"]) == {4: 1.0}


# L1 TRENTA (25/11/2026, decisione di France): la regola delle opzioni di lunghezza simile vale anche per il Livello 1
# (config officina.domande_lunghezza_opzioni: stessa tolleranza e stesse lingue, livello1, eccezioni_livello1).
FILE_CORSO_L1 = RADICE_PROGETTO / "dati" / "corso_v1.json"


def corso_l1() -> dict:
    return json.loads(FILE_CORSO_L1.read_text(encoding="utf-8"))


def domande_benchmark() -> list[dict]:
    """BENCHMARK TRENTA: le domande del livello 1 che vengono dal documento del corso classico (non da un lotto)."""
    return [d for m in corso_l1()["moduli"] for p in m["pillole"] for d in p["domande"] if d.get("origine") == "benchmark"]


def lotti_livello1() -> list[Path]:
    """I lotti degli autori del livello 1: quelli che lo strumento manda al corso del livello 1."""
    return [f for f in sorted(CARTELLA_LOTTI.glob("*.json"))
            if ins.livello_dei_lotti(json.loads(f.read_text(encoding="utf-8"))) == 1]


def domande_livello1() -> list[dict]:
    return [d for f in lotti_livello1() for d in json.loads(f.read_text(encoding="utf-8"))]


def con_eccezioni(eccezioni: list[dict], livello1: bool = True) -> dict:
    dati = config()
    dati["officina"]["domande_lunghezza_opzioni"].update(livello1=livello1, eccezioni_livello1=eccezioni)
    return dati


def test_la_regola_del_livello1_sta_in_config_con_il_suo_perche():
    r = config()["officina"]["domande_lunghezza_opzioni"]
    assert r["_why_livello1"] and r["livello1"] is True
    assert r["_why_eccezioni_livello1"] and isinstance(r["eccezioni_livello1"], list)
    assert all(e["_why"].strip() for e in r["eccezioni_livello1"])
    assert lotti_livello1(), "nessun lotto del livello 1 trovato"


def test_tutti_i_lotti_del_livello1_rispettano_la_forma_delle_opzioni():
    assert ins.opzioni_fuori_misura(corso_l1(), domande_livello1(), config(), livello=1) == {}


def test_ogni_eccezione_del_livello1_serve_davvero():
    """Senza le eccezioni, ogni livello-lingua dichiarato deve risultare fuori misura (altrimenti l'eccezione va tolta)."""
    r = config()["officina"]["domande_lunghezza_opzioni"]
    senza = ins.opzioni_fuori_misura(corso_l1(), domande_livello1() + domande_benchmark(), con_eccezioni([]), livello=1)
    for e in r["eccezioni_livello1"]:
        motivi = senza.get(e["domanda"], [])
        assert any(m.startswith(f"{e['livello']} [{e['lingua']}]") for m in motivi), f"eccezione inutile: {e}"


def test_tutte_le_domande_benchmark_rispettano_la_forma_delle_opzioni():
    """BENCHMARK TRENTA (25/11/2026, decisione di France): stessa funzione, stessa tolleranza, stesse eccezioni_livello1."""
    domande = domande_benchmark()
    assert domande, "nessuna domanda benchmark in dati/corso_v1.json"
    assert ins.opzioni_fuori_misura(corso_l1(), domande, config(), livello=1) == {}


def test_un_livello_sbilanciato_in_una_benchmark_e_segnalato():
    d = sbilancia(copy.deepcopy(domande_benchmark()[0]), "it")
    esiti = ins.opzioni_fuori_misura(corso_l1(), [d], config(), livello=1)
    assert list(esiti) == [d["id"]] and esiti[d["id"]][0].startswith("livello1 [it]")


def test_la_posizione_della_giusta_nelle_benchmark_sotto_la_soglia():
    """BENCHMARK TRENTA: le benchmark non sono in un lotto; si misurano come insieme con soglia e lingue della regola."""
    r = config()["officina"]["domande_posizione_giusta"]
    assert r["_why_benchmark"] and r["benchmark"] is True
    oltre = quote_oltre_la_soglia(domande_benchmark(), r["soglia_massima"], r["lingue"])
    assert not oltre, f"benchmark: posizioni oltre la soglia {r['soglia_massima']}: {oltre}"


def domanda_l1() -> dict:
    return copy.deepcopy(domande_livello1()[0])


@pytest.mark.parametrize("lingua", ["it", "en"])
def test_un_livello_sbilanciato_nel_livello1_e_segnalato(lingua):
    d = sbilancia(domanda_l1(), lingua)
    esiti = ins.opzioni_fuori_misura(corso_l1(), [d], config(), livello=1)
    assert list(esiti) == [d["id"]] and len(esiti[d["id"]]) == 1
    assert esiti[d["id"]][0].startswith(f"livello1 [{lingua}]")


def test_un_eccezione_dichiarata_copre_solo_il_suo_livello_lingua():
    d = sbilancia(sbilancia(domanda_l1(), "it"), "en")
    dati = con_eccezioni([{"domanda": d["id"], "livello": "livello1", "lingua": "it", "_why": "prova"}])
    esiti = ins.opzioni_fuori_misura(corso_l1(), [d], dati, livello=1)
    assert len(esiti[d["id"]]) == 1 and esiti[d["id"]][0].startswith("livello1 [en]")


@pytest.mark.parametrize("voce", [
    {"domanda": "X", "livello": "livello1", "lingua": "it"},
    {"domanda": "X", "livello": "livello1", "lingua": "it", "_why": " "},
    {"domanda": "X", "livello": "livello3", "lingua": "it", "_why": "prova"},
    {"domanda": "X", "livello": "livello1", "lingua": "fr", "_why": "prova"},
])
def test_un_eccezione_non_valida_e_un_errore_esplicito(voce):
    with pytest.raises(ins.ErroreInserimento, match="eccezioni_livello1"):
        ins.opzioni_fuori_misura(corso_l1(), [domanda_l1()], con_eccezioni([voce]), livello=1)


def test_regola_del_livello1_spenta_o_mancante():
    d = sbilancia(domanda_l1(), "it")
    assert ins.opzioni_fuori_misura(corso_l1(), [d], con_eccezioni([], livello1=False), livello=1) == {}
    dati = config()
    del dati["officina"]["domande_lunghezza_opzioni"]["livello1"]
    with pytest.raises(ErroreConfigurazione, match="domande_lunghezza_opzioni.livello1"):
        ins.opzioni_fuori_misura(corso_l1(), [d], dati, livello=1)
    with pytest.raises(ins.ErroreInserimento, match="livello 3"):
        ins.opzioni_fuori_misura(corso_l1(), [d], config(), livello=3)


def test_il_validatore_ferma_un_lotto_del_livello1_fuori_misura(tmp_path, capsys):
    d = sbilancia(domanda_l1(), "en")
    prima = FILE_CORSO_L1.read_text(encoding="utf-8")
    assert ins.main(["x", "--verifica", str(scrivi_lotto(tmp_path, [d]))]) == 1
    out = capsys.readouterr().out
    assert f"OPZIONI FUORI MISURA {d['id']}: livello1 [en]" in out and "forma delle opzioni: 1 domande fuori misura" in out
    assert FILE_CORSO_L1.read_text(encoding="utf-8") == prima


def test_il_validatore_lascia_passare_un_lotto_del_livello1_in_misura(tmp_path, capsys):
    assert ins.main(["x", "--verifica", str(scrivi_lotto(tmp_path, [domanda_l1()]))]) == 0
    assert "forma delle opzioni: 0 domande fuori misura" in capsys.readouterr().out
