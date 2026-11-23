// Lezione interattiva "Seguire un contatto nel codice" (PO2.1, approfondimento di O2), fatta con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Il repo della finzione e' una mappa a zone (a sinistra
// le zone di sc.zone_sinistra, a destra sc.zona_destra con i file che lavorano). Aprire un file accende la sua zona e,
// in alto, il suo numero; apre anche il primo piano del file: alcune righe vere, una nota e l'indizio che quel file
// svela. Ogni indizio ha tre righe esplicite (dove guardare, che cosa vedi, perche' conta) mostrate nella finestra 4.
// «Segui un contatto» fa viaggiare il contatto di sc.lead nei file che lavorano: a ogni chiamata al modello un impulso
// va e torna dal file sc.file_modello; nella finestra 4 compaiono il valore nuovo e la sua spiegazione. «Decidi tu»:
// le spiegazioni si rivelano A COMANDO, una per volta (segnalazione B5: mai piu' veloci di quanto serve per leggere).
// Tutti i testi visibili e i dati (nomi dei file compresi) vengono dallo scenario.

const COMPONENTE = "mappa_repo";
const VISTE = ["mappa", "decidi"];
const PX = { titolo: 15, testo: 14, mono: 14, numero: 15 };
const STATO_BASE = { vista: "mappa", comandi: [], aperti: [], lead: false, scelte: {}, verificato: false };

const STILE = `
.lz-${COMPONENTE} .scena { display: flex; flex-direction: column; }
.lz-${COMPONENTE} .mr-gruppo { margin-bottom: 8px; }
.lz-${COMPONENTE} .mr-gruppo h4 { margin: 8px 0 4px; }
.lz-${COMPONENTE} .mr-vuoto { font-size: 14px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .mr-azione { width: 100%; justify-content: center; margin-top: 6px; }
.lz-${COMPONENTE} .mr-caso { display: grid; gap: 4px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .mr-caso b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .mr-scheda { border: 2px solid var(--ka-identita-3); border-radius: 12px; padding: 8px 10px; margin: 6px 0; background: var(--ka-carta); }
.lz-${COMPONENTE} .mr-scheda div { font-size: 14px; display: flex; gap: 6px; padding: 2px 0; }
.lz-${COMPONENTE} .mr-scheda div b { min-width: 7.5em; color: var(--ka-identita-3-testo); }
.lz-${COMPONENTE} .mr-scheda .mr-nuova { background: var(--ka-azione-chiaro); border-radius: 6px; }
.lz-${COMPONENTE} .mr-righe { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .mr-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .mr-righe .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .mr-righe .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .mr-righe .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .mr-indizio p { margin: 0 0 4px; }
.lz-${COMPONENTE} .mr-indizio p:last-child { margin-bottom: 0; }
.lz-${COMPONENTE} .mr-righe .neutro { background: var(--ka-fondo); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .mr-esercizio { margin-top: 10px; font-size: 14px; padding: 8px 10px; border-radius: 10px; background: var(--ka-agente-chiaro); color: var(--ka-agente-testo); font-weight: 700; }
.lz-${COMPONENTE} .mr-regola { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function conNumero(testi, chiave, valori) {
  const k1 = `${chiave}_1`;
  return riempi(valori.n === 1 && testi[k1] ? testi[k1] : testi[chiave], valori);
}
export function fileDi(sc, id) {
  const f = sc.file.find((x) => x.id === id);
  if (!f) throw new Error(`file sconosciuto: ${id}`);
  return f;
}
export function tappaDi(sc, id) {
  const t = sc.tappe.find((x) => x.id === id);
  if (!t) throw new Error(`tappa sconosciuta: ${id}`);
  return t;
}
/** Le zone numerate (rango > 0) nell'ordine di lettura. */
export function tappeLettura(sc) {
  return sc.tappe.filter((t) => t.rango > 0).sort((a, b) => a.rango - b.rango);
}
/**
 * Apre i file in sequenza: per ognuno dice la tappa, le tappe saltate (quelle di rango inferiore mai visitate) e
 * l'esito; alla fine l'elenco dei ranghi visitati e dei salti.
 */
export function apertura(sc, aperti) {
  const visitate = new Set();
  const passi = [];
  let salti = 0;
  for (const id of aperti) {
    const f = fileDi(sc, id);
    const t = tappaDi(sc, f.tappa);
    const saltate = t.rango > 0 ? tappeLettura(sc).filter((x) => x.rango < t.rango && !visitate.has(x.rango)) : [];
    if (t.rango > 0) visitate.add(t.rango);
    if (saltate.length) salti += 1;
    passi.push({ id, tappa: t, saltate, documento: t.rango === 0 });
  }
  return { passi, visitate: [...visitate].sort(), salti, completa: visitate.size === tappeLettura(sc).length && salti === 0 };
}
export function esitoApertura(sc, passo) {
  const T = sc.testi;
  const f = fileDi(sc, passo.id);
  if (passo.documento) return { classe: "neutro", testo: riempi(T.apri_documento, { percorso: f.percorso }) };
  if (passo.saltate.length) return { classe: "avviso", testo: riempi(T.apri_salto, { percorso: f.percorso, saltata: passo.saltate[0].nome }) };
  return { classe: "ok", testo: riempi(T.apri_ok, { percorso: f.percorso, zona: passo.tappa.nome }) };
}
/** Indizi svelati dai file aperti (un indizio a due file si accende solo con entrambi). */
export function indiziTrovati(sc, aperti) {
  const a = new Set(aperti);
  return sc.indizi.filter((i) => i.richiede.every((f) => a.has(f)));
}
/** Chiamate al modello durante il viaggio del contatto. */
export function chiamateLlm(sc) {
  return sc.lead.tappe.filter((t) => t.chiama_llm).length;
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.risposte_gioco.find((r) => r.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore).toLowerCase(), spiega: c.spiega }), breve: T[`breve_${esito}`] };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const sintesi = giuste === righe.length ? T.ver_tutto_giusto : giuste === 1 ? riempi(T.ver_punteggio_1, { totali: righe.length }) : riempi(T.ver_punteggio, { giuste, totali: righe.length });
  return { righe, giuste, totali: righe.length, sintesi };
}

// ------------------------------------------------------------------ geometria (pura)

/** Due composizioni (carta §4): «alto» 640x460 e «compatto» 640x350 (finestra «Guarda» a 1280x800). */
export const FORMATI = {
  alto: { vb: { w: 640, h: 460 }, banda: { y: 8, h: 30 }, y0: 46, sx: 8, sw: 236, gap: 8, testa: 24, passo_z: 32, chip_h: 26, piede: 6, fx: 252, fw: 380, f_testa: 26, passo_f: 52, lato_x: 478 },
  compatto: { vb: { w: 640, h: 350 }, banda: { y: 6, h: 26 }, y0: 38, sx: 8, sw: 236, gap: 4, testa: 22, passo_z: 26, chip_h: 23, piede: 4, fx: 252, fw: 380, f_testa: 24, passo_f: 40, lato_x: 478 },
};
export const VIEWBOX = FORMATI.alto.vb;
function formato(nome) {
  const f = FORMATI[nome];
  if (!f) throw new Error(`formato della scena sconosciuto: ${nome}`);
  return f;
}
const MIN_SCALA = 13 / 14; // 14 unita' di viewBox = 13 px reali
export function sceltaFormato(larghezza, altezza) {
  const scala = (n) => Math.min(larghezza / FORMATI[n].vb.w, altezza / FORMATI[n].vb.h);
  const sa = scala("alto"), sk = scala("compatto");
  // «alto» usa meglio l'altezza: lo si tiene se il testo resta >= 13 px reali (14 unita') e perde al massimo il 4%
  if (sa >= MIN_SCALA && sa * 1.04 >= sk) return "alto";
  return sk > sa ? "compatto" : "alto";
}
const fileZona = (sc, z) => sc.file.filter((f) => f.tappa === z).map((f) => f.id);
/** Zone a sinistra (in ordine) e zona a destra: gli id vengono dallo scenario. */
export function zoneSinistra(sc) {
  if (!Array.isArray(sc.zone_sinistra) || !sc.zone_sinistra.length) throw new Error("scenario: zone_sinistra mancante");
  return sc.zone_sinistra;
}
export function zonaDestra(sc) {
  if (typeof sc.zona_destra !== "string") throw new Error("scenario: zona_destra mancante");
  return sc.zona_destra;
}
const tutteLeZone = (sc) => [...zoneSinistra(sc), zonaDestra(sc)];
/** Righe disponibili nella zona a destra (i file in colonna stanno in alto, i dati del contatto nelle ultime due). */
export function righeZonaDestra(nome) {
  const f = formato(nome);
  return Math.floor((f.vb.h - f.y0 - 8 - f.f_testa) / f.passo_f);
}
/** Riquadri delle zone (le piccole a sinistra, quella dei file che lavorano a destra) e della barra in alto. */
export function zone(sc, nome) {
  const f = formato(nome);
  const out = {};
  let y = f.y0;
  for (const z of zoneSinistra(sc)) {
    const n = fileZona(sc, z).length;
    const h = f.testa + n * f.passo_z + f.piede;
    out[z] = { x: f.sx, y, w: f.sw, h };
    y += h + f.gap;
  }
  out[zonaDestra(sc)] = { x: f.fx, y: f.y0, w: f.fw, h: f.vb.h - f.y0 - 8 };
  out.banda = { x: 8, y: f.banda.y, w: f.vb.w - 16, h: f.banda.h };
  return out;
}
/** Riquadro del gettone (chip) di un file. */
export function riquadroChip(sc, kit, id, nome) {
  const f = formato(nome);
  const file = fileDi(sc, id);
  const w = Math.ceil(kit.larghezzaStimata(file.nome, PX.mono, { mono: true }) + 16);
  const Z = zone(sc, nome);
  if (file.tappa !== zonaDestra(sc)) {
    const k = fileZona(sc, file.tappa).indexOf(id);
    const z = Z[file.tappa];
    return { x: z.x + 8, y: z.y + f.testa + k * f.passo_z, w, h: f.chip_h };
  }
  const zf = Z[zonaDestra(sc)];
  const yRiga = (i) => zf.y + f.f_testa + i * f.passo_f;
  const iCol = sc.colonna_flusso.indexOf(id);
  if (iCol >= 0) return { x: zf.x + 8, y: yRiga(iCol), w, h: f.chip_h };
  const iLato = sc.lato_flusso.indexOf(id);
  if (iLato < 0) throw new Error(`file del flusso senza posto: ${id}`);
  // il file del modello a meta' fra il primo e l'ultimo passo che lo chiamano; gli altri file di lato in alto a destra
  if (id === fileModello(sc)) {
    const chiamanti = sc.lead.tappe.filter((t) => t.chiama_llm).map((t) => sc.colonna_flusso.indexOf(t.file));
    const yc = (yRiga(Math.min(...chiamanti)) + yRiga(Math.max(...chiamanti))) / 2;
    return { x: f.lato_x, y: Math.round(yc), w, h: f.chip_h };
  }
  return { x: f.lato_x, y: yRiga(0), w, h: f.chip_h };
}
/** I dati del contatto in scena: in basso a destra nella zona di destra, sulle ultime due righe disponibili. */
export function riquadroScheda(sc, nome) {
  const f = formato(nome);
  const zf = zone(sc, nome)[zonaDestra(sc)];
  const n = righeZonaDestra(nome);
  if (sc.colonna_flusso.length > n) throw new Error(`troppi file in colonna_flusso: ${sc.colonna_flusso.length} > ${n}`);
  const y = zf.y + f.f_testa + (n - 2) * f.passo_f - 4;
  return { x: f.lato_x, y, w: zf.x + zf.w - 8 - f.lato_x, h: zf.y + zf.h - 6 - y };
}
const centroSinistro = (r) => ({ x: r.x, y: r.y + r.h / 2 });
const postoLead = (r) => ({ x: r.x - 14, y: r.y + r.h / 2 });
const centroDestro = (r) => ({ x: r.x + r.w, y: r.y + r.h / 2 });
/** Id del file da cui parte il contatto e del file che chiama il modello: li dichiara lo scenario. */
export function fileIngresso(sc) { return fileDi(sc, sc.file_ingresso).id; }
export function fileModello(sc) { return fileDi(sc, sc.file_modello).id; }
/** Il viaggio del contatto: parte accanto al file d'ingresso e scorre lungo la colonna. Segmenti per kit.tracciato. */
export function percorsoLead(sc, kit, nome) {
  const partenza = postoLead(riquadroChip(sc, kit, fileIngresso(sc), nome));
  const tappe = sc.lead.tappe.map((t) => riquadroChip(sc, kit, t.file, nome));
  const tratti = [];
  let da = partenza;
  tappe.forEach((r) => {
    const a = postoLead(r);
    tratti.push([{ linea: [da, a] }]);
    da = a;
  });
  return { partenza, tratti, fermate: tappe.map(postoLead) };
}
/** Il filo di un file verso il file del modello (andata). */
export function filoLlm(sc, kit, id, nome) {
  const a = centroDestro(riquadroChip(sc, kit, id, nome));
  const b = centroSinistro(riquadroChip(sc, kit, fileModello(sc), nome));
  return [{ cubica: [a, { x: a.x + 30, y: a.y }, { x: b.x - 30, y: b.y }, b] }];
}
/** Il filo fra i due file di un indizio a due file. */
export function filoIndizio(sc, kit, indizio, nome) {
  const f = formato(nome);
  const [p, q] = indizio.richiede.map((id) => riquadroChip(sc, kit, id, nome));
  const a = { x: p.x + p.w, y: p.y + p.h / 2 }, b = { x: q.x + q.w, y: q.y + q.h / 2 };
  const stessaColonna = Math.abs(p.x - q.x) < 1;
  if (stessaColonna) {
    const dx = Math.max(a.x, b.x) + 24;
    return [{ cubica: [a, { x: dx, y: a.y }, { x: dx, y: b.y }, b] }];
  }
  // file in zone diverse: il filo scende nel varco fra le zone, corre sul margine basso e risale sul margine destro,
  // senza passare sopra i nomi dei file
  const varco = f.fx - (f.fx - f.sx - f.sw) / 2;
  const basso = f.vb.h - 4;
  const destra = f.vb.w - 8;
  const [da, aa] = p.x < q.x ? [a, b] : [b, a];
  return [{ linea: [da, { x: varco, y: da.y }] }, { linea: [{ x: varco, y: da.y }, { x: varco, y: basso }] }, { linea: [{ x: varco, y: basso }, { x: destra, y: basso }] },
    { linea: [{ x: destra, y: basso }, { x: destra, y: aa.y }] }, { linea: [{ x: destra, y: aa.y }, aa] }];
}
/** Riquadri dei distintivi delle zone numerate nella barra in alto. */
export function riquadroDistintivo(sc, i, nome) {
  const b = zone(sc, nome).banda;
  const n = tappeLettura(sc).length;
  const w = (b.w - 4 * (n - 1)) / n;
  return { x: b.x + i * (w + 4), y: b.y, w, h: b.h };
}

/** Etichette fisse (disegno e prove dei bordi). */
export function geometriaEtichette(sc, kit, nome, vista = "mappa") {
  const f = formato(nome);
  const E = sc.etichette;
  const Z = zone(sc, nome);
  const out = [];
  if (vista === "mappa") tappeLettura(sc).forEach((t, i) => {
    const r = riquadroDistintivo(sc, i, nome);
    out.push({ id: `tappa_${t.id}`, x: r.x + 34, y: r.y + r.h / 2 + 5, anchor: "start", testo: t.nome, px: PX.testo, grassetto: true, riquadro: { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h } });
  });
  for (const z of tutteLeZone(sc)) {
    const r = Z[z];
    const t = tappaDi(sc, z);
    out.push({ id: `zona_${z}`, x: r.x + (t.rango > 0 ? 32 : 10), y: r.y + 18, anchor: "start", testo: t.nome, px: PX.titolo, grassetto: true, riquadro: { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h } });
  }
  // nella testata della zona di destra: subito dopo il nome l'attesa fra due contatti, a destra il contatore degli indizi
  const zd = Z[zonaDestra(sc)];
  const nomeZd = tappaDi(sc, zonaDestra(sc)).nome;
  out.push({ id: "attesa", x: zd.x + 32 + Math.ceil(kit.larghezzaStimata(nomeZd, PX.titolo, { grassetto: true })) + 16, y: zd.y + 18, anchor: "start", testo: `${E.attesa} ${riempi(sc.testi.secondi, { n: sc.attesa_lead_secondi * sc.numero_lead })}`, px: PX.testo, grassetto: true });
  out.push({ id: "indizi", x: zd.x + zd.w - 10, y: zd.y + 18, anchor: "end", testo: `${E.indizi} ${riempi(sc.testi.indizi_contatore, { n: sc.indizi.length, totale: sc.indizi.length })}`, px: PX.titolo, grassetto: true });
  for (const file of sc.file) {
    const c = riquadroChip(sc, kit, file.id, nome);
    out.push({ id: `chip_${file.id}`, x: c.x + 8, y: c.y + c.h / 2 + 5, anchor: "start", testo: file.nome, px: PX.mono, mono: true, riquadro: { x0: c.x, x1: c.x + c.w, y0: c.y, y1: c.y + c.h } });
  }
  return out;
}
/** Spazi dei testi dinamici (prove). */
export function limiti(sc, nome) {
  const s = riquadroScheda(sc, nome);
  const f = formato(nome);
  return {
    scheda: { max: s.w - 16, righe_valore: 2, h: s.h, interlinea: 17 },
    banda: { max: zone(sc, nome).banda.w - 20 },
    lente: { max: f.vb.w - 48 - 40, h: f.vb.h - 48 },
  };
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Righe della lente di un file (titolo, righe di codice, nota a capo, indizi a capo) con l'altezza totale. */
export function righeLente(sc, kit, id, aperti, larghezza) {
  const f = fileDi(sc, id);
  const nota = kit.aCapoPx(f.nota, PX.testo, larghezza);
  const nuovi = indiziTrovati(sc, aperti).filter((i) => i.richiede.includes(id));
  const indizi = nuovi.flatMap((i) => kit.aCapoPx(`${sc.etichette.indizio}: ${i.vedi}`, PX.testo, larghezza, { grassetto: true }));
  const codice = f.righe.map((r) => r.codice);
  // n = numero di riga nel file vero; null (dichiarato nello scenario) = riga senza numero, es. il contenuto di una cartella
  for (const r of f.righe) if (!("n" in r)) throw new Error(`file ${id}: riga senza il campo n (numero o null)`);
  const numeri = f.righe.map((r) => (r.n === null ? "" : String(r.n)));
  return { titolo: f.percorso, codice, numeri, nota, indizi, altezza: 40 + codice.length * 24 + 8 + nota.length * 18 + 8 + indizi.length * 18 + 28 };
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
  const GRUPPI = sc.gruppi_comandi;
  for (const t of sc.tappe) C(t.ruolo);

  const s = { ...STATO_BASE, comandi: [], aperti: [], scelte: {} };
  let nomeFormato = "alto";
  let V = null;
  let lente = null;
  let ultimoEsito = null;
  let schedaFatta = 0; // passi del contatto gia' scritti nei suoi dati
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' rivelate (una per ogni comando dello studente)

  // ------------------------------------------------ comandi (finestra ③)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const selFile = h("select", { class: "scelta", "aria-label": E.apri, onchange: (e) => { const v = e.target.value; e.target.value = ""; if (v) apri(v); } },
    h("option", { value: "" }, E.scegli_file), ...sc.file.map((f) => h("option", { value: f.id }, f.percorso)));
  gruppi.apri = h("div", { class: "mr-gruppo" }, h("h4", {}, E.apri), selFile);
  gruppi.segui = h("button", { class: "btn btn-primario mr-azione", onclick: () => segui() }, E.segui);
  const tendine = {};
  gruppi.decidi = h("div", { class: "mr-gruppo" });
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    gruppi.decidi.append(h("label", { class: "mr-caso" }, h("b", {}, riempi(T.caso, { n: i + 1 })), h("span", {}, c.testo), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario mr-azione", onclick: () => controlla() }, E.controlla);
  gruppi.decidi.append(btnControlla);
  for (const g of GRUPPI) if (!gruppi[g]) throw new Error(`gruppo di comandi sconosciuto: ${g}`);
  const nessuno = h("p", { class: "mr-vuoto" }, E.comandi_nessuno);
  comandi.append(h("h3", {}, E.titolo_comandi), nessuno, ...GRUPPI.map((g) => gruppi[g]));

  const scena = h("div", { class: "scena" });
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  const ruoloTappa = (id) => tappaDi(sc, id).ruolo;
  const etichetta = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, class: e.mono ? "ka-mono" : null, fill: C("inchiostro"), ...attr }, e.testo);

  // ------------------------------------------------ costruzione della mappa
  function costruisci() {
    const f = FORMATI[nomeFormato];
    const S = R.scena({ viewBox: f.vb, etichetta: E.descrizione_scena });
    const v = { f, S, cam: S.camera, Z: zone(sc, nomeFormato), geo: geometriaEtichette(sc, kit, nomeFormato, s.vista), chip: {}, distintivi: [] };
    const trova = (id) => v.geo.find((e) => e.id === id);
    // barra delle tappe (vista mappa) o del verdetto (vista decidi)
    v.banda = s_("g", {});
    if (s.vista === "mappa") {
      tappeLettura(sc).forEach((t, i) => {
        const r = riquadroDistintivo(sc, i, nomeFormato);
        const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: r.h / 2, fill: C("carta"), stroke: C(t.ruolo), "stroke-width": 2 });
        const cerchio = s_("circle", { cx: r.x + 17, cy: r.y + r.h / 2, r: r.h / 2 - 4, fill: C("carta"), stroke: C(t.ruolo), "stroke-width": 2 });
        const num = tx({ x: r.x + 17, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(t.ruolo, "testo") }, String(t.rango));
        const nomeT = etichetta(trova(`tappa_${t.id}`), { fill: C(t.ruolo, "testo") });
        const g = s_("g", {}, fondo, cerchio, num, nomeT);
        v.banda.append(g);
        v.distintivi.push({ g, fondo, cerchio, num, nomeT, t });
      });
    } else {
      const b = v.Z.banda;
      v.bandaFondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: b.h / 2, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
      v.bandaTesto = tx({ x: b.x + 14, y: b.y + b.h / 2 + 5, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, " ");
      v.banda.append(v.bandaFondo, v.bandaTesto);
    }
    v.cam.append(v.banda);
    // zone
    v.zone = {};
    for (const z of tutteLeZone(sc)) {
      const r = v.Z[z];
      const t = tappaDi(sc, z);
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C(t.ruolo, "chiaro"), "fill-opacity": 0.35, stroke: C(t.ruolo), "stroke-width": 1.5, "stroke-dasharray": "5 4" });
      const g = s_("g", {}, box);
      if (t.rango > 0) {
        g.append(s_("circle", { cx: r.x + 18, cy: r.y + 13, r: 9, fill: C(t.ruolo, "testo") }), tx({ x: r.x + 18, y: r.y + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(t.rango)));
      }
      g.append(etichetta(trova(`zona_${z}`), { fill: C(t.ruolo, "testo") }));
      v.cam.append(g);
      v.zone[z] = { g, box, r };
    }
    v.attesa = etichetta(trova("attesa"), { fill: C("tenue") });
    v.indizi = etichetta(trova("indizi"), { fill: C("avviso", "testo") });
    v.cam.append(v.attesa, v.indizi);
    // fili verso il file del modello (si accendono durante il viaggio del contatto) e fili degli indizi a due file
    v.fili = {};
    for (const t of sc.lead.tappe.filter((x) => x.chiama_llm)) {
      const tr = kit.tracciato(filoLlm(sc, kit, t.file, nomeFormato));
      const p = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "4 4" });
      v.cam.append(p);
      v.fili[t.file] = { p, tr };
    }
    v.filiIndizi = s_("g", {});
    v.cam.append(v.filiIndizi);
    // gettoni dei file
    for (const file of sc.file) {
      const c = riquadroChip(sc, kit, file.id, nomeFormato);
      const fondo = s_("rect", { class: "ka-bordo-fuoco", x: c.x, y: c.y, width: c.w, height: c.h, rx: 7, fill: C("carta"), stroke: C("neutro"), "stroke-width": 1.5 });
      const testo = etichetta(trova(`chip_${file.id}`));
      const g = s_("g", { "data-file": file.id }, fondo, testo);
      R.cliccabile(g, riempi(E.apri_file, { nome: file.percorso }), () => apri(file.id));
      v.cam.append(g);
      v.chip[file.id] = { g, fondo, testo, c };
    }
    // dati del contatto in scena
    const rs = riquadroScheda(sc, nomeFormato);
    v.scheda = s_("g", { opacity: 0 });
    v.schedaFondo = s_("rect", { x: rs.x, y: rs.y, width: rs.w, height: rs.h, rx: 10, fill: C("carta"), stroke: C("identita_3"), "stroke-width": 2 });
    v.schedaTesti = s_("g", {});
    v.scheda.append(v.schedaFondo, v.schedaTesti);
    v.cam.append(v.scheda);
    // oggetti che viaggiano: il contatto e l'impulso verso il file del modello
    v.lead = s_("g", { opacity: 0 });
    v.lead.append(s_("circle", { cx: 0, cy: 0, r: 13, fill: C("identita_3", "testo"), stroke: C("carta"), "stroke-width": 2 }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, sc.lead.sigla));
    R.posiziona(v.lead, percorsoLead(sc, kit, nomeFormato).partenza);
    v.impulso = s_("g", { opacity: 0 });
    v.impulso.append(s_("circle", { cx: 0, cy: 0, r: 6, fill: C("azione") }));
    R.posiziona(v.impulso, centroSinistro(riquadroChip(sc, kit, fileModello(sc), nomeFormato)));
    v.cam.append(v.lead, v.impulso);
    const vecchio = V;
    V = v;
    lente = null;
    if (vecchio) vecchio.S.svg.replaceWith(v.S.svg); else scena.prepend(v.S.svg);
    limitaAltezza();
  }

  // ------------------------------------------------ disegno dello stato (senza movimento)
  function disegnaFile() {
    const aperti = new Set(s.aperti);
    for (const file of sc.file) {
      const c = V.chip[file.id];
      const on = aperti.has(file.id);
      const r = ruoloTappa(file.tappa);
      c.fondo.style.setProperty("fill", on ? C(r, "chiaro") : C("carta"));
      c.fondo.style.setProperty("stroke", on ? C(r) : C("neutro"));
      c.fondo.style.setProperty("stroke-width", on ? "2.5" : "1.5");
    }
    const ap = apertura(sc, s.aperti);
    if (s.vista === "mappa") for (const d of V.distintivi) {
      const vista = ap.visitate.includes(d.t.rango);
      d.fondo.style.setProperty("fill", vista ? C(d.t.ruolo, "chiaro") : C("carta"));
      d.cerchio.style.setProperty("fill", vista ? C(d.t.ruolo, "testo") : C("carta"));
      d.num.style.setProperty("fill", vista ? C("carta") : C(d.t.ruolo, "testo"));
    }
    for (const z of tutteLeZone(sc)) {
      const on = sc.file.some((x) => x.tappa === z && aperti.has(x.id));
      V.zone[z].box.style.setProperty("fill-opacity", on ? "0.9" : "0.35");
      V.zone[z].box.style.setProperty("stroke-dasharray", on ? "none" : "5 4");
    }
    const ind = indiziTrovati(sc, s.aperti);
    V.indizi.textContent = `${E.indizi} ${riempi(T.indizi_contatore, { n: ind.length, totale: sc.indizi.length })}`;
    V.filiIndizi.replaceChildren(...ind.filter((i) => i.richiede.length > 1).map((i) => s_("path", { d: kit.tracciato(filoIndizio(sc, kit, i, nomeFormato)).d, fill: "none", stroke: C("avviso"), "stroke-width": 2.5 })));
  }
  function scriviScheda(k) {
    const t = sc.lead.tappe[k];
    const rs = riquadroScheda(sc, nomeFormato);
    const L = limiti(sc, nomeFormato).scheda;
    const valore = kit.aCapoPx(t.valore, PX.testo, L.max, { grassetto: true });
    if (valore.length > L.righe_valore) throw new Error(`valore della scheda troppo lungo: ${t.valore}`);
    V.schedaTesti.replaceChildren(
      tx({ x: rs.x + 8, y: rs.y + 18, "font-size": PX.testo, "font-weight": 800, fill: C("identita_3", "testo") }, sc.lead.nome),
      tx({ x: rs.x + 8, y: rs.y + 18 + L.interlinea, "font-size": PX.testo, fill: C("tenue") }, t.campo),
      tx({ x: rs.x + 8, y: rs.y + 18 + 2 * L.interlinea, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, valore));
    V.scheda.setAttribute("opacity", "1");
  }
  function aggiornaComandi() {
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    nessuno.classList.toggle("nascosto", s.comandi.length > 0);
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    // il comando del «Decidi tu» dice che cosa fara' il prossimo colpo
    const fine = s.verificato && rivelati >= sc.casi.length;
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : fine ? E.rivelate_tutte : E.prossima;
    btnControlla.disabled = fine;
  }
  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      if (s.verificato) {
        const v = verifica(sc, s);
        const tutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!tutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" },
          h("div", {}, tutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        figli.push(h("div", { class: "mr-righe" }, ...v.righe.slice(0, rivelati).map((r) => h("div", { class: r.esito === "giusto" ? "ok" : "male" }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      const e = ultimoEsito || { classe: "neutro", testo: T.nessuna_azione };
      figli.push(h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)));
      const ap = apertura(sc, s.aperti);
      figli.push(h("div", { class: "mr-righe" },
        h("div", { class: ap.completa ? "ok" : "neutro" }, ap.completa ? T.mappa_completa : conNumero(T, "tappe_fatte", { n: ap.visitate.length })),
        ap.salti ? h("div", { class: "avviso" }, conNumero(T, "salti", { n: ap.salti })) : null));
      if (schedaFatta > 0) {
        figli.push(h("h4", {}, riempi(E.scheda_lead, { nome: sc.lead.nome })), h("div", { class: "mr-scheda" },
          ...sc.lead.tappe.slice(0, schedaFatta).map((t, k) => h("div", { class: k === schedaFatta - 1 && schedaFatta < sc.lead.tappe.length ? "mr-nuova" : null }, h("b", {}, t.campo), h("span", {}, t.valore)))));
        // che cosa e' appena successo, a parole: il file del passo e la sua spiegazione
        const passo = sc.lead.tappe[schedaFatta - 1];
        figli.push(h("div", { class: "mr-righe" }, h("div", { class: "neutro" }, `${fileDi(sc, passo.file).percorso} · ${passo.spiega}`)));
      }
      const ind = indiziTrovati(sc, s.aperti);
      // ogni indizio in tre righe esplicite: dove guardare, che cosa vedi, perche' conta (segnalazione B3)
      figli.push(h("h4", {}, E.titolo_indizi), ind.length ? h("div", { class: "mr-righe" }, ...ind.map((i) => h("div", { class: "avviso mr-indizio", "data-indizio": i.id },
        ...["dove", "vedi", "perche"].map((k) => h("p", {}, h("b", {}, `${E[`indizio_${k}`]} `), i[k])))))
        : h("p", { class: "mr-vuoto" }, E.nessun_indizio));
    }
    figli.push(h("div", { class: "mr-esercizio" }, riempi(E.esercizio, { numero: sc.esercizio.numero, titolo: sc.esercizio.titolo })));
    figli.push(h("div", { class: "mr-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ il primo piano di un file
  async function chiudiLente() {
    if (!lente) return true;
    const l = lente; lente = null;
    await l.chiudi();
    return true;
  }
  function apriLente(id) {
    const f = V.f, c = V.chip[id].c;
    const a = { x: 24, y: 24, w: f.vb.w - 48, h: f.vb.h - 48 };
    const larg = a.w - 40;
    const L = righeLente(sc, kit, id, s.aperti, larg);
    const file = fileDi(sc, id);
    const r = ruoloTappa(file.tappa);
    lente = R.primoPiano(V.S.sopra, {
      da: c, a, ruolo: r, sfondo: [V.cam],
      costruisci: (g, box) => {
        let y = box.y + 30;
        g.append(tx({ class: "ka-mono", x: box.x + 20, y, "font-size": PX.titolo, "font-weight": 800, fill: C(r, "testo") }, L.titolo));
        g.append(tx({ x: box.x + box.w - 20, y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, tappaDi(sc, file.tappa).nome));
        y += 16;
        g.append(s_("rect", { x: box.x + 16, y, width: box.w - 32, height: L.codice.length * 24 + 8, rx: 8, fill: C("inchiostro") }));
        L.codice.forEach((riga, k) => {
          g.append(tx({ class: "ka-mono", x: box.x + 54, y: y + 20 + k * 24, "text-anchor": "end", "font-size": PX.mono, fill: C("neutro") }, L.numeri[k]));
          g.append(tx({ class: "ka-mono", x: box.x + 66, y: y + 20 + k * 24, "font-size": PX.mono, fill: C("carta") }, riga));
        });
        y += L.codice.length * 24 + 8 + 22;
        g.append(tx({ x: box.x + 20, y, "font-size": PX.testo, fill: C("inchiostro") }, L.nota));
        y += L.nota.length * 18 + 8;
        if (L.indizi.length) g.append(tx({ x: box.x + 20, y, "font-size": PX.testo, "font-weight": 800, fill: C("avviso", "testo") }, L.indizi));
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 12, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(lente.g, E.chiudi, () => chiudiLente());
    return lente.aperto;
  }
  // ------------------------------------------------ azioni
  async function apri(id) {
    if (s.vista !== "mappa") return;
    R.annulla();
    await chiudiLente();
    const prima = indiziTrovati(sc, s.aperti).length;
    if (!s.aperti.includes(id)) s.aperti = [...s.aperti, id];
    const ap = apertura(sc, s.aperti);
    const passo = ap.passi.find((p) => p.id === id);
    ultimoEsito = esitoApertura(sc, passo);
    disegnaFile();
    disegnaDestra();
    const chip = V.chip[id];
    if (passo.saltate.length) {
      // tappa saltata: la tappa vibra e diventa arancione, il file pure
      const d = V.distintivi.find((x) => x.t.rango === passo.saltate[0].rango);
      d.fondo.style.setProperty("stroke", C("avviso"));
      d.fondo.style.setProperty("fill", C("avviso", "chiaro"));
      await Promise.all([R.scuoti(d.g), R.scuoti(chip.g)]);
    } else if (!passo.documento) {
      const d = V.distintivi.find((x) => x.t.rango === passo.tappa.rango);
      if (!(await R.pulsa(d.g, { scala: 1.06 }))) return false;
    }
    if (!(await R.pulsa(chip.g, { scala: 1.1 }))) return false;
    const dopo = indiziTrovati(sc, s.aperti).length;
    if (dopo > prima) {
      if (!(await R.contatore({ set textContent(x) { V.indizi.textContent = `${E.indizi} ${riempi(T.indizi_contatore, { n: x, totale: sc.indizi.length })}`; } }, prima, dopo, { durata: D.media }))) return false;
      R.pulsa(V.indizi, { scala: 1.15 });
      for (const p of V.filiIndizi.children) if (!(await R.traccia(p, 400, { durata: D.media }))) return false;
    }
    await apriLente(id);
  }
  async function segui() {
    R.annulla();
    await chiudiLente();
    s.lead = false;
    schedaFatta = 0;
    disegnaDestra();
    const p = percorsoLead(sc, kit, nomeFormato);
    V.scheda.setAttribute("opacity", "0");
    R.posiziona(V.lead, p.partenza);
    V.lead.setAttribute("opacity", "1");
    // l'attesa dopo ogni contatto (sc.attesa_lead_secondi): il contatore conta i secondi
    V.attesa.style.setProperty("fill", C("avviso", "testo"));
    if (!(await R.contatore({ set textContent(x) { V.attesa.textContent = `${E.attesa} ${riempi(T.secondi, { n: x })}`; } }, 0, sc.attesa_lead_secondi, { durata: D.lunga * 1.5 }))) return false;
    V.attesa.style.setProperty("fill", C("tenue"));
    for (let k = 0; k < sc.lead.tappe.length; k++) {
      const t = sc.lead.tappe[k];
      const tr = kit.tracciato(p.tratti[k]);
      if (!(await R.viaggia(V.lead, tr))) return false;
      const chip = V.chip[t.file];
      chip.fondo.style.setProperty("fill", C("identita_3", "chiaro"));
      chip.fondo.style.setProperty("stroke", C("identita_3"));
      if (t.chiama_llm) {
        // la chiamata al modello: un impulso va al file del modello e torna
        const filo = V.fili[t.file];
        filo.p.style.setProperty("stroke", C("azione"));
        V.impulso.setAttribute("opacity", "1");
        if (!(await R.viaggia(V.impulso, filo.tr, { durata: D.viaggio * 0.5 }))) return false;
        if (!(await R.pulsa(V.chip[fileModello(sc)].g, { scala: 1.1, durata: D.breve * 2 }))) return false;
        if (!(await R.viaggia(V.impulso, filo.tr, { da: 1, a: 0, durata: D.viaggio * 0.5 }))) return false;
        V.impulso.setAttribute("opacity", "0");
        filo.p.style.setProperty("stroke", C("linea"));
      }
      schedaFatta = k + 1;
      scriviScheda(k);
      if (!(await R.anima(V.schedaTesti, [{ opacity: 0.2 }, { opacity: 1 }], { durata: D.media }))) return false;
      disegnaDestra();
      if (!(await R.attendi(D.pausa))) return false;
    }
    s.lead = true;
    ultimoEsito = { classe: "avviso", testo: riempi(T.lead_fine, { n: sc.numero_lead, secondi: sc.attesa_lead_secondi }) };
    if (!(await R.pulsa(V.chip[sc.lead.tappe.at(-1).file].g, { scala: 1.15 }))) return false;
    if (!(await R.attendi(D.pausa * 2))) return false;
    if (!(await R.anima(V.scheda, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }))) return false;
    V.lead.setAttribute("opacity", "0");
    disegnaDestra();
    return true;
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    rivelati = 0;
    aggiornaComandi();
    if (s.vista === "decidi" && V) { V.bandaTesto.textContent = E.consegna_decidi; V.bandaTesto.setAttribute("fill", C("agente", "testo")); V.bandaFondo.style.setProperty("stroke", C("agente")); }
    disegnaDestra();
  }
  /**
   * «Decidi tu» a comando: il primo colpo («Controlla») rivela la spiegazione dell'osservazione 1, ogni colpo dopo
   * («Mostra la prossima») rivela la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo:
   * lo studente legge quanto vuole (segnalazione B5).
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    R.annulla();
    const v = verifica(sc, s);
    const tutti = Object.values(V.chip).map((c) => c.g);
    for (const c of Object.values(V.chip)) { c.fondo.style.setProperty("stroke", C("neutro")); c.fondo.style.setProperty("stroke-width", "1.5"); }
    if (s.verificato && rivelati >= v.totali) return true;
    s.verificato = true;
    rivelati += 1;
    const i = rivelati - 1;
    const c = sc.casi[i], r = v.righe[i];
    const ruolo = r.esito === "giusto" ? "ok" : "errore";
    aggiornaComandi();
    disegnaDestra();
    V.bandaTesto.textContent = `${riempi(T.caso, { n: i + 1 })} · ${sc.risposte_gioco.find((x) => x.id === c.migliore).nome} · ${r.breve}`;
    V.bandaTesto.setAttribute("fill", C(ruolo, "testo"));
    V.bandaFondo.style.setProperty("stroke", C(ruolo));
    const fuoco = c.file.map((id) => V.chip[id].g);
    for (const id of c.file) { V.chip[id].fondo.style.setProperty("stroke", C(ruolo)); V.chip[id].fondo.style.setProperty("stroke-width", "3"); }
    if (!(await R.evidenzia(fuoco, tutti, { opacita: 0.3 }))) return false;
    if (!(await Promise.all(fuoco.map((g) => R.pulsa(g, { scala: 1.12 })))).every(Boolean)) return false;
    if (rivelati >= v.totali) {
      V.bandaTesto.textContent = v.sintesi;
      V.bandaTesto.setAttribute("fill", C(v.giuste === v.totali ? "ok" : "avviso", "testo"));
      V.bandaFondo.style.setProperty("stroke", C(v.giuste === v.totali ? "ok" : "avviso"));
    }
    return true;
  }
  async function intro() {
    // stato iniziale: i numeri delle zone si accendono in ordine, come si legge un repo
    if (s.vista !== "mappa") return true;
    for (const d of V.distintivi) if (!(await R.pulsa(d.g, { scala: 1.08, durata: D.media }))) return false;
    return true;
  }

  function applica(stato) {
    const ammessi = Object.keys(STATO_BASE);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...STATO_BASE, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    for (const g of nuovo.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    for (const id of nuovo.aperti) fileDi(sc, id);
    for (const k of ["lead", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    for (const [id, r] of Object.entries(nuovo.scelte)) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.risposte_gioco.some((x) => x.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo, { comandi: [...nuovo.comandi], aperti: [...nuovo.aperti], scelte: { ...nuovo.scelte } });
    ultimoEsito = null;
    schedaFatta = s.lead ? sc.lead.tappe.length : 0;
    rivelati = s.verificato ? sc.casi.length : 0;
    costruisci();
    disegnaFile();
    if (s.vista === "decidi") V.bandaTesto.textContent = E.consegna_decidi;
    aggiornaComandi();
    disegnaDestra();
    intro();
  }

  function altezzaDisponibile() {
    const hScena = scena.clientHeight || 0;
    return hScena ? Math.min(hScena, window.innerHeight * 0.85) - 4 : 0;
  }
  function limitaAltezza() {
    if (!V || typeof window === "undefined") return;
    const hd = altezzaDisponibile();
    if (hd > 0) V.S.svg.style.setProperty("max-height", `${Math.max(Math.round(hd), 200)}px`);
  }
  let osservatore = null;
  if (typeof ResizeObserver === "function") {
    osservatore = new ResizeObserver(() => {
      const w = scena.clientWidth - 4, hd = altezzaDisponibile();
      if (!(w > 0 && hd > 0)) return;
      const scelto = sceltaFormato(w, hd);
      if (scelto === nomeFormato) { limitaAltezza(); return; }
      nomeFormato = scelto;
      applica({ ...s, comandi: [...s.comandi], aperti: [...s.aperti], scelte: { ...s.scelte } });
    });
    osservatore.observe(scena);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); if (osservatore) osservatore.disconnect(); },
    _prova: { stato: s, regia: R, apri, segui, controlla, scegli, rivelati: () => rivelati, formato: () => nomeFormato },
  };
}
