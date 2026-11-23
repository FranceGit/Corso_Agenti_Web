"""Collaudo con i bot dell'Officina (AUDIT_CORSO_v01 §3.5, CAP05 D9): quanti spicchi supera chi non studia.

Uso (dalla radice del progetto):
    python strumenti/misura_gaming.py --uscita <cartella>  [--semi N] [--spicchi PO1.1,PO2.2]

Per ogni spicchio erogabile dell'Officina e per N semi (default: config verifica_robustezza.semi) simula, con il
Motore in memoria (nessun server, nessun file di stato), due studenti finti:
  - bot casuale: sceglie a caso a ogni livello;
  - bot memoria: sceglie a caso, ma ricorda il testo di ogni risposta_corretta rivelata dall'esito e la riusa se
    la stessa domanda (stesso testo, stesso livello) torna, nel nuovo tentativo o nel ripasso.
Ogni bot ha fino a verifica_robustezza.tentativi_massimi tentativi per spicchio; le convalescenze che arrivano si
attraversano col debriefing (il bot risponde anche li'). Prima di ogni nuovo tentativo l'orologio simulato avanza di
verifica_robustezza.ore_simulate_fra_tentativi ore (deterministico): i ripassi scaduti si fanno prima di ripartire. La misura si ripete per ogni combinazione di
ripasso.politica_domanda x domande.riscontro_dopo_errore x percorso.nuovo_tentativo_preferisce_non_viste.

Lo sblocco delle pillole NON entra nella misura: ogni simulazione parte da uno studente nuovo su una sola pillola,
quindi la misura forza percorso.politica_sblocco = verifica_robustezza.politica_sblocco_misura e svuota percorso.moduli_aperti_dopo_tutti (lo
dichiara nel JSON, campo sblocco_misura). Cosi' i numeri dipendono solo dalle domande e dalle difese
anti-memorizzazione, non dalla modalita' alpha ne' dall'ordine delle unita' (V4-REGOLE, A.3.2).

Stampa la tabella (quota di spicchi superati, tentativi medi) e scrive misura_gaming.json nella cartella indicata,
che non puo' stare dentro dati/ (i dati del corso non si sporcano con le misure).
"""
from __future__ import annotations

import argparse
import copy
import itertools
import json
import random
import sys
import time
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

from corso.catalogo import Catalogo  # noqa: E402
from corso.config import Config, carica_config  # noqa: E402
from corso.errori import ErroreConfigurazione  # noqa: E402
from corso.motore import POLITICHE_DOMANDA_RIPASSO, RISCONTRI_DOPO_ERRORE, Motore  # noqa: E402
from corso.officina import config_officina  # noqa: E402
from corso.percorsi import genera_anelli, genera_strisce  # noqa: E402
from corso.stato import Archivio, StatoStudente  # noqa: E402

BOT = ("casuale", "memoria")
NOME_FILE_USCITA = "misura_gaming.json"
ORA = datetime.now(timezone.utc)  # istante di partenza di ogni simulazione


class OrologioSimulato:
    """Orologio della misura: riparte da ORA a ogni simulazione e avanza solo quando lo dice simula()."""

    def __init__(self):
        self.ora = ORA

    def __call__(self) -> datetime:
        return self.ora


class ArchivioMemoria(Archivio):
    """Archivio in memoria: stessa interfaccia, nessun file (le simulazioni sono decine di migliaia)."""

    def __init__(self):
        self.stati: dict[str, StatoStudente] = {}

    def esiste(self, email: str) -> bool:
        return email in self.stati

    def carica(self, email: str) -> StatoStudente:
        return self.stati[email]

    def salva(self, stato: StatoStudente) -> None:
        self.stati[stato.email] = stato


class MotoreMisura(Motore):
    """Motore identico, con la cache delle due funzioni pure piu' costose (anelli e strisce dipendono solo dagli
    argomenti): i risultati non cambiano, cambia solo il tempo."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._anelli_cache = lru_cache(maxsize=None)(lambda seme: genera_anelli(self.cat, seme))
        self._strisce_cache = lru_cache(maxsize=None)(
            lambda pid, seme, tentativo, viste: genera_strisce(self.cat, pid, seme, tentativo, list(viste)))

    def anelli(self, st):
        return self._anelli_cache(self._seme_giro(st))

    def _strisce(self, st, pid, tentativo):
        return self._strisce_cache(pid, self._seme_giro(st), tentativo, tuple(self._viste_precedenti(st, pid, tentativo)))


def combinazioni() -> list[dict]:
    return [{"politica_domanda": p, "riscontro_dopo_errore": r, "nuovo_tentativo_preferisce_non_viste": n}
            for p, r, n in itertools.product(POLITICHE_DOMANDA_RIPASSO, RISCONTRI_DOPO_ERRORE, (False, True))]


def config_combinazione(cfg: Config, comb: dict) -> Config:
    dati = copy.deepcopy(cfg._dati)
    dati["ripasso"]["politica_domanda"] = comb["politica_domanda"]
    dati["domande"]["riscontro_dopo_errore"] = comb["riscontro_dopo_errore"]
    dati["percorso"]["nuovo_tentativo_preferisce_non_viste"] = comb["nuovo_tentativo_preferisce_non_viste"]
    dati["percorso"]["politica_sblocco"] = cfg.prendi("verifica_robustezza", "politica_sblocco_misura", tipo=str)
    dati["percorso"]["moduli_aperti_dopo_tutti"] = []
    return Config(dati, f"{cfg.origine} [misura {comb}]")


class Bot:
    def __init__(self, tipo: str, rng: random.Random):
        if tipo not in BOT:
            raise ErroreConfigurazione(f"bot '{tipo}' non previsto {BOT}")
        self.tipo = tipo
        self.rng = rng
        self.memoria: dict[tuple[int, str], str] = {}

    def scegli(self, vista: dict) -> int:
        chiave = (vista["livello"], vista["testo"])
        if self.tipo == "memoria" and chiave in self.memoria:
            for o in vista["opzioni"]:
                if o["testo"] == self.memoria[chiave]:
                    return o["posizione"]
        return self.rng.choice(vista["opzioni"])["posizione"]

    def impara(self, vista: dict, esito: dict) -> None:
        if "risposta_corretta" in esito:
            self.memoria[(vista["livello"], vista["testo"])] = esito["risposta_corretta"]["testo"]


def _rispondi(m: Motore, email: str, bot: Bot, vista: dict, lingua: str) -> dict:
    """Risponde alla domanda e, se arriva, al suo livello 2; restituisce l'ultimo esito."""
    while True:
        esito = m.rispondi(email, bot.scegli(vista), lingua)
        bot.impara(vista, esito)
        if esito.get("prossimo") != "livello2":
            return esito
        vista = esito["livello2"]


def _debriefing(m: Motore, email: str, bot: Bot, lingua: str) -> None:
    m.inizia_debriefing(email)
    while True:
        esito = _rispondi(m, email, bot, m.domanda_debriefing(email, lingua), lingua)
        if esito["prossimo"] == "debriefing_finito":
            break
    m.concludi_debriefing(email)


def simula(m: Motore, pid: str, seme: int, tipo: str, tentativi_massimi: int, lingua: str,
           ore_fra_tentativi: float = 0) -> dict:
    """Un bot su uno spicchio, da uno stato nuovo: superato o no, e in quanti tentativi."""
    email = f"bot-{seme}@misura.invalid"
    m.archivio.stati.pop(email, None)
    m.adesso.ora = ORA
    bot = Bot(tipo, random.Random(f"{tipo}:{seme}:{pid}"))
    tentativi = 0
    while tentativi < tentativi_massimi:
        if tentativi:
            m.adesso.ora += timedelta(hours=ore_fra_tentativi)
        while m.info_debriefing(email)["motivo"] is not None:  # convalescenza o ripassi scaduti, a blocchi
            _debriefing(m, email, bot, lingua)
        m.inizia_spicchio(email, pid)
        tentativi += 1
        while True:
            esito = _rispondi(m, email, bot, m.domanda_spicchio(email, pid, lingua), lingua)
            if esito["prossimo"] == "debriefing":
                _debriefing(m, email, bot, lingua)
            if esito.get("spicchio_concluso"):
                break
        if m.stato(email).spicchi[pid].stato == "superato":
            return {"superato": True, "tentativi": tentativi}
    return {"superato": False, "tentativi": tentativi}


def misura(cfg: Config, semi: int, spicchi: list[str] | None = None, combs: list[dict] | None = None,
           bots: tuple[str, ...] = BOT) -> dict:
    tentativi_massimi = cfg.prendi("verifica_robustezza", "tentativi_massimi", tipo=int)
    ore = cfg.prendi("verifica_robustezza", "ore_simulate_fra_tentativi", tipo=(int, float))
    if isinstance(ore, bool) or ore < 0:
        raise ErroreConfigurazione(f"verifica_robustezza.ore_simulate_fra_tentativi deve essere >= 0, trovato {ore!r}")
    lingua = cfg.prendi("lingue", "predefinita", tipo=str)
    cfg2 = config_officina(cfg)
    righe = []
    for comb in combs or combinazioni():
        m = MotoreMisura(Catalogo(config_combinazione(cfg2, comb)), ArchivioMemoria(), OrologioSimulato())
        pillole = spicchi or [p.id for p in m.cat.corso.pillole() if genera_strisce(m.cat, p.id, "x", 1).erogabile]
        for tipo in bots:
            esiti = [simula(m, pid, s, tipo, tentativi_massimi, lingua, ore) for pid in pillole for s in range(semi)]
            superati = [e for e in esiti if e["superato"]]
            righe.append({
                **comb, "bot": tipo, "simulazioni": len(esiti), "superati": len(superati),
                "quota_superati": round(len(superati) / len(esiti), 4),
                "tentativi_medi": round(sum(e["tentativi"] for e in esiti) / len(esiti), 3),
                "tentativi_medi_superati": round(sum(e["tentativi"] for e in superati) / len(superati), 3) if superati else None,
            })
    return {"semi": semi, "tentativi_massimi": tentativi_massimi, "ore_simulate_fra_tentativi": ore, "spicchi": spicchi or "tutti gli erogabili",
            "sblocco_misura": cfg.prendi("verifica_robustezza", "politica_sblocco_misura", tipo=str),
            "soglie": {"quota_massima_bot_casuale": cfg.prendi("verifica_robustezza", "quota_massima_bot_casuale", tipo=(int, float)),
                       "quota_massima_bot_memoria": cfg.prendi("verifica_robustezza", "quota_massima_bot_memoria", tipo=(int, float))},
            "righe": righe}


def tabella(risultato: dict) -> str:
    intest = ("bot", "politica_domanda", "riscontro_dopo_errore", "non_viste", "quota_superati", "tentativi_medi",
              "tent_medi_superati")
    righe = [intest] + [(r["bot"], r["politica_domanda"], r["riscontro_dopo_errore"],
                         str(r["nuovo_tentativo_preferisce_non_viste"]).lower(), f"{r['quota_superati']:.4f}",
                         f"{r['tentativi_medi']:.3f}", "-" if r["tentativi_medi_superati"] is None else f"{r['tentativi_medi_superati']:.3f}")
                        for r in risultato["righe"]]
    larghezze = [max(len(r[i]) for r in righe) for i in range(len(intest))]
    return "\n".join("  ".join(c.ljust(w) for c, w in zip(r, larghezze)) for r in righe)


def main(argv: list[str] | None = None) -> int:
    cfg = carica_config()
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--uscita", required=True, type=Path, help="cartella del JSON (mai dentro dati/)")
    ap.add_argument("--semi", type=int, default=cfg.prendi("verifica_robustezza", "semi", tipo=int))
    ap.add_argument("--spicchi", default=None, help="solo questi spicchi, separati da virgola (default: tutti)")
    a = ap.parse_args(argv)
    uscita = a.uscita.resolve()
    dati = (RADICE / "dati").resolve()
    if uscita == dati or dati in uscita.parents:
        print(f"ERRORE: la cartella d'uscita {uscita} sta dentro {dati}: scegline una fuori dai dati del corso.")
        return 2
    if a.semi < 1:
        print("ERRORE: --semi deve essere almeno 1.")
        return 2
    inizio = time.monotonic()
    risultato = misura(cfg, a.semi, a.spicchi.split(",") if a.spicchi else None)
    risultato["secondi"] = round(time.monotonic() - inizio, 1)
    uscita.mkdir(parents=True, exist_ok=True)
    (uscita / NOME_FILE_USCITA).write_text(json.dumps(risultato, ensure_ascii=False, indent=1), encoding="utf-8")
    print(tabella(risultato))
    print(f"\nsemi {risultato['semi']}, tentativi massimi {risultato['tentativi_massimi']}, "
          f"ore fra tentativi {risultato['ore_simulate_fra_tentativi']}, "
          f"{risultato['secondi']} s; JSON: {uscita / NOME_FILE_USCITA}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
