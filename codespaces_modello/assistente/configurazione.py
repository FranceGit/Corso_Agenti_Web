"""Configurazione dell'assistente libero (O5): prima la configurazione, poi il codice; ogni scelta col suo _why.

Regole (controllate da `valida`, usate anche dal correttore dell'esercizio 11):
  - backend fra quelli ammessi: "finto" (predefinito, deterministico, per test e correttore), "ollama" (locale),
    "groq" (piano gratuito, in rete);
  - NESSUNA chiave nel file: per Groq si scrive solo il NOME della variabile d'ambiente (variabile_chiave);
  - l'unica sostituzione da fuori e' il backend, dalla variabile indicata in `variabile_backend`
    (es. ASSISTENTE_BACKEND=groq), cosi' il file nel repo resta sul backend finto;
  - nessun valore di ripiego nel codice: una chiave mancante e' un errore che la nomina;
  - ciclo degli strumenti con un tetto, gli strumenti che agiscono fuori con conferma, e un ritmo che non supera
    i limiti indicativi del piano gratuito dichiarati in groq.limiti_free_indicativi.
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Mapping

FILE_PREDEFINITO = Path(__file__).parent / "assistente.json"
BACKEND = ("finto", "ollama", "groq")
NOME_VARIABILE = re.compile(r"^[A-Z_][A-Z0-9_]*$")
NOME_SEGRETO = re.compile(r"(KEY|TOKEN|SECRET|PASSWORD|CHIAVE)", re.IGNORECASE)
FORMA_CHIAVE = re.compile(r"(gsk_[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|sk-[A-Za-z0-9_-]{20,})")
CAMPI_SEZIONE = {
    "finto": {"risposte": dict, "risposta_predefinita": str},
    "ollama": {"url": str, "modello": str},
    "groq": {"url": str, "modello": str, "variabile_chiave": str, "modelli_free": list},
}
LIMITI_OBBLIGATORI = ("richieste_al_minuto", "token_al_minuto")
CAMPI_CICLO = ("max_giri", "strumenti_con_conferma", "cache_secondi_letture", "richieste_al_minuto")
CAMPI_RADICE = {"backend": str, "backend_ammessi": list, "variabile_backend": str, "istruzioni_sistema": str,
                "temperatura": (int, float), "max_token": int, "timeout_secondi": (int, float)}


class ErroreAssistente(Exception):
    """Errore PARLANTE: dice cosa manca o cosa e' andato storto e come rimediare. Mai un ripiego silenzioso."""


def _segreti(nodo, percorso: str = "") -> list[str]:
    """Campi che contengono (o sembrano contenere) una chiave. variabile_chiave e' ammessa: contiene un NOME."""
    out = []
    if isinstance(nodo, dict):
        for k, v in nodo.items():
            dove = f"{percorso}.{k}" if percorso else k
            if isinstance(v, str) and not k.startswith("_"):
                if FORMA_CHIAVE.search(v):
                    out.append(dove)
                elif NOME_SEGRETO.search(k) and k != "variabile_chiave" and v.strip():
                    out.append(dove)
            out += _segreti(v, dove)
    elif isinstance(nodo, list):
        for i, v in enumerate(nodo):
            out += _segreti(v, f"{percorso}[{i}]")
    return out


def valida(dati) -> list[str]:
    """Elenco dei problemi (vuoto = configurazione valida). Non solleva mai: e' usata anche per correggere."""
    if not isinstance(dati, dict):
        return ["la configurazione deve essere un oggetto JSON"]
    problemi = []
    if not str(dati.get("_why", "")).strip():
        problemi.append("manca '_why' (perche' esiste questa configurazione)")
    for chiave, tipo in CAMPI_RADICE.items():
        if chiave not in dati:
            problemi.append(f"manca la chiave '{chiave}'")
        elif not isinstance(dati[chiave], tipo) or isinstance(dati[chiave], bool):
            problemi.append(f"'{chiave}' ha un tipo sbagliato")
        elif not str(dati.get(f"_why_{chiave}", "")).strip() and chiave in ("backend", "variabile_backend", "temperatura", "max_token"):
            problemi.append(f"manca '_why_{chiave}' (il perche' della scelta)")
    ammessi = dati.get("backend_ammessi") if isinstance(dati.get("backend_ammessi"), list) else []
    if any(b not in BACKEND for b in ammessi) or not ammessi:
        problemi.append(f"backend_ammessi deve contenere solo valori fra {list(BACKEND)}")
    if dati.get("backend") not in ammessi:
        problemi.append(f"backend '{dati.get('backend')}' non e' fra i backend_ammessi {ammessi}")
    if isinstance(dati.get("variabile_backend"), str) and not NOME_VARIABILE.match(dati["variabile_backend"]):
        problemi.append("variabile_backend deve essere un nome di variabile d'ambiente (MAIUSCOLE_E_TRATTINI)")
    if isinstance(dati.get("temperatura"), (int, float)) and not 0 <= dati["temperatura"] <= 2:
        problemi.append("temperatura fuori da 0..2")
    if isinstance(dati.get("max_token"), int) and not 1 <= dati["max_token"] <= 8192:
        problemi.append("max_token fuori da 1..8192")
    if isinstance(dati.get("timeout_secondi"), (int, float)) and not 1 <= dati["timeout_secondi"] <= 300:
        problemi.append("timeout_secondi fuori da 1..300")
    for sezione, campi in CAMPI_SEZIONE.items():
        s = dati.get(sezione)
        if not isinstance(s, dict):
            problemi.append(f"manca la sezione '{sezione}'")
            continue
        if not str(s.get("_why", "")).strip():
            problemi.append(f"la sezione '{sezione}' non ha '_why'")
        for chiave, tipo in campi.items():
            if not isinstance(s.get(chiave), tipo):
                problemi.append(f"'{sezione}.{chiave}' mancante o di tipo sbagliato")
    g = dati.get("groq") if isinstance(dati.get("groq"), dict) else {}
    if isinstance(g.get("url"), str) and not g["url"].startswith("https://"):
        problemi.append("groq.url deve essere https://")
    if isinstance(g.get("variabile_chiave"), str) and not NOME_VARIABILE.match(g["variabile_chiave"]):
        problemi.append("groq.variabile_chiave deve essere il NOME di una variabile d'ambiente, non la chiave")
    if isinstance(g.get("modello"), str) and isinstance(g.get("modelli_free"), list) and g["modello"] not in g["modelli_free"]:
        problemi.append(f"groq.modello '{g['modello']}' non e' fra i modelli_free dichiarati")
    problemi += _problemi_limiti(g)
    problemi += _problemi_ciclo(dati.get("ciclo_strumenti"), g)
    problemi += _problemi_qualifica(dati)
    for dove in _segreti(dati):
        problemi.append(f"'{dove}' contiene una chiave o un valore segreto: le chiavi stanno nelle variabili d'ambiente")
    return problemi


def _intero_positivo(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool) and v >= 1


def _problemi_limiti(g: dict) -> list[str]:
    """groq.limiti_free_indicativi: interi positivi, almeno richieste e token al minuto (il ciclo li usa)."""
    lim = g.get("limiti_free_indicativi")
    if not isinstance(lim, dict):
        return ["manca 'groq.limiti_free_indicativi' (richieste e token al minuto del piano gratuito)"]
    out = [f"'groq.limiti_free_indicativi.{k}' manca o non e' un intero positivo" for k in LIMITI_OBBLIGATORI
           if not _intero_positivo(lim.get(k))]
    out += [f"'groq.limiti_free_indicativi.{k}' non e' un intero positivo" for k, v in lim.items()
            if k not in LIMITI_OBBLIGATORI and not _intero_positivo(v)]
    return out


def _problemi_ciclo(c, g: dict) -> list[str]:
    """ciclo_strumenti: tetto dei giri, strumenti con conferma, cache delle letture, ritmo; ognuno col suo _why."""
    if not isinstance(c, dict):
        return ["manca la sezione 'ciclo_strumenti' (tetto dei giri, conferma, cache, ritmo)"]
    out = [] if str(c.get("_why", "")).strip() else ["la sezione 'ciclo_strumenti' non ha '_why'"]
    if not _intero_positivo(c.get("max_giri")):
        out.append("'ciclo_strumenti.max_giri' deve essere un intero >= 1: un ciclo senza tetto puo' girare per sempre")
    conferma = c.get("strumenti_con_conferma")
    if not (isinstance(conferma, list) and all(isinstance(x, str) and x for x in conferma)):
        out.append("'ciclo_strumenti.strumenti_con_conferma' deve essere un elenco di nomi di strumenti")
    cache = c.get("cache_secondi_letture")
    if isinstance(cache, bool) or not isinstance(cache, (int, float)) or cache < 0:
        out.append("'ciclo_strumenti.cache_secondi_letture' deve essere un numero >= 0")
    rpm = c.get("richieste_al_minuto")
    if not _intero_positivo(rpm):
        out.append("'ciclo_strumenti.richieste_al_minuto' deve essere un intero >= 1")
    else:
        lim = g.get("limiti_free_indicativi") if isinstance(g.get("limiti_free_indicativi"), dict) else {}
        tetto = lim.get("richieste_al_minuto")
        if _intero_positivo(tetto) and rpm > tetto:
            out.append(f"'ciclo_strumenti.richieste_al_minuto' {rpm} supera il limite indicativo del piano gratuito ({tetto})")
    if "file_strumenti" in c and not (isinstance(c["file_strumenti"], str) and c["file_strumenti"].strip()):
        out.append("'ciclo_strumenti.file_strumenti' deve essere un percorso")
    out += [f"manca 'ciclo_strumenti._why_{k}' (il perche' della scelta)" for k in CAMPI_CICLO
            if k in c and not str(c.get(f"_why_{k}", "")).strip()]
    return out


def _problemi_qualifica(dati: dict) -> list[str]:
    """Sezioni facoltative delle uscite strutturate: se ci sono, devono essere scritte bene."""
    out = []
    q = dati.get("qualifica")
    if q is not None:
        if not isinstance(q, dict):
            return ["'qualifica' deve essere un oggetto"]
        for k in ("schema", "nome_schema", "domanda"):
            if not (isinstance(q.get(k), str) and q[k].strip()):
                out.append(f"'qualifica.{k}' mancante o vuoto")
        if not isinstance(q.get("tentativi_dopo_errore"), int) or isinstance(q.get("tentativi_dopo_errore"), bool) \
                or not 0 <= q["tentativi_dopo_errore"] <= 1:
            out.append("'qualifica.tentativi_dopo_errore' deve essere 0 o 1: al massimo un nuovo tentativo dichiarato")
        if isinstance(q.get("domanda"), str) and "{nome}" not in q["domanda"]:
            out.append("'qualifica.domanda' deve contenere {nome}")
    f = dati.get("finto") if isinstance(dati.get("finto"), dict) else {}
    for k in ("qualifiche", "copioni_strumenti"):
        if k in f and not isinstance(f[k], dict):
            out.append(f"'finto.{k}' deve essere un oggetto")
    return out


def carica(percorso: Path | str | None = None, ambiente: Mapping[str, str] | None = None) -> dict:
    """Legge e valida la configurazione; applica il backend da variabile d'ambiente. Errori espliciti."""
    f = Path(percorso) if percorso else FILE_PREDEFINITO
    if not f.is_file():
        raise ErroreAssistente(f"configurazione dell'assistente non trovata: {f}")
    try:
        dati = json.loads(f.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ErroreAssistente(f"{f}: JSON non valido alla riga {e.lineno} ({e.msg})") from e
    problemi = valida(dati)
    if problemi:
        raise ErroreAssistente(f"{f}: configurazione non valida: " + "; ".join(problemi))
    env = os.environ if ambiente is None else ambiente
    scelto = env.get(dati["variabile_backend"])
    if scelto:
        if scelto not in dati["backend_ammessi"]:
            raise ErroreAssistente(f"{dati['variabile_backend']}='{scelto}' non ammesso: scegli fra {dati['backend_ammessi']}")
        dati["backend"] = scelto
    return dati
