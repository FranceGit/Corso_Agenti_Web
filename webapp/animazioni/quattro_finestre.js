// Lezione interattiva "Le quattro finestre della lezione" (PO0.1, modulo O0 «Il banco di lavoro»), con il kit delle
// animazioni (contesto.kit). La scena è lo schermo della lezione in piccolo, disposto come quello vero: 1 Leggi a
// sinistra, 2 Guarda al centro (con una lampadina), 3 Prova in alto a destra (con due pulsanti finti), 4 Risultati in
// basso a destra. I comandi veri stanno nella finestra 3: «Mostra le finestre» le accende una alla volta;
// «Accendi/Spegni la lampadina» manda un pallino dal pulsante finto alla lampadina e poi alla finestra 4, dove compare
// la frase; «Segui l'ordine» fa visitare al pallino le finestre nell'ordine di un passo. Testi, colori e ordine
// vengono dallo scenario della lezione.

const COMPONENTE = "quattro_finestre";
const PASSI = ["finestre", "lampadina", "scheda"];
const PX = { titolo: 15, nome: 16, testo: 14, numero: 22 };

const STILE = `
.lz-${COMPONENTE} .qf-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .qf-gruppo .btn { justify-content: center; width: 100%; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function finestraDi(sc, id) {
  const f = (sc.finestre || []).find((x) => x.id === id);
  if (!f) throw new Error(`${COMPONENTE}: finestra sconosciuta «${id}»`);
  return f;
}
/** Colore (ruolo della palette del kit) di una finestra: errore chiaro se manca o non è della palette. */
export function coloreDi(sc, id, kit) {
  const v = finestraDi(sc, id).colore;
  if (typeof v !== "string" || !v) throw new Error(`${COMPONENTE}: manca il colore della finestra «${id}»`);
  if (kit && !(v in kit.PALETTE)) throw new Error(`${COMPONENTE}: il colore «${v}» non è un ruolo della palette del kit`);
  return v;
}
/** Ordine di lavoro di un passo (dallo scenario): ogni finestra una volta sola. */
export function ordine(sc) {
  const o = sc.ordine;
  if (!Array.isArray(o) || o.length !== sc.finestre.length || new Set(o).size !== o.length) throw new Error(`${COMPONENTE}: «scenario.ordine» deve nominare ogni finestra una volta`);
  o.forEach((id) => finestraDi(sc, id));
  return o;
}
/** Testo della k-esima finestra mostrata (k da 1). */
export function testoMostra(sc, k) {
  const f = [...sc.finestre].sort((a, b) => a.numero - b.numero)[k - 1];
  if (!f) throw new Error(`${COMPONENTE}: non c'è la finestra numero ${k}`);
  return riempi(sc.testi.mostra_una, { numero: f.numero, nome: f.nome, compito: f.compito });
}
export function testoTappa(sc, k) {
  const f = finestraDi(sc, ordine(sc)[k - 1]);
  return riempi(sc.testi.ordine_tappa, { k, numero: f.numero, nome: f.nome });
}
/** Effetto di un pulsante sulla lampadina: nuovo stato e frase dell'esito. */
export function premi(sc, accesa, azione) {
  const T = sc.testi;
  if (azione === "accendi") return { lampadina: true, cambia: !accesa, testo: accesa ? T.gia_accesa : T.accesa };
  if (azione === "spegni") return { lampadina: false, cambia: accesa, testo: accesa ? T.spenta : T.gia_spenta };
  throw new Error(`${COMPONENTE}: azione sconosciuta «${azione}»`);
}
/** Esito da mostrare per lo stato (banda e finestra 4). */
export function esito(sc, s) {
  const T = sc.testi;
  if (s.passo === "finestre") {
    if (!s.mostrate) return { classe: "neutro", testo: T.attesa };
    return s.mostrate >= sc.finestre.length ? { classe: "ok", testo: T.mostra_fine } : { classe: "neutro", testo: testoMostra(sc, s.mostrate) };
  }
  if (s.passo === "lampadina") {
    if (!s.premuto) return { classe: "neutro", testo: T.attesa };
    const cambia = s.cambio !== false; // `cambio` = il pulsante ha cambiato la lampadina (assente = sì)
    if (s.premuto === "accendi") return { classe: "ok", testo: cambia ? T.accesa : T.gia_accesa };
    return { classe: "ok", testo: cambia ? T.spenta : T.gia_spenta };
  }
  if (!s.visitate) return { classe: "neutro", testo: T.attesa };
  return s.visitate >= sc.finestre.length ? { classe: "ok", testo: T.ordine_fine } : { classe: "neutro", testo: testoTappa(sc, s.visitate) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    titolo: { x: 14, y: 26 },
    zone: {
      leggi: { x: 14, y: 40, w: 150, h: 330 },
      guarda: { x: 174, y: 40, w: 256, h: 330 },
      prova: { x: 440, y: 40, w: 146, h: 160 },
      risultati: { x: 440, y: 210, w: 146, h: 160 },
    },
    testa: 44,
    righe_testo: { dx: 14, dy0: 70, passo: 22, n: 8 },
    lampadina: { cx: 302, cy: 190, r: 40 },
    pulsanti: { dx: 14, dy0: 64, h: 26, gap: 10, n: 2 },
    banda: { x: 8, y: 384, w: 584, h: 48 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function zona(id) {
  const z = F.zone[id];
  if (!z) throw new Error(`${COMPONENTE}: zona sconosciuta «${id}»`);
  return z;
}
export function centro(id) { const z = zona(id); return { x: z.x + z.w / 2, y: z.y + z.h / 2 + 14 }; }
/** I due pulsanti finti della finestra 3 (accendi in alto, spegni sotto). */
export function pulsanteFinto(i) {
  const z = zona("prova"), P = F.pulsanti;
  return { x: z.x + P.dx, y: z.y + P.dy0 + i * (P.h + P.gap), w: z.w - 2 * P.dx, h: P.h };
}
/** Tracciato del pallino: dal pulsante finto alla lampadina, poi dalla lampadina alla finestra 4. */
export function tracciatoPremi(i) {
  const p = pulsanteFinto(i), L = F.lampadina, r = zona("risultati");
  const a = { x: p.x, y: p.y + p.h / 2 };
  const b = { x: L.cx + L.r + 6, y: L.cy };
  const c = { x: r.x + r.w / 2, y: r.y + 96 };
  return { andata: [{ cubica: [a, { x: a.x - 60, y: a.y }, { x: b.x + 60, y: b.y }, b] }], ritorno: [{ cubica: [b, { x: b.x + 40, y: b.y + 80 }, { x: c.x - 80, y: c.y }, c] }] };
}
export function limiti() {
  return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, mini: { max: zona("risultati").w - 20, righe: 2 } };
}
/** Etichette fisse della scena (per le prove di geometria). */
export function geometriaEtichette(sc, kit) {
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: F.titolo.x, y: F.titolo.y, anchor: "start", testo: sc.etichette.titolo_scena, px: PX.titolo, grassetto: true });
  for (const f of sc.finestre) {
    const z = zona(f.id);
    out.push({ id: `nome_${f.id}`, x: z.x + 40, y: z.y + 24, anchor: "start", testo: f.nome, px: PX.nome, grassetto: true, riquadro: box(z) });
    out.push({ id: `compito_${f.id}`, x: z.x + 40, y: z.y + 40, anchor: "start", testo: f.compito, px: PX.testo, riquadro: box(z) });
  }
  const L = F.lampadina;
  out.push({ id: "lampadina", x: L.cx, y: L.cy + L.r + 46, anchor: "middle", testo: sc.etichette.lampadina, px: PX.testo, riquadro: box(zona("guarda")) });
  [sc.etichette.finto_accendi, sc.etichette.finto_spegni].forEach((t, i) => { const p = pulsanteFinto(i); out.push({ id: `finto_${i}`, x: p.x + p.w / 2, y: p.y + 18, anchor: "middle", testo: t, px: PX.testo, piccolo: true, riquadro: box(p) }); });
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
  if (!contesto.lingua) throw new Error(`${COMPONENTE}: contesto.lingua mancante`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const P = sc.parametri;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  ordine(sc);
  const col = Object.fromEntries(sc.finestre.map((f) => [f.id, coloreDi(sc, f.id, kit)]));
  const etichette = geometriaEtichette(sc, kit);
  const etDi = (id) => { const e = etichette.find((x) => x.id === id); if (!e) throw new Error(`${COMPONENTE}: etichetta «${id}»`); return e; };
  const scrivi = (id, extra = {}) => { const e = etDi(id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };

  const iniziale = () => ({ passo: "finestre", mostrate: 0, lampadina: false, premuto: "", visitate: 0 });
  const s = iniziale();
  let cambio = true;
  let corsa = 0; // ogni azione animata apre una «corsa»: dopo ogni await si continua solo se è ancora quella corrente
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const gruppi = {
    finestre: h("div", { class: "qf-gruppo" }, btn(E.mostra, () => mostra(), true), btn(E.da_capo, () => daCapo())),
    lampadina: h("div", { class: "qf-gruppo" }, btn(E.accendi, () => premiPulsante("accendi"), true), btn(E.spegni, () => premiPulsante("spegni"))),
    scheda: h("div", { class: "qf-gruppo" }, btn(E.segui, () => segui(), true), btn(E.da_capo, () => daCapo())),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const V = { zone: {}, finti: [] };
  V.titolo = scrivi("titolo", { fill: C("tenue") });
  const gZone = s_("g", {});
  for (const f of sc.finestre) {
    const z = zona(f.id);
    const fondo = s_("rect", { x: z.x, y: z.y, width: z.w, height: z.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const numero = s_("g", {}, s_("circle", { cx: z.x + 22, cy: z.y + 22, r: 14, fill: C(col[f.id], "testo") }),
      tx({ x: z.x + 22, y: z.y + 28, "text-anchor": "middle", "font-size": PX.testo + 2, "font-weight": 800, fill: C("carta") }, String(f.numero)));
    const g = s_("g", {}, fondo, numero, scrivi(`nome_${f.id}`, { fill: C(col[f.id], "testo") }), scrivi(`compito_${f.id}`, { fill: C("tenue") }));
    gZone.append(g);
    V.zone[f.id] = { g, fondo };
  }
  // dentro la finestra 1: righe di testo finte
  const zl = zona("leggi"), RT = F.righe_testo;
  const righe = [];
  for (let k = 0; k < RT.n; k++) righe.push(`M${zl.x + RT.dx},${zl.y + RT.dy0 + k * RT.passo} H${zl.x + zl.w - RT.dx - (k % 3) * 22}`);
  gZone.append(s_("path", { d: righe.join(" "), stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" }));
  // dentro la finestra 2: la lampadina
  const L = F.lampadina;
  V.alone = s_("circle", { cx: L.cx, cy: L.cy, r: L.r + 18, fill: C("azione", "chiaro"), opacity: 0 });
  V.bulbo = s_("circle", { cx: L.cx, cy: L.cy, r: L.r, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 3 });
  const attacco = s_("rect", { x: L.cx - 18, y: L.cy + L.r - 4, width: 36, height: 26, rx: 5, fill: C("neutro"), stroke: C("carta"), "stroke-width": 1.5 });
  V.lampadina = s_("g", {}, V.alone, V.bulbo, attacco, scrivi("lampadina", { fill: C("tenue") }));
  gZone.append(V.lampadina);
  // dentro la finestra 3: due pulsanti finti
  [0, 1].forEach((i) => {
    const p = pulsanteFinto(i);
    const fondo = s_("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: 8, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 1.5 });
    const g = s_("g", {}, fondo, scrivi(`finto_${i}`, { fill: C("azione", "testo"), "font-weight": 700 }));
    gZone.append(g);
    V.finti.push({ g, fondo });
  });
  // dentro la finestra 4: la frase
  V.mini = s_("g", {});
  gZone.append(V.mini);
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(V.titolo, gZone, V.bandaFondo, V.bandaTesto, V.volanti);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function accendiZona(id, acceso) {
    const v = V.zone[id];
    v.fondo.style.setProperty("fill", acceso ? C(col[id], "chiaro") : C("carta"));
    v.fondo.style.setProperty("stroke", acceso ? C(col[id]) : C("linea"));
  }
  function disegnaLampadina() {
    V.bulbo.style.setProperty("fill", s.lampadina ? C("azione") : C("neutro", "chiaro"));
    V.bulbo.style.setProperty("stroke", s.lampadina ? C("azione", "testo") : C("neutro"));
    V.alone.setAttribute("opacity", s.lampadina ? "1" : "0");
  }
  function disegnaMini() {
    V.mini.replaceChildren();
    if (!s.premuto) return;
    const z = zona("risultati");
    const testo = s.lampadina ? T.mini_accesa : T.mini_spenta;
    const rr = kit.aCapoPx(testo, PX.testo, limiti().mini.max, { grassetto: true }).slice(0, limiti().mini.righe);
    V.mini.append(tx({ x: z.x + 12, y: z.y + 80, "font-size": PX.testo, "font-weight": 700, fill: C(col.risultati, "testo") }, rr));
  }
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    const Lb = limiti().banda;
    const rr = kit.aCapoPx(testo, Lb.px, Lb.max, { grassetto: true }).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (rr.length === 1 ? 29 : 20), "font-size": Lb.px, "font-weight": 700, fill: C(ruolo, "testo") }, rr));
  }
  function statoEsito() { return { ...s, cambio }; }
  function disegnaDestra() {
    const e = esito(sc, statoEsito());
    destra.replaceChildren(h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)));
  }
  function disegnaFermo() {
    nuovaCorsa();
    V.volanti.replaceChildren();
    const accese = s.passo === "finestre" ? [...sc.finestre].sort((a, b) => a.numero - b.numero).slice(0, s.mostrate).map((f) => f.id) : s.passo === "scheda" ? ordine(sc).slice(0, s.visitate) : sc.finestre.map((f) => f.id);
    for (const f of sc.finestre) accendiZona(f.id, accese.includes(f.id));
    V.finti.forEach((v, i) => v.fondo.style.setProperty("stroke-width", s.premuto === (i ? "spegni" : "accendi") ? "3" : "1.5"));
    disegnaLampadina();
    disegnaMini();
    const e = esito(sc, statoEsito());
    scriviBanda(e.testo, e.classe);
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  async function mostra() {
    s.mostrate = 0;
    disegnaFermo();
    const c = corsa;
    const ordinate = [...sc.finestre].sort((a, b) => a.numero - b.numero);
    for (let k = 1; k <= ordinate.length; k++) {
      s.mostrate = k;
      accendiZona(ordinate[k - 1].id, true);
      scriviBanda(testoMostra(sc, k), "neutro");
      if (!viva(c, await R.pulsa(V.zone[ordinate[k - 1].id].g, { scala: 1.03 }))) return;
      if (!viva(c, await R.attendi(P.ms_pausa))) return;
    }
    const e = esito(sc, statoEsito());
    scriviBanda(e.testo, e.classe);
    disegnaDestra();
  }
  async function premiPulsante(azione) {
    const r = premi(sc, s.lampadina, azione);
    disegnaFermo();
    const c = corsa;
    const i = azione === "accendi" ? 0 : 1;
    V.finti[i].fondo.style.setProperty("stroke-width", "3");
    if (!viva(c, await R.pulsa(V.finti[i].g, { scala: 1.06 }))) return;
    const tr = tracciatoPremi(i);
    const punto = s_("circle", { cx: 0, cy: 0, r: 8, fill: C("azione", "testo"), stroke: C("carta"), "stroke-width": 2 });
    const t1 = kit.tracciato(tr.andata);
    R.posiziona(punto, t1.punto(0));
    V.volanti.append(punto);
    if (!viva(c, await R.viaggia(punto, t1))) return;
    s.lampadina = r.lampadina;
    s.premuto = azione;
    cambio = r.cambia;
    disegnaLampadina();
    if (r.cambia) { if (!viva(c, await R.pulsa(V.lampadina, { scala: 1.08 }))) return; }
    else R.scuoti(V.lampadina, { ampiezza: 3 });
    if (!viva(c, await R.viaggia(punto, kit.tracciato(tr.ritorno)))) return;
    punto.remove();
    disegnaMini();
    if (!viva(c, await R.anima(V.mini, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return;
    scriviBanda(r.testo, "ok");
    disegnaDestra();
  }
  async function segui() {
    s.visitate = 0;
    disegnaFermo();
    const c = corsa;
    const o = ordine(sc);
    const punto = s_("circle", { cx: 0, cy: 0, r: 9, fill: C("inchiostro"), stroke: C("carta"), "stroke-width": 2 });
    R.posiziona(punto, centro(o[0]));
    V.volanti.append(punto);
    for (let k = 1; k <= o.length; k++) {
      if (k > 1) {
        const a = centro(o[k - 2]), b = centro(o[k - 1]);
        if (!viva(c, await R.viaggia(punto, kit.tracciato([{ linea: [a, b] }])))) return;
      }
      s.visitate = k;
      accendiZona(o[k - 1], true);
      scriviBanda(testoTappa(sc, k), "neutro");
      if (!viva(c, await R.pulsa(V.zone[o[k - 1]].g, { scala: 1.03 }))) return;
      if (!viva(c, await R.attendi(P.ms_pausa))) return;
    }
    punto.remove();
    const e = esito(sc, statoEsito());
    scriviBanda(e.testo, e.classe);
    disegnaDestra();
  }
  function daCapo() {
    Object.assign(s, { mostrate: 0, visitate: 0, premuto: "", lampadina: false });
    cambio = true;
    disegnaFermo();
  }

  function applica(stato) {
    const ammessi = Object.keys(iniziale());
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...iniziale(), ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    for (const k of ["mostrate", "visitate"]) if (!(Number.isInteger(nuovo[k]) && nuovo[k] >= 0 && nuovo[k] <= sc.finestre.length)) throw new Error(`stato_animazione: ${k} = ${nuovo[k]}`);
    if (typeof nuovo.lampadina !== "boolean") throw new Error("stato_animazione: lampadina non booleana");
    if (!["", "accendi", "spegni"].includes(nuovo.premuto)) throw new Error(`stato_animazione: premuto «${nuovo.premuto}»`);
    Object.assign(s, nuovo);
    cambio = true;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { corsa += 1; R.annulla(); },
    _prova: { stato: s, regia: R, mostra, premiPulsante, segui, daCapo },
  };
}
