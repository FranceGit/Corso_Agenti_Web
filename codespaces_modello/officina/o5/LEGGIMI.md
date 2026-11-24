# O5 — L'assistente su modelli gratuiti (esercizio 11)

Questo esercizio è un **approfondimento facoltativo**: il modulo O5 si supera con le schede e con l'esercizio guidato
del portale. Qui lavori nel Codespace, sul file vero.

Tutti i comandi si scrivono nel **terminale del Codespace**, restando nella cartella in cui il terminale si apre
(quella che contiene le cartelle `assistente` e `officina`).

## I file di questo esercizio

| File (percorso dalla cartella di partenza) | Che cos'è | Lo modifichi? |
|---|---|---|
| `officina/o5/assistente.json` | la configurazione dell'assistente da sistemare | sì |
| `officina/o5/schema_qualifica.json` | lo schema del giudizio su un cliente da sistemare (parte avanzata) | sì |
| `assistente/assistente.json` | la configurazione già giusta, da usare come esempio | no |
| `assistente/schema_qualifica.json` | lo schema già giusto, da usare come esempio | no |

## Parte vicina alle schede

1. **Fai una domanda all'assistente.** Scrivi:

       python -m assistente "ciao"

   Deve comparire una riga che comincia con `[finto]`: ha risposto il backend finto, senza rete e senza chiave.

2. **Prova la tua configurazione così com'è.** Scrivi:

       python -m assistente --config officina/o5/assistente.json "ciao"

   Deve comparire `ERRORE:` seguito dall'elenco dei problemi del file. È giusto così: sono le cose da sistemare.

3. **Sistema `officina/o5/assistente.json`.** Aprilo dall'elenco dei file a sinistra e cambia quattro cose:
   1. il campo `backend` deve valere `"finto"` (nel repo resta sempre il backend finto);
   2. togli la riga `api_key`, che contiene la chiave: per Groq resta solo `"variabile_chiave": "GROQ_API_KEY"`,
      cioè il nome;
   3. nel campo `modello` della sezione `groq` scrivi un modello del piano gratuito: l'elenco è nel campo
      `modelli_free`, poche righe sotto nello stesso file;
   4. scrivi un perché per ogni scelta che l'elenco dei problemi nomina, nei campi che cominciano con `_why`.

4. **Riprova.** Ripeti il comando del passo 2. L'elenco dei problemi si accorcia: restano solo quelli che nominano
   `ciclo_strumenti`, che sistemi nella parte avanzata (passo 10). Se ti fermi qui, va bene.

5. **(Solo se hai una chiave di Groq)** Metti la chiave in un segreto del Codespace di nome `GROQ_API_KEY`, riapri il
   Codespace e scrivi:

       ASSISTENTE_BACKEND=groq python -m assistente "ciao"

   Deve comparire una riga che comincia con `[groq]`. Senza chiave compare `ERRORE:` con le istruzioni: è un errore
   parlante, non un guasto del corso.

## Parte avanzata

6. **Guarda un output giusto e uno sbagliato.** Scrivi, uno alla volta:

       python -m assistente --qualifica "Sara Conti"
       python -m assistente --qualifica "Marco Ruggeri"

   Il primo mostra tre campi: `categoria`, `punteggio`, `motivo`. Il secondo si ferma con `ERRORE:` e nomina il
   campo sbagliato (`punteggio`: il backend finto risponde apposta «alto» al posto di un numero).

7. **Prova il tuo schema così com'è.** Scrivi:

       python -m assistente --qualifica "Marco Ruggeri" --schema officina/o5/schema_qualifica.json

   Stavolta nessun errore: compare l'output con `"punteggio": "alto"`. Lo schema di partenza lascia passare un
   output sbagliato: è il difetto da correggere.

8. **Sistema `officina/o5/schema_qualifica.json`.** Deve dire: `categoria` è una fra `caldo`, `tiepido`, `freddo`;
   `punteggio` è un numero intero da 0 a 100; `motivo` è un testo breve; i tre campi sono obbligatori; non sono ammessi
   campi in più. Usa `assistente/schema_qualifica.json` come esempio.

9. **Riprova il tuo schema.** Ripeti il comando del passo 7. Ora deve comparire lo stesso `ERRORE:` del passo 6.
   Con il backend finto gli output sono fissi: tre giusti (Sara Conti, Elena Vitale, Noemi Galbiati) e tre sbagliati
   (Marco Ruggeri, Pietro Gatti, Nadia Russo). Uno schema giusto lascia passare i primi tre e ferma gli altri tre.

10. **Completa la sezione `ciclo_strumenti` di `officina/o5/assistente.json`:** il numero massimo di giri
    (`max_giri`), gli strumenti che chiedono conferma (`strumenti_con_conferma`, deve esserci `invia_email`), i
    secondi di cache delle letture (`cache_secondi_letture`), le richieste al minuto (`richieste_al_minuto`). Ognuno
    con il suo perché. Poi ripeti il comando del passo 2: ora deve comparire una riga che comincia con `[finto]`.

11. **Guarda un ciclo intero**, con la configurazione di esempio. Scrivi:

        python -m assistente --ciclo "Scrivi a Marco Ruggeri"

    L'assistente chiede `Confermi? [s/N]` prima di mandare l'email (è simulata: non parte niente). Scrivi `s` e premi
    Invio: l'ultima riga comincia con `[finto]` e finisce con `(4 giri)`.

## Per finire

12. Nel portale, pagina «Esercizi», esercizio 11: rispondi alle scelte e premi «Verifica».

Modello di Groq, limiti del piano gratuito e data dell'ultima lettura stanno in `assistente/assistente.json`,
sezione `groq`: cambiano nel tempo, il programma li legge da lì.
