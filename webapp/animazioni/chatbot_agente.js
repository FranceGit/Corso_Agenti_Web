// Lezione interattiva P1.1 "Dal chatbot all'agente", con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Una sola scena, due corsie: la scheda della richiesta scende dall'alto e si sdoppia.
// A sinistra il chatbot la trasforma in un fumetto di testo e il suo lavoro finisce («nel CRM: nessuna modifica»).
// A destra l'agente fissa l'obiettivo, tende un cavo verso CRM, email e calendario, un pacchetto va e torna, le
// osservazioni si accumulano come gettoni e alla fine compaiono le proposte da approvare: chi studia le approva o le
// scarta e le approvate volano nel CRM (il contatore delle modifiche conta). Senza strumenti i cavi sono tagliati e
// l'agente scrive solo un testo. «Decidi tu»: sei richieste scendono nella corsia scelta e si colorano dopo «Controlla».
// Tutti i testi, le richieste e i tempi arrivano dallo scenario della lezione.

const COMPONENTE = "chatbot_agente";
const VISTE = ["corsie", "decidi"];
const COMANDI = ["avvia", "richiesta", "strumenti", "approva", "decidi"];
const SCELTE = ["chatbot", "agente"];
const PX = { testo: 14, nome: 15, numero: 26 };
const RIGHE_FUMETTO = 3;

export const VIEWBOX = { w: 600, h: 410 };
export const GEO = {
  richiesta: { x: 120, y: 8, w: 360, h: 40 },
  corsia: { chatbot: { x: 8, y: 58, w: 212, h: 344 }, agente: { x: 228, y: 58, w: 364, h: 344 } },
  testata_y: 82,
  sotto_y: 102,
  fumetto: { x: 18, y: 138, w: 192, h: 84 },
  fine: { x: 114, y: 262 },
  crm_chatbot: { x: 18, y: 330, w: 192, h: 62 },
  obiettivo: { x: 236, y: 112, w: 348, h: 30 },
  agente: { x: 360, y: 152, w: 100, h: 36 },
  strumenti: { y: 212, h: 36, x: [236, 354, 472], w: 112 },
  oss: { x0: 236, x1: 584, y_etichetta: 272, y: 280, h: 24, passo_riga: 28, righe: 2, spazio: 8 },
  fumetto_agente: { x: 236, y: 282, w: 348, h: 78 },
  proposte: { y: 338, h: 62, x: [236, 354, 472], w: 112 },
  decidi: { y0: 132, passo: 34, h: 28 },
};

const ICONE_STRUMENTO = {
  crm: '<ellipse cx="0" cy="-8" rx="10" ry="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-10,-8 v14 c0,5 20,5 20,0 v-14 M-10,-1 c0,5 20,5 20,0" fill="none" stroke="currentColor" stroke-width="2"/>',
  calendario: '<rect x="-10" y="-8" width="20" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-10,-2 h20 M-5,-11 v5 M5,-11 v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  email: '<rect x="-11" y="-8" width="22" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M-10,-6 L0,2 L10,-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
};
const SEGNO = {
  ok: "M-5,0 L-1.5,3.5 L5,-3.5",
  no: "M-4,-4 L4,4 M4,-4 L-4,4",
};

const STILE = `
.lz-${COMPONENTE} .ca-diario { display: grid; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .ca-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-agente-chiaro); color: var(--ka-inchiostro); overflow-wrap: anywhere; }
.lz-${COMPONENTE} .ca-diario .oss { background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ca-diario .vuoto { background: none; color: var(--ka-tenue); }
.lz-${COMPONENTE} .ca-citazione { font-size: 14px; padding: 6px 10px; border-left: 4px solid var(--ka-neutro); background: var(--ka-neutro-chiaro); border-radius: 0 10px 10px 0; margin: 6px 0; }
.lz-${COMPONENTE} .ca-proposta { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 6px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .ca-proposta .ca-bottoni { display: flex; gap: 6px; margin-top: 6px; }
.lz-${COMPONENTE} .ca-proposta.approva { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ca-proposta.scarta { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .ca-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ca-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .ca-casi { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .ca-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .ca-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ca-caso.sbagliato, .lz-${COMPONENTE} .ca-caso.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .ca-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Singolare con il numero 1, se lo scenario ha la variante <chiave>_1. */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] !== undefined ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
export function richiestaDi(sc, id) {
  const r = sc.richieste.find((x) => x.id === id);
  if (!r) throw new Error(`richiesta sconosciuta: ${id}`);
  return r;
}

/**
 * Che cosa fanno le due corsie per la richiesta e gli strumenti dello stato. agente.tipo: "testo" (basta scrivere),
 * "senza" (lavoro sui programmi ma strumenti spenti), "azione" (chiamate agli strumenti e proposte da approvare).
 * Passi: ogni chiamata, ogni testo scritto e la preparazione delle proposte.
 */
export function confronta(sc, s) {
  const T = sc.testi;
  const r = richiestaDi(sc, s.richiesta);
  const chatbot = { passi: 1, testo: r.chatbot, breve: r.breve };
  const diario = [];
  let agente;
  if (r.tipo === "testo") {
    diario.push({ tipo: "ragiona", testo: T.rag_solo_testo }, { tipo: "scrive", testo: r.chatbot });
    agente = { tipo: "testo", passi: 1, chiamate: [], proposte: [], breve: r.breve, esito: { classe: "neutro", testo: T.esito_testo } };
  } else if (!s.strumenti) {
    diario.push({ tipo: "ragiona", testo: T.rag_senza_strumenti }, { tipo: "scrive", testo: r.senza_strumenti });
    agente = { tipo: "senza", passi: 1, chiamate: [], proposte: [], breve: r.senza_breve, esito: { classe: "avviso", testo: T.esito_senza_strumenti } };
  } else {
    diario.push({ tipo: "ragiona", testo: T.rag_inizio });
    for (const p of r.passi) {
      if (!sc.strumenti.some((x) => x.id === p.strumento)) throw new Error(`strumento sconosciuto: ${p.strumento}`);
      diario.push({ tipo: "chiama", testo: p.azione, strumento: p.strumento }, { tipo: "osserva", testo: p.osservazione, strumento: p.strumento });
    }
    diario.push({ tipo: "proposte", testo: T.proposte_pronte });
    agente = { tipo: "azione", passi: r.passi.length + 1, chiamate: r.passi, proposte: r.proposte, breve: null, esito: { classe: "ok", testo: r.esito } };
  }
  return { richiesta: r, chatbot, agente: { ...agente, diario, obiettivo: riempi(T.obiettivo_scena, { obiettivo: r.obiettivo_breve }) } };
}

/** Riscontro delle approvazioni: decisioni = { indice: "approva" | "scarta" }. */
export function valutaApprovazioni(sc, proposte, decisioni) {
  const T = sc.testi;
  for (const v of Object.values(decisioni)) if (!["approva", "scarta"].includes(v)) throw new Error(`decisione non valida: ${v}`);
  const fatte = Object.keys(decisioni).length;
  const giuste = Object.entries(decisioni).filter(([i, v]) => proposte[Number(i)] && proposte[Number(i)].giusta === v).length;
  const salvate = Object.values(decisioni).filter((v) => v === "approva").length;
  const base = riempi(T.decisioni, { fatte, totale: proposte.length, giuste });
  const completo = fatte === proposte.length;
  const tutte = completo && giuste === proposte.length;
  return { fatte, giuste, salvate, completo, tutte, testo: completo ? `${base} ${tutte ? T.tutte_giuste : T.qualche_errore}` : base };
}

/** Riscontro di «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.decidi.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.giusto ? "giusto" : "sbagliato";
    return { id: c.id, scelta, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali }) };
}

/** All'apertura del passo la corsa NON parte da sola: la fa partire chi studia con «Avvia» (o cambiando un comando). */
export const AVVIO_AL_PASSO = false;
/** Quadro della scena da fermo: prima della corsa contatori a zero, CRM vuoto, nessuna osservazione né proposta. */
export function quadroIniziale(sc, s) {
  const c = confronta(sc, s);
  return { passi_chatbot: 0, passi_agente: 0, modifiche: 0, osservazioni: 0, proposte: 0, fumetto: "", tagliati: c.agente.tipo === "senza" };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
export const riquadroStrumento = (i) => ({ x0: G.strumenti.x[i], x1: G.strumenti.x[i] + G.strumenti.w, y0: G.strumenti.y, y1: G.strumenti.y + G.strumenti.h });
export const riquadroProposta = (i) => ({ x0: G.proposte.x[i], x1: G.proposte.x[i] + G.proposte.w, y0: G.proposte.y, y1: G.proposte.y + G.proposte.h });
/** Posto di una richiesta del «Decidi tu» nella corsia scelta (o nel corridoio fra le corsie se manca la scelta). */
export function postoCaso(i, corsia) {
  const c = corsia === "nessuna" ? { x: G.corsia.chatbot.x, w: G.corsia.agente.x + G.corsia.agente.w - G.corsia.chatbot.x } : G.corsia[corsia];
  if (!c) throw new Error(`corsia sconosciuta: ${corsia}`);
  return { x0: c.x + 10, x1: c.x + c.w - 10, y0: G.decidi.y0 + i * G.decidi.passo, y1: G.decidi.y0 + i * G.decidi.passo + G.decidi.h };
}
/** Disposizione dei gettoni delle osservazioni: righe che vanno a capo dentro la corsia dell'agente. */
export function dispostaGettoni(kit, testi) {
  const O = G.oss;
  const out = [];
  let x = O.x0, riga = 0;
  for (const t of testi) {
    const w = kit.larghezzaStimata(t, PX.testo, { grassetto: true }) + 16;
    if (x + w > O.x1 && x > O.x0) { riga += 1; x = O.x0; }
    out.push({ testo: t, x0: x, x1: x + w, y0: O.y + riga * O.passo_riga, y1: O.y + riga * O.passo_riga + O.h, riga });
    x += w + O.spazio;
  }
  return out;
}
export function limiti() {
  return {
    richiesta: { max: G.richiesta.w - 24, px: PX.nome },
    fumetto: { max: G.fumetto.w - 20, righe: RIGHE_FUMETTO, px: PX.testo },
    fumetto_agente: { max: G.fumetto_agente.w - 20, righe: RIGHE_FUMETTO, px: PX.testo },
    obiettivo: { max: G.obiettivo.w - 24, px: PX.testo },
    proposta: { max: G.proposte.w - 34, px: PX.testo },
    proposta_riga2: { max: G.proposte.w - 16, righe: 2, px: PX.testo },
    caso: { max: G.corsia.chatbot.w - 40, px: PX.testo },
    caso_vuoto: { max: G.corsia.agente.x + G.corsia.agente.w - G.corsia.chatbot.x - 40, px: PX.testo },
    crm: { max: G.crm_chatbot.w - 24, px: PX.testo },
    contatore: { max: 80, px: PX.nome },
    oss_righe: G.oss.righe,
  };
}
/** Etichette fisse della scena (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc, kit, vista = "corsie") {
  const E = sc.etichette;
  const out = [];
  for (const id of SCELTE) {
    const c = G.corsia[id];
    out.push({ id: `nome_${id}`, x: c.x + 12, y: G.testata_y, anchor: "start", testo: E[id], px: PX.nome, grassetto: true, riquadro: box(c) });
    kit.aCapoPx(E[`${id}_breve`], PX.testo, c.w - 24).forEach((r, k) => out.push({ id: `sotto_${id}`, x: c.x + 12, y: G.sotto_y + k * 17, anchor: "start", testo: r, px: PX.testo, riquadro: box(c) }));
  }
  if (vista === "corsie") {
    out.push({ id: "nel_crm", x: G.crm_chatbot.x + 12, y: G.crm_chatbot.y + 22, anchor: "start", testo: E.nel_crm, px: PX.testo, grassetto: true, riquadro: box(G.crm_chatbot) });
    out.push({ id: "agente", x: G.agente.x + G.agente.w / 2, y: G.agente.y + 23, anchor: "middle", testo: E.agente_centro, px: PX.testo, grassetto: true, riquadro: box(G.agente) });
    sc.strumenti.forEach((t, i) => { const r = riquadroStrumento(i); out.push({ id: `str_${t.id}`, x: r.x0 + 27, y: r.y0 + 23, anchor: "start", testo: t.nome, px: PX.testo, grassetto: true, riquadro: r }); });
    out.push({ id: "oss", x: G.oss.x0, y: G.oss.y_etichetta, anchor: "start", testo: E.osservazioni, px: PX.testo, grassetto: true });
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Tracciato della richiesta che scende dalla scheda in alto fino alla corsia (punto di arrivo). */
export function segmentiDiscesa(corsia) {
  const da = { x: G.richiesta.x + G.richiesta.w / 2, y: G.richiesta.y + G.richiesta.h };
  const a = corsia === "chatbot" ? { x: G.fumetto.x + G.fumetto.w / 2, y: G.fumetto.y + 10 } : { x: G.obiettivo.x + G.obiettivo.w / 2, y: G.obiettivo.y + 4 };
  return [{ cubica: [da, { x: da.x, y: da.y + 40 }, { x: a.x, y: a.y - 50 }, a] }];
}
/** Cavo dall'agente allo strumento i. */
export function segmentiCavo(i) {
  const da = { x: G.agente.x + G.agente.w / 2, y: G.agente.y + G.agente.h };
  const r = riquadroStrumento(i);
  const a = { x: (r.x0 + r.x1) / 2, y: r.y0 };
  return [{ cubica: [da, { x: da.x, y: da.y + 12 }, { x: a.x, y: a.y - 14 }, a] }];
}
/** Volo di una proposta approvata fino al CRM. */
export function segmentiVolo(i) {
  const p = riquadroProposta(i);
  const da = { x: (p.x0 + p.x1) / 2, y: p.y0 };
  const r = riquadroStrumento(0);
  const a = { x: (r.x0 + r.x1) / 2, y: r.y1 };
  return [{ cubica: [da, { x: da.x, y: da.y - 50 }, { x: a.x + 30, y: a.y + 40 }, a] }];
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
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { vista: "corsie", richiesta: sc.richieste[0].id, strumenti: true, comandi: ["avvia"], decisioni: {}, scelte: {}, verificato: false };
  let corso = null;          // confronto della corsa in scena
  let finito = false;        // la corsa e' arrivata alla fine (proposte visibili)
  let diario = [];
  let mostrati = Infinity;
  let modificheMostrate = 0;
  let inCorsa = false;       // una corsa e' in scena (l'esito non c'e' ancora)

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario ca-avvia", onclick: () => avvia() }, E.avvia);
  const segRichiesta = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.richiesta },
    ...sc.richieste.map((r) => h("button", { "data-v": r.id, onclick: () => cambia({ richiesta: r.id }) }, r.nome)));
  zona.richiesta = h("div", {}, h("h4", {}, E.richiesta), segRichiesta);
  const inStrumenti = h("input", { type: "checkbox", "aria-label": E.strumenti, onchange: (e) => cambia({ strumenti: e.target.checked }) });
  zona.strumenti = h("label", { class: "interruttore pericolo" }, h("span", {}, E.strumenti), inStrumenti);
  zona.approva = h("div", {});
  const tendine = {};
  zona.decidi = h("div", {});
  sc.decidi.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.caso, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...SCELTE.map((v) => h("option", { value: v }, E[`scelta_${v}`])));
    tendine[c.id] = sel;
    zona.decidi.append(h("label", { class: "ca-scelta" }, h("span", {}, `${riempi(T.caso, { n: i + 1 })} · ${c.testo}`), sel));
  });
  zona.decidi.append(h("button", { class: "btn btn-primario ca-avvia", onclick: () => controlla() }, E.controlla));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, zona.richiesta, zona.strumenti, zona.approva, zona.decidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  (function costruisci() {
    const rett = (r, attr) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, ...attr });
    // corsie
    V.corsia = {};
    for (const id of SCELTE) {
      const c = G.corsia[id];
      V.corsia[id] = s_("g", {}, rett(c, { fill: C("carta"), stroke: C(id === "agente" ? "agente" : "neutro", "chiaro"), "stroke-width": 2 }));
      cam.append(V.corsia[id]);
    }
    V.contatore = {};
    for (const id of SCELTE) {
      const c = G.corsia[id];
      V.contatore[id] = tx({ x: c.x + c.w - 12, y: G.testata_y, "text-anchor": "end", "font-size": PX.nome, "font-weight": 800, fill: C(id === "agente" ? "agente" : "neutro", "testo") }, " ");
      cam.append(V.contatore[id]);
    }
    V.fisse = s_("g", {});
    V.fisseCorsie = s_("g", {});
    for (const e of geometriaEtichette(sc, kit, "corsie")) {
      const t = tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: e.id === "agente" ? C("carta") : e.id === "nome_agente" ? C("agente", "testo") : e.grassetto ? C("inchiostro") : C("tenue") }, e.testo);
      (e.id.startsWith("nome_") || e.id.startsWith("sotto_") ? V.fisse : V.fisseCorsie).append(t);
      if (e.id === "agente") V.etAgente = t;
    }
    // scheda della richiesta in alto
    V.richiesta = s_("g", {}, rett(G.richiesta, { fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }));
    V.richiestaT = tx({ x: G.richiesta.x + G.richiesta.w / 2, y: G.richiesta.y + 26, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("dato", "testo") }, " ");
    V.richiesta.append(V.richiestaT);
    // corsia del chatbot: fumetto, fine, CRM
    V.chat = s_("g", {});
    V.fumetto = s_("g", { opacity: 0 });
    V.fumetto.append(rett(G.fumetto, { fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 }),
      s_("path", { d: `M${G.fumetto.x + 30},${G.fumetto.y + G.fumetto.h} l10,14 l8,-14`, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 }));
    V.fumettoT = s_("g", {});
    V.fumetto.append(V.fumettoT);
    V.fine = s_("g", { opacity: 0 });
    const wf = kit.larghezzaStimata(E.fine, PX.testo, { grassetto: true }) + 20;
    V.fine.append(s_("rect", { x: G.fine.x - wf / 2, y: G.fine.y - 17, width: wf, height: 24, rx: 12, fill: C("neutro", "testo") }),
      tx({ x: G.fine.x, y: G.fine.y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, E.fine));
    V.crmChat = s_("g", {}, rett(G.crm_chatbot, { fill: C("fondo"), stroke: C("linea"), "stroke-width": 2 }));
    V.crmChatT = tx({ x: G.crm_chatbot.x + 12, y: G.crm_chatbot.y + 46, "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, " ");
    V.crmChat.append(V.crmChatT);
    V.chat.append(V.fumetto, V.fine, V.crmChat);
    // corsia dell'agente: obiettivo, agente, cavi, strumenti, osservazioni, proposte, fumetto
    V.ag = s_("g", {});
    V.obiettivo = s_("g", { opacity: 0 }, rett(G.obiettivo, { fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 }));
    V.obiettivoT = tx({ x: G.obiettivo.x + 12, y: G.obiettivo.y + 20, "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, " ");
    V.obiettivo.append(V.obiettivoT);
    V.nodo = rett(G.agente, { fill: C("agente", "testo") });
    V.cavi = sc.strumenti.map((t, i) => { const tr = kit.tracciato(segmentiCavo(i)); return { tr, p: s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 3, "stroke-linecap": "round" }) }; });
    V.taglio = sc.strumenti.map((t, i) => { const p = V.cavi[i].tr.punto(0.5); return s_("path", { d: `M${p.x - 6},${p.y - 6} L${p.x + 6},${p.y + 6} M${p.x + 6},${p.y - 6} L${p.x - 6},${p.y + 6}`, stroke: C("errore", "testo"), "stroke-width": 3, "stroke-linecap": "round", opacity: 0 }); });
    V.str = sc.strumenti.map((t, i) => {
      const r = riquadroStrumento(i);
      const g = s_("g", {});
      const b = s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
      const ic = s_("g", { transform: `translate(${r.x0 + 14},${r.y0 + 18}) scale(0.8)`, color: C("tenue") });
      ic.innerHTML = ICONE_STRUMENTO[t.id] || "";
      g.append(b, ic);
      return { g, b, ic };
    });
    V.badge = s_("g", { opacity: 0 });
    const rc = riquadroStrumento(0);
    V.badgeC = s_("circle", { cx: rc.x1 - 4, cy: rc.y0, r: 12, fill: C("ok", "testo") });
    V.badgeT = tx({ x: rc.x1 - 4, y: rc.y0 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, "0");
    V.badge.append(V.badgeC, V.badgeT);
    V.nessuno = tx({ x: G.oss.x0, y: G.oss.y_etichetta, "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo"), opacity: 0 }, E.nessuno_strumento);
    V.gettoni = s_("g", {});
    V.proposte = s_("g", {});
    V.fumettoAg = s_("g", { opacity: 0 });
    V.fumettoAg.append(rett(G.fumetto_agente, { fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 }));
    V.fumettoAgT = s_("g", {});
    V.fumettoAg.append(V.fumettoAgT);
    V.pacchetto = s_("g", { opacity: 0 });
    V.pacchettoF = s_("rect", { x: -9, y: -7, width: 18, height: 14, rx: 4, fill: C("azione") });
    V.pacchetto.append(V.pacchettoF);
    R.posiziona(V.pacchetto, V.cavi[0].tr.inizio);
    V.ag.append(V.obiettivo, ...V.cavi.map((c) => c.p), ...V.taglio, V.nodo, ...V.str.map((x) => x.g), V.badge, V.nessuno, V.gettoni, V.proposte, V.fumettoAg, V.pacchetto);
    // copie della richiesta che scendono e richieste del «Decidi tu»
    V.copia = SCELTE.map(() => { const g = s_("g", { opacity: 0 }); g.append(s_("rect", { x: -26, y: -11, width: 52, height: 22, rx: 11, fill: C("dato"), stroke: C("carta"), "stroke-width": 2 })); R.posiziona(g, kit.tracciato(segmentiDiscesa("chatbot")).inizio); return g; });
    V.casi = s_("g", {});
    cam.append(V.richiesta, V.fisse, V.chat, V.ag, V.fisseCorsie, V.casi, ...V.copia);
    V.ag.insertBefore(V.etAgente, V.str[0].g);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const righeTesto = (gruppo, testo, r, ruolo) => {
    const righe = kit.aCapoPx(testo, PX.testo, r.w - 20).slice(0, RIGHE_FUMETTO);
    gruppo.replaceChildren(tx({ x: r.x + 10, y: r.y + 22, "font-size": PX.testo, "font-weight": 600, fill: C(ruolo, "testo") }, righe));
  };
  const nCrm = (n) => (n ? plurale(T, "modifiche", n) : E.nessuna_modifica);
  function disegnaGettoni(n) {
    V.gettoni.replaceChildren();
    if (!corso) return [];
    const pos = dispostaGettoni(kit, corso.agente.chiamate.map((p) => p.fatto));
    pos.slice(0, n).forEach((g) => V.gettoni.append(gettone(g)));
    return pos;
  }
  function gettone(g) {
    const el = s_("g", {});
    el.append(s_("rect", { x: g.x0, y: g.y0, width: g.x1 - g.x0, height: g.y1 - g.y0, rx: 12, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 1.5 }),
      tx({ x: g.x0 + 8, y: g.y0 + 17, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, g.testo));
    return el;
  }
  function disegnaProposte(visibili) {
    V.proposte.replaceChildren();
    V.propostaG = [];
    if (!corso || corso.agente.tipo !== "azione") return;
    corso.agente.proposte.forEach((p, i) => {
      const r = riquadroProposta(i);
      const dec = s.decisioni[i];
      const ruolo = dec === "approva" ? "ok" : dec === "scarta" ? "errore" : "avviso";
      const g = s_("g", {});
      g.style.setProperty("opacity", i < visibili ? "1" : "0");
      const b = s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo, dec ? "testo" : "tinta"), "stroke-width": 2 });
      g.append(b, tx({ x: r.x0 + 10, y: r.y0 + 20, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, p.riga1),
        tx({ x: r.x0 + 10, y: r.y0 + 39, "font-size": PX.testo, fill: C(ruolo, "testo") }, kit.aCapoPx(p.riga2, PX.testo, G.proposte.w - 16)));
      const segno = s_("g", { transform: `translate(${r.x1 - 14},${r.y0 + 14})` });
      segno.append(s_("circle", { r: 9, fill: C(ruolo, "testo") }), s_("path", { d: dec === "scarta" ? SEGNO.no : dec === "approva" ? SEGNO.ok : "M0,-4 V1 M0,4 V4.5", stroke: C("carta"), "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" }));
      g.append(segno);
      V.proposte.append(g);
      V.propostaG.push({ g, b });
    });
  }
  function aggiornaComandi() {
    const vis = new Set(s.vista === "decidi" ? ["decidi"] : s.comandi);
    for (const k of ["avvia", "richiesta", "strumenti", "approva", "decidi"]) zona[k].classList.toggle("nascosto", !vis.has(k));
    segRichiesta.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.richiesta)));
    inStrumenti.checked = s.strumenti;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    disegnaApprova();
  }
  function disegnaApprova() {
    const c = corso || confronta(sc, s);
    const figli = [h("h4", {}, E.proposte)];
    if (c.agente.tipo !== "azione") { zona.approva.replaceChildren(); return; }
    if (!finito) figli.push(h("p", { class: "ca-nota" }, E.proposte_attesa));
    c.agente.proposte.forEach((p, i) => {
      const dec = s.decisioni[i];
      const bott = ["approva", "scarta"].map((v) => h("button", { class: "btn", disabled: !finito || undefined, "aria-pressed": String(dec === v), onclick: () => decidi(i, v) }, E[v]));
      figli.push(h("div", { class: `ca-proposta ${dec || ""}`.trim() }, h("div", {}, p.testo), h("div", { class: "ca-bottoni" }, ...bott)));
    });
    zona.approva.replaceChildren(...figli);
  }
  function disegnaDestra(esitoVisibile) {
    const figli = [h("h3", {}, s.vista === "decidi" ? E.titolo_decidi : E.titolo_destra)];
    if (s.vista === "decidi") {
      const v = s.verificato ? verifica(sc, s) : null;
      const tutto = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${tutto ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, tutto ? v.sintesi : E.consegna_decidi)));
      if (v) figli.push(h("div", { class: "ca-casi" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `ca-caso ${r.esito}` }, r.testo))));
    } else {
      const c = corso || confronta(sc, s);
      const es = esitoVisibile ? c.agente.esito : null;
      figli.push(h("div", { class: `esito-scheda ${es ? es.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, es ? es.testo : inCorsa ? E.in_corso : E.in_attesa)));
      if (esitoVisibile) figli.push(h("h4", {}, E.risposta_chatbot), h("div", { class: "ca-citazione" }, c.chatbot.testo), h("p", { class: "ca-nota" }, T.chatbot_fine));
      figli.push(h("h4", {}, E.diario), h("div", { class: "ca-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.tipo === "osserva" ? "oss" : "" }, d.testo)) : [h("div", { class: "vuoto" }, E.vuoto)])));
      if (finito && c.agente.tipo === "azione" && Object.keys(s.decisioni).length) {
        const val = valutaApprovazioni(sc, c.agente.proposte, s.decisioni);
        figli.push(h("div", { class: `esito-scheda ${val.completo ? (val.tutte ? "ok" : "avviso") : "neutro"}` }, h("div", {}, val.testo)));
        figli.push(h("div", { class: "ca-casi" }, ...Object.keys(s.decisioni).map(Number).sort((a, b) => a - b).map((i) => {
          const p = c.agente.proposte[i];
          const giusta = p.giusta === s.decisioni[i];
          return h("div", { class: `ca-caso ${giusta ? "giusto" : "sbagliato"}` }, `${s.decisioni[i] === "approva" ? T.salvata : T.buttata} ${p.spiegazione}`);
        })));
      }
    }
    destra.replaceChildren(...figli);
  }
  /** Scena ferma: prima della corsa (pieno = false) tutto a zero; a corsa finita (pieno = true) il quadro finale. */
  function disegnaFermo(pieno) {
    inCorsa = false;
    corso = confronta(sc, s);
    const c = corso;
    const decidi = s.vista === "decidi";
    finito = pieno && !decidi;
    V.chat.style.setProperty("opacity", decidi ? "0" : "1");
    V.ag.style.setProperty("opacity", decidi ? "0" : "1");
    V.fisseCorsie.style.setProperty("opacity", decidi ? "0" : "1");
    V.casi.replaceChildren();
    V.richiestaT.textContent = decidi ? E.richieste_decidi : c.richiesta.nome;
    for (const g of V.copia) g.setAttribute("opacity", "0");
    V.contatore.chatbot.textContent = decidi ? " " : plurale(T, "passi", pieno ? 1 : 0);
    V.contatore.agente.textContent = decidi ? " " : plurale(T, "passi", pieno ? c.agente.passi : 0);
    righeTesto(V.fumettoT, c.chatbot.breve, G.fumetto, "neutro");
    V.fumetto.style.setProperty("opacity", pieno ? "1" : "0");
    V.fine.style.setProperty("opacity", pieno ? "1" : "0");
    V.crmChatT.textContent = pieno ? E.nessuna_modifica : " ";
    V.obiettivoT.textContent = c.agente.obiettivo;
    V.obiettivo.style.setProperty("opacity", pieno ? "1" : "0");
    const senza = c.agente.tipo === "senza";
    V.cavi.forEach((x) => { x.p.style.setProperty("stroke", senza ? C("neutro") : C("linea")); x.p.style.setProperty("stroke-dasharray", senza ? "5 6" : "none"); x.p.style.removeProperty("stroke-dashoffset"); });
    V.taglio.forEach((x) => x.setAttribute("opacity", senza ? "1" : "0"));
    V.str.forEach((x) => { x.b.style.removeProperty("fill"); x.b.style.setProperty("stroke", C("linea")); x.ic.setAttribute("color", C(senza ? "neutro" : "tenue")); x.g.style.setProperty("opacity", senza ? String(kit.SCENA.sbiadito) : "1"); });
    V.nessuno.setAttribute("opacity", senza ? "1" : "0");
    V.fisseCorsie.querySelectorAll("text").forEach((t) => { if (t.textContent === E.osservazioni) t.setAttribute("opacity", c.agente.tipo === "azione" ? "1" : "0"); });
    disegnaGettoni(pieno && c.agente.tipo === "azione" ? c.agente.chiamate.length : 0);
    disegnaProposte(pieno ? 3 : 0);
    modificheMostrate = pieno ? Object.values(s.decisioni).filter((v) => v === "approva").length : 0;
    V.badgeT.textContent = String(modificheMostrate);
    V.badge.setAttribute("opacity", modificheMostrate ? "1" : "0");
    const testoAg = c.agente.breve;
    if (testoAg) righeTesto(V.fumettoAgT, testoAg, G.fumetto_agente, c.agente.tipo === "senza" ? "avviso" : "agente");
    V.fumettoAg.style.setProperty("opacity", pieno && testoAg ? "1" : "0");
    V.pacchetto.setAttribute("opacity", "0");
    diario = pieno ? c.agente.diario.slice() : [];
    aggiornaComandi();
    disegnaDestra(pieno);
  }

  // ------------------------------------------------ la corsa
  async function scendono() {
    const percorsi = SCELTE.map((id) => kit.tracciato(segmentiDiscesa(id)));
    V.copia.forEach((g, i) => { R.posiziona(g, percorsi[i].inizio); g.setAttribute("opacity", "1"); });
    if (!(await R.pulsa(V.richiesta, { scala: 1.05 }))) return false;
    const ok = await Promise.all(V.copia.map((g, i) => R.viaggia(g, percorsi[i], { durata: sc.tempi.ms_viaggio })));
    V.copia.forEach((g) => g.setAttribute("opacity", "0"));
    return ok.every(Boolean);
  }
  async function corsiaChatbot() {
    V.fumetto.style.setProperty("opacity", "1");
    if (!(await R.anima(V.fumetto, [{ opacity: 0, transform: "translate(0px, -8px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media }))) return false;
    if (!(await R.contatore(V.contatore.chatbot, 0, 1, { durata: D.media, formatta: (n) => plurale(T, "passi", n) }))) return false;
    V.fine.style.setProperty("opacity", "1");
    V.crmChatT.textContent = E.nessuna_modifica;
    return R.anima(V.fine, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
  }
  async function voce(d) { diario.push(d); disegnaDestra(false); return R.attendi(sc.tempi.ms_passo); }
  async function chiamata(i, p, n) {
    const k = sc.strumenti.findIndex((t) => t.id === p.strumento);
    const cavo = V.cavi[k], t = V.str[k];
    await R.evidenzia([t.g], V.str.map((x) => x.g), { opacita: 0.55 });
    cavo.p.style.setProperty("stroke", C("azione"));
    if (!(await R.traccia(cavo.p, cavo.tr.lunghezza, { durata: D.media }))) return false;
    V.pacchettoF.style.setProperty("fill", C("azione"));
    V.pacchetto.setAttribute("opacity", "1");
    if (!(await R.viaggia(V.pacchetto, cavo.tr, { durata: kit.durataViaggio(cavo.tr.lunghezza) * 0.6 }))) return false;
    t.b.style.setProperty("fill", C("azione", "chiaro"));
    t.b.style.setProperty("stroke", C("azione"));
    t.ic.setAttribute("color", C("azione", "testo"));
    if (!(await R.pulsa(t.b, { scala: 1.06 }))) return false;
    V.pacchettoF.style.setProperty("fill", C("ok"));
    if (!(await R.viaggia(V.pacchetto, cavo.tr, { da: 1, a: 0, durata: kit.durataViaggio(cavo.tr.lunghezza) * 0.6 }))) return false;
    V.pacchetto.setAttribute("opacity", "0");
    const pos = dispostaGettoni(kit, corso.agente.chiamate.map((x) => x.fatto));
    const g = gettone(pos[i]);
    V.gettoni.append(g);
    const fine = await Promise.all([
      R.anima(g, [{ opacity: 0, transform: "translate(0px, -10px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }),
      R.contatore(V.contatore.agente, n, n + 1, { durata: D.media, formatta: (x) => plurale(T, "passi", x) }),
      R.trasforma(t.b, { fill: C("carta"), stroke: C("linea") }),
    ]);
    cavo.p.style.setProperty("stroke", C("linea"));
    t.ic.setAttribute("color", C("tenue"));
    return fine.every(Boolean);
  }
  async function corsiaAgente() {
    const c = corso;
    V.obiettivo.style.setProperty("opacity", "1");
    if (!(await R.anima(V.obiettivo, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
    if (!(await R.pulsa(V.nodo, { scala: 1.08 }))) return false;
    if (!(await voce(c.agente.diario[0]))) return false;
    if (c.agente.tipo !== "azione") {
      if (c.agente.tipo === "senza") await R.scuoti(V.nodo);
      V.fumettoAg.style.setProperty("opacity", "1");
      const ok = await R.anima(V.fumettoAg, [{ opacity: 0, transform: "translate(0px, 8px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media });
      await R.contatore(V.contatore.agente, 0, 1, { durata: D.media, formatta: (n) => plurale(T, "passi", n) });
      diario.push(c.agente.diario[1]);
      return ok;
    }
    let n = 0;
    for (let i = 0; i < c.agente.chiamate.length; i++) {
      const p = c.agente.chiamate[i];
      diario.push({ tipo: "chiama", testo: p.azione });
      disegnaDestra(false);
      if (!(await chiamata(i, p, n))) return false;
      n += 1;
      if (!(await voce({ tipo: "osserva", testo: p.osservazione }))) return false;
    }
    await R.ripristina(V.str.map((x) => x.g));
    diario.push(c.agente.diario.at(-1));
    disegnaProposte(0);
    for (let i = 0; i < V.propostaG.length; i++) {
      V.propostaG[i].g.style.setProperty("opacity", "1");
      if (!(await R.anima(V.propostaG[i].g, [{ opacity: 0, transform: "translate(0px, 14px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
    }
    return R.contatore(V.contatore.agente, n, n + 1, { durata: D.media, formatta: (x) => plurale(T, "passi", x) });
  }
  async function avvia() {
    R.annulla();
    s.decisioni = {};
    disegnaFermo(false);
    inCorsa = true;
    disegnaDestra(false);
    const ok = (await scendono()) && (await corsiaChatbot()) && (await corsiaAgente());
    if (!ok) return false;
    inCorsa = false;
    finito = true;
    disegnaFermo(true);
    return true;
  }
  async function decidi(i, v) {
    if (!finito) return false;
    s.decisioni = { ...s.decisioni, [i]: v };
    disegnaProposte(3);
    aggiornaComandi();
    disegnaDestra(true);
    const pg = V.propostaG[i];
    if (v === "scarta") return R.scuoti(pg.g);
    // la scheda approvata vola nel CRM: una copia viaggia, il contatore delle modifiche conta
    const copia = pg.g.cloneNode(true);
    V.proposte.append(copia);
    const r = riquadroProposta(i);
    const tr = kit.tracciato(segmentiVolo(i));
    copia.style.setProperty("transform-box", "fill-box");
    const vol = kit.tracciato(segmentiVolo(i).map((sg) => ({ cubica: sg.cubica.map((p) => ({ x: p.x - (r.x0 + r.x1) / 2, y: p.y - r.y0 })) })));
    R.posiziona(copia, vol.inizio);
    const ok = await Promise.all([R.viaggia(copia, vol, { durata: kit.durataViaggio(tr.lunghezza) }), R.anima(copia, [{ opacity: 1 }, { opacity: 0.2 }], { durata: kit.durataViaggio(tr.lunghezza) })]);
    copia.remove();
    if (!ok.every(Boolean)) return false;
    const n = Object.values(s.decisioni).filter((x) => x === "approva").length;
    V.badge.setAttribute("opacity", "1");
    const da = modificheMostrate;
    modificheMostrate = n;
    await R.contatore(V.badgeT, da, n, { durata: D.media });
    return R.pulsa(V.badge, { scala: 1.3 });
  }

  // ------------------------------------------------ «Decidi tu»
  function chipCaso(i, corsia, testo, ruolo) {
    const r = postoCaso(i, corsia);
    const g = s_("g", {});
    g.append(s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo, ruolo === "dato" ? "tinta" : "testo"), "stroke-width": 2 }),
      tx({ x: r.x0 + 10, y: r.y0 + 19, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo === "dato" ? "inchiostro" : ruolo, "testo") }, testo));
    if (ruolo !== "dato") {
      const segno = s_("g", { transform: `translate(${r.x1 - 14},${(r.y0 + r.y1) / 2})` });
      segno.append(s_("circle", { r: 9, fill: C(ruolo, "testo") }), s_("path", { d: ruolo === "ok" ? SEGNO.ok : SEGNO.no, stroke: C("carta"), "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" }));
      g.append(segno);
    }
    return { g, r };
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    mostrati = 0;
    disegnaFermo(false);
    const v = verifica(sc, s);
    for (let i = 0; i < sc.decidi.casi.length; i++) {
      const caso = sc.decidi.casi[i];
      const riga = v.righe[i];
      V.richiestaT.textContent = caso.sigla;
      if (!(await R.pulsa(V.richiesta, { scala: 1.05 }))) return false;
      const corsia = riga.scelta || "nessuna";
      const { g, r } = chipCaso(i, corsia, riga.scelta ? caso.sigla : `${caso.sigla} · ${E.senza_risposta}`, "dato");
      V.casi.append(g);
      const da = { x: G.richiesta.x + G.richiesta.w / 2 - (r.x0 + r.x1) / 2, y: G.richiesta.y - r.y0 };
      const tr = kit.tracciato([{ cubica: [da, { x: da.x, y: da.y + 40 }, { x: 0, y: -40 }, { x: 0, y: 0 }] }]);
      R.posiziona(g, tr.inizio);
      if (!(await R.viaggia(g, tr, { durata: sc.tempi.ms_viaggio * 0.8 }))) return false;
      const ruolo = riga.esito === "giusto" ? "ok" : "errore";
      const finale = chipCaso(i, corsia, riga.scelta ? caso.sigla : `${caso.sigla} · ${E.senza_risposta}`, ruolo);
      g.replaceWith(finale.g);
      if (ruolo === "errore") await R.scuoti(finale.g); else await R.pulsa(finale.g, { scala: 1.04 });
      mostrati = i + 1;
      disegnaDestra(false);
    }
    V.richiestaT.textContent = E.richieste_decidi;
    mostrati = Infinity;
    disegnaDestra(false);
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    s.decisioni = {};
    aggiornaComandi();
    return avvia();
  }
  function scegli(id, valore) {
    mostrati = Infinity;
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    disegnaDestra(false);
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    richiestaDi(sc, nuovo.richiesta);
    if (typeof nuovo.strumenti !== "boolean" || typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: strumenti e verificato devono essere booleani");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const [id, v] of Object.entries(nuovo.scelte || {})) {
      if (!sc.decidi.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!SCELTE.includes(v)) throw new Error(`stato_animazione: scelta sconosciuta «${v}»`);
    }
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) }, decisioni: { ...(nuovo.decisioni || {}) } });
    mostrati = Infinity;
    disegnaFermo(false);
    if (AVVIO_AL_PASSO) avvia();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, confronta: () => confronta(sc, s), verifica: () => verifica(sc, s), regia: R, avvia, controlla, decidi },
  };
}
