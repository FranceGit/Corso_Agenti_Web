// Lezione interattiva "Metriche di business e metriche tecniche" (P7.5), con il kit delle animazioni (contesto.kit,
// carta di stile docs/CARTA_STILE_ANIMAZIONI.md). La piramide delle metriche: in cima la stella polare (pipeline,
// opportunità), sotto gli obiettivi raggiunti, le metriche tecniche e le tracce; a lato le metriche di attività. Un
// impulso parte da una metrica e sale lungo i collegamenti fino a dove arriva (la latenza arriva alla pipeline, le
// email inviate rimbalzano: nessun collegamento). Il volume di email fa crescere le barre dell'attività e del rischio
// mentre le opportunità restano piatte. Il gruppo di controllo: i lead si dividono in due recinti e le curve con le
// loro bande d'incertezza si separano con le settimane. Il volano: un errore osservato fa il giro dei quattro passi e
// diventa un caso del set. «Decidi tu»: quale numero dimostra il valore. Testi e numeri (illustrativi) dallo scenario.

const COMPONENTE = "metriche_impatto";
const PASSI = ["piramide", "volume", "esperimento", "volano", "decidi"];
const CONFRONTI = ["prima_dopo", "controllo"];
const LIVELLI = ["stella", "obiettivi", "tecniche", "tracce"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26 };
const PARK = { m: 2147483647, a: 16807 };
const RUOLO_LIVELLO = { stella: "ok", obiettivi: "dato", tecniche: "agente", tracce: "neutro", attivita: "neutro", rischio: "errore" };

const STILE = `
.lz-${COMPONENTE} .mi-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .mi-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .mi-scelta { display: grid; gap: 3px; margin: 3px 0; font-size: 14px; }
.lz-${COMPONENTE} .mi-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .mi-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .mi-righe .giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .mi-righe .quasi { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .mi-righe .sbagliato, .lz-${COMPONENTE} .mi-righe .vuoto, .lz-${COMPONENTE} .mi-righe .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Valori delle metriche al livello di volume scelto (indice in scenario.volume.livelli). */
export function valori(sc, volume) {
  const f = sc.volume.livelli[volume];
  if (f === undefined) throw new Error(`volume fuori scala «${volume}»`);
  const M = sc.modello;
  const email = M.email_base * f;
  const opportunita = Math.round(M.opportunita_base * (1 + M.guadagno * (1 - 1 / f)) - M.calo_per_livello * Math.max(0, f - M.soglia_fastidio));
  return { email, foglio: M.foglio_base * f, opportunita, pipeline: opportunita * M.valore_opportunita, disiscrizioni: Math.round(email * M.tasso_disiscrizione * f), reclami: Math.round(email * M.tasso_reclami * f) };
}
/** Fin dove sale un impulso partito da una metrica: il cammino lungo i collegamenti verso l'alto (primo collegamento). */
export function salita(sc, id) {
  const cammino = [id];
  let cur = id;
  for (;;) {
    const avanti = sc.collegamenti.find(([a]) => a === cur);
    if (!avanti) break;
    cur = avanti[1];
    if (cammino.includes(cur)) throw new Error(`collegamenti circolari da ${id}`);
    cammino.push(cur);
  }
  const ultimo = sc.metriche.find((m) => m.id === cur);
  return { cammino, arriva: ultimo.livello === "stella", isolata: cammino.length === 1 };
}
/** Esperimento: effetto apparente (mese contro mese) e confronto con il gruppo di controllo dopo t settimane. */
export function esperimento(sc, settimane) {
  const X = sc.esperimento;
  const t = settimane;
  const agente = X.serie_agente[t - 1], controllo = X.serie_controllo[t - 1];
  if (agente === undefined || controllo === undefined) throw new Error(`settimane fuori scala «${t}»`);
  const banda = X.banda_base / Math.sqrt(t);
  const quante = X.bande_differenza_chiara;
  if (typeof quante !== "number" || !(quante > 0)) throw new Error("metriche_impatto: manca il numero «esperimento.bande_differenza_chiara» nello scenario");
  const diff = Math.round((agente - controllo) * 100) / 100;
  return { apparente: Math.round((X.dicembre_agente / X.novembre - 1) * 100), agente, controllo, diff, banda: Math.round(banda * 100) / 100, chiaro: diff > quante * banda, effetto_finale: Math.round((X.dicembre_agente - X.dicembre_controllo) * 100) / 100 };
}
/** Lead divisi «a caso» (generatore deterministico con seme fisso) fra gruppo con agente e gruppo di controllo. */
export function gruppi(sc) {
  const X = sc.esperimento;
  let x = X.seme;
  return Array.from({ length: X.lead_puntini }, () => { x = (x * PARK.a) % PARK.m; return x / PARK.m < 0.5 ? "agente" : "controllo"; });
}
export function volano(sc, n) {
  const V = sc.volano;
  const finito = n >= V.passi.length;
  return { fatti: n, tot: V.passi.length, casi: V.casi_set + (finito ? 1 : 0), corrette: finito ? V.corrette_dopo : V.corrette_prima, risposte: finito ? V.risposte_dopo : V.risposte_prima, finito };
}
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.numeri.find((x) => x.id === id).nome;
  const righe = sc.ordine_casi.map((id, i) => {
    const c = sc.casi.find((x) => x.id === id);
    if (!c) throw new Error(`caso sconosciuto: ${id}`);
    const scelta = s.scelte[id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    piramide: { cx: 216, livelli: { stella: { y: 40, w: 304, chip_w: 140 }, obiettivi: { y: 110, w: 344, chip_w: 140 }, tecniche: { y: 180, w: 404, chip_w: 124 }, tracce: { y: 250, w: 416, chip_w: 124 } }, h: 64, chip: { h: 30, gap: 8 } },
    lato: { x: 440, w: 152, y: 40, chip_h: 30 },
    nota_isolata_y: 30,
    banda: { x: 8, y: 360, w: 584, h: 72 },
    barre: { x0: 56, passo: 132, w: 76, base: 290, alto: 190, etichetta_y: 312 },
    recinti: { y: 44, h: 78, gap: 16, puntino: 5 },
    grafico: { x0: 64, x1: 572, y0: 150, y1: 300 },
    barre_mese: { x0: 120, passo: 140, w: 90, base: 290, alto: 170 },
    ruota: { cx: 196, cy: 196, r: 100, chip_w: 168, chip_h: 44 },
    pannello: { x: 392, y: 44, w: 200, h: 306 },
    situazione: { x: 8, y: 8, w: 584, h: 64, gap: 4, pillola_w: 176 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    chip: { max: F.piramide.livelli.tecniche.chip_w - 12, px: PX.testo },
    lato: { max: F.lato.w - 16, px: PX.testo },
    barra: { max: F.barre.passo - 8, righe: 2, px: PX.testo },
    ruota: { max: F.ruota.chip_w - 16, righe: 2, px: PX.testo },
    pannello: { max: F.pannello.w - 20, righe: 2, px: PX.testo },
    situazione: { max: F.situazione.w - F.situazione.pillola_w - 70, righe: 3, px: PX.testo },
  };
}
/** Riquadro (trapezio) di un livello della piramide e posto delle sue schede. */
export function livello(id) {
  const P = F.piramide;
  const L = P.livelli[id];
  if (!L) throw new Error(`livello sconosciuto: ${id}`);
  return { x0: P.cx - L.w / 2, x1: P.cx + L.w / 2, y: L.y, h: P.h };
}
export function postoMetrica(sc, id) {
  const m = sc.metriche.find((x) => x.id === id);
  if (!m) throw new Error(`metrica sconosciuta: ${id}`);
  const P = F.piramide, Cc = P.chip;
  if (LIVELLI.includes(m.livello)) {
    const ms = sc.metriche.filter((x) => x.livello === m.livello);
    const k = ms.indexOf(m);
    const w = P.livelli[m.livello].chip_w;
    const larg = ms.length * w + (ms.length - 1) * Cc.gap;
    const L = livello(m.livello);
    return { x: P.cx - larg / 2 + k * (w + Cc.gap), y: L.y + 26, w, h: Cc.h };
  }
  const A = F.lato;
  const att = sc.metriche.filter((x) => x.livello === "attivita");
  const ris = sc.metriche.filter((x) => x.livello === "rischio");
  const lista = m.livello === "attivita" ? att : ris;
  const y0 = m.livello === "attivita" ? A.y + 26 : A.y + 26 + att.length * (A.chip_h + 8) + 40;
  return { x: A.x, y: y0 + lista.indexOf(m) * (A.chip_h + 8), w: A.w, h: A.chip_h };
}
/** Indice di una barra: valore al volume scelto diviso il valore al volume ×1. */
export function indice(sc, id, volume) { return valori(sc, volume)[id] / valori(sc, 0)[id]; }
/** Altezza di una barra su una scala comune: il massimo della scala è l'indice del volume più alto; oltre, la barra si ferma al bordo. */
export function altezzaBarra(sc, id, volume) {
  const tetto = Math.max(...sc.volume.livelli) / sc.volume.livelli[0];
  return Math.max(4, Math.min(1, indice(sc, id, volume) / tetto) * F.barre.alto);
}
export function postoBarra(i) { const B = F.barre; return { x: B.x0 + i * B.passo, w: B.w }; }
export function postoRuota(i, n) {
  const R = F.ruota;
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return { x: R.cx + R.r * Math.cos(a), y: R.cy + R.r * Math.sin(a), gradi: (a * 180) / Math.PI };
}
export function postoPuntino(sc, i, dove) {
  const R = F.recinti, X = sc.esperimento;
  const largo = (F.vb.w - 16 - R.gap) / 2;
  if (dove === "fila") {
    const n = X.lead_puntini, passo = (F.vb.w - 40) / n;
    return { x: 20 + i * passo + passo / 2, y: R.y + R.h / 2 };
  }
  const g = gruppi(sc);
  const k = g.slice(0, i).filter((x) => x === g[i]).length;
  const x0 = g[i] === "agente" ? 8 : 8 + largo + R.gap;
  const col = 12;
  return { x: x0 + 16 + (k % col) * 20, y: R.y + 34 + Math.floor(k / col) * 16 };
}
export function puntoCurva(sc, k, v) {
  const G = F.grafico, X = sc.esperimento;
  const n = X.serie_agente.length;
  return { x: G.x0 + (k / (n - 1)) * (G.x1 - G.x0), y: G.y1 - ((Math.min(X.grafico_max, Math.max(X.grafico_min, v)) - X.grafico_min) / (X.grafico_max - X.grafico_min)) * (G.y1 - G.y0) };
}
export const riquadroSituazione = (i) => ({ x: F.situazione.x, y: F.situazione.y + i * (F.situazione.h + F.situazione.gap), w: F.situazione.w, h: F.situazione.h });
export function geometriaEtichette(sc, kit) {
  const out = [];
  const E = sc.etichette;
  for (const l of sc.livelli) {
    const L = livello(l.id);
    out.push({ id: `livello_${l.id}`, x: L.x0 + 14, y: L.y + 18, anchor: "start", testo: l.nome, px: PX.testo, grassetto: true, vista: "piramide" });
  }
  for (const m of sc.metriche) {
    const r = postoMetrica(sc, m.id);
    out.push({ id: `metrica_${m.id}`, x: r.x + r.w / 2, y: r.y + 20, anchor: "middle", testo: m.breve, px: PX.testo, grassetto: true, vista: "piramide", riquadro: r, gruppo: m.livello === "rischio" ? "rischio" : null });
  }
  out.push({ id: "titolo_attivita", x: F.lato.x, y: F.lato.y + 16, anchor: "start", testo: E.attivita, px: PX.testo, grassetto: true, vista: "piramide" });
  const r0 = postoMetrica(sc, sc.metriche.find((m) => m.livello === "rischio").id);
  out.push({ id: "titolo_rischio", x: F.lato.x, y: r0.y - 10, anchor: "start", testo: E.rischio_titolo, px: PX.testo, grassetto: true, vista: "piramide", gruppo: "rischio" });
  // barre del volume
  sc.barre.forEach((b, i) => {
    const p = postoBarra(i);
    kit.aCapoPx(b.nome, PX.testo, limiti().barra.max).forEach((r, k) => out.push({ id: `barra_${b.id}_${k}`, x: p.x + p.w / 2, y: F.barre.etichetta_y + k * 18, anchor: "middle", testo: r, px: PX.testo, grassetto: true, vista: "volume" }));
  });
  // esperimento
  const R = F.recinti, largo = (F.vb.w - 16 - R.gap) / 2;
  out.push({ id: "recinto_agente", x: 8 + 12, y: R.y + 18, anchor: "start", testo: E.con_agente, px: PX.testo, grassetto: true, vista: "controllo" });
  out.push({ id: "recinto_controllo", x: 8 + largo + R.gap + 12, y: R.y + 18, anchor: "start", testo: E.senza_agente, px: PX.testo, grassetto: true, vista: "controllo" });
  const G = F.grafico;
  out.push({ id: "asse_settimane", x: G.x1, y: G.y1 + 22, anchor: "end", testo: E.asse_settimane, px: PX.testo, vista: "controllo" });
  for (const v of sc.esperimento.tacche) out.push({ id: `tacca_conv_${v}`, x: G.x0 - 8, y: puntoCurva(sc, 0, v).y + 5, anchor: "end", testo: riempi(sc.testi.formato_percento1, { n: v }), px: PX.testo, vista: "controllo" });
  out.push({ id: "titolo_grafico", x: G.x0, y: G.y0 - 10, anchor: "start", testo: E.conversioni, px: PX.testo, grassetto: true, vista: "controllo" });
  sc.esperimento.barre_mese.forEach((b, i) => {
    const B = F.barre_mese;
    kit.aCapoPx(b.nome, PX.testo, B.passo - 10).forEach((r, k) => out.push({ id: `mese_${i}_${k}`, x: B.x0 + i * B.passo + B.w / 2, y: B.base + 22 + k * 18, anchor: "middle", testo: r, px: PX.testo, grassetto: true, vista: "prima_dopo" }));
  });
  // volano
  const P = F.pannello;
  out.push({ id: "titolo_set", x: P.x + 12, y: P.y + 24, anchor: "start", testo: E.set_valutazione, px: PX.testo, grassetto: true, vista: "volano", riquadro: P });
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
  const fmt = (n, d = 0) => n.toLocaleString(sc.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  const metrica = (id) => sc.metriche.find((m) => m.id === id);

  const s = { passo: PASSI[0], volume: 0, rischio: false, confronto: "prima_dopo", settimane: sc.settimane.valori[0], scelte: {} };
  let giri = 0;
  let verificato = false;
  let avviato = false;
  let esito = null;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori_, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori_.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const segVolume = segmentato(sc.volume.etichetta, sc.volume.livelli.map((_, i) => i), (i) => riempi(T.formato_indice, { n: sc.volume.livelli[i] }), (i) => { s.volume = i; aggiornaVolume(true); });
  const intRischio = interruttore(E.rischio, (v) => { s.rischio = v; aggiornaVolume(true); });
  const segConfronto = segmentato(E.confronto, CONFRONTI, (v) => E[v], (v) => { s.confronto = v; fermo(); });
  const segSett = segmentato(sc.settimane.etichetta, sc.settimane.valori, (n) => String(n), (n) => { const prima = s.settimane; s.settimane = n; disegnaCurve(prima); });
  const gruppiC = {
    piramide: h("div", { class: "mi-gruppo" }, ...sc.impulsi.map((id) => btn(riempi(E.segui, { nome: metrica(id).breve }), () => impulso(id), id === sc.impulsi[0]))),
    volume: h("div", { class: "mi-gruppo" }, segVolume.nodo, intRischio.nodo),
    esperimento: h("div", { class: "mi-gruppo" }, segConfronto.nodo, btn(E.avvia, () => avviaEsperimento(), true), segSett.nodo),
    volano: h("div", { class: "mi-gruppo" }, btn(E.gira, () => gira(), true), btn(E.ricomincia, () => fermo())),
    decidi: h("div", { class: "mi-gruppo" }),
  };
  const tendine = {};
  sc.ordine_casi.forEach((id, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.numeri.map((x) => h("option", { value: x.id }, x.nome)));
    tendine[id] = sel;
    gruppiC.decidi.append(h("label", { class: "mi-scelta" }, h("span", {}, riempi(E.caso_n, { n: i + 1 })), sel));
  });
  gruppiC.decidi.append(btn(E.controlla, () => controlla(), true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppiC));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (filtro, extra = {}) => geo.filter(filtro).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), ...extra }, e.testo));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const V = {};

  // --- piramide
  V.piramide = s_("g", {});
  V.etichetteLivelli = s_("g", {});
  const P = F.piramide;
  for (const l of sc.livelli) {
    const L = livello(l.id);
    const sotto = LIVELLI.indexOf(l.id) < LIVELLI.length - 1 ? livello(LIVELLI[LIVELLI.indexOf(l.id) + 1]) : L;
    const rientro = (sotto.x1 - sotto.x0 - (L.x1 - L.x0)) / 2;
    const ruolo = RUOLO_LIVELLO[l.id];
    V.piramide.append(s_("polygon", { points: `${L.x0},${L.y} ${L.x1},${L.y} ${L.x1 + rientro},${L.y + L.h} ${L.x0 - rientro},${L.y + L.h}`, fill: C(ruolo, "chiaro"), stroke: C("linea"), "stroke-width": 1 }));
    V.etichetteLivelli.append(...etId(`livello_${l.id}`, { fill: C(ruolo, "testo"), stroke: C(ruolo, "chiaro"), "stroke-width": 5, "stroke-linejoin": "round", "paint-order": "stroke" }));
  }
  V.collegamenti = s_("g", {});
  const centroM = (id) => { const r = postoMetrica(sc, id); return { x: r.x + r.w / 2, y: r.y + r.h / 2, r }; };
  const tratto = (a, b) => {
    const A = centroM(a), B = centroM(b);
    if (Math.abs(A.y - B.y) < 1) { // stesso livello: dal fianco di una scheda al fianco dell'altra
      const dx = B.x > A.x ? 1 : -1;
      return [{ linea: [{ x: A.x + dx * A.r.w / 2, y: A.y }, { x: B.x - dx * B.r.w / 2, y: B.y }] }];
    }
    const p0 = { x: A.x, y: A.r.y }, p3 = { x: B.x, y: B.r.y + B.r.h };
    return [{ cubica: [p0, { x: p0.x, y: p0.y - 20 }, { x: p3.x, y: p3.y + 20 }, p3] }];
  };
  V.archi = sc.collegamenti.map(([a, b]) => {
    const tr = kit.tracciato(tratto(a, b));
    const el = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 2 });
    V.collegamenti.append(el);
    return { a, b, el, tr };
  });
  V.schede = Object.fromEntries(sc.metriche.map((m) => {
    const r = postoMetrica(sc, m.id);
    const ruolo = RUOLO_LIVELLO[m.livello];
    const box = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 15, fill: C("carta"), stroke: C(ruolo, ruolo === "neutro" ? "testo" : "tinta"), "stroke-width": 2, "stroke-dasharray": m.livello === "attivita" ? "5 4" : null });
    const g = s_("g", {}, box, ...etId(`metrica_${m.id}`, { fill: C(ruolo, "testo") }));
    R.cliccabile(g, riempi(T.apri_metrica, { nome: m.nome }), () => impulso(m.id));
    return [m.id, { g, box, r, ruolo }];
  }));
  V.rischioG = s_("g", {}, ...etId("titolo_rischio", { fill: C("errore", "testo") }), ...sc.metriche.filter((m) => m.livello === "rischio").map((m) => V.schede[m.id].g));
  V.impulso = s_("circle", { cx: 0, cy: 0, r: 8, fill: C("azione"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
  const riposoImpulso = (() => { const r = postoMetrica(sc, sc.impulsi[0]); return { x: r.x + r.w / 2, y: r.y }; })();
  R.posiziona(V.impulso, riposoImpulso);
  V.note = s_("g", {});
  V.vistaPiramide = s_("g", {}, V.piramide, V.collegamenti, V.etichetteLivelli, ...etId("titolo_attivita", { fill: C("neutro", "testo") }),
    ...sc.metriche.filter((m) => m.livello !== "rischio").map((m) => V.schede[m.id].g), V.rischioG, V.impulso, V.note);

  // --- volume: le barre
  const Bb = F.barre;
  V.barre = sc.barre.map((b, i) => {
    const p = postoBarra(i);
    const ruolo = RUOLO_LIVELLO[b.livello];
    const fondo = s_("rect", { x: p.x, y: Bb.base - Bb.alto, width: p.w, height: Bb.alto, rx: 8, fill: "none", stroke: C("linea"), "stroke-width": 1.5, "stroke-dasharray": "4 4" });
    const barra = s_("rect", { x: p.x, y: Bb.base - 2, width: p.w, height: 2, rx: 8, fill: C(ruolo, ruolo === "neutro" ? "testo" : "tinta") });
    const valore = tx({ x: p.x + p.w / 2, y: Bb.base - 10, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C(ruolo, "testo") }, "");
    const g = s_("g", {}, fondo, barra, valore, ...et((e) => e.id.startsWith(`barra_${b.id}_`), { fill: C(ruolo, "testo") }));
    return { id: b.id, livello: b.livello, g, barra, valore, ruolo, p };
  });
  V.buste = s_("g", {});
  V.vistaVolume = s_("g", {}, s_("line", { x1: 24, x2: 576, y1: Bb.base, y2: Bb.base, stroke: C("tenue"), "stroke-width": 2 }), ...V.barre.map((b) => b.g), V.buste);

  // --- esperimento
  const Rc = F.recinti, largo = (F.vb.w - 16 - Rc.gap) / 2;
  V.recinti = s_("g", {}, s_("rect", { x: 8, y: Rc.y, width: largo, height: Rc.h, rx: 12, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 1.5 }),
    s_("rect", { x: 8 + largo + Rc.gap, y: Rc.y, width: largo, height: Rc.h, rx: 12, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 1.5 }),
    ...etId("recinto_agente", { fill: C("agente", "testo") }), ...etId("recinto_controllo", { fill: C("neutro", "testo") }));
  V.puntini = gruppi(sc).map((g) => { const c = s_("circle", { cx: 0, cy: 0, r: Rc.puntino, fill: C("tenue") }); return c; });
  V.puntiniG = s_("g", {}, ...V.puntini);
  const G = F.grafico;
  V.curve = s_("g", {});
  V.esitoGrafico = tx({ x: G.x1, y: G.y0 - 10, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, "");
  V.vistaControllo = s_("g", {}, V.recinti, V.puntiniG,
    s_("line", { x1: G.x0, y1: G.y1, x2: G.x1, y2: G.y1, stroke: C("tenue"), "stroke-width": 1.5 }), s_("line", { x1: G.x0, y1: G.y0, x2: G.x0, y2: G.y1, stroke: C("tenue"), "stroke-width": 1.5 }),
    ...etId("asse_settimane", { fill: C("tenue") }), ...etId("titolo_grafico"), ...et((e) => e.id.startsWith("tacca_conv_"), { fill: C("tenue") }), V.curve, V.esitoGrafico);
  const Bm = F.barre_mese;
  V.mesi = sc.esperimento.barre_mese.map((b, i) => {
    const x = Bm.x0 + i * Bm.passo;
    const ruolo = b.ruolo;
    const barra = s_("rect", { x, y: Bm.base - 2, width: Bm.w, height: 2, rx: 8, fill: C(ruolo, ruolo === "neutro" ? "testo" : "tinta"), "stroke-dasharray": b.nascosta ? "5 4" : null });
    const valore = tx({ x: x + Bm.w / 2, y: Bm.base - 10, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C(ruolo, "testo") }, "");
    const g = s_("g", { opacity: b.nascosta ? 0 : 1 }, s_("rect", { x, y: Bm.base - Bm.alto, width: Bm.w, height: Bm.alto, rx: 8, fill: "none", stroke: C("linea"), "stroke-width": 1.5, "stroke-dasharray": "4 4" }), barra, valore,
      ...et((e) => e.id.startsWith(`mese_${i}_`), { fill: C(ruolo, "testo") }));
    return { g, barra, valore, b, x };
  });
  V.freccia = s_("g", {});
  V.vistaPrimaDopo = s_("g", {}, s_("line", { x1: 60, x2: 560, y1: Bm.base, y2: Bm.base, stroke: C("tenue"), "stroke-width": 2 }), ...V.mesi.map((m) => m.g), V.freccia);

  // --- volano
  const Ru = F.ruota;
  const nPassi = sc.volano.passi.length;
  V.anello = s_("g", {}, s_("circle", { cx: Ru.cx, cy: Ru.cy, r: Ru.r, fill: "none", stroke: C("linea"), "stroke-width": 6 }),
    ...[45, 135, 225, 315].map((g) => { const a = ((g - 90) * Math.PI) / 180, x = Ru.cx + Ru.r * Math.cos(a), y = Ru.cy + Ru.r * Math.sin(a); return s_("path", { d: "M-6,-7 L6,0 L-6,7 z", transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${g})`, fill: C("tenue") }); }));
  V.passiVolano = sc.volano.passi.map((p, i) => {
    const q = postoRuota(i, nPassi);
    const x = q.x - Ru.chip_w / 2, y = q.y - Ru.chip_h / 2;
    const righe = kit.aCapoPx(p.nome, PX.testo, limiti().ruota.max, { grassetto: true });
    const box = s_("rect", { x, y, width: Ru.chip_w, height: Ru.chip_h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const g = s_("g", {}, box, s_("circle", { cx: x + 16, cy: q.y, r: 10, fill: C("inchiostro") }), tx({ x: x + 16, y: q.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(i + 1)),
      tx({ x: x + 32, y: q.y + (righe.length === 1 ? 5 : -4), "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, righe));
    return { g, box };
  });
  V.errore = s_("g", { opacity: 0, transform: `translate(${Ru.cx},${Ru.cy})` }, s_("circle", { cx: 0, cy: 0, r: 11, fill: C("avviso"), stroke: C("carta"), "stroke-width": 2 }), s_("path", { d: "M0,-5 v6 M0,4 v1", stroke: C("carta"), "stroke-width": 3, "stroke-linecap": "round" }));
  const Pa = F.pannello;
  V.casiSet = tx({ x: Pa.x + 12, y: Pa.y + 56, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "");
  V.contatori = [0, 1, 2, 3].map((k) => tx({ x: Pa.x + 12, y: Pa.y + 120 + k * 20, "font-size": PX.testo, "font-weight": k % 2 === 0 ? 700 : 500, fill: C(k % 2 === 0 ? "inchiostro" : "tenue") }, ""));
  V.pila = s_("g", {});
  V.vistaVolano = s_("g", {}, V.anello, ...V.passiVolano.map((p) => p.g),
    s_("rect", { x: Pa.x, y: Pa.y, width: Pa.w, height: Pa.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), ...etId("titolo_set"), V.casiSet, ...V.contatori, V.pila, V.errore);

  // --- decidi
  V.situazioni = sc.ordine_casi.map((id, i) => {
    const q = sc.casi.find((x) => x.id === id);
    const r = riquadroSituazione(i);
    const righe = kit.aCapoPx(q.testo, PX.testo, limiti().situazione.max);
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const pillola = s_("g", {});
    const segno = s_("g", {});
    const g = s_("g", {}, box, s_("circle", { cx: r.x + 22, cy: r.y + r.h / 2, r: 13, fill: C("inchiostro") }),
      tx({ x: r.x + 22, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(i + 1)),
      tx({ x: r.x + 46, y: r.y + (r.h - righe.length * PX.testo * kit.TIPO.interlinea) / 2 + 13, "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro") }, righe), pillola, segno);
    return { id, g, box, pillola, segno, r };
  });
  V.vistaDecidi = s_("g", {}, ...V.situazioni.map((x) => x.g));

  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.banda = s_("g", {});
  cam.append(V.vistaPiramide, V.vistaVolume, V.vistaControllo, V.vistaPrimaDopo, V.vistaVolano, V.vistaDecidi, V.bandaFondo, V.banda);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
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
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (verificato) {
        const v = verifica(sc, s);
        figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
        figli.push(h("div", { class: "mi-righe" }, ...v.righe.map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${esito ? esito.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, esito ? esito.testo : E.attesa)));
      if (esito && esito.righe) figli.push(h("div", { class: "mi-righe" }, ...esito.righe.map((r) => h("div", { class: r.classe || "" }, r.testo))));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppiC)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === String(v))));
    premi(segVolume.g, s.volume);
    premi(segConfronto.g, s.confronto);
    premi(segSett.g, s.settimane);
    segSett.nodo.classList.toggle("nascosto", s.confronto !== "controllo");
    intRischio.inp.checked = s.rischio;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  function vista() {
    if (s.passo === "esperimento") return s.confronto === "controllo" ? "controllo" : "prima_dopo";
    return s.passo;
  }
  function fermo() {
    R.annulla();
    esito = null;
    avviato = false;
    giri = 0;
    const v = vista();
    const VISTE = { piramide: V.vistaPiramide, volume: V.vistaVolume, controllo: V.vistaControllo, prima_dopo: V.vistaPrimaDopo, volano: V.vistaVolano, decidi: V.vistaDecidi };
    for (const [k, g] of Object.entries(VISTE)) g.style.setProperty("display", k === v ? "inline" : "none");
    // piramide
    V.note.replaceChildren();
    V.impulso.setAttribute("opacity", "0");
    R.posiziona(V.impulso, riposoImpulso);
    V.archi.forEach((a) => { a.el.style.setProperty("stroke", C("linea")); a.el.style.setProperty("stroke-width", "2"); });
    for (const x of Object.values(V.schede)) { x.box.style.setProperty("fill", C("carta")); x.g.style.removeProperty("opacity"); }
    V.rischioG.style.setProperty("display", "none");
    // volume
    V.buste.replaceChildren();
    aggiornaVolume(false);
    // esperimento
    V.puntini.forEach((c, i) => { R.posiziona(c, postoPuntino(sc, i, "fila")); c.style.setProperty("fill", C("tenue")); });
    V.curve.replaceChildren();
    V.esitoGrafico.textContent = "";
    V.mesi.forEach((m) => { m.barra.setAttribute("y", String(F.barre_mese.base - 2)); m.barra.setAttribute("height", "2"); m.valore.textContent = ""; m.g.setAttribute("opacity", m.b.nascosta ? "0" : "1"); });
    V.freccia.replaceChildren();
    // volano
    V.passiVolano.forEach((p) => { p.box.style.setProperty("stroke", C("linea")); p.box.style.setProperty("fill", C("carta")); });
    V.errore.setAttribute("opacity", "0");
    R.posiziona(V.errore, { x: Ru.cx, y: Ru.cy });
    V.pila.replaceChildren();
    scriviVolano(volano(sc, 0));
    segnaSituazioni(null);
    const banda = { piramide: E.banda_piramide, volume: E.banda_volume, controllo: E.banda_controllo, prima_dopo: E.banda_prima_dopo, volano: E.banda_volano, decidi: E.banda_decidi }[v];
    scriviBanda(banda, "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ piramide: l'impulso sale
  async function impulso(id) {
    if (s.passo !== "piramide") return;
    R.annulla();
    V.note.replaceChildren();
    V.archi.forEach((a) => { a.el.style.setProperty("stroke", C("linea")); a.el.style.setProperty("stroke-width", "2"); });
    for (const x of Object.values(V.schede)) x.box.style.setProperty("fill", C("carta"));
    const gen = R.generazione;
    const sal = salita(sc, id);
    const m = metrica(id);
    V.schede[id].box.style.setProperty("fill", C("azione", "chiaro"));
    R.pulsa(V.schede[id].g, { scala: 1.06 });
    const c0 = centroM(id);
    V.impulso.setAttribute("opacity", "1");
    R.posiziona(V.impulso, { x: c0.x, y: c0.r.y });
    scriviBanda(riempi(T.parte_impulso, { nome: m.nome }), "azione");
    if (sal.isolata) {
      // nessun collegamento verso l'alto: l'impulso sale, sbatte e torna giù
      const su = kit.tracciato([{ linea: [{ x: c0.x, y: c0.r.y }, { x: c0.x, y: c0.r.y - 34 }] }]);
      if (!(await R.rimbalza(V.impulso, su, { fino: 1 }))) return;
      V.schede[id].box.style.setProperty("fill", C("errore", "chiaro"));
      R.scuoti(V.schede[id].g);
      R.nota(V.note, { x: F.vb.w - 8, y: F.nota_isolata_y, testo: E.nota_isolata, ruolo: "errore", grassetto: true, max: 200, maxRighe: 1, ancora: "end" });
      const testo = riempi(T.isolata, { nome: m.nome });
      scriviBanda(testo, "errore");
      esito = { testo, classe: "male", righe: [{ testo: m.spiega }] };
      disegnaDestra();
      return;
    }
    for (let i = 1; i < sal.cammino.length; i++) {
      const a = sal.cammino[i - 1], b = sal.cammino[i];
      const arco = V.archi.find((x) => x.a === a && x.b === b);
      arco.el.style.setProperty("stroke", C("azione"));
      arco.el.style.setProperty("stroke-width", "3.5");
      if (!(await R.viaggia(V.impulso, arco.tr)) || gen !== R.generazione) return;
      V.schede[b].box.style.setProperty("fill", C(i === sal.cammino.length - 1 ? "ok" : "azione", "chiaro"));
      R.pulsa(V.schede[b].g, { scala: 1.06 });
      scriviBanda(metrica(b).spiega, "azione");
      if (!(await R.attendi(D.pausa))) return;
    }
    const arrivo = metrica(sal.cammino.at(-1));
    const testo = riempi(T.arriva, { nome: m.nome, arrivo: arrivo.nome, passi: sal.cammino.length - 1 });
    scriviBanda(testo, "ok");
    esito = { testo, classe: "ok", righe: sal.cammino.map((x) => ({ testo: `${metrica(x).nome}: ${metrica(x).spiega}` })) };
    disegnaDestra();
  }

  // ------------------------------------------------ volume: barre di attività e rischio
  function aggiornaVolume(anima) {
    aggiornaComandi();
    if (s.passo !== "volume" && anima) return;
    const v = valori(sc, s.volume);
    const lavori = V.barre.map((b) => {
      const visibile = b.livello !== "rischio" || s.rischio;
      b.g.style.setProperty("opacity", visibile ? "1" : "0.35");
      const ind = indice(sc, b.id, s.volume);
      const hh = visibile ? altezzaBarra(sc, b.id, s.volume) : 2;
      const testo = visibile ? riempi(T.valore_indice, { v: fmt(v[b.id]), i: fmt(ind, ind % 1 ? 1 : 0) }) : E.punto_domanda;
      const prima = Number(b.barra.getAttribute("height"));
      b.valore.setAttribute("y", String(F.barre.base - hh - 10));
      if (!anima || Math.abs(prima - hh) < 0.5) { b.barra.setAttribute("y", String(F.barre.base - hh)); b.barra.setAttribute("height", String(hh)); b.valore.textContent = testo; return Promise.resolve(true); }
      b.valore.textContent = testo;
      if (visibile) R.pulsa(b.valore, { scala: 1.1 });
      return R.anima(b.barra, [{ y: `${F.barre.base - prima}px`, height: `${prima}px` }, { y: `${F.barre.base - hh}px`, height: `${hh}px` }], { durata: D.lunga, curva: kit.CURVE.muove }).then((ok) => { b.barra.setAttribute("y", String(F.barre.base - hh)); b.barra.setAttribute("height", String(hh)); b.barra.style.removeProperty("y"); b.barra.style.removeProperty("height"); return ok; });
    });
    if (!anima) return Promise.resolve(true);
    // le buste: tante quante il volume, volano verso la barra delle email
    const f = sc.volume.livelli[s.volume];
    V.buste.replaceChildren();
    const be = V.barre.find((b) => b.id === sc.barre[0].id);
    const voli = Array.from({ length: f * 2 }, (_, k) => {
      const g = s_("g", {}, s_("rect", { x: -9, y: -6, width: 18, height: 12, rx: 2, fill: C("azione") }), s_("path", { d: "M-7,-4 L0,1 L7,-4", fill: "none", stroke: C("carta"), "stroke-width": 1.5 }));
      const da = { x: 24, y: 80 + (k % 5) * 12 }, a = { x: be.p.x + be.p.w / 2, y: F.barre.base - 20 };
      R.posiziona(g, da);
      V.buste.append(g);
      return R.attendi(k * 60).then((ok) => ok && R.viaggia(g, kit.tracciato([{ cubica: [da, { x: da.x + 60, y: da.y - 30 }, { x: a.x, y: a.y - 80 }, a] }]), { durata: D.viaggio })).then((ok) => { g.remove(); return ok; });
    });
    const testo = !s.rischio ? riempi(T.volume_attivita, { f, email: fmt(v.email), opp: fmt(v.opportunita) }) : riempi(T.volume_rischio, { f, email: fmt(v.email), opp: fmt(v.opportunita), dis: fmt(v.disiscrizioni), rec: fmt(v.reclami) });
    scriviBanda(testo, s.rischio && s.volume > 0 ? "errore" : "neutro");
    esito = { testo, classe: s.rischio && s.volume > 0 ? "male" : "neutro", righe: sc.barre.map((b) => ({ testo: riempi(T.riga_barra, { nome: b.nome, valore: b.livello === "rischio" && !s.rischio ? E.punto_domanda : fmt(v[b.id]), base: fmt(valori(sc, 0)[b.id]) }) })) };
    disegnaDestra();
    return Promise.all([...lavori, ...voli]);
  }

  // ------------------------------------------------ esperimento
  function altezzaMese(v) { const X = sc.esperimento; return (v / X.scala_max) * F.barre_mese.alto; }
  async function avviaEsperimento() {
    if (s.passo !== "esperimento") return;
    R.annulla();
    const gen = R.generazione;
    avviato = true;
    const X = sc.esperimento;
    if (s.confronto === "prima_dopo") {
      for (const m of V.mesi) {
        if (m.b.nascosta) continue;
        const hh = altezzaMese(X[m.b.valore]);
        R.contatore(m.valore, 0, Math.round(X[m.b.valore] * 10), { durata: D.lunga, formatta: (n) => riempi(T.formato_percento1, { n: fmt(n / 10, 1) }) });
        m.valore.setAttribute("y", String(F.barre_mese.base - hh - 10));
        if (!(await R.anima(m.barra, [{ y: `${F.barre_mese.base - 2}px`, height: "2px" }, { y: `${F.barre_mese.base - hh}px`, height: `${hh}px` }], { durata: D.lunga, curva: kit.CURVE.muove }))) return;
        m.barra.setAttribute("y", String(F.barre_mese.base - hh)); m.barra.setAttribute("height", String(hh)); m.barra.style.removeProperty("y"); m.barra.style.removeProperty("height");
      }
      const e = esperimento(sc, s.settimane);
      const a = V.mesi[0], b = V.mesi[1];
      const ya = F.barre_mese.base - altezzaMese(X[a.b.valore]) - 34, yb = F.barre_mese.base - altezzaMese(X[b.b.valore]) - 34;
      const yc = Math.min(ya, yb) - 40;
      V.freccia.replaceChildren(s_("path", { d: `M${a.x + F.barre_mese.w / 2},${ya} Q${(a.x + b.x) / 2 + F.barre_mese.w / 2},${yc} ${b.x + F.barre_mese.w / 2 - 6},${yb}`, fill: "none", stroke: C("ok", "testo"), "stroke-width": 2.5 }),
        tx({ x: (a.x + b.x) / 2 + F.barre_mese.w / 2, y: yc - 2, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("ok", "testo") }, riempi(T.apparente_breve, { delta: e.apparente })));
      if (!(await R.attendi(D.pausa)) || gen !== R.generazione) return;
      // la terza barra: dicembre senza agente, la stagione
      const terza = V.mesi.find((m) => m.b.nascosta);
      terza.g.setAttribute("opacity", "1");
      const hh = altezzaMese(X[terza.b.valore]);
      terza.valore.setAttribute("y", String(F.barre_mese.base - hh - 10));
      R.contatore(terza.valore, 0, Math.round(X[terza.b.valore] * 10), { durata: D.lunga, formatta: (n) => riempi(T.formato_percento1, { n: fmt(n / 10, 1) }) });
      if (!(await R.anima(terza.barra, [{ y: `${F.barre_mese.base - 2}px`, height: "2px" }, { y: `${F.barre_mese.base - hh}px`, height: `${hh}px` }], { durata: D.lunga, curva: kit.CURVE.muove }))) return;
      terza.barra.setAttribute("y", String(F.barre_mese.base - hh)); terza.barra.setAttribute("height", String(hh)); terza.barra.style.removeProperty("y"); terza.barra.style.removeProperty("height");
      scriviBanda(T.nota_prima_dopo, "avviso");
      esito = { testo: riempi(T.effetto_apparente, { delta: e.apparente }), classe: "avviso", righe: [{ testo: T.nota_prima_dopo }] };
      disegnaDestra();
      return;
    }
    // gruppo di controllo: i lead si dividono a caso nei due recinti
    const g = gruppi(sc);
    const voli = V.puntini.map((c, i) => {
      const da = postoPuntino(sc, i, "fila"), a = postoPuntino(sc, i, "recinto");
      c.style.setProperty("fill", g[i] === "agente" ? C("agente") : C("neutro", "testo"));
      return R.attendi(i * 25).then((ok) => ok && R.viaggia(c, kit.tracciato([{ linea: [da, a] }]), { durata: D.lunga }));
    });
    scriviBanda(T.divisi, "agente");
    if (!(await Promise.all(voli)).every(Boolean) || gen !== R.generazione) return;
    disegnaCurve(0);
  }
  async function disegnaCurve(prima) {
    aggiornaComandi();
    if (s.passo !== "esperimento" || s.confronto !== "controllo" || !avviato) return;
    R.annulla();
    const X = sc.esperimento;
    const t = s.settimane;
    V.curve.replaceChildren();
    for (const [gr, ruolo] of [["controllo", "neutro"], ["agente", "agente"]]) {
      const serie = X[`serie_${gr}`].slice(0, t);
      const sopra = serie.map((v, k) => puntoCurva(sc, k, v + X.banda_base / Math.sqrt(k + 1)));
      const sotto = serie.map((v, k) => puntoCurva(sc, k, v - X.banda_base / Math.sqrt(k + 1))).reverse();
      V.curve.append(s_("polygon", { points: [...sopra, ...sotto].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "), fill: C(ruolo, ruolo === "neutro" ? "testo" : "tinta"), opacity: 0.16 }));
    }
    const linee = [];
    for (const [gr, ruolo] of [["controllo", "neutro"], ["agente", "agente"]]) {
      const serie = X[`serie_${gr}`].slice(0, t);
      const pts = serie.map((v, k) => puntoCurva(sc, k, v));
      if (pts.length < 2) continue;
      const tr = kit.tracciato(pts.slice(1).map((p, k) => ({ linea: [pts[k], p] })));
      const el = s_("path", { d: tr.d, fill: "none", stroke: C(ruolo, ruolo === "neutro" ? "testo" : "tinta"), "stroke-width": 3, "stroke-linejoin": "round" });
      V.curve.append(el);
      linee.push(R.traccia(el, tr.lunghezza, { durata: D.lunga * (t > (prima || 0) ? 1.5 : 0.5) }));
    }
    await Promise.all(linee);
    const e = esperimento(sc, t);
    V.esitoGrafico.textContent = e.chiaro ? riempi(T.chiaro_breve, { diff: fmt(e.diff, 1) }) : T.presto_breve;
    V.esitoGrafico.style.setProperty("fill", e.chiaro ? C("ok", "testo") : C("avviso", "testo"));
    const testo = e.chiaro ? riempi(T.verdetto_chiaro, { diff: fmt(e.effetto_finale, 1) }) : T.verdetto_presto;
    scriviBanda(testo, e.chiaro ? "ok" : "avviso");
    esito = { testo: riempi(T.effetto_vero, { settimane: t, diff: fmt(e.diff, 2), banda: fmt(e.banda, 2) }), classe: e.chiaro ? "ok" : "avviso", righe: [{ testo }] };
    disegnaDestra();
  }

  // ------------------------------------------------ volano
  function scriviVolano(v) {
    V.casiSet.textContent = riempi(T.volano_set, { n: v.casi });
    V.contatori[0].textContent = E.email_corrette;
    V.contatori[1].textContent = riempi(T.formato_percento1, { n: fmt(v.corrette, 1) });
    V.contatori[2].textContent = E.risposte_positive;
    V.contatori[3].textContent = riempi(T.formato_percento1, { n: fmt(v.risposte, 1) });
  }
  async function gira() {
    if (s.passo !== "volano") return;
    if (giri >= nPassi) fermo();
    R.annulla();
    const gen = R.generazione;
    const da = giri === 0 ? null : postoRuota(giri - 1, nPassi);
    const a = postoRuota(giri, nPassi);
    V.errore.setAttribute("opacity", "1");
    if (!da) {
      R.posiziona(V.errore, { x: Ru.cx, y: Ru.cy });
      scriviBanda(sc.volano.osservazione, "avviso");
      if (!(await R.viaggia(V.errore, kit.tracciato([{ linea: [{ x: Ru.cx, y: Ru.cy }, { x: a.x, y: a.y - Ru.chip_h / 2 - 12 }] }]), { durata: D.lunga }))) return;
    } else {
      const tr = kit.tracciato([{ ellisse: { c: { x: Ru.cx, y: Ru.cy }, rx: Ru.r, ry: Ru.r, da: da.gradi, a: a.gradi } }]);
      if (!(await R.viaggia(V.errore, tr, { durata: D.lunga * 1.2 }))) return;
    }
    if (gen !== R.generazione) return;
    const p = V.passiVolano[giri];
    p.box.style.setProperty("stroke", C("ok"));
    p.box.style.setProperty("fill", C("ok", "chiaro"));
    R.pulsa(p.g, { scala: 1.05 });
    const passo = sc.volano.passi[giri];
    giri += 1;
    scriviBanda(passo.esito, "ok");
    const v = volano(sc, giri);
    esito = { testo: riempi(T.volano_passo, { n: giri, tot: nPassi }), classe: v.finito ? "ok" : "neutro", righe: sc.volano.passi.slice(0, giri).map((x) => ({ testo: `${x.nome}: ${x.esito}` })) };
    disegnaDestra();
    if (!v.finito) return;
    // l'errore diventa un caso del set: vola nel riquadro del set e i numeri contano
    const Pa2 = F.pannello;
    const dove = { x: Pa2.x + Pa2.w - 30, y: Pa2.y + 46 };
    const qui = kit.traslazioneDi(V.errore.style.getPropertyValue("transform")) || a;
    if (!(await R.viaggia(V.errore, kit.tracciato([{ cubica: [qui, { x: qui.x + 80, y: qui.y - 60 }, { x: dove.x - 40, y: dove.y - 40 }, dove] }]), { durata: D.viaggio }))) return;
    V.errore.setAttribute("opacity", "0");
    V.pila.replaceChildren(s_("rect", { x: dove.x - 12, y: dove.y - 12, width: 24, height: 24, rx: 5, fill: C("ok", "chiaro"), stroke: C("ok", "testo"), "stroke-width": 2 }),
      s_("path", { d: `M${dove.x - 6},${dove.y} l4,4 l8,-9`, fill: "none", stroke: C("ok", "testo"), "stroke-width": 2.5 }));
    const v0 = volano(sc, 0);
    R.contatore(V.casiSet, v0.casi, v.casi, { durata: D.lunga, formatta: (n) => riempi(T.volano_set, { n }) });
    R.contatore(V.contatori[1], Math.round(v0.corrette * 10), Math.round(v.corrette * 10), { durata: D.lunga, formatta: (n) => riempi(T.formato_percento1, { n: fmt(n / 10, 1) }) });
    await R.contatore(V.contatori[3], Math.round(v0.risposte * 10), Math.round(v.risposte * 10), { durata: D.lunga, formatta: (n) => riempi(T.formato_percento1, { n: fmt(n / 10, 1) }) });
    scriviBanda(T.volano_fine, "ok");
  }

  // ------------------------------------------------ decidi
  function segnaSituazioni(animaId) {
    const v = verificato ? verifica(sc, s) : null;
    for (const d of V.situazioni) {
      const scelta = s.scelte[d.id];
      d.pillola.replaceChildren();
      d.segno.replaceChildren();
      d.box.style.setProperty("stroke", C("linea"));
      if (scelta) {
        const W = F.situazione.pillola_w;
        const x = d.r.x + d.r.w - W - 10, y = d.r.y + (d.r.h - 26) / 2;
        d.pillola.append(s_("rect", { x, y, width: W, height: 26, rx: 13, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 1.5 }),
          tx({ x: x + W / 2, y: y + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("dato", "testo") }, sc.numeri.find((n) => n.id === scelta).breve));
        if (animaId === d.id) R.anima(d.pillola, [{ opacity: 0, transform: "translate(30px, 0px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media });
      }
      const riga = v && v.righe.find((r) => r.id === d.id);
      if (riga) {
        const ruolo = riga.esito === "giusto" ? "ok" : riga.esito === "quasi" ? "avviso" : "errore";
        d.box.style.setProperty("stroke", C(ruolo, "testo"));
        const cx = d.r.x + d.r.w - F.situazione.pillola_w - 30, cy = d.r.y + d.r.h / 2;
        d.segno.append(s_("circle", { cx, cy, r: 10, fill: C(ruolo, "testo") }),
          s_("path", { d: ruolo === "ok" ? `M${cx - 5},${cy} l3,4 l7,-8` : ruolo === "avviso" ? `M${cx - 5},${cy} h10` : `M${cx - 4},${cy - 4} l8,8 M${cx + 4},${cy - 4} l-8,8`, fill: "none", stroke: C("carta"), "stroke-width": 2.5 }));
        if (ruolo === "ok") R.pulsa(d.g, { scala: 1.02 }); else R.scuoti(d.g);
      }
    }
  }
  function scegli(id, v) {
    if (v && !sc.numeri.some((n) => n.id === v)) throw new Error(`numero sconosciuto: ${v}`);
    const scelte = { ...s.scelte };
    if (v) scelte[id] = v; else delete scelte[id];
    s.scelte = scelte;
    verificato = false;
    if (s.passo !== "decidi") return;
    segnaSituazioni(id);
    disegnaDestra();
  }
  function controlla() {
    if (s.passo !== "decidi") return;
    verificato = true;
    segnaSituazioni(null);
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
    if (!Number.isInteger(nuovo.volume) || sc.volume.livelli[nuovo.volume] === undefined) throw new Error(`stato_animazione: volume «${nuovo.volume}»`);
    if (typeof nuovo.rischio !== "boolean") throw new Error("stato_animazione: rischio non booleano");
    if (!CONFRONTI.includes(nuovo.confronto)) throw new Error(`stato_animazione: confronto «${nuovo.confronto}»`);
    if (!sc.settimane.valori.includes(nuovo.settimane)) throw new Error(`stato_animazione: settimane «${nuovo.settimane}»`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.casi.some((q) => q.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.numeri.some((n) => n.id === v)) throw new Error(`stato_animazione: numero «${v}»`);
    }
    Object.assign(s, nuovo);
    verificato = false;
    fermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, impulso, aggiornaVolume, avviaEsperimento, gira, controlla, regia: R },
  };
}
