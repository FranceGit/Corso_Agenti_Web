// Lezione interattiva P2.2 "Output strutturati", con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). A sinistra l'agente scrive il suo output (una frase, oppure quattro caselle con
// nome e valore); al centro il cancello di validazione passa ogni casella allo scanner e accende un ✓ o un ✗; a
// destra la scheda del CRM. I valori in regola attraversano il cancello uno alla volta e scivolano nella loro casella
// del CRM; un valore sbagliato urta il cancello e torna indietro, il cancello diventa rosso e il messaggio d'errore
// torna all'agente lungo la strada di ritorno (il contatore dei tentativi sale e l'agente corregge la casella). Senza
// nuovi tentativi l'output scende alla persona. La frase intera urta e non entra in nessuna casella.
// «Decidi tu»: cinque output, lo studente sceglie se passano o dove si fermano; il cancello li controlla uno per uno.
// Tutti i testi arrivano dallo scenario.

const COMPONENTE = "cancello_validazione";
const PASSI = ["frase", "formato", "cancello", "persona", "decidi"];
const GRUPPI = ["invia", "formato", "grezzo", "guasto", "ritenta", "tentativi", "decidi"];
const GUASTI_AMMESSI = ["nessuno", "fascia", "mancante", "testo", "fuori_scala"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26 };

const STILE = `
.lz-${COMPONENTE} .cv-gruppo { display: grid; gap: 6px; margin: 4px 0 12px; }
.lz-${COMPONENTE} .cv-nota { font-size: 14px; color: var(--ka-tenue); margin: 2px 0 8px; }
.lz-${COMPONENTE} .cv-caso { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px; font-size: 14px; padding: 4px; }
.lz-${COMPONENTE} .cv-caso select { grid-column: 1 / -1; width: 100%; }
.lz-${COMPONENTE} .cv-caso.visto { outline: 2px solid var(--ka-agente); outline-offset: 2px; border-radius: 8px; }
.lz-${COMPONENTE} .cv-elenco { display: grid; gap: 6px; margin: 4px 0 10px; }
.lz-${COMPONENTE} .cv-elenco div { font-size: 14px; padding: 6px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .cv-elenco .agente { background: var(--ka-agente-chiaro); color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .cv-elenco .cancello { background: var(--ka-dato-chiaro); color: var(--ka-dato-testo); }
.lz-${COMPONENTE} .cv-elenco .crm, .lz-${COMPONENTE} .cv-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cv-elenco .persona, .lz-${COMPONENTE} .cv-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .cv-elenco .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .cv-elenco b { display: block; }
.lz-${COMPONENTE} .cv-cursore { display: grid; gap: 4px; font-size: 14px; }
.lz-${COMPONENTE} .cv-cursore .riga { display: flex; justify-content: space-between; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}

/** Il blocco di dati che l'agente scrive al tentativo n (con formato). Dal secondo tentativo il guasto e' corretto. */
export function datiAgente(sc, s, n) {
  const dati = {};
  for (const c of sc.schema) dati[c.id] = sc.output_corretto[c.id];
  if (n === 1 && s.guasto !== "nessuno") {
    const g = sc.guasti.find((x) => x.id === s.guasto);
    if (!g) throw new Error(`guasto sconosciuto: ${s.guasto}`);
    if (g.azione === "togli") delete dati[g.campo];
    else if (g.azione === "sostituisci") dati[g.campo] = g.valore;
    else throw new Error(`azione di guasto sconosciuta: ${g.azione}`);
  }
  return dati;
}

/** Confronta un blocco di dati con lo schema: elenco degli errori (vuoto = valido), ognuno con testo lungo e breve. */
export function valida(sc, dati) {
  const T = sc.testi;
  const errori = [];
  const err = (c, k, v) => errori.push({ campo: c.id, tipo: k, testo: riempi(T[`err_${k}`], { campo: c.nome, ...v }), breve: riempi(T[`breve_${k}`], { campo: c.nome }) });
  for (const c of sc.schema) {
    const v = dati[c.id];
    if (v === undefined || v === null) { if (c.obbligatorio) err(c, "mancante", {}); continue; }
    if (c.tipo === "numero") {
      if (typeof v !== "number" || !Number.isFinite(v)) err(c, "numero", { valore: String(v) });
      else if (v < c.min || v > c.max) err(c, "scala", { min: c.min, max: c.max, valore: v });
    } else if (c.tipo === "scelta") {
      if (!c.ammessi.includes(v)) err(c, "ammessi", { ammessi: c.ammessi.map((a) => `«${a}»`).join(", "), valore: String(v) });
    } else if (c.tipo === "testo") {
      if (typeof v !== "string" || !v.trim()) err(c, "testo", {});
    } else throw new Error(`tipo di campo sconosciuto: ${c.tipo}`);
  }
  return errori;
}

function controllaStato(s) {
  if (!GUASTI_AMMESSI.includes(s.guasto)) throw new Error(`guasto non previsto: ${s.guasto}`);
  for (const k of ["formato", "ritenta", "json_grezzo", "verificato"]) if (typeof s[k] !== "boolean") throw new Error(`stato: ${k} non booleano`);
  if (!Number.isInteger(s.tentativi_max) || s.tentativi_max < 1) throw new Error(`tentativi non validi: ${s.tentativi_max}`);
}

/**
 * Il viaggio completo dell'output: eventi {tipo, chi, testo, tentativo?, forma?, dati?, errori?} ed esito finale.
 * tipi: pensa, uscita, cancello, ritorno, compila, persona.
 */
export function simula(sc, s) {
  controllaStato(s);
  const T = sc.testi;
  const tx = (k, v) => riempi(T[k], v || {});
  const tentativiMax = s.ritenta ? s.tentativi_max : 1;
  const v = { azienda: sc.lead.azienda };
  const eventi = [{ tipo: "pensa", chi: "agente", testo: tx("pensa", v) }];
  if (s.formato) eventi.push({ tipo: "pensa", chi: "agente", testo: tx("pensa_schema") });
  let ultimiErrori = [];
  for (let n = 1; n <= tentativiMax; n++) {
    if (n > 1 && s.formato) for (const campo of new Set(ultimiErrori.map((e) => e.campo))) eventi.push({ tipo: "pensa", chi: "agente", corregge: campo, testo: tx("corregge", { campo: sc.schema.find((c) => c.id === campo).nome }) });
    let dati = null;
    if (!s.formato) {
      eventi.push({ tipo: "uscita", chi: "agente", tentativo: n, forma: "frase", frase: tx(`frase_${Math.min(n, 3)}`), testo: tx("uscita_frase", { n }) });
      ultimiErrori = [{ campo: null, tipo: "frase", testo: tx("err_frase"), breve: tx("breve_frase") }];
    } else {
      dati = datiAgente(sc, s, n);
      eventi.push({ tipo: "uscita", chi: "agente", tentativo: n, forma: "dati", dati, testo: tx("uscita_dati", { n, quanti: Object.keys(dati).length }) });
      ultimiErrori = valida(sc, dati);
    }
    if (!ultimiErrori.length) {
      eventi.push({ tipo: "cancello", chi: "cancello", tentativo: n, ok: true, errori: [], dati, testo: tx("cancello_ok") });
      eventi.push({ tipo: "compila", chi: "crm", dati, testo: tx("compila", v) });
      return { eventi, compilato: dati, tentativi: n, esito: { tipo: "ok", testo: tx(n === 1 ? "esito_ok" : "esito_ok_ritento") } };
    }
    const q = ultimiErrori.length;
    eventi.push({ tipo: "cancello", chi: "cancello", tentativo: n, ok: false, errori: ultimiErrori, dati, testo: `${q === 1 ? tx("cancello_ko_1") : tx("cancello_ko", { quanti: q })} ${ultimiErrori.map((e) => e.testo).join(" ")}` });
    if (n < tentativiMax) eventi.push({ tipo: "ritorno", chi: "cancello", tentativo: n, testo: s.formato ? tx("ritorno", { errori: ultimiErrori.map((e) => e.testo).join(" ") }) : tx("ritorno_frase") });
  }
  eventi.push({ tipo: "persona", chi: "persona", testo: tx("persona") });
  return { eventi, compilato: null, tentativi: tentativiMax, esito: { tipo: s.formato ? "avviso" : "male", testo: tx(s.formato ? "esito_persona" : "esito_frase") } };
}

/** Verdetto vero del cancello su un output del «Decidi tu»: "passa" oppure il primo campo che sbaglia. */
export function verdetto(sc, dati) {
  const e = valida(sc, dati);
  return e.length ? e[0].campo : "passa";
}
export function nomeVerdetto(sc, v) {
  const E = sc.etichette;
  if (v === "passa") return E.verdetto_passa;
  const c = sc.schema.find((x) => x.id === v);
  if (!c) throw new Error(`verdetto sconosciuto: ${v}`);
  return riempi(E.verdetto_campo, { campo: c.nome });
}
/** Verifica del «Decidi tu». */
export function verifica(sc, s) {
  const E = sc.etichette;
  const righe = sc.decidi.casi.map((c, i) => {
    const vero = verdetto(sc, c.dati);
    const scelto = s.scelte[c.id] || null;
    const errori = valida(sc, c.dati);
    const perche = errori.length ? errori[0].testo : E.perche_passa;
    const esito = !scelto ? "vuoto_scelta" : scelto === vero ? "giusto" : "sbagliato";
    return { id: c.id, vero, scelto, esito, testo: riempi(E[esito], { n: i + 1, perche, vero: nomeVerdetto(sc, vero), scelto: scelto ? nomeVerdetto(sc, scelto) : "" }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? E.tutto_giusto : riempi(giuste === 1 ? E.punteggio_1 : E.punteggio, { giuste, totali: n }) };
}
/** Come si mostra un valore: breve (motivazione), con le virgolette JSON se grezzo e testo; null se manca. */
export function mostraValore(sc, campo, valore, grezzo, breve) {
  if (valore === undefined || valore === null) return null;
  const c = sc.schema.find((x) => x.id === campo);
  const corto = campo === "motivazione" && typeof valore === "string" && valore.trim() ? breve : valore;
  if (!grezzo) return String(corto);
  const sep = c === sc.schema.at(-1) ? "" : ",";
  return typeof valore === "number" ? `${valore}${sep}` : `"${corto}"${sep}`;
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 420 },
    agente: { c: { x: 50, y: 112 }, r: 26, etichetta_y: 158 },
    tentativi: { x: 12, titolo_y: 192, numero_y: 222, di_x: 40 },
    pannello: { x: 92, y: 30, w: 230, h: 242 },
    cancello: { x: 334, y: 30, w: 34, h: 242, etichetta_y: 20 },
    crm: { x: 380, y: 30, w: 212, h: 242 },
    riga0: 32, passo: 48, alta: 42,
    ritorno_y: 292,
    persona: { x: 392, y: 300, w: 200, h: 56 },
    banda: { x: 8, y: 372, w: 584, h: 40 },
    frase: { y: 104, h: 60 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function riquadroRiga(i, dove = "pannello") {
  const b = F[dove];
  const y0 = b.y + F.riga0 + i * F.passo;
  return { x0: b.x + 8, y0, x1: b.x + b.w - 8, y1: y0 + F.alta };
}
export function limiti() {
  return {
    valore: { max: F.pannello.w - 16 - 10 - 26, px: PX.testo },
    chiave: { max: F.pannello.w - 16 - 10 - 26, px: PX.testo },
    slot: { max: F.crm.w - 16 - 20, px: PX.testo },
    frase: { max: F.pannello.w - 36, righe: 2, px: PX.testo },
    banda: { max: F.banda.w - 32, px: PX.nome },
    tentativi: { max: F.pannello.x - 12 - 8, px: PX.testo },
    persona: { max: F.persona.w - 64, px: PX.testo },
  };
}
/** Strada di ritorno: dal piede del cancello all'agente, sotto il pannello. */
export function segmentiRitorno() {
  const g = F.cancello, a = F.agente;
  const x = g.x + g.w / 2, y = F.ritorno_y;
  return [
    { linea: [{ x, y: g.y + g.h }, { x, y: y - 12 }] },
    { cubica: [{ x, y: y - 12 }, { x, y }, { x, y }, { x: x - 12, y }] },
    { linea: [{ x: x - 12, y }, { x: a.c.x + 12, y }] },
    { cubica: [{ x: a.c.x + 12, y }, { x: a.c.x, y }, { x: a.c.x, y }, { x: a.c.x, y: y - 12 }] },
    { linea: [{ x: a.c.x, y: y - 12 }, { x: a.c.x, y: F.tentativi.numero_y + 10 }] },
  ];
}
/** Discesa alla persona: dal piede del cancello alla scheda della persona. */
export function segmentiPersona() {
  const g = F.cancello, p = F.persona;
  const da = { x: g.x + g.w / 2, y: g.y + g.h };
  const a = { x: p.x, y: p.y + p.h / 2 };
  return [{ cubica: [da, { x: da.x, y: a.y }, { x: a.x - 40, y: a.y }, a] }];
}
/** Viaggio di un valore (gettone largo w) dalla riga i dell'output alla sua casella del CRM, attraverso il cancello. */
export function segmentiValore(i, w = 60) {
  const r = riquadroRiga(i, "pannello"), q = riquadroRiga(i, "crm");
  const y = r.y0 + 29;
  return [{ linea: [{ x: r.x0 - 2 + w / 2, y }, { x: q.x0 - 2 + w / 2, y }] }]; // testo del gettone allineato a quello delle righe
}
/** Frazione del viaggio a cui il gettone largo w tocca il cancello (per il rimbalzo). */
export function frazioneCancello(i, w = 60) {
  const [a, b] = segmentiValore(i, w)[0].linea;
  return (F.cancello.x - w / 2 - 4 - a.x) / (b.x - a.x);
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Etichette fisse della scena (titoli, nomi delle caselle, contatore, persona), per il disegno e le prove. */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const push = (e) => out.push({ px: PX.testo, grassetto: false, anchor: "start", ...e });
  push({ id: "agente", x: F.agente.c.x, y: F.agente.etichetta_y, testo: E.agente, px: PX.nome, grassetto: true, anchor: "middle" });
  push({ id: "tentativi", x: F.tentativi.x, y: F.tentativi.titolo_y, testo: E.tentativi_titolo });
  push({ id: "uscita", x: F.pannello.x + 10, y: F.pannello.y + 22, testo: E.uscita, px: PX.titolo, grassetto: true });
  push({ id: "cancello", x: F.cancello.x + F.cancello.w / 2, y: F.cancello.etichetta_y, testo: E.cancello, px: PX.nome, grassetto: true, anchor: "middle" });
  push({ id: "crm", x: F.crm.x + 10, y: F.crm.y + 22, testo: riempi(E.scheda_crm, { azienda: sc.lead.azienda }), px: PX.titolo, grassetto: true });
  sc.schema.forEach((c, i) => { const q = riquadroRiga(i, "crm"); push({ id: `slot_${c.id}`, x: q.x0 + 10, y: q.y0 + 16, testo: c.nome, riquadro: q }); });
  const P = F.persona;
  const rp = { x0: P.x, y0: P.y, x1: P.x + P.w, y1: P.y + P.h };
  push({ id: "persona", x: P.x + 52, y: P.y + 23, testo: E.persona, px: PX.nome, grassetto: true, riquadro: rp });
  push({ id: "persona_sotto", x: P.x + 52, y: P.y + 42, testo: E.persona_sotto, riquadro: rp });
  return out;
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const TM = sc.tempi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { passo: "formato", comandi: [], formato: true, guasto: "nessuno", ritenta: true, tentativi_max: sc.tentativi.min + 1, json_grezzo: false, scelte: {}, verificato: false };
  let casoVisto = null;
  let esitoVerifica = null;
  let primo = null;
  let diario = [];
  let esito = null;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const gruppi = Object.fromEntries(GRUPPI.map((g) => [g, h("div", { class: "cv-gruppo" })]));
  const nessuno = h("p", { class: "cv-nota" }, E.comandi_nessuno);
  comandi.append(h("h3", {}, E.titolo_comandi), nessuno, ...GRUPPI.map((g) => gruppi[g]));
  const interruttore = (testo, chiave) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => cambia({ [chiave]: e.target.checked }) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  gruppi.invia.append(h("button", { class: "btn btn-primario", onclick: () => invia() }, E.invia));
  const inFormato = interruttore(E.formato, "formato");
  const inGrezzo = interruttore(E.json_grezzo, "json_grezzo");
  const inRitenta = interruttore(E.ritenta, "ritenta");
  gruppi.formato.append(inFormato.nodo);
  gruppi.grezzo.append(inGrezzo.nodo);
  gruppi.ritenta.append(h("h4", {}, E.controllo), inRitenta.nodo);
  const segGuasto = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.rompi }, ...sc.guasti.map((g) => h("button", { "data-v": g.id, onclick: () => cambia({ guasto: g.id }) }, g.nome)));
  gruppi.guasto.append(h("h4", {}, E.rompi), segGuasto);
  const valTent = h("b", {});
  const inTent = h("input", { type: "range", min: sc.tentativi.min, max: sc.tentativi.max, step: 1, "aria-label": sc.tentativi.etichetta, onchange: (e) => cambia({ tentativi_max: Number(e.target.value) }) });
  inTent.addEventListener("input", () => { valTent.textContent = inTent.value; });
  gruppi.tentativi.append(h("div", { class: "cv-cursore" }, h("div", { class: "riga" }, h("span", {}, sc.tentativi.etichetta), valTent), inTent));
  const tendine = {}, righeCaso = {};
  gruppi.decidi.append(h("h4", {}, E.decidi_titolo));
  sc.decidi.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.decidi.verdetti.map((v) => h("option", { value: v }, nomeVerdetto(sc, v))));
    tendine[c.id] = sel;
    righeCaso[c.id] = h("div", { class: "cv-caso" }, h("b", {}, riempi(E.output_n, { n: i + 1 })), h("button", { class: "btn", onclick: () => guarda(c.id) }, E.guarda), sel);
    gruppi.decidi.append(righeCaso[c.id]);
  });
  gruppi.decidi.append(h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (id, attr = {}) => { const e = geo.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...attr }, e.testo); };
  const V = { righe: [], slot: [] };

  // strade: ritorno (sotto) e discesa alla persona
  const trRitorno = kit.tracciato(segmentiRitorno());
  const trPersona = kit.tracciato(segmentiPersona());
  V.ritorno = s_("path", { d: trRitorno.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round", "stroke-linejoin": "round" });
  V.discesa = s_("path", { d: trPersona.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
  cam.append(V.ritorno, V.discesa);
  // agente e tentativi
  const A0 = F.agente;
  V.agente = s_("g", {}, s_("circle", { cx: A0.c.x, cy: A0.c.y, r: A0.r + 8, fill: C("agente", "chiaro") }), s_("circle", { cx: A0.c.x, cy: A0.c.y, r: A0.r, fill: C("agente", "testo") }));
  const occhi = s_("g", { transform: `translate(${A0.c.x},${A0.c.y})` });
  occhi.innerHTML = `<rect x="-12" y="-9" width="24" height="18" rx="5" fill="none" stroke="${C("carta")}" stroke-width="2.4"/><circle cx="-5" cy="0" r="2.6" fill="${C("carta")}"/><circle cx="5" cy="0" r="2.6" fill="${C("carta")}"/>`;
  V.agente.append(occhi);
  cam.append(V.agente, et("agente", { fill: C("agente", "testo") }), et("tentativi", { fill: C("tenue") }));
  V.numTent = tx({ x: F.tentativi.x, y: F.tentativi.numero_y, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, "0");
  V.diTent = tx({ x: F.tentativi.di_x, y: F.tentativi.numero_y, "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, " ");
  cam.append(V.numTent, V.diTent);
  // pannello dell'output
  const Pn = F.pannello;
  V.pannello = s_("rect", { x: Pn.x, y: Pn.y, width: Pn.w, height: Pn.h, rx: 14, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
  V.graffaA = tx({ class: "ka-mono", x: Pn.x + Pn.w - 22, y: Pn.y + 22, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo"), opacity: 0 }, E.graffa_apri);
  V.graffaC = tx({ class: "ka-mono", x: Pn.x + Pn.w - 22, y: Pn.y + Pn.h - 6, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo"), opacity: 0 }, E.graffa_chiudi);
  V.attesa = tx({ x: Pn.x + Pn.w / 2, y: Pn.y + Pn.h / 2, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, E.in_attesa);
  cam.append(V.pannello, et("uscita", { fill: C("agente", "testo") }), V.graffaA, V.graffaC, V.attesa);
  V.gRighe = s_("g", {});
  V.gFrase = s_("g", { opacity: 0 });
  cam.append(V.gRighe, V.gFrase);
  // cancello: due montanti, trave, lampada, scanner
  const G = F.cancello;
  V.cancello = s_("g", {});
  V.montanti = [s_("rect", { x: G.x, y: G.y, width: 7, height: G.h, rx: 3, fill: C("dato", "testo") }), s_("rect", { x: G.x + G.w - 7, y: G.y, width: 7, height: G.h, rx: 3, fill: C("dato", "testo") })];
  V.luce = s_("rect", { x: G.x + 7, y: G.y, width: G.w - 14, height: G.h, fill: C("dato", "chiaro") });
  V.scanner = s_("rect", { x: G.x + 2, y: G.y + F.riga0, width: G.w - 4, height: F.alta, rx: 6, fill: C("dato"), opacity: 0 });
  V.lampada = s_("circle", { cx: G.x + G.w / 2, cy: G.y + 26, r: 11, fill: C("neutro"), stroke: C("carta"), "stroke-width": 3 });
  V.cancello.append(V.luce, ...V.montanti, V.scanner, V.lampada);
  R.cliccabile(V.cancello, E.apri_cancello, () => apriSchema());
  cam.append(V.cancello, et("cancello", { fill: C("dato", "testo") }));
  // CRM
  const Cr = F.crm;
  V.crm = s_("rect", { x: Cr.x, y: Cr.y, width: Cr.w, height: Cr.h, rx: 14, fill: C("carta"), stroke: C("ok"), "stroke-width": 2 });
  cam.append(V.crm, et("crm", { fill: C("ok", "testo") }));
  sc.schema.forEach((c, i) => {
    const q = riquadroRiga(i, "crm");
    const fondo = s_("rect", { x: q.x0, y: q.y0, width: q.x1 - q.x0, height: q.y1 - q.y0, rx: 8, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5, "stroke-dasharray": "5 4" });
    const valore = tx({ x: q.x0 + 10, y: q.y0 + 34, "font-size": PX.testo, "font-weight": 700, fill: C("neutro", "testo") }, E.vuoto_crm);
    cam.append(fondo, et(`slot_${c.id}`, { fill: C("tenue") }), valore);
    V.slot.push({ fondo, valore });
  });
  // persona
  const Pe = F.persona;
  V.persona = s_("g", {});
  V.personaFondo = s_("rect", { x: Pe.x, y: Pe.y, width: Pe.w, height: Pe.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
  const icona = s_("g", { transform: `translate(${Pe.x + 26},${Pe.y + Pe.h / 2})` });
  icona.innerHTML = `<circle cy="-6" r="7" fill="none" stroke="${C("avviso", "testo")}" stroke-width="2.4"/><path d="M-12,14 C-12,3 12,3 12,14" fill="none" stroke="${C("avviso", "testo")}" stroke-width="2.4"/>`;
  V.persona.append(V.personaFondo, icona, et("persona", { fill: C("avviso", "testo") }), et("persona_sotto", { fill: C("tenue") }));
  cam.append(V.persona);
  // banda dei messaggi
  const B = F.banda;
  V.bandaFondo = s_("rect", { x: B.x, y: B.y, width: B.w, height: B.h, rx: 12, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = tx({ x: B.x + B.w / 2, y: B.y + 26, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("tenue") }, " ");
  cam.append(V.bandaFondo, V.bandaTesto);
  // oggetti mobili: chip del valore, busta dell'errore, gettone verso la persona
  V.chip = s_("g", { opacity: 0 });
  V.chipFondo = s_("rect", { x: -54, y: -13, width: 108, height: 26, rx: 13, fill: C("agente", "testo") });
  V.chipTesto = tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, " ");
  V.chip.append(V.chipFondo, V.chipTesto);
  R.posiziona(V.chip, kit.tracciato(segmentiValore(0)).inizio);
  V.busta = s_("g", { opacity: 0 }, s_("rect", { x: -12, y: -9, width: 24, height: 18, rx: 3, fill: C("errore", "testo") }), s_("path", { d: "M-11,-7 L0,2 L11,-7", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(V.busta, trRitorno.inizio);
  V.gettone = s_("g", { opacity: 0 }, s_("rect", { x: -14, y: -11, width: 28, height: 22, rx: 5, fill: C("avviso", "testo") }), s_("path", { d: "M-8,-4 h16 M-8,1 h16 M-8,6 h10", stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(V.gettone, trPersona.inizio);
  cam.append(V.chip, V.busta, V.gettone);

  // ------------------------------------------------ ④ risultati
  const destra = h("aside", { class: "pannello destra" });
  const boxDiario = h("div", { class: "cv-elenco", "aria-live": "polite" });
  const boxEsito = h("div", { class: "cv-elenco" });
  const titoloVer = h("h3", {}, E.titolo_verifica);
  const boxVer = h("div", { class: "cv-elenco", "aria-live": "polite" });
  const titoloDiario = h("h3", {}, E.diario);
  destra.append(titoloDiario, boxDiario, boxEsito, titoloVer, boxVer);
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  const datiCaso = (id) => sc.decidi.casi.find((c) => c.id === id);
  function breveMotivazione(dati) {
    if (casoVisto) return datiCaso(casoVisto).breve.motivazione;
    return dati.motivazione === sc.output_corretto.motivazione ? sc.output_breve.motivazione : String(dati.motivazione);
  }
  /** Le quattro righe dell'output (o la frase). marchi: {campo: "ok"|"ko"}. */
  function disegnaOutput(forma, contenuto, o = {}) {
    V.gRighe.replaceChildren();
    V.righe = [];
    V.attesa.setAttribute("opacity", forma ? "0" : "1");
    V.gFrase.replaceChildren();
    V.gFrase.setAttribute("opacity", forma === "frase" ? "1" : "0");
    V.gFrase.style.removeProperty("transform");
    const grezzo = s.json_grezzo && forma === "dati";
    V.graffaA.setAttribute("opacity", grezzo ? "1" : "0");
    V.graffaC.setAttribute("opacity", grezzo ? "1" : "0");
    if (forma === "frase") {
      const fr = F.frase;
      const righe = kit.aCapoPx(contenuto, PX.testo, limiti().frase.max);
      V.gFrase.append(s_("rect", { x: Pn.x + 10, y: Pn.y + fr.y - Pn.y, width: Pn.w - 20, height: fr.h, rx: 14, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 }),
        tx({ x: Pn.x + 20, y: fr.y + 25, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, righe));
      return;
    }
    if (forma !== "dati") return;
    sc.schema.forEach((c, i) => {
      const q = riquadroRiga(i, "pannello");
      const v = mostraValore(sc, c.id, contenuto[c.id], grezzo, breveMotivazione(contenuto));
      const marchio = (o.marchi || {})[c.id];
      const manca = v === null;
      const ko = marchio === "ko";
      const g = s_("g", { opacity: o.nascoste ? 0 : 1 });
      const fondo = s_("rect", { x: q.x0, y: q.y0, width: q.x1 - q.x0, height: q.y1 - q.y0, rx: 8, fill: ko ? C("errore", "chiaro") : marchio === "ok" ? C("ok", "chiaro") : C("fondo"), stroke: ko ? C("errore", "testo") : marchio === "ok" ? C("ok") : C("linea"), "stroke-width": 1.5, "stroke-dasharray": manca ? "5 4" : "none" });
      const chiave = grezzo ? tx({ class: "ka-mono", x: q.x0 + 10, y: q.y0 + 16, "font-size": PX.testo, fill: C("agente", "testo") }, `"${c.chiave}":`) : tx({ x: q.x0 + 10, y: q.y0 + 16, "font-size": PX.testo, fill: C("tenue") }, c.nome);
      const valore = tx({ x: q.x0 + 10, y: q.y0 + 34, "font-size": PX.testo, "font-weight": 700, fill: manca || ko ? C("errore", "testo") : C("inchiostro") }, manca ? E.manca : v);
      g.append(fondo, chiave, valore);
      const segno = s_("g", { transform: `translate(${q.x1 - 13},${q.y0 + F.alta / 2})`, opacity: marchio ? 1 : 0 }, s_("circle", { r: 9, fill: ko ? C("errore", "testo") : C("ok", "testo") }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, ko ? E.segno_ko : E.segno_ok));
      g.append(segno);
      V.gRighe.append(g);
      V.righe.push({ g, fondo, valore, segno, campo: c.id, testo: manca ? E.manca : v });
    });
  }
  function svuotaCrm() {
    V.slot.forEach((x) => { x.valore.textContent = E.vuoto_crm; x.valore.setAttribute("fill", C("neutro", "testo")); x.fondo.setAttribute("fill", C("fondo")); x.fondo.setAttribute("stroke", C("linea")); x.fondo.setAttribute("stroke-dasharray", "5 4"); });
  }
  function riempiSlot(i, testo) {
    const x = V.slot[i];
    x.valore.textContent = testo;
    x.valore.setAttribute("fill", C("ok", "testo"));
    x.fondo.setAttribute("fill", C("ok", "chiaro"));
    x.fondo.setAttribute("stroke", C("ok"));
    x.fondo.setAttribute("stroke-dasharray", "none");
  }
  function lampada(stato) {
    const col = { neutro: [C("neutro"), C("dato", "chiaro")], ok: [C("ok"), C("ok", "chiaro")], ko: [C("errore", "testo"), C("errore", "chiaro")] }[stato];
    V.lampada.setAttribute("fill", col[0]);
    V.luce.setAttribute("fill", col[1]);
  }
  function banda(testo, ruolo) {
    V.bandaTesto.textContent = testo || " ";
    V.bandaTesto.setAttribute("fill", ruolo ? C(ruolo, "testo") : C("tenue"));
    V.bandaFondo.setAttribute("fill", ruolo ? C(ruolo, "chiaro") : C("fondo"));
    V.bandaFondo.setAttribute("stroke", ruolo ? C(ruolo) : C("linea"));
  }
  function tentativi(n) {
    V.numTent.textContent = String(n);
    V.diTent.textContent = riempi(E.tentativi_di, { max: s.ritenta ? s.tentativi_max : 1 });
    V.numTent.setAttribute("x", String(F.tentativi.x));
    V.diTent.setAttribute("x", String(F.tentativi.x + kit.larghezzaStimata(String(n), PX.numero, { grassetto: true }) + 6));
  }
  function disegnaDestra() {
    boxDiario.replaceChildren(...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : s.passo === "decidi" ? [] : [h("div", {}, E.diario_attesa)]));
    titoloDiario.classList.toggle("nascosto", s.passo === "decidi" && !diario.length);
    boxEsito.replaceChildren(...(esito ? [h("div", { class: esito.tipo === "ok" ? "ok" : esito.tipo === "avviso" ? "avviso" : "male" }, h("b", {}, E.esito), esito.testo)] : []));
    const conVer = s.passo === "decidi";
    titoloVer.classList.toggle("nascosto", !conVer);
    boxVer.classList.toggle("nascosto", !conVer);
    if (conVer) boxVer.replaceChildren(...(esitoVerifica
      ? [...esitoVerifica.righe.map((r) => h("div", { class: r.esito === "giusto" ? "ok" : "male" }, r.testo)), h("div", { class: esitoVerifica.giuste === esitoVerifica.totali ? "ok" : "avviso" }, h("b", {}, esitoVerifica.sintesi))]
      : [h("div", {}, E.verifica_attesa)]));
  }
  function aggiornaComandi() {
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    for (const g of s.comandi) comandi.append(gruppi[g]);
    nessuno.classList.toggle("nascosto", s.comandi.length > 0);
    inFormato.inp.checked = s.formato; inGrezzo.inp.checked = s.json_grezzo; inRitenta.inp.checked = s.ritenta;
    inTent.value = String(s.tentativi_max); valTent.textContent = String(s.tentativi_max);
    segGuasto.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.guasto)));
    for (const c of sc.decidi.casi) { tendine[c.id].value = s.scelte[c.id] || ""; righeCaso[c.id].classList.toggle("visto", casoVisto === c.id); }
  }
  /** Stato fermo: output in attesa (o il caso guardato), CRM vuoto, cancello spento. */
  function disegnaFermo() {
    if (primo) { primo.g.remove(); primo = null; }
    if (casoVisto) disegnaOutput("dati", datiCaso(casoVisto).dati); else disegnaOutput(null);
    svuotaCrm();
    lampada("neutro");
    banda(" ", null);
    tentativi(0);
    for (const x of [V.chip, V.busta, V.gettone, V.scanner]) x.setAttribute("opacity", "0");
    V.personaFondo.setAttribute("stroke", C("linea"));
    V.personaFondo.setAttribute("fill", C("carta"));
    V.ritorno.setAttribute("stroke", C("linea"));
    V.discesa.setAttribute("stroke", C("linea"));
    disegnaDestra();
    aggiornaComandi();
  }

  // ------------------------------------------------ animazioni
  /** Comparsa con scala centrata su un gruppo messo al suo posto con l'attributo transform (traslazione). */
  function comparsaScala(el, da, o = {}) {
    const t = kit.traslazioneDi(el.getAttribute("transform") || "");
    if (!t) throw new Error("comparsaScala: transform non di sola traslazione");
    el.style.setProperty("transform-box", "fill-box");
    el.style.setProperty("transform-origin", `calc(50% + ${t.x}px) calc(50% + ${t.y}px)`);
    const fot = o.opacita ? [{ opacity: 0, scale: String(da) }, { opacity: 1, scale: "1" }] : [{ scale: String(da) }, { scale: "1" }];
    return R.anima(el, fot, { durata: o.durata ?? D.breve * 1.6, curva: o.curva || kit.CURVE.rimbalzo, mantieni: false }).then((ok) => { el.style.removeProperty("transform-origin"); el.style.removeProperty("transform-box"); if (o.opacita) el.setAttribute("opacity", "1"); return ok; });
  }
  const voce = (testo, classe) => { diario.push({ testo, classe }); disegnaDestra(); };
  async function scriviRighe() {
    for (const r of V.righe) if (!(await R.anima(r.g, [{ opacity: 0, translate: "-12px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: TM.ms_riga }))) return false;
    return true;
  }
  /** Lo scanner scende sulle righe: ✓ verde o ✗ rosso su ognuna. */
  async function scansione(errori) {
    V.scanner.setAttribute("opacity", "0.55");
    for (let i = 0; i < V.righe.length; i++) {
      const r = V.righe[i];
      const q = riquadroRiga(i, "pannello");
      if (!(await R.anima(V.scanner, [{ transform: `translateY(${q.y0 - G.y - F.riga0}px)` }], { durata: TM.ms_scansione, curva: kit.CURVE.muove }))) return false;
      const ko = errori.some((e) => e.campo === r.campo);
      r.fondo.setAttribute("fill", ko ? C("errore", "chiaro") : C("ok", "chiaro"));
      r.fondo.setAttribute("stroke", ko ? C("errore", "testo") : C("ok"));
      r.segno.replaceChildren(s_("circle", { r: 9, fill: ko ? C("errore", "testo") : C("ok", "testo") }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, ko ? E.segno_ko : E.segno_ok));
      if (ko) r.valore.setAttribute("fill", C("errore", "testo"));
      if (!(await comparsaScala(r.segno, 0.4, { opacita: true }))) return false;
    }
    V.scanner.setAttribute("opacity", "0");
    V.scanner.style.removeProperty("transform");
    return true;
  }
  function preparaChip(i, testo, ruolo) {
    V.chipTesto.textContent = testo;
    const w = larghezzaGettone(testo);
    V.chipFondo.setAttribute("x", String(-w / 2));
    V.chipFondo.setAttribute("width", String(w));
    V.chipFondo.setAttribute("fill", C(ruolo, "testo"));
    R.posiziona(V.chip, kit.tracciato(segmentiValore(i, w)).inizio);
    V.chip.setAttribute("opacity", "1");
    return w;
  }
  const larghezzaGettone = (testo) => Math.max(48, kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 24);
  async function compila(dati) {
    for (let i = 0; i < sc.schema.length; i++) {
      const c = sc.schema[i];
      const testo = mostraValore(sc, c.id, dati[c.id], false, breveMotivazione(dati));
      const w = preparaChip(i, testo, "ok");
      if (!(await R.viaggia(V.chip, kit.tracciato(segmentiValore(i, w)), { durata: TM.ms_valore }))) return false;
      V.chip.setAttribute("opacity", "0");
      riempiSlot(i, testo);
      if (!(await R.pulsa(V.slot[i].fondo, { scala: 1.04, durata: D.breve * 1.5 }))) return false;
    }
    return true;
  }
  async function rimbalzaErrori(errori, dati) {
    for (const e of errori) {
      const i = sc.schema.findIndex((c) => c.id === e.campo);
      const v = mostraValore(sc, e.campo, dati[e.campo], false, breveMotivazione(dati));
      const w = preparaChip(i, v === null ? E.manca : v, "errore");
      if (!(await R.rimbalza(V.chip, kit.tracciato(segmentiValore(i, w)), { fino: frazioneCancello(i, w), durata: TM.ms_valore * 0.8, suUrto: () => R.scuoti(V.cancello) }))) return false;
      V.chip.setAttribute("opacity", "0");
    }
    return true;
  }
  async function eseguiEvento(ev) {
    if (ev.tipo === "pensa") {
      voce(ev.testo, "agente");
      if (ev.corregge) {
        const r = V.righe.find((x) => x.campo === ev.corregge);
        if (r) R.trasforma(r.fondo, { opacity: 0.4 });
      }
      return R.pulsa(V.agente, { scala: 1.1 });
    }
    if (ev.tipo === "uscita") {
      voce(ev.testo, "agente");
      tentativi(ev.tentativo);
      R.pulsa(V.numTent, { scala: 1.25 });
      lampada("neutro");
      banda(" ", null);
      if (ev.forma === "frase") {
        disegnaOutput("frase", T.frase_breve);
        return R.anima(V.gFrase, [{ opacity: 0, translate: "-16px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
      }
      disegnaOutput("dati", ev.dati, { nascoste: true });
      return scriviRighe();
    }
    if (ev.tipo === "cancello") {
      voce(ev.testo, ev.ok ? "ok" : "male");
      if (ev.dati) {
        if (!(await scansione(ev.errori))) return false;
      } else {
        // la frase intera va verso il cancello, urta e torna indietro
        const tr = kit.tracciato([{ linea: [{ x: 0, y: 0 }, { x: G.x - Pn.x - Pn.w + 6, y: 0 }] }]);
        if (!(await R.rimbalza(V.gFrase, tr, { fino: 1, suUrto: () => R.scuoti(V.cancello) }))) return false;
      }
      lampada(ev.ok ? "ok" : "ko");
      banda(ev.ok ? T.breve_ok : ev.errori[0].breve, ev.ok ? "ok" : "errore");
      if (!ev.ok && ev.dati && !(await rimbalzaErrori(ev.errori, ev.dati))) return false;
      return ev.ok ? R.pulsa(V.lampada, { scala: 1.3 }) : R.scuoti(V.bandaFondo);
    }
    if (ev.tipo === "ritorno") {
      voce(ev.testo, "cancello");
      V.ritorno.setAttribute("stroke", C("errore"));
      const flusso = R.nastro(V.ritorno, { tratteggio: [10, 8] });
      V.busta.setAttribute("opacity", "1");
      const ok = await R.viaggia(V.busta, trRitorno, { durata: TM.ms_ritorno });
      flusso.ferma();
      V.busta.setAttribute("opacity", "0");
      V.ritorno.setAttribute("stroke", C("linea"));
      return ok && R.pulsa(V.agente, { scala: 1.15 });
    }
    if (ev.tipo === "compila") {
      voce(ev.testo, "crm");
      return compila(ev.dati);
    }
    if (ev.tipo === "persona") {
      voce(ev.testo, "persona");
      V.discesa.setAttribute("stroke", C("avviso"));
      V.gettone.setAttribute("opacity", "1");
      if (!(await R.viaggia(V.gettone, trPersona, { durata: D.viaggio }))) return false;
      V.gettone.setAttribute("opacity", "0");
      V.personaFondo.setAttribute("stroke", C("avviso"));
      V.personaFondo.setAttribute("fill", C("avviso", "chiaro"));
      banda(T.breve_persona, "avviso");
      return R.pulsa(V.persona, { scala: 1.06 });
    }
    throw new Error(`evento sconosciuto: ${ev.tipo}`);
  }
  async function invia() {
    R.annulla();
    casoVisto = null;
    diario = [];
    esito = null;
    disegnaFermo();
    const sim = simula(sc, s);
    for (const ev of sim.eventi) {
      if (!(await eseguiEvento(ev))) return false;
      if (!(await R.attendi(D.breve))) return false;
    }
    esito = sim.esito;
    disegnaDestra();
    return true;
  }
  function cambia(diff) {
    Object.assign(s, diff);
    R.annulla();
    // «come lo vede il computer» cambia solo la scrittura dell'output: il CRM resta com'è
    if (Object.keys(diff).length === 1 && "json_grezzo" in diff) {
      aggiornaComandi();
      disegnaOutput("dati", casoVisto ? datiCaso(casoVisto).dati : datiAgente(sc, s, 1));
      R.anima(V.gRighe, [{ opacity: 0.2 }, { opacity: 1 }], { durata: D.media });
      return R.pulsa(V.pannello, { scala: 1.02 });
    }
    casoVisto = null;
    diario = [];
    esito = null;
    disegnaFermo();
    // causa ed effetto subito: con il nuovo formato, guasto o tentativi l'agente rimanda l'output
    return invia();
  }
  async function guarda(id) {
    R.annulla();
    casoVisto = id;
    diario = [];
    esito = null;
    disegnaFermo();
    disegnaOutput("dati", datiCaso(id).dati, { nascoste: true });
    aggiornaComandi();
    return scriviRighe();
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    esitoVerifica = null;
    disegnaDestra();
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    esitoVerifica = verifica(sc, s);
    const tutto = esitoVerifica;
    diario = [];
    esito = null;
    for (let i = 0; i < sc.decidi.casi.length; i++) {
      const c = sc.decidi.casi[i];
      casoVisto = c.id;
      disegnaFermo();
      boxVer.replaceChildren(...tutto.righe.slice(0, i).map((r) => h("div", { class: r.esito === "giusto" ? "ok" : "male" }, r.testo)));
      disegnaOutput("dati", c.dati, { nascoste: true });
      if (!(await scriviRighe())) return false;
      const errori = valida(sc, c.dati);
      if (!(await scansione(errori))) return false;
      lampada(errori.length ? "ko" : "ok");
      if (errori.length) { if (!(await rimbalzaErrori(errori.slice(0, 1), c.dati))) return false; } else if (!(await compila(c.dati))) return false;
      const r = tutto.righe[i];
      banda(`${riempi(E.output_n, { n: i + 1 })}: ${r.esito === "giusto" ? E.nota_giusto : E.nota_sbagliato} · ${nomeVerdetto(sc, r.vero)}`, r.esito === "giusto" ? "ok" : "errore");
      if (!(await R.attendi(D.pausa * 2))) return false;
    }
    casoVisto = null;
    disegnaFermo();
    banda(tutto.sintesi, tutto.giuste === tutto.totali ? "ok" : "avviso");
    return true;
  }
  // primo piano: lo schema che il cancello usa
  function apriSchema() {
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const a = { x: 30, y: 30, w: F.vb.w - 60, h: 300 };
    primo = R.primoPiano(S.sopra, {
      da: { x: G.x, y: G.y, w: G.w, h: G.h }, a, ruolo: "dato", sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 34, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C("dato", "testo") }, E.schema));
        let y = box.y + 66;
        for (const c of sc.schema) {
          const det = c.tipo === "numero" ? riempi(E.da_a, { min: c.min, max: c.max }) : c.tipo === "scelta" ? c.ammessi.join(" / ") : sc.tipi.testo;
          g.append(tx({ class: "ka-mono", x: box.x + 20, y, "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, c.chiave));
          g.append(tx({ x: box.x + 20, y: y + 20, "font-size": PX.testo, fill: C("inchiostro") }, `${sc.tipi[c.tipo]} · ${det}${c.obbligatorio ? ` · ${E.obbligatorio}` : ""}`));
          y += 50;
        }
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriSchema());
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!Array.isArray(nuovo.comandi)) throw new Error("stato_animazione: comandi deve essere un elenco");
    for (const g of nuovo.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    controllaStato(nuovo);
    for (const [id, v] of Object.entries(nuovo.scelte || {})) {
      if (!sc.decidi.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: output sconosciuto «${id}»`);
      if (!sc.decidi.verdetti.includes(v)) throw new Error(`stato_animazione: verdetto sconosciuto «${v}»`);
    }
    Object.assign(s, nuovo, { comandi: [...nuovo.comandi], scelte: { ...(nuovo.scelte || {}) } });
    R.annulla();
    casoVisto = null;
    diario = [];
    esito = null;
    esitoVerifica = s.verificato ? verifica(sc, s) : null;
    disegnaFermo();
    // ingresso: il cancello e il CRM si accendono, l'output resta in attesa del primo invio
    R.pulsa(V.lampada, { scala: 1.3 });
    R.anima(V.attesa, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, invia, cambia, guarda, scegli, controlla, simula: () => simula(sc, s) },
  };
}
