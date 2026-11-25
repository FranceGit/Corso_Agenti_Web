"""Filigrana invisibile nei testi (PROTEZIONI P5, progetto §2.2.2).

In profilo «beta» ogni studente riceve i testi delle lezioni e gli enunciati delle domande con alcune parole sostituite
da una forma equivalente («per esempio» / «ad esempio»), scelta per LUI: da un estratto copiato si risale all'invito
(strumenti/rintraccia_estratto.py). Sono parole normali: lettori di schermo, ricerca nel testo e copia-incolla non
cambiano; la filigrana sopravvive a ribattitura, foto con OCR, cambi di maiuscole, spazi e a capo.

Come si sceglie la forma. Un «punto» e' un'occorrenza, nel testo servito, di una forma «sorgente» di un gruppo attivo
della tabella (dati/filigrana_varianti.json). La forma che spetta a un invito e'

    HMAC-SHA256(segreto, invito | lingua | gruppo | parole prima | parole dopo)  mod  numero di forme

dove le parole di contesto sono minuscole, senza punteggiatura e con ogni variante ridotta al nome del suo gruppo: la
scelta non dipende dalla posizione nel file, quindi una frase che non cambia tiene la sua filigrana anche se il resto
della lezione viene riscritto. Il segreto sta SOLO in una variabile d'ambiente.

Dove NON entra mai (regole_testo della tabella, piu' la config protezioni.filigrana_invisibile):
- fuori dai campi elencati in «rotte» (lista di ammessi: narrazione, «Prova tu», sottotitolo, obiettivo, enunciato);
  quindi mai in scenario, comandi, codice, opzioni e risposte delle domande, glossario, titoli;
- dentro «…», `…`, "…", “…”, '…' (nomi di pulsanti, codice, citazioni);
- attaccata a caratteri da codice o da nome di file (/ _ - = . @ …) o a un apostrofo;
- in una parola tutta maiuscola; dentro un termine del vocabolario controllato (forme, sinonimi vietati, parole
  vietate e riservate).

Innesto nel server: `installa(app, cfg, identificativo)` dove `identificativo` e' una funzione Request -> id
dell'invito della sessione (corso/app.py, dopo il filtro delle fonti). La forma si calcola al momento della consegna,
sul testo di quel momento: vale per qualunque testo, anche dopo una revisione dei contenuti.
Nessun ripiego muto: profilo alpha = filigrana spenta e dichiarata (app.state.filigrana_invisibile e log); profilo
beta con filigrana attiva e senza segreto = errore all'avvio che nomina la variabile.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import re
import unicodedata
from dataclasses import dataclass
from typing import Any, Callable, Iterator, Optional

from pydantic import Field

from .config import RADICE_PROGETTO, Config, leggi_json
from .errori import ErroreConfigurazione
from .modello import Base
from .protezioni import PROFILI, PROFILO_BETA

log = logging.getLogger("corso.filigrana")

FORZE = (None, "prima", "piu_lunga")
TIPI_ROTTA = ("pillola", "domanda")
_PAROLA = re.compile(r"[^\W_]+")
_SEPARATORE = "\x1f"


# ------------------------------------------------------------------ tabella delle varianti (file dati)

class CoppiaProtetta(Base):
    apre: str = Field(min_length=1, max_length=1)
    chiude: str = Field(min_length=1, max_length=1)
    solo_a_confine_di_parola: bool


class RegoleTesto(Base):
    why: str = Field(alias="_why")
    coppie_protette: list[CoppiaProtetta] = Field(min_length=1)
    why_coppie_protette: str = Field(alias="_why_coppie_protette")
    incollati_prima: str
    incollati_dopo: str
    incollati_dopo_se_segue_testo: str
    why_incollati: str = Field(alias="_why_incollati")
    salta_tutto_maiuscolo: bool
    why_salta_tutto_maiuscolo: str = Field(alias="_why_salta_tutto_maiuscolo")
    mai_piu_lunga_in_parole: bool
    why_mai_piu_lunga_in_parole: str = Field(alias="_why_mai_piu_lunga_in_parole")
    parole_contesto: int = Field(ge=1)
    why_parole_contesto: str = Field(alias="_why_parole_contesto")


class Condizioni(Base):
    """Quando un'occorrenza NON e' un punto. Ogni voce e' una parola (confronto esatto, in minuscolo) oppure,
    se comincia con «^», un'espressione regolare applicata all'inizio della parola vicina."""
    non_dopo: list[str] = []
    non_prima: list[str] = []
    solo_dopo: list[str] = []
    solo_prima: list[str] = []
    solo_dopo_carattere: list[str] = []
    solo_prima_carattere: list[str] = []


class Gruppo(Base):
    id: str = Field(pattern=r"^[a-z][a-z0-9_]*$")
    forme: list[str] = Field(min_length=2)
    sorgenti: list[str] = Field(min_length=1)
    attivo: bool
    condizioni: Condizioni
    esempio: str = Field(min_length=1)
    why: str = Field(alias="_why", min_length=1)


class FileVarianti(Base):
    why: str = Field(alias="_why")
    versione_schema: int
    regole_testo: RegoleTesto
    lingue: dict[str, list[Gruppo]]


def parole(testo: str) -> list[str]:
    """Parole di un testo, in minuscolo: lettere e cifre, senza punteggiatura (l'apostrofo separa)."""
    return [m.group().lower() for m in _PAROLA.finditer(testo)]


def _vicino(voci: list[str], parola: Optional[str]) -> bool:
    if parola is None:
        return False
    return any(re.match(v, parola) is not None if v.startswith("^") else v == parola for v in voci)


@dataclass(frozen=True)
class Occorrenza:
    """Una forma della tabella trovata in un testo (non ancora un punto: mancano i filtri)."""
    gruppo: str
    forma: int               # indice in Gruppo.forme
    inizio: int
    fine: int
    prima: tuple[str, ...]   # parole canoniche prima (al piu' parole_contesto)
    dopo: tuple[str, ...]
    parola_prima: Optional[str]   # parola vera subito prima (per le condizioni)
    parola_dopo: Optional[str]

    def chiave(self) -> tuple[str, tuple[str, ...], tuple[str, ...]]:
        return (self.gruppo, self.prima, self.dopo)


class TabellaLingua:
    """Gruppi di una lingua, pronti per la ricerca (forma piu' lunga per prima, da sinistra)."""

    def __init__(self, lingua: str, gruppi: list[Gruppo], origine: str):
        self.lingua = lingua
        self.gruppi = {g.id: g for g in gruppi}
        if len(self.gruppi) != len(gruppi):
            raise ErroreConfigurazione(f"{origine}: id di gruppo ripetuti in «{lingua}»")
        self.per_parole: dict[tuple[str, ...], tuple[str, int]] = {}
        for g in gruppi:
            for i, forma in enumerate(g.forme):
                chiave = tuple(parole(forma))
                if not chiave or " ".join(chiave) != forma:
                    raise ErroreConfigurazione(f"{origine}: {lingua}/{g.id}: la forma «{forma}» deve essere scritta in "
                                               "minuscolo, con sole parole separate da uno spazio")
                if chiave in self.per_parole:
                    raise ErroreConfigurazione(f"{origine}: {lingua}: la forma «{forma}» compare in due gruppi "
                                               f"({self.per_parole[chiave][0]} e {g.id}) o due volte")
                self.per_parole[chiave] = (g.id, i)
            estranee = [s for s in g.sorgenti if s not in g.forme]
            if estranee:
                raise ErroreConfigurazione(f"{origine}: {lingua}/{g.id}: sorgenti {estranee} che non sono forme")
        self.lunghezza_massima = max(len(k) for k in self.per_parole)

    def candidate(self, gruppo: str, scritta: int, mai_piu_lunga: bool) -> tuple[int, ...]:
        """Forme fra cui si sceglie in un punto dove l'autore ha scritto la forma `scritta`: con mai_piu_lunga solo
        quelle che non hanno piu' parole di lei (cosi' la filigrana non allunga mai un testo)."""
        forme = self.gruppi[gruppo].forme
        tetto = len(forme[scritta].split())
        return tuple(i for i, f in enumerate(forme) if not mai_piu_lunga or len(f.split()) <= tetto)


class Filigrana:
    """Sceglie e applica le varianti. `segreto` None = sola lettura dei punti (misure, tabella leggibile)."""

    def __init__(self, tabella: FileVarianti, origine: str, segreto: Optional[bytes],
                 termini: dict[str, list[re.Pattern]], forza_forma: Optional[str] = None):
        if forza_forma not in FORZE:
            raise ErroreConfigurazione(f"protezioni.filigrana_invisibile.forza_forma: valore {forza_forma!r} non "
                                       f"previsto (ammessi {list(FORZE)})")
        self.tabella = tabella
        self.origine = origine
        self.regole = tabella.regole_testo
        self.segreto = segreto
        self.termini = termini
        self.forza_forma = forza_forma
        self.lingue = {l: TabellaLingua(l, g, origine) for l, g in tabella.lingue.items()}
        self.n = self.regole.parole_contesto
        self.impronta = hashlib.sha256(json.dumps(
            tabella.model_dump(by_alias=True), ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:16]

    # -------------------------------------------------------------- lettura

    def _tabella(self, lingua: str) -> TabellaLingua:
        if lingua not in self.lingue:
            raise ErroreConfigurazione(f"{self.origine}: nessuna tabella di varianti per la lingua «{lingua}»")
        return self.lingue[lingua]

    def occorrenze(self, testo: str, lingua: str) -> list[Occorrenza]:
        """Tutte le forme della tabella presenti nel testo (gruppi attivi e no, sorgenti e no), con il contesto
        canonico. E' quello che lo strumento di rintraccio legge in un estratto."""
        tab = self._tabella(lingua)
        tok = [(m.group().lower(), m.start(), m.end()) for m in _PAROLA.finditer(testo)]
        canon: list[str] = []
        trovate: list[tuple[int, str, int, int, int]] = []   # (indice canonico, gruppo, forma, primo token, n token)
        i = 0
        while i < len(tok):
            for n in range(min(tab.lunghezza_massima, len(tok) - i), 0, -1):
                voce = tab.per_parole.get(tuple(t[0] for t in tok[i:i + n]))
                if voce is not None:
                    trovate.append((len(canon), voce[0], voce[1], i, n))
                    canon.append("§" + voce[0])
                    i += n
                    break
            else:
                canon.append(tok[i][0])
                i += 1
        return [Occorrenza(gruppo=gid, forma=forma, inizio=tok[t0][1], fine=tok[t0 + n - 1][2],
                           prima=tuple(canon[max(0, ic - self.n):ic]), dopo=tuple(canon[ic + 1:ic + 1 + self.n]),
                           parola_prima=tok[t0 - 1][0] if t0 > 0 else None,
                           parola_dopo=tok[t0 + n][0] if t0 + n < len(tok) else None)
                for ic, gid, forma, t0, n in trovate]

    def _protetti(self, testo: str, lingua: str) -> list[tuple[int, int]]:
        """Tratti intoccabili: coppie protette (una coppia mai chiusa protegge fino alla fine) e termini del vocabolario."""
        tratti: list[tuple[int, int]] = []
        n = len(testo)
        confine = lambda c: not (c.isalnum() or c == "_")
        i = 0
        while i < n:
            for c in self.regole.coppie_protette:
                if testo[i] != c.apre or (c.solo_a_confine_di_parola and i > 0 and not confine(testo[i - 1])):
                    continue
                j = i + 1
                while j < n and not (testo[j] == c.chiude and (not c.solo_a_confine_di_parola or j + 1 == n
                                                              or confine(testo[j + 1]))):
                    j += 1
                tratti.append((i, min(j + 1, n)))
                i = j
                break
            i += 1
        for regola in self.termini.get(lingua, []):
            tratti.extend(m.span() for m in regola.finditer(testo) if m.end() > m.start())
        return tratti

    def _e_punto(self, testo: str, lingua: str, o: Occorrenza, g: Gruppo, protetti: list[tuple[int, int]]) -> bool:
        r, c = self.regole, g.condizioni
        if not g.attivo or g.forme[o.forma] not in g.sorgenti:
            return False
        if len(self.candidate(lingua, o.gruppo, o.forma)) < 2:
            return False
        if any(a < o.fine and o.inizio < b for a, b in protetti):
            return False
        prima = testo[o.inizio - 1] if o.inizio > 0 else ""
        dopo = testo[o.fine] if o.fine < len(testo) else ""
        if (prima and prima in r.incollati_prima) or (dopo and dopo in r.incollati_dopo):
            return False
        if dopo and dopo in r.incollati_dopo_se_segue_testo and o.fine + 1 < len(testo) and not testo[o.fine + 1].isspace():
            return False
        lettere = [x for x in testo[o.inizio:o.fine] if x.isalpha()]
        if r.salta_tutto_maiuscolo and len(lettere) > 1 and all(x.isupper() for x in lettere):
            return False
        if _vicino(c.non_dopo, o.parola_prima) or _vicino(c.non_prima, o.parola_dopo):
            return False
        if (c.solo_dopo and not _vicino(c.solo_dopo, o.parola_prima)) or \
                (c.solo_prima and not _vicino(c.solo_prima, o.parola_dopo)):
            return False
        if c.solo_dopo_carattere and testo[:o.inizio].rstrip()[-1:] not in c.solo_dopo_carattere:
            return False
        if c.solo_prima_carattere and testo[o.fine:].lstrip()[:1] not in c.solo_prima_carattere:
            return False
        return True

    def punti(self, testo: str, lingua: str) -> list[Occorrenza]:
        """Le occorrenze che il server puo' cambiare in questo testo (tutti i filtri applicati)."""
        tab = self._tabella(lingua)
        occ = self.occorrenze(testo, lingua)
        if not occ:
            return []
        protetti = self._protetti(testo, lingua)
        return [o for o in occ if self._e_punto(testo, lingua, o, tab.gruppi[o.gruppo], protetti)]

    # -------------------------------------------------------------- scelta

    def candidate(self, lingua: str, gruppo: str, scritta: int) -> tuple[int, ...]:
        return self._tabella(lingua).candidate(gruppo, scritta, self.regole.mai_piu_lunga_in_parole)

    def forma_attesa(self, invito: str, lingua: str, chiave: tuple[str, tuple[str, ...], tuple[str, ...]],
                     candidate: tuple[int, ...]) -> int:
        """Indice della forma che spetta all'invito in un punto (chiave = gruppo, parole prima, parole dopo), scelta
        fra le `candidate` del punto (vedi `candidate`)."""
        gid, prima, dopo = chiave
        forme = self._tabella(lingua).gruppi[gid].forme
        if self.forza_forma == "prima":
            return candidate[0]
        if self.forza_forma == "piu_lunga":
            return max(candidate, key=lambda i: (len(forme[i].split()), len(forme[i]), -i))
        if self.segreto is None:
            raise ErroreConfigurazione("filigrana invisibile: manca il segreto (variabile d'ambiente), nessuna forma si puo' scegliere")
        if not invito:
            raise ErroreConfigurazione("filigrana invisibile: identificativo dell'invito vuoto")
        messaggio = _SEPARATORE.join([invito, lingua, gid, " ".join(prima), " ".join(dopo)]).encode("utf-8")
        return candidate[int.from_bytes(hmac.new(self.segreto, messaggio, hashlib.sha256).digest()[:8], "big") % len(candidate)]

    def sostituzioni(self, testo: str, lingua: str, invito: str) -> list[tuple[int, int, str]]:
        """I soli punti in cui la forma dell'invito e' diversa da quella scritta: (inizio, fine, forma nuova)."""
        esito = []
        for o in self.punti(testo, lingua):
            scelta = self.forma_attesa(invito, lingua, o.chiave(), self.candidate(lingua, o.gruppo, o.forma))
            if scelta == o.forma:
                continue
            forma = self.lingue[lingua].gruppi[o.gruppo].forme[scelta]
            if testo[o.inizio].isupper():
                forma = forma[0].upper() + forma[1:]
            esito.append((o.inizio, o.fine, forma))
        return esito

    def testo(self, testo: str, lingua: str, invito: str) -> str:
        """Il testo con le forme che spettano all'invito. Fuori dai punti nessun carattere cambia."""
        pezzi: list[str] = []
        fatto = 0
        for inizio, fine, forma in self.sostituzioni(testo, lingua, invito):
            pezzi.append(testo[fatto:inizio])
            pezzi.append(forma)
            fatto = fine
        if not pezzi:
            return testo
        pezzi.append(testo[fatto:])
        return "".join(pezzi)

    def struttura(self, dati: Any, campi: list[tuple[str, ...]], lingua: str, invito: str) -> Any:
        """Copia di `dati` (JSON gia' nella lingua chiesta) con la filigrana nei soli campi elencati."""
        return _trasforma(dati, campi, lambda t: self.testo(t, lingua, invito))

    def corpo_json(self, corpo: bytes, campi: list[tuple[str, ...]], lingua: str, invito: str) -> bytes:
        dati = json.loads(corpo)
        nuovo = self.struttura(dati, campi, lingua, invito)
        if nuovo == dati:
            return corpo
        return json.dumps(nuovo, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


# ------------------------------------------------------------------ campi ammessi

def leggi_campo(percorso: str) -> tuple[str, ...]:
    """«lezione.segmenti[].narrazione[]» -> ("lezione", "segmenti", "[]", "narrazione", "[]")."""
    passi: list[str] = []
    for pezzo in percorso.split("."):
        m = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_]*)((?:\[\])*)", pezzo)
        if m is None:
            raise ErroreConfigurazione(f"protezioni.filigrana_invisibile.rotte: campo «{percorso}» non valido "
                                       "(chiavi separate da «.», «[]» per gli elementi di una lista)")
        passi.append(m.group(1))
        passi.extend(["[]"] * (len(m.group(2)) // 2))
    return tuple(passi)


def _trasforma(x: Any, campi: list[tuple[str, ...]], f: Callable[[str], str]) -> Any:
    if any(len(c) == 0 for c in campi):
        return f(x) if isinstance(x, str) else x
    if isinstance(x, dict):
        return {k: _trasforma(v, [c[1:] for c in campi if c[0] == k], f) if any(c[0] == k for c in campi) else v
                for k, v in x.items()}
    if isinstance(x, list):
        resto = [c[1:] for c in campi if c[0] == "[]"]
        return [_trasforma(v, resto, f) for v in x] if resto else x
    return x


def testi_dei_campi(dati: Any, campi: list[tuple[str, ...]]) -> list[str]:
    """Le stringhe che stanno nei campi ammessi (stesso cammino di `struttura`)."""
    trovati: list[str] = []

    def raccogli(t: str) -> str:
        trovati.append(t)
        return t
    _trasforma(dati, campi, raccogli)
    return trovati


# ------------------------------------------------------------------ config

@dataclass(frozen=True)
class Rotta:
    tipo: str
    metodo: str
    rotta: re.Pattern
    campi: list[tuple[str, ...]]


@dataclass(frozen=True)
class Impostazioni:
    profilo: str
    attiva: bool
    file_varianti: str
    variabile_segreto: str
    byte_minimi_segreto: int
    forza_forma: Optional[str]
    parametro_lingua: str
    rotte: list[Rotta]
    parole_contesto_minime: int
    punti_minimi_attribuzione: int
    probabilita_caso_massima: float
    campo_id_inviti: str
    chiave_elenco_inviti: str
    righe_classifica: int

    def campi(self, tipo: str) -> list[tuple[str, ...]]:
        return [c for r in self.rotte if r.tipo == tipo for c in r.campi]


def impostazioni(cfg: Config) -> Impostazioni:
    """Legge e controlla protezioni.profilo e protezioni.filigrana_invisibile (ogni chiave mancante e' un errore)."""
    base = ("protezioni", "filigrana_invisibile")
    profilo = cfg.prendi("protezioni", "profilo", tipo=str)
    if profilo not in PROFILI:
        raise ErroreConfigurazione(f"{cfg.origine}: protezioni.profilo «{profilo}» non previsto (ammessi {list(PROFILI)})")
    forza = cfg.prendi(*base, "forza_forma", tipo=(str, type(None)))
    if forza not in FORZE:
        raise ErroreConfigurazione(f"{cfg.origine}: protezioni.filigrana_invisibile.forza_forma «{forza}» non previsto "
                                   f"(ammessi {list(FORZE)})")
    esclusi = set(cfg.prendi(*base, "campi_esclusi", tipo=list))
    rotte: list[Rotta] = []
    for voce in cfg.prendi(*base, "rotte", tipo=list):
        if not isinstance(voce, dict) or set(voce) - {"_why"} != {"tipo", "metodo", "rotta", "campi"}:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.filigrana_invisibile.rotte: ogni voce ha tipo, "
                                       f"metodo, rotta, campi (trovato {voce!r})")
        if voce["tipo"] not in TIPI_ROTTA:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.filigrana_invisibile.rotte: tipo «{voce['tipo']}» "
                                       f"non previsto (ammessi {list(TIPI_ROTTA)})")
        campi = [leggi_campo(c) for c in voce["campi"]]
        for c in campi:
            vietati = sorted(esclusi & set(c))
            if vietati:
                raise ErroreConfigurazione(f"{cfg.origine}: protezioni.filigrana_invisibile.rotte: il campo "
                                           f"«{'.'.join(c)}» passa da {vietati}, che sta in campi_esclusi")
        try:
            regola = re.compile(voce["rotta"])
        except re.error as e:
            raise ErroreConfigurazione(f"{cfg.origine}: protezioni.filigrana_invisibile.rotte: «{voce['rotta']}» non "
                                       f"e' un'espressione regolare ({e})") from None
        rotte.append(Rotta(voce["tipo"], str(voce["metodo"]).upper(), regola, campi))
    return Impostazioni(
        profilo=profilo,
        attiva=cfg.prendi(*base, "attiva", tipo=bool),
        file_varianti=cfg.prendi(*base, "file_varianti", tipo=str),
        variabile_segreto=cfg.prendi(*base, "variabile_segreto", tipo=str),
        byte_minimi_segreto=cfg.prendi(*base, "byte_minimi_segreto", tipo=int),
        forza_forma=forza,
        parametro_lingua=cfg.prendi(*base, "parametro_lingua", tipo=str),
        rotte=rotte,
        parole_contesto_minime=cfg.prendi(*base, "parole_contesto_minime", tipo=int),
        punti_minimi_attribuzione=cfg.prendi(*base, "punti_minimi_attribuzione", tipo=int),
        probabilita_caso_massima=float(cfg.prendi(*base, "probabilita_caso_massima", tipo=(int, float))),
        campo_id_inviti=cfg.prendi(*base, "campo_id_inviti", tipo=str),
        chiave_elenco_inviti=cfg.prendi(*base, "chiave_elenco_inviti", tipo=str),
        righe_classifica=cfg.prendi(*base, "righe_classifica", tipo=int),
    )


def carica_tabella(imp: Impostazioni) -> FileVarianti:
    try:
        return FileVarianti.model_validate(leggi_json(RADICE_PROGETTO / imp.file_varianti))
    except ValueError as e:
        raise ErroreConfigurazione(f"{imp.file_varianti}: tabella delle varianti non valida ({e})") from None


def termini_protetti(cfg: Config) -> dict[str, list[re.Pattern]]:
    """Espressioni del vocabolario controllato che la filigrana non deve toccare, per lingua: forme dei termini,
    sinonimi vietati (senza la precisazione fra parentesi), parole vietate nel nucleo e parole riservate."""
    rel = cfg.prendi("officina", "file_vocabolario", tipo=str)
    voc = leggi_json(RADICE_PROGETTO / rel)
    try:
        comuni = [re.sub(r"\s*\(.*?\)", "", s).strip() for t in voc["termini"] for s in t["sinonimi_vietati"]]
        comuni += [v["parola"] for v in voc["vietate_nucleo"]] + list(voc["parole_riservate"])
        parole_fisse = [re.compile(r"(?<![^\W_])" + re.escape(p) + r"(?![^\W_])", re.IGNORECASE) for p in comuni if p]
        return {
            "it": [re.compile(f, re.IGNORECASE) for t in voc["termini"] for f in t["forme_regex"]] + parole_fisse,
            "en": [re.compile(f, re.IGNORECASE) for t in voc["termini"] for f in t["forme_regex_en"]] + parole_fisse,
        }
    except (KeyError, TypeError, re.error) as e:
        raise ErroreConfigurazione(f"{rel}: vocabolario non leggibile per la filigrana ({e!r})") from None


def segreto_da_ambiente(imp: Impostazioni, ambiente: Optional[dict] = None) -> bytes:
    """Il segreto della filigrana, SOLO dalla variabile d'ambiente. Assente o troppo corto = errore che la nomina."""
    ambiente = os.environ if ambiente is None else ambiente
    valore = ambiente.get(imp.variabile_segreto)
    if not valore:
        raise ErroreConfigurazione(
            f"filigrana invisibile: manca la variabile d'ambiente {imp.variabile_segreto} (il segreto non sta mai in un "
            "file del progetto). Impostala prima di avviare, oppure spegni protezioni.filigrana_invisibile.attiva")
    dati = valore.encode("utf-8")
    if len(dati) < imp.byte_minimi_segreto:
        raise ErroreConfigurazione(
            f"filigrana invisibile: la variabile d'ambiente {imp.variabile_segreto} e' lunga {len(dati)} byte, ne "
            f"servono almeno {imp.byte_minimi_segreto} (protezioni.filigrana_invisibile.byte_minimi_segreto)")
    return dati


def crea(cfg: Config, imp: Optional[Impostazioni] = None, con_segreto: bool = True,
         ambiente: Optional[dict] = None) -> Filigrana:
    imp = imp or impostazioni(cfg)
    segreto = segreto_da_ambiente(imp, ambiente) if con_segreto else None
    fil = Filigrana(carica_tabella(imp), imp.file_varianti, segreto, termini_protetti(cfg), imp.forza_forma)
    vietate = forme_nel_vocabolario(fil)
    if vietate:
        raise ErroreConfigurazione(f"{imp.file_varianti}: forme che toccano il vocabolario controllato (termini, sinonimi "
                                   f"vietati, parole riservate): {vietate}. Vanno tolte dalla tabella")
    return fil


def forme_nel_vocabolario(fil: Filigrana) -> list[str]:
    """Forme della tabella (gruppi attivi e no) che contengono un termine del vocabolario controllato: «lingua/gruppo/forma»."""
    return [f"{lingua}/{g.id}/{forma}" for lingua, tab in fil.lingue.items() for g in tab.gruppi.values()
            for forma in g.forme if any(r.search(forma) for r in fil.termini.get(lingua, []))]


def stato_previsto(imp: Impostazioni) -> dict:
    """Che cosa fara' il server con questa config (senza leggere il segreto): serve all'avvio e al rapporto."""
    if imp.profilo != PROFILO_BETA:
        return {"attiva": False, "motivo": "profilo_alpha",
                "messaggio": f"filigrana invisibile SPENTA: protezioni.profilo = «{imp.profilo}» (si accende solo in beta)"}
    if not imp.attiva:
        return {"attiva": False, "motivo": "interruttore_spento",
                "messaggio": "filigrana invisibile SPENTA: protezioni.filigrana_invisibile.attiva = false"}
    if imp.forza_forma is not None:
        return {"attiva": True, "motivo": "forma_forzata",
                "messaggio": f"filigrana invisibile con forma FORZATA («{imp.forza_forma}»): tutti ricevono lo stesso "
                             "testo, nessuna copia e' rintracciabile (solo per il collaudo dell'impaginazione)"}
    return {"attiva": True, "motivo": "beta", "messaggio": "filigrana invisibile ATTIVA (profilo beta)"}


# ------------------------------------------------------------------ innesto nel server

def installa(app, cfg: Config, identificativo: Callable[[Any], Optional[str]], ambiente: Optional[dict] = None) -> dict:
    """Aggiunge all'app il filtro della filigrana. Va chiamata DOPO il filtro delle fonti (corso/fonti_studente.py):
    l'ultimo filtro aggiunto e' il piu' esterno, quindi lavora sul testo gia' ripulito dalle sigle, cioe' sul testo
    che lo studente vede davvero. `identificativo(request)` restituisce l'identificativo dell'invito (stringa).
    Restituisce lo stato dichiarato (anche in app.state.filigrana_invisibile)."""
    from fastapi.responses import JSONResponse, Response   # qui: il modulo serve anche agli strumenti senza server

    imp = impostazioni(cfg)
    stato = stato_previsto(imp)
    app.state.filigrana_invisibile = stato
    (log.warning if stato["motivo"] == "forma_forzata" else log.info)(stato["messaggio"])
    if not stato["attiva"]:
        return stato
    fil = crea(cfg, imp, con_segreto=imp.forza_forma is None, ambiente=ambiente)
    stato["impronta_tabella"] = fil.impronta
    lingue = cfg.lingue()

    @app.middleware("http")
    async def filigrana_invisibile(request, call_next):
        risposta = await call_next(request)
        percorso = request.url.path
        rotta = next((r for r in imp.rotte if r.metodo == request.method and r.rotta.fullmatch(percorso)), None)
        if rotta is None or risposta.status_code != 200 or "application/json" not in risposta.headers.get("content-type", ""):
            return risposta
        corpo = b"".join([pezzo async for pezzo in risposta.body_iterator])
        lingua = request.query_params.get(imp.parametro_lingua)
        invito = identificativo(request)
        if lingua not in lingue or not invito:
            # mai un testo senza filigrana in beta: meglio un errore visibile di una copia non rintracciabile
            log.error("filigrana invisibile: %s senza %s", percorso, "lingua" if lingua not in lingue else "invito")
            return JSONResponse({"errore": "filigrana_non_applicabile",
                                 "messaggio": "contenuto non disponibile: manca l'identificativo dell'invito o la lingua"},
                                status_code=500)
        nuovo = fil.corpo_json(corpo, rotta.campi, lingua, invito)
        segnata = Response(content=nuovo, status_code=risposta.status_code, media_type=risposta.media_type)
        segnata.raw_headers = [(k, v) for k, v in risposta.raw_headers if k.lower() != b"content-length"] + \
            [(b"content-length", str(len(nuovo)).encode("latin-1"))]
        return segnata

    return stato


# ------------------------------------------------------------------ testi serviti e rintraccio

def testi_serviti(cfg: Config, imp: Impostazioni, lingua: str) -> Iterator[tuple[str, str]]:
    """(origine, testo) di ogni testo che il server manda nei campi ammessi, nella lingua chiesta: stessi passi del
    server (dati della pillola come in Motore.contenuto_pillola, lingua, pulizia delle fonti, campi delle rotte)."""
    from .catalogo import Catalogo
    from .fonti_studente import Ripulitore, registro_sigle
    from .lingua import risolvi
    from .officina import config_officina

    cataloghi = [Catalogo(cfg)]
    if cfg.prendi("officina", "attiva", tipo=bool):
        cataloghi.append(Catalogo(config_officina(cfg)))
    pulisci = lambda x: x
    if cfg.prendi("fonti_studente", "togli_sigle", tipo=bool):
        pulisci = Ripulitore(registro_sigle(cfg, [c.corso for c in cataloghi]),
                             cfg.prendi("fonti_studente", "chiavi_fonte", tipo=list)).struttura
    campi_pillola, campi_domanda = imp.campi("pillola"), imp.campi("domanda")
    for cat in cataloghi:
        for p in cat.corso.pillole():
            dati = p.model_dump(exclude={"domande", "fonti", "codice_visibile"})
            lez = cat.lezioni.get(p.id)
            dati["lezione"] = lez.model_dump(exclude={"domande", "fonti"}) if lez else None
            lab = cat.laboratori.get(p.id)
            dati["laboratorio"] = lab.model_dump(exclude={"domande", "fonti"}) if lab else None
            for t in testi_dei_campi(pulisci(risolvi(dati, lingua)), campi_pillola):
                yield (p.id, t)
            for d in cat.domande_della_pillola(p.id):
                for n, liv in ((1, d.livello1), (2, d.livello2)):
                    vista = pulisci({"testo": risolvi(liv.domanda, lingua)})
                    for t in testi_dei_campi(vista, campi_domanda):
                        yield (f"{p.id}/{d.id}/livello{n}", t)


class Indice:
    """Tutti i punti veri dei testi serviti, per riconoscerli in un estratto."""

    def __init__(self, fil: Filigrana, lingua: str, testi: Iterator[tuple[str, str]], parole_minime: int):
        self.fil = fil
        self.lingua = lingua
        self.parole_minime = parole_minime
        self.voci: dict[str, dict[tuple, set[str]]] = {}        # gruppo -> chiave -> origini
        self.candidate: dict[tuple, Optional[tuple[int, ...]]] = {}   # chiave -> forme possibili (None = incerte)
        self.punti_per_origine: dict[str, int] = {}
        for origine, testo in testi:
            for o in fil.punti(testo, lingua):
                chiave = o.chiave()
                self.voci.setdefault(o.gruppo, {}).setdefault(chiave, set()).add(origine)
                possibili = fil.candidate(lingua, o.gruppo, o.forma)
                # stesso contesto scritto in due posti con forme di lunghezza diversa: il punto non e' leggibile
                self.candidate[chiave] = possibili if self.candidate.get(chiave, possibili) == possibili else None
                self.punti_per_origine[origine] = self.punti_per_origine.get(origine, 0) + 1

    def _compatibile(self, o: Occorrenza, chiave: tuple) -> int:
        """Parole di contesto in comune fra un'occorrenza dell'estratto e un punto del corso, o -1 se non combaciano.
        Il contesto puo' essere piu' corto da una delle due parti (fine del campo nel corso, taglio dell'estratto)."""
        _, prima, dopo = chiave
        a, b = min(len(o.prima), len(prima)), min(len(o.dopo), len(dopo))
        if (a and o.prima[-a:] != prima[-a:]) or (b and o.dopo[:b] != dopo[:b]):
            return -1
        return a + b

    def riconosci(self, estratto: str) -> dict:
        """Punti del corso letti nell'estratto: {chiave: forma letta}, piu' i conteggi di cio' che si e' scartato."""
        testo = unicodedata.normalize("NFC", estratto)
        letti: dict[tuple, int] = {}
        contraddetti: set[tuple] = set()
        conteggi = {"occorrenze": 0, "sconosciute": 0, "ambigue": 0, "contesto_corto": 0, "forma_non_prevista": 0}
        for o in self.fil.occorrenze(testo, self.lingua):
            conteggi["occorrenze"] += 1
            candidati = [(k, n) for k in self.voci.get(o.gruppo, {}) if (n := self._compatibile(o, k)) >= 0]
            if not candidati:
                conteggi["sconosciute"] += 1
                continue
            buoni = [k for k, n in candidati if n >= self.parole_minime]
            if not buoni:
                conteggi["contesto_corto"] += 1
                continue
            if len(buoni) > 1 or self.candidate[buoni[0]] is None:
                conteggi["ambigue"] += 1
                continue
            chiave = buoni[0]
            if o.forma not in self.candidate[chiave]:
                conteggi["forma_non_prevista"] += 1      # una forma che il server non da' mai in quel punto: riscritta a mano
                continue
            if chiave in letti and letti[chiave] != o.forma:
                contraddetti.add(chiave)
            letti[chiave] = o.forma
        for k in contraddetti:
            del letti[k]
        conteggi["contraddette"] = len(contraddetti)
        return {"letti": letti, "conteggi": conteggi}

    def classifica(self, letti: dict[tuple, int], inviti: list[str], imp: Impostazioni) -> dict:
        """Per ogni invito quanti punti letti coincidono con la forma che gli spetta; poi il verdetto."""
        punti = len(letti)
        righe = []
        for invito in inviti:
            concordi = sum(1 for k, forma in letti.items()
                           if self.fil.forma_attesa(invito, self.lingua, k, self.candidate[k]) == forma)
            righe.append({"invito": invito, "concordi": concordi, "discordi": punti - concordi})
        righe.sort(key=lambda r: (-r["concordi"], r["invito"]))
        probabilita = [1 / len(self.candidate[k]) for k in letti]
        esito = {"punti": punti, "classifica": righe, "verdetto": "NESSUNA", "invito": None, "probabilita_caso": None}
        if punti < imp.punti_minimi_attribuzione:
            esito["motivo"] = (f"punti letti {punti}, ne servono almeno {imp.punti_minimi_attribuzione} "
                               "(protezioni.filigrana_invisibile.punti_minimi_attribuzione)")
            return esito
        if not righe:
            esito["motivo"] = "nessun invito da confrontare"
            return esito
        primo = righe[0]
        caso = min(1.0, len(inviti) * coda_per_caso(probabilita, primo["concordi"]))
        esito["probabilita_caso"] = caso
        if len(righe) > 1 and righe[1]["concordi"] == primo["concordi"]:
            pari = [r["invito"] for r in righe if r["concordi"] == primo["concordi"]]
            esito["motivo"] = f"parita' fra {len(pari)} inviti con {primo['concordi']} punti concordi su {punti}"
            return esito
        esito["invito"] = primo["invito"]
        if caso <= imp.probabilita_caso_massima:
            esito["verdetto"] = "FORTE"
            esito["motivo"] = (f"{primo['concordi']} punti concordi su {punti}; probabilita' che un invito qualunque "
                               f"arrivi a tanto per caso: {caso:.2g}")
        else:
            esito["verdetto"] = "DEBOLE"
            esito["motivo"] = (f"{primo['concordi']} punti concordi su {punti}, ma la probabilita' di arrivarci per "
                               f"caso e' {caso:.2g} (soglia {imp.probabilita_caso_massima}): serve un estratto piu' lungo")
        return esito


def coda_per_caso(probabilita: list[float], almeno: int) -> float:
    """P(almeno `almeno` punti concordi per puro caso), con un punto concorde con probabilita' 1/numero di forme."""
    dist = [1.0]
    for p in probabilita:
        nuova = [0.0] * (len(dist) + 1)
        for k, v in enumerate(dist):
            nuova[k] += v * (1 - p)
            nuova[k + 1] += v * p
        dist = nuova
    return sum(dist[almeno:])


def leggi_inviti(testo: str, imp: Impostazioni) -> list[str]:
    """Identificativi degli inviti da un file: JSON (lista di stringhe, lista di oggetti con il campo
    campo_id_inviti, oppure oggetto con la lista sotto chiave_elenco_inviti) o testo con un identificativo per riga."""
    try:
        dati = json.loads(testo)
    except json.JSONDecodeError:
        dati = None
        ids = [r.strip() for r in testo.splitlines() if r.strip() and not r.lstrip().startswith("#")]
    else:
        if isinstance(dati, dict):
            if imp.chiave_elenco_inviti not in dati:
                raise ErroreConfigurazione(f"file degli inviti: manca la chiave «{imp.chiave_elenco_inviti}» "
                                           "(protezioni.filigrana_invisibile.chiave_elenco_inviti)")
            dati = dati[imp.chiave_elenco_inviti]
        if not isinstance(dati, list):
            raise ErroreConfigurazione("file degli inviti: atteso un elenco")
        ids = []
        for v in dati:
            if isinstance(v, dict):
                if imp.campo_id_inviti not in v:
                    raise ErroreConfigurazione(f"file degli inviti: una voce non ha il campo «{imp.campo_id_inviti}» "
                                               "(protezioni.filigrana_invisibile.campo_id_inviti)")
                v = v[imp.campo_id_inviti]
            ids.append(str(v))
    doppi = sorted({i for i in ids if ids.count(i) > 1})
    if doppi or not ids:
        raise ErroreConfigurazione(f"file degli inviti: {'identificativi ripetuti ' + str(doppi) if doppi else 'nessun identificativo'}")
    return ids
