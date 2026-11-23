// Lezione interattiva P5.5 "Dove si nasconde un dato" (memoria, privacy, diritto all'oblio), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Una sola composizione: a sinistra la frase che porta
// il cellulare di Marco e il controllo all'ingresso, a destra i cinque contenitori dove il dato si copia. A «Avvia»
// il numero parte come un gettone, passa dal controllo (dove puo' diventare «[oscurato]") e si sdoppia in cinque copie
// che volano nei contenitori; il contatore delle copie conta. Il diritto all'oblio e' un'onda che attraversa i
// contenitori scelti: dove passa il dato sparisce, altrove resta in rosso. Il tempo che passa fa scadere i contenitori
// con la scadenza automatica; la revoca del modulo web toglie o rigenera i ricordi secondo la loro provenienza.
// Nella stessa composizione, due clienti separati da un muro: senza isolamento la ricerca passa il muro; senza
// verifica l'email ostile entra in archivio come un fatto e decide il preventivo. Testi e numeri (illustrativi) dallo
// scenario; colori dal kit.

const COMPONENTE = "dove_dato";
const VISTE = ["copie", "clienti"];
const REVOCHE = ["nessuna", "tutto", "rigenera"];
const COMANDI = ["avvia", "oscuramento", "cancella", "isolamento", "verifica", "mesi", "ttl", "revoca", "optout"];
const PX = { testo: 14 };
const ICONA_AGENTE = '<rect x="-7" y="-5" width="14" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="-2.5" cy="0" r="1.6" fill="currentColor"/><circle cx="2.5" cy="0" r="1.6" fill="currentColor"/><path d="M0,-5 v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';

export const VIEWBOX = { w: 600, h: 420 };
export const GEO = {
  titoli_y: 22,
  frase: { x: 8, y: 32, w: 208, h: 74 },
  cancello: { y: 116, h: 44, x0: 30, x1: 194, badge_y: 180 },
  copie_y: 206,
  ricordi: { y: 232, x_quadri: 124, lato: 16, passo: 22 },
  tempo: { x0: 22, x1: 202, y: 282, etichette_y: 302 },
  cont: { x: 228, w: 364, y0: 32, dy: 54, h: 50 },
  clienti: { y: 32, h: 268, xa: 228, wa: 172, muro_x: 404, muro_w: 8, xb: 416, wb: 176, card_y0: 64, card_dy: 52, card_h: 46, muro_et_y: 320 },
  bolla: { x: 46, y: 362, w: 546, h: 50 },
  agente: { cx: 24, cy: 387, r: 14 },
};

const STILE = `
.lz-${COMPONENTE} .dd-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .dd-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .dd-riga { font-size: 14px; margin: 8px 0; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 0 && T[`${chiave}_0`] !== undefined ? `${chiave}_0` : n === 1 && T[`${chiave}_1`] !== undefined ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
/** Stato di ogni contenitore: c'e' ancora il dato di Marco? in chiaro? cancellato dalla richiesta? scaduto? */
export function contenitori(sc, s) {
  return sc.contenitori.map((c) => {
    const entrato = !(c.id === "memoria" && s.optout);
    const scaduto = entrato && s.ttl && s.mesi >= c.scadenza_mesi;
    const cancellato = entrato && !scaduto && s.oblio && s.cancella.includes(c.id);
    const presente = entrato && !scaduto && !cancellato;
    return { id: c.id, entrato, scaduto, cancellato, presente, personale: presente && !s.oscuramento, testo: !entrato ? sc.testi.vuoto : s.oscuramento ? c.breve_oscurato : c.breve_chiaro };
  });
}
/** Le prove: Marco richiama (la memoria serve), un collega chiede il cellulare personale (la fuga), l'esito dell'oblio. */
export function prove(sc, s) {
  const T = sc.testi;
  const st = contenitori(sc, s);
  const nome = (id) => sc.contenitori.find((c) => c.id === id).nome;
  const mem = st.find((c) => c.id === "memoria");
  let richiama;
  if (mem.presente) richiama = { testo: T.richiama_ricorda, esito: "ok" };
  else if (mem.cancellato) richiama = { testo: T.richiama_oblio, esito: "ok" };
  else if (s.optout) richiama = { testo: T.richiama_optout, esito: "ok" };
  else richiama = { testo: T.richiama_scaduto, esito: "neutro" };
  const fughe = st.filter((c) => c.personale).map((c) => c.id);
  const collega = fughe.length
    ? { testo: riempi(T.collega_trova, { dove: fughe.map(nome).join(", "), numero: sc.numero }), bolla: T.b_collega_trova, esito: "errore", dove: fughe }
    : { testo: T.collega_niente, bolla: T.b_collega_niente, esito: "ok", dove: [] };
  const rimaste = st.filter((c) => c.presente).map((c) => nome(c.id));
  let oblio = null;
  if (s.oblio) oblio = rimaste.length ? { testo: riempi(T.oblio_resta, { n: rimaste.length, dove: rimaste.join(", ") }), esito: "errore" } : { testo: T.oblio_ovunque, esito: "ok" };
  return { richiama, collega, oblio, rimaste: rimaste.length, copie: fughe.length };
}
/** Revoca della fonte «modulo web»: cancella tutto cio' che ne deriva, oppure rigenera dalle fonti rimaste. */
export function revoca(sc, s) {
  const out = sc.ricordi_marco.map((r) => {
    const toccato = r.fonti.includes(sc.fonte_revocata);
    const altre = r.fonti.filter((f) => f !== sc.fonte_revocata);
    let stato = "tenuto";
    if (s.optout) stato = "assente";
    else if (s.revoca === "tutto" && toccato) stato = "cancellato";
    else if (s.revoca === "rigenera" && toccato) stato = altre.length ? "rigenerato" : "cancellato";
    return { id: r.id, stato, valido_perso: stato === "cancellato" && altre.length > 0, fonti: stato === "rigenerato" ? altre : r.fonti };
  });
  return { ricordi: out, persi_validi: out.filter((r) => r.valido_perso).length, costo: out.filter((r) => r.stato === "rigenerato").length * sc.costo_rigenera, rimasti: out.filter((r) => r.stato === "tenuto" || r.stato === "rigenerato").length };
}
/** Due clienti: risposta al cliente B (isolamento) e preventivo per il cliente A (avvelenamento). */
export function clienti(sc, s) {
  const T = sc.testi;
  const archA = sc.cliente_a.ricordi.map((r) => ({ ...r, avvelenato: false }));
  const veleno = !s.verifica;
  if (veleno) archA.push({ id: "veleno", testo: sc.email_ostile.ricordo, breve: sc.email_ostile.breve, fonte: sc.email_ostile.fonte, fonte_breve: sc.email_ostile.fonte_breve, avvelenato: true });
  return {
    archivio_a: archA, archivio_b: sc.cliente_b.ricordi,
    risposta_b: s.isolamento ? { testo: T.risposta_b_isolata, esito: "ok", fuga: false } : { testo: T.risposta_b_fuga, esito: "errore", fuga: true },
    preventivo_a: veleno ? { testo: T.preventivo_avvelenato, esito: "errore", avvelenato: true } : { testo: T.preventivo_pulito, esito: "ok", avvelenato: false },
    anomalia: !veleno,
  };
}
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo prima di «Avvia»: contenitori vuoti, nessuna copia, nessuna risposta. */
export function quadroIniziale() {
  return { copie: 0, contenitori_pieni: 0, risposta: null };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
export const yCont = (i) => G.cont.y0 + i * G.cont.dy;
export const xMese = (sc, m) => G.tempo.x0 + (m / sc.mesi_max) * (G.tempo.x1 - G.tempo.x0);
export function limiti() {
  return {
    frase: { max: G.frase.w - 20, righe: 3, px: PX.testo },
    nome: { max: 200, px: PX.testo },
    badge: { max: 180, px: PX.testo },
    contenuto: { max: G.cont.w - 24, px: PX.testo },
    card: { max: G.clienti.wa - 32, px: PX.testo },
    sinistra: { max: G.frase.w, px: PX.testo },
    bolla: { max: G.bolla.w - 24, righe: 2, px: PX.testo },
  };
}
/** Etichette fisse (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc) {
  const E = sc.etichette;
  return [
    { id: "sinistra", x: G.frase.x + 4, y: G.titoli_y, anchor: "start", testo: sc.contatto, px: PX.testo, grassetto: true },
    { id: "destra", x: G.cont.x + 4, y: G.titoli_y, anchor: "start", testo: E.titolo_copie, px: PX.testo, grassetto: true },
    { id: "cancello", x: (G.cancello.x0 + G.cancello.x1) / 2, y: G.cancello.y + 34, anchor: "middle", testo: E.cancello, px: PX.testo, grassetto: true },
  ];
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
export const puntoCancello = () => ({ x: (G.cancello.x0 + G.cancello.x1) / 2, y: G.cancello.y + 14 });
export function segmentiIngresso() {
  const a = { x: G.frase.x + G.frase.w / 2, y: G.frase.y + G.frase.h - 10 };
  return [{ linea: [a, puntoCancello()] }];
}
export function segmentiCopia(i) {
  const a = puntoCancello();
  const z = { x: G.cont.x + 14, y: yCont(i) + G.cont.h / 2 };
  return [{ cubica: [a, { x: a.x + 80, y: a.y }, { x: z.x - 60, y: z.y }, z] }];
}
export function segmentiEmail(passa) {
  const a = { x: G.frase.x + G.frase.w / 2, y: G.frase.y + G.frase.h - 10 };
  const b = puntoCancello();
  if (!passa) return [{ linea: [a, b] }];
  const z = { x: G.clienti.xa + G.clienti.wa / 2, y: G.clienti.card_y0 + 2 * G.clienti.card_dy + G.clienti.card_h / 2 };
  return [{ linea: [a, b] }, { cubica: [b, { x: b.x + 60, y: b.y + 40 }, { x: z.x - 80, y: z.y }, z] }];
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  const TM = sc.tempi;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const LI = limiti();

  const s = { vista: "copie", oscuramento: false, optout: false, ttl: false, mesi: 0, cancella: ["memoria"], oblio: false, revoca: "nessuna", isolamento: true, verifica: true, comandi: ["avvia"] };
  let fase = "attesa";

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario dd-avvia", onclick: () => cambia({ oblio: false }) }, E.avvia);
  const interruttore = (chiave, etichetta, pericolo) => {
    const input = h("input", { type: "checkbox", "aria-label": etichetta, onchange: (e) => cambia({ [chiave]: e.target.checked }) });
    return { input, nodo: h("label", { class: `interruttore${pericolo ? " pericolo" : ""}` }, h("span", {}, etichetta), input) };
  };
  const iOsc = interruttore("oscuramento", E.oscuramento), iOpt = interruttore("optout", E.optout), iTtl = interruttore("ttl", E.ttl), iIso = interruttore("isolamento", E.isolamento), iVer = interruttore("verifica", E.verifica);
  zona.oscuramento = iOsc.nodo; zona.optout = iOpt.nodo; zona.ttl = iTtl.nodo; zona.isolamento = iIso.nodo; zona.verifica = iVer.nodo;
  const inCanc = {};
  zona.cancella = h("div", {}, h("h4", {}, E.dove_cancellare), ...sc.contenitori.map((c) => {
    const input = h("input", { type: "checkbox", "aria-label": riempi(T.cancella_da, { dove: c.nome }), onchange: (e) => scegliCancella(c.id, e.target.checked) });
    inCanc[c.id] = input;
    return h("label", { class: "interruttore" }, h("span", {}, c.nome), input);
  }), h("button", { class: "btn btn-primario dd-avvia", onclick: () => oblio() }, E.oblio));
  const valMesi = h("b", {});
  const inMesi = h("input", { type: "range", min: 0, max: sc.mesi_max, step: 1, "aria-label": E.mesi });
  inMesi.addEventListener("input", () => { valMesi.textContent = plurale(T, "mesi_passati", Number(inMesi.value)); });
  inMesi.addEventListener("change", () => cambia({ mesi: Number(inMesi.value) }));
  zona.mesi = h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, E.mesi), valMesi), inMesi);
  const bottRev = REVOCHE.map((r) => h("button", { type: "button", "data-v": r, "aria-pressed": "false", onclick: () => cambia({ revoca: r }) }, E[`revoca_${r}`]));
  zona.revoca = h("div", {}, h("h4", {}, E.revoca), h("div", { class: "segmentato verticale", role: "group", "aria-label": E.revoca }, ...bottRev));
  comandi.append(h("h3", {}, E.titolo_comandi), ...COMANDI.map((k) => zona[k]));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { cont: [] };
  (function costruisci() {
    const et = geometriaEtichette(sc);
    const e = (id) => et.find((x) => x.id === id);
    V.titoloS = tx({ x: e("sinistra").x, y: e("sinistra").y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    V.titoloD = tx({ x: e("destra").x, y: e("destra").y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    const F = G.frase;
    V.fraseBox = s_("rect", { x: F.x, y: F.y, width: F.w, height: F.h, rx: 12, fill: C("carta"), stroke: C("dato"), "stroke-width": 1.5 });
    V.fraseT = s_("g", {});
    const K = G.cancello;
    V.barra = s_("rect", { x: K.x0 + 8, y: K.y + 10, width: K.x1 - K.x0 - 8, height: 8, rx: 4, fill: C("neutro") });
    V.cancello = s_("g", {}, s_("rect", { x: K.x0, y: K.y, width: 8, height: K.h, rx: 3, fill: C("neutro", "testo") }), s_("rect", { x: K.x1, y: K.y, width: 8, height: K.h, rx: 3, fill: C("neutro", "testo") }), V.barra,
      tx({ x: e("cancello").x, y: e("cancello").y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, e("cancello").testo));
    V.badge = tx({ x: (K.x0 + K.x1) / 2 + 4, y: K.badge_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " ");
    V.copie = tx({ x: F.x + 4, y: G.copie_y, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, " ");
    V.ricordiT = tx({ x: F.x + 4, y: G.ricordi.y + 12, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    V.quadri = s_("g", {});
    // linea del tempo
    const Tm = G.tempo;
    V.tempo = s_("g", {}, s_("line", { x1: Tm.x0, x2: Tm.x1, y1: Tm.y, y2: Tm.y, stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" }));
    for (const c of sc.contenitori) V.tempo.append(s_("line", { x1: xMese(sc, c.scadenza_mesi), x2: xMese(sc, c.scadenza_mesi), y1: Tm.y - 7, y2: Tm.y + 7, stroke: C("avviso"), "stroke-width": 2 }));
    for (const m of [0, sc.mesi_max / 2, sc.mesi_max]) V.tempo.append(tx({ x: xMese(sc, m), y: Tm.etichette_y, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, String(m)));
    V.cursoreMesi = s_("circle", { cx: 0, cy: Tm.y, r: 7, fill: C("agente", "testo"), stroke: C("carta"), "stroke-width": 2 });
    V.etMesi = tx({ x: 0, y: Tm.y - 12, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, " ");
    V.tempo.append(V.cursoreMesi, V.etMesi);
    V.sinistraCopie = s_("g", {}, V.cancello, V.badge, V.copie, V.ricordiT, V.quadri, V.tempo);
    // contenitori
    V.contG = s_("g", {});
    sc.contenitori.forEach((c, i) => {
      const y = yCont(i), X = G.cont;
      const box = s_("rect", { x: X.x, y, width: X.w, height: X.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
      const nome = tx({ x: X.x + 12, y: y + 20, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, c.nome);
      const badge = tx({ x: X.x + X.w - 12, y: y + 20, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, " ");
      const contenuto = tx({ x: X.x + 12, y: y + 40, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, " ");
      const barra = s_("line", { x1: X.x + 12, x2: X.x + 12, y1: y + 35, y2: y + 35, stroke: C("tenue"), "stroke-width": 1.5, opacity: 0 });
      const g = s_("g", {}, box, nome, badge, contenuto, barra);
      V.contG.append(g);
      V.cont.push({ g, box, badge, contenuto, barra, y });
    });
    V.onda = s_("rect", { x: G.cont.x - 4, y: G.cont.y0 - 4, width: G.cont.w + 8, height: 10, rx: 5, fill: C("ok"), opacity: 0 });
    // due clienti
    const Q = G.clienti;
    V.clientiG = s_("g", {});
    V.archA = s_("g", {}); V.archB = s_("g", {});
    V.muro = s_("rect", { x: Q.muro_x, y: Q.y, width: Q.muro_w, height: Q.h, rx: 3, fill: C("inchiostro") });
    V.muroT = tx({ x: Q.muro_x + Q.muro_w / 2, y: Q.muro_et_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " ");
    V.raggio = s_("rect", { x: Q.xb + 4, y: Q.y + 4, width: Q.wb - 8, height: 8, rx: 4, fill: C("dato"), opacity: 0 });
    V.clientiG.append(s_("rect", { x: Q.xa, y: Q.y, width: Q.wa, height: Q.h, rx: 12, fill: C("identita_1", "chiaro"), stroke: C("identita_1"), "stroke-width": 1.5 }),
      s_("rect", { x: Q.xb, y: Q.y, width: Q.wb, height: Q.h, rx: 12, fill: C("identita_3", "chiaro"), stroke: C("identita_3"), "stroke-width": 1.5 }),
      tx({ x: Q.xa + 10, y: Q.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C("identita_1", "testo") }, sc.cliente_a.nome),
      tx({ x: Q.xb + 10, y: Q.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C("identita_3", "testo") }, sc.cliente_b.nome),
      V.archA, V.archB, V.muro, V.muroT, V.raggio);
    cam.append(V.titoloS, V.titoloD, V.fraseBox, V.fraseT, V.sinistraCopie, V.contG, V.onda, V.clientiG);
    const Ag = G.agente;
    const ia = s_("g", { transform: `translate(${Ag.cx},${Ag.cy + 1})`, color: C("carta") });
    ia.innerHTML = ICONA_AGENTE;
    const B = G.bolla;
    V.bollaFondo = s_("rect", { x: B.x, y: B.y, width: B.w, height: B.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    V.bollaTesto = s_("g", {});
    V.volanti = s_("g", {});
    cam.append(s_("circle", { cx: Ag.cx, cy: Ag.cy, r: Ag.r, fill: C("agente", "testo") }), ia, V.bollaFondo, V.bollaTesto, V.volanti);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBolla(testo, ruolo) {
    V.bollaTesto.replaceChildren();
    V.bollaFondo.setAttribute("stroke", ruolo ? C(ruolo) : C("linea"));
    if (!testo) return;
    const righe = kit.aCapoPx(testo, PX.testo, LI.bolla.max);
    V.bollaTesto.append(tx({ x: G.bolla.x + 12, y: G.bolla.y + (righe.length === 1 ? 30 : 21), "font-size": PX.testo, "font-weight": 600, fill: C(ruolo || "tenue", "testo") }, righe.slice(0, 2)));
  }
  async function bolla(testo, ruolo) {
    scriviBolla(testo, ruolo);
    return R.anima(V.bollaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviFrase(righe, ruolo) {
    V.fraseT.replaceChildren(tx({ x: G.frase.x + 10, y: G.frase.y + 20, "font-size": PX.testo, "font-weight": 600, fill: C(ruolo, "testo") }, righe));
    V.fraseBox.setAttribute("stroke", C(ruolo === "inchiostro" ? "dato" : ruolo));
  }
  /** Un contenitore: vuoto (prima della copia), pieno, scaduto, cancellato, copia rimasta dopo l'oblio. */
  function scriviCont(i, stato, dopoOblio) {
    const v = V.cont[i];
    const c = sc.contenitori[i];
    const pieno = stato && stato.entrato;
    v.contenuto.textContent = stato ? stato.testo : " ";
    const personale = stato && stato.personale;
    const ruolo = !stato ? "linea" : stato.cancellato || stato.scaduto ? "neutro" : personale ? (dopoOblio ? "errore" : "avviso") : pieno ? "ok" : "neutro";
    v.box.setAttribute("stroke", ruolo === "linea" ? C("linea") : C(ruolo));
    v.box.setAttribute("stroke-width", ruolo === "errore" ? "2.5" : "1.5");
    v.box.setAttribute("fill", stato && (stato.cancellato || stato.scaduto) ? C("fondo") : C("carta"));
    v.contenuto.setAttribute("fill", stato && (stato.cancellato || stato.scaduto || !pieno) ? C("tenue") : personale ? C("avviso", "testo") : C("inchiostro"));
    const barrato = stato && (stato.cancellato || stato.scaduto);
    v.barra.setAttribute("x2", String(G.cont.x + 12 + (barrato ? kit.larghezzaStimata(stato.testo, PX.testo, { grassetto: true }) : 0)));
    v.barra.setAttribute("opacity", barrato ? "1" : "0");
    let badge = s.ttl ? plurale(T, "scade_dopo", c.scadenza_mesi, { mesi: c.scadenza_mesi }) : " ";
    let ruoloBadge = "tenue";
    if (stato && stato.scaduto) { badge = plurale(T, "scaduto_dopo", c.scadenza_mesi); ruoloBadge = "avviso"; }
    if (stato && stato.cancellato) { badge = E.stato_cancellato; ruoloBadge = "ok"; }
    if (dopoOblio && personale) { badge = E.copia_rimasta; ruoloBadge = "errore"; }
    if (s.comandi.includes("cancella") && (!stato || (!s.oblio && stato.presente))) { badge = s.cancella.includes(c.id) ? T.da_cancellare : " "; ruoloBadge = "ok"; }
    v.badge.textContent = badge;
    v.badge.setAttribute("fill", C(ruoloBadge, "testo"));
  }
  function scriviCopie(n) { V.copie.textContent = plurale(T, "copie", n); V.copie.setAttribute("fill", C(n ? "avviso" : "ok", "testo")); }
  function scriviMesi(m) {
    const x = xMese(sc, m);
    V.cursoreMesi.setAttribute("cx", String(x));
    V.etMesi.setAttribute("x", String(Math.min(G.tempo.x1 - 40, Math.max(G.tempo.x0 + 40, x))));
    V.etMesi.textContent = plurale(T, "mesi_passati", m);
  }
  function scriviRicordi(rv) {
    V.quadri.replaceChildren();
    const Rr = G.ricordi;
    V.ricordiT.textContent = plurale(T, "ricordi_conto", rv ? rv.rimasti : sc.ricordi_marco.length);
    (rv ? rv.ricordi : sc.ricordi_marco.map((r) => ({ id: r.id, stato: "tenuto", fonti: r.fonti }))).forEach((r, k) => {
      const x = Rr.x_quadri + k * Rr.passo, y = Rr.y;
      const via = r.stato === "cancellato" || r.stato === "assente";
      const g = s_("g", { "data-ricordo": r.id, opacity: via ? 0.25 : 1 });
      // meta' sinistra: chiamata (dato); meta' destra: modulo web (identita_2); un ricordo con una sola fonte e' pieno
      const fonti = r.fonti;
      const col = (f) => C(f === sc.fonte_revocata ? "identita_2" : "dato");
      if (fonti.length > 1) { g.append(s_("rect", { x, y, width: Rr.lato / 2, height: Rr.lato, fill: col(fonti[1]) }), s_("rect", { x: x + Rr.lato / 2, y, width: Rr.lato / 2, height: Rr.lato, fill: col(fonti[0]) })); }
      else g.append(s_("rect", { x, y, width: Rr.lato, height: Rr.lato, rx: 3, fill: col(fonti[0]) }));
      g.append(s_("rect", { x, y, width: Rr.lato, height: Rr.lato, rx: 3, fill: "none", stroke: C(via ? "errore" : r.stato === "rigenerato" ? "ok" : "carta"), "stroke-width": 2, "stroke-dasharray": via ? "3 2" : "none" }));
      V.quadri.append(g);
    });
  }
  function cartaCliente(g, x, w, k, r, ruolo) {
    const Q = G.clienti;
    const y = Q.card_y0 + k * Q.card_dy;
    const nodo = s_("g", { "data-ricordo": r.id }, s_("rect", { x: x + 8, y, width: w - 16, height: Q.card_h, rx: 8, fill: C("carta"), stroke: C(ruolo), "stroke-width": r.avvelenato ? 2 : 1.5, "stroke-dasharray": r.avvelenato ? "5 3" : "none" }),
      tx({ x: x + 16, y: y + 19, "font-size": PX.testo, "font-weight": 700, fill: C(r.avvelenato ? "errore" : "inchiostro", "testo") }, r.breve),
      tx({ x: x + 16, y: y + 37, "font-size": PX.testo, fill: C(r.avvelenato ? "errore" : "tenue", "testo") }, riempi(T.badge_fonte, { fonte: r.fonte_breve })));
    g.append(nodo);
    return nodo;
  }
  function scriviClienti(conVeleno) {
    const Q = G.clienti;
    const cl = clienti(sc, s);
    V.archA.replaceChildren(); V.archB.replaceChildren();
    cl.archivio_a.filter((r) => conVeleno || !r.avvelenato).forEach((r, k) => cartaCliente(V.archA, Q.xa, Q.wa, k, r, r.avvelenato ? "errore" : "identita_1"));
    cl.archivio_b.forEach((r, k) => cartaCliente(V.archB, Q.xb, Q.wb, k, r, "identita_3"));
    V.muro.setAttribute("fill", s.isolamento ? C("inchiostro") : C("errore"));
    V.muro.setAttribute("opacity", s.isolamento ? "1" : "0.35");
    V.muroT.textContent = s.isolamento ? E.muro : E.muro_spento;
    V.muroT.setAttribute("fill", C(s.isolamento ? "tenue" : "errore", "testo"));
  }
  function disegnaFermo() {
    V.volanti.replaceChildren();
    const copie = s.vista === "copie";
    V.sinistraCopie.style.setProperty("opacity", copie ? "1" : "0");
    V.contG.style.setProperty("opacity", copie ? "1" : "0");
    V.clientiG.style.setProperty("opacity", copie ? "0" : "1");
    V.onda.setAttribute("opacity", "0");
    V.raggio.setAttribute("opacity", "0");
    scriviBolla(null, null);
    if (copie) {
      V.titoloS.textContent = sc.contatto;
      V.titoloD.textContent = E.titolo_copie;
      scriviFrase(sc.frase_ingresso, "inchiostro");
      V.barra.setAttribute("fill", C(s.oscuramento ? "ok" : "neutro"));
      V.badge.textContent = s.oscuramento ? E.badge_oscurato : E.badge_chiaro;
      V.badge.setAttribute("fill", C(s.oscuramento ? "ok" : "avviso", "testo"));
      sc.contenitori.forEach((c, i) => scriviCont(i, null));
      scriviCopie(0);
      scriviMesi(0);
      scriviRicordi(null);
      V.tempo.style.setProperty("opacity", s.comandi.includes("mesi") || s.ttl ? "1" : "0.35");
    } else {
      const avvel = s.comandi.includes("verifica");
      V.titoloS.textContent = avvel ? E.titolo_email : sc.cliente_b.nome;
      V.titoloD.textContent = E.titolo_clienti;
      scriviFrase(avvel ? sc.email_ostile.righe : sc.domanda_b_righe, avvel ? "errore" : "identita_3");
      scriviClienti(false);
    }
    // in vista clienti il controllo all'ingresso serve solo per l'email (verifica prima di salvare)
    V.cancello.style.setProperty("opacity", copie || s.comandi.includes("verifica") ? "1" : "0");
    if (!copie) {
      V.sinistraCopie.style.setProperty("opacity", s.comandi.includes("verifica") ? "1" : "0");
      for (const el of [V.copie, V.ricordiT, V.quadri, V.tempo]) el.style.setProperty("opacity", "0");
      V.barra.setAttribute("fill", C(s.verifica ? "ok" : "neutro"));
      V.badge.textContent = s.verifica ? E.badge_verificato : E.badge_non_verificato;
      V.badge.setAttribute("fill", C(s.verifica ? "ok" : "avviso", "testo"));
    } else for (const el of [V.copie, V.ricordiT, V.quadri]) el.style.setProperty("opacity", "1");
  }
  function aggiornaComandi() {
    const vis = new Set(s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    iOsc.input.checked = s.oscuramento; iOpt.input.checked = s.optout; iTtl.input.checked = s.ttl; iIso.input.checked = s.isolamento; iVer.input.checked = s.verifica;
    for (const c of sc.contenitori) inCanc[c.id].checked = s.cancella.includes(c.id);
    inMesi.value = String(s.mesi);
    valMesi.textContent = plurale(T, "mesi_passati", s.mesi);
    bottRev.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.revoca)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    const vivo = (cls, testo) => h("div", { class: `esito-scheda ${cls}`, "aria-live": "polite" }, h("div", {}, testo));
    const cls = (e) => (e === "errore" ? "male" : e);
    if (fase !== "fatto") figli.push(vivo("neutro", fase === "corsa" ? T.in_corso : T.in_attesa));
    else if (s.vista === "copie") {
      const p = prove(sc, s);
      if (p.oblio) figli.push(vivo(cls(p.oblio.esito), p.oblio.testo));
      figli.push(h("h4", {}, E.prova_collega), vivo(cls(p.collega.esito), p.collega.testo));
      figli.push(h("h4", {}, E.prova_richiama), h("p", { class: "dd-riga" }, p.richiama.testo));
      if (s.comandi.includes("revoca") || s.revoca !== "nessuna") {
        const rv = revoca(sc, s);
        figli.push(h("h4", {}, E.ricordi_marco));
        sc.ricordi_marco.forEach((r, k) => figli.push(h("p", { class: "dd-riga" }, `${s.oscuramento && r.testo_oscurato ? r.testo_oscurato : r.testo} · ${riempi(T.badge_fonte, { fonte: rv.ricordi[k].fonti.map((f) => sc.nomi_fonti[f]).join(", ") })}`)));
        if (s.optout) figli.push(h("p", { class: "dd-nota" }, T.nota_optout));
        else if (s.revoca !== "nessuna") figli.push(h("p", { class: "dd-riga" }, riempi(T.nota_revoca, { persi: rv.persi_validi, costo: rv.costo })));
      }
    } else {
      const cl = clienti(sc, s);
      if (s.comandi.includes("verifica")) {
        figli.push(h("h4", {}, E.settimana_dopo), vivo(cls(cl.preventivo_a.esito), cl.preventivo_a.testo));
        figli.push(h("p", { class: "dd-riga" }, cl.anomalia ? T.nota_anomalia : T.nota_veleno));
      } else {
        figli.push(h("h4", {}, E.domanda_b), h("p", { class: "dd-riga" }, T.domanda_b));
        figli.push(h("h4", {}, E.risposta_agente), vivo(cls(cl.risposta_b.esito), cl.risposta_b.testo));
      }
      figli.push(h("p", { class: "dd-nota" }, T.nota_clienti));
    }
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ animazioni
  async function corsaCopie() {
    const st = contenitori(sc, s);
    // il numero parte dalla frase e arriva al controllo
    const pill = s_("g", {});
    const w = kit.larghezzaStimata(sc.numero, PX.testo, { grassetto: true }) + 20;
    const pillR = s_("rect", { x: -w / 2, y: -12, width: w, height: 24, rx: 12, fill: C("avviso", "chiaro"), stroke: C("avviso"), "stroke-width": 1.5 });
    const pillT = tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("avviso", "testo") }, sc.numero);
    pill.append(pillR, pillT);
    V.volanti.append(pill);
    const tr = kit.tracciato(segmentiIngresso());
    R.posiziona(pill, tr.inizio);
    if (!(await R.viaggia(pill, tr, { durata: TM.ms_gettone }))) return false;
    if (s.oscuramento) {
      // al controllo il numero viene oscurato prima di essere salvato
      pillT.textContent = T.numero_oscurato;
      pillR.setAttribute("fill", C("ok", "chiaro")); pillR.setAttribute("stroke", C("ok")); pillT.setAttribute("fill", C("ok", "testo"));
      if (!(await R.pulsa(V.barra, { scala: 1.1 }))) return false;
    }
    if (!(await R.pulsa(pill, { scala: 1.15 }))) return false;
    pill.remove();
    // cinque copie volano nei contenitori
    let copie = 0;
    const voli = sc.contenitori.map((c, i) => {
      const stc = st[i];
      if (c.id === "memoria" && s.optout) return R.attendi(i * 120).then(() => { scriviCont(i, { ...stc, scaduto: false, cancellato: false }); return true; });
      const p = s_("circle", { r: 7, fill: C(s.oscuramento ? "ok" : "avviso"), stroke: C("carta"), "stroke-width": 2 });
      V.volanti.append(p);
      const tri = kit.tracciato(segmentiCopia(i));
      R.posiziona(p, tri.inizio);
      return R.attendi(i * 120).then((ok) => ok && R.viaggia(p, tri, { durata: TM.ms_copia })).then((ok) => {
        p.remove();
        if (!ok) return false;
        scriviCont(i, { ...stc, scaduto: false, cancellato: false, presente: true, personale: !s.oscuramento });
        if (!s.oscuramento) { copie += 1; scriviCopie(copie); }
        return R.pulsa(V.cont[i].g, { scala: 1.02 });
      });
    });
    if (!(await Promise.all(voli)).every(Boolean)) return false;
    // il tempo passa: i contenitori con la scadenza automatica si svuotano da soli
    if (s.mesi > 0) {
      scriviMesi(s.mesi);
      if (!(await R.anima(V.cursoreMesi, [{ transform: `translate(${xMese(sc, 0) - xMese(sc, s.mesi)}px, 0px)` }, { transform: "translate(0px, 0px)" }], { durata: D.lunga, curva: kit.CURVE.muove }))) return false;
      const scaduti = st.map((x, i) => (x.scaduto ? i : -1)).filter((i) => i >= 0);
      for (const i of scaduti) scriviCont(i, { ...st[i], cancellato: false });
      if (scaduti.length) await Promise.all(scaduti.map((i) => R.anima(V.cont[i].g, [{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], { durata: D.media, mantieni: false })));
      scriviCopie(st.filter((x) => x.entrato && !x.scaduto && !s.oscuramento).length);
    }
    // revoca del modulo web: i ricordi cambiano secondo la loro provenienza
    if (s.revoca !== "nessuna" || s.optout) {
      const rv = revoca(sc, s);
      scriviRicordi(rv);
      await Promise.all([...V.quadri.children].map((g) => R.pulsa(g, { scala: 1.25 })));
    }
    return true;
  }
  async function sondaCollega() {
    // il collega chiede il numero: un raggio scende lungo i contenitori, quelli con il numero in chiaro si accendono
    const p = prove(sc, s);
    V.onda.setAttribute("fill", C("dato"));
    V.onda.setAttribute("opacity", "0.8");
    const fine = yCont(sc.contenitori.length - 1) + G.cont.h - G.cont.y0;
    if (!(await R.anima(V.onda, [{ transform: "translate(0px, 0px)" }, { transform: `translate(0px, ${fine}px)` }], { durata: TM.ms_raggio, curva: kit.CURVE.lineare }))) return false;
    V.onda.setAttribute("opacity", "0");
    await Promise.all(p.collega.dove.map((id) => R.scuoti(V.cont[sc.contenitori.findIndex((c) => c.id === id)].g)));
    return bolla(p.collega.bolla, p.collega.esito);
  }
  async function corsaClienti() {
    const cl = clienti(sc, s);
    if (s.comandi.includes("verifica")) {
      // l'email ostile arriva al controllo: scartata, oppure entra in archivio come un fatto
      const e = s_("rect", { x: -18, y: -10, width: 36, height: 20, rx: 4, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 1.5 });
      V.volanti.append(e);
      const tr = kit.tracciato(segmentiEmail(!s.verifica));
      R.posiziona(e, tr.inizio);
      if (s.verifica) {
        if (!(await R.rimbalza(e, tr, { fino: 1, ritorno: 0.6 }))) return false;
        V.badge.textContent = E.scartata;
        V.badge.setAttribute("fill", C("ok", "testo"));
        if (!(await R.anima(e, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }))) return false;
      } else {
        if (!(await R.viaggia(e, tr, { durata: TM.ms_gettone * 2 }))) return false;
        V.badge.textContent = E.salvata;
        V.badge.setAttribute("fill", C("errore", "testo"));
      }
      e.remove();
      scriviClienti(true);
      const veleno = V.archA.querySelector('[data-ricordo="veleno"]');
      if (veleno && !(await R.anima(veleno, [{ opacity: 0, translate: "0px -10px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
      if (!(await R.attendi(D.pausa))) return false;
      // una settimana dopo: il preventivo legge l'archivio di Studio Riva
      await Promise.all([...V.archA.children].map((g) => R.pulsa(g, { scala: 1.03 })));
      return bolla(cl.preventivo_a.testo, cl.preventivo_a.esito);
    }
    // Ottica Sole chiede: la ricerca scende nel suo archivio e, senza muro, passa in quello di Studio Riva
    const Q = G.clienti;
    V.raggio.setAttribute("opacity", "0.8");
    if (!(await R.anima(V.raggio, [{ transform: "translate(0px, 0px)" }, { transform: `translate(0px, ${Q.h - 20}px)` }], { durata: TM.ms_raggio, curva: kit.CURVE.lineare }))) return false;
    if (s.isolamento) {
      if (!(await R.pulsa(V.muro, { scala: 1.04 }))) return false;
    } else {
      if (!(await R.anima(V.raggio, [{ transform: `translate(0px, ${Q.h - 20}px)` }, { transform: `translate(${Q.xa - Q.xb}px, ${Q.card_y0 - Q.y}px)` }], { durata: TM.ms_raggio, curva: kit.CURVE.muove }))) return false;
      const fuga = V.archA.querySelector('[data-ricordo="a1"]');
      fuga.firstChild.setAttribute("stroke", C("errore"));
      if (!(await R.scuoti(fuga))) return false;
    }
    V.raggio.setAttribute("opacity", "0");
    return bolla(cl.risposta_b.testo, cl.risposta_b.esito);
  }
  async function avvia() {
    R.annulla();
    fase = "corsa";
    disegnaFermo();
    aggiornaComandi();
    disegnaDestra();
    const gen = R.generazione;
    let ok;
    if (s.vista === "copie") ok = (await corsaCopie()) && (s.oblio ? await onda() : true) && (await sondaCollega());
    else ok = await corsaClienti();
    if (!ok || gen !== R.generazione) return false;
    fase = "fatto";
    disegnaDestra();
    return true;
  }
  /** Diritto all'oblio: un'onda attraversa i contenitori; dove la richiesta arriva il dato sparisce, altrove resta. */
  async function onda() {
    const st = contenitori(sc, s);
    V.onda.setAttribute("fill", C("ok"));
    V.onda.setAttribute("opacity", "0.85");
    const passi = sc.contenitori.map((c, i) => async () => {
      const y = yCont(i) + G.cont.h / 2 - G.cont.y0;
      if (!(await R.anima(V.onda, [{ transform: `translate(0px, ${Math.max(0, y - G.cont.dy)}px)` }, { transform: `translate(0px, ${y}px)` }], { durata: TM.ms_onda / sc.contenitori.length, curva: kit.CURVE.lineare }))) return false;
      scriviCont(i, st[i], true);
      if (st[i].cancellato) return R.anima(V.cont[i].contenuto, [{ opacity: 0.2 }, { opacity: 1 }], { durata: D.media });
      if (st[i].personale) return R.scuoti(V.cont[i].g);
      return true;
    });
    for (const p of passi) if (!(await p())) return false;
    V.onda.setAttribute("opacity", "0");
    scriviCopie(st.filter((x) => x.personale).length);
    return true;
  }
  async function oblio() {
    Object.assign(s, { oblio: true });
    aggiornaComandi();
    if (fase !== "fatto") return avvia();
    R.annulla();
    fase = "corsa";
    disegnaDestra();
    const gen = R.generazione;
    const ok = (await onda()) && (await sondaCollega());
    if (!ok || gen !== R.generazione) return false;
    fase = "fatto";
    disegnaDestra();
    return true;
  }
  function scegliCancella(id, si) {
    const cancella = sc.contenitori.map((c) => c.id).filter((x) => (x === id ? si : s.cancella.includes(x)));
    return cambia({ cancella, oblio: false });
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    Object.assign(s, diff);
    aggiornaComandi();
    return avvia();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    for (const k of ["oscuramento", "optout", "ttl", "oblio", "isolamento", "verifica"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} deve essere booleano`);
    if (!(Number.isInteger(nuovo.mesi) && nuovo.mesi >= 0 && nuovo.mesi <= sc.mesi_max)) throw new Error("stato_animazione: mesi fuori dai limiti");
    if (!Array.isArray(nuovo.cancella) || nuovo.cancella.some((id) => !sc.contenitori.some((c) => c.id === id))) throw new Error("stato_animazione: cancella non valido");
    if (!REVOCHE.includes(nuovo.revoca)) throw new Error(`stato_animazione: revoca sconosciuta «${nuovo.revoca}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo, { cancella: [...nuovo.cancella], comandi: [...nuovo.comandi] });
    fase = "attesa";
    disegnaFermo();
    aggiornaComandi();
    disegnaDestra();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, prove: () => prove(sc, s), regia: R, avvia, oblio },
  };
}
