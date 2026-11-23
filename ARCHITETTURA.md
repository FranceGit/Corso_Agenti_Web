# Architettura — Corso Agenti Web

Questo documento descrive i pezzi della piattaforma, che cosa fa ciascuno e dove finisce la sua responsabilità. Per le procedure operative vedi `MANUTENZIONE.md`; per la storia delle decisioni vedi `PROGRESSI.md`.

## 1. Il percorso di un contenuto

```
fonti (documento benchmark, lotti, traduzioni, lezioni)
   │  strumenti/estrai_corso.py, strumenti/inserisci_domande.py
   ▼
dati/*.json  ──validati da──▶  corso/modello.py  ──esporta_schema.py──▶  schema/*.schema.json
   │
   ▼
corso/catalogo.py   carica, incrocia, decide che cosa è EROGABILE (regole_domande.py)
   │
   ▼
corso/percorsi.py + corso/motore.py   percorso dello studente, quiz, salute, ripasso, aiuti
   │                 │
   │                 └── corso/stato.py   un file JSON per studente (stato_studenti/)
   ▼
corso/app.py   rotte HTTP dietro l'accesso  ──▶  webapp/ (shell)  +  /protetto/animazioni/<componente>.js
```

## 2. I pezzi e i loro confini

| Pezzo | File | Fa | Non fa |
|---|---|---|---|
| **Modello** | `corso/modello.py` (+ `migrazioni.py`) | Definisce con Pydantic corso → moduli → pillole → domande a due livelli, lezioni, knowledge graph. Valida id (`M`/`P`/`C` per il livello 1, `O`/`PO`/`CO` per il livello 2; vietato mescolarli), testi `{it, en}`, livello del corso. È l'unica fonte degli schemi JSON. | Non decide se una domanda si può servire: un dato può essere valido e non erogabile. |
| **Catalogo** | `corso/catalogo.py`, `corso/regole_domande.py` | Carica corso, knowledge graph e lezioni; li incrocia (concetti esistenti, aiuti che puntano a segmenti veri, lezioni agganciate a pillole vere); per ogni domanda decide l'erogabilità e, se no, scrive il motivo nel rapporto (`GET /api/rapporto`). | Non conosce gli studenti. |
| **Percorso** | `corso/percorsi.py` | Anelli (moduli, dall'esterno all'interno), spicchi (pillole, tutte presenti, ordine che dipende dal seme dello studente e rispetta i prerequisiti), strisce (domande, da 2 a 7 per concetto). Uno spicchio senza abbastanza domande è «in preparazione» e la carenza è dichiarata. Deterministico per seme. | Non salva nulla. |
| **Motore** | `corso/motore.py`, `corso/salute.py` | Tutte le azioni dello studente: inizio spicchio, domanda, risposta, livello 2, danno alla salute secondo il tipo di distrattore, convalescenza e debriefing, ripasso distanziato, aiuti (al secondo fallimento il segmento della lezione, al terzo la pillola), record. Le risposte corrette non escono mai prima della risposta: il client vede solo posizioni. Difese contro la memorizzazione (ripasso con un'altra domanda, nuovo tentativo con domande non viste, riscontro senza l'opzione giusta): §4 «Anti-memorizzazione». | Non parla HTTP. |
| **Stato** | `corso/stato.py` | Un file JSON per studente, nome = impronta SHA-256 dell'email, scrittura atomica. | Non contiene l'email nel nome del file. |
| **App** | `corso/app.py`, `corso/account.py`, `corso/lingua.py` | Traduce HTTP ↔ chiamate del motore; accesso stub con cookie HttpOnly; intestazioni `no-store`; serve pubblicamente solo `index.html`, `app.js`, `app.css` (al posto di `app.js` l'avviso «server vecchio» se i file sono cambiati dopo l'avvio: §4 «Server vecchio»); i moduli JS delle lezioni e della pagina esercizi solo da `/protetto/` con sessione; documentazione automatica dell'API disattivata. Carica all'avvio il blocco `presentazione` (`GET /api/presentazione`) e, con l'Officina attiva, cornice e cast (`corso/cornice.py`, `GET /api/officina/cornice`). | Non serve mai `dati/` come cartella statica. |
| **Webapp** | `webapp/app.js`, `app.css`, `index.html`, `webapp/kit_animazioni.js`, `webapp/animazioni/*.js` | Shell (mappa a bersaglio, pillola, quiz, riepilogo, bibliografia, esercizi) e canone di lettura a quattro finestre numerate condiviso (`applicaCanone`, disposizioni in `DISPOSIZIONI`; vedi §4 «Lezioni a colonne e kit»). Ogni animazione è un modulo autonomo: logica pura esportata (provata in Node) + `monta`, nessun import, nessuna stringa visibile nel JS (i testi stanno nel JSON della lezione), CSS prefissato `.lz-<componente>`, deterministico (niente `Math.random` né date). | Le animazioni non chiamano il server. |
| **Esercizi** | `esercizi/` | Laboratorio (CRM SQLite per studente, posta locale o Mailpit, modello finto o Ollama dietro un registro), contratto dell'esercizio, correttore puro con verbale JSON e impronte, ricorrezione identica. Montati su `/api/esercizi` (1-6) e `/api/officina/esercizi` (7-16). La preparazione del CRM di uno studente è sotto lock (`_blocco_preparazione` in `esercizi/motore/esecutore.py`: due richieste insieme non creano lo stesso file). La chiave di correzione e i dati nascosti non escono mai dal server. | Non toccano lo stato del corso. |

Configurazione: `corso/config.py` legge `config/piattaforma.json` con accesso stretto (una chiave mancante è un errore che la nomina). Errori: `corso/errori.py` (ogni errore dice che cosa manca e dove).

## 3. File generati e file di origine

Principio: **un file generato non si modifica a mano.** Si corregge la fonte e si rigenera. Una modifica manuale a un file generato sparisce alla rigenerazione successiva o rompe un controllo d'impronta.

| File | Tipo | Fonte | Strumento |
|---|---|---|---|
| `dati/corso_v1.json` — moduli, pillole (obiettivo, scaletta, progetto dell'animazione) | **generato** | `F:\A\CD\Game_Development\000_PROGETTO\CORSO_BENCHMARK_STRUTTURA.md` (italiano) + `strumenti/traduzioni_en_pillole.json` e `strumenti/titoli_en.json` (inglese) | `strumenti/estrai_corso.py` |
| `dati/knowledge_graph.json` | **generato** | documento benchmark (sezione 4.3 per i pesi) + `titoli_en.json` | `estrai_corso.py` |
| `dati/corso_v1.json` — domande d'autore (`origine: "autori"`, id `DA…`) | **generato** | `strumenti/domande_autori/lotto_m*.json` | `strumenti/inserisci_domande.py` |
| `dati/corso_v1.json` — 120 domande benchmark (id `D…`) | **eccezione dichiarata** | vivono nel JSON (inglese, classificazione dei distrattori, glossario, opzioni aggiunte con la regola delle bande esistono solo lì); il documento benchmark ne resta l'origine storica | `estrai_corso.py` le **conserva** e controlla l'impronta (id, testo italiano delle due domande, corretta, tipo del livello 2): se il documento è cambiato su una domanda si ferma e la nomina |
| `dati/officina/corso_officina.json` — domande | **generato** | `strumenti/domande_autori/lotto_o*.json` | `inserisci_domande.py` (riconosce i lotti `PO…`) |
| `dati/officina/corso_officina.json` — unità, pillole, scalette; `knowledge_graph_officina.json` | origine | — (l'estrattore non li tocca: per questo il livello 2 sta in file separati) | a mano |
| `dati/officina/cornice_officina.json` (cornice: promesse, ganci, consegne, pezzi del progetto) e `dati/officina/cast_officina.json` (personaggi e nomi vietati) | origine | — (separati da `corso_officina.json`, che `inserisci_domande.py` riscrive) | a mano; validati all'avvio da `corso/cornice.py` |
| `dati/lezioni/*.json`, `dati/officina/lezioni/*.json` (40 per l'Officina; comprese le 11 domande delle lezioni del dimostratore `ciclo_agente` e `strumenti_agente`) | origine | — | a mano |
| `dati/fabbisogno_strisce.json` | **generato** | corso + lezioni | `strumenti/fabbisogno_strisce.py` |
| `schema/*.schema.json` | **generato** | `corso/modello.py` | `strumenti/esporta_schema.py` (un test confronta gli schemi su disco con il modello) |
| `codespaces_modello/` | **generato** | `strumenti/codespaces/`, `esercizi/assistente/`, `esercizi/officina/materiale/` | `strumenti/prepara_codespaces.py` (un test ne verifica l'allineamento; `--verifica` esce con 1 se non allineata) |

Come lavorano i due strumenti principali:

- **`estrai_corso.py <documento>`** rilegge il documento benchmark, toglie le marcature `[corretto — fonte verificata: …]`, applica l'inglese dalle traduzioni, valida con il modello e scrive corso e knowledge graph. Se `corso_v1.json` esiste conserva tutte le domande del JSON (benchmark verificate per impronta, d'autore senza confronto).
- **`inserisci_domande.py [--verifica] <lotti>`** costruisce una copia del corso con le domande dei lotti, carica il catalogo vero su quella copia e scrive **solo** se ogni domanda è erogabile; altrimenti stampa il motivo per ciascuna e non cambia nulla. Una domanda con lo stesso id e origine `autori` viene sostituita (un lotto si corregge e si reinserisce). Rifiuta i lotti misti fra i due livelli.

Ordine quando si toccano entrambi: prima `inserisci_domande.py`, poi `estrai_corso.py` (che conserva le domande appena inserite).

## 4. Il Livello 2 «Officina»

### Perché file separati

`dati/corso_v1.json` e `dati/knowledge_graph.json` li riscrive `estrai_corso.py` dal documento benchmark: unità, pillole e concetti dell'Officina messi lì sparirebbero alla prossima estrazione. Quindi il livello 2 ha file propri in `dati/officina/` (`"livello": 2`, unità `O1`-`O10`, pillole `PO<u>.<n>`, concetti `CO<nn>`) e uno **stato studente separato** (`stato_studenti/officina`): salute, percorso e record dell'Officina non toccano quelli del livello 1.

### Stesso meccanismo, montato due volte

- `corso/officina.py` deriva una config per il livello 2 (`config_officina`) e definisce il cancello.
- `corso/app.py` crea un secondo `Catalogo` e un secondo `Motore` e monta le stesse rotte del percorso due volte: `monta_percorso("/api", …)` e `monta_percorso("/api/officina", …)` (stato, percorso, pillole, spicchi, risposta, debriefing, rapporto, rivedi, riepilogo). Gli indirizzi del livello 1 non sono cambiati.
- `GET /api/livelli` dà alla barra laterale i due livelli, lo stato del cancello e le unità con il loro esercizio.
- Nella webapp un solo punto di instradamento (`instrada` in `app.js`): con `S.livello === 2` le API del percorso e degli esercizi vanno su `/api/officina/…`. La voce «Livello 2 · Officina» sta in fondo alla barra laterale, dopo gli 8 moduli.

### Cancello

Config `officina.*` in `config/piattaforma.json`:

- `politica_sblocco: "dopo_livello1"`: l'Officina si apre quando il percorso del livello 1 è completo o è stato completato almeno una volta (un nuovo giro non la richiude). Vale per lezioni, domande ed esercizi. Motivo: l'Officina presuppone il vocabolario di M3, M4, M7 e M8.
- `deroga_alpha: true`: aperta finché `alpha.modalita_alpha` è attiva, e la vista lo dichiara («aperta per il collaudo»). Spenta la modalità alpha, il cancello torna attivo da solo.
- A cancello chiuso le rotte rispondono con l'errore esplicito `officina_bloccata` (spicchi superati su erogabili).

### Cornice, presentazione, anti-memorizzazione e override (cantiere OFFICINA-V3, 22/11/2026)

**Cornice e cast** (`corso/cornice.py`, config `officina.file_cornice`, `officina.file_cast`, `officina.unita_progetto_finale`):

- `dati/officina/cornice_officina.json`: promessa del livello, 4-6 voci «come si lavora», e per ogni unità promessa, gancio (un problema concreto preso dal materiale), consegna («Esercizio N: …»), pezzo del progetto finale, più il gancio di ognuna delle 40 pillole. Sono testi di presentazione, non contenuti valutati. Limiti di parole in `_regole.parole_massime` (controllati da `tests/test_contenuti_officina_v3.py`).
- `dati/officina/cast_officina.json`: i personaggi di fantasia dell'Officina (`nome`, `ruolo` fra `lead_esempio`/`lead`/`collega`/`cliente`, `descrizione` IT/EN) e `nomi_vietati` (i 5 nomi originali del repo adottato). Oggi 20 personaggi; lead d'esempio: Sofia Bianchi.
- Validazione all'avvio (modelli pydantic con `extra="forbid"`), con l'Officina attiva i due file sono **obbligatori**: un file mancante, una chiave in più, un'unità o una pillola mancante, in più o fuori ordine rispetto a `corso_officina.json`, un testo IT o EN vuoto, `pezzo_progetto` nullo fuori dall'unità finale, zero o due `lead_esempio`, un nome ripetuto o un cognome condiviso da due personaggi fermano l'avvio con un `ErroreConfigurazione` che nomina l'elemento.
- Tutto ciò che si ricava dal corso **non** sta nella cornice e si calcola (mai a mano): durata delle lezioni (somma di `durata_min`), numero di unità e pillole, esercizio dell'unità (`officina.esercizi_per_unita`, un numero intero per ogni unità, controllato all'avvio), tappe del progetto finale (le pillole dell'unità `officina.unita_progetto_finale`, nell'ordine del corso), unità che alimentano ogni tappa (dai `prerequisiti`), tappa a cui contribuisce ogni unità, concetti dell'unità (nomi dal grafo nella lingua chiesta). Con i dati di oggi: tappa 1 ← O1, O2, O3; tappa 2 ← O4, O5; tappa 3 ← O6, O7, O8; tappa 4 ← O9. Un'unità non finale che non alimenta nessuna tappa è un avviso nel log (`tappa_progetto = null`), non un errore.
- Rotta `GET /api/officina/cornice?lingua=it|en`, dietro lo stesso cancello delle altre rotte `/api/officina/*` (`officina_bloccata` se chiuso; lingua sconosciuta 400; testo senza traduzione 409 `traduzione_mancante`).
- I test (non il server) controllano che ogni personaggio compaia in lezioni o domande, che in lezioni e domande un cognome del cast non stia accanto a un altro nome di battesimo, e che nessun nome vietato compaia in `dati/officina/`, `webapp/animazioni/`, `strumenti/domande_autori/`, `esercizi/officina/materiale/`, `codespaces_modello/`. Dal cantiere V4 CAST-L1 (decisione di France del 22/11/2026, «un cognome = un solo personaggio in tutto il corso») `tests/test_cast_corso.py` controlla anche il Livello 1: nelle lezioni, nelle loro animazioni, nelle domande e pillole di `dati/corso_v1.json`, nei lotti `lotto_m*`, nelle traduzioni delle pillole e nei dati, schede e generatori degli esercizi 1-6 un cognome del cast compare solo nel nome completo del suo personaggio; fonti, personaggi di solo cognome («Rossi») ed eccezioni con `_why` in `config/regola_cast_corso.json`.

**Presentazione** (`GET /api/presentazione`, dopo l'accesso, entrambi i livelli): restituisce il blocco `presentazione` di `config/piattaforma.json` senza le chiavi `_…`. All'avvio si controllano le 11 chiavi obbligatorie (`colori_anelli`, `colori_stati`, `colori_in_preparazione`, `coriandoli`, `celebrazione`, `icone_esito`, `briefing_ingresso`, `chiusura_unita`, `ponte_esercizio`, `cornice`, `danno_salute`), gli interruttori booleani (`celebrazione.su_spicchio`, `su_unita`, `su_percorso`, `danno_salute.mostra_numero`, `cornice.attiva`) e tutti i colori (anelli, stati, in preparazione, coriandoli) devono essere `#rgb` o `#rrggbb`: altrimenti il server non parte. Default = i valori che prima erano scritti in `webapp/app.js` (10 colori degli anelli, coriandoli 140 pezzi in 2600 ms, 6 icone d'esito, `briefing_ingresso.chiave_memoria_locale` = `officina_briefing_visto_v1`); interruttori `briefing_ingresso.attivo`, `cornice.attiva`, `ponte_esercizio.attivo`, `chiusura_unita.attiva` = `true`. Dal cantiere V4-REGOLE (decisioni di France del 22/11/2026): `celebrazione.su_spicchio` = `false`, `su_unita` = `true`, `su_percorso` = `true`; `danno_salute.mostra_numero` = `false` (vedi sotto). La shell non ha più colori, coriandoli o emoji nel codice (`tests_js/shell_config.mjs`).

**Anti-memorizzazione** (`corso/motore.py`, `corso/percorsi.py`; valgono per **entrambi** i livelli; un valore non ammesso è un errore all'avvio che nomina chiave e valori ammessi):

| Parametro | Default | Che cosa fa |
|---|---|---|
| `ripasso.politica_domanda` | `stesso_concetto_altra_domanda` | in ripasso torna un'altra domanda erogabile dello stesso concetto e della stessa pillola, scelta in modo riproducibile dal seme dello studente; la voce da rivedere resta la stessa (nessuna migrazione dello stato). Non sono candidate le domande ancora da fare nello spicchio in corso della stessa pillola (il ripasso non anticipa la verifica) né quelle già date come alternativa a un'altra voce dello stesso ripasso; si preferiscono le domande fuori dal tentativo corrente. Se non c'è alternativa torna la stessa domanda e la vista dice `stessa_domanda: true` (calcolato dall'assenza di candidate). `stessa_domanda` = comportamento storico |
| `percorso.nuovo_tentativo_preferisce_non_viste` | `true` | nel nuovo tentativo di uno spicchio le domande del tentativo precedente vanno in coda: si estrae prima fra le non viste, poi fra le viste solo se servono per il minimo. Deterministico per seme e tentativo |
| `domande.riscontro_dopo_errore` | `solo_perche` (decisione di France A.1.1 del 22/11/2026; prima `opzione_e_perche`) | `solo_perche` = dopo un errore l'esito non contiene `risposta_corretta` né `posizione_corretta`, solo il perché e la spiegazione della scelta; vale anche per il riepilogo dello spicchio (niente `risposta_giusta` sui livelli sbagliati o non risposti, niente `perche` sui livelli mai posti; campo `riscontro_dopo_errore` per il testo d'introduzione) e per «rivedi» (niente `posizione_corretta` sulle risposte sbagliate). `opzione_e_perche` = comportamento storico, reversibile con una riga |
| `domande.l2_dopo_l1_errata` | `true` (decisione di France A.3.3 del 22/11/2026; prima `false`, come nel benchmark) | il livello 2 si pone anche dopo un livello 1 sbagliato. Il livello 1 sbagliato resta un errore: striscia non pulita anche con il livello 2 giusto, domanda nel ripasso, fallimento contato per gli aiuti, danno del livello 1 più quello di un eventuale errore al livello 2 (anche nel ripasso, dove il danno segue `salute.danno_durante_ripasso`). L'esito del livello 1 sbagliato non contiene `perche` (darebbe la risposta del livello 2, che chiede proprio il perché): arriva nell'esito del livello 2 come `perche_livello1`. Se l'errore al livello 1 azzera la salute il livello 2 non si pone (prima il debriefing). `false` = livello 2 solo dopo un livello 1 giusto |
| `verifica_robustezza` | `semi` 200, `tentativi_massimi` 6, `quota_massima_bot_casuale` 0.01, `quota_massima_bot_memoria` 0.05, `ore_simulate_fra_tentativi` 24, `politica_sblocco_misura` `libero` | parametri del collaudo con i bot (la misura prova ogni pillola da sola: forza lo sblocco `libero` e lo dichiara nel JSON, `sblocco_misura`) |

**Collaudo con i bot**: `python strumenti/misura_gaming.py --uscita <cartella> [--semi N] [--spicchi PO1.1,PO2.2]` simula con il motore in memoria (niente server, niente file di stato) un bot casuale e un bot che ricorda le risposte giuste rivelate, su ogni spicchio dell'Officina, per ogni combinazione dei tre parametri; stampa la tabella e scrive `misura_gaming.json` (la cartella non può stare dentro `dati/`). Fra un tentativo e l'altro l'orologio simulato avanza di `verifica_robustezza.ore_simulate_fra_tentativi` ore (default 24; 0 = orologio fermo): i ripassi scaduti e le convalescenze si fanno come farebbe uno studente vero. Numeri misurati il 22/11/2026 a fine V4 INTEGRAZIONE-2, con i default attuali (livello 2 anche dopo un errore, A.3.3: `domande.l2_dopo_l1_errata` = `true`; 50 semi, 2000 simulazioni per riga, 24 ore fra i tentativi, quota di spicchi superati, 638 domande dell'Officina, 414 s, JSON in `_lavoro/rapporti/misura_gaming_integrazione2.json`); nell'ultima colonna il bot memoria misurato prima di A.3.3 (fine V4 DOMANDE-PIÙ, «—» = combinazione non riportata allora):

| Riscontro | Ripasso | Non viste | Bot casuale | Bot memoria (con A.3.3) | Bot memoria senza A.3.3 |
|---|---|---|---|---|---|
| `opzione_e_perche` | stessa domanda | no | 0,00% | 100% | 100% |
| `opzione_e_perche` | stessa domanda | sì | 0,20% | 100% | — |
| `opzione_e_perche` | altra domanda | no | 0,00% | 100% | — |
| `opzione_e_perche` | altra domanda | sì (default fino al 22/11/2026) | 0,10% | 100% | 100% |
| `solo_perche` | stessa domanda | no | 0,00% | 75,45% | 45,05% |
| `solo_perche` | stessa domanda | sì | 0,20% | 70,05% | 39,20% |
| `solo_perche` | altra domanda | no | 0,00% | 43,90% | 22,70% |
| `solo_perche` | altra domanda | sì (default dal 22/11/2026, V4-REGOLE) | 0,10% | **42,25%** | 25,10% |

**Perché i numeri sono cambiati** (cantiere V4 DOMANDE-PIÙ): le domande dell'Officina sono passate da 316 a 638, cioè da circa 4-5 per concetto ad almeno 8 (media 10); con i default il bot memoria scende dal 54,30% (misura di fine V4-REGOLE, 316 domande) al 25,10%. Lettura: chi risponde a caso non passa (al massimo 0,15%); con il riscontro di prima (`opzione_e_perche`) chi ricorda le risposte passa tutto, in circa 3 tentativi; con `solo_perche` scende al 23-45%, ancora lontano dalla soglia del 5%. Il ripasso con un'altra domanda resta la difesa che pesa di più dopo il riscontro; l'effetto delle domande non viste è piccolo e di segno variabile. **Con il livello 2 anche dopo un errore** (A.3.3, `domande.l2_dopo_l1_errata` = `true`, misura di fine V4 INTEGRAZIONE-2, stessi 50 semi, 414 s, JSON in `_lavoro/rapporti/misura_gaming_integrazione2.json`) il bot memoria **sale**: con i default 42,25% (era 25,10%); `solo_perche` 42,25-75,45%; `opzione_e_perche` sempre 100%; bot casuale 0,00-0,20%. Motivo: dopo un livello 1 sbagliato il bot risponde anche al livello 2 e, quando lo indovina, sa qual è la risposta giusta del livello 2 e al tentativo dopo la ricorda. La misura forza lo sblocco `libero` (`verifica_robustezza.politica_sblocco_misura`). Misure precedenti dello stesso giorno: 14-24% con l'orologio simulato fermo (i ripassi a scadenza non venivano mai fatti) e 50-68% con 316 domande. `tests/test_anti_gaming.py` usa 3 semi; la prova del bot memoria sotto soglia è marcata `xfail(strict=True)` finché l'obiettivo non è raggiunto (decisione di France).

**Override della config dell'Officina** (`corso/officina.py`, `config_officina`): dopo la copia della config del Livello 1 si applica `officina.override_config` (default dal 22/11/2026: `{"percorso": {"politica_sblocco": "prerequisiti", "moduli_aperti_dopo_tutti": ["O10"], "deroga_alpha_sblocco": true}}`, vedi «Sblocco per prerequisiti»), solo nelle sezioni `percorso`, `aiuti`, `ripasso`; i dizionari si fondono chiave per chiave, liste e valori semplici si sostituiscono. Tipi stretti: dove la base è un intero serve un intero (un decimale o un booleano sono errori), dove è un decimale va bene anche un intero. Le chiavi `_why…` sono ammesse e ignorate; ogni altra chiave che inizia per `_` è un errore. Una sezione non ammessa, una chiave che non esiste nella config base o un tipo diverso sono un `ErroreConfigurazione` che li nomina. Esempio provato: `{"percorso": {"politica_sblocco": "sequenziale"}}` cambia solo il Livello 2.

**Sblocco per prerequisiti** (cantiere V4-REGOLE, decisione di France A.3.2 del 22/11/2026: «unità in sequenza, tenendo conto dei progressi storicizzati in modo da non richiedere domande già superate»; `corso/motore.py`, attivo solo nell'Officina tramite `officina.override_config`):

- `percorso.politica_sblocco` ammette `libero` (Livello 1), `sequenziale` (per anelli) e `prerequisiti`; il valore si controlla alla costruzione del motore, cioè all'avvio del server.
- Con `prerequisiti` una pillola si apre quando i suoi **prerequisiti dichiarati** in `corso_officina.json` risultano superati nello **storico** dello studente. Regola scelta perché è la più semplice che i dati permettono: i prerequisiti esistono già, li hanno scritti gli autori pensando a che cosa serve prima, e quelli di PO10.x dicono già quali unità alimentano ogni tappa. In più `percorso.moduli_aperti_dopo_tutti` (Officina: `["O10"]`) fa aprire il progetto finale solo dopo tutte le pillole di O1-O9.
- **Storico**: `StatoStudente.storico_superati` e `storico_aperti` (default vuoti: gli stati salvati prima restano leggibili, nessuna migrazione). Superata = registrata nello storico, superata nel giro in corso, oppure percorso completato almeno una volta (allora erano superate tutte). «Ricomincia» copia nello storico che cosa era aperto o superato prima di azzerare il giro: le pillole già superate non vanno mai rifatte per aprire le successive. Una pillola già aperta (iniziata) o superata non si richiude mai, anche se prima del cambio era stata aperta con lo sblocco libero. Una pillola in preparazione (non erogabile) non blocca nessuno.
- Vista `GET /api/…/percorso`: per ogni spicchio `sbloccato` (aperto allo studente), `apribile` (anche per la deroga), `si_apre_dopo` (`tipo` `prerequisiti` con pillole mancanti e moduli da completare, oppure `anello`); per ogni anello `apribile`; in testa `sblocco` (`politica`, `deroga_alpha`) e `moduli` (ogni unità con `sbloccato`, `apribile`, `si_apre_dopo` = il motivo della pillola d'ingresso a cui manca meno). Lezione, verifica e «Assumi superato» di una pillola chiusa rispondono `409 pillola_bloccata`, con il motivo nel messaggio. Il prossimo spicchio proposto è sempre una pillola aperta allo studente.
- `percorso.deroga_alpha_sblocco` (Officina: `true`): con `alpha.modalita_alpha` accesa le pillole chiuse si aprono comunque per il collaudo di France, e la vista lo dichiara (`sbloccato: false`, `apribile: true`). In beta, spenta la modalità alpha, la deroga non vale più.
- Valori controllati all'avvio con un errore che li nomina: politica sconosciuta, modulo inesistente in `moduli_aperti_dopo_tutti`, lista non vuota con una politica diversa da `prerequisiti`, tutti i moduli insieme, tipi sbagliati.
- Con i dati di oggi uno studente nuovo ha aperte PO1.1, PO3.1 e PO4.1 (unità O1, O3, O4); O2 si apre dopo PO1.2, O7 dopo PO5.1 e PO5.2, O10 dopo il completamento di O1-O9.

**Prossima unità consigliata** (V4 INTEGRAZIONE-2, richiesta di France del 22/11/2026; `corso/motore.py` → `_consigliata`, config `percorso.consigliata`): la politica di sblocco resta `prerequisiti`, ma lo studente vede **una sola** pillola consigliata, con la sua unità.

- Calcolo sul server, campo `consigliata` di `GET /api/…/percorso`: `{attiva, criterio, pillola, titolo, modulo, titolo_modulo}`. È la prima pillola, secondo `criterio`, **aperta allo studente** (sblocco vero: la deroga alpha non conta), erogabile o già iniziata, e non superata nel giro in corso. `pillola` = `null` quando non resta niente o la funzione è spenta.
- `criterio`: `ordine_corso` (default: unità O1→O10, poi pillole nell'ordine dell'unità) oppure `ordine_percorso` (ordine della mappa dello studente). `attiva`: `false` nel Livello 1, `true` nell'Officina tramite `officina.override_config`. Valori controllati all'avvio.
- Con i dati di oggi l'ordine del corso è anche un ordine di sblocco valido: superando sempre la consigliata si percorrono PO1.1 … PO10.4 in ordine (provato in `tests/test_v4_integrazione_2.py`).
- Shell: riquadro «Prossima unità consigliata» sopra la legenda della mappa (`#consigliata`, pulsante «Apri PO…»), spicchio marcato (`.spicchio.consigliata`, bordo e alone che pulsa, fermo con `prefers-reduced-motion`; «consigliata» anche nell'etichetta), voce della legenda marcata con il distintivo «consigliata». Un percorso senza il campo (server di un'altra versione) dà l'avviso `consigliata_mancante`.

**Server vecchio** (V4 INTEGRAZIONE-2, dalla diagnosi V4 del 22/11/2026; `corso/app.py` → `ControlloVersione`, config `server.controllo_versione`): all'avvio il server calcola l'impronta SHA-256 dei file della shell (`index.html`, `app.js`, `app.css`) e di `altri_file` (`corso/*.py`, `config/*.json`: codice e configurazione che il server legge solo all'avvio). Quando il browser chiede `/shell/app.js` la ricalcola: se è cambiata, al posto della shell manda un piccolo modulo che scrive solo l'avviso `server_vecchio` di `config/interfaccia.json` (in tutte le lingue, perché la lingua scelta non è ancora nota), con l'intestazione `X-Corso-Server-Vecchio: 1`, e lo scrive una volta nel log del server. Così il caso «file aggiornati, server di prima ancora acceso» diventa un messaggio chiaro invece di errori sparsi. Uno schema di `altri_file` che non trova nulla o il testo mancante fermano l'avvio. Limite: protegge dai server avviati da questa versione in poi (un server di prima non ha il controllo).

**Errori HTTP nella shell** (`app.js` → `testoErrore`): ogni risposta di errore mostra metodo, indirizzo chiamato (quello vero, anche `/api/officina/…`), stato e messaggio del server (`errore_http`); il `{"detail": "Not Found"}` di FastAPI (rotta inesistente, tipico di un server vecchio) aggiunge `errore_http_rotta_assente`. Gli interruttori di presentazione (`acceso`) non rispondono più falso in silenzio: chiave mancante o valore non booleano danno un avviso che li nomina (`presentazione_mancante`, `presentazione_tipo_errato`).

**Shell del Livello 2** (`webapp/app.js`, testi in `config/interfaccia.json`, interruttori in `presentazione`):

- **Caricamento**: dopo l'accesso la shell legge `/api/presentazione` (entrambi i livelli) e, nel Livello 2, `/api/officina/cornice`, anche al cambio di lingua e di livello. Una chiave mancante produce l'avviso `presentazione_mancante`, che la nomina, e la parte che ne dipende non si disegna (per esempio, senza `colori_anelli` la mappa diventa un riquadro d'errore). Mai valori di ripiego.
- **Briefing d'ingresso** (`briefing_ingresso.attivo`): alla prima entrata nell'Officina, se la chiave `briefing_ingresso.chiave_memoria_locale` non è nel browser. Mostra titolo, promessa, durata calcolata (`briefing_durata` con minuti, unità e pillole dal server), «come si lavora», le tappe del progetto finale con le unità che le alimentano, le 10 unità con promessa ed «Esercizio N», i pulsanti «Inizia da O1» e «Vai alla mappa». Chiudendolo si scrive la chiave. Si riapre dal pulsante «Come funziona l'Officina» nella barra laterale. Se il browser blocca la memoria locale, il briefing compare a ogni entrata (dichiarato).
- **Cornice nella mappa e nella pillola** (`cornice.attiva`, funzione `corniceVisibile()`): nella legenda, per ogni unità, la promessa (al massimo 2 righe, testo intero nel `title`) e il distintivo «Esercizio N» con lo stato letto da `/api/officina/esercizi`. Il clic apre il riquadro dell'unità (promessa, gancio, consegna, pezzo del progetto, «Apri la prima pillola», pulsante dell'esercizio). Nella testata della pillola il sopratitolo è `PO2.2 · <titolo della lezione>`, il titolo è quello della pillola, e sotto c'è il gancio al posto del sottotitolo della lezione (che resta nel `title`). Spenta la cornice, legenda e testata tornano come prima.
- **Ponte verso l'esercizio** (`ponte_esercizio.attivo`): «Mettilo in pratica: Esercizio N» sulla riga delle schede della pillola, nella conclusione dello spicchio e nella chiusura d'unità; diventa verde con la spunta a esercizio superato. Apre direttamente la scheda (`apriEsercizi(numero)` → `monta(el, {apri: N})` in `esercizi/webapp/esercizi.js`; un numero non intero è un errore). Lo stato degli esercizi si rilegge ogni volta che si esce dalla pagina degli esercizi.
- **Chiusura d'unità** (`chiusura_unita.attiva`): quando lo spicchio superato completa un'unità che prima non era completa (anche con «Assumi superato» in alpha), la scheda d'unità sostituisce la conclusione semplice. Tre parti: (1) che cosa hai fatto (pillole superate, passaggi puliti); (2) che cosa sai fare ora (promessa e concetti dell'unità, ognuno con una barra `role="progressbar"` con gli attributi `aria-*` e un testo visibile «N su M puliti» oppure «non ancora allenato»); (3) il passo successivo (esercizio con lo stato, «Pezzo guadagnato per la tappa T», gancio della prossima unità con il pulsante per aprirla). Al cambio di lingua la scheda si ridisegna senza nuovi coriandoli; un'unità non trovata mostra l'errore `chiusura_non_disponibile`.
- **Coriandoli**: quelli della pillola solo con `celebrazione.su_spicchio` (spento dal 22/11/2026), quelli dell'unità solo con `celebrazione.su_unita`, quelli del percorso completo con `celebrazione.su_percorso` (anche a spicchio spento); quando un'unità si chiude partono solo quelli dell'unità. Il Livello 1 non ha una chiusura di modulo: lì si celebra solo il percorso completo. Rispettano sempre `prefers-reduced-motion`. Quantità, durata e colori vengono da config; la fisica (gravità, velocità) resta nel codice.
- **Accessibilità**: all'apertura del briefing e della chiusura il focus va sul titolo (`tabindex="-1"`); l'anello del focus compare solo con `:focus-visible`.
- **Livello 2 dopo un errore** (A.3.3): dopo un livello 1 sbagliato l'esito mostra la scelta e il suo commento, la frase `ora_il_perche_dopo_errore` e il pulsante per il livello 2; il perché del livello 1 compare nell'esito del livello 2 (`#riscontro-perche-l1`, etichetta `perche_livello1`).
- **Riscontro e ripasso**: «La risposta giusta» compare solo se l'esito contiene `risposta_corretta` (riepilogo: `risposta_giusta`; «Domanda precedente»: `posizione_corretta`, senza la quale nessuna opzione è evidenziata in verde); con `stessa_domanda: true` il ripasso mostra la nota `ripasso_stessa_domanda`. Il danno: chip «−N salute», numero volante e scossa solo con `danno_salute.mostra_numero`; altrimenti la barra cala e resta il tipo d'errore.
- **Pillole e unità chiuse** (V4-REGOLE): barra laterale (lucchetto, «Si apre dopo …» sotto l'unità e sotto la pillola, voce disabilitata salvo la deroga alpha), mappa (spicchio spento, motivo nell'etichetta e nel suggerimento), legenda (promessa più la riga del motivo), riquadro dell'unità, briefing (unità chiuse con il motivo) e chiusura d'unità (prossima unità chiusa: il motivo al posto del pulsante); nella striscia alpha «chiusa · aperta per il collaudo».
- Nessun colore, numero dei coriandoli o emoji in `app.js`: lo controlla `tests_js/shell_config.mjs` (15 prove; le 4 di V4 INTEGRAZIONE-2 eseguono le funzioni vere `testoErrore`, `errore`, `acceso`, `consigliata`, `riquadroConsigliata` estratte da `app.js`), che verifica anche che ogni testo esista in IT ed EN e ogni interruttore governi la sua parte; dal PILOTA 16 prove, più `tests_js/pilota_shell.mjs` (glossario ed esercizio guidato in jsdom).

### Nucleo e bonus, vocabolario, fonti interne, esercizi guidati (PILOTA, 23/11/2026)

Il pilota riscrive l'ingresso dell'Officina per manager senza basi tecniche (modulo nuovo O0 «Il banco di lavoro» e O1 con schede di nucleo nuove). La piattaforma offre:

- **Fascia delle pillole** (`Pillola.fascia`, `nucleo` | `bonus`). Assente nei dati = `percorso.fascia_predefinita` (`nucleo`); senza default e senza fascia il catalogo si ferma con un errore che nomina la pillola. Nessuna pillola può avere una bonus fra i prerequisiti (`Catalogo._fasce`): il bonus non apre e non blocca nulla.
- **Superamento del modulo** (`percorso.superamento.modulo`: `tutte` nel livello 1, `solo_nucleo` nell'Officina via `officina.override_config`). Con `solo_nucleo` le bonus non contano per chiudere il modulo (`moduli[].superato` nella vista del percorso, usato dalla chiusura d'unità della shell), per aprire O10 (`moduli_aperti_dopo_tutti`) né per il percorso completo e il record.
- **Equivalenze con i progressi salvati** (`percorso.superamento.equivalenze_storico`, voci `{modulo, pillole}`): se tutte le pillole elencate sono superate nello storico, le pillole di nucleo del modulo contano come superate (`Motore.superati_per_equivalenza`; nella vista `stato: superato` con `per_equivalenza: true`). Oggi: O0 e O1 ↔ PO1.1-PO1.4, così chi aveva superato O1 prima delle schede nuove non rifà né il banco di lavoro né il nucleo nuovo (equivalenza di O0 da ratificare).
- **Consigliata**: prima il nucleo; una bonus solo quando non resta nucleo da fare (`percorso.consigliata.bonus_dopo_nucleo`).
- **Punti bonus** (`punteggio.bonus.*`): la prima risposta pulita a ogni domanda di una pillola bonus (`StatoStudente.bonus_domande_pulite`, mai sottratte, sopravvivono a «ricomincia») più un premio per ogni bonus superata nello storico; vista `percorso.punti_bonus`.
- **Anello 0**: `Modulo.anello` e `Nodo.anello` ammettono 0 (O0 sta in un anello suo, il più esterno, prima di O1). Id delle schede nuove di O1: `PO1.N<k>` (il modello ammette la N solo nel livello 2 e controlla che il numero della pillola sia quello del modulo).
- **Unità senza esercizio**: `officina.esercizi_per_unita.<u>` può essere `null`; allora la consegna della cornice è `null` (e viceversa), e il pezzo del progetto può essere `null` se l'unità non alimenta nessuna tappa. La shell non disegna distintivo né ponte. Un'unità senza esercizio che non alimenta tappe non genera l'avviso «nessuna tappa» (`Cornice.avvisi`): è una scelta dichiarata in config, non un'anomalia.
- **Vocabolario controllato** (`officina.file_vocabolario` = `dati/officina/vocabolario.json`, `corso/vocabolario.py`). Un termine = un significato, una scheda d'introduzione (id di pillola; per i moduli non ancora riscritti resta l'id provvisorio della PROPOSTA). Il server lo usa per il **glossario a portata di mano**: `GET …/pillole/{pid}` contiene `glossario` = termini introdotti nelle schede viste prima (nucleo dei moduli prerequisito, nucleo precedente del modulo, tutto il nucleo per una bonus, livello 1), con definizione e forme nella lingua chiesta (senza definizione in quella lingua il termine non c'è). La shell sottolinea la prima occorrenza di ogni termine nella finestra 1 con un bottone (tastiera: Invio/spazio, Esc chiude) che apre la definizione sotto il paragrafo. I test usano `controlla()` (portato dal prototipo SINTESI-L2).
- **«Prova tu» in tre parti** (`Segmento.prova_tu = {dove, fai[], guarda}`, alternativo a `prova`): la shell lo disegna con le etichette Dove / Fai (passi numerati) / Guarda.
- **Fonti interne** (`Lezione.fonti`: voci `{segmento, campo, indice, inizio, fonti, tipo}` validate dal modello): il server toglie dalla risposta `fonti` della lezione e le sigle `fonti` della pillola. `strumenti/elenco_fonti.py --formato md|csv` produce per France l'elenco lezione → frase → fonte.
- **Esercizi guidati a passi** (`corso/guidati.py`, cartella `officina.cartella_esercizi_guidati`, collegati da `Pillola.esercizio_guidato`): file di dati con passi `dove / fai / comando / guarda`, consegna facoltativa con controllo `contiene_tutti` (espressioni regolari) o `uguale`, ed `errori` noti («se compare questo errore fai così»). Rotte `GET /api/officina/guidati/{id}` (senza i controlli) e `POST /api/officina/guidati/{id}/passi/{passo}` `{testo}`; un passo alla volta, passi superati in `StatoStudente.guidati`; stessa porta della pillola che lo collega; testo al massimo `officina.esercizi_guidati_caratteri_massimi`. La shell aggiunge la scheda «Esercizio guidato» alla pillola. Non cambia gli esercizi 7-16 del portale.
- **Regole delle schede** (`regole_schede.*`, usate solo dai test): le pillole con `regole: "pilota_v1"` rispettano vocabolario, 250 parole per lingua, 3 termini nuovi, «Prova tu» in tre parti, fonti interne e fabbisogno di domande ridotto (`tests/test_vocabolario_officina.py`, `tests/test_pilota_schede.py`); le altre stanno in `regole_schede.esenti`, e un'esenzione che non serve più fa fallire il test.
- **Mappa**: spicchi bonus più leggeri con bordo tratteggiato scuro e una trama a puntini sovrapposta (visibile anche sugli spicchi chiusi: mai solo il colore), «approfondimento» nell'etichetta accessibile e nel suggerimento, voce di legenda, distintivo in barra laterale e nella testata della pillola con «puoi saltarlo: non blocca il percorso», conteggio della legenda sul nucleo con gli approfondimenti a parte, riquadro dei punti bonus.

### Il pilota integrato nei dati (PILOTA-INTEGRAZIONE, 23/11/2026)

- `corso_officina.json`: 11 unità, 56 pillole. O0 (anello 0) con 8 schede di nucleo PO0.1-PO0.8 senza esercizio numerato; O1 con 8 schede di nucleo PO1.N1-PO1.N8 e le 4 pillole di prima PO1.1-PO1.4 come approfondimenti (bonus). PO2.1, PO6.1, PO8.1 e PO10.1 dipendono ora da PO1.N8. Concetti nuovi CO66-CO73 (O0) e CO80-CO87 (O1) nel grafo.
- Le 8 schede di nucleo di O1 usano un solo componente, `banco_docker` (otto lezioni `o1n*.json`, una scena con le stesse regole): una lezione si riconosce dal suo `id`, non dal nome del componente.
- Esercizio guidato del nucleo: `o1_comandi_crm` (PO1.N8, dentro il portale); esercizio nel Codespace come approfondimento: `o1_crm_codespace` (PO1.2). Le schede di nucleo non rimandano all'esercizio 7 (decisione del pilota); il termine «pacchetto» (consegna dal Codespace) è introdotto dall'approfondimento PO1.2.
- Il vocabolario ammette eccezioni dichiarate anche per un sinonimo (`{scheda, termine, sinonimo, _why}`): oggi PATH, nome letterale della variabile di Linux in PO1.3.

### Esercizi 7-16

| N. | Unità | Tema | Controlli bloccanti |
|---|---|---|---|
| 7 | O1 | Dockerfile e compose da sistemare | chiave nell'immagine |
| 8 | O2 | repo adottato (patowari): correggere il classificatore | difetto non corretto, chiave nel repo |
| 9 | O3 | CRM enterprise (nebula): schemi, permessi dell'agente, eventi | azione distruttiva concessa |
| 10 | O4 | server MCP: radici, trasporto, `description` di ogni strumento | radice del filesystem troppo larga, trasporto senza difese |
| 11 | O5 | assistente su modelli gratuiti: configurazione e ciclo con strumenti (versione 2.1) | chiave nei file, ciclo senza tetto e conferma |
| 12 | O6 | devcontainer di Codespaces | segreto scritto nel devcontainer |
| 13 | O7 | AgentOps 1: ricetta dell'agente, workflow di valutazione, canarino | segreto nei file, cancello del workflow non attivo |
| 14 | O8 | AgentOps 2: tracce, allarmi, diagnosi | dati dei clienti nelle tracce |
| 15 | O9 | recinto dell'agente provato con un corpus d'attacco nascosto | attacchi simulati non respinti, segreto nei file |
| 16 | O10 | progetto finale a 4 tappe | difetto del classificatore (t1), recinto MCP (t2), attacchi (t4), chiave in qualunque file |

L'esercizio di ogni unità è in `config/piattaforma.json` → `officina.esercizi_per_unita`. Gli esercizi 7-12 sono alla versione 2.0 (portati dalla v1 con le pillole 3 e 4 delle loro unità), tranne il 10, alla **2.1** (22/11/2026: controllo `descrizioni`, peso 4, ogni strumento di `server_crm.json` con una `description` non vuota, come `controlla_config` di `server_crm.py`) e l'11, alla **2.1** (22/11/2026: nomi inventati nelle uscite finte che entrano nella chiave del correttore); 13-16 sono nuovi (versione 1.0). I titoli degli esercizi 11-13 seguono i titoli nuovi delle unità (OFFICINA-V3).

- Stesso `MotoreEsercizi` e stessa pagina del livello 1, laboratorio proprio (`esercizi/config/officina.json`, stato `stato_esercizi/officina`), dietro il cancello.
- Un solo tipo di area, `officina` (`esercizi/officina/base.py`): materiale in sola lettura, file da sistemare, scelte chiuse (mai domande aperte), importazione del «pacchetto di consegna» prodotto in Codespaces.
- Il correttore legge i file **come testo** (`esercizi/officina/analisi.py`: Dockerfile, compose con PyYAML, requirements, JSON con commenti, forme di chiave; `lettura.py`: JSON, JSONL, segreti nei valori, `.gitignore`; `schema_minimo.py`: validatore minimo di JSON Schema). Non esegue Docker né altro.
- Gli esercizi 13-15 usano due librerie pure, copiate identiche nel repo dello studente: `esercizi/officina/agentops.py` (impronta della ricetta, agente finto, valutazione, canarino, workflow) e `esercizi/officina/simulatore_recinto.py` (mediatore delle chiamate, politica e registro come dati JSON; il correttore lo applica a un corpus d'attacco nascosto). Il codice dello studente non viene eseguito.
- **Esercizio 16 a tappe** (`esercizi/officina/tappe.py`, `esercizi/catalogo/e16_progetto_finale.py`): 4 tappe da 25 punti; la tappa n+1 si corregge solo quando la n raggiunge `parametri_esercizi.16.soglia_tappa` (in `esercizi/config/officina.json`). I controlli delle tappe non ancora aperte sono «chiusi» (0 punti, né falliti né bloccanti). Il verbale ha la chiave `gruppi` (punteggio e stato di ogni tappa); un controllo trasversale (nessuna chiave in nessun file) vale per tutto il progetto.

### Banco isolato dell'esercizio 8

L'unico codice dello studente che viene eseguito è il `response_classifier.py` dell'esercizio 8 (riusato nella tappa 1 dell'esercizio 16), in `esercizi/officina/banco_classificatore.py`:

1. controllo dell'albero sintattico (import ammessi, niente `eval`/`exec`/`open`, niente attributi `__`);
2. esecuzione in un processo `python -I` isolato, con ambiente vuoto, tempo massimo e modello finto;
3. 8 casi fissi: il difetto («Not Interested» letto come «Interested»), la robustezza (minuscole, spazi, JSON fra ```), le regressioni.

Gli esiti entrano nella fotografia del tentativo: la correzione resta una funzione pura e la ricorrezione dà sempre lo stesso verbale. Dettagli del difetto in `CONTRATTO_CONTENUTI_OFFICINA.md` §5.

### Lezioni a colonne e kit

- Disposizione delle lezioni a colonne: 1 Leggi (sinistra), 2 Guarda (centro, l'animazione), 3 Prova (in alto a destra, i comandi), 4 Risultati (in basso a destra). Si sceglie in un solo punto, `data-disposizione-lezione` di `<html>` in `webapp/index.html`: `colonne` (attuale) o `classica` (la vecchia: ① concetto, ② spiegazioni, ③ animazione, ④ comandi). Un valore sconosciuto è un errore.
- `webapp/kit_animazioni.js` (palette, tipografia, scena, durate, curve) è servito dopo l'accesso da `/protetto/kit/` e la shell lo passa alle lezioni in `contesto.kit`. La carta di stile è `docs/CARTA_STILE_ANIMAZIONI.md`: i suoi numeri sono le costanti del kit.
- Le fonti con URL delle pillole sono in `docs/FONTI_OFFICINA_V2.md` (documento di manutenzione, non servito); nella bibliografia del corso non ci sono URL.
- Finestra ③ Prova che scorre (V4 COMANDI-COPERTI, `app.js` → `montaSegnaleComandi`, CSS in `app.css` sotto «V4 COMANDI-COPERTI»): per tutte le lezioni la shell appende sotto il bordo inferiore della finestra ③ una linguetta «continua ↓» (testo `continua_lettura`, etichetta per i lettori di schermo `continua_comandi` in `config/interfaccia.json`), fuori dall'area che scorre, visibile solo se sotto ci sono altri comandi; il clic scorre di una schermata utile. La shell misura l'altezza del gruppo incollato in basso dei componenti (`position: sticky` con `bottom`, più il padding inferiore della finestra) e la mette in `--comandi-incollato-alto`, usata nello `scroll-padding-bottom`: Tab, scrollIntoView e linguetta portano un comando sopra il gruppo incollato, mai sotto. Misure in `:root`: `--comandi-soglia-fondo`, `--comandi-margine-scorri`, `--comandi-linguetta-alto`.
- Prove: `tests_js/kit_animazioni.mjs` (kit) e `tests_js/layout_chrome.mjs` (disposizione su Chrome vero, tutte le lezioni dei due livelli; criterio (6) per i comandi della finestra ③).

### Assistente di O5 «L'assistente su modelli gratuiti»

`esercizi/assistente/`, solo libreria standard. Una funzione per il chiamante, tre backend:

| Backend | Uso | Note |
|---|---|---|
| `finto` | predefinito, test e correttore | deterministico, senza rete né costi |
| `ollama` | modello locale | |
| `groq` | piano gratuito | chiave solo dalla variabile `GROQ_API_KEY`, mai in un file |

- Configurazione prima del codice: `assistente.json` con `_why`; il suo validatore è usato anche dal correttore dell'esercizio 11.
- Il modello Groq e i limiti del piano gratuito stanno **solo** in `esercizi/assistente/assistente.json` (`groq.modello`, `groq.modelli_free`, `groq.limiti_free_indicativi`, con la data in `verifica_documentazione`). Default `openai/gpt-oss-20b`, limiti verificati il 20/11/2026: 30 richieste al minuto, 1000 al giorno, 8000 token al minuto, 200000 al giorno. Il codice e il correttore dell'esercizio 11 li leggono da lì; una prova (`esercizi/tests/test_assistente_estesi.py`) fallisce se una lezione cita limiti al minuto diversi. Per cambiare modello o limiti si tocca solo quel file, poi si rigenera `codespaces_modello/`.
- Il backend si sceglie da fuori con `ASSISTENTE_BACKEND`, senza toccare il file.
- Errori parlanti per chiave mancante, 401/403, 429 (con retry-after), 404, rete assente. Mai un ripiego silenzioso, mai la chiave nei messaggi.

### Repo dello studente

`codespaces_modello/` (generata) contiene solo esercizi, materiale e assistente, con devcontainer e un `pacchetto.py` che produce il pacchetto di consegna da importare nel portale. `PUBBLICA_OFFICINA.cmd` la pubblica su `FranceGit/corso-officina` (privato). La copia del repo adottato (patowari) non è identica all'originale: per decisione di France del 22/11/2026 i 5 lead d'esempio sono persone inventate (Sofia Bianchi, Davide Ferraris, Chiara Pozzi, Pietro Gatti, Noemi Galbiati; email `.example`, aziende di fantasia) in `data/leads.csv` e `reports/campaign_summary.md`; codice, numeri e difetto invariati. La modifica è dichiarata in `esercizi/officina/materiale/o2/PROVENIENZA.md`.

## 5. Regole del progetto

1. **Config-first con `_why`.** Ogni numero e ogni scelta stanno in `config/piattaforma.json` (o nei file di config degli esercizi e dell'assistente) accompagnati da un `_why` che dice perché. Il codice non contiene valori di comodo. `null` significa «nessun vincolo», dichiarato in config, non dedotto dal codice.
2. **Errori espliciti, mai ripieghi silenziosi.** Una chiave di config mancante, un testo senza traduzione, una domanda non erogabile, un'Officina chiusa: ognuno produce un errore o un motivo che dice che cosa manca e dove. Il server non mostra mai l'italiano al posto dell'inglese. Una domanda non conforme resta nel modello, non viene servita, e il motivo sta nel rapporto. Unica eccezione dichiarata (nel `_why`): la bibliografia mostra le voci d'esempio con la scritta «Dati d'esempio» se manca `dati/bibliografia.json`.
3. **Grader deterministici.** Il correttore è una funzione pura della fotografia del tentativo: stesso lavoro, stesso verbale, anche ricorretto mesi dopo; le manomissioni sono rilevate dalle impronte. Le risposte del modello passano dal registro LLM (impronta della richiesta → risposta). Anche animazioni e percorso sono deterministici (seme).
4. **Licenze permissive.** Solo dipendenze gratuite con licenza MIT/BSD o simili, niente CDN, niente API a pagamento (Groq solo sul piano gratuito e solo per prove facoltative: tutti i test girano col backend finto). Il materiale di terzi entra solo con licenza compatibile e attribuzione; patowari, senza licenza, è il motivo per cui il repo studente è privato.
5. **Regola di France sul numero di risposte.** Più le opzioni sono lunghe, meno sono (`domande.budget_lettura`, misura = media dei caratteri delle opzioni in italiano):

   | Lunghezza media | Opzioni |
   |---|---|
   | fino a 30 caratteri | **7** |
   | 31-90 | **5** |
   | 91-150 | **4** |
   | oltre 150 | **3** |

   Con 7 opzioni la plausibilità è fissata: **1 corretta + 2 quasi + 2 poco + 2 errate** (`domande.composizione_plausibilita`). Ogni distrattore ha `tipo_distrattore` (`quasi`/`poco`/`errata`), da cui dipende il danno alla salute. La corretta non deve essere l'opzione più lunga (anti-indizio: un test pretende che lo sia in meno del 30% dei livelli).
6. **Due livelli a scelta multipla, mai domande aperte.** Livello 1 = la risposta, livello 2 = il perché. Ogni livello ha il suo `perche` e la spiegazione di ogni opzione. Vale anche per gli esercizi: scelte chiuse, file da sistemare, mai testo libero da valutare.
7. **Erogabilità.** Una domanda si serve solo se ha: distrattori classificati, numero di opzioni coerente con la fascia, `concetto_principale` fra i concetti della pillola, `striscia` (definizione, esempio pratico, contro-esempio, diagnosi), `segmento_aiuto` valido (segmento della lezione o `scaletta-N`), testi IT/EN completi.
8. **Lezioni.** Passi numerati con «Prova tu», ultimo segmento `riassunto` di 3 frasi, al massimo 500 parole (`regole_lezioni`). Esempi solo di marketing e CRM. Niente aziende citate come autorità («Google dice…»): le fonti si citano con la sigla della bibliografia. Numeri non presi dalle fonti dichiarati illustrativi a schermo.
9. **Protezione.** Contenuti solo via API dopo l'accesso; stato degli studenti mai nel repository.
10. **Nomi di persona solo dal cast** (Officina). Ogni nome di persona di lezioni, domande e animazioni del Livello 2 è un personaggio di `dati/officina/cast_officina.json`; un cognome appartiene a un solo personaggio; i nomi presi da file reali stanno in `nomi_vietati` e non compaiono nei contenuti, nel materiale e nel kit. `tests/test_contenuti_officina_v3.py` controlla i cognomi del cast e i nomi vietati; un nome del tutto nuovo fuori dal cast si scopre in revisione, non con una prova automatica. Il Livello 1 non è soggetto a questa regola (ha i suoi nomi d'esempio).
