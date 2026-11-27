"""INDIZI-L1 (27/11/2026, decisione di France): la forma delle opzioni non deve suggerire la risposta.

Prova permanente sulle domande erogabili del Livello 1 e dell'Officina (livello 1 e livello 2 della domanda separati,
lingua e soglie in config domande.indizi_forma): la giusta e' la piu' lunga al massimo nella quota fissata, la piu' corta
almeno nella quota minima, l'unica opzione senza parole assolute e' giusta al massimo nella quota fissata (solo con
abbastanza casi), l'opzione con piu' parole riprese dalla domanda e' giusta al massimo nella quota fissata.
Lo stesso controllo ferma strumenti/inserisci_domande.py (riga «INDIZI DI FORMA»).
"""
from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest

import strumenti.inserisci_domande as ins
from corso.catalogo import Catalogo
from corso.config import FILE_CONFIG, RADICE_PROGETTO, Config
from corso.errori import ErroreConfigurazione

FILE_CORSO_L1 = RADICE_PROGETTO / "dati" / "corso_v1.json"
CARTELLA_LOTTI = RADICE_PROGETTO / "strumenti" / "domande_autori"
CHIAVI_SOGLIA = ("soglia_massima_giusta_piu_lunga", "soglia_minima_giusta_piu_corta",
                 "soglia_massima_unica_senza_assoluti", "soglia_massima_parole_riprese")


def config() -> dict:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))


def regola() -> dict:
    return ins.regola_indizi(config())


def catalogo(livello: int) -> tuple[Catalogo, dict]:
    dati = ins.config_del_livello(config(), livello)
    return Catalogo(Config(dati, f"config del livello {livello}")), dati


def opz(*lunghezze: int, giusta: int = 0, testo: str = "x") -> list[tuple[str, bool]]:
    return [(testo * n, i == giusta) for i, n in enumerate(lunghezze)]


def test_la_regola_sta_in_config_con_i_suoi_perche():
    r = config()["domande"]["indizi_forma"]
    for k in (*CHIAVI_SOGLIA, "casi_minimi_unica_senza_assoluti", "parole_assolute", "lettere_minime_parola_ripresa",
              "lingua"):
        assert k in r and str(r[f"_why_{k}"]).strip(), k
    assert r["_why"].strip() and r["lingua"] in config()["lingue"]["disponibili"]
    assert r["soglia_minima_giusta_piu_corta"] < r["soglia_massima_giusta_piu_lunga"]


@pytest.mark.parametrize("livello", [1, 2], ids=["livello1", "officina"])
def test_nessun_indizio_di_forma_oltre_le_soglie(livello):
    cat, dati = catalogo(livello)
    misure, motivi = ins.indizi_fuori_soglia(cat, dati)
    assert all(m["n"] > 0 for m in misure.values()), misure
    assert not motivi, f"indizi di forma fuori soglia: {motivi} (misure {misure})"


def test_la_piu_lunga_e_la_piu_corta_contano_i_pareggi_a_frazione():
    m = ins.misura_indizi([("q", opz(9, 5, 3, giusta=0)), ("q", opz(9, 9, 3, giusta=1)), ("q", opz(4, 4, 6, giusta=0))],
                          regola())
    assert m["n"] == 3
    assert m["giusta_piu_lunga"] == pytest.approx((1 + 0.5 + 0) / 3)
    assert m["giusta_piu_corta"] == pytest.approx((0 + 0 + 0.5) / 3)


def test_le_parole_riprese_e_la_lunghezza_minima_della_parola():
    q = "Quale strumento serve per scrivere nel CRM?"
    livelli = [(q, [("Uno strumento per scrivere", True), ("Un modello", False), ("Per il CRM", False)])]
    m = ins.misura_indizi(livelli, regola())
    assert m["parole_riprese"] == 1.0  # «per» e «CRM» hanno meno di 4 lettere: non contano
    nessuna = ins.misura_indizi([(q, [("aaaa", True), ("bbbb", False)])], regola())
    assert nessuna["parole_riprese"] == 0.5  # nessuna parola ripresa: pareggio fra tutte, come il caso


def test_l_unica_senza_parole_assolute():
    r = regola()
    livelli = [("q", [("Mai e poi mai", False), ("Sempre", False), ("Dipende dal caso", True)]),
               ("q", [("SOLO questo", False), ("Questo", False), ("Quello", True)]),  # due senza assoluti: non e' un caso
               ("q", [("Ogni volta", True), ("Nessuno", False), ("Una volta", False)])]
    m = ins.misura_indizi(livelli, r)
    assert m["casi_unica_senza_assoluti"] == 2 and m["unica_senza_assoluti"] == 0.5
    assert ins.misura_indizi([("q", opz(3, 4))], r)["unica_senza_assoluti"] is None
    assert not r["assolute"].search("Solamente un mailing")  # parole intere: «mailing» non e' «mai»


def livelli_finti(n: int, giusta_lunga: bool) -> list:
    """n livelli a 5 opzioni con la giusta sempre la piu' lunga (o sempre in mezzo), senza parole assolute."""
    return [("domanda", opz(50, 40, 30, 20, 10, giusta=0 if giusta_lunga else 2, testo="a")) for _ in range(n)]


def test_fuori_soglia_segnala_ogni_indizio(monkeypatch):
    cat, dati = catalogo(1)
    lunga = livelli_finti(10, True)
    corta = [("domanda", opz(50, 40, 30, 20, 10, giusta=1, testo="a")) for _ in range(10)]
    unica = [("domanda", [("sempre a", False), ("mai b", False), ("giusta c", True)]) for _ in range(12)]
    riprese = [("parola chiave", [("parola chiave", True), ("altro testo", False)]) for _ in range(10)]
    monkeypatch.setattr(ins, "livelli_del_catalogo", lambda c, l: {"livello1": lunga + unica, "livello2": corta + riprese})
    _, motivi = ins.indizi_fuori_soglia(cat, dati)
    testo = " | ".join(motivi)
    assert "livello1: giusta piu' lunga" in testo and "livello1: unica senza parole assolute" in testo
    assert "livello2: giusta piu' corta" in testo and "livello2: parole riprese dalla domanda" in testo


def test_sotto_il_minimo_di_casi_l_unica_senza_assoluti_non_si_giudica(monkeypatch):
    cat, dati = catalogo(1)
    r = config()["domande"]["indizi_forma"]
    pochi = [("q", [("sempre aa", False), ("giusta c", True), ("mai dd", False)])] * (r["casi_minimi_unica_senza_assoluti"] - 1)
    resto = [("domanda", opz(50, 40, 30, 20, 10, giusta=j % 5, testo="a")) for j in range(40)]
    monkeypatch.setattr(ins, "livelli_del_catalogo", lambda c, l: {"livello1": pochi + resto, "livello2": []})
    misure, motivi = ins.indizi_fuori_soglia(cat, dati)
    assert misure["livello1"]["unica_senza_assoluti"] == 1.0 and not motivi
    assert misure["livello2"]["n"] == 0


@pytest.mark.parametrize("chiave", [*CHIAVI_SOGLIA, "casi_minimi_unica_senza_assoluti", "parole_assolute",
                                    "lettere_minime_parola_ripresa", "lingua"])
def test_chiave_mancante_e_un_errore_esplicito(chiave):
    dati = config()
    del dati["domande"]["indizi_forma"][chiave]
    with pytest.raises(ErroreConfigurazione, match=f"indizi_forma.{chiave}"):
        ins.regola_indizi(dati)


@pytest.mark.parametrize("chiave,valore", [("soglia_massima_giusta_piu_lunga", 1.5), ("soglia_minima_giusta_piu_corta", 0),
                                           ("casi_minimi_unica_senza_assoluti", 0), ("lettere_minime_parola_ripresa", -1),
                                           ("parole_assolute", []), ("parole_assolute", ["sempre", " "])])
def test_valore_sbagliato_e_un_errore_esplicito(chiave, valore):
    dati = config()
    dati["domande"]["indizi_forma"][chiave] = valore
    with pytest.raises(ins.ErroreInserimento, match=f"indizi_forma.{chiave}"):
        ins.regola_indizi(dati)


def scrivi_lotto(tmp_path: Path, domande: list[dict]) -> Path:
    f = tmp_path / "lotto.json"
    f.write_text(json.dumps(domande, ensure_ascii=False), encoding="utf-8")
    return f


def un_lotto_del_livello1() -> list[dict]:
    lotto = next(f for f in sorted(CARTELLA_LOTTI.glob("lotto_m*.json")))
    return [copy.deepcopy(json.loads(lotto.read_text(encoding="utf-8"))[0])]


def test_il_validatore_ferma_un_lotto_che_porta_il_corso_fuori_soglia(tmp_path, monkeypatch, capsys):
    """Soglia della piu' lunga portata a un valore che il corso non rispetta: il validatore si ferma e lo dice."""
    vero = ins.leggi_json

    def leggi(percorso):
        dati = vero(percorso)
        if Path(percorso).name == "piattaforma.json":
            dati["domande"]["indizi_forma"]["soglia_massima_giusta_piu_lunga"] = 0.01
        return dati
    monkeypatch.setattr(ins, "leggi_json", leggi)
    prima = FILE_CORSO_L1.read_text(encoding="utf-8")
    assert ins.main(["x", str(scrivi_lotto(tmp_path, un_lotto_del_livello1()))]) == 1
    out = capsys.readouterr().out
    assert "INDIZI DI FORMA livello1: giusta piu' lunga" in out and "corso NON modificato" in out
    assert "indizi di forma del corso con il lotto: 2 fuori soglia" in out
    assert FILE_CORSO_L1.read_text(encoding="utf-8") == prima


def test_il_validatore_lascia_passare_un_lotto_in_soglia(tmp_path, capsys):
    assert ins.main(["x", "--verifica", str(scrivi_lotto(tmp_path, un_lotto_del_livello1()))]) == 0
    assert "indizi di forma del corso con il lotto: 0 fuori soglia" in capsys.readouterr().out
