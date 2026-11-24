// Lezione interattiva PO3.3 «Permessi che dipendono dalle caratteristiche (ABAC)» (approfondimento C di O3), scritta con
// il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Il CRM è quello aziendale
// inventato per il corso. Vista «varco» (a schermo «Il posto di controllo»): la richiesta porta tre etichette (chi
// chiede, che cosa tocca, che azione) e arriva al posto di controllo sul server, dove tre regole si provano una alla
// volta: verde rispettata, rossa nega, grigia non provata. Con il controllo «solo nella pagina» il pulsante nascosto
// ferma la pagina, ma la richiesta mandata direttamente dal programma passa. Vista «corridoi» (a schermo «I tre
// utenti»): richiamo del nucleo; l'agente entra con l'utente di una persona, con quello che può tutto o con uno suo;
// il compito usa tre permessi, quelli concessi e mai usati diventano arancioni e un contatore li conta; lo storico
// delle azioni in basso porta il nome dell'utente usato. Testi e dati (permessi, regole, utenti) dallo scenario.

const COMPONENTE = "varco_permessi";
const VISTE = ["varco", "corridoi"];
const GRUPPI = { vista: "tutte", soggetto: "varco", azione: "varco", risorsa: "varco", controllo: "varco", canale: "varco", manda: "varco", ingresso: "corridoi", profilo: "corridoi", esegui: "corridoi" };
const PX = { titolo: 14, nome: 15, testo: 14, numero: 26 };
const RIGHE_REGISTRO = 3;

/** Geometria della scena (unità di viewBox): una sola composizione 640x400, testo >= 13 px da 560 px di larghezza. */
// Righe del nome dell'utente dentro il riquadro dell'agente: a capo fra le parole e dopo un trattino (pura, provata).
export function righeFirma(kit, nome, larghezza = GEO.agente.w - 20) {
  return kit.aCapoPx(nome.replace(/-/g, "- "), PX.testo, larghezza).map((r) => r.replace(/- /g, "-"));
}

export const GEO = {
  vb: { w: 640, h: 400 },
  titolo: { x: 12, y: 22 },
  scheda: { x: 12, y: 32, w: 216, h: 272, intestazione_y: 52 },
  tasca: { x: 20, w: 200, h: 72, y: [62, 142, 222] },
  pulsante: { x: 258, y: 128, etichetta_y: 92 },
  script: { x: 258, y: 272, etichetta_y: 300 },
  varco: { x: 292, w: 16, y: 110, h: 120, etichetta_y: 252 },
  lampade: { x: 380, w: 248, h: 46, y: [36, 88, 140] },
  crm: { x: 440, y: 196, w: 188, h: 56 },
  nota: { x: 384, y: 280, max: 240 },
  registro: { x: 12, y: 312, w: 616, h: 84, righe_y: [352, 370, 388] },
  agente: { x: 12, y: 36, w: 128, h: 268 },
  corsie: { x: 150, w: 320, h: 36, y: [44, 88, 132] },
  crm_corridoi: { x: 484, y: 36, w: 144, h: 140 },
  tessera: { x: 150, y: 184, w: 478, h: 124, intestazione_y: 202, colonne: 2, chip_h: 22, passo: 25, y0: 210 },
};

const STILE = `
.lz-${COMPONENTE} .vp-gruppo { margin: 6px 0 10px; }
.lz-${COMPONENTE} .vp-gruppo.vp-azione { position: sticky; bottom: 0; z-index: 1; background: var(--ka-carta); padding: 6px 0 2px; margin-bottom: 0; }
.lz-${COMPONENTE} .vp-gruppo h4 { margin: 0 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--ka-tenue); }
.lz-${COMPONENTE} .vp-altri { margin-top: 10px; border-top: 1px dashed var(--ka-linea); padding-top: 6px; }
.lz-${COMPONENTE} .vp-altri summary { cursor: pointer; font-size: 14px; color: var(--ka-tenue); font-weight: 600; }
.lz-${COMPONENTE} .vp-altri .vp-gruppo { opacity: .8; }
.lz-${COMPONENTE} .vp-azioni { display: flex; flex-wrap: wrap; gap: 2px 14px; }
.lz-${COMPONENTE} .vp-azioni label { display: flex; gap: 8px; align-items: center; font-family: var(--mono, monospace); font-size: 13px; }
.lz-${COMPONENTE} .vp-azioni input { margin: 0; }
.lz-${COMPONENTE} [data-gruppo="ingresso"] .segmentato.verticale button { padding-block: .25em; } /* finestra 3 compatta: a 1600x900 tutto il profilo sta sopra «Esegui il compito» */
.lz-${COMPONENTE} .vp-azioni-nota { font-size: 13px; color: var(--ka-tenue); margin: 2px 0 0; }
.lz-${COMPONENTE} .vp-bottone { margin-top: 4px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .vp-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .vp-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .vp-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .vp-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .vp-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .vp-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .vp-glossario { margin: 6px 0; padding: 0; list-style: none; display: grid; gap: 4px; font-size: 14px; }
.lz-${COMPONENTE} .vp-glossario b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .vp-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .vp-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .vp-legenda { font-size: 14px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il plurale corretto: con n === 1 usa la variante «<chiave>_1» se esiste. */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
const trova = (lista, id, cosa) => { const x = lista.find((v) => v.id === id); if (!x) throw new Error(`${cosa} sconosciuto: ${id}`); return x; };

/** Azioni concesse a un soggetto della vista «varco» (l'agente usa il profilo della sua identità). */
export function azioniSoggetto(sc, s) {
  const sog = trova(sc.soggetti, s.soggetto, "soggetto");
  return sog.profilo === "proprio" ? [...s.profilo] : [...sog.azioni];
}
/** Azioni concesse all'ingresso attivo della vista «corridoi». */
export function azioniIngresso(sc, s) {
  const ing = trova(sc.ingressi, s.ingresso, "ingresso");
  return ing.azioni ? [...ing.azioni] : [...s.profilo];
}
/**
 * Valutazione della richiesta al varco: esito di ogni regola nell'ordine (ok / no / salta: dopo la prima che nega le
 * altre non si provano), regola decisiva, esito finale (consentita, negata, nascosta, scavalcata) e testo.
 */
export function valuta(sc, s) {
  const sog = trova(sc.soggetti, s.soggetto, "soggetto");
  const zonaRisorsa = sc.risorsa.zona[s.zona_risorsa];
  if (!zonaRisorsa) throw new Error(`zona della risorsa sconosciuta: ${s.zona_risorsa}`);
  const prove = {
    concessa: azioniSoggetto(sc, s).includes(s.azione),
    solo_interno: !(s.solo_interno && !sog.interno),
    zona_esterno: !(sog.zona && sog.zona !== zonaRisorsa),
  };
  let decisiva = null;
  const regole = sc.regole.map((r) => {
    if (!(r.id in prove)) throw new Error(`regola senza prova: ${r.id}`);
    if (decisiva) return { id: r.id, esito: "salta" };
    if (!prove[r.id]) { decisiva = r.id; return { id: r.id, esito: "no" }; }
    return { id: r.id, esito: "ok" };
  });
  const regoleOk = !decisiva;
  let tipo;
  if (s.controllo === "server") tipo = regoleOk ? "consentita" : "negata";
  else if (regoleOk) tipo = "consentita";
  else tipo = s.canale === "interfaccia" ? "nascosta" : "scavalcata";
  const valori = { soggetto: sog.a_nome, azione: s.azione, zona_risorsa: zonaRisorsa, zona_soggetto: sog.zona || "" };
  const T = sc.testi;
  const testo = tipo === "negata" ? riempi(trova(sc.regole, decisiva, "regola").nega, valori) : riempi(T[tipo], valori);
  const classe = tipo === "consentita" ? "ok" : tipo === "nascosta" ? "avviso" : "male";
  const nota = tipo === "negata" ? riempi(T.nota_negata, { n: sc.regole.findIndex((r) => r.id === decisiva) + 1 }) : T[`nota_${tipo}`];
  // la richiesta lascia una riga nello storico solo se arriva al server (dove lo storico sta)
  const audit = tipo === "nascosta" ? null : { a_nome: sog.a_nome, azione: s.azione, esito: T[`breve_${tipo}`] };
  return { regole, decisiva, regoleOk, tipo, classe, testo, nota, breve: T[`breve_${tipo}`], audit, arriva: tipo === "consentita" || tipo === "scavalcata", controllaServer: s.controllo === "server" };
}
/** Il compito dell'agente nella vista «corridoi»: passi eseguiti, primo passo bloccato, azioni usate e mai usate. */
export function eseguiCompito(sc, s) {
  const ing = trova(sc.ingressi, s.ingresso, "ingresso");
  const concesse = azioniIngresso(sc, s);
  const passi = [];
  let bloccato = null;
  for (const p of sc.compito) {
    if (bloccato) break;
    const ok = concesse.includes(p.azione);
    passi.push({ ...p, ok });
    if (!ok) bloccato = p.azione;
  }
  const usate = [...new Set(passi.filter((p) => p.ok).map((p) => p.azione))];
  const maiUsate = concesse.filter((a) => !usate.includes(a));
  const T = sc.testi;
  const nomeIng = ing.nome;
  let testo;
  if (bloccato) testo = riempi(T.compito_bloccato, { azione: bloccato, ingresso: nomeIng });
  else if (!maiUsate.length) testo = T.compito_minimo;
  else testo = riempi(maiUsate.length === 1 ? T.compito_ok_mai_1 : T.compito_ok, { ingresso: nomeIng, usate: usate.length, concesse: concesse.length, mai: maiUsate.length });
  const prestata = ing.id !== "propria";
  const a_nome = riempi(prestata ? T.nome_prestato : T.nome_proprio, { a_nome: ing.a_nome });
  const classe = bloccato ? "male" : maiUsate.length || prestata ? "avviso" : "ok";
  return { passi, bloccato, concesse, usate, maiUsate, testo, firmaTesto: a_nome, a_nome: ing.a_nome, prestata, classe };
}

// ------------------------------------------------------------------ geometria (pura, per il disegno e le prove)

/** Riquadro del gettone di un'azione nella tessera della vista «corridoi». */
export function riquadroAzione(sc, azione) {
  const k = sc.azioni.indexOf(azione);
  if (k < 0) throw new Error(`azione sconosciuta: ${azione}`);
  const t = GEO.tessera;
  const w = (t.w - 16 - 8) / t.colonne;
  return { x: t.x + 8 + (k % t.colonne) * (w + 8), y: t.y0 + Math.floor(k / t.colonne) * t.passo, w, h: t.chip_h };
}
/** Tracciati della richiesta nella vista «varco»: corsia di partenza (interfaccia o diretta) e tratto dopo il varco. */
export function tracciatiVarco(canale) {
  const g = GEO;
  const cv = { x: g.varco.x, y: g.varco.y + g.varco.h / 2 };
  const daY = canale === "diretta" ? g.script.y : g.pulsante.y;
  const icona = canale === "diretta" ? g.script : g.pulsante;
  const partenza = { x: g.scheda.x + g.scheda.w, y: daY };
  const andata = [{ linea: [partenza, { x: icona.x, y: daY }] }, { cubica: [{ x: icona.x, y: daY }, { x: icona.x + 18, y: daY }, { x: cv.x - 16, y: cv.y }, cv] }];
  const uscita = { x: g.varco.x + g.varco.w, y: cv.y };
  const arrivo = { x: g.crm.x, y: g.crm.y + g.crm.h / 2 };
  const dopo = [{ linea: [cv, uscita] }, { cubica: [uscita, { x: uscita.x + 60, y: uscita.y }, { x: arrivo.x - 50, y: arrivo.y }, arrivo] }];
  return { andata, dopo, partenza, icona: { x: icona.x, y: daY } };
}
/** Tracciato di un'azione nella vista «corridoi», lungo la corsia dell'ingresso attivo. */
export function tracciatoCorsia(sc, ingresso) {
  const i = sc.ingressi.findIndex((x) => x.id === ingresso);
  if (i < 0) throw new Error(`ingresso sconosciuto: ${ingresso}`);
  const g = GEO;
  const cy = g.corsie.y[i] + g.corsie.h / 2;
  const a = { x: g.agente.x + g.agente.w, y: g.agente.y + 60 };
  const b = { x: g.corsie.x + 6, y: cy };
  const c = { x: g.corsie.x + g.corsie.w - 6, y: cy };
  const d = { x: g.crm_corridoi.x, y: g.crm_corridoi.y + g.crm_corridoi.h / 2 };
  return [{ cubica: [a, { x: a.x + 6, y: a.y }, { x: b.x - 6, y: b.y }, b] }, { linea: [b, c] }, { cubica: [c, { x: c.x + 6, y: c.y }, { x: d.x - 6, y: d.y }, d] }];
}
/**
 * Etichette della scena con coordinate e px, per il disegno e per le prove dei bordi (in IT e EN): titolo, tasche,
 * lampade, varco, CRM, corsie, gettoni delle azioni, intestazioni.
 */
export function etichetteScena(sc, kit, vista, s) {
  const E = sc.etichette;
  const g = GEO;
  const out = [];
  const box = (x, y, w, h) => ({ x0: x, x1: x + w, y0: y, y1: y + h });
  if (vista === "varco") {
    out.push({ id: "titolo", x: g.titolo.x, y: g.titolo.y, testo: E.titolo_varco, px: PX.titolo, grassetto: true, riquadro: box(0, 0, g.vb.w, 30) });
    const rs = box(g.scheda.x, g.scheda.y, g.scheda.w, g.scheda.h);
    out.push({ id: "richiesta", x: g.scheda.x + 10, y: g.scheda.intestazione_y, testo: E.richiesta, px: PX.nome, grassetto: true, riquadro: rs });
    const sog = trova(sc.soggetti, s.soggetto, "soggetto");
    const tasche = [
      [E.tasca_soggetto, sog.a_nome, sog.riga2],
      [E.tasca_risorsa, sc.risorsa.nome, riempi(E.riga_risorsa, { zona: sc.risorsa.zona[s.zona_risorsa] })],
      [E.tasca_azione, s.azione, E.riga_azione],
    ];
    tasche.forEach(([titolo, r1, r2], i) => {
      const y = g.tasca.y[i];
      const rq = box(g.tasca.x, y, g.tasca.w, g.tasca.h);
      out.push({ id: `tasca_${i}`, x: g.tasca.x + 10, y: y + 20, testo: titolo, px: PX.testo, grassetto: true, riquadro: rq });
      out.push({ id: `tasca_${i}_1`, x: g.tasca.x + 10, y: y + 40, testo: r1, px: PX.testo, grassetto: i !== 2, mono: i === 2, riquadro: rq });
      out.push({ id: `tasca_${i}_2`, x: g.tasca.x + 10, y: y + 60, testo: r2, px: PX.testo, riquadro: rq });
    });
    out.push({ id: "lucchetto", x: g.tasca.x + g.tasca.w - 13, y: g.tasca.y[1] + 40, anchor: "end", testo: E.lucchetto, px: PX.testo, riquadro: box(g.tasca.x + 90, g.tasca.y[1] + 22, g.tasca.w - 90, 26) });
    sc.regole.forEach((r, i) => {
      const rq = box(g.lampade.x, g.lampade.y[i], g.lampade.w, g.lampade.h);
      kit.aCapoPx(r.testo, PX.testo, g.lampade.w - 44).forEach((riga, k) => out.push({ id: `lampada_${i}_${k}`, x: g.lampade.x + 34, y: g.lampade.y[i] + 20 + k * 18, testo: riga, px: PX.testo, riquadro: rq, righe: kit.aCapoPx(r.testo, PX.testo, g.lampade.w - 44).length }));
    });
    for (const k of ["varco", "varco_assente"]) out.push({ id: k, x: g.varco.x + g.varco.w / 2, y: g.varco.etichetta_y, anchor: "middle", testo: E[k], px: PX.testo, grassetto: true, riquadro: box(g.scheda.x + g.scheda.w + 2, 236, g.lampade.x - g.scheda.x - g.scheda.w - 4, 30) });
    out.push({ id: "pulsante", x: g.pulsante.x, y: g.pulsante.etichetta_y, anchor: "middle", testo: E.pulsante, px: PX.testo, riquadro: box(g.scheda.x + g.scheda.w + 1, 74, g.lampade.x - g.scheda.x - g.scheda.w - 2, g.varco.y - 6 - 74) });
    out.push({ id: "script", x: g.script.x, y: g.script.etichetta_y, anchor: "middle", testo: E.script, px: PX.testo, riquadro: box(g.scheda.x + g.scheda.w + 1, g.varco.y + g.varco.h + 30, g.varco.x - g.scheda.x - g.scheda.w + 30, g.registro.y - g.varco.y - g.varco.h - 30) });
    const rc = box(g.crm.x, g.crm.y, g.crm.w, g.crm.h);
    out.push({ id: "crm", x: g.crm.x + 12, y: g.crm.y + 22, testo: E.crm, px: PX.testo, grassetto: true, riquadro: rc });
    out.push({ id: "crm_2", x: g.crm.x + 12, y: g.crm.y + 42, testo: sc.risorsa.nome, px: PX.testo, riquadro: rc });
  } else {
    out.push({ id: "titolo", x: g.titolo.x, y: g.titolo.y, testo: E.titolo_corridoi, px: PX.titolo, grassetto: true, riquadro: box(0, 0, g.vb.w, 30) });
    const ra = box(g.agente.x, g.agente.y, g.agente.w, g.agente.h);
    out.push({ id: "agente", x: g.agente.x + 10, y: g.agente.y + 110, testo: E.agente, px: PX.testo, grassetto: true, riquadro: ra });
    out.push({ id: "agente_2", x: g.agente.x + 10, y: g.agente.y + 128, testo: E.agente_2, px: PX.testo, grassetto: true, riquadro: ra });
    sc.ingressi.forEach((ing, i) => out.push({ id: `corsia_${i}`, x: g.corsie.x + 12, y: g.corsie.y[i] + 23, testo: ing.nome, px: PX.testo, grassetto: true, riquadro: box(g.corsie.x, g.corsie.y[i], g.corsie.w, g.corsie.h) }));
    out.push({ id: "crm_corridoi", x: g.crm_corridoi.x + g.crm_corridoi.w / 2, y: g.crm_corridoi.y + 30, anchor: "middle", testo: E.crm_corridoi, px: PX.nome, grassetto: true, riquadro: box(g.crm_corridoi.x, g.crm_corridoi.y, g.crm_corridoi.w, g.crm_corridoi.h) });
    const rt = box(g.tessera.x, g.tessera.y, g.tessera.w, g.tessera.h);
    out.push({ id: "tessera", x: g.tessera.x + 8, y: g.tessera.intestazione_y, testo: E.azioni_concesse, px: PX.testo, grassetto: true, riquadro: { ...rt, x1: rt.x1 - 110 } });
    out.push({ id: "mai_usate", x: g.tessera.x + g.tessera.w - 8, y: g.tessera.intestazione_y, anchor: "end", testo: riempi(sc.testi.mai_usate, { n: 8 }), px: PX.testo, grassetto: true, riquadro: { ...rt, x0: rt.x1 - 110 } });
    for (const a of sc.azioni) { const c = riquadroAzione(sc, a); out.push({ id: `azione_${a}`, x: c.x + 26, y: c.y + 16, testo: a, px: PX.testo, riquadro: box(c.x, c.y, c.w - 18, c.h) }); }
  }
  out.push({ id: "registro", x: g.registro.x + 10, y: g.registro.y + 20, testo: E.registro, px: PX.testo, grassetto: true, riquadro: box(g.registro.x, g.registro.y, g.registro.w, g.registro.h) });
  return out;
}
/** Riquadro stimato (x0, x1, y0, y1) di un'etichetta. */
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

  const s = { vista: "varco", soggetto: "agente", azione: sc.azioni_varco[0], solo_interno: false, zona_risorsa: "stesso", controllo: "server", canale: "interfaccia", ingresso: "propria", profilo: [], comandi: [], segmento: "" };
  let diario = [];
  let registro = [];
  let contaRighe = 0;
  let ultimo = null;

  // ------------------------------------------------ comandi (finestra 3): solo quelli del passo, gli altri in «Altri comandi»
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const seg = (valori, chiave, etichetta, verticale) => {
    const nodo = h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group", "aria-label": etichetta },
      ...valori.map(([v, testo]) => h("button", { "data-v": v, onclick: () => cambia({ [chiave]: v }) }, testo)));
    return nodo;
  };
  const gruppo = (id, titolo, ...figli) => { gruppi[id] = h("div", { class: ["manda", "esegui"].includes(id) ? "vp-gruppo vp-azione" : "vp-gruppo", "data-gruppo": id }, titolo ? h("h4", {}, titolo) : null, ...figli); return gruppi[id]; };
  gruppo("vista", E.vista, seg(VISTE.map((v) => [v, E[`vista_${v}`]]), "vista", E.vista));
  gruppo("soggetto", E.soggetto, seg(sc.soggetti.map((x) => [x.id, x.nome]), "soggetto", E.soggetto, true));
  gruppo("azione", E.azione, seg(sc.azioni_varco.map((a) => [a, a]), "azione", E.azione, true));
  const inInterno = h("input", { type: "checkbox", "aria-label": E.solo_interno, onchange: (e) => cambia({ solo_interno: e.target.checked }) });
  gruppo("risorsa", E.risorsa, h("label", { class: "interruttore" }, h("span", {}, E.solo_interno), inInterno), seg([["stesso", E.zona_stessa], ["altro", E.zona_altra]], "zona_risorsa", E.risorsa));
  gruppo("controllo", E.controllo, seg([["server", E.controllo_server], ["frontend", E.controllo_frontend]], "controllo", E.controllo));
  gruppo("canale", E.canale, seg([["interfaccia", E.canale_interfaccia], ["diretta", E.canale_diretta]], "canale", E.canale));
  gruppo("manda", null, h("button", { class: "btn btn-primario vp-bottone", onclick: () => manda(true) }, E.manda));
  gruppo("ingresso", E.ingresso, seg(sc.ingressi.map((x) => [x.id, x.nome]), "ingresso", E.ingresso, true));
  const caselle = {};
  const elencoAzioni = h("div", { class: "vp-azioni" }, ...sc.azioni.map((a) => {
    caselle[a] = h("input", { type: "checkbox", "aria-label": a, onchange: (e) => cambiaProfilo(a, e.target.checked) });
    return h("label", {}, caselle[a], h("span", {}, a));
  }));
  const notaProfilo = h("p", { class: "vp-azioni-nota" }, E.profilo_spento);
  gruppo("profilo", E.profilo, elencoAzioni, notaProfilo);
  gruppo("esegui", null, h("button", { class: "btn btn-primario vp-bottone", onclick: () => esegui(true) }, E.esegui));
  const zonaPasso = h("div", {});
  const zonaAltri = h("div", {});
  const altri = h("details", { class: "vp-altri" }, h("summary", {}, E.altri_comandi), zonaAltri);
  comandi.append(h("h3", {}, E.titolo_comandi), zonaPasso, altri);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: g.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const titolo = tx({ x: g.titolo.x, y: g.titolo.y, "font-size": PX.titolo, "font-weight": 800, fill: C("tenue") }, " ");
  cam.append(titolo);

  // --- vista varco
  const gV = s_("g", {});
  cam.append(gV);
  gV.append(s_("rect", { x: g.scheda.x, y: g.scheda.y, width: g.scheda.w, height: g.scheda.h, rx: 14, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 }));
  gV.append(tx({ x: g.scheda.x + 10, y: g.scheda.intestazione_y, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, E.richiesta));
  const ruoliTasche = ["agente", "dato", "azione"];
  const tasche = ruoliTasche.map((r, i) => {
    const y = g.tasca.y[i];
    const gT = s_("g", {});
    const fondo = s_("rect", { x: g.tasca.x, y, width: g.tasca.w, height: g.tasca.h, rx: 10, fill: C(r, "chiaro"), stroke: C(r), "stroke-width": 1.5 });
    const nome = tx({ x: g.tasca.x + 10, y: y + 20, "font-size": PX.testo, "font-weight": 800, fill: C(r, "testo") }, [E.tasca_soggetto, E.tasca_risorsa, E.tasca_azione][i]);
    const r1 = tx({ x: g.tasca.x + 10, y: y + 40, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro"), class: i === 2 ? "ka-mono" : null }, " ");
    const r2 = tx({ x: g.tasca.x + 10, y: y + 60, "font-size": PX.testo, fill: C("tenue") }, " ");
    const valori = s_("g", {}, r1, r2);
    gT.append(fondo, nome, valori);
    gV.append(gT);
    return { g: gT, fondo, valori, r1, r2 };
  });
  const lucchetto = s_("g", { opacity: 0 });
  const testoLucchetto = E.lucchetto;
  const wL = kit.larghezzaStimata(testoLucchetto, PX.testo) + 14;
  lucchetto.append(s_("rect", { x: g.tasca.x + g.tasca.w - 6 - wL, y: g.tasca.y[1] + 25, width: wL, height: 20, rx: 6, fill: C("errore", "testo") }),
    tx({ x: g.tasca.x + g.tasca.w - 13, y: g.tasca.y[1] + 40, "text-anchor": "end", "font-size": PX.testo, "font-weight": 500, fill: C("carta") }, testoLucchetto));
  gV.append(lucchetto);
  // corsie verso il varco: interfaccia (con il pulsante) e chiamata diretta (con lo script)
  const corsia = {};
  for (const canale of ["interfaccia", "diretta"]) {
    const t = tracciatiVarco(canale);
    const tr = kit.tracciato(t.andata);
    corsia[canale] = { tr, path: s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" }) };
    gV.append(corsia[canale].path);
  }
  const trDopo = kit.tracciato(tracciatiVarco("interfaccia").dopo);
  const pathDopo = s_("path", { d: trDopo.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
  gV.append(pathDopo);
  const pulsante = s_("g", {});
  const pulsanteFondo = s_("rect", { x: g.pulsante.x - 14, y: g.pulsante.y - 10, width: 28, height: 20, rx: 6, fill: C("agente"), stroke: C("carta"), "stroke-width": 2 });
  const pulsanteBarra = s_("line", { x1: g.pulsante.x - 16, y1: g.pulsante.y + 12, x2: g.pulsante.x + 16, y2: g.pulsante.y - 12, stroke: C("errore", "testo"), "stroke-width": 3, opacity: 0 });
  pulsante.append(pulsanteFondo, pulsanteBarra, tx({ x: g.pulsante.x, y: g.pulsante.etichetta_y, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, E.pulsante));
  const script = s_("g", {}, s_("rect", { x: g.script.x - 14, y: g.script.y - 10, width: 28, height: 20, rx: 6, fill: C("inchiostro") }),
    s_("path", { d: `M${g.script.x - 6},${g.script.y - 4} l-4,4 l4,4 M${g.script.x + 6},${g.script.y - 4} l4,4 l-4,4`, fill: "none", stroke: C("carta"), "stroke-width": 2 }),
    tx({ x: g.script.x, y: g.script.etichetta_y, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, E.script));
  gV.append(pulsante, script);
  const portaSu = s_("rect", { x: g.varco.x, y: g.varco.y, width: g.varco.w, height: g.varco.h / 2 - 2, rx: 4, fill: C("inchiostro") });
  const portaGiu = s_("rect", { x: g.varco.x, y: g.varco.y + g.varco.h / 2 + 2, width: g.varco.w, height: g.varco.h / 2 - 2, rx: 4, fill: C("inchiostro") });
  const telaio = s_("rect", { x: g.varco.x - 6, y: g.varco.y - 6, width: g.varco.w + 12, height: g.varco.h + 12, rx: 6, fill: "none", stroke: C("tenue"), "stroke-width": 2 });
  const etVarco = tx({ x: g.varco.x + g.varco.w / 2, y: g.varco.etichetta_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, E.varco);
  gV.append(telaio, portaSu, portaGiu, etVarco);
  const lampade = sc.regole.map((r, i) => {
    const y = g.lampade.y[i];
    const gL = s_("g", {});
    const fondo = s_("rect", { x: g.lampade.x, y, width: g.lampade.w, height: g.lampade.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    const luce = s_("circle", { cx: g.lampade.x + 17, cy: y + g.lampade.h / 2, r: 9, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
    const righe = kit.aCapoPx(r.testo, PX.testo, g.lampade.w - 44);
    const t = tx({ x: g.lampade.x + 34, y: y + (righe.length === 1 ? 28 : 20), "font-size": PX.testo, fill: C("inchiostro") }, righe);
    gL.append(fondo, luce, t);
    gV.append(gL);
    return { g: gL, fondo, luce };
  });
  const crm = s_("g", {});
  const crmFondo = s_("rect", { x: g.crm.x, y: g.crm.y, width: g.crm.w, height: g.crm.h, rx: 12, fill: C("carta"), stroke: C("dato"), "stroke-width": 2.5 });
  crm.append(crmFondo, tx({ x: g.crm.x + 12, y: g.crm.y + 22, "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, E.crm),
    tx({ x: g.crm.x + 12, y: g.crm.y + 42, "font-size": PX.testo, fill: C("inchiostro") }, sc.risorsa.nome));
  gV.append(crm);

  // --- vista corridoi
  const gC = s_("g", {});
  cam.append(gC);
  gC.append(s_("rect", { x: g.agente.x, y: g.agente.y, width: g.agente.w, height: g.agente.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 }));
  gC.append(s_("circle", { cx: g.agente.x + g.agente.w / 2, cy: g.agente.y + 60, r: 26, fill: C("agente") }),
    s_("circle", { cx: g.agente.x + g.agente.w / 2 - 9, cy: g.agente.y + 56, r: 4, fill: C("carta") }),
    s_("circle", { cx: g.agente.x + g.agente.w / 2 + 9, cy: g.agente.y + 56, r: 4, fill: C("carta") }),
    tx({ x: g.agente.x + 10, y: g.agente.y + 110, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, E.agente),
    tx({ x: g.agente.x + 10, y: g.agente.y + 128, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, E.agente_2));
  // LOTTO 1: il nome dell'utente usato (es. «agente-qualificazione») e' piu' largo del riquadro dell'agente: va a capo
  // dopo il trattino, cosi' non esce sopra i permessi (difetto visto nelle foto di Chrome, non dalla prova di layout)
  const firmaAgente = s_("g", {});
  gC.append(firmaAgente);
  const corsie = sc.ingressi.map((ing, i) => {
    const gk = s_("g", {});
    const tr = kit.tracciato(tracciatoCorsia(sc, ing.id));
    const binario = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 3 });
    const fondo = s_("rect", { x: g.corsie.x, y: g.corsie.y[i], width: g.corsie.w, height: g.corsie.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const t = tx({ x: g.corsie.x + 12, y: g.corsie.y[i] + 23, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, ing.nome);
    gk.append(binario, fondo, t);
    gC.append(gk);
    return { g: gk, fondo, binario, tr };
  });
  const crmC = s_("rect", { x: g.crm_corridoi.x, y: g.crm_corridoi.y, width: g.crm_corridoi.w, height: g.crm_corridoi.h, rx: 14, fill: C("carta"), stroke: C("dato"), "stroke-width": 2.5 });
  gC.append(crmC, tx({ x: g.crm_corridoi.x + g.crm_corridoi.w / 2, y: g.crm_corridoi.y + 30, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("dato", "testo") }, E.crm_corridoi));
  const cilindro = s_("g", {}, s_("ellipse", { cx: g.crm_corridoi.x + 72, cy: g.crm_corridoi.y + 64, rx: 34, ry: 9, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }),
    s_("path", { d: `M${g.crm_corridoi.x + 38},${g.crm_corridoi.y + 64} v52 a34,9 0 0 0 68,0 v-52`, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }));
  gC.append(cilindro);
  gC.append(s_("rect", { x: g.tessera.x, y: g.tessera.y, width: g.tessera.w, height: g.tessera.h, rx: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 }),
    tx({ x: g.tessera.x + 8, y: g.tessera.intestazione_y, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, E.azioni_concesse));
  const contatoreMai = tx({ x: g.tessera.x + g.tessera.w - 8, y: g.tessera.intestazione_y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("avviso", "testo") }, " ");
  gC.append(contatoreMai);
  const chip = {};
  for (const a of sc.azioni) {
    const c = riquadroAzione(sc, a);
    const gk = s_("g", {});
    const fondo = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 7, fill: C("carta"), stroke: C("neutro"), "stroke-width": 1.5 });
    const segno = s_("circle", { cx: c.x + 12, cy: c.y + c.h / 2, r: 7, fill: C("neutro", "chiaro") });
    const simbolo = s_("text", { x: c.x + 12, y: c.y + c.h / 2 + 4.5, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: C("carta") }, " ");
    const t = tx({ x: c.x + 26, y: c.y + 16, "font-size": PX.testo, fill: C("inchiostro") }, a);
    gk.append(fondo, segno, simbolo, t);
    gC.append(gk);
    chip[a] = { g: gk, fondo, segno, simbolo, t };
  }

  // --- storico delle azioni (in entrambe le viste)
  const gR = s_("g", {});
  cam.append(gR);
  gR.append(s_("rect", { x: g.registro.x, y: g.registro.y, width: g.registro.w, height: g.registro.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }),
    tx({ x: g.registro.x + 10, y: g.registro.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.registro));
  const righeR = s_("g", {});
  gR.append(righeR);

  const gettone = s_("g", { opacity: 0 });
  const gettoneFondo = s_("rect", { x: -13, y: -9, width: 26, height: 18, rx: 5, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
  gettone.append(gettoneFondo, s_("path", { d: "M-8,-4 L0,2 L8,-4", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(gettone, tracciatiVarco("interfaccia").partenza);
  const note = s_("g", {});
  cam.append(gettone, note);

  // ------------------------------------------------ pannello dei risultati (finestra 4)
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato (senza movimento)
  function disegnaTasche() {
    const sog = trova(sc.soggetti, s.soggetto, "soggetto");
    const val = [[sog.a_nome, sog.riga2], [sc.risorsa.nome, riempi(E.riga_risorsa, { zona: sc.risorsa.zona[s.zona_risorsa] })], [s.azione, E.riga_azione]];
    tasche.forEach((t, i) => { t.r1.textContent = val[i][0]; t.r2.textContent = val[i][1]; });
    lucchetto.setAttribute("opacity", s.solo_interno ? "1" : "0");
  }
  function disegnaLampade(stati) {
    lampade.forEach((l, i) => {
      const st = stati ? stati[i] : "attesa";
      const r = st === "ok" ? "ok" : st === "no" ? "errore" : st === "prova" ? "azione" : "neutro";
      l.luce.style.setProperty("fill", st === "attesa" || st === "salta" ? C("neutro", "chiaro") : C(r));
      l.luce.style.setProperty("stroke", C(r));
      l.fondo.style.setProperty("stroke", st === "attesa" || st === "salta" ? C("linea") : C(r));
      l.g.style.setProperty("opacity", st === "salta" ? String(kit.SCENA.sbiadito) : "1");
    });
  }
  function disegnaVarco(aperto) {
    const assente = s.controllo !== "server";
    etVarco.textContent = assente ? E.varco_assente : E.varco;
    telaio.style.setProperty("stroke-dasharray", assente ? "6 5" : "none");
    for (const p of [portaSu, portaGiu]) { p.style.setProperty("fill", C("inchiostro")); p.style.setProperty("opacity", assente ? "0" : "1"); }
    for (const [p, o] of [[portaSu, "center top"], [portaGiu, "center bottom"]]) {
      p.style.setProperty("transform-box", "fill-box");
      p.style.setProperty("transform-origin", o);
      p.style.setProperty("transform", aperto ? "scaleY(0.12)" : "scaleY(1)");
    }
    for (const l of lampade) l.g.style.setProperty("opacity", assente ? String(kit.SCENA.sbiadito) : "1");
  }
  function disegnaCorsie() {
    for (const c of ["interfaccia", "diretta"]) corsia[c].path.style.setProperty("stroke", s.canale === c ? C("azione") : C("linea"));
    pulsante.style.setProperty("opacity", s.canale === "interfaccia" ? "1" : String(kit.SCENA.sbiadito));
    script.style.setProperty("opacity", s.canale === "diretta" ? "1" : String(kit.SCENA.sbiadito));
    pulsanteBarra.setAttribute("opacity", "0");
    pulsanteFondo.style.setProperty("fill", C("agente"));
    crmFondo.style.setProperty("stroke", C("dato"));
    crmFondo.style.setProperty("fill", C("carta"));
  }
  function disegnaIngresso() {
    const i = sc.ingressi.findIndex((x) => x.id === s.ingresso);
    corsie.forEach((c, k) => {
      c.fondo.style.setProperty("stroke", k === i ? C("agente") : C("linea"));
      c.binario.style.setProperty("stroke", k === i ? C("azione") : C("linea"));
      c.g.style.setProperty("opacity", k === i ? "1" : String(kit.SCENA.sbiadito));
    });
    firmaAgente.replaceChildren(tx({ x: g.agente.x + 10, y: g.agente.y + 160, "font-size": PX.testo, fill: C("tenue") }, righeFirma(kit, trova(sc.ingressi, s.ingresso, "ingresso").a_nome)));
    const concesse = azioniIngresso(sc, s);
    for (const a of sc.azioni) disegnaChip(a, concesse.includes(a) ? "concessa" : "no");
    contatoreMai.textContent = " ";
  }
  function disegnaChip(a, stato) {
    const c = chip[a];
    const r = { concessa: "agente", usata: "ok", mai: "avviso", no: "neutro", bloccata: "errore" }[stato];
    c.fondo.style.setProperty("fill", stato === "no" ? C("neutro", "chiaro") : C(r, "chiaro"));
    c.fondo.style.setProperty("stroke", C(r));
    c.fondo.style.setProperty("stroke-dasharray", stato === "no" || stato === "bloccata" ? "4 3" : "none");
    c.segno.style.setProperty("fill", stato === "no" ? C("neutro", "chiaro") : C(r, "testo"));
    c.simbolo.textContent = stato === "usata" ? "✓" : stato === "mai" ? "!" : stato === "bloccata" ? "×" : " ";
    c.t.style.setProperty("fill", stato === "no" ? C("neutro", "testo") : C("inchiostro"));
  }
  function disegnaRegistro() {
    const visibili = registro.slice(-RIGHE_REGISTRO);
    righeR.replaceChildren(...(visibili.length ? visibili.map((r, k) => tx({ x: g.registro.x + 10, y: g.registro.righe_y[k], "font-size": PX.testo, "font-weight": r.ultima ? 700 : 500, fill: C(r.ruolo, "testo") }, r.testo))
      : [tx({ x: g.registro.x + 10, y: g.registro.righe_y[0], "font-size": PX.testo, fill: C("tenue") }, E.registro_vuoto)]));
  }
  async function aggiungiRiga(a_nome, azione, esito, ruolo) {
    contaRighe += 1;
    registro.forEach((r) => { r.ultima = false; });
    registro.push({ testo: riempi(T.riga_audit, { n: contaRighe, a_nome, azione, esito }), ruolo, ultima: true });
    registro = registro.slice(-RIGHE_REGISTRO);
    disegnaRegistro();
    const nuova = righeR.lastChild;
    return R.anima(nuova, [{ opacity: 0, translate: "0px 10px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function disegnaFermo() {
    titolo.textContent = s.vista === "varco" ? E.titolo_varco : E.titolo_corridoi;
    gV.style.setProperty("display", s.vista === "varco" ? "inline" : "none");
    gC.style.setProperty("display", s.vista === "corridoi" ? "inline" : "none");
    gettone.setAttribute("opacity", "0");
    note.replaceChildren();
    disegnaTasche();
    disegnaLampade(null);
    disegnaVarco(false);
    disegnaCorsie();
    disegnaIngresso();
    disegnaRegistro();
    aggiornaComandi();
    disegnaDestra();
  }

  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E.descrizione_scena)));
    if (ultimo && ultimo.extra) figli.push(h("p", {}, ultimo.extra));
    if (s.vista === "corridoi") figli.push(h("p", { class: "vp-legenda" }, E.legenda), h("p", {}, trova(sc.ingressi, s.ingresso, "ingresso").spiega));
    else figli.push(h("p", { class: "vp-legenda" }, E.legenda_regole));
    figli.push(h("h4", {}, E.diario), h("div", { class: "vp-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    const voci = sc.glossario.filter((v) => v.passi.includes(s.segmento));
    if (voci.length) figli.push(h("h4", {}, E.glossario), h("ul", { class: "vp-glossario" }, ...voci.map((v) => h("li", {}, h("b", {}, v.termine), " — ", v[contesto.lingua]))));
    figli.push(h("div", { class: "vp-esercizio" }, E.esercizio), h("div", { class: "vp-regola" }, E.regola), h("p", { class: "vp-legenda" }, E.finzione));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [id, nodo] of Object.entries(gruppi)) {
      const vistaG = GRUPPI[id];
      const pertinente = vistaG === "tutte" || vistaG === s.vista;
      nodo.classList.toggle("nascosto", !pertinente);
      const dove = s.comandi.includes(id) && pertinente ? zonaPasso : zonaAltri;
      if (nodo.parentNode !== dove) dove.append(nodo);
    }
    // i comandi del passo nell'ordine dichiarato dal passo (si riordina solo se serve)
    const ordine = s.comandi.filter((id) => gruppi[id] && gruppi[id].parentNode === zonaPasso).map((id) => gruppi[id]);
    if (ordine.some((n, i) => zonaPasso.children[i] !== n)) for (const n of ordine) zonaPasso.append(n);
    const premi = (id, valore) => gruppi[id].querySelectorAll("button[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === valore)));
    premi("vista", s.vista); premi("soggetto", s.soggetto); premi("azione", s.azione); premi("risorsa", s.zona_risorsa);
    premi("controllo", s.controllo); premi("canale", s.canale); premi("ingresso", s.ingresso);
    inInterno.checked = s.solo_interno;
    const modificabile = s.ingresso === "propria";
    const concesse = azioniIngresso(sc, s);
    for (const [a, c] of Object.entries(caselle)) { c.checked = concesse.includes(a); c.disabled = !modificabile; }
    // le caselle servono solo con l'identità propria: con gli altri ingressi resta la nota (le azioni concesse sono in scena)
    elencoAzioni.classList.toggle("nascosto", !modificabile);
    notaProfilo.classList.toggle("nascosto", modificabile);
  }

  // ------------------------------------------------ animazioni
  const nota = (x, y, testo, ruolo, ancora = "start") => R.nota(note, { x, y, testo, ruolo, max: g.nota.max, ancora, grassetto: true, maxRighe: 2 });
  async function riempiTasche() {
    for (const t of tasche) {
      if (!(await R.anima(t.valori, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    }
    if (s.solo_interno) await R.pulsa(lucchetto, { scala: 1.15 });
    return true;
  }
  async function manda(annota) {
    R.annulla();
    disegnaFermo();
    ultimo = null;
    disegnaDestra();
    const v = valuta(sc, s);
    if (!(await riempiTasche())) return false;
    const c = corsia[s.canale];
    const flusso = R.nastro(c.path, { tratteggio: [10, 6] });
    gettoneFondo.style.setProperty("fill", C("azione"));
    R.posiziona(gettone, c.tr.inizio);
    gettone.setAttribute("opacity", "1");
    if (v.tipo === "nascosta") {
      // il pulsante non c'e': la richiesta si ferma all'icona e sparisce
      const finoIcona = (g.pulsante.x - c.tr.inizio.x) / c.tr.lunghezza;
      if (!(await R.viaggia(gettone, c.tr, { a: finoIcona }))) { flusso.ferma(); return false; }
      flusso.ferma();
      pulsanteBarra.setAttribute("opacity", "1");
      pulsanteFondo.style.setProperty("fill", C("neutro"));
      await R.scuoti(pulsante);
      gettoneFondo.style.setProperty("fill", C("avviso", "testo"));
      nota(g.nota.x, g.nota.y, v.nota, "avviso");
      if (!(await R.anima(gettone, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }))) return false;
      return chiudi(v, annota);
    }
    if (!(await R.viaggia(gettone, c.tr))) { flusso.ferma(); return false; }
    flusso.ferma();
    if (v.controllaServer) {
      // le regole si provano una alla volta: la prima che nega decide
      const stati = sc.regole.map(() => "attesa");
      for (let i = 0; i < v.regole.length; i++) {
        const r = v.regole[i];
        if (r.esito === "salta") { stati[i] = "salta"; continue; }
        stati[i] = "prova"; disegnaLampade(stati);
        if (!(await R.pulsa(lampade[i].luce, { scala: 1.3 }))) return false;
        stati[i] = r.esito; disegnaLampade(stati);
        if (!(await R.attendi(sc.tempi.pausa_regola_ms))) return false;
      }
      disegnaLampade(stati);
      if (!v.regoleOk) {
        const k = sc.regole.findIndex((r) => r.id === v.decisiva);
        for (const p of [portaSu, portaGiu]) p.style.setProperty("fill", C("errore", "testo"));
        R.pulsa(lampade[k].g, { scala: 1.04 });
        gettoneFondo.style.setProperty("fill", C("errore", "testo"));
        nota(g.nota.x, g.nota.y, v.nota, "errore");
        await R.scuoti(gettone);
        if (!(await R.viaggia(gettone, c.tr, { da: 1, a: 0, durata: D.viaggio }))) return false;
        if (v.audit) await aggiungiRiga(v.audit.a_nome, v.audit.azione, v.audit.esito, "errore");
        return chiudi(v, annota);
      }
      await Promise.all([portaSu, portaGiu].map((p) => R.anima(p, [{ transform: "scaleY(1)" }, { transform: "scaleY(0.12)" }], { durata: D.media })));
    }
    pathDopo.style.setProperty("stroke", C("azione"));
    const f2 = R.nastro(pathDopo, { tratteggio: [10, 6] });
    const ok = await R.viaggia(gettone, trDopo);
    f2.ferma();
    if (!ok) return false;
    const ruoloEsito = v.tipo === "consentita" ? "ok" : "errore";
    gettoneFondo.style.setProperty("fill", C(ruoloEsito, "testo"));
    crmFondo.style.setProperty("stroke", C(ruoloEsito));
    crmFondo.style.setProperty("fill", C(ruoloEsito, "chiaro"));
    await R.pulsa(crm, { scala: 1.05 });
    nota(g.nota.x, g.nota.y, v.nota, ruoloEsito);
    if (v.audit) await aggiungiRiga(v.audit.a_nome, v.audit.azione, v.audit.esito, ruoloEsito);
    return chiudi(v, annota);
  }
  function chiudi(v, annota) {
    ultimo = { classe: v.classe, testo: v.testo };
    if (annota) diario = [{ classe: v.classe, testo: `${trova(sc.soggetti, s.soggetto, "soggetto").a_nome} · ${s.azione} → ${v.breve}` }, ...diario].slice(0, 4);
    disegnaDestra();
    return true;
  }
  async function esegui(annota) {
    R.annulla();
    disegnaFermo();
    ultimo = null;
    disegnaDestra();
    const e = eseguiCompito(sc, s);
    const i = sc.ingressi.findIndex((x) => x.id === s.ingresso);
    const trTot = corsie[i].tr;
    const conteggi = {};
    for (const p of e.passi) {
      gettoneFondo.style.setProperty("fill", C("azione"));
      R.posiziona(gettone, trTot.inizio);
      gettone.setAttribute("opacity", "1");
      const flusso = R.nastro(corsie[i].binario, { tratteggio: [10, 6] });
      if (!p.ok) {
        const ok = await R.rimbalza(gettone, trTot, { fino: 0.92, suUrto: () => { gettoneFondo.style.setProperty("fill", C("errore", "testo")); disegnaChip(p.azione, "bloccata"); } });
        flusso.ferma();
        if (!ok) return false;
        R.scuoti(chip[p.azione].g);
        R.nota(note, { x: g.agente.x + 6, y: g.agente.y + 236, testo: T.breve_negata, ruolo: "errore", max: g.agente.w - 12, grassetto: true, maxRighe: 2 });
        await aggiungiRiga(e.a_nome, p.azione, T.breve_negata, "errore");
        break;
      }
      const ok = await R.viaggia(gettone, trTot);
      flusso.ferma();
      if (!ok) return false;
      gettoneFondo.style.setProperty("fill", C("ok", "testo"));
      conteggi[p.azione] = (conteggi[p.azione] || 0) + 1;
      disegnaChip(p.azione, "usata");
      R.pulsa(chip[p.azione].g, { scala: 1.06 });
      if (!(await aggiungiRiga(e.a_nome, `${p.azione} ${p.oggetto}`, T.breve_consentita, e.prestata ? "avviso" : "ok"))) return false;
      gettone.setAttribute("opacity", "0");
    }
    gettone.setAttribute("opacity", "0");
    // le azioni concesse e mai usate diventano arancioni una alla volta, il contatore conta
    let n = 0;
    contatoreMai.textContent = plurale(T, "mai_usate", 0);
    for (const a of e.maiUsate) {
      disegnaChip(a, "mai");
      n += 1;
      contatoreMai.textContent = plurale(T, "mai_usate", n);
      if (!(await R.pulsa(chip[a].g, { scala: 1.08, durata: D.breve * 2 }))) return false;
    }
    if (e.prestata) R.pulsa(firmaAgente, { scala: 1.2 });
    ultimo = { classe: e.classe, testo: e.testo, extra: e.firmaTesto };
    if (annota) diario = [{ classe: e.classe, testo: `${trova(sc.ingressi, s.ingresso, "ingresso").nome} → ${e.bloccato ? T.breve_negata : plurale(T, "mai_usate", e.maiUsate.length)}` }, ...diario].slice(0, 4);
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    disegnaFermo();
  }
  function cambiaProfilo(azione, attiva) {
    if (s.ingresso !== "propria") return;
    const set = new Set(s.profilo);
    if (attiva) set.add(azione); else set.delete(azione);
    s.profilo = sc.azioni.filter((a) => set.has(a));
    R.annulla();
    disegnaFermo();
  }
  function applica(stato, segmentoId) {
    const ammessi = Object.keys(s).filter((k) => k !== "segmento");
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    trova(sc.soggetti, nuovo.soggetto, "soggetto");
    trova(sc.ingressi, nuovo.ingresso, "ingresso");
    if (!sc.azioni.includes(nuovo.azione)) throw new Error(`stato_animazione: azione sconosciuta «${nuovo.azione}»`);
    if (!(nuovo.zona_risorsa in sc.risorsa.zona)) throw new Error(`stato_animazione: zona_risorsa «${nuovo.zona_risorsa}»`);
    if (!["server", "frontend"].includes(nuovo.controllo) || !["interfaccia", "diretta"].includes(nuovo.canale)) throw new Error("stato_animazione: controllo o canale non validi");
    if (!Array.isArray(nuovo.profilo) || nuovo.profilo.some((a) => !sc.azioni.includes(a))) throw new Error("stato_animazione: profilo non valido");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !(c in GRUPPI))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo);
    s.segmento = segmentoId || (lez.segmenti.find((x) => JSON.stringify(x.stato_animazione) === JSON.stringify(stato)) || {}).id || "";
    diario = [];
    registro = [];
    contaRighe = 0;
    ultimo = null;
    disegnaFermo();
    // sequenza d'apertura del passo: la richiesta (o il compito) parte da sola
    if (s.vista === "varco") manda(false); else esegui(false);
  }

  applica(lez.segmenti[0].stato_animazione, lez.segmenti[0].id);
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, valuta: () => valuta(sc, s), compito: () => eseguiCompito(sc, s), manda, esegui, regia: R, registro: () => registro.map((r) => r.testo) },
  };
}
