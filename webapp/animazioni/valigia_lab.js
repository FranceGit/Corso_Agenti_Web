// Lezione interattiva "Il file per intero" (PO6.1, approfondimento A di O6; componente valigia_lab), scritta con il kit
// delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). A sinistra il file devcontainer.json
// con i suoi sette campi; a destra il Codespace. «Create codespace»: il file viaggia sul binario fino al Codespace e il
// terminale si riempie riga per riga; per ogni riga un pallino parte dal campo che la produce (verde ok, arancione
// avviso, rosso errore). Il segreto dichiarato arriva dalla cassetta «segreti»; quello in chiaro scende nel repo, che
// diventa rosso. Vista «macchina»: hostRequirements e' un MINIMO (le macchine sotto spariscono dalla scelta, quelle
// sopra restano) e le ore di lavoro contano (quota D'ESEMPIO dallo scenario, dichiarata tale nella finestra 4).
// «Decidi tu»: «Controlla» rivela la prima spiegazione, «Mostra la prossima» le altre, una per pressione (mai a tempo).
// La finestra 4 mostra sempre la legenda della scena. Tutti i testi visibili, i numeri e i dati vengono dallo scenario.

const COMPONENTE = "valigia_lab";
const VISTE = ["valigia", "macchina", "decidi"];
const VB = { w: 600, h: 400 };
const PX = { nome: 15, testo: 14, numero: 28 };
const G = {
  valigia: { x: 8, y: 34, w: 216, h: 358 },
  tessera: { x: 16, y0: 64, w: 200, h: 42, passo: 46 },
  cassetta: { x: 230, y: 40, w: 80, h: 56 },
  repo: { x: 230, y: 330, w: 80, h: 56 },
  binario_y: 212,
  cs: { x: 316, y: 34, w: 276, h: 358 },
  chip: { x: 498, y: 42, w: 86, h: 24 },
  term: { x: 324, y: 72, w: 260, h: 312, riga0: 94, passo: 20 },
  carta: { x: 324, y0: 72, w: 260, h: 66, passo: 74 },
};
const TERMINALE_RIGHE = 15;
const SINTOMO_RIGHE = 6;

const STILE = `
.lz-${COMPONENTE} .vl-comando { margin-bottom: 10px; }
.lz-${COMPONENTE} .vl-comando h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .vl-file { margin: 6px 0 0; padding: 8px 10px; background: var(--ka-fondo); border: 1px solid var(--ka-linea); border-radius: 10px; font-family: var(--mono, monospace); font-size: 13px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 260px; overflow-y: auto; }
.lz-${COMPONENTE} .vl-file span { display: block; border-radius: 4px; padding: 0 4px; }
.lz-${COMPONENTE} .vl-file span.vl-attiva { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .vl-motivi { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .vl-motivi div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .vl-motivi .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .vl-motivi .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .vl-motivi .errore, .lz-${COMPONENTE} .vl-motivi .bloccante { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .vl-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .vl-esercizio { margin-top: 10px; padding: 8px 10px; border: 2px dashed var(--ka-ok); border-radius: 10px; font-size: 14px; }
.lz-${COMPONENTE} .vl-esercizio b { color: var(--ka-ok-testo); display: block; margin-bottom: 4px; }
.lz-${COMPONENTE} .vl-esercizio ul { margin: 0; padding-left: 18px; }
.lz-${COMPONENTE} .vl-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .vl-casi { display: grid; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .vl-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .vl-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .vl-caso.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .vl-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .vl-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .vl-voce { margin: 3px 0; }
.lz-${COMPONENTE} .vl-caso.sbagliato, .lz-${COMPONENTE} .vl-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .vl-nota { font-size: 13px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il numero: con n = 1 usa la variante singolare «<chiave>_1» se c'e' (carta §8: «1 errore», mai «1 errori»). */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
const oggetto = (sc, id) => { const o = sc.oggetti.find((x) => x.id === id); if (!o) throw new Error(`oggetto sconosciuto: ${id}`); return o; };
/** La variante scelta di un oggetto nello stato. */
export function variante(sc, s, id) {
  const v = oggetto(sc, id).valori.find((x) => x.id === String(s[id]));
  if (!v) throw new Error(`variante sconosciuta ${id}=${s[id]}`);
  return v;
}
/** Macchine del piano gratuito (dallo scenario) con le ore di lavoro che la quota concede a ciascuna. */
export function macchine(sc) {
  return sc.piano_gratuito.macchine.map((m) => ({ core: m.core, ore: Math.floor(sc.piano_gratuito.ore_core / m.molt) }));
}
/** hostRequirements e' un MINIMO: le macchine sotto il minimo non si possono scegliere, quelle uguali o piu' grandi si'. */
export function macchineAmmesse(sc, s) {
  const min = variante(sc, s, "requisito").minimo;
  return macchine(sc).filter((m) => min === null || m.core >= min);
}
/** Macchina effettiva: quella scelta se ammessa, altrimenti la piu' piccola ammessa (la scelta viene rifiutata). */
export function macchinaEffettiva(sc, s) {
  const ammesse = macchineAmmesse(sc, s);
  if (!ammesse.length) throw new Error("nessuna macchina soddisfa hostRequirements");
  const scelta = ammesse.find((m) => m.core === Number(s.macchina));
  return { ...(scelta || ammesse[0]), rifiutata: !scelta, scelta: Number(s.macchina), minimo: variante(sc, s, "requisito").minimo };
}
const ORDINE_LIVELLI = ["ok", "avviso", "errore", "bloccante"];
/** Livello della macchina: ok se la quota dura come sulla macchina piu' piccola del piano, altrimenti avviso. */
export function livelloMacchina(sc, s) {
  const piu_piccola = macchine(sc).reduce((a, b) => (b.core < a.core ? b : a));
  return macchinaEffettiva(sc, s).ore >= piu_piccola.ore ? "ok" : "avviso";
}
/** Livello del solo hostRequirements: ok se non esclude la macchina piu' piccola del piano, altrimenti avviso. */
export function livelloRequisito(sc, s) {
  const min = variante(sc, s, "requisito").minimo;
  const piu_piccola = macchine(sc).reduce((a, b) => (b.core < a.core ? b : a));
  return min === null || min <= piu_piccola.core ? "ok" : "avviso";
}
const testoRiga = (r) => (typeof r.t === "string" ? r.t : String(r.t));
/**
 * L'apertura del codespace: per ogni oggetto, nell'ordine della valigia, le righe che scrive nel terminale; poi
 * l'esito (classe peggiore fra gli oggetti), il conteggio e la riga di stato finale.
 */
export function apertura(sc, s) {
  const T = sc.testi;
  const passi = sc.oggetti.map((o) => {
    if (o.id === "requisito") {
      const m = macchinaEffettiva(sc, s);
      const liv = livelloMacchina(sc, s);
      return { oggetto: o.id, livello: liv, chiave_da: null,
        righe: [{ testo: riempi(T.riga_macchina, { core: m.core }), tipo: liv }, { testo: riempi(T.riga_ore, { ore: m.ore }), tipo: liv }] };
    }
    const v = variante(sc, s, o.id);
    return { oggetto: o.id, livello: v.livello, chiave_da: v.chiave_da || null, righe: v.righe.map((r) => ({ testo: testoRiga(r), tipo: r.tipo })) };
  });
  const conta = { ok: 0, avviso: 0, errore: 0, bloccante: 0 };
  for (const p of passi) conta[p.livello] += 1;
  const classe = ORDINE_LIVELLI.reduce((peggio, l) => (conta[l] ? l : peggio), "ok");
  const parti = [];
  for (const [k, chiave] of [["bloccante", "conta_bloccanti"], ["errore", "conta_errori"], ["avviso", "conta_avvisi"]]) if (conta[k]) parti.push(plurale(T, chiave, conta[k]));
  return {
    passi, conta, classe,
    stato: { testo: T[`stato_${classe}`], tipo: classe === "bloccante" ? "errore" : classe },
    verdetto: T[`verdetto_${classe}`],
    riepilogo: parti.length ? parti.join(" · ") : T.conta_nessuno,
  };
}
/** Tutte le righe del terminale (comandi, esiti, stato finale): le prove controllano che ci stiano. */
export function righeTerminale(sc, s) {
  const a = apertura(sc, s);
  return [...a.passi.flatMap((p) => p.righe), a.stato];
}
/** Il devcontainer.json composto dalla valigia: oggetto JSON e righe con l'oggetto a cui appartengono. */
export function fileComposto(sc, s) {
  const dati = {};
  const proprietario = {};
  for (const o of sc.oggetti) {
    const v = variante(sc, s, o.id);
    if (!v.json) continue;
    for (const [k, val] of Object.entries(v.json)) { dati[k] = val; proprietario[k] = o.id; }
  }
  const righe = [{ testo: "{", oggetto: null }];
  const chiavi = Object.keys(dati);
  chiavi.forEach((k, i) => {
    const corpo = JSON.stringify({ [k]: dati[k] }, null, 2).split("\n").slice(1, -1);
    corpo.forEach((r, j) => righe.push({ testo: r + (j === corpo.length - 1 && i < chiavi.length - 1 ? "," : ""), oggetto: proprietario[k] }));
  });
  righe.push({ testo: "}", oggetto: null });
  return { dati, righe };
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => oggetto(sc, id).chiave;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, esito, scelta, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }), breve: T[`breve_${esito}`], migliore: riempi(T.breve_migliore, { migliore: nome(c.migliore) }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali }) };
}
/** Indice della risposta giusta di ogni caso fra le opzioni (oggetti della valigia, nel loro ordine). */
export function indiciRisposte(sc) {
  return sc.casi.map((c) => sc.oggetti.findIndex((o) => o.id === c.migliore));
}

// ------------------------------------------------------------------ geometria (pura)

export function riquadroTessera(i) {
  const t = G.tessera;
  return { x: t.x, y: t.y0 + i * t.passo, w: t.w, h: t.h };
}
export function rigaTerminaleY(k) { return G.term.riga0 + k * G.term.passo; }
export function riquadroCarta(k) { return { x: G.carta.x, y: G.carta.y0 + k * G.carta.passo, w: G.carta.w, h: G.carta.h }; }
/** Tracciato della scintilla: dal bordo destro della tessera i alla riga k del terminale (segmento per kit.tracciato). */
export function tracciatoScintilla(i, k) {
  const r = riquadroTessera(i);
  const a = { x: r.x + r.w, y: r.y + r.h / 2 };
  const b = { x: G.term.x + 4, y: rigaTerminaleY(k) - 5 };
  // prima scende o sale fino al binario restando fuori dalla corsia di cassetta e repo, poi entra nel terminale
  const m = { x: 244, y: G.binario_y };
  return [{ cubica: [a, { x: 230, y: a.y }, { x: 230, y: m.y }, m] }, { cubica: [m, { x: 296, y: m.y }, { x: 316, y: b.y }, b] }];
}
/** Riquadri della corsia di mezzo (cassetta dei segreti e repo): le scintille non devono attraversarli. */
export function riquadriCorsia() { return [G.cassetta, G.repo]; }
export function tracciatoValigia() {
  return [{ linea: [{ x: G.valigia.x + G.valigia.w - 6, y: G.binario_y }, { x: G.cs.x + 12, y: G.binario_y }] }];
}
export function tracciatoChiave(da) {
  const ti = 5; // la tessera del segreto: la sesta della valigia
  const r = riquadroTessera(ti);
  if (da === "segreti") {
    const c = G.cassetta;
    return [{ cubica: [{ x: c.x + c.w / 2, y: c.y + c.h }, { x: c.x + c.w / 2, y: 160 }, { x: G.term.x - 30, y: 160 }, { x: G.term.x + 4, y: rigaTerminaleY(11) - 5 }] }];
  }
  return [{ cubica: [{ x: r.x + r.w, y: r.y + r.h / 2 }, { x: r.x + r.w + 30, y: r.y + r.h / 2 }, { x: G.repo.x + G.repo.w / 2, y: G.repo.y - 30 }, { x: G.repo.x + G.repo.w / 2, y: G.repo.y + 6 }] }];
}
/** Etichette fisse e variabili della scena, con coordinate e px, per il disegno e per le prove dei bordi. */
export function geometriaEtichette(sc, kit, s) {
  const E = sc.etichette;
  const T = sc.testi;
  const out = [];
  const val = { x0: G.valigia.x, x1: G.valigia.x + G.valigia.w, y0: G.valigia.y, y1: G.valigia.y + G.valigia.h };
  out.push({ id: "valigia", x: G.valigia.x + 12, y: G.valigia.y + 20, anchor: "start", testo: E.valigia, px: PX.testo, mono: true, grassetto: true, riquadro: val });
  sc.oggetti.forEach((o, i) => {
    const r = riquadroTessera(i);
    const riq = { x0: r.x, x1: r.x + r.w - 28, y0: r.y, y1: r.y + r.h };
    out.push({ id: `nome_${o.id}`, x: r.x + 10, y: r.y + 17, anchor: "start", testo: o.chiave, px: PX.testo, mono: true, riquadro: riq });
    out.push({ id: `corto_${o.id}`, x: r.x + 10, y: r.y + 35, anchor: "start", testo: variante(sc, s, o.id).corto, px: PX.testo, riquadro: riq });
  });
  const cas = { x0: G.cassetta.x, x1: G.cassetta.x + G.cassetta.w, y0: G.cassetta.y, y1: G.cassetta.y + G.cassetta.h };
  out.push({ id: "segreti", x: G.cassetta.x + 8, y: G.cassetta.y + 20, anchor: "start", testo: E.segreti, px: PX.testo, grassetto: true, riquadro: cas });
  const rep = { x0: G.repo.x, x1: G.repo.x + G.repo.w, y0: G.repo.y, y1: G.repo.y + G.repo.h };
  out.push({ id: "repo", x: G.repo.x + 8, y: G.repo.y + 20, anchor: "start", testo: E.repo, px: PX.testo, grassetto: true, riquadro: rep });
  for (const k of ["repo_pulito", "repo_chiave"]) out.push({ id: k, x: G.repo.x + 8, y: G.repo.y + 42, anchor: "start", testo: E[k], px: PX.testo, grassetto: true, riquadro: rep, alternativa: "repo_stato" });
  const cs = { x0: G.cs.x, x1: G.cs.x + G.cs.w, y0: G.cs.y, y1: G.cs.y + G.cs.h };
  const titolo = s.vista === "macchina" ? E.scegli_macchina : E.codespace;
  out.push({ id: "codespace", x: G.cs.x + 12, y: G.cs.y + 22, anchor: "start", testo: titolo, px: PX.nome, grassetto: true, riquadro: s.vista === "valigia" ? { ...cs, x1: G.chip.x - 4 } : cs });
  if (s.vista === "valigia") {
    const ch = { x0: G.chip.x, x1: G.chip.x + G.chip.w, y0: G.chip.y, y1: G.chip.y + G.chip.h };
    for (const m of macchine(sc)) out.push({ id: `chip_${m.core}`, x: G.chip.x + G.chip.w / 2, y: G.chip.y + 17, anchor: "middle", testo: riempi(T.chip_core, { core: m.core }), px: PX.testo, grassetto: true, riquadro: ch, alternativa: "chip" });
  }
  if (s.vista === "macchina") {
    macchine(sc).forEach((m, k) => {
      const r = riquadroCarta(k);
      const riq = { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h };
      out.push({ id: `carta_${m.core}`, x: r.x + 12, y: r.y + 24, anchor: "start", testo: riempi(T.chip_core, { core: m.core }), px: PX.nome, grassetto: true, riquadro: riq });
      out.push({ id: `ore_${m.core}`, x: r.x + 12, y: r.y + 48, anchor: "start", testo: riempi(T.ore_card, { ore: m.ore }), px: PX.testo, riquadro: riq });
      out.push({ id: `sotto_${m.core}`, x: r.x + r.w - 12, y: r.y + 24, anchor: "end", testo: E.sotto_minimo, px: PX.testo, grassetto: true, riquadro: riq });
    });
    out.push({ id: "ore_macchina", x: G.cs.x + 12, y: 318, anchor: "start", testo: E.ore_macchina, px: PX.testo, riquadro: cs });
  }
  return out;
}
/** Riquadro (x0, y0, x1, y1) stimato di un'etichetta della geometria. */
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Spazi dei testi dinamici: righe del terminale e testo del sintomo. */
export function limiti() {
  return {
    terminale: { max: G.term.w - 16, righe: TERMINALE_RIGHE, px: PX.testo },
    sintomo: { max: G.cs.w - 24, righe: SINTOMO_RIGHE, px: PX.testo },
    ore: { max: G.cs.w - 24 },
  };
}
export const VIEWBOX = VB;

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
  const RUOLO = { ok: "ok", avviso: "avviso", errore: "errore", bloccante: "errore", cmd: "tenue" };
  const GLIFO = { ok: "✓", avviso: "!", errore: "✗", bloccante: "✗" };

  const s = { vista: "valigia", comandi: [], ...sc.riferimento, scelte: {}, verificato: false };
  let ultimoCambiato = null;
  let ultimaApertura = null;
  let ultimoEsitoMacchina = null;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' rivelate, una per ogni comando dello studente (mai a tempo)

  // ------------------------------------------------ comandi (finestra ③): solo quelli del passo
  const comandi = h("aside", { class: "pannello" });
  const zone = {};
  const bottoni = {};
  for (const c of sc.comandi) {
    if (c.tipo === "azione") {
      zone[c.id] = h("div", { class: "vl-comando", "data-comando": c.id }, h("button", { class: "btn btn-primario", style: { width: "100%", "justify-content": "center" }, onclick: () => apri() }, c.etichetta));
      continue;
    }
    const lunghi = c.valori.some((v) => v.testo.length > 12);
    bottoni[c.id] = c.valori.map((v) => h("button", { "data-v": String(v.v), onclick: () => cambia({ [c.campo]: v.v }, c.campo) }, v.testo));
    zone[c.id] = h("div", { class: "vl-comando", "data-comando": c.id }, h("h4", {}, c.etichetta), h("div", { class: `segmentato${lunghi ? " verticale" : ""}`, role: "group", "aria-label": c.etichetta }, ...bottoni[c.id]));
  }
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.oggetti.map((o) => h("option", { value: o.id }, o.chiave)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "vl-scelta" }, h("span", {}, riempi(T.sintomo_breve, { n: i + 1 })), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(zone), zonaDecidi);

  // ------------------------------------------------ scena (finestra ②)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  const cam = S.camera;
  scena.append(S.svg);
  // valigia
  const gValigia = s_("g", {});
  gValigia.append(s_("rect", { x: G.valigia.x, y: G.valigia.y, width: G.valigia.w, height: G.valigia.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 }));
  const geo0 = geometriaEtichette(sc, kit, s);
  const eV = geo0.find((e) => e.id === "valigia");
  gValigia.append(tx({ class: "ka-mono", x: eV.x, y: eV.y, "font-size": eV.px, "font-weight": 800, fill: C("agente", "testo") }, eV.testo));
  const tessere = {};
  sc.oggetti.forEach((o, i) => {
    const r = riquadroTessera(i);
    const g = s_("g", { "data-oggetto": o.id });
    const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 9, fill: C("carta"), stroke: C("ok"), "stroke-width": 2 });
    const nome = tx({ class: "ka-mono", x: r.x + 10, y: r.y + 17, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, o.chiave);
    const corto = tx({ x: r.x + 10, y: r.y + 35, "font-size": PX.testo, fill: C("tenue") }, " ");
    const icona = s_("circle", { cx: r.x + r.w - 15, cy: r.y + r.h / 2, r: 10, fill: C("ok") });
    const glifo = tx({ x: r.x + r.w - 15, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, "✓");
    g.append(fondo, nome, corto, icona, glifo);
    gValigia.append(g);
    tessere[o.id] = { g, fondo, corto, icona, glifo, r, i };
  });
  // binario, cassetta dei segreti, repo
  const gMezzo = s_("g", {});
  const trB = kit.tracciato(tracciatoValigia());
  const binario = s_("path", { d: trB.d, fill: "none", stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" });
  const cassetta = s_("rect", { x: G.cassetta.x, y: G.cassetta.y, width: G.cassetta.w, height: G.cassetta.h, rx: 10, fill: C("carta"), stroke: C("identita_3"), "stroke-width": 2 });
  const eS = geo0.find((e) => e.id === "segreti");
  const chiaveIcona = (x, y, ruolo) => s_("g", {}, s_("circle", { cx: x, cy: y, r: 6, fill: "none", stroke: C(ruolo), "stroke-width": 3 }), s_("path", { d: `M${x + 6},${y} h16 m-5,0 v6 m-5,-6 v5`, fill: "none", stroke: C(ruolo), "stroke-width": 3 }));
  const repoBox = s_("rect", { x: G.repo.x, y: G.repo.y, width: G.repo.w, height: G.repo.h, rx: 10, fill: C("carta"), stroke: C("neutro"), "stroke-width": 2 });
  const eR = geo0.find((e) => e.id === "repo");
  const repoStato = tx({ x: G.repo.x + 8, y: G.repo.y + 42, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, E.repo_pulito);
  gMezzo.append(binario, cassetta, tx({ x: eS.x, y: eS.y, "font-size": eS.px, "font-weight": 800, fill: C("identita_3", "testo") }, eS.testo), chiaveIcona(G.cassetta.x + 18, G.cassetta.y + 38, "identita_3"),
    repoBox, tx({ x: eR.x, y: eR.y, "font-size": eR.px, "font-weight": 800, fill: C("inchiostro") }, eR.testo), repoStato);
  const scia = s_("path", { d: "M0,0", fill: "none", stroke: C("azione"), "stroke-width": 2, "stroke-dasharray": "5 5", opacity: 0 });
  gMezzo.append(scia);
  // codespace
  const gCs = s_("g", {});
  const csBox = s_("rect", { x: G.cs.x, y: G.cs.y, width: G.cs.w, height: G.cs.h, rx: 14, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
  const csTitolo = tx({ x: G.cs.x + 12, y: G.cs.y + 22, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, E.codespace);
  const chipFondo = s_("rect", { x: G.chip.x, y: G.chip.y, width: G.chip.w, height: G.chip.h, rx: 8, fill: C("agente", "testo") });
  const chipTesto = tx({ x: G.chip.x + G.chip.w / 2, y: G.chip.y + 17, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, " ");
  const gChip = s_("g", {}, chipFondo, chipTesto);
  const term = s_("rect", { x: G.term.x, y: G.term.y, width: G.term.w, height: G.term.h, rx: 8, fill: C("fondo"), stroke: C("inchiostro"), "stroke-width": 1.5 });
  const righe = s_("g", {});
  const gMacchine = s_("g", {});
  const gSintomo = s_("g", {});
  gCs.append(csBox, csTitolo, gChip, term, righe, gMacchine, gSintomo);
  // oggetti in viaggio: la valigia in miniatura, la scintilla, la chiave (nascono al loro punto di partenza, mai in 0,0)
  const mini = s_("g", { opacity: 0 }, s_("rect", { x: -14, y: -10, width: 28, height: 20, rx: 4, fill: C("agente"), stroke: C("carta"), "stroke-width": 2 }));
  const scintilla = s_("circle", { r: 7, fill: C("ok"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
  const chiave = s_("g", { opacity: 0 }, chiaveIcona(-10, 0, "identita_3"));
  const note = s_("g", {});
  R.posiziona(mini, trB.inizio);
  R.posiziona(scintilla, trB.inizio);
  R.posiziona(chiave, { x: G.cassetta.x + G.cassetta.w / 2, y: G.cassetta.y + G.cassetta.h });
  cam.append(gValigia, gMezzo, gCs, mini, scintilla, chiave, note);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato (senza movimento)
  function disegnaTessera(o) {
    const t = tessere[o.id];
    const liv = o.id === "requisito" ? livelloRequisito(sc, s) : variante(sc, s, o.id).livello;
    const v = variante(sc, s, o.id);
    const assente = !v.json;
    const r = RUOLO[liv];
    t.fondo.style.setProperty("stroke", assente ? C("neutro") : C(r));
    t.fondo.style.setProperty("stroke-dasharray", assente ? "6 4" : "none");
    t.fondo.style.setProperty("fill", assente ? C("neutro", "chiaro") : C("carta"));
    t.corto.textContent = v.corto;
    t.corto.setAttribute("fill", liv === "ok" ? C("tenue") : C(r, "testo"));
    t.icona.style.setProperty("fill", C(r, "testo"));
    t.glifo.textContent = GLIFO[liv];
    return liv;
  }
  async function trasformaTessera(o) {
    const t = tessere[o.id];
    const ok = await R.trasforma(t.g, { opacity: 0.2 }, { durata: D.breve });
    disegnaTessera(o);
    if (!ok) return false;
    await R.trasforma(t.g, { opacity: 1 }, { durata: D.media });
    return R.pulsa(t.g, { scala: 1.04 });
  }
  function disegnaChip() {
    const m = macchinaEffettiva(sc, s);
    chipTesto.textContent = riempi(T.chip_core, { core: m.core });
    chipFondo.style.setProperty("fill", C(livelloMacchina(sc, s) === "ok" ? "agente" : "avviso", "testo"));
  }
  function disegnaRepo(chiaveNelRepo) {
    repoBox.style.setProperty("stroke", chiaveNelRepo ? C("errore") : C("neutro"));
    repoBox.style.setProperty("fill", chiaveNelRepo ? C("errore", "chiaro") : C("carta"));
    repoStato.textContent = chiaveNelRepo ? E.repo_chiave : E.repo_pulito;
    repoStato.setAttribute("fill", chiaveNelRepo ? C("errore", "testo") : C("ok", "testo"));
  }
  function rigaSvg(k, riga) {
    const ruolo = RUOLO[riga.tipo] || "inchiostro";
    return tx({ class: "ka-mono", x: G.term.x + 8, y: rigaTerminaleY(k), "font-size": PX.testo, "font-weight": riga.tipo === "cmd" ? 500 : 700, fill: C(ruolo, "testo") }, riga.testo);
  }
  function disegnaMacchine(evidenzia = true) {
    gMacchine.replaceChildren();
    const ammesse = macchineAmmesse(sc, s).map((m) => m.core);
    const eff = macchinaEffettiva(sc, s);
    const carte = {};
    macchine(sc).forEach((m, k) => {
      const r = riquadroCarta(k);
      const fuori = !ammesse.includes(m.core);
      const g = s_("g", { "data-core": String(m.core) });
      const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: fuori ? C("neutro", "chiaro") : C("carta"), stroke: fuori ? C("neutro") : C("agente"), "stroke-width": 2, "stroke-dasharray": fuori ? "6 4" : "none" });
      g.append(fondo, tx({ x: r.x + 12, y: r.y + 24, "font-size": PX.nome, "font-weight": 800, fill: fuori ? C("neutro", "testo") : C("agente", "testo") }, riempi(T.chip_core, { core: m.core })),
        tx({ x: r.x + 12, y: r.y + 48, "font-size": PX.testo, fill: fuori ? C("neutro", "testo") : C("inchiostro") }, riempi(T.ore_card, { ore: m.ore })));
      const sotto = tx({ x: r.x + r.w - 12, y: r.y + 24, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("neutro", "testo"), opacity: fuori ? 1 : 0 }, E.sotto_minimo);
      g.append(sotto);
      gMacchine.append(g);
      carte[m.core] = { g, fondo, sotto, r };
    });
    const re = riquadroCarta(macchine(sc).findIndex((m) => m.core === eff.core));
    const anello = s_("rect", { x: -4, y: -4, width: G.carta.w + 8, height: G.carta.h + 8, rx: 13, fill: "none", stroke: C("agente", "testo"), "stroke-width": 3.5 });
    R.posiziona(anello, { x: re.x, y: re.y });
    const etOre = geometriaEtichette(sc, kit, { ...s, vista: "macchina" }).find((e) => e.id === "ore_macchina");
    const numero = tx({ x: G.cs.x + 12, y: 356, "font-size": PX.numero, "font-weight": 800, fill: C(livelloMacchina(sc, s) === "ok" ? "ok" : "avviso", "testo") }, riempi(T.ore_numero, { ore: eff.ore }));
    gMacchine.append(anello, tx({ x: etOre.x, y: etOre.y, "font-size": PX.testo, fill: C("tenue") }, etOre.testo), numero);
    return { carte, anello, numero, eff, evidenzia };
  }
  function disegnaVista() {
    const v = s.vista;
    term.setAttribute("opacity", v === "valigia" ? "1" : "0");
    righe.setAttribute("opacity", v === "valigia" ? "1" : "0");
    gChip.setAttribute("opacity", v === "valigia" ? "1" : "0");
    gMacchine.setAttribute("opacity", v === "macchina" ? "1" : "0");
    gSintomo.setAttribute("opacity", v === "decidi" ? "1" : "0");
    csTitolo.textContent = v === "macchina" ? E.scegli_macchina : E.codespace;
    gMacchine.replaceChildren();
    gSintomo.replaceChildren();
    if (v === "macchina") disegnaMacchine();
    if (v === "decidi") disegnaSintomo(0, null);
  }
  function disegnaSintomo(i, riga) {
    gSintomo.replaceChildren();
    const c = sc.casi[i];
    const L = limiti().sintomo;
    gSintomo.append(tx({ x: G.cs.x + 12, y: G.cs.y + 52, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, riempi(T.sintomo, { n: i + 1, totale: sc.casi.length })));
    gSintomo.append(tx({ x: G.cs.x + 12, y: G.cs.y + 78, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(c.testo, PX.testo, L.max).slice(0, L.righe)));
    if (riga) {
      const scelta = riga.scelta ? riempi(T.tua_scelta, { scelta: oggetto(sc, riga.scelta).chiave }) : T.nessuna_scelta;
      const ruolo = riga.esito === "giusto" ? "ok" : riga.esito === "quasi" ? "avviso" : "neutro";
      gSintomo.append(tx({ class: "ka-mono", x: G.cs.x + 12, y: 236, "font-size": PX.testo, fill: C("tenue") }, scelta));
      const verdetto = tx({ x: G.cs.x + 12, y: 262, "font-size": PX.nome, "font-weight": 800, fill: C(ruolo, "testo") }, riga.breve);
      gSintomo.append(verdetto, tx({ class: "ka-mono", x: G.cs.x + 12, y: 288, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, riga.migliore));
      return verdetto;
    }
    return null;
  }
  function disegnaFermo() {
    R.annulla();
    for (const o of sc.oggetti) disegnaTessera(o);
    for (const t of Object.values(tessere)) { t.g.style.removeProperty("opacity"); t.g.style.removeProperty("transform"); }
    disegnaChip();
    disegnaRepo(false);
    righe.replaceChildren();
    note.replaceChildren();
    for (const x of [mini, scintilla, chiave]) x.setAttribute("opacity", "0");
    scia.setAttribute("opacity", "0");
    csBox.style.setProperty("stroke", C("agente"));
    disegnaVista();
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ finestra ④
  function scatolaEsercizio() {
    return h("div", { class: "vl-esercizio" }, h("b", {}, `${E.esercizio_titolo}: ${riempi(T.esercizio, { n: sc.esercizio.numero, titolo: sc.esercizio.titolo })}`),
      h("ul", {}, ...E.esercizio_punti.map((p) => h("li", {}, p))));
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda[vista]). Senza la voce si ferma. */
  function schedaLegenda(vista) {
    const righe = sc.legenda[vista];
    if (!Array.isArray(righe) || !righe.length) throw new Error(`legenda mancante per la vista «${vista}»`);
    return h("div", { class: "vl-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "vl-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      if (s.verificato) {
        const v = verifica(sc, s);
        const tutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!tutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, tutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        figli.push(h("div", { class: "vl-casi" }, ...v.righe.slice(0, rivelati).map((r) => h("div", { class: `vl-caso ${r.esito}` }, r.testo))));
      } else figli.push(h("p", {}, E.consegna_decidi));
    } else if (s.vista === "macchina") {
      figli.push(h("h3", {}, E.titolo_destra));
      if (ultimoEsitoMacchina) figli.push(h("div", { class: `esito-scheda ${ultimoEsitoMacchina.classe}`, "aria-live": "polite" }, h("div", {}, ultimoEsitoMacchina.testo)));
      figli.push(h("p", { class: "vl-nota" }, riempi(T.nota_quota, { quota_ore_core: sc.piano_gratuito.ore_core })));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      const a = ultimaApertura;
      if (a) {
        const classe = { ok: "ok", avviso: "avviso", errore: "male", bloccante: "male" }[a.classe];
        figli.push(h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, h("b", {}, a.verdetto), h("div", {}, a.riepilogo))));
        const motivi = a.passi.filter((p) => p.livello !== "ok" || p.oggetto === ultimoCambiato);
        if (motivi.length) figli.push(h("div", { class: "vl-motivi" }, ...motivi.map((p) => h("div", { class: p.livello },
          riempi(T.riga_esito, { tipo: T[`livello_${p.livello}`], nome: oggetto(sc, p.oggetto).chiave, perche: variante(sc, s, p.oggetto).perche })))));
      }
      figli.push(h("h4", {}, E.titolo_file));
      const f = fileComposto(sc, s);
      figli.push(h("pre", { class: "vl-file", "aria-label": sc.nome_file }, ...f.righe.map((r) => h("span", { class: r.oggetto && r.oggetto === ultimoCambiato ? "vl-attiva" : null }, r.testo))));
      figli.push(h("p", {}, E.nota_file));
    }
    figli.push(schedaLegenda(s.vista), h("div", { class: "vl-regola" }, E.regola), scatolaEsercizio());
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [id, z] of Object.entries(zone)) z.classList.toggle("nascosto", s.vista === "decidi" || !s.comandi.includes(id));
    for (const c of sc.comandi) if (bottoni[c.id]) bottoni[c.id].forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(s[c.campo]))));
    zonaDecidi.classList.toggle("nascosto", s.vista !== "decidi");
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }

  // ------------------------------------------------ animazioni
  const tutteTessere = () => Object.values(tessere).map((t) => t.g);
  async function viaggioScintilla(i, k, tipo) {
    const tr = kit.tracciato(tracciatoScintilla(i, k));
    scia.setAttribute("d", tr.d);
    scia.style.setProperty("stroke", C(RUOLO[tipo] === "tenue" ? "azione" : RUOLO[tipo]));
    scia.setAttribute("opacity", "0.8");
    scintilla.style.setProperty("fill", C(RUOLO[tipo] === "tenue" ? "azione" : RUOLO[tipo]));
    R.posiziona(scintilla, tr.inizio);
    scintilla.setAttribute("opacity", "1");
    const ok = await R.viaggia(scintilla, tr, { durata: D.viaggio * 0.5 });
    scintilla.setAttribute("opacity", "0");
    scia.setAttribute("opacity", "0");
    return ok;
  }
  async function scriviRiga(k, riga) {
    const t = rigaSvg(k, riga);
    righe.append(t);
    return R.anima(t, [{ opacity: 0, translate: "-6px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 2 });
  }
  async function apri() {
    if (s.vista !== "valigia") return true;
    R.annulla();
    disegnaFermo();
    const a = apertura(sc, s);
    ultimaApertura = null;
    disegnaDestra();
    // la valigia viaggia sul binario fino al codespace (il binario scorre)
    mini.setAttribute("opacity", "1");
    R.posiziona(mini, trB.inizio);
    const flusso = R.nastro(binario, { tratteggio: [12, 8] });
    let ok = await R.viaggia(mini, trB);
    flusso.ferma();
    mini.setAttribute("opacity", "0");
    if (!ok) return false;
    if (!(await R.pulsa(csBox, { scala: 1.02 }))) return false;
    // ogni oggetto scrive le sue righe: la tessera si accende, la scintilla porta la riga nel terminale
    let k = 0;
    for (const p of a.passi) {
      const t = tessere[p.oggetto];
      R.evidenzia([t.g], tutteTessere());
      for (const riga of p.righe) {
        if (riga.tipo !== "cmd" && !(await viaggioScintilla(t.i, k, riga.tipo))) return false;
        if (!(await scriviRiga(k, riga))) return false;
        k += 1;
      }
      if (p.oggetto === "segreto" && p.chiave_da) {
        // la chiave: dalla cassetta dei segreti al terminale, oppure dalla valigia giu' nel repo
        const tr = kit.tracciato(tracciatoChiave(p.chiave_da));
        R.posiziona(chiave, tr.inizio);
        chiave.setAttribute("opacity", "1");
        ok = await R.viaggia(chiave, tr);
        chiave.setAttribute("opacity", "0");
        if (!ok) return false;
        if (p.chiave_da === "file") {
          disegnaRepo(true);
          await R.scuoti(repoBox);
        } else await R.pulsa(cassetta, { scala: 1.05 });
      }
      if (p.oggetto === "requisito") disegnaChip();
      if (p.livello === "errore" || p.livello === "bloccante") await R.scuoti(t.g, { ampiezza: 3 });
    }
    R.ripristina(tutteTessere());
    if (!(await scriviRiga(k, a.stato))) return false;
    csBox.style.setProperty("stroke", C(RUOLO[a.classe]));
    await R.pulsa(csBox, { scala: 1.02 });
    ultimaApertura = a;
    disegnaDestra();
    return true;
  }
  /** Vista macchina: il minimo esclude le carte sotto di lui, la scelta si sposta (o rimbalza), le ore contano. */
  async function animaMacchina(campo, prima) {
    const eff = macchinaEffettiva(sc, s);
    const vista = disegnaMacchine();
    const ammesse = macchineAmmesse(sc, s).map((m) => m.core);
    const prec = macchinaEffettiva(sc, prima);
    // il numero parte dal valore di prima e conta
    vista.numero.textContent = riempi(T.ore_numero, { ore: prec.ore });
    const kPrima = macchine(sc).findIndex((m) => m.core === prec.core);
    const rp = riquadroCarta(kPrima);
    R.posiziona(vista.anello, { x: rp.x, y: rp.y });
    if (campo === "requisito") {
      // una scintilla dalla tessera hostRequirements alle carte; quelle sotto il minimo si spengono una per una
      const ti = tessere.requisito;
      await trasformaTessera(oggetto(sc, "requisito"));
      if (!(await viaggioScintilla(ti.i, 2, livelloMacchina(sc, s)))) return false;
      for (const m of macchine(sc)) {
        const c = vista.carte[m.core];
        if (!ammesse.includes(m.core)) { c.sotto.setAttribute("opacity", "0"); await R.trasforma(c.sotto, { opacity: 1 }, { durata: D.media }); await R.scuoti(c.g, { ampiezza: 4 }); }
      }
    }
    const kDopo = macchine(sc).findIndex((m) => m.core === eff.core);
    if (campo === "macchina" && eff.rifiutata) {
      // scelta sotto il minimo: l'anello va verso la carta, rimbalza e torna alla piu' piccola ammessa
      const kS = macchine(sc).findIndex((m) => m.core === eff.scelta);
      const rs = riquadroCarta(kS);
      const tr = kit.tracciato([{ linea: [{ x: rp.x, y: rp.y }, { x: rs.x, y: rs.y }] }]);
      const sotto = vista.carte[eff.scelta].sotto;
      if (!(await R.rimbalza(vista.anello, tr, { fino: 0.85, suUrto: () => { R.scuoti(vista.carte[eff.scelta].g); sotto.setAttribute("fill", C("errore", "testo")); R.pulsa(sotto, { scala: 1.15 }); } }))) return false;
    }
    const rd = riquadroCarta(kDopo);
    const corrente = { x: rp.x, y: rp.y };
    if (kDopo !== kPrima) {
      const tr = kit.tracciato([{ linea: [corrente, { x: rd.x, y: rd.y }] }]);
      if (!(await R.viaggia(vista.anello, tr))) return false;
    }
    const ok = await R.contatore(vista.numero, prec.ore, eff.ore, { formatta: (n) => riempi(T.ore_numero, { ore: n }) });
    if (ok && prec.ore !== eff.ore) R.pulsa(vista.numero, { scala: 1.15 });
    return ok;
  }
  function esitoMacchina() {
    const eff = macchinaEffettiva(sc, s);
    const requisito = variante(sc, s, "requisito").perche;
    const testo = eff.rifiutata
      ? riempi(T.esito_rifiutata, { scelta: eff.scelta, minimo: eff.minimo, core: eff.core, ore: eff.ore })
      : riempi(T.esito_macchina, { requisito, core: eff.core, ore: eff.ore });
    return { testo, classe: eff.rifiutata ? "male" : livelloMacchina(sc, s) === "ok" ? "ok" : "avviso" };
  }

  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» rivela la prima spiegazione, ogni pressione dopo («Mostra la
   * prossima») rivela la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo fra un caso e
   * l'altro: lo studente legge quanto vuole. Un comando dato durante l'animazione la interrompe: la spiegazione non si
   * salta, si ripete alla pressione dopo.
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && rivelati >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; rivelati = 0; }
    const i = rivelati;
    disegnaFermo();
    const v = verifica(sc, s);
    const c = sc.casi[i];
    const riga = v.righe[i];
    disegnaSintomo(i, null);
    if (!(await R.attendi(D.pausa))) return false;
    // dal sintomo al campo giusto (pallino a ritroso), il campo si sistema
    const t = tessere[c.migliore];
    const tr = kit.tracciato(tracciatoScintilla(t.i, 3));
    scia.setAttribute("d", tr.d);
    scia.style.setProperty("stroke", C("azione"));
    scia.setAttribute("opacity", "0.8");
    scintilla.style.setProperty("fill", C("azione"));
    scintilla.setAttribute("opacity", "1");
    R.evidenzia([t.g], tutteTessere());
    let ok = await R.viaggia(scintilla, tr, { da: 1, a: 0, durata: D.viaggio });
    scintilla.setAttribute("opacity", "0");
    scia.setAttribute("opacity", "0");
    if (!ok) return false;
    // il campo passa allo stato difettoso e poi a quello corretto (trasformazione visibile)
    const difetto = { ...s };
    const o = oggetto(sc, c.migliore);
    const guasta = o.valori.find((x) => x.id !== String(c.correzione[c.migliore]));
    Object.assign(s, { [c.migliore]: guasta.id });
    disegnaTessera(o);
    await R.scuoti(t.g, { ampiezza: 4 });
    Object.assign(s, difetto);
    Object.assign(s, c.correzione);
    ok = await trasformaTessera(o);
    Object.assign(s, difetto);
    disegnaTessera(o);
    if (!ok) return false;
    if (riga.scelta && riga.scelta !== c.migliore) await R.scuoti(tessere[riga.scelta].g, { ampiezza: 6 });
    const verdetto = disegnaSintomo(i, riga);
    if (verdetto && !(await R.anima(verdetto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    R.ripristina(tutteTessere());
    rivelati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return true;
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

  // ------------------------------------------------ comandi -> stato -> animazione
  async function cambia(diff, campo) {
    R.annulla();
    const prima = { ...s };
    Object.assign(s, diff);
    s.verificato = false;
    ultimoCambiato = campo === "macchina" ? "requisito" : campo;
    aggiornaComandi();
    if (s.vista === "macchina") {
      disegnaFermo();
      ultimoEsitoMacchina = null;
      disegnaDestra();
      const ok = await animaMacchina(campo, prima);
      if (!ok) return;
      ultimoEsitoMacchina = esitoMacchina();
      disegnaDestra();
      return;
    }
    if (campo && tessere[campo]) {
      disegnaFermo();
      for (const o of sc.oggetti) if (o.id !== campo) disegnaTessera(o);
      Object.assign(s, prima); disegnaTessera(oggetto(sc, campo)); Object.assign(s, diff);
      if (!(await trasformaTessera(oggetto(sc, campo)))) return;
    }
    await apri();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!Array.isArray(nuovo.comandi)) throw new Error("stato_animazione: comandi deve essere un elenco");
    for (const id of nuovo.comandi) if (!sc.comandi.some((c) => c.id === id)) throw new Error(`stato_animazione: comando sconosciuto «${id}»`);
    for (const o of sc.oggetti) variante(sc, nuovo, o.id);
    if (!macchine(sc).some((m) => m.core === Number(nuovo.macchina))) throw new Error(`stato_animazione: macchina sconosciuta «${nuovo.macchina}»`);
    for (const [id, r] of Object.entries(nuovo.scelte || {})) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.oggetti.some((o) => o.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) } });
    rivelati = s.verificato ? sc.casi.length : 0;
    ultimoCambiato = null;
    ultimaApertura = null;
    ultimoEsitoMacchina = s.vista === "macchina" ? esitoMacchina() : null;
    disegnaFermo();
    if (s.vista === "valigia") apri();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => rivelati, stato: s, apertura: () => apertura(sc, s), verifica: () => verifica(sc, s), regia: R, apri, controlla, cambia },
  };
}
