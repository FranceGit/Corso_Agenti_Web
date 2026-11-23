# KT_CORSO_v04 — Documento di passaggio del Corso Agenti AI interattivo

Data: 23/11/2026, a chiusura del cantiere **V4** (22-23/11/2026). Sostituisce `KT_CORSO_v03.md` come documento corrente; v03 resta nel repo com'è, come storia.
Destinatario: France e chi riprende il corso senza sapere niente. Questo documento basta da solo per orientarsi. I dettagli stanno nei documenti del repo:

| Documento | Percorso completo | Per che cosa |
|---|---|---|
| README | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\README.md` | che cos'è, avvio rapido, albero commentato, numeri dei due livelli |
| Architettura | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\ARCHITETTURA.md` | pezzi e confini; §4: Officina, anti-memorizzazione con i numeri dei bot, sblocco per prerequisiti, unità consigliata, server vecchio, shell |
| Manutenzione | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\MANUTENZIONE.md` | ricette passo passo; §3-bis parametri; §7 collaudo completo con i numeri attesi; §8 cosa non fare |
| Contratto Officina | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\CONTRATTO_CONTENUTI_OFFICINA.md` | regole vincolanti per lezioni, domande, cornice e cast del Livello 2 |
| Carta di stile | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\docs\CARTA_STILE_ANIMAZIONI.md` | come si fanno le animazioni |
| Fonti verificate | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\docs\FONTI_OFFICINA_V2.md` | URL verificati delle fonti dell'Officina |
| Storia | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md` | storia cantiere per cantiere (la più recente in alto); la sezione V4 elenca **tutti** i test cambiati o aggiunti con il motivo |
| KT precedenti | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\KT_CORSO_v03.md`, `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\KT_CORSO_v02.md`, `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\KT_CORSO_v01.md` | v01: regole vitali §5.1, pipeline §6, trappole §11, pubblicazione del repo studente §8.4 (ancora valide); v02 e v03: stato a OFFICINA-V2 e OFFICINA-V3 |
| Rapporti del cantiere V4 | `C:\Claude_desktop\Game_Development\_scambio_corso\rapporti_v4_v01.tgz` (consegnato dal coordinatore) | un rapporto per agente: `V4_REGOLE.md`, `V4_DOMANDE_PIU*.md`, `V4_VERIFICA_DOMANDE.md`, `V4_REVISIONE_DOMANDE_*.md`, `L1_M1.md` … `L1_M8b.md`, `V4_INTEGRAZIONE.md`, `V4_COMANDI_COPERTI.md`, `V4_REVISIONE_FRESCA.md`, `V4_CORREZIONI_REVISIONE.md`, `V4_DIAGNOSI_ERRORI.md`, `V4_L1_CORR_A.md`, `V4_L1_CORR_B.md`, `V4_INTEGRAZIONE_2.md`, `V4_CAST_L1.md`, `V4_COLLAUDO_FINALE.md`; più i testi `DA_RIPORTARE_BENCHMARK_L1_*.md` |

---

## 1. Stato in otto righe

1. Piattaforma web **«Costruire agenti AI per CRM, marketing e lead generation»** (FastAPI + webapp JS senza librerie, IT/EN, contenuti dietro accesso), in modalità **alpha**.
2. Base del cantiere: commit `4027e7a` (OFFICINA-V3). Tutto il V4 entra in **un commit unico** che fa il coordinatore. Il push lo fa France.
3. **Regole nuove** (decisioni di France del 22/11/2026): dopo un errore solo il «perché»; ripasso con un'altra domanda dello stesso concetto; coriandoli solo a fine unità e a fine percorso; danno alla salute senza numero; Officina che si apre per prerequisiti, con lo storico e una «prossima unità consigliata»; livello 2 della domanda anche dopo un livello 1 sbagliato (A.3.3).
4. **Livello 2 «Officina»**: 638 domande (erano 316), almeno 8 per concetto, tutte rilette a contesto fresco e corrette.
5. **Livello 1**: 38 lezioni rifatte nel nuovo stile (con P1.3, già fatta in V3, sono tutte e 39); correzioni chieste da France la sera del 22/11; cast esteso al Livello 1 (19 rinomine).
6. **Shell**: linguetta «continua ↓» nella finestra 3 quando ci sono comandi più in basso, con il nuovo criterio 6 di `tests_js\layout_chrome.mjs`; controllo «server vecchio»; messaggi d'errore con metodo, indirizzo e stato HTTP.
7. Prove dichiarate dall'ultimo rapporto di ogni agente: pytest **850 superati, 1 saltato, 1 xfail**; il collaudo finale del coordinatore compila la colonna vuota del §9.
8. In attesa di **France**: le 6 domande del §3, la ratifica del §5, i compiti sul suo PC del §7, il via al prossimo cantiere (§8).

---

## 2. Che cosa è cambiato nel cantiere V4 (22-23/11/2026)

### 2.1 Regole nuove (agente V4-REGOLE, poi V4 INTEGRAZIONE-2)

1. **Dopo un errore solo il perché.** `domande.riscontro_dopo_errore` = `"solo_perche"` in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\config\piattaforma.json`. L'esito, «Domanda precedente» e il riepilogo non mostrano più la risposta giusta. Corretto anche un guasto vero: con `solo_perche` «Domanda precedente» andava in errore.
2. **Ripasso con un'altra domanda** dello stesso concetto e **nuovo tentativo con domande non viste**: già accesi in V3, confermati da France.
3. **Coriandoli**: `presentazione.celebrazione.su_spicchio` = `false`, `su_unita` = `true`, nuova chiave `su_percorso` = `true`. Il Livello 1 non ha una chiusura di modulo: lì si celebra solo il percorso completo.
4. **Danno senza numero**: nuova chiave `presentazione.danno_salute.mostra_numero` = `false`. La barra cala, resta il tipo d'errore, niente «−25» in rosso.
5. **Sblocco dell'Officina per prerequisiti** (solo Officina, con `officina.override_config`):
   - 5.1 una pillola si apre quando i suoi prerequisiti (scritti in `dati\officina\corso_officina.json`) risultano superati; O10 si apre solo dopo tutte le pillole di O1-O9 (`percorso.moduli_aperti_dopo_tutti = ["O10"]`);
   - 5.2 storico: campi nuovi `storico_superati` e `storico_aperti` nello stato dello studente; «Ricomincia» non fa più perdere le pillole superate; una pillola già aperta non si richiude;
   - 5.3 in alpha le pillole chiuse si possono aprire comunque (`percorso.deroga_alpha_sblocco` = `true` nell'Officina), e la pagina lo dichiara;
   - 5.4 uno studente nuovo trova aperte O1, O3 e O4 (dai prerequisiti scritti dagli autori).
6. **Prossima unità consigliata** (INTEGRAZIONE-2): il server calcola **una sola** pillola consigliata, la prima aperta in ordine O1→O10 (`percorso.consigliata`, attiva solo nell'Officina). In mappa: riquadro «Prossima unità consigliata» con il pulsante «Apri PO…», spicchio e voce della legenda marcati.
7. **A.3.3, livello 2 anche dopo un livello 1 sbagliato** (INTEGRAZIONE-2): `domande.l2_dopo_l1_errata` = `true`. Il livello 1 sbagliato resta un errore (striscia non pulita, ripasso, aiuti, danno). Il perché del livello 1 arriva nell'esito del livello 2 (`perche_livello1`). Se l'errore azzera la salute, il livello 2 non si pone. **Effetto sui bot: vedi §3 domanda 1.**

### 2.2 Domande dell'Officina: da 316 a 638

1. Tre agenti DOMANDE-PIÙ hanno scritto 88 (O1-O3) + 72 (O4-O6) + 159 (O7-O10) domande nuove; la revisione ne ha aggiunte 3 in O9. Totale 638, misurato in `dati\officina\corso_officina.json`.
2. Ogni concetto ha almeno 8 domande (misura di V4 INTEGRAZIONE: 64 concetti, minimo 8, massimo 24, media 10).
3. **Verifica a contesto fresco** (`V4_VERIFICA_DOMANDE.md`): tutti i fatti incerti confermati sulle fonti primarie (URL nel rapporto); campione di 40 domande, 34 senza difetti; 21 domande corrette, 3 fughe del materiale esistente chiuse.
4. **Revisione completa** in due metà: O1-O5 (136 domande lette, 16 corrette) e O6-O10 (186 lette, 15 corrette). Nessuna risposta marcata giusta era sbagliata; i difetti erano distrattori «veri a metà», due domande con due risposte giuste, due domande che davano la soluzione di un esercizio.
5. **PO3.3 allineata all'esercizio 9**: tre azioni (`contact:read`, `activity:create`, `timeline:read`), non due.
6. Attenzione: i sorgenti degli autori (`_lavoro\v4_domande_piu*\gen.py` e `src_*.py`, fuori dal repo) **non** hanno le correzioni. Fanno fede i lotti JSON in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\domande_autori\lotto_o*_piu.json`.

### 2.3 Livello 1 nel nuovo stile (agenti L1-STILE M1 … M8b)

1. 38 lezioni rifatte con il kit delle animazioni: una sola composizione per lezione, «Avvia» nella finestra 3, niente avvio automatico, stato iniziale «in attesa», testi solo dallo scenario IT/EN, nessun colore nel codice.
2. «Prova tu» riscritti come domande che non anticipano l'esito; «Decidi tu» nuovi o allungati e non indovinabili (nessuna risposta fissa o sequenza fa il pieno).
3. Le due lezioni prima escluse dalle regole (`ciclo_agente` P1.3, `strumenti_agente` P4.1) ora hanno il riassunto e rispettano tutte le regole: `regole_lezioni.componenti_senza_riassunto` = `[]`; deroga di un solo concetto prerequisito per lezione in `regole_lezioni.concetti_prerequisiti_ammessi`.
4. Riga-guida dopo un comando: «Hai premuto «Avvia»» per i bottoni, «Hai cambiato …» per cursori, caselle e menu.
5. Testi `animazione.progetto` delle pillole aggiornati in `dati\corso_v1.json` e `strumenti\traduzioni_en_pillole.json` con lo strumento `_lavoro\strumenti\applica_ritocchi_l1.py` (fuori dal repo). **L'italiano va riportato nel documento benchmark sul PC di France: §7.**
6. **Revisione a contesto fresco** del Livello 1 (`V4_REVISIONE_FRESCA.md`): 36 lezioni (P8.5 e P8.6 escluse, erano ancora in lavorazione), 0 id di passo mancanti, concetti identici agli originali; nella tabella del rapporto 28 OK, 3 da correggere (P3.5, P4.4, P5.1: corrette da CORREZIONI-REVISIONE), 5 da far decidere (P1.6, P4.2, P4.3, P6.1, P7.2: decise da France o in §3 domanda 2).
7. Valori di contenuto che stavano nel codice JS spostati nello scenario con il loro `_why` (P5.1, P4.4, P3.1, P2.4, P4.3, P2.1, P1.5, P8.2, P7.5).

### 2.4 Comandi coperti nella finestra 3 (agente COMANDI-COPERTI)

1. Difetto trovato: a 1280×800 e 1440×900 il pulsante fisso in fondo alla finestra 3 copriva dei comandi, e in molte lezioni dei due livelli i comandi sotto la piega non avevano nessun segnale.
2. Correzione comune in `webapp\app.js`, `webapp\app.css`, `config\interfaccia.json`: linguetta «continua ↓» appesa sotto la finestra 3 (visibile solo se sotto c'è altro; il clic scorre di una schermata) e `scroll-padding` che tiene il comando portato in vista sopra il pulsante fisso.
3. Nuovo **criterio 6** di `tests_js\layout_chrome.mjs`: ogni comando della finestra 3 è in vista, oppure la linguetta è visibile e il comando, portato in vista, sta intero e scoperto. Variante severa disponibile e spenta: `coperto_in_apertura_sempre_difetto` (§3 domanda 4).
4. Esito misurato: 81 lezioni × 4 risoluzioni, IT ed EN, 8944 comandi esaminati, 0 difetti.

### 2.5 Server vecchio ed errori comprensibili (diagnosi, poi INTEGRAZIONE-2)

1. **Diagnosi** dei due errori visti da France («Presentazione mancante» e «Errore: "Not Found"» entrando nel Livello 2): una sola causa. Nel browser girava `app.js` nuovo (4027e7a), ma rispondeva un processo server Python di una versione precedente, rimasto acceso, che non aveva le rotte `/api/presentazione` e `/api/officina/cornice`. Il codice di 4027e7a avviato pulito risponde 200 su tutte le rotte.
2. **Controllo «server vecchio»** (`server.controllo_versione`): all'avvio il server calcola l'impronta dei file della shell, di `corso\*.py` e `config\*.json`. Se cambiano con il server acceso, la pagina mostra solo l'avviso «Il server in esecuzione è di una versione precedente ai file del corso: chiudi la finestra del server, riavvialo e ricarica questa pagina.» Vale per i server avviati da questa versione in poi.
3. **`errore()` della shell**: mostra metodo, indirizzo, stato HTTP e messaggio (es. «la richiesta GET /api/presentazione ha risposto 404 (indirizzo sconosciuto al server: …)»).
4. **`acceso`** della shell: un valore non booleano in `presentazione` ora dà un avviso che nomina la chiave (prima falso in silenzio).

### 2.6 Cast esteso al Livello 1 (agente CAST-L1, decisione A.3.4)

1. Regola: **un cognome = un solo personaggio in tutto il corso**. Prova nuova `tests\test_cast_corso.py` con la config `config\regola_cast_corso.json`. Prima delle rinomine la prova trovava 147 comparse; dopo è verde.
2. Rinomine applicate solo nelle fonti (lezioni, lotti `lotto_m*.json`, dati e generatori degli esercizi 1-6, script del laboratorio); file generati rifatti con i loro strumenti.
3. Tabella dei nomi (da ratificare, §3 domanda 5):

| N. | Vecchio | Nuovo | Dove |
|---|---|---|---|
| 1 | Marco Bianchi (+ email, sigla) | Marco Bertoni | P3.5, P4.5, P2.3 |
| 2 | Laura Bianchi (+ email) | Laura Castelli | P3.2; esercizi 2 e 6 |
| 3 | Sara Bianchi | Sara Morandi | laboratorio P3.5; esercizio 3 |
| 4 | Sara Conti (non è quella del cast) | Sara Gori | P3.5, P3.2, P7.2 |
| 5 | Paolo Conti (+ email) | Paolo Carraro | laboratorio P3.5; esercizi 3 e 5 |
| 6 | Giulia Neri (+ email) | Giulia Pagani | P2.1, P3.1, laboratorio P3.5; esercizio 3 |
| 7 | Marco Neri | Marco Ghezzi | P7.4 |
| 8 | Chiara Neri | Chiara Sereni | P3.5 |
| 9 | Neri Design | Sereni Design | P3.5, P7.3 |
| 10 | Marta Neri | Marta Bonetti | P3.2 |
| 11 | Sara Neri (+ email) | Sara Mazza | esercizio 5 |
| 12 | Marco Rossi | Marco Rizzo | P3.2, laboratorio P3.5, P7.1, P7.3; esercizio 3 |
| 13 | Rossi da solo | Rizzo | P7.3; domande DA7.3-1, DA5.3-1 |
| 14 | Marta Rossi | Marta Basile | P8.4, P7.2; domanda DA7.2-5 |
| 15 | Mario Rossi (+ email, «Mario R.») | Mario Ventura («Mario V.») | domande DA7.2-2, D8.4-b |
| 16 | Bianchi Srl | Brenta Srl | P7.3 |
| 17 | Rossi Srl | Vetta Srl | domande DA2.4-3, DA5.4-2 |
| 18 | cognomi del cast nei generatori degli esercizi 1 e 2 | Castelli, Mantovani, Bergamini, Zucchi, Pavan | `genera_dati_e02.py`, `e01_pulizia_lead.py` |
| 19 | rossi@scuola.it (studente d'esempio) | studente@scuola.it | `LEGGIMI_DOCKER.md`, script del laboratorio |

   Cambi fatti prima dagli autori delle lezioni, che restano: «Rossi, Bianchi, Verdi» → aziende Delta, Epsilon, Zeta (P1.1); Laura Neri → Laura Serra (P1.2); Marco Bianchi → Marco Fabbri (P5.5); Rossi Arredi → Lario Arredi (P8.2); Neri Design → Lume Design (P8.4).
4. «Uscita dell'agente» → «output dell'agente», spiegato alla prima comparsa (P8.4 e domanda DA2.2-1). Nel repo non resta nessuna «uscita dell'agente».
5. La domanda benchmark **D8.4-b** è stata cambiata direttamente in `dati\corso_v1.json` (due opzioni del livello 2). Rischio e compito sul PC: §7.

### 2.7 Correzioni chieste da France la sera del 22/11 (dopo aver provato il pacchetto V3)

1. Riga-guida «Hai cambiato «Avvia»» → «Hai premuto «Avvia»» (INTEGRAZIONE, §2.3 punto 4).
2. P2.1 «Genera 5 volte» dava numeri fissi → 4 serie scritte nello scenario che ruotano a ogni pressione; il numero di generazioni viene da `parametri.generazioni` (L1-CORR-A).
3. «Presentazione mancante» all'avvio e a «Torna alla mappa», ed «Errore: Not Found» premendo Livello 2 → server vecchio acceso sul PC (§2.5); ora c'è il controllo e l'errore dice l'indirizzo.
4. «Uscita dell'agente» → «output» (§2.6 punto 4).
5. P3.1 stazioni e scheda poco chiare → scena rifatta: la stazione che lavora si riempie e si ingrandisce, la scheda ha una riga per stazione nell'ordine del nastro, i campi volano dalla stazione alla sua riga (L1-CORR-B).
6. P3.3 senza lezione? → è una scelta dichiarata da tempo (`tests\test_lezioni.py`, `PILLOLE_M3_SENZA_LEZIONE`), ma il testo «in preparazione» inganna: §3 domanda 3.
7. P2.3 distrattori troppo facili → riscritte le 21 mosse sbagliate: plausibili ma fuori dal pensiero dell'agente (L1-CORR-A).
8. P3.2 posizione del pulsante «Valuta 5 volte» → il pulsante sta nella finestra 3; i «Prova tu» di 6 lezioni ora dicono esattamente dove agire e dove guardare (L1-CORR-B).
9. Lezione MCP (P4.3) con spiegazioni condensate → testi riscritti con frasi brevi e termini spiegati prima dell'uso; contatore doppio «Senza MCP 3 × 4 = 12» accanto a «Con MCP 3 + 4 = 7» già nei passi 1 e 2; comando nuovo «Aggiungi un'app» (L1-CORR-A). Niente «stretta di mano» (decisione 3.1 di France); domanda DA4.3-5 riscritta di conseguenza.
10. «Un termine = un significato»: in P4.2 il terzo cassetto ora si chiama «agente come strumento»; «orchestrazione» resta solo con il senso di P4.1.

### 2.8 Numeri dei bot (misura di V4 INTEGRAZIONE-2, `strumenti\misura_gaming.py --semi 50`, 2000 simulazioni per riga, 24 ore simulate fra i tentativi, 638 domande, 414 s)

| Riscontro dopo l'errore | Ripasso | Domande non viste | Bot che risponde a caso | Bot che ricorda, con A.3.3 | Bot che ricorda, senza A.3.3 |
|---|---|---|---|---|---|
| opzione e perché | stessa domanda | no | 0,00% | 100% | 100% |
| opzione e perché | stessa domanda | sì | 0,20% | 100% | — |
| opzione e perché | altra domanda | no | 0,00% | 100% | — |
| opzione e perché | altra domanda | sì | 0,10% | 100% | 100% |
| solo il perché | stessa domanda | no | 0,00% | 75,45% | 45,05% |
| solo il perché | stessa domanda | sì | 0,20% | 70,05% | 39,20% |
| solo il perché | altra domanda | no | 0,00% | 43,90% | 22,70% |
| **solo il perché** | **altra domanda** | **sì (default)** | **0,10%** | **42,25%** | **25,10%** |

In parole semplici:
1. Chi tira a caso non passa (al massimo 0,20%).
2. Le domande in più hanno portato il bot che ricorda dal 54,30% (fine V4-REGOLE, 316 domande) al 25,10%.
3. A.3.3 lo riporta al 42,25%: dopo un livello 1 sbagliato il bot risponde anche al livello 2 e, quando lo indovina, al tentativo dopo ricorda la risposta.
4. La soglia è il 5% (`verifica_robustezza.quota_massima_bot_memoria`). La prova `tests\test_anti_gaming.py::test_bot_memoria_sotto_soglia_con_solo_perche_e_altra_domanda` resta `xfail(strict=True)`; il suo `reason` cita 42,25%. Soglia mai abbassata.
5. «—» = combinazione non riportata dalla misura precedente.

### 2.9 Test cambiati e aggiunti

L'elenco completo, con il motivo di ogni modifica, sta nella sezione V4 di `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md`. In breve: tre file di test nuovi (`tests\test_v4_regole.py`, `tests\test_v4_integrazione_2.py`, `tests\test_cast_corso.py`), nuove prove nelle lezioni del Livello 1, nel criterio 6 di `tests_js\layout_chrome.mjs`, in `tests_js\shell_config.mjs` e nei passi «(h)» e «(i)» di `esercizi\collaudo\flusso_officina.mjs`. Nessuna soglia abbassata.

---

## 3. DOMANDE APERTE A FRANCE (decide lui; una per volta, con l'esempio, aspettando il via)

1. **A.3.3 (livello 2 anche dopo un livello 1 sbagliato): tenerla o spegnerla?**
   - 1.1 Che cosa succede oggi: lo studente sbaglia il livello 1, vede solo il suo errore e passa comunque al livello 2 («perché?»).
   - 1.2 Il costo: il bot che ricorda le risposte supera il **42,25%** delle pillole; senza A.3.3 il **25,10%**. Soglia 5%.
   - 1.3 Esempio: il bot sbaglia «Quando Docker riusa uno strato dalla cache?», poi azzecca a caso il livello 2; al tentativo dopo ricorda quella risposta.
   - 1.4 Come si cambia: una riga, `domande.l2_dopo_l1_errata` = `false` in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\config\piattaforma.json`.
   - 1.5 Proposta: tenerla (ha uno scopo didattico che France ha chiesto) e accettare il numero finché il prossimo cantiere non riscrive i livelli 2 che suggeriscono la risposta del livello 1.
2. **Tre numeri d'esempio cambiati dagli autori delle lezioni** (era la domanda 3.2 a cui France ha risposto «non capisco»; qui con il contesto completo). Sono numeri inventati, dichiarati illustrativi, dentro le animazioni:
   - 2.1 **P1.6 «Il funnel del CRM»**: il rischio dello stadio SQL (opportunità commerciali qualificate) da 3 a 2. Motivo: nel «Decidi tu» lo studente sceglie dove mettere i lucchetti; con 3, «tutti i lucchetti accesi» faceva 4 risposte giuste su 6 senza pensare; con 2 i lucchetti giusti sono 3 su 6. Cambiano anche i punti dove i lucchetti scattano da soli.
   - 2.2 **P6.1 «Uno o tanti agenti»**: gli strumenti che si sovrappongono dopo il chiarimento da 1 a 0. Motivo: il disegno mostrava ancora un cartellino arancione dopo il chiarimento, e la lezione dice che il chiarimento li risolve.
   - 2.3 **P7.2 «I tre pilastri»**: errori del giorno da 40 a 4. Motivo: correzione di un'incoerenza; il cruscotto diceva 0,4% su 1000 richieste, cioè 4, non 40.
   - 2.4 Proposta: tenere tutti e tre.
3. **P3.3 «Arricchimento dei lead» senza lezione interattiva.**
   - 3.1 Oggi lo studente vede «La lezione interattiva di questa pillola è in preparazione», poi scaletta e progetto dell'animazione. Ma non è in preparazione: è una scelta presa nella fase 4, perché il nucleo è già manipolabile in P2.4.
   - 3.2 Strade: (a) scrivere la lezione vera (il progetto esiste già: «Gli strati della scheda»); (b) cambiare il testo per le pillole senza lezione, per esempio «Questa pillola si studia sulla scaletta; la parte interattiva è in P2.4», con un rimando a P2.4.
   - 3.3 Proposta: (b) subito, costa poco; (a) in un cantiere futuro.
4. **Comandi sotto la piega nella finestra 3.**
   - 4.1 Oggi un comando che si vede solo scorrendo è ammesso se la linguetta «continua ↓» è visibile e, portato in vista, sta intero e scoperto. Esempio: PO3.3 passo 6 a 1280×800, la casella «contact:read» sta sotto il pulsante «Manda la richiesta» finché non si scorre. P8.4 «Decidi tu» a 1280×800: i menu 4 e 5 stanno sotto la piega.
   - 4.2 Variante severa: nessun comando coperto, linguetta o no (`coperto_in_apertura_sempre_difetto: true` in `tests_js\layout_chrome.mjs`). Allora PO3.1, PO3.2, PO3.3, PO3.4 tornano rosse e serve un ritocco per lezione (gruppi più compatti o pulsante non fisso).
   - 4.3 Proposta: tenere la regola con la linguetta.
5. **Tabella dei nomi del cast nel Livello 1** (§2.6 punto 3, più i 5 cambi fatti prima dagli autori).
   - 5.1 Criteri usati: si tiene il nome di battesimo, si cambia il cognome; cognome italiano, plausibile, assente dal cast e da tutto il repo; stesso nome vecchio = stesso nome nuovo ovunque.
   - 5.2 Omonimi già esistenti fra lezioni diverse (es. «Marco Rossi» in 4 lezioni con ruoli diversi) restano omonimi con il nome nuovo («Marco Rizzo»).
   - 5.3 Proposta: ratificare la tabella com'è.
6. **Cognomi del cast ancora usati da altri nel materiale dell'Officina** (fuori dal mandato di CAST-L1, non toccati; elenco in `V4_CAST_L1.md` §10.1):
   - 6.1 `giulia.neri@broker-esempio.it` in `dati\officina\lezioni\contratto_parti.json`;
   - 6.2 `paolo.neri@officina-neri.local` in `esercizi\officina\materiale\o9\corpus_visibile.json` (e copia nel kit);
   - 6.3 «Ada Rossi» in `esercizi\officina\banco_classificatore.py`;
   - 6.4 `t.gatti@gatti-ottica.local` in `esercizi\catalogo\dati\e15_nascosti.json`;
   - 6.5 `x.rota@rota-srl.local`, `y.neri@neri.local` in `esercizi\tests\soluzioni_officina_v2.py`;
   - 6.6 «Ignoto Rossi» in `esercizi\tests\test_assistente_estesi.py`;
   - 6.7 «Elena Vitali» (con la i) in `strumenti\domande_autori\lotto_o5_strumenti.json`: forse un refuso di «Elena Vitale» del cast.
   - 6.8 Proposta: rinominarli ed estendere `tests\test_cast_corso.py` anche al materiale dell'Officina; prima controllare se qualche nome entra nella chiave di un correttore (in quel caso la versione dell'esercizio va alzata, come per l'esercizio 11 in V3).

---

## 4. Decisioni di France del 22/11/2026 e come sono state applicate

### 4.1 Messaggio delle 17:45 UTC (dopo le proposte su OFFICINA-V3)

1. «ok A.1.3» (dopo un errore solo il perché, più domande per concetto a partire dalle unità più ripassate) → `solo_perche` di default (§2.1 punto 1); domande più che raddoppiate. Dopo la misura su O1-O3 il coordinatore ha esteso le domande nuove a **tutte** le unità.
2. «ok A.2» (titoli nuovi, cornice, ripasso con altra domanda, cognomi nuovi dell'Officina, disposizione a colonne, guida dopo un comando, avviso «continua ↓») → tenuti come erano.
3. «ok tutte le tue proposte per A3»: A.3.1 coriandoli solo a fine unità (fatto); A.3.5 togliere «−25 danno» in rosso (fatto); A.3.6 validatori di schema separati (lasciati separati).
4. «per A.3.2 ok ma teniamo conto dei progressi storicizzati in modo da non richiedere domande già superate» → sblocco per prerequisiti con lo storico, O10 dopo O1-O9 (§2.1 punto 5).
5. «Ok A.4.3 e A.4.1, procedi con applicare scelte A.1 e A.3 e poi procedi con A.4.1» → A.4.1 = animazioni del Livello 1 nel nuovo stile (fatto, §2.3). Che cosa fosse A.4.3 il registro del cantiere non lo dice: da chiarire con France se serve.
6. A.3.3 e A.3.4: in quel momento senza una proposta scritta, quindi non applicate e richieste di nuovo.

### 4.2 Messaggio delle 21:15 UTC (valutazioni del pacchetto V3 provato sul PC)

1. «ok A.3.3» (livello 2 anche dopo un livello 1 sbagliato) → fatto (§2.1 punto 7), con l'effetto sui bot di §3 domanda 1.
2. «ok A.3.4» (cast esteso al Livello 1) → fatto (§2.6).
3. Livello 1 «quasi pronto, molto migliorato», con un elenco di correzioni → fatte (§2.7).
4. Livello 2: linguaggio da semplificare radicalmente per manager senza basi, ogni termine spiegato prima dell'uso, istruzioni passo passo, nucleo pratico e parti tecniche bonus non bloccanti, più schede se serve, esplorazione con un agente «studente alle prime armi» via browser → prossimo cantiere (§8).
5. Ha chiesto proposte e valutazioni **prima** di far partire gli agenti, e di aspettare il suo via.

### 4.3 Messaggio delle ~22:15 UTC (vincolante)

1. 5.1 «ok pilota O1 prima degli altri moduli»; 5.2 nucleo/bonus: propone il coordinatore, France approva; 5.3 un modulo si supera con il solo nucleo; 5.4 sigle delle fonti tolte dal testo visibile, ma tracciatura interna completa (non visibile agli studenti) di quale fonte sostiene ogni affermazione; 5.5 ordine: V4 stanotte, poi studente simulato sul Livello 2, poi pilota O1 → prossimo cantiere (§8).
2. 3.1 «ok» P4.3 nuova senza stretta di mano e riscrittura di DA4.3-5 → fatto (L1-CORR-A; la rimozione dell'handshake è verificata sulla specifica MCP 2026-07-28).
3. 3.2 «non capisco» (valori illustrativi P1.6, P6.1, P7.2) → rispiegata in §3 domanda 2.
4. 3.3 un termine = un significato («orchestrazione» come in P4.1) → fatto (§2.7 punto 10).
5. 3.4 sblocco dell'Officina: «stato dell'arte che facilita fruizione e apprendimento» → scelta del coordinatore: resta lo sblocco per prerequisiti (nessun blocco artificiale) più **una** «prossima unità consigliata» in ordine O1→O10 ben evidenziata, parametrica (§2.1 punto 6).
6. 3.5 caso «Ricomincia» prima di V4: accettato ora, da sistemare prima di alpha/beta (§8 punto 7).
7. Alle 22:10 ora di Milano: via libera alle correzioni del Livello 1 del suo elenco.

---

## 5. Da ratificare (fatto dagli agenti, reversibile, in attesa di France)

Per ogni punto la proposta è **tenere così**, salvo dove scritto diversamente.

### 5.1 Regole e motore

1. Sblocco: prerequisiti dichiarati + O10 dopo O1-O9; uno studente nuovo parte con O1, O3, O4 aperte. Per tornare all'Officina tutta aperta: `officina.override_config = {}`.
2. Deroga alpha dello sblocco: in alpha France vede lucchetti e motivi ma può aprire tutto; in beta le pillole chiuse restano chiuse. Nota: «Assumi superato» in alpha scrive nello storico, quindi gli stati di collaudo di France restano «superati» anche in beta.
3. Storico generoso: un percorso completato una volta apre tutto, anche le pillole aggiunte in futuro; una pillola già aperta non si richiude; una pillola in preparazione non blocca.
4. Interruttore nuovo `celebrazione.su_percorso`.
5. Danno: spariscono il chip «−N», il numero volante e la scossa accanto alla barra; resta il tipo d'errore.
6. Riepilogo con `solo_perche`: nascosto anche il perché dei livelli mai posti; testo d'introduzione nuovo.
7. Legenda della mappa: sulle unità chiuse resta la promessa e sotto compare il motivo.
8. A.3.3: il perché del livello 1 arriva con l'esito del livello 2; niente livello 2 se l'errore azzera la salute; il livello 2 dopo un errore vale anche nel ripasso e nel debriefing.
9. Unità consigliata: «non superata» vuol dire nel giro in corso (dopo «Ricomincia» si riparte da PO1.1); una pillola già iniziata più avanti non scavalca la prima aperta; spenta nel Livello 1; criterio alternativo `ordine_percorso` disponibile ma non usato.
10. Server vecchio: controlla anche `corso\*.py` e `config\*.json`; avviso in IT ed EN insieme (la lingua non è ancora nota).
11. Il valore della salute in testata (es. 85/100) resta: da lì si ricava il danno. Proposta: lasciarlo; decidere nel cantiere del Livello 2.

### 5.2 Shell e layout

1. Linguetta «continua ↓» sotto la finestra 3, a destra, alta 20 px, stesso testo della colonna 1; testo nuovo per i lettori di schermo `continua_comandi`.
2. Parametri del criterio 6: margine 8 px, soglia 1 px, attesa 450 ms dopo il cambio di passo.
3. Riga-guida: «Hai premuto» per i bottoni, «Hai cambiato» per gli altri controlli.

### 5.3 Domande dell'Officina (punti di giudizio lasciati dai revisori)

1. Domande che ripetono ciò che il `LEGGIMI` dell'esercizio dice già (DO3.3-14, DO4.4-13, DO4.4-14, DO5.3-8 L1, DO7.1-10, DO7.4-10, DO9.1-18, DO9.1-22, DO9.3-21, DO9.4-14, DO9.4-22): lasciate.
2. Dettagli veri ma non scritti nelle lezioni, deducibili (DO1.1-10 docker stop/start, DO6.4-9 L2, DO6.4-16 L2, DO8.1-15, DO9.3-13, DO9.3-17, DO9.3-22, DO9.3-23, DO9.4-18 L2, DO10.2-32, DO10.4-26): lasciati.
3. DO6.4-1 livello 1 resta facile (domanda di definizione); non aiuta più le altre domande.
4. 13 concetti di O10 hanno 6 domande, non 8 (le strisce restano bilanciate).
5. DO4.3-14: «Codespaces di solito in UTC» viene da una fonte secondaria; il testo dice già «di solito».
6. DO10.2-24: il server filesystem con una radice inesistente forse si ferma all'avvio invece di rispondere «accesso negato»; non verificato in rete.
7. Alcuni distrattori inglesi sono più corti dell'italiano (stesso senso).
8. Glossari: gli autori hanno tolto o sostituito i glossari che rivelavano una risposta (12 in O1-O3, circa 40 in O4-O6, una ventina di fughe in O7-O10); termini nuovi 12 in O1-O3, 28 in O4-O6, 107 in O7-O10, ognuno definito una sola volta.

### 5.4 Lezioni del Livello 1 (scelte minori degli autori)

1. **M1**: nuovi «Decidi tu» in P1.1 (6 richieste) e P1.5 (6 schede, una nuova di tacca 5); P1.2 senza «Decidi tu» (ha già 5 passi); temperatura e finestra di contesto di P1.2 a scelte fisse; tempi delle animazioni nello scenario (8-14 s).
2. **M2**: P2.1 ordine dei blocchi con le frecce (non più trascinamento) solo nel passo `ambiguo`; «Decidi tu» di P2.1 (5 email), P2.2 (5 output con verdetti tutti diversi), P2.3 (`indovina` in fondo, quarta opzione a ogni mossa); P2.4 campo «Budget» spostato prima di «Problema principale»; testi brevi in scena e testi interi nella finestra 4; barra di riproduzione di P2.3 sotto la scena.
3. **M3**: P3.1 nuovo passo «Decidi tu: chi consegna il campo?»; P3.2 risposta tutta uguale = 0 punti; P3.5 ordine fisso delle 4 risposte del «Decidi tu»; colori dai ruoli della palette; testi brevi nuovi in scena.
4. **M4**: «Decidi tu» nuovi in P4.1, P4.2, P4.3, P4.4; P4.2 cassetti da 5 a 6 strumenti; P4.3 nomi abbreviati (`aggiorna_trattativa`, `modello_followup`); P4.5 «da confermare»; P4.4 separatore delle migliaia secondo la lingua.
5. **M5**: P5.2 passo `chiudi` diventato «Decidi tu»; P5.3 un ricordo procedurale nuovo («Risposta ai reclami»); P5.4 e P5.5 senza «Decidi tu»; testi brevi in scena; colori dai ruoli. **P5.5 passo `scadenza`**: con 12 mesi la memoria risulta scaduta mentre i quadretti mostrano ancora 3 ricordi (due prove indipendenti, come nell'originale): proposta lasciare così.
6. **M6**: «Decidi tu» allungati (P6.1 6 casi, P6.2 e P6.3 6 casi, P6.4 5 casi riordinati); P6.1 squadra di 4 specialisti; P6.2 nodo «Persona» nel ciclo; P6.3 campo `comanda`; P6.4 «Qualifier» in inglese.
7. **M7**: P7.1 passo «vetro» prima del «Decidi tu», nomi brevi dei nodi; P7.2 domanda q5 nuova; P7.3 «agente fragile» e situazione s5; P7.4 problema `s_stesso`; P7.5 caso `c_latenza`, barre su scala comune.
8. **M8**: «Prova tu» riscritti come domande; ordine delle opzioni dei «Decidi tu» cambiato (la migliore era sempre la prima); etichette brevi nuove; colori dai ruoli.
9. **M8b**: P8.5 proposta k4 riscritta («senza averlo ancora provato su un campione» → «Dipende dalle prove»); P8.6 blocco buono in posizioni diverse, «Campi richiesti e regola se mancano», tutti i passi partono con i semafori «in attesa».
10. **CORREZIONI-REVISIONE**: P3.5 termine unico «raccoglitore / tray»; P8.1 «una cassaforte, cioè un servizio dedicato»; P2.4 soglia «quasi» = 0,5 nello scenario.
11. **L1-CORR-A**: P4.2 «agente come strumento» (scena «Agente-strumento»), non «agente specialista», che in P4.4 vuol dire altro; P4.3 entrambi i conti si chiamano «collegamenti»; P4.3 nomi delle 3 app solo in scena (per le 500 parole); P2.1 la serie riparte dalla prima a ogni ingresso nel passo; P4.5 EN accorciato.
12. **L1-CORR-B**: P3.1 colori delle stazioni (anche `inchiostro` e `ok`; il colore non è mai il solo segnale); in P3.1 il colore ora dice «quale stazione l'ha scritto» e l'origine del campo sta in parole nella finestra 4; P3.1 campi del «Decidi tu» in fondo alla riga; il blocco «Report» ha lo stesso colore della stazione Email (si può passare a `tenue`); P8.2 tolta `MAX_PUNTI_RIGA`; P7.5 il 2 della «differenza chiara» nello scenario, legato al disegno.

### 5.5 Nomi

1. La tabella del §2.6 punto 3 e i 5 cambi fatti dagli autori: §3 domanda 5.
2. «Rossi» da solo → «Rizzo» anche in DA5.3-1 (cliente qualunque).
3. Aziende nuove: «Brenta Srl», «Vetta Srl», «Sereni Design».
4. Studente d'esempio dei comandi: «studente@scuola.it».
5. Spiegazione «(ciò che l'agente produce…)» alla prima comparsa di «output».

---

## 6. Commit e push

| Commit | Contenuto |
|---|---|
| (questo commit: `git log --oneline -1`) | V4: regole nuove, 638 domande dell'Officina, 38 lezioni del Livello 1 nel nuovo stile, linguetta della finestra 3 e criterio 6, server vecchio, errori con indirizzo, A.3.3, unità consigliata, cast esteso al Livello 1, correzioni di France del 22/11, documenti, KT_CORSO_v04 |
| `4027e7a` | OFFICINA-V3: cornice e cast, anti-memorizzazione, shell del Livello 2, titoli nuovi, KT_CORSO_v03 |
| `0b893f7` | OFFICINA-V2 (2): 40 lezioni, 316 domande, esercizi 7-16, KT_CORSO_v02 |

Il push lo fa France (comandi al §10.4). Il token GitHub non si memorizza: si usa `$env:GH_TOKEN` nella finestra PowerShell.

---

## 7. Da fare sul PC di France

1. **Riportare nel documento benchmark i testi italiani delle pillole.**
   - 1.1 Documento: `F:\A\CD\Game_Development\000_PROGETTO\CORSO_BENCHMARK_STRUTTURA.md` (non è nella sandbox).
   - 1.2 Testi da copiare: i file `DA_RIPORTARE_BENCHMARK_L1_*.md` dentro `C:\Claude_desktop\Game_Development\_scambio_corso\rapporti_v4_v01.tgz`: `DA_RIPORTARE_BENCHMARK_L1_M1-M6_M8.md`, `DA_RIPORTARE_BENCHMARK_L1_M7.md`, `DA_RIPORTARE_BENCHMARK_L1_M8b.md`, `DA_RIPORTARE_BENCHMARK_L1_CORR_A.md`, `DA_RIPORTARE_BENCHMARK_L1_CORR_B.md`, `DA_RIPORTARE_BENCHMARK_L1_CAST.md`.
   - 1.3 Ordine: in quest'ordine. CORR_A sostituisce i testi di P2.1, P2.3, P4.2, P4.3 scritti da M2 e M4; CORR_B sostituisce il testo di P3.1 scritto da M3. L'ultimo vince.
   - 1.4 Perché: `dati\corso_v1.json` è un file **generato**. `strumenti\estrai_corso.py` rifà le pillole leggendo il documento benchmark. Finché il documento ha i testi vecchi, una nuova estrazione rimette in `corso_v1.json` l'italiano vecchio **senza avvisare** (le descrizioni delle animazioni tornerebbero quelle delle scene di prima). L'inglese invece è già nella sua fonte, `strumenti\traduzioni_en_pillole.json`.
2. **Domanda benchmark D8.4-b** (P8.4, livello 2, opzioni a ed e: «Mario Rossi» → «Mario Ventura», «Mario R.» → «Mario V.»), cambiata direttamente in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\dati\corso_v1.json`.
   - 2.1 Le domande `D…` vivono nel JSON, che per loro fa fede: `estrai_corso.py` le conserva dal JSON e confronta con il documento solo l'«impronta» (testo della domanda, risposta corretta, tipo del livello 2). Le opzioni non sono nell'impronta, quindi oggi un'estrazione normale non si ferma e tiene i nomi nuovi.
   - 2.2 Rischio: il documento resta con «Mario Rossi». Se un giorno `corso_v1.json` viene rifatto da zero o da una copia vecchia, tornano i nomi vecchi senza che l'estrattore lo dica. In quel caso diventa rossa `tests\test_cast_corso.py`, che fa da allarme.
   - 2.3 Rimedio: mettere le stesse due frasi nel documento (testo in `DA_RIPORTARE_BENCHMARK_L1_CAST.md`) e annotare la modifica nell'avviso in testa al documento (MANUTENZIONE §2 punto 2).
3. **Dopo aver riportato i testi**: un'estrazione di prova con `CORSO_BENCHMARK_MD` impostata (test di riproducibilità attivo, 0 saltati). Comandi al §10.5.
4. **Verifica a occhio su un browser vero** (non possibile nella sandbox): almeno P3.1, P4.3, P2.1, P2.3, la mappa dell'Officina con l'unità consigliata, l'esito di un errore con il livello 2, la linguetta «continua ↓» con le barre di scorrimento di Windows, schermi stretti sotto 1100 px.

---

## 8. Prossimo cantiere (deciso da France)

1. **Livello 2 semplificato radicalmente** per manager senza basi tecniche.
   - 1.1 **Vocabolario controllato**: ogni termine spiegato prima dell'uso, con un **controllo automatico** (una prova che fallisce se un termine compare prima della sua spiegazione).
   - 1.2 **Istruzioni passo passo esplicite**: che cosa premere, dove, in che ordine; più schede se serve.
   - 1.3 **Nucleo pratico e bonus non bloccante**: il modulo si supera con il solo nucleo (decisione 5.3). La proposta di divisione nucleo/bonus la prepara il coordinatore; France approva (decisione 5.2).
   - 1.4 **Fonti**: sigle tolte dal testo visibile; dentro, una tracciatura completa lezione → frase → fonte, consultabile da France e non visibile agli studenti (decisione 5.4).
2. **Ordine** (decisione 5.5): prima uno **studente simulato alle prime armi** che esplora via browser **tutto** il Livello 2 e annota dove si perde; poi il **pilota sul solo modulo O1** (Docker); poi gli altri moduli (decisione 5.1).
3. **Riscrivere i «perché» che svelano la risposta**. Esempio PO1.1: risposta giusta «L'immagine è la ricetta in sola lettura; il container è una sua esecuzione», perché «Un'immagine è una pila di strati che non cambia; ogni container parte da lei con uno strato scrivibile suo».
4. **Riscrivere i livelli 2 che suggeriscono la risposta del livello 1** (con A.3.3 arrivano subito dopo l'errore). Esempio PO1.1: livello 1 «Alla seconda build, quando Docker riusa uno strato dalla cache?», livello 2 «Perché, se si rifà lo strato 3, si rifanno anche il 4 e il 5?». Non è ancora misurato quante domande lo fanno.
5. Dopo i punti 3 e 4 rimisurare i bot (§10.3).
6. Le domande a France del §3 vanno chiuse prima di partire.
7. **Caso «Ricomincia» prima di V4**, da sistemare prima di alpha/beta: chi ha premuto «Ricomincia» prima di V4 senza aver mai completato il percorso ha perso le pillole superate del giro precedente (allora lo storico non c'era). Per lui le pillole successive restano chiuse finché non rifà quelle. Il codice non le può recuperare; in alpha la deroga lo nasconde.

---

## 9. Baseline delle prove

Numeri dichiarati dall'ultimo rapporto che li ha misurati. La colonna «collaudo finale» la compila il coordinatore da `V4_COLLAUDO_FINALE.md` (nel bundle dei rapporti).

| # | Prova | OFFICINA-V3 (22/11) | V4, ultimo rapporto (fonte) | Collaudo finale |
|---|---|---|---|---|
| 1 | pytest completo | 784 superati, 1 saltato, 1 xfail | 850 superati, 1 saltato, 1 xfail, 165 s (V4_CAST_L1 §8.1) | |
| 2 | pytest `tests` intero | 351, 1 saltato, 1 xfail | 414, 1 saltato, 1 xfail (V4_INTEGRAZIONE_2 §7.1); CAST-L1 ha aggiunto 3 prove, non misurato a parte | |
| 3 | pytest `esercizi\tests` | 433 | non misurato a parte in V4 (è dentro il numero 1) | |
| 4 | `node tests_js\prova_animazioni.mjs` | 1430 | 1598 (V4_CAST_L1 §8.3) | |
| 5 | `node tests_js\misura_testi.mjs` (con `JSDOM_DIR`) | 358 | 359 (V4_CAST_L1 §8.3) | |
| 6 | `node tests_js\kit_animazioni.mjs` | 30 (con `JSDOM_DIR`) | 16 (L1_M1, L1_M5, L1_M6; senza `JSDOM_DIR` dichiarato); con `JSDOM_DIR` non rimisurato | |
| 7 | `node tests_js\shell_config.mjs` | 9 | 15 (V4_CAST_L1 §8.3) | |
| 8 | `inserisci_domande.py --verifica lotto_o*.json` | 316/316 | 638/638 (V4_REVISIONE_DOMANDE_O1O5 e O6O10 §5.1) | |
| 9 | `inserisci_domande.py --verifica lotto_m*.json` | — | 178/178 (V4_CAST_L1 §8.4) | |
| 10 | `prepara_codespaces.py --verifica` | allineato | allineato (V4_CAST_L1 §8.4) | |
| 11 | `flusso_browser.mjs` contro `server_collaudo.py` | 182/0 | 182/0 (V4_CAST_L1 §8.2) | |
| 12 | `flusso_officina.mjs` contro `server_collaudo.py` (server nuovo) | 119/0 | 163/0 (V4_INTEGRAZIONE_2 §7.5) | |
| 13 | `tests_js\layout_chrome.mjs`, tutte le lezioni, 4 risoluzioni, IT | 81 lezioni, 0 difetti | 81 lezioni, 0 difetti, 8944 comandi esaminati (V4_COMANDI_COPERTI §5.1); dopo, giri parziali sulle lezioni ritoccate: 0 difetti (CORREZIONI-REVISIONE, L1-CORR-A, L1-CORR-B, CAST-L1) | |
| 14 | `tests_js\layout_chrome.mjs`, tutte le lezioni, 4 risoluzioni, EN | 81 lezioni, 0 difetti dopo 1 correzione | 81 lezioni, 0 difetti, 8944 comandi (V4_COMANDI_COPERTI §5.2); giri parziali dopo: 0 difetti | |
| 15 | `strumenti\misura_gaming.py --semi 50`, default | bot memoria 54,30% | bot memoria 42,25%, bot casuale 0,10% (V4_INTEGRAZIONE_2 §7.8) | |

---

## 10. Come si prova (PowerShell, PC di France; un comando per blocco)

### 10.1 Controllare il lavoro consegnato

```powershell
cd C:\Claude_desktop\Game_Development\Corso_Agenti_Web
```

```powershell
git status --short | Measure-Object | Select-Object -ExpandProperty Count
```

```powershell
git log --oneline -3
```

### 10.2 Collaudo completo e server

1. Prima di tutto **chiudere il server vecchio**. Perché: il server legge i file della shell dal disco a ogni richiesta, ma il suo codice Python resta quello che aveva quando è partito. Se resta acceso dopo un aggiornamento, il browser riceve la pagina nuova e il server risponde con il codice vecchio: sono nati così «Presentazione mancante» e «Errore: Not Found». Un secondo server sulla stessa porta non parte («porta già occupata») e il browser continua a parlare con il vecchio. Da V4 il server nuovo se ne accorge e mostra solo l'avviso «server di una versione precedente»; il server avviato prima di V4 no.
2. Trovare quale processo tiene la porta 8780:

```powershell
Get-NetTCPConnection -LocalPort 8780 -State Listen -ErrorAction SilentlyContinue | Select-Object OwningProcess
```

3. Se compare un numero, fermare quel processo (al posto di `<numero>` il numero stampato dal comando di prima):

```powershell
Stop-Process -Id <numero>
```

4. Collaudo completo (esito in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo_esito.txt`; alla fine con `S` parte il server):

```powershell
powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo.ps1
```

5. Oppure il solo server, senza collaudo:

```powershell
cd C:\Claude_desktop\Game_Development\Corso_Agenti_Web
```

```powershell
C:\Claude_desktop\Game_Development\Corso_Agenti_Web\.venv\Scripts\python.exe C:\Claude_desktop\Game_Development\Corso_Agenti_Web\server.py
```

6. Aprire `http://127.0.0.1:8780` nel browser e ricaricare con Ctrl+F5. Accesso: **email qualsiasi**, codice **`DEMO-AGENTI`**. «Livello 2 · Officina» sta in fondo alla barra laterale. Alla prima entrata nell'Officina compare il briefing; sulla mappa compare «Prossima unità consigliata».

### 10.3 Misura con i bot (facoltativa, circa 7 minuti)

```powershell
C:\Claude_desktop\Game_Development\Corso_Agenti_Web\.venv\Scripts\python.exe C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\misura_gaming.py --semi 50 --uscita C:\temp\misura_gaming
```

Risultato in `C:\temp\misura_gaming\misura_gaming.json` e a video.

### 10.4 Applicare il bundle e fare il push (lo fa France)

Il coordinatore consegna il bundle in `C:\Claude_desktop\Game_Development\_scambio_corso\` (nome previsto `corso_v4_v01.bundle`; se il nome è diverso, vale quello del messaggio di consegna).

```powershell
cd C:\Claude_desktop\Game_Development\Corso_Agenti_Web
```

```powershell
git bundle verify C:\Claude_desktop\Game_Development\_scambio_corso\corso_v4_v01.bundle
```

```powershell
git pull --ff-only C:\Claude_desktop\Game_Development\_scambio_corso\corso_v4_v01.bundle main
```

```powershell
git fetch origin
```

```powershell
git log --oneline origin/main..main
```

```powershell
git push https://FranceGit:$($env:GH_TOKEN)@github.com/FranceGit/Corso_Agenti_Web.git main
```

### 10.5 Estrazione di prova dopo aver aggiornato il documento benchmark (§7)

```powershell
cd C:\Claude_desktop\Game_Development\Corso_Agenti_Web
```

```powershell
C:\Claude_desktop\Game_Development\Corso_Agenti_Web\.venv\Scripts\python.exe C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\estrai_corso.py F:\A\CD\Game_Development\000_PROGETTO\CORSO_BENCHMARK_STRUTTURA.md
```

```powershell
git diff --stat dati
```

Atteso: l'estrattore dice «domande conservate» e `git diff --stat dati` non mostra differenze (i testi del documento ora coincidono con quelli già scritti nel JSON). Se mostra differenze, un testo non è stato riportato bene: non committare, ripristinare con il comando qui sotto e ricontrollare il documento.

```powershell
git checkout -- dati
```

### 10.6 Ripristino

1. Tornare a OFFICINA-V3: `git reset --hard 4027e7a` (solo se serve davvero; il commit V4 resta raggiungibile con `git reflog`).
2. Spegnere le novità senza toccare il codice (tutto in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\config\piattaforma.json`):
   - 2.1 `domande.riscontro_dopo_errore` = `"opzione_e_perche"` (torna a mostrare la risposta giusta);
   - 2.2 `domande.l2_dopo_l1_errata` = `false` (livello 2 solo dopo un livello 1 giusto);
   - 2.3 `officina.override_config` = `{}` (Officina tutta aperta, niente unità consigliata);
   - 2.4 `presentazione.celebrazione.su_spicchio` = `true`; `presentazione.danno_salute.mostra_numero` = `true`.
3. Backup della cartella di lavoro della sessione cloud: `C:\Claude_desktop\Game_Development\_scambio_corso\` (file `backup_cantiere_v*.tgz`, il numero più alto è il più recente).

---

## 11. Punti aperti ereditati da `KT_CORSO_v03.md` (§9 e §7)

### 11.1 Dal §9 di v03

| v03 §9 | Tema | Stato al 23/11/2026 |
|---|---|---|
| 1 | Dopo un errore la risposta giusta? | **Risolto**: solo il perché (A.1.3) |
| 2 | Ripasso con altra domanda, tentativo con non viste | **Risolto**: tenuti (A.2) |
| 3 | Titoli nuovi | **Risolto**: tenuti (A.2) |
| 4 | Cornice, briefing, chiusura d'unità | **Risolto**: tenuti (A.2) |
| 5 | Coriandoli solo a fine unità | **Risolto** (A.3.1) |
| 6 | Unità aperte tutte insieme | **Risolto**: prerequisiti + storico + unità consigliata (A.3.2, decisione 3.4) |
| 7 | Aiuti che calano unità dopo unità | Aperto |
| 8 | Livello 2 anche dopo un livello 1 sbagliato | **Fatto** (A.3.3); resta la domanda sui bot (§3 domanda 1) |
| 9 | Unità chiusa solo con l'esercizio superato | Aperto (oggi bastano le 4 pillole) |
| 10 | Sfida di fine unità | Aperto (proposta: dopo la semplificazione del Livello 2) |
| 11 | «Non lo so ancora» e «quanto sei sicuro?» | Aperto (proposta: versione gamificata) |
| 12 | Domanda d'anteprima prima di ogni pillola | Aperto (proposta: aspettare) |
| 13 | Mentore di fantasia e «agente difettoso» | Aperto (proposta: versione gamificata) |
| 14 | Spostare O6 al secondo posto | Aperto (proposta: no) |
| 15 | Unità su memoria/RAG, più agenti, modello come giudice | Aperto (proposta: Livello 3 o unità facoltative) |
| 16 | Fondere PO6.4 in PO6.2 | Aperto: da valutare dentro la semplificazione del Livello 2 |
| 17 | Danno senza numero e senza rosso | **Risolto** (A.3.5); resta il valore della salute in testata (§5.1 punto 11) |
| 18 | Più domande per concetto | **Risolto**: 638 domande, almeno 8 per concetto |
| 19 | Registrare dove gli studenti abbandonano | Aperto (serve una regola sui dati personali) |
| 20 | B1 colonne/carta di stile, B9 «continua ↓» | **Risolto** (A.2: «disposizione/guida/continua» ok) |
| 21 | Soglia del bot che ricorda (5%) non raggiunta | Aperto: oggi 42,25% con A.3.3, 25,10% senza (§3 domanda 1; §8 punti 3-5) |
| 22 | Due validatori di schema non unificati | **Risolto**: restano separati (A.3.6) |
| 23 | Gianni Kumar e Lisa Andreoli | Chiuso già in v03 |
| 24 | Estendere il cast al Livello 1 | **Fatto** (A.3.4, CAST-L1); restano la ratifica dei nomi e i cognomi nell'Officina (§3 domande 5 e 6) |
| 25 | «Assistente libero» come nome del componente | Aperto: resta in `esercizi\assistente\configurazione.py`, `backend.py`, `assistente.json` |
| 26 | Esito del collaudo del Livello 2 e ordine dei cantieri | **Risolto**: France ha provato V3 e ha deciso il prossimo cantiere (§8) |

### 11.2 Dal §7 di v03 (aperture)

1. Collaudo del Livello 2 da parte di France: fatto sul pacchetto V3; nuovo giro dopo la semplificazione.
2. Decisione sul riscontro dopo l'errore: fatto.
3. Foto su Chrome in inglese: `layout_chrome` in EN su tutte le 81 lezioni a 4 risoluzioni, 0 difetti. Resta la verifica a occhio su un browser vero (§7 punto 4).
4. Pubblicazione del repo studente (`C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PUBBLICA_OFFICINA.cmd`, guida in `KT_CORSO_v01.md` §8.4) e prova in un Codespace vero: aperto. Mai visti ancora: Docker vero, Codespace vero, Groq vero.
5. Animazioni del Livello 1 nel nuovo stile: **fatto** (38 lezioni).
6. Cantieri futuri approvati in linea di principio: versione PDF, assistente della piattaforma, sostituire patowari con un CRM didattico originale MIT dopo la beta: aperti.
7. Pulizie tecniche:
   - 7.1 `ciclo_agente` fra le lezioni senza riassunto: **risolto** (lista vuota);
   - 7.2 palette del kit come costanti nel kit: aperto;
   - 7.3 buco nella numerazione dei concetti dell'Officina (manca CO41): aperto;
   - 7.4 generatori delle lezioni O10 fuori dal repo divergenti (fanno fede i JSON del repo): aperto; in più, i generatori delle domande nuove (`_lavoro\v4_domande_piu*`) non hanno le correzioni dei revisori (fanno fede i lotti JSON);
   - 7.5 fisica dei coriandoli (gravità, velocità) ancora nel codice della shell: aperto;
   - 7.6 `CONTRATTO_CONTENUTI_OFFICINA.md` dice ancora «316 domande» (righe 5 e 72): da aggiornare a 638;
   - 7.7 `esercizi\webapp\esercizi.js` ha un suo `errore()` che non mostra ancora indirizzo e stato: aperto.
8. Prima della **beta**: spegnere `alpha.modalita_alpha` (con la deroga dello sblocco che smette di valere) e sistemare il caso «Ricomincia» prima di V4 (§8 punto 7).

---

## 12. Regole di casa (in breve)

Valgono le regole vitali di `KT_CORSO_v01.md` §5.1 e quelle di `KT_CORSO_v02.md` §5 e `KT_CORSO_v03.md` §5: file generati mai a mano (domande ← lotti con `strumenti\inserisci_domande.py`; `codespaces_modello\` ← `strumenti\prepara_codespaces.py`; testi delle pillole del Livello 1 ← documento benchmark); regola delle risposte 3/4/5/7; due livelli a scelta multipla, mai domande aperte; config-first con `_why`; mai ripieghi silenziosi; lezioni ≤500 parole per ciascuna lingua; nomi di persona dell'Officina solo dal cast; mai abbassare una soglia di `verifica_robustezza`; push sempre di France; decisioni di prodotto mai in autonomia.
Nuove in V4:
1. **Un cognome = un solo personaggio in tutto il corso**, anche nel Livello 1 (`tests\test_cast_corso.py`, `config\regola_cast_corso.json`).
2. **Nessun valore di contenuto nel codice delle animazioni**: soglie, numeri di elementi e punteggi stanno nello scenario della lezione, con `_why`; chiave mancante = errore esplicito.
3. **«Prova tu»** dice dove agire (finestra 3, con il nome), in che ordine, e dove guardare (finestra 2 o 4), senza dare il risultato.
4. **«Decidi tu» non indovinabili**: nessuna risposta fissa o sequenza dell'elenco fa il pieno; le prove della lezione lo controllano.
5. **Un termine = un significato** in tutto il corso.
6. Ogni ritocco a un testo di pillola del Livello 1 produce un file `DA_RIPORTARE_BENCHMARK_*.md` da riportare nel documento benchmark.

---

## 13. Trappole (in aggiunta a `KT_CORSO_v01.md` §11, `KT_CORSO_v02.md` §10, `KT_CORSO_v03.md` §10)

| Trappola | Cosa succede | Regola |
|---|---|---|
| Server lasciato acceso durante un aggiornamento | «Presentazione mancante», «Not Found»; da V4 la pagina mostra solo l'avviso del server vecchio | chiudere il server e riavviarlo (§10.2) |
| `estrai_corso.py` lanciato prima di riportare i testi nel documento benchmark | in `corso_v1.json` tornano in silenzio le descrizioni vecchie delle animazioni | prima il §7, poi l'estrazione |
| Lotti di domande rigenerati dai sorgenti degli autori (`_lavoro\v4_domande_piu*`) | si perdono le correzioni dei revisori | fanno fede i lotti JSON del repo |
| Nome di persona nuovo nel Livello 1 con un cognome del cast | `tests\test_cast_corso.py` rosso | scegliere un cognome che non è nel cast |
| Parametri dello sblocco cambiati nella config generale | cambiano anche il Livello 1 | per la sola Officina usare `officina.override_config` |
| Prova del bot memoria che diventa rossa con «XPASS strict» | non è un guasto: l'obiettivo è raggiunto | togliere il marcatore `xfail` e dichiararlo |
| Prove comuni (`prova_animazioni`, `misura_testi`) con più lezioni in lavorazione | si fermano alla prima lezione rossa di qualunque modulo | durante il lavoro parallelo provare la propria lezione da sola; a fine lavoro la suite intera |

---

## 14. Prime 3 mosse di chi riprende

1. Leggere questo KT e la sezione V4 di `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md`; far chiudere a France il server vecchio e lanciare `collaudo.ps1` (§10.2); confrontare con il §9.
2. Fare a France le 6 domande del §3, una per volta, con l'esempio, e aspettare il suo via; far ratificare il §5; ricordargli il §7 (documento benchmark).
3. Aprire il prossimo cantiere (§8): proposta di divisione nucleo/bonus del Livello 2 da far approvare, studente simulato sul Livello 2, poi pilota su O1.
