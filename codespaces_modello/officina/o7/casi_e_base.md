# Casi di prova, linea di base e tolleranza

- `valutazione/casi.jsonl`: un caso di prova per riga, nel formato `{"id", "lead": {"id", "email", "messaggio"}, "atteso": {"etichetta", "max_chiamate_strumenti"}}`.
  Lead, email e messaggi sono inventati (dominio `.local`).
- `valutazione/linea_base.json`: la linea di base, cioè come andava la ricetta in uso (1.3.0) sugli stessi casi.

`python strumenti/valuta.py officina/o7/ricetta.json` avvia ogni caso con il **backend finto** (regole fisse, nessuna rete,
nessuna chiave), confronta con la linea di base e risponde con il codice di esito **0** (PASSA), **1** (NON PASSA) o **2**
(ERRORE: nessun caso da provare; zero casi non è mai un «tutto a posto»).

Il criterio di passaggio sta nella linea di base:
- `accuratezza_minima`: il minimo, la parte di casi giusti sotto la quale non si passa mai;
- `accuratezza` e `tolleranza`: la ricetta nuova non può fare peggio della linea di base oltre la tolleranza;
- `giri_massimi`: tetto di sicurezza dell'agente finto (oltre si ferma con un errore).

La scheda O7 · Approfondimento B mostra un esempio semplificato: lì il programma conta anche gli strumenti vietati, che
qui non ci sono. Numeri d'esempio, scelti per il corso.
