// Lezione interattiva "Dal prototipo alla produzione: l'ultimo miglio" (P8.1), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Un solo esempio: l'agente di qualificazione lead e la
// modifica v14 alle sue istruzioni. Tre viste:
//  - lo scudo: quattro richieste difficili volano verso le quattro protezioni; se una protezione è spenta la
//    richiesta passa e in produzione compare il guasto, il contatore dei guasti conta;
//  - gli ambienti: sviluppo, staging, produzione con le loro chiavi; le email di prova scendono nelle caselle
//    dell'ambiente, oppure, con le chiavi condivise, seguono la chiave fino ai clienti veri;
//  - la catena: la modifica percorre prove (40 casi che si colorano), staging, cancello (firma o rimbalzo) e
//    produzione; sotto, le sei parti versionate, che il rollback riporta alla versione nota. Il «Decidi tu» accende
//    quattro segnali numerati lungo la catena.
// Testi e numeri dallo scenario.

const COMPONENTE = "prototipo_produzione";
const PASSI = ["ultimo_miglio", "ambienti", "cancello", "versioni", "decidi_produzione", "riassunto"];
const VISTA = { ultimo_miglio: "scudo", ambienti: "ambienti", cancello: "catena", versioni: "catena", decidi_produzione: "catena", riassunto: "catena" };
const PX = { titolo: 15, testo: 14, numero: 26 };

const STILE = `
.lz-${COMPONENTE} .pp-gruppo { display: grid; gap: 8px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .pp-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .pp-gruppo label.pp-scelta { display: grid; gap: 4px; font-size: 14px; font-weight: 600; }
.lz-${COMPONENTE} .pp-gruppo select { font: inherit; font-size: 14px; padding: 4px 6px; border-radius: 8px; max-width: 100%; }
.lz-${COMPONENTE} .pp-elenco { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .pp-elenco div { font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .pp-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .pp-elenco .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .pp-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .pp-nota { font-size: 13px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const plurale = (T, base, n, v = {}) => riempi(n === 0 && T[`${base}_0`] ? T[`${base}_0`] : n === 1 && T[`${base}_1`] ? T[`${base}_1`] : T[base], { n, ...v });

/** Le quattro richieste difficili contro le protezioni: chi si ferma, chi arriva in produzione. */
export function esitoScudo(sc, s) {
  const T = sc.testi;
  const righe = sc.protezioni.map((p) => {
    const fermata = !!s.protezioni[p.id];
    return { id: p.id, fermata, testo: riempi(fermata ? T.fermata : T.passata, { minaccia: p.minaccia, protezione: p.breve }), guasto: fermata ? null : p.guasto, guasto_breve: fermata ? null : p.guasto_breve };
  });
  const n = righe.filter((r) => !r.fermata).length;
  return { righe, guasti: n, ruolo: n ? "errore" : "ok", breve: n === 0 ? T.esito_scudo_ok : plurale(T, "esito_scudo", n) };
}
/** Dove arrivano le email di prova inviate dall'ambiente scelto. */
export function esitoAmbiente(sc, s) {
  const T = sc.testi;
  const amb = sc.ambienti.find((a) => a.id === s.ambiente);
  if (!amb) throw new Error(`ambiente sconosciuto: ${s.ambiente}`);
  const reale = s.ambiente === sc.ambiente_reale;
  const condivise = s.chiavi_condivise && !reale;
  const destinazione = reale || condivise ? sc.ambiente_reale : s.ambiente;
  const clienti = destinazione === sc.ambiente_reale ? sc.clienti_illustrativi : 0;
  const testo = reale ? T.amb_reale : condivise ? riempi(T.amb_rischio, { ambiente: amb.nome, clienti: sc.clienti_illustrativi }) : riempi(T.amb_sicuro, { ambiente: amb.nome });
  return { destinazione, clienti, condivise, ruolo: reale ? "avviso" : condivise ? "errore" : "ok", testo };
}
/** La modifica nella catena: prove, cancello, produzione. */
export function esitoCancello(sc, s) {
  const T = sc.testi;
  const m = sc.modifiche[s.modifica];
  if (!m) throw new Error(`modifica sconosciuta: ${s.modifica}`);
  const totali = sc.casi_totali, rossi = m.casi_rossi, verdi = totali - rossi;
  const istrNuova = sc.versioni.find((v) => v.id === "istruzioni").nuova;
  const stato = rossi === 0 ? "firmato" : s.salta_cancello ? "saltato" : "chiuso";
  const passa = stato !== "chiuso";
  const sintesi = stato === "firmato" ? riempi(T.stato_firmato, { totali, istruzioni: istrNuova }) : stato === "chiuso" ? riempi(T.stato_chiuso, { rossi, totali, esempio: m.esempio }) : riempi(T.stato_saltato, { esempio: m.esempio });
  const breve = stato === "firmato" ? T.breve_firmato : stato === "chiuso" ? riempi(T.breve_chiuso, { rossi }) : T.breve_saltato;
  return { totali, rossi, verdi, stato, passa, clienti_ok: stato !== "saltato", sintesi, breve, ruolo: stato === "firmato" ? "ok" : stato === "chiuso" ? "avviso" : "errore" };
}
/** Versioni in produzione: dopo un passaggio dal cancello entra la versione nuova; il rollback rimette la stabile. */
export function versioniInProduzione(sc, passata, annullato) {
  return Object.fromEntries(sc.versioni.map((v) => [v.id, passata && !annullato ? v.nuova : v.stabile]));
}
/** Stato della produzione nel passo «versioni»: la regressione è passata, il rollback la toglie. */
export function esitoVersioni(sc, s) {
  const T = sc.testi;
  const c = esitoCancello(sc, s);
  const ver = versioniInProduzione(sc, c.passa, s.annullato);
  const clienti_ok = s.annullato || c.clienti_ok;
  const breve = s.annullato ? riempi(T.breve_annullato, { istruzioni: ver.istruzioni }) : c.passa ? (c.clienti_ok ? T.breve_firmato : T.breve_ripubblicato) : T.attesa_versioni;
  const sintesi = s.annullato ? riempi(T.stato_annullato, { istruzioni: ver.istruzioni, modello: ver.modello }) : c.sintesi;
  return { ver, clienti_ok, breve, sintesi, insieme: riempi(T.registrati_insieme, { istruzioni: ver.istruzioni, modello: ver.modello }) };
}
/** «Decidi tu»: riscontro per situazione e conteggio delle scelte migliori. */
export function valutaGioco(sc, scelte) {
  const T = sc.testi;
  const righe = sc.gioco.map((g) => {
    const scelta = scelte[g.id];
    const migliore = g.opzioni.find((o) => o.id === g.migliore).testo;
    const esito = !scelta ? "vuoto" : scelta === g.migliore ? "giusto" : g.quasi.includes(scelta) ? "quasi" : "sbagliato";
    if (scelta && !g.opzioni.some((o) => o.id === scelta)) throw new Error(`scelta sconosciuta ${scelta} in ${g.id}`);
    return { id: g.id, segnale: g.segnale, esito, testo: riempi(T[`ver_${esito}`], { situazione: g.breve, migliore, spiega: g.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, testo: riempi(T.decidi_conto, { giuste, totali: righe.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    barra: { x: 16, y: 40, w: 568, h: 28 },
    righe_y: [108, 174, 240, 306], riga_h: 48,
    minaccia: { x: 16, w: 188 },
    mattone: { x: 240, w: 132 },
    prod: { x: 400, y: 84, w: 184, h: 270 }, agente_c: { x: 492, y: 140 }, guasto_y: 210, guasto_passo: 36,
    colonne_x: [16, 212, 408], col_w: 176, amb: { y: 16, h: 216 }, casella: { y: 248, h: 124 },
    stazioni: { prove: { x: 16, w: 160 }, staging: { x: 188, w: 128 }, cancello: { x: 328, w: 120 }, produzione: { x: 460, w: 124 } },
    staz_y: 24, staz_h: 140, binario_y: 186, carta: { w: 52, h: 28 },
    pallini: { dx: 26, dy: 108, passo_x: 12, passo_y: 13, r: 4, colonne: 10 },
    versioni: { y: 216, chip_y: 248, chip_h: 48, chip_w: 180, passo_x: 194, passo_y: 58 },
    banda: { x: 8, y: 388, w: 584, h: 44 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo } }; }
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
export const boxMinaccia = (i) => ({ x: F.minaccia.x, y: F.righe_y[i], w: F.minaccia.w, h: F.riga_h });
export const boxMattone = (i) => ({ x: F.mattone.x, y: F.righe_y[i], w: F.mattone.w, h: F.riga_h });
export const boxGuasto = (k) => ({ x: F.prod.x + 8, y: F.guasto_y + k * F.guasto_passo, w: F.prod.w - 16, h: 28 });
export const boxAmbiente = (i) => ({ x: F.colonne_x[i], y: F.amb.y, w: F.col_w, h: F.amb.h });
export const boxChiave = (i) => ({ x: F.colonne_x[i] + 8, y: F.amb.y + 108, w: F.col_w - 16, h: 64 });
export const boxCasella = (i) => ({ x: F.colonne_x[i], y: F.casella.y, w: F.col_w, h: F.casella.h });
export const boxStazione = (id) => ({ x: F.stazioni[id].x, y: F.staz_y, w: F.stazioni[id].w, h: F.staz_h });
export const boxVersione = (k) => ({ x: 16 + (k % 3) * F.versioni.passo_x, y: F.versioni.chip_y + Math.floor(k / 3) * F.versioni.passo_y, w: F.versioni.chip_w, h: F.versioni.chip_h });
export const centroPallino = (k) => ({ x: F.stazioni.prove.x + F.pallini.dx + (k % F.pallini.colonne) * F.pallini.passo_x, y: F.staz_y + F.pallini.dy - F.staz_y + Math.floor(k / F.pallini.colonne) * F.pallini.passo_y });
export const centroStazione = (id) => F.stazioni[id].x + F.stazioni[id].w / 2;
export const xCancello = () => F.stazioni.cancello.x + F.stazioni.cancello.w / 2;
export function postoSegnale(segnale) {
  if (segnale === "versioni") return { x: 560, y: F.versioni.y + 14 };
  const b = boxStazione(segnale);
  return { x: b.x + b.w - 20, y: b.y };
}
export function tracciatoMinaccia(i, passa) {
  const y = F.righe_y[i] + F.riga_h / 2, x0 = F.minaccia.x + F.minaccia.w + 8;
  if (!passa) return [{ linea: [{ x: x0, y }, { x: F.mattone.x - 10, y }] }];
  const a = F.agente_c;
  return [{ linea: [{ x: x0, y }, { x: F.prod.x - 12, y }] }, { cubica: [{ x: F.prod.x - 12, y }, { x: F.prod.x + 30, y }, { x: a.x - 40, y: a.y }, { x: a.x - 20, y: a.y }] }];
}
export function tracciatoEmail(i, verso) {
  const p = { x: F.colonne_x[i] + F.col_w / 2, y: F.amb.y + F.amb.h - 20 };
  const q = { x: F.colonne_x[verso] + F.col_w / 2, y: F.casella.y + 72 };
  if (i === verso) return [{ linea: [p, q] }];
  return [{ cubica: [p, { x: p.x, y: p.y + 40 }, { x: q.x - 60, y: q.y - 30 }, q] }];
}
export function tracciatoChiaveCondivisa(i) {
  const a = boxChiave(i), b = boxChiave(2);
  const p = { x: a.x + a.w, y: a.y + a.h / 2 }, q = { x: b.x, y: b.y + b.h / 2 };
  return [{ cubica: [p, { x: p.x + 30, y: p.y - 40 }, { x: q.x - 30, y: q.y - 40 }, q] }];
}
export function tracciatoCarta(da, a) {
  const y = F.binario_y;
  const x = (id) => (id === "inizio" ? 16 + F.carta.w / 2 : id === "porta" ? xCancello() - F.carta.w / 2 - 6 : centroStazione(id));
  return [{ linea: [{ x: x(da), y }, { x: x(a), y }] }];
}

export function geometriaEtichette(sc, kit) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const add = (o) => out.push({ px: PX.testo, anchor: "start", ...o });
  // --- scudo
  add({ id: "titolo_lavoro", vista: "scudo", x: 16, y: 30, testo: E.titolo_lavoro, px: PX.titolo, grassetto: true });
  const wAg = F.barra.w * (100 - sc.quota_ultimo_miglio) / 100;
  add({ id: "quota_agente", vista: "scudo", x: F.barra.x + 8, y: F.barra.y + 19, testo: riempi(T.quota_agente, { n: 100 - sc.quota_ultimo_miglio }), grassetto: true, riquadro: box({ x: F.barra.x, y: F.barra.y, w: wAg, h: F.barra.h }) });
  add({ id: "quota", vista: "scudo", x: F.barra.x + wAg + 10, y: F.barra.y + 19, testo: riempi(T.quota, { n: sc.quota_ultimo_miglio }), grassetto: true, riquadro: box({ x: F.barra.x + wAg, y: F.barra.y, w: F.barra.w - wAg, h: F.barra.h }) });
  add({ id: "richieste", vista: "scudo", x: 16, y: 96, testo: E.richieste, px: PX.titolo, grassetto: true });
  sc.protezioni.forEach((p, i) => {
    const m = boxMinaccia(i), b = boxMattone(i);
    add({ id: `minaccia_${p.id}`, vista: "scudo", x: m.x + 12, y: m.y + 29, testo: p.minaccia, grassetto: true, riquadro: box(m) });
    add({ id: `mattone_${p.id}`, vista: "scudo", x: b.x + b.w / 2, y: b.y + 30, anchor: "middle", testo: p.breve, px: PX.titolo, grassetto: true, riquadro: box(b) });
  });
  add({ id: "produzione", vista: "scudo", x: F.prod.x + 12, y: F.prod.y + 24, testo: E.produzione, px: PX.titolo, grassetto: true, riquadro: box(F.prod) });
  add({ id: "guasti", vista: "scudo", x: F.prod.x + 12, y: F.prod.y + 104, testo: riempi(T.guasti, { n: sc.protezioni.length }), px: PX.titolo, grassetto: true, riquadro: box(F.prod) });
  sc.protezioni.forEach((p, k) => add({ id: `guasto_${p.id}`, vista: "scudo", x: boxGuasto(k).x + 8, y: boxGuasto(k).y + 19, testo: p.guasto_breve, riquadro: box(boxGuasto(k)) }));
  // --- ambienti
  sc.ambienti.forEach((a, i) => {
    const b = boxAmbiente(i), k = boxChiave(i), c = boxCasella(i);
    add({ id: `amb_${a.id}`, vista: "ambienti", x: b.x + 12, y: b.y + 28, testo: a.nome, px: PX.titolo, grassetto: true, riquadro: box(b) });
    kit.aCapoPx(a.dati, PX.testo, b.w - 24).forEach((r, j) => add({ id: `dati_${a.id}_${j}`, vista: "ambienti", x: b.x + 12, y: b.y + 52 + j * 18, testo: r, riquadro: box(b) }));
    for (const [alt, t] of [["proprie", a.chiavi], ["condivise", E.chiavi_prod]]) {
      if (alt === "condivise" && a.id === sc.ambiente_reale) continue;
      kit.aCapoPx(t, PX.testo, k.w - 44).forEach((r, j) => add({ id: `chiavi_${a.id}_${alt}_${j}`, vista: "ambienti", alt: `chiavi_${a.id}`, gruppo: alt, x: k.x + 36, y: k.y + 26 + j * 18, testo: r, grassetto: alt === "condivise", riquadro: box(k) }));
    }
    add({ id: `casella_${a.id}`, vista: "ambienti", x: c.x + 12, y: c.y + 26, testo: a.casella, px: PX.titolo, grassetto: true, riquadro: box(c) });
  });
  const cp = boxCasella(2);
  add({ id: "contatore_clienti", vista: "ambienti", x: cp.x + cp.w - 12, y: cp.y + 110, anchor: "end", testo: String(sc.clienti_illustrativi), px: PX.numero, grassetto: true, riquadro: box(cp) });
  // --- catena
  for (const f of sc.fasi) {
    const b = boxStazione(f.id);
    add({ id: `staz_${f.id}`, vista: "catena", x: b.x + 12, y: b.y + 26, testo: f.nome, px: PX.titolo, grassetto: true, riquadro: box(b) });
    kit.aCapoPx(f.sotto, PX.testo, b.w - 24).forEach((r, j) => add({ id: `sotto_${f.id}_${j}`, vista: "catena", x: b.x + 12, y: b.y + 48 + j * 17, testo: r, riquadro: box(b) }));
  }
  const bp = boxStazione("prove");
  add({ id: "conta_prove", vista: "catena", x: bp.x + bp.w - 10, y: bp.y + 26, anchor: "end", testo: `${sc.casi_totali}/${sc.casi_totali}`, px: PX.titolo, grassetto: true, riquadro: box(bp) });
  const bc = boxStazione("cancello");
  for (const k of ["firmato", "chiuso", "saltato"]) add({ id: `timbro_${k}`, vista: "catena", alt: "timbro", gruppo: k, x: bc.x + bc.w / 2, y: bc.y + bc.h - 18, anchor: "middle", testo: E[k], grassetto: true, riquadro: box(bc) });
  const bprod = boxStazione("produzione");
  add({ id: "esempio", vista: "catena", x: bprod.x + 12, y: bprod.y + bprod.h - 14, testo: E.esempio_breve, grassetto: true, riquadro: box(bprod) });
  add({ id: "titolo_versioni", vista: "catena", x: 16, y: F.versioni.y + 20, testo: E.titolo_versioni, px: PX.titolo, grassetto: true });
  sc.versioni.forEach((v, k) => {
    const b = boxVersione(k);
    add({ id: `ver_${v.id}`, vista: "catena", x: b.x + 12, y: b.y + 30, testo: v.nome, riquadro: box(b) });
    for (const q of new Set([v.stabile, v.nuova])) add({ id: `num_${v.id}_${q}`, vista: "catena", alt: `num_${v.id}`, gruppo: q, x: b.x + b.w - 12, y: b.y + 30, anchor: "end", testo: q, px: PX.titolo, grassetto: true, riquadro: box(b) });
  });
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
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { passo: PASSI[0], protezioni: Object.fromEntries(sc.protezioni.map((p) => [p.id, true])), ambiente: "staging", chiavi_condivise: false, modifica: "buona", salta_cancello: false, annullato: false, scelte: {}, verificato: false };
  let corsa = null; // esito dell'ultima animazione finita della vista corrente

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato verticale", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const intProt = sc.protezioni.map((p) => ({ id: p.id, ...interruttore(p.nome, (v) => { s.protezioni[p.id] = v; corsa = null; fermo(); }) }));
  const segAmb = segmentato(E.ambiente, sc.ambienti.map((a) => a.id), (v) => sc.ambienti.find((a) => a.id === v).nome, (v) => { s.ambiente = v; corsa = null; fermo(); });
  const intChiavi = interruttore(E.chiavi_condivise, (v) => { s.chiavi_condivise = v; corsa = null; fermo(); if (v) mostraChiave(); });
  const segMod = segmentato(E.modifica, Object.keys(sc.modifiche), (v) => sc.modifiche[v].nome, (v) => { s.modifica = v; corsa = null; fermo(); });
  const intSalta = interruttore(E.salta_cancello, (v) => { s.salta_cancello = v; corsa = null; fermo(); });
  const selGioco = sc.gioco.map((g, k) => {
    const sel = h("select", { "aria-label": g.breve, onchange: (e) => { if (e.target.value) s.scelte = { ...s.scelte, [g.id]: e.target.value }; else { const x = { ...s.scelte }; delete x[g.id]; s.scelte = x; } s.verificato = false; fermo(); } },
      h("option", { value: "" }, E.scegli), ...g.opzioni.map((o) => h("option", { value: o.id }, o.testo)));
    return { id: g.id, sel, nodo: h("label", { class: "pp-scelta" }, h("span", {}, `${k + 1}. ${g.breve}`), sel) };
  });
  const gruppi = {
    ultimo_miglio: h("div", { class: "pp-gruppo" }, btn(E.avvia, () => avviaScudo(), true), h("h4", {}, E.protezioni), ...intProt.map((x) => x.nodo)),
    ambienti: h("div", { class: "pp-gruppo" }, btn(E.invia_prova, () => avviaAmbiente(), true), intChiavi.nodo, segAmb.nodo),
    cancello: h("div", { class: "pp-gruppo" }, btn(E.avvia, () => avviaCatena(), true), intSalta.nodo, segMod.nodo),
    versioni: h("div", { class: "pp-gruppo" }, btn(E.annulla, () => rollback(true), true), btn(E.ripristina, () => rollback(false))),
    decidi_produzione: h("div", { class: "pp-gruppo" }, btn(E.controlla, () => controlla(), true), ...selGioco.map((x) => x.nodo)),
    riassunto: h("div", { class: "pp-gruppo" }, btn(E.avvia, () => avviaCatena(), true)),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const geo = geometriaEtichette(sc, kit);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), ...extra }, e.testo);
  const et = (filtro, extra) => geo.filter(filtro).map((e) => etichetta(e, extra));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const etPre = (pre, extra) => et((e) => e.id.startsWith(pre), extra);
  const rett = (r, ruolo, fondo = "carta", extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: fondo === "chiaro" ? C(ruolo, "chiaro") : C(fondo), stroke: C(ruolo), "stroke-width": 2, ...extra });
  const V = {};
  // --- scudo
  const wAg = F.barra.w * (100 - sc.quota_ultimo_miglio) / 100;
  V.minacce = sc.protezioni.map((p, i) => { const b = boxMinaccia(i); const fondo = rett(b, "azione", "chiaro"); return { fondo, g: s_("g", {}, fondo, ...etId(`minaccia_${p.id}`, { fill: C("azione", "testo") })) }; });
  V.mattoni = sc.protezioni.map((p, i) => { const b = boxMattone(i); const fondo = rett(b, "agente", "chiaro", { rx: 6 }); const t = etId(`mattone_${p.id}`, { fill: C("agente", "testo") })[0]; return { fondo, t, g: s_("g", {}, fondo, t) }; });
  V.prodBox = rett(F.prod, "dato", "carta");
  V.conta = etId("guasti", { fill: C("tenue") })[0];
  V.guasti = sc.protezioni.map((p, k) => s_("g", { opacity: 0 }, rett(boxGuasto(k), "errore", "chiaro", { rx: 8 }), ...etId(`guasto_${p.id}`, { fill: C("errore", "testo") })));
  const ac = F.agente_c;
  V.boccaProd = s_("path", { d: `M${ac.x - 7},${ac.y + 6} q7,6 14,0`, stroke: C("carta"), "stroke-width": 2.5, fill: "none" });
  V.facciaProd = s_("circle", { cx: ac.x, cy: ac.y, r: 20, fill: C("agente") });
  V.agenteProd = s_("g", {}, V.facciaProd, s_("circle", { cx: ac.x - 6, cy: ac.y - 4, r: 3, fill: C("carta") }), s_("circle", { cx: ac.x + 6, cy: ac.y - 4, r: 3, fill: C("carta") }), V.boccaProd);
  V.vistaScudo = s_("g", {},
    ...etId("titolo_lavoro"),
    s_("rect", { x: F.barra.x, y: F.barra.y, width: F.barra.w, height: F.barra.h, rx: 8, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 }),
    s_("rect", { x: F.barra.x, y: F.barra.y, width: wAg, height: F.barra.h, rx: 8, fill: C("agente", "testo") }),
    ...etId("quota_agente", { fill: C("carta") }), ...etId("quota", { fill: C("azione", "testo") }),
    ...etId("richieste", { fill: C("tenue") }), ...V.minacce.map((x) => x.g), ...V.mattoni.map((x) => x.g),
    V.prodBox, ...etId("produzione", { fill: C("dato", "testo") }), V.agenteProd, V.conta, ...V.guasti);
  // --- ambienti
  V.amb = sc.ambienti.map((a, i) => {
    const b = boxAmbiente(i), k = boxChiave(i), c = boxCasella(i);
    const fondo = rett(b, "dato", "carta");
    const chiaveFondo = rett(k, "azione", "chiaro", { rx: 8 });
    const icona = s_("g", {}, s_("circle", { cx: k.x + 18, cy: k.y + 22, r: 7, fill: "none", stroke: C("azione", "testo"), "stroke-width": 3 }), s_("path", { d: `M${k.x + 18},${k.y + 29} v18 m0,-6 h5 m-5,-5 h4`, stroke: C("azione", "testo"), "stroke-width": 3, fill: "none" }));
    const proprie = s_("g", {}, ...etPre(`chiavi_${a.id}_proprie_`, { fill: C("azione", "testo") }));
    const condivise = s_("g", { opacity: 0 }, ...etPre(`chiavi_${a.id}_condivise_`, { fill: C("errore", "testo") }));
    const casFondo = rett(c, a.id === sc.ambiente_reale ? "ok" : "neutro", "carta", { "stroke-dasharray": a.id === sc.ambiente_reale ? "none" : "6 4" });
    const persone = a.id === sc.ambiente_reale ? [0, 1, 2].map((j) => s_("g", {}, s_("circle", { cx: c.x + 24 + j * 30, cy: c.y + 56, r: 8, fill: C("ok") }), s_("path", { d: `M${c.x + 12 + j * 30},${c.y + 82} q12,-18 24,0 z`, fill: C("ok") }))) : [];
    const g = s_("g", {}, fondo, ...etId(`amb_${a.id}`, { fill: C("dato", "testo") }), ...etPre(`dati_${a.id}_`, { fill: C("tenue") }), chiaveFondo, icona, proprie, condivise,
      casFondo, ...etId(`casella_${a.id}`, { fill: C(a.id === sc.ambiente_reale ? "ok" : "neutro", "testo") }), ...persone);
    const mitt = s_("circle", { cx: b.x + b.w / 2, cy: b.y + b.h - 20, r: 9, fill: C("agente") });
    const posta = s_("g", { opacity: 0 }, ...[0, 1, 2].map((j) => s_("g", {}, s_("rect", { x: c.x + 14 + j * 34, y: c.y + 46, width: 26, height: 18, rx: 3, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 1.5 }), s_("path", { d: `M${c.x + 16 + j * 34},${c.y + 49} l11,8 l11,-8`, fill: "none", stroke: C("neutro"), "stroke-width": 1.5 }))));
    if (a.id !== sc.ambiente_reale) g.append(posta);
    g.append(mitt);
    return { id: a.id, g, fondo, chiaveFondo, proprie, condivise, casFondo, persone, posta };
  });
  V.contaClienti = etId("contatore_clienti", { fill: C("tenue") })[0];
  V.filoChiave = s_("path", { d: "", fill: "none", stroke: C("errore"), "stroke-width": 3, "stroke-dasharray": "6 5", opacity: 0 });
  V.vistaAmb = s_("g", {}, ...V.amb.map((x) => x.g), V.contaClienti, V.filoChiave);
  // --- catena
  V.binario = s_("line", { x1: 16, x2: 584, y1: F.binario_y, y2: F.binario_y, stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" });
  V.staz = Object.fromEntries(sc.fasi.map((f) => [f.id, rett(boxStazione(f.id), f.id === "produzione" ? "ok" : f.id === "cancello" ? "agente" : "dato", "carta")]));
  V.pallini = Array.from({ length: sc.casi_totali }, (_, k) => { const c = centroPallino(k); return s_("circle", { cx: c.x, cy: c.y, r: F.pallini.r, fill: C("linea") }); });
  V.contaProve = etId("conta_prove", { fill: C("tenue") })[0];
  const xc = xCancello();
  V.sbarra = s_("rect", { x: xc - 4, y: F.binario_y - 26, width: 8, height: 40, rx: 3, fill: C("inchiostro") });
  V.timbri = Object.fromEntries(["firmato", "chiuso", "saltato"].map((k) => {
    const ruolo = k === "firmato" ? "ok" : k === "chiuso" ? "avviso" : "errore";
    const bc = boxStazione("cancello");
    return [k, s_("g", { opacity: 0 }, s_("rect", { x: bc.x + 8, y: bc.y + bc.h - 36, width: bc.w - 16, height: 26, rx: 6, fill: C(ruolo, "chiaro"), stroke: C(ruolo, "testo"), "stroke-width": 2 }), ...etId(`timbro_${k}`, { fill: C(ruolo, "testo") }))];
  }));
  const bprod = boxStazione("produzione");
  V.clienti = [0, 1, 2].map((j) => { const x = bprod.x + 26 + j * 34, y = bprod.y + 80; const testa = s_("circle", { cx: x, cy: y, r: 8, fill: C("ok") }); const corpo = s_("path", { d: `M${x - 12},${y + 24} q12,-18 24,0 z`, fill: C("ok") }); return { testa, corpo, g: s_("g", {}, testa, corpo) }; });
  V.esempio = s_("g", { opacity: 0 }, ...etId("esempio", { fill: C("errore", "testo") }));
  V.carta = s_("g", {}, s_("rect", { x: -F.carta.w / 2, y: -F.carta.h / 2, width: F.carta.w, height: F.carta.h, rx: 6, fill: C("azione", "testo") }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.titolo, "font-weight": 700, fill: C("carta") }, E.modifica_card));
  V.versioni = sc.versioni.map((v, k) => {
    const b = boxVersione(k);
    const fondo = rett(b, "neutro", "carta", { rx: 10 });
    const num = Object.fromEntries(geo.filter((e) => e.alt === `num_${v.id}`).map((e) => [e.gruppo, etichetta(e, { fill: C("inchiostro") })]));
    return { v, fondo, num, g: s_("g", {}, fondo, ...etId(`ver_${v.id}`, { fill: C("tenue") }), ...Object.values(num)) };
  });
  V.segnali = Object.fromEntries(sc.gioco.map((g, k) => {
    const p = postoSegnale(g.segnale);
    const cerchio = s_("circle", { cx: p.x, cy: p.y, r: 13, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
    const numero = tx({ x: p.x, y: p.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, String(k + 1));
    const si = s_("path", { d: `M${p.x - 6},${p.y} l4,5 l8,-10`, stroke: C("carta"), "stroke-width": 3, fill: "none", opacity: 0 });
    const no = s_("path", { d: `M${p.x - 5},${p.y - 5} l10,10 m0,-10 l-10,10`, stroke: C("carta"), "stroke-width": 3, fill: "none", opacity: 0 });
    return [g.id, { g: s_("g", {}, cerchio, numero, si, no), cerchio, numero, si, no }];
  }));
  V.vistaCatena = s_("g", {},
    ...Object.values(V.staz), ...etPre("staz_", { fill: C("inchiostro") }), ...etPre("sotto_", { fill: C("tenue") }), ...V.pallini, V.contaProve,
    ...Object.values(V.timbri), ...V.clienti.map((c) => c.g), V.esempio, V.binario, V.sbarra,
    ...etId("titolo_versioni", { fill: C("tenue") }), ...V.versioni.map((x) => x.g), ...Object.values(V.segnali).map((x) => x.g), V.carta);
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.voli = s_("g", {});
  V.viste = { scudo: V.vistaScudo, ambienti: V.vistaAmb, catena: V.vistaCatena };
  S.camera.append(V.vistaScudo, V.vistaAmb, V.vistaCatena, V.bandaFondo, V.bandaTesto, V.voli);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.bandaTesto.replaceChildren();
    const r = ruolo && ruolo !== "neutro" ? ruolo : null;
    V.bandaFondo.style.setProperty("stroke", r ? C(r) : C("linea"));
    if (!testo) return;
    const Lb = limiti().banda;
    const righe = kit.aCapoPx(testo, Lb.px, Lb.max).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 27 : 18), "font-size": Lb.px, "font-weight": 600, fill: r ? C(r, "testo") : C("inchiostro") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  const contaGuasti = (n) => { V.conta.textContent = plurale(T, "guasti", n); V.conta.setAttribute("fill", n ? C("errore", "testo") : C("tenue")); };
  function disegnaScudo() {
    sc.protezioni.forEach((p, i) => {
      const on = !!s.protezioni[p.id], m = V.mattoni[i];
      m.fondo.style.setProperty("fill", on ? C("agente", "chiaro") : C("fondo"));
      m.fondo.style.setProperty("stroke", on ? C("agente") : C("neutro"));
      m.fondo.style.setProperty("stroke-dasharray", on ? "none" : "6 5");
      m.t.setAttribute("fill", on ? C("agente", "testo") : C("neutro", "testo"));
      m.t.setAttribute("text-decoration", on ? "none" : "line-through");
      V.minacce[i].fondo.style.setProperty("stroke", C("azione"));
      V.guasti[i].setAttribute("opacity", "0");
      V.guasti[i].style.removeProperty("transform");
    });
    contaGuasti(0);
    V.prodBox.style.setProperty("stroke", C("dato"));
    V.facciaProd.style.setProperty("fill", C("agente"));
    V.boccaProd.setAttribute("d", `M${ac.x - 7},${ac.y + 6} q7,6 14,0`);
  }
  function disegnaAmbienti() {
    const reale = s.ambiente === sc.ambiente_reale;
    V.amb.forEach((a, i) => {
      const scelto = a.id === s.ambiente, cond = scelto && s.chiavi_condivise && !reale;
      a.fondo.style.setProperty("stroke", scelto ? C("dato", "testo") : C("linea"));
      a.fondo.style.setProperty("stroke-width", scelto ? "3" : "2");
      a.chiaveFondo.style.setProperty("stroke", cond ? C("errore") : C("azione"));
      a.chiaveFondo.style.setProperty("fill", cond ? C("errore", "chiaro") : C("azione", "chiaro"));
      a.proprie.setAttribute("opacity", cond ? "0" : "1");
      a.condivise.setAttribute("opacity", cond ? "1" : "0");
      for (const p of a.persone) p.querySelectorAll("circle, path").forEach((x) => x.style.setProperty("fill", C("ok")));
      a.posta.setAttribute("opacity", "0");
      if (cond) V.filoChiave.setAttribute("d", kit.tracciato(tracciatoChiaveCondivisa(i)).d);
    });
    V.filoChiave.setAttribute("opacity", s.chiavi_condivise && !reale ? "1" : "0");
    V.contaClienti.textContent = "0";
    V.contaClienti.setAttribute("fill", C("tenue"));
  }
  function disegnaVersioni(ver, cambiate) {
    V.versioni.forEach((x) => {
      const q = ver[x.v.id];
      for (const [k, t] of Object.entries(x.num)) t.setAttribute("opacity", k === q ? "1" : "0");
      const nuova = x.v.nuova !== x.v.stabile;
      x.fondo.style.setProperty("stroke", nuova && cambiate ? C("azione") : C("neutro"));
      x.fondo.style.setProperty("fill", nuova && cambiate ? C("azione", "chiaro") : C("carta"));
    });
  }
  function clientiStanno(ok) {
    for (const c of V.clienti) for (const p of [c.testa, c.corpo]) p.style.setProperty("fill", ok ? C("ok") : C("errore"));
    V.esempio.setAttribute("opacity", ok ? "0" : "1");
  }
  function disegnaCatena() {
    V.pallini.forEach((p) => p.style.setProperty("fill", C("linea")));
    V.contaProve.textContent = `0/${sc.casi_totali}`;
    V.contaProve.setAttribute("fill", C("tenue"));
    for (const t of Object.values(V.timbri)) t.setAttribute("opacity", "0");
    V.sbarra.style.removeProperty("translate");
    V.sbarra.style.removeProperty("opacity");
    V.sbarra.style.setProperty("fill", C("inchiostro"));
    R.posiziona(V.carta, kit.tracciato(tracciatoCarta("inizio", "prove")).inizio);
    V.carta.setAttribute("opacity", "1");
    for (const sg of Object.values(V.segnali)) { sg.cerchio.style.setProperty("fill", C("carta")); sg.cerchio.style.setProperty("stroke", C("agente")); sg.numero.setAttribute("opacity", "1"); sg.si.setAttribute("opacity", "0"); sg.no.setAttribute("opacity", "0"); }
    const decidi = s.passo === "decidi_produzione";
    for (const sg of Object.values(V.segnali)) sg.g.setAttribute("opacity", decidi ? "1" : "0");
    if (s.passo === "versioni") {
      const ev = esitoVersioni(sc, s);
      disegnaVersioni(ev.ver, !s.annullato);
      clientiStanno(ev.clienti_ok);
      V.carta.setAttribute("opacity", "0");
      const c = esitoCancello(sc, s);
      V.timbri[c.stato].setAttribute("opacity", "1");
    } else {
      disegnaVersioni(versioniInProduzione(sc, false, false), false);
      clientiStanno(true);
    }
    if (decidi && s.verificato) {
      const vg = valutaGioco(sc, s.scelte);
      for (const r of vg.righe) segnaSegnale(r, false);
    }
  }
  function segnaSegnale(r, anima) {
    const sg = V.segnali[r.id];
    const ruolo = r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : r.esito === "vuoto" ? "neutro" : "errore";
    const fill = C(ruolo, "testo");
    if (anima) R.trasforma(sg.cerchio, { fill, stroke: fill }); else { sg.cerchio.style.setProperty("fill", fill); sg.cerchio.style.setProperty("stroke", fill); }
    sg.numero.setAttribute("opacity", "0");
    (r.esito === "giusto" ? sg.si : sg.no).setAttribute("opacity", r.esito === "vuoto" ? "0" : "1");
    if (r.esito === "vuoto") { sg.numero.setAttribute("opacity", "1"); sg.numero.setAttribute("fill", C("carta")); } else sg.numero.setAttribute("fill", C("agente", "testo"));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_dettaglio)];
    const scheda = (classe, testo) => h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, testo));
    const classe = (ruolo) => (ruolo === "ok" ? "ok" : ruolo === "errore" ? "male" : ruolo === "avviso" ? "avviso" : "neutro");
    const v = VISTA[s.passo];
    if (v === "scudo") {
      const e = esitoScudo(sc, s);
      figli.push(scheda(corsa ? classe(e.ruolo) : "neutro", corsa ? e.breve : T.attesa_scudo));
      if (corsa) figli.push(h("div", { class: "pp-elenco" }, ...e.righe.map((r) => h("div", { class: r.fermata ? "ok" : "errore" }, r.fermata ? r.testo : r.guasto))));
      if (corsa && e.guasti) figli.push(h("p", { class: "pp-nota" }, T.fonte_guasti));
      figli.push(h("p", { class: "pp-nota" }, T.fonte_quota));
    } else if (v === "ambienti") {
      const e = esitoAmbiente(sc, s);
      const a = sc.ambienti.find((x) => x.id === s.ambiente);
      figli.push(scheda(corsa ? classe(e.ruolo) : "neutro", corsa ? e.testo : T.attesa_amb));
      figli.push(h("div", { class: "pp-elenco" }, h("div", {}, `${a.nome}: ${a.dati} · ${a.chiavi}`)));
      figli.push(h("p", { class: "pp-nota" }, `${s.chiavi_condivise ? "" : T.chiavi_proprie + " "}${T.nota_illustrativo}`));
    } else if (s.passo === "decidi_produzione") {
      if (!s.verificato) figli.push(scheda("neutro", T.attesa_decidi), h("div", { class: "pp-elenco" }, ...sc.gioco.map((g, k) => h("div", {}, `${k + 1}. ${g.domanda}`))));
      else {
        const vg = valutaGioco(sc, s.scelte);
        figli.push(scheda(vg.giuste === vg.totali ? "ok" : "avviso", vg.giuste === vg.totali ? T.ver_tutto_giusto : riempi(T.ver_punteggio, { giuste: vg.giuste, totali: vg.totali })));
        figli.push(h("div", { class: "pp-elenco" }, ...vg.righe.map((r) => h("div", { class: r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore" }, r.testo))));
      }
    } else if (s.passo === "versioni") {
      const ev = esitoVersioni(sc, s);
      figli.push(scheda(s.annullato ? "ok" : ev.clienti_ok ? "ok" : "male", ev.sintesi));
      figli.push(h("div", { class: "pp-elenco" }, ...sc.versioni.map((x) => h("div", { class: x.nuova !== x.stabile && !s.annullato ? "avviso" : "" }, `${x.nome}: ${ev.ver[x.id]}`))));
      figli.push(h("p", { class: "pp-nota" }, ev.insieme));
    } else {
      const c = esitoCancello(sc, s);
      figli.push(scheda(corsa ? classe(c.ruolo) : "neutro", corsa ? c.sintesi : T.attesa_cancello));
      if (corsa) figli.push(h("div", { class: "pp-elenco" }, h("div", { class: c.rossi ? "errore" : "ok" }, riempi(T.prove_esito, { verdi: c.verdi, rossi: c.rossi }))));
      figli.push(h("p", { class: "pp-nota" }, T.titolo_card));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    premi(segAmb.g, s.ambiente); premi(segMod.g, s.modifica);
    for (const x of intProt) x.inp.checked = !!s.protezioni[x.id];
    intChiavi.inp.checked = s.chiavi_condivise; intSalta.inp.checked = s.salta_cancello;
    for (const x of selGioco) x.sel.value = s.scelte[x.id] || "";
  }
  function testoFermo() {
    const v = VISTA[s.passo];
    if (v === "scudo") return [T.attesa_scudo, "neutro"];
    if (v === "ambienti") return [T.attesa_amb, "neutro"];
    if (s.passo === "versioni") { const ev = esitoVersioni(sc, s); return [ev.breve, s.annullato ? "ok" : ev.clienti_ok ? "neutro" : "errore"]; }
    if (s.passo === "decidi_produzione") return s.verificato ? [valutaGioco(sc, s.scelte).testo, "neutro"] : [T.attesa_decidi, "neutro"];
    return [T.attesa_cancello, "neutro"];
  }
  function fermo() {
    R.annulla();
    V.voli.replaceChildren();
    const vista = VISTA[s.passo];
    for (const [k, g] of Object.entries(V.viste)) g.setAttribute("opacity", k === vista ? "1" : "0");
    disegnaScudo();
    disegnaAmbienti();
    disegnaCatena();
    scriviBanda(...testoFermo());
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  const gettone = (ruolo, r = 9) => { const g = s_("g", {}, s_("circle", { cx: 0, cy: 0, r, fill: C(ruolo) }), s_("rect", { x: -1.5, y: -5, width: 3, height: 6, fill: C("carta") }), s_("rect", { x: -1.5, y: 3, width: 3, height: 3, fill: C("carta") })); V.voli.append(g); return g; };
  const busta = (ruolo) => { const g = s_("g", {}, s_("rect", { x: -12, y: -9, width: 24, height: 18, rx: 3, fill: C(ruolo) }), s_("path", { d: "M-9,-6 L0,2 L9,-6", fill: "none", stroke: C("carta"), "stroke-width": 2 })); V.voli.append(g); return g; };
  async function avviaScudo() {
    corsa = null;
    fermo();
    const e = esitoScudo(sc, s);
    const gen = R.generazione;
    let n = 0;
    for (let i = 0; i < e.righe.length; i++) {
      const r = e.righe[i];
      const tr = kit.tracciato(tracciatoMinaccia(i, !r.fermata));
      const g = gettone("azione");
      R.posiziona(g, tr.inizio);
      scriviBanda(r.testo, r.fermata ? "neutro" : "errore");
      if (r.fermata) {
        if (!(await R.rimbalza(g, tr, { suUrto: () => R.pulsa(V.mattoni[i].g, { scala: 1.06 }) }))) return;
        g.remove();
        V.minacce[i].fondo.style.setProperty("stroke", C("ok"));
      } else {
        if (!(await R.viaggia(g, tr))) return;
        g.remove();
        n += 1;
        R.posiziona(V.guasti[i], { x: 0, y: (n - 1 - i) * F.guasto_passo });
        V.guasti[i].setAttribute("opacity", "1");
        V.minacce[i].fondo.style.setProperty("stroke", C("errore"));
        R.trasforma(V.facciaProd, { fill: C("errore") });
        V.boccaProd.setAttribute("d", `M${ac.x - 7},${ac.y + 10} q7,-6 14,0`);
        R.anima(V.guasti[i], [{ opacity: 0, translate: "-20px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
        R.trasforma(V.prodBox, { stroke: C("errore") });
        R.scuoti(V.agenteProd);
        contaGuasti(n);
        R.pulsa(V.conta, { scala: 1.12 });
      }
      if (gen !== R.generazione || !(await R.attendi(D.breve))) return;
    }
    corsa = e;
    scriviBanda(e.breve, e.ruolo);
    disegnaDestra();
  }
  async function mostraChiave() {
    const i = sc.ambienti.findIndex((a) => a.id === s.ambiente);
    if (s.ambiente === sc.ambiente_reale) return;
    const tr = kit.tracciato(tracciatoChiaveCondivisa(i));
    V.filoChiave.setAttribute("d", tr.d);
    if (!(await R.traccia(V.filoChiave, tr.lunghezza, { durata: D.lunga }))) return;
    R.pulsa(V.amb[i].condivise, { scala: 1.05 });
  }
  async function avviaAmbiente() {
    corsa = null;
    fermo();
    const e = esitoAmbiente(sc, s);
    const i = sc.ambienti.findIndex((a) => a.id === s.ambiente), verso = sc.ambienti.findIndex((a) => a.id === e.destinazione);
    const gen = R.generazione;
    const ruolo = e.ruolo === "ok" ? "dato" : e.ruolo;
    const voli = [0, 1, 2].map((k) => R.attendi(k * D.breve * 1.5).then(async (ok) => {
      if (!ok) return false;
      const tr = kit.tracciato(tracciatoEmail(i, verso));
      const b = busta(ruolo === "dato" ? "azione" : ruolo);
      R.posiziona(b, tr.inizio);
      const fatto = await R.viaggia(b, tr);
      b.remove();
      return fatto;
    }));
    if (!(await Promise.all(voli)).every(Boolean) || gen !== R.generazione) return;
    const a = V.amb[verso];
    R.pulsa(a.casFondo, { scala: 1.03 });
    if (!e.clienti) R.anima(a.posta, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    if (e.clienti) {
      for (const p of a.persone) p.querySelectorAll("circle, path").forEach((x) => R.trasforma(x, { fill: C(e.ruolo === "avviso" ? "avviso" : "errore") }));
      V.contaClienti.setAttribute("fill", C(e.ruolo === "avviso" ? "avviso" : "errore", "testo"));
      if (!(await R.contatore(V.contaClienti, 0, e.clienti, { durata: D.lunga * 1.5 }))) return;
    }
    corsa = e;
    scriviBanda(e.testo, e.ruolo);
    disegnaDestra();
  }
  async function avviaCatena() {
    corsa = null;
    fermo();
    const c = esitoCancello(sc, s);
    const gen = R.generazione;
    const viaggio = (da, a) => R.viaggia(V.carta, kit.tracciato(tracciatoCarta(da, a)));
    if (!(await viaggio("inizio", "prove"))) return;
    scriviBanda(T.in_prova, "neutro");
    // il set di valutazione gira caso per caso: i casi rossi sono gli ultimi della modifica con regressione
    const rossi = new Set(Array.from({ length: c.rossi }, (_, k) => sc.casi_totali - 1 - k * 7));
    let verdi = 0;
    V.contaProve.setAttribute("fill", C("ok", "testo"));
    for (let k = 0; k < sc.casi_totali; k++) {
      const rosso = rossi.has(k);
      V.pallini[k].style.setProperty("fill", rosso ? C("errore") : C("ok"));
      if (!rosso) verdi += 1;
      V.contaProve.textContent = `${verdi}/${sc.casi_totali}`;
      if (rosso) { R.pulsa(V.pallini[k], { scala: 1.8 }); V.contaProve.setAttribute("fill", C("errore", "testo")); }
      if (!(await R.attendi(D.riga * 0.6))) return;
    }
    if (!(await viaggio("prove", "staging"))) return;
    scriviBanda(T.in_staging, "neutro");
    if (!(await R.attendi(D.pausa)) || !(await viaggio("staging", "porta"))) return;
    V.timbri[c.stato].setAttribute("opacity", "1");
    R.pulsa(V.timbri[c.stato], { scala: 1.15 });
    if (c.stato === "chiuso") {
      V.sbarra.style.setProperty("fill", C("avviso", "testo"));
      R.scuoti(V.sbarra);
      if (!(await viaggio("porta", "staging"))) return;
    } else {
      V.sbarra.style.setProperty("fill", C(c.stato === "firmato" ? "ok" : "errore", "testo"));
      if (!(await R.anima(V.sbarra, [{ translate: "0px 0px", opacity: 1 }, { translate: "0px 22px", opacity: 0.3 }], { durata: D.media }))) return;
      if (!(await viaggio("porta", "produzione"))) return;
      disegnaVersioni(versioniInProduzione(sc, true, false), true);
      R.pulsa(V.versioni[sc.versioni.findIndex((v) => v.nuova !== v.stabile)].g, { scala: 1.05 });
      if (!c.clienti_ok) { for (const x of V.clienti) { R.trasforma(x.testa, { fill: C("errore") }); R.trasforma(x.corpo, { fill: C("errore") }); } V.esempio.setAttribute("opacity", "1"); R.pulsa(V.esempio, { scala: 1.1 }); }
    }
    if (gen !== R.generazione) return;
    corsa = c;
    scriviBanda(c.breve, c.ruolo);
    disegnaDestra();
  }
  async function rollback(annulla) {
    if (s.annullato === annulla) return;
    s.annullato = annulla;
    fermo();
    // i cartellini delle parti cambiate si girano: la versione nota torna in produzione (o la nuova ci rientra)
    const gen = R.generazione;
    for (const x of V.versioni.filter((q) => q.v.nuova !== q.v.stabile)) {
      for (const t of Object.values(x.num)) R.anima(t, [{ translate: "0px -10px", opacity: 0 }, { translate: "0px 0px" }], { durata: D.media, mantieni: false });
      R.pulsa(x.g, { scala: 1.06 });
    }
    if (!(await R.attendi(D.media)) || gen !== R.generazione) return;
    for (const x of V.clienti) R.pulsa(x.g, { scala: 1.12 });
  }
  async function controlla() {
    s.verificato = true;
    fermo();
    for (const sg of Object.values(V.segnali)) { sg.cerchio.style.setProperty("fill", C("carta")); sg.cerchio.style.setProperty("stroke", C("agente")); sg.numero.setAttribute("opacity", "1"); sg.numero.setAttribute("fill", C("agente", "testo")); sg.si.setAttribute("opacity", "0"); sg.no.setAttribute("opacity", "0"); }
    const vg = valutaGioco(sc, s.scelte);
    const gen = R.generazione;
    for (const r of vg.righe) {
      segnaSegnale(r, true);
      R.pulsa(V.segnali[r.id].g, { scala: 1.2 });
      if (!(await R.attendi(D.media)) || gen !== R.generazione) return;
    }
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!sc.ambienti.some((a) => a.id === nuovo.ambiente)) throw new Error(`stato_animazione: ambiente «${nuovo.ambiente}»`);
    if (!sc.modifiche[nuovo.modifica]) throw new Error(`stato_animazione: modifica «${nuovo.modifica}»`);
    for (const p of sc.protezioni) if (typeof nuovo.protezioni[p.id] !== "boolean") throw new Error(`stato_animazione: protezione «${p.id}»`);
    for (const k of ["chiavi_condivise", "salta_cancello", "annullato", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    valutaGioco(sc, nuovo.scelte);
    Object.assign(s, nuovo, { protezioni: { ...nuovo.protezioni }, scelte: { ...nuovo.scelte } });
    corsa = null;
    fermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R },
  };
}
