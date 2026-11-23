// Lezione interattiva "Il Codespace passo per passo" (PO0.7, modulo O0 «Il banco di lavoro»), con il kit delle
// animazioni (contesto.kit). Un browser in miniatura con la barra dell'indirizzo: la pagina del repo con il pulsante
// «Code», il menu con la linguetta «Codespaces», il pulsante «Create codespace», la preparazione (il Codespace legge la
// configurazione del repo), il Codespace aperto con il suo indirizzo e il pannello del terminale, l'elenco dei
// Codespace con «Stop codespace». Sotto, il contatore delle ore: sale di mezz'ora a ogni «Passano 30 minuti» solo se il
// Codespace è acceso, anche a browser chiuso. Nomi dei pulsanti (quelli veri di GitHub), indirizzi e testi vengono
// dallo scenario.

const COMPONENTE = "codespace_passi";
const PASSI = ["apri", "pronto", "ferma"];
const SCHERMATE = ["repo", "menu", "tab", "prepara", "editor", "chiusa", "lista"];
const AZIONI = ["code", "codespaces", "create", "terminale", "chiudi", "passano", "stop"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 22 };

const STILE = `
.lz-${COMPONENTE} .cp-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .cp-gruppo .btn { justify-content: center; width: 100%; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Ore consumate scritte con il separatore decimale della lingua (mezz'ore → «1,5»). */
export function ore(sc, mezzore) {
  if (!Number.isInteger(mezzore) || mezzore < 0) throw new Error(`${COMPONENTE}: mezzore ${mezzore}`);
  if (typeof sc.separatore_decimale !== "string" || !sc.separatore_decimale) throw new Error(`${COMPONENTE}: manca «scenario.separatore_decimale»`);
  return `${Math.floor(mezzore / 2)}${mezzore % 2 ? `${sc.separatore_decimale}5` : ""}`;
}
export function indirizzoDi(sc, schermata) {
  if (!SCHERMATE.includes(schermata)) throw new Error(`${COMPONENTE}: schermata «${schermata}»`);
  const I = sc.indirizzi;
  const v = { repo: I.repo, menu: I.repo, tab: I.repo, prepara: I.codespace, editor: I.codespace, chiusa: "", lista: I.lista }[schermata];
  if (v === undefined || (schermata !== "chiusa" && !v)) throw new Error(`${COMPONENTE}: manca l'indirizzo della schermata «${schermata}»`);
  return v;
}
export function valida(s) {
  if (!SCHERMATE.includes(s.schermata)) throw new Error(`${COMPONENTE}: schermata «${s.schermata}»`);
  for (const k of ["terminale", "acceso"]) if (typeof s[k] !== "boolean") throw new Error(`${COMPONENTE}: ${k} non booleano`);
  if (!Number.isInteger(s.mezzore) || s.mezzore < 0) throw new Error(`${COMPONENTE}: mezzore ${s.mezzore}`);
  if (s.terminale && s.schermata !== "editor") throw new Error(`${COMPONENTE}: il terminale si vede solo nel Codespace aperto`);
  if (["prepara", "editor"].includes(s.schermata) && !s.acceso) throw new Error(`${COMPONENTE}: un Codespace aperto è acceso`);
  return true;
}
/** Effetto di un pulsante: nuovo stato, frase e classe dell'esito. «create» porta direttamente al Codespace pronto. */
export function azione(sc, s, a) {
  valida(s);
  if (!AZIONI.includes(a)) throw new Error(`${COMPONENTE}: azione sconosciuta «${a}»`);
  const T = sc.testi;
  const n = { schermata: s.schermata, terminale: s.terminale, acceso: s.acceso, mezzore: s.mezzore };
  const no = () => ({ ...n, classe: "avviso", testo: T.fuori_ordine, cambia: false });
  if (a === "code") return s.schermata === "repo" ? { ...n, schermata: "menu", classe: "ok", testo: T.menu, cambia: true } : no();
  if (a === "codespaces") return s.schermata === "menu" ? { ...n, schermata: "tab", classe: "ok", testo: T.tab, cambia: true } : no();
  if (a === "create") return s.schermata === "tab" ? { ...n, schermata: "editor", acceso: true, terminale: false, classe: "ok", testo: T.creato, cambia: true } : no();
  if (a === "terminale") return s.schermata === "editor" ? { ...n, terminale: true, classe: "ok", testo: T.terminale, cambia: !s.terminale } : no();
  if (a === "chiudi") return s.schermata === "chiusa" ? no() : { ...n, schermata: "chiusa", terminale: false, classe: s.acceso ? "avviso" : "ok", testo: T.chiuso, cambia: true };
  if (a === "passano") {
    const m = s.acceso ? s.mezzore + 1 : s.mezzore;
    return { ...n, mezzore: m, classe: s.acceso ? "avviso" : "ok", testo: riempi(s.acceso ? T.passano_acceso : T.passano_fermo, { ore: ore(sc, m) }), cambia: s.acceso };
  }
  // stop
  if (!s.acceso) return { ...n, schermata: "lista", terminale: false, classe: "ok", testo: T.gia_fermo, cambia: false };
  return { ...n, schermata: "lista", terminale: false, acceso: false, classe: "ok", testo: T.fermato, cambia: true };
}
export function esito(sc, ultimo) {
  if (!ultimo) return { classe: "neutro", testo: sc.testi.attesa };
  return { classe: ultimo.classe, testo: ultimo.testo };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    browser: { x: 8, y: 8, w: 584, h: 292 },
    barra: { h: 38, x_ind: 70, r: 6 },
    pagina: { pad: 14 },
    pulsante_code: { x: 470, y: 60, w: 104, h: 30 },
    menu: { x: 302, y: 98, w: 272, h: 132 },
    lingue: { y: 108, h: 30 },
    pulsante_create: { x: 318, y: 176, w: 240, h: 36 },
    terminale: { y: 210, h: 82 },
    lista: { x: 24, y: 96, w: 552, h: 46 },
    contatore: { x: 8, y: 310, w: 584, h: 64 },
    banda: { x: 8, y: 384, w: 584, h: 48 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, indirizzo: { max: F.browser.w - F.barra.x_ind - 16 } }; }
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
/** Etichette di ogni schermata (per le prove di geometria): {id, schermate in cui compare, ...}. */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette, B = F.browser, P = F.pagina, M = F.menu, LG = F.lingue, CR = F.pulsante_create, PC = F.pulsante_code, LI = F.lista, CT = F.contatore;
  const meta = (M.w - 16) / 2;
  return [
    { id: "file_repo", in: ["repo", "menu", "tab"], x: B.x + P.pad, y: B.y + F.barra.h + 30, testo: E.file_repo, px: PX.nome, grassetto: true, riquadro: box({ x: B.x, y: B.y + F.barra.h, w: PC.x - B.x - 8, h: 60 }) },
    { id: "code", in: ["repo", "menu", "tab"], x: PC.x + PC.w / 2, y: PC.y + 20, anchor: "middle", testo: E.code, px: PX.testo, grassetto: true, riquadro: box(PC) },
    { id: "local", in: ["menu", "tab"], x: M.x + 8 + meta / 2, y: LG.y + 20, anchor: "middle", testo: E.local, px: PX.testo, grassetto: true, riquadro: box({ x: M.x + 8, y: LG.y, w: meta, h: LG.h }) },
    { id: "codespaces", in: ["menu", "tab"], x: M.x + 8 + meta * 1.5, y: LG.y + 20, anchor: "middle", testo: E.codespaces, px: PX.testo, grassetto: true, riquadro: box({ x: M.x + 8 + meta, y: LG.y, w: meta, h: LG.h }) },
    { id: "create", in: ["tab"], x: CR.x + CR.w / 2, y: CR.y + 23, anchor: "middle", testo: E.create, px: PX.testo, grassetto: true, riquadro: box(CR) },
    { id: "prepara", in: ["prepara"], x: B.x + B.w / 2, y: B.y + 140, anchor: "middle", testo: E.prepara, px: PX.titolo, grassetto: true, riquadro: box(B) },
    { id: "legge_config", in: ["prepara"], x: B.x + B.w / 2, y: B.y + 200, anchor: "middle", testo: E.legge_config, px: PX.testo, riquadro: box(B) },
    { id: "pannello_terminale", in: ["editor"], x: B.x + P.pad, y: F.terminale.y + 22, testo: E.pannello_terminale, px: PX.testo, grassetto: true, riquadro: box({ x: B.x, y: F.terminale.y, w: B.w, h: F.terminale.h }) },
    { id: "chiuso", in: ["chiusa"], x: B.x + B.w / 2, y: B.y + 160, anchor: "middle", testo: E.chiuso, px: PX.titolo, grassetto: true, riquadro: box(B) },
    { id: "elenco", in: ["lista"], x: B.x + P.pad, y: B.y + F.barra.h + 30, testo: E.elenco, px: PX.titolo, grassetto: true, riquadro: box(B) },
    { id: "riga_lista", in: ["lista"], x: LI.x + 12, y: LI.y + 28, testo: sc.indirizzi.codespace.replace(/^https:\/\//, "").split(".")[0], px: PX.testo, grassetto: true, riquadro: box(LI) },
    { id: "stop", in: ["lista"], x: LI.x + LI.w - 12, y: LI.y + 28, anchor: "end", testo: E.stop, px: PX.testo, grassetto: true, riquadro: box(LI) },
    { id: "contatore", in: SCHERMATE, x: CT.x + 14, y: CT.y + 38, testo: E.contatore, px: PX.testo, grassetto: true, riquadro: box(CT) },
  ].map((e) => ({ anchor: "start", ...e }));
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
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  ore(sc, 0);
  const etichette = geometriaEtichette(sc, kit);
  const scrivi = (id, extra = {}) => { const e = etichette.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };

  const iniziale = () => ({ passo: "apri", schermata: "repo", terminale: false, acceso: false, mezzore: 0 });
  const s = iniziale();
  let ultimo = null;
  let corsa = 0;
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, az, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: az }, testo);
  const gruppi = {
    apri: h("div", { class: "cp-gruppo" }, btn(E.code, () => premi("code"), true), btn(E.codespaces, () => premi("codespaces")), btn(E.create, () => premi("create")), btn(E.da_capo, () => daCapo())),
    pronto: h("div", { class: "cp-gruppo" }, btn(E.terminale, () => premi("terminale"), true)),
    ferma: h("div", { class: "cp-gruppo" }, btn(E.chiudi, () => premi("chiudi")), btn(E.passano, () => premi("passano"), true), btn(E.stop, () => premi("stop"))),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const B = F.browser, BA = F.barra, CT = F.contatore;
  const V = {};
  V.cornice = s_("g", {}, s_("rect", { x: B.x, y: B.y, width: B.w, height: B.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }),
    s_("rect", { x: B.x, y: B.y, width: B.w, height: BA.h, rx: 12, fill: C("linea", "chiaro") }),
    ...[0, 1, 2].map((i) => s_("circle", { cx: B.x + 18 + i * 16, cy: B.y + BA.h / 2, r: BA.r, fill: C(["errore", "azione", "ok"][i]) })),
    s_("rect", { x: B.x + BA.x_ind - 8, y: B.y + 7, width: B.w - BA.x_ind, height: BA.h - 14, rx: 8, fill: C("carta"), stroke: C("linea") }));
  V.indirizzo = tx({ x: B.x + BA.x_ind, y: B.y + BA.h / 2 + 5, "font-size": PX.testo, "font-weight": 600, fill: C("tenue"), class: "ka-mono" }, "");
  V.pagina = s_("g", {});
  V.contFondo = s_("rect", { x: CT.x, y: CT.y, width: CT.w, height: CT.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.contValore = tx({ x: CT.x + 260, y: CT.y + 41, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
  V.luce = s_("circle", { cx: CT.x + CT.w - 120, cy: CT.y + CT.h / 2, r: 10, fill: C("neutro") });
  V.stato = tx({ x: CT.x + CT.w - 102, y: CT.y + 37, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, "");
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  cam.append(V.cornice, V.indirizzo, V.pagina, V.contFondo, scrivi("contatore", { fill: C("tenue") }), V.contValore, V.luce, V.stato, V.bandaFondo, V.bandaTesto);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  const rett = (r, ruolo, extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5, ...extra });
  const V2 = {};
  function disegnaPagina() {
    V.pagina.replaceChildren();
    const P = F.pagina, sch = s.schermata;
    V.indirizzo.textContent = indirizzoDi(sc, sch);
    const qui = (id) => etichette.find((e) => e.id === id).in.includes(sch);
    if (qui("file_repo")) {
      V.pagina.append(scrivi("file_repo", { fill: C("tenue") }));
      sc.file_repo.forEach((f, i) => V.pagina.append(tx({ x: B.x + P.pad + 8, y: B.y + BA.h + 62 + i * 26, "font-size": PX.testo, fill: C("inchiostro"), class: "ka-mono" }, f)));
      V2.code = s_("g", {}, rett(F.pulsante_code, "ok", { fill: C("ok", "testo") }), scrivi("code", { fill: C("carta") }));
      V.pagina.append(V2.code);
    }
    if (qui("local")) {
      const M = F.menu, LG = F.lingue, meta = (M.w - 16) / 2;
      V2.menu = s_("g", {}, rett(M, "linea", { fill: C("carta"), stroke: C("tenue") }),
        rett({ x: M.x + 8, y: LG.y, w: meta, h: LG.h }, sch === "tab" ? "neutro" : "dato", { fill: sch === "tab" ? C("carta") : C("dato", "chiaro") }),
        rett({ x: M.x + 8 + meta, y: LG.y, w: meta, h: LG.h }, sch === "tab" ? "dato" : "neutro", { fill: sch === "tab" ? C("dato", "chiaro") : C("carta") }),
        scrivi("local", { fill: C("tenue") }), scrivi("codespaces", { fill: C(sch === "tab" ? "dato" : "tenue", "testo") }));
      V.pagina.append(V2.menu);
    }
    if (qui("create")) { V2.create = s_("g", {}, rett(F.pulsante_create, "ok", { fill: C("ok", "testo") }), scrivi("create", { fill: C("carta") })); V.pagina.append(V2.create); }
    if (qui("prepara")) {
      V2.barra = s_("rect", { x: B.x + 120, y: B.y + 160, width: 0, height: 12, rx: 6, fill: C("ok") });
      V.pagina.append(scrivi("prepara", { fill: C("inchiostro") }), s_("rect", { x: B.x + 120, y: B.y + 160, width: B.w - 240, height: 12, rx: 6, fill: C("linea") }), V2.barra, scrivi("legge_config", { fill: C("tenue") }));
    }
    if (sch === "editor") {
      V.pagina.append(s_("rect", { x: B.x + 2, y: B.y + BA.h + 2, width: 150, height: B.h - BA.h - 4, fill: C("linea", "chiaro") }));
      sc.file_repo.forEach((f, i) => V.pagina.append(tx({ x: B.x + 14, y: B.y + BA.h + 30 + i * 24, "font-size": PX.testo, fill: C("inchiostro"), class: "ka-mono" }, f)));
      if (s.terminale) {
        const TT = F.terminale;
        V2.terminale = s_("g", {}, s_("rect", { x: B.x + 2, y: TT.y, width: B.w - 4, height: TT.h, fill: C("inchiostro") }), scrivi("pannello_terminale", { fill: C("linea") }),
          tx({ x: B.x + P.pad, y: TT.y + 52, "font-size": PX.testo, "font-weight": 600, fill: C("ok", "chiaro"), class: "ka-mono", "xml:space": "preserve" }, sc.prompt));
        V.pagina.append(V2.terminale);
      }
    }
    if (qui("chiuso")) V.pagina.append(s_("rect", { x: B.x + 2, y: B.y + BA.h, width: B.w - 4, height: B.h - BA.h - 2, fill: C("neutro", "chiaro") }), scrivi("chiuso", { fill: C("tenue") }));
    if (qui("elenco")) {
      V2.lista = s_("g", {}, rett(F.lista, s.acceso ? "ok" : "neutro"), scrivi("riga_lista", { fill: C("inchiostro") }), scrivi("stop", { fill: C(s.acceso ? "errore" : "tenue", "testo") }));
      V.pagina.append(scrivi("elenco", { fill: C("inchiostro") }), V2.lista);
    }
  }
  function disegnaContatore() {
    V.contValore.textContent = ore(sc, s.mezzore);
    V.luce.style.setProperty("fill", s.acceso ? C("ok") : C("neutro"));
    V.stato.textContent = s.acceso ? E.acceso : E.fermo;
  }
  function scriviBanda(e) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", neutro: "tenue" }[e.classe];
    V.bandaFondo.style.setProperty("stroke", e.classe === "neutro" ? C("linea") : C(ruolo));
    const Lb = limiti().banda;
    const rr = kit.aCapoPx(e.testo, Lb.px, Lb.max, { grassetto: true }).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (rr.length === 1 ? 29 : 20), "font-size": Lb.px, "font-weight": 700, fill: C(ruolo, "testo") }, rr));
  }
  function disegnaDestra() {
    const e = esito(sc, ultimo);
    destra.replaceChildren(h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)),
      h("h4", {}, E.contatore), h("p", {}, `${ore(sc, s.mezzore)} · ${s.acceso ? E.acceso : E.fermo}`));
  }
  function disegnaFermo() {
    nuovaCorsa();
    disegnaPagina();
    disegnaContatore();
    scriviBanda(esito(sc, ultimo));
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  async function premi(a) {
    const r = azione(sc, s, a);
    disegnaFermo();
    const c = corsa;
    const bersaglio = { code: V2.code, codespaces: V2.menu, create: V2.create, stop: V2.lista }[a];
    if (r.cambia && bersaglio && bersaglio.isConnected) { if (!viva(c, await R.pulsa(bersaglio, { scala: 1.05 }))) return; }
    if (!r.cambia && a !== "passano" && a !== "stop") R.scuoti(V.pagina, { ampiezza: 4 });
    if (a === "create" && r.cambia) {
      // la preparazione: la barra si riempie mentre il Codespace legge la configurazione del repo
      Object.assign(s, { schermata: "prepara", acceso: true });
      disegnaPagina();
      disegnaContatore();
      if (!viva(c, await R.anima(V2.barra, [{ width: "0px" }, { width: `${B.w - 240}px` }], { durata: D.lunga * 1.5 }))) return;
    }
    Object.assign(s, { schermata: r.schermata, terminale: r.terminale, acceso: r.acceso, mezzore: r.mezzore });
    ultimo = r;
    disegnaPagina();
    disegnaContatore();
    if (!viva(c, await R.anima(V.pagina, [{ opacity: 0.3 }, { opacity: 1 }], { durata: D.media }))) return;
    if (a === "passano" && r.cambia) { if (!viva(c, await R.pulsa(V.contValore, { scala: 1.2 }))) return; }
    scriviBanda(esito(sc, ultimo));
    disegnaDestra();
  }
  function daCapo() { Object.assign(s, { schermata: "repo", terminale: false, acceso: false, mezzore: 0 }); ultimo = null; disegnaFermo(); }

  function applica(stato) {
    const ammessi = Object.keys(iniziale());
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...iniziale(), ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    valida(nuovo);
    Object.assign(s, nuovo);
    ultimo = null;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { corsa += 1; R.annulla(); },
    _prova: { stato: s, regia: R, premi, daCapo },
  };
}
