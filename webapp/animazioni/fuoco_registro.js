// Lezione interattiva "La correzione rifà la stessa strada" (PO8.4, approfondimento D di O8; componente
// fuoco_registro), con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Tre zone,
// una in primo piano per passo (le altre sbiadite):
//  - in alto i contatori dell'incidente («Costo in più», «Lead che aspettano») e le quote delle due ricette: la prima
//    mossa scelta fa scorrere i minuti e i contatori contano (il costo sale mentre si corregge, si ferma con il ritorno
//    indietro, i lead si accumulano con l'agente spento); le quote scorrono, l'allarme rientra;
//  - al centro la strada della correzione: la ricetta viaggia fino ai casi di prova (il caso dell'incidente sale a
//    bordo), al controllo prima del rilascio (passa o non passa, rimbalzo) e al canarino;
//  - in basso il post mortem: le sezioni volano dalle zone da cui nascono (contatori, quote, strada); la frase scelta
//    genera l'azione (un file con responsabile e scadenza, o un buon proposito tratteggiato).
// «Decidi tu»: una voce per comando vola nel suo contenitore (azione vera, mancano responsabile e scadenza, buon
// proposito), mai a tempo. La finestra 4 mostra sempre la legenda. Testi, orari, costi e conteggi dallo scenario.

const COMPONENTE = "fuoco_registro";
const VISTE = ["banco", "decidi"];
const FASI = ["mossa", "cancello", "registro", "frase"];
const COMANDI = ["mossa", "ricetta", "caso_nel_set", "componi", "frase", "decidi"];
const PX = { testo: 14, nome: 15, numero: 26 };
const INTERLINEA = 18;

export const VIEWBOX = { w: 600, h: 430 };
export const GEO = {
  cruscotto: { x: 8, y: 8, w: 300, h: 104, x_lead: 164 },
  produzione: { x: 316, y: 8, w: 276, h: 104, binario0: 380, binario1: 536, y_righe: [49, 81] },
  strada: { x: [16, 162, 308, 454], y: 128, w: 130, h: 64, y_strada: 214 },
  registro: { x: 8, y: 236, w: 584, h: 146, posti: [{ x: 16, y: 260 }, { x: 16, y: 290 }, { x: 16, y: 320 }, { x: 16, y: 350 }], w_posto: 568, h_posto: 26, x_testo: 180 },
  banda: { x: 8, y: 390, w: 584, h: 36 },
  voce: { x: 16, y: 128, w: 568, h: 92 },
  contenitori: { x: [16, 210, 404], y: 236, w: 180, h: 146 },
  frase: { x: 16, y: 128, w: 568, h: 92 },
};

const STILE = `
.lz-${COMPONENTE} .ka-svg { flex: 0 0 auto; }
.lz-${COMPONENTE} .fr-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .fr-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .fr-esercizio { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .fr-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .fr-casi { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .fr-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .fr-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .fr-caso.sbagliato, .lz-${COMPONENTE} .fr-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .fr-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .fr-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .fr-voce { margin: 3px 0; }
.lz-${COMPONENTE} .fr-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .fr-bottone { margin: 6px 0 10px; width: 100%; justify-content: center; }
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
export const euro = (sc, v) => riempi(sc.testi.valuta, { v: v.toFixed(2).replace(".", sc.testi.decimale) });

/**
 * Minuto per minuto dopo l'allarme, secondo la prima mossa: costo bruciato, lead in attesa, quota della ricetta
 * difettosa e stato della produzione (attiva | in_modifica | spenta). Il danno si ferma al minuto `ferma`.
 */
export function simulaMossa(sc, mossa) {
  const Z = sc.simulazione;
  const ferma = mossa === "correggi" ? Z.minuti_per_correggere : Z.minuti_per_tornare_indietro;
  const minuti = [];
  for (let m = 0; m <= Z.minuti; m++) {
    const costo = Math.min(m, ferma) * Z.costo_al_minuto;
    const lead = mossa === "spegni" ? Math.max(0, m - ferma) * Z.richieste_al_minuto : 0;
    const quota = mossa === "correggi" ? sc.quota_canarino : m >= ferma ? 0 : sc.quota_canarino;
    const stato = mossa === "spegni" && m >= ferma ? "spenta" : mossa === "correggi" && m < ferma ? "in_modifica" : "attiva";
    minuti.push({ m, costo, lead, quota, stato, allarme: mossa === "correggi" ? m < ferma : m < ferma });
  }
  return { minuti, ferma, finale: minuti.at(-1) };
}
const NOMI_CANCELLO = { "corretta|si": "promossa", "difettosa|si": "fermata", "corretta|no": "cieca", "difettosa|no": "regressione" };
/** Come finisce la corsa nel cancello: promossa | fermata | cieca | regressione. */
export function esitoCancello(sc, ricetta, conCaso) {
  const chiave = `${ricetta === sc.versione_corretta ? "corretta" : "difettosa"}|${conCaso ? "si" : "no"}`;
  return NOMI_CANCELLO[chiave];
}
export const passaCancello = (tipo) => tipo !== "fermata";
const frase = (sc, id) => sc.frasi.find((f) => f.id === id) || null;
/** Esito del passo, secondo la fase. */
export function esito(sc, s) {
  const T = sc.testi;
  let tipo, valori = {}, chiave;
  if (s.fase === "mossa") {
    const sim = simulaMossa(sc, s.mossa);
    tipo = s.mossa;
    valori = { m: sim.ferma, c: euro(sc, sim.finale.costo), l: sim.finale.lead };
    chiave = tipo === "indietro" ? (sim.ferma === 1 ? "esito_indietro_1" : "esito_indietro") : `esito_${tipo}`;
  } else if (s.fase === "cancello") {
    tipo = esitoCancello(sc, s.ricetta, s.caso_nel_set);
    valori = { q: sc.quota_canarino };
  } else if (s.fase === "registro") tipo = s.composto ? "composto" : "vuoto";
  else if (s.fase === "frase") {
    const f = frase(sc, s.frase);
    tipo = !f ? "senza_frase" : f.senza_colpe ? "sistema" : "colpa";
    if (f) valori = { a: f.azione };
  } else throw new Error(`fase sconosciuta ${s.fase}`);
  const classe = { correggi: "male", spegni: "avviso", indietro: "ok", promossa: "ok", fermata: "ok", cieca: "avviso", regressione: "male", vuoto: "neutro", composto: "neutro", senza_frase: "neutro", colpa: "avviso", sistema: "ok" }[tipo];
  return { tipo, classe, testo: riempi(T[chiave || `esito_${tipo}`], valori), breve: riempi(T[`breve_${tipo}`], valori) };
}
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.categorie.find((c) => c.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esitoV = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : "sbagliato";
    return { id: c.id, esito: esitoV, testo: riempi(T[`ver_${esitoV}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? T.ver_tutto_giusto : plurale(T, "ver_errori", totali - giuste, { totali }) };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
export const stazione = (i) => ({ x: G.strada.x[i], y: G.strada.y, w: G.strada.w, h: G.strada.h });
export const fermata = (i) => ({ x: G.strada.x[i] + G.strada.w / 2, y: G.strada.y_strada });
export const postoRegistro = (i) => ({ ...G.registro.posti[i], w: G.registro.w_posto, h: G.registro.h_posto });
export const contenitore = (i) => ({ x: G.contenitori.x[i], y: G.contenitori.y, w: G.contenitori.w, h: G.contenitori.h });
/** Da dove parte ogni blocco del registro (centro della zona d'origine). */
export function origine(da) {
  const z = da === "cruscotto" ? G.cruscotto : da === "produzione" ? G.produzione : { x: G.strada.x[0], y: G.strada.y, w: G.strada.x[3] + G.strada.w - G.strada.x[0], h: G.strada.h };
  return { x: z.x + z.w / 2, y: z.y + z.h / 2 };
}
export function limiti() {
  return {
    numero: { max: G.cruscotto.x_lead - G.cruscotto.x - 24, px: PX.numero },
    numero_lead: { max: G.cruscotto.x + G.cruscotto.w - G.cruscotto.x_lead - 8, px: PX.numero },
    etichetta_stazione: { max: G.strada.w - 20, px: PX.testo },
    posto: { max: G.registro.w_posto - G.registro.x_testo - 10, px: PX.testo },
    frase: { max: G.frase.w - 24, righe: 3, px: PX.testo },
    voce: { max: G.voce.w - 24, righe: 3, px: PX.testo },
    contenitore: { max: G.contenitori.w - 16, righe: 3, px: PX.testo },
    banda: { max: G.banda.w - 24, righe: 2, px: PX.testo },
    stato_produzione: { max: G.produzione.w - 24 - 90, px: PX.testo },
  };
}
export function geometriaEtichette(sc) {
  const E = sc.etichette;
  const out = [
    { id: "allarme", x: G.cruscotto.x + 34, y: G.cruscotto.y + 27, anchor: "start", testo: E.allarme, px: PX.testo, grassetto: true, riquadro: box(G.cruscotto) },
    { id: "costo", x: G.cruscotto.x + 12, y: G.cruscotto.y + 56, anchor: "start", testo: E.costo, px: PX.testo, riquadro: box(G.cruscotto) },
    { id: "lead", x: G.cruscotto.x_lead, y: G.cruscotto.y + 56, anchor: "start", testo: E.lead, px: PX.testo, riquadro: box(G.cruscotto) },
    { id: "produzione", x: G.produzione.x + 12, y: G.produzione.y + 22, anchor: "start", testo: E.produzione, px: PX.testo, grassetto: true, riquadro: box(G.produzione) },
    { id: "titolo_registro", x: G.registro.x + 12, y: G.registro.y + 20, anchor: "start", testo: E.titolo_registro, px: PX.testo, grassetto: true, riquadro: box(G.registro) },
  ];
  [E.stazione_ricetta, E.stazione_set, E.stazione_cancello, E.stazione_canarino].forEach((t, i) => out.push({ id: `stazione${i}`, x: G.strada.x[i] + 10, y: G.strada.y + 24, anchor: "start", testo: t, px: PX.testo, grassetto: true, riquadro: box(stazione(i)) }));
  sc.registro.forEach((p, i) => { const r = postoRegistro(i); out.push({ id: `posto_${p.id}`, x: r.x + 10, y: r.y + 18, anchor: "start", testo: p.nome, px: PX.testo, grassetto: true, riquadro: { x0: r.x, x1: r.x + G.registro.x_testo - 4, y0: r.y, y1: r.y + r.h } }); });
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

  const s = { vista: "banco", fase: "mossa", mossa: sc.mosse[0].id, ricetta: sc.versione_corretta, caso_nel_set: true, composto: false, frase: "", comandi: ["mossa"], scelte: {}, verificato: false };
  let ultimo = null;
  let mostrati = 0; // «Decidi tu»: casi gia' spiegati, uno per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  const segMossa = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.mossa }, ...sc.mosse.map((m) => h("button", { "data-v": m.id, onclick: () => cambia({ mossa: m.id }) }, m.nome)));
  zona.mossa = h("div", {}, h("h4", {}, E.mossa), segMossa);
  const segRicetta = h("div", { class: "segmentato", role: "group", "aria-label": E.ricetta }, ...sc.ricette.map((r) => h("button", { "data-v": r, onclick: () => { s.ricetta = r; aggiornaComandi(); } }, r)));
  zona.ricetta = h("div", {}, h("h4", {}, E.ricetta), segRicetta);
  const inCaso = h("input", { type: "checkbox", "aria-label": E.caso_nel_set, onchange: (e) => { s.caso_nel_set = e.target.checked; } });
  zona.caso_nel_set = h("div", {}, h("label", { class: "interruttore" }, h("span", {}, E.caso_nel_set), inCaso), h("button", { class: "btn btn-primario fr-bottone", onclick: () => cambia({}) }, E.manda));
  zona.componi = h("button", { class: "btn btn-primario fr-bottone", onclick: () => cambia({ composto: true }) }, E.componi);
  const segFrase = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.frase }, ...sc.frasi.map((f) => h("button", { "data-v": f.id, onclick: () => cambia({ frase: f.id }) }, f.testo)));
  zona.frase = h("div", {}, h("h4", {}, E.frase), segFrase);
  const tendine = {};
  zona.decidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.categorie.map((k) => h("option", { value: k.id }, k.nome)));
    tendine[c.id] = sel;
    zona.decidi.append(h("label", { class: "fr-scelta" }, h("span", {}, `${riempi(T.caso, { n: i + 1 })}: ${c.testo}`), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario fr-bottone", onclick: () => controlla() }, E.controlla);
  zona.decidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), zona.mossa, zona.ricetta, zona.caso_nel_set, zona.componi, zona.frase, zona.decidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  const riq = (r, ruolo, extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2, ...extra });
  (function costruisci() {
    const et = geometriaEtichette(sc);
    const etichetta = (id, colore) => { const e = et.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: colore }, e.testo); };
    // cruscotto
    V.alto = s_("g", {});
    V.cruscotto = s_("g", {}, riq(G.cruscotto, "errore"));
    V.cruscottoBox = V.cruscotto.firstChild;
    V.sirena = s_("circle", { cx: G.cruscotto.x + 18, cy: G.cruscotto.y + 22, r: 9, fill: C("errore"), stroke: C("carta"), "stroke-width": 2 });
    V.allarmeT = etichetta("allarme", C("errore", "testo"));
    V.costoN = tx({ x: G.cruscotto.x + 12, y: G.cruscotto.y + 90, "font-size": PX.numero, "font-weight": 800, fill: C("errore", "testo") }, " ");
    V.leadN = tx({ x: G.cruscotto.x_lead, y: G.cruscotto.y + 90, "font-size": PX.numero, "font-weight": 800, fill: C("tenue") }, "0");
    V.cruscotto.append(V.sirena, V.allarmeT, etichetta("costo", C("tenue")), etichetta("lead", C("tenue")), V.costoN, V.leadN);
    // produzione
    V.produzione = s_("g", {}, riq(G.produzione, "agente"), etichetta("produzione", C("tenue")));
    V.statoProd = tx({ x: G.produzione.x + G.produzione.w - 12, y: G.produzione.y + 22, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("avviso", "testo") }, " ");
    V.quote = [sc.versione_difettosa, sc.versione_stabile].map((v, i) => {
      const y = G.produzione.y + G.produzione.y_righe[i];
      const W = G.produzione.binario1 - G.produzione.binario0;
      const pieno = s_("rect", { x: G.produzione.binario0, y: y - 11, width: W, height: 14, rx: 5, fill: C(i === 0 ? "errore" : "ok") });
      pieno.style.setProperty("transform-box", "fill-box");
      pieno.style.setProperty("transform-origin", "0% 50%");
      const t = tx({ x: G.produzione.binario1 + 8, y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
      V.produzione.append(tx({ class: "ka-mono", x: G.produzione.x + 12, y, "font-size": PX.testo, "font-weight": 700, fill: C(i === 0 ? "errore" : "ok", "testo") }, v),
        s_("rect", { x: G.produzione.binario0, y: y - 11, width: W, height: 14, rx: 5, fill: C("neutro", "chiaro") }), pieno, t);
      return { pieno, t };
    });
    V.produzione.append(V.statoProd);
    V.alto.append(V.cruscotto, V.produzione);
    // strada
    V.strada = s_("g", {});
    V.strada.append(s_("line", { x1: G.strada.x[0], x2: G.strada.x[3] + G.strada.w, y1: G.strada.y_strada, y2: G.strada.y_strada, stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" }));
    V.stazioni = [0, 1, 2, 3].map((i) => {
      const r = stazione(i);
      const fondo = riq(r, i === 2 ? "agente" : "linea");
      const t2 = tx({ x: r.x + 10, y: r.y + 48, "font-size": PX.testo, fill: C("tenue") }, " ");
      const g = s_("g", {}, fondo, etichetta(`stazione${i}`, C("inchiostro")), t2);
      V.strada.append(g, s_("circle", { cx: fermata(i).x, cy: fermata(i).y, r: 4, fill: C("linea") }));
      return { g, fondo, t2 };
    });
    V.auto = s_("g", { opacity: 0 }, s_("rect", { x: -14, y: -9, width: 28, height: 18, rx: 6, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }));
    V.autoFondo = V.auto.firstChild;
    R.posiziona(V.auto, { x: G.strada.x[0] + 6, y: G.strada.y_strada });
    V.strada.append(V.auto);
    // registro
    V.registro = s_("g", {}, riq(G.registro, "agente"), etichetta("titolo_registro", C("agente", "testo")));
    V.posti = sc.registro.map((p, i) => {
      const r = postoRegistro(i);
      const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5, "stroke-dasharray": "5 4" });
      const t = tx({ x: r.x + G.registro.x_testo, y: r.y + 18, "font-size": PX.testo, fill: C("tenue") }, " ");
      V.registro.append(fondo, etichetta(`posto_${p.id}`, C("inchiostro")), t);
      return { fondo, t, r, p };
    });
    // decidi: voce corrente e tre contenitori
    V.decidi = s_("g", { opacity: 0 });
    V.voceBox = riq(G.voce, "azione");
    V.voceT = s_("g", {});
    V.decidi.append(V.voceBox, V.voceT);
    V.contenitori = sc.categorie.map((k, i) => {
      const r = contenitore(i);
      const ruolo = k.id === "azione" ? "ok" : k.id === "proposito" ? "neutro" : "avviso";
      const righe = kit.aCapoPx(k.nome, PX.testo, limiti().contenitore.max, { grassetto: true }).slice(0, 3);
      const pila = s_("g", {});
      V.decidi.append(riq(r, ruolo, { fill: C(ruolo, "chiaro") }), tx({ x: r.x + 8, y: r.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, righe), pila);
      return { r, ruolo, pila, n: 0, righe: righe.length };
    });
    V.mobili = s_("g", {});
    V.banda = s_("rect", { x: G.banda.x, y: G.banda.y, width: G.banda.w, height: G.banda.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    V.bandaT = s_("g", {});
    cam.append(V.alto, V.strada, V.registro, V.decidi, V.banda, V.bandaT, V.mobili);
  })();
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, classe) {
    V.bandaT.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore" }[classe];
    V.banda.style.setProperty("stroke", ruolo ? C(ruolo) : C("linea"));
    if (!testo) return Promise.resolve(true);
    const righe = kit.aCapoPx(testo, PX.testo, limiti().banda.max, { grassetto: true }).slice(0, 2);
    const t = tx({ x: G.banda.x + 12, y: G.banda.y + (righe.length === 1 ? 23 : 15), "font-size": PX.testo, "font-weight": 800, fill: ruolo ? C(ruolo, "testo") : C("tenue") }, righe);
    V.bandaT.append(t);
    return R.anima(t, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviMinuto(x) {
    V.costoN.textContent = euro(sc, x.costo);
    V.leadN.textContent = String(x.lead);
    V.leadN.setAttribute("fill", x.lead ? C("avviso", "testo") : C("tenue"));
    const quote = [x.stato === "spenta" ? 0 : x.quota, x.stato === "spenta" ? 0 : 100 - x.quota];
    V.quote.forEach((q, i) => { q.pieno.style.setProperty("transform", `scaleX(${quote[i] / 100})`); q.t.textContent = riempi(T.quota, { q: quote[i] }); });
    V.statoProd.textContent = x.stato === "spenta" ? E.spento : x.stato === "in_modifica" ? E.in_modifica : " ";
    V.statoProd.setAttribute("fill", x.stato === "spenta" ? C("neutro", "testo") : C("avviso", "testo"));
    V.sirena.style.setProperty("fill", x.allarme ? C("errore") : x.stato === "spenta" ? C("neutro") : C("ok"));
    V.allarmeT.textContent = x.allarme ? E.allarme : E.allarme_spento;
    V.allarmeT.setAttribute("fill", x.allarme ? C("errore", "testo") : C("ok", "testo"));
    V.cruscottoBox.style.setProperty("stroke", x.allarme ? C("errore") : C("linea"));
  }
  function scriviStrada(st, raggiunte) {
    const tipo = esitoCancello(sc, st.ricetta, st.caso_nel_set);
    const testi = [st.ricetta, st.caso_nel_set ? E.con_caso : E.senza_caso, raggiunte > 2 ? (passaCancello(tipo) ? E.verde : E.rosso) : " ", raggiunte > 3 ? riempi(T.quota, { q: sc.quota_canarino }) : " "];
    V.stazioni.forEach((x, i) => {
      x.t2.textContent = testi[i];
      x.t2.setAttribute("fill", i === 1 && !st.caso_nel_set ? C("avviso", "testo") : i === 2 && raggiunte > 2 ? C(passaCancello(tipo) ? "ok" : "errore", "testo") : C("tenue"));
      x.fondo.style.setProperty("stroke", i === 2 && raggiunte > 2 ? C(passaCancello(tipo) ? "ok" : "errore") : i === 1 && !st.caso_nel_set ? C("avviso") : i < raggiunte ? C("azione") : C("linea"));
      x.fondo.style.setProperty("stroke-dasharray", i === 1 && !st.caso_nel_set ? "5 4" : "none");
    });
  }
  function scriviRegistro(composto, idFrase) {
    const f = frase(sc, idFrase);
    V.posti.forEach((x) => {
      const pieno = x.p.da ? composto : !!f;
      const testo = x.p.da ? x.p.testo : f ? f.azione : x.p.testo;
      const ruolo = x.p.da ? "agente" : f ? (f.senza_colpe ? "ok" : "errore") : "linea";
      x.t.textContent = pieno ? testo : " ";
      x.t.setAttribute("fill", ruolo === "linea" ? C("tenue") : C(ruolo === "agente" ? "inchiostro" : ruolo, "testo"));
      x.fondo.style.setProperty("fill", pieno ? (ruolo === "errore" ? C("errore", "chiaro") : ruolo === "ok" ? C("ok", "chiaro") : C("carta")) : C("fondo"));
      x.fondo.style.setProperty("stroke", pieno ? C(ruolo === "agente" ? "agente" : ruolo) : C("linea"));
      x.fondo.style.setProperty("stroke-dasharray", pieno && ruolo !== "errore" ? "none" : "5 4");
    });
  }
  const zone = () => [V.alto, V.strada, V.registro];
  function fuoco(st) {
    if (s.vista === "decidi") return [];
    return st.fase === "mossa" ? [V.alto] : st.fase === "cancello" ? [V.strada] : [V.registro];
  }
  function aggiornaComandi() {
    const vis = new Set(s.vista === "decidi" ? ["decidi"] : s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    segMossa.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.mossa)));
    segRicetta.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.ricetta)));
    segFrase.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.frase)));
    inCaso.checked = s.caso_nel_set;
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "fr-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "fr-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, s.vista === "decidi" ? E.titolo_decidi : E.titolo_destra)];
    if (s.vista === "decidi") {
      const v = s.verificato ? verifica(sc, s) : null;
      const finito = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${finito ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, finito ? v.sintesi : v ? riempi(T.rivelate, { n: mostrati, totale: v.totali }) : E.consegna_decidi)));
      if (v) figli.push(h("div", { class: "fr-casi" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `fr-caso ${r.esito}` }, r.testo))));
    } else {
      const e = ultimo || esito(sc, s);
      figli.push(h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)));
    }
    figli.push(h("p", { class: "fr-nota" }, E.illustrativi), schedaLegenda(), h("div", { class: "fr-regola" }, E.regola_finale), h("div", { class: "fr-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function scriviVoce(i) {
    const c = sc.casi[i];
    const righe = kit.aCapoPx(c.testo, PX.testo, limiti().voce.max, { grassetto: true }).slice(0, 3);
    V.voceT.replaceChildren(tx({ x: G.voce.x + 12, y: G.voce.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, riempi(E.voce_corrente, { n: i + 1, totale: sc.casi.length })),
      tx({ x: G.voce.x + 12, y: G.voce.y + 46, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, righe));
  }
  function disegnaFermo() {
    V.mobili.replaceChildren();
    const decidi = s.vista === "decidi";
    for (const z of [V.strada, V.registro]) z.style.setProperty("display", decidi ? "none" : "inline");
    V.decidi.setAttribute("opacity", decidi ? "1" : "0");
    V.contenitori.forEach((c) => { c.pila.replaceChildren(); c.n = 0; });
    if (decidi) scriviVoce(0);
    const fermo = s.fase === "mossa" ? simulaMossa(sc, s.mossa).minuti[0] : simulaMossa(sc, "indietro").finale;
    scriviMinuto(fermo);
    scriviStrada(s, s.fase === "cancello" ? 0 : 4);
    scriviRegistro(s.composto, s.frase);
    V.auto.setAttribute("opacity", "0");
    const f = fuoco(s);
    for (const z of zone()) z.style.setProperty("opacity", !f.length || f.includes(z) ? "1" : String(kit.SCENA.sbiadito));
    scriviBanda(null);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  async function animaMossa(st) {
    const sim = simulaMossa(sc, st.mossa);
    const passo = D.breve * 0.55;
    scriviMinuto(sim.minuti[0]);
    for (const x of sim.minuti.slice(1)) {
      const prima = sim.minuti[x.m - 1];
      if (!(await R.attendi(passo))) return false;
      scriviMinuto(x);
      if (x.quota !== prima.quota || x.stato !== prima.stato) {
        // il momento della mossa: le quote scorrono, la spia cambia
        const q = [x.stato === "spenta" ? 0 : x.quota, x.stato === "spenta" ? 0 : 100 - x.quota];
        const pq = [prima.stato === "spenta" ? 0 : prima.quota, prima.stato === "spenta" ? 0 : 100 - prima.quota];
        const ok = await Promise.all(V.quote.map((v, i) => R.anima(v.pieno, [{ transform: `scaleX(${pq[i] / 100})` }, { transform: `scaleX(${q[i] / 100})` }], { durata: D.lunga, curva: kit.CURVE.muove })));
        if (!ok.every(Boolean)) return false;
        R.pulsa(V.sirena, { scala: 1.4 });
      }
      if (x.allarme && x.m % 5 === 0) R.scuoti(V.cruscotto, { ampiezza: 3 });
      if (x.lead && x.m % 4 === 0) R.pulsa(V.leadN, { scala: 1.15 });
    }
    return true;
  }
  async function animaCancello(st) {
    const tipo = esitoCancello(sc, st.ricetta, st.caso_nel_set);
    scriviStrada(st, 0);
    V.autoFondo.style.setProperty("fill", st.ricetta === sc.versione_corretta ? C("azione") : C("errore"));
    V.autoFondo.style.setProperty("stroke", C("carta"));
    V.autoFondo.style.setProperty("stroke-width", "2");
    V.auto.setAttribute("opacity", "1");
    const flusso = R.nastro(V.strada.firstChild, { tratteggio: [10, 8] });
    let da = { x: G.strada.x[0] + 6, y: G.strada.y_strada };
    for (let i = 0; i < 4; i++) {
      const a = fermata(i);
      const tr = kit.tracciato([{ linea: [da, a] }]);
      if (i === 2 && !passaCancello(tipo)) {
        // il caso dell'incidente fallisce: la sbarra resta chiusa e la ricetta rimbalza indietro
        const ok = await R.rimbalza(V.auto, tr, { fino: 0.9, suUrto: () => { scriviStrada(st, 3); R.scuoti(V.stazioni[2].g); } });
        flusso.ferma();
        return ok;
      }
      if (!(await R.viaggia(V.auto, tr))) { flusso.ferma(); return false; }
      scriviStrada(st, i + 1);
      if (i === 1 && st.caso_nel_set) { V.autoFondo.style.setProperty("stroke", C("dato", "testo")); V.autoFondo.style.setProperty("stroke-width", "4"); }
      await R.pulsa(V.stazioni[i].g, { scala: 1.04 });
      da = a;
    }
    flusso.ferma();
    return true;
  }
  async function animaRegistro(st) {
    scriviRegistro(false, "");
    if (!st.composto) return true;
    for (const x of V.posti.filter((y) => y.p.da)) {
      const o = origine(x.p.da);
      const blocco = s_("g", {}, s_("rect", { x: -40, y: -14, width: 80, height: 28, rx: 6, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 }));
      V.mobili.append(blocco);
      const a = { x: x.r.x + x.r.w / 2, y: x.r.y + x.r.h / 2 };
      const tr = kit.tracciato([{ cubica: [o, { x: o.x, y: o.y + 60 }, { x: a.x, y: a.y - 60 }, a] }]);
      R.posiziona(blocco, tr.inizio);
      const sorgente = x.p.da === "cruscotto" ? V.cruscotto : x.p.da === "produzione" ? V.produzione : V.strada;
      R.pulsa(sorgente, { scala: 1.02 });
      if (!(await R.viaggia(blocco, tr))) return false;
      blocco.remove();
      x.t.textContent = x.p.testo;
      x.t.setAttribute("fill", C("inchiostro"));
      x.fondo.style.setProperty("fill", C("carta"));
      x.fondo.style.setProperty("stroke", C("agente"));
      x.fondo.style.setProperty("stroke-dasharray", "none");
      await R.anima(x.t, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    }
    return true;
  }
  async function animaFrase(st) {
    scriviRegistro(true, "");
    const f = frase(sc, st.frase);
    if (!f) return true;
    // la frase compare sopra la strada, poi l'azione che ne nasce vola nel registro
    const g = s_("g", {});
    const righe = kit.aCapoPx(f.testo, PX.testo, limiti().frase.max, { grassetto: true }).slice(0, 3);
    const ruolo = f.senza_colpe ? "ok" : "errore";
    g.append(s_("rect", { x: G.frase.x, y: G.frase.y, width: G.frase.w, height: G.frase.h, rx: 12, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2.5 }),
      tx({ x: G.frase.x + 12, y: G.frase.y + 28, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, righe));
    V.mobili.append(g);
    V.strada.style.setProperty("opacity", "0.15");
    if (!(await R.anima(g, [{ opacity: 0, translate: "0px -8px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    if (!f.senza_colpe) await R.scuoti(g);
    const x = V.posti.find((y) => !y.p.da);
    const blocco = s_("g", {}, s_("rect", { x: -40, y: -14, width: 80, height: 28, rx: 6, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2, "stroke-dasharray": f.senza_colpe ? "none" : "5 4" }));
    V.mobili.append(blocco);
    const o = { x: G.frase.x + G.frase.w / 2, y: G.frase.y + G.frase.h };
    const a = { x: x.r.x + x.r.w / 2, y: x.r.y + x.r.h / 2 };
    const tr = kit.tracciato([{ cubica: [o, { x: o.x, y: o.y + 50 }, { x: a.x, y: a.y - 50 }, a] }]);
    R.posiziona(blocco, tr.inizio);
    if (!(await R.viaggia(blocco, tr))) return false;
    blocco.remove();
    scriviRegistro(true, st.frase);
    return R.pulsa(x.fondo, { scala: 1.03 });
  }
  async function esegui(st, annota) {
    R.annulla();
    V.mobili.replaceChildren();
    ultimo = null;
    scriviBanda(null);
    disegnaDestra();
    const f = fuoco(st);
    await R.evidenzia(f, zone());
    let ok;
    if (st.fase === "mossa") ok = await animaMossa(st);
    else if (st.fase === "cancello") ok = await animaCancello(st);
    else if (st.fase === "registro") ok = await animaRegistro(st);
    else ok = await animaFrase(st);
    if (!ok) return false;
    const e = esito(sc, st);
    ultimo = e;
    await scriviBanda(e.breve, e.classe);
    disegnaDestra();
    return annota;
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» mostra il primo caso e la sua spiegazione, ogni pressione dopo
   * («Mostra la prossima») il successivo; dopo l'ultimo compare il conto delle giuste. Nessuna attesa a tempo fra un caso
   * e l'altro. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si ripete alla pressione
   * dopo (il numero del comando, giroDecidi, dice se questo e' ancora l'ultimo).
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && mostrati >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; mostrati = 0; }
    const i = mostrati;
    const mio = ++giroDecidi;
    const v = verifica(sc, s);
    // i contenitori ripartono dalle voci gia' spiegate (ferme); la voce di questo comando ci vola dentro
    const posto = (cont) => ({ x: cont.r.x + cont.r.w / 2, y: cont.r.y + 30 + cont.righe * INTERLINEA + cont.n * 20 });
    // bordo della voce: chiaro se la risposta dello studente era giusta, tratteggiato se no (mai rosso: R16)
    const nellaPila = (k, a, giusta) => s_("rect", { x: a.x - 70, y: a.y - 8, width: 140, height: 16, rx: 5, fill: C(V.contenitori[k].ruolo), stroke: giusta ? C("carta") : C("inchiostro"), "stroke-width": 2, "stroke-dasharray": giusta ? "none" : "5 3" });
    V.contenitori.forEach((c) => { c.pila.replaceChildren(); c.n = 0; });
    for (let p = 0; p < i; p++) {
      const k = sc.categorie.findIndex((c) => c.id === sc.casi[p].migliore);
      const cont = V.contenitori[k];
      cont.pila.append(nellaPila(k, posto(cont), v.righe[p].esito === "giusto"));
      cont.n += 1;
    }
    const caso = sc.casi[i];
    scriviVoce(i);
    disegnaDestra();
    if (!(await R.pulsa(V.voceBox, { scala: 1.02 }))) return false;
    const k = sc.categorie.findIndex((c) => c.id === caso.migliore);
    const cont = V.contenitori[k];
    const a = posto(cont);
    const gettone = s_("g", {}, s_("rect", { x: -70, y: -8, width: 140, height: 16, rx: 5, fill: C(cont.ruolo), stroke: C("carta"), "stroke-width": 1.5 }));
    V.mobili.append(gettone);
    const o = { x: G.voce.x + G.voce.w / 2, y: G.voce.y + G.voce.h - 8 };
    const tr = kit.tracciato([{ cubica: [o, { x: o.x, y: o.y + 40 }, { x: a.x, y: a.y - 40 }, a] }]);
    R.posiziona(gettone, tr.inizio);
    const volato = await R.viaggia(gettone, tr);
    gettone.remove();
    if (!volato) return false;
    cont.pila.append(nellaPila(k, a, v.righe[i].esito === "giusto"));
    cont.n += 1;
    if (!(await scriviBanda(sc.categorie[k].nome, v.righe[i].esito === "giusto" ? "ok" : "neutro"))) return false;
    if (mio !== giroDecidi) return false;
    mostrati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    Object.assign(s, diff);
    s.verificato = false;
    aggiornaComandi();
    return esegui({ ...s }, true);
  }
  function scegli(id, valore) {
    mostrati = 0;
    giroDecidi += 1;
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.scelte = { ...(nuovo.scelte || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!FASI.includes(nuovo.fase)) throw new Error(`stato_animazione: fase sconosciuta «${nuovo.fase}»`);
    if (!sc.mosse.some((m) => m.id === nuovo.mossa)) throw new Error(`stato_animazione: mossa sconosciuta «${nuovo.mossa}»`);
    if (!sc.ricette.includes(nuovo.ricetta)) throw new Error(`stato_animazione: ricetta sconosciuta «${nuovo.ricetta}»`);
    if (nuovo.frase && !frase(sc, nuovo.frase)) throw new Error(`stato_animazione: frase sconosciuta «${nuovo.frase}»`);
    for (const k of ["caso_nel_set", "composto", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const [id, r] of Object.entries(nuovo.scelte)) if (!sc.casi.some((c) => c.id === id) || !sc.categorie.some((k) => k.id === r)) throw new Error(`stato_animazione: scelta non valida «${id}»`);
    R.annulla();
    Object.assign(s, nuovo);
    ultimo = null;
    mostrati = s.verificato ? sc.casi.length : 0;
    giroDecidi += 1;
    disegnaFermo();
    if (s.vista === "decidi") return;
    // all'apertura del passo la scena parte da sola: la mossa scelta corre, la frase scelta genera la sua azione
    if (s.fase === "mossa" || (s.fase === "frase" && s.frase)) esegui({ ...s }, false);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, stato: s, esito: () => esito(sc, s), verifica: () => verifica(sc, s), regia: R, controlla },
  };
}
