// Lezione interattiva "Gli strati della scheda: da dove viene ogni dato" (P3.3), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). La scheda di Giulia è fatta di tre strati colorati
// impilati: in basso ciò che ha scritto lei nel modulo, in mezzo i dati trovati in una fonte pubblica, in alto le
// ipotesi del modello con la loro barra di confidenza. A destra, allineati agli strati, i tre riquadri da cui arrivano
// i dati: ogni campo viaggia lungo il suo cavo e si posa nella sua riga. Sotto la scheda un «palco» che cambia col
// passo: contatori per strato, l'email in cui scende un campo (un'ipotesi scritta come fatto accende l'avviso), il
// righello dei mesi con la scadenza (i campi arricchiti scaduti mostrano l'orologio), le regole dell'arricchimento
// (cancelli sui cavi che respingono ciò che non va raccolto) e le vaschette del «Decidi tu». Testi, colori e numeri
// dallo scenario della lezione.

const COMPONENTE = "strati_scheda";
const PASSI = ["strati", "etichette", "email", "tempo", "limiti", "decidi"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 22 };

const STILE = `
.lz-${COMPONENTE} .ss-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .ss-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .ss-due { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px; }
.lz-${COMPONENTE} .ss-due .btn { min-width: 0; padding-left: .45em; padding-right: .45em; font-size: .85rem; }
.lz-${COMPONENTE} .ss-scelta { display: grid; grid-template-columns: 7.5em 1fr; align-items: center; gap: 6px; margin: 2px 0; font-size: 14px; }
.lz-${COMPONENTE} .ss-cursore { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 8px; font-size: 14px; }
.lz-${COMPONENTE} .ss-cursore input { width: 100%; }
.lz-${COMPONENTE} .ss-cursore output { font-weight: 800; min-width: 2ch; text-align: right; }
.lz-${COMPONENTE} .ss-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .ss-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-neutro-testo); }
.lz-${COMPONENTE} .ss-righe div.giusto, .lz-${COMPONENTE} .ss-righe div.passa, .lz-${COMPONENTE} .ss-righe div.fermato { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .ss-righe div.sbagliato, .lz-${COMPONENTE} .ss-righe div.entrato_male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .ss-campi { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .ss-campi div { font-size: 14px; padding: 3px 8px; border-left: 5px solid var(--ka-linea); background: var(--ka-carta); border-radius: 0 6px 6px 0; }
.lz-${COMPONENTE} .ss-campi div.ss-testa { border: 0; background: none; padding: 6px 0 0; font-weight: 800; color: var(--ss-c); }
.lz-${COMPONENTE} .ss-campi div.scaduto, .lz-${COMPONENTE} .ss-campi div.rischio { background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .ss-campi b, .lz-${COMPONENTE} .ss-etichetta b { font-weight: 700; }
.lz-${COMPONENTE} .ss-meta { color: var(--ka-tenue); font-size: 13px; }
.lz-${COMPONENTE} .ss-etichetta p { margin: 4px 0; font-size: 14px; }
.lz-${COMPONENTE} .ss-pop { transform-box: fill-box; transform-origin: center; }
.lz-${COMPONENTE} .ss-email { font-size: 14px; padding: 6px 8px; border-radius: 8px; border: 1.5px solid var(--ka-linea); background: var(--ka-carta); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const trova = (lista, id, cosa) => {
  const x = (lista || []).find((y) => y.id === id);
  if (!x) throw new Error(`${COMPONENTE}: ${cosa} sconosciuto «${id}»`);
  return x;
};
export const stratoDi = (sc, id) => trova(sc.strati, id, "strato");
export const campoDi = (sc, id) => trova(sc.campi, id, "campo");
export const confidenzaDi = (sc, id) => trova(sc.confidenze, id, "livello di confidenza");
export const regolaDi = (sc, id) => trova(sc.regole, id, "regola");
export const fraseDi = (sc, id) => trova(sc.email.frasi, id, "frase");
export const azioneDi = (sc, id) => trova(sc.decidi.azioni, id, "azione");
/** Campi di uno strato nell'ordine dello scenario: prima quelli normali, poi quelli proposti solo nel passo «limiti». */
export function campiDelloStrato(sc, idStrato) {
  const tutti = sc.campi.filter((c) => c.strato === idStrato);
  return [...tutti.filter((c) => !c.regola), ...tutti.filter((c) => c.regola)];
}
/** Colore (ruolo della palette del kit) di uno strato: dallo scenario, errore chiaro se manca o non è della palette. */
export function coloreDi(sc, idStrato, kit) {
  const v = stratoDi(sc, idStrato).colore;
  if (typeof v !== "string" || !v) throw new Error(`${COMPONENTE}: manca il colore «scenario.strati[${idStrato}].colore»`);
  if (kit && !(v in kit.PALETTE)) throw new Error(`${COMPONENTE}: il colore «${v}» dello strato ${idStrato} non è un ruolo della palette del kit`);
  return v;
}
/** Età (mesi) dei campi arricchiti: dall'ultima raccolta o riverifica. */
export function etaArricchiti(s) {
  if (!(Number.isInteger(s.mesi) && Number.isInteger(s.riverificato) && s.riverificato <= s.mesi)) throw new Error(`${COMPONENTE}: mesi ${s.mesi} / riverificato ${s.riverificato}`);
  return s.mesi - s.riverificato;
}
export function scaduto(sc, idStrato, eta) {
  const lim = stratoDi(sc, idStrato).scadenza_mesi;
  return lim !== null && lim !== undefined && eta >= lim;
}

/**
 * Che cosa mostra la scheda: per ogni campo visibile (sì/no) e modo
 * (pieno | scaduto | vuoto | rischio). I campi con `regola` compaiono solo nel passo «limiti» dopo «Arricchisci»:
 * regola accesa = il cancello li ferma (affidabilità: resta un posto vuoto dichiarato; privacy: nulla);
 * regola spenta = entrano e sono «a rischio».
 */
export function statoScheda(sc, s) {
  const eta = etaArricchiti(s);
  return sc.campi.map((c) => {
    const lead = stratoDi(sc, c.strato).scadenza_mesi === null;
    if (c.regola) {
      if (s.passo !== "limiti" || !s.proposti) return { id: c.id, visibile: false, modo: null, eta };
      const accesa = !!s.regole[c.regola];
      if (accesa) return { id: c.id, visibile: regolaDi(sc, c.regola).id === "affidabilita", modo: "vuoto", eta };
      return { id: c.id, visibile: true, modo: "rischio", eta };
    }
    if (lead) return { id: c.id, visibile: true, modo: "pieno", eta: null };
    if (!s.arricchito) return { id: c.id, visibile: false, modo: null, eta };
    return { id: c.id, visibile: true, modo: scaduto(sc, c.strato, eta) ? "scaduto" : "pieno", eta };
  });
}
export function contaPerStrato(sc, s) {
  const vis = statoScheda(sc, s).filter((x) => x.visibile && x.modo !== "vuoto");
  return Object.fromEntries(sc.strati.map((st) => [st.id, vis.filter((x) => campoDi(sc, x.id).strato === st.id).length]));
}

/** Esito di una frase nell'email: un campo dedotto dal modello scritto «come fatto» è il rischio. */
export function esitoEmail(sc, idFrase) {
  const T = sc.testi;
  if (!idFrase) return { tipo: "attesa", classe: "neutro", testo: T.attesa_email, spiega: "" };
  const f = fraseDi(sc, idFrase);
  const c = campoDi(sc, f.campo);
  const inferenza = c.strato === "modello";
  if (f.modo !== "fatto" && f.modo !== "spunto") throw new Error(`${COMPONENTE}: modo della frase «${f.modo}»`);
  const val = { campo: c.nome, confidenza: c.confidenza ? confidenzaDi(sc, c.confidenza).nome : "" };
  if (inferenza && f.modo === "fatto") return { tipo: "rischio", classe: "male", testo: T.email_rischio, spiega: riempi(T.spiega_rischio, val) };
  if (inferenza) return { tipo: "tono", classe: "ok", testo: T.email_tono, spiega: riempi(T.spiega_tono, val) };
  return { tipo: "fatto", classe: "ok", testo: T.email_fatto, spiega: riempi(T.spiega_fatto, val) };
}

/** Esito del tempo che passa: campi arricchiti scaduti. */
export function esitoTempo(sc, s) {
  const T = sc.testi;
  const eta = etaArricchiti(s);
  const scaduti = statoScheda(sc, s).filter((x) => x.modo === "scaduto").map((x) => x.id);
  if (scaduti.length) return { tipo: "scaduto", classe: "avviso", scaduti, testo: riempi(scaduti.length === 1 ? T.tempo_scaduto_1 : T.tempo_scaduto, { n: eta, k: scaduti.length }) };
  if (s.riverificato > 0 && eta === 0) return { tipo: "riverificato", classe: "ok", scaduti, testo: T.tempo_riverificato };
  return { tipo: "fresco", classe: "ok", scaduti, testo: eta === 1 ? T.tempo_fresco_1 : riempi(T.tempo_fresco, { n: eta }) };
}

/** Esito delle regole dell'arricchimento: per ogni campo proposto, passa / fermato / entrato_male. */
export function esitoLimiti(sc, s) {
  const T = sc.testi;
  const righe = [];
  for (const c of sc.campi) {
    if (stratoDi(sc, c.strato).scadenza_mesi === null) continue;
    if (!c.regola) { righe.push({ campo: c.id, esito: "passa", testo: riempi(T.limiti_passa, { campo: c.nome }) }); continue; }
    const r = regolaDi(sc, c.regola);
    if (r.campo !== c.id) throw new Error(`${COMPONENTE}: la regola ${r.id} parla di ${r.campo}, non di ${c.id}`);
    righe.push(s.regole[r.id]
      ? { campo: c.id, esito: "fermato", regola: r.id, testo: riempi(T.limiti_fermato, { campo: c.nome, perche: r.perche }) }
      : { campo: c.id, esito: "entrato_male", regola: r.id, testo: riempi(T.limiti_entrato_male, { campo: c.nome, danno: r.danno }) });
  }
  const rischio = righe.filter((x) => x.esito === "entrato_male").length;
  const fermati = righe.filter((x) => x.esito === "fermato").length;
  if (!s.proposti) return { tipo: "attesa", classe: "neutro", righe: [], rischio: 0, fermati: 0, testo: T.attesa_limiti };
  const testo = rischio ? (rischio === 1 ? T.limiti_rischio_1 : riempi(T.limiti_rischio, { r: rischio })) : riempi(T.limiti_tutto_ok, { f: fermati });
  return { tipo: rischio ? "rischio" : "ok", classe: rischio ? "male" : "ok", righe, rischio, fermati, testo };
}

/** Testo breve dell'esito di una regola nel palco (il perché completo sta nella finestra 4). */
export function testoPalco(sc, riga) {
  const c = campoDi(sc, riga.campo);
  return riempi(riga.esito === "fermato" ? sc.testi.palco_fermato : sc.testi.palco_entrato, { campo: c.nome });
}
/**
 * L'azione giusta per un dato del «Decidi tu», ricavata dalle sue caratteristiche (non scritta nello scenario):
 * fuori scopo o vietato dai termini d'uso → fuori; più vecchio della scadenza del suo strato → riverifica;
 * dedotto dal modello → solo per il tono; altrimenti → come fatto.
 */
export function azioneGiusta(sc, d) {
  if (d.fuori_scopo || d.vietato_dai_termini) return "fuori";
  if (scaduto(sc, d.strato, d.eta_mesi)) return "riverifica";
  if (d.strato === "modello") return "tono";
  return "fatto";
}
export function perche(sc, d) {
  const T = sc.testi;
  const a = azioneGiusta(sc, d);
  if (a === "fuori") return d.fuori_scopo ? T.perche_fuori_scopo : T.perche_termini;
  if (a === "riverifica") return riempi(T.perche_riverifica, { eta: d.eta_mesi, scadenza: stratoDi(sc, d.strato).scadenza_mesi });
  return a === "tono" ? T.perche_tono : T.perche_fatto;
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.decidi.dati.map((d) => {
    const scelta = s.scelte[d.id] || "";
    const giusta = azioneGiusta(sc, d);
    const e = !scelta ? "vuoto" : scelta === giusta ? "giusto" : "sbagliato";
    const val = { dato: d.breve, azione: azioneDi(sc, giusta).nome, scelta: scelta ? azioneDi(sc, scelta).nome : "", perche: perche(sc, d) };
    return { dato: d.id, scelta, giusta, esito: e, testo: riempi(T[`ver_${e}`], val) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto : giuste === 1 ? riempi(T.ver_sintesi_1, { totali: n }) : riempi(T.ver_sintesi, { giuste, totali: n }) };
}
export function esitoStrati(sc, s) {
  const T = sc.testi;
  const n = contaPerStrato(sc, s);
  const [a, b, c] = sc.strati.map((x) => n[x.id]);
  if (!s.arricchito) return { classe: "neutro", testo: riempi(T.attesa_strati, { n: a }) };
  return { classe: "ok", testo: riempi(T.fatto_strati, { a, b, c }) };
}
export function testoEtichetta(sc, idCampo) {
  const c = campoDi(sc, idCampo);
  const st = stratoDi(sc, c.strato);
  return riempi(sc.testi.etichetta_aperta, { campo: c.nome, origine: st.nome, fiducia: st.fiducia });
}
/** Le righe dell'etichetta di un campo (finestra 2 in primo piano e finestra 4): [etichetta, valore]. */
export function righeEtichetta(sc, idCampo) {
  const E = sc.etichette;
  const c = campoDi(sc, idCampo);
  const st = stratoDi(sc, c.strato);
  return [
    [E.riga_valore, c.valore],
    [E.riga_origine, st.nome],
    [E.riga_data, st.data],
    [E.riga_confidenza, c.confidenza ? confidenzaDi(sc, c.confidenza).nome : E.confidenza_nessuna],
    [E.riga_scadenza, st.scadenza_mesi === null ? E.scadenza_nessuna : riempi(E.scadenza_mesi, { n: st.scadenza_mesi })],
    [E.riga_fiducia, st.fiducia],
    [E.riga_uso, st.uso],
  ];
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    titolo: { x: 10, y: 20 },
    strati: { x: 8, w: 380, y0: 30, testa: 24, riga: 21, riga_h: 19, pad: 6, gap: 6, x_testo: 16, meta_dx: 12, tacca_w: 8, tacca_h: 10, tacca_gap: 3, icona_r: 8 },
    origine: { x: 436, w: 156, h: 46 },
    cancello: { x: 408, w: 8, h: 32 },
    palco: { x: 8, y: 306, w: 584, h: 86, pad: 12 },
    contatori: { y: 334, h: 38, gap: 8 },
    email: { y_testa: 328, y_frase: 352, max: 556 },
    righello: { x0: 40, x1: 560, y: 360, tacca: 6, y_numeri: 382, y_mesi: 326, y_scadenza: 345 },
    limiti: { y1: 332, y2: 364, h: 26 },
    banda: { x: 8, y: 398, w: 584, h: 38 },
    decidi: { x: 12, w: 372, y0: 40, passo: 42, h: 28, r: 10 },
    vaschetta: { y: 314, h: 70, gap: 8, numero_dal_fondo: 6 },
    primo: { x: 24, y: 24, w: 552, h: 392, col_valore: 176, y_prima: 70, passo: 34 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }

/** Strati dall'alto in basso (l'ultimo dello scenario in cima): riquadro, intestazione e righe dei campi. */
export function geometriaStrati(sc) {
  const S = F.strati;
  let y = S.y0;
  const out = [...sc.strati].reverse().map((st) => {
    const campi = campiDelloStrato(sc, st.id);
    const h = S.testa + campi.length * S.riga + S.pad;
    const g = { id: st.id, x: S.x, y, w: S.w, h, righe: campi.map((c, k) => ({ campo: c.id, x: S.x + 6, y: y + S.testa + k * S.riga, w: S.w - 12, h: S.riga_h })) };
    y += h + S.gap;
    return g;
  });
  const fondo = out.at(-1).y + out.at(-1).h;
  if (fondo > F.palco.y - 2) throw new Error(`${COMPONENTE}: gli strati (${sc.campi.length} campi) non stanno sopra il palco (${fondo} > ${F.palco.y - 2})`);
  return out;
}
export function rigaDi(sc, idCampo) {
  for (const g of geometriaStrati(sc)) { const r = g.righe.find((x) => x.campo === idCampo); if (r) return r; }
  throw new Error(`${COMPONENTE}: campo senza riga «${idCampo}»`);
}
/** Riquadro d'origine (a destra) allineato al centro del suo strato. */
export function riquadroOrigine(sc, idStrato) {
  const g = geometriaStrati(sc).find((x) => x.id === idStrato);
  return { x: F.origine.x, y: g.y + (g.h - F.origine.h) / 2, w: F.origine.w, h: F.origine.h };
}
/** Cavo dall'origine allo strato (alla quota del centro dello strato). */
export function cavo(sc, idStrato) {
  const o = riquadroOrigine(sc, idStrato);
  const y = o.y + o.h / 2;
  return [{ x: o.x, y }, { x: F.strati.x + F.strati.w, y }];
}
/** Tracciato del volo di un campo: lungo il cavo, poi dentro la sua riga. */
export function segmentiVolo(sc, idCampo) {
  const c = campoDi(sc, idCampo);
  const [a, b] = cavo(sc, c.strato);
  const r = rigaDi(sc, idCampo);
  const arrivo = { x: r.x + r.w - 70, y: r.y + r.h / 2 };
  return [{ linea: [a, b] }, { cubica: [b, { x: b.x - 30, y: b.y }, { x: arrivo.x + 30, y: arrivo.y }, arrivo] }];
}
/** Frazione del tracciato di volo a cui sta il cancello (sul cavo). */
export function frazioneCancello(sc, idCampo, kit) {
  const tr = kit.tracciato(segmentiVolo(sc, idCampo));
  const [a] = cavo(sc, campoDi(sc, idCampo).strato);
  return (a.x - (F.cancello.x + F.cancello.w)) / tr.lunghezza;
}
/** Larghezza della parte destra di una riga (tacche della confidenza, età o «riverifica»), nel caso più largo. */
export function larghezzaMeta(sc, kit, idCampo) {
  const S = F.strati;
  const E = sc.etichette;
  const c = campoDi(sc, idCampo);
  const st = stratoDi(sc, c.strato);
  if (st.scadenza_mesi === null) return 0;
  const W = (t) => kit.larghezzaStimata(t, PX.testo, { grassetto: true });
  const varianti = [W(riempi(E.eta, { n: sc.parametri.mesi_max })), 2 * S.icona_r + 4 + W(E.scaduto)];
  if (!c.confidenza) varianti.push(W(st.data));
  if (c.confidenza) varianti.push(...sc.confidenze.map((x) => W(x.nome)));
  if (c.regola) varianti.push(W(c.regola === "privacy" ? E.fuori_scopo : E.come_fatto));
  const tacche = c.confidenza ? sc.confidenze.length * S.tacca_w + (sc.confidenze.length - 1) * S.tacca_gap + 4 : 0;
  return tacche + Math.max(...varianti);
}
/** Contatori per strato nel palco: tre pillole affiancate. */
export function riquadriContatori(sc) {
  const P = F.palco, K = F.contatori;
  const n = sc.strati.length;
  const w = (P.w - 2 * P.pad - (n - 1) * K.gap) / n;
  return sc.strati.map((st, i) => ({ id: st.id, x: P.x + P.pad + i * (w + K.gap), y: K.y, w, h: K.h }));
}
/** Vaschette del «Decidi tu» nel palco. */
export function riquadriVaschette(sc) {
  const P = F.palco, V = F.vaschetta;
  const n = sc.decidi.azioni.length;
  const w = (P.w - 2 * P.pad - (n - 1) * V.gap) / n;
  return sc.decidi.azioni.map((a, i) => ({ id: a.id, x: P.x + P.pad + i * (w + V.gap), y: V.y, w, h: V.h }));
}
/** Gettoni dei dati del «Decidi tu», sopra gli strati sbiaditi. */
export function riquadriDati(sc) {
  const D = F.decidi;
  return sc.decidi.dati.map((d, i) => ({ id: d.id, x: D.x, y: D.y0 + i * D.passo, w: D.w, h: D.h }));
}
/** Posizione del righello per un mese. */
export function xMese(sc, m) {
  const R = F.righello;
  return R.x0 + ((R.x1 - R.x0) * m) / sc.parametri.mesi_max;
}
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    email: { max: F.email.max, righe: 2, px: PX.testo },
    origine: { max: F.origine.w - 16 },
    vaschetta: { righe: 2 },
    primo: { max: F.primo.w - F.primo.col_valore - 20, righe: 2 },
  };
}

/** Etichette fisse della scena (per le prove di geometria): titolo, intestazioni, origini, righe, palco. */
export function geometriaEtichette(sc, kit) {
  const S = F.strati;
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: F.titolo.x, y: F.titolo.y, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  for (const g of geometriaStrati(sc)) {
    const st = stratoDi(sc, g.id);
    const testa = { x: g.x, y: g.y, w: g.w, h: S.testa };
    out.push({ id: `testa_${g.id}`, x: g.x + 30, y: g.y + 17, anchor: "start", testo: st.nome, px: PX.testo, grassetto: true, riquadro: box(testa) });
    out.push({ id: `fiducia_${g.id}`, x: g.x + g.w - 10, y: g.y + 17, anchor: "end", testo: st.fiducia_breve, px: PX.testo, riquadro: box(testa) });
    for (const r of g.righe) {
      const c = campoDi(sc, r.campo);
      const et = `${c.nome}:`;
      const wEt = kit.larghezzaStimata(et, PX.testo, { grassetto: true });
      out.push({ id: `et_${c.id}`, x: g.x + S.x_testo, y: r.y + 14.5, anchor: "start", testo: et, px: PX.testo, grassetto: true, riquadro: box(r) });
      out.push({ id: `val_${c.id}`, x: g.x + S.x_testo + wEt + 5, y: r.y + 14.5, anchor: "start", testo: c.valore, px: PX.testo, riquadro: box(r) });
      const wm = larghezzaMeta(sc, kit, c.id);
      if (wm) out.push({ id: `meta_${c.id}`, x: r.x + r.w - S.meta_dx - wm, y: r.y + 2, w: wm, h: r.h - 4, anchor: "riquadro", riquadro: box(r) });
    }
    const o = riquadroOrigine(sc, g.id);
    out.push({ id: `orig_${g.id}`, x: o.x + o.w / 2, y: o.y + 20, anchor: "middle", testo: st.origine, px: PX.nome, grassetto: true, riquadro: box(o) });
    out.push({ id: `orig_sotto_${g.id}`, x: o.x + o.w / 2, y: o.y + 38, anchor: "middle", testo: st.origine_sotto, px: PX.testo, riquadro: box(o) });
  }
  // palco: contatori (passi strati/etichette)
  out.push({ id: "titolo_contatori", x: F.palco.x + F.palco.pad, y: F.contatori.y - 8, anchor: "start", testo: E.titolo_contatori, px: PX.testo, grassetto: true, alternativa: "palco_strati" });
  for (const r of riquadriContatori(sc)) {
    out.push({ id: `cont_${r.id}`, x: r.x + 26, y: r.y + 24, anchor: "start", testo: stratoDi(sc, r.id).origine, px: PX.testo, grassetto: true, riquadro: box(r), alternativa: "palco_strati" });
    out.push({ id: `cont_n_${r.id}`, x: r.x + r.w - 10, y: r.y + 27, anchor: "end", testo: "8", px: PX.numero, grassetto: true, riquadro: box(r), alternativa: "palco_strati" });
  }
  // palco: righello (passo tempo)
  out.push({ id: "mesi_scena", x: F.palco.x + F.palco.pad, y: F.righello.y_mesi, anchor: "start", testo: riempi(E.mesi_scena, { n: sc.parametri.mesi_max }), px: PX.testo, grassetto: true, alternativa: "palco_tempo" });
  for (const m of [0, sc.parametri.mesi_max / 2, sc.parametri.mesi_max]) out.push({ id: `num_${m}`, x: xMese(sc, m), y: F.righello.y_numeri, anchor: "middle", testo: String(m), px: PX.testo, alternativa: "palco_tempo" });
  // palco: regole (passo limiti)
  sc.regole.forEach((r, i) => out.push({ id: `regola_${r.id}`, x: F.palco.x + F.palco.pad, y: (i ? F.limiti.y2 : F.limiti.y1) + 18, anchor: "start", testo: r.nome, px: PX.testo, grassetto: true, alternativa: "palco_limiti" }));
  return out;
}
export function riquadroEtichetta(e, kit) {
  if (e.anchor === "riquadro") return { x0: e.x, x1: e.x + e.w, y0: e.y, y1: e.y + e.h };
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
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
  const P = sc.parametri;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const SBIADITO = String(kit.SCENA.sbiadito);
  const SFONDO = String(P.opacita_sfondo_decidi);
  const S = F.strati;
  const col = Object.fromEntries(sc.strati.map((st) => [st.id, coloreDi(sc, st.id, kit)]));
  const geo = geometriaStrati(sc);
  const etichette = geometriaEtichette(sc, kit);
  const etDi = (id) => { const e = etichette.find((x) => x.id === id); if (!e) throw new Error(`${COMPONENTE}: etichetta «${id}»`); return e; };
  const scrivi = (id, extra = {}) => { const e = etDi(id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };

  const iniziale = () => ({ passo: "strati", arricchito: false, aperta: "", frase: "", mesi: 0, riverificato: 0, regole: Object.fromEntries(sc.regole.map((r) => [r.id, true])), proposti: false, scelte: {}, verificato: false });
  const s = iniziale();
  let corsa = 0; // ogni azione animata apre una «corsa»: dopo ogni await si continua solo se è ancora quella corrente
  let primo = null;
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const campiNormali = sc.campi.filter((c) => !c.regola);
  const cursore = h("input", { type: "range", min: "0", max: String(P.mesi_max), step: "1", value: "0", "aria-label": E.mesi, oninput: (e) => cambiaMesi(Number(e.target.value)) });
  const uscitaMesi = h("output", {}, "0");
  const interr = Object.fromEntries(sc.regole.map((r) => [r.id, interruttore(r.nome, (v) => cambiaRegola(r.id, v))]));
  const gruppi = {
    strati: h("div", { class: "ss-gruppo" }, btn(E.arricchisci, () => arricchisci(), true), btn(E.da_capo, () => daCapo())),
    etichette: h("div", { class: "ss-gruppo" }, h("h4", {}, E.apri_etichetta), h("div", { class: "ss-due" }, ...campiNormali.map((c) => btn(c.nome, () => apriEtichetta(c.id))))),
    email: h("div", { class: "ss-gruppo" }, h("h4", {}, E.titolo_email), ...sc.email.frasi.map((f) => btn(f.bottone, () => mettiInEmail(f.id)))),
    tempo: h("div", { class: "ss-gruppo" }, h("label", { class: "ss-cursore" }, h("span", {}, E.mesi), uscitaMesi), cursore, btn(E.riverifica, () => riverifica(), true)),
    limiti: h("div", { class: "ss-gruppo" }, h("h4", {}, E.titolo_regole), ...Object.values(interr).map((x) => x.nodo), btn(E.arricchisci, () => proponi(), true)),
    decidi: h("div", { class: "ss-gruppo" }, h("h4", {}, E.titolo_decidi)),
  };
  const tendine = {};
  sc.decidi.dati.forEach((d, i) => {
    const sel = h("select", { class: "scelta", "aria-label": `${i + 1}. ${d.testo}`, onchange: (e) => scegli(d.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.decidi.azioni.map((a) => h("option", { value: a.id }, a.breve)));
    tendine[d.id] = sel;
    gruppi.decidi.append(h("label", { class: "ss-scelta" }, h("span", {}, `${i + 1}. ${d.breve}`), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => controlla(), true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const V = {};
  V.titolo = scrivi("titolo", { fill: C("tenue") });

  // icone (forme, nessun carattere speciale): documento per la fonte, «?» per il modello, iniziale per il lead
  function icona(idStrato, cx, cy, ruolo = col[idStrato]) {
    const r = S.icona_r;
    const g = s_("g", {});
    if (idStrato === "fonte") {
      g.append(s_("path", { d: `M${cx - 6},${cy - 8} h8 l4,4 v12 h-12 z`, fill: C("carta"), stroke: C(ruolo, "testo"), "stroke-width": 1.5 }),
        s_("path", { d: `M${cx - 3},${cy - 1} h6 M${cx - 3},${cy + 3} h6`, stroke: C(ruolo, "testo"), "stroke-width": 1.3 }));
    } else {
      g.append(s_("circle", { cx, cy, r, fill: C(ruolo, "testo") }));
      g.append(tx({ x: cx, y: cy + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, idStrato === "modello" ? E.icona_ipotesi : sc.lead.iniziale));
    }
    return g;
  }
  function orologio(cx, cy) {
    return s_("g", {}, s_("circle", { cx, cy, r: S.icona_r, fill: C("carta"), stroke: C("avviso", "testo"), "stroke-width": 1.8 }),
      s_("path", { d: `M${cx},${cy - 5} V${cy} L${cx + 4},${cy + 2}`, fill: "none", stroke: C("avviso", "testo"), "stroke-width": 1.8, "stroke-linecap": "round" }));
  }

  // cavi, cancelli e riquadri d'origine
  V.cavi = {};
  V.cancelli = {};
  V.origini = {};
  const gCavi = s_("g", {});
  const gOrigini = s_("g", {});
  for (const st of sc.strati) {
    const [a, b] = cavo(sc, st.id);
    const linea = s_("path", { d: `M${a.x},${a.y} L${b.x},${b.y}`, stroke: C(col[st.id]), "stroke-width": 3, "stroke-linecap": "round" });
    gCavi.append(linea);
    V.cavi[st.id] = linea;
    const o = riquadroOrigine(sc, st.id);
    const g = s_("g", {}, s_("rect", { x: o.x, y: o.y, width: o.w, height: o.h, rx: 10, fill: C(col[st.id], "chiaro"), stroke: C(col[st.id]), "stroke-width": 2 }),
      scrivi(`orig_${st.id}`, { fill: C(col[st.id], "testo") }), scrivi(`orig_sotto_${st.id}`, { fill: C(col[st.id], "testo") }));
    gOrigini.append(g);
    V.origini[st.id] = g;
  }
  for (const r of sc.regole) {
    const st = campoDi(sc, r.campo).strato;
    const [a] = cavo(sc, st);
    const K = F.cancello;
    const sbarra = s_("rect", { x: K.x, y: a.y - K.h / 2, width: K.w, height: K.h, rx: 3, fill: C("ok", "testo"), stroke: C("carta"), "stroke-width": 1.5 });
    const g = s_("g", { opacity: 0 }, sbarra);
    gCavi.append(g);
    V.cancelli[r.id] = { g, sbarra };
  }

  // strati: riquadro, intestazione, righe dei campi (pieno / scaduto / vuoto / rischio)
  V.strati = {};
  V.righe = {};
  const gStrati = s_("g", {});
  for (const g of geo) {
    const c0 = col[g.id];
    const fondo = s_("rect", { x: g.x, y: g.y, width: g.w, height: g.h, rx: 10, fill: C(c0, "chiaro"), stroke: C(c0), "stroke-width": 2 });
    const testa = s_("g", {}, icona(g.id, g.x + 16, g.y + 12), scrivi(`testa_${g.id}`, { fill: C(c0, "testo") }), scrivi(`fiducia_${g.id}`, { fill: C("tenue"), "font-weight": 600 }));
    const corpo = s_("g", { class: "ss-corpo" }, fondo, testa);
    const gr = s_("g", {}, corpo);
    gStrati.append(gr);
    V.strati[g.id] = { g: gr, corpo, fondo };
    for (const r of g.righe) {
      const c = campoDi(sc, r.campo);
      const vuota = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 6, fill: "none", stroke: C(c0), "stroke-width": 1.2, "stroke-dasharray": "4 3" });
      const piena = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 6, fill: C("carta"), stroke: C(c0), "stroke-width": 1.2 });
      const et = scrivi(`et_${c.id}`, { fill: C(c0, "testo") });
      const val = scrivi(`val_${c.id}`, { fill: C("inchiostro") });
      const meta = s_("g", {});
      const pieno = s_("g", { opacity: 0, class: "ss-pop" }, piena, et, val, meta);
      const vuotoTesto = tx({ x: r.x + r.w - S.meta_dx, y: r.y + 14.5, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, E.vuoto_nessuna_fonte);
      const vuotoG = s_("g", { opacity: 0 }, scrivi(`et_${c.id}`, { fill: C("tenue") }), vuotoTesto);
      gStrati.append(vuota, pieno, vuotoG);
      V.righe[c.id] = { vuota, piena, pieno, et, val, meta, vuotoG, r, colore: c0 };
    }
  }

  // palco: contatori, email, righello, regole, vaschette
  const PA = F.palco;
  V.palcoFondo = s_("rect", { x: PA.x, y: PA.y, width: PA.w, height: PA.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.pStrati = s_("g", {}, scrivi("titolo_contatori", { fill: C("tenue") }));
  V.contatori = {};
  for (const r of riquadriContatori(sc)) {
    const c0 = col[r.id];
    const n = tx({ x: r.x + r.w - 10, y: r.y + 27, "text-anchor": "end", "font-size": PX.numero, "font-weight": 800, fill: C(c0, "testo") }, "0");
    const g = s_("g", {}, s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C(c0, "chiaro"), stroke: C(c0), "stroke-width": 1.5 }),
      icona(r.id, r.x + 14, r.y + r.h / 2), scrivi(`cont_${r.id}`, { fill: C(c0, "testo") }), n);
    V.pStrati.append(g);
    V.contatori[r.id] = { g, n, valore: 0 };
  }
  const EM = F.email;
  V.emailTesta = tx({ x: PA.x + PA.pad, y: EM.y_testa, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, sc.email.testa);
  V.emailFrase = s_("g", {});
  V.emailBordo = s_("rect", { x: PA.x + 4, y: PA.y + 4, width: PA.w - 8, height: PA.h - 8, rx: 10, fill: "none", stroke: C("linea"), "stroke-width": 2 });
  V.pEmail = s_("g", {}, V.emailBordo, V.emailTesta, V.emailFrase);
  const RG = F.righello;
  V.mesiScena = tx({ x: PA.x + PA.pad, y: RG.y_mesi, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, riempi(E.mesi_scena, { n: 0 }));
  const tacche = [];
  for (let m = 0; m <= P.mesi_max; m++) tacche.push(`M${xMese(sc, m)},${RG.y - RG.tacca / 2} V${RG.y + RG.tacca / 2}`);
  V.scadenza = s_("g", {});
  V.marcatore = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: 8, fill: C("agente"), stroke: C("carta"), "stroke-width": 2 }));
  V.pTempo = s_("g", {}, V.mesiScena, s_("path", { d: `M${RG.x0},${RG.y} H${RG.x1}`, stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" }),
    s_("path", { d: tacche.join(" "), stroke: C("tenue"), "stroke-width": 1.5 }),
    ...[0, P.mesi_max / 2, P.mesi_max].map((m) => scrivi(`num_${m}`, { fill: C("tenue") })), V.scadenza, V.marcatore);
  V.pLimiti = s_("g", {});
  V.esitiRegole = {};
  sc.regole.forEach((r, i) => {
    const nome = scrivi(`regola_${r.id}`, { fill: C("inchiostro") });
    const esito = s_("g", {});
    V.pLimiti.append(nome, esito);
    V.esitiRegole[r.id] = { nome, esito, y: i ? F.limiti.y2 : F.limiti.y1 };
  });
  V.pDecidi = s_("g", {});
  V.vaschette = {};
  for (const r of riquadriVaschette(sc)) {
    const a = azioneDi(sc, r.id);
    const righe = kit.aCapoPx(a.nome, PX.testo, r.w - 16, { grassetto: true });
    const n = tx({ x: r.x + r.w / 2, y: r.y + r.h - F.vaschetta.numero_dal_fondo, "text-anchor": "middle", "font-size": PX.numero, "font-weight": 800, fill: C("tenue") }, "0");
    const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 1.5 });
    const g = s_("g", {}, fondo, tx({ x: r.x + r.w / 2, y: r.y + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, righe), n);
    V.pDecidi.append(g);
    V.vaschette[r.id] = { g, n, fondo, r, valore: 0 };
  }
  V.dati = {};
  V.gDati = s_("g", { opacity: 0 });
  sc.decidi.dati.forEach((d, i) => {
    const r = riquadriDati(sc)[i];
    const c0 = col[d.strato];
    const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C(c0, "chiaro"), stroke: C(c0), "stroke-width": 1.5 });
    const numero = s_("g", {}, s_("circle", { cx: r.x + 16, cy: r.y + r.h / 2, r: F.decidi.r, fill: C(c0, "testo") }),
      tx({ x: r.x + 16, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(i + 1)));
    const testo = tx({ x: r.x + 34, y: r.y + r.h / 2 + 5, "font-size": PX.testo, "font-weight": 700, fill: C(c0, "testo") }, d.testo);
    const g = s_("g", {}, fondo, numero, testo);
    V.gDati.append(g);
    V.dati[d.id] = { g, fondo, testo, r, colore: c0 };
  });
  V.gPalco = s_("g", {}, V.palcoFondo, V.pStrati, V.pEmail, V.pTempo, V.pLimiti, V.pDecidi);
  // banda
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(V.titolo, gCavi, gStrati, gOrigini, V.gDati, V.gPalco, V.bandaFondo, V.bandaTesto, V.volanti);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function disegnaMeta(idCampo, stato, eta) {
    const v = V.righe[idCampo];
    const c = campoDi(sc, idCampo);
    const r = v.r;
    v.meta.replaceChildren();
    const st = stratoDi(sc, c.strato);
    if (st.scadenza_mesi === null) return;
    const xd = r.x + r.w - S.meta_dx;
    const yb = r.y + 14.5;
    const cy = r.y + r.h / 2;
    let testo, ruolo = "tenue", simbolo;
    if (stato === "rischio") { testo = c.regola === "privacy" ? E.fuori_scopo : E.come_fatto; ruolo = "errore"; }
    else if (stato === "scaduto") { testo = E.scaduto; ruolo = "avviso"; simbolo = "orologio"; }
    else if (s.passo === "tempo") testo = eta === 1 ? E.eta_1 : riempi(E.eta, { n: eta });
    else if (c.confidenza) testo = confidenzaDi(sc, c.confidenza).nome;
    else testo = st.data;
    const w = kit.larghezzaStimata(testo, PX.testo, { grassetto: true });
    v.meta.append(tx({ x: xd, y: yb, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C(ruolo === "tenue" ? "tenue" : ruolo, ruolo === "tenue" ? "tinta" : "testo") }, testo));
    let x = xd - w - 4;
    if (simbolo === "orologio") { v.meta.append(orologio(x - S.icona_r, cy)); x -= 2 * S.icona_r + 4; }
    if (c.confidenza && stato !== "rischio") {
      const liv = confidenzaDi(sc, c.confidenza).tacche;
      for (let k = sc.confidenze.length - 1; k >= 0; k--) {
        const xt = x - S.tacca_w - (sc.confidenze.length - 1 - k) * (S.tacca_w + S.tacca_gap);
        v.meta.append(s_("rect", { x: xt, y: cy - S.tacca_h / 2, width: S.tacca_w, height: S.tacca_h, rx: 2, fill: k < liv ? C(v.colore, "testo") : C("carta"), stroke: C(v.colore), "stroke-width": 1.2 }));
      }
    }
  }
  function mostraRiga(idCampo, modo, eta) {
    const v = V.righe[idCampo];
    const c = campoDi(sc, idCampo);
    const ruolo = modo === "rischio" ? "errore" : modo === "scaduto" ? "avviso" : null;
    v.pieno.style.setProperty("opacity", modo && modo !== "vuoto" ? "1" : "0");
    v.vuotoG.style.setProperty("opacity", modo === "vuoto" ? "1" : "0");
    v.vuota.style.setProperty("opacity", c.regola && !modo ? "0" : "1");
    v.piena.style.setProperty("fill", ruolo ? C(ruolo, "chiaro") : C("carta"));
    v.piena.style.setProperty("stroke", ruolo ? C(ruolo, "testo") : C(v.colore));
    if (modo && modo !== "vuoto") disegnaMeta(idCampo, modo, eta);
  }
  function disegnaScheda() {
    for (const x of statoScheda(sc, s)) mostraRiga(x.id, x.visibile ? x.modo : null, x.eta);
  }
  function scriviContatori(n) {
    for (const st of sc.strati) { V.contatori[st.id].n.textContent = String(n[st.id]); V.contatori[st.id].valore = n[st.id]; }
  }
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    if (!testo) return;
    const L = limiti().banda;
    const rr = kit.aCapoPx(testo, L.px, L.max, { grassetto: true }).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (rr.length === 1 ? 24 : 15), "font-size": L.px, "font-weight": 700, fill: C(ruolo, "testo") }, rr));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviFrase(idFrase) {
    V.emailFrase.replaceChildren();
    const L = limiti().email;
    const testo = idFrase ? fraseDi(sc, idFrase).testo : sc.email.vuota;
    const rr = kit.aCapoPx(testo, L.px, L.max).slice(0, L.righe);
    V.emailFrase.append(tx({ x: PA.x + PA.pad, y: EM.y_frase, "font-size": L.px, "font-weight": idFrase ? 600 : 500, fill: C(idFrase ? "inchiostro" : "tenue") }, rr));
    const e = esitoEmail(sc, idFrase);
    V.emailBordo.style.setProperty("stroke", e.tipo === "rischio" ? C("errore", "testo") : e.tipo === "attesa" ? C("linea") : C("ok"));
  }
  function disegnaRighello() {
    const RG2 = F.righello;
    R.posiziona(V.marcatore, { x: xMese(sc, s.mesi), y: RG2.y });
    V.mesiScena.textContent = riempi(E.mesi_scena, { n: s.mesi });
    V.scadenza.replaceChildren();
    const lim = Math.min(...sc.strati.filter((x) => x.scadenza_mesi !== null).map((x) => x.scadenza_mesi));
    const m = s.riverificato + lim;
    if (m <= P.mesi_max) {
      const x = xMese(sc, m);
      V.scadenza.append(s_("path", { d: `M${x},${RG2.y - 10} V${RG2.y + 10}`, stroke: C("avviso", "testo"), "stroke-width": 3 }),
        tx({ x: Math.min(Math.max(x, PA.x + 80), PA.x + PA.w - 80), y: RG2.y_scadenza, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("avviso", "testo") }, E.scadenza_scena));
    }
  }
  function disegnaEsitiRegole(mostra) {
    const e = esitoLimiti(sc, s);
    for (const r of sc.regole) {
      const v = V.esitiRegole[r.id];
      v.nome.setAttribute("fill", s.regole[r.id] ? C("ok", "testo") : C("tenue"));
      v.esito.replaceChildren();
      V.cancelli[r.id].g.setAttribute("opacity", s.passo === "limiti" ? (s.regole[r.id] ? "1" : SBIADITO) : "0");
      V.cancelli[r.id].sbarra.style.setProperty("fill", s.regole[r.id] ? C("ok", "testo") : C("neutro"));
      if (!mostra || !s.proposti) continue;
      const riga = e.righe.find((x) => x.regola === r.id);
      const testo = testoPalco(sc, riga);
      const ruolo = riga.esito === "fermato" ? "ok" : "errore";
      const w = kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 16;
      const x0 = PA.x + PA.w - PA.pad - w;
      v.esito.append(s_("rect", { x: x0, y: v.y, width: w, height: F.limiti.h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 }),
        tx({ x: x0 + 8, y: v.y + 18, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, testo));
    }
  }
  function disegnaPalco() {
    const p = s.passo;
    const vis = { strati: p === "strati" || p === "etichette", email: p === "email", tempo: p === "tempo", limiti: p === "limiti", decidi: p === "decidi" };
    V.pStrati.setAttribute("opacity", vis.strati ? "1" : "0");
    V.pEmail.setAttribute("opacity", vis.email ? "1" : "0");
    V.pTempo.setAttribute("opacity", vis.tempo ? "1" : "0");
    V.pLimiti.setAttribute("opacity", vis.limiti ? "1" : "0");
    V.pDecidi.setAttribute("opacity", vis.decidi ? "1" : "0");
    V.gDati.setAttribute("opacity", vis.decidi ? "1" : "0");
    // primo piano e contesto: nel «Decidi tu» gli strati sbiadiscono sotto i dati da decidere
    for (const g of [...Object.values(V.strati).map((x) => x.g), gCavi, gOrigini]) g.style.setProperty("opacity", vis.decidi ? SFONDO : "1");
    for (const id of Object.keys(V.righe)) { const g = [V.righe[id].vuota, V.righe[id].pieno, V.righe[id].vuotoG]; for (const el of g) el.setAttribute("visibility", vis.decidi ? "hidden" : "visible"); }
    scriviContatori(contaPerStrato(sc, s));
    scriviFrase(s.frase);
    disegnaRighello();
    disegnaEsitiRegole(true);
    for (const v of Object.values(V.vaschette)) { v.valore = 0; v.n.textContent = "0"; v.fondo.style.setProperty("fill", C("neutro", "chiaro")); }
    for (const v of Object.values(V.dati)) { v.fondo.style.setProperty("fill", C(v.colore, "chiaro")); v.fondo.style.setProperty("stroke", C(v.colore)); v.testo.style.setProperty("fill", C(v.colore, "testo")); }
  }
  function esitoCorrente() {
    if (s.passo === "strati") return esitoStrati(sc, s);
    if (s.passo === "etichette") return s.aperta ? { classe: "neutro", testo: testoEtichetta(sc, s.aperta) } : { classe: "neutro", testo: T.attesa_etichette };
    if (s.passo === "email") return esitoEmail(sc, s.frase);
    if (s.passo === "tempo") return esitoTempo(sc, s);
    if (s.passo === "limiti") return esitoLimiti(sc, s);
    if (s.verificato) { const v = verifica(sc, s); return { classe: v.giuste === v.totali ? "ok" : "avviso", testo: v.sintesi }; }
    return { classe: "neutro", testo: E.titolo_decidi };
  }
  /** Disegna, senza animazioni, lo stato corrente. */
  function disegnaFermo() {
    nuovaCorsa();
    if (primo) { primo.g.remove(); primo = null; }
    cam.style.removeProperty("opacity");
    V.volanti.replaceChildren();
    disegnaScheda();
    disegnaPalco();
    const e = esitoCorrente();
    scriviBanda(e.testo, e.classe);
    aggiornaComandi();
    disegnaDestra();
  }
  /** ④: esito, poi i dettagli del passo e la scheda strato per strato (stessi colori della scena). */
  function disegnaDestra() {
    const e = esitoCorrente();
    const figli = [h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo))];
    if (s.passo === "decidi") {
      if (s.verificato) figli.push(h("div", { class: "ss-righe" }, ...verifica(sc, s).righe.map((r) => h("div", { class: r.esito }, r.testo))));
      else figli.push(h("h4", {}, E.titolo_dati), h("div", { class: "ss-righe" }, ...sc.decidi.dati.map((d, i) => h("div", {}, `${i + 1}. ${d.testo}`))));
      destra.replaceChildren(...figli);
      return;
    }
    if (s.passo === "etichette" && s.aperta) {
      const c = campoDi(sc, s.aperta);
      figli.push(h("h4", {}, `${E.titolo_etichetta}: ${c.nome}`), h("div", { class: "ss-etichetta" }, ...righeEtichetta(sc, s.aperta).map(([k, v]) => h("p", {}, h("b", {}, `${k}: `), v))));
    }
    if (s.passo === "email" && s.frase) figli.push(h("p", { class: "ss-email" }, fraseDi(sc, s.frase).testo), h("p", {}, esitoEmail(sc, s.frase).spiega));
    if (s.passo === "limiti" && s.proposti) figli.push(h("div", { class: "ss-righe" }, ...esitoLimiti(sc, s).righe.map((r) => h("div", { class: r.esito }, r.testo))));
    figli.push(h("h4", {}, E.titolo_dettaglio));
    const stato = new Map(statoScheda(sc, s).map((x) => [x.id, x]));
    const lista = h("div", { class: "ss-campi" });
    for (const g of geo) {
      const st = stratoDi(sc, g.id);
      const campi = g.righe.map((r) => stato.get(r.campo)).filter((x) => x.visibile && x.modo !== "vuoto");
      if (!campi.length) continue;
      const t = h("div", { class: "ss-testa" }, st.nome);
      t.style.setProperty("--ss-c", C(col[g.id], "testo"));
      lista.append(t);
      for (const x of campi) {
        const c = campoDi(sc, x.id);
        const meta = c.confidenza ? [riempi(E.confidenza_dettaglio, { c: confidenzaDi(sc, c.confidenza).nome })] : [st.fiducia_breve];
        if (x.eta !== null && s.passo === "tempo") meta.push(x.eta === 1 ? E.eta_1 : riempi(E.eta, { n: x.eta }));
        if (x.modo === "scaduto") meta.push(E.scaduto);
        if (x.modo === "rischio") meta.push(c.regola === "privacy" ? E.fuori_scopo : E.come_fatto);
        const d = h("div", { class: x.modo === "scaduto" || x.modo === "rischio" ? x.modo : "" }, h("b", {}, `${c.nome}: `), c.valore, h("span", { class: "ss-meta" }, ` · ${meta.join(" · ")}`));
        d.style.setProperty("border-left-color", C(col[g.id]));
        lista.append(d);
      }
    }
    figli.push(lista);
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    cursore.value = String(s.mesi);
    uscitaMesi.textContent = String(s.mesi);
    for (const [id, x] of Object.entries(interr)) x.inp.checked = !!s.regole[id];
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }

  // ------------------------------------------------ voli
  async function volo(c, idCampo, ruolo, opz = {}) {
    const tr = kit.tracciato(segmentiVolo(sc, idCampo));
    const punto = s_("circle", { cx: 0, cy: 0, r: 7, fill: C(ruolo), stroke: C("carta"), "stroke-width": 2 });
    R.posiziona(punto, tr.punto(0));
    V.volanti.append(punto);
    let ok;
    if (opz.respinto) ok = await R.rimbalza(punto, tr, { fino: opz.fino, suUrto: opz.suUrto });
    else ok = await R.viaggia(punto, tr);
    punto.remove();
    return viva(c, ok);
  }
  async function arrivoRiga(c, idCampo, modo, eta) {
    mostraRiga(idCampo, modo, eta);
    const ok = await R.anima(V.righe[idCampo].pieno, [{ opacity: 0, scale: "0.7" }, { opacity: 1, scale: "1" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
    return viva(c, ok);
  }
  async function contaStrato(c, id, a) {
    const v = V.contatori[id];
    const da = v.valore;
    v.valore = a;
    return viva(c, await R.contatore(v.n, da, a, { durata: D.media }));
  }

  // ------------------------------------------------ passo 1: arricchire
  async function arricchisci() {
    s.arricchito = false;
    disegnaFermo();
    const c = corsa;
    s.arricchito = true;
    for (const st of sc.strati.filter((x) => x.scadenza_mesi !== null)) {
      const campi = campiDelloStrato(sc, st.id).filter((x) => !x.regola);
      scriviBanda(campi.length === 1 ? riempi(T.arricchisce_strato_1, { strato: st.nome }) : riempi(T.arricchisce_strato, { strato: st.nome, n: campi.length }), "neutro");
      R.pulsa(V.origini[st.id], { scala: 1.05 });
      for (const x of campi) {
        if (!(await volo(c, x.id, col[st.id]))) return;
        if (!(await arrivoRiga(c, x.id, "pieno", 0))) return;
        if (!(await contaStrato(c, st.id, V.contatori[st.id].valore + 1))) return;
        if (!viva(c, await R.attendi(P.ms_pausa))) return;
      }
      if (!viva(c, await R.pulsa(V.strati[st.id].corpo, { scala: 1.02 }))) return;
    }
    const e = esitoStrati(sc, s);
    scriviBanda(e.testo, e.classe);
    disegnaDestra();
  }
  function daCapo() { s.arricchito = false; disegnaFermo(); }

  // ------------------------------------------------ passo 2: etichette in primo piano
  function apriEtichetta(id) {
    const stessa = s.aperta === id && primo;
    disegnaFermo();
    if (stessa) { s.aperta = ""; disegnaFermo(); return; }
    s.aperta = id;
    const c = campoDi(sc, id);
    const c0 = col[c.strato];
    const r = rigaDi(sc, id);
    const PP = F.primo;
    const L = limiti().primo;
    primo = R.primoPiano(SV.sopra, {
      da: r, a: PP, ruolo: c0, sfondo: [cam],
      costruisci: (g, box) => {
        g.append(icona(c.strato, box.x + 28, box.y + 30), tx({ x: box.x + 44, y: box.y + 36, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(c0, "testo") }, `${E.titolo_etichetta}: ${c.nome}`));
        let y = box.y + PP.y_prima;
        for (const [k, v] of righeEtichetta(sc, id)) {
          const rr = kit.aCapoPx(v, PX.testo, L.max).slice(0, L.righe);
          g.append(tx({ x: box.x + 20, y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, k),
            tx({ x: box.x + PP.col_valore, y, "font-size": PX.testo, "font-weight": k === E.riga_fiducia ? 800 : 600, fill: C(k === E.riga_fiducia ? c0 : "inchiostro", k === E.riga_fiducia ? "testo" : "tinta") }, rr));
          if (k === E.riga_confidenza && c.confidenza) {
            const liv = confidenzaDi(sc, c.confidenza).tacche;
            const x0 = box.x + PP.col_valore + kit.larghezzaStimata(v, PX.testo, { grassetto: true }) + 10;
            sc.confidenze.forEach((_, j) => g.append(s_("rect", { x: x0 + j * (S.tacca_w + S.tacca_gap), y: y - S.tacca_h, width: S.tacca_w, height: S.tacca_h, rx: 2, fill: j < liv ? C(c0, "testo") : C("carta"), stroke: C(c0), "stroke-width": 1.2 })));
          }
          y += PP.passo + (rr.length - 1) * 18;
        }
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 16, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriEtichetta(id));
    scriviBanda(testoEtichetta(sc, id), "neutro");
    disegnaDestra();
  }

  // ------------------------------------------------ passo 3: un campo nell'email
  async function mettiInEmail(idFrase) {
    s.frase = "";
    disegnaFermo();
    const c = corsa;
    const f = fraseDi(sc, idFrase);
    const campo = campoDi(sc, f.campo);
    const da = rigaDi(sc, f.campo);
    const a = { x: PA.x + PA.pad + 40, y: EM.y_frase - 4 };
    const p0 = { x: da.x + da.w - 60, y: da.y + da.h / 2 };
    const tr = kit.tracciato([{ cubica: [p0, { x: p0.x, y: p0.y + 60 }, { x: a.x + 60, y: a.y - 60 }, a] }]);
    const gettone = s_("g", {}, s_("rect", { x: -44, y: -11, width: 88, height: 22, rx: 8, fill: C(col[campo.strato], "testo"), stroke: C("carta"), "stroke-width": 2 }),
      tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, campo.nome));
    R.posiziona(gettone, p0);
    V.volanti.append(gettone);
    R.pulsa(V.righe[f.campo].pieno, { scala: 1.04 });
    if (!viva(c, await R.viaggia(gettone, tr, { durata: D.viaggio }))) return;
    gettone.remove();
    s.frase = idFrase;
    scriviFrase(idFrase);
    if (!viva(c, await R.anima(V.emailFrase, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return;
    const e = esitoEmail(sc, idFrase);
    if (e.tipo === "rischio") { R.scuoti(V.pEmail); R.pulsa(V.righe[f.campo].pieno, { scala: 1.06 }); }
    scriviBanda(e.testo, e.classe);
    disegnaDestra();
  }

  // ------------------------------------------------ passo 4: il tempo passa
  function cambiaMesi(m) {
    const prima = new Set(esitoTempo(sc, s).scaduti);
    s.mesi = m;
    if (s.riverificato > s.mesi) s.riverificato = s.mesi;
    disegnaFermo();
    const ora = esitoTempo(sc, s).scaduti;
    for (const id of ora) if (!prima.has(id)) R.pulsa(V.righe[id].pieno, { scala: 1.05 });
  }
  async function riverifica() {
    const scaduti = esitoTempo(sc, s).scaduti;
    disegnaFermo();
    const c = corsa;
    const daRifare = statoScheda(sc, s).filter((x) => x.visibile && x.eta !== null).map((x) => x.id);
    s.riverificato = s.mesi;
    for (const id of daRifare) {
      const st = campoDi(sc, id).strato;
      R.pulsa(V.origini[st], { scala: 1.04 });
      if (!(await volo(c, id, col[st]))) return;
      if (!(await arrivoRiga(c, id, "pieno", 0))) return;
    }
    if (!viva(c, true)) return;
    disegnaRighello();
    const e = esitoTempo(sc, s);
    scriviBanda(scaduti.length || s.mesi ? T.tempo_riverificato : e.testo, "ok");
    disegnaDestra();
  }

  // ------------------------------------------------ passo 5: che cosa non arricchire
  function cambiaRegola(id, v) {
    s.regole = { ...s.regole, [id]: v };
    s.proposti = false;
    disegnaFermo();
    R.pulsa(V.cancelli[id].g, { scala: 1.2 });
  }
  async function proponi() {
    s.proposti = false;
    disegnaFermo();
    const c = corsa;
    const extra = sc.campi.filter((x) => x.regola);
    for (const x of extra) mostraRiga(x.id, null, 0);
    for (const x of extra) {
      const r = regolaDi(sc, x.regola);
      R.pulsa(V.origini[x.strato], { scala: 1.05 });
      if (s.regole[r.id]) {
        const fino = frazioneCancello(sc, x.id, kit);
        const ok = await volo(c, x.id, "errore", { respinto: true, fino, suUrto: () => { R.pulsa(V.cancelli[r.id].g, { scala: 1.3 }); } });
        if (!ok) return;
        if (r.id === "affidabilita") { mostraRiga(x.id, "vuoto", 0); if (!viva(c, await R.anima(V.righe[x.id].vuotoG, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return; }
      } else {
        if (!(await volo(c, x.id, "errore"))) return;
        if (!(await arrivoRiga(c, x.id, "rischio", 0))) return;
        R.scuoti(V.strati[x.strato].g, { ampiezza: 3 });
      }
      s.proposti = true;
      disegnaEsitiRegole(false);
      const riga = esitoLimiti(sc, s).righe.find((q) => q.campo === x.id);
      const v = V.esitiRegole[r.id];
      v.esito.replaceChildren();
      const ruolo = riga.esito === "fermato" ? "ok" : "errore";
      const testoP = testoPalco(sc, riga);
      const w = kit.larghezzaStimata(testoP, PX.testo, { grassetto: true }) + 16;
      const x0 = PA.x + PA.w - PA.pad - w;
      v.esito.append(s_("rect", { x: x0, y: v.y, width: w, height: F.limiti.h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 }),
        tx({ x: x0 + 8, y: v.y + 18, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, testoP));
      if (!viva(c, await R.anima(v.esito, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return;
      s.proposti = false;
    }
    s.proposti = true;
    disegnaScheda();
    disegnaEsitiRegole(true);
    const e = esitoLimiti(sc, s);
    scriviBanda(e.testo, e.classe);
    disegnaDestra();
  }

  // ------------------------------------------------ Decidi tu
  function scegli(id, v) {
    const scelte = { ...s.scelte };
    if (v) scelte[id] = v; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    disegnaFermo();
  }
  async function controlla() {
    s.verificato = false;
    disegnaFermo();
    const c = corsa;
    s.verificato = true;
    const v = verifica(sc, s);
    const vasche = Object.fromEntries(riquadriVaschette(sc).map((r) => [r.id, r]));
    for (const r of v.righe) {
      const g = V.dati[r.dato];
      const ruolo = r.esito === "giusto" ? "ok" : r.esito === "sbagliato" ? "errore" : "neutro";
      if (r.esito !== "vuoto") {
        const dove = vasche[r.scelta];
        const da = { x: g.r.x + g.r.w - 24, y: g.r.y + g.r.h / 2 };
        const a = { x: dove.x + dove.w / 2, y: dove.y + 30 };
        const tr = kit.tracciato([{ cubica: [da, { x: da.x + 40, y: da.y }, { x: a.x, y: a.y - 60 }, a] }]);
        const punto = s_("circle", { cx: 0, cy: 0, r: 8, fill: C(g.colore, "testo"), stroke: C("carta"), "stroke-width": 2 });
        R.posiziona(punto, da);
        V.volanti.append(punto);
        const ok = r.esito === "giusto" ? await R.viaggia(punto, tr) : await R.rimbalza(punto, tr, { fino: 1 });
        punto.remove();
        if (!viva(c, ok)) return;
        if (r.esito === "giusto") {
          const vv = V.vaschette[r.scelta];
          vv.fondo.style.setProperty("fill", C("ok", "chiaro"));
          R.pulsa(vv.g, { scala: 1.06 });
          if (!viva(c, await R.contatore(vv.n, vv.valore, vv.valore + 1, { durata: D.breve }))) return;
          vv.valore += 1;
        } else R.scuoti(g.g);
      }
      g.fondo.style.setProperty("fill", C(ruolo, "chiaro"));
      g.fondo.style.setProperty("stroke", C(ruolo === "neutro" ? "neutro" : ruolo, ruolo === "neutro" ? "tinta" : "testo"));
      g.testo.style.setProperty("fill", C(ruolo, "testo"));
    }
    scriviBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
    disegnaDestra();
  }

  // ------------------------------------------------ cambi di stato
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...iniziale(), ...(stato || {}) };
    nuovo.regole = { ...iniziale().regole, ...((stato && stato.regole) || {}) };
    nuovo.scelte = { ...((stato && stato.scelte) || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (typeof nuovo.arricchito !== "boolean" || typeof nuovo.proposti !== "boolean" || typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: arricchito/proposti/verificato non booleani");
    if (!(Number.isInteger(nuovo.mesi) && nuovo.mesi >= 0 && nuovo.mesi <= P.mesi_max)) throw new Error(`stato_animazione: mesi ${nuovo.mesi}`);
    etaArricchiti(nuovo);
    if (nuovo.aperta) campoDi(sc, nuovo.aperta);
    if (nuovo.frase) fraseDi(sc, nuovo.frase);
    for (const [k, v] of Object.entries(nuovo.regole)) { regolaDi(sc, k); if (typeof v !== "boolean") throw new Error(`stato_animazione: regole.${k} non booleano`); }
    for (const [k, v] of Object.entries(nuovo.scelte)) { trova(sc.decidi.dati, k, "dato"); azioneDi(sc, v); }
    Object.assign(s, nuovo);
    s.aperta = "";
    disegnaFermo();
    // ingresso: gli strati si accendono dal basso verso l'alto
    const c = corsa;
    (async () => {
      for (const g of [...geo].reverse()) if (!viva(c, await R.pulsa(V.strati[g.id].corpo, { scala: 1.015, durata: D.breve * 1.5 }))) return;
    })();
  }

  applica({});
  return {
    applica,
    distruggi() { corsa += 1; R.annulla(); },
    _prova: { stato: s, regia: R, arricchisci, apriEtichetta, mettiInEmail, cambiaMesi, riverifica, cambiaRegola, proponi, scegli, controlla },
  };
}
