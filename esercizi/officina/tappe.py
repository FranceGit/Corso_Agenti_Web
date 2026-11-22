"""Esercizi dell'Officina A TAPPE (progetto finale O10): ogni controllo appartiene a una tappa, la tappa n+1 si
corregge solo quando la tappa n ha raggiunto la sua soglia.

Estensione generica e retrocompatibile di EsercizioOfficina:
  - TAPPE: [{"numero", "titolo": Testo, "consegna": [Testo], "file": [percorsi]}] in ordine;
  - controlli_tappe(): [(numero tappa | None, Controllo)]; None = controllo trasversale (sempre corretto);
  - una tappa e' «raggiunta» con punti >= soglia_tappa (parametri dell'esercizio in config) e nessun bloccante
    fallito al suo interno; i testi che il verbale mostra (tappa chiusa, gruppo dei controlli trasversali) stanno in
    parametri_esercizi.<numero>.testi_tappe, IT/EN: qui nel codice non ci sono testi; valida_parametri() (chiamata dal
    motore all'avvio) rifiuta testi mancanti e una soglia piu' alta del peso di una tappa; i controlli delle tappe dopo una non raggiunta restano CHIUSI (Esito.chiuso: 0 punti,
    ne' falliti ne' bloccanti), non bocciati;
  - gruppi_verbale(): punteggio e stato di ogni tappa nel verbale (chiave «gruppi», solo per questi esercizi);
  - l'area aggiunge «tappe» (la pagina esercizi raggruppa i file per tappa) e il pacchetto accetta il campo «tappa».
La correzione resta una funzione pura della fotografia: lo stato delle tappe si ricalcola dai controlli stessi.
"""
from __future__ import annotations

from dataclasses import replace

from corso.errori import ErroreDati, ErroreFlusso

from ..motore.contratto import Controllo, Esito, verifica_testo
from .base import EsercizioOfficina

# testi obbligatori in parametri_esercizi.<numero>.testi_tappe, con i segnaposto che ciascuno deve contenere
TESTI_TAPPE = {"tappa_chiusa": ("{tappa}", "{precedente}"), "trasversale": ()}


class EsercizioATappe(EsercizioOfficina):
    TAPPE: list[dict] = []
    FILE_COMUNI: tuple[str, ...] = ()  # file che stanno in ogni tappa (es. la checklist)

    def controlli_tappe(self) -> list[tuple[int | None, Controllo]]:  # pragma: no cover - astratto
        raise NotImplementedError

    # ------------------------------------------------------------ controlli con il cancello di tappa

    def controlli(self) -> list[Controllo]:
        out = []
        for tappa, c in self.controlli_tappe():
            if tappa is None or tappa == self.TAPPE[0]["numero"]:
                out.append(c)
            else:
                out.append(replace(c, verifica=self._con_cancello(tappa, c.verifica)))
        return out

    def _con_cancello(self, tappa: int, verifica):
        def v(ctx) -> Esito:
            precedente = self.tappa_bloccante(ctx, tappa)
            if precedente is not None:
                modello = self.testo_tappe(ctx.parametri, "tappa_chiusa")
                return Esito(False, {lingua: t.format(tappa=tappa, precedente=precedente) for lingua, t in modello.items()},
                             chiuso=True)
            return verifica(ctx)
        return v

    def soglia_tappa(self, parametri: dict) -> float:
        if "soglia_tappa" not in parametri:
            raise ErroreDati(f"esercizio {self.numero}: manca parametri_esercizi.{self.numero}.soglia_tappa in config")
        return float(parametri["soglia_tappa"])

    def testo_tappe(self, parametri: dict, nome: str) -> dict:
        """Un testo IT/EN di parametri_esercizi.<numero>.testi_tappe: se manca o e' incompleto, errore che dice dove."""
        dove = f"parametri_esercizi.{self.numero}.testi_tappe"
        testi = parametri.get("testi_tappe")
        if not isinstance(testi, dict) or nome not in testi:
            raise ErroreDati(f"esercizio {self.numero}: manca {dove}.{nome} in config")
        verifica_testo(testi[nome], f"{dove}.{nome}")
        for segnaposto in TESTI_TAPPE[nome]:
            senza = sorted(lingua for lingua, t in testi[nome].items() if segnaposto not in t)
            if senza:
                raise ErroreDati(f"{dove}.{nome}: manca il segnaposto {segnaposto} nelle lingue {senza}")
        return testi[nome]

    def valida_parametri(self, parametri: dict) -> None:
        """Coerenza tra i parametri in config e le tappe (il motore la chiama all'avvio, dopo valida())."""
        for nome in TESTI_TAPPE:
            self.testo_tappe(parametri, nome)
        soglia = self.soglia_tappa(parametri)
        pesi = {t["numero"]: 0 for t in self.TAPPE}
        for tappa, c in self.controlli_tappe():
            if tappa is not None:
                pesi[tappa] += c.peso
        irraggiungibili = {n: p for n, p in pesi.items() if soglia > p}
        if irraggiungibili:
            raise ErroreDati(f"esercizio {self.numero}: soglia_tappa {soglia:g} maggiore del peso di tappe che non potrebbero "
                             f"mai raggiungerla (tappa: peso) {irraggiungibili}")

    def esito_tappa(self, ctx, tappa: int) -> dict:
        """Punti e bloccanti di una tappa, valutando i SUOI controlli (senza cancello)."""
        punti, bloccanti, peso = 0.0, [], 0
        for t, c in self.controlli_tappe():
            if t != tappa:
                continue
            e = c.verifica(ctx)
            punti += round(c.peso * e.quota(), 1)
            peso += c.peso
            if c.bloccante and not e.superato:
                bloccanti.append(c.id)
        soglia = self.soglia_tappa(ctx.parametri)
        return {"punti": round(punti, 1), "peso": peso, "bloccanti": bloccanti,
                "raggiunta": punti >= soglia and not bloccanti}

    def tappa_bloccante(self, ctx, tappa: int) -> int | None:
        """Il numero della prima tappa precedente non raggiunta (None = la tappa e' aperta)."""
        for t in self.TAPPE:
            if t["numero"] >= tappa:
                return None
            if not self.esito_tappa(ctx, t["numero"])["raggiunta"]:
                return t["numero"]
        return None

    def tappa_di(self) -> dict[str, int | None]:
        return {c.id: t for t, c in self.controlli_tappe()}

    def gruppi_verbale(self, righe: list[dict], parametri: dict) -> list[dict]:
        soglia = self.soglia_tappa(parametri)
        di = self.tappa_di()
        out = []
        for t in self.TAPPE:
            mie = [r for r in righe if di.get(r["id"]) == t["numero"]]
            punti = round(sum(r["punti"] for r in mie), 1)
            if all(r.get("chiuso") for r in mie):
                stato = "chiusa"
            elif punti >= soglia and not any(r["bloccante"] and not r["superato"] for r in mie):
                stato = "raggiunta"
            else:
                stato = "aperta"
            out.append({"tappa": t["numero"], "titolo": t["titolo"], "punti": punti, "peso": sum(r["peso"] for r in mie),
                        "soglia": soglia, "stato": stato, "controlli": [r["id"] for r in mie]})
        trasversali = [r["id"] for r in righe if di.get(r["id"]) is None]
        if trasversali:
            out.append({"tappa": None, "titolo": self.testo_tappe(parametri, "trasversale"),
                        "punti": round(sum(r["punti"] for r in righe if r["id"] in trasversali), 1),
                        "peso": sum(r["peso"] for r in righe if r["id"] in trasversali), "soglia": None,
                        "stato": "trasversale", "controlli": trasversali})
        return out

    # ------------------------------------------------------------ area e pacchetto

    def file_della_tappa(self, numero: int) -> list[str]:
        t = next((t for t in self.TAPPE if t["numero"] == numero), None)
        if t is None:
            raise ErroreFlusso("tappa_sconosciuta", f"la tappa {numero} non esiste (tappe: {[x['numero'] for x in self.TAPPE]})")
        return list(t["file"]) + [f for f in self.FILE_COMUNI if f not in t["file"]]

    def area(self, lab, lingua: str) -> dict:
        a = super().area(lab, lingua)
        a["tappe"] = [{"numero": t["numero"], "titolo": t["titolo"][lingua], "consegna": [p[lingua] for p in t["consegna"]],
                       "file": list(t["file"])} for t in self.TAPPE]
        a["file_comuni"] = list(self.FILE_COMUNI)
        a["pacchetto"]["comando_tappa"] = f"{a['pacchetto']['comando']} --tappa N"
        return a

    def azione(self, lab, nome: str, parametri: dict) -> dict:
        if nome == "importa_pacchetto" and isinstance(parametri.get("pacchetto"), dict) and "tappa" in parametri["pacchetto"]:
            p = parametri["pacchetto"]
            tappa = p["tappa"]
            if not isinstance(tappa, int) or isinstance(tappa, bool):
                raise ErroreFlusso("pacchetto_non_valido", "il campo 'tappa' del pacchetto deve essere un numero")
            ammessi = set(self.file_della_tappa(tappa))
            estranei = sorted(str(k) for k in (p.get("file") or {}) if k not in ammessi)
            if estranei:
                raise ErroreFlusso("pacchetto_non_valido", f"il pacchetto della tappa {tappa} contiene file di altre tappe: {', '.join(estranei)}")
        return super().azione(lab, nome, parametri)

    # ------------------------------------------------------------ coerenza

    def valida(self) -> None:
        dove = f"esercizio {self.numero} ({self.id})"
        if not self.TAPPE:  # prima del resto: senza tappe non si possono nemmeno costruire i controlli
            raise ErroreDati(f"{dove}: un esercizio a tappe ha almeno una tappa")
        super().valida()
        numeri = [t["numero"] for t in self.TAPPE]
        if numeri != sorted(set(numeri)):
            raise ErroreDati(f"{dove}: tappe non in ordine o ripetute {numeri}")
        percorsi = {f["percorso"] for f in self.FILE}
        for t in self.TAPPE:
            verifica_testo(t["titolo"], f"{dove}.tappa{t['numero']}.titolo")
            for i, p in enumerate(t["consegna"]):
                verifica_testo(p, f"{dove}.tappa{t['numero']}.consegna[{i}]")
            if not set(t["file"]) <= percorsi:
                raise ErroreDati(f"{dove}: la tappa {t['numero']} cita file inesistenti {sorted(set(t['file']) - percorsi)}")
        if not set(self.FILE_COMUNI) <= percorsi:
            raise ErroreDati(f"{dove}: file comuni inesistenti {sorted(set(self.FILE_COMUNI) - percorsi)}")
        for tappa, _ in self.controlli_tappe():
            if tappa is not None and tappa not in numeri:
                raise ErroreDati(f"{dove}: controllo assegnato alla tappa {tappa}, che non esiste")
