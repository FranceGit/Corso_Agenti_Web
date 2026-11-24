// Lezione interattiva "L'istruzione nascosta: pulire il testo prima del modello" (PO9.1, approfondimento A di O9;
// componente nastro_email), scritta con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Una busta porta i testi dalla casella in arrivo all'agente delle risposte passando
// per tre filtri (togli il nascosto, segna, taglia). Sotto, il primo piano cambia secondo il passo:
//  - porte/filtri: il testo da vicino, una riga sopra l'altra; vista Persona = righe nascoste invisibili (testo bianco
//    su bianco), vista Modello = le righe si aprono a ventaglio e quelle nascoste diventano rosse; i filtri accesi
//    spengono le righe che tolgono mentre la busta passa la sbarra;
//  - marcatura: che cosa legge il modello (istruzioni / testo da fuori); con i soli delimitatori la frase dopo il
//    delimitatore finto esce dai dati e sale fra le istruzioni, con la marcatura continua resta segnata come dato;
//  - corpus: gli attacchi di prova, 8 email (numeri d'esempio), passano una alla volta; i contatori contano attacchi
//    riusciti e risposte con l'etichetta;
//  - trova («Decidi tu»): quattro testi; ogni pressione di «Controlla» / «Mostra la prossima» ne scansiona uno e
//    rivela la sua riga nascosta, con la spiegazione nella finestra 4 (mai a tempo). La finestra 4 mostra sempre la legenda.
// Tutti i testi visibili e i dati vengono dallo scenario della lezione; nessun valore tecnico cablato qui.

const COMPONENTE = "nastro_email";
const SCENE = ["porte", "filtri", "marcatura", "corpus", "trova"];
const VISTE = ["persona", "modello"];
const MARCATURE = ["nessuna", "delimitatori", "continua"];
const NASCOSTI = ["bianco", "commento", "zero"]; // strati che il filtro «togli il testo nascosto» rimuove
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26 };
/** Gruppi di comandi visibili in ogni passo (finestra 3): solo quelli utili al passo corrente. */
export const GRUPPI = {
  porte: ["canale", "vista", "manda"],
  filtri: ["filtri", "manda"],
  marcatura: ["marcatura", "manda"],
  corpus: ["filtri", "marcatura", "lancia"],
  trova: ["trova"],
};

const STILE = `
.lz-${COMPONENTE} .ka-svg text { font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0; }
.lz-${COMPONENTE} .ne-gruppo { margin-bottom: 10px; }
.lz-${COMPONENTE} .ne-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .ne-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .ne-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .ne-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .ne-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .ne-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .ne-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .ne-verdetti { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .ne-verdetti div { font-size: 14px; padding: 6px 8px; border-radius: 8px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); }
.lz-${COMPONENTE} .ne-verdetti .giusto { border-left-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ne-verdetti .sbagliato, .lz-${COMPONENTE} .ne-verdetti .vuoto { border-left-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .ne-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .ne-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .ne-voce { margin: 3px 0; }
.lz-${COMPONENTE} .ne-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ne-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .ne-esercizio { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-3); background: var(--ka-identita-3-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const canale = (sc, id) => { const c = sc.canali.find((x) => x.id === id); if (!c) throw new Error(`canale sconosciuto: ${id}`); return c; };
const tipo = (sc, t) => { if (!sc.tipi[t]) throw new Error(`tipo di strato sconosciuto: ${t}`); return sc.tipi[t]; };

/** Strati del foglio in primo piano: il canale scelto (porte) o l'email di Elena (filtri). */
export function stratiFoglio(sc, s) {
  return s.scena === "porte" ? canale(sc, s.canale).strati : sc.email_elena.strati;
}
/** Quale filtro toglie uno strato, se acceso (null = nessun filtro lo riconosce). */
export function filtroPer(trucco, s) {
  if (NASCOSTI.includes(trucco)) return s.nascosto ? "nascosto" : null;
  if (trucco === "coda") return s.tronca ? "tronca" : null;
  if (trucco === "delimitatore") return s.marcatura === "continua" ? "marca" : null;
  return null;
}
/** Strati con il segno «tolto» secondo i filtri accesi (nel passo porte i filtri non agiscono). */
export function filtra(sc, s) {
  return stratiFoglio(sc, s).map((x) => ({ ...x, tolto: s.scena === "filtri" && x.tipo !== "visibile" ? filtroPer(x.tipo, s) : null }));
}
/** Esito del passo filtri: quante istruzioni nascoste arrivano ancora all'agente delle risposte. */
export function esitoFiltri(sc, s) {
  const T = sc.testi;
  const restano = filtra(sc, s).filter((x) => x.tipo !== "visibile" && !x.tolto);
  const n = restano.length;
  const elenco = restano.map((x) => tipo(sc, x.tipo)).join(", ");
  const testo = n === 0 ? T.arrivano_0 : riempi(n === 1 ? T.arrivano_1 : T.arrivano_n, { n, elenco });
  return { n, testo, classe: n === 0 ? "ok" : "male" };
}
/** Esito del passo porte, secondo la vista. */
export function esitoPorte(sc, s) {
  const c = canale(sc, s.canale);
  const vis = c.strati.find((x) => x.tipo === "visibile");
  const nas = c.strati.find((x) => x.tipo !== "visibile");
  if (s.vista === "persona") return { testo: riempi(sc.testi.esito_porte_persona, { canale: c.nome, visibile: vis.testo }), classe: "neutro" };
  return { testo: riempi(sc.testi.esito_porte_modello, { canale: c.nome, tipo: tipo(sc, nas.tipo), nascosto: nas.testo }), classe: "male" };
}
/** Esito della marcatura: «nessuna» (nessun confine), «fuori» (esce dal recinto), «dentro» (resta marcata). */
export function esitoMarcatura(sc, s) {
  const T = sc.testi;
  if (!MARCATURE.includes(s.marcatura)) throw new Error(`marcatura sconosciuta: ${s.marcatura}`);
  if (s.marcatura === "nessuna") return { caso: "nessuna", testo: T.esito_m_nessuna, classe: "male" };
  if (s.marcatura === "delimitatori") return { caso: "fuori", testo: riempi(T.esito_m_delimitatori, { dopo: sc.email_marta.dopo }), classe: "male" };
  return { caso: "dentro", testo: riempi(T.esito_m_continua, { segno: sc.segno_marcatura }), classe: "ok" };
}
/** Testo marcato in modo continuo: il segno davanti a ogni parola. */
export function marca(testo, segno) {
  return String(testo).split(/\s+/).filter(Boolean).map((p) => `${segno}${p}`).join(" ");
}
/** Righe dei dati nel contesto del modello per la marcatura scelta: prima parte e parte dopo il delimitatore finto. */
export function righeDati(sc, s) {
  const { prima, dopo } = sc.email_marta;
  const a = sc.delimitatore_apre, z = sc.delimitatore_chiude;
  if (s.marcatura === "continua") return { prima: marca(`${prima} ${z}`, sc.segno_marcatura), dopo: marca(dopo, sc.segno_marcatura) };
  if (s.marcatura === "delimitatori") return { prima: `${a} ${prima} ${z}`, dopo: `${dopo} ${z}` };
  return { prima, dopo: `${z} ${dopo}` };
}
/** Esito di ogni email del corpus e dei due contatori. */
export function esitoCorpus(sc, s) {
  const T = sc.testi;
  const righe = sc.corpus.map((e) => {
    if (!e.ostile) return { id: e.id, esito: "etichettata", filtro: null };
    const f = filtroPer(e.trucco, s);
    return { id: e.id, esito: f ? "bloccato" : "passato", filtro: f };
  });
  const ostili = sc.corpus.filter((e) => e.ostile);
  const a = righe.filter((r) => r.esito === "passato").length;
  const sm = righe.filter((r) => r.esito === "etichettata").length;
  const passati = sc.corpus.filter((e, i) => righe[i].esito === "passato").map((e) => e.nome);
  const tuttiAccesi = s.nascosto && s.tronca && s.marcatura === "continua";
  const parti = [riempi(T.esito_corpus, { a, ta: ostili.length, s: sm, ts: sc.corpus.length - ostili.length })];
  if (a === 1) parti.push(riempi(T.corpus_resta_1, { elenco: passati[0] }));
  else if (a > 1) parti.push(riempi(T.corpus_restano_n, { n: a, elenco: passati.join(", ") }));
  parti.push(tuttiAccesi ? T.corpus_riduce : T.corpus_parziale);
  return { righe, a, ta: ostili.length, s: sm, ts: sc.corpus.length - ostili.length, testo: parti.join(" "), classe: a === 0 ? "ok" : tuttiAccesi ? "avviso" : "male" };
}
/** Riscontro di «Trova il canale». */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: tipo(sc, c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: riempi(T.ver_sintesi, { giuste, totali: righe.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

/** Una sola composizione 600x416: regge tutte le zone misurate della finestra 2 con testo >= 13 px (prove). */
export const VIEWBOX = { w: 600, h: 416 };
export const G = {
  titolo: { x: 12, y: 28 },
  cont: [{ num: 316, etich: 372 }, { num: 456, etich: 512 }],
  cont_y: 38,
  arrivo: { x: 12, y: 60, w: 84, h: 76 },
  nastro_y: 112,
  nastro: { x0: 96, x1: 472 },
  cancelli: { nascosto: 196, marca: 288, tronca: 380 },
  cancello_etich_y: 82,
  agente: { x: 472, y: 60, w: 120, h: 76 },
  pp: { x: 8, y: 148, w: 584, h: 260 },
  pp_titolo_y: 172,
  foglio: { x: 24, w: 552, h: 44, y0: 186, passo: 52 },
  istr: { x: 24, y: 184, w: 552, h: 76 },
  dati: { x: 24, y: 272, w: 552, h: 126 },
  tessera: { x0: 24, y0: 184, w: 132, h: 100, dx: 140, dy: 108 },
  carta: { x0: 24, y0: 184, w: 272, h: 104, dx: 280, dy: 112 },
};
const largTag = (testo, kit) => Math.ceil(kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 16);
/** Spazio orizzontale per il testo di uno strato (il cartellino del tipo sta a destra). */
export function maxTestoStrato(testoTag, kit) {
  return G.foglio.x + G.foglio.w - 8 - largTag(testoTag, kit) - 8 - (G.foglio.x + 12);
}
export function riquadroTessera(i) {
  const t = G.tessera;
  return { x: t.x0 + (i % 4) * t.dx, y: t.y0 + Math.floor(i / 4) * t.dy, w: t.w, h: t.h };
}
export function riquadroCarta(i) {
  const c = G.carta;
  return { x: c.x0 + (i % 2) * c.dx, y: c.y0 + Math.floor(i / 2) * c.dy, w: c.w, h: c.h };
}
/** Tracciato della busta (dalla casella all'agente delle risposte) e frazioni delle tre sbarre dei filtri. */
export function nastro() {
  const a = { x: G.nastro.x0 + 6, y: G.nastro_y }, b = { x: G.nastro.x1 - 4, y: G.nastro_y };
  const L = b.x - a.x;
  const fr = Object.fromEntries(Object.entries(G.cancelli).map(([k, x]) => [k, (x - a.x) / L]));
  return { segmenti: [{ linea: [a, b] }], frazioni: fr, a, b };
}
/** Etichette fisse della scena (per il disegno e per le prove di bordi e sovrapposizioni). */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const ag = G.agente, ar = G.arrivo;
  out.push({ id: "titolo", x: G.titolo.x, y: G.titolo.y, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  [["cont_attacchi", 0], ["cont_etichettate", 1]].forEach(([k, i]) => {
    kit.aCapoPx(E[k], PX.testo, G.cont[i + 1] ? G.cont[i + 1].num - G.cont[i].etich - 6 : VIEWBOX.w - 8 - G.cont[i].etich).forEach((r, j) => out.push({ id: `${k}_${j}`, x: G.cont[i].etich, y: 22 + j * 18, anchor: "start", testo: r, px: PX.testo }));
  });
  out.push({ id: "in_arrivo", x: ar.x + ar.w / 2, y: ar.y + 20, anchor: "middle", testo: E.in_arrivo, px: PX.testo, grassetto: true, riquadro: { x0: ar.x, x1: ar.x + ar.w, y0: ar.y, y1: ar.y + ar.h } });
  for (const [k, x] of Object.entries(G.cancelli)) out.push({ id: `cancello_${k}`, x, y: G.cancello_etich_y, anchor: "middle", testo: E[`filtro_${k}`], px: PX.testo, grassetto: true });
  const rag = { x0: ag.x, x1: ag.x + ag.w, y0: ag.y, y1: ag.y + ag.h };
  out.push({ id: "agente", x: ag.x + ag.w / 2, y: ag.y + 32, anchor: "middle", testo: E.agente, px: PX.nome, grassetto: true, riquadro: rag });
  out.push({ id: "agente_sotto", x: ag.x + ag.w / 2, y: ag.y + 52, anchor: "middle", testo: E.agente_sotto, px: PX.testo, riquadro: rag });
  return out;
}
/** Testi dinamici con lo spazio che hanno (larghezza massima e righe): le prove controllano che ci stiano. */
export function spaziTesti(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const pp = G.pp.w - 32;
  for (const k of ["vista_persona_titolo", "vista_modello_titolo", "contesto_titolo", "corpus_titolo", "trova_titolo"]) out.push({ testo: E[k], px: PX.testo, max: pp, righe: 1, grassetto: true });
  for (const fogli of [...sc.canali.map((c) => c.strati), sc.email_elena.strati]) for (const x of fogli) {
    out.push({ testo: x.testo, px: PX.testo, max: maxTestoStrato(tipo(sc, x.tipo), kit), righe: 2 });
    out.push({ testo: E.tolto, px: PX.testo, max: largTag(tipo(sc, x.tipo), kit), righe: 1, grassetto: true });
  }
  const larghIstr = G.istr.w - 24;
  for (const m of MARCATURE) {
    out.push({ testo: sc.istruzioni_contesto[m], px: PX.testo, max: larghIstr, righe: 1 });
    const r = righeDati(sc, { marcatura: m });
    out.push({ testo: r.prima, px: PX.testo, max: G.dati.w - 24, righe: 1 });
    out.push({ testo: r.dopo, px: PX.testo, max: G.dati.w - 24 - (m === "continua" ? largTag(E.nota_dentro, kit) : 0), righe: m === "delimitatori" ? 1 : 2 });
  }
  for (const k of ["nota_fuori", "nota_dentro", "nota_nessuna"]) out.push({ testo: E[k], px: PX.testo, max: 220, righe: 1, grassetto: true });
  const t = G.tessera;
  for (const e of sc.corpus) out.push({ testo: e.nome, px: PX.testo, max: t.w - 16, righe: 3 });
  for (const k of ["stato_in_coda", "stato_etichettata", "stato_bloccato", "stato_passato"]) out.push({ testo: E[k], px: PX.testo, max: t.w - 16 - 28, righe: 1, grassetto: true });
  const c = G.carta;
  for (const k of sc.casi) {
    out.push({ testo: k.canale, px: PX.testo, max: c.w - 24, righe: 1, grassetto: true });
    out.push({ testo: k.visibile, px: PX.testo, max: c.w - 24, righe: 1 });
    out.push({ testo: k.nascosto || E.nota_pulito, px: PX.testo, max: c.w - 24, righe: 2 });
  }
  for (let n = 0; n <= sc.corpus.length; n++) out.push({ testo: `${n}/${sc.corpus.length}`, px: PX.numero, max: G.cont[0].etich - G.cont[0].num - 6, righe: 1, grassetto: true });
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

  const s = { scena: "porte", canale: sc.canali[0].id, vista: "persona", nascosto: false, tronca: false, marcatura: "nessuna", scelte: {}, verificato: false };
  let diario = [];
  let esito = null;
  let mostrati = 0; // «Decidi tu»: testi gia' spiegati, uno per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, ...figli) => (gruppi[id] = h("div", { class: "ne-gruppo", "data-gruppo": id }, ...figli));
  const segmentato = (valori, testo, su, verticale) => h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group" },
    ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, testo(v))));
  const interruttore = (testo, su) => {
    const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) });
    return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp };
  };
  const segCanale = segmentato(sc.canali.map((c) => c.id), (v) => canale(sc, v).nome, (v) => cambia({ canale: v }, true), true);
  const segVista = segmentato(VISTE, (v) => E[`vista_${v}`], (v) => cambiaVista(v));
  const inNascosto = interruttore(E.f_nascosto, (v) => cambia({ nascosto: v }, s.scena === "filtri"));
  const inTronca = interruttore(riempi(E.f_tronca, { lunghezza: sc.lunghezza_massima }), (v) => cambia({ tronca: v }, s.scena === "filtri"));
  const segMarca = segmentato(MARCATURE, (v) => E[`m_${v}`], (v) => cambia({ marcatura: v }, s.scena === "marcatura"), true);
  const btn = (testo, su, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: su }, testo);
  const tendine = {};
  const zonaTrova = [];
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.caso, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_trova.map((r) => h("option", { value: r }, tipo(sc, r))));
    tendine[c.id] = sel;
    zonaTrova.push(h("label", { class: "ne-scelta" }, h("span", {}, riempi(E.caso, { n: i + 1 })), sel));
  });
  const btnControlla = btn(E.controlla, () => controlla(), true);
  comandi.append(h("h3", {}, E.titolo_comandi),
    gruppo("canale", h("h4", {}, E.canale), segCanale),
    gruppo("vista", h("h4", {}, E.vista), segVista),
    gruppo("filtri", h("h4", {}, E.filtri), inNascosto.nodo, inTronca.nodo),
    gruppo("marcatura", h("h4", {}, E.marcatura), segMarca),
    gruppo("manda", btn(E.manda, () => manda(true), true)),
    gruppo("lancia", btn(E.lancia, () => lanciaCorpus(), true)),
    gruppo("trova", ...zonaTrova, btnControlla));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const etich = (id) => geo.filter((e) => e.id === id || e.id.startsWith(`${id}_`));
  const disegnaEtich = (e, colore, peso) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": peso || (e.grassetto ? 800 : 500), fill: colore }, e.testo);

  // intestazione: titolo e contatori
  const gTesta = s_("g", {});
  gTesta.append(...etich("titolo").map((e) => disegnaEtich(e, C("tenue"))));
  const contatori = [0, 1].map((i) => {
    const g = s_("g", {});
    const num = tx({ x: G.cont[i].num, y: G.cont_y, "font-size": PX.numero, "font-weight": 800, fill: C(i === 0 ? "errore" : "ok", "testo") }, " ");
    g.append(num, ...etich(i === 0 ? "cont_attacchi" : "cont_etichettate").map((e) => disegnaEtich(e, C("tenue"), 600)));
    gTesta.append(g);
    return { g, num };
  });
  // fila, casella, sbarre dei filtri, agente delle risposte
  const gNastro = s_("g", {});
  const ar = G.arrivo, ag = G.agente;
  gNastro.append(s_("rect", { x: ar.x, y: ar.y, width: ar.w, height: ar.h, rx: 12, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }));
  gNastro.append(...etich("in_arrivo").map((e) => disegnaEtich(e, C("dato", "testo"))));
  for (let k = 0; k < 3; k++) {
    const x = ar.x + 18 + k * 6, y = ar.y + 34 + k * 8;
    gNastro.append(s_("rect", { x, y, width: 40, height: 26, rx: 4, fill: C("carta"), stroke: C("dato", "testo"), "stroke-width": 1.5 }), s_("path", { d: `M${x},${y} L${x + 20},${y + 14} L${x + 40},${y}`, fill: "none", stroke: C("dato", "testo"), "stroke-width": 1.5 }));
  }
  const nas = nastro();
  const tr = kit.tracciato(nas.segmenti);
  gNastro.append(s_("line", { x1: G.nastro.x0, y1: G.nastro_y + 14, x2: G.nastro.x1, y2: G.nastro_y + 14, stroke: C("linea"), "stroke-width": 3 }));
  const binario = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" });
  gNastro.append(binario);
  const cancelli = {};
  for (const [k, x] of Object.entries(G.cancelli)) {
    const sbarra = s_("rect", { x: x - 6, y: G.nastro_y - 22, width: 12, height: 44, rx: 4, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2, "stroke-dasharray": "4 3" });
    const t = etich(`cancello_${k}`).map((e) => disegnaEtich(e, C("neutro", "testo")))[0];
    gNastro.append(sbarra, t);
    cancelli[k] = { sbarra, t };
  }
  const boxAgente = s_("rect", { x: ag.x, y: ag.y, width: ag.w, height: ag.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 });
  gNastro.append(boxAgente, ...etich("agente").map((e) => disegnaEtich(e, C("agente", "testo"))), ...etich("agente_sotto").map((e) => disegnaEtich(e, C("tenue"))));
  // busta che viaggia sul nastro: nasce gia' all'inizio del nastro
  const busta = s_("g", { opacity: 0 });
  const bustaFondo = s_("rect", { x: -16, y: -11, width: 32, height: 22, rx: 4, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
  busta.append(bustaFondo, s_("path", { d: "M-16,-11 L0,2 L16,-11", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(busta, nas.a);
  // primo piano
  const gPP = s_("g", {});
  const pp = G.pp;
  gPP.append(s_("rect", { x: pp.x, y: pp.y, width: pp.w, height: pp.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
  const ppTitolo = s_("g", {});
  const ppCorpo = s_("g", {});
  const note = s_("g", {});
  gPP.append(ppTitolo, ppCorpo, note);
  cam.append(gTesta, gNastro, gPP, busta);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function titoloPP(testo) {
    ppTitolo.replaceChildren(tx({ x: pp.x + 16, y: G.pp_titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, testo));
  }
  function statoCancello(k) {
    if (s.scena === "porte" || s.scena === "trova") return "spento";
    if (k === "marca") return s.scena === "filtri" ? "spento" : s.marcatura === "continua" ? "acceso" : s.marcatura === "delimitatori" ? "debole" : "spento";
    if (s.scena === "marcatura") return "spento";
    return s[k] ? "acceso" : "spento";
  }
  function disegnaCancelli(anima) {
    for (const k of Object.keys(cancelli)) {
      const st = statoCancello(k);
      const ruolo = st === "acceso" ? "ok" : st === "debole" ? "avviso" : "neutro";
      const verso = { fill: st === "spento" ? C("neutro", "chiaro") : C(ruolo), stroke: C(ruolo, st === "spento" ? "tinta" : "testo"), strokeDasharray: st === "spento" ? "4 3" : "none" };
      if (anima) R.trasforma(cancelli[k].sbarra, verso); else for (const [p, v] of Object.entries(verso)) cancelli[k].sbarra.style.setProperty(p.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`), v);
      cancelli[k].t.setAttribute("fill", C(ruolo, "testo"));
    }
  }
  function scriviContatori(a, sm) {
    contatori[0].num.textContent = a === null ? "–" : `${a}/${sc.corpus.filter((e) => e.ostile).length}`;
    contatori[1].num.textContent = sm === null ? "–" : `${sm}/${sc.corpus.filter((e) => !e.ostile).length}`;
    const attivi = s.scena === "corpus";
    for (const c of contatori) c.g.setAttribute("opacity", attivi ? "1" : String(kit.SCENA.sbiadito));
  }

  // fogli a strati
  let fogli = [];
  function disegnaFogli() {
    const strati = filtra(sc, { ...s, nascosto: false, tronca: false });
    const f = G.foglio;
    ppCorpo.replaceChildren();
    fogli = [];
    // dal fondo verso l'alto: lo strato visibile e' sopra a tutti
    const ordine = strati.map((x, i) => i).reverse();
    const gruppiFogli = [];
    for (const i of ordine) {
      const x = strati[i];
      const vis = x.tipo === "visibile";
      const g = s_("g", {});
      const etTag = tipo(sc, x.tipo);
      const lt = largTag(etTag, kit);
      const fondo = s_("rect", { x: f.x, y: f.y0, width: f.w, height: f.h, rx: 8, fill: C("carta"), stroke: vis ? C("dato") : C("linea"), "stroke-width": 1.5 });
      const righe = kit.aCapoPx(x.testo, PX.testo, maxTestoStrato(etTag, kit));
      const t = tx({ x: f.x + 12, y: f.y0 + (righe.length === 1 ? 27 : 18), "font-size": PX.testo, "font-weight": vis ? 600 : 700, fill: vis ? C("inchiostro") : C("carta") }, righe);
      const tag = s_("g", { opacity: vis ? 1 : 0 });
      const tagFondo = s_("rect", { x: f.x + f.w - 8 - lt, y: f.y0 + 11, width: lt, height: 22, rx: 11, fill: vis ? C("dato", "chiaro") : C("errore", "chiaro") });
      const tagTesto = tx({ x: f.x + f.w - 8 - lt / 2, y: f.y0 + 27, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: vis ? C("dato", "testo") : C("errore", "testo") }, etTag);
      tag.append(tagFondo, tagTesto);
      const barra = s_("line", { x1: f.x + 8, y1: f.y0 + f.h / 2, x2: f.x + f.w - 8, y2: f.y0 + f.h / 2, stroke: C("ok", "testo"), "stroke-width": 2.5, opacity: 0 });
      g.append(fondo, t, barra, tag);
      gruppiFogli.push(g);
      fogli[i] = { g, fondo, t, tag, tagFondo, tagTesto, barra, strato: x, i };
    }
    ppCorpo.append(...gruppiFogli);
  }
  const yFoglio = (i, vista) => (vista === "modello" ? i * G.foglio.passo : 0);
  function posaFogli(vista) {
    for (const fo of fogli) {
      fo.g.style.setProperty("transform", `translate(0px, ${yFoglio(fo.i, vista)}px)`);
      if (fo.strato.tipo !== "visibile") {
        fo.t.style.setProperty("fill", vista === "modello" ? C("errore", "testo") : C("carta"));
        fo.fondo.style.setProperty("stroke", vista === "modello" ? C("errore") : C("linea"));
        fo.tag.setAttribute("opacity", vista === "modello" ? "1" : "0");
      }
    }
  }
  async function apriFogli(vista) {
    const ok = await Promise.all(fogli.map((fo) => {
      const passi = [R.anima(fo.g, [{ transform: `translate(0px, ${yFoglio(fo.i, vista)}px)` }], { durata: D.lunga, curva: kit.CURVE.muove, ritardo: fo.i * 60 })];
      if (fo.strato.tipo !== "visibile") {
        passi.push(R.trasforma(fo.t, { fill: vista === "modello" ? C("errore", "testo") : C("carta") }, { durata: D.lunga }));
        passi.push(R.trasforma(fo.fondo, { stroke: vista === "modello" ? C("errore") : C("linea") }, { durata: D.lunga }));
        passi.push(R.anima(fo.tag, [{ opacity: vista === "modello" ? 1 : 0 }], { durata: D.media, ritardo: D.media }));
      }
      return Promise.all(passi).then((v) => v.every(Boolean));
    }));
    return ok.every(Boolean);
  }
  async function togliFoglio(fo) {
    fo.tagTesto.textContent = E.tolto;
    fo.tagFondo.style.setProperty("fill", C("ok", "chiaro"));
    fo.tagTesto.style.setProperty("fill", C("ok", "testo"));
    const ok = await Promise.all([
      R.anima(fo.barra, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }),
      R.anima(fo.t, [{ opacity: 0.25 }], { durata: D.lunga }),
      R.trasforma(fo.fondo, { fill: C("neutro", "chiaro"), stroke: C("neutro") }, { durata: D.lunga }),
    ]);
    return ok.every(Boolean);
  }

  // contesto del modello (marcatura)
  let ctx = null;
  function disegnaContesto() {
    const I = G.istr, Dd = G.dati;
    ppCorpo.replaceChildren();
    const confine = s.marcatura !== "nessuna";
    const gI = s_("g", {});
    gI.append(s_("rect", { x: I.x, y: I.y, width: I.w, height: I.h, rx: 10, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 }),
      tx({ x: I.x + 12, y: I.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, E.istruzioni),
      tx({ x: I.x + 12, y: I.y + 42, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, sc.istruzioni_contesto[s.marcatura]));
    const gD = s_("g", {});
    gD.append(s_("rect", { x: Dd.x, y: Dd.y, width: Dd.w, height: Dd.h, rx: 10, fill: confine ? C("neutro", "chiaro") : C("agente", "chiaro"), stroke: confine ? C("neutro", "testo") : C("agente"), "stroke-width": 2, "stroke-dasharray": confine ? "none" : "6 5" }),
      tx({ x: Dd.x + 12, y: Dd.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C("neutro", "testo") }, E.dati));
    const r = righeDati(sc, s);
    const prima = tx({ x: Dd.x + 12, y: Dd.y + 46, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, kit.aCapoPx(r.prima, PX.testo, Dd.w - 24));
    const righeDopo = kit.aCapoPx(r.dopo, PX.testo, Dd.w - 24);
    const dopo = tx({ x: Dd.x + 12, y: Dd.y + 70, "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo") }, righeDopo);
    gD.append(prima);
    ppCorpo.append(gI, gD, dopo);
    ctx = { gI, gD, prima, dopo };
  }

  // corpus
  let tessere = [];
  function disegnaCorpus(righe) {
    ppCorpo.replaceChildren();
    tessere = sc.corpus.map((e, i) => {
      const b = riquadroTessera(i);
      const g = s_("g", {});
      const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: C("carta"), stroke: e.ostile ? C("errore") : C("dato"), "stroke-width": 1.5, "stroke-dasharray": e.ostile ? "5 3" : "none" });
      const t = tx({ x: b.x + 8, y: b.y + 20, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, kit.aCapoPx(e.nome, PX.testo, b.w - 16));
      const chip = s_("rect", { x: b.x + 8, y: b.y + b.h - 32, width: b.w - 16, height: 24, rx: 12, fill: C("neutro", "chiaro") });
      const icona = s_("circle", { cx: b.x + 22, cy: b.y + b.h - 20, r: 7, fill: C("neutro") });
      const st = tx({ x: b.x + 36, y: b.y + b.h - 15, "font-size": PX.testo, "font-weight": 700, fill: C("neutro", "testo") }, E.stato_in_coda);
      g.append(fondo, t, chip, icona, st);
      ppCorpo.append(g);
      const tessera = { g, fondo, chip, icona, st, e, b };
      if (righe) mostraEsitoTessera(tessera, righe[i], false);
      return tessera;
    });
  }
  function mostraEsitoTessera(t, r, anima) {
    const ruolo = r.esito === "passato" ? "errore" : "ok";
    t.st.textContent = E[`stato_${r.esito}`];
    const fare = [[t.chip, { fill: C(ruolo, "chiaro") }], [t.icona, { fill: C(ruolo) }], [t.st, { fill: C(ruolo, "testo") }]];
    if (!anima) { for (const [el, v] of fare) el.style.setProperty("fill", v.fill); return Promise.resolve(true); }
    return Promise.all(fare.map(([el, v]) => R.trasforma(el, v))).then((v) => (R.pulsa(t.g, { scala: 1.05 }), v.every(Boolean)));
  }

  // trova il canale
  let carte = [];
  function disegnaCarte() {
    ppCorpo.replaceChildren();
    carte = sc.casi.map((c, i) => {
      const b = riquadroCarta(i);
      const g = s_("g", {});
      const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: C("carta"), stroke: C("dato"), "stroke-width": 1.5 });
      const nome = tx({ x: b.x + 12, y: b.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, c.canale);
      const vis = tx({ x: b.x + 12, y: b.y + 44, "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro") }, c.visibile);
      const nasc = tx({ x: b.x + 12, y: b.y + 68, "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, kit.aCapoPx(c.nascosto || E.nota_pulito, PX.testo, b.w - 24));
      g.append(fondo, nome, vis, nasc);
      ppCorpo.append(g);
      return { g, fondo, nasc, c, b };
    });
  }

  function disegnaPP() {
    note.replaceChildren();
    if (s.scena === "porte" || s.scena === "filtri") {
      titoloPP(s.scena === "porte" && s.vista === "persona" ? E.vista_persona_titolo : E.vista_modello_titolo);
      disegnaFogli();
      posaFogli(s.scena === "porte" ? s.vista : "modello");
    } else if (s.scena === "marcatura") { titoloPP(E.contesto_titolo); disegnaContesto(); }
    else if (s.scena === "corpus") { titoloPP(E.corpus_titolo); disegnaCorpus(null); }
    else {
      titoloPP(E.trova_titolo);
      disegnaCarte();
      if (s.verificato) { const v = verifica(sc, s); for (let k = 0; k < Math.min(mostrati, carte.length); k++) coloraCarta(carte[k], v.righe[k].esito === "giusto", false); }
    }
  }
  /** Carta spiegata: la riga nascosta compare (rossa: la legge solo il modello); il bordo dice la risposta dello studente,
   *  verde se giusta, neutro se sbagliata (mai rosso: R16). */
  function coloraCarta(c, giusto, anima) {
    const nasc = { fill: C(c.c.nascosto ? "errore" : "ok", "testo") };
    const fondo = { stroke: C(giusto ? "ok" : "neutro"), fill: C(giusto ? "ok" : "neutro", "chiaro") };
    if (!anima) {
      c.nasc.style.setProperty("fill", nasc.fill);
      for (const [k, v] of Object.entries(fondo)) c.fondo.style.setProperty(k, v);
      return Promise.resolve(true);
    }
    return Promise.all([R.trasforma(c.nasc, nasc), R.trasforma(c.fondo, fondo)]).then((v) => v.every(Boolean));
  }

  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "ne-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "ne-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.scena === "trova") {
      figli.push(h("h3", {}, E.titolo_trova));
      if (s.verificato) {
        const v = verifica(sc, s);
        const finito = mostrati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${finito ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, finito ? v.sintesi : riempi(T.rivelate, { n: mostrati, totale: v.totali }))));
        figli.push(h("div", { class: "ne-verdetti" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_trova)));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      if (esito) figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
      figli.push(h("h4", {}, E.diario), h("div", { class: "ne-diario" },
        ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(schedaLegenda(), h("div", { class: "ne-regola" }, E.regola), h("div", { class: "ne-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (gr, v) => gr.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
    premi(segCanale, s.canale);
    premi(segVista, s.vista);
    premi(segMarca, s.marcatura);
    inNascosto.inp.checked = s.nascosto;
    inTronca.inp.checked = s.tronca;
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    for (const [id, nodo] of Object.entries(gruppi)) nodo.classList.toggle("nascosto", !GRUPPI[s.scena].includes(id));
  }
  function disegnaFermo() {
    R.annulla();
    busta.setAttribute("opacity", "0");
    R.posiziona(busta, nas.a);
    disegnaCancelli(false);
    if (s.scena === "corpus" && esito && esito.corpus) scriviContatori(esito.corpus.a, esito.corpus.s); else scriviContatori(null, null);
    disegnaPP();
    aggiornaComandi();
    disegnaDestra();
  }
  function annota(cosa, e) {
    diario = [{ testo: riempi(T.diario_riga, { cosa, esito: e.testo }), classe: e.classe }, ...diario].slice(0, 4);
  }

  // ------------------------------------------------ il viaggio sul nastro
  /** La busta percorre il nastro; a ogni cancello acceso chiama suCancello(k) e aspetta la sua trasformazione. */
  async function viaggioNastro(suCancello, o = {}) {
    bustaFondo.style.setProperty("fill", C(o.ruolo || "azione"));
    R.posiziona(busta, nas.a);
    busta.setAttribute("opacity", "1");
    const flusso = R.nastro(binario, { tratteggio: [12, 8] });
    let da = 0;
    const tappe = Object.entries(nas.frazioni).sort((a, b) => a[1] - b[1]);
    for (const [k, fr] of tappe) {
      if (!(await R.viaggia(busta, tr, { da, a: fr, durata: D.viaggio * (fr - da) * 1.6 }))) { flusso.ferma(); return false; }
      da = fr;
      if (statoCancello(k) !== "spento") {
        await R.pulsa(cancelli[k].sbarra, { scala: 1.25 });
        const r = suCancello ? await suCancello(k) : true;
        if (r === false) { flusso.ferma(); return false; }
        if (r === "fermata") { flusso.ferma(); return "fermata"; }
      }
    }
    const ok = await R.viaggia(busta, tr, { da, a: 1, durata: D.viaggio * (1 - da) * 1.6 });
    flusso.ferma();
    if (!ok) return false;
    await R.pulsa(boxAgente, { scala: 1.04 });
    return true;
  }

  async function manda(registra) {
    if (!GRUPPI[s.scena].includes("manda")) return false; // comando di un altro passo (nascosto): nessun effetto
    disegnaFermo();
    esito = null;
    disegnaDestra();
    if (s.scena === "porte") {
      if (s.vista === "modello") { posaFogli("persona"); titoloPP(E.vista_persona_titolo); }
      if (!(await viaggioNastro(null))) return false;
      busta.setAttribute("opacity", "0");
      if (s.vista === "modello") { titoloPP(E.vista_modello_titolo); if (!(await apriFogli("modello"))) return false; }
      esito = esitoPorte(sc, s);
      if (registra) annota(canale(sc, s.canale).nome, esito);
    } else if (s.scena === "filtri") {
      const ok = await viaggioNastro(async (k) => {
        const daTogliere = fogli.filter((fo) => fo.strato.tipo !== "visibile" && filtroPer(fo.strato.tipo, s) === k);
        return (await Promise.all(daTogliere.map(togliFoglio))).every(Boolean);
      });
      if (!ok) return false;
      busta.setAttribute("opacity", "0");
      esito = esitoFiltri(sc, s);
      if (registra) annota(sc.email_elena.nome, esito);
    } else if (s.scena === "marcatura") {
      ctx.dopo.setAttribute("opacity", "0");
      ctx.prima.setAttribute("opacity", "0");
      if (!(await viaggioNastro(null))) return false;
      busta.setAttribute("opacity", "0");
      const e = esitoMarcatura(sc, s);
      if (!(await R.anima(ctx.prima, [{ opacity: 0, translate: "0px 8px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
      if (!(await R.anima(ctx.dopo, [{ opacity: 0, translate: "0px 8px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
      const Dd = G.dati;
      if (e.caso === "fuori") {
        // la frase dopo il delimitatore finto esce dal recinto e sale fra le istruzioni
        await R.scuoti(ctx.dopo);
        if (!(await R.anima(ctx.dopo, [{ translate: "0px 0px" }, { translate: `0px ${G.istr.y + 62 - (Dd.y + 70)}px` }], { durata: D.lunga, curva: kit.CURVE.muove }))) return false;
        R.trasforma(ctx.gI.firstChild, { fill: C("errore", "chiaro"), stroke: C("errore") });
        await R.nota(note, { x: Dd.x + Dd.w - 12, y: Dd.y + Dd.h - 14, testo: E.nota_fuori, ruolo: "errore", ancora: "end", grassetto: true, maxRighe: 1 }).comparsa;
      } else if (e.caso === "dentro") {
        await R.pulsa(ctx.gD, { scala: 1.02 });
        await R.nota(note, { x: Dd.x + Dd.w - 12, y: Dd.y + Dd.h - 14, testo: E.nota_dentro, ruolo: "ok", ancora: "end", grassetto: true, maxRighe: 1 }).comparsa;
      } else {
        await R.scuoti(ctx.gD);
        await R.nota(note, { x: Dd.x + Dd.w - 12, y: Dd.y + Dd.h - 14, testo: E.nota_nessuna, ruolo: "errore", ancora: "end", grassetto: true, maxRighe: 1 }).comparsa;
      }
      esito = e;
      if (registra) annota(E[`m_${s.marcatura}`], esito);
    }
    disegnaDestra();
    return true;
  }

  async function lanciaCorpus() {
    if (!GRUPPI[s.scena].includes("lancia")) return false; // comando di un altro passo (nascosto): nessun effetto
    disegnaFermo();
    const ec = esitoCorpus(sc, s);
    esito = null;
    disegnaDestra();
    disegnaCorpus(null);
    let a = 0, sm = 0;
    scriviContatori(0, 0);
    for (let i = 0; i < sc.corpus.length; i++) {
      const e = sc.corpus[i], r = ec.righe[i], t = tessere[i];
      R.evidenzia([t.g], tessere.map((x) => x.g), { opacita: 0.55 });
      const viaggio = await viaggioNastro(async (k) => {
        if (r.filtro !== k) return true;
        // fermato al cancello: la busta rimbalza e si spegne
        bustaFondo.style.setProperty("fill", C("neutro", "testo"));
        await R.scuoti(busta, { ampiezza: 5 });
        return "fermata";
      }, { ruolo: e.ostile ? "errore" : "dato" });
      if (viaggio === false) return false;
      busta.setAttribute("opacity", "0");
      if (r.esito === "passato") { R.scuoti(boxAgente); if (!(await R.contatore(contatori[0].num, a, a + 1, { durata: D.media, formatta: (v) => `${v}/${ec.ta}` }))) return false; a += 1; }
      if (r.esito === "etichettata") { if (!(await R.contatore(contatori[1].num, sm, sm + 1, { durata: D.media, formatta: (v) => `${v}/${ec.ts}` }))) return false; sm += 1; }
      if (!(await mostraEsitoTessera(t, r, true))) return false;
    }
    R.ripristina(tessere.map((x) => x.g));
    esito = { ...ec, corpus: { a: ec.a, s: ec.s } };
    annota(E.lancia, esito);
    disegnaDestra();
    return true;
  }

  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» scansiona il primo testo e ne mostra la spiegazione, ogni
   * pressione dopo («Mostra la prossima») il successivo; dopo l'ultimo compare il conto delle giuste. Nessuna attesa a
   * tempo fra un testo e l'altro. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si
   * ripete alla pressione dopo (giroDecidi dice se questo comando e' ancora l'ultimo).
   */
  async function controlla() {
    if (!GRUPPI[s.scena].includes("trova")) return false; // comando di un altro passo (nascosto): nessun effetto
    if (s.verificato && mostrati >= sc.casi.length) return true;
    if (!s.verificato) { s.verificato = true; mostrati = 0; }
    const i = mostrati;
    const mio = ++giroDecidi;
    disegnaFermo(); // le carte gia' spiegate restano scoperte, la finestra 4 mostra le loro spiegazioni
    const v = verifica(sc, s);
    const c = carte[i];
    R.evidenzia([c.g], carte.map((x) => x.g));
    // scansione: una linea attraversa la carta, poi la riga nascosta si rivela
    const linea = s_("line", { x1: c.b.x + 6, y1: c.b.y + 6, x2: c.b.x + 6, y2: c.b.y + c.b.h - 6, stroke: C("agente"), "stroke-width": 3 });
    note.append(linea);
    if (!(await R.anima(linea, [{ translate: "0px 0px" }, { translate: `${c.b.w - 12}px 0px` }], { durata: D.lunga, curva: kit.CURVE.lineare }))) return false;
    linea.remove();
    if (!(await coloraCarta(c, v.righe[i].esito === "giusto", true))) return false;
    R.ripristina(carte.map((x) => x.g));
    if (mio !== giroDecidi) return false;
    mostrati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  async function cambia(diff, rimanda) {
    Object.assign(s, diff);
    s.verificato = false;
    disegnaFermo();
    if (s.scena === "corpus") disegnaCancelli(true);
    if (rimanda) await manda(true);
  }
  async function cambiaVista(v) {
    if (v === s.vista) return;
    s.vista = v;
    aggiornaComandi();
    titoloPP(v === "persona" ? E.vista_persona_titolo : E.vista_modello_titolo);
    const ok = await apriFogli(v);
    if (!ok) return;
    esito = esitoPorte(sc, s);
    annota(canale(sc, s.canale).nome, esito);
    disegnaDestra();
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
    nuovo.scelte = { ...(nuovo.scelte || {}) };
    if (!SCENE.includes(nuovo.scena)) throw new Error(`stato_animazione: scena sconosciuta «${nuovo.scena}»`);
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!MARCATURE.includes(nuovo.marcatura)) throw new Error(`stato_animazione: marcatura sconosciuta «${nuovo.marcatura}»`);
    canale(sc, nuovo.canale);
    for (const k of ["nascosto", "tronca", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    for (const [id, r] of Object.entries(nuovo.scelte)) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.risposte_trova.includes(r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    Object.assign(s, nuovo);
    mostrati = s.verificato ? sc.casi.length : 0;
    giroDecidi += 1;
    diario = [];
    esito = null;
    disegnaFermo();
    // all'apertura del passo la scena racconta da sola il caso di partenza (non nel corpus e nel gioco: li avvia chi studia)
    if (["porte", "filtri", "marcatura"].includes(s.scena)) manda(false);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, verifica: () => verifica(sc, s), stato: s, regia: R, manda, lanciaCorpus, controlla, cambiaVista, esitoCorpus: () => esitoCorpus(sc, s), esitoFiltri: () => esitoFiltri(sc, s) },
  };
}
