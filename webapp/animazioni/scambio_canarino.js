// Lezione interattiva "Canarino: stesso lead, stessa ricetta; i gradini" (PO7.4, approfondimento D di O7; componente
// scambio_canarino), con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Le
// richieste dei lead arrivano dal CRM e si dividono su due linee: la ricetta in uso 1.3.0 in alto, la ricetta nuova
// 1.4.0 in basso, secondo la quota (riquadro con la lancetta). Una regola fissa sul codice del lead sceglie la linea
// (assegnazione per lead): Elena Vitale torna sempre sulla stessa. Accanto alle linee i contatori (errori, costo, passi
// medi) con la tacca del criterio di arresto; quando la ricetta nuova fa passi inutili il canarino diventa rosso e il
// rilascio si ferma; il ritorno indietro riscrive una riga di rilascio.json. «Decidi tu»: un cruscotto per pressione.
// La finestra 4 mostra sempre la legenda e la nota dei valori d'esempio. Testi e numeri dallo scenario.

const COMPONENTE = "scambio_canarino";
const PASSI = ["quota", "assegnazione", "arresto", "indietro", "decidi"];
const BINARI = ["stabile", "candidata"];
const METRICHE = ["errori", "costo", "passi"];
const RISPOSTE = ["salire", "restare", "tornare"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 22, mono: 14 };

const STILE = `
.lz-${COMPONENTE} .sc-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .sc-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .sc-nota { font-size: 13px; color: var(--ka-tenue); margin: 2px 0 6px; }
.lz-${COMPONENTE} .sc-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .sc-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .sc-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .sc-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .sc-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .sc-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .sc-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .sc-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 5px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .sc-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .sc-caso.sbagliato, .lz-${COMPONENTE} .sc-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .sc-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .sc-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .sc-voce { margin: 3px 0; }
.lz-${COMPONENTE} .sc-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .sc-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-1); background: var(--ka-identita-1-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Impronta FNV-1a a 32 bit di un testo: deterministica, la stessa per lo stesso id. */
export function fnv(testo) {
  let x = 0x811c9dc5;
  for (const c of new TextEncoder().encode(String(testo))) { x ^= c; x = Math.imul(x, 0x01000193) >>> 0; }
  return x >>> 0;
}
export const secchio = (testo) => fnv(testo) % 100;
/** Binario di una richiesta: per lead l'impronta dell'id decide (sempre lo stesso); casuale cambia a ogni richiesta. */
export function binario(sc, s, idLead, k = 0) {
  const chiave = s.assegnazione === "per_lead" ? idLead : `${idLead}${sc.sale_richiesta}${k}`;
  return secchio(chiave) < s.quota ? "candidata" : "stabile";
}
/** Quante richieste vanno alla candidata su un giro di tutti i lead. */
export function distribuzione(sc, s) {
  const n = sc.lead.filter((l) => binario(sc, s, l.id) === "candidata").length;
  return { candidata: n, stabile: sc.lead.length - n, totali: sc.lead.length };
}
/** Valori (illustrativi) dei contatori per binario e fase. */
export function metriche(sc, binarioId, fase) {
  if (binarioId === "stabile") return sc.metriche.stabile;
  return fase === "ciclo" ? sc.metriche.candidata_ciclo : sc.metriche.candidata_sana;
}
/** Limiti dei criteri di arresto per la candidata (il costo e' relativo alla stabile). */
export function limitiArresto(sc) {
  const c = sc.criteri;
  return { errori: c.tasso_errori_max, costo: Math.round(sc.metriche.stabile.costo * c.costo_medio_max_rapporto * 100) / 100, passi: c.passi_medi_max };
}
export function superati(sc, m) {
  const lim = limitiArresto(sc);
  return METRICHE.filter((k) => m[k] > lim[k]);
}
/** Le righe di rilascio.json mostrate sotto i binari. */
export function righeRilascio(sc, s, quota = s.quota) {
  const q = JSON.stringify;
  const stab = s.stabile === "uguale" ? sc.versioni.candidata : sc.versioni.stabile;
  return [`${q("stabile")}: ${q(stab)}, ${q("candidata")}: ${q(sc.versioni.candidata)},`, `${q("quota_candidata")}: ${quota}, ${q("assegnazione")}: ${q(s.assegnazione)}`];
}
/** rilascio.json completo (primo piano). */
export function fileRilascio(sc, s) {
  const stab = s.stabile === "uguale" ? sc.versioni.candidata : sc.versioni.stabile;
  const o = { stabile: stab, candidata: sc.versioni.candidata, quota_candidata: s.quota, assegnazione: s.assegnazione };
  if (s.criteri) o.criteri_arresto = { tasso_errori_max: sc.criteri.tasso_errori_max, costo_medio_max_rapporto: sc.criteri.costo_medio_max_rapporto, passi_medi_max: sc.criteri.passi_medi_max, richieste_minime: sc.criteri.richieste_minime };
  o.gradini = sc.gradini;
  return o;
}
/** rilascio.json in righe, con gli elenchi di numeri su una riga sola (primo piano). */
export function righeFileRilascio(sc, s) {
  return JSON.stringify(fileRilascio(sc, s), null, 2).replace(/\[\s+([^\[\]{}]*?)\s+\]/g, (_, dentro) => `[${dentro.split(/,\s*/).join(", ")}]`).split("\n");
}
/** Esito di un gesto, con testi dello scenario. */
export function esito(sc, s, gesto) {
  const T = sc.testi;
  const E = sc.etichette;
  if (gesto === "flusso") {
    const d = distribuzione(sc, s);
    const tipo = s.quota === 0 ? "flusso_zero" : s.quota >= 100 ? "flusso_tutti" : s.quota > sc.gradini[0] ? "flusso_alto" : "flusso_basso";
    const valori = { n: d.candidata, totali: d.totali, quota: s.quota, richieste: d.candidata === 1 ? T.richiesta_1 : riempi(T.richieste_n, { n: d.candidata }) };
    return { tipo, classe: tipo === "flusso_alto" || tipo === "flusso_tutti" ? "avviso" : "ok", breve: riempi(T[`breve_${tipo}`], valori), testo: riempi(T[`esito_${tipo}`], valori) };
  }
  if (gesto === "segui") {
    const percorso = Array.from({ length: sc.passaggi_seguiti }, (_, k) => binario(sc, s, sc.lead_seguito, k));
    const coerente = new Set(percorso).size === 1;
    const tipo = coerente ? "segui_coerente" : "segui_incoerente";
    const valori = { nome: E.lead_seguito, binari: percorso.map((b) => E[`binario_${b}`]).join(" → ") };
    return { tipo, classe: coerente ? "ok" : "avviso", percorso, breve: riempi(T[`breve_${tipo}`], valori), testo: riempi(T[`esito_${tipo}`], valori) };
  }
  if (gesto === "canarino") {
    const sup = superati(sc, metriche(sc, "candidata", "ciclo"));
    const tipo = s.criteri ? "fermato" : "senza_criteri";
    const lim = limitiArresto(sc);
    const m = metriche(sc, "candidata", "ciclo");
    const elenco = sup.map((k) => riempi(T.superato, { criterio: E[`metrica_${k}`], valore: formattaMetrica(sc, k, m[k]), limite: formattaMetrica(sc, k, lim[k]) })).join(T.separatore_elenco);
    const valori = { elenco };
    return { tipo, classe: s.criteri ? "ok" : "male", superati: sup, breve: riempi(T[`breve_${tipo}`], valori), testo: riempi(T[`esito_${tipo}`], valori) };
  }
  if (gesto === "indietro") {
    const tipo = s.stabile === "uguale" ? "indietro_impossibile" : "indietro_ok";
    const valori = { stabile: sc.versioni.stabile, candidata: sc.versioni.candidata };
    return { tipo, classe: tipo === "indietro_ok" ? "ok" : "male", breve: riempi(T[`breve_${tipo}`], valori), testo: riempi(T[`esito_${tipo}`], valori) };
  }
  throw new Error(`gesto sconosciuto: ${gesto}`);
}
/** Riscontro del «Decidi tu»: salire, restare o tornare per ogni cruscotto di gradino. */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.cruscotti.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const e = !scelta ? "vuoto" : scelta === c.giusta ? "giusto" : "sbagliato";
    return { id: c.id, esito: e, testo: riempi(T[`ver_${e}`], { n: i + 1, giusta: sc.etichette[`risposta_${c.giusta}`], spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}
/** La decisione che seguirebbe dalle regole (per le prove: deve coincidere con la risposta dello scenario). */
export function decisioneRegole(sc, c) {
  if (superati(sc, c).length) return "tornare";
  if (c.richieste < sc.criteri.richieste_minime) return "restare";
  return "salire";
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    sorgente: { x: 8, y: 146, w: 98, h: 76 },
    scambio: { x: 190, y: 184 },
    binario_y: { stabile: 110, candidata: 262 },
    fine_x: 592,
    carte: { stabile: { y: 34 }, candidata: { y: 278 }, x0: 212, w: 120, h: 58, passo: 128 },
    quota: { x: 110, y: 200, w: 78, h: 54 },
    canarino: { cx: 566, cy: 236 },
    stop: { x: 292, y: 172, w: 54, h: 28 },
    pannello: { x: 8, y: 344, w: 584, h: 46 },
    banda: { x: 8, y: 396, w: 584, h: 40 },
    vagone: { w: 26, h: 16 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    pannello: { max: F.pannello.w - 24, px: PX.mono },
    carta_etichetta: { max: F.carte.w - 16, px: PX.testo },
    carta_numero: { max: F.carte.w - 16, px: PX.numero },
    quota: { max: F.quota.w - 12 },
  };
}
export function riquadroCarta(b, k) { return { x: F.carte.x0 + k * F.carte.passo, y: F.carte[b].y, w: F.carte.w, h: F.carte.h }; }
/** Tracciato di un vagone dalla sorgente, per lo scambio, fino alla fine del binario scelto. */
export function tracciatoVagone(b) {
  const y0 = F.scambio.y, y1 = F.binario_y[b];
  const p0 = { x: F.sorgente.x + F.sorgente.w + 4, y: y0 }, j = { x: F.scambio.x, y: y0 }, k = { x: F.scambio.x + 70, y: y1 };
  return [{ linea: [p0, j] }, { cubica: [j, { x: j.x + 36, y: y0 }, { x: k.x - 36, y: y1 }, k] }, { linea: [k, { x: F.fine_x - 16, y: y1 }] }];
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: 10, y: 22, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  kit.aCapoPx(E.sorgente, PX.nome, F.sorgente.w - 16, { grassetto: true }).forEach((r, i) => out.push({ id: `sorgente_${i}`, x: F.sorgente.x + 8, y: F.sorgente.y + 22 + i * 19, anchor: "start", testo: r, px: PX.nome, grassetto: true, riquadro: box(F.sorgente) }));
  out.push({ id: "binario_stabile", x: F.scambio.x + 80, y: F.binario_y.stabile + 24, anchor: "start", testo: riempi(E.nome_stabile, { versione: sc.versioni.stabile }), px: PX.nome, grassetto: true });
  out.push({ id: "binario_candidata", x: F.scambio.x + 80, y: F.binario_y.candidata - 12, anchor: "start", testo: riempi(E.nome_candidata, { versione: sc.versioni.candidata }), px: PX.nome, grassetto: true });
  out.push({ id: "quota", x: F.quota.x + 6, y: F.quota.y + 17, anchor: "start", testo: E.quota, px: PX.testo, riquadro: box(F.quota) });
  out.push({ id: "canarino", x: F.canarino.cx - 18, y: F.canarino.cy + 5, anchor: "end", testo: E.canarino, px: PX.testo, grassetto: true });
  for (const b of BINARI) METRICHE.forEach((m, k) => { const r = riquadroCarta(b, k); out.push({ id: `carta_${b}_${m}`, x: r.x + 8, y: r.y + 18, anchor: "start", testo: E[`metrica_${m}`], px: PX.testo, riquadro: box(r) }); });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Testo del numero di una carta (formato dallo scenario). */
export function formattaMetrica(sc, m, v) { return riempi(sc.etichette[`formato_${m}`], { v: String(v).replace(".", sc.etichette.separatore_decimale) }); }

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
  for (const l of sc.lead) C(l.colore);

  const s = { passo: "quota", quota: sc.gradini[0], assegnazione: "per_lead", criteri: true, stabile: "precedente", fase: "sana", scelte: {}, verificato: false };
  let diario = [];
  let ultimo = null;
  let primo = null;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' mostrate, una per ogni comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non rimette a posto lo stato
  let salvaDecidi = null; // stato dello studente mentre il «Decidi tu» mostra una situazione (torna com'era alla fine)

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segQuota = segmentato(E.cmd_quota, sc.gradini, (v) => riempi(E.formato_quota, { v }), (v) => leva(v));
  const segAss = segmentato(E.cmd_assegnazione, ["per_lead", "casuale"], (v) => E[`assegnazione_${v}`], (v) => { s.assegnazione = v; disegnaFermo(); });
  const segStab = segmentato(E.cmd_stabile, ["precedente", "uguale"], (v) => (v === "uguale" ? riempi(E.stabile_uguale, { versione: sc.versioni.candidata }) : sc.versioni.stabile), (v) => { s.stabile = v; disegnaFermo(); });
  const inCriteri = interruttore(E.cmd_criteri, (v) => { s.criteri = v; disegnaFermo(); });
  const gruppi = {
    quota: h("div", { class: "sc-gruppo" }, segQuota.nodo, btn(riempi(E.cmd_flusso, { n: sc.lead.length }), () => flusso(), true)),
    assegnazione: h("div", { class: "sc-gruppo" }, segAss.nodo, btn(riempi(E.cmd_segui, { nome: E.lead_seguito, n: sc.passaggi_seguiti }), () => segui(), true)),
    arresto: h("div", { class: "sc-gruppo" }, inCriteri.nodo, btn(E.cmd_canarino, () => canarino(), true)),
    indietro: h("div", { class: "sc-gruppo" }, segStab.nodo, btn(E.cmd_indietro, () => indietro(), true)),
    decidi: h("div", { class: "sc-gruppo" }),
  };
  const tendine = {};
  sc.cruscotti.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...RISPOSTE.map((x) => h("option", { value: x }, E[`risposta_${x}`])));
    tendine[c.id] = sel;
    gruppi.decidi.append(h("label", { class: "sc-scelta" }, h("span", {}, riempi(T.caso, { n: i + 1, testo: riempi(T.cruscotto, cruscottoValori(c)) })), sel));
  });
  const btnControlla = btn(E.controlla, () => controlla(), true);
  gruppi.decidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), h("p", { class: "sc-nota" }, E.cmd_apri), ...Object.values(gruppi));
  function cruscottoValori(c) { return { gradino: c.gradino, richieste: c.richieste, errori: formattaMetrica(sc, "errori", c.errori), costo: formattaMetrica(sc, "costo", c.costo), passi: formattaMetrica(sc, "passi", c.passi) }; }

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (id, extra = {}) => geo.filter((e) => new RegExp(`^${id}(_\\d+)?$`).test(e.id)).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo));
  const V = { carte: {}, binari: {} };
  V.titolo = s_("g", {}, ...et("titolo", { fill: C("tenue") }));
  const so = F.sorgente;
  V.sorgente = s_("g", {}, s_("rect", { x: so.x, y: so.y, width: so.w, height: so.h, rx: 12, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }), ...et("sorgente", { fill: C("dato", "testo") }));
  // binari
  V.gBinari = s_("g", {});
  for (const b of BINARI) {
    const tr = kit.tracciato(tracciatoVagone(b));
    const ruolo = b === "stabile" ? "neutro" : "agente";
    const via = s_("path", { d: tr.d, fill: "none", stroke: C(ruolo), "stroke-width": 6, "stroke-linecap": "round", opacity: 0.55 });
    V.gBinari.append(via);
    V.binari[b] = { via, tr };
  }
  V.gBinari.append(...et("binario_stabile", { fill: C("neutro", "testo") }), ...et("binario_candidata", { fill: C("agente", "testo") }));
  // leva dello scambio e quota
  V.leva = s_("line", { x1: F.scambio.x, y1: F.scambio.y, x2: F.scambio.x + 24, y2: F.scambio.y, stroke: C("azione", "testo"), "stroke-width": 6, "stroke-linecap": "round" });
  V.leva.style.setProperty("transform-box", "view-box");
  V.leva.style.setProperty("transform-origin", `${F.scambio.x}px ${F.scambio.y}px`);
  const qb = F.quota;
  V.quotaNumero = tx({ x: qb.x + 6, y: qb.y + 44, "font-size": PX.numero, "font-weight": 800, fill: C("azione", "testo") }, " ");
  V.gQuota = s_("g", {}, s_("rect", { x: qb.x, y: qb.y, width: qb.w, height: qb.h, rx: 10, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 }), ...et("quota", { fill: C("azione", "testo") }), V.quotaNumero,
    V.leva, s_("circle", { cx: F.scambio.x, cy: F.scambio.y, r: 6, fill: C("azione", "testo") }));
  // carte dei contatori
  for (const b of BINARI) {
    V.carte[b] = METRICHE.map((m, k) => {
      const r = riquadroCarta(b, k);
      const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
      const num = tx({ x: r.x + 8, y: r.y + 42, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, " ");
      const barra = s_("rect", { x: r.x + 8, y: r.y + 48, width: r.w - 16, height: 5, rx: 2.5, fill: C("neutro", "chiaro") });
      const pieno = s_("rect", { x: r.x + 8, y: r.y + 48, width: 0, height: 5, rx: 2.5, fill: C(b === "stabile" ? "neutro" : "agente") });
      const g = s_("g", {}, fondo, ...et(`carta_${b}_${m}`, { fill: C("tenue") }), num, barra, pieno);
      let tacca = null;
      if (b === "candidata") { tacca = s_("line", { x1: 0, x2: 0, y1: r.y + 44, y2: r.y + 57, stroke: C("errore", "testo"), "stroke-width": 2.5 }); g.append(tacca); }
      return { g, fondo, num, pieno, tacca, r, m, valore: null };
    });
  }
  V.gCarte = { stabile: s_("g", {}, ...V.carte.stabile.map((c) => c.g)), candidata: s_("g", {}, ...V.carte.candidata.map((c) => c.g)) };
  // canarino e STOP
  const cn = F.canarino;
  V.uccello = s_("circle", { cx: cn.cx, cy: cn.cy, r: 11, fill: C("ok") });
  V.becco = s_("path", { d: `M${cn.cx + 10},${cn.cy - 2} L${cn.cx + 18},${cn.cy + 1} L${cn.cx + 10},${cn.cy + 4} Z`, fill: C("azione", "testo") });
  V.gCanarino = s_("g", {}, V.uccello, V.becco, s_("circle", { cx: cn.cx + 4, cy: cn.cy - 3, r: 2, fill: C("inchiostro") }), ...et("canarino", { fill: C("tenue") }));
  const sp = F.stop;
  V.stop = s_("g", { opacity: 0 }, s_("rect", { x: sp.x, y: sp.y, width: sp.w, height: sp.h, rx: 6, fill: C("errore", "testo") }),
    tx({ x: sp.x + sp.w / 2, y: sp.y + 20, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("carta") }, E.stop));
  // pannello rilascio.json e banda
  const pn = F.pannello;
  V.righe = s_("g", {});
  V.gPannello = s_("g", {}, s_("rect", { class: "ka-bordo-fuoco", x: pn.x, y: pn.y, width: pn.w, height: pn.h, rx: 10, fill: C("inchiostro") }), V.righe);
  R.cliccabile(V.gPannello, E.apri_rilascio, () => apriRilascio());
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.gBanda = s_("g", {}, V.bandaFondo, V.bandaTesto);
  V.vagoni = s_("g", {});
  cam.append(V.titolo, V.gBinari, V.sorgente, V.gCarte.stabile, V.gCarte.candidata, V.gQuota, V.gCanarino, V.stop, V.gPannello, V.gBanda, V.vagoni);
  const blocchi = { binari: V.gBinari, sorgente: V.sorgente, stabile: V.gCarte.stabile, candidata: V.gCarte.candidata, quota: V.gQuota, canarino: V.gCanarino, pannello: V.gPannello };
  const FUOCO = {
    quota: ["binari", "sorgente", "quota", "pannello"],
    assegnazione: ["binari", "sorgente", "quota", "pannello"],
    arresto: ["binari", "stabile", "candidata", "canarino", "quota"],
    indietro: ["binari", "candidata", "stabile", "quota", "pannello", "canarino"],
    decidi: ["candidata", "quota", "canarino"],
  };

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const angolo = (q) => -45 + (90 * q) / 100; // 0% punta alla stabile (su), 100% alla candidata (giu')
  function scriviQuota(q) { V.quotaNumero.textContent = riempi(E.formato_quota, { v: q }); V.leva.style.setProperty("rotate", `${angolo(q)}deg`); }
  function scriviRighe(quota, evidenzia) {
    const L = limiti().pannello;
    V.righe.replaceChildren(...righeRilascio(sc, s, quota).map((r, k) => {
      const t = tx({ class: "ka-mono", x: F.pannello.x + 12, y: F.pannello.y + 19 + k * 18, "font-size": L.px, "font-weight": k === 1 && evidenzia ? 800 : 500, fill: k === 1 && evidenzia ? C("azione", "chiaro") : C("linea", "chiaro"), style: { whiteSpace: "pre" } }, r);
      return t;
    }));
  }
  function scriviCarta(c, v, b) {
    c.valore = v;
    c.num.textContent = formattaMetrica(sc, c.m, v);
    const lim = limitiArresto(sc);
    const scala = lim[c.m] * 2;
    c.pieno.setAttribute("width", String(Math.max(0, Math.min(1, v / scala)) * (c.r.w - 16)));
    if (c.tacca) { const x = c.r.x + 8 + 0.5 * (c.r.w - 16); c.tacca.setAttribute("x1", String(x)); c.tacca.setAttribute("x2", String(x)); }
    const oltre = b === "candidata" && v > lim[c.m];
    c.fondo.style.setProperty("stroke", oltre ? C("errore") : C("linea"));
    c.fondo.style.setProperty("stroke-width", oltre ? "3" : "1.5");
    c.num.style.setProperty("fill", oltre ? C("errore", "testo") : C("inchiostro"));
  }
  function scriviCarte(fase) { for (const b of BINARI) { const m = metriche(sc, b, fase); V.carte[b].forEach((c) => scriviCarta(c, m[c.m], b)); } }
  async function contaCarte(b, verso) {
    const lista = V.carte[b];
    const ok = await Promise.all(lista.map((c) => R.contatore(c.num, Math.round((c.valore ?? 0) * 100), Math.round(verso[c.m] * 100), { durata: D.lunga * 2, formatta: (x) => { scriviCarta(c, x / 100, b); return formattaMetrica(sc, c.m, x / 100); } })));
    lista.forEach((c) => scriviCarta(c, verso[c.m], b));
    return ok.every(Boolean);
  }
  function scriviCanarino(rosso) { V.uccello.style.setProperty("fill", C(rosso ? "errore" : "ok")); }
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max, { grassetto: true }).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (righe.length === 1 ? 25 : 16), "font-size": L.px, "font-weight": 700, fill: C(ruolo, "testo") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function fuoco() {
    const si = new Set(FUOCO[s.passo]);
    for (const [k, el] of Object.entries(blocchi)) el.style.setProperty("opacity", si.has(k) ? "1" : String(kit.SCENA.sbiadito));
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "sc-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "sc-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        const tutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!tutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, tutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        v.righe.slice(0, rivelati).forEach((r) => figli.push(h("div", { class: `sc-caso ${r.esito}` }, r.testo)));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E[`attesa_${s.passo}`])));
      figli.push(h("h4", {}, E.diario), h("div", { class: "sc-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.breve)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(h("p", { class: "sc-nota-esempio" }, T.nota_valori));
    figli.push(schedaLegenda(), h("div", { class: "sc-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === String(v))));
    premi(segQuota.g, s.quota); premi(segAss.g, s.assegnazione); premi(segStab.g, s.stabile);
    inCriteri.inp.checked = s.criteri;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.cruscotti.length ? E.rivelate_tutte : E.prossima;
  }
  function disegnaFermo() {
    R.annulla();
    if (primo) { primo.g.remove(); primo = null; }
    cam.style.removeProperty("transform");
    V.vagoni.replaceChildren();
    scriviQuota(s.quota);
    scriviRighe(s.quota, false);
    scriviCarte(s.fase);
    scriviCanarino(s.fase === "ciclo");
    V.stop.style.setProperty("opacity", s.fase === "ciclo" && s.criteri && s.passo === "indietro" ? "1" : "0");
    V.binari.candidata.via.style.setProperty("stroke", C("agente"));
    scriviBanda(E[`banda_${s.passo}`], "neutro");
    fuoco();
    aggiornaComandi();
    disegnaDestra();
  }
  function annota(e) { ultimo = e; diario = [{ breve: e.breve, classe: e.classe }, ...diario].slice(0, 5); scriviBanda(e.breve, e.classe); disegnaDestra(); }

  // ------------------------------------------------ vagoni in viaggio
  function vagone(lead, seguito) {
    const g = s_("g", {});
    g.append(s_("rect", { x: -F.vagone.w / 2, y: -F.vagone.h / 2, width: F.vagone.w, height: F.vagone.h, rx: 4, fill: C(seguito ? "agente" : lead.colore), stroke: C("carta"), "stroke-width": 1.5 }));
    if (seguito) g.append(tx({ x: 0, y: -14, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, E.lead_seguito_breve));
    R.posiziona(g, kit.tracciato(tracciatoVagone("stabile")).inizio);
    V.vagoni.append(g);
    return g;
  }
  function corsaVagone(g, b, ritardo, durata) {
    const tr = V.binari[b].tr;
    return R.anima(g, kit.fotogrammiViaggio(tr), { durata: durata ?? kit.durataViaggio(tr.lunghezza), ritardo, curva: kit.CURVE.lineare });
  }
  async function treno(lista, opz = {}) {
    // i vagoni partono uno dopo l'altro; lo scambio si accende quando ne devia uno sulla candidata
    const flussi = BINARI.map((b) => R.nastro(V.binari[b].via, { tratteggio: [10, 8] }));
    const corse = lista.map(({ lead, b }, i) => {
      const g = vagone(lead, opz.seguito);
      return corsaVagone(g, b, i * (opz.passo ?? D.breve * 1.3), opz.durata).then((ok) => { if (ok && !opz.resta) g.remove(); return ok; });
    });
    const ok = await Promise.all(corse);
    flussi.forEach((f) => f.ferma());
    return ok.every(Boolean);
  }
  async function leva(q, annotare = true) {
    R.annulla();
    const da = s.quota;
    s.quota = q;
    aggiornaComandi();
    scriviRighe(da, true);
    const ok = await Promise.all([
      R.anima(V.leva, [{ rotate: `${angolo(da)}deg` }, { rotate: `${angolo(q)}deg` }], { durata: D.lunga, curva: kit.CURVE.rimbalzo }),
      R.contatore(V.quotaNumero, da, q, { durata: D.lunga, formatta: (x) => riempi(E.formato_quota, { v: x }) }),
    ]);
    scriviQuota(q);
    scriviRighe(q, true);
    if (annotare && ok.every(Boolean)) scriviBanda(riempi(T.banda_quota, { quota: q }), "neutro");
    return ok.every(Boolean);
  }
  async function flusso() {
    disegnaFermo();
    const lista = sc.lead.map((lead) => ({ lead, b: binario(sc, s, lead.id) }));
    if (!(await treno(lista))) return;
    annota(esito(sc, s, "flusso"));
  }
  async function segui() {
    disegnaFermo();
    const lead = sc.lead.find((l) => l.id === sc.lead_seguito);
    if (!lead) throw new Error(`lead seguito sconosciuto: ${sc.lead_seguito}`);
    // la telecamera stringe sullo scambio e segue Elena per tre passaggi
    if (!(await R.camera(cam, { x: 4, y: 90, w: 420, h: 200 }, F.vb))) return;
    for (let k = 0; k < sc.passaggi_seguiti; k++) {
      scriviBanda(riempi(T.banda_passaggio, { n: k + 1, totale: sc.passaggi_seguiti, nome: E.lead_seguito }), "neutro");
      if (!(await treno([{ lead, b: binario(sc, s, lead.id, k) }], { seguito: true, durata: D.viaggio * 2 }))) return;
    }
    if (!(await R.camera(cam, null, F.vb))) return;
    annota(esito(sc, s, "segui"));
  }
  async function canarino() {
    s.fase = "sana";
    disegnaFermo();
    const lista = sc.lead.map((lead) => ({ lead, b: binario(sc, { ...s, quota: sc.quota_canarino }, lead.id) }));
    await leva(sc.quota_canarino, false);
    // prima meta': tutto sano
    if (!(await treno(lista.slice(0, lista.length / 2)))) return;
    // poi la candidata comincia a girare a vuoto: i contatori salgono oltre la linea
    const corse = treno(lista.slice(lista.length / 2), { passo: D.breve * 2 });
    if (!(await contaCarte("candidata", metriche(sc, "candidata", "ciclo")))) return;
    s.fase = "ciclo";
    await R.trasforma(V.uccello, { fill: C("errore") }, { durata: D.media });
    R.pulsa(V.gCanarino, { scala: 1.3 });
    if (s.criteri) {
      // criterio superato: lo scambio si ferma, compare lo STOP
      R.annulla();
      V.vagoni.replaceChildren();
      scriviCarte("ciclo");
      scriviCanarino(true);
      V.stop.style.setProperty("opacity", "1");
      await R.anima(V.stop, [{ opacity: 0, scale: "0.6" }, { opacity: 1, scale: "1" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
    } else if (!(await corse)) return;
    annota(esito(sc, s, "canarino"));
  }
  async function indietro() {
    disegnaFermo();
    scriviBanda(riempi(T.banda_riscrivo, { quota: s.quota }), "neutro");
    // la riga di rilascio.json si riscrive: quota a 0; la leva torna tutta sulla stabile
    if (!(await R.pulsa(V.gPannello, { scala: 1.03 }))) return;
    if (!(await leva(0, false))) return;
    V.stop.style.setProperty("opacity", "0");
    const uguale = s.stabile === "uguale";
    const lista = sc.lead.slice(0, sc.lead.length / 2).map((lead) => ({ lead, b: "stabile" }));
    if (!(await treno(lista))) return;
    if (uguale) {
      // la «stabile» e' la stessa candidata: i suoi contatori diventano rossi come quelli di prima
      if (!(await contaCarte("stabile", metriche(sc, "candidata", "ciclo")))) return;
      V.carte.stabile.forEach((c) => { c.fondo.style.setProperty("stroke", C("errore")); c.num.style.setProperty("fill", C("errore", "testo")); });
    } else {
      await R.trasforma(V.uccello, { fill: C("neutro") }, { durata: D.media });
    }
    annota(esito(sc, s, "indietro"));
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» mostra la prima situazione e la sua spiegazione, ogni pressione
   * dopo («Mostra la prossima») la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo fra
   * una situazione e l'altra. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si
   * ripete alla pressione dopo.
   */
  async function controlla() {
    if (s.passo !== "decidi") return false;
    if (s.verificato && rivelati >= sc.cruscotti.length) return true;
    if (!s.verificato) { s.verificato = true; rivelati = 0; }
    const i = rivelati;
    const mio = ++giroDecidi;
    disegnaFermo();
    const c = sc.cruscotti[i];
    // la lancetta va al gradino del cruscotto, i contatori contano, il canarino dice verde o rosso, la lancetta va dove
    // porta la decisione giusta; la quota dello studente torna com'era alla fine
    if (salvaDecidi === null) salvaDecidi = { quota: s.quota };
    scriviBanda(riempi(T.caso, { n: i + 1, testo: riempi(T.cruscotto, cruscottoValori(c)) }), "neutro");
    let ok = (await leva(c.gradino, false)) && (await contaCarte("candidata", c));
    if (ok) {
      const rosso = superati(sc, c).length > 0;
      ok = await R.trasforma(V.uccello, { fill: C(rosso ? "errore" : "ok") }, { durata: D.media });
    }
    if (ok) {
      const dopo = c.giusta === "tornare" ? 0 : c.giusta === "salire" ? sc.gradini[Math.min(sc.gradini.length - 1, sc.gradini.indexOf(c.gradino) + 1)] : c.gradino;
      ok = dopo === c.gradino ? await R.pulsa(V.gQuota, { scala: 1.08 }) : await leva(dopo, false);
    }
    if (mio !== giroDecidi) return false;
    Object.assign(s, salvaDecidi);
    salvaDecidi = null;
    if (!ok) return false;
    rivelati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    const v = verifica(sc, s);
    if (rivelati >= v.totali) scriviBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
    return true;
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    if (salvaDecidi) { Object.assign(s, salvaDecidi); salvaDecidi = null; }
    s.scelte = scelte;
    s.verificato = false;
    rivelati = 0;
    giroDecidi += 1;
    aggiornaComandi();
    disegnaDestra();
  }
  function apriRilascio() {
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const a = { x: 24, y: 24, w: F.vb.w - 48, h: F.vb.h - 48 };
    const righe = righeFileRilascio(sc, s);
    primo = R.primoPiano(S.sopra, {
      da: { x: F.pannello.x, y: F.pannello.y, w: F.pannello.w, h: F.pannello.h }, a, ruolo: "azione", sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 30, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C("azione", "testo") }, E.file_rilascio));
        righe.forEach((r, k) => g.append(tx({ class: "ka-mono", x: box.x + 20, y: box.y + 56 + k * 18, "font-size": PX.mono, fill: C("inchiostro"), style: { whiteSpace: "pre" } }, r)));
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 12, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriRilascio());
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!(nuovo.quota === 0 || sc.gradini.includes(nuovo.quota))) throw new Error(`stato_animazione: quota ${nuovo.quota} non fra i gradini`);
    if (!["per_lead", "casuale"].includes(nuovo.assegnazione)) throw new Error(`stato_animazione: assegnazione «${nuovo.assegnazione}»`);
    if (!["precedente", "uguale"].includes(nuovo.stabile)) throw new Error(`stato_animazione: stabile «${nuovo.stabile}»`);
    if (!["sana", "ciclo"].includes(nuovo.fase)) throw new Error(`stato_animazione: fase «${nuovo.fase}»`);
    for (const k of ["criteri", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.cruscotti.some((c) => c.id === id)) throw new Error(`stato_animazione: cruscotto sconosciuto «${id}»`);
      if (!RISPOSTE.includes(v)) throw new Error(`stato_animazione: risposta sconosciuta «${v}»`);
    }
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.cruscotti.length : 0;
    giroDecidi += 1;
    salvaDecidi = null;
    diario = [];
    ultimo = null;
    disegnaFermo();
    // ingresso: qualche vagone attraversa lo scambio secondo la quota del passo
    if (s.passo !== "decidi") treno(sc.lead.slice(0, 6).map((lead) => ({ lead, b: binario(sc, s, lead.id) })));
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => rivelati, stato: s, regia: R, flusso, segui, canarino, indietro, controlla, leva },
  };
}
