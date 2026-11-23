// Lezione interattiva "Dal groviglio alla presa standard" (P4.3), con il kit delle animazioni (contesto.kit, carta di
// stile docs/CARTA_STILE_ANIMAZIONI.md). Tre viste dello stesso esempio (le app AI e i sistemi di un'azienda):
//  - la rete: senza standard ogni coppia app-sistema ha il suo cavo (N×M collegamenti); con lo standard i cavi si
//    ritirano, ogni app monta un client, ogni sistema un server e tutti si attaccano a MCP (N+M collegamenti). In alto
//    un contatore doppio, sempre visibile, mette i due conti affiancati; aggiungendo app o sistemi la differenza cresce;
//  - il collegamento: un host con il suo client e il server del CRM; sei passi, con le buste che viaggiano;
//  - il catalogo di un server: strumenti, risorse e prompt, le barre della diffusione (dato datato) e le etichette
//    che, da un server non fidato, restano solo dichiarazioni.
// «Decidi tu»: sei frasi da assegnare a host, client o server. Livello introduttivo, coerente con le lezioni O4
// dell'Officina (nessun flusso superato: niente linea aperta né sessione). Testi e numeri dallo scenario.

const COMPONENTE = "presa_standard";
const PASSI = ["groviglio", "standard", "ruoli", "catalogo", "fiducia", "decidi"];
const VISTA = { groviglio: "rete", standard: "rete", ruoli: "collegamento", catalogo: "catalogo", fiducia: "catalogo", decidi: "decidi" };
const RUOLI = ["host", "client", "server"];
const CASSETTI = ["strumenti", "risorse", "prompt"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28, mono: 14 };
const TINTE_APP = ["identita_1", "identita_2", "identita_3", "agente", "azione"];
const RUOLO_PEZZO = { host: "agente", client: "identita_1", server: "identita_3" };

const STILE = `
.lz-${COMPONENTE} .ps-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .ps-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .ps-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .ps-lista { margin: 4px 0 8px 18px; padding: 0; font-size: 14px; }
.lz-${COMPONENTE} .ps-nota { font-size: 13px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .ps-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 5px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .ps-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ps-caso.sbagliato, .lz-${COMPONENTE} .ps-caso.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Collegamenti da costruire: N×M su misura senza standard, N+M (una presa per ognuno) con lo standard. */
export function conto(s) {
  return s.standard ? { pezzi: s.app + s.sistemi, tipo: "con" } : { pezzi: s.app * s.sistemi, tipo: "senza" };
}
/** I due conti affiancati, sempre insieme: senza MCP, con MCP e quanti collegamenti si risparmiano. */
export function contoDoppio(s) {
  const senza = s.app * s.sistemi, con = s.app + s.sistemi;
  return { senza, con, differenza: senza - con };
}
const plurale = (n, uno, tanti) => (n === 1 ? uno : tanti);
/** Formula di un lato del contatore: «3 app × 4 sistemi» oppure «3 app + 4 sistemi». */
export function testoFormula(sc, s, lato) {
  if (lato !== "senza" && lato !== "con") throw new Error(`lato del contatore sconosciuto: ${lato}`);
  const E = sc.etichette;
  return riempi(sc.testi[`formula_${lato}`], { n: s.app, m: s.sistemi, app: plurale(s.app, E.unita_app_1, E.unita_app), sistemi: plurale(s.sistemi, E.unita_sistemi_1, E.unita_sistemi) });
}
/** Riga completa di un lato per la finestra 4: «Senza MCP: 3 app × 4 sistemi = 12 collegamenti». */
export function testoConto(sc, s, lato) {
  const d = contoDoppio(s);
  const n = d[lato];
  return riempi(sc.testi.riga_conto, { lato: sc.etichette[`${lato}_mcp`], formula: testoFormula(sc, s, lato), pezzi: n, unita: plurale(n, sc.etichette.collegamento, sc.etichette.collegamenti) });
}
export function testoDifferenza(sc, s) {
  const d = contoDoppio(s).differenza;
  return riempi(d === 1 ? sc.testi.differenza_1 : sc.testi.differenza, { d });
}
/** Quanto costa un pezzo in più (un sistema o un'app), senza e con lo standard. */
export function costoSistema(s) { return { senza: s.app, con: 1 }; }
export function costoApp(s) { return { senza: s.sistemi, con: 1 }; }
const SOGLIE_TAPPE = ["luce_server", "linea_client_server", "elenco_pieno", "linea_server_crm"];
/** Tappe del collegamento da cui si accendono i pezzi della scena (scenario.soglie_tappe), errore chiaro se mancano. */
export function soglieTappe(sc) {
  const S = sc.soglie_tappe;
  if (!S || typeof S !== "object") throw new Error("scenario.soglie_tappe mancante");
  for (const k of SOGLIE_TAPPE) if (!Number.isInteger(S[k]) || S[k] < 1 || S[k] > sc.passi.length) throw new Error(`scenario.soglie_tappe.${k} mancante o fuori dai ${sc.passi.length} passi: ${S[k]}`);
  return S;
}
export function serverConCatalogo(sc) { return sc.sistemi.filter((x) => x.catalogo); }
/** Il catalogo di un server: per cassetto le voci, con l'etichetta e se è solo dichiarata (server non fidato). */
export function catalogo(sc, s) {
  const sis = sc.sistemi.find((x) => x.id === s.server_aperto);
  if (!sis || !sis.catalogo) throw new Error(`server senza catalogo: ${s.server_aperto}`);
  return CASSETTI.map((k) => ({ id: k, pct: sc.diffusione[k], voci: sis.catalogo[k].map((v) => ({ nome: v.nome, etichetta: v.etichetta, dichiarata: !!(v.etichetta && s.non_fidato) })) }));
}
export function verifica(sc, s) {
  const T = sc.testi, E = sc.etichette;
  const righe = sc.decidi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.chi ? "giusto" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, chi: E[`chi_${c.chi}`], spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    doppio: { x: [100, 304], y: 4, w: 196, h: 80, numero_dx: 10, unita_dx: 52 },
    app: { x: 16, y: 92, w: 160, h: 38, passo: 48 },
    sistema: { x: 424, y: 92, w: 160, h: 36, passo: 44 },
    client: { w: 56, h: 22, dx: 4 },
    server: { w: 52, h: 22, dx: 4 },
    rotaia: { x: 300, y1: 92, y2: 352 },
    host: { x: 16, y: 44, w: 260, h: 300 },
    clientC: { x: 196, y: 110, w: 72, h: 30 },
    serverC: { x: 360, y: 96, w: 128, h: 60 },
    crmC: { x: 508, y: 96, w: 76, h: 60 },
    elenco: { x: 28, y: 196, w: 236, h: 136 },
    colonne: { x: [16, 208, 400], y: 40, w: 184, h: 244 },
    diffusione: { y: 302, barra_y: 336, barra_h: 14 },
    pezzi: { x: [16, 208, 400], y: 264, w: 184, h: 116 },
    gettoni: { r: 12, passo: 30, attesa_y: 238, attesa_x: 40, riga_y: 352 },
    banda: { x: 8, y: 388, w: 584, h: 44 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo }, nome: { max: F.app.w - 20, righe: 2, px: PX.testo } };
}
export const boxApp = (i) => ({ x: F.app.x, y: F.app.y + i * F.app.passo, w: F.app.w, h: F.app.h });
export const boxSistema = (j) => ({ x: F.sistema.x, y: F.sistema.y + j * F.sistema.passo, w: F.sistema.w, h: F.sistema.h });
export const boxClient = (i) => { const a = boxApp(i); return { x: a.x + a.w + F.client.dx, y: a.y + (a.h - F.client.h) / 2, w: F.client.w, h: F.client.h }; };
export const boxServer = (j) => { const b = boxSistema(j); return { x: b.x - F.server.dx - F.server.w, y: b.y + (b.h - F.server.h) / 2, w: F.server.w, h: F.server.h }; };
/** Cavo su misura fra l'app i e il sistema j. */
export function tracciatoCavo(i, j) {
  const a = boxApp(i), b = boxSistema(j);
  const p = { x: a.x + a.w, y: a.y + a.h / 2 }, q = { x: b.x, y: b.y + b.h / 2 };
  return [{ cubica: [p, { x: p.x + 110, y: p.y }, { x: q.x - 110, y: q.y }, q] }];
}
export function tracciatoPresa(lato, k) {
  if (lato === "app") { const c = boxClient(k); return [{ linea: [{ x: c.x + c.w, y: c.y + c.h / 2 }, { x: F.rotaia.x, y: c.y + c.h / 2 }] }]; }
  const sv = boxServer(k);
  return [{ linea: [{ x: F.rotaia.x, y: sv.y + sv.h / 2 }, { x: sv.x, y: sv.y + sv.h / 2 }] }];
}
const yLinea = F.clientC.y + F.clientC.h / 2;
export function tracciatoLinea(tratto) {
  if (tratto === "client_server") return [{ linea: [{ x: F.clientC.x + F.clientC.w, y: yLinea }, { x: F.serverC.x, y: yLinea }] }];
  return [{ linea: [{ x: F.serverC.x + F.serverC.w, y: yLinea }, { x: F.crmC.x, y: yLinea }] }];
}
export function postoGettone(sc, s, id) {
  const G = F.gettoni;
  const i = sc.decidi.findIndex((c) => c.id === id);
  if (i < 0) throw new Error(`frase sconosciuta: ${id}`);
  const r = s.scelte[id];
  if (!r) return { x: G.attesa_x + i * G.passo, y: G.attesa_y };
  const j = RUOLI.indexOf(r);
  if (j < 0) throw new Error(`pezzo sconosciuto: ${r}`);
  const nel = sc.decidi.filter((c) => s.scelte[c.id] === r);
  const k = nel.findIndex((c) => c.id === id);
  return { x: F.pezzi.x[j] + F.pezzi.w / 2 - ((nel.length - 1) * G.passo) / 2 + k * G.passo, y: G.riga_y };
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  // rete
  out.push({ id: "app_ai", vista: "rete", x: 16, y: 26, anchor: "start", testo: E.app_ai, px: PX.titolo, grassetto: true });
  out.push({ id: "sistemi", vista: "rete", x: 584, y: 26, anchor: "end", testo: E.sistemi, px: PX.titolo, grassetto: true });
  // contatore doppio: titolo, «in uso» sul lato attivo, unità accanto al numero, formula sotto
  ["senza", "con"].forEach((lato, k) => {
    const b = { x: F.doppio.x[k], y: F.doppio.y, w: F.doppio.w, h: F.doppio.h };
    const r = box(b);
    out.push({ id: `doppio_${lato}`, vista: "rete", x: b.x + 10, y: b.y + 20, anchor: "start", testo: E[`${lato}_mcp`], px: PX.titolo, grassetto: true, riquadro: r });
    out.push({ id: `in_uso_${lato}`, vista: "rete", x: b.x + b.w - 10, y: b.y + 20, anchor: "end", testo: E.in_uso, px: PX.testo, grassetto: true, riquadro: r });
    for (const n of [1, 2]) out.push({ id: `unita_${lato}_${n}`, vista: "rete", alt: `unita_${lato}`, gruppo: String(n), x: b.x + F.doppio.unita_dx, y: b.y + 50, anchor: "start", testo: n === 1 ? E.collegamento : E.collegamenti, px: PX.testo, riquadro: r });
  });
  sc.app.forEach((a, i) => kit.aCapoPx(a.nome, PX.testo, limiti().nome.max, { grassetto: true }).forEach((r, k, tutte) => {
    const b = boxApp(i);
    out.push({ id: `app_${a.id}_${k}`, vista: "rete", x: b.x + 10, y: b.y + (tutte.length === 1 ? 24 : 16 + k * 16), anchor: "start", testo: r, px: PX.testo, grassetto: true, riquadro: box(b) });
  }));
  sc.sistemi.forEach((x, j) => { const b = boxSistema(j); out.push({ id: `sis_${x.id}`, vista: "rete", x: b.x + 10, y: b.y + 23, anchor: "start", testo: x.nome, px: PX.testo, grassetto: true, riquadro: box(b) }); });
  sc.app.forEach((_, i) => { const c = boxClient(i); out.push({ id: `client_${i}`, vista: "rete", alt: "prese", gruppo: "client", x: c.x + c.w / 2, y: c.y + 16, anchor: "middle", testo: E.client, px: PX.testo, riquadro: box(c) }); });
  sc.sistemi.forEach((_, j) => { const c = boxServer(j); out.push({ id: `server_${j}`, vista: "rete", alt: "prese", gruppo: "server", x: c.x + c.w / 2, y: c.y + 16, anchor: "middle", testo: E.server, px: PX.testo, riquadro: box(c) }); });
  out.push({ id: "presa_comune", vista: "rete", x: F.rotaia.x, y: F.rotaia.y2 + 22, anchor: "middle", testo: E.presa_comune, px: PX.nome, grassetto: true });
  // collegamento
  out.push({ id: "passo_di", vista: "collegamento", x: F.serverC.x, y: 26, anchor: "start", testo: riempi(T.passo_di, { n: sc.passi.length, tot: sc.passi.length }), px: PX.titolo, grassetto: true });
  out.push({ id: "host_nome", vista: "collegamento", x: F.host.x + 12, y: F.host.y + 24, anchor: "start", testo: riempi(T.host_nome, { app: sc.app[0].nome }), px: PX.nome, grassetto: true, riquadro: box(F.host) });
  out.push({ id: "regole", vista: "collegamento", x: F.host.x + 46, y: F.host.y + 52, anchor: "start", testo: E.regole, px: PX.testo, riquadro: box(F.host) });
  out.push({ id: "client_c", vista: "collegamento", x: F.clientC.x + F.clientC.w / 2, y: F.clientC.y + 20, anchor: "middle", testo: E.client, px: PX.testo, grassetto: true, riquadro: box(F.clientC) });
  out.push({ id: "server_c", vista: "collegamento", x: F.serverC.x + 10, y: F.serverC.y + 24, anchor: "start", testo: riempi(T.server_di, { sistema: sc.sistemi[0].nome }), px: PX.testo, grassetto: true, riquadro: box(F.serverC) });
  out.push({ id: "crm_c", vista: "collegamento", x: F.crmC.x + F.crmC.w / 2, y: F.crmC.y + 36, anchor: "middle", testo: E.crm, px: PX.nome, grassetto: true, riquadro: box(F.crmC) });
  out.push({ id: "elenco", vista: "collegamento", x: F.elenco.x + 10, y: F.elenco.y + 20, anchor: "start", testo: E.elenco_agente, px: PX.testo, riquadro: box(F.elenco) });
  out.push({ id: "elenco_vuoto", vista: "collegamento", alt: "elenco", gruppo: "vuoto", x: F.elenco.x + 10, y: F.elenco.y + 46, anchor: "start", testo: E.elenco_vuoto, px: PX.testo, riquadro: box(F.elenco) });
  sc.strumenti_annunciati.forEach((n, k) => out.push({ id: `annunciato_${k}`, vista: "collegamento", alt: "elenco", gruppo: "pieno", x: F.elenco.x + 10, y: F.elenco.y + 46 + k * 24, anchor: "start", testo: n, px: PX.mono, mono: true, riquadro: box(F.elenco) }));
  // catalogo
  for (const x of serverConCatalogo(sc)) {
    out.push({ id: `catalogo_di_${x.id}`, vista: "catalogo", alt: "catalogo", gruppo: x.id, x: 16, y: 26, anchor: "start", testo: riempi(T.catalogo_di, { sistema: x.nome }), px: PX.titolo, grassetto: true });
    CASSETTI.forEach((k, j) => {
      const r = { x: F.colonne.x[j], y: F.colonne.y, w: F.colonne.w, h: F.colonne.h };
      x.catalogo[k].forEach((v, q) => {
        out.push({ id: `voce_${x.id}_${k}_${q}`, vista: "catalogo", alt: "catalogo", gruppo: x.id, x: r.x + 10, y: r.y + 70 + q * 50, anchor: "start", testo: v.nome, px: PX.mono, mono: true, riquadro: box(r) });
        if (v.etichetta) out.push({ id: `tag_${x.id}_${k}_${q}`, vista: "catalogo", alt: "catalogo", gruppo: x.id, x: r.x + 18, y: r.y + 92 + q * 50, anchor: "start", testo: E[`etichetta_${v.etichetta}`], px: PX.testo, riquadro: box(r) });
      });
    });
  }
  CASSETTI.forEach((k, j) => {
    const r = { x: F.colonne.x[j], y: F.colonne.y, w: F.colonne.w, h: F.colonne.h };
    out.push({ id: `cassetto_${k}`, vista: "catalogo", x: r.x + 10, y: r.y + 22, anchor: "start", testo: E[`cassetto_${k}`], px: PX.nome, grassetto: true, riquadro: box(r) });
    out.push({ id: `cassetto_${k}_sotto`, vista: "catalogo", x: r.x + 10, y: r.y + 40, anchor: "start", testo: E[`cassetto_${k}_sotto`], px: PX.testo, riquadro: box(r) });
    out.push({ id: `pct_${k}`, vista: "catalogo", x: r.x + 10, y: F.diffusione.barra_y - 8, anchor: "start", testo: riempi(T.diffusione, { pct: sc.diffusione[k] }), px: PX.testo, grassetto: true });
  });
  out.push({ id: "diffusione_titolo", vista: "catalogo", x: 16, y: F.diffusione.y, anchor: "start", testo: E.diffusione_titolo, px: PX.testo });
  // decidi
  RUOLI.forEach((r, j) => out.push({ id: `pezzo_${r}`, vista: "decidi", x: F.pezzi.x[j] + 12, y: F.pezzi.y + 24, anchor: "start", testo: E[`ruolo_${r}`], px: PX.nome, grassetto: true, riquadro: box({ x: F.pezzi.x[j], y: F.pezzi.y, w: F.pezzi.w, h: F.pezzi.h }) }));
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Posto delle note in scena (una riga). */
export function postoNota(chiave) {
  if (chiave === "prompt") return { x: F.colonne.x[2] + F.colonne.w / 2, y: F.colonne.y + F.colonne.h - 14, ancora: "middle", max: F.colonne.w - 12 };
  if (chiave === "dichiarata") return { x: F.colonne.x[0] + F.colonne.w / 2, y: F.colonne.y + F.colonne.h - 14, ancora: "middle", max: F.colonne.w - 12 };
  throw new Error(`nota sconosciuta: ${chiave}`);
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const conCatalogo = serverConCatalogo(sc);
  soglieTappe(sc); // errore chiaro subito se lo scenario non ha le soglie delle tappe

  const s = { passo: PASSI[0], standard: false, app: sc.app_base, sistemi: sc.sistemi_base, tappa: 0, server_aperto: conCatalogo[0].id, non_fidato: false, scelte: {} };
  let pezzoAperto = null;
  let verificato = false;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato verticale", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const intStandard = interruttore(E.standard, (v) => cambiaStandard(v));
  const segServer = (k) => segmentato(E.apri_server, conCatalogo.map((x) => x.id), (v) => conCatalogo.find((x) => x.id === v).nome, (v) => apriServer(v));
  const segCat = segServer(), segFid = segServer();
  const intFidato = interruttore(E.non_fidato, (v) => { s.non_fidato = v; disegnaCatalogo(true); disegnaDestra(); aggiornaComandi(); });
  const bottoniAggiungi = Object.fromEntries(["groviglio", "standard"].map((p) => [p, { app: btn(E.aggiungi_app, () => aggiungiApp(), true), sistema: btn(E.aggiungi_sistema, () => aggiungiSistema(), true) }]));
  const bottoniPezzo = h("div", { class: "segmentato", role: "group" }, ...RUOLI.map((r) => h("button", { "data-v": r, onclick: () => apriPezzo(r) }, E[`ruolo_${r}`])));
  const gruppi = {
    groviglio: h("div", { class: "ps-gruppo" }, bottoniAggiungi.groviglio.app, bottoniAggiungi.groviglio.sistema, btn(E.ricomincia, () => applica({ ...s, passo: s.passo, standard: false, app: sc.app_base, sistemi: sc.sistemi_base }))),
    standard: h("div", { class: "ps-gruppo" }, intStandard.nodo, bottoniAggiungi.standard.app, bottoniAggiungi.standard.sistema, btn(E.ricomincia, () => applica({ ...s, standard: false, app: sc.app_base, sistemi: sc.sistemi_base }))),
    ruoli: h("div", { class: "ps-gruppo" }, btn(E.passo_successivo, () => avanzaTappa(), true), btn(E.ricomincia, () => applica({ ...s, tappa: 0 })), bottoniPezzo),
    catalogo: h("div", { class: "ps-gruppo" }, segCat.nodo),
    fiducia: h("div", { class: "ps-gruppo" }, segFid.nodo, intFidato.nodo),
    decidi: h("div", { class: "ps-gruppo" }),
  };
  const tendine = {};
  sc.decidi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...RUOLI.map((r) => h("option", { value: r }, E[`ruolo_${r}`])));
    tendine[c.id] = sel;
    gruppi.decidi.append(h("label", { class: "ps-scelta" }, h("span", {}, riempi(E.frase, { n: i + 1, testo: c.testo })), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => { verificato = true; segnaGettoni(); disegnaDestra(); }, true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...extra }, e.testo);
  const et = (filtro, extra) => geo.filter(filtro).map((e) => etichetta(e, extra));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const rett = (r, ruolo, fondo = "carta") => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: fondo === "chiaro" ? C(ruolo, "chiaro") : C("carta"), stroke: C(ruolo), "stroke-width": 2 });
  const V = {};
  // --- rete: contatore doppio (senza MCP a sinistra, con MCP a destra), sempre visibile
  const RUOLO_LATO = { senza: "errore", con: "ok" };
  V.doppio = Object.fromEntries(["senza", "con"].map((lato, k) => {
    const x = F.doppio.x[k], y = F.doppio.y;
    const fondo = s_("rect", { x, y, width: F.doppio.w, height: F.doppio.h, rx: 12, fill: C("carta"), stroke: C(RUOLO_LATO[lato]), "stroke-width": 2 });
    const numero = tx({ x: x + F.doppio.numero_dx, y: y + 52, "font-size": PX.numero, "font-weight": 800, fill: C(RUOLO_LATO[lato], "testo") }, "0");
    const unita = { 1: s_("g", {}, ...etId(`unita_${lato}_1`, { fill: C(RUOLO_LATO[lato], "testo") })), 2: s_("g", {}, ...etId(`unita_${lato}_2`, { fill: C(RUOLO_LATO[lato], "testo") })) };
    const formula = tx({ x: x + 10, y: y + 72, "font-size": PX.mono, class: "ka-mono", fill: C("inchiostro") }, " ");
    const inUso = s_("g", {}, ...etId(`in_uso_${lato}`, { fill: C(RUOLO_LATO[lato], "testo") }));
    const g = s_("g", {}, fondo, ...etId(`doppio_${lato}`, { fill: C(RUOLO_LATO[lato], "testo") }), inUso, numero, unita[1], unita[2], formula);
    return [lato, { g, fondo, numero, unita, formula, inUso }];
  }));
  V.cavi = s_("g", {});
  V.rotaia = s_("g", {}, s_("line", { x1: F.rotaia.x, x2: F.rotaia.x, y1: F.rotaia.y1, y2: F.rotaia.y2, stroke: C("ok"), "stroke-width": 6, "stroke-linecap": "round" }), ...etId("presa_comune", { fill: C("ok", "testo") }));
  V.prese = s_("g", {});
  V.apps = sc.app.map((a, i) => s_("g", {}, rett(boxApp(i), TINTE_APP[i]), ...et((e) => e.id.startsWith(`app_${a.id}_`))));
  V.sis = sc.sistemi.map((x, j) => s_("g", {}, rett(boxSistema(j), "dato"), ...etId(`sis_${x.id}`)));
  V.vistaRete = s_("g", {}, ...etId("app_ai", { fill: C("agente", "testo") }), ...etId("sistemi", { fill: C("dato", "testo") }), V.doppio.senza.g, V.doppio.con.g, V.cavi, V.rotaia, V.prese, ...V.apps, ...V.sis);
  // --- collegamento
  V.hostBox = rett(F.host, "agente");
  V.clientBox = rett(F.clientC, "identita_1", "chiaro");
  V.serverBox = rett(F.serverC, "identita_3");
  V.luce = s_("circle", { cx: F.serverC.x + F.serverC.w - 14, cy: F.serverC.y + F.serverC.h - 14, r: 7, fill: C("neutro") });
  V.scudo = s_("path", { d: `M${F.host.x + 22},${F.host.y + 40} l9,-4 l9,4 v7 c0,6 -5,9 -9,11 c-4,-2 -9,-5 -9,-11 z`, fill: C("agente") });
  V.tappaTesto = tx({ x: F.serverC.x, y: 26, "font-size": PX.titolo, "font-weight": 700, fill: C("inchiostro") }, " ");
  const trCS = kit.tracciato(tracciatoLinea("client_server")), trSC = kit.tracciato(tracciatoLinea("server_crm"));
  V.lineaCS = s_("path", { d: trCS.d, stroke: C("linea"), "stroke-width": 3, fill: "none" });
  V.lineaSC = s_("path", { d: trSC.d, stroke: C("linea"), "stroke-width": 3, fill: "none" });
  V.elencoVuoto = s_("g", {}, ...etId("elenco_vuoto", { fill: C("tenue") }));
  V.elencoPieno = sc.strumenti_annunciati.map((_, k) => s_("g", {}, ...etId(`annunciato_${k}`, { fill: C("identita_3", "testo") })));
  const pezzo = (g, r) => R.cliccabile(g, riempi(T.ruolo_di, { ruolo: E[`ruolo_${r}`], testo: sc.ruoli[r] }), () => apriPezzo(r));
  V.pezzi = {
    host: pezzo(s_("g", {}, V.hostBox, ...etId("host_nome", { fill: C("agente", "testo") }), V.scudo, ...etId("regole", { fill: C("agente", "testo") })), "host"),
    client: pezzo(s_("g", {}, V.clientBox, ...etId("client_c", { fill: C("identita_1", "testo") })), "client"),
    server: pezzo(s_("g", {}, V.serverBox, ...etId("server_c", { fill: C("identita_3", "testo") }), V.luce), "server"),
  };
  V.vistaColl = s_("g", {}, V.lineaCS, V.lineaSC, V.pezzi.host,
    s_("rect", { x: F.elenco.x, y: F.elenco.y, width: F.elenco.w, height: F.elenco.h, rx: 10, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 }), ...etId("elenco", { fill: C("tenue") }), V.elencoVuoto, ...V.elencoPieno,
    V.pezzi.client, V.pezzi.server, s_("g", {}, rett(F.crmC, "dato", "chiaro"), ...etId("crm_c", { fill: C("dato", "testo") })), V.tappaTesto);
  // --- catalogo
  V.catTitoli = Object.fromEntries(conCatalogo.map((x) => [x.id, s_("g", {}, ...etId(`catalogo_di_${x.id}`))]));
  V.voci = s_("g", {});
  V.barre = CASSETTI.map((k, j) => {
    const x = F.colonne.x[j] + 10, w = F.colonne.w - 20;
    const fondo = s_("rect", { x, y: F.diffusione.barra_y, width: w, height: F.diffusione.barra_h, rx: 7, fill: C("neutro", "chiaro") });
    const pieno = s_("rect", { x, y: F.diffusione.barra_y, width: 0, height: F.diffusione.barra_h, rx: 7, fill: C(k === "strumenti" ? "ok" : "neutro") });
    return { g: s_("g", {}, fondo, pieno, ...etId(`pct_${k}`, { fill: C(k === "strumenti" ? "ok" : "neutro", "testo") })), pieno, w };
  });
  V.scudoCat = s_("path", { d: "M566,10 l10,-4 l10,4 v8 c0,7 -6,10 -10,12 c-4,-2 -10,-5 -10,-12 z", fill: C("ok") });
  V.note = s_("g", {});
  V.vistaCat = s_("g", {}, ...Object.values(V.catTitoli), V.scudoCat,
    ...CASSETTI.map((k, j) => s_("g", {}, s_("rect", { x: F.colonne.x[j], y: F.colonne.y, width: F.colonne.w, height: F.colonne.h, rx: 12, fill: C("carta"), stroke: C(k === "strumenti" ? "azione" : k === "risorse" ? "dato" : "ragiona"), "stroke-width": 2 }),
      ...etId(`cassetto_${k}`, { fill: C(k === "strumenti" ? "azione" : k === "risorse" ? "dato" : "ragiona", "testo") }), ...etId(`cassetto_${k}_sotto`, { fill: C("tenue") }))),
    V.voci, ...etId("diffusione_titolo", { fill: C("tenue") }), ...V.barre.map((b) => b.g));
  // --- decidi
  V.gettoni = s_("g", {});
  V.vistaDecidi = s_("g", {}, ...RUOLI.map((r, j) => s_("g", {}, s_("rect", { x: F.pezzi.x[j], y: F.pezzi.y, width: F.pezzi.w, height: F.pezzi.h, rx: 12, fill: C(RUOLO_PEZZO[r], "chiaro"), stroke: C(RUOLO_PEZZO[r]), "stroke-width": 2 }), ...etId(`pezzo_${r}`, { fill: C(RUOLO_PEZZO[r], "testo") }))), V.gettoni);
  // banda e voli
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.voli = s_("g", {});
  V.viste = { rete: V.vistaRete, collegamento: V.vistaColl, catalogo: V.vistaCat, decidi: V.vistaDecidi };
  cam.append(...Object.values(V.viste), V.note, V.bandaFondo, V.bandaTesto, V.voli);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.bandaTesto.replaceChildren();
    V.bandaFondo.style.setProperty("stroke", ruolo && ruolo !== "neutro" ? C(ruolo) : C("linea"));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 27 : 18), "font-size": L.px, "font-weight": 600, fill: ruolo && ruolo !== "neutro" ? C(ruolo, "testo") : C("inchiostro") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function nuovoCavo(i, j) {
    const tr = kit.tracciato(tracciatoCavo(i, j));
    return { tr, el: s_("path", { d: tr.d, fill: "none", stroke: C(TINTE_APP[i]), "stroke-width": 2.5, opacity: 0.85 }) };
  }
  function nuovaPresa(lato, k) {
    const b = lato === "app" ? boxClient(k) : boxServer(k);
    const tr = kit.tracciato(tracciatoPresa(lato, k));
    const linea = s_("path", { d: tr.d, fill: "none", stroke: C("ok"), "stroke-width": 3 });
    const g = s_("g", {}, rett(b, lato === "app" ? "identita_1" : "identita_3", "chiaro"), ...etId(lato === "app" ? `client_${k}` : `server_${k}`, { fill: C(lato === "app" ? "identita_1" : "identita_3", "testo") }));
    return { tr, linea, g };
  }
  function disegnaRete() {
    V.apps.forEach((g, i) => g.setAttribute("opacity", i < s.app ? "1" : "0"));
    V.sis.forEach((g, j) => g.setAttribute("opacity", j < s.sistemi ? "1" : "0"));
    V.cavi.replaceChildren();
    V.prese.replaceChildren();
    V.caviMap = {};
    if (!s.standard) for (let i = 0; i < s.app; i++) for (let j = 0; j < s.sistemi; j++) { const c = nuovoCavo(i, j); V.caviMap[`${i}_${j}`] = c; V.cavi.append(c.el); }
    else { for (let i = 0; i < s.app; i++) { const p = nuovaPresa("app", i); V.prese.append(p.linea, p.g); } for (let j = 0; j < s.sistemi; j++) { const p = nuovaPresa("sis", j); V.prese.append(p.linea, p.g); } }
    V.rotaia.setAttribute("opacity", s.standard ? "1" : "0");
    disegnaDoppio();
  }
  /** Contatore doppio: numeri e formule dei due lati; il lato in uso pieno, l'altro tratteggiato (ma leggibile). */
  function disegnaDoppio(numeri = true) {
    const d = contoDoppio(s);
    const attivo = conto(s).tipo;
    for (const lato of ["senza", "con"]) {
      const v = V.doppio[lato];
      if (numeri) v.numero.textContent = String(d[lato]);
      v.unita[1].setAttribute("opacity", d[lato] === 1 ? "1" : "0");
      v.unita[2].setAttribute("opacity", d[lato] === 1 ? "0" : "1");
      v.formula.textContent = testoFormula(sc, s, lato);
      const inUso = lato === attivo;
      v.inUso.setAttribute("opacity", inUso ? "1" : "0");
      v.fondo.setAttribute("fill", inUso ? C(RUOLO_LATO[lato], "chiaro") : C("carta"));
      v.fondo.setAttribute("stroke-dasharray", inUso ? "none" : "6 4");
      v.fondo.setAttribute("stroke-width", inUso ? "3" : "2");
    }
  }
  /** I due numeri contano insieme dai valori di prima a quelli di adesso. */
  function contaDoppio(prima, dopo) {
    const lavori = [];
    for (const lato of ["senza", "con"]) if (prima[lato] !== dopo[lato]) { lavori.push(R.contatore(V.doppio[lato].numero, prima[lato], dopo[lato], { durata: D.lunga })); R.pulsa(V.doppio[lato].fondo, { scala: 1.04 }); }
    return Promise.all(lavori);
  }
  function bandaRete(costo) {
    return costo ? `${costo} ${testoDifferenza(sc, s)}` : testoDifferenza(sc, s);
  }
  function disegnaCollegamento() {
    const t = s.tappa;
    const ST = soglieTappe(sc);
    V.tappaTesto.textContent = riempi(T.passo_di, { n: t, tot: sc.passi.length });
    V.luce.setAttribute("fill", t >= ST.luce_server ? C("ok") : C("neutro"));
    V.elencoVuoto.setAttribute("opacity", t >= ST.elenco_pieno ? "0" : "1");
    V.elencoPieno.forEach((g) => g.setAttribute("opacity", t >= ST.elenco_pieno ? "1" : "0"));
    V.lineaCS.style.setProperty("stroke", t >= ST.linea_client_server ? C("identita_1") : C("linea"));
    V.lineaSC.style.setProperty("stroke", t >= ST.linea_server_crm ? C("dato") : C("linea"));
    for (const r of RUOLI) V.pezzi[r].style.setProperty("opacity", "1");
  }
  function disegnaCatalogo(anima) {
    for (const [id, g] of Object.entries(V.catTitoli)) g.setAttribute("opacity", id === s.server_aperto ? "1" : "0");
    V.note.replaceChildren();
    const cat = catalogo(sc, s);
    V.voci.replaceChildren();
    cat.forEach((cas, j) => cas.voci.forEach((v, q) => {
      const r = { x: F.colonne.x[j], y: F.colonne.y };
      const nome = etId(`voce_${s.server_aperto}_${cas.id}_${q}`, { fill: C("inchiostro") });
      const g = s_("g", {}, ...nome);
      if (v.etichetta) {
        const w = kit.larghezzaStimata(E[`etichetta_${v.etichetta}`], PX.testo) + 16;
        const ruolo = v.dichiarata ? "avviso" : "ok";
        g.append(s_("rect", { x: r.x + 10, y: r.y + 78 + q * 50, width: w, height: 20, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo, "testo"), "stroke-width": 1.5, "stroke-dasharray": v.dichiarata ? "4 3" : "none" }),
          ...etId(`tag_${s.server_aperto}_${cas.id}_${q}`, { fill: C(ruolo, "testo") }));
      }
      if (anima) R.anima(g, [{ opacity: 0, translate: "0px 8px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, ritardo: (j * 2 + q) * D.riga * 2 });
      V.voci.append(g);
    }));
    V.scudoCat.style.setProperty("fill", C(s.non_fidato ? "avviso" : "ok"));
    cat.forEach((cas, j) => {
      const b = V.barre[j];
      const w = (b.w * cas.pct) / 100;
      if (anima) R.anima(b.pieno, [{ width: "0px" }, { width: `${w}px` }], { durata: D.lunga, ritardo: j * D.breve });
      else b.pieno.style.setProperty("width", `${w}px`);
    });
    if (s.passo === "catalogo" || s.passo === "fiducia") {
      const p = postoNota("prompt");
      R.nota(V.note, { x: p.x, y: p.y, testo: E.prompt_raramente, ruolo: "avviso", ancora: p.ancora, max: p.max, maxRighe: 1 });
      if (s.non_fidato) { const q = postoNota("dichiarata"); R.nota(V.note, { x: q.x, y: q.y, testo: E.solo_dichiarazione, ruolo: "avviso", grassetto: true, ancora: q.ancora, max: q.max, maxRighe: 1 }); R.scuoti(V.scudoCat); }
    }
    if (s.passo === "fiducia" || s.passo === "catalogo") scriviBanda(s.non_fidato ? T.standard_non_basta : T.fonte_diffusione, s.non_fidato ? "avviso" : "neutro");
  }
  function disegnaGettoni(anima) {
    if (VISTA[s.passo] !== "decidi") { V.gettoni.replaceChildren(); V.gmap = null; return; }
    if (!V.gmap) {
      V.gmap = {};
      sc.decidi.forEach((c, i) => {
        const cerchio = s_("circle", { cx: 0, cy: 0, r: F.gettoni.r, fill: C("carta"), stroke: C("tenue"), "stroke-width": 2 });
        const segno = s_("g", {});
        const g = s_("g", {}, cerchio, tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, String(i + 1)), segno);
        R.posiziona(g, postoGettone(sc, s, c.id));
        V.gettoni.append(g);
        V.gmap[c.id] = { g, cerchio, segno };
      });
    }
    for (const c of sc.decidi) {
      const t = V.gmap[c.id];
      const a = postoGettone(sc, s, c.id);
      const da = kit.traslazioneDi(t.g.style.getPropertyValue("transform")) || a;
      if (!anima || (Math.abs(da.x - a.x) < 0.5 && Math.abs(da.y - a.y) < 0.5)) R.posiziona(t.g, a);
      else R.viaggia(t.g, kit.tracciato([{ linea: [da, a] }]), { durata: D.media });
    }
  }
  function segnaGettoni() {
    if (!V.gmap) return;
    const v = verificato ? verifica(sc, s) : null;
    for (const c of sc.decidi) {
      const t = V.gmap[c.id];
      const riga = v && v.righe.find((r) => r.id === c.id);
      const ruolo = !riga ? null : riga.esito === "giusto" ? "ok" : "errore";
      t.cerchio.style.setProperty("stroke", ruolo ? C(ruolo, "testo") : C("tenue"));
      t.cerchio.style.setProperty("fill", ruolo ? C(ruolo, "chiaro") : C("carta"));
      t.segno.replaceChildren();
      if (ruolo) {
        t.segno.append(s_("circle", { cx: 10, cy: -10, r: 7, fill: C(ruolo, "testo") }), s_("path", { d: ruolo === "ok" ? "M6,-10 l3,3 l5,-6" : "M7,-13 l6,6 M13,-13 l-6,6", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
        R.pulsa(t.g, { scala: 1.15 });
      }
    }
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    const vista = VISTA[s.passo];
    if (vista === "rete") {
      figli.push(h("div", { class: `esito-scheda ${s.standard ? "ok" : "avviso"}`, "aria-live": "polite" },
        h("div", {}, h("div", {}, testoConto(sc, s, "senza")), h("div", {}, testoConto(sc, s, "con")), h("div", {}, h("b", {}, testoDifferenza(sc, s))))));
      if (s.sistemi > sc.sistemi_base) figli.push(h("p", {}, riempi(T.costo_sistema, costoSistema(s))));
      if (s.app > sc.app_base) figli.push(h("p", {}, riempi(T.costo_app, costoApp(s))));
      figli.push(h("p", { class: "ps-nota" }, T.nota_conto));
    } else if (vista === "collegamento") {
      const p = s.tappa ? sc.passi[s.tappa - 1] : null;
      figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, p ? p.testo : E.attesa_tappe)));
      figli.push(h("p", { class: "ps-nota" }, pezzoAperto ? riempi(T.ruolo_di, { ruolo: E[`ruolo_${pezzoAperto}`], testo: sc.ruoli[pezzoAperto] }) : T.clicca_pezzo));
    } else if (vista === "catalogo") {
      figli.push(h("div", { class: `esito-scheda ${s.non_fidato ? "avviso" : "neutro"}`, "aria-live": "polite" }, h("div", {}, s.non_fidato ? T.non_fidato_spiega : T.fidato_spiega)));
      figli.push(h("p", { class: "ps-nota" }, T.nota_catalogo), h("h4", {}, E.controlli), h("ul", { class: "ps-lista" }, ...sc.controlli_prima.map((x) => h("li", {}, x))));
    } else if (verificato) {
      const v = verifica(sc, s);
      figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
      v.righe.forEach((r) => figli.push(h("div", { class: `ps-caso ${r.esito}` }, r.testo)));
    } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    intStandard.inp.checked = s.standard; intFidato.inp.checked = s.non_fidato;
    for (const b of Object.values(bottoniAggiungi)) { b.app.disabled = s.app >= sc.app.length; b.sistema.disabled = s.sistemi >= sc.sistemi.length; }
    for (const g of [segCat.g, segFid.g]) g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === s.server_aperto)));
    bottoniPezzo.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === pezzoAperto)));
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  function fermo(anima) {
    R.annulla();
    V.voli.replaceChildren();
    V.note.replaceChildren();
    const vista = VISTA[s.passo];
    for (const [k, g] of Object.entries(V.viste)) g.setAttribute("opacity", k === vista ? "1" : "0");
    disegnaRete();
    disegnaCollegamento();
    scriviBanda(vista === "decidi" ? E.banda_decidi : vista === "collegamento" ? (s.tappa ? sc.passi[s.tappa - 1].testo : E.attesa_tappe) : vista === "rete" ? bandaRete(null) : null, "neutro");
    disegnaCatalogo(anima && vista === "catalogo");
    disegnaGettoni(false);
    segnaGettoni();
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  async function aggiungiSistema() {
    if (s.sistemi >= sc.sistemi.length) throw new Error("aggiungiSistema: già tutti i sistemi dello scenario");
    fermo();
    const j = s.sistemi;
    const prima = contoDoppio(s);
    s.sistemi += 1;
    aggiornaComandi();
    const g = V.sis[j];
    g.setAttribute("opacity", "1");
    const gen = R.generazione;
    await R.anima(g, [{ translate: "60px 0px", opacity: 0 }, { translate: "0px 0px", opacity: 1 }], { durata: D.media, mantieni: false });
    if (gen !== R.generazione) return;
    disegnaDoppio(false);
    const conta = contaDoppio(prima, contoDoppio(s));
    if (!s.standard) {
      for (let i = 0; i < s.app; i++) {
        const c = nuovoCavo(i, j);
        V.caviMap[`${i}_${j}`] = c;
        V.cavi.append(c.el);
        if (!(await R.traccia(c.el, c.tr.lunghezza, { durata: D.breve }))) return;
      }
    } else {
      const p = nuovaPresa("sis", j);
      V.prese.append(p.linea, p.g);
      R.pulsa(p.g, { scala: 1.1 });
      if (!(await R.traccia(p.linea, p.tr.lunghezza, { durata: D.media }))) return;
    }
    await conta;
    if (gen !== R.generazione) return;
    scriviBanda(bandaRete(riempi(T.costo_sistema, costoSistema(s))), s.standard ? "ok" : "avviso");
    disegnaDestra();
  }
  async function aggiungiApp() {
    if (s.app >= sc.app.length) throw new Error("aggiungiApp: già tutte le app dello scenario");
    fermo();
    const i = s.app;
    const prima = contoDoppio(s);
    s.app += 1;
    aggiornaComandi();
    const g = V.apps[i];
    g.setAttribute("opacity", "1");
    const gen = R.generazione;
    await R.anima(g, [{ translate: "-60px 0px", opacity: 0 }, { translate: "0px 0px", opacity: 1 }], { durata: D.media, mantieni: false });
    if (gen !== R.generazione) return;
    disegnaDoppio(false);
    const conta = contaDoppio(prima, contoDoppio(s));
    if (!s.standard) {
      for (let j = 0; j < s.sistemi; j++) {
        const c = nuovoCavo(i, j);
        V.caviMap[`${i}_${j}`] = c;
        V.cavi.append(c.el);
        if (!(await R.traccia(c.el, c.tr.lunghezza, { durata: D.breve }))) return;
      }
    } else {
      const p = nuovaPresa("app", i);
      V.prese.append(p.linea, p.g);
      R.pulsa(p.g, { scala: 1.1 });
      if (!(await R.traccia(p.linea, p.tr.lunghezza, { durata: D.media }))) return;
    }
    await conta;
    if (gen !== R.generazione) return;
    scriviBanda(bandaRete(riempi(T.costo_app, costoApp(s))), s.standard ? "ok" : "avviso");
    disegnaDestra();
  }
  async function cambiaStandard(v) {
    if (v === s.standard) return;
    fermo();
    const gen = R.generazione;
    if (v) {
      // i cavi su misura si ritirano tutti insieme, poi compaiono prese e regole comuni
      await Promise.all(Object.values(V.caviMap).map((c) => R.traccia(c.el, c.tr.lunghezza, { durata: D.lunga, inverso: true })));
      if (gen !== R.generazione) return;
      s.standard = true;
      V.cavi.replaceChildren();
      V.rotaia.setAttribute("opacity", "1");
      R.anima(V.rotaia, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media, mantieni: false });
      disegnaDoppio();
      R.pulsa(V.doppio.con.fondo, { scala: 1.06 });
      const prese = [];
      for (let i = 0; i < s.app; i++) prese.push(nuovaPresa("app", i));
      for (let j = 0; j < s.sistemi; j++) prese.push(nuovaPresa("sis", j));
      for (const p of prese) V.prese.append(p.linea, p.g);
      await Promise.all(prese.map((p, k) => R.attendi(k * D.riga).then((ok) => ok && Promise.all([R.pulsa(p.g, { scala: 1.1 }), R.traccia(p.linea, p.tr.lunghezza, { durata: D.media })]))));
    } else {
      s.standard = false;
      disegnaRete();
      await Promise.all(Object.values(V.caviMap).map((c, k) => R.traccia(c.el, c.tr.lunghezza, { durata: D.lunga }).then((x) => x)));
    }
    if (gen !== R.generazione) return;
    scriviBanda(bandaRete(null), s.standard ? "ok" : "avviso");
    aggiornaComandi();
    disegnaDestra();
  }
  async function avanzaTappa() {
    if (s.tappa >= sc.passi.length) s.tappa = 0;
    s.tappa += 1;
    const p = sc.passi[s.tappa - 1];
    R.annulla();
    V.voli.replaceChildren();
    disegnaCollegamento();
    scriviBanda(p.testo, "neutro");
    disegnaDestra();
    const gen = R.generazione;
    const busta = (ruolo) => { const g = s_("g", {}, s_("rect", { x: -14, y: -10, width: 28, height: 20, rx: 3, fill: C(ruolo) }), s_("path", { d: "M-11,-7 L0,2 L11,-7", fill: "none", stroke: C("carta"), "stroke-width": 2 })); V.voli.append(g); return g; };
    const viaggio = async (tr, da, a, ruolo) => { const b = busta(ruolo); R.posiziona(b, tr.punto(da)); const ok = await R.viaggia(b, tr, { da, a }); b.remove(); return ok && gen === R.generazione; };
    const ST = soglieTappe(sc);
    if (s.tappa === ST.luce_server) return R.pulsa(V.serverBox, { scala: 1.05 });
    if (s.tappa === ST.linea_client_server) { if (!(await viaggio(trCS, 0, 1, "identita_1"))) return; R.pulsa(V.serverBox, { scala: 1.05 }); return viaggio(trCS, 1, 0, "identita_3"); }
    if (s.tappa === ST.elenco_pieno) { for (const g of V.elencoPieno) { if (!(await R.anima(g, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, mantieni: false }))) return; } return true; }
    if (p.verso === "client" && s.tappa < ST.elenco_pieno) return viaggio(trCS, 1, 0, "identita_3");
    if (s.tappa === ST.linea_server_crm) { if (!(await viaggio(trCS, 0, 1, "azione"))) return; return viaggio(trSC, 0, 1, "azione"); }
    if (!(await viaggio(trSC, 1, 0, "ok"))) return;
    if (!(await viaggio(trCS, 1, 0, "ok"))) return;
    return R.pulsa(V.hostBox, { scala: 1.02 });
  }
  function apriPezzo(r) {
    pezzoAperto = r;
    if (VISTA[s.passo] === "collegamento") {
      R.evidenzia([V.pezzi[r]], Object.values(V.pezzi), { opacita: 0.55 });
      R.pulsa(V.pezzi[r], { scala: 1.03 });
    }
    aggiornaComandi();
    disegnaDestra();
  }
  function apriServer(id) {
    s.server_aperto = id;
    V.note.replaceChildren();
    disegnaCatalogo(true);
    aggiornaComandi();
    disegnaDestra();
  }
  function scegli(id, valore) {
    if (valore) s.scelte = { ...s.scelte, [id]: valore };
    else { const { [id]: _, ...resto } = s.scelte; s.scelte = resto; }
    verificato = false;
    segnaGettoni();
    disegnaGettoni(true);
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!(nuovo.app >= 1 && nuovo.app <= sc.app.length)) throw new Error(`stato_animazione: app ${nuovo.app}`);
    if (!(nuovo.sistemi >= 1 && nuovo.sistemi <= sc.sistemi.length)) throw new Error(`stato_animazione: sistemi ${nuovo.sistemi}`);
    if (!(nuovo.tappa >= 0 && nuovo.tappa <= sc.passi.length)) throw new Error(`stato_animazione: tappa ${nuovo.tappa}`);
    if (!conCatalogo.some((x) => x.id === nuovo.server_aperto)) throw new Error(`stato_animazione: server «${nuovo.server_aperto}»`);
    for (const k of ["standard", "non_fidato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.decidi.some((c) => c.id === id)) throw new Error(`stato_animazione: frase sconosciuta «${id}»`);
      if (!RUOLI.includes(v)) throw new Error(`stato_animazione: pezzo sconosciuto «${v}»`);
    }
    Object.assign(s, nuovo);
    pezzoAperto = null;
    verificato = false;
    V.gmap = null;
    V.gettoni.replaceChildren();
    fermo(true);
    if (VISTA[s.passo] === "rete" && !s.standard) {
      const cavi = Object.values(V.caviMap);
      for (const c of cavi) { const L = Math.ceil(c.tr.lunghezza) + 1; c.el.style.setProperty("stroke-dasharray", `${L} ${L}`); c.el.style.setProperty("stroke-dashoffset", String(L)); }
      Promise.all(cavi.map((c, k) => R.attendi(k * D.riga).then((ok) => ok && R.traccia(c.el, c.tr.lunghezza, { durata: D.media }))));
    }
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, avanzaTappa, aggiungiApp, aggiungiSistema, cambiaStandard, numeri: () => ({ senza: Number(V.doppio.senza.numero.textContent), con: Number(V.doppio.con.numero.textContent) }) },
  };
}
