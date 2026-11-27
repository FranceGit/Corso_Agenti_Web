# Carta di stile delle animazioni — Corso Agenti AI — v01 (20/11/2026)

Vale per ogni scena (finestra ③) delle lezioni del Livello 1 e dell'Officina. Strumento comune: `webapp/kit_animazioni.js` (il «kit»), che la shell passa alle lezioni in `contesto.kit`. I numeri di questa carta sono le costanti esportate dal kit (`PALETTE`, `TIPO`, `SCENA`, `DURATE`, `CURVE`): se cambia un numero, cambia nel kit e qui.

## 1. Principi

1. **Una scena, un esempio.** Ogni lezione usa un solo esempio coerente dall'inizio alla fine (il lead «Alfa», la richiesta del CRM). I passi lo mostrano da angoli diversi, non lo sostituiscono.
2. **Il movimento spiega.** Si muove solo ciò che sta cambiando nel concetto: una richiesta che viaggia, un dato che si trasforma, un contatore che sale. Niente animazioni decorative.
3. **Trasformare, non sostituire.** Uno stato che cambia (colore, etichetta, forma) passa dal vecchio al nuovo con una transizione: l'occhio deve vedere *che cosa* è cambiato.
4. **Primo piano e contesto.** Quello di cui parla il passo è a piena intensità; il resto resta visibile ma sbiadito (opacità 0,35). Un clic su un blocco lo apre in primo piano; il resto sbiadisce.
5. **Poco testo, grande.** Nella scena solo etichette e note brevi (al massimo 2 righe). Le spiegazioni lunghe stanno nella finestra ② (diario, esito). Nessuna tabella dentro la scena.
6. **Forme piatte e poche.** Rettangoli arrotondati, cerchi, linee. Niente ombre pesanti, sfumature solo dove codificano un valore.
7. **Il colore ha un significato fisso** (§2). Mai il colore da solo: ogni stato ha anche un'etichetta o un'icona.

## 2. Palette semantica

Valori in `PALETTE` del kit; in pagina diventano variabili CSS `--ka-<ruolo>`, `--ka-<ruolo>-testo`, `--ka-<ruolo>-chiaro`, dichiarate sotto `.lz-<componente>` da `kit.stileScena()`.

| Ruolo | Significato (sempre lo stesso) | Tinta (forme) | Testo (scritte, e fondo per testo bianco) | Chiaro (fondi) |
|---|---|---|---|---|
| `agente` | l'agente, il modello, il client che decide | #1d4ed8 | #1e40af | #dbeafe |
| `dato` | leggere, percepire, dati in ingresso | #0ea5e9 | #0369a1 | #e0f2fe |
| `ragiona` | ragionare, decidere | #1f6f78 | #155e63 | #d5f1f0 |
| `azione` | agire, chiamata a uno strumento, richiesta in viaggio | #f59e0b | #b45309 | #fef3c7 |
| `ok` | risultato riuscito, osservazione, risposta | #10b981 | #047857 | #d1fae5 |
| `avviso` | funziona ma con un rischio, fermata prudente | #ea580c | #ad3a0a | #ffedd5 |
| `errore` | rifiuto, guasto, blocco | #e11d48 | #be123c | #ffe4e6 |
| `neutro` | spento, scollegato, non coinvolto | #94a3b8 | #475569 | #f1f5f9 |
| `identita_1..3` | tre identità senza giudizio (es. tre server) | #0284c7 / #047857 / #0d9488 | #0369a1 / #065f46 / #0f766e | #e0f2fe / #d6f5e8 / #ccfbf1 |
| `temperatura` (freddo, tiepido, caldo) | solo per la temperatura di un lead, sempre con l'etichetta | #38bdf8 / #f59e0b / #f43f5e | #0369a1 / #b45309 / #be123c | — |

COLORI-RISERVA (decisione di France del 27/11/2026): niente viola, lilla o indaco nelle scene; `agente` è blu, `ragiona` verde petrolio, `identita_2` verde scuro. Nei testi delle lezioni che nominano un colore (legende «rettangolo blu», didascalie) il nome va tenuto allineato alla palette; dove si può, meglio nominare la forma o l'etichetta che il colore.

Più `inchiostro` #17203b (testo principale), `tenue` #4b5675 (testo secondario), `linea` #cfd6e6 (tracciati a riposo), `carta` #ffffff, `fondo` #f6f8fc.

Regole di contrasto (WCAG AA, controllate da `tests_js/kit_animazioni.mjs`):
- testo colorato su bianco o su `fondo`: solo le varianti `-testo`, `inchiostro`, `tenue` (≥ 4,5:1);
- testo bianco: solo su varianti `-testo`, `agente` o `inchiostro` (≥ 4,5:1);
- le tinte servono per forme, bordi, nastri (≥ 3:1 rispetto al fondo non è richiesto per le decorazioni, ma lo è per i bordi che portano informazione: usare `-testo` se il bordo è l'unico segnale).

## 3. Tipografia

- Testo in scena ≥ **13 px reali** alla larghezza minima della zona. Con la scena standard (§4) significa **≥ 14 unità di viewBox** (`TIPO.min_viewbox`): 14 × 560/600 = 13,07 px.
- Gerarchia (unità di viewBox): titolo 18 grassetto, etichetta 15 grassetto, testo e note 14, numeri grandi dei contatori 26-30 grassetto.
- Testo HTML dentro la scena (codice, elenchi): ≥ 13 px (`.8125rem`), monospazio per codice e nomi di strumenti.
- Una nota: al massimo 2 righe; un'etichetta: 1-2 righe. La larghezza si stima con `kit.larghezzaStimata()` (prudente, deterministica) e le prove Node controllano che ogni testo stia nel suo riquadro in IT e EN.

## 4. Griglia e dimensioni della scena

- Zona della scena: da **560 × 480** a **1000 × 680** px (colonna centrale della shell). L'SVG ha `viewBox` fisso e scala con `width: 100%; height: auto; max-height` (parametro `--ka-altezza-max`, default 680 px): la scala reale è min(larghezza/600, altezza/H).
- ViewBox standard **600 × 480** (`SCENA`); varianti più basse (600 × H, H ≥ 300) quando sotto l'SVG c'è un pannello HTML (codice, elenco). Margine interno 8 unità; griglia di 4 unità per posizioni e misure.
- Niente elementi fuori dal viewBox; niente testo sotto 14 unità; nessuna sovrapposizione fra etichette (controllata dalle prove della lezione).
- La barra di riproduzione (Avvia/Pausa, Un passo, Da capo, Velocità) sta sotto l'SVG, nella scena.
- Zone misurate dall'agente SHELL su Chrome (finestra ② «Guarda»): 1280×800 → 611 × 424-523 px; 1440×900 → 714 × 602-644; 1600×900 → 804 × 602-644; 1920×1080 → 788 × 782-824. A 1280×800 al disegno restano circa 611 × 376 px (meno la barra) o 611 × 296 (meno un pannello di codice).
- Per reggere tutte le zone una scena può avere **più composizioni** dello stesso disegno (es. «alto» 600×480, «compatto» 650×392, «largo» 880×360) e sceglie con un ResizeObserver quella che dà il testo più grande (`sceltaFormato`); le prove controllano ogni composizione. Un pannello HTML sotto l'SVG (codice, elenco) ha un'altezza minima e scorre al suo interno; l'SVG non lo spinge mai fuori.
- Gli oggetti che si muovono (gettoni, pacchetti) nascono già nella loro posizione di partenza, mai in (0,0).

## 5. Durate e curve

| Nome (`DURATE`) | ms | Uso |
|---|---|---|
| `breve` | 180 | sbiadire, accendere un bordo |
| `media` | 420 | trasformazione di colore/etichetta, comparsa di una nota |
| `lunga` | 800 | primo piano, zoom della telecamera |
| `viaggio` | 900 | un oggetto che percorre un tracciato (si scala con la lunghezza) |
| `pausa` | 600 | respiro fra due passi del racconto |
| `riga` | 70 | una riga di codice che si scrive |

Curve (`CURVE`): `entra` cubic-bezier(.2,.8,.2,1) per ciò che compare; `esce` cubic-bezier(.4,0,1,1) per ciò che sparisce; `muove` cubic-bezier(.65,0,.35,1) per i viaggi; `rimbalzo` cubic-bezier(.3,1.5,.5,1) per un arrivo che «scatta»; il rimbalzo di un rifiuto è un'andata e ritorno con `muove`.
La velocità scelta dallo studente divide tutte le durate (0,5×–2,5×).

## 6. Regole di movimento

1. Si muove **un oggetto alla volta** nel punto di cui parla il racconto; il resto è fermo (al massimo un nastro che scorre lentamente per dire «qui passa il flusso»).
2. Un oggetto che viaggia segue sempre un **tracciato visibile** (cavo, nastro, binario); il tracciato si accende mentre lo percorre.
3. Ogni cambiamento di stato è una **trasformazione** (colore, forma, etichetta) di durata `media`; il nuovo valore resta.
4. I **contatori** salgono o scendono contando, non saltano.
5. Un **rifiuto** si vede: l'oggetto arriva al punto di blocco, rimbalza, diventa `errore` e accanto compare la nota del perché.
6. Una **fermata** (limite, obiettivo raggiunto) ferma il flusso: il nastro smette di scorrere e compare il segnale di arresto.
7. La **telecamera** (zoom su un gruppo) si usa solo per portare l'occhio su un dettaglio e torna sempre al quadro intero.
8. Niente `Math.random`, niente `Date`: le animazioni sono Web Animations del kit; le pause sono animazioni vuote (annullabili, scalate dalla velocità). Lo stesso stato produce sempre la stessa sequenza.

## 7. Accessibilità

- `prefers-reduced-motion: reduce` è rispettato dal kit: le durate diventano 0, i viaggi saltano all'arrivo, i nastri non scorrono, la telecamera non zooma. L'esito e le note restano tutti.
- L'SVG ha `role="img"` e `aria-label` dallo scenario; gli esiti vanno anche in un'area `aria-live` (finestra ②).
- Comandi raggiungibili da tastiera; i blocchi cliccabili della scena hanno `tabindex="0"`, `role="button"` e rispondono a Invio/Spazio.
- Il colore non è mai l'unico segnale (§1.7).

## 8. Come si racconta un passo

Ogni passo della sequenza ha quattro tempi:
1. **stato iniziale** — la scena ferma, l'elemento coinvolto si accende (gli altri sbiadiscono);
2. **evento** — qualcosa parte (richiesta, token, clic dello studente);
3. **trasformazione** — l'oggetto viaggia o cambia, i contatori contano;
4. **esito** — una nota breve accanto all'elemento e la riga completa nella finestra ②.

Un «Prova tu» chiede un gesto che produce una trasformazione visibile nella scena (non solo un testo che cambia nel pannello), **non anticipa il risultato** (meglio una domanda: «dove si ferma la richiesta?») e cita le finestre per numero (1 Leggi, 2 Guarda, 3 Prova, 4 Risultati). Plurali corretti: con il numero 1 si usa la variante singolare (`<chiave>_1` nello scenario).

## 9. Checklist di revisione (controlli misurabili)

| # | Controllo | Come si misura |
|---|---|---|
| 1 | Testo in scena ≥ 14 unità di viewBox (≥ 13 px reali a 560 px) | prova Node della lezione su tutte le etichette e note; screenshot a 1280×800 |
| 2 | Nessun testo fuori dal viewBox né sovrapposto | prova Node (geometria) in IT e EN |
| 3 | Contrasto AA di ogni coppia testo/fondo usata | `tests_js/kit_animazioni.mjs` |
| 4 | Colori solo dalla palette, ognuno nel suo significato | lettura del codice: nessun `#rrggbb` nel modulo della lezione |
| 5 | Almeno un oggetto che viaggia o si trasforma per passo | screenshot di ogni passo prima/dopo il «Prova tu» |
| 6 | Il rifiuto/la fermata hanno nota e segnale visibili | screenshot dei casi di errore |
| 7 | Reduced-motion: stesso esito, nessuna animazione | DOM simulato con `matchMedia` vero (prova della lezione) |
| 8 | Scena intera visibile in 560–1000 px senza scorrere la pagina | screenshot a 1280×800 e 1600×900 |
| 9 | Nessuna tabella e nessun blocco di testo > 2 righe nella scena | screenshot |
| 11 | Prova su Chrome vero della disposizione | `tests_js/layout_chrome.mjs --solo <pillole>` verde |
| 10 | Determinismo: nessun `Math.random`/`Date`, nessun `import` nella lezione | `tests/test_lezioni*.py` |
