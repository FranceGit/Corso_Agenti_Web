// Lezione interattiva "Il controllo scritto in GitHub Actions" (PO7.3, approfondimento C di O7; componente
// casello_rilascio), con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Una
// fascia porta la modifica mandata al repo verso i lead: il riquadro del filtro «paths» decide se il controllo parte,
// il job «valuta» avvia i casi di prova con il backend finto, il job «rilascia» parte solo se la linea «needs: valuta»
// c'e' e i casi passano. Ogni modifica e' un rettangolo con il nome di cio' che cambia. Con «continue-on-error» la linea
// che ferma la modifica e' tratteggiata e cede; senza «needs» il rilascio passa sopra, senza aspettare; un job bloccato
// consuma i minuti del mese finche' timeout-minutes (la croce) non lo ferma. Le righe del file sotto la fascia cambiano
// con i comandi. «Decidi tu»: una situazione per pressione. La finestra 4 mostra sempre la legenda; nel passo dei
// minuti anche la nota del credito D'ESEMPIO. Testi e numeri dallo scenario (versioni e tempo massimo dalla config
// dell'esercizio 13, scritti dal generatore della lezione).

const COMPONENTE = "casello_rilascio";
const PASSI = ["paths", "continua", "needs", "minuti", "decidi"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 24, mono: 14 };

const STILE = `
.lz-${COMPONENTE} .cr-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .cr-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .cr-nota { font-size: 13px; color: var(--ka-tenue); margin: 2px 0 6px; }
.lz-${COMPONENTE} .cr-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .cr-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .cr-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .cr-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cr-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .cr-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .cr-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .cr-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 5px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .cr-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .cr-caso.sbagliato, .lz-${COMPONENTE} .cr-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .cr-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .cr-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .cr-voce { margin: 3px 0; }
.lz-${COMPONENTE} .cr-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .cr-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-1); background: var(--ka-identita-1-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Confronto semplificato dei percorsi di GitHub Actions: «**.py» (estensione), «cartella/**», nome esatto. */
export function corrisponde(schema, file) {
  if (schema.startsWith("**")) return file.endsWith(schema.slice(2));
  if (schema.endsWith("/**")) return file.startsWith(schema.slice(0, -2));
  return file === schema;
}
export function filtro(sc, s) {
  const f = sc.filtri[s.paths];
  if (!f) throw new Error(`filtro paths sconosciuto: ${s.paths}`);
  return f;
}
export function auto(sc, id) {
  const a = sc.auto.find((x) => x.id === id);
  if (!a) throw new Error(`automobile sconosciuta: ${id}`);
  return a;
}
/** Il workflow parte se almeno un file cambiato dal commit corrisponde a uno schema del filtro. */
export function parte(sc, s, idAuto) {
  return auto(sc, idAuto).file.some((f) => filtro(sc, s).some((p) => corrisponde(p, f)));
}
/** Minuti consumati dalla corsa (solo nei repo privati: nei pubblici i runner standard sono gratuiti). */
export function minuti(sc, s, idAuto) {
  if (!parte(sc, s, idAuto)) return 0;
  const a = auto(sc, idAuto);
  const m = a.ciclo ? (s.timeout ? sc.minuti.timeout : sc.minuti.predefinito) : sc.minuti.durata_job * 2;
  return s.repo === "pubblico" ? 0 : m;
}
/**
 * Come finisce la corsa di un commit: tipo, classe, se la valutazione gira, se il rilascio avviene e da dove passa.
 * tipi: senza_controllo, nessun_bisogno, rilasciato, bloccato, sfondato, sorpasso, tagliato, consumato.
 */
export function corsa(sc, s, idAuto) {
  const a = auto(sc, idAuto);
  const T = sc.testi;
  let tipo;
  const avvia = parte(sc, s, idAuto);
  let rilascio = false, valutaVerde = null;
  if (!avvia) { tipo = a.rischio ? "senza_controllo" : "nessun_bisogno"; rilascio = a.rischio; }
  else if (a.ciclo) { tipo = s.timeout ? "tagliato" : "consumato"; valutaVerde = false; }
  else {
    valutaVerde = a.valutazione === "verde";
    const jobOk = valutaVerde || s.continua;
    if (!s.needs) { rilascio = true; tipo = valutaVerde ? "rilasciato" : "sorpasso"; }
    else { rilascio = jobOk; tipo = valutaVerde ? "rilasciato" : s.continua ? "sfondato" : "bloccato"; }
  }
  const male = ["senza_controllo", "sfondato", "sorpasso", "consumato"].includes(tipo);
  const classe = male ? "male" : tipo === "tagliato" ? "avviso" : "ok";
  const m = minuti(sc, s, idAuto);
  const valori = { targa: a.targa, minuti: m, timeout: sc.minuti.timeout, predefinito: sc.minuti.predefinito };
  return { tipo, classe, avvia, valutaVerde, rilascio, sorpasso: avvia && !s.needs && !a.ciclo, minuti: m, breve: riempi(T[`breve_${tipo}`], valori), testo: riempi(T[`esito_${tipo}`], valori) };
}
/** Le righe del workflow che contano in questo stato (le altre del file restano uguali). */
export function righeWorkflow(sc, s, maxCaratteri = 64) {
  const Y = sc.yaml;
  const q = (x) => JSON.stringify(x);
  // la riga dei paths va a capo dopo una virgola quando supera la larghezza della striscia
  const pezzi = filtro(sc, s).map(q);
  const righePaths = [];
  let cur = `${Y.paths}: [`;
  pezzi.forEach((p, i) => {
    const pezzo = `${p}${i < pezzi.length - 1 ? ", " : "]"}`;
    if (cur.trim().length && (cur + pezzo).trimEnd().length > maxCaratteri) { righePaths.push(cur.trimEnd()); cur = " ".repeat(Y.paths.length + 3); }
    cur += pezzo;
  });
  righePaths.push(cur);
  return [
    ...righePaths.map((t) => ({ id: "paths", testo: t, attiva: true })),
    { id: "continua", testo: `${Y.continua}: true`, attiva: s.continua },
    { id: "needs", testo: `${Y.needs}: valuta`, attiva: s.needs },
    { id: "timeout", testo: `${Y.timeout}: ${sc.minuti.timeout}`, attiva: s.timeout },
  ];
}
/** Il file del workflow nello stato attuale, in due parti: «on» (cartello) e «jobs» (caselli). Righe con rientro. */
export function yamlFile(sc, s, parte) {
  const Y = sc.yaml;
  const righe = [];
  if (parte === "on") {
    righe.push({ testo: "on:" });
    for (const evento of Y.eventi) {
      righe.push({ testo: `  ${evento}:` }, { testo: `    ${Y.paths}:`, chiave: "paths" });
      for (const p of filtro(sc, s)) righe.push({ testo: `      - ${JSON.stringify(p)}`, chiave: "paths" });
    }
    return righe;
  }
  if (parte !== "jobs") throw new Error(`parte del workflow sconosciuta: ${parte}`);
  for (const r of Y.jobs) {
    if (r.chiave === "continua" && !s.continua) continue;
    if (r.chiave === "needs" && !s.needs) continue;
    if (r.chiave === "timeout" && !s.timeout) continue;
    righe.push({ testo: riempi(r.testo, { timeout: sc.minuti.timeout }), chiave: r.chiave || null });
  }
  return righe;
}
/** Riscontro del «Decidi tu»: per ogni workflow, qual e' la falla. */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.workflow.map((w, i) => {
    const scelta = s.scelte[w.id] || "";
    const e = !scelta ? "vuoto" : scelta === w.falla ? "giusto" : "sbagliato";
    return { id: w.id, esito: e, testo: riempi(T[`ver_${e}`], { n: i + 1, falla: sc.etichette[`falla_${w.falla}`], spiega: w.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    strada: { x: 8, y: 140, w: 584, h: 46 },
    cartello: { x: 82, y: 84, w: 82, h: 46 },
    casello: { valuta: { x: 190, y: 194, w: 92, h: 38 }, rilascia: { x: 350, y: 194, w: 92, h: 38 } },
    produzione: { x: 488, y: 90, w: 104, h: 96 },
    minuti: { x: 424, y: 30, w: 168, h: 54 },
    sorpasso_y: 104,
    cavo_y: 250,
    yaml: { x: 8, y: 272, w: 584, h: 114, riga: 18, righe_max: 5 },
    banda: { x: 8, y: 392, w: 584, h: 42 },
    auto: { w: 100, h: 30 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
const yStrada = F.strada.y + F.strada.h / 2;
const CARATTERI_STRISCIA = (w) => Math.floor((w - 24) / (0.62 * 14));
export const sbarra = (id) => F.casello[id].x + F.casello[id].w; // x della sbarra del casello
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    targa: { max: F.auto.w - 10, px: PX.testo },
    yaml: { max: F.yaml.w - 24, px: PX.mono },
    minuti: { max: F.minuti.w - 20, px: PX.testo },
    cartello: { max: F.cartello.w - 12, px: PX.mono },
  };
}
/** Tappe (x del centro dell'auto) e tracciati: strada principale e corsia di sorpasso. */
export function tappe() {
  const m = F.auto.w / 2 + 6;
  return { partenza: F.strada.x + F.auto.w / 2 + 4, filtro: F.cartello.x + F.cartello.w / 2, valuta: sbarra("valuta") - m, rilascia: sbarra("rilascia") - m, arrivo: F.produzione.x - m + 8 };
}
export function tracciatoStrada() { return [{ linea: [{ x: tappe().partenza, y: yStrada }, { x: tappe().arrivo, y: yStrada }] }]; }
export const frazione = (x) => (x - tappe().partenza) / (tappe().arrivo - tappe().partenza);
export function tracciatoSorpasso() {
  const t = tappe();
  const da = { x: t.filtro + 30, y: yStrada }, a = { x: sbarra("valuta") + 70, y: yStrada };
  return [
    { cubica: [da, { x: da.x + 30, y: yStrada }, { x: da.x + 20, y: F.sorpasso_y }, { x: da.x + 60, y: F.sorpasso_y }] },
    { linea: [{ x: da.x + 60, y: F.sorpasso_y }, { x: a.x - 50, y: F.sorpasso_y }] },
    { cubica: [{ x: a.x - 50, y: F.sorpasso_y }, { x: a.x - 10, y: F.sorpasso_y }, { x: a.x - 30, y: yStrada }, a] },
    { linea: [a, { x: t.arrivo, y: yStrada }] },
  ];
}
export function tracciatoCavo(collegato) {
  const a = F.casello.valuta, b = F.casello.rilascia;
  const p0 = { x: b.x + 20, y: b.y + b.h }, p1 = { x: a.x + a.w - 20, y: a.y + a.h };
  return collegato
    ? `M${p0.x},${p0.y} C${p0.x},${F.cavo_y + 10} ${p1.x},${F.cavo_y + 10} ${p1.x},${p1.y}`
    : `M${p0.x},${p0.y} C${p0.x},${F.cavo_y + 14} ${p0.x - 30},${F.cavo_y + 14} ${p0.x - 44},${F.cavo_y + 6}`;
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: 10, y: 22, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  out.push({ id: "commit", x: F.strada.x + 4, y: F.strada.y - 8, anchor: "start", testo: E.commit, px: PX.testo, grassetto: true });
  out.push({ id: "cartello", x: F.cartello.x + 8, y: F.cartello.y + 19, anchor: "start", testo: E.cartello, px: PX.nome, grassetto: true, riquadro: box(F.cartello) });
  for (const id of ["valuta", "rilascia"]) { const c = F.casello[id]; out.push({ id: `casello_${id}`, x: c.x + 10, y: c.y + 25, anchor: "start", testo: E[`casello_${id}`], px: PX.nome, grassetto: true, riquadro: box(c) }); }
  kit.aCapoPx(E.produzione, PX.nome, F.produzione.w - 16, { grassetto: true }).forEach((r, k) => out.push({ id: `produzione_${k}`, x: F.produzione.x + 8, y: F.produzione.y + 24 + k * 19, anchor: "start", testo: r, px: PX.nome, grassetto: true, riquadro: box(F.produzione) }));
  out.push({ id: "minuti", x: F.minuti.x + 10, y: F.minuti.y + 19, anchor: "start", testo: E.minuti, px: PX.testo, riquadro: box(F.minuti) });
  out.push({ id: "cavo", x: (F.casello.valuta.x + F.casello.rilascia.x + F.casello.rilascia.w) / 2, y: F.cavo_y + 14, anchor: "middle", testo: E.cavo, px: PX.testo, grassetto: true, mono: true });
  out.push({ id: "yaml", x: F.yaml.x + 10, y: F.yaml.y + 15, anchor: "start", testo: E.yaml_titolo, px: PX.testo, grassetto: true, riquadro: box(F.yaml) });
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

  const s = { passo: "paths", paths: "py", continua: false, needs: true, timeout: true, repo: "privato", auto: sc.auto[0].id, scelte: {}, verificato: false };
  let diario = [];
  let ultimo = null;
  let credito = sc.minuti.credito_stima;
  let primo = null;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' mostrate, una per ogni comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non rimette a posto lo stato
  let salvaDecidi = null; // stato dello studente mentre il «Decidi tu» mostra una situazione (torna com'era alla fine)

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segPaths = segmentato(E.cmd_paths, Object.keys(sc.filtri), (v) => E[`paths_${v}`], (v) => cambia({ paths: v }));
  const segRepo = segmentato(E.cmd_repo, ["pubblico", "privato"], (v) => E[`repo_${v}`], (v) => cambia({ repo: v }));
  const inContinua = interruttore(E.cmd_continua, (v) => cambia({ continua: v }));
  const inNeeds = interruttore(E.cmd_needs, (v) => cambia({ needs: v }));
  const inTimeout = interruttore(E.cmd_timeout, (v) => cambia({ timeout: v }));
  const bottoniAuto = (ids) => h("div", { class: "cr-gruppo" }, h("h4", {}, E.cmd_manda), ...ids.map((id) => btn(auto(sc, id).nome, () => manda(id))));
  const gruppi = {
    paths: h("div", { class: "cr-gruppo" }, segPaths.nodo, bottoniAuto(sc.auto_per_passo.paths)),
    continua: h("div", { class: "cr-gruppo" }, inContinua.nodo, bottoniAuto(sc.auto_per_passo.continua)),
    needs: h("div", { class: "cr-gruppo" }, inNeeds.nodo, bottoniAuto(sc.auto_per_passo.needs)),
    minuti: h("div", { class: "cr-gruppo" }, segRepo.nodo, inTimeout.nodo, bottoniAuto(sc.auto_per_passo.minuti)),
    decidi: h("div", { class: "cr-gruppo" }),
  };
  const tendine = {};
  sc.workflow.forEach((w, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(w.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.falle.map((x) => h("option", { value: x }, E[`falla_${x}`])));
    tendine[w.id] = sel;
    gruppi.decidi.append(h("label", { class: "cr-scelta" }, h("span", {}, riempi(T.caso, { n: i + 1, testo: w.testo })), sel));
  });
  const btnControlla = btn(E.controlla, () => controlla(), true);
  gruppi.decidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), h("p", { class: "cr-nota" }, E.cmd_apri), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (id, extra = {}) => geo.filter((e) => new RegExp(`^${id}(_\\d+)?$`).test(e.id)).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...extra }, e.testo));
  const V = {};
  V.titolo = s_("g", {}, ...et("titolo", { fill: C("tenue") }));
  // strada, corsia di sorpasso
  const st0 = F.strada;
  V.strada = s_("rect", { x: st0.x, y: st0.y, width: st0.w, height: st0.h, rx: 10, fill: C("neutro", "chiaro"), stroke: C("linea"), "stroke-width": 1.5 });
  V.mezzeria = s_("path", { d: `M${st0.x + 12},${yStrada} L${F.produzione.x - 6},${yStrada}`, stroke: C("carta"), "stroke-width": 3, "stroke-dasharray": "12 10", fill: "none" });
  const trSorpasso = kit.tracciato(tracciatoSorpasso());
  V.sorpasso = s_("path", { d: trSorpasso.d, stroke: C("errore"), "stroke-width": 3, "stroke-dasharray": "6 6", fill: "none", opacity: 0 });
  V.gStrada = s_("g", {}, V.strada, V.mezzeria, ...et("commit", { fill: C("dato", "testo") }), V.sorpasso);
  // cartello del filtro paths
  const ct = F.cartello;
  V.cartelloFondo = s_("rect", { x: ct.x, y: ct.y, width: ct.w, height: ct.h, rx: 8, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 });
  V.cartelloSchema = tx({ class: "ka-mono", x: ct.x + 8, y: ct.y + 38, "font-size": PX.mono, fill: C("dato", "testo") }, " ");
  V.gCartello = s_("g", {}, s_("line", { x1: ct.x + ct.w / 2, x2: ct.x + ct.w / 2, y1: ct.y + ct.h, y2: st0.y, stroke: C("tenue"), "stroke-width": 3 }), V.cartelloFondo, ...et("cartello", { fill: C("dato", "testo") }), V.cartelloSchema);
  R.cliccabile(V.gCartello, E.apri_on, () => apriYaml("on"));
  // caselli con sbarra e luce
  V.caselli = {};
  for (const id of ["valuta", "rilascia"]) {
    const c = F.casello[id];
    const x = sbarra(id);
    const fondo = s_("rect", { class: "ka-bordo-fuoco", x: c.x, y: c.y, width: c.w, height: c.h, rx: 8, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
    const luce = s_("circle", { cx: c.x + c.w - 14, cy: c.y + c.h / 2, r: 8, fill: C("neutro") });
    const asta = s_("line", { x1: x, x2: x, y1: st0.y + st0.h, y2: st0.y + 4, stroke: C("errore", "testo"), "stroke-width": 5, "stroke-linecap": "round" });
    asta.style.setProperty("transform-box", "view-box");
    asta.style.setProperty("transform-origin", `${x}px ${st0.y + st0.h}px`);
    const g = s_("g", {}, s_("line", { x1: x, x2: x, y1: c.y, y2: st0.y + st0.h, stroke: C("tenue"), "stroke-width": 3 }), fondo, ...et(`casello_${id}`, { fill: C("agente", "testo") }), luce, asta);
    R.cliccabile(g, E.apri_jobs, () => apriYaml("jobs"));
    V.caselli[id] = { g, fondo, luce, asta, x };
  }
  V.cartelloSaltato = s_("g", { opacity: 0 });
  V.cavo = s_("path", { d: tracciatoCavo(true), fill: "none", stroke: C("agente"), "stroke-width": 3 });
  V.gCavo = s_("g", {}, V.cavo, ...et("cavo", { fill: C("agente", "testo") }));
  // produzione e minuti
  const pr = F.produzione;
  V.produzione = s_("g", {}, s_("rect", { x: pr.x, y: pr.y, width: pr.w, height: pr.h, rx: 12, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 2 }), ...et("produzione", { fill: C("ok", "testo") }));
  V.arrivati = s_("g", {});
  V.produzione.append(V.arrivati);
  const mn = F.minuti;
  V.minutiNumero = tx({ x: mn.x + 10, y: mn.y + 45, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, " ");
  V.gMinuti = s_("g", {}, s_("rect", { x: mn.x, y: mn.y, width: mn.w, height: mn.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), ...et("minuti", { fill: C("tenue") }), V.minutiNumero);
  // righe del workflow
  const ym = F.yaml;
  V.yamlRighe = s_("g", {});
  V.gYaml = s_("g", {}, s_("rect", { x: ym.x, y: ym.y, width: ym.w, height: ym.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), ...et("yaml", { fill: C("tenue") }), V.yamlRighe);
  // banda e auto
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.gBanda = s_("g", {}, V.bandaFondo, V.bandaTesto);
  const nuovaAuto = (testo) => {
    const g = s_("g", {});
    const corpo = s_("rect", { x: -F.auto.w / 2, y: -F.auto.h / 2, width: F.auto.w, height: F.auto.h, rx: 9, fill: C("dato", "testo"), stroke: C("carta"), "stroke-width": 2 });
    const targa = tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 600, fill: C("carta") }, testo);
    g.append(corpo, targa);
    R.posiziona(g, { x: tappe().partenza, y: yStrada });
    return { g, corpo, targa };
  };
  V.auto = nuovaAuto(" ");
  V.gemella = nuovaAuto(" ");
  V.gemella.g.setAttribute("opacity", "0");
  V.forbice = s_("g", { opacity: 0 }, s_("line", { x1: -9, y1: -9, x2: 9, y2: 9, stroke: C("errore", "testo"), "stroke-width": 4 }), s_("line", { x1: -9, y1: 9, x2: 9, y2: -9, stroke: C("errore", "testo"), "stroke-width": 4 }));
  R.posiziona(V.forbice, { x: F.casello.valuta.x + 12, y: F.casello.valuta.y + F.casello.valuta.h / 2 });
  cam.append(V.titolo, V.gStrada, V.gCavo, V.caselli.valuta.g, V.caselli.rilascia.g, V.gCartello, V.produzione, V.gMinuti, V.gYaml, V.gBanda, V.cartelloSaltato, V.gemella.g, V.auto.g, V.forbice);
  const blocchi = { strada: V.gStrada, cartello: V.gCartello, valuta: V.caselli.valuta.g, rilascia: V.caselli.rilascia.g, cavo: V.gCavo, produzione: V.produzione, minuti: V.gMinuti, yaml: V.gYaml };
  const FUOCO = {
    paths: ["strada", "cartello", "valuta", "rilascia", "produzione", "yaml"],
    continua: ["strada", "valuta", "rilascia", "produzione", "yaml", "cavo"],
    needs: ["strada", "valuta", "rilascia", "cavo", "produzione", "yaml"],
    minuti: ["strada", "valuta", "minuti", "yaml"],
    decidi: ["strada", "cartello", "valuta", "rilascia", "cavo", "produzione", "yaml"],
  };

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function scriviYaml(evidenzia) {
    const L = limiti().yaml;
    V.yamlRighe.replaceChildren(...righeWorkflow(sc, s, CARATTERI_STRISCIA(F.yaml.w)).map((r, k) => {
      const y = F.yaml.y + 34 + k * F.yaml.riga;
      const t = tx({ class: "ka-mono", x: F.yaml.x + 12, y, "font-size": L.px, "font-weight": r.attiva ? 700 : 500, fill: r.attiva ? C("inchiostro") : C("neutro", "testo"), "text-decoration": r.attiva ? null : "line-through" }, r.testo);
      if (evidenzia === r.id) R.anima(t, [{ opacity: 0.2, translate: "-8px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
      return t;
    }));
  }
  function scriviCartello() {
    const f = filtro(sc, s);
    V.cartelloSchema.textContent = f.length === 1 ? f[0] : riempi(E.cartello_piu, { primo: f[0], altri: f.length - 1 });
  }
  function scriviMinuti(v) { V.minutiNumero.textContent = s.repo === "pubblico" ? E.minuti_gratis : riempi(E.minuti_valore, { n: Math.round(v) }); }
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max, { grassetto: true }).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (righe.length === 1 ? 28 : 19), "font-size": L.px, "font-weight": 700, fill: C(ruolo, "testo") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviCartelloSaltato(vis) {
    V.cartelloSaltato.replaceChildren();
    if (!vis) { V.cartelloSaltato.style.setProperty("opacity", "0"); return; }
    const x = sbarra("rilascia") + 8, w = kit.larghezzaStimata(E.rilascio_saltato, PX.testo, { grassetto: true }) + 16;
    V.cartelloSaltato.append(s_("rect", { x, y: F.casello.rilascia.y + 2, width: w, height: 28, rx: 8, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 2 }),
      tx({ x: x + 8, y: F.casello.rilascia.y + 21, "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo") }, E.rilascio_saltato));
    V.cartelloSaltato.style.setProperty("opacity", "1");
  }
  function sbarraGiu(id, cartone) {
    const c = V.caselli[id];
    c.asta.style.setProperty("rotate", "0deg");
    c.asta.style.setProperty("opacity", "1");
    c.asta.style.setProperty("stroke", cartone ? C("avviso") : C("errore", "testo"));
    c.asta.style.setProperty("stroke-dasharray", cartone ? "5 4" : "none");
    c.luce.style.setProperty("fill", C("neutro"));
  }
  function fuoco() {
    const si = new Set(FUOCO[s.passo]);
    for (const [k, el] of Object.entries(blocchi)) el.style.setProperty("opacity", si.has(k) ? "1" : String(kit.SCENA.sbiadito));
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "cr-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "cr-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        const tutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!tutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, tutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        v.righe.slice(0, rivelati).forEach((r) => figli.push(h("div", { class: `cr-caso ${r.esito}` }, r.testo)));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E[`attesa_${s.passo}`])));
      figli.push(h("h4", {}, E.diario), h("div", { class: "cr-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.breve)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    if (s.passo === "minuti") figli.push(h("p", { class: "cr-nota-esempio" }, riempi(T.nota_minuti, { credito: sc.minuti.credito_stima })));
    figli.push(schedaLegenda(), h("div", { class: "cr-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === String(v))));
    premi(segPaths.g, s.paths); premi(segRepo.g, s.repo);
    inContinua.inp.checked = s.continua; inNeeds.inp.checked = s.needs; inTimeout.inp.checked = s.timeout;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.workflow.length ? E.rivelate_tutte : E.prossima;
  }
  function disegnaFermo() {
    R.annulla();
    if (primo) { primo.g.remove(); primo = null; }
    cam.style.removeProperty("transform");
    scriviYaml(null);
    scriviCartello();
    scriviMinuti(credito);
    for (const id of ["valuta", "rilascia"]) sbarraGiu(id, id === "valuta" && s.continua);
    V.cavo.setAttribute("d", tracciatoCavo(s.needs));
    V.cavo.style.removeProperty("d");
    V.cavo.style.setProperty("stroke", s.needs ? C("agente") : C("neutro"));
    V.cavo.style.setProperty("stroke-dasharray", s.needs ? "none" : "5 4");
    V.sorpasso.style.setProperty("opacity", s.needs ? "0" : "1");
    V.auto.g.setAttribute("opacity", "0");
    V.gemella.g.setAttribute("opacity", "0");
    V.forbice.setAttribute("opacity", "0");
    V.arrivati.replaceChildren();
    scriviCartelloSaltato(false);
    scriviBanda(E[`banda_${s.passo}`], "neutro");
    fuoco();
    aggiornaComandi();
    disegnaDestra();
  }
  function annota(e) { ultimo = e; diario = [{ breve: e.breve, classe: e.classe }, ...diario].slice(0, 5); scriviBanda(e.breve, e.classe); disegnaDestra(); }

  // ------------------------------------------------ la corsa del commit
  const tr = () => kit.tracciato(tracciatoStrada());
  const vai = (car, x0, x1, o = {}) => R.viaggia(car.g, tr(), { da: frazione(x0), a: frazione(x1), durata: o.durata ?? kit.durataViaggio(Math.abs(x1 - x0)) });
  async function alza(id) { return R.anima(V.caselli[id].asta, [{ rotate: "0deg" }, { rotate: "-80deg" }], { durata: D.media, curva: kit.CURVE.entra }); }
  async function valutazione(e) {
    // la luce lampeggia mentre la valutazione gira, poi diventa verde o rossa
    const luce = V.caselli.valuta.luce;
    for (let k = 0; k < 2; k++) { if (!(await R.trasforma(luce, { fill: C("azione") }, { durata: D.breve }))) return false; if (!(await R.trasforma(luce, { fill: C("neutro") }, { durata: D.breve }))) return false; }
    return R.trasforma(luce, { fill: C(e.valutaVerde ? "ok" : "errore") }, { durata: D.media });
  }
  async function scalaMinuti(m) {
    if (!m) return true;
    const da = credito;
    credito = Math.max(0, credito - m);
    return R.contatore(V.minutiNumero, da, credito, { durata: m > 50 ? D.lunga * 3 : D.lunga, formatta: (v) => riempi(E.minuti_valore, { n: v }) });
  }
  async function manda(idAuto, opz = {}) {
    s.auto = idAuto;
    disegnaFermo();
    const a = auto(sc, idAuto);
    const e = corsa(sc, s, idAuto);
    const t = tappe();
    const car = V.auto;
    car.targa.textContent = a.targa;
    car.corpo.style.setProperty("fill", C("dato", "testo"));
    R.posiziona(car.g, { x: t.partenza, y: yStrada });
    car.g.setAttribute("opacity", "1");
    scriviBanda(riempi(T.banda_parte, { targa: a.nome }), "neutro");
    if (!(await vai(car, t.partenza, t.filtro))) return false;
    // il cartello del filtro: il workflow parte solo se un file cambiato corrisponde a uno schema
    await R.trasforma(V.cartelloFondo, { fill: C(e.avvia ? "ok" : "neutro", "chiaro"), stroke: C(e.avvia ? "ok" : "neutro") }, { durata: D.media });
    if (!e.avvia) {
      // nessun controllo: i caselli restano spenti con le sbarre alzate, l'auto passa dritta
      await Promise.all([alza("valuta"), alza("rilascia")]);
      if (!(await vai(car, t.filtro, t.arrivo))) return false;
      if (a.rischio) { car.corpo.style.setProperty("fill", C("errore", "testo")); await R.scuoti(V.produzione, { ampiezza: 4 }); }
      return fine(e, opz);
    }
    const flusso = R.nastro(V.mezzeria, { tratteggio: [12, 10] });
    if (e.sorpasso) {
      // senza «needs» il rilascio non aspetta: la gemella prende la corsia di sorpasso fino alla produzione
      const g = V.gemella;
      g.targa.textContent = E.targa_rilascio;
      g.corpo.style.setProperty("fill", C("azione", "testo"));
      R.posiziona(g.g, kit.tracciato(tracciatoSorpasso()).inizio);
      g.g.setAttribute("opacity", "1");
      await R.pulsa(V.sorpasso, { scala: 1.01 });
      const p = R.viaggia(g.g, kit.tracciato(tracciatoSorpasso()), { durata: D.viaggio * 2.2 });
      if (!(await vai(car, t.filtro, t.valuta))) { flusso.ferma(); return false; }
      if (!(await valutazione(e))) { flusso.ferma(); return false; }
      car.corpo.style.setProperty("fill", C(e.valutaVerde ? "ok" : "errore", "testo"));
      if (!(await p)) { flusso.ferma(); return false; }
      flusso.ferma();
      if (!e.valutaVerde) await R.scuoti(V.produzione, { ampiezza: 4 });
      return fine(e, opz);
    }
    if (!(await vai(car, t.filtro, t.valuta))) { flusso.ferma(); return false; }
    if (a.ciclo) {
      // job bloccato: l'auto gira sul posto, il credito scende finche' il timeout (se c'e') non la taglia
      car.g.firstChild.style.setProperty("transform-box", "fill-box");
      car.g.firstChild.style.setProperty("transform-origin", "center");
      const giri = R.anima(car.g.firstChild, [{ rotate: "0deg" }, { rotate: "6deg" }, { rotate: "-6deg" }, { rotate: "0deg" }], { durata: D.media, iterazioni: 6, curva: kit.CURVE.lineare });
      const ok = await Promise.all([giri, scalaMinuti(e.minuti)]);
      flusso.ferma();
      if (!ok.every(Boolean)) return false;
      if (s.timeout) { V.forbice.setAttribute("opacity", "1"); await R.pulsa(V.forbice, { scala: 1.4 }); }
      car.corpo.style.setProperty("fill", C(s.timeout ? "avviso" : "errore", "testo"));
      await R.trasforma(V.caselli.valuta.luce, { fill: C("errore") });
      return fine(e, { ...opz, minutiFatti: true });
    }
    if (!(await valutazione(e))) { flusso.ferma(); return false; }
    car.corpo.style.setProperty("fill", C(e.valutaVerde ? "ok" : "errore", "testo"));
    if (!e.valutaVerde && !s.continua) {
      // la sbarra resta giu', il rilascio e' saltato
      flusso.ferma();
      if (!(await R.scuoti(V.caselli.valuta.asta, { ampiezza: 3 }))) return false;
      if (!(await R.trasforma(V.caselli.rilascia.luce, { fill: C("neutro") }))) return false;
      scriviCartelloSaltato(true);
      if (!(await R.anima(V.cartelloSaltato, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
      return fine(e, opz);
    }
    if (!e.valutaVerde && s.continua) {
      // sbarra di cartone: l'auto rossa la sfonda
      const asta = V.caselli.valuta.asta;
      await Promise.all([R.anima(asta, [{ rotate: "0deg", opacity: 1 }, { rotate: "35deg", opacity: 0.2 }], { durata: D.media, curva: kit.CURVE.esce }), vai(car, t.valuta, t.valuta + 70, { durata: D.media })]);
    } else if (!(await alza("valuta"))) { flusso.ferma(); return false; }
    if (!(await vai(car, car === V.auto ? (e.valutaVerde ? t.valuta : t.valuta + 70) : t.valuta, t.rilascia))) { flusso.ferma(); return false; }
    await R.trasforma(V.caselli.rilascia.luce, { fill: C(e.rilascio ? (e.valutaVerde ? "ok" : "avviso") : "errore") });
    if (!(await alza("rilascia"))) { flusso.ferma(); return false; }
    const ok = await vai(car, t.rilascia, t.arrivo);
    flusso.ferma();
    if (!ok) return false;
    if (!e.valutaVerde) await R.scuoti(V.produzione, { ampiezza: 4 });
    return fine(e, opz);
  }
  async function fine(e, opz) {
    if (!opz.minutiFatti && !(await scalaMinuti(e.minuti))) return false;
    if (!opz.silenzioso) annota(e);
    return true;
  }
  async function cambia(diff) {
    R.annulla();
    const chiave = Object.keys(diff)[0];
    Object.assign(s, diff);
    disegnaFermo();
    const evid = { paths: "paths", continua: "continua", needs: "needs", timeout: "timeout" }[chiave] || null;
    scriviYaml(evid);
    if (chiave === "needs") {
      // il cavo si stacca o si riattacca
      V.cavo.setAttribute("d", tracciatoCavo(!s.needs));
      await R.trasforma(V.cavo, { d: `path("${tracciatoCavo(s.needs)}")` }, { durata: D.lunga });
      if (!s.needs) await R.anima(V.sorpasso, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    }
    if (chiave === "continua") await R.pulsa(V.caselli.valuta.asta, { scala: 1.1 });
    if (chiave === "paths") await R.pulsa(V.gCartello, { scala: 1.06 });
    if (chiave === "repo") scriviMinuti(credito);
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» mostra la prima situazione e la sua spiegazione, ogni pressione
   * dopo («Mostra la prossima») la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo fra
   * una situazione e l'altra. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si
   * ripete alla pressione dopo.
   */
  async function controlla() {
    if (s.passo !== "decidi") return false;
    if (s.verificato && rivelati >= sc.workflow.length) return true;
    if (!s.verificato) { s.verificato = true; rivelati = 0; }
    const i = rivelati;
    const mio = ++giroDecidi;
    const w = sc.workflow[i];
    // il viaggio della modifica con il file di questa situazione; poi lo stato dello studente torna com'era
    if (salvaDecidi === null) salvaDecidi = { paths: s.paths, continua: s.continua, needs: s.needs, timeout: s.timeout };
    Object.assign(s, w.stato);
    disegnaFermo();
    scriviBanda(riempi(T.caso, { n: i + 1, testo: w.testo }), "neutro");
    const ok = (await R.attendi(D.pausa)) && (await manda(sc.auto_decidi, { silenzioso: true }));
    if (mio !== giroDecidi) return false;
    Object.assign(s, salvaDecidi);
    salvaDecidi = null;
    scriviYaml(null);
    if (!ok) return false;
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
  // primo piano: la parte del workflow che riguarda il blocco cliccato («on» dal cartello, «jobs» dai caselli)
  function apriYaml(parte) {
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const a = { x: 24, y: 24, w: F.vb.w - 48, h: F.vb.h - 48 };
    const da = parte === "on" ? F.cartello : F.casello.valuta;
    primo = R.primoPiano(S.sopra, {
      da: { x: da.x, y: da.y, w: da.w, h: da.h }, a, ruolo: parte === "on" ? "dato" : "agente", sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 30, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(parte === "on" ? "dato" : "agente", "testo") }, E[`yaml_${parte}`]));
        let y = box.y + 56;
        for (const r of yamlFile(sc, s, parte)) {
          g.append(tx({ class: "ka-mono", x: box.x + 20, y, "font-size": PX.mono, "font-weight": r.chiave ? 700 : 500, fill: r.chiave ? C("agente", "testo") : C("inchiostro"), style: { whiteSpace: "pre" } }, r.testo));
          y += 18;
        }
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 12, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriYaml(parte));
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    filtro(sc, nuovo);
    auto(sc, nuovo.auto);
    if (!["pubblico", "privato"].includes(nuovo.repo)) throw new Error(`stato_animazione: repo «${nuovo.repo}»`);
    for (const k of ["continua", "needs", "timeout", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.workflow.some((w) => w.id === id)) throw new Error(`stato_animazione: workflow sconosciuto «${id}»`);
      if (!sc.falle.includes(v)) throw new Error(`stato_animazione: falla sconosciuta «${v}»`);
    }
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.workflow.length : 0;
    giroDecidi += 1;
    salvaDecidi = null;
    diario = [];
    ultimo = null;
    credito = sc.minuti.credito_stima;
    disegnaFermo();
    // ingresso: le righe del workflow si scrivono una alla volta, i caselli si accendono
    (async () => {
      for (const t of V.yamlRighe.children) if (!(await R.anima(t, [{ opacity: 0, translate: "-8px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 3 }))) return;
      await Promise.all(["valuta", "rilascia"].map((id) => R.pulsa(V.caselli[id].fondo, { scala: 1.05 })));
    })();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => rivelati, stato: s, regia: R, manda, cambia, controlla, corsa: (id) => corsa(sc, s, id) },
  };
}
