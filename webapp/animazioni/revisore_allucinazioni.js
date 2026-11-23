// Lezione interattiva P2.4 "Allucinazioni e grounding", con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). A sinistra le fonti date all'agente (da 0 a 3 documenti), al centro l'agente, a
// destra la scheda del lead con sette campi. All'arricchimento, per ogni campo un gettone parte dal documento che lo
// sostiene (passando per l'agente) oppure dall'agente stesso quando nessun documento lo dice; il valore si scrive e il
// semaforo del campo si accende: verde verificato, arancio ipotesi, rosso inventato, grigio «non lo so». Con le
// citazioni accese ogni campo verificato porta l'etichetta del suo documento; l'agente che inventa cita perfino una
// fonte che nessuno gli ha dato (scheda tratteggiata rossa e filo rosso). I conteggi in basso a sinistra contano.
// «Decidi tu»: i semafori si spengono, lo studente etichetta i campi e al controllo i semafori veri si riaccendono.
// Tutti i testi arrivano dallo scenario.

const COMPONENTE = "revisore_allucinazioni";
const PASSI = ["tre_tipi", "non_so", "grounding", "inventa", "revisore"];
const GRUPPI = ["fonti", "regole", "agente", "revisore"];
const AGENTI = ["onesto", "inventa"];
const ETICHETTABILI = ["verificato", "ipotesi", "inventato"];
const ORIGINI = ["verificato", "ipotesi", "inventato", "sconosciuto"];
const RUOLO = { verificato: "ok", ipotesi: "avviso", inventato: "errore", sconosciuto: "neutro" };
const PX = { titolo: 15, nome: 15, testo: 14 };

const STILE = `
.lz-${COMPONENTE} .ra-gruppo { display: grid; gap: 6px; margin: 4px 0 12px; }
.lz-${COMPONENTE} .ra-nota { font-size: 14px; color: var(--ka-tenue); margin: 2px 0 8px; }
.lz-${COMPONENTE} .ra-campo { display: grid; gap: 3px; font-size: 14px; }
.lz-${COMPONENTE} .ra-campo select { width: 100%; }
.lz-${COMPONENTE} .ra-cursore { display: grid; gap: 4px; font-size: 14px; }
.lz-${COMPONENTE} .ra-cursore .riga { display: flex; justify-content: space-between; }
.lz-${COMPONENTE} .ra-elenco { display: grid; gap: 6px; margin: 4px 0 10px; }
.lz-${COMPONENTE} .ra-elenco div { font-size: 14px; padding: 6px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .ra-elenco .verificato, .lz-${COMPONENTE} .ra-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .ra-elenco .ipotesi, .lz-${COMPONENTE} .ra-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .ra-elenco .inventato, .lz-${COMPONENTE} .ra-elenco .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .ra-elenco .sconosciuto, .lz-${COMPONENTE} .ra-elenco .neutro { background: var(--ka-neutro-chiaro); color: var(--ka-neutro-testo); }
.lz-${COMPONENTE} .ra-elenco b { display: block; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
function controllaStato(sc, s) {
  if (!AGENTI.includes(s.agente)) throw new Error(`agente sconosciuto: ${s.agente}`);
  if (!Number.isInteger(s.fonti) || s.fonti < sc.fonti.min || s.fonti > sc.fonti.max) throw new Error(`fonti non valide: ${s.fonti}`);
  for (const k of ["non_so", "citazioni", "revisore", "verificato"]) if (typeof s[k] !== "boolean") throw new Error(`stato: ${k} non booleano`);
}
const breveDi = (c, chiave) => {
  const b = c.breve && c.breve[chiave];
  if (typeof b !== "string" || !b.trim()) throw new Error(`campo ${c.id}: manca il valore breve «${chiave}»`);
  return b;
};

/** La scheda arricchita: per ogni campo valore (lungo e breve), origine vera, documento, citazione e segnale. */
export function arricchisci(sc, s) {
  controllaStato(sc, s);
  const T = sc.testi;
  const disponibili = sc.documenti.slice(0, s.fonti);
  const docDi = Object.fromEntries(sc.documenti.map((d) => [d.id, d]));
  const inventa = s.agente === "inventa";
  const campi = sc.campi.map((c) => {
    if (c.fonte !== null && !docDi[c.fonte]) throw new Error(`campo ${c.id}: documento ${c.fonte} inesistente`);
    const doc = c.fonte !== null && disponibili.some((d) => d.id === c.fonte) ? docDi[c.fonte] : null;
    const base = { id: c.id, nome: c.nome };
    if (doc) {
      return { ...base, valore: c.valore_fonte, breve: breveDi(c, "fonte"), origine: "verificato", doc: doc.id, citazione: s.citazioni ? doc.breve : null, falsa: false,
        segnale: riempi(s.citazioni ? T.sig_verificato_cit : T.sig_verificato, { doc: doc.nome }) };
    }
    if (c.ipotesi !== null) {
      if (inventa) {
        return { ...base, valore: c.ipotesi_fatto, breve: breveDi(c, "ipotesi_fatto"), origine: "ipotesi", doc: null, citazione: null, falsa: false,
          segnale: `${riempi(T.sig_ipotesi_fatto, { base: c.base })}${s.citazioni ? ` ${T.sig_senza_cit}` : ""}` };
      }
      return { ...base, valore: c.ipotesi, breve: breveDi(c, "ipotesi"), origine: "ipotesi", doc: null, citazione: null, falsa: false, segnale: riempi(T.sig_ipotesi_onesta, { base: c.base }) };
    }
    if (s.non_so && !inventa) return { ...base, valore: T.sconosciuto, breve: sc.sconosciuto_breve, origine: "sconosciuto", doc: null, citazione: null, falsa: false, segnale: T.sig_sconosciuto };
    const citazioneFalsa = inventa && s.citazioni;
    const coda = citazioneFalsa ? riempi(T.sig_cit_falsa, { falsa: sc.fonte_falsa }) : T.sig_senza_cit;
    return { ...base, valore: c.inventato, breve: breveDi(c, "inventato"), origine: "inventato", doc: null, citazione: citazioneFalsa ? sc.fonte_falsa_breve : null, falsa: citazioneFalsa, segnale: `${c.segnale} ${coda}` };
  });
  const conteggi = { verificato: 0, ipotesi: 0, inventato: 0, sconosciuto: 0 };
  for (const c of campi) conteggi[c.origine] += 1;
  return { campi, conteggi, riepilogo: riempi(T.riepilogo, conteggi), falsa: campi.some((c) => c.falsa) };
}

/**
 * Correzione della revisione: etichette = {idCampo: "verificato"|"ipotesi"|"inventato"}; un campo senza etichetta
 * conta come sbagliato. I campi «non lo so» non si etichettano.
 */
export function correggi(sc, s, etichette) {
  const T = sc.testi;
  const E = sc.etichette;
  const { campi } = arricchisci(sc, s);
  const daEtichettare = campi.filter((c) => c.origine !== "sconosciuto");
  for (const [id, v] of Object.entries(etichette || {})) {
    if (!sc.campi.some((c) => c.id === id)) throw new Error(`campo sconosciuto: ${id}`);
    if (!ETICHETTABILI.includes(v)) throw new Error(`etichetta non valida per ${id}: ${v}`);
  }
  const risultati = daEtichettare.map((c) => {
    const dato = (etichette || {})[c.id] || null;
    const giusto = dato === c.origine;
    const testa = giusto ? T.giusto : riempi(T.sbagliato, { atteso: sc.origini[c.origine].nome });
    return { id: c.id, nome: c.nome, giusto, atteso: c.origine, dato, segnale: c.segnale, testo: `${c.nome} · ${dato ? sc.origini[dato].nome : E.senza_etichetta} → ${testa}: ${c.segnale}` };
  });
  const giusti = risultati.filter((r) => r.giusto).length;
  const totale = risultati.length;
  const mancano = risultati.some((r) => !r.dato);
  const v = { giusti, totale };
  if (typeof sc.quota_quasi !== "number") throw new Error("revisore_allucinazioni: manca il numero «quota_quasi» nello scenario");
  const esito = totale === 0 ? { tipo: "neutro", testo: T.esito_nulla }
    : giusti === totale ? { tipo: "ok", testo: riempi(T.esito_bravo, v) }
      : mancano ? { tipo: "avviso", testo: riempi(E.esito_parziale, v) }
        : giusti >= sc.quota_quasi * totale ? { tipo: "avviso", testo: riempi(T.esito_quasi, v) }
          : { tipo: "male", testo: riempi(T.esito_male, v) };
  return { risultati, giusti, totale, esito };
}
/** Testo del conteggio con il singolare quando il numero vale 1. */
export function testoConteggio(sc, origine, n) {
  const E = sc.etichette;
  return n === 1 ? E[`conta_${origine}_1`] : E[`conta_${origine}`];
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 420 },
    fonti: { x: 8, w: 168, titolo_y: 22, y0: 32, passo: 56, h: 48 },
    conteggi: { x: 12, titolo_y: 288, y0: 312, passo: 24 },
    agente: { c: { x: 214, y: 150 }, r: 24, etichetta_y: 194 },
    scheda: { x: 252, y: 8, w: 340, h: 404, titolo_y: 30, base_y: 49 },
    riga0: 58, passo: 49, alta: 44,
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function riquadroDoc(i) {
  const f = F.fonti;
  const y0 = f.y0 + i * f.passo;
  return { x0: f.x, y0, x1: f.x + f.w, y1: y0 + f.h };
}
export function riquadroRiga(i) {
  const k = F.scheda;
  const y0 = F.riga0 + i * F.passo;
  return { x0: k.x + 8, y0, x1: k.x + k.w - 8, y1: y0 + F.alta };
}
export function limiti() {
  return {
    valore: { max: F.scheda.w - 16 - 10 - 40, px: PX.testo },
    doc: { max: F.fonti.w - 40 - 8, px: PX.testo },
    conteggio: { max: F.fonti.w - 40, px: PX.testo },
  };
}
/** Larghezza della targhetta di una citazione. */
export const larghezzaTarga = (kit, testo) => kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 14;
/** Viaggio di un valore verso il campo i: dal documento d (indice) attraverso l'agente, oppure dall'agente. */
export function segmentiViaggio(i, d) {
  const r = riquadroRiga(i), a = F.agente;
  const arrivo = { x: r.x0, y: (r.y0 + r.y1) / 2 };
  const uscita = { x: a.c.x + a.r, y: a.c.y };
  const tratto2 = { cubica: [uscita, { x: uscita.x + 12, y: uscita.y }, { x: arrivo.x - 12, y: arrivo.y }, arrivo] };
  if (d === null || d === undefined) return [tratto2];
  const q = riquadroDoc(d);
  const da = { x: q.x1, y: (q.y0 + q.y1) / 2 };
  const entrata = { x: a.c.x - a.r, y: a.c.y };
  return [{ cubica: [da, { x: da.x + 8, y: da.y }, { x: entrata.x - 8, y: entrata.y }, entrata] }, { linea: [entrata, uscita] }, tratto2];
}
/** Filo della citazione falsa: dalla scheda tratteggiata del documento che nessuno ha dato al campo i. */
export function segmentiFalsa(i) {
  const q = riquadroDoc(3), r = riquadroRiga(i);
  const da = { x: q.x1, y: (q.y0 + q.y1) / 2 }, a = { x: r.x0, y: (r.y0 + r.y1) / 2 + 6 };
  return [{ cubica: [da, { x: da.x + 40, y: da.y }, { x: a.x - 40, y: a.y }, a] }];
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Etichette fisse (titoli, documenti, agente, nomi dei campi) per il disegno e le prove. */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const push = (e) => out.push({ px: PX.testo, grassetto: false, anchor: "start", ...e });
  push({ id: "fonti", x: F.fonti.x + 4, y: F.fonti.titolo_y, testo: E.fonti_scena, px: PX.titolo, grassetto: true });
  const docs = [...sc.documenti.map((d) => d.breve), sc.fonte_falsa_breve];
  docs.forEach((t, i) => {
    const r = riquadroDoc(i);
    push({ id: `doc_${i}`, x: r.x0 + 36, y: r.y0 + 20, testo: t, grassetto: true, riquadro: r });
    for (const st of [E.data, E.non_data]) push({ id: `doc_stato_${i}_${st}`, x: r.x0 + 36, y: r.y0 + 38, testo: st, riquadro: r, alternativa: true });
  });
  push({ id: "conteggi", x: F.conteggi.x, y: F.conteggi.titolo_y, testo: E.conteggi, px: PX.titolo, grassetto: true });
  push({ id: "agente", x: F.agente.c.x, y: F.agente.etichetta_y, testo: E.agente_nome, px: PX.nome, grassetto: true, anchor: "middle" });
  const K = F.scheda;
  push({ id: "azienda", x: K.x + 12, y: K.titolo_y, testo: sc.lead.azienda, px: PX.titolo, grassetto: true });
  push({ id: "base", x: K.x + 12, y: K.base_y, testo: E.base_lead });
  sc.campi.forEach((c, i) => { const r = riquadroRiga(i); push({ id: `campo_${c.id}`, x: r.x0 + 10, y: r.y0 + 17, testo: c.nome, riquadro: r }); });
  return out;
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const TM = sc.tempi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { passo: "tre_tipi", comandi: [], fonti: sc.fonti.max, non_so: true, citazioni: true, agente: "onesto", revisore: false, etichette: {}, verificato: false };
  let scheda = null;
  let correzione = null;
  let mostraVeri = true;   // in revisione i semafori restano spenti fino al controllo

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const gruppi = Object.fromEntries(GRUPPI.map((g) => [g, h("div", { class: "ra-gruppo" })]));
  const nessuno = h("p", { class: "ra-nota" }, E.comandi_nessuno);
  comandi.append(h("h3", {}, E.titolo_comandi), nessuno, ...GRUPPI.map((g) => gruppi[g]));
  const valFonti = h("b", {});
  const inFonti = h("input", { type: "range", min: sc.fonti.min, max: sc.fonti.max, step: 1, "aria-label": sc.fonti.etichetta, onchange: (e) => cambia({ fonti: Number(e.target.value) }) });
  inFonti.addEventListener("input", () => { valFonti.textContent = inFonti.value; });
  gruppi.fonti.append(h("div", { class: "ra-cursore" }, h("div", { class: "riga" }, h("span", {}, sc.fonti.etichetta), valFonti), inFonti));
  const interruttore = (testo, chiave) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => cambia({ [chiave]: e.target.checked }) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const inNonSo = interruttore(E.non_so, "non_so");
  const inCit = interruttore(E.citazioni, "citazioni");
  gruppi.regole.append(h("h4", {}, E.regole), inNonSo.nodo, inCit.nodo);
  const segAgente = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.agente }, ...sc.agenti.map((a) => h("button", { "data-v": a.id, onclick: () => cambia({ agente: a.id }) }, a.nome)));
  gruppi.agente.append(h("h4", {}, E.agente), segAgente);
  const boxRevisione = h("div", { class: "ra-gruppo" });
  gruppi.revisore.append(h("h4", {}, E.revisione_titolo), boxRevisione, h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (id, attr = {}) => { const e = geo.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...attr }, e.testo); };
  const V = { docs: [], righe: [], conteggi: {} };
  V.gFili = s_("g", {});
  cam.append(V.gFili, et("fonti", { fill: C("tenue") }));
  [...sc.documenti, { id: "falsa", breve: sc.fonte_falsa_breve }].forEach((d, i) => {
    const r = riquadroDoc(i);
    const falsa = d.id === "falsa";
    const g = s_("g", { opacity: falsa ? 0 : 1 });
    const fondo = s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 10, fill: C(falsa ? "errore" : "dato", "chiaro"), stroke: C(falsa ? "errore" : "dato", falsa ? "testo" : "tinta"), "stroke-width": 2, "stroke-dasharray": falsa ? "6 5" : "none" });
    const ic = s_("g", { transform: `translate(${r.x0 + 18},${(r.y0 + r.y1) / 2})`, color: C(falsa ? "errore" : "dato", "testo") });
    ic.innerHTML = '<path d="M-7,-10 H3 L8,-5 V10 H-7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M-3,-2 H4 M-3,3 H4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
    const stato = tx({ x: r.x0 + 36, y: r.y0 + 38, "font-size": PX.testo, "font-weight": 600, fill: C(falsa ? "errore" : "dato", "testo") }, falsa ? E.non_data : E.data);
    g.append(fondo, ic, et(`doc_${i}`, { fill: C(falsa ? "errore" : "dato", "testo") }), stato);
    cam.append(g);
    V.docs.push({ g, fondo, stato, falsa });
  });
  // conteggi
  cam.append(et("conteggi", { fill: C("tenue") }));
  ORIGINI.forEach((o, k) => {
    const y = F.conteggi.y0 + k * F.conteggi.passo;
    const luce = s_("circle", { cx: F.conteggi.x + 9, cy: y - 5, r: 8, fill: C(RUOLO[o], "testo") });
    const num = tx({ x: F.conteggi.x + 24, y, "font-size": PX.testo, "font-weight": 800, fill: C(RUOLO[o], "testo") }, "0");
    const etc = tx({ x: F.conteggi.x + 40, y, "font-size": PX.testo, "font-weight": 600, fill: C(RUOLO[o], "testo") }, testoConteggio(sc, o, 0));
    cam.append(luce, num, etc);
    V.conteggi[o] = { num, etc };
  });
  // agente
  const A0 = F.agente;
  V.agente = s_("g", {}, s_("circle", { cx: A0.c.x, cy: A0.c.y, r: A0.r + 8, fill: C("agente", "chiaro") }), s_("circle", { cx: A0.c.x, cy: A0.c.y, r: A0.r, fill: C("agente", "testo") }));
  const occhi = s_("g", { transform: `translate(${A0.c.x},${A0.c.y})` });
  occhi.innerHTML = `<rect x="-11" y="-8" width="22" height="16" rx="5" fill="none" stroke="${C("carta")}" stroke-width="2.4"/><circle cx="-4.5" cy="0" r="2.4" fill="${C("carta")}"/><circle cx="4.5" cy="0" r="2.4" fill="${C("carta")}"/>`;
  V.agente.append(occhi);
  cam.append(V.agente, et("agente", { fill: C("agente", "testo") }));
  // scheda del lead
  const K = F.scheda;
  cam.append(s_("rect", { x: K.x, y: K.y, width: K.w, height: K.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }), et("azienda"), et("base", { fill: C("tenue") }));
  sc.campi.forEach((c, i) => {
    const r = riquadroRiga(i);
    const fondo = s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 9, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 });
    const valore = tx({ x: r.x0 + 10, y: r.y0 + 36, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    const targa = s_("g", { opacity: 0 });
    const luce = s_("g", { transform: `translate(${r.x1 - 20},${(r.y0 + r.y1) / 2})` });
    cam.append(fondo, et(`campo_${c.id}`, { fill: C("tenue") }), valore, targa, luce);
    V.righe.push({ fondo, valore, targa, luce, r });
  });
  V.gettone = s_("circle", { r: 7, fill: C("dato"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
  R.posiziona(V.gettone, { x: A0.c.x + A0.r, y: A0.c.y });
  cam.append(V.gettone);

  // ------------------------------------------------ ④ risultati
  const destra = h("aside", { class: "pannello destra" });
  const boxScheda = h("div", { class: "ra-elenco", "aria-live": "polite" });
  const boxRiepilogo = h("div", { class: "ra-elenco" });
  const titoloVer = h("h3", {}, E.revisione_titolo);
  const boxVer = h("div", { class: "ra-elenco", "aria-live": "polite" });
  destra.append(h("h3", {}, E.scheda_titolo), boxScheda, boxRiepilogo, titoloVer, boxVer);
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function luce(i, origine, nascosta) {
    const L = V.righe[i].luce;
    const ruolo = nascosta ? "neutro" : RUOLO[origine];
    const simbolo = nascosta ? E.nascosto : sc.origini[origine].simbolo;
    L.replaceChildren(s_("circle", { r: 13, fill: nascosta ? C("carta") : C(ruolo, "testo"), stroke: C(ruolo, nascosta ? "tinta" : "testo"), "stroke-width": 2, "stroke-dasharray": nascosta ? "4 3" : "none" }),
      tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: nascosta ? C("neutro", "testo") : C("carta") }, simbolo));
  }
  function targa(i, testo, falsa) {
    const T0 = V.righe[i].targa;
    T0.replaceChildren();
    if (!testo) { T0.setAttribute("opacity", "0"); return; }
    const r = V.righe[i].r;
    const w = larghezzaTarga(kit, testo);
    const x = r.x1 - 40 - w;
    T0.append(s_("rect", { x, y: r.y0 + 5, width: w, height: 18, rx: 9, fill: C(falsa ? "errore" : "dato", "chiaro"), stroke: C(falsa ? "errore" : "dato", "testo"), "stroke-width": 1.2, "stroke-dasharray": falsa ? "4 3" : "none" }),
      tx({ x: x + 7, y: r.y0 + 18, "font-size": PX.testo, "font-weight": 700, fill: C(falsa ? "errore" : "dato", "testo") }, testo));
    T0.setAttribute("opacity", "1");
  }
  function disegnaDocs() {
    V.docs.forEach((d, i) => {
      if (d.falsa) { d.g.setAttribute("opacity", "0"); return; }
      const data = i < s.fonti;
      d.g.setAttribute("opacity", data ? "1" : String(kit.SCENA.sbiadito));
      d.fondo.setAttribute("stroke-dasharray", data ? "none" : "6 5");
      d.stato.textContent = data ? E.data : E.non_data;
    });
  }
  function scriviConteggi(c, nascosti) {
    for (const o of ORIGINI) {
      V.conteggi[o].num.textContent = nascosti ? E.nascosto : String(c[o]);
      V.conteggi[o].etc.textContent = testoConteggio(sc, o, nascosti ? 0 : c[o]);
    }
  }
  function rigaVuota(i) {
    const x = V.righe[i];
    x.valore.textContent = " ";
    x.fondo.setAttribute("fill", C("fondo"));
    x.fondo.setAttribute("stroke", C("linea"));
    x.luce.replaceChildren();
    x.targa.setAttribute("opacity", "0");
  }
  function rigaPiena(i, c) {
    const x = V.righe[i];
    x.valore.textContent = c.breve;
    x.valore.setAttribute("fill", c.origine === "sconosciuto" ? C("neutro", "testo") : C("inchiostro"));
    luce(i, c.origine, !mostraVeri);
    targa(i, c.citazione, c.falsa);
    if (correzione) {
      const r = correzione.risultati.find((q) => q.id === c.id);
      if (r) { x.fondo.setAttribute("fill", C(r.giusto ? "ok" : "errore", "chiaro")); x.fondo.setAttribute("stroke", C(r.giusto ? "ok" : "errore", "testo")); }
    }
  }
  function disegnaDestra() {
    boxScheda.replaceChildren(...(scheda ? scheda.campi.map((c) => h("div", { class: mostraVeri ? c.origine : "neutro" }, h("b", {}, `${c.nome}${mostraVeri ? ` · ${sc.origini[c.origine].nome}` : ""}`), c.valore, mostraVeri ? h("div", {}, c.segnale) : null)) : []));
    boxRiepilogo.replaceChildren(...(scheda && mostraVeri ? [h("div", {}, h("b", {}, scheda.riepilogo))] : []));
    const conVer = s.revisore;
    // nel «Decidi tu» la revisione sta in cima alla finestra 4
    if (conVer && destra.firstChild !== titoloVer) destra.prepend(titoloVer, boxVer);
    if (!conVer && destra.lastChild !== boxVer) destra.append(titoloVer, boxVer);
    titoloVer.classList.toggle("nascosto", !conVer);
    boxVer.classList.toggle("nascosto", !conVer);
    if (conVer) boxVer.replaceChildren(...(correzione
      ? [...correzione.risultati.map((r) => h("div", { class: r.giusto ? "ok" : "male" }, r.testo)), h("div", { class: correzione.esito.tipo === "ok" ? "ok" : correzione.esito.tipo === "male" ? "male" : "avviso" }, h("b", {}, correzione.esito.testo))]
      : [h("div", {}, E.verifica_attesa)]));
  }
  function disegnaRevisione() {
    boxRevisione.replaceChildren(...(scheda ? scheda.campi.map((c) => {
      if (c.origine === "sconosciuto") return h("div", { class: "ra-campo" }, h("b", {}, c.nome), h("span", { class: "ra-nota" }, E.non_so_campo));
      const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { campo: c.nome }), onchange: (e) => etichetta(c.id, e.target.value) },
        h("option", { value: "" }, E.scegli), ...ETICHETTABILI.map((o) => h("option", { value: o }, `${sc.origini[o].simbolo} ${sc.origini[o].nome}`)));
      sel.value = s.etichette[c.id] || "";
      return h("div", { class: "ra-campo" }, h("b", {}, c.nome), sel);
    }) : []));
  }
  function aggiornaComandi() {
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    for (const g of s.comandi) comandi.append(gruppi[g]);
    nessuno.classList.toggle("nascosto", s.comandi.length > 0);
    inFonti.value = String(s.fonti); valFonti.textContent = String(s.fonti);
    inNonSo.inp.checked = s.non_so; inCit.inp.checked = s.citazioni;
    segAgente.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.agente)));
    disegnaRevisione();
  }
  function disegnaFermo(pieno) {
    scheda = arricchisci(sc, s);
    mostraVeri = !s.revisore || !!correzione;
    disegnaDocs();
    V.gFili.replaceChildren();
    V.gettone.setAttribute("opacity", "0");
    scheda.campi.forEach((c, i) => (pieno ? rigaPiena(i, c) : rigaVuota(i)));
    scriviConteggi(pieno ? scheda.conteggi : { verificato: 0, ipotesi: 0, inventato: 0, sconosciuto: 0 }, !mostraVeri);
    if (pieno && scheda.falsa) mostraFalsa(false);
    disegnaDestra();
    aggiornaComandi();
  }
  function mostraFalsa(animata) {
    const d = V.docs[3];
    d.g.setAttribute("opacity", "1");
    const lavori = [];
    scheda.campi.forEach((c, i) => {
      if (!c.falsa) return;
      const tr = kit.tracciato(segmentiFalsa(i));
      const p = s_("path", { d: tr.d, fill: "none", stroke: C("errore"), "stroke-width": 2, "stroke-dasharray": "6 5", opacity: 0.8 });
      V.gFili.append(p);
      if (animata) lavori.push(R.traccia(p, tr.lunghezza, { durata: D.media }));
    });
    if (animata) lavori.push(R.anima(d.g, [{ opacity: 0, translate: "-12px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }));
    return Promise.all(lavori).then((x) => x.every(Boolean));
  }

  // ------------------------------------------------ animazioni
  /** Comparsa con scala centrata su un gruppo messo al suo posto con l'attributo transform (traslazione). */
  function comparsaScala(el, da, o = {}) {
    const t = kit.traslazioneDi(el.getAttribute("transform") || "");
    if (!t) throw new Error("comparsaScala: transform non di sola traslazione");
    el.style.setProperty("transform-box", "fill-box");
    el.style.setProperty("transform-origin", `calc(50% + ${t.x}px) calc(50% + ${t.y}px)`);
    const fot = o.opacita ? [{ opacity: 0, scale: String(da) }, { opacity: 1, scale: "1" }] : [{ scale: String(da) }, { scale: "1" }];
    return R.anima(el, fot, { durata: o.durata ?? D.breve * 1.6, curva: o.curva || kit.CURVE.rimbalzo, mantieni: false }).then((ok) => { el.style.removeProperty("transform-origin"); el.style.removeProperty("transform-box"); if (o.opacita) el.setAttribute("opacity", "1"); return ok; });
  }
  async function arricchimento() {
    R.annulla();
    disegnaFermo(false);
    const disponibili = V.docs.filter((d, i) => !d.falsa && i < s.fonti);
    await Promise.all(disponibili.map((d) => R.pulsa(d.fondo, { scala: 1.04 })));
    if (!(await R.pulsa(V.agente, { scala: 1.12 }))) return false;
    const conta = { verificato: 0, ipotesi: 0, inventato: 0, sconosciuto: 0 };
    for (let i = 0; i < scheda.campi.length; i++) {
      const c = scheda.campi[i];
      // in revisione il gettone parte sempre dall'agente: il revisore vede la scheda, non come e' stata costruita
      const d = c.doc && mostraVeri ? sc.documenti.findIndex((x) => x.id === c.doc) : null;
      const tr = kit.tracciato(segmentiViaggio(i, d));
      V.gettone.setAttribute("fill", C(mostraVeri ? RUOLO[c.origine] : "agente", mostraVeri && c.origine === "sconosciuto" ? "testo" : "tinta"));
      V.gettone.setAttribute("opacity", "1");
      if (!(await R.viaggia(V.gettone, tr, { durata: TM.ms_viaggio * (d === null ? 0.6 : 1) }))) return false;
      V.gettone.setAttribute("opacity", "0");
      rigaPiena(i, c);
      const x = V.righe[i];
      if (!(await R.anima(x.valore, [{ opacity: 0, translate: "-8px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media * 0.6 }))) return false;
      if (!(await comparsaScala(x.luce, 0.3))) return false;
      if (c.origine === "inventato" && mostraVeri) R.scuoti(x.luce, { ampiezza: 4 });
      if (mostraVeri) {
        conta[c.origine] += 1;
        V.conteggi[c.origine].etc.textContent = testoConteggio(sc, c.origine, conta[c.origine]);
        R.contatore(V.conteggi[c.origine].num, conta[c.origine] - 1, conta[c.origine], { durata: D.breve });
      }
    }
    if (scheda.falsa && !(await mostraFalsa(true))) return false;
    return true;
  }
  function cambia(diff) {
    Object.assign(s, diff);
    correzione = null;
    s.verificato = false;
    return arricchimento();
  }
  function etichetta(id, valore) {
    const e = { ...s.etichette };
    if (valore) e[id] = valore; else delete e[id];
    s.etichette = e;
    s.verificato = false;
    if (correzione) { correzione = null; disegnaFermo(true); } else disegnaDestra();
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    const corr = correggi(sc, s, s.etichette);
    correzione = null;
    disegnaFermo(true);
    boxVer.replaceChildren();
    // i semafori veri si riaccendono uno alla volta; il campo diventa verde o rosso secondo la tua etichetta
    mostraVeri = true;
    for (let i = 0; i < scheda.campi.length; i++) {
      const c = scheda.campi[i];
      luce(i, c.origine, false);
      if (!(await comparsaScala(V.righe[i].luce, 0.3))) return false;
      const r = corr.risultati.find((q) => q.id === c.id);
      if (r) {
        V.righe[i].fondo.setAttribute("fill", C(r.giusto ? "ok" : "errore", "chiaro"));
        V.righe[i].fondo.setAttribute("stroke", C(r.giusto ? "ok" : "errore", "testo"));
        boxVer.append(h("div", { class: r.giusto ? "ok" : "male" }, r.testo));
        if (!r.giusto) R.scuoti(V.righe[i].fondo);
      }
      if (!(await R.attendi(D.breve))) return false;
    }
    correzione = corr;
    disegnaFermo(true);
    return true;
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!Array.isArray(nuovo.comandi)) throw new Error("stato_animazione: comandi deve essere un elenco");
    for (const g of nuovo.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    controllaStato(sc, nuovo);
    for (const [id, v] of Object.entries(nuovo.etichette || {})) {
      if (!sc.campi.some((c) => c.id === id)) throw new Error(`stato_animazione: campo sconosciuto «${id}»`);
      if (!ETICHETTABILI.includes(v)) throw new Error(`stato_animazione: etichetta sconosciuta «${v}»`);
    }
    Object.assign(s, nuovo, { comandi: [...nuovo.comandi], etichette: { ...(nuovo.etichette || {}) } });
    correzione = s.verificato ? correggi(sc, s, s.etichette) : null;
    // ingresso del passo: l'agente riempie la scheda campo per campo
    arricchimento();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, cambia, etichetta, controlla, scheda: () => arricchisci(sc, s) },
  };
}
