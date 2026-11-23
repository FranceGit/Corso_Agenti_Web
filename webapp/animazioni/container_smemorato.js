// Lezione interattiva "Il container che dimentica" (PO1.2, Officina O1), riscritta con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Tre viste:
//  - volume: il container del CRM con il suo strato scrivibile e, sotto, il disco di Docker con i volumi. Ogni comando
//    (POST /lead, restart, down + up -d, down -v + up -d) si vede: il lead vola dove vive davvero, il container si
//    spegne e riaccende o crolla e ne arriva uno nuovo, i volumi anonimi restano orfani, quello nominato si riattacca;
//    il contatore GET /lead conta;
//  - rete: browser, altro PC, la rete del progetto con crm e db; quattro richieste partono e arrivano o rimbalzano
//    secondo le porte pubblicate (0.0.0.0 o 127.0.0.1) e il nome di servizio db:5432;
//  - avvio: la linea del tempo di «docker compose up»: con depends_on semplice il CRM bussa a un db non pronto e si
//    ferma; con l'healthcheck e condition: service_healthy parte quando il db è healthy.
// Tutti i testi e i numeri (tempi illustrativi, nomi dei volumi) vengono dallo scenario della lezione.

const COMPONENTE = "container_smemorato";
const VISTE = ["volume", "rete", "avvio"];
const MONTAGGI = ["nessuno", "anonimo", "nominato"];
const AZIONI = ["post", "restart", "down_up", "down_v_up"];
const PORTE = ["tutte", "locale"];
const PORTE_DB = ["nessuna", "aperta"];
const ATTESE = ["nessuna", "salute"];
const AVVII = ["nessuno", "prova", "up"];
const GRUPPI = ["montaggio", "azioni", "porte", "avvio_compose"];
const PX = { titolo: 16, nome: 15, testo: 15, numero: 28 };
export const VB = { w: 640, h: 400 };

const STILE = `
.lz-${COMPONENTE} .cs-dettagli { display: grid; gap: 4px; margin: 8px 0; }
.lz-${COMPONENTE} .cs-dettagli div { font-family: var(--mono, monospace); font-size: 13px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); overflow-wrap: anywhere; white-space: pre-wrap; }
.lz-${COMPONENTE} .cs-dettagli div.cs-rosso { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); font-weight: 700; }
.lz-${COMPONENTE} .cs-dettagli div.cs-verde { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cs-dettagli div.cs-grigio { color: var(--ka-tenue); }
.lz-${COMPONENTE} .cs-pratica { margin-top: 12px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .cs-pratica b { display: block; margin-bottom: 2px; color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .cs-attesa { color: var(--ka-tenue); font-size: 14px; }
.lz-${COMPONENTE} .cs-bottone { margin-top: 6px; width: 100%; justify-content: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il plurale giusto: con n = 1 usa la chiave <chiave>_1 dello scenario. */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}

/** Stato iniziale dei dati: un container senza lead e, se c'è un montaggio, il suo volume vuoto. */
export function inizio(sc, montaggio) {
  if (!MONTAGGI.includes(montaggio)) throw new Error(`montaggio sconosciuto: ${montaggio}`);
  const d = { montaggio, numero: 1, strato: 0, volumi: [], anonimi: 0 };
  if (montaggio === "anonimo") nuovoAnonimo(sc, d);
  if (montaggio === "nominato") d.volumi.push({ id: sc.parametri.volume_nominato, tipo: "nominato", lead: 0, attaccato: true });
  return d;
}
function nuovoAnonimo(sc, d) {
  const nomi = sc.parametri.nomi_anonimi;
  d.volumi.push({ id: nomi[d.anonimi % nomi.length], tipo: "anonimo", lead: 0, attaccato: true });
  d.anonimi += 1;
}
const copia = (d) => ({ ...d, volumi: d.volumi.map((v) => ({ ...v })) });
/** Il volume montato dal container attuale (o null). */
export function attaccato(d) { return d.volumi.find((v) => v.attaccato) || null; }
/** Quanti lead restituisce GET /lead: quelli che il container attuale vede nella cartella dei dati. */
export function leadVisti(d) { const v = attaccato(d); return v ? v.lead : d.strato; }

/** Un comando di compose applicato ai dati; restituisce il nuovo stato e che cosa è successo (per l'animazione). */
export function applicaAzione(sc, d0, azione) {
  if (!AZIONI.includes(azione)) throw new Error(`azione sconosciuta: ${azione}`);
  const d = copia(d0);
  const ev = { azione, orfano: null, cancellato: null, nuovoVolume: null, persi: 0 };
  const v = attaccato(d);
  if (azione === "post") {
    if (v) v.lead += 1; else d.strato += 1;
  } else if (azione === "down_up" || azione === "down_v_up") {
    ev.persi = d.strato;
    d.numero += 1;
    d.strato = 0;
    if (v && azione === "down_v_up") {
      ev.cancellato = v.id;
      d.volumi = d.volumi.filter((x) => x !== v);
      if (v.tipo === "nominato") { d.volumi.push({ id: v.id, tipo: "nominato", lead: 0, attaccato: true }); ev.nuovoVolume = v.id; }
      else { nuovoAnonimo(sc, d); ev.nuovoVolume = attaccato(d).id; }
    } else if (v && v.tipo === "anonimo") {
      v.attaccato = false;
      ev.orfano = v.id;
      nuovoAnonimo(sc, d);
      ev.nuovoVolume = attaccato(d).id;
    }
  }
  return { d, ev };
}
/** Una sequenza di comandi dal principio. */
export function simula(sc, montaggio, azioni) {
  let d = inizio(sc, montaggio);
  for (const a of azioni) d = applicaAzione(sc, d, a).d;
  return d;
}
/** docker volume ls: una riga per volume (nome completo), con il segno di chi è orfano. */
export function volumeLs(sc, d) {
  return d.volumi.map((v) => ({ testo: v.tipo === "nominato" ? `local  ${sc.parametri.progetto}_${v.id}` : `local  ${v.id}`, orfano: !v.attaccato }));
}
/**
 * Etichetta che la scena mostra dopo un comando, legata ai lead visti prima e dopo (GET /lead): «Persi: n» se sono
 * calati, «I lead visti non sono cambiati» solo se sono davvero gli stessi e il comando non era una POST, niente se
 * sono cresciuti. (Prima un «else» agganciato al controllo sbagliato mostrava la seconda anche dopo la prima: A5 di France.)
 */
export function notaDopo(prima, dopo, azione) {
  if (!Number.isInteger(prima) || !Number.isInteger(dopo)) throw new Error(`notaDopo: lead non interi (${prima}, ${dopo})`);
  if (!AZIONI.includes(azione)) throw new Error(`azione sconosciuta: ${azione}`);
  if (dopo < prima) return { chiave: "nota_persi", classe: "errore", persi: prima - dopo };
  if (dopo === prima && azione !== "post") return { chiave: "nota_restano", classe: "ok", persi: 0 };
  return null;
}
/** Testo dell'esito di un comando. */
export function esitoAzione(sc, d, ev) {
  const T = sc.testi;
  const lead = plurale(T, "n_lead", leadVisti(d));
  if (ev.azione === "post") return riempi(T[`esito_post_${attaccato(d) ? "volume" : "strato"}`], { lead });
  if (ev.azione === "restart") return riempi(T.esito_restart, { lead });
  if (ev.cancellato) return riempi(T.esito_down_v, { lead, volume: ev.cancellato });
  if (ev.orfano) return riempi(T.esito_down_orfano, { lead, volume: ev.orfano });
  if (attaccato(d)) return riempi(T.esito_down_nominato, { lead });
  return riempi(T.esito_down_strato, { lead, persi: plurale(T, "n_lead", ev.persi) });
}
/** Righe del compose (parte del servizio crm che riguarda i dati) per il montaggio scelto. */
export function yamlVolume(sc, montaggio) {
  return sc.yaml_volume[montaggio];
}

/** Le quattro richieste della vista rete e dove finiscono, secondo le porte pubblicate. */
export function connessioni(sc, porta, portaDb) {
  if (!PORTE.includes(porta) || !PORTE_DB.includes(portaDb)) throw new Error(`porte sconosciute: ${porta}, ${portaDb}`);
  return [
    { id: "browser_crm", da: "browser", a: "crm", arriva: true },
    { id: "altro_crm", da: "altro", a: "crm", arriva: porta === "tutte", avviso: porta === "tutte" },
    { id: "crm_db", da: "crm", a: "db", arriva: true },
    { id: "altro_db", da: "altro", a: "db", arriva: portaDb === "aperta", avviso: portaDb === "aperta" },
  ];
}
/** La riga ports: del compose per il crm e per il db. */
export function righePorte(sc, porta, portaDb) {
  return { crm: sc.porte.crm[porta], db: sc.porte.db[portaDb] };
}

/**
 * Linea del tempo di «docker compose up» (secondi illustrativi dallo scenario): quando il db è pronto, quando parte
 * il CRM, i controlli di salute del db e se il CRM si collega o si ferma.
 */
export function avvio(sc, attesa) {
  if (!ATTESE.includes(attesa)) throw new Error(`attesa sconosciuta: ${attesa}`);
  const a = sc.avvio;
  const controlli = attesa === "salute" ? Array.from({ length: Math.floor(a.db_pronto_s / a.intervallo_s) }, (_, i) => ({ t: (i + 1) * a.intervallo_s, pronto: (i + 1) * a.intervallo_s >= a.db_pronto_s })) : [];
  const partenza = attesa === "salute" ? controlli.find((c) => c.pronto).t : a.crm_parte_s;
  const collegato = partenza >= a.db_pronto_s;
  return { db_pronto: a.db_pronto_s, partenza, collegato, controlli, fine: a.fine_s };
}

// ------------------------------------------------------------------ geometria (pura)

export const G = {
  striscia: { x: 16, y: 12, h: 28, scarto: 8, max_x: 624 },
  get: { x: 16, y: 84 },
  ctr: { x: 190, y: 56, w: 260, h: 180 },
  strato: { x: 200, y: 140, w: 240, h: 86 },
  disco: { x: 8, y: 254, w: 624, h: 138 },
  vol: { x0: 180, passo: 112, w: 104, y: 300, h: 80, max: 4 },
  nota: { x: 464, y: 96, max: 150 },
  // vista rete
  host: { x: 168, y: 12, w: 464, h: 380 },
  browser: { x: 184, y: 48, w: 120, h: 52 },
  altro: { x: 8, y: 236, w: 140, h: 72 },
  retep: { x: 380, y: 48, w: 244, h: 332 },
  crm: { x: 440, y: 130, w: 160, h: 60 },
  db: { x: 440, y: 280, w: 160, h: 60 },
  nota_rete: { x: 184, y: 206, max: 176 },
  // vista avvio
  asse: { x0: 150, x1: 620, y: 300, etichette_y: 324 },
  corsia: { db: 132, crm: 232, h: 34 },
  nota_avvio: { x: 16, y: 366, max: 600 },
};
/** Riquadro del volume nello slot i del disco. */
export function riquadroVolume(i) {
  const v = G.vol;
  return { x: v.x0 + i * v.passo, y: v.y, w: v.w, h: v.h };
}
/** I volumi da disegnare: al massimo vol.max, gli orfani più vecchi escono per primi. */
export function volumiVisibili(d) {
  const lista = [...d.volumi];
  while (lista.length > G.vol.max) { const k = lista.findIndex((v) => !v.attaccato); lista.splice(k >= 0 ? k : 0, 1); }
  return lista;
}
/** Centro del pallino j di un lead nello strato scrivibile. */
export function pallinoStrato(j) {
  return { x: G.strato.x + 18 + j * 22, y: G.strato.y + G.strato.h - 20 };
}
/** Tracciato di un lead: dal contatore GET al container e poi allo strato o giù nel volume i. */
export function viaggioLead(dest, j) {
  const a = { x: 120, y: 110 };
  if (dest === null) { const b = pallinoStrato(j); return [{ cubica: [a, { x: 160, y: 60 }, { x: b.x - 20, y: b.y - 80 }, b] }]; }
  const q = riquadroVolume(dest);
  const ingresso = { x: Math.min(Math.max(q.x + q.w / 2, G.ctr.x + 20), G.ctr.x + G.ctr.w - 20), y: G.ctr.y + G.ctr.h };
  const b = { x: q.x + q.w / 2, y: q.y + q.h / 2 };
  return [{ cubica: [a, { x: 160, y: 60 }, { x: ingresso.x, y: ingresso.y - 90 }, ingresso] }, { cubica: [ingresso, { x: ingresso.x, y: ingresso.y + 30 }, { x: b.x, y: b.y - 40 }, b] }];
}
/** Il tubo del montaggio: dal fondo del container al volume i. */
export function tubo(i) {
  const q = riquadroVolume(i);
  const sx = Math.min(Math.max(q.x + q.w / 2, G.ctr.x + 20), G.ctr.x + G.ctr.w - 20);
  return `M${sx},${G.ctr.y + G.ctr.h} C${sx},${G.ctr.y + G.ctr.h + 30} ${q.x + q.w / 2},${q.y - 34} ${q.x + q.w / 2},${q.y}`;
}
/** Carte della striscia dei comandi: le ultime che stanno nella larghezza. */
export function carteStriscia(sc, kit, azioni) {
  const E = sc.etichette;
  const carte = [];
  let x = G.striscia.x;
  const larghe = azioni.map((a) => Math.ceil(kit.larghezzaStimata(E[`azione_${a}`], PX.testo, { grassetto: true }) + 20));
  let inizio = azioni.length;
  let tot = 0;
  while (inizio > 0 && tot + larghe[inizio - 1] + G.striscia.scarto <= G.striscia.max_x - G.striscia.x) { inizio -= 1; tot += larghe[inizio] + G.striscia.scarto; }
  for (let i = inizio; i < azioni.length; i++) { carte.push({ indice: i, azione: azioni[i], x, w: larghe[i], testo: E[`azione_${azioni[i]}`] }); x += larghe[i] + G.striscia.scarto; }
  return carte;
}
/** Punti della vista rete: le porte pubblicate sul bordo della rete e i centri dei servizi. */
export function puntiRete() {
  const p = {
    browser: { x: G.browser.x + G.browser.w, y: G.browser.y + G.browser.h / 2 },
    altro: { x: G.altro.x + G.altro.w, y: G.altro.y + G.altro.h / 2 },
    porta_crm: { x: G.retep.x, y: G.crm.y + G.crm.h / 2 },
    porta_db: { x: G.retep.x, y: G.db.y + G.db.h / 2 },
    bordo_host: { x: G.host.x, y: G.altro.y + G.altro.h / 2 },
    crm: { x: G.crm.x, y: G.crm.y + G.crm.h / 2 },
    db: { x: G.db.x, y: G.db.y + G.db.h / 2 },
    crm_sotto: { x: G.crm.x + G.crm.w / 2, y: G.crm.y + G.crm.h },
    db_sopra: { x: G.db.x + G.db.w / 2, y: G.db.y },
  };
  return p;
}
/** Tracciato di una richiesta della vista rete; ferma = punto dove rimbalza se non arriva. */
export function viaggioRete(c) {
  const p = puntiRete();
  if (c.id === "crm_db") return { segmenti: [{ linea: [p.crm_sotto, p.db_sopra] }], ferma: p.db_sopra };
  const da = p[c.da];
  const porta = c.a === "crm" ? p.porta_crm : p.porta_db;
  const fine = c.a === "crm" ? p.crm : p.db;
  const segmenti = [];
  let partenza = da;
  if (c.da === "altro") { segmenti.push({ linea: [da, p.bordo_host] }); partenza = p.bordo_host; }
  segmenti.push({ cubica: [partenza, { x: partenza.x + 60, y: partenza.y }, { x: porta.x - 60, y: porta.y }, porta] });
  segmenti.push({ linea: [porta, fine] });
  return { segmenti, ferma: porta };
}
/** x di un istante t (secondi) sull'asse della vista avvio. */
export function xTempo(sc, t) {
  const a = G.asse;
  return a.x0 + (t / sc.avvio.fine_s) * (a.x1 - a.x0);
}

/** Etichette fisse di una vista (coordinate, px, riquadro) per il disegno e per le prove geometriche. */
export function geometriaEtichette(sc, kit, vista, s) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  if (vista === "volume") {
    out.push({ id: "get", x: G.get.x, y: G.get.y, anchor: "start", testo: E.get_lead, px: PX.nome, mono: true, grassetto: true });
    out.push({ id: "ctr", x: G.ctr.x + 12, y: G.ctr.y + 26, anchor: "start", testo: riempi(E.container_n, { n: 9 }), px: PX.nome, grassetto: true, riquadro: box(G.ctr) });
    out.push({ id: "strato", x: G.strato.x + 10, y: G.strato.y + 22, anchor: "start", testo: E.strato_scrivibile, px: PX.testo, riquadro: box(G.strato) });
    out.push({ id: "disco", x: G.disco.x + 10, y: G.disco.y + 24, anchor: "start", testo: E.disco, px: PX.nome, grassetto: true, riquadro: box(G.disco) });
    out.push({ id: "cartella", x: G.ctr.x + 12, y: G.ctr.y + 48, anchor: "start", testo: E.cartella_dati, px: PX.testo, mono: true, riquadro: box(G.ctr) });
    const nomi = [sc.parametri.volume_nominato, ...sc.parametri.nomi_anonimi];
    for (let i = 0; i < G.vol.max; i++) {
      const q = riquadroVolume(i);
      const nome = nomi.reduce((a, b) => (kit.larghezzaStimata(b, PX.testo, { mono: true }) > kit.larghezzaStimata(a, PX.testo, { mono: true }) ? b : a));
      out.push({ id: `vol_${i}`, x: q.x + q.w / 2, y: q.y + 34, anchor: "middle", testo: nome, px: PX.testo, mono: true, riquadro: box(q) });
      out.push({ id: `vol_lead_${i}`, x: q.x + q.w / 2, y: q.y + 58, anchor: "middle", testo: plurale(sc.testi, "n_lead", 88), px: PX.testo, grassetto: true, riquadro: box(q) });
      out.push({ id: `orfano_${i}`, x: q.x + q.w / 2, y: q.y - 8, anchor: "middle", testo: E.orfano, px: PX.testo, grassetto: true });
    }
  } else if (vista === "rete") {
    out.push({ id: "host", x: G.host.x + 12, y: G.host.y + 22, anchor: "start", testo: E.tuo_computer, px: PX.nome, grassetto: true });
    out.push({ id: "browser", x: G.browser.x + 10, y: G.browser.y + 34, anchor: "start", testo: E.browser, px: PX.nome, grassetto: true, riquadro: box(G.browser) });
    E.altro_pc.forEach((r, i) => out.push({ id: `altro_${i}`, x: G.altro.x + 10, y: G.altro.y + 30 + i * 20, anchor: "start", testo: r, px: PX.nome, grassetto: i === 0, riquadro: box(G.altro) }));
    out.push({ id: "retep", x: G.retep.x + 12, y: G.retep.y + 22, anchor: "start", testo: E.rete_progetto, px: PX.testo, grassetto: true, riquadro: box(G.retep) });
    out.push({ id: "crm", x: G.crm.x + 12, y: G.crm.y + 26, anchor: "start", testo: E.servizio_crm, px: PX.nome, grassetto: true, riquadro: box(G.crm) });
    out.push({ id: "db", x: G.db.x + 12, y: G.db.y + 26, anchor: "start", testo: E.servizio_db, px: PX.nome, grassetto: true, riquadro: box(G.db) });
    out.push({ id: "crm_porta_int", x: G.crm.x + 12, y: G.crm.y + 48, anchor: "start", testo: sc.porte.interna_crm, px: PX.testo, mono: true, riquadro: box(G.crm) });
    out.push({ id: "db_porta_int", x: G.db.x + 12, y: G.db.y + 48, anchor: "start", testo: sc.porte.interna_db, px: PX.testo, mono: true, riquadro: box(G.db) });
    const p = puntiRete();
    out.push({ id: "nome_db", x: p.crm_sotto.x + 10, y: (p.crm_sotto.y + p.db_sopra.y) / 2 + 5, anchor: "start", testo: sc.porte.nome_db, px: PX.testo, mono: true, grassetto: true, riquadro: { x0: G.crm.x, x1: G.retep.x + G.retep.w, y0: G.crm.y + G.crm.h, y1: G.db.y } });
    const pc = righePorte(sc, s.porta, s.porta_db);
    out.push({ id: "porta_crm", x: G.retep.x - 14, y: p.porta_crm.y - 12, anchor: "end", testo: pc.crm, px: PX.testo, mono: true, grassetto: true });
    out.push({ id: "porta_db", x: G.retep.x - 14, y: p.porta_db.y - 12, anchor: "end", testo: pc.db || E.nessuna_porta, px: PX.testo, mono: !!pc.db, grassetto: true });
  } else {
    out.push({ id: "corsia_db", x: 16, y: G.corsia.db + 6, anchor: "start", testo: E.corsia_db, px: PX.nome, grassetto: true });
    out.push({ id: "corsia_crm", x: 16, y: G.corsia.crm + 6, anchor: "start", testo: E.corsia_crm, px: PX.nome, grassetto: true });
    for (let t = 0; t <= sc.avvio.fine_s; t += sc.avvio.tacca_s) out.push({ id: `tacca_${t}`, x: xTempo(sc, t), y: G.asse.etichette_y, anchor: "middle", testo: riempi(sc.testi.secondi_breve, { n: t }), px: PX.testo });
    out.push({ id: "orologio", x: 16, y: 40, anchor: "start", testo: E.orologio, px: PX.testo, grassetto: true });
  }
  return out;
}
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

  const s = { vista: "volume", comandi: [], montaggio: "nessuno", azioni: [], porta: "tutte", porta_db: "nessuna", attesa: "nessuna", avvio: "nessuno" };
  let dati = inizio(sc, "nessuno");
  let storia = []; // azioni eseguite dall'inizio (striscia)
  let esito = null;

  // ------------------------------------------------ finestra 3: comandi del passo
  const comandi = h("aside", { class: "pannello" });
  const segmento = (etichetta, valori, chiave, su) => h("div", { class: "segmentato", role: "group", "aria-label": etichetta },
    ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, E[`${chiave}_${v}`])));
  const bottone = (testo, su, primario) => h("button", { class: `btn ${primario ? "btn-primario" : ""} cs-bottone`.trim(), onclick: su }, testo);
  const gruppi = {};
  const segMontaggio = segmento(E.gruppo_montaggio, MONTAGGI, "montaggio", (v) => { s.montaggio = v; ricomincia(true); });
  gruppi.montaggio = h("div", {}, h("h4", {}, E.gruppo_montaggio), segMontaggio);
  gruppi.azioni = h("div", {}, h("h4", {}, E.gruppo_azioni), ...AZIONI.map((a) => bottone(E[`azione_${a}`], () => esegui(a), a === "post")), bottone(E.da_capo, () => ricomincia(false)));
  const segPorta = segmento(E.gruppo_porta, PORTE, "porta", (v) => { s.porta = v; disegnaRete(); provaRete(); });
  const segPortaDb = segmento(E.gruppo_porta_db, PORTE_DB, "porta_db", (v) => { s.porta_db = v; disegnaRete(); provaRete(); });
  gruppi.porte = h("div", {}, h("h4", {}, E.gruppo_porta), segPorta, h("h4", {}, E.gruppo_porta_db), segPortaDb, bottone(E.prova_connessioni, () => provaRete(), true));
  const segAttesa = segmento(E.gruppo_attesa, ATTESE, "attesa", (v) => { R.annulla(); s.attesa = v; disegnaAvvio(); aggiornaComandi(); });
  gruppi.avvio_compose = h("div", {}, h("h4", {}, E.gruppo_attesa), segAttesa, bottone(E.compose_up, () => up(), true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...GRUPPI.map((g) => gruppi[g]));

  // ------------------------------------------------ finestra 2: scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const strato = s_("g", {});
  const sopra = s_("g", {});
  const note = s_("g", {});
  S.camera.append(strato, sopra, note);

  // ------------------------------------------------ finestra 4: risultati
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (esito) {
      figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
      for (const blocco of esito.blocchi || []) {
        figli.push(h("h4", {}, blocco.titolo));
        figli.push(h("div", { class: "cs-dettagli" }, ...blocco.righe.map((d) => h("div", { class: d.classe || "" }, d.testo))));
      }
    } else figli.push(h("p", { class: "cs-attesa", "aria-live": "polite" }, E.attesa));
    figli.push(h("div", { class: "cs-pratica" }, h("b", {}, E.pratica_titolo), E.pratica_testo));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (g, v) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(v))));
    premi(segMontaggio, s.montaggio);
    premi(segPorta, s.porta);
    premi(segPortaDb, s.porta_db);
    premi(segAttesa, s.attesa);
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
  }
  const nota = (testo, ruolo, pos) => R.nota(note, { x: pos.x, y: pos.y, testo, ruolo, max: pos.max, grassetto: true, maxRighe: 2 });
  const pulisci = () => { strato.replaceChildren(); sopra.replaceChildren(); note.replaceChildren(); };

  // ------------------------------------------------ vista volume
  let V = null;
  function disegnaVolume() {
    pulisci();
    V = { vista: "volume", vol: {} };
    const geo = geometriaEtichette(sc, kit, "volume", s);
    const lab = (id) => geo.find((e) => e.id === id);
    V.striscia = s_("g", {});
    strato.append(V.striscia);
    const g = lab("get");
    strato.append(tx({ class: "ka-mono", x: g.x, y: g.y, "font-size": g.px, "font-weight": 700, fill: C("dato", "testo") }, g.testo));
    V.numero = tx({ x: g.x, y: g.y + 36, "font-size": PX.numero, "font-weight": 800, fill: C("dato", "testo") }, "0");
    V.unita = tx({ x: g.x, y: g.y + 60, "font-size": PX.testo, "font-weight": 700, fill: C("dato", "testo") }, " ");
    strato.append(V.numero, V.unita);
    const dk = lab("disco");
    strato.append(s_("rect", { x: G.disco.x, y: G.disco.y, width: G.disco.w, height: G.disco.h, rx: 12, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 1.5 }),
      tx({ x: dk.x, y: dk.y, "font-size": dk.px, "font-weight": 800, fill: C("neutro", "testo") }, dk.testo));
    V.tubi = s_("g", {});
    V.volumi = s_("g", {});
    strato.append(V.tubi, V.volumi);
    V.ctr = s_("g", {});
    const c = lab("ctr"), st = lab("strato"), ca = lab("cartella");
    V.ctrFondo = s_("rect", { x: G.ctr.x, y: G.ctr.y, width: G.ctr.w, height: G.ctr.h, rx: 14, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
    V.ctrNome = tx({ x: c.x, y: c.y, "font-size": c.px, "font-weight": 800, fill: C("agente", "testo") }, riempi(E.container_n, { n: dati.numero }));
    V.cartella = tx({ class: "ka-mono", x: ca.x, y: ca.y, "font-size": ca.px, fill: C("tenue") }, ca.testo);
    V.stratoFondo = s_("rect", { x: G.strato.x, y: G.strato.y, width: G.strato.w, height: G.strato.h, rx: 10, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 });
    V.stratoTesto = tx({ x: st.x, y: st.y, "font-size": st.px, fill: C("azione", "testo") }, st.testo);
    V.pallini = s_("g", {});
    V.ctr.append(V.ctrFondo, V.ctrNome, V.cartella, V.stratoFondo, V.stratoTesto, V.pallini);
    strato.append(V.ctr);
    V.gettone = s_("circle", { cx: 0, cy: 0, r: 9, fill: C("azione"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
    R.posiziona(V.gettone, { x: 120, y: 110 });
    sopra.append(V.gettone);
    disegnaDati();
  }
  function disegnaStriscia(evidenzia) {
    const carte = carteStriscia(sc, kit, storia);
    V.striscia.replaceChildren(...carte.map((k) => {
      const ultima = evidenzia && k.indice === storia.length - 1;
      const gc = s_("g", { "data-carta": k.indice });
      gc.append(s_("rect", { x: k.x, y: G.striscia.y, width: k.w, height: G.striscia.h, rx: 14, fill: ultima ? C("azione", "chiaro") : C("carta"), stroke: ultima ? C("azione") : C("linea"), "stroke-width": 2 }),
        tx({ x: k.x + 10, y: G.striscia.y + 19, "font-size": PX.testo, "font-weight": 700, fill: ultima ? C("azione", "testo") : C("tenue") }, k.testo));
      return gc;
    }));
    return V.striscia.lastChild;
  }
  function disegnaDati() {
    V.ctrNome.textContent = riempi(E.container_n, { n: dati.numero });
    const v = attaccato(dati);
    V.stratoFondo.style.setProperty("opacity", "1");
    V.pallini.replaceChildren(...Array.from({ length: Math.min(dati.strato, sc.parametri.lead_visibili) }, (_, j) => { const p = pallinoStrato(j); return s_("circle", { cx: p.x, cy: p.y, r: 9, fill: C("azione"), stroke: C("carta"), "stroke-width": 1.5 }); }));
    V.tubi.replaceChildren();
    V.volumi.replaceChildren();
    V.tubo = null;
    V.vol = {};
    volumiVisibili(dati).forEach((vol, i) => {
      const q = riquadroVolume(i);
      const nominato = vol.tipo === "nominato";
      const ruolo = !vol.attaccato ? "neutro" : nominato ? "ok" : "dato";
      const g = s_("g", { "data-volume": vol.id });
      g.append(s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 16, fill: C(ruolo, "chiaro"), stroke: C(ruolo, ruolo === "neutro" ? "testo" : "tinta"), "stroke-width": 2, "stroke-dasharray": vol.attaccato ? "none" : "6 4" }));
      g.append(s_("ellipse", { cx: q.x + q.w / 2, cy: q.y + 10, rx: q.w / 2 - 6, ry: 6, fill: "none", stroke: C(ruolo, ruolo === "neutro" ? "testo" : "tinta"), "stroke-width": 1.5 }));
      g.append(tx({ class: "ka-mono", x: q.x + q.w / 2, y: q.y + 34, "text-anchor": "middle", "font-size": PX.testo, fill: C(ruolo, "testo") }, vol.id));
      const conta = tx({ x: q.x + q.w / 2, y: q.y + 58, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, plurale(T, "n_lead", vol.lead));
      g.append(conta);
      if (!vol.attaccato) g.append(tx({ x: q.x + q.w / 2, y: q.y - 8, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("neutro", "testo") }, E.orfano));
      V.volumi.append(g);
      if (vol.attaccato) {
        const t = s_("path", { d: tubo(i), fill: "none", stroke: C(ruolo), "stroke-width": 5, "stroke-linecap": "round" });
        V.tubi.append(t);
        V.tubo = t;
      }
      V.vol[vol.id] = { g, conta, i };
    });
    V.stratoFondo.style.setProperty("stroke-dasharray", v ? "6 4" : "none");
    if (!dati.volumi.length) V.volumi.append(tx({ x: G.disco.x + G.disco.w / 2, y: G.vol.y + 40, "text-anchor": "middle", "font-size": PX.testo, fill: C("neutro", "testo") }, E.nessun_volume));
    V.numero.textContent = String(leadVisti(dati));
    V.unita.textContent = plurale(T, "n_lead", leadVisti(dati)).replace(/^\d+\s*/, "");
  }
  function blocchiVolume() {
    const ls = volumeLs(sc, dati);
    return [
      { titolo: E.titolo_yaml, righe: yamlVolume(sc, s.montaggio).map((r) => ({ testo: r })) },
      { titolo: E.titolo_volume_ls, righe: ls.length ? ls.map((x) => ({ testo: x.orfano ? `${x.testo}   ← ${E.orfano}` : x.testo, classe: x.orfano ? "cs-grigio" : "" })) : [{ testo: E.nessun_volume, classe: "cs-grigio" }] },
    ];
  }
  async function esegui(azione) {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    if (!V || V.vista !== "volume") disegnaVolume();
    note.replaceChildren();
    disegnaDati();
    const prima = leadVisti(dati);
    const { d, ev } = applicaAzione(sc, dati, azione);
    storia = [...storia, azione];
    const carta = disegnaStriscia(true);
    esito = null;
    disegnaDestra();
    if (carta) await R.pulsa(carta, { scala: 1.08 });
    if (via()) return false;
    if (azione === "post") {
      const v = attaccato(dati);
      const i = v ? volumiVisibili(dati).indexOf(v) : null;
      const tr = kit.tracciato(viaggioLead(i, Math.min(dati.strato, sc.parametri.lead_visibili - 1)));
      R.posiziona(V.gettone, tr.inizio);
      V.gettone.setAttribute("opacity", "1");
      if (!(await R.viaggia(V.gettone, tr))) return false;
      V.gettone.setAttribute("opacity", "0");
      dati = d;
      disegnaDati();
      if (v) await R.pulsa(V.vol[v.id].g, { scala: 1.06 });
      if (via()) return false;
    } else if (azione === "restart") {
      if (!(await R.anima(V.ctr, [{ opacity: 1 }, { opacity: 0.25 }, { opacity: 0.25 }, { opacity: 1 }], { durata: D.lunga * 1.4, curva: kit.CURVE.lineare, mantieni: false }))) return false;
      dati = d;
      disegnaDati();
    } else {
      // il container crolla con il suo strato; i volumi restano sul disco
      if (V.tubo) await R.traccia(V.tubo, 260, { inverso: true, durata: D.media });
      if (via()) return false;
      await R.scuoti(V.ctr);
      if (via()) return false;
      if (!(await R.anima(V.ctr, [{ opacity: 1, transform: "translate(0px, 0px)" }, { opacity: 0, transform: "translate(0px, 30px)" }], { durata: D.lunga, curva: kit.CURVE.esce }))) return false;
      if (ev.cancellato && V.vol[ev.cancellato]) {
        const vg = V.vol[ev.cancellato].g;
        await R.scuoti(vg);
        if (via()) return false;
        if (!(await R.anima(vg, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }))) return false;
      }
      dati = d;
      disegnaDati();
      if (ev.orfano && V.vol[ev.orfano]) R.pulsa(V.vol[ev.orfano].g, { scala: 1.05 });
      if (!(await R.anima(V.ctr, [{ opacity: 0, transform: "translate(0px, -40px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.lunga, curva: kit.CURVE.rimbalzo }))) return false;
      if (V.tubo) await R.traccia(V.tubo, 260, { durata: D.media });
      if (via()) return false;
    }
    const dopo = leadVisti(dati);
    if (!(await R.contatore(V.numero, prima, dopo, { durata: D.lunga }))) return false;
    if (prima !== dopo) R.pulsa(V.numero, { scala: 1.2 });
    const n = notaDopo(prima, dopo, azione);
    if (n) await nota(n.chiave === "nota_persi" ? riempi(T.nota_persi, { lead: plurale(T, "n_lead", n.persi) }) : T[n.chiave], n.classe, G.nota).comparsa;
    if (via()) return false;
    esito = { testo: esitoAzione(sc, dati, ev), classe: dopo < prima ? "male" : ev.orfano ? "avviso" : "ok", blocchi: blocchiVolume() };
    disegnaDestra();
    return true;
  }
  function ricomincia(cambioMontaggio) {
    R.annulla();
    dati = simula(sc, s.montaggio, s.azioni);
    storia = [...s.azioni];
    disegnaVolume();
    disegnaStriscia(false);
    aggiornaComandi();
    esito = cambioMontaggio ? { testo: riempi(T.montaggio_cambiato, { montaggio: E[`montaggio_${s.montaggio}`] }), classe: "neutro", blocchi: blocchiVolume() } : null;
    disegnaDestra();
  }

  // ------------------------------------------------ vista rete
  function disegnaRete() {
    pulisci();
    aggiornaComandi();
    V = { vista: "rete" };
    const geo = geometriaEtichette(sc, kit, "rete", s);
    const lab = (id) => geo.find((e) => e.id === id);
    const scrivi = (id, o = {}) => { const e = lab(id); return tx({ class: e.mono ? "ka-mono" : null, x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: o.colore || C("inchiostro") }, e.testo); };
    strato.append(s_("rect", { x: G.host.x, y: G.host.y, width: G.host.w, height: G.host.h, rx: 16, fill: C("carta"), stroke: C("tenue"), "stroke-width": 2 }), scrivi("host", { colore: C("tenue") }));
    strato.append(s_("rect", { x: G.browser.x, y: G.browser.y, width: G.browser.w, height: G.browser.h, rx: 12, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 }), scrivi("browser", { colore: C("agente", "testo") }));
    strato.append(s_("rect", { x: G.altro.x, y: G.altro.y, width: G.altro.w, height: G.altro.h, rx: 12, fill: C("neutro", "chiaro"), stroke: C("neutro", "testo"), "stroke-width": 2 }));
    geo.filter((e) => e.id.startsWith("altro_")).forEach((e) => strato.append(scrivi(e.id, { colore: C("neutro", "testo") })));
    strato.append(s_("rect", { x: G.retep.x, y: G.retep.y, width: G.retep.w, height: G.retep.h, rx: 16, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2, "stroke-dasharray": "8 5" }), scrivi("retep", { colore: C("dato", "testo") }));
    const p = puntiRete();
    V.linkInterno = s_("line", { x1: p.crm_sotto.x, y1: p.crm_sotto.y, x2: p.db_sopra.x, y2: p.db_sopra.y, stroke: C("dato"), "stroke-width": 3, "stroke-dasharray": "6 5" });
    strato.append(V.linkInterno, scrivi("nome_db", { colore: C("dato", "testo") }));
    for (const id of ["crm", "db"]) {
      strato.append(s_("rect", { x: G[id].x, y: G[id].y, width: G[id].w, height: G[id].h, rx: 12, fill: C("carta"), stroke: C(id === "crm" ? "agente" : "identita_3"), "stroke-width": 2.5 }),
        scrivi(id, { colore: C(id === "crm" ? "agente" : "identita_3", "testo") }), scrivi(`${id}_porta_int`, { colore: C("tenue") }));
    }
    const pc = righePorte(sc, s.porta, s.porta_db);
    V.porte = {};
    for (const [id, aperta, ruolo] of [["crm", true, s.porta === "locale" ? "ok" : "avviso"], ["db", !!pc.db, pc.db ? "errore" : "neutro"]]) {
      const pt = p[`porta_${id}`];
      const g = s_("g", {});
      g.append(s_("rect", { x: pt.x - 9, y: pt.y - 16, width: 18, height: 32, rx: 5, fill: aperta ? C(ruolo) : C("neutro", "chiaro"), stroke: C(aperta ? ruolo : "neutro", "testo"), "stroke-width": 2 }));
      if (!aperta) g.append(s_("path", { d: `M${pt.x - 5},${pt.y - 6} L${pt.x + 5},${pt.y + 6} M${pt.x + 5},${pt.y - 6} L${pt.x - 5},${pt.y + 6}`, stroke: C("neutro", "testo"), "stroke-width": 2.5 }));
      strato.append(g, scrivi(`porta_${id}`, { colore: C(ruolo, "testo") }));
      V.porte[id] = g;
    }
    V.gettone = s_("g", { opacity: 0 });
    V.gettoneFondo = s_("rect", { x: -11, y: -9, width: 22, height: 18, rx: 6, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
    V.gettone.append(V.gettoneFondo);
    R.posiziona(V.gettone, p.browser);
    sopra.append(V.gettone);
  }
  async function provaRete() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    if (!V || V.vista !== "rete") disegnaRete();
    note.replaceChildren();
    esito = null;
    disegnaDestra();
    const lista = connessioni(sc, s.porta, s.porta_db);
    const righe = [];
    for (const c of lista) {
      const t = viaggioRete(c);
      const tratti = t.segmenti.map((x) => kit.tracciato([x]));
      V.gettoneFondo.style.setProperty("fill", C("azione"));
      R.posiziona(V.gettone, tratti[0].inizio);
      V.gettone.setAttribute("opacity", "1");
      const n = tratti.length;
      for (let k = 0; k < n - 1; k++) if (!(await R.viaggia(V.gettone, tratti[k]))) return false;
      if (c.arriva) {
        if (!(await R.viaggia(V.gettone, tratti[n - 1]))) return false;
        V.gettoneFondo.style.setProperty("fill", C(c.avviso ? "avviso" : "ok", c.avviso ? "tinta" : "testo"));
        await R.pulsa(V.gettone, { scala: 1.3 });
        if (via()) return false;
      } else {
        // la richiesta arriva alla porta chiusa (o riservata a localhost) e torna indietro
        const ultimo = n >= 2 ? tratti[n - 2] : tratti[0];
        if (!(await R.rimbalza(V.gettone, ultimo, { fino: 1, ritorno: 0.6, suUrto: () => { V.gettoneFondo.style.setProperty("fill", C("errore", "testo")); R.scuoti(V.porte[c.a]); } }))) return false;
      }
      V.gettone.setAttribute("opacity", "0");
      righe.push({ testo: T[`conn_${c.id}_${c.arriva ? "si" : "no"}`], classe: !c.arriva ? "cs-grigio" : c.avviso ? "cs-rosso" : "cs-verde" });
      if (!(await R.attendi(D.breve))) return false;
    }
    const aperte = lista.filter((c) => c.avviso).length;
    await nota(aperte ? T.nota_aperta : T.nota_solo_tu, aperte ? "avviso" : "ok", G.nota_rete).comparsa;
    if (via()) return false;
    const pc = righePorte(sc, s.porta, s.porta_db);
    esito = {
      testo: aperte ? plurale(T, "esito_rete_aperta", aperte) : T.esito_rete_chiusa, classe: aperte ? "avviso" : "ok",
      blocchi: [{ titolo: E.titolo_connessioni, righe }, { titolo: E.titolo_yaml, righe: [...sc.yaml_porte.crm.map((r) => riempi(r, { porta_crm: pc.crm })), ...sc.yaml_porte.db[s.porta_db]].map((r) => ({ testo: r })) }],
    };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista avvio
  function disegnaAvvio() {
    pulisci();
    V = { vista: "avvio" };
    const geo = geometriaEtichette(sc, kit, "avvio", s);
    for (const e of geo) strato.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: e.id.startsWith("tacca") ? C("tenue") : C("inchiostro") }, e.testo));
    const a = G.asse;
    strato.append(s_("line", { x1: a.x0, x2: a.x1, y1: a.y, y2: a.y, stroke: C("linea"), "stroke-width": 3 }));
    for (let t = 0; t <= sc.avvio.fine_s; t += sc.avvio.tacca_s) strato.append(s_("line", { x1: xTempo(sc, t), x2: xTempo(sc, t), y1: a.y - 6, y2: a.y + 6, stroke: C("linea"), "stroke-width": 2 }));
    for (const k of ["db", "crm"]) strato.append(s_("rect", { x: a.x0, y: G.corsia[k] - G.corsia.h / 2, width: a.x1 - a.x0, height: G.corsia.h, rx: 8, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1 }));
    V.barre = s_("g", {});
    V.controlli = s_("g", {});
    strato.append(V.barre, V.controlli);
    V.cursore = s_("line", { x1: a.x0, x2: a.x0, y1: 70, y2: a.y, stroke: C("agente", "testo"), "stroke-width": 2.5 });
    V.orologio = tx({ x: 16, y: 72, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, riempi(T.secondi_breve, { n: 0 }));
    strato.append(V.cursore, V.orologio);
    V.gettone = s_("rect", { x: -10, y: -8, width: 20, height: 16, rx: 5, fill: C("azione"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
    R.posiziona(V.gettone, { x: a.x0, y: G.corsia.crm });
    sopra.append(V.gettone);
  }
  function barra(k, t0, t1, ruolo, testo) {
    const y = G.corsia[k] - G.corsia.h / 2 + 4;
    const g = s_("g", {});
    const x0 = xTempo(sc, t0);
    const r = s_("rect", { x: x0, y, width: Math.max(1, xTempo(sc, t1) - x0), height: G.corsia.h - 8, rx: 6, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 });
    g.append(r);
    if (testo) g.append(tx({ x: x0 + 8, y: y + 19, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, testo));
    V.barre.append(g);
    return { g, r, x0 };
  }
  async function up() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    disegnaAvvio();
    aggiornaComandi();
    esito = null;
    disegnaDestra();
    const av = avvio(sc, s.attesa);
    const passoMs = D.pausa; // un secondo della linea del tempo
    const allunga = (b, t) => b.r.setAttribute("width", String(Math.max(1, xTempo(sc, t) - b.x0)));
    const dbAvvio = barra("db", 0, 0, "neutro", E.db_avvio);
    let dbPronto = null, crm = null;
    for (let t = 1; t <= av.fine; t++) {
      if (!(await R.anima(V.cursore, [{ transform: `translate(${xTempo(sc, t) - G.asse.x0}px, 0px)` }], { durata: passoMs, curva: kit.CURVE.lineare }))) return false;
      V.orologio.textContent = riempi(T.secondi_breve, { n: t });
      if (t <= av.db_pronto) allunga(dbAvvio, t);
      if (t === av.db_pronto) { dbPronto = barra("db", t, t, "ok", E.db_pronto); R.pulsa(dbPronto.g, { scala: 1.05 }); }
      if (dbPronto && t > av.db_pronto) allunga(dbPronto, t);
      const ctl = av.controlli.find((c) => c.t === t);
      if (ctl) {
        const cx = xTempo(sc, t), cy = G.corsia.db - G.corsia.h / 2 - 12;
        const pal = s_("circle", { cx, cy, r: 7, fill: C(ctl.pronto ? "ok" : "errore", "testo") });
        V.controlli.append(pal);
        R.pulsa(pal, { scala: 1.5 });
      }
      if (t === av.partenza) {
        crm = barra("crm", t, t, "agente", E.crm_parte);
        // il CRM prova subito a collegarsi a db:5432
        const da = { x: xTempo(sc, t) + 6, y: G.corsia.crm - G.corsia.h / 2 };
        const a = { x: xTempo(sc, t) + 6, y: G.corsia.db + G.corsia.h / 2 };
        const tr = kit.tracciato([{ linea: [da, a] }]);
        R.posiziona(V.gettone, da);
        V.gettone.setAttribute("opacity", "1");
        if (av.collegato) {
          if (!(await R.viaggia(V.gettone, tr, { durata: D.viaggio * 0.6 }))) return false;
          V.gettone.style.setProperty("fill", C("ok", "testo"));
          await R.pulsa(V.gettone, { scala: 1.3 });
          if (via()) return false;
          crm.r.style.setProperty("fill", C("ok", "chiaro"));
          crm.r.style.setProperty("stroke", C("ok"));
        } else {
          if (!(await R.rimbalza(V.gettone, tr, { fino: 1, durata: D.viaggio * 0.6, suUrto: () => V.gettone.style.setProperty("fill", C("errore", "testo")) }))) return false;
          crm.r.style.setProperty("fill", C("errore", "chiaro"));
          crm.r.style.setProperty("stroke", C("errore"));
          crm.g.lastChild.textContent = E.crm_fermo;
          crm.g.lastChild.style.setProperty("fill", C("errore", "testo"));
          await R.scuoti(crm.g);
          if (via()) return false;
        }
        V.gettone.setAttribute("opacity", "0");
      }
      if (crm && av.collegato && t > av.partenza) allunga(crm, t);
    }
    await nota(av.collegato ? riempi(T.nota_collegato, { t: av.partenza }) : riempi(T.nota_fermo, { t: av.partenza, pronto: av.db_pronto }), av.collegato ? "ok" : "errore", G.nota_avvio).comparsa;
    if (via()) return false;
    esito = {
      testo: av.collegato ? riempi(T.esito_avvio_ok, { t: av.partenza }) : riempi(T.esito_avvio_ko, { t: av.partenza, pronto: av.db_pronto }), classe: av.collegato ? "ok" : "male",
      blocchi: [{ titolo: E.titolo_yaml, righe: sc.yaml_avvio[s.attesa].map((r) => ({ testo: r })) }],
    };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ stato del passo
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!MONTAGGI.includes(nuovo.montaggio)) throw new Error(`stato_animazione: montaggio sconosciuto «${nuovo.montaggio}»`);
    if (!Array.isArray(nuovo.azioni) || nuovo.azioni.some((a) => !AZIONI.includes(a))) throw new Error("stato_animazione: azioni non valide");
    if (!PORTE.includes(nuovo.porta) || !PORTE_DB.includes(nuovo.porta_db)) throw new Error("stato_animazione: porte non valide");
    if (!ATTESE.includes(nuovo.attesa)) throw new Error(`stato_animazione: attesa sconosciuta «${nuovo.attesa}»`);
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((g) => !GRUPPI.includes(g))) throw new Error(`stato_animazione: comandi ammessi ${GRUPPI.join(", ")}`);
    R.annulla();
    Object.assign(s, nuovo, { azioni: [...nuovo.azioni], comandi: [...nuovo.comandi] });
    esito = null;
    aggiornaComandi();
    disegnaDestra();
    if (s.vista === "volume") { ricomincia(false); return; }
    if (s.vista === "rete") { disegnaRete(); if (s.avvio === "prova") provaRete(); return; }
    disegnaAvvio();
    if (s.avvio === "up") up();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, esegui, provaRete, up, dati: () => dati, esito: () => esito },
  };
}
