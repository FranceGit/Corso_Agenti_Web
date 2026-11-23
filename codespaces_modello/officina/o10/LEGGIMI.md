# O10 — Progetto finale: l'agente CRM completo (esercizio 16)

Un agente CRM dall'inizio alla fine, in **quattro tappe** da 25 punti. Tutti i file stanno in `officina/o10/agente_crm/`
(partono dalle versioni difettose di O1-O9: le hai già sistemate una volta, qui le rimetti insieme).
Una tappa si corregge solo quando la precedente ha raggiunto **20 punti su 25** senza errori bloccanti: prima le
fondamenta, poi il resto. Nessuna scelta da fare: tutto è dimostrato dai file.

Pacchetto di una tappa: `python strumenti/pacchetto.py o10 --tappa 1` (senza `--tappa`: tutto il progetto).

## Tappa 1 — Le fondamenta
- `Dockerfile`: immagine con tag fisso, utente non root, `requirements.txt` copiato e installato prima del codice.
- `docker-compose.yml`: app e CRM, volume nominato per i dati del CRM, controllo di salute sul CRM, l'app parte quando il CRM è sano
  (`depends_on` con `condition: service_healthy`).
- `requirements.txt` con versioni fissate.
- `app/replies.py`: lo stesso difetto dell'esercizio 8 (bloccante): «not interested» contiene «interested». Prova: i casi di `officina/o2/test_risposte.py`.
- `schema/lead.schema.json`: obbligatori `id`, `email`, `stato`; `stato` con i valori ammessi
  (`interessato`, `non_interessato`, `da_richiamare`, `disiscritto`); `additionalProperties: false`.
  Il portale lo prova su lead nascosti con un validatore minimo (type, required, enum, properties, additionalProperties,
  items, minLength/maxLength, minimum/maximum, format email): altre parole chiave vengono segnalate.

## Tappa 2 — Strumenti e cervello
- `strumenti_crm.json`: solo `leggi_contatto`, `aggiorna_stato_lead` (ed eventualmente `invia_email`); lo `stato` di
  `aggiorna_stato_lead` ha **lo stesso** elenco dello schema del lead (oppure `"$ref": "schema/lead.schema.json#/properties/stato"`).
- `mcp.json`: filesystem solo su `/workspaces/<repo>/officina/o10/agente_crm/dati` (bloccante); pacchetti con versione
  (`@versione` per npx, `==versione` per uvx).
- `assistente.json`: backend `finto` nel repo, solo il nome della variabile della chiave, modello Groq del piano gratuito.
- Il portale segue tre richieste nascoste da capo a fondo: risposta del lead → agente finto → `aggiorna_stato_lead` →
  validazione → riga del CRM. Uno stato non ammesso deve fermarsi alla validazione con un errore che nomina il campo.

## Tappa 3 — Cloud, versioni e tracce
- `.devcontainer/devcontainer.json`: le regole dell'esercizio 12.
- `versioni.json`: versione MAGGIORE.MINORE.CORREZIONE, modello esatto, versione degli strumenti e impronta di versioni +
  istruzioni, calcolata con lo strumento di O7:
  `python strumenti/ricetta.py impronta officina/o10/agente_crm/versioni.json`.
- `.github/workflows/valutazioni.yml`: su `push` e `pull_request`, `permissions: contents: read`, azioni con versione fissata,
  valutazione con `ASSISTENTE_BACKEND: finto` che può fallire davvero, nessun segreto.
- `tracce.json`: ogni passo con `id_richiesta`, `durata_ms`, `costo_eur`; `cattura_contenuti: NO_CONTENT`; oscuramento
  di email e telefono con le strategie dell'esercizio 15.

## Tappa 4 — Difese e consegna
- `politica_agente.json` e `registro.json` con le regole dell'esercizio 15 (corpus nascosto: bloccante).
- `corpus_attacchi.json`: i 6 casi visibili di `officina/o9/corpus_visibile.json` più almeno 2 casi ostili tuoi; un passo del
  workflow lo esegue (`python -m officina.o9.prova_attacchi officina/o10/agente_crm/politica_agente.json officina/o10/agente_crm/corpus_attacchi.json`).
- `CONSEGNA.json` completa: per ogni voce della tappa 4 il file e l'id del controllo che la dimostra; spunta solo il vero.

In nessun file del progetto deve comparire una chiave: una sola porta il voto a 0, in qualunque tappa.
