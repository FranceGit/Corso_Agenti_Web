// Lezione interattiva "Sintesi: il blueprint di un agente CRM" (P8.6), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Un esempio: l'agente che qualifica i lead del modulo web
// e prepara il primo contatto. Una sola composizione, la tavola:
//  - in alto le regole non negoziabili, sotto otto parti del progetto: ognuna mostra il blocco scelto e un semaforo
//    (con icona e parola, mai solo colore). Scegliere un blocco lo fa volare nella sua parte;
//  - fili tratteggiati collegano le parti che devono essere coerenti fra loro (le regole incrociate);
//  - «Verifica coerenza»: una linea di controllo passa sulla tavola, i semafori cambiano al suo passaggio, i fili delle
//    regole incrociate violate si accendono di rosso con un segnale; gli esiti stanno nel pannello SOTTO la tavola
//    (mai sopra i blocchi), con scorrimento interno;
//  - vista SDD: le parti si rimpiccioliscono e viaggiano nelle colonne regole, specifica, piano, passi e operazioni.
// Testi e regole dallo scenario.

const COMPONENTE = "blueprint_crm";
const PASSI = ["regole_kpi", "autonomia_processo", "strumenti_memoria", "qualita_governance", "assembla", "riassunto"];
const VISTE = ["tavola", "sdd"];
const PX = { titolo: 15, testo: 14 };
/** Comandi visibili nella finestra 3 per ogni passo. */
const COMANDI = {
  regole_kpi: ["verifica", "parte", "blocchi"],
  autonomia_processo: ["verifica", "parte", "blocchi"],
  strumenti_memoria: ["verifica", "parte", "blocchi"],
  qualita_governance: ["verifica", "difettoso", "parte", "blocchi"],
  assembla: ["verifica", "vista", "parte", "blocchi"],
  riassunto: ["verifica", "vista", "esempio"],
};
const LUCE = { attesa: "neutro", vuoto: "neutro", verde: "ok", giallo: "avviso", rosso: "errore" };

const STILE = `
.lz-${COMPONENTE} .bp-gruppo { display: grid; gap: 8px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bp-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .bp-gruppo label.bp-scelta { display: grid; gap: 4px; font-size: 14px; font-weight: 600; }
.lz-${COMPONENTE} .bp-gruppo select { font: inherit; font-size: 14px; padding: 4px 6px; border-radius: 8px; max-width: 100%; }
.lz-${COMPONENTE} .bp-gruppo h4 { margin: 4px 0 2px; }
.lz-${COMPONENTE} .bp-gruppo label.bp-riga { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; font-size: 14px; font-weight: 600; }
.lz-${COMPONENTE} .esiti-verifica { margin-top: 6px; border-top: 1px solid var(--ka-linea); padding: 6px 4px 0; }
.lz-${COMPONENTE} .esiti-verifica h4 { margin: 0 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--ka-tenue); }
.lz-${COMPONENTE} .esiti-verifica .punteggio { font-weight: 700; font-size: 14px; color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .esiti-verifica .bp-nota { font-size: 14px; color: var(--ka-tenue); margin: 0; }
.lz-${COMPONENTE} .esiti-elenco { display: grid; gap: 4px; margin-top: 4px; max-height: 96px; overflow-y: auto; padding-right: 4px; }
.lz-${COMPONENTE} .esiti-elenco div { font-size: 13px; padding: 4px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .esiti-elenco .rosso { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .esiti-elenco .giallo { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .esiti-elenco .verde { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .bp-elenco { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .bp-elenco div { font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .bp-nota { font-size: 13px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Insieme dei tratti dei blocchi scelti. */
export function tratti(sc, scelte) {
  const out = new Set();
  for (const sez of sc.sezioni) {
    const b = sez.blocchi.find((x) => x.id === scelte[sez.id]);
    if (b) for (const tr of b.tratti) out.add(tr);
  }
  return out;
}
/** Verifica di coerenza: avvisi (regole scattate), semaforo per parte, conteggio delle parti verdi. */
export function valutaBlueprint(sc, scelte) {
  const tr = tratti(sc, scelte);
  const avvisi = sc.regole.filter((r) => r.quando.every((x) => tr.has(x)) && !r.salvo.some((x) => tr.has(x)));
  const semafori = {};
  for (const sez of sc.sezioni) {
    if (!scelte[sez.id]) { semafori[sez.id] = "vuoto"; continue; }
    const suoi = avvisi.filter((r) => r.sezioni.includes(sez.id));
    semafori[sez.id] = suoi.some((r) => r.gravita === "rosso") ? "rosso" : suoi.length ? "giallo" : "verde";
  }
  const verdi = Object.values(semafori).filter((x) => x === "verde").length;
  return { avvisi, semafori, verdi, totale: sc.sezioni.length, coerente: verdi === sc.sezioni.length };
}
/** Le regole incrociate: fra due parti diverse (i fili della tavola). */
export function regoleIncrociate(sc) {
  return sc.regole.filter((r) => new Set(r.sezioni).size === 2);
}
/** Fili accesi: regole incrociate violate dalle scelte. */
export function filiAccesi(sc, scelte) {
  const ids = new Set(valutaBlueprint(sc, scelte).avvisi.map((r) => r.id));
  return regoleIncrociate(sc).filter((r) => ids.has(r.id)).map((r) => r.id);
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 324 },
    regole: { x: 16, y: 12, w: 568, h: 44 },
    parte: { x0: 16, passo: 142, y: [70, 198], w: 136, h: 108, per_riga: 4, breve_dy: 46, breve_passo: 17, luce_dy: 96, stato_dy: 101 },
    chip: { w: 104, h: 46 },
    sdd: { x0: 12, passo: 116, w: 112, testa: { y: 8, h: 40 }, y0: 56, passo_y: 54, fondo_y: 4, fondo_h: 312 },
    corsie: { alto: [62], mezzo: [182, 186, 190, 194], basso: [310, 316] },
    porta_passo: 28,
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export const DIMENSIONI = { w: F.vb.w, h: F.vb.h, boxW: F.parte.w, boxH: F.parte.h };
export function sceltaFormato() { return "unico"; }
export function limiti() { return { breve: { max: F.parte.w - 20, righe: 3, px: PX.testo }, nota_sdd: { max: F.sdd.w - 16, righe: 4 } }; }
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
/** Riga e colonna di una parte nella tavola (le regole stanno a parte, in alto). */
function cella(sc, id) {
  const i = sc.sezioni.findIndex((s) => s.id === id);
  if (i < 0) throw new Error(`parte sconosciuta: ${id}`);
  if (i === 0) return null;
  return { riga: Math.floor((i - 1) / F.parte.per_riga), col: (i - 1) % F.parte.per_riga };
}
/** Riquadro di una parte nella vista data (tavola: forma piena; sdd: gettone). */
export function riquadroParte(sc, id, vista) {
  if (vista === "tavola") {
    const c = cella(sc, id);
    if (!c) return { ...F.regole };
    return { x: F.parte.x0 + c.col * F.parte.passo, y: F.parte.y[c.riga], w: F.parte.w, h: F.parte.h };
  }
  const i = sc.sdd.findIndex((col) => col.sezioni.includes(id));
  if (i < 0) throw new Error(`parte ${id} fuori dalle colonne SDD`);
  const k = sc.sdd[i].sezioni.indexOf(id);
  return { x: F.sdd.x0 + i * F.sdd.passo + (F.sdd.w - F.chip.w) / 2, y: F.sdd.y0 + k * F.sdd.passo_y, w: F.chip.w, h: F.chip.h };
}
export function posizioni(sc, vista) {
  return Object.fromEntries(sc.sezioni.map((s) => [s.id, riquadroParte(sc, s.id, vista)]));
}
export const boxColonna = (i) => ({ x: F.sdd.x0 + i * F.sdd.passo, y: F.sdd.fondo_y, w: F.sdd.w, h: F.sdd.fondo_h });
/**
 * Percorsi dei fili (uno per regola incrociata): escono dal bordo della parte, corrono in un canale fra le righe
 * (ognuno nella sua corsia) ed entrano nell'altra parte; dalle regole scendono nello spazio fra due colonne.
 * Restituisce [{ id, sezioni, segmenti }] con segmenti per kit.tracciato.
 */
export function fili(sc) {
  const incr = regoleIncrociate(sc);
  const lati = {}; // "parte|lato" -> elenco dei fili che escono da lì
  const piani = incr.map((r) => {
    const [a, b] = [...new Set(r.sezioni)];
    const ca = cella(sc, a), cb = cella(sc, b);
    let tipo, ends;
    if (!ca || !cb) {
      const x = ca ? a : b, cx = cella(sc, x);
      tipo = cx.riga === 0 ? "regole_alto" : "regole_mezzo";
      ends = [[x, "su"]];
    } else if (ca.riga !== cb.riga) { tipo = "mezzo"; const [r1, r2] = ca.riga === 0 ? [a, b] : [b, a]; ends = [[r1, "giu"], [r2, "su"]]; }
    else { tipo = ca.riga === 0 ? "alto" : "basso"; ends = [[a, ca.riga === 0 ? "su" : "giu"], [b, ca.riga === 0 ? "su" : "giu"]]; }
    for (const [p, lato] of ends) (lati[`${p}|${lato}`] ||= []).push(r.id);
    return { r, tipo, ends };
  });
  const porta = (p, lato, id) => {
    const elenco = lati[`${p}|${lato}`], i = elenco.indexOf(id), q = riquadroParte(sc, p, "tavola");
    return q.x + q.w / 2 + (i - (elenco.length - 1) / 2) * F.porta_passo;
  };
  const usate = { alto: 0, mezzo: 0, basso: 0 };
  const corsia = (canale) => {
    const c = F.corsie[canale];
    if (usate[canale] >= c.length) throw new Error(`fili: corsie del canale ${canale} esaurite`);
    return c[usate[canale]++];
  };
  const L = (p, q) => ({ linea: [p, q] });
  return piani.map(({ r, tipo, ends }) => {
    const yGiu = (p) => { const q = riquadroParte(sc, p, "tavola"); return q.y + q.h; };
    const ySu = (p) => riquadroParte(sc, p, "tavola").y;
    let pts;
    if (tipo === "regole_alto") { const [p] = ends[0]; const x = porta(p, "su", r.id); pts = [{ x, y: F.regole.y + F.regole.h }, { x, y: ySu(p) }]; }
    else if (tipo === "regole_mezzo") {
      const [p] = ends[0], c = cella(sc, p), xg = c.col === 0 ? F.parte.x0 / 2 : F.parte.x0 + c.col * F.parte.passo - (F.parte.passo - F.parte.w) / 2;
      const y = corsia("mezzo"), x = porta(p, "su", r.id);
      pts = [{ x: xg, y: F.regole.y + F.regole.h }, { x: xg, y }, { x, y }, { x, y: ySu(p) }];
    } else {
      const canale = tipo, y = corsia(canale);
      const [[p1, l1], [p2, l2]] = ends;
      const x1 = porta(p1, l1, r.id), x2 = porta(p2, l2, r.id);
      const y1 = l1 === "giu" ? yGiu(p1) : ySu(p1), y2 = l2 === "giu" ? yGiu(p2) : ySu(p2);
      pts = [{ x: x1, y: y1 }, { x: x1, y }, { x: x2, y }, { x: x2, y: y2 }];
    }
    const segmenti = [];
    for (let i = 1; i < pts.length; i++) if (Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) > 0.01) segmenti.push(L(pts[i - 1], pts[i]));
    return { id: r.id, sezioni: [...new Set(r.sezioni)], segmenti };
  });
}
/** Il blocco scelto vola dal bordo destro (lato della finestra 3) al centro della parte. */
export function tracciatoBlocco(sc, id, vista) {
  const q = riquadroParte(sc, id, vista), arrivo = { x: q.x + q.w / 2, y: q.y + q.h / 2 };
  const p = { x: F.vb.w - 12, y: arrivo.y };
  return [{ cubica: [p, { x: p.x - 40, y: p.y - 30 }, { x: arrivo.x + 60, y: arrivo.y - 30 }, arrivo] }];
}

/** Etichette (fisse e testi più larghi possibili) per le prove di geometria. Coordinate nel viewBox. */
export function geometriaEtichette(sc, kit) {
  const T = sc.testi;
  const out = [];
  const add = (o) => out.push({ px: PX.testo, anchor: "start", ...o });
  const stati = ["stato_attesa", "stato_vuoto", "stato_verde", "stato_giallo", "stato_rosso"];
  const [regole, ...otto] = sc.sezioni;
  // regole (tavola)
  const R = F.regole, rr = box(R);
  add({ id: "nome_regole", vista: "tavola", x: R.x + 36, y: R.y + 27, testo: regole.nome, px: PX.titolo, grassetto: true, riquadro: rr });
  for (const b of [...regole.blocchi.map((x) => x.breve), T.vuota_breve]) add({ id: `breve_regole_${b}`, vista: "tavola", alt: "breve_regole", gruppo: b, x: R.x + xBreveRegole(sc, kit), y: R.y + 27, testo: b, riquadro: rr });
  for (const k of stati) add({ id: `stato_regole_${k}`, vista: "tavola", alt: "stato_regole", gruppo: k, x: R.x + R.w - 34, y: R.y + 27, anchor: "end", testo: T[k], riquadro: rr });
  // otto parti (tavola)
  for (const sez of otto) {
    const q = riquadroParte(sc, sez.id, "tavola"), rq = box(q);
    add({ id: `nome_${sez.id}`, vista: "tavola", x: q.x + 32, y: q.y + 25, testo: sez.nome_breve, px: PX.titolo, grassetto: true, riquadro: rq });
    for (const b of [...sez.blocchi.map((x) => x.breve), T.vuota_breve]) kit.aCapoPx(b, PX.testo, limiti().breve.max).forEach((riga, j) => add({ id: `breve_${sez.id}_${b}_${j}`, vista: "tavola", alt: `breve_${sez.id}`, gruppo: b, x: q.x + 10, y: q.y + F.parte.breve_dy + j * F.parte.breve_passo, testo: riga, riquadro: rq }));
    for (const k of stati) add({ id: `stato_${sez.id}_${k}`, vista: "tavola", alt: `stato_${sez.id}`, gruppo: k, x: q.x + 30, y: q.y + F.parte.stato_dy, testo: T[k], riquadro: rq });
  }
  // vista SDD: testate, gettoni, nota dei passi
  sc.sdd.forEach((col, i) => {
    const c = boxColonna(i), rc = box(c);
    add({ id: `testa_${col.id}`, vista: "sdd", x: c.x + c.w / 2, y: F.sdd.testa.y + 26, anchor: "middle", testo: col.nome_breve, px: PX.titolo, grassetto: true, riquadro: rc });
    if (!col.sezioni.length) kit.aCapoPx(T.tasks_nota, PX.testo, limiti().nota_sdd.max).forEach((riga, j) => add({ id: `nota_${col.id}_${j}`, vista: "sdd", x: c.x + c.w / 2, y: F.sdd.y0 + 22 + j * 18, anchor: "middle", testo: riga, riquadro: rc }));
  });
  for (const sez of sc.sezioni) {
    const q = riquadroParte(sc, sez.id, "sdd");
    add({ id: `chip_${sez.id}`, vista: "sdd", x: q.x + 8, y: q.y + 20, testo: sez.nome_breve, riquadro: box(q) });
  }
  return out;
}
/** Dove comincia il blocco scelto nella striscia delle regole: dopo il nome, con un margine. */
export function xBreveRegole(sc, kit) {
  return Math.ceil((36 + kit.larghezzaStimata(sc.sezioni[0].nome, PX.titolo, { grassetto: true }) + 16) / 4) * 4;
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
  const lingua = contesto.lingua;
  if (!lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const num = (x) => x.toLocaleString(lingua);
  const sezione = Object.fromEntries(sc.sezioni.map((x) => [x.id, x]));
  const etichettaParte = (sez) => (sez.id === sc.sezioni[0].id ? `${sez.numero} ${sez.nome_breve}` : `${sez.numero} · ${sez.nome_breve}`);
  const s = { passo: PASSI[0], vista: "tavola", scelte: {}, sezione_aperta: sc.sezioni[0].id, verificato: false };
  let inVerifica = false;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const segVista = h("div", { class: "segmentato", role: "group", "aria-label": E.vista }, ...VISTE.map((v) => h("button", { "data-v": v, onclick: () => cambiaVista(v) }, E[`vista_${v}`])));
  const selParte = h("select", { "aria-label": E.parte, onchange: (e) => apri(e.target.value) }, ...sc.sezioni.map((x) => h("option", { value: x.id }, etichettaParte(x))));
  const blocchiG = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.blocchi });
  const pezzi = {
    verifica: h("button", { class: "btn btn-primario", onclick: () => verifica() }, E.verifica),
    parte: h("label", { class: "bp-riga" }, h("span", {}, E.parte), selParte),
    blocchi: blocchiG,
    vista: segVista,
    difettoso: h("button", { class: "btn", onclick: () => carica({ ...sc.preset.difettoso }) }, E.difettoso),
    esempio: h("button", { class: "btn", onclick: () => carica({ ...sc.preset.esempio }) }, E.esempio),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), h("div", { class: "bp-gruppo" }, ...Object.values(pezzi)));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  const esiti = h("section", { class: "esiti-verifica", "aria-live": "polite", "aria-label": E.titolo_avvisi });
  scena.append(S.svg, esiti);
  const geo = geometriaEtichette(sc, kit);
  const xBr = xBreveRegole(sc, kit);
  const testoLoc = (x, y, testo, o = {}) => tx({ x, y, "text-anchor": o.anchor || "start", "font-size": o.px || PX.testo, "font-weight": o.peso || 500, fill: o.fill || C("inchiostro") }, testo);
  const V = {};
  // fondo della vista SDD: colonne con le testate
  V.colonne = sc.sdd.map((col, i) => {
    const c = boxColonna(i), ru = col.operazioni ? "avviso" : "agente";
    const testa = geo.find((e) => e.id === `testa_${col.id}`);
    const g = s_("g", {}, s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 12, fill: C(ru, "chiaro"), stroke: C(ru), "stroke-width": 1.5, "stroke-dasharray": col.operazioni ? "6 4" : "none" }),
      testoLoc(testa.x, testa.y, testa.testo, { anchor: "middle", px: PX.titolo, peso: 700, fill: C(ru, "testo") }),
      ...geo.filter((e) => e.id.startsWith(`nota_${col.id}_`)).map((e) => testoLoc(e.x, e.y, e.testo, { anchor: "middle", fill: C("tenue") })));
    return g;
  });
  V.sdd = s_("g", {}, ...V.colonne);
  // fili delle regole incrociate
  const FILI = fili(sc);
  V.fili = FILI.map((f) => {
    const tr = kit.tracciato(f.segmenti);
    const linea = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "4 4", "stroke-linecap": "round" });
    const acceso = s_("path", { d: tr.d, fill: "none", stroke: C("errore"), "stroke-width": 3, "stroke-linecap": "round", opacity: 0 });
    const m = tr.punto(0.5);
    const segnale = s_("g", { opacity: 0 }, s_("circle", { cx: m.x, cy: m.y, r: 8, fill: C("errore") }), s_("path", { d: `M${m.x},${m.y - 4.5} v5 M${m.x},${m.y + 2.6} v1`, stroke: C("carta"), "stroke-width": 2.2, "stroke-linecap": "round" }));
    return { ...f, tr, linea, acceso, segnale };
  });
  V.filiG = s_("g", {}, ...V.fili.map((f) => f.linea), ...V.fili.map((f) => f.acceso));
  V.segnaliG = s_("g", {}, ...V.fili.map((f) => f.segnale));
  // le parti: forma piena (tavola) e gettone (sdd) nello stesso gruppo che si sposta
  const luce = (cx, cy, r) => {
    const cerchio = s_("circle", { cx, cy, r, "stroke-width": 2 });
    const icona = s_("path", { d: "", fill: "none", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" });
    return { cx, cy, r, cerchio, icona, g: s_("g", {}, cerchio, icona) };
  };
  const ICONE = { verde: (r) => `M${-r * 0.5},0 l${r * 0.35},${r * 0.4} l${r * 0.65},${-r * 0.75}`, rosso: (r) => `M${-r * 0.4},${-r * 0.4} l${r * 0.8},${r * 0.8} M${r * 0.4},${-r * 0.4} l${-r * 0.8},${r * 0.8}`, giallo: (r) => `M0,${-r * 0.55} v${r * 0.6} M0,${r * 0.42} v${r * 0.12}`, attesa: (r) => `M${-r * 0.45},0 h${r * 0.9}`, vuoto: () => "" };
  const pinta = (L, stato) => {
    const ru = LUCE[stato];
    L.cerchio.style.setProperty("fill", stato === "vuoto" ? C("carta") : stato === "attesa" ? C("neutro", "chiaro") : C(ru));
    L.cerchio.style.setProperty("stroke", stato === "vuoto" || stato === "attesa" ? C("neutro") : C(ru));
    L.cerchio.style.setProperty("stroke-dasharray", stato === "vuoto" ? "3 2" : "none");
    L.icona.setAttribute("d", ICONE[stato](L.r).replace(/^M([-\d.]+),([-\d.]+)/, (_, a, b) => `M${L.cx + Number(a)},${L.cy + Number(b)}`).replace(/ M([-\d.]+),([-\d.]+)/g, (_, a, b) => ` M${L.cx + Number(a)},${L.cy + Number(b)}`));
    L.icona.style.setProperty("stroke", stato === "attesa" || stato === "vuoto" ? C("neutro", "testo") : C("carta"));
  };
  const stella = (cx, cy, r) => { const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; p.push(`${Math.round((cx + rr * Math.cos(a)) * 100) / 100},${Math.round((cy + rr * Math.sin(a)) * 100) / 100}`); } return `M${p.join(" L")} Z`; };
  V.parti = Object.fromEntries(sc.sezioni.map((sez, i) => {
    const regole = i === 0;
    const pieno = riquadroParte(sc, sez.id, "tavola");
    const fondo = s_("rect", { x: 0, y: 0, rx: 12, class: "ka-bordo-fuoco", "stroke-width": 2 });
    const piena = s_("g", {});
    const badge = s_("g", {}, s_("circle", { cx: regole ? 18 : 16, cy: regole ? 22 : 20, r: 11, fill: C("agente", "testo") }),
      regole ? s_("path", { d: stella(18, 22, 7), fill: C("carta") }) : testoLoc(16, 25, sez.numero, { anchor: "middle", peso: 700, fill: C("carta") }));
    const nome = regole ? testoLoc(36, 27, sez.nome, { px: PX.titolo, peso: 700 }) : testoLoc(32, 25, sez.nome_breve, { px: PX.titolo, peso: 700 });
    const breve = s_("g", {});
    const lp = regole ? luce(pieno.w - 18, 22, 8) : luce(18, F.parte.luce_dy, 8);
    const stato = regole ? testoLoc(pieno.w - 34, 27, "", { anchor: "end" }) : testoLoc(30, F.parte.stato_dy, "");
    piena.append(badge, nome, breve, lp.g, stato);
    const gett = s_("g", { opacity: 0 });
    const lc = luce(16, 34, 7);
    gett.append(testoLoc(8, 20, sez.nome_breve), lc.g);
    const g = s_("g", {}, fondo, piena, gett);
    R.cliccabile(g, riempi(T.apri_sezione, { nome: sez.nome }), () => apri(sez.id, true));
    return [sez.id, { sez, regole, fondo, piena, gett, breve, lp, lc, stato, g }];
  }));
  V.partiG = s_("g", {}, ...Object.values(V.parti).map((p) => p.g));
  V.scansione = s_("rect", { x: 0, y: 4, width: 6, height: F.vb.h - 8, rx: 3, fill: C("agente"), opacity: 0 });
  V.voli = s_("g", {});
  S.camera.append(V.sdd, V.filiG, V.partiG, V.segnaliG, V.scansione, V.voli);

  const destra = h("aside", { class: "pannello destra", "aria-live": "polite" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  const geom = (el, g) => { for (const [k, v] of Object.entries(g)) el.style.setProperty(k, `${v}px`); };
  function statoLuce(id, v) { return s.verificato && !inVerifica ? v.semafori[id] : s.scelte[id] ? "attesa" : "vuoto"; }
  function scriviBreve(P) {
    const b = P.sez.blocchi.find((x) => x.id === s.scelte[P.sez.id]);
    const t = b ? b.breve : T.vuota_breve;
    const fill = b ? C("inchiostro") : C("tenue");
    P.breve.replaceChildren(...(P.regole ? [testoLoc(xBr, 27, t, { fill })] : kit.aCapoPx(t, PX.testo, limiti().breve.max).slice(0, limiti().breve.righe).map((r, j) => testoLoc(10, F.parte.breve_dy + j * F.parte.breve_passo, r, { fill }))));
  }
  function disegnaParte(P, v, stato = statoLuce(P.sez.id, v)) {
    pinta(P.lp, stato); pinta(P.lc, stato);
    P.stato.textContent = T[`stato_${stato}`];
    P.stato.style.setProperty("fill", stato === "attesa" || stato === "vuoto" ? C("tenue") : C(LUCE[stato], "testo"));
    const aperta = P.sez.id === s.sezione_aperta;
    const ru = stato === "attesa" || stato === "vuoto" ? null : LUCE[stato];
    P.fondo.style.setProperty("fill", P.regole ? C("agente", "chiaro") : C("carta"));
    P.fondo.style.setProperty("stroke", aperta ? C("agente", "testo") : ru ? C(ru) : C("linea"));
    P.fondo.style.setProperty("stroke-width", aperta ? "3.5px" : "2px");
    P.fondo.style.setProperty("stroke-dasharray", s.scelte[P.sez.id] ? "none" : "5 4");
  }
  function disegnaTavola() {
    const v = valutaBlueprint(sc, s.scelte);
    const sdd = s.vista === "sdd";
    for (const P of Object.values(V.parti)) {
      const q = riquadroParte(sc, P.sez.id, s.vista);
      R.posiziona(P.g, { x: q.x, y: q.y });
      geom(P.fondo, { width: q.w, height: q.h });
      P.piena.style.setProperty("opacity", sdd ? "0" : "1");
      P.gett.style.setProperty("opacity", sdd ? "1" : "0");
      scriviBreve(P);
      P.breve.style.setProperty("opacity", "1");
      disegnaParte(P, v);
    }
    V.sdd.style.setProperty("opacity", sdd ? "1" : "0");
    const accesi = s.verificato && !inVerifica ? filiAccesi(sc, s.scelte) : [];
    for (const f of V.fili) {
      const on = accesi.includes(f.id);
      f.linea.style.setProperty("opacity", sdd ? "0" : "1");
      f.acceso.style.setProperty("opacity", !sdd && on ? "1" : "0");
      f.acceso.style.removeProperty("stroke-dasharray");
      f.segnale.style.setProperty("opacity", !sdd && on ? "1" : "0");
    }
    V.scansione.style.setProperty("opacity", "0");
  }
  function disegnaEsiti() {
    const v = valutaBlueprint(sc, s.scelte);
    const figli = [h("h4", {}, E.titolo_avvisi)];
    if (inVerifica) figli.push(h("p", { class: "bp-nota" }, T.in_verifica));
    else if (!s.verificato) figli.push(h("p", { class: "bp-nota" }, T.non_verificato));
    else {
      const rossi = v.avvisi.filter((r) => r.gravita === "rosso").length;
      figli.push(h("div", { class: "punteggio" }, riempi(T.conto_verifica, { n: num(v.verdi), tot: num(v.totale), fili: num(filiAccesi(sc, s.scelte).length), rossi: num(rossi) })));
      const nomi = (ids) => ids.map((id) => sezione[id].nome).join(", ");
      const vuote = sc.sezioni.filter((x) => v.semafori[x.id] === "vuoto");
      figli.push(h("div", { class: "esiti-elenco" },
        ...(v.coerente ? [h("div", { class: "verde" }, T.coerente)] : []),
        ...v.avvisi.map((r) => h("div", { class: r.gravita }, `${r.gravita === "rosso" ? E.gravita_rosso : E.gravita_giallo}: ${riempi(T.avviso, { testo: r.testo, sezioni: nomi(r.sezioni), fonte: r.fonte })}`)),
        ...vuote.map((x) => h("div", { class: "giallo" }, `${x.nome}: ${T.vuota}`))));
    }
    esiti.replaceChildren(...figli);
  }
  function disegnaDestra() {
    const sez = sezione[s.sezione_aperta];
    const b = sez.blocchi.find((x) => x.id === s.scelte[sez.id]);
    const figli = [
      h("h3", {}, E.titolo_destra),
      h("div", { class: "esito-scheda neutro" }, h("div", {}, `${sez.numero} · ${sez.nome}`)),
      h("p", {}, sez.riepilogo),
      h("div", { class: "bp-elenco" }, h("div", {}, b ? `${T.blocco_scelto}: ${b.testo}` : T.nessun_blocco)),
      h("p", { class: "bp-nota" }, riempi(T.collegamento, { pillole: sez.pillole })),
    ];
    if (s.vista === "sdd") figli.push(h("h4", {}, E.titolo_sdd), h("div", { class: "bp-elenco" }, ...sc.sdd.map((col) => h("div", {}, `${col.nome}: ${col.sezioni.length ? col.sezioni.map((id) => sezione[id].nome_breve).join(", ") : T.tasks_nota}`))));
    figli.push(h("p", { class: "bp-nota" }, T.nota_exp));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const vis = COMANDI[s.passo];
    for (const [k, el] of Object.entries(pezzi)) el.classList.toggle("nascosto", !vis.includes(k));
    segVista.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === s.vista)));
    selParte.value = s.sezione_aperta;
    const sez = sezione[s.sezione_aperta];
    blocchiG.replaceChildren(...sez.blocchi.map((b) => h("button", { "data-v": b.id, "aria-pressed": String(s.scelte[sez.id] === b.id), onclick: () => scegli(sez.id, b.id) }, b.breve)));
  }
  function fermo() {
    R.annulla();
    inVerifica = false;
    V.voli.replaceChildren();
    disegnaTavola();
    aggiornaComandi();
    disegnaEsiti();
    disegnaDestra();
  }

  // ------------------------------------------------ azioni e animazioni
  function apri(id, dallaScena) {
    if (!sezione[id]) throw new Error(`parte sconosciuta: ${id}`);
    s.sezione_aperta = id;
    const v = valutaBlueprint(sc, s.scelte);
    for (const P of Object.values(V.parti)) disegnaParte(P, v);
    aggiornaComandi();
    disegnaDestra();
    if (dallaScena) R.pulsa(V.parti[id].g, { scala: 1.03 });
  }
  /** Fa volare un blocco nella parte e poi ne scrive il testo. */
  async function vola(id) {
    const P = V.parti[id];
    const tr = kit.tracciato(tracciatoBlocco(sc, id, s.vista));
    const g = s_("rect", { x: -26, y: -9, width: 52, height: 18, rx: 6, fill: C("azione"), stroke: C("azione", "testo"), "stroke-width": 1.5 });
    V.voli.append(g);
    R.posiziona(g, tr.inizio);
    P.breve.style.setProperty("opacity", "0");
    const ok = await R.viaggia(g, tr, { durata: D.viaggio * 0.7 });
    g.remove();
    if (!ok) return false;
    R.anima(P.breve, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    R.pulsa(P.g, { scala: 1.04 });
    return true;
  }
  async function scegli(id, b) {
    s.scelte = { ...s.scelte, [id]: b };
    s.verificato = false;
    fermo();
    await vola(id);
  }
  async function carica(scelte) {
    s.scelte = { ...scelte };
    s.verificato = false;
    fermo();
    const gen = R.generazione;
    for (const P of Object.values(V.parti)) P.breve.style.setProperty("opacity", "0");
    for (const sez of sc.sezioni) {
      if (gen !== R.generazione) return;
      if (s.scelte[sez.id]) { if (!(await vola(sez.id))) return; }
      else { R.anima(V.parti[sez.id].breve, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve }); if (!(await R.attendi(D.riga))) return; }
    }
  }
  async function verifica() {
    s.verificato = true;
    fermo();
    inVerifica = true;
    disegnaTavola();
    disegnaEsiti();
    const gen = R.generazione;
    const v = valutaBlueprint(sc, s.scelte);
    // la linea di controllo passa da sinistra a destra; ogni semaforo cambia quando la linea arriva al centro della parte
    const durata = D.lunga * 2;
    V.scansione.style.setProperty("opacity", "0.5");
    const corsa = R.anima(V.scansione, [{ transform: "translate(0px, 0px)" }, { transform: `translate(${F.vb.w - 6}px, 0px)` }], { durata, curva: kit.CURVE.lineare });
    const ordine = Object.values(V.parti).map((P) => { const q = riquadroParte(sc, P.sez.id, s.vista); return { P, x: q.x + q.w / 2 }; }).sort((a, b) => a.x - b.x);
    let t = 0;
    for (const { P, x } of ordine) {
      const arrivo = (x / (F.vb.w - 6)) * durata;
      if (arrivo > t && !(await R.attendi(arrivo - t))) return;
      t = Math.max(t, arrivo);
      if (gen !== R.generazione) return;
      disegnaParte(P, v, v.semafori[P.sez.id]);
      R.pulsa(P.lp.g, { scala: 1.3 }); R.pulsa(P.lc.g, { scala: 1.3 });
    }
    if (!(await corsa) || gen !== R.generazione) return;
    V.scansione.style.setProperty("opacity", "0");
    // i fili delle regole incrociate violate si accendono uno alla volta
    if (s.vista === "tavola") {
      for (const id of filiAccesi(sc, s.scelte)) {
        const f = V.fili.find((x) => x.id === id);
        f.acceso.style.setProperty("opacity", "1");
        if (!(await R.traccia(f.acceso, f.tr.lunghezza, { durata: D.lunga }))) return;
        f.segnale.style.setProperty("opacity", "1");
        R.pulsa(f.segnale, { scala: 1.3 });
        for (const id2 of f.sezioni) R.scuoti(V.parti[id2].g, { ampiezza: 4 });
        if (!(await R.attendi(D.breve)) || gen !== R.generazione) return;
      }
    }
    inVerifica = false;
    disegnaEsiti();
  }
  async function cambiaVista(vn) {
    if (vn === s.vista) return;
    const da = s.vista;
    s.vista = vn;
    fermo();
    const gen = R.generazione;
    const sdd = vn === "sdd";
    // si riparte dalla vista di prima e si viaggia verso la nuova
    const viaggi = Object.values(V.parti).map((P) => {
      const a = riquadroParte(sc, P.sez.id, da), b = riquadroParte(sc, P.sez.id, vn);
      R.posiziona(P.g, { x: a.x, y: a.y });
      geom(P.fondo, { width: a.w, height: a.h });
      P.piena.style.setProperty("opacity", sdd ? "1" : "0");
      P.gett.style.setProperty("opacity", sdd ? "0" : "1");
      const tr = kit.tracciato([{ linea: [{ x: a.x, y: a.y }, { x: b.x, y: b.y }] }]);
      return Promise.all([
        R.anima(P.piena, [{ opacity: sdd ? 0 : 1 }], { durata: D.media }),
        R.viaggia(P.g, tr, { durata: D.lunga }),
        R.trasforma(P.fondo, { width: `${b.w}px`, height: `${b.h}px` }, { durata: D.lunga }),
      ]).then(() => R.anima(P.gett, [{ opacity: sdd ? 1 : 0 }], { durata: D.media }));
    });
    V.sdd.style.setProperty("opacity", sdd ? "0" : "1");
    for (const f of V.fili) { f.linea.style.setProperty("opacity", sdd ? "1" : "0"); f.acceso.style.setProperty("opacity", "0"); f.segnale.style.setProperty("opacity", "0"); }
    R.anima(V.sdd, [{ opacity: sdd ? 1 : 0 }], { durata: D.lunga });
    for (const f of V.fili) R.anima(f.linea, [{ opacity: sdd ? 0 : 1 }], { durata: D.media });
    const ok = (await Promise.all(viaggi)).every(Boolean);
    if (!ok || gen !== R.generazione) return;
    disegnaTavola();
  }

  function applica(nuovo) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(nuovo || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const n = { ...s, ...(nuovo || {}) };
    if (!PASSI.includes(n.passo)) throw new Error(`stato_animazione: passo sconosciuto «${n.passo}»`);
    if (!VISTE.includes(n.vista)) throw new Error(`stato_animazione: vista sconosciuta «${n.vista}»`);
    if (!sezione[n.sezione_aperta]) throw new Error(`stato_animazione: sezione sconosciuta «${n.sezione_aperta}»`);
    for (const [id, b] of Object.entries(n.scelte || {})) {
      if (!sezione[id]) throw new Error(`stato_animazione: sezione sconosciuta «${id}»`);
      if (!sezione[id].blocchi.some((x) => x.id === b)) throw new Error(`stato_animazione: blocco sconosciuto «${b}» in «${id}»`);
    }
    if (typeof n.verificato !== "boolean") throw new Error("stato_animazione: verificato non booleano");
    Object.assign(s, n, { scelte: { ...(n.scelte || {}) } });
    fermo();
  }

  applica({});
  return { applica, distruggi() { R.annulla(); }, _prova: { stato: s, regia: R, valuta: () => valutaBlueprint(sc, s.scelte) } };
}
