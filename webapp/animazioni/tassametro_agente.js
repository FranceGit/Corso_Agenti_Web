// Lezione interattiva "Dalle tracce ai numeri: grafici e regole" (PO8.2, approfondimento B di O8; componente
// tassametro_agente), con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Trenta
// minuti di richieste simulate: ogni minuto un pallino corre sulla fila delle richieste e cade nella sua colonna del
// grafico «chiamate a strumenti per richiesta», il contatore del costo all'ora conta, la luce dell'allarme passa da
// «spento» a «in attesa» ad «attivo» secondo la regola (soglia + per quanto tempo). Con il guasto acceso alcune
// richieste scendono sull'anello del giro a vuoto (la telecamera segue la prima, il contatore delle ripetizioni sale),
// la coda del grafico si allunga e il costo sale piu' in fretta. In basso tre contatori: minuto, allarmi inutili, costo
// in piu' prima dell'allarme. «Decidi tu»: un allarme e la sua spiegazione per comando (mai a tempo). La finestra 4
// mostra sempre la legenda. Testi, richieste, prezzi d'esempio, soglie e minuti dallo scenario.

const COMPONENTE = "tassametro_agente";
const VISTE = ["banco", "decidi"];
const REGOLE = ["giri", "costo"];
const COMANDI = ["avvia", "decidi", "backend", "difetto", "regola", "tetto", "per", "budget"];
const PX = { testo: 14, nome: 15, numero: 28 };

export const VIEWBOX = { w: 600, h: 430 };
export const GEO = {
  tass: { x: 8, y: 8, w: 284, h: 112 },
  allarme: { x: 300, y: 8, w: 292, h: 112, sirena: { cx: 330, cy: 46, r: 16 } },
  isto: { x: 8, y: 128, w: 584, h: 150, x0: 28, passo: 112, larghezza: 72, base: 252, alto: 84 },
  nastro: { y: 326, x0: 24, x1: 580, y_etichetta: 312 },
  anello: { cx: 300, cy: 372, rx: 44, ry: 20 },
  contatori: { y: 414, x: [16, 210, 420] },
  scala_tassametro: 4,
};

const STILE = `
.lz-${COMPONENTE} .ka-svg { flex: 0 0 auto; }
.lz-${COMPONENTE} .ta-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .ta-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .ta-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .ta-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .ta-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .ta-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .ta-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ta-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .ta-esercizio { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .ta-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .ta-casi { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .ta-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .ta-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ta-caso.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .ta-caso.sbagliato, .lz-${COMPONENTE} .ta-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .ta-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .ta-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .ta-voce { margin: 3px 0; }
.lz-${COMPONENTE} .ta-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ta-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] !== undefined ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
/** Numero con il separatore decimale della lingua (dallo scenario). */
export function decimale(sc, v, cifre = 2) { return v.toFixed(cifre).replace(".", sc.testi.decimale); }
/** Migliaia con il separatore della lingua (punto in italiano, virgola in inglese: il contrario del decimale). */
export function migliaia(sc, n) { const sep = sc.testi.decimale === "," ? "." : ","; return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep); }
export const euroOra = (sc, v, cifre = 2) => riempi(sc.testi.valuta_ora, { v: decimale(sc, v, cifre) });
/** Budget con le sole cifre che servono (0,5 · 2 · 10). */
export const euroOraBreve = (sc, v) => euroOra(sc, v, v % 1 ? 1 : 0);
export const euro = (sc, v) => riempi(sc.testi.valuta, { v: decimale(sc, v) });
const prezzo = (sc, s) => { const b = sc.backend.find((x) => x.id === s.backend); if (!b) throw new Error(`backend sconosciuto ${s.backend}`); return b.euro_per_mille_token; };

/** Trenta minuti di traffico: per ogni minuto le invocazioni (chiamate a strumenti), i token e il costo all'ora stimato. */
export function simula(sc, s) {
  const Z = sc.simulazione;
  const p = prezzo(sc, s);
  const minuti = [];
  for (let m = 1; m <= Z.minuti; m++) {
    const inv = Array.from({ length: Z.invocazioni_minuto }, () => Z.chiamate_strumenti_normali);
    if (m === Z.picco.minuto) inv[0] = Z.picco.chiamate_strumenti;
    const inGiro = s.difetto && m >= Z.difetto.da_minuto;
    if (inGiro) for (let k = 0; k < Z.difetto.invocazioni_in_giro; k++) inv[inv.length - 1 - k] = Z.difetto.chiamate_strumenti;
    const token = inv.reduce((t, c) => t + (c + 1) * Z.token_per_chiamata_modello, 0);
    minuti.push({ m, inv, maxT: Math.max(...inv), token, costoOra: (token * 60 / 1000) * p, inGiro });
  }
  const normale = (Z.invocazioni_minuto * (Z.chiamate_strumenti_normali + 1) * Z.token_per_chiamata_modello * 60 / 1000) * p;
  return { minuti, normale, prezzo: p };
}
/** Colonna dell'istogramma per un numero di chiamate a strumenti. */
export function colonna(sc, c) {
  const i = sc.colonne.findIndex((x) => x.fino_a === null || c <= x.fino_a);
  if (i < 0) throw new Error(`nessuna colonna per ${c}`);
  return i;
}
/** Conteggi dell'istogramma dopo i primi n minuti. */
export function conteggi(sc, sim, n = sim.minuti.length) {
  const out = sc.colonne.map(() => 0);
  for (const x of sim.minuti.slice(0, n)) for (const c of x.inv) out[colonna(sc, c)] += 1;
  return out;
}
/** La regola dello stato: giri (tetto, per) o costo (budget, per). */
export const regolaDi = (s) => (s.regola === "giri" ? { tipo: "giri", tetto: s.tetto, per: s.per } : { tipo: "costo", budget: s.budget, per: s.per });
/**
 * Valuta una regola sui minuti (come le regole di allarme con «for»): la condizione vera apre «in attesa», resta vera
 * per `per` minuti e diventa «attivo»; falsa = «spento». Falsi allarmi = episodi attivi senza giro a vuoto in corso.
 */
export function valuta(sc, sim, regola) {
  const cond = (x) => (regola.tipo === "giri" ? x.maxT > regola.tetto : x.costoOra > regola.budget);
  const stati = [];
  let dal = null;
  let attivoDal = null;
  let falsi = 0;
  let presa = null;
  for (const x of sim.minuti) {
    if (cond(x)) {
      if (dal === null) dal = x.m;
      if (x.m - dal >= regola.per) {
        if (attivoDal === null) { attivoDal = x.m; if (!x.inGiro) falsi += 1; }
        stati.push("attivo");
        if (x.inGiro && presa === null) presa = x.m;
      } else stati.push("attesa");
    } else { stati.push("spento"); dal = null; attivoDal = null; }
  }
  const da = sim.minuti.find((x) => x.inGiro);
  let bruciato = 0;
  if (da) for (const x of sim.minuti) if (x.inGiro && (presa === null || x.m < presa)) bruciato += (x.costoOra - sim.normale) / 60;
  return { stati, falsi, presa, inizio: da ? da.m : null, reazione: da && presa !== null ? presa - da.m : null, bruciato };
}
/** Esito della corsa dello stato s: tipo (quieto | preso | mancato), classe, testo, breve. */
export function esito(sc, s, regola = regolaDi(s)) {
  const T = sc.testi;
  const sim = simula(sc, s);
  const v = valuta(sc, sim, regola);
  const falsiFrase = v.falsi ? riempi(T.frase_falsi, { n: v.falsi }) : T.frase_falsi_0;
  const tipo = !s.difetto ? "quieto" : v.presa === null ? "mancato" : "preso";
  const val = { d: v.inizio, a: v.presa, r: v.reazione, v: euro(sc, v.bruciato), falsi_frase: falsiFrase, inv: sim.minuti.reduce((t, x) => t + x.inv.length, 0), c: euroOra(sc, sim.normale), k: sc.simulazione.chiamate_strumenti_normali };
  let testo = riempi(T[`esito_${tipo}`], val);
  if (sim.prezzo === 0) testo += ` ${riempi(T.frase_locale, { t: migliaia(sc, sim.minuti.at(-1).token) })}`;
  const tardi = tipo === "preso" && v.reazione > sc.reazione_massima_min;
  const classe = tipo === "mancato" ? "male" : v.falsi || tardi ? "avviso" : "ok";
  let breve = riempi(T[`breve_${tipo}`], val);
  if (v.falsi) breve += ` ${T.breve_falsi}`;
  return { tipo, classe, testo, breve, sim, valutazione: v };
}
/** Testo di una regola (per la spia e per le opzioni del gioco). */
export function testoRegola(sc, r) {
  return r.tipo === "giri" || r.tetto !== undefined ? riempi(sc.testi.regola_giri, { t: r.tetto, p: r.per }) : riempi(sc.testi.regola_costo, { b: euroOraBreve(sc, r.budget), p: r.per });
}
const regolaOpzione = (caso, o) => (caso.regola === "giri" ? { tipo: "giri", tetto: o.tetto, per: o.per } : { tipo: "costo", budget: o.budget, per: o.per });
/** Riscontro del gioco "Decidi tu". */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esitoV = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    const migliore = testoRegola(sc, regolaOpzione(c, c.opzioni.find((o) => o.id === c.migliore)));
    return { id: c.id, esito: esitoV, testo: riempi(T[`ver_${esitoV}`], { n: i + 1, migliore, spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali }) };
}
/** Regola giocata per un caso: quella scelta, o la migliore se non c'e' risposta. */
export function regolaCaso(sc, s, caso) {
  const id = s.scelte[caso.id] || caso.migliore;
  return regolaOpzione(caso, caso.opzioni.find((o) => o.id === id));
}
/**
 * Quadro della scena da fermo. Prima della corsa (pieno = false) ogni numero e' a zero e il minuto dice «in attesa»:
 * i valori nascono solo dalla corsa (tassametro, token, istogramma, spia, contatori). A corsa finita (pieno = true)
 * il quadro e' quello dell'ultimo minuto.
 */
export function quadro(sc, st, regola = regolaDi(st), pieno = false) {
  const T = sc.testi;
  const e = esito(sc, st, regola);
  const n = pieno ? e.sim.minuti.length : 0;
  const x = pieno ? e.sim.minuti.at(-1) : null;
  return {
    esito: e,
    minuti: n,
    costoOra: x ? x.costoOra : 0,
    token: x ? x.token : 0,
    allarme: pieno ? e.valutazione.stati.at(-1) : "spento",
    falsi: pieno ? e.valutazione.falsi : 0,
    bruciato: pieno ? e.valutazione.bruciato : 0,
    barre: conteggi(sc, e.sim, n),
    minuto: pieno ? riempi(T.minuto, { m: n, tot: sc.simulazione.minuti }) : riempi(T.minuto_attesa, { tot: sc.simulazione.minuti }),
  };
}
/** All'apertura del passo la corsa NON parte da sola: la fa partire chi studia con «Avvia» (o cambiando un comando). */
export const AVVIO_AL_PASSO = false;
export const opzioniCaso = (sc, caso) => caso.opzioni.map((o) => ({ id: o.id, testo: testoRegola(sc, regolaOpzione(caso, o)) }));

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
export const xColonna = (i) => G.isto.x0 + i * G.isto.passo;
/** Percorso di un puntino: lungo il nastro, eventualmente giu' sull'anello, poi su nella sua colonna. */
export function tappePuntino(sc, c) {
  const i = colonna(sc, c);
  const cx = xColonna(i) + G.isto.larghezza / 2;
  const a = { x: G.nastro.x0, y: G.nastro.y };
  const fine = { x: cx, y: G.isto.base - 4 };
  const giro = c >= sc.simulazione.difetto.chiamate_strumenti;
  if (!giro) return { prima: [{ linea: [a, { x: cx, y: G.nastro.y }] }, { linea: [{ x: cx, y: G.nastro.y }, fine] }], giro: false };
  const top = { x: G.anello.cx, y: G.anello.cy - G.anello.ry };
  return {
    prima: [{ linea: [a, { x: G.anello.cx, y: G.nastro.y }] }, { linea: [{ x: G.anello.cx, y: G.nastro.y }, top] }],
    anello: [{ ellisse: { c: { x: G.anello.cx, y: G.anello.cy }, rx: G.anello.rx, ry: G.anello.ry, da: -90, a: 270 } }],
    dopo: [{ linea: [top, { x: G.anello.cx, y: G.nastro.y }] }, { linea: [{ x: G.anello.cx, y: G.nastro.y }, { x: cx, y: G.nastro.y }] }, { linea: [{ x: cx, y: G.nastro.y }, fine] }],
    giro: true,
  };
}
export function limiti() {
  return {
    riga_tass: { max: G.tass.w - 24, px: PX.testo },
    regola: { max: G.allarme.x + G.allarme.w - 12 - (G.allarme.x + 12), px: PX.testo },
    stato: { max: G.allarme.w - 72, px: PX.nome },
    contatore: { max: [G.contatori.x[1] - G.contatori.x[0] - 10, G.contatori.x[2] - G.contatori.x[1] - 10, VIEWBOX.w - 8 - G.contatori.x[2]], px: PX.testo },
    colonna: { max: G.isto.larghezza + 30, px: PX.testo },
  };
}
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
/** Etichette fisse della scena (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc) {
  const E = sc.etichette;
  const out = [
    { id: "tass", x: G.tass.x + 12, y: G.tass.y + 22, anchor: "start", testo: E.tassametro, px: PX.testo, riquadro: box(G.tass) },
    { id: "allarme", x: G.allarme.sirena.cx + 26, y: G.allarme.y + 24, anchor: "start", testo: E.allarme, px: PX.testo, riquadro: box(G.allarme) },
    { id: "isto", x: G.isto.x + 12, y: G.isto.y + 20, anchor: "start", testo: E.istogramma, px: PX.testo, riquadro: box(G.isto) },
    { id: "nastro", x: G.nastro.x0 - 8, y: G.nastro.y_etichetta, anchor: "start", testo: E.nastro, px: PX.testo },
  ];
  sc.colonne.forEach((c, i) => out.push({ id: `col${i}`, x: xColonna(i) + G.isto.larghezza / 2, y: G.isto.base + 18, anchor: "middle", testo: c.nome, px: PX.testo, riquadro: box(G.isto) }));
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { vista: "banco", backend: sc.backend[0].id, difetto: false, regola: "giri", tetto: sc.tetti[0], per: sc.durate[1], budget: sc.budget[1], comandi: ["avvia"], scelte: {}, verificato: false };
  let diario = [];
  let ultimo = null;
  let mostrati = 0; // «Decidi tu»: casi gia' spiegati, uno per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const btnAvvia = h("button", { class: "btn btn-primario ta-avvia", onclick: () => avvia(true) }, E.avvia);
  const segmenti = {};
  const zona = {};
  const segmentato = (chiave, voci) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": E[chiave] }, ...voci.map((v) => h("button", { "data-v": String(v.valore), onclick: () => cambia({ [chiave]: v.valore }) }, v.testo)));
    segmenti[chiave] = { g, voci };
    zona[chiave] = h("div", {}, h("h4", {}, E[chiave]), g);
  };
  segmentato("backend", sc.backend.map((b) => ({ valore: b.id, testo: b.nome })));
  segmentato("regola", REGOLE.map((r) => ({ valore: r, testo: E[`regola_${r}`] })));
  segmentato("tetto", sc.tetti.map((t) => ({ valore: t, testo: String(t) })));
  segmentato("per", sc.durate.map((p) => ({ valore: p, testo: String(p) })));
  segmentato("budget", sc.budget.map((b) => ({ valore: b, testo: decimale(sc, b, b % 1 ? 1 : 0) })));
  const inDifetto = h("input", { type: "checkbox", "aria-label": E.difetto, onchange: (e) => cambia({ difetto: e.target.checked }) });
  zona.difetto = h("label", { class: "interruttore" }, h("span", {}, E.difetto), inDifetto);
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...opzioniCaso(sc, c).map((o) => h("option", { value: o.id }, o.testo)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "ta-scelta" }, h("span", {}, `${riempi(T.caso, { n: i + 1 })} · ${c.testo}`), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario ta-avvia", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(btnControlla);
  zona.decidi = zonaDecidi;
  comandi.append(h("h3", {}, E.titolo_comandi), btnAvvia, zona.backend, zona.difetto, zona.regola, zona.tetto, zona.per, zona.budget, zonaDecidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  (function costruisci() {
    const riq = (r, ruolo) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 14, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2 });
    V.tass = s_("g", {}, riq(G.tass, "azione"));
    V.tassNumero = tx({ x: G.tass.x + 12, y: G.tass.y + 58, "font-size": PX.numero, "font-weight": 800, fill: C("azione", "testo") }, " ");
    V.tassBinario = s_("rect", { x: G.tass.x + 12, y: G.tass.y + 70, width: G.tass.w - 24, height: 10, rx: 5, fill: C("neutro", "chiaro") });
    V.tassPieno = s_("rect", { x: G.tass.x + 12, y: G.tass.y + 70, width: G.tass.w - 24, height: 10, rx: 5, fill: C("azione") });
    V.tassPieno.style.setProperty("transform-box", "fill-box");
    V.tassPieno.style.setProperty("transform-origin", "0% 50%");
    V.tassBudget = s_("line", { x1: 0, x2: 0, y1: G.tass.y + 64, y2: G.tass.y + 86, stroke: C("errore", "testo"), "stroke-width": 3 });
    V.tassRiga = s_("g", {});
    V.tass.append(V.tassNumero, V.tassBinario, V.tassPieno, V.tassBudget, V.tassRiga);
    V.allarme = s_("g", {}, riq(G.allarme, "neutro"));
    V.allarmeBox = V.allarme.firstChild;
    V.sirena = s_("circle", { cx: G.allarme.sirena.cx, cy: G.allarme.sirena.cy, r: G.allarme.sirena.r, fill: C("neutro"), stroke: C("carta"), "stroke-width": 3 });
    V.statoT = tx({ x: G.allarme.sirena.cx + 26, y: G.allarme.y + 46, "font-size": PX.nome, "font-weight": 800, fill: C("neutro", "testo") }, " ");
    V.regolaT = tx({ class: "ka-mono", x: G.allarme.x + 12, y: G.allarme.y + 78, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, " ");
    V.cartellino = tx({ x: G.allarme.x + 12, y: G.allarme.y + 100, "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo"), opacity: 0 }, " ");
    V.allarme.append(V.sirena, V.statoT, V.regolaT, V.cartellino);
    V.isto = s_("g", {}, riq(G.isto, "dato"));
    V.isto.append(s_("line", { x1: G.isto.x + 12, x2: G.isto.x + G.isto.w - 12, y1: G.isto.base, y2: G.isto.base, stroke: C("linea"), "stroke-width": 2 }));
    V.barre = sc.colonne.map((c, i) => {
      const r = s_("rect", { x: xColonna(i), y: G.isto.base - G.isto.alto, width: G.isto.larghezza, height: G.isto.alto, rx: 6, fill: C(i >= sc.colonne.length - 2 ? "avviso" : "dato") });
      r.style.setProperty("transform-box", "fill-box");
      r.style.setProperty("transform-origin", "50% 100%");
      r.style.setProperty("transform", "scaleY(0)");
      const n = tx({ x: xColonna(i) + G.isto.larghezza / 2, y: G.isto.base - 6, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, "0");
      V.isto.append(r, n);
      return { r, n };
    });
    V.nastro = s_("path", { d: `M${G.nastro.x0},${G.nastro.y} L${G.nastro.x1},${G.nastro.y}`, fill: "none", stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" });
    V.anello = s_("ellipse", { cx: G.anello.cx, cy: G.anello.cy, rx: G.anello.rx, ry: G.anello.ry, fill: "none", stroke: C("linea"), "stroke-width": 4 });
    V.giri = tx({ x: G.anello.cx + G.anello.rx + 12, y: G.anello.cy + 6, "font-size": PX.nome, "font-weight": 800, fill: C("avviso", "testo") }, " ");
    V.contatori = G.contatori.x.map((x) => tx({ x, y: G.contatori.y, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " "));
    V.fisse = s_("g", {});
    for (const e of geometriaEtichette(sc)) V.fisse.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.id.startsWith("col") ? 600 : 700, fill: C("tenue") }, e.testo));
    V.puntino = s_("circle", { cx: 0, cy: 0, r: 7, fill: C("dato"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
    R.posiziona(V.puntino, { x: G.nastro.x0, y: G.nastro.y });
    cam.append(V.tass, V.allarme, V.isto, V.nastro, V.anello, V.giri, ...V.contatori, V.fisse, V.puntino);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  let regolaCorrente = regolaDi(s);
  const statoAllarme = (st) => ({ spento: ["neutro", E.stato_spento], attesa: ["avviso", E.stato_attesa], attivo: ["errore", E.stato_attivo] }[st]);
  function scriviTass(x, sim) {
    const val = x ? x.costoOra : 0;
    V.tassNumero.textContent = euroOra(sc, val);
    V.tassPieno.style.setProperty("transform", `scaleX(${Math.min(1, val / G.scala_tassametro)})`);
    V.tassPieno.style.setProperty("fill", regolaCorrente.tipo === "costo" && val > regolaCorrente.budget ? C("errore") : C("azione"));
    const conBudget = regolaCorrente.tipo === "costo";
    V.tassBudget.setAttribute("opacity", conBudget ? "1" : "0");
    const xb = G.tass.x + 12 + Math.min(1, (conBudget ? regolaCorrente.budget : 0) / G.scala_tassametro) * (G.tass.w - 24);
    V.tassBudget.setAttribute("x1", String(xb)); V.tassBudget.setAttribute("x2", String(xb));
    const sinistra = conBudget ? riempi(T.budget_riga, { b: euroOraBreve(sc, regolaCorrente.budget) }) : "";
    const destraT = riempi(T.token_minuto, { n: migliaia(sc, x ? x.token : 0) });
    V.tassRiga.replaceChildren(
      tx({ x: G.tass.x + 12, y: G.tass.y + 102, "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo") }, sinistra || " "),
      tx({ x: G.tass.x + G.tass.w - 12, y: G.tass.y + 102, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, destraT));
    return sim;
  }
  function scriviAllarme(st) {
    const [ruolo, testo] = statoAllarme(st);
    V.sirena.style.setProperty("fill", C(ruolo));
    V.statoT.textContent = testo;
    V.statoT.setAttribute("fill", C(ruolo, "testo"));
    V.allarmeBox.style.setProperty("stroke", C(ruolo));
    V.regolaT.textContent = testoRegola(sc, regolaCorrente);
    V.cartellino.textContent = riempi(T.cartellino, { d: sc.destinatario, p: sc.primo_passo });
    V.cartellino.style.setProperty("opacity", st === "attivo" ? "1" : "0");
  }
  function scriviContatori(m, falsi, bruciato, testoMinuto = riempi(T.minuto, { m, tot: sc.simulazione.minuti })) {
    V.contatori[0].textContent = testoMinuto;
    V.contatori[1].textContent = plurale(T, "falsi", falsi);
    V.contatori[1].setAttribute("fill", falsi ? C("avviso", "testo") : C("tenue"));
    V.contatori[2].textContent = riempi(T.bruciato, { v: euro(sc, bruciato) });
    V.contatori[2].setAttribute("fill", bruciato > 0 ? C("errore", "testo") : C("tenue"));
  }
  function scriviBarre(sim, n, scala) {
    const cnt = conteggi(sc, sim, n);
    V.barre.forEach((b, i) => {
      b.r.style.setProperty("transform", `scaleY(${scala ? cnt[i] / scala : 0})`);
      b.n.textContent = String(cnt[i]);
      b.n.setAttribute("y", String(G.isto.base - 6 - (scala ? (cnt[i] / scala) * G.isto.alto : 0)));
    });
  }
  const scalaDi = (sim) => Math.max(1, ...conteggi(sc, sim));
  function aggiornaComandi() {
    const vis = new Set(s.vista === "decidi" ? ["decidi"] : s.comandi);
    btnAvvia.classList.toggle("nascosto", !vis.has("avvia"));
    for (const k of ["backend", "difetto", "regola", "tetto", "per", "budget", "decidi"]) zona[k].classList.toggle("nascosto", !vis.has(k));
    // il tetto vale solo per la regola sui giri, il budget solo per quella sul costo: l'altro resta spento
    if (vis.has("tetto")) zona.tetto.classList.toggle("nascosto", s.regola !== "giri");
    if (vis.has("budget")) zona.budget.classList.toggle("nascosto", s.regola !== "costo");
    for (const [k, seg] of Object.entries(segmenti)) seg.g.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(seg.voci[i].valore === s[k])));
    inDifetto.checked = s.difetto;
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "ta-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "ta-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, s.vista === "decidi" ? E.titolo_decidi : E.titolo_destra)];
    if (s.vista === "decidi") {
      const v = s.verificato ? verifica(sc, s) : null;
      const finito = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${finito ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, finito ? v.sintesi : v ? riempi(T.rivelate, { n: mostrati, totale: v.totali }) : E.consegna_decidi)));
      if (v) figli.push(h("div", { class: "ta-casi" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `ta-caso ${r.esito}` }, r.testo))));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E.descrizione_scena)));
      figli.push(h("h4", {}, E.diario), h("div", { class: "ta-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.breve)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(h("p", { class: "ta-nota" }, E.illustrativi), schedaLegenda(), h("div", { class: "ta-regola" }, E.regola_finale), h("div", { class: "ta-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function disegnaFermo(st, regola, pieno) {
    regolaCorrente = regola;
    const q = quadro(sc, st, regola, pieno);
    const e = q.esito;
    scriviTass(pieno ? { costoOra: q.costoOra, token: q.token } : null);
    scriviAllarme(q.allarme);
    scriviBarre(e.sim, q.minuti, scalaDi(e.sim));
    scriviContatori(q.minuti, q.falsi, q.bruciato, q.minuto);
    V.giri.textContent = pieno && st.difetto ? riempi(T.giri, { n: sc.simulazione.difetto.chiamate_strumenti }) : " ";
    V.anello.style.setProperty("stroke", pieno && st.difetto ? C("avviso") : C("linea"));
    V.puntino.setAttribute("opacity", "0");
    aggiornaComandi();
    disegnaDestra();
    return e;
  }

  // ------------------------------------------------ la corsa: trenta minuti, un puntino per minuto
  async function corsa(st, regola, veloce) {
    const e = disegnaFermo(st, regola, false);
    const sim = e.sim, v = e.valutazione;
    const scala = scalaDi(sim);
    let primoGiro = true;
    let falsi = 0, bruciato = 0, statoPrima = "spento";
    const passo = veloce ? D.breve * 0.6 : D.media * 0.7;
    R.nastro(V.nastro, { tratteggio: [10, 8] });
    for (let k = 0; k < sim.minuti.length; k++) {
      const x = sim.minuti[k];
      const c = x.maxT;
      const tappe = tappePuntino(sc, c);
      V.puntino.style.setProperty("fill", tappe.giro ? C("avviso") : c > sc.simulazione.chiamate_strumenti_normali ? C("azione") : C("dato"));
      V.puntino.setAttribute("opacity", "1");
      const tr = kit.tracciato(tappe.prima);
      R.posiziona(V.puntino, tr.inizio);
      if (!(await R.viaggia(V.puntino, tr, { durata: passo }))) return false;
      if (tappe.giro) {
        const an = kit.tracciato(tappe.anello);
        V.anello.style.setProperty("stroke", C("avviso"));
        const giri = sc.simulazione.difetto.chiamate_strumenti;
        if (primoGiro && !veloce) {
          // la telecamera segue il primo puntino che gira a vuoto e il contatore dei giri sale
          if (!(await R.camera(cam, { x: G.anello.cx - 130, y: G.anello.cy - 76, w: 260, h: 140 }, VIEWBOX, { durata: D.lunga }))) return false;
          for (let g = 1; g <= giri; g++) { V.giri.textContent = riempi(T.giri, { n: g }); if (!(await R.viaggia(V.puntino, an, { durata: D.breve * 0.6, curva: kit.CURVE.lineare }))) return false; }
          await R.camera(cam, null, VIEWBOX, { durata: D.lunga });
        } else {
          V.giri.textContent = riempi(T.giri, { n: giri });
          if (!(await R.viaggia(V.puntino, an, { durata: passo }))) return false;
        }
        primoGiro = false;
        if (!(await R.viaggia(V.puntino, kit.tracciato(tappe.dopo), { durata: passo * 1.4 }))) return false;
      } else if (!(await R.viaggia(V.puntino, kit.tracciato([tappe.prima[1]]), { durata: passo * 0.4 }))) return false;
      // il minuto si chiude: istogramma, tassametro, regola dell'allarme, contatori
      scriviBarre(sim, k + 1, scala);
      const daCent = Math.round((k ? sim.minuti[k - 1].costoOra : 0) * 100);
      scriviTass(x);
      R.contatore(V.tassNumero, daCent, Math.round(x.costoOra * 100), { durata: passo, formatta: (cent) => euroOra(sc, cent / 100) });
      const stato = v.stati[k];
      if (stato === "attivo" && statoPrima !== "attivo" && !x.inGiro) falsi += 1;
      if (x.inGiro && (v.presa === null || x.m < v.presa)) bruciato += (x.costoOra - sim.normale) / 60;
      scriviAllarme(stato);
      if (stato !== statoPrima) { R.pulsa(V.sirena, { scala: 1.3 }); if (stato === "attivo") R.scuoti(V.allarme); }
      statoPrima = stato;
      scriviContatori(x.m, falsi, bruciato);
    }
    V.puntino.setAttribute("opacity", "0");
    return true;
  }
  async function avvia(annota) {
    R.annulla();
    const st = { ...s };
    const e = esito(sc, st);
    ultimo = null;
    if (!(await corsa(st, regolaDi(st), false))) return false;
    disegnaFermo(st, regolaDi(st), true);
    ultimo = e;
    if (annota) diario = [{ breve: e.breve, classe: e.classe }, ...diario].slice(0, 5);
    disegnaDestra();
    return true;
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» mostra il primo caso e la sua spiegazione, ogni pressione dopo
   * («Mostra la prossima») il successivo; dopo l'ultimo compare il conto delle giuste. Nessuna attesa a tempo fra un caso
   * e l'altro. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si ripete alla pressione
   * dopo (il numero del comando, giroDecidi, dice se questo e' ancora l'ultimo).
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && mostrati >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; mostrati = 0; }
    const i = mostrati;
    const mio = ++giroDecidi;
    const v = verifica(sc, s);
    const caso = sc.casi[i];
    const st = { ...s, difetto: true, regola: caso.regola };
    if (!(await corsa(st, regolaCaso(sc, s, caso), true))) return false;
    if (mio !== giroDecidi) return false;
    mostrati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    s.verificato = false;
    aggiornaComandi();
    return avvia(true);
  }
  function scegli(id, valore) {
    mostrati = 0;
    giroDecidi += 1;
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.scelte = { ...(nuovo.scelte || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!REGOLE.includes(nuovo.regola)) throw new Error(`stato_animazione: regola sconosciuta «${nuovo.regola}»`);
    if (!sc.backend.some((b) => b.id === nuovo.backend)) throw new Error(`stato_animazione: backend sconosciuto «${nuovo.backend}»`);
    if (!sc.tetti.includes(nuovo.tetto) || !sc.durate.includes(nuovo.per) || !sc.budget.includes(nuovo.budget)) throw new Error("stato_animazione: tetto, per o budget fuori dalle scelte dello scenario");
    for (const k of ["difetto", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const [id, r] of Object.entries(nuovo.scelte)) {
      const caso = sc.casi.find((c) => c.id === id);
      if (!caso) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!caso.opzioni.some((o) => o.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo);
    diario = [];
    ultimo = null;
    mostrati = s.verificato ? sc.casi.length : 0;
    giroDecidi += 1;
    if (s.vista === "decidi") { disegnaFermo({ ...s, difetto: true }, regolaCaso(sc, s, sc.casi[0]), false); return; }
    disegnaFermo(s, regolaDi(s), false);
    if (AVVIO_AL_PASSO) avvia(false);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, stato: s, esito: () => esito(sc, s), verifica: () => verifica(sc, s), regia: R, avvia, controlla },
  };
}
