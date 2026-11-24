// Lezione interattiva "Il banco del server" (PO4.3), scritta con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Scena 640x440 con due viste:
//  - banco (anche Decidi tu): a sinistra i tre padroni (modello, client, utente) con la freccia del loro verbo, a destra il
//    server MCP del CRM con tre cassetti (strumenti, risorse, prompt) e un contatore ciascuno; in basso il vassoio dei
//    pezzi del CRM. Un pezzo vola nel cassetto scelto: se e' quello giusto cade dentro, la telecamera si avvicina e il
//    contatore conta; se e' sbagliato vibra, diventa rosso e torna nel vassoio. Clic su un pezzo nel cassetto (o «Apri la
//    scheda»): primo piano con la sua scheda JSON, le righe importanti che si accendono una alla volta.
//  - richiesta: la busta tools/call parte dal modello, passa dal client, entra dalla porta del server, attraversa il
//    cancello dell'inputSchema (calcolato davvero sugli argomenti), il gestore e il CRM, e torna dal controllo
//    dell'outputSchema. Un argomento storto chiude il cancello: risultato rosso con isError, il modello corregge e il
//    secondo giro passa; uno strumento inventato si ferma alla porta come errore di protocollo; invia_email con
//    readOnlyHint true cambia etichetta ma la busta parte lo stesso verso il cliente.
// Tutti i testi visibili e i dati tecnici (schemi, messaggi, versione del protocollo) vengono dallo scenario.

const COMPONENTE = "tre_cassetti";
const VB = { w: 640, h: 440 };
const VISTE = ["banco", "richiesta", "decidi"];
const GRUPPI = ["pezzi", "schede", "variante", "annotazione", "decidi"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26, chip: 14, scheda: 14 };

const STILE = `
.lz-${COMPONENTE} .tc-gruppo { margin-bottom: 10px; }
.lz-${COMPONENTE} .tc-gruppo h4 { margin: 6px 0 4px; }
.lz-${COMPONENTE} .tc-azioni { display: grid; gap: 6px; margin-top: 6px; }
.lz-${COMPONENTE} .tc-azioni .btn { width: 100%; justify-content: center; }
.lz-${COMPONENTE} .tc-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .tc-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .tc-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .tc-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .tc-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .tc-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .tc-verdetti { display: grid; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .tc-verdetti div { font-size: 14px; padding: 6px 8px; border-radius: 8px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); }
.lz-${COMPONENTE} .tc-verdetti .giusto { border-left-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .tc-verdetti .quasi { border-left-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .tc-verdetti .sbagliato, .lz-${COMPONENTE} .tc-verdetti .vuoto { border-left-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .tc-nota { margin-top: 10px; padding: 8px 10px; border: 1px dashed var(--ka-linea); border-radius: 10px; font-size: 14px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .tc-nota b { display: block; color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .tc-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const trova = (lista, id, cosa) => { const x = lista.find((v) => v.id === id); if (!x) throw new Error(`${cosa} sconosciuto: ${id}`); return x; };
const tipoJson = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v === "number" ? (Number.isInteger(v) ? "integer" : "number") : typeof v);

/**
 * Validatore minimo di JSON Schema (type object, required, additionalProperties false, type delle proprieta'): il primo
 * errore trovato, nell'ordine campi mancanti -> campi in piu' -> tipi; null se gli argomenti vanno bene.
 */
export function valida(schema, arg) {
  if (schema.type !== "object" || tipoJson(arg) !== "object") return { tipo: "tipo", campo: "arguments", atteso: "object" };
  for (const c of schema.required || []) if (!(c in arg)) return { tipo: "manca", campo: c };
  if (schema.additionalProperties === false) for (const c of Object.keys(arg)) if (!(c in (schema.properties || {}))) return { tipo: "piu", campo: c };
  for (const [c, def] of Object.entries(schema.properties || {})) if (c in arg && def.type && tipoJson(arg[c]) !== def.type && !(def.type === "number" && tipoJson(arg[c]) === "integer")) return { tipo: "tipo", campo: c, atteso: def.type };
  return null;
}
export function messaggioValidazione(sc, err) {
  const atteso = err.atteso ? (sc.testi[`atteso_${err.atteso}`] || err.atteso) : "";
  return riempi(sc.messaggi[err.tipo], { campo: err.campo, atteso });
}
/**
 * I giri di una richiesta (variante dello stato): ogni giro dice strumento, argomenti, dove si ferma
 * (null = arriva fino in fondo; "porta" = strumento sconosciuto; "ingresso" = cancello dell'inputSchema;
 * "gestore" = errore di esecuzione nel gestore) e il risultato (ok | isError | protocollo | inviata).
 */
export function giri(sc, s) {
  const v = trova(sc.varianti, s.variante, "variante");
  const out = [];
  let arg = v.argomenti;
  for (let n = 1; n <= 2; n++) {
    const g = { n, strumento: v.strumento, argomenti: arg, ferma: null, risultato: null };
    out.push(g);
    if (!sc.strumenti_server.includes(v.strumento)) {
      g.ferma = "porta";
      g.risultato = { tipo: "protocollo", codice: sc.errore_protocollo.codice, messaggio: riempi(sc.errore_protocollo.messaggio, { nome: v.strumento }) };
      return out;
    }
    if (v.strumento !== sc.strumento.nome) { g.risultato = { tipo: "inviata" }; return out; }
    const err = valida(sc.strumento.input_schema, arg);
    if (err) g.ferma = "ingresso";
    let messaggio = err ? messaggioValidazione(sc, err) : "";
    let contatto = null;
    if (!err) {
      contatto = sc.crm.find((c) => c.email === arg.email) || null;
      if (!contatto) { g.ferma = "gestore"; messaggio = riempi(sc.messaggi.inesistente, { valore: arg.email }); }
    }
    if (g.ferma) {
      g.risultato = { tipo: "isError", messaggio };
      if (!v.correzione) throw new Error(`variante ${v.id}: errore di esecuzione senza correzione del modello`);
      arg = v.correzione;
      continue;
    }
    const strutturato = Object.fromEntries(sc.strumento.output_richiesti.map((k) => [k, contatto[k]]));
    g.risultato = { tipo: "ok", strutturato, uscita_valida: sc.strumento.output_richiesti.every((k) => k in strutturato) };
    return out;
  }
  throw new Error(`variante ${v.id}: anche il secondo giro fallisce`);
}
/** Esito complessivo della richiesta: tipo, testo per la finestra ④ e nota breve per la scena. */
export function esitoRichiesta(sc, s) {
  const G = giri(sc, s);
  const T = sc.testi;
  const primo = G[0], ultimo = G.at(-1);
  let tipo;
  if (primo.risultato.tipo === "protocollo") tipo = "protocollo";
  else if (primo.risultato.tipo === "inviata") tipo = s.annotazione ? "mail_etichetta" : "mail_onesta";
  else tipo = G.length > 1 ? "corretto" : "ok";
  const valori = { messaggio: primo.risultato.messaggio || "", nome: primo.strumento, codice: primo.risultato.codice ?? "" };
  return {
    tipo, giri: G, ultimo,
    classe: tipo === "ok" || tipo === "mail_onesta" ? "ok" : tipo === "protocollo" || tipo === "mail_etichetta" ? "male" : "avviso",
    testo: riempi(T[`esito_${tipo}`], valori),
    breve: riempi(T[`breve_${tipo}`], valori),
  };
}
/** Un pezzo messo in un cassetto: giusto o no, con il perche'. */
export function posa(sc, idPezzo, cassetto) {
  const p = trova(sc.pezzi, idPezzo, "pezzo");
  trova(sc.cassetti, cassetto, "cassetto");
  const giusto = p.cassetto === cassetto;
  return { giusto, testo: riempi(sc.testi[giusto ? "posato" : "sbagliato"], { perche: p.perche }), breve: sc.testi[giusto ? "breve_posato" : "breve_sbagliato"] };
}
/** Pezzi posati in ogni cassetto (solo quelli nel cassetto giusto restano). */
export function contenuto(sc, posati) {
  const out = Object.fromEntries(sc.cassetti.map((c) => [c.id, []]));
  for (const p of sc.pezzi) if (posati[p.id] === p.cassetto) out[p.cassetto].push(p.id);
  return out;
}
/** Riscontro del Decidi tu. */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => trova(sc.cassetti, id, "cassetto").nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: righe.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const GEO = {
  vb: VB,
  banco: {
    padroni: { x: 8, w: 104 },
    server: { x: 280, y: 32, w: 352, h: 292 },
    cassetti: { x: 288, w: 336, y0: 60, passo: 88, h: 80 },
    vassoio: { x: 8, y: 336, w: 624, h: 96, righe: [350, 390], dx: 20 },
    chip: { h: 24, margine: 8, scarto: 8, dy: 42 },
    freccia: { x0: 112, x1: 288 },
    scheda: { x: 24, y: 24, w: 592, h: 392, riga0: 70, passo: 19 },
  },
  richiesta: {
    corsie: { andata: 92, ritorno: 132 },
    modello: { x: 8, y: 52, w: 104, h: 120 },
    client: { x: 128, y: 52, w: 104, h: 120 },
    server: { x: 264, y: 52, w: 256, h: 120 },
    cancello_x: 300,
    gestore: { x: 380, y: 98, w: 124, h: 28 },
    destinazione: { x: 548, y: 52, w: 84, h: 120 },
    carte: { argomenti: { x: 8, y: 188, w: 308, h: 148 }, risultato: { x: 324, y: 188, w: 308, h: 148 }, riga0: 46, passo: 18 },
    pannello: { x: 8, y: 344, w: 624, h: 88 },
    intestazione: { x: 8, y: 30 },
  },
};
const larghezzaChip = (nome, kit) => Math.ceil(kit.larghezzaStimata(nome, PX.chip, { mono: true }) + 2 * GEO.banco.chip.margine);
export function riquadroCassetto(i) {
  const c = GEO.banco.cassetti;
  return { x: c.x, y: c.y0 + i * c.passo, w: c.w, h: c.h };
}
export function riquadroPadrone(i) {
  const c = GEO.banco.cassetti;
  return { x: GEO.banco.padroni.x, y: c.y0 + i * c.passo, w: GEO.banco.padroni.w, h: c.h };
}
/** Posto di ogni pezzo nel vassoio (due righe, a capo quando non ci sta). */
export function postiVassoio(sc, kit) {
  const V = GEO.banco.vassoio;
  const out = {};
  let x = V.x + V.dx, riga = 0;
  for (const p of sc.pezzi) {
    const w = larghezzaChip(p.nome, kit);
    if (x + w > V.x + V.w - V.dx && x > V.x + V.dx) { riga += 1; x = V.x + V.dx; }
    if (riga >= V.righe.length) throw new Error("vassoio troppo pieno");
    out[p.id] = { x, y: V.righe[riga], w, h: GEO.banco.chip.h };
    x += w + GEO.banco.chip.scarto;
  }
  return out;
}
/** Posto di un pezzo nel suo cassetto: in fila, nell'ordine dei pezzi dello scenario. */
export function postoCassetto(sc, kit, idPezzo) {
  const p = trova(sc.pezzi, idPezzo, "pezzo");
  const i = sc.cassetti.findIndex((c) => c.id === p.cassetto);
  const r = riquadroCassetto(i);
  let x = r.x + 12;
  for (const q of sc.pezzi.filter((z) => z.cassetto === p.cassetto)) {
    const w = larghezzaChip(q.nome, kit);
    if (q.id === idPezzo) return { x, y: r.y + GEO.banco.chip.dy, w, h: GEO.banco.chip.h };
    x += w + GEO.banco.chip.scarto;
  }
  throw new Error(`pezzo senza posto: ${idPezzo}`);
}
/** Punto d'arrivo in un cassetto qualunque (centro della fila dei pezzi) per i voli verso il cassetto sbagliato. */
export function bersaglioCassetto(idCassetto, sc) {
  const i = sc.cassetti.findIndex((c) => c.id === idCassetto);
  if (i < 0) throw new Error(`cassetto sconosciuto: ${idCassetto}`);
  const r = riquadroCassetto(i);
  return { x: r.x + r.w / 2, y: r.y + GEO.banco.chip.dy + GEO.banco.chip.h / 2 };
}
/** Volo di un pezzo dal vassoio a un punto (curva che sale). */
export function volo(da, a) {
  return { cubica: [da, { x: da.x, y: da.y - 60 }, { x: a.x - 80, y: a.y }, a] };
}
/** Tratte della busta nella vista richiesta, fino al punto in cui si ferma (andata) e la strada del ritorno. */
export function tratteRichiesta(ferma, kit) {
  const G = GEO.richiesta, ya = G.corsie.andata, yr = G.corsie.ritorno;
  const cx = (b) => b.x + b.w / 2;
  const porta = { x: G.server.x, y: ya };
  const cancello = { x: G.cancello_x, y: ya };
  const gestore = { x: cx(G.gestore), y: G.gestore.y + G.gestore.h / 2 };
  const dest = { x: cx(G.destinazione), y: ya };
  const andata = [{ linea: [{ x: cx(G.modello), y: ya }, { x: cx(G.client), y: ya }] }, { linea: [{ x: cx(G.client), y: ya }, porta] }];
  if (ferma === "porta") return { andata, ritorno: [{ linea: [porta, { x: cx(G.client), y: yr }] }, { linea: [{ x: cx(G.client), y: yr }, { x: cx(G.modello), y: yr }] }], fermata: porta };
  andata.push({ linea: [porta, cancello] });
  if (ferma === "ingresso") return { andata, ritorno: [{ linea: [cancello, { x: G.cancello_x, y: yr }] }, { linea: [{ x: G.cancello_x, y: yr }, { x: cx(G.modello), y: yr }] }], fermata: cancello };
  andata.push({ cubica: [cancello, { x: cancello.x + 40, y: ya }, { x: gestore.x - 40, y: gestore.y }, gestore] });
  if (ferma === "gestore") {
    andata.push({ cubica: [gestore, { x: gestore.x + 40, y: gestore.y }, { x: dest.x - 40, y: ya }, dest] });
    return { andata, ritorno: [{ cubica: [dest, { x: dest.x - 40, y: yr }, { x: gestore.x + 40, y: yr }, { x: gestore.x, y: yr }] }, { linea: [{ x: gestore.x, y: yr }, { x: cx(G.modello), y: yr }] }], fermata: dest };
  }
  andata.push({ cubica: [gestore, { x: gestore.x + 40, y: gestore.y }, { x: dest.x - 40, y: ya }, dest] });
  return { andata, ritorno: [{ cubica: [dest, { x: dest.x - 40, y: yr }, { x: gestore.x + 40, y: yr }, { x: gestore.x, y: yr }] }, { linea: [{ x: gestore.x, y: yr }, { x: G.cancello_x, y: yr }] }, { linea: [{ x: G.cancello_x, y: yr }, { x: cx(G.modello), y: yr }] }], fermata: dest };
}
/** Righe delle due carte (argomenti e risultato) di un giro: testo, mono, ruolo del colore. */
export function righeCarte(sc, kit, g) {
  const G = GEO.richiesta.carte;
  const max = G.argomenti.w - 20;
  const arg = [{ t: "{", mono: true }];
  const voci = Object.entries(g.argomenti);
  voci.forEach(([k, v], i) => arg.push({ t: `  ${JSON.stringify(k)}: ${JSON.stringify(v)}${i < voci.length - 1 ? "," : ""}`, mono: true, ruolo: g.ferma === "ingresso" ? "errore" : null }));
  arg.push({ t: "}", mono: true });
  const ris = [];
  const r = g.risultato;
  if (r.tipo === "ok") {
    ris.push({ t: "structuredContent: {", mono: true, ruolo: "ok" });
    for (const [k, v] of Object.entries(r.strutturato)) ris.push({ t: `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`, mono: true });
    ris.push({ t: "}", mono: true, ruolo: "ok" });
    ris.push({ t: sc.etichette.testo_copia, mono: false, ruolo: "tenue" });
  } else if (r.tipo === "isError") {
    ris.push({ t: "isError: true", mono: true, ruolo: "errore" });
    for (const t of kit.aCapoPx(r.messaggio, PX.testo, max, { grassetto: true })) ris.push({ t, mono: false, ruolo: "errore" });
  } else if (r.tipo === "protocollo") {
    ris.push({ t: `error: ${r.codice}`, mono: true, ruolo: "errore" });
    ris.push({ t: r.messaggio, mono: true, ruolo: "errore" });
  } else ris.push({ t: riempi(sc.etichette.invio_ok, { a: g.argomenti.a }), mono: false, ruolo: "ok" });
  return { argomenti: arg, risultato: ris };
}
/** Posto dell'etichetta «readOnlyHint: …» di invia_email: nell'intestazione, dopo «tools/call → nome». */
export function posizioneAnnotazione(sc, kit, idVariante, valore) {
  const v = trova(sc.varianti, idVariante, "variante");
  const G = GEO.richiesta;
  const intest = riempi(sc.etichette.chiamata, { nome: v.strumento });
  const testo = `readOnlyHint: ${valore}`;
  const w = kit.larghezzaStimata(testo, PX.testo, { mono: true }) + 16;
  const x = G.intestazione.x + kit.larghezzaStimata(intest, PX.testo, { grassetto: true }) + 14;
  return { x, y: G.intestazione.y - 16, w, h: 22, testo };
}
/** Etichette fisse della scena per vista, gia' spezzate in righe: per il disegno e per le prove. */
export function geometriaEtichette(sc, kit, vista) {
  const E = sc.etichette;
  const out = [];
  const riq = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  const metti = (id, testo, x, y, px, opz = {}) => out.push({ id, testo, x, y, px, anchor: opz.anchor || "start", grassetto: !!opz.grassetto, mono: !!opz.mono, riquadro: opz.riquadro });
  if (vista === "banco" || vista === "decidi") {
    const B = GEO.banco;
    metti("server", sc.server_nome, B.server.x + 12, B.server.y + 20, PX.nome, { grassetto: true, mono: true, riquadro: riq(B.server) });
    metti("versione", sc.versione_protocollo, B.server.x + B.server.w - 12, B.server.y + 20, PX.testo, { anchor: "end", riquadro: riq(B.server) });
    sc.cassetti.forEach((c, i) => {
      const r = riquadroCassetto(i), p = riquadroPadrone(i);
      metti(`cassetto_${c.id}`, c.nome, r.x + 12, r.y + 24, PX.nome, { grassetto: true, riquadro: riq(r) });
      metti(`padrone_${c.id}`, c.padrone, p.x + p.w / 2, p.y + p.h / 2 + 5, PX.nome, { grassetto: true, anchor: "middle", riquadro: riq(p) });
      metti(`verbo_${c.id}`, c.verbo, (B.freccia.x0 + B.freccia.x1) / 2, p.y + p.h / 2 - 8, PX.testo, { anchor: "middle" });
    });
    const posti = postiVassoio(sc, kit);
    for (const p of sc.pezzi) metti(`vassoio_${p.id}`, p.nome, posti[p.id].x + B.chip.margine, posti[p.id].y + 17, PX.chip, { mono: true, riquadro: { x0: posti[p.id].x, x1: posti[p.id].x + posti[p.id].w, y0: posti[p.id].y, y1: posti[p.id].y + B.chip.h } });
  } else {
    const G = GEO.richiesta;
    metti("modello", E.modello, G.modello.x + G.modello.w / 2, G.modello.y + 24, PX.nome, { grassetto: true, anchor: "middle", riquadro: riq(G.modello) });
    metti("client", E.client, G.client.x + G.client.w / 2, G.client.y + 24, PX.nome, { grassetto: true, anchor: "middle", riquadro: riq(G.client) });
    metti("input", "inputSchema", G.server.x + 12, G.server.y + 20, PX.testo, { mono: true, riquadro: riq(G.server) });
    metti("server", sc.server_nome, G.server.x + G.server.w - 12, G.server.y + 20, PX.nome, { grassetto: true, mono: true, anchor: "end", riquadro: riq(G.server) });
    metti("output", "outputSchema", G.server.x + 12, G.server.y + G.server.h - 8, PX.testo, { mono: true, riquadro: riq(G.server) });
    metti("versione", sc.versione_protocollo, G.server.x + G.server.w - 12, G.server.y + G.server.h - 8, PX.testo, { anchor: "end", riquadro: riq(G.server) });
    metti("gestore", E.gestore, G.gestore.x + G.gestore.w / 2, G.gestore.y + 19, PX.testo, { anchor: "middle", riquadro: riq(G.gestore) });
    for (const k of ["argomenti", "risultato"]) metti(`carta_${k}`, E[k], G.carte[k].x + 10, G.carte[k].y + 22, PX.testo, { grassetto: true, riquadro: riq(G.carte[k]) });
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Spazi dei testi dinamici. */
export function limiti() {
  const G = GEO.richiesta;
  return {
    carta: { max: G.carte.argomenti.w - 20, righe: Math.floor((G.carte.argomenti.h - G.carte.riga0) / G.carte.passo) + 1 },
    pannello: { max: G.pannello.w - 20 },
    intestazione: { max: VB.w - 16 },
    destinazione: { max: G.destinazione.w - 12 },
    scheda: { max: GEO.banco.scheda.w - 40, righe: Math.floor((GEO.banco.scheda.h - GEO.banco.scheda.riga0 - 30) / GEO.banco.scheda.passo) + 1 },
  };
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C, D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  for (const c of sc.cassetti) C(c.colore);

  const s = { vista: "banco", comandi: [], posati: {}, pezzo: sc.pezzi[0].id, cassetto: sc.cassetti[0].id, varianti: [], variante: sc.varianti[0].id, annotazione: false, nota: null, scelte: {}, verificato: false };
  let diario = [], ultimo = null, verdetti = [], primoPiano = null;

  // ------------------------------------------------ comandi (finestra ③)
  const comandi = h("aside", { class: "pannello" });
  const gruppo = (id, titolo, ...figli) => h("div", { class: "tc-gruppo", "data-gruppo": id }, h("h4", {}, titolo), ...figli);
  const seg = (etichetta, voci, su, verticale) => h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group", "aria-label": etichetta },
    ...voci.map((v) => h("button", { "data-v": v.id, onclick: () => su(v.id) }, v.testo)));
  const segPezzo = seg(E.pezzo, sc.pezzi.map((p) => ({ id: p.id, testo: p.nome })), (v) => { s.pezzo = v; aggiornaComandi(); }, true);
  const segCassetto = seg(E.cassetto, sc.cassetti.map((c) => ({ id: c.id, testo: c.nome })), (v) => { s.cassetto = v; aggiornaComandi(); });
  const btnMetti = h("button", { class: "btn btn-primario", onclick: () => metti(s.pezzo, s.cassetto) }, E.metti);
  const btnSvuota = h("button", { class: "btn", onclick: () => { s.posati = {}; ultimo = null; disegnaFermo(); } }, E.svuota);
  const btnSchede = h("div", { class: "tc-azioni" }, ...sc.pezzi.map((p) => h("button", { class: "btn", "data-pezzo": p.id, onclick: () => apriScheda(p.id) }, p.nome)));
  const segVariante = seg(E.variante, sc.varianti.map((v) => ({ id: v.id, testo: v.nome })), (v) => { s.variante = v; aggiornaComandi(); manda(); }, true);
  const btnManda = h("button", { class: "btn btn-primario", onclick: () => manda() }, E.manda);
  const inAnnot = h("input", { type: "checkbox", "aria-label": E.annotazione, onchange: (e) => { s.annotazione = e.target.checked; disegnaIntestazione(); R.pulsa(Rq.etichettaStrumento, { scala: 1.1 }); } });
  const btnMail = h("button", { class: "btn btn-primario", onclick: () => { if (s.vista !== "richiesta") return; s.variante = "mail"; manda(); } }, E.manda_mail);
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.cassetti.map((k) => h("option", { value: k.id }, k.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "tc-scelta" }, h("span", {}, `${riempi(T.caso, { n: i + 1 })}: ${c.testo}`), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(h("div", { class: "tc-azioni" }, btnControlla));
  const gruppi = {
    pezzi: gruppo("pezzi", E.pezzo, segPezzo, h("h4", {}, E.cassetto), segCassetto, h("div", { class: "tc-azioni" }, btnMetti, btnSvuota)),
    schede: gruppo("schede", E.schede, btnSchede),
    variante: gruppo("variante", E.variante, segVariante, h("div", { class: "tc-azioni" }, btnManda)),
    annotazione: gruppo("annotazione", E.annotazione, h("label", { class: "interruttore" }, h("span", {}, E.annotazione), inAnnot), h("div", { class: "tc-azioni" }, btnMail)),
    decidi: gruppo("decidi", E.titolo_decidi, zonaDecidi),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...GRUPPI.map((g) => gruppi[g]));

  // ------------------------------------------------ scena (finestra ②)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const gBanco = s_("g", {}), gRich = s_("g", {});
  cam.append(gBanco, gRich);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));
  const testoSvg = (e, colore, peso) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": peso ?? (e.grassetto ? 800 : 500), fill: colore, class: e.mono ? "ka-mono" : null }, e.testo);

  // --- vista banco
  const Bn = {};
  function costruisciBanco(vista) {
    gBanco.replaceChildren();
    const B = GEO.banco;
    const et = geometriaEtichette(sc, kit, vista);
    const cerca = (id) => et.find((x) => x.id === id);
    gBanco.append(s_("rect", { x: B.server.x, y: B.server.y, width: B.server.w, height: B.server.h, rx: 16, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 }));
    gBanco.append(testoSvg(cerca("server"), C("agente", "testo")), testoSvg(cerca("versione"), C("tenue")));
    Bn.cassetti = {}; Bn.frecce = {}; Bn.padroni = {};
    sc.cassetti.forEach((c, i) => {
      const r = riquadroCassetto(i), p = riquadroPadrone(i);
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C(c.colore, "chiaro"), stroke: C(c.colore), "stroke-width": 2 });
      const num = tx({ x: r.x + r.w - 14, y: r.y + 30, "text-anchor": "end", "font-size": PX.numero, "font-weight": 800, fill: C(c.colore, "testo") }, "0");
      gBanco.append(box, testoSvg(cerca(`cassetto_${c.id}`), C(c.colore, "testo")), num);
      const pb = s_("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: 14, fill: C("carta"), stroke: C(c.colore), "stroke-width": 2 });
      gBanco.append(pb, testoSvg(cerca(`padrone_${c.id}`), C(c.colore, "testo")));
      const yf = p.y + p.h / 2 + 4;
      const fr = s_("g", {});
      fr.append(s_("path", { d: `M${B.freccia.x0 + 6},${yf} L${B.freccia.x1 - 8},${yf}`, stroke: C(c.colore), "stroke-width": 3, fill: "none" }), s_("path", { d: `M${B.freccia.x1 - 16},${yf - 6} L${B.freccia.x1 - 6},${yf} L${B.freccia.x1 - 16},${yf + 6}`, stroke: C(c.colore), "stroke-width": 3, fill: "none" }));
      gBanco.append(fr, testoSvg(cerca(`verbo_${c.id}`), C("tenue")));
      Bn.cassetti[c.id] = { box, num, r, i }; Bn.frecce[c.id] = fr; Bn.padroni[c.id] = pb;
      if (vista === "decidi") num.setAttribute("opacity", "0");
    });
    const V = B.vassoio;
    gBanco.append(s_("rect", { x: V.x, y: V.y, width: V.w, height: V.h, rx: 14, fill: C("fondo"), stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "8 6" }));
    Bn.pezzi = {};
    const posti = postiVassoio(sc, kit);
    for (const p of sc.pezzi) {
      const g = s_("g", {});
      const pos = posti[p.id];
      const fondo = s_("rect", { x: 0, y: 0, width: pos.w, height: pos.h, rx: 7, fill: C("carta"), stroke: C("azione"), "stroke-width": 2 });
      g.append(fondo, tx({ class: "ka-mono", x: B.chip.margine, y: 17, "font-size": PX.chip, fill: C("inchiostro") }, p.nome));
      R.posiziona(g, pos);
      R.cliccabile(g, riempi(E.titolo_scheda, { nome: p.nome }), () => { if (s.posati[p.id] === p.cassetto) apriScheda(p.id); });
      gBanco.append(g);
      Bn.pezzi[p.id] = { g, fondo, pos };
      if (vista === "decidi") g.setAttribute("opacity", "0");
    }
    Bn.ospite = s_("g", { opacity: 0 }); // pezzo del Decidi tu che vola nel suo cassetto
    Bn.ospiteFondo = s_("rect", { x: 0, y: 0, width: 10, height: GEO.banco.chip.h, rx: 7, fill: C("carta"), stroke: C("azione"), "stroke-width": 2 });
    Bn.ospiteTesto = tx({ class: "ka-mono", x: B.chip.margine, y: 17, "font-size": PX.chip, fill: C("inchiostro") }, " ");
    Bn.ospite.append(Bn.ospiteFondo, Bn.ospiteTesto);
    R.posiziona(Bn.ospite, { x: V.x + V.dx, y: V.righe[0] });
    gBanco.append(Bn.ospite);
    Bn.vista = vista;
  }
  function disegnaBanco() {
    const dentro = contenuto(sc, s.posati);
    for (const p of sc.pezzi) {
      const x = Bn.pezzi[p.id];
      const posato = s.posati[p.id] === p.cassetto;
      R.posiziona(x.g, posato ? postoCassetto(sc, kit, p.id) : x.pos);
      x.fondo.style.setProperty("stroke", posato ? C(trova(sc.cassetti, p.cassetto, "cassetto").colore) : C("azione"));
      x.fondo.style.setProperty("fill", C("carta"));
    }
    for (const c of sc.cassetti) Bn.cassetti[c.id].num.textContent = String(dentro[c.id].length);
  }
  async function metti(idPezzo, idCassetto) {
    if (s.vista !== "banco") return; // comando di un'altra vista (nascosto): nessun effetto
    R.annulla();
    chiudiScheda();
    if (s.posati[idPezzo] === trova(sc.pezzi, idPezzo, "pezzo").cassetto) return;
    const gen = R.generazione;
    const esito = posa(sc, idPezzo, idCassetto);
    const x = Bn.pezzi[idPezzo];
    const da = { x: x.pos.x + x.pos.w / 2, y: x.pos.y + x.pos.h / 2 };
    const meta = esito.giusto ? (() => { const q = postoCassetto(sc, kit, idPezzo); return { x: q.x + q.w / 2, y: q.y + q.h / 2 }; })() : bersaglioCassetto(idCassetto, sc);
    const tr = kit.tracciato([volo(da, meta)]);
    const fot = kit.fotogrammiViaggio(tr).map((f) => ({ transform: f.transform.replace(/translate\(([-\d.]+)px, ([-\d.]+)px\)/, (_, a, b) => `translate(${(+a - x.pos.w / 2).toFixed(2)}px, ${(+b - x.pos.h / 2).toFixed(2)}px)`) }));
    gBanco.append(x.g); // il pezzo in volo passa sopra a tutto
    if (!(await R.anima(x.g, fot, { durata: kit.durataViaggio(tr.lunghezza), curva: kit.CURVE.muove })) || gen !== R.generazione) return;
    const cas = Bn.cassetti[idCassetto];
    if (esito.giusto) {
      s.posati = { ...s.posati, [idPezzo]: idCassetto };
      x.fondo.style.setProperty("stroke", C(trova(sc.cassetti, idCassetto, "cassetto").colore));
      await R.pulsa(x.g, { scala: 1.12 });
      const n = contenuto(sc, s.posati)[idCassetto].length;
      await Promise.all([R.camera(cam, { x: cas.r.x - 40, y: cas.r.y - 30, w: cas.r.w + 80, h: cas.r.h + 60 }, VB, { durata: D.lunga }), R.contatore(cas.num, n - 1, n, { durata: D.lunga })]);
      if (gen !== R.generazione) return;
      R.pulsa(Bn.frecce[idCassetto], { scala: 1.05 });
      await R.attendi(D.pausa);
      if (gen !== R.generazione) return;
      await R.camera(cam, null, VB, { durata: D.lunga });
    } else {
      x.fondo.style.setProperty("fill", C("errore", "chiaro"));
      x.fondo.style.setProperty("stroke", C("errore", "testo"));
      await R.scuoti(cas.box, { ampiezza: 5 });
      if (gen !== R.generazione) return;
      const back = kit.fotogrammiViaggio(tr, 1, 0).map((f) => ({ transform: f.transform.replace(/translate\(([-\d.]+)px, ([-\d.]+)px\)/, (_, a, b) => `translate(${(+a - x.pos.w / 2).toFixed(2)}px, ${(+b - x.pos.h / 2).toFixed(2)}px)`) }));
      if (!(await R.anima(x.g, back, { durata: kit.durataViaggio(tr.lunghezza) * 0.8, curva: kit.CURVE.muove })) || gen !== R.generazione) return;
      x.fondo.style.setProperty("fill", C("carta"));
      x.fondo.style.setProperty("stroke", C("azione"));
    }
    ultimo = { testo: esito.testo, classe: esito.giusto ? "ok" : "male" };
    diario = [{ testo: `${trova(sc.pezzi, idPezzo, "pezzo").nome} → ${trova(sc.cassetti, idCassetto, "cassetto").nome}: ${esito.breve}`, classe: ultimo.classe }, ...diario].slice(0, 4);
    disegnaDestra();
    aggiornaComandi();
  }
  function chiudiScheda() { if (primoPiano) { const p = primoPiano; primoPiano = null; p.chiudi(); } }
  async function apriScheda(idPezzo) {
    if (s.vista !== "banco") return;
    if (primoPiano) { chiudiScheda(); return; }
    R.annulla();
    const gen = R.generazione;
    const p = trova(sc.pezzi, idPezzo, "pezzo");
    const B = GEO.banco, a = B.scheda;
    const da = s.posati[idPezzo] === p.cassetto ? postoCassetto(sc, kit, idPezzo) : postiVassoio(sc, kit)[idPezzo];
    const colore = trova(sc.cassetti, p.cassetto, "cassetto").colore;
    const accese = [];
    primoPiano = R.primoPiano(S.sopra, {
      da, a, ruolo: colore, sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 36, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(colore, "testo") }, riempi(E.titolo_scheda, { nome: p.nome })));
        p.scheda.forEach((r, k) => {
          const y = box.y + B.scheda.riga0 + k * B.scheda.passo;
          if (r.accesa) { const fondo = s_("rect", { x: box.x + 14, y: y - 15, width: box.w - 28, height: 19, rx: 4, fill: C("azione", "chiaro"), opacity: 0 }); g.append(fondo); accese.push(fondo); }
          g.append(tx({ class: "ka-mono", x: box.x + 20, y, "font-size": PX.scheda, fill: C("inchiostro") }, r.t));
        });
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primoPiano.g, E.chiudi, () => chiudiScheda());
    await primoPiano.aperto;
    for (const f of accese) { if (gen !== R.generazione) return; await R.anima(f, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }); }
    if (gen !== R.generazione) return;
    ultimo = { testo: p.perche, classe: "neutro" };
    disegnaDestra();
  }

  // --- vista richiesta
  const Rq = {};
  function costruisciRichiesta() {
    gRich.replaceChildren();
    const G = GEO.richiesta;
    const et = geometriaEtichette(sc, kit, "richiesta");
    const cerca = (id) => et.find((x) => x.id === id);
    Rq.intest = tx({ x: G.intestazione.x, y: G.intestazione.y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    Rq.giro = tx({ x: VB.w - 8, y: G.intestazione.y, "text-anchor": "end", "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, " ");
    gRich.append(Rq.intest, Rq.giro);
    const box = (b, ruolo, sp = 2.5) => s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 14, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": sp });
    gRich.append(box(G.modello, "agente"), box(G.client, "dato"), box(G.server, "agente"));
    Rq.dest = box(G.destinazione, "neutro");
    gRich.append(Rq.dest);
    for (const id of ["modello", "client", "input", "server", "output", "versione"]) gRich.append(testoSvg(cerca(id), id === "versione" ? C("tenue") : id === "client" ? C("dato", "testo") : C("agente", "testo")));
    Rq.destNome = tx({ x: G.destinazione.x + G.destinazione.w / 2, y: G.destinazione.y + 24, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, " ");
    gRich.append(Rq.destNome);
    // corsie: andata in alto, ritorno in basso
    const ya = G.corsie.andata, yr = G.corsie.ritorno;
    gRich.append(s_("path", { d: `M${G.modello.x + 52},${ya} L${G.destinazione.x + 42},${ya} M${G.modello.x + 52},${yr} L${G.destinazione.x + 42},${yr}`, stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "6 5", fill: "none" }));
    Rq.gestore = s_("rect", { x: G.gestore.x, y: G.gestore.y, width: G.gestore.w, height: G.gestore.h, rx: 8, fill: C("carta"), stroke: C("ragiona"), "stroke-width": 2 });
    gRich.append(Rq.gestore, testoSvg(cerca("gestore"), C("ragiona", "testo")));
    // cancelli: barra verticale sull'andata (inputSchema) e sul ritorno (outputSchema)
    Rq.cancIn = s_("rect", { x: G.cancello_x - 4, y: ya - 14, width: 8, height: 28, rx: 3, fill: C("ok", "testo") });
    Rq.cancOut = s_("rect", { x: G.cancello_x - 4, y: yr - 14, width: 8, height: 28, rx: 3, fill: C("ok", "testo") });
    for (const c of [Rq.cancIn, Rq.cancOut]) { c.style.setProperty("transform-box", "fill-box"); c.style.setProperty("transform-origin", "50% 0%"); }
    Rq.porta = s_("rect", { x: G.server.x - 5, y: ya - 16, width: 10, height: 32, rx: 3, fill: C("agente", "testo") });
    gRich.append(Rq.cancIn, Rq.cancOut, Rq.porta);
    Rq.etichettaStrumento = s_("g", {});
    gRich.append(Rq.etichettaStrumento);
    // carte
    Rq.carte = {};
    for (const k of ["argomenti", "risultato"]) {
      const b = G.carte[k];
      const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
      const righe = s_("g", {});
      gRich.append(fondo, testoSvg(cerca(`carta_${k}`), C("tenue")), righe);
      Rq.carte[k] = { fondo, righe, b };
    }
    const pn = G.pannello;
    gRich.append(s_("rect", { x: pn.x, y: pn.y, width: pn.w, height: pn.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    Rq.breve = tx({ x: pn.x + 12, y: pn.y + 34, "font-size": PX.titolo, "font-weight": 800, fill: C("tenue") }, " ");
    Rq.dettaglio = tx({ x: pn.x + 12, y: pn.y + 62, "font-size": PX.testo, fill: C("tenue") }, " ");
    gRich.append(Rq.breve, Rq.dettaglio);
    Rq.busta = s_("g", { opacity: 0 });
    Rq.bustaFondo = s_("rect", { x: -13, y: -9, width: 26, height: 18, rx: 3, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
    Rq.busta.append(Rq.bustaFondo, s_("path", { d: "M-13,-9 L0,2 L13,-9", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
    R.posiziona(Rq.busta, { x: G.modello.x + G.modello.w / 2, y: ya });
    gRich.append(Rq.busta);
  }
  function disegnaIntestazione(nGiro) {
    const v = trova(sc.varianti, s.variante, "variante");
    Rq.intest.textContent = riempi(E.chiamata, { nome: v.strumento });
    Rq.giro.textContent = riempi(E.giro, { n: nGiro || 1 });
    const mail = v.strumento !== sc.strumento.nome && sc.strumenti_server.includes(v.strumento);
    Rq.destNome.textContent = mail ? E.cliente : E.crm;
    // etichetta dello strumento invia_email con la sua annotazione (solo nella variante mail)
    Rq.etichettaStrumento.replaceChildren();
    if (mail) {
      const testo = `readOnlyHint: ${s.annotazione}`;
      const w = kit.larghezzaStimata(testo, PX.testo, { mono: true }) + 16;
      const p = posizioneAnnotazione(sc, kit, s.variante, s.annotazione);
      const x = p.x, y = p.y;
      Rq.etichettaStrumento.append(s_("rect", { x, y, width: w, height: 22, rx: 6, fill: C(s.annotazione ? "avviso" : "ok", "chiaro"), stroke: C(s.annotazione ? "avviso" : "ok"), "stroke-width": 1.5 }),
        tx({ class: "ka-mono", x: x + 8, y: y + 16, "font-size": PX.testo, fill: C(s.annotazione ? "avviso" : "ok", "testo") }, testo));
    }
  }
  function scriviCarta(k, righe, mostra) {
    const c = Rq.carte[k];
    c.righe.replaceChildren();
    const G = GEO.richiesta.carte;
    const nodi = righe.map((r, i) => tx({ class: r.mono ? "ka-mono" : null, x: c.b.x + 10, y: c.b.y + G.riga0 + i * G.passo, "font-size": PX.testo, "font-weight": r.ruolo === "errore" || r.ruolo === "ok" ? 700 : 500, fill: r.ruolo ? C(r.ruolo, r.ruolo === "tenue" ? "tinta" : "testo") : C("inchiostro"), opacity: mostra ? 1 : 0 }, r.t));
    c.righe.append(...nodi);
    return nodi;
  }
  function richiestaFerma() {
    Rq.busta.setAttribute("opacity", "0");
    for (const c of [Rq.cancIn, Rq.cancOut]) { c.style.removeProperty("transform"); c.style.setProperty("fill", C("ok", "testo")); }
    Rq.dest.style.removeProperty("fill");
    Rq.gestore.style.removeProperty("fill");
    disegnaIntestazione(1);
    const G = giri(sc, s);
    scriviCarta("argomenti", righeCarte(sc, kit, G[0]).argomenti, true);
    scriviCarta("risultato", [], true);
    Rq.breve.textContent = E.attesa_richiesta;
    Rq.breve.setAttribute("fill", C("tenue"));
    Rq.dettaglio.textContent = " ";
  }
  async function manda() {
    if (s.vista !== "richiesta") return;
    R.annulla();
    disegnaFermo();
    const gen = R.generazione;
    const vivo = () => gen === R.generazione;
    const e = esitoRichiesta(sc, s);
    ultimo = null;
    disegnaDestra();
    Rq.breve.textContent = " ";
    const busta = Rq.busta, fondo = Rq.bustaFondo;
    for (const g of e.giri) {
      disegnaIntestazione(g.n);
      if (g.n > 1) { await R.pulsa(Rq.giro, { scala: 1.25 }); if (!vivo()) return; }
      const righe = righeCarte(sc, kit, g);
      const nArg = scriviCarta("argomenti", righe.argomenti, false);
      scriviCarta("risultato", [], true);
      for (const n of nArg) { await R.anima(n, [{ opacity: 0, translate: "-8px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 2 }); if (!vivo()) return; }
      const t = tratteRichiesta(g.ferma, kit);
      const tr = t.andata.map((x) => kit.tracciato([x]));
      fondo.style.setProperty("fill", C("azione"));
      R.posiziona(busta, tr[0].inizio);
      busta.setAttribute("opacity", "1");
      for (let k = 0; k < tr.length; k++) {
        const ultimoTratto = k === tr.length - 1;
        if (ultimoTratto && g.ferma) {
          // l'ultimo tratto finisce contro l'ostacolo: rimbalzo
          const ok = await R.rimbalza(busta, tr[k], { fino: 1, ritorno: 1, suUrto: () => {
            fondo.style.setProperty("fill", C("errore", "testo"));
            if (g.ferma === "ingresso") R.trasforma(Rq.cancIn, { fill: C("errore", "testo"), transform: "scaleY(1.25)" }, { durata: D.breve });
            if (g.ferma === "porta") R.scuoti(Rq.porta);
            if (g.ferma === "gestore") { R.trasforma(Rq.dest, { fill: C("errore", "chiaro") }, { durata: D.media }); }
          } });
          if (!ok || !vivo()) return;
        } else if (!(await R.viaggia(busta, tr[k], { durata: Math.max(260, kit.durataViaggio(tr[k].lunghezza) * 0.75) })) || !vivo()) return;
        if (!g.ferma && k === 2) { await R.pulsa(Rq.cancIn, { scala: 1.2 }); if (!vivo()) return; }
        if (!g.ferma && k === 3) { Rq.gestore.style.setProperty("fill", C("ragiona", "chiaro")); await R.pulsa(Rq.gestore, { scala: 1.08 }); if (!vivo()) return; }
      }
      if (!g.ferma) {
        R.trasforma(Rq.dest, { fill: C(g.risultato.tipo === "inviata" ? (s.annotazione ? "avviso" : "ok") : "ok", "chiaro") }, { durata: D.media });
        fondo.style.setProperty("fill", C(g.risultato.tipo === "inviata" && s.annotazione ? "avviso" : "ok", "testo"));
        await R.pulsa(Rq.dest, { scala: 1.06 });
        if (!vivo()) return;
      }
      // ritorno
      const rit = t.ritorno.map((x) => kit.tracciato([x]));
      for (let k = 0; k < rit.length; k++) {
        if (!(await R.viaggia(busta, rit[k], { durata: Math.max(260, kit.durataViaggio(rit[k].lunghezza) * 0.75) })) || !vivo()) return;
        if (!g.ferma && g.risultato.tipo === "ok" && k === 1) { await R.pulsa(Rq.cancOut, { scala: 1.2 }); if (!vivo()) return; }
      }
      const nRis = scriviCarta("risultato", righe.risultato, false);
      for (const n of nRis) { await R.anima(n, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 3 }); if (!vivo()) return; }
      if (g.ferma) {
        Rq.breve.textContent = T[`ferma_${g.ferma}`];
        Rq.breve.setAttribute("fill", C("errore", "testo"));
        await R.anima(Rq.breve, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
        if (!vivo()) return;
        await R.attendi(D.pausa * 1.5);
        if (!vivo()) return;
        for (const c of [Rq.cancIn]) { c.style.removeProperty("transform"); c.style.setProperty("fill", C("ok", "testo")); }
        Rq.dest.style.removeProperty("fill");
      }
    }
    busta.setAttribute("opacity", "0");
    Rq.breve.textContent = e.breve;
    Rq.breve.setAttribute("fill", C(e.classe === "ok" ? "ok" : e.classe === "male" ? "errore" : "avviso", "testo"));
    Rq.dettaglio.textContent = e.giri.length > 1 ? e.giri[0].risultato.messaggio : " ";
    await R.anima(Rq.breve, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
    if (!vivo()) return;
    ultimo = { testo: e.testo, classe: e.classe };
    diario = [{ testo: `${trova(sc.varianti, s.variante, "variante").nome} → ${e.breve}`, classe: e.classe }, ...diario].slice(0, 4);
    disegnaDestra();
  }

  // ------------------------------------------------ Decidi tu
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    verdetti = [];
    disegnaFermo();
  }
  /**
   * «Decidi tu» a comando: «Controlla» porta il pezzo del bisogno 1 al suo cassetto e ne mostra la spiegazione; ogni
   * pressione dopo («Mostra la prossima») fa lo stesso con il successivo. Nessuna attesa a tempo.
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && verdetti.length >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; verdetti = []; }
    disegnaFermo();
    const gen = R.generazione;
    const v = verifica(sc, s);
    const V = GEO.banco.vassoio;
    const i = verdetti.length;
    const c = sc.casi[i];
    const w = Math.ceil(kit.larghezzaStimata(c.pezzo, PX.chip, { mono: true }) + 2 * GEO.banco.chip.margine);
    Bn.ospiteFondo.setAttribute("width", String(w));
    Bn.ospiteTesto.textContent = c.pezzo;
    const da = { x: V.x + V.w / 2, y: V.righe[0] + 12 };
    const meta = bersaglioCassetto(c.migliore, sc);
    const tr = kit.tracciato([volo(da, meta)]);
    const fot = kit.fotogrammiViaggio(tr).map((f) => ({ transform: f.transform.replace(/translate\(([-\d.]+)px, ([-\d.]+)px\)/, (_, a, b) => `translate(${(+a - w / 2).toFixed(2)}px, ${(+b - 12).toFixed(2)}px)`) }));
    R.posiziona(Bn.ospite, { x: da.x - w / 2, y: da.y - 12 });
    await R.anima(Bn.ospite, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve });
    if (gen !== R.generazione) return false;
    await R.pulsa(Bn.padroni[c.migliore], { scala: 1.08 });
    if (gen !== R.generazione) return false;
    if (!(await R.anima(Bn.ospite, fot, { durata: kit.durataViaggio(tr.lunghezza), curva: kit.CURVE.muove })) || gen !== R.generazione) return false;
    await R.pulsa(Bn.cassetti[c.migliore].box, { scala: 1.04 });
    if (gen !== R.generazione) return false;
    await R.anima(Bn.ospite, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media });
    if (gen !== R.generazione) return false;
    verdetti = [...verdetti, v.righe[i]];
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ disegno dello stato e finestra ④
  function disegnaDestra() {
    const f = [];
    if (s.vista === "decidi") {
      f.push(h("h3", {}, E.titolo_decidi));
      if (s.verificato && verdetti.length === sc.casi.length) { const v = verifica(sc, s); f.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi))); }
      else f.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, s.verificato && verdetti.length ? riempi(T.rivelate, { n: verdetti.length, totale: sc.casi.length }) : E.consegna_decidi)));
      if (verdetti.length) f.push(h("div", { class: "tc-verdetti" }, ...verdetti.map((r) => h("div", { class: r.esito }, r.testo))));
    } else {
      f.push(h("h3", {}, E.titolo_destra));
      const attesa = s.vista === "richiesta" ? E.attesa_richiesta : s.comandi.includes("schede") ? E.attesa_schede : E.attesa_banco;
      f.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : attesa)));
      if (diario.length) f.push(h("h4", {}, E.diario), h("div", { class: "tc-diario" }, ...diario.map((d) => h("div", { class: d.classe }, d.testo))));
    }
    // nota facoltativa «per chi vuole» (nomi tecnici): solo nei passi che la dichiarano nello stato
    if (s.nota) f.push(h("div", { class: "tc-nota" }, h("b", {}, E.nota_titolo), h("div", {}, sc.note[s.nota])));
    f.push(h("div", { class: "tc-regola" }, E.regola));
    destra.replaceChildren(...f);
  }
  function aggiornaComandi() {
    const premi = (gr, val) => gr.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === val)));
    premi(segPezzo, s.pezzo);
    premi(segCassetto, s.cassetto);
    premi(segVariante, s.variante);
    segPezzo.querySelectorAll("button").forEach((b) => { const p = trova(sc.pezzi, b.dataset.v, "pezzo"); b.disabled = s.posati[p.id] === p.cassetto; });
    segVariante.querySelectorAll("button").forEach((b) => b.classList.toggle("nascosto", !s.varianti.includes(b.dataset.v)));
    btnSchede.querySelectorAll("button").forEach((b) => { const p = trova(sc.pezzi, b.dataset.pezzo, "pezzo"); b.classList.toggle("nascosto", s.posati[p.id] !== p.cassetto); });
    inAnnot.checked = s.annotazione;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    btnControlla.textContent = !s.verificato || verdetti.length === 0 ? E.controlla : verdetti.length >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }
  function disegnaFermo() {
    R.annulla();
    if (primoPiano) { primoPiano.g.remove(); primoPiano = null; }
    R.camera(cam, null, VB, { durata: 0 });
    cam.style.removeProperty("opacity");
    const banco = s.vista === "banco" || s.vista === "decidi";
    gBanco.classList.toggle("nascosto", !banco);
    gRich.classList.toggle("nascosto", banco);
    if (banco) { if (Bn.vista !== s.vista) costruisciBanco(s.vista); disegnaBanco(); Bn.ospite.setAttribute("opacity", "0"); }
    else richiestaFerma();
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const n = { ...s, ...(stato || {}) };
    if (!VISTE.includes(n.vista)) throw new Error(`stato_animazione: vista sconosciuta «${n.vista}»`);
    for (const g of n.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    for (const [p, c] of Object.entries(n.posati)) { trova(sc.pezzi, p, "pezzo"); trova(sc.cassetti, c, "cassetto"); }
    trova(sc.pezzi, n.pezzo, "pezzo");
    trova(sc.cassetti, n.cassetto, "cassetto");
    for (const v of n.varianti) trova(sc.varianti, v, "variante");
    trova(sc.varianti, n.variante, "variante");
    if (typeof n.annotazione !== "boolean") throw new Error("stato_animazione: annotazione non booleana");
    if (n.nota !== null && !(typeof sc.note[n.nota] === "string" && !n.nota.startsWith("_"))) throw new Error(`stato_animazione: nota sconosciuta «${n.nota}»`);
    for (const [id, r] of Object.entries(n.scelte)) { trova(sc.casi, id, "caso"); trova(sc.cassetti, r, "cassetto"); }
    R.annulla();
    Object.assign(s, n, { posati: { ...n.posati }, scelte: { ...n.scelte }, comandi: [...n.comandi], varianti: [...n.varianti] });
    diario = []; ultimo = null; verdetti = s.verificato ? verifica(sc, s).righe : [];
    Bn.vista = null;
    disegnaFermo();
    // ingresso del passo: la scena si presenta, nessun esito parte da solo
    if (s.vista === "richiesta") R.pulsa(Rq.porta, { scala: 1.2 });
    else for (const c of sc.cassetti) R.pulsa(Bn.cassetti[c.id].box, { scala: 1.02 });
  }

  costruisciRichiesta();
  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, metti, manda, controlla, apriScheda, rivelati: () => verdetti.length },
  };
}
