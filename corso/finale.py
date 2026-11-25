"""I due finali dell'Officina (LOTTO 3, nucleo di O10; decisione di France del 24/11/2026).

- Finale PIENO: tutte le schede di nucleo dell'Officina superate (con le loro domande, equivalenze dello storico
  comprese), gli esercizi guidati richiesti completati e il progetto pratico finale superato (l'esercizio numerato
  dell'unita' del progetto finale: officina.esercizi_per_unita[officina.unita_progetto_finale]).
- Finale RIDOTTO («Corso teorico completo — progetto pratico finale non eseguito»): tutto come sopra tranne il
  progetto pratico, che resta riprendibile.
- Altrimenti nessun finale: la vista dice quanto manca.

Testi ed etichette stanno in config (officina.finali), mai qui; il calcolo si fa dallo stato dello studente
(moduli superati del motore dell'Officina, passi degli esercizi guidati, tentativi degli esercizi). Errori di
configurazione (blocco mancante, valori non ammessi, testi senza traduzione o con segnaposto sconosciuti, unita'
finale senza esercizio, nessun esercizio guidato da richiedere) fermano l'avvio con un ErroreConfigurazione.
Con gli esercizi spenti (esercizi.attivi = false) il progetto pratico non si puo' verificare: la vista lo DICHIARA
(pratico.disponibile = false) e il finale pieno non si raggiunge (nessun ripiego silenzioso).
"""
from __future__ import annotations

import re
from typing import Callable, Optional

from .config import Config
from .cornice import unita_finale
from .errori import ErroreConfigurazione

TIPI = ("pieno", "ridotto", "in_corso")
GUIDATI_AMMESSI = ("unita_finale", "tutto_il_nucleo")
# segnaposto ammessi nei testi di ogni finale (nomi dello schema, non valori)
SEGNAPOSTO = {
    "pieno": {"esercizio"},
    "ridotto": {"esercizio"},
    "in_corso": {"moduli_superati", "moduli_totali", "guidati_completati", "guidati_totali", "esercizio"},
}


class Finale:
    def __init__(self, cfg: Config, catalogo_l2, motore_l2, guidati, esercizi_superati: Optional[Callable[[str], set[int]]]):
        self.cfg, self.cat, self.motore, self.guidati = cfg, catalogo_l2, motore_l2, guidati
        self.esercizi_superati = esercizi_superati
        self.unita = unita_finale(cfg, catalogo_l2.corso)
        numero = cfg.prendi("officina", "esercizi_per_unita", tipo=dict).get(self.unita)
        if isinstance(numero, bool) or not isinstance(numero, int):
            raise ErroreConfigurazione(
                f"officina.finali: l'unita' del progetto finale {self.unita} non ha un esercizio numerato "
                f"(officina.esercizi_per_unita.{self.unita} = {numero!r}): il progetto pratico non esiste")
        self.esercizio = numero
        modo = cfg.prendi("officina", "finali", "guidati_richiesti", tipo=str)
        if modo not in GUIDATI_AMMESSI:
            raise ErroreConfigurazione(f"officina.finali.guidati_richiesti '{modo}' non previsto: valori ammessi {list(GUIDATI_AMMESSI)}")
        self.guidati_richiesti = [p.esercizio_guidato for m in catalogo_l2.corso.moduli for p in m.pillole
                                  if p.esercizio_guidato is not None and catalogo_l2.fascia(p.id) == "nucleo"
                                  and (modo == "tutto_il_nucleo" or m.id == self.unita)]
        if not self.guidati_richiesti:
            raise ErroreConfigurazione(f"officina.finali.guidati_richiesti '{modo}': nessun esercizio guidato di nucleo da richiedere")
        self.testi: dict[str, dict] = {}
        for tipo in TIPI:
            voce = cfg.prendi("officina", "finali", tipo, tipo=dict)
            self.testi[tipo] = {}
            for campo in ("etichetta", "testo"):
                testo = voce.get(campo)
                if not isinstance(testo, dict):
                    raise ErroreConfigurazione(f"officina.finali.{tipo}.{campo}: serve un testo per lingua")
                for lingua in cfg.lingue():
                    t = testo.get(lingua)
                    if not isinstance(t, str) or not t.strip():
                        raise ErroreConfigurazione(f"officina.finali.{tipo}.{campo}: manca il testo '{lingua}'")
                    ignoti = set(re.findall(r"\{(\w+)\}", t)) - SEGNAPOSTO[tipo]
                    if ignoti:
                        raise ErroreConfigurazione(f"officina.finali.{tipo}.{campo}.{lingua}: segnaposto sconosciuti {sorted(ignoti)}")
                self.testi[tipo][campo] = testo

    def _testo(self, tipo: str, campo: str, lingua: str, valori: dict) -> str:
        return re.sub(r"\{(\w+)\}", lambda m: str(valori[m.group(1)]), self.testi[tipo][campo][lingua])

    def stato(self, email: str, lingua: str) -> dict:
        moduli = self.motore.moduli_superati(email)
        st = self.motore.stato(email)
        completati = [eid for eid in self.guidati_richiesti if self.guidati.completato(st, eid)]
        disponibile = self.esercizi_superati is not None
        superato = disponibile and self.esercizio in self.esercizi_superati(email)
        teoria = all(moduli.values()) and len(completati) == len(self.guidati_richiesti)
        tipo = "pieno" if teoria and superato else "ridotto" if teoria else None
        valori = {"moduli_superati": sum(moduli.values()), "moduli_totali": len(moduli), "guidati_completati": len(completati),
                  "guidati_totali": len(self.guidati_richiesti), "esercizio": self.esercizio}
        chiave = tipo or "in_corso"
        return {
            "tipo": tipo,
            "etichetta": self._testo(chiave, "etichetta", lingua, valori),
            "testo": self._testo(chiave, "testo", lingua, valori),
            "teoria": {"completa": teoria, "moduli_superati": valori["moduli_superati"], "moduli_totali": valori["moduli_totali"],
                       "guidati_completati": len(completati), "guidati_totali": len(self.guidati_richiesti),
                       "guidati_mancanti": [eid for eid in self.guidati_richiesti if eid not in completati]},
            "pratico": {"esercizio": self.esercizio, "disponibile": disponibile, "superato": superato},
        }
