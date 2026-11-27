"""Cornice del Livello 2 «Officina» e cast di fantasia: caricamento, validazione e vista calcolata.

File (PIANO_IMPLEMENTAZIONE_v01 §2.1-§2.2), percorsi in config `officina.file_cornice` e `officina.file_cast`:
  - cornice: promessa del livello, voci «come si lavora», e per ogni unita' promessa, gancio, consegna,
    pezzo del progetto finale e gancio di ogni pillola. Testi di presentazione, non contenuti valutati;
  - cast: personaggi ricorrenti (un solo lead d'esempio) e nomi vietati.

Tutto cio' che si puo' derivare dal corso NON sta nella cornice e si calcola qui (mai a mano): durata delle
lezioni, esercizio dell'unita', tappe del progetto finale (le pillole dell'unita' finale con prerequisiti in altre unita'),
unita' che alimentano ogni tappa (dai prerequisiti), tappa a cui contribuisce ogni unita', concetti dell'unita'.

Errori: un file mancante, una chiave in piu', un'unita' o una pillola mancante, in piu' o fuori ordine, un testo
vuoto, un pezzo del progetto nullo fuori dall'unita' finale, un cast incoerente fermano l'avvio con un
ErroreConfigurazione che nomina l'elemento. Un'unita' non finale che non alimenta nessuna tappa e' un avviso
dichiarato nel log (non un errore).
"""
from __future__ import annotations

import logging
import re
from typing import Any, Literal, Optional, get_args

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .config import RADICE_PROGETTO, Config, leggi_json
from .errori import ErroreConfigurazione
from .lingua import risolvi
from .modello import Corso, KnowledgeGraph

log = logging.getLogger("corso.cornice")

RuoloCast = Literal["lead_esempio", "lead", "collega", "cliente"]
RUOLI_CAST = get_args(RuoloCast)
RUOLO_LEAD_ESEMPIO = "lead_esempio"
# Chiavi minime del blocco `presentazione` (contratto PIANO §2.4): nomi dello schema, non valori.
CHIAVI_PRESENTAZIONE = ("colori_anelli", "colori_stati", "colori_in_preparazione", "coriandoli", "celebrazione",
                        "icone_esito", "briefing_ingresso", "chiusura_unita", "ponte_esercizio", "cornice", "danno_salute",
                        "segno_superato")
# Misure (numeri > 0) della spunta dello stato «superato» sulla mappa (COLORI-RISERVA): nomi dello schema, non valori.
MISURE_SEGNO_SUPERATO = ("lato_px", "scarto_px", "tratto_px")
# Interruttori booleani controllati all'avvio (percorso puntato nel blocco presentazione): nomi dello schema, non valori.
INTERRUTTORI_PRESENTAZIONE = ("celebrazione.su_spicchio", "celebrazione.su_unita", "celebrazione.su_percorso",
                              "danno_salute.mostra_numero", "cornice.attiva", "ponte_esercizio.attivo",
                              "ponte_esercizio.rimando_guidato", "bibliografia.visibile")
# Unita' dove il ponte verso l'esercizio numerato compare solo sulle pillole bonus (PILOTA-CHIUSURA): percorso puntato.
CHIAVE_SOLO_APPROFONDIMENTI = ("ponte_esercizio", "unita_solo_approfondimenti")
FORMATO_COLORE = re.compile(r"#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})")  # formato ammesso dei colori: #rgb o #rrggbb


class _Stretto(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class TestoCornice(_Stretto):
    """Testo di cornice: IT ed EN obbligatori (la completezza la controlla verifica_testi, con il percorso)."""

    it: str
    en: str


class RegoleCornice(_Stretto):
    why: str = Field(alias="_why")
    parole_massime: dict[str, int]


class LivelloCornice(_Stretto):
    promessa: TestoCornice
    come_si_lavora: list[TestoCornice] = Field(min_length=1)


class PillolaCornice(_Stretto):
    id: str
    gancio: TestoCornice


class UnitaCornice(_Stretto):
    id: str
    promessa: TestoCornice
    gancio: TestoCornice
    consegna: Optional[TestoCornice]  # null solo per un'unita' senza esercizio (officina.esercizi_per_unita = null)
    pezzo_progetto: Optional[TestoCornice]
    pillole: list[PillolaCornice]


class FileCornice(_Stretto):
    why: str = Field(alias="_why")
    versione_schema: Literal[1]
    regole: RegoleCornice = Field(alias="_regole")
    livello: LivelloCornice
    unita: list[UnitaCornice]


class Personaggio(_Stretto):
    nome: str = Field(min_length=1)
    ruolo: RuoloCast
    descrizione: TestoCornice


class FileCast(_Stretto):
    why: str = Field(alias="_why")
    personaggi: list[Personaggio] = Field(min_length=1)
    nomi_vietati: list[str]


# ---------------------------------------------------------------- caricamento e validazione


def _valida(modello: type[BaseModel], dati: Any, origine: str) -> Any:
    try:
        return modello.model_validate(dati)
    except ValidationError as e:
        dettagli = "; ".join(f"{'.'.join(str(x) for x in err['loc'])}: {err['msg']}" for err in e.errors())
        raise ErroreConfigurazione(f"{origine}: struttura non valida ({dettagli})") from e


def _testi_vuoti(dato: Any, percorso: str) -> list[str]:
    """Percorsi dei testi {it, en} con una lingua vuota o fatta di soli spazi."""
    if isinstance(dato, TestoCornice):
        return [f"{percorso}.{lingua}" for lingua in ("it", "en") if not getattr(dato, lingua).strip()]
    if isinstance(dato, BaseModel):
        vuoti: list[str] = []
        for nome in type(dato).model_fields:
            vuoti += _testi_vuoti(getattr(dato, nome), f"{percorso}.{nome}")
        return vuoti
    if isinstance(dato, list):
        return [v for i, x in enumerate(dato) for v in _testi_vuoti(x, f"{percorso}[{_etichetta(x, i)}]")]
    return []


def _etichetta(x: Any, i: int) -> str:
    return getattr(x, "id", None) or getattr(x, "nome", None) or str(i)


def file_officina(cfg: Config, chiave: str) -> Any:
    return leggi_json(RADICE_PROGETTO / cfg.prendi("officina", chiave, tipo=str))


def unita_finale(cfg: Config, corso: Corso) -> str:
    finale = cfg.prendi("officina", "unita_progetto_finale", tipo=str)
    if finale not in {m.id for m in corso.moduli}:
        raise ErroreConfigurazione(
            f"officina.unita_progetto_finale '{finale}' non e' un'unita' del corso {[m.id for m in corso.moduli]}")
    return finale


def valida_cornice(cornice: FileCornice, corso: Corso, finale: str, origine: str) -> None:
    """Coerenza con il corso: stesse unita' e pillole, stesso ordine, testi pieni, pezzo nullo solo nell'unita' finale."""
    attese = [m.id for m in corso.moduli]
    trovate = [u.id for u in cornice.unita]
    senza_tappa = unita_senza_tappa(corso, finale)
    if trovate != attese:
        mancanti = [u for u in attese if u not in trovate]
        in_piu = [u for u in trovate if u not in attese]
        raise ErroreConfigurazione(
            f"{origine}: unita' diverse dal corso (mancanti {mancanti}, in piu' {in_piu}, ordine atteso {attese}, "
            f"trovato {trovate})")
    for u, m in zip(cornice.unita, corso.moduli):
        attese_p = [p.id for p in m.pillole]
        trovate_p = [p.id for p in u.pillole]
        if trovate_p != attese_p:
            mancanti = [p for p in attese_p if p not in trovate_p]
            in_piu = [p for p in trovate_p if p not in attese_p]
            raise ErroreConfigurazione(
                f"{origine}: unita' {u.id}, pillole diverse dal corso (mancanti {mancanti}, in piu' {in_piu}, "
                f"ordine atteso {attese_p}, trovato {trovate_p})")
        if u.pezzo_progetto is None and u.id != finale and u.id not in senza_tappa:
            raise ErroreConfigurazione(
                f"{origine}: unita' {u.id}, pezzo_progetto nullo ammesso solo per l'unita' del progetto finale {finale} "
                f"e per le unita' che non alimentano nessuna tappa {senza_tappa}")
    vuoti = _testi_vuoti(cornice, "$")
    if vuoti:
        raise ErroreConfigurazione(f"{origine}: testi vuoti {vuoti}")


def _cognome(nome: str) -> str | None:
    parti = nome.split()
    return parti[-1] if len(parti) > 1 else None


def valida_cast(cast: FileCast, origine: str) -> None:
    lead = [p.nome for p in cast.personaggi if p.ruolo == RUOLO_LEAD_ESEMPIO]
    if len(lead) != 1:
        raise ErroreConfigurazione(f"{origine}: serve esattamente un personaggio '{RUOLO_LEAD_ESEMPIO}', trovati {lead}")
    visti: set[str] = set()
    cognomi: dict[str, str] = {}
    for p in cast.personaggi:
        if p.nome in visti:
            raise ErroreConfigurazione(f"{origine}: nome '{p.nome}' ripetuto")
        visti.add(p.nome)
        cognome = _cognome(p.nome)
        if cognome is not None:
            if cognome in cognomi:
                raise ErroreConfigurazione(
                    f"{origine}: cognome '{cognome}' condiviso da '{cognomi[cognome]}' e '{p.nome}'")
            cognomi[cognome] = p.nome
    vuoti = _testi_vuoti(cast, "$")
    if vuoti:
        raise ErroreConfigurazione(f"{origine}: testi vuoti {vuoti}")


def carica_cast(cfg: Config) -> FileCast:
    origine = cfg.prendi("officina", "file_cast", tipo=str)
    cast = _valida(FileCast, file_officina(cfg, "file_cast"), origine)
    valida_cast(cast, origine)
    return cast


# ---------------------------------------------------------------- calcoli (funzioni pure)


def deriva_tappe(corso: Corso, finale: str) -> tuple[list[dict], dict[str, int | None]]:
    """Tappe del progetto finale e tappa a cui contribuisce ogni unita'.

    Tappe = pillole dell'unita' finale che hanno prerequisiti in ALTRE unita', nell'ordine del corso, numerate da 1
    (LOTTO 3, nucleo di O10: le schede di tappa PO10.N3-N6 dichiarano le unita' da cui vengono i loro pezzi; le schede
    di quadro, di prova e gli approfondimenti dipendono solo da schede di O10 e non sono tappe); unita_fonte di una
    tappa = unita' (diverse da quella finale) delle pillole nei suoi prerequisiti, nell'ordine del corso;
    tappa_progetto di un'unita' = numero della prima tappa che la elenca, None se nessuna (e per l'unita' finale).
    """
    modulo_di = {p.id: m.id for m in corso.moduli for p in m.pillole}
    ordine_unita = [m.id for m in corso.moduli]
    modulo_finale = next(m for m in corso.moduli if m.id == finale)
    tappe: list[dict] = []
    tappa_di: dict[str, int | None] = {u: None for u in ordine_unita}
    numero = 0
    for p in modulo_finale.pillole:
        fonti = {modulo_di[pre] for pre in p.prerequisiti if modulo_di[pre] != finale}
        if not fonti:
            continue
        numero += 1
        unita_fonte = [u for u in ordine_unita if u in fonti]
        tappe.append({"numero": numero, "pillola": p.id, "titolo": p.titolo.model_dump(), "unita_fonte": unita_fonte})
        for u in unita_fonte:
            if tappa_di[u] is None:
                tappa_di[u] = numero
    return tappe, tappa_di


def unita_senza_tappa(corso: Corso, finale: str) -> list[str]:
    _, tappa_di = deriva_tappe(corso, finale)
    return [u for u, t in tappa_di.items() if t is None and u != finale]


def concetti_unita(corso: Corso, kg: KnowledgeGraph, uid: str) -> list[dict]:
    """Concetti delle pillole dell'unita', senza ripetizioni, nell'ordine in cui compaiono; nomi dal grafo."""
    modulo = next(m for m in corso.moduli if m.id == uid)
    visti: list[str] = []
    for p in modulo.pillole:
        for c in p.concetti:
            if c not in visti:
                visti.append(c)
    return [{"id": c, "nome": kg.nodo(c).nome.model_dump()} for c in visti]


class Cornice:
    """Cornice validata all'avvio contro il catalogo dell'Officina; vista per lingua calcolata a ogni richiesta."""

    def __init__(self, cfg: Config, catalogo_l2):
        self.cfg = cfg
        self.cat = catalogo_l2
        origine = cfg.prendi("officina", "file_cornice", tipo=str)
        self.finale = unita_finale(cfg, catalogo_l2.corso)
        self.dati: FileCornice = _valida(FileCornice, file_officina(cfg, "file_cornice"), origine)
        valida_cornice(self.dati, catalogo_l2.corso, self.finale, origine)
        self.cast = carica_cast(cfg)
        self.esercizi = {k: v for k, v in cfg.prendi("officina", "esercizi_per_unita", tipo=dict).items()
                         if not k.startswith("_")}
        for m in catalogo_l2.corso.moduli:
            if m.id not in self.esercizi:
                raise ErroreConfigurazione(f"officina.esercizi_per_unita: manca l'unita' {m.id}")
            numero = self.esercizi[m.id]
            if numero is None:  # unita' senza esercizio numerato (PILOTA: O0 «Il banco di lavoro»)
                pass
            elif isinstance(numero, bool) or not isinstance(numero, int):
                raise ErroreConfigurazione(
                    f"officina.esercizi_per_unita.{m.id} deve essere un numero intero o null, trovato {numero!r}")
            consegna = next(u.consegna for u in self.dati.unita if u.id == m.id)
            if (numero is None) != (consegna is None):
                raise ErroreConfigurazione(
                    f"{origine}: unita' {m.id}, consegna {'nulla' if consegna is None else 'presente'} ma esercizio "
                    f"{numero!r}: la consegna e' null se e solo se l'unita' non ha un esercizio")
        # PILOTA-CHIUSURA: le unita' col ponte solo sugli approfondimenti devono esistere e avere un esercizio numerato
        chiave = "presentazione." + ".".join(CHIAVE_SOLO_APPROFONDIMENTI)
        for uid in cfg.prendi("presentazione", *CHIAVE_SOLO_APPROFONDIMENTI, tipo=list):
            if uid not in {m.id for m in catalogo_l2.corso.moduli}:
                raise ErroreConfigurazione(f"{chiave}: '{uid}' non e' un'unita' dell'Officina")
            if self.esercizi[uid] is None:
                raise ErroreConfigurazione(f"{chiave}: l'unita' '{uid}' non ha un esercizio numerato (non c'e' ponte da limitare)")
        # un'unita' senza esercizio numerato (esercizi_per_unita = null, PILOTA: O0) per scelta non porta pezzi al
        # progetto finale: non e' un'anomalia da segnalare (la config lo dichiara); le altre senza tappa si', con avviso
        self.avvisi = [u for u in unita_senza_tappa(catalogo_l2.corso, self.finale) if self.esercizi[u] is not None]
        for u in self.avvisi:
            log.warning("cornice dell'Officina: l'unita' %s non alimenta nessuna tappa del progetto finale %s "
                        "(tappa_progetto = null)", u, self.finale)

    def vista(self, lingua: str) -> dict:
        corso, kg = self.cat.corso, self.cat.kg
        tappe, tappa_di = deriva_tappe(corso, self.finale)
        unita = []
        for u, m in zip(self.dati.unita, corso.moduli):
            ganci = {p.id: p.gancio for p in u.pillole}
            unita.append({
                "id": m.id,
                "titolo": m.titolo.model_dump(),
                "promessa": u.promessa.model_dump(),
                "gancio": u.gancio.model_dump(),
                "consegna": u.consegna.model_dump() if u.consegna else None,
                "esercizio": self.esercizi[m.id],
                "pezzo_progetto": u.pezzo_progetto.model_dump() if u.pezzo_progetto else None,
                "tappa_progetto": tappa_di[m.id],
                "concetti": concetti_unita(corso, kg, m.id),
                "pillole": [{"id": p.id, "titolo": p.titolo.model_dump(), "gancio": ganci[p.id].model_dump()}
                            for p in m.pillole],
            })
        pillole = corso.pillole()
        dati = {
            "livello": {
                "titolo": corso.titolo.model_dump(),
                "promessa": self.dati.livello.promessa.model_dump(),
                "come_si_lavora": [v.model_dump() for v in self.dati.livello.come_si_lavora],
                "durata_lezioni_min": sum(p.durata_min for p in pillole),
                "numero_unita": len(corso.moduli),
                "numero_pillole": len(pillole),
            },
            "unita": unita,
            "progetto_finale": {"unita": self.finale, "tappe": tappe},
        }
        return risolvi(dati, lingua)


# ---------------------------------------------------------------- presentazione (GET /api/presentazione)


def senza_chiavi_interne(dato: Any) -> Any:
    """Copia senza le chiavi che iniziano per '_' (i _why), a ogni profondita'."""
    if isinstance(dato, dict):
        return {k: senza_chiavi_interne(v) for k, v in dato.items() if not k.startswith("_")}
    if isinstance(dato, list):
        return [senza_chiavi_interne(v) for v in dato]
    return dato


def _verifica_colori(valori: list, chiave: str) -> None:
    if not valori:
        raise ErroreConfigurazione(f"presentazione.{chiave}: serve almeno un colore")
    for v in valori:
        if not isinstance(v, str) or not FORMATO_COLORE.fullmatch(v):
            raise ErroreConfigurazione(f"presentazione.{chiave}: '{v}' non e' un colore #rgb o #rrggbb")


def carica_presentazione(cfg: Config) -> dict:
    """Blocco `presentazione` della config, controllato all'avvio: le chiavi minime del contratto devono esserci
    e i colori devono essere colori (#rgb o #rrggbb)."""
    blocco = cfg.prendi("presentazione", tipo=dict)
    for chiave in CHIAVI_PRESENTAZIONE:
        cfg.prendi("presentazione", chiave)
    _verifica_colori(cfg.prendi("presentazione", "colori_anelli", tipo=list), "colori_anelli")
    for chiave in ("colori_stati", "colori_in_preparazione"):
        _verifica_colori(list(senza_chiavi_interne(cfg.prendi("presentazione", chiave, tipo=dict)).values()), chiave)
    _verifica_colori(cfg.prendi("presentazione", "coriandoli", "colori", tipo=list), "coriandoli.colori")
    for misura in MISURE_SEGNO_SUPERATO:
        v = cfg.prendi("presentazione", "segno_superato", misura)
        if isinstance(v, bool) or not isinstance(v, (int, float)) or v <= 0:
            raise ErroreConfigurazione(f"presentazione.segno_superato.{misura}: '{v}' non e' un numero maggiore di zero")
    for interruttore in INTERRUTTORI_PRESENTAZIONE:
        cfg.prendi("presentazione", *interruttore.split("."), tipo=bool)
    for uid in cfg.prendi("presentazione", *CHIAVE_SOLO_APPROFONDIMENTI, tipo=list):
        if not isinstance(uid, str):
            raise ErroreConfigurazione(f"presentazione.{'.'.join(CHIAVE_SOLO_APPROFONDIMENTI)}: '{uid}' non e' un id d'unita'")
    return senza_chiavi_interne(blocco)
