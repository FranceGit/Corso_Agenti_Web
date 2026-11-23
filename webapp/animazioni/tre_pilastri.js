// Lezione interattiva "Osservabilità: log, tracce, metriche" (P7.2), con il kit delle animazioni (contesto.kit, carta
// di stile docs/CARTA_STILE_ANIMAZIONI.md). In testa i tre pilastri (log, traccia, metriche): quello del passo è acceso,
// gli altri sbiaditi. Sotto, secondo il passo: il registro dove le righe di tre richieste si scrivono mescolate e,
// con l'identificativo comune, quelle di Marta si raggruppano; la traccia a cascata che si riempie nel tempo, con i
// valori che passano da una barra all'altra e il filo rosso che li collega; i due cruscotti che contano 1.000 richieste
// e mostrano il calo della qualità, da cui si aprono le tracce; la riga di log con i dati personali che diventano
// segnaposto e l'archivio che conserva tutto o un campione. «Decidi tu»: quale pilastro risponde a ogni domanda.
// Testi e numeri dallo scenario.

const COMPONENTE = "tre_pilastri";
const PASSI = ["log", "traccia", "metriche", "privacy", "decidi"];
const PILASTRI = ["log", "traccia", "metriche"];
const CAMPIONI = ["tutto", "campione"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26, mono: 14, valore: 18 };
const RUOLO_SPAN = { radice: "inchiostro", modello: "agente", strumento: "dato", errore: "errore" };
const RUOLO_RICHIESTA = ["identita_1", "identita_2", "identita_3"];

const STILE = `
.lz-${COMPONENTE} .tp-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .tp-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .tp-scelta { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; margin: 2px 0; font-size: 14px; }
.lz-${COMPONENTE} .tp-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .tp-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .tp-righe .giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .tp-righe .sbagliato, .lz-${COMPONENTE} .tp-righe .vuoto, .lz-${COMPONENTE} .tp-righe .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .tp-righe .mono { font-family: var(--mono, monospace); }
.lz-${COMPONENTE} .tp-dettaglio { font-size: 14px; display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .tp-dettaglio b { color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Ordine delle righe del registro: in arrivo, oppure con l'identificativo comune prima quelle della richiesta del caso. */
export function ordineRighe(sc, idComune) {
  const tutte = sc.log.map((_, i) => i);
  if (!idComune) return tutte;
  const caso = tutte.filter((i) => sc.log[i].richiesta === sc.richiesta_caso);
  return [...caso, ...tutte.filter((i) => sc.log[i].richiesta !== sc.richiesta_caso)];
}
export function righeCaso(sc) { return sc.log.filter((r) => r.richiesta === sc.richiesta_caso).length; }
/** Segmenti della riga di log con i dati personali: in chiaro o sostituiti dai segnaposto. */
export function segmentiRiga(sc, redazione) {
  return sc.riga_privata.map((p) => (p.dato ? { testo: redazione ? p.redatto : p.chiaro, dato: true, riga: p.riga } : { testo: p.testo, dato: false, riga: p.riga }));
}
export function datiInChiaro(sc, redazione) { return redazione ? 0 : sc.riga_privata.filter((p) => p.dato).length; }
/** Archivio di un giorno: tutte le tracce, oppure il campione delle riuscite più tutti gli errori. */
export function archivio(sc, campionamento) {
  const M = sc.metriche;
  const riuscite = M.richieste_giorno - M.errori_giorno;
  if (campionamento === "tutto") return { conservate: M.richieste_giorno, riuscite, errori: M.errori_giorno };
  const tenute = Math.round(riuscite * M.quota_successi_campione);
  return { conservate: tenute + M.errori_giorno, riuscite: tenute, errori: M.errori_giorno };
}
/** Pallini dell'archivio (ognuno vale M.per_pallino richieste): quali volano nell'archivio. */
export function pallini(sc, campionamento) {
  const M = sc.metriche;
  const n = M.richieste_giorno / M.per_pallino;
  if (!Number.isInteger(n)) throw new Error("metriche: le richieste devono essere un multiplo di per_pallino");
  if (M.pallini_errore.some((i) => i < 0 || i >= n) || M.pallini_errore.length > M.errori_giorno) throw new Error("metriche: pallini con errori non validi");
  const passo = Math.round(1 / M.quota_successi_campione);
  let k = 0;
  return Array.from({ length: n }, (_, i) => {
    const errore = M.pallini_errore.includes(i);
    const tenuto = campionamento === "tutto" || errore || (k++ % passo === 0);
    return { i, errore, tenuto };
  });
}
/** Calo della qualità fra il penultimo e l'ultimo giorno, in percentuale (arrotondata). */
export function calo(sc) {
  const q = sc.metriche.qualita;
  const prima = q.at(-2), dopo = q.at(-1);
  return { prima, dopo, perc: Math.round(((dopo - prima) / prima) * 100) };
}
export function esaminaSpan(sc, id) {
  const sp = sc.span.find((x) => x.id === id);
  if (!sp) throw new Error(`span sconosciuto: ${id}`);
  return { span: sp, causa: !!sp.causa };
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (p) => sc.pilastri.find((x) => x.id === p).nome;
  const righe = sc.ordine_domande.map((id) => {
    const q = sc.domande.find((x) => x.id === id);
    if (!q) throw new Error(`domanda sconosciuta: ${id}`);
    const scelta = s.scelte[id] || "";
    const esito = !scelta ? "vuoto" : scelta === q.migliore ? "giusto" : "sbagliato";
    return { id, esito, testo: riempi(T[`ver_${esito}`], { domanda: q.testo, migliore: nome(q.migliore), spiega: q.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    pilastri: { x: 8, y: 8, w: 192, h: 50, gap: 4 },
    banda: { x: 8, y: 360, w: 584, h: 72 },
    // registro
    riga: { x: 8, y: 72, w: 584, h: 30, gap: 4 },
    ora_x: 18, chip_x: 96, chip_w: 68, testo_x: 174,
    // traccia
    asse: { x0: 160, scala: 100, y: 84 },
    span: { y: 96, h: 26, gap: 14, etichetta_x: 16, rientro: 14 },
    chip_valore: { h: 22, margine: 6 },
    // metriche
    sistema: { x: 8, y: 66, w: 228, h: 286 },
    piastra: { x: 20, y: 128, w: 204, h: 56, gap: 10 },
    qualita: { x: 244, y: 66, w: 348, h: 286 },
    grafico: { x: 300, y: 112, w: 270, h: 120, min: 3.5, max: 5 },
    miniature: { x: 256, y: 284, w: 104, h: 56, gap: 8 },
    // privacy
    riga_privata: { x: 8, y: 68, w: 584, h: 84, righe_y: [98, 130] },
    pallini: { x: 34, y: 206, colonne: 10, passo: 20, r: 6 },
    archivio: { x: 300, y: 166, w: 292, h: 186 },
    pila: { x: 320, y: 300, colonne: 25, passo: 10.4, r: 4 },
    // decidi
    domanda: { x: 8, y: 72, w: 584, h: 48, gap: 6, pillola_w: 116 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    riga_log: { max: F.riga.x + F.riga.w - F.testo_x - 10, px: PX.testo },
    domanda: { max: F.domanda.w - F.domanda.pillola_w - 64, righe: 2, px: PX.testo },
    piastra: { max: F.piastra.w - 20, px: PX.testo },
  };
}
export const riquadroPilastro = (i) => ({ x: F.pilastri.x + i * (F.pilastri.w + F.pilastri.gap), y: F.pilastri.y, w: F.pilastri.w, h: F.pilastri.h });
export const rigaLog = (k) => ({ x: F.riga.x, y: F.riga.y + k * (F.riga.h + F.riga.gap), w: F.riga.w, h: F.riga.h });
export function barra(sp) {
  const A = F.asse, S = F.span;
  const i = Number(sp.indice);
  return { x: A.x0 + sp.inizio * A.scala, y: S.y + i * (S.h + S.gap), w: sp.durata * A.scala, h: S.h };
}
export const piastra = (i) => ({ x: F.piastra.x, y: F.piastra.y + i * (F.piastra.h + F.piastra.gap), w: F.piastra.w, h: F.piastra.h });
export const miniatura = (i) => ({ x: F.miniature.x + i * (F.miniature.w + F.miniature.gap), y: F.miniature.y, w: F.miniature.w, h: F.miniature.h });
export const riquadroDomanda = (i) => ({ x: F.domanda.x, y: F.domanda.y + i * (F.domanda.h + F.domanda.gap), w: F.domanda.w, h: F.domanda.h });
export function puntoGrafico(sc, i) {
  const G = F.grafico, q = sc.metriche.qualita;
  return { x: G.x + (i * G.w) / (q.length - 1), y: G.y + G.h - ((q[i] - G.min) / (G.max - G.min)) * G.h };
}
export function postoPallino(i) {
  const P = F.pallini;
  return { x: P.x + (i % P.colonne) * P.passo, y: P.y + Math.floor(i / P.colonne) * P.passo };
}
export function postoPila(k) {
  const P = F.pila;
  return { x: P.x + (k % P.colonne) * P.passo, y: P.y + Math.floor(k / P.colonne) * P.passo };
}
/** Disposizione dei segmenti della riga privata: x di ogni pezzo sulle sue righe (stima del kit). */
export function disponiRiga(sc, redazione, kit) {
  const R = F.riga_privata;
  const x = {};
  return segmentiRiga(sc, redazione).map((p) => {
    const px = PX.testo;
    const w = kit.larghezzaStimata(p.testo, px, { grassetto: p.dato }) + (p.dato ? 12 : 0);
    const x0 = x[p.riga] ?? R.x + 14;
    x[p.riga] = x0 + w + 6;
    return { ...p, x: x0, y: R.righe_y[p.riga], w };
  });
}
/** Posto di un chip di valore accanto alla sua barra: a destra se c'è spazio, altrimenti a sinistra. */
export function postoValore(sp, testo, kit) {
  const b = barra(sp);
  const w = kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 14;
  const m = F.chip_valore.margine;
  const destra = b.x + b.w + m + w <= F.vb.w - 8;
  return { x: destra ? b.x + b.w + m : b.x - m - w, y: b.y + (b.h - F.chip_valore.h) / 2, w, h: F.chip_valore.h };
}
export function geometriaEtichette(sc, kit) {
  const out = [];
  sc.pilastri.forEach((p, i) => {
    const r = riquadroPilastro(i);
    out.push({ id: `pilastro_${p.id}_nome`, x: r.x + 38, y: r.y + 21, anchor: "start", testo: p.nome, px: PX.nome, grassetto: true, vista: "tutte", riquadro: r });
    out.push({ id: `pilastro_${p.id}_formula`, x: r.x + 38, y: r.y + 40, anchor: "start", testo: p.domanda, px: PX.testo, vista: "tutte", riquadro: r });
  });
  // traccia
  for (let t = 0; t <= Math.floor(sc.durata_totale); t++) out.push({ id: `tacca_${t}`, x: F.asse.x0 + t * F.asse.scala, y: F.asse.y, anchor: "middle", testo: riempi(sc.testi.secondi, { s: t }), px: PX.testo, vista: "traccia" });
  sc.span.forEach((sp, i) => out.push({ id: `span_${sp.id}`, x: F.span.etichetta_x + sp.livello * F.span.rientro, y: barra({ ...sp, indice: i }).y + 18, anchor: "start", testo: sp.nome, px: PX.mono, mono: true, vista: "traccia" }));
  // metriche
  const si = F.sistema, qu = F.qualita;
  out.push({ id: "titolo_sistema", x: si.x + 12, y: si.y + 24, anchor: "start", testo: sc.etichette.titolo_sistema, px: PX.titolo, grassetto: true, vista: "metriche", riquadro: si });
  out.push({ id: "richieste", x: si.x + 12, y: si.y + 48, anchor: "start", testo: riempi(sc.testi.richieste, { n: sc.metriche.richieste_giorno }), px: PX.testo, vista: "metriche", riquadro: si });
  sc.metriche.sistema.forEach((t, i) => {
    const r = piastra(i);
    out.push({ id: `piastra_${i}_nome`, x: r.x + 10, y: r.y + 20, anchor: "start", testo: t.nome, px: PX.testo, vista: "metriche", riquadro: r });
    out.push({ id: `piastra_${i}_valore`, x: r.x + 10, y: r.y + 44, anchor: "start", testo: t.valore, px: PX.valore, grassetto: true, vista: "metriche", riquadro: r });
  });
  out.push({ id: "nota_numeri", x: si.x + 12, y: si.y + si.h - 10, anchor: "start", testo: sc.etichette.nota_numeri, px: PX.testo, vista: "metriche", riquadro: si });
  out.push({ id: "titolo_qualita", x: qu.x + 12, y: qu.y + 24, anchor: "start", testo: sc.metriche.qualita_nome, px: PX.titolo, grassetto: true, vista: "metriche", riquadro: qu });
  const G = F.grafico;
  for (const v of sc.metriche.tacche) out.push({ id: `tacca_q_${v}`, x: G.x - 8, y: G.y + G.h - ((v - G.min) / (G.max - G.min)) * G.h + 5, anchor: "end", testo: sc.metriche.formato_tacca[String(v)], px: PX.testo, vista: "metriche" });
  sc.metriche.giorni.forEach((g, i) => out.push({ id: `giorno_${i}`, x: puntoGrafico(sc, i).x, y: G.y + G.h + 22, anchor: "middle", testo: g, px: PX.testo, vista: "metriche" }));
  out.push({ id: "tracce_calo", x: qu.x + 12, y: F.miniature.y - 10, anchor: "start", testo: sc.etichette.tracce_calo, px: PX.testo, grassetto: true, vista: "metriche", alt: "calo", gruppo: "calo_aperto" });
  // privacy
  const ar = F.archivio;
  out.push({ id: "titolo_pallini", x: F.pallini.x - 12, y: 184, anchor: "start", testo: riempi(sc.testi.giorno, { n: sc.metriche.richieste_giorno }), px: PX.testo, grassetto: true, vista: "privacy" });
  const yl = postoPallino(sc.metriche.richieste_giorno / sc.metriche.per_pallino - 1).y + 30;
  out.push({ id: "legenda_pallini", x: F.pallini.x - 12, y: yl, anchor: "start", testo: riempi(sc.testi.per_pallino, { n: sc.metriche.per_pallino }), px: PX.testo, vista: "privacy" });
  out.push({ id: "legenda_rosso", x: F.pallini.x - 12, y: yl + 20, anchor: "start", testo: sc.testi.rosso, px: PX.testo, vista: "privacy" });
  out.push({ id: "titolo_archivio", x: ar.x + 12, y: ar.y + 24, anchor: "start", testo: sc.etichette.titolo_archivio, px: PX.titolo, grassetto: true, vista: "privacy", riquadro: ar });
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
  const nomePilastro = (p) => sc.pilastri.find((x) => x.id === p).nome;
  const ruoloRichiesta = (id) => RUOLO_RICHIESTA[sc.richieste.indexOf(id)];
  const fmt = (n) => n.toLocaleString(sc.locale);
  const span = sc.span.map((sp, i) => ({ ...sp, indice: i }));

  const s = { passo: PASSI[0], id_comune: false, filo: false, redazione: true, campionamento: "tutto", scelte: {} };
  let scritto = false;   // il registro è stato scritto (Avvia)
  let suonata = false;   // la traccia è stata percorsa
  let contato = false;   // i cruscotti hanno contato
  let calo_aperto = false;
  let archiviato = false;
  let verificato = false;
  let spanAperto = null;
  let tracciaAperta = null;

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const intId = interruttore(E.id_comune, (v) => { s.id_comune = v; raggruppa(true); });
  const intFilo = interruttore(E.filo, (v) => { s.filo = v; disegnaFilo(true); });
  const intRed = interruttore(E.redazione, (v) => { s.redazione = v; redigi(true); });
  const segCamp = segmentato(E.campionamento, CAMPIONI, (v) => E[v], (v) => { s.campionamento = v; aggiornaComandi(); archiviaFermo(); });
  const gruppi = {
    log: h("div", { class: "tp-gruppo" }, btn(E.avvia, () => scriviRegistro(), true), intId.nodo),
    traccia: h("div", { class: "tp-gruppo" }, btn(E.avvia, () => suonaTraccia(), true), intFilo.nodo),
    metriche: h("div", { class: "tp-gruppo" }, btn(E.avvia, () => contaCruscotti(), true), btn(E.apri_calo, () => apriCalo())),
    privacy: h("div", { class: "tp-gruppo" }, intRed.nodo, segCamp.nodo, btn(E.avvia, () => archivia(), true)),
    decidi: h("div", { class: "tp-gruppo" }),
  };
  const tendine = {};
  sc.ordine_domande.forEach((id, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...PILASTRI.map((p) => h("option", { value: p }, nomePilastro(p))));
    tendine[id] = sel;
    gruppi.decidi.append(h("label", { class: "tp-scelta" }, h("span", {}, riempi(E.domanda_n, { n: i + 1 })), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => controlla(), true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (filtro, extra = {}) => geo.filter(filtro).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...extra }, e.testo));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const V = {};

  // --- pilastri in testa
  const ICONE = {
    log: (x, y) => [0, 1, 2].map((k) => s_("line", { x1: x - 8, y1: y - 6 + k * 6, x2: x + 8 - (k === 2 ? 6 : 0), y2: y - 6 + k * 6, stroke: C("agente", "testo"), "stroke-width": 2.5, "stroke-linecap": "round" })),
    traccia: (x, y) => [[-9, 14], [-5, 10], [1, 8]].map(([dx, w], k) => s_("rect", { x: x + dx, y: y - 8 + k * 6, width: w, height: 4, rx: 2, fill: C("agente", "testo") })),
    metriche: (x, y) => [s_("path", { d: `M${x - 9},${y + 7} L${x - 3},${y} L${x + 2},${y + 3} L${x + 9},${y - 7}`, fill: "none", stroke: C("agente", "testo"), "stroke-width": 2.5, "stroke-linecap": "round", "stroke-linejoin": "round" })],
  };
  V.pilastri = Object.fromEntries(sc.pilastri.map((p, i) => {
    const r = riquadroPilastro(i);
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const g = s_("g", {}, box, s_("circle", { cx: r.x + 20, cy: r.y + r.h / 2, r: 13, fill: C("agente", "chiaro") }), ...ICONE[p.id](r.x + 20, r.y + r.h / 2),
      ...etId(`pilastro_${p.id}_nome`), ...etId(`pilastro_${p.id}_formula`, { fill: C("tenue") }));
    return [p.id, { g, box, r }];
  }));

  // --- registro
  V.registro = s_("g", {});
  V.parentesi = s_("path", { d: "", fill: "none", stroke: C("identita_1"), "stroke-width": 3, "stroke-linecap": "round", opacity: 0 });
  V.righe = sc.log.map((r) => {
    const ruolo = ruoloRichiesta(r.richiesta);
    const L = F.riga;
    const g = s_("g", { opacity: 0 },
      s_("rect", { x: L.x, y: 0, width: L.w, height: L.h, rx: 8, fill: C("carta"), stroke: C("linea"), "stroke-width": 1 }),
      tx({ x: F.ora_x, y: 20, "font-size": PX.mono, "font-weight": 500, fill: C("tenue"), class: "ka-mono" }, r.ora),
      s_("rect", { x: F.chip_x, y: 4, width: F.chip_w, height: 22, rx: 11, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 }),
      tx({ x: F.chip_x + F.chip_w / 2, y: 20, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, r.richiesta),
      tx({ x: F.testo_x, y: 20, "font-size": PX.testo, "font-weight": 500, fill: C(r.errore ? "errore" : "inchiostro", r.errore ? "testo" : "tinta") }, r.breve));
    R.posiziona(g, { x: 0, y: rigaLog(0).y });
    V.registro.append(g);
    return g;
  });
  V.vistaLog = s_("g", {}, V.registro, V.parentesi);

  // --- traccia a cascata
  V.vistaTraccia = s_("g", {});
  const A = F.asse;
  V.vistaTraccia.append(...geo.filter((e) => e.id.startsWith("tacca_") && e.vista === "traccia").map((e) => tx({ x: e.x, y: e.y, "text-anchor": "middle", "font-size": e.px, "font-weight": 500, fill: C("tenue") }, e.testo)));
  for (let t = 0; t <= Math.floor(sc.durata_totale); t++) V.vistaTraccia.append(s_("line", { x1: A.x0 + t * A.scala, x2: A.x0 + t * A.scala, y1: A.y + 6, y2: barra(span.at(-1)).y + F.span.h + 4, stroke: C("linea"), "stroke-width": 1, "stroke-dasharray": "2 4" }));
  V.barre = span.map((sp) => {
    const b = barra(sp);
    const ruolo = RUOLO_SPAN[sp.tipo];
    const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, fill: C(ruolo, "chiaro"), stroke: C("linea"), "stroke-width": 1, "stroke-dasharray": "3 3" });
    const pieno = s_("rect", { class: "ka-bordo-fuoco", x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, fill: C(ruolo, ruolo === "inchiostro" ? "chiaro" : "tinta"), stroke: C(ruolo, "testo"), "stroke-width": 1.5 });
    pieno.style.setProperty("transform-box", "fill-box");
    pieno.style.setProperty("transform-origin", "0% 50%");
    const valore = s_("g", { opacity: 0 });
    if (sp.valore) {
      const q = postoValore(sp, sp.valore, kit);
      const rv = sp.valore_ruolo;
      if (!["ok", "avviso", "errore"].includes(rv)) throw new Error(`span ${sp.id}: valore_ruolo «${rv}» non valido`);
      valore.append(s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 11, fill: C(rv, "testo") }), tx({ x: q.x + 7, y: q.y + 16, "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, sp.valore));
    }
    const g = s_("g", {}, fondo, pieno, valore, ...etId(`span_${sp.id}`, { fill: C("inchiostro") }));
    R.cliccabile(g, riempi(T.apri_span, { nome: sp.nome, inizio: sp.inizio.toLocaleString(sc.locale) }), () => apriSpan(sp.id));
    return { id: sp.id, g, pieno, valore, b };
  });
  V.filo = s_("path", { d: "", fill: "none", stroke: C("errore"), "stroke-width": 3, "stroke-linecap": "round", opacity: 0 });
  V.testina = s_("line", { x1: A.x0, x2: A.x0, y1: A.y + 6, y2: barra(span.at(-1)).y + F.span.h + 6, stroke: C("azione", "testo"), "stroke-width": 2.5, opacity: 0 });
  V.vistaTraccia.append(...V.barre.map((x) => x.g), V.filo, V.testina);

  // --- cruscotti
  const si = F.sistema, qu = F.qualita;
  V.richieste = etId("richieste", { fill: C("tenue") })[0];
  V.valoriSistema = sc.metriche.sistema.map((_, i) => etId(`piastra_${i}_valore`, { fill: C("ok", "testo") })[0]);
  V.vistaMetriche = s_("g", {},
    s_("rect", { x: si.x, y: si.y, width: si.w, height: si.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), ...etId("titolo_sistema"), V.richieste,
    ...sc.metriche.sistema.flatMap((_, i) => { const r = piastra(i); return [s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("ok", "chiaro") }), ...etId(`piastra_${i}_nome`, { fill: C("ok", "testo") }), V.valoriSistema[i]]; }),
    ...etId("nota_numeri", { fill: C("tenue") }),
    s_("rect", { x: qu.x, y: qu.y, width: qu.w, height: qu.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), ...etId("titolo_qualita"),
    ...geo.filter((e) => e.id.startsWith("tacca_q_") || e.id.startsWith("giorno_")).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": 500, fill: C("tenue") }, e.testo)));
  const G = F.grafico;
  for (const v of sc.metriche.tacche) { const y = G.y + G.h - ((v - G.min) / (G.max - G.min)) * G.h; V.vistaMetriche.append(s_("line", { x1: G.x, x2: G.x + G.w, y1: y, y2: y, stroke: C("linea"), "stroke-width": 1 })); }
  const punti = sc.metriche.qualita.map((_, i) => puntoGrafico(sc, i));
  const trQ = kit.tracciato(punti.slice(1).map((p, i) => ({ linea: [punti[i], p] })));
  V.lineaQ = s_("path", { d: trQ.d, fill: "none", stroke: C("dato"), "stroke-width": 3, "stroke-linejoin": "round", opacity: 0 });
  V.puntiQ = punti.map((p, i) => s_("circle", { cx: p.x, cy: p.y, r: i === punti.length - 1 ? 7 : 4, fill: i === punti.length - 1 ? C("errore") : C("dato"), opacity: 0 }));
  V.ultimo = s_("g", { opacity: 0 }, V.puntiQ.at(-1));
  const ult = punti.at(-1);
  V.etichettaCalo = tx({ x: ult.x - 12, y: ult.y + 26, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo"), opacity: 0 }, riempi(T.calo_breve, { perc: calo(sc).perc }));
  R.cliccabile(V.ultimo, E.apri_calo, () => apriCalo());
  V.calo = s_("g", { opacity: 0 }, ...etId("tracce_calo", { fill: C("inchiostro") }));
  V.miniature = sc.metriche.tracce_calo.map((id, i) => {
    const r = miniatura(i);
    const g = s_("g", {}, s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("ragiona"), "stroke-width": 2 }),
      tx({ x: r.x + 10, y: r.y + 20, "font-size": PX.mono, "font-weight": 700, fill: C("inchiostro"), class: "ka-mono" }, id),
      ...[[0, 80, "agente"], [8, 30, "dato"], [30, 26, "agente"], [52, 12, "errore"]].map(([x0, w, ru], k) => s_("rect", { x: r.x + 10 + x0, y: r.y + 27 + k * 6, width: w, height: 4, rx: 2, fill: C(ru) })));
    R.cliccabile(g, riempi(T.apri_traccia, { id }), () => apriTraccia(id));
    V.calo.append(g);
    return g;
  });
  V.vistaMetriche.append(V.lineaQ, ...V.puntiQ.slice(0, -1), V.ultimo, V.etichettaCalo, V.calo);

  // --- privacy
  const rp = F.riga_privata;
  V.rigaPrivata = s_("g", {});
  V.pallini = s_("g", {});
  V.pila = s_("g", {});
  const ar = F.archivio;
  V.conservate = tx({ x: ar.x + 12, y: ar.y + 58, "font-size": PX.valore, "font-weight": 700, fill: C("inchiostro") }, "");
  V.erroriTenuti = tx({ x: ar.x + 12, y: ar.y + 84, "font-size": PX.testo, "font-weight": 500, fill: C("errore", "testo") }, "");
  V.inChiaro = tx({ x: ar.x + 12, y: ar.y + 108, "font-size": PX.testo, "font-weight": 500, fill: C("tenue") }, "");
  V.vistaPrivacy = s_("g", {},
    s_("rect", { x: rp.x, y: rp.y, width: rp.w, height: rp.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), V.rigaPrivata,
    ...etId("titolo_pallini"), ...etId("legenda_pallini", { fill: C("tenue") }), ...etId("legenda_rosso", { fill: C("errore", "testo") }),
    s_("rect", { x: ar.x, y: ar.y, width: ar.w, height: ar.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), ...etId("titolo_archivio"), V.conservate, V.erroriTenuti, V.inChiaro, V.pila, V.pallini);

  // --- decidi
  V.domande = sc.ordine_domande.map((id, i) => {
    const q = sc.domande.find((x) => x.id === id);
    const r = riquadroDomanda(i);
    const righe = kit.aCapoPx(q.testo, PX.testo, limiti().domanda.max);
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const pillola = s_("g", {});
    const segno = s_("g", {});
    const g = s_("g", {}, box, s_("circle", { cx: r.x + 22, cy: r.y + r.h / 2, r: 13, fill: C("inchiostro") }),
      tx({ x: r.x + 22, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(i + 1)),
      tx({ x: r.x + 46, y: r.y + (righe.length === 1 ? 29 : 20), "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro") }, righe), pillola, segno);
    return { id, g, box, pillola, segno, r };
  });
  V.vistaDecidi = s_("g", {}, ...V.domande.map((x) => x.g));

  // --- banda
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.banda = s_("g", {});
  V.note = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(...Object.values(V.pilastri).map((x) => x.g), V.vistaLog, V.vistaTraccia, V.vistaMetriche, V.vistaPrivacy, V.vistaDecidi, V.bandaFondo, V.banda, V.note, V.volanti);
  const VISTE = { log: V.vistaLog, traccia: V.vistaTraccia, metriche: V.vistaMetriche, privacy: V.vistaPrivacy, decidi: V.vistaDecidi };

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function scriviBanda(testo, ruolo) {
    V.banda.replaceChildren();
    V.bandaFondo.style.setProperty("stroke", ruolo && ruolo !== "neutro" ? C(ruolo) : C("linea"));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max);
    if (righe.length > L.righe) throw new Error(`banda: «${testo}» supera ${L.righe} righe`);
    V.banda.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 41 : 30), "font-size": L.px, "font-weight": 500, fill: C("inchiostro") }, righe));
    R.anima(V.banda, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  let esito = null; // { testo, classe, righe: [{testo, classe}], dettaglio: [[titolo, testo]] }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (verificato) {
        const v = verifica(sc, s);
        figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
        figli.push(h("div", { class: "tp-righe" }, ...v.righe.map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${esito ? esito.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, esito ? esito.testo : E.attesa)));
      if (esito && esito.dettaglio) figli.push(h("div", { class: "tp-dettaglio" }, ...esito.dettaglio.map(([t, x]) => h("div", {}, h("b", {}, `${t}: `), x))));
      if (esito && esito.righe) figli.push(h("div", { class: "tp-righe" }, ...esito.righe.map((r) => h("div", { class: r.classe || "" }, r.testo))));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    intId.inp.checked = s.id_comune;
    intFilo.inp.checked = s.filo;
    intRed.inp.checked = s.redazione;
    segCamp.g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === s.campionamento)));
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  function fermo() {
    R.annulla();
    V.note.replaceChildren();
    V.volanti.replaceChildren();
    const pilastro = { log: "log", traccia: "traccia", metriche: "metriche", privacy: "log", decidi: null }[s.passo];
    for (const [id, p] of Object.entries(V.pilastri)) {
      const acceso = !pilastro || id === pilastro;
      p.g.style.setProperty("opacity", acceso ? "1" : String(kit.SCENA.sbiadito));
      p.box.style.setProperty("stroke", pilastro && id === pilastro ? C("agente") : C("linea"));
      p.box.style.setProperty("fill", pilastro && id === pilastro ? C("agente", "chiaro") : C("carta"));
    }
    for (const [p, g] of Object.entries(VISTE)) g.style.setProperty("display", p === s.passo ? "inline" : "none");
    // registro vuoto
    scritto = false;
    V.righe.forEach((g) => { g.setAttribute("opacity", "0"); g.style.removeProperty("opacity"); R.posiziona(g, { x: 0, y: rigaLog(0).y }); });
    V.parentesi.setAttribute("opacity", "0");
    // traccia vuota
    suonata = false;
    spanAperto = null;
    V.barre.forEach((b) => { b.pieno.style.setProperty("scale", "0 1"); b.valore.setAttribute("opacity", "0"); b.pieno.style.setProperty("stroke", C(RUOLO_SPAN[span.find((x) => x.id === b.id).tipo], "testo")); });
    V.filo.setAttribute("opacity", "0");
    V.testina.setAttribute("opacity", "0");
    R.posiziona(V.testina, { x: 0, y: 0 });
    // cruscotti spenti
    contato = false;
    calo_aperto = false;
    tracciaAperta = null;
    V.richieste.textContent = riempi(T.richieste, { n: 0 });
    V.valoriSistema.forEach((v) => { v.textContent = E.trattino; });
    V.lineaQ.setAttribute("opacity", "0");
    V.puntiQ.forEach((p) => p.setAttribute("opacity", "0"));
    V.ultimo.setAttribute("opacity", "0");
    V.etichettaCalo.setAttribute("opacity", "0");
    V.calo.setAttribute("opacity", "0");
    // privacy
    archiviato = false;
    disegnaRiga();
    archiviaFermo();
    // decidi
    segnaDomande(false);
    esito = null;
    const banda = { log: E.banda_log, traccia: E.banda_traccia, metriche: E.banda_metriche, privacy: E.banda_privacy, decidi: E.banda_decidi }[s.passo];
    scriviBanda(banda, "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ log: le righe e l'identificativo comune
  async function scriviRegistro() {
    if (s.passo !== "log") return;
    fermo();
    const gen = R.generazione;
    scriviBanda(T.scrive, "dato");
    for (let k = 0; k < V.righe.length; k++) {
      const g = V.righe[k];
      const y = rigaLog(k).y;
      R.posiziona(g, { x: 0, y });
      g.setAttribute("opacity", "1");
      if (!(await R.anima(g, [{ opacity: 0, translate: "40px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return;
      if (!(await R.attendi(D.riga * 3))) return;
    }
    if (gen !== R.generazione) return;
    scritto = true;
    if (s.id_comune) await raggruppa(true);
    else { scriviBanda(T.senza_id, "avviso"); esito = { testo: T.senza_id, classe: "avviso", righe: sc.log.map((r) => ({ testo: `${r.ora} · ${r.richiesta} · ${r.testo}` })) }; disegnaDestra(); }
  }
  async function raggruppa(anima) {
    aggiornaComandi();
    if (s.passo !== "log" || !scritto) return true;
    const ordine = ordineRighe(sc, s.id_comune);
    const n = righeCaso(sc);
    const lavori = ordine.map((i, k) => {
      const g = V.righe[i];
      const da = kit.traslazioneDi(g.style.getPropertyValue("transform")) || { x: 0, y: rigaLog(i).y };
      const a = { x: 0, y: rigaLog(k).y };
      g.style.setProperty("opacity", !s.id_comune || sc.log[i].richiesta === sc.richiesta_caso ? "1" : "0.3");
      if (!anima) { R.posiziona(g, a); return Promise.resolve(true); }
      return R.viaggia(g, kit.tracciato([{ linea: [da, a] }]), { durata: D.lunga });
    });
    const ok = (await Promise.all(lavori)).every(Boolean);
    if (s.id_comune) {
      const y0 = rigaLog(0).y + 4, y1 = rigaLog(n - 1).y + F.riga.h - 4;
      V.parentesi.setAttribute("d", `M${F.riga.x + 4},${y0} L${F.riga.x + 4},${y1}`);
      V.parentesi.setAttribute("opacity", "1");
      const testo = riempi(T.righe_caso, { id: sc.richiesta_caso, n, tot: sc.log.length });
      scriviBanda(testo, "dato");
      esito = { testo, classe: "ok", righe: sc.log.filter((r) => r.richiesta === sc.richiesta_caso).map((r) => ({ testo: `${r.ora} · ${r.testo}`, classe: r.errore ? "errore" : "" })) };
    } else {
      V.parentesi.setAttribute("opacity", "0");
      scriviBanda(T.senza_id, "avviso");
      esito = { testo: T.senza_id, classe: "avviso", righe: sc.log.map((r) => ({ testo: `${r.ora} · ${r.richiesta} · ${r.testo}` })) };
    }
    disegnaDestra();
    return ok;
  }

  // ------------------------------------------------ traccia: la cascata nel tempo
  async function suonaTraccia() {
    if (s.passo !== "traccia") return;
    fermo();
    const gen = R.generazione;
    V.testina.setAttribute("opacity", "1");
    const corsa = R.anima(V.testina, [{ transform: "translate(0px, 0px)" }, { transform: `translate(${sc.durata_totale * A.scala}px, 0px)` }], { durata: D.lunga * 5, curva: kit.CURVE.lineare });
    // ogni barra cresce quando la testina arriva al suo inizio; il valore compare alla sua fine
    const lavori = V.barre.map(async (b, i) => {
      const sp = span[i];
      const t = D.lunga * 5;
      if (!(await R.attendi((sp.inizio / sc.durata_totale) * t))) return false;
      if (!(await R.anima(b.pieno, [{ scale: "0 1" }, { scale: "1 1" }], { durata: (sp.durata / sc.durata_totale) * t, curva: kit.CURVE.lineare }))) return false;
      b.pieno.style.setProperty("scale", "1 1");
      if (sp.valore) { b.valore.setAttribute("opacity", "1"); R.pulsa(b.valore, { scala: 1.12 }); }
      if (sp.tipo === "errore") R.scuoti(b.g);
      return true;
    });
    const ok = (await Promise.all([corsa, ...lavori])).every(Boolean);
    if (!ok || gen !== R.generazione) return;
    V.testina.setAttribute("opacity", "0");
    suonata = true;
    scriviBanda(T.traccia_fatta, "avviso");
    esito = { testo: T.invito_span, classe: "neutro" };
    disegnaDestra();
    if (s.filo) disegnaFilo(true);
  }
  function disegnaFilo(anima) {
    aggiornaComandi();
    if (s.passo !== "traccia") return;
    if (!s.filo || !suonata) { V.filo.setAttribute("opacity", "0"); if (s.filo && !suonata) scriviBanda(T.filo_prima, "neutro"); return; }
    const catena = sc.catena.map((id) => V.barre.find((b) => b.id === id).b);
    const segs = [];
    for (let i = 1; i < catena.length; i++) {
      const a = { x: catena[i - 1].x + catena[i - 1].w, y: catena[i - 1].y + catena[i - 1].h / 2 };
      const b = { x: catena[i].x + 6, y: catena[i].y + catena[i].h / 2 };
      segs.push({ cubica: [a, { x: a.x + 10, y: a.y + 14 }, { x: b.x - 10, y: b.y - 14 }, b] });
    }
    const tr = kit.tracciato(segs);
    V.filo.setAttribute("d", tr.d);
    V.filo.setAttribute("opacity", "1");
    scriviBanda(T.filo_acceso, "errore");
    if (anima) R.traccia(V.filo, tr.lunghezza, { durata: D.lunga * 1.5 });
  }
  function apriSpan(id) {
    if (s.passo !== "traccia") return;
    const { span: sp, causa } = esaminaSpan(sc, id);
    spanAperto = id;
    for (const b of V.barre) b.pieno.style.setProperty("stroke-width", b.id === id ? "3.5" : "1.5");
    const b = V.barre.find((x) => x.id === id);
    if (!suonata) { b.pieno.style.setProperty("scale", "1 1"); }
    V.note.replaceChildren();
    if (causa) {
      b.pieno.style.setProperty("stroke", C("errore"));
      R.nota(V.note, { x: b.b.x - 8, y: b.b.y + 18, testo: E.nota_causa, ruolo: "errore", grassetto: true, max: 200, maxRighe: 1, ancora: "end" });
      scriviBanda(sp.spiega, "errore");
    } else { R.pulsa(b.g, { scala: 1.02 }); scriviBanda(sp.spiega, sp.tipo === "errore" ? "avviso" : "neutro"); }
    esito = { testo: `${sp.nome}: ${sp.spiega}`, classe: causa ? "male" : "neutro", dettaglio: [[T.ingresso, sp.ingresso], [T.uscita, sp.uscita], [T.durata_t, riempi(T.secondi, { s: sp.durata.toLocaleString(sc.locale) })]] };
    disegnaDestra();
  }

  // ------------------------------------------------ metriche: i cruscotti
  async function contaCruscotti() {
    if (s.passo !== "metriche") return;
    fermo();
    const gen = R.generazione;
    scriviBanda(T.contano, "dato");
    // un flusso di richieste entra nei cruscotti mentre il contatore conta
    const flusso = [];
    for (let k = 0; k < 6; k++) {
      const c = s_("circle", { cx: 0, cy: 0, r: 4, fill: C("azione") });
      R.posiziona(c, { x: F.sistema.x + 16, y: F.sistema.y + 60 });
      V.volanti.append(c);
      flusso.push(R.attendi(k * D.breve).then((ok) => ok && R.viaggia(c, kit.tracciato([{ cubica: [{ x: F.sistema.x + 16, y: 120 }, { x: 240, y: 70 }, { x: 260, y: 80 }, { x: F.grafico.x + k * 40, y: F.grafico.y + 40 }] }]), { durata: D.viaggio })).then((ok) => { c.remove(); return ok; }));
    }
    const conta = R.contatore(V.richieste, 0, sc.metriche.richieste_giorno, { durata: D.lunga * 2, formatta: (n) => riempi(T.richieste, { n: fmt(n) }) });
    if (!(await Promise.all([conta, ...flusso])).every(Boolean) || gen !== R.generazione) return;
    for (let i = 0; i < V.valoriSistema.length; i++) {
      V.valoriSistema[i].textContent = sc.metriche.sistema[i].valore;
      if (!(await R.pulsa(V.valoriSistema[i], { scala: 1.1 }))) return;
    }
    V.lineaQ.setAttribute("opacity", "1");
    V.puntiQ.slice(0, -1).forEach((p) => p.setAttribute("opacity", "1"));
    if (!(await R.traccia(V.lineaQ, trQ.lunghezza, { durata: D.lunga * 2 })) || gen !== R.generazione) return;
    V.ultimo.setAttribute("opacity", "1");
    V.puntiQ.at(-1).setAttribute("opacity", "1");
    V.etichettaCalo.setAttribute("opacity", "1");
    R.pulsa(V.ultimo, { scala: 1.4 });
    contato = true;
    const c = calo(sc);
    const testo = riempi(T.calo, { prima: c.prima.toLocaleString(sc.locale), dopo: c.dopo.toLocaleString(sc.locale), calo: c.perc });
    scriviBanda(T.invito_calo, "avviso");
    esito = { testo, classe: "avviso" };
    disegnaDestra();
  }
  async function apriCalo() {
    if (s.passo !== "metriche") return;
    if (!contato) { scriviBanda(T.calo_prima, "neutro"); return; }
    if (calo_aperto) return;
    calo_aperto = true;
    V.calo.setAttribute("opacity", "1");
    const ult = punti.at(-1);
    const lavori = V.miniature.map((g, i) => {
      const r = miniatura(i);
      return R.anima(g, [{ opacity: 0, transform: `translate(${ult.x - r.x - r.w / 2}px, ${ult.y - r.y}px)`, scale: "0.3" }, { opacity: 1, transform: "translate(0px, 0px)", scale: "1" }], { durata: D.lunga, ritardo: i * D.breve, curva: kit.CURVE.muove });
    });
    await Promise.all(lavori);
    scriviBanda(T.calo_aperto, "ragiona");
    esito = { testo: T.calo_aperto, classe: "neutro" };
    disegnaDestra();
  }
  function apriTraccia(id) {
    if (s.passo !== "metriche" || !calo_aperto) return;
    tracciaAperta = id;
    V.miniature.forEach((g, i) => g.firstChild.style.setProperty("stroke-width", sc.metriche.tracce_calo[i] === id ? "4" : "2"));
    R.pulsa(V.miniature[sc.metriche.tracce_calo.indexOf(id)], { scala: 1.05 });
    const testo = riempi(T.traccia_aperta, { id });
    scriviBanda(testo, "errore");
    esito = { testo, classe: "male", righe: span.map((sp) => ({ testo: `${sp.nome} · ${sp.uscita}`, classe: sp.tipo === "errore" || sp.causa ? "errore" : "" })) };
    disegnaDestra();
  }

  // ------------------------------------------------ privacy: redazione e campione
  const pezzi = [];
  function disegnaRiga() {
    V.rigaPrivata.replaceChildren();
    pezzi.length = 0;
    for (const p of disponiRiga(sc, s.redazione, kit)) {
      const g = s_("g", {});
      if (p.dato) {
        const ruolo = s.redazione ? "neutro" : "errore";
        g.append(s_("rect", { x: p.x, y: p.y - 17, width: p.w, height: 24, rx: 7, fill: C(ruolo, "chiaro"), stroke: C(ruolo, s.redazione ? "testo" : "tinta"), "stroke-width": 1.5 }),
          tx({ x: p.x + 6, y: p.y, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, p.testo));
      } else g.append(tx({ x: p.x, y: p.y, "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro"), class: p.mono ? "ka-mono" : null }, p.testo));
      V.rigaPrivata.append(g);
      pezzi.push({ g, dato: p.dato });
    }
    V.inChiaro.textContent = riempi(T.in_chiaro, { n: datiInChiaro(sc, s.redazione) });
    V.inChiaro.style.setProperty("fill", s.redazione ? C("tenue") : C("errore", "testo"));
  }
  async function redigi(anima) {
    aggiornaComandi();
    if (s.passo !== "privacy") return;
    const prima = pezzi.filter((p) => p.dato).map((p) => p.g);
    if (anima) await Promise.all(prima.map((g) => R.anima(g, [{ opacity: 1 }, { opacity: 0, translate: "0px -6px" }], { durata: D.breve })));
    disegnaRiga();
    if (anima) pezzi.filter((p) => p.dato).forEach((p) => R.anima(p.g, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }));
    const testo = s.redazione ? T.pii_redatti : riempi(T.pii_chiaro, { n: datiInChiaro(sc, false) });
    scriviBanda(testo, s.redazione ? "ok" : "errore");
    esito = { testo, classe: s.redazione ? "ok" : "male", righe: [{ testo: segmentiRiga(sc, s.redazione).map((p) => p.testo).join(" "), classe: s.redazione ? "" : "errore" }] };
    disegnaDestra();
  }
  function archiviaFermo() {
    archiviato = false;
    V.pallini.replaceChildren();
    V.pila.replaceChildren();
    for (const p of pallini(sc, s.campionamento)) {
      const c = s_("circle", { cx: 0, cy: 0, r: F.pallini.r, fill: C(p.errore ? "errore" : "ok") });
      R.posiziona(c, postoPallino(p.i));
      V.pallini.append(c);
    }
    V.conservate.textContent = riempi(T.conservate, { n: 0 });
    V.erroriTenuti.textContent = riempi(T.errori_tenuti, { n: 0, tot: sc.metriche.errori_giorno });
  }
  async function archivia() {
    if (s.passo !== "privacy") return;
    R.annulla();
    archiviaFermo();
    const gen = R.generazione;
    const lista = pallini(sc, s.campionamento);
    const a = archivio(sc, s.campionamento);
    scriviBanda(s.campionamento === "tutto" ? T.archivia_tutto : T.archivia_campione, "dato");
    const nodi = [...V.pallini.childNodes];
    let k = 0;
    const lavori = [];
    for (const p of lista) {
      const c = nodi[p.i];
      if (!p.tenuto) { R.anima(c, [{ opacity: 1 }, { opacity: 0.15 }], { durata: D.media }); continue; }
      const da = postoPallino(p.i), dove = postoPila(k);
      const ritardo = k * 40;
      k += 1;
      lavori.push(R.attendi(ritardo).then((ok) => ok && R.viaggia(c, kit.tracciato([{ cubica: [da, { x: da.x + 80, y: da.y - 40 }, { x: dove.x - 40, y: dove.y - 60 }, dove] }]), { durata: D.viaggio })).then((ok) => { if (ok) c.setAttribute("r", String(F.pila.r)); return ok; }));
    }
    const conta = R.contatore(V.conservate, 0, a.conservate, { durata: D.lunga * 2, formatta: (n) => riempi(T.conservate, { n: fmt(n) }) });
    const err = R.contatore(V.erroriTenuti, 0, a.errori, { durata: D.lunga * 2, formatta: (n) => riempi(T.errori_tenuti, { n, tot: sc.metriche.errori_giorno }) });
    if (!(await Promise.all([conta, err, ...lavori])).every(Boolean) || gen !== R.generazione) return;
    archiviato = true;
    const testo = s.campionamento === "tutto" ? riempi(T.archivio_tutto, { tot: fmt(a.conservate) }) : riempi(T.archivio_campione, { n: fmt(a.conservate), tot: fmt(sc.metriche.richieste_giorno), succ: fmt(a.riuscite), err: a.errori });
    scriviBanda(testo, s.campionamento === "tutto" ? "avviso" : "ok");
    esito = { testo, classe: s.campionamento === "tutto" ? "avviso" : "ok" };
    disegnaDestra();
  }

  // ------------------------------------------------ decidi
  function segnaDomande(anima) {
    const v = verificato ? verifica(sc, s) : null;
    for (const d of V.domande) {
      const scelta = s.scelte[d.id];
      d.pillola.replaceChildren();
      d.segno.replaceChildren();
      d.box.style.setProperty("stroke", C("linea"));
      if (scelta) {
        const W = F.domanda.pillola_w;
        const x = d.r.x + d.r.w - W - 10, y = d.r.y + (d.r.h - 26) / 2;
        d.pillola.append(s_("rect", { x, y, width: W, height: 26, rx: 13, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 1.5 }),
          tx({ x: x + W / 2, y: y + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, nomePilastro(scelta)));
        if (anima === d.id) {
          const p = V.pilastri[scelta].r;
          const da = { x: p.x + p.w / 2 - x - W / 2, y: p.y + p.h / 2 - y - 13 };
          R.anima(d.pillola, [{ transform: `translate(${da.x}px, ${da.y}px)` }, { transform: "translate(0px, 0px)" }], { durata: D.viaggio, curva: kit.CURVE.muove });
        }
      }
      const riga = v && v.righe.find((r) => r.id === d.id);
      if (riga) {
        const ruolo = riga.esito === "giusto" ? "ok" : "errore";
        d.box.style.setProperty("stroke", C(ruolo, "testo"));
        const cx = d.r.x + d.r.w - F.domanda.pillola_w - 30, cy = d.r.y + d.r.h / 2;
        d.segno.append(s_("circle", { cx, cy, r: 10, fill: C(ruolo, "testo") }),
          s_("path", { d: ruolo === "ok" ? `M${cx - 5},${cy} l3,4 l7,-8` : `M${cx - 4},${cy - 4} l8,8 M${cx + 4},${cy - 4} l-8,8`, fill: "none", stroke: C("carta"), "stroke-width": 2.5 }));
        if (ruolo === "ok") R.pulsa(d.g, { scala: 1.02 }); else R.scuoti(d.g);
      }
    }
  }
  function scegli(id, v) {
    if (v && !PILASTRI.includes(v)) throw new Error(`pilastro sconosciuto: ${v}`);
    const scelte = { ...s.scelte };
    if (v) scelte[id] = v; else delete scelte[id];
    s.scelte = scelte;
    verificato = false;
    if (s.passo !== "decidi") return;
    segnaDomande(id);
    disegnaDestra();
  }
  function controlla() {
    if (s.passo !== "decidi") return;
    verificato = true;
    segnaDomande(null);
    const v = verifica(sc, s);
    scriviBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
    disegnaDestra();
  }

  // ------------------------------------------------ stato
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    for (const k of ["id_comune", "filo", "redazione"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!CAMPIONI.includes(nuovo.campionamento)) throw new Error(`stato_animazione: campionamento «${nuovo.campionamento}»`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.domande.some((q) => q.id === id)) throw new Error(`stato_animazione: domanda sconosciuta «${id}»`);
      if (!PILASTRI.includes(v)) throw new Error(`stato_animazione: pilastro «${v}»`);
    }
    Object.assign(s, nuovo);
    verificato = false;
    fermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, scriviRegistro, suonaTraccia, contaCruscotti, apriCalo, archivia, controlla, regia: R },
  };
}
