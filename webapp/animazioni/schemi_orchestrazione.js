// Lezione interattiva P6.2 "Schemi di orchestrazione", con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). In alto le quattro mini-mappe (sequenziale, parallelo, ciclo, coordinatore): quella
// scelta si apre in grande sotto. «Avvia»: il gettone parte e percorre i cavi; ogni agente che lavora si accende e il
// tempo totale e le chiamate al modello contano. Parallelo: il gettone si sdoppia in tre e si ricompone
// nell'aggregatore; con «Punteggio ed email in parallelo» l'email parte senza il punteggio (croce rossa). Ciclo: il
// gettone gira fra critico e rifinitore, il contatore dei giri sale; «APPROVATO» esce solo con il segnale di uscita,
// altrimenti il limite di giri lo manda a una persona. Coordinatore: manager (il Triage resta a parlare con il cliente)
// o passaggio di consegne (il fumetto «parla con il cliente» passa a Ordini). Pausa umana: un cancello sull'ultima
// mossa ferma il gettone finché la persona approva. «Decidi tu»: sei gettoni da mandare sotto lo schema giusto.

const COMPONENTE = "schemi_orchestrazione";
const SCHEMI = ["sequenziale", "parallelo", "ciclo", "coordinatore"];
const VISTE = ["esplora", "assegna"];
const MODI = ["manager", "handoff"];
const COMANDI = ["avvia", "schemi", "dipendenza", "uscita", "giri", "modo", "pausa", "assegna"];
const PX = { testo: 14, nome: 15, numero: 26 };
const SEGNO = { ok: "M-5,0 L-1.5,3.5 L5,-3.5", no: "M-4,-4 L4,4 M4,-4 L-4,4" };
const ICONA_PERSONA = '<circle cx="0" cy="-4" r="3.6" fill="currentColor"/><path d="M-6.5,7 a6.5,6 0 0,1 13,0 z" fill="currentColor"/>';
const RUOLO_ESITO = { esito_seq: "ok", esito_par: "ok", esito_par_dipendenza: "errore", esito_ciclo_ok: "ok", esito_ciclo_limite: "avviso", esito_ciclo_senza_uscita: "avviso", esito_manager: "ok", esito_handoff: "ok" };

export const VIEWBOX = { w: 600, h: 420 };
export const GEO = {
  striscia: { x0: 8, passo: 148, w: 140, y: 8, h: 52 },
  nodo: { w: 150, h: 40 },
  colonne: [90, 300, 510],
  righe: [112, 192, 272],
  sopra_y: 64,
  nota_approvato_y: 80,
  stato_y: 318,
  contatori: { y: 330, h: 82, x: [8, 136], w: [120, 172] },
  contesto: { x: 316, y: 330, w: 276, h: 82 },
  posizioni: {
    sequenziale: { brief: [0, 1], bozza: [1, 1], revisione: [2, 1] },
    parallelo: { lead: [0, 1], sito: [1, 0], notizie: [1, 1], storico: [1, 2], punteggio: [1, 1], email: [1, 2], aggregatore: [2, 1] },
    ciclo: { scrittore: [0, 1], critico: [1, 0], rifinitore: [1, 2], uscita: [2, 0], persona: [2, 2] },
    coordinatore: { cliente: [0, 1], triage: [1, 1], ordini: [2, 0], vendite: [2, 1], supporto: [2, 2] },
  },
  colonne_assegna: { y: 68, h: 232, slot_y: 112, slot_dx: 40, slot_dy: 44 },
  vassoio: { titolo_y: 322, y: 366, x0: 110, passo: 76 },
  gettone_r: 16,
};
const G = GEO;

const STILE = `
.lz-${COMPONENTE} .so-gruppo { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .so-gruppo .btn { justify-content: center; }
.lz-${COMPONENTE} .so-gruppo .btn[aria-pressed="true"] { background: var(--ka-agente-testo); color: var(--ka-carta); border-color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .so-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .so-caso { display: grid; gap: 4px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .so-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .so-righe { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .so-riga { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .so-riga.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .so-riga.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .so-riga.sbagliato, .lz-${COMPONENTE} .so-riga.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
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

/** Nodi in scena dello schema (nel parallelo con dipendenza notizie e storico diventano punteggio ed email). */
export function nodiDi(sc, s, schemaId = s.schema_attivo) {
  const sch = sc.schemi.find((x) => x.id === schemaId);
  if (!sch) throw new Error(`schema sconosciuto «${schemaId}»`);
  if (schemaId === "parallelo" && s.dipendenza) return sch.nodi.map((n) => sch.nodi_dipendenza[n.id] || n);
  return sch.nodi;
}
/** Archi dello schema con gli id dei nodi in scena. */
export function archiDi(sc, s, schemaId = s.schema_attivo) {
  const sch = sc.schemi.find((x) => x.id === schemaId);
  const mappa = schemaId === "parallelo" && s.dipendenza ? Object.fromEntries(Object.entries(sch.nodi_dipendenza).map(([k, v]) => [k, v.id])) : {};
  return sch.archi.map(([a, b]) => [mappa[a] || a, mappa[b] || b]);
}

/**
 * Piano della corsa: eventi in ordine (parte, viaggio, lavora, giro, approvato, conflitto, attesa, passa, parla, fine),
 * tempo totale, chiamate al modello, chiave dell'esito e chi parla con il cliente.
 */
export function piano(sc, s) {
  const nodi = Object.fromEntries(nodiDi(sc, s).map((n) => [n.id, n]));
  const ev = [];
  let tempo = 0, chiamate = 0;
  const lavora = (ids) => {
    const sec = Math.max(...ids.map((id) => nodi[id].secondi));
    tempo += sec;
    chiamate += ids.filter((id) => nodi[id].secondi > 0).length;
    ev.push({ tipo: "lavora", nodi: ids, secondi: sec });
  };
  const viaggio = (archi, ultimo = false) => {
    if (ultimo && s.pausa_umana) ev.push({ tipo: "attesa", archi });
    ev.push({ tipo: "viaggio", archi });
  };
  let esito, parla = null, giri = 0;
  const sid = s.schema_attivo;
  if (sid === "sequenziale") {
    ev.push({ tipo: "parte", nodo: "brief" });
    lavora(["brief"]); viaggio([["brief", "bozza"]]); lavora(["bozza"]); viaggio([["bozza", "revisione"]], true); lavora(["revisione"]);
    ev.push({ tipo: "fine", nodo: "revisione" });
    esito = "esito_seq";
  } else if (sid === "parallelo") {
    const [a, b] = s.dipendenza ? ["punteggio", "email"] : ["notizie", "storico"];
    ev.push({ tipo: "parte", nodo: "lead" });
    viaggio([["lead", "sito"], ["lead", a], ["lead", b]]);
    lavora(["sito", a, b]);
    if (s.dipendenza) ev.push({ tipo: "conflitto", da: a, a: b });
    viaggio([["sito", "aggregatore"], [a, "aggregatore"], [b, "aggregatore"]], true);
    lavora(["aggregatore"]);
    ev.push({ tipo: "fine", nodo: "aggregatore", errore: s.dipendenza });
    esito = s.dipendenza ? "esito_par_dipendenza" : "esito_par";
  } else if (sid === "ciclo") {
    const approvato = sc.parametri.giro_approvato;
    ev.push({ tipo: "parte", nodo: "scrittore" });
    lavora(["scrittore"]); viaggio([["scrittore", "critico"]]);
    let gia = false;
    for (let i = 1; ; i++) {
      giri = i;
      ev.push({ tipo: "giro", n: i });
      lavora(["critico"]);
      if (i === approvato) { gia = true; ev.push({ tipo: "approvato", n: i, esce: s.segnale_uscita }); }
      if (i === approvato && s.segnale_uscita) { viaggio([["critico", "uscita"]], true); ev.push({ tipo: "fine", nodo: "uscita" }); esito = "esito_ciclo_ok"; break; }
      if (i >= s.max_giri) { viaggio([["critico", "persona"]], true); ev.push({ tipo: "fine", nodo: "persona", errore: !gia }); esito = gia ? "esito_ciclo_senza_uscita" : "esito_ciclo_limite"; break; }
      viaggio([["critico", "rifinitore"]]); lavora(["rifinitore"]); viaggio([["rifinitore", "critico"]]);
    }
  } else if (sid === "coordinatore") {
    ev.push({ tipo: "parte", nodo: "cliente", domanda: true });
    ev.push({ tipo: "parla", nodo: "triage" });
    viaggio([["cliente", "triage"]]); lavora(["triage"]); viaggio([["triage", "ordini"]]); lavora(["ordini"]);
    if (s.modo_coordinatore === "manager") {
      viaggio([["ordini", "triage"]]); lavora(["triage"]); viaggio([["triage", "cliente"]], true);
      parla = "triage"; esito = "esito_manager";
    } else {
      ev.push({ tipo: "passa", da: "triage", a: "ordini" });
      viaggio([["ordini", "cliente"]], true);
      parla = "ordini"; esito = "esito_handoff";
    }
    ev.push({ tipo: "fine", nodo: "cliente", risposta: parla });
  } else throw new Error(`schema sconosciuto «${sid}»`);
  return { eventi: ev, tempo, chiamate, esito, parla, giri, ruolo: RUOLO_ESITO[esito] };
}
/** Riscontro di «Decidi tu»: conta solo lo schema giusto; «quasi» e' segnalato ma non fa punto. */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.schemi.find((x) => x.id === id).nome;
  const righe = sc.processi.map((p, i) => {
    const sc_ = s.assegnazioni[p.id];
    const esito = !sc_ ? "vuoto" : sc_ === p.giusto ? "giusto" : p.quasi.includes(sc_) ? "quasi" : "sbagliato";
    return { id: p.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(p.giusto), spiega: p.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length }) };
}
export function quadroIniziale() { return { tempo: 0, chiamate: 0, giro: 0 }; }

// ------------------------------------------------------------------ geometria (pura)

export function centro(schemaId, nodoId) {
  const p = G.posizioni[schemaId][nodoId];
  if (!p) throw new Error(`posizione mancante: ${schemaId}/${nodoId}`);
  return { x: G.colonne[p[0]], y: G.righe[p[1]], col: p[0], riga: p[1] };
}
export function riquadroNodo(schemaId, nodoId) {
  const c = centro(schemaId, nodoId);
  return { x: c.x - G.nodo.w / 2, y: c.y - G.nodo.h / 2, w: G.nodo.w, h: G.nodo.h };
}
/** Segmenti del cavo fra due nodi (avanti, ritorno sfalsato, laterale nel ciclo, «sopra» per il passaggio di consegne). */
export function arco(schemaId, da, a) {
  const p = centro(schemaId, da), q = centro(schemaId, a);
  const mw = G.nodo.w / 2, mh = G.nodo.h / 2;
  if (p.col < q.col) {
    const p0 = { x: p.x + mw, y: p.y }, p3 = { x: q.x - mw, y: q.y };
    const m = (p3.x - p0.x) / 2;
    return [{ cubica: [p0, { x: p0.x + m, y: p0.y }, { x: p3.x - m, y: p3.y }, p3] }];
  }
  if (p.col === q.col) {
    const giu = q.riga > p.riga;
    const lato = giu ? -1 : 1;
    const p0 = { x: p.x + lato * 30, y: giu ? p.y + mh : p.y - mh }, p3 = { x: q.x + lato * 30, y: giu ? q.y - mh : q.y + mh };
    return [{ cubica: [p0, { x: p0.x + lato * 40, y: p0.y + (giu ? 30 : -30) }, { x: p3.x + lato * 40, y: p3.y + (giu ? -30 : 30) }, p3] }];
  }
  if (q.col === 0 && p.col === 2) {
    const p0 = { x: p.x, y: p.y - mh }, p3 = { x: q.x, y: q.y - mh };
    return [{ cubica: [p0, { x: p.x, y: G.sopra_y }, { x: q.x, y: G.sopra_y }, p3] }];
  }
  const p0 = { x: p.x - mw, y: p.y + 10 }, p3 = { x: q.x + mw, y: q.y + 10 };
  const m = (p0.x - p3.x) / 2;
  return [{ cubica: [p0, { x: p0.x - m, y: p0.y }, { x: p3.x + m, y: p3.y }, p3] }];
}
export function riquadroStriscia(k) { const Q = G.striscia; return { x: Q.x0 + k * Q.passo, y: Q.y, w: Q.w, h: Q.h }; }
export function riquadroContatore(k) { const Q = G.contatori; return { x: Q.x[k], y: Q.y, w: Q.w[k], h: Q.h }; }
export function slotColonna(k, m) {
  const r = riquadroStriscia(k), Q = G.colonne_assegna;
  return { x: r.x + 30 + (m % 3) * Q.slot_dx, y: Q.slot_y + Math.floor(m / 3) * Q.slot_dy };
}
export function slotVassoio(i) { return { x: G.vassoio.x0 + i * G.vassoio.passo, y: G.vassoio.y }; }
export function posizioniGettoni(sc, s, dopoControllo) {
  const conta = {};
  return sc.processi.map((p, i) => {
    const r = dopoControllo ? p.giusto : s.assegnazioni[p.id];
    if (!r) return slotVassoio(i);
    const k = SCHEMI.indexOf(r);
    conta[k] = (conta[k] || 0) + 1;
    return slotColonna(k, conta[k] - 1);
  });
}
/** Etichette fisse (striscia, nodi dello schema, contatori) per il disegno e le prove dei bordi. */
export function geometriaEtichette(sc, s) {
  const E = sc.etichette;
  const out = [];
  sc.schemi.forEach((x, k) => { const r = riquadroStriscia(k); out.push({ id: `striscia_${x.id}`, x: r.x + 10, y: r.y + 19, anchor: "start", testo: x.breve, px: PX.testo, grassetto: true }); });
  if (s.vista === "assegna") {
    out.push({ id: "vassoio", x: 12, y: G.vassoio.titolo_y, anchor: "start", testo: E.processi_da_decidere, px: PX.testo, grassetto: true });
    return out;
  }
  for (const n of nodiDi(sc, s)) { const c = centro(s.schema_attivo, n.id); out.push({ id: `nodo_${n.id}`, x: c.x, y: c.y + 5, anchor: "middle", testo: n.nome, px: PX.testo, grassetto: true }); }
  ["tempo", "chiamate"].forEach((id, k) => { const q = riquadroContatore(k); out.push({ id: `cont_${id}`, x: q.x + 10, y: q.y + 22, anchor: "start", testo: E[id], px: PX.testo, grassetto: true }); });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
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

  const s = { vista: "esplora", schema_attivo: "sequenziale", scelta_schemi: ["sequenziale"], max_giri: 3, segnale_uscita: true, modo_coordinatore: "manager", pausa_umana: false, dipendenza: false, assegnazioni: {}, verificato: false, comandi: ["avvia"] };
  let pieno = false;
  let inCorsa = false;
  let mostrati = Infinity;
  let esitoCorsa = null;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario so-avvia", onclick: () => avvia() }, E.avvia);
  const bSchema = {};
  zona.schemi = h("div", { class: "so-gruppo" }, ...sc.schemi.map((x) => (bSchema[x.id] = h("button", { class: "btn", type: "button", onclick: () => cambia({ schema_attivo: x.id }) }, x.breve))));
  const interruttore = (chiave, testo, extra = () => ({})) => {
    const input = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => cambia({ [chiave]: e.target.checked, ...extra(e.target.checked) }) });
    return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), input), input };
  };
  const iDip = interruttore("dipendenza", E.dipendenza, (v) => (v ? { schema_attivo: "parallelo" } : {}));
  const iUscita = interruttore("segnale_uscita", E.segnale_uscita);
  const iPausa = interruttore("pausa_umana", E.pausa_umana);
  zona.dipendenza = iDip.nodo; zona.uscita = iUscita.nodo; zona.pausa = iPausa.nodo;
  const giriV = h("b", {});
  const giriI = h("input", { type: "range", min: sc.max_giri.min, max: sc.max_giri.max, step: sc.max_giri.passo, "aria-label": E.giri_limite });
  giriI.addEventListener("input", () => { giriV.textContent = giriI.value; });
  giriI.addEventListener("change", () => cambia({ max_giri: Number(giriI.value) }));
  zona.giri = h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, E.giri_limite), giriV), giriI);
  const bModo = {
    manager: h("button", { class: "btn", type: "button", onclick: () => cambia({ modo_coordinatore: "manager" }) }, E.manager),
    handoff: h("button", { class: "btn", type: "button", onclick: () => cambia({ modo_coordinatore: "handoff" }) }, E.handoff),
  };
  zona.modo = h("div", { class: "so-gruppo" }, bModo.manager, bModo.handoff);
  const menu = {};
  zona.assegna = h("div", {}, ...sc.processi.map((p, i) => {
    const sel = h("select", { "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => assegna(p.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.schemi.map((x) => h("option", { value: x.id }, x.nome)));
    menu[p.id] = sel;
    return h("label", { class: "so-caso" }, h("span", {}, riempi(T.scegli_processo, { n: i + 1, testo: p.testo })), sel);
  }), h("button", { class: "btn btn-primario so-avvia", onclick: () => controlla() }, E.controlla));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, zona.schemi, zona.modo, zona.dipendenza, zona.uscita, zona.giri, zona.pausa, zona.assegna);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { striscia: [], nodi: {}, archi: {} };
  (function costruisciFisso() {
    sc.schemi.forEach((x, k) => {
      const r = riquadroStriscia(k);
      const g = s_("g", {});
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, class: "ka-bordo-fuoco", fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
      g.append(box, tx({ x: r.x + 10, y: r.y + 19, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, x.breve));
      // mini-mappa: puntini e lineette nella stessa forma dello schema grande
      const mini = s_("g", {});
      const pt = (id) => { const p = G.posizioni[x.id][id]; return { x: r.x + 22 + p[0] * 48, y: r.y + 29 + p[1] * 9 }; };
      for (const [a, b] of x.archi) { if (!G.posizioni[x.id][a] || !G.posizioni[x.id][b]) continue; const p = pt(a), q = pt(b); mini.append(s_("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: C("neutro"), "stroke-width": 1.5 })); }
      for (const n of x.nodi) mini.append(s_("circle", { cx: pt(n.id).x, cy: pt(n.id).y, r: 3.5, fill: C("agente", "testo") }));
      g.append(mini);
      R.cliccabile(g, riempi(T.apri_schema, { nome: x.nome }), () => { if (s.vista === "esplora" && s.comandi.includes("schemi") && s.scelta_schemi.includes(x.id)) cambia({ schema_attivo: x.id }); });
      cam.append(g);
      V.striscia.push({ g, box });
    });
    V.palco = s_("g", {});
    cam.append(V.palco);
    V.stato = tx({ x: 12, y: G.stato_y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    cam.append(V.stato);
    V.cont = {};
    V.contG = s_("g", {});
    ["tempo", "chiamate"].forEach((id, k) => {
      const q = riquadroContatore(k);
      V.contG.append(s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 12, fill: C("carta"), stroke: C("azione"), "stroke-width": 2 }));
      V.contG.append(tx({ x: q.x + 10, y: q.y + 22, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, E[id]));
      V.cont[id] = tx({ x: q.x + 10, y: q.y + 64, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
      V.contG.append(V.cont[id]);
    });
    const Q = G.contesto;
    V.ctxBox = s_("rect", { x: Q.x, y: Q.y, width: Q.w, height: Q.h, rx: 12, fill: C("carta"), stroke: C("ragiona"), "stroke-width": 2 });
    V.ctxEt = tx({ x: Q.x + 12, y: Q.y + 22, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " ");
    V.ctxVal = tx({ x: Q.x + 12, y: Q.y + 62, "font-size": PX.numero, "font-weight": 800, fill: C("ragiona", "testo") }, " ");
    V.ctx = s_("g", {}, V.ctxBox, V.ctxEt, V.ctxVal);
    V.contG.append(V.ctx);
    cam.append(V.contG);
    V.assegna = s_("g", {});
    sc.schemi.forEach((x, k) => { const r = riquadroStriscia(k); const Qa = G.colonne_assegna; V.assegna.append(s_("rect", { x: r.x, y: Qa.y, width: r.w, height: Qa.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "5 4" })); });
    V.assegna.append(tx({ x: 12, y: G.vassoio.titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.processi_da_decidere));
    V.gettoni = sc.processi.map((p, i) => {
      const g = s_("g", {});
      const disco = s_("circle", { r: G.gettone_r, fill: C("inchiostro"), stroke: C("carta"), "stroke-width": 2 });
      const segno = s_("g", { opacity: 0, transform: `translate(${G.gettone_r - 2},${-G.gettone_r + 2})` });
      const sd = s_("circle", { r: 8, fill: C("ok", "testo") });
      const sp = s_("path", { d: SEGNO.ok, stroke: C("carta"), "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" });
      segno.append(sd, sp);
      g.append(disco, tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("carta") }, String(i + 1)), segno);
      R.posiziona(g, slotVassoio(i));
      V.assegna.append(g);
      return { g, disco, segno, sd, sp, pos: slotVassoio(i) };
    });
    cam.append(V.assegna);
    V.viaggi = s_("g", {});
    cam.append(V.viaggi);
  })();

  /** Disegna lo schema attivo in grande: cavi, nodi, contatore dei giri, fumetto «parla con il cliente». */
  function costruisciPalco() {
    V.palco.replaceChildren();
    V.nodi = {}; V.archi = {};
    const sid = s.schema_attivo;
    const cavi = s_("g", {});
    V.palco.append(cavi);
    for (const [a, b] of archiDi(sc, s)) {
      const tr = kit.tracciato(arco(sid, a, b));
      const p = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 2.5 });
      cavi.append(p);
      V.archi[`${a}>${b}`] = { tr, p };
    }
    for (const n of nodiDi(sc, s)) {
      const r = riquadroNodo(sid, n.id);
      const c = centro(sid, n.id);
      const passivo = n.secondi === 0;
      const g = s_("g", {});
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: passivo ? C("fondo") : C("carta"), stroke: passivo ? C("neutro") : C("agente"), "stroke-width": 2 });
      const nome = tx({ x: c.x, y: c.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: passivo ? C("tenue") : C("agente", "testo") }, n.nome);
      g.append(box, nome);
      V.palco.append(g);
      V.nodi[n.id] = { g, box, nome, passivo };
    }
    if (sid === "ciclo") {
      V.giro = tx({ x: G.colonne[1], y: G.righe[1] + 6, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("ragiona", "testo") }, " ");
      V.palco.append(V.giro);
    }
    // fumetto «parla con il cliente»
    V.fumetto = s_("g", { opacity: 0 });
    V.fumetto.append(s_("circle", { r: 11, fill: C("ok", "testo") }), s_("path", { d: "M-5,-3 h10 v6 h-6 l-3,3 v-3 h-1 z", fill: C("carta") }));
    V.palco.append(V.fumetto);
    V.cancello = s_("g", { opacity: 0 });
    V.cancelloDisco = s_("circle", { r: 14, fill: C("avviso", "testo"), stroke: C("carta"), "stroke-width": 2 });
    const ic = s_("g", { color: C("carta") });
    ic.innerHTML = ICONA_PERSONA;
    V.cancello.append(V.cancelloDisco, ic);
    V.palco.append(V.cancello);
    V.marca = s_("g", {});
    V.palco.append(V.marca);
    // fumetto e cancello nascono gia' al loro posto (mai in 0,0), nascosti finche' servono
    const primoNodo = nodiDi(sc, s)[0].id;
    R.posiziona(V.fumetto, posFumetto(primoNodo));
    R.posiziona(V.cancello, centro(sid, primoNodo));
  }
  const posFumetto = (id) => { const r = riquadroNodo(s.schema_attivo, id); return { x: r.x + r.w - 6, y: r.y - 4 }; };

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function disegnaContesto(p, giro) {
    const sid = s.schema_attivo;
    const vis = sid === "ciclo" || sid === "coordinatore";
    V.ctx.style.setProperty("opacity", vis ? "1" : "0");
    if (sid === "ciclo") { V.ctxEt.textContent = E.giri_limite; V.ctxVal.textContent = riempi(T.giro_di, { n: giro, max: s.max_giri }); }
    if (sid === "coordinatore") { V.ctxEt.textContent = E.parla; V.ctxVal.textContent = p ? nodiDi(sc, s).find((n) => n.id === p).nome : nodiDi(sc, s).find((n) => n.id === "triage").nome; }
  }
  function aggiornaComandi() {
    const assegna_ = s.vista === "assegna";
    const vis = new Set(assegna_ ? ["assegna"] : s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    for (const [id, b] of Object.entries(bSchema)) { b.classList.toggle("nascosto", !s.scelta_schemi.includes(id)); b.setAttribute("aria-pressed", String(s.schema_attivo === id)); }
    for (const [id, b] of Object.entries(bModo)) b.setAttribute("aria-pressed", String(s.modo_coordinatore === id));
    iDip.input.checked = s.dipendenza; iUscita.input.checked = s.segnale_uscita; iPausa.input.checked = s.pausa_umana;
    giriI.value = String(s.max_giri); giriV.textContent = String(s.max_giri);
    for (const [id, sel] of Object.entries(menu)) sel.value = s.assegnazioni[id] || "";
  }
  function disegnaStriscia() {
    sc.schemi.forEach((x, k) => {
      const v = V.striscia[k];
      const attivo = s.vista === "esplora" && x.id === s.schema_attivo;
      const sceglibile = s.vista === "assegna" || s.scelta_schemi.includes(x.id);
      v.box.setAttribute("fill", attivo ? C("agente", "chiaro") : C("carta"));
      v.box.setAttribute("stroke", attivo ? C("agente") : C("linea"));
      v.g.style.setProperty("opacity", attivo || s.vista === "assegna" ? "1" : sceglibile ? "0.75" : "0.4");
    });
  }
  function disegnaDestra() {
    const assegna_ = s.vista === "assegna";
    const figli = [h("h3", {}, assegna_ ? E.titolo_assegna : E.titolo_destra)];
    if (assegna_) {
      const v = s.verificato ? verifica(sc, s) : null;
      const tutto = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${tutto ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, tutto ? v.sintesi : E.nota_assegna)));
      if (v) figli.push(h("div", { class: "so-righe" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `so-riga ${r.esito}` }, r.testo))));
    } else {
      const p = piano(sc, s);
      const testo = inCorsa ? E.in_corso : pieno ? riempi(T[p.esito], { giro: sc.parametri.giro_approvato, giri: p.giri }) : E.in_attesa;
      figli.push(h("div", { class: `esito-scheda ${pieno ? (p.ruolo === "ok" ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, testo)));
      if (pieno) {
        figli.push(h("p", {}, plurale(T, "esito_tempo", p.chiamate, { tempo: p.tempo, chiamate: p.chiamate })));
        if (s.pausa_umana) figli.push(h("p", {}, T.esito_pausa));
        if (p.parla) figli.push(h("p", {}, riempi(T.parla_cliente, { chi: nodiDi(sc, s).find((n) => n.id === p.parla).nome })));
      }
      figli.push(h("p", { class: "so-nota" }, T.nota_illustrativa));
    }
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    inCorsa = false;
    V.viaggi.replaceChildren();
    const assegna_ = s.vista === "assegna";
    V.palco.style.setProperty("display", assegna_ ? "none" : "inline");
    V.contG.style.setProperty("display", assegna_ ? "none" : "inline");
    V.stato.style.setProperty("display", assegna_ ? "none" : "inline");
    V.assegna.style.setProperty("display", assegna_ ? "inline" : "none");
    disegnaStriscia();
    if (assegna_) disegnaGettoni(s.verificato && mostrati >= sc.processi.length);
    else {
      costruisciPalco();
      const p = piano(sc, s);
      if (pieno) { V.cont.tempo.textContent = riempi(T.tempo, { n: p.tempo }); V.cont.chiamate.textContent = String(p.chiamate); V.stato.textContent = " "; disegnaContesto(p.parla, p.giri); finale(p); }
      else { V.cont.tempo.textContent = riempi(T.tempo, { n: 0 }); V.cont.chiamate.textContent = "0"; V.stato.textContent = " "; disegnaContesto(null, 0); }
      if (s.schema_attivo === "ciclo") V.giro.textContent = pieno ? riempi(T.giro, { n: p.giri }) : " ";
    }
    aggiornaComandi();
    disegnaDestra();
  }
  /** Segni dell'esito fermo (dopo la corsa): croce del conflitto, segno sul nodo finale, fumetto. */
  function finale(p) {
    V.marca.replaceChildren();
    for (const e of p.eventi) {
      if (e.tipo === "conflitto") marcaConflitto(e, false);
      if (e.tipo === "fine") marcaNodo(e.nodo, e.errore ? "errore" : "ok", false);
    }
    if (p.parla) { R.posiziona(V.fumetto, posFumetto(p.parla)); V.fumetto.style.setProperty("opacity", "1"); }
  }
  function marcaNodo(id, ruolo, anima_) {
    const r = riquadroNodo(s.schema_attivo, id);
    const g = s_("g", {});
    g.append(s_("circle", { r: 10, fill: C(ruolo, "testo"), stroke: C("carta"), "stroke-width": 2 }), s_("path", { d: ruolo === "ok" ? SEGNO.ok : SEGNO.no, stroke: C("carta"), "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" }));
    R.posiziona(g, { x: r.x + 6, y: r.y - 2 });
    V.marca.append(g);
    V.nodi[id].box.setAttribute("stroke", C(ruolo === "ok" ? "ok" : "errore"));
    return anima_ ? R.anima(g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media, curva: kit.CURVE.rimbalzo }) : Promise.resolve(true);
  }
  function marcaConflitto(e, anima_) {
    const a = centro(s.schema_attivo, e.da), b = centro(s.schema_attivo, e.a);
    const x = a.x + G.nodo.w / 2 + 18, y = (a.y + b.y) / 2;
    const g = s_("g", {});
    g.append(s_("path", { d: `M${a.x + G.nodo.w / 2},${a.y} C${x + 12},${a.y} ${x + 12},${b.y} ${b.x + G.nodo.w / 2},${b.y}`, fill: "none", stroke: C("errore"), "stroke-width": 2, "stroke-dasharray": "4 4" }));
    const croce = s_("g", { transform: `translate(${x + 9},${y})` });
    croce.append(s_("circle", { r: 11, fill: C("errore", "testo") }), s_("path", { d: SEGNO.no, stroke: C("carta"), "stroke-width": 2.4, "stroke-linecap": "round" }));
    g.append(croce);
    V.marca.append(g);
    V.nodi[e.a].box.setAttribute("stroke", C("errore"));
    return anima_ ? R.anima(g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }) : Promise.resolve(true);
  }

  // ------------------------------------------------ animazioni
  function gettone(p, ruolo = "azione") {
    const g = s_("g", {});
    g.append(s_("circle", { r: 9, fill: C(ruolo), stroke: C("carta"), "stroke-width": 2 }));
    R.posiziona(g, p);
    V.viaggi.append(g);
    return g;
  }
  async function eventoViaggio(e) {
    const lavori = e.archi.map(([a, b]) => {
      const v = V.archi[`${a}>${b}`];
      if (!v) throw new Error(`arco mancante ${a}>${b}`);
      v.p.style.setProperty("stroke", C("azione"));
      const g = gettone(v.tr.inizio);
      return R.viaggia(g, v.tr, { durata: TM.ms_viaggio }).then((ok) => { g.remove(); v.p.style.setProperty("stroke", C("linea")); return ok; });
    });
    return (await Promise.all(lavori)).every(Boolean);
  }
  async function eventoLavora(e, stato) {
    const nomi = e.nodi.map((id) => nodiDi(sc, s).find((n) => n.id === id).nome);
    V.stato.textContent = e.nodi.length > 1 ? T.riga_insieme : riempi(T.riga_lavora, { nome: nomi[0], n: e.secondi });
    // i nodi si prendono prima dell'attesa: se un comando ridisegna lo schema durante la corsa, V.nodi e' un altro
    const nodi = e.nodi.map((id) => V.nodi[id]);
    const lavori = nodi.map((v) => { v.box.setAttribute("fill", C("agente", "chiaro")); return R.pulsa(v.g, { scala: 1.06, durata: TM.ms_lavoro }); });
    const conta = e.nodi.filter((id) => !V.nodi[id].passivo).length;
    lavori.push(R.contatore(V.cont.tempo, stato.tempo, stato.tempo + e.secondi, { durata: TM.ms_lavoro, formatta: (n) => riempi(T.tempo, { n }) }));
    lavori.push(R.contatore(V.cont.chiamate, stato.chiamate, stato.chiamate + conta, { durata: TM.ms_lavoro }));
    stato.tempo += e.secondi; stato.chiamate += conta;
    // corsa annullata (un comando l'ha fermata o rilanciata): il disegno non e' piu' questo, non si tocca
    if (!(await Promise.all(lavori)).every(Boolean)) return false;
    nodi.forEach((v) => v.box.setAttribute("fill", v.passivo ? C("fondo") : C("carta")));
    return true;
  }
  async function eventoAttesa(e) {
    const v = V.archi[`${e.archi[0][0]}>${e.archi[0][1]}`];
    const p = v.tr.punto(0.5);
    R.posiziona(V.cancello, p);
    V.cancelloDisco.setAttribute("fill", C("avviso", "testo"));
    V.stato.textContent = T.riga_attesa;
    if (!(await R.anima(V.cancello, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
    if (!(await R.attendi(TM.ms_pausa_persona))) return false;
    V.cancelloDisco.setAttribute("fill", C("ok", "testo"));
    V.stato.textContent = T.riga_approva;
    if (!(await R.pulsa(V.cancello, { scala: 1.25 }))) return false;
    return R.anima(V.cancello, [{ opacity: 1 }, { opacity: 0 }], { durata: D.breve });
  }
  async function avvia() {
    if (s.vista !== "esplora") return false;
    R.annulla();
    pieno = false;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    const p = piano(sc, s);
    const stato = { tempo: 0, chiamate: 0 };
    for (const e of p.eventi) {
      let ok = true;
      if (e.tipo === "parte") {
        const n = nodiDi(sc, s).find((x) => x.id === e.nodo);
        V.stato.textContent = e.domanda ? T.domanda_cliente : riempi(T.riga_parte, { nome: n.nome });
        ok = await R.pulsa(V.nodi[e.nodo].g, { scala: 1.08 });
      } else if (e.tipo === "viaggio") ok = await eventoViaggio(e);
      else if (e.tipo === "lavora") ok = await eventoLavora(e, stato);
      else if (e.tipo === "attesa") ok = await eventoAttesa(e);
      else if (e.tipo === "giro") {
        V.stato.textContent = riempi(T.riga_critico, { n: e.n });
        V.giro.textContent = riempi(T.giro, { n: e.n });
        V.ctxVal.textContent = riempi(T.giro_di, { n: e.n, max: s.max_giri });
        ok = await R.pulsa(V.giro, { scala: 1.3 });
      } else if (e.tipo === "approvato") {
        V.stato.textContent = riempi(T.riga_approvato, { n: e.n });
        const r = riquadroNodo("ciclo", "critico");
        const n = R.nota(V.marca, { x: r.x + r.w / 2, y: G.nota_approvato_y, ancora: "middle", testo: E.approvato, ruolo: "ok", grassetto: true, max: 140 });
        ok = await n.comparsa;
        if (ok && !e.esce) { ok = await R.attendi(D.pausa); }
      } else if (e.tipo === "conflitto") {
        V.stato.textContent = T.riga_conflitto;
        ok = await marcaConflitto(e, true);
        if (ok) ok = await R.scuoti(V.nodi[e.a].g);
      } else if (e.tipo === "parla") {
        R.posiziona(V.fumetto, posFumetto(e.nodo));
        ok = await R.anima(V.fumetto, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      } else if (e.tipo === "passa") {
        V.stato.textContent = T.riga_passa;
        const da = posFumetto(e.da), a = posFumetto(e.a);
        ok = await R.viaggia(V.fumetto, kit.tracciato([{ cubica: [da, { x: da.x, y: da.y - 30 }, { x: a.x, y: a.y - 30 }, a] }]));
        if (ok) { disegnaContesto(e.a, 0); ok = await R.pulsa(V.ctxVal, { scala: 1.1 }); }
      } else if (e.tipo === "fine") {
        if (e.risposta) {
          const nome = nodiDi(sc, s).find((n) => n.id === e.risposta).nome;
          V.stato.textContent = `${riempi(T.riga_risponde, { nome })} ${e.risposta === "ordini" ? T.risposta_ordini : ""}`.trim();
        }
        ok = await marcaNodo(e.nodo, e.errore ? "errore" : "ok", true);
      }
      if (!ok) return false;
    }
    if (!(await Promise.all([R.pulsa(V.cont.tempo, { scala: 1.1 }), R.pulsa(V.cont.chiamate, { scala: 1.1 })])).every(Boolean)) return false;
    inCorsa = false;
    pieno = true;
    esitoCorsa = p.esito;
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ «Decidi tu»
  function disegnaGettoni(dopo) {
    const pos = posizioniGettoni(sc, s, dopo);
    const v = dopo ? verifica(sc, s) : null;
    V.gettoni.forEach((t, i) => {
      t.pos = pos[i];
      R.posiziona(t.g, pos[i]);
      const esito = v ? v.righe[i].esito : null;
      t.disco.setAttribute("fill", esito ? C(esito === "giusto" ? "ok" : "errore", "testo") : s.assegnazioni[sc.processi[i].id] ? C("agente", "testo") : C("inchiostro"));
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
  function assegna(id, valore) {
    R.annulla();
    const a = { ...s.assegnazioni };
    if (valore) a[id] = valore; else delete a[id];
    s.assegnazioni = a;
    if (s.verificato) { s.verificato = false; mostrati = Infinity; disegnaGettoni(false); }
    disegnaDestra();
    const i = sc.processi.findIndex((p) => p.id === id);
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
    if (diff.schema_attivo && !s.scelta_schemi.includes(diff.schema_attivo)) delete diff.schema_attivo;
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
    if (!SCHEMI.includes(nuovo.schema_attivo) || !nuovo.scelta_schemi.every((x) => SCHEMI.includes(x)) || !nuovo.scelta_schemi.includes(nuovo.schema_attivo)) throw new Error("stato_animazione: schemi non validi");
    if (!MODI.includes(nuovo.modo_coordinatore)) throw new Error(`stato_animazione: modo sconosciuto «${nuovo.modo_coordinatore}»`);
    if (!(nuovo.max_giri >= sc.max_giri.min && nuovo.max_giri <= sc.max_giri.max)) throw new Error("stato_animazione: max_giri fuori dai limiti");
    for (const k of ["segnale_uscita", "pausa_umana", "dipendenza", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} deve essere booleano`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const id of Object.keys(nuovo.assegnazioni || {})) if (!sc.processi.some((p) => p.id === id)) throw new Error(`stato_animazione: processo sconosciuto «${id}»`);
    R.annulla();
    Object.assign(s, nuovo, { assegnazioni: { ...(nuovo.assegnazioni || {}) }, comandi: [...nuovo.comandi], scelta_schemi: [...nuovo.scelta_schemi] });
    pieno = false;
    esitoCorsa = null;
    mostrati = Infinity;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, piano: () => piano(sc, s), verifica: () => verifica(sc, s), regia: R, avvia, controlla, esito: () => esitoCorsa },
  };
}
