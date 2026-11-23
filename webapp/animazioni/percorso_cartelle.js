// Lezione interattiva "File, cartelle e percorsi" (PO0.2, modulo O0 «Il banco di lavoro»), con il kit delle animazioni
// (contesto.kit). La scena è l'archivio del corso: a sinistra le cartelle (raccoglitori) e i file (fogli), rientrati
// sotto la cartella che li contiene; a destra il foglio aperto con il suo contenuto; sotto, la riga del percorso che
// cresce di un pezzo a ogni cartella aperta e si accorcia con «Torna su». I comandi (finestra 3) sono i nomi di ciò
// che sta nella cartella aperta. Nomi, contenuti e testi vengono dallo scenario della lezione.

const COMPONENTE = "percorso_cartelle";
const PASSI = ["file", "cartelle", "percorso"];
const PX = { titolo: 15, nome: 15, testo: 14 };

const STILE = `
.lz-${COMPONENTE} .pc-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .pc-gruppo .btn { justify-content: flex-start; width: 100%; }
.lz-${COMPONENTE} .pc-percorso { font-family: var(--mono, monospace); font-size: 14px; word-break: break-all; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function elemento(sc, id) {
  const x = (sc.elementi || []).find((y) => y.id === id);
  if (!x) throw new Error(`${COMPONENTE}: elemento sconosciuto «${id}»`);
  if (x.tipo !== "cartella" && x.tipo !== "file") throw new Error(`${COMPONENTE}: tipo «${x.tipo}» di «${id}»`);
  return x;
}
export function figli(sc, id) {
  const x = elemento(sc, id);
  if (x.tipo !== "cartella") throw new Error(`${COMPONENTE}: «${id}» non è una cartella`);
  return x.dentro.map((f) => elemento(sc, f));
}
/** Le cartelle aperte formano una catena: la prima è la radice, ognuna sta dentro la precedente. */
export function validaAperte(sc, aperte, file = "") {
  if (!Array.isArray(aperte) || aperte[0] !== sc.radice) throw new Error(`${COMPONENTE}: le cartelle aperte devono cominciare da «${sc.radice}»`);
  for (let i = 1; i < aperte.length; i++) {
    if (!elemento(sc, aperte[i - 1]).dentro.includes(aperte[i])) throw new Error(`${COMPONENTE}: «${aperte[i]}» non sta dentro «${aperte[i - 1]}»`);
    if (elemento(sc, aperte[i]).tipo !== "cartella") throw new Error(`${COMPONENTE}: «${aperte[i]}» non è una cartella`);
  }
  if (file && (!elemento(sc, aperte.at(-1)).dentro.includes(file) || elemento(sc, file).tipo !== "file")) throw new Error(`${COMPONENTE}: il file «${file}» non sta nell'ultima cartella aperta`);
  return true;
}
export function separatore(sc) {
  if (typeof sc.separatore !== "string" || !sc.separatore) throw new Error(`${COMPONENTE}: manca «scenario.separatore»`);
  return sc.separatore;
}
/** Il percorso: nomi delle cartelle aperte (e del file aperto), separati da «/». */
export function percorso(sc, aperte, file = "") {
  validaAperte(sc, aperte, file);
  return [...aperte, ...(file ? [file] : [])].map((id) => elemento(sc, id).nome).join(separatore(sc));
}
export function pezzi(sc, aperte, file = "") {
  validaAperte(sc, aperte, file);
  return [...aperte, ...(file ? [file] : [])].map((id) => elemento(sc, id).nome);
}
/** Righe visibili dell'archivio: la radice, poi il contenuto di ogni cartella aperta, rientrato. */
export function righeArchivio(sc, aperte, file = "") {
  validaAperte(sc, aperte, file);
  const out = [{ id: sc.radice, livello: 0, aperta: true }];
  const giu = (id, liv) => {
    for (const f of figli(sc, id)) {
      const aperta = aperte.includes(f.id);
      out.push({ id: f.id, livello: liv, aperta, scelto: f.id === file });
      if (aperta) giu(f.id, liv + 1);
    }
  };
  giu(sc.radice, 1);
  return out;
}
/** Che cosa si può premere: ciò che sta nell'ultima cartella aperta. */
export function scelte(sc, aperte) {
  return figli(sc, aperte.at(-1)).map((x) => x.id);
}
/** Effetto di un clic su un nome. */
export function apri(sc, s, id) {
  if (!scelte(sc, s.aperte).includes(id)) throw new Error(`${COMPONENTE}: «${id}» non sta nella cartella aperta`);
  const x = elemento(sc, id);
  if (x.tipo === "cartella") return { aperte: [...s.aperte, id], file: "" };
  return { aperte: [...s.aperte], file: id };
}
export function su(sc, s) {
  if (s.file) return { aperte: [...s.aperte], file: "", cambia: true };
  if (s.aperte.length === 1) return { aperte: [...s.aperte], file: "", cambia: false };
  return { aperte: s.aperte.slice(0, -1), file: "", cambia: true };
}
/** Esito dello stato; `ultimo` = "su" se l'ultima azione è stata «Torna su». */
export function esito(sc, s, ultimo = "") {
  const T = sc.testi;
  if (ultimo === "su_fermo") return { classe: "avviso", testo: T.gia_in_cima };
  if (ultimo === "su") return { classe: "ok", testo: riempi(T.su, { nome: elemento(sc, s.aperte.at(-1)).nome }) };
  if (s.file) return { classe: "ok", testo: riempi(T.apri_file, { nome: elemento(sc, s.file).nome, percorso: percorso(sc, s.aperte, s.file) }) };
  if (ultimo === "apri") { const c = elemento(sc, s.aperte.at(-1)); return { classe: "ok", testo: riempi(T.apri_cartella, { nome: c.nome, n: c.dentro.length }) }; }
  return { classe: "neutro", testo: T.attesa };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    titolo: { x: 14, y: 26 },
    archivio: { x: 8, y: 38, w: 340, h: 250, x0: 22, rientro: 26, y0: 64, passo: 26, icona: 18 },
    foglio: { x: 362, y: 38, w: 230, h: 250, pad: 14 },
    riga: { x: 8, y: 298, w: 584, h: 76, pad: 14, chip_h: 28, gap: 6, y_chip: 330 },
    banda: { x: 8, y: 384, w: 584, h: 48 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function posizioneRiga(r, i) {
  const A = F.archivio;
  return { x: A.x + A.x0 + r.livello * A.rientro, y: A.y0 + i * A.passo };
}
/** Pezzi del percorso come gettoni affiancati nella riga in basso. */
export function gettoni(sc, aperte, file, kit) {
  const G = F.riga;
  let x = G.x + G.pad + kit.larghezzaStimata(`${sc.etichette.percorso}:`, PX.testo, { grassetto: true }) + 10;
  return pezzi(sc, aperte, file).map((nome, i) => {
    const w = kit.larghezzaStimata(nome, PX.testo, { grassetto: true }) + 16;
    const g = { nome, x, y: G.y_chip - G.chip_h / 2 - 4, w, h: G.chip_h, barra: i > 0 ? x - G.gap / 2 - 2 : null };
    x += w + G.gap + 8;
    return g;
  });
}
export function limiti() {
  return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, foglio: { max: F.foglio.w - 2 * F.foglio.pad, righe: 2 } };
}
export function geometriaEtichette(sc, kit) {
  const out = [{ id: "titolo", x: F.titolo.x, y: F.titolo.y, anchor: "start", testo: sc.etichette.titolo_scena, px: PX.titolo, grassetto: true }];
  const G = F.riga;
  out.push({ id: "percorso", x: G.x + G.pad, y: G.y_chip + 1, anchor: "start", testo: `${sc.etichette.percorso}:`, px: PX.testo, grassetto: true });
  out.push({ id: "contenuto", x: F.foglio.x + F.foglio.pad, y: F.foglio.y + 24, anchor: "start", testo: sc.etichette.contenuto, px: PX.testo, grassetto: true });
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
  const P = sc.parametri;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const etichette = geometriaEtichette(sc, kit);
  const scrivi = (id, extra = {}) => { const e = etichette.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };

  const iniziale = () => ({ passo: "file", aperte: [sc.radice], file: "" });
  const s = iniziale();
  let ultimo = "";
  let corsa = 0;
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi: i nomi della cartella aperta + «Torna su»
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const gruppo = h("div", { class: "pc-gruppo" });
  comandi.append(h("h3", {}, E.titolo_comandi), gruppo);
  function aggiornaComandi() {
    gruppo.replaceChildren(...scelte(sc, s.aperte).map((id) => btn(elemento(sc, id).nome, () => clic(id), elemento(sc, id).tipo === "cartella")), btn(E.torna_su, () => tornaSu()));
  }

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const A = F.archivio, FG = F.foglio, G = F.riga;
  const V = {};
  V.titolo = scrivi("titolo", { fill: C("tenue") });
  V.archivioFondo = s_("rect", { x: A.x, y: A.y, width: A.w, height: A.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.righe = s_("g", {});
  V.foglio = s_("g", {});
  V.rigaFondo = s_("rect", { x: G.x, y: G.y, width: G.w, height: G.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.gettoni = s_("g", {});
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(V.titolo, V.archivioFondo, V.righe, V.foglio, V.rigaFondo, scrivi("percorso", { fill: C("tenue") }), V.gettoni, V.bandaFondo, V.bandaTesto, V.volanti);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // icone: raccoglitore (cartella) e foglio (file)
  function icona(tipo, x, y, aperta) {
    const k = A.icona;
    if (tipo === "cartella") return s_("g", {}, s_("path", { d: `M${x},${y - k / 2 + 3} h${k * 0.4} l3,-3 h${k * 0.6 - 3} v${k - 2} h-${k} z`, fill: aperta ? C("dato", "chiaro") : C("dato", "testo"), stroke: C("dato", "testo"), "stroke-width": 1.5 }));
    return s_("g", {}, s_("path", { d: `M${x + 2},${y - k / 2} h${k * 0.55} l${k * 0.3},${k * 0.3} v${k * 0.7} h-${k * 0.85} z`, fill: C("carta"), stroke: C("identita_3", "testo"), "stroke-width": 1.5 }),
      s_("path", { d: `M${x + 5},${y} h${k * 0.5} M${x + 5},${y + 4} h${k * 0.5}`, stroke: C("identita_3", "testo"), "stroke-width": 1.2 }));
  }
  const rigaDi = {};
  function disegnaArchivio() {
    V.righe.replaceChildren();
    righeArchivio(sc, s.aperte, s.file).forEach((r, i) => {
      const p = posizioneRiga(r, i);
      const x = elemento(sc, r.id);
      const sulPercorso = s.aperte.includes(r.id) || r.scelto;
      const nome = tx({ x: p.x + A.icona + 8, y: p.y + 5, "font-size": PX.nome, "font-weight": sulPercorso ? 800 : 500, fill: C(sulPercorso ? "inchiostro" : "tenue") }, x.nome);
      const g = s_("g", {}, icona(x.tipo, p.x, p.y, r.aperta), nome);
      V.righe.append(g);
      rigaDi[r.id] = { g, p };
    });
  }
  function disegnaFoglio() {
    V.foglio.replaceChildren();
    V.foglio.append(s_("rect", { x: FG.x, y: FG.y, width: FG.w, height: FG.h, rx: 12, fill: s.file ? C("identita_3", "chiaro") : C("fondo"), stroke: s.file ? C("identita_3") : C("linea"), "stroke-width": 1.5, "stroke-dasharray": s.file ? "" : "5 4" }), scrivi("contenuto", { fill: C("tenue") }));
    if (!s.file) return;
    const f = elemento(sc, s.file);
    V.foglio.append(tx({ x: FG.x + FG.pad, y: FG.y + 54, "font-size": PX.nome, "font-weight": 800, fill: C("identita_3", "testo") }, f.nome));
    let y = FG.y + 86;
    for (const riga of f.righe) {
      const rr = kit.aCapoPx(riga, PX.testo, limiti().foglio.max).slice(0, limiti().foglio.righe);
      V.foglio.append(tx({ x: FG.x + FG.pad, y, "font-size": PX.testo, fill: C("inchiostro") }, rr));
      y += 24 * rr.length + 4;
    }
  }
  function disegnaGettoni() {
    V.gettoni.replaceChildren();
    for (const g of gettoni(sc, s.aperte, s.file, kit)) {
      if (g.barra !== null) V.gettoni.append(tx({ x: g.barra - 2, y: G.y_chip + 1, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("tenue") }, separatore(sc)));
      V.gettoni.append(s_("g", {}, s_("rect", { x: g.x, y: g.y, width: g.w, height: g.h, rx: 8, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 1.5 }),
        tx({ x: g.x + 8, y: G.y_chip + 1, "font-size": PX.testo, "font-weight": 700, fill: C("dato", "testo") }, g.nome)));
    }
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
    const e = esito(sc, s, ultimo);
    destra.replaceChildren(h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)),
      h("h4", {}, E.percorso), h("p", { class: "pc-percorso" }, percorso(sc, s.aperte, s.file)));
  }
  function disegnaFermo() {
    nuovaCorsa();
    V.volanti.replaceChildren();
    disegnaArchivio();
    disegnaFoglio();
    disegnaGettoni();
    scriviBanda(esito(sc, s, ultimo));
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  async function clic(id) {
    const da = rigaDi[id] ? { ...rigaDi[id].p } : null;
    const nuovo = apri(sc, s, id);
    disegnaFermo();
    const c = corsa;
    // il nome vola dall'archivio alla riga del percorso, poi la scena si aggiorna
    const g0 = gettoni(sc, nuovo.aperte, nuovo.file, kit).at(-1);
    const nome = elemento(sc, id).nome;
    const vol = s_("g", {}, s_("rect", { x: -g0.w / 2, y: -g0.h / 2, width: g0.w, height: g0.h, rx: 8, fill: C("dato", "testo") }),
      tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, nome));
    const p0 = da ? { x: da.x + A.icona + 8 + g0.w / 2, y: da.y } : { x: A.x + A.w / 2, y: A.y + A.h / 2 };
    const p1 = { x: g0.x + g0.w / 2, y: g0.y + g0.h / 2 };
    R.posiziona(vol, p0);
    V.volanti.append(vol);
    if (!viva(c, await R.viaggia(vol, kit.tracciato([{ cubica: [p0, { x: p0.x, y: p0.y + 60 }, { x: p1.x, y: p1.y - 80 }, p1] }])))) return;
    vol.remove();
    s.aperte = nuovo.aperte;
    s.file = nuovo.file;
    ultimo = "apri";
    disegnaArchivio();
    disegnaFoglio();
    disegnaGettoni();
    aggiornaComandi();
    if (!viva(c, await R.anima(s.file ? V.foglio : V.righe, [{ opacity: 0.2 }, { opacity: 1 }], { durata: D.media }))) return;
    if (!viva(c, await R.attendi(P.ms_pausa))) return;
    scriviBanda(esito(sc, s, ultimo));
    disegnaDestra();
  }
  async function tornaSu() {
    const r = su(sc, s);
    disegnaFermo();
    const c = corsa;
    if (!r.cambia) { ultimo = "su_fermo"; scriviBanda(esito(sc, s, ultimo)); disegnaDestra(); R.scuoti(V.gettoni, { ampiezza: 4 }); return; }
    const ultimoGettone = V.gettoni.lastElementChild;
    if (!viva(c, await R.anima(ultimoGettone, [{ opacity: 1 }, { opacity: 0, translate: "0px -12px" }], { durata: D.media }))) return;
    s.aperte = r.aperte;
    s.file = r.file;
    ultimo = "su";
    disegnaFermo();
  }

  function applica(stato) {
    const ammessi = Object.keys(iniziale());
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...iniziale(), ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    validaAperte(sc, nuovo.aperte, nuovo.file);
    Object.assign(s, { ...nuovo, aperte: [...nuovo.aperte] });
    ultimo = "";
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { corsa += 1; R.annulla(); },
    _prova: { stato: s, regia: R, clic, tornaSu },
  };
}
