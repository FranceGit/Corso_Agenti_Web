// Lezione interattiva P1.3 "Che cos'e' un agente AI": il giro percepisce -> ragiona -> agisce -> osserva.
// Riscritta con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md):
// la scheda del lead «Alfa» viaggia davvero sull'anello delle quattro fasi; ad «Agisce» un raggio collega lo
// strumento usato e un pacchetto va e torna; dopo «Osserva» la scheda si trasforma (colore ed etichetta); il
// contatore dei giri sale; limite di giri e guasti fermano il flusso con una barriera visibile. Clic su uno
// strumento: primo piano con le chiamate fatte in questo lavoro. Tutti i testi arrivano dallo scenario.

const COMPONENTE = "ciclo_agente";
const STAZIONI = ["percepisce", "ragiona", "agisce", "osserva"];
const RUOLO_STAZIONE = { percepisce: "dato", ragiona: "ragiona", agisce: "azione", osserva: "ok" };
const ANGOLO = { percepisce: -90, ragiona: 0, agisce: 90, osserva: 180 };
const SOSTA = 24; // gradi prima della stazione: li' si ferma la scheda, senza coprire l'icona
const NODO_R = 28;
const PX = { etichetta: 15, testo: 14, numero: 28 };
const BARRIERA = 66; // gradi: la barriera del limite sta poco prima di «Agisce»
const ZOOM = 1.12; // telecamera: zoom leggero sulla zona del raggio verso lo strumento
const BOLLA_W = 230;
const BOLLA_RIGHE = 2;
/**
 * Due composizioni della stessa scena (carta §4): «alto» 600x480 per zone strette o alte (strumenti in riga sotto
 * l'anello), «largo» 880x360 per zone larghe e basse (strumenti in colonna a destra). La scena sceglie quella che
 * rende il testo piu' grande nella zona disponibile (sceltaFormato).
 */
export const FORMATI = {
  alto: {
    vb: { w: 600, h: 480 },
    anello: { c: { x: 300, y: 200 }, rx: 170, ry: 110 },
    etichetta: {
      percepisce: { x: 300, y: 26, ancora: "middle", max: 260 },
      ragiona: { x: 508, y: 192, ancora: "start", max: 86 },
      osserva: { x: 92, y: 192, ancora: "end", max: 86 },
      agisce: { x: 300, y: 252, ancora: "middle", max: 200 },
    },
    bolla: { cx: 300, y: 164, ruolo_y: 152 },
    strumenti: { disposizione: "riga", x0: 10, passo: 148, y: 372, w: 136, h: 76 },
    giri: { x: 16, y: 28 },
    scheda: { x: 404, y: 10, w: 186, h: 70 },
    suggerimento: { x: 300, y: 470, ancora: "middle", max: 580 },
  },
  largo: {
    vb: { w: 880, h: 360 },
    anello: { c: { x: 300, y: 185 }, rx: 175, ry: 105 },
    etichetta: {
      percepisce: { x: 300, y: 24, ancora: "middle", max: 260 },
      ragiona: { x: 513, y: 177, ancora: "start", max: 86 },
      osserva: { x: 87, y: 177, ancora: "end", max: 84 },
      agisce: { x: 300, y: 230, ancora: "middle", max: 200 },
    },
    bolla: { cx: 300, y: 140, ruolo_y: 130 },
    strumenti: { disposizione: "colonna", x: 620, y0: 128, passo: 58, w: 252, h: 52 },
    giri: { x: 16, y: 28 },
    scheda: { x: 620, y: 8, w: 252, h: 70 },
    suggerimento: { x: 620, y: 98, ancora: "start", max: 250 },
  },
  // zone basse e strette (finestra «Guarda» a 1280x800: circa 611 x 380 px per il disegno): anello schiacciato,
  // strumenti in riga, niente suggerimento
  compatto: {
    vb: { w: 650, h: 392 },
    anello: { c: { x: 325, y: 170 }, rx: 200, ry: 92 },
    etichetta: {
      percepisce: { x: 325, y: 24, ancora: "middle", max: 260 },
      ragiona: { x: 561, y: 162, ancora: "start", max: 85 },
      osserva: { x: 89, y: 162, ancora: "end", max: 80 },
      agisce: { x: 325, y: 206, ancora: "middle", max: 200 },
    },
    bolla: { cx: 325, y: 130, ruolo_y: 122 },
    strumenti: { disposizione: "riga", x0: 10, passo: 160, y: 308, w: 150, h: 76 },
    giri: { x: 16, y: 28 },
    scheda: { x: 460, y: 8, w: 182, h: 70 },
    suggerimento: null,
  },
};
/** Formato che rende il testo piu' grande nella zona (larghezza x altezza disponibili, in px); a parita', «alto». */
export function sceltaFormato(larghezza, altezza) {
  const scala = (f) => Math.min(larghezza / FORMATI[f].vb.w, altezza / FORMATI[f].vb.h);
  let scelto = "alto";
  for (const f of ["compatto", "largo"]) if (scala(f) > scala(scelto) * 1.04) scelto = f;
  return scelto;
}
function formato(nome) {
  const f = FORMATI[nome];
  if (!f) throw new Error(`formato della scena sconosciuto: ${nome}`);
  return f;
}
function puntoAnello(f, gradi) {
  const a = (gradi * Math.PI) / 180;
  return { x: f.anello.c.x + f.anello.rx * Math.cos(a), y: f.anello.c.y + f.anello.ry * Math.sin(a) };
}
/** Riquadro dello strumento di indice i nel formato. */
export function riquadroStrumento(i, nome = "alto") {
  const t = formato(nome).strumenti;
  if (t.disposizione === "riga") return { x0: t.x0 + i * t.passo, y0: t.y, x1: t.x0 + i * t.passo + t.w, y1: t.y + t.h };
  return { x0: t.x, y0: t.y0 + i * t.passo, x1: t.x + t.w, y1: t.y0 + i * t.passo + t.h };
}
/** Tracciato (segmenti per kit.tracciato) del raggio da «Agisce» allo strumento i. */
export function segmentiRaggio(i, nome = "alto") {
  const f = formato(nome);
  const n = puntoAnello(f, ANGOLO.agisce);
  const r = riquadroStrumento(i, nome);
  if (f.strumenti.disposizione === "riga") {
    const da = { x: n.x, y: n.y + NODO_R };
    const a = { x: (r.x0 + r.x1) / 2, y: r.y0 };
    return [{ cubica: [da, { x: da.x, y: da.y + 20 }, { x: a.x, y: a.y - 22 }, a] }];
  }
  // colonna: sotto l'anello fino al corridoio a sinistra degli strumenti, poi su fino allo strumento
  const yb = n.y + NODO_R + 14;
  const xc = r.x0 - 12;
  const ym = (r.y0 + r.y1) / 2;
  return [
    { cubica: [{ x: n.x, y: n.y + NODO_R }, { x: n.x, y: yb }, { x: n.x + 10, y: yb }, { x: n.x + 24, y: yb }] },
    { linea: [{ x: n.x + 24, y: yb }, { x: xc - 14, y: yb }] },
    { cubica: [{ x: xc - 14, y: yb }, { x: xc, y: yb }, { x: xc, y: yb }, { x: xc, y: yb - 14 }] },
    { linea: [{ x: xc, y: yb - 14 }, { x: xc, y: ym + 12 }] },
    { cubica: [{ x: xc, y: ym + 12 }, { x: xc, y: ym }, { x: xc, y: ym }, { x: r.x0, y: ym }] },
  ];
}
/** Riquadro (x0, y0, x1, y1) di un'etichetta, stimato con il kit. */
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/**
 * Etichette fisse della scena (stazioni, strumenti, contatore, suggerimento), con coordinate e px: usate dal disegno e
 * dalle prove dei bordi (tests_js/misura_testi.mjs, tests_js/lezioni/ciclo_agente.mjs).
 */
export function geometriaEtichette(sc, kit, nome = "alto") {
  const f = formato(nome);
  const out = [];
  for (const st of sc.stazioni) {
    const pos = f.etichetta[st.id];
    if (!pos) throw new Error(`stazione sconosciuta nello scenario: ${st.id}`);
    out.push({ id: st.id, tipo: "stazione", x: pos.x, y: pos.y, anchor: pos.ancora, testo: st.nome, px: PX.etichetta, grassetto: true });
    const righe = kit.aCapoPx(st.breve, PX.testo, pos.max);
    righe.forEach((r, i) => out.push({ id: st.id, tipo: "didascalia", x: pos.x, y: pos.y + 18 + i * 17, anchor: pos.ancora, testo: r, px: PX.testo, grassetto: false, didascalia: true }));
    // «saltato» (solo con lo script fisso) sotto la didascalia delle fasi laterali; la fase in alto e' solo barrata
    if (st.id === "ragiona" || st.id === "osserva") out.push({ id: st.id, tipo: "saltato", x: pos.x, y: pos.y + 18 + righe.length * 17, anchor: pos.ancora, testo: sc.etichette.saltato, px: PX.testo, grassetto: true });
  }
  sc.strumenti.forEach((st, i) => {
    const r = riquadroStrumento(i, nome);
    const riquadro = { x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1 };
    if (f.strumenti.disposizione === "riga") {
      const righe = kit.aCapoPx(st.nome, PX.testo, r.x1 - r.x0 - 12, { grassetto: true });
      righe.forEach((t, k) => out.push({ id: st.id, tipo: "strumento", strumento: true, x: (r.x0 + r.x1) / 2, y: r.y0 + 50 + k * 17, anchor: "middle", testo: t, px: PX.testo, grassetto: true, riquadro }));
    } else {
      out.push({ id: st.id, tipo: "strumento", strumento: true, x: r.x0 + 50, y: (r.y0 + r.y1) / 2 + 5, anchor: "start", testo: st.nome, px: PX.testo, grassetto: true, riquadro });
    }
  });
  out.push({ id: "giri", tipo: "hud", x: f.giri.x, y: f.giri.y, anchor: "start", testo: sc.etichette.giri, px: PX.testo, grassetto: true });
  if (f.suggerimento) kit.aCapoPx(sc.etichette.suggerimento, PX.testo, f.suggerimento.max).forEach((t, k) =>
    out.push({ id: "suggerimento", tipo: "suggerimento", x: f.suggerimento.x, y: f.suggerimento.y + k * 17, anchor: f.suggerimento.ancora, testo: t, px: PX.testo, grassetto: false }));
  return out;
}
export function riquadroBolla(nome = "alto") {
  const b = formato(nome).bolla;
  const h = BOLLA_RIGHE * PX.testo * 1.3 + 12;
  return { x0: b.cx - BOLLA_W / 2, x1: b.cx + BOLLA_W / 2, y0: b.y, y1: b.y + h };
}
/** Forme fisse che le etichette non devono coprire (nodi, bolla, strumenti, scheda, corridoio dei raggi). */
export function formeFisse(sc, nome = "alto") {
  const f = formato(nome);
  const forme = STAZIONI.map((id) => { const p = puntoAnello(f, ANGOLO[id]); return { id: `nodo_${id}`, x0: p.x - NODO_R, x1: p.x + NODO_R, y0: p.y - NODO_R, y1: p.y + NODO_R }; });
  forme.push({ id: "bolla", ...riquadroBolla(nome) });
  sc.strumenti.forEach((st, i) => forme.push({ id: `strumento_${st.id}`, ...riquadroStrumento(i, nome) }));
  forme.push({ id: "scheda", x0: f.scheda.x, x1: f.scheda.x + f.scheda.w, y0: f.scheda.y, y1: f.scheda.y + f.scheda.h });
  return forme;
}
/** Spazio dei testi dinamici: le prove controllano che ogni nota e ogni stato ci stiano, in entrambi i formati. */
export function limitiTesti(nome = "alto") {
  const f = formato(nome);
  return { bolla: { max: BOLLA_W - 16, righe: BOLLA_RIGHE, px: PX.testo }, scheda: { max: f.scheda.w - 24, righe: 1, px: PX.testo }, scheda_titolo: { max: f.scheda.w - 24, px: PX.etichetta } };
}
export const VIEWBOX = FORMATI.alto.vb;


const ICONE_STAZIONE = {
  percepisce: '<path d="M-13,0 C-8,-8 8,-8 13,0 C8,8 -8,8 -13,0Z" fill="none" stroke="currentColor" stroke-width="2.4"/><circle r="4.2" fill="currentColor"/>',
  ragiona: '<path d="M-7,6 C-12,2 -12,-9 0,-11 C12,-9 12,2 7,6 L6,10 L-6,10Z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/><path d="M-4,14 h8" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
  agisce: '<path d="M2,-13 L-8,2 H0 L-2,13 L8,-2 H0Z" fill="currentColor"/>',
  osserva: '<circle cx="-2" cy="-2" r="8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M4,4 L11,11" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
};
const ICONE_STRUMENTO = {
  crm: '<ellipse cx="0" cy="-8" rx="10" ry="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-10,-8 v14 c0,5 20,5 20,0 v-14 M-10,-1 c0,5 20,5 20,0" fill="none" stroke="currentColor" stroke-width="2"/>',
  web: '<path d="M-11,9 h22 M-8,9 v-7 M-2,9 v-13 M4,9 v-9 M10,9 v-16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  calendario: '<rect x="-10" y="-8" width="20" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-10,-2 h20 M-5,-11 v5 M5,-11 v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="3" cy="4" r="2" fill="currentColor"/>',
  email: '<rect x="-11" y="-8" width="22" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-10,-6 L0,2 L10,-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
};
const ICONE_ESITO = {
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
  neutro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.5"/></svg>',
  avviso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M12 8v5M12 16.5v.5" stroke-linecap="round"/></svg>',
  male: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};
const RUOLO_ESITO = { ok: "ok", neutro: "agente", avviso: "avviso", male: "errore" };

const STILE = `
.lz-${COMPONENTE} .ca-barra { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 8px; }
.lz-${COMPONENTE} .ca-barra .velocita { display: flex; align-items: center; gap: 6px; font-size: .875rem; white-space: nowrap; }
.lz-${COMPONENTE} .ca-esito { margin-top: 10px; }
`;

// ------------------------------------------------------------------ geometria (pura)
// ------------------------------------------------------------------ logica dell'agente (pura)

function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return valori[k];
  });
}

export function calcolaPunteggio(sc, s) {
  const p = sc.punteggio;
  const ruolo = sc.lead.ruoli.find((r) => r.id === s.ruolo);
  if (!ruolo) throw new Error(`ruolo sconosciuto: ${s.ruolo}`);
  const parti = [];
  const pDip = s.dipendenti >= p.soglia_dipendenti ? p.punti_dipendenti : 0;
  const pVis = Math.min(p.massimo_punti_visite, s.visite * p.punti_per_visita);
  const pDec = ruolo.decide ? p.punti_decisore : 0;
  const pRis = s.ha_risposto ? p.punti_risposta : 0;
  parti.push({ chiave: "det_dipendenti", valori: { dipendenti: s.dipendenti, punti: pDip } });
  parti.push({ chiave: "det_visite", valori: { visite: s.visite, punti: pVis } });
  parti.push(ruolo.decide ? { chiave: "det_decide", valori: { punti: pDec } } : { chiave: "det_non_decide", valori: {} });
  if (s.ha_risposto) parti.push({ chiave: "det_risposta", valori: { punti: pRis } });
  const totale = pDip + pVis + pDec + pRis;
  const livello = totale >= p.soglia_caldo ? "caldo" : totale >= p.soglia_tiepido ? "tiepido" : "freddo";
  return { totale, livello, parti, ruolo };
}

/** Testo e ruolo di colore della scheda del lead per uno stato ({stato, punteggio, livello}). */
export function statoScheda(sc, lead) {
  const L = lead || { stato: "sconosciuto" };
  if (L.stato === "punteggio") return { testo: riempi(sc.stati_lead.punteggio, { livello: sc.livelli[L.livello], punteggio: L.punteggio }), ruolo: L.livello };
  const ruolo = { sconosciuto: "neutro", non_cliente: "neutro", cliente: "agente", errore: "errore" }[L.stato];
  if (!ruolo) throw new Error(`stato del lead sconosciuto: ${L.stato}`);
  return { testo: sc.stati_lead[L.stato], ruolo };
}

/**
 * Piano del lavoro: elenco di eventi {stazione, testo (diario), breve (bolla), giro, strumento?, stato?, fatto?,
 * misura?, lead?, stop?} e l'esito. Funzione pura dello scenario e dello stato dei comandi.
 */
export function pianifica(sc, s) {
  const T = sc.testi;
  const tx = (k, v) => riempi(T[k], v || {});
  // singolare quando il numero vale 1 («1 visita», «1 giro»), se lo scenario ha la variante <chiave>_1
  const txN = (k, v, n) => (n === 1 && T[`${k}_1`] ? tx(`${k}_1`, v) : tx(k, v));
  const obiettivo = sc.obiettivi.find((o) => o.id === s.obiettivo);
  if (!obiettivo) throw new Error(`obiettivo sconosciuto: ${s.obiettivo}`);
  const calc = calcolaPunteggio(sc, s);
  const base = { azienda: sc.lead.azienda, dipendenti: s.dipendenti, ruolo: calc.ruolo.nome, visite: s.visite };
  const nomeStrumento = (id) => { const t = sc.strumenti.find((x) => x.id === id); if (!t) throw new Error(`strumento sconosciuto: ${id}`); return t.nome; };

  if (s.modalita === "script") {
    const strumenti = ["email", "email", "calendario"];
    const eventi = ["scr_1", "scr_2", "scr_3"].map((k, i) => ({
      stazione: "agisce", testo: tx(k), breve: tx(`b_${k}`), strumento: strumenti[i], stato: "ok", giro: i + 1, script: true,
    }));
    const errori = [];
    if (s.gia_cliente) errori.push(tx("scr_err_cliente"));
    if (s.crm_guasto) errori.push(tx("scr_err_guasto"));
    if (!calc.ruolo.decide) errori.push(tx("scr_err_ruolo"));
    if (calc.livello === "freddo") errori.push(tx("scr_err_freddo"));
    if (s.obiettivo === "ordine") errori.push(tx("scr_err_ordine"));
    return { eventi, esito: { tipo: errori.length ? "male" : "avviso", testo: tx("scr_esito"), errori }, script: true };
  }

  // Ogni giro: percepisce -> ragiona -> (agisce -> osserva). L'ultimo giro non agisce: chiude.
  const giri = [];
  const g = (perc, rag, agi, oss) => giri.push({ perc, rag, agi, oss });
  const P = (testi, breve) => ({ testi, breve });
  const R = (k, v, extra) => ({ testo: tx(k, v), breve: tx(`b_${k}`, v), ...(extra || {}) });
  const A = (strumento, k, v, stato) => ({ strumento, testo: tx(k, v), breve: tx("b_agi", { strumento: nomeStrumento(strumento) }), stato: stato || "ok" });
  const O = (k, v, fattoK, fattoV, lead) => {
    const fatto = fattoK ? tx(fattoK, fattoV) : null;
    return { testo: tx(k, v), fatto, breve: fatto || tx("b_oss_errore"), lead };
  };
  const aggiorno = (fattoK, v) => P([tx("perc_aggiorno", { fatto: tx(fattoK, v) })], tx("b_perc_aggiorno", { fatto: tx(fattoK, v) }));

  g(P([tx("perc_obiettivo", { obiettivo: obiettivo.frase }), tx("perc_lead", base)], tx("b_perc_inizio")), R("rag_controllo", base),
    A("crm", "agi_cerca", base, s.crm_guasto ? "errore" : "ok"),
    s.crm_guasto ? O("oss_errore", {}, "fatto_errore", {}, { stato: "errore" })
      : s.gia_cliente ? O("oss_cliente", base, "fatto_cliente", {}, { stato: "cliente" })
        : O("oss_non_cliente", base, "fatto_non_cliente", {}, { stato: "non_cliente" }));

  let esito;
  if (s.crm_guasto) {
    for (let k = 2; k <= sc.tentativi_crm; k++) g(aggiorno("fatto_errore"), R("rag_riprovo"), A("crm", "agi_cerca", base, "errore"), O("oss_errore", {}));
    g(aggiorno("fatto_errore"), R("rag_arrendo"));
    esito = { tipo: "avviso", testo: tx("esito_guasto") };
  } else if (s.gia_cliente) {
    if (s.obiettivo === "ordine") {
      g(aggiorno("fatto_cliente"), R("rag_cliente_ordine"), A("crm", "agi_segna_cliente"), O("oss_salvato", {}, "fatto_salvato"));
      g(aggiorno("fatto_salvato"), R("rag_fine"));
      esito = { tipo: "ok", testo: tx("esito_cliente_ordine") };
    } else {
      g(aggiorno("fatto_cliente"), R("rag_cliente"), A("email", "agi_avviso", base), O("oss_avviso", {}, "fatto_avviso"));
      g(aggiorno("fatto_avviso"), R("rag_fine"));
      esito = { tipo: "neutro", testo: tx("esito_cliente") };
    }
  } else {
    g(aggiorno("fatto_non_cliente"), R("rag_dati"), A("web", "agi_visite"), O(s.visite === 1 && T.oss_visite_1 ? "oss_visite_1" : "oss_visite", base, s.visite === 1 && T.fatto_visite_1 ? "fatto_visite_1" : "fatto_visite", base));
    const livelloTesto = sc.livelli[calc.livello];
    const dettaglio = calc.parti.map((p) => txN(p.chiave, p.valori, p.valori.visite)).join(", ");
    const valori = { dettaglio, punteggio: calc.totale, massimo: sc.punteggio.massimo, livello: livelloTesto };
    const ragPunteggio = tx("rag_punteggio", valori);
    const misura = { valore: calc.totale, massimo: sc.punteggio.massimo, soglie: [sc.punteggio.soglia_tiepido, sc.punteggio.soglia_caldo], livello: calc.livello };
    const lead = { stato: "punteggio", punteggio: calc.totale, livello: calc.livello };
    const decisione = (k) => ({ testo: `${ragPunteggio} ${tx(k)}`, breve: tx("b_rag_punteggio", valori), fatto: tx("fatto_punteggio", { punteggio: calc.totale, livello: livelloTesto }), misura, lead });
    const percVisite = aggiorno(s.visite === 1 && T.fatto_visite_1 ? "fatto_visite_1" : "fatto_visite", base);
    if (s.obiettivo === "qualifica") {
      g(percVisite, decisione(`rag_q_${calc.livello}`), A("crm", `agi_q_${calc.livello}`), O("oss_salvato", {}, "fatto_salvato"));
      g(aggiorno("fatto_salvato"), R("rag_fine"));
      esito = { tipo: calc.livello === "caldo" ? "ok" : "neutro", testo: tx(`esito_q_${calc.livello}`) };
    } else if (s.obiettivo === "call") {
      if (calc.livello === "caldo") {
        g(percVisite, decisione("rag_c_caldo"), A("calendario", "agi_slot"), O("oss_slot", {}, "fatto_slot"));
        g(aggiorno("fatto_slot"), R("rag_bozza"), A("email", "agi_bozza"), O("oss_bozza", {}, "fatto_bozza"));
        g(aggiorno("fatto_bozza"), R("rag_fine"));
        esito = { tipo: "ok", testo: tx("esito_c_caldo") };
      } else {
        g(percVisite, decisione("rag_c_no"), A("crm", "agi_c_no"), O("oss_salvato", {}, "fatto_salvato"));
        g(aggiorno("fatto_salvato"), R("rag_fine"));
        esito = { tipo: "neutro", testo: tx("esito_c_no") };
      }
    } else {
      g(percVisite, decisione(calc.livello === "caldo" ? "rag_o_caldo" : "rag_o_altro"), A("crm", "agi_o", { punteggio: calc.totale }), O("oss_salvato", {}, "fatto_salvato"));
      g(aggiorno("fatto_salvato"), R("rag_fine"));
      esito = { tipo: "ok", testo: tx("esito_o") };
    }
  }

  // Appiattimento in eventi, con il freno del numero massimo di giri.
  const eventi = [];
  let azioni = 0;
  let ultimoFatto = null;
  for (const giro of giri) {
    if (giro.agi && azioni >= s.limite_giri) {
      const perc = ultimoFatto ? aggiornoTesto(ultimoFatto) : { testo: giro.perc.testi[0], breve: giro.perc.breve };
      eventi.push({ stazione: "percepisce", testo: perc.testo, breve: perc.breve, giro: azioni });
      eventi.push({ stazione: "ragiona", testo: txN("rag_limite", { massimo: s.limite_giri }, s.limite_giri), breve: txN("b_rag_limite", { massimo: s.limite_giri }, s.limite_giri), giro: azioni, stop: true });
      return { eventi, esito: { tipo: "avviso", testo: tx("esito_limite") }, fermatoDalLimite: true };
    }
    const n = Math.max(giro.agi ? azioni + 1 : azioni, 1);
    eventi.push({ stazione: "percepisce", testo: giro.perc.testi.join(" "), breve: giro.perc.breve, giro: n });
    eventi.push({ stazione: "ragiona", ...giro.rag, giro: n });
    if (giro.agi) {
      azioni += 1;
      eventi.push({ stazione: "agisce", ...giro.agi, giro: azioni });
      eventi.push({ stazione: "osserva", ...giro.oss, stato: giro.agi.stato, giro: azioni });
      if (giro.oss.fatto) ultimoFatto = giro.oss.fatto;
    }
  }
  return { eventi, esito };

  function aggiornoTesto(fatto) {
    return { testo: tx("perc_aggiorno", { fatto }), breve: tx("b_perc_aggiorno", { fatto }) };
  }
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const tempi = sc.tempi;
  const R = kit.regia();
  const C = kit.C;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const s = {
    obiettivo: sc.obiettivi[0].id, dipendenti: sc.lead.dipendenti.min, visite: sc.lead.visite.min, ruolo: sc.lead.ruoli[0].id,
    ha_risposto: false, gia_cliente: false, crm_guasto: false, limite_giri: sc.limite_giri.max, modalita: "agente",
  };
  let piano = null;
  let stazioneAttuale = "percepisce";
  let giroMostrato = 0;
  let leadMostrato = null;
  let primoPiano = null;
  let nomeFormato = "alto";
  let V = null; // nodi della scena del formato corrente

  // ------------------------------------------------ comandi (finestra ④)
  const comandi = h("aside", { class: "pannello" });
  const segObiettivo = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.obiettivo });
  sc.obiettivi.forEach((o) => segObiettivo.append(h("button", { "data-v": o.id, onclick: () => cambia({ obiettivo: o.id }) }, o.nome)));
  const cursore = (chiave, conf) => {
    const valore = h("b", {});
    const input = h("input", { type: "range", min: conf.min, max: conf.max, step: conf.passo || 1, "aria-label": conf.etichetta });
    input.addEventListener("input", () => { valore.textContent = input.value; });
    input.addEventListener("change", () => cambia({ [chiave]: Number(input.value) }));
    const nodo = h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, conf.etichetta), valore), input);
    return { nodo, imposta: (v) => { input.value = v; valore.textContent = String(v); } };
  };
  const cDip = cursore("dipendenti", sc.lead.dipendenti);
  const cVis = cursore("visite", sc.lead.visite);
  const cLim = cursore("limite_giri", sc.limite_giri);
  const selRuolo = h("select", { class: "scelta", "aria-label": sc.lead.etichetta_ruolo, onchange: (e) => cambia({ ruolo: e.target.value }) },
    sc.lead.ruoli.map((r) => h("option", { value: r.id }, r.nome)));
  const interruttore = (chiave, etichetta, pericolo) => {
    const input = h("input", { type: "checkbox", onchange: (e) => cambia({ [chiave]: e.target.checked }) });
    return { nodo: h("label", { class: pericolo ? "interruttore pericolo" : "interruttore" }, h("span", {}, etichetta), input), input };
  };
  const iRisp = interruttore("ha_risposto", sc.lead.etichetta_risposta);
  const iCli = interruttore("gia_cliente", sc.situazione.etichetta_gia_cliente);
  const iGua = interruttore("crm_guasto", sc.situazione.etichetta_crm_guasto, true);
  const segModo = h("div", { class: "segmentato", role: "group", "aria-label": E.modalita },
    h("button", { "data-v": "agente", onclick: () => cambia({ modalita: "agente" }) }, E.agente),
    h("button", { "data-v": "script", onclick: () => cambia({ modalita: "script" }) }, E.script));
  const avvisoCambio = h("div", { class: "avviso-cambio", "aria-live": "polite" });
  comandi.append(
    h("h3", {}, E.titolo_comandi),
    h("h4", {}, E.obiettivo), segObiettivo,
    h("h4", {}, `${E.lead}: ${sc.lead.azienda}`), cDip.nodo, cVis.nodo,
    h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, sc.lead.etichetta_ruolo)), selRuolo),
    iRisp.nodo,
    h("h4", {}, E.situazione), iCli.nodo, iGua.nodo, cLim.nodo,
    h("h4", {}, E.modalita), segModo, avvisoCambio);

  // ------------------------------------------------ scena (finestra ③): l'SVG si costruisce per il formato scelto
  const scena = h("div", { class: "scena" });
  const btnAvvia = h("button", { class: "btn btn-primario", onclick: () => (seq.inCorso ? seq.pausa() : seq.avvia()) });
  const btnPasso = h("button", { class: "btn", onclick: () => seq.passo() }, E.passo);
  const btnCapo = h("button", { class: "btn", onclick: () => seq.ricomincia() }, E.ricomincia);
  const vel = h("input", { type: "range", min: tempi.velocita_min, max: tempi.velocita_max, step: 0.25, value: tempi.velocita_iniziale, "aria-label": E.velocita, oninput: (e) => { R.velocita = Number(e.target.value); } });
  R.velocita = tempi.velocita_iniziale;
  const barra = h("div", { class: "ca-barra barra-riproduzione" }, btnAvvia, btnPasso, btnCapo, h("label", { class: "velocita" }, E.velocita, vel));
  scena.append(barra);

  function costruisciScena(nome) {
    const f = FORMATI[nome];
    const vb = f.vb;
    const S = R.scena({ viewBox: vb, etichetta: E.descrizione_scena });
    const cam = S.camera;
    const geo = geometriaEtichette(sc, kit, nome);
    const punto = (g) => puntoAnello(f, g);
    const v = { nome, f, vb, S, cam };

    // anello: base chiara + quattro archi colorati (uno per tratto, colore della fase di arrivo)
    const gAnello = s_("g", {});
    v.base = s_("ellipse", { cx: f.anello.c.x, cy: f.anello.c.y, rx: f.anello.rx, ry: f.anello.ry, fill: "none", stroke: C("linea"), "stroke-width": 14 });
    gAnello.append(v.base);
    v.archi = {};
    STAZIONI.forEach((id, i) => {
      const da = ANGOLO[STAZIONI[(i + 3) % 4]];
      const tr = kit.tracciato([{ ellisse: { ...f.anello, da: da + 8, a: da + 90 - 8 } }]);
      const p = s_("path", { d: tr.d, fill: "none", stroke: C(RUOLO_STAZIONE[id]), "stroke-width": 6, "stroke-linecap": "round", opacity: 0.45 });
      gAnello.append(p);
      v.archi[id] = p;
    });
    v.barriera = s_("g", { opacity: 0 });
    const pb = punto(BARRIERA);
    v.barriera.append(s_("rect", { x: pb.x - 30, y: pb.y - 6, width: 60, height: 12, rx: 6, fill: C("errore", "testo"), transform: `rotate(-32 ${pb.x} ${pb.y})` }),
      tx({ x: pb.x + 34, y: pb.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo") }, E.stop));
    cam.append(gAnello, v.barriera);

    // strumenti, con il raggio che parte da «Agisce»
    v.nodoAgisce = punto(ANGOLO.agisce);
    v.str = {};
    const gStrumenti = s_("g", {});
    const gRaggi = s_("g", {});
    sc.strumenti.forEach((st, i) => {
      const r = riquadroStrumento(i, nome);
      const c = { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
      const tr = kit.tracciato(segmentiRaggio(i, nome));
      const raggio = s_("path", { d: tr.d, fill: "none", stroke: C("azione"), "stroke-width": 3.5, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0 });
      gRaggi.append(raggio);
      const g = s_("g", { "data-strumento": st.id });
      const box = s_("rect", { class: "ka-bordo-fuoco", x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
      const posIcona = f.strumenti.disposizione === "riga" ? { x: c.x, y: r.y0 + 22 } : { x: r.x0 + 26, y: c.y };
      const ic = s_("g", { transform: `translate(${posIcona.x},${posIcona.y})`, color: C("tenue") });
      ic.innerHTML = ICONE_STRUMENTO[st.id] || "";
      const nomi = geo.filter((x) => x.strumento && x.id === st.id).map((x) => tx({ x: x.x, y: x.y, "text-anchor": x.anchor, "font-size": x.px, "font-weight": 700, fill: C("inchiostro") }, x.testo));
      const segno = s_("g", { opacity: 0, transform: `translate(${r.x1 - 8},${r.y0 + 8})` });
      segno.append(s_("circle", { r: 11, fill: C("errore", "testo") }), s_("path", { d: "M0,-6 V2 M0,5.5 V6", stroke: C("carta"), "stroke-width": 3, "stroke-linecap": "round" }));
      g.append(box, ic, ...nomi, segno);
      R.cliccabile(g, kit.riempi(E.apri_strumento, { nome: st.nome }), () => apriStrumento(st, i));
      gStrumenti.append(g);
      v.str[st.id] = { g, box, ic, segno, raggio, tr, c, r };
    });
    cam.append(gRaggi, gStrumenti);

    // stazioni
    v.nodi = {};
    const gStazioni = s_("g", {});
    sc.stazioni.forEach((st) => {
      const p = punto(ANGOLO[st.id]);
      const ruolo = RUOLO_STAZIONE[st.id];
      const g = s_("g", {});
      const alone = s_("circle", { cx: p.x, cy: p.y, r: NODO_R + 10, fill: C(ruolo, "chiaro"), opacity: 0 });
      const disco = s_("circle", { cx: p.x, cy: p.y, r: NODO_R, fill: C("carta"), stroke: C(ruolo), "stroke-width": 3.5 });
      const ic = s_("g", { transform: `translate(${p.x},${p.y})`, color: C(ruolo, "testo") });
      ic.innerHTML = ICONE_STAZIONE[st.id];
      const mie = geo.filter((x) => (x.tipo === "stazione" || x.tipo === "didascalia") && x.id === st.id);
      const etichette = mie.map((x) => tx({ x: x.x, y: x.y, "text-anchor": x.anchor, "font-size": x.px, "font-weight": x.grassetto ? 800 : 500, fill: x.grassetto ? C(ruolo, "testo") : C("tenue") }, x.testo));
      const es = geo.find((x) => x.tipo === "saltato" && x.id === st.id);
      const saltato = s_("g", { opacity: 0 });
      if (es) saltato.append(tx({ x: es.x, y: es.y, "text-anchor": es.anchor, "font-size": es.px, "font-weight": 800, fill: C("errore", "testo") }, es.testo));
      for (const x of mie) {
        const b = riquadroEtichetta(x, kit);
        saltato.append(s_("line", { x1: b.x0 - 2, x2: b.x1 + 2, y1: x.y - x.px * 0.32, y2: x.y - x.px * 0.32, stroke: C("errore", "testo"), "stroke-width": 2 }));
      }
      g.append(alone, disco, ic, ...etichette, saltato);
      gStazioni.append(g);
      v.nodi[st.id] = { g, alone, disco, saltato, p };
    });
    cam.append(gStazioni);

    // bolla centrale: che cosa pensa l'agente adesso
    v.rb = riquadroBolla(nome);
    v.ruoloAttore = tx({ x: f.bolla.cx, y: f.bolla.ruolo_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo"), "letter-spacing": "1" }, E.agente_centro);
    v.bollaFondo = s_("rect", { x: v.rb.x0, y: v.rb.y0, width: v.rb.x1 - v.rb.x0, height: v.rb.y1 - v.rb.y0, rx: 14, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
    v.bollaTesto = s_("g", {});
    cam.append(v.ruoloAttore, v.bollaFondo, v.bollaTesto);

    // contatore dei giri e scheda del lead
    const etGiri = geo.find((x) => x.id === "giri");
    v.numeroGiri = tx({ x: f.giri.x, y: f.giri.y + 34, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, "0");
    v.diMax = tx({ x: f.giri.x + 26, y: f.giri.y + 34, "font-size": PX.etichetta, "font-weight": 600, fill: C("tenue") }, " ");
    v.pallini = s_("g", {});
    cam.append(tx({ x: etGiri.x, y: etGiri.y, "font-size": etGiri.px, "font-weight": 700, fill: C("tenue") }, etGiri.testo), v.numeroGiri, v.diMax, v.pallini);
    const K = f.scheda;
    v.scheda = s_("g", {});
    v.schedaChip = s_("rect", { x: K.x + 12, y: K.y + 36, width: K.w - 24, height: 26, rx: 13, fill: C("neutro", "testo") });
    v.schedaTesto = tx({ x: K.x + 24, y: K.y + 54, "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, " ");
    v.scheda.append(s_("rect", { x: K.x, y: K.y, width: K.w, height: K.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }),
      tx({ x: K.x + 12, y: K.y + 24, "font-size": PX.etichetta, "font-weight": 800, fill: C("inchiostro") }, sc.lead.azienda), v.schedaChip, v.schedaTesto);
    cam.append(v.scheda);
    for (const e of geo.filter((x) => x.id === "suggerimento")) cam.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, fill: C("tenue") }, e.testo));

    // la scheda del lead che viaggia e il pacchetto della chiamata
    const larghezzaToken = kit.larghezzaStimata(sc.lead.sigla, PX.testo, { grassetto: true }) + 22;
    v.token = s_("g", {});
    v.tokenFondo = s_("rect", { x: -larghezzaToken / 2, y: -14, width: larghezzaToken, height: 28, rx: 14, fill: C("neutro", "testo"), stroke: C("carta"), "stroke-width": 2.5 });
    v.token.append(v.tokenFondo, tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, sc.lead.sigla));
    v.pacchetto = s_("g", { opacity: 0 });
    v.pacchettoFondo = s_("rect", { x: -10, y: -8, width: 20, height: 16, rx: 5, fill: C("azione") });
    v.pacchetto.append(v.pacchettoFondo, s_("path", { d: "M-6,-3 L0,2 L6,-3", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
    R.posiziona(v.pacchetto, v.nodoAgisce);
    R.posiziona(v.token, puntoAnello(f, ANGOLO.percepisce - SOSTA));
    cam.append(v.pacchetto, v.token);
    return v;
  }

  function montaFormato(nome) {
    const vecchio = V;
    nomeFormato = nome;
    V = costruisciScena(nome);
    if (vecchio) vecchio.S.svg.replaceWith(V.S.svg); else scena.prepend(V.S.svg);
  }

  // ------------------------------------------------ diario (finestra ②)
  const destra = h("aside", { class: "pannello destra" });
  const diario = h("div", { class: "diario", "aria-live": "polite" });
  const fatti = h("div", { class: "fatti" });
  const esitoBox = h("div", { class: "ca-esito" });
  destra.append(h("h3", {}, E.diario), diario, h("h3", {}, E.sa), fatti, esitoBox);

  montaFormato("alto");
  radice.replaceChildren(h("div", { class: "banco lz-ciclo_agente" }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const posSosta = (id) => puntoAnello(V.f, ANGOLO[id] - SOSTA);
  function scriviBolla(testo, ruolo) {
    const righe = kit.aCapoPx(testo, PX.testo, limitiTesti(nomeFormato).bolla.max);
    const cx = V.f.bolla.cx;
    const y0 = V.rb.y0 + (V.rb.y1 - V.rb.y0) / 2 - ((righe.length - 1) * PX.testo * 1.3) / 2 + 5;
    V.bollaTesto.replaceChildren(tx({ x: cx, y: y0, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 600, fill: C(ruolo, "testo") }, righe));
  }
  async function cambiaBolla(testo, ruolo) {
    if (!(await R.anima(V.bollaTesto, [{ opacity: 0 }], { durata: kit.DURATE.breve, curva: kit.CURVE.esce }))) return false;
    scriviBolla(testo, ruolo);
    return Promise.all([R.trasforma(V.bollaFondo, { stroke: C(ruolo) }), R.anima(V.bollaTesto, [{ opacity: 0 }, { opacity: 1 }], { durata: kit.DURATE.media })]).then((x) => x.every(Boolean));
  }
  function disegnaPallini(giro) {
    V.pallini.replaceChildren();
    if (piano && piano.script) return;
    const fermo = piano && piano.fermatoDalLimite && giro >= s.limite_giri && indiceFinito();
    for (let k = 0; k < s.limite_giri; k++) {
      const pieno = k < giro;
      V.pallini.append(s_("rect", { x: V.f.giri.x + k * 20, y: V.f.giri.y + 44, width: 16, height: 8, rx: 4,
        fill: pieno ? C(fermo ? "errore" : "agente", fermo ? "testo" : "tinta") : C("linea") }));
    }
  }
  const indiceFinito = () => seq && seq.indice >= seq.totale;
  async function aggiornaGiri(giro) {
    if (giro === giroMostrato) return true;
    const da = giroMostrato;
    giroMostrato = giro;
    disegnaPallini(giro);
    const ok = await R.contatore(V.numeroGiri, da, giro, { durata: kit.DURATE.media });
    if (ok) R.pulsa(V.numeroGiri);
    return ok;
  }
  function scriviScheda(lead) {
    const st = statoScheda(sc, lead);
    V.schedaTesto.textContent = st.testo;
    return st;
  }
  async function aggiornaLead(lead) {
    const st = statoScheda(sc, lead);
    const colore = C(st.ruolo, "testo");
    const da = leadMostrato && leadMostrato.stato === "punteggio" ? leadMostrato.punteggio : 0;
    leadMostrato = lead;
    const lavori = [R.trasforma(V.schedaChip, { fill: colore }), R.trasforma(V.tokenFondo, { fill: colore }), R.pulsa(V.token, { scala: 1.25 })];
    if (lead.stato === "punteggio") lavori.push(R.contatore(V.schedaTesto, da, lead.punteggio, { durata: kit.DURATE.lunga, formatta: (x) => statoScheda(sc, { ...lead, punteggio: x }).testo }));
    else scriviScheda(lead);
    return Promise.all(lavori).then((x) => x.every(Boolean));
  }

  function statoIniziale() {
    piano = pianifica(sc, s);
    const script = !!piano.script;
    stazioneAttuale = script ? "agisce" : "percepisce";
    giroMostrato = 0;
    leadMostrato = null;
    if (primoPiano) { primoPiano.g.remove(); primoPiano = null; }
    V.cam.style.removeProperty("transform");
    V.cam.style.removeProperty("opacity");
    R.posiziona(V.token, posSosta(stazioneAttuale));
    V.tokenFondo.style.setProperty("fill", C("neutro", "testo"));
    V.pacchetto.setAttribute("opacity", "0");
    V.barriera.style.setProperty("opacity", "0");
    V.numeroGiri.textContent = "0";
    V.diMax.textContent = kit.riempi(E.di_max_breve, { massimo: script ? piano.eventi.length : s.limite_giri });
    disegnaPallini(0);
    V.schedaChip.style.setProperty("fill", C("neutro", "testo"));
    scriviScheda(null);
    for (const id of STAZIONI) {
      const saltata = script && id !== "agisce";
      V.nodi[id].g.style.setProperty("opacity", saltata ? String(kit.SCENA.sbiadito) : "1");
      V.nodi[id].saltato.setAttribute("opacity", saltata ? "1" : "0");
      V.nodi[id].alone.setAttribute("opacity", "0");
      V.archi[id].style.setProperty("opacity", script ? "0.15" : "0.45");
    }
    V.base.setAttribute("stroke-dasharray", script ? "6 10" : "none");
    for (const t of Object.values(V.str)) {
      t.g.style.setProperty("opacity", "1");
      t.box.style.removeProperty("stroke"); t.box.style.removeProperty("fill");
      t.ic.setAttribute("color", C("tenue"));
      t.segno.setAttribute("opacity", "0");
      t.raggio.style.setProperty("opacity", "0");
    }
    V.ruoloAttore.textContent = script ? E.script_centro : E.agente_centro;
    V.ruoloAttore.setAttribute("fill", C(script ? "neutro" : "agente", "testo"));
    V.bollaFondo.style.setProperty("stroke", C(script ? "neutro" : "agente"));
    V.bollaFondo.style.removeProperty("fill");
    V.bollaTesto.style.removeProperty("opacity");
    scriviBolla(sc.obiettivi.find((o) => o.id === s.obiettivo).nome, script ? "neutro" : "agente");
    diario.replaceChildren(h("div", { class: "vuoto" }, E.vuoto));
    fatti.replaceChildren(h("span", { class: "vuoto" }, E.nessun_fatto));
    esitoBox.replaceChildren();
    aggiornaComandi();
  }

  // ------------------------------------------------ i passi del racconto
  async function viaggioAnello(verso) {
    if (verso === stazioneAttuale) return true;
    const da = ANGOLO[stazioneAttuale] - SOSTA;
    let a = ANGOLO[verso] - SOSTA;
    while (a <= da) a += 360;
    const tr = kit.tracciato([{ ellisse: { ...V.f.anello, da, a } }]);
    const arco = V.archi[verso];
    const flusso = R.nastro(arco, { tratteggio: [12, 8] });
    arco.style.setProperty("opacity", "1");
    const ok = await R.viaggia(V.token, tr, { durata: tempi.ms_viaggio * ((a - da) / 90) });
    flusso.ferma();
    arco.style.setProperty("opacity", "0.45");
    if (ok) stazioneAttuale = verso;
    return ok;
  }
  async function chiamaStrumento(ev) {
    const t = V.str[ev.strumento];
    if (!t) throw new Error(`strumento sconosciuto nello scenario: ${ev.strumento}`);
    const errore = ev.stato === "errore";
    const box = { w: V.vb.w / ZOOM, h: V.vb.h / ZOOM };
    box.x = Math.min(V.vb.w - box.w, Math.max(0, (V.nodoAgisce.x + t.c.x) / 2 - box.w / 2));
    box.y = Math.min(V.vb.h - box.h, Math.max(0, (V.nodoAgisce.y + t.c.y) / 2 - box.h / 2));
    R.camera(V.cam, box, V.vb, { durata: kit.DURATE.media });
    await R.evidenzia([t.g], Object.values(V.str).map((x) => x.g));
    t.raggio.style.setProperty("opacity", "1");
    if (!(await R.traccia(t.raggio, t.tr.lunghezza, { durata: kit.DURATE.media }))) return false;
    V.pacchetto.setAttribute("opacity", "1");
    V.pacchettoFondo.style.setProperty("fill", C("azione"));
    if (!(await R.viaggia(V.pacchetto, t.tr, { durata: kit.durataViaggio(t.tr.lunghezza) * 0.8 }))) return false;
    t.box.style.setProperty("stroke", C(errore ? "errore" : "azione", errore ? "testo" : "tinta"));
    t.box.style.setProperty("fill", C(errore ? "errore" : "azione", "chiaro"));
    t.ic.setAttribute("color", C(errore ? "errore" : "azione", "testo"));
    if (errore) { t.segno.setAttribute("opacity", "1"); await R.scuoti(t.g); } else await R.pulsa(t.box, { scala: 1.06 });
    V.pacchettoFondo.style.setProperty("fill", C(errore ? "errore" : "ok", errore ? "testo" : "tinta"));
    if (!(await R.viaggia(V.pacchetto, t.tr, { da: 1, a: 0, durata: kit.durataViaggio(t.tr.lunghezza) * 0.8 }))) return false;
    V.pacchetto.setAttribute("opacity", "0");
    // lo strumento torna a riposo (resta solo il segno del guasto) e la telecamera torna al quadro intero
    const fine = await Promise.all([
      R.anima(t.raggio, [{ opacity: 0 }], { durata: kit.DURATE.media }),
      R.trasforma(t.box, { stroke: errore ? C("errore", "testo") : C("linea"), fill: errore ? C("errore", "chiaro") : C("carta") }),
      R.camera(V.cam, null, V.vb, { durata: kit.DURATE.media }),
    ]);
    t.ic.setAttribute("color", errore ? C("errore", "testo") : C("tenue"));
    return fine.every(Boolean);
  }
  async function fermataLimite() {
    R.trasforma(V.barriera, { opacity: 1 });
    const da = ANGOLO.ragiona - SOSTA;
    const tr = kit.tracciato([{ ellisse: { ...V.f.anello, da, a: BARRIERA - 6 } }]);
    const ok = await R.rimbalza(V.token, tr, { fino: 1, ritorno: 0.35, suUrto: () => R.scuoti(V.barriera) });
    return ok;
  }
  async function passoScript(ev) {
    if (!(await aggiornaGiri(ev.giro))) return false;
    if (!(await cambiaBolla(ev.breve, "azione"))) return false;
    voceDiario(ev);
    return chiamaStrumento(ev);
  }
  async function eseguiEvento(ev) {
    if (ev.script) return passoScript(ev);
    if (!(await viaggioAnello(ev.stazione))) return false;
    const ruolo = RUOLO_STAZIONE[ev.stazione];
    const nodi = V.nodi;
    R.evidenzia([nodi[ev.stazione].g], STAZIONI.map((k) => nodi[k].g), { opacita: 0.55 });
    STAZIONI.forEach((k) => nodi[k].alone.setAttribute("opacity", k === ev.stazione ? "1" : "0"));
    R.pulsa(nodi[ev.stazione].disco);
    if (!(await aggiornaGiri(ev.giro))) return false;
    const ruoloBolla = ev.stop || (ev.stato === "errore" && ev.stazione === "osserva") ? "errore" : ruolo;
    if (!(await cambiaBolla(ev.breve, ruoloBolla))) return false;
    voceDiario(ev);
    if (ev.stazione === "ragiona" && ev.lead) { aggiungiFatto(ev.fatto); if (!(await aggiornaLead(ev.lead))) return false; }
    if (ev.stazione === "agisce" && ev.strumento && !(await chiamaStrumento(ev))) return false;
    if (ev.stazione === "osserva") {
      R.ripristina(Object.values(V.str).map((x) => x.g));
      if (ev.fatto) aggiungiFatto(ev.fatto);
      if (ev.lead && !(await aggiornaLead(ev.lead))) return false;
    }
    if (ev.stop && !(await fermataLimite())) return false;
    return true;
  }
  function mostraEsito() {
    const e = piano.esito;
    const scheda = h("div", { class: `esito-scheda ${e.tipo}` });
    scheda.innerHTML = ICONE_ESITO[e.tipo];
    scheda.append(h("div", {}, h("b", {}, E.esito), h("div", {}, e.testo),
      e.errori && e.errori.length ? h("div", {}, h("b", {}, E.attenzione), h("ul", { class: "elenco-errori" }, e.errori.map((x) => h("li", {}, x)))) : null));
    esitoBox.replaceChildren(scheda);
    const ruolo = RUOLO_ESITO[e.tipo];
    disegnaPallini(giroMostrato);
    R.trasforma(V.bollaFondo, { stroke: C(ruolo), fill: C(ruolo, "chiaro") });
    R.pulsa(V.scheda, { scala: 1.05 });
    if (!piano.script) R.ripristina(STAZIONI.map((k) => V.nodi[k].g));
    if (e.tipo === "avviso" || e.tipo === "male") R.scuoti(V.bollaFondo);
  }
  function voceDiario(ev) {
    const nomi = Object.fromEntries(sc.stazioni.map((x) => [x.id, x.nome]));
    const ruolo = RUOLO_STAZIONE[ev.stazione];
    const chip = h("div", { class: "chip", style: { background: C(ruolo, "testo") } });
    chip.innerHTML = `<svg viewBox="-16 -16 32 32" color="${C("carta")}">${ICONE_STAZIONE[ev.stazione]}</svg>`;
    const voce = h("div", { class: ev.stato === "errore" ? "voce-diario errore" : "voce-diario" }, chip,
      h("div", {}, h("div", { class: "chi", style: { color: C(ruolo, "testo") } }, nomi[ev.stazione]), h("div", { class: "testo" }, ev.testo)));
    const vuoto = diario.querySelector(".vuoto");
    if (vuoto) vuoto.remove();
    diario.append(voce);
    diario.scrollTop = diario.scrollHeight;
    R.anima(voce, [{ opacity: 0, translate: "0px 8px" }, { opacity: 1, translate: "0px 0px" }], { durata: kit.DURATE.media });
  }
  function aggiungiFatto(testo) {
    if (!testo) return;
    const vuoto = fatti.querySelector(".vuoto");
    if (vuoto) vuoto.remove();
    fatti.append(h("span", {}, testo));
  }

  // primo piano di uno strumento: che cosa gli ha chiesto l'agente in questo lavoro
  function apriStrumento(st, i) {
    if (primoPiano) { const p = primoPiano; primoPiano = null; p.chiudi(); return; }
    seq.pausa();
    const r = riquadroStrumento(i, nomeFormato);
    const chiamate = piano.eventi.filter((ev) => ev.stazione === "agisce" && ev.strumento === st.id);
    const a = { x: 40, y: Math.max(16, V.vb.h / 2 - 150), w: Math.min(520, V.vb.w - 80), h: Math.min(300, V.vb.h - 32) };
    primoPiano = R.primoPiano(V.S.sopra, {
      da: { x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 }, a, ruolo: "azione", sfondo: [V.cam],
      costruisci: (g, box) => {
        let y = box.y + 36;
        g.append(tx({ x: box.x + 20, y, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C("azione", "testo") }, st.nome));
        y += 24;
        g.append(tx({ x: box.x + 20, y, "font-size": PX.testo, fill: C("tenue") }, st.spiega));
        y += 32;
        g.append(tx({ x: box.x + 20, y, "font-size": PX.etichetta, "font-weight": 700, fill: C("inchiostro") }, E.chiamate));
        y += 24;
        const voci = chiamate.length ? chiamate.map((ev) => ev.testo) : [E.nessuna_chiamata];
        for (const testo of voci) {
          const righe = kit.aCapoPx(testo, PX.testo, box.w - 56);
          if (y + righe.length * 18 > box.y + box.h - 30) break;
          g.append(s_("circle", { cx: box.x + 26, cy: y - 5, r: 4, fill: C(chiamate.length ? "azione" : "neutro") }));
          g.append(tx({ x: box.x + 38, y, "font-size": PX.testo, fill: C("inchiostro") }, righe));
          y += righe.length * 18 + 8;
        }
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primoPiano.g, E.chiudi, () => apriStrumento(st, i));
  }

  const seq = R.sequenza({
    passi: () => piano.eventi.map((ev) => () => eseguiEvento(ev)),
    pausa: tempi.ms_per_fase - tempi.ms_viaggio,
    suReset: statoIniziale,
    suFine: mostraEsito,
    suStato: () => aggiornaComandi(),
  });

  // ------------------------------------------------ formato della scena secondo lo spazio (carta §4)
  let osservatore = null;
  if (typeof ResizeObserver === "function") {
    osservatore = new ResizeObserver(() => {
      const w = scena.clientWidth;
      const hDisp = Math.min(scena.clientHeight || Infinity, window.innerHeight * 0.8) - barra.offsetHeight - 16;
      if (!(w > 0 && hDisp > 0)) return;
      const scelto = sceltaFormato(w, hDisp);
      if (scelto !== nomeFormato) { montaFormato(scelto); seq.ricomincia(); }
    });
    osservatore.observe(scena);
  }

  // ------------------------------------------------ sincronizzazione comandi
  function aggiornaComandi() {
    segObiettivo.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.obiettivo)));
    segModo.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.modalita)));
    cDip.imposta(s.dipendenti); cVis.imposta(s.visite); cLim.imposta(s.limite_giri);
    selRuolo.value = s.ruolo;
    iRisp.input.checked = s.ha_risposto; iCli.input.checked = s.gia_cliente; iGua.input.checked = s.crm_guasto;
    btnAvvia.textContent = seq && seq.inCorso ? E.pausa : E.avvia;
  }
  function cambia(diff) {
    Object.assign(s, diff);
    avvisoCambio.textContent = E.cambiato;
    seq.ricomincia();
    seq.avvia();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    Object.assign(s, stato || {});
    avvisoCambio.textContent = "";
    seq.ricomincia();
  }

  seq.ricomincia();
  return {
    applica,
    distruggi() { R.annulla(); if (osservatore) osservatore.disconnect(); },
    _prova: { pianifica: () => pianifica(sc, s), stato: s, sequenza: seq, regia: R, formato: () => nomeFormato, montaFormato: (n) => { montaFormato(n); seq.ricomincia(); } },
  };
}
