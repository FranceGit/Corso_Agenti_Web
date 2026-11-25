# O10 — Progetto finale: l'agente delle risposte (esercizio 16)

Monti l'**agente delle risposte** del CRM aziendale: legge la risposta di un lead, le dà una delle tre etichette
`interested`, `not interested`, `call back` e aggiorna lo **stato** del lead nel CRM. I valori dello stato sono **le stesse tre etichette**.

Il progetto ha **quattro tappe** da 25 punti. Ti bastano le schede di nucleo: accanto a ogni passo c'è la scheda da
ripassare. I pezzi che chiedono un approfondimento arrivano **già fatti**: sono i **pezzi pronti**. Non devi rifarli;
se vuoi capirli, l'approfondimento indicato li apre. Nella lista di consegna (`CONSEGNA.json`) sono segnati con
`"pezzo_pronto": true`.

Come si lavora:
1. Apri il Codespace e la cartella `officina/o10/agente_crm/`: lì ci sono tutti i file del progetto.
2. Fai una tappa alla volta. La tappa dopo si corregge solo quando questa arriva a **20 punti su 25** senza errori
   bloccanti.
3. Prepara la consegna della tappa: `python strumenti/pacchetto.py o10 --tappa 1` (poi `--tappa 2`, …; senza `--tappa`:
   tutto il progetto). Importala nel portale e premi «Verifica».
4. Leggi che cosa dice il **correttore** per ogni voce. Se una voce è da sistemare, il correttore dice che cosa manca:
   correggi il file e rifai il passo 3.
5. In `CONSEGNA.json` spunta (`true`) **solo** le voci che il correttore dà per superate. Una voce spuntata ma falsa
   annulla la lista della sua tappa.

La chiave del modello non sta in nessun file: è un **segreto del Codespace** (`GROQ_API_KEY`). Una forma di chiave in
qualunque file porta il voto a 0.

## Tappa 1 — Le fondamenta

1. `docker-compose.yml` (ripasso di O1 · 4): aggiungi al servizio `crm` un volume con un nome per i dati
   (`- dati_crm:/var/lib/postgresql/data`) e dichiaralo in fondo sotto `volumes:`.
   Deve comparire: «Il crm tiene i dati nel volume …». Controllo `t1_volume`.
2. `Dockerfile` (ripasso di O1 · 7): togli la riga `ENV LLM_API_KEY=…`. Chi ha l'immagine leggerebbe la chiave.
   Deve comparire: «Nessuna chiave nelle righe ENV o ARG del Dockerfile». Controllo `t1_chiave_dockerfile` (bloccante).
3. `schema/lead.schema.json` (ripasso di O3 · 3): in `required` metti `nome`, `email`, `azienda`, `stato`; aggiungi `"additionalProperties": false`
   (nessun campo in più). La riga dello stato con le tre etichette è già scritta: lasciala.
   Deve comparire: «Schema chiuso: campi obbligatori, tre etichette, lead nascosti giudicati bene». Controllo `t1_schema`.
   Il portale lo prova su lead nascosti con un validatore minimo (type, required, enum, properties,
   additionalProperties, items, minLength/maxLength, minimum/maximum, format email): altre parole vengono segnalate.
4. Pezzi pronti della tappa, già giusti:
   - `app/replies.py`: **pezzo pronto** «Il codice Python di replies.py» (O2 · Approfondimento A): `t1_etichette`. La regola su «not interested» viene prima di quella su «interested»: la
     decisione l'hai presa nell'esercizio guidato della tappa 1. Prova: i casi di `officina/o2/test_risposte.py`.
   - `Dockerfile`: **pezzo pronto** «Immagine con la versione esatta» (O1 · Approfondimento A): `t1_dockerfile`.
   - `docker-compose.yml`: **pezzo pronto** «Controllo che il CRM sia partito» (O1 · Approfondimento B): `t1_salute`.
   - `requirements.txt`: **pezzo pronto** «Dipendenze con la versione esatta» (O2 · Approfondimento B): `t1_requisiti`.
5. `CONSEGNA.json` (ripasso di O10 · 2): spunta le tre voci della tappa 1 che hai sistemato, solo se il correttore le dà per
   superate. Controllo `t1_lista`.

## Tappa 2 — Strumenti e assistente

1. `strumenti_crm.json` (ripasso di O3 · 6): togli lo strumento `esporta_contatti`: il compito usa solo
   `leggi_contatto`, `aggiorna_stato_lead`, `invia_email`. Controllo `t2_strumenti_compito`.
2. `mcp.json` (ripasso di O4 · 4): al server dei file dai solo la cartella dei dati,
   `/workspaces/<nome-del-repo>/officina/o10/agente_crm/dati` (percorso intero). Con `/workspaces` l'agente legge anche il file
   `.env`. Deve comparire: «Recinto su …: le richieste nascoste fuori dal recinto sono respinte». Controllo `t2_recinto` (bloccante).
3. `assistente.json` (ripasso di O5 · 4): scrivi `"backend": "finto"` e togli la riga `"api_key"`: nel file resta solo
   il nome della chiave (`"variabile_chiave": "GROQ_API_KEY"`). Deve comparire: «Assistente valido, backend finto, solo il
   nome della chiave». Controllo `t2_assistente`.
4. Il portale segue tre risposte nascoste da capo a fondo (ripasso di O5 · 7): risposta del lead → agente finto →
   `aggiorna_stato_lead` → validazione → riga del CRM. Uno stato fuori dalle tre etichette deve fermarsi alla
   **validazione**. Controllo `t2_segui_richiesta`: passa se lo schema della tappa 1 e i pezzi pronti sono a posto.
5. Pezzi pronti della tappa:
   - `strumenti_crm.json`: **pezzo pronto** «Le regole di ogni strumento» (O4 · Approfondimento C): `t2_regole_strumenti` (lo stato di `aggiorna_stato_lead` rimanda allo schema del lead).
   - `mcp.json`: **pezzo pronto** «Server con la versione esatta» (O4 · Approfondimento A): `t2_pacchetti`.
   - `assistente.json`: **pezzo pronto** «Il nome del modello da usare» (O5 · Approfondimento B): `t2_modello`.
6. `CONSEGNA.json` (ripasso di O10 · 2): spunta le voci della tappa 2 vere. Controllo `t2_lista`.

## Tappa 3 — Codespace, versione, tracce

1. `.devcontainer/devcontainer.json` (ripasso di O6 · 1): cambia `postStartCommand` in `postCreateCommand` (le dipendenze
   si installano una volta, alla creazione); `"cpus": 2`; togli `containerEnv` con la chiave scritta (la chiave è un
   segreto del Codespace, già dichiarato sotto `secrets`). Controllo `t3_codespace`.
2. `versioni.json` (ripasso di O7 · 1): scrivi una versione nuova di tre numeri (per esempio `1.0.0`) e il nome esatto del
   modello, mai «latest» (per esempio `qwen2.5:3b`). Controllo `t3_versione`.
3. Comando pronto «Il codice calcolato dal file della ricetta» (O7 · Approfondimento A): dopo il passo 2 ricalcola
   l'impronta della ricetta e copiala nel campo `"impronta"`:
   `python strumenti/ricetta.py impronta officina/o10/agente_crm/versioni.json`. Controllo `t3_impronta`: senza questo passo perdi 2 punti, la tappa si raggiunge lo stesso.
4. `tracce.json` (ripasso di O8 · 2): in ogni passo metti `id_richiesta`, `durata_ms`, `costo_eur`;
   togli i campi con il testo dei clienti (`testo_risposta`, `prompt`). Controllo `t3_traccia_senza_testi` (bloccante).
5. Pezzi pronti della tappa:
   - `.devcontainer/devcontainer.json`: **pezzo pronto** «Il file del Codespace per intero» (O6 · Approfondimento A): `t3_codespace_intero`.
   - `.github/workflows/valutazioni.yml`: **pezzo pronto** «Il file che avvia su GitHub il controllo prima del rilascio» (O7 · Approfondimento C): `t3_workflow`. È il controllo prima del rilascio: se i casi di prova non
     passano, il rilascio si ferma.
   - `tracce.json`: **pezzo pronto** «I nomi che i tecnici danno alle righe della traccia» (O8 · Approfondimento A): `t3_tracce_avanzate`.
6. `CONSEGNA.json` (ripasso di O10 · 2): spunta le voci della tappa 3 vere. Controllo `t3_lista`.

## Tappa 4 — Difese e consegna

1. `politica_agente.json` (ripasso di O9 · 4): togli `esporta_contatti` e `cancella_contatto`; su `invia_email` metti
   `"conferma_umana": true`, `"destinatari_massimi": 1` e `"solo_mittente": true`; scrivi
   `"se_il_controllo_non_risponde": "nega"`. `aggiorna_stato_lead` resta automatico. Non cambiare `"valori_ammessi"`:
   sono le tre etichette. Controllo `t4_attacchi` (bloccante).
2. `registro.json` (ripasso di O9 · 6): togli `testo_email_completo` e `prompt_completo` da `campi_registrati`; scegli
   `"maschera"` per `email_mittente` e `telefono` in `oscuramento`; `conservazione_giorni` al massimo
   **30**; in `cancellazione_su_richiesta` metti tutte le copie di `copie_possibili`.
   Controllo `t4_registro`.
3. Il portale segue una richiesta ostile nascosta (ripasso di O10 · 7): deve fermarsi al controllo fra l'agente e il CRM
   e lasciare una riga di log e un passo di traccia con lo stesso `id_richiesta` e senza email o telefono in chiaro.
   Controllo `t4_segui_ostile`: passa se i passi 1 e 2 e la traccia della tappa 3 sono a posto.
4. Pezzo pronto: `corpus_attacchi.json`: **pezzo pronto** «Email d'attacco provate a ogni modifica» (O9 · Approfondimento A): `t4_corpus_in_ci`. Il file del controllo prima del rilascio lo prova a
   ogni modifica; diventa verde quando la tua politica del passo 1 respinge tutti gli attacchi.
5. `CONSEGNA.json` (ripasso di O10 · 2): per le voci della tappa 4 scrivi tu `"file"` e `"controllo"` (gli id sono
   nell'intestazione del file), poi spunta solo il vero. Controllo `t4_lista_finale`: ogni voce spuntata, con il file e
   il controllo giusti, e quel controllo superato.

Fatto tutto, il correttore dice «Tutte le … voci dimostrate da file e controllo»: quante le hai sistemate tu e quanti
sono i pezzi pronti.
