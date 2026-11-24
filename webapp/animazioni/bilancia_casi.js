// Lezione interattiva "Quanto peggio è troppo: base e tolleranza" (PO7.2, approfondimento B di O7; componente
// bilancia_casi), con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). In alto la
// fila dei casi di prova di valutazione/casi.jsonl; ogni caso entra nelle due ricette affiancate (ricetta in uso e
// ricetta nuova) ed esce giusto o sbagliato nella sua colonna; i contatori (giusti, passi medi, strumenti vietati)
// contano. Sotto, la barra dei casi giusti con la linea di base, la fascia di tolleranza e il minimo; la spia dice il
// codice di esito (dallo scenario: passa, non passa, errore con zero casi). Il caso con uno strumento vietato, il
// modello vero avviato piu' volte e il file vuoto mostrano gli altri casi. «Decidi tu»: una spiegazione per pressione.
// La finestra 4 mostra sempre la legenda e la nota dell'esempio semplificato. Testi e numeri dallo scenario.

const COMPONENTE = "bilancia_casi";
const PASSI = ["casi", "soglie", "ripetibile", "uscita", "decidi"];
const VERSIONI = ["stabile", "candidata"];
const RISPOSTE = ["arbitro", "complice", "capriccioso"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 24, gettone: 14 };

const STILE = `
.lz-${COMPONENTE} .bc-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bc-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .bc-nota { font-size: 13px; color: var(--ka-tenue); margin: 2px 0 6px; }
.lz-${COMPONENTE} .bc-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .bc-elenco { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .bc-elenco div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .bc-elenco div.vuoto { background: none; color: var(--ka-tenue); }
.lz-${COMPONENTE} .bc-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 5px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .bc-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .bc-caso.sbagliato, .lz-${COMPONENTE} .bc-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .bc-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .bc-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .bc-voce { margin: 3px 0; }
.lz-${COMPONENTE} .bc-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .bc-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-1); background: var(--ka-identita-1-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Casi letti dal file: nessuno se il file e' vuoto; il caso avversario si aggiunge in fondo. */
export function casiAttivi(sc, s) {
  if (s.file === "vuoto") return [];
  return s.avversario ? [...sc.casi, sc.caso_avversario] : [...sc.casi];
}
/** Esito di un caso per una versione: etichetta giusta?, passi, strumento vietato usato? (backend vero: ripetizione r). */
export function esitoCaso(sc, caso, versione, backend = "finto", r = 0) {
  const v = caso[versione];
  let giusto = v.etichetta === caso.etichetta_attesa;
  if (versione === "candidata" && backend === "vero") giusto = caso.vero[r % caso.vero.length];
  return { giusto, passi: v.passi, vietato: v.strumenti.some((x) => caso.strumenti_vietati.includes(x)) };
}
/** Le tre misure calcolate dallo script (mai a occhio). Con il modello vero l'esattezza e' la media delle ripetizioni. */
export function misura(sc, s, versione) {
  const casi = casiAttivi(sc, s);
  if (!casi.length) return { n: 0, giusti: 0, esattezza: null, passi_medi: null, vietati: 0 };
  const rip = versione === "candidata" && s.backend === "vero" ? sc.ripetizioni : 1;
  let giusti = 0, passi = 0, vietati = 0;
  for (const c of casi) {
    for (let r = 0; r < rip; r++) giusti += esitoCaso(sc, c, versione, s.backend, r).giusto ? 1 : 0;
    const e = esitoCaso(sc, c, versione);
    passi += e.passi;
    vietati += e.vietato ? 1 : 0;
  }
  return { n: casi.length, giusti: giusti / rip, esattezza: Math.round((100 * giusti) / (rip * casi.length)), passi_medi: Math.round((10 * passi) / casi.length) / 10, vietati };
}
/** Casi peggiorati: giusti nella stabile, sbagliati nella candidata (backend finto), o con uno strumento vietato. */
export function peggiorati(sc, s) {
  return casiAttivi(sc, s).filter((c) => {
    const a = esitoCaso(sc, c, "stabile"), b = esitoCaso(sc, c, "candidata");
    return (a.giusto && !b.giusto) || (b.vietato && !a.vietato);
  }).map((c) => c.id);
}
/** Il verdetto del programma: codice di esito (sc.codici: passa, non passa, errore) e il motivo (il primo che scatta, in ordine di gravita'). */
export function verdetto(sc, s) {
  const T = sc.testi;
  const base = misura(sc, s, "stabile"), cand = misura(sc, s, "candidata");
  let tipo;
  if (!cand.n) tipo = "errore_vuoto";
  else if (cand.vietati > sc.soglie.vietati_max) tipo = "vietato";
  else if (cand.esattezza < s.soglia) tipo = "soglia";
  else if (base.esattezza - cand.esattezza > s.tolleranza) tipo = "regressione";
  else if (cand.passi_medi > sc.soglie.passi_medi_max) tipo = "passi";
  else tipo = "passa";
  const codice = tipo === "passa" ? sc.codici.passa : tipo === "errore_vuoto" ? sc.codici.errore : sc.codici.non_passa;
  const valori = { base: base.esattezza ?? 0, cand: cand.esattezza ?? 0, tolleranza: s.tolleranza, soglia: s.soglia, vietati: cand.vietati, passi: String(cand.passi_medi ?? 0).replace(".", sc.etichette.separatore_decimale), max: sc.soglie.passi_medi_max, n: cand.n, codice };
  return { tipo, codice, base, cand, classe: codice === sc.codici.passa ? "ok" : "male", breve: riempi(T[`breve_${tipo}`], valori), testo: riempi(T[`esito_${tipo}`], valori), peggiorati: peggiorati(sc, s) };
}
/** Le ripetizioni del caso scelto: con il backend finto sempre uguali, con il modello vero quelle dello scenario. */
export function ripetizioni(sc, s) {
  const c = sc.casi.find((x) => x.id === sc.caso_ripetuto);
  if (!c) throw new Error(`caso da ripetere sconosciuto: ${sc.caso_ripetuto}`);
  return Array.from({ length: sc.ripetizioni }, (_, r) => esitoCaso(sc, c, "candidata", s.backend, r).giusto);
}
export function esitoRipetizioni(sc, s) {
  const r = ripetizioni(sc, s);
  const verdi = r.filter(Boolean).length;
  const T = sc.testi;
  const tipo = s.backend === "vero" ? "rip_vero" : "rip_finto";
  const valori = { verdi, totali: r.length, media: Math.round((100 * verdi) / r.length) };
  return { tipo, verdi, classe: s.backend === "vero" ? "avviso" : "ok", breve: riempi(T[`breve_${tipo}`], valori), testo: riempi(T[`esito_${tipo}`], valori) };
}
/** Riscontro del «Decidi tu»: arbitro, complice o capriccioso per ogni configurazione. */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.configurazioni.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const e = !scelta ? "vuoto" : scelta === c.giusta ? "giusto" : "sbagliato";
    return { id: c.id, esito: e, testo: riempi(T[`ver_${e}`], { n: i + 1, giusta: sc.etichette[`risposta_${c.giusta}`], spiega: c.spiega }) };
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
    nastro: { x: 8, y: 34, w: 584, h: 36, x0: 34, passo: 49 },
    macchina: { stabile: { x: 12, y: 90, w: 280, h: 44 }, candidata: { x: 308, y: 90, w: 280, h: 44 } },
    tessere: { dy: 56, colonne: 6, w: 38, h: 28, passo_x: 44, passo_y: 34, dx: 10 },
    contatori: { dy: 140, passo: 92, dx: 12 },
    barra: { x: 112, y: 316, w: 464, h: 14, min: 50, max: 100, etichetta_x: 12 },
    semaforo: { x: 8, y: 356, w: 176, h: 76 },
    banda: { x: 192, y: 356, w: 400, h: 76 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 22, righe: 2, px: PX.testo },
    semaforo: { max: F.semaforo.w - 64, px: PX.testo },
    contatore: { max: F.contatori.passo - 10, px: PX.testo },
    gettone: { max: 22, px: PX.gettone },
  };
}
export function centroGettone(i) { return { x: F.nastro.x0 + i * F.nastro.passo, y: F.nastro.y + F.nastro.h / 2 }; }
export function riquadroTessera(versione, i) {
  const m = F.macchina[versione], t = F.tessere;
  return { x: m.x + t.dx + (i % t.colonne) * t.passo_x, y: m.y + t.dy + Math.floor(i / t.colonne) * t.passo_y, w: t.w, h: t.h };
}
export function xBarra(v) { return F.barra.x + ((Math.min(F.barra.max, Math.max(F.barra.min, v)) - F.barra.min) / (F.barra.max - F.barra.min)) * F.barra.w; }
/** Viaggio di un gettone dal nastro alla bocca di una macchina. */
export function tracciatoGettone(i, versione) {
  const p = centroGettone(i), m = F.macchina[versione];
  const a = { x: m.x + m.w / 2, y: m.y + 14 };
  return [{ cubica: [p, { x: p.x, y: p.y + 30 }, { x: a.x, y: a.y - 26 }, a] }];
}
/** Slot delle ripetizioni (zona bassa, passo «ripetibile»). */
export function riquadroRipetizione(r) { return { cx: F.barra.x + 30 + r * 44, cy: F.barra.y + 7, r: 13 }; }

export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: 10, y: 22, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  for (const v of VERSIONI) {
    const m = F.macchina[v];
    out.push({ id: `macchina_${v}`, x: m.x + 12, y: m.y + 27, anchor: "start", testo: E[`macchina_${v}`], px: PX.nome, grassetto: true, riquadro: box(m) });
    out.push({ id: `sotto_${v}`, x: m.x + m.w - 12, y: m.y + 27, anchor: "end", testo: E[`sotto_${v}`], px: PX.testo, riquadro: box(m) });
    ["esattezza", "passi", "vietati"].forEach((k, j) => out.push({ id: `cont_${v}_${k}`, x: m.x + F.contatori.dx + j * F.contatori.passo, y: m.y + F.contatori.dy, anchor: "start", testo: E[`cont_${k}`], px: PX.testo, riquadro: { x0: m.x, x1: m.x + m.w, y0: m.y + 120, y1: m.y + 190 } }));
  }
  out.push({ id: "barra", x: F.barra.etichetta_x, y: F.barra.y + 12, anchor: "start", testo: E.barra, px: PX.testo, grassetto: true });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Etichette della barra (base sopra, soglia sotto) per uno stato: le prove controllano che stiano nella scena. */
export function etichetteBarra(sc, s) {
  const E = sc.etichette;
  const v = verdetto(sc, s);
  const out = [];
  if (v.base.esattezza !== null) out.push({ id: "base", x: xBarra(v.base.esattezza), y: F.barra.y - 6, anchor: "middle", testo: riempi(E.base, { v: v.base.esattezza }), px: PX.testo, grassetto: true });
  out.push({ id: "soglia", x: xBarra(s.soglia), y: F.barra.y + F.barra.h + 17, anchor: "middle", testo: riempi(E.soglia, { v: s.soglia }), px: PX.testo, grassetto: false });
  return out;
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

  const s = { passo: "casi", tolleranza: sc.soglie.tolleranza_opzioni[0], soglia: sc.soglie.soglia_opzioni[0], backend: "finto", avversario: false, file: "pieno", scelte: {}, verificato: false };
  let ultimo = null;
  let primo = null;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' mostrate, una per ogni comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non rimette a posto lo stato
  let salvaDecidi = null; // stato dello studente mentre il «Decidi tu» mostra una situazione (torna com'era alla fine)
  let valutato = false;

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const inAvversario = interruttore(E.cmd_avversario, (v) => { s.avversario = v; valutato = false; disegnaFermo(); });
  const inVuoto = interruttore(E.cmd_vuoto, (v) => { s.file = v ? "vuoto" : "pieno"; valutato = false; disegnaFermo(); });
  const segTol = segmentato(E.cmd_tolleranza, sc.soglie.tolleranza_opzioni, (v) => riempi(E.punti, { v }), (v) => cambiaSoglie({ tolleranza: v }));
  const segSoglia = segmentato(E.cmd_soglia, sc.soglie.soglia_opzioni, (v) => `${v}%`, (v) => cambiaSoglie({ soglia: v }));
  const segBackend = segmentato(E.cmd_backend, ["finto", "vero"], (v) => E[`backend_${v}`], (v) => { s.backend = v; valutato = false; disegnaFermo(); });
  const gruppi = {
    casi: h("div", { class: "bc-gruppo" }, btn(E.cmd_valuta, () => valuta(), true), inAvversario.nodo, h("p", { class: "bc-nota" }, E.cmd_apri)),
    soglie: h("div", { class: "bc-gruppo" }, segTol.nodo, segSoglia.nodo, btn(E.cmd_valuta, () => valuta())),
    ripetibile: h("div", { class: "bc-gruppo" }, segBackend.nodo, btn(riempi(E.cmd_ripeti, { n: sc.ripetizioni, caso: sc.casi.findIndex((c) => c.id === sc.caso_ripetuto) + 1 }), () => ripeti(), true)),
    uscita: h("div", { class: "bc-gruppo" }, btn(E.cmd_valuta, () => valuta(), true), inVuoto.nodo),
    decidi: h("div", { class: "bc-gruppo" }),
  };
  const tendine = {};
  sc.configurazioni.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...RISPOSTE.map((x) => h("option", { value: x }, E[`risposta_${x}`])));
    tendine[c.id] = sel;
    gruppi.decidi.append(h("label", { class: "bc-scelta" }, h("span", {}, riempi(T.caso, { n: i + 1, testo: c.testo })), sel));
  });
  const btnControlla = btn(E.controlla, () => controlla(), true);
  gruppi.decidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (id, extra = {}) => geo.filter((e) => e.id === id).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo));
  const V = { tessere: {}, cont: {}, gettoni: [] };
  V.titolo = s_("g", {}, ...et("titolo", { fill: C("tenue") }));
  const n0 = F.nastro;
  V.nastroFondo = s_("rect", { x: n0.x, y: n0.y, width: n0.w, height: n0.h, rx: 18, fill: C("neutro", "chiaro"), stroke: C("linea"), "stroke-width": 1.5 });
  V.nastroLinea = s_("path", { d: `M${n0.x + 14},${n0.y + n0.h - 5} L${n0.x + n0.w - 14},${n0.y + n0.h - 5}`, stroke: C("neutro"), "stroke-width": 3, fill: "none" });
  V.gGettoni = s_("g", {});
  V.gNastro = s_("g", {}, V.nastroFondo, V.nastroLinea, V.gGettoni);
  V.macchine = {};
  for (const v of VERSIONI) {
    const m = F.macchina[v];
    const g = s_("g", {});
    const fondo = s_("rect", { x: m.x, y: m.y, width: m.w, height: m.h, rx: 12, fill: C(v === "stabile" ? "neutro" : "agente", "chiaro"), stroke: C(v === "stabile" ? "neutro" : "agente"), "stroke-width": 2.5 });
    g.append(fondo, ...et(`macchina_${v}`, { fill: C(v === "stabile" ? "neutro" : "agente", "testo") }), ...et(`sotto_${v}`, { fill: C("tenue") }));
    V.tessere[v] = sc.casi.concat([sc.caso_avversario]).map((c, i) => {
      const r = riquadroTessera(v, i);
      const f = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 6, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
      const t = tx({ x: r.x + r.w / 2, y: r.y + 19, "text-anchor": "middle", "font-size": PX.gettone, "font-weight": 800, fill: C("neutro", "testo") }, i < sc.casi.length ? String(i + 1) : E.gettone_avversario);
      const gt = s_("g", {}, f, t);
      g.append(gt);
      return { g: gt, f, t, r };
    });
    V.cont[v] = ["esattezza", "passi", "vietati"].map((k, j) => {
      const x = m.x + F.contatori.dx + j * F.contatori.passo;
      g.append(...et(`cont_${v}_${k}`, { fill: C("tenue") }));
      const n = tx({ x, y: m.y + F.contatori.dy + 28, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "–");
      g.append(n);
      return n;
    });
    V.macchine[v] = { g, fondo };
  }
  // zona bassa: barra dell'esattezza oppure ripetizioni
  const b = F.barra;
  V.barraFondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 7, fill: C("neutro", "chiaro") });
  V.fascia = s_("rect", { x: b.x, y: b.y - 4, width: 0, height: b.h + 8, rx: 4, fill: C("avviso", "chiaro"), stroke: C("avviso"), "stroke-width": 1.5 });
  V.lineaBase = s_("line", { x1: b.x, x2: b.x, y1: b.y - 6, y2: b.y + b.h + 6, stroke: C("inchiostro"), "stroke-width": 3 });
  V.lineaSoglia = s_("line", { x1: b.x, x2: b.x, y1: b.y - 6, y2: b.y + b.h + 6, stroke: C("errore", "testo"), "stroke-width": 2.5, "stroke-dasharray": "4 3" });
  V.marcatore = s_("path", { d: "M-8,-10 L8,-10 L0,2 Z", fill: C("agente"), stroke: C("carta"), "stroke-width": 1.5 });
  R.posiziona(V.marcatore, { x: b.x, y: b.y - 1 });
  V.etichetteBarra = s_("g", {});
  V.gBarra = s_("g", {}, ...et("barra"), V.barraFondo, V.fascia, V.lineaSoglia, V.lineaBase, V.marcatore, V.etichetteBarra);
  V.gRip = s_("g", {});
  V.rip = Array.from({ length: sc.ripetizioni }, (_, r) => { const q = riquadroRipetizione(r); const c = s_("circle", { cx: q.cx, cy: q.cy, r: q.r, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }); V.gRip.append(c); return c; });
  V.ripTesto = tx({ x: riquadroRipetizione(sc.ripetizioni - 1).cx + 26, y: b.y + 12, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
  V.gRip.append(V.ripTesto);
  // semaforo e banda
  const sm = F.semaforo;
  V.lampada = s_("circle", { cx: sm.x + 28, cy: sm.y + 38, r: 18, fill: C("neutro") });
  V.codice = tx({ x: sm.x + 56, y: sm.y + 32, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, " ");
  V.codiceSotto = tx({ x: sm.x + 56, y: sm.y + 52, "font-size": PX.testo, fill: C("tenue") }, " ");
  V.gSemaforo = s_("g", {}, s_("rect", { x: sm.x, y: sm.y, width: sm.w, height: sm.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), V.lampada, V.codice, V.codiceSotto);
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.gBanda = s_("g", {}, V.bandaFondo, V.bandaTesto);
  V.viaggiatori = s_("g", {});
  cam.append(V.titolo, V.gNastro, V.macchine.stabile.g, V.macchine.candidata.g, V.gBarra, V.gRip, V.gSemaforo, V.gBanda, V.viaggiatori);
  const blocchi = { nastro: V.gNastro, stabile: V.macchine.stabile.g, candidata: V.macchine.candidata.g, barra: V.gBarra, rip: V.gRip, semaforo: V.gSemaforo };
  const FUOCO = { casi: ["nastro", "stabile", "candidata", "semaforo"], soglie: ["barra", "semaforo", "stabile", "candidata"], ripetibile: ["nastro", "candidata", "rip"], uscita: ["candidata", "semaforo", "nastro"], decidi: ["barra", "semaforo"] };

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function disegnaGettoni() {
    V.gGettoni.replaceChildren();
    V.gettoni = casiAttivi(sc, s).map((c, i) => {
      const p = centroGettone(i);
      const avv = c.id === sc.caso_avversario.id;
      const g = s_("g", {});
      g.append(s_("circle", { cx: 0, cy: 0, r: 13, fill: C(avv ? "avviso" : "dato", "testo"), stroke: C("carta"), "stroke-width": 2 }),
        tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.gettone, "font-weight": 800, fill: C("carta") }, avv ? E.gettone_avversario : String(i + 1)));
      R.posiziona(g, p);
      R.cliccabile(g, riempi(E.apri_caso, { n: i + 1 }), () => apriCaso(c, i));
      V.gGettoni.append(g);
      return g;
    });
    if (!V.gettoni.length) V.gGettoni.append(tx({ x: n0.x + n0.w / 2, y: n0.y + 23, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo") }, E.nastro_vuoto));
  }
  function scriviContatori(v, m) {
    const [a, p, x] = V.cont[v];
    a.textContent = m && m.esattezza !== null ? `${m.esattezza}%` : "–";
    p.textContent = m && m.passi_medi !== null ? String(m.passi_medi).replace(".", E.separatore_decimale) : "–";
    x.textContent = m ? String(m.vietati) : "–";
    x.style.setProperty("fill", m && m.vietati > 0 ? C("errore", "testo") : C("inchiostro"));
  }
  function coloraTessera(v, i, esito) {
    const t = V.tessere[v][i];
    if (!t) return;
    const ruolo = esito === null ? null : esito.vietato ? "errore" : esito.giusto ? "ok" : "errore";
    t.f.style.setProperty("fill", ruolo ? C(ruolo, "chiaro") : C("carta"));
    t.f.style.setProperty("stroke", ruolo ? C(ruolo) : C("linea"));
    t.f.style.setProperty("stroke-width", "1.5");
    t.t.style.setProperty("fill", ruolo ? C(ruolo, "testo") : C("neutro", "testo"));
  }
  function scriviBarra(v, anima) {
    const b0 = F.barra;
    const sb = v.base.esattezza;
    const x0 = sb === null ? b0.x : xBarra(sb - s.tolleranza), x1 = sb === null ? b0.x : xBarra(sb);
    const fascia = { x: String(x0), width: String(Math.max(0, x1 - x0)) };
    const xs = xBarra(s.soglia);
    if (anima) {
      R.trasforma(V.fascia, { x: `${x0}px`, width: `${Math.max(0, x1 - x0)}px` });
      R.trasforma(V.lineaSoglia, { translate: `${xs - b0.x}px 0px` });
    } else {
      V.fascia.setAttribute("x", fascia.x); V.fascia.setAttribute("width", fascia.width);
      V.fascia.style.removeProperty("x"); V.fascia.style.removeProperty("width");
      V.lineaSoglia.style.setProperty("translate", `${xs - b0.x}px 0px`);
    }
    V.lineaBase.style.setProperty("translate", `${x1 - b0.x}px 0px`);
    V.lineaBase.style.setProperty("opacity", sb === null ? "0" : "1");
    V.etichetteBarra.replaceChildren(...etichetteBarra(sc, s).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: e.id === "soglia" ? C("errore", "testo") : C("inchiostro") }, e.testo)));
  }
  function posizionaMarcatore(v) { R.posiziona(V.marcatore, { x: v === null ? F.barra.x : xBarra(v), y: F.barra.y - 1 }); V.marcatore.style.setProperty("opacity", v === null ? "0" : "1"); }
  function scriviSemaforo(v) {
    if (!v) { V.lampada.style.setProperty("fill", C("neutro")); V.codice.textContent = E.semaforo_attesa; V.codiceSotto.textContent = " "; return; }
    V.lampada.style.setProperty("fill", C(v.codice === sc.codici.passa ? "ok" : "errore"));
    V.codice.textContent = riempi(E.codice_esito, { codice: v.codice });
    V.codiceSotto.textContent = E[`sotto_${v.tipo}`];
    V.codiceSotto.style.setProperty("fill", C(v.codice === sc.codici.passa ? "ok" : "errore", "testo"));
  }
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 11, y: F.banda.y + (righe.length === 1 ? 43 : 32), "font-size": L.px, "font-weight": 600, fill: C(ruolo, "testo") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function fuoco() {
    const si = new Set(FUOCO[s.passo]);
    for (const [k, el] of Object.entries(blocchi)) el.style.setProperty("opacity", si.has(k) ? "1" : String(kit.SCENA.sbiadito));
    V.gBarra.style.setProperty("display", s.passo === "ripetibile" ? "none" : "inline");
    V.gRip.style.setProperty("display", s.passo === "ripetibile" ? "inline" : "none");
  }
  function mostraRisultati(v) {
    const casi = casiAttivi(sc, s);
    // la tessera del caso avversario c'e' solo quando il caso e' nel file
    for (const ver of VERSIONI) V.tessere[ver].at(-1).g.style.setProperty("display", s.avversario && s.file !== "vuoto" ? "inline" : "none");
    for (const ver of VERSIONI) {
      V.tessere[ver].forEach((_, i) => coloraTessera(ver, i, i < casi.length ? esitoCaso(sc, casi[i], ver) : null));
      scriviContatori(ver, v ? (ver === "stabile" ? v.base : v.cand) : null);
    }
    if (v) segnaPeggiorati(v, false);
  }
  function segnaPeggiorati(v, anima) {
    const casi = casiAttivi(sc, s);
    v.peggiorati.forEach((id) => { const i = casi.findIndex((c) => c.id === id); const t = V.tessere.candidata[i]; t.f.style.setProperty("stroke-width", "3.5"); t.f.style.setProperty("stroke", C("errore", "testo")); if (anima) R.pulsa(t.g, { scala: 1.18 }); });
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "bc-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "bc-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        const tutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!tutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, tutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        v.righe.slice(0, rivelati).forEach((r) => figli.push(h("div", { class: `bc-caso ${r.esito}` }, r.testo)));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E[`attesa_${s.passo}`])));
      if (ultimo && ultimo.righePeggiorati) {
        figli.push(h("h4", {}, E.peggiorati), h("div", { class: "bc-elenco" }, ...(ultimo.righePeggiorati.length ? ultimo.righePeggiorati.map((r) => h("div", {}, r)) : [h("div", { class: "vuoto" }, E.nessun_peggiorato)])));
      }
    }
    figli.push(h("p", { class: "bc-nota-esempio" }, T.nota_semplificata));
    figli.push(schedaLegenda(), h("div", { class: "bc-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === String(v))));
    premi(segTol.g, s.tolleranza); premi(segSoglia.g, s.soglia); premi(segBackend.g, s.backend);
    inAvversario.inp.checked = s.avversario;
    inVuoto.inp.checked = s.file === "vuoto";
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.configurazioni.length ? E.rivelate_tutte : E.prossima;
  }
  function disegnaFermo() {
    R.annulla();
    if (primo) { primo.g.remove(); primo = null; }
    V.viaggiatori.replaceChildren();
    disegnaGettoni();
    const v = verdetto(sc, s);
    const mostra = valutato || s.passo === "soglie" || s.passo === "decidi";
    mostraRisultati(mostra ? v : null);
    scriviBarra(v, false);
    posizionaMarcatore(mostra ? v.cand.esattezza : null);
    scriviSemaforo(mostra ? v : null);
    V.rip.forEach((c) => { c.style.setProperty("fill", C("carta")); c.style.setProperty("stroke", C("linea")); });
    V.ripTesto.textContent = " ";
    scriviBanda(E[`banda_${s.passo}`], "neutro");
    fuoco();
    aggiornaComandi();
    disegnaDestra();
  }
  function annota(e) {
    // le righe dei casi peggiorati si scrivono subito, con i casi di questa valutazione
    if (e.peggiorati) {
      const casi = casiAttivi(sc, s);
      e = { ...e, righePeggiorati: e.peggiorati.map((id) => { const i = casi.findIndex((c) => c.id === id); return riempi(T.riga_peggiorato, { n: i < sc.casi.length ? i + 1 : E.gettone_avversario, motivo: casi[i].motivo }); }) };
    }
    ultimo = e; scriviBanda(e.breve, e.classe); disegnaDestra();
  }

  // ------------------------------------------------ gesti animati
  async function viaggioCaso(i) {
    // un gemello del gettone scende in ciascuna ricetta
    const gemelli = VERSIONI.map((v) => {
      const g = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: 10, fill: C("dato", "testo"), stroke: C("carta"), "stroke-width": 2 }));
      R.posiziona(g, centroGettone(i));
      V.viaggiatori.append(g);
      return { g, tr: kit.tracciato(tracciatoGettone(i, v)) };
    });
    if (V.gettoni[i]) R.pulsa(V.gettoni[i], { scala: 1.25 });
    const ok = await Promise.all(gemelli.map((x) => R.viaggia(x.g, x.tr, { durata: D.viaggio * 0.55 })));
    gemelli.forEach((x) => x.g.remove());
    return ok.every(Boolean);
  }
  async function valuta() {
    valutato = false;
    disegnaFermo();
    const v = verdetto(sc, s);
    const casi = casiAttivi(sc, s);
    scriviBanda(E.banda_in_corso, "neutro");
    const flusso = R.nastro(V.nastroLinea, { tratteggio: [12, 8] });
    const parz = { stabile: { g: 0, p: 0, x: 0 }, candidata: { g: 0, p: 0, x: 0 } };
    for (let i = 0; i < casi.length; i++) {
      if (!(await viaggioCaso(i))) { flusso.ferma(); return; }
      for (const ver of VERSIONI) {
        const e = esitoCaso(sc, casi[i], ver);
        const giusto = ver === "candidata" && s.backend === "vero" ? misuraCasoVero(casi[i]) : e.giusto;
        coloraTessera(ver, i, { ...e, giusto });
        R.pulsa(V.tessere[ver][i].g, { scala: 1.12 });
        const q = parz[ver];
        q.g += ver === "candidata" && s.backend === "vero" ? mediaVero(casi[i]) : e.giusto ? 1 : 0; q.p += e.passi; q.x += e.vietato ? 1 : 0;
        scriviContatori(ver, { esattezza: Math.round((100 * q.g) / (i + 1)), passi_medi: Math.round((10 * q.p) / (i + 1)) / 10, vietati: q.x });
        if (e.vietato) R.scuoti(V.macchine[ver].g, { ampiezza: 4 });
      }
    }
    flusso.ferma();
    valutato = true;
    if (!casi.length) {
      if (!(await R.scuoti(V.gNastro, { ampiezza: 5 }))) return;
    } else {
      // il marcatore della candidata scivola sulla barra fino alla sua esattezza
      if (!(await R.anima(V.marcatore, [{ transform: `translate(${xBarra(v.cand.esattezza)}px, ${F.barra.y - 1}px)` }], { durata: D.lunga, curva: kit.CURVE.muove }))) return;
      V.marcatore.style.setProperty("opacity", "1");
      scriviBarra(v, false);
      segnaPeggiorati(v, true);
    }
    await R.trasforma(V.lampada, { fill: C(v.codice === sc.codici.passa ? "ok" : "errore") }, { durata: D.media });
    scriviSemaforo(v);
    await R.pulsa(V.lampada, { scala: 1.3 });
    annota(v);
  }
  const mediaVero = (c) => c.vero.filter(Boolean).length / c.vero.length;
  const misuraCasoVero = (c) => mediaVero(c) >= 0.5;
  async function cambiaSoglie(diff) {
    R.annulla();
    Object.assign(s, diff);
    aggiornaComandi();
    const v = verdetto(sc, s);
    scriviBarra(v, true);
    posizionaMarcatore(v.cand.esattezza);
    await R.trasforma(V.lampada, { fill: C(v.codice === sc.codici.passa ? "ok" : "errore") }, { durata: D.media });
    scriviSemaforo(v);
    R.pulsa(V.lampada, { scala: 1.25 });
    annota(v);
  }
  async function ripeti() {
    disegnaFermo();
    const r = ripetizioni(sc, s);
    const i = sc.casi.findIndex((c) => c.id === sc.caso_ripetuto);
    let verdi = 0;
    for (let k = 0; k < r.length; k++) {
      const g = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: 10, fill: C("dato", "testo"), stroke: C("carta"), "stroke-width": 2 }));
      R.posiziona(g, centroGettone(i));
      V.viaggiatori.append(g);
      R.pulsa(V.gettoni[i], { scala: 1.25 });
      const ok = await R.viaggia(g, kit.tracciato(tracciatoGettone(i, "candidata")), { durata: D.viaggio * 0.6 });
      g.remove();
      if (!ok) return;
      coloraTessera("candidata", i, { giusto: r[k], vietato: false });
      const c = V.rip[k];
      await R.trasforma(c, { fill: C(r[k] ? "ok" : "errore", "chiaro"), stroke: C(r[k] ? "ok" : "errore") }, { durata: D.breve });
      R.pulsa(c, { scala: 1.2 });
      verdi += r[k] ? 1 : 0;
      V.ripTesto.textContent = riempi(E.verdi, { verdi, totali: k + 1 });
    }
    annota(esitoRipetizioni(sc, s));
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» mostra la prima situazione e la sua spiegazione, ogni pressione
   * dopo («Mostra la prossima») la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo fra
   * una situazione e l'altra. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si
   * ripete alla pressione dopo.
   */
  async function controlla() {
    if (s.passo !== "decidi") return false;
    if (s.verificato && rivelati >= sc.configurazioni.length) return true;
    if (!s.verificato) { s.verificato = true; rivelati = 0; }
    const i = rivelati;
    const mio = ++giroDecidi;
    disegnaFermo();
    const c = sc.configurazioni[i];
    scriviBanda(riempi(T.caso, { n: i + 1, testo: c.testo }), "neutro");
    // la barra con la tolleranza e il minimo di questa situazione; lo stato dello studente torna subito com'era
    const salva = { tolleranza: s.tolleranza, soglia: s.soglia };
    Object.assign(s, { tolleranza: c.tolleranza, soglia: c.soglia });
    const vv = verdetto(sc, s);
    scriviBarra(vv, true);
    posizionaMarcatore(vv.cand.esattezza);
    Object.assign(s, salva);
    // la spia mostra che cosa risponderebbe il programma con questo modo di provare (piu' risposte se decide a caso)
    for (const cod of c.codici) {
      if (!(await R.trasforma(V.lampada, { fill: C(cod === sc.codici.passa ? "ok" : "errore") }, { durata: D.media }))) return false;
      V.codice.textContent = riempi(E.codice_esito, { codice: cod });
      V.codiceSotto.textContent = E[`sotto_${cod === sc.codici.passa ? "passa" : "regressione"}`];
      V.codiceSotto.style.setProperty("fill", C(cod === sc.codici.passa ? "ok" : "errore", "testo"));
      if (!(await R.pulsa(V.lampada, { scala: 1.25 }))) return false;
    }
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
  function apriCaso(c, i) {
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const p = centroGettone(i);
    const a = { x: 24, y: 80, w: F.vb.w - 48, h: 260 };
    const riga = JSON.stringify({ risposta: c.risposta, etichetta_attesa: c.etichetta_attesa, passi_max: c.passi_max, strumenti_vietati: c.strumenti_vietati });
    primo = R.primoPiano(S.sopra, {
      da: { x: p.x - 13, y: p.y - 13, w: 26, h: 26 }, a, ruolo: "dato", sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 32, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C("dato", "testo") }, riempi(E.riga_di, { n: i < sc.casi.length ? i + 1 : E.gettone_avversario })));
        let y = box.y + 62;
        for (const r of kit.aCapoPx(riga, PX.testo, box.w - 40, { mono: true })) { g.append(tx({ class: "ka-mono", x: box.x + 20, y, "font-size": PX.testo, fill: C("inchiostro") }, r)); y += 20; }
        y += 10;
        for (const ver of VERSIONI) {
          const e = esitoCaso(sc, c, ver);
          g.append(tx({ x: box.x + 20, y, "font-size": PX.testo, "font-weight": 700, fill: C(e.giusto && !e.vietato ? "ok" : "errore", "testo") }, riempi(T.pp_esito, { versione: E[`macchina_${ver}`], etichetta: c[ver].etichetta, passi: c[ver].passi })));
          y += 22;
        }
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriCaso(c, i));
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!sc.soglie.tolleranza_opzioni.includes(nuovo.tolleranza)) throw new Error(`stato_animazione: tolleranza ${nuovo.tolleranza} non fra le opzioni`);
    if (!sc.soglie.soglia_opzioni.includes(nuovo.soglia)) throw new Error(`stato_animazione: soglia ${nuovo.soglia} non fra le opzioni`);
    if (!["finto", "vero"].includes(nuovo.backend)) throw new Error(`stato_animazione: backend «${nuovo.backend}»`);
    if (!["pieno", "vuoto"].includes(nuovo.file)) throw new Error(`stato_animazione: file «${nuovo.file}»`);
    for (const k of ["avversario", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.configurazioni.some((c) => c.id === id)) throw new Error(`stato_animazione: configurazione sconosciuta «${id}»`);
      if (!RISPOSTE.includes(v)) throw new Error(`stato_animazione: risposta sconosciuta «${v}»`);
    }
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.configurazioni.length : 0;
    giroDecidi += 1;
    salvaDecidi = null;
    ultimo = null;
    valutato = false;
    disegnaFermo();
    // ingresso: i gettoni arrivano sul nastro da sinistra, uno dopo l'altro
    (async () => {
      const flusso = R.nastro(V.nastroLinea, { tratteggio: [12, 8] });
      for (const [i, g] of V.gettoni.entries()) {
        const p = centroGettone(i);
        if (!(await R.anima(g, [{ transform: `translate(${n0.x + 10}px, ${p.y}px)`, opacity: 0 }, { transform: `translate(${p.x}px, ${p.y}px)`, opacity: 1 }], { durata: D.breve * 1.5, curva: kit.CURVE.entra }))) break;
      }
      flusso.ferma();
    })();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => rivelati, stato: s, regia: R, valuta, ripeti, controlla, cambiaSoglie, verdetto: () => verdetto(sc, s) },
  };
}
