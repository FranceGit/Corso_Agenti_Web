// Lezione interattiva "GitHub e repo" (PO0.6, modulo O0 «Il banco di lavoro»), con il kit delle animazioni
// (contesto.kit). Richiesta del proprietario: una scena con due lati, «il tuo computer» e «GitHub», in cui i file si
// spostano a ogni comando. A sinistra tre zone: i file della cartella (con il segno «cambiato»), i file pronti per il
// commit, l'elenco dei commit sul tuo computer; a destra i file e i commit del repo su GitHub. «Modifica note.txt»
// cambia il file solo a sinistra; «git add» lo sposta fra i pronti; «git commit» lo trasforma in un commit (sempre a
// sinistra); «git push» fa volare i commit mancanti a destra (o rimbalza se GitHub ha un commit che tu non hai);
// «Il collega fa un commit» ne fa comparire uno solo a destra; «git pull» lo porta a sinistra. Commit, file e testi
// vengono dallo scenario.

const COMPONENTE = "due_lati_git";
const PASSI = ["repo", "add_commit", "push_pull"];
const PX = { titolo: 16, nome: 14, testo: 14 };

const STILE = `
.lz-${COMPONENTE} .dg-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .dg-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .dg-righe { display: grid; gap: 3px; margin: 4px 0 8px; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function commitDi(sc, id) {
  const c = (sc.commit || []).find((x) => x.id === id);
  if (!c) throw new Error(`${COMPONENTE}: commit sconosciuto «${id}»`);
  return c;
}
/** I file di un lato: si applicano i commit in ordine; il numero dice quale stesura del file c'è. */
export function fileDi(sc, commits) {
  const out = {};
  for (const id of commits) Object.assign(out, commitDi(sc, id).file);
  return out;
}
export function valida(sc, s) {
  for (const k of ["lavoro", "pronti"]) if (typeof s[k] !== "boolean") throw new Error(`${COMPONENTE}: ${k} non booleano`);
  if (s.lavoro && s.pronti) throw new Error(`${COMPONENTE}: lo stesso file non può essere insieme cambiato e pronto`);
  for (const k of ["locali", "remoti"]) {
    if (!Array.isArray(s[k]) || !s[k].length || s[k][0] !== sc.commit[0].id) throw new Error(`${COMPONENTE}: ${k} deve cominciare dal commit comune «${sc.commit[0].id}»`);
    if (new Set(s[k]).size !== s[k].length) throw new Error(`${COMPONENTE}: commit ripetuti in ${k}`);
    s[k].forEach((id) => commitDi(sc, id));
  }
  return true;
}
const manca = (da, a) => da.filter((id) => !a.includes(id));
/** Effetto di un comando: nuovo stato, frase e che cosa si muove (per l'animazione). */
export function applicaComando(sc, s, cmd) {
  valida(sc, s);
  const T = sc.testi;
  const n = { lavoro: s.lavoro, pronti: s.pronti, locali: [...s.locali], remoti: [...s.remoti] };
  if (cmd === "modifica") {
    if (s.lavoro) return { ...n, esito: "avviso", testo: T.gia_modificato, muove: [] };
    return { ...n, lavoro: true, pronti: false, esito: "ok", testo: T.modificato, muove: ["file"] };
  }
  if (cmd === "add") {
    if (!s.lavoro) return { ...n, esito: "avviso", testo: T.add_vuoto, muove: [] };
    return { ...n, lavoro: false, pronti: true, esito: "ok", testo: T.add_ok, muove: ["pronti"] };
  }
  if (cmd === "commit") {
    if (!s.pronti) return { ...n, esito: "avviso", testo: T.commit_vuoto, muove: [] };
    const nuovo = sc.commit_tuoi.find((id) => !s.locali.includes(id));
    if (!nuovo) return { ...n, esito: "avviso", testo: T.commit_pieno, muove: [] };
    return { ...n, pronti: false, locali: [...s.locali, nuovo], esito: "ok", testo: riempi(T.commit_ok, { messaggio: commitDi(sc, nuovo).messaggio }), muove: [nuovo] };
  }
  if (cmd === "push") {
    if (manca(s.remoti, s.locali).length) return { ...n, esito: "male", testo: T.push_rifiutato, muove: [], rifiutato: true };
    const nuovi = manca(s.locali, s.remoti);
    if (!nuovi.length) return { ...n, esito: "avviso", testo: T.push_niente, muove: [] };
    return { ...n, remoti: [...s.remoti, ...nuovi], esito: "ok", testo: riempi(T.push_ok, { n: nuovi.length }), muove: nuovi, verso: "github" };
  }
  if (cmd === "collega") {
    if (s.remoti.includes(sc.commit_collega)) return { ...n, esito: "avviso", testo: T.collega_gia, muove: [] };
    return { ...n, remoti: [...s.remoti, sc.commit_collega], esito: "ok", testo: riempi(T.collega_ok, { messaggio: commitDi(sc, sc.commit_collega).messaggio }), muove: [sc.commit_collega] };
  }
  if (cmd === "pull") {
    const nuovi = manca(s.remoti, s.locali);
    if (!nuovi.length) return { ...n, esito: "avviso", testo: T.pull_niente, muove: [] };
    return { ...n, locali: [...s.locali, ...nuovi], esito: "ok", testo: riempi(T.pull_ok, { n: nuovi.length }), muove: nuovi, verso: "computer" };
  }
  throw new Error(`${COMPONENTE}: comando sconosciuto «${cmd}»`);
}
export function esito(sc, ultimo) {
  if (!ultimo) return { classe: "neutro", testo: sc.testi.attesa };
  return { classe: ultimo.esito, testo: ultimo.testo };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    tuo: { x: 8, y: 8, w: 300, h: 366 },
    github: { x: 318, y: 8, w: 274, h: 366 },
    zona_file: { dy: 40, h: 96 },
    zona_pronti: { dy: 146, h: 64 },
    zona_commit: { dy: 220, h: 138 },
    pad: 10, riga: 26, chip_h: 22,
    banda: { x: 8, y: 384, w: 584, h: 48 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function lato(id) { if (id !== "tuo" && id !== "github") throw new Error(`${COMPONENTE}: lato «${id}»`); return F[id]; }
/** Riquadro di una zona: sul tuo computer file/pronti/commit, su GitHub solo file e commit (stesse quote). */
export function zona(idLato, idZona) {
  if (idLato === "github" && idZona === "zona_pronti") throw new Error(`${COMPONENTE}: GitHub non ha la zona dei pronti`);
  const L = lato(idLato), Z = F[idZona];
  if (!Z) throw new Error(`${COMPONENTE}: zona «${idZona}»`);
  return { x: L.x + F.pad, y: L.y + Z.dy, w: L.w - 2 * F.pad, h: Z.h };
}
/** Riga k (da 0) dentro una zona: sotto il titolo della zona. */
export function rigaIn(idLato, idZona, k) {
  const z = zona(idLato, idZona);
  return { x: z.x + 8, y: z.y + 26 + k * F.riga, w: z.w - 16, h: F.chip_h };
}
/**
 * Testo visibile di un commit: solo il suo messaggio. L'id (A, B, C, D) resta interno: mostrato, faceva vedere allo
 * studente «A, B, D» senza la C del collega (segnalazione A2 di France, 23/11/2026).
 */
export function testoCommit(sc, id) { return commitDi(sc, id).messaggio; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo } }; }
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [
    { id: "tuo", x: F.tuo.x + F.pad, y: F.tuo.y + 26, testo: E.tuo_computer, px: PX.titolo, grassetto: true, riquadro: F.tuo },
    { id: "github", x: F.github.x + F.pad, y: F.github.y + 26, testo: E.github, px: PX.titolo, grassetto: true, riquadro: F.github },
  ];
  for (const [l, zs] of [["tuo", ["zona_file", "zona_pronti", "zona_commit"]], ["github", ["zona_file", "zona_commit"]]]) {
    for (const z of zs) { const r = zona(l, z); out.push({ id: `${l}_${z}`, x: r.x + 8, y: r.y + 17, testo: E[z], px: PX.testo, grassetto: true, riquadro: r }); }
  }
  return out.map((e) => ({ anchor: "start", ...e, riquadro: { x0: e.riquadro.x, x1: e.riquadro.x + e.riquadro.w, y0: e.riquadro.y, y1: e.riquadro.y + e.riquadro.h } }));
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
  commitDi(sc, sc.commit_collega);
  sc.commit_tuoi.forEach((id) => commitDi(sc, id));
  const etichette = geometriaEtichette(sc, kit);
  const scrivi = (id, extra = {}) => { const e = etichette.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };

  const iniziale = () => ({ passo: "repo", lavoro: false, pronti: false, locali: [sc.commit[0].id], remoti: [sc.commit[0].id] });
  const s = iniziale();
  let ultimo = null;
  let corsa = 0;
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const b = {
    modifica: () => btn(E.modifica, () => comando("modifica")),
    add: (p) => btn(E.git_add, () => comando("add"), p),
    commit: () => btn(E.git_commit, () => comando("commit")),
    push: (p) => btn(E.git_push, () => comando("push"), p),
    collega: () => btn(E.collega, () => comando("collega")),
    pull: () => btn(E.git_pull, () => comando("pull")),
    da_capo: () => btn(E.da_capo, () => daCapo()),
  };
  const gruppi = {
    repo: h("div", { class: "dg-gruppo" }, btn(E.modifica, () => comando("modifica"), true), b.da_capo()),
    add_commit: h("div", { class: "dg-gruppo" }, b.add(true), b.commit(), b.modifica(), b.da_capo()),
    push_pull: h("div", { class: "dg-gruppo" }, b.push(true), b.collega(), b.pull(), b.modifica(), b.add(false), b.commit(), b.da_capo()),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const rett = (r, ruolo, extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5, ...extra });
  const V = { zone: {} };
  const fondo = s_("g", {}, rett(F.tuo, "identita_1", { fill: C("fondo"), "stroke-width": 2 }), rett(F.github, "identita_2", { fill: C("fondo"), "stroke-width": 2 }),
    scrivi("tuo", { fill: C("identita_1", "testo") }), scrivi("github", { fill: C("identita_2", "testo") }));
  for (const [l, zs, ruolo] of [["tuo", ["zona_file", "zona_pronti", "zona_commit"], "identita_1"], ["github", ["zona_file", "zona_commit"], "identita_2"]]) {
    for (const z of zs) { const r = zona(l, z); const g = s_("g", {}, rett(r, ruolo, { fill: C("carta") }), scrivi(`${l}_${z}`, { fill: C("tenue") })); fondo.append(g); V.zone[`${l}_${z}`] = g; }
  }
  V.contenuto = s_("g", {});
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(fondo, V.contenuto, V.bandaFondo, V.bandaTesto, V.volanti);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // gettone di un file o di un commit dentro una riga
  function gettone(r, testo, ruolo, segno) {
    const g = s_("g", {}, s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 6, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.2 }),
      tx({ x: r.x + 8, y: r.y + 16, "font-size": PX.nome, "font-weight": 700, fill: C(ruolo, "testo") }, testo));
    if (segno) g.append(tx({ x: r.x + r.w - 8, y: r.y + 16, "text-anchor": "end", "font-size": PX.nome, "font-weight": 800, fill: C("avviso", "testo") }, segno));
    return g;
  }
  const nodi = {};
  function disegnaContenuto() {
    V.contenuto.replaceChildren();
    for (const k of Object.keys(nodi)) delete nodi[k];
    for (const [l, commits] of [["tuo", s.locali], ["github", s.remoti]]) {
      const files = fileDi(sc, commits);
      Object.entries(files).forEach(([nome, rev], k) => {
        const cambiato = l === "tuo" && nome === sc.file_modificato && s.lavoro;
        const g = gettone(rigaIn(l, "zona_file", k), `${nome} (${rev})`, "dato", cambiato ? E.modificato : "");
        V.contenuto.append(g);
        nodi[`${l}_file_${nome}`] = g;
      });
      commits.forEach((id, k) => { const g = gettone(rigaIn(l, "zona_commit", k), testoCommit(sc, id), l === "tuo" ? "identita_1" : "identita_2"); V.contenuto.append(g); nodi[`${l}_commit_${id}`] = g; });
    }
    if (s.pronti) { const g = gettone(rigaIn("tuo", "zona_pronti", 0), sc.file_modificato, "azione", E.modificato); V.contenuto.append(g); nodi.pronti = g; }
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
    const elenco = (commits) => h("div", { class: "dg-righe" }, ...commits.map((id) => h("div", {}, testoCommit(sc, id))));
    destra.replaceChildren(h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)),
      h("h4", {}, E.titolo_tuo), elenco(s.locali), h("h4", {}, E.titolo_github), elenco(s.remoti));
  }
  function disegnaFermo() {
    nuovaCorsa();
    V.volanti.replaceChildren();
    disegnaContenuto();
    scriviBanda(esito(sc, ultimo));
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    disegnaDestra();
  }
  /** Copia volante di un gettone, da una riga a un'altra. */
  async function vola(c, da, a, testo, ruolo, opz = {}) {
    const g = gettone({ x: -da.w / 2, y: -da.h / 2, w: da.w, h: da.h }, testo, ruolo);
    const p0 = { x: da.x + da.w / 2, y: da.y + da.h / 2 }, p1 = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
    R.posiziona(g, p0);
    V.volanti.append(g);
    const tr = kit.tracciato([{ cubica: [p0, { x: p0.x + (p1.x - p0.x) * 0.3, y: p0.y - 40 }, { x: p1.x - (p1.x - p0.x) * 0.3, y: p1.y - 40 }, p1] }]);
    const ok = opz.rimbalza ? await R.rimbalza(g, tr, { fino: 0.85, suUrto: opz.suUrto }) : await R.viaggia(g, tr);
    g.remove();
    return viva(c, ok);
  }

  // ------------------------------------------------ azioni
  async function comando(cmd) {
    const prima = { lavoro: s.lavoro, pronti: s.pronti, locali: [...s.locali], remoti: [...s.remoti] };
    const r = applicaComando(sc, s, cmd);
    disegnaFermo();
    const c = corsa;
    const fileK = Object.keys(fileDi(sc, prima.locali)).indexOf(sc.file_modificato);
    if (cmd === "modifica" && r.muove.length) {
      Object.assign(s, { lavoro: r.lavoro, pronti: r.pronti });
      disegnaContenuto();
      if (!viva(c, await R.pulsa(nodi[`tuo_file_${sc.file_modificato}`], { scala: 1.06 }))) return;
    } else if (cmd === "add" && r.muove.length) {
      if (!(await vola(c, rigaIn("tuo", "zona_file", fileK), rigaIn("tuo", "zona_pronti", 0), sc.file_modificato, "azione"))) return;
    } else if (cmd === "commit" && r.muove.length) {
      if (!(await vola(c, rigaIn("tuo", "zona_pronti", 0), rigaIn("tuo", "zona_commit", prima.locali.length), testoCommit(sc, r.muove[0]), "identita_1"))) return;
    } else if (cmd === "push" && r.rifiutato) {
      const ultimoTuo = prima.locali.length - 1;
      if (!(await vola(c, rigaIn("tuo", "zona_commit", ultimoTuo), rigaIn("github", "zona_commit", prima.remoti.length), testoCommit(sc, prima.locali[ultimoTuo]), "errore", { rimbalza: true, suUrto: () => R.scuoti(V.zone.github_zona_commit) }))) return;
    } else if ((cmd === "push" || cmd === "pull") && r.muove.length) {
      const [da, a, ruolo] = cmd === "push" ? ["tuo", "github", "identita_2"] : ["github", "tuo", "identita_1"];
      const origine = cmd === "push" ? prima.locali : prima.remoti;
      const arrivo = cmd === "push" ? prima.remoti : prima.locali;
      for (let k = 0; k < r.muove.length; k++) {
        const id = r.muove[k];
        if (!(await vola(c, rigaIn(da, "zona_commit", origine.indexOf(id)), rigaIn(a, "zona_commit", arrivo.length + k), testoCommit(sc, id), ruolo))) return;
      }
    } else if (cmd === "collega" && r.muove.length) {
      Object.assign(s, { remoti: r.remoti });
      disegnaContenuto();
      if (!viva(c, await R.anima(nodi[`github_commit_${sc.commit_collega}`], [{ opacity: 0, translate: "0px -14px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return;
    } else {
      R.scuoti(V.bandaTesto, { ampiezza: 4 });
    }
    Object.assign(s, { lavoro: r.lavoro, pronti: r.pronti, locali: r.locali, remoti: r.remoti });
    ultimo = r;
    disegnaContenuto();
    // i file che cambiano su un lato pulsano: si vede che cosa cambia dove
    const cambiati = [];
    for (const [l, p, n] of [["tuo", prima.locali, r.locali], ["github", prima.remoti, r.remoti]]) {
      const f0 = fileDi(sc, p), f1 = fileDi(sc, n);
      for (const nome of Object.keys(f1)) if (f0[nome] !== f1[nome]) cambiati.push(nodi[`${l}_file_${nome}`]);
    }
    scriviBanda(esito(sc, ultimo));
    disegnaDestra();
    for (const g of cambiati) if (!viva(c, await R.pulsa(g, { scala: 1.06 }))) return;
  }
  function daCapo() {
    Object.assign(s, { lavoro: false, pronti: false, locali: [sc.commit[0].id], remoti: [sc.commit[0].id] });
    ultimo = null;
    disegnaFermo();
  }

  function applica(stato) {
    const ammessi = Object.keys(iniziale());
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...iniziale(), ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    valida(sc, nuovo);
    Object.assign(s, { ...nuovo, locali: [...nuovo.locali], remoti: [...nuovo.remoti] });
    ultimo = null;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { corsa += 1; R.annulla(); },
    _prova: { stato: s, regia: R, comando, daCapo },
  };
}
