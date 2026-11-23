"""Vocabolario controllato del Livello 2 (PILOTA, regola di France 1) e controlli delle schede brevi.

Un termine = un significato; ogni termine ha UNA scheda di introduzione (id di pillola, campo scheda_introduzione)
e la pillola lo dichiara in termini_introdotti. Due usi:

- server: glossario a portata di mano nella lezione (`Vocabolario.glossario`): i termini gia' introdotti nelle
  schede che lo studente ha visto prima, con la definizione del vocabolario nella lingua chiesta (un termine senza
  definizione in quella lingua non si mostra: mai l'italiano al posto dell'inglese);
- test: `controlla(schede, prerequisiti_moduli, vocabolario)` (portata dal prototipo SINTESI-L2
  controlla_vocabolario.py) e `schede_dal_catalogo` che costruisce le schede da corso, lezioni e domande.

Le forme dei termini sono espressioni regolari Python applicate al testo in minuscolo, normalizzato NFC.
"""
from __future__ import annotations

import re
import unicodedata
from typing import Any, Optional

from pydantic import Field

from .config import Config, RADICE_PROGETTO, leggi_json
from .errori import ErroreConfigurazione
from .modello import Base

L1 = "L1"  # scheda d'introduzione dei termini gia' spiegati nel livello 1


class DefinizioneTermine(Base):
    it: str = Field(min_length=1)
    en: Optional[str] = Field(default=None, min_length=1)  # null = traduzione da completare


class Termine(Base):
    id: str = Field(min_length=1)
    termine: str = Field(min_length=1)
    forme_regex: list[str]
    forme_regex_en: list[str]
    livello: str = Field(pattern=r"^(nucleo|bonus)$")
    scheda_introduzione: str = Field(min_length=1)
    definizione: DefinizioneTermine
    paragone: Optional[str] = None
    sinonimi_vietati: list[str]
    nome_inglese: Optional[str] = None
    note: Optional[str] = None


class FileVocabolario(Base):
    why: str = Field(alias="_why")
    versione_schema: int
    controllo: dict[str, Any]
    eccezioni_dichiarate: list[dict[str, Any]]
    vietate_nucleo: list[dict[str, Any]]
    parole_riservate: dict[str, Any]
    termini: list[Termine] = Field(min_length=1)


def norm(testo: str) -> str:
    return unicodedata.normalize("NFC", testo).lower()


def modulo_di_scheda(scheda: str) -> str | None:
    """Modulo di una scheda d'introduzione: PO1.N3 -> O1, PO0.2 -> O0, O3-N1 (provvisoria) -> O3, L1 -> None."""
    if scheda == L1:
        return None
    m = re.fullmatch(r"P(O\d+)\..+", scheda) or re.fullmatch(r"(O\d+)-.+", scheda)
    if m is None:
        raise ErroreConfigurazione(f"vocabolario: scheda d'introduzione {scheda!r} non riconosciuta")
    return m.group(1)


class Vocabolario:
    def __init__(self, dati: FileVocabolario, origine: str):
        self.dati = dati
        self.origine = origine
        ids = [t.id for t in dati.termini]
        doppi = sorted({i for i in ids if ids.count(i) > 1})
        if doppi:
            raise ErroreConfigurazione(f"{origine}: id di termine duplicati {doppi}")
        self.termini = {t.id: t for t in dati.termini}
        try:
            self.forme = {"it": {t.id: [re.compile(f) for f in t.forme_regex] for t in dati.termini},
                          "en": {t.id: [re.compile(f) for f in t.forme_regex_en] for t in dati.termini}}
        except re.error as e:
            raise ErroreConfigurazione(f"{origine}: forma non valida ({e})") from None
        for t in dati.termini:
            modulo_di_scheda(t.scheda_introduzione)  # una scheda illeggibile ferma l'avvio

    @classmethod
    def da_config(cls, cfg: Config) -> "Vocabolario":
        rel = cfg.prendi("officina", "file_vocabolario", tipo=str)
        try:
            dati = FileVocabolario.model_validate(leggi_json(RADICE_PROGETTO / rel))
        except ValueError as e:
            raise ErroreConfigurazione(f"{rel}: vocabolario non valido ({e})") from None
        return cls(dati, rel)

    def termini_in(self, testo: str, lingua: str = "it") -> set[str]:
        t = norm(testo)
        return {tid for tid, forme in self.forme[lingua].items() if any(f.search(t) for f in forme)}

    def verifica_corso(self, corso) -> None:
        """All'avvio: ogni termine dichiarato da una pillola esiste nel vocabolario."""
        for p in corso.pillole():
            ignoti = [t for t in (p.termini_introdotti or []) if t not in self.termini]
            if ignoti:
                raise ErroreConfigurazione(f"pillola {p.id}: termini_introdotti {ignoti} assenti da {self.origine}")

    def glossario(self, catalogo, pid: str, lingua: str) -> list[dict]:
        """Termini gia' introdotti in schede viste PRIMA di pid (nucleo dei moduli prerequisiti, nucleo precedente
        dello stesso modulo, tutto il nucleo del modulo per una bonus, i termini del livello 1), con la
        definizione nella lingua chiesta e le forme per trovarli nel testo. Ordine: quello del vocabolario."""
        viste = schede_viste(catalogo, pid) - {pid}
        esito = []
        for t in self.dati.termini:
            definizione = getattr(t.definizione, lingua, None)
            forme = t.forme_regex if lingua == "it" else t.forme_regex_en
            if t.scheda_introduzione in viste and definizione and forme:
                esito.append({"id": t.id, "termine": t.termine if lingua == "it" else (t.nome_inglese or t.termine),
                              "definizione": definizione, "forme": forme})
        return esito


# ---------------------------------------------------------------- schede viste prima (regola «visto_prima»)


def prerequisiti_moduli(corso) -> dict[str, list[str]]:
    """Moduli prerequisito di ogni modulo: i moduli delle pillole citate fra i prerequisiti delle sue pillole."""
    modulo_di = {p.id: m.id for m in corso.moduli for p in m.pillole}
    esito: dict[str, list[str]] = {}
    for m in corso.moduli:
        altri = []
        for p in m.pillole:
            for pre in p.prerequisiti:
                if modulo_di[pre] != m.id and modulo_di[pre] not in altri:
                    altri.append(modulo_di[pre])
        esito[m.id] = altri
    return esito


def chiusura(modulo: str, prereq: dict[str, list[str]]) -> set[str]:
    visti: set[str] = set()
    pila = list(prereq.get(modulo, []))
    while pila:
        m = pila.pop()
        if m not in visti:
            visti.add(m)
            pila.extend(prereq.get(m, []))
    return visti


def schede_viste(catalogo, pid: str) -> set[str]:
    """Schede gia' viste da pid (vedi Vocabolario.glossario), compresa pid stessa."""
    corso = catalogo.corso
    prereq = prerequisiti_moduli(corso)
    modulo = next(m for m in corso.moduli if any(p.id == pid for p in m.pillole))
    moduli_prima = chiusura(modulo.id, prereq)
    ordine = [p.id for p in modulo.pillole]
    bonus = catalogo.fascia(pid) == "bonus"
    viste = {L1, pid}
    for m in corso.moduli:
        for i, p in enumerate(m.pillole):
            if catalogo.fascia(p.id) != "nucleo":
                continue  # una scheda bonus non e' mai «vista» da altre schede
            if m.id in moduli_prima or (m.id == modulo.id and (bonus or i < ordine.index(pid))):
                viste.add(p.id)
    return viste


# ---------------------------------------------------------------- controllo delle schede (test)


def testi_it(valore: Any) -> list[str]:
    """Tutti i testi italiani di una struttura (campi «it» degli oggetti {it, en}), escluse le chiavi che
    cominciano con «_»."""
    esito: list[str] = []
    if isinstance(valore, dict):
        for k, v in valore.items():
            if k.startswith("_"):
                continue
            if k == "it" and isinstance(v, str):
                esito.append(v)
            else:
                esito.extend(testi_it(v))
    elif isinstance(valore, list):
        for v in valore:
            esito.extend(testi_it(v))
    return esito


def schede_dal_catalogo(catalogo, regole: str) -> list[dict]:
    """Le schede da controllare: le pillole che dichiarano `regole`, con modulo, fascia, ordine nel modulo, termini
    introdotti e testo visibile (titolo e obiettivo della pillola, lezione senza fonti interne, domande)."""
    schede = []
    for m in catalogo.corso.moduli:
        for i, p in enumerate(m.pillole):
            if p.regole != regole:
                continue
            testi = testi_it({"titolo": p.titolo.model_dump(), "obiettivo": p.obiettivo.model_dump()})
            lez = catalogo.lezioni.get(p.id)
            if lez is not None:
                testi += testi_it(lez.model_dump(exclude={"fonti", "domande"}))
            testi += testi_it([d.model_dump() for d in catalogo.domande_della_pillola(p.id)])
            schede.append({"id": p.id, "modulo": m.id, "tipo": catalogo.fascia(p.id), "ordine": i,
                           "introduce": list(p.termini_introdotti or []), "testi": testi})
    return schede


def controlla(schede: list[dict], prereq: dict[str, list[str]], voc: Vocabolario,
              pillole_esistenti: set[str] | None = None) -> list[tuple[str, str, str]]:
    """Errori del vocabolario (CONTRATTO_PILOTA §3, regole 1-5). schede: {id, modulo, tipo, ordine, introduce,
    testi}; prereq: moduli prerequisito di ogni modulo; pillole_esistenti: tutte le pillole del corso (per
    l'errore 5; None = solo le schede)."""
    per_id = voc.termini
    ids_schede = {s["id"] for s in schede}
    esistenti = pillole_esistenti if pillole_esistenti is not None else ids_schede
    moduli_esaminati = {s["modulo"] for s in schede}
    introduce_di = {s["id"]: set(s["introduce"]) for s in schede}
    errori: list[tuple[str, str, str]] = []
    # eccezioni dichiarate nel vocabolario (ognuna con _why): {scheda, termine} toglie gli errori 1-2 di quel termine in
    # quella scheda; {scheda, termine, sinonimo} toglie l'errore 3 di quel sinonimo (es. PATH, nome letterale della
    # variabile di Linux, non e' «percorso» detto in inglese). Una voce con chiavi diverse ferma il controllo.
    eccez: set[tuple[str, str]] = set()
    eccez_sin: set[tuple[str, str, str]] = set()
    for e in voc.dati.eccezioni_dichiarate:
        chiavi = set(e) - {"_why"}
        if chiavi == {"scheda", "termine"}:
            eccez.add((e["scheda"], e["termine"]))
        elif chiavi == {"scheda", "termine", "sinonimo"}:
            eccez_sin.add((e["scheda"], e["termine"], norm(e["sinonimo"])))
        else:
            raise ValueError(f"eccezione del vocabolario non prevista {e}: chiavi ammesse scheda, termine [, sinonimo], _why")
    for t in voc.dati.termini:
        mod = modulo_di_scheda(t.scheda_introduzione)
        if mod in moduli_esaminati:
            if t.scheda_introduzione not in esistenti:
                errori.append(("errore_5_introduzione_mancante", t.scheda_introduzione, t.id))
            elif t.scheda_introduzione in introduce_di and t.id not in introduce_di[t.scheda_introduzione]:
                errori.append(("errore_5_introduzione_mancante", t.scheda_introduzione, t.id))
    for s in schede:
        for tid in s["introduce"]:
            if tid not in per_id:
                errori.append(("errore_5_introduzione_mancante", s["id"], tid))
            elif per_id[tid].scheda_introduzione != s["id"]:
                errori.append(("errore_5_introduzione_incoerente", s["id"], tid))
        moduli_prima = chiusura(s["modulo"], prereq)
        viste = {L1, s["id"]}
        for o in schede:
            if o["tipo"] != "nucleo":
                continue
            if o["modulo"] in moduli_prima:
                viste.add(o["id"])
            elif o["modulo"] == s["modulo"] and (s["tipo"] == "bonus" or o["ordine"] < s["ordine"]):
                viste.add(o["id"])
        testo = " ".join(s["testi"])
        t = norm(testo)
        # regola 7 (PILOTA-INTEGRAZIONE, dallo studente simulato): un termine che la scheda introduce deve comparire nel
        # suo testo visibile (altrimenti la scheda lo «introduce» senza mai nominarlo, quindi senza spiegarlo)
        presenti = voc.termini_in(testo)
        for tid in s["introduce"]:
            if tid in per_id and per_id[tid].forme_regex and tid not in presenti:  # senza forme: non controllabile
                errori.append(("errore_7_termine_introdotto_mai_nominato", s["id"], tid))
        if s["tipo"] == "nucleo":
            for tid in sorted(voc.termini_in(testo)):
                v = per_id[tid]
                if (s["id"], tid) in eccez:
                    continue
                if v.scheda_introduzione not in viste:
                    errori.append(("errore_1_prima_della_scheda", s["id"], tid))
                if v.livello == "bonus":
                    errori.append(("errore_2_bonus_nel_nucleo", s["id"], tid))
            for p in voc.dati.vietate_nucleo:
                if re.search(r"(?<!\w)" + re.escape(norm(p["parola"])) + r"(?!\w)", t):
                    errori.append(("errore_4_parola_vietata_nucleo", s["id"], p["parola"]))
        if s["tipo"] == "bonus":
            # regola 6 (PILOTA-INTEGRAZIONE): anche un approfondimento non usa termini che il corso spiega solo in un
            # modulo successivo (es. «ricetta», di O7, in O1): lo studente non li ha mai visti
            numero = int(s["modulo"][1:])
            for tid in sorted(voc.termini_in(testo)):
                mod_t = modulo_di_scheda(per_id[tid].scheda_introduzione)
                if mod_t is not None and int(mod_t[1:]) > numero and (s["id"], tid) not in eccez:
                    errori.append(("errore_6_termine_di_un_modulo_successivo", s["id"], tid))
        for v in voc.dati.termini:
            for sin in v.sinonimi_vietati:
                if "(" in sin:
                    continue  # sinonimo che dipende dal senso: solo revisione (errore_3 nel vocabolario)
                base = norm(sin)
                if (s["id"], v.id, base) in eccez_sin:
                    continue
                if re.search(r"(?<!\w)" + re.escape(base) + r"(?!\w)", t):
                    errori.append(("errore_3_sinonimo_vietato", s["id"], f"{v.id}:{base}"))
    return errori
