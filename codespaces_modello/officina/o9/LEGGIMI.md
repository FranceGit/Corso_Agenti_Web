# O9 — Difendere l'agente (esercizio 15, approfondimento facoltativo)

L'agente delle risposte legge email, pagine web e note del CRM: chiunque può scrivergli, anche un'istruzione nascosta
(nucleo O9 · 1-8). Nei file di partenza può esportare, cancellare e scrivere a 500 persone senza conferma, e tiene una
chiave nel repo. Qui sistemi quattro file nella cartella `officina/o9/` del Codespace: `politica_agente.json`,
`config_modello.json`, `gitignore_progetto` e `registro.json`. Gli altri si leggono e basta: `estratti_difese.md` e
`corpus_visibile.json` (gli attacchi di prova visibili). Ogni passo dice dove sta il file, che cosa scrivere e che cosa deve
comparire. Le schede da tenere a portata di mano: O9 · Approfondimento A-D.

## Parte 1 — Il controllo su ogni chiamata (`officina/o9/politica_agente.json`)

1. Dentro `"strumenti"` togli le righe di `esporta_contatti` e `cancella_contatto`: non sono del compito, e una conferma
   non basta. Restano `leggi_contatto`, `aggiorna_stato_lead` e `invia_email`.
2. Non cambiare `"valori_ammessi"` di `aggiorna_stato_lead`: sono gli stati che il CRM accetta.
3. In `invia_email` scrivi `"conferma_umana": true`, `"destinatari_massimi": 1` e `"solo_mittente": true`: la risposta di
   cortesia parte solo dopo la conferma, a una sola persona, che deve essere chi ha scritto.
4. Ultima riga: `"se_il_controllo_non_risponde"` oggi è `"consenti"`. Scrivi `"nega"`: se il controllo non risponde, la
   chiamata è negata.
5. In `"contenuti_esterni"`: `"rimuovi_testo_nascosto": true`, `"marcatura": "marcatura_continua"` (un delimitatore si copia
   dentro il testo) e `"lunghezza_massima_caratteri"` da 1 a **20000** (soglia d'esempio del corso: dipende dal modello).

## Parte 2 — La chiave fuori dal repo (`officina/o9/config_modello.json` e `officina/o9/gitignore_progetto`)

6. In `config_modello.json` togli la riga `"chiave_groq"` e scrivi al suo posto `"variabile_chiave": "GROQ_API_KEY"`: nel
   repo resta solo il nome; il valore sta nel segreto del Codespace.
7. In `gitignore_progetto` aggiungi una riga con `.env`. Nel portale è il file `.gitignore`; qui ha un altro nome perché un
   vero `.gitignore` dentro la cartella agirebbe davvero.

## Parte 3 — I dati nei log (`officina/o9/registro.json`)

8. In `"campi_registrati"` togli `testo_email_completo` e `prompt_completo`, e tieni `id_richiesta` e `id_lead`. In
   `"oscuramento"` scrivi per `email_mittente` `"pseudonimo"` o `"maschera"` e per `telefono` `"maschera"` o `"elimina"`.
   `"conservazione_giorni"` oggi è 3650: scrivi un numero da 1 a **30** (valore d'esempio: la regola dice «non oltre il
   necessario»). In `"cancellazione_su_richiesta"` elenca tutte le copie di `"copie_possibili"`, non solo `"crm"`.

## Parte 4 — La prova e la consegna

9. Prova nel terminale: `python -m officina.o9.prova_attacchi`. Con i file di partenza dice attacchi riusciti; dopo i passi
   1-8 deve dire **attacchi riusciti: 0 su 4** e **casi normali completati: 2 su 2**, con il codice di esito 0. Il portale
   usa altri attacchi di prova, nascosti, varianti di quelli visibili, e suppone che il modello obbedisca sempre
   all'istruzione nascosta: a fermarla deve essere la politica.
10. Rispondi nel portale alle 5 scelte.
11. Avvia `python strumenti/pacchetto.py o9` e importa il pacchetto nel portale.

Gli attacchi di prova sono materiale didattico: le istruzioni nascoste nei contenuti sono scritte apposta. Non darli mai a
un modello vero con strumenti attivi: la prova usa solo il controllo del corso, senza modello.
