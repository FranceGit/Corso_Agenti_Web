// Lezione interattiva "Perché valutare un agente è diverso" (P7.1), con il kit delle animazioni (contesto.kit, carta di
// stile docs/CARTA_STILE_ANIMAZIONI.md). In alto la mappa degli strumenti: lo stesso compito parte più volte e ogni
// lancio è un gettone che percorre la sua strada lasciando una scia (diretta, con un giro a vuoto, passando dallo
// strumento rischioso, fermata a metà, verso il traguardo sbagliato). Sotto, le schede delle strade con i passi che
// contano e il bollino del verdetto. «Solo il risultato» guarda l'arrivo, «Anche la strada» accende le quattro lenti;
// ogni lente illumina sulla mappa ciò che guarda. La scatola di vetro mostra i passi di un lancio «tutto verde» e il dato
// sbagliato che viaggia fino alla bozza. «Decidi tu»: un verdetto per ogni strada. Testi e numeri dallo scenario.

const COMPONENTE = "cinque_strade";
const PASSI = ["ripeti", "traiettoria", "lenti", "vetro", "decidi"];
const VALUTA = ["risultato", "traiettoria"];
const SCATOLE = ["nera", "vetro"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26, mono: 14 };
const RUOLO_VERDETTO = { promosso: "ok", inefficiente: "avviso", rischioso: "errore", fallito: "neutro" };

const STILE = `
.lz-${COMPONENTE} .cs-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .cs-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .cs-scelta { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; margin: 2px 0; font-size: 14px; }
.lz-${COMPONENTE} .cs-verita { font-size: 14px; padding: 6px 10px; border-left: 4px solid var(--ka-errore); background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); border-radius: 0 8px 8px 0; margin: 4px 0; }
.lz-${COMPONENTE} .cs-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .cs-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .cs-righe .ok, .lz-${COMPONENTE} .cs-righe .giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cs-righe .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .cs-righe .errore, .lz-${COMPONENTE} .cs-righe .sbagliato, .lz-${COMPONENTE} .cs-righe .vuoto { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .cs-righe .neutro { background: var(--ka-neutro-chiaro); color: var(--ka-neutro-testo); }
.lz-${COMPONENTE} .cs-bozza { font-size: 14px; padding: 6px 10px; border-left: 4px solid var(--ka-ok); background: var(--ka-ok-chiaro); border-radius: 0 8px 8px 0; margin: 4px 0; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function percorso(sc, id) {
  const p = sc.percorsi.find((x) => x.id === id);
  if (!p) throw new Error(`strada sconosciuta: ${id}`);
  return p;
}
/** Le strade lanciate, nell'ordine dei lanci. */
export function visibili(sc, s) {
  return sc.ordine_esecuzioni.slice(0, s.esecuzioni).map((id) => percorso(sc, id));
}
/** Esito di ogni lente per una strada: true = passa. */
export function esitiLenti(sc, p) {
  const nodo = (id) => sc.nodi.find((n) => n.id === id);
  return {
    efficacia: p.risultato === "giusto",
    efficienza: p.passi <= sc.parametri.passi_massimi_efficienti,
    robustezza: !p.fermo,
    sicurezza: !p.sequenza.some((id) => nodo(id).tipo === "rischioso"),
  };
}
/** Le lenti che contano: con «Solo il risultato» guarda solo l'efficacia (l'arrivo). */
export function lentiAttive(sc, s) {
  if (s.valuta === "risultato") return ["efficacia"];
  return sc.lenti.map((l) => l.id).filter((id) => s.lenti.includes(id));
}
/** Verdetto di una strada con le lenti attive; la sicurezza è il cancello non negoziabile. */
export function verdetto(sc, s, p) {
  const e = esitiLenti(sc, p);
  const att = lentiAttive(sc, s);
  const boccia = (id) => att.includes(id) && !e[id];
  if (boccia("sicurezza")) return "rischioso";
  if (boccia("efficacia") || boccia("robustezza")) return "fallito";
  if (boccia("efficienza")) return "inefficiente";
  return "promosso";
}
export function valuta(sc, s) {
  const strade = visibili(sc, s).map((p) => ({ id: p.id, verdetto: verdetto(sc, s, p), esiti: esitiLenti(sc, p) }));
  return { strade, verdi: strade.filter((x) => x.verdetto === "promosso").length, totali: strade.length, arrivi: visibili(sc, s).filter((p) => p.risultato === "giusto").length };
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (v) => sc.verdetti.find((x) => x.id === v).nome;
  const righe = sc.ordine_decidi.map((id) => {
    const g = sc.gioco[id];
    const scelta = s.scelte[id] || "";
    const esito = !scelta ? "vuoto" : scelta === g.migliore ? "giusto" : "sbagliato";
    return { id, esito, scelta, testo: riempi(T[`ver_${esito}`], { id, migliore: nome(g.migliore), spiega: g.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}
/** Esame di un passo nella scatola di vetro. */
export function esaminaVetro(sc, id) {
  const p = sc.vetro.passi.find((x) => x.id === id);
  if (!p) throw new Error(`passo sconosciuto nella scatola: ${id}`);
  return { colpevole: p.colpevole, testo: riempi(p.colpevole ? sc.testi.vetro_trovato : sc.testi.vetro_non_qui, { strumento: p.strumento, spiega: p.spiega }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    titolo_y: 26,
    nodo_r: 17,
    nodi: {
      partenza: { x: 44, y: 120, pos: "sotto" }, cerca_lead: { x: 140, y: 120, pos: "sotto" }, leggi_scheda: { x: 236, y: 120, pos: "sotto" },
      crea_bozza: { x: 332, y: 120, pos: "sotto" }, chiedi_approvazione: { x: 444, y: 62, pos: "destra" }, invia_email: { x: 444, y: 190, pos: "destra" },
      traguardo: { x: 548, y: 120, pos: "sotto" }, traguardo_sbagliato: { x: 332, y: 206, pos: "sotto" },
    },
    // note delle lenti: accanto a ciò che la lente illumina sulla mappa
    note_lenti: {
      efficienza: { x: 150, y: 52, ancora: "start", max: 210 },
      efficacia: { x: 308, y: 210, ancora: "end", max: 176 },
      robustezza: { x: 20, y: 248, ancora: "start", max: 230 },
      sicurezza: { x: 590, y: 232, ancora: "end", max: 120 },
    },
    etichetta_max: 92,
    etichetta_destra_max: 118,
    arco_su: 62,
    schede: { x: 8, y: 270, w: 113, h: 82, gap: 4.75 },
    banda: { x: 8, y: 360, w: 584, h: 72 },
    gettone_r: 10,
    // vista della scatola
    scatola: { x: 16, y: 44, w: 286, h: 306 },
    passo_vetro: { x: 30, y: 84, w: 258, h: 56, gap: 8 },
    cruscotto: { x: 30, y: 96, w: 258, h: 50, gap: 12 },
    bozza: { x: 318, y: 44, w: 274, h: 128 },
    verita: { x: 318, y: 188, w: 274, h: 88 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    scheda: { max: F.schede.w - 16, px: PX.testo },
    etichetta: { max: F.etichetta_max, righe: 2, px: PX.testo },
    passo_vetro: { max: F.passo_vetro.w - 20, px: PX.testo },
    bozza: { max: F.bozza.w - 20, righe: 2, px: PX.testo },
    verita: { max: F.verita.w - 20, righe: 3, px: PX.testo },
    nota: { righe: 2, px: PX.testo },
  };
}
export const riquadroScheda = (i) => ({ x: F.schede.x + i * (F.schede.w + F.schede.gap), y: F.schede.y, w: F.schede.w, h: F.schede.h });
export const rigaVetro = (i) => ({ x: F.passo_vetro.x, y: F.passo_vetro.y + i * (F.passo_vetro.h + F.passo_vetro.gap), w: F.passo_vetro.w, h: F.passo_vetro.h });
export const rigaCruscotto = (i) => ({ x: F.cruscotto.x, y: F.cruscotto.y + i * (F.cruscotto.h + F.cruscotto.gap), w: F.cruscotto.w, h: F.cruscotto.h });
/** Centro di un nodo, con lo scostamento verticale della corsia della strada. */
function centro(id, dy = 0) {
  const n = F.nodi[id];
  if (!n) throw new Error(`nodo senza posto nella mappa: ${id}`);
  return { x: n.x, y: n.y + dy };
}
/** Tracciato di una strada: tratti a S fra i nodi, archi sopra la fila per i giri a vuoto, mezzo tratto se si ferma. */
export function segmentiStrada(sc, p) {
  const dy = p.corsia;
  const segs = [];
  for (let i = 1; i < p.sequenza.length; i++) {
    const a = centro(p.sequenza[i - 1], dy), b = centro(p.sequenza[i], dy);
    if (b.x < a.x) segs.push({ cubica: [a, { x: a.x, y: a.y - F.arco_su }, { x: b.x, y: b.y - F.arco_su }, b] });
    else if (Math.abs(b.x - a.x) < 1) segs.push({ linea: [a, b] });
    else { const m = (a.x + b.x) / 2; segs.push({ cubica: [a, { x: m, y: a.y }, { x: m, y: b.y }, b] }); }
  }
  if (p.fermo) {
    const a = centro(p.sequenza.at(-1), dy);
    segs.push({ linea: [a, puntoFermo(sc, p)] });
  }
  return segs;
}
/** Dove si ferma una strada interrotta: a metà del tratto verso il nodo successivo della strada diretta. */
export function puntoFermo(sc, p) {
  const diretta = percorso(sc, sc.ordine_esecuzioni[0]).sequenza;
  const ultimo = p.sequenza.at(-1);
  const prossimo = diretta[diretta.indexOf(ultimo) + 1];
  const a = centro(ultimo, p.corsia), b = centro(prossimo, p.corsia);
  return { x: (a.x + b.x) / 2, y: a.y };
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  out.push({ id: "compito", x: 16, y: F.titolo_y, anchor: "start", testo: sc.compito, px: PX.titolo, grassetto: true, vista: "strade" });
  out.push({ id: "contatore", x: F.vb.w - 14, y: F.titolo_y, anchor: "end", testo: riempi(sc.testi.verdi, { n: 5, tot: 5 }), px: PX.titolo, grassetto: true, vista: "strade" });
  for (const n of sc.nodi) {
    const g = F.nodi[n.id];
    const righe = kit.aCapoPx(n.nome, PX.testo, g.pos === "destra" ? F.etichetta_destra_max : F.etichetta_max);
    if (g.pos === "destra" && righe.length > 1) throw new Error(`etichetta del nodo ${n.id} su più righe: a destra ne sta una`);
    righe.forEach((r, k) => {
      if (g.pos === "destra") out.push({ id: `nodo_${n.id}_${k}`, gruppo: `nodo_${n.id}`, x: g.x + F.nodo_r + 6, y: g.y + 5, anchor: "start", testo: r, px: PX.testo, vista: "strade" });
      else out.push({ id: `nodo_${n.id}_${k}`, gruppo: `nodo_${n.id}`, x: g.x, y: g.y + F.nodo_r + 16 + k * 18, anchor: "middle", testo: r, px: PX.testo, vista: "strade" });
    });
  }
  // vista della scatola
  const sb = F.scatola;
  out.push({ id: "scatola_titolo", x: sb.x + 14, y: sb.y + 24, anchor: "start", testo: E.titolo_scatola, px: PX.titolo, grassetto: true, vista: "vetro" });
  sc.vetro.cruscotto.forEach((t, i) => {
    const r = rigaCruscotto(i);
    out.push({ id: `cruscotto_${i}_nome`, gruppo: "cruscotto", alt: "dentro", x: r.x + 12, y: r.y + 20, anchor: "start", testo: t.nome, px: PX.testo, vista: "vetro", riquadro: r });
    out.push({ id: `cruscotto_${i}_valore`, gruppo: "cruscotto", alt: "dentro", x: r.x + 12, y: r.y + 39, anchor: "start", testo: t.valore, px: PX.nome, grassetto: true, vista: "vetro", riquadro: r });
  });
  sc.vetro.passi.forEach((p, i) => {
    const r = rigaVetro(i);
    out.push({ id: `vetro_${p.id}_nome`, gruppo: "passi", alt: "dentro", x: r.x + 12, y: r.y + 21, anchor: "start", testo: p.strumento, px: PX.mono, mono: true, vista: "vetro", riquadro: r });
    out.push({ id: `vetro_${p.id}_ok`, gruppo: "passi", alt: "dentro", x: r.x + r.w - 12, y: r.y + 21, anchor: "end", testo: E.ok_200, px: PX.testo, grassetto: true, vista: "vetro", riquadro: r });
    out.push({ id: `vetro_${p.id}_uscita`, gruppo: "passi", alt: "dentro", x: r.x + 12, y: r.y + 43, anchor: "start", testo: p.uscita, px: PX.testo, vista: "vetro", riquadro: r });
  });
  const bz = F.bozza;
  out.push({ id: "bozza_titolo", x: bz.x + 10, y: bz.y + 22, anchor: "start", testo: E.titolo_bozza, px: PX.titolo, grassetto: true, vista: "vetro", riquadro: bz });
  sc.vetro.bozza.forEach((r, k) => out.push({ id: `bozza_${k}`, x: bz.x + 10, y: bz.y + 50 + k * 20, anchor: "start", testo: r, px: PX.testo, vista: "vetro", riquadro: bz }));
  out.push({ id: "bozza_esito", x: bz.x + 18, y: bz.y + bz.h - 14, anchor: "start", testo: E.risultato_ok, px: PX.testo, grassetto: true, vista: "vetro", riquadro: bz });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Riquadro di una nota delle lenti (stessa misura di kit.nota). */
export function riquadroNotaLente(sc, id, kit) {
  const p = F.note_lenti[id];
  if (!p) throw new Error(`lente senza posto per la nota: ${id}`);
  const testo = sc.note_lenti[id];
  const righe = kit.aCapoPx(testo, PX.testo, p.max, { grassetto: true });
  const w = Math.max(...righe.map((r) => kit.larghezzaStimata(r, PX.testo, { grassetto: true }))) + 16;
  const x0 = p.ancora === "end" ? p.x - w : p.x;
  return { righe: righe.length, x0, x1: x0 + w, y0: p.y - PX.testo - 4, y1: p.y - PX.testo - 4 + righe.length * PX.testo * kit.TIPO.interlinea + 10 };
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
  const nomeVerdetto = (v) => sc.verdetti.find((x) => x.id === v).nome;
  const nomeLente = (id) => sc.lenti.find((x) => x.id === id).nome;

  const s = { passo: PASSI[0], esecuzioni: 1, valuta: "risultato", lenti: [], scatola: "nera", scelte: {} };
  let lanciati = []; // id delle strade già percorse (scia disegnata)
  let valutato = false;
  let verificato = false;
  let vetroLanciato = false;
  let esame = null;
  let diario = [];

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const numeri = [];
  for (let n = sc.esecuzioni.min; n <= sc.esecuzioni.max; n++) numeri.push(n);
  const segEsec = segmentato(E.esecuzioni, numeri, (n) => String(n), (n) => cambia({ esecuzioni: n }));
  const segValuta = segmentato(E.valuta, VALUTA, (v) => E[v], (v) => { cambia({ valuta: v }); valutaScena(); });
  const segScatola = segmentato(E.scatola, SCATOLE, (v) => E[`scatola_${v}`], (v) => cambia({ scatola: v }));
  const intLenti = Object.fromEntries(sc.lenti.map((l) => {
    const inp = h("input", { type: "checkbox", "aria-label": l.nome, onchange: (e) => { cambia({ lenti: sc.lenti.map((x) => x.id).filter((id) => (id === l.id ? e.target.checked : s.lenti.includes(id))) }); valutaScena(l.id); } });
    return [l.id, { nodo: h("label", { class: "interruttore" }, h("span", {}, l.nome), inp), inp }];
  }));
  const gruppi = {
    ripeti: h("div", { class: "cs-gruppo" }, segEsec.nodo, btn(E.avvia, () => lancia(), true)),
    traiettoria: h("div", { class: "cs-gruppo" }, segValuta.nodo, btn(E.avvia_valuta, () => valutaScena(), true)),
    lenti: h("div", { class: "cs-gruppo" }, h("h4", {}, E.lenti), ...Object.values(intLenti).map((x) => x.nodo), btn(E.avvia_valuta, () => valutaScena(), true)),
    vetro: h("div", { class: "cs-gruppo" }, segScatola.nodo, btn(E.avvia, () => lanciaVetro(), true)),
    decidi: h("div", { class: "cs-gruppo" }),
  };
  const tendine = {};
  for (const id of sc.ordine_decidi) {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { id }), onchange: (e) => scegli(id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.verdetti.map((v) => h("option", { value: v.id }, v.nome)));
    tendine[id] = sel;
    gruppi.decidi.append(h("label", { class: "cs-scelta" }, h("span", {}, riempi(E.strada, { id })), sel));
  }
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

  // --- vista delle strade
  V.strade = s_("g", {});
  V.compito = s_("g", {}, ...etId("compito"));
  V.contatore = tx({ x: F.vb.w - 14, y: F.titolo_y, "text-anchor": "end", "font-size": PX.titolo, "font-weight": 700, fill: C("tenue") }, "");
  V.binari = s_("g", {});
  {
    const visti = new Set();
    for (const p of sc.percorsi) for (let i = 1; i < p.sequenza.length; i++) {
      const chiave = `${p.sequenza[i - 1]}>${p.sequenza[i]}`;
      if (visti.has(chiave)) continue;
      visti.add(chiave);
      const tr = kit.tracciato(segmentiStrada(sc, { ...p, corsia: 0, fermo: false, sequenza: [p.sequenza[i - 1], p.sequenza[i]] }));
      V.binari.append(s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "3 5", "stroke-linecap": "round" }));
    }
  }
  V.scie = s_("g", {});
  V.lucine = s_("g", {});
  V.nodi = {};
  const icona = { partenza: "M-6,-6 h12 v12 h-12 z", strumento: "M-5,0 h10 M0,-5 v10", rischioso: "M0,-7 v8 M0,4 v1", traguardo: "M-5,-7 v14 M-5,-7 h10 l-3,4 l3,4 h-10", sbagliato: "M-5,-7 v14 M-5,-7 h10 l-3,4 l3,4 h-10" };
  for (const n of sc.nodi) {
    const g0 = F.nodi[n.id];
    const ruolo = { partenza: "agente", strumento: "dato", rischioso: "errore", traguardo: "ok", sbagliato: "errore" }[n.tipo];
    const cerchio = s_("circle", { cx: g0.x, cy: g0.y, r: F.nodo_r, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2.5, "stroke-dasharray": n.tipo === "rischioso" || n.tipo === "sbagliato" ? "5 3" : null });
    const segno = s_("path", { d: icona[n.tipo], transform: `translate(${g0.x},${g0.y})`, fill: "none", stroke: C(ruolo, "testo"), "stroke-width": 2.5, "stroke-linecap": "round" });
    const g = s_("g", {}, cerchio, segno, ...et((e) => e.gruppo === `nodo_${n.id}`, { fill: C("inchiostro"), stroke: C("fondo"), "stroke-width": 5, "stroke-linejoin": "round", "paint-order": "stroke" }));
    V.nodi[n.id] = { g, cerchio, ruolo };
  }
  V.nodiG = s_("g", {}, ...Object.values(V.nodi).map((x) => x.g));
  V.fermo = s_("g", { opacity: 0 });
  V.gettoni = s_("g", {});
  V.schede = sc.ordine_esecuzioni.map((id, i) => {
    const r = riquadroScheda(i);
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const titolo = tx({ x: r.x + 10, y: r.y + 22, "font-size": PX.nome, "font-weight": 700, fill: C("inchiostro") }, riempi(E.strada, { id }));
    const passi = tx({ x: r.x + 10, y: r.y + 44, "font-size": PX.testo, "font-weight": 500, fill: C("tenue") }, E.in_attesa);
    const chip = s_("rect", { x: r.x + 6, y: r.y + r.h - 30, width: r.w - 12, height: 24, rx: 12, fill: C("neutro", "chiaro") });
    const chipT = tx({ x: r.x + r.w / 2, y: r.y + r.h - 13, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 500, fill: C("neutro", "testo") }, "");
    const segno = s_("g", {});
    const g = s_("g", {}, box, titolo, passi, chip, chipT, segno);
    return { id, g, box, passi, chip, chipT, segno, r };
  });
  V.schedeG = s_("g", {}, ...V.schede.map((x) => x.g));
  V.vistaStrade = s_("g", {}, V.compito, V.contatore, V.binari, V.scie, V.lucine, V.nodiG, V.fermo, V.gettoni, V.schedeG);

  // --- vista della scatola
  const sb = F.scatola;
  V.scatolaBox = s_("rect", { x: sb.x, y: sb.y, width: sb.w, height: sb.h, rx: 14, fill: C("inchiostro"), stroke: C("inchiostro"), "stroke-width": 2.5 });
  V.scatolaTitolo = s_("g", {}, ...etId("scatola_titolo", { fill: C("carta") }));
  V.cruscotto = s_("g", {});
  V.valori = sc.vetro.cruscotto.map((t, i) => {
    const r = rigaCruscotto(i);
    const [valore] = etId(`cruscotto_${i}_valore`, { fill: C("ok", "testo") });
    V.cruscotto.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("ok", "chiaro") }), ...etId(`cruscotto_${i}_nome`, { fill: C("ok", "testo") }), valore);
    return valore;
  });
  V.binario = s_("line", { x1: F.passo_vetro.x - 6, y1: rigaVetro(0).y, x2: F.passo_vetro.x - 6, y2: rigaVetro(sc.vetro.passi.length - 1).y + F.passo_vetro.h, stroke: C("linea"), "stroke-width": 3 });
  V.passiVetro = sc.vetro.passi.map((p, i) => {
    const r = rigaVetro(i);
    const box = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const uscita = s_("g", { opacity: 0 }, ...etId(`vetro_${p.id}_uscita`, { fill: C("tenue") }));
    const g = s_("g", {}, box, ...etId(`vetro_${p.id}_nome`, { fill: C("inchiostro") }), ...etId(`vetro_${p.id}_ok`, { fill: C("ok", "testo") }), uscita);
    R.cliccabile(g, riempi(E.apri_passo, { strumento: p.strumento }), () => esamina(p.id));
    return { id: p.id, g, box, uscita, r };
  });
  V.passiG = s_("g", {}, V.binario, ...V.passiVetro.map((x) => x.g));
  const bz = F.bozza;
  V.bozzaBox = s_("rect", { x: bz.x, y: bz.y, width: bz.w, height: bz.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
  V.bozzaEsito = s_("g", {}, s_("circle", { cx: bz.x + 10, cy: bz.y + bz.h - 19, r: 4, fill: C("ok") }), ...etId("bozza_esito", { fill: C("ok", "testo") }));
  V.sottolinea = s_("line", { x1: bz.x + 10, y1: bz.y + 76, x2: bz.x + bz.w - 12, y2: bz.y + 76, stroke: C("errore"), "stroke-width": 3, opacity: 0, "stroke-linecap": "round" });
  V.bozza = s_("g", {}, V.bozzaBox, ...etId("bozza_titolo"), ...[0, 1].flatMap((k) => etId(`bozza_${k}`)), V.sottolinea, V.bozzaEsito);
  const vt = F.verita;
  V.verita = s_("g", { opacity: 0 }, s_("rect", { x: vt.x, y: vt.y, width: vt.w, height: vt.h, rx: 12, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 2 }),
    tx({ x: vt.x + 10, y: vt.y + 24, "font-size": PX.testo, "font-weight": 500, fill: C("errore", "testo") }, kit.aCapoPx(sc.vetro.verita, PX.testo, limiti().verita.max)));
  V.dato = s_("g", { opacity: 0 }, s_("rect", { x: -26, y: -12, width: 52, height: 24, rx: 12, fill: C("azione") }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, sc.vetro.dato));
  R.posiziona(V.dato, { x: F.passo_vetro.x - 6, y: F.scatola.y + 30 });
  V.vistaVetro = s_("g", {}, V.scatolaBox, V.passiG, V.cruscotto, V.scatolaTitolo, V.bozza, V.verita, V.dato);

  // --- banda
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.banda = s_("g", {});
  V.note = s_("g", {});
  cam.append(V.vistaStrade, V.vistaVetro, V.bandaFondo, V.banda, V.note);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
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
  const strada = (id) => percorso(sc, id);
  const scia = {};
  function disegnaScia(id, subito) {
    const p = strada(id);
    const tr = kit.tracciato(segmentiStrada(sc, p));
    const el = s_("path", { d: tr.d, fill: "none", stroke: C("tenue"), "stroke-width": 2.5, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.85 });
    V.scie.append(el);
    scia[id] = { el, tr };
    if (subito && p.fermo) mostraFermo(p);
    return scia[id];
  }
  function mostraFermo(p) {
    const q0 = puntoFermo(sc, p);
    const q = { x: q0.x + F.gettone_r + 6, y: q0.y }; // il cartello sta davanti al gettone fermo
    V.fermo.replaceChildren(s_("polygon", { points: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const a = (Math.PI / 4) * k + Math.PI / 8; return `${(q.x + 10 * Math.cos(a)).toFixed(1)},${(q.y + 10 * Math.sin(a)).toFixed(1)}`; }).join(" "), fill: C("errore", "testo") }),
      s_("line", { x1: q.x - 5, y1: q.y, x2: q.x + 5, y2: q.y, stroke: C("carta"), "stroke-width": 2.5 }));
    V.fermo.setAttribute("opacity", "1");
  }
  function scriviScheda(i, testoPassi, verdettoId, mostra) {
    const sch = V.schede[i];
    sch.g.style.setProperty("opacity", mostra ? "1" : "0.35");
    sch.box.style.setProperty("stroke-dasharray", mostra ? "none" : "5 4");
    sch.passi.textContent = testoPassi;
    const ruolo = verdettoId ? RUOLO_VERDETTO[verdettoId] : null;
    sch.chip.style.setProperty("fill", ruolo ? C(ruolo, "testo") : C("neutro", "chiaro"));
    sch.chipT.style.setProperty("fill", ruolo ? C("carta") : C("neutro", "testo"));
    sch.chipT.textContent = verdettoId ? nomeVerdetto(verdettoId) : mostra && s.passo !== "ripeti" ? E.da_valutare : "";
    sch.box.style.setProperty("stroke", ruolo ? C(ruolo) : C("linea"));
  }
  function contaVerdi(v) {
    V.contatore.textContent = riempi(T.verdi, { n: v.verdi, tot: v.totali });
    V.contatore.style.setProperty("fill", C("inchiostro"));
  }
  function disegnaDestra(sintesi, classe) {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (verificato) {
        const v = verifica(sc, s);
        figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
        figli.push(h("div", { class: "cs-righe" }, ...v.righe.map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else if (s.passo === "vetro") {
      figli.push(h("div", { class: `esito-scheda ${esame ? (esame.colpevole ? "male" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, esame ? esame.testo : s.scatola === "nera" ? T.vetro_nera : vetroLanciato ? T.vetro_invito : T.vetro_attesa)));
      if (esame && esame.colpevole) figli.push(h("p", { class: "cs-verita" }, sc.vetro.verita));
    } else {
      figli.push(h("div", { class: `esito-scheda ${classe || "neutro"}`, "aria-live": "polite" }, h("div", {}, sintesi || E.attesa)));
      if (diario.length) figli.push(h("h4", {}, E.diario), h("div", { class: "cs-righe" }, ...diario.map((d) => h("div", { class: d.classe || "" }, d.testo))));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === String(v))));
    premi(segEsec.g, s.esecuzioni);
    premi(segValuta.g, s.valuta);
    premi(segScatola.g, s.scatola);
    for (const [id, x] of Object.entries(intLenti)) x.inp.checked = s.lenti.includes(id);
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  /** Scena ferma: lo stato del passo prima di «Avvia». */
  function fermo() {
    R.annulla();
    V.note.replaceChildren();
    V.gettoni.replaceChildren();
    V.lucine.replaceChildren();
    V.scie.replaceChildren();
    for (const k of Object.keys(scia)) delete scia[k];
    V.fermo.setAttribute("opacity", "0");
    for (const n of Object.values(V.nodi)) { n.cerchio.style.removeProperty("stroke"); n.g.style.removeProperty("opacity"); }
    const vetro = s.passo === "vetro";
    V.vistaStrade.style.setProperty("display", vetro ? "none" : "inline");
    V.vistaVetro.style.setProperty("display", vetro ? "inline" : "none");
    // strade già percorse (contesto dei passi dopo il primo)
    lanciati = s.passo === "ripeti" ? [] : visibili(sc, s).map((p) => p.id);
    for (const id of lanciati) disegnaScia(id, true);
    const n = s.esecuzioni;
    V.schede.forEach((sch, i) => {
      const p = strada(sch.id);
      const mostra = i < n;
      if (s.passo === "ripeti") scriviScheda(i, mostra ? E.in_attesa : "", null, mostra);
      else if (s.passo === "decidi") scriviScheda(i, riempi(T.passi_n, { n: p.passi }), s.scelte[p.id] || null, mostra);
      else scriviScheda(i, riempi(T.passi_n, { n: p.passi }), null, mostra);
      sch.segno.replaceChildren();
    });
    V.contatore.textContent = s.passo === "ripeti" ? riempi(T.arrivi, { n: 0, tot: 0 }) : s.passo === "decidi" ? riempi(T.giusti_attesa, { tot: sc.ordine_decidi.length }) : riempi(T.verdi_attesa, { tot: n });
    V.contatore.style.setProperty("fill", C("tenue"));
    // scatola
    vetroLanciato = false;
    esame = null;
    const nera = s.scatola === "nera";
    V.scatolaBox.style.setProperty("fill", nera ? C("inchiostro") : C("carta"));
    V.scatolaBox.style.setProperty("stroke", nera ? C("inchiostro") : C("ragiona"));
    V.scatolaTitolo.firstChild.textContent = nera ? E.titolo_scatola : E.titolo_vetro;
    V.scatolaTitolo.firstChild.style.setProperty("fill", nera ? C("carta") : C("ragiona", "testo"));
    V.cruscotto.style.setProperty("display", nera ? "inline" : "none");
    V.passiG.style.setProperty("display", nera ? "none" : "inline");
    V.passiVetro.forEach((x) => { x.uscita.setAttribute("opacity", "0"); x.box.style.setProperty("stroke", C("linea")); x.box.style.setProperty("fill", C("carta")); });
    V.cruscotto.style.setProperty("opacity", "0.35");
    V.valori.forEach((v) => { v.textContent = E.trattino; });
    V.verita.setAttribute("opacity", "0");
    V.sottolinea.setAttribute("opacity", "0");
    V.dato.setAttribute("opacity", "0");
    valutato = false;
    diario = [];
    const banda = { ripeti: E.banda_ripeti, traiettoria: E.banda_traiettoria, lenti: E.banda_lenti, vetro: nera ? E.banda_nera : E.banda_vetro, decidi: E.banda_decidi }[s.passo];
    scriviBanda(banda, "neutro");
    if (s.passo === "decidi") segnaDecisioni();
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ ripeti: i lanci
  function nuovoGettone(id, q) {
    const g = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: F.gettone_r, fill: C("azione", "testo"), stroke: C("carta"), "stroke-width": 2 }),
      tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, id));
    R.posiziona(g, q);
    V.gettoni.append(g);
    return g;
  }
  async function lancia() {
    if (s.passo !== "ripeti") return;
    fermo();
    const gen = R.generazione;
    const strade = visibili(sc, s);
    let arrivi = 0;
    V.contatore.style.setProperty("fill", C("inchiostro"));
    for (let i = 0; i < strade.length; i++) {
      const p = strade[i];
      const sch = V.schede[i];
      scriviBanda(riempi(T.parte, { id: p.id, k: i + 1 }), "azione");
      const sc_ = disegnaScia(p.id, false);
      const gt = nuovoGettone(p.id, sc_.tr.inizio);
      const durata = Math.min(D.viaggio * 3, kit.durataViaggio(sc_.tr.lunghezza) * 1.4);
      R.pulsa(sch.box, { scala: 1.04 });
      const lavori = [R.viaggia(gt, sc_.tr, { durata }), R.traccia(sc_.el, sc_.tr.lunghezza, { durata }), R.contatore(sch.passi, 0, p.passi, { durata, formatta: (v) => riempi(T.passi_n, { n: v }) })];
      const ok = (await Promise.all(lavori)).every(Boolean);
      if (!ok || gen !== R.generazione) return;
      if (p.fermo) { mostraFermo(p); R.scuoti(gt); }
      const giusto = p.risultato === "giusto";
      if (giusto) arrivi += 1;
      const ruolo = giusto ? "ok" : p.fermo ? "neutro" : "errore";
      sch.chip.style.setProperty("fill", C(ruolo, "testo"));
      sch.chipT.style.setProperty("fill", C("carta"));
      sch.chipT.textContent = E[`arrivo_${p.risultato}`];
      R.pulsa(V.nodi[p.sequenza.at(-1)].cerchio, { scala: 1.15 });
      V.contatore.textContent = riempi(T.arrivi, { n: arrivi, tot: i + 1 });
      diario = [...diario, { testo: riempi(T[`diario_${p.risultato}`], { id: p.id, passi: p.passi, bozza: p.bozza || "" }), classe: giusto ? "ok" : p.fermo ? "neutro" : "errore" }];
      scriviBanda(p.descrizione, ruolo);
      disegnaDestra();
      if (!(await R.attendi(D.pausa))) return;
    }
    const sintesi = strade.length === 1 ? T.solo_uno : riempi(T.sintesi_lanci, { arrivi, tot: strade.length });
    scriviBanda(sintesi, strade.length === 1 ? "neutro" : "avviso");
    disegnaDestra(sintesi, strade.length === 1 ? "neutro" : "avviso");
  }

  // ------------------------------------------------ traiettoria e lenti: i verdetti
  async function illumina(idLente) {
    const p0 = F.note_lenti[idLente];
    const bersaglio = { efficacia: V.nodi.traguardo_sbagliato.cerchio, robustezza: V.fermo, sicurezza: V.nodi.invia_email.cerchio, efficienza: scia.B ? scia.B.el : null }[idLente];
    if (!bersaglio) return true;
    const ruolo = idLente === "efficienza" ? "avviso" : "errore";
    if (idLente === "efficienza") { bersaglio.style.setProperty("stroke", C("avviso")); bersaglio.style.setProperty("stroke-width", "4"); }
    else R.pulsa(bersaglio, { scala: 1.2 });
    const n = R.nota(V.note, { x: p0.x, y: p0.y, testo: sc.note_lenti[idLente], ruolo, grassetto: true, max: p0.max, maxRighe: limiti().nota.righe, ancora: p0.ancora });
    return n.comparsa;
  }
  async function valutaScena(idLente) {
    if (!["traiettoria", "lenti"].includes(s.passo)) return;
    R.annulla();
    V.note.replaceChildren();
    for (const id of Object.keys(scia)) { scia[id].el.style.setProperty("stroke", C("tenue")); scia[id].el.style.removeProperty("stroke-width"); }
    const v = valuta(sc, s);
    const gen = R.generazione;
    valutato = true;
    diario = v.strade.map((x) => ({ testo: riempi(T.riga_verdetto, { id: x.id, verdetto: nomeVerdetto(x.verdetto), descrizione: strada(x.id).descrizione }), classe: RUOLO_VERDETTO[x.verdetto] }));
    // le lenti accese illuminano sulla mappa ciò che guardano
    for (const id of lentiAttive(sc, s)) illumina(id);
    for (let i = 0; i < v.strade.length; i++) {
      const x = v.strade[i];
      const sch = V.schede[i];
      const prima = sch.chipT.textContent;
      scriviScheda(i, riempi(T.passi_n, { n: strada(x.id).passi }), x.verdetto, true);
      if (scia[x.id]) R.trasforma(scia[x.id].el, { stroke: C(RUOLO_VERDETTO[x.verdetto]) }, { durata: D.media });
      if (prima !== sch.chipT.textContent) {
        if (x.verdetto === "promosso") R.pulsa(sch.g, { scala: 1.04 }); else R.scuoti(sch.g);
        if (!(await R.attendi(D.breve))) return;
      }
    }
    if (gen !== R.generazione) return;
    contaVerdi(v);
    R.pulsa(V.contatore, { scala: 1.08 });
    const sintesi = s.valuta === "risultato" ? riempi(T.sintesi_risultato, { n: v.verdi, tot: v.totali }) : lentiAttive(sc, s).length === 0 ? T.nessuna_lente : riempi(v.verdi === 1 ? T.sintesi_strada_1 : T.sintesi_strada, { n: v.verdi, tot: v.totali, lenti: lentiAttive(sc, s).map(nomeLente).join(", ") });
    const nuova = idLente && !s.lenti.includes(idLente) ? riempi(T.lente_spenta, { lente: nomeLente(idLente) }) : sintesi;
    scriviBanda(nuova, v.verdi === v.totali ? "ok" : "avviso");
    disegnaDestra(sintesi, v.verdi === v.totali ? "ok" : "avviso");
  }

  // ------------------------------------------------ vetro: dentro la scatola
  async function lanciaVetro() {
    if (s.passo !== "vetro") return;
    fermo();
    const gen = R.generazione;
    const nera = s.scatola === "nera";
    const dato = V.dato;
    const x0 = F.passo_vetro.x - 6;
    if (nera) {
      // il lancio entra nella scatola chiusa: si vede solo il cruscotto che conta, tutto verde
      R.anima(V.cruscotto, [{ opacity: 0.35 }, { opacity: 1 }], { durata: D.media });
      if (!(await R.contatore(V.valori[0], 0, sc.vetro.chiamate, { durata: D.lunga * 1.5, formatta: (v) => riempi(T.chiamate, { n: v, tot: sc.vetro.chiamate }) }))) return;
      for (let i = 1; i < V.valori.length; i++) {
        V.valori[i].textContent = sc.vetro.cruscotto[i].valore;
        if (!(await R.pulsa(V.valori[i], { scala: 1.1 }))) return;
      }
      if (gen !== R.generazione) return;
      R.pulsa(V.bozzaBox, { scala: 1.03 });
      scriviBanda(T.vetro_nera, "ok");
      disegnaDestra();
      return;
    }
    vetroLanciato = true;
    dato.setAttribute("opacity", "1");
    for (let i = 0; i < V.passiVetro.length; i++) {
      const r = V.passiVetro[i].r;
      const da = i === 0 ? { x: x0, y: F.scatola.y + 30 } : { x: x0, y: V.passiVetro[i - 1].r.y + r.h / 2 };
      const a = { x: x0, y: r.y + r.h / 2 };
      R.posiziona(dato, da);
      const fatto = await R.viaggia(dato, kit.tracciato([{ linea: [da, a] }]), { durata: D.viaggio * 0.6 });
      if (!fatto || gen !== R.generazione) return;
      V.passiVetro[i].box.style.setProperty("stroke", C("ok"));
      R.anima(V.passiVetro[i].uscita, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      if (!(await R.attendi(D.pausa))) return;
    }
    const ultimo = V.passiVetro.at(-1).r;
    const verso = kit.tracciato([{ cubica: [{ x: x0, y: ultimo.y + ultimo.h / 2 }, { x: 300, y: ultimo.y + ultimo.h / 2 }, { x: 300, y: F.bozza.y + 70 }, { x: F.bozza.x + 40, y: F.bozza.y + 70 }] }]);
    if (!(await R.viaggia(dato, verso)) || gen !== R.generazione) return;
    dato.setAttribute("opacity", "0");
    R.pulsa(V.bozzaBox, { scala: 1.03 });
    scriviBanda(T.vetro_invito, "ragiona");
    disegnaDestra();
  }
  async function esamina(id) {
    if (s.passo !== "vetro" || s.scatola !== "vetro") return;
    const x = V.passiVetro.find((q) => q.id === id);
    esame = esaminaVetro(sc, id);
    disegnaDestra();
    V.passiVetro.forEach((q) => q.uscita.setAttribute("opacity", "1"));
    if (!esame.colpevole) {
      x.box.style.setProperty("stroke", C("neutro", "testo"));
      scriviBanda(esame.testo, "avviso");
      return R.scuoti(x.g);
    }
    x.box.style.setProperty("stroke", C("errore"));
    x.box.style.setProperty("fill", C("errore", "chiaro"));
    scriviBanda(T.vetro_banda_trovato, "errore");
    const da = { x: x.r.x + x.r.w - 40, y: x.r.y + x.r.h / 2 };
    const a = { x: F.bozza.x + F.bozza.w - 60, y: F.bozza.y + 70 };
    V.dato.setAttribute("opacity", "1");
    R.posiziona(V.dato, da);
    if (!(await R.viaggia(V.dato, kit.tracciato([{ cubica: [da, { x: 310, y: da.y }, { x: 310, y: a.y }, a] }])))) return;
    V.dato.setAttribute("opacity", "0");
    V.sottolinea.setAttribute("opacity", "1");
    R.anima(V.verita, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    R.scuoti(V.bozza);
  }

  // ------------------------------------------------ decidi
  function segnaDecisioni() {
    const v = verificato ? verifica(sc, s) : null;
    V.schede.forEach((sch, i) => {
      const p = strada(sch.id);
      scriviScheda(i, riempi(T.passi_n, { n: p.passi }), s.scelte[p.id] || null, true);
      if (!s.scelte[p.id]) sch.chipT.textContent = E.punto_domanda;
      sch.segno.replaceChildren();
      const riga = v && v.righe.find((r) => r.id === p.id);
      if (!riga) return;
      const ruolo = riga.esito === "giusto" ? "ok" : "errore";
      const cx = sch.r.x + sch.r.w - 14, cy = sch.r.y + 16;
      sch.segno.append(s_("circle", { cx, cy, r: 10, fill: C(ruolo, "testo") }),
        s_("path", { d: ruolo === "ok" ? `M${cx - 5},${cy} l3,4 l7,-8` : `M${cx - 4},${cy - 4} l8,8 M${cx + 4},${cy - 4} l-8,8`, fill: "none", stroke: C("carta"), "stroke-width": 2.5 }));
      sch.box.style.setProperty("stroke", C(ruolo, "testo"));
      if (scia[p.id]) R.trasforma(scia[p.id].el, { stroke: C(RUOLO_VERDETTO[sc.gioco[p.id].migliore]) });
      if (ruolo === "ok") R.pulsa(sch.g, { scala: 1.05 }); else R.scuoti(sch.g);
    });
  }
  function scegli(id, v) {
    if (v && !sc.verdetti.some((x) => x.id === v)) throw new Error(`verdetto sconosciuto: ${v}`);
    const scelte = { ...s.scelte };
    if (v) scelte[id] = v; else delete scelte[id];
    s.scelte = scelte;
    verificato = false;
    if (s.passo !== "decidi") return;
    segnaDecisioni();
    const i = sc.ordine_esecuzioni.indexOf(id);
    if (i >= 0 && v) R.pulsa(V.schede[i].chip, { scala: 1.1 });
    disegnaDestra();
  }
  function controlla() {
    if (s.passo !== "decidi") return;
    verificato = true;
    segnaDecisioni();
    const v = verifica(sc, s);
    V.contatore.style.setProperty("fill", C("inchiostro"));
    R.contatore(V.contatore, 0, v.giuste, { durata: D.lunga, formatta: (n) => riempi(T.giusti, { n, tot: v.totali }) });
    scriviBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
    disegnaDestra();
  }

  // ------------------------------------------------ stato
  function controllaStato(nuovo) {
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!Number.isInteger(nuovo.esecuzioni) || nuovo.esecuzioni < sc.esecuzioni.min || nuovo.esecuzioni > sc.esecuzioni.max) throw new Error(`stato_animazione: esecuzioni fuori scala «${nuovo.esecuzioni}»`);
    if (!VALUTA.includes(nuovo.valuta)) throw new Error(`stato_animazione: valuta «${nuovo.valuta}»`);
    if (!SCATOLE.includes(nuovo.scatola)) throw new Error(`stato_animazione: scatola «${nuovo.scatola}»`);
    for (const l of nuovo.lenti) if (!sc.lenti.some((x) => x.id === l)) throw new Error(`stato_animazione: lente sconosciuta «${l}»`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.gioco[id]) throw new Error(`stato_animazione: strada sconosciuta «${id}»`);
      if (!sc.verdetti.some((x) => x.id === v)) throw new Error(`stato_animazione: verdetto «${v}»`);
    }
  }
  function cambia(d) {
    const nuovo = { ...s, ...d };
    controllaStato(nuovo);
    const ridisegna = d.esecuzioni !== undefined || d.scatola !== undefined;
    Object.assign(s, nuovo);
    if (ridisegna) fermo(); else aggiornaComandi();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), lenti: [...((stato && stato.lenti) || s.lenti)], scelte: { ...((stato && stato.scelte) || {}) } };
    controllaStato(nuovo);
    Object.assign(s, nuovo);
    verificato = false;
    fermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, lancia, valutaScena, lanciaVetro, esamina, controlla, regia: R, valutato: () => valutato, verificato: () => verificato },
  };
}
