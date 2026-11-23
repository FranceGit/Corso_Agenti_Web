// Lezione interattiva P6.1 "Perche' piu' agenti: la specializzazione", con il kit delle animazioni (contesto.kit,
// carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Al centro l'agente CRM, a destra e a sinistra i suoi 16 strumenti
// (cartellini). «Avvia»: 20 richieste partono dall'agente come buste e viaggiano sul cavo fino allo strumento scelto;
// giusto = segno verde e contatore che sale, sbagliato = segno rosso e cartellino che trema. Gli strumenti sovrapposti
// hanno nomi simili (arancione) e attirano le scelte sbagliate; «Chiarisci i nomi» li trasforma in nomi distinti
// (verde); le condizioni se/allora allungano la colonna delle istruzioni. «Squadra»: l'agente si divide in quattro
// specialisti che volano al loro posto, ognuno con i suoi 4 strumenti; il pianificatore manda i messaggi di
// coordinamento sulla rotaia di sinistra. In basso quattro contatori per richiesta. Clic su uno specialista: la sua
// scheda in primo piano. «Decidi tu»: cinque gettoni da mandare in una delle tre colonne. Testi e numeri dallo scenario.

const COMPONENTE = "uno_o_tanti";
const VISTE = ["uno", "squadra", "decidi"];
const COMANDI = ["avvia", "sovrapposti", "condizioni", "chiarisci", "vista", "decidi"];
const PX = { testo: 14, nome: 15, numero: 26, mono: 14 };
const SEGNO = { ok: "M-5,0 L-1.5,3.5 L5,-3.5", no: "M-4,-4 L4,4 M4,-4 L-4,4" };
const ICONA_AGENTE = '<rect x="-7" y="-5" width="14" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="-2.5" cy="0" r="1.6" fill="currentColor"/><circle cx="2.5" cy="0" r="1.6" fill="currentColor"/><path d="M0,-5 v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';

export const VIEWBOX = { w: 600, h: 420 };
export const GEO = {
  titolo_y: 22,
  chip: { x: [8, 404], w: 188, y0: 34, dy: 30, h: 24 },
  grande: { cx: 300, cy: 96, r: 34, nome_y: 150, istr_y: 178, righe_y0: 188, righe_dy: 5, righe_x: [240, 360] },
  piccolo: { cx: 300, cy0: 54, dy: 60, r: 13, nome_dy: 30 },
  rotaia_x: 236,
  stato_y: 290,
  contatori: { y: 300, h: 112, w: 140, passo: 148, x0: 8 },
  colonne: { x0: 8, passo: 196, w: 188, y: 34, h: 236, intestazione_y: 58, slot_y: 120, slot_dx: 40, slot_dy: 46 },
  vassoio: { titolo_y: 316, y: 362, x0: 140, passo: 80 },
  gettone_r: 18,
};
const G = GEO;

const STILE = `
.lz-${COMPONENTE} .uo-gruppo { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .uo-gruppo .btn { justify-content: center; }
.lz-${COMPONENTE} .uo-gruppo .btn[aria-pressed="true"] { background: var(--ka-agente-testo); color: var(--ka-carta); border-color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .uo-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .uo-caso { display: grid; gap: 4px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .uo-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .uo-righe { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .uo-riga { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .uo-riga.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .uo-riga.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .uo-riga.sbagliato, .lz-${COMPONENTE} .uo-riga.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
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

/** Indici (nella griglia) degli strumenti con il nome simile: i primi `sovrapposti` dell'ordine dello scenario. */
export function simili(sc, s) {
  const ids = sc.ordine_simili.slice(0, s.sovrapposti);
  return sc.strumenti.map((x, i) => (ids.includes(x.id) ? i : -1)).filter((i) => i >= 0);
}
/** Aspetto di ogni cartellino: «simile» (arancione, nome simile), «chiarito» (verde, nome distinto), «normale». */
export function aspetti(sc, s) {
  const sim = new Set(simili(sc, s));
  return sc.strumenti.map((x, i) => (!sim.has(i) ? "normale" : s.nomi_chiari ? "chiarito" : "simile"));
}
export function nomeCartellino(sc, s, i) {
  const a = aspetti(sc, s)[i];
  return a === "simile" ? sc.strumenti[i].simile : sc.strumenti[i].nome;
}
export const agenteDi = (i) => Math.floor(i / 4);

/** Precisione, scelte corrette su `richieste`, consiglio e costi per richiesta della vista. */
export function calcola(sc, s) {
  const p = sc.parametri;
  if (!["uno", "squadra"].includes(s.vista)) throw new Error(`calcola: vista senza richieste «${s.vista}»`);
  const sovrEff = s.nomi_chiari ? Math.min(s.sovrapposti, p.sovrapposti_dopo_chiarimento) : s.sovrapposti;
  const penCond = p.penalita_condizione * s.condizioni;
  const penSovr = p.penalita_sovrapposto * sovrEff;
  const precisione = s.vista === "squadra" ? p.precisione_squadra : Math.max(p.precisione_minima, p.precisione_base - penCond - penSovr);
  const totali = sc.richieste;
  const corrette = Math.round((precisione * totali) / 100);
  let consiglio;
  if (s.vista === "squadra") consiglio = "consiglio_squadra";
  else if (precisione >= p.soglia_dividi) consiglio = "consiglio_ok";
  else if (!s.nomi_chiari && penSovr > penCond) consiglio = "consiglio_chiarisci";
  else if (penCond >= penSovr) consiglio = "consiglio_dividi_logica";
  else consiglio = "consiglio_dividi_strumenti";
  const costi = sc.costi[s.vista === "squadra" ? "squadra" : "uno"];
  return { precisione, corrette, totali, consiglio, costi, righe: s.vista === "squadra" ? p.righe_squadra : p.righe_base_istruzioni + s.condizioni };
}
/** Le richieste dell'animazione: bersaglio (strumento giusto), scelto, giusto. Le sbagliate cadono prima sugli strumenti simili. */
export function richieste(sc, s) {
  const { corrette, totali } = calcola(sc, s);
  const n = sc.strumenti.length;
  const sim = simili(sc, s);
  const simSet = new Set(s.nomi_chiari ? [] : sim);
  const elenco = Array.from({ length: totali }, (_, k) => ({ n: k + 1, bersaglio: k % n }));
  const candidati = [...elenco.filter((r) => simSet.has(r.bersaglio)), ...elenco.filter((r) => !simSet.has(r.bersaglio))];
  const sbagliate = new Set(candidati.slice(0, totali - corrette).map((r) => r.n));
  return elenco.map((r) => {
    if (!sbagliate.has(r.n)) return { ...r, scelto: r.bersaglio, giusto: true };
    let scelto;
    const pos = sim.indexOf(r.bersaglio);
    if (simSet.has(r.bersaglio) && sim.length > 1) scelto = sim[(pos + 1) % sim.length];
    else if (s.vista === "squadra") { const a = agenteDi(r.bersaglio); scelto = a * 4 + ((r.bersaglio % 4) + 1) % 4; }
    else scelto = (r.bersaglio + 2) % n;
    return { ...r, scelto, giusto: false };
  });
}
/** Riscontro di «Decidi tu». Conta solo la risposta migliore; «quasi» e' segnalato ma non fa punto. */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.risposte_gioco.find((r) => r.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id];
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length }) };
}
/** Quadro da fermo: contatori a zero, nessuna busta in viaggio. */
export function quadroIniziale(sc) {
  return { corrette: 0, chiamate: 0, secondi: 0, messaggi: 0, totali: sc.richieste };
}

// ------------------------------------------------------------------ geometria (pura)

export function cartellino(i) {
  const riga = Math.floor(i / 2), col = i % 2;
  return { x: G.chip.x[col], y: G.chip.y0 + riga * G.chip.dy, w: G.chip.w, h: G.chip.h, col, cy: G.chip.y0 + riga * G.chip.dy + G.chip.h / 2 };
}
export function centroPiccolo(k) { return { x: G.piccolo.cx, y: G.piccolo.cy0 + k * G.piccolo.dy }; }
/** Cavo dall'agente (grande o specialista) al cartellino i. */
export function cavo(vista, i) {
  const c = cartellino(i);
  const dx = c.col === 0 ? -1 : 1;
  const a = vista === "squadra" ? centroPiccolo(agenteDi(i)) : { x: G.grande.cx, y: G.grande.cy };
  const r = vista === "squadra" ? G.piccolo.r : G.grande.r;
  const p0 = { x: a.x + dx * r, y: a.y };
  const p3 = { x: c.col === 0 ? c.x + c.w : c.x, y: c.cy };
  return [{ cubica: [p0, { x: p0.x + dx * 36, y: p0.y }, { x: p3.x - dx * 36, y: p3.y }, p3] }];
}
/** Rotaia di coordinamento dal pianificatore (specialista 0) allo specialista k. */
export function rotaia(k) {
  const a = centroPiccolo(0), b = centroPiccolo(k);
  const p0 = { x: a.x - G.piccolo.r, y: a.y }, p3 = { x: b.x - G.piccolo.r, y: b.y };
  return [{ cubica: [p0, { x: G.rotaia_x, y: a.y }, { x: G.rotaia_x, y: b.y }, p3] }];
}
export function riquadroContatore(k) {
  const Q = G.contatori;
  return { x: Q.x0 + k * Q.passo, y: Q.y, w: Q.w, h: Q.h };
}
export function slotColonna(k, m) {
  const Q = G.colonne;
  return { x: Q.x0 + k * Q.passo + 34 + (m % 4) * Q.slot_dx, y: Q.slot_y + Math.floor(m / 4) * Q.slot_dy };
}
export function slotVassoio(i) { return { x: G.vassoio.x0 + i * G.vassoio.passo, y: G.vassoio.y }; }
/** Posizione di ogni gettone di «Decidi tu»: nella colonna della risposta (scelta, o migliore dopo il controllo) o nel vassoio. */
export function posizioniGettoni(sc, s, dopoControllo) {
  const conta = {};
  return sc.casi.map((c, i) => {
    const r = dopoControllo ? c.migliore : s.scelte[c.id];
    if (!r) return slotVassoio(i);
    const k = sc.risposte_gioco.findIndex((x) => x.id === r);
    conta[k] = (conta[k] || 0) + 1;
    return slotColonna(k, conta[k] - 1);
  });
}
/** Righe a capo delle etichette dei contatori (al massimo 2). */
export function righeContatore(kit, testo) { return kit.aCapoPx(testo, PX.testo, G.contatori.w - 20, { grassetto: true }); }
export function righeColonna(kit, testo) { return kit.aCapoPx(testo, PX.nome, G.colonne.w - 16, { grassetto: true }); }
/** Etichette fisse delle tre viste (per il disegno e per le prove dei bordi). */
export function geometriaEtichette(sc, vista, kit) {
  const E = sc.etichette;
  const out = [];
  const titolo = vista === "uno" ? E.titolo_uno : vista === "squadra" ? E.titolo_squadra : E.titolo_decidi;
  out.push({ id: "titolo", x: VIEWBOX.w / 2, y: G.titolo_y, anchor: "middle", testo: titolo, px: PX.testo, grassetto: true });
  if (vista === "decidi") {
    sc.risposte_gioco.forEach((r, k) => righeColonna(kit, r.nome).forEach((riga, j) => out.push({ id: `col_${k}_${j}`, x: G.colonne.x0 + k * G.colonne.passo + G.colonne.w / 2, y: G.colonne.intestazione_y + j * 20, anchor: "middle", testo: riga, px: PX.nome, grassetto: true })));
    out.push({ id: "vassoio", x: 12, y: G.vassoio.titolo_y, anchor: "start", testo: E.casi_da_decidere, px: PX.testo, grassetto: true });
    return out;
  }
  if (vista === "uno") {
    out.push({ id: "nome_grande", x: G.grande.cx, y: G.grande.nome_y, anchor: "middle", testo: E.agente_unico, px: PX.nome, grassetto: true });
    out.push({ id: "istruzioni", x: G.grande.cx, y: G.grande.istr_y, anchor: "middle", testo: E.istruzioni, px: PX.testo, grassetto: false });
  } else {
    sc.agenti.forEach((a, k) => out.push({ id: `nome_${a.id}`, x: G.piccolo.cx, y: centroPiccolo(k).y + G.piccolo.nome_dy, anchor: "middle", testo: a.breve, px: PX.testo, grassetto: true }));
  }
  ["scelte_corrette", "chiamate", "tempo", "messaggi"].forEach((id, k) => {
    const q = riquadroContatore(k);
    righeContatore(kit, E[id]).forEach((riga, j) => out.push({ id: `cont_${id}_${j}`, x: q.x + 10, y: q.y + 22 + j * 18, anchor: "start", testo: riga, px: PX.testo, grassetto: true }));
  });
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

  const s = { vista: "uno", condizioni: sc.condizioni.min, sovrapposti: sc.sovrapposti.min, nomi_chiari: false, scelte: {}, verificato: false, comandi: ["avvia"] };
  let forma = "uno";     // disposizione disegnata (uno | squadra)
  let pieno = false;      // la corsa e' arrivata alla fine
  let inCorsa = false;
  let mostrati = Infinity;
  let primo = null;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario uo-avvia", onclick: () => avvia() }, E.avvia);
  const cursore = (chiave, conf) => {
    const valore = h("b", {});
    const input = h("input", { type: "range", min: conf.min, max: conf.max, step: conf.passo, "aria-label": conf.etichetta });
    input.addEventListener("input", () => { valore.textContent = input.value; });
    input.addEventListener("change", () => cambia({ [chiave]: Number(input.value) }));
    const nodo = h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, conf.etichetta), valore), input);
    return { nodo, imposta: (v) => { input.value = String(v); valore.textContent = String(v); } };
  };
  const cSovr = cursore("sovrapposti", sc.sovrapposti);
  const cCond = cursore("condizioni", sc.condizioni);
  zona.sovrapposti = cSovr.nodo;
  zona.condizioni = cCond.nodo;
  const inChiari = h("input", { type: "checkbox", "aria-label": E.chiarisci, onchange: (e) => cambia({ nomi_chiari: e.target.checked }) });
  zona.chiarisci = h("label", { class: "interruttore" }, h("span", {}, E.chiarisci), inChiari);
  const bVista = {
    uno: h("button", { class: "btn", type: "button", onclick: () => cambia({ vista: "uno" }) }, E.vista_uno),
    squadra: h("button", { class: "btn", type: "button", onclick: () => cambia({ vista: "squadra" }) }, E.vista_squadra),
  };
  zona.vista = h("div", { class: "uo-gruppo" }, bVista.uno, bVista.squadra);
  const menu = {};
  zona.decidi = h("div", {}, ...sc.casi.map((c, i) => {
    const sel = h("select", { "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    menu[c.id] = sel;
    return h("label", { class: "uo-caso" }, h("span", {}, riempi(T.scegli_caso, { n: i + 1, testo: c.testo })), sel);
  }), h("button", { class: "btn btn-primario uo-avvia", onclick: () => controlla() }, E.controlla));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, zona.vista, zona.sovrapposti, zona.chiarisci, zona.condizioni, zona.decidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { chip: [], piccoli: [] };
  (function costruisci() {
    V.titolo = tx({ x: VIEWBOX.w / 2, y: G.titolo_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue"), "letter-spacing": "0.5" }, " ");
    cam.append(V.titolo);
    V.lavoro = s_("g", {});
    cam.append(V.lavoro);
    // cavi: uno (16) e squadra (16), rotaie del pianificatore
    V.cavUno = s_("g", {});
    V.cavSq = s_("g", {});
    V.rotaie = s_("g", {});
    V.tracciUno = sc.strumenti.map((x, i) => kit.tracciato(cavo("uno", i)));
    V.tracciSq = sc.strumenti.map((x, i) => kit.tracciato(cavo("squadra", i)));
    V.tracciRot = sc.agenti.map((a, k) => (k === 0 ? null : kit.tracciato(rotaia(k))));
    V.pathUno = V.tracciUno.map((tr) => s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 1.6 }));
    V.pathSq = V.tracciSq.map((tr) => s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 1.6 }));
    V.pathRot = V.tracciRot.map((tr) => (tr ? s_("path", { d: tr.d, fill: "none", stroke: C("agente", "chiaro"), "stroke-width": 3, "stroke-dasharray": "6 5" }) : null));
    V.cavUno.append(...V.pathUno);
    V.cavSq.append(...V.pathSq);
    V.rotaie.append(...V.pathRot.filter(Boolean));
    V.lavoro.append(V.cavUno, V.cavSq, V.rotaie);
    // cartellini
    sc.strumenti.forEach((x, i) => {
      const c = cartellino(i);
      const g = s_("g", {});
      const rect = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 7, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
      const testo = tx({ x: c.x + 8, y: c.y + 17, "font-size": PX.mono, class: "ka-mono", fill: C("inchiostro") }, x.nome);
      const segno = s_("g", { opacity: 0, transform: `translate(${c.col === 0 ? c.x + c.w + 10 : c.x - 10},${c.cy})` });
      const disco = s_("circle", { r: 8, fill: C("ok", "testo") });
      const tratto = s_("path", { d: SEGNO.ok, stroke: C("carta"), "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" });
      segno.append(disco, tratto);
      g.append(rect, testo);
      V.lavoro.append(g, segno);
      V.chip.push({ g, rect, testo, segno, disco, tratto });
    });
    // istruzioni dell'agente unico (colonna di righe)
    V.istr = s_("g", {});
    const maxRighe = sc.parametri.righe_base_istruzioni + sc.condizioni.max;
    V.righeIstr = Array.from({ length: maxRighe }, (_, k) => {
      const [x0, x1] = G.grande.righe_x;
      const w = (x1 - x0) * (k % 3 === 2 ? 0.66 : k % 3 === 1 ? 0.84 : 1);
      const r = s_("rect", { x: G.grande.cx - w / 2, y: G.grande.righe_y0 + k * G.grande.righe_dy, width: w, height: 3, rx: 1.5, fill: k < sc.parametri.righe_base_istruzioni ? C("tenue") : C("ragiona") });
      V.istr.append(r);
      return r;
    });
    V.istrEt = tx({ x: G.grande.cx, y: G.grande.istr_y, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, E.istruzioni);
    V.istr.append(V.istrEt);
    V.lavoro.append(V.istr);
    // agente unico
    V.grande = s_("g", {});
    V.grande.append(s_("circle", { r: G.grande.r, fill: C("agente", "testo"), stroke: C("carta"), "stroke-width": 3 }));
    const icG = s_("g", { transform: "scale(2.2)", color: C("carta") });
    icG.innerHTML = ICONA_AGENTE;
    V.grande.append(icG);
    R.posiziona(V.grande, { x: G.grande.cx, y: G.grande.cy });
    V.grandeNome = tx({ x: G.grande.cx, y: G.grande.nome_y, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, E.agente_unico);
    V.lavoro.append(V.grande, V.grandeNome);
    // specialisti
    sc.agenti.forEach((a, k) => {
      const p = centroPiccolo(k);
      const g = s_("g", {});
      const corpo = s_("g", {});
      const disco = s_("circle", { r: G.piccolo.r, class: "ka-bordo-fuoco", fill: C(a.tinta, "testo"), stroke: C("carta"), "stroke-width": 2 });
      const ic = s_("g", { color: C("carta") });
      ic.innerHTML = ICONA_AGENTE;
      corpo.append(disco, ic);
      g.append(corpo);
      R.posiziona(g, p);
      const nome = tx({ x: p.x, y: p.y + G.piccolo.nome_dy, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(a.tinta, "testo") }, a.breve);
      const tutto = s_("g", {}, g, nome);
      R.cliccabile(tutto, riempi(T.apri_agente, { nome: a.nome }), () => apriScheda(k));
      V.lavoro.append(tutto);
      V.piccoli.push({ g, corpo, disco, nome, tutto });
    });
    // riga di stato e contatori
    V.stato = tx({ x: 12, y: G.stato_y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    cam.append(V.stato);
    V.cont = {};
    V.contG = s_("g", {});
    ["scelte_corrette", "chiamate", "tempo", "messaggi"].forEach((id, k) => {
      const q = riquadroContatore(k);
      const g = s_("g", {});
      const box = s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 12, fill: C("carta"), stroke: C(id === "messaggi" ? "avviso" : id === "scelte_corrette" ? "ok" : "azione"), "stroke-width": 2 });
      g.append(box);
      righeContatore(kit, E[id]).forEach((riga, j) => g.append(tx({ x: q.x + 10, y: q.y + 22 + j * 18, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, riga)));
      const val = tx({ x: q.x + 10, y: q.y + 84, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
      g.append(val);
      let barra = null;
      if (id === "scelte_corrette") {
        g.append(s_("rect", { x: q.x + 10, y: q.y + 94, width: q.w - 20, height: 8, rx: 4, fill: C("neutro", "chiaro") }));
        barra = s_("rect", { x: q.x + 10, y: q.y + 94, width: 0, height: 8, rx: 4, fill: C("ok") });
        g.append(barra);
      }
      V.contG.append(g);
      V.cont[id] = { g, box, val, barra };
    });
    cam.append(V.contG);
    // «Decidi tu»: tre colonne e cinque gettoni
    V.decidi = s_("g", {});
    sc.risposte_gioco.forEach((r, k) => {
      const Q = G.colonne;
      const x = Q.x0 + k * Q.passo;
      V.decidi.append(s_("rect", { x, y: Q.y, width: Q.w, height: Q.h, rx: 14, fill: C("carta"), stroke: C(["ok", "avviso", "agente"][k]), "stroke-width": 2 }));
      righeColonna(kit, r.nome).forEach((riga, j) => V.decidi.append(tx({ x: x + Q.w / 2, y: Q.intestazione_y + j * 20, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C(["ok", "avviso", "agente"][k], "testo") }, riga)));
    });
    V.decidi.append(tx({ x: 12, y: G.vassoio.titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.casi_da_decidere));
    V.gettoni = sc.casi.map((c, i) => {
      const g = s_("g", {});
      const disco = s_("circle", { r: G.gettone_r, fill: C("inchiostro"), stroke: C("carta"), "stroke-width": 2 });
      const num = tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("carta") }, String(i + 1));
      const segno = s_("g", { opacity: 0, transform: `translate(${G.gettone_r - 2},${-G.gettone_r + 2})` });
      const sd = s_("circle", { r: 8, fill: C("ok", "testo") });
      const sp = s_("path", { d: SEGNO.ok, stroke: C("carta"), "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" });
      segno.append(sd, sp);
      g.append(disco, num, segno);
      R.posiziona(g, slotVassoio(i));
      V.decidi.append(g);
      return { g, disco, segno, sd, sp, pos: slotVassoio(i) };
    });
    cam.append(V.decidi);
    V.buste = s_("g", {});
    cam.append(V.buste);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const formatoCorrette = (n) => riempi(T.corrette, { n, tot: sc.richieste });
  function contatori(valori) {
    V.cont.scelte_corrette.val.textContent = formatoCorrette(valori.corrette);
    V.cont.scelte_corrette.barra.setAttribute("width", String(((G.contatori.w - 20) * valori.corrette) / sc.richieste));
    V.cont.chiamate.val.textContent = String(valori.chiamate);
    V.cont.tempo.val.textContent = riempi(T.secondi, { n: valori.secondi });
    V.cont.messaggi.val.textContent = String(valori.messaggi);
  }
  function disegnaCartellini() {
    const asp = aspetti(sc, s);
    V.chip.forEach((c, i) => {
      const a = asp[i];
      c.testo.textContent = nomeCartellino(sc, s, i);
      c.rect.style.setProperty("fill", a === "simile" ? C("avviso", "chiaro") : a === "chiarito" ? C("ok", "chiaro") : C("carta"));
      c.rect.style.setProperty("stroke", a === "simile" ? C("avviso") : a === "chiarito" ? C("ok") : C("linea"));
      c.testo.style.setProperty("fill", a === "simile" ? C("avviso", "testo") : a === "chiarito" ? C("ok", "testo") : C("inchiostro"));
      c.segno.style.setProperty("opacity", "0");
      c.g.style.removeProperty("opacity");
    });
  }
  function disegnaIstruzioni() {
    const n = calcola(sc, { ...s, vista: "uno" }).righe;
    V.righeIstr.forEach((r, k) => { r.style.setProperty("opacity", k < n ? "1" : "0"); r.style.removeProperty("transform"); });
    V.istrEt.style.removeProperty("opacity");
  }
  function disegnaForma(f) {
    forma = f;
    const uno = f === "uno";
    V.cavUno.style.setProperty("opacity", uno ? "1" : "0");
    V.cavSq.style.setProperty("opacity", uno ? "0" : "1");
    V.rotaie.style.setProperty("opacity", uno ? "0" : "1");
    V.grande.style.setProperty("opacity", uno ? "1" : "0");
    V.grandeNome.style.setProperty("opacity", uno ? "1" : "0");
    V.istr.style.setProperty("opacity", uno ? "1" : "0");
    V.piccoli.forEach((p, k) => {
      R.posiziona(p.g, centroPiccolo(k));
      p.g.style.setProperty("opacity", uno ? "0" : "1");
      p.nome.style.setProperty("opacity", uno ? "0" : "1");
      p.tutto.style.setProperty("pointer-events", uno ? "none" : "auto");
      p.tutto.setAttribute("tabindex", uno ? "-1" : "0");
    });
    V.titolo.textContent = uno ? E.titolo_uno : E.titolo_squadra;
  }
  function aggiornaComandi() {
    const decidi = s.vista === "decidi";
    const vis = new Set(decidi ? ["decidi"] : s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    cSovr.imposta(s.sovrapposti); cCond.imposta(s.condizioni);
    inChiari.checked = s.nomi_chiari;
    for (const [k, b] of Object.entries(bVista)) b.setAttribute("aria-pressed", String(s.vista === k));
    for (const [id, sel] of Object.entries(menu)) sel.value = s.scelte[id] || "";
  }
  function disegnaDestra() {
    const decidi = s.vista === "decidi";
    const figli = [h("h3", {}, decidi ? E.titolo_decidi : E.titolo_destra)];
    if (decidi) {
      const v = s.verificato ? verifica(sc, s) : null;
      const tutto = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${tutto ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, tutto ? v.sintesi : E.nota_decidi)));
      if (v) figli.push(h("div", { class: "uo-righe" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `uo-riga ${r.esito}` }, r.testo))));
    } else {
      const calc = calcola(sc, s);
      const testo = inCorsa ? E.in_corso : pieno ? riempi(T.esito, { n: calc.corrette, tot: calc.totali, p: calc.precisione }) : E.in_attesa;
      const classe = pieno ? (calc.precisione >= sc.parametri.soglia_dividi ? "ok" : "avviso") : "neutro";
      figli.push(h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, testo)));
      if (pieno) {
        figli.push(h("p", {}, T[calc.consiglio]));
        const c = calc.costi;
        figli.push(h("p", {}, riempi(T[c.messaggi === 0 ? "esito_costi_0" : "esito_costi"], { chiamate: c.chiamate, secondi: c.secondi, messaggi: c.messaggi })));
        figli.push(h("p", {}, h("b", {}, E.regola)));
      }
      figli.push(h("p", { class: "uo-nota" }, T.nota_indicatore));
      figli.push(h("p", { class: "uo-nota" }, T.nota_costi));
    }
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    inCorsa = false;
    if (primo) { primo.g.remove(); primo = null; }
    cam.style.removeProperty("opacity");
    V.buste.replaceChildren();
    const decidi = s.vista === "decidi";
    V.lavoro.style.setProperty("display", decidi ? "none" : "inline");
    V.contG.style.setProperty("display", decidi ? "none" : "inline");
    V.stato.style.setProperty("display", decidi ? "none" : "inline");
    V.decidi.style.setProperty("display", decidi ? "inline" : "none");
    if (decidi) {
      V.titolo.textContent = E.titolo_decidi;
      disegnaGettoni(s.verificato && mostrati >= sc.casi.length);
    } else {
      disegnaCartellini();
      disegnaIstruzioni();
      disegnaForma(forma);
      if (pieno) { const c = calcola(sc, s); contatori({ corrette: c.corrette, chiamate: c.costi.chiamate, secondi: c.costi.secondi, messaggi: c.costi.messaggi }); V.stato.textContent = T[c.consiglio]; }
      else { contatori(quadroIniziale(sc)); V.stato.textContent = " "; }
    }
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  function busta(p) {
    const g = s_("g", {});
    g.append(s_("rect", { x: -8, y: -6, width: 16, height: 12, rx: 2, fill: C("azione"), stroke: C("carta"), "stroke-width": 1.5 }), s_("path", { d: "M-8,-6 L0,1 L8,-6", fill: "none", stroke: C("carta"), "stroke-width": 1.5 }));
    R.posiziona(g, p);
    V.buste.append(g);
    return g;
  }
  async function dividi() {
    V.stato.textContent = T.riga_divide;
    disegnaForma("uno");
    const centro = { x: G.grande.cx, y: G.grande.cy };
    const lavori = [
      R.anima(V.grande, [{ opacity: 1 }, { opacity: 0 }], { durata: TM.ms_divisione * 0.6 }),
      R.anima(V.grandeNome, [{ opacity: 0 }], { durata: D.breve }),
      R.anima(V.cavUno, [{ opacity: 0 }], { durata: TM.ms_divisione * 0.5 }),
      R.anima(V.istrEt, [{ opacity: 0 }], { durata: D.breve }),
    ];
    // le righe delle istruzioni volano verso i quattro specialisti e si spengono
    V.righeIstr.forEach((r, k) => {
      if (r.style.opacity === "0") return;
      const dest = centroPiccolo(k % 4);
      const y = G.grande.righe_y0 + k * G.grande.righe_dy;
      lavori.push(R.anima(r, [{ transform: "translate(0px, 0px)", opacity: 1 }, { transform: `translate(0px, ${dest.y - y}px)`, opacity: 0 }], { durata: TM.ms_divisione, curva: kit.CURVE.muove }));
    });
    V.piccoli.forEach((p, k) => {
      const tr = kit.tracciato([{ linea: [centro, centroPiccolo(k)] }]);
      R.posiziona(p.g, centro);
      p.g.style.setProperty("opacity", "1");
      lavori.push(R.viaggia(p.g, tr, { durata: TM.ms_divisione }));
    });
    if (!(await Promise.all(lavori)).every(Boolean)) return false;
    V.istr.style.setProperty("opacity", "0");
    disegnaForma("squadra");
    V.cavSq.style.setProperty("opacity", "1");
    const tracce = V.pathSq.map((p, i) => R.traccia(p, V.tracciSq[i].lunghezza, { durata: D.media }));
    return (await Promise.all([...tracce, ...V.piccoli.map((p) => R.anima(p.nome, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))])).every(Boolean);
  }
  async function unisci() {
    V.stato.textContent = T.riga_unisce;
    disegnaForma("squadra");
    const centro = { x: G.grande.cx, y: G.grande.cy };
    const lavori = [R.anima(V.cavSq, [{ opacity: 0 }], { durata: D.media }), R.anima(V.rotaie, [{ opacity: 0 }], { durata: D.media })];
    V.piccoli.forEach((p, k) => {
      lavori.push(R.anima(p.nome, [{ opacity: 0 }], { durata: D.breve }));
      lavori.push(R.viaggia(p.g, kit.tracciato([{ linea: [centroPiccolo(k), centro] }]), { durata: TM.ms_divisione }));
    });
    if (!(await Promise.all(lavori)).every(Boolean)) return false;
    disegnaForma("uno");
    disegnaIstruzioni();
    return (await Promise.all([
      R.anima(V.grande, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }),
      R.anima(V.istr, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }),
      ...V.pathUno.map((p, i) => R.traccia(p, V.tracciUno[i].lunghezza, { durata: D.media })),
    ])).every(Boolean);
  }
  async function cambiaForma() {
    if (forma === s.vista) return true;
    return s.vista === "squadra" ? dividi() : unisci();
  }
  async function coordina(costi) {
    V.stato.textContent = T.riga_coordina;
    let n = 0;
    const altri = sc.agenti.map((a, k) => k).filter((k) => k > 0);
    for (let m = 0; m < costi.messaggi; m++) {
      const k = altri[Math.floor(m / 2) % altri.length];
      const tr = V.tracciRot[k];
      const andata = m % 2 === 0;
      const b = busta(andata ? tr.inizio : tr.fine);
      V.pathRot[k].style.setProperty("stroke", C("agente"));
      const ok = await R.viaggia(b, tr, { da: andata ? 0 : 1, a: andata ? 1 : 0, durata: TM.ms_messaggio });
      V.pathRot[k].style.setProperty("stroke", C("agente", "chiaro"));
      b.remove();
      if (!ok) return false;
      n += 1;
      V.cont.messaggi.val.textContent = String(n);
      R.pulsa(V.piccoli[k].corpo, { scala: 1.2 });
    }
    return true;
  }
  async function lanciaRichieste() {
    const elenco = richieste(sc, s);
    const tracci = s.vista === "squadra" ? V.tracciSq : V.tracciUno;
    let giuste = 0;
    const lavori = elenco.map((r, k) => (async () => {
      const tr = tracci[r.scelto];
      const b = busta(tr.inizio);
      b.style.setProperty("opacity", "0");
      if (!(await R.attendi(k * TM.ms_scaglione))) return false;
      b.style.setProperty("opacity", "1");
      if (!(await R.viaggia(b, tr, { durata: TM.ms_richiesta }))) return false;
      b.remove();
      const c = V.chip[r.scelto];
      const ruolo = r.giusto ? "ok" : "errore";
      c.disco.setAttribute("fill", C(ruolo, "testo"));
      c.tratto.setAttribute("d", r.giusto ? SEGNO.ok : SEGNO.no);
      if (r.giusto) giuste += 1;
      V.cont.scelte_corrette.val.textContent = formatoCorrette(giuste);
      V.cont.scelte_corrette.barra.setAttribute("width", String(((G.contatori.w - 20) * giuste) / sc.richieste));
      V.stato.textContent = riempi(T[r.giusto ? "riga_giusta" : "riga_sbagliata"], { n: r.n, tot: sc.richieste });
      const lampo = R.anima(c.segno, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { durata: D.lunga, mantieni: false });
      const scossa = r.giusto ? R.pulsa(c.g, { scala: 1.04 }) : R.scuoti(c.g);
      return (await Promise.all([lampo, scossa])).every(Boolean);
    })());
    return (await Promise.all(lavori)).every(Boolean);
  }
  async function avvia() {
    if (s.vista === "decidi") return false;
    R.annulla();
    pieno = false;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    const calc = calcola(sc, s);
    if (!(await cambiaForma())) return false;
    if (s.vista === "squadra" && !(await coordina(calc.costi))) return false;
    if (!(await lanciaRichieste())) return false;
    const ok = await Promise.all([
      R.contatore(V.cont.chiamate.val, 0, calc.costi.chiamate, { durata: TM.ms_contatori }),
      R.contatore(V.cont.tempo.val, 0, calc.costi.secondi, { durata: TM.ms_contatori, formatta: (n) => riempi(T.secondi, { n }) }),
    ]);
    if (!ok.every(Boolean)) return false;
    V.cont.messaggi.val.textContent = String(calc.costi.messaggi);
    V.stato.textContent = T[calc.consiglio];
    inCorsa = false;
    pieno = true;
    disegnaDestra();
    return true;
  }
  /** Cambio a corsa ferma: i cartellini e la colonna delle istruzioni si trasformano davanti agli occhi. */
  async function trasformaStatico(prima) {
    const a0 = aspetti(sc, prima), a1 = aspetti(sc, s);
    const lavori = [];
    V.chip.forEach((c, i) => {
      if (a0[i] === a1[i]) return;
      lavori.push(R.anima(c.g, [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], { durata: D.media * 2, mantieni: false }));
    });
    const n0 = calcola(sc, { ...prima, vista: "uno" }).righe, n1 = calcola(sc, { ...s, vista: "uno" }).righe;
    V.righeIstr.forEach((r, k) => {
      const prima_ = k < n0, dopo = k < n1;
      if (prima_ !== dopo) lavori.push(R.anima(r, [{ opacity: prima_ ? 1 : 0 }, { opacity: dopo ? 1 : 0 }], { durata: D.media, ritardo: Math.abs(k - n0) * 40 }));
    });
    return (await Promise.all(lavori)).every(Boolean);
  }
  function apriScheda(k) {
    if (forma !== "squadra" || s.vista !== "squadra") return;
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const a = sc.agenti[k];
    const elenco = sc.strumenti.map((x, i) => (agenteDi(i) === k ? nomeCartellino(sc, s, i) : null)).filter(Boolean).join(", ");
    const voci = [[E.ruolo, a.ruolo], [E.strumenti, elenco], [E.modello, sc.modelli[a.modello]], [E.crm, a.scrive_crm ? T.crm_si : T.crm_no]];
    const altezza = 60 + voci.reduce((t, [k, v]) => t + kit.aCapoPx(`${k}: ${v}`, PX.testo, 524).length * 18 + 8, 0) + 34;
    const box = { x: 20, y: 30, w: 560, h: Math.min(250, altezza) };
    const p = centroPiccolo(k);
    primo = R.primoPiano(S.sopra, {
      da: { x: p.x - G.piccolo.r, y: p.y - G.piccolo.r, w: 2 * G.piccolo.r, h: 2 * G.piccolo.r }, a: box, ruolo: a.tinta, sfondo: [cam],
      costruisci: (g, b) => {
        let y = b.y + 32;
        g.append(tx({ x: b.x + 18, y, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(a.tinta, "testo") }, `${E.titolo_scheda} · ${a.nome}`));
        y += 28;
        const riga = (titolo, testo, ruolo = "inchiostro") => {
          const righe = kit.aCapoPx(`${titolo}: ${testo}`, PX.testo, b.w - 36);
          g.append(tx({ x: b.x + 18, y, "font-size": PX.testo, fill: C(ruolo, "testo") }, righe));
          y += righe.length * 18 + 8;
        };
        voci.forEach(([k, v], j) => riga(k, v, j === 3 ? (a.scrive_crm ? "avviso" : "ok") : "inchiostro"));
        g.append(tx({ x: b.x + b.w - 18, y: b.y + b.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriScheda(k));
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
    const prima = { ...s };
    Object.assign(s, diff);
    if (pieno || inCorsa) return avvia();
    disegnaFermo();
    if (diff.vista && diff.vista !== prima.vista) return cambiaForma().then((ok) => { if (ok) V.stato.textContent = " "; return ok; });
    return trasformaStatico(prima);
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    for (const [k, c] of [["condizioni", sc.condizioni], ["sovrapposti", sc.sovrapposti]]) if (!(nuovo[k] >= c.min && nuovo[k] <= c.max)) throw new Error(`stato_animazione: ${k} fuori dai limiti`);
    if (typeof nuovo.nomi_chiari !== "boolean" || typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: nomi_chiari e verificato devono essere booleani");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const id of Object.keys(nuovo.scelte || {})) if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) }, comandi: [...nuovo.comandi] });
    pieno = false;
    mostrati = Infinity;
    forma = "uno"; // prima di «Avvia» c'e' sempre l'agente unico: la divisione si vede accadere
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, calcola: () => calcola(sc, s), verifica: () => verifica(sc, s), regia: R, avvia, controlla },
  };
}
