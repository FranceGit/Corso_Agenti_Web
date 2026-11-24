// Lezione interattiva PO3.2 «Richiesta e dato salvato; chi scrive che cosa nel progetto» (approfondimento B di O3),
// scritta con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Il CRM è quello
// aziendale inventato per il corso. Vista «contratto» (a schermo «Il lead»): il lead si compone campo per campo a
// sinistra e parte verso la pagina del CRM, il server e i dati salvati. Pagina e server lo controllano con lo schema
// della richiesta (il server anche con una copia riscritta a mano, comando secondario): dove il lead si ferma torna
// indietro e i campi sbagliati diventano rossi, con il perché in basso; quando passa compare il dato salvato (id deciso
// dal server, campi oscurati se chi legge non può vederli) e lo storico cresce di una voce. Vista «squadra»: sette
// compiti da affidare ai ruoli degli agenti che hanno scritto il progetto; frecce verdi dentro il confine del ruolo,
// rosse tratteggiate fuori; il contatore conta i compiti nel confine giusto. Testi e dati dallo scenario.

const COMPONENTE = "contratto_parti";
const VISTE = ["contratto", "squadra"];
const GRUPPI = { vista: "tutte", campi: "contratto", canale: "contratto", copia: "contratto", riservato: "contratto", invia: "contratto", compiti: "squadra" };
const PX = { titolo: 14, nome: 15, testo: 14 };

/** Geometria (unità di viewBox): una composizione 640x400, testo >= 13 px dalla colonna più stretta misurata (611 px). */
export const GEO = {
  vb: { w: 640, h: 400 },
  titolo: { x: 12, y: 22 },
  scheda: { x: 12, y: 32, w: 184, h: 272, intestazione_y: 52, righe_y0: 64, passo: 39 },
  parti: { modulo: { x: 204, w: 108 }, api: { x: 320, w: 124 }, database: { x: 456, w: 172 }, y: 60, h: 120 },
  binario: { y: 140 },
  risorsa: { x: 208, y: 192, w: 236, h: 112 },
  db_extra: { x: 456, y: 192, w: 172, h: 112 },
  banda: { x: 12, y: 312, w: 616, h: 84 },
  ruoli: { x: 12, w: 160, y0: 44, passo: 52, h: 42 },
  repo: { x: 296, w: 332, y: 34, h: 214, colonne: 1, zona_w: 196, zona_h: 20, zona_y0: 62, zona_passo: 23.5 },
  framework: { x: 296, w: 332, y: 256, h: 50, zona_w: 152 },
};

const STILE = `
.lz-${COMPONENTE} .cp-gruppo { margin: 6px 0 10px; }
.lz-${COMPONENTE} .cp-gruppo.cp-azione { position: sticky; bottom: 0; z-index: 1; background: var(--ka-carta); padding: 6px 0 2px; margin-bottom: 0; }
.lz-${COMPONENTE} .cp-gruppo h4 { margin: 0 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--ka-tenue); }
.lz-${COMPONENTE} .cp-altri { margin-top: 10px; border-top: 1px dashed var(--ka-linea); padding-top: 6px; }
.lz-${COMPONENTE} .cp-altri summary { cursor: pointer; font-size: 14px; color: var(--ka-tenue); font-weight: 600; }
.lz-${COMPONENTE} .cp-altri .cp-gruppo { opacity: .8; }
.lz-${COMPONENTE} .cp-campo { display: grid; gap: 2px; margin: 4px 0; font-size: 14px; }
.lz-${COMPONENTE} .cp-campo span { font-family: var(--mono, monospace); font-size: 13px; color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .cp-compito { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .cp-bottone { margin-top: 4px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .cp-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .cp-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .cp-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cp-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .cp-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .cp-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .cp-elenco { margin: 6px 0; padding-left: 18px; font-size: 14px; display: grid; gap: 3px; }
.lz-${COMPONENTE} .cp-regole { margin: 6px 0; padding: 8px 10px; background: var(--ka-inchiostro); color: var(--ka-linea-chiaro); border-radius: 10px; font-family: var(--mono, monospace); font-size: 13px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .cp-glossario { margin: 6px 0; padding: 0; list-style: none; display: grid; gap: 4px; font-size: 14px; }
.lz-${COMPONENTE} .cp-glossario b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .cp-nota { font-size: 14px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .cp-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .cp-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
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
const CAMPI = (sc) => sc.campi_richiesta.map((c) => c.campo);

/** Valore di una variante: null = campo assente, {ripeti, volte} = stringa ripetuta, {it, en} già risolto. */
function valore(v) {
  if (v && typeof v === "object" && "ripeti" in v) return v.ripeti.repeat(v.volte);
  return v;
}
/** Il corpo JSON della richiesta composta nei comandi (i campi assenti non compaiono). */
export function corpo(sc, s) {
  const out = {};
  for (const c of sc.campi_richiesta) {
    const v = trova(c.varianti, s.richiesta[c.campo], `variante di ${c.campo}`);
    if (v.valore !== null) out[c.campo] = valore(v.valore);
  }
  const e = trova(sc.extra, s.richiesta.extra, "campo in più");
  if (e.campo) out[e.campo] = valore(e.valore);
  return out;
}
const FORMATI = { uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ };
/** Validazione con il sottoinsieme di JSON Schema usato dallo schema (required, type, format, min/maxLength, pattern, additionalProperties). */
export function valida(schema, dati, T) {
  const errori = [];
  for (const r of schema.required || []) if (!(r in dati)) errori.push({ campo: r, regola: "required", testo: riempi(T.err_required, { campo: r }) });
  for (const [k, v] of Object.entries(dati)) {
    const p = (schema.properties || {})[k];
    if (!p) { if (schema.additionalProperties === false) errori.push({ campo: k, regola: "additional", testo: riempi(T.err_additional, { campo: k }) }); continue; }
    const tipi = Array.isArray(p.type) ? p.type : [p.type];
    if (v === null) { if (!tipi.includes("null")) errori.push({ campo: k, regola: "type", testo: riempi(T.err_type, { campo: k, tipo: tipi.join("|") }) }); continue; }
    if (typeof v !== "string") { errori.push({ campo: k, regola: "type", testo: riempi(T.err_type, { campo: k, tipo: tipi.join("|") }) }); continue; }
    if (p.format && FORMATI[p.format] && !FORMATI[p.format].test(v)) errori.push({ campo: k, regola: "format", testo: riempi(T.err_format, { campo: k, formato: p.format }) });
    if (p.minLength !== undefined && v.length < p.minLength) errori.push({ campo: k, regola: "minLength", testo: riempi(T.err_minLength, { campo: k, n: p.minLength }) });
    if (p.maxLength !== undefined && v.length > p.maxLength) errori.push({ campo: k, regola: "maxLength", testo: riempi(T.err_maxLength, { campo: k, n: p.maxLength }) });
    if (p.pattern && !new RegExp(p.pattern).test(v)) errori.push({ campo: k, regola: "pattern", testo: riempi(T.err_pattern, { campo: k }) });
  }
  return errori;
}
/** Le regole della «copia a mano»: solo alcuni obbligatori e un controllo di contenuto (deriva rispetto allo schema). */
export function validaCopia(sc, dati, T) {
  const errori = [];
  for (const r of sc.copia_a_mano.obbligatori) if (!(r in dati) || dati[r] === "") errori.push({ campo: r, regola: "required", testo: riempi(T.err_required, { campo: r }) });
  for (const [k, segno] of Object.entries(sc.copia_a_mano.contiene)) if (k in dati && !String(dati[k]).includes(segno)) errori.push({ campo: k, regola: "contiene", testo: riempi(T.err_contiene, { campo: k, segno }) });
  return errori;
}
/**
 * Il viaggio della richiesta: dove si ferma (modulo, api) o se viene salvata, con quali errori, la risorsa salvata e le
 * note. tipo: respinta_modulo, respinta_api, salvata, fuori_contratto.
 */
export function viaggio(sc, s) {
  const T = sc.testi;
  const dati = corpo(sc, s);
  const errSchema = valida(sc.schema_richiesta, dati, T);
  let tipo, errori, fermata;
  if (s.canale === "modulo" && errSchema.length) { tipo = "respinta_modulo"; errori = errSchema; fermata = "modulo"; }
  else {
    const errApi = s.copia_a_mano ? validaCopia(sc, dati, T) : errSchema;
    if (errApi.length) { tipo = "respinta_api"; errori = errApi; fermata = "api"; }
    else if (errSchema.length) { tipo = "fuori_contratto"; errori = errSchema; fermata = null; }
    else { tipo = "salvata"; errori = []; fermata = null; }
  }
  const salvata = tipo === "salvata" || tipo === "fuori_contratto";
  let risorsa = null;
  const note = [];
  if (salvata) {
    const idClient = "id" in dati;
    risorsa = { id: idClient ? dati.id : sc.id_server, ...dati };
    if (s.riservato) { for (const k of sc.oscurati) risorsa[k] = null; note.push(T.nota_oscurati); }
    note.push(idClient ? T.nota_id_client : T.nota_id_server);
    const errRisorsa = valida(sc.schema_risorsa, risorsa, T);
    if (errRisorsa.length) note.push(riempi(T.nota_risorsa_rotta, { errori: errRisorsa.map((e) => e.testo).join("; ") }));
    if (tipo === "fuori_contratto") note.unshift(T.nota_deriva);
  }
  const n = errori.length;
  const testo = tipo === "salvata" ? T.esito_salvata : plurale(T, `esito_${tipo}`, n);
  const classe = tipo === "salvata" ? "ok" : tipo === "fuori_contratto" ? "male" : "avviso";
  const breve = { respinta_modulo: T.ferma_modulo, respinta_api: T.ferma_api, salvata: T.salvata, fuori_contratto: T.salvata_rotta }[tipo];
  const didascalia = n ? (n === 1 ? errori[0].testo : plurale(T, "altre", n - 1, { testo: errori[0].testo })) : null;
  return { tipo, fermata, errori, campi: [...new Set(errori.map((e) => e.campo))], salvata, risorsa, note, testo, classe, breve, didascalia, dati };
}
/** Esito di un compito affidato a un ruolo (o alla scelta «sposta»): ok, fuori, posto, sposta, sposta_no. */
export function esitoCompito(sc, compitoId, ruoloId, n) {
  const T = sc.testi;
  const c = trova(sc.compiti, compitoId, "compito");
  const zona = trova(sc.zone, c.zona, "zona");
  const nomeRuolo = (id) => trova(sc.ruoli, id, "ruolo").nome;
  if (ruoloId === sc.sposta.id) {
    if (zona.repo === "framework") return { esito: "ok", tipo: "sposta", testo: riempi(T.esito_sposta, { n }), breve: T.breve_ok };
    return { esito: "fuori", tipo: "sposta_no", testo: riempi(T.esito_sposta_no, { n, proprietario: nomeRuolo(c.proprietario) }), breve: T.breve_fuori, proprietario: c.proprietario };
  }
  const ruolo = trova(sc.ruoli, ruoloId, "ruolo");
  if (zona.repo === "framework") return { esito: "posto", tipo: "posto", testo: riempi(T.esito_posto, { n }), breve: T.breve_posto };
  if (ruolo.scrive.includes(c.zona)) return { esito: "ok", tipo: "ok", testo: riempi(T.esito_ok, { n, ruolo: ruolo.nome, zona: zona.nome }), breve: T.breve_ok };
  const nota = (c.note && c.note[ruoloId]) || "";
  return { esito: "fuori", tipo: "fuori", testo: riempi(T.esito_fuori, { n, ruolo: ruolo.nome, zona: zona.nome, proprietario: c.proprietario ? nomeRuolo(c.proprietario) : "—", nota }).trim(), breve: T.breve_fuori, proprietario: c.proprietario };
}
/** Punteggio della squadra: compiti nel perimetro giusto su tutti i compiti (anche quelli ancora da assegnare). */
export function punteggio(sc, assegnazioni) {
  const giuste = sc.compiti.filter((c, i) => assegnazioni[c.id] && esitoCompito(sc, c.id, assegnazioni[c.id], i + 1).esito === "ok").length;
  return { giuste, totale: sc.compiti.length, testo: plurale(sc.testi, "punteggio", giuste, { tot: sc.compiti.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

const parte = (id) => { const p = GEO.parti[id]; return { x: p.x, y: GEO.parti.y, w: p.w, h: GEO.parti.h }; };
export const riquadroParte = parte;
/** Tracciato della busta: dalla scheda al database, attraverso il modulo o saltandolo (chiamata diretta). */
export function tracciatoBusta(canale) {
  const g = GEO;
  const y = g.binario.y;
  const a = { x: g.scheda.x + g.scheda.w, y };
  const m = parte("modulo"), api = parte("api"), db = parte("database");
  const fine = { x: db.x + 60, y };
  if (canale === "diretta") return [{ cubica: [a, { x: a.x + 30, y: y - 120 }, { x: api.x - 40, y: y - 120 }, { x: api.x, y }] }, { linea: [{ x: api.x, y }, fine] }];
  return [{ linea: [a, { x: m.x + m.w / 2, y }] }, { linea: [{ x: m.x + m.w / 2, y }, { x: api.x + api.w / 2, y }] }, { linea: [{ x: api.x + api.w / 2, y }, fine] }];
}
/** Frazione del tracciato a cui sta il centro di una parte (dove la busta si ferma o rimbalza). */
export function frazioneParte(kit, canale, id) {
  const tr = kit.tracciato(tracciatoBusta(canale));
  const p = parte(id);
  const xc = p.x + p.w / 2;
  let best = 0, d = Infinity;
  for (let k = 0; k <= 200; k++) { const q = tr.punto(k / 200); const dd = Math.abs(q.x - xc) + Math.abs(q.y - GEO.binario.y); if (dd < d) { d = dd; best = k / 200; } }
  return best;
}
export function riquadroRuolo(i) { const r = GEO.ruoli; return { x: r.x, y: r.y0 + i * r.passo, w: r.w, h: r.h }; }
export function riquadroZona(sc, id) {
  const z = trova(sc.zone, id, "zona");
  const g = GEO;
  if (z.repo === "framework") return { x: g.framework.x + 12, y: g.framework.y + 12, w: g.framework.zona_w, h: g.framework.h - 24 };
  const k = sc.zone.filter((x) => x.repo === "prodotto").indexOf(z);
  return { x: g.repo.x + 12 + (k % g.repo.colonne) * (g.repo.zona_w + 8), y: g.repo.zona_y0 + Math.floor(k / g.repo.colonne) * g.repo.zona_passo, w: g.repo.zona_w, h: g.repo.zona_h };
}
/** Freccia da un ruolo a una zona (segmenti per kit.tracciato), con un piccolo scarto verticale per il compito k. */
export function freccia(sc, ruoloId, zonaId, k) {
  const z = riquadroZona(sc, zonaId);
  if (ruoloId === sc.sposta.id) {
    // «sposta»: la freccia parte dalla cartella del compito e va verso il progetto del CRM
    const a = { x: z.x + z.w, y: z.y + z.h / 2 };
    const b = { x: z.x + z.w + 40, y: GEO.repo.y + GEO.repo.h };
    return [{ cubica: [a, { x: a.x + 30, y: a.y }, { x: b.x, y: b.y + 20 }, b] }];
  }
  const i = sc.ruoli.findIndex((r) => r.id === ruoloId);
  const r = riquadroRuolo(i);
  const a = { x: r.x + r.w, y: r.y + r.h / 2 - 8 + (k % 4) * 5 };
  const b = { x: z.x, y: z.y + z.h / 2 - 3 + (k % 3) * 3 };
  return [{ cubica: [a, { x: a.x + 60, y: a.y }, { x: b.x - 60, y: b.y }, b] }];
}
/** Etichette fisse (per il disegno e le prove dei bordi). */
export function etichetteScena(sc, kit, vista) {
  const E = sc.etichette;
  const g = GEO;
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  const out = [{ id: "titolo", x: g.titolo.x, y: g.titolo.y, testo: E[`titolo_scena_${vista}`], px: PX.titolo, grassetto: true, riquadro: { x0: 0, x1: vista === "squadra" ? 400 : g.vb.w, y0: 0, y1: 30 } }];
  if (vista === "contratto") {
    const rs = box({ x: g.scheda.x, y: g.scheda.y, w: g.scheda.w, h: g.scheda.h });
    out.push({ id: "richiesta", x: g.scheda.x + 10, y: g.scheda.intestazione_y, testo: E.richiesta_scena, px: PX.nome, grassetto: true, mono: true, riquadro: rs });
    const campi = [...sc.campi_richiesta.map((c) => ({ nome: c.campo, varianti: c.varianti.map((v) => v.breve) })), { nome: E.campo_extra, varianti: sc.extra.map((e) => e.breve) }];
    campi.forEach((c, i) => {
      const y = g.scheda.righe_y0 + i * g.scheda.passo;
      out.push({ id: `campo_${i}`, x: g.scheda.x + 26, y: y + 14, testo: c.nome, px: PX.testo, grassetto: true, mono: i < sc.campi_richiesta.length, riquadro: rs });
      for (const v of c.varianti) out.push({ id: `valore_${i}_${v}`, x: g.scheda.x + 26, y: y + 32, testo: v, px: PX.testo, riquadro: rs, alternativa: `valore_${i}` });
    });
    for (const [id, nome, strumenti] of [["modulo", E.parte_modulo, [E.strumento_modulo]], ["api", E.parte_api, [E.strumento_api, E.strumento_api_copia]], ["database", E.parte_database, [E.strumento_database]]]) {
      const r = parte(id);
      out.push({ id: `parte_${id}`, x: r.x + r.w / 2, y: r.y + 20, anchor: "middle", testo: nome, px: PX.testo, grassetto: true, riquadro: box(r) });
      for (const t of strumenti) out.push({ id: `strumento_${id}_${t}`, x: r.x + r.w / 2, y: r.y + 38, anchor: "middle", testo: t, px: PX.testo, riquadro: box(r), alternativa: `strumento_${id}` });
    }
    const rr = box(g.risorsa);
    out.push({ id: "risposta", x: g.risorsa.x + 10, y: g.risorsa.y + 20, testo: E.risposta_201, px: PX.testo, grassetto: true, riquadro: rr });
    const rdb = box(g.db_extra);
    out.push({ id: "timeline", x: g.db_extra.x + 10, y: g.db_extra.y + 44, testo: E.timeline, px: PX.testo, grassetto: true, riquadro: rdb });
    out.push({ id: "solo_db", x: g.db_extra.x + 10, y: g.db_extra.y + 82, testo: E.solo_db, px: PX.testo, grassetto: true, riquadro: rdb });
  } else {
    sc.ruoli.forEach((r, i) => { const q = riquadroRuolo(i); out.push({ id: `ruolo_${r.id}`, x: q.x + 12, y: q.y + 26, testo: r.nome, px: PX.testo, grassetto: true, riquadro: box(q) }); });
    out.push({ id: "repo", x: g.repo.x + 12, y: g.repo.y + 20, testo: E.repo_prodotto, px: PX.testo, grassetto: true, riquadro: box(g.repo) });
    out.push({ id: "framework", x: g.framework.x + g.framework.w - 12, y: g.framework.y + 31, anchor: "end", testo: E.repo_framework, px: PX.testo, grassetto: true, riquadro: { ...box(g.framework), x0: g.framework.x + g.framework.zona_w + 24 } });
    for (const z of sc.zone) { const q = riquadroZona(sc, z.id); out.push({ id: `zona_${z.id}`, x: q.x + 10, y: q.y + q.h / 2 + 5, testo: z.breve, px: PX.testo, mono: true, riquadro: box(q) }); }
    out.push({ id: "contatore", x: g.vb.w - 12, y: g.titolo.y, anchor: "end", testo: riempi(E.perimetro_n, { n: sc.compiti.length, tot: sc.compiti.length }), px: PX.testo, grassetto: true, riquadro: { x0: 400, x1: g.vb.w, y0: 0, y1: 30 } });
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

  const s = { vista: "contratto", richiesta: {}, canale: "modulo", copia_a_mano: false, riservato: false, assegnazioni: {}, compito_aperto: sc.compiti[0].id, comandi: [], segmento: "" };
  let diario = [];
  let ultimo = null;
  let righeTimeline = 0;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, titolo, ...figli) => { gruppi[id] = h("div", { class: ["invia"].includes(id) ? "cp-gruppo cp-azione" : "cp-gruppo", "data-gruppo": id }, titolo ? h("h4", {}, titolo) : null, ...figli); return gruppi[id]; };
  gruppo("vista", E.vista, h("div", { class: "segmentato", role: "group", "aria-label": E.vista }, ...VISTE.map((v) => h("button", { "data-v": v, onclick: () => cambia({ vista: v }) }, E[`vista_${v}`]))));
  const tendine = {};
  const zonaCampi = h("div", {});
  for (const c of sc.campi_richiesta) {
    const sel = h("select", { class: "scelta", "aria-label": c.campo, onchange: (e) => cambia({ richiesta: { ...s.richiesta, [c.campo]: e.target.value } }) }, ...c.varianti.map((v) => h("option", { value: v.id }, v.nome)));
    tendine[c.campo] = sel;
    zonaCampi.append(h("label", { class: "cp-campo" }, h("span", {}, c.campo), sel));
  }
  const selExtra = h("select", { class: "scelta", "aria-label": E.campo_extra, onchange: (e) => cambia({ richiesta: { ...s.richiesta, extra: e.target.value } }) }, ...sc.extra.map((x) => h("option", { value: x.id }, x.nome)));
  zonaCampi.append(h("label", { class: "cp-campo" }, h("span", {}, E.campo_extra), selExtra));
  gruppo("campi", E.campi, zonaCampi);
  gruppo("canale", E.canale, h("div", { class: "segmentato", role: "group", "aria-label": E.canale }, h("button", { "data-v": "modulo", onclick: () => cambia({ canale: "modulo" }) }, E.canale_modulo), h("button", { "data-v": "diretta", onclick: () => cambia({ canale: "diretta" }) }, E.canale_diretta)));
  const inCopia = h("input", { type: "checkbox", "aria-label": E.copia_a_mano, onchange: (e) => cambia({ copia_a_mano: e.target.checked }) });
  gruppo("copia", null, h("label", { class: "interruttore" }, h("span", {}, E.copia_a_mano), inCopia));
  const inRiservato = h("input", { type: "checkbox", "aria-label": E.riservato, onchange: (e) => cambia({ riservato: e.target.checked }) });
  gruppo("riservato", null, h("label", { class: "interruttore" }, h("span", {}, E.riservato), inRiservato));
  gruppo("invia", null, h("button", { class: "btn btn-primario cp-bottone", onclick: () => invia(true) }, E.invia));
  const tendineCompiti = {};
  const zonaCompiti = h("div", {});
  sc.compiti.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_ruolo, { n: i + 1 }), onchange: (e) => assegna(c.id, e.target.value) },
      h("option", { value: "" }, E.nessun_ruolo), ...sc.ruoli.map((r) => h("option", { value: r.id }, r.nome)), h("option", { value: sc.sposta.id }, sc.sposta.nome));
    tendineCompiti[c.id] = sel;
    zonaCompiti.append(h("label", { class: "cp-compito" }, h("span", {}, h("b", {}, riempi(T.compito_n, { n: i + 1 })), " ", c.testo), sel));
  });
  zonaCompiti.append(h("button", { class: "btn cp-bottone", onclick: () => cambia({ assegnazioni: {} }) }, E.azzera));
  gruppo("compiti", E.titolo_compiti, zonaCompiti);
  const zonaPasso = h("div", {});
  const zonaAltri = h("div", {});
  comandi.append(h("h3", {}, E.titolo_comandi), zonaPasso, h("details", { class: "cp-altri" }, h("summary", {}, E.altri_comandi), zonaAltri));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: g.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const titolo = tx({ x: g.titolo.x, y: g.titolo.y, "font-size": PX.titolo, "font-weight": 800, fill: C("tenue") }, " ");
  cam.append(titolo);

  // --- contratto
  const gC = s_("g", {});
  cam.append(gC);
  gC.append(s_("rect", { x: g.scheda.x, y: g.scheda.y, width: g.scheda.w, height: g.scheda.h, rx: 14, fill: C("carta"), stroke: C("azione"), "stroke-width": 2.5 }),
    tx({ class: "ka-mono", x: g.scheda.x + 10, y: g.scheda.intestazione_y, "font-size": PX.nome, "font-weight": 800, fill: C("azione", "testo") }, E.richiesta_scena));
  const nCampi = sc.campi_richiesta.length;
  const righe = [...CAMPI(sc), "extra"].map((campo, i) => {
    const y = g.scheda.righe_y0 + i * g.scheda.passo;
    const gR = s_("g", {});
    const fondo = s_("rect", { x: g.scheda.x + 6, y: y - 2, width: g.scheda.w - 12, height: g.scheda.passo - 4, rx: 7, fill: C("fondo") });
    const pallino = s_("circle", { cx: g.scheda.x + 16, cy: y + 10, r: 5, fill: C("neutro") });
    const nome = tx({ class: i < nCampi ? "ka-mono" : null, x: g.scheda.x + 26, y: y + 14, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, i < nCampi ? campo : E.campo_extra);
    const val = tx({ x: g.scheda.x + 26, y: y + 32, "font-size": PX.testo, fill: C("tenue") }, " ");
    gR.append(fondo, pallino, nome, val);
    gC.append(gR);
    return { campo: i < nCampi ? campo : null, g: gR, fondo, pallino, val };
  });
  const binario = {};
  for (const canale of ["modulo", "diretta"]) {
    const tr = kit.tracciato(tracciatoBusta(canale));
    binario[canale] = { tr, path: s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" }) };
    gC.append(binario[canale].path);
  }
  const parti = {};
  for (const [id, nome, ruolo] of [["modulo", E.parte_modulo, "identita_1"], ["api", E.parte_api, "identita_2"], ["database", E.parte_database, "identita_3"]]) {
    const r = parte(id);
    const gP = s_("g", {});
    const fondo = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2.5, "fill-opacity": 0.85 });
    const strumento = tx({ x: r.x + r.w / 2, y: r.y + 38, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, " ");
    const raggio = s_("line", { x1: r.x + r.w / 2, x2: r.x + r.w / 2, y1: r.y + 50, y2: r.y + r.h - 8, stroke: C(ruolo), "stroke-width": 3, opacity: 0.5 });
    gP.append(fondo, tx({ x: r.x + r.w / 2, y: r.y + 20, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, nome), strumento, raggio);
    if (id === "database") gP.append(s_("ellipse", { cx: r.x + r.w - 34, cy: r.y + 66, rx: 20, ry: 6, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2 }), s_("path", { d: `M${r.x + r.w - 54},${r.y + 66} v30 a20,6 0 0 0 40,0 v-30`, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2 }));
    gC.append(gP);
    parti[id] = { g: gP, fondo, strumento, raggio, ruolo, r };
  }
  const gRisorsa = s_("g", {});
  const gDb = s_("g", {});
  gC.append(gRisorsa, gDb);

  // --- squadra
  const gS = s_("g", {});
  cam.append(gS);
  const contatore = tx({ x: g.vb.w - 12, y: g.titolo.y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, " ");
  gS.append(contatore);
  const ruoliG = sc.ruoli.map((r, i) => {
    const q = riquadroRuolo(i);
    const fondo = s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 10, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 });
    const gR = s_("g", {}, fondo, tx({ x: q.x + 12, y: q.y + 26, "font-size": PX.testo, "font-weight": 800, fill: C("agente", "testo") }, r.nome));
    gS.append(gR);
    return { g: gR, fondo };
  });
  gS.append(s_("rect", { x: g.repo.x, y: g.repo.y, width: g.repo.w, height: g.repo.h, rx: 14, fill: C("fondo"), stroke: C("dato"), "stroke-width": 2 }),
    tx({ x: g.repo.x + 12, y: g.repo.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, E.repo_prodotto),
    s_("rect", { x: g.framework.x, y: g.framework.y, width: g.framework.w, height: g.framework.h, rx: 14, fill: C("fondo"), stroke: C("ragiona"), "stroke-width": 2 }),
    tx({ x: g.framework.x + g.framework.w - 12, y: g.framework.y + 31, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("ragiona", "testo") }, E.repo_framework));
  const zone = {};
  for (const z of sc.zone) {
    const q = riquadroZona(sc, z.id);
    const fondo = s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 8, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    gS.append(fondo, tx({ class: "ka-mono", x: q.x + 10, y: q.y + q.h / 2 + 5, "font-size": PX.testo, fill: C("inchiostro") }, z.breve));
    zone[z.id] = { fondo, q };
  }
  const gFrecce = s_("g", {});
  gS.append(gFrecce);

  const note = s_("g", {});
  const busta = s_("g", { opacity: 0 });
  const bustaFondo = s_("rect", { x: -15, y: -11, width: 30, height: 22, rx: 4, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
  busta.append(bustaFondo, s_("path", { d: "M-10,-6 L0,2 L10,-6", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(busta, { x: g.scheda.x + g.scheda.w, y: g.binario.y });
  cam.append(busta, note);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function disegnaScheda(evid = {}) {
    righe.forEach((r) => {
      const v = r.campo ? trova(trova(sc.campi_richiesta.map((c) => ({ id: c.campo, ...c })), r.campo, "campo").varianti, s.richiesta[r.campo], "variante") : trova(sc.extra, s.richiesta.extra, "campo in più");
      r.val.textContent = v.breve;
      const stato = evid[r.campo || (v.campo || "extra")];
      r.fondo.style.setProperty("fill", stato === "errore" ? C("errore", "chiaro") : stato === "ok" ? C("ok", "chiaro") : C("fondo"));
      r.pallino.style.setProperty("fill", stato === "errore" ? C("errore") : stato === "ok" ? C("ok") : C(v.valore === null || v.id === "nessuno" ? "neutro" : "azione"));
    });
  }
  function disegnaParti() {
    for (const [id, p] of Object.entries(parti)) {
      p.strumento.textContent = id === "modulo" ? E.strumento_modulo : id === "api" ? (s.copia_a_mano ? E.strumento_api_copia : E.strumento_api) : E.strumento_database;
      p.strumento.style.setProperty("fill", id === "api" && s.copia_a_mano ? C("avviso", "testo") : C("tenue"));
      p.fondo.style.setProperty("stroke", C(p.ruolo));
      p.g.style.setProperty("opacity", id === "modulo" && s.canale === "diretta" ? String(kit.SCENA.sbiadito) : "1");
    }
    for (const c of ["modulo", "diretta"]) binario[c].path.style.setProperty("stroke", s.canale === c ? C("azione", "chiaro") : C("linea"));
    binario[s.canale === "modulo" ? "diretta" : "modulo"].path.style.setProperty("opacity", "0.4");
    binario[s.canale].path.style.setProperty("opacity", "1");
  }
  function disegnaRisorsa(v) {
    gRisorsa.replaceChildren();
    gDb.replaceChildren();
    if (!v || !v.salvata) return [];
    const r = g.risorsa;
    const rotta = v.tipo === "fuori_contratto";
    const ruolo = rotta ? "errore" : "ok";
    const idTxt = riempi("id" in v.dati ? T.id_dal_client : T.id_dal_server, { id: String(v.risorsa.id).slice(0, 8) });
    const linee = [idTxt, ...sc.righe_dato.map((k) => `${k}: ${v.risorsa[k] === null ? T.oscurato : "✓"}`)];
    const rigaExtra = 1 + sc.righe_dato.length; // la riga del campo non previsto, se c'è
    const extra = Object.keys(v.dati).filter((k) => !(k in sc.schema_richiesta.properties));
    if (extra.length) linee.push(riempi(T.campo_fuori_salvato, { campi: extra.join(", ") }));
    gRisorsa.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }),
      tx({ x: r.x + 10, y: r.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, E.risposta_201));
    linee.forEach((l, k) => gRisorsa.append(tx({ x: r.x + 10, y: r.y + 42 + k * 19, "font-size": PX.testo, "font-weight": k === rigaExtra || (k === 0 && "id" in v.dati) ? 800 : 500, fill: k === rigaExtra || (k === 0 && "id" in v.dati) ? C("errore", "testo") : C("inchiostro") }, l)));
    const d = g.db_extra;
    righeTimeline += 1;
    gDb.append(s_("rect", { x: d.x, y: d.y, width: d.w, height: d.h, rx: 12, fill: C("identita_3", "chiaro"), stroke: C("identita_3"), "stroke-width": 2 }),
      s_("rect", { x: d.x + 6, y: d.y + 26, width: d.w - 12, height: 26, rx: 6, fill: C("carta"), stroke: C("identita_3") }),
      tx({ x: d.x + 10, y: d.y + 44, "font-size": PX.testo, "font-weight": 800, fill: C("identita_3", "testo") }, E.timeline),
      s_("rect", { x: d.x + 6, y: d.y + 64, width: d.w - 12, height: 26, rx: 6, fill: C("carta"), stroke: C("identita_3") }),
      tx({ x: d.x + 10, y: d.y + 82, "font-size": PX.testo, "font-weight": 800, fill: C("identita_3", "testo") }, E.solo_db));
    return [gRisorsa, gDb];
  }
  function disegnaFrecce(nuova) {
    gFrecce.replaceChildren();
    for (const z of Object.values(zone)) { z.fondo.style.setProperty("stroke", C("linea")); z.fondo.style.setProperty("fill", C("carta")); }
    let path = null;
    sc.compiti.forEach((c, k) => {
      const r = s.assegnazioni[c.id];
      if (!r) return;
      const e = esitoCompito(sc, c.id, r, k + 1);
      const zonaDest = e.tipo === "sposta" || e.tipo === "sposta_no" ? c.zona : c.zona;
      const ruolo = e.esito === "ok" ? "ok" : e.esito === "posto" ? "avviso" : "errore";
      const tr = kit.tracciato(freccia(sc, r, zonaDest, k));
      const p = s_("path", { d: tr.d, fill: "none", stroke: C(ruolo, ruolo === "ok" ? "tinta" : "testo"), "stroke-width": 3, "stroke-dasharray": e.esito === "ok" ? "none" : "7 5", "stroke-linecap": "round" });
      const m = tr.punto(e.tipo === "sposta" || e.tipo === "sposta_no" ? 0.5 : 0.3 + (k % 4) * 0.1);
      const badge = s_("g", {}, s_("circle", { cx: m.x, cy: m.y, r: 10, fill: C(ruolo, "testo") }), tx({ x: m.x, y: m.y + 5, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: C("carta") }, String(k + 1)));
      gFrecce.append(p, badge);
      const z = zone[zonaDest];
      z.fondo.style.setProperty("stroke", C(ruolo));
      z.fondo.style.setProperty("fill", C(ruolo, "chiaro"));
      if (c.id === nuova) path = { p, tr, ruolo, badge, z, e, c };
    });
    const pt = punteggio(sc, s.assegnazioni);
    contatore.textContent = riempi(E.perimetro_n, { n: pt.giuste, tot: pt.totale });
    return path;
  }
  function disegnaFermo() {
    titolo.textContent = E[`titolo_scena_${s.vista}`];
    gC.style.setProperty("display", s.vista === "contratto" ? "inline" : "none");
    gS.style.setProperty("display", s.vista === "squadra" ? "inline" : "none");
    note.replaceChildren();
    busta.setAttribute("opacity", "0");
    disegnaScheda();
    disegnaParti();
    disegnaRisorsa(null);
    disegnaFrecce(null);
    for (const r of ruoliG) r.fondo.style.setProperty("stroke", C("agente"));
    aggiornaComandi();
    disegnaDestra();
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, s.vista === "contratto" ? E.titolo_destra_contratto : E.titolo_destra_squadra)];
    figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : s.vista === "contratto" ? E.descrizione_scena : T.nessuno_scelto)));
    if (ultimo && ultimo.elenco && ultimo.elenco.length) figli.push(h("ul", { class: "cp-elenco" }, ...ultimo.elenco.map((t) => h("li", {}, t))));
    if (s.vista === "contratto") {
      figli.push(h("h4", {}, E.titolo_destra_contratto), h("pre", { class: "cp-regole" }, JSON.stringify(viaggio(sc, s).dati, null, 1)));
    } else {
      const pt = punteggio(sc, s.assegnazioni);
      figli.push(h("p", {}, pt.testo), h("ul", { class: "cp-elenco" }, ...sc.compiti.map((c, i) => h("li", {}, s.assegnazioni[c.id] ? esitoCompito(sc, c.id, s.assegnazioni[c.id], i + 1).testo : riempi(T.da_assegnare, { n: i + 1, compito: c.testo })))));
      figli.push(h("p", { class: "cp-nota" }, E.legenda_squadra), h("p", { class: "cp-nota" }, E.nota_root));
    }
    figli.push(h("h4", {}, E.diario), h("div", { class: "cp-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    const voci = sc.glossario.filter((v) => v.passi.includes(s.segmento));
    if (voci.length) figli.push(h("h4", {}, E.glossario), h("ul", { class: "cp-glossario" }, ...voci.map((v) => h("li", {}, h("b", {}, v.termine), " — ", v[contesto.lingua]))));
    figli.push(h("div", { class: "cp-esercizio" }, E.esercizio), h("div", { class: "cp-regola" }, s.vista === "contratto" ? E.regola_contratto : E.regola_squadra), h("p", { class: "cp-nota" }, E.finzione));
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
    const premi = (id, v) => gruppi[id].querySelectorAll("button[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
    premi("vista", s.vista); premi("canale", s.canale);
    for (const [c, sel] of Object.entries(tendine)) sel.value = s.richiesta[c];
    selExtra.value = s.richiesta.extra;
    inCopia.checked = s.copia_a_mano;
    inRiservato.checked = s.riservato;
    for (const [c, sel] of Object.entries(tendineCompiti)) sel.value = s.assegnazioni[c] || "";
  }
  const annota = (classe, testo) => { diario = [{ classe, testo }, ...diario].slice(0, 4); };
  const notaBanda = (testo, ruolo) => R.nota(note, { x: g.banda.x + 6, y: g.banda.y + 24, testo, ruolo, max: g.banda.w - 28, grassetto: true, maxRighe: 2 });

  // ------------------------------------------------ animazioni
  async function invia(conDiario) {
    R.annulla();
    s.vista = "contratto";
    disegnaFermo();
    ultimo = null;
    const v = viaggio(sc, s);
    // la scheda si compone campo per campo
    for (const r of righe) if (!(await R.anima(r.val, [{ opacity: 0, translate: "-8px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 3 }))) return false;
    const b = binario[s.canale];
    bustaFondo.style.setProperty("fill", C("azione"));
    R.posiziona(busta, b.tr.inizio);
    busta.setAttribute("opacity", "1");
    const flusso = R.nastro(b.path, { tratteggio: [10, 6] });
    const tappe = s.canale === "modulo" ? ["modulo", "api", "database"] : ["api", "database"];
    let da = 0;
    for (const id of tappe) {
      const a = id === "database" ? 1 : frazioneParte(kit, s.canale, id);
      if (!(await R.viaggia(busta, b.tr, { da, a, durata: Math.max(D.viaggio * 0.6, D.viaggio * (a - da) * 1.6) }))) { flusso.ferma(); return false; }
      da = a;
      const p = parti[id];
      // il raggio della parte scorre sulla busta: lo schema (o la copia) la legge
      if (id !== "database") {
        p.raggio.style.setProperty("opacity", "1");
        if (!(await R.pulsa(p.raggio, { scala: 1.15 }))) { flusso.ferma(); return false; }
        if (v.fermata === id) {
          flusso.ferma();
          p.fondo.style.setProperty("stroke", C("errore"));
          bustaFondo.style.setProperty("fill", C("errore", "testo"));
          disegnaScheda(Object.fromEntries(v.campi.map((c) => [c, "errore"])));
          for (const r of righe.filter((x) => v.campi.includes(x.campo || trova(sc.extra, s.richiesta.extra, "x").campo))) R.scuoti(r.g, { ampiezza: 4 });
          notaBanda(v.didascalia, "errore");
          await R.scuoti(busta);
          // la busta torna indietro, con il 400 o il messaggio del modulo
          if (!(await R.viaggia(busta, b.tr, { da, a: 0, durata: D.viaggio }))) return false;
          return chiudi(v, conDiario);
        }
        p.fondo.style.setProperty("stroke", id === "api" && v.tipo === "fuori_contratto" ? C("avviso") : C("ok"));
      }
    }
    flusso.ferma();
    // salvata: la busta entra nel database, nasce la risorsa e la timeline cresce
    bustaFondo.style.setProperty("fill", C(v.tipo === "fuori_contratto" ? "errore" : "ok", "testo"));
    await R.pulsa(parti.database.g, { scala: 1.03 });
    const nuovi = disegnaRisorsa(v);
    if (v.tipo === "fuori_contratto") disegnaScheda(Object.fromEntries(v.campi.map((c) => [c, "errore"])));
    for (const el of nuovi) if (!(await R.anima(el, [{ opacity: 0, translate: "0px -16px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.lunga, curva: kit.CURVE.rimbalzo }))) return false;
    busta.setAttribute("opacity", "0");
    notaBanda(v.note[0], v.tipo === "fuori_contratto" ? "errore" : "ok");
    return chiudi(v, conDiario);
  }
  function chiudi(v, conDiario) {
    ultimo = { classe: v.classe, testo: v.testo, elenco: [...v.errori.map((e) => e.testo), ...(v.salvata ? v.note : [])] };
    if (conDiario) annota(v.classe, `${s.canale === "modulo" ? E.canale_modulo : E.canale_diretta}${s.copia_a_mano ? ` · ${E.strumento_api_copia}` : ""} → ${v.breve}`);
    disegnaDestra();
    return true;
  }
  async function assegna(compitoId, ruoloId) {
    R.annulla();
    const a = { ...s.assegnazioni };
    if (ruoloId) a[compitoId] = ruoloId; else delete a[compitoId];
    s.assegnazioni = a;
    s.compito_aperto = compitoId;
    s.vista = "squadra";
    disegnaFermo();
    if (!ruoloId) return true;
    return animaFreccia(compitoId, true);
  }
  async function animaFreccia(compitoId, conDiario) {
    const f = disegnaFrecce(compitoId);
    if (!f) return false;
    const k = sc.compiti.findIndex((c) => c.id === compitoId);
    // la freccia si disegna dal ruolo alla zona; fuori perimetro la zona respinge e si accende il proprietario giusto
    f.badge.style.setProperty("opacity", "0");
    if (!(await R.traccia(f.p, f.tr.lunghezza, { durata: D.lunga }))) return false;
    if (f.e.esito === "ok") f.p.style.removeProperty("stroke-dasharray");
    else f.p.style.setProperty("stroke-dasharray", "7 5");
    f.badge.style.setProperty("opacity", "1");
    await R.pulsa(f.badge, { scala: 1.3 });
    if (f.e.esito !== "ok") {
      await R.scuoti(f.badge);
      if (f.e.proprietario) {
        const i = sc.ruoli.findIndex((r) => r.id === f.e.proprietario);
        ruoliG[i].fondo.style.setProperty("stroke", C("ok"));
        await R.pulsa(ruoliG[i].g, { scala: 1.06 });
      }
    }
    const pt = punteggio(sc, s.assegnazioni);
    notaBanda(`${riempi(T.compito_n, { n: k + 1 })}: ${f.e.breve}`, f.e.esito === "ok" ? "ok" : f.e.esito === "posto" ? "avviso" : "errore");
    ultimo = { classe: f.e.esito === "ok" ? "ok" : f.e.esito === "posto" ? "avviso" : "male", testo: f.e.testo };
    if (conDiario) annota(ultimo.classe, `${riempi(T.compito_n, { n: k + 1 })} → ${f.e.breve} · ${riempi(E.perimetro_n, { n: pt.giuste, tot: pt.totale })}`);
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato
  function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    ultimo = null;
    disegnaFermo();
  }
  function applica(stato, segmentoId) {
    const ammessi = Object.keys(s).filter((k) => k !== "segmento");
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.richiesta = { ...(nuovo.richiesta || {}) };
    nuovo.assegnazioni = { ...(nuovo.assegnazioni || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    for (const c of sc.campi_richiesta) trova(c.varianti, nuovo.richiesta[c.campo], `variante di ${c.campo}`);
    trova(sc.extra, nuovo.richiesta.extra, "campo in più");
    if (!["modulo", "diretta"].includes(nuovo.canale)) throw new Error(`stato_animazione: canale «${nuovo.canale}»`);
    for (const [c, r] of Object.entries(nuovo.assegnazioni)) { trova(sc.compiti, c, "compito"); if (r !== sc.sposta.id) trova(sc.ruoli, r, "ruolo"); }
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !(c in GRUPPI))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo);
    s.segmento = segmentoId || (lez.segmenti.find((x) => JSON.stringify(x.stato_animazione) === JSON.stringify(stato)) || {}).id || "";
    diario = [];
    ultimo = null;
    disegnaFermo();
    // apertura del passo: la richiesta parte da sola; nella squadra l'ultimo compito assegnato traccia la sua freccia
    if (s.vista === "contratto") invia(false);
    else if (Object.keys(s.assegnazioni).length) animaFreccia(Object.keys(s.assegnazioni).at(-1), false);
  }

  applica(lez.segmenti[0].stato_animazione, lez.segmenti[0].id);
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, invia, assegna, viaggio: () => viaggio(sc, s), punteggio: () => punteggio(sc, s.assegnazioni) },
  };
}
