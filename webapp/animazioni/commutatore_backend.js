// Lezione interattiva "Un solo ingresso per tutti i backend" (PO5.1, approfondimento A di O5; componente commutatore_backend), scritta con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Il chiamante chiede sempre con la stessa funzione; il commutatore crea_assistente()
// legge assistente.json e la variabile ASSISTENTE_BACKEND (vince la variabile) e la sua leva ruota verso il backend scelto.
// La richiesta viaggia lungo il filo fino al backend e torna con la risposta, oppure si ferma dove nasce il guasto
// (valore non ammesso al commutatore, Ollama spento, chiave mancante, rete interrotta) con la nota del perche'.
// «Chiedi due volte»: due fumetti, identici col finto, diversi coi modelli veri; il contatore del chiamante resta a 0.
// Vista «Dettagli sparsi»: per ogni modifica le puntine cadono sui posti da toccare e il contatore conta.
// «Decidi tu»: «Controlla» rivela la prima spiegazione, «Mostra la prossima» le altre, una per pressione (mai a tempo).
// Legenda della scena e codice «a dettagli sparsi» tradotto riga per riga nella finestra 4. Testi, modelli e limiti: tutti dallo scenario.

const COMPONENTE = "commutatore_backend";
const VISTE = ["commutatore", "sparso", "decidi"];
const GRUPPI = ["domanda", "chiedi", "chiedi_due", "variabile", "file", "condizioni", "stile", "modifica", "decidi"];
const AVVII = ["", "chiedi", "chiedi_due", "conta"];
const BACKEND_ID = ["finto", "ollama", "groq"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28 };
export const VB = { w: 600, h: 440 };

// ------------------------------------------------------------------ geometria (pura)
export const GEO = {
  titolo: { x: 8, y: 22 },
  chiamante: { x: 8, y: 34, w: 176, h: 398 },
  codice_y0: 84,
  fumetto: { x: 16, y: 132, w: 160, righe: 3 },
  risposte: { x: 16, y0: 214, w: 160, righe: 2 },
  contatore: { y: 358, dopo: 20 }, // LOTTO 1: con l'etichetta su due righe il numero (base a y + 2 righe + dopo = 414) resta 18 unita' sopra il bordo del chiamante (432)
  C: { x: 292, y: 236, r: 44 },
  chip_file: { x: 200, y: 34, w: 184, h: 48 },
  chip_var: { x: 200, y: 92, w: 184, h: 48 },
  sotto_commutatore: 306,
  nota_vince: 328,
  backend: { x: 404, w: 188, h: 112, y: [34, 162, 290] },
  // vista «Dettagli sparsi» e «Decidi tu»
  sp_chiamanti: { x: 8, w: 200, h: 76, y0: 36, passo: 88 },
  sp_config: { x: 252, y: 36, w: 160, h: 60 },
  sp_modulo: { x: 252, y: 168, w: 160, h: 112 },
  sp_backend: { x: 456, w: 136, h: 64, y: [36, 124, 212, 300] },
  banda: { x: 8, y: 390, w: 584, h: 44 },
};
const INTERLINEA = 18;

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const trova = (lista, id, cosa) => { const x = lista.find((v) => v.id === id); if (!x) throw new Error(`${cosa} sconosciuto: ${id}`); return x; };
/** Testo con la forma singolare quando n vale 1 (o 0, se esiste la variante): chiave_1 / chiave_0 nello scenario. */
export function plurale(T, chiave, n, valori) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : n === 0 && T[`${chiave}_0`] ? `${chiave}_0` : chiave;
  return riempi(T[k], { ...valori, n });
}

/** Chi sceglie il backend: la variabile se impostata (vince), altrimenti il file; valido se fra gli ammessi. */
export function backendScelto(sc, s) {
  const daVariabile = s.variabile !== "";
  const valore = daVariabile ? s.variabile : s.file_backend;
  return { valore, da: daVariabile ? "variabile" : "file", valido: sc.config.ammessi.includes(valore) };
}
/** Stato visibile di un backend secondo le condizioni (pronto, spento, senza chiave, senza rete). */
export function statoBackend(s, id) {
  if (id === "ollama" && !s.ollama_acceso) return "spento";
  if (id === "groq" && !s.chiave) return "senza_chiave";
  if (id === "groq" && !s.rete) return "offline";
  return "pronto";
}
/**
 * Esito della k-esima richiesta: tipo ok | variabile | ollama | chiave | rete; dove si ferma (commutatore, backend,
 * rete) e i testi (breve per la scena, completo per la finestra 4, risposta e versione breve del fumetto).
 */
export function esitoRichiesta(sc, s, k = 0) {
  const T = sc.testi;
  const scelto = backendScelto(sc, s);
  const d = trova(sc.domande, s.domanda, "domanda");
  if (!scelto.valido) {
    const testo = riempi(T.err_variabile, { valore: scelto.valore, ammessi: sc.config.ammessi.join(", ") });
    return { tipo: "variabile", backend: null, fermata: "commutatore", classe: "male", breve: T.breve_variabile, testo: riempi(T.esito_errore, { breve: T.breve_variabile }), errore: testo };
  }
  const b = trova(sc.backend, scelto.valore, "backend");
  let tipo = "ok";
  let errore = "";
  if (b.id === "ollama" && !s.ollama_acceso) { tipo = "ollama"; errore = riempi(T.err_ollama, { url: sc.ollama.url, modello: sc.ollama.modello }); }
  else if (b.id === "groq" && !s.chiave) { tipo = "chiave"; errore = T.err_chiave; }
  else if (b.id === "groq" && !s.rete) { tipo = "rete"; errore = T.err_rete; }
  if (tipo !== "ok") return { tipo, backend: b.id, fermata: tipo === "rete" ? "rete" : "backend", classe: "male", breve: T[`breve_${tipo}`], testo: riempi(T.esito_errore, { breve: T[`breve_${tipo}`] }), errore };
  const i = Math.min(k, d.risposte[b.id].length - 1);
  return {
    tipo, backend: b.id, fermata: null, classe: "ok", breve: riempi(T.breve_ok, { backend: b.nome }),
    testo: riempi(T.esito_ok, { backend: b.nome, modello: b.modello }), risposta: d.risposte[b.id][i], rispostaBreve: d.brevi[b.id][i],
  };
}
/** «Chiedi due volte»: le due risposte e se sono identiche (il finto si', i modelli veri no). */
export function chiediDue(sc, s) {
  const a = esitoRichiesta(sc, s, 0), b = esitoRichiesta(sc, s, 1);
  return { esiti: [a, b], uguali: a.tipo === "ok" && b.tipo === "ok" ? a.risposta === b.risposta : null };
}
/** Posti da toccare per una modifica con uno stile: bersagli, quanti, quanti sono chiamanti. */
export function postiDaToccare(sc, idModifica, stile) {
  if (!["interfaccia", "sparso"].includes(stile)) throw new Error(`stile sconosciuto: ${stile}`);
  const m = trova(sc.modifiche, idModifica, "modifica");
  const posti = m[stile];
  const chiamanti = posti.filter((p) => sc.chiamanti.some((c) => c.id === p.bersaglio)).length;
  return { posti, n: posti.length, chiamanti };
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => trova(sc.risposte_gioco, id, "risposta").nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.giusta ? "giusto" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, giusta: nome(c.giusta), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length }) };
}

const centroBackend = (i) => ({ x: GEO.backend.x, y: GEO.backend.y[i] + GEO.backend.h / 2 });
/** Angolo (gradi) della leva verso il backend id; null = valore non ammesso (la leva si mette a riposo, in basso). */
export function angoloLeva(id) {
  const i = BACKEND_ID.indexOf(id);
  if (i < 0) return 90;
  const p = centroBackend(i);
  return Math.round((Math.atan2(p.y - GEO.C.y, p.x - GEO.C.x) * 180) / Math.PI);
}
/** Partenza delle richieste: il bordo destro del fumetto della domanda. */
export function partenza(righeFumetto) {
  const f = GEO.fumetto;
  return { x: f.x + f.w, y: f.y + 8 + (Math.max(1, righeFumetto) * INTERLINEA) / 2 };
}
/** Tappe della richiesta (segmenti per kit.tracciato) e dove si ferma. */
export function tappeRichiesta(sc, s, righeFumetto) {
  const e = esitoRichiesta(sc, s);
  const p0 = partenza(righeFumetto);
  const bordo = { x: GEO.C.x - GEO.C.r, y: GEO.C.y };
  const segmenti = [{ cubica: [p0, { x: p0.x + 30, y: p0.y }, { x: bordo.x - 30, y: bordo.y }, bordo] }];
  if (e.fermata === "commutatore") return { segmenti, fermata: "commutatore", esito: e };
  const i = BACKEND_ID.indexOf(e.backend);
  const arrivo = centroBackend(i);
  segmenti.push({ linea: [bordo, { x: GEO.C.x, y: GEO.C.y }] });
  segmenti.push({ linea: [{ x: GEO.C.x, y: GEO.C.y }, arrivo] });
  return { segmenti, fermata: e.fermata, esito: e, arrivo, meta: { x: (GEO.C.x + arrivo.x) / 2, y: (GEO.C.y + arrivo.y) / 2 } };
}
/** Spazi dei testi dinamici: le prove controllano che ogni testo ci stia (IT e EN). */
export function limiti() {
  return {
    fumetto: { max: GEO.fumetto.w - 16, righe: GEO.fumetto.righe, px: PX.testo },
    risposta: { max: GEO.risposte.w - 16, righe: GEO.risposte.righe, px: PX.testo },
    codice: { max: GEO.chiamante.w - 24, px: PX.testo },
    chip: { max: GEO.chip_file.w - 16, px: PX.testo },
    backend: { max: GEO.backend.w - 24, px: PX.testo },
    badge: { max: GEO.backend.w - 24, px: PX.testo },
    nota: { max: 200, righe: 2, px: PX.testo },
    banda: { max: GEO.banda.w - 24, px: PX.testo },
  };
}
/** Etichette fisse della scena (coordinate, px, riquadro) per il disegno e per le prove dei bordi. */
export function geometria(sc, kit, vista) {
  const E = sc.etichette;
  const out = [];
  const box = (b) => ({ x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h });
  out.push({ id: "titolo", x: GEO.titolo.x, y: GEO.titolo.y, anchor: "start", testo: E[`titolo_${vista}`], px: PX.titolo, grassetto: true });
  if (vista === "commutatore") {
    const rc = box(GEO.chiamante);
    out.push({ id: "chiamante", x: GEO.chiamante.x + 12, y: 60, anchor: "start", testo: E.chiamante, px: PX.nome, grassetto: true, riquadro: rc });
    sc.codice_chiamante.forEach((r, k) => out.push({ id: `codice_${k}`, x: GEO.chiamante.x + 12, y: GEO.codice_y0 + k * INTERLINEA, anchor: "start", testo: r, px: PX.testo, mono: true, riquadro: rc }));
    kit.aCapoPx(E.righe_cambiate, PX.testo, GEO.chiamante.w - 24).forEach((r, k) => out.push({ id: `righe_${k}`, x: GEO.chiamante.x + 12, y: GEO.contatore.y + k * INTERLINEA, anchor: "start", testo: r, px: PX.testo, riquadro: rc }));
    out.push({ id: "chip_file_nome", x: GEO.chip_file.x + 8, y: GEO.chip_file.y + 19, anchor: "start", testo: E.file_config, px: PX.testo, mono: true, riquadro: box(GEO.chip_file) });
    out.push({ id: "chip_var_nome", x: GEO.chip_var.x + 8, y: GEO.chip_var.y + 19, anchor: "start", testo: sc.config.variabile_backend, px: PX.testo, mono: true, riquadro: box(GEO.chip_var) });
    out.push({ id: "commutatore", x: GEO.C.x, y: GEO.sotto_commutatore, anchor: "middle", testo: E.commutatore, px: PX.testo, grassetto: true });
    sc.backend.forEach((b, i) => {
      const r = { x0: GEO.backend.x, x1: GEO.backend.x + GEO.backend.w, y0: GEO.backend.y[i], y1: GEO.backend.y[i] + GEO.backend.h };
      out.push({ id: `nome_${b.id}`, x: GEO.backend.x + 12, y: GEO.backend.y[i] + 24, anchor: "start", testo: b.nome, px: PX.nome, grassetto: true, riquadro: r });
      out.push({ id: `modello_${b.id}`, x: GEO.backend.x + 12, y: GEO.backend.y[i] + 46, anchor: "start", testo: b.modello, px: PX.testo, mono: !!b.modello_codice, riquadro: r });
    });
  } else {
    const c = GEO.sp_chiamanti;
    sc.chiamanti.forEach((ch, i) => {
      const r = { x0: c.x, x1: c.x + c.w, y0: c.y0 + i * c.passo, y1: c.y0 + i * c.passo + c.h };
      out.push({ id: `sp_${ch.id}`, x: c.x + 12, y: r.y0 + 24, anchor: "start", testo: ch.nome, px: PX.testo, grassetto: true, riquadro: r });
    });
    out.push({ id: "sp_config", x: GEO.sp_config.x + 12, y: GEO.sp_config.y + 24, anchor: "start", testo: E.file_config, px: PX.testo, mono: true, grassetto: true, riquadro: box(GEO.sp_config) });
    out.push({ id: "sp_modulo", x: GEO.sp_modulo.x + 12, y: GEO.sp_modulo.y + 24, anchor: "start", testo: E.modulo, px: PX.nome, grassetto: true, riquadro: box(GEO.sp_modulo) });
    E.modulo_sotto.split(" → ").forEach((r, k) => out.push({ id: `sp_modulo_${k}`, x: GEO.sp_modulo.x + 12, y: GEO.sp_modulo.y + 50 + k * INTERLINEA, anchor: "start", testo: k ? `→ ${r}` : r, px: PX.testo, mono: true, riquadro: box(GEO.sp_modulo) }));
    sc.backend.forEach((b, i) => {
      const r = { x0: GEO.sp_backend.x, x1: GEO.sp_backend.x + GEO.sp_backend.w, y0: GEO.sp_backend.y[i], y1: GEO.sp_backend.y[i] + GEO.sp_backend.h };
      out.push({ id: `sp_b_${b.id}`, x: GEO.sp_backend.x + 12, y: r.y0 + 26, anchor: "start", testo: b.nome, px: PX.nome, grassetto: true, riquadro: r });
    });
    const r4 = { x0: GEO.sp_backend.x, x1: GEO.sp_backend.x + GEO.sp_backend.w, y0: GEO.sp_backend.y[3], y1: GEO.sp_backend.y[3] + GEO.sp_backend.h };
    out.push({ id: "sp_b_nuovo", x: GEO.sp_backend.x + 12, y: r4.y0 + 26, anchor: "start", testo: E.nuovo_backend, px: PX.nome, grassetto: true, riquadro: r4 });
    out.push({ id: "banda", x: GEO.banda.x + 12, y: GEO.banda.y + 28, anchor: "start", testo: vista === "decidi" ? E.titolo_caso : E.posti, px: PX.testo, grassetto: true, riquadro: box(GEO.banda) });
  }
  return out;
}
/** Riquadro (x0, y0, x1, y1) stimato di un'etichetta. */
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Riquadro di un bersaglio della vista «Dettagli sparsi» (chiamante, config, modulo, nuovo backend). */
export function riquadroBersaglio(sc, bersaglio) {
  const c = GEO.sp_chiamanti;
  const i = sc.chiamanti.findIndex((x) => x.id === bersaglio);
  if (i >= 0) return { x: c.x, y: c.y0 + i * c.passo, w: c.w, h: c.h };
  if (bersaglio === "config") return { ...GEO.sp_config };
  if (bersaglio === "modulo") return { ...GEO.sp_modulo };
  if (bersaglio === "nuovo") return { x: GEO.sp_backend.x, y: GEO.sp_backend.y[3], w: GEO.sp_backend.w, h: GEO.sp_backend.h };
  throw new Error(`bersaglio sconosciuto: ${bersaglio}`);
}
/** Dove atterra la puntina su un bersaglio: angolo in basso a destra, lontano dai testi. */
export function puntoPuntina(sc, bersaglio) {
  const r = riquadroBersaglio(sc, bersaglio);
  return { x: r.x + r.w - 15, y: r.y + r.h - 15 };
}

// ------------------------------------------------------------------ stile della lezione
const L = `.lz-${COMPONENTE}`;
const STILE = `
${L} .cb-gruppo { margin: 0 0 10px; }
${L} .cb-gruppo h4 { margin: 0 0 4px; font-size: 13px; color: var(--ka-tenue); }
${L} .cb-gruppo select { width: 100%; }
${L} .cb-azioni { display: grid; gap: 6px; }
${L} .cb-azioni .btn { justify-content: center; width: 100%; }
${L} .cb-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
${L} .cb-dettaglio { font-size: 14px; margin: 6px 0; overflow-wrap: anywhere; }
${L} .cb-voce code { font-family: var(--mono, monospace); font-size: 13px; white-space: pre-wrap; }
${L} .cb-dettaglio code { font-family: var(--mono, monospace); font-size: 13px; }
${L} .cb-scheda { margin: 8px 0; padding: 8px 10px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); border-radius: 0 10px 10px 0; font-size: 14px; }
${L} .cb-voce { margin: 3px 0; }
${L} .cb-scheda h4 { margin: 0 0 4px; font-size: 13px; color: var(--ka-tenue); }
${L} .cb-scheda.cb-groq { border-left-color: var(--ka-identita-3); }
${L} .cb-scheda.cb-esercizio { border-left-color: var(--ka-agente); background: var(--ka-agente-chiaro); }
${L} .cb-proprieta { display: grid; grid-template-columns: auto 1fr; gap: 2px 8px; }
${L} .cb-proprieta b { color: var(--ka-tenue); font-weight: 600; }
${L} .cb-elenco { display: grid; gap: 5px; margin: 6px 0; }
${L} .cb-elenco div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); overflow-wrap: anywhere; }
${L} .cb-elenco .giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
${L} .cb-elenco .sbagliato, ${L} .cb-elenco .vuoto { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
${L} .cb-elenco .corrente { outline: 2px solid var(--ka-azione); }
${L} .cb-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
`;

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
  for (const b of sc.backend) C(b.colore);
  const LIM = limiti();

  const s = { vista: "commutatore", file_backend: "finto", variabile: "", domanda: sc.domande[0].id, ollama_acceso: true, chiave: true, rete: true,
    stile: "interfaccia", modifica: sc.modifiche[0].id, scelte: {}, verificato: false, comandi: [], avvio: "" };
  let ultimo = null; // { tipo: "richiesta" | "due" | "conta", ... } per la finestra 4
  let casoCorrente = -1;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' rivelate, una per ogni comando dello studente (mai a tempo)

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, titolo, ...figli) => { gruppi[id] = h("div", { class: "cb-gruppo" }, titolo ? h("h4", {}, titolo) : null, ...figli); return gruppi[id]; };
  const segmentato = (valori, etichetta, su, verticale) => h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group", "aria-label": etichetta },
    ...valori.map(([v, t]) => h("button", { "data-v": v, onclick: () => su(v) }, t)));
  const segDomanda = segmentato(sc.domande.map((d) => [d.id, d.testo]), E.domanda, (v) => cambia({ domanda: v }, "chiedi"), true);
  const selVariabile = h("select", { "aria-label": E.variabile, onchange: (e) => cambia({ variabile: e.target.value }, "leva") },
    ...sc.valori_variabile.map((v) => h("option", { value: v }, v === "" ? E.non_impostata : v)));
  const segFile = segmentato(sc.config.ammessi.map((v) => [v, v]), E.file_backend, (v) => cambia({ file_backend: v }, "leva"));
  const interruttore = (testo, chiave) => {
    const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => cambia({ [chiave]: e.target.checked }, "condizioni") });
    return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp, chiave };
  };
  const inter = [interruttore(E.ollama_acceso, "ollama_acceso"), interruttore(E.chiave, "chiave"), interruttore(E.rete, "rete")];
  const btnChiedi = h("button", { class: "btn btn-primario", onclick: () => esegui("chiedi") }, E.chiedi);
  const btnDue = h("button", { class: "btn", onclick: () => esegui("chiedi_due") }, E.chiedi_due);
  const segStile = segmentato([["interfaccia", E.stile_interfaccia], ["sparso", E.stile_sparso]], E.stile, (v) => cambia({ stile: v }, "conta"));
  const selModifica = h("select", { "aria-label": E.modifica, onchange: (e) => cambia({ modifica: e.target.value }, "conta") },
    ...sc.modifiche.map((m) => h("option", { value: m.id }, m.nome)));
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { "aria-label": riempi(T.caso, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "cb-scelta" }, h("span", {}, `${riempi(T.caso, { n: i + 1 })} · ${c.testo}`), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(h("div", { class: "cb-azioni" }, btnControlla));
  comandi.append(h("h3", {}, E.titolo_comandi),
    gruppo("domanda", E.domanda, segDomanda),
    gruppo("file", E.file_backend, segFile),
    gruppo("variabile", E.variabile, selVariabile),
    gruppo("condizioni", E.condizioni, ...inter.map((x) => x.nodo)),
    gruppo("stile", E.stile, segStile),
    gruppo("modifica", E.modifica, selModifica),
    gruppo("decidi", null, zonaDecidi),
    gruppo("chiedi", null, h("div", { class: "cb-azioni" }, btnChiedi)),
    gruppo("chiedi_due", null, h("div", { class: "cb-azioni" }, btnDue)));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const destra = h("aside", { class: "pannello destra" });
  let V = null;

  function costruisciCommutatore() {
    const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
    const v = { S, cam: S.camera, b: {} };
    const geo = geometria(sc, kit, "commutatore");
    const et = (id) => geo.find((x) => x.id === id);
    const scrivi = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...attr }, e.testo);
    v.cam.append(scrivi(et("titolo"), { fill: C("tenue") }));
    // chiamante
    const ch = GEO.chiamante;
    const gCh = s_("g", {});
    gCh.append(s_("rect", { x: ch.x, y: ch.y, width: ch.w, height: ch.h, rx: 16, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 }));
    gCh.append(scrivi(et("chiamante"), { fill: C("agente", "testo") }));
    geo.filter((x) => x.id.startsWith("codice_")).forEach((e) => gCh.append(scrivi(e, { fill: C("tenue") })));
    v.fumettoFondo = s_("rect", { x: GEO.fumetto.x, y: GEO.fumetto.y, width: GEO.fumetto.w, height: 40, rx: 12, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 });
    v.fumettoTesto = s_("g", {});
    v.risposte = s_("g", {});
    geo.filter((x) => x.id.startsWith("righe_")).forEach((e) => gCh.append(scrivi(e, { fill: C("tenue") })));
    const yNum = GEO.contatore.y + geo.filter((x) => x.id.startsWith("righe_")).length * INTERLINEA + GEO.contatore.dopo;
    v.contatore = tx({ x: ch.x + 12, y: yNum, "font-size": PX.numero, "font-weight": 800, fill: C("ok", "testo") }, "0");
    gCh.append(v.fumettoFondo, v.fumettoTesto, v.risposte, v.contatore);
    v.cam.append(gCh);
    // fili d'ingresso del commutatore (file e variabile), chip
    const cf = GEO.chip_file, cv = GEO.chip_var, c0 = GEO.C;
    // il filo del file scende lungo il bordo sinistro dei chip (mai sopra il chiamante) ed entra nel disco da sinistra in alto
    v.filoFile = s_("path", { d: `M${cf.x},${cf.y + cf.h / 2} C${cf.x - 10},${cf.y + cf.h / 2} ${cf.x - 10},${cv.y + cv.h + 30} ${c0.x - c0.r * 0.87},${c0.y - c0.r * 0.5}`, fill: "none", stroke: C("linea"), "stroke-width": 3 });
    v.filoVar = s_("path", { d: `M${c0.x},${cv.y + cv.h} L${c0.x},${c0.y - c0.r}`, fill: "none", stroke: C("linea"), "stroke-width": 3 });
    const chip = (b, nomeE) => {
      const g = s_("g", {});
      const r = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
      const val = tx({ class: "ka-mono", x: b.x + 8, y: b.y + 39, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
      g.append(r, scrivi(nomeE, { fill: C("tenue") }), val);
      return { g, r, val };
    };
    v.chipFile = chip(cf, et("chip_file_nome"));
    v.chipVar = chip(cv, et("chip_var_nome"));
    v.cam.append(v.filoFile, v.filoVar, v.chipFile.g, v.chipVar.g);
    // fili verso i backend e commutatore con la leva
    sc.backend.forEach((b, i) => {
      const p = centroBackend(i);
      const filo = s_("path", { d: `M${c0.x},${c0.y} L${p.x},${p.y}`, fill: "none", stroke: C("linea"), "stroke-width": 3 });
      v.cam.append(filo);
      v.b[b.id] = { filo, i };
    });
    // interruzione della rete sul filo di groq
    const ig = BACKEND_ID.indexOf("groq");
    const pg = centroBackend(ig);
    const meta = { x: (c0.x + pg.x) / 2, y: (c0.y + pg.y) / 2 };
    v.taglio = s_("g", { opacity: 0 }, s_("circle", { cx: meta.x, cy: meta.y, r: 11, fill: C("carta"), stroke: C("errore"), "stroke-width": 2.5 }),
      s_("path", { d: `M${meta.x - 5},${meta.y - 5} L${meta.x + 5},${meta.y + 5} M${meta.x + 5},${meta.y - 5} L${meta.x - 5},${meta.y + 5}`, stroke: C("errore", "testo"), "stroke-width": 2.5 }));
    v.cam.append(v.taglio);
    v.disco = s_("circle", { class: "ka-bordo-fuoco", cx: c0.x, cy: c0.y, r: c0.r, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 3 });
    v.leva = s_("g", {});
    v.leva.append(s_("line", { x1: c0.x, y1: c0.y, x2: c0.x + c0.r - 6, y2: c0.y, stroke: C("agente", "testo"), "stroke-width": 7, "stroke-linecap": "round" }),
      s_("circle", { cx: c0.x + c0.r - 6, cy: c0.y, r: 6, fill: C("agente", "testo") }));
    v.leva.style.setProperty("transform-box", "view-box");
    v.leva.style.setProperty("transform-origin", `${c0.x}px ${c0.y}px`);
    v.mozzo = s_("circle", { cx: c0.x, cy: c0.y, r: 9, fill: C("carta"), stroke: C("agente", "testo"), "stroke-width": 3 });
    v.cam.append(v.disco, v.leva, v.mozzo, scrivi(et("commutatore"), { fill: C("agente", "testo") }));
    v.notaVince = s_("g", {});
    v.cam.append(v.notaVince);
    // backend
    sc.backend.forEach((b, i) => {
      const y = GEO.backend.y[i];
      const g = s_("g", { "data-backend": b.id });
      const box = s_("rect", { x: GEO.backend.x, y, width: GEO.backend.w, height: GEO.backend.h, rx: 14, fill: C("carta"), stroke: C(b.colore), "stroke-width": 2.5 });
      const badgeFondo = s_("rect", { x: GEO.backend.x + 12, y: y + 60, width: 80, height: 26, rx: 13, fill: C("ok", "chiaro") });
      const badgeTesto = tx({ x: GEO.backend.x + 22, y: y + 78, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, " ");
      g.append(box, scrivi(et(`nome_${b.id}`), { fill: C(b.colore, "testo") }), scrivi(et(`modello_${b.id}`), { fill: C("inchiostro") }), badgeFondo, badgeTesto);
      v.cam.append(g);
      Object.assign(v.b[b.id], { g, box, badgeFondo, badgeTesto, y });
    });
    v.gettone = s_("g", { opacity: 0 });
    v.gettoneFondo = s_("rect", { x: -11, y: -9, width: 22, height: 18, rx: 6, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
    v.gettone.append(v.gettoneFondo, s_("path", { d: "M-6,-3 L0,2 L6,-3", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
    R.posiziona(v.gettone, partenza(1));
    v.note = s_("g", {});
    v.cam.append(v.gettone, v.note);
    v.angolo = null;
    return v;
  }

  function costruisciSparso(vista) {
    const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
    const v = { S, cam: S.camera, box: {}, fili: [], vista };
    const geo = geometria(sc, kit, vista);
    const scrivi = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...attr }, e.testo);
    v.cam.append(scrivi(geo.find((x) => x.id === "titolo"), { fill: C("tenue") }));
    v.gFili = s_("g", {});
    v.cam.append(v.gFili);
    const riquadro = (id, r, ruolo, e) => {
      const g = s_("g", {});
      const rect = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2.2 });
      g.append(rect);
      for (const x of e) g.append(scrivi(x, { fill: C(ruolo === "agente" ? "agente" : ruolo, "testo") }));
      v.cam.append(g);
      v.box[id] = { g, rect, r };
      return g;
    };
    sc.chiamanti.forEach((ch) => {
      const r = riquadroBersaglio(sc, ch.id);
      riquadro(ch.id, r, "agente", [geo.find((x) => x.id === `sp_${ch.id}`)]);
      const cod = tx({ class: "ka-mono", x: r.x + 12, y: r.y + 52, "font-size": PX.testo, fill: C("tenue") }, " ");
      v.box[ch.id].g.append(cod);
      v.box[ch.id].codice = cod;
    });
    riquadro("config", GEO.sp_config, "ragiona", [geo.find((x) => x.id === "sp_config")]);
    riquadro("modulo", GEO.sp_modulo, "agente", geo.filter((x) => x.id.startsWith("sp_modulo")));
    sc.backend.forEach((b, i) => riquadro(`b_${b.id}`, { x: GEO.sp_backend.x, y: GEO.sp_backend.y[i], w: GEO.sp_backend.w, h: GEO.sp_backend.h }, b.colore, [geo.find((x) => x.id === `sp_b_${b.id}`)]));
    riquadro("nuovo", riquadroBersaglio(sc, "nuovo"), "neutro", [geo.find((x) => x.id === "sp_b_nuovo")]);
    v.box.nuovo.rect.setAttribute("stroke-dasharray", "6 5");
    v.box.nuovo.g.setAttribute("opacity", "0");
    const b = GEO.banda;
    v.cam.append(s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }));
    v.cam.append(scrivi(geo.find((x) => x.id === "banda"), { fill: C("tenue") }));
    const xNum = b.x + 24 + kit.larghezzaStimata(vista === "decidi" ? E.titolo_caso : E.posti, PX.testo, { grassetto: true });
    v.numero = tx({ x: xNum, y: b.y + 32, "font-size": PX.numero, "font-weight": 800, fill: C("errore", "testo") }, "0");
    v.sottoNumero = tx({ x: xNum + 44, y: b.y + 28, "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, " ");
    v.cam.append(v.numero, v.sottoNumero);
    v.puntine = s_("g", {});
    v.cam.append(v.puntine);
    return v;
  }
  function filoSparso(v, a, b, ruolo) {
    const d = `M${a.x},${a.y} C${(a.x + b.x) / 2},${a.y} ${(a.x + b.x) / 2},${b.y} ${b.x},${b.y}`;
    const p = s_("path", { d, fill: "none", stroke: C(ruolo), "stroke-width": 2, opacity: 0.8 });
    v.gFili.append(p);
    return p;
  }
  function disegnaFiliSparso(v, stile) {
    v.gFili.replaceChildren();
    const m = GEO.sp_modulo, cfg = GEO.sp_config;
    const ingressoBackend = (i) => ({ x: GEO.sp_backend.x, y: GEO.sp_backend.y[i] + GEO.sp_backend.h / 2 });
    sc.chiamanti.forEach((ch) => {
      const r = riquadroBersaglio(sc, ch.id);
      const da = { x: r.x + r.w, y: r.y + r.h / 2 };
      if (stile === "interfaccia") filoSparso(v, da, { x: m.x, y: m.y + m.h / 2 }, "agente");
      else BACKEND_ID.forEach((id, i) => filoSparso(v, da, ingressoBackend(i), "errore"));
      v.box[ch.id].codice.textContent = sc.codice_stile[stile];
    });
    if (stile === "interfaccia") {
      BACKEND_ID.forEach((id, i) => filoSparso(v, { x: m.x + m.w, y: m.y + m.h / 2 }, ingressoBackend(i), "agente"));
      filoSparso(v, { x: cfg.x + cfg.w / 2, y: cfg.y + cfg.h }, { x: m.x + m.w / 2, y: m.y }, "ragiona");
    }
    v.box.modulo.g.setAttribute("opacity", stile === "interfaccia" ? "1" : String(kit.SCENA.sbiadito));
    v.box.config.g.setAttribute("opacity", stile === "interfaccia" ? "1" : String(kit.SCENA.sbiadito));
  }

  function montaVista() {
    const nuova = s.vista === "commutatore" ? costruisciCommutatore() : costruisciSparso(s.vista);
    if (V) V.S.svg.replaceWith(nuova.S.svg); else scena.prepend(nuova.S.svg);
    V = nuova;
    V.nome = s.vista;
  }

  // ------------------------------------------------ disegno dello stato (senza movimento)
  function scriviFumetto(testo) {
    const righe = kit.aCapoPx(testo, PX.testo, LIM.fumetto.max).slice(0, LIM.fumetto.righe);
    V.fumettoFondo.setAttribute("height", String(righe.length * INTERLINEA + 14));
    V.fumettoTesto.replaceChildren(tx({ x: GEO.fumetto.x + 8, y: GEO.fumetto.y + 20, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, righe));
    return righe.length;
  }
  function ruoloStato(st) { return st === "pronto" ? "ok" : st === "spento" || st === "offline" ? "neutro" : "errore"; }
  function disegnaBadge(id, anima) {
    const st = statoBackend(s, id);
    const b = V.b[id];
    const testo = E[`stato_${st}`];
    const r = ruoloStato(st);
    b.badgeTesto.textContent = testo;
    b.badgeFondo.setAttribute("width", String(Math.ceil(kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 20)));
    if (anima) {
      R.trasforma(b.badgeFondo, { fill: C(r, "chiaro") });
      R.trasforma(b.badgeTesto, { fill: C(r, "testo") });
      R.pulsa(b.badgeFondo, { scala: 1.1 });
    } else {
      b.badgeFondo.style.setProperty("fill", C(r, "chiaro"));
      b.badgeTesto.style.setProperty("fill", C(r, "testo"));
    }
    if (id === "groq") V.taglio.setAttribute("opacity", s.rete ? "0" : "1");
    b.box.style.setProperty("stroke-dasharray", st === "pronto" ? "none" : "6 5");
  }
  function disegnaChip() {
    const sc_ = backendScelto(sc, s);
    V.chipFile.val.textContent = riempi(E.chip_file_valore, { valore: s.file_backend });
    V.chipVar.val.textContent = s.variabile === "" ? E.non_impostata : riempi(E.chip_var_valore, { valore: s.variabile });
    V.chipVar.val.style.setProperty("fill", s.variabile === "" ? C("tenue") : sc_.valido ? C("inchiostro") : C("errore", "testo"));
    const vinceVar = sc_.da === "variabile";
    V.chipVar.r.style.setProperty("stroke", vinceVar ? C("agente") : C("linea"));
    V.chipFile.r.style.setProperty("stroke", vinceVar ? C("linea") : C("agente"));
    V.filoVar.style.setProperty("stroke", vinceVar ? C("agente") : C("linea"));
    V.filoFile.style.setProperty("stroke", vinceVar ? C("linea") : C("agente"));
    V.chipFile.g.setAttribute("opacity", vinceVar ? String(kit.SCENA.sbiadito) : "1");
    V.notaVince.replaceChildren(tx({ x: GEO.C.x, y: GEO.nota_vince, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, vinceVar ? T.vince_variabile : T.vale_file));
  }
  /** Il guasto si legge nel riquadro del backend: il cartellino dello stato diventa la nota rossa (niente note sopra altri testi). */
  function mostraGuastoNelBadge(id, testo) {
    const b = V.b[id];
    b.badgeTesto.textContent = testo;
    b.badgeFondo.setAttribute("width", String(Math.ceil(kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 20)));
    b.badgeFondo.style.setProperty("fill", C("errore", "chiaro"));
    b.badgeTesto.style.setProperty("fill", C("errore", "testo"));
    R.pulsa(b.badgeFondo, { scala: 1.1 });
  }
  function evidenziaFilo() {
    const sc_ = backendScelto(sc, s);
    for (const id of BACKEND_ID) {
      const scelto = sc_.valido && sc_.valore === id;
      V.b[id].filo.style.setProperty("stroke", scelto ? C(trova(sc.backend, id, "backend").colore) : C("linea"));
      V.b[id].filo.style.setProperty("stroke-width", scelto ? "5" : "3");
      V.b[id].g.style.setProperty("opacity", scelto || !sc_.valido ? "1" : String(kit.SCENA.sbiadito));
    }
  }
  async function ruotaLeva(anima) {
    const sc_ = backendScelto(sc, s);
    const a = angoloLeva(sc_.valido ? sc_.valore : null);
    const da = V.angolo === null ? a : V.angolo;
    V.angolo = a;
    if (!anima || da === a) { V.leva.style.setProperty("transform", `rotate(${a}deg)`); return true; }
    const ok = await R.anima(V.leva, [{ transform: `rotate(${da}deg)` }, { transform: `rotate(${a}deg)` }], { durata: D.lunga, curva: sc_.valido ? kit.CURVE.rimbalzo : kit.CURVE.muove });
    if (ok && !sc_.valido) { if (!(await R.scuoti(V.disco, { ampiezza: 4 }))) return false; }
    return ok;
  }
  function scriviRisposte(lista) {
    V.risposte.replaceChildren();
    let y = GEO.risposte.y0;
    for (const r of lista) {
      const righe = kit.aCapoPx(r.testo, PX.testo, LIM.risposta.max, { grassetto: true }).slice(0, LIM.risposta.righe);
      const g = s_("g", {});
      g.append(s_("rect", { x: GEO.risposte.x, y, width: GEO.risposte.w, height: righe.length * INTERLINEA + 12, rx: 10, fill: C(r.ruolo, "chiaro"), stroke: C(r.ruolo), "stroke-width": 1.5 }),
        tx({ x: GEO.risposte.x + 8, y: y + 19, "font-size": PX.testo, "font-weight": 700, fill: C(r.ruolo, "testo") }, righe));
      V.risposte.append(g);
      if (r.anima) R.anima(g, [{ opacity: 0, translate: "0px 8px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
      y += righe.length * INTERLINEA + 20;
    }
    return y;
  }
  function disegnaFermo() {
    montaVista();
    if (s.vista === "commutatore") {
      scriviFumetto(trova(sc.domande, s.domanda, "domanda").testo);
      disegnaChip();
      for (const id of BACKEND_ID) disegnaBadge(id, false);
      ruotaLeva(false);
      evidenziaFilo();
    } else {
      disegnaFiliSparso(V, s.vista === "decidi" ? "interfaccia" : s.stile);
      V.numero.textContent = s.vista === "decidi" ? "–" : "0";
      V.numero.style.setProperty("fill", C(s.vista === "decidi" ? "agente" : "errore", "testo"));
    }
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ finestra 4
  function scheda(classe, titolo, ...figli) { return h("div", { class: `cb-scheda ${classe}` }, titolo ? h("h4", {}, titolo) : null, ...figli); }
  function schedaEsercizio() {
    return scheda("cb-esercizio", E.titolo_esercizio, h("b", {}, riempi(T.esercizio, { n: sc.esercizio.numero, titolo: sc.esercizio.titolo })), h("div", {}, sc.esercizio.cosa));
  }
  /** Legenda della scena: ogni figura ha la sua riga (segno: che cosa vuol dire). Senza la voce della vista si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda[s.vista];
    if (!Array.isArray(righe)) throw new Error(`legenda mancante per la vista «${s.vista}»`);
    return righe.length ? [scheda("cb-legenda", E.titolo_legenda, ...righe.map((r) => h("div", { class: "cb-voce" }, h("b", {}, `${r.segno}: `), r.significa)))] : [];
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_esiti)];
    if (s.vista === "commutatore") {
      const sc_ = backendScelto(sc, s);
      const esito = ultimo && ultimo.tipo !== "conta" ? ultimo : null;
      figli.push(h("div", { class: `esito-scheda ${esito ? esito.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, esito ? esito.testo : trova(sc.domande, s.domanda, "domanda").testo)));
      if (esito && esito.dettagli) for (const d of esito.dettagli) figli.push(h("p", { class: "cb-dettaglio" }, d));
      if (sc_.valido) {
        const b = trova(sc.backend, sc_.valore, "backend");
        figli.push(scheda("", `${E.titolo_backend}: ${b.nome}`, h("div", { class: "cb-proprieta" },
          h("b", {}, E.prop_modello), h("span", {}, b.modello), h("b", {}, E.prop_rete), h("span", {}, b.rete), h("b", {}, E.prop_chiave), h("span", {}, b.chiave),
          h("b", {}, E.prop_costo), h("span", {}, b.costo), h("b", {}, E.prop_ripetibile), h("span", {}, b.ripetibile))));
        if (b.id === "groq") {
          const g = sc.groq;
          figli.push(scheda("cb-groq", E.titolo_limiti, h("div", {}, riempi(T.limiti, { modello: g.modello, rpm: g.richieste_al_minuto, tpm: g.token_al_minuto, rpd: g.richieste_al_giorno, data: g.verificato_il }))));
        }
      }
    } else if (s.vista === "sparso") {
      const p = postiDaToccare(sc, s.modifica, s.stile);
      const m = trova(sc.modifiche, s.modifica, "modifica");
      const stile = s.stile === "interfaccia" ? E.stile_interfaccia : E.stile_sparso;
      figli.push(h("div", { class: `esito-scheda ${p.chiamanti ? "avviso" : "ok"}`, "aria-live": "polite" }, h("div", {}, plurale(T, "conta_esito", p.n, { modifica: m.nome, stile, c: p.chiamanti }))));
      figli.push(h("div", { class: "cb-elenco" }, ...p.posti.map((x) => h("div", {}, x.cosa))));
      figli.push(h("p", { class: "cb-dettaglio" }, m.spiega));
      if (s.stile === "sparso") figli.push(scheda("cb-codice", E.titolo_codice, ...sc.codice_tradotto.map((r) => h("div", { class: "cb-voce" }, h("code", {}, r.riga), h("div", {}, r.vuol_dire)))));
    } else {
      figli.push(h("h4", {}, E.titolo_caso));
      if (s.verificato) {
        const v = verifica(sc, s);
        const rivelateTutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!rivelateTutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, rivelateTutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        figli.push(h("div", { class: "cb-elenco" }, ...v.righe.slice(0, rivelati).map((r, i) => h("div", { class: `${r.esito}${i === casoCorrente ? " corrente" : ""}` }, r.testo))));
      } else figli.push(h("p", { class: "cb-dettaglio" }, E.consegna_decidi));
    }
    figli.push(...schedaLegenda());
    figli.push(schedaEsercizio(), h("div", { class: "cb-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (grp, valore) => grp.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === valore)));
    premi(segDomanda, s.domanda);
    premi(segFile, s.file_backend);
    premi(segStile, s.stile);
    selVariabile.value = s.variabile;
    selModifica.value = s.modifica;
    for (const x of inter) x.inp.checked = s[x.chiave];
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const id of GRUPPI) gruppi[id].classList.toggle("nascosto", !s.comandi.includes(id));
  }

  // ------------------------------------------------ il viaggio della richiesta
  async function viaggio(k) {
    const d = trova(sc.domande, s.domanda, "domanda");
    const nr = scriviFumetto(d.testo);
    const t = tappeRichiesta(sc, s, nr);
    const e = esitoRichiesta(sc, s, k);
    const tratti = t.segmenti.map((x) => kit.tracciato([x]));
    const g = V.gettone, fondo = V.gettoneFondo;
    fondo.style.setProperty("fill", C("azione"));
    R.posiziona(g, tratti[0].inizio);
    g.setAttribute("opacity", "1");
    if (!(await R.pulsa(V.fumettoFondo, { scala: 1.04 }))) return null;
    const nota = (p, testo, ancora) => R.nota(V.note, { x: p.x, y: p.y, testo, ruolo: "errore", max: LIM.nota.max, ancora, grassetto: true, maxRighe: LIM.nota.righe });
    const va = (i, o = {}) => R.viaggia(g, tratti[i], { da: o.indietro ? 1 : 0, a: o.indietro ? 0 : o.fino ?? 1, durata: o.durata });
    if (t.fermata === "commutatore") {
      const ok = await R.rimbalza(g, tratti[0], { fino: 1, suUrto: () => { fondo.style.setProperty("fill", C("errore", "testo")); R.scuoti(V.disco); nota({ x: GEO.C.x, y: GEO.nota_vince + 34 }, e.breve, "middle"); } });
      return ok ? e : null;
    }
    if (!(await va(0)) || !(await va(1, { durata: D.viaggio * 0.4 }))) return null;
    const b = V.b[e.backend];
    const flusso = R.nastro(b.filo, { tratteggio: [10, 6] });
    if (t.fermata === "rete") {
      const ok = await R.rimbalza(g, tratti[2], { fino: 0.5, suUrto: () => { fondo.style.setProperty("fill", C("errore", "testo")); R.pulsa(V.taglio, { scala: 1.3 }); nota({ x: t.meta.x, y: t.meta.y + 34 }, e.breve, "middle"); } });
      flusso.ferma();
      return ok && (await va(1, { indietro: true, durata: D.viaggio * 0.4 })) && (await va(0, { indietro: true })) ? e : null;
    }
    if (t.fermata === "backend") {
      const ok = await R.rimbalza(g, tratti[2], { fino: 1, suUrto: () => { fondo.style.setProperty("fill", C("errore", "testo")); R.scuoti(b.g); mostraGuastoNelBadge(e.backend, e.breve); } });
      flusso.ferma();
      return ok && (await va(1, { indietro: true, durata: D.viaggio * 0.4 })) && (await va(0, { indietro: true })) ? e : null;
    }
    if (!(await va(2))) { flusso.ferma(); return null; }
    flusso.ferma();
    if (!(await R.pulsa(b.box, { scala: 1.03 }))) return false;
    fondo.style.setProperty("fill", C("ok", "testo"));
    const ritorno = R.nastro(b.filo, { tratteggio: [10, 6], inverso: true });
    const ok = (await va(2, { indietro: true })) && (await va(1, { indietro: true, durata: D.viaggio * 0.4 })) && (await va(0, { indietro: true }));
    ritorno.ferma();
    return ok ? e : null;
  }
  async function chiedi(volte) {
    R.annulla();
    disegnaFermo();
    if (s.vista !== "commutatore") return false; // i comandi della richiesta esistono solo nella vista del commutatore
    ultimo = null;
    disegnaDestra();
    const esiti = [];
    const bolle = [];
    for (let k = 0; k < volte; k++) {
      const e = await viaggio(k);
      if (!e) return false;
      V.gettone.setAttribute("opacity", "0");
      esiti.push(e);
      if (e.tipo === "ok") {
        bolle.push({ testo: e.rispostaBreve, ruolo: "ok", anima: true });
        bolle.forEach((x, i) => { x.anima = i === bolle.length - 1; });
        scriviRisposte(bolle);
      }
      if (!(await R.pulsa(V.contatore, { scala: 1.25 }))) return false;
    }
    const e0 = esiti[0];
    const dettagli = [];
    if (e0.tipo !== "ok") dettagli.push(e0.errore);
    else esiti.forEach((x) => dettagli.push(`«${x.risposta}»`));
    if (volte === 2 && esiti.every((x) => x.tipo === "ok")) {
      const uguali = esiti[0].risposta === esiti[1].risposta;
      const nome = trova(sc.backend, e0.backend, "backend").nome;
      bolle.forEach((x) => { x.ruolo = uguali ? "ok" : "avviso"; x.anima = false; });
      const y = scriviRisposte(bolle);
      V.risposte.append(tx({ x: GEO.risposte.x + 4, y: y + 10, "font-size": PX.testo, "font-weight": 800, fill: C(uguali ? "ok" : "avviso", "testo") }, uguali ? T.uguali : T.diverse));
      ultimo = { tipo: "due", classe: uguali ? "ok" : "avviso", testo: riempi(uguali ? T.esito_due_uguali : T.esito_due_diverse, { backend: nome }), dettagli };
    } else ultimo = { tipo: "richiesta", classe: e0.classe, testo: e0.testo, dettagli };
    disegnaDestra();
    return true;
  }
  async function conta() {
    R.annulla();
    disegnaFermo();
    if (s.vista !== "sparso") return false;
    const p = postiDaToccare(sc, s.modifica, s.stile);
    const mostraNuovo = p.posti.some((x) => x.bersaglio === "modulo");
    if (mostraNuovo) { if (!(await R.anima(V.box.nuovo.g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false; }
    let n = 0;
    for (const x of p.posti) {
      if (!(await cadePuntina(x.bersaglio))) return false;
      R.contatore(V.numero, n, n + 1, { durata: D.media });
      n += 1;
      V.sottoNumero.textContent = riempi(E.di_cui_chiamanti, { n: sc.chiamanti.filter((c) => p.posti.slice(0, n).some((y) => y.bersaglio === c.id)).length });
    }
    if (!p.n) { V.numero.textContent = "0"; V.numero.style.setProperty("fill", C("ok", "testo")); if (!(await R.pulsa(V.numero, { scala: 1.3 }))) return false; }
    V.sottoNumero.textContent = riempi(E.di_cui_chiamanti, { n: p.chiamanti });
    return true;
  }
  async function cadePuntina(bersaglio) {
    const arrivo = puntoPuntina(sc, bersaglio);
    const p = s_("g", { opacity: 1 });
    p.append(s_("circle", { cx: 0, cy: 0, r: 11, fill: C("errore", "testo"), stroke: C("carta"), "stroke-width": 2 }),
      tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, "!"));
    R.posiziona(p, { x: arrivo.x, y: Math.max(14, arrivo.y - 60) });
    V.puntine.append(p);
    const ok = await R.anima(p, [{ transform: `translate(${arrivo.x}px, ${Math.max(14, arrivo.y - 60)}px)` }, { transform: `translate(${arrivo.x}px, ${arrivo.y}px)` }], { durata: D.media, curva: kit.CURVE.rimbalzo });
    if (ok) R.pulsa(V.box[bersaglio].rect, { scala: 1.03 });
    return ok;
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» rivela la prima spiegazione, ogni pressione dopo («Mostra la
   * prossima») rivela la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo: lo studente
   * legge quanto vuole. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si ripete.
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && rivelati >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; rivelati = 0; }
    const i = rivelati;
    casoCorrente = -1;
    disegnaFermo();
    V.numero.textContent = `${i + 1}`;
    V.sottoNumero.textContent = riempi(T.caso_corrente, { n: i + 1, totale: sc.casi.length });
    V.puntine.replaceChildren();
    const r = trova(sc.risposte_gioco, sc.casi[i].giusta, "risposta");
    if (r.bersaglio === "modulo") {
      if (!(await R.anima(V.box.nuovo.g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
      V.box.nuovo.g.setAttribute("opacity", "1");
      if (!(await cadePuntina("nuovo"))) return false;
    } else if (!(await cadePuntina(r.bersaglio))) return false;
    rivelati = i + 1;
    casoCorrente = i;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function esegui(azione) {
    if (azione === "chiedi") return chiedi(1);
    if (azione === "chiedi_due") return chiedi(2);
    if (azione === "conta") return conta();
    return Promise.resolve(true);
  }
  async function cambia(diff, reazione) {
    R.annulla();
    Object.assign(s, diff);
    s.verificato = false;
    rivelati = 0;
    if (reazione === "chiedi") return chiedi(1);
    if (reazione === "conta") return conta();
    ultimo = null;
    if (s.vista !== "commutatore") { disegnaFermo(); return true; }
    V.gettone.setAttribute("opacity", "0");
    V.note.replaceChildren();
    V.risposte.replaceChildren();
    disegnaChip();
    evidenziaFilo();
    aggiornaComandi();
    disegnaDestra();
    if (reazione === "condizioni") { for (const id of BACKEND_ID) disegnaBadge(id, true); return true; }
    return ruotaLeva(true);
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    rivelati = 0;
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.scelte = { ...(nuovo.scelte || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!sc.valori_variabile.includes(nuovo.variabile)) throw new Error(`stato_animazione: variabile non prevista «${nuovo.variabile}»`);
    if (!sc.config.ammessi.includes(nuovo.file_backend)) throw new Error(`stato_animazione: backend del file non ammesso «${nuovo.file_backend}»`);
    trova(sc.domande, nuovo.domanda, "domanda");
    trova(sc.modifiche, nuovo.modifica, "modifica");
    if (!["interfaccia", "sparso"].includes(nuovo.stile)) throw new Error(`stato_animazione: stile sconosciuto «${nuovo.stile}»`);
    for (const k of ["ollama_acceso", "chiave", "rete", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((g) => !GRUPPI.includes(g))) throw new Error(`stato_animazione: comandi non validi ${JSON.stringify(nuovo.comandi)}`);
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    for (const [id, r] of Object.entries(nuovo.scelte)) { trova(sc.casi, id, "caso"); trova(sc.risposte_gioco, r, "risposta"); }
    R.annulla();
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.casi.length : 0;
    ultimo = null;
    casoCorrente = -1;
    disegnaFermo();
    esegui(s.avvio);
  }

  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));
  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => rivelati, stato: s, regia: R, chiedi, conta, controlla, esito: () => esitoRichiesta(sc, s), vista: () => V.nome },
  };
}
