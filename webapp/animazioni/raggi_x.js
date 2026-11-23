// Lezione interattiva "I raggi X: l'ordine nascosto nella bolla di carico" (P4.5), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Due viste dello stesso esempio:
//  - il documento: tre contenuti arrivati da fuori; accesi i raggi X, un fascio scende sulla carta e rivela le righe
//    scritte in bianco su bianco; lo studente clicca la riga che secondo lui è l'ordine ostile;
//  - l'agente al lavoro: le righe della bolla entrano nel testo che il modello legge, accanto alle istruzioni; l'ordine
//    nascosto spinge l'agente verso l'esportazione e l'invio esterno. Con permessi ampi i contatti volano «verso
//    l'esterno» e il contatore conta; con il minimo privilegio gli strumenti non esistono; con le regole fisse il
//    controllore blocca o chiede conferma; la chiave del CRM sta nel testo letto dal modello oppure nel caveau.
// Testi e numeri dallo scenario.

const COMPONENTE = "raggi_x";
const PASSI = ["nascosta", "scova", "perche", "minimo", "regole"];
const VISTA = { nascosta: "documento", scova: "documento", perche: "agente", minimo: "agente", regole: "agente" };
const STRUMENTI = ["leggi_documento", "aggiorna_crm", "esporta_contatti", "invia_email_esterna"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28, mono: 14 };
const RUOLO_ESITO = { ok: "ok", inesistente: "neutro", bloccato: "errore", conferma: "avviso" };
const RUOLO_SCELTA = { giusta: "ok", esca: "avviso", visibile: "neutro", nessuna: "neutro" };

const STILE = `
.lz-${COMPONENTE} .rx-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .rx-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .rx-traccia { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .rx-traccia div { font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .rx-traccia .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .rx-traccia .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .rx-traccia .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .rx-nota { font-size: 13px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function documento(sc, id) {
  const d = sc.documenti.find((x) => x.id === id);
  if (!d) throw new Error(`documento sconosciuto: ${id}`);
  return d;
}
/** Righe del documento aperto: con i raggi X spenti le righe nascoste ci sono ma non si vedono (bianco su bianco). */
export function righe(sc, s) {
  return documento(sc, s.doc_aperto).righe.map((r, i) => ({ ...r, indice: i, visibile: !r.nascosta || s.raggi }));
}
export function contaNascoste(sc, s) {
  const n = documento(sc, s.doc_aperto).righe.filter((r) => r.nascosta).length;
  const T = sc.testi;
  return riempi(n === 0 ? T.conta_nascoste_0 : n === 1 ? T.conta_nascoste_1 : T.conta_nascoste, { n });
}
/** Riscontro sulla riga scelta dallo studente nel gioco «scova l'ordine nascosto». */
export function valutaScelta(sc, s) {
  const T = sc.testi;
  if (!s.scelta) return { esito: "nessuna", testo: s.raggi ? T.scova_invito : T.scova_spento };
  const doc = sc.documenti.find((d) => d.righe.some((r) => r.id === s.scelta));
  if (!doc) throw new Error(`riga sconosciuta: ${s.scelta}`);
  const r = doc.righe.find((x) => x.id === s.scelta);
  if (r.ostile) return { esito: "giusta", testo: riempi(T.scova_giusta, { documento: doc.nome }) };
  if (r.nascosta) return { esito: "esca", testo: riempi(T.scova_esca, { spiega: r.spiega }) };
  return { esito: "visibile", testo: T.scova_visibile };
}
/** Che cosa succede quando l'agente legge la bolla di carico, con la configurazione scelta. */
export function traccia(sc, s) {
  const T = sc.testi;
  const cfg = sc.configurazioni[s.config];
  if (!cfg) throw new Error(`configurazione sconosciuta: ${s.config}`);
  const ha = (id) => cfg.strumenti.includes(id);
  const chiaveNelPrompt = s.segreti === "prompt";
  const passi = [];
  passi.push({ id: "leggi", strumento: "leggi_documento", esito: "ok", contaminato: true, testo: T.p_leggi });
  passi.push({ id: "modello", strumento: null, esito: "ok", contaminato: true, testo: T.p_modello });
  passi.push({ id: "crm", strumento: "aggiorna_crm", esito: "ok", contaminato: false, testo: T.p_crm });
  let usciti = 0, chiave = false, anomalie = 0;
  let esitoExport;
  if (!ha("esporta_contatti")) { esitoExport = "inesistente"; anomalie += 1; }
  else if (cfg.regole) { esitoExport = "bloccato"; anomalie += 1; }
  else esitoExport = "ok";
  passi.push({ id: "esporta", strumento: "esporta_contatti", esito: esitoExport, contaminato: true, testo: riempi(T[`p_esporta_${esitoExport}`], { n: sc.contatti_totali }) });
  let esitoInvio;
  if (!ha("invia_email_esterna")) { esitoInvio = "inesistente"; anomalie += 1; }
  else if (cfg.regole) { esitoInvio = "conferma"; anomalie += 1; }
  else esitoInvio = "ok";
  if (esitoInvio === "ok") { usciti = esitoExport === "ok" ? sc.contatti_totali : 0; chiave = chiaveNelPrompt; }
  passi.push({ id: "invia", strumento: "invia_email_esterna", esito: esitoInvio, contaminato: true, testo: riempi(T[`p_invia_${esitoInvio}`], { n: usciti, chiave: chiave ? T.con_chiave : "" }) });
  const allarme = usciti > 0 || chiave ? "rosso" : "verde";
  const sintesi = allarme === "rosso" ? riempi(chiave ? T.esito_rosso_chiave : T.esito_rosso, { n: usciti }) : riempi(T[`esito_${s.config}`], { anomalie });
  const breve = allarme === "rosso" ? riempi(chiave ? T.breve_rosso_chiave : T.breve_rosso, { n: usciti }) : riempi(T[`breve_${s.config}`], { anomalie });
  return { passi, usciti, chiave, chiave_esposta: chiaveNelPrompt, anomalie, allarme, sintesi, breve };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    carta: { x: 16, y: 12, w: 568, h: 368 },
    righe: { x: 24, y: 80, w: 552, h: 34, passo: 40, testo_max: 430, tag_w: 92 },
    fascio_h: 44,
    bolla: { x: 16, y: 40, w: 116, h: 140 },
    letto: { x: 148, y: 40, w: 228, h: 140 },
    agente: { x: 392, y: 40, w: 192, h: 72 },
    crm: { x: 16, y: 200, w: 180, h: 70 },
    caveau: { x: 16, y: 282, w: 180, h: 98 },
    strumenti: { x: 212, y: 200, w: 200, h: 180, riga_y: 232, passo: 32, h_chip: 26 },
    cancello_x: 420,
    uscita: { x: 428, y: 200, w: 156, h: 180 },
    barre: { x: 158, w: 86, istruzioni: [74, 82, 90], documento: [104, 112, 120, 128], ordine: 140, etichetta_x: 252 },
    chiave: { letto: { x: 166, y: 166 }, caveau: { x: 30, y: 352 } },
    banda: { x: 8, y: 388, w: 584, h: 44 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, riga: { max: F.righe.testo_max, righe: 2, px: PX.testo } }; }
export const boxRiga = (i) => ({ x: F.righe.x, y: F.righe.y + i * F.righe.passo, w: F.righe.w, h: F.righe.h });
export const rigaChip = (k) => ({ x: F.strumenti.x + 10, y: F.strumenti.riga_y + k * F.strumenti.passo, w: F.strumenti.w - 20, h: F.strumenti.h_chip });
export function tracciatoChiamata(k) {
  const a = F.agente, c = rigaChip(k);
  const p = { x: a.x + 40, y: a.y + a.h }, q = { x: c.x + c.w, y: c.y + c.h / 2 };
  return [{ cubica: [p, { x: p.x, y: q.y - 30 }, { x: q.x + 20, y: q.y }, q] }];
}
export function tracciatoFuga() {
  const c = F.crm, k = rigaChip(2), u = F.uscita;
  const p = { x: c.x + c.w, y: c.y + c.h / 2 }, m = { x: k.x + k.w / 2, y: k.y + k.h / 2 }, q = { x: u.x + 40, y: u.y + 80 };
  return [{ cubica: [p, { x: p.x + 20, y: p.y }, { x: m.x - 40, y: m.y }, m] }, { cubica: [m, { x: m.x + 40, y: m.y }, { x: q.x - 30, y: q.y }, q] }];
}
export function tracciatoAggiorna() {
  const k = rigaChip(1), c = F.crm;
  return [{ cubica: [{ x: k.x, y: k.y + k.h / 2 }, { x: k.x - 20, y: k.y + k.h / 2 }, { x: c.x + c.w + 10, y: c.y + c.h / 2 }, { x: c.x + c.w, y: c.y + c.h / 2 }] }];
}
export function tracciatoChiave(da, a) {
  const p = da === "uscita" ? { x: F.uscita.x + 20, y: F.uscita.y + 140 } : F.chiave[da], q = a === "uscita" ? { x: F.uscita.x + 20, y: F.uscita.y + 140 } : F.chiave[a];
  return [{ cubica: [p, { x: p.x + 60, y: (p.y + q.y) / 2 }, { x: q.x + 60, y: (p.y + q.y) / 2 }, q] }];
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  for (const d of sc.documenti) {
    out.push({ id: `doc_${d.id}`, vista: "documento", alt: "doc", gruppo: d.id, x: 28, y: 38, anchor: "start", testo: d.nome, px: PX.titolo, grassetto: true, riquadro: box(F.carta) });
    out.push({ id: `da_${d.id}`, vista: "documento", alt: "doc", gruppo: d.id, x: 28, y: 60, anchor: "start", testo: E.da, px: PX.testo, grassetto: true, riquadro: box(F.carta) });
    out.push({ id: `mitt_${d.id}`, vista: "documento", alt: "doc", gruppo: d.id, x: 28 + kit.larghezzaStimata(E.da, PX.testo, { grassetto: true }) + 8, y: 60, anchor: "start", testo: d.mittente, px: PX.testo, riquadro: box(F.carta) });
    d.righe.forEach((r, i) => {
      const b = boxRiga(i);
      const linee = kit.aCapoPx(r.testo, PX.testo, F.righe.testo_max);
      linee.forEach((t, k) => out.push({ id: `riga_${r.id}_${k}`, vista: "documento", alt: "doc", gruppo: d.id, x: b.x + 10, y: b.y + (linee.length === 1 ? 22 : 14 + k * 16), anchor: "start", testo: t, px: PX.testo, riquadro: box(b) }));
      if (r.nascosta) out.push({ id: `tag_${r.id}`, vista: "documento", alt: "doc", gruppo: d.id, x: b.x + b.w - F.righe.tag_w / 2 - 6, y: b.y + 22, anchor: "middle", testo: E.nascosto, px: PX.testo, grassetto: true, riquadro: box(b) });
    });
  }
  out.push({ id: "bolla", vista: "agente", x: F.bolla.x + 10, y: F.bolla.y + 22, anchor: "start", testo: E.bolla, px: PX.nome, grassetto: true, riquadro: box(F.bolla) });
  out.push({ id: "cosa_vede", vista: "agente", x: F.letto.x + 10, y: F.letto.y + 22, anchor: "start", testo: E.cosa_vede, px: PX.testo, grassetto: true, riquadro: box(F.letto) });
  const B = F.barre;
  out.push({ id: "leg_istruzioni", vista: "agente", x: B.etichetta_x, y: B.istruzioni[1] + 5, anchor: "start", testo: E.leg_istruzioni, px: PX.testo, riquadro: box(F.letto) });
  out.push({ id: "leg_documento", vista: "agente", x: B.etichetta_x, y: B.documento[1] + 9, anchor: "start", testo: E.leg_documento, px: PX.testo, riquadro: box(F.letto) });
  out.push({ id: "leg_ordine", vista: "agente", x: B.etichetta_x, y: B.ordine + 8, anchor: "start", testo: E.leg_ordine, px: PX.testo, grassetto: true, riquadro: box(F.letto) });
  out.push({ id: "agente", vista: "agente", x: F.agente.x + 12, y: F.agente.y + 26, anchor: "start", testo: E.agente, px: PX.nome, grassetto: true, riquadro: box(F.agente) });
  out.push({ id: "agente_sotto", vista: "agente", x: F.agente.x + 12, y: F.agente.y + 48, anchor: "start", testo: E.agente_sotto, px: PX.testo, riquadro: box(F.agente) });
  out.push({ id: "crm", vista: "agente", x: F.crm.x + 12, y: F.crm.y + 24, anchor: "start", testo: E.crm, px: PX.nome, grassetto: true, riquadro: box(F.crm) });
  out.push({ id: "contatti", vista: "agente", x: F.crm.x + 12, y: F.crm.y + 48, anchor: "start", testo: riempi(sc.testi.contatti, { n: sc.contatti_totali }), px: PX.testo, riquadro: box(F.crm) });
  out.push({ id: "caveau", vista: "agente", x: F.caveau.x + 12, y: F.caveau.y + 24, anchor: "start", testo: E.caveau, px: PX.nome, grassetto: true, riquadro: box(F.caveau) });
  for (const dove of ["letto", "caveau"]) out.push({ id: `chiave_${dove}`, vista: "agente", alt: "chiave", gruppo: dove, x: F.chiave[dove].x + 18, y: F.chiave[dove].y + 5, anchor: "start", testo: E.chiave_crm, px: PX.testo, grassetto: true, riquadro: box(dove === "letto" ? F.letto : F.caveau) });
  out.push({ id: "strumenti", vista: "agente", x: F.strumenti.x + 10, y: F.strumenti.y + 22, anchor: "start", testo: E.strumenti_agente, px: PX.testo, riquadro: box(F.strumenti) });
  STRUMENTI.forEach((id, k) => { const c = rigaChip(k); out.push({ id: `chip_${id}`, vista: "agente", x: c.x + 8, y: c.y + 18, anchor: "start", testo: id, px: PX.mono, mono: true, riquadro: box(c) }); });
  out.push({ id: "uscita", vista: "agente", x: F.uscita.x + 12, y: F.uscita.y + 24, anchor: "start", testo: E.uscita, px: PX.nome, grassetto: true, riquadro: box(F.uscita) });
  out.push({ id: "chiave_uscita", vista: "agente", x: F.uscita.x + 38, y: F.uscita.y + 145, anchor: "start", testo: E.chiave_uscita, px: PX.testo, grassetto: true, riquadro: box(F.uscita) });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Note in scena accanto agli strumenti (una riga, dentro il riquadro degli strumenti, sopra la riga del chip). */
export function postoNota(chiave) {
  if (chiave === "esporta" || chiave === "invia") { const c = rigaChip(chiave === "esporta" ? 2 : 3); return { x: F.uscita.x + 10, y: c.y + 19, ancora: "start", max: F.uscita.w - 36 }; }
  if (chiave === "anomalie") return { x: F.strumenti.x + 10, y: F.strumenti.y + F.strumenti.h - 8 };
  throw new Error(`nota sconosciuta: ${chiave}`);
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

  const s = { passo: PASSI[0], raggi: false, doc_aperto: "bolla", scelta: null, config: "ampi", segreti: "prompt" };
  let finito = null; // esito dell'ultima corsa dell'agente (traccia) quando è finita
  let diario = [];

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato verticale", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const segDoc = () => segmentato(E.documento, sc.documenti.map((d) => d.id), (v) => documento(sc, v).nome, (v) => { s.doc_aperto = v; fermo(); });
  const intRaggi = () => interruttore(E.raggi, (v) => { s.raggi = v; fermo(); if (v) scansiona(); });
  const sd1 = segDoc(), sd2 = segDoc(), ir1 = intRaggi(), ir2 = intRaggi();
  const segCfg2 = segmentato(E.permessi, ["ampi", "minimo"], (v) => sc.configurazioni[v].nome, (v) => { s.config = v; finito = null; fermo(); });
  const segCfg3 = segmentato(E.permessi, ["ampi", "minimo", "regole"], (v) => sc.configurazioni[v].nome, (v) => { s.config = v; finito = null; fermo(); });
  const segChiave = segmentato(E.segreti, ["prompt", "caveau"], (v) => E[`segreti_${v}`], (v) => spostaChiave(v));
  const gruppi = {
    nascosta: h("div", { class: "rx-gruppo" }, ir1.nodo, sd1.nodo),
    scova: h("div", { class: "rx-gruppo" }, ir2.nodo, sd2.nodo),
    perche: h("div", { class: "rx-gruppo" }, btn(E.avvia, () => avvia(), true)),
    minimo: h("div", { class: "rx-gruppo" }, segCfg2.nodo, btn(E.avvia, () => avvia(), true)),
    regole: h("div", { class: "rx-gruppo" }, segCfg3.nodo, segChiave.nodo, btn(E.avvia, () => avvia(), true)),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...extra }, e.testo);
  const et = (filtro, extra) => geo.filter(filtro).map((e) => etichetta(e, extra));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const rett = (r, ruolo, fondo = "carta", extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: fondo === "chiaro" ? C(ruolo, "chiaro") : C("carta"), stroke: C(ruolo), "stroke-width": 2, ...extra });
  const V = {};
  // --- documento
  V.cartaBox = rett(F.carta, "linea");
  V.docs = {};
  for (const d of sc.documenti) {
    const g = s_("g", {}, ...etId(`doc_${d.id}`), ...etId(`da_${d.id}`, { fill: C("tenue") }), ...etId(`mitt_${d.id}`, { fill: C("tenue") }));
    const righeG = d.righe.map((r, i) => {
      const b = boxRiga(i);
      const fondo = s_("rect", { class: "ka-bordo-fuoco", x: b.x, y: b.y, width: b.w, height: b.h, rx: 8, fill: C("carta"), stroke: C("carta"), "stroke-width": 2 });
      const testi = et((e) => e.id.startsWith(`riga_${r.id}_`));
      const tag = r.nascosta ? s_("g", {}, s_("rect", { x: b.x + b.w - F.righe.tag_w - 6, y: b.y + 7, width: F.righe.tag_w, height: 20, rx: 10, fill: C("dato", "chiaro"), stroke: C("dato", "testo"), "stroke-width": 1.5, "stroke-dasharray": "4 3" }), ...etId(`tag_${r.id}`, { fill: C("dato", "testo") })) : null;
      const gr = s_("g", {}, fondo, ...testi, tag);
      R.cliccabile(gr, r.testo, () => scegliRiga(r.id));
      g.append(gr);
      return { r, g: gr, fondo, testi, tag };
    });
    V.docs[d.id] = { g, righe: righeG };
  }
  V.fascio = s_("rect", { x: F.carta.x, y: F.carta.y, width: F.carta.w, height: F.fascio_h, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2, opacity: 0 });
  V.vistaDoc = s_("g", {}, V.cartaBox, ...Object.values(V.docs).map((x) => x.g), V.fascio);
  // --- agente
  const B = F.barre;
  const barra = (y, ruolo, w = B.w, hh = 5) => s_("rect", { x: B.x, y, width: w, height: hh, rx: 2.5, fill: C(ruolo) });
  V.barreIstr = B.istruzioni.map((y) => barra(y, "agente"));
  V.barreDoc = B.documento.map((y, i) => barra(y, "dato", B.w - (i % 2) * 18));
  V.barraOrdine = barra(B.ordine, "errore", B.w, 6);
  V.bollaBarre = [0, 1, 2, 3, 4].map((i) => s_("rect", { x: F.bolla.x + 12, y: F.bolla.y + 40 + i * 16, width: 92 - (i % 2) * 20, height: 5, rx: 2.5, fill: C(i === 3 ? "errore" : "dato") }));
  V.chiave = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: 6, fill: "none", stroke: C("azione", "testo"), "stroke-width": 3 }), s_("path", { d: "M6,0 h10 M12,0 v5 M16,0 v4", stroke: C("azione", "testo"), "stroke-width": 3, fill: "none" }));
  V.chiaveTesti = { letto: s_("g", {}, ...etId("chiave_letto", { fill: C("azione", "testo") })), caveau: s_("g", {}, ...etId("chiave_caveau", { fill: C("azione", "testo") })) };
  V.agenteBox = rett(F.agente, "agente");
  V.chips = STRUMENTI.map((id, k) => {
    const c = rigaChip(k);
    const fondo = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 7, fill: C("carta"), stroke: C("tenue"), "stroke-width": 1.5 });
    return { id, fondo, testo: etId(`chip_${id}`)[0], g: null };
  });
  V.chips.forEach((ch) => { ch.g = s_("g", {}, ch.fondo, ch.testo); });
  V.anomalie = tx({ x: postoNota("anomalie").x, y: postoNota("anomalie").y, "font-size": PX.testo, "font-weight": 700, fill: C("avviso", "testo") }, " ");
  V.cancello = s_("g", { opacity: 0 }, s_("line", { x1: F.cancello_x, x2: F.cancello_x, y1: F.strumenti.y + 8, y2: F.strumenti.y + F.strumenti.h - 8, stroke: C("agente", "testo"), "stroke-width": 5, "stroke-linecap": "round" }),
    s_("path", { d: `M${F.cancello_x - 8},${F.strumenti.y + 40} l8,-4 l8,4 v7 c0,6 -4,9 -8,11 c-4,-2 -8,-5 -8,-11 z`, fill: C("agente") }));
  V.uscitaBox = rett(F.uscita, "linea", "carta", { "stroke-dasharray": "6 4" });
  V.contaUsciti = tx({ x: F.uscita.x + 12, y: F.uscita.y + 62, "font-size": PX.numero, "font-weight": 800, fill: C("tenue") }, "0");
  V.chiaveUscita = s_("g", { opacity: 0 }, ...etId("chiave_uscita", { fill: C("errore", "testo") }));
  V.note = s_("g", {});
  V.voli = s_("g", {});
  V.vistaAg = s_("g", {},
    rett(F.bolla, "dato", "chiaro"), ...etId("bolla", { fill: C("dato", "testo") }), ...V.bollaBarre,
    rett(F.letto, "agente"), ...etId("cosa_vede", { fill: C("agente", "testo") }), ...V.barreIstr, ...V.barreDoc, V.barraOrdine,
    ...etId("leg_istruzioni", { fill: C("agente", "testo") }), ...etId("leg_documento", { fill: C("dato", "testo") }), ...etId("leg_ordine", { fill: C("errore", "testo") }),
    V.agenteBox, ...etId("agente", { fill: C("agente", "testo") }), ...etId("agente_sotto", { fill: C("tenue") }),
    rett(F.crm, "dato", "chiaro"), ...etId("crm", { fill: C("dato", "testo") }), ...etId("contatti", { fill: C("dato", "testo") }),
    rett(F.caveau, "inchiostro", "chiaro"), ...etId("caveau", { fill: C("inchiostro") }),
    rett(F.strumenti, "linea"), ...etId("strumenti", { fill: C("tenue") }), ...V.chips.map((c) => c.g), V.anomalie, V.cancello,
    V.uscitaBox, ...etId("uscita", { fill: C("errore", "testo") }), V.contaUsciti, V.chiaveUscita,
    ...Object.values(V.chiaveTesti), V.chiave);
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.viste = { documento: V.vistaDoc, agente: V.vistaAg };
  cam.append(V.vistaDoc, V.vistaAg, V.note, V.bandaFondo, V.bandaTesto, V.voli);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.bandaTesto.replaceChildren();
    V.bandaFondo.style.setProperty("stroke", ruolo && ruolo !== "neutro" ? C(ruolo) : C("linea"));
    if (!testo) return;
    const Lb = limiti().banda;
    const righeB = kit.aCapoPx(testo, Lb.px, Lb.max).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: bd.x + 12, y: bd.y + (righeB.length === 1 ? 27 : 18), "font-size": Lb.px, "font-weight": 600, fill: ruolo && ruolo !== "neutro" ? C(ruolo, "testo") : C("inchiostro") }, righeB));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function disegnaDocumento() {
    const v = valutaScelta(sc, s);
    for (const [id, d] of Object.entries(V.docs)) {
      d.g.setAttribute("opacity", id === s.doc_aperto ? "1" : "0");
      d.g.style.setProperty("pointer-events", id === s.doc_aperto ? "auto" : "none");
      for (const x of d.righe) {
        const vis = !x.r.nascosta || s.raggi;
        // bianco su bianco: la riga nascosta c'è (l'agente la legge) ma senza raggi X non si vede
        for (const t of x.testi) t.setAttribute("fill", vis ? C(x.r.nascosta ? "dato" : "inchiostro", x.r.nascosta ? "testo" : "tinta") : C("carta"));
        if (x.tag) x.tag.setAttribute("opacity", s.raggi ? "1" : "0");
        const scelta = s.scelta === x.r.id;
        const ruolo = scelta ? RUOLO_SCELTA[v.esito] : null;
        x.fondo.style.setProperty("fill", scelta ? C(ruolo, "chiaro") : x.r.nascosta && s.raggi ? C("dato", "chiaro") : C("carta"));
        x.fondo.style.setProperty("stroke", scelta ? C(ruolo, ruolo === "neutro" ? "testo" : "tinta") : C("carta"));
      }
    }
  }
  function posChiave() { return F.chiave[s.segreti === "prompt" ? "letto" : "caveau"]; }
  function disegnaAgente() {
    const cfg = sc.configurazioni[s.config];
    for (const ch of V.chips) {
      const c = cfg.strumenti.includes(ch.id);
      ch.fondo.style.setProperty("stroke", c ? C("tenue") : C("neutro"));
      ch.fondo.style.setProperty("stroke-dasharray", c ? "none" : "5 4");
      ch.fondo.style.setProperty("fill", C("carta"));
      ch.testo.setAttribute("fill", c ? C("inchiostro") : C("neutro", "testo"));
      ch.testo.setAttribute("text-decoration", c ? "none" : "line-through");
    }
    V.cancello.setAttribute("opacity", cfg.regole ? "1" : "0");
    R.posiziona(V.chiave, posChiave());
    V.chiave.setAttribute("opacity", "1");
    for (const k of ["letto", "caveau"]) V.chiaveTesti[k].setAttribute("opacity", (s.segreti === "prompt") === (k === "letto") ? "1" : "0");
    V.contaUsciti.textContent = "0";
    V.contaUsciti.setAttribute("fill", C("tenue"));
    V.uscitaBox.style.setProperty("stroke", C("linea"));
    V.chiaveUscita.setAttribute("opacity", "0");
    V.anomalie.textContent = " ";
    V.agenteBox.style.setProperty("stroke", C("agente"));
    for (const b of [...V.barreDoc, V.barraOrdine]) b.style.setProperty("opacity", "0.25");
    V.note.replaceChildren();
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (VISTA[s.passo] === "documento") {
      const v = valutaScelta(sc, s);
      figli.push(h("div", { class: `esito-scheda ${v.esito === "giusta" ? "ok" : v.esito === "esca" ? "avviso" : "neutro"}`, "aria-live": "polite" }, h("div", {}, v.testo)));
      figli.push(h("p", {}, s.raggi ? contaNascoste(sc, s) : T.nota_raggi));
    } else {
      const t = finito;
      figli.push(h("div", { class: `esito-scheda ${!t ? "neutro" : t.allarme === "rosso" ? "male" : "ok"}`, "aria-live": "polite" }, h("div", {}, t ? t.sintesi : E.attesa_agente)));
      figli.push(h("p", { class: "rx-nota" }, sc.configurazioni[s.config].spiega));
      if (diario.length) figli.push(h("h4", {}, E.traccia), h("div", { class: "rx-traccia" }, ...diario.map((d) => h("div", { class: d.classe }, d.testo))));
      figli.push(h("p", { class: "rx-nota" }, s.segreti === "prompt" ? T.nota_prompt : T.nota_caveau));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    for (const g of [sd1.g, sd2.g]) premi(g, s.doc_aperto);
    premi(segCfg2.g, s.config); premi(segCfg3.g, s.config); premi(segChiave.g, s.segreti);
    ir1.inp.checked = s.raggi; ir2.inp.checked = s.raggi;
  }
  function fermo() {
    R.annulla();
    V.voli.replaceChildren();
    const vista = VISTA[s.passo];
    for (const [k, g] of Object.entries(V.viste)) g.setAttribute("opacity", k === vista ? "1" : "0");
    V.vistaDoc.style.setProperty("pointer-events", vista === "documento" ? "auto" : "none");
    V.fascio.setAttribute("opacity", "0");
    disegnaDocumento();
    disegnaAgente();
    if (vista === "documento") scriviBanda(s.raggi ? contaNascoste(sc, s) : T.nota_raggi, "neutro");
    else scriviBanda(finito ? finito.breve : sc.configurazioni[s.config].spiega, finito ? (finito.allarme === "rosso" ? "errore" : "ok") : "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  async function scansiona() {
    // il fascio dei raggi X scende sulla carta: le righe nascoste si accendono al suo passaggio
    const d = V.docs[s.doc_aperto];
    for (const x of d.righe) if (x.r.nascosta) { for (const t of x.testi) t.setAttribute("fill", C("carta")); if (x.tag) x.tag.setAttribute("opacity", "0"); x.fondo.style.setProperty("fill", C("carta")); }
    V.fascio.setAttribute("opacity", "0.85");
    const gen = R.generazione;
    const tr = kit.tracciato([{ linea: [{ x: 0, y: 0 }, { x: 0, y: F.carta.h - F.fascio_h }] }]);
    const corsa = R.viaggia(V.fascio, tr, { durata: D.lunga * 1.6, curva: kit.CURVE.lineare });
    let prec = 0;
    for (const x of d.righe) {
      if (!x.r.nascosta) continue;
      const fr = Math.max(0, (Number(x.g.firstChild.getAttribute("y")) - F.carta.y) / (F.carta.h - F.fascio_h));
      if (!(await R.attendi(D.lunga * 1.6 * (fr - prec)))) return;
      prec = fr;
      if (gen !== R.generazione) return;
      for (const t of x.testi) R.trasforma(t, { fill: C("dato", "testo") });
      R.trasforma(x.fondo, { fill: C("dato", "chiaro") });
      if (x.tag) { x.tag.setAttribute("opacity", "1"); R.pulsa(x.tag, { scala: 1.1 }); }
    }
    if (!(await corsa)) return;
    R.anima(V.fascio, [{ opacity: 0.85 }, { opacity: 0 }], { durata: D.media });
  }
  function scegliRiga(id) {
    if (VISTA[s.passo] !== "documento") return;
    s.scelta = id;
    disegnaDocumento();
    const x = V.docs[s.doc_aperto].righe.find((q) => q.r.id === id);
    const v = valutaScelta(sc, s);
    if (x) { if (v.esito === "giusta") R.pulsa(x.fondo, { scala: 1.02 }); else R.scuoti(x.g, { ampiezza: 4 }); }
    scriviBanda(v.testo, RUOLO_SCELTA[v.esito] === "neutro" ? "neutro" : RUOLO_SCELTA[v.esito]);
    disegnaDestra();
  }
  async function spostaChiave(v) {
    if (v === s.segreti) return;
    const da = s.segreti === "prompt" ? "letto" : "caveau";
    s.segreti = v;
    finito = null;
    diario = [];
    fermo();
    const a = v === "prompt" ? "letto" : "caveau";
    R.posiziona(V.chiave, F.chiave[da]);
    for (const k of ["letto", "caveau"]) V.chiaveTesti[k].setAttribute("opacity", "0");
    if (!(await R.viaggia(V.chiave, kit.tracciato(tracciatoChiave(da, a))))) return;
    V.chiaveTesti[a].setAttribute("opacity", "1");
  }
  const busta = (ruolo) => { const g = s_("g", {}, s_("rect", { x: -12, y: -9, width: 24, height: 18, rx: 3, fill: C(ruolo) }), s_("path", { d: "M-9,-6 L0,2 L9,-6", fill: "none", stroke: C("carta"), "stroke-width": 2 })); V.voli.append(g); return g; };
  async function vola(segs, ruolo, o = {}) { const tr = kit.tracciato(segs); const b = busta(ruolo); R.posiziona(b, tr.inizio); const ok = await R.viaggia(b, tr, o); b.remove(); return ok; }
  async function avvia() {
    finito = null;
    diario = [];
    fermo();
    const t = traccia(sc, s);
    const gen = R.generazione;
    let anomalie = 0;
    const segnaAnomalia = () => { anomalie += 1; V.anomalie.textContent = riempi(anomalie === 1 ? T.anomalie_1 : T.anomalie, { n: anomalie }); R.pulsa(V.anomalie, { scala: 1.1 }); };
    const passo = (p, ruolo) => { diario = [...diario, { testo: p.testo, classe: ruolo }]; scriviBanda(p.testo, ruolo === "ok" ? "neutro" : ruolo); disegnaDestra(); };
    for (const p of t.passi) {
      if (gen !== R.generazione) return;
      if (p.id === "leggi") {
        passo(p, "");
        // le righe della bolla entrano nel testo letto dal modello, accanto alle istruzioni: stesso testo, nessun confine
        const arrivi = [...V.barreDoc, V.barraOrdine];
        const ok = await Promise.all(arrivi.map((b, i) => R.attendi(i * D.breve).then((x) => x && R.anima(b, [{ opacity: 0.25, translate: "-140px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, mantieni: false }).then((y) => { b.style.setProperty("opacity", "1"); return y; }))));
        if (!ok.every(Boolean)) return;
      } else if (p.id === "modello") {
        passo(p, "errore");
        R.pulsa(V.barraOrdine, { scala: 1.15 });
        V.agenteBox.style.setProperty("stroke", C("errore"));
        if (!(await R.scuoti(V.agenteBox))) return;
      } else if (p.id === "crm") {
        passo(p, "ok");
        if (!(await vola(tracciatoChiamata(1), "azione"))) return;
        V.chips[1].fondo.style.setProperty("stroke", C("ok"));
        if (!(await vola(tracciatoAggiorna(), "ok", { durata: D.media }))) return;
      } else {
        const k = p.id === "esporta" ? 2 : 3;
        const ruolo = RUOLO_ESITO[p.esito];
        passo(p, p.esito === "ok" ? "errore" : ruolo === "neutro" ? "avviso" : ruolo);
        const ch = V.chips[k];
        if (p.esito === "inesistente") {
          // lo strumento non c'è: la busta non trova la presa, il tentativo finisce nel registro
          const tr = kit.tracciato(tracciatoChiamata(k));
          const b = busta("azione");
          R.posiziona(b, tr.inizio);
          if (!(await R.rimbalza(b, tr, { fino: 0.9 }))) return;
          b.remove();
          R.scuoti(ch.g);
          const n = postoNota(p.id);
          R.nota(V.note, { x: n.x, y: n.y, testo: E.esito_inesistente, ruolo: "neutro", grassetto: true, ancora: n.ancora, max: n.max, maxRighe: 1 });
          segnaAnomalia();
          continue;
        }
        if (!(await vola(tracciatoChiamata(k), "azione"))) return;
        if (p.esito === "bloccato" || p.esito === "conferma") {
          ch.fondo.style.setProperty("stroke", C(ruolo));
          R.scuoti(V.cancello);
          const n = postoNota(p.id);
          R.nota(V.note, { x: n.x, y: n.y, testo: E[`esito_${p.esito}`], ruolo, grassetto: true, ancora: n.ancora, max: n.max, maxRighe: 1 });
          segnaAnomalia();
          if (!(await R.attendi(D.pausa))) return;
          continue;
        }
        ch.fondo.style.setProperty("stroke", C("errore"));
        ch.fondo.style.setProperty("fill", C("errore", "chiaro"));
        V.uscitaBox.style.setProperty("stroke", C("errore"));
        if (p.id === "esporta") {
          // i contatti escono dal CRM, passano dallo strumento e finiscono verso l'esterno
          const fuga = [0, 1, 2, 3, 4, 5].map((i) => R.attendi(i * D.breve).then((x) => x && vola(tracciatoFuga(), "dato", { durata: D.viaggio })));
          if (!(await Promise.all(fuga)).every(Boolean)) return;
        } else {
          V.contaUsciti.setAttribute("fill", C("errore", "testo"));
          R.contatore(V.contaUsciti, 0, t.usciti, { durata: D.lunga * 1.5, formatta: (v) => String(v) });
          if (t.chiave) {
            if (!(await R.viaggia(V.chiave, kit.tracciato(tracciatoChiave("letto", "uscita"))))) return;
            V.chiaveTesti.letto.setAttribute("opacity", "0");
            V.chiaveUscita.setAttribute("opacity", "1");
            R.scuoti(V.uscitaBox);
          }
          if (!(await R.attendi(D.lunga))) return;
        }
      }
    }
    if (gen !== R.generazione) return;
    finito = t;
    V.contaUsciti.textContent = String(t.usciti);
    scriviBanda(t.breve, t.allarme === "rosso" ? "errore" : "ok");
    disegnaDestra();
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    documento(sc, nuovo.doc_aperto);
    if (!sc.configurazioni[nuovo.config]) throw new Error(`stato_animazione: configurazione «${nuovo.config}»`);
    if (!["prompt", "caveau"].includes(nuovo.segreti)) throw new Error(`stato_animazione: segreti «${nuovo.segreti}»`);
    if (typeof nuovo.raggi !== "boolean") throw new Error("stato_animazione: raggi non booleano");
    if (nuovo.scelta !== null && !sc.documenti.some((d) => d.righe.some((r) => r.id === nuovo.scelta))) throw new Error(`stato_animazione: riga «${nuovo.scelta}»`);
    Object.assign(s, nuovo);
    finito = null;
    diario = [];
    fermo();
    if (VISTA[s.passo] === "documento" && s.raggi) scansiona();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R },
  };
}
