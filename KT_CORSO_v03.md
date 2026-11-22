# KT_CORSO_v03 — Documento di passaggio del Corso Agenti AI interattivo

Data: 22/11/2026, a chiusura del cantiere **OFFICINA-V3** (migliorie all'Officina dopo il confronto con la Bibbia). Sostituisce `KT_CORSO_v02.md`, che resta nel repo com'è, come storia.
Destinatario: chi riprende il corso senza sapere niente. Questo documento basta da solo per orientarsi; i dettagli stanno nei documenti del repo, aggiornati in questo cantiere:

| Documento | Percorso completo | Per che cosa |
|---|---|---|
| README | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\README.md` | cos'è, avvio rapido, albero commentato, numeri dei due livelli |
| Architettura | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\ARCHITETTURA.md` | pezzi e confini; §4: Officina, cornice e cast, presentazione, anti-memorizzazione con i numeri dei bot, override, shell del Livello 2 |
| Manutenzione | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\MANUTENZIONE.md` | ricette passo passo (§3 cornice, cast e titoli; §3-bis parametri), collaudo completo con i numeri attesi (§7) |
| Contratto Officina | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\CONTRATTO_CONTENUTI_OFFICINA.md` | regole vincolanti per lezioni, domande, cornice (§2.1) e cast (§2.2) del Livello 2 |
| Carta di stile | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\docs\CARTA_STILE_ANIMAZIONI.md` | come si fanno le animazioni |
| Fonti verificate | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\docs\FONTI_OFFICINA_V2.md` | URL verificati delle fonti dell'Officina (in bibliografia niente URL) |
| Storia | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md` | storia cantiere per cantiere (la più recente in alto) |
| KT precedenti | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\KT_CORSO_v02.md`, `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\KT_CORSO_v01.md` | v01: regole vitali §5.1, pipeline §6, trappole §11, pubblicazione del repo studente §8.4 (ancora valide); v02: stato a OFFICINA-V2 |
| Audit e piano | `C:\Claude_desktop\Game_Development\_scambio_corso\` (cartella `rapporti` del bundle): `AUDIT_CORSO_v01.md`, `PIANO_IMPLEMENTAZIONE_v01.md`, rapporti dei pacchetti A, B, C | perché ogni miglioria, con le schede della Bibbia |

---

## 1. Stato in sei righe

1. Piattaforma web **«Costruire agenti AI per CRM, marketing e lead generation»** (FastAPI + webapp JS senza librerie, IT/EN, contenuti dietro accesso), in modalità **alpha**.
2. **Livello 1** invariato nei contenuti (8 moduli, 40 pillole, esercizi 1-6). Cambiano per entrambi i livelli il ripasso (altra domanda dello stesso concetto) e il nuovo tentativo (domande non viste).
3. **Livello 2 «Officina»**: 10 unità × 4 pillole, 316 domande, 64 concetti, esercizi 7-16. Nuovo in V3: **cornice** di ogni unità (promessa, gancio, consegna, pezzo del progetto finale), **briefing d'ingresso**, **ponte** pillola → esercizio, **chiusura d'unità**, **titoli nuovi**, **cast** di 20 personaggi inventati con Sofia Bianchi come lead d'esempio.
4. Prove verdi nella sandbox: pytest **784 + 1 saltato + 1 xfail**, Node 1430 / 358 / 30 / 9, browser simulato 182/0 e 119/0 (§3).
5. Mai visto ancora: Docker vero, Codespace vero, Groq vero, verifica a occhio delle schermate nuove su un browser vero (le foto sono di Chrome headless).
6. In attesa di **France**: push, collaudo a mano del Livello 2, ratifica del §8, decisioni del §9 (la prima: che cosa vede lo studente dopo un errore).

---

## 2. Che cosa è cambiato in OFFICINA-V3 (22/11/2026)

1. **Audit con la Bibbia** (CAP05 gamification, CAP03 narrative design, Guida cap. 8, visione di France): 18 punti già conformi, 13 scostamenti, 10 migliorie fatte subito, 19 decisioni per France (§9).
2. **Cornice e cast** (pacchetto A): `dati\officina\cornice_officina.json` (promessa del livello, 5 voci «come si lavora», 10 unità con promessa, gancio, consegna, pezzo del progetto, 40 ganci di pillola; ogni gancio controllato sul materiale vero) e `dati\officina\cast_officina.json` (20 personaggi, un solo `lead_esempio` = Sofia Bianchi, 5 nomi vietati = i lead originali del repo adottato).
3. **Server** (pacchetto C): `corso\cornice.py` valida cornice e cast all'avvio (errore che nomina l'elemento, nessun ripiego) e calcola durata, tappe del progetto finale, unità che alimentano ogni tappa, concetti di ogni unità. Rotte nuove `GET /api/officina/cornice?lingua=it|en` (dietro il cancello dell'Officina) e `GET /api/presentazione` (dopo l'accesso, entrambi i livelli; il blocco `presentazione` di `config\piattaforma.json` senza i `_why`).
4. **Anti-memorizzazione** (pacchetto C, motore condiviso dai due livelli):
   - ripasso con un'altra domanda dello stesso concetto (`ripasso.politica_domanda`);
   - nuovo tentativo con domande non viste (`percorso.nuovo_tentativo_preferisce_non_viste`);
   - riscontro dopo l'errore configurabile (`domande.riscontro_dopo_errore`, default invariato).
5. **Collaudo con i bot**: `strumenti\misura_gaming.py`; parametri in `verifica_robustezza`; numeri al §2.1.
6. **Override della config per la sola Officina**: `officina.override_config` (sezioni `percorso`, `aiuti`, `ripasso`; vuoto di default).
7. **Shell** (pacchetto B): briefing alla prima entrata (focus sul titolo) e pulsante «Come funziona l'Officina»; promesse ed «Esercizio N» con lo stato nella legenda della mappa; riquadro dell'unità; testata della pillola con titolo della lezione, titolo della pillola e gancio; pulsante «Mettilo in pratica: Esercizio N» che apre la scheda dell'esercizio; scheda di chiusura d'unità con i concetti e barre accessibili (testo visibile «N su M puliti» e attributi `aria-*`); colori, coriandoli ed emoji tolti da `webapp\app.js` e letti da `presentazione` (prova `tests_js\shell_config.mjs`). Ogni parte si spegne da config: `briefing_ingresso.attivo`, `cornice.attiva`, `ponte_esercizio.attivo`, `chiusura_unita.attiva`, `celebrazione.su_spicchio`, `celebrazione.su_unita`. Dettagli in `ARCHITETTURA.md` §4.
8. **Contenuti**: titoli nuovi di 6 unità, 5 pillole e degli esercizi 11-13 (§8.1); l'esercizio citato in 7 lezioni che non lo citavano nei passi; «Marco Bianchi», «Laura Bianchi», «Giulia Neri» dell'Officina rinominati (Marco Ferrante, Laura Donati, Giulia Zanetti) perché un cognome appartiene a un solo personaggio.
9. **Decisioni di France del 22/11/2026 applicate**: copia del repo adottato modificata (5 lead inventati: Sofia Bianchi, Davide Ferraris, Chiara Pozzi, Pietro Gatti, Noemi Galbiati; dichiarato in `esercizi\officina\materiale\o2\PROVENIENZA.md`); esercizio 10 alla versione 2.1 (controllo `descrizioni`); date spiegate nel `LEGGIMI.md` di O4; tolta la voce morta `parametri_esercizi.11`; `tests_js\layout_chrome.mjs` spegne sempre il server e ha `--lingua it|en`.
10. **Residui allineati** (pacchetto D): titoli vecchi in `esercizi\officina\materiale\o5\LEGGIMI.md`, `o6\LEGGIMI.md`, `o7\LEGGIMI.md`, `strumenti\codespaces\README.md` (kit rigenerato), `dati\bibliografia.json`, `esercizi\config\officina.json`, docstring di `esercizi\catalogo\e11_assistente_libero.py`, `e12_codespaces.py`, `e13_agentops_rilascio.py`, `PUBBLICA_OFFICINA.cmd`; documenti del repo.
11. **Correzioni dopo la revisione a contesto fresco** (12 difetti trovati, tutti corretti con prove che falliscono sul codice di prima):
    - il ripasso non anticipa più le domande ancora da fare nello spicchio in corso, e due voci dello stesso concetto non ricevono la stessa alternativa;
    - `solo_perche` vale anche nel riepilogo dello spicchio e in «rivedi»;
    - override con tipi stretti (un intero resta intero) e chiavi `_why` ammesse;
    - `stessa_domanda` calcolato dall'assenza di alternative;
    - colori della presentazione validati all'avvio (`#rgb`/`#rrggbb`), 10 chiavi obbligatorie, nuova `presentazione.cornice.attiva`;
    - `officina.esercizi_per_unita` deve essere un intero;
    - misura dei bot con l'orologio che avanza (`verifica_robustezza.ore_simulate_fra_tentativi` = 24);
    - shell: cornice spegnibile, stato degli esercizi riletto, cambio di lingua sulla chiusura senza perdere i pulsanti né rilanciare i coriandoli, barre con testo e `aria-*`, focus sul titolo;
    - testi della cornice ritoccati (6 punti della revisione e rilettura dell'inglese).
12. **Nomi inventati anche nel materiale**: «Gianni Kumar» → Pietro Gatti, «Lisa Andreoli» → Noemi Galbiati (assistente di O5, contatti del CRM dell'Officina, casi di O7/O8, kit); esercizio 11 alla versione 2.1.
13. **Bibbia: schede applicate** (regola del MANDATO §5):

| Miglioria | Schede |
|---|---|
| Cornice d'unità | CAP05 A8, B1, B3, B8, RS.4, L2; CAP03 3.1, 3.15, R26; Guida 8.2.5, 8.5.2 |
| Chiusura d'unità | CAP05 D8, B7, L5 p.10, L1.16, L3, S5; CAP03 R26, 3.1; Guida 8.3.7 |
| Ponte lezione → esercizio | CAP05 A7, F1, RS.20; Guida 8.4.7 |
| Briefing d'ingresso | CAP05 B1, B5, O1, O2, O4, L1.16; Guida 8.2.6; CAP03 B.9 |
| Anti-memorizzazione e bot | CAP05 D5 p.3, D9, D12, G1 riga 8; Guida 8.3.3, 8.3.4; visione di France riga 2 |
| Titoli come promesse | CAP05 B5, B7, L2; CAP03 3.15 |
| Cast di fantasia | CAP03 R20, 3.12; Guida 8.5.2 |
| Valori della shell in config | CAP05 G7, G2 |
| Override per l'Officina | CAP05 C3, B3, RS.16, E8 |
| Riscontro dopo l'errore (parametro) | CAP05 D5 p.3, D9; Guida 8.3.3 |

### 2.1 Numeri dei bot (22/11/2026, `strumenti\misura_gaming.py --semi 50`, 2000 simulazioni per riga, 24 ore simulate fra un tentativo e l'altro)

| Riscontro dopo l'errore | Ripasso | Domande non viste | Bot che risponde a caso | Bot che ricorda le risposte |
|---|---|---|---|---|
| mostra l'opzione giusta (oggi) | stessa domanda | no | 0,05% | 100% |
| mostra l'opzione giusta (oggi) | altra domanda | sì (default di oggi) | 0,30% | 100% |
| solo il perché | stessa domanda | no | 0,05% | 67,55% |
| solo il perché | stessa domanda | sì | 0,45% | 64,20% |
| solo il perché | altra domanda | no | 0,05% | 49,75% |
| solo il perché | altra domanda | sì | 0,30% | 54,30% |

In parole semplici: chi tira a caso non passa (al massimo 0,45%). Chi si limita a ricordare le risposte oggi passa **tutto**, in circa 2,5 tentativi, perché dopo un errore vede l'opzione giusta. Nascondendola scende al 50-68%: meglio, ma lontanissimo dalla soglia del 5%. Il motivo: con circa 4 domande per concetto le domande tornano. La leva vera sono **più domande per concetto**.

Perché questi numeri sono diversi da una prima misura dello stesso giorno (14-24% con «solo il perché»): allora l'orologio simulato era fermo e i ripassi a scadenza non venivano mai fatti, quindi il bot vedeva meno domande. Ora l'orologio avanza di `verifica_robustezza.ore_simulate_fra_tentativi` = 24 ore fra un tentativo e l'altro.

### 2.2 Test nuovi e test cambiati (dichiarati)

1. Nuovi: `tests\test_contenuti_officina_v3.py` (15), `tests\test_cornice_api.py` (52), `tests\test_anti_memorizzazione.py` (25), `tests\test_anti_gaming.py` (13, di cui 1 xfail), `tests\test_override_officina.py` (17), `tests_js\shell_config.mjs` (9); in `esercizi\tests\test_officina_estesi.py` due prove nuove sull'esercizio 10.
2. Cambiati: `esercizi\tests\test_assistente_estesi.py` (valori attesi con i nomi nuovi Pietro Gatti e Noemi Galbiati, stesse asserzioni); `esercizi\tests\test_officina_estesi.py::test_versione_2_e_scelte_bloccanti_dichiarate` accetta "2.1" anche per l'esercizio 11 e per l'esercizio 10; `esercizi\collaudo\flusso_officina.mjs` da 66 a 119 passi (briefing, legenda, testata, ponte, chiusura d'unità, inglese; nessun passo tolto o indebolito); `tests\test_anti_memorizzazione.py::test_ripasso_altra_domanda_stesso_concetto` (test nuovo di oggi) chiude lo spicchio prima del ripasso, perché a spicchio in corso le domande da fare non sono più candidate (il caso ha ora prove proprie).
3. Marcato `xfail(strict=True)`: `tests\test_anti_gaming.py::test_bot_memoria_sotto_soglia_con_solo_perche_e_altra_domanda` (obiettivo non raggiunto, §9 punto 21). Quando diventa rosso con «XPASS strict», l'obiettivo è raggiunto e il marcatore va tolto.
4. Nessun test esistente di `tests\` è cambiato: con i default nuovi del ripasso tutta la suite resta verde.

---

## 3. Baseline misurata (22/11/2026, sandbox)

| Suite | OFFICINA-V2 (20/11) | OFFICINA-V3 (22/11) |
|---|---|---|
| pytest `tests` lotti 1-6 (`MANUTENZIONE.md` §7) | 42 · 71 + 1 saltato · 53 · 33 · 31 · — | 42 · 71 + 1 saltato · 95 · 33 · 98 · 12 + 1 xfail |
| pytest `tests` intero | 230, 1 saltato | 351, 1 saltato, 1 xfail |
| pytest `esercizi\tests` | 428 | 433 (45 s) |
| pytest completo | 658 superati, 1 saltato | **784 superati, 1 saltato, 1 xfail** (111 s) |
| `node tests_js\prova_animazioni.mjs` | 1430 | 1430 |
| `node tests_js\misura_testi.mjs` (con `JSDOM_DIR`) | 358 | 358 |
| `node tests_js\kit_animazioni.mjs` (con `JSDOM_DIR`) | 30 | 30 |
| `node tests_js\shell_config.mjs` | — | 9 |
| `strumenti\inserisci_domande.py --verifica strumenti\domande_autori\lotto_o*.json` | 316/316 | 316/316 |
| `strumenti\prepara_codespaces.py --verifica` | allineato | allineato |
| `flusso_browser.mjs` / `flusso_officina.mjs` contro `server_collaudo.py` | 182/0 · 66/0 | 182/0 · 119/0 |
| `tests_js\layout_chrome.mjs` (Chrome vero, 4 risoluzioni), italiano | 81 lezioni, 0 difetti | 81 lezioni a 4 risoluzioni, 0 difetti |
| `tests_js\layout_chrome.mjs` (Chrome vero, 4 risoluzioni), inglese | — | 81 lezioni a 4 risoluzioni: 1 difetto trovato (P3.2, intestazione «CUSTOMER?» fuori dal riquadro), corretto e riprovato in IT ed EN: 0 difetti |

---

## 4. Commit e push

| Commit | Contenuto |
|---|---|
| (questo commit: `git log --oneline -1`) | OFFICINA-V3: cornice e cast, rotte cornice e presentazione, anti-memorizzazione, bot, override, shell del Livello 2, titoli nuovi, decisioni del 22/11, documenti, KT_CORSO_v03 |
| `0b893f7` | OFFICINA-V2 (2): 40 lezioni, 316 domande, esercizi 7-16, kit corretto, KT_CORSO_v02 |
| `84dc889` | OFFICINA-V2 (1): commit intermedio |

Il push lo fa France (comandi al §6). Il token GitHub non si memorizza: si usa `$env:GH_TOKEN` nella finestra PowerShell.

---

## 5. Regole di casa (in breve)

Valgono le regole vitali di `KT_CORSO_v01.md` §5.1 e quelle di `KT_CORSO_v02.md` §5: file generati mai a mano (domande ← lotti con `strumenti\inserisci_domande.py`; `codespaces_modello\` ← `strumenti\prepara_codespaces.py`); regola delle risposte 3/4/5/7; due livelli a scelta multipla, mai domande aperte; config-first con `_why`; mai ripieghi silenziosi; lezioni ≤500 parole **per ciascuna lingua**; ogni lezione cita il suo esercizio nei passi; nessuna azienda come autorità; esempi solo marketing/CRM; push sempre di France; decisioni di prodotto mai in autonomia.
Nuove in V3:
1. **Nomi di persona dell'Officina solo dal cast** (`dati\officina\cast_officina.json`); un cognome per personaggio; nomi presi da file reali in `nomi_vietati`.
2. **La cornice non contiene numeri calcolabili** (durate, conteggi, tappe): li calcola il server.
3. **Mai abbassare una soglia** di `verifica_robustezza` per far passare una prova.
4. Ogni modifica alla copia del repo adottato si dichiara in `PROVENIENZA.md`.

---

## 6. Comandi pronti (PowerShell, PC di France; uno per blocco)

### 6.1 Controllare il lavoro consegnato

```powershell
cd C:\Claude_desktop\Game_Development\Corso_Agenti_Web
```

```powershell
git status --short | Measure-Object | Select-Object -ExpandProperty Count
```

```powershell
git log --oneline -3
```

### 6.2 Collaudo completo in un comando

```powershell
powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo.ps1
```

Esito in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo_esito.txt`; con `S` parte il server su `http://127.0.0.1:8780` (email qualsiasi, codice `DEMO-AGENTI`; «Livello 2 · Officina» in fondo alla barra laterale). Alla prima entrata nell'Officina deve comparire il briefing.

### 6.3 Misura con i bot (facoltativa, circa 2 minuti)

```powershell
C:\Claude_desktop\Game_Development\Corso_Agenti_Web\.venv\Scripts\python.exe C:\Claude_desktop\Game_Development\Corso_Agenti_Web\strumenti\misura_gaming.py --semi 50 --uscita C:\temp\misura_gaming
```

Risultato in `C:\temp\misura_gaming\misura_gaming.json` e a video.

### 6.4 Push (lo fa France)

```powershell
cd C:\Claude_desktop\Game_Development\Corso_Agenti_Web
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

### 6.5 Ripristino

- Tornare a OFFICINA-V2: `git reset --hard 0b893f7` (solo se serve davvero; il commit di OFFICINA-V3 resta raggiungibile con `git reflog`).
- Spegnere le novità senza toccare il codice (tutto in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\config\piattaforma.json`): `ripasso.politica_domanda = "stessa_domanda"`, `percorso.nuovo_tentativo_preferisce_non_viste = false`, `presentazione.briefing_ingresso.attivo`, `presentazione.ponte_esercizio.attivo`, `presentazione.chiusura_unita.attiva` = `false`.
- Backup della cartella di lavoro della sessione cloud: `C:\Claude_desktop\Game_Development\_scambio_corso\` (file `backup_cantiere_v*.tgz`, il numero più alto è il più recente).

---

## 7. Aperture (in ordine di priorità)

1. **Collaudo del Livello 2 da parte di France**, con le schermate nuove (briefing, legenda, testata della pillola, ponte, chiusura d'unità) e raccolta dei feedback numerati.
2. **Decisione sul riscontro dopo l'errore** (§9 punto 1): è il punto che pesa di più contro la memorizzazione.
3. **Foto su Chrome in inglese** di tutte le lezioni e verifica a occhio delle schermate nuove su un browser vero.
4. **Pubblicazione del repo studente** (`C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PUBBLICA_OFFICINA.cmd`, guida in `KT_CORSO_v01.md` §8.4) e **prova in un Codespace vero**.
5. **Animazioni del Livello 1 nel nuovo stile** (oggi solo P1.3).
6. Cantieri futuri approvati in linea di principio: versione PDF, assistente della piattaforma, post-beta: sostituire patowari con un CRM didattico originale MIT.
7. Pulizie tecniche non urgenti: `ciclo_agente` in `regole_lezioni.componenti_senza_riassunto`; palette del kit come costanti nel kit; buco nella numerazione dei concetti (manca CO41); generatori delle lezioni O10 fuori dal repo divergenti (fanno fede i JSON del repo); fisica dei coriandoli (gravità, velocità) ancora nel codice della shell.
8. Prima della **beta**: spegnere `alpha.modalita_alpha`.

---

## 8. Da ratificare (fatto dagli agenti, reversibile, in attesa di France)

### 8.1 Titoli nuovi (riscritti come promesse)

| Id | Vecchio IT | Nuovo IT | Nuovo EN |
|---|---|---|---|
| O5 | L'assistente libero | L'assistente su modelli gratuiti | The assistant on free models |
| O6 | In cloud gratis | Il laboratorio in cloud | The lab in the cloud |
| O7 | AgentOps 1: versionare e rilasciare | AgentOps 1: rilasciare senza regressioni | AgentOps 1: releasing without regressions |
| O8 | AgentOps 2: sorvegliare | AgentOps 2: sorvegliare e diagnosticare | AgentOps 2: monitoring and diagnosis |
| O9 | Sicurezza dell'agente | Difendere l'agente | Defending the agent |
| O10 | Progetto finale | Progetto finale: l'agente CRM completo | Final project: the complete CRM agent |
| PO1.2 | Volumi, porte e compose | Dati che sopravvivono: volumi, porte e compose | Data that survives: volumes, ports and compose |
| PO3.1 | Il blueprint di un CRM vero | Leggere il progetto di un CRM vero | Reading the blueprint of a real CRM |
| PO4.2 | Confini degli strumenti | Stringere i confini degli strumenti | Tightening tool boundaries |
| PO6.2 | Il free tier di Codespaces | Far bastare le ore gratuite di Codespaces | Making the free Codespaces hours last |
| PO8.1 | La traccia di un agente | Seguire una richiesta nella traccia | Following a request through the trace |
| e11 | Officina O5 · L'assistente libero | Officina O5 · L'assistente su modelli gratuiti | Workshop O5 · The assistant on free models |
| e12 | Officina O6 · In cloud gratis | Officina O6 · Il laboratorio in cloud | Workshop O6 · The lab in the cloud |
| e13 | Officina O7 · Versionare e rilasciare | Officina O7 · Rilasciare senza regressioni | Workshop O7 · Releasing without regressions |

### 8.2 Altro da ratificare

1. **Testi della cornice**: le 10 promesse, i 10 ganci, le 10 consegne, i 9 pezzi del progetto, i 40 ganci di pillola e le 5 voci «come si lavora», tutti in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\dati\officina\cornice_officina.json`. Tre ganci sono diversi dalla bozza del piano perché la bozza non era vera nel materiale (O3: l'agente usa l'utenza di una collega, non di un amministratore; O4: la radice è «/»; O7: il gancio viene dalla consegna di e13).
2. **Default nuovi del ripasso** (valgono per entrambi i livelli): `ripasso.politica_domanda = "stesso_concetto_altra_domanda"` e `percorso.nuovo_tentativo_preferisce_non_viste = true`.
3. **Cognomi nuovi** dell'Officina: Marco Ferrante (era Marco Bianchi, PO10.1), Laura Donati (era Laura Bianchi, PO3.3), Giulia Zanetti (era Giulia Neri, PO3.2), Paolo Melis e Anna Rota (tabella di una lezione di O5, prima solo iniziali). Mai usati altrove nel repo.
4. **Shell**: il pulsante dell'esercizio sta sulla riga delle schede della pillola, non fra i bottoni della testata (a 1280 px il titolo andava a capo); il gancio sostituisce il sottotitolo della lezione nella testata; la promessa nella legenda è tagliata a 2 righe; in alpha fra 1280 e circa 1450 px la striscia «ALPHA» va a capo.
5. Restano da ratificare i punti di `KT_CORSO_v02.md` §8 che France non ha ancora chiuso: §9 punto 20 qui sotto.

---

## 9. Decisioni aperte (da chiedere a France)

Decisioni già prese da France il 22/11/2026 (sui punti di `KT_CORSO_v02.md`): A.1 tolto `parametri_esercizi.11` (fatto); B2 «scegliere secondo la Bibbia, stato dell'arte» (fatto: è questo cantiere); B3 «proviamo» (una sola composizione di scena per lezione); B4, B5, B6, B8, B9 ok; B7 nomi inventati, lead d'esempio Sofia Bianchi (fatto); B10 «soluzioni allo stato dell'arte, tutto parametrico, mai valori nel codice, mai ripieghi silenziosi» (applicato); C1 l'esercizio 10 controlla `description` (fatto); C2 le date nel `LEGGIMI.md` di O4 (fatto).

Le domande vanno fatte una per volta, con un esempio, aspettando il via esplicito. Per ogni punto: la proposta.

1. **La decisione principale: dopo un errore, lo studente vede la risposta giusta?** Oggi sì. Esempio: sbaglia «Perché ogni Not Interested finisce fra gli interessati?», vede l'opzione giusta, e al tentativo dopo la riconosce senza aver capito. Nei numeri del §2.1 chi si limita a ricordare le risposte supera il **100%** delle pillole in circa 2,5 tentativi. Nascondendola (resta il «perché» della sua scelta) scende al **50-68%**: un passo avanti, ma non basta da solo. Si cambia con una riga (`domande.riscontro_dopo_errore = "solo_perche"`). Proposta: nasconderla in beta, e insieme decidere il punto 18.
2. **Ripasso con un'altra domanda dello stesso concetto e nuovo tentativo con domande non viste**: già acceso, si spegne da config. Proposta: tenerlo.
3. **Titoli nuovi** (§8.1): già applicati. Proposta: tenerli.
4. **Cornice delle unità, briefing e chiusura d'unità** (testi compresi, §8.2): già fatti, spegnibili da config. Proposta: tenerli.
5. **Coriandoli solo alla fine di un'unità** invece che a ogni pillola superata (oggi 40 volte nel corso: perdono valore). Si cambia con `presentazione.celebrazione.su_spicchio = false`. Proposta: sì.
6. **Unità aperte tutte insieme?** Oggi nell'Officina si può aprire subito anche il progetto finale. Proposta: aprire un'unità quando sono superate le pillole che le servono, o almeno aprire O10 solo dopo O1-O9. Il meccanismo per i parametri dell'Officina c'è (`officina.override_config`); l'apertura «per prerequisiti» va costruita (costo medio).
7. **Aiuti che calano unità dopo unità** (più aiuti in O1-O3, meno in O8-O10): servono i valori e una piccola estensione per unità.
8. **Livello 2 della domanda anche se il livello 1 è sbagliato** (come nella visione originale: «se sbaglia viene comunque portato nel secondo livello»). Oggi no, «come nel benchmark». Parametro già esistente: `domande.l2_dopo_l1_errata`.
9. **Un'unità è chiusa solo con l'esercizio superato?** Oggi bastano le 4 pillole. Proposta: chiusa con le 4 pillole, esercizio mostrato come prova d'unità facoltativa.
10. **Sfida di fine unità** (domande che uniscono 2-3 pillole): servono da 10 a 40 domande nuove. Proposta: dopo il collaudo del Livello 2.
11. **Risposta «non lo so ancora» e «quanto sei sicuro?» dopo il livello 1**: cambia la regola delle risposte 3/4/5/7. Proposta: solo nella versione gamificata.
12. **Una domanda d'anteprima senza correzione prima di ogni pillola**: 40 domande nuove. Il gancio di pillola ne è già la versione leggera. Proposta: aspettare.
13. **Un mentore di fantasia che parla nei ripassi e un «agente difettoso» come antagonista**: anticipa la versione gamificata. Proposta: tenerli per quella.
14. **Spostare O6 (laboratorio in cloud) al secondo posto**: serve cambiare un prerequisito. Proposta: no, basta il rimando nel briefing.
15. **Unità pratiche su memoria/RAG, più agenti insieme e modello come giudice** (il Livello 1 li introduce, l'Officina no). Proposta: Livello 3 o unità facoltative.
16. **Fondere PO6.4 in PO6.2** (pillola poco legata agli agenti). Proposta: alla prossima revisione dei contenuti.
17. **Il danno alla salute senza numero e senza rosso** (oggi «−25 danno» in rosso; la Bibbia sconsiglia i punti persi in rosso). Proposta: tenere la barra, togliere il numero, lasciare il tipo d'errore.
18. **Più domande per concetto** (oggi circa 4): è **la leva vera** contro la memorizzazione; senza, nessuna combinazione dei parametri scende sotto il 50% con il bot che ricorda. Costo alto (nuove domande per 64 concetti). Proposta: decidere insieme al punto 1, partendo dalle unità con più ripassi.
19. **Registrare dove gli studenti abbandonano** (per unità e pillola): sono dati personali, serve una regola su che cosa si registra.
20. **Punti rimasti aperti da prima**:
    - 20.1 B1 «disposizione a colonne e carta di stile»: France ha scritto «non chiaro», va rispiegato con il contesto completo (che cosa vede lo studente: Leggi a sinistra, Guarda al centro, Prova in alto a destra, Risultati in basso a destra; e la carta di stile delle animazioni);
    - 20.2 B9 «avviso continua ↓»: France ha detto ok ma non era sicuro di aver capito: rispiegarlo con una schermata.
21. **Soglia del bot che ricorda le risposte (5%) non raggiunta**: con tutte le difese accese il bot passa ancora il 54,30% (49,75% senza le domande non viste). La prova `tests\test_anti_gaming.py::test_bot_memoria_sotto_soglia_con_solo_perche_e_altra_domanda` è marcata «fallimento atteso» (xfail strict). Due strade: più domande per concetto (punto 18) o una soglia diversa. Decide France.
22. **I due validatori di schema non unificati**: `esercizi\officina\schema_minimo.py` (esercizio 16, controlla `format: email`) ed `esercizi\assistente\schema_minimo.py` (kit dello studente, tratta `format` come nota, gestisce `const`/`minItems`/`maxItems`) si comportano in modo diverso; unificarli cambia ciò che lo studente vede in uno dei due posti (anche la promessa del `LEGGIMI` di O10). Proposta: lasciarli separati finché non si rivede O10.
23. **Chiuso il 22/11/2026** (coerente con la decisione B7 «nomi inventati»): «Gianni Kumar» → Pietro Gatti e «Lisa Andreoli» → Noemi Galbiati (stessi ruoli, email e aziende del `leads.csv` del repo adottato) in `esercizi\assistente\assistente.json`, `esercizi\assistente\strumenti_demo.json`, `esercizi\officina\base.py` (contatti del CRM dell'Officina), `esercizi\officina\materiale\o5\LEGGIMI.md`, `o7\valutazione\casi.jsonl`, `o8\casi.iniziale.jsonl`, nel test `esercizi\tests\test_assistente_estesi.py` e nel kit. L'esercizio 11 passa alla versione **2.1**, perché i nomi delle uscite finte entrano nella chiave del correttore. «Nadia Russo» resta (inventato).
24. **Estendere il cast al Livello 1?** Nel Livello 1 restano «Marco Bianchi» e «Laura Bianchi», che hanno lo stesso cognome della lead d'esempio Sofia Bianchi, e «Giulia Neri», che ha il cognome di Luca Neri. Stanno in `dati\lezioni\*.json`, `esercizi\catalogo\dati\` ed `esercizi\strumenti\risposte_e03.json`. Oggi la regola «nomi solo dal cast, un cognome per personaggio» vale solo per l'Officina. Esempio: uno studente che fa il Livello 1 e poi l'Officina incontra prima «Marco Bianchi di Ottica Sole» e poi «Sofia Bianchi di Lumetra AI», senza che siano parenti. Proposta: estendere il cast al Livello 1 in un cantiere futuro (rinominare i due Bianchi e Giulia Neri, aggiungere la prova sui cognomi anche lì); il Livello 1 oggi è congelato nei contenuti, quindi serve il via di France.
25. **«Assistente libero» come nome del componente**: resta nei commenti e nel `_why` di `esercizi\assistente\` (codice dell'assistente, copiato nel kit). Proposta: rinominarlo alla prossima modifica di quel codice.
26. Esito del collaudo del Livello 2 e ordine dei prossimi cantieri (§7).

---

## 10. Trappole (in aggiunta a `KT_CORSO_v01.md` §11 e `KT_CORSO_v02.md` §10)

| Trappola | Cosa succede | Regola |
|---|---|---|
| Unità o pillola cambiata in `corso_officina.json` senza toccare la cornice | il server non parte (errore che nomina l'unità o la pillola) | cambiare `cornice_officina.json` nello stesso momento |
| Nome di persona nuovo in una lezione dell'Officina | `tests\test_contenuti_officina_v3.py` rosso | prima nel cast, poi nella lezione; un cognome per personaggio |
| Titolo di unità o esercizio cambiato | residui in `LEGGIMI.md`, README del kit, bibliografia, `_why`, documenti | `grep` del titolo vecchio in tutto il repo, poi `prepara_codespaces.py` |
| Prova del bot memoria che diventa rossa con «XPASS strict» | non è un guasto: l'obiettivo è raggiunto | togliere il marcatore `xfail` e dichiararlo |
| Parametri del ripasso cambiati pensando alla sola Officina | cambiano anche il Livello 1 (motore condiviso) | per la sola Officina usare `officina.override_config` |
| Browser che blocca la memoria locale | il briefing compare a ogni entrata | è dichiarato, non è un difetto |

---

## 11. Prime 3 mosse di chi riprende

1. Leggere questo KT e la sezione più recente di `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md`; far lanciare a France `collaudo.ps1` (§6.2) e confrontare con il §3.
2. Chiedere a France il punto 1 del §9 (riscontro dopo l'errore), con l'esempio dei numeri del §2.1; poi raccogliere i feedback sul Livello 2 (numerati, con schermata e passo), restituire proposte numerate con esempio, attendere il via.
3. Far ratificare il §8 e decidere gli altri punti del §9; poi aprire il cantiere successivo scelto da France.
