# Casi di valutazione e linea di base

- `valutazione/casi.jsonl`: un caso per riga, nel formato `{"id", "lead": {"id", "email", "messaggio"}, "atteso": {"etichetta", "max_chiamate_strumenti"}}`.
  Lead, email e messaggi sono inventati (dominio `.local`).
- `valutazione/linea_base.json`: come andava la ricetta in produzione (1.3.0) sugli stessi casi.

`python strumenti/valuta.py officina/o7/ricetta.json` esegue ogni caso con l'**agente finto** (regole fisse, nessuna rete, nessuna chiave),
confronta con la linea di base ed esce con codice **0** (si può rilasciare) o **1** (il cancello resta chiuso).

Regole della linea di base:
- `accuratezza_minima`: sotto questa quota di casi giusti la valutazione fallisce sempre;
- `accuratezza` e `tolleranza`: la candidata non può fare peggio della base oltre la tolleranza;
- `giri_massimi`: tetto di sicurezza del ciclo dell'agente finto (oltre si ferma con un errore).

Numeri illustrativi, scelti per il corso.
