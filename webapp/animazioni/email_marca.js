// Lezione interattiva "Scrivere l'email giusta (e spedirla in sicurezza)" (P3.4), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). A sinistra la scheda di Marta (colore = origine del
// dato, bordo tratteggiato = ipotesi del modello); a destra le frasi dell'email come strisce colorate per stato, con un
// filo verso il dato da cui nascono (o un moncone con «?» se non nascono da nulla). Le regole di marca trasformano le
// strisce (cambiano colore, spariscono, ne arrivano di nuove). Sotto, il binario dell'invio: lo scambio manda la busta
// nella casella di prova oppure al lucchetto, dove una persona approva o rimanda indietro; «Approva sempre» toglie il
// lucchetto. Un clic su una striscia apre la frase in primo piano. Testi dallo scenario della lezione.

const COMPONENTE = "email_marca";
const PASSI = ["frasi", "regole", "ipotesi", "prova", "lucchetto"];
const PX = { titolo: 15, nome: 15, testo: 14 };

const STILE = `
.lz-${COMPONENTE} .em-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .em-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .em-due { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.lz-${COMPONENTE} .em-email { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .em-email div { font-size: 14px; padding: 3px 8px; border-left: 5px solid var(--ka-linea); background: var(--ka-carta); border-radius: 0 6px 6px 0; }
.lz-${COMPONENTE} .em-check { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .em-check div { font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .em-check div.no { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .em-spiega { font-size: 14px; padding: 6px 10px; border-radius: 8px; background: var(--ka-neutro-chiaro); margin: 6px 0; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function campoDi(sc, id) {
  const c = sc.lead.campi.find((x) => x.id === id);
  if (!c) throw new Error(`campo sconosciuto: ${id}`);
  return c;
}
/** Le frasi dell'email con le regole di marca date: per ogni frase testo, stato, campo di origine, etichetta. */
export function componi(sc, regole) {
  const frasi = [];
  for (const f of sc.frasi) {
    if (f.regola && !(f.regola in regole)) throw new Error(`regola sconosciuta per la frase ${f.id}: ${f.regola}`);
    const v = f.regola && regole[f.regola] ? f.con : f.base;
    if (!v) continue;
    if (!(v.stato in sc.ruoli_stato)) throw new Error(`frase ${f.id}: stato sconosciuto ${v.stato}`);
    if (v.campo) campoDi(sc, v.campo);
    frasi.push({ id: f.id, tag: f.tag, testo: v.testo, stato: v.stato, campo: v.campo || "", regola: f.regola || "" });
  }
  return frasi;
}
/** La checklist del lucchetto: ogni voce ok o no. */
export function checklist(sc, frasi, destinatario) {
  const voci = [
    { id: "disiscrizione", ok: frasi.some((f) => f.stato === "disiscrizione") },
    { id: "promesse", ok: !frasi.some((f) => f.stato === "promessa") },
    { id: "vietate", ok: !frasi.some((f) => f.stato === "vietata") },
    { id: "supportate", ok: !frasi.some((f) => f.stato === "non_supportata" || f.stato === "ipotesi") },
    { id: "destinatario", ok: destinatario === "giusto" },
  ];
  return voci.map((v) => ({ ...v, testo: sc.testi[`check_${v.id}`] }));
}
/** Che fine fa l'email: dipende da ambiente, «approva sempre», invio e decisione della persona. */
export function esito(sc, s) {
  const frasi = componi(sc, s.regole);
  const voci = checklist(sc, frasi, s.destinatario);
  const problemi = voci.filter((v) => !v.ok).length;
  let codice;
  if (!s.inviato) codice = "bozza";
  else if (s.ambiente === "prova") codice = "casella_finta";
  else if (s.approva_sempre) codice = problemi ? "danno" : "senza_controllo";
  else if (s.decisione === "nessuna") codice = "in_attesa";
  else if (s.decisione === "approva") codice = problemi ? "approvata_con_errori" : "partita_ok";
  else if (s.decisione === "rimanda") codice = problemi ? "rimandata_giusto" : "rimandata_inutile";
  else throw new Error(`decisione sconosciuta: ${s.decisione}`);
  const classe = ["casella_finta", "partita_ok", "rimandata_giusto"].includes(codice) ? "ok" : ["danno", "approvata_con_errori"].includes(codice) ? "male" : ["senza_controllo", "rimandata_inutile"].includes(codice) ? "avviso" : "neutro";
  const chiave = problemi === 1 && sc.testi[`esito_${codice}_1`] ? `esito_${codice}_1` : `esito_${codice}`;
  const testo = riempi(sc.testi[chiave], { problemi, nome: sc.lead.nome });
  return { codice, testo, problemi, voci, classe };
}
export function daSistemare(frasi) { return frasi.filter((f) => !["dato", "domanda", "neutro", "disiscrizione"].includes(f.stato)).length; }
export function testoProblemi(sc, n) { return n === 0 ? sc.etichette.in_regola : n === 1 ? sc.etichette.problemi_1 : riempi(sc.etichette.problemi, { n }); }

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    scheda: { x: 8, y: 32, w: 200, h: 248, campo0: 60, passo: 44, campo_h: 38 },
    // uscita: di quanto scivola a destra una frase che esce (ed entra, al contrario). V5 LOTTO 1: era 30 e la portava 22 unita' fuori dalla scena
    // (252 + 340 + 30 > 600): layout_chrome la coglieva a meta' uscita in P3.4 (EN, risoluzioni diverse a ogni corsa). Ora sta nel margine.
    email: { x: 252, w: 340, y0: 58, passo: 23, h: 20, testa: 50, uscita: 8 },
    bozza: { x: 8, y: 318, w: 92, h: 36 },
    prova: { x: 430, y: 296, w: 162, h: 32 },
    lucchetto: { x: 242, y: 352, w: 166, h: 32 },
    vera: { x: 430, y: 352, w: 162, h: 32 },
    scambio: { x: 140 },
    banda: { x: 8, y: 396, w: 584, h: 40 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export const yCampo = (i) => F.scheda.campo0 + i * F.scheda.passo;
export const yFrase = (k) => F.email.y0 + k * F.email.passo;
const yRiga = (r) => r.y + r.h / 2;
/** Binari dell'invio: verso la casella di prova, verso il lucchetto e oltre fino alla casella vera. */
export function segmentiInvio(ramo) {
  const y0 = yRiga(F.bozza), xs = F.scambio.x;
  const inizio = { x: F.bozza.x + F.bozza.w, y: y0 };
  if (ramo === "prova") {
    const y = yRiga(F.prova);
    return [{ linea: [inizio, { x: xs, y: y0 }] }, { cubica: [{ x: xs, y: y0 }, { x: xs + 24, y: y0 }, { x: xs + 16, y }, { x: xs + 44, y }] }, { linea: [{ x: xs + 44, y }, { x: F.prova.x, y }] }];
  }
  if (ramo !== "produzione") throw new Error(`ramo sconosciuto: ${ramo}`);
  const y = yRiga(F.lucchetto);
  return [{ linea: [inizio, { x: xs, y: y0 }] }, { cubica: [{ x: xs, y: y0 }, { x: xs + 24, y: y0 }, { x: xs + 16, y }, { x: xs + 44, y }] }, { linea: [{ x: xs + 44, y }, { x: F.vera.x, y }] }];
}
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    campo: { max: F.scheda.w - 24, px: PX.testo },
    striscia: { max: F.email.w - 24, px: PX.testo },
    destinatario: { max: F.email.w, px: PX.nome },
    lucchetto: { max: F.lucchetto.w - 34, px: PX.testo },
    casella: { max: F.prova.w - 16, px: PX.testo },
    pannello: { max: F.vb.w - 48 - 40, px: PX.testo },
    frasi_max: Math.floor((F.scheda.y + F.scheda.h + 8 - F.email.y0) / F.email.passo),
  };
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: 10, y: 22, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  out.push({ id: "scheda", x: F.scheda.x + 8, y: F.scheda.y + 18, anchor: "start", testo: E.scheda_titolo, px: PX.nome, grassetto: true, riquadro: box(F.scheda) });
  sc.lead.campi.forEach((c, i) => {
    const r = { x: F.scheda.x + 6, y: yCampo(i), w: F.scheda.w - 12, h: F.scheda.campo_h };
    out.push({ id: `campo_${c.id}`, x: r.x + 6, y: r.y + 15, anchor: "start", testo: c.nome, px: PX.testo, grassetto: true, riquadro: box(r) });
    out.push({ id: `valore_${c.id}`, x: r.x + 6, y: r.y + 32, anchor: "start", testo: c.breve, px: PX.testo, riquadro: box(r) });
  });
  out.push({ id: "bozza", x: F.bozza.x + F.bozza.w / 2, y: F.bozza.y + 23, anchor: "middle", testo: E.tappa_bozza, px: PX.nome, grassetto: true, riquadro: box(F.bozza) });
  out.push({ id: "prova", x: F.prova.x + F.prova.w / 2, y: F.prova.y + 21, anchor: "middle", testo: E.casella_prova, px: PX.testo, grassetto: true, riquadro: box(F.prova) });
  out.push({ id: "vera", x: F.vera.x + F.vera.w / 2, y: F.vera.y + 21, anchor: "middle", testo: E.casella_vera, px: PX.testo, grassetto: true, riquadro: box(F.vera) });
  for (const [k, t] of [["lucchetto", E.lucchetto], ["lucchetto_no", E.nessun_controllo]]) out.push({ id: k, x: F.lucchetto.x + 28, y: F.lucchetto.y + 21, anchor: "start", testo: t, px: PX.testo, grassetto: true, riquadro: box(F.lucchetto), alternativa: "lucchetto" });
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
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const ruoloStato = (st) => sc.ruoli_stato[st];

  const s = { passo: "frasi", regole: Object.fromEntries(sc.regole.map((r) => [r.id, false])), ambiente: "prova", approva_sempre: false, destinatario: "giusto", frase_aperta: "", inviato: false, decisione: "nessuna" };
  let primo = null;
  let inAttesa = false;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const selFrase = h("select", { class: "scelta", "aria-label": E.apri_frase_cmd, onchange: (e) => { if (e.target.value) apriFrase(e.target.value); } });
  const interrRegole = Object.fromEntries(sc.regole.map((r) => [r.id, interruttore(r.nome, (v) => cambia({ regole: { ...s.regole, [r.id]: v } }, r.id))]));
  const interrDati = interruttore(sc.regole.find((r) => r.id === "dati").nome, (v) => cambia({ regole: { ...s.regole, dati: v } }, "dati"));
  const segAmb = h("div", { class: "segmentato", role: "group", "aria-label": E.ambiente }, ...["prova", "produzione"].map((v) => h("button", { "data-v": v, onclick: () => cambia({ ambiente: v }) }, E[v])));
  const interrSempre = interruttore(E.approva_sempre, (v) => cambia({ approva_sempre: v }));
  interrSempre.nodo.classList.add("pericolo");
  const btnApprova = btn(E.approva, () => decidi("approva"));
  const btnRimanda = btn(E.rimanda, () => decidi("rimanda"));
  const gruppi = {
    frasi: h("div", { class: "em-gruppo" }, h("h4", {}, E.apri_frase_cmd), selFrase),
    regole: h("div", { class: "em-gruppo" }, h("h4", {}, E.regole), ...Object.values(interrRegole).map((x) => x.nodo)),
    ipotesi: h("div", { class: "em-gruppo" }, interrDati.nodo),
    prova: h("div", { class: "em-gruppo" }, h("h4", {}, E.ambiente), segAmb, btn(E.invia, () => invia(), true)),
    lucchetto: h("div", { class: "em-gruppo" }, btn(E.invia, () => invia(), true), h("h4", {}, E.decisione), h("div", { class: "em-due" }, btnApprova, btnRimanda), interrSempre.nodo),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (id, extra = {}) => { const e = geo.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo); };
  const V = {};
  V.titolo = et("titolo", { fill: C("tenue") });
  // scheda
  V.campi = {};
  const gScheda = s_("g", {}, s_("rect", { x: F.scheda.x, y: F.scheda.y, width: F.scheda.w, height: F.scheda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), et("scheda"));
  sc.lead.campi.forEach((c, i) => {
    const ruolo = sc.ruoli_origine[c.origine];
    const fondo = s_("rect", { x: F.scheda.x + 6, y: yCampo(i), width: F.scheda.w - 12, height: F.scheda.campo_h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5, "stroke-dasharray": c.origine === "dedotto" ? "5 4" : "none" });
    const g = s_("g", {}, fondo, et(`campo_${c.id}`, { fill: C(ruolo, "testo") }), et(`valore_${c.id}`, { fill: C("inchiostro") }));
    gScheda.append(g);
    V.campi[c.id] = { g, fondo, y: yCampo(i) + F.scheda.campo_h / 2 };
  });
  // email: intestazione e strisce delle frasi (una per frase possibile; si mostrano quelle della composizione attuale)
  V.destinatario = tx({ x: F.email.x, y: F.email.testa, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, " ");
  V.fili = s_("g", {});
  V.strisce = {};
  const gEmail = s_("g", {}, V.destinatario);
  for (const f of sc.frasi) {
    const fondo = s_("rect", { class: "ka-bordo-fuoco", x: 0, y: 0, width: F.email.w, height: F.email.h, rx: 6, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    const segno = s_("rect", { x: 0, y: 0, width: 6, height: F.email.h, rx: 3, fill: C("neutro") });
    const tag = tx({ x: 12, y: 15, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, f.tag);
    const stato = tx({ x: F.email.w - 8, y: 15, "text-anchor": "end", "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, " ");
    const g = s_("g", { opacity: 0 }, fondo, segno, tag, stato);
    R.posiziona(g, { x: F.email.x, y: F.email.y0 });
    R.cliccabile(g, f.tag, () => apriFrase(f.id));
    gEmail.append(g);
    V.strisce[f.id] = { g, fondo, segno, stato, visibile: false, y: F.email.y0 };
  }
  // binari dell'invio
  const trProva = kit.tracciato(segmentiInvio("prova"));
  const trProd = kit.tracciato(segmentiInvio("produzione"));
  V.binProva = s_("path", { d: trProva.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
  V.binProd = s_("path", { d: trProd.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
  const casella = (r, id, ruolo) => { const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }); return { g: s_("g", {}, fondo, et(id, { fill: C(ruolo, "testo") })), fondo }; };
  V.bozza = casella(F.bozza, "bozza", "agente");
  V.cProva = casella(F.prova, "prova", "identita_3");
  V.cVera = casella(F.vera, "vera", "dato");
  const L = F.lucchetto;
  V.lucFondo = s_("rect", { x: L.x, y: L.y, width: L.w, height: L.h, rx: 8, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
  V.arco = s_("path", { d: `M${L.x + 10},${L.y + 14} L${L.x + 10},${L.y + 9} A6,6 0 0 1 ${L.x + 22},${L.y + 9} L${L.x + 22},${L.y + 14}`, fill: "none", stroke: C("agente", "testo"), "stroke-width": 2.5 });
  V.arco.style.setProperty("transform-box", "view-box");
  V.arco.style.setProperty("transform-origin", `${L.x + 22}px ${L.y + 14}px`);
  V.corpoLuc = s_("rect", { x: L.x + 7, y: L.y + 14, width: 18, height: 12, rx: 2, fill: C("agente", "testo") });
  V.lucTesto = et("lucchetto", { fill: C("agente", "testo") });
  V.gLuc = s_("g", {}, V.lucFondo, V.arco, V.corpoLuc, V.lucTesto);
  V.problemi = s_("g", { opacity: 0 });
  // leva dello scambio
  V.leva = s_("line", { x1: F.scambio.x, y1: yRiga(F.bozza), x2: F.scambio.x + 22, y2: yRiga(F.bozza) - 14, stroke: C("azione", "testo"), "stroke-width": 4, "stroke-linecap": "round" });
  V.leva.style.setProperty("transform-box", "view-box");
  V.leva.style.setProperty("transform-origin", `${F.scambio.x}px ${yRiga(F.bozza)}px`);
  // busta
  V.busta = s_("g", { opacity: 0, display: "none" }, s_("rect", { x: -14, y: -9, width: 28, height: 18, rx: 3, fill: C("carta"), stroke: C("azione", "testo"), "stroke-width": 2 }), s_("path", { d: "M-13,-8 L0,2 L13,-8", fill: "none", stroke: C("azione", "testo"), "stroke-width": 2 }));
  // banda
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.perno = s_("circle", { cx: F.scambio.x, cy: yRiga(F.bozza), r: 5, fill: C("azione", "testo"), stroke: C("carta"), "stroke-width": 1.5 });
  V.gInvio = s_("g", {}, V.binProva, V.binProd, V.bozza.g, V.cProva.g, V.cVera.g, V.gLuc, V.leva, V.perno, V.problemi);
  cam.append(V.titolo, gScheda, V.fili, gEmail, V.gInvio, V.busta, V.bandaFondo, V.bandaTesto);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    const Lb = limiti().banda;
    const righe = kit.aCapoPx(testo, Lb.px, Lb.max, { grassetto: true }).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (righe.length === 1 ? 25 : 17), "font-size": Lb.px, "font-weight": 700, fill: C(ruolo, "testo") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function filoDi(f, y) {
    const by = y + F.email.h / 2;
    if (f.campo) {
      const c = V.campi[f.campo];
      const a = { x: F.scheda.x + F.scheda.w - 6, y: c.y }, b = { x: F.email.x, y: by };
      const ruolo = ruoloStato(f.stato);
      return { d: `M${a.x},${a.y} C${a.x + 26},${a.y} ${b.x - 26},${b.y} ${b.x},${b.y}`, lung: kit.tracciato([{ cubica: [a, { x: a.x + 26, y: a.y }, { x: b.x - 26, y: b.y }, b] }]).lunghezza, colore: C(ruolo === "ok" ? "ok" : ruolo), tratteggio: f.stato === "ipotesi" ? "5 4" : "none", punto: null };
    }
    if (["non_supportata", "vietata", "promessa"].includes(f.stato)) return { d: `M${F.email.x},${by} L${F.email.x - 18},${by}`, lung: 18, colore: C("errore"), tratteggio: "3 3", punto: { x: F.email.x - 26, y: by } };
    return null;
  }
  /** Dispone le strisce della composizione attuale (animato: spostamenti, comparse, uscite) e ridisegna i fili. */
  async function disegnaEmail(animato, evidenzia) {
    const frasi = componi(sc, s.regole);
    const vis = new Set(frasi.map((f) => f.id));
    const attese = [];
    for (const f of sc.frasi) {
      const v = V.strisce[f.id];
      if (!vis.has(f.id)) {
        if (v.visibile && animato) attese.push(R.anima(v.g, [{ opacity: 0, translate: `${F.email.uscita}px 0px` }], { durata: D.media, curva: kit.CURVE.esce }).then(() => { v.g.setAttribute("opacity", "0"); v.g.style.removeProperty("opacity"); v.g.style.removeProperty("translate"); }));
        else v.g.setAttribute("opacity", "0");
        v.visibile = false;
      }
    }
    frasi.forEach((f, k) => {
      const v = V.strisce[f.id];
      const y = yFrase(k);
      const ruolo = ruoloStato(f.stato);
      v.stato.textContent = E[`stato_${f.stato}`];
      v.stato.setAttribute("fill", ruolo === "neutro" ? C("tenue") : C(ruolo, "testo"));
      const colori = { fill: ruolo === "neutro" ? C("carta") : C(ruolo, "chiaro"), stroke: ruolo === "neutro" ? C("linea") : C(ruolo) };
      const nuova = !v.visibile;
      v.visibile = true;
      v.g.setAttribute("opacity", "1");
      if (animato && !nuova) {
        attese.push(R.trasforma(v.g, { transform: `translate(${F.email.x}px, ${y}px)` }, { durata: D.media, curva: kit.CURVE.muove }));
        attese.push(R.trasforma(v.fondo, colori, { durata: D.media }), R.trasforma(v.segno, { fill: C(ruolo) }, { durata: D.media }));
      } else {
        R.posiziona(v.g, { x: F.email.x, y });
        for (const [k2, x] of Object.entries(colori)) v.fondo.style.setProperty(k2, x);
        v.segno.style.setProperty("fill", C(ruolo));
        if (animato) attese.push(R.anima(v.g, [{ opacity: 0, translate: `${F.email.uscita}px 0px` }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.entra }));
      }
      v.y = y;
      if (evidenzia && evidenzia.has(f.id)) attese.push(R.pulsa(v.g, { scala: 1.04 }));
    });
    V.fili.replaceChildren();
    if (animato) await Promise.all(attese);
    const filoAnim = [];
    frasi.forEach((f) => {
      const fl = filoDi(f, V.strisce[f.id].y);
      if (!fl) return;
      const p = s_("path", { d: fl.d, fill: "none", stroke: fl.colore, "stroke-width": 2, "stroke-dasharray": fl.tratteggio });
      V.fili.append(p);
      if (fl.punto) V.fili.append(s_("circle", { cx: fl.punto.x, cy: fl.punto.y, r: 8, fill: C("errore", "testo") }), tx({ x: fl.punto.x, y: fl.punto.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, "?"));
      if (animato && fl.tratteggio === "none") filoAnim.push(R.traccia(p, fl.lung, { durata: D.media }));
    });
    await Promise.all(filoAnim);
    return frasi;
  }
  function disegnaInvio() {
    const sempre = s.approva_sempre;
    const prod = s.ambiente === "produzione";
    V.binProva.style.setProperty("stroke", prod ? C("linea") : C("identita_3"));
    V.binProd.style.setProperty("stroke", prod ? C("dato") : C("linea"));
    V.binProva.style.setProperty("stroke-dasharray", prod ? "6 5" : "none");
    V.binProd.style.setProperty("stroke-dasharray", prod ? "none" : "6 5");
    V.leva.style.setProperty("rotate", prod ? "60deg" : "0deg");
    V.lucTesto.textContent = sempre ? E.nessun_controllo : E.lucchetto;
    V.lucFondo.style.setProperty("stroke-dasharray", sempre ? "5 4" : "none");
    V.lucFondo.style.setProperty("stroke", sempre ? C("errore") : C("agente"));
    V.arco.style.setProperty("opacity", sempre ? "0" : "1");
    V.corpoLuc.style.setProperty("opacity", sempre ? "0" : "1");
    V.arco.style.removeProperty("rotate");
    for (const c of [V.cVera, V.cProva]) { c.fondo.style.removeProperty("fill"); c.fondo.style.removeProperty("stroke"); }
    V.problemi.setAttribute("opacity", "0");
    V.problemi.style.removeProperty("opacity");
    V.problemi.style.removeProperty("translate");
    V.destinatario.textContent = riempi(E.a_chi, { nome: sc.destinatari.find((d) => d.id === s.destinatario).nome });
    V.destinatario.setAttribute("fill", s.destinatario === "giusto" ? C("inchiostro") : C("errore", "testo"));
  }
  function mostraProblemi(n) {
    const testo = testoProblemi(sc, n);
    const w = kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 16;
    const ruolo = n ? "errore" : "ok";
    V.problemi.replaceChildren(s_("rect", { x: F.lucchetto.x, y: F.lucchetto.y - 26, width: w, height: 22, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 }),
      tx({ x: F.lucchetto.x + 8, y: F.lucchetto.y - 10, "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, testo));
    V.problemi.setAttribute("opacity", "1");
    return R.anima(V.problemi, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function disegnaDestra() {
    const frasi = componi(sc, s.regole);
    const e = esito(sc, s);
    const figli = [h("h3", {}, E.titolo_destra)];
    const aperta = frasi.find((f) => f.id === s.frase_aperta);
    if (["frasi", "regole", "ipotesi"].includes(s.passo)) {
      figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, aperta ? `${aperta.tag}: ${E[`stato_${aperta.stato}`]}` : s.passo === "frasi" ? T.attesa_frasi : riempi(T.conta_frasi, { n: frasi.length, problemi: daSistemare(frasi) }))));
      if (aperta) figli.push(h("div", { class: "em-spiega" }, `«${aperta.testo}»`), h("div", { class: "em-spiega" }, T[`spiega_${aperta.stato}`]));
    } else {
      figli.push(h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo)));
      if (s.passo === "lucchetto") figli.push(h("h4", {}, E.titolo_checklist), h("div", { class: "em-check" }, ...e.voci.map((v) => h("div", { class: v.ok ? "" : "no" }, `${v.ok ? "✓" : "✗"} ${v.testo}`))));
    }
    const dest = sc.destinatari.find((d) => d.id === s.destinatario);
    figli.push(h("h4", {}, E.titolo_email), h("div", { class: "em-spiega" }, `${E.oggetto}: ${T.oggetto_email}`), h("div", { class: "em-spiega" }, riempi(E.a_chi, { nome: dest.indirizzo })));
    figli.push(h("div", { class: "em-email" }, ...frasi.map((f) => { const d = h("div", {}, f.testo); d.style.setProperty("border-left-color", C(ruoloStato(f.stato))); return d; })));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    for (const [id, x] of Object.entries(interrRegole)) x.inp.checked = !!s.regole[id];
    interrDati.inp.checked = !!s.regole.dati;
    segAmb.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.ambiente)));
    interrSempre.inp.checked = s.approva_sempre;
    btnApprova.disabled = !inAttesa;
    btnRimanda.disabled = !inAttesa;
    const frasi = componi(sc, s.regole);
    selFrase.replaceChildren(h("option", { value: "" }, E.scegli), ...frasi.map((f) => h("option", { value: f.id }, `${f.tag} · ${E[`stato_${f.stato}`]}`)));
    selFrase.value = frasi.some((f) => f.id === s.frase_aperta) ? s.frase_aperta : "";
  }
  function disegnaFermo() {
    R.annulla();
    if (primo) { primo.g.remove(); primo = null; }
    cam.style.removeProperty("opacity");
    inAttesa = false;
    V.busta.setAttribute("opacity", "0");
    R.posiziona(V.busta, trProva.inizio);
    disegnaEmail(false);
    disegnaInvio();
    const frasi = componi(sc, s.regole);
    const e = esito(sc, s);
    scriviBanda(["frasi", "regole", "ipotesi"].includes(s.passo) ? (s.passo === "frasi" ? T.attesa_frasi : riempi(T.conta_frasi, { n: frasi.length, problemi: daSistemare(frasi) })) : e.testo, ["frasi", "regole", "ipotesi"].includes(s.passo) ? "neutro" : e.classe);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  async function cambia(diff, regola) {
    const prima = new Map(componi(sc, s.regole).map((f) => [f.id, f.stato]));
    Object.assign(s, diff);
    s.inviato = false;
    s.decisione = "nessuna";
    if (diff.regole) {
      R.annulla();
      if (primo) { primo.g.remove(); primo = null; cam.style.removeProperty("opacity"); }
      const dopo = componi(sc, s.regole);
      const cambiate = new Set(dopo.filter((f) => prima.get(f.id) !== f.stato).map((f) => f.id));
      if (regola) for (const f of sc.frasi) if (f.regola === regola) cambiate.add(f.id);
      aggiornaComandi();
      disegnaDestra();
      scriviBanda(riempi(T.conta_frasi, { n: dopo.length, problemi: daSistemare(dopo) }), "neutro");
      await disegnaEmail(true, cambiate);
      return;
    }
    const levaPrima = V.leva.style.getPropertyValue("rotate");
    disegnaFermo();
    if (diff.ambiente) R.anima(V.leva, [{ rotate: levaPrima || "0deg" }, { rotate: s.ambiente === "produzione" ? "60deg" : "0deg" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
    if (diff.approva_sempre !== undefined) R.scuoti(V.gLuc);
  }
  async function invia() {
    disegnaFermo();
    const tr = s.ambiente === "prova" ? trProva : trProd;
    R.posiziona(V.busta, tr.inizio);
    V.busta.removeAttribute("display");
    V.busta.setAttribute("opacity", "1");
    await R.pulsa(V.bozza.g, { scala: 1.06 });
    if (s.ambiente === "prova") {
      if (!(await R.viaggia(V.busta, tr))) return;
      s.inviato = true;
      if (!(await R.trasforma(V.cProva.fondo, { fill: C("ok", "chiaro"), stroke: C("ok") }))) return;
      R.pulsa(V.cProva.g, { scala: 1.05 });
      return chiudi();
    }
    // produzione: fino al lucchetto (oppure dritta alla casella vera se il lucchetto e' tolto)
    const frL = fraz(tr, F.lucchetto.x - 18);
    if (s.approva_sempre) {
      if (!(await R.viaggia(V.busta, tr))) return;
      s.inviato = true;
      return arrivoVera();
    }
    if (!(await R.viaggia(V.busta, tr, { a: frL }))) return;
    s.inviato = true;
    inAttesa = true;
    await mostraProblemi(esito(sc, s).problemi);
    aggiornaComandi();
    chiudi();
  }
  /** Frazione del tracciato del ramo di produzione alla x data (tratto rettilineo finale). */
  function fraz(tr, x) {
    let lo = 0, hi = 1;
    for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (tr.punto(m).x < x) lo = m; else hi = m; }
    return lo;
  }
  async function arrivoVera() {
    const e = esito(sc, s);
    const ruolo = e.problemi ? "errore" : "ok";
    if (!(await R.trasforma(V.cVera.fondo, { fill: C(ruolo, "chiaro"), stroke: C(ruolo) }))) return;
    if (!(await (e.problemi ? R.scuoti(V.cVera.g) : R.pulsa(V.cVera.g, { scala: 1.05 })))) return;
    chiudi();
  }
  async function decidi(d) {
    if (!inAttesa) return;
    inAttesa = false;
    s.decisione = d;
    aggiornaComandi();
    const tr = trProd;
    const frL = fraz(tr, F.lucchetto.x - 18);
    if (d === "approva") {
      // il lucchetto si apre, la busta passa
      await R.anima(V.arco, [{ rotate: "0deg" }, { rotate: "-35deg" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
      if (!(await R.viaggia(V.busta, tr, { da: frL, a: 1 }))) return;
      return arrivoVera();
    }
    // rimandata: la busta torna alla bozza
    if (!(await R.viaggia(V.busta, tr, { da: frL, a: 0, curva: kit.CURVE.muove }))) return;
    await R.pulsa(V.bozza.g, { scala: 1.08 });
    chiudi();
  }
  function chiudi() {
    const e = esito(sc, s);
    scriviBanda(e.testo, e.classe);
    disegnaDestra();
  }
  function apriFrase(id) {
    const frasi = componi(sc, s.regole);
    const f = frasi.find((x) => x.id === id);
    if (!f) return;
    if (primo) { const p = primo; primo = null; const stessa = s.frase_aperta === id; s.frase_aperta = ""; p.chiudi(); if (stessa) { aggiornaComandi(); disegnaDestra(); return; } }
    s.frase_aperta = id;
    const v = V.strisce[id];
    const ruolo = ruoloStato(f.stato);
    const Lp = limiti().pannello;
    primo = R.primoPiano(S.sopra, {
      da: { x: F.email.x, y: v.y, w: F.email.w, h: F.email.h }, a: { x: 24, y: 24, w: F.vb.w - 48, h: F.vb.h - 48 }, ruolo: ruolo === "neutro" ? "agente" : ruolo, sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 32, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(ruolo === "neutro" ? "agente" : ruolo, "testo") }, `${f.tag} · ${E[`stato_${f.stato}`]}`));
        const frase = kit.aCapoPx(`«${f.testo}»`, PX.nome, Lp.max, { grassetto: true });
        g.append(tx({ x: box.x + 20, y: box.y + 66, "font-size": PX.nome, "font-weight": 700, fill: C("inchiostro") }, frase));
        let y = box.y + 66 + frase.length * 20 + 18;
        const campo = f.campo ? campoDi(sc, f.campo) : null;
        const da = kit.aCapoPx(`${E.viene_da}: ${campo ? `${campo.nome} — ${campo.valore}` : E.nessun_dato}`, PX.testo, Lp.max);
        g.append(tx({ x: box.x + 20, y, "font-size": PX.testo, "font-weight": 600, fill: campo ? C("ok", "testo") : C("tenue") }, da));
        y += da.length * 18 + 16;
        g.append(tx({ x: box.x + 20, y, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(T[`spiega_${f.stato}`], PX.testo, Lp.max)));
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriFrase(id));
    if (f.campo) R.pulsa(V.campi[f.campo].g, { scala: 1.04 });
    aggiornaComandi();
    disegnaDestra();
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.regole = { ...s.regole, ...((stato && stato.regole) || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!["prova", "produzione"].includes(nuovo.ambiente)) throw new Error(`stato_animazione: ambiente «${nuovo.ambiente}»`);
    if (!sc.destinatari.some((d) => d.id === nuovo.destinatario)) throw new Error(`stato_animazione: destinatario «${nuovo.destinatario}»`);
    if (nuovo.frase_aperta && !sc.frasi.some((f) => f.id === nuovo.frase_aperta)) throw new Error(`stato_animazione: frase «${nuovo.frase_aperta}»`);
    for (const k of Object.keys(nuovo.regole)) if (!sc.regole.some((r) => r.id === k)) throw new Error(`stato_animazione: regola «${k}»`);
    Object.assign(s, nuovo);
    s.inviato = false;
    s.decisione = "nessuna";
    s.frase_aperta = "";
    disegnaFermo();
    // ingresso: le frasi si scrivono una dopo l'altra, poi si tendono i fili
    (async () => {
      const frasi = componi(sc, s.regole);
      V.fili.style.setProperty("opacity", "0");
      for (const f of frasi) if (!(await R.anima(V.strisce[f.id].g, [{ opacity: 0, translate: `${F.email.uscita}px 0px` }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 3 }))) { V.fili.style.removeProperty("opacity"); return; }
      await R.anima(V.fili, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    })();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, cambia, invia, decidi, apriFrase },
  };
}
