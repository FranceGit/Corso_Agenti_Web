"""Contenuti dell'Officina, cantiere OFFICINA-V3 (pacchetto A).

1. Cornice (dati/officina/cornice_officina.json): stesse unità e pillole del corso, nello stesso ordine; testi IT ed EN
   pieni; limiti di parole letti da _regole; consegna che cita l'esercizio dell'unità (officina.esercizi_per_unita);
   pezzo del progetto che cita la tappa DERIVATA dai prerequisiti delle pillole dell'unità finale (calcolata qui).
2. Esercizio citato in ogni lezione dell'Officina, nei passi (non nel riassunto), in IT ed EN; ogni titolo d'esercizio
   citato fra «» o come «Esercizio N · titolo» è quello del catalogo degli esercizi.
3. Cast (dati/officina/cast_officina.json): un solo lead d'esempio, nomi e cognomi unici, descrizioni brevi, ogni
   personaggio usato in lezioni o domande, nessun nome vietato nei contenuti e nel materiale.
I file letti vengono dalla config (officina.*): nessun percorso scritto qui oltre alle cartelle da scandire per i nomi
vietati, elencate dal piano (PIANO_IMPLEMENTAZIONE_v01 §3 A4.4).
"""
from __future__ import annotations

import importlib
import json
import re

import pytest

from corso.config import RADICE_PROGETTO as RADICE
from tests.conftest import FILE_CONFIG

LINGUE = ("it", "en")
RUOLI_CAST = {"lead_esempio", "lead", "collega", "cliente"}
PAROLE_MASSIME_DESCRIZIONE_CAST = 15  # PIANO §3 A4.3 (CAP03 R20: solo i tratti utili alle scene)
# cartelle dove nessun nome vietato può comparire (PIANO §3 A4.4); file di testo scanditi
CARTELLE_NOMI_VIETATI = ["dati/officina", "webapp/animazioni", "strumenti/domande_autori",
                         "esercizi/officina/materiale", "codespaces_modello"]
ESTENSIONI_TESTO = {".json", ".js", ".mjs", ".py", ".md", ".csv", ".txt", ".yml", ".yaml", ".toml", ".cfg", ".ini",
                    ".html", ".css", ".sh", ".ps1", ".jsonl", ".example", ""}
# parole che introducono l'esercizio nelle due lingue (per la prova A2 e per l'allineamento dei titoli)
PAROLA_ESERCIZIO = {"it": "esercizio", "en": "exercise"}
PREFISSO_TITOLO = {"it": "Officina", "en": "Workshop"}
# citazioni fra «» dopo «esercizio N» che NON sono titoli (codice citato nella frase), con il motivo
CITAZIONI_NON_TITOLO = {
    ("pila_strati", "COPY . ."): "riga del Dockerfile dell'esercizio 7 citata come codice, non come titolo",
}


# ------------------------------------------------------------------ dati


def _json(rel: str):
    return json.loads((RADICE / rel).read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def cfg_officina() -> dict:
    return json.loads(FILE_CONFIG.read_text(encoding="utf-8"))["officina"]


@pytest.fixture(scope="module")
def corso(cfg_officina) -> dict:
    return _json(cfg_officina["file_corso"])


@pytest.fixture(scope="module")
def cornice(cfg_officina) -> dict:
    return _json(cfg_officina["file_cornice"])


@pytest.fixture(scope="module")
def cast(cfg_officina) -> dict:
    return _json(cfg_officina["file_cast"])


@pytest.fixture(scope="module")
def lezioni(cfg_officina) -> dict[str, dict]:
    """componente -> lezione."""
    cartella = RADICE / cfg_officina["cartella_lezioni"]
    return {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in sorted(cartella.glob("*.json"))}


@pytest.fixture(scope="module")
def titoli_esercizi() -> dict[int, dict]:
    out = {}
    for f in sorted((RADICE / "esercizi" / "catalogo").glob("e[0-9][0-9]_*.py")):
        es = importlib.import_module(f"esercizi.catalogo.{f.stem}").ESERCIZIO
        out[es.numero] = es.titolo
    return out


def _parole(t: str) -> int:
    return len(t.split())


def _stringhe(o):
    if isinstance(o, dict):
        for v in o.values():
            yield from _stringhe(v)
    elif isinstance(o, list):
        for v in o:
            yield from _stringhe(v)
    elif isinstance(o, str):
        yield o


def _tappe_derivate(corso: dict, finale: str) -> dict[str, int]:
    """unità -> numero della prima tappa del progetto finale che usa una sua pillola come prerequisito (tappe = pillole
    dell'unità finale con prerequisiti in altre unità, LOTTO 3)."""
    modulo_di = {p["id"]: m["id"] for m in corso["moduli"] for p in m["pillole"]}
    tappa_di: dict[str, int] = {}
    m_fin = next(m for m in corso["moduli"] if m["id"] == finale)
    di_tappa = [p for p in m_fin["pillole"] if any(modulo_di[pre] != finale for pre in p["prerequisiti"])]
    for numero, p in enumerate(di_tappa, start=1):
        for pre in p["prerequisiti"]:
            u = modulo_di[pre]
            if u != finale:
                tappa_di.setdefault(u, numero)
    return tappa_di


# ------------------------------------------------------------------ 1. cornice


def test_cornice_chiavi_esatte(cornice):
    assert set(cornice) == {"_why", "versione_schema", "_regole", "livello", "unita"}
    assert cornice["versione_schema"] == 1
    assert set(cornice["livello"]) == {"promessa", "come_si_lavora"}
    for u in cornice["unita"]:
        assert set(u) == {"id", "promessa", "gancio", "consegna", "pezzo_progetto", "pillole"}, u["id"]
        for p in u["pillole"]:
            assert set(p) == {"id", "gancio"}, p["id"]


def test_cornice_stesse_unita_e_pillole_del_corso(cornice, corso):
    assert [u["id"] for u in cornice["unita"]] == [m["id"] for m in corso["moduli"]]
    for u, m in zip(cornice["unita"], corso["moduli"]):
        assert [p["id"] for p in u["pillole"]] == [p["id"] for p in m["pillole"]], u["id"]


def _testi_cornice(cornice):
    """(dove, tipo di limite, testo {it, en}) per ogni testo della cornice."""
    liv = cornice["livello"]
    yield "livello.promessa", "promessa", liv["promessa"]
    for i, v in enumerate(liv["come_si_lavora"]):
        yield f"livello.come_si_lavora[{i}]", "voce_come_si_lavora", v
    for u in cornice["unita"]:
        for chiave in ("promessa", "gancio", "consegna", "pezzo_progetto"):
            if u[chiave] is not None:
                yield f"{u['id']}.{chiave}", chiave, u[chiave]
        for p in u["pillole"]:
            yield f"{p['id']}.gancio", "gancio_pillola", p["gancio"]


def test_cornice_testi_pieni_e_nei_limiti(cornice):
    limiti = cornice["_regole"]["parole_massime"]
    voci = list(_testi_cornice(cornice))
    # consegna e pezzo_progetto possono essere null (O0 senza esercizio numerato; unita' finale senza pezzo): li
    # controllano test_consegna_cita_l_esercizio_dell_unita e test_pezzo_progetto_nullo_...
    assert len(voci) == 1 + len(cornice["livello"]["come_si_lavora"]) + sum(
        2 + (u["consegna"] is not None) + (u["pezzo_progetto"] is not None) + len(u["pillole"]) for u in cornice["unita"])
    for dove, tipo, testo in voci:
        assert set(testo) == set(LINGUE), dove
        for lingua in LINGUE:
            assert isinstance(testo[lingua], str) and testo[lingua].strip(), f"{dove}.{lingua} vuoto"
        n = _parole(testo["it"])
        assert n <= limiti[tipo], f"{dove}: {n} parole IT, limite {tipo} = {limiti[tipo]}"


def test_come_si_lavora_ha_da_4_a_6_voci(cornice):
    assert 4 <= len(cornice["livello"]["come_si_lavora"]) <= 6  # PIANO §3 A1.3


def test_ganci_di_pillola_sono_domande_o_situazioni_senza_numeri_calcolati(cornice, corso):
    """Il gancio prepara senza dare la soluzione: finisce con «?» o con una situazione (mai «:» finale);
    durata e conteggi non si scrivono (li calcola il server)."""
    durate = {str(p["durata_min"]) + " min" for m in corso["moduli"] for p in m["pillole"]}
    for u in cornice["unita"]:
        for p in u["pillole"]:
            for lingua in LINGUE:
                t = p["gancio"][lingua]
                assert not t.rstrip().endswith(":"), f"{p['id']}.{lingua}"
                assert not any(d in t for d in durate), f"{p['id']}.{lingua}: durata scritta nel testo"


def test_pezzo_progetto_nullo_solo_nell_unita_finale_e_tappa_derivata(cornice, corso, cfg_officina):
    finale = cfg_officina["unita_progetto_finale"]
    tappa_di = _tappe_derivate(corso, finale)
    parola = {"it": "tappa", "en": "stage"}
    per_unita = cfg_officina["esercizi_per_unita"]
    for u in cornice["unita"]:
        if u["id"] == finale:
            assert u["pezzo_progetto"] is None
            continue
        if per_unita[u["id"]] is None:
            # PILOTA: unita' senza esercizio numerato (O0): nessun pezzo e nessuna tappa che la usi
            assert u["pezzo_progetto"] is None, f"{u['id']}: unita' senza esercizio con un pezzo del progetto"
            assert u["id"] not in tappa_di, f"{u['id']}: unita' senza esercizio usata dalla tappa {tappa_di.get(u['id'])}"
            continue
        assert u["pezzo_progetto"] is not None, f"{u['id']}: manca il pezzo del progetto"
        assert u["id"] in tappa_di, f"{u['id']} non alimenta nessuna tappa del progetto finale: pezzo_progetto da rivedere"
        for lingua in LINGUE:
            citate = [int(x) for x in re.findall(rf"\b{parola[lingua]} (\d+)\b", u["pezzo_progetto"][lingua])]
            assert citate == [tappa_di[u["id"]]], (
                f"{u['id']}.pezzo_progetto.{lingua}: cita {citate}, la tappa derivata dai prerequisiti è {tappa_di[u['id']]}")


def test_consegna_cita_l_esercizio_dell_unita(cornice, cfg_officina, titoli_esercizi):
    per_unita = {k: v for k, v in cfg_officina["esercizi_per_unita"].items() if not k.startswith("_")}
    assert any(per_unita[u["id"]] is not None for u in cornice["unita"])
    for u in cornice["unita"]:
        n = per_unita[u["id"]]
        if n is None:  # PILOTA: unita' senza esercizio numerato (O0): consegna nulla, mai un testo
            assert u["consegna"] is None, f"{u['id']}: consegna senza esercizio"
            continue
        assert n in titoli_esercizi, f"{u['id']}: esercizio {n} assente dal catalogo"
        for lingua in LINGUE:
            atteso = f"{PAROLA_ESERCIZIO[lingua].capitalize()} {n}:"
            assert u["consegna"][lingua].startswith(atteso), f"{u['id']}.consegna.{lingua} deve iniziare con «{atteso}»"
            altri = {int(x) for x in re.findall(rf"\b{PAROLA_ESERCIZIO[lingua]} (\d+)", u["consegna"][lingua], re.I)}
            assert altri == {n}, f"{u['id']}.consegna.{lingua}: esercizi citati {altri}"


# ------------------------------------------------------------------ 2. esercizio citato nelle lezioni (A2) e titoli


def _testi_passi(lez: dict, lingua: str, id_riassunto: str) -> list[str]:
    out = []
    for s in lez["segmenti"]:
        if s["id"] == id_riassunto:
            continue
        out += [t[lingua] for t in s["narrazione"]]
        if s.get("prova"):
            out.append(s["prova"][lingua])
        if s.get("prova_tu"):  # forma in tre parti delle schede del pilota
            p = s["prova_tu"]
            out += [p["dove"][lingua], *(x[lingua] for x in p["fai"]), p["guarda"][lingua]]
    return out


def test_ogni_lezione_cita_il_suo_esercizio_nei_passi(lezioni, corso, cfg_officina):
    regole = json.loads(FILE_CONFIG.read_text(encoding="utf-8"))["regole_lezioni"]
    per_unita = cfg_officina["esercizi_per_unita"]
    unita_di = {p["id"]: m["id"] for m in corso["moduli"] for p in m["pillole"]}
    # PILOTA (decisione del 23/11/2026, giro 3 dello studente simulato): il percorso di NUCLEO delle schede riscritte
    # (regole pilota_v1) non propone l'esercizio numerato: si fa l'esercizio guidato nel portale. Quelle schede non lo
    # citano; tutte le altre lezioni (approfondimenti e moduli non riscritti) continuano a citarlo.
    nucleo_pilota = {p["id"] for m in corso["moduli"] for p in m["pillole"]
                     if p.get("regole") == "pilota_v1" and p.get("fascia") == "nucleo"}
    assert nucleo_pilota
    assert len(lezioni) == len(unita_di)
    for comp, lez in lezioni.items():
        n = None if lez["pillola"] in nucleo_pilota else per_unita[unita_di[lez["pillola"]]]
        for lingua in LINGUE:
            testo = " ".join(_testi_passi(lez, lingua, regole["id_segmento_riassunto"]))
            if n is None:  # PILOTA: unita' senza esercizio numerato (O0) o scheda di nucleo riscritta: nessun esercizio citato
                assert not re.search(rf"\b{PAROLA_ESERCIZIO[lingua]} \d+\b", testo, re.I), f"{comp} [{lingua}]: cita un esercizio"
                continue
            assert re.search(rf"\b{PAROLA_ESERCIZIO[lingua]} {n}\b", testo, re.I), (
                f"{comp} ({lez['pillola']}) [{lingua}]: nessun «{PAROLA_ESERCIZIO[lingua]} {n}» nei passi")


def test_lezioni_entro_il_limite_di_parole_in_entrambe_le_lingue(lezioni):
    """tests/test_lezioni_officina.py conta solo l'italiano; la regola di France vale per lingua (KT §5)."""
    massimo = json.loads(FILE_CONFIG.read_text(encoding="utf-8"))["regole_lezioni"]["parole_massime_lezione"]
    for comp, lez in lezioni.items():
        for lingua in LINGUE:
            n = sum(_parole(t[lingua]) for s in lez["segmenti"] for t in s["narrazione"])
            n += sum(_parole(s["prova"][lingua]) for s in lez["segmenti"] if s.get("prova"))
            n += sum(_parole(x[lingua]) for s in lez["segmenti"] if s.get("prova_tu")
                     for x in (s["prova_tu"]["dove"], *s["prova_tu"]["fai"], s["prova_tu"]["guarda"]))
            assert n <= massimo, f"{comp} [{lingua}]: {n} parole, oltre le {massimo}"


def _forme_titolo(titolo: dict, lingua: str) -> tuple[str, str]:
    """Titolo pieno («Officina O5 · …») e forma breve senza il prefisso dell'unità."""
    pieno = titolo[lingua]
    breve = pieno.split(" · ", 1)[1] if pieno.startswith(PREFISSO_TITOLO[lingua]) and " · " in pieno else pieno
    return pieno, breve


def _titolo_coerente(citato: str, titolo: dict, lingua: str) -> bool:
    return citato in _forme_titolo(titolo, lingua)


def test_titoli_degli_esercizi_citati_sono_quelli_del_catalogo(lezioni, titoli_esercizi, cfg_officina):
    files = {f"lezione {c}": (c, d) for c, d in lezioni.items()}
    for f in sorted((RADICE / "strumenti" / "domande_autori").glob("lotto_o*.json")):
        files[f"lotto {f.name}"] = (f.stem, json.loads(f.read_text(encoding="utf-8")))
    files["cornice"] = ("cornice", _json(cfg_officina["file_cornice"]))
    errori = []
    for dove, (chiave, dati) in files.items():
        for s in _stringhe(dati):
            for lingua in LINGUE:
                parola = PAROLA_ESERCIZIO[lingua]
                for m in re.finditer(rf"\b{parola} (\d+) «([^»]+)»", s, re.I):
                    n, citato = int(m.group(1)), m.group(2)
                    if (chiave, citato) in CITAZIONI_NON_TITOLO or n not in titoli_esercizi:
                        continue
                    if not _titolo_coerente(citato, titoli_esercizi[n], lingua):
                        errori.append(f"{dove}: {parola} {n} «{citato}» ≠ «{titoli_esercizi[n][lingua]}»")
                for m in re.finditer(rf"\b{parola} (\d+) · (.+)$", s, re.I):
                    n, resto = int(m.group(1)), m.group(2)
                    if n in titoli_esercizi and not any(resto == t or resto.startswith(t + " · ")
                                                        for t in _forme_titolo(titoli_esercizi[n], lingua)):
                        errori.append(f"{dove}: {parola} {n} · «{resto}» ≠ «{titoli_esercizi[n][lingua]}»")
    assert not errori, "\n".join(errori)


# ------------------------------------------------------------------ 3. cast (A4)


def test_cast_struttura_ruoli_e_un_solo_lead_d_esempio(cast):
    assert set(cast) == {"_why", "personaggi", "nomi_vietati"}
    for p in cast["personaggi"]:
        assert set(p) == {"nome", "ruolo", "descrizione"}, p
        assert p["ruolo"] in RUOLI_CAST, p
        for lingua in LINGUE:
            d = p["descrizione"][lingua]
            assert d.strip(), f"{p['nome']}: descrizione {lingua} vuota"
            assert _parole(d) <= PAROLE_MASSIME_DESCRIZIONE_CAST, f"{p['nome']}: descrizione {lingua} di {_parole(d)} parole"
    assert [p["nome"] for p in cast["personaggi"] if p["ruolo"] == "lead_esempio"] == ["Sofia Bianchi"]


def test_cast_nomi_e_cognomi_unici(cast):
    nomi = [p["nome"] for p in cast["personaggi"]]
    assert len(nomi) == len(set(nomi)), "nome ripetuto nel cast"
    cognomi = [n.split()[-1] for n in nomi if len(n.split()) > 1]
    doppi = {c for c in cognomi if cognomi.count(c) > 1}
    assert not doppi, f"cognomi condivisi da personaggi diversi: {doppi}"
    assert not set(nomi) & set(cast["nomi_vietati"])


def _testo_lezioni_e_domande(lezioni, corso) -> str:
    parti = [s for lez in lezioni.values() for s in _stringhe(lez)]
    parti += [s for m in corso["moduli"] for p in m["pillole"] for s in _stringhe(p.get("domande", []))]
    for f in sorted((RADICE / "strumenti" / "domande_autori").glob("lotto_o*.json")):
        parti += list(_stringhe(json.loads(f.read_text(encoding="utf-8"))))
    return "\n".join(parti)


def test_ogni_personaggio_compare_in_lezioni_o_domande(cast, lezioni, corso):
    """Nome completo, oppure la forma breve «Nome I.» usata nelle tabelle delle scene."""
    testo = _testo_lezioni_e_domande(lezioni, corso)
    for p in cast["personaggi"]:
        parti = p["nome"].split()
        forme = [p["nome"]] + ([f"{parti[0]} {parti[-1][0]}."] if len(parti) > 1 else [])
        assert any(re.search(rf"(?<!\w){re.escape(f)}(?!\w)", testo) for f in forme), f"{p['nome']} mai usato"


def test_cognomi_del_cast_non_usati_con_un_altro_nome(cast, lezioni, corso):
    """Un cognome del cast accanto a un nome di battesimo diverso è un personaggio non dichiarato (es. «Marco Bianchi»)."""
    testo = _testo_lezioni_e_domande(lezioni, corso)
    for p in cast["personaggi"]:
        parti = p["nome"].split()
        if len(parti) < 2:
            continue
        for m in re.finditer(rf"\b([A-Z][a-zà-ù]+) {re.escape(parti[-1])}\b", testo):
            assert m.group(1) == parti[0], f"«{m.group(0)}»: cognome di {p['nome']} usato con un altro nome"


def test_nessun_nome_vietato_nei_contenuti_e_nel_materiale(cast, cfg_officina):
    vietati = cast["nomi_vietati"]
    file_cast = (RADICE / cfg_officina["file_cast"]).resolve()  # l'elenco dei vietati sta lì, per definizione
    assert vietati
    trovati = []
    for rel in CARTELLE_NOMI_VIETATI:
        for f in sorted((RADICE / rel).rglob("*")):
            if (not f.is_file() or f.suffix.lower() not in ESTENSIONI_TESTO or "__pycache__" in f.parts
                    or f.resolve() == file_cast):
                continue
            testo = f.read_text(encoding="utf-8", errors="replace")
            trovati += [f"{f.relative_to(RADICE)}: {n}" for n in vietati if n in testo]
    assert not trovati, "\n".join(trovati)
