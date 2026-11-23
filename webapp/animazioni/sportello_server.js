// Lezione interattiva "Programmi che rispondono" (PO0.4, modulo O0 «Il banco di lavoro»), con il kit delle animazioni
// (contesto.kit). A destra «questo computer» (127.0.0.1): un programma che chiede e due sportelli, uno per porta; sulla
// porta del CRM ascolta il server, con il suo listino (API) e l'elenco dei lead; sull'altra porta non ascolta nessuno.
// A sinistra il computer di un collega, con un programma e nessun server. Ogni richiesta è una busta («GET /lead»,
// «POST /lead») che viaggia fino allo sportello e torna con la risposta, oppure rimbalza: porta sbagliata, o richiesta
// del collega che con 127.0.0.1 resta sul suo computer. Nomi, porte, listino e testi vengono dallo scenario.

const COMPONENTE = "sportello_server";
const PASSI = ["sportello", "porta", "questo_computer"];
const CHI = ["questo", "altro"];
const PX = { titolo: 15, nome: 15, testo: 14 };

const STILE = `
.lz-${COMPONENTE} .ss2-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .ss2-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .ss2-righe { display: grid; gap: 4px; margin: 6px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function voce(sc, metodo) {
  const v = (sc.listino || []).find((x) => x.metodo === metodo);
  if (!v) throw new Error(`${COMPONENTE}: richiesta «${metodo}» assente dal listino`);
  return v;
}
export function etichettaBusta(sc, metodo) { const v = voce(sc, metodo); return `${v.metodo} ${v.via}`; }
/** Lead conservati dal server dopo `aggiunti` POST riuscite. */
export function leadDi(sc, aggiunti) {
  if (!Number.isInteger(aggiunti) || aggiunti < 0 || aggiunti > sc.lead_nuovi.length) throw new Error(`${COMPONENTE}: aggiunti ${aggiunti}`);
  return [...sc.lead_iniziali, ...sc.lead_nuovi.slice(0, aggiunti)];
}
/**
 * Che cosa succede a una richiesta: dipende da chi chiede (127.0.0.1 è sempre il computer di chi scrive), dalla porta
 * (risponde solo quella del server) e dal metodo (GET legge, POST aggiunge un lead).
 */
export function invia(sc, s, metodo) {
  const T = sc.testi;
  voce(sc, metodo);
  if (!CHI.includes(s.chi)) throw new Error(`${COMPONENTE}: chi «${s.chi}»`);
  if (s.chi === "altro") return { tipo: "altro", arriva: false, aggiunti: s.aggiunti, testo: T.altro };
  if (s.porta !== sc.porta_server) return { tipo: "porta_vuota", arriva: false, porta: s.porta, aggiunti: s.aggiunti, testo: riempi(T.porta_vuota, { porta: s.porta }) };
  if (metodo === "GET") return { tipo: "get", arriva: true, aggiunti: s.aggiunti, testo: riempi(T.risposta_get, { n: leadDi(sc, s.aggiunti).length }) };
  if (s.aggiunti >= sc.lead_nuovi.length) return { tipo: "pieno", arriva: true, aggiunti: s.aggiunti, testo: riempi(T.post_pieno, { n: leadDi(sc, s.aggiunti).length }) };
  const a = s.aggiunti + 1;
  return { tipo: "post", arriva: true, aggiunti: a, testo: riempi(T.risposta_post, { nome: sc.lead_nuovi[a - 1], n: leadDi(sc, a).length }) };
}
/** Tipi di «ultimo» che non sono una risposta del server: una scelta nella finestra 3 o una busta ancora in viaggio. */
export const NON_RISPOSTE = ["scelta", "in_viaggio"];
export function esito(sc, ultimo) {
  if (!ultimo) return { classe: "neutro", testo: sc.testi.attesa };
  if (NON_RISPOSTE.includes(ultimo.tipo)) return { classe: "neutro", testo: ultimo.testo };
  return { classe: ultimo.arriva === false ? "male" : ultimo.tipo === "pieno" ? "avviso" : "ok", testo: ultimo.testo };
}
/**
 * Riquadro «Risposta» della finestra 4, legato all'ultima richiesta davvero mandata: niente riquadro prima di una
 * richiesta, dopo una scelta o mentre la busta viaggia (così non resta la risposta di prima); «nessuna risposta» con
 * il messaggio vero spiegato quando nessuno ascolta; l'elenco dei lead solo quando il server ha risposto.
 */
export function risposta(sc, ultimo, aggiunti) {
  if (!ultimo || NON_RISPOSTE.includes(ultimo.tipo) || ultimo.tipo === "pieno") return null;
  const T = sc.testi;
  if (ultimo.arriva === false) {
    const motivo = ultimo.tipo === "altro" ? T.nessuna_risposta_altro : riempi(T.nessuna_risposta_porta, { porta: ultimo.porta });
    return { classe: "male", righe: [motivo, T.rifiutata_spiegata] };
  }
  return { classe: "ok", righe: leadDi(sc, aggiunti) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    collega: { x: 8, y: 30, w: 134, h: 300 },
    tuo: { x: 152, y: 30, w: 440, h: 300 },
    programma_collega: { x: 18, y: 110, w: 114, h: 52 },
    vuoto_collega: { x: 18, y: 214, w: 114, h: 52 },
    programma_tuo: { x: 164, y: 110, w: 112, h: 52 },
    sportello: { x: 292, y: 62, w: 290, h: 196, riga: 21 },
    sportello_vuoto: { x: 292, y: 268, w: 290, h: 52 },
    banda: { x: 8, y: 384, w: 584, h: 48 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function riquadroSportello(sc, porta) {
  if (!sc.porte.includes(porta)) throw new Error(`${COMPONENTE}: porta ${porta} non prevista dallo scenario`);
  return porta === sc.porta_server ? F.sportello : F.sportello_vuoto;
}
/** Tracciato della busta: dal programma di chi chiede alla destinazione (sportello o posto vuoto del collega). */
export function tracciatoBusta(sc, s) {
  const da = s.chi === "altro" ? F.programma_collega : F.programma_tuo;
  const a = s.chi === "altro" ? F.vuoto_collega : riquadroSportello(sc, s.porta);
  const p0 = { x: da.x + da.w / 2, y: da.y + da.h };
  const p1 = s.chi === "altro" ? { x: a.x + a.w / 2, y: a.y } : { x: a.x, y: a.y + Math.min(a.h / 2, 40) };
  return [{ cubica: [p0, { x: p0.x, y: p0.y + 50 }, { x: p1.x - (s.chi === "altro" ? 0 : 50), y: p1.y - (s.chi === "altro" ? 40 : 0) }, p1] }];
}
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, sportello: { max: F.sportello.w - 24 } }; }
/** Etichette fisse (per le prove di geometria). */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  const S = F.sportello, Z = F.sportello_vuoto;
  const out = [
    { id: "collega", x: F.collega.x + 8, y: F.collega.y + 22, testo: E.altro_computer, px: PX.testo, grassetto: true, riquadro: box(F.collega), righe_max: 2, max: F.collega.w - 16 },
    { id: "tuo", x: F.tuo.x + 12, y: F.tuo.y + 22, testo: E.tuo_computer, px: PX.titolo, grassetto: true, riquadro: box(F.tuo) },
    { id: "prog_collega", x: F.programma_collega.x + 8, y: F.programma_collega.y + 31, testo: E.programma, px: PX.testo, grassetto: true, riquadro: box(F.programma_collega) },
    { id: "vuoto_collega", x: F.vuoto_collega.x + 8, y: F.vuoto_collega.y + 31, testo: E.nessun_server, px: PX.testo, riquadro: box(F.vuoto_collega) },
    { id: "prog_tuo", x: F.programma_tuo.x + 8, y: F.programma_tuo.y + 31, testo: E.programma, px: PX.testo, grassetto: true, riquadro: box(F.programma_tuo) },
    { id: "porta_crm", x: S.x + 12, y: S.y + 20, testo: E.porta_crm, px: PX.nome, grassetto: true, riquadro: box(S) },
    { id: "server", x: S.x + S.w - 12, y: S.y + 20, anchor: "end", testo: E.server_crm, px: PX.testo, grassetto: true, riquadro: box(S) },
    { id: "listino", x: S.x + 12, y: S.y + 44, testo: E.listino, px: PX.testo, grassetto: true, riquadro: box(S) },
    { id: "porta_vuota", x: Z.x + 12, y: Z.y + 31, testo: E.porta_vuota, px: PX.nome, grassetto: true, riquadro: box(Z) },
    { id: "nessuno", x: Z.x + Z.w - 12, y: Z.y + 31, anchor: "end", testo: E.nessuno, px: PX.testo, riquadro: box(Z) },
  ];
  out.push({ id: "lead_salvati", x: S.x + 12, y: S.y + 44 + (sc.listino.length + 1) * S.riga, testo: E.lead_salvati, px: PX.testo, grassetto: true, riquadro: box(S) });
  sc.listino.forEach((v, i) => out.push({ id: `voce_${i}`, x: S.x + 12, y: S.y + 44 + (i + 1) * S.riga, testo: `${v.metodo} ${v.via}: ${v.cosa}`, px: PX.testo, riquadro: box(S) }));
  return out.map((e) => ({ anchor: "start", ...e }));
}
export function riquadroEtichetta(e, kit) {
  const righe = e.righe_max ? kit.aCapoPx(e.testo, e.px, e.max, { grassetto: e.grassetto }) : [e.testo];
  const w = Math.max(...righe.map((r) => kit.larghezzaStimata(r, e.px, { grassetto: e.grassetto })));
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 + (righe.length - 1) * e.px * kit.TIPO.interlinea, righe };
}
/** Posizione del nome k-esimo nell'elenco dei lead (due colonne in fondo allo sportello). */
export function posizioneLead(sc, k) {
  const S = F.sportello;
  // sotto il titolo «API»: una riga per voce del listino, poi la riga «Lead salvati nel server», poi i nomi
  return { x: S.x + 12 + (k % 2) * (S.w / 2), y: S.y + 44 + (sc.listino.length + 2) * S.riga + Math.floor(k / 2) * S.riga };
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error(`${COMPONENTE}: contesto.lingua mancante`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  if (!sc.porte.includes(sc.porta_server)) throw new Error(`${COMPONENTE}: la porta del server non è fra le porte della scena`);
  const etichette = geometriaEtichette(sc, kit);
  const scrivi = (id, extra = {}) => {
    const e = etichette.find((x) => x.id === id);
    const righe = riquadroEtichetta(e, kit).righe;
    return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, righe);
  };

  const iniziale = () => ({ passo: "sportello", porta: sc.porta_server, chi: "questo", aggiunti: 0 });
  const s = iniziale();
  let ultimo = null;
  let corsa = 0;
  const nuovaCorsa = () => { corsa += 1; R.annulla(); return corsa; };
  const viva = (c, ok = true) => ok !== false && c === corsa;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const altraPorta = sc.porte.find((p) => p !== sc.porta_server);
  const gruppi = {
    sportello: h("div", { class: "ss2-gruppo" }, btn(E.manda_get, () => manda("GET"), true), btn(E.manda_post, () => manda("POST"))),
    porta: h("div", { class: "ss2-gruppo" }, btn(E.porta_crm, () => scegliPorta(sc.porta_server)), btn(E.porta_vuota, () => scegliPorta(altraPorta)), btn(E.manda_get, () => manda("GET"), true)),
    questo_computer: h("div", { class: "ss2-gruppo" }, btn(E.chi_questo, () => scegliChi("questo")), btn(E.chi_altro, () => scegliChi("altro")), btn(E.manda_get, () => manda("GET"), true)),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const SV = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(SV.svg);
  const cam = SV.camera;
  const rett = (r, ruolo, extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5, ...extra });
  const V = {};
  V.collega = s_("g", {}, rett(F.collega, "neutro", { fill: C("fondo") }), scrivi("collega", { fill: C("tenue") }));
  V.progCollega = s_("g", {}, rett(F.programma_collega, "identita_2"), scrivi("prog_collega", { fill: C("identita_2", "testo") }));
  V.vuotoCollega = s_("g", {}, rett(F.vuoto_collega, "neutro", { "stroke-dasharray": "5 4", fill: C("carta") }), scrivi("vuoto_collega", { fill: C("tenue") }));
  V.tuo = s_("g", {}, rett(F.tuo, "agente", { fill: C("fondo") }), scrivi("tuo", { fill: C("agente", "testo") }));
  V.progTuo = s_("g", {}, rett(F.programma_tuo, "identita_1"), scrivi("prog_tuo", { fill: C("identita_1", "testo") }));
  V.sportelloFondo = rett(F.sportello, "ok");
  V.sportello = s_("g", {}, V.sportelloFondo, scrivi("porta_crm", { fill: C("ok", "testo") }), scrivi("server", { fill: C("ok", "testo") }), scrivi("listino", { fill: C("tenue") }), ...sc.listino.map((_, i) => scrivi(`voce_${i}`, { fill: C("inchiostro") })), scrivi("lead_salvati", { fill: C("tenue") }));
  V.lead = s_("g", {});
  V.vuotoFondo = rett(F.sportello_vuoto, "neutro", { "stroke-dasharray": "5 4", fill: C("carta") });
  V.vuoto = s_("g", {}, V.vuotoFondo, scrivi("porta_vuota", { fill: C("tenue") }), scrivi("nessuno", { fill: C("tenue") }));
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(V.collega, V.progCollega, V.vuotoCollega, V.tuo, V.progTuo, V.sportello, V.lead, V.vuoto, V.bandaFondo, V.bandaTesto, V.volanti);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  function disegnaLead() {
    V.lead.replaceChildren(...leadDi(sc, s.aggiunti).map((nome, k) => { const p = posizioneLead(sc, k); return tx({ x: p.x, y: p.y, "font-size": PX.testo, "font-weight": 600, fill: C("ok", "testo") }, nome); }));
  }
  function scriviBanda(e) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", male: "errore", avviso: "avviso", neutro: "tenue" }[e.classe];
    V.bandaFondo.style.setProperty("stroke", e.classe === "neutro" ? C("linea") : C(ruolo));
    const Lb = limiti().banda;
    const rr = kit.aCapoPx(e.testo, Lb.px, Lb.max, { grassetto: true }).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (rr.length === 1 ? 29 : 20), "font-size": Lb.px, "font-weight": 700, fill: C(ruolo, "testo") }, rr));
  }
  function disegnaDestra() {
    const e = esito(sc, ultimo);
    const figli = [h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo))];
    const r = risposta(sc, ultimo, s.aggiunti);
    if (r) figli.push(h("h4", {}, E.risposta), h("div", { class: `ss2-righe ss2-risposta-${r.classe}` }, ...r.righe.map((n) => h("div", {}, n))));
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    nuovaCorsa();
    V.volanti.replaceChildren();
    disegnaLead();
    const scelto = s.chi === "questo";
    V.progTuo.setAttribute("opacity", scelto ? "1" : String(kit.SCENA.sbiadito));
    V.progCollega.setAttribute("opacity", scelto ? String(kit.SCENA.sbiadito) : "1");
    V.sportelloFondo.style.setProperty("stroke-width", s.porta === sc.porta_server ? "3" : "1.5");
    V.vuotoFondo.style.setProperty("stroke-width", s.porta === sc.porta_server ? "1.5" : "3");
    scriviBanda(esito(sc, ultimo));
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  function scegliPorta(p) { s.porta = p; ultimo = { tipo: "scelta", testo: riempi(T.scelta_porta, { porta: p }) }; disegnaFermo(); R.pulsa(s.porta === sc.porta_server ? V.sportello : V.vuoto, { scala: 1.02 }); }
  function scegliChi(c) { s.chi = c; ultimo = { tipo: "scelta", testo: riempi(T.scelta_chi, { chi: c === "questo" ? E.chi_questo : E.chi_altro }) }; disegnaFermo(); R.pulsa(c === "questo" ? V.progTuo : V.progCollega, { scala: 1.04 }); }
  async function manda(metodo) {
    const r = invia(sc, s, metodo);
    ultimo = { tipo: "in_viaggio", testo: T.in_viaggio };
    disegnaFermo();
    const c = corsa;
    const testo = etichettaBusta(sc, metodo);
    const w = kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 16;
    const busta = s_("g", {}, s_("rect", { x: -w / 2, y: -13, width: w, height: 26, rx: 6, fill: C("azione", "chiaro"), stroke: C("azione", "testo"), "stroke-width": 1.5 }),
      tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, testo));
    const tr = kit.tracciato(tracciatoBusta(sc, s));
    R.posiziona(busta, tr.punto(0));
    V.volanti.append(busta);
    if (!r.arriva) {
      const bersaglio = s.chi === "altro" ? V.vuotoCollega : V.vuoto;
      if (!viva(c, await R.rimbalza(busta, tr, { fino: 1, suUrto: () => { R.scuoti(bersaglio); } }))) return;
    } else {
      if (!viva(c, await R.viaggia(busta, tr))) return;
      if (!viva(c, await R.pulsa(V.sportello, { scala: 1.02 }))) return;
      s.aggiunti = r.aggiunti;
      disegnaLead();
      busta.firstChild.style.setProperty("fill", C(r.tipo === "pieno" ? "avviso" : "ok", "chiaro"));
      busta.firstChild.style.setProperty("stroke", C(r.tipo === "pieno" ? "avviso" : "ok", "testo"));
      if (!viva(c, await R.viaggia(busta, tr, { da: 1, a: 0 }))) return;
    }
    busta.remove();
    ultimo = r;
    scriviBanda(esito(sc, ultimo));
    disegnaDestra();
  }

  function applica(stato) {
    const ammessi = Object.keys(iniziale());
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...iniziale(), ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!CHI.includes(nuovo.chi)) throw new Error(`stato_animazione: chi «${nuovo.chi}»`);
    riquadroSportello(sc, nuovo.porta);
    leadDi(sc, nuovo.aggiunti);
    Object.assign(s, nuovo);
    ultimo = null;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { corsa += 1; R.annulla(); },
    _prova: { stato: s, regia: R, manda, scegliPorta, scegliChi },
  };
}
