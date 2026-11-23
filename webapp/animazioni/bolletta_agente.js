// Lezione interattiva "Costi, latenza e scelta di modello e fornitore" (P8.5), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Un esempio: l'agente di outreach CRM e la sua bolletta.
// Una sola composizione:
//  - in alto tre stazioni del compito (classifica, email, offerta), ognuna con il suo modello: «Avvia il mese» fa
//    passare il compito sul binario, le stazioni misurano la qualità e contano gli errori; gli errori sotto la soglia
//    volano nella barra delle rilavorazioni;
//  - la fila delle chiamate per compito: si accendono una alla volta nel colore del modello che le fa; quelle in più
//    sono giri a vuoto, quelle che mancano restano tratteggiate;
//  - il costo di una chiamata: parte ripetuta, scheda e risposta; con la cache la parte ripetuta vola nella cache e si
//    riduce a un decimo; con la data e ora in testa l'orario cambia a ogni chiamata e la cache la perde;
//  - la bolletta del mese: il totale conta, due barre (partenza e adesso) sulla stessa scala, l'attesa per compito.
// Il passo «Decidi tu» mostra cinque proposte e tre cassetti (vero, falso, dipende): i gettoni volano nel cassetto scelto.
// Testi e numeri dallo scenario.

const COMPONENTE = "bolletta_agente";
const PASSI = ["conto", "cache", "ruoli", "giri", "decidi_bolletta", "riassunto"];
const FOCUS = {
  conto: ["stazioni", "chiamate", "pacchetto", "bolletta"],
  cache: ["pacchetto", "bolletta"],
  ruoli: ["stazioni", "bolletta"],
  giri: ["chiamate", "bolletta"],
  riassunto: ["stazioni", "chiamate", "pacchetto", "bolletta"],
};
const PX = { titolo: 15, testo: 14, numero: 28 };

const STILE = `
.lz-${COMPONENTE} .ba-gruppo { display: grid; gap: 8px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .ba-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .ba-gruppo h4 { margin: 4px 0 2px; }
.lz-${COMPONENTE} .ba-gruppo label.ba-scelta { display: grid; gap: 4px; font-size: 14px; font-weight: 600; }
.lz-${COMPONENTE} .ba-gruppo label.ba-riga { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; font-size: 14px; font-weight: 600; }
.lz-${COMPONENTE} .ba-gruppo select { font: inherit; font-size: 14px; padding: 4px 6px; border-radius: 8px; max-width: 100%; }
.lz-${COMPONENTE} .ba-gruppo input[type=range] { width: 100%; }
.lz-${COMPONENTE} .ba-elenco { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .ba-elenco div { font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .ba-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .ba-elenco .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .ba-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .ba-nota { font-size: 13px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con la variante singolare `<chiave>_1` quando n = 1 (carta §8). */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
/** Modello usato da un ruolo nello stato dato. */
export function modelloDi(s, ruolo) {
  return s.modalita === "unico" ? s.modello_unico : s.modelli_ruolo[ruolo];
}
/** Stato della cache: spenta, persa (la data e ora in testa cambia l'inizio) o trovata. */
export function statoCache(s) {
  return !s.cache ? "spenta" : s.data_in_testa ? "persa" : "trovata";
}
/** Token in ingresso pagati a prezzo pieno equivalente: con la cache la parte ripetuta costa una frazione. */
export function tokenIngressoEffettivi(sc, s) {
  return statoCache(s) === "trovata" ? s.token * (1 - sc.cache.quota_ripetuta * (1 - sc.cache.rapporto_prezzo)) : s.token;
}
/** Qualità (in %) di un ruolo: dipende dal modello e cala per ogni chiamata che manca al lavoro. */
export function qualita(sc, s, ruolo) {
  const r = sc.ruoli.find((x) => x.id === ruolo);
  if (!r) throw new Error(`ruolo sconosciuto: ${ruolo}`);
  const mancanti = Math.max(0, sc.chiamate_necessarie - s.chiamate);
  return Math.max(0, r.qualita[modelloDi(s, ruolo)] - mancanti * sc.penalita_per_chiamata_mancante);
}
/**
 * La bolletta del mese: costo delle chiamate al modello (con il risparmio della cache), rilavorazioni (errori per
 * il loro costo), totale, costo per compito, token al mese, attesa per compito e dettaglio per ruolo.
 */
export function bolletta(sc, s) {
  const prezzi = Object.fromEntries(sc.modelli.map((m) => [m.id, m]));
  const tIn = tokenIngressoEffettivi(sc, s);
  let modello = 0, senzaCache = 0, rilavorazioni = 0, secondi = 0;
  const ruoli = sc.ruoli.map((r) => {
    const m = prezzi[modelloDi(s, r.id)];
    if (!m) throw new Error(`modello sconosciuto per ${r.id}: ${modelloDi(s, r.id)}`);
    const chiamate = s.chiamate * r.quota_chiamate;
    const perChiamata = (tIn * m.euro_ingresso + sc.token_uscita * m.euro_uscita) / 1e6;
    const perChiamataPiena = (s.token * m.euro_ingresso + sc.token_uscita * m.euro_uscita) / 1e6;
    const costo = s.volume * chiamate * perChiamata;
    const q = qualita(sc, s, r.id);
    const errori = Math.round(s.volume * (1 - q / 100));
    const rilav = errori * r.euro_per_errore;
    modello += costo;
    senzaCache += s.volume * chiamate * perChiamataPiena;
    rilavorazioni += rilav;
    secondi += chiamate * m.secondi;
    return { id: r.id, modello: m.id, chiamate, costo, qualita: q, errori, rilavorazioni: rilav, sotto_soglia: q < sc.soglia_qualita };
  });
  const totale = modello + rilavorazioni;
  return {
    modello, risparmio_cache: senzaCache - modello, rilavorazioni, totale,
    per_compito: totale / s.volume, token_mese: s.volume * s.chiamate * (s.token + sc.token_uscita), secondi, ruoli,
  };
}
/** Giudizio sulle chiamate per compito: giri a vuoto, troppo poche, giuste. */
export function giri(sc, s) {
  const d = s.chiamate - sc.chiamate_necessarie;
  return d > 0 ? { tipo: "vuoto", n: d } : d < 0 ? { tipo: "pochi", n: -d } : { tipo: "giusti", n: 0 };
}
/** Bolletta del punto di partenza (riferimento dello scenario). */
export function partenza(sc, s) { return bolletta(sc, { ...s, ...sc.riferimento }); }
/** Falso risparmio: il costo del modello scende rispetto alla partenza ma il totale sale. */
export function falsoRisparmio(sc, s) {
  const ora = bolletta(sc, s), prima = partenza(sc, s);
  return ora.modello < prima.modello && ora.totale > prima.totale;
}
/** Ruolo (del compito) che fa la chiamata k (0..chiamate-1): quote cumulate arrotondate. */
export function ruoliChiamate(sc, n) {
  const confini = [];
  let cum = 0;
  for (const r of sc.ruoli) { cum += r.quota_chiamate; confini.push({ id: r.id, fino: Math.round(cum * n) }); }
  return Array.from({ length: n }, (_, k) => (confini.find((c) => k < c.fino) || confini.at(-1)).id);
}
/** Quote del costo di una chiamata (rispetto alla chiamata senza cache): parte ripetuta, scheda, risposta. */
export function quoteChiamata(sc, s) {
  const m = sc.modelli.find((x) => x.id === modelloDi(s, sc.ruoli[0].id));
  const rip = s.token * sc.cache.quota_ripetuta * m.euro_ingresso;
  const sch = s.token * (1 - sc.cache.quota_ripetuta) * m.euro_ingresso;
  const ris = sc.token_uscita * m.euro_uscita;
  const tot = rip + sch + ris;
  const fattore = statoCache(s) === "trovata" ? sc.cache.rapporto_prezzo : 1;
  return { ripetuta_piena: rip / tot, ripetuta: (rip * fattore) / tot, scheda: sch / tot, risposta: ris / tot };
}
/** La frase della banda alla fine del mese (al massimo 2 righe) e il suo ruolo di colore. fmt.euro formatta gli euro. */
export function esitoMese(sc, s, fmt) {
  const T = sc.testi;
  const b = bolletta(sc, s), g = giri(sc, s);
  const v = { totale: fmt.euro(b.totale, 0), per_compito: fmt.euro(b.per_compito, 2), rilav: fmt.euro(b.rilavorazioni, 0), risparmio: fmt.euro(b.risparmio_cache, 0) };
  if (falsoRisparmio(sc, s)) return { ruolo: "errore", breve: riempi(T.breve_falso, v) };
  if (g.tipo === "pochi") return { ruolo: "errore", breve: riempi(T.breve_pochi, v) };
  if (statoCache(s) === "persa") return { ruolo: "avviso", breve: T.breve_persa };
  if (statoCache(s) === "trovata" && s.passo === "cache") return { ruolo: "ok", breve: riempi(T.breve_cache, v) };
  if (g.tipo === "vuoto" && s.passo === "giri") return { ruolo: "avviso", breve: plurale(T, "breve_vuoto", g.n, v) };
  const sotto = b.ruoli.filter((r) => r.sotto_soglia).map((r) => sc.ruoli.find((x) => x.id === r.id).nome_breve);
  if (sotto.length) return { ruolo: "avviso", breve: riempi(T.breve_soglia, { ...v, ruoli: sotto.join(", ") }) };
  return { ruolo: "ok", breve: riempi(T.breve_mese, v) };
}
/** Riscontro del gioco «Decidi tu». */
export function verifica(sc, scelte) {
  const T = sc.testi;
  const nome = (id) => sc.risposte_gioco.find((r) => r.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = scelte[c.id] || "";
    if (scelta && !sc.risposte_gioco.some((r) => r.id === scelta)) throw new Error(`risposta ${scelta} non prevista in ${c.id}`);
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, scelta, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, testo: riempi(T.decidi_conto, { giuste, totali: righe.length }), sintesi: giuste === righe.length ? T.ver_tutto_giusto : riempi(T.ver_punteggio, { giuste, totali: righe.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    stazione: { x0: 16, passo: 132, y: 16, w: 126, h: 128 }, chip: { dx: 10, dy: 36, w: 106, h: 26 }, barraQ: { dx: 10, dy: 92, w: 106, h: 8 },
    binario: { x0: 14, x1: 404, y: 152 },
    chiamate: { x: 16, y: 162, w: 390, h: 84 }, slot: { x0: 30, passo: 30, y: 194, w: 24, h: 22 }, max_slot: 12,
    pacchetto: { x: 16, y: 256, w: 390, h: 120 }, cache: { x: 28, y: 290, w: 84, h: 72 }, data: { x: 124, y: 296, w: 68, h: 28 }, barra: { x: 200, y: 296, w: 196, h: 28 },
    legenda: { x: [124, 216, 300], y: 352 },
    bolletta: { x: 416, y: 16, w: 168, h: 360 }, barreB: { dx: 8, w: 152, h: 22, y: [162, 218] },
    carte: { x: 16, y0: 16, passo: 72, w: 288, h: 64 }, cassetti: { x: 320, y0: 16, passo: 120, w: 264, h: 108 },
    banda: { x: 8, y: 388, w: 584, h: 44 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, carta: { max: F.carte.w - 44, righe: 2 } }; }
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
export const boxStazione = (k) => ({ x: F.stazione.x0 + k * F.stazione.passo, y: F.stazione.y, w: F.stazione.w, h: F.stazione.h });
export const boxSlot = (k) => ({ x: F.slot.x0 + k * F.slot.passo, y: F.slot.y, w: F.slot.w, h: F.slot.h });
export const boxCarta = (k) => ({ x: F.carte.x, y: F.carte.y0 + k * F.carte.passo, w: F.carte.w, h: F.carte.h });
export const boxCassetto = (k) => ({ x: F.cassetti.x, y: F.cassetti.y0 + k * F.cassetti.passo, w: F.cassetti.w, h: F.cassetti.h });
export const boxBarraBolletta = (k) => ({ x: F.bolletta.x + F.barreB.dx, y: F.barreB.y[k], w: F.barreB.w, h: F.barreB.h });
/** Il compito percorre il binario: tappa 0 = inizio, 1..3 = centro della stazione, 4 = fine del binario. */
export function tracciatoBinario(da, a) {
  const x = (k) => (k <= 0 ? F.binario.x0 : k >= 4 ? F.binario.x1 : boxStazione(k - 1).x + F.stazione.w / 2);
  return [{ linea: [{ x: x(da), y: F.binario.y }, { x: x(a), y: F.binario.y }] }];
}
/** Un errore sotto soglia vola dalla stazione k alla barra «Adesso» della bolletta. */
export function tracciatoErrore(k) {
  const b = boxStazione(k), p = { x: b.x + b.w - 16, y: b.y + b.h - 14 }, q = boxBarraBolletta(1);
  const arrivo = { x: q.x + 12, y: q.y + q.h / 2 };
  return [{ cubica: [p, { x: p.x + 40, y: p.y + 30 }, { x: arrivo.x - 30, y: arrivo.y - 40 }, arrivo] }];
}
/** La parte ripetuta della chiamata vola nella cache. */
export function tracciatoCache() {
  const p = { x: F.barra.x + 24, y: F.barra.y + F.barra.h / 2 }, q = { x: F.cache.x + F.cache.w / 2, y: F.cache.y + F.cache.h - 14 };
  return [{ cubica: [p, { x: p.x - 20, y: p.y + 40 }, { x: q.x + 40, y: q.y + 20 }, q] }];
}
/** Posto del gettone numero `i` (0..) dentro il cassetto j. */
export const posGettone = (j, i) => ({ x: boxCassetto(j).x + 26 + i * 32, y: boxCassetto(j).y + 70 });
/** Gettone del «Decidi tu»: dalla carta k al posto i del cassetto j. */
export function tracciatoGettone(k, j, i = 0) {
  const b = boxCarta(k);
  const p = { x: b.x + b.w, y: b.y + b.h / 2 }, q = posGettone(j, i);
  return [{ cubica: [p, { x: p.x + 40, y: p.y }, { x: q.x - 60, y: q.y }, q] }];
}
/** Segmenti della barra «costo di una chiamata» (unità di viewBox). */
export function segmentiChiamata(sc, s) {
  const q = quoteChiamata(sc, s), W = F.barra.w;
  const rip = W * q.ripetuta, sch = W * q.scheda, ris = W * q.risposta;
  return {
    fantasma: { x: F.barra.x, w: W * q.ripetuta_piena },
    ripetuta: { x: F.barra.x, w: rip },
    scheda: { x: F.barra.x + rip, w: sch },
    risposta: { x: F.barra.x + rip + sch, w: ris },
  };
}

/** Etichette fisse e testi variabili più larghi (per le prove di geometria). fmt formatta numeri ed euro. */
export function geometriaEtichette(sc, kit, fmt) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const add = (o) => out.push({ px: PX.testo, anchor: "start", ...o });
  const st = F.stazione;
  // stazioni: nome, modello, qualità, errori (il caso più largo)
  const maxErr = fmt.numero(sc.volume.max);
  sc.ruoli.forEach((r, k) => {
    const b = boxStazione(k), rq = box(b);
    add({ id: `staz_${r.id}`, vista: "cruscotto", x: b.x + 10, y: b.y + 24, testo: r.nome_breve, px: PX.titolo, grassetto: true, riquadro: rq });
    for (const m of sc.modelli) add({ id: `chip_${r.id}_${m.id}`, vista: "cruscotto", alt: `chip_${r.id}`, gruppo: m.id, x: b.x + F.chip.dx + F.chip.w / 2, y: b.y + F.chip.dy + 18, anchor: "middle", testo: m.nome, grassetto: true, riquadro: box({ x: b.x + F.chip.dx, y: b.y + F.chip.dy, w: F.chip.w, h: F.chip.h }) });
    for (const [g, t] of [["q", riempi(T.qualita_breve, { n: 100 })], ["a", E.in_attesa]]) add({ id: `qual_${r.id}_${g}`, vista: "cruscotto", alt: `qual_${r.id}`, gruppo: g, x: b.x + 10, y: b.y + 84, testo: t, riquadro: rq });
    for (const [g, t] of [["n", plurale(T, "errori_breve", 2, { n: maxErr })], ["z", T.errori_0]]) add({ id: `err_${r.id}_${g}`, vista: "cruscotto", alt: `err_${r.id}`, gruppo: g, x: b.x + 10, y: b.y + 120, testo: t, riquadro: rq });
  });
  // fila delle chiamate
  const L = F.chiamate;
  add({ id: "lane_titolo", vista: "cruscotto", x: L.x + 10, y: L.y + 22, testo: riempi(T.chiamate_lane, { n: sc.chiamate.max }), grassetto: true, riquadro: box(L) });
  add({ id: "servono", vista: "cruscotto", x: L.x + L.w - 10, y: L.y + 22, anchor: "end", testo: riempi(T.servono, { n: sc.chiamate_necessarie }), riquadro: box(L) });
  // segno sotto la fila: il più largo fra «a vuoto» e «mancano», al centro dei posti che indica
  const nec = sc.chiamate_necessarie;
  for (let n = sc.chiamate.min; n <= sc.chiamate.max; n++) {
    const g = giri(sc, { chiamate: n });
    if (g.tipo === "giusti") continue;
    add({ id: `segno_${n}`, vista: "cruscotto", alt: "segno", gruppo: String(n), ...posSegno(sc, n), testo: plurale(T, g.tipo === "vuoto" ? "a_vuoto" : "mancano", g.n), riquadro: box(L) });
  }
  // costo di una chiamata
  const P = F.pacchetto;
  add({ id: "costo_chiamata", vista: "cruscotto", x: P.x + 10, y: P.y + 22, testo: E.costo_chiamata, px: PX.titolo, grassetto: true, riquadro: box(P) });
  add({ id: "cache_box", vista: "cruscotto", x: F.cache.x + 8, y: F.cache.y + 24, testo: E.cache_box, px: PX.titolo, grassetto: true, riquadro: box(F.cache) });
  for (const k of ["cache_spenta", "cache_trovata", "cache_persa", "cache_attesa"]) add({ id: k, vista: "cruscotto", alt: "cache_stato", gruppo: k, x: F.cache.x + 8, y: F.cache.y + 48, testo: E[k], riquadro: box(F.cache) });
  sc.orari.forEach((o, k) => add({ id: `orario_${k}`, vista: "cruscotto", alt: "orario", gruppo: String(k), x: F.data.x + F.data.w / 2, y: F.data.y + 19, anchor: "middle", testo: o, riquadro: box(F.data) }));
  ["seg_ripetuta", "seg_scheda", "seg_risposta"].forEach((k, j) => add({ id: k, vista: "cruscotto", x: F.legenda.x[j] + 16, y: F.legenda.y, testo: E[k], riquadro: box(P) }));
  // bolletta: i testi più larghi possibili
  const B = F.bolletta, rb = box(B);
  const massimo = fmt.euro(maxTotale(sc), 0);
  add({ id: "titolo_bolletta", vista: "cruscotto", x: B.x + 8, y: B.y + 24, testo: E.titolo_bolletta, px: PX.titolo, grassetto: true, riquadro: rb });
  add({ id: "totale", vista: "cruscotto", x: B.x + 8, y: B.y + 62, testo: massimo, px: PX.numero, grassetto: true, riquadro: rb });
  add({ id: "per_compito", vista: "cruscotto", x: B.x + 8, y: B.y + 86, testo: riempi(T.per_compito_val, { n: fmt.euro(99.99, 2) }), riquadro: rb });
  add({ id: "cache_val", vista: "cruscotto", x: B.x + 8, y: B.y + 108, testo: riempi(T.cache_val, { n: massimo }), riquadro: rb });
  for (const [k, y] of [["partenza_val", B.y + 138], ["adesso_val", B.y + 194]]) for (const [g, v] of [["n", massimo], ["a", E.in_attesa]]) add({ id: `${k}_${g}`, vista: "cruscotto", alt: k, gruppo: g, x: B.x + 8, y, testo: riempi(T[k], { n: v }), riquadro: rb });
  add({ id: "leg_modello", vista: "cruscotto", x: B.x + 28, y: B.y + 260, testo: E.legenda_modello, riquadro: rb });
  add({ id: "leg_rilav", vista: "cruscotto", x: B.x + 28, y: B.y + 282, testo: E.legenda_rilav, riquadro: rb });
  add({ id: "attesa_lbl", vista: "cruscotto", x: B.x + 8, y: B.y + 316, testo: E.attesa, riquadro: rb });
  add({ id: "attesa_val", vista: "cruscotto", x: B.x + 8, y: B.y + 340, testo: riempi(T.secondi, { n: fmt.numero(99.9, 1) }), px: PX.titolo, grassetto: true, riquadro: rb });
  // decidi
  sc.casi.forEach((c, k) => {
    const b = boxCarta(k);
    kit.aCapoPx(c.breve, PX.testo, limiti().carta.max).forEach((r, j) => add({ id: `carta_${c.id}_${j}`, vista: "decidi", x: b.x + 36, y: b.y + 28 + j * 18, testo: r, riquadro: box(b) }));
  });
  sc.risposte_gioco.forEach((r, j) => add({ id: `cassetto_${r.id}`, vista: "decidi", x: boxCassetto(j).x + 12, y: boxCassetto(j).y + 26, testo: r.nome, px: PX.titolo, grassetto: true, riquadro: box(boxCassetto(j)) }));
  return out;
}
/** Dove sta il segno «a vuoto» / «mancano» sotto la fila: centro dei posti indicati, dentro la corsia. */
export function posSegno(sc, n) {
  const nec = sc.chiamate_necessarie, g = giri(sc, { chiamate: n });
  const [a, b] = g.tipo === "vuoto" ? [nec, n - 1] : [n, nec - 1];
  const x = (boxSlot(a).x + boxSlot(b).x + F.slot.w) / 2;
  return { x, y: F.chiamate.y + 74, anchor: "middle" };
}
/** Il totale più alto che la lezione può mostrare (per misurare il numero grande). */
export function maxTotale(sc) {
  const caro = sc.modelli.at(-1).id;
  const s = { volume: sc.volume.max, token: sc.token.max, chiamate: sc.chiamate.max, modalita: "unico", modello_unico: caro, modelli_ruolo: {}, cache: false, data_in_testa: false };
  let m = bolletta(sc, s).totale;
  for (const piccolo of sc.modelli) m = Math.max(m, bolletta(sc, { ...s, chiamate: sc.chiamate.min, modello_unico: piccolo.id }).totale);
  return m;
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
  const lingua = contesto.lingua;
  if (!lingua) throw new Error("contesto.lingua mancante: serve per scrivere i numeri nel formato della lingua");
  const sc = lez.scenario;
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const numero = (x, cifre = 0) => x.toLocaleString(lingua, { minimumFractionDigits: cifre, maximumFractionDigits: cifre });
  const euro = (x, cifre = 0) => riempi(T.euro, { n: numero(x, cifre) });
  const fmt = { euro, numero };
  const modello = (id) => sc.modelli.find((m) => m.id === id);
  const R0 = sc.riferimento;
  const s = { passo: PASSI[0], volume: R0.volume, token: R0.token, chiamate: R0.chiamate, modalita: R0.modalita, modello_unico: R0.modello_unico, modelli_ruolo: { ...R0.modelli_ruolo }, cache: R0.cache, data_in_testa: R0.data_in_testa, scelte: {}, verificato: false };
  let esito = null;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione) => h("button", { class: "btn btn-primario", onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...sc.modelli.map((m) => h("button", { "data-v": m.id, onclick: () => su(m.id) }, m.nome)));
    const t = h("h4", {}, titolo);
    return { nodo: h("div", {}, t, g), g, t };
  };
  const cursore = (k, su) => {
    const cfg = sc[k];
    const eti = h("span", {});
    const inp = h("input", { type: "range", min: cfg.min, max: cfg.max, step: cfg.passo, "aria-label": cfg.etichetta, oninput: (e) => su(Number(e.target.value)) });
    return { nodo: h("label", { class: "ba-scelta" }, eti, inp), inp, eti, aggiorna: (v) => { inp.value = String(v); eti.textContent = `${cfg.etichetta}: ${numero(v)}`; } };
  };
  const cambia = (f, dopo) => { f(); esito = null; fermo(); if (dopo) dopo(); };
  const curVol = cursore("volume", (v) => cambia(() => { s.volume = v; }));
  const curTok = cursore("token", (v) => cambia(() => { s.token = v; }, () => R.pulsa(V.barraG, { scala: 1.04 })));
  const curChi = cursore("chiamate", (v) => cambia(() => { s.chiamate = v; }, () => R.pulsa(V.slotG, { scala: 1.03 })));
  const segUnico = segmentato(E.modello_unico, (v) => cambia(() => { s.modello_unico = v; }, () => V.staz.forEach((x) => R.pulsa(x.chipG, { scala: 1.1 }))));
  const segRuoli = sc.ruoli.map((r, k) => segmentato(riempi(E.modello_ruolo, { ruolo: r.nome_breve }), (v) => cambia(() => { s.modelli_ruolo = { ...s.modelli_ruolo, [r.id]: v }; }, () => R.pulsa(V.staz[k].chipG, { scala: 1.12 }))));
  const intCache = interruttore(E.cache, (v) => cambia(() => { s.cache = v; }, () => R.pulsa(V.cacheG, { scala: 1.06 })));
  const intData = interruttore(E.data_in_testa, (v) => cambia(() => { s.data_in_testa = v; }, () => R.pulsa(V.dataG, { scala: 1.1 })));
  const selGioco = sc.casi.map((c, k) => {
    const sel = h("select", { "aria-label": riempi(T.scegli_per, { n: k + 1 }), onchange: (e) => { const x = { ...s.scelte }; if (e.target.value) x[c.id] = e.target.value; else delete x[c.id]; s.scelte = x; s.verificato = false; esito = null; fermo(); } },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    return { id: c.id, sel, nodo: h("label", { class: "ba-riga" }, h("span", {}, riempi(E.proposta_breve, { n: k + 1 })), sel) };
  });
  const gruppi = {
    conto: h("div", { class: "ba-gruppo" }, btn(E.avvia, () => avviaMese()), segUnico.nodo, curVol.nodo, curTok.nodo),
    cache: h("div", { class: "ba-gruppo" }, btn(E.avvia, () => avviaMese()), intCache.nodo, intData.nodo),
    ruoli: h("div", { class: "ba-gruppo" }, btn(E.avvia, () => avviaMese()), ...segRuoli.map((x) => x.nodo)),
    giri: h("div", { class: "ba-gruppo" }, btn(E.avvia, () => avviaMese()), curChi.nodo),
    decidi_bolletta: h("div", { class: "ba-gruppo" }, btn(E.controlla, () => controlla()), ...selGioco.map((x) => x.nodo)),
    riassunto: h("div", { class: "ba-gruppo" }, btn(E.avvia, () => avviaMese())),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const geo = geometriaEtichette(sc, kit, fmt);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), ...extra }, e.testo);
  const etId = (id, extra) => geo.filter((e) => e.id === id).map((e) => etichetta(e, extra));
  const testoDin = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), ...extra }, "");
  const g1 = (id) => geo.find((e) => e.id === id);
  const rett = (r, ruolo, fondo = "carta", extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: fondo === "chiaro" ? C(ruolo, "chiaro") : C(fondo), stroke: C(ruolo), "stroke-width": 2, ...extra });
  /** Geometria di un rettangolo come stile (così le trasformazioni del kit la animano). */
  const geom = (el, g) => { for (const [k, v] of Object.entries(g)) el.style.setProperty(k, `${Math.max(0, v)}px`); };
  const V = {};
  // --- stazioni
  V.staz = sc.ruoli.map((r, k) => {
    const b = boxStazione(k);
    const fondo = rett(b, "linea", "carta");
    const chipB = { x: b.x + F.chip.dx, y: b.y + F.chip.dy, w: F.chip.w, h: F.chip.h };
    const chipR = rett(chipB, "linea", "chiaro", { rx: 8 });
    const chipT = Object.fromEntries(sc.modelli.map((m) => [m.id, etId(`chip_${r.id}_${m.id}`, { fill: C(m.ruolo, "testo") })[0]]));
    const chipG = s_("g", {}, chipR, ...Object.values(chipT));
    const qBase = s_("rect", { x: b.x + F.barraQ.dx, y: b.y + F.barraQ.dy, width: F.barraQ.w, height: F.barraQ.h, rx: 4, fill: C("linea") });
    const qBarra = s_("rect", { x: b.x + F.barraQ.dx, y: b.y + F.barraQ.dy, height: F.barraQ.h, rx: 4, fill: C("ok") });
    const xs = b.x + F.barraQ.dx + (F.barraQ.w * sc.soglia_qualita) / 100;
    const soglia = s_("line", { x1: xs, x2: xs, y1: b.y + F.barraQ.dy - 4, y2: b.y + F.barraQ.dy + F.barraQ.h + 4, stroke: C("inchiostro"), "stroke-width": 2 });
    const qT = testoDin(g1(`qual_${r.id}_q`));
    const eT = testoDin(g1(`err_${r.id}_n`));
    const g = s_("g", {}, fondo, ...etId(`staz_${r.id}`, { fill: C("inchiostro") }), chipG, qT, qBase, qBarra, soglia, eT);
    return { r, b, fondo, chipR, chipT, chipG, qBarra, qT, eT, g };
  });
  V.binario = s_("line", { x1: F.binario.x0, x2: F.binario.x1, y1: F.binario.y, y2: F.binario.y, stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
  V.compito = s_("g", {}, s_("rect", { x: -10, y: -7, width: 20, height: 14, rx: 3, fill: C("azione") }), s_("path", { d: "M-7,-4 L0,1 L7,-4", fill: "none", stroke: C("carta"), "stroke-width": 1.8 }));
  V.stazioni = s_("g", {}, V.binario, ...V.staz.map((x) => x.g));
  // --- fila delle chiamate
  const Lc = F.chiamate;
  V.laneTitolo = testoDin(g1("lane_titolo"), { fill: C("inchiostro") });
  V.slots = Array.from({ length: F.max_slot }, (_, k) => { const b = boxSlot(k); return s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }); });
  V.slotG = s_("g", {}, ...V.slots);
  V.necessarie = s_("rect", { x: boxSlot(0).x - 4, y: F.slot.y - 4, width: boxSlot(sc.chiamate_necessarie - 1).x + F.slot.w - boxSlot(0).x + 8, height: F.slot.h + 8, rx: 9, fill: "none", stroke: C("ok", "testo"), "stroke-width": 2, "stroke-dasharray": "5 4" });
  V.segno = testoDin({ ...posSegno(sc, sc.chiamate.max), px: PX.testo }, { "font-weight": 700 });
  V.chiamate = s_("g", {}, rett(Lc, "linea", "carta"), V.laneTitolo, ...etId("servono", { fill: C("ok", "testo") }), V.necessarie, V.slotG, V.segno);
  // --- costo di una chiamata
  const P = F.pacchetto;
  V.cacheBox = rett(F.cache, "neutro", "chiaro", { rx: 10 });
  V.cacheStato = Object.fromEntries(["cache_spenta", "cache_trovata", "cache_persa", "cache_attesa"].map((k) => [k, etId(k, { fill: C(k === "cache_trovata" ? "ok" : k === "cache_persa" ? "errore" : "neutro", "testo"), "font-weight": 700 })[0]]));
  V.cacheG = s_("g", {}, V.cacheBox, ...etId("cache_box", { fill: C("inchiostro") }), ...Object.values(V.cacheStato));
  V.dataBox = rett(F.data, "errore", "chiaro", { rx: 6 });
  V.dataT = testoDin(g1("orario_0"), { fill: C("errore", "testo") });
  V.dataG = s_("g", {}, V.dataBox, V.dataT);
  const segRect = (ruolo, extra = {}) => s_("rect", { y: F.barra.y, height: F.barra.h, fill: C(ruolo), ...extra });
  V.fantasma = segRect("agente", { fill: "none", stroke: C("agente", "testo"), "stroke-width": 1.5, "stroke-dasharray": "4 3" });
  V.ripetuta = segRect("agente");
  V.scheda = segRect("dato");
  V.risposta = segRect("ok");
  V.barraG = s_("g", {}, V.fantasma, V.ripetuta, V.scheda, V.risposta);
  const legenda = ["agente", "dato", "ok"].map((ru, j) => s_("rect", { x: F.legenda.x[j], y: F.legenda.y - 11, width: 12, height: 12, rx: 3, fill: C(ru) }));
  V.pacchetto = s_("g", {}, rett(P, "linea", "carta"), ...etId("costo_chiamata", { fill: C("inchiostro") }), V.cacheG, V.dataG, V.barraG, ...legenda, ...["seg_ripetuta", "seg_scheda", "seg_risposta"].flatMap((k) => etId(k, { fill: C("tenue") })));
  // --- bolletta
  const B = F.bolletta;
  V.totale = testoDin(g1("totale"), { fill: C("inchiostro") });
  V.perCompito = testoDin(g1("per_compito"), { fill: C("tenue") });
  V.cacheVal = testoDin(g1("cache_val"), { fill: C("ok", "testo"), "font-weight": 700 });
  V.barreB = [0, 1].map((k) => {
    const b = boxBarraBolletta(k);
    const base = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 });
    const mod = s_("rect", { y: b.y, height: b.h, fill: C("agente") });
    const ril = s_("rect", { y: b.y, height: b.h, fill: C("errore") });
    const lbl = testoDin(g1(`${k ? "adesso" : "partenza"}_val_n`), { fill: C("inchiostro"), "font-weight": 700 });
    return { b, base, mod, ril, lbl, g: s_("g", {}, base, mod, ril, lbl) };
  });
  V.attesaVal = testoDin(g1("attesa_val"), { fill: C("inchiostro") });
  V.bolletta = s_("g", {}, rett(B, "agente", "carta"), ...etId("titolo_bolletta", { fill: C("agente", "testo") }), V.totale, V.perCompito, V.cacheVal, ...V.barreB.map((x) => x.g),
    s_("rect", { x: B.x + 8, y: B.y + 249, width: 12, height: 12, rx: 3, fill: C("agente") }), ...etId("leg_modello", { fill: C("tenue") }),
    s_("rect", { x: B.x + 8, y: B.y + 271, width: 12, height: 12, rx: 3, fill: C("errore") }), ...etId("leg_rilav", { fill: C("tenue") }),
    ...etId("attesa_lbl", { fill: C("tenue") }), V.attesaVal);
  V.gruppi = { stazioni: V.stazioni, chiamate: V.chiamate, pacchetto: V.pacchetto, bolletta: V.bolletta };
  V.cruscotto = s_("g", {}, ...Object.values(V.gruppi), V.compito);
  // --- decidi
  V.carte = sc.casi.map((c, k) => {
    const b = boxCarta(k);
    const fondo = rett(b, "azione", "chiaro", { rx: 10 });
    const num = tx({ x: b.x + 18, y: b.y + 38, "text-anchor": "middle", "font-size": PX.titolo, "font-weight": 700, fill: C("azione", "testo") }, String(k + 1));
    return { fondo, g: s_("g", {}, fondo, num, ...geo.filter((e) => e.id.startsWith(`carta_${c.id}_`)).map((e) => etichetta(e, { fill: C("azione", "testo") }))) };
  });
  V.cassetti = sc.risposte_gioco.map((r, j) => {
    const b = boxCassetto(j);
    const n = tx({ x: b.x + b.w - 14, y: b.y + 26, "text-anchor": "end", "font-size": PX.titolo, "font-weight": 700, fill: C("tenue") }, "0");
    const posati = s_("g", {});
    return { n, posati, conta: 0, g: s_("g", {}, rett(b, r.ruolo, "carta"), ...etId(`cassetto_${r.id}`, { fill: C(r.ruolo, "testo") }), n, posati) };
  });
  V.decidi = s_("g", {}, ...V.carte.map((x) => x.g), ...V.cassetti.map((x) => x.g));
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.voli = s_("g", {});
  V.viste = { cruscotto: V.cruscotto, decidi: V.decidi };
  S.camera.append(V.cruscotto, V.decidi, V.bandaFondo, V.bandaTesto, V.voli);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  const vista = () => (s.passo === "decidi_bolletta" ? "decidi" : "cruscotto");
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
  function disegnaStazioni() {
    for (const x of V.staz) {
      const m = modello(modelloDi(s, x.r.id));
      for (const [id, t] of Object.entries(x.chipT)) t.setAttribute("opacity", id === m.id ? "1" : "0");
      x.chipR.style.setProperty("fill", C(m.ruolo, "chiaro"));
      x.chipR.style.setProperty("stroke", C(m.ruolo));
      x.fondo.style.setProperty("stroke", C("linea"));
      x.qT.textContent = E.in_attesa;
      x.qT.style.setProperty("fill", C("tenue"));
      geom(x.qBarra, { width: 0 });
      x.eT.textContent = "";
    }
    R.posiziona(V.compito, { x: F.binario.x0, y: F.binario.y });
    V.compito.style.setProperty("opacity", "0");
  }
  function disegnaChiamate(acceso = false) {
    V.laneTitolo.textContent = riempi(T.chiamate_lane, { n: s.chiamate });
    const ruoliK = ruoliChiamate(sc, s.chiamate);
    V.slots.forEach((r, k) => {
      const usata = k < s.chiamate;
      const m = usata ? modello(modelloDi(s, ruoliK[k])) : null;
      r.style.setProperty("opacity", k < Math.max(s.chiamate, sc.chiamate_necessarie) ? "1" : "0.35");
      r.style.setProperty("fill", usata && acceso ? C(m.ruolo) : C("carta"));
      r.style.setProperty("stroke", usata ? C(m.ruolo) : k < sc.chiamate_necessarie ? C("errore") : C("linea"));
      r.style.setProperty("stroke-dasharray", !usata && k < sc.chiamate_necessarie ? "4 3" : "none");
    });
    V.segno.textContent = "";
  }
  function mostraSegno() {
    const g = giri(sc, s);
    if (g.tipo === "giusti") { V.segno.textContent = ""; return; }
    const p = posSegno(sc, s.chiamate);
    V.segno.setAttribute("x", String(p.x));
    V.segno.textContent = plurale(T, g.tipo === "vuoto" ? "a_vuoto" : "mancano", g.n);
    V.segno.style.setProperty("fill", C(g.tipo === "vuoto" ? "avviso" : "errore", "testo"));
    for (let k = 0; k < F.max_slot; k++) {
      const extra = g.tipo === "vuoto" && k >= sc.chiamate_necessarie && k < s.chiamate;
      if (extra) { V.slots[k].style.setProperty("stroke", C("avviso")); V.slots[k].style.setProperty("stroke-dasharray", "4 3"); }
    }
    R.anima(V.segno, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
  }
  function disegnaPacchetto(finale = false) {
    const st = statoCache(s);
    const vis = { cache_spenta: st === "spenta", cache_attesa: !finale && st !== "spenta", cache_trovata: finale && st === "trovata", cache_persa: finale && st === "persa" };
    for (const [k, t] of Object.entries(V.cacheStato)) t.setAttribute("opacity", vis[k] ? "1" : "0");
    const ru = finale && st === "trovata" ? "ok" : finale && st === "persa" ? "errore" : "neutro";
    V.cacheBox.style.setProperty("fill", C(ru, "chiaro"));
    V.cacheBox.style.setProperty("stroke", C(ru));
    V.dataG.setAttribute("opacity", s.data_in_testa ? "1" : "0");
    V.dataT.textContent = sc.orari[0];
    // prima del mese la chiamata paga tutto: la cache si vede solo quando la trova davvero
    const seg = segmentiChiamata(sc, finale ? s : { ...s, cache: false });
    for (const k of ["ripetuta", "scheda", "risposta"]) geom(V[k], { x: seg[k].x, width: seg[k].w });
    geom(V.fantasma, { x: seg.fantasma.x, width: seg.fantasma.w });
    V.fantasma.setAttribute("opacity", finale && st === "trovata" ? "1" : "0");
  }
  function disegnaBolletta(finale = false) {
    const ora = bolletta(sc, s), prima = partenza(sc, s);
    V.totale.textContent = euro(finale ? ora.totale : 0);
    V.perCompito.textContent = riempi(T.per_compito_val, { n: euro(finale ? ora.per_compito : 0, 2) });
    V.cacheVal.textContent = finale && ora.risparmio_cache > 0 ? riempi(T.cache_val, { n: euro(ora.risparmio_cache) }) : "";
    const massimo = Math.max(prima.totale, ora.totale) || 1;
    [prima, ora].forEach((b, k) => {
      const X = V.barreB[k];
      const wm = finale ? (b.modello / massimo) * X.b.w : 0, wr = finale ? (b.rilavorazioni / massimo) * X.b.w : 0;
      geom(X.mod, { x: X.b.x, width: wm });
      geom(X.ril, { x: X.b.x + wm, width: wr });
      X.lbl.textContent = riempi(T[k ? "adesso_val" : "partenza_val"], { n: finale ? euro(b.totale) : E.in_attesa });
    });
    V.attesaVal.textContent = riempi(T.secondi, { n: numero(finale ? ora.secondi : 0, 1) });
  }
  /** Il gettone con il numero della proposta k resta nel cassetto j, in fila. */
  function posaGettone(j, k) {
    const c = V.cassetti[j], p = posGettone(j, c.conta);
    c.conta += 1; c.n.textContent = String(c.conta);
    const g = s_("g", {}, s_("circle", { cx: p.x, cy: p.y, r: 12, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 }), tx({ x: p.x, y: p.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, String(k + 1)));
    c.posati.append(g);
    return g;
  }
  function svuotaCassetti() { V.cassetti.forEach((c) => { c.conta = 0; c.n.textContent = "0"; c.posati.replaceChildren(); }); }
  function disegnaDecidi() {
    const vg = verifica(sc, s.scelte);
    svuotaCassetti();
    V.carte.forEach((x, k) => { const r = vg.righe[k]; const ru = !s.verificato || r.esito === "vuoto" ? "azione" : r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore"; x.fondo.style.setProperty("fill", C(ru, "chiaro")); x.fondo.style.setProperty("stroke", C(ru)); });
    if (s.verificato) vg.righe.forEach((r, k) => { if (r.scelta) posaGettone(sc.risposte_gioco.findIndex((x) => x.id === r.scelta), k); });
  }
  function righeDettaglio() {
    const b = bolletta(sc, s), g = giri(sc, s);
    const out = [
      [`${E.riga_modello}: ${euro(b.modello)}`, ""],
      [`${E.riga_cache}: ${euro(b.risparmio_cache)}`, b.risparmio_cache > 0 ? "ok" : ""],
      [`${E.riga_rilavorazioni}: ${euro(b.rilavorazioni)}`, b.rilavorazioni > partenza(sc, s).rilavorazioni ? "errore" : ""],
      [`${E.riga_totale}: ${euro(b.totale)}`, ""],
      [`${E.token_mese}: ${numero(b.token_mese)}`, ""],
    ];
    for (const r of b.ruoli) if (r.errori) out.push([`${sc.ruoli.find((x) => x.id === r.id).nome} · ${plurale(T, "errori_ruolo", r.errori, { n: numero(r.errori), errore: sc.ruoli.find((x) => x.id === r.id).errore })}`, r.sotto_soglia ? "errore" : ""]);
    out.push([g.tipo === "giusti" ? T.giri_giusti : plurale(T, g.tipo === "vuoto" ? "giri_vuoto" : "giri_pochi", g.n), g.tipo === "giusti" ? "ok" : g.tipo === "vuoto" ? "avviso" : "errore"]);
    const st = statoCache(s);
    out.push([st === "trovata" ? T.cache_ok : st === "persa" ? T.cache_persa : T.cache_spenta_lunga, st === "trovata" ? "ok" : st === "persa" ? "avviso" : ""]);
    return out;
  }
  function disegnaDestra() {
    const scheda = (ru, testo) => h("div", { class: `esito-scheda ${ru === "ok" ? "ok" : ru === "errore" ? "male" : ru === "avviso" ? "avviso" : "neutro"}`, "aria-live": "polite" }, h("div", {}, testo));
    const figli = [];
    if (vista() === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      if (!s.verificato) figli.push(scheda("neutro", T.attesa_decidi), h("div", { class: "ba-elenco" }, ...sc.casi.map((c, k) => h("div", {}, `${k + 1}. ${c.testo}`))));
      else { const vg = verifica(sc, s.scelte); figli.push(scheda(vg.giuste === vg.totali ? "ok" : "avviso", vg.sintesi), h("div", { class: "ba-elenco" }, ...vg.righe.map((r) => h("div", { class: r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore" }, r.testo)))); }
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      if (!esito) figli.push(scheda("neutro", T.attesa));
      else {
        const ora = bolletta(sc, s), prima = partenza(sc, s), d = ora.totale - prima.totale;
        figli.push(scheda(esito.ruolo, `${esito.breve} ${riempi(T.confronto, { segno: d > 0 ? "+" : d < 0 ? "−" : "", n: numero(Math.abs(d)) })}`));
        figli.push(h("div", { class: "ba-elenco" }, ...righeDettaglio().map(([t, c]) => h("div", { class: c }, t))));
        if (falsoRisparmio(sc, s)) figli.push(h("p", {}, T.falso_risparmio));
      }
      figli.push(h("div", { class: "ba-elenco" }, ...sc.modelli.map((m) => h("div", {}, riempi(T.prezzo_modello, { nome: m.nome, ingresso: numero(m.euro_ingresso, 2), uscita: numero(m.euro_uscita, 2) })))));
      figli.push(h("p", { class: "ba-nota" }, T.nota_prezzi), h("p", { class: "ba-nota" }, T.nota_errori), h("p", { class: "ba-nota" }, E.regola));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    premi(segUnico.g, s.modello_unico);
    sc.ruoli.forEach((r, k) => premi(segRuoli[k].g, s.modelli_ruolo[r.id]));
    curVol.aggiorna(s.volume); curTok.aggiorna(s.token); curChi.aggiorna(s.chiamate);
    intCache.inp.checked = s.cache; intData.inp.checked = s.data_in_testa;
    for (const x of selGioco) x.sel.value = s.scelte[x.id] || "";
  }
  function testoFermo() {
    if (vista() === "decidi") return [s.verificato ? verifica(sc, s.scelte).testo : T.attesa_decidi, "neutro"];
    if (esito) return [esito.breve, esito.ruolo];
    return [T.attesa, "neutro"];
  }
  function fermo() {
    R.annulla();
    V.voli.replaceChildren();
    const v = vista();
    for (const [k, g] of Object.entries(V.viste)) { g.setAttribute("opacity", k === v ? "1" : "0"); g.style.setProperty("pointer-events", k === v ? "auto" : "none"); }
    const fuoco = FOCUS[s.passo] || [];
    for (const [k, g] of Object.entries(V.gruppi)) g.style.setProperty("opacity", fuoco.includes(k) ? "1" : String(kit.SCENA.sbiadito));
    disegnaStazioni(); disegnaChiamate(); disegnaPacchetto(); disegnaBolletta(); disegnaDecidi();
    scriviBanda(...testoFermo());
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  const vivo = (gen) => gen === R.generazione;
  async function avviaMese() {
    esito = null;
    fermo();
    const gen = R.generazione;
    const b = bolletta(sc, s);
    const ruoliK = ruoliChiamate(sc, s.chiamate);
    // 1. il compito percorre il binario; a ogni stazione si accendono le sue chiamate e la qualità si misura
    V.compito.style.setProperty("opacity", "1");
    const conteggi = [];
    for (let k = 0; k < 3; k++) {
      if (!(await R.viaggia(V.compito, kit.tracciato(tracciatoBinario(k, k + 1)), { durata: D.viaggio * 0.5 }))) return;
      const X = V.staz[k], dati = b.ruoli[k];
      R.pulsa(X.chipG, { scala: 1.12 });
      const mie = ruoliK.map((id, j) => (id === X.r.id ? j : -1)).filter((j) => j >= 0);
      for (const j of mie) {
        V.slots[j].style.setProperty("fill", C(modello(dati.modello).ruolo));
        R.pulsa(V.slots[j], { scala: 1.2 });
        if (!(await R.attendi(D.riga * 1.5)) || !vivo(gen)) return;
      }
      X.qT.textContent = riempi(T.qualita_breve, { n: dati.qualita });
      X.qT.style.setProperty("fill", C(dati.sotto_soglia ? "errore" : "ok", "testo"));
      X.qBarra.style.setProperty("fill", C(dati.sotto_soglia ? "errore" : "ok"));
      R.trasforma(X.qBarra, { width: `${(F.barraQ.w * dati.qualita) / 100}px` });
      conteggi.push(R.contatore(X.eT, 0, dati.errori, { durata: D.media, formatta: (n) => (n === 0 ? T.errori_0 : plurale(T, "errori_breve", n, { n: numero(n) })) }));
      X.eT.style.setProperty("fill", C(dati.sotto_soglia ? "errore" : "tenue", "testo"));
      if (dati.sotto_soglia) R.trasforma(X.fondo, { stroke: C("errore") });
      if (!(await R.attendi(D.breve)) || !vivo(gen)) return;
    }
    if (!(await Promise.all(conteggi)).every(Boolean) || !vivo(gen)) return;
    if (!(await R.viaggia(V.compito, kit.tracciato(tracciatoBinario(3, 4)), { durata: D.viaggio * 0.4 }))) return;
    R.trasforma(V.compito, { opacity: 0 }, { durata: D.breve });
    mostraSegno();
    // 2. la chiamata: la cache prende la parte ripetuta, oppure la data e ora in testa la cambia a ogni chiamata
    const st = statoCache(s);
    if (st === "trovata") {
      const copia = s_("rect", { x: -14, y: -9, width: 28, height: 18, rx: 4, fill: C("agente") });
      V.voli.append(copia);
      const tr = kit.tracciato(tracciatoCache());
      R.posiziona(copia, tr.inizio);
      if (!(await R.viaggia(copia, tr))) return;
      copia.remove();
      disegnaPacchetto(true);
      const seg = segmentiChiamata(sc, { ...s, cache: false }), dopo = segmentiChiamata(sc, s);
      for (const k of ["ripetuta", "scheda", "risposta"]) { geom(V[k], { x: seg[k].x, width: seg[k].w }); R.trasforma(V[k], { x: `${dopo[k].x}px`, width: `${dopo[k].w}px` }, { durata: D.lunga }); }
      R.pulsa(V.cacheG, { scala: 1.08 });
      if (!(await R.attendi(D.lunga)) || !vivo(gen)) return;
    } else if (st === "persa") {
      for (const o of sc.orari) {
        V.dataT.textContent = o;
        R.pulsa(V.dataG, { scala: 1.12 });
        if (!(await R.attendi(D.media)) || !vivo(gen)) return;
      }
      disegnaPacchetto(true);
      R.scuoti(V.cacheG);
      if (!(await R.attendi(D.media)) || !vivo(gen)) return;
    } else {
      R.pulsa(V.barraG, { scala: 1.03 });
      if (!(await R.attendi(D.media)) || !vivo(gen)) return;
    }
    // 3. gli errori sotto la soglia volano verso la barra «Adesso»
    for (let k = 0; k < 3; k++) {
      if (!b.ruoli[k].sotto_soglia) continue;
      const g = s_("rect", { x: -9, y: -7, width: 18, height: 14, rx: 3, fill: C("errore") });
      V.voli.append(g);
      const tr = kit.tracciato(tracciatoErrore(k));
      R.posiziona(g, tr.inizio);
      if (!(await R.viaggia(g, tr, { durata: D.viaggio * 0.8 }))) return;
      g.remove();
    }
    // 4. la bolletta: le barre crescono sulla stessa scala, il totale conta
    const prima = partenza(sc, s), massimo = Math.max(prima.totale, b.totale) || 1;
    const crescite = [prima, b].map((x, k) => {
      const X = V.barreB[k];
      const wm = (x.modello / massimo) * X.b.w, wr = (x.rilavorazioni / massimo) * X.b.w;
      X.lbl.textContent = riempi(T[k ? "adesso_val" : "partenza_val"], { n: euro(x.totale) });
      geom(X.ril, { x: X.b.x, width: 0 });
      return R.trasforma(X.mod, { width: `${wm}px` }, { durata: D.lunga }).then(() => R.trasforma(X.ril, { x: `${X.b.x + wm}px`, width: `${wr}px` }, { durata: D.media }));
    });
    const contaT = R.contatore(V.totale, 0, Math.round(b.totale), { durata: D.lunga * 1.5, formatta: (n) => euro(n) });
    const contaS = R.contatore(V.attesaVal, 0, Math.round(b.secondi * 10), { durata: D.lunga, formatta: (n) => riempi(T.secondi, { n: numero(n / 10, 1) }) });
    const fatti = await Promise.all([...crescite, contaT, contaS]);
    if (!fatti.every(Boolean) || !vivo(gen)) return;
    disegnaBolletta(true);
    esito = esitoMese(sc, s, fmt);
    scriviBanda(esito.breve, esito.ruolo);
    disegnaDestra();
  }
  async function controlla() {
    s.verificato = true;
    fermo();
    svuotaCassetti();
    V.carte.forEach((x) => { x.fondo.style.setProperty("fill", C("azione", "chiaro")); x.fondo.style.setProperty("stroke", C("azione")); });
    const vg = verifica(sc, s.scelte);
    const gen = R.generazione;
    for (let k = 0; k < vg.righe.length; k++) {
      const r = vg.righe[k];
      if (r.scelta) {
        const j = sc.risposte_gioco.findIndex((x) => x.id === r.scelta);
        const tr = kit.tracciato(tracciatoGettone(k, j, V.cassetti[j].conta));
        const g = s_("circle", { cx: 0, cy: 0, r: 9, fill: C("azione") });
        V.voli.append(g);
        R.posiziona(g, tr.inizio);
        if (!(await R.viaggia(g, tr, { durata: D.viaggio * 0.8 }))) return;
        g.remove();
        R.pulsa(posaGettone(j, k), { scala: 1.25 });
      }
      if (!vivo(gen)) return;
      const ru = r.esito === "vuoto" ? "azione" : r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore";
      R.trasforma(V.carte[k].fondo, { fill: C(ru, "chiaro"), stroke: C(ru) });
    }
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!["unico", "ruoli"].includes(nuovo.modalita)) throw new Error(`stato_animazione: modalità «${nuovo.modalita}»`);
    for (const k of ["volume", "token", "chiamate"]) if (!(nuovo[k] >= sc[k].min && nuovo[k] <= sc[k].max)) throw new Error(`stato_animazione: ${k} «${nuovo[k]}» fuori dai limiti`);
    if (!modello(nuovo.modello_unico)) throw new Error(`stato_animazione: modello «${nuovo.modello_unico}»`);
    for (const r of sc.ruoli) if (!modello(nuovo.modelli_ruolo[r.id])) throw new Error(`stato_animazione: modello del ruolo ${r.id}`);
    for (const k of ["cache", "data_in_testa", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    verifica(sc, nuovo.scelte);
    Object.assign(s, nuovo, { scelte: { ...nuovo.scelte }, modelli_ruolo: { ...nuovo.modelli_ruolo } });
    esito = null;
    fermo();
  }

  applica({});
  return { applica, distruggi() { R.annulla(); }, _prova: { stato: s, regia: R } };
}
