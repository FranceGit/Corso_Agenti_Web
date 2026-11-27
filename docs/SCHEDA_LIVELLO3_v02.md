# Scheda di valutazione per un eventuale Livello 3 — v02 (27/11/2026)

Riguarda il **corso** (che cosa insegnare dopo Livello 1 e Officina), non il materiale di studio (per quello vedi `ELENCO_STUDIO_v01.md`).

Fonti analizzate: 6 repository (clonati il 27/11/2026 in `/home/claude/cantiere/_lavoro/v5/livello3/repo/`), 14 PDF della cartella di France (testo estratto in `/home/claude/cantiere/_lavoro/v5/livello3/txt/`), elenco `agents_2026.txt`.

---

## 1. Che cosa coprono già Livello 1 e Livello 2

1.1 **Livello 1 (8 moduli, 40 pillole, concetti):** M1 che cos'è un agente e lo spettro dell'autonomia; M2 istruzioni di sistema, uscite strutturate, ragionamento, allucinazioni; M3 caso guidato di lead generation (contratti dati, scoring, arricchimento, outreach, classificazione delle risposte); M4 strumenti e MCP, scoperta progressiva, prompt injection e minimo privilegio; M5 contesto, sessioni, memoria, RAG, privacy; M6 multi-agente (specializzazione, schemi di orchestrazione, A2A, trappole); M7 valutazione e osservabilità (set di prova, LLM giudice, metriche di business); M8 produzione e governance (supervisione umana, kill switch, audit, costi, blueprint).
1.2 **Livello 2 «Officina» (11 anelli O0-O10, 128 schede, 902 domande):** O0 banco di lavoro (file, JSON/YAML, terminale, GitHub, Codespace, segreti); O1 Docker; O2 adottare un repo sconosciuto (README, test, log, licenze); O3 dentro un CRM enterprise (schema, utente dell'agente, permessi ABAC, eventi firmati); O4 MCP in pratica (tre server, recinto, server proprio, trasporti); O5 assistente su modelli gratuiti (backend, chiavi, limiti, schema, strumenti con tetto e conferma); O6 Codespaces (costi, porte, segreti); O7 AgentOps 1 (versioni, casi di prova, controllo in CI, canarino, ritorno indietro); O8 AgentOps 2 (tracce, allarmi, causa radice, resoconto senza colpe); O9 difese (istruzioni nascoste, conferme, chiavi esposte, dati minimi, cancellazione); O10 progetto finale.
1.3 **Che cosa manca, in sintesi:** (a) una squadra di agenti costruita e messa al lavoro davvero (M6 la spiega, nessun anello la fa costruire); (b) un CRM pensato per essere usato dagli agenti (O3 usa un CRM classico con un utente per l'agente); (c) l'invio verso i clienti con consenso, freni e coda di approvazione (M3 lo accenna, O9 difende, nessuno lo progetta); (d) le regole aziendali scritte come file che l'agente legge (ICP, tono di marca); (e) come misurare un pilota e decidere se passare in produzione (M7 dà le metriche, nessuno insegna a impostare un pilota con gruppo di controllo e costo unitario).

---

## 2. Argomenti candidati per il Livello 3

Valutazione: utilità per manager e professionisti di CRM/marketing (alta, media, bassa).

| N. | Argomento | Utilità pratica | Prerequisiti | Fonti analizzate (licenza) | Rischi |
|---|---|---|---|---|---|
| 2.1 | **Scegliere la forma della squadra di agenti**: supervisore, gerarchica, «ambiente informativo unico» (SIE: un agente per ogni fonte di dati, un coordinatore che instrada), sciame; flusso deciso prima o deciso dal modello; che cosa si passano gli agenti (tutta la traccia o solo il risultato) | **Alta**: è la domanda che un manager deve saper fare a un fornitore («perché tre agenti e non uno?»). Il paper dà una regola chiara: SIE per dati sparsi e diversi, gerarchica per processi stabili e regolati | M6, O4, O5 | Renney et al. 2026, arXiv 2601.03328 e versione pubblicata J. Artif. Intell. 8 (CC BY 4.0); adclaw (Apache-2.0) come esempio di coordinatore + specialisti | Il paper ha numeri piccoli (3 valutatori, 24 email) e gli autori lo dicono: va presentato come caso, non come prova |
| 2.2 | **Il CRM pensato per gli agenti**: una chiave per ogni agente, `external_id` e operazioni ripetibili senza duplicati (idempotenza), cancellazione reversibile, lo schema letto prima di scrivere, la cronologia come fonte di verità, ruoli limitati, limite di frequenza | **Alta**: sono le regole che evitano duplicati e danni nel CRM; trasferibili a Salesforce/HubSpot | O3, O4 | NakatomiCRM (MIT): README, `AgentLab.md` (sezione «Anti-patterns»), test su approvazioni, audit, idempotenza | Progetto giovane (8 stelle, 70 commit): usare i concetti e i file come esempio, non come prodotto consigliato |
| 2.3 | **Outreach con consenso e freni**: invio solo a contatti con consenso registrato, regole d'invio (ore di silenzio nel fuso del contatto, tetto settimanale, pausa dopo una conversazione), l'agente propone e la persona approva, promozione a invio autonomo per argomento, pausa automatica se crescono rimbalzi o disiscrizioni | **Alta**: tocca GDPR e reputazione del marchio; è il punto dove un agente di marketing fa più danni | M3, O9, GDPR (in bibliografia) | Munin (MIT, 1.087 commit, molto attivo): moduli Outreach, Journeys, CRM (consenso) | Prodotto con versione cloud a pagamento: insegnare le regole, non il prodotto |
| 2.4 | **Misurare un pilota e decidere**: velocità di sviluppo, quantità per minuto, costo unitario, qualità su 5 dimensioni (correttezza, utilità, chiarezza, aderenza alle fonti, sicurezza), scala di aderenza 1-3-5, confronto con gruppo di controllo, quando NON passare in produzione | **Alta**: è il lavoro del manager. Caso reale: risposte ai clienti 5 al minuto a circa 0,05 sterline contro 3 al minuto a 0,33 sterline a mano | M7, O7, O8 | Renney et al. 2026 (CC BY 4.0), §5.1 e caso CS3; dati su OSF (CC BY-NC 4.0); Munin (gruppo di controllo nei journey) | Numeri del caso non generalizzabili; servono esercizi con dati inventati dichiarati |
| 2.5 | **Le regole aziendali come file**: ICP, tono di marca, politica sui concorrenti scritti in file che l'agente legge; prova a secco come impostazione predefinita; catalogo di operazioni (pronte, abbozzate, idee); file di istruzioni per agenti (AGENTS.md, CLAUDE.md, skill) | **Media-alta**: chi fa marketing scrive quelle regole; il tecnico le collega | O2, O7 | crm-ai-operators (MIT; cartelle `manifests/core/guidelines/`, `skills/`); munin e crm-ai-operators hanno `AGENTS.md`/`CLAUDE.md`; guida skill di Anthropic (già in bibliografia) | crm-ai-operators funziona solo con un account Personize (servizio a pagamento): usare solo gli schemi |
| 2.6 | **Una squadra di agenti per il marketing di contenuti**: personaggi con identità propria, instradamento con @etichetta, coordinatore, competenze (skill) controllate prima dell'uso, catena di modelli di riserva, compiti a calendario | **Media**: utile e concreto, ma vicino a strumenti che cambiano ogni mese | M6, O4, O5, O9 | adclaw (Apache-2.0, 73 commit, deriva da CoPaw/AgentScope) | adclaw contiene pratiche da NON insegnare come modello: installazione con `curl … | bash`, caselle email usa e getta che cliccano link di conferma, «auto-riparazione» delle skill fatta dal modello. Ottimo invece come esercizio «trova i rischi» |
| 2.7 | **Oltre MCP: A2A e protocolli tra agenti e CRM** | Bassa-media per manager | M6, O4 | NakatomiCRM `docs/A2A.md`, `docs/ACP.md`; spec A2A | Standard ancora in movimento |
| 2.8 | **Scegliere piattaforma e framework (costruire o comprare)** | Media | M8 | DataCamp «The Best AI Agents in 2026» (articolo gratuito, © DataCamp) | Invecchia in pochi mesi; meglio una griglia di scelta che un elenco di prodotti |

---

## 3. Valutazione di ogni repository e PDF

### 3.1 Repository

| N. | Repository | Licenza | Maturità (27/11/2026) | Cosa prendere | Cosa NON prendere |
|---|---|---|---|---|---|
| 3.1.1 | https://github.com/citedy/adclaw | Apache-2.0 | 73 commit, ultima versione pubblica 1.0.33 (1/8/2026); stelle non visibili sulla pagina; 1.232 file | Idea di squadra con coordinatore e personaggi; controllo di sicurezza delle skill (punteggio da analisi statica + revisione del modello); catena di modelli di riserva; compiti a calendario | Installazione `curl | bash`; email usa e getta con conferme automatiche (rischio di violare i termini dei servizi); rete «Clawsy» a karma; dipendenza dal servizio Citedy per 52 strumenti |
| 3.1.2 | https://github.com/mrdulasolutions/NakatomiCRM | MIT | 8 stelle, 70 commit, v1.0.x, ultimo commit 22/11/2026; FastAPI + PostgreSQL, CI con test, ~40 file di test | Il modello «CRM come stato di business per gli agenti»; `AgentLab.md` (schemi SDR, triage, anti-errori); idempotenza, approvazioni, audit con differenze, chiavi con ambiti; guida «5 minuti» con Docker | Integrazioni a terzi (Railway, Apollo, ImportYeti) non necessarie al corso |
| 3.1.3 | https://github.com/adriansanthosh77-dev/Autonomous-sales-agent | MIT | 2 stelle, 14 commit, ultimo 8/5/2026; il «registro di 30 agenti» è un file di descrizioni (448 righe), 3 file di test minimi | Il formato della scheda di un agente (missione, attivatori, strumenti, passaggi, guardrail) come esercizio di progettazione | Le promesse del README («sostituisci un SDR da 50.000 $ con 50 $/mese»): utile solo come esempio di README da leggere con sospetto (aggancio a O2.N3) |
| 3.1.4 | https://github.com/Nazmul0005/ai-sales-crm | **nessun file LICENSE** (il README mostra solo un'etichetta «MIT») | 18 file, ultimo commit 26/12/2025; FastAPI + Groq + MailHog, CSV | Niente di nuovo: copre ciò che M3 e O2 già fanno | Tutto: senza licenza non si può riusare (aggancio a O2.N7 «Posso usarlo?») |
| 3.1.5 | https://github.com/personizeai/crm-ai-operators | MIT | 2 stelle, 107 commit, ultimo 15/7/2026; TypeScript; 29 operazioni dichiarate «live» | Catalogo di operazioni CRM (scoring ICP, ricerca, arricchimento, prossima azione); regole aziendali come file; prova a secco predefinita; esempio di hook per Claude Code | Funziona solo con account Personize (`PERSONIZE_SECRET_KEY` obbligatoria): non eseguibile nel corso; numeri economici del README non verificabili |
| 3.1.6 | https://github.com/getmunin/munin | MIT (con politica sulle licenze delle dipendenze verificata in CI) | 17 stelle, 1.087 commit, ultimo 17/11/2026; monorepo TypeScript, 307 strumenti MCP, `docker compose up` | Le regole di outreach governato (consenso, regole d'invio, coda di revisione, promozione per argomento, gruppo di controllo, pausa automatica); il CRM con riassunti AI separati dai dati inseriti a mano | Il resto della piattaforma (CMS, analytics, voce): troppo vasto; la versione ospitata è commerciale |

### 3.2 PDF della cartella di France

| N. | Documento | Licenza / provenienza | Valutazione | Uso proposto |
|---|---|---|---|---|
| 3.2.1 | `2601.03328v1.pdf` — Renney, Nethercott, Renney, Hayes, «LLM-Enabled Multi-Agent Systems…», arXiv, gen. 2026 | CC BY 4.0 | Buono: definizioni chiare (flusso, interazione, condivisione della storia, topologie), tre casi reali, limiti dichiarati | Fonte principale di 2.1 e 2.4 |
| 3.2.2 | `TSP_JAI_78487.pdf` — stessa ricerca, **versione pubblicata e rivista**: J. Artif. Intell. 2026;8, doi 10.32604/jai.2026.078487 | CC BY 4.0 | Migliore del preprint: aggiunge indicatori di valutazione (§5.1), scala di aderenza, confronto SIE/gerarchica (§5.5), lavori futuri | Citare questa versione; il preprint solo come storia |
| 3.2.3 | «Building Your First MCP Server» — CallMissed Team, 8/5/2026 (voce 06 dell'elenco) | articolo gratuito di un'azienda (tutti i diritti riservati) | Lungo e corretto (FastMCP), ma O4.3 copre già il server proprio | Lettura facoltativa; nessuna citazione nuova |
| 3.2.4 | «Run MCP Servers In Seconds With Docker» — P. Saraf, DEV Community (voce 05) | articolo gratuito, diritti dell'autore | Breve, pratico: catalogo e toolkit MCP di Docker Desktop | Al massimo una nota in O1/O4 |
| 3.2.5 | «The Complete Guide to MCP…» — S. Dutta, Medium, 30/3/2025 (voce 04) | articolo gratuito su Medium | Personale e datato (Cline, Windsurf 2025) | Non usare |
| 3.2.6 | «Top 6 Open Source AI Tools by GitHub Stars…» — NocoBase, Medium, 3/6/2026 (voce 03) | articolo promozionale | Classifica per stelle, scritta da un fornitore che si mette in elenco | Non usare |
| 3.2.7 | «MCP: 10 Must-Try MCP Servers for Developers» — Mr. Ånand, Substack, 31/8/2025 | newsletter gratuita | Elenco datato | Non usare |
| 3.2.8 | «The Best AI Agents in 2026: Tools and Frameworks Compared» — DataCamp | articolo gratuito, © DataCamp | Panoramica ordinata (framework, no-code, piattaforme) | Fonte di contorno per 2.8 |
| 3.2.9 | «Agentic AI Roadmap…» — upGrad, 27/10/2026 | pagina promozionale | Superficiale, spinge i propri corsi | Non usare |
| 3.2.10 | «Free 90-Day Agentic AI Roadmap…» — M. Krishna, post LinkedIn | post gratuito; il PDF allegato non è nella cartella | Promozionale | Non usare |
| 3.2.11 | «MCP Servers: A Comprehensive Guide» (T. Ramchandani), «MCP: The Missing Link…» (D. Yadav), «The Agentic AI Engineer Roadmap for 2026» (Anubhav) | **salvati da Freedium**, un sito che aggira il paywall di Medium | Non utilizzabili come fonte del corso, per regola. Non li ho analizzati nel merito | Se servono, citare solo l'articolo originale su Medium/Towards AI (l'URL completo nel PDF è troncato) e leggerlo con abbonamento |
| 3.2.12 | `future-of-crm-with-ai.pdf` (cartella `downloads/`) | già in bibliografia (`crmd`) | Il PDF è solo immagini (3 pagine) | Nessuna azione |

---

## 4. Proposta di anelli del Livello 3

Struttura come l'Officina: ogni anello ha **8 schede di nucleo (N1-N8) + 4 di approfondimento**. Stima delle domande calcolata sull'Officina (72-88 domande per anello normale, 128-142 per difese e progetto finale).

| N. | Anello | Tipo | Contenuto | Fonti | Schede | Domande stimate |
|---|---|---|---|---|---|---|
| 4.1 | **T1 Una squadra o un agente solo?** | nucleo | Quando servono più agenti (oltre 8-12 strumenti un agente peggiora, secondo il paper); supervisore, gerarchica, SIE, sciame; flusso fisso o deciso dal modello; passaggio di tutta la traccia o del solo risultato; prova guidata: trasformare l'assistente di O5 in coordinatore + 2 specialisti | Renney 2026 (CC BY 4.0); adclaw (Apache-2.0) | 12 | 75-85 |
| 4.2 | **T2 Il CRM che lavora con gli agenti** | nucleo | Una chiave per agente; `external_id` e idempotenza; schema letto prima di scrivere; cancellazione reversibile; cronologia e audit; ruolo mai «owner»; limite di frequenza; prova guidata su un CRM didattico ispirato a Nakatomi | NakatomiCRM (MIT) | 12 | 75-85 |
| 4.3 | **T3 Scrivere ai clienti senza fare danni** | nucleo | Consenso registrato; ore di silenzio e tetto settimanale; l'agente propone, la persona approva; promozione a invio autonomo per argomento; pausa automatica su rimbalzi; prova guidata: coda di approvazione nel CRM del corso | Munin (MIT); GDPR e Garante (in bibliografia) | 12 | 90-110 (tema GDPR, più domande) |
| 4.4 | **T4 Le regole dell'azienda in un file** | approfondimento | ICP, tono di marca, politica concorrenti come file; prova a secco predefinita; catalogo di operazioni; AGENTS.md e skill | crm-ai-operators (MIT, solo schemi); guida skill Anthropic | 12 | 72-80 |
| 4.5 | **T5 La squadra del marketing di contenuti, e i suoi rischi** | approfondimento | Personaggi, instradamento, skill controllate, modelli di riserva, calendario; esercizio «trova i rischi» sul README di adclaw | adclaw (Apache-2.0); OWASP agentic (in bibliografia) | 12 | 72-80 |
| 4.6 | **T6 Il pilota che convince** | nucleo | Indicatori (velocità, quantità, costo unitario, 5 dimensioni di qualità, scala di aderenza); gruppo di controllo; variabilità tra valutatori; quando fermarsi; prova guidata: scheda di pilota su dati inventati | Renney 2026 (CC BY 4.0), dati OSF (CC BY-NC 4.0, solo citati); Munin (holdout) | 12 | 75-85 |
| 4.7 | **T7 Progetto finale del Livello 3** | nucleo | Squadra di agenti su CRM per agenti, con outreach governato e pilota misurato | tutte le precedenti | 12 | 130-145 |
| **Totale** | | 5 nucleo + 2 approfondimenti | | | **84** | **circa 590-670** |

Alternativa più leggera: solo i 5 anelli di nucleo (60 schede, circa 445-510 domande).

---

## 5. Da ratificare / domande di prodotto per France

5.1 **Si fa il Livello 3?** Proposta: sì, centrato su «squadra di agenti + CRM per agenti + invio governato + pilota misurato», perché sono i quattro vuoti rimasti dopo L1 e L2 (punto 1.3).
5.2 **Formato:** 7 anelli (84 schede) come sopra, oppure la versione leggera da 5 anelli (60 schede)? Esempio: la versione leggera toglie «regole in un file» e «squadra di contenuti», che restano come letture.
5.3 **Software della prova guidata:** proposta di scrivere un CRM didattico nostro che imita le regole di Nakatomi e Munin (licenze MIT, citate), invece di far installare quei prodotti. Motivo: Munin ha 2.042 file e 307 strumenti, troppo per uno studente; Nakatomi è giovane.
5.4 **adclaw solo come esercizio «trova i rischi»** e non come modello da imitare (motivi al punto 3.1.1). Da confermare.
5.5 **Esclusi dal corso:** ai-sales-crm (senza licenza), Autonomous-sales-agent (scheletro), crm-ai-operators eseguibile (richiede account a pagamento; se ne usano solo gli schemi).
5.6 **PDF salvati da Freedium (3.2.11):** proposta di toglierli dalla cartella del corso e, se servono, sostituirli con il link all'articolo originale. Da confermare.
5.7 **Fonte da citare per il paper:** la versione pubblicata (doi 10.32604/jai.2026.078487) invece del preprint arXiv.
5.8 **Lingua:** il Livello 3 resta bilingue IT/EN come L1 e L2 (proposta: sì, nessun cambio).
5.9 **Ordine:** proposta T1 → T2 → T3 → T6 → T7, con T4 e T5 sbloccabili dopo T2.


---

## 6. Decisioni di France del 27/11/2026 (vincolanti)

6.1 **D1** I quattro temi (squadra di agenti, CRM per agenti, scrivere ai clienti senza danni, pilota misurato) più il progetto finale vanno bene. **Il Livello 3 NON si avvia: resta un progetto.**
6.2 **D2** Versione **completa** (7 anelli, circa 84 schede), ma **non adesso**.
6.3 **D3** Esercizi su un **CRM didattico creato ad hoc**, che imita le regole di NakatomiCRM e munin (MIT, citati).
6.4 **D4** Fonti: «prendi il meglio senza appesantire il corso, solo ciò che è di valore, originale e di rilevante utilità pratica o esplicativa». Scelta del coordinatore al punto 7.
6.5 **D5** I 3 PDF da Freedium restano dove sono; i loro contenuti sono riassunti con parole nostre in `F:\A\CD\Game_Development\Gamification\Gamification_corsi_AI\building_agents\RIEPILOGO_ARTICOLI_MCP_ROADMAP_v01.md` (concetti e consigli pratici, con note critiche).
6.6 Scelte minori applicate: paper citato nella versione pubblicata (doi 10.32604/jai.2026.078487); bilingue IT/EN; ordine T1 → T2 → T3 → T6 → T7, con T4 e T5 dopo T2.

## 7. Che cosa si prende da ogni fonte (D4)

| N. | Fonte | Cosa si prende | Dove | Cosa si lascia |
|---|---|---|---|---|
| 7.1 | Renney 2026 (paper, CC BY 4.0) | Quando conviene una squadra (oltre 8-12 strumenti un agente solo peggiora); topologie; passare tutta la traccia o solo il risultato; indicatori del pilota e scala di aderenza | T1, T6 | Dati grezzi OSF (non commerciali): solo citati |
| 7.2 | NakatomiCRM (MIT) | Le regole del CRM per agenti: una chiave per agente, `external_id` e idempotenza, schema letto prima di scrivere, cancellazione reversibile, cronologia e audit, ruolo mai «owner», limite di frequenza | T2, cuore del CRM didattico | Il prodotto e il suo codice |
| 7.3 | munin (MIT) | Invio governato: consenso registrato, ore di silenzio, tetto settimanale, coda di approvazione, promozione all'invio autonomo per argomento, pausa automatica sui rimbalzi, gruppo di controllo | T3, T6 | Il resto della piattaforma (CMS, analytics, voce) |
| 7.4 | crm-ai-operators (MIT) | Regole aziendali come file (cliente ideale, tono, concorrenti); prova a secco come impostazione predefinita; catalogo di operazioni | T4 | L'esecuzione (richiede un account a pagamento) |
| 7.5 | ai-sales-crm (senza licenza) | Solo idee: filiera contatti → punteggio → dati completati → email → report, con casella email finta e risposte simulate; diventa l'esercizio guidato di T3 | T3 | Codice, testi, prompt (non riutilizzabili) |
| 7.6 | adclaw (Apache-2.0) | Un solo esercizio «trova i rischi» sul README (installazione da comando scaricato al volo, caselle usa e getta che cliccano i link di conferma) | T5 | Ogni uso come modello da imitare |
| 7.7 | Autonomous-sales-agent (MIT) | Niente: è uno scheletro e le idee utili sono già coperte da 7.2-7.4 | — | Tutto |
| 7.8 | 3 articoli Freedium (riassunto D5) | Rinforzi per l'Officina, già oggi: elenco «cosa la libreria non fa per te», 5 errori comuni dei server MCP, errori strutturati in tre tipi, paginazione e versione riassunta degli strumenti, «quando NON usare MCP»; per il Livello 3: idempotenza e ripresa dal passo interrotto, credenziali sul server e mascheramento dei dati personali | O4, O9; T2, T3 | Opinioni dell'autore («il prompt engineering è morto», «un framework ha vinto»), il dato non verificato del 60% |

Criterio: ogni fonte entra con al massimo uno o due concetti che il corso non ha già; nessuna installazione di prodotti di terzi per lo studente.
