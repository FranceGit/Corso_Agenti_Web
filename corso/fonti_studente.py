"""Le fonti del corso non arrivano MAI allo studente (V5, regola R1 di France del 23/11/2026).

Le sigle delle fonti restano nei dati (tracciatura interna: campo «fonti» di pillole e lezioni, strumenti/elenco_fonti.py),
ma il server le toglie da OGNI testo che manda al browser: lezioni, domande, riscontri, glossario, esercizi, cornice.

Che cosa e' una sigla di fonte: un elemento del REGISTRO, costruito all'avvio da tre posti (config fonti_studente):
- il campo «fonti» di tutte le pillole dei due livelli (corso del livello 1 e dell'Officina);
- la colonna «Sigle» del registro degli indirizzi del Livello 2 (docs/FONTI_OFFICINA_V2.md);
- le sigle dichiarate nella bibliografia (nota «Sigla nelle fonti del corso: …», con gli intervalli come NB1a-NB5b).

Che cosa si toglie: un gruppo fra parentesi quadre in cui OGNI parte (separate da «;») comincia con una sigla del registro,
eventualmente seguita da pagine o celle: «[REPO-PATOWARI]», «[WP3 p.12-13; STG p.14]», «[NB1b celle 59-60]». I segnaposto
dei contenuti ([EMAIL], [NOME], [MASCHERATO], [Errno 111]…) non sono sigle e restano. Dopo la rimozione si sistemano spazi
e punteggiatura («completo [R11].» -> «completo.»). Nessun ripiego muto: un registro che non si legge ferma l'avvio.
"""
from __future__ import annotations

import json
import re
from typing import Any, Iterable

from .config import RADICE_PROGETTO, Config, leggi_json
from .errori import ErroreConfigurazione, ErroreDati

INTESTAZIONE_SIGLE = "Sigle"
_SIGLA = r"[A-Za-z][A-Za-z0-9-]*"
# una parte di citazione: sigla, poi al piu' un rimando a pagine o celle (forme usate nei dati del corso)
_PARTE = re.compile(rf"({_SIGLA})(?:\s+(?:pp?\.|cell[ae]|cells?|§)\s*\d[\d\s,.\-–]*)?")


def _da_note(testo: str, introduzione: str) -> set[str]:
    """Sigle della nota di un'opera: dopo l'introduzione, fino alla prima parentesi tonda, «;» o «.» finale."""
    if introduzione not in testo:
        return set()
    coda = re.split(r"[(;]|\.(?:\s|$)", testo.split(introduzione, 1)[1], maxsplit=1)[0]
    sigle: set[str] = set()
    for pezzo in re.findall(r"[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*", coda):
        intervallo = re.fullmatch(r"([A-Z]+)(\d+)([a-z]?)-\1(\d+)([a-z]?)", pezzo)
        if intervallo:
            pre, n1, l1, n2, l2 = intervallo.groups()
            lettere = [chr(c) for c in range(ord(l1), ord(l2) + 1)] if l1 and l2 else [""]
            sigle |= {f"{pre}{n}{l}" for n in range(int(n1), int(n2) + 1) for l in lettere}
        else:
            sigle.add(pezzo)
    return sigle


def _da_registro_md(testo: str) -> set[str]:
    """Colonna «Sigle» delle tabelle Markdown del registro degli indirizzi."""
    sigle: set[str] = set()
    colonna = None
    for riga in testo.splitlines():
        if not riga.lstrip().startswith("|"):
            colonna = None
            continue
        celle = [c.strip() for c in riga.strip().strip("|").split("|")]
        if INTESTAZIONE_SIGLE in celle:
            colonna = celle.index(INTESTAZIONE_SIGLE)
            continue
        if colonna is None or colonna >= len(celle) or set(celle[colonna]) <= set("-: "):
            continue
        sigle |= set(re.findall(r"[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*", celle[colonna]))
    return sigle


def registro_sigle(cfg: Config, corsi: Iterable[Any]) -> frozenset[str]:
    """Tutte le sigle di fonte note (vedi docstring del modulo). `corsi` = oggetti Corso gia' validati."""
    sigle: set[str] = set()
    for corso in corsi:
        for p in corso.pillole():
            sigle |= {s for s in p.fonti if re.fullmatch(_SIGLA, s)}
    md = RADICE_PROGETTO / cfg.prendi("fonti_studente", "registro_indirizzi", tipo=str)
    if not md.is_file():
        raise ErroreConfigurazione(f"fonti_studente.registro_indirizzi: file assente {md}")
    dal_md = _da_registro_md(md.read_text(encoding="utf-8"))
    if not dal_md:
        raise ErroreDati(f"{md}: nessuna sigla nella colonna «{INTESTAZIONE_SIGLE}»")
    sigle |= dal_md
    introduzione = cfg.prendi("fonti_studente", "nota_sigle_bibliografia", tipo=str)
    bib = cfg.percorso_file("bibliografia")
    if bib.is_file():
        dati = leggi_json(bib)
        opere = dati.get("opere") if isinstance(dati, dict) else dati
        for o in opere if isinstance(opere, list) else []:
            nota = o.get("nota") if isinstance(o, dict) else None
            for testo in (nota.values() if isinstance(nota, dict) else [nota] if isinstance(nota, str) else []):
                if isinstance(testo, str):
                    sigle |= _da_note(testo, introduzione)
    return frozenset(sigle)


class Ripulitore:
    """Toglie le citazioni di fonte dai testi e dalle strutture JSON (stringhe dentro dict e liste)."""

    def __init__(self, sigle: Iterable[str], chiavi_fonte: Iterable[str] = ()):
        self.sigle = frozenset(sigle)
        self.chiavi_fonte = frozenset(chiavi_fonte)
        self._gruppo = re.compile(r"[ \t]*\[([^\[\]\n]{1,200})\]")
        self._tonde = re.compile(r"[ \t]*\(\s*\[([^\[\]\n]{1,200})\]\s*\)")

    def _e_citazione(self, dentro: str) -> bool:
        """Vero se ogni parte (separate da «;») e' una sigla del registro con al piu' pagine o celle («p.12-13»,
        «pp.46-47», «cella 35», «celle 59-60»), oppure un elenco di sole sigle separate da virgole."""
        for parte in (x.strip() for x in dentro.split(";")):
            m = _PARTE.fullmatch(parte)
            if m and m.group(1) in self.sigle:
                continue
            pezzi = [x.strip() for x in parte.split(",")]
            if len(pezzi) > 1 and all(x in self.sigle for x in pezzi):
                continue
            return False
        return True

    def testo(self, t: str) -> str:
        if "[" not in t:
            return t
        # le correzioni toccano solo il punto della rimozione (il resto del testo, codice compreso, resta com'e'):
        # 1) «(… [SIGLA])» o «([SIGLA])»: si toglie la citazione, e la parentesi se resta vuota
        nuovo = self._tonde.sub(lambda m: "" if self._e_citazione(m.group(1)) else m.group(0), t)
        # 2) lo spazio prima della citazione sparisce con lei: «completo [R11].» -> «completo.»
        nuovo = self._gruppo.sub(lambda m: "" if self._e_citazione(m.group(1)) else m.group(0), nuovo)
        if nuovo == t:
            return t
        return nuovo.lstrip() if t == t.lstrip() else nuovo

    def struttura(self, x: Any, chiave: str | None = None) -> Any:
        """Ripulisce stringhe, liste e dizionari. Sotto una chiave di CHIAVI_FONTE (es. «fonte» nello scenario di una
        lezione) un valore che e' tutto una citazione senza parentesi («GROQ-DOC», «COMP p.70; WP4 p.14») diventa
        vuoto: la shell potrebbe comporlo in un testo visibile. Altrove una parola uguale a una sigla resta (es. «LLM»)."""
        if isinstance(x, str):
            if chiave in self.chiavi_fonte and self._e_citazione(x):
                return ""
            return self.testo(x)
        if isinstance(x, list):
            return [self.struttura(v, chiave) for v in x]
        if isinstance(x, dict):
            return {k: self.struttura(v, k) for k, v in x.items()}
        return x

    def corpo_json(self, corpo: bytes) -> bytes:
        """Corpo di una risposta JSON ripulito (stesso JSON se non c'era nulla da togliere)."""
        if b"[" not in corpo:
            return corpo
        dati = json.loads(corpo)
        pulito = self.struttura(dati)
        if pulito == dati:
            return corpo
        return json.dumps(pulito, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
