// Lezione interattiva "L'impronta e le tre cifre" (PO7.1, approfondimento A di O7; componente ricettario_firmato), con il
// kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Al centro ricetta.json dell'agente
// delle risposte: una riga per parte (istruzioni, modello, regolazioni, strumenti, casi di prova), il cerchio
// dell'impronta e le tre caselle del numero di versione. Una chiave o i dati dei clienti spinti nella ricetta tornano
// indietro; il nome generico cambia il modello di notte senza che il file cambi; una modifica apre l'impronta e ne fa
// scorrere i caratteri; si illumina la cifra che sale; la risposta al lead esce con numero e impronta. L'impronta e'
// calcolata davvero (SHA-256 della forma canonica). «Decidi tu»: una spiegazione per pressione, mai a tempo. La
// finestra 4 mostra sempre la legenda della scena. Tutti i testi visibili vengono dallo scenario.

const COMPONENTE = "ricettario_firmato";
const PASSI = ["ricetta", "alias", "impronta", "versione", "decidi"];
const CIFRE = ["maggiore", "minore", "correzione"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 24, mono: 14 };

const STILE = `
.lz-${COMPONENTE} .rf-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .rf-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .rf-nota { font-size: 13px; color: var(--ka-tenue); margin: 2px 0 6px; }
.lz-${COMPONENTE} .rf-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .rf-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .rf-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .rf-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .rf-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .rf-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .rf-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .rf-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 5px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .rf-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .rf-caso.sbagliato, .lz-${COMPONENTE} .rf-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .rf-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .rf-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .rf-voce { margin: 3px 0; }
.lz-${COMPONENTE} .rf-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .rf-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-1); background: var(--ka-identita-1-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
/** SHA-256 (FIPS 180-4) di un testo in UTF-8, in esadecimale: puro e deterministico, nessuna libreria. */
export function sha256(testo) {
  const byte = Array.from(new TextEncoder().encode(String(testo)));
  const bit = byte.length * 8;
  byte.push(0x80);
  while (byte.length % 64 !== 56) byte.push(0);
  for (let i = 7; i >= 0; i--) byte.push(Math.floor(bit / 2 ** (8 * i)) & 0xff);
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const w = new Array(64);
  for (let o = 0; o < byte.length; o += 64) {
    for (let t = 0; t < 16; t++) w[t] = (byte[o + 4 * t] << 24) | (byte[o + 4 * t + 1] << 16) | (byte[o + 4 * t + 2] << 8) | byte[o + 4 * t + 3];
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}

/** Forma canonica: JSON con le chiavi in ordine alfabetico a ogni livello, senza spazi; il campo escluso resta fuori. */
export function formaCanonica(oggetto, escluso) {
  const ordina = (x) => {
    if (Array.isArray(x)) return x.map(ordina);
    if (x && typeof x === "object") return Object.fromEntries(Object.keys(x).filter((k) => k !== escluso).sort().map((k) => [k, ordina(x[k])]));
    return x;
  };
  return JSON.stringify(ordina(oggetto));
}

/** La ricetta dopo una modifica dello scenario (null = ricetta di partenza). */
export function ricettaCon(sc, idModifica) {
  const r = JSON.parse(JSON.stringify(sc.ricetta));
  if (!idModifica) return r;
  const m = modifica(sc, idModifica);
  const a = m.applica;
  if (a.campo === "istruzioni") r.istruzioni = a.testo;
  else if (a.campo === "temperatura") r.temperatura = a.valore;
  else if (a.campo === "strumenti") r.strumenti = [...r.strumenti, a.aggiungi];
  else throw new Error(`modifica con campo sconosciuto: ${a.campo}`);
  return r;
}
export function modifica(sc, id) {
  const m = sc.modifiche.find((x) => x.id === id);
  if (!m) throw new Error(`modifica sconosciuta: ${id}`);
  return m;
}
/** Impronta della ricetta: SHA-256 della forma canonica (senza il campo dell'impronta stessa). */
export function impronta(sc, ricetta) {
  return sha256(formaCanonica(ricetta, sc.campo_impronta));
}
export const breveImpronta = (sc, hex) => hex.slice(0, sc.caratteri_impronta);

/** Versione dopo la modifica: sale la cifra indicata, quelle a destra tornano a 0. */
export function sali(versione, cifra) {
  const p = String(versione).split(".").map(Number);
  if (p.length !== 3 || p.some((x) => !Number.isInteger(x) || x < 0)) throw new Error(`versione non valida: ${versione}`);
  const i = CIFRE.indexOf(cifra);
  if (i < 0) throw new Error(`cifra sconosciuta: ${cifra}`);
  p[i] += 1;
  for (let j = i + 1; j < 3; j++) p[j] = 0;
  return p.join(".");
}

/** Valori dei barattoli (testo breve sotto l'etichetta) per una ricetta e un modello mostrato. */
export function valoriBarattoli(sc, ricetta, nomeModello) {
  const T = sc.testi;
  return {
    istruzioni: riempi(T.val_istruzioni, { n: [...ricetta.istruzioni].length }),
    modello: nomeModello || ricetta.modello,
    parametri: riempi(T.val_parametri, { t: ricetta.temperatura, m: ricetta.max_token }),
    strumenti: ricetta.strumenti.length === 1 ? T.val_strumenti_1 : riempi(T.val_strumenti, { n: ricetta.strumenti.length }),
    valutazione: riempi(T.val_valutazione, { n: sc.casi_valutazione }),
  };
}

/** Esito di un gesto: tipo, classe (ok/avviso/male) e testo breve/lungo dallo scenario. */
export function esito(sc, s, gesto) {
  const T = sc.testi;
  if (gesto === "chiave" || gesto === "dati") return { tipo: `fuori_${gesto}`, classe: "male", breve: T[`breve_fuori_${gesto}`], testo: T[`esito_fuori_${gesto}`] };
  if (gesto === "notte") {
    const alias = s.modello === "alias";
    return { tipo: alias ? "invisibile" : "stabile", classe: alias ? "male" : "ok", breve: T[alias ? "breve_invisibile" : "breve_stabile"], testo: T[alias ? "esito_invisibile" : "esito_stabile"] };
  }
  if (gesto === "partenza") return { tipo: "partenza", classe: "ok", breve: T.breve_partenza, testo: T.esito_partenza };
  if (gesto === "segui") {
    const r = ricettaCon(sc, s.modifica);
    const v = s.modifica && modifica(sc, s.modifica).cifra ? sali(sc.ricetta.versione, modifica(sc, s.modifica).cifra) : sc.ricetta.versione;
    const valori = { versione: v, impronta: breveImpronta(sc, impronta(sc, r)) };
    return { tipo: "segui", classe: "ok", breve: riempi(T.breve_segui, valori), testo: riempi(T.esito_segui, valori) };
  }
  if (gesto === "modifica") {
    const m = modifica(sc, s.modifica);
    if (s.passo === "versione") {
      const valori = { cifra: sc.etichette[`cifra_${m.cifra}`], versione: sali(sc.ricetta.versione, m.cifra), perche: m.perche };
      return { tipo: `cifra_${m.cifra}`, classe: "ok", breve: riempi(T.breve_cifra, valori), testo: riempi(T.esito_cifra, valori) };
    }
    const valori = { impronta: breveImpronta(sc, impronta(sc, ricettaCon(sc, m.id))) };
    return { tipo: "impronta_nuova", classe: "avviso", breve: riempi(T.breve_impronta, valori), testo: riempi(T.esito_impronta, valori) };
  }
  throw new Error(`gesto sconosciuto: ${gesto}`);
}

/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const e = !scelta ? "vuoto" : scelta === c.cifra ? "giusto" : "sbagliato";
    return { id: c.id, esito: e, testo: riempi(T[`ver_${e}`], { n: i + 1, cifra: sc.etichette[`cifra_${c.cifra}`], spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

/** Una sola composizione 600x440: regge tutte le zone misurate della colonna ② (611x424 .. 804x644) a >= 13 px. */
export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    crm: { x: 8, y: 36, w: 120, h: 164 },
    lead: { x: 14, y: 70, w: 108, h: 46 },
    fuori: { x: 8, y: 208, w: 120, h: 156 },
    chip_fuori: { x: 14, w: 108, h: 30, y0: 268, passo: 40 },
    carta: { x: 136, y: 36, w: 308, h: 328 },
    vasi: { y0: 70, passo: 44, h: 38, icona_x: 148, etichetta_x: 182, valore_x: 300 },
    sigillo: { cx: 162, cy: 326, r: 16, testo_x: 186, y_etichetta: 318, y_hex: 344 },
    versione: { x: 300, y_etichetta: 316, y: 322, w: 32, h: 34, passo: 44 },
    fornitore: { x: 452, y: 36, w: 140, h: 82 },
    risposta: { x: 452, y: 128, w: 140, h: 236 },
    banda: { x: 8, y: 374, w: 584, h: 58 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }

/** Spazi dei testi dinamici: le prove controllano che ogni testo dello scenario ci stia. */
export function limiti() {
  return {
    risposta: { max: F.risposta.w - 20, righe: 4, px: PX.testo },
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    valore: { max: F.carta.x + F.carta.w - 10 - F.vasi.valore_x, px: PX.mono },
    hex: { max: F.versione.x - 8 - F.sigillo.testo_x, px: PX.mono },
    etichetta_fornitore: { max: F.fornitore.w - 24, righe: 2, px: PX.testo },
    targhetta: { max: F.risposta.w - 28, px: PX.mono },
  };
}
const centroVaso = (i) => F.vasi.y0 + i * F.vasi.passo + F.vasi.h / 2;
export function riquadroVaso(i) { return { x: F.carta.x + 8, y: F.vasi.y0 + i * F.vasi.passo, w: F.carta.w - 16, h: F.vasi.h }; }
export function riquadroChipFuori(k) { return { x: F.chip_fuori.x, y: F.chip_fuori.y0 + k * F.chip_fuori.passo, w: F.chip_fuori.w, h: F.chip_fuori.h }; }
export function riquadroCifra(i) { return { x: F.versione.x + i * F.versione.passo, y: F.versione.y, w: F.versione.w, h: F.versione.h }; }
export function riquadroTarghetta() { return { x: F.risposta.x + 8, y: F.risposta.y + F.risposta.h - 60, w: F.risposta.w - 16, h: 52 }; }

/** Tracciati (segmenti per kit.tracciato): richiesta del lead, chip respinto, aggiornamento del fornitore. */
export function tracciati() {
  const y = centroVaso(2);
  const lead = [
    { cubica: [{ x: F.lead.x + F.lead.w, y: F.lead.y + 23 }, { x: 132, y: F.lead.y + 23 }, { x: 120, y }, { x: F.carta.x + 4, y }] },
    { linea: [{ x: F.carta.x + 4, y }, { x: F.carta.x + F.carta.w - 4, y }] },
    { cubica: [{ x: F.carta.x + F.carta.w - 4, y }, { x: 452, y }, { x: 446, y: F.risposta.y + 60 }, { x: F.risposta.x + 18, y: F.risposta.y + 60 }] },
  ];
  const fuori = (k) => {
    const c = riquadroChipFuori(k);
    const da = { x: c.x + c.w - 6, y: c.y + c.h / 2 };
    const a = { x: F.carta.x + 2, y: centroVaso(3) + 6 + k * 14 };
    return [{ cubica: [da, { x: da.x + 18, y: da.y }, { x: a.x - 18, y: a.y }, a] }];
  };
  const da = { x: F.fornitore.x + 10, y: F.fornitore.y + F.fornitore.h - 8 };
  const a = { x: F.carta.x + F.carta.w - 8, y: centroVaso(1) };
  const aggiornamento = [{ cubica: [da, { x: da.x - 6, y: da.y + 18 }, { x: a.x + 18, y: a.y }, a] }];
  return { lead, fuori, aggiornamento };
}

/** Etichette fisse con coordinate e px, per il disegno e per le prove dei bordi (testi a capo entro il riquadro). */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: 10, y: 24, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  out.push({ id: "crm", x: F.crm.x + 10, y: F.crm.y + 22, anchor: "start", testo: E.crm, px: PX.nome, grassetto: true, riquadro: box(F.crm) });
  out.push({ id: "lead_nome", x: F.lead.x + 7, y: F.lead.y + 19, anchor: "start", testo: E.lead_nome, px: PX.testo, grassetto: true, riquadro: box(F.lead) });
  out.push({ id: "lead_azienda", x: F.lead.x + 7, y: F.lead.y + 37, anchor: "start", testo: E.lead_azienda, px: PX.testo, riquadro: box(F.lead) });
  kit.aCapoPx(E.fuori, PX.nome, F.fuori.w - 20, { grassetto: true }).forEach((r, k) => out.push({ id: `fuori_${k}`, x: F.fuori.x + 10, y: F.fuori.y + 22 + k * 19, anchor: "start", testo: r, px: PX.nome, grassetto: true, riquadro: box(F.fuori) }));
  ["chiave", "dati"].forEach((g, k) => { const c = riquadroChipFuori(k); out.push({ id: `chip_${g}`, x: c.x + 8, y: c.y + 20, anchor: "start", testo: E[`chip_${g}`], px: PX.testo, grassetto: true, riquadro: box(c) }); });
  out.push({ id: "carta", x: F.carta.x + 12, y: F.carta.y + 22, anchor: "start", testo: E.carta, px: PX.nome, grassetto: true, mono: false, riquadro: box(F.carta) });
  sc.barattoli.forEach((b, i) => {
    const r = riquadroVaso(i);
    out.push({ id: `vaso_${b.id}`, x: F.vasi.etichetta_x, y: r.y + 24, anchor: "start", testo: b.nome, px: PX.nome, grassetto: true, riquadro: box(r) });
  });
  out.push({ id: "sigillo", x: F.sigillo.testo_x, y: F.sigillo.y_etichetta, anchor: "start", testo: E.sigillo, px: PX.testo, riquadro: box(F.carta) });
  out.push({ id: "versione", x: F.versione.x, y: F.versione.y_etichetta - 2, anchor: "start", testo: E.versione, px: PX.testo, riquadro: box(F.carta) });
  out.push({ id: "fornitore", x: F.fornitore.x + 10, y: F.fornitore.y + 22, anchor: "start", testo: E.fornitore, px: PX.nome, grassetto: true, riquadro: box(F.fornitore) });
  kit.aCapoPx(E.fornitore_sotto, PX.testo, limiti().etichetta_fornitore.max).forEach((r, k) => out.push({ id: `fornitore_sotto_${k}`, x: F.fornitore.x + 10, y: F.fornitore.y + 44 + k * 18, anchor: "start", testo: r, px: PX.testo, riquadro: box(F.fornitore) }));
  out.push({ id: "risposta", x: F.risposta.x + 10, y: F.risposta.y + 22, anchor: "start", testo: E.risposta, px: PX.nome, grassetto: true, riquadro: box(F.risposta) });
  return out;
}
/** Riquadro (x0, y0, x1, y1) stimato di un'etichetta della geometria. */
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
  for (const b of sc.barattoli) C(b.colore); // colore dello scenario: deve essere un ruolo della palette

  const s = { passo: "ricetta", modello: "esatto", modifica: null, scelte: {}, verificato: false };
  let diario = [];
  let ultimo = null;
  let mostrata = { hex: impronta(sc, sc.ricetta), versione: sc.ricetta.versione };
  let primo = null;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' mostrate, una per ogni comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non rimette a posto lo stato
  let salvaDecidi = null; // stato dello studente mentre il «Decidi tu» mostra una situazione (torna com'era alla fine)

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const gRicetta = h("div", { class: "rf-gruppo" }, btn(E.cmd_chiave, () => spingiFuori("chiave")), btn(E.cmd_dati, () => spingiFuori("dati")), h("p", { class: "rf-nota" }, E.cmd_apri));
  const segModello = h("div", { class: "segmentato", role: "group", "aria-label": E.cmd_modello },
    ...["alias", "esatto"].map((v) => h("button", { "data-v": v, onclick: () => { s.modello = v; disegnaFermo(); } }, v === "alias" ? sc.modello_alias : sc.ricetta.modello)));
  const gAlias = h("div", { class: "rf-gruppo" }, h("h4", {}, E.cmd_modello), segModello, btn(E.cmd_notte, () => notte(), true));
  const btnModifiche = {};
  const gruppoModifiche = (ids) => ids.map((id) => { const b = btn(modifica(sc, id).nome, () => applicaModifica(id)); (btnModifiche[id] ||= []).push(b); return b; });
  const gImpronta = h("div", { class: "rf-gruppo" }, ...gruppoModifiche(sc.modifiche_impronta), btn(E.cmd_partenza, () => applicaModifica(null)));
  const gVersione = h("div", { class: "rf-gruppo" }, ...gruppoModifiche(sc.modifiche_versione), btn(E.cmd_segui, () => segui(), true));
  const tendine = {};
  const gDecidi = h("div", { class: "rf-gruppo" });
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...CIFRE.map((x) => h("option", { value: x }, E[`cifra_${x}`])));
    tendine[c.id] = sel;
    gDecidi.append(h("label", { class: "rf-scelta" }, h("span", {}, riempi(T.caso, { n: i + 1, testo: c.testo })), sel));
  });
  const btnControlla = btn(E.controlla, () => controlla(), true);
  gDecidi.append(btnControlla);
  const gruppi = { ricetta: gRicetta, alias: gAlias, impronta: gImpronta, versione: gVersione, decidi: gDecidi };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const etich = (id, extra = {}) => geo.filter((e) => new RegExp(`^${id}(_\\d+)?$`).test(e.id)).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo));
  const V = {};
  V.titolo = s_("g", {}, ...etich("titolo", { fill: C("tenue") }));
  // CRM (contesto, sbiadito) e lead
  V.crm = s_("g", {}, s_("rect", { x: F.crm.x, y: F.crm.y, width: F.crm.w, height: F.crm.h, rx: 14, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 }), ...etich("crm", { fill: C("dato", "testo") }));
  V.lead = s_("g", {}, s_("rect", { x: F.lead.x, y: F.lead.y, width: F.lead.w, height: F.lead.h, rx: 10, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 1.5 }), ...etich("lead_nome"), ...etich("lead_azienda", { fill: C("tenue") }));
  for (let k = 0; k < 3; k++) V.crm.append(s_("rect", { x: F.lead.x, y: F.lead.y + 56 + k * 22, width: F.lead.w - k * 18, height: 12, rx: 6, fill: C("neutro", "chiaro") }));
  V.crm.append(V.lead);
  // fuori dalla ricetta
  V.fuori = s_("g", {}, s_("rect", { x: F.fuori.x, y: F.fuori.y, width: F.fuori.w, height: F.fuori.h, rx: 14, fill: C("fondo"), stroke: C("neutro"), "stroke-width": 2, "stroke-dasharray": "6 5" }), ...etich("fuori", { fill: C("tenue") }));
  V.chip = {};
  V.binari = s_("g", {});
  ["chiave", "dati"].forEach((g, k) => {
    const c = riquadroChipFuori(k);
    const tr = kit.tracciato(tracciati().fuori(k));
    V.binari.append(s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "4 5" }));
    const fondo = s_("rect", { x: 0, y: 0, width: c.w, height: c.h, rx: 9, fill: C("carta"), stroke: C("avviso"), "stroke-width": 2 });
    const t = tx({ x: 8, y: 20, "font-size": PX.testo, "font-weight": 800, fill: C("avviso", "testo") }, E[`chip_${g}`]);
    const gr = s_("g", {}, fondo, t);
    R.posiziona(gr, { x: c.x, y: c.y });
    V.chip[g] = { g: gr, fondo, t, c, tr };
    V.fuori.append(gr);
  });
  // la ricetta
  V.carta = s_("rect", { x: F.carta.x, y: F.carta.y, width: F.carta.w, height: F.carta.h, rx: 16, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
  V.gCarta = s_("g", {}, V.carta, ...etich("carta", { fill: C("agente", "testo") }));
  V.vasi = {};
  sc.barattoli.forEach((b, i) => {
    const r = riquadroVaso(i);
    const g = s_("g", {});
    const bordo = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C(b.colore, "chiaro"), stroke: C(b.colore), "stroke-width": 1.5 });
    const ix = F.vasi.icona_x + 2;
    const corpo = s_("rect", { x: ix, y: r.y + 9, width: 22, height: 24, rx: 5, fill: C(b.colore) });
    const coperchio = s_("rect", { x: ix - 2, y: r.y + 5, width: 26, height: 6, rx: 3, fill: C(b.colore, "testo") });
    const nome = tx({ x: F.vasi.etichetta_x, y: r.y + 24, "font-size": PX.nome, "font-weight": 800, fill: C(b.colore, "testo") }, b.nome);
    const valore = tx({ class: "ka-mono", x: F.vasi.valore_x, y: r.y + 24, "font-size": PX.mono, fill: C("inchiostro") }, " ");
    g.append(bordo, corpo, coperchio, nome, valore);
    R.cliccabile(g, riempi(E.apri_vaso, { nome: b.nome }), () => apriVaso(b, i));
    V.vasi[b.id] = { g, bordo, corpo, coperchio, valore, r };
    V.gCarta.append(g);
  });
  // sigillo e versione
  const sg = F.sigillo;
  V.metaSx = s_("path", { d: `M${sg.cx},${sg.cy - sg.r} A${sg.r},${sg.r} 0 0 0 ${sg.cx},${sg.cy + sg.r} Z`, fill: C("ok") });
  V.metaDx = s_("path", { d: `M${sg.cx},${sg.cy - sg.r} A${sg.r},${sg.r} 0 0 1 ${sg.cx},${sg.cy + sg.r} Z`, fill: C("ok") });
  V.hex = tx({ class: "ka-mono", x: sg.testo_x, y: sg.y_hex, "font-size": PX.mono, "font-weight": 700, fill: C("ok", "testo") }, " ");
  V.gSigillo = s_("g", {}, V.metaSx, V.metaDx, ...etich("sigillo", { fill: C("tenue") }), V.hex);
  V.cifre = CIFRE.map((_, i) => {
    const r = riquadroCifra(i);
    const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 });
    const n = tx({ x: r.x + r.w / 2, y: r.y + 26, "text-anchor": "middle", "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
    return { fondo, n, r };
  });
  V.gVersione = s_("g", {}, ...etich("versione", { fill: C("tenue") }), ...V.cifre.flatMap((c) => [c.fondo, c.n]),
    ...[0, 1].map((i) => s_("circle", { cx: riquadroCifra(i).x + F.versione.w + 6, cy: F.versione.y + F.versione.h - 6, r: 2.5, fill: C("inchiostro") })));
  V.gCarta.append(V.gSigillo, V.gVersione);
  // fornitore e cavo dell'aggiornamento
  const trAgg = kit.tracciato(tracciati().aggiornamento);
  V.cavoAgg = s_("path", { d: trAgg.d, fill: "none", stroke: C("linea"), "stroke-width": 2.5, "stroke-dasharray": "5 5" });
  V.fornitore = s_("g", {}, s_("rect", { x: F.fornitore.x, y: F.fornitore.y, width: F.fornitore.w, height: F.fornitore.h, rx: 14, fill: C("carta"), stroke: C("neutro"), "stroke-width": 2 }), ...etich("fornitore", { fill: C("neutro", "testo") }), ...etich("fornitore_sotto", { fill: C("tenue") }));
  // risposta al lead
  V.risposta = s_("g", {}, s_("rect", { x: F.risposta.x, y: F.risposta.y, width: F.risposta.w, height: F.risposta.h, rx: 14, fill: C("carta"), stroke: C("ok"), "stroke-width": 2 }), ...etich("risposta", { fill: C("ok", "testo") }));
  V.testoRisposta = s_("g", {});
  const tg = riquadroTarghetta();
  V.targhetta = s_("g", { opacity: 0 }, s_("rect", { x: tg.x, y: tg.y, width: tg.w, height: tg.h, rx: 8, fill: C("agente", "testo") }));
  V.targhettaTesto = s_("g", {});
  V.targhetta.append(V.targhettaTesto);
  V.risposta.append(V.testoRisposta, V.targhetta);
  // banda dell'esito, gettone viaggiatore
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.gettone = s_("g", { opacity: 0 }, s_("rect", { x: -12, y: -9, width: 24, height: 18, rx: 4, fill: C("dato", "testo"), stroke: C("carta"), "stroke-width": 2 }), s_("path", { d: "M-8,-4 L0,2 L8,-4", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
  V.pacchetto = s_("g", { opacity: 0 }, s_("circle", { r: 9, fill: C("avviso"), stroke: C("carta"), "stroke-width": 2 }));
  const trLead = kit.tracciato(tracciati().lead);
  R.posiziona(V.gettone, trLead.inizio); // nasce gia' al suo posto, mai in 0,0
  R.posiziona(V.pacchetto, trAgg.inizio);
  V.gBanda = s_("g", {}, V.bandaFondo, V.bandaTesto);
  cam.append(V.titolo, V.crm, V.fuori, V.binari, V.cavoAgg, V.gCarta, V.fornitore, V.risposta, V.gBanda, V.pacchetto, V.gettone);
  const blocchi = { crm: V.crm, fuori: V.fuori, carta: V.gCarta, fornitore: V.fornitore, risposta: V.risposta, binari: V.binari, cavo: V.cavoAgg };
  const FUOCO = {
    ricetta: ["crm", "fuori", "carta", "binari"],
    alias: ["carta", "fornitore", "cavo", "risposta", "crm"],
    impronta: ["carta"],
    versione: ["carta", "crm", "risposta"],
    decidi: ["carta"],
  };

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato (senza movimento)
  const nomeModelloMostrato = () => (s.modello === "alias" ? sc.modello_alias : sc.ricetta.modello);
  // la ricetta che la scena mostra: modifica del passo e, nel passo dell'alias, il nome scelto per il modello
  function ricettaMostrata() {
    const r = ricettaCon(sc, s.passo === "impronta" || s.passo === "versione" ? s.modifica : null);
    if (s.passo === "alias") r.modello = nomeModelloMostrato();
    return r;
  }
  function scriviVasi(ricetta) {
    const val = valoriBarattoli(sc, ricetta, nomeModelloMostrato());
    for (const b of sc.barattoli) V.vasi[b.id].valore.textContent = val[b.id];
  }
  function scriviHex(hex, ruolo = "ok") {
    V.hex.textContent = breveImpronta(sc, hex);
    V.hex.style.setProperty("fill", C(ruolo, "testo"));
    for (const m of [V.metaSx, V.metaDx]) m.style.setProperty("fill", C(ruolo));
  }
  function scriviVersione(v) {
    v.split(".").forEach((x, i) => { V.cifre[i].n.textContent = x; V.cifre[i].fondo.style.setProperty("fill", C("fondo")); V.cifre[i].fondo.style.setProperty("stroke", C("linea")); });
  }
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", classe && classe !== "neutro" ? C(ruolo === "tenue" ? "linea" : ruolo) : C("linea"));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max, { grassetto: true }).slice(0, L.righe);
    const y0 = F.banda.y + (righe.length === 1 ? 35 : 25);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: y0, "font-size": L.px, "font-weight": 700, fill: C(ruolo, "testo") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviRisposta(testo, versione, hex) {
    const L = limiti().risposta;
    V.testoRisposta.replaceChildren();
    if (testo) V.testoRisposta.append(tx({ x: F.risposta.x + 10, y: F.risposta.y + 48, "font-size": L.px, fill: C("inchiostro") }, kit.aCapoPx(testo, L.px, L.max).slice(0, L.righe)));
    V.targhettaTesto.replaceChildren();
    if (versione) {
      const t = riquadroTarghetta();
      V.targhettaTesto.append(tx({ class: "ka-mono", x: t.x + 8, y: t.y + 21, "font-size": PX.mono, "font-weight": 700, fill: C("carta") }, `v${versione}`),
        tx({ class: "ka-mono", x: t.x + 8, y: t.y + 41, "font-size": PX.mono, fill: C("carta") }, breveImpronta(sc, hex).slice(0, 8)));
      V.targhetta.style.setProperty("opacity", "1");
    } else V.targhetta.style.setProperty("opacity", "0");
  }
  function fuoco(passo) {
    const sì = new Set(FUOCO[passo]);
    for (const [k, el] of Object.entries(blocchi)) el.style.setProperty("opacity", sì.has(k) ? "1" : String(kit.SCENA.sbiadito));
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "rf-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "rf-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        const tutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!tutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, tutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        v.righe.slice(0, rivelati).forEach((r) => figli.push(h("div", { class: `rf-caso ${r.esito}` }, r.testo)));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E[`attesa_${s.passo}`])));
      figli.push(h("h4", {}, E.diario), h("div", { class: "rf-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.breve)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(schedaLegenda(), h("div", { class: "rf-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    segModello.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.modello)));
    for (const [id, bs] of Object.entries(btnModifiche)) bs.forEach((b) => b.setAttribute("aria-pressed", String(s.modifica === id)));
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }
  function disegnaFermo() {
    R.annulla();
    if (primo) { primo.g.remove(); primo = null; }
    cam.style.removeProperty("transform");
    const r = ricettaMostrata();
    scriviVasi(r);
    const hex = impronta(sc, r);
    const v = s.passo === "versione" && s.modifica ? sali(sc.ricetta.versione, modifica(sc, s.modifica).cifra) : sc.ricetta.versione;
    mostrata = { hex, versione: v };
    scriviHex(hex);
    scriviVersione(v);
    for (const g of ["chiave", "dati"]) { const c = V.chip[g]; R.posiziona(c.g, { x: c.c.x, y: c.c.y }); c.fondo.style.setProperty("stroke", C("avviso")); }
    for (const b of sc.barattoli) { V.vasi[b.id].corpo.style.setProperty("fill", C(b.colore)); V.vasi[b.id].corpo.style.removeProperty("translate"); }
    V.gettone.setAttribute("opacity", "0");
    V.pacchetto.setAttribute("opacity", "0");
    V.carta.style.setProperty("stroke", C("agente"));
    S.svg.firstChild.style.setProperty("fill", C("fondo"));
    scriviRisposta(s.passo === "alias" ? sc.risposte.base : null, null, null);
    scriviBanda(E[`banda_${s.passo}`], "neutro");
    fuoco(s.passo);
    aggiornaComandi();
    disegnaDestra();
  }
  function annota(e) {
    ultimo = e;
    diario = [{ breve: e.breve, classe: e.classe }, ...diario].slice(0, 5);
    scriviBanda(e.breve, e.classe);
    disegnaDestra();
  }

  // ------------------------------------------------ gesti animati
  async function spingiFuori(g) {
    disegnaFermo();
    const c = V.chip[g];
    if (!(await R.pulsa(c.g, { scala: 1.06 }))) return;
    const tr = c.tr;
    const parti = { x: c.c.x, y: c.c.y };
    // il chip viaggia sul binario fino al bordo della ricetta, urta, diventa rosso e torna al suo posto
    const ok = await R.anima(c.g, kit.fotogrammiViaggio(tr, 0, 1).map((f) => ({ transform: f.transform.replace(/translate\(([-\d.]+)px, ([-\d.]+)px\)/, (_, x, y) => `translate(${Number(x) - c.c.w + 6}px, ${Number(y) - c.c.h / 2}px)`) })), { durata: D.viaggio, curva: kit.CURVE.muove });
    if (!ok) return;
    c.fondo.style.setProperty("stroke", C("errore"));
    V.carta.style.setProperty("stroke", C("errore"));
    await Promise.all([R.scuoti(V.gCarta, { ampiezza: 5 }), R.trasforma(c.fondo, { fill: C("errore", "chiaro") }, { durata: D.breve })]);
    if (!(await R.anima(c.g, [{ transform: `translate(${parti.x}px, ${parti.y}px)` }], { durata: D.viaggio * 0.8, curva: kit.CURVE.muove }))) return;
    V.carta.style.setProperty("stroke", C("agente"));
    annota(esito(sc, s, g));
  }
  async function notte() {
    disegnaFermo();
    const prima = sc.risposte.base;
    scriviRisposta(prima, null, null);
    const fondoScena = S.svg.firstChild;
    if (!(await R.trasforma(fondoScena, { fill: C("neutro", "chiaro") }, { durata: D.lunga }))) return;
    if (!(await R.pulsa(V.fornitore, { scala: 1.05 }))) return;
    const vaso = V.vasi.modello;
    V.pacchetto.setAttribute("opacity", "1");
    const trAggT = kit.tracciato(tracciati().aggiornamento);
    if (s.modello === "alias") {
      if (!(await R.viaggia(V.pacchetto, trAggT))) return;
      V.pacchetto.setAttribute("opacity", "0");
      // il contenuto del barattolo cambia, la scritta e l'impronta no
      if (!(await R.trasforma(vaso.corpo, { fill: C("avviso") }, { durata: D.lunga }))) return;
      await R.pulsa(V.gSigillo, { scala: 1.04 });
    } else {
      if (!(await R.rimbalza(V.pacchetto, trAggT, { fino: 1, suUrto: () => R.scuoti(vaso.g, { ampiezza: 3 }) }))) return;
      V.pacchetto.setAttribute("opacity", "0");
    }
    if (!(await R.trasforma(fondoScena, { fill: C("fondo") }, { durata: D.media }))) return;
    // stessa richiesta dello stesso lead, il mattino dopo
    if (!(await viaggioLead())) return;
    const dopo = s.modello === "alias" ? sc.risposte.cambiata : sc.risposte.base;
    scriviRisposta(dopo, null, null);
    if (s.modello === "alias") await R.scuoti(V.risposta, { ampiezza: 4 });
    annota(esito(sc, s, "notte"));
  }
  async function viaggioLead() {
    const tr = kit.tracciato(tracciati().lead);
    R.posiziona(V.gettone, tr.inizio);
    V.gettone.setAttribute("opacity", "1");
    if (!(await R.pulsa(V.lead, { scala: 1.05 }))) return false;
    const ok = await R.viaggia(V.gettone, tr, { durata: kit.durataViaggio(tr.lunghezza) * 1.2 });
    V.gettone.setAttribute("opacity", "0");
    return ok;
  }
  async function rotolaImpronta(da, a) {
    // il sigillo si spezza, i caratteri scorrono come un contatore, il sigillo si ricompone
    const n = sc.caratteri_impronta;
    const meta = Math.ceil(n / 2);
    const parti = (x) => [parseInt(x.slice(0, meta), 16), parseInt(x.slice(meta, n), 16)];
    const [a1, a2] = parti(da), [b1, b2] = parti(a);
    scriviHex(da, "avviso");
    const apri = await Promise.all([
      R.anima(V.metaSx, [{ translate: "0px 0px", rotate: "0deg" }, { translate: "-7px 3px", rotate: "-14deg" }], { durata: D.media }),
      R.anima(V.metaDx, [{ translate: "0px 0px", rotate: "0deg" }, { translate: "7px 3px", rotate: "14deg" }], { durata: D.media }),
    ]);
    if (!apri.every(Boolean)) return false;
    const hex = (v, l) => Math.max(0, Math.round(v)).toString(16).padStart(l, "0").slice(-l);
    const ok = await R.contatore(V.hex, 0, 1000, { durata: D.lunga * 1.6, formatta: (k) => { const t = k / 1000; return hex(kit.interpola(a1, b1, t), meta) + hex(kit.interpola(a2, b2, t), n - meta); } });
    if (!ok) return false;
    const chiudi = await Promise.all([
      R.anima(V.metaSx, [{ translate: "0px 0px", rotate: "0deg" }], { durata: D.media, curva: kit.CURVE.rimbalzo }),
      R.anima(V.metaDx, [{ translate: "0px 0px", rotate: "0deg" }], { durata: D.media, curva: kit.CURVE.rimbalzo }),
    ]);
    scriviHex(a, a === impronta(sc, sc.ricetta) ? "ok" : "avviso");
    return chiudi.every(Boolean);
  }
  async function saleCifra(daVersione, cifra) {
    const i = CIFRE.indexOf(cifra);
    const nuova = sali(daVersione, cifra);
    const vecchie = daVersione.split(".").map(Number), nuove = nuova.split(".").map(Number);
    const c = V.cifre[i];
    if (!(await R.trasforma(c.fondo, { fill: C("azione", "chiaro"), stroke: C("azione") }, { durata: D.media }))) return false;
    const ok = await R.contatore(c.n, vecchie[i], nuove[i], { durata: D.lunga });
    if (!ok) return false;
    R.pulsa(c.n, { scala: 1.25 });
    for (let j = i + 1; j < 3; j++) {
      if (!(await R.contatore(V.cifre[j].n, vecchie[j], 0, { durata: D.media }))) return false;
    }
    return true;
  }
  async function applicaModifica(id) {
    const prima = mostrata.hex;
    s.modifica = id;
    const r = ricettaCon(sc, id);
    disegnaFermo();
    scriviHex(prima, "ok");
    scriviVersione(sc.ricetta.versione);
    if (id) scriviBanda(riempi(T.banda_applico, { modifica: modifica(sc, id).nome }), "neutro");
    // il barattolo toccato si apre (coperchio che si alza), il suo valore cambia
    const campo = id ? { istruzioni: "istruzioni", temperatura: "parametri", strumenti: "strumenti" }[modifica(sc, id).applica.campo] : null;
    if (campo) {
      const v = V.vasi[campo];
      if (!(await R.anima(v.coperchio, [{ translate: "0px 0px" }, { translate: "0px -6px" }], { durata: D.media }))) return;
      if (!(await R.pulsa(v.valore, { scala: 1.15 }))) return;
      if (!(await R.anima(v.coperchio, [{ translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return;
    }
    const nuova = impronta(sc, r);
    if (!(await rotolaImpronta(prima, nuova))) return;
    mostrata.hex = nuova;
    if (s.passo === "versione" && id) {
      if (!(await saleCifra(sc.ricetta.versione, modifica(sc, id).cifra))) return;
      mostrata.versione = sali(sc.ricetta.versione, modifica(sc, id).cifra);
    }
    if (s.modifica !== id) return; // lo stato e' cambiato mentre la modifica era in corso: nessun esito su uno stato diverso
    annota(id ? esito(sc, s, "modifica") : esito(sc, s, "partenza"));
  }
  async function segui() {
    const hex = mostrata.hex, ver = mostrata.versione;
    R.annulla();
    scriviRisposta(null, null, null);
    if (!(await viaggioLead())) return;
    scriviRisposta(s.modifica && modifica(sc, s.modifica).cifra === "maggiore" ? sc.risposte.codice : sc.risposte.base, ver, hex);
    if (!(await R.anima(V.targhetta, [{ opacity: 0, scale: "0.8" }, { opacity: 1, scale: "1" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return;
    // la telecamera stringe sulla targhetta e torna al quadro intero
    const t = riquadroTarghetta();
    if (!(await R.camera(cam, { x: t.x - 120, y: t.y - 70, w: t.w + 150, h: t.h + 110 }, F.vb))) return;
    if (!(await R.attendi(D.pausa * 2))) return;
    if (!(await R.camera(cam, null, F.vb))) return;
    annota(esito(sc, s, "segui"));
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» mostra la prima situazione e la sua spiegazione, ogni pressione
   * dopo («Mostra la prossima») la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo fra
   * una situazione e l'altra. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si
   * ripete alla pressione dopo.
   */
  async function controlla() {
    if (s.passo !== "decidi") return false;
    if (s.verificato && rivelati >= sc.casi.length) return true;
    if (!s.verificato) { s.verificato = true; rivelati = 0; }
    const i = rivelati;
    const mio = ++giroDecidi;
    disegnaFermo();
    const c = sc.casi[i];
    scriviVersione(sc.ricetta.versione);
    scriviBanda(riempi(T.caso, { n: i + 1, testo: c.testo }), "neutro");
    if (!(await R.attendi(D.pausa))) return false;
    if (!(await saleCifra(sc.ricetta.versione, c.cifra))) return false;
    if (mio !== giroDecidi) return false;
    rivelati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    const v = verifica(sc, s);
    if (rivelati >= v.totali) scriviBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
    return true;
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    if (salvaDecidi) { Object.assign(s, salvaDecidi); salvaDecidi = null; }
    s.scelte = scelte;
    s.verificato = false;
    rivelati = 0;
    giroDecidi += 1;
    aggiornaComandi();
    disegnaDestra();
  }
  // primo piano di un barattolo: il suo contenuto completo
  function apriVaso(b, i) {
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const r = ricettaMostrata();
    const righe = contenutoVaso(b.id, r);
    const nRighe = righe.reduce((n, x) => n + kit.aCapoPx(x, PX.testo, F.vb.w - 120).length, 0);
    const alto = Math.min(F.vb.h - 100, 100 + nRighe * 24);
    const a = { x: 40, y: Math.round((F.vb.h - alto) / 2) - 20, w: F.vb.w - 80, h: alto };
    primo = R.primoPiano(S.sopra, {
      da: riquadroVaso(i), a, ruolo: b.colore, sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 34, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(b.colore, "testo") }, b.nome));
        let y = box.y + 66;
        for (const riga of righe) {
          for (const pezzo of kit.aCapoPx(riga, PX.testo, box.w - 40)) { if (y > box.y + box.h - 34) break; g.append(tx({ x: box.x + 20, y, "font-size": PX.testo, fill: C("inchiostro") }, pezzo)); y += 20; }
          y += 4;
        }
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriVaso(b, i));
  }
  function contenutoVaso(id, r) {
    if (id === "istruzioni") return [r.istruzioni];
    if (id === "modello") return [riempi(T.pp_backend, { backend: r.backend }), riempi(T.pp_modello, { modello: nomeModelloMostrato() })];
    if (id === "parametri") return [riempi(T.pp_temperatura, { t: r.temperatura }), riempi(T.pp_max, { m: r.max_token })];
    if (id === "strumenti") return r.strumenti.map((x) => `• ${x}`);
    if (id === "valutazione") return [riempi(T.pp_valutazione, { file: r.valutazione, n: sc.casi_valutazione })];
    throw new Error(`barattolo sconosciuto: ${id}`);
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!["alias", "esatto"].includes(nuovo.modello)) throw new Error(`stato_animazione: modello «${nuovo.modello}»`);
    if (nuovo.modifica !== null) modifica(sc, nuovo.modifica);
    if (typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: verificato non booleano");
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!CIFRE.includes(v)) throw new Error(`stato_animazione: cifra sconosciuta «${v}»`);
    }
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.casi.length : 0;
    giroDecidi += 1;
    salvaDecidi = null;
    diario = [];
    ultimo = null;
    disegnaFermo();
    // ingresso: i barattoli si riempiono uno dopo l'altro, poi il sigillo si chiude
    (async () => {
      for (const b of sc.barattoli) {
        const v = V.vasi[b.id];
        if (!(await R.anima(v.corpo, [{ translate: "0px -10px", opacity: 0 }, { translate: "0px 0px", opacity: 1 }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return;
      }
      await R.pulsa(V.gSigillo, { scala: 1.08 });
    })();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => rivelati, stato: s, regia: R, spingiFuori, notte, applicaModifica, segui, controlla, verifica: () => verifica(sc, s), mostrata: () => ({ ...mostrata }) },
  };
}
