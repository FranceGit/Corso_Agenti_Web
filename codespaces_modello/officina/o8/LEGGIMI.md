# O8 — Sorvegliare l'agente (esercizio 14)

Stanotte lo smistatore ha girato a vuoto per ore e nessuno se n'è accorto. Il materiale: la traccia dell'incidente
(`traccia_incidente.json`, illustrativa), le convenzioni GenAI in breve, le due ricette a confronto.

1. `agente/strumentazione.py` — nomi degli span secondo le convenzioni, attributi di modello, provider, token, strumento e
   `ricetta.versione`; nessun testo dei clienti negli attributi; gli errori registrati sullo span.
   Prova nel Codespace: `python -m pytest officina/o8` (esportatore in memoria, modello finto; servono i requisiti installati).
2. `telemetria.json` — `nome_servizio`, esportatore OTLP verso Jaeger sulla porta giusta, `cattura_contenuti` spenta.
   Facoltativo: `docker compose -f officina/o8/compose.yml up` e l'interfaccia su http://localhost:16686.
3. `allarmi.json` — `giro_a_vuoto` e `costo_orario`, ognuno con soglia, durata minima (`per_minuti`), `destinatario` e `primo_passo`.
   Il prezzo illustrativo: circa 0,002 euro per richiesta normale; un giro a vuoto ne costa una ventina di volte tanto.
4. `valutazione/casi.jsonl` — aggiungi il caso che riproduce l'incidente (il lead della traccia, senza email, etichetta attesa
   «Needs Follow-up», poche chiamate a strumenti). Prova: `python strumenti/valuta.py --casi officina/o8/valutazione/casi.jsonl`
   con le istruzioni 1.4.0 deve diventare **rossa**: è il segno che il caso vede il guasto.
5. Le 5 scelte del post mortem nel portale, poi `python strumenti/pacchetto.py o8` e importa il pacchetto.

Il portale non esegue `strumentazione.py`: lo legge con l'albero sintattico di Python.
