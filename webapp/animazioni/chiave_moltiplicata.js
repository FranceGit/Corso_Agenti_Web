// Lezione interattiva "Tutte le copie di una chiave" (PO9.3, approfondimento C di O9; componente chiave_moltiplicata),
// scritta con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Una chiave gialla
// parte da config_modello.json e, lungo il percorso del progetto (scrivi → commit → build → esegui), vola nelle sue
// copie: storia del repo, immagine Docker, riga di log, passi salvati dell'agente, testo per il modello; il contatore
// «copie della chiave» conta. Le correzioni spengono le copie (la chiave scivola nel segreto del Codespace, i log
// mostrano gli asterischi). Il controllo prima del push ferma il file di prova. Il ripasso di O9 · 5: quattro mosse in
// ordine, la barra delle ore con la chiave usabile cresce finché la revoca non la ferma; l'anello mostra la scadenza.
// «Decidi tu»: ogni pressione di «Controlla» / «Mostra la prossima» controlla uno dei cinque file (mai a tempo). La
// finestra 4 mostra sempre la legenda.
// Tutti i testi visibili e i dati vengono dallo scenario della lezione; nessun valore tecnico cablato qui.

const COMPONENTE = "chiave_moltiplicata";
const SCENE = ["copie", "correzioni", "cancello", "incidente", "trova"];
const SCADENZE = ["breve", "lunga"];
const PX = { titolo: 15, testo: 14, numero: 26 };
const MAX_BANNER = 584 - 32 - 210; // banner a destra del titolo del pannello (titolo lungo al massimo 210 unità)
/** Gruppi di comandi visibili in ogni passo (finestra 3): solo quelli utili al passo corrente. */
export const GRUPPI = {
  copie: ["esegui"],
  correzioni: ["correzioni", "esegui"],
  cancello: ["cancello"],
  incidente: ["ordine"],
  trova: ["trova"],
};

const STILE = `
.lz-${COMPONENTE} .ka-svg text { font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0; }
.lz-${COMPONENTE} .km-gruppo { margin-bottom: 10px; }
.lz-${COMPONENTE} .km-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .km-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .km-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .km-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .km-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .km-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .km-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .km-nota { margin: 8px 0; font-size: 14px; padding: 6px 8px; border-left: 4px solid var(--ka-identita-1); background: var(--ka-identita-1-chiaro); border-radius: 0 8px 8px 0; }
.lz-${COMPONENTE} .km-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .km-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .km-voce { margin: 3px 0; }
.lz-${COMPONENTE} .km-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .km-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .km-esercizio { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-3); background: var(--ka-identita-3-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Dove sta la chiave: il file sorgente e ognuna delle copie, secondo le correzioni accese. */
export function esitoCopie(sc, s) {
  const T = sc.testi;
  const file = !s.segreti;
  const perCopia = Object.fromEntries(sc.copie.map((c) => [c.id, !s[c.correzione]]));
  const nomi = [...(file ? [sc.file_sorgente] : []), ...sc.copie.filter((c) => perCopia[c.id]).map((c) => c.nome)];
  const n = nomi.length;
  const testo = n === 0 ? T.esito_copie_0 : riempi(n === 1 ? T.esito_copie_1 : T.esito_copie_n, { n, elenco: nomi.join(", ") });
  return { file, perCopia, n, testo, classe: n === 0 ? "ok" : "male" };
}
/** Esito del push del file di prova. */
export function esitoPush(sc, s) {
  const T = sc.testi;
  return s.cancello
    ? { fermo: true, testo: riempi(T.esito_push_fermo, { file: sc.file_prova }), classe: "ok" }
    : { fermo: false, testo: riempi(T.esito_push_uscito, { file: sc.file_prova }), classe: "male" };
}
/** Esito dell'ordine del rimedio: ore di esposizione fino alla revoca e giudizio sull'ordine. */
export function esitoOrdine(sc, s) {
  const T = sc.testi;
  const ord = s.ordine;
  const completo = ord.length === sc.carte.length && [...ord].sort().join() === [...sc.carte].sort().join();
  const scad = riempi(T.esito_scadenza, { giorni: sc.giorni_scadenza[s.scadenza] });
  if (!completo) return { completo: false, testo: T.esito_ordine_incompleto, classe: "avviso", ore: null };
  const [prima, seconda] = sc.ordine_giusto; // la revoca, poi la chiave nuova (O9 · 5); le altre due in qualunque ordine
  const posRevoca = ord.indexOf(prima) + 1;
  const ore = posRevoca * sc.ore_per_passo;
  const caso = posRevoca === 1 ? (ord[1] === seconda ? "giusto" : "nuova") : "tardi";
  return { completo: true, caso, ore, posRevoca, testo: `${riempi(T[`esito_ordine_${caso}`], { ore })} ${scad}`, classe: caso === "giusto" ? "ok" : caso === "nuova" ? "avviso" : "male" };
}
/** Riscontro di «Trova la copia». */
export function verifica(sc, s) {
  const T = sc.testi;
  const colpevole = sc.file_trova.find((f) => f.chiave);
  const scelto = sc.file_trova.find((f) => f.id === s.scelta);
  const esito = !scelto ? "vuoto" : scelto.chiave ? "giusto" : "sbagliato";
  return { esito, giusto: esito === "giusto", colpevole: colpevole.id, testo: riempi(T[`ver_${esito}`], { nome: colpevole.nome, riga: colpevole.riga, scelto: scelto ? scelto.nome : "" }) };
}

// ------------------------------------------------------------------ geometria (pura)

/** Una sola composizione 600x416: regge tutte le zone misurate della finestra 2 con testo >= 13 px (prove). */
export const VIEWBOX = { w: 600, h: 416 };
export const G = {
  titolo: { x: 12, y: 28 },
  cont: { num: 430, etich: 486 },
  cont_y: 38,
  sorgente: { x: 16, y: 60, w: 268, h: 84 },
  chiave_sorgente: { x: 252, y: 108 },
  segreti: { x: 16, y: 156, w: 268, h: 88 },
  anello: { x: 244, y: 206, r: 24 },
  carta: { x: 300, y0: 56, passo: 52, w: 284, h: 46 },
  pannello: { x: 8, y: 322, w: 584, h: 86, titolo_y: 342 },
  tappe_x: [90, 230, 370, 510], tappe_y: 366,
  push: { commit: { x: 24, w: 150 }, controllo: { x: 236, w: 128 }, repo: { x: 426, w: 150 }, y: 352, h: 46 },
  linea: { x0: 24, x1: 576, y: 368, h: 14 },
};
export function riquadroCarta(i) {
  const c = G.carta;
  return { x: c.x, y: c.y0 + i * c.passo, w: c.w, h: c.h };
}
/** Posto della chiave nella copia i (a destra della carta). */
export function postoChiave(i) { const b = riquadroCarta(i); return { x: b.x + b.w - 26, y: b.y + b.h / 2 }; }
/** Volo della chiave dal file sorgente alla copia i. */
export function voloChiave(i) {
  const a = G.chiave_sorgente, b = postoChiave(i);
  return [{ cubica: [a, { x: a.x + 60, y: a.y - 40 }, { x: b.x - 80, y: b.y - 30 }, b] }];
}
export const maxRigaCarta = () => G.carta.w - 56; // dal margine sinistro (12) fino a prima della chiave (che occupa gli ultimi 44)
/** Etichette fisse della scena (per il disegno e per le prove di bordi e sovrapposizioni). */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  out.push({ id: "titolo", x: G.titolo.x, y: G.titolo.y, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  for (const k of ["cont_copie", "cont_ore"]) kit.aCapoPx(E[k], PX.testo, VIEWBOX.w - 8 - G.cont.etich).forEach((r, j) => out.push({ id: `${k}_${j}`, x: G.cont.etich, y: 22 + j * 18, anchor: "start", testo: r, px: PX.testo, alternativa: k }));
  const so = G.sorgente, se = G.segreti;
  out.push({ id: "sorgente", x: so.x + 12, y: so.y + 24, anchor: "start", testo: sc.file_sorgente, px: PX.testo, grassetto: true, mono: true, riquadro: { x0: so.x, x1: so.x + so.w, y0: so.y, y1: so.y + so.h } });
  out.push({ id: "segreti", x: se.x + 12, y: se.y + 22, anchor: "start", testo: E.segreti, px: PX.testo, grassetto: true, riquadro: { x0: se.x, x1: G.anello.x - G.anello.r - 4, y0: se.y, y1: se.y + se.h } });
  return out;
}
/** Testi dinamici con lo spazio che hanno: le prove controllano che ci stiano. */
export function spaziTesti(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const maxSorgente = G.chiave_sorgente.x - 18 - (G.sorgente.x + 12);
  out.push({ testo: riempi(E.riga_chiave, { valore: sc.valore_mostrato }), px: PX.testo, max: maxSorgente, righe: 1, mono: true });
  out.push({ testo: riempi(E.riga_variabile, { nome: sc.nome_variabile }), px: PX.testo, max: maxSorgente, righe: 1, mono: true });
  const maxSegreti = G.anello.x - G.anello.r - 8 - (G.segreti.x + 12);
  for (const t of [sc.nome_variabile, E.segreti_vuoto]) out.push({ testo: t, px: PX.testo, max: maxSegreti, righe: 1, mono: true });
  for (const g of Object.values(sc.giorni_scadenza)) out.push({ testo: riempi(E.scade_fra, { giorni: g }), px: PX.testo, max: maxSegreti, righe: 1 });
  for (const c of sc.copie) {
    out.push({ testo: c.nome, px: PX.testo, max: maxRigaCarta(), righe: 1, grassetto: true });
    for (const t of [c.con_chiave, c.corretta, E.assente]) out.push({ testo: t, px: PX.testo, max: maxRigaCarta(), righe: 1, mono: true });
  }
  for (const f of sc.file_trova) { out.push({ testo: f.nome, px: PX.testo, max: maxRigaCarta(), righe: 1, grassetto: true, mono: true }); out.push({ testo: f.riga, px: PX.testo, max: maxRigaCarta(), righe: 1, mono: true }); }
  for (const k of sc.carte) out.push({ testo: sc.nomi_carte[k], px: PX.testo, max: G.carta.w - 44 - 12, righe: 1, grassetto: true });
  for (const k of ["percorso_titolo", "push_titolo", "linea_titolo", "trova_titolo"]) out.push({ testo: E[k], px: PX.testo, max: 300, righe: 1, grassetto: true });
  out.push({ testo: E.push_titolo, px: PX.testo, max: 210, righe: 1, grassetto: true }); // lascia spazio al banner
  for (const k of ["nota_respinto", "nota_pubblico"]) out.push({ testo: riempi(E[k], { file: sc.file_prova }), px: PX.testo, max: MAX_BANNER - 16, righe: 1, grassetto: true });
  for (const k of sc.tappe) out.push({ testo: E[`tappa_${k}`], px: PX.testo, max: G.tappe_x[1] - G.tappe_x[0] - 12, righe: 1, grassetto: true });
  for (const [k, b] of Object.entries({ commit_locale: G.push.commit, controllo_push: G.push.controllo, github: G.push.repo })) out.push({ testo: E[k], px: PX.testo, max: b.w - 16, righe: 1, grassetto: true });
  for (let n = 0; n <= 4 * sc.ore_per_passo; n++) out.push({ testo: String(n), px: PX.numero, max: G.cont.etich - G.cont.num - 6, righe: 1, grassetto: true });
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

  const s = { scena: "copie", segreti: false, dockerfile: false, oscura: false, strumento: false, cancello: false, ordine: ["", "", "", ""], scadenza: "lunga", scelta: "", verificato: false };
  let diario = [];
  let esito = null;
  let mostrati = 0; // «Decidi tu»: file gia' controllati, uno per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'
  let notaScadenza = null;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, ...figli) => (gruppi[id] = h("div", { class: "km-gruppo", "data-gruppo": id }, ...figli));
  const interruttore = (testo, su) => {
    const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) });
    return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp };
  };
  const btn = (testo, su) => h("button", { class: "btn btn-primario", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: su }, testo);
  const inCorr = Object.fromEntries(sc.correzioni.map((k) => [k, interruttore(E[`c_${k}`], (v) => cambia({ [k]: v }))]));
  const inCancello = interruttore(E.cancello, (v) => cambia({ cancello: v }));
  const tendineOrdine = sc.carte.map((_, i) => h("select", { class: "scelta", "aria-label": riempi(E.posto, { n: i + 1 }), onchange: (e) => { const o = [...s.ordine]; o[i] = e.target.value; cambia({ ordine: o }); } },
    h("option", { value: "" }, E.scegli), ...sc.carte.map((k) => h("option", { value: k }, sc.nomi_carte[k]))));
  const segScad = h("div", { class: "segmentato", role: "group" }, ...SCADENZE.map((v) => h("button", { "data-v": v, onclick: () => cambiaScadenza(v) }, E[`scadenza_${v}`])));
  const selFile = h("select", { class: "scelta", "aria-label": E.scelta, onchange: (e) => scegli(e.target.value) }, h("option", { value: "" }, E.scegli), ...sc.file_trova.map((f) => h("option", { value: f.id }, f.nome)));
  const btnControlla = btn(E.controlla, () => controlla());
  comandi.append(h("h3", {}, E.titolo_comandi),
    gruppo("correzioni", h("h4", {}, E.correzioni), ...sc.correzioni.map((k) => inCorr[k].nodo)),
    gruppo("esegui", btn(E.esegui, () => percorso())),
    gruppo("cancello", inCancello.nodo, btn(E.prova_push, () => push())),
    gruppo("ordine", h("h4", {}, E.ordine), ...tendineOrdine.map((t, i) => h("label", { class: "km-scelta" }, h("span", {}, riempi(E.posto, { n: i + 1 })), t)),
      h("h4", {}, E.scadenza), segScad, btn(E.avvia, () => rimedio())),
    gruppo("trova", h("label", { class: "km-scelta" }, h("span", {}, E.scelta), selFile), btnControlla));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const disegnaEtich = (e, colore, peso) => tx({ class: e.mono ? "ka-mono" : null, x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": peso || (e.grassetto ? 800 : 500), fill: colore }, e.testo);
  const etich = (id) => geo.filter((e) => e.id === id || e.id.startsWith(`${id}_`));

  const gTesta = s_("g", {});
  gTesta.append(...etich("titolo").map((e) => disegnaEtich(e, C("tenue"))));
  const contNum = tx({ x: G.cont.num, y: G.cont_y, "font-size": PX.numero, "font-weight": 800, fill: C("errore", "testo") }, "0");
  const contEt = { copie: s_("g", {}), ore: s_("g", {}) };
  contEt.copie.append(...etich("cont_copie").map((e) => disegnaEtich(e, C("tenue"), 600)));
  contEt.ore.append(...etich("cont_ore").map((e) => disegnaEtich(e, C("tenue"), 600)));
  gTesta.append(contNum, contEt.copie, contEt.ore);
  // disegno di una chiave dorata (anello + gambo + dente), centrata in 0,0
  const disegnoChiave = (ruolo = "azione") => {
    const g = s_("g", {});
    g.append(s_("circle", { cx: -8, cy: 0, r: 7, fill: C(ruolo), stroke: C(ruolo, "testo"), "stroke-width": 2 }), s_("rect", { x: -1, y: -2.5, width: 16, height: 5, rx: 2, fill: C(ruolo, "testo") }), s_("rect", { x: 10, y: 2, width: 4, height: 5, fill: C(ruolo, "testo") }));
    return g;
  };
  // file sorgente e segreti
  const gSx = s_("g", {});
  const so = G.sorgente, se = G.segreti, an = G.anello;
  const boxSorgente = s_("rect", { x: so.x, y: so.y, width: so.w, height: so.h, rx: 12, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 });
  const rigaSorgente = tx({ class: "ka-mono", x: so.x + 12, y: so.y + 54, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, " ");
  // posto e pulsazione su due gruppi distinti: kit.pulsa anima `transform` e, sullo stesso gruppo, cancellerebbe
  // il translate di kit.posiziona (la chiave salterebbe nell'angolo 0,0 della scena, fuori dal riquadro)
  const disegnoChiaveSorgente = disegnoChiave();
  const chiaveSorgente = s_("g", {});
  chiaveSorgente.append(disegnoChiaveSorgente);
  R.posiziona(chiaveSorgente, G.chiave_sorgente);
  gSx.append(boxSorgente, ...etich("sorgente").map((e) => disegnaEtich(e, C("dato", "testo"))), rigaSorgente, chiaveSorgente);
  const boxSegreti = s_("rect", { x: se.x, y: se.y, width: se.w, height: se.h, rx: 12, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 });
  const rigaSegreti = tx({ class: "ka-mono", x: se.x + 12, y: se.y + 50, "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, " ");
  const rigaScadenza = tx({ x: se.x + 12, y: se.y + 74, "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, " ");
  const anello = s_("circle", { cx: an.x, cy: an.y, r: an.r, fill: "none", stroke: C("avviso"), "stroke-width": 5, "stroke-dasharray": "10 5", opacity: 0 });
  const chiaveSegreti = disegnoChiave();
  R.posiziona(chiaveSegreti, { x: an.x + 3, y: an.y });
  gSx.append(boxSegreti, ...etich("segreti").map((e) => disegnaEtich(e, C("agente", "testo"))), rigaSegreti, rigaScadenza, anello, chiaveSegreti);
  // colonna destra: copie, passi del rimedio o file da controllare
  const gDx = s_("g", {});
  // pannello in basso
  const pn = G.pannello;
  const gPan = s_("g", {});
  gPan.append(s_("rect", { x: pn.x, y: pn.y, width: pn.w, height: pn.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
  const panTitolo = s_("g", {});
  const panCorpo = s_("g", {});
  const banner = s_("g", {});
  gPan.append(panTitolo, panCorpo, banner);
  const volante = disegnoChiave();
  volante.setAttribute("opacity", "0");
  R.posiziona(volante, G.chiave_sorgente);
  cam.append(gTesta, gSx, gDx, gPan, volante);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  let carte = [];
  function cartaBase(i, titolo, riga, opz = {}) {
    const b = riquadroCarta(i);
    const g = s_("g", {});
    const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    const t1 = tx({ class: opz.mono ? "ka-mono" : null, x: b.x + 12, y: b.y + 19, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, titolo);
    const t2 = tx({ class: "ka-mono", x: b.x + 12, y: b.y + 38, "font-size": PX.testo, "font-weight": 500, fill: C("tenue") }, riga);
    const chiave = disegnoChiave();
    R.posiziona(chiave, postoChiave(i));
    chiave.setAttribute("opacity", "0");
    g.append(fondo, t1, t2, chiave);
    gDx.append(g);
    return { g, fondo, t1, t2, chiave, b };
  }
  function statoCarta(c, stato, testo, anima) {
    const ruolo = stato === "chiave" ? "errore" : stato === "corretta" ? "ok" : "neutro";
    c.t2.textContent = testo;
    const v = { fill: stato === "vuota" ? C("carta") : C(ruolo, "chiaro"), stroke: stato === "vuota" ? C("linea") : C(ruolo) };
    if (anima) { R.trasforma(c.fondo, v); R.anima(c.chiave, [{ opacity: stato === "chiave" ? 1 : 0 }], { durata: D.media }); }
    else { for (const [p, x] of Object.entries(v)) c.fondo.style.setProperty(p, x); c.chiave.setAttribute("opacity", stato === "chiave" ? "1" : "0"); }
    c.t2.style.setProperty("fill", stato === "chiave" ? C("errore", "testo") : stato === "corretta" ? C("ok", "testo") : C("tenue"));
  }
  function disegnaCopie() {
    gDx.replaceChildren();
    carte = sc.copie.map((c, i) => { const x = cartaBase(i, c.nome, E.assente); x.copia = c; return x; });
  }
  function disegnaPassi(eseguiti) {
    gDx.replaceChildren();
    carte = sc.carte.map((_, i) => {
      const b = riquadroCarta(i);
      const g = s_("g", {});
      const k = eseguiti ? s.ordine[i] : "";
      const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5, "stroke-dasharray": k ? "none" : "6 4" });
      const cerchio = s_("circle", { cx: b.x + 20, cy: b.y + b.h / 2, r: 12, fill: C("agente") });
      const num = tx({ x: b.x + 20, y: b.y + b.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(i + 1));
      const nome = tx({ x: b.x + 44, y: b.y + b.h / 2 + 5, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro"), opacity: k ? 1 : 0 }, k ? sc.nomi_carte[k] : " ");
      g.append(fondo, cerchio, num, nome);
      gDx.append(g);
      return { g, fondo, nome, b };
    });
  }
  function disegnaFile() {
    gDx.replaceChildren();
    carte = sc.file_trova.map((f, i) => { const x = cartaBase(i, f.nome, f.riga, { mono: true }); x.file = f; return x; });
  }
  function titoloPannello(testo) { panTitolo.replaceChildren(tx({ x: pn.x + 16, y: pn.titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, testo)); }
  let tappe = {};
  function disegnaTappe() {
    titoloPannello(E.percorso_titolo);
    panCorpo.replaceChildren(s_("line", { x1: G.tappe_x[0], y1: G.tappe_y, x2: G.tappe_x.at(-1), y2: G.tappe_y, stroke: C("linea"), "stroke-width": 4 }));
    tappe = {};
    sc.tappe.forEach((k, i) => {
      const c = s_("circle", { cx: G.tappe_x[i], cy: G.tappe_y, r: 9, fill: C("carta"), stroke: C("agente"), "stroke-width": 3 });
      const t = tx({ x: G.tappe_x[i], y: G.tappe_y + 28, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, E[`tappa_${k}`]);
      panCorpo.append(c, t);
      tappe[k] = { c, t };
    });
  }
  let pushG = {};
  function disegnaPush() {
    titoloPannello(E.push_titolo);
    panCorpo.replaceChildren();
    const P = G.push;
    const box = (b, testo, ruolo, tratteggio) => {
      const r = s_("rect", { x: b.x, y: P.y, width: b.w, height: P.h, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2, "stroke-dasharray": tratteggio ? "6 4" : "none" });
      const t = tx({ x: b.x + b.w / 2, y: P.y + P.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, testo);
      panCorpo.append(r, t);
      return { r, t };
    };
    panCorpo.append(s_("line", { x1: P.commit.x + P.commit.w, y1: P.y + P.h / 2, x2: P.repo.x, y2: P.y + P.h / 2, stroke: C("linea"), "stroke-width": 4 }));
    pushG = { commit: box(P.commit, E.commit_locale, "dato"), controllo: box(P.controllo, E.controllo_push, s.cancello ? "agente" : "neutro", !s.cancello), repo: box(P.repo, E.github, "neutro") };
  }
  let linea = {};
  const pxOra = () => (G.linea.x1 - G.linea.x0) / (sc.carte.length * sc.ore_per_passo);
  function disegnaLinea() {
    titoloPannello(E.linea_titolo);
    const L = G.linea;
    panCorpo.replaceChildren(s_("rect", { x: L.x0, y: L.y, width: L.x1 - L.x0, height: L.h, rx: 7, fill: C("neutro", "chiaro") }));
    const barra = s_("rect", { x: L.x0, y: L.y, width: 0.01, height: L.h, rx: 7, fill: C("errore") });
    panCorpo.append(barra);
    for (let k = 0; k <= sc.carte.length; k++) {
      const x = L.x0 + k * sc.ore_per_passo * pxOra();
      panCorpo.append(s_("line", { x1: x, y1: L.y - 4, x2: x, y2: L.y + L.h + 4, stroke: C("tenue"), "stroke-width": 1.5 }),
        tx({ x: Math.min(Math.max(x, L.x0 + 6), L.x1 - 6), y: L.y + L.h + 22, "text-anchor": k === 0 ? "start" : k === sc.carte.length ? "end" : "middle", "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, String(k * sc.ore_per_passo)));
    }
    linea = { barra };
  }
  function disegnaSinistra() {
    const tieni = s.segreti || s.scena === "incidente" || s.scena === "cancello" || s.scena === "trova";
    rigaSorgente.textContent = tieni ? riempi(E.riga_variabile, { nome: sc.nome_variabile }) : riempi(E.riga_chiave, { valore: sc.valore_mostrato });
    chiaveSorgente.setAttribute("opacity", tieni ? "0" : "1");
    rigaSegreti.textContent = tieni ? sc.nome_variabile : E.segreti_vuoto;
    chiaveSegreti.setAttribute("opacity", tieni ? "1" : "0");
    const mostraAnello = s.scena === "incidente" || s.scena === "trova";
    anello.setAttribute("opacity", mostraAnello ? "1" : "0");
    anello.style.setProperty("stroke", C(s.scadenza === "breve" ? "ok" : "avviso"));
    rigaScadenza.textContent = mostraAnello ? riempi(E.scade_fra, { giorni: sc.giorni_scadenza[s.scadenza] }) : " ";
    chiaveSegreti.style.removeProperty("opacity");
  }
  function scriviContatore(v) {
    contNum.textContent = v === null ? "–" : String(v);
    const ore = s.scena === "incidente";
    contEt.copie.setAttribute("opacity", ore ? "0" : "1");
    contEt.ore.setAttribute("opacity", ore ? "1" : "0");
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "km-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "km-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.scena === "trova") {
      figli.push(h("h3", {}, E.titolo_trova));
      if (s.verificato) {
        const v = verifica(sc, s);
        const finito = mostrati >= sc.file_trova.length;
        figli.push(h("div", { class: `esito-scheda ${finito ? (v.giusto ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, finito ? v.testo : riempi(T.rivelate, { n: mostrati, totale: sc.file_trova.length }))));
      }
      else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_trova)));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      if (esito) figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
      if (notaScadenza) figli.push(h("div", { class: "km-nota" }, notaScadenza));
      figli.push(h("h4", {}, E.diario), h("div", { class: "km-diario" },
        ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(schedaLegenda(), h("div", { class: "km-regola" }, E.regola), h("div", { class: "km-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const k of sc.correzioni) inCorr[k].inp.checked = s[k];
    inCancello.inp.checked = s.cancello;
    tendineOrdine.forEach((t, i) => { t.value = s.ordine[i] || ""; });
    segScad.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.scadenza)));
    selFile.value = s.scelta;
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.file_trova.length ? E.rivelate_tutte : E.prossima;
    for (const [id, nodo] of Object.entries(gruppi)) nodo.classList.toggle("nascosto", !GRUPPI[s.scena].includes(id));
  }
  function disegnaFermo() {
    R.annulla();
    volante.setAttribute("opacity", "0");
    banner.replaceChildren();
    disegnaSinistra();
    if (s.scena === "copie" || s.scena === "correzioni" || s.scena === "cancello") {
      disegnaCopie();
      if (s.scena === "cancello") for (const c of carte) statoCarta(c, "corretta", c.copia.corretta, false);
      if (s.scena === "cancello") disegnaPush(); else disegnaTappe();
      scriviContatore(s.scena === "cancello" || s.segreti ? 0 : 1); // prima del percorso la chiave sta solo nel file (o nei segreti)
    } else if (s.scena === "incidente") { disegnaPassi(false); disegnaLinea(); scriviContatore(0); }
    else {
      disegnaFile(); titoloPannello(E.trova_titolo); panCorpo.replaceChildren(); scriviContatore(null);
      if (s.verificato) carte.slice(0, mostrati).forEach((c) => coloraFile(c, false)); // i file gia' controllati restano scoperti
    }
    aggiornaComandi();
    disegnaDestra();
  }
  function annota(cosa, e) { diario = [{ testo: riempi(T.diario_riga, { cosa, esito: e.testo }), classe: e.classe }, ...diario].slice(0, 4); }

  // ------------------------------------------------ animazioni
  async function accendiTappa(k) {
    const t = tappe[k];
    if (!t) return true;
    await R.trasforma(t.c, { fill: C("agente") }, { durata: D.breve });
    t.t.style.setProperty("fill", C("agente", "testo"));
    return R.pulsa(t.c, { scala: 1.3 });
  }
  async function percorso() {
    if (!GRUPPI[s.scena].includes("esegui")) return false; // comando di un altro passo (nascosto): nessun effetto
    disegnaFermo();
    esito = null;
    disegnaDestra();
    const e = esitoCopie(sc, s);
    let n = 0;
    scriviContatore(0);
    // scrivi: la chiave va nel file o, con i segreti, scivola nel riquadro dei segreti
    if (!(await accendiTappa("scrivi"))) return false;
    if (s.segreti) {
      rigaSorgente.textContent = riempi(E.riga_chiave, { valore: sc.valore_mostrato });
      chiaveSorgente.setAttribute("opacity", "1");
      chiaveSegreti.setAttribute("opacity", "0");
      rigaSegreti.textContent = E.segreti_vuoto;
      if (!(await R.attendi(D.pausa))) return false;
      const tr = kit.tracciato([{ cubica: [G.chiave_sorgente, { x: G.chiave_sorgente.x + 30, y: 150 }, { x: G.anello.x + 40, y: G.anello.y - 30 }, { x: G.anello.x + 3, y: G.anello.y }] }]);
      chiaveSorgente.setAttribute("opacity", "0");
      R.posiziona(volante, tr.inizio);
      volante.setAttribute("opacity", "1");
      if (!(await R.viaggia(volante, tr))) return false;
      volante.setAttribute("opacity", "0");
      chiaveSegreti.setAttribute("opacity", "1");
      await R.anima(rigaSorgente, [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], { durata: D.media, mantieni: false });
      rigaSorgente.textContent = riempi(E.riga_variabile, { nome: sc.nome_variabile });
      rigaSegreti.textContent = sc.nome_variabile;
      await R.pulsa(boxSegreti, { scala: 1.03 });
    } else {
      await R.pulsa(disegnoChiaveSorgente, { scala: 1.4 });
      if (!(await R.contatore(contNum, n, n + 1, { durata: D.media }))) return false;
      n += 1;
    }
    for (const k of sc.tappe.slice(1)) {
      if (!(await accendiTappa(k))) return false;
      for (const [i, c] of carte.entries()) {
        if (sc.tappa_copia[c.copia.id] !== k) continue;
        if (e.perCopia[c.copia.id]) {
          const tr = kit.tracciato(voloChiave(i));
          R.posiziona(volante, tr.inizio);
          volante.setAttribute("opacity", "1");
          if (!(await R.viaggia(volante, tr))) return false;
          volante.setAttribute("opacity", "0");
          statoCarta(c, "chiave", c.copia.con_chiave, true);
          await R.pulsa(c.g, { scala: 1.04 });
          if (!(await R.contatore(contNum, n, n + 1, { durata: D.media }))) return false;
          n += 1;
        } else {
          statoCarta(c, "corretta", c.copia.corretta, true);
          if (!(await R.pulsa(c.g, { scala: 1.03 }))) return false;
        }
      }
    }
    esito = e;
    annota(E.esegui, e);
    disegnaDestra();
    return true;
  }
  async function push() {
    if (!GRUPPI[s.scena].includes("cancello")) return false; // comando di un altro passo (nascosto): nessun effetto
    disegnaFermo();
    esito = null;
    disegnaDestra();
    const e = esitoPush(sc, s);
    const P = G.push;
    const y = P.y + P.h / 2;
    const foglio = s_("g", {});
    foglio.append(s_("rect", { x: -14, y: -17, width: 28, height: 34, rx: 4, fill: C("carta"), stroke: C("errore", "testo"), "stroke-width": 2 }));
    const k = disegnoChiave();
    k.setAttribute("transform", "scale(0.6)");
    foglio.append(k);
    const tr = kit.tracciato([{ linea: [{ x: P.commit.x + P.commit.w - 20, y }, { x: P.repo.x + 30, y }] }]);
    R.posiziona(foglio, tr.inizio);
    panCorpo.append(foglio);
    const fino = (P.controllo.x - 16 - tr.inizio.x) / (tr.fine.x - tr.inizio.x);
    if (e.fermo) {
      const ok = await R.rimbalza(foglio, tr, { fino, suUrto: () => { R.scuoti(pushG.controllo.r); R.trasforma(pushG.controllo.r, { fill: C("errore", "chiaro"), stroke: C("errore") }); } });
      if (!ok) return false;
      await R.anima(foglio, [{ opacity: 0 }], { durata: D.media }); // respinto: il file non resta sopra l'etichetta del commit
      await R.nota(banner, { x: pn.x + pn.w - 16, y: pn.titolo_y, testo: riempi(E.nota_respinto, { file: sc.file_prova }), ruolo: "errore", ancora: "end", grassetto: true, maxRighe: 1, fondo: false, max: MAX_BANNER }).comparsa;
    } else {
      if (!(await R.viaggia(foglio, tr))) return false;
      await Promise.all([R.trasforma(pushG.repo.r, { fill: C("errore", "chiaro"), stroke: C("errore") }), R.scuoti(pushG.repo.r)]);
      pushG.repo.t.style.setProperty("fill", C("errore", "testo"));
      await R.nota(banner, { x: pn.x + pn.w - 16, y: pn.titolo_y, testo: riempi(E.nota_pubblico, { file: sc.file_prova }), ruolo: "errore", ancora: "end", grassetto: true, maxRighe: 1, fondo: false, max: MAX_BANNER }).comparsa;
    }
    esito = e;
    annota(E.prova_push, e);
    disegnaDestra();
    return true;
  }
  async function rimedio() {
    if (!GRUPPI[s.scena].includes("ordine")) return false; // comando di un altro passo (nascosto): nessun effetto
    disegnaFermo();
    const e = esitoOrdine(sc, s);
    esito = e;
    notaScadenza = null;
    disegnaDestra();
    if (!e.completo) { await R.scuoti(gDx); annota(E.avvia, e); disegnaDestra(); return true; }
    disegnaPassi(false);
    let ore = 0;
    let revocata = false;
    for (let i = 0; i < s.ordine.length; i++) {
      const c = carte[i], k = s.ordine[i];
      c.nome.textContent = sc.nomi_carte[k];
      c.fondo.style.setProperty("stroke-dasharray", "none");
      // la carta cade nel suo posto mentre, se la chiave vale ancora, la barra dell'esposizione cresce
      const fasi = [R.anima(c.nome, [{ opacity: 0, translate: "-24px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo }),
        R.trasforma(c.fondo, { fill: C(k === sc.ordine_giusto[0] ? "ok" : "agente", "chiaro"), stroke: C(k === sc.ordine_giusto[0] ? "ok" : "agente") })];
      if (!revocata) {
        const nuove = ore + sc.ore_per_passo;
        fasi.push(R.anima(linea.barra, [{ width: `${ore * pxOra() + 0.01}px` }, { width: `${nuove * pxOra()}px` }], { durata: D.lunga, curva: kit.CURVE.lineare }));
        fasi.push(R.contatore(contNum, ore, nuove, { durata: D.lunga }));
        ore = nuove;
      }
      if (!(await Promise.all(fasi)).every(Boolean)) return false;
      linea.barra.setAttribute("width", String(ore * pxOra()));
      if (k === sc.ordine_giusto[0]) {
        revocata = true;
        await Promise.all([R.trasforma(linea.barra, { fill: C("ok") }), R.trasforma(anello, { opacity: 0.2 }), R.pulsa(c.g, { scala: 1.04 })]);
        chiaveSegreti.style.setProperty("opacity", "0.3");
      }
      if (k === sc.ordine_giusto.at(-1) && !revocata) await R.scuoti(c.g); // cancellare dai file prima della revoca non basta
      if (!(await R.attendi(D.pausa * 0.6))) return false;
    }
    annota(E.avvia, e);
    disegnaDestra();
    return true;
  }
  /** File controllato: rosso se contiene la chiave (una copia: e' il danno della scena), verde se pulito; il file scelto
   *  dallo studente ha il bordo spesso. */
  function coloraFile(c, anima) {
    statoCarta(c, c.file.chiave ? "chiave" : "corretta", c.file.riga, anima);
    if (c.file.id === s.scelta) c.fondo.style.setProperty("stroke-width", "3.5");
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» passa il primo file, ogni pressione dopo («Mostra la prossima»)
   * il successivo; dopo l'ultimo compare il verdetto sulla scelta dello studente. Nessuna attesa a tempo fra un file e
   * l'altro. Un comando dato durante l'animazione la interrompe: il file non si salta, si ripete alla pressione dopo.
   */
  async function controlla() {
    if (!GRUPPI[s.scena].includes("trova")) return false; // comando di un altro passo (nascosto): nessun effetto
    if (s.verificato && mostrati >= sc.file_trova.length) return verifica(sc, s);
    if (!s.verificato) { s.verificato = true; mostrati = 0; }
    const i = mostrati;
    const mio = ++giroDecidi;
    disegnaFermo();
    const c = carte[i];
    R.evidenzia([c.g], carte.map((x) => x.g));
    const lineaScan = s_("line", { x1: c.b.x + 6, y1: c.b.y + 4, x2: c.b.x + 6, y2: c.b.y + c.b.h - 4, stroke: C("agente"), "stroke-width": 3 });
    gDx.append(lineaScan);
    if (!(await R.anima(lineaScan, [{ translate: "0px 0px" }, { translate: `${c.b.w - 12}px 0px` }], { durata: D.lunga * 0.8, curva: kit.CURVE.lineare }))) return false;
    lineaScan.remove();
    coloraFile(c, true);
    if (c.file.chiave) await R.scuoti(c.g);
    R.ripristina(carte.map((x) => x.g));
    if (mio !== giroDecidi) return false;
    mostrati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return verifica(sc, s);
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    Object.assign(s, diff);
    s.verificato = false;
    disegnaFermo();
    if (s.scena === "cancello") pushG.controllo.r.style.setProperty("stroke-dasharray", s.cancello ? "none" : "6 4");
  }
  async function cambiaScadenza(v) {
    if (v === s.scadenza) return;
    s.scadenza = v;
    aggiornaComandi();
    rigaScadenza.textContent = riempi(E.scade_fra, { giorni: sc.giorni_scadenza[v] });
    notaScadenza = riempi(T.esito_scadenza, { giorni: sc.giorni_scadenza[v] });
    disegnaDestra();
    await Promise.all([R.trasforma(anello, { stroke: C(v === "breve" ? "ok" : "avviso") }), R.pulsa(anello, { scala: 1.2 }), R.pulsa(rigaScadenza, { scala: 1.05 })]);
  }
  function scegli(v) { mostrati = 0; giroDecidi += 1; s.scelta = v; s.verificato = false; disegnaFermo(); }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.ordine = [...(nuovo.ordine || [])];
    if (!SCENE.includes(nuovo.scena)) throw new Error(`stato_animazione: scena sconosciuta «${nuovo.scena}»`);
    if (!SCADENZE.includes(nuovo.scadenza)) throw new Error(`stato_animazione: scadenza sconosciuta «${nuovo.scadenza}»`);
    for (const k of [...sc.correzioni, "cancello", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (nuovo.ordine.length !== sc.carte.length || nuovo.ordine.some((x) => x && !sc.carte.includes(x))) throw new Error("stato_animazione: ordine non valido");
    if (nuovo.scelta && !sc.file_trova.some((f) => f.id === nuovo.scelta)) throw new Error(`stato_animazione: file sconosciuto «${nuovo.scelta}»`);
    Object.assign(s, nuovo);
    mostrati = s.verificato ? sc.file_trova.length : 0;
    giroDecidi += 1;
    diario = [];
    esito = null;
    notaScadenza = null;
    disegnaFermo();
    // all'apertura del passo la scena racconta da sola il caso di partenza (non nell'incidente e nel gioco)
    if (s.scena === "copie" || s.scena === "correzioni") percorso();
    else if (s.scena === "cancello") push();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, verifica: () => verifica(sc, s), stato: s, regia: R, percorso, push, rimedio, controlla, esitoCopie: () => esitoCopie(sc, s), esitoOrdine: () => esitoOrdine(sc, s) },
  };
}
