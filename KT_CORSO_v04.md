# KT_CORSO_v04 — Documento di passaggio del Corso Agenti AI interattivo

Data: 23/11/2026, a chiusura del cantiere **V4** (22-23/11/2026); aggiornato dopo i commit `86fe338` e `57339f9` con il lavoro, le decisioni e il collaudo finale del 23/11. Sostituisce `KT_CORSO_v03.md` come documento corrente; v03 resta nel repo com'è, come storia.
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
| Rapporti del cantiere V4 | `C:\Claude_desktop\Game_Development\_scambio_corso\rapporti_v4_v01.tgz` (consegnato dal coordinatore; estratto in `C:\Claude_desktop\Game_Development\_scambio_corso\rapporti_v4_v01\`) | un rapporto per agente: `V4_REGOLE.md`, `V4_DOMANDE_PIU*.md`, `V4_VERIFICA_DOMANDE.md`, `V4_REVISIONE_DOMANDE_*.md`, `L1_M1.md` … `L1_M8b.md`, `V4_INTEGRAZIONE.md`, `V4_COMANDI_COPERTI.md`, `V4_REVISIONE_FRESCA.md`, `V4_CORREZIONI_REVISIONE.md`, `V4_DIAGNOSI_ERRORI.md`, `V4_L1_CORR_A.md`, `V4_L1_CORR_B.md`, `V4_INTEGRAZIONE_2.md`, `V4_CAST_L1.md`, `V4_COLLAUDO_FINALE.md`, `V4_FIX_FINALI.md`, `L1_P33.md`, `V4_L2_NON_SUGGERISCE_O1O5.md`, `V4_L2_NON_SUGGERISCE_O6O10.md`, `V4_L2_NON_SUGGERISCE_L1.md`, `V4_DOMANDE_CHIUSURA.md`; `V4_COLLAUDO_FINALE_2.md`, `V4_BENCHMARK_AUTO.md`; nella sottocartella `ritocchi\`: i testi `DA_RIPORTARE_BENCHMARK_*.md` e il file `ritocchi_benchmark_D.json` (solo storia: per il documento basta lo script del §7.1) |
| Livello 2: proposta e pilota | fuori dal repo, nel tgz dei rapporti: `C:\Claude_desktop\Game_Development\_scambio_corso\rapporti_v4_v01\livello2\` (proposta) e `C:\Claude_desktop\Game_Development\_scambio_corso\rapporti_v4_v01\pilota\` (rapporti del pilota) | `SINTESI_STUDENTE_SIMULATO_v01.md`, `PROPOSTA_NUCLEO_BONUS_v01.md`, `VOCABOLARIO_CONTROLLATO_v01.md` (+ `.json`), `PIANO_PILOTA_O1_v01.md`; rapporti `PILOTA_PIATTAFORMA.md`, `PILOTA_O0.md`, `PILOTA_O1_NUCLEO.md`: sintesi al §8 |

---

## 1. Stato in dieci righe

1. Piattaforma web **«Costruire agenti AI per CRM, marketing e lead generation»** (FastAPI + webapp JS senza librerie, IT/EN, contenuti dietro accesso), in modalità **alpha**.
2. **Il V4 consegnato** sta sopra `4027e7a` (OFFICINA-V3) ed è fatto di tre commit: `86fe338` («CORSO-V4 (candidato)»), `57339f9` (allineamento del documento benchmark con un solo comando) e un commit di soli documenti del coordinatore (ultimo commit: vedi `git log -1`). Il push lo fa France (§10.4).
   - 2.1 Pacchetto: `C:\Claude_desktop\Game_Development\_scambio_corso\corso_v4_v01.bundle`.
   - 2.2 Rapporti: `C:\Claude_desktop\Game_Development\_scambio_corso\rapporti_v4_v01.tgz`. Dentro c'è una cartella `rapporti_v4_v01\` con `rapporti\`, `ritocchi\`, `livello2\`, `studente_simulato\`, `pilota\` e `REGISTRO_OFFICINA_V2.md`.
3. **Regole nuove** (decisioni di France del 22/11/2026): dopo un errore solo il «perché»; ripasso con un'altra domanda dello stesso concetto; coriandoli solo a fine unità e a fine percorso; danno alla salute senza numero; Officina che si apre per prerequisiti, con lo storico e una «prossima unità consigliata»; livello 2 della domanda anche dopo un livello 1 sbagliato (A.3.3, **resta accesa**: decisione del 23/11).
4. **Livello 2 «Officina»**: 638 domande (erano 316), almeno 8 per concetto, rilette a contesto fresco e corrette; poi **riviste tutte** perché il livello 2 non suggerisca la risposta del livello 1 (§2.10).
5. **Livello 1**: **40 lezioni interattive**, una per pillola, tutte nel nuovo stile. Nuova la lezione di P3.3 (`strati_scheda`). Correzioni chieste da France la sera del 22/11; P2.1 «Genera 5 volte» ora cambia a vista a ogni pressione; cast esteso al Livello 1 (19 rinomine).
6. **Domande dei due livelli**: «il livello 2 non suggerisce il livello 1» (272 + 366 domande dell'Officina e 178 + 120 del Livello 1 lette); glossario con **una sola definizione per termine** in ciascun livello; domande benchmark ritoccate con il nuovo strumento `strumenti\applica_ritocchi_benchmark.py`.
7. **Shell**: linguetta «continua ↓» nella finestra 3; controllo «server vecchio»; errori con metodo, indirizzo e stato HTTP; la pagina riparte **dall'alto** quando cambiano vista, livello o pillola.
8. **Prove nuove**: `tests_js\corse_interrotte.mjs` (comandi premuti a corsa in moto, 82 lezioni, 0 errori); prova del cast senza distinzione di maiuscole; coerenza del glossario del Livello 1; prova dello strumento dei ritocchi benchmark.
9. **Collaudo finale VERDE** su `86fe338` (tutte le prove, 82 lezioni su Chrome IT ed EN con 0 difetti: §9). Dopo, `57339f9` ha aggiunto lo strumento del benchmark: pytest completo ripetuto sul commit finale: `884 passed, 1 skipped, 1 xfailed in 158.45s` (§9).
10. In attesa di **France**: una sola decisione, l'approvazione della proposta per il Livello 2 (§3); i compiti sul suo PC (§7). Il pilota O0 + O1 è a metà: contenuti scritti, integrazione da fare (§8.4).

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
7. **A.3.3, livello 2 anche dopo un livello 1 sbagliato** (INTEGRAZIONE-2): `domande.l2_dopo_l1_errata` = `true`. Il livello 1 sbagliato resta un errore (striscia non pulita, ripasso, aiuti, danno). Il perché del livello 1 arriva nell'esito del livello 2 (`perche_livello1`). Se l'errore azzera la salute, il livello 2 non si pone. **Effetto sui bot: §2.8.** Il 23/11 France ha deciso di tenerla accesa.

### 2.2 Domande dell'Officina: da 316 a 638

1. Tre agenti DOMANDE-PIÙ hanno scritto 88 (O1-O3) + 72 (O4-O6) + 159 (O7-O10) domande nuove; la revisione ne ha aggiunte 3 in O9. Totale 638, misurato in `dati\officina\corso_officina.json`.
2. Ogni concetto ha almeno 8 domande (misura di V4 INTEGRAZIONE: 64 concetti, minimo 8, massimo 24, media 10).
3. **Verifica a contesto fresco** (`V4_VERIFICA_DOMANDE.md`): tutti i fatti incerti confermati sulle fonti primarie (URL nel rapporto); campione di 40 domande, 34 senza difetti; 21 domande corrette, 3 fughe del materiale esistente chiuse.
4. **Revisione completa** in due metà: O1-O5 (136 domande lette, 16 corrette) e O6-O10 (186 lette, 15 corrette). Nessuna risposta marcata giusta era sbagliata; i difetti erano distrattori «veri a metà», due domande con due risposte giuste, due domande che davano la soluzione di un esercizio.
5. **PO3.3 allineata all'esercizio 9**: tre azioni (`contact:read`, `activity:create`, `timeline:read`), non due.
6. Attenzione: i sorgenti degli autori (`_lavoro\v4_domande_piu*\gen.py` e `src_*.py`, fuori dal repo) **non** hanno le correzioni. Fanno fede i lotti JSON in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\domande_autori\lotto_o*_piu.json`.

### 2.3 Livello 1 nel nuovo stile (agenti L1-STILE M1 … M8b)

1. 38 lezioni rifatte con il kit delle animazioni (con P1.3 di V3 e la nuova P3.3 del §2.10 sono 40, una per pillola): una sola composizione per lezione, «Avvia» nella finestra 3, niente avvio automatico, stato iniziale «in attesa», testi solo dallo scenario IT/EN, nessun colore nel codice.
2. «Prova tu» riscritti come domande che non anticipano l'esito; «Decidi tu» nuovi o allungati e non indovinabili (nessuna risposta fissa o sequenza fa il pieno).
3. Le due lezioni prima escluse dalle regole (`ciclo_agente` P1.3, `strumenti_agente` P4.1) ora hanno il riassunto e rispettano tutte le regole: `regole_lezioni.componenti_senza_riassunto` = `[]`; deroga di un solo concetto prerequisito per lezione in `regole_lezioni.concetti_prerequisiti_ammessi`.
4. Riga-guida dopo un comando: «Hai premuto «Avvia»» per i bottoni, «Hai cambiato …» per cursori, caselle e menu.
5. Testi `animazione.progetto` delle pillole aggiornati in `dati\corso_v1.json` e `strumenti\traduzioni_en_pillole.json` con lo strumento `strumenti\applica_ritocchi_l1.py` (portato nel repo da FIX-FINALI). **L'italiano va riportato nel documento benchmark sul PC di France: lo fa lo script del §7.1.**
6. **Revisione a contesto fresco** del Livello 1 (`V4_REVISIONE_FRESCA.md`): 36 lezioni (P8.5 e P8.6 escluse, erano ancora in lavorazione), 0 id di passo mancanti, concetti identici agli originali; nella tabella del rapporto 28 OK, 3 da correggere (P3.5, P4.4, P5.1: corrette da CORREZIONI-REVISIONE), 5 da far decidere (P1.6, P4.2, P4.3, P6.1, P7.2: tutte chiuse, §4).
7. Valori di contenuto che stavano nel codice JS spostati nello scenario con il loro `_why` (P5.1, P4.4, P3.1, P2.4, P4.3, P2.1, P1.5, P8.2, P7.5).

### 2.4 Comandi coperti nella finestra 3 (agente COMANDI-COPERTI)

1. Difetto trovato: a 1280×800 e 1440×900 il pulsante fisso in fondo alla finestra 3 copriva dei comandi, e in molte lezioni dei due livelli i comandi sotto la piega non avevano nessun segnale.
2. Correzione comune in `webapp\app.js`, `webapp\app.css`, `config\interfaccia.json`: linguetta «continua ↓» appesa sotto la finestra 3 (visibile solo se sotto c'è altro; il clic scorre di una schermata) e `scroll-padding` che tiene il comando portato in vista sopra il pulsante fisso.
3. Nuovo **criterio 6** di `tests_js\layout_chrome.mjs`: ogni comando della finestra 3 è in vista, oppure la linguetta è visibile e il comando, portato in vista, sta intero e scoperto. Variante severa disponibile e spenta: `coperto_in_apertura_sempre_difetto` (scelta chiusa il 23/11, §4.4).
4. Esito misurato: 81 lezioni × 4 risoluzioni, IT ed EN, 8944 comandi esaminati, 0 difetti. Collaudo finale (con P3.3): 82 lezioni, 9056 comandi per lingua, 0 difetti.

### 2.5 Server vecchio ed errori comprensibili (diagnosi, poi INTEGRAZIONE-2)

1. **Diagnosi** dei due errori visti da France («Presentazione mancante» e «Errore: "Not Found"» entrando nel Livello 2): una sola causa. Nel browser girava `app.js` nuovo (4027e7a), ma rispondeva un processo server Python di una versione precedente, rimasto acceso, che non aveva le rotte `/api/presentazione` e `/api/officina/cornice`. Il codice di 4027e7a avviato pulito risponde 200 su tutte le rotte.
2. **Controllo «server vecchio»** (`server.controllo_versione`): all'avvio il server calcola l'impronta dei file della shell, di `corso\*.py` e `config\*.json`. Se cambiano con il server acceso, la pagina mostra solo l'avviso «Il server in esecuzione è di una versione precedente ai file del corso: chiudi la finestra del server, riavvialo e ricarica questa pagina.» Vale per i server avviati da questa versione in poi.
3. **`errore()` della shell**: mostra metodo, indirizzo, stato HTTP e messaggio (es. «la richiesta GET /api/presentazione ha risposto 404 (indirizzo sconosciuto al server: …)»).
4. **`acceso`** della shell: un valore non booleano in `presentazione` ora dà un avviso che nomina la chiave (prima falso in silenzio).

### 2.6 Cast esteso al Livello 1 (agente CAST-L1, decisione A.3.4)

1. Regola: **un cognome = un solo personaggio in tutto il corso**. Prova nuova `tests\test_cast_corso.py` con la config `config\regola_cast_corso.json`. Prima delle rinomine la prova trovava 147 comparse; dopo è verde.
2. Rinomine applicate solo nelle fonti (lezioni, lotti `lotto_m*.json`, dati e generatori degli esercizi 1-6, script del laboratorio); file generati rifatti con i loro strumenti.
3. Tabella dei nomi (chiusa il 23/11: restano questi, non si cambiano più; §4.4). Dopo il collaudo è stata corretta anche la forma tutta maiuscola «giulia NERI» → «giulia PAGANI» in P3.1 (V4_FIX_FINALI §1):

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
5. La domanda benchmark **D8.4-b** è stata cambiata direttamente in `dati\corso_v1.json` (due opzioni del livello 2). Compito sul PC: §7.1 (lo script `strumenti\allinea_benchmark.ps1` la riporta nel documento).

### 2.7 Correzioni chieste da France la sera del 22/11 (dopo aver provato il pacchetto V3)

1. Riga-guida «Hai cambiato «Avvia»» → «Hai premuto «Avvia»» (INTEGRAZIONE, §2.3 punto 4).
2. P2.1 «Genera 5 volte» dava numeri fissi → 4 serie scritte nello scenario che ruotano a ogni pressione; il numero di generazioni viene da `parametri.generazioni` (L1-CORR-A). Il collaudo ha visto che al passo 4 due pressioni sembravano ancora uguali: seconda correzione al §2.10 punto 6.
3. «Presentazione mancante» all'avvio e a «Torna alla mappa», ed «Errore: Not Found» premendo Livello 2 → server vecchio acceso sul PC (§2.5); ora c'è il controllo e l'errore dice l'indirizzo.
4. «Uscita dell'agente» → «output» (§2.6 punto 4).
5. P3.1 stazioni e scheda poco chiare → scena rifatta: la stazione che lavora si riempie e si ingrandisce, la scheda ha una riga per stazione nell'ordine del nastro, i campi volano dalla stazione alla sua riga (L1-CORR-B).
6. P3.3 senza lezione? → ora ha una lezione interattiva vera, `strati_scheda` (§2.10 punto 5).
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
6. Misura ripetuta a fine V4, dopo tutte le correzioni alle domande (V4_DOMANDE_CHIUSURA §9, 433 s): tutte le righe identiche, default 42,25% (bot che ricorda) e 0,10% (bot casuale).

### 2.9 Test cambiati e aggiunti

L'elenco completo, con il motivo di ogni modifica, sta nella sezione V4 di `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md`. In breve:
1. File di test nuovi: `tests\test_v4_regole.py`, `tests\test_v4_integrazione_2.py`, `tests\test_cast_corso.py` (con `config\regola_cast_corso.json`), `tests\test_ritocchi_benchmark.py`, `tests_js\corse_interrotte.mjs`, `tests_js\lezioni\strati_scheda.mjs`.
2. Prove nuove dentro file esistenti: `tests\test_domande_autori.py::test_glossario_del_livello1_coerente`; criterio 6 di `tests_js\layout_chrome.mjs`; `tests_js\shell_config.mjs` (9 → 15); `esercizi\collaudo\flusso_officina.mjs` (119 → 165 passi); prove di P2.1 rafforzate in `tests_js\lezioni\costruttore_istruzioni.mjs`; prove riscritte con le lezioni del Livello 1.
3. Più severe: `tests\test_lezioni.py` senza l'eccezione di P3.3 (ogni pillola del Livello 1 ha la sua lezione); prova del cast senza distinzione di maiuscole.
4. Adattate (stesse asserzioni): `tests\test_catalogo.py`, `tests\test_upgrade_domande.py`, `tests\test_laboratorio.py` costruiscono la «pillola senza lezione» togliendo `strati_scheda.json` da una copia dei dati.
5. Nessuna soglia abbassata; lo xfail del bot che ricorda resta (cambia solo il motivo scritto, 42,25%).

### 2.10 Lavoro del 23/11/2026 (dopo le decisioni di France della notte)

1. **Il livello 2 non suggerisce la risposta del livello 1** (tre agenti, poi DOMANDE-CHIUSURA). Tre difetti cercati: A = il livello 2 rivela il livello 1; B = il «perché» di un'opzione sbagliata indica la giusta; C = il glossario rivela la risposta.
   - 1.1 Officina O1-O5: 272 domande lette, 207 corrette (A 97, B 127, C 95; 105 voci di glossario tolte) — `V4_L2_NON_SUGGERISCE_O1O5.md` §1.
   - 1.2 Officina O6-O10: 366 lette, 225 corrette (A 173, B 15, C 107) — `V4_L2_NON_SUGGERISCE_O6O10.md` §1.
   - 1.3 Livello 1, domande d'autore: 178 lette, 123 corrette (A 76, B 41, C 39) — `V4_L2_NON_SUGGERISCE_L1.md` §2.
   - 1.4 Livello 1, domande benchmark: 120 lette; 32 livelli 2 riformulati e 122 opzioni di livello 2 adattate — `V4_DOMANDE_CHIUSURA.md` §6.
   - 1.5 Mai toccati: testo e opzioni del livello 1, risposta giusta, id, tipo dei distrattori.
   - 1.6 Restano alcuni casi «per costruzione»: il livello 2 lavora sullo stesso punto e non si trova un caso nuovo senza cambiare il concetto (elenchi nei tre rapporti, §3 o §5; per i benchmark `V4_DOMANDE_CHIUSURA.md` §6.8).
2. **Glossario coerente**: 0 termini con più definizioni nell'Officina (791 voci, 339 termini) e nel Livello 1 (415 voci, 227 termini). Ogni domanda dell'Officina ha almeno una voce. Prova nuova per il Livello 1. Restano «client» e «traccia» con un senso diverso fra i due livelli (la prova è per livello).
3. **Domande benchmark** (le 120 `D…` di `dati\corso_v1.json`): 296 ritocchi su 105 domande, già scritti nel JSON; **130 vanno anche nel documento benchmark** (§7.1). Strumento nuovo `strumenti\applica_ritocchi_benchmark.py`, che scrive il JSON. Nel documento li porta lo script `strumenti\allinea_benchmark.ps1` (§2.11), non questo strumento: sul documento vero si sarebbe fermato. Corretti anche due difetti d'autore: DA3.5-2 (due risposte giuste) e DA3.4-2 (livello 2 in contrasto con il livello 1).
4. **Corse interrotte** (FIX-FINALI): il collaudo aveva trovato un errore JavaScript in P6.2 premendo un comando a corsa in moto. Nuova prova `tests_js\corse_interrotte.mjs`: in ogni lezione dei due livelli, in ogni passo, IT ed EN, preme «Avvia» e subito dopo ogni comando visibile. Ha trovato e fatto correggere anche P1.2, PO2.4, PO1.4, PO4.2; altri 21 punti dello stesso tipo corretti in 15 file. Esito: 82 lezioni, 4898 coppie, 0 errori. Nuova regola: dopo ogni `await` di un'animazione si controlla l'esito.
5. **Lezione di P3.3** «Gli strati della scheda» (`strati_scheda`, decisione del coordinatore del 23/11): tre strati della scheda del lead (scritto da lui, trovato in una fonte, dedotto dal modello), etichette, email con avviso «ipotesi come fatto», dati che scadono, regole sui dati, «Decidi tu» non indovinabile. 454 parole IT, 496 EN. Le 5 domande di P3.3 ora portano ai passi della lezione.
6. **P2.1 «Genera 5 volte», seconda correzione** (`V4_L1_CORR_A.md` §6): ora ruotano anche i tipi di email; il contatore e le lettere cambiano a ogni pressione; sotto ogni barra c'è il numero di parole; compare «generazione n. 2, n. 3…». Prove rafforzate.
7. **Pagina in cima**: cambiando vista, livello o pillola la pagina riparte dall'alto (prima la mappa dell'Officina si apriva già scorsa). Il riquadro «Prossima unità consigliata» in inglese non va più a capo in una colonna stretta.
8. **Pulizie**: «giulia NERI» → «giulia PAGANI» in P3.1 (prova del cast ora senza distinzione di maiuscole); `CONTRATTO_CONTENUTI_OFFICINA.md` dice 638 domande; `strumenti\applica_ritocchi_l1.py` ora è nel repo.

### 2.11 Allineamento del documento benchmark con un solo comando (commit `57339f9`, agente BENCHMARK-AUTO)

1. **Perché.** Il vecchio §7.1 aveva due parti: una automatica per le domande e una a mano per 37 pillole. In più la parte automatica si sarebbe **fermata** sul documento vero: il 16/11 molte opzioni erano state riscritte solo nel JSON, quindi il «testo vecchio» atteso non era quello del documento (stima: 35 errori, nessuna scrittura).
2. **Che cosa c'è ora.** Uno script solo, `strumenti\allinea_benchmark.ps1` (prova; con `-Applica` prova, applicazione ed estrazione di controllo). Porta nel documento 167 testi: 37 progetti delle animazioni, 32 domande di livello 2, 97 opzioni di livello 2, 1 «perché». Accetta come «vecchio» ogni testo che quel campo ha avuto nella storia del JSON. Istruzioni: §7.1.
3. **File nuovi:** `strumenti\allinea_documento_benchmark.py`, `strumenti\prepara_ritocchi_documento.py`, `strumenti\documento_da_json.py`, `strumenti\allinea_benchmark.ps1`, `strumenti\ritocchi_v4\ritocchi_documento_v4.json` (167 voci, generato), `strumenti\ritocchi_v4\ritocchi_benchmark_D.json`. Cambiato: `strumenti\applica_ritocchi_benchmark.py` (solo una funzione estratta, comportamento uguale).
4. **Prove:** nuovo `tests\test_allinea_documento_benchmark.py`, 21 prove (copertura dei tre strumenti nuovi 92%). Prova di verità: documento ricostruito al commit `4027e7a`, allineato, riestratto: **identico** al JSON di oggi; seconda volta 0 sostituzioni.
5. **Limiti:** lo script PowerShell non è stato controllato da un interprete (§7.1 punto 8); restano circa 347 opzioni diverse nel documento, precedenti al V4 (§7.1 punto 9).

---

## 3. Decisioni aperte di France

Il 23/11 France ha chiuso tutte le domande della versione precedente di questo documento (§4.4). Resta **una sola** decisione aperta:

1. **Approvare la proposta per il Livello 2** (scelte S1-S5, con la raccomandazione): §8.3. Finché France non approva, il pilota O1 resta una prova nella cartella del ramo `pilota_o1` e non entra nel corso.

Nessun'altra domanda. I punti che i rapporti lasciavano «da ratificare» sono dettagli (nomi, numeri d'esempio, testi brevi, colori): li ha scelti il coordinatore e sono elencati al §5, reversibili.

---

## 4. Decisioni di France del 22 e 23/11/2026 e come sono state applicate

### 4.1 Messaggio delle 17:45 UTC (dopo le proposte su OFFICINA-V3)

1. «ok A.1.3» (dopo un errore solo il perché, più domande per concetto a partire dalle unità più ripassate) → `solo_perche` di default (§2.1 punto 1); domande più che raddoppiate. Dopo la misura su O1-O3 il coordinatore ha esteso le domande nuove a **tutte** le unità.
2. «ok A.2» (titoli nuovi, cornice, ripasso con altra domanda, cognomi nuovi dell'Officina, disposizione a colonne, guida dopo un comando, avviso «continua ↓») → tenuti come erano.
3. «ok tutte le tue proposte per A3»: A.3.1 coriandoli solo a fine unità (fatto); A.3.5 togliere «−25 danno» in rosso (fatto); A.3.6 validatori di schema separati (lasciati separati).
4. «per A.3.2 ok ma teniamo conto dei progressi storicizzati in modo da non richiedere domande già superate» → sblocco per prerequisiti con lo storico, O10 dopo O1-O9 (§2.1 punto 5).
5. «Ok A.4.3 e A.4.1, procedi con applicare scelte A.1 e A.3 e poi procedi con A.4.1» → A.4.1 = animazioni del Livello 1 nel nuovo stile (fatto, §2.3). Che cosa fosse A.4.3 il registro del cantiere non lo dice; nessun lavoro aperto dipende da questo.
6. A.3.3 e A.3.4: in quel momento senza una proposta scritta, quindi non applicate e richieste di nuovo.

### 4.2 Messaggio delle 21:15 UTC (valutazioni del pacchetto V3 provato sul PC)

1. «ok A.3.3» (livello 2 anche dopo un livello 1 sbagliato) → fatto (§2.1 punto 7), con l'effetto sui bot di §2.8 (confermata il 23/11, §4.4).
2. «ok A.3.4» (cast esteso al Livello 1) → fatto (§2.6).
3. Livello 1 «quasi pronto, molto migliorato», con un elenco di correzioni → fatte (§2.7).
4. Livello 2: linguaggio da semplificare radicalmente per manager senza basi, ogni termine spiegato prima dell'uso, istruzioni passo passo, nucleo pratico e parti tecniche bonus non bloccanti, più schede se serve, esplorazione con un agente «studente alle prime armi» via browser → prossimo cantiere (§8).
5. Ha chiesto proposte e valutazioni **prima** di far partire gli agenti, e di aspettare il suo via.

### 4.3 Messaggio delle ~22:15 UTC (vincolante)

1. 5.1 «ok pilota O1 prima degli altri moduli»; 5.2 nucleo/bonus: propone il coordinatore, France approva; 5.3 un modulo si supera con il solo nucleo; 5.4 sigle delle fonti tolte dal testo visibile, ma tracciatura interna completa (non visibile agli studenti) di quale fonte sostiene ogni affermazione; 5.5 ordine: V4 stanotte, poi studente simulato sul Livello 2, poi pilota O1 → prossimo cantiere (§8).
2. 3.1 «ok» P4.3 nuova senza stretta di mano e riscrittura di DA4.3-5 → fatto (L1-CORR-A; la rimozione dell'handshake è verificata sulla specifica MCP 2026-07-28).
3. 3.2 «non capisco» (valori illustrativi P1.6, P6.1, P7.2) → chiusa il 23/11: decide il coordinatore, restano i valori attuali (§4.4).
4. 3.3 un termine = un significato («orchestrazione» come in P4.1) → fatto (§2.7 punto 10).
5. 3.4 sblocco dell'Officina: «stato dell'arte che facilita fruizione e apprendimento» → scelta del coordinatore: resta lo sblocco per prerequisiti (nessun blocco artificiale) più **una** «prossima unità consigliata» in ordine O1→O10 ben evidenziata, parametrica (§2.1 punto 6).
6. 3.5 caso «Ricomincia» prima di V4: accettato ora, da sistemare prima di alpha/beta (§8.5 punto 4).
7. Alle 22:10 ora di Milano: via libera alle correzioni del Livello 1 del suo elenco.

### 4.4 Messaggi del 23/11 (~01:05 e 01:45 UTC, vincolanti)

1. **Autonomia**: «Lavora in autonomia, non chiedermi autorizzazioni» (URL e cartelle condivise autorizzate); alle 01:45 autonomia per 6-7 ore. Niente dettagli marginali a France: il coordinatore decide e basta.
2. **A.3.3 resta accesa** (livello 2 anche dopo un livello 1 sbagliato), con il costo sui bot del §2.8.
3. «A volte la domanda di livello 2 suggerisce la risposta di quella di livello 1: questo non va bene» → **corrette** tutte le domande dei due livelli (§2.10 punti 1-3).
4. **Comandi sotto la piega nella finestra 3** e **P3.3**: «decidi la soluzione che migliora il corso» → scelte del coordinatore: resta la linguetta «continua ↓» con l'azione principale sempre visibile (variante severa spenta); P3.3 ha una **lezione interattiva vera** (§2.10 punto 5).
5. **Numeri d'esempio** di P1.6, P6.1 e P7.2: decide il coordinatore, restano i valori attuali. **Chiuso: non riproporre.**
6. **Nomi del cast nel Livello 1**: restano quelli scelti (§2.6), non si cambiano più; corretto solo il refuso «giulia NERI» → «giulia PAGANI». **Chiuso: non riproporre.**
7. Sul PC: nessun processo in ascolto sulla porta 8780 (server già chiuso): basta riavviarlo.

---

## 5. Scelte fatte dagli agenti e dal coordinatore (reversibili, nessuna domanda a France)

Sono dettagli: con la decisione del 23/11 (§4.4 punto 1) restano così. Si cambiano solo se France lo chiede.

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

1. La tabella del §2.6 punto 3 e i 5 cambi fatti dagli autori: chiusa da France il 23/11 (§4.4 punto 6).
2. «Rossi» da solo → «Rizzo» anche in DA5.3-1 (cliente qualunque).
3. Aziende nuove: «Brenta Srl», «Vetta Srl», «Sereni Design».
4. Studente d'esempio dei comandi: «studente@scuola.it».
5. Spiegazione «(ciò che l'agente produce…)» alla prima comparsa di «output».

### 5.6 Scelte del 23/11

1. **P3.3**: componente `strati_scheda`, titolo «Gli strati della scheda: da dove viene ogni dato»; colori degli strati come in P3.1; scadenza d'esempio 6 mesi, dichiarata «esempio»; «Decidi tu» con 6 dati e 4 azioni (una risposta fissa fa al massimo 2 su 6). Le 5 domande di P3.3 (anche le benchmark D3.3-a/b/c) portano ai passi della lezione.
2. **P2.1**: testo «generazione n. {n}» (EN «generation no. {n}») e numero di parole scritto sotto ogni barra.
3. **Glossario**: per i termini con più definizioni si è scelta la più neutra; tolte le voci il cui termine compare solo nella risposta giusta; «pipeline» delle fasi di vendita → «pipeline (di vendita)». «client» e «traccia» hanno un senso diverso nei due livelli: li sistema il vocabolario controllato del Livello 2 (§8).
4. **Domande benchmark dubbie** (`V4_DOMANDE_CHIUSURA.md` §6.7): D7.1-c, D3.5-a, D4.4-b ritoccate; D5.4-c e D4.2-c lasciate così.
5. **Testi inglesi** delle parti riscritte: scritti dagli agenti; si rileggono nella revisione a contesto fresco del Livello 2.
6. **Cognomi del cast ancora usati nel materiale dell'Officina** (elenco in `V4_CAST_L1.md` §10.1): non toccati nel V4; rinomina ed estensione di `tests\test_cast_corso.py` all'Officina entrano nel lavoro del Livello 2 (§8.5). «Elena Vitali» in `strumenti\domande_autori\lotto_o5_strumenti.json` sembra voluto: la domanda parla proprio di un nome che nel CRM non esiste.
7. **Sigle delle fonti fra quadre** (es. «[OAI]» nei perché del Livello 1): restano nel Livello 1, come da regola dei testi; nel Livello 2 escono dal testo visibile con il pilota (decisione 5.4).
8. **404 di `/favicon.ico`** nella console: innocuo, lasciato.

---

## 6. Commit e push

| Commit | Contenuto |
|---|---|
| commit dei documenti | soli documenti del coordinatore (questo KT, `PROGRESSI.md`, `MANUTENZIONE.md`, `README.md`): ultimo commit, vedi `git log -1` |
| `57339f9` | CORSO-V4: allineamento del documento benchmark con un solo comando (§2.11) |
| `86fe338` | CORSO-V4 (candidato): regole nuove, 638 domande dell'Officina, 40 lezioni del Livello 1 nel nuovo stile (nuova P3.3), linguetta della finestra 3 e criterio 6, server vecchio, errori con indirizzo, A.3.3, unità consigliata, cast esteso al Livello 1, correzioni di France del 22/11, «il livello 2 non suggerisce il livello 1», glossario coerente, ritocchi benchmark, corse interrotte, documenti |
| `4027e7a` | OFFICINA-V3: cornice e cast, anti-memorizzazione, shell del Livello 2, titoli nuovi, KT_CORSO_v03 |
| `0b893f7` | OFFICINA-V2 (2): 40 lezioni, 316 domande, esercizi 7-16, KT_CORSO_v02 |

1. Il V4 consegnato è l'insieme dei tre commit sopra `4027e7a`. Questa versione di `KT_CORSO_v04.md` e di `PROGRESSI.md` entra con il commit dei documenti, sopra `57339f9`.
2. Il ramo `pilota_o1` (pilota del Livello 2, §8.4) **non** fa parte del V4.
3. Il push lo fa France (comandi al §10.4). Il token GitHub non si memorizza: si usa `$env:GH_TOKEN` nella finestra PowerShell.

---

## 7. Da fare sul PC di France

### 7.1 Allineare il documento benchmark (un solo comando)

1. **Perché.** `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\dati\corso_v1.json` nasce dal documento benchmark `F:\A\CD\Game_Development\000_PROGETTO\CORSO_BENCHMARK_STRUTTURA.md`. Nel V4 sono cambiati solo nel JSON 167 testi: 37 progetti delle animazioni delle pillole, 32 domande di livello 2, 97 opzioni di livello 2, 1 «perché». Finché il documento non è allineato:
   - 1.1 **NON lanciare** `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\estrai_corso.py`: rimetterebbe l'italiano vecchio dei progetti delle animazioni e si fermerebbe sulle domande cambiate;
   - 1.2 `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo.ps1` accende la prova `tests\test_estrazione.py::test_estrazione_del_documento_vero_riproducibile`, che sarà **rossa**: è atteso.
2. **Che cosa fa il comando.** Lo script `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\allinea_benchmark.ps1` porta nel documento tutti i 167 testi in una volta (niente più copia a mano delle 37 pillole). I testi stanno nel repository, in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\ritocchi_v4\ritocchi_documento_v4.json`: non servono più i file `DA_RIPORTARE_BENCHMARK_*.md`.
   - 2.1 Senza `-Applica` fa solo la **prova**: controlla ogni testo e conta le sostituzioni, non scrive niente.
   - 2.2 Con `-Applica`: prova, poi applicazione (prima fa la copia di sicurezza `F:\A\CD\Game_Development\000_PROGETTO\CORSO_BENCHMARK_STRUTTURA.<data-ora>.bak.md` e aggiunge una riga «> Registro …» sotto il titolo del documento), poi l'estrazione di controllo (come `estrai_corso.py`, ma su un file temporaneo: `dati\` non viene toccato) e il confronto con `dati\corso_v1.json`.
   - 2.3 Ogni volta scrive l'esito completo in un file `F:\A\CD\Game_Development\000_PROGETTO\allinea_benchmark_esito_<data-ora>.txt` (il percorso esatto viene stampato) e chiude con una riga `ESITO: …`: `OK` = verde, `ERRORE` = rosso.
   - 2.4 Sostituisce un testo solo se nel documento trova un testo vecchio noto (tutti quelli che il campo ha avuto nella storia del repository) o già il nuovo («già presente»). Se trova altro (per esempio una nota scritta a mano) **non scrive niente** ed elenca i casi.
3. **Prima di cominciare:** il repository sul PC deve avere il commit del V4 (bundle applicato, §10.4).

3.1 Andare nella cartella del progetto:

```powershell
cd C:\Claude_desktop\Game_Development\Corso_Agenti_Web
```

3.2 Controllare che lo script ci sia (atteso: `True`; se è `False` manca il commit del V4: prima il §10.4):

```powershell
Test-Path C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\allinea_benchmark.ps1
```

4. **Prova (non scrive niente nel documento).**

```powershell
powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\allinea_benchmark.ps1
```

   - 4.1 Atteso, come ultima riga: `ESITO: OK fase=prova sostituzioni=167 gia_presenti=0`. Se una parte era già stata riportata a mano, i due numeri cambiano ma la somma resta 167.
   - 4.2 Se compare `ESITO: ERRORE …`: fermarsi. Il documento non è stato toccato. Passare a Claude il file `allinea_benchmark_esito_<data-ora>.txt` stampato dallo script.

5. **Applicazione vera, con estrazione di controllo.**

```powershell
powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\allinea_benchmark.ps1 -Applica
```

   - 5.1 Atteso, come ultima riga: `ESITO: OK fase=applica sostituzioni=167 gia_presenti=0 verifica=identico voci_presenti=167 altri_testi_diversi=<numero>`.
   - 5.2 `verifica=identico` vuol dire: l'estrattore legge dal documento allineato esattamente il corso di `dati\corso_v1.json` e `dati\knowledge_graph.json`.
   - 5.3 `altri_testi_diversi` è solo un'informazione, non un errore: conta le opzioni delle domande che il 16/11 sono state riscritte solo nel JSON e che l'estrattore non confronta. Un numero maggiore di zero è normale.
   - 5.4 Se compare `ESITO: ERRORE fase=prova …`: niente è stato scritto. Se compare `ESITO: ERRORE fase=verifica …`: il documento è stato scritto, la copia di prima è il file `.bak.md` indicato nell'esito. In tutti e due i casi: fermarsi e passare a Claude il file dell'esito.

6. **Controlli.**

6.1 Rileggere l'ultima riga dell'esito più recente:

```powershell
Get-ChildItem F:\A\CD\Game_Development\000_PROGETTO\allinea_benchmark_esito_*.txt | Sort-Object LastWriteTime | Select-Object -Last 1 | Get-Content -Tail 1
```

6.2 Lo script non tocca `dati\` (atteso: il comando non stampa niente):

```powershell
git -C C:\Claude_desktop\Game_Development\Corso_Agenti_Web diff --stat dati
```

6.3 Una seconda prova deve dire che è tutto già presente (atteso: `ESITO: OK fase=prova sostituzioni=0 gia_presenti=167`):

```powershell
powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\allinea_benchmark.ps1
```

6.4 Poi il collaudo (§10.2), con la prova di riproducibilità accesa e **verde**:

```powershell
powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo.ps1
```

7. **Documento in un altro posto.** Se il documento non è in `F:\A\CD\Game_Development\000_PROGETTO\`, aggiungere `-Documento` con il percorso completo. Il file deve chiamarsi sempre `CORSO_BENCHMARK_STRUTTURA.md`: l'estrattore scrive il nome del file nel corso e, con un nome diverso, l'estrazione di controllo non sarebbe identica. Esempio:

```powershell
powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\allinea_benchmark.ps1 -Documento C:\Claude_desktop\Game_Development\_scambio_corso\CORSO_BENCHMARK_STRUTTURA.md
```

8. **Sintassi dello script non verificata.** Nella sandbox non c'è PowerShell: `strumenti\allinea_benchmark.ps1` è stato riletto a mano ma **non** controllato da un interprete. La prima esecuzione del punto 4 (senza `-Applica`) non scrive niente e fa da verifica. Se dà un errore di sintassi PowerShell: fermarsi e incollare a Claude il messaggio.
9. **Punto aperto, non urgente: altri testi diversi.** Dopo l'allineamento nel documento restano circa **347** testi di opzioni diversi dal corso (stima: 240 di livello 1, 107 di livello 2). Sono riscritture del 16/11 fatte solo nel JSON e mai riportate nel documento, quindi precedenti al V4; sono il numero `altri_testi_diversi` del punto 5.1. Oggi l'estrattore prende le opzioni dal JSON e non le confronta col documento, per questo la verifica dice comunque `identico`. Ma il documento non è ancora una copia fedele del corso: **finché non si allineano anche questi testi NON si rigenera il corso con `strumenti\estrai_corso.py`** (l'estrazione di controllo la fa già lo script, su un file temporaneo). Per allinearli basta estendere lo strumento a tutta la storia del JSON: lo si decide con France (dettagli: `V4_BENCHMARK_AUTO.md` §2.4 nei rapporti).

### 7.2 Verifica a occhio su un browser vero

Non si può fare nella sandbox. Che cosa guardare: §10.0.

---

## 8. Livello 2: proposta e pilota

### 8.1 Che cosa ha deciso France (22/11)

1. Livello 2 semplificato radicalmente per manager senza basi: ogni termine spiegato prima dell'uso, con controllo automatico; istruzioni passo passo; più schede se serve.
2. Nucleo pratico e bonus tecnico non bloccante: il modulo si supera con il solo nucleo (5.3); la divisione la propone il coordinatore, France approva (5.2).
3. Fonti: sigle tolte dal testo visibile, tracciatura interna completa frase → fonte (5.4).
4. Ordine: studente simulato su tutto il Livello 2, poi pilota sul solo O1, poi gli altri moduli (5.1, 5.5).

### 8.2 Sintesi dei quattro documenti (`_lavoro\livello2\`)

1. **Studente simulato** («Paola», responsabile commerciale senza basi tecniche, 5 agenti, tutte le 40 pillole): voto medio **1,7 su 5**; nessuna pillola arriva a 4.
2. Capisce quasi sempre l'idea; si perde quando arrivano comandi, sigle e prove. Il problema è **l'ordine**: le parole si usano prima di spiegarle.
3. Le parole che bloccano di più sono quelle **di base**: JSON, Codespace, repo, chiave, server. «Finestra» compare in tutte le 40 lezioni e non è mai spiegata.
4. Limiti dichiarati: Paola è un modello che finge di non sapere; ha letto i file, non ha usato il browser.
5. **Proposta**: **56 schede di nucleo + 49 bonus** (oggi 40 pillole); percorso minimo più corto di oggi (stima).
6. **Modulo nuovo O0 «Il banco di lavoro»** (8 schede): le quattro finestre, file e JSON, server e porte, terminale, GitHub, Codespace, chiavi. Si spiega una volta, all'inizio.
7. **Regole della scheda**: una scena, al massimo 3 termini nuovi, al massimo 250 parole; ogni «Prova tu» ha tre parti fisse: **Dove** (finestra e pulsante), **Fai** (passi numerati), **Guarda** (che cosa deve comparire).
8. Esercizio guidato prima di quello libero; esercizi divisi in controlli di nucleo e controlli bonus (un errore grave nel bonus azzera solo i punti bonus).
9. **Vocabolario controllato**: **121 termini** (95 del nucleo, 26 solo bonus), un termine = un significato, parole riservate e metafore vietate nel nucleo; **controllo automatico** già prototipato (una prova che fallisce se un termine compare prima della sua scheda).
10. **Piano del pilota**: O0 + O1 (8 schede nucleo + 7 bonus); animazioni di O1 riusate; un componente nuovo «terminale guidato»; tracciatura delle fonti in un file non servito agli studenti.
11. Criterio di «fatto» del pilota: un nuovo studente simulato, anche **dal browser**, dà almeno 4 su 5 a ogni scheda del nucleo e non trova termini non spiegati; revisione a contesto fresco; suite verde; poi verifica a occhio di France.

### 8.3 Scelte da approvare (France) e scelte già prese per il pilota

Le scelte del pilota sono reversibili e parametriche: France le approva (o le cambia) dopo aver visto il pilota.

1. **S1 — modulo nuovo O0 prima di O1.** Raccomandazione: sì. Nel pilota: sì (O0 + O1).
2. **S2 — dove sta la «prova vera» nel Codespace.**
   - 2.1 I documenti v01 della proposta (`PROPOSTA_NUCLEO_BONUS_v01.md`, `PIANO_PILOTA_O1_v01.md`) dicono: «esercizio 7a guidato **nel Codespace, dentro il nucleo**».
   - 2.2 Nel pilota è applicata un'altra scelta, del coordinatore: **esercizio guidato nel portale, dentro il nucleo; prova vera nel Codespace come bonus**. Motivo: un manager non deve bloccarsi sull'account GitHub. È un parametro.
   - 2.3 Fa fede la scelta del pilota. I documenti v01 non sono stati riscritti: restano come storia.
   - 2.4 Resta una delle scelte che France approva vedendo il pilota. Raccomandazione: approvare la scelta del pilota.
3. **S3 — esercizi divisi in controlli di nucleo e bonus.** Raccomandazione: sì. Nel pilota: sì.
4. **S4 — progetto finale O10 con «pezzi pronti»** per chi ha fatto solo il nucleo. Raccomandazione: sì; la decisione si prende quando si arriva a O10.
5. **S5 — come si vede il bonus.** Raccomandazione: sì. Nel pilota: il bonus si vede come **«approfondimento»**, con **punti separati**, badge «modulo completo», **mai bloccante**.

### 8.4 Dove vive il pilota e a che punto è (23/11)

1. **Dove.** Ramo git **`pilota_o1`**, cartella di lavoro separata della sessione cloud (`/home/claude/cantiere/pilota`), partito da `86fe338`. **Il pilota NON è nel pacchetto V4** e non tocca il ramo `main`. I suoi rapporti sono nel tgz, in `rapporti_v4_v01\pilota\`.
2. **Fatto: la piattaforma** (`PILOTA_PIATTAFORMA.md`).
   - 2.1 Ogni pillola è di **nucleo** o **bonus**; il modulo si supera con il solo nucleo; una bonus non è mai un prerequisito.
   - 2.2 Punti bonus separati, mai tolti; la «prossima consigliata» non propone bonus finché c'è nucleo da fare.
   - 2.3 Vocabolario controllato nel repo del pilota (121 termini) con la sua prova; glossario a portata di mano nella finestra 1.
   - 2.4 Fonti tracciate frase per frase ma non mostrate allo studente; nuovo formato «esercizio guidato nel portale», solo dati.
3. **Fatto: i contenuti, scritti e provati uno per uno.**
   - 3.1 O0 «Il banco di lavoro»: **8 schede di nucleo** e 24 domande (`PILOTA_O0.md`).
   - 3.2 O1: **8 schede di nucleo** (un solo componente nuovo, il computer simulato `banco_docker`), 16 domande, un esercizio guidato di nucleo nel portale e uno bonus nel Codespace (`PILOTA_O1_NUCLEO.md`).
   - 3.3 Le **4 pillole di O1 di oggi** (PO1.1-PO1.4) passano a **bonus**, con i «Prova tu» riscritti (Dove / Fai / Guarda).
4. **MANCA: l'integrazione.** Finché non è fatta il pilota non si può provare intero.
   - 4.1 Schede, domande e vocabolario dentro i dati del corso e nella mappa (oggi il server non parte se ci sono lezioni di pillole che il corso non ha ancora).
   - 4.2 Adattare alcune prove della piattaforma che non conoscono ancora O0 e il «Prova tu» in tre parti (elenco nei rapporti); l'ultimo pytest completo del pilota ha 1 prova rossa.
   - 4.3 Chrome sulle schede nuove (non fatto).
   - 4.4 Rilettura dello **studente simulato** anche dal browser (criterio di «fatto» del §8.2 punto 11).
5. **Da far ratificare a France** insieme al pilota (scelte parametriche scritte nei rapporti): deroghe al limite di 3 termini (PO0.4, PO0.5, PO0.6, PO0.8, PO1.N1); le 21 domande di O1 di oggi restano nel bonus; nuove fonti da aggiungere alla bibliografia.
6. Si consegna a parte (bundle `corso_v5_pilota_o1_v01`) solo quando tutte le prove sono verdi.

### 8.5 Altri lavori aperti

1. **Bot che ricorda**: 42,25% con A.3.3 (soglia 5%). Dopo il pilota si rimisura (§10.3).
2. **Perché del livello 1 che svelano la risposta** (esempio PO1.1): con A.3.3 si vedono solo dopo il livello 2; si rivedono con la riscrittura del Livello 2.
3. **Cognomi del cast nel materiale dell'Officina** (§5.6 punto 6): rinomina ed estensione della prova all'Officina.
4. **Caso «Ricomincia» prima di V4**, da sistemare prima di alpha/beta: chi ha premuto «Ricomincia» prima di V4 senza aver mai completato il percorso ha perso le pillole superate del giro precedente (allora lo storico non c'era). Per lui le pillole successive restano chiuse finché non rifà quelle. Il codice non le può recuperare; in alpha la deroga lo nasconde.

---

## 9. Baseline delle prove

1. Colonna «V4, ultimo rapporto»: numeri dichiarati dall'ultimo rapporto che li ha misurati.
2. Colonna «Collaudo finale»: righe reali di `V4_COLLAUDO_FINALE_2.md` (esito **VERDE**), eseguito sul commit `86fe338`.
3. Il commit dopo, `57339f9`, aggiunge solo lo strumento del benchmark, i suoi test e i documenti. Per questo il pytest completo è stato ripetuto sul commit finale: riga «riprova» qui sotto (punto 1 della tabella).
4. Lezioni: 82 = 40 del Livello 1 + 40 dell'Officina + 2 del dimostratore (81 prima della lezione di P3.3).

| # | Prova | OFFICINA-V3 (22/11) | V4, ultimo rapporto (fonte) | Collaudo finale |
|---|---|---|---|---|
| 1 | pytest completo | 784 superati, 1 saltato, 1 xfail | 863 superati, 1 saltato, 1 xfail, 157 s (V4_DOMANDE_CHIUSURA §1, §10) | `863 passed, 1 skipped, 1 xfailed in 150.86s`; **riprova sul commit finale** (con i 21 test nuovi del benchmark): `884 passed, 1 skipped, 1 xfailed in 158.45s` (863 + 21 = 884) |
| 2 | pytest `tests` intero | 351, 1 saltato, 1 xfail | 430, 1 saltato, 1 xfail (432 raccolte; V4_DOMANDE_CHIUSURA §10.1) | 430 superati + 1 saltato + 1 xfail (prima dei 21 test nuovi del benchmark) |
| 3 | pytest `esercizi\tests` | 433 | 433 (V4_DOMANDE_CHIUSURA §10.1) | 433 superati |
| 4 | `node tests_js\prova_animazioni.mjs` | 1430 | 1622 (V4_FIX_FINALI §6.2; V4_DOMANDE_CHIUSURA §10.2; V4_L1_CORR_A §6.4) | `1622 prove superate` |
| 5 | `node tests_js\misura_testi.mjs` (con `JSDOM_DIR`) | 358 | 363 (stesse fonti) | `363 prove superate` |
| 6 | `node tests_js\kit_animazioni.mjs` (con `JSDOM_DIR`) | 30 | 30 (V4_FIX_FINALI §6.2) | `30 prove superate` |
| 7 | `node tests_js\shell_config.mjs` | 9 | 15 (V4_FIX_FINALI §6.2) | `15 prove superate, 0 fallite` |
| 8 | `node tests_js\corse_interrotte.mjs` (nuova, con `JSDOM_DIR`) | — | 82 lezioni, 4898 coppie, 0 errori non gestiti (V4_FIX_FINALI §6.3; V4_L1_CORR_A §6.4) | 82 lezioni, 4898 coppie, `0 errori non gestiti` |
| 9 | `inserisci_domande.py --verifica lotto_o*.json` | 316/316 | 638/638 (V4_DOMANDE_CHIUSURA §1.2) | `domande nei lotti: 638, erogabili: 638` |
| 10 | `inserisci_domande.py --verifica lotto_m*.json` | — | 178/178 (V4_DOMANDE_CHIUSURA §1.2) | `domande nei lotti: 178, erogabili: 178` |
| 11 | `prepara_codespaces.py --verifica` | allineato | allineato (V4_DOMANDE_CHIUSURA §1.2) | `codespaces_modello allineato alle fonti` |
| 12 | `flusso_browser.mjs` contro `server_collaudo.py` | 182/0 | 182/0 (V4_DOMANDE_CHIUSURA §10.3) | `182 passi, 0 errori` |
| 13 | `flusso_officina.mjs` contro `server_collaudo.py` (server nuovo) | 119/0 | 165/0 (V4_DOMANDE_CHIUSURA §10.3; V4_FIX_FINALI §6.4) | `165 passi, 0 errori` |
| 14 | `tests_js\layout_chrome.mjs`, tutte le lezioni, 4 risoluzioni, IT | 81 lezioni, 0 difetti | ultimo giro intero: 81 lezioni, 0 difetti, 8956 comandi (V4_COLLAUDO_FINALE riga 6a, prima di P3.3 e dei fix); dopo, giri parziali: 20 lezioni (V4_FIX_FINALI §6.5), P3.3 (L1_P33 §2), P2.1 (V4_L1_CORR_A §6.4), 0 difetti | **82 lezioni provate, 0 con difetti**, 9056 comandi della finestra 3 |
| 15 | `tests_js\layout_chrome.mjs`, tutte le lezioni, 4 risoluzioni, EN | 81 lezioni, 0 difetti dopo 1 correzione | ultimo giro intero: 81 lezioni, 0 difetti, 8944 comandi (V4_COMANDI_COPERTI §5.2); dopo, gli stessi giri parziali del punto 14 in EN, 0 difetti | **82 lezioni provate, 0 con difetti**, 9056 comandi della finestra 3 |
| 16 | `strumenti\misura_gaming.py --semi 50`, default | bot memoria 54,30% | bot memoria 42,25%, bot casuale 0,10%, 433 s (V4_DOMANDE_CHIUSURA §9) | bot memoria 42,25%, bot casuale 0,00-0,20%, 415,9 s (lo xfail resta) |
| 17 | `tests\test_estrazione.py::test_estrazione_del_documento_vero_riproducibile` (solo sul PC, con il documento) | — | non eseguibile nella sandbox; rossa finché il documento non è allineato (§7.1) | non eseguibile nella sandbox (saltata) |

---

## 10. Come si prova (PowerShell, PC di France; un comando per blocco)

### 10.0 Ordine e che cosa guardare per primo

1. Ordine sul PC: (1) applicare il bundle (§10.4, prima del push); (2) allineare il documento benchmark (§7.1, con l'estrazione di controllo dentro lo script); (3) chiudere il server vecchio e lanciare `collaudo.ps1` (§10.2); (4) guardare nel browser le cose qui sotto; (5) push (§10.4).
2. Cose nuove da guardare per prime (accesso con email qualsiasi e codice `DEMO-AGENTI`):
   - 2.1 **P3.3** «Gli strati della scheda»: la lezione nuova. Premere «Arricchisci», aprire un'etichetta, portare il cursore «Mesi passati» oltre 6, fare il «Decidi tu».
   - 2.2 **P2.1**: premere due volte «Genera 5 volte» al passo 4: barre, lettere e contatore cambiano, e compare «generazione n. 2».
   - 2.3 **P3.1**: la stazione che lavora si riempie e si ingrandisce; nella finestra 4 il nome è «giulia PAGANI», come l'email.
   - 2.4 **P4.3** (MCP): contatore doppio «Senza MCP 12 · Con MCP 7» già nei passi 1 e 2; comando «Aggiungi un'app».
   - 2.5 **P6.2**: premere un comando mentre la corsa è in moto: nessun blocco.
   - 2.6 **Errore al livello 1** (una pillola qualunque): niente risposta giusta, poi il livello 2 «il perché»; la domanda di livello 2 non deve far capire la risposta del livello 1.
   - 2.7 **Glossario delle domande** («Parole del passo»): le definizioni non devono dare la risposta.
   - 2.8 **Officina**: dalla mappa del Livello 1 scorsa in basso entrare nell'Officina: la mappa si apre **in cima**, con il riquadro «Prossima unità consigliata» intero (in EN su 2-3 righe).
   - 2.9 **Linguetta «continua ↓»** sotto la finestra 3 (per esempio P8.4, passo 5, a 1280×800), con le barre di scorrimento di Windows.
   - 2.10 **Schermi stretti** sotto 1100 px: una lezione del Livello 1 e una dell'Officina.

### 10.1 Controllare il lavoro consegnato

```powershell
cd C:\Claude_desktop\Game_Development\Corso_Agenti_Web
```

```powershell
git status --short | Measure-Object | Select-Object -ExpandProperty Count
```

```powershell
git log --oneline -4
```

Atteso, dall'alto: il commit dei documenti del coordinatore, `57339f9 CORSO-V4: allineamento del documento benchmark …`, `86fe338 CORSO-V4 (candidato) …`, `4027e7a OFFICINA-V3 …`. Il primo comando deve stampare `0` (nessun file modificato).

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

4. Collaudo completo (esito in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo_esito.txt`; alla fine con `S` parte il server). Se il documento benchmark non è ancora allineato (§7.1), la prova `test_estrazione_del_documento_vero_riproducibile` è rossa: atteso. Prima il §7.1.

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

Il bundle è `C:\Claude_desktop\Game_Development\_scambio_corso\corso_v4_v01.bundle`: porta i tre commit del V4 sopra `4027e7a` (§1 punto 2).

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

### 10.5 Estrazione di prova (non serve più)

1. Lo script del §7.1 con `-Applica` fa da solo l'estrazione di controllo, su un file temporaneo, e la confronta con `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\dati\corso_v1.json` (`verifica=identico`).
2. Non lanciare `strumenti\estrai_corso.py` sul documento: §7.1 punto 9.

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
| 8 | Livello 2 anche dopo un livello 1 sbagliato | **Fatto** (A.3.3); France l'ha confermata il 23/11 nonostante il costo sui bot (§2.8) |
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
| 21 | Soglia del bot che ricorda (5%) non raggiunta | Aperto: oggi 42,25% con A.3.3 (scelta di France), 25,10% senza; si rimisura dopo il pilota (§8.5) |
| 22 | Due validatori di schema non unificati | **Risolto**: restano separati (A.3.6) |
| 23 | Gianni Kumar e Lisa Andreoli | Chiuso già in v03 |
| 24 | Estendere il cast al Livello 1 | **Fatto** (A.3.4, CAST-L1); nomi chiusi da France il 23/11; restano i cognomi nel materiale dell'Officina (§5.6 punto 6) |
| 25 | «Assistente libero» come nome del componente | Aperto: resta in `esercizi\assistente\configurazione.py`, `backend.py`, `assistente.json` |
| 26 | Esito del collaudo del Livello 2 e ordine dei cantieri | **Risolto**: France ha provato V3 e ha deciso il lavoro sul Livello 2 (§8) |

### 11.2 Dal §7 di v03 (aperture)

1. Collaudo del Livello 2 da parte di France: fatto sul pacchetto V3; nuovo giro dopo la semplificazione.
2. Decisione sul riscontro dopo l'errore: fatto.
3. Foto su Chrome in inglese: `layout_chrome` in EN su tutte le 82 lezioni a 4 risoluzioni, 0 difetti (collaudo finale). Resta la verifica a occhio su un browser vero (§10.0).
4. Pubblicazione del repo studente (`C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PUBBLICA_OFFICINA.cmd`, guida in `KT_CORSO_v01.md` §8.4) e prova in un Codespace vero: aperto. Mai visti ancora: Docker vero, Codespace vero, Groq vero.
5. Animazioni del Livello 1 nel nuovo stile: **fatto** (40 lezioni, una per pillola).
6. Cantieri futuri approvati in linea di principio: versione PDF, assistente della piattaforma, sostituire patowari con un CRM didattico originale MIT dopo la beta: aperti.
7. Pulizie tecniche:
   - 7.1 `ciclo_agente` fra le lezioni senza riassunto: **risolto** (lista vuota);
   - 7.2 palette del kit come costanti nel kit: aperto;
   - 7.3 buco nella numerazione dei concetti dell'Officina (manca CO41): aperto;
   - 7.4 generatori delle lezioni O10 fuori dal repo divergenti (fanno fede i JSON del repo): aperto; in più, i generatori delle domande nuove (`_lavoro\v4_domande_piu*`) non hanno le correzioni dei revisori (fanno fede i lotti JSON);
   - 7.5 fisica dei coriandoli (gravità, velocità) ancora nel codice della shell: aperto;
   - 7.6 `CONTRATTO_CONTENUTI_OFFICINA.md` dice «638 domande»: **risolto** (FIX-FINALI);
   - 7.7 `esercizi\webapp\esercizi.js` ha un suo `errore()` che non mostra ancora indirizzo e stato: aperto.
8. Prima della **beta**: spegnere `alpha.modalita_alpha` (con la deroga dello sblocco che smette di valere) e sistemare il caso «Ricomincia» prima di V4 (§8.5 punto 4).

---

## 12. Regole di casa (in breve)

Valgono le regole vitali di `KT_CORSO_v01.md` §5.1 e quelle di `KT_CORSO_v02.md` §5 e `KT_CORSO_v03.md` §5: file generati mai a mano (domande ← lotti con `strumenti\inserisci_domande.py`; `codespaces_modello\` ← `strumenti\prepara_codespaces.py`; testi delle pillole del Livello 1 ← documento benchmark); regola delle risposte 3/4/5/7; due livelli a scelta multipla, mai domande aperte; config-first con `_why`; mai ripieghi silenziosi; lezioni ≤500 parole per ciascuna lingua; nomi di persona dell'Officina solo dal cast; mai abbassare una soglia di `verifica_robustezza`; push sempre di France; decisioni di prodotto mai in autonomia.
Nuove in V4:
1. **Un cognome = un solo personaggio in tutto il corso**, anche nel Livello 1 (`tests\test_cast_corso.py`, `config\regola_cast_corso.json`).
2. **Nessun valore di contenuto nel codice delle animazioni**: soglie, numeri di elementi e punteggi stanno nello scenario della lezione, con `_why`; chiave mancante = errore esplicito.
3. **«Prova tu»** dice dove agire (finestra 3, con il nome), in che ordine, e dove guardare (finestra 2 o 4), senza dare il risultato.
4. **«Decidi tu» non indovinabili**: nessuna risposta fissa o sequenza dell'elenco fa il pieno; le prove della lezione lo controllano.
5. **Un termine = un significato** in tutto il corso.
6. Ogni ritocco a un campo del documento benchmark (progetti delle animazioni, domande benchmark) si fa nel JSON e poi si rigenera `strumenti\ritocchi_v4\ritocchi_documento_v4.json` con `strumenti\prepara_ritocchi_documento.py` (MANUTENZIONE §2); nel documento lo porta `strumenti\allinea_benchmark.ps1`. Altrimenti `tests\test_allinea_documento_benchmark.py` diventa rossa.
7. **Il livello 2 non suggerisce la risposta del livello 1**: né la domanda di livello 2, né le sue opzioni, né il «perché» di un'opzione sbagliata, né il glossario.
8. **Una sola definizione per termine** nel glossario di ciascun livello (`tests\test_lezioni_officina.py::test_glossario_coerente`, `tests\test_domande_autori.py::test_glossario_del_livello1_coerente`).
9. **Dopo ogni `await` di un'animazione si controlla l'esito** prima di toccare la scena (`tests_js\corse_interrotte.mjs`).

---

## 13. Trappole (in aggiunta a `KT_CORSO_v01.md` §11, `KT_CORSO_v02.md` §10, `KT_CORSO_v03.md` §10)

| Trappola | Cosa succede | Regola |
|---|---|---|
| Server lasciato acceso durante un aggiornamento | «Presentazione mancante», «Not Found»; da V4 la pagina mostra solo l'avviso del server vecchio | chiudere il server e riavviarlo (§10.2) |
| `estrai_corso.py` lanciato sul documento benchmark | prima dell'allineamento: in `corso_v1.json` tornano in silenzio le descrizioni vecchie delle animazioni e sulle domande cambiate l'estrattore si ferma; dopo: restano circa 347 opzioni diverse nel documento | non lanciarlo; l'estrazione di controllo la fa `strumenti\allinea_benchmark.ps1` (§7.1) |
| `strumenti\applica_ritocchi_l1.py --benchmark-md` puntato sul documento benchmark vero | il documento viene **sovrascritto** con il solo elenco dei testi | `--benchmark-md` è un file nuovo per l'elenco; il documento si allinea come al §7.1 |
| `collaudo.ps1` sul PC con il documento non allineato | `test_estrazione_del_documento_vero_riproducibile` rossa | atteso: prima il §7.1 |
| Codice dopo un `await` che tocca la scena senza controllare l'esito | errore o scena sporca se lo studente preme un comando a corsa in moto | `if (!(await …)) return false;` (`tests_js\corse_interrotte.mjs`) |
| Lotti di domande rigenerati dai sorgenti degli autori (`_lavoro\v4_domande_piu*`) | si perdono le correzioni dei revisori | fanno fede i lotti JSON del repo |
| Nome di persona nuovo nel Livello 1 con un cognome del cast | `tests\test_cast_corso.py` rosso | scegliere un cognome che non è nel cast |
| Parametri dello sblocco cambiati nella config generale | cambiano anche il Livello 1 | per la sola Officina usare `officina.override_config` |
| Prova del bot memoria che diventa rossa con «XPASS strict» | non è un guasto: l'obiettivo è raggiunto | togliere il marcatore `xfail` e dichiararlo |
| Prove comuni (`prova_animazioni`, `misura_testi`) con più lezioni in lavorazione | si fermano alla prima lezione rossa di qualunque modulo | durante il lavoro parallelo provare la propria lezione da sola; a fine lavoro la suite intera |

---

## 14. Prime 3 mosse di chi riprende

1. Leggere questo KT e la sezione V4 di `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md`; seguire con France l'ordine del §10.0 (bundle, documento benchmark del §7.1, collaudo); confrontare con il §9.
2. Chiedere a France l'approvazione della proposta per il Livello 2 (§3, §8.3), con l'esempio, e aspettare il suo via. Nessun'altra domanda: nomi e numeri d'esempio sono chiusi.
3. Portare avanti il pilota O0 + O1 nel ramo `pilota_o1`: prima l'integrazione (§8.4 punto 4), poi i criteri di «fatto» del §8.2 punto 11.
