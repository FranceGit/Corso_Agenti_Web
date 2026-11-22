// Lezione interattiva "La dieta dell'immagine" (PO1.3, Officina O1), scritta con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Tre viste:
//  - contesto: la cartella del CRM minimo; «docker build» fa volare ogni file come una scheda verso il builder, il
//    contatore del contesto inviato conta, e le schede finiscono nello strato «COPY . .» dell'immagine (il .env
//    accende di rosso lo strato); le voci spuntate di .dockerignore fanno rimbalzare la scheda sul bordo della cartella;
//  - stadi: un Dockerfile a uno stadio è una torre alta; con il multi-stage la torre si divide: dallo stadio di
//    costruzione solo l'ambiente con le dipendenze attraversa la freccia COPY --from verso lo stadio finale, la
//    torre di costruzione sbiadisce e l'indicatore SIZE si accorcia contando;
//  - bersaglio: tre stadi (costruzione, test, finale); docker build --target accende solo gli stadi che servono e
//    dice quale diventa l'immagine.
// Tutti i testi e i numeri (pesi illustrativi, nomi dei file e degli stadi) vengono dallo scenario della lezione.

const COMPONENTE = "dieta_immagine";
const VISTE = ["contesto", "stadi", "bersaglio"];
const STADI = ["uno", "multi"];
const AVVII = ["nessuno", "build"];
const GRUPPI = ["ignora", "build", "stadi", "bersaglio"];
const PX = { titolo: 16, nome: 15, testo: 15, numero: 28 };
export const VB = { w: 640, h: 400 };

const STILE = `
.lz-${COMPONENTE} .di-dettagli { display: grid; gap: 4px; margin: 8px 0; }
.lz-${COMPONENTE} .di-dettagli div { font-family: var(--mono, monospace); font-size: 13px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); overflow-wrap: anywhere; white-space: pre-wrap; }
.lz-${COMPONENTE} .di-dettagli div.di-rosso { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); font-weight: 700; }
.lz-${COMPONENTE} .di-dettagli div.di-verde { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .di-dettagli div.di-grigio { color: var(--ka-tenue); }
.lz-${COMPONENTE} .di-pratica { margin-top: 12px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .di-pratica b { display: block; margin-bottom: 2px; color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .di-attesa { color: var(--ka-tenue); font-size: 14px; }
.lz-${COMPONENTE} .di-bottone { margin-top: 6px; width: 100%; justify-content: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il plurale giusto: con n = 1 usa la chiave <chiave>_1 dello scenario. */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
/** Peso leggibile (KB, MB, GB) con il separatore decimale della lingua. */
export function peso(sc, kb) {
  const T = sc.testi;
  const sep = sc.etichette.separatore_decimale;
  const fmt = (v) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace(".", sep).replace(`${sep}0`, ""));
  if (kb < 1024) return riempi(T.kb, { n: Math.round(kb) });
  if (kb < 1024 * 1024) return riempi(T.mb, { n: fmt(kb / 1024) });
  return riempi(T.gb, { n: fmt(kb / 1024 / 1024) });
}
const file = (sc, id) => { const f = sc.file.find((x) => x.id === id); if (!f) throw new Error(`file sconosciuto: ${id}`); return f; };

/** Il contesto di build: quali file arrivano al builder, quali no (voci di .dockerignore spuntate), quanto pesa. */
export function contesto(sc, ignora) {
  for (const v of ignora) if (!sc.voci_ignora.some((x) => x.id === v)) throw new Error(`voce di .dockerignore sconosciuta: ${v}`);
  const esclusi = new Set(sc.voci_ignora.filter((v) => ignora.includes(v.id)).flatMap((v) => v.file));
  const inviati = sc.file.filter((f) => !esclusi.has(f.id)).map((f) => f.id);
  return { inviati, esclusi: sc.file.filter((f) => esclusi.has(f.id)).map((f) => f.id), kb: inviati.reduce((a, id) => a + file(sc, id).kb, 0), segreto: inviati.some((id) => file(sc, id).segreto) };
}
/** Il file .dockerignore per le voci spuntate. */
export function righeIgnora(sc, ignora) {
  return sc.voci_ignora.filter((v) => ignora.includes(v.id)).map((v) => v.riga);
}
/** Le torri della vista stadi: un solo stadio o due (costruzione e finale); SIZE = peso della torre che diventa l'immagine. */
export function torri(sc, stadi) {
  const def = sc.stadi[stadi];
  if (!def) throw new Error(`stadi sconosciuti: ${stadi}`);
  return def.map((t) => {
    const strati = t.strati.map((id) => ({ id, ...sc.strati[id] }));
    if (strati.some((x) => x.mb === undefined)) throw new Error(`strato sconosciuto in ${t.id}`);
    return { id: t.id, finale: !!t.finale, strati, mb: strati.reduce((a, x) => a + x.mb, 0) };
  });
}
export function size(sc, stadi) { return torri(sc, stadi).find((t) => t.finale).mb; }
/** docker build --target: gli stadi costruiti (con BuildKit, solo quelli che servono al bersaglio) e quelli saltati. */
export function bersaglio(sc, target) {
  const st = sc.bersaglio.stadi;
  const fine = st.find((x) => x.id === target);
  if (!fine) throw new Error(`stadio sconosciuto: ${target}`);
  const servono = new Set();
  const visita = (id) => { if (servono.has(id)) return; servono.add(id); for (const d of st.find((x) => x.id === id).dipende) visita(d); };
  visita(target);
  const ordine = st.map((x) => x.id);
  return { costruiti: ordine.filter((id) => servono.has(id)), saltati: ordine.filter((id) => !servono.has(id)), immagine: target };
}

// ------------------------------------------------------------------ geometria (pura)

export const G = {
  cartella: { x: 8, y: 26, w: 248, h: 366 },
  scheda: { x: 18, y0: 70, w: 228, h: 40, passo: 52 },
  contatore: { x: 270, y: 50 },
  builder: { x: 276, y: 168, w: 134, h: 70 },
  immagine: { x: 428, y: 26, w: 204, h: 366 },
  strato: { x: 436, y: 72, w: 188, h: 312 },
  chip: { x: 444, y0: 112, w: 172, h: 28, passo: 36 },
  nota: { x: 268, y: 300, max: 140 },
  // vista stadi
  size: { x: 16, y: 26, barra_y: 38, barra_h: 18, barra_w: 420, numero_x: 624 },
  torre: { base_y: 388, scarto: 4, titolo_y: 96 },
  colonne: { uno: [{ x: 40, w: 260 }], multi: [{ x: 24, w: 230 }, { x: 386, w: 230 }] },
  freccia_y: 120,
  nota_stadi: { x: 386, y: 164, max: 226 },
  // vista bersaglio
  stadio: { costruzione: { x: 24, y: 158, w: 210, h: 84 }, test: { x: 400, y: 52, w: 224, h: 84 }, finale: { x: 400, y: 268, w: 224, h: 84 } },
  risultato: { x: 24, y: 340 },
};
export function riquadroScheda(i) { const s = G.scheda; return { x: s.x, y: s.y0 + i * s.passo, w: s.w, h: s.h }; }
export function riquadroChip(i) { const c = G.chip; return { x: c.x, y: c.y0 + i * c.passo, w: c.w, h: c.h }; }
/** Strati di una torre dal basso: riquadri. */
export function riquadriTorre(sc, stadi, k) {
  const t = torri(sc, stadi)[k];
  const col = G.colonne[stadi][k];
  let y = G.torre.base_y;
  return t.strati.map((st) => { y -= st.h; const r = { x: col.x, y, w: col.w, h: st.h - G.torre.scarto, id: st.id }; return r; });
}
/** Viaggio di una scheda: dalla cartella al builder e dal builder al suo posto nello strato COPY . . */
export function viaggioScheda(i, j) {
  const a = riquadroScheda(i), b = G.builder, c = riquadroChip(j);
  const p0 = { x: a.x + a.w - 12, y: a.y + a.h / 2 };
  const p1 = { x: b.x + 10, y: b.y + b.h / 2 };
  const p2 = { x: b.x + b.w - 10, y: b.y + b.h / 2 };
  const p3 = { x: c.x + 20, y: c.y + c.h / 2 };
  return [{ cubica: [p0, { x: p0.x + 30, y: p0.y }, { x: p1.x - 30, y: p1.y }, p1] }, { linea: [p1, p2] }, { cubica: [p2, { x: p2.x + 30, y: p2.y }, { x: p3.x - 30, y: p3.y }, p3] }];
}
/** Rimbalzo di una scheda esclusa: fino al bordo della cartella e indietro. */
export function rimbalzoScheda(i) {
  const a = riquadroScheda(i);
  const p0 = { x: a.x + a.w - 12, y: a.y + a.h / 2 };
  return [{ linea: [p0, { x: G.cartella.x + G.cartella.w + 2, y: p0.y }] }];
}
/** La freccia COPY --from: dallo strato dell'ambiente nella torre di costruzione a quello della torre finale. */
export function frecciaCopia(sc) {
  const a = riquadriTorre(sc, "multi", 0).find((r) => r.id === sc.copia.da);
  const b = riquadriTorre(sc, "multi", 1).find((r) => r.id === sc.copia.a);
  const p0 = { x: a.x + a.w, y: a.y + a.h / 2 };
  const p1 = { x: b.x, y: b.y + b.h / 2 };
  return [{ cubica: [p0, { x: p0.x + 60, y: p0.y }, { x: p1.x - 60, y: p1.y }, p1] }];
}
/** Frecce fra gli stadi della vista bersaglio (da -> a). */
export function frecciaStadi(da, a) {
  const p = G.stadio[da], q = G.stadio[a];
  const p0 = { x: p.x + p.w, y: p.y + p.h / 2 };
  const p1 = { x: q.x, y: q.y + q.h / 2 };
  return [{ cubica: [p0, { x: p0.x + 70, y: p0.y }, { x: p1.x - 70, y: p1.y }, p1] }];
}

/** Etichette fisse di una vista (coordinate, px, riquadro) per il disegno e per le prove geometriche. */
export function geometriaEtichette(sc, kit, vista, s) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  if (vista === "contesto") {
    out.push({ id: "cartella", x: G.cartella.x + 12, y: G.cartella.y + 26, anchor: "start", testo: E.cartella, px: PX.titolo, grassetto: true, riquadro: box(G.cartella) });
    sc.file.forEach((f, i) => {
      const q = riquadroScheda(i);
      out.push({ id: `file_${f.id}`, x: q.x + 10, y: q.y + 25, anchor: "start", testo: f.nome, px: PX.testo, mono: true, riquadro: { x0: q.x, x1: q.x + q.w - kit.larghezzaStimata(peso(sc, Math.max(...sc.file.map((x) => x.kb))), PX.testo) - 14, y0: q.y, y1: q.y + q.h } });
    });
    out.push({ id: "contatore", x: G.contatore.x, y: G.contatore.y, anchor: "start", testo: E.contesto_inviato, px: PX.testo, grassetto: true });
    out.push({ id: "builder", x: G.builder.x + G.builder.w / 2, y: G.builder.y + 30, anchor: "middle", testo: E.builder, px: PX.nome, grassetto: true, riquadro: box(G.builder) });
    out.push({ id: "builder_sotto", x: G.builder.x + G.builder.w / 2, y: G.builder.y + 52, anchor: "middle", testo: E.docker_build, px: PX.testo, mono: true, riquadro: box(G.builder) });
    out.push({ id: "immagine", x: G.immagine.x + 12, y: G.immagine.y + 26, anchor: "start", testo: E.immagine, px: PX.titolo, grassetto: true, riquadro: box(G.immagine) });
    out.push({ id: "strato", x: G.strato.x + 10, y: G.strato.y + 24, anchor: "start", testo: E.strato_copia, px: PX.testo, mono: true, grassetto: true, riquadro: box(G.strato) });
    sc.file.forEach((f, j) => {
      const q = riquadroChip(j);
      out.push({ id: `chip_${f.id}`, x: q.x + 8, y: q.y + 19, anchor: "start", testo: f.nome, px: PX.testo, mono: true, riquadro: box(q) });
    });
  } else if (vista === "stadi") {
    out.push({ id: "size", x: G.size.x, y: G.size.y, anchor: "start", testo: E.size, px: PX.testo, grassetto: true });
    for (const st of STADI) torri(sc, st).forEach((t, k) => {
      const col = G.colonne[st][k];
      out.push({ id: `titolo_${st}_${t.id}`, x: col.x + 4, y: G.torre.titolo_y, anchor: "start", testo: E[`torre_${t.id}`], px: PX.titolo, grassetto: true, gruppo: st });
      riquadriTorre(sc, st, k).forEach((r, i) => {
        const strato = t.strati[i];
        out.push({ id: `strato_${st}_${t.id}_${strato.id}`, x: r.x + 10, y: r.y + Math.min(r.h / 2 + 6, 22), anchor: "start", testo: strato.nome, px: PX.testo, grassetto: true, gruppo: st,
          riquadro: { x0: r.x, x1: r.x + r.w - kit.larghezzaStimata(peso(sc, strato.mb * 1024), PX.testo, { grassetto: true }) - 14, y0: r.y, y1: r.y + r.h } });
      });
    });
    const f = frecciaCopia(sc)[0].cubica;
    E.freccia_copia.forEach((riga, i) => out.push({ id: `freccia_${i}`, x: (f[0].x + f[3].x) / 2, y: G.freccia_y + i * 19, anchor: "middle", testo: riga, px: PX.testo, mono: true, grassetto: true, gruppo: "multi" }));
  } else {
    for (const [id, q] of Object.entries(G.stadio)) {
      const d = sc.bersaglio.stadi.find((x) => x.id === id);
      out.push({ id: `stadio_${id}`, x: q.x + 10, y: q.y + 24, anchor: "start", testo: d.nome, px: PX.nome, grassetto: true, riquadro: box(q) });
      out.push({ id: `from_${id}`, x: q.x + 10, y: q.y + 46, anchor: "start", testo: d.from, px: PX.testo, mono: true, riquadro: box(q) });
      for (const k of ["stato_costruito", "stato_saltato", "stato_attesa", "stato_in_corso"]) out.push({ id: `${k}_${id}`, x: q.x + 10, y: q.y + 70, anchor: "start", testo: E[k], px: PX.testo, grassetto: true, riquadro: box(q), alternativa: id });
    }
  }
  return out;
}
/** Riquadro (x0, y0, x1, y1) stimato di un'etichetta. */
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto_) {
  const kit = contesto_ && contesto_.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto_.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const BERSAGLI = sc.bersaglio.stadi.map((x) => x.id);

  const s = { vista: "contesto", comandi: [], ignora: [], stadi: "uno", target: BERSAGLI.at(-1), avvio: "nessuno" };
  let esito = null;

  // ------------------------------------------------ finestra 3: comandi del passo
  const comandi = h("aside", { class: "pannello" });
  const bottone = (testo, su, primario) => h("button", { class: `btn ${primario ? "btn-primario" : ""} di-bottone`.trim(), onclick: su }, testo);
  const gruppi = {};
  const spunte = {};
  gruppi.ignora = h("div", {}, h("h4", {}, E.gruppo_ignora), ...sc.voci_ignora.map((v) => {
    const inp = h("input", { type: "checkbox", "aria-label": v.riga, onchange: (e) => { R.annulla(); s.ignora = e.target.checked ? [...s.ignora, v.id] : s.ignora.filter((x) => x !== v.id); disegnaContesto(); aggiornaComandi(); } });
    spunte[v.id] = inp;
    return h("label", { class: "interruttore" }, h("span", {}, v.riga), inp);
  }));
  gruppi.build = h("div", {}, bottone(E.docker_build, () => (s.vista === "bersaglio" ? costruisciBersaglio() : buildContesto()), true));
  const segStadi = h("div", { class: "segmentato", role: "group", "aria-label": E.gruppo_stadi }, ...STADI.map((v) => h("button", { "data-v": v, onclick: () => { const prima = s.stadi; s.stadi = v; aggiornaComandi(); dividi(prima); } }, E[`stadi_${v}`])));
  gruppi.stadi = h("div", {}, h("h4", {}, E.gruppo_stadi), segStadi);
  const segTarget = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.gruppo_bersaglio }, ...BERSAGLI.map((v) => h("button", { "data-v": v, onclick: () => { R.annulla(); s.target = v; aggiornaComandi(); disegnaBersaglio(); } }, E[`target_${v}`])));
  gruppi.bersaglio = h("div", {}, h("h4", {}, E.gruppo_bersaglio), segTarget);
  comandi.append(h("h3", {}, E.titolo_comandi), gruppi.ignora, gruppi.stadi, gruppi.bersaglio, gruppi.build);

  // ------------------------------------------------ finestra 2: scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const strato = s_("g", {});
  const sopra = s_("g", {});
  const note = s_("g", {});
  S.camera.append(strato, sopra, note);

  // ------------------------------------------------ finestra 4: risultati
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (esito) {
      figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
      for (const b of esito.blocchi || []) figli.push(h("h4", {}, b.titolo), h("div", { class: "di-dettagli" }, ...b.righe.map((d) => h("div", { class: d.classe || "" }, d.testo))));
    } else figli.push(h("p", { class: "di-attesa", "aria-live": "polite" }, E.attesa));
    figli.push(h("div", { class: "di-pratica" }, h("b", {}, E.pratica_titolo), E.pratica_testo));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (g, v) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(v))));
    premi(segStadi, s.stadi);
    premi(segTarget, s.target);
    for (const v of sc.voci_ignora) spunte[v.id].checked = s.ignora.includes(v.id);
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
  }
  const nota = (testo, ruolo, pos) => R.nota(note, { x: pos.x, y: pos.y, testo, ruolo, max: pos.max, grassetto: true, maxRighe: 2 });
  const pulisci = () => { strato.replaceChildren(); sopra.replaceChildren(); note.replaceChildren(); };
  const scrivi = (e, colore, extra = {}) => tx({ class: e.mono ? "ka-mono" : null, x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: colore, ...extra }, e.testo);

  // ------------------------------------------------ vista contesto
  let V = null;
  function disegnaContesto() {
    pulisci();
    V = { vista: "contesto", schede: {}, chip: {} };
    const geo = geometriaEtichette(sc, kit, "contesto", s);
    const lab = (id) => geo.find((e) => e.id === id);
    const ctx = contesto(sc, s.ignora);
    strato.append(s_("rect", { x: G.cartella.x, y: G.cartella.y, width: G.cartella.w, height: G.cartella.h, rx: 14, fill: C("carta"), stroke: C("dato"), "stroke-width": 2.5 }), scrivi(lab("cartella"), C("dato", "testo")));
    sc.file.forEach((f, i) => {
      const q = riquadroScheda(i);
      const escluso = ctx.esclusi.includes(f.id);
      const ruolo = escluso ? "neutro" : f.segreto ? "errore" : "dato";
      const g = s_("g", {});
      g.append(s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 8, fill: escluso ? C("neutro", "chiaro") : C("carta"), stroke: C(ruolo, escluso ? "testo" : "tinta"), "stroke-width": 2, "stroke-dasharray": escluso ? "5 4" : "none" }));
      g.append(scrivi(lab(`file_${f.id}`), escluso ? C("neutro", "testo") : C("inchiostro")));
      g.append(tx({ x: q.x + q.w - 10, y: q.y + 25, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, peso(sc, f.kb)));
      if (escluso) g.append(s_("line", { x1: q.x + 8, x2: q.x + q.w - 8, y1: q.y + q.h / 2, y2: q.y + q.h / 2, stroke: C("neutro", "testo"), "stroke-width": 1.5 }));
      strato.append(g);
      V.schede[f.id] = { g, q };
    });
    const ct = lab("contatore");
    strato.append(scrivi(ct, C("tenue")));
    V.numero = tx({ x: ct.x, y: ct.y + 36, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, peso(sc, 0));
    strato.append(V.numero);
    V.builder = s_("g", {});
    V.builder.append(s_("rect", { x: G.builder.x, y: G.builder.y, width: G.builder.w, height: G.builder.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 }), scrivi(lab("builder"), C("agente", "testo")), scrivi(lab("builder_sotto"), C("agente", "testo")));
    strato.append(V.builder);
    strato.append(s_("rect", { x: G.immagine.x, y: G.immagine.y, width: G.immagine.w, height: G.immagine.h, rx: 14, fill: C("carta"), stroke: C("inchiostro"), "stroke-width": 2 }), scrivi(lab("immagine"), C("inchiostro")));
    V.strato = s_("rect", { x: G.strato.x, y: G.strato.y, width: G.strato.w, height: G.strato.h, rx: 10, fill: C("fondo"), stroke: C("linea"), "stroke-width": 2 });
    strato.append(V.strato, scrivi(lab("strato"), C("tenue")));
    V.chips = s_("g", {});
    strato.append(V.chips);
    V.gettone = s_("g", { opacity: 0 });
    V.gettoneFondo = s_("rect", { x: -22, y: -12, width: 44, height: 24, rx: 6, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 });
    V.gettone.append(V.gettoneFondo);
    R.posiziona(V.gettone, viaggioScheda(0, 0)[0].cubica[0]);
    sopra.append(V.gettone);
  }
  function chip(f, j) {
    const q = riquadroChip(j);
    const ruolo = f.segreto ? "errore" : "dato";
    const g = s_("g", {});
    g.append(s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 7, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }),
      tx({ class: "ka-mono", x: q.x + 8, y: q.y + 19, "font-size": PX.testo, fill: C(ruolo, "testo"), "font-weight": f.segreto ? 800 : 500 }, f.nome));
    V.chips.append(g);
    return g;
  }
  async function buildContesto() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    disegnaContesto();
    esito = null;
    disegnaDestra();
    const ctx = contesto(sc, s.ignora);
    let kb = 0, j = 0;
    for (let i = 0; i < sc.file.length; i++) {
      const f = sc.file[i];
      const v = V.schede[f.id];
      V.gettoneFondo.style.setProperty("fill", C(f.segreto ? "errore" : "dato", "chiaro"));
      V.gettoneFondo.style.setProperty("stroke", C(f.segreto ? "errore" : "dato"));
      V.gettone.setAttribute("opacity", "1");
      await R.pulsa(v.g, { scala: 1.03 });
      if (via()) return false;
      if (ctx.esclusi.includes(f.id)) {
        V.gettoneFondo.style.setProperty("fill", C("neutro", "chiaro"));
        V.gettoneFondo.style.setProperty("stroke", C("neutro", "testo"));
        if (!(await R.rimbalza(V.gettone, kit.tracciato(rimbalzoScheda(i)), { fino: 1, durata: D.media }))) return false;
        V.gettone.setAttribute("opacity", "0");
        continue;
      }
      const tratti = viaggioScheda(i, j).map((x) => kit.tracciato([x]));
      if (!(await R.viaggia(V.gettone, tratti[0], { durata: D.viaggio * 0.5 }))) return false;
      const da = kb; kb += f.kb;
      R.pulsa(V.builder, { scala: 1.04 });
      const conta = R.contatore(V.numero, Math.round(da), Math.round(kb), { durata: D.media, formatta: (n) => peso(sc, n) });
      if (!(await R.viaggia(V.gettone, tratti[1], { durata: D.breve }))) return false;
      if (!(await R.viaggia(V.gettone, tratti[2], { durata: D.viaggio * 0.5 }))) return false;
      await conta;
      if (via()) return false;
      V.gettone.setAttribute("opacity", "0");
      const g = chip(f, j);
      if (!(await R.anima(g, [{ opacity: 0, transform: "scale(0.8)" }, { opacity: 1, transform: "scale(1)" }], { durata: D.breve * 1.5, curva: kit.CURVE.rimbalzo }))) return false;
      if (f.segreto) {
        V.strato.style.setProperty("fill", C("errore", "chiaro"));
        V.strato.style.setProperty("stroke", C("errore"));
        await R.scuoti(g);
        if (via()) return false;
      }
      j += 1;
    }
    V.numero.textContent = peso(sc, ctx.kb);
    await nota(ctx.segreto ? T.nota_segreto : T.nota_pulito, ctx.segreto ? "errore" : "ok", G.nota).comparsa;
    if (via()) return false;
    const ign = righeIgnora(sc, s.ignora);
    esito = {
      testo: riempi(ctx.segreto ? T.esito_contesto_segreto : T.esito_contesto_pulito, { peso: peso(sc, ctx.kb), inviati: plurale(T, "n_file", ctx.inviati.length), esclusi: plurale(T, "n_file", ctx.esclusi.length) }),
      classe: ctx.segreto ? "male" : ctx.esclusi.length ? "ok" : "avviso",
      blocchi: [{ titolo: E.titolo_ignora, righe: ign.length ? ign.map((r) => ({ testo: r })) : [{ testo: E.ignora_vuoto, classe: "di-grigio" }] },
        { titolo: E.titolo_inviati, righe: sc.file.map((f) => ({ testo: `${ctx.inviati.includes(f.id) ? "→" : "×"} ${f.nome} · ${peso(sc, f.kb)}`, classe: !ctx.inviati.includes(f.id) ? "di-grigio" : f.segreto ? "di-rosso" : "" })) }],
    };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista stadi
  function disegnaTorri(stadi, opz = {}) {
    pulisci();
    V = { vista: "stadi", torri: [] };
    const geo = geometriaEtichette(sc, kit, "stadi", s);
    const lab = (id) => geo.find((e) => e.id === id);
    strato.append(scrivi(lab("size"), C("tenue")));
    strato.append(s_("rect", { x: G.size.x, y: G.size.barra_y, width: G.size.barra_w, height: G.size.barra_h, rx: 9, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1 }));
    const max = Math.max(size(sc, "uno"), size(sc, "multi"));
    V.barra = s_("rect", { x: G.size.x, y: G.size.barra_y, width: Math.max(4, (size(sc, stadi) / max) * G.size.barra_w), height: G.size.barra_h, rx: 9, fill: C(stadi === "uno" ? "avviso" : "ok") });
    V.numero = tx({ x: G.size.numero_x, y: G.size.barra_y + 18, "text-anchor": "end", "font-size": PX.numero, "font-weight": 800, fill: C(stadi === "uno" ? "avviso" : "ok", "testo") }, peso(sc, size(sc, stadi) * 1024));
    strato.append(V.barra, V.numero);
    torri(sc, stadi).forEach((t, k) => {
      const col = G.colonne[stadi][k];
      const g = s_("g", {});
      g.append(scrivi(lab(`titolo_${stadi}_${t.id}`), t.finale ? C("ok", "testo") : C("ragiona", "testo")));
      const strati = riquadriTorre(sc, stadi, k).map((r, i) => {
        const st = t.strati[i];
        const ruolo = st.pesante ? "avviso" : t.finale ? "ok" : "ragiona";
        const gs = s_("g", { "data-strato": st.id });
        gs.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 7, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }));
        gs.append(scrivi(lab(`strato_${stadi}_${t.id}_${st.id}`), C(ruolo, "testo")));
        gs.append(tx({ x: r.x + r.w - 10, y: r.y + Math.min(r.h / 2 + 6, 22), "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, peso(sc, st.mb * 1024)));
        g.append(gs);
        return { g: gs, r, st };
      });
      strato.append(g);
      V.torri.push({ g, strati, t });
    });
    if (stadi === "multi") {
      const f = frecciaCopia(sc);
      V.freccia = s_("path", { d: kit.tracciato(f).d, fill: "none", stroke: C("azione"), "stroke-width": 4, "stroke-linecap": "round" });
      V.frecciaTesto = s_("g", {});
      for (const e of geo.filter((x) => x.id.startsWith("freccia_"))) V.frecciaTesto.append(scrivi(e, C("azione", "testo")));
      strato.append(V.freccia, V.frecciaTesto);
      if (!opz.animato) V.torri[0].g.setAttribute("opacity", String(kit.SCENA.sbiadito));
    }
    V.pacco = s_("rect", { x: -26, y: -12, width: 52, height: 24, rx: 6, fill: C("azione"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
    sopra.append(V.pacco);
    R.posiziona(V.pacco, { x: G.colonne.multi[0].x + G.colonne.multi[0].w, y: G.freccia_y });
  }
  function blocchiStadi() {
    return [{ titolo: E.titolo_dockerfile, righe: sc.dockerfile[s.stadi].map((r) => ({ testo: r })) },
      { titolo: E.titolo_image_ls, righe: [{ testo: riempi(T.riga_image_ls, { peso: peso(sc, size(sc, s.stadi) * 1024) }), classe: s.stadi === "multi" ? "di-verde" : "" }] }];
  }
  async function dividi(prima) {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    esito = null;
    disegnaDestra();
    const da = size(sc, prima) * 1024, a = size(sc, s.stadi) * 1024;
    if (s.stadi === "uno") {
      disegnaTorri("uno");
      for (const st of V.torri[0].strati) if (!(await R.anima(st.g, [{ opacity: 0, translate: "0px -12px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.breve * 1.5 }))) return false;
    } else {
      // la torre unica si sposta a sinistra e diventa lo stadio di costruzione; lo stadio finale sale a destra
      disegnaTorri("multi", { animato: true });
      const [costr, fin] = V.torri;
      if (!(await R.anima(costr.g, [{ transform: `translate(${G.colonne.uno[0].x - G.colonne.multi[0].x}px, 0px)` }, { transform: "translate(0px, 0px)" }], { durata: D.lunga, curva: kit.CURVE.muove }))) return false;
      fin.g.setAttribute("opacity", "1");
      for (const st of fin.strati) st.g.setAttribute("opacity", "0");
      V.freccia.setAttribute("opacity", "0");
      V.frecciaTesto.setAttribute("opacity", "0");
      const L = kit.tracciato(frecciaCopia(sc)).lunghezza;
      for (const st of fin.strati) {
        if (st.st.id === sc.copia.a) {
          V.freccia.setAttribute("opacity", "1");
          if (!(await R.traccia(V.freccia, L, { durata: D.media }))) return false;
          V.frecciaTesto.setAttribute("opacity", "1");
          const tr = kit.tracciato(frecciaCopia(sc));
          R.posiziona(V.pacco, tr.inizio);
          V.pacco.setAttribute("opacity", "1");
          if (!(await R.viaggia(V.pacco, tr, { durata: D.viaggio * 1.2 }))) return false;
          V.pacco.setAttribute("opacity", "0");
        }
        if (!(await R.anima(st.g, [{ opacity: 0, translate: "0px -16px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
      }
      if (!(await R.anima(costr.g, [{ opacity: 1 }, { opacity: kit.SCENA.sbiadito }], { durata: D.lunga }))) return false;
    }
    const max = Math.max(size(sc, "uno"), size(sc, "multi"));
    V.barra.style.setProperty("fill", C(s.stadi === "uno" ? "avviso" : "ok"));
    V.numero.style.setProperty("fill", C(s.stadi === "uno" ? "avviso" : "ok", "testo"));
    await Promise.all([
      R.trasforma(V.barra, { width: `${Math.max(4, (a / 1024 / max) * G.size.barra_w)}px` }, { durata: D.lunga }),
      R.contatore(V.numero, Math.round(da), Math.round(a), { durata: D.lunga * 1.5, formatta: (n) => peso(sc, n) }),
    ]);
    if (via()) return false;
    V.numero.textContent = peso(sc, a);
    if (s.stadi === "multi") await nota(T.nota_fuori, "ragiona", G.nota_stadi).comparsa;
    if (via()) return false;
    esito = { testo: riempi(s.stadi === "multi" ? T.esito_multi : T.esito_uno, { peso: peso(sc, a), prima: peso(sc, size(sc, "uno") * 1024) }), classe: s.stadi === "multi" ? "ok" : "avviso", blocchi: blocchiStadi() };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista bersaglio
  function disegnaBersaglio() {
    pulisci();
    V = { vista: "bersaglio", stadi: {} };
    const geo = geometriaEtichette(sc, kit, "bersaglio", s);
    const lab = (id) => geo.find((e) => e.id === id);
    V.frecce = {};
    for (const d of sc.bersaglio.stadi) for (const p of d.dipende) {
      const tr = kit.tracciato(frecciaStadi(p, d.id));
      const path = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
      strato.append(path);
      V.frecce[`${p}>${d.id}`] = { path, tr };
    }
    for (const [id, q] of Object.entries(G.stadio)) {
      const g = s_("g", {});
      const fondo = s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 12, fill: C("carta"), stroke: C("neutro"), "stroke-width": 2.5 });
      const stato = scrivi(lab(`stato_attesa_${id}`), C("tenue"));
      g.append(fondo, scrivi(lab(`stadio_${id}`), C("inchiostro")), scrivi(lab(`from_${id}`), C("tenue")), stato);
      strato.append(g);
      V.stadi[id] = { g, fondo, stato };
    }
    V.risultato = tx({ x: G.risultato.x, y: G.risultato.y, "font-size": PX.titolo, "font-weight": 800, fill: C("agente", "testo") }, " ");
    strato.append(V.risultato);
    V.gettone = s_("circle", { cx: 0, cy: 0, r: 9, fill: C("azione"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
    sopra.append(V.gettone);
    R.posiziona(V.gettone, { x: G.stadio.costruzione.x, y: G.stadio.costruzione.y + G.stadio.costruzione.h / 2 });
  }
  function segnaStadio(id, ruolo, testo) {
    const v = V.stadi[id];
    v.fondo.style.setProperty("stroke", C(ruolo));
    v.fondo.style.setProperty("fill", C(ruolo, "chiaro"));
    v.fondo.style.setProperty("stroke-dasharray", ruolo === "neutro" ? "6 5" : "none");
    v.stato.textContent = testo;
    v.stato.style.setProperty("fill", C(ruolo, "testo"));
  }
  async function costruisciBersaglio() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    disegnaBersaglio();
    esito = null;
    disegnaDestra();
    const b = bersaglio(sc, s.target);
    for (const id of b.costruiti) {
      // il cantiere arriva a uno stadio lungo le frecce degli stadi da cui parte (FROM o COPY --from)
      for (const d of sc.bersaglio.stadi.find((x) => x.id === id).dipende) {
        const f = V.frecce[`${d}>${id}`];
        f.path.style.setProperty("stroke", C("azione"));
        R.posiziona(V.gettone, f.tr.inizio);
        V.gettone.setAttribute("opacity", "1");
        if (!(await R.viaggia(V.gettone, f.tr))) return false;
        V.gettone.setAttribute("opacity", "0");
      }
      segnaStadio(id, "azione", E.stato_in_corso);
      if (!(await R.pulsa(V.stadi[id].g, { scala: 1.05 }))) return false;
      if (!(await R.attendi(D.media))) return false;
      segnaStadio(id, "ok", E.stato_costruito);
    }
    for (const id of b.saltati) {
      segnaStadio(id, "neutro", E.stato_saltato);
      await R.scuoti(V.stadi[id].g, { ampiezza: 3 });
      if (via()) return false;
    }
    V.risultato.textContent = riempi(T.immagine_uguale, { stadio: sc.bersaglio.stadi.find((x) => x.id === b.immagine).nome });
    await R.pulsa(V.stadi[b.immagine].g, { scala: 1.08 });
    if (via()) return false;
    const nomi = (l) => l.map((id) => sc.bersaglio.stadi.find((x) => x.id === id).nome).join(", ");
    esito = {
      testo: riempi(T.esito_bersaglio, { costruiti: nomi(b.costruiti), saltati: b.saltati.length ? nomi(b.saltati) : E.nessuno, immagine: sc.bersaglio.stadi.find((x) => x.id === b.immagine).nome }),
      classe: s.target === BERSAGLI.at(-1) ? "ok" : "neutro",
      blocchi: [{ titolo: E.titolo_comando, righe: [{ testo: sc.bersaglio.comandi[s.target] }] }, { titolo: E.titolo_dockerfile, righe: sc.bersaglio.dockerfile.map((r) => ({ testo: r })) }],
    };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ stato del passo
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!STADI.includes(nuovo.stadi)) throw new Error(`stato_animazione: stadi sconosciuti «${nuovo.stadi}»`);
    if (!BERSAGLI.includes(nuovo.target)) throw new Error(`stato_animazione: bersaglio sconosciuto «${nuovo.target}»`);
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((g) => !GRUPPI.includes(g))) throw new Error(`stato_animazione: comandi ammessi ${GRUPPI.join(", ")}`);
    contesto(sc, nuovo.ignora);
    R.annulla();
    Object.assign(s, nuovo, { ignora: [...nuovo.ignora], comandi: [...nuovo.comandi] });
    esito = null;
    aggiornaComandi();
    disegnaDestra();
    if (s.vista === "contesto") { disegnaContesto(); if (s.avvio === "build") buildContesto(); return; }
    if (s.vista === "stadi") {
      disegnaTorri(s.stadi);
      if (s.avvio === "build") dividi("uno");
      return;
    }
    disegnaBersaglio();
    if (s.avvio === "build") costruisciBersaglio();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, buildContesto, dividi, costruisciBersaglio, esito: () => esito },
  };
}
