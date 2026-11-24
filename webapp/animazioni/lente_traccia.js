// Lezione interattiva "Leggere tutta la traccia, confrontare ricette" (PO8.3, approfondimento C di O8; componente
// lente_traccia), con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). In alto la
// luce dell'allarme, i filtri sulle tracce e il contatore; sotto, la scena cambia con il passo:
//  - elenco: le tracce come barre lunghe quanto la loro durata; i filtri le spengono, il contatore scende contando;
//  - albero: la traccia aperta; le righe ripetute si raggruppano in due pile che contano (×23, ×24), la prima riga
//    rossa si apre con il suo messaggio d'errore (la telecamera ci stringe sopra);
//  - catena: le tre voci volano ai posti sintomo / primo errore / causa radice; la catena regge o si spezza al primo
//    anello sbagliato, con il perche';
//  - confronto: accanto alla 1.4.0 lunga e rossa cresce la 1.3.0 corta e verde; si illumina la regola tolta;
//  - casi: il caso scelto entra nei casi di prova e ne parte una copia verso ogni ricetta: passa o non passa.
// «Decidi tu»: una traccia per comando, il segno scende riga per riga fino alla prima rossa (mai a tempo). La finestra 4
// mostra sempre la legenda. Testi e dati dallo scenario.

const COMPONENTE = "lente_traccia";
const VISTE = ["banco", "decidi"];
const FASI = ["elenco", "albero", "catena", "confronto", "conferma"];
const COMANDI = ["filtri", "lente", "eccezione", "catena", "affianca", "caso", "decidi"];
const PX = { testo: 14, nome: 15 };
const INTERLINEA = 18;

export const VIEWBOX = { w: 600, h: 430 };
export const GEO = {
  allarme: { x: 8, y: 8, w: 172, h: 64 },
  chip: { x0: 192, y: 12, h: 26, scarto: 8, margine: 10 },
  contatore: { x: 192, y: 62 },
  banda: { x: 8, y: 388, w: 584, h: 38 },
  elenco: { y0: 86, passo: 37, alto: 30, x0: 16, x1: 584, barra0: 330, barra1: 536 },
  albero: { y0: 90, passo: 34, x_nome: 16, rientro: 16, barra0: 284, barra1: 576, alto: 16, box: { x: 16, y: 298, w: 568, h: 84 } },
  catena: { x: [16, 212, 408], w: 176, y_titolo: 120, y: 130, h: 92, y_pila: 300 },
  confronto: { x0: 130, x1: 576, y_rossa: 112, y_verde: 192, passo_verde: 20, alto: 14, box: { x: 16, y: 290, w: 568, h: 90 } },
  conferma: { set: { x: 16, y: 100, w: 196, h: 200 }, stazioni: [{ x: 330, y: 100, w: 254, h: 80 }, { x: 330, y: 220, w: 254, h: 80 }] },
  decidi: { y0: 100, passo: 44, x_nome: 40, barra0: 304, barra1: 576, alto: 18 },
};

const STILE = `
.lz-${COMPONENTE} .ka-svg { flex: 0 0 auto; }
.lz-${COMPONENTE} .lt-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .lt-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .lt-esercizio { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .lt-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .lt-casi { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .lt-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .lt-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .lt-caso.sbagliato, .lz-${COMPONENTE} .lt-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .lt-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .lt-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .lt-voce { margin: 3px 0; }
.lz-${COMPONENTE} .lt-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .lt-bottone { margin: 6px 0 10px; width: 100%; justify-content: center; }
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
const decimale = (sc, v) => String(v).replace(".", sc.testi.decimale || ".");
/** Una traccia passa i filtri accesi? */
export function passaFiltri(sc, filtri, t) {
  return sc.filtri.every((f) => {
    if (!filtri[f.id]) return true;
    const v = t[f.campo];
    if ("uguale" in f) return v === f.uguale;
    if ("al_massimo" in f) return v <= f.al_massimo;
    if ("oltre" in f) return v > f.oltre;
    throw new Error(`filtro senza regola: ${f.id}`);
  });
}
/** Chiave dei filtri accesi nell'ordine dello scenario (per i conteggi dichiarati). */
export const chiaveFiltri = (sc, filtri) => sc.filtri.filter((f) => filtri[f.id]).map((f) => f.id).join("+");
export function conteggio(sc, filtri) {
  const n = sc.conteggi[chiaveFiltri(sc, filtri)];
  if (typeof n !== "number") throw new Error(`conteggio mancante per «${chiaveFiltri(sc, filtri)}»`);
  return n;
}
/** Esito della catena dei cartellini: incompleta | regge | spezzata (con il primo posto sbagliato). */
export function esitoCatena(sc, catena) {
  if (sc.posti_catena.some((p) => !catena[p.id])) return { tipo: "incompleta" };
  const sbagliato = sc.posti_catena.find((p) => catena[p.id] !== p.giusta);
  return sbagliato ? { tipo: "spezzata", posto: sbagliato } : { tipo: "regge" };
}
const traccia = (sc, id) => { const t = sc.tracce.find((x) => x.id === id); if (!t) throw new Error(`traccia sconosciuta ${id}`); return t; };
/** Esito del passo, secondo la fase: tipo, classe (ok/avviso/male/neutro), testo e breve. */
export function esito(sc, s) {
  const T = sc.testi;
  let tipo, valori = {};
  const inc = traccia(sc, sc.traccia_incidente);
  if (s.fase === "elenco") {
    const n = conteggio(sc, s.filtri);
    tipo = n === 1 ? "trovata" : "elenco";
    valori = { n, tot: sc.conteggi[""], v: inc.versione, m: inc.minuti_fa, c: inc.chiamate, s: decimale(sc, inc.durata_s) };
  } else if (s.fase === "albero") {
    tipo = s.eccezione ? "eccezione" : s.lente ? "pila" : "lunga";
    valori = { n: sc.span_totali, s: sc.ripetizioni.strumento, m: sc.ripetizioni.modello, e: `${sc.eccezione.tipo}: ${sc.eccezione.messaggio}`, l: sc.lead_incidente };
  } else if (s.fase === "catena") {
    const c = esitoCatena(sc, s.catena);
    tipo = c.tipo;
    if (c.posto) valori = { posto: c.posto.nome, perche: T[`perche_${c.posto.id}`] };
  } else if (s.fase === "confronto") {
    tipo = s.affianca ? "differenza" : "sola";
    const st = sc.traccia_stabile;
    valori = { vs: sc.versione_stabile, d: decimale(sc, st[0].fine), r: sc.regola_tolta };
  } else if (s.fase === "conferma") {
    tipo = casoValutazione(sc, s.caso).difettosa_passa ? "ipotesi" : "confermata";
    valori = { l: sc.lead_incidente };
  } else throw new Error(`fase sconosciuta ${s.fase}`);
  const classe = { trovata: "ok", eccezione: "ok", regge: "ok", differenza: "ok", confermata: "ok", pila: "ok", spezzata: "male", ipotesi: "avviso", incompleta: "neutro", elenco: "neutro", lunga: "neutro", sola: "neutro" }[tipo];
  return { tipo, classe, testo: riempi(T[`esito_${tipo}`], valori), breve: riempi(T[`breve_${tipo}`], valori) };
}
export function casoValutazione(sc, id) { const c = sc.casi_valutazione.find((x) => x.id === id); if (!c) throw new Error(`caso sconosciuto ${id}`); return c; }
/** Indice dello span da cui parte il guasto: il primo rosso che non e' la radice. */
export const primoRosso = (caso) => caso.righe.findIndex((r, i) => i > 0 && r.rosso);
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.casi.map((c, i) => {
    const giusta = primoRosso(c);
    const scelta = s.scelte[c.id];
    const esitoV = scelta === undefined || scelta === "" ? "vuoto" : Number(scelta) === giusta ? "giusto" : "sbagliato";
    return { id: c.id, esito: esitoV, testo: riempi(T[`ver_${esitoV}`], { n: i + 1, migliore: c.righe[giusta].nome, spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali }) };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
/** Riquadri dei tre filtri (gettoni) in alto, larghi quanto il loro testo. */
export function riquadriChip(sc, kit) {
  let x = G.chip.x0;
  return sc.filtri.map((f) => {
    const w = Math.ceil(kit.larghezzaStimata(sc.etichette[`chip_${f.id}`], PX.testo, { grassetto: true }) + 2 * G.chip.margine);
    const r = { id: f.id, x, y: G.chip.y, w, h: G.chip.h };
    x += w + G.chip.scarto;
    return r;
  });
}
export const yElenco = (i) => G.elenco.y0 + i * G.elenco.passo;
export function barraElenco(sc, t) {
  const max = Math.max(...sc.tracce.map((x) => x.durata_s));
  return { x: G.elenco.barra0, w: Math.max(4, (t.durata_s / max) * (G.elenco.barra1 - G.elenco.barra0)) };
}
export const yAlbero = (i) => G.albero.y0 + i * G.albero.passo;
export function barraAlbero(sc, sp) {
  const max = sc.albero[0].fine;
  const W = G.albero.barra1 - G.albero.barra0;
  return { x: G.albero.barra0 + (sp.inizio / max) * W, w: Math.max(4, ((sp.fine - sp.inizio) / max) * W) };
}
/** Posizione di un posto della catena e del cartellino nella pila in basso. */
export const posto = (i) => ({ x: G.catena.x[i], y: G.catena.y, w: G.catena.w, h: G.catena.h });
export const inPila = (i) => ({ x: G.catena.x[i] + 20, y: G.catena.y_pila, w: G.catena.w - 40, h: 44 });
export function limiti() {
  return {
    contatore: { max: VIEWBOX.w - 8 - G.contatore.x, px: PX.nome },
    riga_elenco: { max: G.elenco.barra0 - G.elenco.x0 - 18, px: PX.testo },
    nome_albero: { max: G.albero.barra0 - 6, px: PX.testo },
    cartellino: { max: G.catena.w - 16, righe: 3, px: PX.testo },
    banda: { max: G.banda.w - 24, righe: 2, px: PX.testo },
    gettone: { max: G.conferma.set.w - 28, righe: 3, px: PX.testo },
    diff: { max: G.confronto.box.w - 24, righe: 2, px: PX.testo },
    nome_decidi: { max: G.decidi.barra0 - G.decidi.x_nome - 8, px: PX.testo },
    box_eccezione: { max: G.albero.box.w - 24, px: PX.testo },
  };
}
/** Etichette fisse (sempre visibili) per il disegno e le prove dei bordi. */
export function geometriaEtichette(sc, kit) {
  const out = [
    { id: "allarme", x: G.allarme.x + 38, y: G.allarme.y + 27, anchor: "start", testo: sc.allarme, px: PX.testo, mono: true, grassetto: true, riquadro: box(G.allarme) },
    { id: "allarme_stato", x: G.allarme.x + 38, y: G.allarme.y + 48, anchor: "start", testo: sc.etichette.allarme_stato, px: PX.testo, grassetto: true, riquadro: box(G.allarme) },
  ];
  for (const r of riquadriChip(sc, kit)) out.push({ id: `chip_${r.id}`, x: r.x + G.chip.margine, y: r.y + 18, anchor: "start", testo: sc.etichette[`chip_${r.id}`], px: PX.testo, grassetto: true, riquadro: box(r) });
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
  const RUOLO = { agente: "agente", modello: "ragiona", strumento: "azione" };

  const s = { vista: "banco", fase: "elenco", filtri: { versione: false, tempo: false, chiamate: false }, lente: false, eccezione: false, catena: {}, affianca: false, caso: sc.casi_valutazione[0].id, comandi: ["filtri"], scelte: {}, verificato: false };
  let ultimo = null;
  let mostrati = 0; // «Decidi tu»: casi gia' spiegati, uno per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'
  let bozzaCatena = {};

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  const interruttore = (testo, su) => {
    const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) });
    return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp };
  };
  const inFiltri = {};
  for (const f of sc.filtri) inFiltri[f.id] = interruttore(E[`filtro_${f.id}`], (v) => cambia({ filtri: { ...s.filtri, [f.id]: v } }));
  zona.filtri = h("div", {}, h("h4", {}, E.filtri), ...sc.filtri.map((f) => inFiltri[f.id].nodo));
  const inLente = interruttore(E.lente, (v) => cambia({ lente: v }));
  const inEcc = interruttore(E.eccezione, (v) => cambia({ eccezione: v }));
  zona.lente = inLente.nodo;
  zona.eccezione = inEcc.nodo;
  const tendineCatena = {};
  zona.catena = h("div", {}, h("h4", {}, E.catena));
  for (const p of sc.posti_catena) {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_posto, { posto: p.nome }), onchange: (e) => { bozzaCatena = { ...bozzaCatena, [p.id]: e.target.value }; if (!e.target.value) delete bozzaCatena[p.id]; } },
      h("option", { value: "" }, E.scegli), ...sc.voci_catena.map((v) => h("option", { value: v.id }, v.testo)));
    tendineCatena[p.id] = sel;
    zona.catena.append(h("label", { class: "lt-scelta" }, h("span", {}, p.nome), sel));
  }
  zona.catena.append(h("button", { class: "btn btn-primario lt-bottone", onclick: () => cambia({ catena: { ...bozzaCatena } }) }, E.appendi));
  const inAffianca = interruttore(E.affianca, (v) => cambia({ affianca: v }));
  zona.affianca = inAffianca.nodo;
  const segCaso = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.caso },
    ...sc.casi_valutazione.map((c) => h("button", { "data-v": c.id, onclick: () => { s.caso = c.id; aggiornaComandi(); } }, c.nome)));
  zona.caso = h("div", {}, h("h4", {}, E.caso), segCaso, h("button", { class: "btn btn-primario lt-bottone", onclick: () => cambia({ caso: s.caso }) }, E.aggiungi));
  const tendine = {};
  zona.decidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...c.righe.map((r, k) => h("option", { value: String(k) }, r.nome)));
    tendine[c.id] = sel;
    zona.decidi.append(h("label", { class: "lt-scelta" }, h("span", {}, riempi(T.caso, { n: i + 1 })), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario lt-bottone", onclick: () => controlla() }, E.controlla);
  zona.decidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), zona.filtri, zona.lente, zona.eccezione, zona.catena, zona.affianca, zona.caso, zona.decidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  (function costruisci() {
    V.allarme = s_("g", {}, s_("rect", { x: G.allarme.x, y: G.allarme.y, width: G.allarme.w, height: G.allarme.h, rx: 12, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 2 }));
    V.spia = s_("circle", { cx: G.allarme.x + 20, cy: G.allarme.y + 32, r: 11, fill: C("errore"), stroke: C("carta"), "stroke-width": 2 });
    V.allarme.append(V.spia);
    for (const e of geometriaEtichette(sc, kit).filter((x) => x.id.startsWith("allarme"))) V.allarme.append(tx({ class: e.mono ? "ka-mono" : null, x: e.x, y: e.y, "font-size": e.px, "font-weight": 800, fill: C("errore", "testo") }, e.testo));
    V.chip = {};
    V.chipG = s_("g", {});
    for (const r of riquadriChip(sc, kit)) {
      const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 13, fill: C("carta"), stroke: C("neutro"), "stroke-width": 1.5, "stroke-dasharray": "5 4" });
      const t = tx({ x: r.x + G.chip.margine, y: r.y + 18, "font-size": PX.testo, "font-weight": 700, fill: C("neutro", "testo") }, E[`chip_${r.id}`]);
      V.chipG.append(fondo, t);
      V.chip[r.id] = { fondo, t };
    }
    V.contatore = tx({ x: G.contatore.x, y: G.contatore.y, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, " ");
    V.palco = s_("g", {});
    V.banda = s_("rect", { x: G.banda.x, y: G.banda.y, width: G.banda.w, height: G.banda.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    V.bandaT = s_("g", {});
    V.mobili = s_("g", {});
    cam.append(V.allarme, V.chipG, V.contatore, V.palco, V.banda, V.bandaT, V.mobili);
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
    const t = tx({ x: G.banda.x + 12, y: G.banda.y + (righe.length === 1 ? 24 : 15), "font-size": PX.testo, "font-weight": 800, fill: ruolo ? C(ruolo, "testo") : C("tenue") }, righe);
    V.bandaT.append(t);
    return R.anima(t, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviChip(filtri) {
    for (const f of sc.filtri) {
      const on = !!filtri[f.id];
      const v = V.chip[f.id];
      v.fondo.style.setProperty("fill", on ? C("dato", "chiaro") : C("carta"));
      v.fondo.style.setProperty("stroke", on ? C("dato") : C("neutro"));
      v.fondo.style.setProperty("stroke-dasharray", on ? "none" : "5 4");
      v.t.setAttribute("fill", on ? C("dato", "testo") : C("neutro", "testo"));
    }
  }
  const nomeRipetuto = (nome, n) => riempi(T.ripetuto, { nome, n });
  function disegnaElenco(filtri) {
    V.palco.replaceChildren();
    V.card = {};
    sc.tracce.forEach((t, i) => {
      const y = yElenco(i);
      const b = barraElenco(sc, t);
      const passa = passaFiltri(sc, filtri, t);
      const solo = passa && conteggio(sc, filtri) === 1;
      const g = s_("g", { opacity: passa ? 1 : 0.18 });
      const fondo = s_("rect", { x: G.elenco.x0, y, width: G.elenco.x1 - G.elenco.x0, height: G.elenco.alto, rx: 8, fill: C("carta"), stroke: solo ? C("errore") : C("linea"), "stroke-width": solo ? 3 : 1.5 });
      const lungo = t.chiamate > sc.filtri.find((f) => "oltre" in f).oltre;
      g.append(fondo, tx({ x: G.elenco.x0 + 10, y: y + 20, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, riempi(T.riga_traccia, { v: t.versione, m: t.minuti_fa, c: t.chiamate })),
        s_("rect", { x: b.x, y: y + 9, width: b.w, height: 12, rx: 5, fill: C(lungo ? "avviso" : "dato") }),
        tx({ x: G.elenco.x1 - 8, y: y + 20, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, riempi(T.durata, { s: decimale(sc, t.durata_s) })));
      V.palco.append(g);
      V.card[t.id] = { g, fondo, passa };
    });
  }
  function righeAlbero(lente) {
    const a = sc.albero;
    if (!lente) return [...a.map((sp, i) => ({ sp, i, nome: sp.nome, indice: i })), { altri: true, indice: a.length }];
    return [{ sp: a[0], nome: a[0].nome, indice: 0 }, { sp: a[1], nome: nomeRipetuto(a[1].nome, sc.ripetizioni.modello), pila: "modello", indice: 1 }, { sp: a[2], nome: nomeRipetuto(a[2].nome, sc.ripetizioni.strumento), pila: "strumento", indice: 2 }];
  }
  function disegnaAlbero(lente, eccezione) {
    V.palco.replaceChildren();
    V.riga = [];
    for (const r of righeAlbero(lente)) {
      const y = yAlbero(r.indice);
      const g = s_("g", {});
      if (r.altri) {
        const ultimo = sc.albero.at(-1);
        const x0 = barraAlbero(sc, { inizio: ultimo.fine, fine: ultimo.fine + 0.1 }).x;
        g.append(tx({ x: G.albero.x_nome + G.albero.rientro, y: y + 13, "font-size": PX.testo, fill: C("tenue") }, riempi(E.altri_span, { n: sc.span_totali - sc.albero.length })),
          s_("rect", { x: x0, y: y + 2, width: G.albero.barra1 - x0, height: G.albero.alto, rx: 4, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 1.5, "stroke-dasharray": "3 3" }));
        V.palco.append(g);
        V.riga.push({ g, r });
        continue;
      }
      const sp = r.sp;
      const radice = r.indice === 0;
      const b = r.pila ? { x: barraAlbero(sc, sp).x, w: G.albero.barra1 - barraAlbero(sc, sp).x } : barraAlbero(sc, sp);
      const ruolo = sp.rosso ? "errore" : RUOLO[sp.tipo];
      const nome = tx({ class: "ka-mono", x: G.albero.x_nome + (radice ? 0 : G.albero.rientro), y: y + 13, "font-size": PX.testo, "font-weight": radice ? 800 : 600, fill: C(ruolo, "testo") }, r.nome);
      g.append(nome);
      if (r.pila) for (let k = 2; k >= 0; k--) g.append(s_("rect", { x: b.x + k * 4, y: y + 2 - k * 3, width: b.w - k * 4, height: G.albero.alto, rx: 4, fill: C(ruolo), opacity: 1 - k * 0.25, stroke: C("carta"), "stroke-width": 1 }));
      else g.append(s_("rect", { x: b.x, y: y + 2, width: b.w, height: G.albero.alto, rx: 4, fill: C(ruolo) }));
      V.palco.append(g);
      V.riga.push({ g, r, nome, b, y });
    }
    if (eccezione) disegnaEccezione(lente);
  }
  function rigaPrimoRosso(lente) { return V.riga.find((x) => x.r.sp && (x.r.sp.primo_rosso || (lente && x.r.pila === "strumento"))); }
  function disegnaEccezione(lente) {
    const bx = G.albero.box;
    const rr = rigaPrimoRosso(lente);
    const g = s_("g", {});
    const filo = s_("path", { d: `M${rr.b.x + 6},${rr.y + 18} L${rr.b.x + 6},${bx.y}`, fill: "none", stroke: C("errore", "testo"), "stroke-width": 2, "stroke-dasharray": "4 3" });
    g.append(filo, s_("rect", { x: bx.x, y: bx.y, width: bx.w, height: bx.h, rx: 10, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 2 }),
      tx({ x: bx.x + 12, y: bx.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo") }, E.evento),
      tx({ class: "ka-mono", x: bx.x + 12, y: bx.y + 46, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, `${sc.eccezione.tipo}: ${sc.eccezione.messaggio}`),
      tx({ class: "ka-mono", x: bx.x + 12, y: bx.y + 70, "font-size": PX.testo, fill: C("inchiostro") }, `lead.id = ${sc.lead_incidente}`));
    V.palco.append(g);
    return { g, filo };
  }
  function cartellino(g, r, testo, ruolo) {
    const righe = kit.aCapoPx(testo, PX.testo, limiti().cartellino.max, { grassetto: true }).slice(0, 3);
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }),
      s_("circle", { cx: r.x + r.w / 2, cy: r.y + 10, r: 4, fill: C("carta"), stroke: C(ruolo), "stroke-width": 1.5 }),
      tx({ x: r.x + 8, y: r.y + 32, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, righe));
  }
  function disegnaCatena(catena) {
    V.palco.replaceChildren();
    V.posti = [];
    V.anelli = [];
    sc.posti_catena.forEach((p, i) => {
      const r = posto(i);
      V.palco.append(tx({ x: r.x + r.w / 2, y: G.catena.y_titolo, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, p.nome));
      V.palco.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "6 5" }));
      if (i < sc.posti_catena.length - 1) {
        const x0 = r.x + r.w, x1 = posto(i + 1).x;
        const an = s_("g", {}, s_("ellipse", { cx: x0 + (x1 - x0) * 0.3, cy: r.y + r.h / 2, rx: 8, ry: 5, fill: "none", stroke: C("tenue"), "stroke-width": 3 }), s_("ellipse", { cx: x0 + (x1 - x0) * 0.7, cy: r.y + r.h / 2, rx: 8, ry: 5, fill: "none", stroke: C("tenue"), "stroke-width": 3 }));
        V.palco.append(an);
        V.anelli.push(an);
      }
      const g = s_("g", {});
      const voce = catena[p.id] ? sc.voci_catena.find((v) => v.id === catena[p.id]) : null;
      if (voce) cartellino(g, r, voce.testo, "azione");
      V.palco.append(g);
      V.posti.push({ g, r, voce });
    });
  }
  function disegnaConfronto(affianca) {
    V.palco.replaceChildren();
    const Q = G.confronto;
    const fine = sc.albero[0].fine;
    const xDi = (t) => Q.x0 + (t / fine) * (Q.x1 - Q.x0);
    V.palco.append(tx({ x: 16, y: Q.y_rossa + 12, "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo") }, riempi(E.ricetta, { v: sc.versione_difettosa })));
    V.palco.append(s_("rect", { x: Q.x0, y: Q.y_rossa, width: Q.x1 - Q.x0, height: Q.alto, rx: 4, fill: C("errore") }));
    const ticks = s_("g", {});
    const n = sc.ripetizioni.strumento + sc.ripetizioni.modello;
    const t0 = sc.albero[1].inizio;
    for (let k = 0; k < n; k++) { const x = xDi(t0 + (k / n) * (fine - t0)); ticks.append(s_("rect", { x, y: Q.y_rossa + Q.alto + 6, width: Math.max(3, (Q.x1 - Q.x0) / n - 2), height: Q.alto, rx: 2, fill: C(k % 2 ? "errore" : "ragiona") })); }
    V.palco.append(ticks);
    V.verde = s_("g", { opacity: affianca ? 1 : 0 });
    V.verde.append(tx({ x: 16, y: Q.y_verde + 12, "font-size": PX.testo, "font-weight": 800, fill: C("ok", "testo") }, riempi(E.ricetta, { v: sc.versione_stabile })));
    V.barreVerdi = sc.traccia_stabile.map((sp, k) => {
      const r = s_("rect", { x: xDi(sp.inizio), y: Q.y_verde + k * Q.passo_verde, width: Math.max(4, xDi(sp.fine) - xDi(sp.inizio)), height: Q.alto, rx: 3, fill: C(k === 0 ? "ok" : RUOLO[sp.tipo]) });
      r.style.setProperty("transform-box", "fill-box");
      r.style.setProperty("transform-origin", "0% 50%");
      V.verde.append(r);
      return r;
    });
    V.verde.append(tx({ x: xDi(sc.traccia_stabile[0].fine) + 10, y: Q.y_verde + 12, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, riempi(T.durata, { s: decimale(sc, sc.traccia_stabile[0].fine) })));
    V.palco.append(V.verde);
    const b = Q.box;
    V.diff = s_("g", { opacity: affianca ? 1 : 0 });
    const righe = kit.aCapoPx(sc.regola_tolta, PX.testo, limiti().diff.max, { grassetto: true }).slice(0, 2);
    V.diffLuce = s_("rect", { x: b.x + 6, y: b.y + 8, width: b.w - 12, height: righe.length * INTERLINEA + 10, rx: 6, fill: C("ok", "chiaro") });
    V.diffLuce.style.setProperty("transform-box", "fill-box");
    V.diffLuce.style.setProperty("transform-origin", "0% 50%");
    V.diff.append(s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }), V.diffLuce,
      tx({ x: b.x + 12, y: b.y + 26, "font-size": PX.testo, "font-weight": 800, fill: C("ok", "testo") }, righe),
      tx({ x: b.x + 12, y: b.y + 26 + righe.length * INTERLINEA + 12, "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo") }, E.diff_assente));
    V.palco.append(V.diff);
  }
  function disegnaConferma(caso, mostraEsiti) {
    V.palco.replaceChildren();
    const Q = G.conferma;
    const c = casoValutazione(sc, caso);
    V.palco.append(s_("rect", { x: Q.set.x, y: Q.set.y, width: Q.set.w, height: Q.set.h, rx: 12, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }),
      tx({ x: Q.set.x + 12, y: Q.set.y + 24, "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, E.set));
    const righe = kit.aCapoPx(c.gettone, PX.testo, limiti().gettone.max, { grassetto: true }).slice(0, 3);
    V.gettoneSet = s_("g", {}, s_("rect", { x: Q.set.x + 10, y: Q.set.y + 40, width: Q.set.w - 20, height: righe.length * INTERLINEA + 16, rx: 8, fill: C("carta"), stroke: C("azione"), "stroke-width": 2 }),
      tx({ x: Q.set.x + 18, y: Q.set.y + 60, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, righe));
    V.palco.append(V.gettoneSet);
    V.stazioni = [[sc.versione_difettosa, c.difettosa_passa], [sc.versione_stabile, c.stabile_passa]].map(([v, passa], i) => {
      const r = Q.stazioni[i];
      const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
      const esitoT = tx({ x: r.x + 12, y: r.y + 60, "font-size": PX.nome, "font-weight": 800, fill: C(passa ? "ok" : "errore", "testo"), opacity: mostraEsiti ? 1 : 0 }, passa ? E.passa : E.fallisce);
      const g = s_("g", {}, fondo, tx({ x: r.x + 12, y: r.y + 26, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, riempi(E.ricetta, { v })), esitoT);
      if (mostraEsiti) fondo.style.setProperty("stroke", C(passa ? "ok" : "errore"));
      V.palco.append(g);
      return { g, fondo, esitoT, passa, r };
    });
  }
  function disegnaDecidi(caso, lenteA) {
    V.palco.replaceChildren();
    const Q = G.decidi;
    V.palco.append(tx({ x: 16, y: 92, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, riempi(E.caso_corrente, { n: sc.casi.indexOf(caso) + 1, totale: sc.casi.length })));
    const W = Q.barra1 - Q.barra0;
    caso.righe.forEach((r, i) => {
      const y = Q.y0 + i * Q.passo;
      const x = i === 0 ? Q.barra0 : Q.barra0 + ((i - 1) / caso.righe.length) * W;
      const w = i === 0 ? W : W / caso.righe.length;
      V.palco.append(tx({ class: "ka-mono", x: Q.x_nome + (i ? 12 : 0), y: y + 14, "font-size": PX.testo, "font-weight": i ? 600 : 800, fill: C(r.rosso ? "errore" : "inchiostro", "testo") }, r.nome),
        s_("rect", { x, y: y + 2, width: w - 4, height: Q.alto, rx: 4, fill: C(r.rosso ? "errore" : "ok") }));
    });
    V.lenteD = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: 13, fill: "none", stroke: C("agente", "testo"), "stroke-width": 3 }), s_("line", { x1: 9, y1: 9, x2: 17, y2: 17, stroke: C("agente", "testo"), "stroke-width": 4, "stroke-linecap": "round" }));
    R.posiziona(V.lenteD, { x: 26, y: Q.y0 + (lenteA ?? 0) * Q.passo + 10 });
    V.palco.append(V.lenteD);
  }
  function aggiornaComandi() {
    const vis = new Set(s.vista === "decidi" ? ["decidi"] : s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    for (const f of sc.filtri) inFiltri[f.id].inp.checked = !!s.filtri[f.id];
    inLente.inp.checked = s.lente; inEcc.inp.checked = s.eccezione; inAffianca.inp.checked = s.affianca;
    for (const [id, sel] of Object.entries(tendineCatena)) sel.value = bozzaCatena[id] || "";
    segCaso.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.caso)));
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] ?? "";
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "lt-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "lt-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, s.vista === "decidi" ? E.titolo_decidi : E.titolo_destra)];
    if (s.vista === "decidi") {
      const v = s.verificato ? verifica(sc, s) : null;
      const finito = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${finito ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, finito ? v.sintesi : v ? riempi(T.rivelate, { n: mostrati, totale: v.totali }) : E.consegna_decidi)));
      if (v) figli.push(h("div", { class: "lt-casi" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `lt-caso ${r.esito}` }, r.testo))));
    } else {
      const e = ultimo || esito(sc, s);
      figli.push(h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)));
    }
    figli.push(h("p", { class: "lt-nota" }, E.illustrativi), schedaLegenda(), h("div", { class: "lt-regola" }, E.regola_finale), h("div", { class: "lt-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function disegnaFase(st) {
    if (st.fase === "elenco") disegnaElenco(st.filtri);
    else if (st.fase === "albero") disegnaAlbero(st.lente, st.eccezione);
    else if (st.fase === "catena") disegnaCatena(st.catena);
    else if (st.fase === "confronto") disegnaConfronto(st.affianca);
    else disegnaConferma(st.caso, true);
  }
  function disegnaFermo() {
    V.mobili.replaceChildren();
    scriviChip(s.filtri);
    V.contatore.textContent = s.vista === "decidi" ? " " : plurale(T, "trovate", conteggio(sc, s.filtri));
    if (s.vista === "decidi") disegnaDecidi(sc.casi[0], 0); else disegnaFase(s);
    const e = esito(sc, s);
    scriviBanda(s.vista === "decidi" ? null : e.breve, e.classe);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni dei gesti
  async function animaFiltri(prima, dopo) {
    scriviChip(dopo);
    const cambiati = sc.filtri.filter((f) => !!prima[f.id] !== !!dopo[f.id]);
    await Promise.all(cambiati.map((f) => R.pulsa(V.chip[f.id].fondo, { scala: 1.08 })));
    const n0 = conteggio(sc, prima), n1 = conteggio(sc, dopo);
    const lavori = [R.contatore(V.contatore, n0, n1, { durata: D.lunga, formatta: (n) => plurale(T, "trovate", n) })];
    sc.tracce.forEach((t, k) => {
      const v = V.card[t.id];
      const passa = passaFiltri(sc, dopo, t);
      if (passa !== v.passa) lavori.push(R.anima(v.g, [{ opacity: passa ? 0.18 : 1, translate: "0px 0px" }, { opacity: passa ? 1 : 0.18, translate: passa ? "0px 0px" : "12px 0px" }], { durata: D.media, ritardo: k * D.riga }));
    });
    if (!(await Promise.all(lavori)).every(Boolean)) return false;
    disegnaElenco(dopo);
    if (n1 === 1) {
      const v = V.card[sc.traccia_incidente];
      await R.pulsa(v.g, { scala: 1.03 });
      return R.camera(cam, { x: 8, y: yElenco(sc.tracce.findIndex((t) => t.id === sc.traccia_incidente)) - 60, w: 584, h: 150 }, VIEWBOX, { durata: D.lunga })
        .then(() => R.attendi(D.pausa)).then(() => R.camera(cam, null, VIEWBOX, { durata: D.lunga }));
    }
    return true;
  }
  async function animaAlbero(prima, dopo) {
    if (prima.lente !== dopo.lente && dopo.lente) {
      // gli span ripetuti volano in due pile e il contatore delle ripetizioni sale
      disegnaAlbero(false, false);
      const volanti = V.riga.slice(3);
      const meta = (x) => (x.r.sp && x.r.sp.ripete === "modello" ? 1 : 2); // i chat nella pila del modello, il resto in quella dello strumento
      const ok = await Promise.all(volanti.map((x, k) => R.anima(x.g, [{ transform: "translate(0px, 0px)", opacity: 1 }, { transform: `translate(0px, ${(meta(x) - x.r.indice) * G.albero.passo}px)`, opacity: 0 }], { durata: D.lunga, curva: kit.CURVE.muove, ritardo: k * D.breve })));
      if (!ok.every(Boolean)) return false;
      disegnaAlbero(true, false);
      const pile = V.riga.filter((x) => x.r.pila);
      const conte = pile.map((x) => {
        const totale = sc.ripetizioni[x.r.pila];
        return R.contatore(x.nome, 1, totale, { durata: D.lunga * 1.5, formatta: (n) => nomeRipetuto(x.r.sp.nome, n) });
      });
      if (!(await Promise.all([...conte, ...pile.map((x) => R.pulsa(x.g, { scala: 1.02 }))])).every(Boolean)) return false;
    } else disegnaAlbero(dopo.lente, false);
    if (dopo.eccezione) {
      const rr = rigaPrimoRosso(dopo.lente);
      await R.scuoti(rr.g);
      const { g, filo } = disegnaEccezione(dopo.lente);
      g.style.setProperty("opacity", "0");
      await R.anima(g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      await R.traccia(filo, Math.abs(G.albero.box.y - rr.y - 18), { durata: D.media });
      await R.camera(cam, { x: 8, y: rr.y - 30, w: 584, h: G.albero.box.y + G.albero.box.h - rr.y + 40 }, VIEWBOX, { durata: D.lunga });
      await R.attendi(D.pausa * 1.5);
      return R.camera(cam, null, VIEWBOX, { durata: D.lunga });
    }
    return true;
  }
  async function animaCatena(dopo) {
    disegnaCatena({});
    const c = esitoCatena(sc, dopo.catena);
    // i cartellini volano dalla pila ai loro posti
    for (let i = 0; i < sc.posti_catena.length; i++) {
      const p = sc.posti_catena[i];
      if (!dopo.catena[p.id]) continue;
      const voce = sc.voci_catena.find((v) => v.id === dopo.catena[p.id]);
      const g = s_("g", {});
      cartellino(g, { x: 0, y: 0, w: posto(i).w, h: posto(i).h }, voce.testo, "azione");
      V.mobili.append(g);
      const da = inPila(sc.voci_catena.indexOf(voce));
      const a = posto(i);
      const tr = kit.tracciato([{ cubica: [{ x: da.x - 20, y: da.y }, { x: da.x - 20, y: da.y - 80 }, { x: a.x, y: a.y + 80 }, { x: a.x, y: a.y }] }]);
      R.posiziona(g, tr.inizio);
      if (!(await R.viaggia(g, tr))) return false;
      g.remove();
      cartellino(V.posti[i].g, a, voce.testo, "azione");
    }
    if (c.tipo === "incompleta") return true;
    // la catena si tende: anello dopo anello, verde se il posto e' giusto, spezzato al primo sbagliato
    for (let i = 0; i < sc.posti_catena.length; i++) {
      const p = sc.posti_catena[i];
      const giusto = dopo.catena[p.id] === p.giusta;
      const g = V.posti[i].g;
      g.replaceChildren();
      cartellino(g, posto(i), sc.voci_catena.find((v) => v.id === dopo.catena[p.id]).testo, giusto ? "ok" : "errore");
      if (!giusto) {
        const an = V.anelli[Math.min(i, V.anelli.length - 1)];
        an.querySelectorAll("ellipse").forEach((e) => e.style.setProperty("stroke", C("errore", "testo")));
        await R.scuoti(an, { ampiezza: 8 });
        return R.anima(g, [{ transform: "translate(0px, 0px) rotate(0deg)" }, { transform: "translate(0px, 46px) rotate(8deg)" }], { durata: D.lunga, curva: kit.CURVE.rimbalzo });
      }
      if (i < V.anelli.length) V.anelli[i].querySelectorAll("ellipse").forEach((e) => e.style.setProperty("stroke", C("ok")));
      if (!(await R.pulsa(g, { scala: 1.05 }))) return false;
    }
    return true;
  }
  async function animaConfronto(dopo) {
    disegnaConfronto(dopo.affianca);
    if (!dopo.affianca) return true;
    V.verde.style.setProperty("opacity", "1");
    V.diff.style.setProperty("opacity", "0");
    const ok = await Promise.all(V.barreVerdi.map((r, k) => R.anima(r, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { durata: D.media, ritardo: k * D.breve, curva: kit.CURVE.lineare })));
    if (!ok.every(Boolean)) return false;
    await R.anima(V.diff, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    return R.anima(V.diffLuce, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { durata: D.lunga, curva: kit.CURVE.muove });
  }
  async function animaConferma(dopo) {
    disegnaConferma(dopo.caso, false);
    if (!(await R.pulsa(V.gettoneSet, { scala: 1.05 }))) return false;
    const Q = G.conferma;
    const da = { x: Q.set.x + Q.set.w - 10, y: Q.set.y + 60 };
    for (const st of V.stazioni) {
      const copia = s_("g", {}, s_("rect", { x: -16, y: -10, width: 32, height: 20, rx: 6, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }));
      V.mobili.append(copia);
      const a = { x: st.r.x + 20, y: st.r.y + st.r.h / 2 };
      const tr = kit.tracciato([{ cubica: [da, { x: da.x + 60, y: da.y }, { x: a.x - 60, y: a.y }, a] }]);
      R.posiziona(copia, tr.inizio);
      if (!(await R.viaggia(copia, tr))) return false;
      copia.remove();
      st.fondo.style.setProperty("stroke", C(st.passa ? "ok" : "errore"));
      await R.anima(st.esitoT, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      if (!st.passa) await R.scuoti(st.g); else await R.pulsa(st.g, { scala: 1.03 });
    }
    return true;
  }
  async function esegui(prima, dopo, annota) {
    R.annulla();
    V.mobili.replaceChildren();
    ultimo = null;
    scriviBanda(null);
    disegnaDestra();
    let ok = true;
    if (dopo.fase === "elenco") { disegnaElenco(prima.filtri); ok = await animaFiltri(prima.filtri, dopo.filtri); }
    else if (dopo.fase === "albero") ok = await animaAlbero(prima, dopo);
    else if (dopo.fase === "catena") ok = await animaCatena(dopo);
    else if (dopo.fase === "confronto") ok = await animaConfronto(dopo);
    else ok = await animaConferma(dopo);
    if (!ok) return false;
    const e = esito(sc, dopo);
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
    const caso = sc.casi[i];
    disegnaDecidi(caso, 0);
    disegnaDestra();
    const fine = primoRosso(caso);
    for (let k = 1; k <= fine; k++) {
      if (!(await R.anima(V.lenteD, [{ transform: `translate(26px, ${G.decidi.y0 + (k - 1) * G.decidi.passo + 10}px)` }, { transform: `translate(26px, ${G.decidi.y0 + k * G.decidi.passo + 10}px)` }], { durata: D.media, curva: kit.CURVE.muove }))) return false;
    }
    if (!(await R.pulsa(V.lenteD, { scala: 1.3 }))) return false;
    // la banda dice il fatto (riga e messaggio); il colore dice la risposta dello studente: verde giusta, neutro sbagliata (R16)
    const r = caso.righe[fine];
    const classe = v.righe[i].esito === "giusto" ? "ok" : "neutro";
    if (!(await scriviBanda(`${r.nome}: ${r.eccezione}`, classe))) return false;
    if (mio !== giroDecidi) return false;
    mostrati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    const prima = { ...s, filtri: { ...s.filtri }, catena: { ...s.catena } };
    Object.assign(s, diff);
    s.verificato = false;
    aggiornaComandi();
    return esegui(prima, { ...s }, true);
  }
  function scegli(id, valore) {
    mostrati = 0;
    giroDecidi += 1;
    const scelte = { ...s.scelte };
    if (valore !== "") scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.filtri = { ...(nuovo.filtri || {}) };
    nuovo.catena = { ...(nuovo.catena || {}) };
    nuovo.scelte = { ...(nuovo.scelte || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!FASI.includes(nuovo.fase)) throw new Error(`stato_animazione: fase sconosciuta «${nuovo.fase}»`);
    if (Object.keys(nuovo.filtri).sort().join() !== sc.filtri.map((f) => f.id).sort().join()) throw new Error("stato_animazione: filtri incompleti");
    for (const k of ["lente", "eccezione", "affianca", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    casoValutazione(sc, nuovo.caso);
    for (const [p, v] of Object.entries(nuovo.catena)) if (!sc.posti_catena.some((x) => x.id === p) || !sc.voci_catena.some((x) => x.id === v)) throw new Error(`stato_animazione: catena non valida «${p}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const [id, r] of Object.entries(nuovo.scelte)) {
      const caso = sc.casi.find((c) => c.id === id);
      if (!caso || !(Number(r) >= 0 && Number(r) < caso.righe.length)) throw new Error(`stato_animazione: scelta non valida «${id}»`);
    }
    R.annulla();
    Object.assign(s, nuovo);
    bozzaCatena = { ...s.catena };
    ultimo = null;
    mostrati = s.verificato ? sc.casi.length : 0;
    giroDecidi += 1;
    disegnaFermo();
    if (s.vista === "decidi") return;
    // all'apertura del passo la scena racconta da sola il suo punto di partenza
    if (s.fase === "albero") esegui({ ...s, lente: false, eccezione: false }, { ...s }, false);
    else if (s.fase === "conferma") esegui(s, { ...s }, false);
    else if (s.fase === "confronto" && s.affianca) esegui(s, { ...s }, false);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, stato: s, esito: () => esito(sc, s), verifica: () => verifica(sc, s), regia: R, controlla },
  };
}
