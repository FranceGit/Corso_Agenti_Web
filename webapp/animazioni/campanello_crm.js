// Lezione interattiva PO3.4 «Eventi firmati: busta, firma, chiedere a intervalli» (approfondimento D di O3), scritta con
// il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Il CRM è quello aziendale
// inventato per il corso. A sinistra il CRM con il lead e lo storico (solo in aggiunta), al centro la busta dell'evento
// che si compone campo per campo e viaggia sulla linea, a destra l'agente. Viste: «nascita» (a schermo «La busta»:
// evento nello storico, busta, schema del tipo e suo numero), «confronto» (chiedere a intervalli contro webhook, con
// le richieste a vuoto e il ritardo), «porta» (a schermo «La firma»: firma HMAC vera, rifatta davanti agli occhi;
// manomissioni; nota facoltativa sul modo di confrontare), «doppia» (risposta persa, nuovo invio, id già visti).
// Tutti i testi visibili e i dati vengono dallo scenario.

const COMPONENTE = "campanello_crm";
const VISTE = ["nascita", "confronto", "porta", "doppia"];
const GRUPPI = { vista: "tutte", sposta: "nascita", cancella: "nascita", forma: "nascita", intervallo: "confronto", avvia: "confronto", manomissione: "porta", confronto: "porta", rete: "doppia", idempotenza: "doppia", invia: "porta doppia" };
const FORME = ["v1", "rinominato", "v2"];
const MANOMISSIONI = ["nessuna", "campo", "vecchia", "senza_firma"];
const PX = { titolo: 14, nome: 15, testo: 14, numero: 26 };

/** Geometria della scena (unità di viewBox): una composizione 640x400, testo >= 13 px dalla colonna più stretta (611 px). */
export const GEO = {
  vb: { w: 640, h: 400 },
  titolo: { x: 12, y: 22 },
  crm: { x: 12, y: 34, w: 184, h: 270, intestazione_y: 54 },
  lead: { x: 20, y: 64, w: 168, h: 52 },
  tl: { x: 20, y_etichetta: 136, y0: 146, w: 168, h: 24, passo: 30, max: 5 },
  busta: { x: 212, y: 40, w: 216, h: 168, righe_y0: 92, passo: 22 },
  firma: { x: 212, y: 214, w: 216, h: 26 },
  cavo: { y: 270, x0: 196, x1: 444 },
  agente: { x: 444, y: 34, w: 184, h: 270, intestazione_y: 54 },
  porta: { x: 444, y: 246, w: 10, h: 48 },
  banda: { x: 12, y: 312, w: 616, h: 84 },
  asse: { x0: 100, x1: 600, y_polling: 346, y_webhook: 378 },
  corsie: { y_polling: 112, y_webhook: 206 },
};

const STILE = `
.lz-${COMPONENTE} .cc-gruppo { margin: 6px 0 10px; }
.lz-${COMPONENTE} .cc-gruppo.cc-azione { position: sticky; bottom: 0; z-index: 1; background: var(--ka-carta); padding: 6px 0 2px; margin-bottom: 0; }
.lz-${COMPONENTE} .cc-gruppo h4 { margin: 0 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--ka-tenue); }
.lz-${COMPONENTE} .cc-altri { margin-top: 10px; border-top: 1px dashed var(--ka-linea); padding-top: 6px; }
.lz-${COMPONENTE} .cc-altri summary { cursor: pointer; font-size: 14px; color: var(--ka-tenue); font-weight: 600; }
.lz-${COMPONENTE} .cc-altri .cc-gruppo { opacity: .8; }
.lz-${COMPONENTE} .cc-bottone { margin-top: 4px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .cc-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .cc-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .cc-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cc-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .cc-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .cc-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .cc-busta { margin: 6px 0; padding: 8px 10px; background: var(--ka-inchiostro); color: var(--ka-linea-chiaro); border-radius: 10px; font-family: var(--mono, monospace); font-size: 13px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .cc-glossario { margin: 6px 0; padding: 0; list-style: none; display: grid; gap: 4px; font-size: 14px; }
.lz-${COMPONENTE} .cc-glossario b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .cc-nota { font-size: 14px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .cc-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .cc-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
`;

// ------------------------------------------------------------------ crittografia pura (SHA-256, HMAC, base64)

const K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
/** Byte UTF-8 di un testo. */
export function utf8(testo) { return Array.from(new TextEncoder().encode(String(testo))); }
/** SHA-256 di un array di byte (FIPS 180-4), restituisce 32 byte. */
export function sha256(byte) {
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const m = [...byte, 0x80];
  while (m.length % 64 !== 56) m.push(0);
  const bit = byte.length * 8;
  for (let i = 7; i >= 0; i--) m.push(i >= 4 ? Math.floor(bit / 2 ** (8 * i)) & 0xff : (bit >>> (8 * i)) & 0xff);
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  const w = new Array(64);
  for (let b = 0; b < m.length; b += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[b + 4 * i] << 24) | (m[b + 4 * i + 1] << 16) | (m[b + 4 * i + 2] << 8) | m[b + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b2, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) | 0;
      const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b2) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.flatMap((x) => [(x >>> 24) & 0xff, (x >>> 16) & 0xff, (x >>> 8) & 0xff, x & 0xff]);
}
/** HMAC-SHA256 (RFC 2104) di un messaggio con una chiave, entrambi testi; restituisce 32 byte. */
export function hmacSha256(chiave, messaggio) {
  let k = utf8(chiave);
  if (k.length > 64) k = sha256(k);
  while (k.length < 64) k.push(0);
  const interno = sha256([...k.map((x) => x ^ 0x36), ...utf8(messaggio)]);
  return sha256([...k.map((x) => x ^ 0x5c), ...interno]);
}
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function base64(byte) {
  let out = "";
  for (let i = 0; i < byte.length; i += 3) {
    const n = (byte[i] << 16) | ((byte[i + 1] || 0) << 8) | (byte[i + 2] || 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < byte.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < byte.length ? B64[n & 63] : "=");
  }
  return out;
}
export const esadecimale = (byte) => byte.map((x) => x.toString(16).padStart(2, "0")).join("");
/** Firma di una consegna alla maniera degli Standard Webhooks: «v1,» + base64(HMAC-SHA256(segreto, id.timestamp.corpo)). */
export function firma(segreto, id, timestamp, corpo) { return `v1,${base64(hmacSha256(segreto, `${id}.${timestamp}.${corpo}`))}`; }

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
/** La busta dell'evento secondo la forma dei dati scelta (v1 come da contratto, campo rinominato, v2). */
export function busta(sc, s) {
  const b = sc.busta;
  const dati = s.forma === "v1" ? b.data_v1 : b.data_v2;
  return { id: b.id, source: b.source, type: s.forma === "v2" ? b.type_v2 : b.type_v1, specversion: b.specversion, data: { ...dati } };
}
/** Righe della busta per la scena: chiave e valore (data con i nomi dei campi). */
export function righeBusta(sc, s) {
  const e = busta(sc, s);
  return [["id", e.id], ["source", e.source], ["type", e.type], ["specversion", e.specversion], ["data", Object.keys(e.data).join(", ")]];
}
/** Come l'agente legge la busta: il tipo dice quale schema usare; se i dati non hanno la forma di quello schema, la scarta. */
export function leggiBusta(sc, s) {
  const e = busta(sc, s);
  const T = sc.testi;
  const noto = sc.schemi_agente.includes(e.type);
  const atteso = e.type === sc.busta.type_v1 ? Object.keys(sc.busta.data_v1) : Object.keys(sc.busta.data_v2);
  const conforme = noto && atteso.every((k) => k in e.data) && Object.keys(e.data).every((k) => atteso.includes(k));
  const campo = Object.keys(e.data).find((k) => k !== sc.busta.campo_fisso);
  return conforme
    ? { ok: true, classe: "ok", testo: riempi(T.forma_ok, { type: e.type, campo }), breve: T.breve_forma_ok, schema: e.type }
    : { ok: false, classe: "male", testo: riempi(T.forma_rotta, { type: e.type }), breve: T.breve_forma_rotta, schema: e.type };
}
/** Polling contro webhook nella finestra dello scenario: istanti delle richieste, richieste a vuoto, ritardo. */
export function polling(sc, intervallo) {
  if (!sc.intervalli.includes(intervallo)) throw new Error(`intervallo non previsto: ${intervallo}`);
  const istanti = [];
  for (let t = intervallo; t <= sc.finestra_s; t += intervallo) istanti.push(t);
  const prima = istanti.find((t) => t >= sc.evento_al_s);
  if (prima === undefined) throw new Error("finestra troppo corta per vedere l'evento");
  return { istanti, richieste: istanti.length, vuote: istanti.length - 1, ritardo: prima - sc.evento_al_s, trova: prima };
}
/**
 * Verifica alla porta dell'agente: firma ricevuta e ricalcolata (vere), caratteri confrontati (== si ferma al primo
 * diverso, compare_digest li confronta tutti), età del timestamp contro la tolleranza, esito e testi.
 */
export function verificaPorta(sc, s) {
  const b = sc.busta;
  const T = sc.testi;
  const corpo = JSON.stringify(b.data_v1);
  const invio = sc.ora_ricezione - (s.manomissione === "vecchia" ? sc.eta_busta_vecchia_s : sc.ritardo_rete_s);
  const ricevuta = s.manomissione === "senza_firma" ? "" : firma(sc.segreto, b.id, invio, corpo);
  const corpoRicevuto = s.manomissione === "campo" ? JSON.stringify({ ...b.data_v1, ...b.campo_manomesso }) : corpo;
  const ricalcolata = firma(sc.segreto, b.id, invio, corpoRicevuto);
  const eta = sc.ora_ricezione - invio;
  let primoDiverso = -1;
  for (let i = 0; i < Math.max(ricevuta.length, ricalcolata.length); i++) if (ricevuta[i] !== ricalcolata[i]) { primoDiverso = i; break; }
  const uguali = !!ricevuta && primoDiverso < 0;
  const totale = ricalcolata.length;
  const confrontati = !ricevuta ? 0 : s.confronto === "uguale" && primoDiverso >= 0 ? primoDiverso + 1 : totale;
  const recente = eta <= sc.tolleranza_s;
  let tipo;
  if (!ricevuta) tipo = "senza_firma";
  else if (!uguali) tipo = "campo";
  else if (!recente) tipo = "vecchia";
  else tipo = "ok";
  const accettata = tipo === "ok";
  const conUguale = s.confronto === "uguale" && !!ricevuta && (tipo === "ok" || tipo === "campo");
  const v = { eta, tolleranza: sc.tolleranza_s, k: confrontati };
  const chiaveTesto = tipo === "ok" ? (conUguale ? "porta_ok_uguale" : "porta_ok") : tipo === "campo" && conUguale ? "porta_campo_uguale" : `porta_${tipo}`;
  const classe = accettata ? (conUguale ? "avviso" : "ok") : conUguale ? "avviso" : "male";
  return {
    tipo, accettata, conUguale, ricevuta, ricalcolata, primoDiverso, confrontati, totale, eta, recente, invio, classe, tolleranza: sc.tolleranza_s,
    testo: riempi(T[chiaveTesto], v),
    nota: T[`nota_porta_${tipo}`],
    breve: accettata ? (conUguale ? T.breve_porta_avviso : T.breve_porta_ok) : T.breve_porta_no,
  };
}
/** Consegna doppia: quante volte arriva la busta, quante email partono, quante buste finiscono fra i doppioni. */
export function consegna(sc, s) {
  const T = sc.testi;
  const consegne = s.rete_perde ? 2 : 1;
  const email = consegne === 2 && !s.idempotenza ? 2 : 1;
  const scartate = consegne - email;
  const attesa = sc.attese_ritentativi_s[0];
  const testo = consegne === 1 ? T.doppia_una : s.idempotenza ? riempi(T.doppia_scartata, { id: sc.busta.id }) : riempi(T.doppia_due, { attesa });
  return { consegne, email, scartate, attesa, testo, classe: email === 1 ? "ok" : "male", breve: plurale(T, "breve_email", email) };
}

// ------------------------------------------------------------------ geometria (pura, per il disegno e le prove)

/** Riquadro della tessera k (0 = in alto) della timeline. */
export function riquadroTessera(k) { const t = GEO.tl; return { x: t.x, y: t.y0 + k * t.passo, w: t.w, h: t.h }; }
/** Ascissa sull'asse del tempo del secondo t. */
export function xTempo(sc, t) { const a = GEO.asse; return a.x0 + ((a.x1 - a.x0) * t) / sc.finestra_s; }
/** Tracciato del cavo dal CRM alla porta dell'agente. */
export function segmentiCavo() { const c = GEO.cavo; return [{ linea: [{ x: c.x0, y: c.y }, { x: c.x1, y: c.y }] }]; }
/** Etichette della scena per vista (testi fissi o dei valori estremi), per il disegno e per le prove dei bordi. */
export function etichetteScena(sc, kit, vista, s) {
  const E = sc.etichette;
  const T = sc.testi;
  const g = GEO;
  const box = (x, y, w, h) => ({ x0: x, x1: x + w, y0: y, y1: y + h });
  const out = [{ id: "titolo", x: g.titolo.x, y: g.titolo.y, testo: E[`titolo_${vista}`], px: PX.titolo, grassetto: true, riquadro: box(0, 0, g.vb.w, 30) }];
  const rc = box(g.crm.x, g.crm.y, g.crm.w, g.crm.h);
  out.push({ id: "crm", x: g.crm.x + 10, y: g.crm.intestazione_y, testo: E.crm, px: PX.nome, grassetto: true, riquadro: rc });
  const ra = box(g.agente.x, g.agente.y, g.agente.w, g.agente.h);
  out.push({ id: "agente", x: g.agente.x + 16, y: g.agente.intestazione_y, testo: E.agente, px: PX.nome, grassetto: true, riquadro: ra });
  const rl = box(g.lead.x, g.lead.y, g.lead.w, g.lead.h);
  out.push({ id: "lead", x: g.lead.x + 8, y: g.lead.y + 20, testo: sc.lead, px: PX.testo, grassetto: true, riquadro: rl });
  for (const k of ["prima", "dopo"]) out.push({ id: `stadio_${k}`, x: g.lead.x + 16, y: g.lead.y + 42, testo: sc.stadi[k], px: PX.testo, grassetto: true, riquadro: box(g.lead.x + 8, g.lead.y + 28, kit.larghezzaStimata(sc.stadi[k], PX.testo, { grassetto: true }) + 16, 20) });
  out.push({ id: "tl", x: g.tl.x, y: g.tl.y_etichetta, testo: E.timeline, px: PX.testo, grassetto: true, riquadro: rc });
  const tessere = [...sc.timeline_iniziale.map((x) => `#${x.n} ${x.testo}`), `#99 ${sc.tessera_evento}`, `#99 ${sc.tessera_correzione}`];
  tessere.forEach((t, k) => { const r = riquadroTessera(Math.min(k, g.tl.max - 1)); out.push({ id: `tessera_${k}`, x: r.x + 8, y: r.y + 17, testo: t, px: PX.testo, riquadro: box(r.x, r.y, r.w, r.h), alternativa: k >= 2 ? "tessera" : null }); });
  if (vista === "confronto") {
    out.push({ id: "c_polling", x: g.agente.x + 16, y: 88, testo: E.polling, px: PX.testo, grassetto: true, riquadro: ra });
    out.push({ id: "c_vuote", x: g.agente.x + 16, y: 110, testo: riempi(T.a_vuoto, { n: 12 }), px: PX.testo, riquadro: ra });
    out.push({ id: "c_ritardo", x: g.agente.x + 16, y: 130, testo: riempi(T.ritardo, { n: 79 }), px: PX.testo, riquadro: ra });
    out.push({ id: "c_webhook", x: g.agente.x + 16, y: 182, testo: E.webhook, px: PX.testo, grassetto: true, riquadro: ra });
    out.push({ id: "c_wv", x: g.agente.x + 16, y: 204, testo: T.richieste_webhook, px: PX.testo, riquadro: ra });
    out.push({ id: "c_wr", x: g.agente.x + 16, y: 224, testo: T.ritardo_webhook, px: PX.testo, riquadro: ra });
    const rb = box(g.banda.x, g.banda.y, g.banda.w, g.banda.h);
    out.push({ id: "a_polling", x: g.banda.x + 10, y: g.asse.y_polling + 5, testo: E.polling, px: PX.testo, grassetto: true, riquadro: { ...rb, x1: g.asse.x0 - 6 } });
    out.push({ id: "a_webhook", x: g.banda.x + 10, y: g.asse.y_webhook + 5, testo: E.webhook, px: PX.testo, grassetto: true, riquadro: { ...rb, x1: g.asse.x0 - 6 } });
    out.push({ id: "a_0", x: g.asse.x0, y: g.banda.y + 18, anchor: "middle", testo: riempi(E.secondi, { n: 0 }), px: PX.testo, riquadro: rb });
    out.push({ id: "a_fine", x: g.asse.x1, y: g.banda.y + 18, anchor: "middle", testo: riempi(E.secondi, { n: sc.finestra_s }), px: PX.testo, riquadro: rb });
    out.push({ id: "a_evento", x: xTempo(sc, sc.evento_al_s), y: g.banda.y + 18, anchor: "middle", testo: E.evento, px: PX.testo, grassetto: true, riquadro: rb });
  } else {
    const rb = box(g.busta.x, g.busta.y, g.busta.w, g.busta.h);
    out.push({ id: "busta", x: g.busta.x + 10, y: g.busta.y + 30, testo: E.busta, px: PX.testo, grassetto: true, riquadro: rb });
    for (const forma of FORME) righeBusta(sc, { ...s, forma }).forEach(([k, v], i) => out.push({ id: `riga_${i}_${forma}`, x: g.busta.x + 10, y: g.busta.righe_y0 + i * g.busta.passo, testo: `${k}: ${v}`, px: PX.testo, riquadro: rb, alternativa: `riga_${i}` }));
    if (vista === "nascita") {
      out.push({ id: "schemi", x: g.agente.x + 16, y: 88, testo: E.schemi, px: PX.testo, grassetto: true, riquadro: ra });
      sc.schemi_agente.forEach((x, i) => out.push({ id: `schema_${i}`, x: g.agente.x + 16, y: 110 + i * 20, testo: x, px: PX.testo, riquadro: ra }));
    }
    if (vista === "porta") {
      const n = sc.caratteri_firma;
      out.push({ id: "ricevuta", x: g.agente.x + 16, y: 88, testo: E.ricevuta, px: PX.testo, grassetto: true, riquadro: ra });
      out.push({ id: "v_ricevuta", x: g.agente.x + 16, y: 110, testo: "W".repeat(n) + "…", px: PX.testo, mono: true, riquadro: ra });
      out.push({ id: "ricalcolata", x: g.agente.x + 16, y: 138, testo: E.ricalcolata, px: PX.testo, grassetto: true, riquadro: ra });
      out.push({ id: "v_ricalcolata", x: g.agente.x + 16, y: 160, testo: "W".repeat(n) + "…", px: PX.testo, mono: true, riquadro: ra });
      out.push({ id: "confronti", x: g.agente.x + 16, y: 190, testo: riempi(T.confronti, { n: 47, tot: 47 }), px: PX.testo, riquadro: ra });
      out.push({ id: "eta", x: g.agente.x + 16, y: 212, testo: riempi(T.eta, { eta: sc.eta_busta_vecchia_s, tolleranza: sc.tolleranza_s }), px: PX.testo, riquadro: ra });
      out.push({ id: "tag", x: g.firma.x + 10, y: g.firma.y + 18, testo: `${E.firma_tag} ${"W".repeat(n)}…`, px: PX.testo, mono: true, riquadro: box(g.firma.x, g.firma.y, g.firma.w, g.firma.h), alternativa: "tag" });
    }
    if (vista === "doppia") {
      out.push({ id: "visti", x: g.agente.x + 16, y: 88, testo: E.visti, px: PX.testo, grassetto: true, riquadro: ra });
      out.push({ id: "id_visto", x: g.agente.x + 24, y: 110, testo: sc.busta.id, px: PX.testo, mono: true, riquadro: ra });
      out.push({ id: "doppioni", x: g.agente.x + 16, y: 142, testo: E.doppioni, px: PX.testo, grassetto: true, riquadro: ra });
      out.push({ id: "email", x: g.agente.x + 16, y: 196, testo: E.email, px: PX.testo, grassetto: true, riquadro: ra });
      out.push({ id: "mittente", x: g.crm.x + g.crm.w - 8, y: g.cavo.y - 10, anchor: "end", testo: E.mittente, px: PX.testo, riquadro: rc });
    }
  }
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
  const g = GEO;
  const NC = sc.caratteri_firma;

  const s = { vista: "nascita", forma: "v1", intervallo: sc.intervalli[0], manomissione: "nessuna", confronto: "compare_digest", rete_perde: false, idempotenza: false, comandi: [], segmento: "" };
  let tessere = [];
  let prossimo = 0;
  let stadio = "prima";
  let diario = [];
  let ultimo = null;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const seg = (valori, chiave, etichetta, verticale) => h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group", "aria-label": etichetta },
    ...valori.map(([v, testo]) => h("button", { "data-v": String(v), onclick: () => cambia({ [chiave]: v }) }, testo)));
  const gruppo = (id, titolo, ...figli) => { gruppi[id] = h("div", { class: ["avvia", "invia"].includes(id) ? "cc-gruppo cc-azione" : "cc-gruppo", "data-gruppo": id }, titolo ? h("h4", {}, titolo) : null, ...figli); return gruppi[id]; };
  const interruttore = (testo, chiave) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => cambia({ [chiave]: e.target.checked }) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  gruppo("vista", E.vista, seg(VISTE.map((v) => [v, E[`vista_${v}`]]), "vista", E.vista, true));
  gruppo("sposta", null, h("button", { class: "btn btn-primario cc-bottone", onclick: () => sposta(true) }, E.sposta));
  gruppo("cancella", null, h("button", { class: "btn cc-bottone", onclick: () => cancella(true) }, E.cancella));
  gruppo("forma", E.forma, seg(FORME.map((f) => [f, E[`forma_${f}`]]), "forma", E.forma, true));
  gruppo("intervallo", E.intervallo, seg(sc.intervalli.map((n) => [n, riempi(E.intervallo_n, { n })]), "intervallo", E.intervallo));
  gruppo("avvia", null, h("button", { class: "btn btn-primario cc-bottone", onclick: () => confronta(true) }, E.avvia));
  gruppo("manomissione", E.manomissione, seg(MANOMISSIONI.map((m) => [m, E[`man_${m}`]]), "manomissione", E.manomissione, false));
  gruppo("confronto", E.confronto, seg([["compare_digest", E.conf_compare_digest], ["uguale", E.conf_uguale]], "confronto", E.confronto));
  const inRete = interruttore(E.rete, "rete_perde");
  const inIdem = interruttore(E.idempotenza, "idempotenza");
  gruppo("rete", null, inRete.nodo);
  gruppo("idempotenza", null, inIdem.nodo);
  gruppo("invia", null, h("button", { class: "btn btn-primario cc-bottone", onclick: () => invia(true) }, E.invia));
  const zonaPasso = h("div", {});
  const zonaAltri = h("div", {});
  comandi.append(h("h3", {}, E.titolo_comandi), zonaPasso, h("details", { class: "cc-altri" }, h("summary", {}, E.altri_comandi), zonaAltri));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: g.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const titolo = tx({ x: g.titolo.x, y: g.titolo.y, "font-size": PX.titolo, "font-weight": 800, fill: C("tenue") }, " ");
  cam.append(titolo);
  // CRM con lead e timeline
  cam.append(s_("rect", { x: g.crm.x, y: g.crm.y, width: g.crm.w, height: g.crm.h, rx: 14, fill: C("carta"), stroke: C("dato"), "stroke-width": 2.5 }),
    tx({ x: g.crm.x + 10, y: g.crm.intestazione_y, "font-size": PX.nome, "font-weight": 800, fill: C("dato", "testo") }, E.crm),
    s_("rect", { x: g.lead.x, y: g.lead.y, width: g.lead.w, height: g.lead.h, rx: 10, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 }),
    tx({ x: g.lead.x + 8, y: g.lead.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, sc.lead));
  const chipStadio = s_("rect", { x: g.lead.x + 8, y: g.lead.y + 28, width: 60, height: 20, rx: 10, fill: C("freddo", "chiaro"), stroke: C("freddo"), "stroke-width": 1.5 });
  const testoStadio = tx({ x: g.lead.x + 16, y: g.lead.y + 42, "font-size": PX.testo, "font-weight": 700, fill: C("freddo", "testo") }, " ");
  cam.append(chipStadio, testoStadio);
  const lucchetto = s_("g", {}, s_("rect", { x: g.tl.x + g.tl.w - 18, y: g.tl.y_etichetta - 10, width: 14, height: 11, rx: 2, fill: C("tenue") }),
    s_("path", { d: `M${g.tl.x + g.tl.w - 15},${g.tl.y_etichetta - 10} v-4 a4,4 0 0 1 8,0 v4`, fill: "none", stroke: C("tenue"), "stroke-width": 2 }));
  cam.append(tx({ x: g.tl.x, y: g.tl.y_etichetta, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.timeline), lucchetto);
  const gTessere = s_("g", {});
  cam.append(gTessere);
  // agente
  cam.append(s_("rect", { x: g.agente.x, y: g.agente.y, width: g.agente.w, height: g.agente.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 }),
    tx({ x: g.agente.x + 16, y: g.agente.intestazione_y, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, E.agente));
  const porta = s_("rect", { x: g.porta.x - g.porta.w / 2, y: g.porta.y, width: g.porta.w, height: g.porta.h, rx: 3, fill: C("agente") });
  cam.append(porta);
  const gAgente = s_("g", {});
  cam.append(gAgente);
  // cavo
  const trCavo = kit.tracciato(segmentiCavo());
  const cavo = s_("path", { d: trCavo.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
  cam.append(cavo);
  // busta al centro
  const gBusta = s_("g", {});
  const bustaFondo = s_("rect", { x: g.busta.x, y: g.busta.y, width: g.busta.w, height: g.busta.h, rx: 10, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 });
  const lembo = s_("path", { d: `M${g.busta.x + 4},${g.busta.y + 4} L${g.busta.x + g.busta.w / 2},${g.busta.y + 44} L${g.busta.x + g.busta.w - 4},${g.busta.y + 4}`, fill: "none", stroke: C("azione"), "stroke-width": 1.5, opacity: 0.6 });
  const righeB = s_("g", {});
  gBusta.append(bustaFondo, lembo, tx({ x: g.busta.x + 10, y: g.busta.y + 30, "font-size": PX.testo, "font-weight": 800, fill: C("azione", "testo") }, E.busta), righeB);
  const gTag = s_("g", {});
  const tagFondo = s_("rect", { x: g.firma.x, y: g.firma.y, width: g.firma.w, height: g.firma.h, rx: 8, fill: C("inchiostro") });
  const tagTesto = tx({ class: "ka-mono", x: g.firma.x + 10, y: g.firma.y + 18, "font-size": PX.testo, fill: C("carta") }, " ");
  gTag.append(tagFondo, tagTesto);
  gBusta.append(gTag);
  cam.append(gBusta);
  // vista confronto: corsie e asse del tempo
  const gConfronto = s_("g", {});
  cam.append(gConfronto);
  // banda in basso
  const gBanda = s_("g", {});
  cam.append(gBanda);
  const gettone = s_("g", { opacity: 0 });
  const gettoneFondo = s_("rect", { x: -14, y: -10, width: 28, height: 20, rx: 4, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
  gettone.append(gettoneFondo, s_("path", { d: "M-9,-5 L0,2 L9,-5", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(gettone, trCavo.inizio);
  const note = s_("g", {});
  cam.append(gettone, note);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function tessereIniziali() {
    tessere = sc.timeline_iniziale.map((x) => ({ n: x.n, testo: x.testo, ruolo: "neutro" }));
    prossimo = sc.timeline_iniziale.at(-1).n + 1;
  }
  function disegnaTessere() {
    const vis = tessere.slice(-g.tl.max);
    gTessere.replaceChildren(...vis.map((t, k) => {
      const r = riquadroTessera(k);
      return s_("g", { "data-n": t.n }, s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 6, fill: C(t.ruolo, "chiaro"), stroke: C(t.ruolo), "stroke-width": 1.5 }),
        tx({ x: r.x + 8, y: r.y + 17, "font-size": PX.testo, "font-weight": 600, fill: C(t.ruolo === "neutro" ? "tenue" : t.ruolo, "testo") }, `#${t.n} ${t.testo}`));
    }));
  }
  function disegnaStadio() {
    const r = stadio === "dopo" ? "caldo" : "freddo";
    const testo = sc.stadi[stadio];
    testoStadio.textContent = testo;
    testoStadio.style.setProperty("fill", C(r, "testo"));
    chipStadio.setAttribute("width", String(kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 16));
    chipStadio.style.setProperty("fill", C(r, "chiaro"));
    chipStadio.style.setProperty("stroke", C(r));
  }
  function disegnaBusta(opz = {}) {
    const righe = righeBusta(sc, s);
    const rotto = s.forma === "rinominato";
    righeB.replaceChildren(...righe.map(([k, v], i) => {
      const evid = (k === "data" && s.forma !== "v1") || (k === "type" && s.forma === "v2") || (k === "data" && s.manomissione === "campo" && s.vista === "porta");
      return tx({ x: g.busta.x + 10, y: g.busta.righe_y0 + i * g.busta.passo, "font-size": PX.testo, "font-weight": evid ? 800 : 500, fill: evid ? C(rotto && k === "data" ? "errore" : "azione", "testo") : C("inchiostro"), opacity: opz.nascoste ? 0 : 1 }, `${k}: ${v}`);
    }));
    const conFirma = s.vista === "porta" || s.vista === "doppia";
    gTag.style.setProperty("display", conFirma ? "inline" : "none");
    if (conFirma) {
      const p = verificaPorta(sc, s);
      tagTesto.textContent = p.ricevuta ? `${E.firma_tag} ${p.ricevuta.slice(0, NC)}…` : E.senza_firma;
      tagFondo.style.setProperty("fill", p.ricevuta ? C("inchiostro") : C("errore", "testo"));
    }
    gBusta.style.setProperty("transform", "none");
    gBusta.style.setProperty("opacity", s.vista === "confronto" ? "0" : "1");
    return righeB.children;
  }
  function disegnaAgente() {
    const x = g.agente.x + 16;
    const t = (y, testo, o = {}) => tx({ x: o.x ?? x, y, "font-size": o.px || PX.testo, "font-weight": o.peso || 500, fill: o.fill || C("inchiostro"), class: o.mono ? "ka-mono" : null }, testo);
    const parti = [];
    if (s.vista === "nascita") {
      parti.push(t(88, E.schemi, { peso: 800, fill: C("tenue") }));
      sc.schemi_agente.forEach((sch, i) => parti.push(t(110 + i * 20, sch, { fill: C("inchiostro") })));
    } else if (s.vista === "confronto") {
      const p = polling(sc, s.intervallo);
      parti.push(t(88, E.polling, { peso: 800, fill: C("agente", "testo") }), t(110, riempi(T.a_vuoto, { n: 0 })), t(130, riempi(T.ritardo, { n: 0 })),
        t(182, E.webhook, { peso: 800, fill: C("ok", "testo") }), t(204, T.richieste_webhook), t(224, T.ritardo_webhook));
      parti[1].dataset.ruolo = "vuote"; parti[2].dataset.ruolo = "ritardo";
      void p;
    } else if (s.vista === "porta") {
      parti.push(t(88, E.ricevuta, { peso: 800, fill: C("tenue") }), t(110, " ", { mono: true }), t(138, E.ricalcolata, { peso: 800, fill: C("tenue") }), t(160, " ", { mono: true }),
        t(190, " "), t(212, " "));
      ["", "ricevuta", "", "ricalcolata", "confronti", "eta"].forEach((r, i) => { if (r) parti[i].dataset.ruolo = r; });
    } else {
      parti.push(t(88, E.visti, { peso: 800, fill: C("tenue") }), t(142, E.doppioni, { peso: 800, fill: C("tenue") }), t(196, E.email, { peso: 800, fill: C("tenue") }));
      const n = t(232, "0", { px: PX.numero, peso: 800, fill: C("agente", "testo") });
      n.dataset.ruolo = "email";
      parti.push(n);
    }
    gAgente.replaceChildren(...parti);
  }
  const nodoAgente = (ruolo) => gAgente.querySelector(`[data-ruolo="${ruolo}"]`);
  function disegnaConfronto() {
    gConfronto.replaceChildren();
    gBanda.replaceChildren();
    if (s.vista !== "confronto") return;
    const yP = g.corsie.y_polling, yW = g.corsie.y_webhook;
    gConfronto.append(s_("path", { d: `M${g.agente.x},${yP} L${g.crm.x + g.crm.w},${yP}`, stroke: C("agente"), "stroke-width": 3, "stroke-dasharray": "6 5", fill: "none" }),
      s_("path", { d: `M${g.crm.x + g.crm.w},${yW} L${g.agente.x},${yW}`, stroke: C("ok"), "stroke-width": 3, fill: "none" }));
    // campanello sulla porta del webhook
    gConfronto.append(s_("path", { d: `M${g.agente.x - 24},${yW + 8} q0,-22 12,-22 q12,0 12,22 z`, fill: C("ok"), stroke: C("ok", "testo"), "stroke-width": 1.5 }));
    const a = g.asse;
    gBanda.append(s_("rect", { x: g.banda.x, y: g.banda.y, width: g.banda.w, height: g.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    for (const y of [a.y_polling, a.y_webhook]) gBanda.append(s_("line", { x1: a.x0, x2: a.x1, y1: y, y2: y, stroke: C("linea"), "stroke-width": 2 }));
    gBanda.append(tx({ x: g.banda.x + 10, y: a.y_polling + 5, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, E.polling),
      tx({ x: g.banda.x + 10, y: a.y_webhook + 5, "font-size": PX.testo, "font-weight": 800, fill: C("ok", "testo") }, E.webhook),
      tx({ x: a.x0, y: g.banda.y + 18, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, riempi(E.secondi, { n: 0 })),
      tx({ x: a.x1, y: g.banda.y + 18, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, riempi(E.secondi, { n: sc.finestra_s })));
    const xe = xTempo(sc, sc.evento_al_s);
    gBanda.append(s_("line", { x1: xe, x2: xe, y1: g.banda.y + 24, y2: g.banda.y + g.banda.h - 4, stroke: C("azione"), "stroke-width": 2, "stroke-dasharray": "4 3" }),
      tx({ x: xe, y: g.banda.y + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("azione", "testo") }, E.evento));
  }
  function disegnaFermo() {
    titolo.textContent = E[`titolo_${s.vista}`];
    note.replaceChildren();
    gettone.setAttribute("opacity", "0");
    porta.style.setProperty("fill", C("agente"));
    cavo.style.setProperty("stroke", C("linea"));
    cavo.style.setProperty("opacity", s.vista === "confronto" ? "0" : "1");
    disegnaTessere();
    disegnaStadio();
    disegnaBusta();
    disegnaAgente();
    disegnaConfronto();
    aggiornaComandi();
    disegnaDestra();
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E.descrizione_scena)));
    if (s.vista !== "confronto") {
      const e = busta(sc, s);
      figli.push(h("h4", {}, E.busta_html), h("pre", { class: "cc-busta" }, JSON.stringify(e, null, 1)));
    }
    if (s.vista === "confronto" || s.vista === "doppia" || s.vista === "porta") figli.push(h("p", { class: "cc-nota" }, E.illustrativi));
    figli.push(h("h4", {}, E.diario), h("div", { class: "cc-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    const voci = sc.glossario.filter((v) => v.passi.includes(s.segmento));
    if (voci.length) figli.push(h("h4", {}, E.glossario), h("ul", { class: "cc-glossario" }, ...voci.map((v) => h("li", {}, h("b", {}, v.termine), " — ", v[contesto.lingua]))));
    figli.push(h("div", { class: "cc-esercizio" }, E.esercizio), h("div", { class: "cc-regola" }, E.regola), h("p", { class: "cc-nota" }, E.finzione));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [id, nodo] of Object.entries(gruppi)) {
      const pertinente = GRUPPI[id] === "tutte" || GRUPPI[id].split(" ").includes(s.vista);
      nodo.classList.toggle("nascosto", !pertinente);
      const dove = s.comandi.includes(id) && pertinente ? zonaPasso : zonaAltri;
      if (nodo.parentNode !== dove) dove.append(nodo);
    }
    // i comandi del passo nell'ordine dichiarato dal passo (si riordina solo se serve)
    const ordine = s.comandi.filter((id) => gruppi[id] && gruppi[id].parentNode === zonaPasso).map((id) => gruppi[id]);
    if (ordine.some((n, i) => zonaPasso.children[i] !== n)) for (const n of ordine) zonaPasso.append(n);
    const premi = (id, valore) => gruppi[id].querySelectorAll("button[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(valore))));
    premi("vista", s.vista); premi("forma", s.forma); premi("intervallo", s.intervallo); premi("manomissione", s.manomissione); premi("confronto", s.confronto);
    inRete.inp.checked = s.rete_perde;
    inIdem.inp.checked = s.idempotenza;
  }
  const annota = (classe, testo) => { diario = [{ classe, testo }, ...diario].slice(0, 4); };
  const notaBanda = (testo, ruolo) => R.nota(note, { x: g.banda.x + 8, y: g.banda.y + 26, testo, ruolo, max: g.banda.w - 32, grassetto: true, maxRighe: 2 });
  const notaAgente = (testo, ruolo, y = 268) => R.nota(note, { x: g.agente.x + g.agente.w / 2, y, testo, ruolo, max: g.agente.w - 24, ancora: "middle", grassetto: true, maxRighe: 2 });

  // ------------------------------------------------ animazioni
  async function rimpicciolisciEViaggia(fino = 1) {
    // la busta si chiude in un gettone che scorre sul cavo fino alla porta
    if (!(await R.anima(gBusta, [{ opacity: 1 }, { opacity: 0.25 }], { durata: D.breve }))) return false;
    gettoneFondo.style.setProperty("fill", C("azione"));
    R.posiziona(gettone, trCavo.inizio);
    gettone.setAttribute("opacity", "1");
    cavo.style.setProperty("stroke", C("azione"));
    const flusso = R.nastro(cavo, { tratteggio: [10, 6] });
    const ok = await R.viaggia(gettone, trCavo, { a: fino });
    flusso.ferma();
    return ok;
  }
  async function sposta(conDiario) {
    R.annulla();
    s.vista = "nascita";
    disegnaFermo();
    ultimo = null;
    // il lead cambia stadio, una tessera nuova scende sulla timeline
    stadio = "dopo";
    disegnaStadio();
    if (!(await R.pulsa(chipStadio, { scala: 1.15 }))) return false;
    tessere.push({ n: prossimo, testo: sc.tessera_evento, ruolo: "azione" });
    const n = prossimo;
    prossimo += 1;
    disegnaTessere();
    const nuova = gTessere.lastChild;
    if (!(await R.anima(nuova, [{ opacity: 0, translate: "0px -60px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.lunga, curva: kit.CURVE.rimbalzo }))) return false;
    // la busta si compone campo per campo
    const righe = disegnaBusta({ nascoste: true });
    for (const r of righe) if (!(await R.anima(r, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    if (!(await R.attendi(D.pausa))) return false;
    if (!(await rimpicciolisciEViaggia())) return false;
    const l = leggiBusta(sc, s);
    // alla porta: lo schema del tipo si accende; se i dati non hanno la sua forma la busta e' scartata
    const iSchema = sc.schemi_agente.indexOf(l.schema);
    const rigaSchema = gAgente.children[1 + Math.max(0, iSchema)];
    if (rigaSchema) { rigaSchema.style.setProperty("fill", C(l.ok ? "ok" : "errore", "testo")); rigaSchema.style.setProperty("font-weight", "800"); R.pulsa(rigaSchema, { scala: 1.1 }); }
    gettoneFondo.style.setProperty("fill", C(l.ok ? "ok" : "errore", "testo"));
    porta.style.setProperty("fill", C(l.ok ? "ok" : "errore"));
    if (!l.ok) await R.scuoti(gettone);
    notaAgente(l.breve, l.ok ? "ok" : "errore", 200);
    ultimo = { classe: l.classe, testo: `${riempi(T.nato, { n, type: busta(sc, s).type })} ${l.testo}` };
    if (conDiario) annota(l.classe, `${E[`forma_${s.forma}`]} → ${l.breve}`);
    disegnaDestra();
    return true;
  }
  async function cancella(conDiario) {
    R.annulla();
    s.vista = "nascita";
    disegnaFermo();
    // la tessera non si toglie: scossa, lucchetto, e una tessera di correzione si aggiunge in fondo
    const ultimaT = gTessere.lastChild;
    if (ultimaT) await R.scuoti(ultimaT, { ampiezza: 8 });
    if (!(await R.pulsa(lucchetto, { scala: 1.5 }))) return false;
    tessere.push({ n: prossimo, testo: sc.tessera_correzione, ruolo: "avviso" });
    const n = prossimo;
    prossimo += 1;
    disegnaTessere();
    if (!(await R.anima(gTessere.lastChild, [{ opacity: 0, translate: "0px 20px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    notaBanda(T.breve_cancella, "avviso");
    ultimo = { classe: "avviso", testo: riempi(T.cancella_no, { n }) };
    if (conDiario) annota("avviso", `${E.cancella} → ${T.breve_cancella}`);
    disegnaDestra();
    return true;
  }
  async function confronta(conDiario) {
    R.annulla();
    s.vista = "confronto";
    disegnaFermo();
    ultimo = null;
    const p = polling(sc, s.intervallo);
    const a = g.asse;
    const vuote = nodoAgente("vuote"), ritardo = nodoAgente("ritardo");
    const trP = kit.tracciato([{ linea: [{ x: g.agente.x, y: g.corsie.y_polling }, { x: g.crm.x + g.crm.w, y: g.corsie.y_polling }] }]);
    const trW = kit.tracciato([{ linea: [{ x: g.crm.x + g.crm.w, y: g.corsie.y_webhook }, { x: g.agente.x, y: g.corsie.y_webhook }] }]);
    // le richieste del polling: un colpo alla porta del CRM per ogni intervallo, puntini sull'asse
    let k = 0;
    for (const t of p.istanti) {
      const trovato = t === p.trova;
      const punto = s_("circle", { cx: xTempo(sc, t), cy: a.y_polling, r: 6, fill: trovato ? C("ok") : C("neutro", "chiaro"), stroke: trovato ? C("ok", "testo") : C("neutro"), "stroke-width": 2 });
      gBanda.append(punto);
      R.anima(punto, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve });
      gettoneFondo.style.setProperty("fill", C("agente"));
      R.posiziona(gettone, trP.inizio);
      gettone.setAttribute("opacity", "1");
      if (!(await R.viaggia(gettone, trP, { durata: D.viaggio * 0.45 }))) return false;
      if (!trovato) { k += 1; vuote.textContent = riempi(T.a_vuoto, { n: k }); }
      else {
        gettoneFondo.style.setProperty("fill", C("ok", "testo"));
        // il ritardo: l'orologio conta fino al tempo trascorso fra evento e richiesta
        if (!(await R.contatore(ritardo, 0, p.ritardo, { durata: D.lunga, formatta: (x) => riempi(T.ritardo, { n: x }) }))) return false;
      }
      if (!(await R.viaggia(gettone, trP, { da: 1, a: 0, durata: D.viaggio * 0.35 }))) return false;
    }
    gettone.setAttribute("opacity", "0");
    // il webhook: una chiamata sola, appena nasce l'evento
    const pw = s_("circle", { cx: xTempo(sc, sc.evento_al_s), cy: a.y_webhook, r: 7, fill: C("ok"), stroke: C("ok", "testo"), "stroke-width": 2 });
    gBanda.append(pw);
    gettoneFondo.style.setProperty("fill", C("ok", "testo"));
    R.posiziona(gettone, trW.inizio);
    gettone.setAttribute("opacity", "1");
    if (!(await R.viaggia(gettone, trW, { durata: D.viaggio * 0.6 }))) return false;
    await R.pulsa(pw, { scala: 1.4 });
    const testo = plurale(T, "polling_esito", p.vuote, { intervallo: s.intervallo, richieste: p.richieste, finestra: sc.finestra_s, vuote: p.vuote, ritardo: p.ritardo });
    ultimo = { classe: p.ritardo > s.intervallo / 2 || p.vuote > 3 ? "avviso" : "ok", testo };
    if (conDiario) annota(ultimo.classe, `${riempi(T.breve_polling, { n: s.intervallo })} → ${riempi(T.a_vuoto, { n: p.vuote })}, ${riempi(T.ritardo, { n: p.ritardo })}`);
    disegnaDestra();
    return true;
  }
  async function invia(conDiario) {
    if (s.vista === "doppia") return doppia(conDiario);
    R.annulla();
    s.vista = "porta";
    disegnaFermo();
    ultimo = null;
    const p = verificaPorta(sc, s);
    // la manomissione si vede prima della partenza
    if (s.manomissione === "campo") { const r = righeB.children[4]; r.style.setProperty("fill", C("errore", "testo")); r.textContent = `data: ${Object.entries(sc.busta.campo_manomesso).map(([k, v]) => `${k}=${v}`).join(", ")}`; await R.scuoti(r); }
    if (s.manomissione === "senza_firma" || s.manomissione === "vecchia") await R.pulsa(gTag, { scala: 1.06 });
    if (!(await rimpicciolisciEViaggia())) return false;
    // alla porta: la firma ricalcolata si scrive, il cursore confronta carattere per carattere, il contatore conta
    const nRic = nodoAgente("ricevuta"), nCal = nodoAgente("ricalcolata"), nConf = nodoAgente("confronti"), nEta = nodoAgente("eta");
    nRic.textContent = p.ricevuta ? `${p.ricevuta.slice(0, NC)}…` : E.manca;
    nCal.textContent = `${p.ricalcolata.slice(0, NC)}…`;
    for (const n of [nRic, nCal]) if (!(await R.anima(n, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
    const larg = kit.larghezzaStimata("W", PX.testo, { mono: true });
    // due cursori, uno per firma, scorrono insieme carattere per carattere
    const cursore = s_("g", {}, s_("rect", { x: g.agente.x + 15, y: 95, width: larg + 2, height: 20, rx: 3, fill: "none", stroke: C("azione", "testo"), "stroke-width": 2 }),
      s_("rect", { x: g.agente.x + 15, y: 145, width: larg + 2, height: 20, rx: 3, fill: "none", stroke: C("azione", "testo"), "stroke-width": 2 }));
    gAgente.append(cursore);
    const visibili = Math.min(NC, p.confrontati);
    for (let i = 0; i < visibili; i++) {
      R.posiziona(cursore, { x: i * larg, y: 0 });
      nConf.textContent = riempi(T.confronti, { n: i + 1, tot: p.totale });
      if (!(await R.attendi(D.riga))) return false;
    }
    if (p.confrontati > visibili) { if (!(await R.contatore(nConf, visibili, p.confrontati, { durata: D.media, formatta: (x) => riempi(T.confronti, { n: x, tot: p.totale }) }))) return false; }
    else nConf.textContent = riempi(T.confronti, { n: p.confrontati, tot: p.totale });
    if (p.primoDiverso >= 0 && p.primoDiverso < NC && p.ricevuta) for (const q of cursore.children) q.style.setProperty("stroke", C("errore", "testo"));
    nEta.textContent = riempi(T.eta, { eta: p.eta, tolleranza: p.tolleranza });
    nEta.style.setProperty("fill", p.recente ? C("ok", "testo") : C("errore", "testo"));
    const ruolo = p.accettata ? (p.conUguale ? "avviso" : "ok") : "errore";
    porta.style.setProperty("fill", C(ruolo));
    gettoneFondo.style.setProperty("fill", C(ruolo === "avviso" ? "avviso" : ruolo, "testo"));
    if (!p.accettata) await R.scuoti(gettone); else await R.pulsa(porta, { scala: 1.2 });
    notaAgente(p.nota, ruolo);
    ultimo = { classe: p.classe, testo: p.testo };
    if (conDiario) annota(p.classe, `${E[`man_${s.manomissione}`]} · ${E[`conf_${s.confronto}`]} → ${p.breve}`);
    disegnaDestra();
    return true;
  }
  async function doppia(conDiario) {
    R.annulla();
    s.vista = "doppia";
    disegnaFermo();
    ultimo = null;
    const c = consegna(sc, s);
    const nEmail = nodoAgente("email");
    let email = 0;
    const visti = new Set();
    const arriva = async (k) => {
      if (!(await rimpicciolisciEViaggia())) return false;
      porta.style.setProperty("fill", C("ok"));
      if (s.idempotenza && visti.has(sc.busta.id)) {
        // doppione: la busta si posa sul mucchio dei doppioni
        gettoneFondo.style.setProperty("fill", C("neutro", "testo"));
        const verso = kit.tracciato([{ linea: [trCavo.fine, { x: g.agente.x + 60, y: 160 }] }]);
        if (!(await R.viaggia(gettone, verso, { durata: D.viaggio * 0.6 }))) return false;
        gAgente.append(s_("rect", { x: g.agente.x + 46, y: 150 + k * 4, width: 28, height: 18, rx: 4, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 1.5 }));
        gettone.setAttribute("opacity", "0");
        notaAgente(T.nota_doppione, "ok");
        return true;
      }
      if (s.idempotenza) {
        visti.add(sc.busta.id);
        const chip = s_("g", {}, s_("rect", { x: g.agente.x + 16, y: 96, width: kit.larghezzaStimata(sc.busta.id, PX.testo, { mono: true }) + 16, height: 20, rx: 6, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 1.5 }),
          tx({ class: "ka-mono", x: g.agente.x + 24, y: 110, "font-size": PX.testo, fill: C("agente", "testo") }, sc.busta.id));
        gAgente.append(chip);
        await R.pulsa(chip, { scala: 1.1 });
      }
      email += 1;
      if (!(await R.contatore(nEmail, email - 1, email, { durata: D.media }))) return false;
      nEmail.style.setProperty("fill", email > 1 ? C("errore", "testo") : C("agente", "testo"));
      if (email > 1) { await R.pulsa(nEmail, { scala: 1.4 }); notaAgente(T.nota_seconda_email, "errore"); }
      return true;
    };
    if (!(await arriva(0))) return false;
    // la conferma torna verso il mittente; se la rete la perde, il mittente aspetta e ritenta
    gettoneFondo.style.setProperty("fill", C("ok", "testo"));
    gettone.setAttribute("opacity", "1");
    if (c.consegne === 2) {
      if (!(await R.viaggia(gettone, trCavo, { da: 1, a: 0.5, durata: D.viaggio * 0.6 }))) return false;
      gettoneFondo.style.setProperty("fill", C("errore", "testo"));
      await R.scuoti(gettone);
      if (!(await R.anima(gettone, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }))) return false;
      notaBanda(riempi(T.nota_persa, { attesa: c.attesa }), "avviso");
      if (!(await R.attendi(D.pausa * 2))) return false;
      note.replaceChildren();
      disegnaBusta();
      if (!(await arriva(1))) return false;
    } else {
      if (!(await R.viaggia(gettone, trCavo, { da: 1, a: 0, durata: D.viaggio * 0.6 }))) return false;
      gettone.setAttribute("opacity", "0");
    }
    ultimo = { classe: c.classe, testo: c.testo };
    if (conDiario) annota(c.classe, `${s.rete_perde ? E.rete : "—"} · ${s.idempotenza ? E.idempotenza : "—"} → ${c.breve}`);
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato
  function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    disegnaFermo();
  }
  function applica(stato, segmentoId) {
    const ammessi = Object.keys(s).filter((k) => k !== "segmento");
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!FORME.includes(nuovo.forma) || !MANOMISSIONI.includes(nuovo.manomissione) || !["compare_digest", "uguale"].includes(nuovo.confronto)) throw new Error("stato_animazione: forma, manomissione o confronto non validi");
    if (!sc.intervalli.includes(nuovo.intervallo)) throw new Error(`stato_animazione: intervallo «${nuovo.intervallo}»`);
    for (const k of ["rete_perde", "idempotenza"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !(c in GRUPPI))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo);
    s.segmento = segmentoId || (lez.segmenti.find((x) => JSON.stringify(x.stato_animazione) === JSON.stringify(stato)) || {}).id || "";
    diario = [];
    ultimo = null;
    stadio = "prima";
    tessereIniziali();
    disegnaFermo();
    // apertura del passo: l'animazione del passo parte da sola
    if (s.vista === "nascita") sposta(false);
    else if (s.vista === "confronto") confronta(false);
    else invia(false);
  }

  applica(lez.segmenti[0].stato_animazione, lez.segmenti[0].id);
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, sposta, cancella, confronta, invia, tessere: () => tessere.map((t) => t.n) },
  };
}
