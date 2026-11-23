// Lezione interattiva P6.4 "Trappole dei sistemi multi-agente", con il kit delle animazioni (contesto.kit, carta di
// stile docs/CARTA_STILE_ANIMAZIONI.md). Quattro trappole, ognuna con la sua scena nella stessa cornice:
//  - «catena» (telefono senza fili): la scheda del CRM parte dalla Qualifica e passa di mano in mano; i quadratini dei
//    fatti si spengono quando un riassunto li perde, la macchia rossa (Spagna al posto di Italia) si allarga sui
//    prodotti degli agenti; un controllo al passaggio (scudo) confronta con il CRM e ripulisce la scheda;
//  - «rimpallo»: la richiesta rimbalza fra Vendite e Assistenza, il contatore dei passaggi e il costo al mese contano;
//    il limite globale la manda all'operatore, i ruoli chiari la chiudono subito;
//  - «esplode»: il grafo dei messaggi fra N agenti (tutti con tutti o coordinatore): nodi che entrano, cavi che si
//    disegnano, messaggi che viaggiano, contatori di messaggi, costo e qualità;
//  - «colpa»: il registro della squadra su quattro corsie; senza identificativo comune le righe sono tutte grigie,
//    con il trace ID il percorso di una richiesta si accende e mostra chi ha sovrascritto lo stato;
//  - «decidi»: cinque gettoni da mandare sotto la contromisura giusta. Testi e numeri (illustrativi) dallo scenario.

const COMPONENTE = "trappole_squadra";
const VISTE = ["catena", "rimpallo", "esplode", "colpa", "decidi"];
const TOPOLOGIE = ["tutti", "coordinatore"];
const PASSAGGI = ["riassunto", "scheda"];
const COMANDI = ["avvia", "errore", "controlli", "passaggio", "limite", "ruoli", "agenti", "topologia", "traccia", "sospetta", "decidi"];
const PX = { testo: 14, nome: 15, numero: 26 };
const SEGNO = { ok: "M-5,0 L-1.5,3.5 L5,-3.5", no: "M-4,-4 L4,4 M4,-4 L-4,4" };
const ICONA_SCUDO = '<path d="M0,-8 L7,-5 L7,1 C7,5 3,8 0,9 C-3,8 -7,5 -7,1 L-7,-5 Z" fill="currentColor"/>';
const ICONA_PERSONA = '<circle cx="0" cy="-4" r="3.6" fill="currentColor"/><path d="M-6.5,7 a6.5,6 0 0,1 13,0 z" fill="currentColor"/>';
const RICHIESTE = ["REQ-0410", "REQ-0411", "REQ-0412"];

export const VIEWBOX = { w: 600, h: 420 };
export const GEO = {
  titolo_y: 22,
  catena: { crm: { x: 8, y: 30, w: 300, h: 124, riga0: 78, passo: 21 }, cont: { x: [320, 458], w: [130, 134], y: 30, h: 96 }, cx0: 66, passo: 156, cy: 216, w: 108, h: 52, quad: 12, quad_gap: 6, prodotto_y: 270, prodotto_w: 120, stato_y: 330, regola_y: 360 },
  rimpallo: { bolla: { x: 8, y: 30, w: 584, h: 54 }, v: { cx: 150 }, a: { cx: 450 }, cy: 176, w: 160, h: 52, sopra_y: 108, sotto_y: 244, persona: { cx: 300, cy: 286, w: 160, h: 44 }, stato_y: 330, cont: { x: [8, 160, 352], w: [144, 184, 240], y: 342, h: 70 } },
  esplode: { c: { x: 300, y: 168 }, r: 100, r_nome: 126, nodo_r: 18, cont: { x: [8, 204, 400], w: [188, 188, 192], y: 326, h: 86 } },
  colpa: { nomi_x: 12, x0: 172, passo: 76, ore_y: 50, y0: 84, dy: 52, punto_r: 9, scarto: 20, dettaglio: { x: 8, y: 288, w: 584, h: 54 }, stato_y: 366, legenda_y: 398 },
  colonne: { x0: 8, passo: 118, w: 110, y: 34, h: 270, intestazione_y: 56, slot_y: 132, slot_dx: 46, slot_dy: 44 },
  vassoio: { titolo_y: 326, y: 368, x0: 120, passo: 90 },
  gettone_r: 16,
};
const G = GEO;

const STILE = `
.lz-${COMPONENTE} .ts-gruppo { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .ts-gruppo .btn { justify-content: center; }
.lz-${COMPONENTE} .ts-gruppo .btn[aria-pressed="true"] { background: var(--ka-agente-testo); color: var(--ka-carta); border-color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .ts-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .ts-caso { display: grid; gap: 4px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .ts-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ts-righe { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .ts-riga { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .ts-riga.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ts-riga.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .ts-riga.sbagliato, .lz-${COMPONENTE} .ts-riga.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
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
const costoChiamate = (sc, chiamate) => Math.round(chiamate * sc.costo.token_per_chiamata * sc.costo.euro_per_milione_token / 1e6 * sc.costo.compiti_mese);

/**
 * Telefono senza fili: per ogni agente lo stato dei fatti ricevuti (giusto, errato, perso, corretto), il prodotto,
 * se lavora su dati sbagliati o mancanti; i passaggi con il controllo che corregge; fatti intatti e avvisi.
 */
export function catena(sc, s) {
  const K = sc.catena;
  const T = sc.testi;
  let fatti = Object.fromEntries(K.fatti.map((f) => [f.id, "giusto"]));
  const agenti = [];
  const passaggi = [];
  let avvisi = 0;
  K.agenti.forEach((a, i) => {
    if (i > 0) {
      const prima = { ...fatti };
      if (s.passaggio === "riassunto") for (const f of K.fatti) if (f.perso_al === i && fatti[f.id] !== "errato") fatti[f.id] = "perso";
      passaggi.push({ da: i - 1, a: i, prima, dopo: { ...fatti }, controllo: false });
    } else if (s.errore) for (const f of K.fatti) if (f.errato) fatti[f.id] = "errato";
    const ricevuti = { ...fatti };
    const male = a.usa.filter((id) => ricevuti[id] === "errato");
    const mancano = a.usa.filter((id) => ricevuti[id] === "perso");
    const errato = ricevuti.paese === "errato";
    const valori = {
      paese: K.fatti.find((f) => f.id === "paese")[errato ? "errato" : "valore"],
      lingua: K.derivati.lingua[errato ? "errato" : "giusto"],
      citta: K.derivati.citta[errato ? "errato" : "giusto"],
    };
    agenti.push({ id: a.id, nome: a.nome, ricevuti, macchiato: male.length > 0, mancano: mancano.length > 0, prodotto: riempi(a.prodotto, valori) });
    // controllo DOPO questo agente (1-based): confronta con il CRM e rimette i fatti giusti
    if (s.controlli.includes(i + 1) && i < K.agenti.length - 1) {
      const sporco = Object.values(fatti).some((v) => v !== "giusto" && v !== "corretto");
      if (sporco) avvisi += 1;
      fatti = Object.fromEntries(Object.entries(fatti).map(([k, v]) => [k, v === "errato" || v === "perso" ? "corretto" : v]));
      agenti[i].controllo = { sporco, dopo: { ...fatti } };
    }
  });
  const ultimo = agenti.at(-1).ricevuti;
  const intatti = Object.values(ultimo).filter((v) => v === "giusto" || v === "corretto").length;
  const coinvolti = agenti.filter((a) => a.macchiato || a.mancano).map((a) => a.nome);
  const chiamate = K.agenti.length + s.controlli.length * K.chiamate_per_controllo;
  return { agenti, passaggi, avvisi, intatti, totale: K.fatti.length, coinvolti, chiamate, esito: coinvolti.length ? riempi(T.esito_catena_male, { elenco: coinvolti.join(", ") }) : T.esito_catena_ok, ok: !coinvolti.length };
}
/** Rimpallo: sequenza dei passaggi e come finisce (infinito, persona, risolto); chiamate e costo al mese. */
export function rimpallo(sc, s) {
  const Rp = sc.rimpallo;
  let n, fine;
  if (s.ruoli_chiari) { n = Rp.passaggi_con_ruoli; fine = "risolto"; }
  else if (s.limite > 0) { n = s.limite; fine = "persona"; }
  else { n = Rp.simulazione_max; fine = "infinito"; }
  const seq = Array.from({ length: n }, (_, k) => (k % 2 === 0 ? { da: "vendite", a: "assistenza" } : { da: "assistenza", a: "vendite" }));
  const chiamate = n + 1;
  return { passaggi: n, fine, seq, chiamate, costo_mese: costoChiamate(sc, chiamate), ultimo: n ? seq.at(-1).a : "vendite" };
}
/** Grafo dei messaggi: messaggi per compito, chiamate, costo al mese, qualità (illustrativa), consiglio. */
export function esplode(sc, s) {
  const n = s.agenti;
  const messaggi = n <= 1 ? 0 : s.topologia === "tutti" ? n * (n - 1) : 2 * (n - 1);
  const chiamate = n + messaggi;
  const q = sc.esplode.qualita;
  const qualita = q[n - 1];
  const spreco = n > 1 && qualita <= q[n - 2];
  return { n, messaggi, chiamate, costo_mese: costoChiamate(sc, chiamate), qualita, consiglio: spreco ? "consiglio_esplode_spreco" : "consiglio_esplode_ok" };
}
/** Archi del grafo (coppie di indici): tutti con tutti, oppure stella intorno al coordinatore (indice 0). */
export function archiGrafo(n, topologia) {
  const out = [];
  if (topologia === "coordinatore") for (let k = 1; k < n; k++) out.push([0, k]);
  else for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
  return out;
}
/** Verdetto su chi ha sbagliato: senza identificativo comune non si può dimostrare. */
export function colpa(sc, s) {
  const Cp = sc.colpa;
  if (!s.sospettato) return null;
  const nome = Cp.agenti.find((a) => a.id === s.sospettato).nome;
  if (!s.traccia) return { esito: "non_dimostrabile", testo: Cp.spiega.non_dimostrabile, nome };
  if (s.sospettato === Cp.colpevole) return { esito: "giusto", testo: Cp.spiega.giusto, nome };
  return { esito: "sbagliato", testo: riempi(Cp.spiega.sbagliato, { req: Cp.richiesta, nome }), nome };
}
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.risposte_gioco.find((r) => r.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const x = s.scelte[c.id];
    const esito = !x ? "vuoto" : x === c.migliore ? "giusto" : c.quasi.includes(x) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length }) };
}
export function quadroIniziale(sc) { return { intatti: 0, avvisi: 0, passaggi: 0, costo: 0, messaggi: 0, righe: 0, totale: sc.catena.fatti.length }; }

// ------------------------------------------------------------------ geometria (pura)

const K_ = G.catena;
export const cxAgente = (i) => K_.cx0 + i * K_.passo;
export function riquadroCatena(i) { return { x: cxAgente(i) - K_.w / 2, y: K_.cy - K_.h / 2, w: K_.w, h: K_.h }; }
export const xControllo = (k) => cxAgente(k - 1) + K_.passo / 2; // k = 1..3: dopo l'agente k
export function riquadroModo(k) { const P = G.rimpallo; return { x: P[k].cx - P.w / 2, y: P.cy - P.h / 2, w: P.w, h: P.h }; }
export function arcoRimpallo(da) {
  const P = G.rimpallo, v = riquadroModo("v"), a = riquadroModo("a");
  if (da === "vendite") { const p0 = { x: v.x + v.w / 2 + 30, y: v.y }, p3 = { x: a.x + a.w / 2 - 30, y: a.y }; return [{ cubica: [p0, { x: p0.x, y: P.sopra_y }, { x: p3.x, y: P.sopra_y }, p3] }]; }
  const p0 = { x: a.x + a.w / 2 - 30, y: a.y + a.h }, p3 = { x: v.x + v.w / 2 + 30, y: v.y + v.h };
  return [{ cubica: [p0, { x: p0.x, y: P.sotto_y }, { x: p3.x, y: P.sotto_y }, p3] }];
}
export function versoPersona(da) {
  const P = G.rimpallo, b = riquadroModo(da === "vendite" ? "v" : "a");
  const p0 = { x: b.x + b.w / 2, y: b.y + b.h }, p3 = { x: P.persona.cx + (da === "vendite" ? -40 : 40), y: P.persona.cy - P.persona.h / 2 };
  return [{ cubica: [p0, { x: p0.x, y: p0.y + 40 }, { x: p3.x, y: p3.y - 30 }, p3] }];
}
export function posNodo(k, n) {
  const X = G.esplode, ang = -Math.PI / 2 + (2 * Math.PI * k) / Math.max(1, n);
  return { x: X.c.x + X.r * Math.cos(ang), y: X.c.y + X.r * Math.sin(ang), ang };
}
export function etichettaNodo(k, n) {
  const X = G.esplode, p = posNodo(k, n), c = Math.cos(p.ang), sn = Math.sin(p.ang);
  return { x: X.c.x + X.r_nome * c, y: X.c.y + X.r_nome * sn + 5, anchor: Math.abs(c) < 0.3 ? "middle" : c > 0 ? "start" : "end" };
}
const CP = G.colpa;
export function posEvento(sc, ev) {
  const ore = [...new Set(sc.colpa.eventi.map((e) => e.ora))].sort();
  const k = sc.colpa.agenti.findIndex((a) => a.id === ev.agente);
  return { x: CP.x0 + ore.indexOf(ev.ora) * CP.passo + (RICHIESTE.indexOf(ev.req) - 1) * CP.scarto, y: CP.y0 + k * CP.dy };
}
export function oreRegistro(sc) { return [...new Set(sc.colpa.eventi.map((e) => e.ora))].sort(); }
export function slotColonna(k, m) { const Q = G.colonne; return { x: Q.x0 + k * Q.passo + 30 + (m % 2) * Q.slot_dx, y: Q.slot_y + Math.floor(m / 2) * Q.slot_dy }; }
export function slotVassoio(i) { return { x: G.vassoio.x0 + i * G.vassoio.passo, y: G.vassoio.y }; }
export function posizioniGettoni(sc, s, dopo) {
  const conta = {};
  return sc.casi.map((c, i) => {
    const r = dopo ? c.migliore : s.scelte[c.id];
    if (!r) return slotVassoio(i);
    const k = sc.risposte_gioco.findIndex((x) => x.id === r);
    conta[k] = (conta[k] || 0) + 1;
    return slotColonna(k, conta[k] - 1);
  });
}
export function righeColonna(kit, testo) { return kit.aCapoPx(testo, PX.testo, G.colonne.w - 12, { grassetto: true }); }
export function righeProdotto(kit, testo) { return kit.aCapoPx(testo, PX.testo, K_.prodotto_w, { grassetto: true }); }
export function righeTitoloCont(kit, testo, w) { return kit.aCapoPx(testo, PX.testo, w - 20, { grassetto: true }); }
/** Etichette fisse di ogni vista (per il disegno e per le prove dei bordi). */
export function geometriaEtichette(sc, vista, kit) {
  const E = sc.etichette;
  const out = [];
  const add = (id, x, y, testo, o = {}) => out.push({ id, x, y, testo, anchor: o.anchor || "start", px: o.px || PX.testo, grassetto: o.grassetto !== false });
  const titolo = { catena: E.titolo_catena, rimpallo: E.titolo_rimpallo, esplode: E.titolo_esplode, colpa: E.titolo_colpa, decidi: E.titolo_decidi }[vista];
  if (vista === "catena") {
    add("crm", K_.crm.x + 12, K_.crm.y + 22, E.dati_crm);
    sc.catena.agenti.forEach((a, i) => add(`ag_${a.id}`, cxAgente(i), K_.cy - 4, a.nome, { anchor: "middle", px: PX.nome }));
    [E.intatti, E.avvisi_breve].forEach((t, k) => righeTitoloCont(kit, t, K_.cont.w[k]).forEach((r, j) => add(`cont_${k}_${j}`, K_.cont.x[k] + 10, K_.cont.y + 22 + j * 18, r)));
  } else if (vista === "rimpallo") {
    add("titolo", VIEWBOX.w / 2, G.titolo_y, titolo, { anchor: "middle" });
    sc.rimpallo.nodi.forEach((nd) => { if (nd.id === "persona") add("persona", G.rimpallo.persona.cx, G.rimpallo.persona.cy + 5, nd.nome, { anchor: "middle", px: PX.nome }); else { const r = riquadroModo(nd.id === "vendite" ? "v" : "a"); add(nd.id, r.x + r.w / 2, r.y + r.h / 2 + 5, nd.nome, { anchor: "middle", px: PX.nome }); } });
    [E.passaggi_titolo, E.costo_mese_breve, sc.rimpallo.limite.etichetta].forEach((t, k) => add(`cont_${k}`, G.rimpallo.cont.x[k] + 10, G.rimpallo.cont.y + 22, t));
  } else if (vista === "esplode") {
    add("titolo", 12, G.titolo_y, titolo);
    [E.messaggi_titolo, E.costo_mese_breve, E.qualita_titolo].forEach((t, k) => add(`cont_${k}`, G.esplode.cont.x[k] + 10, G.esplode.cont.y + 22, t));
  } else if (vista === "colpa") {
    add("titolo", 12, G.titolo_y, titolo);
    sc.colpa.agenti.forEach((a, k) => add(`ag_${a.id}`, CP.nomi_x, CP.y0 + k * CP.dy + 5, a.nome));
    oreRegistro(sc).forEach((o, j) => add(`ora_${j}`, CP.x0 + j * CP.passo, CP.ore_y, o, { anchor: "middle", grassetto: false }));
  } else {
    add("titolo", VIEWBOX.w / 2, G.titolo_y, titolo, { anchor: "middle" });
    sc.risposte_gioco.forEach((r, k) => righeColonna(kit, r.breve).forEach((riga, j) => add(`col_${k}_${j}`, G.colonne.x0 + k * G.colonne.passo + G.colonne.w / 2, G.colonne.intestazione_y + j * 18, riga, { anchor: "middle" })));
    add("vassoio", 12, G.vassoio.titolo_y, E.casi_da_decidere);
  }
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

  const s = { vista: "catena", errore: false, passaggio: "riassunto", controlli: [], limite: 0, ruoli_chiari: false, agenti: 4, topologia: "tutti", traccia: false, sospettato: "", scelte: {}, verificato: false, comandi: ["avvia"] };
  let pieno = false, inCorsa = false, mostrati = Infinity;
  let nVisti = s.agenti; // nodi del grafo gia' in scena

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario ts-avvia", onclick: () => avvia() }, E.avvia);
  const interr = (testo, fn) => { const input = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => fn(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), input), input }; };
  const iErr = interr(E.errore, (v) => cambia({ errore: v }));
  zona.errore = iErr.nodo;
  const iCtrl = sc.catena.agenti.slice(0, -1).map((a, i) => interr(riempi(T.controllo_dopo, { nome: a.nome }), (v) => cambia({ controlli: v ? [...new Set([...s.controlli, i + 1])].sort() : s.controlli.filter((x) => x !== i + 1) })));
  zona.controlli = h("div", {}, ...iCtrl.map((x) => x.nodo));
  const bPass = {};
  zona.passaggio = h("div", {}, h("div", { class: "ts-nota" }, E.passaggio), h("div", { class: "ts-gruppo" }, ...PASSAGGI.map((p) => (bPass[p] = h("button", { class: "btn", type: "button", onclick: () => cambia({ passaggio: p }) }, E[`passaggio_${p}`])))));
  const cursore = (conf, chiave, formato) => {
    const v = h("b", {});
    const i = h("input", { type: "range", min: conf.min, max: conf.max, step: conf.passo, "aria-label": conf.etichetta });
    i.addEventListener("input", () => { v.textContent = formato(Number(i.value)); });
    i.addEventListener("change", () => cambia({ [chiave]: Number(i.value) }));
    return { nodo: h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, conf.etichetta), v), i), imposta: (x) => { i.value = String(x); v.textContent = formato(x); } };
  };
  const cLim = cursore(sc.rimpallo.limite, "limite", (x) => (x === 0 ? T.nessun_limite : String(x)));
  const cAg = cursore(sc.esplode.agenti, "agenti", (x) => String(x));
  zona.limite = cLim.nodo; zona.agenti = cAg.nodo;
  const iRuoli = interr(E.ruoli_chiari, (v) => cambia({ ruoli_chiari: v }));
  zona.ruoli = iRuoli.nodo;
  const bTopo = {};
  zona.topologia = h("div", {}, h("div", { class: "ts-nota" }, E.topologia), h("div", { class: "ts-gruppo" }, ...TOPOLOGIE.map((t) => (bTopo[t] = h("button", { class: "btn", type: "button", onclick: () => cambia({ topologia: t }) }, E[`topologia_${t}`])))));
  const iTraccia = interr(E.traccia, (v) => cambia({ traccia: v }));
  zona.traccia = iTraccia.nodo;
  const bSosp = {};
  zona.sospetta = h("div", {}, h("div", { class: "ts-nota" }, E.sospetta), h("div", { class: "ts-gruppo" }, ...sc.colpa.agenti.map((a) => (bSosp[a.id] = h("button", { class: "btn", type: "button", "aria-label": riempi(T.indica, { nome: a.nome }), onclick: () => sospetta(a.id) }, a.nome)))));
  const menu = {};
  zona.decidi = h("div", {}, ...sc.casi.map((c, i) => {
    const sel = h("select", { "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) }, h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    menu[c.id] = sel;
    return h("label", { class: "ts-caso" }, h("span", {}, riempi(T.scegli_caso, { n: i + 1, testo: c.testo })), sel);
  }), h("button", { class: "btn btn-primario ts-avvia", onclick: () => controlla() }, E.controlla));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, zona.errore, zona.passaggio, zona.controlli, zona.limite, zona.ruoli, zona.agenti, zona.topologia, zona.traccia, zona.sospetta, zona.decidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  const titoloVista = (g, testo, centro = false) => g.append(tx({ x: centro ? VIEWBOX.w / 2 : 12, y: G.titolo_y, "text-anchor": centro ? "middle" : "start", "font-size": PX.testo, "font-weight": 800, fill: C("tenue"), "letter-spacing": "0.5" }, testo));
  const tessera = (g, x, y, w, hh, titolo, ruolo) => {
    g.append(s_("rect", { x, y, width: w, height: hh, rx: 12, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2 }));
    const righe = righeTitoloCont(kit, titolo, w);
    righe.forEach((r, j) => g.append(tx({ x: x + 10, y: y + 22 + j * 18, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, r)));
    const val = tx({ x: x + 10, y: y + hh - 16, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
    g.append(val);
    return val;
  };
  // --- catena
  V.cat = s_("g", {});
  (function () {
    const g = V.cat, K = sc.catena, Q = K_.crm;
    g.append(s_("rect", { x: Q.x, y: Q.y, width: Q.w, height: Q.h, rx: 12, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }));
    g.append(tx({ x: Q.x + 12, y: Q.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, E.dati_crm));
    K.fatti.forEach((f, j) => {
      const y = Q.riga0 + j * Q.passo;
      g.append(s_("rect", { x: Q.x + 12, y: y - 11, width: 12, height: 12, rx: 3, fill: C("dato", "testo") }));
      g.append(tx({ x: Q.x + 32, y, "font-size": PX.testo, fill: C("inchiostro") }, `${f.etichetta}: ${f.valore}`));
    });
    V.catCont = [E.intatti, E.avvisi_breve].map((t, k) => tessera(g, K_.cont.x[k], K_.cont.y, K_.cont.w[k], K_.cont.h, t, k ? "avviso" : "ok"));
    // binario fra gli agenti
    g.append(s_("line", { x1: cxAgente(0), x2: cxAgente(K.agenti.length - 1), y1: K_.cy, y2: K_.cy, stroke: C("linea"), "stroke-width": 3 }));
    V.scudi = K.agenti.slice(0, -1).map((a, i) => {
      const sg = s_("g", { opacity: 0 });
      sg.append(s_("circle", { r: 14, fill: C("ok", "testo"), stroke: C("carta"), "stroke-width": 2 }));
      const ic = s_("g", { color: C("carta") }); ic.innerHTML = ICONA_SCUDO; sg.append(ic);
      R.posiziona(sg, { x: xControllo(i + 1), y: K_.cy });
      g.append(sg);
      return sg;
    });
    V.catAg = K.agenti.map((a, i) => {
      const r = riquadroCatena(i);
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
      const gg = s_("g", {}, box, tx({ x: r.x + r.w / 2, y: K_.cy - 4, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, a.nome));
      const qw = K.fatti.length * K_.quad + (K.fatti.length - 1) * K_.quad_gap;
      const quad = K.fatti.map((f, j) => { const q = s_("rect", { x: r.x + r.w / 2 - qw / 2 + j * (K_.quad + K_.quad_gap), y: K_.cy + 8, width: K_.quad, height: K_.quad, rx: 3, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 1.5 }); gg.append(q); return q; });
      const prod = s_("g", {});
      g.append(gg, prod);
      return { g: gg, box, quad, prod };
    });
    V.foglio = s_("g", { opacity: 0 });
    V.foglioCarta = s_("rect", { x: -12, y: -15, width: 24, height: 30, rx: 3, fill: C("carta"), stroke: C("dato", "testo"), "stroke-width": 2 });
    V.foglio.append(V.foglioCarta, s_("path", { d: "M-7,-7 h14 M-7,-1 h14 M-7,5 h9", stroke: C("dato", "testo"), "stroke-width": 2 }));
    V.macchia = s_("circle", { cx: 6, cy: 6, r: 7, fill: C("errore"), opacity: 0 });
    V.foglio.append(V.macchia);
    R.posiziona(V.foglio, { x: K_.crm.x + K_.crm.w / 2, y: K_.crm.y + K_.crm.h });
    g.append(V.foglio);
    V.catStato = tx({ x: 12, y: K_.stato_y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    g.append(V.catStato);
    kit.aCapoPx(E.regola, PX.testo, VIEWBOX.w - 24).slice(0, 2).forEach((r, j) => g.append(tx({ x: 12, y: K_.regola_y + j * 19, "font-size": PX.testo, fill: C("tenue") }, r)));
  })();
  cam.append(V.cat);
  // --- rimpallo
  V.rim = s_("g", {});
  (function () {
    const g = V.rim, P = G.rimpallo, Rp = sc.rimpallo;
    titoloVista(g, E.titolo_rimpallo, true);
    const B = P.bolla;
    g.append(s_("rect", { x: B.x, y: B.y + 6, width: B.w, height: B.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }));
    kit.aCapoPx(Rp.richiesta, PX.testo, B.w - 24).slice(0, 2).forEach((r, j) => g.append(tx({ x: B.x + 12, y: B.y + 28 + j * 19, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, r)));
    V.trRim = { vendite: kit.tracciato(arcoRimpallo("vendite")), assistenza: kit.tracciato(arcoRimpallo("assistenza")) };
    V.pathRim = {};
    for (const k of ["vendite", "assistenza"]) { V.pathRim[k] = s_("path", { d: V.trRim[k].d, fill: "none", stroke: C("linea"), "stroke-width": 3 }); g.append(V.pathRim[k]); }
    V.trPers = { vendite: kit.tracciato(versoPersona("vendite")), assistenza: kit.tracciato(versoPersona("assistenza")) };
    V.rimNodi = {};
    for (const nd of Rp.nodi) {
      const r = nd.id === "persona" ? { x: P.persona.cx - P.persona.w / 2, y: P.persona.cy - P.persona.h / 2, w: P.persona.w, h: P.persona.h } : riquadroModo(nd.id === "vendite" ? "v" : "a");
      const ruolo = nd.id === "persona" ? "avviso" : "agente";
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2.5, "stroke-dasharray": nd.id === "persona" ? "6 4" : null });
      const gg = s_("g", {}, box, tx({ x: r.x + r.w / 2, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C(ruolo, "testo") }, nd.nome));
      g.append(gg);
      V.rimNodi[nd.id] = { g: gg, box };
    }
    V.rimStato = tx({ x: 12, y: P.stato_y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    g.append(V.rimStato);
    V.rimCont = [E.passaggi_titolo, E.costo_mese_breve, Rp.limite.etichetta].map((t, k) => tessera(g, P.cont.x[k], P.cont.y, P.cont.w[k], P.cont.h, t, k === 2 ? "ragiona" : k ? "errore" : "azione"));
  })();
  cam.append(V.rim);
  // --- esplode
  V.esp = s_("g", {});
  (function () {
    const g = V.esp, X = G.esplode;
    titoloVista(g, E.titolo_esplode);
    V.espArchi = s_("g", {});
    V.espNodi = s_("g", {});
    V.espMsg = s_("g", {});
    g.append(V.espArchi, V.espMsg, V.espNodi);
    V.espCont = [E.messaggi_titolo, E.costo_mese_breve, E.qualita_titolo].map((t, k) => tessera(g, X.cont.x[k], X.cont.y, X.cont.w[k], X.cont.h, t, k === 2 ? "ok" : k ? "errore" : "azione"));
    const q = X.cont;
    g.append(s_("rect", { x: q.x[2] + 90, y: q.y + q.h - 28, width: q.w[2] - 100, height: 10, rx: 5, fill: C("neutro", "chiaro") }));
    V.espBarra = s_("rect", { x: q.x[2] + 90, y: q.y + q.h - 28, width: 0, height: 10, rx: 5, fill: C("ok") });
    g.append(V.espBarra);
  })();
  cam.append(V.esp);
  // --- colpa
  V.col = s_("g", {});
  (function () {
    const g = V.col, Cp = sc.colpa;
    titoloVista(g, E.titolo_colpa);
    const ore = oreRegistro(sc);
    ore.forEach((o, j) => g.append(tx({ x: CP.x0 + j * CP.passo, y: CP.ore_y, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, o)));
    V.corsie = Cp.agenti.map((a, k) => {
      const y = CP.y0 + k * CP.dy;
      const fascia = s_("rect", { x: 8, y: y - 20, width: VIEWBOX.w - 16, height: 40, rx: 10, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 });
      const nome = tx({ x: CP.nomi_x + 4, y: y + 5, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, a.nome);
      g.append(fascia, nome);
      return { fascia, nome };
    });
    V.percorso = s_("path", { d: "", fill: "none", stroke: C("identita_3"), "stroke-width": 3, opacity: 0 });
    g.append(V.percorso);
    V.punti = Cp.eventi.map((ev) => {
      const p = posEvento(sc, ev);
      const gg = s_("g", {});
      const disco = s_("circle", { cx: p.x, cy: p.y, r: CP.punto_r, class: "ka-bordo-fuoco", fill: C("neutro"), stroke: C("carta"), "stroke-width": 2 });
      gg.append(disco);
      R.cliccabile(gg, riempi(T.apri_evento, { ora: ev.ora, nome: Cp.agenti.find((a) => a.id === ev.agente).nome }), () => mostraEvento(ev));
      g.append(gg);
      return { g: gg, disco, ev };
    });
    const Dd = CP.dettaglio;
    g.append(s_("rect", { x: Dd.x, y: Dd.y, width: Dd.w, height: Dd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }));
    V.dettaglio = s_("g", {});
    g.append(V.dettaglio);
    V.colStato = tx({ x: 12, y: CP.stato_y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    g.append(V.colStato);
    V.legenda = s_("g", {});
    RICHIESTE.forEach((r, j) => { const x = 12 + j * 150; V.legenda.append(s_("circle", { cx: x + 8, cy: CP.legenda_y - 5, r: 7, fill: C(`identita_${j + 1}`) }), tx({ x: x + 22, y: CP.legenda_y, "font-size": PX.testo, "font-weight": 700, fill: C(`identita_${j + 1}`, "testo") }, r)); });
    g.append(V.legenda);
  })();
  cam.append(V.col);
  // --- decidi
  V.dec = s_("g", {});
  (function () {
    const g = V.dec, Q = G.colonne;
    titoloVista(g, E.titolo_decidi, true);
    sc.risposte_gioco.forEach((r, k) => {
      const x = Q.x0 + k * Q.passo;
      g.append(s_("rect", { x, y: Q.y, width: Q.w, height: Q.h, rx: 12, fill: C("carta"), stroke: C("ragiona"), "stroke-width": 2 }));
      righeColonna(kit, r.breve).forEach((riga, j) => g.append(tx({ x: x + Q.w / 2, y: Q.intestazione_y + j * 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("ragiona", "testo") }, riga)));
    });
    g.append(tx({ x: 12, y: G.vassoio.titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.casi_da_decidere));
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
  V.viaggi = s_("g", {});
  cam.append(V.viaggi);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const ruoloFatto = { giusto: ["dato", "testo"], corretto: ["ok", "testo"], errato: ["errore", "testo"], perso: ["neutro", "chiaro"] };
  function quadratini(i, ricevuti) {
    sc.catena.fatti.forEach((f, j) => {
      const q = V.catAg[i].quad[j];
      const st = ricevuti ? ricevuti[f.id] : null;
      q.setAttribute("fill", st ? C(...ruoloFatto[st]) : C("neutro", "chiaro"));
      q.setAttribute("stroke", st === "errato" ? C("errore") : st === "perso" ? C("neutro") : st ? C("carta") : C("neutro"));
      q.setAttribute("stroke-dasharray", st === "perso" ? "2 2" : "");
    });
  }
  function prodotto(i, a) {
    const v = V.catAg[i];
    v.prod.replaceChildren();
    v.box.setAttribute("stroke", a ? C(a.macchiato ? "errore" : a.mancano ? "avviso" : "ok") : C("agente"));
    v.box.setAttribute("fill", a && a.macchiato ? C("errore", "chiaro") : C("carta"));
    if (!a) return;
    const ruolo = a.macchiato ? "errore" : a.mancano ? "avviso" : "ok";
    v.prod.append(tx({ x: cxAgente(i), y: K_.prodotto_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, righeProdotto(kit, a.prodotto)));
  }
  function disegnaCatena(finito) {
    const c = catena(sc, s);
    c.agenti.forEach((a, i) => { quadratini(i, finito ? a.ricevuti : null); prodotto(i, finito ? a : null); });
    V.scudi.forEach((sg, i) => sg.style.setProperty("opacity", s.controlli.includes(i + 1) ? "1" : "0"));
    V.catCont[0].textContent = riempi(T.intatti_breve, { n: finito ? c.intatti : 0, totale: c.totale });
    V.catCont[1].textContent = String(finito ? c.avvisi : 0);
    V.catStato.textContent = finito ? (c.ok ? T.riga_pulito : riempi(T.riga_macchia, { nome: c.agenti.filter((a) => a.macchiato || a.mancano).at(-1).nome })) : " ";
    V.foglio.style.setProperty("opacity", "0");
    V.foglioCarta.setAttribute("stroke", C("dato", "testo"));
    V.foglioCarta.setAttribute("rx", s.passaggio === "scheda" ? "1" : "6");
  }
  function disegnaRimpallo(finito) {
    const r = rimpallo(sc, s);
    V.rimCont[0].textContent = String(finito ? r.passaggi : 0);
    V.rimCont[1].textContent = riempi(T.euro_mese, { n: finito ? r.costo_mese : 0 });
    V.rimCont[2].textContent = s.limite === 0 ? T.nessun_limite : String(s.limite);
    V.rimNodi.persona.g.style.setProperty("opacity", finito && r.fine === "persona" ? "1" : "0.35");
    V.rimStato.textContent = finito ? T[{ infinito: "riga_infinito", persona: "riga_persona", risolto: "riga_risolto" }[r.fine]] : " ";
    for (const k of ["vendite", "assistenza"]) V.pathRim[k].style.setProperty("stroke", C("linea"));
  }
  function disegnaGrafo(n, finito) {
    const X = G.esplode;
    V.espArchi.replaceChildren(); V.espNodi.replaceChildren(); V.espMsg.replaceChildren();
    V.archiEl = archiGrafo(n, s.topologia).map(([i, j]) => { const a = posNodo(i, n), b = posNodo(j, n); const l = s_("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: C("linea"), "stroke-width": 2 }); V.espArchi.append(l); return { l, i, j }; });
    V.nodiEl = Array.from({ length: n }, (_, k) => {
      const p = posNodo(k, n), e = etichettaNodo(k, n);
      const gg = s_("g", {});
      gg.append(s_("circle", { cx: p.x, cy: p.y, r: X.nodo_r, fill: C(k === 0 && s.topologia === "coordinatore" ? "ragiona" : "agente", "testo"), stroke: C("carta"), "stroke-width": 2 }));
      gg.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, sc.esplode.nomi[k]));
      V.espNodi.append(gg);
      return gg;
    });
    const x = esplode(sc, { ...s, agenti: n });
    V.espCont[0].textContent = String(finito ? x.messaggi : 0);
    V.espCont[1].textContent = riempi(T.euro_mese, { n: finito ? x.costo_mese : 0 });
    V.espCont[2].textContent = riempi(T.qualita_breve, { n: finito ? x.qualita : 0 });
    V.espBarra.setAttribute("width", String(finito ? ((X.cont.w[2] - 100) * x.qualita) / 100 : 0));
    nVisti = n;
  }
  function disegnaColpa(finito) {
    const Cp = sc.colpa;
    V.punti.forEach((p, i) => {
      const traccia = s.traccia && finito;
      const j = RICHIESTE.indexOf(p.ev.req);
      const fuoco = !traccia || p.ev.req === Cp.richiesta;
      const errato = traccia && p.ev.req === Cp.richiesta && (p.ev.agente === Cp.colpevole || p.ev.agente === "report");
      p.disco.setAttribute("fill", traccia ? C(errato ? "errore" : `identita_${j + 1}`, errato ? "testo" : "tinta") : C("neutro"));
      p.g.style.setProperty("opacity", finito ? (fuoco ? "1" : "0.35") : "0");
    });
    const pts = Cp.eventi.filter((e) => e.req === Cp.richiesta).map((e) => posEvento(sc, e));
    V.percorso.setAttribute("d", pts.map((p, k) => `${k ? "L" : "M"}${p.x},${p.y}`).join(" "));
    V.percorso.style.setProperty("opacity", s.traccia && finito ? "1" : "0");
    V.legenda.style.setProperty("opacity", s.traccia ? "1" : "0");
    V.corsie.forEach((c, k) => { const sosp = Cp.agenti[k].id === s.sospettato; c.fascia.setAttribute("stroke", sosp ? C("avviso") : C("linea")); c.fascia.setAttribute("stroke-width", sosp ? "3" : "1.5"); });
    const Dd = CP.dettaglio;
    V.dettaglio.replaceChildren(tx({ x: Dd.x + 12, y: Dd.y + 32, "font-size": PX.testo, fill: C("tenue") }, T.clicca_punto));
    const v = colpa(sc, s);
    V.colStato.textContent = finito ? (v ? riempi(T.riga_colpevole, { nome: v.nome }) : s.traccia ? riempi(T.riga_traccia, { req: Cp.richiesta }) : plurale(T, "registro_mescolato", Cp.eventi.length)) : " ";
  }
  function mostraEvento(ev) {
    if (s.vista !== "colpa" || !pieno) return;
    const Cp = sc.colpa, Dd = CP.dettaglio;
    const nome = Cp.agenti.find((a) => a.id === ev.agente).nome;
    const testo = `${riempi(T.riga_registro, { ora: ev.ora, nome })}${s.traccia ? ` · ${ev.req}` : ""}: ${ev.testo}`;
    V.dettaglio.replaceChildren(tx({ x: Dd.x + 12, y: Dd.y + 22, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(testo, PX.testo, Dd.w - 24).slice(0, 2)));
    const p = V.punti.find((x) => x.ev === ev);
    return R.pulsa(p.g, { scala: 1.3 });
  }
  function aggiornaComandi() {
    const vis = new Set(s.vista === "decidi" ? ["decidi"] : s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    iErr.input.checked = s.errore;
    iCtrl.forEach((x, i) => { x.input.checked = s.controlli.includes(i + 1); });
    for (const [k, b] of Object.entries(bPass)) b.setAttribute("aria-pressed", String(s.passaggio === k));
    cLim.imposta(s.limite); cAg.imposta(s.agenti);
    iRuoli.input.checked = s.ruoli_chiari;
    for (const [k, b] of Object.entries(bTopo)) b.setAttribute("aria-pressed", String(s.topologia === k));
    iTraccia.input.checked = s.traccia;
    for (const [k, b] of Object.entries(bSosp)) { b.setAttribute("aria-pressed", String(s.sospettato === k)); b.disabled = !pieno; }
    for (const [id, sel] of Object.entries(menu)) sel.value = s.scelte[id] || "";
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, s.vista === "decidi" ? E.titolo_decidi : E.titolo_destra)];
    const scheda = (testo, classe) => h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, testo));
    if (s.vista === "decidi") {
      const v = s.verificato ? verifica(sc, s) : null;
      const tutto = !!v && mostrati >= v.totali;
      figli.push(scheda(tutto ? v.sintesi : E.nota_decidi, tutto ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"));
      if (v) figli.push(h("div", { class: "ts-righe" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `ts-riga ${r.esito}` }, r.testo))));
    } else if (!pieno) figli.push(scheda(inCorsa ? E.in_corso : E.in_attesa, "neutro"));
    else if (s.vista === "catena") {
      const c = catena(sc, s);
      figli.push(scheda(c.esito, c.ok ? "ok" : "avviso"), h("p", {}, riempi(T.fatti_intatti, { n: c.intatti, totale: c.totale })), h("p", {}, riempi(T.avvisi, { n: c.avvisi })));
      for (const a of c.agenti) if (a.controllo && a.controllo.sporco) figli.push(h("p", {}, riempi(T.avviso_controllo, { nome: a.nome })));
      figli.push(h("p", { class: "ts-nota" }, E.regola));
    } else if (s.vista === "rimpallo") {
      const r = rimpallo(sc, s);
      figli.push(scheda(T[{ infinito: "esito_infinito", persona: "esito_persona", risolto: "esito_risolto" }[r.fine]], r.fine === "risolto" ? "ok" : "avviso"));
      figli.push(h("p", {}, r.fine === "infinito" ? riempi(T.passaggi_infiniti, { n: r.passaggi }) : riempi(T.passaggi, { n: r.passaggi })));
      if (s.ruoli_chiari) figli.push(h("p", {}, sc.rimpallo.battute.ruoli));
    } else if (s.vista === "esplode") {
      const x = esplode(sc, s);
      figli.push(scheda(T[x.consiglio], x.consiglio === "consiglio_esplode_ok" ? "ok" : "avviso"), h("p", {}, riempi(T.messaggi_compito, { n: x.messaggi })), h("p", {}, riempi(T.qualita, { n: x.qualita })));
    } else if (s.vista === "colpa") {
      const v = colpa(sc, s);
      figli.push(scheda(v ? v.testo : E.nota_colpa, v ? (v.esito === "giusto" ? "ok" : "avviso") : "neutro"));
      figli.push(h("p", {}, s.traccia ? riempi(T.registro_tracciato, { req: sc.colpa.richiesta }) : plurale(T, "registro_mescolato", sc.colpa.eventi.length)));
    }
    figli.push(h("p", { class: "ts-nota" }, T.nota_fonti));
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    inCorsa = false;
    V.viaggi.replaceChildren();
    for (const [k, el] of [["catena", V.cat], ["rimpallo", V.rim], ["esplode", V.esp], ["colpa", V.col], ["decidi", V.dec]]) el.style.setProperty("display", s.vista === k ? "inline" : "none");
    if (s.vista === "catena") disegnaCatena(pieno);
    if (s.vista === "rimpallo") disegnaRimpallo(pieno);
    if (s.vista === "esplode") disegnaGrafo(s.agenti, pieno);
    if (s.vista === "colpa") disegnaColpa(pieno);
    if (s.vista === "decidi") disegnaGettoni(s.verificato && mostrati >= sc.casi.length);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  async function corsaCatena() {
    const c = catena(sc, s);
    const K = sc.catena;
    const pos = (i) => ({ x: cxAgente(i), y: K_.cy - K_.h / 2 - 22 });
    V.foglio.style.setProperty("opacity", "1");
    R.posiziona(V.foglio, { x: K_.crm.x + K_.crm.w / 2, y: K_.crm.y + K_.crm.h });
    // dalla scheda del CRM alla Qualifica
    if (!(await R.viaggia(V.foglio, kit.tracciato([{ linea: [{ x: K_.crm.x + K_.crm.w / 2, y: K_.crm.y + K_.crm.h }, pos(0)] }]), { durata: TM.ms_passo }))) return false;
    for (let i = 0; i < K.agenti.length; i++) {
      const a = c.agenti[i];
      if (i > 0) {
        const p = c.passaggi[i - 1];
        const n = Object.values(p.dopo).filter((v) => v !== "perso").length;
        V.catStato.textContent = riempi(T.riga_passa, { da: K.agenti[i - 1].nome, a: K.agenti[i].nome, fatti: plurale(T, "fatti_n", n, { tot: K.fatti.length }) });
        const prec = c.agenti[i - 1];
        const meta = prec.controllo ? { x: xControllo(i), y: pos(i).y } : null;
        if (meta) {
          if (!(await R.viaggia(V.foglio, kit.tracciato([{ linea: [pos(i - 1), meta] }]), { durata: TM.ms_passo / 2 }))) return false;
          V.catStato.textContent = riempi(T.riga_controllo, { nome: K.agenti[i - 1].nome });
          if (!(await R.pulsa(V.scudi[i - 1], { scala: 1.35 }))) return false;
          V.macchia.style.setProperty("opacity", "0");
          V.foglioCarta.setAttribute("stroke", C("ok", "testo"));
          if (!(await R.viaggia(V.foglio, kit.tracciato([{ linea: [meta, pos(i)] }]), { durata: TM.ms_passo / 2 }))) return false;
        } else if (!(await R.viaggia(V.foglio, kit.tracciato([{ linea: [pos(i - 1), pos(i)] }]), { durata: TM.ms_passo }))) return false;
      }
      // l'agente riceve: i quadratini si accendono (o restano spenti), il prodotto compare
      if (a.ricevuti.paese === "errato") { V.macchia.style.setProperty("opacity", "1"); V.foglioCarta.setAttribute("stroke", C("errore")); }
      quadratini(i, a.ricevuti);
      prodotto(i, a);
      const ok = a.macchiato || a.mancano ? await R.scuoti(V.catAg[i].g) : await R.pulsa(V.catAg[i].g, { scala: 1.05 });
      if (!ok) return false;
      V.catCont[0].textContent = riempi(T.intatti_breve, { n: Object.values(a.ricevuti).filter((v) => v === "giusto" || v === "corretto").length, totale: c.totale });
      V.catCont[1].textContent = String(c.agenti.slice(0, i).filter((x) => x.controllo && x.controllo.sporco).length);
    }
    V.catCont[1].textContent = String(c.avvisi);
    V.catStato.textContent = c.ok ? T.riga_pulito : riempi(T.riga_macchia, { nome: c.agenti.filter((a) => a.macchiato || a.mancano).at(-1).nome });
    return R.anima(V.foglio, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media });
  }
  async function corsaRimpallo() {
    const r = rimpallo(sc, s);
    const Rp = sc.rimpallo;
    const carta = s_("g", {});
    carta.append(s_("rect", { x: -11, y: -8, width: 22, height: 16, rx: 3, fill: C("azione"), stroke: C("carta"), "stroke-width": 1.5 }));
    V.viaggi.append(carta);
    R.posiziona(carta, V.trRim.vendite.inizio);
    for (let k = 0; k < r.seq.length; k++) {
      const p = r.seq[k];
      V.rimStato.textContent = s.ruoli_chiari ? T.riga_ruoli : Rp.battute[p.da];
      const durata = Math.max(TM.ms_rimpallo_min, TM.ms_rimpallo * 0.88 ** k);
      V.pathRim[p.da].style.setProperty("stroke", C("azione"));
      const ok = await R.viaggia(carta, V.trRim[p.da], { durata });
      V.pathRim[p.da].style.setProperty("stroke", C("linea"));
      if (!ok) return false;
      V.rimCont[0].textContent = String(k + 1);
      V.rimCont[1].textContent = riempi(T.euro_mese, { n: costoChiamate(sc, k + 2) });
      R.pulsa(V.rimNodi[p.a].g, { scala: 1.04, durata: Math.min(D.media, durata) });
    }
    if (r.fine === "persona") {
      V.rimStato.textContent = T.riga_persona;
      V.rimNodi.persona.g.style.setProperty("opacity", "1");
      if (!(await R.viaggia(carta, V.trPers[r.ultimo], { durata: TM.ms_passo }))) return false;
      if (!(await R.pulsa(V.rimNodi.persona.g, { scala: 1.08 }))) return false;
    } else if (r.fine === "infinito") {
      V.rimStato.textContent = T.riga_infinito;
      if (!(await R.scuoti(V.rimCont[0]))) return false;
    } else {
      V.rimStato.textContent = T.riga_risolto;
      if (!(await R.pulsa(V.rimNodi[r.ultimo].g, { scala: 1.1 }))) return false;
    }
    carta.remove();
    return true;
  }
  async function corsaEsplode(daN) {
    const n = s.agenti;
    const x = esplode(sc, s);
    disegnaGrafo(n, false);
    // i nodi nuovi entrano, i cavi si disegnano
    const lavori = V.nodiEl.map((gg, k) => (k >= daN ? R.anima(gg, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media, ritardo: (k - daN) * 80 }) : Promise.resolve(true)));
    lavori.push(...V.archiEl.map((a) => R.anima(a.l, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media })));
    if (!(await Promise.all(lavori)).every(Boolean)) return false;
    V.espCont[0].textContent = "0";
    // un giro di messaggi: ogni cavo in entrambi i versi, scaglionati; il contatore conta
    let m = 0;
    const msg = [];
    V.archiEl.forEach((a, idx) => {
      for (const [p, q] of [[a.i, a.j], [a.j, a.i]]) {
        const P = posNodo(p, n), Q = posNodo(q, n);
        const dot = s_("circle", { r: 4, fill: C("azione"), opacity: 0 });
        V.espMsg.append(dot);
        msg.push((async () => {
          if (!(await R.attendi(idx * 40))) return false;
          dot.style.setProperty("opacity", "1");
          const ok = await R.viaggia(dot, kit.tracciato([{ linea: [P, Q] }]), { durata: TM.ms_messaggio });
          dot.remove();
          if (ok) { m += 1; V.espCont[0].textContent = String(m); }
          return ok;
        })());
      }
    });
    if (!(await Promise.all(msg)).every(Boolean)) return false;
    const X = G.esplode;
    const ok = await Promise.all([
      R.contatore(V.espCont[1], 0, x.costo_mese, { durata: D.lunga, formatta: (v) => riempi(T.euro_mese, { n: v }) }),
      R.contatore(V.espCont[2], 0, x.qualita, { durata: D.lunga, formatta: (v) => riempi(T.qualita_breve, { n: v }) }),
      R.trasforma(V.espBarra, { width: `${((X.cont.w[2] - 100) * x.qualita) / 100}px` }, { durata: D.lunga }),
    ]);
    V.espCont[0].textContent = String(x.messaggi);
    V.espBarra.setAttribute("width", String(((X.cont.w[2] - 100) * x.qualita) / 100));
    V.espBarra.style.removeProperty("width");
    return ok.every(Boolean);
  }
  async function corsaColpa() {
    const Cp = sc.colpa;
    V.punti.forEach((p) => p.g.style.setProperty("opacity", "0"));
    for (let i = 0; i < V.punti.length; i++) {
      const p = V.punti[i];
      const nome = Cp.agenti.find((a) => a.id === p.ev.agente).nome;
      V.colStato.textContent = riempi(T.riga_registro, { ora: p.ev.ora, nome });
      const traccia = s.traccia;
      const j = RICHIESTE.indexOf(p.ev.req);
      const errato = traccia && p.ev.req === Cp.richiesta && (p.ev.agente === Cp.colpevole || p.ev.agente === "report");
      p.disco.setAttribute("fill", traccia ? C(errato ? "errore" : `identita_${j + 1}`, errato ? "testo" : "tinta") : C("neutro"));
      p.g.style.setProperty("opacity", "1");
      if (!(await R.anima(p.g, [{ opacity: 0, transform: "translate(0px, -16px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: TM.ms_riga, curva: kit.CURVE.rimbalzo }))) return false;
    }
    if (s.traccia) {
      V.colStato.textContent = riempi(T.riga_traccia, { req: Cp.richiesta });
      const pts = Cp.eventi.filter((e) => e.req === Cp.richiesta).map((e) => posEvento(sc, e));
      const tr = kit.tracciato(pts.slice(1).map((p, k) => ({ linea: [pts[k], p] })));
      V.percorso.setAttribute("d", tr.d);
      V.percorso.style.setProperty("opacity", "1");
      if (!(await R.traccia(V.percorso, tr.lunghezza, { durata: D.lunga }))) return false;
      if (!(await R.evidenzia(V.punti.filter((p) => p.ev.req === Cp.richiesta).map((p) => p.g), V.punti.map((p) => p.g)))) return false;
      const colp = V.punti.find((p) => p.ev.req === Cp.richiesta && p.ev.agente === Cp.colpevole);
      if (!(await R.pulsa(colp.g, { scala: 1.5 }))) return false;
    } else V.colStato.textContent = plurale(T, "registro_mescolato", Cp.eventi.length);
    return true;
  }
  async function avvia() {
    if (s.vista === "decidi") return false;
    R.annulla();
    const daN = s.vista === "esplode" && pieno ? nVisti : s.vista === "esplode" ? Math.min(nVisti, s.agenti) : 0;
    pieno = false;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    let ok;
    if (s.vista === "catena") ok = await corsaCatena();
    else if (s.vista === "rimpallo") ok = await corsaRimpallo();
    else if (s.vista === "esplode") ok = await corsaEsplode(daN);
    else ok = await corsaColpa();
    if (!ok) return false;
    inCorsa = false;
    pieno = true;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }
  function sospetta(id) {
    if (!pieno || s.vista !== "colpa") return Promise.resolve(false);
    R.annulla();
    s.sospettato = id;
    disegnaColpa(true);
    aggiornaComandi();
    disegnaDestra();
    const k = sc.colpa.agenti.findIndex((a) => a.id === id);
    const v = colpa(sc, s);
    return v.esito === "giusto" ? R.pulsa(V.corsie[k].nome, { scala: 1.12 }) : R.scuoti(V.corsie[k].nome);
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
    if (!PASSAGGI.includes(nuovo.passaggio) || !TOPOLOGIE.includes(nuovo.topologia)) throw new Error("stato_animazione: passaggio o topologia non validi");
    if (!Array.isArray(nuovo.controlli) || nuovo.controlli.some((k) => !(k >= 1 && k < sc.catena.agenti.length))) throw new Error("stato_animazione: controlli non validi");
    if (!(nuovo.limite >= sc.rimpallo.limite.min && nuovo.limite <= sc.rimpallo.limite.max)) throw new Error("stato_animazione: limite fuori dai limiti");
    if (!(nuovo.agenti >= sc.esplode.agenti.min && nuovo.agenti <= sc.esplode.agenti.max)) throw new Error("stato_animazione: agenti fuori dai limiti");
    for (const k of ["errore", "ruoli_chiari", "traccia", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} deve essere booleano`);
    if (nuovo.sospettato && !sc.colpa.agenti.some((a) => a.id === nuovo.sospettato)) throw new Error("stato_animazione: sospettato sconosciuto");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const id of Object.keys(nuovo.scelte || {})) if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) }, comandi: [...nuovo.comandi], controlli: [...nuovo.controlli] });
    pieno = false;
    mostrati = Infinity;
    nVisti = s.agenti;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, catena: () => catena(sc, s), rimpallo: () => rimpallo(sc, s), esplode: () => esplode(sc, s), colpa: () => colpa(sc, s), verifica: () => verifica(sc, s), regia: R, avvia, controlla },
  };
}
