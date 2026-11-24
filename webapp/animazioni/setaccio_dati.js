// Lezione interattiva "Maschera, pseudonimo, scadenza dei log" (PO9.4, approfondimento D di O9; componente
// setaccio_dati), scritta con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Il
// contatto di Marco Ruggeri (inventato, gli stessi dati del nucleo) si apre nei suoi campi; il filtro dei campi lascia
// passare verso l'agente solo i campi del compito scelto (gli altri tornano indietro e si spengono). Sotto, le righe del
// log e dei passi salvati cambiano dal vivo: maschera, pseudonimo, elimina; il confronto «stessa persona?» collega le
// due richieste con lo pseudonimo e si spezza con la maschera; il limite dei giorni fa sbiadire le righe vecchie. Poi
// le sei copie: si cancellano quelle scelte e la ricerca della prova di cancellazione accende in rosso le copie
// dimenticate, mentre il contatore «copie residue» conta. «Decidi tu»: ogni pressione di «Controlla» / «Mostra la
// prossima» prova una squadra (mai a tempo). La finestra 4 mostra sempre la legenda. Testi e dati dallo scenario.

const COMPONENTE = "setaccio_dati";
const SCENE = ["setaccio", "oscura", "conserva", "cancella", "trova"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26 };
/** Gruppi di comandi visibili in ogni passo (finestra 3): solo quelli utili al passo corrente. */
export const GRUPPI = {
  setaccio: ["compito"],
  oscura: ["strategie"],
  conserva: ["conservazione"],
  cancella: ["cancella"],
  trova: ["trova"],
};

const STILE = `
.lz-${COMPONENTE} .ka-svg text { font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0; }
.lz-${COMPONENTE} .sd-gruppo { margin-bottom: 10px; }
.lz-${COMPONENTE} .sd-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .sd-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .sd-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .sd-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .sd-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .sd-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .sd-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .sd-nota { margin: 8px 0; font-size: 14px; padding: 6px 8px; border-left: 4px solid var(--ka-identita-1); background: var(--ka-identita-1-chiaro); border-radius: 0 8px 8px 0; }
.lz-${COMPONENTE} .sd-verdetti { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .sd-verdetti div { font-size: 14px; padding: 6px 8px; border-radius: 8px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); }
.lz-${COMPONENTE} .sd-verdetti .giusto { border-left-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .sd-verdetti .sbagliato, .lz-${COMPONENTE} .sd-verdetti .vuoto { border-left-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .sd-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .sd-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .sd-voce { margin: 3px 0; }
.lz-${COMPONENTE} .sd-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .sd-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .sd-esercizio { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-3); background: var(--ka-identita-3-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .segmentato button { font-size: 13px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const compito = (sc, id) => { const c = sc.compiti.find((x) => x.id === id); if (!c) throw new Error(`compito sconosciuto: ${id}`); return c; };
const campo = (sc, id) => { const c = sc.campi.find((x) => x.id === id); if (!c) throw new Error(`campo sconosciuto: ${id}`); return c; };
const copia = (sc, id) => { const c = sc.copie.find((x) => x.id === id); if (!c) throw new Error(`copia sconosciuta: ${id}`); return c; };

/** Campi che passano il filtro dei campi per il compito scelto. */
export function campiPassati(sc, s) { return compito(sc, s.compito).campi; }
/** Valore di un campo nel log, secondo la strategia: null se il campo non c'è (filtro dei campi o «elimina»). */
export function valoreRegistrato(sc, s, id) {
  if (!campiPassati(sc, s).includes(id)) return null;
  const c = campo(sc, id);
  const st = sc.campi_oscurabili.includes(id) ? s.strategie[id] : "nessuna";
  if (st === "elimina") return null;
  if (st === "maschera") return { testo: sc.maschere[id], chiaro: false };
  if (st === "pseudonimo") return { testo: sc.pseudonimo, chiaro: false };
  return { testo: c.valore, chiaro: c.personale };
}
/** Una riga di log o dei passi salvati: testo, quanti dati personali leggibili, e se è scaduta. */
export function riga(sc, s, r) {
  const parti = [];
  let chiari = 0;
  for (const p of r.parti) {
    if (p.testo) { parti.push(p.testo); continue; }
    const v = valoreRegistrato(sc, s, p.campo);
    if (!v) continue;
    parti.push(`${p.chiave}=${v.testo}`);
    if (v.chiaro) chiari += 1;
  }
  return { id: r.id, tipo: r.tipo, testo: parti.join(" "), chiari, scaduta: r.eta > s.conservazione, eta: r.eta };
}
export function righe(sc, s) { return sc.righe.map((r) => riga(sc, s, r)); }
/** Il confronto «stessa persona?»: dipende da come compare l'email nelle due righe dei passi salvati. */
export function lente(sc, s) {
  const v = valoreRegistrato(sc, s, "email");
  if (!v) return { caso: "elimina", collega: false };
  const st = s.strategie.email;
  if (st === "maschera") return { caso: "maschera", collega: false };
  if (st === "pseudonimo") return { caso: "pseudonimo", collega: true };
  return { caso: "chiaro", collega: true };
}
export function esitoSetaccio(sc, s) {
  const T = sc.testi;
  const passati = campiPassati(sc, s);
  const totale = sc.campi.length, n = passati.length;
  const nome = compito(sc, s.compito).nome;
  const elenco = passati.map((id) => campo(sc, id).nome).join(", ");
  const testo = n === totale ? riempi(T.esito_setaccio_tutti, { totale }) : riempi(n === 1 ? T.esito_setaccio_1 : T.esito_setaccio_n, { compito: nome, n, totale, elenco });
  return { n, totale, testo, classe: n === totale ? "male" : "ok" };
}
export function esitoOscura(sc, s) {
  const T = sc.testi;
  const n = righe(sc, s).filter((r) => !r.scaduta).reduce((a, r) => a + r.chiari, 0);
  const l = lente(sc, s);
  const testo = `${n === 0 ? T.esito_oscura_0 : riempi(n === 1 ? T.esito_oscura_1 : T.esito_oscura_n, { n })} ${T[`lente_${l.caso}`]}`;
  return { n, lente: l, testo, classe: n === 0 && l.collega ? "ok" : n === 0 ? "avviso" : "male" };
}
export function esitoConserva(sc, s) {
  const T = sc.testi;
  const rr = righe(sc, s);
  const n = rr.filter((r) => !r.scaduta).length;
  const testo = riempi(n === rr.length ? T.esito_conserva_tutte : T.esito_conserva, { giorni: s.conservazione, n, totale: rr.length });
  return { n, totale: rr.length, testo, classe: n === rr.length ? "male" : "ok" };
}
export function esitoCancella(sc, s, cancellate = s.cancellate) {
  const T = sc.testi;
  const residue = sc.copie.filter((c) => !cancellate.includes(c.id));
  const n = residue.length;
  const elenco = residue.map((c) => c.nome).join(", ");
  const testo = n === 0 ? T.esito_cancella_0 : riempi(n === 1 ? T.esito_cancella_1 : T.esito_cancella_n, { n, elenco });
  return { n, residue: residue.map((c) => c.id), testo, classe: n === 0 ? "ok" : "male" };
}
/** Riscontro di «Trova la copia dimenticata». */
export function verifica(sc, s) {
  const T = sc.testi;
  const righeV = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: copia(sc, c.migliore).nome, spiega: c.spiega }) };
  });
  const giuste = righeV.filter((r) => r.esito === "giusto").length;
  return { righe: righeV, giuste, totali: righeV.length, sintesi: riempi(T.ver_sintesi, { giuste, totali: righeV.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

/** Una sola composizione 600x416: regge tutte le zone misurate della finestra 2 con testo >= 13 px (prove). */
export const VIEWBOX = { w: 600, h: 416 };
export const G = {
  titolo: { x: 12, y: 28 },
  cont: { num: 430, etich: 486 },
  cont_y: 38,
  scheda: { x: 16, y: 48, w: 228, h: 152 },
  chip: { x: [26, 128], y0: 100, passo: 24, w: 96, h: 20 },
  setaccio: { x: 256, y: 52, w: 20, h: 148, etich_y: 214 },
  agente: { x: 288, y: 48, w: 296, h: 152 },
  sposta: 276,
  pannello: { x: 8, y: 222, w: 584, h: 186, titolo_y: 242 },
  righe_y: [268, 294, 320, 352, 378],
  tag: { x: 24, w: 70 },
  testo_x: 104,
  eta_x: 576,
  lente_x: 98,
  mappa: { x0: 24, y0: 254, w: 176, h: 64, dx: 188, dy: 76 },
};
export function riquadroChip(i, inAgente = false) {
  const c = G.chip;
  return { x: c.x[i % 2] + (inAgente ? G.sposta : 0), y: c.y0 + Math.floor(i / 2) * c.passo, w: c.w, h: c.h };
}
export function riquadroCopia(i) {
  const m = G.mappa;
  return { x: m.x0 + (i % 3) * m.dx, y: m.y0 + Math.floor(i / 3) * m.dy, w: m.w, h: m.h };
}
/** Viaggio di un campo: dalla scheda al setaccio e poi all'agente (passa) o di nuovo alla scheda (rimbalza). */
export function viaggioCampo(i) {
  const a = riquadroChip(i), b = riquadroChip(i, true);
  const p0 = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const s = { x: G.setaccio.x + G.setaccio.w / 2, y: p0.y };
  const p1 = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  return { verso_setaccio: [{ linea: [p0, s] }], completo: [{ linea: [p0, s] }, { linea: [s, p1] }], p0, p1 };
}
export const maxRiga = () => G.eta_x - 44 - G.testo_x;
/** Etichette fisse della scena (per il disegno e per le prove di bordi e sovrapposizioni). */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  out.push({ id: "titolo", x: G.titolo.x, y: G.titolo.y, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  for (const k of ["cont_setaccio", "cont_oscura", "cont_conserva", "cont_cancella"]) kit.aCapoPx(E[k], PX.testo, VIEWBOX.w - 8 - G.cont.etich).forEach((r, j) => out.push({ id: `${k}_${j}`, x: G.cont.etich, y: 22 + j * 18, anchor: "start", testo: r, px: PX.testo, alternativa: k }));
  const sh = G.scheda, ag = G.agente;
  const rs = { x0: sh.x, x1: sh.x + sh.w, y0: sh.y, y1: sh.y + sh.h }, ra = { x0: ag.x, x1: ag.x + ag.w, y0: ag.y, y1: ag.y + ag.h };
  out.push({ id: "persona", x: sh.x + 12, y: sh.y + 22, anchor: "start", testo: sc.persona.nome, px: PX.nome, grassetto: true, riquadro: rs });
  out.push({ id: "persona_sotto", x: sh.x + 12, y: sh.y + 40, anchor: "start", testo: sc.persona.sotto, px: PX.testo, riquadro: rs });
  out.push({ id: "setaccio", x: G.setaccio.x + G.setaccio.w / 2, y: G.setaccio.etich_y, anchor: "middle", testo: E.setaccio, px: PX.testo, grassetto: true });
  out.push({ id: "agente", x: ag.x + 16, y: ag.y + 22, anchor: "start", testo: E.agente, px: PX.nome, grassetto: true, riquadro: ra });
  return out;
}
/** Testi dinamici con lo spazio che hanno: le prove controllano che ci stiano. */
export function spaziTesti(sc, kit) {
  const E = sc.etichette;
  const out = [];
  for (const c of sc.campi) out.push({ testo: c.nome, px: PX.testo, max: G.chip.w - 16, righe: 1 });
  for (const c of sc.compiti) out.push({ testo: riempi(E.compito_di, { compito: c.nome }), px: PX.testo, max: G.agente.w - 32, righe: 1 });
  // ogni riga, con ogni compito e ogni strategia
  for (const cp of sc.compiti) for (const st of sc.strategie) {
    const s = { compito: cp.id, strategie: Object.fromEntries(sc.campi_oscurabili.map((k) => [k, st])), conservazione: Math.max(...sc.opzioni_conservazione) };
    for (const r of righe(sc, s)) out.push({ testo: r.testo, px: PX.testo, max: maxRiga(), righe: 1, mono: true });
  }
  for (const r of sc.righe) out.push({ testo: riempi(E.eta, { n: r.eta }), px: PX.testo, max: 40, righe: 1, mono: true });
  out.push({ testo: E.scaduta, px: PX.testo, max: 120, righe: 1, grassetto: true });
  for (const k of ["tag_log", "tag_traccia"]) out.push({ testo: E[k], px: PX.testo, max: G.tag.w - 12, righe: 1, grassetto: true });
  for (const k of ["lente_si", "lente_no"]) out.push({ testo: `${E.lente} ${E[k]}`, px: PX.testo, max: G.pannello.w - 32 - 200, righe: 1, grassetto: true });
  for (const k of ["registro_titolo", "mappa_titolo"]) out.push({ testo: E[k], px: PX.testo, max: 200, righe: 1, grassetto: true });
  for (const c of sc.copie) out.push({ testo: c.nome, px: PX.testo, max: G.mappa.w - 24, righe: 1, grassetto: true });
  for (const k of ["segno_persona", "cancellato", "trovato"]) out.push({ testo: E[k], px: PX.testo, max: G.mappa.w - 36 - 12, righe: 1, grassetto: true });
  for (let n = 0; n <= sc.campi.length; n++) out.push({ testo: `${n}/${sc.campi.length}`, px: PX.numero, max: G.cont.etich - G.cont.num - 6, righe: 1, grassetto: true });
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
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C, D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { scena: "setaccio", compito: sc.compiti[0].id, strategie: Object.fromEntries(sc.campi_oscurabili.map((k) => [k, "nessuna"])), conservazione: Math.max(...sc.opzioni_conservazione), cancellate: [], scelte: {}, verificato: false };
  let diario = [];
  let esito = null;
  let mostrati = 0; // «Decidi tu»: squadre gia' provate, una per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, ...figli) => (gruppi[id] = h("div", { class: "sd-gruppo", "data-gruppo": id }, ...figli));
  const segmentato = (valori, testo, su, verticale) => h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group" },
    ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, testo(v))));
  const btn = (testo, su) => h("button", { class: "btn btn-primario", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: su }, testo);
  const segCompito = segmentato(sc.compiti.map((c) => c.id), (v) => compito(sc, v).nome, (v) => cambiaCompito(v), true);
  const segStrategie = Object.fromEntries(sc.campi_oscurabili.map((k) => [k, segmentato(sc.strategie, (v) => E[`s_${v}`], (v) => cambiaStrategia(k, v))]));
  const segCons = segmentato(sc.opzioni_conservazione, (v) => String(v), (v) => cambiaConservazione(v));
  const inCopie = Object.fromEntries(sc.copie.map((c) => {
    const inp = h("input", { type: "checkbox", "aria-label": c.nome, onchange: (e) => cambiaCancellate(c.id, e.target.checked) });
    return [c.id, { nodo: h("label", { class: "interruttore" }, h("span", {}, c.nome), inp), inp }];
  }));
  const tendine = {};
  const zonaTrova = sc.casi.map((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.squadra, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.copie.map((x) => h("option", { value: x.id }, x.nome)));
    tendine[c.id] = sel;
    return h("label", { class: "sd-scelta" }, h("span", {}, `${riempi(E.squadra, { n: i + 1 })}: ${c.testo}`), sel);
  });
  const btnControlla = btn(E.controlla, () => controlla());
  comandi.append(h("h3", {}, E.titolo_comandi),
    gruppo("compito", h("h4", {}, E.compito), segCompito),
    gruppo("strategie", ...sc.campi_oscurabili.flatMap((k) => [h("h4", {}, riempi(E.strategia_di, { campo: campo(sc, k).nome })), segStrategie[k]])),
    gruppo("conservazione", h("h4", {}, E.conservazione), segCons),
    gruppo("cancella", h("h4", {}, E.da_cancellare), ...sc.copie.map((c) => inCopie[c.id].nodo), btn(E.lancia, () => provaCancellazione())),
    gruppo("trova", ...zonaTrova, btnControlla));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const etich = (id) => geo.filter((e) => e.id === id || e.id.startsWith(`${id}_`));
  const disegnaEtich = (e, colore, peso) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": peso || (e.grassetto ? 800 : 500), fill: colore }, e.testo);

  const gTesta = s_("g", {});
  gTesta.append(...etich("titolo").map((e) => disegnaEtich(e, C("tenue"))));
  const contNum = tx({ x: G.cont.num, y: G.cont_y, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, "–");
  const contEt = {};
  for (const k of ["setaccio", "oscura", "conserva", "cancella"]) { contEt[k] = s_("g", {}); contEt[k].append(...etich(`cont_${k}`).map((e) => disegnaEtich(e, C("tenue"), 600))); gTesta.append(contEt[k]); }
  gTesta.append(contNum);
  const gSu = s_("g", {});
  const sh = G.scheda, ag = G.agente, st = G.setaccio;
  gSu.append(s_("rect", { x: sh.x, y: sh.y, width: sh.w, height: sh.h, rx: 14, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 }),
    ...etich("persona").map((e) => disegnaEtich(e, C("dato", "testo"))), ...etich("persona_sotto").map((e) => disegnaEtich(e, C("tenue"))));
  const boxAgente = s_("rect", { x: ag.x, y: ag.y, width: ag.w, height: ag.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 });
  const testoCompito = tx({ x: ag.x + 16, y: ag.y + 40, "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, " ");
  gSu.append(boxAgente, ...etich("agente").map((e) => disegnaEtich(e, C("agente", "testo"))), testoCompito);
  const rete = s_("g", {});
  rete.append(s_("rect", { x: st.x, y: st.y, width: st.w, height: st.h, rx: 6, fill: C("ragiona", "chiaro"), stroke: C("ragiona"), "stroke-width": 2 }));
  for (let y = st.y + 10; y < st.y + st.h - 4; y += 12) rete.append(s_("line", { x1: st.x + 3, y1: y, x2: st.x + st.w - 3, y2: y, stroke: C("ragiona"), "stroke-width": 1.5, "stroke-dasharray": "3 3" }));
  gSu.append(rete, ...etich("setaccio").map((e) => disegnaEtich(e, C("ragiona", "testo"))));
  const gChip = s_("g", {});
  gSu.append(gChip);
  const pn = G.pannello;
  const gPan = s_("g", {});
  gPan.append(s_("rect", { x: pn.x, y: pn.y, width: pn.w, height: pn.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
  const panTitolo = s_("g", {});
  const panCorpo = s_("g", {});
  gPan.append(panTitolo, panCorpo);
  cam.append(gTesta, gSu, gPan);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  let chips = [];
  function disegnaChip(posati) {
    gChip.replaceChildren();
    const passati = campiPassati(sc, s);
    chips = sc.campi.map((c, i) => {
      const dentro = posati && passati.includes(c.id);
      const b = riquadroChip(i, dentro);
      const g = s_("g", {});
      const fondo = s_("rect", { x: 0, y: 0, width: b.w, height: b.h, rx: 10, fill: C(c.personale ? "caldo" : "dato", "chiaro"), stroke: C(c.personale ? "errore" : "dato"), "stroke-width": 1.5 });
      const t = tx({ x: 8, y: 15, "font-size": PX.testo, "font-weight": 700, fill: C(c.personale ? "errore" : "dato", "testo") }, c.nome);
      g.append(fondo, t);
      R.posiziona(g, { x: b.x, y: b.y });
      if (posati && !dentro) { g.style.setProperty("opacity", "0.4"); fondo.style.setProperty("stroke-dasharray", "4 3"); }
      gChip.append(g);
      return { g, fondo, t, c, i };
    });
  }
  let righeG = [], lenteG = null;
  function disegnaRighe() {
    panTitolo.replaceChildren(tx({ x: pn.x + 16, y: pn.titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.registro_titolo));
    panCorpo.replaceChildren();
    righeG = righe(sc, s).map((r, k) => {
      const y = G.righe_y[k];
      const g = s_("g", {});
      const tag = s_("rect", { x: G.tag.x, y: y - 15, width: G.tag.w, height: 20, rx: 10, fill: C(r.tipo === "log" ? "neutro" : "ragiona", "chiaro") });
      const tagT = tx({ x: G.tag.x + G.tag.w / 2, y: y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C(r.tipo === "log" ? "neutro" : "ragiona", "testo") }, E[r.tipo === "log" ? "tag_log" : "tag_traccia"]);
      const t = tx({ class: "ka-mono", x: G.testo_x, y, "font-size": PX.testo, "font-weight": 500, fill: r.chiari ? C("errore", "testo") : C("inchiostro") }, r.testo);
      const eta = tx({ class: "ka-mono", x: G.eta_x, y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, r.scaduta ? E.scaduta : riempi(E.eta, { n: r.eta }));
      const barra = s_("line", { x1: G.testo_x - 2, y1: y - 5, x2: G.eta_x, y2: y - 5, stroke: C("tenue"), "stroke-width": 1.5, opacity: r.scaduta ? 1 : 0 });
      g.append(tag, tagT, t, eta, barra);
      if (r.scaduta) g.style.setProperty("opacity", "0.3");
      panCorpo.append(g);
      return { g, t, eta, barra, r };
    });
    // lente: collega le due tracce (persona riconoscibile o no)
    const l = lente(sc, s);
    const y1 = G.righe_y[3] - 6, y2 = G.righe_y[4] - 6;
    const filo = s_("line", { x1: G.lente_x, y1, x2: G.lente_x, y2, stroke: C(l.collega ? (l.caso === "pseudonimo" ? "ok" : "avviso") : "errore"), "stroke-width": 3, "stroke-dasharray": l.collega ? "none" : "4 6" });
    const etL = tx({ x: pn.x + pn.w - 16, y: pn.titolo_y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C(l.collega ? (l.caso === "pseudonimo" ? "ok" : "avviso") : "errore", "testo") }, `${E.lente} ${l.collega ? E.lente_si : E.lente_no}`);
    panCorpo.append(filo, etL);
    lenteG = { filo, etL };
  }
  async function aggiornaRighe() {
    const nuove = righe(sc, s);
    const fasi = [];
    righeG.forEach((x, k) => {
      const r = nuove[k];
      if (x.t.textContent !== r.testo) {
        fasi.push((async () => {
          if (!(await R.anima(x.t, [{ opacity: 1 }, { opacity: 0 }], { durata: D.breve }))) return false;
          x.t.textContent = r.testo;
          x.t.style.setProperty("fill", r.chiari ? C("errore", "testo") : C("inchiostro"));
          return R.anima(x.t, [{ opacity: 0, translate: "-6px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
        })());
      }
      if (x.r.scaduta !== r.scaduta) {
        x.eta.textContent = r.scaduta ? E.scaduta : riempi(E.eta, { n: r.eta });
        fasi.push(R.anima(x.g, [{ opacity: r.scaduta ? 0.3 : 1 }], { durata: D.lunga }));
        fasi.push(R.anima(x.barra, [{ opacity: r.scaduta ? 1 : 0 }], { durata: D.media }));
        if (r.scaduta) fasi.push(R.scuoti(x.g, { ampiezza: 3 }));
      }
      x.r = r;
    });
    const l = lente(sc, s);
    const ruolo = l.collega ? (l.caso === "pseudonimo" ? "ok" : "avviso") : "errore";
    lenteG.etL.textContent = `${E.lente} ${l.collega ? E.lente_si : E.lente_no}`;
    lenteG.etL.style.setProperty("fill", C(ruolo, "testo"));
    fasi.push(R.trasforma(lenteG.filo, { stroke: C(ruolo), strokeDasharray: l.collega ? "none" : "4 6" }));
    fasi.push(R.pulsa(lenteG.etL, { scala: 1.06 }));
    return (await Promise.all(fasi)).every(Boolean);
  }
  let mappaG = [];
  function disegnaMappa(cancellate = []) {
    panTitolo.replaceChildren(tx({ x: pn.x + 16, y: pn.titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.mappa_titolo));
    panCorpo.replaceChildren();
    mappaG = sc.copie.map((c, i) => {
      const b = riquadroCopia(i);
      const g = s_("g", {});
      const via = cancellate.includes(c.id);
      const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
      const nome = tx({ x: b.x + 12, y: b.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, c.nome);
      const punto = s_("circle", { cx: b.x + 22, cy: b.y + 44, r: 7, fill: via ? C("carta") : C("caldo"), stroke: via ? C("neutro") : C("errore", "testo"), "stroke-width": 2 });
      const et = tx({ x: b.x + 36, y: b.y + 49, "font-size": PX.testo, "font-weight": 700, fill: via ? C("neutro", "testo") : C("errore", "testo") }, via ? E.cancellato : E.segno_persona);
      g.append(fondo, nome, punto, et);
      panCorpo.append(g);
      return { g, fondo, punto, et, c, b };
    });
  }
  function scriviContatore() {
    for (const [k, g] of Object.entries(contEt)) g.setAttribute("opacity", k === s.scena ? "1" : "0");
    if (s.scena === "setaccio") contNum.textContent = `${campiPassati(sc, s).length}/${sc.campi.length}`;
    else if (s.scena === "oscura") contNum.textContent = String(esitoOscura(sc, s).n);
    else if (s.scena === "conserva") contNum.textContent = `${esitoConserva(sc, s).n}/${sc.righe.length}`;
    else if (s.scena === "cancella") contNum.textContent = `${sc.copie.length}/${sc.copie.length}`;
    else contNum.textContent = "–";
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "sd-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "sd-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.scena === "trova") {
      figli.push(h("h3", {}, E.titolo_trova));
      if (s.verificato) {
        const v = verifica(sc, s);
        const finito = mostrati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${finito ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, finito ? v.sintesi : riempi(T.rivelate, { n: mostrati, totale: v.totali }))));
        figli.push(h("div", { class: "sd-verdetti" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_trova)));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      if (esito) figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
      figli.push(h("h4", {}, E.diario), h("div", { class: "sd-diario" },
        ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(schedaLegenda(), h("div", { class: "sd-regola" }, E.regola), h("div", { class: "sd-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (gr, v) => gr.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(v))));
    premi(segCompito, s.compito);
    for (const k of sc.campi_oscurabili) premi(segStrategie[k], s.strategie[k]);
    premi(segCons, s.conservazione);
    for (const c of sc.copie) inCopie[c.id].inp.checked = s.cancellate.includes(c.id);
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    for (const [id, nodo] of Object.entries(gruppi)) nodo.classList.toggle("nascosto", !GRUPPI[s.scena].includes(id));
  }
  function disegnaFermo() {
    R.annulla();
    testoCompito.textContent = riempi(E.compito_di, { compito: compito(sc, s.compito).nome });
    disegnaChip(s.scena !== "setaccio");
    if (s.scena === "cancella" || s.scena === "trova") disegnaMappa([]); else disegnaRighe();
    scriviContatore();
    aggiornaComandi();
    disegnaDestra();
  }
  function annota(cosa, e) { diario = [{ testo: riempi(T.diario_riga, { cosa, esito: e.testo }), classe: e.classe }, ...diario].slice(0, 4); }

  // ------------------------------------------------ animazioni
  async function setaccia(registra) {
    if (!GRUPPI[s.scena].includes("compito")) return false; // comando di un altro passo (nascosto)
    disegnaFermo();
    esito = null;
    disegnaDestra();
    const passati = campiPassati(sc, s);
    let n = 0;
    contNum.textContent = `0/${sc.campi.length}`;
    for (const x of chips) {
      const v = viaggioCampo(x.i);
      R.evidenzia([x.g], chips.map((y) => y.g), { opacita: 0.6 });
      if (passati.includes(x.c.id)) {
        const tr = kit.tracciato(v.completo);
        if (!(await R.anima(x.g, kit.fotogrammiViaggio(tr).map((f) => ({ transform: f.transform.replace(/translate\(([-\d.]+)px, ([-\d.]+)px\)/, (_, a, b) => `translate(${Number(a) - G.chip.w / 2}px, ${Number(b) - G.chip.h / 2}px)`) })), { durata: D.viaggio, curva: kit.CURVE.muove }))) return false;
        await R.pulsa(x.fondo, { scala: 1.06 });
        if (!(await R.contatore(contNum, n, n + 1, { durata: D.breve, formatta: (k) => `${k}/${sc.campi.length}` }))) return false;
        n += 1;
      } else {
        const tr = kit.tracciato(v.verso_setaccio);
        const fot = kit.fotogrammiViaggio(tr).map((f) => ({ transform: f.transform.replace(/translate\(([-\d.]+)px, ([-\d.]+)px\)/, (_, a, b) => `translate(${Number(a) - G.chip.w / 2}px, ${Number(b) - G.chip.h / 2}px)`) }));
        if (!(await R.anima(x.g, fot, { durata: D.viaggio * 0.5, curva: kit.CURVE.entra }))) return false;
        R.pulsa(rete, { scala: 1.05 });
        if (!(await R.anima(x.g, [...fot].reverse(), { durata: D.viaggio * 0.5, curva: kit.CURVE.muove }))) return false;
        x.fondo.style.setProperty("stroke-dasharray", "4 3");
        R.anima(x.g, [{ opacity: 0.4 }], { durata: D.media });
      }
    }
    R.ripristina([]);
    for (const x of chips) if (passati.includes(x.c.id)) x.g.style.setProperty("opacity", "1");
    if (!(await aggiornaRighe())) return false;
    esito = esitoSetaccio(sc, s);
    if (registra) annota(compito(sc, s.compito).nome, esito);
    disegnaDestra();
    return true;
  }
  async function provaCancellazione(cancellate = s.cancellate, opz = {}) {
    if (!opz.dentroVerifica && !GRUPPI[s.scena].includes("cancella")) return false; // comando di un altro passo (nascosto)
    if (!opz.dentroVerifica) { disegnaFermo(); esito = null; disegnaDestra(); }
    disegnaMappa([]);
    const e = esitoCancella(sc, s, cancellate);
    // 1. le copie scelte si cancellano: il punto si svuota
    for (const x of mappaG.filter((m) => cancellate.includes(m.c.id))) {
      x.et.textContent = E.cancellato;
      if (!(await Promise.all([R.trasforma(x.punto, { fill: C("carta"), stroke: C("neutro") }), R.trasforma(x.et, { fill: C("neutro", "testo") }, { durata: D.breve })])).every(Boolean)) return false;
    }
    // 2. la ricerca passa ogni copia; dove trova Marco la copia si accende di rosso e il contatore conta
    let n = 0;
    contNum.textContent = "0";
    for (const x of mappaG) {
      const linea = s_("line", { x1: x.b.x + 4, y1: x.b.y + 4, x2: x.b.x + 4, y2: x.b.y + x.b.h - 4, stroke: C("agente"), "stroke-width": 3 });
      panCorpo.append(linea);
      if (!(await R.anima(linea, [{ translate: "0px 0px" }, { translate: `${x.b.w - 8}px 0px` }], { durata: D.media, curva: kit.CURVE.lineare }))) return false;
      linea.remove();
      if (!cancellate.includes(x.c.id)) {
        x.et.textContent = E.trovato;
        await Promise.all([R.trasforma(x.fondo, { fill: C("errore", "chiaro"), stroke: C("errore") }), R.pulsa(x.punto, { scala: 1.6 })]);
        if (!(await R.contatore(contNum, n, n + 1, { durata: D.breve }))) return false;
        n += 1;
      } else R.trasforma(x.fondo, { stroke: C("ok") }, { durata: D.breve });
    }
    if (!opz.dentroVerifica) { esito = e; annota(E.lancia, e); disegnaDestra(); }
    return true;
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» rifà la prova di cancellazione della prima squadra e ne mostra
   * la spiegazione, ogni pressione dopo («Mostra la prossima») la squadra successiva; dopo l'ultima compare il conto
   * delle giuste. Nessuna attesa a tempo fra una squadra e l'altra. Un comando dato durante l'animazione la interrompe:
   * la squadra non si salta, si ripete alla pressione dopo (giroDecidi).
   */
  async function controlla() {
    if (!GRUPPI[s.scena].includes("trova")) return false; // comando di un altro passo (nascosto): nessun effetto
    if (s.verificato && mostrati >= sc.casi.length) return true;
    if (!s.verificato) { s.verificato = true; mostrati = 0; }
    const i = mostrati;
    const mio = ++giroDecidi;
    disegnaFermo();
    if (!(await provaCancellazione(sc.casi[i].cancellate, { dentroVerifica: true }))) return false;
    if (mio !== giroDecidi) return false;
    mostrati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambiaCompito(v) { s.compito = v; setaccia(true); }
  async function cambiaStrategia(k, v) {
    s.strategie = { ...s.strategie, [k]: v };
    aggiornaComandi();
    if (s.scena === "cancella" || s.scena === "trova") return; // righe non in scena: basta lo stato
    R.annulla();
    if (!(await aggiornaRighe())) return;
    scriviContatore();
    esito = esitoOscura(sc, s);
    annota(`${campo(sc, k).nome}: ${E[`s_${v}`]}`, esito);
    disegnaDestra();
  }
  async function cambiaConservazione(v) {
    s.conservazione = v;
    aggiornaComandi();
    if (s.scena === "cancella" || s.scena === "trova") return; // righe non in scena: basta lo stato
    R.annulla();
    if (!(await aggiornaRighe())) return;
    scriviContatore();
    esito = esitoConserva(sc, s);
    annota(String(v), esito);
    disegnaDestra();
  }
  function cambiaCancellate(id, v) {
    s.cancellate = v ? [...new Set([...s.cancellate, id])] : s.cancellate.filter((x) => x !== id);
    disegnaFermo();
  }
  function scegli(id, valore) {
    mostrati = 0;
    giroDecidi += 1;
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    disegnaFermo();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!SCENE.includes(nuovo.scena)) throw new Error(`stato_animazione: scena sconosciuta «${nuovo.scena}»`);
    compito(sc, nuovo.compito);
    nuovo.strategie = { ...nuovo.strategie };
    if (Object.keys(nuovo.strategie).sort().join() !== [...sc.campi_oscurabili].sort().join()) throw new Error("stato_animazione: strategie incomplete");
    for (const v of Object.values(nuovo.strategie)) if (!sc.strategie.includes(v)) throw new Error(`stato_animazione: strategia sconosciuta «${v}»`);
    if (!sc.opzioni_conservazione.includes(nuovo.conservazione)) throw new Error(`stato_animazione: conservazione ${nuovo.conservazione} fuori dalle opzioni`);
    nuovo.cancellate = [...nuovo.cancellate];
    for (const id of nuovo.cancellate) copia(sc, id);
    nuovo.scelte = { ...nuovo.scelte };
    for (const [id, v] of Object.entries(nuovo.scelte)) { if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`); copia(sc, v); }
    if (typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: verificato non booleano");
    Object.assign(s, nuovo);
    mostrati = s.verificato ? sc.casi.length : 0;
    giroDecidi += 1;
    diario = [];
    esito = null;
    disegnaFermo();
    // all'apertura del passo la scena racconta da sola il caso di partenza (setaccio e cancellazione)
    if (s.scena === "setaccio") setaccia(false);
    else if (s.scena === "cancella") provaCancellazione();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, verifica: () => verifica(sc, s), stato: s, regia: R, setaccia, provaCancellazione, controlla, esitoOscura: () => esitoOscura(sc, s) },
  };
}
