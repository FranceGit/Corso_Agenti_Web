// Lezione interattiva "JSON e YAML: formulari per i programmi" (PO0.3, modulo O0 «Il banco di lavoro»), con il kit
// delle animazioni (contesto.kit). A sinistra il file di dati di Sofia, riga per riga (in JSON o in YAML); a destra il
// formulario che il programma ricava leggendo il file: una casella per campo. «Cambia l'email» cambia il valore nel
// file e un pallino lo porta nella casella; «Togli una virgola» rompe il JSON: la riga dell'errore si accende, il
// formulario si svuota e la banda dice dov'è l'errore; «Mostra in YAML/JSON» riscrive gli stessi campi nell'altro
// formato senza cambiare il formulario. Campi, valori, segni del formato e testi vengono dallo scenario.

const COMPONENTE = "formulario_json";
const PASSI = ["campi", "virgola", "yaml"];
const FORMATI_FILE = ["json", "yaml"];
const PX = { titolo: 15, nome: 15, testo: 14 };

const STILE = `
.lz-${COMPONENTE} .fj-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .fj-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .fj-righe { display: grid; gap: 4px; margin: 6px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function campoDi(sc, chiave) {
  const c = (sc.campi || []).find((x) => x.chiave === chiave);
  if (!c) throw new Error(`${COMPONENTE}: campo sconosciuto «${chiave}»`);
  return c;
}
/** Valore di un campo nello stato: il campo che cambia usa l'indice s.email (a giro), gli altri il primo valore. */
export function valore(sc, s, chiave) {
  const c = campoDi(sc, chiave);
  const i = chiave === sc.campo_che_cambia ? s.email % c.valori.length : 0;
  return c.valori[i];
}
function sintassi(sc, formato) {
  const S = sc.sintassi && sc.sintassi[formato];
  if (!S) throw new Error(`${COMPONENTE}: manca «scenario.sintassi.${formato}»`);
  return S;
}
/** Righe del file nel formato dello stato (senza la virgola tolta, se s.virgola è falso). */
export function righeFile(sc, s) {
  if (!FORMATI_FILE.includes(s.formato)) throw new Error(`${COMPONENTE}: formato «${s.formato}»`);
  if (s.formato === "yaml") {
    const S = sintassi(sc, "yaml");
    return sc.campi.map((c) => `${S.rientro}${c.chiave}${S.due_punti}${valore(sc, s, c.chiave)}`);
  }
  const S = sintassi(sc, "json");
  const q = S.virgolette;
  const corpo = sc.campi.map((c, i) => {
    const ultima = i === sc.campi.length - 1;
    const tolta = !s.virgola && c.chiave === sc.virgola_tolta_dopo;
    return `${S.rientro}${q}${c.chiave}${q}${S.due_punti}${q}${valore(sc, s, c.chiave)}${q}${ultima || tolta ? "" : S.virgola}`;
  });
  return [S.apri, ...corpo, S.chiudi];
}
/** Che cosa legge il programma: tutti i campi, oppure un errore con la riga (da 1) dove si accorge della virgola mancante. */
export function leggiFile(sc, s) {
  if (s.formato === "json" && !s.virgola) {
    const i = sc.campi.findIndex((c) => c.chiave === sc.virgola_tolta_dopo);
    if (i < 0 || i === sc.campi.length - 1) throw new Error(`${COMPONENTE}: «virgola_tolta_dopo» deve essere un campo che non è l'ultimo`);
    return { ok: false, riga: i + 3, campi: [] }; // riga 1 = «{», il campo i sta alla riga i+2, l'errore alla successiva
  }
  return { ok: true, riga: null, campi: sc.campi.map((c) => ({ chiave: c.chiave, etichetta: c.etichetta, valore: valore(sc, s, c.chiave) })) };
}
/** Esito; `ultimo` = ultima azione premuta ("", "email", "togli", "rimetti", "yaml", "json"). */
export function esito(sc, s, ultimo = "") {
  const T = sc.testi;
  const l = leggiFile(sc, s);
  if (!l.ok) return { classe: "male", testo: riempi(T.errore, { riga: l.riga }) };
  if (ultimo === "email") return { classe: "ok", testo: riempi(T.email_cambiata, { valore: valore(sc, s, sc.campo_che_cambia) }) };
  if (ultimo === "rimetti") return { classe: "ok", testo: T.rimessa };
  if (ultimo === "yaml") return { classe: "ok", testo: T.in_yaml };
  if (ultimo === "json") return { classe: "ok", testo: T.in_json };
  if (ultimo) return { classe: "ok", testo: riempi(T.letto, { n: l.campi.length }) };
  return { classe: "neutro", testo: T.attesa };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    file: { x: 8, y: 14, w: 330, h: 330, pad: 12, y_nome: 40, y0: 84, passo: 30 },
    modulo: { x: 348, y: 14, w: 244, h: 330, pad: 12, y_titolo: 40, y0: 62, casella_h: 70, gap: 10 },
    banda: { x: 8, y: 356, w: 584, h: 76 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function yRiga(i) { return F.file.y + F.file.y0 + i * F.file.passo; }
export function casella(i) {
  const M = F.modulo;
  return { x: M.x + M.pad, y: M.y + M.y0 + i * (M.casella_h + M.gap), w: M.w - 2 * M.pad, h: M.casella_h };
}
export function limiti() {
  return { banda: { max: F.banda.w - 24, righe: 3, px: PX.testo }, riga: { max: F.file.w - 2 * F.file.pad }, valore: { max: F.modulo.w - 2 * F.modulo.pad - 20 } };
}
export function geometriaEtichette(sc, kit) {
  const out = [];
  out.push({ id: "titolo_file", x: F.file.x + F.file.pad, y: F.file.y + 22, anchor: "start", testo: sc.etichette.titolo_file, px: PX.titolo, grassetto: true });
  out.push({ id: "titolo_formulario", x: F.modulo.x + F.modulo.pad, y: F.modulo.y + 22, anchor: "start", testo: sc.etichette.titolo_formulario, px: PX.titolo, grassetto: true });
  sc.campi.forEach((c, i) => { const b = casella(i); out.push({ id: `et_${c.chiave}`, x: b.x + 10, y: b.y + 22, anchor: "start", testo: c.etichetta, px: PX.testo, grassetto: true }); });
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
  if (!contesto.lingua) throw new Error(`${COMPONENTE}: contesto.lingua mancante`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  campoDi(sc, sc.campo_che_cambia);
  const etichette = geometriaEtichette(sc, kit);
  const scrivi = (id, extra = {}) => { const e = etichette.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };

  const iniziale = () => ({ passo: "campi", email: 0, virgola: true, formato: "json" });
  const s = iniziale();
  let ultimo = "";
  let corsa = 0;
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const gruppi = {
    campi: h("div", { class: "fj-gruppo" }, btn(E.cambia_email, () => cambiaEmail(), true)),
    virgola: h("div", { class: "fj-gruppo" }, btn(E.togli_virgola, () => virgola(false), true), btn(E.rimetti_virgola, () => virgola(true))),
    yaml: h("div", { class: "fj-gruppo" }, btn(E.mostra_yaml, () => formato("yaml"), true), btn(E.mostra_json, () => formato("json"))),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const FI = F.file, M = F.modulo;
  const V = {};
  V.fileFondo = s_("rect", { x: FI.x, y: FI.y, width: FI.w, height: FI.h, rx: 12, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 });
  V.nomeFile = tx({ x: FI.x + FI.pad, y: FI.y + FI.y_nome + 4, "font-size": PX.testo, "font-weight": 700, fill: C("dato", "testo"), class: "ka-mono" }, sc.nomi_file.json);
  V.righe = s_("g", {});
  V.moduloFondo = s_("rect", { x: M.x, y: M.y, width: M.w, height: M.h, rx: 12, fill: C("carta"), stroke: C("ok"), "stroke-width": 2 });
  V.caselle = s_("g", {});
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(V.fileFondo, scrivi("titolo_file", { fill: C("dato", "testo") }), V.nomeFile, V.righe, V.moduloFondo, scrivi("titolo_formulario", { fill: C("ok", "testo") }), V.caselle, V.bandaFondo, V.bandaTesto, V.volanti);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  const rigaNodi = [];
  function disegnaFile() {
    V.righe.replaceChildren();
    rigaNodi.length = 0;
    V.nomeFile.textContent = sc.nomi_file[s.formato];
    const l = leggiFile(sc, s);
    righeFile(sc, s).forEach((r, i) => {
      const errore = !l.ok && i + 1 === l.riga;
      const fondo = s_("rect", { x: FI.x + 6, y: yRiga(i) - 19, width: FI.w - 12, height: 26, rx: 6, fill: errore ? C("errore", "chiaro") : "none" });
      const t = tx({ x: FI.x + FI.pad, y: yRiga(i), "font-size": PX.testo, "font-weight": 600, fill: C(errore ? "errore" : "inchiostro", "testo"), class: "ka-mono", "xml:space": "preserve" }, r);
      const g = s_("g", {}, fondo, t);
      V.righe.append(g);
      rigaNodi.push(g);
    });
  }
  function disegnaCaselle() {
    V.caselle.replaceChildren();
    const l = leggiFile(sc, s);
    sc.campi.forEach((c, i) => {
      const b = casella(i);
      const v = l.ok ? l.campi[i].valore : E.illeggibile;
      V.caselle.append(s_("g", {}, s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, fill: l.ok ? C("ok", "chiaro") : C("neutro", "chiaro"), stroke: l.ok ? C("ok") : C("neutro"), "stroke-width": 1.5, "stroke-dasharray": l.ok ? "" : "5 4" }),
        scrivi(`et_${c.chiave}`, { fill: C(l.ok ? "ok" : "neutro", "testo") }),
        tx({ x: b.x + 10, y: b.y + 50, "font-size": PX.testo, "font-weight": 600, fill: C(l.ok ? "inchiostro" : "tenue") }, v)));
    });
  }
  function scriviBanda(e) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", male: "errore", neutro: "tenue" }[e.classe];
    V.bandaFondo.style.setProperty("stroke", e.classe === "neutro" ? C("linea") : C(ruolo));
    const Lb = limiti().banda;
    const rr = kit.aCapoPx(e.testo, Lb.px, Lb.max, { grassetto: true }).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + 26, "font-size": Lb.px, "font-weight": 700, fill: C(ruolo, "testo") }, rr));
  }
  function disegnaDestra() {
    const e = esito(sc, s, ultimo);
    const l = leggiFile(sc, s);
    const figli = [h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo))];
    if (l.ok) figli.push(h("h4", {}, E.titolo_formulario), h("div", { class: "fj-righe" }, ...l.campi.map((c) => h("div", {}, h("b", {}, `${c.etichetta}: `), c.valore))));
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    nuovaCorsa();
    V.volanti.replaceChildren();
    disegnaFile();
    disegnaCaselle();
    scriviBanda(esito(sc, s, ultimo));
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  async function cambiaEmail() {
    disegnaFermo();
    const c = corsa;
    s.email = (s.email + 1) % campoDi(sc, sc.campo_che_cambia).valori.length;
    ultimo = "email";
    disegnaFile();
    const i = sc.campi.findIndex((x) => x.chiave === sc.campo_che_cambia);
    const ir = s.formato === "json" ? i + 1 : i;
    if (!viva(c, await R.pulsa(rigaNodi[ir], { scala: 1.03 }))) return;
    const b = casella(i);
    const a = { x: FI.x + FI.w - 20, y: yRiga(ir) - 5 }, z = { x: b.x + 14, y: b.y + 45 };
    const punto = s_("circle", { cx: 0, cy: 0, r: 8, fill: C("dato", "testo"), stroke: C("carta"), "stroke-width": 2 });
    R.posiziona(punto, a);
    V.volanti.append(punto);
    if (!viva(c, await R.viaggia(punto, kit.tracciato([{ cubica: [a, { x: a.x + 30, y: a.y }, { x: z.x - 40, y: z.y }, z] }])))) return;
    punto.remove();
    disegnaCaselle();
    if (!viva(c, await R.anima(V.caselle, [{ opacity: 0.4 }, { opacity: 1 }], { durata: D.media }))) return;
    scriviBanda(esito(sc, s, ultimo));
    disegnaDestra();
  }
  async function virgola(presente) {
    disegnaFermo();
    const c = corsa;
    const prima = s.virgola;
    s.virgola = presente;
    ultimo = presente ? "rimetti" : "togli";
    disegnaFile();
    const i = sc.campi.findIndex((x) => x.chiave === sc.virgola_tolta_dopo);
    if (prima !== presente) {
      const yv = yRiga(i + 1);
      const w = kit.larghezzaStimata(righeFile(sc, { ...s, virgola: true })[i + 1], PX.testo, { mono: true });
      const segno = tx({ x: FI.x + FI.pad + w - 6, y: yv, "font-size": PX.nome, "font-weight": 800, fill: C(presente ? "ok" : "errore", "testo") }, sintassi(sc, "json").virgola);
      V.volanti.append(segno);
      const da = presente ? [{ opacity: 0, translate: "0px -24px" }, { opacity: 1, translate: "0px 0px" }] : [{ opacity: 1, translate: "0px 0px" }, { opacity: 0, translate: "0px -24px" }];
      if (!viva(c, await R.anima(segno, da, { durata: D.media }))) return;
      segno.remove();
    }
    const l = leggiFile(sc, s);
    if (!l.ok) R.scuoti(rigaNodi[l.riga - 1]);
    disegnaCaselle();
    if (!viva(c, await R.anima(V.caselle, [{ opacity: 0.3 }, { opacity: 1 }], { durata: D.media }))) return;
    scriviBanda(esito(sc, s, ultimo));
    disegnaDestra();
  }
  async function formato(f) {
    disegnaFermo();
    const c = corsa;
    if (!viva(c, await R.anima(V.righe, [{ opacity: 1 }, { opacity: 0 }], { durata: D.breve }))) return;
    s.formato = f;
    ultimo = f;
    disegnaFile();
    if (!viva(c, await R.anima(V.righe, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return;
    if (!viva(c, await R.pulsa(V.caselle, { scala: 1.02 }))) return;
    scriviBanda(esito(sc, s, ultimo));
    disegnaDestra();
  }

  function applica(stato) {
    const ammessi = Object.keys(iniziale());
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...iniziale(), ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!FORMATI_FILE.includes(nuovo.formato)) throw new Error(`stato_animazione: formato «${nuovo.formato}»`);
    if (!Number.isInteger(nuovo.email) || nuovo.email < 0) throw new Error(`stato_animazione: email ${nuovo.email}`);
    if (typeof nuovo.virgola !== "boolean") throw new Error("stato_animazione: virgola non booleana");
    Object.assign(s, nuovo);
    ultimo = "";
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { corsa += 1; R.annulla(); },
    _prova: { stato: s, regia: R, cambiaEmail, virgola, formato },
  };
}
