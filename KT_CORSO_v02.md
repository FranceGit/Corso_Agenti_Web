# KT_CORSO_v02 — Documento di passaggio del Corso Agenti AI interattivo

Data: 20/11/2026, a chiusura del cantiere **OFFICINA-V2**. Sostituisce `KT_CORSO_v01.md` (che resta nel repo come storia).
Destinatario: chi riprende il corso senza sapere niente. Questo documento basta da solo per orientarsi; i dettagli stanno nei documenti del repo, aggiornati in questo cantiere:

| Documento | Percorso completo | Per che cosa |
|---|---|---|
| README | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\README.md` | cos'è, avvio rapido, albero commentato, numeri dei due livelli |
| Architettura | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\ARCHITETTURA.md` | pezzi e confini, file generati e di origine, Officina a 10 unità, esercizi 7-16, disposizione a colonne e kit |
| Manutenzione | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\MANUTENZIONE.md` | ricette passo passo, collaudo completo con i numeri attesi (§7), cambio modello Groq (§6) |
| Contratto Officina | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\CONTRATTO_CONTENUTI_OFFICINA.md` | regole vincolanti per lezioni, domande ed esercizi del livello 2 |
| Carta di stile | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\docs\CARTA_STILE_ANIMAZIONI.md` | come si fanno le animazioni «belle» (kit, composizione, ritmo, leggibilità) |
| Fonti verificate | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\docs\FONTI_OFFICINA_V2.md` | URL verificati delle fonti citate dall'Officina (in bibliografia niente URL) |
| Storia | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\PROGRESSI.md` | storia cantiere per cantiere (la più recente in alto) |
| KT precedente | `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\KT_CORSO_v01.md` | regole vitali §5.1, pipeline §6, trappole §11, guida alla pubblicazione del repo studente §8.4: tutte ancora valide |

---

## 1. Stato in sei righe

1. Piattaforma web **«Costruire agenti AI per CRM, marketing e lead generation»** (FastAPI + webapp JS senza librerie, IT/EN, contenuti dietro accesso), in modalità **alpha**.
2. **Livello 1** invariato nei contenuti (8 moduli, 40 pillole, 39 lezioni + 2 laboratori, esercizi 1-6); cambia la **disposizione delle lezioni a colonne** e la lezione P1.3 è stata riscritta col kit nuovo.
3. **Livello 2 «Officina»** espanso a corso completo (~5 ore): **10 unità × 4 pillole = 40 lezioni** con animazioni nuove, **316 domande**, 64 concetti, **esercizi 7-16** (uno per unità; il 16 è il progetto finale a 4 tappe).
4. Tutte le prove verdi nella sandbox: pytest **658 + 1 saltato**, Node **1430** (animazioni), **358** (testi), **30** (kit), browser simulato **182/0** e **66/0**; **Chrome vero: 81 lezioni a 4 risoluzioni, 0 difetti**.
5. Mai visto ancora: Docker vero, Codespace vero, Groq vero, foto in inglese su Chrome di tutte le lezioni.
6. In attesa di **France**: push, collaudo a mano del Livello 2, ratifica delle scelte elencate al §8.

---

## 2. Che cosa è cambiato in OFFICINA-V2 (19-20/11/2026)

1. **Disposizione a colonne** (richiesta di France: lo studente deve capire dove leggere e guardare): ① Leggi a sinistra, ② Guarda al centro, ③ Prova in alto a destra, ④ Risultati in basso a destra, con targhe numerate. Riga-guida che dice dove guardare dopo ogni comando (mai la finestra dei comandi; la scena anche se il comando sta nella scena). Avviso «continua ↓» quando il testo della colonna ① continua sotto (il clic porta al «Prova tu»). Ritorno alla vecchia disposizione: `data-disposizione-lezione="classica"` in `webapp\index.html`.
2. **Kit delle animazioni** `webapp\kit_animazioni.js` (passato alle lezioni in `contesto.kit`, rotta protetta `/protetto/kit/`) + carta di stile. Corretto un difetto sistemico: `pulsa` sovrascriveva il posizionamento (`transform`) e faceva saltare gli elementi all'angolo della scena; ora anima la proprietà `scale` con origine compensata.
3. **Officina 10 unità**: O1 Docker, O2 repo adottato, O3 CRM enterprise, O4 MCP in pratica, O5 assistente libero, O6 Codespaces, **O7 AgentOps 1 «versionare e rilasciare»**, **O8 AgentOps 2 «sorvegliare»**, **O9 sicurezza dell'agente**, **O10 progetto finale**. Lezioni O1-O6 riscritte o nuove; O7-O10 nuove.
4. **Esercizi**: e07-e12 alla versione 2.0 (estesi alle pillole nuove, compatibili con chi aveva già iniziato); e13-e16 nuovi; e16 a tappe (`esercizi\officina\tappe.py`, verbale con `gruppi` e controlli `chiuso`).
5. **Groq parametrico**: modello e limiti solo in `esercizi\assistente\assistente.json` (default `openai/gpt-oss-20b`; piano gratuito verificato il 20/11/2026: 30 richieste/min, 1000/giorno, 8000 token/min, 200000/giorno). Una prova fallisce se una lezione cita limiti diversi.
6. **Specifica MCP** verificata alla fonte: revisione corrente **2026-07-28** (niente sessioni né `initialize`, versione nel `_meta`, `server/discover`, Streamable HTTP con un solo POST). Le lezioni O4 la seguono.
7. **Guasto vero corretto** (c'era già prima): due richieste contemporanee preparavano due volte il laboratorio di un esercizio (errore `UNIQUE constraint failed`, visto sull'esercizio 3). Ora la preparazione è sotto lock (`_blocco_preparazione` in `esercizi\motore\esecutore.py`), con prova che fallisce senza il lock. Dopo la revisione: anche `ricomincia` chiude il CRM sotto lo stesso lock, e `scheda`/`azione`/`verifica` prendono il laboratorio dentro il blocco dell'esercizio.
8. **Test aggiornati e dichiarati**: `tests\test_officina.py` (10 unità da 4 pillole, conteggi letti dal grafo), `tests\test_lezioni_officina.py` (classe propria anche come `lz-${COMPONENTE}` con la costante), `esercizi\tests\conftest.py` (tolti filtro e skip delle lezioni incomplete: ora sono errori), `esercizi\collaudo\flusso_officina.mjs` (unità e pillole lette dal corso), `esercizi\tests\test_officina_kit.py` (`o9` → `o99`, perché o9 ora esiste).

---

## 3. Baseline misurata (20/11/2026, sandbox)

| Suite | Esito |
|---|---|
| pytest `tests` lotti 1-5 | 42 · 71 + 1 saltato · 53 · 33 · 31 |
| pytest `esercizi\tests` | 428 |
| pytest completo | 658 superati, 1 saltato |
| `node tests_js\prova_animazioni.mjs` | 1430 |
| `node tests_js\misura_testi.mjs` (con `JSDOM_DIR`) | 358 |
| `node tests_js\kit_animazioni.mjs` (con `JSDOM_DIR`) | 30 (16 senza jsdom) |
| `strumenti\inserisci_domande.py --verifica strumenti\domande_autori\lotto_o*.json` | 316/316 erogabili |
| `strumenti\prepara_codespaces.py --verifica` | allineato |
| `flusso_browser.mjs` / `flusso_officina.mjs` contro `server_collaudo.py` | 182 passi 0 errori / 66 passi 0 errori |
| `tests_js\layout_chrome.mjs` (Chrome vero, 1280×800, 1440×900, 1600×900, 1920×1080) | 81 lezioni, 0 difetti |
| Copertura righe nuove degli esercizi | 99,1% (e13-e16), 92-100% (e07-e12) |

---

## 4. Commit e push

| Commit | Contenuto |
|---|---|
| (questo cantiere, 2° commit) | OFFICINA-V2 (2): 40 lezioni, 316 domande, esercizi 7-16, kit corretto, guida e avviso di lettura, lock del laboratorio, documentazione, KT_CORSO_v02 |
| `84dc889` | OFFICINA-V2 (1): disposizione a colonne, kit e carta di stile, struttura a 10 unità (commit intermedio, test dell'Officina rossi) |
| `df033f2` | KT_CORSO_v01 |

Il push lo fa France (comandi al §6). Il token GitHub non si memorizza: si usa `$env:GH_TOKEN` nella finestra PowerShell.

---

## 5. Regole di casa (invariate, in breve)

Valgono tutte le regole vitali di `KT_CORSO_v01.md` §5.1: file generati mai a mano (domande dell'Officina ← lotti `lotto_o*.json` con `inserisci_domande.py`); regola delle risposte 3/4/5/7 (7 = 1 corretta + 2 quasi + 2 poco + 2 errate); due livelli a scelta multipla, mai domande aperte; config-first con `_why`, niente ripieghi silenziosi; lezioni ≤500 parole per lingua, passi con «Prova tu», riassunto di 3 frasi, «Decidi tu» senza sequenze indovinabili; ogni lezione cita il suo esercizio; nessuna azienda come autorità; bibliografia senza URL (URL in `docs\FONTI_OFFICINA_V2.md`); sigle con trattino. Push sempre di France; decisioni di prodotto mai in autonomia.

---

## 6. Comandi pronti (PowerShell, PC di France; uno per blocco)

### 6.1 Prendere il lavoro dal pacchetto consegnato e verificarlo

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

Esito in `C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo_esito.txt`; con `S` parte il server su `http://127.0.0.1:8780` (email qualsiasi, codice `DEMO-AGENTI`; «Livello 2 · Officina» in fondo alla barra laterale).

### 6.3 Push (lo fa France)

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

### 6.4 Ripristino

- Tornare al commit intermedio: `git reset --hard 84dc889` (solo se serve davvero; il commit di questo cantiere resta raggiungibile con `git reflog`).
- Backup della cartella di lavoro della sessione cloud: `C:\Claude_desktop\Game_Development\_scambio_corso\backup_cantiere_v01.tgz` … `_v07.tgz` (e successivi).

---

## 7. Aperture (in ordine di priorità)

1. **Collaudo del Livello 2 da parte di France** e raccolta dei feedback numerati (poi proposta, poi via).
2. **Foto su Chrome in inglese** di tutte le lezioni (oggi l'inglese è verificato solo con prove Node e DOM simulato) e foto passo per passo delle lezioni ritoccate per ultime (PO2.3, PO4.1, PO10.x, PO8.2, PO9.3).
3. **Pubblicazione del repo studente** (`PUBBLICA_OFFICINA.cmd`, guida in `KT_CORSO_v01.md` §8.4) e **prova in un Codespace vero** (Docker vero, esercizi O1/O2, Groq vero facoltativo).
4. **Animazioni del Livello 1 nel nuovo stile** (approvato in linea di principio): oggi solo P1.3 è nel nuovo stile.
5. Cantieri futuri approvati in linea di principio: **versione PDF**, **assistente della piattaforma** (solo uso della piattaforma), **post-beta: sostituire patowari** con un CRM didattico originale MIT.
6. Pulizie tecniche non urgenti: unificare i due validatori minimi di schema (`esercizi\officina\schema_minimo.py` e `esercizi\assistente\schema_minimo.py`); `ciclo_agente` ancora in `regole_lezioni.componenti_senza_riassunto`; palette del kit come costanti nel kit; buco nella numerazione dei concetti del grafo dell'Officina (manca CO41); i generatori delle lezioni O10 fuori dal repo (`_lavoro\o10\`) divergono dai JSON nel repo (i JSON del repo fanno fede).
7. Prima della **beta**: spegnere `alpha.modalita_alpha`.

---

## 8. Da ratificare (scelte prese dagli agenti, reversibili, in attesa di France)

1. Disposizione a colonne e carta di stile delle animazioni.
2. Struttura a 40 pillole (titoli e concetti in `dati\officina\corso_officina.json`).
3. Una sola composizione di scena per lezione (circa 600-640 × 400-440) invece di più formati; testo in scena ≥13 px reali alla colonna più stretta.
4. Numeri illustrativi dichiarati nelle lezioni (costi del canarino, soglie, finestre di tempo, crediti dei minuti CI…).
5. PO8.2 parte solo quando lo studente preme «Avvia 30 minuti» (prima partiva da sola).
6. O10: contatori «0/N» prima della prova, «—/N» nel «Decidi tu»; scena allineata in alto.
7. **Deciso da France il 22/11/2026**: nomi inventati. Nella copia di patowari (`leads.csv`, `campaign_summary.md`, dichiarato in `PROVENIENZA.md`) e in lezioni, domande e log ricostruito i 5 lead sono Sofia Bianchi, Davide Ferraris, Chiara Pozzi, Pietro Gatti, Noemi Galbiati (email `.example`, aziende di fantasia). PO2.3: nel test `monkeypatch.setenv` con chiave finta.
8. PO3.x: `activity:create` dichiarata azione del CRM dell'Officina (non è nell'estratto di Nebula).
9. Avviso «continua ↓» nella colonna ①; guida dopo un comando che non cita mai la finestra dei comandi.
10. Rapporti completi con le altre scelte minori: `C:\Claude_desktop\Game_Development\_scambio_corso\` (nel bundle di consegna, cartella `rapporti`).

## 9. Decisioni aperte (da chiedere a France)

0. Revisione a contesto fresco fatta il 20-22/11/2026: 9 difetti corretti (server MCP di riferimento di O4 coperto al 99%, date con fuso, token in bytes, `description` obbligatoria, testi delle tappe in `esercizi\config\officina.json`, soglia di tappa validata all'avvio, misure dell'avviso di lettura in CSS). **Decisi da France il 22/11/2026 e applicati**: l'esercizio 10 (versione 2.1) controlla `description` come il server di riferimento; `LEGGIMI.md` di O4 spiega le date con e senza fuso.

1. **Fatto il 22/11/2026** (decisione di France): tolta da `esercizi\config\officina.json` la voce `parametri_esercizi.11` (resta `"11": {}`).
2. Esito del collaudo del Livello 2 e perimetro dei ritocchi.
3. Ordine dei prossimi cantieri (§7.4-7.5).

---

## 10. Trappole nuove (in aggiunta a `KT_CORSO_v01.md` §11)

| Trappola | Cosa succede | Regola |
|---|---|---|
| `pulsa`/`posiziona` sullo stesso elemento con un kit vecchio | l'elemento salta all'angolo della scena | il kit corretto anima `scale`; elementi ruotati o scalati: pulsazione su un gruppo annidato (il kit lo impone con un errore) |
| Prove Chrome in parallelo nella sandbox (2 CPU) | code di decine di minuti, timeout | una sola prova Chrome alla volta (`flock /tmp/cantiere_pesante.lock`) |
| `server_collaudo.py` con una cartella di stato già esistente | `FileExistsError` | cartella di stato sempre nuova |
| Lezioni incomplete durante cantieri paralleli | prima venivano saltate in silenzio dai test degli esercizi | ora il catalogo incompleto è un errore: lavorare su copie o in `_lavoro\` finché JSON + JS + prova non sono pronti insieme |
| Richieste contemporanee sulla stessa pagina di un esercizio | doppia preparazione del laboratorio | lock `_blocco_preparazione` (non toglierlo) |

---

## 11. Prime 3 mosse di chi riprende

1. Leggere questo KT e la sezione più recente di `PROGRESSI.md`; fare lanciare a France `collaudo.ps1` (§6.2) e confrontare con il §3.
2. Raccogliere i feedback di France sul Livello 2 (numerati, con schermata e passo), restituire proposte numerate con esempio, attendere il via.
3. Far ratificare il §8 e decidere il §9; poi aprire il cantiere successivo scelto da France.
