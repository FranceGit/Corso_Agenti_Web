// Lezione interattiva P1.2 "Come funziona un LLM (quanto basta)", con il kit delle animazioni (contesto.kit, carta di
// stile docs/CARTA_STILE_ANIMAZIONI.md). Una sola composizione con tre viste dello stesso esempio CRM:
//  - «parola»: la frase del CRM si spezza in gettoni (token) che si separano uno alla volta e il contatore conta; sotto,
//    le barre di probabilita' dei sei seguiti crescono e la temperatura le rimodella (la manopola scorre); «Genera 5
//    volte»: una freccia scorre le barre e si ferma sul seguito pescato, che vola nel buco della frase e poi nell'elenco
//    delle cinque generazioni (contatore dei finali diversi);
//  - «finestra»: l'email del cliente e' un nastro di token, la cornice della finestra copre solo i piu' recenti e si
//    stringe; il modello legge dentro la cornice (un raggio la percorre) e la risposta cambia colore e testo;
//  - «cutoff»: linea del tempo con la data di conoscenza; i fatti di oggi volano dal tempo «sconosciuto» nel contesto
//    della richiesta e la risposta si aggiorna.
// Estrazioni riproducibili (generatore con seme, nessun numero casuale). Testi e numeri dallo scenario della lezione.

const COMPONENTE = "parola_successiva";
const VISTE = ["parola", "finestra", "cutoff"];
const COMANDI = ["taglia", "frase", "genera", "temperatura", "finestra", "chiedi", "contesto"];
const PX = { testo: 14, nome: 15 };

export const VIEWBOX = { w: 600, h: 410 };
export const GEO = {
  striscia: { x: 8, y: 8, w: 584, h: 82, x0: 20, righe: [22, 56], h_gettone: 28, spazio: 7, pad: 8 },
  contatore: { x: 584, y: 110 },
  titoli_y: 128,
  barre: { y0: 140, passo: 28, h: 20, x_etichetta: 16, max_etichetta: 164, x: 186, w: 130, x_pct: 322, x_freccia: 372 },
  gen: { x: 384, w: 208, y0: 140, passo: 28, h: 22, y_diverse: 300 },
  temp: { y: 344, x0: 168, x1: 440, y_valori: 368, y_estremi: 392, x_titolo: 16 },
  domanda: { x: 8, y: 8, w: 584, h: 50 },
  chiave: { x: 8, y: 68, w: 292, h: 66 },
  stato: { x: 312, y: 68, w: 280, h: 66 },
  nastro: { x0: 16, x1: 584, y: 166, h: 24, y_titolo: 154, y_sotto: 214 },
  modello: { x: 250, y: 232, w: 100, h: 34 },
  risposta: { x: 8, y: 282, w: 584, h: 78 },
  tempo: { y: 120, x0: 24, x1: 576, x_cutoff: 300, x_oggi: 560, y_sopra: 104, y_sotto: 142 },
  vecchio: { x: 24, y: 156, w: 266, h: 46 },
  fatti: { x: 316, w: 268, y0: 156, passo: 52, h: 46 },
  contesto: { x: 8, y: 266, w: 584, h: 58, y_etichetta: 286, y_gettoni: 294, h_gettone: 24 },
  risposta_cutoff: { x: 8, y: 334, w: 584, h: 68 },
};

const STILE = `
.lz-${COMPONENTE} .ps-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ps-citazione { font-size: 14px; padding: 6px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; margin: 6px 0; }
.lz-${COMPONENTE} .ps-elenco { display: grid; gap: 4px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .ps-elenco div { padding: 4px 8px; border-radius: 8px; background: var(--ka-ragiona-chiaro); }
.lz-${COMPONENTE} .ps-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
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
export const decimale = (sc, v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", sc.testi.decimale));

/** Generatore riproducibile: stesso seme, stessa sequenza. */
export function mulberry32(seme) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function semeDa(testo) {
  let h = 2166136261;
  for (let i = 0; i < testo.length; i++) { h ^= testo.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Token illustrativi: ogni parola in pezzi di al massimo lunghezzaPezzo lettere, la punteggiatura a parte. */
export function tokenizza(testo, lunghezzaPezzo) {
  if (!(lunghezzaPezzo > 0)) throw new Error("token.lunghezza_pezzo non valido");
  const out = [];
  for (const parola of testo.split(/\s+/).filter(Boolean)) {
    for (const parte of parola.match(/[\p{L}\p{N}%']+|[^\p{L}\p{N}%'\s]/gu) || []) {
      if (/^[\p{L}\p{N}%']+$/u.test(parte)) for (let i = 0; i < parte.length; i += lunghezzaPezzo) out.push(parte.slice(i, i + lunghezzaPezzo));
      else out.push(parte);
    }
  }
  return out;
}
export function fraseDi(sc, id) {
  const f = sc.frasi.find((x) => x.id === id);
  if (!f) throw new Error(`frase sconosciuta: ${id}`);
  return f;
}
export const tokenFrase = (sc, id) => tokenizza(fraseDi(sc, id).testo, sc.token.lunghezza_pezzo);
/** Probabilita' dei seguiti alla temperatura data (a temperatura ~0 vince sempre il primo). */
export function probabilita(sc, idFrase, temperatura) {
  const f = fraseDi(sc, idFrase);
  const logit = f.candidati.map((c) => c.logit);
  if (temperatura <= sc.temperatura.soglia_sempre_prima) {
    const primo = logit.indexOf(Math.max(...logit));
    return f.candidati.map((c, i) => ({ parola: c.parola, p: i === primo ? 1 : 0 }));
  }
  const m = Math.max(...logit);
  const e = logit.map((l) => Math.exp((l - m) / temperatura));
  const somma = e.reduce((a, b) => a + b, 0);
  return f.candidati.map((c, i) => ({ parola: c.parola, p: e[i] / somma }));
}
/** Cinque estrazioni riproducibili (lancio = quante volte si e' gia' premuto «Genera»). */
export function genera(sc, s, lancio = 0) {
  const probs = probabilita(sc, s.frase, s.temperatura);
  const rng = mulberry32(semeDa(`${s.frase}|${s.temperatura.toFixed(2)}|${lancio}`));
  const scelte = [];
  for (let k = 0; k < sc.generazioni; k++) {
    const r = rng();
    let acc = 0, scelta = probs.length - 1;
    for (let i = 0; i < probs.length; i++) { acc += probs[i].p; if (r < acc) { scelta = i; break; } }
    scelte.push(scelta);
  }
  return { scelte, parole: scelte.map((i) => probs[i].parola), diverse: new Set(scelte).size, probs };
}
export const percentuale = (p) => `${Math.round(p * 100)}%`;
/** Finestra di contesto: i token piu' vecchi restano fuori; stato della frase chiave e risposta. */
export function finestraContesto(sc, s) {
  const F = sc.finestra;
  if (!F.valori.includes(s.finestra)) throw new Error(`finestra fuori dalle scelte: ${s.finestra}`);
  const token = [];
  for (const parte of F.email) for (const t of tokenizza(parte.testo, sc.token.lunghezza_pezzo)) token.push({ t, chiave: parte.chiave });
  const inizio = Math.max(0, token.length - s.finestra);
  token.forEach((x, i) => { x.dentro = i >= inizio; });
  const chiavi = token.filter((x) => x.chiave);
  const dentro = chiavi.filter((x) => x.dentro).length;
  const stato = dentro === chiavi.length ? "dentro" : dentro === 0 ? "fuori" : "parziale";
  const ok = stato === "dentro";
  return { token, totale: token.length, inizio, fuori: inizio, stato, risposta: { tipo: ok ? "ok" : "male", testo: ok ? F.risposta_ok : F.risposta_ko, breve: ok ? F.breve_ok : F.breve_ko } };
}
/** Risposta secondo i fatti di oggi messi nel contesto. */
export function conoscenza(sc, s) {
  const ids = sc.cutoff.fatti.map((f) => f.id);
  for (const k of s.nel_contesto) if (!ids.includes(k)) throw new Error(`fatto sconosciuto: ${k}`);
  const chiave = [...new Set(s.nel_contesto)].sort().join("+");
  const r = sc.cutoff.risposte.find((x) => [...x.fatti].sort().join("+") === chiave);
  if (!r) throw new Error(`nessuna risposta per i fatti: ${chiave}`);
  return { risposta: { tipo: r.tipo, testo: r.testo, breve: r.breve }, dentro: [...new Set(s.nel_contesto)] };
}
/** All'apertura del passo nulla parte da solo: chi studia usa i comandi. */
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo all'apertura di un passo: contatori in attesa, barre a zero, nessuna generazione, nessuna risposta. */
export function quadroIniziale(sc, s) {
  return { tagliata: !s.comandi.includes("taglia"), token_contati: null, barre: fraseDi(sc, s.frase).candidati.map(() => 0), generazioni: [], risposta: null };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
/** Gettoni della frase e buco del seguito: a capo dentro la striscia (le righe sono le stesse da intera e da tagliata). */
export function dispostaStriscia(sc, kit, idFrase) {
  const S = G.striscia;
  const tk = tokenFrase(sc, idFrase);
  const larg = tk.map((t) => kit.larghezzaStimata(t, PX.testo, { grassetto: true }) + 2 * S.pad);
  const buco = Math.max(...fraseDi(sc, idFrase).candidati.map((c) => kit.larghezzaStimata(c.parola, PX.testo, { grassetto: true }))) + 2 * S.pad;
  const xmax = S.x + S.w - 10;
  const out = [];
  let riga = 0, x = S.x0, xi = S.x0;
  const posa = (w) => {
    if (x + w > xmax && x > S.x0) { riga += 1; x = S.x0; xi = S.x0; }
    const p = { x0: x, x1: x + w, xi, riga, y0: S.righe[Math.min(riga, S.righe.length - 1)] };
    x += w + S.spazio; xi += w;
    return p;
  };
  tk.forEach((t, i) => out.push({ testo: t, ...posa(larg[i]) }));
  const b = posa(buco);
  return { gettoni: out, buco: b, righe: Math.max(b.riga, ...out.map((g) => g.riga)) + 1 };
}
export const yBarra = (i) => G.barre.y0 + i * G.barre.passo;
export const yGen = (k) => G.gen.y0 + k * G.gen.passo;
export const xTemp = (sc, t) => { const v = sc.temperatura.valori; return G.temp.x0 + ((t - v[0]) / (v.at(-1) - v[0])) * (G.temp.x1 - G.temp.x0); };
export const xNastro = (n, i) => G.nastro.x0 + (i / n) * (G.nastro.x1 - G.nastro.x0);
export function limiti() {
  return {
    barra_etichetta: { max: G.barre.max_etichetta, px: PX.testo },
    gen: { max: G.gen.w - 16, px: PX.testo },
    diverse: { max: G.gen.w, px: PX.testo },
    domanda: { max: G.domanda.w - 24, righe: 2, px: PX.testo },
    chiave: { max: G.chiave.w - 20, righe: 2, px: PX.testo },
    stato: { max: G.stato.w - 20, righe: 3, px: PX.testo },
    risposta: { max: G.risposta.w - 48, righe: 2, px: PX.testo },
    nastro_sotto: { max: (G.nastro.x1 - G.nastro.x0) / 2 - 8, px: PX.testo },
    vecchio: { max: G.vecchio.w - 20, righe: 2, px: PX.testo },
    fatto: { max: G.fatti.w - 20, righe: 2, px: PX.testo },
    contesto: { x1: G.contesto.x + G.contesto.w - 10, px: PX.testo },
    contatore: { max: 150, px: PX.nome },
  };
}
/** Etichette fisse di una vista (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc, kit, vista) {
  const E = sc.etichette;
  const out = [];
  if (vista === "parola") {
    out.push({ id: "probabilita", x: G.barre.x_etichetta, y: G.titoli_y, anchor: "start", testo: E.probabilita, px: PX.testo, grassetto: true });
    out.push({ id: "generazioni", x: G.gen.x, y: G.titoli_y, anchor: "start", testo: E.generazioni, px: PX.testo, grassetto: true });
    out.push({ id: "preciso", x: G.temp.x0, y: G.temp.y_estremi, anchor: "middle", testo: E.preciso, px: PX.testo });
    out.push({ id: "creativo", x: G.temp.x1, y: G.temp.y_estremi, anchor: "middle", testo: E.creativo, px: PX.testo });
    sc.temperatura.valori.forEach((t, i) => out.push({ id: `t${i}`, x: xTemp(sc, t), y: G.temp.y_valori, anchor: "middle", testo: decimale(sc, t), px: PX.testo }));
  } else if (vista === "finestra") {
    out.push({ id: "frase_sconto", x: G.chiave.x + 10, y: G.chiave.y + 18, anchor: "start", testo: E.frase_sconto, px: PX.testo, grassetto: true, riquadro: box(G.chiave) });
    out.push({ id: "email", x: G.nastro.x0, y: G.nastro.y_titolo, anchor: "start", testo: E.email_cliente, px: PX.testo, grassetto: true });
    out.push({ id: "modello", x: G.modello.x + G.modello.w / 2, y: G.modello.y + 22, anchor: "middle", testo: E.lettore, px: PX.testo, grassetto: true, riquadro: box(G.modello) });
    out.push({ id: "risposta", x: G.risposta.x + 12, y: G.risposta.y + 20, anchor: "start", testo: E.risposta, px: PX.testo, grassetto: true, riquadro: box(G.risposta) });
  } else if (vista === "cutoff") {
    const T0 = G.tempo;
    out.push({ id: "nota", x: (T0.x0 + T0.x_cutoff) / 2, y: T0.y_sopra, anchor: "middle", testo: sc.cutoff.zona_nota, px: PX.testo, grassetto: true });
    out.push({ id: "ignota", x: (T0.x_cutoff + T0.x1) / 2, y: T0.y_sopra, anchor: "middle", testo: sc.cutoff.zona_ignota, px: PX.testo, grassetto: true });
    out.push({ id: "cutoff", x: T0.x_cutoff, y: T0.y_sotto, anchor: "middle", testo: sc.cutoff.data_cutoff, px: PX.testo });
    out.push({ id: "oggi", x: T0.x1, y: T0.y_sotto, anchor: "end", testo: sc.cutoff.data_oggi, px: PX.testo });
    out.push({ id: "contesto", x: G.contesto.x + 12, y: G.contesto.y_etichetta, anchor: "start", testo: E.contesto, px: PX.testo, grassetto: true, riquadro: box(G.contesto) });
    out.push({ id: "risposta", x: G.risposta_cutoff.x + 12, y: G.risposta_cutoff.y + 20, anchor: "start", testo: E.risposta, px: PX.testo, grassetto: true, riquadro: box(G.risposta_cutoff) });
  } else throw new Error(`vista sconosciuta: ${vista}`);
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Posto del gettone di un fatto nel contesto (dopo l'etichetta, in fila). */
export function postoNelContesto(sc, kit, id) {
  const C0 = G.contesto;
  let x = C0.x + 20 + kit.larghezzaStimata(sc.etichette.contesto, PX.testo, { grassetto: true });
  for (const f of sc.cutoff.fatti) {
    const w = kit.larghezzaStimata(f.breve, PX.testo, { grassetto: true }) + 16;
    if (f.id === id) return { x0: x, x1: x + w, y0: C0.y_etichetta - 17, y1: C0.y_etichetta - 17 + C0.h_gettone };
    x += w + 8;
  }
  throw new Error(`fatto sconosciuto: ${id}`);
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { vista: "parola", frase: sc.frasi[0].id, temperatura: 1, finestra: sc.finestra.valori[0], nel_contesto: [], comandi: ["taglia"] };
  let lancio = 0;
  let tagliata = false;
  let barreViste = false;
  let generazioni = null;   // ultimo esito di genera (in scena)
  let risposta = null;      // ultima risposta in scena (finestra / cutoff)
  let inCorsa = false;
  let nota = "";
  let xManopola = 0;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  const segmenti = {};
  const segmentato = (chiave, titolo, voci, verticale) => {
    const g = h("div", { class: verticale ? "segmentato verticale" : "segmentato", role: "group", "aria-label": titolo }, ...voci.map((v) => h("button", { "data-v": String(v.valore), onclick: () => cambia({ [chiave]: v.valore }) }, v.testo)));
    segmenti[chiave] = { g, voci };
    zona[chiave] = h("div", {}, h("h4", {}, titolo), g);
  };
  zona.taglia = h("button", { class: "btn btn-primario ps-avvia", onclick: () => taglia() }, E.taglia);
  segmentato("frase", E.frase, sc.frasi.map((f) => ({ valore: f.id, testo: f.nome })), true);
  segmentato("temperatura", E.temperatura, sc.temperatura.valori.map((t) => ({ valore: t, testo: decimale(sc, t) })));
  zona.genera = h("button", { class: "btn btn-primario ps-avvia", onclick: () => generaCinque() }, E.genera);
  segmentato("finestra", E.finestra, sc.finestra.valori.map((v) => ({ valore: v, testo: String(v) })));
  const interruttori = {};
  zona.contesto = h("div", {}, h("h4", {}, E.fatti_oggi), ...sc.cutoff.fatti.map((f) => {
    const input = h("input", { type: "checkbox", "aria-label": `${E.metti}: ${f.breve}`, onchange: (e) => metti(f.id, e.target.checked) });
    interruttori[f.id] = input;
    return h("label", { class: "interruttore" }, h("span", {}, `${E.metti}: ${f.breve}`), input);
  }));
  zona.chiedi = h("button", { class: "btn btn-primario ps-avvia", onclick: () => chiedi() }, E.chiedi);
  comandi.append(h("h3", {}, E.titolo_comandi), zona.taglia, zona.frase, zona.temperatura, zona.genera, zona.finestra, zona.contesto, zona.chiedi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_parola });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { viste: {} };
  const rett = (r, attr) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, ...attr });
  const fisse = (g, vista) => { for (const e of geometriaEtichette(sc, kit, vista)) g.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: e.id === "modello" ? C("carta") : e.grassetto ? C("inchiostro") : C("tenue") }, e.testo)); };
  (function costruisci() {
    // vista «parola»
    const P = s_("g", {});
    P.append(rett(G.striscia, { fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }));
    V.gettoni = s_("g", {});
    V.buco = s_("g", {});
    V.contaToken = tx({ x: G.contatore.x, y: G.contatore.y, "text-anchor": "end", "font-size": PX.nome, "font-weight": 800, fill: C("dato", "testo") }, " ");
    V.barre = [0, 1, 2, 3, 4, 5].map((i) => {
      const y = yBarra(i);
      const et = tx({ x: G.barre.x_etichetta, y: y + 15, "font-size": PX.testo, fill: C("inchiostro") }, " ");
      const fondo = s_("rect", { x: G.barre.x, y, width: G.barre.w, height: G.barre.h, rx: 6, fill: C("neutro", "chiaro") });
      const pieno = s_("rect", { x: G.barre.x, y, width: G.barre.w, height: G.barre.h, rx: 6, fill: C("ragiona") });
      pieno.style.setProperty("transform-box", "fill-box");
      pieno.style.setProperty("transform-origin", "0% 50%");
      pieno.style.setProperty("transform", "scaleX(0)");
      const pct = tx({ x: G.barre.x_pct, y: y + 15, "font-size": PX.testo, "font-weight": 700, fill: C("ragiona", "testo") }, " ");
      P.append(et, fondo, pieno, pct);
      return { et, pieno, pct };
    });
    V.freccia = s_("path", { d: "M0,0 L10,-7 L10,7 Z", fill: C("azione", "testo"), opacity: 0 });
    R.posiziona(V.freccia, { x: G.barre.x_freccia, y: yBarra(0) + G.barre.h / 2 });
    V.gen = s_("g", {});
    V.diverse = tx({ x: G.gen.x + G.gen.w, y: G.gen.y_diverse, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("ragiona", "testo") }, " ");
    V.tempTitolo = tx({ x: G.temp.x_titolo, y: G.temp.y + 5, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, " ");
    const traccia = s_("line", { x1: G.temp.x0, x2: G.temp.x1, y1: G.temp.y, y2: G.temp.y, stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" });
    const tacche = sc.temperatura.valori.map((t) => s_("line", { x1: xTemp(sc, t), x2: xTemp(sc, t), y1: G.temp.y - 8, y2: G.temp.y + 8, stroke: C("tenue"), "stroke-width": 2 }));
    V.manopola = s_("circle", { cx: 0, cy: 0, r: 10, fill: C("azione"), stroke: C("carta"), "stroke-width": 3 });
    R.posiziona(V.manopola, { x: xTemp(sc, 1), y: G.temp.y });
    V.volante = s_("g", { opacity: 0 });
    V.volanteF = s_("rect", { x: 0, y: 0, width: 10, height: G.striscia.h_gettone, rx: 8, fill: C("ragiona", "chiaro"), stroke: C("ragiona"), "stroke-width": 2 });
    V.volanteT = tx({ x: 8, y: 19, "font-size": PX.testo, "font-weight": 700, fill: C("ragiona", "testo") }, " ");
    V.volante.append(V.volanteF, V.volanteT);
    const fP = s_("g", {}); fisse(fP, "parola");
    P.append(V.gettoni, V.buco, V.contaToken, V.freccia, V.gen, V.diverse, V.tempTitolo, traccia, ...tacche, V.manopola, fP, V.volante);
    V.viste.parola = P;
    // vista «finestra»
    const F = s_("g", {});
    F.append(rett(G.domanda, { fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }));
    F.append(tx({ x: G.domanda.x + 12, y: G.domanda.y + 20, "font-size": PX.testo, "font-weight": 700, fill: C("dato", "testo") }, kit.aCapoPx(sc.finestra.domanda, PX.testo, G.domanda.w - 24)));
    V.chiave = rett(G.chiave, { fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 });
    V.chiaveT = tx({ x: G.chiave.x + 10, y: G.chiave.y + 38, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(sc.finestra.chiave_breve, PX.testo, G.chiave.w - 20));
    V.statoF = s_("g", {});
    V.nastro = s_("g", {});
    V.ombra = s_("rect", { x: G.nastro.x0 - 2, y: G.nastro.y - 6, width: 0, height: G.nastro.h + 12, rx: 6, fill: C("neutro", "chiaro"), opacity: 0.8 });
    V.cornice = s_("rect", { x: G.nastro.x0, y: G.nastro.y - 8, width: G.nastro.x1 - G.nastro.x0 + 4, height: G.nastro.h + 16, rx: 8, fill: "none", stroke: C("agente"), "stroke-width": 3 });
    V.uso = tx({ x: G.nastro.x1, y: G.nastro.y_titolo, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, " ");
    V.fuoriT = tx({ x: G.nastro.x0, y: G.nastro.y_sotto, "font-size": PX.testo, "font-weight": 700, fill: C("neutro", "testo") }, " ");
    V.dentroT = tx({ x: G.nastro.x1, y: G.nastro.y_sotto, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, " ");
    V.modello = rett(G.modello, { fill: C("agente", "testo") });
    V.raggio = s_("line", { x1: 0, x2: 0, y1: G.nastro.y - 10, y2: G.nastro.y + G.nastro.h + 10, stroke: C("ragiona"), "stroke-width": 4, opacity: 0 });
    V.filo = s_("path", { d: `M${G.modello.x + G.modello.w / 2},${G.modello.y} L${G.modello.x + G.modello.w / 2},${G.nastro.y + G.nastro.h + 10}`, stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "4 5" });
    V.rispostaF = rett(G.risposta, { fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    V.rispostaT = s_("g", {});
    const fF = s_("g", {}); fisse(fF, "finestra");
    F.append(V.chiave, V.chiaveT, V.statoF, V.uso, V.nastro, V.ombra, V.cornice, V.fuoriT, V.dentroT, V.filo, V.modello, V.raggio, V.rispostaF, V.rispostaT, fF);
    V.viste.finestra = F;
    // vista «cutoff»
    const K = s_("g", {});
    K.append(rett(G.domanda, { fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }));
    K.append(tx({ x: G.domanda.x + 12, y: G.domanda.y + 20, "font-size": PX.testo, "font-weight": 700, fill: C("dato", "testo") }, kit.aCapoPx(sc.cutoff.domanda, PX.testo, G.domanda.w - 24)));
    const T0 = G.tempo;
    K.append(s_("line", { x1: T0.x0, x2: T0.x_cutoff, y1: T0.y, y2: T0.y, stroke: C("dato"), "stroke-width": 6, "stroke-linecap": "round" }),
      s_("line", { x1: T0.x_cutoff, x2: T0.x1, y1: T0.y, y2: T0.y, stroke: C("neutro"), "stroke-width": 6, "stroke-dasharray": "8 8" }),
      s_("circle", { cx: T0.x_cutoff, cy: T0.y, r: 9, fill: C("carta"), stroke: C("dato", "testo"), "stroke-width": 3 }),
      s_("circle", { cx: T0.x_oggi, cy: T0.y, r: 9, fill: C("azione"), stroke: C("carta"), "stroke-width": 3 }));
    K.append(rett(G.vecchio, { fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }),
      tx({ x: G.vecchio.x + 10, y: G.vecchio.y + 19, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(sc.cutoff.fatto_vecchio, PX.testo, G.vecchio.w - 20)));
    V.fatti = sc.cutoff.fatti.map((f, i) => {
      const r = { x: G.fatti.x, y: G.fatti.y0 + i * G.fatti.passo, w: G.fatti.w, h: G.fatti.h };
      const b = rett(r, { fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 });
      K.append(b, tx({ x: r.x + 10, y: r.y + 19, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(f.testo, PX.testo, G.fatti.w - 20)));
      return { r, b };
    });
    K.append(rett(G.contesto, { fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2, "stroke-dasharray": "6 5" }));
    V.nelContesto = s_("g", {});
    V.rispostaKF = rett(G.risposta_cutoff, { fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    V.rispostaKT = s_("g", {});
    const fK = s_("g", {}); fisse(fK, "cutoff");
    K.append(V.nelContesto, V.rispostaKF, V.rispostaKT, fK);
    V.viste.cutoff = K;
    cam.append(P, F, K);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function disegnaStriscia(taglio) {
    const d = dispostaStriscia(sc, kit, s.frase);
    V.gettoni.replaceChildren();
    V.gett = d.gettoni.map((g, i) => {
      const el = s_("g", {});
      const ruolo = `identita_${(i % 3) + 1}`;
      const f = s_("rect", { x: g.x0, y: g.y0, width: g.x1 - g.x0, height: G.striscia.h_gettone, rx: taglio ? 8 : 0, fill: taglio ? C(ruolo, "chiaro") : C("fondo"), stroke: taglio ? C(ruolo) : "none", "stroke-width": 1.5 });
      el.append(f, tx({ x: g.x0 + G.striscia.pad, y: g.y0 + 19, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, g.testo));
      if (!taglio) el.style.setProperty("transform", `translate(${g.xi - g.x0}px, 0px)`);
      V.gettoni.append(el);
      return { el, f, g, ruolo };
    });
    V.buco.replaceChildren(s_("rect", { x: d.buco.x0, y: d.buco.y0, width: d.buco.x1 - d.buco.x0, height: G.striscia.h_gettone, rx: 8, fill: "none", stroke: C("ragiona"), "stroke-width": 2, "stroke-dasharray": "5 4" }));
    V.buco.style.setProperty("opacity", taglio ? "1" : "0");
    V.posBuco = d.buco;
    return d;
  }
  function disegnaBarre(pieno) {
    const pr = probabilita(sc, s.frase, s.temperatura);
    pr.forEach((x, i) => {
      V.barre[i].et.textContent = x.parola;
      V.barre[i].pieno.style.setProperty("transform", `scaleX(${pieno ? x.p : 0})`);
      V.barre[i].pct.textContent = pieno ? percentuale(x.p) : " ";
    });
    return pr;
  }
  function disegnaGen(n) {
    V.gen.replaceChildren();
    if (!generazioni) { V.diverse.textContent = " "; return; }
    generazioni.parole.slice(0, n).forEach((p, k) => V.gen.append(chipGen(k, p)));
    const viste = new Set(generazioni.scelte.slice(0, n)).size;
    V.diverse.textContent = n ? plurale(T, "diverse", viste, { totale: n }) : " ";
  }
  function chipGen(k, parola) {
    const g = s_("g", {});
    g.append(s_("rect", { x: G.gen.x, y: yGen(k), width: G.gen.w, height: G.gen.h, rx: 10, fill: C("ragiona", "chiaro"), stroke: C("ragiona"), "stroke-width": 1.5 }),
      tx({ x: G.gen.x + 8, y: yGen(k) + 16, "font-size": PX.testo, "font-weight": 700, fill: C("ragiona", "testo") }, `${riempi(T.generazione_n, { n: k + 1 })} ${parola}`));
    return g;
  }
  function disegnaTemp() {
    V.tempTitolo.textContent = riempi(T.temperatura_valore, { t: decimale(sc, s.temperatura) });
    xManopola = xTemp(sc, s.temperatura);
    R.posiziona(V.manopola, { x: xManopola, y: G.temp.y });
  }
  function disegnaNastro() {
    const f = finestraContesto(sc, s);
    V.nastro.replaceChildren();
    const n = f.totale;
    const w = (G.nastro.x1 - G.nastro.x0) / n;
    V.segmenti = f.token.map((x, i) => {
      const r = s_("rect", { x: xNastro(n, i) + 0.6, y: G.nastro.y, width: Math.max(1, w - 1.2), height: G.nastro.h, rx: 2, fill: C(x.chiave ? "azione" : "dato") });
      V.nastro.append(r);
      return r;
    });
    V.uso.textContent = riempi(T.finestra_uso, { totale: f.totale, finestra: s.finestra });
    const xi = xNastro(n, f.inizio);
    for (const el of [V.ombra, V.cornice]) for (const k of ["x", "width"]) el.style.removeProperty(k);
    V.ombra.setAttribute("width", String(Math.max(0, xi - G.nastro.x0 + 2)));
    V.cornice.setAttribute("x", String(xi - 2));
    V.cornice.setAttribute("width", String(G.nastro.x1 - xi + 4));
    V.fuoriT.textContent = riempi(T.fuori_n, { n: f.fuori });
    V.dentroT.textContent = riempi(T.dentro_n, { n: Math.min(s.finestra, f.totale) });
    const fuori = f.stato !== "dentro";
    V.chiave.style.setProperty("fill", fuori ? C("neutro", "chiaro") : C("azione", "chiaro"));
    V.chiave.style.setProperty("stroke", fuori ? C("neutro") : C("azione"));
    V.statoF.replaceChildren(tx({ x: G.stato.x + 10, y: G.stato.y + 18, "font-size": PX.testo, "font-weight": 700, fill: C(f.stato === "dentro" ? "ok" : f.stato === "fuori" ? "errore" : "avviso", "testo") }, kit.aCapoPx(T[`chiave_${f.stato}`], PX.testo, G.stato.w - 20).slice(0, 3)));
    return f;
  }
  function scriviRisposta(fondo, gruppo, area, r) {
    gruppo.replaceChildren();
    const ruolo = !r ? "neutro" : r.tipo === "ok" ? "ok" : r.tipo === "avviso" ? "avviso" : "errore";
    fondo.style.setProperty("stroke", r ? C(ruolo) : C("linea"));
    fondo.style.setProperty("fill", r ? C(ruolo, "chiaro") : C("carta"));
    const testo = r ? r.breve : E.nessuna_risposta;
    gruppo.append(tx({ x: area.x + 12, y: area.y + 42, "font-size": PX.testo, "font-weight": r ? 700 : 500, fill: C(r ? ruolo : "tenue", "testo") }, kit.aCapoPx(testo, PX.testo, area.w - 48).slice(0, 2)));
  }
  function disegnaContesto() {
    V.nelContesto.replaceChildren();
    sc.cutoff.fatti.forEach((f, i) => {
      const dentro = s.nel_contesto.includes(f.id);
      V.fatti[i].b.style.setProperty("stroke-dasharray", dentro ? "6 5" : "none");
      if (dentro) V.nelContesto.append(chipFatto(f).g);
    });
  }
  function chipFatto(f) {
    const p = postoNelContesto(sc, kit, f.id);
    const g = s_("g", {});
    g.append(s_("rect", { x: p.x0, y: p.y0, width: p.x1 - p.x0, height: p.y1 - p.y0, rx: 12, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 }),
      tx({ x: p.x0 + 8, y: p.y0 + 17, "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, f.breve));
    return { g, p };
  }
  function aggiornaComandi() {
    const vis = new Set(s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    for (const [k, seg] of Object.entries(segmenti)) seg.g.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(seg.voci[i].valore === s[k])));
    for (const [id, inp] of Object.entries(interruttori)) inp.checked = s.nel_contesto.includes(id);
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    const testo = inCorsa ? E.in_corso : nota || E.in_attesa;
    const classe = risposta ? (risposta.tipo === "ok" ? "ok" : risposta.tipo === "avviso" ? "avviso" : "male") : "neutro";
    figli.push(h("div", { class: `esito-scheda ${inCorsa ? "neutro" : classe}`, "aria-live": "polite" }, h("div", {}, testo)));
    if (s.vista === "parola" && generazioni && !inCorsa) figli.push(h("h4", {}, E.generazioni), h("div", { class: "ps-elenco" }, ...generazioni.parole.map((p, k) => h("div", {}, `${k + 1}. ${fraseDi(sc, s.frase).testo} ${p}`))));
    if (risposta && !inCorsa && s.vista !== "cutoff") figli.push(h("h4", {}, E.risposta), h("div", { class: "ps-citazione" }, risposta.testo));
    figli.push(h("p", { class: "ps-nota" }, E.illustrativi));
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    inCorsa = false;
    for (const v of VISTE) V.viste[v].style.setProperty("display", v === s.vista ? "inline" : "none");
    S.svg.setAttribute("aria-label", E[`descrizione_${s.vista}`]);
    disegnaStriscia(tagliata);
    V.contaToken.textContent = tagliata ? riempi(T.conta_token, { n: tokenFrase(sc, s.frase).length }) : T.conta_token_attesa;
    disegnaBarre(barreViste);
    disegnaGen(generazioni ? sc.generazioni : 0);
    disegnaTemp();
    V.freccia.style.setProperty("opacity", "0");
    V.volante.style.setProperty("opacity", "0");
    disegnaNastro();
    V.raggio.style.setProperty("opacity", "0");
    scriviRisposta(V.rispostaF, V.rispostaT, G.risposta, s.vista === "finestra" ? risposta : null);
    disegnaContesto();
    scriviRisposta(V.rispostaKF, V.rispostaKT, G.risposta_cutoff, s.vista === "cutoff" ? risposta : null);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  async function taglia() {
    R.annulla();
    tagliata = false;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    const n = V.gett.length;
    for (let i = 0; i < n; i++) {
      const x = V.gett[i];
      const ok = await Promise.all([
        R.anima(x.el, [{ transform: `translate(${x.g.xi - x.g.x0}px, 0px)` }, { transform: "translate(0px, 0px)" }], { durata: sc.tempi.ms_taglio, curva: kit.CURVE.rimbalzo }),
        R.trasforma(x.f, { fill: C(x.ruolo, "chiaro"), stroke: C(x.ruolo) }, { durata: sc.tempi.ms_taglio }),
      ]);
      if (!ok.every(Boolean)) return false;
      x.f.setAttribute("rx", "8");
      V.contaToken.textContent = riempi(T.conta_token, { n: i + 1 });
    }
    tagliata = true;
    V.buco.style.setProperty("opacity", "1");
    if (!(await R.anima(V.buco, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
    await R.pulsa(V.contaToken, { scala: 1.15 });
    inCorsa = false;
    nota = riempi(T.nota_token, { frase: fraseDi(sc, s.frase).testo, n });
    disegnaDestra();
    return true;
  }
  async function cresconoBarre() {
    const pr = probabilita(sc, s.frase, s.temperatura);
    const ok = await Promise.all(pr.map((x, i) => R.trasforma(V.barre[i].pieno, { transform: `scaleX(${x.p})` }, { durata: sc.tempi.ms_barre, ritardo: i * 40 })));
    pr.forEach((x, i) => { V.barre[i].pct.textContent = percentuale(x.p); });
    barreViste = true;
    return ok.every(Boolean);
  }
  async function generaCinque() {
    R.annulla();
    if (!tagliata) { tagliata = true; }
    generazioni = null;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    if (!(await cresconoBarre())) return false;
    const gen = genera(sc, s, lancio);
    lancio += 1;
    generazioni = gen;
    V.gen.replaceChildren();
    V.freccia.style.setProperty("opacity", "1");
    for (let k = 0; k < gen.scelte.length; k++) {
      const scelta = gen.scelte[k];
      // la freccia scorre le barre e si ferma sul seguito pescato
      const giro = kit.tracciato([{ linea: [{ x: G.barre.x_freccia, y: yBarra(0) + G.barre.h / 2 }, { x: G.barre.x_freccia, y: yBarra(scelta) + G.barre.h / 2 }] }]);
      if (!(await R.viaggia(V.freccia, giro, { durata: sc.tempi.ms_estrazione * (0.6 + scelta * 0.15) }))) return false;
      R.pulsa(V.barre[scelta].pct, { scala: 1.25 });
      // il seguito vola nel buco della frase, poi nell'elenco
      const parola = gen.parole[k];
      const w = kit.larghezzaStimata(parola, PX.testo, { grassetto: true }) + 16;
      V.volanteF.setAttribute("width", String(w));
      V.volanteT.textContent = parola;
      const da = { x: G.barre.x, y: yBarra(scelta) - 4 };
      const buco = { x: V.posBuco.x0, y: V.posBuco.y0 };
      const lista = { x: G.gen.x, y: yGen(k) - 3 };
      V.volante.style.setProperty("opacity", "1");
      R.posiziona(V.volante, da);
      if (!(await R.viaggia(V.volante, kit.tracciato([{ cubica: [da, { x: da.x, y: da.y - 60 }, { x: buco.x, y: buco.y + 60 }, buco] }]), { durata: sc.tempi.ms_estrazione }))) return false;
      if (!(await R.attendi(sc.tempi.ms_estrazione * 0.6))) return false;
      if (!(await R.viaggia(V.volante, kit.tracciato([{ cubica: [buco, { x: buco.x + 80, y: buco.y + 40 }, { x: lista.x - 40, y: lista.y - 30 }, lista] }]), { durata: sc.tempi.ms_estrazione }))) return false;
      V.volante.style.setProperty("opacity", "0");
      disegnaGen(k + 1);
      R.pulsa(V.diverse, { scala: 1.1 });
      R.posiziona(V.freccia, { x: G.barre.x_freccia, y: yBarra(0) + G.barre.h / 2 });
    }
    V.freccia.style.setProperty("opacity", "0");
    inCorsa = false;
    nota = s.temperatura <= sc.temperatura.soglia_sempre_prima ? T.spiega_zero : riempi(T.spiega_parola, { temperatura: decimale(sc, s.temperatura), percentuale: Math.round(Math.max(...gen.probs.map((x) => x.p)) * 100) });
    disegnaDestra();
    return true;
  }
  async function nuovaTemperatura() {
    generazioni = null;
    disegnaGen(0);
    nota = "";
    disegnaDestra();
    const da = xManopola;
    xManopola = xTemp(sc, s.temperatura);
    const ok = await Promise.all([R.viaggia(V.manopola, kit.tracciato([{ linea: [{ x: da, y: G.temp.y }, { x: xManopola, y: G.temp.y }] }]), { durata: D.media }), cresconoBarre()]);
    V.tempTitolo.textContent = riempi(T.temperatura_valore, { t: decimale(sc, s.temperatura) });
    return ok.every(Boolean);
  }
  async function nuovaFinestra() {
    risposta = null;
    nota = "";
    const prima = { x: Number(V.cornice.getAttribute("x")), w: Number(V.cornice.getAttribute("width")), o: Number(V.ombra.getAttribute("width")) };
    const f = disegnaNastro();
    const dopo = { x: Number(V.cornice.getAttribute("x")), w: Number(V.cornice.getAttribute("width")), o: Number(V.ombra.getAttribute("width")) };
    scriviRisposta(V.rispostaF, V.rispostaT, G.risposta, null);
    disegnaDestra();
    // la cornice si stringe (o si allarga) e l'ombra dei token esclusi la segue
    const ok = await Promise.all([
      R.anima(V.cornice, [{ x: `${prima.x}px`, width: `${prima.w}px` }, { x: `${dopo.x}px`, width: `${dopo.w}px` }], { durata: D.lunga, curva: kit.CURVE.muove }),
      R.anima(V.ombra, [{ width: `${prima.o}px` }, { width: `${dopo.o}px` }], { durata: D.lunga, curva: kit.CURVE.muove }),
    ]);
    // corsa annullata da un altro comando: il nastro e' gia' stato ridisegnato, non si tocca
    if (!ok.every(Boolean)) return false;
    V.segmenti.forEach((r, i) => r.style.setProperty("opacity", f.token[i].dentro ? "1" : "0.35"));
    if (f.stato !== "dentro") return R.scuoti(V.chiave);
    return true;
  }
  async function chiedi() {
    R.annulla();
    risposta = null;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    if (s.vista === "finestra") {
      const f = finestraContesto(sc, s);
      V.segmenti.forEach((r, i) => r.style.setProperty("opacity", f.token[i].dentro ? "1" : "0.35"));
      const xi = xNastro(f.totale, f.inizio);
      V.raggio.style.setProperty("opacity", "1");
      R.posiziona(V.raggio, { x: xi, y: 0 });
      if (!(await R.pulsa(V.modello, { scala: 1.08 }))) return false;
      if (!(await R.viaggia(V.raggio, kit.tracciato([{ linea: [{ x: xi, y: 0 }, { x: G.nastro.x1, y: 0 }] }]), { durata: D.lunga * 1.5, curva: kit.CURVE.lineare }))) return false;
      V.raggio.style.setProperty("opacity", "0");
      risposta = f.risposta;
      scriviRisposta(V.rispostaF, V.rispostaT, G.risposta, risposta);
      const ok = await R.anima(V.rispostaT, [{ opacity: 0, transform: "translate(0px, 8px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media });
      // corsa annullata (un comando ha cambiato lo stato e ridisegnato): risposta e scena non sono piu' queste
      if (!ok) return false;
      if (risposta.tipo !== "ok") R.scuoti(V.rispostaF);
      nota = T[`chiave_${f.stato}`];
      inCorsa = false; disegnaDestra();
      return ok;
    }
    const k = conoscenza(sc, s);
    for (const c of V.nelContesto.children) R.pulsa(c, { scala: 1.06 });
    if (!(await R.attendi(D.media))) return false;
    risposta = k.risposta;
    scriviRisposta(V.rispostaKF, V.rispostaKT, G.risposta_cutoff, risposta);
    const ok = await R.anima(V.rispostaKT, [{ opacity: 0, transform: "translate(0px, 8px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media });
    if (!ok) return false;  // corsa annullata: come sopra
    if (risposta.tipo === "male") R.scuoti(V.rispostaKF);
    nota = risposta.testo;
    inCorsa = false; disegnaDestra();
    return ok;
  }
  async function metti(id, dentro) {
    R.annulla();
    const set = new Set(s.nel_contesto);
    if (dentro) set.add(id); else set.delete(id);
    s.nel_contesto = sc.cutoff.fatti.map((f) => f.id).filter((x) => set.has(x));
    risposta = null;
    nota = "";
    disegnaFermo();
    const f = sc.cutoff.fatti.find((x) => x.id === id);
    const i = sc.cutoff.fatti.indexOf(f);
    const c = chipFatto(f);
    const da = { x: V.fatti[i].r.x + 10 - c.p.x0, y: V.fatti[i].r.y + 10 - c.p.y0 };
    const tr = kit.tracciato([{ cubica: [da, { x: da.x, y: da.y + 40 }, { x: 0, y: -50 }, { x: 0, y: 0 }] }]);
    const esistente = [...V.nelContesto.children].find((g) => g.textContent === f.breve);
    if (dentro && esistente) {
      R.posiziona(esistente, tr.inizio);
      return R.viaggia(esistente, tr, { durata: D.viaggio });
    }
    if (!dentro) {
      V.nelContesto.append(c.g);
      const ok = await Promise.all([R.viaggia(c.g, kit.tracciato([{ cubica: [{ x: 0, y: 0 }, { x: 0, y: -50 }, { x: da.x, y: da.y + 40 }, da] }]), { durata: D.viaggio }), R.anima(c.g, [{ opacity: 1 }, { opacity: 0 }], { durata: D.viaggio })]);
      c.g.remove();
      return ok.every(Boolean);
    }
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    const prima = { ...s };
    Object.assign(s, diff);
    nota = "";
    if ("frase" in diff) { generazioni = null; barreViste = false; tagliata = !s.comandi.includes("taglia"); }
    if ("temperatura" in diff) { const t = s.temperatura; s.temperatura = prima.temperatura; disegnaFermo(); s.temperatura = t; return nuovaTemperatura(); }
    if ("finestra" in diff) { const f = s.finestra; s.finestra = prima.finestra; disegnaFermo(); s.finestra = f; return nuovaFinestra(); }
    disegnaFermo();
    if (s.comandi.includes("taglia")) return taglia();
    if (s.comandi.includes("genera")) return generaCinque();
    return Promise.resolve(true);
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    fraseDi(sc, nuovo.frase);
    if (!sc.temperatura.valori.includes(nuovo.temperatura)) throw new Error(`stato_animazione: temperatura fuori dalle scelte ${nuovo.temperatura}`);
    if (!sc.finestra.valori.includes(nuovo.finestra)) throw new Error(`stato_animazione: finestra fuori dalle scelte ${nuovo.finestra}`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const id of nuovo.nel_contesto) if (!sc.cutoff.fatti.some((f) => f.id === id)) throw new Error(`stato_animazione: fatto sconosciuto «${id}»`);
    R.annulla();
    Object.assign(s, nuovo, { nel_contesto: [...nuovo.nel_contesto], comandi: [...nuovo.comandi] });
    const q = quadroIniziale(sc, s);
    tagliata = q.tagliata;
    barreViste = false;
    generazioni = null;
    risposta = null;
    nota = "";
    lancio = 0;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, taglia, generaCinque, chiedi },
  };
}
