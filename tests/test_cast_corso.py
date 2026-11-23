"""Regola «un cognome = un solo personaggio in tutto il corso» (decisione di France del 22/11/2026, cantiere V4 A.3.4).

Nei testi del Livello 1 (lezioni, animazioni, domande, pillole, lotti, dati e schede degli esercizi 1-6) nessuna persona
o azienda porta il cognome di un personaggio del cast dell'Officina senza essere quel personaggio:
  * un cognome del cast, in qualunque maiuscola/minuscola («Neri», «NERI», «neri»), e' ammesso solo dentro il nome
    completo del personaggio («Nome Cognome», anche in maiuscolo); da solo («la Cognome Srl», sigla «Cognome») o con un
    altro nome («Altro Cognome», «altro COGNOME») e' un errore;
  * eccezione dichiarata in config (parole_comuni, con _why): una parola comune che coincide con un cognome del cast
    («rossi», «conti») scritta tutta in minuscolo non e' il cognome;
  * un identificativo derivato (nome.cognome@..., n.cognome) e' ammesso solo col nome del personaggio.
Tutti i dati vengono da file: cast da officina.file_cast (config/piattaforma.json); cognomi dei personaggi di una sola
parola, parole comuni, fonti del Livello 1 ed eccezioni (con _why) da config/regola_cast_corso.json. La prova fallisce se esamina zero
testi o se una fonte dichiarata non produce testi.
"""
from __future__ import annotations

import glob
import json
import re

import pytest

from corso.config import RADICE_PROGETTO as RADICE
from tests.conftest import FILE_CONFIG

FILE_REGOLA = RADICE / "config" / "regola_cast_corso.json"
# nei file di codice un «x.cognome» senza @ e' un accesso a proprieta' (es. r.rossi = numero di casi rossi): si
# controllano solo le email; struttura della prova, non un valore di contenuto
SUFFISSI_CODICE = (".js", ".mjs", ".py")


def _json(p):
    return json.loads(p.read_text(encoding="utf-8"))


def _stringhe(o):
    if isinstance(o, dict):
        for v in o.values():
            yield from _stringhe(v)
    elif isinstance(o, list):
        for v in o:
            yield from _stringhe(v)
    elif isinstance(o, str):
        yield o


@pytest.fixture(scope="module")
def piattaforma() -> dict:
    return _json(FILE_CONFIG)


@pytest.fixture(scope="module")
def regola() -> dict:
    return _json(FILE_REGOLA)


@pytest.fixture(scope="module")
def cognomi(piattaforma, regola) -> dict[str, str]:
    """cognome -> nome completo del personaggio (o il cognome stesso per i personaggi di una sola parola)."""
    cast = _json(RADICE / piattaforma["officina"]["file_cast"])
    singoli = {p["nome"] for p in cast["personaggi"] if len(p["nome"].split()) == 1}
    dichiarati = regola["nomi_solo_cognome"]["nomi"]
    estranei = set(dichiarati) - singoli
    assert not estranei, f"nomi_solo_cognome: {estranei} non sono personaggi del cast di una sola parola"
    out = {p["nome"].split()[-1]: p["nome"] for p in cast["personaggi"] if len(p["nome"].split()) > 1}
    out.update({n: n for n in dichiarati})
    assert out, "nessun cognome nel cast"
    return out


@pytest.fixture(scope="module")
def comuni(regola, cognomi) -> set[str]:
    """Parole comuni che coincidono con un cognome del cast: ignorate solo se scritte tutte in minuscolo."""
    parole = regola["parole_comuni"]["parole"]
    assert parole == [p.lower() for p in parole], f"parole_comuni: vanno scritte in minuscolo: {parole}"
    estranee = set(parole) - {c.lower() for c in cognomi}
    assert not estranee, f"parole_comuni: {estranee} non sono cognomi del cast (voce inutile)"
    return set(parole)


def _testi_per_fonte(piattaforma, regola) -> dict[str, list[tuple[str, str]]]:
    """fonte dichiarata -> [(file relativo, testo)] (una voce per stringa JSON o per riga di testo)."""
    pf = piattaforma["percorsi_file"]
    fonti: dict[str, list[tuple[str, str]]] = {}

    def da_file(f):
        rel = str(f.relative_to(RADICE))
        if f.suffix == ".json":
            return [(rel, s) for s in _stringhe(_json(f))]
        return [(rel, r) for r in f.read_text(encoding="utf-8").splitlines()]

    lezioni = sorted((RADICE / pf["cartella_lezioni"]).glob("*.json"))
    fonti["percorsi_file.cartella_lezioni"] = [t for f in lezioni for t in da_file(f)]
    animazioni = [RADICE / pf["cartella_animazioni"] / f"{_json(f)['componente']}.js" for f in lezioni]
    mancanti = [str(a) for a in animazioni if not a.is_file()]
    assert not mancanti, f"animazioni delle lezioni del Livello 1 mancanti: {mancanti}"
    fonti["percorsi_file.cartella_animazioni"] = [t for a in animazioni for t in da_file(a)]
    fonti["percorsi_file.corso"] = da_file(RADICE / pf["corso"])
    for schema in regola["fonti_livello1"]["glob"]:
        trovati = sorted(p for p in glob.glob(str(RADICE / schema)) if "__pycache__" not in p)
        fonti[schema] = [t for p in trovati for t in da_file(RADICE / p)]
    return fonti


@pytest.fixture(scope="module")
def testi(piattaforma, regola) -> list[tuple[str, str]]:
    fonti = _testi_per_fonte(piattaforma, regola)
    vuote = [k for k, v in fonti.items() if not v]
    assert not vuote, f"fonti del Livello 1 senza testi (percorso cambiato?): {vuote}"
    tutti = [t for v in fonti.values() for t in v]
    assert tutti, "zero testi esaminati"
    return tutti


def _comparse(testi, cognomi, comuni, usate_comuni: set | None = None) -> list[tuple[str, str, str]]:
    """(file, testo, comparsa) per ogni uso di un cognome del cast che non e' il personaggio stesso, in qualunque
    maiuscola/minuscola; una parola di `comuni` scritta tutta in minuscolo e' la parola comune, non il cognome."""
    out = []
    alt = "|".join(sorted(map(re.escape, cognomi), key=len, reverse=True))
    per_minuscolo = {c.lower(): c for c in cognomi}
    re_maiuscolo = re.compile(rf"(?<![\w@.])({alt})(?![\w])", re.IGNORECASE)
    re_derivato = re.compile(rf"\b([A-Za-z]+)\.({alt})(?=@|\b)", re.IGNORECASE)
    for rel, s in testi:
        for m in re_maiuscolo.finditer(s):
            if m.group(1) in comuni:
                if usate_comuni is not None:
                    usate_comuni.add(m.group(1))
                continue  # parola comune scritta tutta in minuscolo (regola in regola_cast_corso.json)
            pieno = cognomi[per_minuscolo[m.group(1).lower()]]
            if len(pieno.split()) == 1:
                # personaggio di solo cognome: da solo non si distingue da un omonimo («Altro Cognome», «lead Cognome»);
                # se nel Livello 1 e' davvero lui, va dichiarato fra le eccezioni
                out.append((rel, s, m.group(0)))
                continue
            inizio = m.end() - len(pieno)
            if inizio >= 0 and s[inizio:m.end()].lower() == pieno.lower() and (inizio == 0 or not s[inizio - 1].isalnum()):
                continue  # il nome completo del personaggio
            out.append((rel, s, m.group(0)))
        for m in re_derivato.finditer(s):
            if rel.endswith(SUFFISSI_CODICE) and not s[m.end():].startswith("@"):
                continue  # nel codice «r.rossi» e' una proprieta' (i casi rossi), non un identificativo di persona
            cognome = next(c for c in cognomi if c.lower() == m.group(2).lower())
            nome = cognomi[cognome].split()[0].lower()
            prefisso = m.group(1).lower()
            if len(cognomi[cognome].split()) > 1 and (prefisso == nome or prefisso == nome[0]):
                continue
            out.append((rel, s, m.group(0)))
    return out


def test_regola_cast_config_motivata(regola):
    for chiave in ("_why", ):
        assert regola[chiave].strip()
    for sezione in ("nomi_solo_cognome", "fonti_livello1", "eccezioni", "parole_comuni"):
        assert regola[sezione]["_why"].strip(), f"{sezione}: _why vuoto"
    for e in regola["eccezioni"]["voci"]:
        assert set(e) == {"file", "frammento", "_why"} and e["_why"].strip(), e


def test_nessun_cognome_del_cast_nel_livello1_fuori_dal_suo_personaggio(testi, cognomi, comuni, regola):
    eccezioni = regola["eccezioni"]["voci"]
    usate = set()
    errori = []
    usate_comuni: set[str] = set()
    for rel, s, comparsa in _comparse(testi, cognomi, comuni, usate_comuni):
        scusa = next((i for i, e in enumerate(eccezioni)
                      if e["file"] == rel and e["frammento"] in s and comparsa in e["frammento"]), None)
        if scusa is None:
            errori.append(f"{rel}: «{comparsa}» in «{s.strip()[:120]}»")
        else:
            usate.add(scusa)
    assert not errori, "cognomi del cast usati nel Livello 1 da chi non e' quel personaggio:\n" + "\n".join(errori)
    inutili = [eccezioni[i] for i in range(len(eccezioni)) if i not in usate]
    assert not inutili, f"eccezioni che non servono piu' (da togliere da {FILE_REGOLA.name}): {inutili}"
    parole_inutili = comuni - usate_comuni
    assert not parole_inutili, f"parole_comuni che non compaiono piu' (da togliere da {FILE_REGOLA.name}): {parole_inutili}"


def test_la_prova_riconosce_le_violazioni(cognomi, comuni):
    """La regola deve vedere un cognome del cast con un altro nome, da solo, in un'email e in qualunque
    maiuscola/minuscola (anche «giulia COGNOME» come in un modulo scritto male); il nome completo del personaggio,
    anche in maiuscolo, resta ammesso (testi costruiti dal cast)."""
    cognome, pieno = next((c, p) for c, p in cognomi.items() if len(p.split()) > 1)
    altro_nome = "Zeno" if not pieno.startswith("Zeno ") else "Ugo"
    finti = [("x", f"Scrivi a {altro_nome} {cognome}"), ("x", f"Offerta per la {cognome} Srl"),
             ("x", f"{altro_nome.lower()}.{cognome.lower()}@esempio.local"), ("x", f"Bozza per {pieno}"),
             ("x", f"Nome nel modulo: {altro_nome.lower()} {cognome.upper()}"), ("x", f"Bozza per {pieno.upper()}")]
    trovate = [c for _, _, c in _comparse(finti, cognomi, comuni)]
    assert trovate == [cognome, cognome, f"{altro_nome.lower()}.{cognome.lower()}", cognome.upper()], trovate


def test_parole_comuni_ignorate_solo_in_minuscolo(cognomi, comuni):
    """Una parola comune (es. un aggettivo) scritta in minuscolo non e' un cognome; con una maiuscola si'.
    Gli identificativi derivati (nome.cognome@) si controllano sempre."""
    if not comuni:
        pytest.skip("nessuna parola comune dichiarata in regola_cast_corso.json")
    parola = sorted(comuni)[0]
    cognome = next(c for c in cognomi if c.lower() == parola)
    finti = [("x", f"tre casi {parola} su dieci"), ("x", f"Scrivi a Zeno {parola.upper()}"),
             ("x", f"zeno.{parola}@esempio.local")]
    trovate = [c for _, _, c in _comparse(finti, cognomi, comuni)]
    assert trovate == [parola.upper(), f"zeno.{parola}"], (cognome, trovate)
