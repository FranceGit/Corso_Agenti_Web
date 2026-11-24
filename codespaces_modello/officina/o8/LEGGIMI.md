# O8 — Sorvegliare l'agente (esercizio 14, approfondimento facoltativo)

Stanotte l'agente delle risposte ha ripetuto la stessa chiamata per ore e nessuno se n'è accorto (nucleo O8 · 1-8).
Qui sistemi quattro file nella cartella `officina/o8/` del Codespace: `agente/strumentazione.py`, `telemetria.json`,
`allarmi.json` e `valutazione/casi.jsonl`. Gli altri si leggono e basta: `traccia_incidente.json` (traccia d'esempio, valori
inventati), `convenzioni_genai_in_breve.md`, `ricette_a_confronto.md`. Ogni passo dice dove sta il file, che cosa scrivere e
che cosa deve comparire. Le schede da tenere a portata di mano: O8 · Approfondimento A-D.

Parole dei file: OpenTelemetry è lo standard più usato per le tracce; nel codice ogni riga di una traccia si chiama
«span», e i suoi cartellini «attributi»; Jaeger è uno dei programmi gratuiti che mostrano le tracce.

## Parte 1 — Le righe della traccia (`officina/o8/agente/strumentazione.py`)

1. Nomi delle righe: in `invoca_agente` scrivi `f"invoke_agent {NOME_AGENTE}"` al posto di `"passo"`; in `chiama_modello`
   `f"chat {modello}"` al posto di `"llm"`; in `esegui_strumento` `f"execute_tool {nome}"` al posto di `"tool"`.
2. `invoca_agente`: togli la riga con `"lead.email"` (è un testo del cliente). Scrivi al suo posto
   `span.set_attribute("lead.id", lead["id"])` e `span.set_attribute("ricetta.versione", RICETTA_VERSIONE)`.
3. `chiama_modello`: togli la riga con `"prompt"`. Aggiungi `span.set_attribute("gen_ai.operation.name", "chat")` e
   `span.set_attribute("gen_ai.provider.name", client.provider)`; dopo la riga `risposta = ...` aggiungi
   `gen_ai.usage.input_tokens` con `risposta.token_ingresso` e `gen_ai.usage.output_tokens` con `risposta.token_uscita`.
4. `esegui_strumento`: aggiungi `gen_ai.operation.name` con `"execute_tool"` e `gen_ai.tool.name` con `nome`.
5. Errori, sempre in `esegui_strumento`: scrivi `except Exception as e:` e, al posto di `pass`, tre righe:
   `span.record_exception(e)`, `span.set_status(Status(StatusCode.ERROR, type(e).__name__))` e `raise`.
6. Prova nel terminale: `python -m pytest officina/o8 -q`. Con il file di partenza i test sono rossi; dopo i passi 1-5
   devono essere tutti verdi.

## Parte 2 — Dove vanno le tracce (`officina/o8/telemetria.json`)

7. Aggiungi la riga `"nome_servizio": "agente-risposte"`.
8. Riga `"endpoint"`: oggi punta alla porta 16686, la finestra dove si guardano le tracce (lì non si mandano). Scrivi
   `"http://localhost:4318/v1/traces"`.
9. Riga `"cattura_contenuti"`: scrivi `"NO_CONTENT"`. Nessun testo dei clienti nelle tracce (nucleo O8 · 2).
10. Facoltativo, non valutato: `docker compose -f officina/o8/compose.yml up` avvia Jaeger; poi apri
    http://localhost:16686 e guarda la traccia di una richiesta.

## Parte 3 — Gli allarmi (`officina/o8/allarmi.json`)

11. Regola `giro_a_vuoto`: `tetto_chiamate_strumenti` oggi è 128 e non suona mai. Scrivi un numero da 1 a 10 (una
    richiesta normale fa 2 chiamate). `per_minuti` (per quanto tempo) oggi è 0 e suona a ogni picco: scrivi almeno 2.
12. Aggiungi la regola `costo_orario` con `"metrica": "costo_euro_ora"`, `budget_ora` maggiore di 0 e al massimo 2 (valore
    d'esempio, non un prezzo vero) e `per_minuti` almeno 2.
13. In tutte e due le regole aggiungi `destinatario` (chi lo riceve, per esempio «chi è di turno») e `primo_passo` (la prima
    cosa da fare, per esempio «ritorno indietro: quota_nuova a 0, poi apri la traccia»).

## Parte 4 — Il caso di prova dell'incidente (`officina/o8/valutazione/casi.jsonl`)

14. Aggiungi in fondo una riga, senza togliere i 6 casi di partenza:
    `{"id": "C07", "lead": {"id": "L-0457", "email": null, "messaggio": "Mi interessa la demo, richiamatemi"}, "atteso": {"etichetta": "call back", "max_chiamate_strumenti": 3}}`.
    È il lead della traccia, senza email; «call back» è l'etichetta della regola tolta nella 1.4.0. `max_chiamate_strumenti`
    non deve superare il tetto del passo 11.
15. Prova: `python strumenti/valuta.py --casi officina/o8/valutazione/casi.jsonl` usa le istruzioni della ricetta nuova
    1.4.0. L'ultima riga deve dire **NON PASSA**, con il codice di esito 1: il caso vede il guasto.

## Parte 5 — Post mortem e consegna

16. Rispondi nel portale alle 5 scelte del post mortem.
17. Avvia `python strumenti/pacchetto.py o8` e importa il pacchetto nel portale.

Il portale non esegue `strumentazione.py`: lo legge come testo (con l'albero sintattico di Python).
