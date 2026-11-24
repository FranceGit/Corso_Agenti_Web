// Lezione interattiva PO3.1 «Tre piani per una regola» (approfondimento A di O3), scritta con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Il CRM è quello aziendale inventato per il corso.
// Vista «pianta» (a schermo «Documenti»): a sinistra i capitoli del documento di progetto, al centro decisioni scritte,
// tabella dei permessi e schemi, a destra il codice; un cerchio con il punto di domanda si sposta nel posto scelto
// (pulsanti nella finestra 3), che si colora giusto, vicino o lontano rispetto alla domanda; «Mostra il percorso»
// numera i posti 1, 2, 3 con una pausa letta dallo scenario. Vista «moduli» (a schermo «Parti del CRM»): le cinque
// parti, il Cruscotto al centro. Vista «classifica» («Decidi tu»): otto frasi in quattro categorie; le spiegazioni
// escono A COMANDO, una per pressione («Controlla», poi «Mostra la prossima»), mai a tempo. Testi e dati dallo scenario.

const COMPONENTE = "pianta_crm";
const VISTE = ["pianta", "moduli", "classifica"];
const GRUPPI = { vista: "tutte", stanze: "pianta", domanda: "pianta", percorso: "pianta", moduli: "moduli", frasi: "classifica", controlla: "classifica" };
const PX = { titolo: 14, nome: 15, testo: 14, numero: 26 };

/** Geometria (unità di viewBox): una composizione 640x400, testo >= 13 px dalla colonna più stretta misurata (611 px). */
export const GEO = {
  vb: { w: 640, h: 400 },
  titolo: { x: 12, y: 22 },
  edificio: { x: 8, y: 32, w: 624, h: 272 },
  ali: {
    blueprint: { x: 16, w: 220, y0: 60, passo: 46, h: 42 },
    cartelle: { x: 252, w: 200, y: [60, 136, 212], h: 70 },
    codice: { x: 468, w: 156, y: 60, h: 228 },
  },
  intestazione_y: 50,
  corridoio: { y: 296, x_ab: 244, x_bc: 460 },
  ingresso: { x: 320, y: 304 },
  banda: { x: 12, y: 312, w: 616, h: 84 },
  moduli: { cx: 320, cy: 176, rx: 230, ry: 118, w: 184, h: 50, angolo0: -45 }, // quattro parti agli angoli, il Cruscotto al centro
  cassetti: { y: 228, h: 76, w: 146, x0: 16, passo: 154 },
  carte: { y: [50, 102], h: 46, w: 146, x0: 16, passo: 154 },
};

const STILE = `
.lz-${COMPONENTE} .pc-gruppo { margin: 6px 0 10px; }
.lz-${COMPONENTE} .pc-gruppo.pc-azione { position: sticky; bottom: 0; z-index: 1; background: var(--ka-carta); padding: 6px 0 2px; margin-bottom: 0; }
.lz-${COMPONENTE} .pc-gruppo h4 { margin: 0 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--ka-tenue); }
.lz-${COMPONENTE} .pc-altri { margin-top: 10px; border-top: 1px dashed var(--ka-linea); padding-top: 6px; }
.lz-${COMPONENTE} .pc-altri summary { cursor: pointer; font-size: 14px; color: var(--ka-tenue); font-weight: 600; }
.lz-${COMPONENTE} .pc-altri .pc-gruppo { opacity: .8; }
.lz-${COMPONENTE} .pc-bottone { margin-top: 4px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .pc-suggerimento { font-size: 14px; color: var(--ka-tenue); margin: 2px 0; }
.lz-${COMPONENTE} .pc-frase { border: 2px solid var(--ka-linea); border-radius: 12px; padding: 8px; margin: 6px 0; background: var(--ka-carta); font-size: 14px; }
.lz-${COMPONENTE} .pc-frase b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .pc-frase .segmentato { margin-top: 6px; }
.lz-${COMPONENTE} .pc-frase.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .pc-frase.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .pc-frase.sbagliato, .lz-${COMPONENTE} .pc-frase.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .pc-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .pc-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .pc-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .pc-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .pc-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .pc-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .pc-verdetti { display: grid; gap: 5px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .pc-glossario { margin: 6px 0; padding: 0; list-style: none; display: grid; gap: 4px; font-size: 14px; }
.lz-${COMPONENTE} .pc-glossario b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .pc-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .pc-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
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
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
const trova = (lista, id, cosa) => { const x = lista.find((v) => v.id === id); if (!x) throw new Error(`${cosa} sconosciuto: ${id}`); return x; };

/** Esito di un'ipotesi: libera (nessuna domanda), giusta, vicina o lontana, con il testo. */
export function valutaIpotesi(sc, domandaId, stanzaId) {
  const T = sc.testi;
  const stanza = trova(sc.stanze, stanzaId, "stanza");
  if (!domandaId) return { esito: "libera", classe: "neutro", testo: riempi(T.ipotesi_libera, { posto: stanza.nome }), breve: T.breve_libera };
  const d = trova(sc.domande, domandaId, "domanda");
  const esito = stanzaId === d.risposta ? "giusta" : d.vicine.includes(stanzaId) ? "vicina" : "lontana";
  return { esito, classe: { giusta: "ok", vicina: "avviso", lontana: "male" }[esito], testo: riempi(T[`ipotesi_${esito}`], { posto: stanza.nome }), breve: T[`breve_${esito}`] };
}
/** Le tappe del percorso di una domanda, con il testo di ciascuna. */
export function percorso(sc, domandaId) {
  const d = trova(sc.domande, domandaId, "domanda");
  return d.tappe.map((t, i) => {
    const st = trova(sc.stanze, t.stanza, "stanza");
    return { stanza: t.stanza, n: i + 1, testo: riempi(sc.testi.tappa, { n: i + 1, posto: st.nome, nota: t.nota }), breve: riempi(sc.testi.tappa, { n: i + 1, posto: st.breve, nota: t.nota }) };
  });
}
/** Riscontro del «Decidi tu»: verdetto per frase, giuste, sintesi (con il plurale giusto). */
export function verifica(sc, scelte) {
  const T = sc.testi;
  const nome = (id) => trova(sc.categorie, id, "categoria").nome;
  const righe = sc.frasi.map((f, i) => {
    const s = scelte[f.id] || "";
    const esito = !s ? "vuoto" : s === f.migliore ? "giusto" : f.quasi.includes(s) ? "quasi" : "sbagliato";
    return { id: f.id, esito, migliore: f.migliore, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(f.migliore), spiega: f.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const sintesi = giuste === righe.length ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length });
  return { righe, giuste, totali: righe.length, sintesi };
}

/** «Decidi tu»: dopo n comandi dello studente si vedono le prime n spiegazioni (una per comando, mai a tempo). */
export function rivelate(v, n) {
  const righe = v.righe.slice(0, Math.max(0, Math.min(n, v.totali)));
  return { righe, giuste: righe.filter((r) => r.esito === "giusto").length, tutte: n >= v.totali };
}

// ------------------------------------------------------------------ geometria (pura)

/** Riquadro di una stanza della pianta. */
export function riquadroStanza(sc, id) {
  const st = trova(sc.stanze, id, "stanza");
  const A = GEO.ali;
  if (st.ala === "blueprint") { const k = sc.stanze.filter((x) => x.ala === "blueprint").indexOf(st); return { x: A.blueprint.x, y: A.blueprint.y0 + k * A.blueprint.passo, w: A.blueprint.w, h: A.blueprint.h }; }
  if (st.ala === "cartelle") { const k = sc.stanze.filter((x) => x.ala === "cartelle").indexOf(st); return { x: A.cartelle.x, y: A.cartelle.y[k], w: A.cartelle.w, h: A.cartelle.h }; }
  return { x: A.codice.x, y: A.codice.y, w: A.codice.w, h: A.codice.h };
}
/** Porta di una stanza: sul corridoio verticale più vicino. */
export function portaStanza(sc, id) {
  const r = riquadroStanza(sc, id);
  const st = trova(sc.stanze, id, "stanza");
  const c = GEO.corridoio;
  const cy = r.y + r.h / 2;
  if (st.ala === "blueprint") return { porta: { x: r.x + r.w, y: cy }, corridoio: c.x_ab };
  if (st.ala === "cartelle") return { porta: { x: r.x, y: cy }, corridoio: c.x_ab };
  return { porta: { x: r.x, y: cy }, corridoio: c.x_bc };
}
/** Segmenti (kit.tracciato) del cammino del visitatore da un punto (ingresso o porta di una stanza) a una stanza. */
export function cammino(sc, da, aId) {
  const g = GEO;
  const p = portaStanza(sc, aId);
  const r = riquadroStanza(sc, aId);
  const st = trova(sc.stanze, aId, "stanza");
  // il visitatore si ferma accanto alla porta, senza coprire il nome della stanza
  const dentro = st.ala === "blueprint" ? { x: r.x + r.w - 14, y: r.y + r.h / 2 } : { x: r.x + r.w - 18, y: r.y + r.h - 16 };
  const punti = [];
  if (da === "ingresso") punti.push({ x: g.ingresso.x, y: g.ingresso.y }, { x: g.ingresso.x, y: g.corridoio.y });
  else { const q = portaStanza(sc, da); const rq = riquadroStanza(sc, da); const sq = trova(sc.stanze, da, "stanza"); punti.push(sq.ala === "blueprint" ? { x: rq.x + rq.w - 14, y: rq.y + rq.h / 2 } : { x: rq.x + rq.w - 18, y: rq.y + rq.h - 16 }, q.porta, { x: q.corridoio, y: q.porta.y }, { x: q.corridoio, y: g.corridoio.y }); }
  punti.push({ x: p.corridoio, y: g.corridoio.y }, { x: p.corridoio, y: p.porta.y }, p.porta, dentro);
  const segmenti = [];
  for (let i = 1; i < punti.length; i++) if (Math.hypot(punti[i].x - punti[i - 1].x, punti[i].y - punti[i - 1].y) > 0.5) segmenti.push({ linea: [punti[i - 1], punti[i]] });
  return segmenti;
}
/** Centro e area di una parte del CRM: il Cruscotto al centro, le altre sull'ellisse. */
export function riquadroModulo(sc, id) {
  const m = GEO.moduli;
  const altri = sc.moduli.filter((x) => x.id !== "cruscotto");
  let c;
  if (id === "cruscotto") c = { x: m.cx, y: m.cy };
  else {
    const k = altri.findIndex((x) => x.id === id);
    if (k < 0) throw new Error(`modulo sconosciuto: ${id}`);
    const a = (m.angolo0 + (360 * k) / altri.length) * Math.PI / 180;
    c = { x: m.cx + m.rx * Math.cos(a), y: m.cy + m.ry * Math.sin(a) };
  }
  return { cx: c.x, cy: c.y, x: c.x - m.w / 2, y: c.y - m.h / 2, w: m.w, h: m.h };
}
export const riquadroCassetto = (k) => { const c = GEO.cassetti; return { x: c.x0 + k * c.passo, y: c.y, w: c.w, h: c.h }; };
export const riquadroCarta = (i) => { const c = GEO.carte; return { x: c.x0 + (i % 4) * c.passo, y: c.y[Math.floor(i / 4)], w: c.w, h: c.h }; };
/** Etichette fisse delle tre viste (per il disegno e le prove dei bordi in IT e EN). */
export function etichetteScena(sc, kit, vista) {
  const E = sc.etichette;
  const g = GEO;
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  const out = [{ id: "titolo", x: g.titolo.x, y: g.titolo.y, testo: E[`titolo_${vista}`], px: PX.titolo, grassetto: true, riquadro: { x0: 0, x1: g.vb.w, y0: 0, y1: 30 } }];
  if (vista === "pianta") {
    for (const [ala, k] of [["blueprint", "ala_blueprint"], ["cartelle", "ala_cartelle"], ["codice", "ala_codice"]]) out.push({ id: k, x: g.ali[ala].x, y: g.intestazione_y, testo: E[k], px: PX.testo, grassetto: true, riquadro: { x0: g.ali[ala].x, x1: g.ali[ala].x + g.ali[ala].w, y0: 34, y1: 58 } });
    for (const st of sc.stanze) {
      const r = riquadroStanza(sc, st.id);
      const due = !!st.riga2;
      out.push({ id: `stanza_${st.id}`, x: r.x + 10, y: r.y + (due ? r.h / 2 - 2 : r.h / 2 + 5), testo: st.breve, px: PX.testo, grassetto: true, riquadro: box(r) });
      if (due) out.push({ id: `stanza2_${st.id}`, x: r.x + 10, y: r.y + r.h / 2 + 16, testo: st.riga2, px: PX.testo, riquadro: box(r) });
    }
  } else if (vista === "moduli") {
    for (const m of sc.moduli) {
      const r = riquadroModulo(sc, m.id);
      const righe = m.righe_nome || [m.nome];
      righe.forEach((t, k) => out.push({ id: `modulo_${m.id}_${k}`, x: r.cx, y: r.cy + (righe.length === 1 ? -3 : -4 + k * 17), anchor: "middle", testo: t, px: PX.testo, grassetto: true, riquadro: box(r) }));
      if (righe.length === 1) out.push({ id: `modulo_${m.id}_n`, x: r.cx, y: r.cy + 15, anchor: "middle", testo: m.entita.length ? `${m.entita.length} · ${E.possiede}` : E.nessuna_entita, px: PX.testo, riquadro: box(r) });
    }
  } else {
    sc.categorie.forEach((c, k) => { const r = riquadroCassetto(k); out.push({ id: `cassetto_${c.id}`, x: r.x + r.w / 2, y: r.y + 22, anchor: "middle", testo: c.nome, px: PX.testo, grassetto: true, riquadro: box(r) }); });
    sc.frasi.forEach((f, i) => { const r = riquadroCarta(i); out.push({ id: `carta_${i}`, x: r.x + 10, y: r.y + 19, testo: riempi(sc.testi.frase, { n: i + 1 }), px: PX.testo, grassetto: true, riquadro: box(r) }); });
    sc.categorie.forEach((c) => out.push({ id: `scelta_${c.id}`, x: GEO.carte.x0 + 10, y: GEO.carte.y[0] + 38, testo: c.nome, px: PX.testo, riquadro: box(riquadroCarta(0)), alternativa: "scelta" }));
    sc.frasi.forEach((f, i) => out.push({ id: `vuota_${i}`, x: riquadroCarta(i).x + 10, y: riquadroCarta(i).y + 38, testo: E.scelta_vuota, px: PX.testo, riquadro: box(riquadroCarta(i)), alternativa: i === 0 ? "scelta" : null }));
  }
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
  const g = GEO;

  const s = { vista: "pianta", domanda: "", ipotesi: "", percorso: false, modulo_aperto: "cruscotto", scelte: {}, verificato: false, comandi: [], segmento: "" };
  let dove = "ingresso";
  let diario = [];
  let ultimo = null;
  let costruita = false;
  let rivelati = 0; // «Decidi tu»: spiegazioni già mostrate (una per ogni comando dello studente)

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, titolo, ...figli) => { gruppi[id] = h("div", { class: ["percorso", "controlla"].includes(id) ? "pc-gruppo pc-azione" : "pc-gruppo", "data-gruppo": id }, titolo ? h("h4", {}, titolo) : null, ...figli); return gruppi[id]; };
  gruppo("vista", E.vista, h("div", { class: "segmentato", role: "group", "aria-label": E.vista }, ...VISTE.map((v) => h("button", { "data-v": v, onclick: () => cambia({ vista: v }) }, E[`vista_${v}`]))));
  const segStanze = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.stanze },
    ...sc.stanze.map((st) => h("button", { "data-v": st.id, onclick: () => entra(st.id, true) }, st.nome)));
  gruppo("stanze", E.stanze, h("p", { class: "pc-suggerimento" }, E.nota_pianta), segStanze);
  const segDomande = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.domanda },
    h("button", { "data-v": "", onclick: () => cambia({ domanda: "", ipotesi: "", percorso: false }) }, E.nessuna_domanda),
    ...sc.domande.map((d) => h("button", { "data-v": d.id, onclick: () => cambia({ domanda: d.id, ipotesi: "", percorso: false }) }, d.testo)));
  gruppo("domanda", E.domanda, segDomande);
  const btnPercorso = h("button", { class: "btn btn-primario pc-bottone", onclick: () => mostraPercorso(true) }, E.mostra_percorso);
  gruppo("percorso", null, btnPercorso);
  const segModuli = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.moduli },
    ...sc.moduli.map((m) => h("button", { "data-v": m.id, onclick: () => apriModulo(m.id, true) }, m.nome)));
  gruppo("moduli", E.moduli, h("p", { class: "pc-suggerimento" }, E.nota_moduli), segModuli);
  const zonaFrasi = h("div", {});
  const segFrasi = {};
  sc.frasi.forEach((f, i) => {
    const seg = h("div", { class: "segmentato", role: "group", "aria-label": riempi(T.scegli_per, { n: i + 1 }) },
      ...sc.categorie.map((c) => h("button", { "data-v": c.id, onclick: () => scegli(f.id, c.id) }, c.nome)));
    segFrasi[f.id] = seg;
    zonaFrasi.append(h("div", { class: "pc-frase", "data-frase": f.id }, h("b", {}, riempi(T.frase, { n: i + 1 })), " ", f.testo, seg));
  });
  gruppo("frasi", E.frasi, zonaFrasi);
  const btnControlla = h("button", { class: "btn btn-primario pc-bottone", onclick: () => controlla() }, E.controlla);
  gruppo("controlla", null, btnControlla);
  const zonaPasso = h("div", {});
  const zonaAltri = h("div", {});
  comandi.append(h("h3", {}, E.titolo_comandi), zonaPasso, h("details", { class: "pc-altri" }, h("summary", {}, E.altri_comandi), zonaAltri));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: g.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const titolo = tx({ x: g.titolo.x, y: g.titolo.y, "font-size": PX.titolo, "font-weight": 800, fill: C("tenue") }, " ");
  cam.append(titolo);

  // --- pianta
  const gP = s_("g", {});
  cam.append(gP);
  gP.append(s_("rect", { x: g.edificio.x, y: g.edificio.y, width: g.edificio.w, height: g.edificio.h, rx: 6, fill: C("carta"), stroke: C("inchiostro"), "stroke-width": 3 }));
  // corridoi (pavimento tratteggiato) e ingresso
  const corridoi = s_("path", { d: `M${g.ingresso.x},${g.ingresso.y} V${g.corridoio.y} M${g.corridoio.x_ab},${g.corridoio.y} H${g.corridoio.x_bc} M${g.corridoio.x_ab},${g.corridoio.y} V${g.ali.blueprint.y0} M${g.corridoio.x_bc},${g.corridoio.y} V${g.ali.codice.y}`, fill: "none", stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" });
  gP.append(corridoi);
  gP.append(s_("rect", { x: g.ingresso.x - 18, y: g.edificio.y + g.edificio.h - 3, width: 36, height: 6, fill: C("carta") }));
  for (const [ala, k] of [["blueprint", "ala_blueprint"], ["cartelle", "ala_cartelle"], ["codice", "ala_codice"]])
    gP.append(tx({ x: g.ali[ala].x, y: g.intestazione_y, "font-size": PX.testo, "font-weight": 800, fill: C(ala === "blueprint" ? "agente" : ala === "cartelle" ? "ragiona" : "tenue", "testo") }, E[k]));
  const stanze = {};
  const ruoloAla = { blueprint: "agente", cartelle: "ragiona", codice: "neutro" };
  for (const st of sc.stanze) {
    const r = riquadroStanza(sc, st.id);
    const ruolo = ruoloAla[st.ala];
    const gS = s_("g", { "data-stanza": st.id });
    const fondo = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 });
    gS.append(fondo);
    if (st.ala === "codice") for (let y = r.y + 14; y < r.y + r.h; y += 18) gS.append(s_("line", { x1: r.x + 4, y1: y, x2: r.x + 22, y2: y - 12, stroke: C("neutro"), "stroke-width": 1.5 }));
    const due = !!st.riga2;
    gS.append(tx({ x: r.x + 10, y: r.y + (due ? r.h / 2 - 2 : r.h / 2 + 5), "font-size": PX.testo, "font-weight": 800, fill: C(ruolo === "neutro" ? "inchiostro" : ruolo, "testo") }, st.breve));
    if (due) gS.append(tx({ x: r.x + 10, y: r.y + r.h / 2 + 16, "font-size": PX.testo, fill: C("tenue") }, st.riga2));
    R.cliccabile(gS, riempi(T.apri_stanza, { nome: st.nome }), () => entra(st.id, true));
    gP.append(gS);
    stanze[st.id] = { g: gS, fondo, ruolo, r };
  }
  const filo = s_("path", { d: "M0,0", fill: "none", stroke: C("azione"), "stroke-width": 4, "stroke-linecap": "round", "stroke-dasharray": "2 8", opacity: 0 });
  const gBadge = s_("g", {});
  gP.append(filo, gBadge);
  const visitatore = s_("g", {}, s_("circle", { r: 11, fill: C("azione"), stroke: C("carta"), "stroke-width": 2.5 }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: C("carta") }, "?"));
  R.posiziona(visitatore, g.ingresso);
  gP.append(visitatore);

  // --- moduli
  const gM = s_("g", {});
  cam.append(gM);
  gM.append(s_("ellipse", { cx: g.moduli.cx, cy: g.moduli.cy, rx: g.moduli.rx + 8, ry: g.moduli.ry + 30, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "8 6" }));
  const frecce = {};
  for (const m of sc.moduli) for (const da of m.legge) {
    const a = riquadroModulo(sc, da), b = riquadroModulo(sc, m.id);
    const tr = kit.tracciato([{ linea: [{ x: a.cx, y: a.cy }, { x: b.cx, y: b.cy }] }]);
    const p = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 3 });
    gM.append(p);
    frecce[`${da}>${m.id}`] = { p, tr, da, a: m.id };
  }
  const isole = {};
  for (const m of sc.moduli) {
    const r = riquadroModulo(sc, m.id);
    const gI = s_("g", { "data-modulo": m.id });
    const ruolo = m.id === "cruscotto" ? "agente" : "dato";
    const fondo = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 });
    gI.append(fondo);
    const righe = m.righe_nome || [m.nome];
    righe.forEach((t, k) => gI.append(tx({ x: r.cx, y: r.cy + (righe.length === 1 ? -3 : -4 + k * 17), "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, t)));
    if (righe.length === 1) gI.append(tx({ x: r.cx, y: r.cy + 15, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, m.entita.length ? `${m.entita.length} · ${E.possiede}` : E.nessuna_entita));
    R.cliccabile(gI, riempi(T.apri_modulo, { nome: m.nome }), () => apriModulo(m.id, true));
    gM.append(gI);
    isole[m.id] = { g: gI, fondo, ruolo, r };
  }
  const gEntita = s_("g", {});
  gM.append(gEntita);

  // --- classifica
  const gK = s_("g", {});
  cam.append(gK);
  const cassetti = {};
  sc.categorie.forEach((c, k) => {
    const r = riquadroCassetto(k);
    const gC = s_("g", {}, s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("fondo"), stroke: C("ragiona"), "stroke-width": 2 }),
      s_("rect", { x: r.x + r.w / 2 - 18, y: r.y + r.h - 12, width: 36, height: 6, rx: 3, fill: C("ragiona") }),
      tx({ x: r.x + r.w / 2, y: r.y + 22, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("ragiona", "testo") }, c.nome));
    gK.append(gC);
    cassetti[c.id] = { g: gC, r, n: 0 };
  });
  const gCarte = s_("g", {});
  gK.append(gCarte);
  const contatore = tx({ x: g.vb.w - 12, y: g.titolo.y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, " ");
  gK.append(contatore);

  // --- banda delle didascalie e note
  const note = s_("g", {});
  cam.append(note);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function coloraStanze(evid = {}) {
    for (const [id, x] of Object.entries(stanze)) {
      const r = evid[id] || x.ruolo;
      x.fondo.style.setProperty("fill", C(r, "chiaro"));
      x.fondo.style.setProperty("stroke", C(r));
      x.fondo.style.setProperty("stroke-width", evid[id] ? "3.5" : "2");
    }
  }
  let gettoni = [];
  function disegnaCarte() {
    gCarte.replaceChildren();
    for (const c of Object.values(cassetti)) c.n = 0;
    const v = s.verificato ? verifica(sc, s.scelte) : null;
    const visti = v ? Math.min(rivelati, v.totali) : 0;
    gettoni = [];
    sc.frasi.forEach((f, i) => {
      const r = riquadroCarta(i);
      const scelta = s.scelte[f.id];
      const gC = s_("g", { "data-carta": f.id });
      gC.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: C("carta"), stroke: scelta ? C("agente") : C("linea"), "stroke-width": 2 }),
        tx({ x: r.x + 10, y: r.y + 19, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, riempi(T.frase, { n: i + 1 })),
        tx({ x: r.x + 10, y: r.y + 38, "font-size": PX.testo, fill: scelta ? C("agente", "testo") : C("tenue") }, scelta ? trova(sc.categorie, scelta, "categoria").nome : E.scelta_vuota));
      gCarte.append(gC);
      if (i < visti) {
        const riga = v.righe[i];
        const ruolo = { giusto: "ok", quasi: "avviso", sbagliato: "errore", vuoto: "errore" }[riga.esito];
        const segno = riga.esito === "giusto" ? "✓" : riga.esito === "quasi" ? "≈" : "✗";
        gC.dataset.esito = riga.esito;
        gC.querySelector("rect").style.setProperty("stroke", C(ruolo));
        gC.querySelector("rect").style.setProperty("fill", C(ruolo, "chiaro"));
        gC.style.setProperty("opacity", "0.35");
        // un segno «#n ✓/≈/✗» sta nella categoria giusta, colorato secondo la risposta data
        const cas = cassetti[f.migliore];
        const dest = { x: cas.r.x + 10 + cas.n * 64, y: cas.r.y + 36 };
        cas.n += 1;
        const gettone = s_("g", {}, s_("rect", { x: dest.x, y: dest.y, width: 56, height: 26, rx: 13, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }),
          tx({ x: dest.x + 28, y: dest.y + 18, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, `#${i + 1} ${segno}`));
        gettoni.push({ g: gettone, dest, ruolo, cas });
      }
    });
    for (const x of gettoni) gCarte.append(x.g);
  }
  function disegnaFermo() {
    titolo.textContent = E[`titolo_${s.vista}`];
    gP.style.setProperty("display", s.vista === "pianta" ? "inline" : "none");
    gM.style.setProperty("display", s.vista === "moduli" ? "inline" : "none");
    gK.style.setProperty("display", s.vista === "classifica" ? "inline" : "none");
    note.replaceChildren();
    coloraStanze();
    filo.setAttribute("opacity", "0");
    gBadge.replaceChildren();
    R.posiziona(visitatore, g.ingresso);
    dove = "ingresso";
    for (const f of Object.values(frecce)) { f.p.style.setProperty("stroke", C("linea")); f.p.style.setProperty("stroke-width", "3"); }
    for (const x of Object.values(isole)) { x.g.style.setProperty("opacity", "1"); x.fondo.style.setProperty("stroke-width", "2"); }
    gEntita.replaceChildren();
    disegnaCarte();
    const vr = s.verificato && s.vista === "classifica" ? rivelate(verifica(sc, s.scelte), rivelati) : null;
    contatore.textContent = vr ? riempi(E.giuste, { n: vr.giuste, tot: sc.frasi.length }) : " ";
    aggiornaComandi();
    disegnaDestra();
  }
  function disegnaDestra(extra) {
    const figli = [h("h3", {}, E.titolo_destra)];
    figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : s.vista === "pianta" ? (s.domanda ? T.in_attesa : T.nessuna) : s.vista === "moduli" ? E.nota_moduli : plurale(T, "scelte_fatte", Object.keys(s.scelte).length, { tot: sc.frasi.length }))));
    if (ultimo && ultimo.dettagli) figli.push(...ultimo.dettagli.map((t) => h("p", {}, t)));
    if (extra) figli.push(extra);
    if (s.vista === "classifica") figli.push(h("h4", {}, E.titolo_categorie), h("div", { class: "pc-verdetti" }, ...sc.categorie.map((c) => h("div", {}, h("b", {}, c.nome), " — ", c.spiega))));
    figli.push(h("h4", {}, E.diario), h("div", { class: "pc-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    const voci = sc.glossario.filter((v) => v.passi.includes(s.segmento));
    if (voci.length) figli.push(h("h4", {}, E.glossario), h("ul", { class: "pc-glossario" }, ...voci.map((v) => h("li", {}, h("b", {}, v.termine), " — ", v[contesto.lingua]))));
    figli.push(h("div", { class: "pc-esercizio" }, E.esercizio), h("div", { class: "pc-regola" }, E.regola), h("p", { class: "pc-suggerimento" }, E.finzione));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [id, nodo] of Object.entries(gruppi)) {
      const pertinente = GRUPPI[id] === "tutte" || GRUPPI[id] === s.vista;
      nodo.classList.toggle("nascosto", !pertinente);
      const posto = s.comandi.includes(id) && pertinente ? zonaPasso : zonaAltri;
      if (nodo.parentNode !== posto) posto.append(nodo);
    }
    // i comandi del passo nell'ordine dichiarato dal passo (si riordina solo se serve)
    const ordine = s.comandi.filter((id) => gruppi[id] && gruppi[id].parentNode === zonaPasso).map((id) => gruppi[id]);
    if (ordine.some((n, i) => zonaPasso.children[i] !== n)) for (const n of ordine) zonaPasso.append(n);
    gruppi.vista.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.vista)));
    segDomande.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.domanda)));
    segStanze.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.ipotesi)));
    segModuli.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(s.vista === "moduli" && b.dataset.v === s.modulo_aperto)));
    btnPercorso.disabled = !s.domanda;
    const v = s.verificato ? verifica(sc, s.scelte) : null;
    const tutteViste = !!v && rivelati >= v.totali;
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : tutteViste ? E.rivelate_tutte : E.prossima;
    btnControlla.disabled = tutteViste;
    sc.frasi.forEach((f, i) => {
      segFrasi[f.id].querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.scelte[f.id])));
      const carta = zonaFrasi.children[i];
      carta.className = `pc-frase${v && i < rivelati ? ` ${v.righe[i].esito}` : ""}`;
    });
  }
  const annota = (classe, testo) => { diario = [{ classe, testo }, ...diario].slice(0, 4); };
  const notaBanda = (testo, ruolo) => R.nota(note, { x: g.banda.x + 6, y: g.banda.y + 24, testo, ruolo, max: g.banda.w - 28, grassetto: true, maxRighe: 2 });

  // ------------------------------------------------ animazioni
  async function costruisci() {
    // la pianta si costruisce stanza per stanza
    const tutte = Object.values(stanze).map((x) => x.g);
    for (const el of tutte) el.style.setProperty("opacity", "0");
    for (const el of tutte) {
      el.style.setProperty("transform-box", "fill-box");
      el.style.setProperty("transform-origin", "center");
      if (!(await R.anima(el, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) { for (const x of tutte) { x.style.setProperty("opacity", "1"); x.style.setProperty("transform", "none"); } return false; }
    }
    for (const x of tutte) x.style.setProperty("transform", "none"); // a riposo: nessuna scala residua (kit.pulsa vuole solo traslazioni)
    costruita = true;
    return true;
  }
  let ultimoCammino = [];
  async function cammina(aId) {
    ultimoCammino = cammino(sc, dove, aId);
    const tr = kit.tracciato(ultimoCammino);
    const ok = await R.viaggia(visitatore, tr, { durata: Math.min(1800, kit.durataViaggio(tr.lunghezza) * 1.3) });
    if (ok) dove = aId;
    return ok;
  }
  async function entra(id, conDiario) {
    if (s.vista !== "pianta") return false;
    R.annulla();
    note.replaceChildren();
    coloraStanze();
    filo.setAttribute("opacity", "0");
    gBadge.replaceChildren();
    s.ipotesi = id;
    segStanze.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === id)));
    const st = trova(sc.stanze, id, "stanza");
    const v = valutaIpotesi(sc, s.domanda, id);
    if (!(await cammina(id))) return false;
    const ruolo = { giusta: "ok", vicina: "avviso", lontana: "errore", libera: "dato" }[v.esito];
    coloraStanze({ [id]: ruolo });
    await R.pulsa(stanze[id].g, { scala: 1.04 });
    notaBanda(`${st.file} · ${v.breve}`, ruolo === "dato" ? "dato" : ruolo);
    ultimo = { classe: v.classe, testo: v.testo, dettagli: [st.contiene] };
    if (conDiario) annota(v.classe, `${st.nome} → ${v.breve}`);
    disegnaDestra();
    return true;
  }
  async function mostraPercorso(conDiario) {
    if (!s.domanda) return false;
    s.vista = "pianta";
    R.annulla();
    disegnaFermo();
    s.percorso = true;
    const tappe = percorso(sc, s.domanda);
    const d = trova(sc.domande, s.domanda, "domanda");
    const filoSegmenti = [];
    const dett = [];
    for (const t of tappe) {
      if (!(await cammina(t.stanza))) return false;
      // il filo segue i corridoi percorsi (non attraversa le stanze ne' i loro nomi)
      if (t.n > 1) filoSegmenti.push(...ultimoCammino);
      const r = riquadroStanza(sc, t.stanza);
      coloraStanze(Object.fromEntries(tappe.slice(0, t.n).map((x) => [x.stanza, x.n === tappe.length ? "ok" : "azione"])));
      const badge = s_("g", {}, s_("circle", { cx: r.x + r.w - 14, cy: r.y + 14, r: 11, fill: C("azione", "testo") }), tx({ x: r.x + r.w - 14, y: r.y + 19, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: C("carta") }, String(t.n)));
      gBadge.append(badge);
      await R.pulsa(badge, { scala: 1.3 });
      if (filoSegmenti.length) {
        const tr = kit.tracciato(filoSegmenti);
        filo.setAttribute("d", tr.d);
        filo.setAttribute("opacity", "1");
        await R.traccia(filo, tr.lunghezza, { durata: D.media });
        filo.style.setProperty("stroke-dasharray", "2 8");
      }
      note.replaceChildren();
      notaBanda(t.breve, t.n === tappe.length ? "ok" : "azione");
      dett.push(t.testo);
      if (!(await R.attendi(sc.tempi.pausa_tappa_ms))) return false;
    }
    ultimo = { classe: "ok", testo: riempi(T.dove, { dove: d.dove }), dettagli: dett };
    if (conDiario) annota("ok", `${E.mostra_percorso} → ${tappe.length}`);
    disegnaDestra();
    return true;
  }
  async function apriModulo(id, conDiario) {
    if (s.vista !== "moduli") return false;
    R.annulla();
    s.modulo_aperto = id;
    segModuli.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === id)));
    const m = trova(sc.moduli, id, "modulo");
    for (const f of Object.values(frecce)) { f.p.style.setProperty("stroke", C("linea")); f.p.style.setProperty("stroke-width", "3"); }
    const coinvolti = new Set([id, ...m.legge, ...sc.moduli.filter((x) => x.legge.includes(id)).map((x) => x.id)]);
    for (const [k, x] of Object.entries(isole)) { x.g.style.setProperty("opacity", coinvolti.has(k) ? "1" : String(kit.SCENA.sbiadito)); x.fondo.style.setProperty("stroke-width", k === id ? "4" : "2"); }
    gEntita.replaceChildren();
    note.replaceChildren();
    await R.pulsa(isole[id].g, { scala: 1.06 });
    // le entità escono dall'isola e si posano nella banda in basso
    const r = riquadroModulo(sc, id);
    let x = g.banda.x + 8;
    const yE = g.banda.y + 52;
    const lab = tx({ x: g.banda.x + 8, y: g.banda.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, m.entita.length ? `${m.nome} · ${E.possiede}:` : riempi(T.modulo_vuoto, { nome: m.nome }));
    gEntita.append(lab);
    for (const en of m.entita) {
      const w = kit.larghezzaStimata(en, PX.testo, { grassetto: true }) + 18;
      const chip = s_("g", {}, s_("rect", { x, y: yE - 17, width: w, height: 24, rx: 12, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 1.5 }), tx({ x: x + 9, y: yE, "font-size": PX.testo, "font-weight": 700, fill: C("dato", "testo") }, en));
      gEntita.append(chip);
      const dx = r.cx - (x + w / 2), dy = r.cy - yE;
      if (!(await R.anima(chip, [{ opacity: 0, translate: `${dx}px ${dy}px` }, { opacity: 1, translate: "0px 0px" }], { durata: D.lunga, curva: kit.CURVE.muove }))) return false;
      x += w + 8;
    }
    // le letture: pacchetti che corrono dal modulo letto verso chi legge
    const letture = Object.values(frecce).filter((f) => f.a === id || f.da === id);
    for (const f of letture) { f.p.style.setProperty("stroke", C("azione")); f.p.style.setProperty("stroke-width", "4"); }
    const pacchetti = letture.map((f) => {
      const p = s_("circle", { r: 6, fill: C("azione", "testo"), stroke: C("carta"), "stroke-width": 2 });
      R.posiziona(p, f.tr.inizio);
      gM.append(p);
      return { p, f };
    });
    await Promise.all(pacchetti.map(({ p, f }) => R.viaggia(p, f.tr, { durata: D.viaggio * 1.2 })));
    for (const { p } of pacchetti) p.remove();
    const legge = m.legge.length ? riempi(T.modulo_legge, { parti: m.legge.map((k) => trova(sc.moduli, k, "modulo").nome).join(", ") }) : "";
    const testo = `${m.entita.length ? riempi(T.modulo_aperto, { nome: m.nome, entita: m.entita.join(", ") }) : riempi(T.modulo_vuoto, { nome: m.nome })} ${legge}`.trim();
    ultimo = { classe: "neutro", testo, dettagli: [m.nota] };
    if (conDiario) annota("ok", m.nome);
    disegnaDestra();
    return true;
  }
  /**
   * «Decidi tu»: ogni comando dello studente («Controlla», poi «Mostra la prossima») mostra UNA spiegazione in più;
   * dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo: lo studente legge e poi preme.
   * tutte = true (apertura di un passo già verificato): tutte le spiegazioni, senza animazione.
   */
  async function controlla(tutte) {
    R.annulla();
    const v = verifica(sc, s.scelte);
    if (!s.verificato || s.vista !== "classifica") { s.vista = "classifica"; s.verificato = true; rivelati = 0; }
    if (tutte === true) rivelati = v.totali;
    const nuovo = tutte !== true && rivelati < v.totali;
    if (nuovo) rivelati += 1;
    const vr = rivelate(v, rivelati);
    const fine = vr.tutte;
    ultimo = { classe: fine ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro", testo: fine ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }), dettagli: vr.righe.map((x) => x.testo) };
    disegnaFermo();
    if (nuovo) {
      const i = rivelati - 1;
      const x = gettoni[i];
      const r = riquadroCarta(i);
      note.replaceChildren();
      notaBanda(sc.frasi[i].testo, x.ruolo);
      if (!(await R.anima(x.g, [{ translate: `${r.x + 40 - x.dest.x}px ${r.y + 10 - x.dest.y}px`, opacity: 0.4 }, { translate: "0px 0px", opacity: 1 }], { durata: D.lunga, curva: kit.CURVE.muove }))) return false;
      if (v.righe[i].esito !== "giusto") await R.scuoti(x.cas.g, { ampiezza: 3 });
    }
    if (fine) {
      note.replaceChildren();
      notaBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
      if (nuovo) { annota(ultimo.classe, v.sintesi); disegnaDestra(); }
    }
    return true;
  }

  // ------------------------------------------------ comandi -> stato
  function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    ultimo = null;
    disegnaFermo();
  }
  function scegli(id, cat) {
    s.scelte = { ...s.scelte, [id]: cat };
    s.verificato = false;
    rivelati = 0;
    ultimo = null;
    R.annulla();
    disegnaFermo();
  }
  function applica(stato, segmentoId) {
    const ammessi = Object.keys(s).filter((k) => k !== "segmento");
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (nuovo.domanda) trova(sc.domande, nuovo.domanda, "domanda");
    if (nuovo.ipotesi) trova(sc.stanze, nuovo.ipotesi, "stanza");
    trova(sc.moduli, nuovo.modulo_aperto, "modulo");
    for (const [f, c] of Object.entries(nuovo.scelte)) { trova(sc.frasi, f, "frase"); trova(sc.categorie, c, "categoria"); }
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !(c in GRUPPI))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.frasi.length : 0;
    s.segmento = segmentoId || (lez.segmenti.find((x) => JSON.stringify(x.stato_animazione) === JSON.stringify(stato)) || {}).id || "";
    diario = [];
    ultimo = null;
    disegnaFermo();
    // apertura del passo: la pianta si costruisce (la prima volta), poi il percorso o il modulo partono da soli
    (async () => {
      if (s.vista === "pianta") {
        if (!costruita && !(await costruisci())) return;
        if (s.percorso && s.domanda) await mostraPercorso(false);
        else if (s.ipotesi) await entra(s.ipotesi, false);
      } else if (s.vista === "moduli") await apriModulo(s.modulo_aperto, false);
      else if (s.verificato) await controlla(true);
    })();
  }

  applica(lez.segmenti[0].stato_animazione, lez.segmenti[0].id);
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, entra, mostraPercorso, apriModulo, controlla, scegli, rivelati: () => rivelati, verifica: () => verifica(sc, s.scelte) },
  };
}
