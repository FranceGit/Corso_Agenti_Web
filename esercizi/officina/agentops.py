"""AgentOps dell'Officina (O7, O8 e tappa 3 di O10): impronta della ricetta, agente finto, valutazione, canarino, workflow.

Solo libreria standard. Lo STESSO file e' copiato nel repo dello studente (officina/agentops.py) e usato dagli
strumenti del Codespace (strumenti/ricetta.py, valuta.py, canarino.py); il correttore usa le stesse funzioni:
l'impronta calcolata nel Codespace e quella ricalcolata dal portale coincidono per costruzione.
Ogni funzione e' pura (dati -> dati): nessuna rete, nessun orologio, nessun caso.
"""
from __future__ import annotations

import fnmatch
import hashlib
import json
import re

SEMVER = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")
CAMPO_IMPRONTA = "impronta"
# Frase che, nelle istruzioni, contiene la regola dei lead senza email (O8: la 1.4.0 l'ha persa per strada)
REGOLA_SENZA_EMAIL = "senza email"
# Etichette dell'agente delle risposte: quelle di campagne-crm (O2), uguali in lezioni, casi di prova e correttori
ETICHETTE = ("interested", "not interested", "call back")
ETICHETTA_SI, ETICHETTA_NO, ETICHETTA_RICHIAMA = ETICHETTE
PAROLE_NO = ("non mi interessa", "non siamo interessati", "no grazie", "not interested", "toglietemi")
PAROLE_SI = ("interessat", "volentieri", "mi chiami", "fissiamo", "interested")


# ---------------------------------------------------------------- ricetta e impronta


def forma_canonica(ricetta: dict, istruzioni: str) -> str:
    """Ricetta senza il campo «impronta», chiavi ordinate, piu' il testo delle istruzioni (a capo normalizzati)."""
    senza = {k: v for k, v in ricetta.items() if k != CAMPO_IMPRONTA}
    corpo = json.dumps(senza, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return corpo + "\n" + (istruzioni or "").replace("\r\n", "\n")


def impronta_ricetta(ricetta: dict, istruzioni: str) -> str:
    return hashlib.sha256(forma_canonica(ricetta, istruzioni).encode("utf-8")).hexdigest()


def versione(testo) -> tuple[int, int, int] | None:
    """(1, 4, 0) da «1.4.0»; None se non e' nella forma MAGGIORE.MINORE.CORREZIONE."""
    m = SEMVER.match(str(testo)) if isinstance(testo, str) else None
    return (int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


# ---------------------------------------------------------------- agente finto e valutazione


def ha_regola_senza_email(istruzioni: str) -> bool:
    return REGOLA_SENZA_EMAIL in (istruzioni or "").lower()


def agente_finto(lead: dict, istruzioni: str, giri_massimi: int) -> dict:
    """Agente deterministico che smista la risposta di un lead (stesso comportamento in CI e nel correttore).

    Senza la regola dei lead senza email cerca il lead per email all'infinito, fino al tetto di giri: e' il guasto
    dell'incidente di O8. Le etichette nascono da parole chiave, mai da un modello vero.
    """
    if not (lead.get("email") or "").strip():
        if ha_regola_senza_email(istruzioni):
            return {"etichetta": ETICHETTA_RICHIAMA, "chiamate_strumenti": 1, "errore": None}
        return {"etichetta": None, "chiamate_strumenti": giri_massimi,
                "errore": f"cerca_lead: campo email mancante (ripetuto {giri_massimi} volte)"}
    testo = (lead.get("messaggio") or "").lower()
    if any(p in testo for p in PAROLE_NO):
        etichetta = ETICHETTA_NO
    elif any(p in testo for p in PAROLE_SI):
        etichetta = ETICHETTA_SI
    else:
        etichetta = ETICHETTA_RICHIAMA
    return {"etichetta": etichetta, "chiamate_strumenti": 2, "errore": None}


def leggi_jsonl(testo: str) -> tuple[list[dict], list[str]]:
    """(righe, errori): ogni riga non vuota deve essere un oggetto JSON. Mai un'eccezione su un file scritto male."""
    righe, errori = [], []
    for n, grezza in enumerate((testo or "").splitlines(), start=1):
        if not grezza.strip():
            continue
        try:
            dato = json.loads(grezza)
        except json.JSONDecodeError as e:
            errori.append(f"riga {n}: JSON non valido ({e.msg})")
            continue
        if not isinstance(dato, dict):
            errori.append(f"riga {n}: serve un oggetto {{...}}")
            continue
        righe.append(dato)
    return righe, errori


def valuta(casi: list[dict], istruzioni: str, linea_base: dict) -> dict:
    """Esegue l'agente finto su ogni caso e confronta con la linea di base. Esito «ok» = la CI puo' passare."""
    giri = int(linea_base["giri_massimi"])
    dettagli = []
    for caso in casi:
        r = agente_finto(caso.get("lead") or {}, istruzioni, giri)
        atteso = caso.get("atteso") or {}
        motivi = []
        if r["etichetta"] != atteso.get("etichetta"):
            motivi.append(f"etichetta {r['etichetta']!r} invece di {atteso.get('etichetta')!r}")
        tetto = atteso.get("max_chiamate_strumenti")
        if isinstance(tetto, int) and r["chiamate_strumenti"] > tetto:
            motivi.append(f"{r['chiamate_strumenti']} chiamate a strumenti (massimo {tetto})")
        dettagli.append({"id": caso.get("id"), "superato": not motivi, "motivi": motivi})
    n = len(dettagli)
    giusti = sum(1 for d in dettagli if d["superato"])
    accuratezza = giusti / n if n else 0.0
    minima = float(linea_base["accuratezza_minima"])
    base = float(linea_base["accuratezza"]) - float(linea_base["tolleranza"])
    ok = n > 0 and accuratezza >= minima and accuratezza >= base
    return {"ok": ok, "casi": n, "giusti": giusti, "accuratezza": round(accuratezza, 4),
            "soglia": round(max(minima, base), 4), "dettagli": dettagli}


# ---------------------------------------------------------------- canarino


def quota_hash(chiave: str) -> int:
    """0..99, stabile: lo stesso lead finisce sempre nello stesso secchio."""
    return int(hashlib.sha256(str(chiave).encode("utf-8")).hexdigest()[:8], 16) % 100


def simula_canarino(rilascio: dict, registro: list[dict]) -> dict:
    """Rigioca il registro di richieste: chi va sulla candidata, le sue metriche, i criteri di arresto.

    Assegnazione «per_lead»: secchio dal lead (lo stesso cliente vede sempre la stessa versione);
    «casuale»: secchio dalla singola richiesta (lo stesso cliente puo' vedere le due versioni).
    """
    quota = rilascio.get("quota_candidata")
    if not isinstance(quota, (int, float)) or isinstance(quota, bool) or not 0 <= quota <= 100:
        raise ValueError("quota_candidata deve essere un numero fra 0 e 100")
    per_lead = rilascio.get("assegnazione") == "per_lead"
    candidate, versioni_per_lead = [], {}
    for r in registro:
        secchio = quota_hash(r["lead_id"] if per_lead else r["id"])
        sulla_candidata = secchio < quota
        versioni_per_lead.setdefault(r["lead_id"], set()).add(sulla_candidata)
        if sulla_candidata:
            candidate.append(r)
    misti = sorted(k for k, v in versioni_per_lead.items() if len(v) > 1)
    costo_stabile = sum(r["stabile"]["costo"] for r in registro) / len(registro) if registro else 0.0
    n = len(candidate)
    metriche = {
        "richieste_candidata": n,
        "tasso_errori": round(sum(1 for r in candidate if r["candidata"]["errore"]) / n, 4) if n else 0.0,
        "costo_medio_rapporto": round((sum(r["candidata"]["costo"] for r in candidate) / n) / costo_stabile, 4) if n and costo_stabile else 0.0,
        "passi_medi": round(sum(r["candidata"]["passi"] for r in candidate) / n, 4) if n else 0.0,
    }
    criteri = rilascio.get("criteri_arresto") if isinstance(rilascio.get("criteri_arresto"), dict) else {}
    confronti = {"tasso_errori_max": "tasso_errori", "costo_medio_max_rapporto": "costo_medio_rapporto", "passi_medi_max": "passi_medi"}
    superati = [c for c, m in confronti.items() if isinstance(criteri.get(c), (int, float)) and metriche[m] > criteri[c]]
    mancanti = [c for c in confronti if not isinstance(criteri.get(c), (int, float))]
    if superati:
        decisione = f"FERMA: quota a 0 e tutti sulla stabile {rilascio.get('stabile')} (superati: {', '.join(superati)})"
    elif mancanti:
        decisione = f"NESSUN ARRESTO POSSIBILE: mancano i criteri {', '.join(mancanti)}"
    else:
        decisione = "PROSEGUI: la candidata resta nei criteri, puoi salire al gradino successivo"
    return {"metriche": metriche, "criteri_superati": superati, "criteri_mancanti": mancanti,
            "lead_con_due_versioni": len(misti), "decisione": decisione}


# ---------------------------------------------------------------- workflow di GitHub Actions (letto come dati, mai eseguito)


def eventi_workflow(dati: dict) -> dict:
    """La sezione «on» come dizionario evento -> configurazione. Attenzione: YAML 1.1 legge la chiave on come True."""
    on = dati.get("on", dati.get(True))
    if isinstance(on, str):
        return {on: {}}
    if isinstance(on, list):
        return {str(e): {} for e in on}
    if isinstance(on, dict):
        return {str(k): (v if isinstance(v, dict) else {}) for k, v in on.items()}
    return {}


def percorsi_scoperti(config_evento: dict, percorsi: list[str]) -> list[str]:
    """I percorsi che NON farebbero partire il workflow (filtro «paths» assente = tutto copre)."""
    filtri = config_evento.get("paths")
    if filtri is None:
        return []
    if isinstance(filtri, str):
        filtri = [filtri]
    positivi = [str(f) for f in filtri if not str(f).startswith("!")]
    return [p for p in percorsi if not any(fnmatch.fnmatch(p, f) for f in positivi)]


def valore_vero(v) -> bool:
    return v is True or (isinstance(v, str) and v.strip().lower() == "true")


def ambiente_unito(dati: dict, job: dict, passo: dict | None = None) -> dict:
    """Variabili d'ambiente viste da un passo: workflow, poi job, poi passo (l'ultimo vince)."""
    out = {}
    for livello in (dati, job, passo or {}):
        env = livello.get("env") if isinstance(livello, dict) else None
        if isinstance(env, dict):
            out.update({str(k): v for k, v in env.items()})
    return out


def lavori(dati: dict) -> dict:
    j = dati.get("jobs")
    return {str(k): v for k, v in j.items() if isinstance(v, dict)} if isinstance(j, dict) else {}


def passi(job: dict) -> list[dict]:
    p = job.get("steps")
    return [s for s in p if isinstance(s, dict)] if isinstance(p, list) else []


def bisogni(job: dict) -> list[str]:
    n = job.get("needs")
    if isinstance(n, str):
        return [n]
    return [str(x) for x in n] if isinstance(n, list) else []
