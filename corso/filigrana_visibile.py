"""Filigrana visibile discreta sopra i contenuti del corso (PROTEZIONI P4, PROGETTO_PROTEZIONI §2.2.1).

Il server costruisce il testo della filigrana (id dell'invito, email mascherata, data di oggi nella lingua scelta:
i campi e il loro ordine sono in config `protezioni.filigrana_visibile.campi`) e lo manda alla shell dentro
`GET …/stato` insieme ai valori di disegno (colore, opacita', angolo, spazio, carattere). Il browser non compone il
testo: lo disegna soltanto, in uno strato `aria-hidden` che non riceve clic ne' focus (webapp/app.js, montaTrama).

Con l'interruttore spento (`attiva = false`, profilo alpha) la config viene comunque controllata, ma `GET …/stato`
resta identico a prima (nessun campo `trama`, CAMPO_STATO). Ogni chiave mancante o non valida ferma l'avvio con un errore che la
nomina: nessun valore di ripiego.
"""
from __future__ import annotations

from datetime import datetime
from typing import Callable

from .config import Config
from .cornice import FORMATO_COLORE
from .errori import ErroreConfigurazione
from .protezioni import MODALITA_INVITI

SEZIONE = ("protezioni", "filigrana_visibile")
# NASCONDI-PROTEZIONI: nome neutro del campo di GET …/stato (lo vede il browser; prima "filigrana")
CAMPO_STATO = "trama"
CAMPO_INVITO = "invito"
CAMPO_EMAIL = "email"
CAMPO_EMAIL_MASCHERATA = "email_mascherata"
CAMPO_DATA = "data"
CAMPI_PREVISTI = (CAMPO_INVITO, CAMPO_EMAIL_MASCHERATA, CAMPO_EMAIL, CAMPO_DATA)
PREFISSO_DOCUMENTAZIONE = "_why"


def _numero(valore) -> bool:
    return isinstance(valore, (int, float)) and not isinstance(valore, bool)


class FiligranaVisibile:
    """Legge e controlla `protezioni.filigrana_visibile`; costruisce la vista mandata alla shell."""

    def __init__(self, cfg: Config, orologio: Callable[[], datetime]):
        self.orologio = orologio
        prendi = lambda chiave, tipo=None: cfg.prendi(*SEZIONE, chiave, tipo=tipo)  # noqa: E731
        nome = lambda chiave: ".".join((*SEZIONE, chiave))  # noqa: E731
        self.attiva = prendi("attiva", bool)
        self.campi = prendi("campi", list)
        if not self.campi or len(set(self.campi)) != len(self.campi) or any(c not in CAMPI_PREVISTI for c in self.campi):
            raise ErroreConfigurazione(
                f"{nome('campi')}: {self.campi!r} non valido (almeno un campo, senza ripetizioni, fra {CAMPI_PREVISTI})")
        if CAMPO_EMAIL in self.campi and CAMPO_EMAIL_MASCHERATA in self.campi:
            raise ErroreConfigurazione(f"{nome('campi')}: '{CAMPO_EMAIL}' e '{CAMPO_EMAIL_MASCHERATA}' insieme non hanno senso")
        if self.attiva and CAMPO_INVITO in self.campi and cfg.prendi("account", "modalita", tipo=str) != MODALITA_INVITI:
            raise ErroreConfigurazione(
                f"{nome('campi')} contiene '{CAMPO_INVITO}' ma account.modalita non e' '{MODALITA_INVITI}': senza inviti "
                "non c'e' un id dell'invito da scrivere (togliere il campo o usare gli inviti)")
        self.separatore = prendi("separatore", str)
        if not self.separatore.strip():
            raise ErroreConfigurazione(f"{nome('separatore')}: serve almeno un carattere visibile")
        # email abbreviata (decisione di France del 25/11/2026): primo e ultimo carattere del nome, mai il nome intero
        self.caratteri_iniziali = self._intero(prendi("caratteri_email_iniziali", int), 1, nome("caratteri_email_iniziali"))
        self.caratteri_finali = self._intero(prendi("caratteri_email_finali", int), 0, nome("caratteri_email_finali"))
        self.nascosti_minimi = self._intero(prendi("caratteri_email_nascosti_minimi", int), 1,
                                            nome("caratteri_email_nascosti_minimi"))
        self.segno_mascheramento = prendi("segno_mascheramento", str)
        if not self.segno_mascheramento:
            raise ErroreConfigurazione(f"{nome('segno_mascheramento')}: non puo' essere vuoto")
        formati = {k: v for k, v in prendi("formato_data", dict).items() if not k.startswith(PREFISSO_DOCUMENTAZIONE)}
        mancanti = [lingua for lingua in cfg.lingue() if not isinstance(formati.get(lingua), str) or not formati[lingua]]
        if mancanti:
            raise ErroreConfigurazione(f"{nome('formato_data')}: manca il formato per le lingue {mancanti}")
        self.formati_data = formati
        self.colore = prendi("colore", str)
        if not FORMATO_COLORE.fullmatch(self.colore):
            raise ErroreConfigurazione(f"{nome('colore')}: '{self.colore}' non e' un colore #rgb o #rrggbb")
        self.opacita = self._frazione(prendi("opacita"), nome("opacita"))
        self.opacita_stampa = self._frazione(prendi("opacita_stampa"), nome("opacita_stampa"))
        self.angolo_gradi = prendi("angolo_gradi")
        if not _numero(self.angolo_gradi) or not -90 <= self.angolo_gradi <= 90:
            raise ErroreConfigurazione(f"{nome('angolo_gradi')}: deve essere un numero fra -90 e 90")
        self.passo_px = self._positivo(prendi("passo_px"), nome("passo_px"))
        self.dimensione_carattere_px = self._positivo(prendi("dimensione_carattere_px"), nome("dimensione_carattere_px"))

    @staticmethod
    def _intero(valore, minimo: int, nome: str) -> int:
        if isinstance(valore, bool) or valore < minimo:
            raise ErroreConfigurazione(f"{nome}: deve essere un intero >= {minimo}, trovato {valore!r}")
        return valore

    @staticmethod
    def _frazione(valore, nome: str) -> float:
        if not _numero(valore) or not 0 < valore <= 1:
            raise ErroreConfigurazione(f"{nome}: deve essere un numero maggiore di 0 e non oltre 1, trovato {valore!r}")
        return float(valore)

    @staticmethod
    def _positivo(valore, nome: str):
        if not _numero(valore) or valore <= 0:
            raise ErroreConfigurazione(f"{nome}: deve essere un numero maggiore di 0, trovato {valore!r}")
        return valore

    def email_mascherata(self, email: str) -> str:
        """Primi caratteri_email_iniziali e ultimi caratteri_email_finali caratteri del nome, segno, dominio intero
        (teresa@esempio.it -> t…a@esempio.it). Restano sempre nascosti almeno caratteri_email_nascosti_minimi caratteri:
        con un nome corto si tolgono prima i finali, poi gli iniziali (ab -> a…, x -> …): mai il nome intero."""
        nome, chiocciola, dominio = email.rpartition("@")
        if not chiocciola or not nome or not dominio:
            raise ValueError("email non valida per la filigrana: manca il nome o il dominio")
        mostrabili = max(len(nome) - self.nascosti_minimi, 0)
        finali = min(self.caratteri_finali, max(mostrabili - self.caratteri_iniziali, 0))
        iniziali = min(self.caratteri_iniziali, mostrabili - finali)
        coda = nome[len(nome) - finali:] if finali else ""
        return f"{nome[:iniziali]}{self.segno_mascheramento}{coda}@{dominio}"

    def testo(self, email: str, invito: str | None, lingua: str) -> str:
        parti = []
        for campo in self.campi:
            if campo == CAMPO_INVITO:
                if not invito:
                    raise ValueError("filigrana: la sessione non ha l'id dell'invito")
                parti.append(invito)
            elif campo == CAMPO_EMAIL_MASCHERATA:
                parti.append(self.email_mascherata(email))
            elif campo == CAMPO_EMAIL:
                parti.append(email)
            else:  # CAMPO_DATA (gli altri sono esclusi all'avvio)
                parti.append(self.orologio().date().strftime(self.formati_data[lingua]))
        return self.separatore.join(parti)

    def vista(self, email: str, invito: str | None, lingua: str) -> dict:
        """Campo `filigrana` di GET …/stato: il testo e i valori con cui la shell lo disegna."""
        return {
            "testo": self.testo(email, invito, lingua),
            "colore": self.colore,
            "opacita": self.opacita,
            "opacita_stampa": self.opacita_stampa,
            "angolo_gradi": self.angolo_gradi,
            "passo_px": self.passo_px,
            "dimensione_carattere_px": self.dimensione_carattere_px,
        }
