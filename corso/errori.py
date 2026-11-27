"""Errori espliciti della piattaforma: ogni errore dice COSA manca e DOVE (mai ripieghi silenziosi)."""


class ErrorePiattaforma(Exception):
    """Radice degli errori della piattaforma."""


class ErroreConfigurazione(ErrorePiattaforma):
    """Chiave mancante o di tipo sbagliato nella configurazione."""


class ErroreDati(ErrorePiattaforma):
    """Contenuto del corso, del knowledge graph o di una lezione incoerente."""


class ErroreNonTrovato(ErroreDati):
    """Un identificativo chiesto (pillola, domanda, file) non esiste."""


class ErroreAccesso(ErrorePiattaforma):
    """Credenziali non valide o sessione assente/scaduta.

    `codice` va nel campo "errore" della risposta 401: "accesso" (di sempre) oppure, con le protezioni della beta,
    il motivo che la shell mostra con il testo omonimo di config/interfaccia.json (CODICI_ACCESSO_SPIEGATI)."""

    def __init__(self, messaggio: str, codice: str = "accesso", invito: str | None = None):
        self.codice = codice
        self.invito = invito  # PROTEZIONI P3: id dell'invito, se si sa di chi e' il rifiuto (per il registro, mai mostrato)
        super().__init__(messaggio)


# motivi di un 401 che la shell spiega allo studente (ognuno ha il suo testo in config/interfaccia.json)
CODICI_ACCESSO_SPIEGATI = ("accesso_negato", "invito_scaduto", "invito_non_ancora_valido", "beta_conclusa",
                           "avvio_interrotto",  # NASCONDI-PROTEZIONI: codice pubblico della sessione chiusa da un altro accesso
                           "avvio_non_riconosciuto")  # MESSAGGI-SEGNALA: il solo codice che il browser vede per i rifiuti
# del legame al browser (corso/dispositivo.py CODICI_NASCOSTI -> config protezioni.dispositivo.risposta_pubblica.codice)


class TraduzioneMancante(ErrorePiattaforma):
    """Un testo non esiste nella lingua chiesta. Porta l'elenco dei percorsi dei testi mancanti."""

    def __init__(self, lingua: str, percorsi: list[str]):
        self.lingua = lingua
        self.percorsi = percorsi
        super().__init__(f"traduzione mancante in '{lingua}' per {len(percorsi)} testi: {percorsi[:5]}")


class ErroreGrafo(ErrorePiattaforma):
    """Il generatore di percorso non puo' ordinare gli spicchi (prerequisiti ciclici o rivolti all'interno)."""


class ErroreFlusso(ErrorePiattaforma):
    """Azione dello studente fuori sequenza (es. risposta senza domanda in corso)."""

    def __init__(self, codice: str, messaggio: str):
        self.codice = codice
        super().__init__(messaggio)
