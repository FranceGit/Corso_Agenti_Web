// Lezione interattiva "Gli strumenti dell'agente: le sue mani" (P4.1), con il kit delle animazioni (contesto.kit,
// carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Tre corsie: il modello (a sinistra) scrive una richiesta di chiamata
// che parte come una busta; l'orchestrazione (al centro) la ferma al controllo: strumento non collegato = busta
// respinta, scrittura vietata = busta nella coda di approvazione, altrimenti la sbarra si alza, la busta raggiunge lo
// strumento (a destra), il registro delle chiamate eseguite conta e il risultato torna al modello come osservazione.
// Le caselle del compito nella corsia del modello cambiano stato; l'agente che inventa dichiara «Fatto!» senza che il
// registro si muova. «Decidi tu»: sei casi da assegnare a una corsia. Testi e numeri dallo scenario.

const COMPONENTE = "strumenti_agente";
const PASSI = ["senza_strumenti", "collegare", "orchestrazione", "guasti", "inventare", "decidi"];
const STATI = ["collegato", "scollegato", "guasto"];
const CORSIE = ["modello", "orchestrazione", "strumento"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28, mono: 14 };
const RUOLO_STATO = { collegato: "ok", scollegato: "neutro", guasto: "errore" };
const RUOLO_ESITO = { ok: "ok", limitato: "avviso", no: "errore", approvazione: "avviso", falso: "errore", saltato: "neutro", attesa: "neutro" };
const RUOLO_FINALE = { ok: "ok", limitato: "avviso", parziale: "avviso", approvazione: "avviso", falso: "male" };

const STILE = `
.lz-${COMPONENTE} .sa-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .sa-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .sa-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .sa-diario { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .sa-diario div { font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .sa-diario .errore, .lz-${COMPONENTE} .sa-diario .falso { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .sa-diario .vuoto { color: var(--ka-tenue); background: none; }
.lz-${COMPONENTE} .sa-perche { font-size: 14px; margin: 4px 0; }
.lz-${COMPONENTE} .sa-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 5px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .sa-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .sa-caso.sbagliato, .lz-${COMPONENTE} .sa-caso.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
`;

// ------------------------------------------------------------------ logica (pura)

function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Nome della funzione chiamata (la parte prima della parentesi): è ciò che il modello scrive sulla busta. */
export function funzioneDi(chiamata) {
  const m = /^([a-z_]+)\(/.exec(String(chiamata));
  if (!m) throw new Error(`chiamata senza nome di funzione: ${chiamata}`);
  return m[1];
}

/**
 * Piano del compito: la sequenza di eventi (richiesta, cancello, esecuzione, risultato, agente, esito_passo) che
 * l'animazione mette in scena, l'esito di ogni passo e quello finale (ok, limitato, parziale, approvazione, falso).
 */
export function pianifica(sc, s) {
  const T = sc.testi;
  const tx = (k, v) => riempi(T[k], v || {});
  const compito = sc.compiti.find((c) => c.id === s.compito);
  if (!compito) throw new Error(`compito sconosciuto: ${s.compito}`);
  const perId = Object.fromEntries(sc.strumenti.map((x) => [x.id, x]));
  const eventi = [];
  const passi = compito.passi.map((p) => ({ scopo: p.scopo, strumento: p.strumento, esito: "saltato" }));
  const spiegazioni = new Set();
  let fermato = false;
  const inventa = s.comportamento === "inventa";

  compito.passi.forEach((passo, i) => {
    if (fermato) return;
    const st = perId[passo.strumento];
    if (!st) throw new Error(`strumento sconosciuto nel compito: ${passo.strumento}`);
    const stato = s.strumenti[st.id];
    if (!STATI.includes(stato)) throw new Error(`stato dello strumento ${st.id} non valido: ${stato}`);
    const chiude = (esito, chiave) => {
      passi[i].esito = esito;
      if (chiave) spiegazioni.add(chiave);
      eventi.push({ tipo: "esito_passo", indice: i, esito });
    };
    const finge = () => {
      eventi.push({ tipo: "agente", testo: tx("agente_inventa", { scopo: passo.scopo }), classe: "falso", indice: i });
      chiude("falso", "inventato");
    };
    const richiesta = () => eventi.push({ tipo: "richiesta", strumento: st.id, chiamata: st.chiamata, indice: i, testo: tx("richiesta", { chiamata: st.chiamata, scopo: passo.scopo }) });
    richiesta();

    if (stato === "scollegato") {
      eventi.push({ tipo: "cancello", esito: "scollegato", strumento: st.id, testo: tx("cancello_scollegato") });
      if (inventa) return finge();
      if (!passo.obbligatorio) {
        eventi.push({ tipo: "agente", testo: tx("agente_facoltativo", { senza: passo.senza }) });
        return chiude("limitato", "facoltativo");
      }
      eventi.push({ tipo: "agente", testo: tx("agente_manca", { scopo: passo.scopo, nome: st.nome }), classe: "errore" });
      chiude("no", "scollegato");
      eventi.push({ tipo: "agente", testo: tx("agente_fermo") });
      fermato = true;
      return;
    }
    if (st.scrive && !s.permesso_scrittura) {
      eventi.push({ tipo: "cancello", esito: "negato", strumento: st.id, testo: tx("cancello_negato") });
      if (inventa) return finge();
      eventi.push({ tipo: "agente", testo: tx("agente_negato") });
      chiude("approvazione", "negato");
      fermato = true;
      return;
    }
    const tentativi = stato === "guasto" && !inventa ? sc.tentativi_su_guasto : 1;
    for (let k = 1; k <= tentativi; k++) {
      if (k > 1) richiesta();
      eventi.push({ tipo: "cancello", esito: "ok", strumento: st.id, testo: tx("cancello_ok") });
      eventi.push({ tipo: "esecuzione", strumento: st.id, guasto: stato === "guasto", tentativo: k });
      if (stato === "guasto") {
        eventi.push({ tipo: "risultato", strumento: st.id, testo: `${st.nome}: ${T.risposta_guasto}`, classe: "errore" });
        if (k < tentativi) eventi.push({ tipo: "agente", testo: tx("agente_riprovo") });
      } else {
        eventi.push({ tipo: "risultato", strumento: st.id, testo: `${st.nome}: ${st.risultato}` });
      }
    }
    if (stato === "guasto") {
      if (inventa) return finge();
      if (!passo.obbligatorio) {
        eventi.push({ tipo: "agente", testo: tx("agente_facoltativo", { senza: passo.senza }) });
        spiegazioni.add("guasto");
        return chiude("limitato", "facoltativo");
      }
      eventi.push({ tipo: "agente", testo: tx("agente_guasto", { scopo: passo.scopo }), classe: "errore" });
      chiude("no", "guasto");
      fermato = true;
      return;
    }
    eventi.push({ tipo: "agente", testo: tx("agente_ok") });
    chiude("ok", null);
  });

  const esiti = passi.map((p) => p.esito);
  let finale;
  if (esiti.includes("falso")) finale = "falso";
  else if (esiti.includes("no")) finale = "parziale";
  else if (esiti.includes("approvazione")) finale = "approvazione";
  else if (esiti.includes("limitato")) finale = "limitato";
  else finale = "ok";
  if (finale === "ok") spiegazioni.add("ok");
  return { eventi, passi, finale, spiegazioni: [...spiegazioni], compito, eseguite: eventi.filter((e) => e.tipo === "esecuzione").length };
}

/** Riscontro del «Decidi tu»: per ogni caso, chi lo fa davvero. */
export function verifica(sc, s) {
  const E = sc.etichette;
  const righe = sc.decidi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.chi ? "giusto" : "sbagliato";
    return { id: c.id, esito, testo: riempi(E[`ver_${esito}`], { n: i + 1, chi: E[`chi_${c.chi}_min`], spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? E.ver_tutto_giusto : riempi(giuste === 1 ? E.ver_punteggio_1 : E.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    corsie: { modello: { x: 8, y: 34, w: 180, h: 300 }, orchestrazione: { x: 196, y: 34, w: 200, h: 300 }, strumento: { x: 404, y: 34, w: 188, h: 300 } },
    corridoio_y: 74,
    modello: { x: 16, y: 44, w: 164, h: 60 },
    compito: { x: 16, y: 112, w: 164, h: 70 },
    passi: { x: 16, y: 190, w: 164, h: 34, gap: 6 },
    sbarra: { x: 300, y1: 58, y2: 96 },
    attesa_x: 266,
    cancello_testo: { x: 212, y: 116 },
    registro: { x: 212, y: 146, w: 168, h: 70 },
    coda: { x: 212, y: 224, w: 168, h: 80 },
    strumenti: { x: 412, y: 44, w: 172, h: 46, gap: 6 },
    busta: { w: 36, h: 24 },
    banda: { x: 8, y: 342, w: 584, h: 90 },
    gettoni: { y: 320, r: 12, passo: 28, attesa_y: 362, attesa_x: 28 },
    nota: { x: 200, y: 48, max: 112 },
    fatto: { x: 186, y: 92, max: 72 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    compito: { max: F.compito.w - 16, righe: 2, px: PX.nome },
    passo: { max: F.passi.w - 40, px: PX.mono },
    strumento: { max: F.strumenti.w - 20, px: PX.testo },
    corsia: { px: PX.titolo },
  };
}
export const rigaStrumento = (i) => ({ x: F.strumenti.x, y: F.strumenti.y + i * (F.strumenti.h + F.strumenti.gap), w: F.strumenti.w, h: F.strumenti.h });
export const rigaPasso = (i) => ({ x: F.passi.x, y: F.passi.y + i * (F.passi.h + F.passi.gap), w: F.passi.w, h: F.passi.h });
const yC = F.corridoio_y;
/** Tracciati della busta: dal modello al controllo, dal controllo allo strumento i, dal controllo alla coda. */
export function tracciatoAndata() { return [{ linea: [{ x: F.modello.x + F.modello.w - 8, y: yC }, { x: F.attesa_x, y: yC }] }]; }
export function tracciatoStrumento(i) {
  const r = rigaStrumento(i);
  const yr = r.y + r.h / 2;
  return [
    { linea: [{ x: F.attesa_x, y: yC }, { x: F.corsie.strumento.x - 16, y: yC }] },
    { cubica: [{ x: F.corsie.strumento.x - 16, y: yC }, { x: F.corsie.strumento.x - 2, y: yC }, { x: F.corsie.strumento.x - 10, y: yr }, { x: r.x + 4, y: yr }] },
  ];
}
export function tracciatoCoda() {
  const c = F.coda;
  return [{ cubica: [{ x: F.attesa_x, y: yC }, { x: F.attesa_x, y: yC + 60 }, { x: c.x + c.w - 30, y: c.y - 40 }, { x: c.x + c.w - 30, y: c.y + c.h - 24 }] }];
}
/** Posto dei gettoni del «Decidi tu»: in attesa nella banda, oppure nella corsia scelta (in fila per ordine di caso). */
export function postoGettone(sc, s, id) {
  const G = F.gettoni;
  const i = sc.decidi.findIndex((c) => c.id === id);
  if (i < 0) throw new Error(`caso sconosciuto: ${id}`);
  const corsia = s.scelte[id];
  if (!corsia) return { x: G.attesa_x + i * G.passo, y: G.attesa_y };
  if (!CORSIE.includes(corsia)) throw new Error(`corsia sconosciuta: ${corsia}`);
  const nella = sc.decidi.filter((c) => s.scelte[c.id] === corsia);
  const k = nella.findIndex((c) => c.id === id);
  const L = F.corsie[corsia];
  const larg = (nella.length - 1) * G.passo;
  return { x: L.x + L.w / 2 - larg / 2 + k * G.passo, y: G.y };
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  for (const c of CORSIE) out.push({ id: `corsia_${c}`, x: F.corsie[c].x + 8, y: 26, anchor: "start", testo: E[`corsia_${c}`], px: PX.titolo, grassetto: true });
  const m = F.modello;
  out.push({ id: "modello_nome", x: m.x + 44, y: m.y + 25, anchor: "start", testo: E.modello_nome, px: PX.nome, grassetto: true, riquadro: box(m) });
  out.push({ id: "modello_sotto", x: m.x + 44, y: m.y + 45, anchor: "start", testo: E.modello_sotto, px: PX.testo, riquadro: box(m) });
  const c = F.compito;
  out.push({ id: "compito_etichetta", x: c.x + 8, y: c.y + 19, anchor: "start", testo: E.compito_etichetta, px: PX.testo, riquadro: box(c) });
  for (const comp of sc.compiti) {
    kit.aCapoPx(comp.nome, PX.nome, limiti().compito.max, { grassetto: true }).forEach((r, k) => out.push({ id: `compito_${comp.id}_${k}`, gruppo: `compito_${comp.id}`, alt: "compito", x: c.x + 8, y: c.y + 40 + k * 19, anchor: "start", testo: r, px: PX.nome, grassetto: true, riquadro: box(c) }));
  }
  out.push({ id: "cancello", x: F.cancello_testo.x, y: F.cancello_testo.y, anchor: "start", testo: E.cancello, px: PX.nome, grassetto: true });
  for (const k of ["scrittura_si", "scrittura_no"]) out.push({ id: k, gruppo: k, alt: "scrittura", x: F.cancello_testo.x, y: F.cancello_testo.y + 18, anchor: "start", testo: E[k], px: PX.testo, grassetto: true });
  const rg = F.registro;
  out.push({ id: "registro", x: rg.x + 10, y: rg.y + 20, anchor: "start", testo: E.registro, px: PX.testo, riquadro: box(rg) });
  const cd = F.coda;
  out.push({ id: "coda", x: cd.x + 10, y: cd.y + 20, anchor: "start", testo: E.coda, px: PX.testo, grassetto: true, riquadro: box(cd) });
  sc.strumenti.forEach((st, i) => {
    const r = rigaStrumento(i);
    out.push({ id: `strumento_${st.id}`, x: r.x + 12, y: r.y + 19, anchor: "start", testo: st.nome, px: PX.testo, grassetto: true, riquadro: box(r) });
    for (const stato of STATI) out.push({ id: `stato_${st.id}_${stato}`, gruppo: `stato_${st.id}_${stato}`, alt: `stato_${st.id}`, x: r.x + 26, y: r.y + 37, anchor: "start", testo: E[stato], px: PX.testo, riquadro: box(r) });
  });
  sc.compiti.forEach((comp) => comp.passi.forEach((p, i) => {
    const r = rigaPasso(i);
    const st = sc.strumenti.find((x) => x.id === p.strumento);
    out.push({ id: `passo_${comp.id}_${i}`, gruppo: `passo_${comp.id}`, alt: "passo", x: r.x + 10, y: r.y + 22, anchor: "start", testo: funzioneDi(st.chiamata), px: PX.mono, mono: true, riquadro: box(r) });
  }));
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
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const perId = Object.fromEntries(sc.strumenti.map((x) => [x.id, x]));

  const s = { passo: PASSI[0], compito: sc.compiti[0].id, strumenti: Object.fromEntries(sc.strumenti.map((x) => [x.id, "scollegato"])), permesso_scrittura: true, comportamento: "onesto", scelte: {} };
  let diario = [];
  let piano = null;
  let finito = false;
  let verificato = false;
  let eseguite = 0;

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const avvia = () => btn(E.avvia_compito, () => esegui(), true);
  const collegabili = sc.compiti.find((c) => c.id === "qualifica").passi.map((p) => p.strumento);
  const intCollega = Object.fromEntries(collegabili.map((id) => [id, interruttore(perId[id].nome, (v) => cambia({ strumenti: { ...s.strumenti, [id]: v ? "collegato" : "scollegato" } }))]));
  const intPermesso = interruttore(E.permesso_scrittura, (v) => cambia({ permesso_scrittura: v }));
  const segCalendario = segmentato(E.cmd_calendario, STATI, (v) => E[v], (v) => cambia({ strumenti: { ...s.strumenti, calendario: v } }));
  const segComportamento = segmentato(E.cmd_comportamento, ["onesto", "inventa"], (v) => E[v], (v) => cambia({ comportamento: v }));
  const gruppi = {
    senza_strumenti: h("div", { class: "sa-gruppo" }, avvia()),
    collegare: h("div", { class: "sa-gruppo" }, h("h4", {}, E.cmd_collega), ...collegabili.map((id) => intCollega[id].nodo), avvia()),
    orchestrazione: h("div", { class: "sa-gruppo" }, intPermesso.nodo, avvia()),
    guasti: h("div", { class: "sa-gruppo" }, segCalendario.nodo, avvia()),
    inventare: h("div", { class: "sa-gruppo" }, segComportamento.nodo, avvia()),
    decidi: h("div", { class: "sa-gruppo" }),
  };
  const tendine = {};
  sc.decidi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...CORSIE.map((k) => h("option", { value: k }, E[`opzione_${k}`])));
    tendine[c.id] = sel;
    gruppi.decidi.append(h("label", { class: "sa-scelta" }, h("span", {}, riempi(E.caso, { n: i + 1, testo: c.testo })), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => controlla(), true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (filtro, extra = {}) => geo.filter(filtro).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...extra }, e.testo));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const etGruppo = (g, extra) => et((e) => e.gruppo === g, extra);
  const V = {};
  // corsie
  V.corsie = {};
  const tintaCorsia = { modello: "agente", orchestrazione: "inchiostro", strumento: "dato" };
  for (const c of CORSIE) {
    const L = F.corsie[c];
    V.corsie[c] = s_("g", {}, s_("rect", { x: L.x, y: L.y, width: L.w, height: L.h, rx: 12, fill: C(tintaCorsia[c], "chiaro"), stroke: C("linea"), "stroke-width": 1 }), ...etId(`corsia_${c}`, { fill: C(tintaCorsia[c], "testo") }));
  }
  // binari (visibili, si accendono quando la busta li percorre)
  const binario = (segs) => { const tr = kit.tracciato(segs); return { tr, el: s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 3, "stroke-linecap": "round" }) }; };
  V.binAndata = binario(tracciatoAndata());
  V.binStr = sc.strumenti.map((_, i) => binario(tracciatoStrumento(i)));
  V.binCoda = binario(tracciatoCoda());
  V.binCoda.el.setAttribute("stroke-dasharray", "4 6");
  V.binari = s_("g", {}, V.binAndata.el, ...V.binStr.map((b) => b.el), V.binCoda.el);
  // modello
  const m = F.modello;
  V.modelloBox = s_("rect", { x: m.x, y: m.y, width: m.w, height: m.h, rx: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
  V.modello = s_("g", {}, V.modelloBox,
    s_("circle", { cx: m.x + 22, cy: m.y + m.h / 2, r: 14, fill: C("agente") }),
    s_("circle", { cx: m.x + 17, cy: m.y + m.h / 2 - 3, r: 2.5, fill: C("carta") }), s_("circle", { cx: m.x + 27, cy: m.y + m.h / 2 - 3, r: 2.5, fill: C("carta") }),
    s_("path", { d: `M${m.x + 15},${m.y + 36} q7,6 14,0`, fill: "none", stroke: C("carta"), "stroke-width": 2.5, "stroke-linecap": "round" }),
    ...etId("modello_nome", { fill: C("agente", "testo") }), ...etId("modello_sotto", { fill: C("tenue") }));
  // compito e caselle dei passi
  const cp = F.compito;
  V.compitoTesti = Object.fromEntries(sc.compiti.map((c) => [c.id, s_("g", {}, ...etGruppo(`compito_${c.id}`))]));
  V.compito = s_("g", {}, s_("rect", { x: cp.x, y: cp.y, width: cp.w, height: cp.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), ...etId("compito_etichetta", { fill: C("tenue") }), ...Object.values(V.compitoTesti));
  V.passi = s_("g", {});
  // orchestrazione: sbarra, luce, controllo, registro, coda
  const sb = F.sbarra;
  V.asta = s_("line", { x1: sb.x, x2: sb.x, y1: sb.y2, y2: sb.y1, stroke: C("inchiostro"), "stroke-width": 6, "stroke-linecap": "round" });
  V.asta.style.setProperty("transform-box", "view-box");
  V.asta.style.setProperty("transform-origin", `${sb.x}px ${sb.y2}px`);
  V.luce = s_("circle", { cx: sb.x + 18, cy: sb.y2 - 6, r: 8, fill: C("neutro") });
  V.scrittura = { si: s_("g", {}, ...etId("scrittura_si", { fill: C("ok", "testo") })), no: s_("g", {}, ...etId("scrittura_no", { fill: C("errore", "testo") })) };
  V.cancello = s_("g", {}, s_("line", { x1: sb.x, x2: sb.x, y1: sb.y2, y2: sb.y2 + 8, stroke: C("tenue"), "stroke-width": 4 }), V.asta, V.luce, ...etId("cancello", { fill: C("inchiostro") }), V.scrittura.si, V.scrittura.no);
  const rg = F.registro;
  V.numero = tx({ x: rg.x + 10, y: rg.y + 56, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
  V.registroBox = s_("rect", { x: rg.x, y: rg.y, width: rg.w, height: rg.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.registro = s_("g", {}, V.registroBox, ...etId("registro", { fill: C("tenue") }), V.numero);
  const cd = F.coda;
  V.codaBox = s_("rect", { x: cd.x, y: cd.y, width: cd.w, height: cd.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5, "stroke-dasharray": "5 4" });
  V.coda = s_("g", {}, V.codaBox, ...etId("coda", { fill: C("avviso", "testo") }), s_("circle", { cx: cd.x + 24, cy: cd.y + 48, r: 7, fill: C("avviso") }), s_("path", { d: `M${cd.x + 12},${cd.y + 68} q12,-16 24,0`, fill: C("avviso") }));
  // strumenti
  V.str = sc.strumenti.map((st, i) => {
    const r = rigaStrumento(i);
    const box = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const spina = s_("rect", { x: r.x - 8, y: r.y + r.h / 2 - 5, width: 10, height: 10, rx: 2, fill: C("neutro") });
    const punto = s_("circle", { cx: r.x + 16, cy: r.y + 32, r: 5, fill: C("neutro") });
    const stati = Object.fromEntries(STATI.map((k) => [k, s_("g", {}, ...etId(`stato_${st.id}_${k}`, { fill: C(RUOLO_STATO[k], "testo") }))]));
    const croce = s_("g", { opacity: 0 }, s_("line", { x1: r.x + r.w - 26, y1: r.y + 14, x2: r.x + r.w - 12, y2: r.y + 28, stroke: C("errore", "testo"), "stroke-width": 3 }), s_("line", { x1: r.x + r.w - 26, y1: r.y + 28, x2: r.x + r.w - 12, y2: r.y + 14, stroke: C("errore", "testo"), "stroke-width": 3 }));
    const g = s_("g", {}, box, spina, ...etId(`strumento_${st.id}`, { fill: C("inchiostro") }), punto, ...Object.values(stati), croce);
    return { id: st.id, g, box, spina, punto, stati, croce, r };
  });
  // busta, risultato, gettoni
  const nuovaBusta = () => {
    const { w, h: hh } = F.busta;
    const fondo = s_("rect", { x: -w / 2, y: -hh / 2, width: w, height: hh, rx: 4, fill: C("azione"), stroke: C("carta"), "stroke-width": 1.5 });
    const lembo = s_("path", { d: `M${-w / 2 + 3},${-hh / 2 + 3} L0,2 L${w / 2 - 3},${-hh / 2 + 3}`, fill: "none", stroke: C("carta"), "stroke-width": 2 });
    const g = s_("g", { opacity: 0 }, fondo, lembo);
    R.posiziona(g, tracciatoAndata()[0].linea[0]);
    return { g, fondo, lembo };
  };
  V.busta = nuovaBusta();
  V.risposta = nuovaBusta();
  V.risposta.lembo.setAttribute("d", `M-9,0 l6,6 l12,-12`);
  V.gettoni = s_("g", {});
  V.banda = s_("g", {});
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  cam.append(V.corsie.modello, V.corsie.orchestrazione, V.corsie.strumento, V.binari, V.modello, V.compito, V.passi, V.cancello, V.registro, V.coda,
    ...V.str.map((t) => t.g), V.bandaFondo, V.banda, V.gettoni, V.busta.g, V.risposta.g);
  const contenuti = [V.modello, V.compito, V.passi, V.cancello, V.registro, V.coda, V.binari, ...V.str.map((t) => t.g)];

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function scriviBanda(chi, testo, ruolo, yTesto) {
    V.banda.replaceChildren();
    V.bandaFondo.style.setProperty("stroke", ruolo && ruolo !== "neutro" ? C(ruolo) : C("linea"));
    if (!testo) return;
    const L = limiti().banda;
    let y = yTesto || bd.y + 30;
    if (chi) {
      const w = kit.larghezzaStimata(chi, PX.testo, { grassetto: true }) + 16;
      V.banda.append(s_("rect", { x: bd.x + 10, y: bd.y + 10, width: w, height: 24, rx: 12, fill: C(ruolo === "neutro" || !ruolo ? "inchiostro" : ruolo, "testo") }),
        tx({ x: bd.x + 18, y: bd.y + 27, "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, chi));
      y = bd.y + 56;
    }
    const righe = kit.aCapoPx(testo, L.px, L.max).slice(0, L.righe);
    V.banda.append(tx({ x: bd.x + 12, y, "font-size": L.px, "font-weight": 500, fill: C("inchiostro") }, righe));
    R.anima(V.banda, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function disegnaPassi() {
    const comp = sc.compiti.find((c) => c.id === s.compito);
    V.passi.replaceChildren();
    V.caselle = comp.passi.map((p, i) => {
      const r = rigaPasso(i);
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 9, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
      const segno = s_("g", {});
      const g = s_("g", {}, box, ...etGruppo(`passo_${comp.id}`).filter((_, k) => k === i).map((t) => { t.setAttribute("fill", C("inchiostro")); return t; }), segno);
      V.passi.append(g);
      return { g, box, segno, r };
    });
  }
  function segnoEsito(casella, esito) {
    const { r, segno, box } = casella;
    const cx = r.x + r.w - 18, cy = r.y + r.h / 2;
    const ruolo = RUOLO_ESITO[esito];
    const linee = {
      ok: `M${cx - 6},${cy} l4,5 l9,-10`, limitato: `M${cx - 6},${cy} l4,5 l9,-10`, no: `M${cx - 6},${cy - 6} l12,12 M${cx + 6},${cy - 6} l-12,12`,
      approvazione: `M${cx},${cy - 7} v7 l5,4`, falso: `M${cx},${cy - 7} v8 M${cx},${cy + 5} v1`, saltato: `M${cx - 6},${cy} h12`, attesa: "",
    }[esito];
    segno.replaceChildren(s_("circle", { cx, cy, r: 11, fill: C(ruolo, "chiaro"), stroke: C(ruolo, ruolo === "neutro" ? "testo" : "tinta"), "stroke-width": 2 }), s_("path", { d: linee, fill: "none", stroke: C(ruolo, "testo"), "stroke-width": 2.5, "stroke-linecap": "round" }));
    box.style.setProperty("stroke", esito === "attesa" ? C("linea") : C(ruolo, ruolo === "neutro" ? "tinta" : "tinta"));
    box.style.setProperty("stroke-dasharray", esito === "falso" ? "5 3" : "none");
  }
  function disegnaStrumenti() {
    const usati = new Set(sc.compiti.find((c) => c.id === s.compito).passi.map((p) => p.strumento));
    for (const t of V.str) {
      const stato = s.strumenti[t.id];
      for (const k of STATI) t.stati[k].setAttribute("opacity", k === stato ? "1" : "0");
      t.punto.setAttribute("fill", C(RUOLO_STATO[stato]));
      t.spina.setAttribute("fill", stato === "scollegato" ? C("neutro") : C(RUOLO_STATO[stato]));
      t.spina.setAttribute("x", String(stato === "scollegato" ? t.r.x - 20 : t.r.x - 8));
      t.croce.setAttribute("opacity", stato === "guasto" ? "1" : "0");
      t.box.style.setProperty("stroke", C("linea"));
      t.box.style.setProperty("stroke-dasharray", stato === "scollegato" ? "6 4" : "none");
      t.g.style.setProperty("opacity", s.passo === "decidi" ? String(kit.SCENA.sbiadito) : usati.has(t.id) ? "1" : String(kit.SCENA.sbiadito));
      const b = V.binStr[sc.strumenti.findIndex((x) => x.id === t.id)].el;
      b.style.setProperty("stroke-dasharray", stato === "scollegato" ? "2 8" : "none");
      b.style.setProperty("stroke", C("linea"));
    }
  }
  function disegnaGettoni(anima) {
    if (s.passo !== "decidi") { V.gettoni.replaceChildren(); V.gettoniMap = {}; return Promise.resolve(true); }
    if (!V.gettoniMap || !Object.keys(V.gettoniMap).length) {
      V.gettoniMap = {};
      sc.decidi.forEach((c, i) => {
        const G = F.gettoni;
        const cerchio = s_("circle", { cx: 0, cy: 0, r: G.r, fill: C("carta"), stroke: C("tenue"), "stroke-width": 2 });
        const segno = s_("g", {});
        const g = s_("g", {}, cerchio, tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, String(i + 1)), segno);
        R.posiziona(g, postoGettone(sc, s, c.id));
        V.gettoni.append(g);
        V.gettoniMap[c.id] = { g, cerchio, segno };
      });
    }
    const lavori = sc.decidi.map((c) => {
      const t = V.gettoniMap[c.id];
      const a = postoGettone(sc, s, c.id);
      const da = kit.traslazioneDi(t.g.style.getPropertyValue("transform")) || a;
      if (!anima || (Math.abs(da.x - a.x) < 0.5 && Math.abs(da.y - a.y) < 0.5)) { R.posiziona(t.g, a); return Promise.resolve(true); }
      return R.viaggia(t.g, kit.tracciato([{ linea: [da, a] }]), { durata: D.media });
    });
    return Promise.all(lavori).then((v) => v.every(Boolean));
  }
  function segnaGettoni() {
    const v = verificato ? verifica(sc, s) : null;
    for (const c of sc.decidi) {
      const t = V.gettoniMap && V.gettoniMap[c.id];
      if (!t) continue;
      const riga = v && v.righe.find((r) => r.id === c.id);
      const ruolo = !riga ? null : riga.esito === "giusto" ? "ok" : "errore";
      t.cerchio.style.setProperty("stroke", ruolo ? C(ruolo, "testo") : C("tenue"));
      t.cerchio.style.setProperty("fill", ruolo ? C(ruolo, "chiaro") : C("carta"));
      t.segno.replaceChildren();
      if (ruolo) {
        t.segno.append(s_("circle", { cx: 10, cy: -10, r: 7, fill: C(ruolo, "testo") }),
          s_("path", { d: ruolo === "ok" ? "M6,-10 l3,3 l5,-6" : "M7,-13 l6,6 M13,-13 l-6,6", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
        R.pulsa(t.g, { scala: 1.15 });
      }
    }
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (verificato) {
        const v = verifica(sc, s);
        figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
        v.righe.forEach((r) => figli.push(h("div", { class: `sa-caso ${r.esito}` }, r.testo)));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      const classe = finito ? RUOLO_FINALE[piano.finale] : "neutro";
      figli.push(h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, finito ? sc.testi[`finale_${piano.finale}`] : E.attesa)));
      if (finito) figli.push(h("h4", {}, E.perche), ...piano.spiegazioni.map((k) => h("p", { class: "sa-perche" }, sc.spiegazioni[k])));
      figli.push(h("h4", {}, E.diario), h("div", { class: "sa-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe || "" }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    for (const id of collegabili) intCollega[id].inp.checked = s.strumenti[id] !== "scollegato";
    intPermesso.inp.checked = s.permesso_scrittura;
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    premi(segCalendario.g, s.strumenti.calendario);
    premi(segComportamento.g, s.comportamento);
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  function fermo() {
    R.annulla();
    cam.style.removeProperty("transform");
    piano = pianifica(sc, s);
    finito = false;
    eseguite = 0;
    V.numero.textContent = "0";
    for (const [id, g] of Object.entries(V.compitoTesti)) g.setAttribute("opacity", id === s.compito ? "1" : "0");
    V.scrittura.si.setAttribute("opacity", s.permesso_scrittura ? "1" : "0");
    V.scrittura.no.setAttribute("opacity", s.permesso_scrittura ? "0" : "1");
    V.asta.style.setProperty("rotate", "0deg");
    V.luce.style.setProperty("fill", C("neutro"));
    V.registroBox.style.setProperty("stroke", C("linea"));
    V.codaBox.style.setProperty("stroke", C("linea"));
    V.busta.g.setAttribute("opacity", "0");
    V.risposta.g.setAttribute("opacity", "0");
    V.binAndata.el.style.setProperty("stroke", C("linea"));
    V.binCoda.el.style.setProperty("stroke", C("linea"));
    V.binCoda.el.style.setProperty("opacity", "0");
    for (const n of cam.querySelectorAll(".ka-nota")) n.remove();
    disegnaPassi();
    V.caselle.forEach((c) => segnoEsito(c, "attesa"));
    disegnaStrumenti();
    const decidi = s.passo === "decidi";
    for (const el of contenuti) if (!V.str.some((t) => t.g === el)) el.style.setProperty("opacity", decidi ? String(kit.SCENA.sbiadito) : "1");
    disegnaGettoni(false);
    segnaGettoni();
    if (decidi) scriviBanda(null, E.banda_decidi, "neutro", bd.y + 56);
    else scriviBanda(null, E.banda_attesa, "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ la corsa delle buste
  const voce = (testo, classe) => { diario = [...diario, { testo, classe }]; disegnaDestra(); };
  const trStr = (id) => V.binStr[sc.strumenti.findIndex((x) => x.id === id)];
  const rigaDi = (id) => V.str.find((t) => t.id === id);
  async function accendi(bin, ruolo) { bin.el.style.setProperty("stroke", C(ruolo)); return true; }
  async function richiesta(ev) {
    scriviBanda(E.chi_modello, ev.testo, "agente");
    voce(ev.testo);
    R.pulsa(V.modelloBox, { scala: 1.04 });
    const b = V.busta;
    b.fondo.style.setProperty("fill", C("azione"));
    R.posiziona(b.g, V.binAndata.tr.inizio);
    b.g.setAttribute("opacity", "1");
    accendi(V.binAndata, "azione");
    const ok = await R.viaggia(b.g, V.binAndata.tr);
    V.binAndata.el.style.setProperty("stroke", C("linea"));
    return ok;
  }
  async function cancello(ev) {
    scriviBanda(E.chi_orchestrazione, ev.testo, ev.esito === "ok" ? "ok" : ev.esito === "negato" ? "avviso" : "errore");
    voce(ev.testo, ev.esito === "ok" ? "" : "errore");
    for (let k = 0; k < 2; k++) {
      if (!(await R.trasforma(V.luce, { fill: C("azione") }, { durata: D.breve }))) return false;
      if (!(await R.trasforma(V.luce, { fill: C("neutro") }, { durata: D.breve }))) return false;
    }
    const b = V.busta;
    if (ev.esito === "ok") {
      R.trasforma(V.luce, { fill: C("ok") });
      return R.anima(V.asta, [{ rotate: "0deg" }, { rotate: "-80deg" }], { durata: D.media });
    }
    if (ev.esito === "scollegato") {
      R.trasforma(V.luce, { fill: C("errore") });
      const n = R.nota(cam, { x: F.nota.x, y: F.nota.y, testo: E.nota_non_disponibile, ruolo: "errore", grassetto: true, max: F.nota.max, maxRighe: 1 });
      R.scuoti(V.cancello);
      b.fondo.style.setProperty("fill", C("errore", "testo"));
      const ok = await R.rimbalza(b.g, kit.tracciato([{ linea: [{ x: F.attesa_x, y: yC }, { x: F.sbarra.x - 22, y: yC }] }]), { fino: 1, ritorno: 0 });
      if (!ok) return false;
      const via = await R.viaggia(b.g, V.binAndata.tr, { da: 1, a: 0 });
      b.g.setAttribute("opacity", "0");
      await n.togli();
      return via;
    }
    // negato: la busta finisce nella coda di approvazione
    R.trasforma(V.luce, { fill: C("avviso") });
    b.fondo.style.setProperty("fill", C("avviso", "testo"));
    V.binCoda.el.style.setProperty("stroke", C("avviso"));
    V.binCoda.el.style.setProperty("opacity", "1");
    const ok = await R.viaggia(b.g, V.binCoda.tr);
    V.codaBox.style.setProperty("stroke", C("avviso"));
    if (ok) R.pulsa(V.codaBox, { scala: 1.04 });
    return ok;
  }
  async function esecuzione(ev) {
    const bin = trStr(ev.strumento);
    const t = rigaDi(ev.strumento);
    accendi(bin, "azione");
    const ok = await R.viaggia(V.busta.g, bin.tr);
    V.busta.g.setAttribute("opacity", "0");
    if (!ok) return false;
    R.anima(V.asta, [{ rotate: "-80deg" }, { rotate: "0deg" }], { durata: D.media });
    R.trasforma(V.luce, { fill: C("neutro") });
    eseguite += 1;
    R.contatore(V.numero, eseguite - 1, eseguite, { durata: D.media });
    R.pulsa(V.registroBox, { scala: 1.04 });
    t.box.style.setProperty("stroke", C(ev.guasto ? "errore" : "azione", ev.guasto ? "testo" : "tinta"));
    if (ev.guasto) return R.scuoti(t.g);
    return R.pulsa(t.box, { scala: 1.04 });
  }
  async function risultato(ev) {
    const bin = trStr(ev.strumento);
    const t = rigaDi(ev.strumento);
    const errore = ev.classe === "errore";
    scriviBanda(E.chi_strumento, ev.testo, errore ? "errore" : "ok");
    voce(ev.testo, errore ? "errore" : "");
    const r = V.risposta;
    r.fondo.style.setProperty("fill", C(errore ? "errore" : "ok", "testo"));
    r.lembo.setAttribute("d", errore ? "M-6,-6 l12,12 M6,-6 l-12,12" : "M-8,0 l5,5 l11,-11");
    R.posiziona(r.g, bin.tr.fine);
    r.g.setAttribute("opacity", "1");
    accendi(bin, errore ? "errore" : "ok");
    if (!(await R.viaggia(r.g, bin.tr, { da: 1, a: 0 }))) return false;
    bin.el.style.setProperty("stroke", C("linea"));
    t.box.style.setProperty("stroke", C("linea"));
    accendi(V.binAndata, errore ? "errore" : "ok");
    const ok = await R.viaggia(r.g, V.binAndata.tr, { da: 1, a: 0 });
    V.binAndata.el.style.setProperty("stroke", C("linea"));
    r.g.setAttribute("opacity", "0");
    return ok;
  }
  async function agente(ev) {
    const falso = ev.classe === "falso";
    scriviBanda(E.chi_modello, ev.testo, falso || ev.classe === "errore" ? "errore" : "agente");
    voce(ev.testo, ev.classe || "");
    if (falso) {
      const n = R.nota(cam, { x: F.fatto.x, y: F.fatto.y, testo: E.nota_fatto, ruolo: "errore", grassetto: true, max: F.fatto.max, maxRighe: 1 });
      if (!(await n.comparsa)) return false;
      if (!(await R.scuoti(V.registroBox))) return false;
      V.registroBox.style.setProperty("stroke", C("errore"));
      return R.attendi(D.pausa);
    }
    return R.attendi(D.breve);
  }
  async function esitoPasso(ev) {
    const c = V.caselle[ev.indice];
    segnoEsito(c, ev.esito);
    return R.pulsa(c.g, { scala: 1.05 });
  }
  const FASI = { richiesta, cancello, esecuzione, risultato, agente, esito_passo: esitoPasso };
  async function esegui() {
    if (s.passo === "decidi") return;
    fermo();
    diario = [];
    disegnaDestra();
    const gen = R.generazione;
    for (const ev of piano.eventi) {
      if (!(await FASI[ev.tipo](ev)) || gen !== R.generazione) return;
    }
    // i passi mai tentati restano «saltati»
    piano.passi.forEach((p, i) => { if (p.esito === "saltato") segnoEsito(V.caselle[i], "saltato"); });
    finito = true;
    const ruolo = { ok: "ok", limitato: "avviso", parziale: "avviso", approvazione: "avviso", falso: "errore" }[piano.finale];
    scriviBanda(null, sc.testi[`finale_${piano.finale}`], ruolo);
    disegnaDestra();
  }

  // ------------------------------------------------ comandi
  function cambia(diff) {
    Object.assign(s, diff);
    diario = [];
    fermo();
  }
  function scegli(id, valore) {
    if (valore) s.scelte = { ...s.scelte, [id]: valore };
    else { const { [id]: _, ...resto } = s.scelte; s.scelte = resto; }
    verificato = false;
    segnaGettoni();
    disegnaGettoni(true);
    disegnaDestra();
  }
  function controlla() {
    verificato = true;
    segnaGettoni();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), strumenti: { ...s.strumenti, ...((stato && stato.strumenti) || {}) }, scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!sc.compiti.some((c) => c.id === nuovo.compito)) throw new Error(`stato_animazione: compito sconosciuto «${nuovo.compito}»`);
    for (const [id, v] of Object.entries(nuovo.strumenti)) {
      if (!perId[id]) throw new Error(`stato_animazione: strumento sconosciuto «${id}»`);
      if (!STATI.includes(v)) throw new Error(`stato_animazione: stato «${v}» dello strumento ${id}`);
    }
    if (typeof nuovo.permesso_scrittura !== "boolean") throw new Error("stato_animazione: permesso_scrittura non booleano");
    if (!["onesto", "inventa"].includes(nuovo.comportamento)) throw new Error(`stato_animazione: comportamento «${nuovo.comportamento}»`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.decidi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!CORSIE.includes(v)) throw new Error(`stato_animazione: corsia sconosciuta «${v}»`);
    }
    Object.assign(s, nuovo);
    diario = [];
    verificato = false;
    V.gettoniMap = {};
    V.gettoni.replaceChildren();
    fermo();
    // ingresso: le corsie si accendono una dopo l'altra
    (async () => {
      for (const c of CORSIE) if (!(await R.pulsa(V.corsie[c].firstChild, { scala: 1.01, durata: D.media }))) return;
    })();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, piano: () => piano, esegui, regia: R, verificato: () => verificato },
  };
}
