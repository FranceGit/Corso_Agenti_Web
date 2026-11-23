// Lezione interattiva P6.3 "Come comunicano gli agenti: stato condiviso, eventi, A2A", con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Quattro viste dello stesso tema:
//  - «piani»: un edificio a due piani. Sotto gli strumenti, collegati agli agenti da cavi MCP; sopra gli agenti, con
//    l'arco A2A che scavalca il muro fra la tua azienda e quella del fornitore. «Avvia»: la richiesta del cliente
//    scende e risale sui cavi MCP e attraversa l'arco A2A; la frase del piano attraversato si accende. Clic su un
//    agente: la sua scheda (agent card) in primo piano;
//  - «modi»: cliente, agente A e agente B; i messaggi viaggiano con la loro etichetta (lavagna comune, agente come
//    strumento, passaggio di consegne, A2A); la corona «al comando» e il fumetto «parla con il cliente» si spostano;
//    con il fornitore spento la busta A2A rimbalza e diventa «errore di rete»;
//  - «bilancia»: i tre fattori sono pesi che cadono sul piatto A2A o su quello del sotto-agente locale; la trave pende;
//  - «decidi»: sei gettoni da mandare sotto il collegamento giusto. Testi dallo scenario.

const COMPONENTE = "due_piani_agenti";
const VISTE = ["piani", "modi", "bilancia", "decidi"];
const MODI = ["lavagna", "strumento", "handoff", "a2a"];
const COMANDI = ["avvia", "modi", "fornitore", "fattori", "decidi"];
const PX = { testo: 14, nome: 15, piccolo: 14 };
const SEGNO = { ok: "M-5,0 L-1.5,3.5 L5,-3.5", no: "M-4,-4 L4,4 M4,-4 L-4,4" };
const ICONA_PERSONA = '<circle cx="0" cy="-4" r="3.6" fill="currentColor"/><path d="M-6.5,7 a6.5,6 0 0,1 13,0 z" fill="currentColor"/>';

export const VIEWBOX = { w: 600, h: 420 };
export const GEO = {
  titolo_y: 22,
  muro_x: 400,
  piano_alto: { y: 30, h: 130, didascalia_y: 152 },
  piano_basso: { y: 196, h: 122, didascalia_y: 310 },
  agenti: { vendite: { cx: 110 }, assistenza: { cx: 290 }, catalogo: { cx: 500 }, cy: 108, w: 172, h: 44 },
  strumenti: { email: { cx: 66, w: 100 }, crm: { cx: 190, w: 100 }, archivio: { cx: 318, w: 148 }, magazzino: { cx: 500, w: 172 }, cy: 252, h: 34 },
  cavi: { vendite: { email: -30, crm: 30 }, assistenza: { crm: -40, archivio: 30 }, catalogo: { magazzino: 0 } },
  arrivi: { email: 0, crm: { vendite: -10, assistenza: 10 }, archivio: 0, magazzino: 0 },
  cliente: { x: 220, y: 54, r: 12 },
  arco_a2a: { da_dx: 40, a_dx: -40, picco: 44 },
  pillola: { w: 46, h: 22 },
  stato_y: 340,
  frasi_y: [368, 396],
  modi: { cliente: { x: 60, y: 140, r: 22 }, a: { cx: 230 }, b: { cx: 470 }, cy: 140, w: 160, h: 48, muro_x: 362, lavagna: { cx: 350, cy: 262, w: 190, h: 64 }, sopra_y: 74, etichetta_y: 86, righe_y: [336, 364, 392] },
  bilancia: { perno: { x: 300, y: 170 }, braccio: 200, filo: 90, piatto_w: 150, peso: { w: 112, h: 26 }, gradi_per_fattore: 4, base_y: 330, etichette_y: 352, verdetto_y: 384, punti_y: 408 },
  colonne: { x0: 8, passo: 148, w: 140, y: 34, h: 266, intestazione_y: 60, slot_y: 124, slot_dx: 40, slot_dy: 44 },
  vassoio: { titolo_y: 322, y: 366, x0: 110, passo: 76 },
  gettone_r: 16,
};
const G = GEO;

const STILE = `
.lz-${COMPONENTE} .dp-gruppo { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .dp-gruppo .btn { justify-content: center; }
.lz-${COMPONENTE} .dp-gruppo .btn[aria-pressed="true"] { background: var(--ka-agente-testo); color: var(--ka-carta); border-color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .dp-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .dp-caso { display: grid; gap: 4px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .dp-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .dp-righe { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .dp-riga { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .dp-riga.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .dp-riga.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .dp-riga.sbagliato, .lz-${COMPONENTE} .dp-riga.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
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
export const AVVIO_AL_PASSO = false;
const trova = (elenco, id, cosa) => { const x = elenco.find((y) => y.id === id); if (!x) throw new Error(`${cosa} sconosciuto «${id}»`); return x; };

/** Corsa di un modo: i passi da far viaggiare, dove si ferma (fornitore spento), chi comanda e chi parla col cliente. */
export function corsaModo(sc, s) {
  const m = trova(sc.modi, s.modo, "modo");
  const spento = m.esterno && !s.fornitore_acceso;
  const passi = [];
  let interrotto = false;
  for (const p of m.passi) {
    if (spento && p.da === "a" && p.verso === "b") { passi.push({ ...p, rimbalzo: true }); interrotto = true; break; }
    passi.push(p);
  }
  const nome = (k) => (k === "a" ? m.a : k === "b" ? m.b : null);
  return { modo: m, passi, interrotto, comanda: m.comanda ? nome(m.comanda) : null, parla: interrotto ? null : nome(m.parla), passaggio: s.modo === "handoff" };
}
/** Bilancia: quanti fattori spingono verso A2A, angolo della trave (gradi), verdetto. */
export function bilancia(sc, s) {
  const n = sc.fattori.filter((f) => trova(f.valori, s.fattori[f.id], "valore").verso_a2a).length;
  const tot = sc.fattori.length;
  return { n, tot, a2a: n >= sc.soglia_a2a, gradi: (n - (tot - n)) * G.bilancia.gradi_per_fattore };
}
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => trova(sc.collegamenti, id, "collegamento").nome;
  const righe = sc.casi.map((c, i) => {
    const x = s.scelte[c.id];
    const esito = !x ? "vuoto" : x === c.migliore ? "giusto" : c.quasi.includes(x) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length }) };
}
export function quadroIniziale() { return { mcp: 0, a2a: 0, inViaggio: 0 }; }

// ------------------------------------------------------------------ geometria (pura)

export function riquadroAgente(id) { const A = G.agenti; return { x: A[id].cx - A.w / 2, y: A.cy - A.h / 2, w: A.w, h: A.h }; }
export function riquadroStrumento(id) { const S = G.strumenti; return { x: S[id].cx - S[id].w / 2, y: S.cy - S.h / 2, w: S[id].w, h: S.h }; }
/** Cavo MCP dall'agente allo strumento (dal bordo basso al bordo alto). */
export function cavoMcp(agente, strumento) {
  const a = riquadroAgente(agente), t = riquadroStrumento(strumento);
  const arr = G.arrivi[strumento];
  const dx = typeof arr === "object" ? arr[agente] : arr;
  const p0 = { x: a.x + a.w / 2 + G.cavi[agente][strumento], y: a.y + a.h }, p3 = { x: t.x + t.w / 2 + dx, y: t.y };
  return [{ cubica: [p0, { x: p0.x, y: p0.y + 40 }, { x: p3.x, y: p3.y - 40 }, p3] }];
}
export function arcoA2a() {
  const a = riquadroAgente("assistenza"), b = riquadroAgente("catalogo");
  const p0 = { x: a.x + a.w / 2 + G.arco_a2a.da_dx, y: a.y }, p3 = { x: b.x + b.w / 2 + G.arco_a2a.a_dx, y: b.y };
  return [{ cubica: [p0, { x: p0.x, y: G.arco_a2a.picco }, { x: p3.x, y: G.arco_a2a.picco }, p3] }];
}
export function percorsoCliente() {
  const c = G.cliente, a = riquadroAgente("assistenza");
  return [{ cubica: [{ x: c.x + c.r, y: c.y }, { x: c.x + 30, y: c.y }, { x: a.x + 30, y: a.y - 20 }, { x: a.x + 30, y: a.y }] }];
}
const M = G.modi;
export function riquadroModo(k) { return { x: M[k].cx - M.w / 2, y: M.cy - M.h / 2, w: M.w, h: M.h }; }
/** Percorso di un messaggio fra cliente, a, b e lavagna nella vista «modi». */
export function percorsoModo(da, verso) {
  const box = (k) => (k === "cliente" ? { x: M.cliente.x - M.cliente.r, y: M.cliente.y - M.cliente.r, w: 2 * M.cliente.r, h: 2 * M.cliente.r } : k === "lavagna" ? { x: M.lavagna.cx - M.lavagna.w / 2, y: M.lavagna.cy - M.lavagna.h / 2, w: M.lavagna.w, h: M.lavagna.h } : riquadroModo(k));
  const p = box(da), q = box(verso);
  const cx = (b) => b.x + b.w / 2;
  if (verso === "lavagna" || da === "lavagna") {
    const p0 = da === "lavagna" ? { x: p.x + p.w - 20, y: p.y } : { x: cx(p), y: p.y + p.h };
    const p3 = verso === "lavagna" ? { x: q.x + 20, y: q.y } : { x: cx(q), y: q.y + q.h };
    return [{ cubica: [p0, { x: p0.x, y: p0.y + (da === "lavagna" ? -30 : 30) }, { x: p3.x, y: p3.y + (verso === "lavagna" ? -30 : 30) }, p3] }];
  }
  const ordine = ["cliente", "a", "b"];
  const avanti = ordine.indexOf(verso) > ordine.indexOf(da);
  if (verso === "cliente" && da === "b") {
    const p0 = { x: cx(p), y: p.y }, p3 = { x: cx(q), y: q.y };
    return [{ cubica: [p0, { x: p0.x, y: M.sopra_y }, { x: p3.x, y: M.sopra_y }, p3] }];
  }
  const y = M.cy + (avanti ? -7 : 7);
  const p0 = { x: avanti ? p.x + p.w : p.x, y }, p3 = { x: avanti ? q.x : q.x + q.w, y };
  return [{ linea: [p0, p3] }];
}
/** Posizione dell'etichetta di un messaggio: sopra il tratto (riga delle etichette) o vicino alla lavagna. */
export function posEtichetta(da, verso, kit) {
  const tr = kit.tracciato(percorsoModo(da, verso));
  const m = tr.punto(0.5);
  if (verso === "lavagna" || da === "lavagna") return { x: m.x, y: m.y + 4 };
  if (verso === "cliente" && da === "b") return { x: m.x, y: M.sopra_y - 12 };
  return { x: m.x, y: M.etichetta_y };
}
export function estremiTrave(gradi) {
  const B = G.bilancia, a = (gradi * Math.PI) / 180;
  const dx = B.braccio * Math.cos(a), dy = B.braccio * Math.sin(a);
  return { sx: { x: B.perno.x - dx, y: B.perno.y - dy }, dx: { x: B.perno.x + dx, y: B.perno.y + dy } };
}
export function slotColonna(k, m) { const Q = G.colonne; return { x: Q.x0 + k * Q.passo + 30 + (m % 3) * Q.slot_dx, y: Q.slot_y + Math.floor(m / 3) * Q.slot_dy }; }
export function slotVassoio(i) { return { x: G.vassoio.x0 + i * G.vassoio.passo, y: G.vassoio.y }; }
export function posizioniGettoni(sc, s, dopo) {
  const conta = {};
  return sc.casi.map((c, i) => {
    const r = dopo ? c.migliore : s.scelte[c.id];
    if (!r) return slotVassoio(i);
    const k = sc.collegamenti.findIndex((x) => x.id === r);
    conta[k] = (conta[k] || 0) + 1;
    return slotColonna(k, conta[k] - 1);
  });
}
export function righeColonna(kit, testo) { return kit.aCapoPx(testo, PX.nome, G.colonne.w - 14, { grassetto: true }); }
/** Etichette fisse di ogni vista (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc, vista, kit) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const add = (id, x, y, testo, o = {}) => out.push({ id, x, y, testo, anchor: o.anchor || "start", px: o.px || PX.testo, grassetto: o.grassetto !== false, mono: !!o.mono });
  if (vista === "piani") {
    add("tua", 16, G.titolo_y, E.tua_azienda);
    add("altra", VIEWBOX.w - 16, G.titolo_y, E.altra_azienda, { anchor: "end" });
    add("piano_agenti", 16, G.piano_alto.didascalia_y, E.piano_agenti);
    add("piano_strumenti", 16, G.piano_basso.didascalia_y, E.piano_strumenti);
    add("cliente", G.cliente.x - G.cliente.r - 6, G.cliente.y + 5, E.cliente, { anchor: "end" });
    for (const a of sc.agenti) add(`ag_${a.id}`, G.agenti[a.id].cx, G.agenti.cy + 5, a.breve, { anchor: "middle", px: PX.nome });
    for (const t of sc.strumenti) add(`st_${t.id}`, G.strumenti[t.id].cx, G.strumenti.cy + 5, t.nome, { anchor: "middle", grassetto: false });
    add("frase_mcp", 16, G.frasi_y[0], T.mcp_frase);
    add("frase_a2a", 16, G.frasi_y[1], T.a2a_frase);
  } else if (vista === "modi") {
    add("titolo", VIEWBOX.w / 2, G.titolo_y, E.titolo_modi, { anchor: "middle" });
    add("cliente", M.cliente.x, M.cliente.y + M.cliente.r + 18, E.cliente, { anchor: "middle" });
  } else if (vista === "bilancia") {
    add("titolo", VIEWBOX.w / 2, G.titolo_y, E.titolo_bilancia, { anchor: "middle" });
    add("locale", G.bilancia.perno.x - G.bilancia.braccio, G.bilancia.etichette_y, E.locale, { anchor: "middle" });
    add("a2a", G.bilancia.perno.x + G.bilancia.braccio, G.bilancia.etichette_y, E.a2a, { anchor: "middle" });
  } else {
    add("titolo", VIEWBOX.w / 2, G.titolo_y, E.titolo_decidi, { anchor: "middle" });
    sc.collegamenti.forEach((c, k) => righeColonna(kit, c.nome).forEach((r, j) => add(`col_${k}_${j}`, G.colonne.x0 + k * G.colonne.passo + G.colonne.w / 2, G.colonne.intestazione_y + j * 19, r, { anchor: "middle", px: PX.nome })));
    add("vassoio", 12, G.vassoio.titolo_y, E.situazioni_da_decidere);
  }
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
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  const TM = sc.tempi;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { vista: "piani", modo: "lavagna", scelta_modi: ["lavagna"], fornitore_acceso: true, fattori: Object.fromEntries(sc.fattori.map((f) => [f.id, f.valori[0].id])), scelte: {}, verificato: false, comandi: ["avvia"] };
  let pieno = false, inCorsa = false, mostrati = Infinity, primo = null;
  let gradiAttuali = 0;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario dp-avvia", onclick: () => avvia() }, E.avvia);
  const bModo = {};
  zona.modi = h("div", { class: "dp-gruppo" }, ...sc.modi.map((m) => (bModo[m.id] = h("button", { class: "btn", type: "button", onclick: () => cambia({ modo: m.id }) }, m.nome))));
  const iForn = h("input", { type: "checkbox", "aria-label": E.fornitore, onchange: (e) => cambia({ fornitore_acceso: e.target.checked }) });
  zona.fornitore = h("label", { class: "interruttore" }, h("span", {}, E.fornitore), iForn);
  const selFatt = {};
  zona.fattori = h("div", {}, ...sc.fattori.map((f) => {
    const sel = h("select", { "aria-label": f.nome, onchange: (e) => cambiaFattore(f.id, e.target.value) }, ...f.valori.map((v) => h("option", { value: v.id }, v.nome)));
    selFatt[f.id] = sel;
    return h("label", { class: "dp-caso" }, h("span", {}, f.nome), sel);
  }));
  const menu = {};
  zona.decidi = h("div", {}, ...sc.casi.map((c, i) => {
    const sel = h("select", { "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.collegamenti.map((x) => h("option", { value: x.id }, x.nome)));
    menu[c.id] = sel;
    return h("label", { class: "dp-caso" }, h("span", {}, riempi(T.scegli_caso, { n: i + 1, testo: c.testo })), sel);
  }), h("button", { class: "btn btn-primario dp-avvia", onclick: () => controlla() }, E.controlla));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, zona.modi, zona.fornitore, zona.fattori, zona.decidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { agenti: {}, strumenti: {}, cavi: {} };
  const pillola = (x, y, testo, ruolo) => {
    const g = s_("g", {});
    g.append(s_("rect", { x: x - G.pillola.w / 2, y: y - G.pillola.h / 2, width: G.pillola.w, height: G.pillola.h, rx: 11, fill: C(ruolo, "testo") }), tx({ x, y: y + 5, "text-anchor": "middle", "font-size": PX.piccolo, "font-weight": 800, fill: C("carta") }, testo));
    return g;
  };
  // vista «piani»
  V.piani = s_("g", {});
  (function costruisciPiani() {
    const g = V.piani;
    g.append(s_("rect", { x: 8, y: G.piano_alto.y, width: VIEWBOX.w - 16, height: G.piano_alto.h, rx: 14, fill: C("agente", "chiaro") }));
    g.append(s_("rect", { x: 8, y: G.piano_basso.y, width: VIEWBOX.w - 16, height: G.piano_basso.h, rx: 14, fill: C("dato", "chiaro") }));
    g.append(s_("line", { x1: G.muro_x, x2: G.muro_x, y1: G.piano_alto.y - 4, y2: G.piano_basso.y + G.piano_basso.h + 4, stroke: C("tenue"), "stroke-width": 2, "stroke-dasharray": "6 5" }));
    for (const e of geometriaEtichette(sc, "piani", kit)) if (["tua", "altra", "piano_agenti", "piano_strumenti", "cliente"].includes(e.id)) g.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": 800, fill: C("tenue"), "letter-spacing": e.id === "cliente" ? "0" : "0.5" }, e.testo));
    // cavi MCP e arco A2A
    for (const a of sc.agenti) for (const sid of a.strumenti) {
      const tr = kit.tracciato(cavoMcp(a.id, sid));
      const p = s_("path", { d: tr.d, fill: "none", stroke: C("dato"), "stroke-width": 2.5 });
      const m = tr.punto(0.5);
      const pil = pillola(m.x, m.y, E.mcp, "dato");
      g.append(p);
      V.cavi[`${a.id}>${sid}`] = { tr, p, pil };
    }
    V.trA2a = kit.tracciato(arcoA2a());
    V.pathA2a = s_("path", { d: V.trA2a.d, fill: "none", stroke: C("agente"), "stroke-width": 3 });
    g.append(V.pathA2a);
    V.trCliente = kit.tracciato(percorsoCliente());
    V.pathCliente = s_("path", { d: V.trCliente.d, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "4 4" });
    g.append(V.pathCliente);
    const cl = s_("g", {});
    cl.append(s_("circle", { cx: G.cliente.x, cy: G.cliente.y, r: G.cliente.r, fill: C("inchiostro") }));
    const ic = s_("g", { transform: `translate(${G.cliente.x},${G.cliente.y})`, color: C("carta") });
    ic.innerHTML = ICONA_PERSONA;
    cl.append(ic);
    g.append(cl);
    for (const t of sc.strumenti) {
      const r = riquadroStrumento(t.id);
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 });
      const gg = s_("g", {}, box, tx({ x: r.x + r.w / 2, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, fill: C("dato", "testo") }, t.nome));
      g.append(gg);
      V.strumenti[t.id] = { g: gg, box };
    }
    for (const a of sc.agenti) {
      const r = riquadroAgente(a.id);
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, class: "ka-bordo-fuoco", fill: C("carta"), stroke: C(a.esterno ? "identita_3" : "agente"), "stroke-width": 2.5 });
      const nome = tx({ x: r.x + r.w / 2, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C(a.esterno ? "identita_3" : "agente", "testo") }, a.breve);
      const gg = s_("g", {}, box, nome);
      R.cliccabile(gg, riempi(T.apri_agente, { nome: a.nome }), () => apriScheda(a.id));
      g.append(gg);
      V.agenti[a.id] = { g: gg, box };
    }
    for (const v of Object.values(V.cavi)) g.append(v.pil);
    const mA = V.trA2a.punto(0.5);
    V.pilA2a = pillola(mA.x, mA.y + 2, E.a2a, "agente");
    g.append(V.pilA2a);
    V.frasi = [T.mcp_frase, T.a2a_frase].map((f, k) => { const t = tx({ x: 16, y: G.frasi_y[k], "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, f); g.append(t); return t; });
  })();
  cam.append(V.piani);
  // vista «modi»
  V.modi = s_("g", {});
  cam.append(V.modi);
  // vista «bilancia»
  V.bil = s_("g", {});
  (function costruisciBilancia() {
    const B = G.bilancia;
    const g = V.bil;
    g.append(tx({ x: VIEWBOX.w / 2, y: G.titolo_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue"), "letter-spacing": "0.5" }, E.titolo_bilancia));
    g.append(s_("path", { d: `M${B.perno.x},${B.perno.y} L${B.perno.x - 34},${B.base_y} L${B.perno.x + 34},${B.base_y} Z`, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 }));
    g.append(s_("rect", { x: B.perno.x - 120, y: B.base_y, width: 240, height: 6, rx: 3, fill: C("neutro") }));
    V.fili = [s_("line", { stroke: C("neutro"), "stroke-width": 2 }), s_("line", { stroke: C("neutro"), "stroke-width": 2 })];
    V.trave = s_("line", { stroke: C("inchiostro"), "stroke-width": 6, "stroke-linecap": "round" });
    g.append(...V.fili, V.trave, s_("circle", { cx: B.perno.x, cy: B.perno.y, r: 7, fill: C("inchiostro") }));
    V.piatti = ["locale", "a2a"].map((lato) => {
      const pg = s_("g", {});
      pg.append(s_("path", { d: `M${-B.piatto_w / 2},0 Q0,16 ${B.piatto_w / 2},0 Z`, fill: C(lato === "a2a" ? "agente" : "identita_3", "chiaro"), stroke: C(lato === "a2a" ? "agente" : "identita_3"), "stroke-width": 2 }));
      const pesi = s_("g", {});
      pg.append(pesi);
      g.append(pg);
      return { g: pg, pesi };
    });
    for (const e of geometriaEtichette(sc, "bilancia", kit)) if (e.id !== "titolo") g.append(tx({ x: e.x, y: e.y, "text-anchor": "middle", "font-size": e.px, "font-weight": 800, fill: C(e.id === "a2a" ? "agente" : "identita_3", "testo") }, e.testo));
    V.verdetto = tx({ x: VIEWBOX.w / 2, y: B.verdetto_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, " ");
    V.punti = tx({ x: VIEWBOX.w / 2, y: B.punti_y, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, " ");
    g.append(V.verdetto, V.punti);
  })();
  cam.append(V.bil);
  // vista «decidi»
  V.dec = s_("g", {});
  (function costruisciDecidi() {
    const g = V.dec, Q = G.colonne;
    g.append(tx({ x: VIEWBOX.w / 2, y: G.titolo_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue"), "letter-spacing": "0.5" }, E.titolo_decidi));
    sc.collegamenti.forEach((c, k) => {
      const x = Q.x0 + k * Q.passo;
      const ruolo = c.id === "mcp" ? "dato" : c.id === "a2a" ? "agente" : c.id === "handoff" ? "ragiona" : "azione";
      g.append(s_("rect", { x, y: Q.y, width: Q.w, height: Q.h, rx: 12, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2 }));
      righeColonna(kit, c.nome).forEach((r, j) => g.append(tx({ x: x + Q.w / 2, y: Q.intestazione_y + j * 19, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C(ruolo, "testo") }, r)));
    });
    g.append(tx({ x: 12, y: G.vassoio.titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.situazioni_da_decidere));
    V.gettoni = sc.casi.map((c, i) => {
      const gg = s_("g", {});
      const disco = s_("circle", { r: G.gettone_r, fill: C("inchiostro"), stroke: C("carta"), "stroke-width": 2 });
      const segno = s_("g", { opacity: 0, transform: `translate(${G.gettone_r - 2},${-G.gettone_r + 2})` });
      const sd = s_("circle", { r: 8, fill: C("ok", "testo") });
      const sp = s_("path", { d: SEGNO.ok, stroke: C("carta"), "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" });
      segno.append(sd, sp);
      gg.append(disco, tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("carta") }, String(i + 1)), segno);
      R.posiziona(gg, slotVassoio(i));
      g.append(gg);
      return { g: gg, disco, segno, sd, sp, pos: slotVassoio(i) };
    });
  })();
  cam.append(V.dec);
  V.stato = tx({ x: 12, y: G.stato_y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
  cam.append(V.stato);
  V.viaggi = s_("g", {});
  cam.append(V.viaggi);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ vista «modi»: disegno del modo scelto
  function costruisciModi() {
    const g = V.modi;
    g.replaceChildren();
    V.m = {};
    const m = trova(sc.modi, s.modo, "modo");
    g.append(tx({ x: VIEWBOX.w / 2, y: G.titolo_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue"), "letter-spacing": "0.5" }, E.titolo_modi));
    if (m.esterno) {
      g.append(s_("line", { x1: M.muro_x, x2: M.muro_x, y1: 40, y2: 300, stroke: C("tenue"), "stroke-width": 2, "stroke-dasharray": "6 5" }));
      g.append(tx({ x: VIEWBOX.w - 16, y: 46, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.altra_azienda));
    }
    const tracce = s_("g", {});
    g.append(tracce);
    for (const p of m.passi) { const tr = kit.tracciato(percorsoModo(p.da, p.verso)); tracce.append(s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 2.5 })); }
    if (s.modo === "lavagna") {
      const L = M.lavagna;
      g.append(s_("rect", { x: L.cx - L.w / 2, y: L.cy - L.h / 2, width: L.w, height: L.h, rx: 10, fill: C("inchiostro"), stroke: C("tenue"), "stroke-width": 2 }));
      g.append(tx({ x: L.cx, y: L.cy - 8, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.lavagna));
      V.m.scritta = tx({ x: L.cx, y: L.cy + 18, "text-anchor": "middle", "font-size": PX.testo, class: "ka-mono", fill: C("carta") }, " ");
      g.append(V.m.scritta);
    }
    const cl = s_("g", {});
    cl.append(s_("circle", { cx: M.cliente.x, cy: M.cliente.y, r: M.cliente.r, fill: C("inchiostro") }));
    const ic = s_("g", { transform: `translate(${M.cliente.x},${M.cliente.y}) scale(1.6)`, color: C("carta") });
    ic.innerHTML = ICONA_PERSONA;
    cl.append(ic, tx({ x: M.cliente.x, y: M.cliente.y + M.cliente.r + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, E.cliente));
    g.append(cl);
    V.m.cliente = cl;
    for (const k of ["a", "b"]) {
      const r = riquadroModo(k);
      const esterno = k === "b" && m.esterno;
      const spento = esterno && !s.fornitore_acceso;
      const ruolo = spento ? "neutro" : esterno ? "identita_3" : "agente";
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: spento ? C("neutro", "chiaro") : C("carta"), stroke: C(ruolo), "stroke-width": 2.5, "stroke-dasharray": spento ? "6 4" : null });
      const nome = tx({ x: r.x + r.w / 2, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C(ruolo, "testo") }, m[k]);
      const gg = s_("g", {}, box, nome);
      if (spento) gg.append(tx({ x: r.x + r.w / 2, y: r.y + r.h + 20, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("neutro", "testo") }, T.fornitore_spento));
      g.append(gg);
      V.m[k] = { g: gg, box, r };
    }
    // corona «al comando» e fumetto «parla con il cliente»
    V.m.corona = s_("g", { opacity: 0 });
    V.m.corona.append(s_("circle", { r: 11, fill: C("azione", "testo") }), s_("path", { d: "M-6,3 L-6,-4 L-3,-1 L0,-5 L3,-1 L6,-4 L6,3 Z", fill: C("carta") }));
    V.m.fumetto = s_("g", { opacity: 0 });
    V.m.fumetto.append(s_("circle", { r: 11, fill: C("ok", "testo") }), s_("path", { d: "M-5,-3 h10 v6 h-6 l-3,3 v-3 h-1 z", fill: C("carta") }));
    R.posiziona(V.m.corona, posCorona("a"));
    R.posiziona(V.m.fumetto, posFumetto("a"));
    g.append(V.m.corona, V.m.fumetto);
    V.m.righe = M.righe_y.slice(1).map((y) => { const t = tx({ x: 12, y, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " "); g.append(t); return t; });
  }
  const posCorona = (k) => { const r = riquadroModo(k); return { x: r.x + r.w - 4, y: r.y - 2 }; };
  const posFumetto = (k) => { const r = riquadroModo(k); return { x: r.x + 4, y: r.y - 2 }; };

  // ------------------------------------------------ disegno dello stato
  function aggiornaComandi() {
    const vis = new Set(s.vista === "decidi" ? ["decidi"] : s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    for (const [id, b] of Object.entries(bModo)) { b.classList.toggle("nascosto", !s.scelta_modi.includes(id)); b.setAttribute("aria-pressed", String(s.modo === id)); }
    iForn.checked = s.fornitore_acceso;
    for (const [id, sel] of Object.entries(selFatt)) sel.value = s.fattori[id];
    for (const [id, sel] of Object.entries(menu)) sel.value = s.scelte[id] || "";
  }
  function righeModi(c) {
    const testo = (k) => (k ? k : T.nessuno);
    V.m.righe[0].textContent = riempi(T.comando_breve, { chi: testo(c.comanda) });
    V.m.righe[1].textContent = riempi(T.parla_breve, { chi: c.interrotto ? "—" : testo(c.parla) });
  }
  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      const v = s.verificato ? verifica(sc, s) : null;
      const tutto = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${tutto ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, tutto ? v.sintesi : E.nota_decidi)));
      if (v) figli.push(h("div", { class: "dp-righe" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `dp-riga ${r.esito}` }, r.testo))));
    } else if (s.vista === "bilancia") {
      const b = bilancia(sc, s);
      figli.push(h("h3", {}, E.titolo_bilancia));
      figli.push(h("div", { class: `esito-scheda ${b.a2a ? "ok" : "neutro"}`, "aria-live": "polite" }, h("div", {}, b.a2a ? T.verdetto_a2a : T.verdetto_locale)));
      figli.push(h("p", {}, plurale(T, "punti", b.n, { tot: b.tot })));
      figli.push(h("p", { class: "dp-nota" }, E.nota_bilancia));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      let testo = inCorsa ? E.in_corso : E.in_attesa, classe = "neutro";
      const extra = [];
      if (pieno && s.vista === "piani") { testo = T.esito_piani; classe = "ok"; extra.push(h("p", {}, T.mcp_frase), h("p", {}, T.a2a_frase), h("p", { class: "dp-nota" }, E.complementari)); }
      if (pieno && s.vista === "modi") {
        const c = corsaModo(sc, s);
        testo = c.interrotto ? T.errore_rete : c.modo.esito; classe = c.interrotto ? "avviso" : "ok";
        extra.push(h("p", {}, riempi(T.comando, { chi: c.comanda || T.nessuno })));
        if (!c.interrotto) extra.push(h("p", {}, riempi(T.parla, { chi: c.parla })));
      }
      figli.push(h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, testo)), ...extra);
    }
    destra.replaceChildren(...figli);
  }
  function disegnaBilancia(gradi) {
    gradiAttuali = gradi;
    const B = G.bilancia, e = estremiTrave(gradi);
    V.trave.setAttribute("x1", e.sx.x); V.trave.setAttribute("y1", e.sx.y); V.trave.setAttribute("x2", e.dx.x); V.trave.setAttribute("y2", e.dx.y);
    [e.sx, e.dx].forEach((p, k) => {
      V.fili[k].setAttribute("x1", p.x); V.fili[k].setAttribute("y1", p.y); V.fili[k].setAttribute("x2", p.x); V.fili[k].setAttribute("y2", p.y + B.filo);
      V.piatti[k].g.setAttribute("transform", `translate(${p.x},${p.y + B.filo})`);
    });
  }
  function disegnaPesi() {
    const B = G.bilancia;
    const lati = [[], []];
    for (const f of sc.fattori) { const v = trova(f.valori, s.fattori[f.id], "valore"); lati[v.verso_a2a ? 1 : 0].push(f); }
    V.pesoNodi = {};
    lati.forEach((elenco, k) => {
      V.piatti[k].pesi.replaceChildren();
      elenco.forEach((f, j) => {
        const gg = s_("g", {});
        gg.append(s_("rect", { x: -B.peso.w / 2, y: -(j + 1) * (B.peso.h + 2), width: B.peso.w, height: B.peso.h, rx: 6, fill: C(k ? "agente" : "identita_3", "testo") }),
          tx({ x: 0, y: -(j + 1) * (B.peso.h + 2) + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, f.breve));
        V.piatti[k].pesi.append(gg);
        V.pesoNodi[f.id] = gg;
      });
    });
    const b = bilancia(sc, s);
    V.verdetto.textContent = b.a2a ? T.verdetto_a2a : T.verdetto_locale;
    V.verdetto.setAttribute("fill", C(b.a2a ? "agente" : "identita_3", "testo"));
    V.punti.textContent = plurale(T, "punti", b.n, { tot: b.tot });
  }
  function disegnaFermo() {
    inCorsa = false;
    if (primo) { primo.g.remove(); primo = null; }
    cam.style.removeProperty("opacity");
    V.viaggi.replaceChildren();
    for (const [k, el] of [["piani", V.piani], ["modi", V.modi], ["bilancia", V.bil], ["decidi", V.dec]]) el.style.setProperty("display", s.vista === k ? "inline" : "none");
    V.stato.style.setProperty("display", s.vista === "piani" || s.vista === "modi" ? "inline" : "none");
    V.stato.setAttribute("y", String(s.vista === "modi" ? M.righe_y[0] : G.stato_y));
    V.stato.textContent = " ";
    if (s.vista === "piani") {
      for (const v of Object.values(V.cavi)) v.p.style.setProperty("stroke", C("dato"));
      V.pathA2a.style.setProperty("stroke", C("agente"));
      V.frasi.forEach((f) => f.setAttribute("fill", C("tenue")));
      for (const v of Object.values(V.strumenti)) v.box.setAttribute("fill", C("carta"));
    }
    if (s.vista === "modi") {
      costruisciModi();
      const c = corsaModo(sc, s);
      if (pieno) righeModi(c); else V.m.righe.forEach((r) => { r.textContent = " "; });
    }
    if (s.vista === "bilancia") { disegnaPesi(); disegnaBilancia(bilancia(sc, s).gradi); }
    if (s.vista === "decidi") disegnaGettoni(s.verificato && mostrati >= sc.casi.length);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  function busta(p, ruolo = "azione") {
    const g = s_("g", {});
    g.append(s_("rect", { x: -9, y: -7, width: 18, height: 14, rx: 2, fill: C(ruolo), stroke: C("carta"), "stroke-width": 1.5 }), s_("path", { d: "M-9,-7 L0,1 L9,-7", fill: "none", stroke: C("carta"), "stroke-width": 1.5 }));
    R.posiziona(g, p);
    V.viaggi.append(g);
    return g;
  }
  const nomeAgente = (id) => trova(sc.agenti, id, "agente").breve;
  const nomeStrumento = (id) => trova(sc.strumenti, id, "strumento").nome;
  async function corsaPiani() {
    for (const p of sc.corsa_piani) {
      let ok = true;
      if (p.tipo === "cliente") {
        V.stato.textContent = riempi(T.riga_cliente, { domanda: T.domanda_piani });
        const b = busta(V.trCliente.inizio, "inchiostro");
        ok = await R.viaggia(b, V.trCliente, { durata: TM.ms_viaggio });
        b.remove();
      } else if (p.tipo === "mcp") {
        const v = V.cavi[`${p.agente}>${p.strumento}`];
        V.stato.textContent = riempi(T.riga_mcp, { agente: nomeAgente(p.agente), strumento: nomeStrumento(p.strumento) });
        V.frasi[0].setAttribute("fill", C("dato", "testo"));
        v.p.style.setProperty("stroke", C("azione"));
        const b = busta(v.tr.inizio, "dato");
        ok = await R.viaggia(b, v.tr, { durata: TM.ms_viaggio });
        if (ok) { V.strumenti[p.strumento].box.setAttribute("fill", C("dato", "chiaro")); ok = await R.pulsa(V.strumenti[p.strumento].g, { scala: 1.06 }); }
        if (ok) ok = await R.viaggia(b, v.tr, { da: 1, a: 0, durata: TM.ms_viaggio });
        b.remove();
        v.p.style.setProperty("stroke", C("dato"));
        if (ok) ok = await R.pulsa(v.pil, { scala: 1.2 });
      } else if (p.tipo === "a2a" || p.tipo === "a2a_ritorno") {
        const andata = p.tipo === "a2a";
        V.stato.textContent = riempi(T[andata ? "riga_a2a" : "riga_a2a_ritorno"], { da: nomeAgente(p.da), a: nomeAgente(p.a) });
        V.frasi[1].setAttribute("fill", C("agente", "testo"));
        V.pathA2a.style.setProperty("stroke", C("azione"));
        const b = busta(andata ? V.trA2a.inizio : V.trA2a.fine, "agente");
        ok = await R.viaggia(b, V.trA2a, { da: andata ? 0 : 1, a: andata ? 1 : 0, durata: TM.ms_viaggio * 1.4 });
        b.remove();
        V.pathA2a.style.setProperty("stroke", C("agente"));
        if (ok) ok = await R.pulsa(V.pilA2a, { scala: 1.2 });
        if (ok) ok = await R.pulsa(V.agenti[p.a].g, { scala: 1.05 });
      } else if (p.tipo === "fine") {
        V.stato.textContent = T.riga_fine_piani;
        const b = busta(V.trCliente.fine, "ok");
        ok = await R.viaggia(b, V.trCliente, { da: 1, a: 0, durata: TM.ms_viaggio });
        b.remove();
      }
      if (!ok) return false;
      if (!(await R.attendi(TM.ms_pausa))) return false;
    }
    return true;
  }
  async function corsaModi() {
    const c = corsaModo(sc, s);
    const m = c.modo;
    // all'avvio: il fumetto dal primo che parla (a se il cliente scrive ad a, altrimenti nessuno), la corona su chi comanda
    if (m.comanda) { R.posiziona(V.m.corona, posCorona(m.comanda)); V.m.corona.style.setProperty("opacity", "1"); }
    const primoParla = m.passi[0].da === "cliente" ? m.passi[0].verso : null;
    if (primoParla === "a" || primoParla === "b") { R.posiziona(V.m.fumetto, posFumetto(primoParla)); V.m.fumetto.style.setProperty("opacity", "1"); }
    V.m.righe[0].textContent = riempi(T.comando_breve, { chi: c.comanda || T.nessuno });
    for (const p of c.passi) {
      const tr = kit.tracciato(percorsoModo(p.da, p.verso));
      const pos = posEtichetta(p.da, p.verso, kit);
      V.stato.textContent = p.etichetta;
      const nota = R.nota(V.viaggi, { x: pos.x, y: pos.y, ancora: "middle", testo: p.etichetta, ruolo: p.rimbalzo ? "errore" : "azione", max: 200, maxRighe: 2 });
      const b = busta(tr.inizio, p.verso === "lavagna" || p.da === "lavagna" ? "inchiostro" : "azione");
      let ok;
      if (p.rimbalzo) {
        ok = await R.rimbalza(b, tr, { fino: 0.85, suUrto: () => { b.firstChild.setAttribute("fill", C("errore")); } });
        if (ok) {
          nota.togli();
          const r = riquadroModo("b");
          R.nota(V.viaggi, { x: r.x + r.w / 2, y: r.y - 16, ancora: "middle", testo: T.errore_breve, ruolo: "errore", grassetto: true, max: 160 });
          V.stato.textContent = T.errore_breve;
          ok = await R.scuoti(V.m.b.g);
        }
        b.remove();
        if (!ok) return false;
        break;
      }
      ok = await R.viaggia(b, tr, { durata: TM.ms_viaggio });
      b.remove();
      if (!ok) return false;
      if (p.verso === "lavagna" && V.m.scritta) { V.m.scritta.textContent = T.contenuto_lavagna; ok = await R.pulsa(V.m.scritta, { scala: 1.15 }); }
      if (c.passaggio && p.da === "a" && p.verso === "b") {
        // passaggio di consegne: il fumetto passa da a a b, a si spegne
        ok = await R.viaggia(V.m.fumetto, kit.tracciato([{ cubica: [posFumetto("a"), { x: posFumetto("a").x, y: posFumetto("a").y - 30 }, { x: posFumetto("b").x, y: posFumetto("b").y - 30 }, posFumetto("b")] }]));
        if (ok) { R.posiziona(V.m.corona, posCorona("b")); V.m.corona.style.setProperty("opacity", "1"); ok = await R.anima(V.m.a.g, [{ opacity: 1 }, { opacity: 0.35 }], { durata: D.media }); }
      }
      if (p.verso === "cliente" && !c.passaggio) { const k = m.parla; R.posiziona(V.m.fumetto, posFumetto(k)); V.m.fumetto.style.setProperty("opacity", "1"); ok = ok && (await R.pulsa(V.m.fumetto, { scala: 1.3 })); }
      if (ok && p.verso !== "lavagna") ok = await R.pulsa(p.verso === "cliente" ? V.m.cliente : V.m[p.verso].g, { scala: 1.05 });
      await nota.togli();
      if (!ok) return false;
    }
    righeModi(c);
    return true;
  }
  async function avvia() {
    if (s.vista !== "piani" && s.vista !== "modi") return false;
    R.annulla();
    pieno = false;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    const ok = s.vista === "piani" ? await corsaPiani() : await corsaModi();
    if (!ok) return false;
    if (s.vista === "piani") V.stato.textContent = T.riga_fine_piani;
    inCorsa = false;
    pieno = true;
    disegnaDestra();
    return true;
  }
  async function cambiaFattore(id, valore) {
    R.annulla();
    const prima = bilancia(sc, s);
    const vecchiaFattori = { ...s.fattori };
    s.fattori = { ...s.fattori, [id]: valore };
    const dopo = bilancia(sc, s);
    // il peso sale dal piatto di prima e ricade sull'altro, poi la trave si inclina contando i decimi di grado
    const nodo = V.pesoNodi && V.pesoNodi[id];
    if (nodo && trova(sc.fattori.find((f) => f.id === id).valori, vecchiaFattori[id], "valore").verso_a2a !== trova(sc.fattori.find((f) => f.id === id).valori, valore, "valore").verso_a2a) {
      if (!(await R.anima(nodo, [{ opacity: 1, transform: "translate(0px, 0px)" }, { opacity: 0, transform: "translate(0px, -30px)" }], { durata: D.media }))) return false;
    }
    disegnaPesi();
    disegnaBilancia(prima.gradi);
    disegnaDestra();
    const nuovo = V.pesoNodi[id];
    const ok = await Promise.all([
      R.anima(nuovo, [{ opacity: 0, transform: "translate(0px, -40px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }),
      R.contatore({ set textContent(v) { disegnaBilancia(Number(v) / 10); } }, Math.round(prima.gradi * 10), Math.round(dopo.gradi * 10), { durata: TM.ms_bilancia, formatta: (v) => String(v) }),
    ]);
    disegnaBilancia(dopo.gradi);
    if (prima.a2a !== dopo.a2a) await R.pulsa(V.verdetto, { scala: 1.08 });
    return ok.every(Boolean);
  }
  function apriScheda(id) {
    if (s.vista !== "piani") return;
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const a = trova(sc.agenti, id, "agente");
    const titolo = a.esterno ? E.titolo_scheda_agente : a.nome;
    const righe = a.scheda.map((x) => kit.aCapoPx(x, PX.testo, 524));
    const altezza = 64 + righe.reduce((t, r) => t + r.length * 18 + 6, 0) + 30;
    const box = { x: 20, y: 34, w: 560, h: Math.min(290, altezza) };
    const r = riquadroAgente(id);
    primo = R.primoPiano(S.sopra, {
      da: r, a: box, ruolo: a.esterno ? "identita_3" : "agente", sfondo: [cam],
      costruisci: (g, b) => {
        let y = b.y + 32;
        g.append(tx({ x: b.x + 18, y, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(a.esterno ? "identita_3" : "agente", "testo") }, titolo));
        y += 28;
        for (const rr of righe) { g.append(tx({ x: b.x + 18, y, "font-size": PX.testo, fill: C("inchiostro") }, rr)); y += rr.length * 18 + 6; }
        g.append(tx({ x: b.x + b.w - 18, y: b.y + b.h - 12, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriScheda(id));
  }

  // ------------------------------------------------ «Decidi tu»
  function disegnaGettoni(dopo) {
    const pos = posizioniGettoni(sc, s, dopo);
    const v = dopo ? verifica(sc, s) : null;
    V.gettoni.forEach((t, i) => {
      t.pos = pos[i];
      R.posiziona(t.g, pos[i]);
      const esito = v ? v.righe[i].esito : null;
      t.disco.setAttribute("fill", esito ? C(esito === "giusto" ? "ok" : "errore", "testo") : s.scelte[sc.casi[i].id] ? C("agente", "testo") : C("inchiostro"));
      t.segno.style.setProperty("opacity", esito ? "1" : "0");
      t.sd.setAttribute("fill", C(esito === "giusto" ? "ok" : "errore", "testo"));
      t.sp.setAttribute("d", esito === "giusto" ? SEGNO.ok : SEGNO.no);
    });
  }
  async function muoviGettoni(dopo) {
    const pos = posizioniGettoni(sc, s, dopo);
    const lavori = V.gettoni.map((t, i) => {
      const da = t.pos, a = pos[i];
      t.pos = a;
      if (da.x === a.x && da.y === a.y) return Promise.resolve(true);
      return R.viaggia(t.g, kit.tracciato([{ cubica: [da, { x: da.x, y: da.y - 40 }, { x: a.x, y: a.y - 40 }, a] }]));
    });
    return (await Promise.all(lavori)).every(Boolean);
  }
  function scegli(id, valore) {
    R.annulla();
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    if (s.verificato) { s.verificato = false; mostrati = Infinity; disegnaGettoni(false); }
    disegnaDestra();
    const i = sc.casi.findIndex((c) => c.id === id);
    V.gettoni[i].disco.setAttribute("fill", valore ? C("agente", "testo") : C("inchiostro"));
    return muoviGettoni(false);
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    mostrati = 0;
    disegnaGettoni(false);
    disegnaDestra();
    const v = verifica(sc, s);
    for (let i = 0; i < v.righe.length; i++) {
      const t = V.gettoni[i];
      const giusto = v.righe[i].esito === "giusto";
      t.disco.setAttribute("fill", C(giusto ? "ok" : "errore", "testo"));
      t.sd.setAttribute("fill", C(giusto ? "ok" : "errore", "testo"));
      t.sp.setAttribute("d", giusto ? SEGNO.ok : SEGNO.no);
      if (!(await R.anima(t.segno, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
      if (!giusto && !(await R.scuoti(t.g))) return false;
      mostrati = i + 1;
      disegnaDestra();
    }
    if (!(await muoviGettoni(true))) return false;
    mostrati = Infinity;
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    if (diff.modo && !s.scelta_modi.includes(diff.modo)) delete diff.modo;
    Object.assign(s, diff);
    if (pieno || inCorsa) return avvia();
    disegnaFermo();
    return Promise.resolve(true);
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!MODI.includes(nuovo.modo) || !nuovo.scelta_modi.every((m) => MODI.includes(m)) || !nuovo.scelta_modi.includes(nuovo.modo)) throw new Error("stato_animazione: modi non validi");
    for (const f of sc.fattori) trova(f.valori, nuovo.fattori[f.id], "valore");
    if (typeof nuovo.fornitore_acceso !== "boolean" || typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: fornitore_acceso e verificato devono essere booleani");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const id of Object.keys(nuovo.scelte || {})) if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: situazione sconosciuta «${id}»`);
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) }, comandi: [...nuovo.comandi], scelta_modi: [...nuovo.scelta_modi], fattori: { ...nuovo.fattori } });
    pieno = false;
    mostrati = Infinity;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, corsa: () => corsaModo(sc, s), bilancia: () => bilancia(sc, s), verifica: () => verifica(sc, s), regia: R, avvia, controlla, gradi: () => gradiAttuali },
  };
}
