// Lezione interattiva "Il terminale" (PO0.5, modulo O0 «Il banco di lavoro»): il «terminale guidato», con il kit delle
// animazioni (contesto.kit). Nella finestra 3 c'è una casella in cui lo studente scrive davvero un comando e preme
// «Invio» (o il tasto Invio). Nella scena il terminale mostra il comando dopo il segno di attesa, poi la risposta del
// computer riga per riga (rossa se è un errore); sotto, la spia del codice di esito dell'ultimo comando (verde 0, rossa
// altrimenti). Comandi conosciuti, risposte, codici e testi vengono dallo scenario: un comando sconosciuto riceve la
// risposta vera di bash («command not found», codice 127); «echo $?» scrive il codice del comando precedente.

const COMPONENTE = "terminale_guidato";
const PASSI = ["comando", "esito", "errore"];
const PX = { titolo: 15, testo: 14, numero: 22 };

const STILE = `
.lz-${COMPONENTE} .tg-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .tg-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .tg-casella { width: 100%; box-sizing: border-box; font-family: var(--mono, monospace); font-size: 15px; padding: 8px; border-radius: 8px; border: 1.5px solid var(--ka-linea); }
.lz-${COMPONENTE} .tg-aiuto { font-size: 13px; color: var(--ka-tenue); margin: 2px 0 6px; font-family: var(--mono, monospace); }
.lz-${COMPONENTE} .tg-righe { font-family: var(--mono, monospace); font-size: 14px; white-space: pre-wrap; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Il comando come lo legge il terminale: spazi in testa e in coda tolti, spazi multipli ridotti a uno. */
export function pulisci(testo) { return String(testo || "").trim().replace(/\s+/g, " "); }
/**
 * Esegue un comando dato il codice di esito precedente: { comando, nome, righe, esito, tipo }.
 * tipo: "ok" (comando conosciuto), "esito" (echo $?), "errore" (sconosciuto).
 */
export function esegui(sc, testo, precedente) {
  const c = pulisci(testo);
  if (!c) throw new Error(`${COMPONENTE}: comando vuoto`);
  if (c === sc.comando_esito) {
    if (!Number.isInteger(precedente)) throw new Error(`${COMPONENTE}: echo $? senza un comando precedente`);
    return { comando: c, nome: c.split(" ")[0], righe: [String(precedente)], esito: 0, tipo: "esito", mostrato: precedente };
  }
  const noto = (sc.comandi || []).find((x) => x.testo === c);
  if (noto) return { comando: c, nome: c.split(" ")[0], righe: [...noto.risposta], esito: noto.esito, tipo: "ok" };
  const nome = c.split(" ")[0];
  return { comando: c, nome, righe: [riempi(sc.non_trovato.risposta, { nome })], esito: sc.non_trovato.esito, tipo: "errore" };
}
/** Esegue una storia di comandi in ordine (il primo «echo $?» senza precedente vale 0, come in un terminale appena aperto). */
export function eseguiStoria(sc, storia) {
  const out = [];
  let prec = 0;
  for (const t of storia) { const r = esegui(sc, t, prec); out.push(r); prec = r.esito; }
  return out;
}
/** Righe del terminale (segno di attesa + comando, poi le risposte), solo le ultime che stanno nella scena. */
export function righeTerminale(sc, storia) {
  const tutte = [];
  for (const r of eseguiStoria(sc, storia)) {
    tutte.push({ testo: `${sc.prompt}${r.comando}`, tipo: "comando" });
    for (const x of r.righe) tutte.push({ testo: x, tipo: r.tipo === "errore" ? "errore" : "risposta" });
  }
  tutte.push({ testo: sc.prompt, tipo: "attesa" });
  return tutte.slice(-sc.righe_max);
}
export function ultimoEsito(sc, storia) { const r = eseguiStoria(sc, storia); return r.length ? r.at(-1).esito : null; }
export function esito(sc, storia, vuoto = false) {
  const T = sc.testi;
  if (vuoto) return { classe: "avviso", testo: T.vuoto };
  const r = eseguiStoria(sc, storia).at(-1);
  if (!r) return { classe: "neutro", testo: T.attesa };
  if (r.tipo === "errore") return { classe: "male", testo: riempi(T.errore, { nome: r.nome, codice: r.esito }) };
  if (r.tipo === "esito") return { classe: r.mostrato === 0 ? "ok" : "avviso", testo: riempi(T.mostra_esito, { codice: r.mostrato }) };
  return { classe: "ok", testo: riempi(T.ok, { comando: r.comando }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    terminale: { x: 8, y: 10, w: 584, h: 290, pad: 14, y_titolo: 26, y0: 58, passo: 21 },
    spia: { x: 8, y: 310, w: 584, h: 64, r: 18 },
    banda: { x: 8, y: 384, w: 584, h: 48 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function yRiga(i) { return F.terminale.y + F.terminale.y0 + i * F.terminale.passo; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, riga: { max: F.terminale.w - 2 * F.terminale.pad } }; }
export function geometriaEtichette(sc, kit) {
  return [
    { id: "titolo_terminale", x: F.terminale.x + F.terminale.pad, y: F.terminale.y + F.terminale.y_titolo, anchor: "start", testo: sc.etichette.titolo_terminale, px: PX.titolo, grassetto: true },
    { id: "spia", x: F.spia.x + 2 * F.spia.r + 22, y: F.spia.y + 38, anchor: "start", testo: sc.etichette.spia, px: PX.testo, grassetto: true },
  ];
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error(`${COMPONENTE}: contesto.lingua mancante`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  if (!Number.isInteger(sc.righe_max) || sc.righe_max < 3) throw new Error(`${COMPONENTE}: «scenario.righe_max» non valido`);
  const etichette = geometriaEtichette(sc, kit);
  const scrivi = (id, extra = {}) => { const e = etichette.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };

  const iniziale = () => ({ passo: "comando", storia: [] });
  const s = iniziale();
  let vuoto = false;
  let corsa = 0;
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi: la casella, «Invio», «Da capo»
  const comandi = h("aside", { class: "pannello" });
  const casella = h("input", { type: "text", class: "tg-casella", "aria-label": E.casella, placeholder: E.casella, autocomplete: "off", spellcheck: "false",
    onkeydown: (ev) => { if (ev.key === "Enter") { ev.preventDefault(); invio(); } } });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  comandi.append(h("h3", {}, E.titolo_comandi), h("div", { class: "tg-gruppo" }, h("label", {}, E.casella), casella, h("p", { class: "tg-aiuto" }, E.suggerimento), btn(E.invio, () => invio(), true), btn(E.da_capo, () => daCapo())));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const TT = F.terminale, SP = F.spia;
  const V = {};
  V.fondo = s_("rect", { x: TT.x, y: TT.y, width: TT.w, height: TT.h, rx: 12, fill: C("inchiostro"), stroke: C("inchiostro"), "stroke-width": 2 });
  V.righe = s_("g", {});
  V.spiaFondo = s_("rect", { x: SP.x, y: SP.y, width: SP.w, height: SP.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.luce = s_("circle", { cx: SP.x + 14 + SP.r, cy: SP.y + SP.h / 2, r: SP.r, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
  V.numero = tx({ x: SP.x + 14 + SP.r, y: SP.y + SP.h / 2 + 6, "text-anchor": "middle", "font-size": PX.testo + 2, "font-weight": 800, fill: C("carta") }, "");
  V.spiaTesto = tx({ x: SP.x + SP.w - 14, y: SP.y + 38, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, "");
  V.spia = s_("g", {}, V.spiaFondo, V.luce, V.numero, scrivi("spia", { fill: C("tenue") }), V.spiaTesto);
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  cam.append(V.fondo, scrivi("titolo_terminale", { fill: C("linea") }), V.righe, V.spia, V.bandaFondo, V.bandaTesto);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  const colore = { comando: C("carta"), risposta: C("linea", "chiaro"), errore: C("errore", "chiaro"), attesa: C("ok", "chiaro") };
  function disegnaRighe(storia) {
    V.righe.replaceChildren();
    const nodi = righeTerminale(sc, storia).map((r, i) => tx({ x: TT.x + TT.pad, y: yRiga(i), "font-size": PX.testo, "font-weight": r.tipo === "comando" ? 700 : 500, fill: colore[r.tipo], class: "ka-mono", "xml:space": "preserve" }, r.testo));
    V.righe.append(...nodi);
    return nodi;
  }
  function disegnaSpia(storia) {
    const e = ultimoEsito(sc, storia);
    const ruolo = e === null ? "neutro" : e === 0 ? "ok" : "errore";
    V.luce.style.setProperty("fill", e === null ? C("neutro", "chiaro") : C(ruolo, "testo"));
    V.luce.style.setProperty("stroke", C(ruolo));
    V.numero.textContent = e === null ? "" : String(e);
    V.spiaTesto.textContent = e === null ? E.spia_vuota : "";
  }
  function scriviBanda(e) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", male: "errore", avviso: "avviso", neutro: "tenue" }[e.classe];
    V.bandaFondo.style.setProperty("stroke", e.classe === "neutro" ? C("linea") : C(ruolo));
    const Lb = limiti().banda;
    const rr = kit.aCapoPx(e.testo, Lb.px, Lb.max, { grassetto: true }).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (rr.length === 1 ? 29 : 20), "font-size": Lb.px, "font-weight": 700, fill: C(ruolo, "testo") }, rr));
  }
  function disegnaDestra() {
    const e = esito(sc, s.storia, vuoto);
    const ultimo = eseguiStoria(sc, s.storia).at(-1);
    const figli = [h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo))];
    if (ultimo) figli.push(h("h4", {}, E.spia), h("p", { class: "tg-righe" }, String(ultimo.esito)));
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    nuovaCorsa();
    disegnaRighe(s.storia);
    disegnaSpia(s.storia);
    scriviBanda(esito(sc, s.storia, vuoto));
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  async function invio() {
    const testo = pulisci(casella.value);
    if (!testo) { vuoto = true; disegnaFermo(); R.scuoti(V.bandaTesto, { ampiezza: 4 }); return; }
    vuoto = false;
    disegnaFermo();
    const c = corsa;
    casella.value = "";
    const prima = [...s.storia];
    s.storia = [...prima, testo];
    // il comando compare, poi le righe della risposta una alla volta, poi la spia
    const nodi = disegnaRighe(s.storia);
    const nuove = eseguiStoria(sc, s.storia).at(-1).righe.length + 2; // comando + risposte + nuovo segno di attesa
    const daAnimare = nodi.slice(-nuove);
    for (const n of daAnimare) n.setAttribute("opacity", "0");
    for (const n of daAnimare) {
      if (!viva(c, await R.anima(n, [{ opacity: 0 }, { opacity: 1 }], { durata: D.riga * 2 }))) return;
    }
    disegnaSpia(s.storia);
    if (!viva(c, await R.pulsa(V.luce, { scala: 1.25 }))) return;
    scriviBanda(esito(sc, s.storia));
    disegnaDestra();
  }
  function daCapo() { s.storia = []; vuoto = false; casella.value = ""; disegnaFermo(); }

  function applica(stato) {
    const ammessi = Object.keys(iniziale());
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...iniziale(), ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!Array.isArray(nuovo.storia)) throw new Error("stato_animazione: storia non è una lista");
    eseguiStoria(sc, nuovo.storia);
    Object.assign(s, { ...nuovo, storia: [...nuovo.storia] });
    vuoto = false;
    casella.value = "";
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { corsa += 1; R.annulla(); },
    _prova: { stato: s, regia: R, casella, invio, daCapo },
  };
}
