# KT_CORSO_v06 — Documento di passaggio del Corso Agenti AI interattivo

Data: 24/11/2026 (notte), a chiusura del lotto **V5 LOTTO 1** (anelli O3, O4, O5) nel ramo `pilota_o1`.
Questo documento è il KT corrente **per il ramo `pilota_o1`** (Livello 2 riscritto col metodo del pilota: O0-O5). `KT_CORSO_v05.md` (anello O2) e `KT_CORSO_v04.md` restano nel repo come sono: valgono per tutto ciò che qui non è nominato.
Destinatario: France e chi riprende il corso senza sapere niente.

| Documento | Percorso completo | Per che cosa |
|---|---|---|
| KT precedente | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\KT_CORSO_v05.md` | anello O2, campagne-crm, ratifiche ancora aperte |
| Storia | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md` | sezione «V5 LOTTO 1» in alto |
| Manutenzione | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\MANUTENZIONE.md` | §4-quater punti 10-12: O3-O5, foto a scena ferma; §7: collaudo con i numeri attesi |
| Contratto Officina | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\CONTRATTO_CONTENUTI_OFFICINA.md` | §2: tabella delle unità con O3, O4, O5 riscritti |
| Rapporti del lotto | fuori dal repo (li consegna il coordinatore): `LOTTO1_INTEGRAZIONE.md` e i 12 rapporti degli autori (`O3_NUCLEO.md` … `O5_DOMANDE_BONUS.md`) | un rapporto per agente, con gli esiti reali e le scelte da ratificare |

---

## 1. Stato in dieci righe

1. Ramo `pilota_o1`. Commit di questo lotto: «V5 LOTTO 1: anelli 3, 4, 5 con il metodo del pilota (nucleo + approfondimenti + domande)», sopra `dcc0eb5` (anello 2). Ultimo commit: vedi `git log -1`.
2. **O3 «Dentro un CRM enterprise», O4 «MCP in pratica», O5 «L'assistente su modelli gratuiti» riscritti**: per ognuno 8 schede di nucleo (`PO3.N1`-`PO5.N8`, codici visibili «O3 · 1…8» ecc.) + le 4 lezioni di prima riscritte come approfondimenti facoltativi («Approfondimento A…D»).
3. **Esercizi**: esercizio guidato nel portale nella scheda 8 di ogni anello (`o3_agente_nel_crm`, `o4_collega_assistente`, `o5_assistente_backend`) e `o4_mcp_codespace` in `PO4.2`; gli esercizi 9, 10, 11 nel Codespace sono approfondimenti interi (il ponte «Mettilo in pratica» compare solo sugli approfondimenti).
4. **O3 senza materiale di terzi**: il progetto di terzi usato prima è sostituito da un «CRM aziendale» scritto per il corso (`esercizi\officina\materiale\o3\crm-aziendale\`, con `NOTA.md`). I nomi del progetto vecchio (anche la sigla di fonte in due lezioni di O10) sono tolti e vietati da `tests\test_stringhe_vietate.py`.
5. **Officina oggi**: 11 unità, 88 pillole, 112 concetti (24 nuovi: CO130-137, CO140-147, CO150-157), 782 domande tutte erogabili, 88 lezioni interattive dell'Officina.
6. **Piattaforma e config**: equivalenze dello storico anche per O3, O4, O5 (chi aveva superato le 4 lezioni di prima non rifà il nucleo); prerequisiti esterni portati al nucleo (`PO10.1` → `PO3.N8`; `PO6.3`, `PO7.1`, `PO9.3`, `PO10.2` → `PO5.N8`; `PO9.1`, `PO10.2` → `PO4.N8`); esenti dalle regole delle schede ora solo O6-O10.
7. **Scene nuove**: `banco_crm.js` (O3), `banco_mcp.js` (O4), `banco_assistente.js` (O5); 12 scene degli approfondimenti riscritte.
8. **Difetti trovati con Chrome vero e con le foto, corretti**: vedi §2.3.
9. **Collaudo finale** sul codice del commit: §5.
10. In attesa di **France**: le ratifiche del §3.

---

## 2. Che cosa è cambiato (percorsi relativi a `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\`)

2.1 **Contenuti**: `dati\officina\corso_officina.json`, `knowledge_graph_officina.json` (24 concetti nuovi, 12 concetti degli approfondimenti rinominati), `vocabolario.json`, `cornice_officina.json`, `cast_officina.json` (via Davide Ferraris e Chiara Pozzi, non più usati), `dati\bibliografia.json` e `docs\FONTI_OFFICINA_V2.md` (sigle CRM-AZIENDALE e ADR-NYGARD; via le voci del progetto di terzi); 24 lezioni nuove `dati\officina\lezioni\o3n*`, `o4n*`, `o5n*` e 12 riscritte.
2.2 **Domande**: lotti `strumenti\domande_autori\lotto_o3_nucleo.json`, `lotto_o4_nucleo.json`, `lotto_o5_nucleo.json` e i lotti degli approfondimenti di O3-O5 riscritti; piccoli ritocchi in `lotto_o7_piu.json`, `lotto_o9_piu.json`. Glossario: una definizione per termine in tutto il corso.
2.3 **Difetti trovati nel collaudo e corretti** (non erano nei frammenti; ognuno con una prova in `tests_js\lezioni\`):
1. `PO5.1`: in italiano la cifra del contatore finiva sul bordo del riquadro (`webapp\animazioni\commutatore_backend.js`).
2. `PO3.3` passo 5: il nome «agente-qualificazione» usciva dal riquadro e copriva «Permessi dell'utente scelto» (`varco_permessi.js`: il nome va a capo dopo il trattino).
3. `PO4.N3` in inglese: il titolo di una carta andava a capo sopra il testo (`banco_mcp.js`: la fascia del titolo si allunga).
4. `PO4.N4` in inglese: «The assistant» su due righe copriva la scritta sotto (`banco_mcp.js`).
5. `PO5.4`: la richiesta ferma sul modello copriva il nome del modello (`pista_strumenti.js`: riquadro del modello più in basso).
6. `PO4.N6`: testi «{file}: {n} righe» riscritti come «{file} · righe: {n}» (IT+EN; correzione del predecessore, dopo le foto).
7. `P3.4` (Livello 1, scena `email_marca.js`): una frase che entrava o usciva scivolando finiva fuori dalla scena; ora scivola di `email.uscita` unità (in `FORMATI`), dentro il margine.
8. Prova condivisa di `PO4.1` (`tests_js\kit_animazioni.mjs`): la lezione riscritta mostra le 5 spiegazioni una per pressione; la prova ora le controlla una alla volta.
2.4 **Esercizi e Codespace**: `esercizi\assistente\` (6 messaggi: «uscita» → «risposta», solo testi), materiale `o3`, `o4`, `o5`, consegna di O5 «Esercizio 11: facoltativo»; `codespaces_modello\` rigenerata.
2.5 **Prove** (stessa severità, attese nuove): `tests\test_codice_visibile.py`, `test_cornice_api.py`, `test_guidati_e_fonti.py`, `test_officina.py`, `test_pilota_nucleo_bonus.py` (nuova: equivalenza dello storico per O3, O4, O5), `test_pilota_schede.py`, `test_stringhe_vietate.py` (guardia `terzi_o3`), `test_v4_integrazione_2.py`, `test_v4_regole.py`; `esercizi\tests\test_assistente_estesi.py`, `test_officina_estesi.py`, `soluzioni_officina.py`.

---

## 3. Da ratificare (scelte fatte senza domandare; si cambiano in pochi minuti)

1. **O5 non richiede O3**: «validazione» (termine di O3) usata in `PO5.N7`/`PO5.N8` con eccezione dichiarata nel vocabolario e una spiegazione nella riga stessa (decisione del coordinatore).
2. **«presa» → «presa (di rete)»** fra i sinonimi vietati di «porta», così il paragone di `PO4.N1` («una presa uguale per tutti») passa i controlli.
3. **«token d'accesso»** introdotto in `PO4.4` (anche la domanda DO9.2-29 lo usa in questo senso).
4. **Nadia Russo** (dato vero di `esercizi\assistente\assistente.json`) non entra nel cast: il cognome «Russo» è già di un personaggio del Livello 1.
5. **Nomi nuovi dei concetti degli approfondimenti** (etichette grigie sotto il titolo): CO08 «Principio, decisione scritta, regola puntuale», CO09 «Richiesta e dato salvato: due schemi», CO10 «Ruoli e confini degli agenti che scrivono un progetto», CO12 «La radice del server dei file e i permessi minimi», CO13 «Un solo ingresso per tutti i backend», CO26 «Permessi ad attributi (ABAC)», CO27 «L'agente come utente a sé, con i permessi minimi», CO28 «La busta dell'evento e il numero del tipo», CO29 «Webhook firmati, polling e idempotenza», CO32 «Due modi di collegarsi: stdio e HTTP», CO33 «Token d'accesso e ambiti minimi per il server in rete», CO34 «Risposte nella forma dello schema, controllate da noi».
6. **Eccezioni di vocabolario** per parole letterali di messaggi veri (es. «console», «revocata», «Client error» in O5): accettate.
7. **Messaggi dell'assistente** (esercizio 11): «uscita» → «risposta» in 6 messaggi.
8. **18 domande «niente indizi» dubbie** segnalate dagli autori: rilette, restano come sono (il livello 2 applica lo stesso principio a un caso diverso, non dà la risposta del livello 1).
9. Le **scelte dei singoli autori** (es. O3: 6 casi in `PO3.N8`; O4: «Tutto il computer» al posto di «Tutto il disco»; O5: «Ollama» introdotto in `PO5.N1`) sono elencate nei loro rapporti, sezione «Da ratificare».

---

## 4. Da fare sul PC di France

1. **Verifica a occhio** delle 36 lezioni di O3-O5 in IT e EN (le foto del collaudo sono nei materiali del cantiere, cartelle `foto\lotto1_integrato_giro1\` e `foto\lotto1_integrato_giro2_ferma\`).
2. Restano validi il §4 di `KT_CORSO_v05.md` (prova Docker di O2) e il §7 di `KT_CORSO_v04.md`.

---

## 5. Baseline delle prove (misurata sul codice del commit, 24/11/2026)

| Prova | Esito |
|---|---|
| pytest completo (`tests` + `esercizi/tests`) | 1046 passed, 1 skipped, 1 xfailed (317,54 s; rifatto dopo la correzione di P3.4: stesso esito, 267,04 s) |
| `node tests_js/prova_animazioni.mjs` | 1879 prove superate |
| `node tests_js/misura_testi.mjs` | 555 prove superate |
| `node tests_js/kit_animazioni.mjs` | 30 prove superate |
| `node tests_js/shell_config.mjs` | 17 prove superate, 0 fallite |
| `node tests_js/pilota_shell.mjs` | 2 prove superate, 0 fallite |
| `node tests_js/corse_interrotte.mjs` | 130 lezioni, 6592 coppie, 0 errori non gestiti |
| `node tests_js/corse_interrotte.mjs --estesa --solo` (le 15 scene di O3-O5) | 2020 cambi di passo a corsa in moto, 0 errori non gestiti |
| `flusso_officina.mjs` (server nuovo) | 223 passi, 0 errori |
| `flusso_browser.mjs` (server nuovo) | 182 passi, 0 errori |
| `inserisci_domande.py --verifica` | lotti dell'Officina 782 su 782 erogabili; lotti del Livello 1 178 su 178 |
| `prepara_codespaces.py --verifica` | codespaces_modello allineato alle fonti |
| `genera_log_campagna_o2.py --verifica` | ESITO: OK |
| layout su Chrome vero, tutte le lezioni dei due livelli, IT | 130 lezioni provate, 0 con difetti (corsa spezzata in due da un riavvio della macchina: 89 + 41 lezioni) |
| layout su Chrome vero, tutte le lezioni dei due livelli, EN | 130 lezioni provate, 1 con difetti: P3.4 (Livello 1, scena `email_marca`: una frase che scivolava usciva dalla scena). Corretta (`email.uscita` in `FORMATI`, con prova) e riprovata da sola IT+EN due volte: 0 difetti |
| foto con ricerca delle scritte sovrapposte (36 lezioni di O3-O5, IT+EN) | giro 1: 60 segnalazioni, 5 difetti veri corretti (§2.3); giro 2 a scena ferma: 7 segnalazioni, tutte un valore in volo in PO5.3 (movimento voluto) |

Non provato: nessuna chiamata a un modello vero; copertura del JavaScript (non c'è lo strumento); la corsa completa di Chrome non è stata ripetuta dopo la correzione di P3.4 (riprovata solo quella lezione).

---

## 6. Trappole (in aggiunta a quelle dei KT precedenti)

1. **Le foto segnalano anche le scritte in movimento**: un valore in volo che attraversa un'etichetta (es. `PO5.3`, scena `stampo_risposte`) o due etichette che si danno il cambio nello stesso posto (`PO3.1`). Prima di correggere, rifare la foto a scena ferma (attesa lunga) e guardarla.
2. **I difetti di disposizione nascono quasi sempre in inglese** (parole più lunghe, titoli che vanno a capo): guardare sempre anche le foto EN.
3. **Una scena serve più lezioni**: `banco_mcp` serve le 8 schede di O4, `banco_crm` le 8 di O3, `banco_assistente` le 8 di O5. Dopo una correzione si riprova su Chrome tutto l'anello.
4. **Mai rimettere il progetto di terzi di O3**: la guardia `terzi_o3` in `esercizi\config\campagne_crm.json` → `guardia_corso` fa fallire `tests\test_stringhe_vietate.py`.

---

## 7. Prime 3 mosse di chi riprende

1. Leggere questo KT e la sezione «V5 LOTTO 1» di `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md`; confrontare le prove con il §5.
2. Portare a France le ratifiche del §3 (e quelle ancora aperte del §3 di `KT_CORSO_v05.md`).
3. Proseguire con gli anelli successivi (O6-O10) seguendo `MANUTENZIONE.md` §4-quater.

---

## 8. Cantiere PUNTEGGIO (24/11/2026, ramo `punteggio`, base `a4f6a6d`): punti della scheda

8.1 **Regola** (decisione di France del 24/11/2026, `_lavoro/v5/MANDATO_PUNTEGGIO_SCHEDA_v01.md`): ogni striscia vale punti secondo l'esito dei due livelli, in `config\piattaforma.json` → `percorso.punti_striscia`: 100 (livello 1 e 2 giusti), 50 (livello 1 sbagliato, livello 2 giusto), 20 (livello 1 giusto, livello 2 sbagliato), 0 (entrambi sbagliati), 0 (livello 2 non posto). Lo spicchio si supera se somma dei punti / (strisce × 100) ≥ `percorso.soglia_superamento_spicchio` (0.7), con un confronto esatto. Vale per il Livello 1 e per l'Officina (per l'Officina sola: `officina.override_config.percorso`).
8.2 **Che cosa non cambia**: la striscia «pulita» (salute, ripasso, padronanza, aiuti, punti bonus, record); il livello 2 dopo un livello 1 sbagliato (A.3.3). Gli spicchi già superati restano superati (lo stato salvato non si ricalcola); le strisce salvate prima, senza l'esito, si ricostruiscono dalle risposte salvate (`esito_storico_sconosciuto` = `l2_non_posto` se mancano).
8.3 **A schermo**: dopo ogni domanda «Punti di questa domanda: N su 100 · <frase dell'esito>» e «Scheda finora: N% dei punti (per superarla serve il 70%)»; a fine scheda «N punti su M: N% (serve almeno il 70%)». Percentuale per difetto (`decimali_percentuale` = 0). Testi in `config\interfaccia.json` (`punti_*`).
8.4 **Bot** (50 semi, Officina): bot casuale 4,02% con i default (2,30-4,02%; era 0,00-0,20%), sotto `verifica_robustezza.quota_massima_bot_casuale` 0.05 (decisione di France del 24/11/2026: accetta fino al 5%; era 0.01); bot memoria 79,66% con i default (era 42,25%). `tests\test_anti_gaming.py`: la prova del bot casuale è una prova normale; resta `xfail(strict=True)` solo quella del bot memoria.
8.5 **Prove nuove**: `tests\test_punteggio_scheda.py` (68), prova `PUNTEGGIO` in `tests_js\shell_config.mjs`, controlli «(punti)» in `esercizi\collaudo\flusso_officina.mjs`. Prova Chrome mirata delle schermate dei punti fuori dal repo (strumenti del cantiere).

