# KT_CORSO_v05 — Documento di passaggio del Corso Agenti AI interattivo

Data: 23/11/2026 (sera), a chiusura del lotto **V5-O2-INTEGRAZIONE** nel ramo `pilota_o1`.
Questo documento è il KT corrente **per il ramo `pilota_o1`** (Livello 2 riscritto col metodo del pilota: O0, O1, O2). `KT_CORSO_v04.md` resta nel repo com'è: vale ancora per tutto ciò che qui non è nominato (Livello 1, regole del V4, compiti sul PC di France del suo §7, comandi del suo §10, trappole dei KT precedenti).
Destinatario: France e chi riprende il corso senza sapere niente.

| Documento | Percorso completo | Per che cosa |
|---|---|---|
| KT precedente | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\KT_CORSO_v04.md` | stato del V4, comandi sul PC, trappole |
| Storia | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md` | sezione «V5-O2-INTEGRAZIONE» in alto: che cosa è cambiato e tutti i test toccati |
| Manutenzione | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\MANUTENZIONE.md` | §4-quater: come si riscrive un anello; §7: collaudo completo con i numeri attesi |
| Contratto Officina | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\CONTRATTO_CONTENUTI_OFFICINA.md` | §5: il repo adottato di O2 (`campagne-crm`), i 9 difetti, il banco |
| Config di campagne-crm | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\esercizi\config\campagne_crm.json` | fonte unica dei valori di O2: banco, esercizio 8, guardia delle stringhe vietate |
| Rapporti del cantiere V5 | fuori dal repo (li consegna il coordinatore): `V5_O2_INTEGRAZIONE.md`, `V5_O2_REPO.md`, `V5_O2_REPO_GUIDA_DIFETTI.md`, `V5_O2_NUCLEO.md`, `V5_O2_APPROFONDIMENTI.md`, `V5_CORREZIONI_A.md` | un rapporto per agente, con gli esiti reali |

---

## 1. Stato in dieci righe

1. Ramo `pilota_o1`. Commit di questo lotto: «V5: anello 2 riscritto sul repo originale campagne-crm (nucleo + approfondimenti + esercizio 8)», sopra `d64eb89` (correzioni A di France agli anelli 0-1). Ultimo commit: vedi `git log -1`.
2. **Anello 2 «Adotta un repo» riscritto**: 8 schede di nucleo `PO2.N1`-`PO2.N8` (circa 4 minuti l'una, codici visibili «O2 · 1…8») + le 4 lezioni di prima `PO2.1`-`PO2.4` riscritte come approfondimenti facoltativi («O2 · Approfondimento A…D», sempre in quest'ordine). Esercizio guidato nel portale in `PO2.N8`; esercizio 8 nel Codespace come approfondimento.
3. **Il repo di terzi non c'è più** (R2 di France). Al suo posto `campagne-crm`: programma originale del corso, 12 file, 9 difetti voluti, licenza MIT nostra; nella storia è «trovato in rete, senza licenza», e una nota didattica visibile lo dice. Le due copie del repo vecchio sono cancellate; nome, autore e identificatori non compaiono in nessun file servito o consegnato agli studenti (prova automatica).
4. **Officina oggi**: 11 unità, 64 pillole (O0: 8; O1 e O2: 8 + 4; O3-O10: 4 ciascuna), 88 concetti, 710 domande tutte erogabili, 64 lezioni interattive.
5. **Esercizio 8 versione 3.0** su `campagne-crm` (file `replies.py`, `requirements.txt`, `Dockerfile`, `docker-compose.yml`, `.env.example`); banco nuovo `esercizi/officina/banco_risposte.py`; nessun valore nel codice del correttore. La tappa 1 dell'esercizio 16 usa lo stesso file (`app/replies.py`) e lo stesso banco.
6. **Piattaforma**: gli id dei concetti accettano 2 o 3 cifre (`CO130`…), servono agli anelli O3-O5; chi aveva superato le 4 lezioni di prima di O2 non rifà il nucleo nuovo (`equivalenze_storico`); i prerequisiti di `PO5.1`, `PO7.2`, `PO10.1` puntano a `PO2.N8`.
7. **Fuori da O2**: tolti nome, sigla e identificatori del repo vecchio da O1 (1 domanda), O5 (2 lezioni, 1 pillola, 9 domande) e O10 (1 lezione, 1 pillola, 1 domanda). In O5 il programma di confronto si chiama ora «CRM d'esempio» (da ratificare, §3).
8. **Prove nuove**: `tests/test_stringhe_vietate.py` (guardia sul repo vecchio, 576 file guardati), equivalenza dello storico di O2, id dei concetti, banco e correttore dell'esercizio 8, «due scritte non si sovrappongono» nelle scene del nucleo, modalità `--estesa` di `tests_js/corse_interrotte.mjs` (cambio di passo a corsa in moto).
9. **Collaudo finale** sul codice del commit: vedi §5 (tutti i numeri).
10. In attesa di **France**: le ratifiche del §3 e la prova con Docker vero sul suo PC (§4).

---

## 2. Che cosa è cambiato, file per file (percorsi relativi a `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\`)

2.1 **Contenuti di O2**
- Corso, concetti, vocabolario, cornice, cast: `dati\officina\corso_officina.json`, `knowledge_graph_officina.json` (8 concetti nuovi CO92-CO99), `vocabolario.json` (8 termini nuovi, 11 spostati o ridefiniti), `cornice_officina.json`, `cast_officina.json` (5 contatti di campagne-crm).
- Lezioni: `dati\officina\lezioni\o2n1_clone.json` … `o2n8_prova.json` con la scena `webapp\animazioni\banco_repo.js`; `mappa_repo`, `filtro_bucato`, `filo_log`, `passaporto_dipendenze` riscritte (dati, scena, prova).
- Domande: `strumenti\domande_autori\lotto_o2_nucleo.json` (24) e `lotto_o2_approfondimenti.json` (56); i 4 lotti vecchi di O2 non ci sono più.
- Esercizio guidato: `dati\officina\esercizi_guidati\o2_adotta_campagne.json`.

2.2 **Repo didattico e materiale**: `esercizi\officina\materiale\o2\campagne-crm\` (12 file), `NOTA_DIDATTICA.md`, `LICENSE_campagne-crm.txt`, `test_risposte.py`, `log_campagna_chiave_scaduta.txt` (generato, mai scritto a mano), `env.example.iniziale`.

2.3 **Esercizi**: `esercizi\catalogo\e08_adotta_repo.py` (3.0), `esercizi\catalogo\e16_progetto_finale.py` (tappa 1), `esercizi\officina\banco_risposte.py`, `esercizi\config\campagne_crm.json`, `esercizi\tests\correzioni_campagne_crm.py` (una correzione per difetto: è anche la soluzione di riferimento), `strumenti\genera_log_campagna_o2.py`, `strumenti\campagne_crm_prova.py`.

2.4 **Codespace**: `strumenti\prepara_codespaces.py`, `strumenti\codespaces\pacchetto.py`, `README.md`, `gitignore`; `codespaces_modello\` rigenerata (146 file).

2.5 **Piattaforma e config**: `corso\modello.py` (id dei concetti), `schema\knowledge_graph.schema.json`, `config\piattaforma.json` (esenti, equivalenze, ponte dell'esercizio, `regole_schede.chiavi_etichetta_letterale`).

2.6 **Fuori da O2**: `dati\officina\lezioni\silenzio_costoso.json`, `commutatore_backend.json`, `telaio_tappe.json`; lotti `lotto_o1_piu.json`, `lotto_o5_assistente.json`, `lotto_o5_piu.json`, `lotto_o10_strumenti.json`; `esercizi\officina\materiale\o10\LEGGIMI.md` e `partenza\CONSEGNA.json`.

2.7 **Difetti trovati e corretti durante il collaudo** (non erano nei frammenti):
1. `PO2.N4`: il nome «Ludovica Arnaldi» andava a capo sopra la riga dopo e «Ettore Mainardi» toccava la sua etichetta (colonna troppo stretta).
2. `PO2.N3`: il titolo di una carta, andando a capo, finiva sopra la prima riga del contenuto.
3. `PO2.2` e `PO2.3`: cambiando passo mentre un'animazione era in corso, errore JavaScript («Cannot read properties of undefined»): mancava il controllo della corsa dopo alcune attese. Corretto nelle 4 scene degli approfondimenti (oltre 30 punti).
4. Vocabolario: «GPL» era una forma di un termine dell'approfondimento ma il nucleo la usa in `PO2.N7`; gancio di `PO2.1` di 26 parole (limite 25).

---

## 3. Da ratificare (scelte fatte senza domandare; si cambiano in pochi minuti)

1. **Titolare del copyright** nella licenza MIT di campagne-crm: oggi «FranceGit» (`esercizi\config\campagne_crm.json` → `licenza.titolare` e `LICENSE_campagne-crm.txt`: vanno cambiati insieme).
2. **O5 «CRM d'esempio»**: le lezioni e le domande di O5 confrontavano l'assistente con «il repo adottato», con numeri che non sono quelli di campagne-crm (4 chiamate per lead, pausa di 6 secondi, punteggio 50 di ripiego). Per non contraddire O2, in O5 quel programma si chiama ora «CRM d'esempio». Quando O5 verrà riscritto si potrà riallinearlo a campagne-crm.
3. **Voce r11 della bibliografia interna**: resta, solo come fonte del Livello 1 (sigla `[R11]`, che il server toglie da ogni risposta; la pagina Bibliografia è spenta). È l'unica eccezione dichiarata della guardia sulle stringhe vietate. Se anche il Livello 1 deve smettere di citarla, si toglie nel cantiere del Livello 1.
4. **Valori dell'esercizio 8** in `esercizi\config\campagne_crm.json` (sezione `esercizio_8`) e non in `esercizi\config\officina.json` come diceva il progetto: una sola fonte per i dati di campagne-crm.
5. **Eccezioni di vocabolario** chieste dagli autori e accettate: «versione» in `PO2.1`, `PO2.2`, `PO2.4` e «evento» in `PO2.3` (termini che il vocabolario assegna ancora a moduli non riscritti); «API key» in `PO2.N3` e «Client error» in `PO2.N6` (righe letterali del repo e del log); «import» in `PO1.3` (messaggio d'errore letterale in una domanda).
6. **Pulsanti con un nome proprio** (es. «python:3.12-slim»): la prova li accetta se lo scenario li contiene sotto una chiave dichiarata in `regole_schede.chiavi_etichetta_letterale`.
7. **Domande di O10** che parlano del «classificatore» con «Not Interested» con le maiuscole: lasciate come sono (il concetto è lo stesso; O10 è un lotto successivo).
8. **PO2.3 in due approfondimenti** (proposta dell'autore, non fatta): la lezione tiene tre argomenti in 498 parole.

---

## 4. Da fare sul PC di France

1. **Prova con Docker vero** (nella sandbox Docker non c'è): script `prova_docker_o2_v01.ps1`, consegnato dal coordinatore. Prova «docker compose up» di campagne-crm senza `.env` (per avere il messaggio esatto) e il Dockerfile corretto con utente normale (serve il `chown` di `/srv`). Scrive l'esito in `C:\Claude_desktop\Game_Development\_prova_docker_o2_esito.txt`. Lo script non è stato provato (nella sandbox non c'è PowerShell): se si ferma per un errore di sintassi, passare il messaggio alla chat.
2. **Verifica a occhio** delle 12 lezioni di O2 in IT e EN (le foto del collaudo sono nei materiali del cantiere, cartella `foto\o2_integrato\`).
3. Tutto il resto del §7 di `KT_CORSO_v04.md` resta valido.

---

## 5. Baseline delle prove (misurata sul codice del commit, 23/11/2026)

| Prova | Esito |
|---|---|
| pytest completo (`tests` + `esercizi/tests`) | 1039 passed, 1 skipped, 1 xfailed in 263.55s |
| `node tests_js/prova_animazioni.mjs` | 1775 prove superate |
| `node tests_js/misura_testi.mjs` | 459 prove superate |
| `node tests_js/kit_animazioni.mjs` | 30 prove superate |
| `node tests_js/shell_config.mjs` | 17 prove superate, 0 fallite |
| `node tests_js/pilota_shell.mjs` | 2 prove superate, 0 fallite |
| `node tests_js/corse_interrotte.mjs` | 106 lezioni, 5654 coppie, 0 errori non gestiti |
| `node tests_js/corse_interrotte.mjs --estesa --solo banco_repo,mappa_repo,filtro_bucato,filo_log,passaporto_dipendenze` | 2660 coppie, 452 cambi di passo, 0 errori non gestiti |
| `flusso_officina.mjs` (server nuovo) | 199 passi, 0 errori |
| `flusso_browser.mjs` (server nuovo) | 182 passi, 0 errori |
| `inserisci_domande.py --verifica` (lotti di O2) | 80 domande, 80 erogabili |
| `prepara_codespaces.py --verifica` | codespaces_modello allineato alle fonti |
| `genera_log_campagna_o2.py --verifica` | ESITO: OK |
| layout su Chrome vero, tutte le lezioni dei due livelli, IT | 106 lezioni provate, 0 con difetti (10568 comandi esaminati) |
| layout su Chrome vero, tutte le lezioni dei due livelli, EN | 106 lezioni provate, 1 con difetti: P3.4 (Livello 1, lezione non toccata dal lotto; a 1280x800 la telecamera della scena colta a metà movimento). Ripetuta da sola subito dopo: 1 lezione provata, 0 con difetti. Da tenere d'occhio: probabile effetto del carico della macchina |

Non provato: Docker (§4.1); nessuna chiamata a un modello vero; copertura del JavaScript (non c'è lo strumento). Copertura Python dei file nuovi: `e08_adotta_repo.py` 100%, `banco_risposte.py` 98%.

---

## 6. Trappole (in aggiunta a quelle dei KT precedenti)

1. **Il log di O2 non si scrive a mano**: `python strumenti/genera_log_campagna_o2.py`, poi `--verifica`. Una prova confronta il file con quello generato.
2. **Le prove JS delle lezioni di O2 leggono i file veri di campagne-crm** (righe e numeri di riga): se cambi un file del repo didattico, falliscono finché non riallinei le lezioni.
3. **Una pillola bonus non può essere prerequisito**: gli approfondimenti di un anello dipendono tutti dall'ultima scheda di nucleo; l'ordine A, B, C, D viene dalla numerazione dei dati.
4. **`layout_chrome` non vede due scritte sovrapposte** né gli errori che nascono cambiando passo a corsa in moto: per le scene nuove servono la regola delle sovrapposizioni (vedi `tests_js\lezioni\banco_repo.mjs`), `corse_interrotte.mjs --estesa` e uno sguardo alle foto.
5. **Reinserire un lotto** riscrive `corso_officina.json`: i ritocchi alle domande si fanno nei lotti, mai nel corso.
6. **Mai rimettere il repo vecchio**: `tests\test_stringhe_vietate.py` fallisce; l'elenco è in `esercizi\config\campagne_crm.json` → `guardia_corso`.

---

## 7. Prime 3 mosse di chi riprende

1. Leggere questo KT e la sezione «V5-O2-INTEGRAZIONE» di `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md`; confrontare le prove con il §5.
2. Portare a France le ratifiche del §3 (ognuna con il suo esempio) e l'esito dello script Docker (§4.1); se il messaggio di Docker senza `.env` è diverso da quello atteso, aggiornare la guida ai difetti (D1).
3. Proseguire con gli anelli successivi (O3, O4, O5) seguendo `MANUTENZIONE.md` §4-quater.
