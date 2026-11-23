// Lezione interattiva P2.3 "Ragionare e pianificare", con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Stesso compito, due modi di procedere.
// ReAct: a ogni giro una riga di tre carte (Pensiero, Azione, Osservazione) entra nella scena; un filo porta
// l'osservazione al pensiero del giro dopo (un gettone lo percorre: «il pensiero nasce da qui»). Gli imprevisti
// aggiungono un giro di adattamento (riga segnata); un pensiero che non segue la sua osservazione si accende di rosso
// con il filo rosso. Piano: la lista dei passi si scrive tutta, una persona la approva, l'agente spunta i passi; il
// passo che fallisce si barra, la lista si riscrive con le voci nuove segnate e una nuova approvazione. Due contatori
// in alto contano passi e approvazioni. «Decidi tu»: prima di ogni azione l'agente si ferma e lo studente sceglie la
// mossa fra quattro (ordine delle opzioni dallo scenario). Barra di riproduzione sotto la scena. Testi dallo scenario.

const COMPONENTE = "react_piano";
const PASSI = ["react", "imprevisti", "piano", "attenzione", "indovina"];
const GRUPPI = ["modalita", "imprevisto", "guasto", "dato", "mossa"];
const MODALITA = ["react", "piano"];
const IMPREVISTI = ["nessuno", "zero_lead", "email_mancante"];
const TIPI = ["pensiero", "azione", "osservazione"];
const RUOLO = { pensiero: "ragiona", azione: "azione", osservazione: "ok", fine: "agente" };
const PX = { titolo: 15, nome: 15, testo: 14, numero: 22 };

const STILE = `
.lz-${COMPONENTE} .rp-gruppo { display: grid; gap: 6px; margin: 4px 0 12px; }
.lz-${COMPONENTE} .rp-nota { font-size: 14px; color: var(--ka-tenue); margin: 2px 0 8px; }
.lz-${COMPONENTE} .rp-domanda { font-weight: 700; font-size: 14px; margin: 2px 0 4px; }
.lz-${COMPONENTE} .rp-opzioni { display: grid; gap: 6px; }
.lz-${COMPONENTE} .rp-opzioni .btn { justify-content: flex-start; text-align: left; white-space: normal; }
.lz-${COMPONENTE} .rp-barra { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 8px; }
.lz-${COMPONENTE} .rp-barra .velocita { display: flex; align-items: center; gap: 6px; font-size: .875rem; white-space: nowrap; }
.lz-${COMPONENTE} .rp-elenco { display: grid; gap: 6px; margin: 4px 0 10px; }
.lz-${COMPONENTE} .rp-elenco div { font-size: 14px; padding: 6px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .rp-elenco .pensiero { background: var(--ka-ragiona-chiaro); color: var(--ka-ragiona-testo); }
.lz-${COMPONENTE} .rp-elenco .azione { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); }
.lz-${COMPONENTE} .rp-elenco .osservazione, .lz-${COMPONENTE} .rp-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .rp-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .rp-elenco .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .rp-elenco .agente { background: var(--ka-agente-chiaro); color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .rp-elenco b { display: block; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
function controlla(s) {
  if (!MODALITA.includes(s.modalita)) throw new Error(`modalita' sconosciuta: ${s.modalita}`);
  if (!IMPREVISTI.includes(s.imprevisto)) throw new Error(`imprevisto sconosciuto: ${s.imprevisto}`);
  for (const k of ["guasto_passo3", "indovina", "dato_sbagliato"]) if (typeof s[k] !== "boolean") throw new Error(`stato: ${k} non booleano`);
}

/**
 * Lavoro ReAct: carte {tipo, testo, breve, giro, cita?, adatta?, allarme?, mossa?}; ogni pensiero cita l'ultima
 * osservazione (indice della carta). I giri di adattamento (imprevisti) hanno adatta: true.
 */
export function pianificaReact(sc, s) {
  controlla(s);
  const T = sc.testi;
  const B = sc.brevi;
  const carte = [];
  let ultimaOss = null;
  let giro = 0;
  const pensa = (k, extra) => {
    giro += 1;
    const c = { tipo: "pensiero", chiave: k, testo: T[k], breve: B[k], giro, cita: ultimaOss, ...(extra || {}) };
    if (ultimaOss !== null) c.citaTesto = riempi(T.cita, { frase: carte[ultimaOss].testo });
    carte.push(c);
  };
  const agisci = (mossa, oss, extra) => {
    const m = sc.mosse[mossa];
    if (!m) throw new Error(`mossa sconosciuta: ${mossa}`);
    carte.push({ tipo: "azione", mossa, testo: m.testo, breve: m.breve, strumento: m.strumento, approvazione: m.approvazione, giro, ...(extra || {}) });
    carte.push({ tipo: "osservazione", chiave: oss, testo: T[oss], breve: B[oss], giro, ...(extra || {}) });
    ultimaOss = carte.length - 1;
  };
  pensa("r_p1");
  agisci("cerca_caldi", s.imprevisto === "zero_lead" ? "r_o1_zero" : "r_o1", s.imprevisto === "zero_lead" ? { sorpresa: true } : null);
  if (s.imprevisto === "zero_lead") { pensa("r_p1z", { adatta: true }); agisci("cerca_punteggio", "r_o1z", { adatta: true }); }
  pensa("r_p2");
  agisci("valore", s.dato_sbagliato ? "r_o2_sbagliato" : "r_o2", s.dato_sbagliato ? { sorpresa: true } : null);
  if (s.dato_sbagliato) pensa("r_p3_sbagliato", { allarme: true, nota: T.allarme });
  else pensa("r_p3");
  agisci("scrivi", "r_o3");
  pensa("r_p4");
  agisci("rubrica", s.imprevisto === "email_mancante" ? "r_o4_manca" : "r_o4", s.imprevisto === "email_mancante" ? { sorpresa: true } : null);
  if (s.imprevisto === "email_mancante") { pensa("r_p4m", { adatta: true }); agisci("chiedi", "r_o4m", { adatta: true }); }
  pensa("r_p5");
  agisci("invia", "r_o5");
  giro += 1;
  carte.push({ tipo: "fine", chiave: "r_fine", testo: T.r_fine, breve: B.r_fine, giro, cita: ultimaOss, citaTesto: riempi(T.cita, { frase: carte[ultimaOss].testo }) });
  const azioni = carte.filter((c) => c.tipo === "azione");
  const esito = s.dato_sbagliato ? { tipo: "avviso", testo: T.esito_sbagliato }
    : { tipo: "ok", testo: s.imprevisto === "nessuno" ? T.esito_react : T.esito_react_adatta };
  return { modalita: "react", eventi: carte, giri: giro, contatori: { passi: azioni.length, approvazioni: azioni.filter((a) => a.approvazione).length }, esito };
}

/** Lavoro a piano: lista approvata, passi eseguiti, ripianificazione sul passo che fallisce. */
export function pianificaPiano(sc, s) {
  controlla(s);
  const T = sc.testi;
  const testo = (id) => {
    if (!sc.piano[id] || !sc.piano_brevi[id]) throw new Error(`passo di piano sconosciuto: ${id}`);
    return sc.piano[id];
  };
  const fallisce = { q1: s.imprevisto === "zero_lead", q3: s.guasto_passo3, q5: s.imprevisto === "email_mancante" };
  const sostituti = { q1: ["q1b"], q3: ["q3a"], q5: ["q5a", "q5b"] };
  const conApprovazione = new Set(["q5", "q5b"]);
  const voce = (id, nuovo) => ({ id, testo: testo(id), breve: sc.piano_brevi[id], stato: "da_fare", nuovo, approvazione: conApprovazione.has(id) });
  let voci = ["q1", "q2", "q3", "q4", "q5"].map((id) => voce(id, false));
  const copia = () => voci.map((v) => ({ ...v }));
  const eventi = [{ tipo: "piano", voci: copia(), testo: riempi(T.p_piano, { n: voci.length }) }, { tipo: "approva", testo: T.p_approva }];
  let passi = 0, approvazioni = 1, ripiani = 0;
  for (let i = 0; i < voci.length; i++) {
    const v = voci[i];
    if (v.stato !== "da_fare") continue;
    passi += 1;
    if (fallisce[v.id]) {
      v.stato = "fallito";
      eventi.push({ tipo: "passo", indice: i, esito: "fallito", voci: copia(), testo: riempi(T[`p_fallito_${v.id}`], { n: i + 1 }) });
      v.stato = "tolto";
      const nuove = sostituti[v.id].map((id) => voce(id, true));
      voci = [...voci.slice(0, i + 1), ...nuove, ...voci.slice(i + 1)];
      ripiani += 1;
      approvazioni += 1;
      eventi.push({ tipo: "ripiano", indice: i, voci: copia(), testo: riempi(T.p_ripiano, { n: i + 1 }) }, { tipo: "approva", testo: T.p_approva });
      continue;
    }
    v.stato = "fatto";
    if (v.approvazione) approvazioni += 1;
    eventi.push({ tipo: "passo", indice: i, esito: "fatto", approvazione: v.approvazione, voci: copia(), testo: riempi(T.p_ok, { n: i + 1, passo: v.testo }) });
  }
  eventi.push({ tipo: "fine", testo: T.p_fine });
  return { modalita: "piano", eventi, contatori: { passi, approvazioni }, ripiani, voci: copia(), esito: { tipo: "ok", testo: ripiani ? T.esito_piano_ripiano : T.esito_piano } };
}

export function pianifica(sc, s) {
  return s.modalita === "react" ? pianificaReact(sc, s) : pianificaPiano(sc, s);
}
/** Contatori dopo i primi k eventi (la scena li fa contare mentre il lavoro avanza). */
export function contatoriFinoA(piano, k) {
  let passi = 0, approvazioni = 0;
  for (const ev of piano.eventi.slice(0, k)) {
    if (piano.modalita === "react") { if (ev.tipo === "azione") { passi += 1; if (ev.approvazione) approvazioni += 1; } }
    else if (ev.tipo === "passo") { passi += 1; if (ev.approvazione) approvazioni += 1; }
    else if (ev.tipo === "approva") approvazioni += 1;
  }
  return { passi, approvazioni };
}
/** Le opzioni di una mossa nell'ordine in cui si mostrano (scenario.mosse[...].ordine). */
export function opzioni(sc, mossa) {
  const m = sc.mosse[mossa];
  if (!m) throw new Error(`mossa sconosciuta: ${mossa}`);
  if (!Array.isArray(m.ordine) || m.ordine.length !== m.scelte.length || m.scelte.some((c) => !m.ordine.includes(c.id))) throw new Error(`ordine delle opzioni non valido per ${mossa}`);
  return m.ordine.map((id) => m.scelte.find((c) => c.id === id));
}
/** Valuta la mossa indovinata dallo studente prima di un'azione ReAct. */
export function valutaMossa(sc, mossa, scelta) {
  const m = sc.mosse[mossa];
  if (!m) throw new Error(`mossa sconosciuta: ${mossa}`);
  const opz = m.scelte.find((x) => x.id === scelta);
  if (!opz) throw new Error(`scelta sconosciuta: ${scelta}`);
  return { giusta: opz.giusta, testo: `${opz.giusta ? sc.testi.mossa_giusta : sc.testi.mossa_sbagliata} ${opz.perche}` };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 380 },
    compito: { x: 12, y: 30 },
    contatori: [{ x: 322, w: 100 }, { x: 430, w: 162 }],
    contatore_y: 8, contatore_h: 40,
    area: { y: 54, h: 318 },
    colonne: [8, 204, 400], carta: { w: 188, h: 40 }, passo_riga: 52, righe_visibili: 6,
    lista: { x: 8, w: 396, y0: 58, passo: 38, alta: 32 },
    approva: { x: 416, y: 58, w: 176, h: 64 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
/** Colonna di una carta: pensiero (e fine) a sinistra, azione al centro, osservazione a destra. */
export const colonna = (tipo) => (tipo === "azione" ? 1 : tipo === "osservazione" ? 2 : 0);
export function riquadroCarta(giro, tipo) {
  const x0 = F.colonne[colonna(tipo)];
  const y0 = F.area.y + 2 + (giro - 1) * F.passo_riga;
  return { x0, y0, x1: x0 + F.carta.w, y1: y0 + F.carta.h };
}
/** Scorrimento verticale della striscia dei giri perche' il giro g resti visibile. */
export function scorrimento(giro) {
  return Math.max(0, giro - F.righe_visibili) * F.passo_riga;
}
export function riquadroVoce(i) {
  const L = F.lista;
  const y0 = L.y0 + i * L.passo;
  return { x0: L.x, y0, x1: L.x + L.w, y1: y0 + L.alta };
}
/** Filo dall'osservazione del giro g al pensiero del giro g+1 (corre nello spazio fra le righe). */
export function segmentiLegame(daGiro, aGiro, daTipo = "osservazione") {
  const a = riquadroCarta(daGiro, daTipo), b = riquadroCarta(aGiro, "pensiero");
  const xa = (a.x0 + a.x1) / 2, xb = (b.x0 + b.x1) / 2;
  const y = (a.y1 + b.y0) / 2;
  return [
    { linea: [{ x: xa, y: a.y1 }, { x: xa, y: y - 2 }] },
    { cubica: [{ x: xa, y: y - 2 }, { x: xa, y }, { x: xa, y }, { x: xa - 4, y }] },
    { linea: [{ x: xa - 4, y }, { x: xb + 4, y }] },
    { cubica: [{ x: xb + 4, y }, { x: xb, y }, { x: xb, y }, { x: xb, y: y + 2 }] },
    { linea: [{ x: xb, y: y + 2 }, { x: xb, y: b.y0 }] },
  ];
}
export function limiti() {
  return {
    carta: { max: F.carta.w - 36 - 8, righe: 2, px: PX.testo },
    voce: { max: F.lista.w - 44 - 64, px: PX.testo },
    compito: { max: F.contatori[0].x - F.compito.x - 10, px: PX.titolo },
    contatore: { px: PX.testo },
  };
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Etichette fisse (compito, contatori, scheda dell'approvazione) per il disegno e le prove. */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const push = (e) => out.push({ px: PX.testo, grassetto: false, anchor: "start", ...e });
  push({ id: "compito", x: F.compito.x, y: F.compito.y, testo: sc.compito_breve, px: PX.titolo, grassetto: true });
  F.contatori.forEach((c, i) => {
    const r = { x0: c.x, y0: F.contatore_y, x1: c.x + c.w, y1: F.contatore_y + F.contatore_h };
    push({ id: `contatore_${i}`, x: c.x + 10, y: F.contatore_y + 25, testo: i === 0 ? E.passi : E.approvazioni, grassetto: true, riquadro: r, spazio_numero: 34 });
  });
  const A = F.approva;
  const ra = { x0: A.x, y0: A.y, x1: A.x + A.w, y1: A.y + A.h };
  push({ id: "persona", x: A.x + 48, y: A.y + 27, testo: E.persona, px: PX.nome, grassetto: true, riquadro: ra });
  push({ id: "persona_sotto", x: A.x + 48, y: A.y + 46, testo: E.persona_sotto, riquadro: ra });
  return out;
}

// ------------------------------------------------------------------ componente visivo

const ICONE = {
  pensiero: '<path d="M-7,4 C-12,4 -12,-4 -7,-4 C-7,-9 1,-10 3,-6 C8,-8 11,-2 8,1 C10,5 4,7 2,5 C0,8 -6,8 -7,4Z" fill="none" stroke="currentColor" stroke-width="2"/>',
  azione: '<circle r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M0,-9 V-6 M0,6 V9 M-9,0 H-6 M6,0 H9 M-6.4,-6.4 L-4.2,-4.2 M4.2,4.2 L6.4,6.4 M-6.4,6.4 L-4.2,4.2 M4.2,-4.2 L6.4,-6.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  osservazione: '<circle cx="-2" cy="-2" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2,2 L7,7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  fine: '<path d="M-6,0 L-2,5 L7,-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
};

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

  const s = { passo: "react", comandi: [], modalita: "react", imprevisto: "nessuno", guasto_passo3: false, indovina: false, dato_sbagliato: false };
  let piano = null;
  let diario = [];
  let risposte = [];       // mosse indovinate: {mossa, giusta, testo}
  let inAttesa = null;     // {mossa, risolvi}
  let mostrati = 0;        // eventi gia' disegnati
  let contaMostrata = { passi: 0, approvazioni: 0 };

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const gruppi = Object.fromEntries(GRUPPI.map((g) => [g, h("div", { class: "rp-gruppo" })]));
  const nessuno = h("p", { class: "rp-nota" }, E.comandi_nessuno);
  comandi.append(h("h3", {}, E.titolo_comandi), nessuno, ...GRUPPI.map((g) => gruppi[g]));
  const segModo = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.modalita }, ...sc.modalita.map((m) => h("button", { "data-v": m.id, onclick: () => cambia({ modalita: m.id }) }, m.nome)));
  gruppi.modalita.append(h("h4", {}, E.modalita), segModo);
  const segImpr = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.imprevisto }, ...sc.imprevisti.map((m) => h("button", { "data-v": m.id, onclick: () => cambia({ imprevisto: m.id }) }, m.nome)));
  gruppi.imprevisto.append(h("h4", {}, E.imprevisto), segImpr);
  const interruttore = (testo, chiave) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => cambia({ [chiave]: e.target.checked }) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const inGuasto = interruttore(E.guasto, "guasto_passo3");
  const inDato = interruttore(E.dato_sbagliato, "dato_sbagliato");
  gruppi.guasto.append(inGuasto.nodo);
  gruppi.dato.append(inDato.nodo);
  const domanda = h("div", { class: "rp-domanda" }, E.domanda_mossa);
  const boxOpzioni = h("div", { class: "rp-opzioni" });
  const notaMossa = h("p", { class: "rp-nota" }, E.mossa_attesa);
  gruppi.mossa.append(domanda, notaMossa, boxOpzioni);

  // ------------------------------------------------ ② scena + barra
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (id, attr = {}) => { const e = geo.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...attr }, e.testo); };
  const V = { carte: [], voci: [] };
  cam.append(et("compito", { fill: C("inchiostro") }));
  V.contatori = F.contatori.map((c, i) => {
    const fondo = s_("rect", { x: c.x, y: F.contatore_y, width: c.w, height: F.contatore_h, rx: 10, fill: C("carta"), stroke: C(i === 0 ? "azione" : "avviso"), "stroke-width": 2 });
    const etichetta = et(`contatore_${i}`, { fill: C(i === 0 ? "azione" : "avviso", "testo") });
    const numero = tx({ x: c.x + c.w - 10, y: F.contatore_y + 29, "text-anchor": "end", "font-size": PX.numero, "font-weight": 800, fill: C(i === 0 ? "azione" : "avviso", "testo") }, "0");
    cam.append(fondo, etichetta, numero);
    return { fondo, etichetta, numero };
  });
  // area dei giri (ReAct) con ritaglio, e area del piano
  const idRitaglio = `rp-ritaglio-${COMPONENTE}`;
  const defs = s_("defs", {}, s_("clipPath", { id: idRitaglio }, s_("rect", { x: 0, y: F.area.y - 2, width: F.vb.w, height: F.area.h + 4 })));
  S.svg.insertBefore(defs, S.svg.firstChild.nextSibling);
  V.gReact = s_("g", { "clip-path": `url(#${idRitaglio})` });
  V.striscia = s_("g", {});
  V.gLegami = s_("g", {});
  V.gCarte = s_("g", {});
  V.striscia.append(V.gCarte, V.gLegami); // i fili sopra le carte: corrono negli spazi fra le righe e si vedono interi
  V.gReact.append(V.striscia);
  V.gettone = s_("circle", { r: 6, fill: C("ragiona"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
  R.posiziona(V.gettone, { x: F.colonne[2] + F.carta.w / 2, y: F.area.y + F.carta.h });
  V.striscia.append(V.gettone);
  V.gPiano = s_("g", {});
  V.gVoci = s_("g", {});
  const A = F.approva;
  V.approva = s_("g", {});
  V.approvaFondo = s_("rect", { x: A.x, y: A.y, width: A.w, height: A.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
  const icona = s_("g", { transform: `translate(${A.x + 24},${A.y + A.h / 2})` });
  icona.innerHTML = `<circle cy="-6" r="7" fill="none" stroke="${C("avviso", "testo")}" stroke-width="2.4"/><path d="M-12,14 C-12,3 12,3 12,14" fill="none" stroke="${C("avviso", "testo")}" stroke-width="2.4"/>`;
  V.timbro = s_("g", { opacity: 0, transform: `translate(${A.x + A.w - 18},${A.y + 16})` }, s_("circle", { r: 11, fill: C("ok", "testo") }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.segno_ok));
  V.approva.append(V.approvaFondo, icona, et("persona", { fill: C("avviso", "testo") }), et("persona_sotto", { fill: C("tenue") }), V.timbro);
  V.cursore = s_("circle", { r: 6, fill: C("agente"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
  V.gPiano.append(V.gVoci, V.approva, V.cursore);
  cam.append(V.gReact, V.gPiano);
  V.attesa = tx({ x: F.vb.w / 2, y: F.area.y + F.area.h / 2, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, E.vuoto);
  cam.append(V.attesa);

  const btnAvvia = h("button", { class: "btn btn-primario", onclick: () => (seq.inCorso ? seq.pausa() : seq.avvia()) }, E.avvia);
  const btnPasso = h("button", { class: "btn", onclick: () => seq.passo() }, E.passo);
  const btnCapo = h("button", { class: "btn", onclick: () => seq.ricomincia() }, E.ricomincia);
  const vel = h("input", { type: "range", min: TM.velocita_min, max: TM.velocita_max, step: 0.25, value: TM.velocita_iniziale, "aria-label": E.velocita, oninput: (e) => { R.velocita = Number(e.target.value); } });
  R.velocita = TM.velocita_iniziale;
  const barra = h("div", { class: "rp-barra barra-riproduzione" }, btnAvvia, btnPasso, btnCapo, h("label", { class: "velocita" }, E.velocita, vel));
  scena.append(S.svg, barra);

  // ------------------------------------------------ ④ risultati
  const destra = h("aside", { class: "pannello destra" });
  const boxDiario = h("div", { class: "rp-elenco", "aria-live": "polite" });
  const boxEsito = h("div", { class: "rp-elenco" });
  destra.append(h("h3", {}, E.diario), boxDiario, boxEsito);
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function disegnaContatori(c) {
    V.contatori[0].numero.textContent = String(c.passi);
    if (s.indovina) {
      V.contatori[1].etichetta.textContent = E.indovinate;
      V.contatori[1].numero.textContent = riempi(E.su, { n: risposte.filter((r) => r.giusta).length, m: risposte.length });
    } else {
      V.contatori[1].etichetta.textContent = E.approvazioni;
      V.contatori[1].numero.textContent = String(c.approvazioni);
    }
  }
  async function contaFino(c) {
    const da = contaMostrata;
    contaMostrata = c;
    const lavori = [];
    if (c.passi !== da.passi) { lavori.push(R.contatore(V.contatori[0].numero, da.passi, c.passi, { durata: D.media })); R.pulsa(V.contatori[0].fondo, { scala: 1.06 }); }
    if (!s.indovina && c.approvazioni !== da.approvazioni) { lavori.push(R.contatore(V.contatori[1].numero, da.approvazioni, c.approvazioni, { durata: D.media })); R.pulsa(V.contatori[1].fondo, { scala: 1.06 }); }
    return (await Promise.all(lavori)).every(Boolean);
  }
  function testoCarta(ev) { return kit.aCapoPx(ev.breve, PX.testo, limiti().carta.max); }
  /** Una carta (pensiero, azione, osservazione o fine) nel suo posto della striscia. */
  function costruisciCarta(ev, o = {}) {
    const tipo = ev.tipo;
    const r = riquadroCarta(ev.giro, tipo);
    const ruolo = ev.allarme ? "errore" : RUOLO[tipo];
    const g = s_("g", { opacity: o.nascosta ? 0 : 1 });
    const segnata = ev.adatta || ev.sorpresa;
    const fondo = s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 10, fill: C(ev.allarme ? "errore" : segnata ? "avviso" : RUOLO[tipo], "chiaro"), stroke: C(ruolo, ev.allarme ? "testo" : "tinta"), "stroke-width": ev.allarme ? 2.5 : 2, "stroke-dasharray": o.domanda ? "6 5" : "none" });
    const ic = s_("g", { transform: `translate(${r.x0 + 17},${(r.y0 + r.y1) / 2})`, color: C(ruolo, "testo") });
    ic.innerHTML = ICONE[tipo];
    g.append(fondo, ic);
    if (o.domanda) {
      const righe = kit.aCapoPx(E.attesa_mossa, PX.testo, limiti().carta.max);
      g.append(tx({ x: r.x0 + 34, y: righe.length === 1 ? r.y0 + 25 : r.y0 + 17, "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, righe));
    } else {
      const righe = testoCarta(ev);
      const y0 = righe.length === 1 ? r.y0 + 25 : r.y0 + 17;
      g.append(tx({ x: r.x0 + 34, y: y0, "font-size": PX.testo, "font-weight": 600, fill: C(ev.allarme ? "errore" : "inchiostro", ev.allarme ? "testo" : "tinta") }, righe));
    }
    let segno = null;
    if (ev.allarme || o.marchio) {
      const giusta = o.marchio === "giusta";
      segno = s_("g", { transform: `translate(${r.x1 - 4},${r.y0 + 4})` }, s_("circle", { r: 10, fill: C(ev.allarme ? "errore" : giusta ? "ok" : "errore", "testo"), stroke: C("carta"), "stroke-width": 2 }),
        tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, ev.allarme ? E.segno_allarme : giusta ? E.segno_ok : E.segno_ko));
      g.append(segno);
    }
    V.gCarte.append(g);
    return { g, fondo, segno, r };
  }
  function costruisciLegame(ev, idx) {
    if (ev.tipo !== "pensiero" && ev.tipo !== "fine") return null;
    if (ev.cita === null || ev.cita === undefined) return null;
    const oss = piano.eventi[ev.cita];
    const tr = kit.tracciato(segmentiLegame(oss.giro, ev.giro));
    const p = s_("path", { d: tr.d, fill: "none", stroke: ev.allarme ? C("errore") : C("ragiona"), "stroke-width": 2.5, "stroke-dasharray": ev.allarme ? "6 5" : "none", opacity: 0.85, "stroke-linejoin": "round" });
    V.gLegami.append(p);
    return { p, tr, idx };
  }
  function costruisciVoci(voci, o = {}) {
    V.gVoci.replaceChildren();
    V.voci = voci.map((v, i) => {
      const r = riquadroVoce(i);
      const stato = v.stato;
      const ruolo = stato === "fatto" ? "ok" : stato === "fallito" ? "errore" : stato === "tolto" ? "neutro" : v.nuovo ? "avviso" : "linea";
      const g = s_("g", { opacity: (o.nascoste && !o.mostra?.includes(i)) ? 0 : stato === "tolto" ? 0.55 : 1 });
      const fondo = s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 8, fill: ruolo === "linea" ? C("carta") : C(ruolo, "chiaro"), stroke: ruolo === "linea" ? C("linea") : C(ruolo, ruolo === "neutro" ? "tinta" : "testo"), "stroke-width": 1.8 });
      const num = s_("g", { transform: `translate(${r.x0 + 18},${(r.y0 + r.y1) / 2})` }, s_("circle", { r: 11, fill: stato === "fatto" ? C("ok", "testo") : stato === "fallito" ? C("errore", "testo") : C("agente", "chiaro") }),
        tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: stato === "fatto" || stato === "fallito" ? C("carta") : C("agente", "testo") }, stato === "fatto" ? E.segno_ok : stato === "fallito" ? E.segno_ko : String(i + 1)));
      const testo = tx({ x: r.x0 + 38, y: r.y0 + 21, "font-size": PX.testo, "font-weight": 600, fill: stato === "tolto" ? C("tenue") : C("inchiostro") }, v.breve);
      g.append(fondo, num, testo);
      if (stato === "tolto" || stato === "fallito") {
        const w = kit.larghezzaStimata(v.breve, PX.testo);
        g.append(s_("line", { x1: r.x0 + 36, x2: r.x0 + 40 + w, y1: r.y0 + 16, y2: r.y0 + 16, stroke: C(stato === "fallito" ? "errore" : "tenue", "testo"), "stroke-width": 2 }));
      }
      let xd = r.x1 - 8;
      if (v.approvazione) {
        const pi = s_("g", { transform: `translate(${xd - 10},${(r.y0 + r.y1) / 2})` });
        pi.innerHTML = `<circle cy="-4" r="4" fill="none" stroke="${C("avviso", "testo")}" stroke-width="2"/><path d="M-8,9 C-8,2 8,2 8,9" fill="none" stroke="${C("avviso", "testo")}" stroke-width="2"/>`;
        g.append(pi);
        xd -= 26;
      }
      if (v.nuovo) g.append(tx({ x: xd, y: r.y0 + 21, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("avviso", "testo") }, E.nuovo));
      V.gVoci.append(g);
      return { g, fondo, r };
    });
  }
  function voceDiario(testo, classe) { diario.push({ testo, classe }); disegnaDestra(); }
  function disegnaDestra() {
    boxDiario.replaceChildren(...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", {}, E.vuoto)]));
    if (boxDiario.lastElementChild && boxDiario.lastElementChild.scrollIntoView && diario.length) boxDiario.lastElementChild.scrollIntoView({ block: "nearest" });
    const finito = seq && seq.indice >= seq.totale && piano;
    const blocchi = [];
    if (finito) blocchi.push(h("div", { class: piano.esito.tipo === "ok" ? "ok" : "avviso" }, h("b", {}, E.esito), piano.esito.testo));
    if (s.indovina && risposte.length) blocchi.push(h("div", { class: "agente" }, h("b", {}, riempi(E.punteggio_mosse, { giuste: risposte.filter((r) => r.giusta).length, totali: risposte.length }))));
    boxEsito.replaceChildren(...blocchi);
  }
  function disegnaMossa() {
    if (!inAttesa) {
      boxOpzioni.replaceChildren();
      domanda.classList.add("nascosto");
      notaMossa.classList.remove("nascosto");
      return;
    }
    domanda.classList.remove("nascosto");
    notaMossa.classList.add("nascosto");
    boxOpzioni.replaceChildren(...opzioni(sc, inAttesa.mossa).map((o) => h("button", { class: "btn", "data-v": o.id, onclick: () => rispondi(o.id) }, o.testo)));
  }
  function aggiornaComandi() {
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    for (const g of s.comandi) comandi.append(gruppi[g]);
    nessuno.classList.toggle("nascosto", s.comandi.length > 0);
    segModo.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.modalita)));
    segImpr.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.imprevisto)));
    inGuasto.inp.checked = s.guasto_passo3;
    inDato.inp.checked = s.dato_sbagliato;
    btnAvvia.textContent = seq && seq.inCorso ? E.pausa : E.avvia;
    disegnaMossa();
  }
  function statoIniziale() {
    if (inAttesa) { const r = inAttesa.risolvi; inAttesa = null; r(false); }
    piano = pianifica(sc, s);
    diario = [];
    risposte = [];
    mostrati = 0;
    contaMostrata = { passi: 0, approvazioni: 0 };
    V.gCarte.replaceChildren();
    V.gLegami.replaceChildren();
    V.carte = [];
    V.striscia.style.removeProperty("transform");
    V.gettone.setAttribute("opacity", "0");
    V.cursore.setAttribute("opacity", "0");
    V.timbro.setAttribute("opacity", "0");
    V.approvaFondo.setAttribute("stroke", C("linea"));
    V.approvaFondo.setAttribute("fill", C("carta"));
    const react = s.modalita === "react";
    V.gReact.style.setProperty("display", react ? "inline" : "none");
    V.gPiano.style.setProperty("display", react ? "none" : "inline");
    V.gVoci.replaceChildren();
    V.attesa.setAttribute("opacity", "1");
    disegnaContatori(contaMostrata);
    disegnaDestra();
    aggiornaComandi();
  }

  // ------------------------------------------------ i passi del racconto
  /** Comparsa con scala centrata su un gruppo messo al suo posto con l'attributo transform (traslazione). */
  function comparsaScala(el, da, o = {}) {
    const t = kit.traslazioneDi(el.getAttribute("transform") || "");
    if (!t) throw new Error("comparsaScala: transform non di sola traslazione");
    el.style.setProperty("transform-box", "fill-box");
    el.style.setProperty("transform-origin", `calc(50% + ${t.x}px) calc(50% + ${t.y}px)`);
    const fot = o.opacita ? [{ opacity: 0, scale: String(da) }, { opacity: 1, scale: "1" }] : [{ scale: String(da) }, { scale: "1" }];
    return R.anima(el, fot, { durata: o.durata ?? D.breve * 1.6, curva: o.curva || kit.CURVE.rimbalzo, mantieni: false }).then((ok) => { el.style.removeProperty("transform-origin"); el.style.removeProperty("transform-box"); if (o.opacita) el.setAttribute("opacity", "1"); return ok; });
  }
  async function scorri(giro) {
    const y = scorrimento(giro);
    const attuale = V.striscia.dataset.scorrimento ? Number(V.striscia.dataset.scorrimento) : 0;
    if (y === attuale) return true;
    V.striscia.dataset.scorrimento = String(y);
    return R.anima(V.striscia, [{ transform: `translateY(${-attuale}px)` }, { transform: `translateY(${-y}px)` }], { durata: D.media, curva: kit.CURVE.muove });
  }
  function attendiScelta(mossa) {
    return new Promise((risolvi) => { inAttesa = { mossa, risolvi }; disegnaMossa(); });
  }
  function rispondi(id) {
    if (!inAttesa) return;
    const { mossa, risolvi } = inAttesa;
    const v = valutaMossa(sc, mossa, id);
    risposte.push({ mossa, giusta: v.giusta, testo: v.testo });
    voceDiario(riempi(E.risposta, { n: risposte.length, testo: v.testo }), v.giusta ? "ok" : "male");
    inAttesa = null;
    disegnaMossa();
    disegnaContatori(contaMostrata);
    risolvi(true);
  }
  async function eventoReact(ev, idx) {
    V.attesa.setAttribute("opacity", "0");
    if (!(await scorri(ev.giro))) return false;
    const tipoDiario = ev.tipo === "fine" ? "agente" : ev.tipo;
    // il filo dall'osservazione precedente: il gettone lo percorre, poi nasce il pensiero
    const legame = costruisciLegame(ev, idx);
    V.gettone.parentNode.append(V.gettone); // il gettone resta sopra fili e carte
    if (legame) {
      legame.p.setAttribute("opacity", "0.85");
      const okT = await R.traccia(legame.p, legame.tr.lunghezza, { durata: TM.ms_legame * 0.6 });
      if (!okT) return false;
      V.gettone.setAttribute("fill", ev.allarme ? C("errore") : C("ragiona"));
      V.gettone.setAttribute("opacity", "1");
      const okV = await R.viaggia(V.gettone, legame.tr, { durata: TM.ms_legame });
      V.gettone.setAttribute("opacity", "0");
      if (!okV) return false;
    }
    let marchio = null;
    if (ev.tipo === "azione" && s.indovina) {
      const attesa = costruisciCarta(ev, { domanda: true });
      R.pulsa(attesa.g, { scala: 1.04 });
      voceDiario(E.domanda_mossa, "azione");
      const ok = await attendiScelta(ev.mossa);
      attesa.g.remove();
      if (!ok) return false;
      marchio = risposte.at(-1).giusta ? "giusta" : "sbagliata";
    }
    const carta = costruisciCarta(ev, { nascosta: true, marchio });
    V.carte.push(carta);
    const da = ev.tipo === "osservazione" ? "16px" : "-16px";
    if (!(await R.anima(carta.g, [{ opacity: 0, translate: `${da} 0px` }, { opacity: 1, translate: "0px 0px" }], { durata: TM.ms_carta }))) return false;
    voceDiario(ev.citaTesto ? `${ev.testo} (${ev.citaTesto})` : ev.testo, tipoDiario);
    if (ev.allarme) { voceDiario(ev.nota, "male"); if (!(await R.scuoti(carta.g, { ampiezza: 8 }))) return false; }
    if (ev.sorpresa || ev.adatta) R.pulsa(carta.fondo, { scala: 1.04 });
    mostrati = idx + 1;
    return contaFino(contatoriFinoA(piano, mostrati));
  }
  async function eventoPiano(ev, idx) {
    V.attesa.setAttribute("opacity", "0");
    if (ev.tipo === "piano") {
      costruisciVoci(ev.voci, { nascoste: true });
      for (const v of V.voci) if (!(await R.anima(v.g, [{ opacity: 0, translate: "-12px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 4 }))) return false;
    } else if (ev.tipo === "approva") {
      V.approvaFondo.setAttribute("stroke", C("avviso"));
      V.approvaFondo.setAttribute("fill", C("avviso", "chiaro"));
      V.timbro.setAttribute("opacity", "1");
      if (!(await comparsaScala(V.timbro, 1.8, { opacita: true, durata: D.media }))) return false;
      if (!(await R.pulsa(V.approva, { scala: 1.05 }))) return false;
      V.approvaFondo.setAttribute("stroke", C("linea"));
      V.approvaFondo.setAttribute("fill", C("carta"));
    } else if (ev.tipo === "passo") {
      const r = riquadroVoce(ev.indice);
      V.cursore.setAttribute("opacity", "1");
      const da = V.cursore.style.transform ? null : { x: r.x0 + 4, y: F.lista.y0 };
      if (da) R.posiziona(V.cursore, da);
      if (!(await R.anima(V.cursore, [{ transform: `translate(${r.x0 + 4}px, ${(r.y0 + r.y1) / 2}px)` }], { durata: D.media, curva: kit.CURVE.muove }))) return false;
      costruisciVoci(ev.voci);
      const v = V.voci[ev.indice];
      if (ev.esito === "fallito") { if (!(await R.scuoti(v.g, { ampiezza: 8 }))) return false; }
      else if (!(await R.pulsa(v.fondo, { scala: 1.03 }))) return false;
    } else if (ev.tipo === "ripiano") {
      const prima = V.voci.length;
      const nuove = ev.voci.map((v, i) => (v.nuovo && i > ev.indice ? i : -1)).filter((i) => i >= 0);
      costruisciVoci(ev.voci, { nascoste: true, mostra: ev.voci.map((_, i) => i).filter((i) => !nuove.includes(i)) });
      // le voci sotto scendono per fare posto, poi le nuove entrano segnate
      const lavori = V.voci.map((v, i) => (i > ev.indice && !nuove.includes(i) ? R.anima(v.g, [{ translate: `0px ${-F.lista.passo * (ev.voci.length - prima)}px` }, { translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.muove }) : null)).filter(Boolean);
      if (!(await Promise.all(lavori)).every(Boolean)) return false;
      for (const i of nuove) if (!(await R.anima(V.voci[i].g, [{ opacity: 0, translate: "-16px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    } else if (ev.tipo === "fine") {
      V.cursore.setAttribute("opacity", "0");
    }
    voceDiario(ev.testo, ev.tipo === "approva" ? "avviso" : ev.esito === "fallito" ? "male" : ev.tipo === "ripiano" ? "avviso" : "agente");
    mostrati = idx + 1;
    return contaFino(contatoriFinoA(piano, mostrati));
  }

  const seq = R.sequenza({
    passi: () => piano.eventi.map((ev, i) => () => (piano.modalita === "react" ? eventoReact(ev, i) : eventoPiano(ev, i))),
    pausa: TM.ms_pausa,
    suReset: statoIniziale,
    suFine: () => disegnaDestra(),
    suStato: () => aggiornaComandi(),
  });

  function cambia(diff) {
    Object.assign(s, diff);
    seq.ricomincia();
    seq.avvia();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!Array.isArray(nuovo.comandi)) throw new Error("stato_animazione: comandi deve essere un elenco");
    for (const g of nuovo.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    controlla(nuovo);
    Object.assign(s, nuovo, { comandi: [...nuovo.comandi] });
    seq.ricomincia();
  }

  applica({});
  return {
    applica,
    distruggi() { if (inAttesa) { const r = inAttesa.risolvi; inAttesa = null; r(false); } R.annulla(); },
    _prova: { stato: s, regia: R, sequenza: seq, cambia, rispondi, pianifica: () => pianifica(sc, s), inAttesa: () => inAttesa },
  };
}
