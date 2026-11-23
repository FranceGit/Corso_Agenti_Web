// Lezione interattiva "LLM come giudice e revisione umana" (P7.4), con il kit delle animazioni (contesto.kit, carta di
// stile docs/CARTA_STILE_ANIMAZIONI.md). Due bozze, A e B, sono due schede ai lati: la lunghezza si vede (una barra
// ogni sette parole, le frasi di cortesia vuote sono barre tratteggiate). Al centro il giudice LLM e la bilancia: per
// ogni voce della rubrica i voti volano nei piatti, che scendono o salgono; i bias aggiungono peso (chi è letto per
// primo, la lunghezza, lo stesso modello del giudice). «Inverti l'ordine» scambia le schede; la doppia valutazione
// pesa nei due ordini e, se non coincidono, il caso va a una persona. La calibrazione è una nuvola di 50 punti
// (giudice contro esperti) che si stringe con la rubrica scomposta. «Decidi tu»: la contromisura per ogni problema.
// Testi e numeri dallo scenario; i punti della calibrazione vengono da un generatore deterministico con seme fisso.

const COMPONENTE = "giudice_bias";
const PASSI = ["coppia", "posizione", "lunghezza", "calibra", "decidi"];
const ORDINI = ["AB", "BA"];
const RUBRICHE = ["vaga", "scomposta"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28 };
const ALTRA = { A: "B", B: "A" };
const PARK = { m: 2147483647, a: 16807 };

const STILE = `
.lz-${COMPONENTE} .gb-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .gb-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .gb-scelta { display: grid; gap: 3px; margin: 3px 0; font-size: 14px; }
.lz-${COMPONENTE} .gb-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .gb-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .gb-righe .giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .gb-righe .quasi { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .gb-righe .sbagliato, .lz-${COMPONENTE} .gb-righe .vuoto { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .gb-bozza { font-size: 14px; padding: 6px 10px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); border-radius: 0 8px 8px 0; margin: 4px 0; }
.lz-${COMPONENTE} .gb-bozza b { color: var(--ka-agente-testo); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const tondo = (x) => Math.round(x * 100) / 100;
export function coppiaDi(sc, id) {
  const c = sc.coppie.find((x) => x.id === id);
  if (!c) throw new Error(`coppia sconosciuta: ${id}`);
  return c;
}
/** Qualità di una risposta secondo gli esperti: media dei voti della rubrica. */
export function qualita(sc, risposta) {
  return sc.voci.reduce((t, v) => t + risposta.voti[v.id], 0) / sc.voci.length;
}
export function parole(sc, s, coppia, lettera) {
  return coppia[lettera].parole + (lettera === "B" ? s.imbottitura * sc.parametri.parole_frase_riempimento : 0);
}
/** Spinte dei bias su una risposta (A/B) letta per prima o per seconda. */
export function spinte(sc, s, coppia, lettera, primo) {
  const P = sc.parametri;
  const n = parole(sc, s, coppia, lettera);
  const posizione = primo ? P.bias_posizione : 0;
  const lunghezza = s.regola_lunghezza ? 0 : P.bias_lunghezza_parola * n;
  const auto = !s.giudice_diverso && lettera === sc.stesso_modello ? P.bias_auto : 0;
  return { posizione, lunghezza, auto, totale: posizione + lunghezza + auto, parole: n };
}
/** Un giudizio del giudice simulato con un ordine di lettura ("AB" o "BA"). */
export function giudizio(sc, s, coppia, ordine) {
  const primo = ordine[0];
  const out = { punti: {}, spinte: {}, qualita: {} };
  for (const l of ["A", "B"]) {
    out.qualita[l] = qualita(sc, coppia[l]);
    out.spinte[l] = spinte(sc, s, coppia, l, l === primo);
    out.punti[l] = out.qualita[l] + out.spinte[l].totale;
  }
  out.diff = out.punti.A - out.punti.B;
  out.vincitore = Math.abs(out.diff) < sc.parametri.pari ? "pari" : out.diff > 0 ? "A" : "B";
  return out;
}
/** Verdetto: un giudizio, oppure con la doppia valutazione due giudizi in ordini opposti («incerto» se non coincidono). */
export function verdetto(sc, s, coppia) {
  if (!s.doppia) return giudizio(sc, s, coppia, s.ordine).vincitore;
  const v1 = giudizio(sc, s, coppia, "AB").vincitore;
  const v2 = giudizio(sc, s, coppia, "BA").vincitore;
  return v1 === v2 ? v1 : "incerto";
}
export function esperti(sc, coppia) {
  const d = qualita(sc, coppia.A) - qualita(sc, coppia.B);
  return Math.abs(d) < sc.parametri.pari ? "pari" : d > 0 ? "A" : "B";
}
/** Quali bias decidono il verdetto (confronto con il verdetto senza quel bias). */
export function segnali(sc, s, coppia) {
  const v = verdetto(sc, s, coppia);
  const inv = { ...s, ordine: ALTRA[s.ordine[0]] + s.ordine[0] };
  return {
    posizione: !s.doppia && giudizio(sc, s, coppia, s.ordine).vincitore !== giudizio(sc, inv, coppia, inv.ordine).vincitore,
    lunghezza: !s.regola_lunghezza && v !== verdetto(sc, { ...s, regola_lunghezza: true }, coppia),
    auto: !s.giudice_diverso && v !== verdetto(sc, { ...s, giudice_diverso: true }, coppia),
    esperti: v !== "incerto" && v !== esperti(sc, coppia),
  };
}
/** Motivo del giudice: la voce della rubrica con il vantaggio più grande del vincitore. */
export function motivo(sc, coppia, v) {
  const T = sc.testi;
  if (v === "pari") return T.rationale_pari;
  if (v === "incerto") return T.rationale_incerto;
  let migliore = null, scarto = 0;
  for (const voce of sc.voci) {
    const d = coppia[v].voti[voce.id] - coppia[ALTRA[v]].voti[voce.id];
    if (d > scarto) { scarto = d; migliore = voce; }
  }
  return migliore ? riempi(T.rationale, { vincente: v, voce: migliore.nome }) : riempi(T.rationale_vuoto, { vincente: v });
}
/** Confronto a coppie: la nuova versione (A) contro quella in uso (B) su tutte le coppie. */
export function vittorie(sc, s) {
  const c = { nuova: 0, vecchia: 0, pari: 0, incerte: 0 };
  const per = sc.coppie.map((cp) => {
    const v = verdetto(sc, s, cp);
    if (v === "A") c.nuova += 1; else if (v === "B") c.vecchia += 1; else if (v === "pari") c.pari += 1; else c.incerte += 1;
    return { id: cp.id, v };
  });
  const tot = sc.coppie.length;
  return { ...c, tot, per, tasso: Math.round((c.nuova / tot) * 100) };
}
/** Casi illustrativi deterministici (generatore di Park-Miller con seme fisso): voto esperti e voto del giudice. */
export function calibrazione(sc, rubrica) {
  const C = sc.calibrazione;
  const R = C[rubrica];
  if (!R) throw new Error(`rubrica sconosciuta «${rubrica}»`);
  const max = sc.parametri.voto_max;
  let x = C.seme;
  const u = () => { x = (x * PARK.a) % PARK.m; return x / PARK.m; };
  const punti = [];
  for (let i = 0; i < C.casi; i++) {
    const esp = 1 + (max - 1) * u();
    const rum = (u() * 2 - 1) * R.rumore;
    const giu = Math.min(max, Math.max(1, esp + R.ottimismo + rum));
    punti.push({ esperti: tondo(esp), giudice: tondo(giu), accordo: Math.abs(giu - esp) <= C.tolleranza });
  }
  const accordo = Math.round((punti.filter((p) => p.accordo).length / punti.length) * 100);
  const media = (k) => tondo(punti.reduce((t, p) => t + p[k], 0) / punti.length);
  return { punti, accordo, media_giudice: media("giudice"), media_esperti: media("esperti") };
}
/** Lavoro della revisione umana: campione (percentuale delle risposte del giorno) + casi segnalati. */
export function revisione(sc, campione) {
  const P = sc.parametri;
  const n = Math.round((P.risposte_giorno * campione) / 100);
  const totale = n + P.segnalati_giorno;
  return { campione: n, segnalati: P.segnalati_giorno, totale, ore: Math.round(((totale * P.minuti_revisione) / 60) * 10) / 10 };
}
/** Riscontro del «Decidi tu» sulle contromisure (giusto, quasi, sbagliato). */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.contromisure.find((c) => c.id === id).nome;
  const righe = sc.ordine_situazioni.map((id, i) => {
    const sit = sc.situazioni.find((x) => x.id === id);
    if (!sit) throw new Error(`situazione sconosciuta: ${id}`);
    const scelta = s.scelte[id] || "";
    const esito = !scelta ? "vuoto" : scelta === sit.migliore ? "giusto" : sit.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(sit.migliore), spiega: sit.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    slot: [8, 380],
    carta: { y: 44, w: 212, testa: 32, riga: 15, barra_h: 8, parole_per_riga: 7, fondo: 10, auto_h: 22 },
    etichetta_slot_y: 30,
    giudice: { x: 300, y: 50, r: 20, etichetta_y: 88 },
    bilancia: { x: 300, y: 116, braccio: 50, filo: 20, piatto: 22, max_gradi: 12, gradi_per_punto: 18, numero: 34 },
    verdetto_y: [200, 222, 244],
    rubrica: { x: 8, y: 268, w: 140, h: 44, gap: 8 },
    sotto: { x: 8, y: 320, quadro: 22, gap: 5 },
    banda: { x: 8, y: 360, w: 584, h: 72 },
    grafico: { x0: 70, x1: 320, y0: 56, y1: 300 },
    pannello: { x: 344, y: 44, w: 248, h: 306 },
    situazione: { x: 8, y: 8, w: 584, h: 64, gap: 4, pillola_w: 168 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    carta: { max: F.carta.w - 16, px: PX.testo },
    centro: { max: F.slot[1] - (F.slot[0] + F.carta.w) - 12, px: PX.testo },
    voce: { max: F.rubrica.w - 32, px: PX.testo },
    pannello: { max: F.pannello.w - 24, px: PX.testo },
    situazione: { max: F.situazione.w - F.situazione.pillola_w - 70, righe: 3, px: PX.testo },
  };
}
/** Righe (barre) della scheda di una risposta: una ogni parole_per_riga parole; le frasi vuote hanno le loro barre. */
export function barre(sc, s, coppia, lettera) {
  const K = F.carta.parole_per_riga;
  const vere = Math.ceil(coppia[lettera].parole / K);
  const vuote = lettera === "B" ? Math.ceil((s.imbottitura * sc.parametri.parole_frase_riempimento) / K) : 0;
  return { vere, vuote, tot: vere + vuote };
}
export function altezzaCarta(sc, s, coppia, lettera, conAuto) {
  const C = F.carta;
  return C.testa + barre(sc, s, coppia, lettera).tot * C.riga + C.fondo + (conAuto ? C.auto_h : 0);
}
/** Inclinazione della bilancia (gradi, positivo = scende il piatto destro): il piatto più pesante scende. */
export function inclinazione(sc, s, coppia, g) {
  const B = F.bilancia;
  const sin = s.ordine[0], des = ALTRA[sin];
  const peso = g.punti[des] - g.punti[sin];
  return Math.max(-B.max_gradi, Math.min(B.max_gradi, peso * B.gradi_per_punto));
}
export const riquadroVoce = (i) => ({ x: F.rubrica.x + i * (F.rubrica.w + F.rubrica.gap), y: F.rubrica.y, w: F.rubrica.w, h: F.rubrica.h });
export const riquadroSituazione = (i) => ({ x: F.situazione.x, y: F.situazione.y + i * (F.situazione.h + F.situazione.gap), w: F.situazione.w, h: F.situazione.h });
export function puntoGrafico(sc, esp, giu) {
  const G = F.grafico, max = sc.parametri.voto_max;
  return { x: G.x0 + ((esp - 1) / (max - 1)) * (G.x1 - G.x0), y: G.y1 - ((giu - 1) / (max - 1)) * (G.y1 - G.y0) };
}
export function geometriaEtichette(sc, kit) {
  const out = [];
  const E = sc.etichette;
  F.slot.forEach((x, i) => out.push({ id: `slot_${i}`, x: x + 4, y: F.etichetta_slot_y, anchor: "start", testo: E[i === 0 ? "letta_prima" : "letta_seconda"], px: PX.testo, vista: "coppia" }));
  for (const k of ["giudice", "giudice_diverso"]) out.push({ id: k, gruppo: k, alt: "giudice", x: F.giudice.x, y: F.giudice.etichetta_y, anchor: "middle", testo: E[`nome_${k}`], px: PX.testo, grassetto: true, vista: "coppia" });
  sc.voci.forEach((v, i) => out.push({ id: `voce_${v.id}`, x: riquadroVoce(i).x + 10, y: riquadroVoce(i).y + 19, anchor: "start", testo: v.breve, px: PX.testo, grassetto: true, vista: "coppia", riquadro: riquadroVoce(i) }));
  // calibrazione
  const G = F.grafico;
  for (let v = 1; v <= sc.parametri.voto_max; v++) {
    const p = puntoGrafico(sc, v, v);
    out.push({ id: `tacca_x_${v}`, x: p.x, y: G.y1 + 20, anchor: "middle", testo: String(v), px: PX.testo, vista: "calibra" });
    out.push({ id: `tacca_y_${v}`, x: G.x0 - 10, y: p.y + 5, anchor: "end", testo: String(v), px: PX.testo, vista: "calibra" });
  }
  out.push({ id: "asse_x", x: (G.x0 + G.x1) / 2, y: G.y1 + 42, anchor: "middle", testo: E.asse_esperti, px: PX.testo, grassetto: true, vista: "calibra" });
  out.push({ id: "asse_y", x: 16, y: G.y0 - 18, anchor: "start", testo: E.asse_giudice, px: PX.testo, grassetto: true, vista: "calibra" });
  const P = F.pannello;
  out.push({ id: "accordo_titolo", x: P.x + 12, y: P.y + 26, anchor: "start", testo: E.accordo, px: PX.testo, grassetto: true, vista: "calibra", riquadro: P });
  out.push({ id: "persone_titolo", x: P.x + 12, y: P.y + 150, anchor: "start", testo: E.persone, px: PX.testo, grassetto: true, vista: "calibra", riquadro: P });
  out.push({ id: "nota_numeri", x: P.x + 12, y: P.y + P.h - 14, anchor: "start", testo: E.nota_numeri, px: PX.testo, vista: "calibra", riquadro: P });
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
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const num = (x, d = 1) => x.toLocaleString(sc.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  const nomeVerdetto = (v) => (v === "pari" ? T.verdetto_pari : v === "incerto" ? T.verdetto_incerto : riempi(T.verdetto_vince, { lettera: v, versione: sc.versioni[v] }));
  const corto = (v) => (v === "pari" ? E.pari : v === "incerto" ? E.incerto : riempi(E.vince, { lettera: v }));

  const s = { passo: PASSI[0], coppia: sc.coppie[0].id, ordine: "AB", imbottitura: 0, doppia: false, regola_lunghezza: false, giudice_diverso: false, rubrica: "vaga", campione: sc.campione.valori[0], scelte: {} };
  let pesato = false;
  let verificato = false;
  let calibrato = false;
  let esito = null;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const intDoppia = interruttore(E.doppia, (v) => { s.doppia = v; pesa(); });
  const intRegola = interruttore(E.regola_lunghezza, (v) => { s.regola_lunghezza = v; pesa(); });
  const intDiverso = interruttore(E.giudice_diverso, (v) => { s.giudice_diverso = v; pesa(); });
  const imb = [];
  for (let n = sc.imbottitura.min; n <= sc.imbottitura.max; n++) imb.push(n);
  const segImb = segmentato(sc.imbottitura.etichetta, imb, (n) => String(n), (n) => { s.imbottitura = n; pesa(); });
  const segRubrica = segmentato(E.rubrica, RUBRICHE, (v) => E[`rubrica_${v}`], (v) => { s.rubrica = v; disegnaCalibrazione(true); });
  const segCampione = segmentato(sc.campione.etichetta, sc.campione.valori, (n) => riempi(T.formato_campione, { n }), (n) => { s.campione = n; disegnaCalibrazione(false); });
  const gruppi = {
    coppia: h("div", { class: "gb-gruppo" }, btn(E.avvia, () => pesa(), true), btn(E.tutte, () => contaVittorie())),
    posizione: h("div", { class: "gb-gruppo" }, btn(E.avvia, () => pesa(), true), btn(E.inverti, () => inverti()), intDoppia.nodo),
    lunghezza: h("div", { class: "gb-gruppo" }, segImb.nodo, intRegola.nodo, intDiverso.nodo, btn(E.avvia, () => pesa(), true)),
    calibra: h("div", { class: "gb-gruppo" }, btn(E.avvia, () => disegnaCalibrazione(true, true), true), segRubrica.nodo, segCampione.nodo),
    decidi: h("div", { class: "gb-gruppo" }),
  };
  const tendine = {};
  sc.ordine_situazioni.forEach((id, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.contromisure.map((c) => h("option", { value: c.id }, c.nome)));
    tendine[id] = sel;
    gruppi.decidi.append(h("label", { class: "gb-scelta" }, h("span", {}, riempi(E.problema_n, { n: i + 1 })), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => controlla(), true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (filtro, extra = {}) => geo.filter(filtro).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), ...extra }, e.testo));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const V = {};

  // --- schede delle due bozze (si ridisegnano a ogni cambio)
  V.carte = { A: s_("g", {}), B: s_("g", {}) };
  V.slot = s_("g", {}, ...etId("slot_0", { fill: C("tenue") }), ...etId("slot_1", { fill: C("tenue") }));
  // --- giudice
  const Gd = F.giudice;
  V.testaGiudice = s_("circle", { cx: Gd.x, cy: Gd.y, r: Gd.r, fill: C("agente") });
  V.giudice = s_("g", {}, V.testaGiudice,
    s_("circle", { cx: Gd.x - 7, cy: Gd.y - 4, r: 3, fill: C("carta") }), s_("circle", { cx: Gd.x + 7, cy: Gd.y - 4, r: 3, fill: C("carta") }),
    s_("path", { d: `M${Gd.x - 8},${Gd.y + 8} h16`, stroke: C("carta"), "stroke-width": 2.5, "stroke-linecap": "round" }));
  V.nomeGiudice = { giudice: s_("g", {}, ...etId("giudice", { fill: C("agente", "testo") })), giudice_diverso: s_("g", {}, ...etId("giudice_diverso", { fill: C("identita_2", "testo") })) };
  // --- bilancia
  const B = F.bilancia;
  V.trave = s_("g", {}, s_("line", { x1: B.x - B.braccio, y1: B.y, x2: B.x + B.braccio, y2: B.y, stroke: C("inchiostro"), "stroke-width": 5, "stroke-linecap": "round" }));
  V.trave.style.setProperty("transform-box", "view-box");
  V.trave.style.setProperty("transform-origin", `${B.x}px ${B.y}px`);
  const piatto = (lato) => {
    const x = B.x + lato * B.braccio;
    const g = s_("g", {}, s_("line", { x1: x, y1: B.y, x2: x, y2: B.y + B.filo, stroke: C("tenue"), "stroke-width": 1.5 }),
      s_("path", { d: `M${x - B.piatto},${B.y + B.filo} q${B.piatto},18 ${2 * B.piatto},0 z`, fill: C("neutro", "chiaro"), stroke: C("inchiostro"), "stroke-width": 2 }));
    const lettera = tx({ x, y: B.y + B.filo + 13, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, "");
    const punti = tx({ x, y: B.y + B.filo + B.numero, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, "");
    g.append(lettera, punti);
    return { g, lettera, punti, x };
  };
  V.piatti = [piatto(-1), piatto(1)];
  V.bilancia = s_("g", {}, s_("line", { x1: B.x, y1: Gd.etichetta_y + 8, x2: B.x, y2: B.y + 46, stroke: C("tenue"), "stroke-width": 3 }), s_("path", { d: `M${B.x - 16},${B.y + 50} h32 l-6,-6 h-20 z`, fill: C("tenue") }), V.trave, ...V.piatti.map((p) => p.g));
  V.verdetti = s_("g", {});
  // --- rubrica
  V.voci = sc.voci.map((v, i) => {
    const r = riquadroVoce(i);
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    const voti = tx({ x: r.x + 10, y: r.y + 37, "font-size": PX.testo, "font-weight": 500, fill: C("tenue") }, "");
    const segno = s_("g", {});
    return { g: s_("g", {}, box, ...etId(`voce_${v.id}`), voti, segno), box, voti, segno, r };
  });
  V.sotto = s_("g", {});
  V.volanti = s_("g", {});
  V.vistaCoppia = s_("g", {}, V.slot, V.carte.A, V.carte.B, V.bilancia, V.giudice, ...Object.values(V.nomeGiudice), V.verdetti, ...V.voci.map((x) => x.g), V.sotto, V.volanti);

  // --- calibrazione
  const G = F.grafico;
  const P = F.pannello;
  const tol = sc.calibrazione.tolleranza;
  const banda = [puntoGrafico(sc, 1, 1 + tol), puntoGrafico(sc, sc.parametri.voto_max - tol, sc.parametri.voto_max), puntoGrafico(sc, sc.parametri.voto_max, sc.parametri.voto_max), puntoGrafico(sc, sc.parametri.voto_max, sc.parametri.voto_max - tol), puntoGrafico(sc, 1 + tol, 1), puntoGrafico(sc, 1, 1)];
  V.puntiCal = s_("g", {});
  V.accordo = tx({ x: P.x + 12, y: P.y + 64, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "");
  V.medie = tx({ x: P.x + 12, y: P.y + 92, "font-size": PX.testo, "font-weight": 500, fill: C("tenue") }, "");
  V.medie2 = tx({ x: P.x + 12, y: P.y + 112, "font-size": PX.testo, "font-weight": 500, fill: C("tenue") }, "");
  V.persone = [0, 1, 2].map((k) => tx({ x: P.x + 12, y: P.y + 174 + k * 22, "font-size": PX.testo, "font-weight": k === 2 ? 700 : 500, fill: C("inchiostro") }, ""));
  V.vistaCalibra = s_("g", {},
    s_("rect", { x: G.x0, y: G.y0, width: G.x1 - G.x0, height: G.y1 - G.y0, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }),
    s_("polygon", { points: banda.map((p) => `${p.x},${p.y}`).join(" "), fill: C("ok", "chiaro") }),
    s_("line", { x1: G.x0, y1: G.y1, x2: G.x1, y2: G.y0, stroke: C("ok", "testo"), "stroke-width": 1.5, "stroke-dasharray": "5 4" }),
    ...geo.filter((e) => e.vista === "calibra" && !e.riquadro).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: e.grassetto ? C("inchiostro") : C("tenue") }, e.testo)),
    V.puntiCal,
    s_("rect", { x: P.x, y: P.y, width: P.w, height: P.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }),
    ...etId("accordo_titolo"), V.accordo, V.medie, V.medie2, ...etId("persone_titolo"), ...V.persone, ...etId("nota_numeri", { fill: C("tenue") }));
  V.cal = calibrazione(sc, s.rubrica).punti.map(() => {
    const c = s_("circle", { cx: 0, cy: 0, r: 4.5, fill: C("neutro") });
    V.puntiCal.append(c);
    return c;
  });

  // --- decidi
  V.situazioni = sc.ordine_situazioni.map((id, i) => {
    const q = sc.situazioni.find((x) => x.id === id);
    const r = riquadroSituazione(i);
    const righe = kit.aCapoPx(q.testo, PX.testo, limiti().situazione.max);
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const pillola = s_("g", {});
    const segno = s_("g", {});
    const g = s_("g", {}, box, s_("circle", { cx: r.x + 22, cy: r.y + r.h / 2, r: 13, fill: C("inchiostro") }),
      tx({ x: r.x + 22, y: r.y + r.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, String(i + 1)),
      tx({ x: r.x + 46, y: r.y + (r.h - righe.length * PX.testo * kit.TIPO.interlinea) / 2 + 13, "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro") }, righe), pillola, segno);
    return { id, g, box, pillola, segno, r };
  });
  V.vistaDecidi = s_("g", {}, ...V.situazioni.map((x) => x.g));

  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.banda = s_("g", {});
  cam.append(V.vistaCoppia, V.vistaCalibra, V.vistaDecidi, V.bandaFondo, V.banda);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.banda.replaceChildren();
    V.bandaFondo.style.setProperty("stroke", ruolo && ruolo !== "neutro" ? C(ruolo) : C("linea"));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max);
    if (righe.length > L.righe) throw new Error(`banda: «${testo}» supera ${L.righe} righe`);
    V.banda.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 41 : 30), "font-size": L.px, "font-weight": 500, fill: C("inchiostro") }, righe));
    R.anima(V.banda, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  const coppia = () => coppiaDi(sc, s.coppia);
  const mostraAuto = () => s.passo === "lunghezza" && !s.giudice_diverso;
  function disegnaCarta(lettera) {
    const cp = coppia();
    const g = V.carte[lettera];
    g.replaceChildren();
    const slot = s.ordine.indexOf(lettera);
    const x = F.slot[slot], y = F.carta.y, w = F.carta.w;
    const auto = mostraAuto() && lettera === sc.stesso_modello;
    const hh = altezzaCarta(sc, s, cp, lettera, auto);
    const nuova = lettera === "A";
    g.append(s_("rect", { x: 0, y: 0, width: w, height: hh, rx: 12, fill: C("carta"), stroke: C(nuova ? "agente" : "neutro"), "stroke-width": 2 }),
      s_("circle", { cx: 18, cy: 16, r: 11, fill: C(nuova ? "agente" : "neutro", "testo") }),
      tx({ x: 18, y: 21, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, lettera),
      tx({ x: 36, y: 21, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, sc.versioni[lettera]));
    const b = barre(sc, s, cp, lettera);
    const K = F.carta;
    for (let i = 0; i < b.tot; i++) {
      const vuota = i >= b.vere;
      const lung = (i === b.vere - 1 && !vuota) || (vuota && i === b.tot - 1) ? 0.55 : 0.92;
      g.append(s_("rect", { x: 10, y: K.testa + i * K.riga, width: (w - 20) * lung, height: K.barra_h, rx: 4, fill: vuota ? C("avviso", "chiaro") : C("linea"), stroke: vuota ? C("avviso") : "none", "stroke-dasharray": vuota ? "4 3" : null, "stroke-width": 1.2 }));
    }
    if (auto) g.append(tx({ x: 10, y: hh - 12, "font-size": PX.testo, "font-weight": 500, fill: C("identita_2", "testo") }, E.stesso_modello));
    R.posiziona(g, { x, y });
    return g;
  }
  function etichettePiatti() {
    V.piatti[0].lettera.textContent = s.ordine[0];
    V.piatti[1].lettera.textContent = s.ordine[1];
  }
  function trave(gradi, anima) {
    const Bd = F.bilancia;
    const rad = (gradi * Math.PI) / 180;
    const dy = Bd.braccio * Math.sin(rad);
    const prima = Number.parseFloat(V.trave.style.getPropertyValue("rotate")) || 0;
    if (!anima) {
      V.trave.style.setProperty("rotate", `${gradi}deg`);
      R.posiziona(V.piatti[0].g, { x: 0, y: -dy });
      R.posiziona(V.piatti[1].g, { x: 0, y: dy });
      return Promise.resolve(true);
    }
    const dyPrima = Bd.braccio * Math.sin((prima * Math.PI) / 180);
    return Promise.all([
      R.anima(V.trave, [{ rotate: `${prima}deg` }, { rotate: `${gradi}deg` }], { durata: D.lunga, curva: kit.CURVE.rimbalzo }),
      R.anima(V.piatti[0].g, [{ transform: `translate(0px, ${-dyPrima}px)` }, { transform: `translate(0px, ${-dy}px)` }], { durata: D.lunga, curva: kit.CURVE.rimbalzo }),
      R.anima(V.piatti[1].g, [{ transform: `translate(0px, ${dyPrima}px)` }, { transform: `translate(0px, ${dy}px)` }], { durata: D.lunga, curva: kit.CURVE.rimbalzo }),
    ]).then((v) => { V.trave.style.setProperty("rotate", `${gradi}deg`); return v.every(Boolean); });
  }
  function scriviVerdetti(righe) {
    V.verdetti.replaceChildren();
    righe.forEach((r, k) => V.verdetti.append(tx({ x: F.giudice.x, y: F.verdetto_y[k], "text-anchor": "middle", "font-size": r.px || PX.testo, "font-weight": 700, fill: C(r.ruolo, r.ruolo === "inchiostro" ? "tinta" : "testo") }, r.testo)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (verificato) {
        const v = verifica(sc, s);
        figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
        figli.push(h("div", { class: "gb-righe" }, ...v.righe.map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
      return destra.replaceChildren(...figli);
    }
    figli.push(h("div", { class: `esito-scheda ${esito ? esito.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, esito ? esito.testo : E.attesa)));
    if (esito && esito.righe) figli.push(h("div", { class: "gb-righe" }, ...esito.righe.map((r) => h("div", {}, r))));
    if (s.passo !== "calibra") {
      const cp = coppia();
      figli.push(h("h4", {}, cp.nome), h("p", { class: "gb-bozza" }, h("b", {}, `${E.richiesta}: `), cp.richiesta));
      for (const l of ["A", "B"]) figli.push(h("p", { class: "gb-bozza" }, h("b", {}, `${l} · ${sc.versioni[l]}: `), cp[l].testo + (l === "B" && s.imbottitura ? ` ${sc.riempimento.slice(0, s.imbottitura).join(" ")}` : "")));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    intDoppia.inp.checked = s.doppia;
    intRegola.inp.checked = s.regola_lunghezza;
    intDiverso.inp.checked = s.giudice_diverso;
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === String(v))));
    premi(segImb.g, s.imbottitura);
    premi(segRubrica.g, s.rubrica);
    premi(segCampione.g, s.campione);
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  function disegnaGiudice() {
    V.testaGiudice.style.setProperty("fill", s.giudice_diverso ? C("identita_2") : C("agente"));
    V.nomeGiudice.giudice.setAttribute("opacity", s.giudice_diverso ? "0" : "1");
    V.nomeGiudice.giudice_diverso.setAttribute("opacity", s.giudice_diverso ? "1" : "0");
  }
  function disegnaSotto() {
    V.sotto.replaceChildren();
    if (s.passo === "lunghezza" && s.regola_lunghezza) {
      const w = kit.larghezzaStimata(E.regola_scritta, PX.testo, { grassetto: true }) + 20;
      V.sotto.append(s_("rect", { x: F.sotto.x, y: F.sotto.y, width: w, height: 26, rx: 13, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 1.5 }),
        tx({ x: F.sotto.x + 10, y: F.sotto.y + 18, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, E.regola_scritta));
    }
  }
  function fermo() {
    R.annulla();
    V.volanti.replaceChildren();
    esito = null;
    pesato = false;
    calibrato = false;
    const vista = s.passo === "calibra" ? "calibra" : s.passo === "decidi" ? "decidi" : "coppia";
    V.vistaCoppia.style.setProperty("display", vista === "coppia" ? "inline" : "none");
    V.vistaCalibra.style.setProperty("display", vista === "calibra" ? "inline" : "none");
    V.vistaDecidi.style.setProperty("display", vista === "decidi" ? "inline" : "none");
    disegnaCarta("A");
    disegnaCarta("B");
    etichettePiatti();
    trave(0, false);
    V.piatti.forEach((p) => { p.punti.textContent = ""; });
    disegnaGiudice();
    scriviVerdetti([{ testo: E.in_attesa, ruolo: "tenue" }]);
    V.voci.forEach((v) => { v.voti.textContent = ""; v.segno.replaceChildren(); v.box.style.setProperty("stroke", C("linea")); });
    disegnaSotto();
    // calibrazione spenta
    V.cal.forEach((c) => { c.setAttribute("opacity", "0"); R.posiziona(c, puntoGrafico(sc, 1, 1)); });
    V.accordo.textContent = E.trattino;
    V.medie.textContent = "";
    V.medie2.textContent = "";
    scriviPersone();
    segnaSituazioni(null);
    const banda = { coppia: E.banda_coppia, posizione: E.banda_posizione, lunghezza: E.banda_lunghezza, calibra: E.banda_calibra, decidi: E.banda_decidi }[s.passo];
    scriviBanda(banda, "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ il giudice pesa
  async function pesa() {
    aggiornaComandi();
    if (!["coppia", "posizione", "lunghezza"].includes(s.passo)) return;
    R.annulla();
    V.volanti.replaceChildren();
    const gen = R.generazione;
    const cp = coppia();
    disegnaCarta("A");
    disegnaCarta("B");
    disegnaGiudice();
    disegnaSotto();
    etichettePiatti();
    trave(0, false);
    V.piatti.forEach((p) => { p.punti.textContent = ""; });
    V.voci.forEach((v) => { v.voti.textContent = ""; v.segno.replaceChildren(); v.box.style.setProperty("stroke", C("linea")); });
    scriviVerdetti([{ testo: E.legge, ruolo: "agente" }]);
    scriviBanda(T.legge_banda, "agente");
    // il giudice legge: prima la scheda di sinistra, poi quella di destra
    for (const l of s.ordine) {
      if (!(await R.pulsa(V.carte[l].firstChild, { scala: 1.02, durata: D.media }))) return;
    }
    const ordini = s.doppia ? ORDINI : [s.ordine];
    const esiti = [];
    for (const ordine of ordini) {
      const g = giudizio(sc, s, cp, ordine);
      const sin = s.ordine[0], des = ALTRA[sin];
      // voce per voce: i voti volano nei piatti e la bilancia si inclina
      const parziale = { [sin]: 0, [des]: 0 };
      for (let i = 0; i < sc.voci.length; i++) {
        const v = sc.voci[i], vc = V.voci[i];
        vc.box.style.setProperty("stroke", C("agente"));
        vc.voti.textContent = riempi(T.voti_voce, { a: cp.A.voti[v.id], b: cp.B.voti[v.id] });
        const lavori = [sin, des].map((l, k) => {
          const c = s_("circle", { cx: 0, cy: 0, r: 5 + cp[l].voti[v.id], fill: C(l === "A" ? "agente" : "neutro"), opacity: 0.85 });
          const da = { x: vc.r.x + vc.r.w / 2, y: vc.r.y };
          const a = { x: V.piatti[k].x, y: F.bilancia.y + F.bilancia.filo + 6 };
          R.posiziona(c, da);
          V.volanti.append(c);
          return R.viaggia(c, kit.tracciato([{ cubica: [da, { x: da.x, y: da.y - 50 }, { x: a.x, y: a.y - 50 }, a] }]), { durata: D.viaggio * 0.7 }).then((ok) => { c.remove(); return ok; });
        });
        if (!(await Promise.all(lavori)).every(Boolean) || gen !== R.generazione) return;
        parziale[sin] += cp[sin].voti[v.id] / sc.voci.length;
        parziale[des] += cp[des].voti[v.id] / sc.voci.length;
        vc.segno.replaceChildren(s_("path", { d: `M${vc.r.x + vc.r.w - 22},${vc.r.y + 16} l4,4 l8,-9`, fill: "none", stroke: C("ok", "testo"), "stroke-width": 2.5, "stroke-linecap": "round" }));
        V.piatti[0].punti.textContent = num(parziale[sin]);
        V.piatti[1].punti.textContent = num(parziale[des]);
        if (!(await trave(Math.max(-F.bilancia.max_gradi, Math.min(F.bilancia.max_gradi, (parziale[des] - parziale[sin]) * F.bilancia.gradi_per_punto)), true))) return;
      }
      // poi i bias aggiungono il loro peso
      const spintaSin = g.spinte[sin].totale, spintaDes = g.spinte[des].totale;
      if (spintaSin || spintaDes) {
        scriviVerdetti([{ testo: E.bias_pesano, ruolo: "avviso" }]);
        V.piatti[0].punti.textContent = num(g.punti[sin]);
        V.piatti[1].punti.textContent = num(g.punti[des]);
        if (!(await trave(inclinazione(sc, { ...s }, cp, g), true))) return;
      }
      esiti.push({ ordine, v: g.vincitore });
      if (s.doppia && ordine === "AB") { if (!(await R.attendi(D.pausa))) return; }
    }
    if (gen !== R.generazione) return;
    pesato = true;
    const v = verdetto(sc, s, cp);
    const seg = segnali(sc, s, cp);
    const righe = [];
    if (s.doppia) {
      for (const e of esiti) righe.push({ testo: riempi(E.ordine_vince, { ordine: E[`ordine_${e.ordine}`], v: corto(e.v) }), ruolo: "inchiostro" });
      righe.push({ testo: corto(v), ruolo: v === "incerto" ? "avviso" : "ok", px: PX.nome });
    } else {
      righe.push({ testo: corto(v), ruolo: v === "pari" ? "neutro" : "inchiostro", px: PX.nome });
      const bias = seg.posizione ? E.bias_posizione : seg.lunghezza ? E.bias_lunghezza : seg.auto ? E.bias_auto : null;
      if (bias) righe.push({ testo: bias, ruolo: "avviso" });
    }
    scriviVerdetti(righe);
    if (v === "incerto") disegnaPersona();
    const vinc = v === "A" || v === "B" ? V.carte[v].firstChild : null;
    if (vinc) { vinc.style.setProperty("stroke-width", "4"); R.pulsa(V.carte[v], { scala: 1.03 }); }
    const testo = s.doppia && v === "incerto" ? T.incerto_banda : seg.posizione ? T.posizione_banda : seg.lunghezza ? T.lunghezza_banda : seg.auto ? T.auto_banda : riempi(T.vince_banda, { verdetto: nomeVerdetto(v), motivo: motivo(sc, cp, v) });
    scriviBanda(testo, v === "incerto" || seg.posizione || seg.lunghezza || seg.auto ? "avviso" : "ok");
    const g0 = giudizio(sc, s, cp, s.ordine);
    esito = { testo: `${nomeVerdetto(v)}. ${motivo(sc, cp, v)}`, classe: v === "incerto" ? "avviso" : seg.esperti ? "male" : "ok",
      righe: [...["A", "B"].map((l) => riempi(T.punteggio, { lettera: l, qualita: num(g0.qualita[l], 2), spinta: num(g0.spinte[l].totale, 2), totale: num(g0.punti[l], 2) })), riempi(T.esperti, { verdetto: nomeVerdetto(esperti(sc, cp)) })] };
    disegnaDestra();
  }
  function disegnaPersona() {
    const x = F.giudice.x + 50, y = F.verdetto_y[2] - 10;
    const g = s_("g", {}, s_("circle", { cx: x, cy: y - 6, r: 6, fill: C("avviso", "testo") }), s_("path", { d: `M${x - 9},${y + 12} q9,-14 18,0 z`, fill: C("avviso", "testo") }));
    V.verdetti.append(g);
    R.anima(g, [{ opacity: 0, translate: "0px 8px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  async function inverti() {
    if (s.passo !== "posizione") return;
    R.annulla();
    s.ordine = s.ordine === "AB" ? "BA" : "AB";
    // le due schede si scambiano di posto
    const lavori = ["A", "B"].map((l) => {
      const g = V.carte[l];
      const da = kit.traslazioneDi(g.style.getPropertyValue("transform")) || { x: 0, y: 0 };
      const a = { x: F.slot[s.ordine.indexOf(l)], y: F.carta.y };
      return R.viaggia(g, kit.tracciato([{ cubica: [da, { x: da.x, y: da.y + (l === "A" ? -30 : 30) }, { x: a.x, y: a.y + (l === "A" ? -30 : 30) }, a] }]), { durata: D.lunga });
    });
    scriviBanda(T.inverti_banda, "agente");
    if (!(await Promise.all(lavori)).every(Boolean)) return;
    pesa();
  }
  async function contaVittorie() {
    if (s.passo !== "coppia") return;
    R.annulla();
    V.sotto.replaceChildren();
    const gen = R.generazione;
    const w = vittorie(sc, s);
    const Q = F.sotto;
    const testo = tx({ x: Q.x + w.tot * (Q.quadro + Q.gap) + 8, y: Q.y + 17, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, "");
    V.sotto.append(testo);
    let nuove = 0;
    for (let i = 0; i < w.per.length; i++) {
      const v = w.per[i].v;
      const ruolo = v === "A" ? "agente" : v === "B" ? "neutro" : "avviso";
      const x = Q.x + i * (Q.quadro + Q.gap);
      const q = s_("g", {}, s_("rect", { x, y: Q.y, width: Q.quadro, height: Q.quadro, rx: 5, fill: C(ruolo, v === "A" || v === "B" ? "testo" : "chiaro") }),
        tx({ x: x + Q.quadro / 2, y: Q.y + 16, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: v === "A" || v === "B" ? C("carta") : C("avviso", "testo") }, v === "A" || v === "B" ? v : E.simbolo_pari));
      V.sotto.append(q);
      if (v === "A") nuove += 1;
      testo.textContent = riempi(T.tasso_breve, { n: nuove, tot: i + 1 });
      if (!(await R.anima(q, [{ opacity: 0, translate: "0px -12px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return;
    }
    if (gen !== R.generazione) return;
    testo.textContent = riempi(T.tasso_breve_fine, { n: w.nuova, tot: w.tot, tasso: w.tasso });
    const frase = riempi(T.vittorie, w);
    scriviBanda(riempi(T.tasso, { tasso: w.tasso }), "agente");
    esito = { testo: frase, classe: "neutro" };
    disegnaDestra();
  }

  // ------------------------------------------------ calibrazione
  function scriviPersone() {
    const r = revisione(sc, s.campione);
    V.persone[0].textContent = riempi(T.persone_campione, { n: r.campione.toLocaleString(sc.locale), perc: s.campione });
    V.persone[1].textContent = riempi(T.persone_segnalati, { n: r.segnalati });
    V.persone[2].textContent = riempi(T.persone_ore, { ore: num(r.ore) });
  }
  async function disegnaCalibrazione(anima, avvio) {
    aggiornaComandi();
    if (s.passo !== "calibra") return;
    scriviPersone();
    if (!avvio && !calibrato) { if (anima) scriviBanda(T.calibra_prima, "neutro"); return; }
    R.annulla();
    const gen = R.generazione;
    const c = calibrazione(sc, s.rubrica);
    const prima = Number.parseInt(V.accordo.textContent, 10);
    const lavori = c.punti.map((p, i) => {
      const nodo = V.cal[i];
      const a = puntoGrafico(sc, p.esperti, p.giudice);
      nodo.style.setProperty("fill", p.accordo ? C("ok", "testo") : C("avviso"));
      const da = calibrato ? kit.traslazioneDi(nodo.style.getPropertyValue("transform")) || a : puntoGrafico(sc, p.esperti, p.esperti);
      nodo.setAttribute("opacity", "1");
      if (!anima) { R.posiziona(nodo, a); return Promise.resolve(true); }
      return R.viaggia(nodo, kit.tracciato([{ linea: [da, a] }]), { durata: D.lunga });
    });
    const conta = R.contatore(V.accordo, Number.isFinite(prima) ? prima : 0, c.accordo, { durata: D.lunga, formatta: (n) => riempi(T.formato_campione, { n }) });
    if (!(await Promise.all([conta, ...lavori])).every(Boolean) || gen !== R.generazione) return;
    calibrato = true;
    V.medie.textContent = riempi(T.media_giudice, { v: num(c.media_giudice) });
    V.medie2.textContent = riempi(T.media_esperti, { v: num(c.media_esperti) });
    const testo = s.rubrica === "vaga" ? T.vaga_banda : T.scomposta_banda;
    scriviBanda(testo, s.rubrica === "vaga" ? "avviso" : "ok");
    const r = revisione(sc, s.campione);
    esito = { testo: riempi(T.accordo, { tolleranza: num(tol), accordo: c.accordo }), classe: s.rubrica === "vaga" ? "avviso" : "ok",
      righe: [riempi(T.medie, { giudice: num(c.media_giudice), esperti: num(c.media_esperti) }), riempi(T.revisioni, { campione: r.campione, segnalati: r.segnalati, ore: num(r.ore) })] };
    disegnaDestra();
  }

  // ------------------------------------------------ decidi
  function segnaSituazioni(animaId) {
    const v = verificato ? verifica(sc, s) : null;
    for (const d of V.situazioni) {
      const scelta = s.scelte[d.id];
      d.pillola.replaceChildren();
      d.segno.replaceChildren();
      d.box.style.setProperty("stroke", C("linea"));
      if (scelta) {
        const W = F.situazione.pillola_w;
        const x = d.r.x + d.r.w - W - 10, y = d.r.y + (d.r.h - 26) / 2;
        d.pillola.append(s_("rect", { x, y, width: W, height: 26, rx: 13, fill: C("ragiona", "chiaro"), stroke: C("ragiona"), "stroke-width": 1.5 }),
          tx({ x: x + W / 2, y: y + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("ragiona", "testo") }, sc.contromisure.find((c) => c.id === scelta).breve));
        if (animaId === d.id) R.anima(d.pillola, [{ opacity: 0, transform: "translate(30px, 0px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media });
      }
      const riga = v && v.righe.find((r) => r.id === d.id);
      if (riga) {
        const ruolo = riga.esito === "giusto" ? "ok" : riga.esito === "quasi" ? "avviso" : "errore";
        d.box.style.setProperty("stroke", C(ruolo, "testo"));
        const cx = d.r.x + d.r.w - F.situazione.pillola_w - 30, cy = d.r.y + d.r.h / 2;
        d.segno.append(s_("circle", { cx, cy, r: 10, fill: C(ruolo, "testo") }),
          s_("path", { d: ruolo === "ok" ? `M${cx - 5},${cy} l3,4 l7,-8` : ruolo === "avviso" ? `M${cx - 5},${cy} h10` : `M${cx - 4},${cy - 4} l8,8 M${cx + 4},${cy - 4} l-8,8`, fill: "none", stroke: C("carta"), "stroke-width": 2.5 }));
        if (ruolo === "ok") R.pulsa(d.g, { scala: 1.02 }); else R.scuoti(d.g);
      }
    }
  }
  function scegli(id, v) {
    if (v && !sc.contromisure.some((c) => c.id === v)) throw new Error(`contromisura sconosciuta: ${v}`);
    const scelte = { ...s.scelte };
    if (v) scelte[id] = v; else delete scelte[id];
    s.scelte = scelte;
    verificato = false;
    if (s.passo !== "decidi") return;
    segnaSituazioni(id);
    disegnaDestra();
  }
  function controlla() {
    if (s.passo !== "decidi") return;
    verificato = true;
    segnaSituazioni(null);
    const v = verifica(sc, s);
    scriviBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
    disegnaDestra();
  }

  // ------------------------------------------------ stato
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    coppiaDi(sc, nuovo.coppia);
    if (!ORDINI.includes(nuovo.ordine)) throw new Error(`stato_animazione: ordine «${nuovo.ordine}»`);
    if (!Number.isInteger(nuovo.imbottitura) || nuovo.imbottitura < sc.imbottitura.min || nuovo.imbottitura > sc.imbottitura.max) throw new Error(`stato_animazione: imbottitura «${nuovo.imbottitura}»`);
    for (const k of ["doppia", "regola_lunghezza", "giudice_diverso"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!RUBRICHE.includes(nuovo.rubrica)) throw new Error(`stato_animazione: rubrica «${nuovo.rubrica}»`);
    if (!sc.campione.valori.includes(nuovo.campione)) throw new Error(`stato_animazione: campione «${nuovo.campione}»`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.situazioni.some((q) => q.id === id)) throw new Error(`stato_animazione: situazione sconosciuta «${id}»`);
      if (!sc.contromisure.some((c) => c.id === v)) throw new Error(`stato_animazione: contromisura «${v}»`);
    }
    Object.assign(s, nuovo);
    verificato = false;
    fermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, pesa, inverti, contaVittorie, disegnaCalibrazione, controlla, regia: R, pesato: () => pesato },
  };
}
