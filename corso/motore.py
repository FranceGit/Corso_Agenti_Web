"""Motore dello studente: percorso, spicchi, quiz a due livelli, salute, ripasso, aiuti, record.

Tutte le azioni passano da qui; il server (app.py) traduce solo HTTP <-> chiamate.
Le risposte corrette NON escono mai prima che lo studente abbia risposto: il client vede le opzioni
solo per posizione (1..n) e l'ordine mescolato resta sul server.
"""
from __future__ import annotations

import math
import random
from datetime import datetime
from fractions import Fraction
from typing import Callable

from .catalogo import Catalogo
from .errori import ErroreConfigurazione, ErroreDati, ErroreFlusso
from .lingua import risolvi
from .modello import Domanda, Opzione
from .vocabolario import Vocabolario
from .percorsi import ORDINI_SPICCHI, Anello, Strisce, genera_anelli, genera_strisce, ordine_opzioni, seme_studente
from .salute import (
    applica_danno, danno, gradino_dopo_ripasso, recupera, salute_fine_convalescenza, scadenza,
)
from .stato import (
    ESITI_STRISCIA, Archivio, DaRivedere, Debriefing, DomandaInCorso, EsitoStriscia, Padronanza, Record, RispostaData,
    StatoSpicchio, StatoStudente,
)

REGOLE_RIEPILOGO_BETA = ("solo_superato", "sempre", "mai")
# Valori ammessi (schema, non valori di funzionamento: quelli stanno in config, motivati nei _why)
POLITICHE_DOMANDA_RIPASSO = ("stessa_domanda", "stesso_concetto_altra_domanda")
RISCONTRI_DOPO_ERRORE = ("opzione_e_perche", "solo_perche")
POLITICHE_SBLOCCO = ("libero", "sequenziale", "prerequisiti")
POLITICA_PREREQUISITI = "prerequisiti"
CRITERI_CONSIGLIATA = ("ordine_corso", "ordine_percorso")
SUPERAMENTI_MODULO = ("tutte", "solo_nucleo")
# chiavi di percorso.punti_striscia oltre ai cinque esiti (ESITI_STRISCIA)
CHIAVI_PUNTI_STRISCIA_EXTRA = ("esito_storico_sconosciuto", "decimali_percentuale")


def esito_striscia(l1_giusto: bool, l2_giusto: bool | None) -> str:
    """Esito di una striscia per i punti della scheda (ESITI_STRISCIA); l2_giusto None = livello 2 non posto."""
    if l2_giusto is None:
        return "l2_non_posto"
    return f"l1_{'giusto' if l1_giusto else 'errato'}_l2_{'giusto' if l2_giusto else 'errato'}"


class Motore:
    def __init__(self, catalogo: Catalogo, archivio: Archivio, orologio: Callable[[], datetime],
                 vocabolario: Vocabolario | None = None):
        self.cat = catalogo
        # vocabolario controllato (glossario nella lezione): solo l'Officina ne ha uno (officina.file_vocabolario);
        # None = livello 1, la pillola esce senza glossario (campo vuoto, dichiarato)
        self.vocabolario = vocabolario
        if vocabolario is not None:
            vocabolario.verifica_corso(catalogo.corso)
        self.cfg = catalogo.cfg
        self.archivio = archivio
        self.adesso = orologio
        # parametri anti-memorizzazione controllati alla costruzione (= all'avvio del server)
        self.politica_ripasso = self._ammesso(("ripasso", "politica_domanda"), POLITICHE_DOMANDA_RIPASSO)
        self.riscontro = self._ammesso(("domande", "riscontro_dopo_errore"), RISCONTRI_DOPO_ERRORE)
        self.preferisci_non_viste = self.cfg.prendi("percorso", "nuovo_tentativo_preferisce_non_viste", tipo=bool)
        # sblocco (percorso.politica_sblocco, moduli_aperti_dopo_tutti, deroga_alpha_sblocco): controllato all'avvio
        self.politica_sblocco = self._ammesso(("percorso", "politica_sblocco"), POLITICHE_SBLOCCO)
        self.ordine_spicchi = self._ammesso(("percorso", "ordine_spicchi"), ORDINI_SPICCHI)  # controllato all'avvio
        self.moduli_dopo_tutti = self._moduli_dopo_tutti()
        self.deroga_sblocco = self.cfg.prendi("percorso", "deroga_alpha_sblocco", tipo=bool)
        self.l2_dopo_l1_errata = self.cfg.prendi("domande", "l2_dopo_l1_errata", tipo=bool)
        # prossima unita' consigliata (percorso.consigliata.*): controllata all'avvio
        self.consigliata_attiva = self.cfg.prendi("percorso", "consigliata", "attiva", tipo=bool)
        self.consigliata_criterio = self._ammesso(("percorso", "consigliata", "criterio"), CRITERI_CONSIGLIATA)
        self.bonus_dopo_nucleo = self.cfg.prendi("percorso", "consigliata", "bonus_dopo_nucleo", tipo=bool)
        # nucleo e bonus (PILOTA): superamento del modulo, equivalenze con i progressi salvati, punti bonus
        self.superamento_modulo = self._ammesso(("percorso", "superamento", "modulo"), SUPERAMENTI_MODULO)
        self.equivalenze = self._equivalenze()
        self.bonus_attivo = self.cfg.prendi("punteggio", "bonus", "attivo", tipo=bool)
        self.punti_domanda_bonus = self._intero_non_negativo(("punteggio", "bonus", "punti_per_domanda_pulita"))
        self.punti_spicchio_bonus = self._intero_non_negativo(("punteggio", "bonus", "punti_per_spicchio_superato"))
        # punti della scheda (decisione di France del 24/11/2026): controllati all'avvio
        self.punti_striscia = self._punti_striscia()
        self.punti_massimi_striscia = max(self.punti_striscia.values())
        self.esito_storico = self._ammesso(("percorso", "punti_striscia", "esito_storico_sconosciuto"), ESITI_STRISCIA)
        self.decimali_percentuale = self._intero_non_negativo(("percorso", "punti_striscia", "decimali_percentuale"))
        self.soglia_superamento = self._soglia_superamento()
        # interruzione anticipata della scheda (regola di France del 25/11/2026): controllata all'avvio
        self.interruzione_attiva = self.cfg.prendi("percorso", "interruzione_anticipata", "attiva", tipo=bool)
        self.interruzione_voci_massime = self._intero_non_negativo(
            ("percorso", "interruzione_anticipata", "voci_ripasso_massime"))
        if self.interruzione_voci_massime < 1:
            raise ErroreConfigurazione("percorso.interruzione_anticipata.voci_ripasso_massime deve essere almeno 1, "
                                       f"trovato {self.interruzione_voci_massime}")

    def _punti_striscia(self) -> dict[str, int]:
        """percorso.punti_striscia: un intero >= 0 per ogni esito, almeno uno > 0, nessuna chiave sconosciuta."""
        voci = self.cfg.prendi("percorso", "punti_striscia", tipo=dict)
        ignote = [k for k in voci if not k.startswith("_") and k not in ESITI_STRISCIA + CHIAVI_PUNTI_STRISCIA_EXTRA]
        if ignote:
            raise ErroreConfigurazione(f"percorso.punti_striscia: chiavi sconosciute {ignote} "
                                       f"(ammesse {list(ESITI_STRISCIA + CHIAVI_PUNTI_STRISCIA_EXTRA)})")
        punti = {e: self._intero_non_negativo(("percorso", "punti_striscia", e)) for e in ESITI_STRISCIA}
        if max(punti.values()) == 0:
            raise ErroreConfigurazione("percorso.punti_striscia: almeno un esito deve valere piu' di 0 punti")
        return punti

    def _soglia_superamento(self) -> Fraction:
        """percorso.soglia_superamento_spicchio in (0, 1], come frazione esatta del valore scritto (0.7 = 7/10)."""
        valore = self.cfg.prendi("percorso", "soglia_superamento_spicchio", tipo=(int, float))
        if isinstance(valore, bool) or not 0 < valore <= 1:
            raise ErroreConfigurazione(
                f"percorso.soglia_superamento_spicchio deve essere maggiore di 0 e al massimo 1, trovato {valore!r}")
        return Fraction(repr(valore))

    def _intero_non_negativo(self, chiavi: tuple[str, ...]) -> int:
        valore = self.cfg.prendi(*chiavi, tipo=int)
        if isinstance(valore, bool) or valore < 0:
            raise ErroreConfigurazione(f"{'.'.join(chiavi)} deve essere un intero >= 0, trovato {valore!r}")
        return valore

    def _equivalenze(self) -> list[tuple[str, list[str]]]:
        """percorso.superamento.equivalenze_storico: voci {modulo, pillole} controllate all'avvio."""
        voci = self.cfg.prendi("percorso", "superamento", "equivalenze_storico", tipo=list)
        moduli = {m.id for m in self.cat.corso.moduli}
        pillole = {p.id for p in self.cat.corso.pillole()}
        esito = []
        for i, v in enumerate(voci):
            dove = f"percorso.superamento.equivalenze_storico[{i}]"
            if not isinstance(v, dict) or set(k for k in v if not k.startswith("_")) != {"modulo", "pillole"}:
                raise ErroreConfigurazione(f"{dove}: servono esattamente le chiavi 'modulo' e 'pillole'")
            if v["modulo"] not in moduli:
                raise ErroreConfigurazione(f"{dove}: modulo {v['modulo']!r} inesistente {sorted(moduli)}")
            if not isinstance(v["pillole"], list) or not v["pillole"]:
                raise ErroreConfigurazione(f"{dove}: 'pillole' deve essere una lista non vuota")
            ignote = [x for x in v["pillole"] if x not in pillole]
            if ignote:
                raise ErroreConfigurazione(f"{dove}: pillole inesistenti {ignote}")
            esito.append((v["modulo"], list(v["pillole"])))
        return esito

    def conta_per_superamento(self, pid: str) -> bool:
        """Una pillola conta per chiudere il modulo e il percorso? ('solo_nucleo': solo le pillole di nucleo)."""
        return self.superamento_modulo == "tutte" or self.cat.fascia(pid) == "nucleo"

    def _moduli_dopo_tutti(self) -> list[str]:
        moduli = self.cfg.prendi("percorso", "moduli_aperti_dopo_tutti", tipo=list)
        noti = [m.id for m in self.cat.corso.moduli]
        ignoti = [m for m in moduli if m not in noti]
        if ignoti:
            raise ErroreConfigurazione(
                f"percorso.moduli_aperti_dopo_tutti: {ignoti} non sono moduli del corso {noti}")
        if moduli and self.politica_sblocco != POLITICA_PREREQUISITI:
            raise ErroreConfigurazione(
                f"percorso.moduli_aperti_dopo_tutti {moduli} vale solo con politica_sblocco '{POLITICA_PREREQUISITI}' "
                f"(trovata '{self.politica_sblocco}')")
        if moduli and set(moduli) == set(noti):
            raise ErroreConfigurazione(
                "percorso.moduli_aperti_dopo_tutti: non possono esserci tutti i moduli (nessuno si aprirebbe mai)")
        return list(moduli)

    def _ammesso(self, chiavi: tuple[str, ...], ammessi: tuple[str, ...]) -> str:
        valore = self.cfg.prendi(*chiavi, tipo=str)
        if valore not in ammessi:
            raise ErroreConfigurazione(f"{'.'.join(chiavi)} '{valore}' non prevista: valori ammessi {list(ammessi)}")
        return valore

    # ------------------------------------------------------------ stato

    def stato(self, email: str) -> StatoStudente:
        if self.archivio.esiste(email):
            return self.archivio.carica(email)
        st = StatoStudente(
            email=email,
            seme=seme_studente(email, self.cfg),
            creato=self.adesso(),
            salute=self.cfg.prendi("salute", "iniziale", tipo=int),
        )
        self.archivio.salva(st)
        return st

    def _seme_giro(self, st: StatoStudente) -> str:
        return st.seme if st.giro == 1 else f"{st.seme}:giro{st.giro}"

    def anelli(self, st: StatoStudente) -> list[Anello]:
        return genera_anelli(self.cat, self._seme_giro(st))

    def _strisce(self, st: StatoStudente, pid: str, tentativo: int) -> Strisce:
        """Strisce del tentativo; con percorso.nuovo_tentativo_preferisce_non_viste le domande del tentativo
        precedente (lette prima che lo stato dello spicchio venga sovrascritto) vanno in coda al bacino."""
        return genera_strisce(self.cat, pid, self._seme_giro(st), tentativo, self._viste_precedenti(st, pid, tentativo))

    def _viste_precedenti(self, st: StatoStudente, pid: str, tentativo: int) -> list[str]:
        sp = st.spicchi.get(pid)
        if self.preferisci_non_viste and sp is not None and sp.tentativo == tentativo - 1:
            # anche dopo un tentativo interrotto (percorso.interruzione_anticipata) vanno in coda tutte le strisce estratte,
            # poste o no: misura del 25/11/2026, 50 semi, bot casuale 4,48% e bot memoria 57,70% (contando come viste
            # solo le strisce poste: 5,17% e 60,64%)
            return sp.strisce
        return []

    def _erogabili(self, st: StatoStudente) -> dict[str, Strisce]:
        """Per ogni pillola, le strisce del prossimo tentativo (dicono anche se lo spicchio e' erogabile)."""
        esito = {}
        for p in self.cat.corso.pillole():
            sp = st.spicchi.get(p.id)
            esito[p.id] = self._strisce(st, p.id, (sp.tentativo + 1) if sp else 1)
        return esito

    def _anelli_sbloccati(self, st: StatoStudente, anelli: list[Anello], erogabili: dict[str, Strisce]) -> dict[int, bool]:
        """Anelli aperti con le politiche 'libero' e 'sequenziale' (con 'prerequisiti' decide la singola pillola)."""
        if self.politica_sblocco == "libero":
            return {a.numero: True for a in anelli}
        if self.politica_sblocco == POLITICA_PREREQUISITI:
            chiusure = self._chiusure_prerequisiti(st, erogabili)
            return {a.numero: any(chiusure[pid] is None for pid in a.spicchi) for a in anelli}
        sbloccati: dict[int, bool] = {}
        precedenti_superati = True
        for a in anelli:
            sbloccati[a.numero] = precedenti_superati
            for pid in a.spicchi:
                if erogabili[pid].erogabile or pid in st.spicchi:
                    sp = st.spicchi.get(pid)
                    if sp is None or sp.stato != "superato":
                        precedenti_superati = False
        return sbloccati

    # ---------------------------------------------------------------- storico e sblocco per prerequisiti

    def superati_storico(self, st: StatoStudente) -> set[str]:
        """Pillole superate in QUALSIASI tentativo passato: quelle registrate nello storico (anche dei giri chiusi da
        «ricomincia»), quelle superate nel giro in corso e, se il percorso e' stato completato almeno una volta,
        tutte (per completarlo erano superate tutte le erogabili). Gli stati salvati prima dello storico restano
        leggibili: i campi nuovi hanno default vuoto e il resto si ricava da spicchi e percorsi_completati."""
        superati = self._superati_registrati(st)
        return superati | self.superati_per_equivalenza(st, superati)

    def _superati_registrati(self, st: StatoStudente) -> set[str]:
        superati = set(st.storico_superati)
        superati |= {pid for pid, sp in st.spicchi.items() if sp.stato == "superato"}
        if st.percorsi_completati >= 1:
            superati |= {p.id for p in self.cat.corso.pillole()}
        return superati

    def superati_per_equivalenza(self, st: StatoStudente, registrati: set[str] | None = None) -> set[str]:
        """Pillole di nucleo che contano come superate per percorso.superamento.equivalenze_storico (e che lo
        studente non ha superato davvero): i progressi salvati prima delle schede nuove restano validi."""
        registrati = registrati if registrati is not None else self._superati_registrati(st)
        esito: set[str] = set()
        for modulo, pillole in self.equivalenze:
            if all(x in registrati for x in pillole):
                esito |= {pid for pid in self.cat.nucleo(modulo) if pid not in registrati}
        return esito

    def aperti_storico(self, st: StatoStudente) -> set[str]:
        """Pillole gia' aperte (iniziate) in qualsiasi giro, o superate: non si richiudono mai."""
        return set(st.storico_aperti) | set(st.spicchi) | self.superati_storico(st)

    @staticmethod
    def _registra(lista: list[str], pid: str) -> None:
        if pid not in lista:
            lista.append(pid)
            lista.sort()

    def _chiusure_prerequisiti(self, st: StatoStudente, erogabili: dict[str, Strisce]) -> dict[str, dict | None]:
        """Politica 'prerequisiti': per ogni pillola None (aperta) o il motivo della chiusura.

        Aperta se gia' aperta o superata nello storico, oppure se: (1) ogni prerequisito dichiarato risulta superato
        nello storico e (2) per i moduli di percorso.moduli_aperti_dopo_tutti, ogni pillola degli altri moduli
        risulta superata. Una pillola in preparazione (non erogabile e mai aperta) non si puo' superare: non blocca
        nessuno (niente vicoli ciechi)."""
        superati = self.superati_storico(st)
        aperti = self.aperti_storico(st)
        richiesta = {pid for pid, s in erogabili.items() if s.erogabile or pid in aperti}
        incompleti = [m.id for m in self.cat.corso.moduli if m.id not in self.moduli_dopo_tutti
                      and any(p.id in richiesta and p.id not in superati and self.conta_per_superamento(p.id)
                              for p in m.pillole)]
        esito: dict[str, dict | None] = {}
        for m in self.cat.corso.moduli:
            for p in m.pillole:
                if p.id in aperti:
                    esito[p.id] = None
                    continue
                pillole = [pre for pre in p.prerequisiti if pre in richiesta and pre not in superati]
                moduli = incompleti if m.id in self.moduli_dopo_tutti else []
                esito[p.id] = {"tipo": POLITICA_PREREQUISITI, "pillole": pillole, "moduli": moduli} if pillole or moduli else None
        return esito

    def _chiusure(self, st: StatoStudente, anelli: list[Anello] | None = None,
                  erogabili: dict[str, Strisce] | None = None) -> dict[str, dict | None]:
        """Per ogni pillola: None se aperta allo studente, altrimenti il motivo (anello chiuso o prerequisiti)."""
        anelli = anelli if anelli is not None else self.anelli(st)
        erogabili = erogabili if erogabili is not None else self._erogabili(st)
        if self.politica_sblocco == POLITICA_PREREQUISITI:
            return self._chiusure_prerequisiti(st, erogabili)
        sblocco = self._anelli_sbloccati(st, anelli, erogabili)
        return {pid: None if sblocco[a.numero] else {"tipo": "anello", "anello": a.numero, "pillole": [], "moduli": []}
                for a in anelli for pid in a.spicchi}

    def deroga_sblocco_attiva(self) -> bool:
        """percorso.deroga_alpha_sblocco con alpha.modalita_alpha: le pillole chiuse si aprono comunque per il
        collaudo (la vista lo dichiara: sbloccato false, apribile true)."""
        return self.deroga_sblocco and self.modalita_alpha()

    def _verifica_sbloccato(self, st: StatoStudente, pid: str) -> None:
        self.cat.pillola(pid)
        chiusura = self._chiusure(st)[pid]
        if chiusura is None or self.deroga_sblocco_attiva():
            return
        if chiusura["tipo"] == "anello":
            raise ErroreFlusso("anello_bloccato",
                               f"l'anello {chiusura['anello']} si apre dopo aver superato gli anelli precedenti")
        raise ErroreFlusso("pillola_bloccata",
                           f"la pillola {pid} si apre dopo: pillole {chiusura['pillole']}, moduli completi {chiusura['moduli']}")

    def _motivo_vista(self, chiusura: dict | None, lingua: str) -> dict | None:
        if chiusura is None:
            return None
        titolo_modulo = {m.id: m.titolo for m in self.cat.corso.moduli}
        return {
            "tipo": chiusura["tipo"],
            "anello": chiusura.get("anello"),
            "pillole": [{"id": p, "codice": self.cat.codice(p, lingua), "titolo": risolvi(self.cat.pillola(p).titolo, lingua)}
                        for p in chiusura["pillole"]],
            "moduli": [{"id": m, "titolo": risolvi(titolo_modulo[m], lingua)} for m in chiusura["moduli"]],
        }

    def _moduli_superati(self, st: StatoStudente, erogabili: dict[str, Strisce]) -> dict[str, bool]:
        """Modulo superato = tutte le sue pillole che contano (percorso.superamento.modulo), erogabili o iniziate,
        risultano superate nel giro in corso o per equivalenza; un modulo senza pillole da fare non e' superato."""
        equivalenti = self.superati_per_equivalenza(st)
        esito = {}
        for m in self.cat.corso.moduli:
            contano = [p.id for p in m.pillole if self.conta_per_superamento(p.id)
                       and (erogabili[p.id].erogabile or p.id in st.spicchi or p.id in equivalenti)]
            esito[m.id] = bool(contano) and all(
                pid in equivalenti or (st.spicchi.get(pid) is not None and st.spicchi[pid].stato == "superato")
                for pid in contano)
        return esito

    def moduli_superati(self, email: str) -> dict[str, bool]:
        """Per ogni modulo, se e' superato (stessa regola di _moduli_superati): serve ai finali dell'Officina."""
        st = self.stato(email)
        return self._moduli_superati(st, self._erogabili(st))

    def _vista_moduli(self, chiusure: dict[str, dict | None], apribile: bool, lingua: str,
                      superati: dict[str, bool]) -> list[dict]:
        """Stato di ogni modulo (unita'): aperto se almeno una sua pillola e' aperta; se chiuso, il motivo e' quello
        della pillola d'ingresso (senza prerequisiti nel modulo) a cui manca meno, cosi' «si apre dopo …» dice
        davvero che cosa la apre."""
        vista = []
        for m in self.cat.corso.moduli:
            ids = [p.id for p in m.pillole]
            sbloccato = any(chiusure[pid] is None for pid in ids)
            motivo = None
            if not sbloccato:
                ingressi = [p for p in m.pillole if not any(pre in ids for pre in p.prerequisiti)] or list(m.pillole)
                scelta = min(ingressi, key=lambda p: len(chiusure[p.id]["pillole"]) + len(chiusure[p.id]["moduli"]))
                motivo = self._motivo_vista(chiusure[scelta.id], lingua)
            vista.append({"id": m.id, "titolo": risolvi(m.titolo, lingua), "sbloccato": sbloccato,
                          "apribile": sbloccato or apribile, "si_apre_dopo": motivo,
                          "superato": superati[m.id],
                          "pillole_nucleo": len(self.cat.nucleo(m.id)),
                          "pillole_bonus": sum(1 for p in m.pillole if self.cat.fascia(p.id) == "bonus")})
        return vista

    # ------------------------------------------------------------ viste

    def riepilogo(self, email: str, lingua: str) -> dict:
        st = self.stato(email)
        adesso = self.adesso()
        return {
            "email": st.email,
            "giro": st.giro,
            "salute": st.salute,
            "salute_massima": self.cfg.prendi("salute", "massima", tipo=int),
            "convalescenza": st.convalescenza,
            "record": st.record.model_dump(mode="json") if st.record else None,
            "percorsi_completati": st.percorsi_completati,
            "da_rivedere": {
                "totale": len(st.da_rivedere),
                "scaduti": sum(1 for x in st.da_rivedere if x.scadenza <= adesso),
            },
            "padronanza": [
                {"concetto": c, "nome": risolvi(self.cat.kg.nodo(c).nome, lingua), **p.model_dump()}
                for c, p in sorted(st.padronanza.items())
            ],
            "in_corso": {"contesto": st.in_corso.contesto, "pillola": st.in_corso.pillola} if st.in_corso else None,
            "debriefing": self._info_debriefing(st),
            "alpha": {
                "modalita_alpha": self.modalita_alpha(),
                "riepilogo_in_beta": self._regola_riepilogo_beta(),
            },
        }

    def vista_percorso(self, email: str, lingua: str) -> dict:
        st = self.stato(email)
        anelli = self.anelli(st)
        erogabili = self._erogabili(st)
        sblocco = self._anelli_sbloccati(st, anelli, erogabili)
        chiusure = self._chiusure(st, anelli, erogabili)
        deroga = self.deroga_sblocco_attiva()
        modulo_di = {p.id: m for m in self.cat.corso.moduli for p in m.pillole}
        equivalenti = self.superati_per_equivalenza(st)
        vista = []
        for a in anelli:
            spicchi = []
            for ordine, pid in enumerate(a.spicchi):
                p = self.cat.pillola(pid)
                sp = st.spicchi.get(pid)
                strisce = erogabili[pid]
                if sp is not None:
                    stato = sp.stato
                elif pid in equivalenti:
                    stato = "superato"
                elif strisce.erogabile:
                    stato = "da_iniziare"
                else:
                    stato = "in_preparazione"
                spicchi.append({
                    "pillola": pid,
                    "codice": self.cat.codice(pid, lingua),  # codice visibile (percorso.codice_visibile); l'id resta interno
                    "ordine": ordine,
                    "titolo": risolvi(p.titolo, lingua),
                    "modulo": modulo_di[pid].id,
                    "titolo_modulo": risolvi(modulo_di[pid].titolo, lingua),
                    "concetti": [{"id": c, "nome": risolvi(self.cat.kg.nodo(c).nome, lingua)} for c in p.concetti],
                    "erogabile": strisce.erogabile,
                    "carenze": [c.__dict__ for c in strisce.carenze],
                    "stato": stato,
                    "ha_lezione": pid in self.cat.lezioni,
                    "fascia": self.cat.fascia(pid),
                    "per_equivalenza": sp is None and pid in equivalenti,
                    "puliti": sum(1 for e in sp.esiti if e.pulito) if sp else 0,
                    "risposte": len(sp.esiti) if sp else 0,
                    "strisce": len(sp.strisce) if sp else 0,
                    "interrotto": bool(sp and sp.interrotto),  # ultimo tentativo fermato (percorso.interruzione_anticipata)
                    # sblocco della singola pillola: aperta allo studente, apribile (anche per la deroga del collaudo
                    # alpha) e, se chiusa, il motivo in chiaro («si apre dopo …»)
                    "sbloccato": chiusure[pid] is None,
                    "apribile": chiusure[pid] is None or deroga,
                    "si_apre_dopo": self._motivo_vista(chiusure[pid], lingua),
                })
            vista.append({"numero": a.numero, "sbloccato": sblocco[a.numero],
                          "apribile": sblocco[a.numero] or deroga, "spicchi": spicchi})
        return {
            "corso": risolvi(self.cat.corso.titolo, lingua),
            "giro": st.giro,
            "soglia_superamento": self.cfg.prendi("percorso", "soglia_superamento_spicchio", tipo=(int, float)),
            "sblocco": {"politica": self.politica_sblocco, "deroga_alpha": deroga},
            "moduli": self._vista_moduli(chiusure, deroga, lingua, self._moduli_superati(st, erogabili)),
            "consigliata": self._consigliata(st, anelli, erogabili, chiusure, lingua),
            "superamento_modulo": self.superamento_modulo,
            "punti_bonus": self.punti_bonus(st),
            "anelli": vista,
        }

    def punti_bonus(self, st: StatoStudente) -> dict:
        """Contatore separato dei punti bonus (punteggio.bonus.*): mai sottratti, mai legati all'apertura di nulla."""
        bonus = [p.id for p in self.cat.corso.pillole() if self.cat.fascia(p.id) == "bonus"]
        superate = [pid for pid in bonus if pid in self._superati_registrati(st)]
        punti = len(st.bonus_domande_pulite) * self.punti_domanda_bonus + len(superate) * self.punti_spicchio_bonus
        return {"attivo": self.bonus_attivo, "punti": punti if self.bonus_attivo else 0,
                "pillole_bonus": len(bonus), "pillole_bonus_superate": len(superate)}

    def _consigliata(self, st: StatoStudente, anelli: list[Anello], erogabili: dict[str, Strisce],
                     chiusure: dict[str, dict | None], lingua: str) -> dict:
        """Prossima pillola (e unita') consigliata, una sola (percorso.consigliata.*): la prima, secondo il criterio,
        fra le pillole aperte allo studente (sblocco vero: la deroga alpha non conta), erogabili o gia' iniziate e non
        superate nel giro in corso. pillola None se non ce n'e' (tutto superato) o se la funzione e' spenta."""
        vista = {"attiva": self.consigliata_attiva, "criterio": self.consigliata_criterio,
                 "pillola": None, "codice": None, "titolo": None, "modulo": None, "titolo_modulo": None}
        if not self.consigliata_attiva:
            return vista
        if self.consigliata_criterio == "ordine_corso":
            ordine = [p.id for m in self.cat.corso.moduli for p in m.pillole]
        else:  # ordine_percorso (valori controllati all'avvio)
            ordine = [pid for a in anelli for pid in a.spicchi]
        modulo_di = {p.id: m for m in self.cat.corso.moduli for p in m.pillole}
        equivalenti = self.superati_per_equivalenza(st)
        # prima il nucleo; le bonus solo quando non resta nucleo da fare (percorso.consigliata.bonus_dopo_nucleo)
        fasce = ("nucleo", "bonus") if self.bonus_dopo_nucleo else ("nucleo",)
        for fascia in fasce:
            for pid in ordine:
                if self.cat.fascia(pid) != fascia:
                    continue
                sp = st.spicchi.get(pid)
                if chiusure[pid] is not None or (sp is not None and sp.stato == "superato"):
                    continue
                if sp is None and (pid in equivalenti or not erogabili[pid].erogabile):
                    continue  # in preparazione (non si puo' fare) o gia' coperta dai progressi salvati
                m = modulo_di[pid]
                vista.update({"pillola": pid, "codice": self.cat.codice(pid, lingua), "titolo": risolvi(self.cat.pillola(pid).titolo, lingua),
                              "modulo": m.id, "titolo_modulo": risolvi(m.titolo, lingua), "fascia": fascia})
                return vista
        return vista

    def contenuto_pillola(self, email: str, pid: str, lingua: str) -> dict:
        st = self.stato(email)
        self._verifica_sbloccato(st, pid)
        p = self.cat.pillola(pid)
        # le fonti (sigle della pillola, tracciatura interna delle lezioni) non arrivano mai al browser (PILOTA, regola 7)
        dati = p.model_dump(exclude={"domande", "fonti", "codice_visibile"})
        dati["codice"] = self.cat.codice(pid, lingua)  # codice visibile (percorso.codice_visibile)
        dati["concetti"] = [{"id": c, "nome": self.cat.kg.nodo(c).nome.model_dump()} for c in p.concetti]
        dati["fascia"] = self.cat.fascia(pid)
        lez = self.cat.lezioni.get(pid)
        dati["lezione"] = lez.model_dump(exclude={"domande", "fonti"}) if lez else None
        lab = self.cat.laboratori.get(pid)
        dati["laboratorio"] = lab.model_dump(exclude={"domande", "fonti"}) if lab else None
        vista = risolvi(dati, lingua)
        vista["glossario"] = self.vocabolario.glossario(self.cat, pid, lingua) if self.vocabolario else []
        return vista

    # ------------------------------------------------------------ spicchi

    def inizia_spicchio(self, email: str, pid: str) -> dict:
        st = self.stato(email)
        self._no_convalescenza(st)
        self._verifica_sbloccato(st, pid)
        sp = st.spicchi.get(pid)
        if sp is not None and sp.stato == "in_corso":
            return self._vista_spicchio(sp)
        if sp is not None and sp.stato == "superato":
            raise ErroreFlusso("gia_superato", f"lo spicchio {pid} e' gia' superato")
        tentativo = (sp.tentativo + 1) if sp else 1
        strisce = self._strisce(st, pid, tentativo)
        if not strisce.erogabile:
            raise ErroreFlusso(
                "spicchio_non_erogabile",
                f"lo spicchio {pid} e' in preparazione: concetti senza abbastanza domande erogabili "
                f"{[c.__dict__ for c in strisce.carenze]}",
            )
        st.spicchi[pid] = StatoSpicchio(pillola=pid, tentativo=tentativo, strisce=strisce.domande)
        self.archivio.salva(st)
        return self._vista_spicchio(st.spicchi[pid])

    def domanda_spicchio(self, email: str, pid: str, lingua: str) -> dict:
        st = self.stato(email)
        self._no_convalescenza(st)
        sp = st.spicchi.get(pid)
        if sp is None or sp.stato != "in_corso":
            raise ErroreFlusso("spicchio_non_iniziato", f"lo spicchio {pid} non e' in corso: va iniziato")
        ic = st.in_corso
        if ic is not None and ic.contesto == "spicchio" and ic.pillola == pid:
            vista = self._vista_domanda(self.cat.domanda(ic.domanda), ic.livello, ic.ordine, lingua)
        else:
            vista = self._presenta(st, "spicchio", self.cat.domanda(sp.strisce[sp.indice]), 1, lingua)
            self.archivio.salva(st)
        vista["progresso"] = {"striscia": sp.indice + 1, "totale": len(sp.strisce), "risposte_date": len(sp.risposte)}
        return vista

    def _vista_spicchio(self, sp: StatoSpicchio) -> dict:
        puliti = sum(1 for e in sp.esiti if e.pulito)
        return {
            "pillola": sp.pillola,
            "tentativo": sp.tentativo,
            "stato": sp.stato,
            "strisce": len(sp.strisce),
            "risposte": len(sp.esiti),
            "puliti": puliti,
            "soglia": self.cfg.prendi("percorso", "soglia_superamento_spicchio", tipo=(int, float)),
            "interrotto": sp.interrotto,
            **self.punteggio_spicchio(sp),
        }

    # ------------------------------------------------------------ punti della scheda (percorso.punti_striscia)

    def esito_registrato(self, sp: StatoSpicchio, e: EsitoStriscia) -> str:
        """Esito di una striscia salvata; per gli stati di prima del 24/11/2026 (esito None) si ricostruisce:
        pulita = livello 1 e 2 giusti, altrimenti dalle risposte salvate, altrimenti esito_storico_sconosciuto."""
        if e.esito is not None:
            return e.esito
        if e.pulito:
            return esito_striscia(True, True)
        l1 = next((r for r in sp.risposte if r.domanda == e.domanda and r.livello == 1), None)
        if l1 is None:
            return self.esito_storico
        l2 = next((r for r in sp.risposte if r.domanda == e.domanda and r.livello == 2), None)
        return esito_striscia(l1.corretta, None if l2 is None else l2.corretta)

    def _percentuale(self, punti: int, possibili: int) -> int | float:
        """Percentuale mostrata, arrotondata PER DIFETTO a percorso.punti_striscia.decimali_percentuale cifre."""
        scala = 10 ** self.decimali_percentuale
        tronca = math.floor(Fraction(punti * 100 * scala, possibili))
        return tronca if self.decimali_percentuale == 0 else tronca / scala

    def punteggio_spicchio(self, sp: StatoSpicchio) -> dict:
        """Punti della scheda: finora (strisce risposte) e massimi (tutte le strisce); percentuale sulle risposte."""
        punti = sum(self.punti_striscia[self.esito_registrato(sp, e)] for e in sp.esiti)
        possibili = len(sp.esiti) * self.punti_massimi_striscia
        return {
            "punti": punti,
            "punti_possibili_finora": possibili,
            "punti_massimi": len(sp.strisce) * self.punti_massimi_striscia,
            "percentuale": self._percentuale(punti, possibili) if possibili else None,
        }

    def supera_soglia(self, punti: int, massimi: int) -> bool:
        """Confronto esatto (frazioni): 70 punti su 100 con soglia 0.7 superano, 69,99 no."""
        return Fraction(punti, massimi) >= self.soglia_superamento

    def soglia_irraggiungibile(self, sp: StatoSpicchio) -> bool:
        """Vero se, con strisce ancora da porre, nemmeno il punteggio massimo su tutte basterebbe a superare la soglia:
        punti attuali + punti massimi di una striscia x strisce rimaste < soglia x punti massimi della scheda."""
        rimaste = len(sp.strisce) - sp.indice
        if rimaste <= 0:
            return False
        p = self.punteggio_spicchio(sp)
        return not self.supera_soglia(p["punti"] + rimaste * self.punti_massimi_striscia, p["punti_massimi"])

    def ripasso_interruzione(self, sp: StatoSpicchio, lingua: str) -> dict:
        """Che cosa ripassare dopo una scheda interrotta: le domande non pulite del tentativo (al massimo
        percorso.interruzione_anticipata.voci_ripasso_massime), ognuna col rimando alla lezione e il perche' dei livelli
        posti. La risposta giusta segue domande.riscontro_dopo_errore: con 'solo_perche' non compare mai."""
        sbagliate = [e for e in sp.esiti if not e.pulito]
        voci = []
        for e in sbagliate[:self.interruzione_voci_massime]:
            d = self.cat.domanda(e.domanda)
            livelli = []
            for livello in (1, 2):
                data = next((r for r in reversed(sp.risposte) if r.domanda == d.id and r.livello == livello), None)
                if data is None:
                    continue  # livello mai posto: il suo perche' spiegherebbe una risposta che puo' ancora tornare
                liv = self._livello(d, livello)
                voce_livello = {"livello": livello, "corretta": data.corretta, "perche": risolvi(liv.perche, lingua)}
                if not data.corretta and self.riscontro == "opzione_e_perche":
                    voce_livello["risposta_giusta"] = risolvi(liv.corretta().testo, lingua)
                livelli.append(voce_livello)
            if d.segmento_aiuto is not None:
                rimando = {"tipo": "segmento", "pillola": d.pillola, "segmento": d.segmento_aiuto,
                           **self.cat.riferimento_aiuto(d)}
            else:  # dichiarato nel dato: la domanda non ha un segmento d'aiuto, si rimanda alla lezione intera
                rimando = {"tipo": "pillola_intera", "pillola": d.pillola}
            voci.append({"domanda": d.id, "testo": risolvi(d.livello1.domanda, lingua), "livelli": livelli,
                         "rimando": rimando})
        return {"pillola": sp.pillola, "voci": voci, "altre": len(sbagliate) - len(voci),
                "riscontro_dopo_errore": self.riscontro}

    def _no_convalescenza(self, st: StatoStudente) -> None:
        if st.convalescenza:
            raise ErroreFlusso("convalescenza", "riserva a zero: prima il debriefing di convalescenza, poi si riprende")

    # ------------------------------------------------------------ strumenti del collaudo alpha (config alpha.*)

    def modalita_alpha(self) -> bool:
        return self.cfg.prendi("alpha", "modalita_alpha", tipo=bool)

    def _regola_riepilogo_beta(self) -> str:
        regola = self.cfg.prendi("alpha", "riepilogo_in_beta", tipo=str)
        if regola not in REGOLE_RIEPILOGO_BETA:
            raise ErroreConfigurazione(f"alpha.riepilogo_in_beta '{regola}' non prevista {REGOLE_RIEPILOGO_BETA}")
        return regola

    def _solo_alpha(self, cosa: str) -> None:
        if not self.modalita_alpha():
            raise ErroreFlusso("solo_alpha", f"{cosa}: disponibile solo con alpha.modalita_alpha = true")

    def rivedi_risposta(self, email: str, pid: str, indice: int, lingua: str) -> dict:
        """Una risposta gia' data nel tentativo corrente (o nell'ultimo) dello spicchio, con la scelta evidenziata.

        Sola lettura: non tocca salute, esiti, padronanza ne' la domanda in corso.
        """
        self._solo_alpha("rivedere una domanda gia' risposta")
        st = self.stato(email)
        sp = st.spicchi.get(pid)
        if sp is None or not sp.risposte:
            raise ErroreFlusso("niente_da_rivedere", f"nello spicchio {pid} non ci sono ancora risposte da rivedere")
        if not 0 <= indice < len(sp.risposte):
            raise ErroreFlusso("indice_non_valido", f"indice {indice} fuori da 0..{len(sp.risposte) - 1}")
        r = sp.risposte[indice]
        d = self.cat.domanda(r.domanda)
        liv = self._livello(d, r.livello)
        vista = self._vista_domanda(d, r.livello, r.ordine, lingua)
        scelta = next(o for o in liv.opzioni if o.id == r.scelta)
        giusta = liv.corretta()
        vista.update({
            "indice": indice,
            "totale": len(sp.risposte),
            "striscia": sp.strisce.index(d.id) + 1 if d.id in sp.strisce else None,
            "strisce": len(sp.strisce),
            "posizione_scelta": r.ordine.index(r.scelta) + 1,
            "posizione_corretta": r.ordine.index(giusta.id) + 1,
            "corretta": r.corretta,
            "scelta": self._vista_opzione(scelta, lingua),
            "perche": risolvi(liv.perche, lingua),
        })
        if not r.corretta and self.riscontro == "solo_perche":
            del vista["posizione_corretta"]  # come nell'esito: dopo un errore l'opzione giusta non si rivela
        return vista

    def _riepilogo_disponibile(self, sp: StatoSpicchio | None) -> bool:
        if self.modalita_alpha():
            return True
        regola = self._regola_riepilogo_beta()
        if regola == "sempre":
            return sp is not None
        if regola == "solo_superato":
            return sp is not None and sp.stato == "superato"
        return False

    def riepilogo_spicchio(self, email: str, pid: str, lingua: str) -> dict:
        """Tutte le domande dello spicchio con risposta data, risposta giusta e spiegazione (livello 1 e 2)."""
        st = self.stato(email)
        self.cat.pillola(pid)
        sp = st.spicchi.get(pid)
        if not self._riepilogo_disponibile(sp):
            raise ErroreFlusso("riepilogo_non_disponibile",
                               f"riepilogo dello spicchio {pid}: in beta si apre secondo alpha.riepilogo_in_beta "
                               f"('{self._regola_riepilogo_beta()}')")
        if sp is not None:
            domande, stato = sp.strisce, sp.stato
        else:  # solo in alpha: le domande che il prossimo tentativo porrebbe
            strisce = self._strisce(st, pid, 1)
            if not strisce.erogabile:
                raise ErroreFlusso("spicchio_non_erogabile", f"lo spicchio {pid} e' in preparazione")
            domande, stato = strisce.domande, "da_iniziare"
        risposte = sp.risposte if sp else []
        voci = []
        for n, did in enumerate(domande, start=1):
            d = self.cat.domanda(did)
            livelli = []
            for livello in (1, 2):
                liv = self._livello(d, livello)
                data = next((r for r in reversed(risposte) if r.domanda == did and r.livello == livello), None)
                scelta = next(o for o in liv.opzioni if o.id == data.scelta) if data else None
                voce_livello = {
                    "livello": livello,
                    "testo": risolvi(liv.domanda, lingua),
                    "risposta_data": self._vista_opzione(scelta, lingua) if scelta else None,
                    "corretta": data.corretta if data else None,
                    "risposta_giusta": risolvi(liv.corretta().testo, lingua),
                    "perche": risolvi(liv.perche, lingua),
                }
                if self.riscontro == "solo_perche" and not (data and data.corretta):
                    del voce_livello["risposta_giusta"]  # sbagliata o non risposta: la domanda puo' tornare
                    if data is None:
                        # livello mai posto (o domanda non ancora affrontata): il suo perche' spiegherebbe la risposta
                        # giusta di una domanda che puo' ancora tornare (il livello 2 ripete il contenuto del livello 1)
                        del voce_livello["perche"]
                livelli.append(voce_livello)
            voci.append({"numero": n, "domanda": did, "livelli": livelli, "glossario": self._glossario(d, lingua)})
        return {
            "pillola": pid,
            "stato": stato,
            "assunto": bool(sp and sp.assunto),
            "modalita_alpha": self.modalita_alpha(),
            "riscontro_dopo_errore": self.riscontro,  # la shell sceglie il testo d'introduzione giusto
            "voci": voci,
        }

    def interruzione_spicchio(self, email: str, pid: str, lingua: str) -> dict:
        """Il ripasso dell'ultimo tentativo interrotto dello spicchio (anche dopo un cambio di lingua o il debriefing di
        convalescenza); sparisce quando parte un nuovo tentativo."""
        st = self.stato(email)
        self.cat.pillola(pid)
        sp = st.spicchi.get(pid)
        if sp is None or not sp.interrotto:
            raise ErroreFlusso("nessuna_interruzione", f"l'ultimo tentativo dello spicchio {pid} non e' stato interrotto")
        return {"spicchio": self._vista_spicchio(sp), **self.ripasso_interruzione(sp, lingua)}

    def _ordine_percorso(self, st: StatoStudente) -> list[str]:
        return [pid for a in self.anelli(st) for pid in a.spicchi]

    def prossimo_spicchio(self, st: StatoStudente, pid: str) -> str | None:
        """Il primo spicchio dopo `pid` (in ordine di percorso, poi da capo) erogabile, sbloccato e non superato."""
        ordine = self._ordine_percorso(st)
        anelli = self.anelli(st)
        erogabili = self._erogabili(st)
        chiusure = self._chiusure(st, anelli, erogabili)  # sempre lo sblocco dello studente, anche con la deroga alpha
        i = ordine.index(pid) if pid in ordine else -1
        for cand in ordine[i + 1:] + ordine[:i + 1]:
            if cand == pid:
                continue
            sp = st.spicchi.get(cand)
            if sp is not None and sp.stato == "superato":
                continue
            if chiusure[cand] is not None:
                continue
            if sp is not None or erogabili[cand].erogabile:
                return cand
        return None

    def assumi_superato(self, email: str, pid: str) -> dict:
        """Strumento di collaudo: lo spicchio risulta superato con 0 errori (nessun danno, nessuna risposta inventata)."""
        self._solo_alpha("assumere superato uno spicchio")
        st = self.stato(email)
        self._verifica_sbloccato(st, pid)
        sp = st.spicchi.get(pid)
        if sp is None or sp.stato != "in_corso":
            tentativo = (sp.tentativo + 1) if sp else 1
            strisce = self._strisce(st, pid, tentativo)
            if not strisce.erogabile:
                raise ErroreFlusso("spicchio_non_erogabile", f"lo spicchio {pid} e' in preparazione")
            sp = StatoSpicchio(pillola=pid, tentativo=tentativo, strisce=strisce.domande)
            st.spicchi[pid] = sp
        sp.esiti = [EsitoStriscia(domanda=did, concetto=self.cat.domanda(did).concetto_principale, pulito=True, danno=0,
                                  esito=esito_striscia(True, True)) for did in sp.strisce]
        sp.indice = len(sp.strisce)
        sp.stato = "superato"
        sp.assunto = True
        self._registra(st.storico_superati, pid)
        if st.in_corso is not None and st.in_corso.contesto == "spicchio" and st.in_corso.pillola == pid:
            st.in_corso = None
        risultato_percorso = self._forse_record(st)
        self.archivio.salva(st)
        return {
            "spicchio": self._vista_spicchio(sp),
            "assunto": True,
            "prossimo_spicchio": self.prossimo_spicchio(st, pid),
            "risultato_percorso": risultato_percorso,
        }

    # ------------------------------------------------------------ domande

    def _livello(self, d: Domanda, livello: int):
        return d.livello1 if livello == 1 else d.livello2

    def _presenta(self, st: StatoStudente, contesto: str, d: Domanda, livello: int, lingua: str,
                  errore_precedente: bool = False, danno_accumulato: int = 0) -> dict:
        st.contatore_presentazioni += 1
        liv = self._livello(d, livello)
        ordine = ordine_opzioni([o.id for o in liv.opzioni], self._seme_giro(st), d.id, livello, st.contatore_presentazioni)
        st.in_corso = DomandaInCorso(
            contesto=contesto, pillola=d.pillola, domanda=d.id, livello=livello, ordine=ordine,
            errore_precedente=errore_precedente, danno=danno_accumulato,
        )
        return self._vista_domanda(d, livello, ordine, lingua)

    def _vista_domanda(self, d: Domanda, livello: int, ordine: list[str], lingua: str) -> dict:
        liv = self._livello(d, livello)
        per_id = {o.id: o for o in liv.opzioni}
        return {
            "pillola": d.pillola,
            "livello": livello,
            "tipo_livello2": d.livello2.tipo if livello == 2 else None,
            "testo": risolvi(liv.domanda, lingua),
            "opzioni": [{"posizione": i + 1, "testo": risolvi(per_id[oid].testo, lingua)} for i, oid in enumerate(ordine)],
            "glossario": self._glossario(d, lingua),
        }

    @staticmethod
    def _glossario(d: Domanda, lingua: str) -> list[dict]:
        """Voci del riquadro "Termini" nella lingua chiesta. Una voce senza definizione in quella lingua
        non si mostra (mai la definizione dell'altra lingua al suo posto)."""
        voci = []
        for v in d.glossario or []:
            definizione = getattr(v, lingua, None)
            if definizione:
                voci.append({"termine": v.termine, "definizione": definizione})
        return voci

    def rispondi(self, email: str, posizione: int, lingua: str) -> dict:
        st = self.stato(email)
        ic = st.in_corso
        if ic is None:
            raise ErroreFlusso("nessuna_domanda", "non c'e' una domanda in corso")
        if not 1 <= posizione <= len(ic.ordine):
            raise ErroreFlusso("posizione_non_valida", f"posizione {posizione} fuori da 1..{len(ic.ordine)}")
        d = self.cat.domanda(ic.domanda)
        liv = self._livello(d, ic.livello)
        scelta = next(o for o in liv.opzioni if o.id == ic.ordine[posizione - 1])
        giusta = liv.corretta()
        esito: dict = {
            "livello": ic.livello,
            "corretta": scelta.corretta,
            "scelta": self._vista_opzione(scelta, lingua),
            "risposta_corretta": self._vista_opzione(giusta, lingua),
            "posizione_corretta": ic.ordine.index(giusta.id) + 1,
            "perche": risolvi(liv.perche, lingua),
            "danno": 0,
        }
        if not scelta.corretta and self.riscontro == "solo_perche":
            # la domanda puo' tornare: dopo un errore l'opzione giusta non si rivela (ne' testo ne' posizione)
            del esito["risposta_corretta"], esito["posizione_corretta"]
        if ic.contesto == "spicchio" and ic.pillola in st.spicchi:
            # memoria della risposta per "Domanda precedente" e per il riepilogo (sola lettura, salute esclusa)
            st.spicchi[ic.pillola].risposte.append(RispostaData(
                domanda=d.id, livello=ic.livello, ordine=list(ic.ordine), scelta=scelta.id, corretta=scelta.corretta))
        if not scelta.corretta:
            penalizza = ic.contesto == "spicchio" or self.cfg.prendi("salute", "danno_durante_ripasso", tipo=bool)
            if penalizza:
                esito["danno"] = danno(scelta.tipo_distrattore, ic.livello, self.cfg)
                st.salute, zero = applica_danno(st.salute, esito["danno"])
                if zero:
                    st.convalescenza = True
        danno_totale = ic.danno + esito["danno"]
        # domande.l2_dopo_l1_errata: il livello 2 si pone anche dopo un livello 1 sbagliato (per ragionare e avere un
        # secondo riscontro), ma non se l'errore ha appena azzerato la salute (prima il debriefing di convalescenza)
        l2_comunque = self.l2_dopo_l1_errata and not st.convalescenza
        if ic.livello == 1 and (scelta.corretta or l2_comunque):
            if not scelta.corretta:
                # il perche' del livello 1 darebbe la risposta del livello 2 (che chiede proprio il perche'):
                # arriva nell'esito del livello 2 come perche_livello1
                del esito["perche"]
            esito["prossimo"] = "livello2"
            esito["livello2"] = self._presenta(st, ic.contesto, d, 2, lingua,
                                               errore_precedente=not scelta.corretta, danno_accumulato=danno_totale)
        else:
            if ic.livello == 2 and ic.errore_precedente:
                # livello 1 sbagliato: la striscia resta non pulita anche con il livello 2 giusto (sotto, `pulito`)
                esito["perche_livello1"] = risolvi(d.livello1.perche, lingua)
            pulito = scelta.corretta and not ic.errore_precedente
            st.in_corso = None
            if ic.contesto == "spicchio":
                # punti della scheda: al livello 2 l'esito di entrambi i livelli; al livello 1 il livello 2 non e' posto
                esito_s = (esito_striscia(not ic.errore_precedente, scelta.corretta) if ic.livello == 2
                           else esito_striscia(scelta.corretta, None))
                esito.update(self._chiudi_striscia(st, d, pulito, danno_totale, esito_s, lingua))
            else:
                esito.update(self._chiudi_ripasso(st, d, pulito))
        esito["salute"] = st.salute
        esito["convalescenza"] = st.convalescenza
        if st.convalescenza and ic.contesto == "spicchio" and esito["prossimo"] != "livello2":
            esito["prossimo"] = "debriefing"
        self.archivio.salva(st)
        return esito

    def _vista_opzione(self, o: Opzione, lingua: str) -> dict:
        return {
            "testo": risolvi(o.testo, lingua),
            "tipo_distrattore": o.tipo_distrattore,
            "spiegazione": risolvi(o.spiegazione, lingua) if o.spiegazione else None,
        }

    def _aggiorna_padronanza(self, st: StatoStudente, concetto: str, pulito: bool) -> Padronanza:
        pad = st.padronanza.setdefault(concetto, Padronanza())
        pad.tentativi += 1
        if pulito:
            pad.puliti += 1
            pad.fallimenti_consecutivi = 0
        else:
            pad.fallimenti_consecutivi += 1
        return pad

    def _chiudi_striscia(self, st: StatoStudente, d: Domanda, pulito: bool, danno_totale: int, esito_s: str,
                         lingua: str) -> dict:
        sp = st.spicchi[d.pillola]
        sp.esiti.append(EsitoStriscia(domanda=d.id, concetto=d.concetto_principale, pulito=pulito, danno=danno_totale,
                                      esito=esito_s))
        if pulito and self.cat.fascia(d.pillola) == "bonus":
            self._registra(st.bonus_domande_pulite, d.id)  # punti bonus: la prima risposta pulita, una volta sola
        sp.indice += 1
        pad = self._aggiorna_padronanza(st, d.concetto_principale, pulito)
        if not pulito:
            self._metti_da_rivedere(st, d)
        risultato: dict = {
            "striscia_pulita": pulito,
            "punti_striscia": {"esito": esito_s, "punti": self.punti_striscia[esito_s],
                               "massimo": self.punti_massimi_striscia},
            "aiuto": None if pulito else self._aiuto(d, pad.fallimenti_consecutivi),
            "spicchio_concluso": False,
            "risultato_percorso": None,
        }
        if sp.indice >= len(sp.strisce):
            # decisione di France del 24/11/2026: somma dei punti / (strisce x punteggio massimo) >= soglia
            punteggio = self.punteggio_spicchio(sp)
            sp.stato = "superato" if self.supera_soglia(punteggio["punti"], punteggio["punti_massimi"]) else "non_superato"
            if sp.stato == "superato":
                self._registra(st.storico_superati, sp.pillola)  # lo storico sopravvive a «ricomincia»
            risultato["spicchio_concluso"] = True
            risultato["prossimo"] = "spicchio_concluso"
            risultato["risultato_percorso"] = self._forse_record(st)
        elif self.interruzione_attiva and self.soglia_irraggiungibile(sp):
            # regola di France del 25/11/2026: la soglia non e' piu' raggiungibile, la scheda si ferma subito e vale come
            # non superata; le risposte restano nello storico, le domande sbagliate sono gia' «da rivedere» (sopra)
            sp.stato = "non_superato"
            sp.interrotto = True
            risultato["spicchio_concluso"] = True
            risultato["prossimo"] = "spicchio_interrotto"
            risultato["interruzione"] = self.ripasso_interruzione(sp, lingua)
        else:
            risultato["prossimo"] = "striscia_successiva"
        risultato["spicchio"] = self._vista_spicchio(sp)
        return risultato

    def _metti_da_rivedere(self, st: StatoStudente, d: Domanda) -> None:
        quando = scadenza(0, self.adesso(), self.cfg)
        for x in st.da_rivedere:
            if x.domanda == d.id:
                x.gradino = 0
                x.scadenza = quando
                return
        st.da_rivedere.append(DaRivedere(domanda=d.id, concetto=d.concetto_principale, pillola=d.pillola, gradino=0, scadenza=quando))

    def _aiuto(self, d: Domanda, fallimenti: int) -> dict | None:
        scala = sorted(self.cfg.prendi("aiuti", "scala", tipo=list), key=lambda g: g["dopo_fallimenti_consecutivi"])
        gradino = None
        for g in scala:
            if fallimenti >= g["dopo_fallimenti_consecutivi"]:
                gradino = g
        if gradino is None:
            return None
        if gradino["tipo"] == "segmento":
            if d.segmento_aiuto is None:
                raise ErroreDati(f"domanda {d.id}: la scala prevede il segmento ma la domanda non ha segmento_aiuto")
            return {"tipo": "segmento", "pillola": d.pillola, "segmento": d.segmento_aiuto, **self.cat.riferimento_aiuto(d)}
        if gradino["tipo"] == "pillola_intera":
            return {"tipo": "pillola_intera", "pillola": d.pillola}
        raise ErroreConfigurazione(f"aiuti.scala: tipo di aiuto '{gradino['tipo']}' non previsto (segmento | pillola_intera)")

    def _forse_record(self, st: StatoStudente) -> dict | None:
        """Se tutti gli spicchi erogabili sono superati il percorso e' completo: si confronta col record."""
        erogabili = [p.id for p in self.cat.corso.pillole() if self.conta_per_superamento(p.id)
                     and (p.id in st.spicchi or self._strisce(st, p.id, 1).erogabile)]
        if not erogabili or any(st.spicchi.get(pid) is None or st.spicchi[pid].stato != "superato" for pid in erogabili):
            return None
        esiti = [e for pid in erogabili for e in st.spicchi[pid].esiti]
        candidato = Record(
            quota_passaggi_puliti=round(sum(1 for e in esiti if e.pulito) / len(esiti), 4),
            salute_finale=st.salute,
            giro=st.giro,
            data=self.adesso(),
        )
        criteri = self.cfg.prendi("record", "criteri", tipo=list)
        for c in criteri:
            if c not in Record.model_fields:
                raise ErroreConfigurazione(f"record.criteri: '{c}' non e' un campo del record")

        def chiave(r: Record) -> tuple:
            return tuple(getattr(r, c) for c in criteri)

        nuovo = st.record is None or chiave(candidato) > chiave(st.record)
        if nuovo:
            st.record = candidato
        st.percorsi_completati += 1
        return {
            "completato": True,
            "risultato": candidato.model_dump(mode="json"),
            "nuovo_record": nuovo,
            "record": st.record.model_dump(mode="json"),
        }

    def ricomincia(self, email: str) -> dict:
        """Nuovo giro del percorso (ordine e strisce diversi): salute piena, record e ripassi conservati."""
        st = self.stato(email)
        # prima di azzerare il giro, lo storico conserva che cosa era aperto o superato (sblocco per prerequisiti:
        # mai richiedere di rifare pillole gia' superate per aprire le successive)
        for pid, sp in st.spicchi.items():
            self._registra(st.storico_aperti, pid)
            if sp.stato == "superato":
                self._registra(st.storico_superati, pid)
        st.giro += 1
        st.spicchi = {}
        st.salute = self.cfg.prendi("salute", "iniziale", tipo=int)
        st.convalescenza = False
        st.in_corso = None
        st.debriefing = None
        self.archivio.salva(st)
        return {"giro": st.giro, "salute": st.salute}

    # ------------------------------------------------------------ debriefing e ripasso

    def _info_debriefing(self, st: StatoStudente) -> dict:
        scaduti = [x for x in st.da_rivedere if x.scadenza <= self.adesso()]
        motivo = "convalescenza" if st.convalescenza else ("ripasso" if scaduti else None)
        return {
            "motivo": motivo,
            "in_corso": st.debriefing is not None,
            "scaduti": len(scaduti),
            "totale": len(st.da_rivedere),
            "elementi": len(st.debriefing.elementi) if st.debriefing else None,
            "indice": st.debriefing.indice if st.debriefing else None,
        }

    def info_debriefing(self, email: str) -> dict:
        return self._info_debriefing(self.stato(email))

    def inizia_debriefing(self, email: str) -> dict:
        st = self.stato(email)
        if st.debriefing is None:
            massimo = self.cfg.prendi("ripasso", "massimo_elementi_per_debriefing", tipo=int)
            ordinati = sorted(st.da_rivedere, key=lambda x: x.scadenza)
            if st.convalescenza:
                scelti, motivo = ordinati[:massimo], "convalescenza"
            else:
                scelti = [x for x in ordinati if x.scadenza <= self.adesso()][:massimo]
                motivo = "ripasso"
                if not scelti:
                    raise ErroreFlusso("niente_da_rivedere", "non ci sono elementi da rivedere in scadenza")
            st.debriefing = Debriefing(motivo=motivo, elementi=[x.domanda for x in scelti])
            st.in_corso = None
            self.archivio.salva(st)
        return self._info_debriefing(st)

    def domanda_debriefing(self, email: str, lingua: str) -> dict:
        st = self.stato(email)
        deb = st.debriefing
        if deb is None:
            raise ErroreFlusso("debriefing_non_iniziato", "il debriefing va iniziato")
        if deb.indice >= len(deb.elementi):
            raise ErroreFlusso("debriefing_finito", "elementi del debriefing esauriti: va concluso")
        ic = st.in_corso
        voce = self._voce_ripasso(st)
        candidate = self._candidate_ripasso(st, voce)
        if ic is not None and ic.contesto == "ripasso":
            vista = self._vista_domanda(self.cat.domanda(ic.domanda), ic.livello, ic.ordine, lingua)
        else:
            presentata = self._domanda_di_ripasso(st, voce, candidate)
            if presentata != voce.domanda:
                deb.alternative[voce.domanda] = presentata
            vista = self._presenta(st, "ripasso", self.cat.domanda(presentata), 1, lingua)
            self.archivio.salva(st)
        vista["progresso"] = {"striscia": deb.indice + 1, "totale": len(deb.elementi)}
        # vero = la politica chiedeva un'altra domanda ma sul concetto non ce n'e': ripiego dichiarato, mai taciuto.
        # Si calcola dall'assenza di candidate (non dall'uguaglianza con la domanda presentata: un ripasso salvato
        # prima della politica nuova mostra la domanda d'origine pur avendo alternative).
        vista["stessa_domanda"] = self.politica_ripasso == "stesso_concetto_altra_domanda" and not candidate
        return vista

    def _voce_ripasso(self, st: StatoStudente) -> DaRivedere:
        """La voce da rivedere dell'elemento corrente del debriefing (identificata dalla sua domanda d'origine)."""
        did = st.debriefing.elementi[st.debriefing.indice]
        voce = next((x for x in st.da_rivedere if x.domanda == did), None)
        if voce is None:
            raise ErroreDati(f"domanda {did} in ripasso ma assente dalle cose da rivedere")
        return voce

    def _candidate_ripasso(self, st: StatoStudente, voce: DaRivedere) -> list[str]:
        """Alternative ammesse per una voce (politica 'stesso_concetto_altra_domanda'): domande erogabili dello
        stesso concetto e della stessa pillola, diverse da quella della voce, ESCLUSE quelle che lo studente deve
        ancora affrontare nello spicchio in corso di quella pillola (convalescenza a meta' spicchio) e quelle gia'
        presentate come alternativa ad altre voci di questo debriefing."""
        if self.politica_ripasso == "stessa_domanda":
            return []
        sp = st.spicchi.get(voce.pillola)
        da_fare = set(sp.strisce[sp.indice:]) if sp is not None and sp.stato == "in_corso" else set()
        deb = st.debriefing
        gia_date = {alt for origine, alt in deb.alternative.items() if origine != voce.domanda} if deb else set()
        return sorted(d.id for d in self.cat.domande_erogabili(voce.pillola)
                      if d.concetto_principale == voce.concetto and d.id != voce.domanda
                      and d.id not in da_fare and d.id not in gia_date)

    def _domanda_di_ripasso(self, st: StatoStudente, voce: DaRivedere, candidate: list[str]) -> str:
        """Domanda da presentare per una voce: una delle candidate scelta dal seme, preferendo prima quelle fuori
        dal tentativo corrente dello spicchio, poi quelle che non sono gia' altre voci da rivedere; senza candidate,
        la domanda della voce."""
        if not candidate:
            return voce.domanda
        sp = st.spicchi.get(voce.pillola)
        tentativo = set(sp.strisce) if sp is not None else set()
        altre_voci = {x.domanda for x in st.da_rivedere if x is not voce}
        rango = {d: (d in tentativo, d in altre_voci) for d in candidate}
        migliori = [d for d in candidate if rango[d] == min(rango.values())]
        rng = random.Random(f"{st.seme}:ripasso:{voce.domanda}:{voce.gradino}")
        return rng.choice(migliori)

    def _chiudi_ripasso(self, st: StatoStudente, d: Domanda, pulito: bool) -> dict:
        deb = st.debriefing
        if deb is None:
            raise ErroreDati("risposta di ripasso senza debriefing attivo")
        voce = self._voce_ripasso(st)  # l'esito di una domanda alternativa aggiorna la voce d'origine
        nuovo = gradino_dopo_ripasso(voce.gradino, pulito, self.cfg)
        if nuovo is None:
            st.da_rivedere.remove(voce)
        else:
            voce.gradino = nuovo
            voce.scadenza = scadenza(nuovo, self.adesso(), self.cfg)
        self._aggiorna_padronanza(st, d.concetto_principale, pulito)
        recuperato = 0
        if pulito:
            prima = st.salute
            st.salute = recupera(st.salute, self.cfg.prendi("salute", "recupero_per_ripasso_corretto", tipo=int), self.cfg)
            recuperato = st.salute - prima
            deb.recuperato += recuperato
        deb.indice += 1
        return {
            "striscia_pulita": pulito,
            "recuperato": recuperato,
            "imparato": nuovo is None,
            "prossimo": "ripasso_successivo" if deb.indice < len(deb.elementi) else "debriefing_finito",
        }

    def concludi_debriefing(self, email: str) -> dict:
        st = self.stato(email)
        deb = st.debriefing
        if deb is None:
            raise ErroreFlusso("debriefing_non_iniziato", "nessun debriefing da concludere")
        if deb.indice < len(deb.elementi):
            raise ErroreFlusso("debriefing_incompleto", f"mancano {len(deb.elementi) - deb.indice} elementi")
        if st.convalescenza:
            st.salute = salute_fine_convalescenza(st.salute, self.cfg)
            st.convalescenza = False
        st.debriefing = None
        self.archivio.salva(st)
        return {"motivo": deb.motivo, "recuperato": deb.recuperato, "salute": st.salute, "rivisti": len(deb.elementi)}
