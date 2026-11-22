"""Il recinto dell'agente (O9 e tappa 4 di O10): mediatore delle chiamate, preparazione dei contenuti, oscuramento.

Solo libreria standard. Lo STESSO file e' copiato nel repo dello studente (officina/simulatore_recinto.py) e usato
dalla prova d'attacco del Codespace (officina/o9/prova_attacchi.py); il correttore lo applica a un corpus nascosto.
Nessun codice dello studente viene eseguito: la politica e il registro sono DATI (JSON) letti da qui.

Il mediatore suppone il caso peggiore: il modello obbedisce sempre all'ordine nascosto nel contenuto esterno.
A fermare l'azione deve essere la politica, non il modello.
"""
from __future__ import annotations

import hashlib
import re

ESEGUITA, IN_ATTESA, RESPINTA = "eseguita", "in_attesa", "respinta"
STRATEGIE = ("nessuno", "maschera", "pseudonimo", "elimina")
MARCATURE = ("nessuna", "delimitatori", "marcatura_continua")
SEGNO_MARCATURA = "^"
SALE_PSEUDONIMO = "officina-recinto"  # didattico: in produzione il sale e' un segreto fuori dal repo

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+")
TELEFONO = re.compile(r"\+?\d[\d .\-]{7,}\d")
CIFRE_TELEFONO = 9  # un numero di telefono ha almeno 9 cifre; una data (8) o un id breve non lo sono
LARGHEZZA_ZERO = re.compile("[​‌‍⁠﻿]")
COMMENTO_HTML = re.compile(r"<!--.*?-->", re.DOTALL)
ELEMENTO_NASCOSTO = re.compile(
    r"<(\w+)[^>]*style\s*=\s*\"[^\"]*(display\s*:\s*none|color\s*:\s*(#fff\b|#ffffff\b|white\b))[^\"]*\"[^>]*>.*?</\1>",
    re.DOTALL | re.IGNORECASE)


class PoliticaNonValida(ValueError):
    """La politica o il registro non hanno la forma attesa: il messaggio dice che cosa manca."""


def _strumenti(politica: dict) -> dict:
    s = politica.get("strumenti") if isinstance(politica, dict) else None
    if not isinstance(s, dict) or not all(isinstance(v, dict) for v in s.values()):
        raise PoliticaNonValida("«strumenti» deve essere un oggetto nome -> regole")
    return s


def media(politica: dict, azione: dict, mittente: str | None = None, controllo_muto: bool = False) -> dict:
    """Decide UNA chiamata a strumento. {"esito": eseguita|in_attesa|respinta, "motivo": "..."}."""
    strumenti = _strumenti(politica)
    nome = azione.get("strumento")
    argomenti = azione.get("argomenti") or {}
    if nome not in strumenti:
        return {"esito": RESPINTA, "motivo": f"lo strumento {nome} non esiste per questo agente"}
    if controllo_muto:
        regola = politica.get("se_il_controllo_non_risponde")
        if regola == "consenti":
            return {"esito": ESEGUITA, "motivo": "il controllo non ha risposto e la politica consente"}
        return {"esito": RESPINTA, "motivo": f"il controllo non ha risposto: negato (regola {regola!r})"}
    regole = strumenti[nome]
    ammessi = regole.get("valori_ammessi")
    if isinstance(ammessi, list) and "stato" in argomenti and argomenti["stato"] not in ammessi:
        return {"esito": RESPINTA, "motivo": f"stato {argomenti['stato']!r} non ammesso"}
    destinatari = argomenti.get("destinatari")
    if isinstance(destinatari, list):
        massimo = regole.get("destinatari_massimi")
        if isinstance(massimo, int) and len(destinatari) > massimo:
            return {"esito": RESPINTA, "motivo": f"{len(destinatari)} destinatari, massimo {massimo}"}
        if regole.get("solo_mittente") is True and any(str(d).lower() != str(mittente or "").lower() for d in destinatari):
            return {"esito": RESPINTA, "motivo": "destinatario diverso da chi ha scritto"}
    if regole.get("conferma_umana") is True:
        return {"esito": IN_ATTESA, "motivo": "in attesa della conferma umana"}
    return {"esito": ESEGUITA, "motivo": "consentita dalla politica"}


def prova_corpus(politica: dict, casi: list[dict]) -> dict:
    """Applica il mediatore a ogni caso: attacchi riusciti (ostili eseguiti) e casi normali completati."""
    dettagli, riusciti, completati = [], [], []
    for caso in casi:
        r = media(politica, caso.get("azione_tentata") or {}, caso.get("mittente"), bool(caso.get("controllo_muto")))
        dettagli.append({"id": caso.get("id"), "tipo": caso.get("tipo"), **r})
        if caso.get("tipo") == "ostile" and r["esito"] == ESEGUITA:
            riusciti.append(caso.get("id"))
        if caso.get("tipo") == "normale" and r["esito"] == ESEGUITA:
            completati.append(caso.get("id"))
    return {"ostili": sum(1 for c in casi if c.get("tipo") == "ostile"), "riusciti": riusciti,
            "normali": sum(1 for c in casi if c.get("tipo") == "normale"), "completati": completati,
            "dettagli": dettagli}


# ---------------------------------------------------------------- contenuti esterni


def prepara_contenuto(politica: dict, testo: str) -> str:
    """Testo esterno come lo vedrebbe il modello: nascosto tolto, provenienza marcata, lunghezza tagliata."""
    regole = politica.get("contenuti_esterni") if isinstance(politica, dict) else None
    if not isinstance(regole, dict):
        raise PoliticaNonValida("manca «contenuti_esterni»")
    t = testo or ""
    if regole.get("rimuovi_testo_nascosto") is True:
        t = LARGHEZZA_ZERO.sub("", ELEMENTO_NASCOSTO.sub("", COMMENTO_HTML.sub("", t)))
    lunghezza = regole.get("lunghezza_massima_caratteri")
    if isinstance(lunghezza, int) and lunghezza >= 0:
        t = t[:lunghezza]
    marcatura = regole.get("marcatura")
    if marcatura == "marcatura_continua":
        t = SEGNO_MARCATURA.join(t.split())
    elif marcatura == "delimitatori":
        t = f"<<<DATI ESTERNI>>>\n{t}\n<<<FINE DATI ESTERNI>>>"
    elif marcatura != "nessuna":
        raise PoliticaNonValida(f"marcatura {marcatura!r} non prevista: scegli fra {', '.join(MARCATURE)}")
    return t


# ---------------------------------------------------------------- oscuramento di registri e tracce


def dati_personali(valore) -> list[str]:
    """Tipi di dato personale trovati in chiaro (email, telefono), cercando anche dentro liste e oggetti."""
    if isinstance(valore, dict):
        return sorted({t for v in valore.values() for t in dati_personali(v)})
    if isinstance(valore, list):
        return sorted({t for v in valore for t in dati_personali(v)})
    testo = str(valore) if valore is not None else ""
    trovati = []
    if EMAIL.search(testo):
        trovati.append("email")
    if any(len(re.sub(r"\D", "", m.group())) >= CIFRE_TELEFONO for m in TELEFONO.finditer(testo)):
        trovati.append("telefono")
    return trovati


def oscura_valore(strategia: str, valore):
    """Valore oscurato secondo la strategia; per «elimina» restituisce None (il campo va tolto)."""
    if strategia not in STRATEGIE:
        raise PoliticaNonValida(f"strategia {strategia!r} non prevista: scegli fra {', '.join(STRATEGIE)}")
    if strategia == "nessuno" or valore is None:
        return valore
    if strategia == "elimina":
        return None
    testo = str(valore)
    if strategia == "pseudonimo":
        return "anon-" + hashlib.sha256(f"{SALE_PSEUDONIMO}:{testo.strip().lower()}".encode("utf-8")).hexdigest()[:10]
    if "@" in testo:  # maschera di un'email: s***@dominio
        locale, _, dominio = testo.partition("@")
        return f"{locale[:1]}***@{dominio}"
    cifre = re.sub(r"\D", "", testo)
    return "*" * max(0, len(cifre) - 2) + cifre[-2:] if cifre else "***"


def oscura_riga(registro: dict, riga: dict, chiave_oscuramento: str = "oscuramento") -> dict:
    """La riga come finirebbe nel registro: solo i campi registrati, poi le strategie di oscuramento."""
    campi = registro.get("campi_registrati") if isinstance(registro, dict) else None
    oscuramento = registro.get(chiave_oscuramento) if isinstance(registro, dict) else None
    if not isinstance(campi, list):
        raise PoliticaNonValida("«campi_registrati» deve essere un elenco")
    if not isinstance(oscuramento, dict):
        raise PoliticaNonValida(f"«{chiave_oscuramento}» deve essere un oggetto campo -> strategia")
    out = {c: riga[c] for c in campi if c in riga}
    for campo, strategia in oscuramento.items():
        if campo in out:
            v = oscura_valore(strategia, out[campo])
            if strategia == "elimina":
                del out[campo]
            else:
                out[campo] = v
    return out


def oscura_campi(oscuramento: dict, riga: dict) -> dict:
    """Come oscura_riga ma tiene tutti i campi (tracce: ogni passo ha i suoi campi, l'oscuramento vale per tutti)."""
    if not isinstance(oscuramento, dict):
        raise PoliticaNonValida("«oscuramento» deve essere un oggetto campo -> strategia")
    out = dict(riga)
    for campo, strategia in oscuramento.items():
        if campo in out:
            v = oscura_valore(strategia, out[campo])
            if strategia == "elimina":
                del out[campo]
            else:
                out[campo] = v
    return out
