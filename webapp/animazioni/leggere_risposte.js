// Lezione interattiva "Leggere le risposte dei clienti (e sapere quando passarle a una persona)" (P3.5), con il kit
// delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). In alto la risposta aperta con i
// 5 tentativi del modello (pallini del colore della corsia votata) e, accanto, la soglia con la misura dell'accordo.
// Sotto, sei corsie (cinque categorie e «A una persona»): le card cadono dallo scivolo nella loro corsia; quelle
// sotto la soglia deviano verso la persona; la regola della disiscrizione sposta la card dei due segnali; in fondo due
// contatori (lavoro umano, errori che arrivano ai clienti) contano. In ombra una persona controlla tutto e nessuna
// azione parte; nel ciclo i risultati tornano a CRM e punteggio. Testi dallo scenario della lezione.

const COMPONENTE = "leggere_risposte";
const PASSI = ["categorie", "soglia", "priorita", "decidi", "ciclo"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26 };

const STILE = `
.lz-${COMPONENTE} .lr-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .lr-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .lr-cursore { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; font-size: 14px; align-items: center; }
.lz-${COMPONENTE} .lr-cursore input { grid-column: 1 / -1; width: 100%; }
.lz-${COMPONENTE} .lr-scelta { display: grid; grid-template-columns: 6.5em 1fr; align-items: center; gap: 6px; margin: 2px 0; font-size: 14px; }
.lz-${COMPONENTE} .lr-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .lr-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-neutro-testo); }
.lz-${COMPONENTE} .lr-righe div.giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .lr-righe div.quasi { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .lr-righe div.sbagliato { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .lr-testo { font-size: 14px; padding: 6px 10px; border-radius: 8px; background: var(--ka-neutro-chiaro); margin: 6px 0; }
`;

const UMANO = "umano";

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function destinazioni(sc) { return [...sc.categorie.map((c) => c.id), UMANO]; }
export function destinazione(sc, id) {
  if (id === UMANO) return sc.umano;
  const c = sc.categorie.find((x) => x.id === id);
  if (!c) throw new Error(`destinazione sconosciuta: ${id}`);
  return c;
}
export function rispostaDi(sc, id) {
  const r = sc.risposte.find((x) => x.id === id);
  if (!r) throw new Error(`risposta sconosciuta: ${id}`);
  return r;
}
/** Conta i 5 tentativi del modello: etichetta piu' votata e quanti tentativi sono d'accordo con lei. */
export function voti(sc, risposta) {
  const conteggi = Object.fromEntries(sc.categorie.map((c) => [c.id, 0]));
  for (const t of risposta.tentativi) {
    if (!(t in conteggi)) throw new Error(`risposta ${risposta.id}: tentativo con categoria sconosciuta «${t}»`);
    conteggi[t] += 1;
  }
  let maggioranza = sc.categorie[0].id;
  for (const c of sc.categorie) if (conteggi[c.id] > conteggi[maggioranza]) maggioranza = c.id;
  const pari = sc.categorie.filter((c) => conteggi[c.id] === conteggi[maggioranza]).length > 1;
  return { conteggi, maggioranza, accordo: conteggi[maggioranza], pari };
}
/** Dove finisce ogni risposta con la soglia, la regola di priorita' e la modalita'; contatori del compromesso. */
export function smista(sc, s) {
  const righe = sc.risposte.map((r) => {
    const v = voti(sc, r);
    let dest, motivo;
    if (s.priorita && r.disiscrizione) { dest = "disiscrizione"; motivo = "regola"; }
    else if (v.accordo >= s.soglia && !v.pari) { dest = v.maggioranza; motivo = "accordo"; }
    else { dest = UMANO; motivo = "dubbio"; }
    const errore = dest !== UMANO && dest !== r.giusta;
    return { id: r.id, dest, motivo, ...v, errore, grave: errore && r.giusta === "disiscrizione" };
  });
  const tot = righe.length;
  const errori = righe.filter((x) => x.errore).length;
  const gravi = righe.filter((x) => x.grave).length;
  const dubbi = righe.filter((x) => x.dest === UMANO).length;
  const ombra = s.modalita === "ombra";
  const umano = ombra ? tot : dubbi;
  const P = sc.parametri;
  const ore = Math.round(((umano / tot) * P.risposte_giorno * P.minuti_revisione / 60) * 10) / 10;
  return { righe, tot, errori, gravi, dubbi, umano, arrivati: ombra ? 0 : errori, scoperti: ombra ? errori : 0, ore, ombra };
}
/** Le risposte del «Decidi tu», nell'ordine dello scenario (ognuna deve avere il suo gioco). */
export function daDecidere(sc) {
  return sc.ordine_decidi.map((id) => { const r = rispostaDi(sc, id); if (!r.gioco) throw new Error(`ordine_decidi: ${id} senza gioco`); return r; });
}
/** Riscontro del «Decidi tu» sulle risposte ambigue. */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = daDecidere(sc).map((r) => {
    const scelta = s.scelte[r.id] || "";
    const esito = !scelta ? "vuoto" : scelta === r.gioco.migliore ? "giusto" : r.gioco.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: r.id, scelta, esito, testo: riempi(T[`ver_${esito}`], { mittente: r.mittente, migliore: destinazione(sc, r.gioco.migliore).nome, spiega: r.gioco.spiega }) };
  });
  const giuste = righe.filter((x) => x.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : giuste === 1 ? riempi(T.ver_punteggio_1, { totali: n }) : riempi(T.ver_punteggio, { giuste, totali: n }) };
}
/** Testo dei contatori (banda e finestra 4), plurali corretti. */
export function testoConta(sc, c) {
  const T = sc.testi;
  if (c.ombra) return c.scoperti === 1 ? riempi(T.conta_ombra_1, { tot: c.tot }) : riempi(T.conta_ombra, { tot: c.tot, e: c.scoperti });
  return riempi(T.conta_umano, { n: c.umano, tot: c.tot, e: c.arrivati });
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    carta: { x: 8, y: 32, w: 392, h: 92 },
    misura: { x: 408, y: 32, w: 184, h: 92 },
    scivolo: { x: 300, y: 134 },
    attesa: { x: 112, y: 145, passo: 66 },
    corsie: { y0: 150, passo: 30, h: 26, x_et: 8, w_et: 130, x0: 144, x1: 592 },
    chip: { w: 60, h: 22, gap: 4 },
    contatori: { y: 336, h: 52, w: 288, gap: 8, x: 8 },
    banda: { x: 8, y: 396, w: 584, h: 40 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export const yCorsia = (i) => F.corsie.y0 + i * F.corsie.passo;
/** Posizione (angolo in alto a sinistra) di ogni card: corsia di destinazione e posto nella fila; null = non visibile. */
export function posizioniCard(sc, s) {
  const dest = destinazioni(sc);
  const numero = (v) => (contesto.lingua === "it" ? String(v).replace(".", ",") : String(v));
  const calc = smista(sc, s);
  const decidi = s.passo === "decidi";
  const visibili = decidi ? daDecidere(sc) : sc.risposte;
  const fila = Object.fromEntries(dest.map((d) => [d, 0]));
  const pos = {};
  let attese = 0;
  for (const r of visibili) {
    const d = decidi ? (s.verificato ? s.scelte[r.id] || null : null) : calc.righe.find((x) => x.id === r.id).dest;
    if (!d) { pos[r.id] = { x: F.attesa.x + attese * F.attesa.passo, y: F.attesa.y - F.chip.h + 4, corsia: null }; attese += 1; continue; }
    const i = dest.indexOf(d);
    const k = fila[d]++;
    pos[r.id] = { x: F.corsie.x0 + k * (F.chip.w + F.chip.gap), y: yCorsia(i) + (F.corsie.h - F.chip.h) / 2, corsia: d };
  }
  return pos;
}
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    corsia: { max: F.corsie.w_et - 8, px: PX.testo },
    sigla: { max: F.chip.w - 8, px: PX.testo },
    testo_carta: { max: F.carta.w - 16, righe: 2, px: PX.testo },
    nome_carta: { max: F.carta.w - 16, px: PX.nome },
    misura: { max: F.misura.w - 16, px: PX.testo },
    contatore: { max: F.contatori.w - 16, px: PX.testo },
    posti: Math.floor((F.corsie.x1 - F.corsie.x0 + F.chip.gap) / (F.chip.w + F.chip.gap)),
  };
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  out.push({ id: "titolo", x: 10, y: 22, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  destinazioni(sc).forEach((d, i) => out.push({ id: `corsia_${d}`, x: F.corsie.x_et + 8, y: yCorsia(i) + 18, anchor: "start", testo: destinazione(sc, d).nome, px: PX.testo, grassetto: true, riquadro: { x0: F.corsie.x_et, x1: F.corsie.x_et + F.corsie.w_et, y0: yCorsia(i), y1: yCorsia(i) + F.corsie.h } }));
  out.push({ id: "soglia", x: F.misura.x + 8, y: F.misura.y + 20, anchor: "start", testo: E.soglia_titolo, px: PX.testo, grassetto: true, riquadro: { x0: F.misura.x, x1: F.misura.x + F.misura.w, y0: F.misura.y, y1: F.misura.y + F.misura.h } });
  const c = F.contatori;
  for (const [k, t, x] of [["umano", E.lavoro_umano, c.x], ["errori", E.errori_arrivati, c.x + c.w + c.gap]]) out.push({ id: `cont_${k}`, x: x + 8, y: c.y + 18, anchor: "start", testo: t, px: PX.testo, riquadro: { x0: x, x1: x + c.w, y0: c.y, y1: c.y + c.h } });
  out.push({ id: "da_decidere", x: F.attesa.x - 8, y: F.attesa.y, anchor: "end", testo: E.da_decidere, px: PX.testo, grassetto: true, solo: "decidi" });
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
  const ruoloDi = (d) => destinazione(sc, d).ruolo;
  const dest = destinazioni(sc);
  const numero = (v) => (contesto.lingua === "it" ? String(v).replace(".", ",") : String(v));

  const s = { passo: "categorie", soglia: 3, priorita: true, modalita: "attiva", scelte: {}, verificato: false, carta_aperta: "r01" };

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const selRisp = h("select", { class: "scelta", "aria-label": E.apri_risposta_cmd, onchange: (e) => apri(e.target.value) }, ...sc.risposte.map((r) => h("option", { value: r.id }, r.mittente)));
  const valSoglia = h("b", {}, "");
  const curSoglia = h("input", { type: "range", min: sc.soglia.min, max: sc.soglia.max, step: sc.soglia.passo, "aria-label": sc.soglia.etichetta, oninput: (e) => cambia({ soglia: Number(e.target.value) }) });
  const inPriorita = interruttore(E.priorita, (v) => cambia({ priorita: v }));
  const segMod = h("div", { class: "segmentato", role: "group", "aria-label": E.modalita }, ...["ombra", "attiva"].map((v) => h("button", { "data-v": v, onclick: () => cambia({ modalita: v }) }, E[v])));
  const gruppi = {
    categorie: h("div", { class: "lr-gruppo" }, h("h4", {}, E.apri_risposta_cmd), selRisp, btn(E.smista_ancora, () => smistaTutto(), true)),
    soglia: h("div", { class: "lr-gruppo" }, h("label", { class: "lr-cursore" }, h("span", {}, sc.soglia.etichetta), valSoglia, curSoglia)),
    priorita: h("div", { class: "lr-gruppo" }, inPriorita.nodo),
    decidi: h("div", { class: "lr-gruppo" }),
    ciclo: h("div", { class: "lr-gruppo" }, h("h4", {}, E.modalita), segMod),
  };
  const tendine = {};
  daDecidere(sc).forEach((r) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { mittente: r.mittente }), onchange: (e) => scegli(r.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...dest.map((d) => h("option", { value: d }, destinazione(sc, d).nome)));
    tendine[r.id] = sel;
    gruppi.decidi.append(h("label", { class: "lr-scelta" }, h("span", {}, r.mittente), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => controlla(), true));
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
  // risposta aperta
  const CA = F.carta;
  V.cartaFondo = s_("rect", { x: CA.x, y: CA.y, width: CA.w, height: CA.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.cartaNome = tx({ x: CA.x + 8, y: CA.y + 20, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, " ");
  V.cartaTesto = s_("g", {});
  V.tentEt = tx({ x: CA.x + 8, y: CA.y + 82, "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, E.tentativi_breve);
  V.tentPunti = s_("g", {});
  V.gCarta = s_("g", {}, V.cartaFondo, V.cartaNome, V.cartaTesto, V.tentEt, V.tentPunti);
  // misura dell'accordo contro la soglia (oppure, nel ciclo, CRM e punteggio)
  const MI = F.misura;
  V.misFondo = s_("rect", { x: MI.x, y: MI.y, width: MI.w, height: MI.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.misTitolo = et("soglia");
  const xScala = (n) => MI.x + 16 + ((MI.w - 32) * (n - 1)) / (sc.tentativi_totali - 1);
  V.scala = s_("g", {}, s_("line", { x1: xScala(1), x2: xScala(sc.tentativi_totali), y1: MI.y + 46, y2: MI.y + 46, stroke: C("linea"), "stroke-width": 3 }),
    ...Array.from({ length: sc.tentativi_totali }, (_, k) => s_("circle", { cx: xScala(k + 1), cy: MI.y + 46, r: 3, fill: C("tenue") })));
  V.zonaOk = s_("rect", { x: xScala(1), y: MI.y + 40, width: 0, height: 12, rx: 4, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 1 });
  V.tacca = s_("path", { d: "M-7,-12 L7,-12 L0,0 Z", fill: C("agente", "testo") });
  V.segnoAccordo = s_("circle", { cx: 0, cy: 0, r: 7, fill: C("ragiona"), stroke: C("carta"), "stroke-width": 2 });
  V.misTesto = tx({ x: MI.x + 8, y: MI.y + 80, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
  V.regola = s_("g", { opacity: 0 });
  V.gMisura = s_("g", {}, V.misFondo, V.misTitolo, V.scala, V.zonaOk, V.tacca, V.segnoAccordo, V.misTesto, V.regola);
  V.gCiclo = s_("g", { opacity: 0 });
  // scivolo
  const SV = F.scivolo;
  V.scivolo = s_("path", { d: `M${SV.x - 26},${CA.y + CA.h + 2} L${SV.x - 8},${SV.y + 6} L${SV.x + 8},${SV.y + 6} L${SV.x + 26},${CA.y + CA.h + 2}`, fill: C("neutro", "chiaro"), stroke: C("linea"), "stroke-width": 1.5 });
  V.etDecidere = et("da_decidere", { fill: C("agente", "testo") });
  // corsie
  V.corsie = {};
  const gCorsie = s_("g", {});
  dest.forEach((d, i) => {
    const ruolo = ruoloDi(d);
    const y = yCorsia(i);
    const fondo = s_("rect", { x: F.corsie.x_et, y, width: F.corsie.x1 - F.corsie.x_et, height: F.corsie.h, rx: 7, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.2 });
    const g = s_("g", {}, fondo, et(`corsia_${d}`, { fill: C(ruolo, "testo") }));
    gCorsie.append(g);
    V.corsie[d] = { g, fondo };
  });
  V.ombra = s_("g", { opacity: 0 });
  // contatori
  const CO = F.contatori;
  const contatore = (k, x) => {
    const numero = tx({ x: x + 8, y: CO.y + 44, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
    const sotto = tx({ x: x + CO.w - 8, y: CO.y + 42, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " ");
    const fondo = s_("rect", { x, y: CO.y, width: CO.w, height: CO.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    return { g: s_("g", {}, fondo, et(`cont_${k}`, { fill: C("tenue") }), numero, sotto), numero, sotto, fondo, valore: 0 };
  };
  V.cUmano = contatore("umano", CO.x);
  V.cErrori = contatore("errori", CO.x + CO.w + CO.gap);
  // banda
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.gCard = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(V.titolo, V.gCarta, V.gMisura, V.gCiclo, V.scivolo, V.etDecidere, gCorsie, V.ombra, V.cUmano.g, V.cErrori.g, V.bandaFondo, V.bandaTesto, V.gCard, V.volanti);
  // card delle risposte
  V.card = {};
  for (const r of sc.risposte) {
    const fondo = s_("rect", { class: "ka-bordo-fuoco", x: 0, y: 0, width: F.chip.w, height: F.chip.h, rx: 6, fill: C("carta"), stroke: C("inchiostro"), "stroke-width": 1.2 });
    const sigla = tx({ x: F.chip.w / 2, y: 16, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro") }, r.sigla);
    const segno = s_("g", { opacity: 0 }, s_("circle", { cx: F.chip.w - 2, cy: 2, r: 8, fill: C("errore", "testo"), stroke: C("carta"), "stroke-width": 1.5 }), tx({ x: F.chip.w - 2, y: 7, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, "!"));
    const g = s_("g", { opacity: 0 }, fondo, sigla, segno);
    R.posiziona(g, { x: SV.x - F.chip.w / 2, y: SV.y - F.chip.h });
    R.cliccabile(g, riempi(T.apri_risposta, { mittente: r.mittente }), () => apri(r.id));
    V.gCard.append(g);
    V.card[r.id] = { g, fondo, segno, pos: null };
  }

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max, { grassetto: true }).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (righe.length === 1 ? 25 : 17), "font-size": L.px, "font-weight": 700, fill: C(ruolo, "testo") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function disegnaCarta(animato) {
    const r = rispostaDi(sc, s.carta_aperta);
    const v = voti(sc, r);
    const calc = smista(sc, s).righe.find((x) => x.id === r.id);
    V.cartaNome.textContent = `${r.mittente} · ${r.azienda}`;
    if (kit.larghezzaStimata(V.cartaNome.textContent, PX.nome, { grassetto: true }) > limiti().nome_carta.max) V.cartaNome.textContent = r.mittente;
    const L = limiti().testo_carta;
    V.cartaTesto.replaceChildren(tx({ x: CA.x + 8, y: CA.y + 40, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(`«${r.testo}»`, L.px, L.max).slice(0, L.righe)));
    V.tentPunti.replaceChildren();
    const x0 = CA.x + 16 + kit.larghezzaStimata(E.tentativi_breve, PX.testo, { grassetto: true });
    r.tentativi.forEach((t, k) => {
      const pt = s_("circle", { cx: x0 + k * 20, cy: CA.y + 77, r: 7, fill: C(ruoloDi(t)), stroke: t === v.maggioranza ? C("inchiostro") : C("carta"), "stroke-width": 2 });
      V.tentPunti.append(pt);
      if (animato) R.anima(pt, [{ opacity: 0, scale: "0.3" }, { opacity: 1, scale: "1" }], { durata: D.media, ritardo: k * D.breve * 0.6, curva: kit.CURVE.rimbalzo });
    });
    // l'esito della votazione in parole: corsia scelta
    const d = destinazione(sc, calc.dest);
    const testo = tx({ x: x0 + 5 * 20 + 6, y: CA.y + 82, "font-size": PX.testo, "font-weight": 800, fill: C(d.ruolo, "testo") }, `→ ${d.nome}`);
    V.tentPunti.append(testo);
    // misura
    V.misTesto.textContent = riempi(E.misura, { accordo: v.accordo, totali: sc.tentativi_totali, soglia: s.soglia });
    const zona = { x: `${xScala(s.soglia) - 6}px`, width: `${xScala(sc.tentativi_totali) - xScala(s.soglia) + 12}px` };
    if (animato) R.trasforma(V.zonaOk, zona); else { V.zonaOk.style.setProperty("x", zona.x); V.zonaOk.style.setProperty("width", zona.width); }
    const pT = { x: xScala(s.soglia), y: MI.y + 38 }, pA = { x: xScala(Math.max(1, v.accordo)), y: MI.y + 46 };
    if (animato) { R.trasforma(V.tacca, { transform: `translate(${pT.x}px, ${pT.y}px)` }, { durata: D.media }); R.trasforma(V.segnoAccordo, { transform: `translate(${pA.x}px, ${pA.y}px)` }, { durata: D.media }); }
    else { R.posiziona(V.tacca, pT); R.posiziona(V.segnoAccordo, pA); }
    V.segnoAccordo.style.setProperty("fill", calc.motivo === "accordo" ? C("ok") : calc.motivo === "regola" ? C("errore") : C("ragiona"));
    // regola fissa: il cartello si accende quando decide lei
    V.regola.replaceChildren();
    if (calc.motivo === "regola") {
      const w = kit.larghezzaStimata(E.sigla_regola, PX.testo, { grassetto: true }) + 14;
      V.regola.append(s_("rect", { x: MI.x + MI.w - 8 - w, y: MI.y + 6, width: w, height: 22, rx: 6, fill: C("errore", "testo") }), tx({ x: MI.x + MI.w - 8 - w / 2, y: MI.y + 22, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.sigla_regola));
      V.regola.setAttribute("opacity", "1");
      if (animato) R.pulsa(V.regola, { scala: 1.12 });
    } else V.regola.setAttribute("opacity", "0");
    for (const [id, c] of Object.entries(V.card)) c.fondo.style.setProperty("stroke-width", id === s.carta_aperta ? "3" : "1.2");
  }
  function statoCard(id, pos, calc) {
    const c = V.card[id];
    const riga = calc.righe.find((x) => x.id === id);
    const decidi = s.passo === "decidi";
    let ruolo = pos.corsia ? ruoloDi(pos.corsia) : "agente";
    let segno = false;
    if (!decidi && riga.errore) { segno = true; }
    if (decidi && s.verificato) { const v = verifica(sc, s).righe.find((x) => x.id === id); ruolo = v.esito === "giusto" ? "ok" : v.esito === "quasi" ? "avviso" : "errore"; }
    c.fondo.style.setProperty("fill", C("carta"));
    c.fondo.style.setProperty("stroke", C(ruolo === "neutro" ? "neutro" : ruolo, "testo"));
    c.segno.setAttribute("opacity", segno ? "1" : "0");
    c.segno.querySelector("circle").setAttribute("fill", s.modalita === "ombra" ? C("avviso", "testo") : C("errore", "testo"));
  }
  /** Posiziona le card (animate: viaggio dallo scivolo o dalla posizione attuale) e aggiorna i contatori. */
  async function disegnaCard(animato, soloCambiate) {
    const pos = posizioniCard(sc, s);
    const calc = smista(sc, s);
    const attese = [];
    let k = 0;
    for (const r of sc.risposte) {
      const c = V.card[r.id];
      const p = pos[r.id];
      if (!p) { c.g.setAttribute("opacity", "0"); c.pos = null; continue; }
      const prima = c.pos;
      const uguale = prima && prima.x === p.x && prima.y === p.y;
      c.g.setAttribute("opacity", "1");
      statoCard(r.id, p, calc);
      if (animato && !(soloCambiate && uguale)) {
        const da = prima ? { x: prima.x, y: prima.y } : { x: SV.x - F.chip.w / 2, y: SV.y - F.chip.h };
        const tr = kit.tracciato([{ cubica: [da, { x: da.x, y: da.y + 30 }, { x: p.x, y: p.y - 40 }, { x: p.x, y: p.y }] }]);
        if (!prima) R.posiziona(c.g, da);
        const ritardo = k * D.breve * (soloCambiate ? 1 : 0.8);
        k += 1;
        attese.push(R.attendi(ritardo).then((ok) => (ok ? R.viaggia(c.g, tr, { durata: D.viaggio * 0.9 }) : false)));
      } else R.posiziona(c.g, p);
      c.pos = p;
    }
    contatori(calc, animato);
    const ok = (await Promise.all(attese)).every(Boolean);
    return ok;
  }
  function contatori(calc, animato) {
    const nU = calc.umano, nE = calc.arrivati;
    if (s.passo === "decidi") { V.cUmano.numero.textContent = "–"; V.cErrori.numero.textContent = "–"; }
    else if (animato) { R.contatore(V.cUmano.numero, V.cUmano.valore, nU, { durata: D.lunga, formatta: (v) => riempi(E.su_tot, { n: v, tot: calc.tot }) }); R.contatore(V.cErrori.numero, V.cErrori.valore, nE, { durata: D.lunga }); }
    else { V.cUmano.numero.textContent = riempi(E.su_tot, { n: nU, tot: calc.tot }); V.cErrori.numero.textContent = String(nE); }
    if (V.cErrori.valore !== nE && animato) R.pulsa(V.cErrori.g, { scala: 1.04 });
    if (V.cUmano.valore !== nU && animato) R.pulsa(V.cUmano.g, { scala: 1.04 });
    V.cUmano.valore = nU; V.cErrori.valore = nE;
    V.cUmano.sotto.textContent = s.passo === "decidi" ? " " : riempi(E.ore_breve, { ore: numero(calc.ore) });
    V.cErrori.sotto.textContent = s.passo === "decidi" ? " " : calc.scoperti ? riempi(E.scoperti, { n: calc.scoperti }) : calc.gravi ? riempi(E.di_cui_gravi, { n: calc.gravi }) : " ";
    V.cErrori.fondo.style.setProperty("stroke", nE ? C("errore") : C("linea"));
    V.cErrori.numero.setAttribute("fill", nE ? C("errore", "testo") : C("ok", "testo"));
    V.cUmano.g.style.setProperty("opacity", s.passo === "decidi" ? String(kit.SCENA.sbiadito) : "1");
    V.cErrori.g.style.setProperty("opacity", s.passo === "decidi" ? String(kit.SCENA.sbiadito) : "1");
  }
  function disegnaOmbra() {
    V.ombra.replaceChildren();
    if (s.modalita !== "ombra" || s.passo === "decidi") { V.ombra.setAttribute("opacity", "0"); return; }
    const y0 = yCorsia(0) - 4, y1 = yCorsia(dest.length - 1) + F.corsie.h + 4;
    const w = kit.larghezzaStimata(E.in_ombra, PX.testo, { grassetto: true }) + 16;
    V.ombra.append(s_("rect", { x: F.corsie.x_et - 4, y: y0, width: F.corsie.x1 - F.corsie.x_et + 8, height: y1 - y0, rx: 10, fill: C("inchiostro"), "fill-opacity": 0.06, stroke: C("ragiona"), "stroke-width": 2, "stroke-dasharray": "7 5" }),
      s_("rect", { x: F.corsie.x1 - w, y: y0 - 22, width: w, height: 20, rx: 6, fill: C("ragiona", "testo") }),
      tx({ x: F.corsie.x1 - w / 2, y: y0 - 7, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.in_ombra));
    V.ombra.setAttribute("opacity", "1");
  }
  function disegnaCiclo(animato) {
    const ciclo = s.passo === "ciclo";
    V.gMisura.setAttribute("opacity", ciclo ? "0" : "1");
    V.gCiclo.replaceChildren();
    V.gCiclo.setAttribute("opacity", ciclo ? "1" : "0");
    if (!ciclo) return;
    const calc = smista(sc, s);
    const i = calc.righe.filter((x) => x.dest === "interessato").length, n = calc.righe.filter((x) => x.dest === "non_interessato").length;
    V.gCiclo.append(s_("rect", { x: MI.x, y: MI.y, width: MI.w, height: MI.h, rx: 12, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 }),
      tx({ x: MI.x + 8, y: MI.y + 22, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, E.ciclo_titolo),
      tx({ x: MI.x + 8, y: MI.y + 48, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, i === 1 ? riempi(E.ciclo_righe_1, { n }) : riempi(E.ciclo_righe, { i, n })),
      tx({ x: MI.x + 8, y: MI.y + 74, "font-size": PX.testo, "font-weight": 700, fill: s.modalita === "ombra" ? C("ragiona", "testo") : C("ok", "testo") }, s.modalita === "ombra" ? E.azione_sospesa : E.attiva));
    if (animato) R.anima(V.gCiclo, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
  }
  /** Nel ciclo i risultati risalgono dalle corsie a CRM e punteggio: un puntino per card. */
  async function risali() {
    const calc = smista(sc, s);
    const voli = calc.righe.filter((x) => ["interessato", "non_interessato"].includes(x.dest)).map((x, k) => {
      const c = V.card[x.id];
      if (!c.pos) return Promise.resolve(true);
      const da = { x: c.pos.x + F.chip.w / 2, y: c.pos.y }, a = { x: MI.x + MI.w / 2, y: MI.y + MI.h };
      const pt = s_("circle", { cx: 0, cy: 0, r: 6, fill: C(ruoloDi(x.dest)), stroke: C("carta"), "stroke-width": 1.5 });
      R.posiziona(pt, da);
      V.volanti.append(pt);
      const tr = kit.tracciato([{ cubica: [da, { x: da.x, y: da.y - 40 }, { x: a.x, y: a.y + 40 }, a] }]);
      return R.attendi(k * D.breve).then((ok) => (ok ? R.viaggia(pt, tr) : false)).then((ok) => { pt.remove(); return ok; });
    });
    const ok = (await Promise.all(voli)).every(Boolean);
    if (ok) await R.pulsa(V.gCiclo, { scala: 1.04 });
  }
  function disegnaDestra() {
    const r = rispostaDi(sc, s.carta_aperta);
    const calc = smista(sc, s);
    const riga = calc.righe.find((x) => x.id === r.id);
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
        figli.push(h("div", { class: "lr-righe" }, ...v.righe.map((x) => h("div", { class: x.esito }, x.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, T.attesa_decidi)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${calc.arrivati ? "avviso" : "ok"}`, "aria-live": "polite" }, h("div", {}, testoConta(sc, calc))));
      figli.push(h("p", { class: "lr-testo" }, riempi(T.ore_giorno, { giorno: sc.parametri.risposte_giorno, ore: numero(calc.ore) })));
      if (calc.gravi && !calc.scoperti) figli.push(h("p", { class: "lr-testo" }, riempi(T.errori_gravi, { n: calc.gravi })));
      if (s.passo === "ciclo") {
        const voci = dest.filter((d) => d !== UMANO).map((d) => `${destinazione(sc, d).nome} ${calc.righe.filter((x) => x.dest === d).length}`).join(", ");
        figli.push(h("h4", {}, E.titolo_ciclo), h("p", { class: "lr-testo" }, s.modalita === "ombra" ? T.ciclo_ombra : riempi(T.ciclo_crm, { voci, attesa: calc.dubbi })));
        figli.push(h("p", { class: "lr-testo" }, riempi(T.ciclo_punteggio, { interessati: calc.righe.filter((x) => x.dest === "interessato").length, non_interessati: calc.righe.filter((x) => x.dest === "non_interessato").length })));
      }
      // la risposta aperta: motivo e azione
      const d = destinazione(sc, riga.dest);
      const motivo = riga.motivo === "regola" ? T.mot_regola : riga.motivo === "accordo" ? riempi(T.mot_accordo, { accordo: riga.accordo, totali: sc.tentativi_totali, categoria: destinazione(sc, riga.maggioranza).nome, soglia: s.soglia }) : riempi(T.mot_dubbio, { accordo: riga.accordo, totali: sc.tentativi_totali, soglia: s.soglia });
      figli.push(h("h4", {}, `${E.titolo_risposta}: ${r.mittente}`), h("p", { class: "lr-testo" }, `«${r.testo}»`), h("p", { class: "lr-testo" }, riempi(T.decisione, { destinazione: d.nome, motivo })));
      figli.push(h("p", { class: "lr-testo" }, `${E.azione} ${s.modalita === "ombra" ? E.azione_sospesa_lunga : d.azione}`));
      if (riga.errore) figli.push(h("p", { class: "lr-testo" }, s.modalita === "ombra" ? riempi(T.errore_scoperto, { giusta: destinazione(sc, r.giusta).nome }) : riga.grave ? riempi(T.errore_grave, { giusta: destinazione(sc, r.giusta).nome }) : riempi(T.errore, { giusta: destinazione(sc, r.giusta).nome })));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    selRisp.value = s.carta_aperta;
    curSoglia.value = String(s.soglia);
    valSoglia.textContent = riempi(T.formato_soglia, { n: s.soglia, totali: sc.tentativi_totali });
    inPriorita.inp.checked = s.priorita;
    segMod.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.modalita)));
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  function bandaPasso() {
    if (s.passo === "decidi") return s.verificato ? [verifica(sc, s).sintesi, verifica(sc, s).giuste === verifica(sc, s).totali ? "ok" : "avviso"] : [T.attesa_decidi, "neutro"];
    const calc = smista(sc, s);
    return [testoConta(sc, calc), calc.arrivati ? "avviso" : "ok"];
  }
  function disegnaFermo() {
    R.annulla();
    V.volanti.replaceChildren();
    V.etDecidere.setAttribute("opacity", s.passo === "decidi" ? "1" : "0");
    V.scivolo.setAttribute("opacity", s.passo === "decidi" ? "0" : "1");
    disegnaCarta(false);
    disegnaCard(false);
    disegnaOmbra();
    disegnaCiclo(false);
    scriviBanda(...bandaPasso());
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ azioni
  async function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    aggiornaComandi();
    disegnaCarta(true);
    disegnaOmbra();
    disegnaCiclo(true);
    disegnaDestra();
    scriviBanda(...bandaPasso());
    if (diff.priorita !== undefined) { s.carta_aperta = sc.risposte.find((r) => r.disiscrizione && voti(sc, r).accordo < sc.tentativi_totali).id; disegnaCarta(true); disegnaDestra(); }
    const ok = await disegnaCard(true, true);
    if (ok && diff.modalita !== undefined && s.passo === "ciclo") await risali();
  }
  function apri(id) {
    rispostaDi(sc, id);
    s.carta_aperta = id;
    aggiornaComandi();
    disegnaCarta(true);
    disegnaDestra();
    const c = V.card[id];
    if (c.pos) R.pulsa(c.g, { scala: 1.15 });
  }
  async function smistaTutto() {
    R.annulla();
    for (const c of Object.values(V.card)) { c.pos = null; c.g.setAttribute("opacity", "0"); }
    V.cUmano.valore = 0; V.cErrori.valore = 0;
    await disegnaCard(true, false);
  }
  function scegli(id, v) {
    const scelte = { ...s.scelte };
    if (v) scelte[id] = v; else delete scelte[id];
    s.scelte = scelte;
    if (s.verificato) { s.verificato = false; disegnaCard(true, true); }
    s.carta_aperta = id;
    aggiornaComandi();
    disegnaCarta(true);
    disegnaDestra();
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    aggiornaComandi();
    disegnaDestra();
    scriviBanda(...bandaPasso());
    await disegnaCard(true, true);
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!(Number.isInteger(nuovo.soglia) && nuovo.soglia >= sc.soglia.min && nuovo.soglia <= sc.soglia.max)) throw new Error(`stato_animazione: soglia ${nuovo.soglia}`);
    if (!["attiva", "ombra"].includes(nuovo.modalita)) throw new Error(`stato_animazione: modalita «${nuovo.modalita}»`);
    rispostaDi(sc, nuovo.carta_aperta);
    for (const [k, v] of Object.entries(nuovo.scelte)) { if (!rispostaDi(sc, k).gioco) throw new Error(`stato_animazione: «${k}» non e' da decidere`); destinazione(sc, v); }
    Object.assign(s, nuovo);
    for (const c of Object.values(V.card)) { c.pos = null; }
    V.cUmano.valore = 0; V.cErrori.valore = 0;
    disegnaFermo();
    // ingresso: le card cadono dallo scivolo nelle loro corsie, i contatori contano
    for (const c of Object.values(V.card)) { c.pos = null; c.g.setAttribute("opacity", "0"); }
    V.cUmano.valore = 0; V.cErrori.valore = 0;
    disegnaCard(true, false);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, cambia, apri, controlla, smistaTutto },
  };
}
