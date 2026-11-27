// Kit delle animazioni delle lezioni (carta di stile: docs/CARTA_STILE_ANIMAZIONI.md).
// Modulo ES caricato UNA volta dalla shell e passato alle lezioni in contesto.kit (le lezioni non fanno import).
// Due parti:
//  1. funzioni pure (palette, contrasto, misura dei testi, tracciati, segnaposto): girano anche in Node;
//  2. la «regia» (DOM): crea SVG, fa viaggiare oggetti lungo i tracciati, nastri, evidenzia-e-sbiadisci,
//     telecamera, contatori, trasformazioni, note, primo piano, sequenze di passi rilanciabili.
// Determinismo: niente numeri casuali, niente orologio; le animazioni sono Web Animations (anche le pause), i contatori
// contano i fotogrammi (requestAnimationFrame) senza leggere l'orologio. prefers-reduced-motion: durate a zero.
// I numeri del sistema visivo (colori, tipografia, durate) stanno qui: sono la «configurazione» della carta di stile.

export const VERSIONE_KIT = "1.0";
export const NS_SVG = "http://www.w3.org/2000/svg";

/** Palette semantica: ogni ruolo ha un significato fisso (carta §2). tinta = forme; testo = scritte e fondi per testo bianco.
 * COLORI-RISERVA (France, 27/11/2026): niente viola, lilla o indaco; agente = blu, ragiona = verde petrolio, identita_2 = verde scuro. */
export const PALETTE = {
  agente: { tinta: "#1d4ed8", testo: "#1e40af", chiaro: "#dbeafe" },
  dato: { tinta: "#0ea5e9", testo: "#0369a1", chiaro: "#e0f2fe" },
  ragiona: { tinta: "#1f6f78", testo: "#155e63", chiaro: "#d5f1f0" },
  azione: { tinta: "#f59e0b", testo: "#b45309", chiaro: "#fef3c7" },
  ok: { tinta: "#10b981", testo: "#047857", chiaro: "#d1fae5" },
  avviso: { tinta: "#ea580c", testo: "#ad3a0a", chiaro: "#ffedd5" },  // testo piu' scuro (COLORI-RISERVA): su chiaro 4,52 -> 5,41, regge la filigrana visibile
  errore: { tinta: "#e11d48", testo: "#be123c", chiaro: "#ffe4e6" },
  neutro: { tinta: "#94a3b8", testo: "#475569", chiaro: "#f1f5f9" },
  identita_1: { tinta: "#0284c7", testo: "#0369a1", chiaro: "#e0f2fe" },
  identita_2: { tinta: "#047857", testo: "#065f46", chiaro: "#d6f5e8" },
  identita_3: { tinta: "#0d9488", testo: "#0f766e", chiaro: "#ccfbf1" },
  freddo: { tinta: "#38bdf8", testo: "#0369a1", chiaro: "#e0f2fe" },
  tiepido: { tinta: "#f59e0b", testo: "#b45309", chiaro: "#fef3c7" },
  caldo: { tinta: "#f43f5e", testo: "#be123c", chiaro: "#ffe4e6" },
  inchiostro: { tinta: "#17203b", testo: "#17203b", chiaro: "#e4e9f4" },
  tenue: { tinta: "#4b5675", testo: "#4b5675", chiaro: "#eef1f8" },
  linea: { tinta: "#cfd6e6", testo: "#4b5675", chiaro: "#f6f8fc" },
  carta: { tinta: "#ffffff", testo: "#17203b", chiaro: "#ffffff" },
  fondo: { tinta: "#f6f8fc", testo: "#17203b", chiaro: "#f6f8fc" },
};
/** Tipografia (unità di viewBox salvo html_min_px): testo in scena >= min_viewbox, cioè >= 13 px reali a 560 px. */
export const TIPO = { min_viewbox: 14, min_px_reali: 13, titolo: 18, etichetta: 15, testo: 14, numero: 28, interlinea: 1.3, html_min_px: 13 };
/** Scena standard e zona della shell in cui deve stare. */
export const SCENA = { larghezza: 600, altezza: 480, margine: 8, griglia: 4, zona_min: { w: 560, h: 480 }, zona_max: { w: 1000, h: 680 }, sbiadito: 0.35, altezza_max_px: 680 };
/** Durate (ms, a velocità 1) e curve delle transizioni (carta §5). */
export const DURATE = { breve: 180, media: 420, lunga: 800, viaggio: 900, pausa: 600, riga: 70 };
export const CURVE = {
  entra: "cubic-bezier(.2,.8,.2,1)",
  esce: "cubic-bezier(.4,0,1,1)",
  muove: "cubic-bezier(.65,0,.35,1)",
  rimbalzo: "cubic-bezier(.3,1.5,.5,1)",
  lineare: "linear",
};
const PASSO_CAMPIONE = 12; // unità di viewBox fra due fotogrammi chiave di un viaggio
const MS_FOTOGRAMMA = 1000 / 60; // contatori: un fotogramma di requestAnimationFrame a 60 Hz

// ------------------------------------------------------------------ 1. funzioni pure

/** Colore della palette: kit.C("ok") = tinta, kit.C("ok", "testo"), kit.C("ok", "chiaro"). Errore esplicito se manca. */
export function C(ruolo, variante = "tinta") {
  const r = PALETTE[ruolo];
  if (!r) throw new Error(`kit: ruolo di colore sconosciuto «${ruolo}»`);
  if (!(variante in r)) throw new Error(`kit: variante di colore sconosciuta «${variante}» per «${ruolo}»`);
  return r[variante];
}

/** Luminanza relativa WCAG di un colore #rrggbb. */
export function luminanza(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`kit: colore non valido «${hex}»`);
  const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
/** Rapporto di contrasto WCAG fra due colori (1..21). */
export function contrasto(a, b) {
  const [l1, l2] = [luminanza(a), luminanza(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Larghezza stimata (unità) di un testo: stima prudente per caratteri, deterministica (nessuna misura dal browser). */
export function larghezzaStimata(testo, px, opz = {}) {
  if (opz.mono) return String(testo).length * 0.62 * px;
  let em = 0;
  for (const c of String(testo)) {
    if ("il.,:;'|!ìíI·".includes(c)) em += 0.3;
    else if ("ftjr()[]- /".includes(c)) em += 0.38;
    else if ("mwMW@%".includes(c)) em += 0.9;
    else if (c >= "A" && c <= "Z") em += 0.7;
    else if (c >= "0" && c <= "9") em += 0.6;
    else em += 0.58;
  }
  return em * px * (opz.grassetto ? 1.08 : 1);
}
/** A capo per parole entro `max` unità (una parola troppo lunga resta da sola sulla sua riga). */
export function aCapoPx(testo, px, max, opz = {}) {
  const righe = [];
  let cur = "";
  for (const p of String(testo).split(/\s+/).filter(Boolean)) {
    const prova = cur ? `${cur} ${p}` : p;
    if (!cur || larghezzaStimata(prova, px, opz) <= max) cur = prova;
    else { righe.push(cur); cur = p; }
  }
  if (cur) righe.push(cur);
  return righe;
}
/** Px reali di un testo di `unita` in un viewBox che scala dentro la zona (scala = min dei due rapporti). */
export function pxReali(unita, zona, viewBox) {
  return unita * Math.min(zona.w / viewBox.w, zona.h / viewBox.h);
}

/** Sostituisce {chiave} con i valori; un segnaposto senza valore è un errore. */
export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`kit.riempi: testo mancante (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export const interpola = (a, b, t) => a + (b - a) * t;
/** Curva morbida (ingresso e uscita) per i contatori. */
export const facilita = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function puntoCubica(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}
function puntoEllisse(c, rx, ry, gradi) {
  const a = (gradi * Math.PI) / 180;
  return { x: c.x + rx * Math.cos(a), y: c.y + ry * Math.sin(a) };
}
const r2 = (v) => Math.round(v * 100) / 100;

/**
 * Tracciato puro fatto di segmenti: {linea: [a, b]}, {cubica: [p0, p1, p2, p3]}, {ellisse: {c, rx, ry, da, a}} (gradi,
 * senso orario se a > da). Restituisce il «d» SVG, la lunghezza e punto(f) per f in [0, 1] lungo la lunghezza.
 */
export function tracciato(segmenti) {
  if (!Array.isArray(segmenti) || !segmenti.length) throw new Error("kit.tracciato: nessun segmento");
  const campioni = [];
  let d = "";
  for (const s of segmenti) {
    let f;
    let n = 48;
    if (s.linea) { const [a, b] = s.linea; f = (t) => ({ x: interpola(a.x, b.x, t), y: interpola(a.y, b.y, t) }); n = 1; }
    else if (s.cubica) { const [p0, p1, p2, p3] = s.cubica; f = (t) => puntoCubica(p0, p1, p2, p3, t); }
    else if (s.ellisse) { const e = s.ellisse; f = (t) => puntoEllisse(e.c, e.rx, e.ry, interpola(e.da, e.a, t)); n = Math.max(8, Math.ceil(Math.abs(e.a - e.da) / 3)); }
    else throw new Error(`kit.tracciato: segmento sconosciuto ${JSON.stringify(s)}`);
    const inizio = f(0);
    if (!campioni.length) { campioni.push(inizio); d += `M${r2(inizio.x)},${r2(inizio.y)}`; }
    else if (Math.hypot(inizio.x - campioni.at(-1).x, inizio.y - campioni.at(-1).y) > 0.01) { campioni.push(inizio); d += ` L${r2(inizio.x)},${r2(inizio.y)}`; }
    for (let k = 1; k <= n; k++) campioni.push(f(k / n));
    if (s.linea) d += ` L${r2(s.linea[1].x)},${r2(s.linea[1].y)}`;
    else if (s.cubica) { const [, p1, p2, p3] = s.cubica; d += ` C${r2(p1.x)},${r2(p1.y)} ${r2(p2.x)},${r2(p2.y)} ${r2(p3.x)},${r2(p3.y)}`; }
    else {
      const e = s.ellisse;
      // archi da al massimo 180 gradi, cosi' i flag dell'arco SVG non sono mai ambigui
      const passi = Math.max(1, Math.ceil(Math.abs(e.a - e.da) / 180));
      for (let k = 1; k <= passi; k++) {
        const p = puntoEllisse(e.c, e.rx, e.ry, interpola(e.da, e.a, k / passi));
        d += ` A${r2(e.rx)},${r2(e.ry)} 0 0 ${e.a > e.da ? 1 : 0} ${r2(p.x)},${r2(p.y)}`;
      }
    }
  }
  const cum = [0];
  for (let i = 1; i < campioni.length; i++) cum.push(cum[i - 1] + Math.hypot(campioni[i].x - campioni[i - 1].x, campioni[i].y - campioni[i - 1].y));
  const lunghezza = cum.at(-1);
  function punto(fr) {
    const bersaglio = Math.min(1, Math.max(0, fr)) * lunghezza;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < bersaglio) i++;
    const tratto = cum[i] - cum[i - 1] || 1;
    const t = (bersaglio - cum[i - 1]) / tratto;
    return { x: interpola(campioni[i - 1].x, campioni[i].x, t), y: interpola(campioni[i - 1].y, campioni[i].y, t) };
  }
  return { d, lunghezza, punto, inizio: campioni[0], fine: campioni.at(-1) };
}

/** Fotogrammi chiave (translate) per far percorrere a un oggetto un tracciato da `da` ad `a` (frazioni). */
export function fotogrammiViaggio(tr, da = 0, a = 1) {
  const n = Math.max(2, Math.ceil((Math.abs(a - da) * tr.lunghezza) / PASSO_CAMPIONE));
  const out = [];
  for (let k = 0; k <= n; k++) {
    const p = tr.punto(interpola(da, a, k / n));
    out.push({ transform: `translate(${r2(p.x)}px, ${r2(p.y)}px)` });
  }
  return out;
}
/** Durata di un viaggio proporzionata alla lunghezza (fra 0,6 e 1,8 volte DURATE.viaggio). */
export function durataViaggio(lunghezza) {
  return DURATE.viaggio * Math.min(1.8, Math.max(0.6, lunghezza / 300));
}
/** Trasformazione della telecamera che porta il riquadro `box` a riempire il viewBox `vb` (centrato). */
export function inquadra(box, vb) {
  if (!box) return { s: 1, tx: 0, ty: 0 };
  const s = Math.min(vb.w / box.w, vb.h / box.h);
  return { s: r2(s), tx: r2(vb.w / 2 - s * (box.x + box.w / 2)), ty: r2(vb.h / 2 - s * (box.y + box.h / 2)) };
}
/**
 * Traslazione pura di un valore `transform` (stile CSS in linea, o attributo SVG con numeri senza unità separati da
 * virgole o spazi): { x, y } in px, oppure null se contiene anche rotazione, scala o inclinazione (o una funzione non
 * riconosciuta). "", "none" → { x: 0, y: 0 }.
 * Serve a kit.pulsa per centrare la pulsazione su un elemento messo al suo posto con kit.posiziona.
 */
export function traslazioneDi(valore) {
  const v = String(valore ?? "").trim();
  if (v === "" || v === "none") return { x: 0, y: 0 };
  const numeri = (corpo) => corpo.trim().split(/\s*,\s*|\s+/);
  const px = (x) => (/^-?[\d.]+(e-?\d+)?(px)?$/i.test(x) ? Number.parseFloat(x) : NaN);
  const quasi = (a, b) => Math.abs(a - b) < 1e-6;
  let m = /^matrix\(([^)]*)\)$/.exec(v);
  if (m) {
    const [a, b, c, d, e, f] = numeri(m[1]).map(Number);
    return quasi(a, 1) && quasi(b, 0) && quasi(c, 0) && quasi(d, 1) && Number.isFinite(e) && Number.isFinite(f) ? { x: e, y: f } : null;
  }
  m = /^matrix3d\(([^)]*)\)$/.exec(v);
  if (m) {
    const n = numeri(m[1]).map(Number);
    const identita = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
    return n.length === 16 && identita.every((x, i) => quasi(n[i], x)) && quasi(n[14], 0) && quasi(n[15], 1) ? { x: n[12], y: n[13] } : null;
  }
  // una o più translate(...) in fila (forma scritta da kit.posiziona e dai fotogrammi di viaggio)
  const pezzi = v.match(/[a-z0-9]+\s*\([^)]*\)/gi);
  if (!pezzi || pezzi.join(" ").replace(/\s+/g, "") !== v.replace(/\s+/g, "")) return null;
  let x = 0, y = 0;
  for (const pezzo of pezzi) {
    const t = /^(translate|translateX|translateY)\s*\(([^)]*)\)$/.exec(pezzo);
    if (!t) return null;
    const args = numeri(t[2]).map(px);
    if (args.some((q) => !Number.isFinite(q))) return null;
    if (t[1] === "translate") { if (args.length < 1 || args.length > 2) return null; x += args[0]; y += args[1] ?? 0; }
    else if (args.length !== 1) return null;
    else if (t[1] === "translateX") x += args[0];
    else y += args[0];
  }
  return { x, y };
}
const testoTrasformazione = (t) => `translate(${t.tx}px, ${t.ty}px) scale(${t.s})`;

/** Variabili CSS della palette, sotto la classe della lezione (carta §2). */
export function cssVariabili(componente) {
  if (!/^[a-z_]+$/.test(componente)) throw new Error(`kit: nome di componente non valido «${componente}»`);
  const righe = [];
  for (const [ruolo, v] of Object.entries(PALETTE)) {
    const nome = ruolo.replace(/_/g, "-");
    righe.push(`--ka-${nome}: ${v.tinta}; --ka-${nome}-testo: ${v.testo}; --ka-${nome}-chiaro: ${v.chiaro};`);
  }
  return `.lz-${componente} { ${righe.join(" ")} --ka-altezza-max: ${SCENA.altezza_max_px}px; }`;
}
/** Foglio di stile comune della scena + quello proprio della lezione, tutto sotto .lz-<componente>. */
export function stileScena(componente, extra = "") {
  const L = `.lz-${componente}`;
  return `${cssVariabili(componente)}
${L} .ka-svg { display: block; width: 100%; height: auto; max-height: var(--ka-altezza-max); margin: 0 auto; font-family: var(--font, sans-serif); }
${L} .ka-svg text { font-family: var(--font, sans-serif); }
${L} .ka-svg .ka-mono { font-family: var(--mono, monospace); }
${L} .ka-cliccabile { cursor: pointer; }
${L} .ka-cliccabile:focus { outline: none; }
${L} .ka-cliccabile:focus-visible > .ka-bordo-fuoco { stroke: var(--ka-agente-testo); stroke-width: 3; }
${extra}`;
}

// ------------------------------------------------------------------ 2. la regia (DOM)

function kebab(k) { return k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`); }

/**
 * Crea la regia di una scena. opz.ridotto (facoltativo) forza la modalità senza movimento; altrimenti si legge
 * prefers-reduced-motion. Tutte le animazioni create dalla regia sono annullabili con annulla().
 */
export function regia(opz = {}) {
  if (typeof document === "undefined") throw new Error("kit.regia: serve il DOM (document)");
  const ridotto = opz.ridotto !== undefined ? !!opz.ridotto : !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let velocita = 1;
  let generazione = 0;
  const vive = new Set();
  const telecamere = new WeakMap();

  function imposta(e, attr) {
    for (const [k, v] of Object.entries(attr || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") e.setAttribute("class", v);
      else if (k === "style" && typeof v === "object") for (const [p, x] of Object.entries(v)) e.style.setProperty(kebab(p), x);
      else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : String(v));
    }
    return e;
  }
  function aggiungi(e, figli) {
    for (const f of figli.flat(Infinity)) if (f !== null && f !== undefined && f !== false) e.append(typeof f === "object" ? f : document.createTextNode(String(f)));
    return e;
  }
  const svg = (tag, attr, ...figli) => aggiungi(imposta(document.createElementNS(NS_SVG, tag), attr), figli);
  const html = (tag, attr, ...figli) => aggiungi(imposta(document.createElement(tag), attr), figli);
  /** Testo SVG su una o più righe (array): y è la linea di base della prima riga. */
  function testo(attr, contenuto) {
    const righe = Array.isArray(contenuto) ? contenuto : [contenuto];
    const px = Number(attr["font-size"] || TIPO.testo);
    if (px < TIPO.min_viewbox) throw new Error(`kit.testo: ${px} unità sotto il minimo di ${TIPO.min_viewbox} («${righe.join(" ")}»)`);
    const t = svg("text", attr);
    if (righe.length === 1) t.textContent = righe[0];
    else righe.forEach((r, i) => t.append(svg("tspan", { x: attr.x, dy: i === 0 ? 0 : px * TIPO.interlinea }, r)));
    return t;
  }
  function durata(ms) { return ridotto ? 0 : Math.max(0, ms / velocita); }

  function applicaFinale(el, fot) {
    for (const [k, v] of Object.entries(fot || {})) if (!["offset", "easing", "composite"].includes(k)) el.style.setProperty(kebab(k), String(v));
  }
  /** Anima un elemento (Web Animations). Alla fine scrive lo stato finale nello stile e libera l'animazione. Promise<boolean>: false se annullata. */
  async function anima(el, fotogrammi, o = {}) {
    if (!el || typeof el.animate !== "function") throw new Error("kit.anima: elemento non animabile");
    const gen = generazione;
    const a = el.animate(fotogrammi, {
      duration: durata(o.durata ?? DURATE.media), delay: durata(o.ritardo || 0), easing: o.curva || CURVE.entra,
      iterations: ridotto ? 1 : o.iterazioni || 1, direction: o.direzione || "normal", fill: "both",
    });
    vive.add(a);
    try { await a.finished; } catch (e) { vive.delete(a); return false; }
    vive.delete(a);
    // la generazione può essere cambiata mentre l'animazione finiva: lo stato finale non si scrive, ma l'animazione
    // (fill: "both") va comunque staccata, altrimenti resterebbe applicata all'elemento
    const attuale = gen === generazione;
    if (attuale && o.mantieni !== false && o.direzione !== "alternate") applicaFinale(el, fotogrammi.at(-1));
    a.cancel();
    return attuale;
  }
  /** Pausa annullabile e scalata dalla velocità (un'animazione vuota: nessun orologio letto). */
  function attendi(ms) {
    return anima(document.documentElement, [{}, {}], { durata: ms, mantieni: false, curva: CURVE.lineare });
  }
  function posiziona(el, p) { el.style.setProperty("transform", `translate(${r2(p.x)}px, ${r2(p.y)}px)`); }
  /** Fa percorrere a `el` il tracciato `tr` (da kit.tracciato) da `da` ad `a`. */
  function viaggia(el, tr, o = {}) {
    const da = o.da ?? 0, a = o.a ?? 1;
    return anima(el, fotogrammiViaggio(tr, da, a), { durata: o.durata ?? durataViaggio(tr.lunghezza * Math.abs(a - da)), curva: o.curva || CURVE.muove });
  }
  /** Andata fino a `fino` e ritorno al punto di partenza: il rimbalzo di una richiesta rifiutata. */
  async function rimbalza(el, tr, o = {}) {
    const fino = o.fino ?? 1;
    if (!(await viaggia(el, tr, { a: fino, durata: o.durata, curva: CURVE.entra }))) return false;
    if (o.suUrto) o.suUrto();
    if (!(await anima(el, [{ transform: el.style.transform }, { transform: `${el.style.transform} scale(1.35)` }, { transform: el.style.transform }], { durata: DURATE.breve * 2, curva: CURVE.lineare }))) return false;
    return viaggia(el, tr, { da: fino, a: o.ritorno ?? 0, durata: o.durata, curva: CURVE.muove });
  }
  /** Nastro: tratteggio che scorre lungo un percorso (flusso continuo). Con movimento ridotto resta fermo. */
  function nastro(pathEl, o = {}) {
    const [pieno, vuoto] = o.tratteggio || [10, 8];
    pathEl.style.setProperty("stroke-dasharray", `${pieno} ${vuoto}`);
    if (ridotto) return { ferma() { pathEl.style.removeProperty("stroke-dasharray"); } };
    const giro = pieno + vuoto;
    const a = pathEl.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: o.inverso ? giro : -giro }], { duration: Math.max(1, (o.msPerTratto || 420) / velocita), iterations: Infinity, easing: "linear" });
    vive.add(a);
    return { ferma() { a.cancel(); vive.delete(a); pathEl.style.removeProperty("stroke-dasharray"); } };
  }
  /** Disegna un percorso dall'inizio alla fine (o lo cancella con inverso). */
  async function traccia(pathEl, lunghezza, o = {}) {
    const L = Math.ceil(lunghezza) + 1;
    pathEl.style.setProperty("stroke-dasharray", `${L} ${L}`);
    const ok = await anima(pathEl, o.inverso ? [{ strokeDashoffset: 0 }, { strokeDashoffset: L }] : [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { durata: o.durata ?? DURATE.media, curva: o.curva || CURVE.entra });
    if (ok && !o.inverso) pathEl.style.removeProperty("stroke-dasharray");
    return ok;
  }
  /** Evidenzia-e-sbiadisci: gli elementi di `fuoco` a piena intensità, gli altri di `tutti` sbiaditi. */
  function evidenzia(fuoco, tutti, o = {}) {
    const f = new Set((fuoco || []).filter(Boolean));
    return Promise.all((tutti || []).filter(Boolean).map((el) => anima(el, [{ opacity: f.has(el) ? 1 : o.opacita ?? SCENA.sbiadito }], { durata: o.durata ?? DURATE.breve }))).then((v) => v.every(Boolean));
  }
  function ripristina(tutti, o = {}) { return evidenzia(tutti, tutti, o); }
  /** Telecamera: porta il riquadro `box` (unità del viewBox `vb`) a riempire la scena; box null = quadro intero. */
  function camera(gruppo, box, vb, o = {}) {
    if (ridotto) return Promise.resolve(true); // carta §7: con movimento ridotto la telecamera non zooma
    gruppo.style.setProperty("transform-origin", "0 0");
    gruppo.style.setProperty("transform-box", "view-box");
    const da = telecamere.get(gruppo) || { s: 1, tx: 0, ty: 0 };
    const a = inquadra(box, vb);
    telecamere.set(gruppo, a);
    return anima(gruppo, [{ transform: testoTrasformazione(da) }, { transform: testoTrasformazione(a) }], { durata: o.durata ?? DURATE.lunga, curva: CURVE.muove });
  }
  /** Contatore: il numero conta da `da` ad `a` (un passo per fotogramma, nessun orologio). Promise<boolean>. */
  function contatore(nodo, da, a, o = {}) {
    const formatta = o.formatta || ((v) => String(v));
    const gen = generazione;
    const fotogrammi = Math.round(durata(o.durata ?? DURATE.lunga) / MS_FOTOGRAMMA);
    if (fotogrammi <= 1 || da === a) { nodo.textContent = formatta(a); return Promise.resolve(true); }
    return new Promise((fine) => {
      let k = 0;
      const passo = () => {
        if (gen !== generazione) return fine(false);
        k += 1;
        nodo.textContent = formatta(Math.round(interpola(da, a, facilita(k / fotogrammi))));
        if (k < fotogrammi) requestAnimationFrame(passo); else fine(true);
      };
      requestAnimationFrame(passo);
    });
  }
  /** Trasformazione di forma/colore: dallo stato attuale ai valori dati (proprietà CSS, es. fill, stroke, d, opacity). */
  function trasforma(el, verso, o = {}) {
    return anima(el, [verso], { durata: o.durata ?? DURATE.media, curva: o.curva || CURVE.entra, ritardo: o.ritardo });
  }
  /**
   * Pulsazione breve di un elemento (arrivo, accensione). Anima la proprietà CSS individuale `scale`, mai `transform`:
   * il posto scritto da posiziona/viaggia (transform) e la scossa di scuoti (translate) restano intatti.
   * Ordine CSS: transform-origin · translate · rotate · scale · transform · -origin, quindi la scala agisce sull'elemento
   * GIÀ spostato da `transform`: l'origine va messa al centro del riquadro dell'elemento (fill-box) più quella
   * traslazione, così la pulsazione resta centrata sull'elemento. Origine e riquadro di prima tornano alla fine.
   * La traslazione di riferimento è quella STATICA: lo stile in linea `transform` (scritto da posiziona e, a fine
   * viaggio, da viaggia) oppure, se manca, l'attributo SVG `transform`; mai il valore calcolato, che includerebbe le
   * animazioni in corso (rimbalza, primoPiano, entrate con scale): così l'esito non dipende dai tempi dello studente.
   * Con un viaggia IN CORSO sullo stesso elemento l'origine resta quella fissata alla chiamata (il posto a riposo):
   * per la durata della pulsazione il centro della scala non segue il viaggio (scarto (s−1)×tratto percorso, accettato).
   * Un transform in stile di foglio (classe CSS) non è letto: i componenti posizionano con lo stile in linea.
   * Un elemento con rotazione o scala STATICA nel suo `transform` (o con `rotate` in linea) non si può pulsare senza
   * spostarlo: errore esplicito (di programmazione, deterministico), la pulsazione va su un gruppo annidato.
   */
  const pulsazioni = new WeakMap();
  function pulsa(el, o = {}) {
    const s = o.scala || 1.12;
    const rot = String(el.style.getPropertyValue("rotate") || "").trim();
    if (rot !== "" && rot !== "none" && !/^0(deg|rad|turn|grad)?$/.test(rot)) throw new Error(`kit.pulsa: elemento ruotato (rotate: ${rot}): metti la pulsazione su un gruppo annidato`);
    const inLinea = String(el.style.getPropertyValue("transform") || "").trim();
    const tr = inLinea || String((el.getAttribute && el.getAttribute("transform")) || "").trim();
    const t = traslazioneDi(tr);
    if (!t) throw new Error(`kit.pulsa: transform non di sola traslazione («${tr}»): metti la pulsazione su un gruppo annidato`);
    const stato = pulsazioni.get(el) || { quante: 0, box: el.style.getPropertyValue("transform-box"), origine: el.style.getPropertyValue("transform-origin") };
    stato.quante += 1;
    pulsazioni.set(el, stato);
    el.style.setProperty("transform-box", "fill-box");
    el.style.setProperty("transform-origin", `calc(50% + ${r2(t.x)}px) calc(50% + ${r2(t.y)}px)`);
    const fine = (ok) => {
      stato.quante -= 1;
      if (stato.quante === 0) {
        pulsazioni.delete(el);
        for (const [k, v] of [["transform-box", stato.box], ["transform-origin", stato.origine]]) if (v) el.style.setProperty(k, v); else el.style.removeProperty(k);
      }
      return ok;
    };
    return anima(el, [{ scale: "1" }, { scale: String(s) }, { scale: "1" }], { durata: o.durata ?? DURATE.media, curva: CURVE.muove, mantieni: false }).then(fine, (e) => { fine(false); throw e; });
  }
  /** Scossa orizzontale (rifiuto, guasto). */
  function scuoti(el, o = {}) {
    const d = o.ampiezza || 6;
    return anima(el, [{ translate: "0px 0px" }, { translate: `-${d}px 0px` }, { translate: `${d}px 0px` }, { translate: `-${d / 2}px 0px` }, { translate: "0px 0px" }], { durata: o.durata ?? DURATE.media, curva: CURVE.lineare, mantieni: false });
  }
  /**
   * Nota breve accanto a un elemento: righe a capo entro `max` unità, fondo bianco e bordo del ruolo, comparsa morbida.
   * ancora: "start" | "middle" | "end" (rispetto a x). Restituisce { g, larghezza, altezza, righe, togli() }.
   */
  function nota(contenitore, o) {
    const px = o.px || TIPO.testo;
    const max = o.max || 220;
    const righe = Array.isArray(o.righe) ? o.righe : aCapoPx(o.testo, px, max, { grassetto: o.grassetto });
    if (o.maxRighe && righe.length > o.maxRighe) throw new Error(`kit.nota: «${o.testo}» supera ${o.maxRighe} righe`);
    const larghezza = Math.max(...righe.map((r) => larghezzaStimata(r, px, { grassetto: o.grassetto }))) + 16;
    const altezza = righe.length * px * TIPO.interlinea + 10;
    const ancora = o.ancora || "start";
    const x0 = ancora === "middle" ? o.x - larghezza / 2 : ancora === "end" ? o.x - larghezza : o.x;
    const ruolo = o.ruolo || "inchiostro";
    const g = svg("g", { class: "ka-nota", opacity: 0 });
    if (o.fondo !== false) g.append(svg("rect", { x: r2(x0), y: r2(o.y - px - 4), width: r2(larghezza), height: r2(altezza), rx: 8, fill: o.fondoColore || C("carta"), stroke: C(ruolo, ruolo === "inchiostro" ? "chiaro" : "tinta"), "stroke-width": 1.5 }));
    g.append(testo({ x: r2(x0 + 8), y: r2(o.y + 1), "font-size": px, "font-weight": o.grassetto ? 700 : 500, fill: C(ruolo, "testo") }, righe));
    contenitore.append(g);
    const comparsa = anima(g, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: DURATE.media, curva: CURVE.entra });
    return { g, larghezza, altezza, righe, comparsa, togli: async () => { await anima(g, [{ opacity: 0 }], { durata: DURATE.breve, curva: CURVE.esce }); g.remove(); } };
  }
  /**
   * Primo piano: un pannello si apre dal riquadro `da` al riquadro `a` (unità del viewBox), il resto (`sfondo`)
   * sbiadisce; costruisci(g, a) disegna il contenuto. Restituisce { g, aperto, chiudi() }.
   */
  function primoPiano(contenitore, o) {
    const { da, a } = o;
    const g = svg("g", { class: "ka-primo-piano" });
    const pannello = svg("g", {});
    pannello.append(svg("rect", { x: a.x, y: a.y, width: a.w, height: a.h, rx: 14, fill: C("carta"), stroke: C(o.ruolo || "agente"), "stroke-width": 2.5 }));
    const contenuto = svg("g", { opacity: 0 });
    o.costruisci(contenuto, a);
    pannello.append(contenuto);
    g.append(pannello);
    contenitore.append(g);
    pannello.style.setProperty("transform-origin", "0 0");
    pannello.style.setProperty("transform-box", "view-box");
    const sx = r2(da.w / a.w), sy = r2(da.h / a.h);
    const chiuso = `translate(${r2(da.x)}px, ${r2(da.y)}px) scale(${sx}, ${sy}) translate(${-a.x}px, ${-a.y}px)`;
    const aperto = `translate(${a.x}px, ${a.y}px) scale(1, 1) translate(${-a.x}px, ${-a.y}px)`;
    const sfondo = o.sfondo || [];
    const apri = Promise.all([
      anima(pannello, [{ transform: chiuso, opacity: 0.4 }, { transform: aperto, opacity: 1 }], { durata: DURATE.lunga * 0.7, curva: CURVE.muove }),
      evidenzia([], sfondo, { opacita: 0.15, durata: DURATE.media }),
    ]).then(() => anima(contenuto, [{ opacity: 0 }, { opacity: 1 }], { durata: DURATE.media }));
    return {
      g, aperto: apri,
      async chiudi() {
        await anima(contenuto, [{ opacity: 0 }], { durata: DURATE.breve, curva: CURVE.esce });
        await Promise.all([anima(pannello, [{ transform: aperto, opacity: 1 }, { transform: chiuso, opacity: 0 }], { durata: DURATE.media, curva: CURVE.muove }), ripristina(sfondo, { durata: DURATE.media })]);
        g.remove();
      },
    };
  }
  /** Rende cliccabile (mouse e tastiera) un gruppo SVG. */
  function cliccabile(el, etichetta, azione) {
    imposta(el, { tabindex: 0, role: "button", "aria-label": etichetta, class: `${el.getAttribute("class") || ""} ka-cliccabile`.trim() });
    el.addEventListener("click", azione);
    el.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); azione(ev); } });
    return el;
  }
  /** Scena SVG standard: viewBox fisso, scalabile; un gruppo «camera» per lo zoom e uno «sopra» per i primi piani. */
  function scena(o) {
    const vb = o.viewBox || { w: SCENA.larghezza, h: SCENA.altezza };
    const radice = svg("svg", { class: "ka-svg", viewBox: `0 0 ${vb.w} ${vb.h}`, role: "img", "aria-label": o.etichetta, preserveAspectRatio: "xMidYMid meet" });
    const fondo = svg("rect", { x: 0, y: 0, width: vb.w, height: vb.h, rx: 16, fill: C("fondo") });
    const cameraG = svg("g", { class: "ka-camera" });
    const sopra = svg("g", { class: "ka-sopra" });
    radice.append(fondo, cameraG, sopra);
    return { svg: radice, camera: cameraG, sopra, vb };
  }
  /** Inserisce (una volta) il foglio di stile della lezione nel documento. */
  function inserisciStile(componente, extra) {
    const id = `stile-kit-${componente}`;
    if (!document.getElementById(id)) document.head.append(html("style", { id }, stileScena(componente, extra)));
  }
  function annulla() {
    generazione += 1;
    for (const a of [...vive]) a.cancel();
    vive.clear();
  }
  /**
   * Sequenza di passi rilanciabile. passi: funzione che restituisce l'elenco di funzioni async () => boolean.
   * suReset() riporta la scena allo stato iniziale; suFine() alla fine; suStato({inCorso, indice, totale}).
   */
  function sequenza(o) {
    let elenco = [];
    let indice = 0;
    let inCorso = false;
    let occupato = false;
    const avvisa = () => o.suStato && o.suStato({ inCorso, indice, totale: elenco.length });
    const genAttuale = () => generazione;
    async function esegui(i) {
      occupato = true;
      const ok = await elenco[i]();
      occupato = false;
      return ok;
    }
    const api = {
      ricomincia() {
        annulla();
        inCorso = false; occupato = false;
        if (o.suReset) o.suReset();
        elenco = o.passi();
        indice = 0;
        avvisa();
      },
      async avvia() {
        if (occupato) return;
        if (indice >= elenco.length) api.ricomincia();
        inCorso = true; avvisa();
        const gen = genAttuale();
        while (inCorso && gen === generazione && indice < elenco.length) {
          const i = indice;
          indice += 1;
          avvisa();
          if (!(await esegui(i))) return;
          if (gen !== generazione) return;
          if (indice < elenco.length && inCorso && !(await attendi(o.pausa ?? DURATE.pausa))) return;
        }
        if (gen !== generazione) return;
        inCorso = false;
        if (indice >= elenco.length && o.suFine) o.suFine();
        avvisa();
      },
      pausa() { inCorso = false; avvisa(); },
      async passo() {
        if (occupato) return;
        inCorso = false;
        if (indice >= elenco.length) api.ricomincia();
        const gen = genAttuale();
        const i = indice;
        indice += 1;
        avvisa();
        const ok = await esegui(i);
        if (ok && gen === generazione && indice >= elenco.length && o.suFine) o.suFine();
        avvisa();
      },
      get indice() { return indice; },
      get totale() { return elenco.length; },
      get inCorso() { return inCorso; },
    };
    return api;
  }

  return {
    ridotto,
    get velocita() { return velocita; },
    set velocita(v) { if (!(v > 0)) throw new Error(`kit: velocità non valida ${v}`); velocita = v; },
    get generazione() { return generazione; },
    svg, html, testo, scena, inserisciStile, cliccabile,
    anima, attendi, posiziona, viaggia, rimbalza, nastro, traccia, evidenzia, ripristina, camera, contatore, trasforma, pulsa, scuoti, nota, primoPiano,
    sequenza, annulla, distruggi: annulla,
  };
}
