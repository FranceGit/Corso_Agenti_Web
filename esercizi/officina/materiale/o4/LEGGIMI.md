# O4 — MCP in pratica

Scrivi `mcp.json` (configurazione del client MCP) per tre server di riferimento: filesystem, fetch, memory.
Regola del recinto: il server filesystem vede SOLO la cartella `officina/o4/dati` del repo
(in Codespaces: `/workspaces/<nome-del-repo>/officina/o4/dati`), la memoria vive in un file `.jsonl` dentro il repo
(`officina/o4/memoria/memoria.jsonl`, percorso assoluto), fetch resta con le protezioni predefinite.
Versioni dei pacchetti fissate: `@modelcontextprotocol/server-filesystem@<versione>` per npx (la versione la trovi
con `npm view @modelcontextprotocol/server-filesystem version`) e `mcp-server-fetch==<versione>` per uvx.

## Il server MCP del CRM (PO4.3-PO4.4)

`server_crm.json` e' la configurazione del server MCP del CRM dell'Officina; `server_crm.py` e' il server di
riferimento (SDK Python ufficiale v2, `MCPServer`): legge solo il file, valida gli argomenti prima di eseguire e
restituisce un risultato con `isError` se sono storti. Il correttore dell'esercizio 10 non lo avvia.

Sintesi scritta per il corso (non e' un estratto: specifica MCP revisione 2026-07-28, documentazione dei server
e dell'SDK, consultate il 20/11/2026; licenza della documentazione nel file LICENZA_mcp.txt):

- Ogni strumento dichiara `inputSchema` (JSON Schema degli argomenti) e puo' dichiarare `outputSchema`: allora il
  risultato porta anche `structuredContent`, che il client puo' controllare.
- Ogni strumento ha una `description` non vuota: e' il testo da cui il modello capisce quando usarlo. Senza,
  `server_crm.py` non parte (e il correttore toglie i punti del controllo «Ogni strumento dice che cosa fa»).
- Le annotazioni (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) sono indizi per il client,
  non garanzie: devono dire il vero. Uno strumento che scrive non e' «in sola lettura».
- Errore di uno strumento (argomenti o dati sbagliati): un risultato con `isError` e un messaggio utile al modello.
  Strumento sconosciuto: errore di protocollo.
- stdio: il client avvia il server come sottoprocesso; stdout porta solo messaggi MCP, i log vanno su stderr.
- HTTP (Streamable HTTP): in locale si ascolta su 127.0.0.1, si controlla l'intestazione Origin, e si chiede un
  token. Il token si legge da una variabile d'ambiente: nel file c'e' solo il suo NOME (`variabile_token`).
  Un token emesso per un altro servizio si rifiuta (401) e non si inoltra.
- Ambiti: all'inizio il minimo (`crm:leggi`); quelli che scrivono (`crm:scrivi`) si chiedono quando servono.

## Le date di crea_appuntamento

- Formato: ISO 8601, data e ora separate da `T`.
- Con il fuso: `2026-12-01T10:00:00+01:00` (le 10 a Roma d'inverno). Il server la confronta cosi' com'e'.
- Senza il fuso: `2026-12-01T10:00:00`. Il server la legge come ora LOCALE della macchina su cui gira: in
  Codespaces di solito e' UTC, quindi le 10 di Codespaces sono le 11 a Roma d'inverno. Se l'ora conta, scrivi il fuso.
- Una data nel passato (o adesso) non crea niente: il server risponde con `isError` e un messaggio che dice di usare
  una data futura in ISO 8601. Lo stesso per una data illeggibile (es. `01/12/2026`).

Prova in Codespaces (dalla radice del repo; serve una volta `pip install mcp==2.3.0`):

    python -m officina.o4.server_crm --config officina/o4/server_crm.json
    CRM_MCP_TOKEN=... python -m officina.o4.server_crm --config officina/o4/server_crm.json --transport streamable-http

Con il file di partenza il server non parte: dice quale strumento non dovrebbe esporre.
