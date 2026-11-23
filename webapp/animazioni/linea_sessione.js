// Lezione interattiva P5.2 "La linea che si arrotola" (sessioni, stato, compattazione), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). La chat per il preventivo della Pasticceria Marchi
// cresce turno dopo turno: a sinistra un riquadro per turno (la storia, con i puntini dei quattro tipi di evento); a
// ogni turno un pacchetto parte dal riquadro e vola al modello (l'orchestrazione gli rimanda la sessione), lo stato a
// destra si aggiorna, l'archivio conta gli eventi. Quando la storia e' lunga la compattazione taglia i turni vecchi
// (sbiadiscono, ma restano in archivio) o li riassume: i loro fatti volano nella capsula; il riassunto troppo
// aggressivo perde la decisione del turno 3 e la prossima mossa propone il lunedi'. Il riavvio cancella la sessione
// tenuta solo in memoria; la chiusura lascia soltanto le card salvate nella memoria a lungo termine.
// Testi e numeri (illustrativi) dallo scenario; colori dal kit.

const COMPONENTE = "linea_sessione";
const STRATEGIE = ["nessuna", "ultimi", "tetto", "riassunto"];
const TRIGGER = ["conteggio", "tempo", "evento"];
const ARCHIVI = ["memoria", "database"];
const EVENTI = ["attiva", "riavviata", "chiusa"];
const COMANDI = ["avvia", "turni", "strategia", "aggressivo", "trigger", "archivio", "riavvia", "memoria", "chiudi"];
const RUOLO_TIPO = { utente: "dato", strumento: "azione", risultato: "ok", agente: "agente" };
const PX = { testo: 14, numero: 26 };
const ICONA_AGENTE = '<rect x="-7" y="-5" width="14" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="-2.5" cy="0" r="1.6" fill="currentColor"/><circle cx="2.5" cy="0" r="1.6" fill="currentColor"/><path d="M0,-5 v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
const BANDIERINA = '<path d="M0,-7 v14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M1,-7 h9 l-3,4 l3,4 h-9 z" fill="currentColor"/>';

export const VIEWBOX = { w: 600, h: 420 };
export const GEO = {
  titoli_y: 22,
  tessere: { x0: 12, dx: 120, y0: 34, dy: 34, w: 112, h: 28, per_colonna: 7 },
  taglio_y: 288,
  modello: { x: 256, y: 34, w: 164, h: 46 },
  contesto: { x: 256, y: 92, w: 164, h: 194, pill_x: 264, pill_w: 148, pill_h: 28, pill_y: { capsula: 122, turni: 158, stato: 194 }, numero_y: 252, token_y: 274 },
  stato: { x: 432, y: 34, w: 160, h: 252, y0: 38, dy: 48 },
  archivio: { x: 8, y: 300, w: 236, h: 52 },
  memoria: { x: 256, y: 300, w: 336, h: 52, card_y: 326, card_h: 22 },
  bolla: { x: 46, y: 362, w: 546, h: 50 },
  agente: { cx: 24, cy: 387, r: 14 },
};

const STILE = `
.lz-${COMPONENTE} .ls-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .ls-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ls-riga { font-size: 14px; margin: 8px 0; }
.lz-${COMPONENTE} .ls-azioni { display: grid; gap: 6px; margin-top: 8px; }
.lz-${COMPONENTE} .ls-azioni .btn { justify-content: center; }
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
  const k = n === 1 && T[`${chiave}_1`] !== undefined ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
export const migliaia = (sc, n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sc.testi.sep_migliaia);

/** Eventi di un turno, nei 4 tipi: messaggio del cliente, chiamata a strumento, risultato, risposta dell'agente. */
export function eventi(t) {
  const ev = [{ tipo: "utente", testo: t.utente }];
  if (t.strumento) ev.push({ tipo: "strumento", testo: t.strumento.nome }, { tipo: "risultato", testo: t.strumento.risultato });
  ev.push({ tipo: "agente", testo: t.agente });
  return ev;
}
export const eventiFinoA = (sc, n) => sc.turni.slice(0, n).reduce((a, t) => a + eventi(t).length, 0);
/** La sessione e' persa? (riavvio con archivio solo in memoria, oppure sessione chiusa) */
export function persa(s) {
  return s.evento === "chiusa" || (s.evento === "riavviata" && s.archivio === "memoria");
}
/** Lo stato (appunti di lavoro) dopo n turni: ogni turno sovrascrive solo i campi che cambia. */
export function statoSessione(sc, n) {
  const st = { ...sc.stato_iniziale };
  for (const t of sc.turni.slice(0, n)) Object.assign(st, t.stato || {});
  return st;
}
/** Turno da cui la compattazione e' scattata (il primo turno tagliato fuori dalla regola), o null. */
export function turnoTaglio(sc, s) {
  const C = sc.compattazione;
  if (s.strategia === "nessuna") return null;
  if (s.trigger === "tempo") return C.pausa_dopo_turno + 1;
  if (s.trigger === "evento") return C.evento_al_turno + 1;
  if (s.strategia !== "tetto") return C.ultimi_n + 1;
  let somma = 0;
  for (let i = 0; i < sc.turni.length; i++) { somma += sc.turni[i].token; if (somma > C.tetto_token) return i + 1; }
  return null;
}
/** Quali turni entrano nel contesto dopo n turni giocati: compattazione, se il momento scelto e' arrivato. */
export function compatta(sc, s) {
  const giocati = sc.turni.slice(0, s.turni);
  const tokenArchivio = giocati.reduce((a, t) => a + t.token, 0);
  const C = sc.compattazione;
  const taglio = turnoTaglio(sc, s);
  const scattata = taglio !== null && s.turni >= taglio;
  let tenuti = giocati.map((t) => t.id);
  let capsula = null;
  if (scattata && s.strategia === "ultimi") tenuti = tenuti.slice(-C.ultimi_n);
  if (scattata && s.strategia === "tetto") {
    const presi = [];
    let somma = 0;
    for (const t of [...giocati].reverse()) {
      if (somma + t.token > C.tetto_token) break;
      somma += t.token;
      presi.unshift(t.id);
    }
    tenuti = presi;
  }
  if (scattata && s.strategia === "riassunto") {
    const vecchi = giocati.slice(0, -C.recenti_interi);
    tenuti = giocati.slice(-C.recenti_interi).map((t) => t.id);
    const numeri = vecchi.map((t) => sc.turni.indexOf(t) + 1);
    const fatti = C.fatti.filter((f) => numeri.includes(f.turno) && (!s.aggressivo || f.anche_aggressivo));
    capsula = { turni: vecchi.map((t) => t.id), fatti, persi: C.fatti.filter((f) => numeri.includes(f.turno) && !fatti.includes(f)), token: C.token_capsula_base + fatti.length * C.token_per_fatto };
  }
  const tokenContesto = giocati.filter((t) => tenuti.includes(t.id)).reduce((a, t) => a + t.token, 0) + (capsula ? capsula.token : 0);
  const decisione = sc.turni.find((t) => t.decisione);
  const lunedi = s.turni >= sc.turni.indexOf(decisione) + 1 && (tenuti.includes(decisione.id) || Boolean(capsula && capsula.fatti.some((f) => f.decisione)));
  return {
    scattata, taglio, tenuti, capsula, token_archivio: tokenArchivio, token_contesto: tokenContesto, lunedi_nel_contesto: lunedi, decisione: decisione.id,
    eventi_contesto: giocati.filter((t) => tenuti.includes(t.id)).reduce((a, t) => a + eventi(t).length, 0) + (capsula ? capsula.fatti.length : 0),
  };
}
/** La risposta dell'agente al turno in cui il cliente chiede quando lo si richiama (nessuna prima di quel turno). */
export function prossimaMossa(sc, s) {
  if (persa(s) || s.turni < sc.turno_domanda) return null;
  const c = compatta(sc, s);
  return { ok: c.lunedi_nel_contesto, testo: c.lunedi_nel_contesto ? sc.testi.mossa_ok : sc.testi.mossa_lunedi, bolla: c.lunedi_nel_contesto ? sc.testi.b_mossa_ok : sc.testi.b_mossa_lunedi };
}
/** Che cosa sopravvive alla chiusura e il giudizio sulle card scelte (Decidi tu). */
export function fine(sc, s) {
  const dette = sc.memoria.filter((m) => m.turno <= s.turni);
  const sopravvive = s.evento === "chiusa" ? dette.filter((m) => s.memoria.includes(m.id)).map((m) => m.id) : [];
  const utili = dette.filter((m) => !m.inutile).map((m) => m.id);
  const inutili = sopravvive.filter((id) => sc.memoria.find((m) => m.id === id).inutile);
  const presi = sopravvive.filter((id) => utili.includes(id));
  const mancano = utili.filter((id) => !sopravvive.includes(id));
  return { persa: persa(s), sopravvive, inutili, presi, mancano, totaleUtili: utili.length, perfetto: s.evento === "chiusa" && !inutili.length && !mancano.length };
}
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo prima di «Avvia»: nessun turno in scena, stato iniziale, archivio vuoto. */
export function quadroIniziale(sc) {
  return { tessere: 0, eventi: 0, stato: { ...sc.stato_iniziale }, token: 0 };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
export function riquadroTessera(i) {
  const t = G.tessere;
  const col = Math.floor(i / t.per_colonna), riga = i % t.per_colonna;
  return { x: t.x0 + col * t.dx, y: t.y0 + riga * t.dy, w: t.w, h: t.h };
}
export function limiti() {
  return {
    pill: { max: G.contesto.pill_w - 16, px: PX.testo },
    valore: { max: G.stato.w - 16, righe: 2, px: PX.testo },
    nome_stato: { max: G.stato.w - 16, px: PX.testo },
    archivio: { max: G.archivio.w - 52, px: PX.testo },
    card: { max: G.memoria.w - 16, px: PX.testo },
    bolla: { max: G.bolla.w - 24, righe: 2, px: PX.testo },
    nota: { max: 220, righe: 2, px: PX.testo },
  };
}
/** Posizioni delle card nella memoria (in fila, larghe quanto il loro nome). */
export function posizioniCard(sc, ids, kit) {
  let x = G.memoria.x + 8;
  return ids.map((id) => {
    const m = sc.memoria.find((y) => y.id === id);
    const w = kit.larghezzaStimata(m.breve, PX.testo, { grassetto: true }) + 16;
    const r = { id, x, y: G.memoria.card_y, w, h: G.memoria.card_h };
    x += w + 6;
    return r;
  });
}
/** Etichette fisse (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc) {
  const E = sc.etichette;
  const out = [
    { id: "col_archivio", x: G.tessere.x0, y: G.titoli_y, anchor: "start", testo: E.col_archivio, px: PX.testo, grassetto: true },
    { id: "col_stato", x: G.stato.x + 4, y: G.titoli_y, anchor: "start", testo: E.col_stato, px: PX.testo, grassetto: true },
    { id: "modello", x: G.modello.x + 44, y: G.modello.y + 28, anchor: "start", testo: E.modello, px: PX.testo + 1, grassetto: true },
    { id: "col_contesto", x: G.contesto.x + 8, y: G.contesto.y + 20, anchor: "start", testo: E.col_contesto, px: PX.testo, grassetto: true },
    { id: "token", x: G.contesto.pill_x, y: G.contesto.token_y, anchor: "start", testo: E.token, px: PX.testo, grassetto: false },
    { id: "archivio_titolo", x: G.archivio.x + 44, y: G.archivio.y + 20, anchor: "start", testo: E.archivio_titolo, px: PX.testo, grassetto: true },
    { id: "col_memoria", x: G.memoria.x + 8, y: G.memoria.y + 18, anchor: "start", testo: E.col_memoria, px: PX.testo, grassetto: true },
  ];
  sc.campi_stato.forEach((c, i) => out.push({ id: `campo_${i}`, x: G.stato.x + 8, y: G.stato.y0 + i * G.stato.dy + 15, anchor: "start", testo: sc.etichette_stato[c], px: PX.testo, grassetto: true }));
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Volo del pacchetto dal riquadro di un turno al modello, passando dal riquadro del contesto. */
export function segmentiPacchetto(i) {
  const r = riquadroTessera(i);
  const a = { x: r.x + r.w - 6, y: r.y + r.h / 2 };
  const m = { x: G.modello.x + G.modello.w / 2, y: G.modello.y + G.modello.h - 4 };
  return [{ cubica: [a, { x: a.x + 50, y: a.y }, { x: m.x, y: G.contesto.y + 60 }, m] }];
}
/** Volo di un fatto dal riquadro del suo turno alla capsula. */
export function segmentiFatto(i) {
  const r = riquadroTessera(i);
  const a = { x: r.x + r.w - 6, y: r.y + r.h / 2 };
  const z = { x: G.contesto.pill_x + 14, y: G.contesto.pill_y.capsula + G.contesto.pill_h / 2 };
  return [{ cubica: [a, { x: a.x + 40, y: a.y }, { x: z.x - 40, y: z.y }, z] }];
}
/** Volo di una card dal riquadro del suo turno alla memoria. */
export function segmentiCard(i, slot) {
  const r = riquadroTessera(i);
  const a = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  const z = { x: slot.x + slot.w / 2, y: slot.y + slot.h / 2 };
  return [{ cubica: [a, { x: a.x + 60, y: a.y + 40 }, { x: z.x, y: z.y - 50 }, z] }];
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
  const N = sc.turni.length;

  const s = { turni: 6, strategia: "nessuna", trigger: "conteggio", aggressivo: false, archivio: "database", evento: "attiva", memoria: [], comandi: ["avvia"] };
  let fase = "attesa";   // attesa | corsa | fatto
  let mostrati = 0;      // turni disegnati in scena

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario ls-avvia", onclick: () => avvia() }, E.avvia);
  const valTurni = h("b", {});
  const inTurni = h("input", { type: "range", min: 1, max: N, step: 1, "aria-label": E.turni });
  inTurni.addEventListener("input", () => { valTurni.textContent = riempi(T.formato_turni, { n: inTurni.value, tot: N }); });
  inTurni.addEventListener("change", () => cambia({ turni: Number(inTurni.value), evento: "attiva" }));
  zona.turni = h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, E.turni), valTurni), inTurni);
  const segmentato = (chiave, valori, etichetta, verticale) => {
    const bott = valori.map((v) => h("button", { type: "button", "data-v": v, "aria-pressed": "false", onclick: () => cambia({ [chiave]: v, ...(chiave === "archivio" ? { evento: "attiva" } : {}) }) }, E[`${chiave}_${v}`]));
    return { nodo: h("div", {}, h("h4", {}, etichetta), h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group", "aria-label": etichetta }, ...bott)), bott };
  };
  const segStr = segmentato("strategia", STRATEGIE, E.strategia, true);
  const segTrg = segmentato("trigger", TRIGGER, E.trigger, false);
  const segArc = segmentato("archivio", ARCHIVI, E.archivio, false);
  zona.strategia = segStr.nodo; zona.trigger = segTrg.nodo; zona.archivio = segArc.nodo;
  const inAggr = h("input", { type: "checkbox", "aria-label": E.aggressivo, onchange: (e) => cambia({ aggressivo: e.target.checked }) });
  zona.aggressivo = h("label", { class: "interruttore pericolo" }, h("span", {}, E.aggressivo), inAggr);
  zona.riavvia = h("div", { class: "ls-azioni" }, h("button", { class: "btn", onclick: () => riavvia() }, E.riavvia));
  const inMem = {};
  zona.memoria = h("div", {}, h("h4", {}, E.memoria_scelta), ...sc.memoria.map((m) => {
    const input = h("input", { type: "checkbox", "aria-label": m.testo, onchange: (e) => scegliCard(m.id, e.target.checked) });
    inMem[m.id] = input;
    return h("label", { class: "interruttore" }, h("span", {}, m.testo), input);
  }));
  zona.chiudi = h("div", { class: "ls-azioni" }, h("button", { class: "btn btn-primario", onclick: () => chiudi() }, E.chiudi));
  comandi.append(h("h3", {}, E.titolo_comandi), ...COMANDI.map((k) => zona[k]));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { tessere: [], campi: [] };
  (function costruisci() {
    const et = geometriaEtichette(sc);
    const testoFisso = (id, colore) => { const e = et.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: colore }, e.testo); };
    cam.append(testoFisso("col_archivio", C("tenue")), testoFisso("col_stato", C("tenue")));
    // tessere dei turni (nascoste finche' il turno non e' giocato)
    V.tessereG = s_("g", {});
    sc.turni.forEach((t, i) => {
      const r = riquadroTessera(i);
      const g = s_("g", { opacity: 0 });
      const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C("carta"), stroke: t.decisione ? C("avviso") : C("linea"), "stroke-width": t.decisione ? 2 : 1.5 });
      g.append(fondo, tx({ x: r.x + 8, y: r.y + 19, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, riempi(T.sigla_turno, { n: i + 1 })));
      eventi(t).forEach((ev, k) => g.append(s_("circle", { cx: r.x + 50 + k * 13, cy: r.y + r.h / 2, r: 5, fill: C(RUOLO_TIPO[ev.tipo]) })));
      if (t.decisione) { const b = s_("g", { transform: `translate(${r.x + r.w - 18},${r.y + r.h / 2})`, color: C("avviso", "testo") }); b.innerHTML = BANDIERINA; g.append(b); }
      V.tessereG.append(g);
      V.tessere.push({ g, fondo, r, decisione: Boolean(t.decisione) });
    });
    V.taglio = tx({ x: G.tessere.x0, y: G.taglio_y, "font-size": PX.testo, "font-weight": 700, fill: C("avviso", "testo") }, " ");
    cam.append(V.tessereG, V.taglio);
    // modello e contesto
    const M = G.modello;
    V.modello = s_("g", {}, s_("rect", { x: M.x, y: M.y, width: M.w, height: M.h, rx: 12, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 }));
    const ic = s_("g", { transform: `translate(${M.x + 24},${M.y + M.h / 2 + 1})`, color: C("carta") });
    ic.innerHTML = ICONA_AGENTE;
    V.modello.append(s_("circle", { cx: M.x + 24, cy: M.y + M.h / 2, r: 13, fill: C("agente", "testo") }), ic, testoFisso("modello", C("agente", "testo")));
    const K = G.contesto;
    V.contestoBox = s_("rect", { x: K.x, y: K.y, width: K.w, height: K.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    const pill = (id, ruolo) => {
      const g = s_("g", { opacity: 0 });
      const r = s_("rect", { x: K.pill_x, y: K.pill_y[id], width: K.pill_w, height: K.pill_h, rx: 14, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 });
      const t = tx({ x: K.pill_x + 10, y: K.pill_y[id] + 19, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, " ");
      g.append(r, t);
      return { g, r, t };
    };
    V.pill = { capsula: pill("capsula", "ragiona"), turni: pill("turni", "dato"), stato: pill("stato", "agente") };
    V.numero = tx({ x: K.pill_x, y: K.numero_y, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
    cam.append(V.modello, V.contestoBox, testoFisso("col_contesto", C("tenue")), V.pill.capsula.g, V.pill.turni.g, V.pill.stato.g, V.numero, testoFisso("token", C("tenue")));
    // stato
    const ST = G.stato;
    V.statoBox = s_("rect", { x: ST.x, y: ST.y, width: ST.w, height: ST.h, rx: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 1.5 });
    cam.append(V.statoBox);
    sc.campi_stato.forEach((c, i) => {
      const y0 = ST.y0 + i * ST.dy;
      const luce = s_("rect", { x: ST.x + 4, y: y0 + 1, width: ST.w - 8, height: ST.dy - 4, rx: 8, fill: C("azione", "chiaro"), opacity: 0 });
      const valore = s_("g", {});
      cam.append(luce, testoFisso(`campo_${i}`, C("tenue")), valore);
      V.campi.push({ id: c, luce, valore, y0 });
    });
    // archivio e memoria
    const A = G.archivio;
    V.archivioBox = s_("rect", { x: A.x, y: A.y, width: A.w, height: A.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    V.icona = s_("g", {});
    V.archivioT = tx({ x: A.x + 44, y: A.y + 40, "font-size": PX.testo, fill: C("inchiostro") }, " ");
    const Mm = G.memoria;
    V.memoriaBox = s_("rect", { x: Mm.x, y: Mm.y, width: Mm.w, height: Mm.h, rx: 12, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 1.5 });
    V.card = s_("g", {});
    cam.append(V.archivioBox, V.icona, testoFisso("archivio_titolo", C("tenue")), V.archivioT, V.memoriaBox, testoFisso("col_memoria", C("ok", "testo")), V.card);
    // prossima mossa
    const Ag = G.agente;
    const ia = s_("g", { transform: `translate(${Ag.cx},${Ag.cy + 1})`, color: C("carta") });
    ia.innerHTML = ICONA_AGENTE;
    const B = G.bolla;
    V.bollaFondo = s_("rect", { x: B.x, y: B.y, width: B.w, height: B.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    V.bollaTesto = s_("g", {});
    cam.append(s_("circle", { cx: Ag.cx, cy: Ag.cy, r: Ag.r, fill: C("agente", "testo") }), ia, V.bollaFondo, V.bollaTesto);
    V.volanti = s_("g", {});
    V.note = s_("g", {});
    cam.append(V.volanti, V.note);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const testoValore = (v) => (typeof v === "number" ? String(v) : v);
  function scriviCampo(k, valore, opaco) {
    const c = V.campi[k];
    const righe = kit.aCapoPx(testoValore(valore), PX.testo, limiti().valore.max);
    c.valore.replaceChildren(tx({ x: G.stato.x + 8, y: c.y0 + 31, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, righe.slice(0, 2)));
    c.valore.style.setProperty("opacity", opaco ? "0.35" : "1");
  }
  function scriviStato(n, opaco) {
    const st = statoSessione(sc, n);
    sc.campi_stato.forEach((c, k) => scriviCampo(k, st[c], opaco));
  }
  function scriviArchivio(n) {
    const dove = E[`archivio_${s.archivio}`];
    V.archivioBox.setAttribute("stroke", C("linea"));
    V.archivioBox.setAttribute("stroke-width", "1.5");
    V.archivioT.textContent = plurale(T, "archivio_eventi", n, { dove });
    V.icona.replaceChildren();
    const x = G.archivio.x + 12, y = G.archivio.y + 12;
    if (s.archivio === "database") {
      V.icona.append(s_("path", { d: `M${x},${y + 5} v18 a12,5 0 0,0 24,0 v-18`, fill: C("dato", "chiaro"), stroke: C("dato", "testo"), "stroke-width": 2 }), s_("ellipse", { cx: x + 12, cy: y + 5, rx: 12, ry: 5, fill: C("dato", "chiaro"), stroke: C("dato", "testo"), "stroke-width": 2 }));
    } else {
      V.icona.append(s_("rect", { x, y: y + 2, width: 24, height: 24, rx: 4, fill: C("azione", "chiaro"), stroke: C("azione", "testo"), "stroke-width": 2 }));
      for (let k = 0; k < 3; k++) V.icona.append(s_("line", { x1: x + 6 + k * 6, x2: x + 6 + k * 6, y1: y - 2, y2: y + 30, stroke: C("azione", "testo"), "stroke-width": 1.5 }));
    }
  }
  function scriviPill(c, persaOra) {
    const K = V.pill;
    const tenuti = c.tenuti.map((id) => sc.turni.findIndex((t) => t.id === id) + 1);
    K.capsula.g.style.setProperty("opacity", c.capsula && !persaOra ? "1" : "0");
    if (c.capsula) K.capsula.t.textContent = plurale(T, "pill_capsula", c.capsula.fatti.length);
    K.turni.g.style.setProperty("opacity", tenuti.length && !persaOra ? "1" : "0");
    if (tenuti.length) K.turni.t.textContent = riempi(T[tenuti.length === 1 ? "pill_turno" : "pill_turni"], { da: tenuti[0], a: tenuti.at(-1) });
    K.stato.g.style.setProperty("opacity", s.turni > 0 && !persaOra ? "1" : "0");
    K.stato.t.textContent = riempi(T.pill_stato, { n: sc.campi_stato.length });
    V.numero.textContent = persaOra ? "0" : migliaia(sc, c.token_contesto);
  }
  function scriviBolla(testo, ruolo) {
    V.bollaTesto.replaceChildren();
    V.bollaFondo.setAttribute("stroke", ruolo ? C(ruolo) : C("linea"));
    if (!testo) return;
    const righe = kit.aCapoPx(testo, PX.testo, limiti().bolla.max);
    V.bollaTesto.append(tx({ x: G.bolla.x + 12, y: G.bolla.y + (righe.length === 1 ? 30 : 21), "font-size": PX.testo, "font-weight": 600, fill: C(ruolo || "tenue", "testo") }, righe.slice(0, 2)));
  }
  function bollaDelloStato() {
    if (persa(s)) return s.evento === "riavviata" ? [T.b_persa, "errore"] : [null, null];
    const m = prossimaMossa(sc, s);
    if (!m) return [riempi(T.b_attesa, { n: sc.turno_domanda }), null];
    return [m.bolla, m.ok ? "ok" : "errore"];
  }
  function scriviCard() {
    V.card.replaceChildren();
    const ids = sc.memoria.map((m) => m.id).filter((id) => s.memoria.includes(id));
    for (const p of posizioniCard(sc, ids, kit)) {
      const m = sc.memoria.find((x) => x.id === p.id);
      const ruolo = m.inutile ? "neutro" : "ok";
      V.card.append(s_("g", { "data-card": p.id }, s_("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: 11, fill: C("carta"), stroke: C(ruolo, "testo"), "stroke-width": 1.5 }), tx({ x: p.x + 8, y: p.y + 16, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, m.breve)));
    }
  }
  /** Tessere al loro posto: le prime n visibili; con compatta, quelle fuori dal contesto sbiadite e tratteggiate. */
  function scriviTessere(n, c) {
    V.tessere.forEach((t, i) => {
      const fuori = c && c.scattata && !c.tenuti.includes(sc.turni[i].id);
      t.g.style.removeProperty("transform");
      t.g.style.setProperty("opacity", i < n ? (fuori ? String(kit.SCENA.sbiadito) : "1") : "0");
      t.g.setAttribute("opacity", "1");
      t.fondo.setAttribute("stroke-dasharray", fuori ? "5 3" : "none");
      t.fondo.setAttribute("stroke", t.decisione ? C("avviso") : C("linea"));
    });
    V.taglio.textContent = c && c.scattata ? riempi(T.taglio, { n: c.taglio }) : " ";
  }
  function disegnaStatico(n, conCompattazione) {
    V.volanti.replaceChildren(); V.note.replaceChildren();
    mostrati = n;
    const c = compatta(sc, { ...s, turni: n });
    const persaOra = persa(s) && n > 0;
    scriviTessere(persaOra ? 0 : n, conCompattazione ? c : null);
    scriviStato(persaOra ? 0 : n, false);
    scriviArchivio(persaOra ? 0 : eventiFinoA(sc, n));
    scriviPill(conCompattazione ? c : { ...c, scattata: false, tenuti: sc.turni.slice(0, n).map((t) => t.id), capsula: null, token_contesto: c.token_archivio }, persaOra || n === 0);
    scriviCard();
    if (n === 0 || !conCompattazione) scriviBolla(null, null);
    else { const [b, r] = bollaDelloStato(); scriviBolla(b, r); }
    if (persaOra) V.note.append(notaFerma(s.evento === "chiusa" ? E.sessione_chiusa : E.sessione_persa, "errore"));
  }
  function notaFerma(testo, ruolo) {
    const n = R.nota(V.note, { x: G.tessere.x0 + G.tessere.dx + G.tessere.w / 2 - 60, y: G.tessere.y0 + 110, testo, ancora: "middle", ruolo, grassetto: true, max: limiti().nota.max, maxRighe: 2 });
    n.g.setAttribute("opacity", "1");
    return n.g;
  }
  function aggiornaComandi() {
    const vis = new Set(s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    inTurni.value = String(s.turni);
    valTurni.textContent = riempi(T.formato_turni, { n: s.turni, tot: N });
    for (const [seg, k] of [[segStr, "strategia"], [segTrg, "trigger"], [segArc, "archivio"]]) seg.bott.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s[k])));
    inAggr.checked = s.aggressivo;
    for (const m of sc.memoria) inMem[m.id].checked = s.memoria.includes(m.id);
  }
  function disegnaDestra() {
    const c = compatta(sc, s);
    const f = fine(sc, s);
    const figli = [h("h3", {}, E.titolo_scheda)];
    const vivo = (cls, testo) => h("div", { class: `esito-scheda ${cls}`, "aria-live": "polite" }, h("div", {}, testo));
    if (fase !== "fatto") figli.push(vivo("neutro", fase === "corsa" ? T.in_corso : T.in_attesa));
    else if (s.evento === "chiusa") {
      figli.push(vivo(f.perfetto ? "ok" : "avviso", f.sopravvive.length ? riempi(T.fine_memoria, { fatti: f.sopravvive.map((id) => sc.memoria.find((m) => m.id === id).testo).join("; ") }) : T.fine_vuota));
      figli.push(h("p", { class: "ls-riga" }, plurale(T, "fine_scelta", f.presi.length, { utili: f.presi.length, totale: f.totaleUtili })));
      if (f.mancano.length) figli.push(h("p", { class: "ls-riga" }, riempi(T.fine_manca, { fatti: f.mancano.map((id) => sc.memoria.find((m) => m.id === id).testo).join("; ") })));
      if (f.inutili.length) figli.push(h("p", { class: "ls-riga" }, T.mem_inutile));
    } else if (s.evento === "riavviata") figli.push(vivo(s.archivio === "memoria" ? "male" : "ok", s.archivio === "memoria" ? T.riavvio_perso : T.riavvio_salvo));
    else figli.push(vivo("neutro", riempi(T.esito_turni, { n: s.turni, eventi: eventiFinoA(sc, s.turni) })));
    if (fase === "fatto" && !persa(s)) {
      figli.push(h("p", { class: "ls-riga" }, riempi(T.rimanda, { eventi: c.eventi_contesto, token: migliaia(sc, c.token_contesto) })));
      if (c.scattata) figli.push(h("p", { class: "ls-riga" }, T.archivio_resta));
      else if (s.strategia !== "nessuna") figli.push(h("p", { class: "ls-nota" }, T[`non_ancora_${s.trigger}`]));
      const m = prossimaMossa(sc, s);
      figli.push(m ? h("div", { class: `esito-scheda ${m.ok ? "ok" : "male"}` }, h("div", {}, m.testo)) : h("p", { class: "ls-nota" }, riempi(T.mossa_attesa, { n: sc.turno_domanda })));
      if (s.aggressivo) figli.push(h("p", { class: "ls-nota" }, T.nota_didattica));
    }
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ animazioni
  async function giocaTurno(i) {
    const t = V.tessere[i];
    const prima = statoSessione(sc, i), dopo = statoSessione(sc, i + 1);
    t.g.style.setProperty("opacity", "1");
    if (!(await R.anima(t.g, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: TM.ms_turno, curva: kit.CURVE.entra }))) return false;
    // il pacchetto (la sessione rimandata) vola al modello; intanto lo stato e i contatori si aggiornano
    const busta = s_("g", {}, s_("rect", { x: -12, y: -8, width: 24, height: 16, rx: 3, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 1.5 }), s_("path", { d: "M-12,-8 L0,1 L12,-8", fill: "none", stroke: C("agente"), "stroke-width": 1.5 }));
    V.volanti.append(busta);
    const tr = kit.tracciato(segmentiPacchetto(i));
    R.posiziona(busta, tr.inizio);
    const lavori = [R.viaggia(busta, tr, { durata: TM.ms_pacchetto }).then((ok) => { busta.remove(); if (ok) R.pulsa(V.modello, { scala: 1.04 }); return ok; })];
    sc.campi_stato.forEach((c, k) => {
      if (JSON.stringify(prima[c]) === JSON.stringify(dopo[c])) return;
      scriviCampo(k, dopo[c]);
      // la luce sul campo cambiato non ferma la conversazione: il turno successivo parte subito
      R.anima(V.campi[k].luce, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { durata: D.lunga, mantieni: false });
      R.anima(V.campi[k].valore, [{ opacity: 0, translate: "0px 5px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
    });
    const tok0 = sc.turni.slice(0, i).reduce((a, x) => a + x.token, 0), tok1 = tok0 + sc.turni[i].token;
    lavori.push(R.contatore(V.numero, tok0, tok1, { durata: TM.ms_pacchetto, formatta: (v) => migliaia(sc, v) }));
    V.pill.turni.g.style.setProperty("opacity", "1");
    V.pill.turni.t.textContent = riempi(T[i === 0 ? "pill_turno" : "pill_turni"], { da: 1, a: i + 1 });
    V.pill.stato.g.style.setProperty("opacity", "1");
    V.pill.stato.t.textContent = riempi(T.pill_stato, { n: sc.campi_stato.length });
    scriviArchivio(eventiFinoA(sc, i + 1));
    mostrati = i + 1;
    return (await Promise.all(lavori)).every(Boolean);
  }
  async function animaCompattazione() {
    const c = compatta(sc, s);
    if (c.scattata) {
      V.taglio.textContent = riempi(T.taglio, { n: c.taglio });
      await R.anima(V.taglio, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      const fuori = sc.turni.slice(0, s.turni).map((t, i) => i).filter((i) => !c.tenuti.includes(sc.turni[i].id));
      if (c.capsula) {
        // i fatti dei turni riassunti volano nella capsula; quelli persi dal riassunto aggressivo cadono e spariscono
        V.pill.capsula.g.style.setProperty("opacity", "1");
        V.pill.capsula.t.textContent = plurale(T, "pill_capsula", 0);
        let presi = 0;
        const voli = fuori.map((i, k) => {
          const num = i + 1;
          const fatto = sc.compattazione.fatti.find((f) => f.turno === num);
          if (!fatto) return Promise.resolve(true);
          const tenuto = c.capsula.fatti.includes(fatto);
          const p = s_("circle", { r: 6, fill: C(tenuto ? "ragiona" : "errore"), stroke: C("carta"), "stroke-width": 1.5 });
          V.volanti.append(p);
          const tr = kit.tracciato(segmentiFatto(i));
          R.posiziona(p, tr.inizio);
          return R.attendi(k * 90).then((ok) => ok && (tenuto
            ? R.viaggia(p, tr, { durata: TM.ms_compatta }).then((v) => { p.remove(); presi += 1; V.pill.capsula.t.textContent = plurale(T, "pill_capsula", presi); return v; })
            : R.viaggia(p, tr, { a: 0.35, durata: TM.ms_compatta * 0.5 }).then((v) => v && R.anima(p, [{ opacity: 1 }, { opacity: 0, translate: "0px 24px" }], { durata: D.media })).then((v) => { p.remove(); return v; })));
        });
        if (!(await Promise.all(voli)).every(Boolean)) return false;
        V.pill.capsula.t.textContent = plurale(T, "pill_capsula", c.capsula.fatti.length);
      }
      const sbiadisci = fuori.map((i) => { V.tessere[i].fondo.setAttribute("stroke-dasharray", "5 3"); return R.anima(V.tessere[i].g, [{ opacity: 1 }, { opacity: kit.SCENA.sbiadito }], { durata: D.media }); });
      const tenuti = c.tenuti.map((id) => sc.turni.findIndex((t) => t.id === id) + 1);
      V.pill.turni.t.textContent = riempi(T[tenuti.length === 1 ? "pill_turno" : "pill_turni"], { da: tenuti[0], a: tenuti.at(-1) });
      const conta = R.contatore(V.numero, c.token_archivio, c.token_contesto, { durata: D.lunga, formatta: (v) => migliaia(sc, v) });
      if (!(await Promise.all([...sbiadisci, conta, R.pulsa(V.pill.turni.g, { scala: 1.05 })])).every(Boolean)) return false;
    }
    scriviTessere(s.turni, c);
    scriviPill(c, false);
    const [b, r] = bollaDelloStato();
    scriviBolla(b, r);
    const comparsa = R.anima(V.bollaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
    // la decisione del turno 3: si accende se e' ancora nel contesto, trema in rosso se si e' persa
    const m = prossimaMossa(sc, s);
    const k = sc.turni.findIndex((t) => t.id === c.decisione);
    if (m && k < s.turni) {
      const t = V.tessere[k];
      t.fondo.setAttribute("stroke", C(m.ok ? "ok" : "errore"));
      t.g.style.setProperty("opacity", "1");
      await Promise.all([comparsa, m.ok ? R.pulsa(t.g, { scala: 1.06 }) : R.scuoti(t.g)]);
    } else await comparsa;
    return true;
  }
  async function avvia() {
    R.annulla();
    s.evento = "attiva";
    fase = "corsa";
    disegnaStatico(0, false);
    aggiornaComandi();
    disegnaDestra();
    const gen = R.generazione;
    for (let i = 0; i < s.turni; i++) {
      if (!(await giocaTurno(i))) return false;
    }
    if (!(await animaCompattazione()) || gen !== R.generazione) return false;
    fase = "fatto";
    disegnaDestra();
    return true;
  }
  async function continua(da) {
    fase = "corsa";
    disegnaDestra();
    const gen = R.generazione;
    for (let i = da; i < s.turni; i++) if (!(await giocaTurno(i))) return false;
    if (!(await animaCompattazione()) || gen !== R.generazione) return false;
    fase = "fatto";
    disegnaDestra();
    return true;
  }
  /** Fine della sessione (riavvio senza database o chiusura): le tessere cadono, lo stato si svuota. */
  async function crollo(etichetta) {
    const lavori = V.tessere.slice(0, mostrati).map((t, i) => R.anima(t.g, [{ opacity: Number(t.g.style.opacity || 1), translate: "0px 0px" }, { opacity: 0, translate: "0px 26px" }], { durata: TM.ms_crollo, ritardo: i * 40, curva: kit.CURVE.esce }));
    lavori.push(...V.campi.map((c) => R.anima(c.valore, [{ opacity: 0 }], { durata: TM.ms_crollo })));
    lavori.push(...Object.values(V.pill).map((p) => R.anima(p.g, [{ opacity: 0 }], { durata: TM.ms_crollo })));
    lavori.push(R.contatore(V.numero, Number(String(V.numero.textContent).replace(/\D/g, "")) || 0, 0, { durata: TM.ms_crollo, formatta: (v) => migliaia(sc, v) }));
    if (!(await Promise.all(lavori)).every(Boolean)) return false;
    V.taglio.textContent = " ";
    const n = R.nota(V.note, { x: G.tessere.x0 + G.tessere.dx + G.tessere.w / 2 - 60, y: G.tessere.y0 + 110, testo: etichetta, ancora: "middle", ruolo: "errore", grassetto: true, max: limiti().nota.max, maxRighe: 2 });
    return n.comparsa;
  }
  async function riavvia() {
    R.annulla();
    if (fase !== "fatto") disegnaStatico(s.turni, true);
    s.evento = "riavviata";
    fase = "corsa";
    aggiornaComandi();
    disegnaDestra();
    V.note.replaceChildren();
    if (!(await R.scuoti(V.icona, { ampiezza: 5 }))) return false;
    if (s.archivio === "memoria") {
      if (!(await crollo(E.sessione_persa))) return false;
      scriviArchivio(0);
      scriviBolla(T.b_persa, "errore");
      await R.anima(V.bollaTesto, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    } else {
      // dal database la sessione torna: le tessere riappaiono una dopo l'altra, lo stato si riscrive
      V.tessere.slice(0, mostrati).forEach((t) => t.g.style.setProperty("opacity", "0"));
      V.campi.forEach((c) => c.valore.style.setProperty("opacity", "0"));
      if (!(await R.pulsa(V.icona, { scala: 1.2 }))) return false;
      const c = compatta(sc, s);
      const ritorni = V.tessere.slice(0, mostrati).map((t, i) => {
        const fuori = c.scattata && !c.tenuti.includes(sc.turni[i].id);
        return R.anima(t.g, [{ opacity: 0, translate: "0px 18px" }, { opacity: fuori ? kit.SCENA.sbiadito : 1, translate: "0px 0px" }], { durata: D.media, ritardo: i * 50 });
      });
      ritorni.push(...V.campi.map((x) => R.anima(x.valore, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media, ritardo: 300 })));
      if (!(await Promise.all(ritorni)).every(Boolean)) return false;
      // la sessione e' tornata dal database: l'archivio si accende di verde (il perche' e' nella finestra 4)
      V.archivioBox.setAttribute("stroke", C("ok"));
      V.archivioBox.setAttribute("stroke-width", "2.5");
      if (!(await R.pulsa(V.icona, { scala: 1.2 }))) return false;
    }
    fase = "fatto";
    disegnaDestra();
    return true;
  }
  async function scegliCard(id, si) {
    const m = sc.memoria.find((x) => x.id === id);
    if (si && m.turno > s.turni) { inMem[id].checked = false; return false; }
    s.memoria = si ? [...s.memoria.filter((x) => x !== id), id] : s.memoria.filter((x) => x !== id);
    if (s.evento === "chiusa") { s.evento = "attiva"; R.annulla(); disegnaStatico(s.turni, true); fase = "fatto"; }
    if (fase === "attesa") { disegnaStatico(s.turni, true); fase = "fatto"; }
    scriviCard();
    disegnaDestra();
    if (!si) return true;
    // la card vola dal turno in cui e' stata detta al suo posto nella memoria
    const ids = sc.memoria.map((x) => x.id).filter((x) => s.memoria.includes(x));
    const slot = posizioniCard(sc, ids, kit).find((p) => p.id === id);
    const nodo = V.card.querySelector(`[data-card="${id}"]`);
    nodo.style.setProperty("opacity", "0");
    const p = s_("rect", { x: -16, y: -8, width: 32, height: 16, rx: 8, fill: C(m.inutile ? "neutro" : "ok") });
    V.volanti.append(p);
    const tr = kit.tracciato(segmentiCard(m.turno - 1, slot));
    R.posiziona(p, tr.inizio);
    const ok = await R.viaggia(p, tr, { durata: D.viaggio });
    p.remove();
    nodo.style.setProperty("opacity", "1");
    return ok && R.pulsa(nodo, { scala: 1.1 });
  }
  async function chiudi() {
    R.annulla();
    if (fase !== "fatto" || persa(s)) { s.evento = "attiva"; disegnaStatico(s.turni, true); }
    s.evento = "chiusa";
    fase = "corsa";
    aggiornaComandi();
    disegnaDestra();
    V.note.replaceChildren();
    scriviBolla(null, null);
    if (!(await crollo(E.sessione_chiusa))) return false;
    scriviArchivio(0);
    const carte = [...V.card.children].map((g) => R.pulsa(g, { scala: 1.12 }));
    await Promise.all(carte);
    fase = "fatto";
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    const prima = { ...s };
    Object.assign(s, diff);
    aggiornaComandi();
    if (fase !== "fatto" || prima.evento !== "attiva") return avvia();
    if ("turni" in diff && s.turni > mostrati) {
      disegnaStatico(mostrati, false);
      return continua(mostrati);
    }
    // stesso numero di turni (o meno): si riparte dalla storia intera e si rifa' la compattazione
    disegnaStatico(s.turni, false);
    fase = "corsa";
    disegnaDestra();
    const gen = R.generazione;
    return animaCompattazione().then((ok) => { if (ok && gen === R.generazione) { fase = "fatto"; disegnaDestra(); } return ok; });
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!(Number.isInteger(nuovo.turni) && nuovo.turni >= 1 && nuovo.turni <= N)) throw new Error("stato_animazione: turni fuori dai limiti");
    for (const [k, ammessiK] of [["strategia", STRATEGIE], ["trigger", TRIGGER], ["archivio", ARCHIVI], ["evento", EVENTI]]) if (!ammessiK.includes(nuovo[k])) throw new Error(`stato_animazione: ${k} sconosciuto «${nuovo[k]}»`);
    if (typeof nuovo.aggressivo !== "boolean") throw new Error("stato_animazione: aggressivo deve essere booleano");
    if (!Array.isArray(nuovo.memoria) || nuovo.memoria.some((id) => !sc.memoria.some((m) => m.id === id))) throw new Error("stato_animazione: memoria non valida");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo, { memoria: [...nuovo.memoria], comandi: [...nuovo.comandi], evento: "attiva" });
    fase = "attesa";
    disegnaStatico(0, false);
    scriviCard();
    aggiornaComandi();
    disegnaDestra();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, compatta: () => compatta(sc, s), regia: R, avvia, riavvia, chiudi },
  };
}
