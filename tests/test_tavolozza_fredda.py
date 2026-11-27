"""COLORI-RISERVA (decisioni di France del 27/11/2026): tavolozza fredda, «superato» distinguibile da ogni anello,
«Salute» sparita dai testi per lo studente (ora «Riserva» / «Reserve").

1. Nessun colore viola, lilla, violetto o indaco nel tema (webapp/app.css), nel blocco presentazione della config, nel kit
   delle animazioni e nelle scene (webapp/animazioni/*.js): per tinta (HSL) e per i codici citati da France.
2. Contrasto WCAG AA (>= 4,5:1) dei testi colorati nuovi del tema sui loro fondi.
3. Anelli della mappa: vicini ben distinti (CIEDE2000), stella bianca leggibile sopra (>= 3:1, WCAG 1.4.11).
4. «Superato» distinto da ogni anello per luminosita' (L*) e distanza di colore (CIEDE2000), anche come approfondimento
   (opacita' di app.css) e nel punto chiaro del suo gradiente; spunta bianca leggibile sopra.
5. Testi per lo studente: niente «salute/health» nei testi d'interfaccia e nella cornice dell'Officina; niente colori
   «viola/purple» nei testi delle lezioni (le scene non hanno piu' il viola).
Le soglie sono criteri di prova (scelti dall'agente COLORI-RISERVA, da ratificare), non valori del prodotto.
"""
from __future__ import annotations

import colorsys
import json
import math
import re

import pytest

from corso.config import RADICE_PROGETTO

# ------------------------------------------------------------------ criteri della prova
TINTA_VIOLA = (232.0, 320.0)  # gradi HSL: dall'indaco tendente al viola (#6366f1 = 239) al viola-magenta
SATURAZIONE_MINIMA = 0.15     # sotto e' un grigio (i grigi-blu del tema, es. #5b6684, non sono viola)
CODICI_DI_FRANCE = {"#6366f1", "#7c3aed", "#9333ea", "#8b5cf6"}  # citati nella decisione del 27/11/2026
SOGLIA_TESTO = 4.5            # WCAG 2.x AA, testo normale
SOGLIA_GRAFICA = 3.0          # WCAG 2.1 1.4.11, elementi grafici (stella bianca sugli anelli)
DE_ANELLI_VICINI = 15.0       # CIEDE2000 fra due anelli consecutivi (anche ultimo-primo, giro ciclico)
DE_ANELLI_TUTTI = 12.0        # CIEDE2000 fra due anelli qualsiasi
DE_SUPERATO = 20.0            # CIEDE2000 fra «superato» e il colore d'anello piu' vicino
DL_SUPERATO = 20.0            # differenza di luminosita' L* fra «superato» e l'anello piu' vicino per luminosita'
BIANCO = "#ffffff"

FORMATO = re.compile(r"#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b")
FORMATO_RGB = re.compile(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)")


# ------------------------------------------------------------------ colore: formule
def rgb(esadecimale: str) -> list[int]:
    h = esadecimale.lstrip("#")
    h = "".join(c * 2 for c in h) if len(h) == 3 else h
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def _lin(v: float) -> float:
    v /= 255
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def luminanza(c) -> float:
    r, g, b = (_lin(x) for x in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrasto(a: str, b: str) -> float:
    x, y = luminanza(rgb(a)), luminanza(rgb(b))
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)


def lab(c) -> tuple[float, float, float]:
    r, g, b = (_lin(x) for x in c)
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883

    def f(t):
        return t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))


def de2000(p, q) -> float:
    """Distanza di colore CIEDE2000 fra due colori Lab."""
    l1, a1, b1 = p
    l2, a2, b2 = q
    c1, c2 = math.hypot(a1, b1), math.hypot(a2, b2)
    cm = (c1 + c2) / 2
    g = 0.5 * (1 - math.sqrt(cm ** 7 / (cm ** 7 + 25 ** 7)))
    a1p, a2p = (1 + g) * a1, (1 + g) * a2
    c1p, c2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p, h2p = math.degrees(math.atan2(b1, a1p)) % 360, math.degrees(math.atan2(b2, a2p)) % 360
    dl, dc = l2 - l1, c2p - c1p
    if c1p * c2p == 0:
        dh = 0.0
    elif abs(h2p - h1p) <= 180:
        dh = h2p - h1p
    else:
        dh = h2p - h1p - 360 if h2p > h1p else h2p - h1p + 360
    dhh = 2 * math.sqrt(c1p * c2p) * math.sin(math.radians(dh / 2))
    lm, cmp_ = (l1 + l2) / 2, (c1p + c2p) / 2
    if c1p * c2p == 0:
        hm = h1p + h2p
    elif abs(h1p - h2p) <= 180:
        hm = (h1p + h2p) / 2
    else:
        hm = (h1p + h2p + 360) / 2 if h1p + h2p < 360 else (h1p + h2p - 360) / 2
    t = (1 - 0.17 * math.cos(math.radians(hm - 30)) + 0.24 * math.cos(math.radians(2 * hm))
         + 0.32 * math.cos(math.radians(3 * hm + 6)) - 0.20 * math.cos(math.radians(4 * hm - 63)))
    dth = 30 * math.exp(-((hm - 275) / 25) ** 2)
    rc = 2 * math.sqrt(cmp_ ** 7 / (cmp_ ** 7 + 25 ** 7))
    sl = 1 + 0.015 * (lm - 50) ** 2 / math.sqrt(20 + (lm - 50) ** 2)
    sc, sh = 1 + 0.045 * cmp_, 1 + 0.015 * cmp_ * t
    rt = -math.sin(math.radians(2 * dth)) * rc
    return math.sqrt((dl / sl) ** 2 + (dc / sc) ** 2 + (dhh / sh) ** 2 + rt * (dc / sc) * (dhh / sh))


def de(a: str, b: str) -> float:
    return de2000(lab(rgb(a)), lab(rgb(b)))


def ell(a: str) -> float:
    return lab(rgb(a))[0]


def mescola(colore: str, fondo: str, quota: float) -> str:
    """color-mix(in srgb, colore quota, fondo) e anche un colore con opacita' quota sopra il fondo."""
    a, b = rgb(colore), rgb(fondo)
    return "#" + "".join(f"{round(a[i] * quota + b[i] * (1 - quota)):02x}" for i in range(3))


def e_viola(c) -> bool:
    h, l, s = colorsys.rgb_to_hls(*(x / 255 for x in c))
    return s > SATURAZIONE_MINIMA and TINTA_VIOLA[0] <= h * 360 <= TINTA_VIOLA[1]


def colori_nel_testo(testo: str) -> list[tuple[str, list[int]]]:
    trovati = [(m.group(0).lower(), rgb(m.group(0))) for m in FORMATO.finditer(testo)]
    trovati += [(m.group(0), [int(x) for x in m.groups()]) for m in FORMATO_RGB.finditer(testo)]
    return trovati


# ------------------------------------------------------------------ fonti
def leggi(*parti) -> str:
    return RADICE_PROGETTO.joinpath(*parti).read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def tema() -> dict[str, str]:
    css = leggi("webapp", "app.css")
    radice = css[css.index(":root {"):css.index("}", css.index(":root {"))]
    return dict(re.findall(r"(--[\w-]+):\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}|\d+%|\.\d+|\d\.\d+)(?=[;\s])", radice))


@pytest.fixture(scope="module")
def presentazione() -> dict:
    return json.loads(leggi("config", "piattaforma.json"))["presentazione"]


def file_del_tema() -> dict[str, str]:
    file = {"webapp/app.css": leggi("webapp", "app.css"), "webapp/kit_animazioni.js": leggi("webapp", "kit_animazioni.js"),
            "config/piattaforma.json#presentazione": json.dumps([t for _, t in testi(json.loads(leggi("config", "piattaforma.json"))["presentazione"])])}
    for p in sorted((RADICE_PROGETTO / "webapp" / "animazioni").glob("*.js")):
        file[f"webapp/animazioni/{p.name}"] = p.read_text(encoding="utf-8")
    return file


# ------------------------------------------------------------------ 1. niente viola
def test_il_riconoscitore_del_viola_sa_dire_si_e_no():
    for c in CODICI_DI_FRANCE | {"#4f46e5", "#7e22ce", "#a855f7", "#c084fc", "#ede9fe"}:
        assert e_viola(rgb(c)), c
    for c in ["#1d4ed8", "#2563eb", "#0d9488", "#0ea5e9", "#5b6684", "#17203b", "#e11d48", "#f59e0b"]:
        assert not e_viola(rgb(c)), c


def test_nessun_colore_viola_nel_tema_nella_config_e_nelle_animazioni():
    trovati = []
    for nome, testo in file_del_tema().items():
        for codice, c in colori_nel_testo(testo):
            if e_viola(c) or codice in CODICI_DI_FRANCE:
                trovati.append(f"{nome}: {codice}")
    assert len(file_del_tema()) > 50  # tema, config, kit e tutte le scene
    assert trovati == []


# ------------------------------------------------------------------ 2. contrasto dei testi nuovi del tema
COPPIE_TESTO = [
    ("--primario", "--superficie"), ("--primario", "--sfondo-2"), ("--primario", "--primario-chiaro"),
    ("--su-primario", "--primario"), ("--su-primario", "--primario-scuro"),
    ("--ora-il-perche", "--superficie"), ("--ora-il-perche", "--superficie-2"),
    ("--distintivo-testo", "--distintivo-sfondo-1"), ("--distintivo-testo", "--distintivo-sfondo-2"),
    ("--livello2-testo", "--livello2-sfondo"), ("--neutro-testo", "--primario-chiaro"),
    ("--inchiostro", "--aiuto-sfondo"), ("--inchiostro", "--glossario-sfondo"), ("--primario", "--glossario-sfondo"),
]


@pytest.mark.parametrize("testo, fondo", COPPIE_TESTO)
def test_contrasto_aa_dei_testi_del_tema(tema, testo, fondo):
    assert contrasto(tema[testo], tema[fondo]) >= SOGLIA_TESTO, f"{testo} su {fondo}"


def test_contrasto_aa_della_palette_delle_animazioni_nei_ruoli_cambiati():
    js = leggi("webapp", "kit_animazioni.js")
    for ruolo in ("agente", "ragiona", "identita_2"):
        m = re.search(rf'{ruolo}: \{{ tinta: "(#\w+)", testo: "(#\w+)", chiaro: "(#\w+)" \}}', js)
        tinta, testo, chiaro = m.groups()
        for fondo in (BIANCO, chiaro):
            assert contrasto(testo, fondo) >= SOGLIA_TESTO, f"{ruolo}: {testo} su {fondo}"
        assert contrasto(BIANCO, tinta) >= SOGLIA_TESTO, f"{ruolo}: bianco sulla tinta"


# ------------------------------------------------------------------ 3. anelli
def test_anelli_vicini_distinti_e_stella_bianca_leggibile(presentazione):
    anelli = presentazione["colori_anelli"]
    n = len(anelli)
    assert n >= 6
    vicini = [de(anelli[i], anelli[(i + 1) % n]) for i in range(n)]
    tutti = [de(a, b) for i, a in enumerate(anelli) for b in anelli[i + 1:]]
    assert min(vicini) >= DE_ANELLI_VICINI, vicini
    assert min(tutti) >= DE_ANELLI_TUTTI, tutti
    assert min(contrasto(BIANCO, a) for a in anelli) >= SOGLIA_GRAFICA


# ------------------------------------------------------------------ 4. «superato» distinto da ogni anello
def varianti_superato(presentazione, tema) -> dict[str, str]:
    """Come appare uno spicchio superato: colore pieno, punto chiaro del gradiente, approfondimento (opacita')."""
    sup, fondo = presentazione["colori_stati"]["superato"], tema["--superficie"]
    quota = float(tema["--mappa-gradiente-chiaro-superato"].rstrip("%")) / 100
    return {"pieno": sup, "punto chiaro": mescola(sup, fondo, quota),
            "approfondimento": mescola(sup, fondo, float(tema["--bonus-opacita-superato"]))}


def test_superato_distinto_da_ogni_anello_per_luminosita_e_colore(presentazione, tema):
    anelli = presentazione["colori_anelli"]
    v = varianti_superato(presentazione, tema)
    for nome in ("pieno", "punto chiaro"):
        assert min(de(v[nome], a) for a in anelli) >= DE_SUPERATO, nome
        assert min(abs(ell(v[nome]) - ell(a)) for a in anelli) >= DL_SUPERATO, nome
    # approfondimento superato contro gli approfondimenti non superati (stessa trama, colore d'anello con --bonus-opacita)
    bonus = [mescola(a, tema["--superficie"], float(tema["--bonus-opacita"])) for a in anelli]
    assert min(de(v["approfondimento"], b) for b in bonus) >= DE_SUPERATO
    # spunta bianca (--spunta-superato = --superficie) leggibile su tutte le varianti
    for nome, colore in v.items():
        assert contrasto(tema["--superficie"], colore) >= SOGLIA_TESTO, nome


def test_superato_lontano_anche_dagli_altri_stati(presentazione):
    stati = presentazione["colori_stati"]
    for altro in ("in_corso", "non_superato", "da_iniziare"):
        assert de(stati["superato"], stati[altro]) >= DE_SUPERATO, altro


def test_la_prova_del_superato_sa_diventare_rossa(presentazione):
    """Il verde di prima (#10b981) era vicino agli anelli teal/verdi: la prova lo boccia."""
    anelli = presentazione["colori_anelli"]
    assert min(abs(ell("#10b981") - ell(a)) for a in anelli) < DL_SUPERATO


def test_formula_ciede2000_sulle_coppie_di_riferimento():
    # Sharma, Wu, Dalal (2005), tabella dei dati di prova: coppie 1, 3, 7
    assert de2000((50, 2.6772, -79.7751), (50, 0, -82.7485)) == pytest.approx(2.0425, abs=1e-4)
    assert de2000((50, 2.5, 0), (50, 0, -2.5)) == pytest.approx(4.3065, abs=1e-4)
    assert de2000((50, 0, 0), (50, -1, 2)) == pytest.approx(2.3669, abs=1e-4)


# ------------------------------------------------------------------ 5. testi per lo studente
PAROLE_SALUTE = re.compile(r"\b(salute|health)\b", re.IGNORECASE)


def testi(nodo, percorso=""):
    if isinstance(nodo, dict):
        for k, v in nodo.items():
            if not k.startswith("_"):
                yield from testi(v, f"{percorso}.{k}")
    elif isinstance(nodo, list):
        for i, v in enumerate(nodo):
            yield from testi(v, f"{percorso}[{i}]")
    elif isinstance(nodo, str):
        yield percorso, nodo


def test_salute_sparita_dai_testi_d_interfaccia_e_dalla_cornice():
    trovati = []
    for nome in ("config/interfaccia.json", "dati/officina/cornice_officina.json"):
        for percorso, testo in testi(json.loads(leggi(*nome.split("/")))):
            if PAROLE_SALUTE.search(re.sub(r"\{\w+\}", "", testo)):  # i segnaposto {salute} sono nomi interni
                trovati.append(f"{nome}{percorso}: {testo[:60]}")
    assert trovati == []
    interfaccia = json.loads(leggi("config", "interfaccia.json"))
    assert interfaccia["salute"] == {"it": "Riserva", "en": "Reserve"}  # la chiave interna resta: dati e codice invariati


COLORE_VIOLA_NEI_TESTI = re.compile(
    r"\b(purple|violet|lilac|lilla|indaco|indigo)\b|\b(riquadr\w*|rettangol\w*|cerchi\w*|color\w*|diventa(no)?) viola\b",
    re.IGNORECASE)


def test_nessun_colore_viola_nei_testi_delle_lezioni_e_dei_corsi():
    file = sorted((RADICE_PROGETTO / "dati" / "lezioni").glob("*.json"))
    file += sorted((RADICE_PROGETTO / "dati" / "officina" / "lezioni").glob("*.json"))
    file += [RADICE_PROGETTO / "dati" / "corso_v1.json", RADICE_PROGETTO / "dati" / "officina" / "corso_officina.json"]
    trovati = []
    for p in file:
        for percorso, testo in testi(json.loads(p.read_text(encoding="utf-8"))):
            if COLORE_VIOLA_NEI_TESTI.search(testo):
                trovati.append(f"{p.name}{percorso}")
    assert len(file) > 100
    assert trovati == []
    assert COLORE_VIOLA_NEI_TESTI.search("un solo riquadro diventa viola (AI)")  # la prova sa diventare rossa
    assert not COLORE_VIOLA_NEI_TESTI.search("Quale progetto viola il principio?")  # il verbo non e' un colore
