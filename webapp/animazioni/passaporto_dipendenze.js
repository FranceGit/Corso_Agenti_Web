// Lezione interattiva "Il passaporto delle dipendenze" (PO2.4, approfondimento di O2), costruita con il kit delle
// animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Al centro il repo della finzione
// «campagne-crm» come un pacco; intorno le righe di requirements.txt e l'immagine base del Dockerfile, ognuna legata al
// pacco da un filo e con un passaporto (licenza, uso, avvisi; per l'immagine: numero scritto e correzioni: clic = primo
// piano). Scegliere una famiglia di licenze manda una freccia al suo cancello (via libera o fermo, con il perche'
// scritto nello scenario); «Leggi le licenze» fa passare un raggio che scrive il nome della licenza sotto ogni
// dipendenza; la ricerca degli import taglia i fili delle dipendenze che nessun file chiama e «Togli» le stacca, con
// il contatore che scende; pip-audit fa pulsare la dipendenza con l'avviso d'esempio e accende la luce della consegna
// (codice 1 ferma, codice 0 prosegue); l'immagine base che non riceve piu' correzioni resta sbiadita finche' non la si
// cambia. «Decidi tu»: le spiegazioni si rivelano A COMANDO, una per volta (segnalazione B5).
// Tutti i testi e i dati vengono dallo scenario.

const COMPONENTE = "passaporto_dipendenze";
const VISTE = ["passaporto", "decidi"];
const PX = { titolo: 15, testo: 14, mono: 14, numero: 26 };
const MIN_SCALA = 13 / 14;
const STATO_BASE = { vista: "passaporto", comandi: [], azione: "", letto: false, scansione: false, tolte: false, audit: false, aggiornato: false, base: "", scelte: {}, verificato: false };

const STILE = `
.lz-${COMPONENTE} .scena { display: flex; flex-direction: column; }
.lz-${COMPONENTE} .pd-gruppo { margin-bottom: 8px; }
.lz-${COMPONENTE} .pd-gruppo h4 { margin: 8px 0 4px; }
.lz-${COMPONENTE} .pd-vuoto { font-size: 14px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .pd-azione { width: 100%; justify-content: center; margin-top: 6px; }
.lz-${COMPONENTE} .pd-caso { display: grid; gap: 4px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .pd-caso b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .pd-righe { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .pd-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .pd-righe .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .pd-righe .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .pd-righe .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .pd-righe .neutro { background: var(--ka-fondo); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .pd-esercizio { margin-top: 10px; font-size: 14px; padding: 8px 10px; border-radius: 10px; background: var(--ka-agente-chiaro); color: var(--ka-agente-testo); font-weight: 700; }
.lz-${COMPONENTE} .pd-regola { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-3); background: var(--ka-identita-3-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Le immagini base fra cui scegliere (id nello scenario) e quella del repo, da cui si parte. */
export function basi(sc) { return Object.keys(sc.immagini); }
export function baseIniziale(sc) {
  if (!sc.immagini[sc.immagine_iniziale]) throw new Error(`immagine iniziale sconosciuta: ${sc.immagine_iniziale}`);
  return sc.immagine_iniziale;
}
/** Le voci intorno al pacco: le righe di requirements.txt e l'immagine base, con il loro stato. */
export function voci(sc, s) {
  const req = sc.requisiti.map((r) => ({ id: r.nome, tipo: "pacchetto", ...r, tolta: s.tolte && r.uso === "inutile", avvisoAttivo: r.avviso && !s.aggiornato && !(s.tolte && r.uso === "inutile") }));
  const img = sc.immagini[s.base || baseIniziale(sc)];
  if (!img) throw new Error(`immagine base sconosciuta: ${s.base}`);
  return [...req, { id: "base", tipo: "immagine", nome: img.nome, etichetta: img.etichetta, tag: img.tag, mantenuta: img.mantenuta, tolta: false, avvisoAttivo: false }];
}
/** Dipendenze da tenere aggiornate (le righe di requirements.txt rimaste). */
export function daAggiornare(sc, s) {
  return voci(sc, s).filter((v) => v.tipo === "pacchetto" && !v.tolta).length;
}
export function inutili(sc) {
  return sc.requisiti.filter((r) => r.uso === "inutile").map((r) => r.nome);
}
/** Esito di pip-audit: codice di esito e dipendenze segnalate. */
export function esitoAudit(sc, s) {
  const segnalati = voci(sc, s).filter((v) => v.avvisoAttivo).map((v) => v.nome);
  return { codice: segnalati.length ? 1 : 0, segnalati, pipeline: segnalati.length ? "ferma" : "prosegue" };
}
export function azione(sc, id) {
  const a = sc.azioni.find((x) => x.id === id);
  if (!a) throw new Error(`azione sconosciuta: ${id}`);
  if (typeof a.spiega !== "string" || !a.spiega.trim()) throw new Error(`azione ${id}: manca la spiegazione`);
  return a;
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.risposte_gioco.find((r) => r.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }), breve: T[`breve_${esito}`] };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const sintesi = giuste === righe.length ? T.ver_tutto_giusto : giuste === 1 ? riempi(T.ver_punteggio_1, { totali: righe.length }) : riempi(T.ver_punteggio, { giuste, totali: righe.length });
  return { righe, giuste, totali: righe.length, sintesi };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  alto: { vb: { w: 640, h: 460 }, sx: 8, dx: 464, cw: 168, y0: 52, passo: 66, ch: 54, r2: 42, pacco: { x: 240, y: 46, w: 160, h: 96 }, cont_y: 176, num_y: 210, zona: { y: 238, h: 214 }, porta_h: 64 },
  compatto: { vb: { w: 640, h: 340 }, sx: 8, dx: 464, cw: 168, y0: 40, passo: 49, ch: 44, r2: 36, pacco: { x: 240, y: 36, w: 160, h: 72 }, cont_y: 132, num_y: 162, zona: { y: 178, h: 154 }, porta_h: 48 },
};
export const VIEWBOX = FORMATI.alto.vb;
function formato(nome) {
  const f = FORMATI[nome];
  if (!f) throw new Error(`formato della scena sconosciuto: ${nome}`);
  return f;
}
export function sceltaFormato(larghezza, altezza) {
  const scala = (n) => Math.min(larghezza / FORMATI[n].vb.w, altezza / FORMATI[n].vb.h);
  const sa = scala("alto"), sk = scala("compatto");
  if (sa >= MIN_SCALA && sa * 1.04 >= sk) return "alto";
  return sk > sa ? "compatto" : "alto";
}
/** Riquadro del satellite i (le prime colonna_sinistra voci a sinistra, le altre a destra). */
export function riquadroSatellite(sc, i, nome) {
  const f = formato(nome);
  const n = sc.colonna_sinistra;
  const sinistra = i < n;
  const k = sinistra ? i : i - n;
  return { x: sinistra ? f.sx : f.dx, y: f.y0 + k * f.passo, w: f.cw, h: f.ch, sinistra };
}
/** Il filo di un satellite verso il pacco: orizzontale, poi lungo il «binario» esterno, poi dentro il pacco. */
export function filoSatellite(sc, i, nome) {
  const f = formato(nome);
  const r = riquadroSatellite(sc, i, nome);
  const n = sc.colonna_sinistra;
  const k = r.sinistra ? i : i - n;
  const cy = r.y + r.h / 2;
  const py = f.pacco.y + f.pacco.h / 2;
  if (r.sinistra) {
    const x = r.x + r.w + 6 + k * 3;
    return [{ linea: [{ x: r.x + r.w, y: cy }, { x, y: cy }] }, { linea: [{ x, y: cy }, { x, y: py }] }, { linea: [{ x, y: py }, { x: f.pacco.x, y: py }] }];
  }
  const x = r.x - 6 - k * 3;
  return [{ linea: [{ x: r.x, y: cy }, { x, y: cy }] }, { linea: [{ x, y: cy }, { x, y: py }] }, { linea: [{ x, y: py }, { x: f.pacco.x + f.pacco.w, y: py }] }];
}
/** I tre cancelli delle azioni nella zona bassa. */
export function porta(sc, i, nome) {
  const f = formato(nome);
  const cx = 320 + (i - 1) * 80;
  return { cx, x: cx - 32, y: f.zona.y + 8, w: 64, h: f.porta_h };
}
export function percorsoAzione(sc, id, nome) {
  const f = formato(nome);
  const i = sc.azioni.findIndex((a) => a.id === id);
  const p = porta(sc, i, nome);
  const a = { x: 320, y: f.pacco.y + f.pacco.h };
  const b = { x: p.cx, y: p.y + 6 };
  return [{ cubica: [a, { x: a.x, y: a.y + 30 }, { x: b.x, y: b.y - 30 }, b] }];
}

export function geometriaEtichette(sc, kit, nome, s = STATO_BASE) {
  const f = formato(nome);
  const E = sc.etichette;
  const out = [];
  const pc = f.pacco;
  out.push({ id: "repo", x: 320, y: pc.y + 26, anchor: "middle", testo: sc.repo, px: PX.titolo, mono: true, grassetto: true, riquadro: { x0: pc.x, x1: pc.x + pc.w, y0: pc.y, y1: pc.y + pc.h } });
  out.push({ id: "licenza", x: 320, y: pc.y + pc.h - 18, anchor: "middle", testo: E.licenza_vuota, px: PX.mono, mono: true, riquadro: { x0: pc.x, x1: pc.x + pc.w, y0: pc.y, y1: pc.y + pc.h } });
  out.push({ id: "contatore", x: 320, y: f.cont_y, anchor: "middle", testo: E.da_aggiornare, px: PX.testo });
  voci(sc, s).forEach((v, i) => {
    const r = riquadroSatellite(sc, i, nome);
    const riq = { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h };
    out.push({ id: `nome_${v.id}`, x: r.x + 8, y: r.y + 19, anchor: "start", testo: v.tipo === "immagine" ? v.etichetta : v.nome, px: PX.mono, mono: true, grassetto: true, riquadro: riq });
  });
  if (s.vista === "passaporto") sc.azioni.forEach((a, i) => {
    const p = porta(sc, i, nome);
    out.push({ id: `porta_${a.id}`, x: p.cx, y: p.y + p.h + 18, anchor: "middle", testo: a.porta, px: PX.testo, grassetto: true });
  });
  return out;
}
export function limiti(sc, nome) {
  const f = formato(nome);
  return {
    satellite: { max: f.cw - 16 },
    centro: { x0: 200, x1: 440 },
    zona: { y0: f.zona.y, y1: f.zona.y + f.zona.h },
    lente: { max: f.vb.w - 48 - 40, h: f.vb.h - 48 },
  };
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Righe del passaporto di una voce (etichetta, valore). */
export function passaporto(sc, s, v) {
  const E = sc.etichette;
  if (v.tipo === "immagine") return [[E.pass_tag, v.tag ? E.tag_fisso : E.senza_tag], [E.pass_manutenzione, v.mantenuta ? E.attiva : E.ferma]];
  return [
    [E.pass_licenza, s.letto ? v.licenza : E.non_letta],
    [E.pass_uso, sc.usi[v.uso]],
    [E.pass_avvisi, !s.audit ? E.non_lanciato : v.avvisoAttivo ? E.un_avviso : E.nessun_avviso],
  ];
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C, D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const GRUPPI = sc.gruppi_comandi;

  const s = { ...STATO_BASE, comandi: [], scelte: {} };
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' rivelate (una per ogni comando dello studente)
  let nomeFormato = "alto";
  let V = null;
  let lente = null;
  let ultimo = null;

  // ------------------------------------------------ comandi (finestra ③)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  gruppi.azione = h("div", { class: "pd-gruppo" }, h("h4", {}, E.azione), h("div", { class: "segmentato verticale", role: "group", "aria-label": E.azione },
    ...sc.azioni.map((a) => h("button", { "data-v": a.id, onclick: () => scegliAzione(a.id) }, a.nome))));
  gruppi.leggi = h("button", { class: "btn btn-primario pd-azione", onclick: () => leggi() }, E.leggi);
  gruppi.scansiona = h("button", { class: "btn btn-primario pd-azione", onclick: () => scansiona() }, E.scansiona);
  gruppi.togli = h("button", { class: "btn pd-azione", onclick: () => togli() }, E.togli);
  gruppi.audit = h("button", { class: "btn btn-primario pd-azione", onclick: () => audit() }, E.audit);
  gruppi.aggiorna = h("button", { class: "btn pd-azione", onclick: () => aggiorna() }, E.aggiorna);
  gruppi.base = h("div", { class: "pd-gruppo" }, h("h4", {}, E.base), h("div", { class: "segmentato verticale", role: "group", "aria-label": E.base },
    ...basi(sc).map((p) => h("button", { "data-v": p, onclick: () => cambiaBase(p) }, sc.immagini[p].nome))));
  const tendine = {};
  gruppi.decidi = h("div", { class: "pd-gruppo" });
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    gruppi.decidi.append(h("label", { class: "pd-caso" }, h("b", {}, riempi(T.caso, { n: i + 1 })), h("span", {}, c.testo), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario pd-azione", onclick: () => controlla() }, E.controlla);
  gruppi.decidi.append(btnControlla);
  for (const g of GRUPPI) if (!gruppi[g]) throw new Error(`gruppo di comandi sconosciuto: ${g}`);
  const nessuno = h("p", { class: "pd-vuoto" }, E.comandi_nessuno);
  comandi.append(h("h3", {}, E.titolo_comandi), nessuno, ...GRUPPI.map((g) => gruppi[g]));

  const scena = h("div", { class: "scena" });
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));
  const etichetta = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, class: e.mono ? "ka-mono" : null, fill: C("inchiostro"), ...attr }, e.testo);

  // ------------------------------------------------ costruzione
  function costruisci() {
    const f = FORMATI[nomeFormato];
    const S = R.scena({ viewBox: f.vb, etichetta: E.descrizione_scena });
    const v = { f, S, cam: S.camera, geo: geometriaEtichette(sc, kit, nomeFormato, s), sat: [] };
    const trova = (id) => v.geo.find((e) => e.id === id);
    // fili (sotto a tutto)
    v.fili = s_("g", {});
    v.cam.append(v.fili);
    // pacco
    const pc = f.pacco;
    v.pacco = s_("g", {});
    v.paccoBox = s_("rect", { x: pc.x, y: pc.y, width: pc.w, height: pc.h, rx: 12, fill: C("azione", "chiaro"), stroke: C("azione", "testo"), "stroke-width": 2.5 });
    v.paccoNastro = s_("path", { d: `M${pc.x + pc.w / 2},${pc.y} L${pc.x + pc.w / 2},${pc.y + 34}`, stroke: C("azione", "testo"), "stroke-width": 3 });
    v.etichettaLic = s_("rect", { x: pc.x + 14, y: pc.y + pc.h - 36, width: pc.w - 28, height: 26, rx: 6, fill: C("carta"), stroke: C("errore", "testo"), "stroke-width": 1.5, "stroke-dasharray": "5 4" });
    v.pacco.append(v.paccoBox, v.paccoNastro, etichetta(trova("repo"), { fill: C("azione", "testo") }), v.etichettaLic, etichetta(trova("licenza"), { fill: C("errore", "testo") }));
    v.cam.append(v.pacco);
    // contatore
    v.cam.append(etichetta(trova("contatore"), { fill: C("tenue") }));
    v.numero = tx({ x: 320, y: f.num_y, "text-anchor": "middle", "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, String(daAggiornare(sc, s)));
    v.cam.append(v.numero);
    // satelliti
    voci(sc, s).forEach((vo, i) => {
      const r = riquadroSatellite(sc, i, nomeFormato);
      const tr = kit.tracciato(filoSatellite(sc, i, nomeFormato));
      const filo = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 2 });
      v.fili.append(filo);
      const box = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C(vo.tipo === "immagine" ? "identita_2" : "identita_1"), "stroke-width": 2 });
      const nomeT = etichetta(trova(`nome_${vo.id}`));
      const riga2 = tx({ class: "ka-mono", x: r.x + 8, y: r.y + f.r2, "font-size": PX.mono, fill: C("tenue") }, " ");
      const allarme = s_("g", { opacity: 0 });
      allarme.append(s_("circle", { cx: r.x + r.w - 14, cy: r.y + 14, r: 9, fill: C("errore", "testo") }), tx({ x: r.x + r.w - 14, y: r.y + 19, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, "!"));
      const g = s_("g", { "data-voce": vo.id }, box, nomeT, riga2, allarme);
      R.cliccabile(g, riempi(E.apri_passaporto, { nome: vo.nome }), () => apriPassaporto(i));
      v.cam.append(g);
      v.sat.push({ g, box, nomeT, riga2, allarme, filo, r, vo });
    });
    // zona bassa: cancelli delle famiglie di licenze, luce della consegna o verdetto
    const z = f.zona;
    v.zona = s_("g", {});
    v.cam.append(v.zona);
    v.porte = [];
    if (s.vista === "passaporto" && s.comandi.includes("azione")) {
      sc.azioni.forEach((a, i) => {
        const p = porta(sc, i, nomeFormato);
        const pali = s_("g", {}, s_("rect", { x: p.x, y: p.y, width: 8, height: p.h, rx: 3, fill: C("tenue") }), s_("rect", { x: p.x + p.w - 8, y: p.y, width: 8, height: p.h, rx: 3, fill: C("tenue") }));
        const sbarra = s_("rect", { x: p.x + 4, y: p.y + p.h / 2 - 5, width: p.w - 8, height: 10, rx: 4, fill: C("neutro") });
        v.zona.append(pali, sbarra, etichetta(trova(`porta_${a.id}`), { fill: C("tenue") }));
        v.porte.push({ a, p, sbarra });
      });
    }
    v.verdetto = tx({ x: 320, y: z.y + z.h - 14, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    v.verdetto2 = tx({ x: 320, y: z.y + z.h - 34, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    v.auditT = tx({ class: "ka-mono", x: 320, y: z.y + 28, "text-anchor": "middle", "font-size": PX.mono, "font-weight": 700, fill: C("tenue") }, " ");
    v.luce = s_("circle", { cx: 236, cy: z.y + 66, r: 16, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2, opacity: 0 });
    v.luceT = tx({ x: 262, y: z.y + 71, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    v.raggio = s_("rect", { x: 0, y: 0, width: 4, height: 30, fill: C("dato"), opacity: 0 });
    v.freccia = s_("g", { opacity: 0 });
    v.freccia.append(s_("path", { d: "M-9,-6 L9,0 L-9,6 Z", fill: C("azione", "testo") }));
    R.posiziona(v.freccia, { x: 320, y: pc.y + pc.h });
    v.zona.append(v.verdetto, v.verdetto2, v.auditT, v.luce, v.luceT);
    v.cam.append(v.raggio, v.freccia);
    const vecchio = V;
    V = v;
    lente = null;
    if (vecchio) vecchio.S.svg.replaceWith(v.S.svg); else scena.prepend(v.S.svg);
    limitaAltezza();
  }

  // ------------------------------------------------ disegno fermo
  function disegnaSatellite(sv) {
    const i = V.sat.indexOf(sv);
    const vo = voci(sc, s)[i];
    sv.vo = vo;
    const inutile = vo.uso === "inutile" && s.scansione;
    if (vo.tipo === "immagine") {
      sv.nomeT.textContent = vo.etichetta;
      sv.riga2.textContent = vo.tag ? E.tag_fisso : E.senza_tag;
      sv.riga2.style.setProperty("fill", C(vo.tag ? "ok" : "errore", "testo"));
      sv.box.style.setProperty("stroke", C(vo.mantenuta ? "ok" : "neutro"));
      sv.g.style.setProperty("opacity", vo.mantenuta ? "1" : "0.55");
    } else {
      sv.riga2.textContent = s.letto ? vo.licenza : E.licenza_ignota;
      sv.riga2.style.setProperty("fill", s.letto ? C("ok", "testo") : C("tenue"));
      sv.box.style.setProperty("stroke", inutile ? C("avviso") : C("identita_1"));
      sv.box.style.setProperty("fill", inutile ? C("avviso", "chiaro") : C("carta"));
      sv.box.style.setProperty("stroke-dasharray", inutile ? "6 4" : "none");
      sv.g.style.setProperty("opacity", vo.tolta ? "0" : "1");
      sv.g.style.setProperty("transform", vo.tolta ? `translate(${sv.r.sinistra ? -30 : 30}px, 0px)` : "none");
    }
    sv.filo.style.setProperty("stroke", inutile ? C("avviso") : C("linea"));
    sv.filo.style.setProperty("stroke-dasharray", inutile ? "3 5" : "none");
    sv.filo.style.setProperty("opacity", vo.tolta ? "0" : "1");
    sv.allarme.setAttribute("opacity", s.audit && vo.avvisoAttivo ? "1" : "0");
  }
  function disegnaAudit() {
    if (!s.audit) { V.auditT.textContent = s.comandi.includes("audit") ? E.audit_da_lanciare : " "; V.luce.setAttribute("opacity", "0"); V.luceT.textContent = " "; return; }
    const a = esitoAudit(sc, s);
    V.auditT.textContent = riempi(E.audit_esce, { n: a.codice });
    const ruolo = a.codice ? "errore" : "ok";
    V.auditT.style.setProperty("fill", C(ruolo, "testo"));
    V.luce.setAttribute("opacity", "1");
    V.luce.style.setProperty("fill", C(ruolo));
    V.luce.style.setProperty("stroke", C(ruolo, "testo"));
    V.luceT.textContent = a.codice ? E.pipeline_ferma : E.pipeline_va;
    V.luceT.style.setProperty("fill", C(ruolo, "testo"));
  }
  function disegnaFermo() {
    for (const sv of V.sat) disegnaSatellite(sv);
    V.numero.textContent = String(daAggiornare(sc, s));
    disegnaAudit();
  }
  function aggiornaComandi() {
    const premi = (nodo, valore) => nodo.querySelectorAll("button[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === valore)));
    premi(gruppi.azione, s.azione);
    premi(gruppi.base, s.base);
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    nessuno.classList.toggle("nascosto", s.comandi.length > 0);
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    // il comando del «Decidi tu» dice che cosa fara' il prossimo colpo
    const fine = s.verificato && rivelati >= sc.casi.length;
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : fine ? E.rivelate_tutte : E.prossima;
    btnControlla.disabled = fine;
  }
  function dettagli() {
    const d = [];
    const lic = [...new Set(sc.requisiti.map((r) => r.licenza))].join(", ");
    if (s.comandi.includes("leggi") || s.letto) d.push(s.letto ? { classe: "ok", testo: riempi(T.licenze_lette, { n: sc.requisiti.length, elenco: lic }) } : { classe: "neutro", testo: T.licenze_da_leggere });
    if (s.comandi.includes("scansiona") || s.scansione) d.push(s.scansione ? { classe: "avviso", testo: riempi(T.scansione, { n: inutili(sc).length, elenco: inutili(sc).join(", ") }) } : { classe: "neutro", testo: T.da_scansionare });
    if (s.tolte) d.push({ classe: "ok", testo: riempi(T.tolte, { da: sc.requisiti.length, a: daAggiornare(sc, s) }) });
    if (s.comandi.includes("audit") || s.audit) {
      const a = esitoAudit(sc, s);
      d.push(!s.audit ? { classe: "neutro", testo: T.audit_da_lanciare } : a.codice ? { classe: "male", testo: riempi(T.audit_1, { nome: a.segnalati[0] }) } : { classe: "ok", testo: T.audit_0 });
    }
    if (s.comandi.includes("base") || s.base !== baseIniziale(sc)) { const img = sc.immagini[s.base]; d.push({ classe: img.tag && img.mantenuta ? "ok" : "avviso", testo: T[`base_${s.base}`] }); }
    return d;
  }
  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      if (s.verificato) {
        const v = verifica(sc, s);
        const tutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!tutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" },
          h("div", {}, tutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        figli.push(h("div", { class: "pd-righe" }, ...v.righe.slice(0, rivelati).map((r) => h("div", { class: r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "male" }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      const e = ultimo || (s.comandi.includes("azione") ? { classe: "neutro", testo: T.azione_scegli } : null);
      if (e) figli.push(h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)));
      const d = dettagli();
      if (d.length) figli.push(h("div", { class: "pd-righe" }, ...d.map((x) => h("div", { class: x.classe }, x.testo))));
      if (s.letto) figli.push(h("p", { class: "pd-vuoto" }, riempi(E.lette_il, { data: sc.data_licenze })));
    }
    figli.push(h("div", { class: "pd-esercizio" }, riempi(E.esercizio, { numero: sc.esercizio.numero, titolo: sc.esercizio.titolo })));
    figli.push(h("div", { class: "pd-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ animazioni
  async function raggio() {
    // un raggio scorre sulle voci, prima a sinistra poi a destra
    V.raggio.setAttribute("opacity", "0.8");
    for (const sv of V.sat) {
      if (sv.vo.tolta) continue;
      R.posiziona(V.raggio, { x: sv.r.sinistra ? sv.r.x + sv.r.w - 4 : sv.r.x, y: sv.r.y + (sv.r.h - 30) / 2 });
      if (!(await R.pulsa(sv.box, { scala: 1.04, durata: D.breve * 1.5 }))) return false;
    }
    V.raggio.setAttribute("opacity", "0");
    return true;
  }
  async function scegliAzione(id) {
    if (!V.porte.length) return false;
    R.annulla();
    if (!(await chiudiPassaporto())) return false;
    s.azione = id;
    aggiornaComandi();
    costruisci(); disegnaFermo();
    const a = azione(sc, id);
    ultimo = { classe: a.permesso ? "ok" : "male", testo: a.spiega };
    disegnaDestra();
    const i = sc.azioni.findIndex((x) => x.id === id);
    const pv = V.porte[i];
    const tr = kit.tracciato(percorsoAzione(sc, id, nomeFormato));
    V.freccia.setAttribute("opacity", "1");
    if (a.permesso) {
      if (!(await R.viaggia(V.freccia, tr))) return false;
      if (!(await R.trasforma(pv.sbarra, { fill: C("ok"), transform: "translate(0px, -18px)" }, { durata: D.media }))) return false;
      V.verdetto.textContent = E.via_libera;
      V.verdetto.style.setProperty("fill", C("ok", "testo"));
      if (!(await R.pulsa(pv.sbarra, { scala: 1.1 }))) return false;
    } else {
      const ok = await R.rimbalza(V.freccia, tr, { fino: 1, suUrto: () => { pv.sbarra.style.setProperty("fill", C("errore", "testo")); R.scuoti(pv.sbarra); } });
      if (!ok) return false;
      V.verdetto.textContent = E.serve_permesso;
      V.verdetto.style.setProperty("fill", C("errore", "testo"));
      if (!(await R.scuoti(V.etichettaLic))) return false;
    }
    V.freccia.setAttribute("opacity", "0");
    return true;
  }
  async function leggi() {
    R.annulla();
    if (!(await chiudiPassaporto())) return false;
    s.letto = false;
    disegnaFermo();
    V.raggio.setAttribute("opacity", "0.8");
    for (const sv of V.sat) {
      R.posiziona(V.raggio, { x: sv.r.sinistra ? sv.r.x + sv.r.w - 4 : sv.r.x, y: sv.r.y + (sv.r.h - 30) / 2 });
      if (sv.vo.tipo === "pacchetto") {
        sv.riga2.textContent = sv.vo.licenza;
        sv.riga2.style.setProperty("fill", C("ok", "testo"));
        if (!(await R.anima(sv.riga2, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
      } else if (!(await R.pulsa(sv.box, { scala: 1.04 }))) return false;
    }
    V.raggio.setAttribute("opacity", "0");
    s.letto = true;
    ultimo = null;
    disegnaDestra();
    return true;
  }
  async function scansiona() {
    R.annulla();
    if (!(await chiudiPassaporto())) return false;
    s.scansione = false;
    disegnaFermo();
    if (!(await raggio())) return false;
    s.scansione = true;
    // i fili delle dipendenze che nessun file chiama si tagliano: tratteggio arancione e satellite segnato
    for (const sv of V.sat) if (sv.vo.uso === "inutile") { disegnaSatellite(sv); if (!(await R.scuoti(sv.g))) return false; }
    ultimo = null;
    disegnaDestra();
    return true;
  }
  async function togli() {
    R.annulla();
    if (!(await chiudiPassaporto())) return false;
    if (!s.scansione) { s.scansione = true; disegnaFermo(); if (!(await raggio())) return false; }
    const da = daAggiornare(sc, s);
    s.tolte = true;
    const via = V.sat.filter((sv) => sv.vo.uso === "inutile");
    await Promise.all(via.map((sv) => Promise.all([
      R.anima(sv.g, [{ opacity: 1, transform: "translate(0px, 0px)" }, { opacity: 0, transform: `translate(${sv.r.sinistra ? -30 : 30}px, 0px)` }], { durata: D.lunga, curva: kit.CURVE.esce }),
      R.anima(sv.filo, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media })])));
    if (!(await R.contatore(V.numero, da, daAggiornare(sc, s), { durata: D.lunga }))) return false;
    if (!(await R.pulsa(V.numero, { scala: 1.2 }))) return false;
    disegnaFermo();
    ultimo = null;
    disegnaDestra();
    return true;
  }
  async function audit() {
    R.annulla();
    if (!(await chiudiPassaporto())) return false;
    s.audit = false;
    disegnaFermo();
    V.auditT.textContent = " ";
    if (!(await raggio())) return false;
    s.audit = true;
    const a = esitoAudit(sc, s);
    for (const sv of V.sat) if (sv.vo.avvisoAttivo) {
      sv.allarme.setAttribute("opacity", "1");
      if (!(await R.pulsa(sv.allarme, { scala: 1.4 })) || !(await R.pulsa(sv.box, { scala: 1.06 }))) return false;
    }
    disegnaAudit();
    if (!(await R.pulsa(V.luce, { scala: 1.3 }))) return false;
    if (a.codice && !(await R.scuoti(V.luceT))) return false;
    ultimo = null;
    disegnaDestra();
    return true;
  }
  async function aggiorna() {
    s.aggiornato = true;
    return audit();
  }
  async function cambiaBase(p) {
    R.annulla();
    if (!(await chiudiPassaporto())) return false;
    const prima = s.base;
    s.base = p;
    aggiornaComandi();
    const sv = V.sat.at(-1);
    if (!sc.immagini[p].mantenuta) {
      // l'immagine che non riceve piu' correzioni invecchia a vista: il colore sbiadisce
      disegnaSatellite(sv);
      if (!(await R.anima(sv.g, [{ opacity: 1 }, { opacity: 0.55 }], { durata: D.lunga * 1.5 }))) return false;
    } else if (prima !== p) {
      if (!(await R.anima(sv.g, [{ opacity: 0.55 }, { opacity: 0.1 }], { durata: D.media }))) return false;
      disegnaSatellite(sv);
      if (!(await R.anima(sv.g, [{ opacity: 0.1 }, { opacity: 1 }], { durata: D.media }))) return false;
      if (!(await R.pulsa(sv.box, { scala: 1.08 }))) return false;
    }
    ultimo = null;
    disegnaDestra();
    return true;
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte; s.verificato = false;
    rivelati = 0;
    aggiornaComandi();
    if (s.vista === "decidi" && V) { V.verdetto.textContent = " "; V.verdetto2.textContent = " "; }
    disegnaDestra();
  }
  /**
   * «Decidi tu» a comando: il primo colpo («Controlla») rivela la spiegazione del caso 1, ogni colpo dopo («Mostra la
   * prossima») rivela la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo: lo studente
   * legge quanto vuole (segnalazione B5).
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    R.annulla();
    if (!(await chiudiPassaporto())) return false;
    const v = verifica(sc, s);
    if (s.verificato && rivelati >= v.totali) return true;
    s.verificato = true;
    rivelati += 1;
    const i = rivelati - 1;
    aggiornaComandi();
    disegnaDestra();
    const tutti = [V.pacco, ...V.sat.map((x) => x.g)];
    const c = sc.casi[i], r = v.righe[i];
    const bersaglio = c.voce === "repo" ? V.pacco : V.sat.find((x) => x.vo.id === c.voce).g;
    const ruolo = r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore";
    V.verdetto2.textContent = riempi(E.caso_corrente, { n: i + 1, esito: r.breve });
    V.verdetto2.style.setProperty("fill", C(ruolo, "testo"));
    V.verdetto.textContent = sc.risposte_gioco.find((x) => x.id === c.migliore).nome;
    V.verdetto.style.setProperty("fill", C("inchiostro"));
    if (!(await R.evidenzia([bersaglio], tutti, { opacita: 0.3 }))) return false;
    if (!(await R.pulsa(bersaglio, { scala: 1.08 }))) return false;
    if (rivelati >= v.totali) {
      V.verdetto2.textContent = riempi(E.punteggio_scena, { giuste: v.giuste, totali: v.totali });
      V.verdetto2.style.setProperty("fill", C(v.giuste === v.totali ? "ok" : "avviso", "testo"));
    }
    return true;
  }
  /** Chiude il passaporto aperto. false = mentre si chiudeva un altro comando ha annullato la corsa (scena ridisegnata). */
  async function chiudiPassaporto() {
    if (!lente) return true;
    const l = lente; lente = null;
    const gen = R.generazione;
    await l.chiudi();
    return gen === R.generazione;
  }
  function apriPassaporto(i) {
    if (lente) { chiudiPassaporto(); return; }
    const sv = V.sat[i], vo = voci(sc, s)[i];
    const f = V.f;
    const a = { x: 24, y: 24, w: f.vb.w - 48, h: f.vb.h - 48 };
    const righe = passaporto(sc, s, vo);
    lente = R.primoPiano(V.S.sopra, {
      da: sv.r, a, ruolo: vo.tipo === "immagine" ? "identita_2" : "identita_1", sfondo: [V.cam],
      costruisci: (g, box) => {
        g.append(tx({ class: "ka-mono", x: box.x + 20, y: box.y + 34, "font-size": PX.titolo, "font-weight": 800, fill: C(vo.tipo === "immagine" ? "identita_2" : "identita_1", "testo") }, riempi(E.apri_passaporto, { nome: vo.nome })));
        righe.forEach(([k, val], j) => {
          g.append(tx({ x: box.x + 20, y: box.y + 74 + j * 30, "font-size": PX.testo, fill: C("tenue") }, k));
          g.append(tx({ x: box.x + 200, y: box.y + 74 + j * 30, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, val));
        });
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 12, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(lente.g, E.chiudi, () => chiudiPassaporto());
  }
  async function intro() {
    if (s.vista !== "passaporto") return true;
    if (s.comandi.includes("azione")) { if (!(await R.pulsa(V.pacco, { scala: 1.05 }))) return false; return R.scuoti(V.etichettaLic); }
    // i fili portano il flusso dal pacco alle voci
    const flussi = V.sat.filter((x) => !x.vo.tolta).map((x) => R.nastro(x.filo, { tratteggio: [6, 6] }));
    const ok = await R.attendi(D.lunga * 1.5);
    flussi.forEach((x) => x.ferma());
    disegnaFermo();
    return ok;
  }

  function applica(stato) {
    const ammessi = Object.keys(STATO_BASE);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...STATO_BASE, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    for (const g of nuovo.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    if (nuovo.azione) azione(sc, nuovo.azione);
    if (nuovo.base === "") nuovo.base = baseIniziale(sc);
    if (!basi(sc).includes(nuovo.base)) throw new Error(`stato_animazione: immagine base «${nuovo.base}» non ammessa`);
    for (const k of ["letto", "scansione", "tolte", "audit", "aggiornato", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    for (const [id, r] of Object.entries(nuovo.scelte)) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.risposte_gioco.some((x) => x.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo, { comandi: [...nuovo.comandi], scelte: { ...nuovo.scelte } });
    ultimo = null;
    rivelati = s.verificato ? sc.casi.length : 0;
    costruisci();
    disegnaFermo();
    aggiornaComandi();
    disegnaDestra();
    if (s.vista === "decidi") { V.verdetto.textContent = " "; }
    if (s.azione) scegliAzione(s.azione); else intro();
  }

  function altezzaDisponibile() {
    const hs = scena.clientHeight || 0;
    return hs ? Math.min(hs, window.innerHeight * 0.85) - 4 : 0;
  }
  function limitaAltezza() {
    if (!V || typeof window === "undefined") return;
    const hd = altezzaDisponibile();
    if (hd > 0) V.S.svg.style.setProperty("max-height", `${Math.max(Math.round(hd), 200)}px`);
  }
  let osservatore = null;
  if (typeof ResizeObserver === "function") {
    osservatore = new ResizeObserver(() => {
      const w = scena.clientWidth - 4, hd = altezzaDisponibile();
      if (!(w > 0 && hd > 0)) return;
      const scelto = sceltaFormato(w, hd);
      if (scelto === nomeFormato) { limitaAltezza(); return; }
      nomeFormato = scelto;
      applica({ ...s, comandi: [...s.comandi], scelte: { ...s.scelte } });
    });
    osservatore.observe(scena);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); if (osservatore) osservatore.disconnect(); },
    _prova: { stato: s, regia: R, leggi, scansiona, togli, audit, controlla, scegli, rivelati: () => rivelati, formato: () => nomeFormato },
  };
}
