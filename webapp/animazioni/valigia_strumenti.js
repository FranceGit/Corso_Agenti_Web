// Lezione interattiva "La valigia che scoppia" (P4.4), con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). La finestra di contesto è una valigia: ogni descrizione di strumento è un blocco che
// entra e la riempie (larghezza proporzionale ai token); oltre il bordo i blocchi cadono fuori e la chiamata fallisce.
// Sotto, tre lancette (spazio, qualità delle scelte, compiti coperti) e il costo per richiesta. La scoperta
// progressiva sostituisce i blocchi con sottili etichette e apre solo due manuali. Nella sandbox 83 trattative
// passano dall'imbuto del codice e al modello arrivano 5 righe (o tutte, senza filtro). Poi le tre tappe dei
// risparmi (dichiarato, ricalcolato, misurato) e il «Decidi tu». Numeri illustrativi e testi dallo scenario.

const COMPONENTE = "valigia_strumenti";
const PASSI = ["conto", "specialista", "progressiva", "sandbox", "misure", "decidi"];
const VISTA = { conto: "lancette", specialista: "lancette", progressiva: "lancette", sandbox: "sandbox", misure: "misure", decidi: "decidi" };
const MODALITA = ["tutto", "specialista", "progressiva"];
const RIMEDI = ["specialista", "progressiva", "sandbox"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28, mono: 14 };
const RUOLO_BLOCCO = { base: "tenue", strumento: "azione", etichette: "dato", manuale: "ragiona", allegato: "identita_3", risultato: "ok", grezzo: "avviso" };
const RUOLO_RIMEDIO = { specialista: "identita_1", progressiva: "dato", sandbox: "identita_3" };

const STILE = `
.lz-${COMPONENTE} .vs-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .vs-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .vs-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .vs-nota { font-size: 13px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .vs-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 5px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .vs-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .vs-caso.sbagliato, .lz-${COMPONENTE} .vs-caso.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
`;

// ------------------------------------------------------------------ logica (pura)

/** Valore obbligatorio dello scenario: chiave mancante = errore chiaro (niente ripieghi). */
function serve(o, k, dove) {
  if (!o || typeof o[k] !== "number") throw new Error(`${COMPONENTE}: manca il numero «${dove}.${k}» nello scenario`);
  return o[k];
}
/** Colore di una lancetta (soglie da scenario.colori_lancette): spazio giallo oltre spazio_avviso, rosso se trabocca;
 *  qualita' e copertura verdi da ok_da, gialle da avviso_da, sotto rosse. */
export function ruoloLancetta(sc, k, v, c) {
  const S = sc.colori_lancette;
  if (k === "spazio") return c.trabocca ? "errore" : c.pct > serve(S, "spazio_avviso", "colori_lancette") ? "avviso" : "ok";
  return v >= serve(S, "ok_da", "colori_lancette") ? "ok" : v >= serve(S, "avviso_da", "colori_lancette") ? "avviso" : "errore";
}

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Che cosa entra nella finestra di contesto con il numero di strumenti e la modalità scelti (più il risultato, se c'è). */
export function carico(sc, s, risultato = 0) {
  const P = sc.parametri;
  if (!MODALITA.includes(s.modalita)) throw new Error(`modalità sconosciuta: ${s.modalita}`);
  const blocchi = [{ tipo: "base", token: P.token_base }];
  let inValigia;
  if (s.modalita === "tutto") {
    inValigia = s.strumenti;
    for (let i = 0; i < s.strumenti; i++) blocchi.push({ tipo: "strumento", token: P.token_strumento });
  } else if (s.modalita === "specialista") {
    inValigia = Math.min(s.strumenti, P.elenco_specialista);
    for (let i = 0; i < inValigia; i++) blocchi.push({ tipo: "strumento", token: P.token_strumento });
  } else {
    inValigia = P.manuali_aperti;
    for (let i = 0; i < s.strumenti; i++) blocchi.push({ tipo: "etichette", token: P.token_etichetta });
    for (let i = 0; i < P.manuali_aperti; i++) blocchi.push({ tipo: "manuale", token: P.token_strumento });
    blocchi.push({ tipo: "allegato", token: P.token_allegato });
  }
  if (risultato) blocchi.push({ tipo: s.filtro ? "risultato" : "grezzo", token: risultato });
  const usati = blocchi.reduce((a, b) => a + b.token, 0);
  const trabocca = usati > P.capienza;
  const pct = Math.round((usati / P.capienza) * 100);
  const costo = Math.round((usati / 1000) * P.euro_per_mille * 1000) / 1000;
  let qualita;
  if (trabocca) qualita = 0;
  else if (s.modalita === "tutto") qualita = Math.max(P.qualita_minima, P.qualita_tutto - Math.max(0, s.strumenti - P.soglia_scelta) * P.calo_per_strumento);
  else if (s.modalita === "specialista") qualita = P.qualita_specialista;
  else qualita = P.qualita_progressiva - Math.floor(s.strumenti / P.calo_progressiva_ogni);
  const copertura = s.modalita === "specialista" ? Math.round((Math.min(s.strumenti, P.elenco_specialista) / s.strumenti) * 100) : 100;
  const avviso = s.modalita === "tutto" && s.strumenti > P.soglia_avviso;
  return { blocchi, usati, capienza: P.capienza, pct, trabocca, costo, qualita, copertura, avviso, inValigia };
}
/** Il risultato dello strumento (83 trattative): quante righe arrivano al modello e quanto pesano nei passi successivi. */
export function sandbox(sc, s) {
  const P = sc.parametri;
  const dentro = P.righe_risultato;
  const alModello = s.filtro ? sc.righe_filtrate.length : dentro;
  const tokenChiamata = alModello * P.token_per_riga;
  return { dentro, alModello, tokenChiamata, tokenPassi: tokenChiamata * P.passi_successivi, passi: P.passi_successivi };
}
export function misura(sc, s) {
  const t = sc.tappe[s.tappa];
  if (!t) throw new Error(`tappa sconosciuta «${s.tappa}»`);
  return { ...t, mostraTempo: t.id === "misurato" };
}
export function verifica(sc, s) {
  const T = sc.testi, E = sc.etichette;
  const righe = sc.decidi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.rimedio ? "giusto" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, rimedio: E[`rimedio_${c.rimedio}`], spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    valigia: { x: 16, y: 52, w: 568, h: 124, manico: { x: 252, w: 96, y: 38 } },
    nastro: { x: 31, y: 61, w: 538, righe: 3, h: 34, gap: 2 },
    fuori: { x: 31, y: 186, w: 538, righe: 2, h: 26, gap: 4 },
    lancette: { y: [290, 318, 346], barra_x: 230, barra_w: 280, barra_h: 12, costo_y: 374 },
    sandbox: { x: 16, y: 192, w: 260, h: 184 },
    righe: { x: 30, y: 230, colonne: 4, w: 54, passo_x: 58, passo_y: 5 },
    imbuto: { x: 290, y: 250, w: 44, h: 60 },
    sb_testo: { x: 348, y: 236, max: 236 },
    tappe: { y: [214, 254, 294], barra_x: 150, barra_w: 330, barra_h: 16 },
    tempo: { y: 340, barra_x: 220, barra_w: 200 },
    rimedi: { x: [16, 208, 400], y: 264, w: 184, h: 116 },
    gettoni: { r: 12, passo: 30, attesa_y: 238, attesa_x: 40, riga_y: 352 },
    banda: { x: 8, y: 388, w: 584, h: 44 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, sb: { max: F.sb_testo.max, righe: 2, px: PX.testo } }; }
/** Unità di nastro per token: i token della capienza riempiono esattamente le righe della valigia. */
export const unitaPerToken = (sc) => (F.nastro.righe * F.nastro.w) / sc.parametri.capienza;
/**
 * Dispone i blocchi sul nastro della valigia, riga dopo riga (un blocco a cavallo di due righe si spezza). Ciò che va
 * oltre la capienza scende nella zona «fuori» (2 righe); quello che non ci sta più si conta in `oltre` (token).
 */
export function disposizione(sc, blocchi) {
  const u = unitaPerToken(sc);
  const N = F.nastro, O = F.fuori;
  const capV = N.righe * N.w, capF = O.righe * O.w;
  const pezzi = [];
  let pos = 0;
  let oltre = 0;
  blocchi.forEach((b, i) => {
    let resto = b.token * u;
    while (resto > 0.001) {
      if (pos < capV) {
        const riga = Math.floor(pos / N.w), x = pos % N.w;
        const w = Math.min(resto, N.w - x, capV - pos);
        pezzi.push({ i, tipo: b.tipo, x: N.x + x, y: N.y + riga * (N.h + N.gap), w, h: N.h, fuori: false });
        pos += w; resto -= w;
      } else if (pos < capV + capF) {
        const p = pos - capV;
        const riga = Math.floor(p / O.w), x = p % O.w;
        const w = Math.min(resto, O.w - x, capV + capF - pos);
        pezzi.push({ i, tipo: b.tipo, x: O.x + x, y: O.y + riga * (O.h + O.gap), w, h: O.h, fuori: true });
        pos += w; resto -= w;
      } else { oltre += resto / u; resto = 0; }
    }
  });
  return { pezzi, oltre: Math.round(oltre) };
}
export const posRiga = (k) => ({ x: F.righe.x + (k % F.righe.colonne) * F.righe.passo_x, y: F.righe.y + Math.floor(k / F.righe.colonne) * F.righe.passo_y });
export function tracciatoRiga(k, arrivo) {
  const p = posRiga(k);
  const a = { x: p.x + F.righe.w / 2, y: p.y };
  const im = { x: F.imbuto.x + F.imbuto.w / 2, y: F.imbuto.y + F.imbuto.h };
  return [{ cubica: [a, { x: a.x + 60, y: a.y + 30 }, { x: im.x - 30, y: F.imbuto.y - 20 }, { x: im.x, y: F.imbuto.y }] },
    { cubica: [{ x: im.x, y: F.imbuto.y }, { x: im.x + 20, y: F.imbuto.y - 70 }, { x: arrivo.x, y: arrivo.y + 60 }, arrivo] }];
}
export function postoGettone(sc, s, id) {
  const G = F.gettoni;
  const i = sc.decidi.findIndex((c) => c.id === id);
  if (i < 0) throw new Error(`caso sconosciuto: ${id}`);
  const r = s.scelte[id];
  if (!r) return { x: G.attesa_x + i * G.passo, y: G.attesa_y };
  const j = RIMEDI.indexOf(r);
  if (j < 0) throw new Error(`rimedio sconosciuto: ${r}`);
  const nel = sc.decidi.filter((c) => s.scelte[c.id] === r);
  const k = nel.findIndex((c) => c.id === id);
  return { x: F.rimedi.x[j] + F.rimedi.w / 2 - ((nel.length - 1) * G.passo) / 2 + k * G.passo, y: G.riga_y };
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "valigia", vista: "tutte", x: 16, y: 26, anchor: "start", testo: E.valigia, px: PX.titolo, grassetto: true });
  const L = F.lancette;
  ["spazio", "qualita", "copertura"].forEach((k, j) => out.push({ id: `lancetta_${k}`, vista: "lancette", x: 16, y: L.y[j], anchor: "start", testo: E[k], px: PX.testo }));
  out.push({ id: "illustrativo", vista: "lancette", x: 584, y: L.costo_y, anchor: "end", testo: E.illustrativo, px: PX.testo });
  out.push({ id: "sandbox", vista: "sandbox", x: F.sandbox.x + 10, y: F.sandbox.y + 22, anchor: "start", testo: E.sandbox, px: PX.testo, grassetto: true, riquadro: box(F.sandbox) });
  out.push({ id: "codice_filtra", vista: "sandbox", x: F.sandbox.x + 10, y: F.sandbox.y + F.sandbox.h - 12, anchor: "start", testo: E.codice_filtra, px: PX.testo, riquadro: box(F.sandbox) });
  sc.tappe.forEach((t, j) => out.push({ id: `tappa_${t.id}`, vista: "misure", x: 16, y: F.tappe.y[j] + 4, anchor: "start", testo: t.nome, px: PX.testo, grassetto: true }));
  out.push({ id: "tempo", vista: "misure", x: 16, y: F.tempo.y + 4, anchor: "start", testo: E.tempo, px: PX.testo, grassetto: true });
  RIMEDI.forEach((r, j) => kit.aCapoPx(E[`rimedio_${r}`], PX.nome, F.rimedi.w - 24, { grassetto: true }).forEach((t, k) => out.push({ id: `rimedio_${r}_${k}`, vista: "decidi", x: F.rimedi.x[j] + 12, y: F.rimedi.y + 24 + k * 19, anchor: "start", testo: t, px: PX.nome, grassetto: true, riquadro: box({ x: F.rimedi.x[j], y: F.rimedi.y, w: F.rimedi.w, h: F.rimedi.h }) })));
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
export function postoNota(chiave) {
  if (chiave === "trabocca") return { x: 584, y: F.fuori.y + F.fuori.h * 2 + F.fuori.gap + 22, ancora: "end", max: 300 };
  throw new Error(`nota sconosciuta: ${chiave}`);
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette, T = sc.testi, P = sc.parametri;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const numero = new Intl.NumberFormat(sc.locale, { maximumFractionDigits: 3 });
  const nf = (n) => numero.format(n);

  const s = { passo: PASSI[0], strumenti: sc.strumenti.partenza, modalita: "tutto", filtro: true, tappa: 0, scelte: {} };
  let risultato = 0; // token del risultato dello strumento in valigia (vista sandbox, dopo la chiamata)
  let chiamato = false;
  let verificato = false;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato verticale", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const cursore = () => {
    const val = h("b", {});
    const inp = h("input", { type: "range", min: sc.strumenti.min, max: sc.strumenti.max, step: 1, "aria-label": E.strumenti });
    inp.addEventListener("input", () => { val.textContent = inp.value; cambia({ strumenti: Number(inp.value) }, true); });
    inp.addEventListener("change", () => cambia({ strumenti: Number(inp.value) }));
    return { nodo: h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, E.strumenti), val), inp), inp, val };
  };
  const cur = { conto: cursore(), specialista: cursore(), progressiva: cursore() };
  const segMod2 = segmentato(E.grp_modalita, ["tutto", "specialista"], (v) => E[`modo_${v}`], (v) => cambia({ modalita: v }));
  const segMod3 = segmentato(E.grp_modalita, MODALITA, (v) => E[`modo_${v}`], (v) => cambia({ modalita: v }));
  const intFiltro = interruttore(E.filtro, (v) => { s.filtro = v; risultato = 0; chiamato = false; fermo(); });
  const segTappa = segmentato(E.grp_tappa, sc.tappe.map((_, i) => i), (i) => sc.tappe[i].nome, (i) => { s.tappa = i; fermo(); mostraTappe(true); });
  const gruppi = {
    conto: h("div", { class: "vs-gruppo" }, cur.conto.nodo),
    specialista: h("div", { class: "vs-gruppo" }, cur.specialista.nodo, segMod2.nodo),
    progressiva: h("div", { class: "vs-gruppo" }, cur.progressiva.nodo, segMod3.nodo),
    sandbox: h("div", { class: "vs-gruppo" }, btn(E.chiama, () => chiama(), true), intFiltro.nodo),
    misure: h("div", { class: "vs-gruppo" }, segTappa.nodo),
    decidi: h("div", { class: "vs-gruppo" }),
  };
  const tendine = {};
  sc.decidi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...RIMEDI.map((r) => h("option", { value: r }, E[`rimedio_${r}`])));
    tendine[c.id] = sel;
    gruppi.decidi.append(h("label", { class: "vs-scelta" }, h("span", {}, riempi(E.caso, { n: i + 1, testo: c.testo })), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => { verificato = true; segnaGettoni(); disegnaDestra(); }, true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), ...extra }, e.testo);
  const et = (filtro, extra) => geo.filter(filtro).map((e) => etichetta(e, extra));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const V = {};
  const vg = F.valigia;
  V.valigiaBox = s_("rect", { x: vg.x, y: vg.y, width: vg.w, height: vg.h, rx: 14, fill: C("carta"), stroke: C("inchiostro"), "stroke-width": 3 });
  V.manico = s_("path", { d: `M${vg.manico.x},${vg.y} v-8 q0,-6 6,-6 h${vg.manico.w - 12} q6,0 6,6 v8`, fill: "none", stroke: C("inchiostro"), "stroke-width": 4 });
  V.blocchi = s_("g", {});
  V.contaToken = tx({ x: 584, y: 26, "text-anchor": "end", "font-size": PX.titolo, "font-weight": 700, fill: C("inchiostro") }, " ");
  V.oltre = tx({ x: F.fuori.x, y: F.fuori.y + F.fuori.h * 2 + F.fuori.gap + 22, "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo") }, " ");
  V.note = s_("g", {});
  V.valigia = s_("g", {}, ...etId("valigia"), V.contaToken, V.manico, V.valigiaBox, V.blocchi, V.oltre);
  // lancette
  const L = F.lancette;
  V.lancette = ["spazio", "qualita", "copertura"].map((k, j) => {
    const fondo = s_("rect", { x: L.barra_x, y: L.y[j] - 11, width: L.barra_w, height: L.barra_h, rx: 6, fill: C("neutro", "chiaro") });
    const pieno = s_("rect", { x: L.barra_x, y: L.y[j] - 11, width: 0, height: L.barra_h, rx: 6, fill: C("ok") });
    const val = tx({ x: 584, y: L.y[j], "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    return { k, pieno, val, g: s_("g", {}, ...etId(`lancetta_${k}`, { fill: C("tenue") }), fondo, pieno, val) };
  });
  V.costo = tx({ x: 16, y: L.costo_y, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
  V.vistaLancette = s_("g", {}, ...V.lancette.map((l) => l.g), V.costo, ...etId("illustrativo", { fill: C("tenue"), "font-style": "italic" }));
  // sandbox
  const sb = F.sandbox, im = F.imbuto;
  V.righe = s_("g", {});
  V.sbTesto = s_("g", {});
  V.voli = s_("g", {});
  V.vistaSandbox = s_("g", {}, s_("rect", { x: sb.x, y: sb.y, width: sb.w, height: sb.h, rx: 12, fill: C("identita_3", "chiaro"), stroke: C("identita_3", "testo"), "stroke-width": 2, "stroke-dasharray": "7 5" }),
    ...etId("sandbox", { fill: C("identita_3", "testo") }), ...etId("codice_filtra", { fill: C("tenue") }), V.righe,
    s_("path", { d: `M${im.x},${im.y} h${im.w} l-14,${im.h * 0.6} v${im.h * 0.4} h-16 v-${im.h * 0.4} z`, fill: C("identita_3", "chiaro"), stroke: C("identita_3", "testo"), "stroke-width": 2 }), V.sbTesto);
  // misure
  V.tappe = sc.tappe.map((t, j) => {
    const pieno = s_("rect", { x: F.tappe.barra_x, y: F.tappe.y[j] - 8, width: 0, height: F.tappe.barra_h, rx: 8, fill: C(t.ruolo) });
    const val = tx({ x: 584, y: F.tappe.y[j] + 5, "text-anchor": "end", "font-size": PX.nome, "font-weight": 800, fill: C(t.ruolo, "testo") }, " ");
    return { pieno, val, g: s_("g", {}, ...etId(`tappa_${t.id}`, { fill: C(t.ruolo, "testo") }), s_("rect", { x: F.tappe.barra_x, y: F.tappe.y[j] - 8, width: F.tappe.barra_w, height: F.tappe.barra_h, rx: 8, fill: C("neutro", "chiaro") }), pieno, val) };
  });
  V.tempoClassico = s_("rect", { x: F.tempo.barra_x, y: F.tempo.y - 14, width: 0, height: 8, rx: 4, fill: C("neutro") });
  V.tempoCodice = s_("rect", { x: F.tempo.barra_x, y: F.tempo.y - 2, width: 0, height: 8, rx: 4, fill: C("dato") });
  V.tempoTesto = tx({ x: 584, y: F.tempo.y + 4, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
  V.tempo = s_("g", {}, ...etId("tempo", { fill: C("tenue") }), V.tempoClassico, V.tempoCodice, V.tempoTesto);
  V.vistaMisure = s_("g", {}, ...V.tappe.map((t) => t.g), V.tempo);
  // decidi
  V.gettoni = s_("g", {});
  V.vistaDecidi = s_("g", {}, ...RIMEDI.map((r, j) => s_("g", {}, s_("rect", { x: F.rimedi.x[j], y: F.rimedi.y, width: F.rimedi.w, height: F.rimedi.h, rx: 12, fill: C(RUOLO_RIMEDIO[r], "chiaro"), stroke: C(RUOLO_RIMEDIO[r]), "stroke-width": 2 }), ...et((e) => e.id.startsWith(`rimedio_${r}_`), { fill: C(RUOLO_RIMEDIO[r], "testo") }))), V.gettoni);
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.viste = { lancette: V.vistaLancette, sandbox: V.vistaSandbox, misure: V.vistaMisure, decidi: V.vistaDecidi };
  cam.append(V.valigia, ...Object.values(V.viste), V.note, V.bandaFondo, V.bandaTesto, V.voli);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.bandaTesto.replaceChildren();
    V.bandaFondo.style.setProperty("stroke", ruolo && ruolo !== "neutro" ? C(ruolo) : C("linea"));
    if (!testo) return;
    const Lb = limiti().banda;
    const righe = kit.aCapoPx(testo, Lb.px, Lb.max).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 27 : 18), "font-size": Lb.px, "font-weight": 600, fill: ruolo && ruolo !== "neutro" ? C(ruolo, "testo") : C("inchiostro") }, righe));
  }
  function disegnaValigia(anima) {
    const c = carico(sc, s, risultato);
    const disp = disposizione(sc, c.blocchi);
    V.blocchi.replaceChildren(...disp.pezzi.map((p, k) => {
      const ruolo = p.fuori ? "errore" : RUOLO_BLOCCO[p.tipo];
      const sottile = p.tipo === "etichette";
      const r = s_("rect", { x: p.x + (sottile ? 0.3 : 1), y: p.y, width: Math.max(0.8, p.w - (sottile ? 0.6 : 2)), height: p.h, rx: sottile ? 1 : 4, fill: C(ruolo, sottile ? "tinta" : "chiaro"), stroke: C(ruolo, ruolo === "tenue" ? "tinta" : "tinta"), "stroke-width": sottile ? 0 : 1.5 });
      if (anima && p.fuori) R.anima(r, [{ translate: "0px -30px", opacity: 0 }, { translate: "0px 0px", opacity: 1 }], { durata: D.media, ritardo: Math.min(k, 60) * 8, curva: kit.CURVE.rimbalzo, mantieni: false });
      return r;
    }));
    V.valigiaBox.style.setProperty("stroke", c.trabocca ? C("errore", "testo") : C("inchiostro"));
    V.manico.style.setProperty("stroke", c.trabocca ? C("errore", "testo") : C("inchiostro"));
    V.contaToken.textContent = riempi(E.conta_token, { usati: nf(c.usati), capienza: nf(c.capienza) });
    V.contaToken.setAttribute("fill", c.trabocca ? C("errore", "testo") : C("inchiostro"));
    V.oltre.textContent = disp.oltre > 0 ? riempi(T.oltre, { n: nf(disp.oltre) }) : " ";
    V.note.replaceChildren();
    if (c.trabocca) {
      const p = postoNota("trabocca");
      R.nota(V.note, { x: p.x, y: p.y, testo: E.trabocca, ruolo: "errore", grassetto: true, ancora: p.ancora, max: p.max, maxRighe: 1 });
      if (anima) R.scuoti(V.valigiaBox, { ampiezza: 5 });
    }
    return c;
  }
  function disegnaLancette(c, anima) {
    const valori = { spazio: Math.min(100, c.pct), qualita: c.qualita, copertura: c.copertura };
    for (const l of V.lancette) {
      const v = valori[l.k];
      const ruolo = ruoloLancetta(sc, l.k, v, c);
      const w = (L.barra_w * v) / 100;
      l.pieno.style.setProperty("fill", C(ruolo));
      if (anima) R.trasforma(l.pieno, { width: `${w}px` }, { durata: D.media }); else l.pieno.style.setProperty("width", `${w}px`);
      l.val.textContent = l.k === "spazio" ? riempi(E.percento, { n: c.pct }) : riempi(E.percento, { n: v });
      l.val.setAttribute("fill", C(ruolo, "testo"));
    }
    V.costo.textContent = riempi(T.euro, { euro: nf(c.costo) });
  }
  function disegnaSandbox() {
    V.righe.replaceChildren(...Array.from({ length: P.righe_risultato }, (_, k) => { const p = posRiga(k); return s_("rect", { x: p.x, y: p.y, width: F.righe.w, height: 3, rx: 1.5, fill: C("identita_3") }); }));
    const sbx = sandbox(sc, s);
    const righe = [];
    if (chiamato) {
      righe.push(riempi(sbx.alModello === 1 ? T.righe_arrivano_1 : T.righe_arrivano, { n: sbx.alModello }));
      righe.push(riempi(T.token_passi, { token: nf(sbx.tokenPassi), passi: sbx.passi }));
    }
    const Ls = limiti().sb;
    let y = F.sb_testo.y;
    V.sbTesto.replaceChildren(...righe.map((t, k) => { const linee = kit.aCapoPx(t, Ls.px, Ls.max, { grassetto: k === 0 }).slice(0, 2); const n = tx({ x: F.sb_testo.x, y, "font-size": Ls.px, "font-weight": k === 0 ? 700 : 500, fill: C(k === 0 ? (s.filtro ? "ok" : "avviso") : "inchiostro", "testo") }, linee); y += linee.length * 18 + 14; return n; }));
  }
  function mostraTappe(anima) {
    sc.tappe.forEach((t, j) => {
      const visibile = j <= s.tappa;
      const w = visibile ? (F.tappe.barra_w * t.pct) / 100 : 0;
      if (anima && visibile && j === s.tappa) { R.anima(V.tappe[j].pieno, [{ width: "0px" }, { width: `${w}px` }], { durata: D.lunga }); R.contatore(V.tappe[j].val, 0, Math.round(t.pct), { durata: D.lunga, formatta: () => riempi(E.percento, { n: nf(t.pct) }) }); }
      else V.tappe[j].pieno.style.setProperty("width", `${w}px`);
      V.tappe[j].val.textContent = visibile ? riempi(E.percento, { n: nf(t.pct) }) : " ";
    });
    const m = misura(sc, s);
    const mr = sc.misura_reale;
    const scala = F.tempo.barra_w / Math.max(mr.tempo_classico, mr.tempo_codice);
    V.tempo.setAttribute("opacity", m.mostraTempo ? "1" : String(kit.SCENA.sbiadito));
    const wc = m.mostraTempo ? mr.tempo_classico * scala : 0, wk = m.mostraTempo ? mr.tempo_codice * scala : 0;
    if (anima && m.mostraTempo) { R.anima(V.tempoClassico, [{ width: "0px" }, { width: `${wc}px` }], { durata: D.lunga }); R.anima(V.tempoCodice, [{ width: "0px" }, { width: `${wk}px` }], { durata: D.lunga * 1.4 }); }
    else { V.tempoClassico.style.setProperty("width", `${wc}px`); V.tempoCodice.style.setProperty("width", `${wk}px`); }
    V.tempoTesto.textContent = m.mostraTempo ? riempi(T.tempo, { classico: nf(mr.tempo_classico), codice: nf(mr.tempo_codice) }) : " ";
  }
  function disegnaGettoni(anima) {
    if (VISTA[s.passo] !== "decidi") { V.gettoni.replaceChildren(); V.gmap = null; return; }
    if (!V.gmap) {
      V.gmap = {};
      sc.decidi.forEach((c, i) => {
        const cerchio = s_("circle", { cx: 0, cy: 0, r: F.gettoni.r, fill: C("carta"), stroke: C("tenue"), "stroke-width": 2 });
        const segno = s_("g", {});
        const g = s_("g", {}, cerchio, tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, String(i + 1)), segno);
        R.posiziona(g, postoGettone(sc, s, c.id));
        V.gettoni.append(g);
        V.gmap[c.id] = { g, cerchio, segno };
      });
    }
    for (const c of sc.decidi) {
      const t = V.gmap[c.id];
      const a = postoGettone(sc, s, c.id);
      const da = kit.traslazioneDi(t.g.style.getPropertyValue("transform")) || a;
      if (!anima || (Math.abs(da.x - a.x) < 0.5 && Math.abs(da.y - a.y) < 0.5)) R.posiziona(t.g, a);
      else R.viaggia(t.g, kit.tracciato([{ linea: [da, a] }]), { durata: D.media });
    }
  }
  function segnaGettoni() {
    if (!V.gmap) return;
    const v = verificato ? verifica(sc, s) : null;
    for (const c of sc.decidi) {
      const t = V.gmap[c.id];
      const riga = v && v.righe.find((r) => r.id === c.id);
      const ruolo = !riga ? null : riga.esito === "giusto" ? "ok" : "errore";
      t.cerchio.style.setProperty("stroke", ruolo ? C(ruolo, "testo") : C("tenue"));
      t.cerchio.style.setProperty("fill", ruolo ? C(ruolo, "chiaro") : C("carta"));
      t.segno.replaceChildren();
      if (ruolo) {
        t.segno.append(s_("circle", { cx: 10, cy: -10, r: 7, fill: C(ruolo, "testo") }), s_("path", { d: ruolo === "ok" ? "M6,-10 l3,3 l5,-6" : "M7,-13 l6,6 M13,-13 l-6,6", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
        R.pulsa(t.g, { scala: 1.15 });
      }
    }
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    const vista = VISTA[s.passo];
    const c = carico(sc, s, risultato);
    if (vista === "lancette") {
      figli.push(h("div", { class: `esito-scheda ${c.trabocca ? "male" : c.avviso ? "avviso" : "neutro"}`, "aria-live": "polite" }, h("div", {}, c.trabocca ? T.spiega_fallita : T[`nota_${s.modalita}`])));
      figli.push(h("p", {}, riempi(T.finestra, { usati: nf(c.usati), capienza: nf(c.capienza) })));
      if (c.avviso && !c.trabocca) figli.push(h("p", { class: "vs-nota" }, T.avviso_tanti));
    } else if (vista === "sandbox") {
      figli.push(h("div", { class: `esito-scheda ${!chiamato ? "neutro" : s.filtro ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, !chiamato ? E.attesa_sandbox : s.filtro ? T.filtro_si : T.filtro_no)));
      figli.push(h("p", { class: "vs-nota" }, T.non_fidato));
    } else if (vista === "misure") {
      const m = misura(sc, s);
      figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, m.spiega)));
      figli.push(h("p", {}, m.mostraTempo ? T.compromesso : T.principio), h("p", { class: "vs-nota" }, T.fonte_misure));
    } else if (verificato) {
      const v = verifica(sc, s);
      figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
      v.righe.forEach((r) => figli.push(h("div", { class: `vs-caso ${r.esito}` }, r.testo)));
    } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    for (const c of Object.values(cur)) { c.inp.value = String(s.strumenti); c.val.textContent = String(s.strumenti); }
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === String(v))));
    premi(segMod2.g, s.modalita); premi(segMod3.g, s.modalita); premi(segTappa.g, s.tappa);
    intFiltro.inp.checked = s.filtro;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  function fermo(anima) {
    R.annulla();
    V.voli.replaceChildren();
    const vista = VISTA[s.passo];
    for (const [k, g] of Object.entries(V.viste)) g.setAttribute("opacity", k === vista ? "1" : "0");
    V.valigia.style.setProperty("opacity", vista === "misure" || vista === "decidi" ? String(kit.SCENA.sbiadito) : "1");
    const c = disegnaValigia(anima);
    disegnaLancette(c, anima);
    disegnaSandbox();
    mostraTappe(false);
    disegnaGettoni(false);
    segnaGettoni();
    const banda = { lancette: c.trabocca ? T.spiega_fallita : T[`nota_${s.modalita}`], sandbox: chiamato ? (s.filtro ? T.filtro_si : T.filtro_no) : T.nota_sandbox, misure: T.fonte_misure, decidi: E.banda_decidi }[vista];
    scriviBanda(banda, vista === "lancette" && c.trabocca ? "errore" : "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  async function chiama() {
    risultato = 0;
    chiamato = false;
    fermo();
    const gen = R.generazione;
    const sbx = sandbox(sc, s);
    // le righe che arrivano al modello volano dall'imbuto alla valigia, dove il risultato occupa il suo spazio
    const prima = carico(sc, s, 0);
    const disp = disposizione(sc, [...prima.blocchi, { tipo: s.filtro ? "risultato" : "grezzo", token: sbx.tokenChiamata }]);
    const arrivo = disp.pezzi.filter((p) => p.i === prima.blocchi.length);
    const meta = arrivo.length ? { x: arrivo[0].x + Math.min(20, arrivo[0].w / 2), y: arrivo[0].y + arrivo[0].h / 2 } : { x: F.nastro.x + F.nastro.w - 10, y: F.nastro.y + 10 };
    const indici = s.filtro ? Array.from({ length: sbx.alModello }, (_, k) => Math.floor((k * P.righe_risultato) / sbx.alModello)) : Array.from({ length: sbx.alModello }, (_, k) => k);
    R.pulsa(V.vistaSandbox.firstChild, { scala: 1.01 });
    const lavori = indici.map(async (k, n) => {
      if (!(await R.attendi(n * (s.filtro ? D.breve : D.riga / 4)))) return false;
      const riga = V.righe.childNodes[k];
      if (riga) riga.style.setProperty("opacity", String(kit.SCENA.sbiadito));
      const g = s_("rect", { x: -8, y: -2, width: 16, height: 4, rx: 2, fill: C(s.filtro ? "ok" : "avviso") });
      const tr = kit.tracciato(tracciatoRiga(k, meta));
      R.posiziona(g, tr.inizio);
      V.voli.append(g);
      const ok = await R.viaggia(g, tr, { durata: D.viaggio * 1.2 });
      g.remove();
      return ok;
    });
    const ok = (await Promise.all(lavori)).every(Boolean);
    if (!ok || gen !== R.generazione) return;
    risultato = sbx.tokenChiamata;
    chiamato = true;
    const c = disegnaValigia(true);
    disegnaSandbox();
    V.righe.childNodes.forEach((r, k) => { if (!indici.includes(k) && s.filtro) r.style.setProperty("opacity", String(kit.SCENA.sbiadito)); });
    disegnaLancette(c, true);
    scriviBanda(s.filtro ? T.filtro_si : T.filtro_no, s.filtro ? "ok" : "avviso");
    disegnaDestra();
  }

  // ------------------------------------------------ comandi
  function cambia(diff, leggero) {
    Object.assign(s, diff);
    if (leggero) { const c = disegnaValigia(false); disegnaLancette(c, false); for (const k of Object.values(cur)) k.val.textContent = String(s.strumenti); return; }
    fermo(true);
  }
  function scegli(id, valore) {
    if (valore) s.scelte = { ...s.scelte, [id]: valore };
    else { const { [id]: _, ...resto } = s.scelte; s.scelte = resto; }
    verificato = false;
    segnaGettoni();
    disegnaGettoni(true);
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!MODALITA.includes(nuovo.modalita)) throw new Error(`stato_animazione: modalità «${nuovo.modalita}»`);
    if (!(nuovo.strumenti >= sc.strumenti.min && nuovo.strumenti <= sc.strumenti.max)) throw new Error(`stato_animazione: strumenti ${nuovo.strumenti}`);
    if (typeof nuovo.filtro !== "boolean") throw new Error("stato_animazione: filtro non booleano");
    misura(sc, nuovo);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.decidi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!RIMEDI.includes(v)) throw new Error(`stato_animazione: rimedio sconosciuto «${v}»`);
    }
    Object.assign(s, nuovo);
    risultato = 0;
    chiamato = false;
    verificato = false;
    V.gmap = null;
    V.gettoni.replaceChildren();
    fermo(true);
    if (VISTA[s.passo] === "lancette") {
      // ingresso: i blocchi entrano nella valigia uno dopo l'altro
      [...V.blocchi.childNodes].forEach((b, k) => R.anima(b, [{ translate: "0px -24px", opacity: 0 }, { translate: "0px 0px", opacity: 1 }], { durata: D.media, ritardo: Math.min(k, 80) * D.riga / 3, mantieni: false }));
    }
    if (VISTA[s.passo] === "misure") mostraTappe(true);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R },
  };
}
