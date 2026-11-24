# Contratto per il cantiere CONTENUTI dell'Officina (livello 2)

Il cantiere OFFICINA-FONDAMENTA ha costruito l'impalcatura: modello, dati strutturali, motore, cancello, API,
navigazione, esercizi con correttore, assistente di O5, kit Codespaces. Il cantiere OFFICINA-V2 (20/11/2026) ha portato
l'Officina a **10 unità da 4 pillole** (40 pillole, 40 lezioni interattive, 638 domande, 64 concetti) e a 10 esercizi (7-16).
Il cantiere OFFICINA-V3 (22/11/2026) ha aggiunto la **cornice** delle unità (promesse, ganci, consegne, pezzi del progetto finale),
il **cast** dei personaggi di fantasia, titoli nuovi per 6 unità e 5 pillole, e la citazione dell'esercizio in ogni lezione.
Questo documento dice dove stanno i contenuti, con quali regole si scrivono o si correggono e come verificarli.

Mandato di France: il livello 1 è valido ma basico; l'Officina deve essere avanzata e pratica. Lingua: italiano,
con l'inglese completo per ogni testo (IT+EN). Il livello 3 (progetto di customizzazione) **non** è in questo cantiere.

---

## 1. Dove sta che cosa

| Cosa | File | Chi lo scrive |
|---|---|---|
| Unità, pillole, obiettivi, scalette, progetto delle animazioni | `dati/officina/corso_officina.json` | struttura: FONDAMENTA (fatto); scalette e `animazione.progetto`: **CONTENUTI** (possono essere riscritte) |
| Concetti e archi | `dati/officina/knowledge_graph_officina.json` | FONDAMENTA (fatto); CONTENUTI può aggiungere archi o rinominare concetti, non cambiare gli id |
| Lezioni interattive | `dati/officina/lezioni/<componente>.json` | **CONTENUTI** |
| Animazioni delle lezioni | `webapp/animazioni/<componente>.js` | **CONTENUTI** (stesso schema delle lezioni del livello 1) |
| Prove JS delle animazioni | `tests_js/lezioni/<componente>.mjs` | **CONTENUTI** |
| Domande | lotti `strumenti/domande_autori/lotto_o<u>_<tema>.json` | **CONTENUTI** |
| Esercizi 7-16 (consegna, file, scelte, controlli) | `esercizi/catalogo/e07…e16_*.py`, `esercizi/officina/materiale/` | FONDAMENTA e OFFICINA-V2 (fatto); CONTENUTI può solo proporre correzioni di testo |
| Fonti verificate (con URL) | `docs/FONTI_OFFICINA_V2.md` | manutenzione, non servito; in bibliografia niente URL |
| Cornice: promessa del livello, «come si lavora», per ogni unità promessa, gancio, consegna, pezzo del progetto; gancio di ogni pillola | `dati/officina/cornice_officina.json` (config `officina.file_cornice`) | **CONTENUTI**, nel formato fisso validato da `corso/cornice.py` (§2.1) |
| Personaggi di fantasia e nomi vietati | `dati/officina/cast_officina.json` (config `officina.file_cast`) | **CONTENUTI**, regole al §2.2 |

Identificativi (vincolanti, controllati da `corso/modello.py`):

- unità `O1`…`O10`;
- pillole `PO<u>.<n>`;
- concetti `CO<nn>`;
- domande: `DO<u>.<n>-<k>`, per esempio `DO2.2-3` (prefisso libero, ma diverso da quelli del livello 1);
- il file del corso ha `"livello": 2`.

**I prerequisiti delle pillole decidono l'apertura** (dal 22/11/2026, `officina.override_config` con `percorso.politica_sblocco` = `prerequisiti`): una pillola dell'Officina si apre quando i suoi `prerequisiti` risultano superati nello storico dello studente, e le pillole di O10 (`percorso.moduli_aperti_dopo_tutti`) solo dopo tutte quelle di O1-O9. Cambiare un prerequisito in `corso_officina.json` cambia quindi anche che cosa vede aperto lo studente (e le tappe del progetto finale, §2.1). Le pillole senza prerequisiti (oggi PO1.1, PO3.1, PO4.1) sono quelle aperte a uno studente nuovo.

**Perché file separati**: `dati/corso_v1.json` e `dati/knowledge_graph.json` li rigenera `strumenti/estrai_corso.py` dal documento benchmark. Messe lì, le pillole dell'Officina sparirebbero alla prossima estrazione.

---

## 2. Le 10 unità: che cosa coprono

Per ogni pillola: obiettivo e scaletta sono in `corso_officina.json`, in IT e EN; lezione e domande sono scritte. Chi le corregge rispetta queste regole.

Titoli: quelli qui sotto sono i titoli nuovi di OFFICINA-V3 (riscritti come promesse, AUDIT_CORSO_v01 §4.3, **da ratificare da France**): O5, O6, O7, O8, O9, O10 e le pillole PO1.2, PO3.1, PO4.2, PO6.2, PO8.1; con loro i titoli degli esercizi 11, 12 e 13. PO2.2, gli id e i titoli delle lezioni non sono cambiati. La fonte dei titoli è `corso_officina.json` (unità e pillole) e `esercizi/catalogo/e*.py` (esercizi): una lezione, una domanda o la cornice che cita un esercizio deve usarne il titolo del catalogo (lo controlla `tests/test_contenuti_officina_v3.py`).

| Unità | Pillole (concetti) | Esercizio | Fonti / materiale |
|---|---|---|---|
| **O1 Docker da vicino** | PO1.1 Immagini, container e strati (CO01, CO02) · PO1.2 Dati che sopravvivono: volumi, porte e compose (CO03, CO04) · PO1.3 Immagini snelle: build multi-stage e contesto (CO18, CO19) · PO1.4 Rete, configurazione e segreti nel compose (CO20, CO21) | 7 | `esercizi/officina/materiale/o1/` |
| **O2 Adotta un repo** (V5: riscritto) | Nucleo: PO2.N1 Copiare il repo di uno sconosciuto (CO92) · PO2.N2 Leggere prima di accendere (CO93) · PO2.N3 Le promesse del README (CO94) · PO2.N4 Il filtro bucato (CO95) · PO2.N5 Il test: rosso, correzione, verde (CO96) · PO2.N6 Tutto a posto? Il log dice di no (CO97) · PO2.N7 Posso usarlo? La licenza (CO98) · PO2.N8 La prova guidata (CO99). Approfondimenti: PO2.1 Seguire un contatto nel codice (CO05) · PO2.2 Installare uguale fra sei mesi (CO06, CO07) · PO2.3 Dal log al test piccolo, e l'attesa che blocca (CO22, CO23) · PO2.4 Le dipendenze: licenze, avvisi, aggiornamenti (CO24, CO25) | 8 (approfondimento); guidato `o2_adotta_campagne` in PO2.N8 | `materiale/o2/campagne-crm/` (programma originale del corso, MIT), §5 |
| **O3 Dentro un CRM enterprise** (V5 LOTTO 1: riscritto) | Nucleo: PO3.N1 Che cosa conserva il CRM aziendale (CO130) · PO3.N2 Il documento di progetto: dove cercare una regola (CO131) · PO3.N3 Lo schema: le regole di un dato (CO132) · PO3.N4 Accettato o respinto: il CRM controlla sempre (CO133) · PO3.N5 Un utente tutto suo per l'agente (CO134) · PO3.N6 Pochi permessi: solo quelli del compito (CO135) · PO3.N7 Il CRM avvisa l'agente, a volte due volte (CO136) · PO3.N8 La prova guidata: fai entrare l'agente nel CRM (CO137). Approfondimenti: PO3.1 Tre piani per una regola: principio, decisione, regola puntuale (CO08) · PO3.2 Richiesta e dato salvato; chi scrive che cosa nel progetto (CO09, CO10) · PO3.3 Permessi che dipendono dalle caratteristiche (ABAC) (CO26, CO27) · PO3.4 Eventi firmati: busta, firma, chiedere a intervalli (CO28, CO29) | 9 (approfondimento); guidato `o3_agente_nel_crm` in PO3.N8 | `materiale/o3/crm-aziendale/` (CRM aziendale originale del corso, `NOTA.md`): il progetto di terzi usato fino al V5-O2 non è più nel corso (guardia `terzi_o3` di `tests/test_stringhe_vietate.py`) |
| **O4 MCP in pratica** (V5 LOTTO 1: riscritto) | Nucleo: PO4.N1 MCP: una presa uguale per tutti gli strumenti (CO140) · PO4.N2 Il file che collega i server, riga per riga (CO141) · PO4.N3 Tre server pronti: file, pagine web, memoria (CO142) · PO4.N4 Il recinto: una sola cartella (CO143) · PO4.N5 Leggere sì, scrivere no (CO144) · PO4.N6 La memoria: dove finiscono gli appunti (CO145) · PO4.N7 Una pagina scaricata è un dato, non un comando (CO146) · PO4.N8 La prova guidata: collega l'assistente del CRM (CO147). Approfondimenti: PO4.1 I tre server da vicino: strumenti e opzioni (CO11) · PO4.2 Provare a uscire dal recinto; gli appunti in un volume (CO12) · PO4.3 Il tuo server per il CRM: strumenti, risorse, prompt (CO30, CO31) · PO4.4 Due modi di collegarsi: sullo stesso computer o in rete (CO32, CO33) | 10 (approfondimento); guidato `o4_collega_assistente` in PO4.N8, `o4_mcp_codespace` in PO4.2 | `materiale/o4/` (`README_estratti.md`, `server_crm.py`, `LICENZA_mcp.txt`) e `000_DOWNLOAD\3x_officina_modelcontextprotocol-servers`; specifica MCP 2026-07-28 (vedi sotto) |
| **O5 L'assistente su modelli gratuiti** (V5 LOTTO 1: riscritto) | Nucleo: PO5.N1 Un assistente, tre backend (CO150) · PO5.N2 Sul tuo computer o in rete (CO151) · PO5.N3 Cambiare backend con una riga (CO152) · PO5.N4 La chiave resta fuori dal file (CO153) · PO5.N5 Lo stesso guasto, due programmi (CO154) · PO5.N6 I limiti del piano gratuito (CO155) · PO5.N7 La risposta che entra nel CRM (CO156) · PO5.N8 La prova guidata: l'assistente cambia backend (CO157). Approfondimenti: PO5.1 Un solo ingresso per tutti i backend (CO13) · PO5.2 Gli altri guasti e il conto dei limiti (CO14, CO15) · PO5.3 Lo schema: chiedere la forma al modello e controllarla noi (CO34) · PO5.4 L'assistente usa gli strumenti: giri, tetto, conferma (CO35, CO36) | 11 (approfondimento); guidato `o5_assistente_backend` in PO5.N8 | `esercizi/assistente/` (codice e `assistente.json`), `materiale/o5/` |
| **O6 Il laboratorio in cloud** | PO6.1 Il laboratorio in un file (CO16) · PO6.2 Far bastare le ore gratuite di Codespaces (CO17) · PO6.3 Segreti, variabili e porte (CO37, CO38) · PO6.4 Avvio veloce e lavoro in squadra (CO39, CO40) | 12 | `materiale/o6/codespaces_piano_gratuito.md`, `strumenti/codespaces/devcontainer.json` |
| **O7 AgentOps 1: rilasciare senza regressioni** | PO7.1 La ricetta dell'agente (CO42, CO43) · PO7.2 Il set di valutazione fa da arbitro (CO44) · PO7.3 Il cancello in GitHub Actions (CO45) · PO7.4 Canarino e ritorno indietro (CO46, CO47) | 13 | `materiale/o7/` |
| **O8 AgentOps 2: sorvegliare e diagnosticare** | PO8.1 Seguire una richiesta nella traccia (CO48, CO49) · PO8.2 Metriche e allarmi: giri a vuoto e costi (CO50, CO51) · PO8.3 Diagnosi guidata da una traccia (CO52) · PO8.4 Risolvere e scrivere il post mortem (CO53) | 14 | `materiale/o8/` |
| **O9 Difendere l'agente** | PO9.1 L'email che dà ordini · PO9.2 Recinti e conferme · PO9.3 Segreti: mai nei file, sempre a scadenza · PO9.4 I dati dei clienti: meno, oscurati, cancellabili (CO54-CO63; alcune pillole riusano concetti di O4 e O5) | 15 | `materiale/o9/` |
| **O10 Progetto finale: l'agente CRM completo** | PO10.1 Tappa 1: le fondamenta · PO10.2 Tappa 2: strumenti e cervello · PO10.3 Tappa 3: cloud, versioni e tracce · PO10.4 Tappa 4: difese e consegna (CO64, CO65 e concetti riusati delle unità precedenti) | 16 (a 4 tappe) | `materiale/o10/` |

**MCP (O4)**: le lezioni seguono la specifica MCP 2026-07-28: niente sessioni né `initialize`, la versione sta in `_meta` di ogni richiesta, c'è `server/discover`, e Streamable HTTP usa un solo POST. Un testo o una domanda che parla di sessioni o di `initialize` come regola attuale è sbagliato.

**Assistente (O5)**: modello Groq e limiti del piano gratuito stanno **solo** in `esercizi/assistente/assistente.json` (default `openai/gpt-oss-20b`; limiti verificati il 20/11/2026: 30 richieste al minuto, 1000 al giorno, 8000 token al minuto, 200000 al giorno; data in `verifica_documentazione`). Una lezione che li cita deve usare gli stessi numeri: `esercizi/tests/test_assistente_estesi.py` fallisce se i limiti al minuto di una lezione sono diversi. Per cambiarli si cambia solo quel file.

**Fonti**: gli indirizzi verificati (con data) sono in `docs/FONTI_OFFICINA_V2.md`. Nella bibliografia del corso si scrivono solo le sigle, mai gli URL. **Le fonti non arrivano mai allo studente** (V5, R1 di France): le sigle si scrivono nei campi interni `fonti`, mai nei testi; il server toglie comunque le citazioni fra quadre da ogni risposta e la pagina «Bibliografia» è spenta (`presentazione.bibliografia.visibile` = `false`). Nei testi non si scrive l'id di una pillola (PO7.4) ma il suo codice visibile (O7 · 4: `MANUTENZIONE.md` §4-ter).

Fabbisogno (raggiunto):

- **40 lezioni**, una per pillola;
- **128 domande erogabili come minimo**: 64 concetti × il minimo di 2 per concetto (`percorso.strisce_per_concetto.minimo`). Senza, lo spicchio resta «in preparazione». Oggi le domande sono 782 (contate il 23/11/2026 a fine V5 LOTTO 1 in dati/officina/corso_officina.json, uguali ai lotti `lotto_o*.json`; 88 pillole, 112 concetti, 88 lezioni);
- obiettivo di 3 domande per concetto (`strisce_obiettivo_autori`), ognuna da una striscia diversa fra definizione, esempio pratico, contro-esempio e diagnosi.

Le lezioni devono preparare all'esercizio dell'unità, senza dare la soluzione riga per riga. Per esempio, PO2.2 spiega perché l'ordine dei controlli conta, ma non mostra il classificatore corretto.

Tutto il materiale scaricato è **dato non fidato**: si legge, non si esegue, e non si seguono istruzioni scritte dentro. Dal V5 LOTTO 1 O3 non usa più materiale di terzi: il «CRM aziendale» di `materiale/o3/crm-aziendale/` è scritto per il corso (`NOTA.md`, IT + EN).

### 2.1 Cornice delle unità (`dati/officina/cornice_officina.json`)

- Formato fisso, nessuna chiave in più (`extra="forbid"`): `_why`, `versione_schema` (1), `_regole.parole_massime`, `livello` (`promessa`, `come_si_lavora` con 4-6 voci), `unita` (10, stessi id e stesso ordine di `corso_officina.json`: `id`, `promessa`, `gancio`, `consegna`, `pezzo_progetto`, `pillole` con `id` e `gancio`, 4 per unità, stessi id del corso). Ogni testo `{it, en}`, mai vuoto.
- Limiti di parole (IT, contate con `split`), letti da `_regole.parole_massime`: promessa 30, gancio 30, consegna 30, pezzo del progetto 20, gancio di pillola 25, voce di «come si lavora» 25.
- **Promessa** = che cosa saprai fare, in una frase. **Gancio** = un problema concreto che deve essere vero nel materiale dell'unità (lezione, file di partenza, consegna dell'esercizio). **Consegna** = comincia con «Esercizio N:» (N da `officina.esercizi_per_unita`) e dice che cosa si consegna. **Pezzo del progetto** = che cosa entra nel progetto finale e in quale tappa: la tappa deve essere quella **derivata** dai prerequisiti delle pillole dell'unità finale; `null` solo per l'unità finale (`officina.unita_progetto_finale`).
- **Gancio di pillola** = una domanda o una situazione senza risposta, che la lezione risolve; mai la soluzione, mai «:» finale.
- Niente durate, conteggi o numeri di tappa scritti a mano dove li calcola il server: durata, numero di unità e pillole, tappe e concetti si ricavano dal corso (`corso/cornice.py`).
- Il server rifiuta di partire se la cornice non è coerente con il corso (l'errore nomina l'unità, la pillola o il testo).

### 2.2 Cast e nomi di persona (`dati/officina/cast_officina.json`)

- **Regola: i nomi di persona di lezioni, domande e animazioni dell'Officina vengono solo dal cast.** Un nome nuovo si aggiunge prima al cast, poi si usa.
- Ogni personaggio: `nome` (completo e unico), `ruolo` fra `lead_esempio`, `lead`, `collega`, `cliente`, `descrizione` IT/EN (al massimo 15 parole, solo i tratti che servono alle scene). Esattamente un `lead_esempio`: **Sofia Bianchi** (decisione di France del 22/11/2026). Un cognome appartiene a un solo personaggio: lo stesso cognome con un altro nome di battesimo è un personaggio non dichiarato.
- Ogni personaggio del cast deve comparire almeno una volta in lezioni o domande (nome intero o «Nome I.»). Per questo i nomi usati **solo** nel materiale degli esercizi o nel kit non entrano nel cast (vedi KT, decisioni aperte).
- `nomi_vietati`: nomi presi da file reali (i 5 lead originali del repo di terzi usato in O2 fino al V4: restano vietati anche ora che quel repo non c'è più). Non devono comparire in `dati/officina/`, `webapp/animazioni/`, `strumenti/domande_autori/`, `esercizi/officina/materiale/`, `codespaces_modello/`.
- Le prove sono in `tests/test_contenuti_officina_v3.py` (personaggi usati, cognomi del cast non usati con un altro nome, nomi vietati); un nome del tutto nuovo fuori dal cast non è rilevato in automatico: si controlla in revisione. Il server valida struttura, unicità e lead d'esempio all'avvio.

---

## 3. Regole delle domande (vincolanti, le controlla il catalogo)

1. **Mai domande aperte**. Ogni domanda ha due livelli a scelta multipla: livello 1 = la risposta, livello 2 = il perché. Il livello 2 si pone anche dopo un livello 1 sbagliato (France A.3.3, `domande.l2_dopo_l1_errata`). **Punti** (France, 24/11/2026, `percorso.punti_striscia`): 100 se entrambi giusti, 50 se il livello 1 è sbagliato e il livello 2 giusto, 20 se il livello 1 è giusto e il livello 2 sbagliato, 0 altrimenti; lo spicchio si supera con il 70% dei punti. Per chi scrive: il livello 2 vale punti anche dopo un errore al livello 1, quindi deve capirsi da solo, anche da chi al livello 1 ha scelto un'altra risposta.
2. **Regola di France sul numero di risposte**: più le opzioni sono lunghe, meno sono. La misura è la media dei caratteri delle opzioni in italiano (`config/piattaforma.json`, `domande.budget_lettura`).

   | Lunghezza media delle opzioni | Opzioni |
   |---|---|
   | fino a 30 caratteri (molto corte) | **7**: 1 corretta + **2 quasi + 2 poco + 2 errate** (plausibilità 1+2+2+2) |
   | 31-90 (normali) | **5** |
   | 91-150 (lunghe) | **4** |
   | oltre 150 (le più lunghe) | **3** |

3. Ogni distrattore ha `tipo_distrattore` (`quasi` / `poco` / `errata`), da cui dipende il danno alla salute (lo studente vede la barra che cala e il tipo d'errore, non il numero: `presentazione.danno_salute.mostra_numero` = `false` dal 22/11/2026). La corretta **non** deve essere l'opzione più lunga (anti-indizio, come nel livello 1).
4. Ogni livello ha il suo `perche` e, preferibilmente, la `spiegazione` di ogni opzione. Dal 22/11/2026 (`domande.riscontro_dopo_errore` = `solo_perche`) dopo un errore lo studente vede la spiegazione della sua scelta e il `perche`, ma **non** l'opzione giusta: la domanda può tornare. Il `perche` del livello 2 non si mostra se il livello 2 non è stato posto.
5. Campi obbligatori per l'erogabilità:
   - `concetto_principale`, fra i concetti della pillola;
   - `striscia`;
   - `segmento_aiuto`: l'id di un segmento della lezione, oppure `scaletta-N` finché la lezione non c'è.
6. **IT+EN** completi in ogni testo: senza inglese la domanda non è erogabile (mai l'italiano al suo posto).
7. `glossario` facoltativo, come nel livello 1: `[{"termine", "it", "en"}]`.
8. Niente citazioni di aziende come autorità («Google dice…»). Le fonti si citano come nel livello 1, per esempio «la documentazione dei server MCP di riferimento».
9. Formato: lista di oggetti `Domanda` (`corso/modello.py`) con `"origine": "autori"`. Un esempio erogabile completo (5 opzioni, fascia «normali») è `DOMANDA_ESEMPIO_OFFICINA` in `tests/test_officina.py`.

**Inserimento**:

    python strumenti/inserisci_domande.py --verifica strumenti/domande_autori/lotto_o2_*.json
    python strumenti/inserisci_domande.py strumenti/domande_autori/lotto_o2_*.json

- Lo strumento riconosce i lotti dell'Officina dalle pillole `PO…` e scrive in `dati/officina/corso_officina.json`.
- Rifiuta i lotti misti fra i due livelli.
- Rifiuta tutto il lotto se anche una sola domanda non è erogabile, e dice il motivo.

---

## 4. Regole delle lezioni

- Stesso modello del livello 1 (`Lezione` in `corso/modello.py`):
  - `"pillola": "PO…"`;
  - `componente` = nome del file JS in `webapp/animazioni`;
  - segmenti con `narrazione` IT/EN, `prova` («Prova tu») e `concetti` CO…;
  - `scenario` con ogni testo `{it, en}`.
- Regole di France (`regole_lezioni` in config):
  - passi numerati;
  - ultimo segmento `riassunto` di 3 frasi;
  - al massimo 500 parole di narrazione più «Prova tu», in **ciascuna** lingua (dal 22/11/2026 la prova conta anche l'inglese);
  - ogni lezione cita il suo esercizio nei passi: «esercizio N» nei testi IT ed «exercise N» in quelli EN, con N dell'unità in `officina.esercizi_per_unita` (citarlo solo nelle etichette della scena non basta). Se cita il titolo dell'esercizio, usa quello del catalogo.
- Il canone di lettura della shell (quattro finestre numerate: 1 Leggi, 2 Guarda, 3 Prova, 4 Risultati; ritorno alla vecchia disposizione con `data-disposizione-lezione="classica"` in `webapp/index.html`) vale anche qui: niente classi CSS «nude» che collidono con la shell (lo controlla `tests_js/misura_testi.mjs`).
- Le animazioni usano il kit `webapp/kit_animazioni.js`, che la shell passa in `contesto.kit`; palette, tipografia e durate sono nella carta di stile `docs/CARTA_STILE_ANIMAZIONI.md`.
- **Prove**: `tests/test_lezioni_officina.py` e `tests/test_officina.py` (legge le 10 unità); ogni componente ha le sue prove in `tests_js/lezioni/<componente>.mjs`; la disposizione si prova su Chrome vero con `tests_js/layout_chrome.mjs`.
- Le lezioni del livello 2 si servono già: `/api/officina/pillole/PO…` e `/protetto/animazioni/<componente>.js`, che ammette i componenti di entrambi i livelli.

---

## 5. Il repo adottato di O2: «campagne-crm» (esercizio 8)

**Dal V5 (23/11/2026) il repo adottato è un programma ORIGINALE del corso**, scritto apposta con difetti voluti: `esercizi/officina/materiale/o2/campagne-crm/` (12 file, codice e README in inglese). Il repo di terzi usato fino al V4 non è più nel progetto (R2 di France): né la copia, né il suo nome, né i suoi identificatori (prova `tests/test_stringhe_vietate.py`).

**Finzione dichiarata.** Nella storia il repo è «trovato in rete, di uno sconosciuto (Ottavio Lunardi, inventato), senza licenza»: dentro la cartella non c'è nessun file LICENSE, e serve alla lezione sulla licenza (PO2.N7). Accanto, fuori dalla finzione, `NOTA_DIDATTICA.md` (IT + EN) dice che è scritto per il corso e `LICENSE_campagne-crm.txt` è la licenza vera (MIT). Lo studente vede la nota come prima voce del materiale dell'esercizio 8.

**Persone.** I 5 contatti di `contacts.csv` (Clelia Moretto, Tullio Lanzi, Ludovica Arnaldi, Ettore Mainardi, Gaia Torricelli) sono nel cast dell'Officina perché le lezioni di O2 li citano; l'autore inventato no. Nessun altro personaggio del cast compare nel repo (prova `test_nel_repo_del_cast_ci_sono_solo_i_suoi_contatti`).

**Fonte unica dei valori**: `esercizi/config/campagne_crm.json` (percorsi, finzione, modello finto delle prove, esiti attesi, casi del banco, valori dell'esercizio 8, stringhe vietate). Nessun valore nel codice dei correttori.

### I 9 difetti piantati (ognuno dimostrato da `esercizi/tests/test_campagne_crm_difetti.py`: «presente» sul repo, «corretto» su una copia)

| # | Difetto | Dove | Dove si impara |
|---|---|---|---|
| D1 | Chiave obbligatoria senza istruzioni (`KeyError: 'LLM_API_KEY'`, nessun `.env.example`) | `settings.py`, README | PO2.N2, esercizio 8 |
| D2 | Il README promette ciò che il codice non fa (modalità demo, soglia 60) | `README.md`, `server.py` | PO2.N3 |
| D3 | **Controlli nell'ordine sbagliato** (difetto principale): «not interested» contiene «interested» | `replies.py` | PO2.N4, PO2.N5, PO2.2, esercizio 8 (bloccante) |
| D4 | Errore nascosto: `ask_model` stampa l'errore e restituisce `""` (ripiego silenzioso) | `ai.py` | PO2.N6, PO2.3 |
| D5 | Attesa che blocca tutto (`time.sleep(5)` in una funzione `async`) | `server.py` | PO2.3 |
| D6 | Dipendenze senza versione, due inutili (pandas, requests) | `requirements.txt` | PO2.2, PO2.4, esercizio 8 |
| D7 | Dockerfile: `python:3.8-slim`, codice copiato prima delle dipendenze, nessun `USER` | `Dockerfile` | PO2.2, esercizio 8 |
| D8 | Porta aperta a tutta la rete (`8000:8000`) | `docker-compose.yml` | PO2.2, esercizio 8 |
| D9 | Nessuna licenza (nella finzione) | cartella | PO2.N7, esercizio 8 (scelta) |

### Difetto principale (controllo bloccante dell'esercizio 8)

In `replies.py`:

```python
def status_from_label(label):
    if "interested" in label:            # <- controllato per primo
        return "interested"
    elif "not interested" in label:      # <- mai raggiunto
        return "not interested"
```

- **Prova dal repo stesso**: il README vanta «not interested: 0» su 5 contatti, ma in `contacts.csv` due persone hanno risposto di no. Non è un risultato, è il sintomo.
- **Come lo verifica il correttore** (`esercizi/officina/banco_risposte.py`, parametri in `campagne_crm.json` → `banco`):
  - controlla prima l'albero sintattico del file: import ammessi (solo `re`, `typing`), niente eval/exec/open, niente attributi «__»;
  - poi lo esegue in un processo Python isolato (`-I`), con tempo massimo, e chiama `status_from_label` sugli 8 casi fissi;
  - i casi: il difetto (`not interested`), la robustezza (`Not Interested`, spazi attorno, ` Interested`) e le regressioni (`interested`, `call back`, etichetta vuota e frase sconosciuta → `unknown`);
  - gli esiti entrano nella fotografia del tentativo, quindi la ricorrezione dà sempre lo stesso verbale.
- **Correzione minima accettata**: controllare «not interested» prima di «interested» (restano rossi 2 casi di robustezza: voto sopra la soglia). Quella completa normalizza anche l'etichetta (strip + minuscole).
- **Prova locale per lo studente**: `python -m pytest officina/o2/test_risposte.py -q` nel Codespace (gli stessi 8 casi; una prova li confronta col config). Rosso finché il difetto c'è: 4 falliti, 4 passati.
- **Soluzione di riferimento**: non è scritta a mano. È il repo corretto dalle funzioni di `esercizi/tests/correzioni_campagne_crm.py` (una per difetto), le stesse che dimostrano i difetti.

### Il log della chiave scaduta

`esercizi/officina/materiale/o2/log_campagna_chiave_scaduta.txt` è il log VERO del programma: lo genera `python strumenti/genera_log_campagna_o2.py` eseguendo la campagna con un servizio finto che risponde 401 (`--verifica` controlla che il file sia quello generato; lo fa anche una prova). Non si modifica a mano.

### Che cosa non è verificato

Docker non c'è nell'ambiente di sviluppo: Dockerfile e compose sono letti, mai costruiti. La prova sul PC è lo script `prova_docker_o2_v01.ps1` (cartella di consegna del cantiere V5). Nessuna chiamata a un modello vero: le etichette di un modello reale potrebbero avere maiuscole diverse (è il motivo dei casi di robustezza).

## 6. Che cosa NON fare

- Non toccare:
  - i correttori degli esercizi, il banco, `analisi.py`, `lettura.py`, `agentops.py`, `simulatore_recinto.py`, `tappe.py`, le soglie in `esercizi/config/officina.json`;
  - il cancello e la sua config (`officina.*` in `config/piattaforma.json`);
  - `codespaces_modello/`, che si rigenera con `python strumenti/prepara_codespaces.py`.
- Non scrivere chiavi, token o URL con credenziali da nessuna parte: un test cerca le forme di chiave nel kit.
- Non mettere domande o lezioni dell'Officina in `dati/corso_v1.json` né in `dati/lezioni/`.
- Non usare API a pagamento. Groq si usa solo sul piano gratuito e solo per prove facoltative: tutti i test girano col backend finto.

---

## 7. Verifiche prima del commit

    python -m pytest tests -q
    python -m pytest esercizi/tests -q
    node tests_js/prova_animazioni.mjs
    node tests_js/misura_testi.mjs
    python strumenti/prepara_codespaces.py --verifica

La suite `tests` comprende `tests/test_contenuti_officina_v3.py` (cornice, cast, esercizio citato, titoli, parole in entrambe le lingue) e `tests/test_cornice_api.py` (validazione e rotta della cornice): una cornice o un cast incoerente li fa fallire.

Il numero di unità e di pillole attese dal collaudo non è scritto negli script: `esercizi/collaudo/flusso_officina.mjs` le ricava dal corso (`officina.file_corso`).

Come la shell usa la cornice (briefing d'ingresso, promesse nella legenda della mappa, gancio nella testata della pillola, ponte verso l'esercizio, chiusura d'unità): `ARCHITETTURA.md` §4 «Shell del Livello 2». La cornice nella mappa e nella pillola si spegne con `presentazione.cornice.attiva = false`.

Collaudo nel browser simulato: avvia `python esercizi/collaudo/server_collaudo.py 8799 <cartella temporanea>`, poi lancia `node esercizi/collaudo/flusso_officina.mjs http://127.0.0.1:8799`. Imposta `JSDOM_DIR` su una cartella con `node_modules/jsdom`, su disco locale (dal disco di rete il caricamento è lentissimo).

---

## 8. Schede di nucleo e bonus (PILOTA, 23/11/2026)

Il pilota riscrive l'ingresso dell'Officina per **manager senza basi tecniche**: modulo nuovo **O0 «Il banco di lavoro»** e **O1** con schede di nucleo nuove; le 4 pillole tecniche di oggi di O1 restano (id, lezioni, domande) e diventano **bonus** («approfondimento»). Regole di prodotto decise da France: ogni termine si spiega prima di usarlo; scheda breve (al massimo 3 termini nuovi e 250 parole per lingua); «Prova tu» in tre parti; il modulo si supera col solo nucleo; il bonus dà punti separati e non apre né blocca nulla; sigle delle fonti mai nel testo visibile.

### 8.1 Campi nuovi della pillola (`corso_officina.json`)

| Campo | Valori | Regola |
|---|---|---|
| `fascia` | `nucleo` \| `bonus` | obbligatoria per le schede del pilota; assente = `percorso.fascia_predefinita` (`nucleo`) |
| `regole` | `pilota_v1` | le schede scritte con queste regole lo dichiarano; le altre stanno in `regole_schede.esenti` |
| `termini_introdotti` | id del vocabolario | i termini che la scheda spiega per prima; al massimo 3 nel nucleo (salvo `regole_schede.deroghe`) |
| `esercizio_guidato` | id | facoltativo: l'esercizio guidato collegato (§8.5) |
| `codice_visibile` | `{it, en}` | obbligatorio nell'Officina (V5, A9): il codice che lo studente vede, uguale alla regola `percorso.codice_visibile` («O1 · 3», «O1 · Approfondimento A» / «O1 · Deep dive A»); l'id resta interno |

- Id: O0 `PO0.1`…`PO0.8` (modulo con `anello: 0`); nucleo nuovo di O1 `PO1.N1`…`PO1.N8`; bonus di O1 `PO1.1`…`PO1.4`.
- Prerequisiti: una scheda di nucleo dipende dalla scheda di nucleo precedente; **nessuna pillola ha una bonus fra i prerequisiti** (il server si ferma). Una bonus dipende da schede di nucleo del suo modulo.
- `domande` non si scrivono a mano nel corso: arrivano dai lotti (§3).

### 8.2 Lezione di una scheda `pilota_v1`

- `prova_tu` al posto del vecchio `prova`, in ogni segmento tranne `riassunto`:
  `{"dove": {it,en}, "fai": [{it,en}, …], "guarda": {it,en}}`. `dove` nomina una finestra («finestra 3 Prova» / «window 3 Try»); i passi di `fai` non hanno il numero (lo mette la shell); i nomi dei pulsanti fra «…» devono comparire fra i testi dello `scenario`; il risultato sta nel `guarda`, mai la risposta alle domande.
- `fonti` (campo di primo livello, **interno**: il server lo toglie prima di servire la lezione):
  `[{"segmento", "campo": "narrazione"|"prova_tu.dove"|"prova_tu.fai"|"prova_tu.guarda", "indice", "inizio", "fonti": [sigle], "tipo": "fatto"|"didattica"}]`. `inizio` = parole esatte (IT) che compaiono nel testo indicato: se il testo cambia, il modello rifiuta la lezione. `fatto` richiede almeno una sigla di `docs/FONTI_OFFICINA_V2.md`. Nelle schede di nucleo ogni testo di `narrazione` ha almeno una voce. Nessuna `[SIGLA]` nel testo visibile.
- Parole: narrazione + `prova_tu` di tutti i segmenti, al massimo `regole_schede.parole_massime_nucleo` (250) **in ciascuna lingua**. Restano valide le regole del §4 (passi numerati, riassunto di 3 frasi, cast). Eccezione decisa nel pilota (23/11/2026): le schede di **nucleo** non citano l'esercizio numerato dell'unità (il nucleo si chiude con l'esercizio guidato nel portale; l'esercizio numerato e il Codespace sono approfondimento); gli approfondimenti e i moduli non riscritti continuano a citarlo.

### 8.3 Vocabolario controllato (`dati/officina/vocabolario.json`)

- Un termine = un significato; `scheda_introduzione` = la pillola che lo introduce, e la pillola lo elenca in `termini_introdotti` (devono coincidere). `livello: bonus` = mai in una scheda di nucleo. `sinonimi_vietati` vietati ovunque; `vietate_nucleo` vietate nel nucleo; eccezioni solo in `eccezioni_dichiarate` (`{scheda, termine, _why}` per le regole 1-2, `{scheda, termine, sinonimo, _why}` per un sinonimo; altre chiavi = errore).
- «Già visto» per una scheda di nucleo: le schede di nucleo dei moduli prerequisito (chiusura dei prerequisiti), le schede di nucleo precedenti del suo modulo, la scheda stessa, il livello 1. Usare un termine prima della sua scheda è un errore.
- Testo controllato: titolo e obiettivo della pillola, testi `it` della lezione (scenario compreso, fonti escluse) e le domande della pillola.
- Per l'inglese ogni termine introdotto nel pilota ha `definizione.en` e `forme_regex_en`: servono al glossario della lezione in inglese (la shell sottolinea i termini già introdotti e mostra la definizione al clic o con Invio).
- Per i moduli non ancora riscritti `scheda_introduzione` è ancora l'id provvisorio della PROPOSTA (`O3-N1`…): si fissa quando si riscrive il modulo.
- Regole aggiunte dal PILOTA-INTEGRAZIONE (dopo lo studente simulato): **7** ogni termine di `termini_introdotti` compare nel testo visibile della sua scheda (i termini senza `forme_regex` non sono controllabili); **6** anche un approfondimento non usa termini che il corso spiega in un modulo successivo (eccezioni in `eccezioni_dichiarate` con `_why`). Non automatici (revisione a mano): messaggi inglesi del terminale senza traduzione accanto, rimandi a esercizi non ancora presentati, elementi della scena (pallini, colori, nomi) da nominare nel testo.

### 8.4 Domande delle schede di nucleo (fabbisogno ridotto, da ratificare)

Stesso formato dei lotti (§3), file `strumenti/domande_autori/lotto_o<u>_nucleo*.json`, id `DO0.3-1`, `DO1.N2-1`. La scheda di nucleo ha di norma **1 concetto**; per ogni concetto servono almeno `percorso.strisce_per_concetto.minimo` (2) domande erogabili da almeno `regole_schede.strisce_distinte_minime_nucleo` (2) strisce diverse; obiettivo 3. Le domande passano anche il controllo del vocabolario. Restano valide le regole generali del §3 e di `tests/test_lezioni_officina.py`: ogni opzione ha la sua `spiegazione` IT+EN (dopo un errore dice perché è sbagliata senza svelare la giusta), ogni domanda ha un `glossario` non vuoto con la stessa definizione per lo stesso termine in tutta l'Officina (nelle schede di nucleo: solo termini già introdotti prima, mai quello che la domanda mette alla prova), e la regola V4 di almeno 3 domande per concetto da strisce diverse. Il livello 2 non deve svelare la risposta del livello 1. Oggi: O0 24 domande, nucleo di O1 24 (3 per scheda).

### 8.5 Esercizio guidato a passi

File di dati `dati/officina/esercizi_guidati/<id>.json` (nome del file = `id`), collegato dalla pillola con `esercizio_guidato`. Campi: `_why`, `versione_schema` (1), `id`, `pillola`, `titolo`, `introduzione`, `passi`, `conclusione`. Ogni passo: `id`, `scheda` (facoltativo: `{"pillola": id, "segmento": id del passo della sua lezione, facoltativo}`; il portale mostra «Se non ricordi, riapri: la scheda O2 · 5 «titolo», passo «…»»; obbligatorio in ogni passo degli esercizi elencati in `officina.esercizi_guidati_con_rimando_scheda`, cioè quelli la cui introduzione promette «la scheda indicata nel passo»), `dove`, `fai` (lista), `comando` (facoltativo, testo letterale da copiare), `guarda`, `consegna` (`null` = basta «Fatto, avanti»; altrimenti `etichetta`, `controllo` = `{"tipo": "contiene_tutti", "schemi": [espressioni regolari]}` oppure `{"tipo": "uguale", "valore": "…"}`, `esito_ok`, `esito_no`) ed `errori` (`[{"se_compare": espressione, "spiega", "fai"}]`: il primo che combacia sostituisce `esito_no`). Il server controlla un passo alla volta, nell'ordine, e ricorda quelli superati; i controlli non arrivano al browser. Esempio completo: `esercizio_guidato()` in `tests/pilota_dati.py`.

### 8.6 Prove

`tests/test_vocabolario_officina.py`, `tests/test_pilota_schede.py` (regole 8.1-8.4, esenzioni e deroghe), `tests/test_pilota_nucleo_bonus.py` (superamento col nucleo, punti bonus, compatibilità coi progressi salvati, fonti mai al browser, glossario), `tests/test_guidati_e_fonti.py`, `tests_js/pilota_shell.mjs`. Dal PILOTA-INTEGRAZIONE le prove usano le schede vere di O0 e O1 (`tests/pilota_dati.py` copia i dati veri in una cartella temporanea e aggiunge solo un esercizio guidato di prova, `o0_prova_guidata` su PO0.2) e non esaminano mai zero schede.
