"""File della webapp serviti SENZA commenti (NASCONDI-PROTEZIONI, decisione di France del 27/11/2026).

Nel profilo beta nessun file che arriva al browser deve spiegare le protezioni: i commenti di sviluppo (che le
raccontano) restano nei file su disco, ma il server serve una copia senza commenti, costruita in memoria all'avvio
(config protezioni.file_senza_commenti; in alpha i file escono come sono, commentati).

Tre funzioni pure, una per linguaggio, senza librerie esterne:
  - togli_commenti_js: legge il JavaScript carattere per carattere tenendo conto di stringhe '…' e "…", template
    literal `…${…}…` (anche annidati), espressioni regolari /…/ (con le classi […]) e commenti // e /* */;
    toglie solo i commenti. Un commento a blocco che conteneva un a-capo diventa un a-capo (le regole di
    inserimento automatico del punto e virgola non cambiano); una riga che conteneva solo un commento sparisce.
  - togli_commenti_css: commenti /* */ fuori dalle stringhe.
  - togli_commenti_html: commenti <!-- --> fuori da <script> e <style>; dentro, le due funzioni sopra.
Un commento non chiuso, o una stringa/regex/template non chiusi, sono un errore esplicito (ErroreDati): il server
non parte con un file che non sa leggere, mai una copia rovinata in silenzio.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Callable

from fastapi.responses import FileResponse, Response

from .config import Config
from .errori import ErroreDati

# parole dopo le quali una "/" apre un'espressione regolare (e non e' una divisione)
PAROLE_PRIMA_DI_REGEX = frozenset({
    "return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else",
    "yield", "await"})
_CARATTERI_NOME = re.compile(r"[A-Za-z0-9_$\u0080-￿]")


def _riga_vuota_prima(uscita: list[str]) -> int | None:
    """Se in `uscita` dall'ultimo a-capo ci sono solo spazi, quanti caratteri sono (per togliere la riga intera)."""
    n = 0
    for pezzo in reversed(uscita):
        for c in reversed(pezzo):
            if c == "\n":
                return n
            if c not in " \t":
                return None
            n += 1
    return n  # inizio del file


def _togli_spazi_finali(uscita: list[str]) -> None:
    while uscita and uscita[-1][-1:] in (" ", "\t"):
        uscita[-1] = uscita[-1].rstrip(" \t")
        if not uscita[-1]:
            uscita.pop()


def _togli_coda(uscita: list[str], n: int) -> None:
    while n > 0:
        ultimo = uscita[-1]
        if len(ultimo) <= n:
            n -= len(ultimo)
            uscita.pop()
        else:
            uscita[-1] = ultimo[:-n]
            n = 0


def togli_commenti_js(testo: str, nome: str = "<js>") -> str:
    uscita: list[str] = []
    i, n = 0, len(testo)
    ultimo = ""  # ultimo token significativo: "nome:<parola>", "num", ")", "]", "}", oppure un segno
    pila: list[int] = []  # profondita' delle graffe aperte dentro ogni ${ di template literal
    graffe = 0

    def errore(cosa: str, da: int) -> ErroreDati:
        riga = testo.count("\n", 0, da) + 1
        return ErroreDati(f"{nome}: {cosa} non chiuso alla riga {riga}: il file non si puo' servire senza commenti")

    def regex_possibile() -> bool:
        if ultimo.startswith("nome:"):
            return ultimo[5:] in PAROLE_PRIMA_DI_REGEX
        return ultimo not in ("num", ")", "]", "}", "stringa", "template", "regex")

    def leggi_template(da: int) -> int:
        """Da dopo il ` di apertura (o dopo la } che chiude un ${): copia fino al ` di chiusura o a un ${."""
        j = da
        while j < n:
            c = testo[j]
            if c == "\\":
                j += 2
                continue
            if c == "`":
                return j + 1
            if c == "$" and j + 1 < n and testo[j + 1] == "{":
                return j + 2
            j += 1
        raise errore("template literal", da)

    while i < n:
        c = testo[i]
        d = testo[i + 1] if i + 1 < n else ""
        if c == "/" and d in "/*":
            fine_blocco = d == "*"
            if fine_blocco:
                fine = testo.find("*/", i + 2)
                if fine < 0:
                    raise errore("commento /*", i)
                corpo = testo[i:fine + 2]
                j = fine + 2
            else:
                fine = testo.find("\n", i)
                j = n if fine < 0 else fine
                corpo = testo[i:j]
            vuota = _riga_vuota_prima(uscita)
            dopo = testo[j:j + 1]
            # resto della riga dopo un commento a blocco: solo spazi fino all'a-capo?
            k = j
            while k < n and testo[k] in " \t":
                k += 1
            fine_riga = k >= n or testo[k] == "\n"
            if vuota is not None and fine_riga:
                _togli_coda(uscita, vuota)  # riga fatta solo di commento: sparisce, a-capo compreso
                i = k + 1
                continue
            if fine_riga:  # codice e poi commento fino a fine riga: via anche gli spazi prima (l'a-capo resta)
                _togli_spazi_finali(uscita)
                i = k
                continue
            if "\n" in corpo and fine_blocco:
                uscita.append("\n")
            elif fine_blocco and dopo not in ("", " ", "\t", "\n") and uscita and uscita[-1][-1:] not in (" ", "\t", "\n"):
                uscita.append(" ")
            i = j
            continue
        if c in "'\"":
            j = i + 1
            while j < n and testo[j] != c:
                if testo[j] == "\\":
                    j += 1
                elif testo[j] == "\n":
                    raise errore("stringa", i)
                j += 1
            if j >= n:
                raise errore("stringa", i)
            uscita.append(testo[i:j + 1])
            ultimo = "stringa"
            i = j + 1
            continue
        if c == "`":
            j = leggi_template(i + 1)
            uscita.append(testo[i:j])
            if testo[j - 1] == "{":
                pila.append(graffe)
                graffe = 0
                ultimo = "("  # dentro ${ ... } si ricomincia un'espressione
            else:
                ultimo = "template"
            i = j
            continue
        if c == "}" and pila and graffe == 0:
            j = leggi_template(i + 1)
            uscita.append(testo[i:j])
            if testo[j - 1] == "{":
                ultimo = "("
            else:
                graffe = pila.pop()
                ultimo = "template"
            i = j
            continue
        if c == "/" and regex_possibile():
            j = i + 1
            classe = False
            while j < n:
                x = testo[j]
                if x == "\\":
                    j += 2
                    continue
                if x == "\n":
                    raise errore("espressione regolare", i)
                if classe:
                    classe = x != "]"
                elif x == "[":
                    classe = True
                elif x == "/":
                    break
                j += 1
            if j >= n:
                raise errore("espressione regolare", i)
            j += 1
            while j < n and _CARATTERI_NOME.match(testo[j]):
                j += 1  # bandierine (g, i, m, s, u, y, d, v)
            uscita.append(testo[i:j])
            ultimo = "regex"
            i = j
            continue
        if _CARATTERI_NOME.match(c):
            j = i + 1
            while j < n and _CARATTERI_NOME.match(testo[j]):
                j += 1
            parola = testo[i:j]
            ultimo = "num" if c.isdigit() else "nome:" + parola
            uscita.append(parola)
            i = j
            continue
        if c == "." and d.isdigit():
            ultimo = "num"
        elif c not in " \t\r\n":
            if c == "{":
                graffe += 1
            elif c == "}":
                graffe -= 1
            ultimo = c
        uscita.append(c)
        i += 1
    return "".join(uscita)


def togli_commenti_css(testo: str, nome: str = "<css>") -> str:
    uscita: list[str] = []
    i, n = 0, len(testo)
    while i < n:
        c = testo[i]
        if c in "'\"":
            j = i + 1
            while j < n and testo[j] != c:
                j += 2 if testo[j] == "\\" else 1
            if j >= n:
                raise ErroreDati(f"{nome}: stringa non chiusa alla riga {testo.count(chr(10), 0, i) + 1}")
            uscita.append(testo[i:j + 1])
            i = j + 1
            continue
        if c == "/" and testo[i + 1:i + 2] == "*":
            fine = testo.find("*/", i + 2)
            if fine < 0:
                raise ErroreDati(f"{nome}: commento /* non chiuso alla riga {testo.count(chr(10), 0, i) + 1}")
            j = fine + 2
            k = j
            while k < n and testo[k] in " \t":
                k += 1
            vuota = _riga_vuota_prima(uscita)
            if vuota is not None and (k >= n or testo[k] == "\n"):
                _togli_coda(uscita, vuota)
                i = k + 1
            else:
                if uscita and uscita[-1][-1:] not in (" ", "\t", "\n") and testo[j:j + 1] not in ("", " ", "\t", "\n"):
                    uscita.append(" ")
                i = j
            continue
        uscita.append(c)
        i += 1
    return "".join(uscita)


_COMMENTO_HTML = re.compile(r"<!--(?:(?!-->).)*-->", re.DOTALL)  # mai oltre il primo -->
_RIGA_COMMENTO_HTML = re.compile(r"[ \t]*<!--(?:(?!-->).)*-->[ \t]*\n", re.DOTALL)
_BLOCCO_HTML = re.compile(r"<(script|style)\b[^>]*>(.*?)</\1\s*>", re.IGNORECASE | re.DOTALL)


def togli_commenti_html(testo: str, nome: str = "<html>") -> str:
    """Commenti <!-- --> fuori da <script>/<style>; dentro, JS e CSS come sopra."""
    pezzi: list[str] = []
    pos = 0

    def senza_commenti_html(t: str) -> str:
        if t.count("<!--") != len(_COMMENTO_HTML.findall(t)):
            raise ErroreDati(f"{nome}: commento <!-- non chiuso")
        t = _RIGA_COMMENTO_HTML.sub(lambda m: "" if _a_inizio_riga(t, m.start()) else "\n", t)
        return _COMMENTO_HTML.sub("", t)

    for m in _BLOCCO_HTML.finditer(testo):
        pezzi.append(senza_commenti_html(testo[pos:m.start(2)]))
        interno = m.group(2)
        pezzi.append(togli_commenti_js(interno, nome) if m.group(1).lower() == "script" else togli_commenti_css(interno, nome))
        pos = m.end(2)
    pezzi.append(senza_commenti_html(testo[pos:]))
    return "".join(pezzi)


def _a_inizio_riga(t: str, da: int) -> bool:
    return da == 0 or t[da - 1] == "\n"


PER_TIPO: dict[str, Callable[[str, str], str]] = {
    "text/javascript": togli_commenti_js, "text/css": togli_commenti_css, "text/html": togli_commenti_html}


class FileServiti:
    """I file statici della webapp come li riceve il browser (protezioni.file_senza_commenti).

    Attivo: all'avvio legge una volta i file e tiene in memoria la copia senza commenti; `contenuto` la restituisce.
    Spento (alpha): `contenuto` restituisce None e il server serve il file su disco cosi' com'e' (commentato)."""

    def __init__(self, cfg: Config):
        self.attivo = cfg.prendi("protezioni", "file_senza_commenti", "attivo", tipo=bool)
        self._copie: dict[Path, bytes] = {}

    def prepara(self, file: dict[Path, str]) -> None:
        """file: percorso -> tipo (media type). Errore esplicito se un tipo non e' previsto o un file non si legge."""
        if not self.attivo:
            return
        for percorso, tipo in file.items():
            if tipo not in PER_TIPO:
                raise ErroreDati(f"protezioni.file_senza_commenti: tipo '{tipo}' di {percorso} non previsto {sorted(PER_TIPO)}")
            testo = percorso.read_text(encoding="utf-8")
            self._copie[percorso.resolve()] = PER_TIPO[tipo](testo, str(percorso)).encode("utf-8")

    def contenuto(self, percorso: Path) -> bytes | None:
        if not self.attivo:
            return None
        chiave = percorso.resolve()
        if chiave not in self._copie:
            raise ErroreDati(f"protezioni.file_senza_commenti: {percorso} non preparato all'avvio")
        return self._copie[chiave]

    def risposta(self, percorso: Path, tipo: str, intestazioni: dict[str, str] | None = None) -> Response:
        """La risposta per il browser: copia senza commenti se attivo, altrimenti il file su disco."""
        copia = self.contenuto(percorso)
        if copia is None:
            return FileResponse(percorso, media_type=tipo, headers=intestazioni)
        return Response(copia, media_type=tipo, headers=intestazioni)

    def testo_js(self, testo: str, nome: str) -> str:
        """Un modulo JS costruito dal server (es. l'avviso del server vecchio): senza commenti se attivo."""
        return togli_commenti_js(testo, nome) if self.attivo else testo
