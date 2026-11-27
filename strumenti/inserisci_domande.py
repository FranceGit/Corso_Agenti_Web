"""Inserisce nel corso (dati/corso_v1.json, fonte di verita') le domande scritte dagli autori.

Uso (dalla radice del progetto):
    python strumenti/inserisci_domande.py --verifica strumenti/domande_autori/lotto_a.json [altri lotti...]
    python strumenti/inserisci_domande.py strumenti/domande_autori/*.json

OFFICINA (livello 2): se TUTTE le domande dei lotti stanno in pillole PO<u>.<n>, il bersaglio e' il corso
dell'Officina (config: officina.file_corso, con knowledge graph e lezioni dell'Officina); lotti misti fra i due
livelli sono rifiutati. Vedi CONTRATTO_CONTENUTI_OFFICINA.md.

Un lotto e' un file JSON con una lista di domande nel formato del corso (corso/modello.py, classe Domanda),
con "origine": "autori". Ogni domanda va nella pillola che dichiara; se una domanda con lo stesso id e
origine "autori" c'e' gia', viene sostituita (cosi' un lotto si puo' correggere e reinserire).

Prima di scrivere si costruisce il corso con le domande inserite e si carica il catalogo vero su quella
copia: si scrive SOLO se ogni domanda del lotto e' erogabile (distrattori classificati, regola delle bande,
concetto principale, aiuto valido, striscia, testi IT/EN completi). Altrimenti si stampa, per ogni domanda,
il motivo, e il corso non cambia. Con --verifica si controlla soltanto.

OFFICINA, forma delle opzioni (RITOCCHI-BIBBIA 24/11/2026, regola R34 della Bibbia, C5 Q1: «opzioni lunghe uguali»):
per le domande delle pillole nelle fasce di config officina.domande_lunghezza_opzioni.fasce (il nucleo, anche degli
anelli futuri), in ogni livello ogni opzione deve stare entro la tolleranza (frazione) dalla media delle lunghezze
delle opzioni del livello, in caratteri, in ogni lingua elencata. Un livello fuori misura ferma l'inserimento come una
domanda non erogabile (riga «OPZIONI FUORI MISURA»): chi e' sveglio indovinerebbe la risposta dalla forma.

LIVELLO 1, stessa regola (L1 TRENTA 25/11/2026, decisione di France): con officina.domande_lunghezza_opzioni.livello1
true la stessa tolleranza e le stesse lingue valgono per tutte le domande dei lotti del livello 1 (nessun filtro per
fascia: il livello 1 non ha fasce). Unica deroga: le voci di eccezioni_livello1 (domanda, livello della domanda, lingua,
_why obbligatorio), dichiarate una per una in config e mai implicite.

INDIZI DI FORMA (INDIZI-L1 27/11/2026, decisione di France): dopo l'inserimento si misurano, sulle domande erogabili del
corso di destinazione (livello 1 e livello 2 della domanda separati), le quote in cui vince chi sceglie la piu' lunga,
la piu' corta, l'unica senza parole assolute, quella con piu' parole della domanda (config domande.indizi_forma). Se il
corso con il lotto uscisse da una soglia, riga «INDIZI DI FORMA» e corso non modificato.
"""
from __future__ import annotations

import copy
import json
import re
import sys
import tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.catalogo import Catalogo  # noqa: E402
from corso.config import FILE_CONFIG, Config, leggi_json  # noqa: E402
from corso.lingua import risolvi  # noqa: E402
from corso.modello import Domanda  # noqa: E402

ORIGINE = "autori"


class ErroreInserimento(Exception):
    pass


def leggi_lotti(percorsi: list[Path]) -> list[dict]:
    domande: list[dict] = []
    for p in percorsi:
        dati = leggi_json(p)
        if not isinstance(dati, list):
            raise ErroreInserimento(f"{p}: un lotto deve essere una lista di domande")
        domande.extend(dati)
    ids = [d.get("id") for d in domande]
    doppi = sorted({i for i in ids if ids.count(i) > 1})
    if doppi:
        raise ErroreInserimento(f"id ripetuti nei lotti: {doppi}")
    return domande


def inserisci(corso: dict, domande: list[dict]) -> dict:
    """Copia del corso con le domande inserite (o sostituite, se gia' presenti con origine 'autori')."""
    nuovo = copy.deepcopy(corso)
    pillole = {p["id"]: p for m in nuovo["moduli"] for p in m["pillole"]}
    esistenti = {d["id"]: (p["id"], d) for p in pillole.values() for d in p["domande"]}
    for d in domande:
        Domanda.model_validate(d)
        if d["origine"] != ORIGINE:
            raise ErroreInserimento(f"{d['id']}: origine '{d['origine']}', attesa '{ORIGINE}'")
        if d["pillola"] not in pillole:
            raise ErroreInserimento(f"{d['id']}: pillola {d['pillola']} inesistente")
        if d["id"] in esistenti:
            pid, vecchia = esistenti[d["id"]]
            if vecchia["origine"] != ORIGINE:
                raise ErroreInserimento(f"{d['id']}: id gia' usato da una domanda con origine '{vecchia['origine']}'")
            pillole[pid]["domande"] = [x for x in pillole[pid]["domande"] if x["id"] != d["id"]]
        pillole[d["pillola"]]["domande"].append(d)
    return nuovo


def livello_dei_lotti(domande: list[dict]) -> int:
    """2 se tutte le domande sono dell'Officina (pillole PO...), 1 se nessuna; lotti misti: errore."""
    officina = [str(d.get("pillola", "")).startswith("PO") for d in domande]
    if all(officina) and officina:
        return 2
    if any(officina):
        raise ErroreInserimento("lotti misti: domande del livello 1 e dell'Officina vanno inserite in due passate")
    return 1


def config_del_livello(dati_config: dict, livello: int) -> dict:
    """Config con corso, knowledge graph e lezioni del livello (per il 2: sezione officina)."""
    dati = copy.deepcopy(dati_config)
    if livello == 2:
        o = dati["officina"]
        dati["percorsi_file"].update(corso=o["file_corso"], knowledge_graph=o["file_knowledge_graph"],
                                     cartella_lezioni=o["cartella_lezioni"])
    return dati


def catalogo_su(corso: dict, dati_config: dict) -> Catalogo:
    """Catalogo vero caricato su una copia del corso (file temporaneo), senza toccare dati/."""
    cartella = Path(tempfile.mkdtemp(prefix="inserisci_domande_"))
    f = cartella / "corso.json"
    f.write_text(json.dumps(corso, ensure_ascii=False), encoding="utf-8")
    dati = copy.deepcopy(dati_config)
    dati["percorsi_file"]["corso"] = str(f)  # percorso assoluto: Path(radice) / assoluto = assoluto
    return Catalogo(Config(dati, "config con corso temporaneo"))


def opzioni_fuori_misura(corso: dict, domande: list[dict], dati_config: dict, *, livello: int) -> dict[str, list[str]]:
    """{id domanda: [motivi]} per i livelli con un'opzione fuori dalla tolleranza di lunghezza (vedi docstring del
    modulo). Livello 2 (Officina): solo le domande delle pillole nelle fasce della regola; le altre non si guardano.
    Livello 1: tutte le domande se la regola e' attiva (livello1), salvo le eccezioni dichiarate (eccezioni_livello1).
    Regola letta dalla config con accesso stretto: una chiave mancante e' un errore che la nomina, mai un valore di
    ripiego."""
    cfg = Config(dati_config, "config")
    regola = ("officina", "domande_lunghezza_opzioni")
    toll = cfg.prendi(*regola, "tolleranza", tipo=(int, float))
    lingue = cfg.prendi(*regola, "lingue", tipo=list)
    if not 0 < toll < 1:
        raise ErroreInserimento(f"officina.domande_lunghezza_opzioni.tolleranza: {toll} fuori da (0, 1)")
    if livello == 2:
        fasce = cfg.prendi(*regola, "fasce", tipo=list)
        fascia_di = {p["id"]: p.get("fascia") for m in corso["moduli"] for p in m["pillole"]}
        da_guardare = [d for d in domande if fascia_di.get(d["pillola"]) in fasce]
        eccezioni: set[tuple[str, str, str]] = set()
    elif livello == 1:
        da_guardare = domande if cfg.prendi(*regola, "livello1", tipo=bool) else []
        eccezioni = set()
        for e in cfg.prendi(*regola, "eccezioni_livello1", tipo=list):
            if not (isinstance(e, dict) and str(e.get("_why", "")).strip() and e.get("livello") in ("livello1", "livello2")
                    and e.get("lingua") in lingue and e.get("domanda")):
                raise ErroreInserimento(f"officina.domande_lunghezza_opzioni.eccezioni_livello1: voce non valida {e} "
                                        "(servono domanda, livello livello1/livello2, lingua della regola, _why)")
            eccezioni.add((e["domanda"], e["livello"], e["lingua"]))
    else:
        raise ErroreInserimento(f"livello {livello} sconosciuto (1 o 2)")
    esiti: dict[str, list[str]] = {}
    for d in da_guardare:
        motivi = []
        for parte in ("livello1", "livello2"):
            opzioni = d[parte]["opzioni"]
            for lingua in lingue:
                if (d["id"], parte, lingua) in eccezioni:
                    continue
                lunghezze = {o["id"]: len(o["testo"][lingua]) for o in opzioni}
                media = sum(lunghezze.values()) / len(lunghezze)
                fuori = [f"{oid} {n}" for oid, n in lunghezze.items() if abs(n - media) > toll * media]
                if fuori:
                    motivi.append(f"{parte} [{lingua}] media {media:.0f} caratteri, ammesso "
                                  f"{media * (1 - toll):.0f}-{media * (1 + toll):.0f}: fuori {', '.join(fuori)}")
        if motivi:
            esiti[d["id"]] = motivi
    return esiti


def regola_indizi(dati_config: dict) -> dict:
    """Soglie e parametri di domande.indizi_forma, letti con accesso stretto (chiave mancante = errore che la nomina)."""
    cfg = Config(dati_config, "config")
    r = ("domande", "indizi_forma")
    regola = {k: cfg.prendi(*r, k, tipo=(int, float)) for k in (
        "soglia_massima_giusta_piu_lunga", "soglia_minima_giusta_piu_corta", "soglia_massima_unica_senza_assoluti",
        "soglia_massima_parole_riprese")}
    for k, v in regola.items():
        if isinstance(v, bool) or not 0 < v < 1:
            raise ErroreInserimento(f"domande.indizi_forma.{k}: {v} fuori da (0, 1)")
    for k in ("casi_minimi_unica_senza_assoluti", "lettere_minime_parola_ripresa"):
        v = cfg.prendi(*r, k, tipo=int)
        if isinstance(v, bool) or v < 1:
            raise ErroreInserimento(f"domande.indizi_forma.{k}: {v} deve essere un intero >= 1")
        regola[k] = v
    parole = cfg.prendi(*r, "parole_assolute", tipo=list)
    if not parole or not all(isinstance(x, str) and x.strip() for x in parole):
        raise ErroreInserimento("domande.indizi_forma.parole_assolute: serve un elenco non vuoto di parole")
    regola["assolute"] = re.compile(r"\b(" + "|".join(re.escape(x.strip()) for x in parole) + r")\b", re.IGNORECASE)
    regola["lingua"] = cfg.prendi(*r, "lingua", tipo=str)
    return regola


def misura_indizi(livelli: list[tuple[str, list[tuple[str, bool]]]], regola: dict) -> dict:
    """Quote degli indizi di forma su una lista di livelli (testo della domanda, [(testo dell'opzione, corretta)]).
    Pareggi: la domanda conta 1/k per ciascuna delle k opzioni a pari merito (chi sceglie a caso fra quelle)."""
    parole = lambda t: set(re.findall(rf"[^\W\d_]{{{regola['lettere_minime_parola_ripresa']},}}", t.lower()))  # noqa: E731
    tot = {"n": 0, "piu_lunga": 0.0, "piu_corta": 0.0, "parole_riprese": 0.0, "casi_unica": 0, "giuste_unica": 0}

    def quota(valori: list[int], corrette: list[bool], scelto: int) -> float:
        k = valori.count(scelto)
        return sum(c for v, c in zip(valori, corrette) if v == scelto) / k

    for domanda, opzioni in livelli:
        corrette = [c for _, c in opzioni]
        lunghezze = [len(t) for t, _ in opzioni]
        riprese = [len(parole(t) & parole(domanda)) for t, _ in opzioni]
        tot["n"] += 1
        tot["piu_lunga"] += quota(lunghezze, corrette, max(lunghezze))
        tot["piu_corta"] += quota(lunghezze, corrette, min(lunghezze))
        tot["parole_riprese"] += quota(riprese, corrette, max(riprese))
        senza = [c for t, c in opzioni if not regola["assolute"].search(t)]
        if len(senza) == 1:
            tot["casi_unica"] += 1
            tot["giuste_unica"] += senza[0]
    n = tot["n"] or 1
    return {"n": tot["n"], "giusta_piu_lunga": tot["piu_lunga"] / n, "giusta_piu_corta": tot["piu_corta"] / n,
            "parole_riprese": tot["parole_riprese"] / n, "casi_unica_senza_assoluti": tot["casi_unica"],
            "unica_senza_assoluti": tot["giuste_unica"] / tot["casi_unica"] if tot["casi_unica"] else None}


def livelli_del_catalogo(cat: Catalogo, lingua: str) -> dict[str, list[tuple[str, list[tuple[str, bool]]]]]:
    """Le domande erogabili del catalogo, per livello della domanda, come testi nella lingua di misura."""
    livelli: dict[str, list] = {"livello1": [], "livello2": []}
    for p in cat.corso.pillole():
        for d in cat.domande_erogabili(p.id):
            for nome in livelli:
                liv = getattr(d, nome)
                livelli[nome].append((risolvi(liv.domanda, lingua),
                                      [(risolvi(o.testo, lingua), o.corretta) for o in liv.opzioni]))
    return livelli


def indizi_fuori_soglia(cat: Catalogo, dati_config: dict) -> tuple[dict[str, dict], list[str]]:
    """(misure per livello della domanda, motivi fuori soglia) delle domande erogabili del catalogo."""
    regola = regola_indizi(dati_config)
    misure, motivi = {}, []
    for nome, livelli in livelli_del_catalogo(cat, regola["lingua"]).items():
        m = misure[nome] = misura_indizi(livelli, regola)
        if not m["n"]:
            continue
        if m["giusta_piu_lunga"] > regola["soglia_massima_giusta_piu_lunga"]:
            motivi.append(f"{nome}: giusta piu' lunga {m['giusta_piu_lunga']:.3f} > {regola['soglia_massima_giusta_piu_lunga']}")
        if m["giusta_piu_corta"] < regola["soglia_minima_giusta_piu_corta"]:
            motivi.append(f"{nome}: giusta piu' corta {m['giusta_piu_corta']:.3f} < {regola['soglia_minima_giusta_piu_corta']}")
        if m["parole_riprese"] > regola["soglia_massima_parole_riprese"]:
            motivi.append(f"{nome}: parole riprese dalla domanda {m['parole_riprese']:.3f} > {regola['soglia_massima_parole_riprese']}")
        if (m["casi_unica_senza_assoluti"] >= regola["casi_minimi_unica_senza_assoluti"]
                and m["unica_senza_assoluti"] > regola["soglia_massima_unica_senza_assoluti"]):
            motivi.append(f"{nome}: unica senza parole assolute giusta {m['unica_senza_assoluti']:.3f} > "
                          f"{regola['soglia_massima_unica_senza_assoluti']} su {m['casi_unica_senza_assoluti']} casi")
    return misure, motivi


def verifica(corso: dict, domande: list[dict], dati_config: dict) -> tuple[dict, dict[str, list[str]]]:
    """(corso con le domande, motivi di non erogabilita' per ciascuna domanda del lotto)."""
    nuovo = inserisci(corso, domande)
    cat = catalogo_su(nuovo, dati_config)
    return nuovo, {d["id"]: cat.motivi_non_erogabile[d["id"]] for d in domande}


def main(argv: list[str]) -> int:
    args = argv[1:]
    solo_verifica = "--verifica" in args
    lotti = [Path(a) for a in args if a != "--verifica"]
    if not lotti:
        print(__doc__)
        return 2
    domande = leggi_lotti(lotti)
    livello = livello_dei_lotti(domande)
    dati_config = config_del_livello(leggi_json(FILE_CONFIG), livello)
    file_corso = RADICE / dati_config["percorsi_file"]["corso"]
    corso = leggi_json(file_corso)
    print(f"livello {livello}: {file_corso}")
    nuovo, motivi = verifica(corso, domande, dati_config)
    errori = {did: m for did, m in motivi.items() if m}
    for did, m in errori.items():
        print(f"NON EROGABILE {did}: " + "; ".join(m))
    print(f"domande nei lotti: {len(domande)}, erogabili: {len(domande) - len(errori)}")
    forma = opzioni_fuori_misura(corso, domande, dati_config, livello=livello)
    for did, m in forma.items():
        print(f"OPZIONI FUORI MISURA {did}: " + "; ".join(m))
    print(f"forma delle opzioni: {len(forma)} domande fuori misura")
    _, indizi = indizi_fuori_soglia(catalogo_su(nuovo, dati_config), dati_config)
    for m in indizi:
        print(f"INDIZI DI FORMA {m}")
    print(f"indizi di forma del corso con il lotto: {len(indizi)} fuori soglia")
    if errori or forma or indizi:
        print("corso NON modificato")
        return 1
    if solo_verifica:
        print("solo verifica: corso non modificato")
        return 0
    tmp = file_corso.with_suffix(".tmp")
    tmp.write_text(json.dumps(nuovo, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.replace(file_corso)
    print(f"scritto {file_corso}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
