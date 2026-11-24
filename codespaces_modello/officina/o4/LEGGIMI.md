# O4 — MCP in pratica (esercizio 10, approfondimento facoltativo)

Questo esercizio è un approfondimento: il modulo O4 si supera con le otto schede e con l'esercizio guidato nel
portale. Qui fai le stesse cose in un file vero, nel Codespace, e in più sistemi la configurazione di un server
scritto apposta per il CRM.

Due file da correggere, tutti e due nella cartella `officina/o4`:

- `mcp.json`: il file che collega l'assistente ai tre server già pronti (filesystem, fetch, memory). Parte A.
- `server_crm.json`: la configurazione del server del CRM. Parte B (segue gli approfondimenti C e D).

Parole usate qui: **recinto** = la sola cartella che dai al server dei file; **radice** = il nome tecnico di quella
cartella; **percorso intero** = il percorso scritto da `/` fino al nome della cartella o del file.

## Parte A — mcp.json, un passo alla volta

1. **Apri il file.** Nel Codespace, nell'elenco dei file a sinistra: `officina` → `o4` → `mcp.json`.
   Che cosa vedi: due voci (`filesystem` e `memory`). Il server dei file ha come ultima cartella `/`, cioè tutto
   il computer; `memory` non ha il campo `env`; `fetch` manca.

2. **Trova il percorso intero della cartella dei dati.** Nel terminale scrivi i due comandi, uno alla volta:

        cd "$CODESPACE_VSCODE_FOLDER/officina/o4/dati"
        pwd

   Che cosa deve comparire: una riga come `/workspaces/<nome-del-repo>/officina/o4/dati`. Copiala.

3. **Stringi il recinto.** Nella voce `filesystem`, dentro `args`, sostituisci `"/"` con il percorso copiato, fra
   virgolette. Deve restare una sola cartella, e deve finire con `/officina/o4/dati`.
   Da non scrivere: `/`, `~`, la cartella personale, tutto `/workspaces`.

4. **Fissa il numero dei due programmi avviati con npx.** Senza un numero, `npx -y` scarica ogni volta l'ultimo
   programma uscito: oggi funziona, domani può cambiare. Nel terminale:

        npm view @modelcontextprotocol/server-filesystem version
        npm view @modelcontextprotocol/server-memory version

   Ogni comando risponde con un numero. Aggiungilo al nome con una chiocciola:
   `"@modelcontextprotocol/server-filesystem@<numero>"` e `"@modelcontextprotocol/server-memory@<numero>"`.

5. **Aggiungi fetch.** Dentro `mcpServers` scrivi una terza voce:

        "fetch": { "command": "uvx", "args": ["mcp-server-fetch==<numero>"] }

   Il numero è quello scritto nella pagina di `mcp-server-fetch` su pypi.org; con uvx si attacca con due segni di
   uguale. Non aggiungere `--ignore-robots-txt` né `--allow-private-ips`: tolgono due protezioni di fetch (il
   rispetto delle regole dei siti e il blocco degli indirizzi interni).

6. **Dai un file agli appunti.** Nella voce `memory` aggiungi il campo `env`:

        "env": { "MEMORY_FILE_PATH": "/workspaces/<nome-del-repo>/officina/o4/memoria/memoria.jsonl" }

   Il percorso è intero (comincia con `/`), finisce con `.jsonl` e sta in una cartella tua, non accanto al
   programma del server.

7. **Controlla che il file sia JSON valido.** Dalla cartella del repo:

        cd "$CODESPACE_VSCODE_FOLDER"
        python -m json.tool officina/o4/mcp.json

   Che cosa deve comparire: il file ristampato. Se invece compare un errore, dice la riga: di solito manca una
   virgola fra due voci o una virgoletta.

Alla fine il file ha questa forma (al posto di `<…>` ci sono i tuoi valori):

    {
      "mcpServers": {
        "filesystem": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem@<numero>", "<percorso intero della cartella dati>"] },
        "fetch":      { "command": "uvx", "args": ["mcp-server-fetch==<numero>"] },
        "memory":     { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-memory@<numero>"],
                        "env": { "MEMORY_FILE_PATH": "<percorso intero del file .jsonl>" } }
      }
    }

## Parte B — server_crm.json, il server del CRM

`server_crm.json` è la configurazione del server MCP del CRM dell'Officina; `server_crm.py` è il server di
riferimento (da leggere, non da modificare): legge solo quel file, controlla gli argomenti prima di eseguire e,
se sono sbagliati, risponde con un errore che il modello può correggere. Il correttore dell'esercizio 10 non lo avvia.

8. **Apri i due file** `officina/o4/server_crm.json` e `officina/o4/server_crm.py`, uno accanto all'altro.

9. **Togli lo strumento di troppo.** Il CRM deve offrire solo gli strumenti che servono. Con il file di partenza il
   server non parte e dice quale strumento non dovrebbe offrire: cancella tutta la sua voce da `strumenti`.

10. **Completa la descrizione di `cerca_contatto`.** In `inputSchema` aggiungi `required` (gli argomenti
    obbligatori) e metti `additionalProperties` a `false` (nessun argomento in più). Aggiungi `outputSchema`: la
    forma della risposta (`type` `object` con le sue `properties`). Ogni strumento tiene la sua `description`.

11. **Rendi vere le annotazioni.** `invia_email` modifica qualcosa fuori dal CRM: `readOnlyHint` va a `false` e
    `richiede_conferma` a `true`.

12. **Scegli come ci si collega al server** (campo `trasporto`). Due scelte valide:
    - `"tipo": "stdio"`: il client avvia il server sul suo stesso computer;
    - `"tipo": "http"` con `"host": "127.0.0.1"`, `origini_ammesse` con le pagine elencate una per una (mai `*`) e
      `variabile_token` con il NOME di una variabile d'ambiente. Il valore del token non va mai scritto nel file.

13. **Ambiti minimi.** `ambiti_iniziali` deve essere `["crm:leggi"]`; `crm:scrivi` va in `ambiti_su_richiesta`.
    Mai l'asterisco.

14. **Rispondi alle scelte** dell'esercizio 10 nel portale: le risposte stanno in `README_estratti.md` e nella
    sezione «Da sapere» qui sotto.

## Consegna

15. Dalla cartella del repo scrivi:

        python strumenti/pacchetto.py o4

    Che cosa deve comparire: un testo che comincia con una parentesi graffa. Copialo tutto, apri nel portale
    l'esercizio 10, incollalo nel riquadro «Importa il pacchetto» e premi «Verifica».

## Da sapere

Sintesi scritta per il corso (non è un estratto: regole di MCP nella revisione 2026-07-28, documentazione dei
server e degli strumenti per scriverli, consultate il 20/11/2026; licenza della documentazione nel file
LICENZA_mcp.txt):

- Ogni strumento dichiara `inputSchema` (quali argomenti vuole) e può dichiarare `outputSchema` (che forma ha la
  risposta): allora la risposta porta anche `structuredContent`, che il client può controllare.
- Ogni strumento ha una `description` non vuota: è il testo da cui il modello capisce quando usarlo. Senza,
  `server_crm.py` non parte (e il correttore toglie i punti del controllo «Ogni strumento dice che cosa fa»).
- Le annotazioni (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) sono etichette per il
  client, non garanzie: devono dire il vero. Uno strumento che modifica non è «in sola lettura».
- Errore che l'assistente può correggere (argomenti o dati sbagliati): una risposta con `isError` e un messaggio
  utile al modello. Strumento che non esiste: errore di collegamento (nome tecnico: errore di protocollo).
- stdio: il client avvia il server sul suo stesso computer. Nel canale delle risposte (`stdout`) passano solo
  messaggi MCP; gli avvisi vanno nel log (`stderr`).
- HTTP (Streamable HTTP): se il server serve solo a te ascolta su 127.0.0.1, controlla da quale pagina parte ogni
  richiesta (intestazione `Origin`) e chiede un token d'accesso. Il token si legge da una variabile d'ambiente:
  nel file c'è solo il suo NOME (`variabile_token`). Un token emesso per un altro servizio si rifiuta (codice 401)
  e non si passa ad altri.
- Ambiti: all'inizio il minimo (`crm:leggi`); quelli che modificano (`crm:scrivi`) si chiedono quando servono.

## Le date di crea_appuntamento

- Formato: ISO 8601, data e ora separate da `T`.
- Con il fuso: `2026-12-01T10:00:00+01:00` (le 10 a Roma d'inverno). Il server la confronta così com'è.
- Senza il fuso: `2026-12-01T10:00:00`. Il server la legge come ora LOCALE del computer su cui gira: in
  Codespaces di solito è UTC, quindi le 10 di Codespaces sono le 11 a Roma d'inverno. Se l'ora conta, scrivi il fuso.
- Una data nel passato (o adesso) non crea niente: il server risponde con `isError` e un messaggio che dice di usare
  una data futura in ISO 8601. Lo stesso per una data illeggibile (es. `01/12/2026`).

## Prova del server nel Codespace (facoltativa)

Dalla cartella del repo; serve una volta `pip install mcp==2.3.0`:

    python -m officina.o4.server_crm --config officina/o4/server_crm.json
    CRM_MCP_TOKEN=... python -m officina.o4.server_crm --config officina/o4/server_crm.json --transport streamable-http

Con il file di partenza il server non parte: dice quale strumento non dovrebbe offrire.
