// Lezione interattiva "Chiavi e segreti" (PO0.8, modulo O0 «Il banco di lavoro»), con il kit delle animazioni
// (contesto.kit). A sinistra il tuo computer con tre posti per la chiave: dentro programma.py (un file del repo), nel
// file .env (accanto al progetto, mai spedito), come variabile d'ambiente (detta al programma quando parte). A destra
// GitHub. «git push» fa volare a destra i file del repo: se la chiave è in programma.py arriva anche lei e la riga «Chi
// legge la chiave» diventa rossa; il .env rimbalza e resta a sinistra. «Il programma parte» mostra che, nei due posti
// giusti, il programma trova comunque la chiave. Nomi, posti e testi vengono dallo scenario.

const COMPONENTE = "chiavi_segreti";
const PASSI = ["chiave", "env", "variabile"];
const POSTI = ["codice", "env", "variabile"];
const PX = { titolo: 16, nome: 15, testo: 14 };

const STILE = `
.lz-${COMPONENTE} .cs-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .cs-gruppo .btn { justify-content: center; width: 100%; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function valida(s) {
  if (s.posto !== "" && !POSTI.includes(s.posto)) throw new Error(`${COMPONENTE}: posto «${s.posto}»`);
  for (const k of ["spedito", "avviato"]) if (typeof s[k] !== "boolean") throw new Error(`${COMPONENTE}: ${k} non booleano`);
  return true;
}
/** Che cosa c'è su GitHub dopo il push: i file del repo; la chiave solo se scritta in programma.py. */
export function suGithub(s) {
  valida(s);
  if (!s.spedito) return { file: [], chiave: false };
  return { file: ["codice"], chiave: s.posto === "codice" };
}
/** Chi può leggere la chiave: «solo_tu» finché non è su GitHub dentro un file del repo, poi «tutti». */
export function lettori(s) { return suGithub(s).chiave ? "tutti" : "solo_tu"; }
/** Il programma trova la chiave se c'è in uno dei tre posti (il codice la contiene, .env e variabile la danno). */
export function trovaChiave(s) { valida(s); return s.posto !== ""; }
export function scegli(sc, s, posto) {
  if (!POSTI.includes(posto)) throw new Error(`${COMPONENTE}: posto «${posto}»`);
  return { posto, spedito: false, avviato: false, classe: "neutro", testo: sc.testi[`scelto_${posto}`] };
}
export function push(sc, s) {
  valida(s);
  const T = sc.testi;
  if (!s.posto) return { ...s, classe: "avviso", testo: T.push_senza };
  const n = { ...s, spedito: true };
  return { ...n, classe: s.posto === "codice" ? "male" : "ok", testo: T[`push_${s.posto}`] };
}
export function avvia(sc, s) {
  valida(s);
  const ok = trovaChiave(s);
  return { ...s, avviato: true, classe: ok ? "ok" : "male", testo: riempi(ok ? sc.testi.avvio_ok : sc.testi.avvio_senza, { nome: sc.nome_chiave }) };
}
export function esito(sc, ultimo) {
  if (!ultimo) return { classe: "neutro", testo: sc.testi.attesa };
  return { classe: ultimo.classe, testo: ultimo.testo };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    tuo: { x: 8, y: 8, w: 300, h: 292 },
    github: { x: 318, y: 8, w: 274, h: 292 },
    posto: { dy0: 44, h: 72, gap: 10, pad: 10 },
    stato: { x: 8, y: 308, w: 584, h: 68 },
    banda: { x: 8, y: 384, w: 584, h: 48 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function riquadroPosto(lato, posto) {
  const L = lato === "github" ? F.github : F.tuo;
  const i = POSTI.indexOf(posto);
  if (i < 0) throw new Error(`${COMPONENTE}: posto «${posto}»`);
  if (lato === "github" && posto !== "codice") throw new Error(`${COMPONENTE}: su GitHub arriva solo programma.py`);
  const P = F.posto;
  return { x: L.x + P.pad, y: L.y + P.dy0 + i * (P.h + P.gap), w: L.w - 2 * P.pad, h: P.h };
}
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo } }; }
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette, ST = F.stato;
  const out = [
    { id: "tuo", x: F.tuo.x + 10, y: F.tuo.y + 26, testo: E.tuo_computer, px: PX.titolo, grassetto: true, riquadro: box(F.tuo) },
    { id: "github", x: F.github.x + 10, y: F.github.y + 26, testo: E.github, px: PX.titolo, grassetto: true, riquadro: box(F.github) },
    { id: "programma", x: ST.x + 12, y: ST.y + 26, testo: `${E.programma}:`, px: PX.testo, grassetto: true, riquadro: box(ST) },
    { id: "lettori", x: ST.x + 12, y: ST.y + 52, testo: `${E.lettori}:`, px: PX.testo, grassetto: true, riquadro: box(ST) },
    { id: "non_spedito", x: F.github.x + F.github.w / 2, y: riquadroPosto("tuo", "env").y + 42, anchor: "middle", testo: E.non_spedito, px: PX.testo, riquadro: box(F.github) },
  ];
  for (const p of POSTI) {
    const r = riquadroPosto("tuo", p);
    out.push({ id: `posto_${p}`, x: r.x + 10, y: r.y + 22, testo: E[`posto_${p}`], px: PX.nome, grassetto: true, riquadro: box(r) });
    out.push({ id: `nota_${p}`, x: r.x + r.w - 10, y: r.y + 22, anchor: "end", testo: E[`nota_${p}`], px: PX.testo, riquadro: box(r) });
  }
  const g = riquadroPosto("github", "codice");
  out.push({ id: "gh_codice", x: g.x + 10, y: g.y + 22, testo: E.posto_codice, px: PX.nome, grassetto: true, riquadro: box(g) });
  return out.map((e) => ({ anchor: "start", ...e }));
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** La riga della chiave dentro un posto: «NOME=valore» per codice e .env, «NOME» per la variabile. */
export function rigaChiave(sc, posto) {
  if (!POSTI.includes(posto)) throw new Error(`${COMPONENTE}: posto «${posto}»`);
  return posto === "variabile" ? `${sc.nome_chiave}=…` : `${sc.nome_chiave}=${sc.valore_chiave}`;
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
  if (!sc.nome_chiave || !sc.valore_chiave) throw new Error(`${COMPONENTE}: mancano «nome_chiave» o «valore_chiave» nello scenario`);
  const etichette = geometriaEtichette(sc, kit);
  const scrivi = (id, extra = {}) => { const e = etichette.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };

  const iniziale = () => ({ passo: "chiave", posto: "", spedito: false, avviato: false });
  const s = iniziale();
  let ultimo = null;
  let corsa = 0;
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, az, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: az }, testo);
  const gruppi = {
    chiave: h("div", { class: "cs-gruppo" }, btn(E.in_codice, () => metti("codice")), btn(E.git_push, () => spedisci(), true), btn(E.da_capo, () => daCapo())),
    env: h("div", { class: "cs-gruppo" }, btn(E.in_env, () => metti("env")), btn(E.git_push, () => spedisci(), true), btn(E.avvia, () => parte()), btn(E.da_capo, () => daCapo())),
    variabile: h("div", { class: "cs-gruppo" }, btn(E.in_variabile, () => metti("variabile")), btn(E.git_push, () => spedisci(), true), btn(E.avvia, () => parte()), btn(E.in_codice, () => metti("codice")), btn(E.da_capo, () => daCapo())),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const rett = (r, ruolo, extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5, ...extra });
  const V = { posti: {} };
  const fondo = s_("g", {}, rett(F.tuo, "identita_1", { fill: C("fondo"), "stroke-width": 2 }), rett(F.github, "identita_2", { fill: C("fondo"), "stroke-width": 2 }),
    scrivi("tuo", { fill: C("identita_1", "testo") }), scrivi("github", { fill: C("identita_2", "testo") }));
  for (const p of POSTI) {
    const r = riquadroPosto("tuo", p);
    const sfondo = rett(r, p === "codice" ? "dato" : p === "env" ? "azione" : "ragiona", { fill: C("carta") });
    const g = s_("g", {}, sfondo, scrivi(`posto_${p}`, { fill: C("inchiostro") }), scrivi(`nota_${p}`, { fill: C("tenue") }));
    fondo.append(g);
    V.posti[p] = { g, sfondo };
  }
  V.ghCodice = s_("g", { opacity: 0 });
  V.ghFondo = rett(riquadroPosto("github", "codice"), "dato", { fill: C("carta") });
  V.ghChiave = s_("g", {});
  V.ghCodice.append(V.ghFondo, scrivi("gh_codice", { fill: C("inchiostro") }), V.ghChiave);
  V.nonSpedito = s_("g", { opacity: 0 }, scrivi("non_spedito", { fill: C("tenue") }));
  V.chiavi = s_("g", {});
  V.statoFondo = rett(F.stato, "linea", { fill: C("carta") });
  V.statoProg = tx({ x: F.stato.x + 200, y: F.stato.y + 26, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, "");
  V.statoLett = tx({ x: F.stato.x + 200, y: F.stato.y + 52, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, "");
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(fondo, V.ghCodice, V.nonSpedito, V.chiavi, V.statoFondo, scrivi("programma", { fill: C("tenue") }), scrivi("lettori", { fill: C("tenue") }), V.statoProg, V.statoLett, V.bandaFondo, V.bandaTesto, V.volanti);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // la chiave: un'icona (anello e gambo) più la riga NOME=valore
  function chiave(x, y, ruolo, testo) {
    return s_("g", {}, s_("circle", { cx: x + 8, cy: y - 5, r: 6, fill: "none", stroke: C(ruolo, "testo"), "stroke-width": 2.5 }),
      s_("path", { d: `M${x + 14},${y - 5} h14 v5 M${x + 22},${y - 5} v4`, fill: "none", stroke: C(ruolo, "testo"), "stroke-width": 2.5, "stroke-linecap": "round" }),
      tx({ x: x + 36, y, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo"), class: "ka-mono" }, testo));
  }
  function disegnaChiavi() {
    V.chiavi.replaceChildren();
    for (const p of POSTI) V.posti[p].sfondo.style.setProperty("stroke-width", s.posto === p ? "3" : "1.5");
    if (s.posto) { const r = riquadroPosto("tuo", s.posto); V.chiavi.append(chiave(r.x + 12, r.y + 54, s.posto === "codice" ? "avviso" : "ok", rigaChiave(sc, s.posto))); }
    const gh = suGithub(s);
    V.ghCodice.setAttribute("opacity", gh.file.length ? "1" : "0");
    V.ghChiave.replaceChildren();
    V.ghFondo.style.setProperty("stroke", gh.chiave ? C("errore") : C("dato"));
    V.ghFondo.style.setProperty("fill", gh.chiave ? C("errore", "chiaro") : C("carta"));
    if (gh.chiave) { const r = riquadroPosto("github", "codice"); V.ghChiave.append(chiave(r.x + 12, r.y + 54, "errore", rigaChiave(sc, "codice"))); }
    V.nonSpedito.setAttribute("opacity", s.spedito && s.posto === "env" ? "1" : "0");
  }
  function disegnaStato() {
    V.statoProg.textContent = !s.avviato ? E.in_attesa : trovaChiave(s) ? E.funziona : E.errore;
    V.statoProg.style.setProperty("fill", !s.avviato ? C("tenue") : trovaChiave(s) ? C("ok", "testo") : C("errore", "testo"));
    const l = lettori(s);
    V.statoLett.textContent = l === "tutti" ? E.tutti : E.solo_tu;
    V.statoLett.style.setProperty("fill", l === "tutti" ? C("errore", "testo") : C("ok", "testo"));
  }
  function scriviBanda(e) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", male: "errore", avviso: "avviso", neutro: "tenue" }[e.classe];
    V.bandaFondo.style.setProperty("stroke", e.classe === "neutro" ? C("linea") : C(ruolo));
    const Lb = limiti().banda;
    const rr = kit.aCapoPx(e.testo, Lb.px, Lb.max, { grassetto: true }).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (rr.length === 1 ? 29 : 20), "font-size": Lb.px, "font-weight": 700, fill: C(ruolo, "testo") }, rr));
  }
  function disegnaDestra() {
    const e = esito(sc, ultimo);
    destra.replaceChildren(h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)),
      h("h4", {}, E.lettori), h("p", {}, lettori(s) === "tutti" ? E.tutti : E.solo_tu));
  }
  function disegnaFermo() {
    nuovaCorsa();
    V.volanti.replaceChildren();
    disegnaChiavi();
    disegnaStato();
    scriviBanda(esito(sc, ultimo));
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  async function metti(posto) {
    const r = scegli(sc, s, posto);
    Object.assign(s, { posto: r.posto, spedito: r.spedito, avviato: r.avviato });
    ultimo = r;
    disegnaFermo();
    const c = corsa;
    if (!viva(c, await R.pulsa(V.posti[posto].g, { scala: 1.03 }))) return;
    if (!viva(c, await R.anima(V.chiavi, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return;
  }
  async function spedisci() {
    const r = push(sc, s);
    disegnaFermo();
    const c = corsa;
    if (!s.posto) { R.scuoti(V.bandaTesto, { ampiezza: 4 }); ultimo = r; scriviBanda(esito(sc, ultimo)); disegnaDestra(); return; }
    // programma.py vola sempre a GitHub; il .env, se c'è la chiave, prova e rimbalza
    const da = riquadroPosto("tuo", "codice"), a = riquadroPosto("github", "codice");
    const foglio = s_("g", {}, s_("rect", { x: -60, y: -14, width: 120, height: 28, rx: 6, fill: C(s.posto === "codice" ? "errore" : "dato", "chiaro"), stroke: C(s.posto === "codice" ? "errore" : "dato"), "stroke-width": 1.5 }),
      tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, E.posto_codice));
    const p0 = { x: da.x + da.w - 70, y: da.y + 36 }, p1 = { x: a.x + 80, y: a.y + 36 };
    R.posiziona(foglio, p0);
    V.volanti.append(foglio);
    const viaggi = [R.viaggia(foglio, kit.tracciato([{ cubica: [p0, { x: p0.x + 60, y: p0.y - 40 }, { x: p1.x - 60, y: p1.y - 40 }, p1] }]))];
    let env = null;
    if (s.posto === "env") {
      const de = riquadroPosto("tuo", "env");
      env = s_("g", {}, s_("rect", { x: -40, y: -14, width: 80, height: 28, rx: 6, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 1.5 }),
        tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, E.posto_env));
      const q0 = { x: de.x + de.w - 50, y: de.y + 36 }, q1 = { x: F.github.x + 60, y: de.y + 36 };
      R.posiziona(env, q0);
      V.volanti.append(env);
      viaggi.push(R.rimbalza(env, kit.tracciato([{ linea: [q0, q1] }]), { fino: 0.6, suUrto: () => R.scuoti(V.posti.env.g, { ampiezza: 3 }) }));
    }
    const esiti = await Promise.all(viaggi);
    if (!viva(c, esiti.every((x) => x !== false))) return;
    foglio.remove();
    if (env) env.remove();
    Object.assign(s, { spedito: true });
    ultimo = r;
    disegnaChiavi();
    disegnaStato();
    if (!viva(c, await R.pulsa(V.ghCodice, { scala: 1.03 }))) return;
    if (s.posto === "codice") R.scuoti(V.statoLett, { ampiezza: 4 });
    scriviBanda(esito(sc, ultimo));
    disegnaDestra();
  }
  async function parte() {
    const r = avvia(sc, s);
    disegnaFermo();
    const c = corsa;
    Object.assign(s, { avviato: true });
    ultimo = r;
    disegnaStato();
    if (!viva(c, await R.pulsa(V.statoProg, { scala: 1.08 }))) return;
    scriviBanda(esito(sc, ultimo));
    disegnaDestra();
  }
  function daCapo() { Object.assign(s, { posto: "", spedito: false, avviato: false }); ultimo = null; disegnaFermo(); }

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
    _prova: { stato: s, regia: R, metti, spedisci, parte, daCapo },
  };
}
