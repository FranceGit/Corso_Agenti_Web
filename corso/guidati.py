"""Esercizi guidati a passi dell'Officina (PILOTA, regola di France 4; CONTRATTO_PILOTA §5).

Un esercizio guidato e' un file di DATI (cartella officina.cartella_esercizi_guidati), scritto dagli agenti dei
contenuti senza toccare codice: passi numerati con dove / riquadro (facoltativo) / fai / comando / guarda, e per i passi con consegna un
controllo deterministico sul testo incollato dallo studente (espressioni regolari scritte nel file) e i messaggi
«se compare questo errore fai così». Il server controlla un passo alla volta e ricorda i passi superati nello stato
dello studente dell'Officina (StatoStudente.guidati). Le espressioni dei controlli e degli errori non escono verso
il browser: la vista dello studente contiene solo i testi.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Literal, Optional, Union

from pydantic import Field, model_validator

from .config import Config, RADICE_PROGETTO, leggi_json
from .errori import ErroreConfigurazione, ErroreFlusso, ErroreNonTrovato
from .lingua import risolvi
from .modello import Base, Testo


class Controllo(Base):
    tipo: Literal["contiene_tutti", "uguale"]
    # contiene_tutti: ogni espressione deve comparire (senza maiuscole). GIRO 2 STUDENTE O10 (25/11/2026): gli schemi possono
    # essere anche uno per lingua ({"it": [...], "en": [...]}, le lingue di Testo): la pagina accetta le parole della sua lingua.
    schemi: Optional[Union[list[str], dict[str, list[str]]]] = None
    valore: Optional[str] = None  # uguale: testo atteso, tolti gli spazi in testa e in coda

    @model_validator(mode="after")
    def _forma(self) -> "Controllo":
        if self.tipo == "contiene_tutti" and (not self.schemi or self.valore is not None):
            raise ValueError("controllo contiene_tutti: servono 'schemi' (non vuoti) e niente 'valore'")
        if self.tipo == "uguale" and (self.valore is None or self.schemi is not None):
            raise ValueError("controllo uguale: serve 'valore' e niente 'schemi'")
        gruppi = [self.schemi or []]
        if isinstance(self.schemi, dict):
            if set(self.schemi) != set(Testo.model_fields) or not all(self.schemi.values()):
                raise ValueError(f"controllo contiene_tutti: schemi per lingua servono, non vuoti, per {sorted(Testo.model_fields)}")
            gruppi = list(self.schemi.values())
        for s in (x for g in gruppi for x in g):
            re.compile(s)
        return self

    def supera(self, testo: str, lingua: str | None = None) -> bool:
        if self.tipo == "uguale":
            return testo.strip() == self.valore.strip()
        schemi = self.schemi
        if isinstance(schemi, dict):
            if lingua not in schemi:
                raise ErroreConfigurazione(f"controllo con schemi per lingua: lingua {lingua!r} assente ({sorted(schemi)})")
            schemi = schemi[lingua]
        return all(re.search(s, testo, re.IGNORECASE) for s in schemi)


class Consegna(Base):
    etichetta: Testo
    controllo: Controllo
    esito_ok: Testo
    esito_no: Testo


class ErroreNoto(Base):
    se_compare: str = Field(min_length=1)
    spiega: Testo
    fai: Testo

    @model_validator(mode="after")
    def _schema(self) -> "ErroreNoto":
        re.compile(self.se_compare)
        return self


class RimandoScheda(Base):
    """La scheda da riaprire se lo studente non ricorda (CORREZIONI-STUDENTE, 24/11/2026): la pillola e, se serve,
    il segmento della sua lezione. Il server la traduce in titolo, codice visibile e titolo del passo."""
    pillola: str = Field(min_length=1)
    segmento: Optional[str] = Field(default=None, min_length=1)


class Riquadro(Base):
    """GIRO 2 O8 (24/11/2026): un materiale da leggere nel passo (una traccia, la scheda di un allarme), mostrato in un
    riquadro a parte, una riga sotto l'altra, prima del «Fai»: cosi' le sue righe non si mescolano con le istruzioni."""
    titolo: Testo
    righe: list[Testo] = Field(min_length=1)


class Passo(Base):
    id: str = Field(pattern=r"^[a-z0-9_]+$")
    scheda: Optional[RimandoScheda] = None
    dove: Testo
    riquadro: Optional[Riquadro] = None
    fai: list[Testo] = Field(min_length=1)
    comando: Optional[str] = Field(default=None, min_length=1)
    guarda: Testo
    consegna: Optional[Consegna]
    errori: list[ErroreNoto]


class EsercizioGuidato(Base):
    why: str = Field(alias="_why")
    versione_schema: Literal[1]
    id: str = Field(pattern=r"^[a-z0-9_]+$")
    pillola: str
    titolo: Testo
    introduzione: Testo
    passi: list[Passo] = Field(min_length=1)
    conclusione: Testo

    @model_validator(mode="after")
    def _passi_unici(self) -> "EsercizioGuidato":
        ids = [p.id for p in self.passi]
        if len(set(ids)) != len(ids):
            raise ValueError(f"esercizio guidato {self.id}: id di passo duplicati {ids}")
        return self


class EserciziGuidati:
    """Carica e controlla gli esercizi guidati; incrocia pillole e file (in entrambe le direzioni)."""

    def __init__(self, cfg: Config, catalogo, motore):
        self.cat = catalogo
        self.motore = motore
        rel = cfg.prendi("officina", "cartella_esercizi_guidati", tipo=str)
        self.caratteri_massimi = cfg.prendi("officina", "esercizi_guidati_caratteri_massimi", tipo=int)
        self.con_rimando = cfg.prendi("officina", "esercizi_guidati_con_rimando_scheda", tipo=list)
        cartella = RADICE_PROGETTO / rel
        if not cartella.is_dir():
            raise ErroreConfigurazione(f"officina.cartella_esercizi_guidati: cartella {rel} assente")
        self.esercizi: dict[str, EsercizioGuidato] = {}
        for f in sorted(cartella.glob("*.json")):
            self._aggiungi(f)
        pillole = {p.id: p for p in catalogo.corso.pillole()}
        for e in self.esercizi.values():
            if e.pillola not in pillole:
                raise ErroreConfigurazione(f"esercizio guidato {e.id}: pillola {e.pillola} inesistente")
            if pillole[e.pillola].esercizio_guidato != e.id:
                raise ErroreConfigurazione(
                    f"esercizio guidato {e.id}: la pillola {e.pillola} non lo collega (esercizio_guidato = "
                    f"{pillole[e.pillola].esercizio_guidato!r})")
        for p in pillole.values():
            if p.esercizio_guidato is not None and p.esercizio_guidato not in self.esercizi:
                raise ErroreConfigurazione(
                    f"pillola {p.id}: esercizio_guidato {p.esercizio_guidato!r} assente da {rel}")
        for eid in self.con_rimando:
            if eid not in self.esercizi:
                raise ErroreConfigurazione(f"officina.esercizi_guidati_con_rimando_scheda: esercizio guidato {eid!r} assente da {rel}")
            senza = [p.id for p in self.esercizi[eid].passi if p.scheda is None]
            if senza:
                raise ErroreConfigurazione(
                    f"esercizio guidato {eid}: l'introduzione promette la scheda da riaprire, ma i passi {senza} non la indicano")
        for e in self.esercizi.values():
            for p in e.passi:
                if p.scheda is not None:
                    self._verifica_rimando(e.id, p.id, p.scheda, pillole)

    def _verifica_rimando(self, eid: str, pid: str, r: RimandoScheda, pillole: dict) -> None:
        if r.pillola not in pillole:
            raise ErroreConfigurazione(f"esercizio guidato {eid}, passo {pid}: scheda {r.pillola} inesistente")
        if r.segmento is None:
            return
        lez = self.cat.lezioni.get(r.pillola)
        if lez is None or r.segmento not in {s.id for s in lez.segmenti}:
            raise ErroreConfigurazione(
                f"esercizio guidato {eid}, passo {pid}: la scheda {r.pillola} non ha il passo {r.segmento!r}")

    def _rimando(self, r: RimandoScheda | None, lingua: str) -> dict | None:
        """Il rimando come lo vede lo studente: codice visibile, titolo della scheda e titolo del passo."""
        if r is None:
            return None
        vista = {"pillola": r.pillola, "codice": self.cat.codice(r.pillola, lingua),
                 "titolo": risolvi(self.cat.pillola(r.pillola).titolo.model_dump(), lingua), "passo": None}
        if r.segmento is not None:
            seg = next(s for s in self.cat.lezioni[r.pillola].segmenti if s.id == r.segmento)
            vista["passo"] = risolvi(seg.titolo.model_dump(), lingua)
        return vista

    def _aggiungi(self, f: Path) -> None:
        try:
            e = EsercizioGuidato.model_validate(leggi_json(f))
        except (ValueError, re.error) as err:
            raise ErroreConfigurazione(f"{f.name}: esercizio guidato non valido ({err})") from None
        if e.id != f.stem:
            raise ErroreConfigurazione(f"{f.name}: l'id {e.id} deve coincidere con il nome del file")
        self.esercizi[e.id] = e

    def _esercizio(self, eid: str) -> EsercizioGuidato:
        if eid not in self.esercizi:
            raise ErroreNonTrovato(f"esercizio guidato {eid} inesistente")
        return self.esercizi[eid]

    def _verifica_aperto(self, email: str, e: EsercizioGuidato):
        st = self.motore.stato(email)
        self.motore._verifica_sbloccato(st, e.pillola)  # stessa porta della pillola che lo collega
        return st

    def completato(self, st, eid: str) -> bool:
        """Tutti i passi dell'esercizio guidato risultano superati nello stato dello studente (finali dell'Officina)."""
        e = self._esercizio(eid)
        return {p.id for p in e.passi} <= set(st.guidati.get(eid, []))

    def vista(self, email: str, eid: str, lingua: str) -> dict:
        e = self._esercizio(eid)
        st = self._verifica_aperto(email, e)
        superati = st.guidati.get(eid, [])
        passi = [{"id": p.id, "numero": i, "dove": p.dove.model_dump(), "fai": [x.model_dump() for x in p.fai],
                  "riquadro": p.riquadro.model_dump() if p.riquadro else None,
                  "comando": p.comando, "guarda": p.guarda.model_dump(),
                  "consegna": {"etichetta": p.consegna.etichetta.model_dump()} if p.consegna else None,
                  "superato": p.id in superati, "scheda": self._rimando(p.scheda, lingua)}
                 for i, p in enumerate(e.passi, start=1)]
        dati = {"id": e.id, "pillola": e.pillola, "titolo": e.titolo.model_dump(),
                "introduzione": e.introduzione.model_dump(), "conclusione": e.conclusione.model_dump(),
                "passi": passi}
        vista = risolvi(dati, lingua)
        vista["completato"] = len(superati) == len(e.passi)
        vista["prossimo_passo"] = next((p.id for p in e.passi if p.id not in superati), None)
        return vista

    def verifica_passo(self, email: str, eid: str, passo_id: str, testo: str | None, lingua: str) -> dict:
        """Controlla un passo: si puo' fare solo il prossimo (o rifarne uno gia' superato). Senza consegna basta
        dichiararlo fatto; con consegna serve il testo incollato, e un errore noto spiega che cosa fare."""
        e = self._esercizio(eid)
        st = self._verifica_aperto(email, e)
        superati = st.guidati.setdefault(eid, [])
        passo = next((p for p in e.passi if p.id == passo_id), None)
        if passo is None:
            raise ErroreNonTrovato(f"esercizio guidato {eid}: passo {passo_id} inesistente")
        prossimo = next((p.id for p in e.passi if p.id not in superati), None)
        if passo.id not in superati and passo.id != prossimo:
            raise ErroreFlusso("passo_non_in_ordine", f"esercizio guidato {eid}: prima il passo {prossimo}")
        esito = {"passo": passo.id, "superato": True, "messaggio": None, "errore_noto": None}
        if passo.consegna is not None:
            if testo is None or not testo.strip():
                raise ErroreFlusso("testo_mancante", f"esercizio guidato {eid}, passo {passo.id}: incolla la risposta")
            if len(testo) > self.caratteri_massimi:
                raise ErroreFlusso("testo_troppo_lungo",
                                   f"esercizio guidato {eid}, passo {passo.id}: al massimo {self.caratteri_massimi} caratteri")
            if passo.consegna.controllo.supera(testo, lingua):
                esito["messaggio"] = risolvi(passo.consegna.esito_ok.model_dump(), lingua)
            else:
                esito["superato"] = False
                noto = next((x for x in passo.errori if re.search(x.se_compare, testo, re.IGNORECASE)), None)
                if noto is not None:
                    esito["errore_noto"] = risolvi({"spiega": noto.spiega.model_dump(), "fai": noto.fai.model_dump()}, lingua)
                else:
                    esito["messaggio"] = risolvi(passo.consegna.esito_no.model_dump(), lingua)
        if esito["superato"] and passo.id not in superati:
            superati.append(passo.id)
        self.motore.archivio.salva(st)
        esito["completato"] = len(superati) == len(e.passi)
        esito["prossimo_passo"] = next((p.id for p in e.passi if p.id not in superati), None)
        return esito
