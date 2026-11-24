// Lezione interattiva "Lo schema: chiedere la forma al modello e controllarla noi" (PO5.3, approfondimento C di O5;
// componente stampo_risposte): output nella forma di uno schema e validazione, con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Il motore scelto (finto, Ollama con format, Groq
// rigoroso o al meglio) manda la risposta del modello come una scheda JSON; i campi volano uno per uno nelle forme dello
// stampo (categoria, punteggio, motivo) e il coperchio ferma i campi in più. Ogni campo che combacia diventa verde, quello
// che non combacia diventa rosso con il messaggio del validatore; la risposta passa al CRM (la lista delle chiamate di
// oggi si riordina) oppure finisce fra le rifiutate. Con la validazione spenta le risposte storte arrivano al CRM.
// «Segui un rifiuto»: errore, un solo nuovo tentativo dichiarato, poi stop. «Decidi tu»: «Controlla» rivela la prima
// spiegazione, «Mostra la prossima» le altre, una per pressione (mai a tempo). Legenda e parole tecniche tradotte nella
// finestra 4. Testi, categorie e limiti dallo scenario.

const COMPONENTE = "stampo_risposte";
const VISTE = ["stampo", "decidi"];
const GRUPPI = ["motore", "risposta", "regole", "validazione", "invia", "segui", "decidi"];
const AVVII = ["", "invia", "segui"];
const REGOLE = ["elenco", "limiti", "obbligatori", "chiuso"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 18 };
export const VB = { w: 600, h: 440 };
const INTERLINEA = 18;

export const GEO = {
  titolo: { x: 8, y: 22 },
  motore: { x: 8, y: 36, w: 144, h: 84 },
  contatori: { x: 8, w: 144, h: 52, y: [140, 200, 260] },
  carta: { x: 168, y: 36, w: 244 },
  stampo: { x: 168, y: 140, w: 244, h: 236 },
  forma: { dy0: 50, passo: 52, h: 46, margine: 8 },
  coperchio: { dy: 208, h: 24 },
  crm: { x: 424, y: 36, w: 168, righe_y0: 84, passo: 40, h: 34 },
  banda: { x: 8, y: 384, w: 584, h: 48 },
};

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const trova = (lista, id, cosa) => { const x = lista.find((v) => v.id === id); if (!x) throw new Error(`${cosa} sconosciuto: ${id}`); return x; };
export function plurale(T, chiave, n, valori) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { ...valori, n });
}
const tutte = () => Object.fromEntries(REGOLE.map((r) => [r, true]));

// ------------------------------------------------------------------ logica (pura)

/** Lo schema JSON corrispondente alle regole accese dello stampo (quello passato al motore e al validatore). */
export function schemaAttivo(sc, regole) {
  const [cat, pun, mot] = sc.campi;
  const props = {
    [cat]: regole.elenco ? { type: "string", enum: [...sc.categorie] } : { type: "string" },
    [pun]: regole.limiti ? { type: "integer", minimum: sc.punteggio_min, maximum: sc.punteggio_max } : { type: "integer" },
    [mot]: { type: "string" },
  };
  const schema = { type: "object", properties: props };
  if (regole.obbligatori) schema.required = [...sc.campi];
  if (regole.chiuso) schema.additionalProperties = false;
  return schema;
}
/** Validatore minimo e deterministico (type, enum, minimum/maximum, required, additionalProperties): errori per campo. */
export function valida(sc, regole, campi) {
  const T = sc.testi;
  const schema = schemaAttivo(sc, regole);
  const errori = [];
  for (const nome of sc.campi) {
    const p = schema.properties[nome];
    if (!(nome in campi)) { if (schema.required) errori.push({ campo: nome, regola: "obbligatori", messaggio: riempi(T.err_obbligatorio, { campo: nome }) }); continue; }
    const v = campi[nome];
    if (p.type === "integer" && !Number.isInteger(v)) errori.push({ campo: nome, regola: "tipo", messaggio: riempi(T.err_tipo_intero, { campo: nome, valore: JSON.stringify(v) }) });
    else if (p.type === "string" && typeof v !== "string") errori.push({ campo: nome, regola: "tipo", messaggio: riempi(T.err_tipo_testo, { campo: nome, valore: JSON.stringify(v) }) });
    else if (p.enum && !p.enum.includes(v)) errori.push({ campo: nome, regola: "elenco", messaggio: riempi(T.err_elenco, { campo: nome, valore: JSON.stringify(v), ammessi: p.enum.join(", ") }) });
    else if (p.minimum !== undefined && (v < p.minimum || v > p.maximum)) errori.push({ campo: nome, regola: "limiti", messaggio: riempi(T.err_limiti, { campo: nome, valore: v, min: p.minimum, max: p.maximum }) });
  }
  for (const nome of Object.keys(campi)) if (!sc.campi.includes(nome) && schema.additionalProperties === false) errori.push({ campo: nome, regola: "chiuso", messaggio: riempi(T.err_in_piu, { campo: nome }) });
  return errori;
}
/**
 * Che cosa succede a una risposta: tipo motore_400 | accettata | rifiutata | storta; la risposta emessa dal motore
 * (raddrizzata dal vincolo se il motore ne ha uno), gli errori per lo stampo attuale e per il contratto completo.
 */
export function esitoInvio(sc, s, campiRisposta, variante) {
  const T = sc.testi;
  const m = trova(sc.motori, s.motore, "motore");
  if (m.rigoroso && (!s.regole.obbligatori || !s.regole.chiuso)) return { tipo: "motore_400", emessa: null, vincolata: false, errori: [], contratto: [], classe: "male", testo: riempi(T.esito_400, { errore: T.err_rigoroso }), breve: T.breve_rigoroso };
  let emessa = campiRisposta, vincolata = false;
  if (m.vincolo && valida(sc, s.regole, campiRisposta).length && variante) { emessa = variante; vincolata = true; }
  const errori = s.validazione ? valida(sc, s.regole, emessa) : [];
  const contratto = valida(sc, tutte(), emessa);
  const tipo = errori.length ? "rifiutata" : contratto.length ? "storta" : "accettata";
  const v = { lead: sc.lead, categoria: emessa[sc.campi[0]], punteggio: emessa[sc.campi[1]] };
  let testo;
  if (tipo === "rifiutata") testo = riempi(T.esito_rifiutata, { errore: errori[0].messaggio });
  else if (tipo === "storta") testo = riempi(fuoriOggi(sc, emessa) ? T.esito_storta_oggi : T.esito_storta, { errore: contratto[0].messaggio, lead: sc.lead });
  else testo = riempi(vincolata ? T.esito_vincolata : T.esito_accettata, v);
  return { tipo, emessa, vincolata, errori, contratto, classe: tipo === "accettata" ? "ok" : tipo === "storta" ? "avviso" : "male", testo, breve: tipo === "rifiutata" ? errori[0].messaggio : "" };
}
/** La lista del CRM con il lead qualificato: punteggi numerici in ordine decrescente, i valori non numerici in fondo. */
export function ordinaCRM(sc, campiLead) {
  const righe = sc.crm.map((r) => ({ ...r, nuovo: false }));
  if (campiLead) righe.push({ nome: sc.lead_breve, categoria: campiLead[sc.campi[0]], punteggio: campiLead[sc.campi[1]], nuovo: true });
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : -Infinity);
  return righe.map((r, i) => ({ ...r, i })).sort((a, b) => num(b.punteggio) - num(a.punteggio) || a.i - b.i);
}
/** Il lead qualificato resta fuori dalle chiamate di oggi? */
export function fuoriOggi(sc, campiLead) {
  return ordinaCRM(sc, campiLead).findIndex((r) => r.nuovo) >= sc.chiamate_oggi;
}
/** «Segui un rifiuto»: tentativi (al massimo tentativi_max), tutti uguali col backend deterministico, poi lo stop. */
export function tentativi(sc, s, risposta) {
  const out = [];
  for (let k = 1; k <= sc.tentativi_max; k++) {
    const e = esitoInvio(sc, s, risposta.campi, risposta.variante);
    out.push(e);
    if (e.tipo !== "rifiutata") break;
  }
  const fermo = out.length === sc.tentativi_max && out.every((e) => e.tipo === "rifiutata");
  return { tentativi: out, fermo, testo: fermo ? riempi(sc.testi.fermo, { max: sc.tentativi_max, errore: out[0].errori[0].messaggio }) : out.at(-1).testo };
}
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
/** Risposta giusta di un caso secondo il validatore con lo stampo completo (per le prove: coincide con «giusta»). */
export function rispostaDelValidatore(sc, campi) {
  const e = valida(sc, tutte(), campi);
  if (!e.length) return "accetta";
  return e[0].regola === "chiuso" ? "campo_in_piu" : e[0].campo;
}

// ------------------------------------------------------------------ geometria (pura)

export function riquadroForma(k) {
  const s = GEO.stampo, f = GEO.forma;
  return { x: s.x + f.margine, y: s.y + f.dy0 + k * f.passo, w: s.w - 2 * f.margine, h: f.h };
}
export function riquadroCoperchio() { const s = GEO.stampo; return { x: s.x + GEO.forma.margine, y: s.y + GEO.coperchio.dy, w: s.w - 2 * GEO.forma.margine, h: GEO.coperchio.h }; }
export function rigaCarta(k) { return { x: GEO.carta.x + 10, y: GEO.carta.y + 20 + k * INTERLINEA }; }
export function rigaCRM(k) { const c = GEO.crm; return { x: c.x, y: c.righe_y0 + k * c.passo, w: c.w, h: c.h }; }
export function limiti() {
  return {
    carta: { max: GEO.carta.w - 20, righe: 4, px: PX.testo },
    nome_forma: { px: PX.testo },
    regola_forma: { max: GEO.stampo.w - 2 * GEO.forma.margine - 16, px: PX.testo },
    valore: { px: PX.testo },
    motore: { max: GEO.motore.w - 16, px: PX.testo },
    contatore: { max: GEO.contatori.w - 16, px: PX.testo },
    banda: { max: GEO.banda.w - 24, righe: 2, px: PX.testo },
    crm: { max: GEO.crm.w - 16, px: PX.testo },
  };
}
export function geometria(sc, kit, vista) {
  const E = sc.etichette;
  const out = [{ id: "titolo", x: GEO.titolo.x, y: GEO.titolo.y, anchor: "start", testo: E[`titolo_${vista}`], px: PX.titolo, grassetto: true }];
  const s = GEO.stampo, rs = { x0: s.x, x1: s.x + s.w, y0: s.y, y1: s.y + s.h };
  out.push({ id: "stampo", x: s.x + 12, y: s.y + 20, anchor: "start", testo: E.stampo, px: PX.testo, grassetto: true, riquadro: rs });
  sc.campi.forEach((c, k) => {
    const r = riquadroForma(k);
    out.push({ id: `forma_${c}`, x: r.x + 8, y: r.y + 18, anchor: "start", testo: c, px: PX.testo, grassetto: true, mono: true, riquadro: { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h } });
  });
  sc.etichette && GEO.contatori.y.forEach((y, k) => {
    const id = ["accettate", "rifiutate", "storte"][k];
    out.push({ id: `cont_${id}`, x: GEO.contatori.x + 8, y: y + 20, anchor: "start", testo: E[id], px: PX.testo, grassetto: true, riquadro: { x0: GEO.contatori.x, x1: GEO.contatori.x + GEO.contatori.w, y0: y, y1: y + GEO.contatori.h } });
  });
  const c = GEO.crm;
  out.push({ id: "crm", x: c.x, y: c.y + 18, anchor: "start", testo: E.crm, px: PX.testo, grassetto: true });
  out.push({ id: "crm_sotto", x: c.x, y: c.y + 36, anchor: "start", testo: E.crm_sotto, px: PX.testo });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Righe della scheda JSON di una risposta (al massimo 4: tre campi e un campo in più). */
export function righeCarta(sc, campi) {
  const ordine = [...sc.campi.filter((c) => c in campi), ...Object.keys(campi).filter((c) => !sc.campi.includes(c))];
  return ordine.map((c) => ({ campo: c, testo: `${c}: ${valoreCarta(campi[c])}` }));
}
/** Valore come appare nella scheda JSON e nello stampo: la sua forma JSON (le stringhe fra virgolette). */
export function valoreCarta(v) { return JSON.stringify(v); }

// ------------------------------------------------------------------ stile
const L = `.lz-${COMPONENTE}`;
const STILE = `
${L} .sr-gruppo { margin: 0 0 10px; }
${L} .sr-gruppo h4 { margin: 0 0 4px; font-size: 13px; color: var(--ka-tenue); }
${L} .sr-gruppo select { width: 100%; }
${L} .sr-azioni .btn { justify-content: center; width: 100%; }
${L} .sr-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
${L} .sr-scelta code { font-family: var(--mono, monospace); font-size: 13px; overflow-wrap: anywhere; }
${L} .sr-dettaglio { font-size: 14px; margin: 6px 0; overflow-wrap: anywhere; }
${L} .sr-schema { margin: 6px 0; padding: 8px 10px; background: var(--ka-inchiostro); color: var(--ka-linea-chiaro); border-radius: 10px; font-family: var(--mono, monospace); font-size: 13px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
${L} .sr-scheda { margin: 8px 0; padding: 8px 10px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); border-radius: 0 10px 10px 0; font-size: 14px; }
${L} .sr-voce { margin: 3px 0; }
${L} .sr-scheda h4 { margin: 0 0 4px; font-size: 13px; color: var(--ka-tenue); }
${L} .sr-scheda.sr-esercizio { border-left-color: var(--ka-agente); background: var(--ka-agente-chiaro); }
${L} .sr-elenco { display: grid; gap: 5px; margin: 6px 0; }
${L} .sr-elenco div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); overflow-wrap: anywhere; }
${L} .sr-elenco .giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
${L} .sr-elenco .sbagliato, ${L} .sr-elenco .vuoto { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
${L} .sr-elenco .corrente { outline: 2px solid var(--ka-azione); }
${L} .sr-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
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
  const LIM = limiti();

  const s = { vista: "stampo", motore: sc.motori[0].id, risposta: sc.risposte[0].id, regole: tutte(), validazione: true, scelte: {}, verificato: false, comandi: [], avvio: "" };
  let conta = { accettate: 0, rifiutate: 0, storte: 0 };
  let leadCRM = null;
  let ultimo = null;
  let casoCorrente = -1;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' rivelate, una per ogni comando dello studente (mai a tempo)

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, titolo, ...figli) => { gruppi[id] = h("div", { class: "sr-gruppo" }, titolo ? h("h4", {}, titolo) : null, ...figli); return gruppi[id]; };
  const selMotore = h("select", { "aria-label": E.motore, onchange: (e) => cambia({ motore: e.target.value }) }, ...sc.motori.map((m) => h("option", { value: m.id }, m.nome)));
  const selRisposta = h("select", { "aria-label": E.risposta, onchange: (e) => cambia({ risposta: e.target.value }) }, ...sc.risposte.map((r) => h("option", { value: r.id }, r.nome)));
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const interRegole = Object.fromEntries(REGOLE.map((r) => [r, interruttore(E[`regola_${r}`], (v) => cambiaRegola(r, v))]));
  const interValid = interruttore(E.validazione, (v) => cambia({ validazione: v }, false));
  const btnInvia = h("button", { class: "btn btn-primario", onclick: () => invia() }, E.invia);
  const btnSegui = h("button", { class: "btn", onclick: () => segui() }, E.segui);
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { "aria-label": riempi(E.caso, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "sr-scelta" }, h("span", {}, riempi(E.caso, { n: i + 1 })), h("code", {}, JSON.stringify(c.campi)), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(h("div", { class: "sr-azioni" }, btnControlla));
  comandi.append(h("h3", {}, E.titolo_comandi), gruppo("motore", E.motore, selMotore), gruppo("risposta", E.risposta, selRisposta),
    gruppo("regole", E.regole, ...REGOLE.map((r) => interRegole[r].nodo)), gruppo("validazione", null, interValid.nodo), gruppo("decidi", null, zonaDecidi),
    gruppo("invia", null, h("div", { class: "sr-azioni" }, btnInvia)), gruppo("segui", null, h("div", { class: "sr-azioni" }, btnSegui)));

  const scena = h("div", { class: "scena" });
  const destra = h("aside", { class: "pannello destra" });
  let V = null;
  const scrivi = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...attr }, e.testo);

  function costruisci() {
    const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
    const v = { S, cam: S.camera, forme: [], righe: [] };
    const geo = geometria(sc, kit, s.vista);
    const et = (id) => geo.find((x) => x.id === id);
    v.cam.append(scrivi(et("titolo"), { fill: C("tenue") }));
    // motore
    const m = GEO.motore;
    v.motoreBox = s_("rect", { x: m.x, y: m.y, width: m.w, height: m.h, rx: 12, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 });
    v.motoreNome = tx({ x: m.x + 10, y: m.y + 26, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, " ");
    v.motorePar = tx({ class: "ka-mono", x: m.x + 10, y: m.y + 50, "font-size": PX.testo, fill: C("inchiostro") }, " ");
    v.motoreG = s_("g", {}, v.motoreBox, v.motoreNome, v.motorePar);
    v.cam.append(v.motoreG);
    // nastro dal motore alla scheda
    v.nastro = s_("path", { d: `M${m.x + m.w},${m.y + 40} L${GEO.carta.x},${m.y + 40}`, fill: "none", stroke: C("azione"), "stroke-width": 4 });
    v.cam.append(v.nastro);
    // contatori
    v.contatori = {};
    ["accettate", "rifiutate", "storte"].forEach((id, k) => {
      const y = GEO.contatori.y[k];
      const ruolo = id === "accettate" ? "ok" : id === "rifiutate" ? "errore" : "avviso";
      const box = s_("rect", { x: GEO.contatori.x, y, width: GEO.contatori.w, height: GEO.contatori.h, rx: 10, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2 });
      const n = tx({ x: GEO.contatori.x + 8, y: y + 42, "font-size": PX.numero, "font-weight": 800, fill: C(ruolo, "testo") }, "0");
      v.cam.append(box, scrivi(et(`cont_${id}`), { fill: C(ruolo, "testo") }), n);
      v.contatori[id] = { box, n, y };
    });
    // stampo
    const st_ = GEO.stampo;
    v.stampo = s_("g", {});
    v.stampo.append(s_("rect", { x: st_.x, y: st_.y, width: st_.w, height: st_.h, rx: 14, fill: C("ragiona", "chiaro"), stroke: C("ragiona"), "stroke-width": 2.5, "stroke-dasharray": "8 5" }), scrivi(et("stampo"), { fill: C("ragiona", "testo") }));
    v.obbligatori = tx({ x: st_.x + 12, y: st_.y + 38, "font-size": PX.testo, fill: C("tenue") }, " ");
    v.stampo.append(v.obbligatori);
    sc.campi.forEach((c, k) => {
      const r = riquadroForma(k);
      const rect = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("ragiona"), "stroke-width": 2, "stroke-dasharray": "5 4" });
      const regola = tx({ x: r.x + 8, y: r.y + 37, "font-size": PX.testo, fill: C("tenue") }, " ");
      const valore = tx({ class: "ka-mono", x: r.x + r.w - 8, y: r.y + 18, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
      v.stampo.append(rect, scrivi(et(`forma_${c}`), { fill: C("ragiona", "testo") }), regola, valore);
      v.forme.push({ campo: c, rect, regola, valore, r });
    });
    const cp = riquadroCoperchio();
    v.coperchio = s_("rect", { x: cp.x, y: cp.y, width: cp.w, height: cp.h, rx: 8, fill: C("ragiona", "testo") });
    v.coperchioT = tx({ x: cp.x + cp.w / 2, y: cp.y + 17, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, " ");
    v.stampo.append(v.coperchio, v.coperchioT);
    v.cam.append(v.stampo);
    // CRM
    v.cam.append(scrivi(et("crm"), { fill: C("tenue") }), scrivi(et("crm_sotto"), { fill: C("tenue") }));
    const r0 = rigaCRM(0);
    v.cam.append(s_("rect", { x: r0.x - 4, y: r0.y - 4, width: r0.w + 8, height: sc.chiamate_oggi * GEO.crm.passo + 2, rx: 10, fill: C("ok", "chiaro") }));
    v.crm = s_("g", {});
    v.cam.append(v.crm);
    // scheda JSON, gettoni dei campi, banda
    v.carta = s_("g", { opacity: 0 });
    v.cam.append(v.carta);
    v.gettoni = s_("g", {});
    v.cam.append(v.gettoni);
    const b = GEO.banda;
    v.banda = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    v.bandaT = s_("g", {});
    v.cam.append(v.banda, v.bandaT);
    return v;
  }
  function montaScena() {
    const nuova = costruisci();
    if (V) V.S.svg.replaceWith(nuova.S.svg); else scena.prepend(nuova.S.svg);
    V = nuova;
  }

  // ------------------------------------------------ disegno dello stato
  function disegnaMotore() {
    const m = trova(sc.motori, s.motore, "motore");
    V.motoreNome.textContent = m.nome;
    V.motorePar.textContent = m.parametro;
  }
  function disegnaStampo(anima) {
    const rg = s.regole;
    V.obbligatori.textContent = rg.obbligatori ? E.obbligatori_si : E.obbligatori_no;
    const regole = [rg.elenco ? E.regola_categoria : E.regola_categoria_libera, rg.limiti ? E.regola_punteggio : E.regola_punteggio_libera, E.regola_motivo];
    V.forme.forEach((f, k) => {
      f.regola.textContent = regole[k];
      f.valore.textContent = " ";
      f.rect.style.setProperty("stroke", C("ragiona"));
      f.rect.style.setProperty("fill", C("carta"));
      f.rect.style.setProperty("stroke-dasharray", rg.obbligatori ? "none" : "5 4");
    });
    V.coperchioT.textContent = rg.chiuso ? E.coperchio_si : E.coperchio_no;
    V.coperchio.style.setProperty("fill", rg.chiuso ? C("ragiona", "testo") : C("neutro", "testo"));
    V.coperchio.style.setProperty("opacity", rg.chiuso ? "1" : "0.55");
    V.stampo.style.setProperty("opacity", s.validazione ? "1" : String(kit.SCENA.sbiadito));
    if (anima) { R.pulsa(V.coperchio, { scala: 1.04 }); V.forme.forEach((f) => R.pulsa(f.rect, { scala: 1.02 })); }
  }
  function disegnaContatori() { for (const [id, c] of Object.entries(V.contatori)) c.n.textContent = String(conta[id]); }
  function disegnaCRM(anima) {
    const righe = ordinaCRM(sc, leadCRM);
    const vecchie = new Map([...V.crm.children].map((g) => [g.dataset.nome, g]));
    V.crm.replaceChildren();
    righe.forEach((r, k) => {
      const q = rigaCRM(k);
      const storta = r.nuovo && valida(sc, tutte(), leadCRM).length > 0;
      const temp = sc.categorie.includes(r.categoria) ? r.categoria : null;
      const g = s_("g", { "data-nome": r.nome });
      g.append(s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 8, fill: C("carta"), stroke: C(storta ? "errore" : r.nuovo ? "agente" : "linea"), "stroke-width": r.nuovo ? 2.5 : 1.5 }),
        s_("circle", { cx: q.x + 12, cy: q.y + q.h / 2, r: 5, fill: temp ? C(temp) : C("neutro") }),
        tx({ x: q.x + 24, y: q.y + 22, "font-size": PX.testo, "font-weight": r.nuovo ? 800 : 600, fill: C("inchiostro") }, r.nome),
        tx({ x: q.x + q.w - 8, y: q.y + 22, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C(storta ? "errore" : "inchiostro", "testo") }, valoreCarta(r.punteggio)));
      V.crm.append(g);
      const prima = vecchie.get(r.nome);
      if (anima && prima && prima.dataset.y && Number(prima.dataset.y) !== q.y) R.anima(g, [{ transform: `translate(0px, ${Number(prima.dataset.y) - q.y}px)` }, { transform: "translate(0px, 0px)" }], { durata: D.lunga, curva: kit.CURVE.muove });
      else if (anima && !prima) R.anima(g, [{ opacity: 0, transform: "translate(-24px, 0px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media });
      g.dataset.y = String(q.y);
    });
  }
  function scriviBanda(testo, ruolo) {
    V.banda.style.setProperty("stroke", C(ruolo === "inchiostro" ? "linea" : ruolo));
    V.bandaT.replaceChildren(tx({ x: GEO.banda.x + 12, y: GEO.banda.y + 20, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, kit.aCapoPx(testo, PX.testo, LIM.banda.max, { grassetto: true }).slice(0, LIM.banda.righe)));
  }
  function disegnaCarta(campi) {
    V.carta.replaceChildren();
    if (!campi) return [];
    const righe = righeCarta(sc, campi);
    V.carta.append(s_("rect", { x: GEO.carta.x, y: GEO.carta.y, width: GEO.carta.w, height: righe.length * INTERLINEA + 12, rx: 10, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 }));
    return righe.map((r, k) => { const p = rigaCarta(k); const t = tx({ class: "ka-mono", x: p.x, y: p.y, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, r.testo); V.carta.append(t); return { ...r, t, p }; });
  }
  function disegnaFermo() {
    montaScena();
    disegnaMotore();
    disegnaStampo(false);
    disegnaContatori();
    disegnaCRM(false);
    scriviBanda(s.vista === "decidi" ? E.consegna_decidi : trova(sc.risposte, s.risposta, "risposta").nome, "inchiostro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ finestra 4
  function scheda(classe, titolo, ...figli) { return h("div", { class: `sr-scheda ${classe}` }, titolo ? h("h4", {}, titolo) : null, ...figli); }
  /** Legenda della scena: ogni figura ha la sua riga (segno: che cosa vuol dire). Senza la voce della vista si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda[s.vista];
    if (!Array.isArray(righe)) throw new Error(`legenda mancante per la vista «${s.vista}»`);
    return righe.length ? [scheda("sr-legenda", E.titolo_legenda, ...righe.map((r) => h("div", { class: "sr-voce" }, h("b", {}, `${r.segno}: `), r.significa)))] : [];
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_esiti)];
    if (s.vista === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        const rivelateTutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!rivelateTutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, rivelateTutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        figli.push(h("div", { class: "sr-elenco" }, ...v.righe.slice(0, rivelati).map((r, i) => h("div", { class: `${r.esito}${i === casoCorrente ? " corrente" : ""}` }, r.testo))));
      } else figli.push(h("p", { class: "sr-dettaglio" }, E.consegna_decidi));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : trova(sc.risposte, s.risposta, "risposta").nome)));
      if (ultimo && ultimo.errori && ultimo.errori.length > 1) figli.push(h("div", { class: "sr-elenco" }, ...ultimo.errori.map((e) => h("div", { class: "sbagliato" }, e.messaggio))));
    }
    figli.push(h("h4", {}, E.titolo_schema), h("pre", { class: "sr-schema" }, JSON.stringify(schemaAttivo(sc, s.vista === "decidi" ? tutte() : s.regole), null, 1)));
    figli.push(scheda("sr-parole", E.titolo_parole, ...sc.parole_tecniche.map((r) => h("div", { class: "sr-voce" }, h("code", {}, r.nome), " → ", r.ottieni))));
    figli.push(...schedaLegenda());
    figli.push(scheda("sr-esercizio", E.titolo_esercizio, h("b", {}, riempi(T.esercizio, { n: sc.esercizio.numero, titolo: sc.esercizio.titolo })), h("div", {}, sc.esercizio.cosa)), h("div", { class: "sr-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    selMotore.value = s.motore;
    selRisposta.value = s.risposta;
    for (const r of REGOLE) interRegole[r].inp.checked = s.regole[r];
    interValid.inp.checked = s.validazione;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const id of GRUPPI) gruppi[id].classList.toggle("nascosto", !s.comandi.includes(id));
  }

  // ------------------------------------------------ il viaggio della risposta
  async function uscitaDalMotore(campi) {
    const righe = disegnaCarta(campi);
    V.carta.setAttribute("opacity", "1");
    const flusso = R.nastro(V.nastro, { tratteggio: [10, 6] });
    const ok = await R.anima(V.carta, [{ opacity: 0, transform: `translate(${GEO.motore.x - GEO.carta.x}px, 0px) scale(0.6)` }, { opacity: 1, transform: "translate(0px, 0px) scale(1)" }], { durata: D.lunga, curva: kit.CURVE.muove });
    flusso.ferma();
    return ok ? righe : null;
  }
  /** Ogni campo vola nella sua forma: verde se combacia, rosso se no; il campo in più sbatte sul coperchio. */
  async function nelloStampo(righe, e, conValidazione) {
    const errCampo = new Map(e.errori.map((x) => [x.campo, x]));
    for (const riga of righe) {
      const k = sc.campi.indexOf(riga.campo);
      const gett = tx({ class: "ka-mono", x: 0, y: 0, "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, valoreCarta(e.emessa[riga.campo]));
      R.posiziona(gett, { x: riga.p.x + 4, y: riga.p.y });
      V.gettoni.append(gett);
      riga.t.style.setProperty("opacity", "0.35");
      if (k >= 0) {
        const f = V.forme[k];
        const arrivo = { x: f.r.x + f.r.w - 8 - kit.larghezzaStimata(valoreCarta(e.emessa[riga.campo]), PX.testo, { mono: true }), y: f.r.y + 18 };
        const tr = kit.tracciato([{ cubica: [{ x: riga.p.x + 4, y: riga.p.y }, { x: riga.p.x + 4, y: riga.p.y + 50 }, { x: arrivo.x, y: arrivo.y - 50 }, arrivo] }]);
        if (!(await R.viaggia(gett, tr, { durata: D.viaggio * 0.7 }))) return false;
        gett.remove();
        f.valore.textContent = valoreCarta(e.emessa[riga.campo]);
        if (conValidazione) {
          const male = errCampo.has(riga.campo);
          f.rect.style.setProperty("stroke", C(male ? "errore" : "ok"));
          f.rect.style.setProperty("fill", C(male ? "errore" : "ok", "chiaro"));
          f.valore.style.setProperty("fill", C(male ? "errore" : "ok", "testo"));
          if (male) { if (!(await R.scuoti(f.rect))) return false; } else await R.pulsa(f.rect, { scala: 1.03 });
        }
      } else {
        const cp = riquadroCoperchio();
        const tr = kit.tracciato([{ cubica: [{ x: riga.p.x + 4, y: riga.p.y }, { x: riga.p.x + 4, y: riga.p.y + 60 }, { x: cp.x + cp.w / 2, y: cp.y - 70 }, { x: cp.x + cp.w / 2 - 30, y: cp.y - 2 }] }]);
        if (conValidazione && errCampo.has(riga.campo)) {
          gett.style.setProperty("fill", C("errore", "testo"));
          if (!(await R.rimbalza(gett, tr, { fino: 1, ritorno: 0.6, suUrto: () => R.scuoti(V.coperchio) }))) return false;
        } else if (!(await R.viaggia(gett, tr, { durata: D.viaggio * 0.7 }))) return false;
        gett.remove();
      }
    }
    for (const nome of sc.campi.filter((c) => !(c in e.emessa))) {
      const f = V.forme[sc.campi.indexOf(nome)];
      f.valore.textContent = E.manca;
      if (conValidazione && errCampo.has(nome)) { f.rect.style.setProperty("stroke", C("errore")); f.rect.style.setProperty("fill", C("errore", "chiaro")); f.valore.style.setProperty("fill", C("errore", "testo")); if (!(await R.scuoti(f.rect))) return false; }
    }
    return true;
  }
  async function esito(e) {
    if (e.tipo === "rifiutata") {
      const c = V.contatori.rifiutate;
      V.carta.style.setProperty("opacity", "1");
      const ok = await R.anima(V.carta, [{ transform: "translate(0px, 0px) scale(1)" }, { transform: `translate(${GEO.contatori.x - GEO.carta.x}px, ${c.y - GEO.carta.y}px) scale(0.5)`, opacity: 0.2 }], { durata: D.lunga, curva: kit.CURVE.muove });
      if (!ok) return false;
      V.carta.setAttribute("opacity", "0");
      conta.rifiutate += 1;
      R.contatore(c.n, conta.rifiutate - 1, conta.rifiutate, { durata: D.media });
      R.pulsa(c.box, { scala: 1.06 });
      return true;
    }
    const r = rigaCRM(0);
    const ok = await R.anima(V.carta, [{ transform: "translate(0px, 0px) scale(1)" }, { transform: `translate(${r.x - GEO.carta.x}px, ${r.y - GEO.carta.y}px) scale(0.55)`, opacity: 0.2 }], { durata: D.lunga, curva: kit.CURVE.muove });
    if (!ok) return false;
    V.carta.setAttribute("opacity", "0");
    leadCRM = e.emessa;
    disegnaCRM(true);
    const id = e.tipo === "accettata" ? "accettate" : "storte";
    conta[id] += 1;
    R.contatore(V.contatori[id].n, conta[id] - 1, conta[id], { durata: D.media });
    R.pulsa(V.contatori[id].box, { scala: 1.06 });
    return true;
  }
  async function una(risposta, opz = {}) {
    disegnaStampo(false);
    V.gettoni.replaceChildren();
    const e = esitoInvio(sc, s, risposta.campi, risposta.variante);
    if (e.tipo === "motore_400") {
      if (!(await R.scuoti(V.motoreG))) return false;
      V.motoreBox.style.setProperty("stroke", C("errore"));
      scriviBanda(e.breve, "errore");
      return e;
    }
    const righe = await uscitaDalMotore(risposta.campi);
    if (!righe) return null;
    if (e.vincolata) {
      if (!(await R.pulsa(V.motoreBox, { scala: 1.06 }))) return false;
      const nuove = disegnaCarta(e.emessa);
      for (const x of nuove) R.anima(x.t, [{ fill: C("ok", "testo") }, { fill: C("inchiostro") }], { durata: D.lunga });
      if (!(await R.attendi(D.media))) return null;
      righe.splice(0, righe.length, ...nuove);
    }
    if (opz.tentativo) scriviBanda(opz.tentativo, "azione");
    if (!(await nelloStampo(righe, e, s.validazione))) return null;
    if (!(await esito(e))) return null;
    scriviBanda(e.tipo === "rifiutata" ? e.breve : e.testo, e.tipo === "accettata" ? "ok" : e.tipo === "storta" ? "avviso" : "errore");
    return e;
  }
  async function invia() {
    R.annulla();
    disegnaFermo();
    if (s.vista !== "stampo") return false;
    const e = await una(trova(sc.risposte, s.risposta, "risposta"));
    if (!e) return false;
    ultimo = e;
    disegnaDestra();
    return true;
  }
  async function segui() {
    R.annulla();
    disegnaFermo();
    if (s.vista !== "stampo") return false;
    const risposta = trova(sc.risposte, s.risposta, "risposta");
    const piano = tentativi(sc, s, risposta);
    for (let k = 0; k < piano.tentativi.length; k++) {
      const e = await una(risposta, { tentativo: riempi(T.tentativo, { n: k + 1, max: sc.tentativi_max }) });
      if (!e) return false;
      if (e.tipo !== "rifiutata") { ultimo = e; disegnaDestra(); return true; }
      if (k < piano.tentativi.length - 1) {
        scriviBanda(riempi(T.tentativo, { n: k + 2, max: sc.tentativi_max }), "azione");
        if (!(await R.pulsa(V.motoreBox, { scala: 1.06 }))) return false;
        if (!(await R.attendi(D.pausa))) return false;
      }
    }
    if (piano.fermo) {
      V.motoreBox.style.setProperty("stroke", C("errore"));
      V.nastro.style.setProperty("stroke", C("errore"));
      if (!(await R.scuoti(V.motoreG))) return false;
      scriviBanda(piano.testo, "errore");
    }
    ultimo = { classe: "male", testo: piano.testo, errori: piano.tentativi[0].errori };
    disegnaDestra();
    return true;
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
    const piena = { ...s, regole: tutte(), validazione: true, motore: sc.motori[0].id };
    disegnaStampo(false);
    V.gettoni.replaceChildren();
    scriviBanda(riempi(T.caso_corrente, { n: i + 1, totale: sc.casi.length }), "inchiostro");
    const e = esitoInvio(sc, piena, sc.casi[i].campi, null);
    const righe = await uscitaDalMotore(sc.casi[i].campi);
    if (!righe) return false;
    if (!(await nelloStampo(righe, e, true))) return false;
    rivelati = i + 1;
    casoCorrente = i;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato
  function cambia(diff, rimanda = true) {
    R.annulla();
    Object.assign(s, diff);
    s.verificato = false;
    rivelati = 0;
    if (s.vista !== "stampo") { disegnaFermo(); return Promise.resolve(false); }
    if (rimanda) return invia();
    disegnaMotore();
    disegnaStampo(true);
    aggiornaComandi();
    disegnaDestra();
    return Promise.resolve(true);
  }
  function cambiaRegola(r, v) { return cambia({ regole: { ...s.regole, [r]: v } }, false); }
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
    nuovo.regole = { ...(nuovo.regole || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    trova(sc.motori, nuovo.motore, "motore");
    trova(sc.risposte, nuovo.risposta, "risposta");
    if (Object.keys(nuovo.regole).sort().join() !== [...REGOLE].sort().join() || Object.values(nuovo.regole).some((x) => typeof x !== "boolean")) throw new Error(`stato_animazione: regole devono essere ${REGOLE.join(", ")} (booleani)`);
    for (const k of ["validazione", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((g) => !GRUPPI.includes(g))) throw new Error(`stato_animazione: comandi non validi ${JSON.stringify(nuovo.comandi)}`);
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    for (const [id, r] of Object.entries(nuovo.scelte)) { trova(sc.casi, id, "caso"); trova(sc.risposte_gioco, r, "risposta"); }
    R.annulla();
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.casi.length : 0;
    conta = { accettate: 0, rifiutate: 0, storte: 0 };
    leadCRM = null;
    ultimo = null;
    casoCorrente = -1;
    disegnaFermo();
    if (s.avvio === "invia") invia();
    else if (s.avvio === "segui") segui();
  }

  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));
  applica({});
  return { applica, distruggi() { R.annulla(); }, _prova: { rivelati: () => rivelati, stato: s, regia: R, invia, segui, controlla } };
}
