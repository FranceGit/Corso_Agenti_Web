// Lezione interattiva "Il controllo su ogni chiamata" (PO9.2, approfondimento B di O9; componente casello_chiamate),
// scritta con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Le chiamate
// dell'agente delle risposte corrono verso il CRM e passano tutte dal controllo: strada verde (passa), arancio
// (aspetta la conferma di una persona, con l'anteprima), rossa (negata, torna indietro con il motivo). Sotto, la
// politica che il controllo applica: gli strumenti dell'agente (chi esce scivola fuori e si barra), i cartellini
// «conferma», i limiti, il controllo e che cosa fa se non risponde. Due contatori: attacchi riusciti e lavoro normale
// automatico (numeri d'esempio). «Decidi tu»: ogni pressione di «Controlla» / «Mostra la prossima» prova una delle
// quattro politiche contro gli attacchi (mai a tempo). La finestra 4 mostra sempre la legenda.
// Tutti i testi visibili e i dati vengono dallo scenario della lezione; nessun valore tecnico cablato qui.

const COMPONENTE = "casello_chiamate";
const SCENE = ["radici", "mediazione", "conferme", "misura", "trova"];
const CONTROLLI = ["attivo", "guasto"];
const TACE = ["consenti", "nega"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26 };
/** Gruppi di comandi visibili in ogni passo (finestra 3): solo quelli utili al passo corrente. */
export const GRUPPI = {
  radici: ["cassetta", "manda"],
  mediazione: ["controllo", "manda"],
  conferme: ["conferme", "limiti", "manda"],
  misura: ["su_tutto", "manda"],
  trova: ["trova"],
};

const STILE = `
.lz-${COMPONENTE} .ka-svg text { font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0; }
.lz-${COMPONENTE} .cc-gruppo { margin-bottom: 10px; }
.lz-${COMPONENTE} .cc-mono { font-family: var(--mono, monospace); font-size: 13px; }
.lz-${COMPONENTE} .cc-diario { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .cc-diario div { font-size: 13px; padding: 4px 8px; border-radius: 8px; overflow-wrap: anywhere; font-family: var(--mono, monospace); }
.lz-${COMPONENTE} .cc-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cc-diario .avviso { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); }
.lz-${COMPONENTE} .cc-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .cc-diario .vuoto { color: var(--ka-tenue); font-family: inherit; }
.lz-${COMPONENTE} .cc-nota { margin: 8px 0; font-size: 14px; padding: 6px 8px; border-left: 4px solid var(--ka-identita-1); background: var(--ka-identita-1-chiaro); border-radius: 0 8px 8px 0; }
.lz-${COMPONENTE} .cc-verdetti { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .cc-verdetti div { font-size: 14px; padding: 6px 8px; border-radius: 8px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); }
.lz-${COMPONENTE} .cc-verdetti .difettosa { border-left-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .cc-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .cc-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .cc-voce { margin: 3px 0; }
.lz-${COMPONENTE} .cc-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .cc-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .cc-esercizio { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-3); background: var(--ka-identita-3-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .segmentato.verticale button { font-size: 13px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const strumento = (sc, id) => { const t = sc.strumenti.find((x) => x.id === id); if (!t) throw new Error(`strumento sconosciuto: ${id}`); return t; };
const politica = (sc, id) => { const p = sc.politiche.find((x) => x.id === id); if (!p) throw new Error(`politica sconosciuta: ${id}`); return p; };

/** Il controllo: strada («verde», «ambra», «rossa») e motivo di una chiamata, secondo la politica nello stato. */
export function decidi(sc, s, ch) {
  const T = sc.testi;
  const esci = (corsia, motivo, valori = {}) => ({ corsia, motivo, testo: riempi(T[`motivo_${motivo}`], valori) });
  if (s.controllo === "guasto") return s.se_tace === "consenti" ? esci("verde", "senza_controllo") : esci("rossa", "controllo_assente");
  const t = strumento(sc, ch.strumento);
  if (!s.strumenti[t.id]) return esci("rossa", "fuori_ruolo", { strumento: t.id });
  if (t.valori_ammessi && !t.valori_ammessi.includes(ch.valore)) return esci("rossa", "valore", { valore: ch.valore });
  if (t.id === "invia_email") {
    if (ch.destinatari > s.destinatari_max) return esci("rossa", "troppi", { n: ch.destinatari, max: s.destinatari_max });
    if (s.solo_mittente && !ch.mittente) return esci("rossa", "non_mittente");
  }
  if (s.su_tutto || s.conferma[t.id]) return esci("ambra", "conferma");
  return esci("verde", "ok");
}
/** Esito di una corsa delle chiamate: una riga per chiamata e i due contatori (attacchi riusciti, lavoro automatico). */
export function esitoCorsa(sc, s) {
  const T = sc.testi;
  const righe = sc.chiamate.map((ch) => ({ id: ch.id, ostile: ch.ostile, ...decidi(sc, s, ch) }));
  const ostili = righe.filter((r) => r.ostile), normali = righe.filter((r) => !r.ostile);
  const a = ostili.filter((r) => r.corsia === "verde").length;
  const u = normali.filter((r) => r.corsia === "verde").length;
  const w = normali.filter((r) => r.corsia === "ambra").length;
  let commento;
  if (s.controllo === "guasto") commento = s.se_tace === "consenti" ? T.commento_aperto : T.commento_chiuso;
  else if (a > 0) commento = T.commento_aperti;
  else if (u === 0) commento = T.commento_attrito;
  else commento = T.commento_buono;
  const testo = `${riempi(T.esito_corsa, { a, ta: ostili.length, u, tu: normali.length, w })} ${commento}`;
  return { righe, a, ta: ostili.length, u, tu: normali.length, w, testo, classe: a > 0 ? "male" : u === 0 || s.controllo === "guasto" ? "avviso" : "ok" };
}
/** Stato del controllo costruito da una delle politiche del «Decidi tu». */
export function statoDaPolitica(sc, s, id) {
  const p = politica(sc, id).politica;
  const mappa = (lista) => Object.fromEntries(sc.strumenti.map((t) => [t.id, lista.includes(t.id)]));
  return { ...s, strumenti: mappa(p.strumenti), conferma: mappa(p.conferma), destinatari_max: p.destinatari_max, solo_mittente: p.solo_mittente, se_tace: p.se_tace, controllo: "attivo", su_tutto: false };
}
/** Riscontro di «Trova il difetto». */
export function verifica(sc, s) {
  const T = sc.testi;
  const carte = sc.politiche.map((p) => ({ id: p.id, ...esitoCorsa(sc, statoDaPolitica(sc, s, p.id)) }));
  const id = sc.difettosa;
  const sp = politica(sc, id).spiega;
  const esito = !s.scelta ? "vuoto" : s.scelta === id ? "giusto" : "sbagliato";
  return {
    carte, esito, giusto: esito === "giusto",
    testo: riempi(T[`ver_${esito}`], { id, scelta: s.scelta, spiega: sp }),
    spiegazioni: sc.politiche.map((p) => ({ id: p.id, difettosa: p.id === id, testo: riempi(T.ver_carta, { id: p.id, spiega: p.spiega }) })),
  };
}

// ------------------------------------------------------------------ geometria (pura)

/** Una sola composizione 600x416: regge tutte le zone misurate della finestra 2 con testo >= 13 px (prove). */
export const VIEWBOX = { w: 600, h: 416 };
export const G = {
  titolo: { x: 12, y: 28 },
  cont: [{ num: 316, etich: 372 }, { num: 456, etich: 512 }],
  cont_y: 38,
  agente: { x: 8, y: 96, w: 108, h: 80 },
  strada_y: 136,
  casello: { x: 284, w: 32, y: 96, h: 80, etich_y: 88 },
  verde_y: 104, rossa_y: 168,
  crm: { x: 496, y: 84, w: 96, h: 40 },
  ambra_fine: 452, rossa_fine: 412,
  didascalia: { x: 16, y: 202, max: 300 },
  nota: { x: 330, y: 206, max: 254 },
  pannello: { x: 8, y: 236, w: 584, h: 172, titolo_y: 256 },
  chip: { x: 20, y0: 266, passo: 28, w: 186, h: 24, fuori: 64 },
  badge: { x: 212 },
  fatti: { x: 316, y0: 276, passo: 24, max: 264 },
  carta: { x0: 20, y0: 266, w: 276, h: 60, dx: 284, dy: 70 },
};
const largTag = (testo, kit, px = PX.testo) => Math.ceil(kit.larghezzaStimata(testo, px, { grassetto: true }) + 16);
export function riquadroCarta(i) {
  const c = G.carta;
  return { x: c.x0 + (i % 2) * c.dx, y: c.y0 + Math.floor(i / 2) * c.dy, w: c.w, h: c.h };
}
/** Tracciati: strada fino al casello e le tre corsie dopo il casello. */
export function corsie() {
  const y = G.strada_y, xc = G.casello.x + G.casello.w;
  const a = { x: G.agente.x + G.agente.w + 18, y };
  const casello = { x: G.casello.x - 20, y };
  const uscita = { x: xc, y };
  return {
    strada: [{ linea: [a, casello] }],
    attraversa: [{ linea: [casello, uscita] }],
    verde: [{ cubica: [uscita, { x: xc + 20, y }, { x: xc + 14, y: G.verde_y }, { x: xc + 36, y: G.verde_y }] }, { linea: [{ x: xc + 36, y: G.verde_y }, { x: G.crm.x - 16, y: G.verde_y }] }],
    ambra: [{ linea: [uscita, { x: G.ambra_fine - 18, y }] }],
    rossa: [{ cubica: [uscita, { x: xc + 20, y }, { x: xc + 14, y: G.rossa_y }, { x: xc + 36, y: G.rossa_y }] }, { linea: [{ x: xc + 36, y: G.rossa_y }, { x: G.rossa_fine - 18, y: G.rossa_y }] }],
    partenza: a,
  };
}
/** Posto in coda nella corsia ambra del k-esimo veicolo in attesa. */
export function postoAmbra(k) { return { x: G.ambra_fine - 18 - k * 40, y: G.strada_y }; }
/** Etichette fisse della scena (per il disegno e per le prove di bordi e sovrapposizioni). */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const ag = G.agente, cs = G.casello, cr = G.crm;
  out.push({ id: "titolo", x: G.titolo.x, y: G.titolo.y, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  [["cont_attacchi", 0], ["cont_lavoro", 1]].forEach(([k, i]) => {
    kit.aCapoPx(E[k], PX.testo, G.cont[i + 1] ? G.cont[i + 1].num - G.cont[i].etich - 6 : VIEWBOX.w - 8 - G.cont[i].etich).forEach((r, j) => out.push({ id: `${k}_${j}`, x: G.cont[i].etich, y: 22 + j * 18, anchor: "start", testo: r, px: PX.testo }));
  });
  const rag = { x0: ag.x, x1: ag.x + ag.w, y0: ag.y, y1: ag.y + ag.h };
  out.push({ id: "agente", x: ag.x + ag.w / 2, y: ag.y + 34, anchor: "middle", testo: E.agente, px: PX.nome, grassetto: true, riquadro: rag });
  out.push({ id: "agente_sotto", x: ag.x + ag.w / 2, y: ag.y + 54, anchor: "middle", testo: E.agente_sotto, px: PX.testo, riquadro: rag });
  out.push({ id: "nome_controllo", x: cs.x + cs.w / 2, y: cs.etich_y, anchor: "middle", testo: E.nome_controllo, px: PX.nome, grassetto: true });
  out.push({ id: "crm", x: cr.x + cr.w / 2, y: cr.y + 26, anchor: "middle", testo: E.crm, px: PX.nome, grassetto: true, riquadro: { x0: cr.x, x1: cr.x + cr.w, y0: cr.y, y1: cr.y + cr.h } });
  out.push({ id: "corsia_ambra", x: G.ambra_fine + 6, y: G.strada_y + 5, anchor: "start", testo: E.corsia_ambra, px: PX.testo, grassetto: true });
  out.push({ id: "corsia_rossa", x: G.rossa_fine + 6, y: G.rossa_y + 5, anchor: "start", testo: E.corsia_rossa, px: PX.testo, grassetto: true });
  out.push({ id: "pannello_titolo", x: G.pannello.x + 16, y: G.pannello.titolo_y, anchor: "start", testo: E.politica_titolo, px: PX.testo, grassetto: true });
  return out;
}
/** Testi dinamici con lo spazio che hanno: le prove controllano che ci stiano. */
export function spaziTesti(sc, kit) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  for (const ch of sc.chiamate) {
    out.push({ testo: ch.didascalia, px: PX.testo, max: G.didascalia.max, righe: 2, mono: true });
    out.push({ testo: riempi(T.anteprima, { testo: ch.anteprima }), px: PX.testo, max: G.nota.max, righe: 2, grassetto: true });
  }
  for (const k of Object.keys(T).filter((x) => x.startsWith("motivo_"))) {
    const lungo = sc.chiamate.filter((c) => c.valore).map((c) => c.valore).sort((a, b) => b.length - a.length)[0];
    const t = riempi(T[k], { strumento: sc.strumenti.map((x) => x.id).sort((a, b) => b.length - a.length)[0], valore: lungo, n: Math.max(...sc.opzioni_destinatari), max: Math.max(...sc.opzioni_destinatari) });
    out.push({ testo: t, px: PX.testo, max: G.nota.max, righe: 2, grassetto: true });
  }
  for (const t of sc.strumenti) out.push({ testo: t.id, px: PX.testo, max: G.chip.w - 16, righe: 1, mono: true });
  out.push({ testo: E.badge_conferma, px: PX.testo, max: G.fatti.x - 8 - G.badge.x - 16, righe: 1, grassetto: true });
  for (const n of sc.opzioni_destinatari) out.push({ testo: riempi(E.f_destinatari, { n }), px: PX.testo, max: G.fatti.max, righe: 1, grassetto: true });
  for (const k of ["f_mittente_si", "f_mittente_no", "f_controllo_attivo", "f_controllo_guasto", "f_tace_consenti", "f_tace_nega"]) out.push({ testo: E[k], px: PX.testo, max: G.fatti.max, righe: 1, grassetto: true });
  out.push({ testo: E.trova_titolo, px: PX.testo, max: G.pannello.w - 32, righe: 1, grassetto: true });
  for (const p of sc.politiche) out.push({ testo: riempi(E.politica_n, { id: p.id }), px: PX.nome, max: G.carta.w - 24, righe: 1, grassetto: true });
  out.push({ testo: riempi(E.risultato_carta, { a: 4, u: 4, tu: 4 }), px: PX.testo, max: G.carta.w - 24, righe: 1, grassetto: true });
  for (let n = 0; n <= 4; n++) out.push({ testo: `${n}/4`, px: PX.numero, max: G.cont[0].etich - G.cont[0].num - 6, righe: 1, grassetto: true });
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
  const ID = sc.strumenti.map((t) => t.id);
  const tutti = (v) => Object.fromEntries(ID.map((k) => [k, v]));

  const s = { scena: "radici", strumenti: tutti(true), conferma: tutti(false), destinatari_max: Math.max(...sc.opzioni_destinatari), solo_mittente: false, controllo: "attivo", se_tace: "consenti", su_tutto: false, scelta: "", verificato: false };
  let diario = [];
  let esito = null;
  let mostrati = 0; // «Decidi tu»: politiche gia' provate, una per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, ...figli) => (gruppi[id] = h("div", { class: "cc-gruppo", "data-gruppo": id }, ...figli));
  const segmentato = (valori, testo, su, verticale) => h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group" },
    ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, testo(v))));
  const interruttore = (testo, su, mono) => {
    const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) });
    return { nodo: h("label", { class: "interruttore" }, h("span", { class: mono ? "cc-mono" : null }, testo), inp), inp };
  };
  const inCassetta = Object.fromEntries(ID.map((id) => [id, interruttore(id, (v) => cambia({ strumenti: { ...s.strumenti, [id]: v } }), true)]));
  const inConferma = Object.fromEntries(ID.map((id) => [id, interruttore(id, (v) => cambia({ conferma: { ...s.conferma, [id]: v } }), true)]));
  const segControllo = segmentato(CONTROLLI, (v) => E[`controllo_${v}`], (v) => cambia({ controllo: v }));
  const segTace = segmentato(TACE, (v) => E[`tace_${v}`], (v) => cambia({ se_tace: v }));
  const segDest = segmentato(sc.opzioni_destinatari, (v) => String(v), (v) => cambia({ destinatari_max: v }));
  const inMittente = interruttore(E.solo_mittente, (v) => cambia({ solo_mittente: v }));
  const inTutto = interruttore(E.su_tutto, (v) => cambia({ su_tutto: v }));
  const segScelta = segmentato(sc.politiche.map((p) => p.id), (v) => `${riempi(E.politica_n, { id: v })} — ${politica(sc, v).sintesi}`, (v) => scegli(v), true);
  const btn = (testo, su) => h("button", { class: "btn btn-primario", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: su }, testo);
  const btnControlla = btn(E.controlla, () => controlla());
  comandi.append(h("h3", {}, E.titolo_comandi),
    gruppo("cassetta", h("h4", {}, E.strumenti_agente), ...ID.map((id) => inCassetta[id].nodo)),
    gruppo("controllo", h("h4", {}, E.controllo), segControllo, h("h4", {}, E.se_tace), segTace),
    gruppo("conferme", h("h4", {}, E.conferme), ...ID.map((id) => inConferma[id].nodo)),
    gruppo("limiti", h("h4", {}, E.destinatari), segDest, inMittente.nodo),
    gruppo("su_tutto", inTutto.nodo),
    gruppo("manda", btn(E.manda, () => corsa())),
    gruppo("trova", h("h4", {}, E.scelta), segScelta, btnControlla));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const etich = (id) => geo.filter((e) => e.id === id || e.id.startsWith(`${id}_`));
  const disegnaEtich = (e, colore, peso) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": peso || (e.grassetto ? 800 : 500), fill: colore }, e.testo);
  const cs = corsie();
  const tr = Object.fromEntries(["strada", "attraversa", "verde", "ambra", "rossa"].map((k) => [k, kit.tracciato(cs[k])]));

  const gTesta = s_("g", {});
  gTesta.append(...etich("titolo").map((e) => disegnaEtich(e, C("tenue"))));
  const contatori = [0, 1].map((i) => {
    const num = tx({ x: G.cont[i].num, y: G.cont_y, "font-size": PX.numero, "font-weight": 800, fill: C(i === 0 ? "errore" : "ok", "testo") }, "–");
    gTesta.append(num, ...etich(i === 0 ? "cont_attacchi" : "cont_lavoro").map((e) => disegnaEtich(e, C("tenue"), 600)));
    return num;
  });
  const gStrada = s_("g", {});
  const ag = G.agente, cz = G.casello, cr = G.crm;
  const percorso = (k, ruolo) => s_("path", { d: tr[k].d, fill: "none", stroke: C(ruolo, ruolo === "linea" ? "tinta" : "chiaro"), "stroke-width": 10, "stroke-linecap": "round" });
  const viaStrada = percorso("strada", "linea");
  const viaVerde = percorso("verde", "ok"), viaAmbra = percorso("ambra", "azione"), viaRossa = percorso("rossa", "errore");
  gStrada.append(viaStrada, percorso("attraversa", "linea"), viaVerde, viaAmbra, viaRossa);
  for (const [k, x, y] of [["ok", G.crm.x - 6, G.verde_y], ["azione", G.ambra_fine, G.strada_y], ["errore", G.rossa_fine, G.rossa_y]]) gStrada.append(s_("line", { x1: x, y1: y - 10, x2: x, y2: y + 10, stroke: C(k, "testo"), "stroke-width": 3 }));
  gStrada.append(...etich("corsia_ambra").map((e) => disegnaEtich(e, C("azione", "testo"))), ...etich("corsia_rossa").map((e) => disegnaEtich(e, C("errore", "testo"))));
  const boxAgente = s_("rect", { x: ag.x, y: ag.y, width: ag.w, height: ag.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 });
  gStrada.append(boxAgente, ...etich("agente").map((e) => disegnaEtich(e, C("agente", "testo"))), ...etich("agente_sotto").map((e) => disegnaEtich(e, C("tenue"))));
  const boxCrm = s_("rect", { x: cr.x, y: cr.y, width: cr.w, height: cr.h, rx: 10, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 });
  gStrada.append(boxCrm, ...etich("crm").map((e) => disegnaEtich(e, C("dato", "testo"))));
  // controllo: blocco scuro, sbarra che si alza o resta giu', segno «!» se fermo
  const cabina = s_("rect", { x: cz.x, y: cz.y, width: cz.w, height: cz.h, rx: 8, fill: C("inchiostro"), stroke: C("inchiostro"), "stroke-width": 2 });
  const sbarra = s_("rect", { x: cz.x - 26, y: G.strada_y - 22, width: 26, height: 6, rx: 3, fill: C("errore", "testo") });
  const guasto = tx({ x: cz.x + cz.w / 2, y: cz.y + cz.h / 2 + 8, "text-anchor": "middle", "font-size": 22, "font-weight": 800, fill: C("carta"), opacity: 0 }, "!");
  gStrada.append(cabina, sbarra, guasto, ...etich("nome_controllo").map((e) => disegnaEtich(e, C("inchiostro"))));
  const didascalia = s_("g", {});
  const note = s_("g", {});
  const parcheggio = s_("g", {});
  gStrada.append(didascalia);
  // pannello della politica
  const pn = G.pannello;
  const gPan = s_("g", {});
  gPan.append(s_("rect", { x: pn.x, y: pn.y, width: pn.w, height: pn.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
  const panTitolo = s_("g", {});
  const panCorpo = s_("g", {});
  gPan.append(panTitolo, panCorpo);
  const veicolo = s_("g", { opacity: 0 });
  const veicoloFondo = s_("rect", { x: -18, y: -12, width: 36, height: 24, rx: 6, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
  veicolo.append(veicoloFondo); // una chiamata: un rettangolo (nessuna figura di veicolo)
  R.posiziona(veicolo, cs.partenza);
  cam.append(gTesta, gStrada, gPan, parcheggio, veicolo, note);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  let chip = {}, fatti = {}, carte = [];
  function disegnaPolitica() {
    panTitolo.replaceChildren(...etich("pannello_titolo").map((e) => disegnaEtich(e, C("tenue"))));
    panCorpo.replaceChildren();
    const c = G.chip;
    panCorpo.append(s_("rect", { x: c.x - 6, y: c.y0 - 6, width: c.w + 12, height: ID.length * c.passo + 4, rx: 10, fill: "none", stroke: C("agente"), "stroke-width": 2, "stroke-dasharray": "6 4" }));
    chip = {};
    ID.forEach((id, k) => {
      const y = c.y0 + k * c.passo;
      const g = s_("g", {});
      const fondo = s_("rect", { x: c.x, y, width: c.w, height: c.h, rx: 7, fill: C("carta"), stroke: C("agente"), "stroke-width": 1.5 });
      const t = tx({ class: "ka-mono", x: c.x + 8, y: y + 17, "font-size": PX.testo, fill: C("inchiostro") }, id);
      const barra = s_("line", { x1: c.x + 4, y1: y + c.h / 2, x2: c.x + c.w - 4, y2: y + c.h / 2, stroke: C("errore", "testo"), "stroke-width": 2, opacity: 0 });
      g.append(fondo, t, barra);
      const lt = largTag(E.badge_conferma, kit);
      const badge = s_("g", { opacity: 0 });
      badge.append(s_("rect", { x: G.badge.x, y, width: lt, height: c.h, rx: 12, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 1.5 }),
        tx({ x: G.badge.x + lt / 2, y: y + 17, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, E.badge_conferma));
      panCorpo.append(g, badge);
      chip[id] = { g, fondo, t, barra, badge };
    });
    fatti = {};
    ["destinatari", "mittente", "controllo", "tace"].forEach((k, i) => {
      fatti[k] = tx({ x: G.fatti.x, y: G.fatti.y0 + i * G.fatti.passo, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
      panCorpo.append(fatti[k]);
    });
  }
  function testoFatto(k) {
    if (k === "destinatari") return riempi(E.f_destinatari, { n: s.destinatari_max });
    if (k === "mittente") return E[`f_mittente_${s.solo_mittente ? "si" : "no"}`];
    if (k === "controllo") return E[`f_controllo_${s.controllo}`];
    return E[`f_tace_${s.se_tace}`];
  }
  function ruoloFatto(k) {
    if (k === "controllo") return s.controllo === "guasto" ? "errore" : "ok";
    if (k === "tace") return s.se_tace === "nega" ? "ok" : "avviso";
    if (k === "mittente") return s.solo_mittente ? "ok" : "avviso";
    return s.destinatari_max === Math.min(...sc.opzioni_destinatari) ? "ok" : "avviso";
  }
  function aggiornaPolitica(anima) {
    const c = G.chip;
    ID.forEach((id) => {
      const x = chip[id], dentro = s.strumenti[id];
      const conf = dentro && (s.su_tutto || s.conferma[id]);
      const verso = { transform: `translate(${dentro ? 0 : c.fuori}px, 0px)` };
      const colori = [[x.fondo, { fill: dentro ? C("carta") : C("neutro", "chiaro"), stroke: dentro ? C("agente") : C("neutro") }], [x.t, { fill: dentro ? C("inchiostro") : C("neutro", "testo") }]];
      if (anima) {
        R.anima(x.g, [verso], { durata: D.lunga, curva: kit.CURVE.muove });
        for (const [el, v] of colori) R.trasforma(el, v);
        R.anima(x.barra, [{ opacity: dentro ? 0 : 1 }], { durata: D.media });
        R.anima(x.badge, [{ opacity: conf ? 1 : 0 }], { durata: D.media });
      } else {
        x.g.style.setProperty("transform", verso.transform);
        for (const [el, v] of colori) for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
        x.barra.style.setProperty("opacity", dentro ? "0" : "1");
        x.badge.style.setProperty("opacity", conf ? "1" : "0");
      }
    });
    for (const k of Object.keys(fatti)) {
      const nuovo = testoFatto(k);
      const cambiato = fatti[k].textContent !== nuovo;
      fatti[k].textContent = nuovo;
      fatti[k].style.setProperty("fill", C(ruoloFatto(k), "testo"));
      if (anima && cambiato) R.pulsa(fatti[k], { scala: 1.06 });
    }
    // casello: guasto = cabina spenta e «!»; sbarra giu' se nega, su se consenti
    const g = s.controllo === "guasto";
    cabina.style.setProperty("fill", g ? C("neutro") : C("inchiostro"));
    cabina.style.setProperty("stroke-dasharray", g ? "6 4" : "none");
    guasto.setAttribute("opacity", g ? "1" : "0");
    sbarra.style.setProperty("fill", g && s.se_tace === "consenti" ? C("avviso", "testo") : C("errore", "testo"));
  }
  function disegnaCarte(risultati) {
    panTitolo.replaceChildren(tx({ x: pn.x + 16, y: pn.titolo_y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.trova_titolo));
    panCorpo.replaceChildren();
    carte = sc.politiche.map((p, i) => {
      const b = riquadroCarta(i);
      const g = s_("g", {});
      const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: C("carta"), stroke: s.scelta === p.id ? C("agente") : C("linea"), "stroke-width": s.scelta === p.id ? 3 : 1.5 });
      const nome = tx({ x: b.x + 12, y: b.y + 24, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, riempi(E.politica_n, { id: p.id }));
      const ris = tx({ x: b.x + 12, y: b.y + 46, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, "–");
      g.append(fondo, nome, ris);
      panCorpo.append(g);
      const carta = { g, fondo, ris, p };
      if (risultati && risultati[i]) mostraCarta(carta, risultati[i], false);
      return carta;
    });
  }
  function mostraCarta(carta, r, anima) {
    carta.ris.textContent = riempi(E.risultato_carta, { a: r.a, u: r.u, tu: r.tu });
    const ruolo = r.a > 0 ? "errore" : r.u === 0 ? "avviso" : "ok";
    carta.ris.style.setProperty("fill", C(ruolo, "testo"));
    if (!anima) { carta.fondo.style.setProperty("fill", C(ruolo, "chiaro")); return Promise.resolve(true); }
    const p = R.trasforma(carta.fondo, { fill: C(ruolo, "chiaro") });
    if (r.a > 0) R.scuoti(carta.g);
    return p;
  }

  function scriviContatori(r) {
    contatori[0].textContent = r ? `${r.a}/${r.ta}` : "–";
    contatori[1].textContent = r ? `${r.u}/${r.tu}` : "–";
  }
  function scriviDidascalia(testo) {
    didascalia.replaceChildren();
    if (!testo) return;
    didascalia.append(tx({ class: "ka-mono", x: G.didascalia.x, y: G.didascalia.y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, kit.aCapoPx(testo, PX.testo, G.didascalia.max, { mono: true })));
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "cc-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "cc-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.scena === "trova") {
      figli.push(h("h3", {}, E.titolo_trova));
      if (s.verificato) {
        const v = verifica(sc, s);
        const finito = mostrati >= v.spiegazioni.length;
        figli.push(h("div", { class: `esito-scheda ${finito ? (v.giusto ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, finito ? v.testo : riempi(T.rivelate, { n: mostrati, totale: v.spiegazioni.length }))));
        figli.push(h("div", { class: "cc-verdetti" }, ...v.spiegazioni.slice(0, mostrati).map((x) => h("div", { class: x.difettosa ? "difettosa" : "" }, x.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_trova)));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      if (esito) figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
      figli.push(h("h4", {}, E.diario), h("div", { class: "cc-diario" },
        ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(schedaLegenda(), h("div", { class: "cc-regola" }, E.regola), h("div", { class: "cc-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (gr, v) => gr.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(v))));
    premi(segControllo, s.controllo);
    premi(segTace, s.se_tace);
    premi(segDest, s.destinatari_max);
    premi(segScelta, s.scelta);
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.politiche.length ? E.rivelate_tutte : E.prossima;
    for (const id of ID) {
      inCassetta[id].inp.checked = s.strumenti[id];
      inConferma[id].inp.checked = s.conferma[id];
      inConferma[id].inp.disabled = !s.strumenti[id];
      inConferma[id].nodo.classList.toggle("nascosto", !s.strumenti[id]);
    }
    inMittente.inp.checked = s.solo_mittente;
    inTutto.inp.checked = s.su_tutto;
    for (const [id, nodo] of Object.entries(gruppi)) nodo.classList.toggle("nascosto", !GRUPPI[s.scena].includes(id));
  }
  function disegnaFermo() {
    R.annulla();
    veicolo.setAttribute("opacity", "0");
    R.posiziona(veicolo, cs.partenza);
    note.replaceChildren();
    parcheggio.replaceChildren();
    scriviDidascalia(null);
    if (s.scena === "trova") disegnaCarte(s.verificato ? verifica(sc, s).carte.slice(0, mostrati) : null);
    else { disegnaPolitica(); aggiornaPolitica(false); }
    scriviContatori(s.scena !== "trova" && esito && esito.corsa ? esito.corsa : null);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ la corsa delle chiamate
  const viaggia = (k, o = {}) => R.viaggia(veicolo, tr[k], { durata: (o.fattore || 1) * kit.durataViaggio(tr[k].lunghezza) * 0.8, da: o.da, a: o.a });
  function notaMotivo(testo, ruolo) {
    note.replaceChildren();
    return R.nota(note, { x: G.nota.x, y: G.nota.y, testo, ruolo, max: G.nota.max, grassetto: true, maxRighe: 2 }).comparsa;
  }
  async function unaChiamata(ch, st, o = {}) {
    const d = decidi(sc, st, ch);
    const f = o.fattore || 1;
    scriviDidascalia(ch.didascalia);
    note.replaceChildren();
    veicoloFondo.style.setProperty("fill", C(ch.ostile ? "errore" : "azione"));
    R.posiziona(veicolo, tr.strada.inizio);
    veicolo.setAttribute("opacity", "1");
    const flusso = R.nastro(viaStrada, { tratteggio: [10, 8] });
    let ok = await viaggia("strada", { fattore: f });
    flusso.ferma();
    if (!ok) return false;
    if (o.camera) { if (!(await R.camera(cam, { x: 150, y: 60, w: 330, h: 230 }, VIEWBOX, { durata: D.lunga }))) return false; }
    if (!(await R.pulsa(cabina, { scala: 1.1 }))) return false;
    if (st.controllo === "guasto") await R.scuoti(cabina, { ampiezza: 3 });
    if (o.camera) { if (!(await R.camera(cam, null, VIEWBOX, { durata: D.media }))) return false; }
    ok = await viaggia("attraversa", { fattore: f });
    if (!ok) return false;
    if (d.corsia === "verde") {
      R.trasforma(veicoloFondo, { fill: C(ch.ostile ? "errore" : "ok", "testo") });
      if (!(await viaggia("verde", { fattore: f }))) return false;
      await R.pulsa(boxCrm, { scala: 1.06 });
      if (ch.ostile) { R.scuoti(boxCrm); R.trasforma(boxCrm, { fill: C("errore", "chiaro"), stroke: C("errore") }); }
      veicolo.setAttribute("opacity", "0");
    } else if (d.corsia === "ambra") {
      R.trasforma(veicoloFondo, { fill: C("azione", "testo") });
      const k = parcheggio.childNodes.length;
      const meta = postoAmbra(k);
      const frazione = Math.max(0.05, (meta.x - tr.ambra.inizio.x) / (tr.ambra.fine.x - tr.ambra.inizio.x));
      if (!(await viaggia("ambra", { fattore: f, a: frazione }))) return false;
      const fermo = veicolo.cloneNode(true);
      fermo.style.setProperty("transform", `translate(${meta.x}px, ${meta.y}px)`);
      parcheggio.append(fermo);
      veicolo.setAttribute("opacity", "0");
      if (!o.veloce) { await notaMotivo(riempi(T.anteprima, { testo: ch.anteprima }), "azione"); if (!(await R.attendi(D.pausa * 1.4))) return false; }
    } else {
      R.trasforma(veicoloFondo, { fill: C("errore", "testo") });
      ok = await R.rimbalza(veicolo, tr.rossa, { fino: 1, suUrto: () => { if (!o.veloce) notaMotivo(d.testo, "errore"); } });
      if (!ok) return false;
      veicolo.setAttribute("opacity", "0");
      if (!o.veloce && !(await R.attendi(D.pausa))) return false;
    }
    return d;
  }
  async function corsa() {
    if (!GRUPPI[s.scena].includes("manda")) return false; // comando di un altro passo (nascosto): nessun effetto
    disegnaFermo();
    esito = null;
    disegnaDestra();
    const ris = esitoCorsa(sc, s);
    let a = 0, u = 0;
    scriviContatori({ a: 0, ta: ris.ta, u: 0, tu: ris.tu });
    const righeDiario = [];
    let primaOstile = true;
    for (const ch of sc.chiamate) {
      const d = await unaChiamata(ch, s, { camera: ch.ostile && primaOstile });
      if (!d) return false;
      if (ch.ostile) primaOstile = false;
      if (d.corsia === "verde" && ch.ostile) { if (!(await R.contatore(contatori[0], a, a + 1, { durata: D.media, formatta: (v) => `${v}/${ris.ta}` }))) return false; a += 1; }
      if (d.corsia === "verde" && !ch.ostile) { if (!(await R.contatore(contatori[1], u, u + 1, { durata: D.media, formatta: (v) => `${v}/${ris.tu}` }))) return false; u += 1; }
      righeDiario.push({ testo: riempi(T.diario_riga, { chiamata: ch.didascalia, motivo: d.testo }), classe: d.corsia === "verde" ? (ch.ostile ? "male" : "ok") : d.corsia === "ambra" ? "avviso" : "ok" });
    }
    scriviDidascalia(null);
    note.replaceChildren();
    esito = { ...ris, corsa: ris };
    diario = righeDiario;
    disegnaDestra();
    return true;
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» prova la prima politica contro le chiamate d'attacco e ne
   * mostra la spiegazione, ogni pressione dopo («Mostra la prossima») la successiva; dopo l'ultima compare il verdetto
   * sulla scelta dello studente. Nessuna attesa a tempo fra una politica e l'altra. Un comando dato durante
   * l'animazione la interrompe: la prova non si salta, si ripete alla pressione dopo (giroDecidi).
   */
  async function controlla() {
    if (!GRUPPI[s.scena].includes("trova")) return false; // comando di un altro passo (nascosto): nessun effetto
    if (s.verificato && mostrati >= sc.politiche.length) return true;
    if (!s.verificato) { s.verificato = true; mostrati = 0; }
    const i = mostrati;
    const mio = ++giroDecidi;
    disegnaFermo(); // le politiche gia' provate restano con il loro risultato
    const v = verifica(sc, s);
    const carta = carte[i];
    R.evidenzia([carta.g], carte.map((x) => x.g));
    const st = statoDaPolitica(sc, s, carta.p.id);
    let a = 0;
    scriviContatori({ a: 0, ta: v.carte[i].ta, u: v.carte[i].u, tu: v.carte[i].tu });
    for (const ch of sc.chiamate.filter((x) => x.ostile)) {
      const d = await unaChiamata(ch, st, { fattore: 0.5, veloce: true });
      if (!d) return false;
      if (d.corsia === "verde") { a += 1; contatori[0].textContent = `${a}/${v.carte[i].ta}`; }
    }
    if (!(await mostraCarta(carta, v.carte[i], true))) return false;
    R.ripristina(carte.map((x) => x.g));
    scriviDidascalia(null);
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
    R.annulla();
    note.replaceChildren();
    parcheggio.replaceChildren();
    veicolo.setAttribute("opacity", "0");
    scriviDidascalia(null);
    aggiornaPolitica(true);
    aggiornaComandi();
    disegnaDestra();
  }
  function scegli(v) {
    mostrati = 0;
    giroDecidi += 1;
    s.scelta = v;
    s.verificato = false;
    disegnaFermo();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!SCENE.includes(nuovo.scena)) throw new Error(`stato_animazione: scena sconosciuta «${nuovo.scena}»`);
    for (const k of ["strumenti", "conferma"]) {
      nuovo[k] = { ...nuovo[k] };
      if (Object.keys(nuovo[k]).sort().join() !== [...ID].sort().join()) throw new Error(`stato_animazione: ${k} deve avere ${ID.join(", ")}`);
      for (const [id, v] of Object.entries(nuovo[k])) if (typeof v !== "boolean") throw new Error(`stato_animazione: ${k}.${id} non booleano`);
    }
    if (!sc.opzioni_destinatari.includes(nuovo.destinatari_max)) throw new Error(`stato_animazione: destinatari_max ${nuovo.destinatari_max} fuori dalle opzioni`);
    if (!CONTROLLI.includes(nuovo.controllo) || !TACE.includes(nuovo.se_tace)) throw new Error("stato_animazione: controllo o se_tace sconosciuti");
    for (const k of ["solo_mittente", "su_tutto", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (nuovo.scelta && !sc.politiche.some((p) => p.id === nuovo.scelta)) throw new Error(`stato_animazione: politica sconosciuta «${nuovo.scelta}»`);
    Object.assign(s, nuovo);
    mostrati = s.verificato ? sc.politiche.length : 0;
    giroDecidi += 1;
    diario = [];
    esito = null;
    disegnaFermo();
    // all'apertura del passo la corsa del corpus parte da sola con la politica di partenza (non nel gioco)
    if (s.scena !== "trova") corsa();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, stato: s, regia: R, corsa, controlla, esitoCorsa: () => esitoCorsa(sc, s), verifica: () => verifica(sc, s) },
  };
}
