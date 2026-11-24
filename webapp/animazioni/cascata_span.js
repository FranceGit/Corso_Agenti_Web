// Lezione interattiva "Gli span: la traccia vista dal tecnico" (PO8.1, approfondimento A di O8; componente
// cascata_span), con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Una
// richiesta del CRM entra nell'agente; sotto cresce dal vivo una riga per span (invoke_agent, chat, execute_tool): un
// cursore del tempo scorre e ogni barra si allunga mentre la riga e' aperta, le righe figlie si agganciano alla riga
// della richiesta, il contatore dei token conta. Poi la traccia viaggia verso il servizio delle tracce (qui Jaeger).
// Spegnendo pezzi di cio' che il programma scrive: righe senza madre, token «?», errore buttato via (riga verde) o
// scritto sulla riga (rossa, con il messaggio), foglietto con il testo del cliente che entra nella riga («Registra i
// testi» accesa), traccia che torna indietro dalla porta sbagliata. Clic su una barra: i cartellini della riga.
// «Decidi tu»: una traccia difettosa e la sua spiegazione per comando (mai a tempo). La finestra 4 mostra sempre la
// legenda. Tutti i testi visibili, i nomi dei cartellini e i numeri (tempi, token, porte) vengono dallo scenario.

const COMPONENTE = "cascata_span";
const VISTE = ["banco", "decidi"];
const INTERRUTTORI = ["propagato", "token", "guasto", "registra", "cattura"];
const COMANDI = ["manda", "decidi", "porta", ...INTERRUTTORI];
const PX = { testo: 14, nome: 15, numero: 28, titolo: 18 };
const INTERLINEA = 18;

/** Geometria della scena (unità di viewBox): una sola composizione 600x430, che regge le zone da 560 a 1000 px. */
export const VIEWBOX = { w: 600, h: 430 };
export const GEO = {
  scheda: { x: 8, y: 8, w: 192, h: 60 },
  agente: { x: 208, y: 8, w: 152, h: 60 },
  tubo: { x0: 360, x1: 470, y: 44, y_etichetta: 34 },
  jaeger: { x: 470, y: 8, w: 122, h: 60 },
  cascata: { x: 8, y: 80, w: 584, h: 262, y_testata: 100, y_asse: 106 },
  righe: { y0: 112, passo: 44, alto_barra: 20, dy_barra: 12, dy_testo: 26 },
  nomi: { x_radice: 16, x_figlio: 36, x_ramo: 24, scarto_orfano: 14 },
  barre: { x0: 268, x1: 584 },
  token: { x: 8, y: 352, w: 236, h: 70 },
  esito: { x: 252, y: 352, w: 340, h: 70 },
};
const RUOLO_OP = { invoke_agent: "agente", chat: "ragiona", execute_tool: "azione" };

const STILE = `
.lz-${COMPONENTE} .ka-svg { flex: 0 0 auto; }
.lz-${COMPONENTE} .cs-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .cs-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .cs-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cs-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .cs-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .cs-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .cs-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .cs-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .cs-esercizio { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .cs-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .cs-casi { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .cs-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .cs-caso.cs-corrente { border-color: var(--ka-azione); }
.lz-${COMPONENTE} .cs-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .cs-caso.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .cs-caso.sbagliato, .lz-${COMPONENTE} .cs-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .cs-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .cs-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .cs-voce { margin: 3px 0; }
.lz-${COMPONENTE} .cs-nota-esempio { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .cs-manda { margin: 6px 0 10px; width: 100%; justify-content: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il numero: con n = 1 usa la variante singolare `<chiave>_1` (carta §8), altrimenti `<chiave>`. */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] !== undefined ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
/** Nome dello span secondo le convenzioni: «<operazione> <argomento>» (operazione e argomento dallo scenario). */
export const nomeSpan = (sp) => `${sp.op} ${sp.arg}`;

/**
 * La traccia prodotta dall'agente con la strumentazione dello stato s: elenco di span con genitore (null se orfano),
 * tempi, stato (ok | errore | inghiottito), evento d'eccezione, attributi (chiave, valore, tipo) e token.
 */
export function costruisciTraccia(sc, s) {
  const K = sc.chiavi;
  const fonte = s.guasto ? sc.span_guasto : sc.span_ok;
  const spans = fonte.map((sp) => {
    const attr = [{ chiave: K.operazione, valore: sp.op, tipo: "base" }];
    if (sp.op === "invoke_agent") attr.push({ chiave: K.agente, valore: sp.arg, tipo: "base" }, { chiave: K.lead, valore: sc.lead_id, tipo: "base" });
    if (sp.op === "chat") {
      attr.push({ chiave: K.provider, valore: sc.provider, tipo: "base" }, { chiave: K.modello, valore: sp.arg, tipo: "base" });
      attr.push({ chiave: K.token_in, valore: s.token ? sp.token_in : null, tipo: "token" }, { chiave: K.token_out, valore: s.token ? sp.token_out : null, tipo: "token" });
      if (s.cattura) attr.push({ chiave: K.messaggi, valore: sc.contenuto_cliente, tipo: "contenuto" });
    }
    if (sp.op === "execute_tool") attr.push({ chiave: K.strumento, valore: sp.arg, tipo: "base" });
    attr.push({ chiave: K.ricetta, valore: sc.ricetta_versione, tipo: "base" });
    const fallisce = !!sp.fallisce;
    const stato = !fallisce ? "ok" : s.registra ? "errore" : "inghiottito";
    if (stato === "errore") attr.push({ chiave: K.errore, valore: sc.eccezione, tipo: "errore" });
    return {
      id: sp.id, op: sp.op, nome: nomeSpan(sp), padre: s.propagato ? sp.padre : null, inizio: sp.inizio, fine: sp.fine,
      stato, evento: stato === "errore" ? sc.eccezione : null, attributi: attr,
      token: sp.op === "chat" && s.token ? sp.token_in + sp.token_out : null, contenuto: sp.op === "chat" && s.cattura,
    };
  });
  return { spans, durata: sc.durata_ms };
}
/** Token dei modelli nel giro (null se gli attributi dei token mancano). */
export function tokenTotali(sc, s) {
  if (!s.token) return null;
  return costruisciTraccia(sc, s).spans.reduce((t, sp) => t + (sp.token || 0), 0);
}
/** Quante tracce arrivano a Jaeger: 0 se la porta non e' quella OTLP, una per span se il contesto non si propaga. */
export function tracceInJaeger(sc, s) {
  if (s.porta !== sc.porta_otlp_http) return 0;
  return s.propagato ? 1 : costruisciTraccia(sc, s).spans.length;
}
const PRIORITA = ["contenuti", "porta", "orfani", "inghiottito", "token"];
/** Diagnosi della traccia: problemi in ordine di gravita', tipo dell'esito, classe (ok/avviso/male), testo e breve. */
export function diagnosi(sc, s) {
  const T = sc.testi;
  const tr = costruisciTraccia(sc, s);
  const problemi = [];
  if (s.cattura) problemi.push("contenuti");
  if (s.porta !== sc.porta_otlp_http) problemi.push("porta");
  if (!s.propagato) problemi.push("orfani");
  if (s.guasto && !s.registra) problemi.push("inghiottito");
  if (!s.token) problemi.push("token");
  problemi.sort((a, b) => PRIORITA.indexOf(a) - PRIORITA.indexOf(b));
  const tipo = problemi[0] || (s.guasto ? "errore_visto" : "ok");
  const classe = ["contenuti", "porta"].includes(tipo) ? "male" : ["orfani", "inghiottito", "token"].includes(tipo) ? "avviso" : "ok";
  const valori = { n: tr.spans.length, t: tokenTotali(sc, s) ?? 0, e: sc.eccezione, p: sc.porta_otlp_http };
  const testi = (problemi.length ? problemi : [tipo]).map((p) => riempi(T[`esito_${p}`], valori));
  return { problemi, tipo, classe, testo: testi.join(" "), breve: riempi(T[`breve_${tipo}`], valori) };
}
/** Riscontro del gioco "Decidi tu". */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.risposte_gioco.find((r) => r.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali }) };
}
/** Stato di un caso del gioco: lo stato di base con le differenze del caso. */
export function statoCaso(sc, base, caso) {
  return { ...base, propagato: true, token: true, guasto: false, registra: true, cattura: false, porta: sc.porta_otlp_http, ...caso.stato };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
/** Riga della cascata di uno span (indice nell'albero): y della riga, della barra e del testo. */
export function riga(i) {
  const y0 = G.righe.y0 + i * G.righe.passo;
  return { y0, yBarra: y0 + G.righe.dy_barra, yTesto: y0 + G.righe.dy_testo, yMezzo: y0 + G.righe.dy_barra + G.righe.alto_barra / 2 };
}
/** Barra di uno span: x di inizio e larghezza in proporzione al tempo. */
export function barra(sp, durata) {
  const W = G.barre.x1 - G.barre.x0;
  const x = G.barre.x0 + (sp.inizio / durata) * W;
  return { x, w: Math.max(4, ((sp.fine - sp.inizio) / durata) * W) };
}
/** x del nome di uno span: la radice a sinistra, i figli rientrati (gli orfani perdono il rientro e scivolano a destra). */
export function xNome(sp) {
  if (sp.padre === null && sp.op === "invoke_agent") return G.nomi.x_radice;
  return sp.padre ? G.nomi.x_figlio : G.nomi.x_radice + G.nomi.scarto_orfano;
}
/** Percorso della richiesta: dalla scheda all'agente, poi giu' fino all'inizio della barra radice. */
export function tappeRichiesta() {
  const a = { x: G.scheda.x + G.scheda.w - 4, y: G.scheda.y + G.scheda.h / 2 };
  const b = { x: G.agente.x + 10, y: a.y };
  const c = { x: G.agente.x + G.agente.w / 2, y: G.agente.y + G.agente.h - 4 };
  const r = riga(0);
  const d = { x: G.barre.x0 + 4, y: r.yMezzo };
  return [{ linea: [a, b] }, { cubica: [c, { x: c.x, y: c.y + 24 }, { x: d.x, y: d.y - 24 }, d] }];
}
/** Percorso della busta (cattura dei contenuti): dalla scheda della richiesta all'inizio della barra dello span chat. */
export function tappeBusta(sp, i, durata) {
  const a = { x: G.scheda.x + 40, y: G.scheda.y + G.scheda.h - 6 };
  const b = barra(sp, durata);
  const p = { x: b.x + 10, y: riga(i).yMezzo };
  return [{ cubica: [a, { x: a.x, y: a.y + 60 }, { x: p.x - 60, y: p.y }, p] }];
}
/** Tubo OTLP dall'agente a Jaeger. */
export function tappeTubo() {
  return [{ linea: [{ x: G.tubo.x0 + 6, y: G.tubo.y }, { x: G.tubo.x1 - 6, y: G.tubo.y }] }];
}
/** Spazi dei testi dinamici: le prove controllano che tutto ci stia. */
export function limiti() {
  return {
    scheda: { max: G.scheda.w - 16, righe: 2, px: PX.testo },
    agente: { max: G.agente.w - 20, px: PX.testo },
    tubo: { max: G.tubo.x1 - G.tubo.x0 - 8, px: PX.testo },
    jaeger: { max: G.jaeger.w - 20, px: PX.testo },
    nome_span: { max: G.barre.x0 - 8, px: PX.testo },
    token: { max: G.token.w - 24, px: PX.testo },
    esito: { max: G.esito.w - 24, righe: 2, px: PX.testo },
    primo_piano: { max: VIEWBOX.w - 2 * 20 - 64, px: PX.testo },
  };
}
/** Etichette fisse della scena con coordinate e px (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const L = limiti();
  const out = [];
  kit.aCapoPx(sc.richiesta, PX.testo, L.scheda.max).forEach((t, k) => out.push({ id: "scheda", x: G.scheda.x + 8, y: G.scheda.y + 26 + k * INTERLINEA, anchor: "start", testo: t, px: PX.testo, grassetto: true, riquadro: box(G.scheda) }));
  out.push({ id: "agente", x: G.agente.x + 10, y: G.agente.y + 25, anchor: "start", testo: sc.agente, px: PX.testo, mono: true, grassetto: true, riquadro: box(G.agente) });
  out.push({ id: "ricetta", x: G.agente.x + 10, y: G.agente.y + 47, anchor: "start", testo: riempi(E.ricetta, { v: sc.ricetta_versione }), px: PX.testo, riquadro: box(G.agente) });
  out.push({ id: "jaeger", x: G.jaeger.x + 10, y: G.jaeger.y + 25, anchor: "start", testo: E.jaeger, px: PX.nome, grassetto: true, riquadro: box(G.jaeger) });
  out.push({ id: "testata", x: G.nomi.x_radice, y: G.cascata.y_testata, anchor: "start", testo: E.colonna_span, px: PX.testo, riquadro: box(G.cascata) });
  out.push({ id: "asse0", x: G.barre.x0, y: G.cascata.y_testata, anchor: "start", testo: riempi(E.asse_fine, { ms: 0 }), px: PX.testo, riquadro: box(G.cascata) });
  out.push({ id: "asse1", x: G.barre.x1, y: G.cascata.y_testata, anchor: "end", testo: riempi(E.asse_fine, { ms: sc.durata_ms }), px: PX.testo, riquadro: box(G.cascata) });
  out.push({ id: "token", x: G.token.x + 12, y: G.token.y + 22, anchor: "start", testo: E.contatore_token, px: PX.testo, riquadro: box(G.token) });
  return out;
}
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
/** Riquadro (x0, y0, x1, y1) stimato di un'etichetta. */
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
  if (!sc.porte.includes(sc.porta_otlp_http)) throw new Error("scenario: porta_otlp_http non e' fra le porte proposte");

  const s = { vista: "banco", propagato: true, token: true, guasto: false, registra: true, cattura: false, porta: sc.porta_otlp_http, comandi: ["manda"], scelte: {}, verificato: false };
  let diario = [];
  let ultimo = null;
  let primoPiano = null;
  let casoMostrato = null;
  let mostrati = 0; // «Decidi tu»: casi gia' spiegati, uno per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const btnManda = h("button", { class: "btn btn-primario cs-manda", onclick: () => manda(true) }, E.manda);
  const interr = {};
  for (const k of INTERRUTTORI) {
    const inp = h("input", { type: "checkbox", "aria-label": E[k], onchange: (e) => cambia({ [k]: e.target.checked }) });
    interr[k] = { nodo: h("label", { class: "interruttore" }, h("span", {}, E[k]), inp), inp };
  }
  const segPorta = h("div", { class: "segmentato", role: "group", "aria-label": E.porta },
    ...sc.porte.map((p) => h("button", { "data-v": String(p), onclick: () => cambia({ porta: p }) }, String(p))));
  const zonaPorta = h("div", {}, h("h4", {}, E.porta), segPorta);
  const titoloStrum = h("h4", {}, E.strumentazione);
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "cs-scelta" }, h("span", {}, riempi(T.caso, { n: i + 1 })), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario cs-manda", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), btnManda, titoloStrum, ...INTERRUTTORI.map((k) => interr[k].nodo), zonaPorta, zonaDecidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  function costruisci() {
    // scheda della richiesta
    V.scheda = s_("g", {});
    V.schedaFondo = s_("rect", { x: G.scheda.x, y: G.scheda.y, width: G.scheda.w, height: G.scheda.h, rx: 12, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 });
    V.schedaTesto = s_("g", {});
    V.scheda.append(V.schedaFondo, V.schedaTesto);
    // agente
    V.agente = s_("g", {});
    V.agente.append(s_("rect", { x: G.agente.x, y: G.agente.y, width: G.agente.w, height: G.agente.h, rx: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 }));
    // tubo OTLP e Jaeger
    V.tubo = s_("path", { d: `M${G.tubo.x0},${G.tubo.y} L${G.tubo.x1},${G.tubo.y}`, fill: "none", stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" });
    V.tuboEtichetta = s_("g", {});
    V.jaeger = s_("g", {});
    V.jaegerBox = s_("rect", { x: G.jaeger.x, y: G.jaeger.y, width: G.jaeger.w, height: G.jaeger.h, rx: 12, fill: C("carta"), stroke: C("identita_3"), "stroke-width": 2.5 });
    V.jaegerConta = tx({ x: G.jaeger.x + 10, y: G.jaeger.y + 47, "font-size": PX.testo, "font-weight": 700, fill: C("identita_3", "testo") }, " ");
    V.jaeger.append(V.jaegerBox, V.jaegerConta);
    // cascata
    V.cascata = s_("g", {});
    V.cascata.append(s_("rect", { x: G.cascata.x, y: G.cascata.y, width: G.cascata.w, height: G.cascata.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    V.cascata.append(s_("line", { x1: G.barre.x0, x2: G.barre.x1, y1: G.cascata.y_asse, y2: G.cascata.y_asse, stroke: C("linea"), "stroke-width": 1.5 }));
    V.righe = s_("g", {});
    V.rami = s_("g", {});
    V.cursore = s_("line", { x1: G.barre.x0, x2: G.barre.x0, y1: G.cascata.y_asse, y2: G.cascata.y + G.cascata.h - 8, stroke: C("agente", "testo"), "stroke-width": 2, "stroke-dasharray": "4 4", opacity: 0 });
    V.cascata.append(V.rami, V.righe, V.cursore);
    // contatore dei token ed esito
    V.tokenG = s_("g", {});
    V.tokenG.append(s_("rect", { x: G.token.x, y: G.token.y, width: G.token.w, height: G.token.h, rx: 12, fill: C("carta"), stroke: C("ragiona"), "stroke-width": 2 }));
    V.tokenNumero = tx({ x: G.token.x + 12, y: G.token.y + 58, "font-size": PX.numero, "font-weight": 800, fill: C("ragiona", "testo") }, "0");
    V.tokenG.append(V.tokenNumero);
    V.esitoBox = s_("rect", { x: G.esito.x, y: G.esito.y, width: G.esito.w, height: G.esito.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    V.esitoTesto = s_("g", {});
    // etichette fisse
    V.fisse = s_("g", {});
    for (const e of geometriaEtichette(sc, kit)) {
      if (e.id === "scheda") continue;
      const colore = e.id === "agente" ? C("agente", "testo") : e.id === "jaeger" ? C("identita_3", "testo") : C("tenue");
      V.fisse.append(tx({ class: e.mono ? "ka-mono" : null, x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: colore }, e.testo));
    }
    // oggetti che viaggiano (nascono gia' al loro posto, mai in 0,0)
    V.gettone = s_("g", { opacity: 0 });
    V.gettone.append(s_("rect", { x: -10, y: -8, width: 20, height: 16, rx: 5, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }));
    V.busta = s_("g", { opacity: 0 });
    V.busta.append(s_("rect", { x: -11, y: -8, width: 22, height: 16, rx: 3, fill: C("errore", "chiaro"), stroke: C("errore", "testo"), "stroke-width": 2 }), s_("path", { d: "M-10,-7 L0,1 L10,-7", fill: "none", stroke: C("errore", "testo"), "stroke-width": 2 }));
    V.pacchetto = s_("g", { opacity: 0 });
    V.pacchetto.append(s_("rect", { x: -12, y: -8, width: 24, height: 16, rx: 4, fill: C("identita_3"), stroke: C("carta"), "stroke-width": 2 }));
    const inizio = kit.tracciato(tappeRichiesta()).inizio;
    R.posiziona(V.gettone, inizio);
    R.posiziona(V.busta, inizio);
    R.posiziona(V.pacchetto, kit.tracciato(tappeTubo()).inizio);
    cam.append(V.cascata, V.scheda, V.agente, V.tubo, V.tuboEtichetta, V.jaeger, V.tokenG, V.esitoBox, V.esitoTesto, V.fisse, V.gettone, V.busta, V.pacchetto);
  }
  costruisci();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato (senza movimento)
  function scriviScheda(testo) {
    const righe = kit.aCapoPx(testo, PX.testo, limiti().scheda.max).slice(0, 2);
    V.schedaTesto.replaceChildren(tx({ x: G.scheda.x + 8, y: G.scheda.y + 26, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, righe));
  }
  function scriviTubo() {
    const ok = s.porta === sc.porta_otlp_http;
    V.tubo.style.setProperty("stroke", C("linea"));
    V.tuboEtichetta.replaceChildren(tx({ class: "ka-mono", x: (G.tubo.x0 + G.tubo.x1) / 2, y: G.tubo.y_etichetta, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: ok ? C("identita_3", "testo") : C("errore", "testo") }, riempi(E.tubo_etichetta, { p: s.porta })));
  }
  function scriviJaeger(n) { V.jaegerConta.textContent = plurale(T, "tracce_n", n); }
  function scriviToken(v) { V.tokenNumero.textContent = v === null ? "?" : String(v); V.tokenNumero.setAttribute("fill", v === null ? C("avviso", "testo") : C("ragiona", "testo")); }
  function scriviEsito(testo, classe) {
    V.esitoTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore" }[classe] || "linea";
    V.esitoBox.style.setProperty("stroke", C(ruolo === "linea" ? "linea" : ruolo));
    if (!testo) return Promise.resolve(true);
    const righe = kit.aCapoPx(testo, PX.testo, limiti().esito.max, { grassetto: true }).slice(0, 2);
    const t = tx({ x: G.esito.x + 12, y: G.esito.y + 28, "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, righe);
    V.esitoTesto.append(t);
    return R.anima(t, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  /** Disegna le righe della cascata per la traccia tr; mostra = true: barre gia' piene (stato finale). */
  function disegnaRighe(tr, mostra) {
    V.righe.replaceChildren();
    V.rami.replaceChildren();
    V.riga = {};
    tr.spans.forEach((sp, i) => {
      const r = riga(i);
      const b = barra(sp, tr.durata);
      const ruolo = sp.stato === "errore" && mostra ? "errore" : RUOLO_OP[sp.op];
      const g = s_("g", { "data-span": sp.id });
      const fondoRiga = s_("rect", { class: "ka-bordo-fuoco", x: G.cascata.x + 4, y: r.y0 + 2, width: G.cascata.w - 8, height: G.righe.passo - 4, rx: 8, fill: C("carta"), "fill-opacity": 0, stroke: "none" });
      const orfano = !sp.padre && sp.op !== "invoke_agent";
      if (orfano && mostra) { fondoRiga.setAttribute("stroke", C("avviso")); fondoRiga.setAttribute("stroke-dasharray", "6 5"); fondoRiga.setAttribute("stroke-width", "1.5"); }
      const nome = tx({ class: "ka-mono", x: xNome(sp), y: r.yTesto, "font-size": PX.testo, "font-weight": sp.op === "invoke_agent" ? 800 : 600, fill: C(RUOLO_OP[sp.op], "testo"), opacity: mostra ? 1 : 0 }, sp.nome);
      const rect = s_("rect", { x: b.x, y: r.yBarra, width: b.w, height: G.righe.alto_barra, rx: 5, fill: C(ruolo), stroke: sp.contenuto && mostra ? C("errore", "testo") : "none", "stroke-width": 3 });
      rect.style.setProperty("transform-box", "fill-box");
      rect.style.setProperty("transform-origin", "0% 50%");
      rect.style.setProperty("transform", mostra ? "scaleX(1)" : "scaleX(0)");
      const extra = s_("g", {});
      g.append(fondoRiga, nome, rect, extra);
      if (mostra && sp.stato === "errore") extra.append(rombo(b.x + b.w, r.yMezzo));
      if (mostra && sp.contenuto) extra.append(bustina(b.x + 14, r.yMezzo));
      R.cliccabile(g, riempi(E.apri_span, { nome: sp.nome }), () => apriSpan(sp));
      V.righe.append(g);
      V.riga[sp.id] = { g, nome, rect, extra, fondoRiga, r, b, sp };
      if (sp.padre) {
        const ramo = s_("path", { d: `M${G.nomi.x_ramo},${riga(0).yMezzo + 8} L${G.nomi.x_ramo},${r.yMezzo - 4} L${G.nomi.x_figlio - 4},${r.yMezzo - 4}`, fill: "none", stroke: C("linea"), "stroke-width": 2, opacity: mostra ? 1 : 0 });
        V.rami.append(ramo);
        V.riga[sp.id].ramo = ramo;
      }
    });
  }
  const rombo = (x, y) => s_("path", { d: `M${x},${y - 8} L${x + 8},${y} L${x},${y + 8} L${x - 8},${y} Z`, fill: C("errore", "testo"), stroke: C("carta"), "stroke-width": 2 });
  const bustina = (x, y) => s_("g", {}, s_("rect", { x: x - 9, y: y - 6, width: 18, height: 12, rx: 2, fill: C("carta"), stroke: C("errore", "testo"), "stroke-width": 1.5 }), s_("path", { d: `M${x - 8},${y - 5} L${x},${y + 1} L${x + 8},${y - 5}`, fill: "none", stroke: C("errore", "testo"), "stroke-width": 1.5 }));

  function aggiornaComandi() {
    const visibili = new Set(s.vista === "decidi" ? ["decidi"] : s.comandi);
    btnManda.classList.toggle("nascosto", !visibili.has("manda"));
    for (const k of INTERRUTTORI) { interr[k].inp.checked = s[k]; interr[k].nodo.classList.toggle("nascosto", !visibili.has(k)); }
    titoloStrum.classList.toggle("nascosto", !INTERRUTTORI.some((k) => visibili.has(k)));
    zonaPorta.classList.toggle("nascosto", !visibili.has("porta"));
    segPorta.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.v) === s.porta)));
    zonaDecidi.classList.toggle("nascosto", !visibili.has("decidi"));
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error("legenda della scena mancante nello scenario");
    return h("div", { class: "cs-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "cs-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, s.vista === "decidi" ? E.titolo_decidi : E.titolo_destra)];
    if (s.vista === "decidi") {
      const v = s.verificato ? verifica(sc, s) : null;
      const finito = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${finito ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, finito ? v.sintesi : v ? riempi(T.rivelate, { n: mostrati, totale: v.totali }) : E.consegna_decidi)));
      if (v) figli.push(h("div", { class: "cs-casi" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `cs-caso ${r.esito}` }, r.testo))));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : sc.richiesta)));
      figli.push(h("p", { class: "cs-nota" }, E.suggerimento));
      figli.push(h("h4", {}, E.diario), h("div", { class: "cs-diario" },
        ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.breve)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(h("p", { class: "cs-nota" }, E.illustrativi), schedaLegenda(), h("div", { class: "cs-regola" }, E.regola), h("div", { class: "cs-esercizio" }, E.esercizio));
    destra.replaceChildren(...figli);
  }
  function statoVisto() { return casoMostrato ? statoCaso(sc, s, casoMostrato) : s; }
  function disegnaFermo(pieno = false) {
    if (primoPiano) { primoPiano.g.remove(); primoPiano = null; }
    const st = statoVisto();
    const tr = costruisciTraccia(sc, st);
    scriviScheda(s.vista === "decidi" ? riempi(E.caso_corrente, { n: casoMostrato ? sc.casi.indexOf(casoMostrato) + 1 : 1, totale: sc.casi.length }) : sc.richiesta);
    scriviTubo();
    disegnaRighe(tr, pieno);
    scriviJaeger(pieno ? tracceInJaeger(sc, st) : 0);
    scriviToken(pieno ? tokenTotali(sc, st) : st.token ? 0 : null);
    V.gettone.setAttribute("opacity", "0");
    V.busta.setAttribute("opacity", "0");
    V.pacchetto.setAttribute("opacity", "0");
    V.cursore.setAttribute("opacity", "0");
    V.cursore.style.removeProperty("transform");
    scriviEsito(null);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ la corsa: richiesta, cascata dal vivo, esportazione
  async function corsa(st) {
    const tr = costruisciTraccia(sc, st);
    const DUR = D.viaggio * 3;
    const frazione = (ms) => ms / tr.durata;
    // 1. la richiesta parte dalla scheda, entra nell'agente e scende alla radice della cascata
    const tappe = tappeRichiesta().map((x) => kit.tracciato([x]));
    R.posiziona(V.gettone, tappe[0].inizio);
    V.gettone.setAttribute("opacity", "1");
    if (!(await R.pulsa(V.schedaFondo, { scala: 1.04 }))) return false;
    if (!(await R.viaggia(V.gettone, tappe[0]))) return false;
    R.pulsa(V.agente, { scala: 1.05 });
    if (!(await R.viaggia(V.gettone, tappe[1]))) return false;
    V.gettone.setAttribute("opacity", "0");
    // 2. la cascata cresce: un cursore del tempo scorre, ogni barra si allunga mentre il suo span e' aperto
    V.cursore.setAttribute("opacity", "1");
    const lavori = [R.anima(V.cursore, [{ transform: "translate(0px, 0px)" }, { transform: `translate(${G.barre.x1 - G.barre.x0}px, 0px)` }], { durata: DUR, curva: kit.CURVE.lineare })];
    let tokenVisti = 0;
    tr.spans.forEach((sp, i) => {
      const v = V.riga[sp.id];
      const ritardo = frazione(sp.inizio) * DUR;
      const durata = frazione(sp.fine - sp.inizio) * DUR;
      lavori.push(R.anima(v.nome, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve, ritardo }));
      if (v.ramo) lavori.push(R.anima(v.ramo, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve, ritardo }));
      lavori.push(R.anima(v.rect, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { durata, ritardo, curva: kit.CURVE.lineare }));
      // a fine span: token che contano, errore che si accende, busta che entra
      lavori.push((async () => {
        if (sp.contenuto) {
          if (!(await R.attendi(ritardo))) return false;
          const tb = kit.tracciato(tappeBusta(sp, i, tr.durata));
          R.posiziona(V.busta, tb.inizio);
          V.busta.setAttribute("opacity", "1");
          if (!(await R.viaggia(V.busta, tb, { durata: Math.min(durata, D.viaggio) }))) return false;
          V.busta.setAttribute("opacity", "0");
          v.rect.style.setProperty("stroke", C("errore", "testo"));
          v.extra.append(bustina(v.b.x + 14, v.r.yMezzo));
          R.scuoti(v.g);
          if (!(await R.attendi(Math.max(0, durata - Math.min(durata, D.viaggio))))) return false;
        } else if (!(await R.attendi(ritardo + durata))) return false;
        if (sp.token !== null) {
          const da = tokenVisti;
          tokenVisti += sp.token;
          return R.contatore(V.tokenNumero, da, tokenVisti, { durata: D.lunga });
        }
        if (sp.op === "chat" && !st.token) { scriviToken(null); return R.pulsa(V.tokenNumero, { scala: 1.2 }); }
        if (sp.stato === "errore") {
          v.extra.append(rombo(v.b.x + v.b.w, v.r.yMezzo));
          await R.trasforma(v.rect, { fill: C("errore") }, { durata: D.media });
          return R.scuoti(v.g);
        }
        return true;
      })());
    });
    if (!(await Promise.all(lavori)).every(Boolean)) return false;
    await R.anima(V.cursore, [{ opacity: 1 }, { opacity: 0 }], { durata: D.breve });
    // 3. senza contesto i figli si staccano: niente rami, riquadri tratteggiati, scivolano a destra
    if (!st.propagato) {
      const figli = tr.spans.filter((sp) => sp.op !== "invoke_agent");
      const ok = await Promise.all(figli.map((sp, k) => {
        const v = V.riga[sp.id];
        v.fondoRiga.setAttribute("stroke", C("avviso"));
        v.fondoRiga.setAttribute("stroke-dasharray", "6 5");
        v.fondoRiga.setAttribute("stroke-width", "1.5");
        return R.anima(v.fondoRiga, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media, ritardo: k * D.riga * 2 });
      }));
      if (!ok.every(Boolean)) return false;
    }
    // 4. la traccia viaggia sul tubo OTLP verso Jaeger, o rimbalza sulla porta dell'interfaccia
    const tt = kit.tracciato(tappeTubo());
    R.posiziona(V.pacchetto, tt.inizio);
    V.pacchetto.setAttribute("opacity", "1");
    const flusso = R.nastro(V.tubo, { tratteggio: [10, 6] });
    V.tubo.style.setProperty("stroke", C("identita_3"));
    if (st.porta !== sc.porta_otlp_http) {
      const ok = await R.rimbalza(V.pacchetto, tt, { fino: 1, suUrto: () => { V.tubo.style.setProperty("stroke", C("errore")); R.scuoti(V.jaeger); } });
      flusso.ferma();
      V.pacchetto.setAttribute("opacity", "0");
      return ok;
    }
    const ok = await R.viaggia(V.pacchetto, tt);
    flusso.ferma();
    V.tubo.style.setProperty("stroke", C("linea"));
    V.pacchetto.setAttribute("opacity", "0");
    if (!ok) return false;
    const n = tracceInJaeger(sc, st);
    R.pulsa(V.jaegerBox, { scala: 1.04 });
    return R.contatore(V.jaegerConta, 0, n, { durata: D.media, formatta: (x) => plurale(T, "tracce_n", x) });
  }
  async function manda(annota) {
    R.annulla();
    casoMostrato = null;
    disegnaFermo(false);
    const st = { ...s };
    const d = diagnosi(sc, st);
    ultimo = null;
    disegnaDestra();
    if (!(await corsa(st))) return false;
    ultimo = d;
    await scriviEsito(d.breve, d.classe);
    if (annota) diario = [{ breve: d.breve, classe: d.classe }, ...diario].slice(0, 5);
    disegnaDestra();
    return true;
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» mostra il primo caso e la sua spiegazione, ogni pressione dopo
   * («Mostra la prossima») il successivo; dopo l'ultimo compare il conto delle giuste. Nessuna attesa a tempo fra un caso
   * e l'altro. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si ripete alla pressione
   * dopo (il numero del comando, giroDecidi, dice se questo e' ancora l'ultimo).
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && mostrati >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; mostrati = 0; }
    const i = mostrati;
    const mio = ++giroDecidi;
    const v = verifica(sc, s);
    casoMostrato = sc.casi[i];
    disegnaFermo(false);
    const st = statoVisto();
    if (!(await corsa(st))) return false;
    // il colore dice la risposta dello studente: verde giusta, arancio quasi, neutro sbagliata (mai rosso: R16)
    const r = v.righe[i];
    const esito = r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "neutro";
    if (!(await scriviEsito(diagnosi(sc, st).breve, esito))) return false;
    if (mio !== giroDecidi) return false;
    mostrati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // primo piano di uno span: i cartellini degli attributi appesi a un filo
  function apriSpan(sp) {
    if (primoPiano) { const p = primoPiano; primoPiano = null; p.chiudi(); return; }
    const v = V.riga[sp.id];
    const a = { x: 20, y: 20, w: VIEWBOX.w - 40, h: VIEWBOX.h - 40 };
    const max = limiti().primo_piano.max;
    primoPiano = R.primoPiano(S.sopra, {
      da: { x: G.cascata.x + 4, y: v.r.y0, w: G.cascata.w - 8, h: G.righe.passo }, a, ruolo: RUOLO_OP[sp.op], sfondo: [cam],
      costruisci: (g, b) => {
        g.append(tx({ class: "ka-mono", x: b.x + 20, y: b.y + 34, "font-size": PX.titolo, "font-weight": 800, fill: C(RUOLO_OP[sp.op], "testo") }, riempi(E.attributi_di, { nome: sp.nome })));
        const filoY = b.y + 52;
        g.append(s_("line", { x1: b.x + 24, x2: b.x + b.w - 24, y1: filoY, y2: filoY, stroke: C("tenue"), "stroke-width": 2 }));
        const voci = sp.attributi.map((x) => ({ testo: `${x.chiave} = ${x.valore === null ? E.assente : x.valore}`, tipo: x.valore === null ? "assente" : x.tipo }));
        if (sp.stato === "errore") voci.push({ testo: E.stato_errore, tipo: "errore" }, { testo: riempi(E.evento, { e: sp.evento }), tipo: "errore" });
        let y = filoY + 14;
        voci.forEach((x, k) => {
          const righe = kit.aCapoPx(x.testo, PX.testo, max, { mono: true });
          const w = Math.max(...righe.map((r) => kit.larghezzaStimata(r, PX.testo, { mono: true }))) + 16;
          const hh = righe.length * INTERLINEA + 8;
          const xx = b.x + 36 + (k % 2) * 8;
          const ruolo = { base: "inchiostro", token: "ragiona", contenuto: "errore", errore: "errore", assente: "neutro" }[x.tipo];
          g.append(s_("line", { x1: xx + 12, x2: xx + 12, y1: y - 6, y2: y, stroke: C("tenue"), "stroke-width": 1.5 }));
          g.append(s_("rect", { x: xx, y, width: w, height: hh, rx: 6, fill: x.tipo === "contenuto" ? C("errore", "chiaro") : C("carta"), stroke: C(ruolo, ruolo === "inchiostro" ? "chiaro" : "tinta"), "stroke-width": 1.5, "stroke-dasharray": x.tipo === "assente" ? "4 3" : "none" }));
          g.append(tx({ class: "ka-mono", x: xx + 8, y: y + 18, "font-size": PX.testo, "font-weight": x.tipo === "contenuto" ? 800 : 500, fill: C(ruolo === "inchiostro" ? "inchiostro" : ruolo, "testo") }, righe));
          y += hh + 6;
        });
        g.append(tx({ x: b.x + b.w - 20, y: b.y + b.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primoPiano.g, E.chiudi, () => apriSpan(sp));
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    s.verificato = false;
    aggiornaComandi();
    return manda(true);
  }
  function scegli(id, valore) {
    mostrati = 0;
    giroDecidi += 1;
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.scelte = { ...(nuovo.scelte || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    for (const k of [...INTERRUTTORI, "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!sc.porte.includes(nuovo.porta)) throw new Error(`stato_animazione: porta sconosciuta «${nuovo.porta}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const [id, r] of Object.entries(nuovo.scelte)) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.risposte_gioco.some((x) => x.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo);
    mostrati = s.verificato ? sc.casi.length : 0;
    giroDecidi += 1;
    diario = [];
    ultimo = null;
    casoMostrato = s.vista === "decidi" ? sc.casi[0] : null;
    disegnaFermo(s.vista === "decidi");
    if (s.vista === "banco") manda(false);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, stato: s, diagnosi: () => diagnosi(sc, s), verifica: () => verifica(sc, s), regia: R, manda, controlla },
  };
}
