// Lezione interattiva P5.1 "La valigia" (context engineering), con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). A sinistra lo scaffale con gli oggetti in tre famiglie (guida, prove e dati,
// conversazione); a destra la valigia, cioe' la finestra di contesto: a «Avvia» ogni oggetto scelto parte come un
// gettone dallo scaffale, vola nella valigia e si allarga nel suo posto, il contatore «piena al» conta. Oltre la linea
// del 70% gli oggetti sbiadiscono (l'attenzione cala); oltre il bordo sporgono in rosso e il coperchio non si chiude
// (chiamata fallita). Poi un raggio legge la valigia dall'alto e compare la risposta all'Hotel Lago Blu con la sua
// qualita' che conta. Gli aiuti restringono i blocchi (lo storico diventa una capsula); al secondo turno il prompt
// engineering riscrive solo le istruzioni, il context engineering svuota e rifa' la valigia. Testi e numeri
// (illustrativi) dallo scenario; colori dal kit.

const COMPONENTE = "valigia_contesto";
const AIUTI = ["riassunto", "togli_vecchi", "strumenti_utili"];
const MODI = ["prompt", "contesto"];
const PX = { testo: 14, numero: 26 };
const ICONA_AGENTE = '<rect x="-7" y="-5" width="14" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="-2.5" cy="0" r="1.6" fill="currentColor"/><circle cx="2.5" cy="0" r="1.6" fill="currentColor"/><path d="M0,-5 v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
const SEGNO = { ok: "M-5,0 L-1.5,3.5 L5,-3.5", no: "M-4,-4 L4,4 M4,-4 L-4,4" };

export const VIEWBOX = { w: 600, h: 412 };
export const GEO = {
  titoli_y: 22,
  scaffale: { x: 8, w: 268, y0: 32, passo: 23, h: 20, x_nome: 22, x_misura: 270, x_spunta: 234 },
  valigia: { x: 336, w: 200, y: 64, scala: 2.1, margine: 8, x_righello: 544 },
  piena: { x: 300, y: 40 },
  coperchio: { h: 8 },
  bolla: { x: 46, y: 336, w: 400, h: 60 },
  agente: { cx: 24, cy: 366, r: 14 },
  qualita: { x: 458, y: 336, w: 134, h: 60 },
};

const STILE = `
.lz-${COMPONENTE} .vc-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .vc-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .vc-fumetto { padding: 8px 11px; border-radius: 12px; font-size: 14px; margin: 6px 0; }
.lz-${COMPONENTE} .vc-fumetto.cliente { background: var(--ka-fondo); border: 1px solid var(--ka-linea); }
.lz-${COMPONENTE} .vc-fumetto.agente { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .vc-fumetto.agente.medio { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .vc-fumetto.agente.male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .vc-chi { font-size: 13px; font-weight: 800; color: var(--ka-tenue); }
.lz-${COMPONENTE} .vc-difetti { margin: 4px 0 0; padding-left: 18px; font-size: 14px; color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .vc-misure { font-size: 14px; font-variant-numeric: tabular-nums; margin: 8px 0 0; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Numero con il separatore delle migliaia e la virgola decimale della lingua (dallo scenario). */
export function formatta(sc, v) {
  const [intero, dec] = String(v).split(".");
  const conPunti = intero.replace(/\B(?=(\d{3})+(?!\d))/g, sc.testi.sep_migliaia);
  return dec ? `${conPunti}${sc.testi.decimale}${dec}` : conPunti;
}
/** Comandi ammessi nella finestra 3: Avvia, un interruttore per oggetto, i tre aiuti, il modo del secondo turno. */
export function comandiAmmessi(sc) {
  return ["avvia", ...sc.oggetti.map((o) => `o_${o.id}`), ...AIUTI.map((a) => `aiuto_${a}`), "modo"];
}

/** Contenuto della valigia: oggetti in ordine di imballo con dimensione, inizio, sbiadito, sporgente. */
export function valigia(sc, s) {
  const rifatta = s.turno === 2 && s.modo === "contesto";
  const ids = rifatta ? sc.turno2.oggetti : s.oggetti;
  const aiuti = rifatta ? Object.fromEntries(AIUTI.map((a) => [a, true])) : Object.fromEntries(AIUTI.map((a) => [a, s[a]]));
  const blocchi = [];
  let inizio = 0;
  for (const id of sc.ordine_imballo) {
    if (!ids.includes(id)) continue;
    const o = sc.oggetti.find((x) => x.id === id);
    if (!o) throw new Error(`ordine_imballo: oggetto sconosciuto «${id}»`);
    const ridotto = Boolean(o.ridotto && aiuti[o.ridotto.chiave]);
    const dimensione = ridotto ? o.ridotto.dimensione : o.dimensione;
    const nome = ridotto ? o.ridotto.nome : s.turno === 2 && o.nome_turno2 ? o.nome_turno2 : o.nome;
    blocchi.push({ id, famiglia: o.famiglia, dimensione, ridotto, inizio, nome });
    inizio += dimensione;
  }
  const spazio = inizio;
  const rot = spazio > sc.soglia_rot;
  for (const b of blocchi) {
    b.sbiadito = rot && b.inizio >= sc.soglia_rot;
    b.sporge = b.inizio + b.dimensione > sc.capienza;
  }
  return { blocchi, spazio, rot, fallita: spazio > sc.capienza, rifatta, aiuti };
}

/** Valore obbligatorio: chiave mancante = errore chiaro (niente ripieghi). */
function serve(o, k, dove) {
  if (!o || !(k in o) || typeof o[k] !== "number") throw new Error(`${COMPONENTE}: manca il numero «${dove}.${k}» nello scenario`);
  return o[k];
}

/** Risposta dell'agente, qualita' (illustrativa, dallo scenario: qualita.punteggi/penalita), difetti, token, secondi, percentuale, obiettivo. */
export function calcola(sc, s) {
  const v = valigia(sc, s);
  const c = (id) => v.blocchi.some((b) => b.id === id && !b.sbiadito);
  const P = sc.parametri;
  const Q = sc.qualita;
  if (!Q) throw new Error(`${COMPONENTE}: manca «qualita» nello scenario`);
  const punti = (r) => serve(Q.punteggi, r, "qualita.punteggi");
  const difetti = [];
  let risposta;
  if (v.fallita) risposta = "fallita";
  else if (!c("domanda")) risposta = "senza_domanda";
  else if (s.turno === 1) {
    if (!c("listino")) { risposta = c("istruzioni") ? "non_so" : "inventato"; difetti.push(v.blocchi.some((b) => b.id === "listino") ? "listino_sbiadito" : "manca_listino"); }
    else if (!c("scheda")) { risposta = "senza_sconto"; difetti.push(v.blocchi.some((b) => b.id === "scheda") ? "scheda_sbiadita" : "manca_scheda"); }
    else risposta = "giusta";
  } else {
    // nel secondo turno serve il calendario (fra gli strumenti) e lo storico, dove il cliente ha detto quando e' libero
    const calendario = c("strumenti") && (!v.aiuti.strumenti_utili || v.rifatta);
    const storico = c("storico");
    if (calendario && storico) risposta = "demo_giusta";
    else if (calendario) { risposta = "demo_mattina"; difetti.push("manca_storico"); }
    else { risposta = "demo_inventata"; difetti.push("manca_calendario"); if (!storico) difetti.push("manca_storico"); }
  }
  let qualita = punti(risposta);
  if (!v.fallita && qualita >= serve(Q, "soglia_penalita", "qualita")) {
    const togli = (d) => { qualita -= serve(Q.penalita, d, "qualita.penalita"); difetti.push(d); };
    if (!c("istruzioni")) togli("manca_istruzioni");
    if (!c("esempi")) togli("mancano_esempi");
    if (v.rot && !difetti.includes("rot")) togli("rot");
    if (v.spazio > sc.soglia_rumore) togli("rumore");
  }
  qualita = Math.max(0, qualita);
  const token = v.spazio * P.token_per_unita;
  const secondi = Math.round((P.secondi_base + v.spazio * P.secondi_per_unita) * 10) / 10;
  const percento = Math.round((v.spazio / sc.capienza) * 100);
  const obiettivo = s.turno === 1 && qualita >= serve(sc.obiettivo, "qualita_min", "obiettivo") && percento <= sc.obiettivo.spazio_max;
  return { ...v, risposta, qualita, difetti, token, secondi, percento, obiettivo };
}
/** Ruolo di colore della qualita': verde da obiettivo.qualita_min, giallo da qualita.soglia_avviso, sotto rosso. */
export const ruoloQualita = (sc, q) => {
  const verde = serve(sc.obiettivo, "qualita_min", "obiettivo");
  const giallo = serve(sc.qualita, "soglia_avviso", "qualita");
  return q >= verde ? "ok" : q >= giallo ? "avviso" : "errore";
};
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo, prima di «Avvia»: valigia vuota, contatori a zero, nessuna risposta. */
export function quadroIniziale() {
  return { blocchi: [], percento: 0, qualita: null, risposta: null };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
/** Righe dello scaffale: intestazione di famiglia, poi i suoi oggetti. */
export function righeScaffale(sc) {
  const out = [];
  let i = 0;
  for (const f of Object.keys(sc.famiglie)) {
    out.push({ tipo: "famiglia", id: f, y: G.scaffale.y0 + i * G.scaffale.passo });
    i += 1;
    for (const o of sc.oggetti.filter((x) => x.famiglia === f)) {
      out.push({ tipo: "oggetto", id: o.id, y: G.scaffale.y0 + i * G.scaffale.passo });
      i += 1;
    }
  }
  return out;
}
export const yValigia = (unita) => G.valigia.y + unita * G.valigia.scala;
/** Riquadro di un blocco nella valigia. */
export function riquadroBlocco(b) {
  const V = G.valigia;
  return { x: V.x + V.margine, y: yValigia(b.inizio), w: V.w - 2 * V.margine, h: b.dimensione * V.scala };
}
export const ALTEZZA_ETICHETTA_BLOCCO = 17;
export function limiti() {
  const S = G.scaffale;
  return {
    nome: { max: S.x_spunta - 10 - S.x_nome, px: PX.testo },
    blocco: { max: G.valigia.w - 2 * G.valigia.margine - 16, px: PX.testo },
    bolla: { max: G.bolla.w - 24, righe: 2, px: PX.testo },
    piena: { max: VIEWBOX.w - 4 - G.piena.x, px: PX.testo },
    nota: { max: G.valigia.w - 8, righe: 2, px: PX.testo },
  };
}
/** Etichette fisse (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc) {
  const E = sc.etichette;
  const V = G.valigia;
  const out = [
    { id: "fuori", x: G.scaffale.x + 4, y: G.titoli_y, anchor: "start", testo: E.fuori, px: PX.testo, grassetto: true },
    { id: "valigia", x: G.piena.x, y: G.titoli_y, anchor: "start", testo: E.valigia, px: PX.testo, grassetto: true },
    { id: "r70", x: V.x_righello, y: yValigia(sc.soglia_rot) + 5, anchor: "start", testo: E.attenzione_70, px: PX.testo, grassetto: true },
    { id: "r100", x: V.x_righello, y: yValigia(sc.capienza) + 5, anchor: "start", testo: E.pieno_100, px: PX.testo, grassetto: true },
    { id: "qualita", x: G.qualita.x + 12, y: G.qualita.y + 20, anchor: "start", testo: E.qualita, px: PX.testo, grassetto: true },
  ];
  for (const r of righeScaffale(sc)) {
    if (r.tipo === "famiglia") out.push({ id: `fam_${r.id}`, x: G.scaffale.x + 4, y: r.y + 15, anchor: "start", testo: sc.famiglie[r.id].nome, px: PX.testo, grassetto: true });
    else {
      const o = sc.oggetti.find((x) => x.id === r.id);
      out.push({ id: `nome_${o.id}`, x: G.scaffale.x_nome, y: r.y + 15, anchor: "start", testo: o.nome, px: PX.testo, grassetto: false });
      out.push({ id: `misura_${o.id}`, x: G.scaffale.x_misura, y: r.y + 15, anchor: "end", testo: String(o.dimensione), px: PX.testo, grassetto: true });
    }
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Tracciato del gettone dallo scaffale al posto nella valigia (o ritorno). */
export function segmentiVolo(sc, id, b) {
  const r = righeScaffale(sc).find((x) => x.tipo === "oggetto" && x.id === id);
  const a = { x: G.scaffale.x + G.scaffale.w - 30, y: r.y + G.scaffale.h / 2 };
  const q = riquadroBlocco(b);
  const z = { x: q.x + q.w / 2, y: q.y + Math.max(4, q.h / 2) };
  return [{ cubica: [a, { x: a.x + 60, y: a.y }, { x: z.x - 90, y: z.y }, z] }];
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
  const TM = sc.tempi;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const AMMESSI = comandiAmmessi(sc);
  const ruoloFam = (f) => sc.famiglie[f].ruolo;

  const s = { oggetti: [], riassunto: false, togli_vecchi: false, strumenti_utili: false, modo: "contesto", turno: 1, obiettivo: false, comandi: ["avvia"] };
  let fase = "attesa"; // attesa | corsa | fatto
  let mostrato = null; // calcolo disegnato in scena (dopo una corsa)
  const blocchi = new Map(); // id -> elementi del blocco in valigia

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario vc-avvia", onclick: () => avvia() }, E.avvia);
  const interruttori = {};
  const titoloOggetti = h("h4", {}, E.oggetti);
  for (const o of sc.oggetti) {
    const input = h("input", { type: "checkbox", "aria-label": o.nome, onchange: (e) => metti(o.id, e.target.checked) });
    interruttori[o.id] = input;
    zona[`o_${o.id}`] = h("label", { class: "interruttore" }, h("span", {}, o.nome), input);
  }
  const titoloAiuti = h("h4", {}, E.aiuti);
  const inAiuti = {};
  for (const a of AIUTI) {
    const input = h("input", { type: "checkbox", "aria-label": E[`aiuto_${a}`], onchange: (e) => cambia({ [a]: e.target.checked }) });
    inAiuti[a] = input;
    zona[`aiuto_${a}`] = h("label", { class: "interruttore" }, h("span", {}, E[`aiuto_${a}`]), input);
  }
  const bottoniModo = MODI.map((m) => h("button", { type: "button", "aria-pressed": "false", onclick: () => cambia({ modo: m }) }, E[`modo_${m}`]));
  zona.modo = h("div", {}, h("h4", {}, E.modo), h("div", { class: "segmentato" }, ...bottoniModo));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, titoloOggetti, ...sc.oggetti.map((o) => zona[`o_${o.id}`]), titoloAiuti, ...AIUTI.map((a) => zona[`aiuto_${a}`]), zona.modo);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { chip: {} };
  const V_ = G.valigia;
  (function costruisci() {
    for (const e of geometriaEtichette(sc)) {
      if (e.id.startsWith("nome_") || e.id.startsWith("misura_") || e.id === "qualita") continue;
      const fam = e.id.startsWith("fam_") ? e.id.slice(4) : null;
      const colore = fam ? C(ruoloFam(fam), "testo") : e.id === "r70" ? C("avviso", "testo") : e.id === "r100" ? C("errore", "testo") : C("tenue");
      cam.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": 800, fill: colore }, e.testo));
    }
    // scaffale
    for (const r of righeScaffale(sc).filter((x) => x.tipo === "oggetto")) {
      const o = sc.oggetti.find((x) => x.id === r.id);
      const ruolo = ruoloFam(o.famiglia);
      const g = s_("g", {});
      const fondo = s_("rect", { x: G.scaffale.x, y: r.y, width: G.scaffale.w, height: G.scaffale.h, rx: 6, class: "ka-bordo-fuoco", fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
      const striscia = s_("rect", { x: G.scaffale.x, y: r.y, width: 6, height: G.scaffale.h, rx: 3, fill: C(ruolo) });
      const nome = tx({ x: G.scaffale.x_nome, y: r.y + 15, "font-size": PX.testo, fill: C("tenue") }, o.nome);
      const misura = tx({ x: G.scaffale.x_misura, y: r.y + 15, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, String(o.dimensione));
      const spunta = s_("path", { d: SEGNO.ok, transform: `translate(${G.scaffale.x_spunta},${r.y + 10})`, stroke: C(ruolo, "testo"), "stroke-width": 2.4, fill: "none", "stroke-linecap": "round", opacity: 0 });
      g.append(fondo, striscia, nome, misura, spunta);
      cam.append(g);
      V.chip[o.id] = { g, fondo, nome, misura, spunta, ruolo, y: r.y, cliccabile: false };
      R.cliccabile(g, o.nome, () => { if (s.comandi.includes(`o_${o.id}`)) metti(o.id, !s.oggetti.includes(o.id)); });
    }
    // valigia
    V.piena = tx({ x: G.piena.x, y: G.piena.y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    V.corpo = s_("rect", { x: V_.x, y: V_.y, width: V_.w, height: sc.capienza * V_.scala, rx: 8, fill: C("carta"), stroke: C("inchiostro"), "stroke-width": 2.5 });
    V.coperchio = s_("rect", { x: V_.x - 2, y: V_.y - G.coperchio.h - 2, width: V_.w + 4, height: G.coperchio.h, rx: 4, fill: C("neutro", "testo") });
    V.coperchio.style.setProperty("transform-box", "view-box");
    V.coperchio.style.setProperty("transform-origin", `${V_.x - 2}px ${V_.y - 2}px`);
    const yRot = yValigia(sc.soglia_rot);
    V.lineaRot = s_("line", { x1: V_.x, x2: V_.x + V_.w + 4, y1: yRot, y2: yRot, stroke: C("avviso"), "stroke-width": 2, "stroke-dasharray": "6 4" });
    const yFondo = yValigia(sc.capienza);
    V.ruote = s_("g", {}, ...[V_.x + 26, V_.x + V_.w - 26].map((x) => s_("circle", { cx: x, cy: yFondo + 7, r: 6, fill: C("neutro", "testo") })));
    V.blocchiG = s_("g", {});
    V.gettoni = s_("g", {});
    V.raggio = s_("rect", { x: V_.x + 4, y: V_.y, width: V_.w - 8, height: 4, rx: 2, fill: C("dato"), opacity: 0 });
    cam.append(V.piena, V.ruote, V.corpo, V.blocchiG, V.lineaRot, V.coperchio, V.raggio, V.gettoni);
    // risposta e qualita'
    const A = G.agente;
    const ic = s_("g", { transform: `translate(${A.cx},${A.cy + 1})`, color: C("carta") });
    ic.innerHTML = ICONA_AGENTE;
    V.agente = s_("g", {}, s_("circle", { cx: A.cx, cy: A.cy, r: A.r, fill: C("agente", "testo") }), ic);
    const B = G.bolla;
    V.bollaFondo = s_("rect", { x: B.x, y: B.y, width: B.w, height: B.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    V.bollaTesto = s_("g", {});
    const Q = G.qualita;
    V.qBox = s_("rect", { x: Q.x, y: Q.y, width: Q.w, height: Q.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    const eq = geometriaEtichette(sc).find((e) => e.id === "qualita");
    V.qNum = tx({ x: Q.x + 12, y: Q.y + 50, "font-size": PX.numero, "font-weight": 800, fill: C("tenue") }, "—");
    V.qSegno = s_("g", { transform: `translate(${Q.x + Q.w - 24},${Q.y + 40})`, opacity: 0 });
    cam.append(V.agente, V.bollaFondo, V.bollaTesto, V.qBox, tx({ x: eq.x, y: eq.y, "font-size": eq.px, "font-weight": 800, fill: C("tenue") }, eq.testo), V.qNum, V.qSegno);
    V.note = s_("g", {});
    cam.append(V.note);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const testoToken = (n) => riempi(T.token, { n: formatta(sc, n) });
  const testoPiena = (p, tok) => riempi(T.piena, { p, token: testoToken(tok) });
  const testoRisposta = (k) => T[`r_${k}`];
  function scriviBolla(calc) {
    V.bollaTesto.replaceChildren();
    V.bollaFondo.setAttribute("stroke", C("linea"));
    if (!calc) return;
    const righe = kit.aCapoPx(T[`b_${calc.risposta}`], PX.testo, G.bolla.w - 24);
    if (righe.length > 2) throw new Error(`bolla «${calc.risposta}» oltre 2 righe`);
    const y0 = G.bolla.y + (righe.length === 1 ? 35 : 26);
    V.bollaTesto.append(tx({ x: G.bolla.x + 12, y: y0, "font-size": PX.testo, "font-weight": 600, fill: C(ruoloQualita(sc, calc.qualita), "testo") }, righe));
    V.bollaFondo.setAttribute("stroke", C(ruoloQualita(sc, calc.qualita)));
  }
  function scriviQualita(calc, valore) {
    const ruolo = calc ? ruoloQualita(sc, calc.qualita) : "neutro";
    V.qNum.textContent = calc ? String(valore ?? calc.qualita) : "—";
    V.qNum.setAttribute("fill", calc ? C(ruolo, "testo") : C("tenue"));
    V.qBox.setAttribute("stroke", calc ? C(ruolo) : C("linea"));
    V.qSegno.replaceChildren();
    V.qSegno.setAttribute("opacity", "0");
    if (calc && s.obiettivo) {
      const r = calc.obiettivo ? "ok" : "errore";
      V.qSegno.append(s_("circle", { r: 12, fill: C(r, "testo") }), s_("path", { d: SEGNO[calc.obiettivo ? "ok" : "no"], stroke: C("carta"), "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" }));
      V.qSegno.setAttribute("opacity", "1");
    }
  }
  function statoChip(id, stato) {
    const c = V.chip[id];
    const dentro = stato === "dentro", scelto = stato === "scelto";
    c.fondo.setAttribute("fill", dentro ? C(c.ruolo, "chiaro") : C("carta"));
    c.fondo.setAttribute("stroke", dentro || scelto ? C(c.ruolo) : C("linea"));
    c.fondo.setAttribute("stroke-width", dentro || scelto ? "2" : "1.5");
    c.nome.setAttribute("fill", dentro || scelto ? C("inchiostro") : C("tenue"));
    c.nome.setAttribute("font-weight", dentro ? "700" : "500");
    c.spunta.setAttribute("opacity", dentro ? "1" : "0");
    c.g.style.setProperty("opacity", "1");
    c.fondo.setAttribute("stroke-dasharray", "none");
  }
  /** Sullo scaffale l'oggetto sbiadito in valigia sbiadisce anche lui; quello che sporge diventa rosso. */
  function chipComeBlocco(b) {
    const c = V.chip[b.id];
    c.g.style.setProperty("opacity", b.sbiadito ? String(kit.SCENA.sbiadito + 0.2) : "1");
    c.fondo.setAttribute("stroke-dasharray", b.sbiadito || b.sporge ? "5 3" : "none");
    if (b.sporge) { c.fondo.setAttribute("stroke", C("errore")); c.fondo.setAttribute("fill", C("errore", "chiaro")); }
  }
  function nomeChip(calc) {
    // lo scaffale mostra la forma ridotta quando un aiuto e' acceso (capsula riassunto, solo l'ultimo ordine...)
    const v = calc || valigia(sc, s);
    for (const o of sc.oggetti) {
      const ridotto = Boolean(o.ridotto && v.aiuti[o.ridotto.chiave]);
      const nome = ridotto ? o.ridotto.nome : s.turno === 2 && o.nome_turno2 ? o.nome_turno2 : o.nome;
      const c = V.chip[o.id];
      if (c.nome.textContent !== nome) c.nome.textContent = nome;
      c.misura.textContent = String(ridotto ? o.ridotto.dimensione : o.dimensione);
    }
  }
  function creaBlocco(b) {
    const q = riquadroBlocco(b);
    const ruolo = ruoloFam(b.famiglia);
    const g = s_("g", {});
    const corpo = s_("g", {});
    const rect = s_("rect", { x: 0, y: 0, width: q.w, height: Math.max(2, q.h - 1), rx: Math.min(5, q.h / 2), fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 });
    const et = tx({ x: 8, y: q.h / 2 + 5, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, b.nome);
    et.style.setProperty("opacity", q.h >= ALTEZZA_ETICHETTA_BLOCCO ? "1" : "0");
    corpo.append(rect, et);
    corpo.style.setProperty("transform-box", "fill-box");
    corpo.style.setProperty("transform-origin", "50% 0%");
    g.append(corpo);
    R.posiziona(g, { x: q.x, y: q.y });
    V.blocchiG.append(g);
    const el = { g, corpo, rect, et, b, q };
    blocchi.set(b.id, el);
    return el;
  }
  function aspettoBlocco(el, b) {
    const ruolo = b.sporge ? "errore" : ruoloFam(b.famiglia);
    el.rect.setAttribute("fill", C(ruolo, "chiaro"));
    el.rect.setAttribute("stroke", C(ruolo === "errore" ? "errore" : ruolo));
    el.rect.setAttribute("stroke-dasharray", b.sbiadito || b.sporge ? "5 3" : "none");
    el.et.setAttribute("fill", C(ruolo, "testo"));
    el.g.style.setProperty("opacity", b.sbiadito ? String(kit.SCENA.sbiadito) : "1");
  }
  function dimensionaBlocco(el, b) {
    const q = riquadroBlocco(b);
    el.rect.setAttribute("height", String(Math.max(2, q.h - 1)));
    el.rect.setAttribute("rx", String(Math.min(5, q.h / 2)));
    el.et.setAttribute("y", String(q.h / 2 + 5));
    el.et.textContent = b.nome;
    el.et.style.setProperty("opacity", q.h >= ALTEZZA_ETICHETTA_BLOCCO ? "1" : "0");
    el.corpo.style.setProperty("transform", "scaleY(1)");
    R.posiziona(el.g, { x: q.x, y: q.y });
    el.b = b; el.q = q;
  }
  function coperchio(fallita) {
    V.coperchio.style.setProperty("transform", fallita ? "rotate(-2deg)" : "rotate(0deg)");
    V.coperchio.setAttribute("fill", fallita ? C("errore", "testo") : C("neutro", "testo"));
  }
  /** Scena ferma: con calc disegna la valigia piena (stato dopo una corsa), senza calc la valigia vuota. */
  function disegnaStatico(calc) {
    V.blocchiG.replaceChildren(); V.gettoni.replaceChildren(); V.note.replaceChildren();
    blocchi.clear();
    nomeChip(calc);
    const dentro = new Set(calc ? calc.blocchi.map((b) => b.id) : []);
    const scelti = new Set(valigia(sc, s).blocchi.map((b) => b.id));
    for (const o of sc.oggetti) statoChip(o.id, dentro.has(o.id) ? "dentro" : scelti.has(o.id) ? "scelto" : "fuori");
    if (calc) for (const b of calc.blocchi) { aspettoBlocco(creaBlocco(b), b); chipComeBlocco(b); }
    V.piena.textContent = testoPiena(calc ? calc.percento : 0, calc ? calc.token : 0);
    coperchio(Boolean(calc && calc.fallita));
    V.raggio.setAttribute("opacity", "0");
    scriviBolla(calc);
    scriviQualita(calc);
    mostrato = calc;
  }
  function aggiornaComandi() {
    const vis = new Set(s.comandi);
    for (const k of AMMESSI) zona[k].classList.toggle("nascosto", !vis.has(k));
    titoloOggetti.classList.toggle("nascosto", !sc.oggetti.some((o) => vis.has(`o_${o.id}`)));
    titoloAiuti.classList.toggle("nascosto", !AIUTI.some((a) => vis.has(`aiuto_${a}`)));
    for (const o of sc.oggetti) interruttori[o.id].checked = s.oggetti.includes(o.id);
    for (const a of AIUTI) inAiuti[a].checked = s[a];
    bottoniModo.forEach((b, i) => b.setAttribute("aria-pressed", String(MODI[i] === s.modo)));
    for (const o of sc.oggetti) V.chip[o.id].g.style.setProperty("cursor", vis.has(`o_${o.id}`) ? "pointer" : "default");
  }
  function disegnaDestra() {
    const calc = calcola(sc, s);
    const figli = [h("h3", {}, E.titolo_scheda)];
    if (fase !== "fatto") figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, fase === "corsa" ? T.in_corso : T.in_attesa)));
    else {
      const ruolo = ruoloQualita(sc, calc.qualita);
      figli.push(h("div", { class: `esito-scheda ${ruolo === "errore" ? "male" : ruolo}`, "aria-live": "polite" }, h("div", {}, riempi(T.esito_qualita, { q: calc.qualita }))));
      if (s.obiettivo) figli.push(h("div", { class: `esito-scheda ${calc.obiettivo ? "ok" : "avviso"}` }, h("div", {}, calc.obiettivo ? T.obiettivo_ok : riempi(T.obiettivo_no, { q: calc.qualita, p: calc.percento, qmin: sc.obiettivo.qualita_min, pmax: sc.obiettivo.spazio_max }))));
      const domanda = s.turno === 2 ? T.domanda_2 : T.domanda_1;
      figli.push(h("div", { class: "vc-chi" }, E.cliente), h("div", { class: "vc-fumetto cliente" }, domanda));
      figli.push(h("div", { class: "vc-chi" }, E.agente), h("div", { class: `vc-fumetto agente ${ruolo === "ok" ? "" : ruolo === "avviso" ? "medio" : "male"}` }, testoRisposta(calc.risposta)));
      figli.push(h("h4", {}, T.difetti_titolo));
      figli.push(calc.difetti.length ? h("ul", { class: "vc-difetti" }, ...calc.difetti.map((d) => h("li", {}, T[`d_${d}`]))) : h("p", { class: "vc-nota" }, T.nessun_difetto));
      figli.push(h("p", { class: "vc-misure" }, riempi(T.misure, { p: calc.percento, token: testoToken(calc.token), secondi: riempi(T.secondi, { n: formatta(sc, calc.secondi) }) })));
      if (s.turno === 2) figli.push(h("p", { class: "vc-nota" }, s.modo === "prompt" ? T.nota_prompt : T.nota_contesto));
    }
    if (s.obiettivo && fase !== "fatto") figli.push(h("p", { class: "vc-nota" }, riempi(T.obiettivo_invito, { q: sc.obiettivo.qualita_min, p: sc.obiettivo.spazio_max })));
    figli.push(h("p", { class: "vc-nota" }, T.nota_illustrativi));
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ animazioni
  async function voloDentro(b, insieme) {
    const ruolo = ruoloFam(b.famiglia);
    const gettone = s_("rect", { x: -18, y: -6, width: 36, height: 12, rx: 6, fill: C(ruolo), stroke: C("carta"), "stroke-width": 1.5 });
    V.gettoni.append(gettone);
    const tr = kit.tracciato(segmentiVolo(sc, b.id, b));
    R.posiziona(gettone, tr.inizio);
    if (!(await R.viaggia(gettone, tr, { durata: TM.ms_volo }))) return false;
    gettone.remove();
    const el = creaBlocco(b);
    aspettoBlocco(el, { ...b, sbiadito: false, sporge: false });
    statoChip(b.id, "dentro");
    const cresce = R.anima(el.corpo, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { durata: TM.ms_cresce, curva: kit.CURVE.rimbalzo });
    if (!(await Promise.all([cresce, insieme ? insieme() : true])).every(Boolean)) return false;
    if (b.sbiadito || b.sporge) { aspettoBlocco(el, b); chipComeBlocco(b); if (b.sporge) R.scuoti(el.g, { ampiezza: 4 }); }
    return true;
  }
  async function voloFuori(el) {
    const b = el.b;
    if (!(await R.anima(el.corpo, [{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], { durata: TM.ms_cresce, curva: kit.CURVE.esce }))) return false;
    el.g.remove();
    blocchi.delete(b.id);
    const gettone = s_("rect", { x: -18, y: -6, width: 36, height: 12, rx: 6, fill: C(ruoloFam(b.famiglia)), stroke: C("carta"), "stroke-width": 1.5 });
    V.gettoni.append(gettone);
    const tr = kit.tracciato(segmentiVolo(sc, b.id, b));
    R.posiziona(gettone, tr.fine);
    const ok = await R.viaggia(gettone, tr, { da: 1, a: 0, durata: TM.ms_volo });
    gettone.remove();
    return ok;
  }
  async function chiudiELeggi(calc, qDa) {
    if (calc.fallita) {
      coperchio(true);
      const ok = await R.anima(V.coperchio, [{ transform: "rotate(0deg)" }, { transform: "rotate(-2deg)" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
      if (!ok) return false;
      R.scuoti(V.corpo);
      const n = R.nota(V.note, { x: V_.x + V_.w / 2, y: V_.y + 96, testo: E.non_chiude, ancora: "middle", ruolo: "errore", grassetto: true, max: limiti().nota.max, maxRighe: 2 });
      await n.comparsa;
    } else {
      coperchio(false);
      if (!(await R.anima(V.coperchio, [{ transform: V.coperchio.style.transform || "rotate(0deg)" }, { transform: "rotate(0deg)" }], { durata: D.breve }))) return false;
      // il raggio del modello legge la valigia dall'alto: dove gli oggetti sono sbiaditi passa piu' tenue
      const fine = yValigia(calc.spazio);
      V.raggio.setAttribute("opacity", "1");
      const ok = await R.anima(V.raggio, [{ transform: "translate(0px, 0px)", opacity: 1 }, { transform: `translate(0px, ${Math.max(0, fine - V_.y - 4)}px)`, opacity: calc.rot ? 0.35 : 1 }], { durata: TM.ms_lettura, curva: kit.CURVE.lineare });
      V.raggio.setAttribute("opacity", "0");
      if (!ok) return false;
    }
    scriviBolla(calc);
    const comparsa = R.anima(V.bollaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
    scriviQualita(calc, qDa ?? 0);
    const conta = R.contatore(V.qNum, qDa ?? 0, calc.qualita, { durata: D.lunga });
    const ok = (await Promise.all([comparsa, conta])).every(Boolean);
    scriviQualita(calc);
    if (ok && s.obiettivo) R.pulsa(V.qSegno, { scala: 1.2 });
    return ok;
  }
  async function riscritte() {
    const el = blocchi.get("istruzioni");
    if (!el) return true;
    const n = R.nota(V.note, { x: V_.x + V_.w / 2, y: el.q.y + 36, testo: T.nota_riscritte, ancora: "middle", ruolo: "azione", grassetto: true, max: limiti().nota.max, maxRighe: 2 });
    await Promise.all([n.comparsa, R.pulsa(el.g, { scala: 1.06 })]);
    return R.attendi(D.pausa);
  }
  async function avvia() {
    R.annulla();
    fase = "corsa";
    disegnaStatico(null);
    aggiornaComandi();
    disegnaDestra();
    const calc = calcola(sc, s);
    let tokenFatti = 0;
    for (const b of calc.blocchi) {
      const da = tokenFatti;
      tokenFatti += b.dimensione;
      const ok = await voloDentro(b, () => R.contatore(V.piena, da, tokenFatti, { durata: TM.ms_cresce, formatta: (u) => testoPiena(Math.round((u / sc.capienza) * 100), u * sc.parametri.token_per_unita) }));
      if (!ok) return false;
      if (!(await R.attendi(TM.ms_pausa))) return false;
    }
    V.piena.textContent = testoPiena(calc.percento, calc.token);
    if (s.turno === 2 && s.modo === "prompt" && !(await riscritte())) return false;
    if (!(await chiudiELeggi(calc, 0))) return false;
    mostrato = calc;
    fase = "fatto";
    disegnaDestra();
    return true;
  }
  /** Da una valigia gia' disegnata a quella nuova: escono i tolti, gli altri scorrono e si restringono, entrano i nuovi. */
  async function transizione(prima, dopo) {
    V.note.replaceChildren();
    const ids = new Set(dopo.blocchi.map((b) => b.id));
    const tolti = [...blocchi.values()].filter((el) => !ids.has(el.b.id));
    for (const el of tolti) statoChip(el.b.id, "fuori");
    if (!(await Promise.all(tolti.map((el) => voloFuori(el)))).every(Boolean)) return false;
    nomeChip(dopo);
    const mosse = [];
    for (const b of dopo.blocchi) {
      const el = blocchi.get(b.id);
      if (!el) continue;
      const q = riquadroBlocco(b);
      const rapporto = q.h / el.q.h;
      aspettoBlocco(el, { ...b, sbiadito: false, sporge: false });
      mosse.push(Promise.all([
        R.anima(el.g, [{ transform: `translate(${el.q.x}px, ${el.q.y}px)` }, { transform: `translate(${q.x}px, ${q.y}px)` }], { durata: D.media, curva: kit.CURVE.muove }),
        Math.abs(rapporto - 1) > 0.01 ? R.anima(el.corpo, [{ transform: "scaleY(1)" }, { transform: `scaleY(${rapporto})` }], { durata: D.media, curva: kit.CURVE.muove }) : Promise.resolve(true),
      ]).then((v) => { dimensionaBlocco(el, b); return v.every(Boolean); }));
    }
    const contaPiena = R.contatore(V.piena, prima.spazio, dopo.spazio, { durata: D.media, formatta: (u) => testoPiena(Math.round((u / sc.capienza) * 100), u * sc.parametri.token_per_unita) });
    if (!(await Promise.all([...mosse, contaPiena])).every(Boolean)) return false;
    for (const b of dopo.blocchi) if (!blocchi.has(b.id) && !(await voloDentro(b))) return false;
    for (const b of dopo.blocchi) { aspettoBlocco(blocchi.get(b.id), b); chipComeBlocco(b); }
    V.piena.textContent = testoPiena(dopo.percento, dopo.token);
    if (s.turno === 2 && s.modo === "prompt" && !(await riscritte())) return false;
    if (!(await chiudiELeggi(dopo, prima.qualita))) return false;
    mostrato = dopo;
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function metti(id, si) {
    const oggetti = s.oggetti.filter((x) => x !== id);
    if (si) oggetti.push(id);
    return cambia({ oggetti });
  }
  function cambia(diff) {
    R.annulla();
    const prima = mostrato;
    Object.assign(s, diff);
    aggiornaComandi();
    if (fase !== "fatto" || !prima) return avvia();
    disegnaStatico(prima);
    const dopo = calcola(sc, s);
    fase = "corsa";
    disegnaDestra();
    return transizione(prima, dopo).then((ok) => { if (ok) { fase = "fatto"; disegnaDestra(); } return ok; });
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!Array.isArray(nuovo.oggetti) || nuovo.oggetti.some((id) => !sc.oggetti.some((o) => o.id === id))) throw new Error("stato_animazione: oggetti non validi");
    for (const a of [...AIUTI, "obiettivo"]) if (typeof nuovo[a] !== "boolean") throw new Error(`stato_animazione: ${a} deve essere booleano`);
    if (!MODI.includes(nuovo.modo)) throw new Error(`stato_animazione: modo sconosciuto «${nuovo.modo}»`);
    if (![1, 2].includes(nuovo.turno)) throw new Error(`stato_animazione: turno non valido «${nuovo.turno}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !AMMESSI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo, { oggetti: [...nuovo.oggetti], comandi: [...nuovo.comandi] });
    fase = "attesa";
    disegnaStatico(null);
    aggiornaComandi();
    disegnaDestra();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, calcola: () => calcola(sc, s), regia: R, avvia, cambia },
  };
}
