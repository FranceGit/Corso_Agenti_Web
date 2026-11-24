# O7 — Rilasciare senza regressioni (esercizio 13, approfondimento facoltativo)

La ricetta nuova dell'agente delle risposte è pronta. Prima di darla ai lead, metti in sicurezza tre file nella cartella
`officina/o7/` del Codespace: `ricetta.json`, `valuta_agente.yml` e `rilascio.json`. Gli altri file si leggono e basta.
Ogni passo dice dove sta il file, che cosa scrivere e che cosa deve comparire. Le schede di O7 da tenere a portata di mano:
nucleo O7 · 1-7 e gli approfondimenti A-D.

## Parte 1 — La ricetta (`officina/o7/ricetta.json`)

1. Riga `"modello"`: oggi c'è `qwen2.5:latest`, un nome generico che il fornitore sposta quando vuole. Scrivi un nome esatto
   (famiglia e taglia), per esempio `qwen2.5:3b`.
2. Riga `"temperatura"`: scrivi `0`. La linea di base è misurata a temperatura 0: confrontarsi a 0.7 vorrebbe dire confrontare sorprese.
3. Riga `"groq_api_key"`: toglila tutta. La chiave non sta nella ricetta: arriva da una variabile d'ambiente
   (`"variabile_chiave": "GROQ_API_KEY"` nomina la variabile, mai il valore).
4. Riga `"versione"`: leggi `officina/o7/istruzioni_differenza.md`. Le istruzioni nuove aggiungono un campo facoltativo alla
   risposta e i campi di prima restano. Chi legge la risposta deve cambiare qualcosa? No, ma è una modifica grande:
   sale la cifra di mezzo. Scrivi il numero nuovo (le cifre a destra tornano a 0).
5. Riga `"impronta"`, per ultima: nel terminale avvia
   `python strumenti/ricetta.py impronta officina/o7/ricetta.json` e copia il codice che compare al posto di quello vecchio.
   L'impronta copre la ricetta (senza il campo stesso) **e** il testo di `istruzioni/risposte_lead.md`: se dopo cambi
   un'altra riga, rifai questo passo.
6. Controllo: `python strumenti/ricetta.py verifica officina/o7/ricetta.json` deve rispondere con il codice di esito 0.

## Parte 2 — Il controllo prima del rilascio (`officina/o7/valuta_agente.yml`)

Nel repo vero questo file starebbe in `.github/workflows/`: è il file del controllo su GitHub (scheda O7 · Approfondimento C).

7. Sotto `on:`, in `push` **e** in `pull_request`, il filtro `paths` deve far partire il controllo anche quando cambiano
   ricetta, istruzioni e casi: aggiungi `"officina/o7/ricetta.json"`, `"officina/o7/istruzioni/**"` e
   `"officina/o7/valutazione/**"` accanto a `"**.py"`.
8. Nel job `valuta`:
   - sotto `env:` scrivi `ASSISTENTE_BACKEND: finto` e togli la riga con `secrets.GROQ_API_KEY`: con il backend finto
     non serve nessuna chiave e l'esito è lo stesso a ogni modifica;
   - togli `continue-on-error: true` dal passo dei casi: il job deve poter fallire davvero;
   - aggiungi `timeout-minutes: 10` (il tempo massimo: un job bloccato non consuma i minuti del mese).
9. Nel job `rilascia` aggiungi `needs: valuta`: il rilascio aspetta i casi di prova e non parte se falliscono.
10. Prova i casi di prova nel terminale: `python strumenti/valuta.py officina/o7/ricetta.json`. La risposta ha una riga per
    caso (`OK` o `NO` con il motivo) e l'ultima riga dice `PASSA` o `NON PASSA`, con il codice di esito (0 passa, 1 non passa,
    2 errore se non c'è nessun caso). La scheda O7 · 4 mostra una versione semplificata della stessa risposta.

## Parte 3 — Il canarino (`officina/o7/rilascio.json`)

Nel file i campi hanno nomi tecnici: `stabile` è la ricetta in uso, `candidata` la ricetta nuova, `quota_candidata` la quota.

11. `"stabile"`: scrivi `1.3.0`, la ricetta in uso. È il posto dove tornare: se dice lo stesso numero della nuova, il
    ritorno indietro non porta da nessuna parte.
12. `"candidata"`: scrivi il numero della ricetta nuova, lo stesso del passo 4.
13. `"quota_candidata"`: si parte da pochi lead, al massimo 10 su 100. `"assegnazione"`: `"per_lead"` (stesso lead, stessa
    ricetta). `"gradini"`: per esempio `[5, 25, 50, 100]`.
14. Aggiungi `"criteri_arresto"` con `tasso_errori_max`, `costo_medio_max_rapporto` e `passi_medi_max` (valori d'esempio scelti da
    te, scritti prima di partire).
15. Prova: `python strumenti/canarino.py officina/o7/rilascio.json officina/o7/registro_richieste.jsonl` rigioca un registro di
    richieste d'esempio e dice se il rilascio si ferma e perché.

## Consegna

16. Rispondi alle 5 scelte nel portale, poi avvia `python strumenti/pacchetto.py o7` e importa il pacchetto.

Il portale legge i file come testo: nessun controllo su GitHub viene eseguito. Facoltativo e non valutato: copiare il file in
`.github/workflows/` del proprio repo e vedere il controllo verde o rosso su GitHub (nei repo privati consuma i minuti del mese).
Il materiale condiviso con gli anelli O8 e O10 (`istruzioni/risposte_lead.md`, `valutazione/casi.jsonl`) usa ancora le etichette
in inglese del CRM di prima («Interested», «Not Interested», «Needs Follow-up»): nelle schede si chiamano interested,
not interested e call back.
