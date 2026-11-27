"""Copia del progetto con i file serviti al browser SENZA commenti (NASCONDI-PROTEZIONI, prova esplicita).

Il server in profilo beta serve i file statici senza commenti (corso/senza_commenti.py, copia in memoria). Per provare
che shell e animazioni funzionano IDENTICHE anche cosi', questo strumento crea una copia del progetto in cui i file
che il browser riceve (webapp/*.js, webapp/*.css, webapp/index.html, webapp/animazioni/*.js, esercizi/webapp/*) sono
sostituiti dalla loro versione senza commenti, la STESSA che il server servirebbe; poi le prove di sempre
(tests_js/prova_animazioni.mjs, protezioni_shell.mjs, misura_testi.mjs, i collaudi con Chrome) si lanciano da li'.

Uso (dalla radice del progetto, con l'ambiente virtuale attivo):
    python strumenti/copia_senza_commenti.py CARTELLA_DI_DESTINAZIONE
La destinazione non deve esistere (mai sovrascrivere). Esclusi: .git, stati degli studenti, cache. Stampa quanti file
ha ripulito e quanti byte di commenti ha tolto. Codice d'uscita 0; 1 se la destinazione esiste gia'.
"""
from __future__ import annotations

import shutil
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.senza_commenti import PER_TIPO  # noqa: E402

ESCLUSI = (".git", "__pycache__", ".pytest_cache", "node_modules", "stato_studenti*", "registro_accessi", "*.pyc")
# file serviti al browser: (cartella relativa, schema, tipo) come in corso/app.py e esercizi/motore/portale.py
SERVITI = (("webapp", "*.js", "text/javascript"), ("webapp", "*.css", "text/css"), ("webapp", "*.html", "text/html"),
           ("webapp/animazioni", "*.js", "text/javascript"), ("esercizi/webapp", "*.js", "text/javascript"),
           ("esercizi/webapp", "*.css", "text/css"))


def copia(destinazione: Path, radice: Path) -> tuple[int, int]:
    """Crea la copia; restituisce (file ripuliti, byte tolti)."""
    shutil.copytree(radice, destinazione, ignore=shutil.ignore_patterns(*ESCLUSI), symlinks=True)
    file, tolti = 0, 0
    for cartella, schema, tipo in SERVITI:
        for f in sorted((destinazione / cartella).glob(schema)):
            testo = f.read_text(encoding="utf-8")
            senza = PER_TIPO[tipo](testo, str(f))
            f.write_text(senza, encoding="utf-8")
            file += 1
            tolti += len(testo.encode("utf-8")) - len(senza.encode("utf-8"))
    return file, tolti


def main(argomenti: list[str] | None = None) -> int:
    argomenti = sys.argv[1:] if argomenti is None else argomenti
    if len(argomenti) != 1:
        print(__doc__)
        return 1
    destinazione = Path(argomenti[0])
    if destinazione.exists():
        print(f"la destinazione {destinazione} esiste gia': scegline una nuova")
        return 1
    file, tolti = copia(destinazione, RADICE)
    print(f"copia senza commenti in {destinazione}: {file} file ripuliti, {tolti} byte di commenti tolti")
    return 0


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
