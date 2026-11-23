// Lezione interattiva P1.5 "Lo spettro dell'autonomia", con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Un righello con cinque tacche (regole, funzione AI, workflow, agente, multi-agente):
// il cursore scorre e il disegno dello stesso lavoro CRM si trasforma. Tacche 1-3: quattro riquadri del processo con
// frecce fisse, i riquadri con l'AI diventano viola; il gettone del lead «Alfa» corre sul binario e accende un passo
// alla volta. Tacca 4: l'agente disegna le frecce verso gli strumenti mentre lavora, in un ordine diverso a ogni giro.
// Tacca 5: tre agenti si passano messaggi. In basso quattro indicatori (flessibilita', prevedibilita', costo, rischio)
// contano verso i valori della tacca. «Decidi tu»: sei schede scivolano sulla tacca scelta e, dopo «Controlla», su
// quella minima che basta. Testi, valori (illustrativi) e percorsi dallo scenario della lezione.

const COMPONENTE = "spettro_autonomia";
const VISTE = ["spettro", "decidi"];
const COMANDI = ["avvia", "livello", "decidi"];
const PX = { testo: 14, nome: 15 };

export const VIEWBOX = { w: 600, h: 410 };
export const GEO = {
  righello: { y: 30, x0: 64, passo: 118, r: 14, y_nome: 64 },
  processo: { y: 90, h: 88, x0: 16, w: 132, passo: 148 },
  binario_y: 192,
  didascalia: { x: 16, y: 226, max: 568 },
  agente: { x: 250, y: 88, w: 100, h: 36 },
  strumenti: { y: 160, h: 34, x0: 16, w: 138, passo: 146 },
  multi: { y: 92, h: 60, x0: 16, w: 170, passo: 199 },
  indicatori: { y0: 274, passo: 32, x_nome: 16, x: 176, w: 330, h: 14, x_valore: 518 },
  decidi: { y0: 92, passo: 30, h: 24, w: 128 },
};
const ICONE = {
  crm: '<ellipse cx="0" cy="-6" rx="8" ry="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-8,-6 v11 c0,4 16,4 16,0 v-11" fill="none" stroke="currentColor" stroke-width="2"/>',
  listino: '<path d="M-7,-8 h10 l4,4 v12 h-14z M-4,-1 h8 M-4,3 h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  calendario: '<rect x="-8" y="-6" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-8,-1 h16 M-4,-9 v4 M4,-9 v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  email: '<rect x="-9" y="-6" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-8,-5 L0,1 L8,-5" fill="none" stroke="currentColor" stroke-width="2"/>',
};
const SEGNO = { ok: "M-5,0 L-1.5,3.5 L5,-3.5", no: "M-4,-4 L4,4 M4,-4 L-4,4" };
const RUOLO_INDICATORE = { flessibilita: "ok", prevedibilita: "dato", costo: "azione", rischio: "errore" };

const STILE = `
.lz-${COMPONENTE} .sa-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .sa-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .sa-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .sa-casi { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .sa-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .sa-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .sa-caso.troppo { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .sa-caso.poco, .lz-${COMPONENTE} .sa-caso.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .sa-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] !== undefined ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
export function livelloDi(sc, n) {
  const l = sc.livelli.find((x) => x.n === n);
  if (!l) throw new Error(`livello sconosciuto: ${n}`);
  return l;
}
/** Valori (illustrativi) dei quattro indicatori alla tacca n. */
export function indicatori(sc, n) {
  const l = livelloDi(sc, n);
  return sc.indicatori.map((i) => ({ id: i.id, nome: i.nome, freccia: i.freccia, valore: l.valori[i.id] }));
}
const SCENE_LAVORO = ["processo", "agente", "multi"];
/** Che disegno usa la tacca n (processo a passi fissi, agente che sceglie il percorso, squadra di agenti): dallo scenario. */
export function scenaDi(sc, n) {
  const l = livelloDi(sc, n);
  if (!SCENE_LAVORO.includes(l.scena)) throw new Error(`spettro_autonomia: manca o è sconosciuta «livelli[n=${n}].scena» nello scenario (ammesse: ${SCENE_LAVORO.join(", ")}; trovato «${l.scena}»)`);
  return l.scena;
}
/** Come scorre il lavoro alla tacca n: passi del processo (con o senza AI), percorso dell'agente o messaggi della squadra. */
export function lavoro(sc, n, lancio = 0) {
  const l = livelloDi(sc, n);
  const scena = scenaDi(sc, n);
  if (scena === "processo") return { tipo: "processo", passi: sc.processo.map((p, i) => ({ nome: p.nome, testo: l.nodi_ai.includes(i) ? p.con_ai : p.regola, ai: l.nodi_ai.includes(i) })) };
  if (scena === "agente") {
    const percorso = sc.percorsi_agente[lancio % sc.percorsi_agente.length];
    for (const id of percorso) if (!sc.strumenti_agente.some((t) => t.id === id)) throw new Error(`strumento sconosciuto nel percorso: ${id}`);
    return { tipo: "agente", percorso };
  }
  return { tipo: "multi", messaggi: sc.messaggi_multi };
}
/** Riscontro di una scheda: giusto, troppa autonomia o troppo poca. */
export function valuta(sc, id, n) {
  const T = sc.testi;
  const s = sc.scenari.find((x) => x.id === id);
  if (!s) throw new Error(`scheda sconosciuta: ${id}`);
  const giusto = livelloDi(sc, s.giusto).nome;
  if (!n) return { esito: "vuoto", testo: riempi(T.ver_vuoto, { nome: s.sigla, giusto, motivo: s.motivo }) };
  const scelto = livelloDi(sc, n).nome;
  if (n === s.giusto) return { esito: "giusto", testo: riempi(T.fb_giusto, { giusto, motivo: s.motivo }) };
  if (n > s.giusto) return { esito: "troppo", testo: riempi(T.fb_troppo, { scelto, giusto, motivo: s.se_troppo }) };
  return { esito: "poco", testo: riempi(T.fb_poco, { scelto, giusto, motivo: s.se_poco }) };
}
export function riepilogo(sc, scelte) {
  const righe = sc.scenari.map((x) => ({ id: x.id, ...valuta(sc, x.id, scelte[x.id]) }));
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? sc.testi.gioco_completo : plurale(sc.testi, "gioco_punteggio", giuste, { giuste, totali }) };
}
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo: indicatori a zero (si riempiono alla prima corsa o al primo cambio di tacca), nessun gettone. */
export function quadroIniziale(sc) {
  return { indicatori: sc.indicatori.map(() => 0), gettone: false };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
export const xTacca = (n) => G.righello.x0 + (n - 1) * G.righello.passo;
export const riquadroPasso = (i) => ({ x0: G.processo.x0 + i * G.processo.passo, x1: G.processo.x0 + i * G.processo.passo + G.processo.w, y0: G.processo.y, y1: G.processo.y + G.processo.h });
export const riquadroStrumento = (i) => ({ x0: G.strumenti.x0 + i * G.strumenti.passo, x1: G.strumenti.x0 + i * G.strumenti.passo + G.strumenti.w, y0: G.strumenti.y, y1: G.strumenti.y + G.strumenti.h });
export const riquadroAgente = (i) => ({ x0: G.multi.x0 + i * G.multi.passo, x1: G.multi.x0 + i * G.multi.passo + G.multi.w, y0: G.multi.y, y1: G.multi.y + G.multi.h });
/** Posto della scheda i del «Decidi tu» sulla tacca n (null = senza risposta, al centro). */
export function postoScheda(i, n) {
  const xc = n ? xTacca(n) : xTacca(3);
  const x0 = Math.min(VIEWBOX.w - 8 - G.decidi.w, Math.max(8, xc - G.decidi.w / 2));
  return { x0, x1: x0 + G.decidi.w, y0: G.decidi.y0 + i * G.decidi.passo, y1: G.decidi.y0 + i * G.decidi.passo + G.decidi.h };
}
export function limiti() {
  return {
    nome_tacca: { max: G.righello.passo - 8, px: PX.testo },
    passo_nome: { max: G.processo.w - 16, righe: 2, px: PX.testo },
    passo_testo: { max: G.processo.w - 16, righe: 2, px: PX.testo },
    didascalia: { max: G.didascalia.max, righe: 2, px: PX.testo },
    strumento: { max: G.strumenti.w - 30, px: PX.testo },
    agente_nome: { max: G.multi.w - 16, px: PX.testo },
    agente_compito: { max: G.multi.w - 16, righe: 2, px: PX.testo },
    nota: { max: 230, righe: 2, px: PX.testo },
    indicatore: { max: G.indicatori.x - G.indicatori.x_nome - 8, px: PX.testo },
    valore: { max: VIEWBOX.w - 8 - G.indicatori.x_valore, px: PX.testo },
    scheda: { max: G.decidi.w - 34, px: PX.testo },
  };
}
/** Etichette fisse (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc, kit, vista = "spettro") {
  const out = sc.livelli.map((l) => ({ id: `tacca${l.n}`, x: xTacca(l.n), y: G.righello.y_nome, anchor: "middle", testo: l.sigla, px: PX.testo, grassetto: true }));
  if (vista === "spettro") sc.indicatori.forEach((ind, i) => out.push({ id: `ind_${ind.id}`, x: G.indicatori.x_nome, y: G.indicatori.y0 + i * G.indicatori.passo + 12, anchor: "start", testo: `${ind.nome} ${ind.freccia}`, px: PX.testo, grassetto: true }));
  return out;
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
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { vista: "spettro", livello: 1, scelte: {}, verificato: false, comandi: ["avvia"] };
  let lancio = 0;
  let valoriMostrati = sc.indicatori.map(() => 0);
  let inCorsa = false;
  let mostrati = Infinity;
  let ultimo = null;   // ultimo testo d'esito della corsa

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario sa-avvia", onclick: () => avvia() }, E.avvia);
  const segLivello = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.livello },
    ...sc.livelli.map((l) => h("button", { "data-v": String(l.n), onclick: () => cambia({ livello: l.n }) }, `${l.n} · ${l.nome}`)));
  zona.livello = h("div", {}, h("h4", {}, E.livello), segLivello);
  const tendine = {};
  zona.decidi = h("div", {});
  sc.scenari.forEach((x, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.caso, { n: i + 1 }), onchange: (e) => scegli(x.id, Number(e.target.value) || 0) },
      h("option", { value: "" }, E.scegli), ...sc.livelli.map((l) => h("option", { value: String(l.n) }, `${l.n} · ${l.nome}`)));
    tendine[x.id] = sel;
    zona.decidi.append(h("label", { class: "sa-scelta" }, h("span", {}, `${x.sigla} · ${x.nome}`), sel));
  });
  zona.decidi.append(h("button", { class: "btn btn-primario sa-avvia", onclick: () => controlla() }, E.controlla));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, zona.livello, zona.decidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  const rett = (r, attr) => s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 12, ...attr });
  (function costruisci() {
    // righello
    const Rg = G.righello;
    cam.append(s_("line", { x1: xTacca(1), x2: xTacca(5), y1: Rg.y, y2: Rg.y, stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" }));
    V.riempito = s_("line", { x1: xTacca(1), x2: xTacca(1), y1: Rg.y, y2: Rg.y, stroke: C("agente"), "stroke-width": 6, "stroke-linecap": "round" });
    cam.append(V.riempito);
    V.tacche = sc.livelli.map((l) => {
      const c = s_("circle", { cx: xTacca(l.n), cy: Rg.y, r: Rg.r, fill: C("carta"), stroke: C("linea"), "stroke-width": 3 });
      const t = tx({ x: xTacca(l.n), y: Rg.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, String(l.n));
      cam.append(c, t);
      return { c, t };
    });
    V.cursore = s_("circle", { cx: 0, cy: 0, r: Rg.r + 6, fill: "none", stroke: C("agente"), "stroke-width": 3 });
    R.posiziona(V.cursore, { x: xTacca(1), y: Rg.y });
    cam.append(V.cursore);
    for (const e of geometriaEtichette(sc, kit, "decidi")) cam.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": 700, fill: C("tenue") }, e.testo));
    // gruppi della vista «spettro»
    V.spettro = s_("g", {});
    // tacche 1-3: processo
    V.proc = s_("g", {});
    V.passi = sc.processo.map((p, i) => {
      const r = riquadroPasso(i);
      const g = s_("g", {});
      const b = rett(r, { fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
      const nome = tx({ x: r.x0 + 8, y: r.y0 + 20, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, kit.aCapoPx(p.nome, PX.testo, G.processo.w - 16));
      const testo = s_("g", {});
      const ai = s_("g", { opacity: 0 });
      const wai = kit.larghezzaStimata(E.ai, PX.testo, { grassetto: true }) + 14;
      ai.append(s_("rect", { x: r.x1 - wai - 8, y: r.y0 - 10, width: wai, height: 20, rx: 10, fill: C("ragiona", "testo") }), tx({ x: r.x1 - 8 - wai / 2, y: r.y0 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.ai));
      g.append(b, nome, testo, ai);
      V.proc.append(g);
      if (i < sc.processo.length - 1) V.proc.append(s_("path", { d: `M${r.x1 + 2},${(r.y0 + r.y1) / 2} h10 m-5,-5 l5,5 l-5,5`, fill: "none", stroke: C("tenue"), "stroke-width": 2.5, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      return { g, b, testo, ai, r };
    });
    V.binario = s_("line", { x1: G.processo.x0, x2: VIEWBOX.w - 16, y1: G.binario_y, y2: G.binario_y, stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
    V.proc.append(V.binario);
    // tacca 4: agente e strumenti
    V.ag = s_("g", {});
    const A = G.agente;
    V.agNodo = s_("rect", { x: A.x, y: A.y, width: A.w, height: A.h, rx: 12, fill: C("agente", "testo") });
    V.ag.append(V.agNodo, tx({ x: A.x + A.w / 2, y: A.y + 23, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.agente_centro));
    V.frecce = s_("g", {});
    V.ag.append(V.frecce);
    V.strumenti = sc.strumenti_agente.map((t, i) => {
      const r = riquadroStrumento(i);
      const g = s_("g", {});
      const b = rett(r, { fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
      const ic = s_("g", { transform: `translate(${r.x0 + 14},${r.y0 + 17}) scale(0.85)`, color: C("tenue") });
      ic.innerHTML = ICONE[t.id] || "";
      g.append(b, ic, tx({ x: r.x0 + 26, y: r.y0 + 22, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, t.nome));
      V.ag.append(g);
      return { g, b, r };
    });
    // tacca 5: tre agenti
    V.multi = s_("g", {});
    V.agenti = sc.agenti_multi.map((a, i) => {
      const r = riquadroAgente(i);
      const b = rett(r, { fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 });
      V.multi.append(b, tx({ x: r.x0 + 8, y: r.y0 + 20, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, a.nome),
        tx({ x: r.x0 + 8, y: r.y0 + 39, "font-size": PX.testo, fill: C("tenue") }, kit.aCapoPx(a.compito, PX.testo, G.multi.w - 16).slice(0, 2)));
      return { b, r };
    });
    V.note = s_("g", {});
    V.multi.append(V.note);
    V.didascalia = s_("g", {});
    // gettone
    V.gettone = s_("g", { opacity: 0 });
    const wg = kit.larghezzaStimata(E.lead, PX.testo, { grassetto: true }) + 20;
    V.gettone.append(s_("rect", { x: -wg / 2, y: -12, width: wg, height: 24, rx: 12, fill: C("dato", "testo"), stroke: C("carta"), "stroke-width": 2 }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.lead));
    V.inizioGettone = { x: G.processo.x0 + wg / 2, y: G.binario_y };
    R.posiziona(V.gettone, V.inizioGettone);
    V.pacchetto = s_("circle", { r: 7, fill: C("azione"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
    R.posiziona(V.pacchetto, { x: A.x, y: A.y });
    // indicatori
    V.ind = sc.indicatori.map((ind, i) => {
      const y = G.indicatori.y0 + i * G.indicatori.passo;
      const fondo = s_("rect", { x: G.indicatori.x, y, width: G.indicatori.w, height: G.indicatori.h, rx: 7, fill: C("neutro", "chiaro") });
      const pieno = s_("rect", { x: G.indicatori.x, y, width: G.indicatori.w, height: G.indicatori.h, rx: 7, fill: C(RUOLO_INDICATORE[ind.id]) });
      pieno.style.setProperty("transform-box", "fill-box");
      pieno.style.setProperty("transform-origin", "0% 50%");
      pieno.style.setProperty("transform", "scaleX(0)");
      const val = tx({ x: G.indicatori.x_valore, y: y + 12, "font-size": PX.testo, "font-weight": 800, fill: C(RUOLO_INDICATORE[ind.id], "testo") }, " ");
      return { fondo, pieno, val };
    });
    const fisseInd = s_("g", {});
    for (const e of geometriaEtichette(sc, kit, "spettro").filter((x) => x.id.startsWith("ind_"))) fisseInd.append(tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": 700, fill: C("inchiostro") }, e.testo));
    V.spettro.append(V.proc, V.ag, V.multi, V.didascalia, V.gettone, V.pacchetto, ...V.ind.flatMap((x) => [x.fondo, x.pieno, x.val]), fisseInd);
    // vista «decidi»
    V.decidi = s_("g", {});
    cam.append(V.spettro, V.decidi);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const vedi = (el, si) => el.style.setProperty("opacity", si ? "1" : "0");
  function disegnaRighello(n) {
    V.tacche.forEach((t, i) => {
      const attiva = i + 1 <= n;
      t.c.style.setProperty("fill", attiva ? C("agente", "testo") : C("carta"));
      t.c.style.setProperty("stroke", attiva ? C("agente", "testo") : C("linea"));
      t.t.setAttribute("fill", attiva ? C("carta") : C("tenue"));
    });
    V.riempito.setAttribute("x2", String(xTacca(Math.max(1, n))));
  }
  function disegnaLavoro(n) {
    const lv = lavoro(sc, n, lancio);
    vedi(V.proc, lv.tipo === "processo");
    vedi(V.ag, lv.tipo === "agente");
    vedi(V.multi, lv.tipo === "multi");
    if (lv.tipo === "processo") lv.passi.forEach((p, i) => {
      const x = V.passi[i];
      x.b.style.setProperty("fill", p.ai ? C("ragiona", "chiaro") : C("neutro", "chiaro"));
      x.b.style.setProperty("stroke", p.ai ? C("ragiona") : C("neutro"));
      x.testo.replaceChildren(tx({ x: x.r.x0 + 8, y: x.r.y0 + 60, "font-size": PX.testo, fill: C(p.ai ? "ragiona" : "tenue", "testo") }, kit.aCapoPx(p.testo, PX.testo, G.processo.w - 16).slice(0, 2)));
      vedi(x.ai, p.ai);
    });
    V.frecce.replaceChildren();
    V.note.replaceChildren();
    V.strumenti.forEach((x) => { x.b.style.setProperty("stroke", C("linea")); x.b.style.setProperty("fill", C("carta")); });
    const l = livelloDi(sc, n);
    const righe = kit.aCapoPx(l.didascalia, PX.testo, G.didascalia.max).slice(0, 2);
    V.didascalia.replaceChildren(tx({ x: G.didascalia.x, y: G.didascalia.y, "font-size": PX.testo, fill: C("tenue") }, righe));
    return lv;
  }
  function disegnaIndicatori(valori) {
    sc.indicatori.forEach((ind, i) => {
      V.ind[i].pieno.style.setProperty("transform", `scaleX(${valori[i] / 100})`);
      V.ind[i].val.textContent = valori[i] ? riempi(T.valore, { v: valori[i] }) : " ";
    });
  }
  function aggiornaComandi() {
    const vis = new Set(s.vista === "decidi" ? ["decidi"] : s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    segLivello.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.v) === s.livello)));
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] ? String(s.scelte[id]) : "";
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, s.vista === "decidi" ? E.titolo_decidi : E.titolo_destra)];
    if (s.vista === "decidi") {
      const v = s.verificato ? riepilogo(sc, s.scelte) : null;
      const tutto = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${tutto ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, tutto ? v.sintesi : E.consegna_decidi)));
      if (v) figli.push(h("div", { class: "sa-casi" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `sa-caso ${r.esito}` }, r.testo))));
    } else {
      const l = livelloDi(sc, s.livello);
      figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, inCorsa ? E.in_corso : ultimo ? `${riempi(T.livello_n, { n: l.n })} · ${l.nome}: ${l.breve}` : E.in_attesa)));
    }
    figli.push(h("p", { class: "sa-nota" }, E.illustrativi), h("div", { class: "sa-regola" }, `${E.regola_titolo}: ${E.regola}`));
    destra.replaceChildren(...figli);
  }
  function chipScheda(i, n, ruolo, segno) {
    const x = sc.scenari[i];
    const r = postoScheda(i, n);
    const g = s_("g", {});
    g.append(s_("rect", { x: r.x0, y: r.y0, width: G.decidi.w, height: G.decidi.h, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo, ruolo === "dato" ? "tinta" : "testo"), "stroke-width": 2, "stroke-dasharray": n ? "none" : "5 4" }),
      tx({ x: r.x0 + 8, y: r.y0 + 17, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo === "dato" ? "inchiostro" : ruolo, "testo") }, x.sigla));
    if (segno) {
      const sg = s_("g", { transform: `translate(${r.x0 + G.decidi.w - 13},${r.y0 + G.decidi.h / 2})` });
      sg.append(s_("circle", { r: 8, fill: C(ruolo, "testo") }), s_("path", { d: SEGNO[segno], stroke: C("carta"), "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" }));
      g.append(sg);
    }
    return { g, r };
  }
  function disegnaDecidi() {
    V.decidi.replaceChildren();
    sc.scenari.forEach((x, i) => { if (s.scelte[x.id]) V.decidi.append(chipScheda(i, s.scelte[x.id], "dato").g); });
  }
  function disegnaFermo() {
    inCorsa = false;
    const decidi = s.vista === "decidi";
    vedi(V.spettro, !decidi);
    vedi(V.decidi, decidi);
    V.decidi.style.setProperty("display", decidi ? "inline" : "none");
    V.spettro.style.setProperty("display", decidi ? "none" : "inline");
    const n = decidi ? 5 : s.livello;
    disegnaRighello(decidi ? 0 : n);
    R.posiziona(V.cursore, { x: xTacca(decidi ? 1 : n), y: G.righello.y });
    vedi(V.cursore, !decidi);
    disegnaLavoro(s.livello);
    disegnaIndicatori(valoriMostrati);
    vedi(V.gettone, false);
    vedi(V.pacchetto, false);
    if (decidi) disegnaDecidi();
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  async function contaIndicatori() {
    const nuovi = indicatori(sc, s.livello).map((x) => x.valore);
    const da = valoriMostrati.slice();
    valoriMostrati = nuovi;
    const ok = await Promise.all(sc.indicatori.map((ind, i) => Promise.all([
      R.trasforma(V.ind[i].pieno, { transform: `scaleX(${nuovi[i] / 100})` }, { durata: sc.tempi.ms_indicatori }),
      R.contatore(V.ind[i].val, da[i], nuovi[i], { durata: sc.tempi.ms_indicatori, formatta: (v) => riempi(T.valore, { v }) }),
    ]).then((x) => x.every(Boolean))));
    return ok.every(Boolean);
  }
  async function corsaProcesso(lv) {
    vedi(V.gettone, true);
    for (let i = 0; i < lv.passi.length; i++) {
      const r = V.passi[i].r;
      const da = i === 0 ? V.inizioGettone : { x: (V.passi[i - 1].r.x0 + V.passi[i - 1].r.x1) / 2, y: G.binario_y };
      const a = { x: (r.x0 + r.x1) / 2, y: G.binario_y };
      if (!(await R.viaggia(V.gettone, kit.tracciato([{ linea: [da, a] }]), { durata: sc.tempi.ms_passo }))) return false;
      const p = lv.passi[i];
      V.passi[i].b.style.setProperty("stroke", C(p.ai ? "ragiona" : "neutro", "testo"));
      if (!(await R.pulsa(V.passi[i].b, { scala: 1.05 }))) return false;
      V.passi[i].b.style.setProperty("stroke", C(p.ai ? "ragiona" : "neutro"));
      if (!(await R.attendi(sc.tempi.ms_sosta))) return false;
    }
    return true;
  }
  async function corsaAgente(lv) {
    const A = G.agente;
    const da = { x: A.x + A.w / 2, y: A.y + A.h };
    vedi(V.pacchetto, true);
    for (let k = 0; k < lv.percorso.length; k++) {
      const i = sc.strumenti_agente.findIndex((t) => t.id === lv.percorso[k]);
      const r = V.strumenti[i].r;
      const a = { x: (r.x0 + r.x1) / 2, y: r.y0 };
      const tr = kit.tracciato([{ cubica: [da, { x: da.x, y: da.y + 14 }, { x: a.x, y: a.y - 16 }, a] }]);
      const freccia = s_("path", { d: tr.d, fill: "none", stroke: C("agente"), "stroke-width": 2.5, "stroke-dasharray": "6 5" });
      const m = tr.punto(0.55);
      const num = s_("g", {});
      num.append(s_("circle", { cx: m.x, cy: m.y, r: 10, fill: C("agente", "testo") }), tx({ x: m.x, y: m.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(k + 1)));
      V.frecce.append(freccia);
      if (!(await R.traccia(freccia, tr.lunghezza, { durata: D.media }))) return false;
      freccia.style.setProperty("stroke-dasharray", "6 5");
      V.frecce.append(num);
      R.posiziona(V.pacchetto, da);
      if (!(await R.viaggia(V.pacchetto, tr, { durata: sc.tempi.ms_passo }))) return false;
      V.strumenti[i].b.style.setProperty("stroke", C("azione"));
      V.strumenti[i].b.style.setProperty("fill", C("azione", "chiaro"));
      await R.pulsa(V.strumenti[i].b, { scala: 1.05 });
      if (!(await R.viaggia(V.pacchetto, tr, { da: 1, a: 0, durata: sc.tempi.ms_passo }))) return false;
    }
    vedi(V.pacchetto, false);
    return true;
  }
  async function corsaMulti(lv) {
    vedi(V.pacchetto, true);
    for (const m of lv.messaggi) {
      const a = V.agenti[m.da].r, b = V.agenti[m.a].r;
      const p0 = { x: (a.x0 + a.x1) / 2, y: a.y1 }, p1 = { x: (b.x0 + b.x1) / 2, y: b.y1 };
      const tr = kit.tracciato([{ cubica: [p0, { x: p0.x, y: p0.y + 40 }, { x: p1.x, y: p1.y + 40 }, p1] }]);
      R.posiziona(V.pacchetto, p0);
      if (!(await R.viaggia(V.pacchetto, tr, { durata: sc.tempi.ms_passo * 1.4 }))) return false;
      R.pulsa(V.agenti[m.a].b, { scala: 1.04 });
      V.note.replaceChildren();
      const xc = Math.min(VIEWBOX.w - 8 - limiti().nota.max / 2 - 8, Math.max(8 + limiti().nota.max / 2 + 8, p1.x));
      const n = R.nota(V.note, { x: xc, y: G.multi.y + G.multi.h + 28, testo: m.testo, ancora: "middle", max: limiti().nota.max, ruolo: "agente", maxRighe: 2 });
      if (!(await n.comparsa)) return false;
      if (!(await R.attendi(sc.tempi.ms_passo))) return false;
    }
    vedi(V.pacchetto, false);
    return true;
  }
  async function avvia() {
    R.annulla();
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    const lv = disegnaLavoro(s.livello);
    lancio += 1;
    const ok = await Promise.all([contaIndicatori(), lv.tipo === "processo" ? corsaProcesso(lv) : lv.tipo === "agente" ? corsaAgente(lv) : corsaMulti(lv)]);
    if (!ok.every(Boolean)) return false;
    inCorsa = false;
    ultimo = true;
    disegnaDestra();
    return true;
  }
  async function cambioLivello(prima) {
    R.annulla();
    disegnaFermo();
    // il cursore scorre sul righello e il disegno cambia con una dissolvenza
    disegnaRighello(prima);
    R.posiziona(V.cursore, { x: xTacca(prima), y: G.righello.y });
    const ok = await Promise.all([
      R.viaggia(V.cursore, kit.tracciato([{ linea: [{ x: xTacca(prima), y: G.righello.y }, { x: xTacca(s.livello), y: G.righello.y }] }]), { durata: sc.tempi.ms_cambio }),
      R.anima(V.spettro, [{ opacity: 0.25 }, { opacity: 1 }], { durata: sc.tempi.ms_cambio }),
    ]);
    if (!ok.every(Boolean)) return false;
    disegnaRighello(s.livello);
    const passi = V.passi.filter((x, i) => lavoro(sc, s.livello).tipo === "processo" && livelloDi(sc, s.livello).nodi_ai.includes(i) && !(livelloDi(sc, prima).nodi_ai || []).includes(i));
    for (const x of passi) R.pulsa(x.b, { scala: 1.08 });
    return avvia();
  }

  // ------------------------------------------------ «Decidi tu»
  async function scegli(id, n) {
    R.annulla();
    mostrati = Infinity;
    const i = sc.scenari.findIndex((x) => x.id === id);
    const prima = s.scelte[id] || 0;
    const scelte = { ...s.scelte };
    if (n) scelte[id] = n; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    disegnaFermo();
    if (!n) return true;
    // la scheda scivola dalla tacca di prima (o dal centro) a quella scelta
    const c = [...V.decidi.children][Object.keys(s.scelte).filter((k) => sc.scenari.findIndex((x) => x.id === k) < i).length];
    const da = postoScheda(i, prima || null), a = postoScheda(i, n);
    if (!c) return true;
    return R.anima(c, [{ transform: `translate(${da.x0 - a.x0}px, 0px)`, opacity: prima ? 1 : 0 }, { transform: "translate(0px, 0px)", opacity: 1 }], { durata: D.media, curva: kit.CURVE.muove });
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    mostrati = 0;
    disegnaFermo();
    const v = riepilogo(sc, s.scelte);
    V.decidi.replaceChildren();
    for (let i = 0; i < sc.scenari.length; i++) {
      const x = sc.scenari[i];
      const scelta = s.scelte[x.id] || null;
      const esito = v.righe[i].esito;
      const ruolo = esito === "giusto" ? "ok" : esito === "troppo" ? "avviso" : "errore";
      const fin = chipScheda(i, x.giusto, ruolo, esito === "giusto" ? "ok" : "no");
      V.decidi.append(fin.g);
      const da = postoScheda(i, scelta);
      if (!(await R.anima(fin.g, [{ transform: `translate(${da.x0 - fin.r.x0}px, 0px)` }, { transform: "translate(0px, 0px)" }], { durata: D.lunga, curva: kit.CURVE.muove }))) return false;
      if (esito !== "giusto") R.scuoti(fin.g);
      mostrati = i + 1;
      disegnaDestra();
    }
    mostrati = Infinity;
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    const prima = s.livello;
    Object.assign(s, diff);
    return cambioLivello(prima);
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    livelloDi(sc, nuovo.livello);
    if (typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: verificato non booleano");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const [id, n] of Object.entries(nuovo.scelte || {})) { if (!sc.scenari.some((x) => x.id === id)) throw new Error(`stato_animazione: scheda sconosciuta «${id}»`); livelloDi(sc, n); }
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) }, comandi: [...nuovo.comandi] });
    valoriMostrati = sc.indicatori.map(() => 0);
    lancio = 0;
    ultimo = null;
    mostrati = Infinity;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, avvia, controlla, scegli },
  };
}
