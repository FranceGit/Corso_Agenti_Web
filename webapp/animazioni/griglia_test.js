// Lezione interattiva "Il set di valutazione e i test di regressione" (P7.3), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). La scena è la griglia del set: una casella per caso,
// in tre famiglie (tipici, limite, avversari). «Avvia» fa passare lo scanner dell'agente sulle caselle, che diventano
// verdi o rosse una alla volta, e il contatore dei superati conta. I casi limite e avversari entrano volando dal
// cassetto; con le istruzioni accorciate tre caselle diventano rosse e pulsano «regressione»; con il set povero la
// regressione resta invisibile; la scheda arancione dalla produzione vola nel set come caso permanente e il set sale
// di versione. «Decidi tu»: quando si rilancia il set. Testi e numeri dallo scenario.

const COMPONENTE = "griglia_test";
const PASSI = ["set", "famiglie", "regressione", "produzione", "decidi"];
const SET = ["completo", "povero"];
const FAMIGLIE = ["tipico", "limite", "avversario"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26, codice: 15 };
const RUOLO_FAMIGLIA = { tipico: "identita_1", limite: "identita_2", avversario: "identita_3" };

const STILE = `
.lz-${COMPONENTE} .gt-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .gt-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .gt-scelta { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; margin: 2px 0; font-size: 14px; }
.lz-${COMPONENTE} .gt-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .gt-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .gt-righe .giusto, .lz-${COMPONENTE} .gt-righe .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .gt-righe .sbagliato, .lz-${COMPONENTE} .gt-righe .vuoto, .lz-${COMPONENTE} .gt-righe .ko { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .gt-caso { font-size: 14px; display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .gt-caso b { color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const tuttiICasi = (sc) => [...sc.casi, sc.caso_produzione];
export function caso(sc, id) {
  const c = tuttiICasi(sc).find((x) => x.id === id);
  if (!c) throw new Error(`caso sconosciuto: ${id}`);
  return c;
}
/** I casi nel set: i tipici sempre; limite e avversari se aggiunti (e non con il set povero); il caso della produzione se entrato. */
export function casiNelSet(sc, s) {
  const povero = s.set === "povero";
  return sc.casi.filter((c) => c.famiglia === "tipico" || (!povero && ((c.famiglia === "limite" && s.limite) || (c.famiglia === "avversario" && s.avversari))))
    .concat(s.produzione && !povero ? [sc.caso_produzione] : []);
}
export function versione(sc, s) { return sc.versione_iniziale + (s.produzione ? 1 : 0); }
/** Quale agente gira sul set nel passo: quello fragile (famiglie), quello con le istruzioni accorciate, quello in uso. */
export function agenteDel(s) {
  if (s.passo === "famiglie") return "fragile";
  if (s.passo === "regressione" && s.modifica) return "modificato";
  return "in_uso";
}
export function esitoCaso(sc, s, c) {
  const agente = agenteDel(s);
  if (agente === "fragile") return sc.fragile.includes(c.id) ? "ko" : "ok";
  if (agente === "modificato") return c.regredisce ? "regressione" : "ok";
  return c.fallisce ? "ko" : "ok";
}
export function rilancio(sc, s) {
  const casi = casiNelSet(sc, s).map((c) => ({ id: c.id, esito: esitoCaso(sc, s, c) }));
  const verdi = casi.filter((x) => x.esito === "ok").length;
  return { casi, verdi, rossi: casi.length - verdi, tot: casi.length, regressioni: casi.filter((x) => x.esito === "regressione").length };
}
export function copertura(sc, s) {
  const nel = casiNelSet(sc, s);
  return Object.fromEntries(FAMIGLIE.map((f) => [f, nel.filter((c) => c.famiglia === f).length]));
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (a) => sc.azioni.find((x) => x.id === a).nome;
  const righe = sc.ordine_situazioni.map((id, i) => {
    const q = sc.situazioni.find((x) => x.id === id);
    if (!q) throw new Error(`situazione sconosciuta: ${id}`);
    const scelta = s.scelte[id] || "";
    const esito = !scelta ? "vuoto" : scelta === q.migliore ? "giusto" : "sbagliato";
    return { id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(q.migliore), spiega: q.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    titolo_y: 26,
    famiglie: {
      tipico: { x: 16, colonne: 5 },
      limite: { x: 316, colonne: 2 },
      avversario: { x: 456, colonne: 2 },
    },
    etichetta_y: 60,
    casella: { y: 72, lato: 48, passo: 56 },
    scanner: { y0: 66, y1: 236 },
    istruzioni: { x: 16, y: 244, h: 28 },
    etichetta_regressione: { h: 22, sotto: 12 },
    cassetto: { x: 300, y: 240 },
    scheda: { x: 8, y: 278, w: 584, h: 74 },
    banda: { x: 8, y: 360, w: 584, h: 72 },
    situazione: { x: 8, y: 48, w: 584, h: 54, gap: 6, pillola_w: 150 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    scheda: { max: F.scheda.w - 24, px: PX.testo },
    situazione: { max: F.situazione.w - F.situazione.pillola_w - 70, righe: 2, px: PX.testo },
  };
}
/** Posto della casella di un caso: la sua famiglia e la sua posizione nell'elenco della famiglia (il caso della produzione per ultimo). */
export function postoCasella(sc, id) {
  const c = caso(sc, id);
  const fam = F.famiglie[c.famiglia];
  const della = tuttiICasi(sc).filter((x) => x.famiglia === c.famiglia);
  const k = della.findIndex((x) => x.id === id);
  const L = F.casella;
  return { x: fam.x + (k % fam.colonne) * L.passo, y: L.y + Math.floor(k / fam.colonne) * L.passo, w: L.lato, h: L.lato };
}
/** Etichetta comune delle regressioni: sotto la casella più bassa fra quelle indicate, centrata sulla loro colonna. */
export function postoEtichettaRegressione(sc, ids, kit, testo) {
  const q = ids.map((id) => postoCasella(sc, id));
  const w = kit.larghezzaStimata(riempi(testo, { n: ids.length }), PX.testo, { grassetto: true }) + 16;
  const x0 = Math.min(...q.map((r) => r.x)), x1 = Math.max(...q.map((r) => r.x + r.w));
  const y = Math.max(...q.map((r) => r.y + r.h)) + F.etichetta_regressione.sotto;
  return { x: Math.min(F.vb.w - 8 - w, (x0 + x1) / 2 - w / 2), y, w, h: F.etichetta_regressione.h };
}
export const riquadroSituazione = (i) => ({ x: F.situazione.x, y: F.situazione.y + i * (F.situazione.h + F.situazione.gap), w: F.situazione.w, h: F.situazione.h });
export function geometriaEtichette(sc, kit) {
  const out = [];
  const T = sc.testi;
  out.push({ id: "titolo", x: 16, y: F.titolo_y, anchor: "start", testo: riempi(T.titolo_set, { v: sc.versione_iniziale + 1 }), px: PX.titolo, grassetto: true, vista: "griglia" });
  out.push({ id: "contatore", x: F.vb.w - 14, y: F.titolo_y, anchor: "end", testo: riempi(T.superati, { n: 19, tot: 19 }), px: PX.titolo, grassetto: true, vista: "griglia" });
  for (const f of sc.famiglie) out.push({ id: `famiglia_${f.id}`, x: F.famiglie[f.id].x, y: F.etichetta_y, anchor: "start", testo: riempi(T.famiglia_n, { famiglia: f.nome, n: 10 }), px: PX.testo, grassetto: true, vista: "griglia" });
  for (const c of tuttiICasi(sc)) {
    const r = postoCasella(sc, c.id);
    out.push({ id: `codice_${c.id}`, x: r.x + r.w / 2, y: r.y + 19, anchor: "middle", testo: c.codice, px: PX.codice, grassetto: true, vista: "griglia", riquadro: r });
  }
  const I = F.istruzioni;
  out.push({ id: "istruzioni_v1", gruppo: "v1", alt: "istr", x: I.x + 12, y: I.y + 19, anchor: "start", testo: sc.etichette.istruzioni_v1, px: PX.testo, grassetto: true, vista: "griglia" });
  out.push({ id: "istruzioni_v2", gruppo: "v2", alt: "istr", x: I.x + 12, y: I.y + 19, anchor: "start", testo: sc.etichette.istruzioni_v2, px: PX.testo, grassetto: true, vista: "griglia" });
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
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const nomeFamiglia = (f) => sc.famiglie.find((x) => x.id === f).nome;
  const nomeAzione = (a) => sc.azioni.find((x) => x.id === a).nome;
  const tutti = tuttiICasi(sc);

  const s = { passo: PASSI[0], limite: false, avversari: false, set: "completo", modifica: false, produzione: false, scelte: {} };
  let esiti = {};       // id -> "ok" | "ko" | "regressione" (dopo un rilancio)
  let aperto = null;
  let verificato = false;
  let esito = null;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const intLimite = interruttore(E.aggiungi_limite, (v) => aggiungiFamiglia("limite", v));
  const intAvv = interruttore(E.aggiungi_avversari, (v) => aggiungiFamiglia("avversari", v));
  const segSet = segmentato(E.composizione, SET, (v) => E[`set_${v}`], (v) => cambiaSet(v));
  const gruppi = {
    set: h("div", { class: "gt-gruppo" }, btn(E.avvia, () => rilancia(), true)),
    famiglie: h("div", { class: "gt-gruppo" }, intLimite.nodo, intAvv.nodo, btn(E.avvia, () => rilancia(), true)),
    regressione: h("div", { class: "gt-gruppo" }, segSet.nodo, btn(E.rilancia, () => rilancia(), true)),
    produzione: h("div", { class: "gt-gruppo" }, btn(E.pollice, () => pollice()), btn(E.rilancia, () => rilancia(), true)),
    decidi: h("div", { class: "gt-gruppo" }),
  };
  const tendine = {};
  sc.ordine_situazioni.forEach((id, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.azioni.map((a) => h("option", { value: a.id }, a.nome)));
    tendine[id] = sel;
    gruppi.decidi.append(h("label", { class: "gt-scelta" }, h("span", {}, riempi(E.situazione_n, { n: i + 1 })), sel));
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
  const V = {};
  V.titolo = etId("titolo")[0];
  V.contatore = tx({ x: F.vb.w - 14, y: F.titolo_y, "text-anchor": "end", "font-size": PX.titolo, "font-weight": 700, fill: C("tenue") }, "");
  V.famiglie = Object.fromEntries(sc.famiglie.map((f) => [f.id, etId(`famiglia_${f.id}`, { fill: C(RUOLO_FAMIGLIA[f.id], "testo") })[0]]));
  // posti vuoti tratteggiati di tutte le caselle possibili
  V.posti = s_("g", {}, ...tutti.map((c) => { const r = postoCasella(sc, c.id); return s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 9, fill: "none", stroke: C("linea"), "stroke-width": 1.5, "stroke-dasharray": "4 4" }); }));
  V.caselle = Object.fromEntries(tutti.map((c) => {
    const r = postoCasella(sc, c.id);
    const ruolo = RUOLO_FAMIGLIA[c.famiglia];
    const box = s_("rect", { class: "ka-bordo-fuoco", x: 0, y: 0, width: r.w, height: r.h, rx: 9, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 });
    const segno = s_("g", {});
    const interno = s_("g", {}, box, tx({ x: r.w / 2, y: 19, "text-anchor": "middle", "font-size": PX.codice, "font-weight": 700, fill: C(ruolo, "testo") }, c.codice), segno);
    const g = s_("g", {}, interno);
    R.posiziona(g, { x: r.x, y: r.y });
    R.cliccabile(g, riempi(E.apri_caso, { nome: c.nome }), () => apri(c.id));
    return [c.id, { g, interno, box, segno, r, ruolo }];
  }));
  V.caselleG = s_("g", {}, ...Object.values(V.caselle).map((x) => x.g));
  V.scanner = s_("g", { opacity: 0 }, s_("rect", { x: -3, y: F.scanner.y0, width: 6, height: F.scanner.y1 - F.scanner.y0, rx: 3, fill: C("agente") }),
    s_("circle", { cx: 0, cy: F.scanner.y0 - 2, r: 7, fill: C("agente") }));
  const scannerRiposo = { x: F.famiglie.tipico.x + F.casella.lato / 2, y: 0 };
  R.posiziona(V.scanner, scannerRiposo);
  V.etichette = s_("g", {});
  V.fili = s_("g", {});
  // istruzioni in uso
  const I = F.istruzioni;
  const wv1 = kit.larghezzaStimata(E.istruzioni_v1, PX.testo, { grassetto: true }) + 24;
  const wv2 = kit.larghezzaStimata(E.istruzioni_v2, PX.testo, { grassetto: true }) + 24;
  V.v1 = s_("g", {}, s_("rect", { x: I.x, y: I.y, width: wv1, height: I.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 1.5 }), ...etId("istruzioni_v1", { fill: C("agente", "testo") }));
  V.v2 = s_("g", { opacity: 0 }, s_("rect", { x: I.x, y: I.y, width: wv2, height: I.h, rx: 14, fill: C("avviso", "chiaro"), stroke: C("avviso"), "stroke-width": 1.5 }), ...etId("istruzioni_v2", { fill: C("avviso", "testo") }));
  // scheda del caso aperto / scheda della produzione
  const sk = F.scheda;
  V.schedaBox = s_("rect", { x: sk.x, y: sk.y, width: sk.w, height: sk.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.schedaTesti = s_("g", {});
  V.scheda = s_("g", {}, V.schedaBox, V.schedaTesti);
  V.produzione = s_("g", { opacity: 0 });
  V.vistaGriglia = s_("g", {}, V.titolo, V.contatore, ...Object.values(V.famiglie), V.posti, V.fili, V.caselleG, V.scanner, V.etichette, V.v1, V.v2, V.scheda, V.produzione);

  // --- decidi
  V.situazioni = sc.ordine_situazioni.map((id, i) => {
    const q = sc.situazioni.find((x) => x.id === id);
    const r = riquadroSituazione(i);
    const righe = kit.aCapoPx(q.testo, PX.testo, limiti().situazione.max);
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const pillola = s_("g", {});
    const segno = s_("g", {});
    const g = s_("g", {}, box, s_("circle", { cx: r.x + 22, cy: r.y + r.h / 2, r: 13, fill: C("inchiostro") }),
      tx({ x: r.x + 22, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(i + 1)),
      tx({ x: r.x + 46, y: r.y + (righe.length === 1 ? 32 : 22), "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro") }, righe), pillola, segno);
    return { id, g, box, pillola, segno, r };
  });
  V.vistaDecidi = s_("g", {}, ...V.situazioni.map((x) => x.g));

  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.banda = s_("g", {});
  cam.append(V.vistaGriglia, V.vistaDecidi, V.bandaFondo, V.banda);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.banda.replaceChildren();
    V.bandaFondo.style.setProperty("stroke", ruolo && ruolo !== "neutro" ? C(ruolo) : C("linea"));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max);
    if (righe.length > L.righe) throw new Error(`banda: «${testo}» supera ${L.righe} righe`);
    V.banda.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 41 : 30), "font-size": L.px, "font-weight": 500, fill: C("inchiostro") }, righe));
    R.anima(V.banda, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviScheda(righe, ruolo) {
    V.schedaTesti.replaceChildren();
    V.schedaBox.style.setProperty("stroke", ruolo ? C(ruolo) : C("linea"));
    righe.forEach((r, k) => V.schedaTesti.append(tx({ x: sk.x + 12, y: sk.y + 22 + k * 22, "font-size": k === 0 ? PX.nome : PX.testo, "font-weight": k === 0 ? 700 : 500, fill: k === 0 ? C("inchiostro") : C(r.ruolo || "inchiostro", r.ruolo ? "testo" : "tinta") }, r.testo || r)));
  }
  function segnaCasella(id, stato) {
    const x = V.caselle[id];
    x.segno.replaceChildren();
    const L = F.casella.lato;
    const cx = L / 2, cy = 34;
    if (!stato) { x.box.style.setProperty("fill", C(x.ruolo, "chiaro")); x.box.style.setProperty("stroke", C(x.ruolo)); return; }
    const ok = stato === "ok";
    const ruolo = ok ? "ok" : "errore";
    x.box.style.setProperty("fill", C(ruolo, ok ? "chiaro" : "chiaro"));
    x.box.style.setProperty("stroke", C(ruolo, "testo"));
    x.segno.append(s_("path", { d: ok ? `M${cx - 6},${cy} l4,4 l8,-9` : `M${cx - 5},${cy - 5} l10,10 M${cx + 5},${cy - 5} l-10,10`, fill: "none", stroke: C(ruolo, "testo"), "stroke-width": 3, "stroke-linecap": "round" }));
  }
  function disegnaGriglia() {
    const nel = new Set(casiNelSet(sc, s).map((c) => c.id));
    for (const c of tutti) {
      const x = V.caselle[c.id];
      x.g.style.setProperty("display", nel.has(c.id) ? "inline" : "none");
      segnaCasella(c.id, esiti[c.id]);
    }
    V.posti.childNodes.forEach((p, i) => p.style.setProperty("display", tutti[i].id === sc.caso_produzione.id && !s.produzione ? "none" : "inline"));
    const cop = copertura(sc, s);
    for (const f of FAMIGLIE) { V.famiglie[f].textContent = riempi(T.famiglia_n, { famiglia: nomeFamiglia(f), n: cop[f] }); V.famiglie[f].style.setProperty("opacity", cop[f] ? "1" : "0.55"); }
    V.titolo.textContent = riempi(T.titolo_set, { v: versione(sc, s) });
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (verificato) {
        const v = verifica(sc, s);
        figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
        figli.push(h("div", { class: "gt-righe" }, ...v.righe.map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${esito ? esito.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, esito ? esito.testo : E.attesa)));
      if (aperto) {
        const c = caso(sc, aperto);
        const righe = [[E.richiesta, c.richiesta], [E.atteso, c.atteso], [E.strumenti, c.strumenti.map((x) => sc.nomi_strumenti[x]).join(", ")]];
        if (esiti[aperto] && esiti[aperto] !== "ok" && c.effettivo) righe.push([E.ottenuto, c.effettivo]);
        figli.push(h("h4", {}, `${c.codice} · ${c.nome}`), h("div", { class: "gt-caso" }, ...righe.map(([t, x]) => h("div", {}, h("b", {}, `${t}: `), x))));
      }
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    intLimite.inp.checked = s.limite;
    intAvv.inp.checked = s.avversari;
    segSet.g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === s.set)));
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  /** Ogni casella al suo posto (un volo interrotto da un altro comando non lascia caselle a metà strada). */
  function riposiziona() {
    for (const c of tutti) { const r = postoCasella(sc, c.id); R.posiziona(V.caselle[c.id].g, { x: r.x, y: r.y }); }
  }
  function contatoreAttesa() {
    V.contatore.textContent = riempi(T.superati_attesa, { tot: casiNelSet(sc, s).length });
    V.contatore.style.setProperty("fill", C("tenue"));
  }
  function fermo() {
    R.annulla();
    esiti = {};
    aperto = null;
    esito = null;
    V.etichette.replaceChildren();
    V.fili.replaceChildren();
    V.scanner.setAttribute("opacity", "0");
    V.scanner.style.removeProperty("opacity");
    R.posiziona(V.scanner, scannerRiposo);
    const decidi = s.passo === "decidi";
    V.vistaGriglia.style.setProperty("display", decidi ? "none" : "inline");
    V.vistaDecidi.style.setProperty("display", decidi ? "inline" : "none");
    for (const c of tutti) { const r = postoCasella(sc, c.id); R.posiziona(V.caselle[c.id].g, { x: r.x, y: r.y }); V.caselle[c.id].g.style.removeProperty("opacity"); V.caselle[c.id].box.style.setProperty("stroke-width", "2"); }
    disegnaGriglia();
    contatoreAttesa();
    V.v1.setAttribute("opacity", s.modifica ? "0" : "1");
    V.v2.setAttribute("opacity", s.modifica ? "1" : "0");
    V.produzione.setAttribute("opacity", "0");
    V.produzione.replaceChildren();
    V.scheda.style.setProperty("display", "inline");
    if (s.passo === "produzione" && !s.produzione) disegnaProduzione();
    else scriviScheda([E.scheda_invito], null);
    segnaSituazioni(null);
    const banda = { set: E.banda_set, famiglie: E.banda_famiglie, regressione: E.banda_regressione, produzione: s.produzione ? E.banda_produzione_dentro : E.banda_produzione, decidi: E.banda_decidi }[s.passo];
    scriviBanda(banda, "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ il rilancio: lo scanner passa sulle caselle
  async function rilancia() {
    if (s.passo === "decidi") return;
    R.annulla();
    esiti = {};
    V.etichette.replaceChildren();
    disegnaGriglia();
    V.fili.replaceChildren();
    riposiziona();
    const gen = R.generazione;
    const r = rilancio(sc, s);
    const ordine = [...r.casi].sort((a, b) => postoCasella(sc, a.id).x - postoCasella(sc, b.id).x || postoCasella(sc, a.id).y - postoCasella(sc, b.id).y);
    scriviBanda(riempi(T.parte_rilancio, { tot: r.tot, agente: E[`agente_${agenteDel(s)}`] }), "agente");
    V.scanner.setAttribute("opacity", "1");
    V.contatore.style.setProperty("fill", C("inchiostro"));
    let verdi = 0;
    let fatti = 0;
    let x0 = postoCasella(sc, ordine[0].id).x - 10;
    R.posiziona(V.scanner, { x: x0, y: 0 });
    for (const c of ordine) {
      const q = postoCasella(sc, c.id);
      const x1 = q.x + q.w / 2;
      if (x1 !== x0) {
        if (!(await R.viaggia(V.scanner, kit.tracciato([{ linea: [{ x: x0, y: 0 }, { x: x1, y: 0 }] }]), { durata: Math.max(D.breve, (x1 - x0) * 3) }))) return;
        x0 = x1;
      }
      esiti[c.id] = c.esito;
      segnaCasella(c.id, c.esito);
      fatti += 1;
      if (c.esito === "ok") { verdi += 1; R.pulsa(V.caselle[c.id].interno, { scala: 1.08 }); }
      else R.scuoti(V.caselle[c.id].g);
      V.contatore.textContent = riempi(T.superati, { n: verdi, tot: fatti });
      if (!(await R.attendi(D.riga))) return;
    }
    if (gen !== R.generazione) return;
    V.contatore.textContent = riempi(T.superati, { n: r.verdi, tot: r.tot });
    await R.anima(V.scanner, [{ opacity: 1 }, { opacity: 0 }], { durata: D.breve });
    // le regressioni pulsano, legate da un filo all'etichetta sotto la loro colonna
    const regr = r.casi.filter((x) => x.esito === "regressione");
    if (regr.length) {
      const et = postoEtichettaRegressione(sc, regr.map((x) => x.id), kit, E.regressione);
      for (const c of regr) {
        const q = postoCasella(sc, c.id);
        V.fili.append(s_("line", { x1: q.x + q.w / 2, y1: q.y + q.h / 2, x2: et.x + et.w / 2, y2: et.y, stroke: C("errore"), "stroke-width": 2 }));
        R.pulsa(V.caselle[c.id].interno, { scala: 1.12 });
      }
      V.etichette.append(s_("rect", { x: et.x, y: et.y, width: et.w, height: et.h, rx: 11, fill: C("errore", "testo") }),
        tx({ x: et.x + et.w / 2, y: et.y + 16, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, riempi(E.regressioni_n, { n: regr.length })));
    }
    const testo = sintesiRilancio(r);
    scriviBanda(testo, r.rossi ? "errore" : s.set === "povero" && s.modifica ? "avviso" : "ok");
    esito = { testo, classe: r.rossi ? "male" : s.set === "povero" && s.modifica ? "avviso" : "ok" };
    disegnaDestra();
  }
  function sintesiRilancio(r) {
    if (s.passo === "famiglie") return r.rossi ? riempi(T.fragile_scoperto, { n: r.rossi, tot: r.tot }) : riempi(T.fragile_promosso, { tot: r.tot });
    if (s.passo === "regressione") return s.set === "povero" ? T.povero_cieco : riempi(r.regressioni === 1 ? T.regressioni_1 : T.regressioni, { n: r.regressioni, verdi: r.verdi, tot: r.tot });
    if (s.passo === "produzione") return s.produzione ? T.produzione_rossa : riempi(T.tutto_verde, { tot: r.tot });
    return riempi(T.tutto_verde, { tot: r.tot });
  }

  // ------------------------------------------------ famiglie: i casi entrano dal cassetto
  async function aggiungiFamiglia(chiave, v) {
    s[chiave] = v;
    aggiornaComandi();
    if (s.passo !== "famiglie") return;
    R.annulla();
    esiti = {};
    V.etichette.replaceChildren();
    V.fili.replaceChildren();
    riposiziona();
    disegnaGriglia();
    contatoreAttesa();
    const fam = chiave === "limite" ? "limite" : "avversario";
    const lista = sc.casi.filter((c) => c.famiglia === fam);
    const testo = v ? riempi(T.entrano, { famiglia: nomeFamiglia(fam), n: lista.length }) : riempi(T.escono, { famiglia: nomeFamiglia(fam) });
    scriviBanda(testo, v ? "dato" : "neutro");
    esito = { testo, classe: "neutro" };
    disegnaDestra();
    if (!v) return;
    const da = { x: F.cassetto.x, y: F.cassetto.y };
    await Promise.all(lista.map((c, k) => {
      const r = postoCasella(sc, c.id);
      R.posiziona(V.caselle[c.id].g, da);
      return R.attendi(k * D.breve).then((ok) => ok && R.viaggia(V.caselle[c.id].g, kit.tracciato([{ cubica: [da, { x: da.x, y: da.y - 80 }, { x: r.x, y: r.y + 60 }, { x: r.x, y: r.y }] }]), { durata: D.viaggio }));
    }));
  }
  function cambiaSet(v) {
    s.set = v;
    fermo();
    if (v === "povero") scriviBanda(T.set_povero_scelto, "avviso");
  }

  // ------------------------------------------------ produzione: il pollice giù
  function disegnaProduzione() {
    V.scheda.style.setProperty("display", "none");
    const c = sc.caso_produzione;
    V.produzione.replaceChildren(s_("rect", { x: sk.x, y: sk.y, width: sk.w, height: sk.h, rx: 12, fill: C("avviso", "chiaro"), stroke: C("avviso"), "stroke-width": 2 }),
      // il pollice verso il basso
      s_("path", { d: `M${sk.x + 24},${sk.y + 22} h10 v20 h-10 z M${sk.x + 36},${sk.y + 22} h14 q6,0 5,6 l-3,14 q-1,4 -6,4 h-4 l2,10 q1,6 -5,6 l-8,-16 z`, fill: C("avviso", "testo") }),
      tx({ x: sk.x + 70, y: sk.y + 26, "font-size": PX.nome, "font-weight": 700, fill: C("avviso", "testo") }, E.dalla_produzione),
      tx({ x: sk.x + 70, y: sk.y + 50, "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro") }, kit.aCapoPx(c.effettivo, PX.testo, sk.w - 84)));
    V.produzione.setAttribute("opacity", "1");
    R.posiziona(V.produzione, { x: 0, y: 0 });
  }
  async function pollice() {
    if (s.passo !== "produzione" || s.produzione) return;
    R.annulla();
    const gen = R.generazione;
    const c = sc.caso_produzione;
    const r = postoCasella(sc, c.id);
    scriviBanda(T.pollice, "avviso");
    // la scheda si stringe e vola nel posto del nuovo caso
    const da = { x: 0, y: 0 };
    const a = { x: r.x - sk.x, y: r.y - sk.y };
    const ok = await R.anima(V.produzione, [{ transform: "translate(0px, 0px)", opacity: 1 }, { transform: `translate(${a.x}px, ${a.y}px)`, opacity: 0.2 }], { durata: D.lunga, curva: kit.CURVE.muove });
    if (!ok || gen !== R.generazione) return;
    V.produzione.replaceChildren();
    V.produzione.style.removeProperty("opacity");
    V.produzione.setAttribute("opacity", "0");
    R.posiziona(V.produzione, da);
    s.produzione = true;
    esiti = {};
    disegnaGriglia();
    V.scheda.style.setProperty("display", "inline");
    scriviScheda([`${c.codice} · ${c.nome}`, { testo: `${E.atteso}: ${c.atteso}` }], "avviso");
    R.pulsa(V.caselle[c.id].interno, { scala: 1.2 });
    const vprima = versione(sc, s) - 1;
    await R.contatore(V.titolo, vprima, versione(sc, s), { durata: D.lunga, formatta: (v) => riempi(T.titolo_set, { v }) });
    contatoreAttesa();
    const testo = riempi(T.versione_su, { v: versione(sc, s) });
    scriviBanda(testo, "ok");
    esito = { testo, classe: "ok" };
    aperto = c.id;
    disegnaDestra();
  }

  // ------------------------------------------------ apri un caso
  function apri(id) {
    if (s.passo === "decidi") return;
    aperto = id;
    const c = caso(sc, id);
    for (const [k, x] of Object.entries(V.caselle)) x.box.style.setProperty("stroke-width", k === id ? "4" : "2");
    R.pulsa(V.caselle[id].interno, { scala: 1.1 });
    const righe = [`${c.codice} · ${c.nome}`, { testo: `${E.atteso}: ${c.breve_atteso}` }];
    const e = esiti[id];
    if (e && e !== "ok" && c.breve_effettivo) righe.push({ testo: `${E.ottenuto}: ${c.breve_effettivo}`, ruolo: "errore" });
    if (s.passo === "produzione" && !s.produzione) return disegnaDestra();
    V.scheda.style.setProperty("display", "inline");
    scriviScheda(righe, e ? (e === "ok" ? "ok" : "errore") : RUOLO_FAMIGLIA[c.famiglia]);
    disegnaDestra();
  }

  // ------------------------------------------------ decidi
  function segnaSituazioni(animaId) {
    const v = verificato ? verifica(sc, s) : null;
    for (const d of V.situazioni) {
      const scelta = s.scelte[d.id];
      d.pillola.replaceChildren();
      d.segno.replaceChildren();
      d.box.style.setProperty("stroke", C("linea"));
      if (scelta) {
        const W = F.situazione.pillola_w;
        const x = d.r.x + d.r.w - W - 10, y = d.r.y + (d.r.h - 26) / 2;
        const ruolo = { rilancia: "agente", aggiungi: "avviso", non_serve: "neutro" }[scelta];
        d.pillola.append(s_("rect", { x, y, width: W, height: 26, rx: 13, fill: C(ruolo, "chiaro"), stroke: C(ruolo, ruolo === "neutro" ? "testo" : "tinta"), "stroke-width": 1.5 }),
          tx({ x: x + W / 2, y: y + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, sc.azioni.find((a) => a.id === scelta).breve));
        if (animaId === d.id) R.anima(d.pillola, [{ opacity: 0, transform: "translate(30px, 0px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media });
      }
      const riga = v && v.righe.find((r) => r.id === d.id);
      if (riga) {
        const ruolo = riga.esito === "giusto" ? "ok" : "errore";
        d.box.style.setProperty("stroke", C(ruolo, "testo"));
        const cx = d.r.x + d.r.w - F.situazione.pillola_w - 30, cy = d.r.y + d.r.h / 2;
        d.segno.append(s_("circle", { cx, cy, r: 10, fill: C(ruolo, "testo") }),
          s_("path", { d: ruolo === "ok" ? `M${cx - 5},${cy} l3,4 l7,-8` : `M${cx - 4},${cy - 4} l8,8 M${cx + 4},${cy - 4} l-8,8`, fill: "none", stroke: C("carta"), "stroke-width": 2.5 }));
        if (ruolo === "ok") R.pulsa(d.g, { scala: 1.02 }); else R.scuoti(d.g);
      }
    }
  }
  function scegli(id, v) {
    if (v && !sc.azioni.some((a) => a.id === v)) throw new Error(`azione sconosciuta: ${v}`);
    const scelte = { ...s.scelte };
    if (v) scelte[id] = v; else delete scelte[id];
    s.scelte = scelte;
    verificato = false;
    if (s.passo !== "decidi") return;
    segnaSituazioni(id);
    disegnaDestra();
  }
  function controlla() {
    if (s.passo !== "decidi") return;
    verificato = true;
    segnaSituazioni(null);
    const v = verifica(sc, s);
    scriviBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
    disegnaDestra();
  }

  // ------------------------------------------------ stato
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    for (const k of ["limite", "avversari", "modifica", "produzione"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!SET.includes(nuovo.set)) throw new Error(`stato_animazione: set «${nuovo.set}»`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.situazioni.some((q) => q.id === id)) throw new Error(`stato_animazione: situazione sconosciuta «${id}»`);
      if (!sc.azioni.some((a) => a.id === v)) throw new Error(`stato_animazione: azione «${v}»`);
    }
    Object.assign(s, nuovo);
    verificato = false;
    fermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, rilancia, pollice, controlla, regia: R, nomeAzione },
  };
}
