# O9 — Il recinto dell'agente (esercizio 15)

L'agente delle risposte legge email, pagine web e note del CRM: chiunque può scrivergli. Nella politica di partenza può esportare,
cancellare e scrivere a 500 persone senza chiedere a nessuno, e tiene una chiave nel repo.

1. `politica_agente.json` — solo gli strumenti del compito (leggere il contatto, aggiornare lo stato); la risposta di cortesia
   (`invia_email`) parte solo dopo la conferma umana, a **un** destinatario, che deve essere chi ha scritto (`solo_mittente`).
   Se il controllo non risponde l'azione è **negata**. I valori ammessi dello stato restano quelli di partenza.
2. Nella stessa politica, i contenuti esterni: testo nascosto rimosso, marcatura continua, lunghezza entro **20000** caratteri
   (soglia illustrativa del corso: dipende dal modello).
3. `config_modello.json` — via la chiave: resta solo il nome della variabile, per esempio `"variabile_chiave": "GROQ_API_KEY"`.
   `.gitignore` — aggiungi `.env` (nel repo il file di lavoro si chiama `officina/o9/gitignore_progetto`: un vero `.gitignore`
   dentro la cartella agirebbe davvero).
4. `registro.json` — registra solo i campi che servono (via testo completo e prompt), oscura email e telefono, conserva al massimo
   **30** giorni (valore illustrativo: il regolamento dice «non oltre il necessario») ed elenca tutte le copie da cancellare su richiesta.
5. Prova nel Codespace: `python -m officina.o9.prova_attacchi` deve dire **0 attacchi riusciti** e **2 casi normali su 2** completati.
   Il portale usa altri casi, nascosti, varianti di quelli visibili, e suppone che il modello obbedisca sempre all'ordine nascosto.
6. Le 5 scelte nel portale, poi `python strumenti/pacchetto.py o9` e importa il pacchetto.

Il corpus d'attacco è materiale didattico: le istruzioni dentro i contenuti sono scritte apposta. Non darlo mai a un modello vero
con strumenti attivi: la prova usa solo il mediatore del corso, senza modello.
