"""Catalogo dei contenuti: carica corso, knowledge graph e lezioni, li incrocia e decide cosa e' erogabile.

Una domanda e' EROGABILE solo se rispetta tutte le regole (distrattori classificati, budget di lettura,
concetto principale, segmento di aiuto, testi completi in tutte le lingue). Le altre restano nel modello
ma non vengono mai servite: il motivo e' scritto nel rapporto, mai taciuto.
"""
from __future__ import annotations

import re
from pathlib import Path

from .config import Config, leggi_json
from .errori import ErroreConfigurazione, ErroreDati, ErroreNonTrovato
from .lingua import testi_mancanti
from .migrazioni import migra_corso
from .modello import Corso, Domanda, Fascia, KnowledgeGraph, Lezione, Pillola
from .regole_domande import violazioni_livello


class Catalogo:
    def __init__(self, cfg: Config):
        self.cfg = cfg
        self.corso = Corso.model_validate(migra_corso(leggi_json(cfg.percorso_file("corso"))))
        self.kg = KnowledgeGraph.model_validate(leggi_json(cfg.percorso_file("knowledge_graph")))
        # al massimo una lezione e un laboratorio per pillola, indicizzati per id di pillola
        self.lezioni: dict[str, Lezione] = {}
        self.laboratori: dict[str, Lezione] = {}
        self._carica_lezioni(cfg.percorso_file("cartella_lezioni"))
        self._domande: dict[str, Domanda] = {}
        self._banca: dict[str, list[Domanda]] = {}
        self._verifica_incroci()
        self.fasce: dict[str, str] = self._fasce()
        self.codici: dict[str, dict[str, str]] = self._codici()
        self.motivi_non_erogabile: dict[str, list[str]] = {did: self._motivi(d) for did, d in self._domande.items()}

    # ------------------------------------------------------------ caricamento

    def _carica_lezioni(self, cartella: Path) -> None:
        if not cartella.is_dir():
            raise ErroreDati(f"cartella delle lezioni non trovata: {cartella}")
        for f in sorted(cartella.glob("*.json")):
            lez = Lezione.model_validate(leggi_json(f))
            dove = self.lezioni if lez.tipo == "lezione" else self.laboratori
            if lez.pillola in dove:
                nome = "due lezioni" if lez.tipo == "lezione" else "due laboratori"
                raise ErroreDati(f"{nome} per la pillola {lez.pillola}: {dove[lez.pillola].id} e {lez.id}")
            dove[lez.pillola] = lez

    def tutte_le_lezioni(self) -> list[Lezione]:
        """Lezioni e laboratori insieme (per controlli, moduli JS serviti, collaudo)."""
        return list(self.lezioni.values()) + list(self.laboratori.values())

    def _verifica_incroci(self) -> None:
        nodi = {n.id for n in self.kg.nodi}
        pillole = {p.id for p in self.corso.pillole()}
        for p in self.corso.pillole():
            for c in p.concetti:
                if c not in nodi:
                    raise ErroreDati(f"pillola {p.id}: concetto {c} assente dal knowledge graph")
                if p.id not in self.kg.nodo(c).pillole:
                    raise ErroreDati(f"pillola {p.id}: il concetto {c} nel knowledge graph non cita questa pillola")
            for pre in p.prerequisiti:
                if pre not in pillole:
                    raise ErroreDati(f"pillola {p.id}: prerequisito {pre} inesistente")
            self._banca[p.id] = list(p.domande)
        for n in self.kg.nodi:
            for pid in n.pillole:
                if pid not in pillole:
                    raise ErroreDati(f"concetto {n.id}: pillola {pid} inesistente")
        cartella_anim = self.cfg.percorso_file("cartella_animazioni")
        for pid, lab in self.laboratori.items():
            if pid not in self.lezioni:
                raise ErroreDati(f"laboratorio {lab.id}: la pillola {pid} non ha la lezione principale")
        for lez in self.tutte_le_lezioni():
            pid = lez.pillola
            if pid not in pillole:
                raise ErroreDati(f"lezione {lez.id}: pillola {pid} inesistente")
            if not (cartella_anim / f"{lez.componente}.js").is_file():
                raise ErroreDati(f"lezione {lez.id}: componente {lez.componente}.js assente in {cartella_anim}")
            for s in lez.segmenti:
                for c in s.concetti:
                    if c not in nodi:
                        raise ErroreDati(f"lezione {lez.id}, segmento {s.id}: concetto {c} inesistente")
            for d in lez.domande:
                if d.pillola != pid:
                    raise ErroreDati(f"lezione {lez.id}: la domanda {d.id} dichiara la pillola {d.pillola}")
            self._banca[pid].extend(lez.domande)
        for pid, domande in self._banca.items():
            for d in domande:
                for c in d.concetti:
                    if c not in nodi:
                        raise ErroreDati(f"domanda {d.id}: concetto {c} inesistente")
                if d.id in self._domande:
                    raise ErroreDati(f"id di domanda duplicato fra corso e lezioni: {d.id}")
                if d.segmento_aiuto is not None:
                    self.riferimento_aiuto(d)  # un riferimento che non porta da nessuna parte ferma il caricamento
                self._domande[d.id] = d

    def _fasce(self) -> dict[str, str]:
        """Fascia di ogni pillola (PILOTA): quella scritta nei dati o, se manca, percorso.fascia_predefinita.

        Il default si legge solo se serve: se manca e una pillola non dichiara la fascia, l'errore nomina la pillola
        (nessun ripiego muto). Nessuna pillola puo' avere una bonus fra i prerequisiti: il bonus non apre nulla."""
        ammesse = Fascia.__args__
        fasce: dict[str, str] = {}
        for p in self.corso.pillole():
            if p.fascia is not None:
                fasce[p.id] = p.fascia
                continue
            try:
                predefinita = self.cfg.prendi("percorso", "fascia_predefinita", tipo=str)
            except ErroreConfigurazione as e:
                raise ErroreConfigurazione(f"pillola {p.id} senza 'fascia' e nessun default: {e}") from None
            if predefinita not in ammesse:
                raise ErroreConfigurazione(f"percorso.fascia_predefinita '{predefinita}' non prevista: valori ammessi {list(ammesse)}")
            fasce[p.id] = predefinita
        for p in self.corso.pillole():
            bonus = [pre for pre in p.prerequisiti if fasce[pre] == "bonus"]
            if bonus:
                raise ErroreDati(f"pillola {p.id}: prerequisiti bonus {bonus} (una pillola bonus non apre e non blocca nulla)")
        return fasce

    def _codici(self) -> dict[str, dict[str, str]]:
        """Codice VISIBILE di ogni pillola, per lingua (V5, A9 di France: nucleo e approfondimenti riconoscibili).

        percorso.codice_visibile.fonte: "id" = l'id della pillola (Livello 1: P3.2); "dati" = il campo codice_visibile
        della pillola, obbligatorio e uguale alla regola di config (formato_nucleo con {modulo} e {n}, numerazione in
        sequenza delle sole schede di nucleo del modulo; formato_bonus con {modulo} e {lettera}, lettere_bonus in
        ordine). Un codice mancante o diverso dalla regola ferma il caricamento e nomina la pillola."""
        fonte = self.cfg.prendi("percorso", "codice_visibile", "fonte", tipo=str)
        lingue = self.cfg.lingue()
        if fonte == "id":
            return {p.id: {l: p.id for l in lingue} for p in self.corso.pillole()}
        if fonte != "dati":
            raise ErroreConfigurazione(f"percorso.codice_visibile.fonte = {fonte!r}: valori ammessi ['id', 'dati']")
        formati = {f: self.cfg.prendi("percorso", "codice_visibile", f"formato_{f}", tipo=dict) for f in ("nucleo", "bonus")}
        lettere = self.cfg.prendi("percorso", "codice_visibile", "lettere_bonus", tipo=str)
        for f, testi in formati.items():
            for l in lingue:
                if not isinstance(testi.get(l), str) or not testi[l].strip():
                    raise ErroreConfigurazione(f"percorso.codice_visibile.formato_{f}: manca il testo '{l}'")
        codici: dict[str, dict[str, str]] = {}
        for m in self.corso.moduli:
            n = k = 0
            for p in m.pillole:
                if self.fasce[p.id] == "nucleo":
                    n += 1
                    valori = {"modulo": m.id, "n": n}
                else:
                    if k >= len(lettere):
                        raise ErroreConfigurazione(f"percorso.codice_visibile.lettere_bonus: troppo poche lettere per {m.id}")
                    valori = {"modulo": m.id, "lettera": lettere[k]}
                    k += 1
                atteso = {l: formati[self.fasce[p.id]][l].format(**valori) for l in lingue}
                if p.codice_visibile is None:
                    raise ErroreDati(f"pillola {p.id}: manca codice_visibile (atteso {atteso})")
                scritto = {l: getattr(p.codice_visibile, l) for l in lingue}
                if scritto != atteso:
                    raise ErroreDati(f"pillola {p.id}: codice_visibile {scritto} diverso dalla regola di config {atteso}")
                codici[p.id] = atteso
        return codici

    def codice(self, pid: str, lingua: str) -> str:
        """Codice da mostrare allo studente per la pillola (mai l'id interno, se la config dice «dati»)."""
        self.pillola(pid)
        return self.codici[pid][lingua]

    def fascia(self, pid: str) -> str:
        self.pillola(pid)
        return self.fasce[pid]

    def nucleo(self, modulo_id: str | None = None) -> list[str]:
        """Pillole di nucleo (di un modulo o di tutto il corso), nell'ordine del corso."""
        return [p.id for m in self.corso.moduli if modulo_id in (None, m.id) for p in m.pillole
                if self.fasce[p.id] == "nucleo"]

    def riferimento_aiuto(self, d: Domanda) -> dict:
        """Dove porta il segmento di aiuto di una domanda: un segmento della lezione (o del laboratorio) o un passo della scaletta.

        {"scheda": "lezione"|"laboratorio", "segmento": id} oppure {"scheda": "scaletta", "passo": indice da 0}.
        Un id presente sia nella lezione sia nel laboratorio porta alla lezione.
        """
        if d.segmento_aiuto is None:
            raise ErroreDati(f"domanda {d.id}: segmento_aiuto non assegnato")
        prefisso = self.cfg.prendi("aiuti", "prefisso_passo_scaletta", tipo=str)
        rif = d.segmento_aiuto
        if rif.startswith(prefisso):
            numero = rif[len(prefisso):]
            scaletta = self.corso.pillola(d.pillola).scaletta
            if not numero.isdigit() or not 1 <= int(numero) <= len(scaletta):
                raise ErroreDati(f"domanda {d.id}: segmento_aiuto {rif} fuori dalla scaletta di {d.pillola} ({len(scaletta)} passi)")
            return {"scheda": "scaletta", "passo": int(numero) - 1}
        lez = self.lezioni.get(d.pillola)
        lab = self.laboratori.get(d.pillola)
        for scheda, l in (("lezione", lez), ("laboratorio", lab)):
            if l is not None and rif in {s.id for s in l.segmenti}:
                return {"scheda": scheda, "segmento": rif}
        dove = f"nella lezione {lez.id}" + (f" ne' nel laboratorio {lab.id}" if lab else "") if lez else f"(la pillola {d.pillola} non ha lezione)"
        raise ErroreDati(f"domanda {d.id}: segmento_aiuto {rif} inesistente {dove}")

    # ------------------------------------------------------------ erogabilita'

    def _motivi(self, d: Domanda) -> list[str]:
        motivi: list[str] = []
        pillola = self.corso.pillola(d.pillola)
        if d.concetto_principale is None:
            motivi.append("concetto principale non assegnato")
        elif d.concetto_principale not in pillola.concetti:
            motivi.append(f"concetto principale {d.concetto_principale} non appartiene alla pillola {pillola.id}")
        motivi += violazioni_livello(d.livello1, "livello 1", self.cfg)
        motivi += violazioni_livello(d.livello2, "livello 2", self.cfg)
        for liv_nome, liv in (("livello 1", d.livello1), ("livello 2", d.livello2)):
            if liv.perche is None:
                motivi.append(f"{liv_nome}: manca il perche' (spiegazione della risposta corretta)")
        tipi_aiuto = [g["tipo"] for g in self.cfg.prendi("aiuti", "scala", tipo=list)]
        if "segmento" in tipi_aiuto and d.segmento_aiuto is None:
            motivi.append("manca il segmento di aiuto (la scala degli aiuti prevede il segmento)")
        if d.striscia is None:
            motivi.append("striscia non assegnata (punto di vista: definizione, esempio pratico, contro-esempio, diagnosi)")
        for lingua in self.cfg.lingue():
            mancanti = testi_mancanti(d.model_dump(), lingua)
            if mancanti:
                motivi.append(f"{len(mancanti)} testi senza traduzione '{lingua}'")
        return motivi

    def erogabile(self, did: str) -> bool:
        return not self.motivi_non_erogabile[did]

    def domanda(self, did: str) -> Domanda:
        if did not in self._domande:
            raise ErroreNonTrovato(f"domanda {did} inesistente")
        return self._domande[did]

    def domande_della_pillola(self, pid: str) -> list[Domanda]:
        """Tutte le domande della pillola (corso e lezioni), erogabili o no."""
        self.pillola(pid)
        return list(self._banca[pid])

    def domande_erogabili(self, pid: str) -> list[Domanda]:
        return [d for d in self._banca[pid] if self.erogabile(d.id)]

    def pillola(self, pid: str) -> Pillola:
        try:
            return self.corso.pillola(pid)
        except KeyError:
            raise ErroreNonTrovato(f"pillola {pid} inesistente") from None

    def rapporto(self) -> dict:
        """Riepilogo per autori e collaudo: quante domande sono erogabili e perche' le altre no."""
        per_motivo: dict[str, int] = {}
        for motivi in self.motivi_non_erogabile.values():
            for m in motivi:
                chiave = re.sub(r"^livello \d: ", "", m)
                chiave = re.split(r"[:(]", chiave)[0].strip()
                chiave = re.sub(r"\d+", "N", chiave)
                per_motivo[chiave] = per_motivo.get(chiave, 0) + 1
        return {
            "pillole": len(self.corso.pillole()),
            "concetti": len(self.kg.nodi),
            "archi": len(self.kg.archi),
            "lezioni_interattive": sorted(self.lezioni),
            "laboratori": sorted(self.laboratori),
            "domande_totali": len(self._domande),
            "domande_erogabili": sum(1 for d in self._domande if self.erogabile(d)),
            "motivi_non_erogabile": dict(sorted(per_motivo.items(), key=lambda kv: -kv[1])),
        }
