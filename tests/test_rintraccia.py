"""PROTEZIONI P5 — dal testo copiato all'invito (strumenti/rintraccia_estratto.py, corso/filigrana.py: Indice).

Venti inviti simulati entrano nel server in profilo beta e aprono le stesse schede; da cio' che ognuno ha ricevuto si
ritagliano estratti di lunghezze diverse e lo strumento deve ritrovare l'invito giusto, senza mai indicarne uno
sbagliato. Si prova anche la ribattitura (maiuscole, spazi, a capo, punteggiatura, apostrofi) e il caso «troppo poco».
"""
from __future__ import annotations

import json
import random
import re
import unicodedata

import pytest

from corso import filigrana as F
from corso.config import FILE_CONFIG, Config
from corso.errori import ErroreConfigurazione
from strumenti import rintraccia_estratto as R
from tests import filigrana_aiuti as FA

SEGRETO = "segreto-di-prova-" + "y" * 32
AMBIENTE = {"CORSO_FILIGRANA_SEGRETO": SEGRETO}
EMAIL = [f"tester{i:02d}@esempio.it" for i in range(20)]
INVITI: list[str] = []            # id dei 20 inviti simulati, riempito da `mondo` (la filigrana usa l'id, mai l'email)
SCHEDE = {"it": 6, "en": 6}       # quante schede (le piu' ricche di punti) apre ogni invito simulato
SEME_INVITI = 20261125            # id degli inviti fissati (tests/filigrana_aiuti.py: ids_fissati). Con id casuali la
# prova era instabile: una scheda ha poche decine di punti a 2 forme; con 12 punti leggibili le combinazioni sono 4096 e
# fra 20 inviti (190 coppie) due ricevono la stessa forma in TUTTI i punti circa 1 volta su 20 (con 11 punti circa 1 su
# 11): lo strumento dichiara onestamente la parita' e non attribuisce, ma la prova pretende FORTE per tutti.
SEMPRE_FORTE_DA = {"it": 1200, "en": 1200}    # parole di estratto da cui, su queste schede, l'attribuzione e' sempre FORTE
# (misura del 25/11/2026: IT 600 parole -> 19 FORTE e 1 DEBOLE su 20, mai un invito sbagliato; PROTEZIONI_P5.md)


def config_beta() -> Config:
    dati = json.loads(FILE_CONFIG.read_text(encoding="utf-8"))
    dati["protezioni"]["profilo"] = "beta"
    return Config(dati, "config beta di prova")


@pytest.fixture(scope="module")
def mondo(tmp_path_factory):
    """Server in profilo beta con la filigrana (tests/filigrana_aiuti.py), 20 inviti simulati nella tabella degli
    inviti, testi ricevuti da ognuno attraverso il server (HTTP)."""
    mp = pytest.MonkeyPatch()
    mp.setenv("CORSO_FILIGRANA_SEGRETO", SEGRETO)
    cfg = config_beta()
    imp = F.impostazioni(cfg)
    indici = R.costruisci_indici(cfg, imp, cfg.lingue(), AMBIENTE)
    with pytest.MonkeyPatch.context() as solo_inviti:
        FA.ids_fissati(solo_inviti, SEME_INVITI)
        app, persone = FA.server_filigrana(tmp_path_factory.mktemp("server"), "beta", EMAIL, mp)
    INVITI[:] = [invito for _, invito, _ in persone]
    codici = {invito: (email, codice) for email, invito, codice in persone}
    basi = {p.id: "/api" for p in app.state.catalogo.corso.pillole()}
    basi.update({p.id: "/api/officina" for p in app.state.catalogo_officina.corso.pillole()})
    campi = imp.campi("pillola")
    ricevuti: dict[str, dict[str, dict[str, list[str]]]] = {l: {} for l in SCHEDE}
    scelte = {}
    for lingua, quante in SCHEDE.items():
        ricche = sorted((n, pid) for pid, n in indici[lingua].punti_per_origine.items() if "/" not in pid)[-quante:]
        scelte[lingua] = [pid for _, pid in ricche]
    for invito in INVITI:
        c = FA.entra(app, *codici[invito])
        for lingua, pillole in scelte.items():
            for pid in pillole:
                r = c.get(f"{basi[pid]}/pillole/{pid}", params={"lingua": lingua})
                assert r.status_code == 200, r.text[:200]
                ricevuti[lingua].setdefault(invito, {})[pid] = F.testi_dei_campi(r.json(), campi)
    yield {"cfg": cfg, "imp": imp, "indici": indici, "ricevuti": ricevuti, "scelte": scelte}
    mp.undo()


def cerca(mondo, estratto: str, lingua: str | None = None) -> dict:
    return R.rintraccia(mondo["cfg"], estratto, INVITI, lingua, AMBIENTE, mondo["indici"])


def pagina(testi: list[str]) -> str:
    """Il testo come lo copia una persona dalla pagina: un paragrafo per riga."""
    return "\n".join(testi)


def test_venti_inviti_ritrovati_da_una_scheda_intera_ricca_di_punti(mondo):
    """Una scheda ricca (almeno 12 punti) basta da sola: 20 inviti su 20, attribuzione FORTE, mai un invito sbagliato."""
    for lingua in SCHEDE:
        pid = mondo["scelte"][lingua][-1]
        assert mondo["indici"][lingua].punti_per_origine[pid] >= 12
        for invito in INVITI:
            esito = cerca(mondo, pagina(mondo["ricevuti"][lingua][invito][pid]), lingua)
            assert esito["verdetto"] == "FORTE" and esito["invito"] == invito, (lingua, pid, invito, esito["motivo"])
            assert esito["classifica"][0]["discordi"] == 0 and esito["origini"] == [pid]


def test_venti_inviti_ritrovati_da_estratti_di_lunghezze_diverse_mai_uno_sbagliato(mondo):
    """Finestre di 150, 300, 600 e 1200 parole prese a caso da cio' che ogni invito ha ricevuto (schede in fila, come in
    una copia di piu' pagine; sono le schede piu' ricche di punti). Mai un'attribuzione sbagliata, di nessun tipo; dalla
    lunghezza di SEMPRE_FORTE_DA in su sempre FORTE. La misura su tutto il corso sta nel rapporto PROTEZIONI_P5.md."""
    rnd = random.Random(20261123)
    esiti = {}
    for lingua in SCHEDE:
        for parole_n in (150, 300, 600, 1200):
            forti = deboli = nessuna = 0
            for invito in INVITI:
                tutto = pagina([t for pid in mondo["scelte"][lingua] for t in mondo["ricevuti"][lingua][invito][pid]])
                pezzi = re.findall(r"\S+\s*", tutto)
                inizio = rnd.randrange(0, max(1, len(pezzi) - parole_n))
                esito = cerca(mondo, "".join(pezzi[inizio:inizio + parole_n]), lingua)
                if esito["invito"] is not None:
                    assert esito["invito"] == invito, (lingua, parole_n, invito, esito)
                forti += esito["verdetto"] == "FORTE"
                deboli += esito["verdetto"] == "DEBOLE"
                nessuna += esito["verdetto"] == "NESSUNA"
            esiti[(lingua, parole_n)] = (forti, deboli, nessuna)
    print("\n(lingua, parole): (FORTE, DEBOLE, NESSUNA) su 20 inviti ->", esiti)
    for lingua, basta in SEMPRE_FORTE_DA.items():
        for parole_n in (600, 1200):
            if parole_n >= basta:
                assert esiti[(lingua, parole_n)][0] == len(INVITI), esiti
        assert esiti[(lingua, 1200)][0] >= esiti[(lingua, 300)][0] >= esiti[(lingua, 150)][0], esiti


def ribatti(testo: str, modo: str) -> str:
    if modo == "maiuscole":
        return testo.upper()
    if modo == "minuscole":
        return testo.lower()
    if modo == "una_riga":
        return " ".join(testo.split())
    if modo == "a_capo_ogni_4_parole":
        p = testo.split()
        return "\n".join("   ".join(p[i:i + 4]) for i in range(0, len(p), 4))
    if modo == "senza_punteggiatura":
        return re.sub(r"[^\w\s]", " ", testo.replace("'", " ").replace("’", " "))
    if modo == "apostrofi_tipografici":
        return testo.replace("'", "’").replace("«", "\"").replace("»", "\"")
    if modo == "accenti_scomposti":
        return unicodedata.normalize("NFD", testo)
    if modo == "tabulazioni":
        return re.sub(r"\s+", "\t", testo)
    raise AssertionError(modo)


@pytest.mark.parametrize("modo", ["maiuscole", "minuscole", "una_riga", "a_capo_ogni_4_parole", "senza_punteggiatura",
                                  "apostrofi_tipografici", "accenti_scomposti", "tabulazioni"])
def test_la_ribattitura_non_cancella_la_filigrana(mondo, modo):
    """Maiuscole, spazi, a capo, punteggiatura: l'esito e' lo stesso del testo copiato pari pari (stessi punti letti)."""
    for lingua in SCHEDE:
        pid = mondo["scelte"][lingua][-1]
        for invito in INVITI[::4]:
            originale = pagina(mondo["ricevuti"][lingua][invito][pid])
            pulito, ribattuto = cerca(mondo, originale, lingua), cerca(mondo, ribatti(originale, modo), lingua)
            assert ribattuto["verdetto"] == "FORTE" and ribattuto["invito"] == invito, (modo, lingua, ribattuto["motivo"])
            assert ribattuto["punti"] == pulito["punti"], (modo, lingua)
            assert ribattuto["classifica"] == pulito["classifica"]


def test_la_lingua_si_riconosce_da_sola(mondo):
    for lingua in SCHEDE:
        pid = mondo["scelte"][lingua][-1]
        esito = cerca(mondo, pagina(mondo["ricevuti"][lingua][INVITI[7]][pid]))
        assert esito["lingua"] == lingua and esito["invito"] == INVITI[7]


def test_estratto_troppo_corto_o_estraneo_non_indica_nessuno(mondo):
    imp = mondo["imp"]
    testi = mondo["ricevuti"]["it"][INVITI[3]][mondo["scelte"]["it"][-1]]
    corto = next(t for t in testi if 0 < len(mondo["indici"]["it"].riconosci(t)["letti"]) < imp.punti_minimi_attribuzione)
    esito = cerca(mondo, corto, "it")
    assert esito["verdetto"] == "NESSUNA" and esito["invito"] is None and "ne servono almeno" in esito["motivo"]
    estraneo = "Nel mezzo del cammin di nostra vita mi ritrovai per una selva oscura, quindi solo per esempio. " * 5
    esito = cerca(mondo, estraneo, "it")
    assert esito["verdetto"] == "NESSUNA" and esito["punti"] == 0 and esito["conteggi"]["sconosciute"] > 0
    assert cerca(mondo, "", "it")["verdetto"] == "NESSUNA"


def test_chi_non_e_nell_elenco_non_fa_accusare_un_altro(mondo):
    """Estratto di un invito che NON sta nell'elenco confrontato: nessuna attribuzione FORTE a un innocente."""
    for lingua in SCHEDE:
        pid = mondo["scelte"][lingua][-1]
        for assente in INVITI[:6]:
            altri = [i for i in INVITI if i != assente]
            estratto = pagina(mondo["ricevuti"][lingua][assente][pid])
            esito = R.rintraccia(mondo["cfg"], estratto, altri, lingua, AMBIENTE, mondo["indici"])
            assert esito["verdetto"] != "FORTE", (lingua, assente, esito["motivo"])


def test_copia_ritoccata_in_pochi_punti_si_ritrova_lo_stesso(mondo):
    """Chi copia e cambia a mano due parole variabili non sposta l'attribuzione: restano i punti concordi."""
    indice = mondo["indici"]["it"]
    fil = indice.fil
    for invito in INVITI[:5]:
        testi = [t for pid in mondo["scelte"]["it"][-2:] for t in mondo["ricevuti"]["it"][invito][pid]]
        ritocchi = 0
        for n, t in enumerate(testi):
            veri = [o for o in fil.occorrenze(t, "it") if o.chiave() in indice.candidate and indice.candidate[o.chiave()]]
            if veri and ritocchi < 2:
                o = veri[0]
                altra = next(i for i in indice.candidate[o.chiave()] if i != o.forma)
                testi[n] = t[:o.inizio] + fil.lingue["it"].gruppi[o.gruppo].forme[altra] + t[o.fine:]
                ritocchi += 1
        esito = cerca(mondo, pagina(testi), "it")
        assert ritocchi == 2
        assert esito["invito"] == invito and esito["verdetto"] == "FORTE", esito["motivo"]
        assert esito["classifica"][0]["discordi"] == 2


def attesa(indice, invito: str, chiave) -> int:
    return indice.fil.forma_attesa(invito, indice.lingua, chiave, indice.candidate[chiave])


def test_parita_pochi_punti_e_nessun_invito(mondo):
    indice, imp = mondo["indici"]["it"], mondo["imp"]
    chiavi = [k for g in ("per_esempio", "cioe", "quindi") for k in list(indice.voci[g])[:4] if indice.candidate[k]]
    sei = chiavi[:6]
    # parita' vera: due inviti a cui spettano le stesse forme nei sei punti letti -> nessuno dei due viene indicato
    coppia = next((a, b) for a in range(60) for b in range(a + 1, 60)
                  if all(attesa(indice, f"p{a}", k) == attesa(indice, f"p{b}", k) for k in sei))
    letti = {k: attesa(indice, f"p{coppia[0]}", k) for k in sei}
    esito = indice.classifica(letti, [f"p{coppia[0]}", f"p{coppia[1]}"], imp)
    assert esito["verdetto"] == "NESSUNA" and "parita'" in esito["motivo"] and esito["invito"] is None
    # un solo invito in testa con sei punti: DEBOLE (indizio, non prova), mai FORTE
    altri = [f"q{i}" for i in range(200) if not all(attesa(indice, f"q{i}", k) == letti[k] for k in sei)][:19]
    esito = indice.classifica(letti, [f"p{coppia[0]}"] + altri, imp)
    assert esito["verdetto"] == "DEBOLE" and esito["invito"] == f"p{coppia[0]}"
    assert esito["probabilita_caso"] > imp.probabilita_caso_massima and "estratto piu' lungo" in esito["motivo"]
    # nessun invito da confrontare; meno punti del minimo
    assert indice.classifica(letti, [], imp)["motivo"] == "nessun invito da confrontare"
    pochi = dict(list(letti.items())[:imp.punti_minimi_attribuzione - 1])
    assert indice.classifica(pochi, ["a", "b"], imp)["verdetto"] == "NESSUNA"


def test_punto_ripetuto_con_forme_diverse_e_forma_non_prevista_si_scartano(mondo):
    indice = mondo["indici"]["it"]
    fil = indice.fil
    pid = mondo["scelte"]["it"][-1]
    testo = next(t for t in mondo["ricevuti"]["it"][INVITI[0]][pid] if indice.riconosci(t)["letti"])
    o = next(o for o in fil.occorrenze(testo, "it") if o.chiave() in indice.riconosci(testo)["letti"])
    forme = fil.lingue["it"].gruppi[o.gruppo].forme
    altra = next(i for i in indice.candidate[o.chiave()] if i != o.forma)
    letto = indice.riconosci(testo + "\n\n" + testo[:o.inizio] + forme[altra] + testo[o.fine:])
    assert letto["conteggi"]["contraddette"] >= 1 and o.chiave() not in letto["letti"]


def test_forma_che_il_server_non_da_mai_e_contesti_incerti_non_contano(mondo):
    """Indice piccolo scritto nel test: una forma piu' lunga di quella dell'autore non e' mai servita (se compare e'
    stata riscritta a mano: il punto non conta); lo stesso contesto con forme di lunghezza diversa e' incerto."""
    vera = mondo["indici"]["it"].fil
    tab = vera.tabella.model_dump(by_alias=True)
    tab["lingue"] = {"it": [{"id": "subito", "forme": ["subito", "immediatamente", "all istante"], "sorgenti": ["subito", "all istante"],
                             "attivo": True, "condizioni": {}, "esempio": "x", "_why": "prova"}]}
    fil = F.Filigrana(F.FileVarianti.model_validate(tab), "prova", SEGRETO.encode(), {})
    indice = F.Indice(fil, "it", iter([("A", "Parti subito dal primo passo del corso."),
                                       ("B", "Qui torna subito alla riga di prima."),
                                       ("C", "Qui torna all istante alla riga di prima.")]), 3)
    assert indice.riconosci("parti immediatamente dal primo passo")["letti"] != {}
    letto = indice.riconosci("parti all istante dal primo passo")
    assert letto["letti"] == {} and letto["conteggi"]["forma_non_prevista"] == 1
    letto = indice.riconosci("qui torna subito alla riga di prima")
    assert letto["letti"] == {} and letto["conteggi"]["ambigue"] == 1
    assert indice.riconosci("subito dal")["conteggi"]["contesto_corto"] == 1


def test_coda_per_caso():
    assert F.coda_per_caso([0.5] * 10, 10) == pytest.approx(1 / 1024)
    assert F.coda_per_caso([0.5] * 10, 0) == pytest.approx(1.0)
    assert F.coda_per_caso([0.5, 1 / 3], 2) == pytest.approx(1 / 6)
    assert F.coda_per_caso([], 0) == 1.0


def test_file_degli_inviti_nei_formati_previsti(mondo):
    imp = mondo["imp"]
    assert F.leggi_inviti("a\n# commento\n\n b \n", imp) == ["a", "b"]
    assert F.leggi_inviti('["a", "b"]', imp) == ["a", "b"]
    assert F.leggi_inviti('[{"id": "a", "email": "x"}, {"id": 7}]', imp) == ["a", "7"]
    assert F.leggi_inviti('{"inviti": [{"id": "a"}]}', imp) == ["a"]
    for sbagliato, atteso in (('{"altro": []}', "manca la chiave «inviti»"), ('[{"email": "x"}]', "campo «id»"),
                              ('"a"', "atteso un elenco"), ("a\na", "ripetuti"), ("", "nessun identificativo")):
        with pytest.raises(ErroreConfigurazione, match=atteso):
            F.leggi_inviti(sbagliato, imp)


def test_riga_di_comando(mondo, tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("CORSO_FILIGRANA_SEGRETO", SEGRETO)
    cfg_file = tmp_path / "piattaforma.json"
    dati = json.loads(FILE_CONFIG.read_text(encoding="utf-8"))
    dati["protezioni"]["profilo"] = "beta"
    cfg_file.write_text(json.dumps(dati, ensure_ascii=False), encoding="utf-8")
    pid = mondo["scelte"]["it"][-1]
    estratto = tmp_path / "estratto.txt"
    estratto.write_text(pagina(mondo["ricevuti"]["it"][INVITI[9]][pid]), encoding="utf-8")
    inviti = tmp_path / "inviti.json"
    inviti.write_text(json.dumps([{"id": i} for i in INVITI]), encoding="utf-8")
    assert R.main(["--estratto", str(estratto), "--inviti", str(inviti), "--config", str(cfg_file)]) == 0
    uscita = capsys.readouterr().out
    assert f"VERDETTO: FORTE → {INVITI[9]}" in uscita and "impronta" in uscita and pid in uscita
    assert R.main(["--estratto", str(estratto), "--inviti", str(inviti), "--config", str(cfg_file), "--json", "--lingua", "it"]) == 0
    assert json.loads(capsys.readouterr().out)["invito"] == INVITI[9]
    poco = tmp_path / "poco.txt"
    poco.write_text("quindi niente", encoding="utf-8")
    assert R.main(["--estratto", str(poco), "--inviti", str(inviti), "--config", str(cfg_file)]) == 1
    assert "VERDETTO: NESSUNA" in capsys.readouterr().out
    monkeypatch.delenv("CORSO_FILIGRANA_SEGRETO")
    assert R.main(["--estratto", str(estratto), "--inviti", str(inviti), "--config", str(cfg_file)]) == 2
    assert "CORSO_FILIGRANA_SEGRETO" in capsys.readouterr().err
    monkeypatch.setenv("CORSO_FILIGRANA_SEGRETO", SEGRETO)
    assert R.main(["--estratto", str(tmp_path / "manca.txt"), "--inviti", str(inviti), "--config", str(cfg_file)]) == 2
