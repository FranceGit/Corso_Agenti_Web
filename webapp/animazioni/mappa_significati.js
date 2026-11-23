// Lezione interattiva P5.4 "La mappa dei significati" (RAG), con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Una mappa a due dimensioni: ogni puntino e' una porzione di documento, raggruppata
// per tema. A «Avvia» la domanda diventa un punto (rombo), un cerchio si allarga fino alle porzioni piu' vicine per
// significato, una linea le collega e ciascuna vola, numerata, nell'elenco «Nel contesto» a destra (verde se serve,
// grigia se e' rumore, rossa se viene dal listino vecchio); le barre di precisione e richiamo contano, poi compare la
// risposta con le citazioni [n]. Con le parole chiave si accendono solo i puntini che contengono le parole; con la
// ricerca ibrida il codice esatto fa da filtro; spegnere una fonte fa sparire i suoi puntini dall'indice; il riordino
// prende 20 candidate e ne tiene 3. Testi, coordinate e numeri (illustrativi) dallo scenario; colori dal kit.

const COMPONENTE = "mappa_significati";
const MODI = ["parole", "significato", "ibrida"];
const COMANDI = ["avvia", "k", "riordino", "modo", "fonti", "non_so"];
const PX = { testo: 14 };
const ICONA_AGENTE = '<rect x="-7" y="-5" width="14" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="-2.5" cy="0" r="1.6" fill="currentColor"/><circle cx="2.5" cy="0" r="1.6" fill="currentColor"/><path d="M0,-5 v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';

export const VIEWBOX = { w: 600, h: 420 };
export const GEO = {
  titoli_y: 22,
  mappa: { x: 8, y: 32, w: 360, h: 264, pad_x: 8, pad_y: 12 },
  lista: { x: 380, y: 32, w: 212, h: 264, x_riga: 386, w_riga: 200, y0: 62, dy: 32, h_riga: 28 },
  misure: { y: 304, h: 48, gap: 16 },
  bolla: { x: 46, y: 362, w: 546, h: 50 },
  agente: { cx: 24, cy: 387, r: 14 },
  punto_r: 6,
};

const STILE = `
.lz-${COMPONENTE} .ms-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .ms-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ms-riga { font-size: 14px; margin: 8px 0; }
.lz-${COMPONENTE} .ms-cit { font-size: 14px; margin: 4px 0; padding-left: 8px; border-left: 3px solid var(--ka-linea); }
.lz-${COMPONENTE} .ms-cit.ok { border-color: var(--ka-ok); }
.lz-${COMPONENTE} .ms-cit.errore { border-color: var(--ka-errore); }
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
export function distanza(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function domandaDi(sc, id) {
  const q = sc.domande.find((d) => d.id === id);
  if (!q) throw new Error(`domanda sconosciuta «${id}»`);
  return q;
}
/** Ordina le porzioni indicizzate secondo il modo di ricerca, poi tiene le prime k (o le candidate riordinate). */
export function cerca(sc, s) {
  const q = domandaDi(sc, s.domanda);
  const pool = sc.porzioni.filter((p) => s.fonti.includes(p.fonte));
  const d = (p) => distanza(p, q);
  const comuni = (p) => p.parole.filter((w) => q.parole.includes(w)).length;
  let ordine;
  if (s.modo === "parole") ordine = pool.filter((p) => comuni(p) > 0).sort((a, b) => comuni(b) - comuni(a) || d(a) - d(b));
  else {
    ordine = [...pool].sort((a, b) => d(a) - d(b) || a.id.localeCompare(b.id));
    if (s.modo === "ibrida" && q.filtro_esatto) {
      // ricerca ibrida: la parola esatta (un codice) fa da filtro e passa davanti al significato
      const esatti = ordine.filter((p) => p.parole.includes(q.filtro_esatto));
      ordine = [...esatti, ...ordine.filter((p) => !esatti.includes(p))];
    }
  }
  if (s.riordino) {
    // recupera molte candidate (richiamo alto), poi il riordino tiene le migliori sul tema della domanda
    const candidati = ordine.slice(0, sc.riordino.candidati);
    return { candidati: candidati.map((p) => p.id), lista: candidati.filter((p) => q.temi.includes(p.tema)).slice(0, sc.riordino.tenuti).map((p) => p.id) };
  }
  const lista = ordine.slice(0, s.k).map((p) => p.id);
  return { candidati: lista, lista };
}
/** Precisione = porzioni utili tra le trovate; richiamo = porzioni utili trovate tra tutte quelle utili. */
export function misura(sc, s) {
  const q = domandaDi(sc, s.domanda);
  const { lista } = cerca(sc, s);
  const utili = lista.filter((id) => q.pertinenti.includes(id)).length;
  return { trovate: lista.length, utili, precisione: lista.length ? utili / lista.length : null, richiamo: q.pertinenti.length ? utili / q.pertinenti.length : null };
}
/** La risposta del modello con le citazioni [n] delle porzioni usate (il numero e' la posizione nell'elenco). */
export function rispondi(sc, s) {
  const q = domandaDi(sc, s.domanda);
  const T = sc.testi;
  const { lista } = cerca(sc, s);
  const porz = lista.map((id) => sc.porzioni.find((p) => p.id === id));
  const k = porz.findIndex((p) => p.risponde && p.risponde[q.id]);
  if (k < 0) {
    if (s.non_so) return { esito: "non_so", testo: T.non_so, citazioni: [], nota: T.nota_non_so };
    return { esito: "inventata", testo: q.inventata, citazioni: [], nota: T.nota_inventata };
  }
  const r = porz[k].risponde[q.id];
  const supporto = porz.map((p, i) => (i !== k && q.pertinenti.includes(p.id) ? i + 1 : null)).filter((x) => x !== null);
  const citazioni = [k + 1, ...supporto];
  return { esito: r.giusto ? "giusta" : "sbagliata", testo: `${r.testo} ${citazioni.map((c) => `[${c}]`).join(" ")}`, citazioni, usata: porz[k].id, nota: r.giusto ? T.nota_giusta : riempi(T.nota_sbagliata, { perche: r.nota }) };
}
/** Ruolo di colore di una porzione recuperata: serve (ok), listino vecchio (errore), rumore (neutro). */
export function ruoloPorzione(sc, s, id) {
  const q = domandaDi(sc, s.domanda);
  const p = sc.porzioni.find((x) => x.id === id);
  const fonte = sc.fonti.find((f) => f.id === p.fonte);
  if (fonte.vecchia) return "errore";
  return q.pertinenti.includes(id) ? "ok" : "neutro";
}
export const ruoloEsito = (e) => ({ giusta: "ok", non_so: "avviso", sbagliata: "errore", inventata: "errore" })[e];
export const formattaMisura = (sc, v) => (v === null ? sc.testi.nessun_valore : v.toFixed(2).replace(".", sc.testi.sep_decimale));
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo prima di «Avvia»: nessuna porzione nel contesto, misure vuote, nessuna risposta. */
export function quadroIniziale() {
  return { lista: [], precisione: null, richiamo: null, risposta: null };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
/** Dalle coordinate dello scenario (scala del disegno) al riquadro della mappa nella scena. */
export function inScena(sc, p) {
  const M = G.mappa, m = sc.mappa;
  return {
    x: M.x + M.pad_x + ((p.x - m.x0) / (m.x1 - m.x0)) * (M.w - 2 * M.pad_x),
    y: M.y + M.pad_y + ((p.y - m.y0) / (m.y1 - m.y0)) * (M.h - 2 * M.pad_y),
  };
}
export const yRiga = (k) => G.lista.y0 + k * G.lista.dy;
export function riquadroMisura(i) {
  const w = (VIEWBOX.w - 16 - G.misure.gap) / 2;
  return { x: 8 + i * (w + G.misure.gap), y: G.misure.y, w, h: G.misure.h };
}
export function limiti() {
  return {
    domanda: { max: G.mappa.w - 8, px: PX.testo },
    riga: { max: G.lista.w_riga - 40, px: PX.testo },
    bolla: { max: G.bolla.w - 24, righe: 2, px: PX.testo },
  };
}
/** Etichette fisse (per il disegno e le prove dei bordi): titolo dell'elenco, temi, nomi delle misure. */
export function geometriaEtichette(sc) {
  const E = sc.etichette;
  const out = [{ id: "contesto", x: G.lista.x + 10, y: G.lista.y + 20, anchor: "start", testo: E.contesto, px: PX.testo, grassetto: true }];
  for (const t of sc.temi) out.push({ id: `tema_${t.id}`, x: t.etichetta.x, y: t.etichetta.y, anchor: t.etichetta.ancora, testo: t.nome, px: PX.testo, grassetto: true, mappa: true });
  ["precisione", "richiamo"].forEach((k, i) => { const r = riquadroMisura(i); out.push({ id: k, x: r.x + 10, y: r.y + 18, anchor: "start", testo: E[k], px: PX.testo, grassetto: true }); });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Volo della porzione dal suo puntino alla riga k dell'elenco. */
export function segmentiVolo(sc, id, k) {
  const a = inScena(sc, sc.porzioni.find((p) => p.id === id));
  const z = { x: G.lista.x_riga + 14, y: yRiga(k) + G.lista.h_riga / 2 };
  return [{ cubica: [a, { x: a.x + 60, y: a.y - 30 }, { x: z.x - 60, y: z.y }, z] }];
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
  const LI = limiti();

  const s = { domanda: "q_prezzo", fonti: ["l26", "faq", "ctr", "blog"], k: 3, modo: "significato", riordino: false, non_so: true, comandi: ["avvia"] };
  let fase = "attesa";

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario ms-avvia", onclick: () => cambia({ riordino: false }) }, E.avvia);
  const valK = h("b", {});
  const inK = h("input", { type: "range", min: sc.k.min, max: sc.k.max, step: 1, "aria-label": E.k });
  inK.addEventListener("input", () => { valK.textContent = inK.value; });
  inK.addEventListener("change", () => cambia({ k: Number(inK.value), riordino: false }));
  zona.k = h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, E.k), valK), inK);
  zona.riordino = h("button", { class: "btn ms-avvia", onclick: () => cambia({ riordino: true }) }, E.riordino);
  const bottModo = MODI.map((m) => h("button", { type: "button", "data-v": m, "aria-pressed": "false", onclick: () => cambia({ modo: m, riordino: false }) }, E[`modo_${m}`]));
  zona.modo = h("div", {}, h("h4", {}, E.modo), h("div", { class: "segmentato", role: "group", "aria-label": E.modo }, ...bottModo));
  const inFonti = {};
  zona.fonti = h("div", {}, h("h4", {}, E.fonti), ...sc.fonti.map((f) => {
    const input = h("input", { type: "checkbox", "aria-label": f.nome, onchange: (e) => cambia({ fonti: e.target.checked ? sc.fonti.map((x) => x.id).filter((id) => id === f.id || s.fonti.includes(id)) : s.fonti.filter((x) => x !== f.id) }) });
    inFonti[f.id] = input;
    return h("label", { class: "interruttore" }, h("span", {}, f.nome), input);
  }));
  const inNonSo = h("input", { type: "checkbox", "aria-label": E.non_so, onchange: (e) => cambia({ non_so: e.target.checked }) });
  zona.non_so = h("label", { class: "interruttore" }, h("span", {}, E.non_so), inNonSo);
  comandi.append(h("h3", {}, E.titolo_comandi), ...COMANDI.map((k) => zona[k]));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { punti: {} };
  (function costruisci() {
    const M = G.mappa, Lb = G.lista;
    V.domandaT = tx({ x: M.x + 4, y: G.titoli_y, "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, " ");
    cam.append(V.domandaT, s_("rect", { x: M.x, y: M.y, width: M.w, height: M.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    // aloni dei temi: un'ellisse attorno ai puntini dello stesso tema
    for (const t of sc.temi) {
      const pts = sc.porzioni.filter((p) => p.tema === t.id).map((p) => inScena(sc, p));
      if (!pts.length) continue;
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      cam.append(s_("ellipse", { cx, cy, rx: (Math.max(...xs) - Math.min(...xs)) / 2 + 16, ry: (Math.max(...ys) - Math.min(...ys)) / 2 + 14, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5, "stroke-dasharray": "5 4" }));
    }
    for (const e of geometriaEtichette(sc).filter((x) => x.mappa)) cam.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": 800, fill: C("tenue") }, e.testo));
    // il cerchio della ricerca resta dentro la mappa (ritaglio sul riquadro della mappa)
    const ritaglio = s_("clipPath", { id: `${COMPONENTE}-ritaglio` }, s_("rect", { x: M.x, y: M.y, width: M.w, height: M.h, rx: 12 }));
    cam.append(s_("defs", {}, ritaglio));
    V.cerchio = s_("circle", { cx: 0, cy: 0, r: 100, fill: C("agente", "chiaro"), "fill-opacity": 0.5, stroke: C("agente"), "stroke-width": 1.5, "stroke-dasharray": "4 3", opacity: 0 });
    V.cerchio.style.setProperty("transform-box", "fill-box");
    V.cerchio.style.setProperty("transform-origin", "50% 50%");
    V.linee = s_("g", {});
    V.dentroMappa = s_("g", { "clip-path": `url(#${COMPONENTE}-ritaglio)` }, V.cerchio);
    cam.append(V.dentroMappa, V.linee);
    for (const p of sc.porzioni) {
      const q = inScena(sc, p);
      const vecchia = sc.fonti.find((f) => f.id === p.fonte).vecchia;
      const c = s_("circle", { cx: q.x, cy: q.y, r: G.punto_r, fill: C(vecchia ? "errore" : "dato", "chiaro"), stroke: C(vecchia ? "errore" : "dato"), "stroke-width": 2, "stroke-dasharray": vecchia ? "3 2" : "none" });
      cam.append(c);
      V.punti[p.id] = { c, q, vecchia };
    }
    V.rombo = s_("rect", { x: -8, y: -8, width: 16, height: 16, rx: 2, fill: C("agente", "testo"), stroke: C("carta"), "stroke-width": 2, transform: "rotate(45)" });
    V.domandaG = s_("g", { opacity: 0 }, V.rombo);
    cam.append(V.domandaG);
    // elenco del contesto
    cam.append(s_("rect", { x: Lb.x, y: Lb.y, width: Lb.w, height: Lb.h, rx: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 1.5 }));
    const et = geometriaEtichette(sc);
    const ec = et.find((x) => x.id === "contesto");
    cam.append(tx({ x: ec.x, y: ec.y, "font-size": ec.px, "font-weight": 800, fill: C("agente", "testo") }, ec.testo));
    V.righe = s_("g", {});
    V.altre = tx({ x: Lb.x + 10, y: yRiga(sc.righe_lista) + 12, "font-size": PX.testo, fill: C("tenue") }, " ");
    cam.append(V.righe, V.altre);
    // misure
    V.misure = ["precisione", "richiamo"].map((k, i) => {
      const r = riquadroMisura(i);
      const e = et.find((x) => x.id === k);
      const barra = s_("rect", { x: r.x + 10, y: r.y + 28, width: r.w - 20, height: 10, rx: 5, fill: C("ok") });
      barra.style.setProperty("transform-box", "fill-box"); barra.style.setProperty("transform-origin", "0% 50%"); barra.style.setProperty("transform", "scaleX(0)");
      const valore = tx({ x: r.x + r.w - 10, y: r.y + 18, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, T.nessun_valore);
      cam.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }),
        tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": 800, fill: C("tenue") }, e.testo), s_("rect", { x: r.x + 10, y: r.y + 28, width: r.w - 20, height: 10, rx: 5, fill: C("linea") }), barra, valore);
      return { barra, valore };
    });
    const Ag = G.agente;
    const ia = s_("g", { transform: `translate(${Ag.cx},${Ag.cy + 1})`, color: C("carta") });
    ia.innerHTML = ICONA_AGENTE;
    const B = G.bolla;
    V.bollaFondo = s_("rect", { x: B.x, y: B.y, width: B.w, height: B.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    V.bollaTesto = s_("g", {});
    V.volanti = s_("g", {});
    cam.append(s_("circle", { cx: Ag.cx, cy: Ag.cy, r: Ag.r, fill: C("agente", "testo") }), ia, V.bollaFondo, V.bollaTesto, V.volanti);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  const q = () => domandaDi(sc, s.domanda);
  function scriviBolla(testo, ruolo) {
    V.bollaTesto.replaceChildren();
    V.bollaFondo.setAttribute("stroke", ruolo ? C(ruolo) : C("linea"));
    if (!testo) return;
    const righe = kit.aCapoPx(testo, PX.testo, LI.bolla.max);
    V.bollaTesto.append(tx({ x: G.bolla.x + 12, y: G.bolla.y + (righe.length === 1 ? 30 : 21), "font-size": PX.testo, "font-weight": 600, fill: C(ruolo || "tenue", "testo") }, righe.slice(0, 2)));
  }
  function riga(k, id) {
    const p = sc.porzioni.find((x) => x.id === id);
    const ruolo = ruoloPorzione(sc, s, id);
    const y = yRiga(k);
    const Lb = G.lista;
    const g = s_("g", { "data-riga": id });
    g.append(s_("rect", { x: Lb.x_riga, y, width: Lb.w_riga, height: Lb.h_riga, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 }));
    g.append(s_("circle", { cx: Lb.x_riga + 14, cy: y + Lb.h_riga / 2, r: 10, fill: C(ruolo, "testo") }));
    g.append(tx({ x: Lb.x_riga + 14, y: y + 19, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(k + 1)));
    g.append(tx({ x: Lb.x_riga + 30, y: y + 19, "font-size": PX.testo, "font-weight": 600, fill: C(ruolo, "testo") }, p.breve));
    V.righe.append(g);
    return g;
  }
  function scriviMisure(m, quota) {
    ["precisione", "richiamo"].forEach((k, i) => {
      const v = m ? m[k] : null;
      V.misure[i].valore.textContent = formattaMisura(sc, v);
      V.misure[i].barra.style.setProperty("transform", `scaleX(${v === null ? 0 : v * (quota ?? 1)})`);
    });
  }
  function disegnaFermo() {
    V.linee.replaceChildren(); V.righe.replaceChildren(); V.volanti.replaceChildren();
    V.altre.textContent = " ";
    V.altre.setAttribute("y", String(yRiga(sc.righe_lista) + 12));
    V.domandaT.textContent = riempi(T.domanda_titolo, { q: q().testo });
    const pq = inScena(sc, q());
    V.domandaG.setAttribute("transform", `translate(${pq.x},${pq.y})`);
    V.domandaG.setAttribute("opacity", "1");
    V.cerchio.setAttribute("cx", String(pq.x)); V.cerchio.setAttribute("cy", String(pq.y));
    V.cerchio.setAttribute("opacity", "0");
    V.cerchio.style.setProperty("transform", "scale(0)");
    for (const p of sc.porzioni) {
      const v = V.punti[p.id];
      const attiva = s.fonti.includes(p.fonte);
      v.c.style.setProperty("opacity", attiva ? "1" : "0.12");
      v.c.setAttribute("fill", C(v.vecchia ? "errore" : "dato", "chiaro"));
      v.c.setAttribute("stroke", C(v.vecchia ? "errore" : "dato"));
    }
    scriviMisure(null);
    scriviBolla(null, null);
  }
  function aggiornaComandi() {
    const vis = new Set(s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    inK.value = String(s.k);
    valK.textContent = s.riordino ? riempi(T.k_riordino, { n: sc.riordino.candidati, m: sc.riordino.tenuti }) : String(s.k);
    bottModo.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.modo)));
    for (const f of sc.fonti) inFonti[f.id].checked = s.fonti.includes(f.id);
    inNonSo.checked = s.non_so;
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    const vivo = (cls, testo) => h("div", { class: `esito-scheda ${cls}`, "aria-live": "polite" }, h("div", {}, testo));
    if (fase !== "fatto") figli.push(vivo("neutro", fase === "corsa" ? T.in_corso : T.in_attesa));
    else {
      const r = rispondi(sc, s);
      const ruolo = ruoloEsito(r.esito);
      figli.push(vivo(ruolo === "errore" ? "male" : ruolo, r.nota));
      figli.push(h("h4", {}, E.risposta), h("p", { class: "ms-riga" }, r.testo));
      const { lista } = cerca(sc, s);
      figli.push(h("p", { class: "ms-riga" }, lista.length ? riempi(T.recuperate, { n: lista.length }) : T.nessuna_porzione));
      for (const c of r.citazioni) {
        const id = lista[c - 1];
        figli.push(h("div", { class: `ms-cit ${ruoloPorzione(sc, s, id)}` }, `[${c}] ${sc.porzioni.find((p) => p.id === id).testo}`));
      }
      figli.push(h("p", { class: "ms-nota" }, T.nota_misure));
      if (s.domanda === "q_onlus") figli.push(h("h4", {}, E.titolo_confronto), h("p", { class: "ms-riga" }, T.confronto_rag), h("p", { class: "ms-riga" }, T.confronto_memoria));
    }
    figli.push(h("p", { class: "ms-nota" }, E.avviso_dimensioni));
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ animazione
  async function avvia() {
    R.annulla();
    fase = "corsa";
    disegnaFermo();
    aggiornaComandi();
    disegnaDestra();
    const gen = R.generazione;
    const pq = inScena(sc, q());
    if (!(await R.pulsa(V.domandaG, { scala: 1.4 }))) return false;
    const { candidati, lista } = cerca(sc, s);
    const linee = {};
    const linea = (id, ruolo) => {
      const a = V.punti[id].q;
      const l = s_("line", { x1: pq.x, y1: pq.y, x2: a.x, y2: a.y, stroke: C(ruolo), "stroke-width": 2 });
      V.linee.append(l);
      linee[id] = l;
      return R.traccia(l, distanza(pq, a), { durata: TM.ms_linea });
    };
    if (s.modo === "parole") {
      // parole chiave: si accendono solo i puntini che contengono le parole della domanda
      const accesi = candidati.map((id) => R.pulsa(V.punti[id].c, { scala: 1.6 }));
      if (!(await Promise.all(accesi)).every(Boolean)) return false;
    } else {
      if (s.modo === "ibrida" && q().filtro_esatto) {
        const esatti = sc.porzioni.filter((p) => s.fonti.includes(p.fonte) && p.parole.includes(q().filtro_esatto));
        for (const p of esatti) { V.punti[p.id].c.setAttribute("stroke", C("ok", "testo")); await R.pulsa(V.punti[p.id].c, { scala: 1.8 }); }
      }
      // il cerchio si allarga dalla domanda fino all'ultima porzione presa
      const raggio = Math.max(G.punto_r * 2, ...candidati.map((id) => distanza(pq, V.punti[id].q) + G.punto_r + 4));
      V.cerchio.setAttribute("r", String(raggio));
      V.cerchio.setAttribute("opacity", "1");
      if (!(await R.anima(V.cerchio, [{ transform: "scale(0)" }, { transform: "scale(1)" }], { durata: TM.ms_cerchio, curva: kit.CURVE.muove }))) return false;
    }
    if (s.riordino) {
      // 20 candidate collegate in grigio; il riordino spegne quelle fuori tema e tiene le migliori
      if (!(await Promise.all(candidati.map((id) => linea(id, "neutro")))).every(Boolean)) return false;
      const via = candidati.filter((id) => !lista.includes(id)).map((id) => R.anima(linee[id], [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }));
      // il cerchio si stringe sulle porzioni tenute dal riordino
      const r1 = Number(V.cerchio.getAttribute("r"));
      const r2 = Math.max(G.punto_r * 2, ...lista.map((id) => distanza(pq, V.punti[id].q) + G.punto_r + 4));
      if (s.modo !== "parole" && r1 > 0) via.push(R.anima(V.cerchio, [{ transform: "scale(1)" }, { transform: `scale(${Math.round((r2 / r1) * 1000) / 1000})` }], { durata: D.lunga, curva: kit.CURVE.muove }));
      if (!(await Promise.all(via)).every(Boolean)) return false;
    }
    // oltre le righe dell'elenco le porzioni si collegano tutte insieme (sono nel contesto, ma non c'e' posto per scriverle)
    const oltre = lista.slice(sc.righe_lista).filter((id) => !linee[id]).map((id) => { V.punti[id].c.setAttribute("fill", C(ruoloPorzione(sc, s, id))); return linea(id, ruoloPorzione(sc, s, id)); });
    if (!(await Promise.all(oltre)).every(Boolean)) return false;
    for (let k = 0; k < Math.min(lista.length, sc.righe_lista); k++) {
      const id = lista[k];
      const ruolo = ruoloPorzione(sc, s, id);
      if (linee[id]) linee[id].setAttribute("stroke", C(ruolo));
      else if (!(await linea(id, ruolo))) return false;
      V.punti[id].c.setAttribute("fill", C(ruolo));
      const tok = s_("circle", { r: 7, fill: C(ruolo, "testo"), stroke: C("carta"), "stroke-width": 2 });
      V.volanti.append(tok);
      const tr = kit.tracciato(segmentiVolo(sc, id, k));
      R.posiziona(tok, tr.inizio);
      if (!(await R.viaggia(tok, tr, { durata: TM.ms_volo }))) return false;
      tok.remove();
      const g = riga(k, id);
      R.anima(g, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.breve * 2 });
    }
    if (lista.length > sc.righe_lista) V.altre.textContent = plurale(T, "altre", lista.length - sc.righe_lista);
    if (!lista.length) { V.altre.setAttribute("y", String(yRiga(0) + 18)); V.altre.textContent = T.lista_vuota; }
    // le misure contano
    const m = misura(sc, s);
    const conti = ["precisione", "richiamo"].map((k, i) => {
      const v = m[k];
      if (v === null) { V.misure[i].valore.textContent = T.nessun_valore; return Promise.resolve(true); }
      return Promise.all([
        R.anima(V.misure[i].barra, [{ transform: "scaleX(0)" }, { transform: `scaleX(${v})` }], { durata: TM.ms_misure }),
        R.contatore(V.misure[i].valore, 0, Math.round(v * 100), { durata: TM.ms_misure, formatta: (n) => formattaMisura(sc, n / 100) }),
      ]).then((x) => x.every(Boolean));
    });
    if (!(await Promise.all(conti)).every(Boolean)) return false;
    scriviMisure(m);
    const r = rispondi(sc, s);
    scriviBolla(r.testo, ruoloEsito(r.esito));
    const comparsa = R.anima(V.bollaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
    const usata = r.usata && V.righe.querySelector(`[data-riga="${r.usata}"]`);
    if (!(await Promise.all([comparsa, usata ? (r.esito === "giusta" ? R.pulsa(usata, { scala: 1.04 }) : R.scuoti(usata)) : true])).every(Boolean)) return false;
    if (gen !== R.generazione) return false;
    fase = "fatto";
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    Object.assign(s, diff);
    aggiornaComandi();
    return avvia();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    domandaDi(sc, nuovo.domanda);
    if (!Array.isArray(nuovo.fonti) || nuovo.fonti.some((f) => !sc.fonti.some((x) => x.id === f))) throw new Error("stato_animazione: fonti non valide");
    if (!(Number.isInteger(nuovo.k) && nuovo.k >= sc.k.min && nuovo.k <= sc.k.max)) throw new Error("stato_animazione: k fuori dai limiti");
    if (!MODI.includes(nuovo.modo)) throw new Error(`stato_animazione: modo sconosciuto «${nuovo.modo}»`);
    for (const k of ["riordino", "non_so"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} deve essere booleano`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo, { fonti: [...nuovo.fonti], comandi: [...nuovo.comandi] });
    fase = "attesa";
    disegnaFermo();
    aggiornaComandi();
    disegnaDestra();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, cerca: () => cerca(sc, s), regia: R, avvia },
  };
}
