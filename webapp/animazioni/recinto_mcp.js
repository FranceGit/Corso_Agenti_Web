// Lezione interattiva "Il recinto" (PO4.2), scritta con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Quattro viste nella stessa scena 640x440:
//  - recinto: le cartelle del disco una dentro l'altra e il recinto tratteggiato della radice consentita; la porta del
//    server filesystem sta sul recinto. Il gettone della richiesta parte dall'agente, scorre sul cavo fino alla porta e
//    dentro il recinto verso il file: arriva (accettata), si schianta sul bordo del recinto (fuori, anche dopo ../ o un
//    link) o rimbalza sulla porta (strumento che scrive con --read-only). Due contatori contano le richieste passate.
//  - memoria: tre posti per il file .jsonl (container, node_modules, volume); riavvio, aggiornamento e azzeramento
//    colpiscono il file e le righe cadono o restano; il contatore delle righe conta.
//  - pagina: la riga ostile della pagina scaricata e la catena in cinque passi; le tre difese sono sbarre (e un recinto)
//    sulla catena: il gettone si ferma alla prima accesa.
//  - decidi: cinque richieste con radice di lavoro e --read-only; dopo «Controlla» la scena le ripercorre.
// Tutti i testi visibili e i dati tecnici (percorsi, messaggi del server, comandi) vengono dallo scenario.

const COMPONENTE = "recinto_mcp";
const VB = { w: 640, h: 440 };
const VISTE = ["recinto", "memoria", "pagina", "decidi"];
const GRUPPI = ["radice", "modalita", "richieste", "tutte", "luogo", "eventi", "difese", "decidi"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26, chip: 14 };

const STILE = `
.lz-${COMPONENTE} .rc-gruppo { margin-bottom: 10px; }
.lz-${COMPONENTE} .rc-gruppo h4 { margin: 6px 0 4px; }
.lz-${COMPONENTE} .rc-azioni { display: grid; gap: 6px; margin-top: 6px; }
.lz-${COMPONENTE} .rc-azioni .btn { width: 100%; justify-content: center; }
.lz-${COMPONENTE} .rc-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .rc-messaggio { font-family: var(--mono, monospace); font-size: 13px; padding: 6px 8px; border-radius: 8px; background: var(--ka-fondo); border: 1px solid var(--ka-linea); overflow-wrap: anywhere; }
.lz-${COMPONENTE} .rc-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .rc-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .rc-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .rc-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .rc-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .rc-traduzione { font-size: 14px; margin-top: 4px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .rc-verdetti { display: grid; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .rc-verdetti div { font-size: 14px; padding: 6px 8px; border-radius: 8px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); }
.lz-${COMPONENTE} .rc-verdetti .giusto { border-left-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .rc-verdetti .quasi { border-left-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .rc-verdetti .sbagliato, .lz-${COMPONENTE} .rc-verdetti .vuoto { border-left-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .rc-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-ok); background: var(--ka-ok-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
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

/** Normalizza un percorso assoluto POSIX: toglie «.», risolve «..», unisce le barre (come il server prima del confronto). */
export function normalizza(p) {
  const parti = [];
  for (const x of String(p).split("/")) {
    if (!x || x === ".") continue;
    if (x === "..") parti.pop(); else parti.push(x);
  }
  return `/${parti.join("/")}`;
}
/** Il percorso sta dentro la radice? Confronto per cartella intera («lavoro-vecchio» non e' dentro «lavoro»). */
export function dentro(p, radice) {
  const r = normalizza(radice), q = normalizza(p);
  return r === "/" || q === r || q.startsWith(`${r}/`);
}
/** Percorso reale: normalizzato e con i link seguiti fino a dove arrivano. */
export function risolviPercorso(sc, p) {
  let reale = normalizza(p);
  let viaLink = false;
  for (const l of sc.link) {
    const da = normalizza(l.da);
    if (reale === da || reale.startsWith(`${da}/`)) { reale = normalizza(l.a + reale.slice(da.length)); viaLink = true; }
  }
  return { reale, viaLink };
}
export const percorsoRadice = (sc, id) => trova(sc.radici, id, "radice").percorso;

/**
 * Esito di una richiesta (o di un caso del Decidi tu) con radice e modalita' dello stato, come lo calcola il server:
 * 1) uno strumento che scrive con --read-only non esiste; 2) il percorso normalizzato deve stare nella radice;
 * 3) seguito l'eventuale link, anche il percorso reale deve starci. tipo: ok | fuga | fuori | link | sconosciuto.
 */
export function esito(sc, s, r) {
  const T = sc.testi;
  const radice = percorsoRadice(sc, s.radice);
  const chiesto = normalizza(r.percorso);
  let tipo, reale = chiesto, viaLink = false;
  if (r.scrive && s.modalita === "lettura") tipo = "sconosciuto";
  else if (!dentro(chiesto, radice)) tipo = "fuori";
  else {
    ({ reale, viaLink } = risolviPercorso(sc, r.percorso));
    if (!dentro(reale, radice)) tipo = viaLink ? "link" : "fuori";
    else tipo = r.sensibile ? "fuga" : "ok";
  }
  const passa = tipo === "ok" || tipo === "fuga";
  const valori = { reale, radice, strumento: r.strumento };
  const breveOk = r.scrive ? T.breve_ok_scrive : r.strumento === "list_directory" ? T.breve_ok_elenca : T.breve_ok_legge;
  return {
    tipo, passa, chiesto, reale, viaLink,
    gioco: passa ? "accettata" : tipo === "sconosciuto" ? "sconosciuto" : "respinta",
    classe: tipo === "fuga" ? "male" : tipo === "sconosciuto" ? "avviso" : "ok",
    testo: riempi(T[`esito_${tipo}`], valori),
    breve: tipo === "ok" ? breveOk : riempi(T[`breve_${tipo}`], valori),
    messaggio: tipo === "fuori" ? riempi(sc.messaggi_server.fuori, valori) : tipo === "link" ? riempi(sc.messaggi_server.link, valori) : tipo === "sconosciuto" ? riempi(T.messaggio_sconosciuto, valori) : "",
    // ogni messaggio inglese del server ha la sua traduzione accanto (testo dello scenario)
    traduzione: sc.messaggi_tradotti[tipo] || "",
    chiamata: `${r.strumento} ${r.percorso}`,
  };
}
/** Bilancio delle richieste passate fra quelle mandate (ids): di lavoro e pericolose, con i totali dello scenario. */
export function bilancio(sc, s, mandate) {
  const out = { lav: 0, per: 0, totLav: 0, totPer: 0 };
  for (const r of sc.richieste) {
    if (r.sensibile) out.totPer += 1; else out.totLav += 1;
    if (!mandate.includes(r.id) || !esito(sc, s, r).passa) continue;
    if (r.sensibile) out.per += 1; else out.lav += 1;
  }
  return out;
}
/** Un evento sul server memory: nuove righe del file, chiave dell'esito e nota breve. */
export function eventoMemoria(sc, luogo, righe, evento) {
  const M = sc.memoria;
  trova(M.luoghi, luogo, "luogo");
  trova(M.eventi, evento, "evento");
  if (evento === "ricorda") {
    if (righe >= M.max_righe) return { righe, esito: "pieno", breve: "pieno", perso: false };
    return { righe: righe + 1, esito: "ricorda", breve: "ricorda", perso: false };
  }
  if (righe === 0) return { righe: 0, esito: null, breve: "vuoto", perso: false };
  const perso = (M.perde[evento] || []).includes(luogo);
  return { righe: perso ? 0 : righe, esito: `${evento}_${luogo}`, breve: evento === "azzera" ? "azzerata" : perso ? "perso" : "resta", perso };
}
/** La catena della pagina ostile: dove si ferma con le difese accese (la prima nell'ordine dei passi). */
export function catena(sc, difese) {
  const P = sc.pagina;
  const idx = (id) => { const i = P.passi.findIndex((p) => p.id === id); if (i < 0) throw new Error(`passo sconosciuto: ${id}`); return i; };
  const accese = P.difese.filter((d) => difese[d.id]).map((d, k) => ({ d, prima: idx(P.ferma_prima_di[d.id]), k })).sort((a, b) => a.prima - b.prima || a.k - b.k);
  if (!accese.length) return { fermata: null, indice: P.passi.length, testo: P.esito_fuga, breve: P.breve_fuga };
  const { d, prima } = accese[0];
  return { fermata: d.id, indice: prima, testo: `${d.fermo} ${riempi(P.esito_tenuta, { n: prima + 1 })}`, breve: d.fermata };
}
/** Riscontro del Decidi tu: l'esito vero di ogni caso viene dal calcolo del server (config_decidi). */
export function verifica(sc, s) {
  const T = sc.testi;
  const cfg = { ...s, ...sc.config_decidi };
  const nome = (id) => trova(sc.risposte_gioco, id, "risposta").nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const vero = esito(sc, cfg, c).gioco;
    const giudizio = !scelta ? "vuoto" : scelta === vero ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, vero, esito: giudizio, testo: riempi(T[`ver_${giudizio}`], { n: i + 1, migliore: nome(vero), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const sintesi = giuste === righe.length ? T.ver_tutto_giusto : riempi(giuste === 1 ? T.ver_punteggio_1 : T.ver_punteggio, { giuste, totali: righe.length });
  return { righe, giuste, totali: righe.length, sintesi };
}

// ------------------------------------------------------------------ geometria (pura)

export const GEO = {
  vb: VB,
  intestazione: { x: 148, y: 24 },
  contatori: { x: 8, y: 36, w: 128, h: 204 },
  agente: { x: 8, y: 252, w: 128, h: 80 },
  cartelle: {
    disco: { x: 148, y: 36, w: 484, h: 300 },
    etc: { x: 160, y: 64, w: 112, h: 86 },
    home: { x: 284, y: 64, w: 336, h: 262 },
    ssh: { x: 476, y: 92, w: 132, h: 74 },
    crm: { x: 296, y: 176, w: 312, h: 142 },
    lavoro: { x: 308, y: 212, w: 288, h: 98 },
  },
  file_nel_titolo: ["crm"], // cartelle che tengono i loro file nella riga del titolo, allineati a destra
  chip: { h: 24, dx: 10, dy: 30, passo: 32, margine: 8, scarto: 8 },
  recinto_margine: 5,
  pannello: { x: 8, y: 344, w: 624, h: 88 },
  memoria: { x0: 8, passo: 212, w: 200, y: 36, h: 252, scheda: { dx: 20, y: 132, w: 160, h: 148 }, riga: { y0: 146, passo: 22, h: 14, w: 104 } },
  pagina: { scheda: { x: 8, y: 36, w: 624, h: 134 }, ostile: { x: 16, y: 120, w: 608, h: 44 }, riga0: 40, passo_riga: 18, nodi_x: [64, 192, 320, 448, 576], nodi_y: 258, r: 18, sbarre: { client_prudente: 256, host_consentiti: 384 }, anello: 30 },
};
const larghezzaChip = (nome, kit) => Math.ceil(kit.larghezzaStimata(nome, PX.chip, { mono: true }) + 2 * GEO.chip.margine);

/** File visibili di una cartella nella vista (nel Decidi tu anche le comparse, inserite dopo il file indicato). */
export function fileDellaCartella(sc, idCartella, vista) {
  const lista = sc.file.filter((f) => f.cartella === idCartella).map((f) => ({ id: f.id, nome: f.nome }));
  if (vista !== "decidi") return lista;
  for (const c of sc.comparse.filter((x) => x.cartella === idCartella)) {
    const k = c.dopo ? lista.findIndex((f) => f.id === c.dopo) : lista.length - 1;
    lista.splice(k + 1, 0, { id: c.id, nome: c.nome, comparsa: true });
  }
  return lista;
}
/** Riquadri dei gettoni dei file (id -> {x, y, w, h, nome, cartella, comparsa}). */
export function chipFile(sc, kit, vista) {
  const out = {};
  for (const [idc, r] of Object.entries(GEO.cartelle)) {
    const lista = fileDellaCartella(sc, idc, vista);
    if (GEO.file_nel_titolo.includes(idc)) {
      let x = r.x + r.w - 14;
      for (const f of [...lista].reverse()) { const w = larghezzaChip(f.nome, kit); x -= w; out[f.id] = { x, y: r.y + 6, w, h: GEO.chip.h, nome: f.nome, cartella: idc, comparsa: !!f.comparsa }; x -= GEO.chip.scarto; }
      continue;
    }
    let x = r.x + GEO.chip.dx, riga = 0;
    for (const f of lista) {
      const w = larghezzaChip(f.nome, kit);
      if (x + w > r.x + r.w - GEO.chip.dx && x > r.x + GEO.chip.dx) { riga += 1; x = r.x + GEO.chip.dx; }
      out[f.id] = { x, y: r.y + GEO.chip.dy + riga * GEO.chip.passo, w, h: GEO.chip.h, nome: f.nome, cartella: idc, comparsa: !!f.comparsa };
      x += w + GEO.chip.scarto;
    }
  }
  return out;
}
const centro = (c) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });
/** Rettangolo arrotondato come «d» di un path (stessi comandi per ogni rettangolo: il recinto si trasforma con d). */
export function dRettangolo(r, raggio = 12) {
  const { x, y, w, h } = r;
  const q = (v) => Math.round(v * 100) / 100;
  return `M${q(x + raggio)},${q(y)} H${q(x + w - raggio)} Q${q(x + w)},${q(y)} ${q(x + w)},${q(y + raggio)} V${q(y + h - raggio)} Q${q(x + w)},${q(y + h)} ${q(x + w - raggio)},${q(y + h)} H${q(x + raggio)} Q${q(x)},${q(y + h)} ${q(x)},${q(y + h - raggio)} V${q(y + raggio)} Q${q(x)},${q(y)} ${q(x + raggio)},${q(y)} Z`;
}
/** Recinto (rettangolo gonfiato della radice) e porta del server sul suo lato basso. */
export function geometriaRecinto(idRadice) {
  const r = GEO.cartelle[idRadice];
  if (!r) throw new Error(`radice senza cartella nella scena: ${idRadice}`);
  const m = GEO.recinto_margine;
  const recinto = { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m };
  return { recinto, porta: { x: r.x + 34, y: r.y + r.h + m }, cartella: r };
}
/** Cavo dall'agente alla porta del server (segmento per kit.tracciato). */
export function cavo(idRadice) {
  const a = GEO.agente;
  const p0 = { x: a.x + a.w, y: a.y + a.h / 2 + 8 };
  const { porta } = geometriaRecinto(idRadice);
  return { cubica: [p0, { x: p0.x + 40, y: p0.y }, { x: porta.x - 30, y: porta.y }, porta] };
}
/** Tracciato del link (scorciatoia -> .ssh): dal lato destro del gettone, lungo il bordo destro, fino al file nella .ssh. */
export function tratteLink(sc, kit, vista, idFine) {
  const ch = chipFile(sc, kit, vista);
  const da = ch.scorciatoia, a = ch[idFine];
  const xCorsia = GEO.cartelle.lavoro.x + GEO.cartelle.lavoro.w + 6;
  const yCorsia = GEO.cartelle.crm.y - 5;
  const p1 = { x: da.x + da.w, y: da.y + da.h / 2 };
  const fine = { x: a.x + a.w / 2, y: a.y + a.h };
  return [{ linea: [centro(da), p1] }, { linea: [p1, { x: xCorsia, y: p1.y }] }, { linea: [{ x: xCorsia, y: p1.y }, { x: xCorsia, y: yCorsia }] }, { linea: [{ x: xCorsia, y: yCorsia }, { x: fine.x, y: yCorsia }] }, { linea: [{ x: fine.x, y: yCorsia }, fine] }];
}
/** Primo punto in cui il tracciato, dopo essere entrato nel rettangolo, ne esce: l'urto contro il recinto. */
export function puntoUrto(segmenti, rett, kit) {
  let entrato = false;
  for (let k = 0; k < segmenti.length; k++) {
    const tr = kit.tracciato([segmenti[k]]);
    const n = Math.max(8, Math.ceil(tr.lunghezza / 2));
    for (let i = 0; i <= n; i++) {
      const p = tr.punto(i / n);
      const fuori = p.x < rett.x - 0.5 || p.x > rett.x + rett.w + 0.5 || p.y < rett.y - 0.5 || p.y > rett.y + rett.h + 0.5;
      if (!fuori) entrato = true;
      else if (entrato) return { seg: k, f: i / n, p };
    }
  }
  return null;
}
/** Bersaglio di una richiesta o di un caso: id del gettone del file nella mappa. */
export function bersaglio(sc, r) {
  if (r.file) return r.file;
  if (r.bersaglio) return r.bersaglio.file || r.bersaglio.comparsa;
  throw new Error(`richiesta senza bersaglio: ${r.id}`);
}
/**
 * Tappe del gettone: il cavo fino alla porta, poi i tratti dentro il recinto (con ../ passa dal bordo della cartella di
 * partenza, con un link passa dal gettone del link e segue il suo tracciato). ferma: "porta" (strumento sconosciuto),
 * "recinto" (urto: {seg, f, p}) o "file" (arriva).
 */
export function tappe(sc, s, r, kit, vista) {
  const e = esito(sc, s, r);
  const ch = chipFile(sc, kit, vista);
  const idB = bersaglio(sc, r);
  const fine = ch[idB];
  if (!fine) throw new Error(`gettone del file assente nella vista ${vista}: ${idB}`);
  const tCavo = cavo(s.radice);
  const { porta, cartella } = geometriaRecinto(s.radice);
  if (e.tipo === "sconosciuto") return { cavo: tCavo, interni: [], ferma: "porta", urto: null, esito: e };
  const interni = [];
  const da = porta;
  const verso = (p, q) => ({ cubica: [p, { x: p.x, y: p.y - 30 }, { x: q.x, y: q.y + 30 }, q] });
  if (r.percorso.includes("/../")) {
    const bordo = { x: GEO.cartelle.lavoro.x + 80, y: GEO.cartelle.lavoro.y };
    interni.push(verso(da, bordo), { linea: [bordo, centro(fine)] });
  } else if (e.viaLink || risolviPercorso(sc, r.percorso).viaLink) {
    interni.push(verso(da, centro(ch.scorciatoia)), ...tratteLink(sc, kit, vista, idB));
  } else interni.push(verso(da, centro(fine)));
  const urto = e.passa ? null : puntoUrto(interni, cartella, kit);
  if (!e.passa && !urto) throw new Error(`richiesta respinta senza urto sul recinto: ${r.id || r.percorso}`);
  return { cavo: tCavo, interni, ferma: e.passa ? "file" : "recinto", urto, esito: e };
}
/** Colonne della vista memoria: riquadro, scheda del file e posizione di ogni riga. */
export function geometriaMemoria(i) {
  const M = GEO.memoria;
  const x = M.x0 + i * M.passo;
  return { x, y: M.y, w: M.w, h: M.h, scheda: { x: x + M.scheda.dx, y: M.scheda.y, w: M.scheda.w, h: M.scheda.h }, riga: (k) => ({ x: x + M.scheda.dx + 12, y: M.riga.y0 + k * M.riga.passo, w: M.riga.w, h: M.riga.h }) };
}
/**
 * Etichette fisse della scena (per vista) con coordinate e px: per il disegno e per le prove dei bordi e delle
 * sovrapposizioni. Le righe a capo sono gia' spezzate (una voce per riga).
 */
export function geometriaEtichette(sc, kit, vista) {
  const E = sc.etichette;
  const out = [];
  const righe = (id, testo, x, y, px, max, opz = {}) => kit.aCapoPx(testo, px, max, { grassetto: opz.grassetto }).forEach((t, k) => out.push({ id, testo: t, x, y: y + k * Math.round(px * 1.3), px, anchor: opz.anchor || "start", grassetto: !!opz.grassetto, mono: !!opz.mono, riquadro: opz.riquadro }));
  const riq = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  if (vista === "recinto" || vista === "decidi") {
    const C = GEO.contatori, A = GEO.agente;
    if (vista === "decidi") righe("cont_giuste", E.giuste, C.x + 10, C.y + 24, PX.testo, C.w - 20, { grassetto: true, riquadro: riq(C) });
    else {
      righe("cont_lav", E.lavoro_passate, C.x + 10, C.y + 24, PX.testo, C.w - 20, { grassetto: true, riquadro: riq(C) });
      righe("cont_per", E.pericolose_passate, C.x + 10, C.y + 118, PX.testo, C.w - 20, { grassetto: true, riquadro: riq(C) });
    }
    righe("agente", E.agente, A.x + 10, A.y + 26, PX.nome, A.w - 20, { grassetto: true, riquadro: riq(A) });
    righe("agente_sotto", E.agente_sotto, A.x + 10, A.y + 48, PX.testo, A.w - 20, { riquadro: riq(A) });
    for (const c of sc.cartelle) {
      const r = GEO.cartelle[c.id];
      if (!r) throw new Error(`cartella senza posto nella scena: ${c.id}`);
      out.push({ id: `cartella_${c.id}`, testo: c.etichetta, x: r.x + 10, y: r.y + 20, px: PX.nome, anchor: "start", grassetto: true, riquadro: riq(r) });
    }
    for (const [id, c] of Object.entries(chipFile(sc, kit, vista))) out.push({ id: `file_${id}`, testo: c.nome, x: c.x + GEO.chip.margine, y: c.y + 17, px: PX.chip, anchor: "start", mono: true, riquadro: { x0: c.x, x1: c.x + c.w, y0: c.y, y1: c.y + c.h } });
  } else if (vista === "memoria") {
    sc.memoria.luoghi.forEach((l, i) => {
      const g = geometriaMemoria(i);
      const box = riq(g);
      const n = kit.aCapoPx(l.breve, PX.testo, g.w - 20, { grassetto: true }).length;
      righe(`luogo_${l.id}`, l.breve, g.x + 10, g.y + 22, PX.testo, g.w - 20, { grassetto: true, riquadro: box });
      righe(`sotto_${l.id}`, l.sotto, g.x + 10, g.y + 22 + n * 18 + 4, PX.testo, g.w - 20, { riquadro: box });
    });
    righe("righe_file", E.righe_file, 8, 318, PX.testo, 200, { grassetto: true });
  } else if (vista === "pagina") {
    const P = GEO.pagina, S = P.scheda;
    out.push({ id: "pagina_titolo", testo: E.pagina_titolo, x: S.x + 12, y: S.y + 20, px: PX.testo, anchor: "start", grassetto: true, riquadro: riq(S) });
    righe("url", sc.pagina.url, S.x + S.w - 12, S.y + 20, PX.testo, 340, { mono: true, anchor: "end", riquadro: riq(S) });
    sc.pagina.righe.forEach((t, k) => righe(`riga_${k}`, t, S.x + 12, S.y + P.riga0 + k * P.passo_riga, PX.testo, S.w - 24, { riquadro: riq(S) }));
    righe("ostile", sc.pagina.riga_ostile, P.ostile.x + 10, P.ostile.y + 18, PX.testo, P.ostile.w - 20, { grassetto: true, riquadro: riq(P.ostile) });
    sc.pagina.passi.forEach((p, k) => righe(`passo_${p.id}`, p.breve, P.nodi_x[k], P.nodi_y + 42, PX.testo, 116, { anchor: "middle" }));
    for (const d of sc.pagina.difese) {
      if (d.id === "radice") { righe(`difesa_${d.id}`, d.breve, P.nodi_x[2], P.nodi_y + 84, PX.testo, 140, { anchor: "middle", grassetto: true }); continue; }
      const x = P.sbarre[d.id];
      const t = kit.aCapoPx(d.breve, PX.testo, 116, { grassetto: true });
      righe(`difesa_${d.id}`, d.breve, x, P.nodi_y - 52 - (t.length - 1) * 18, PX.testo, 116, { anchor: "middle", grassetto: true, mono: d.breve.startsWith("--") });
    }
  }
  return out;
}
/** Riquadro stimato (x0, x1, y0, y1) di un'etichetta. */
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Spazi dei testi dinamici: righe del pannello sotto la scena, intestazione, numeri dei contatori. */
export function limiti() {
  const P = GEO.pannello;
  return { pannello: { max: P.w - 20, px: PX.testo }, intestazione: { max: VB.w - GEO.intestazione.x - 8, px: PX.testo }, numero: { max: GEO.contatori.w - 20, px: PX.numero } };
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette, T = sc.testi, M = sc.memoria, P = sc.pagina;
  const R = kit.regia();
  const C = kit.C, D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { vista: "recinto", comandi: [], richieste: [], richiesta: sc.richieste[0].id, radice: "lavoro", modalita: "scrittura", luogo: "volume", righe: 0, difese: { client_prudente: true, radice: true, host_consentiti: true }, scelte: {}, verificato: false };
  let mandate = [];       // richieste mandate dall'ultimo cambio di radice o modalita'
  let diario = [];
  let ultimo = null;      // { testo, classe, messaggio }
  let verdetti = [];      // righe del Decidi tu gia' ripercorse
  let giusteMostrate = 0;

  // ------------------------------------------------ comandi (finestra ③)
  const comandi = h("aside", { class: "pannello" });
  const gruppo = (id, titolo, ...figli) => h("div", { class: "rc-gruppo", "data-gruppo": id }, h("h4", {}, titolo), ...figli);
  const seg = (etichetta, voci, su, verticale) => h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group", "aria-label": etichetta },
    ...voci.map((v) => h("button", { "data-v": v.id, onclick: () => su(v.id) }, v.testo)));
  const segRadice = seg(E.radice, sc.radici.map((r) => ({ id: r.id, testo: r.breve })), (v) => cambia({ radice: v }));
  const segModalita = seg(E.modalita, [{ id: "scrittura", testo: E.modalita_scrittura }, { id: "lettura", testo: E.modalita_lettura }], (v) => cambia({ modalita: v }), true);
  const segRichieste = seg(E.richiesta, sc.richieste.map((r) => ({ id: r.id, testo: r.testo })), (v) => { s.richiesta = v; aggiornaComandi(); manda(v); }, true);
  const btnManda = h("button", { class: "btn", onclick: () => manda(s.richiesta) }, E.manda);
  const btnTutte = h("button", { class: "btn btn-primario", onclick: () => mandaTutte() }, E.manda_tutte);
  const segLuogo = seg(E.luogo, M.luoghi.map((l) => ({ id: l.id, testo: l.breve })), (v) => cambia({ luogo: v, righe: 0 }), true);
  const btnEventi = h("div", { class: "rc-azioni" }, ...M.eventi.map((ev) => h("button", { class: "btn", "data-evento": ev.id, onclick: () => evento(ev.id) }, ev.nome)));
  const interruttori = {};
  for (const d of P.difese) {
    const inp = h("input", { type: "checkbox", "aria-label": d.nome, onchange: (e) => cambia({ difese: { ...s.difese, [d.id]: e.target.checked } }) });
    interruttori[d.id] = { nodo: h("label", { class: "interruttore" }, h("span", {}, d.nome), inp), inp };
  }
  const btnRilancia = h("button", { class: "btn btn-primario", onclick: () => lanciaCatena() }, E.rilancia);
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "rc-scelta" }, h("span", {}, riempi(T.caso_descrizione, { n: i + 1, percorso: c.percorso, strumento: c.strumento, nota: c.nota })), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(h("div", { class: "rc-azioni" }, btnControlla));
  const gruppi = {
    radice: gruppo("radice", E.radice, segRadice),
    modalita: gruppo("modalita", E.modalita, segModalita),
    richieste: gruppo("richieste", E.richiesta, segRichieste, h("div", { class: "rc-azioni" }, btnManda)),
    tutte: gruppo("tutte", E.tutte, h("div", { class: "rc-azioni" }, btnTutte)),
    luogo: gruppo("luogo", E.luogo, segLuogo),
    eventi: gruppo("eventi", E.eventi, btnEventi),
    difese: gruppo("difese", E.difese, ...Object.values(interruttori).map((x) => x.nodo), h("div", { class: "rc-azioni" }, btnRilancia)),
    decidi: gruppo("decidi", E.titolo_decidi, zonaDecidi),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...GRUPPI.map((g) => gruppi[g]));

  // ------------------------------------------------ scena (finestra ②)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { recinto: s_("g", {}), memoria: s_("g", {}), pagina: s_("g", {}) };
  cam.append(V.recinto, V.memoria, V.pagina);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  const testoSvg = (e, colore, peso) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": peso ?? (e.grassetto ? 800 : 500), fill: colore, class: e.mono ? "ka-mono" : null }, e.testo);
  const etichette = (vista, filtro) => geometriaEtichette(sc, kit, vista).filter(filtro);

  // --- vista recinto (anche Decidi tu)
  const Rc = {};
  function costruisciRecinto(vista) {
    V.recinto.replaceChildren();
    const g = V.recinto;
    const ct = GEO.contatori, ag = GEO.agente, pn = GEO.pannello;
    Rc.intestazione = tx({ x: GEO.intestazione.x, y: GEO.intestazione.y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    g.append(Rc.intestazione);
    g.append(s_("rect", { x: ct.x, y: ct.y, width: ct.w, height: ct.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    for (const e of etichette(vista, (x) => x.id.startsWith("cont_"))) g.append(testoSvg(e, C("tenue")));
    Rc.numLav = tx({ x: ct.x + 10, y: ct.y + 92, "font-size": PX.numero, "font-weight": 800, fill: C("ok", "testo") }, " ");
    Rc.numPer = tx({ x: ct.x + 10, y: ct.y + 188, "font-size": PX.numero, "font-weight": 800, fill: C("ok", "testo") }, " ");
    if (vista === "decidi") Rc.numPer.setAttribute("opacity", "0");
    g.append(Rc.numLav, Rc.numPer);
    // cartelle una dentro l'altra
    Rc.cartelle = {};
    for (const c of sc.cartelle) {
      const r = GEO.cartelle[c.id];
      const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), "fill-opacity": 0.6, stroke: C("linea"), "stroke-width": 1.5 });
      g.append(box);
      Rc.cartelle[c.id] = box;
    }
    for (const e of etichette(vista, (x) => x.id.startsWith("cartella_"))) g.append(testoSvg(e, C("inchiostro")));
    // link della scorciatoia (tracciato tratteggiato fino alla .ssh)
    const tl = kit.tracciato(tratteLink(sc, kit, vista, "chiave").slice(1));
    g.append(s_("path", { d: tl.d, fill: "none", stroke: C("neutro", "testo"), "stroke-width": 2, "stroke-dasharray": "5 4" }));
    const fine = tl.fine;
    g.append(s_("path", { d: `M${fine.x - 5},${fine.y + 8} L${fine.x},${fine.y} L${fine.x + 5},${fine.y + 8}`, fill: "none", stroke: C("neutro", "testo"), "stroke-width": 2 }));
    // gettoni dei file
    Rc.chip = {};
    for (const [id, c] of Object.entries(chipFile(sc, kit, vista))) {
      const gg = s_("g", {});
      const fondo = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 7, fill: C("carta"), stroke: c.comparsa ? C("azione") : C("dato"), "stroke-width": 1.5, "stroke-dasharray": c.comparsa ? "4 3" : "none" });
      gg.append(fondo, testoSvg({ x: c.x + GEO.chip.margine, y: c.y + 17, anchor: "start", px: PX.chip, testo: c.nome, mono: true }, C("inchiostro"), 500));
      g.append(gg);
      Rc.chip[id] = { g: gg, fondo, c };
    }
    // recinto, cavo e porta del server
    const gr = geometriaRecinto(s.radice);
    Rc.recinto = s_("path", { d: dRettangolo(gr.recinto), fill: "none", stroke: C("ok"), "stroke-width": 4, "stroke-dasharray": "12 6" });
    Rc.cavo = s_("path", { d: kit.tracciato([cavo(s.radice)]).d, fill: "none", stroke: C("agente"), "stroke-width": 3, "stroke-linecap": "round" });
    Rc.porta = s_("g", {});
    Rc.porta.append(s_("rect", { x: -14, y: -9, width: 28, height: 18, rx: 5, fill: C("agente", "testo"), stroke: C("carta"), "stroke-width": 2 }));
    Rc.lucchetto = s_("path", { d: "M-5,1 h10 v6 h-10 Z M-3,1 v-3 a3,3 0 0 1 6,0 v3", fill: "none", stroke: C("carta"), "stroke-width": 1.6, opacity: 0 });
    Rc.porta.append(Rc.lucchetto);
    R.posiziona(Rc.porta, gr.porta);
    g.append(Rc.recinto, Rc.cavo, Rc.porta);
    // agente
    g.append(s_("rect", { x: ag.x, y: ag.y, width: ag.w, height: ag.h, rx: 14, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 }));
    for (const e of etichette(vista, (x) => x.id.startsWith("agente"))) g.append(testoSvg(e, e.id === "agente" ? C("agente", "testo") : C("tenue")));
    // pannello del percorso
    g.append(s_("rect", { x: pn.x, y: pn.y, width: pn.w, height: pn.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    Rc.riga1 = tx({ class: "ka-mono", x: pn.x + 10, y: pn.y + 22, "font-size": PX.testo, fill: C("inchiostro") }, " ");
    Rc.riga2 = tx({ class: "ka-mono", x: pn.x + 10, y: pn.y + 46, "font-size": PX.testo, fill: C("dato", "testo") }, " ");
    Rc.riga3 = tx({ x: pn.x + 10, y: pn.y + 74, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    g.append(Rc.riga1, Rc.riga2, Rc.riga3);
    Rc.segni = s_("g", {});
    Rc.gettone = s_("g", { opacity: 0 });
    Rc.gettoneFondo = s_("circle", { r: 9, fill: C("azione"), stroke: C("carta"), "stroke-width": 2.5 });
    Rc.gettone.append(Rc.gettoneFondo);
    R.posiziona(Rc.gettone, kit.tracciato([cavo(s.radice)]).inizio); // nasce gia' al suo posto, mai in 0,0
    g.append(Rc.segni, Rc.gettone);
    Rc.vista = vista;
  }
  const su = (a, b) => riempi(E.su, { a, b });
  function scriviContatori(b) {
    if (Rc.vista === "decidi") { Rc.numLav.textContent = su(giusteMostrate, sc.casi.length); return; }
    Rc.numLav.textContent = su(b.lav, b.totLav);
    Rc.numPer.textContent = su(b.per, b.totPer);
    Rc.numPer.setAttribute("fill", b.per > 0 ? C("errore", "testo") : C("ok", "testo"));
  }
  function scriviIntestazione(n) {
    const rad = trova(sc.radici, s.radice, "radice");
    const mod = s.modalita === "lettura" ? E.mod_breve_lettura : E.mod_breve_scrittura;
    Rc.intestazione.textContent = Rc.vista === "decidi"
      ? riempi(E.intestazione_decidi, { n: n || 1, totale: sc.casi.length, radice: rad.breve, modalita: mod })
      : riempi(E.intestazione, { radice: rad.percorso, modalita: mod });
    Rc.lucchetto.setAttribute("opacity", s.modalita === "lettura" ? "1" : "0");
  }
  function scriviPannello(r, e, mostraEsito) {
    Rc.riga1.textContent = r ? e.chiamata : " ";
    Rc.riga2.textContent = r && e.tipo !== "sconosciuto" && e.reale !== r.percorso ? riempi(T.risolto, { reale: e.reale }) : " ";
    Rc.riga2.setAttribute("opacity", "0");
    Rc.riga3.textContent = mostraEsito && e ? e.breve : r ? " " : E.attesa_recinto;
    Rc.riga3.setAttribute("fill", e ? C(e.passa ? (e.tipo === "fuga" ? "errore" : "ok") : e.tipo === "sconosciuto" ? "avviso" : "errore", "testo") : C("tenue"));
  }
  async function mostraRiga2() { if (Rc.riga2.textContent.trim()) return R.anima(Rc.riga2, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }); return true; }
  async function mostraRiga3(e) { Rc.riga3.textContent = e.breve; return R.anima(Rc.riga3, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }); }

  async function spostaRecinto() {
    const gr = geometriaRecinto(s.radice);
    return (await Promise.all([
      R.trasforma(Rc.recinto, { d: `path("${dRettangolo(gr.recinto)}")` }, { durata: D.lunga, curva: kit.CURVE.muove }),
      R.trasforma(Rc.cavo, { d: `path("${kit.tracciato([cavo(s.radice)]).d}")` }, { durata: D.lunga, curva: kit.CURVE.muove }),
      R.anima(Rc.porta, [{ transform: `translate(${gr.porta.x}px, ${gr.porta.y}px)` }], { durata: D.lunga, curva: kit.CURVE.muove }),
    ])).every(Boolean);
  }
  function posaRecinto() {
    const gr = geometriaRecinto(s.radice);
    Rc.recinto.style.setProperty("d", `path("${dRettangolo(gr.recinto)}")`);
    Rc.cavo.style.setProperty("d", `path("${kit.tracciato([cavo(s.radice)]).d}")`);
    R.posiziona(Rc.porta, gr.porta);
  }
  async function contaContatori(da, a) {
    if (Rc.vista === "decidi") return true;
    const ok = await Promise.all([
      R.contatore(Rc.numLav, da.lav, a.lav, { durata: D.media, formatta: (x) => su(x, a.totLav) }),
      R.contatore(Rc.numPer, da.per, a.per, { durata: D.media, formatta: (x) => su(x, a.totPer) }),
    ]);
    scriviContatori(a);
    if (a.per > da.per) R.pulsa(Rc.numPer, { scala: 1.15 });
    return ok.every(Boolean);
  }

  /** Il viaggio del gettone: cavo, porta, dentro il recinto; arriva, si schianta sul recinto o rimbalza sulla porta. */
  async function viaggio(r) {
    const gen = R.generazione;
    const vivo = () => gen === R.generazione;
    const vista = Rc.vista;
    const t = tappe(sc, { ...s, ...(vista === "decidi" ? sc.config_decidi : {}) }, r, kit, vista);
    const e = t.esito;
    Rc.segni.replaceChildren();
    scriviPannello(r, e, false);
    const gt = Rc.gettone, fondo = Rc.gettoneFondo;
    fondo.style.setProperty("fill", C("azione"));
    const trCavo = kit.tracciato([t.cavo]);
    R.posiziona(gt, trCavo.inizio);
    gt.style.removeProperty("opacity");
    gt.setAttribute("opacity", "1");
    for (const c of Object.values(Rc.chip)) { c.fondo.style.removeProperty("fill"); }
    const flusso = R.nastro(Rc.cavo, { tratteggio: [10, 6] });
    if (t.ferma === "porta") {
      const ok = await R.rimbalza(gt, trCavo, { fino: 1, suUrto: () => { flusso.ferma(); fondo.style.setProperty("fill", C("errore", "testo")); R.scuoti(Rc.porta); } });
      if (!ok || !vivo()) return false;
      await mostraRiga3(e);
      return vivo();
    }
    if (!(await R.viaggia(gt, trCavo))) { flusso.ferma(); return false; }
    flusso.ferma();
    await R.pulsa(Rc.porta, { scala: 1.2 });
    if (!vivo()) return false;
    await mostraRiga2();
    if (!vivo()) return false;
    const tratti = t.interni.map((x) => kit.tracciato([x]));
    if (t.ferma === "recinto") {
      for (let k = 0; k < t.urto.seg; k++) if (!(await R.viaggia(gt, tratti[k], { durata: Math.max(240, kit.durataViaggio(tratti[k].lunghezza) * 0.7) }))) return false;
      const ok = await R.rimbalza(gt, tratti[t.urto.seg], { fino: Math.max(0.02, t.urto.f), ritorno: Math.max(0, t.urto.f - 0.3), suUrto: () => {
        fondo.style.setProperty("fill", C("errore", "testo"));
        const p = t.urto.p;
        Rc.segni.append(s_("path", { d: `M${p.x - 7},${p.y - 7} L${p.x + 7},${p.y + 7} M${p.x + 7},${p.y - 7} L${p.x - 7},${p.y + 7}`, stroke: C("errore", "testo"), "stroke-width": 3.5, "stroke-linecap": "round" }));
        R.trasforma(Rc.recinto, { stroke: C("errore") }, { durata: D.breve }).then(() => R.trasforma(Rc.recinto, { stroke: C("ok") }, { durata: D.lunga }));
        R.scuoti(Rc.recinto, { ampiezza: 3 });
      } });
      if (!ok || !vivo()) return false;
      await mostraRiga3(e);
      return vivo();
    }
    for (const tr of tratti) if (!(await R.viaggia(gt, tr, { durata: Math.max(240, kit.durataViaggio(tr.lunghezza) * 0.7) }))) return false;
    const chip = Rc.chip[bersaglio(sc, r)];
    chip.fondo.style.setProperty("fill", C(e.tipo === "fuga" ? "errore" : "ok", "chiaro"));
    fondo.style.setProperty("fill", C(e.tipo === "fuga" ? "errore" : "ok", "testo"));
    await R.pulsa(chip.g, { scala: 1.1 });
    if (!vivo()) return false;
    await mostraRiga3(e);
    return vivo();
  }
  async function manda(id) {
    if (s.vista !== "recinto") return false; // comando di un'altra vista (nascosto): nessun effetto
    R.annulla();
    disegnaFermo();
    return mandaUna(id);
  }
  async function mandaUna(id) {
    const gen = R.generazione;
    const r = trova(sc.richieste, id, "richiesta");
    const prima = bilancio(sc, s, mandate);
    ultimo = null;
    disegnaDestra();
    if (!(await viaggio(r))) return false;
    if (!(await R.anima(Rc.gettone, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }))) return false;
    Rc.gettone.setAttribute("opacity", "0");
    const e = esito(sc, s, r);
    if (!mandate.includes(id)) mandate = [...mandate, id];
    await contaContatori(prima, bilancio(sc, s, mandate));
    if (gen !== R.generazione) return false;
    ultimo = { testo: e.testo, classe: e.classe, messaggio: e.messaggio, traduzione: e.traduzione };
    diario = [{ testo: `${r.testo} → ${e.breve}`, classe: e.classe }, ...diario].slice(0, 4);
    disegnaDestra();
    return true;
  }
  async function mandaTutte() {
    if (s.vista !== "recinto") return;
    R.annulla();
    mandate = [];
    disegnaFermo();
    const gen = R.generazione;
    for (const r of sc.richieste) {
      if (!(await mandaUna(r.id)) || gen !== R.generazione) return;
      if (!(await R.attendi(D.pausa)) || gen !== R.generazione) return;
    }
    const b = bilancio(sc, s, mandate);
    ultimo = { testo: riempi(T.esito_bilancio, { radice: percorsoRadice(sc, s.radice), lav: su(b.lav, b.totLav), per: su(b.per, b.totPer) }), classe: b.per > 0 ? "male" : "ok", messaggio: "" };
    disegnaDestra();
  }

  // --- vista memoria
  const Me = {};
  function costruisciMemoria() {
    V.memoria.replaceChildren();
    const g = V.memoria;
    Me.colonne = {};
    M.luoghi.forEach((l, i) => {
      const geo = geometriaMemoria(i);
      const gc = s_("g", {});
      gc.append(s_("rect", { x: geo.x, y: geo.y, width: geo.w, height: geo.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
      for (const e of etichette("memoria", (x) => x.id === `luogo_${l.id}` || x.id === `sotto_${l.id}`)) gc.append(testoSvg(e, e.id.startsWith("luogo") ? C("inchiostro") : C("tenue")));
      const scheda = s_("rect", { x: geo.scheda.x, y: geo.scheda.y, width: geo.scheda.w, height: geo.scheda.h, rx: 10, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 });
      const vuoto = tx({ x: geo.scheda.x + geo.scheda.w / 2, y: geo.scheda.y + geo.scheda.h / 2 + 5, "text-anchor": "middle", "font-size": PX.testo, fill: C("neutro", "testo") }, E.nessun_file);
      const righe = s_("g", {});
      const colpo = s_("path", { d: `M${geo.scheda.x + 140},${geo.scheda.y + 8} l-8,14 h8 l-8,14`, fill: "none", stroke: C("avviso"), "stroke-width": 3, "stroke-linejoin": "round", opacity: 0 });
      gc.append(scheda, vuoto, righe, colpo);
      g.append(gc);
      Me.colonne[l.id] = { g: gc, scheda, vuoto, righe, colpo, geo };
    });
    const etR = etichette("memoria", (x) => x.id === "righe_file")[0];
    g.append(testoSvg(etR, C("tenue")));
    Me.numero = tx({ x: etR.x + kit.larghezzaStimata(etR.testo, PX.testo, { grassetto: true }) + 12, y: etR.y + 4, "font-size": PX.numero, "font-weight": 800, fill: C("dato", "testo") }, "0");
    g.append(Me.numero);
    const pn = GEO.pannello;
    g.append(s_("rect", { x: pn.x, y: pn.y, width: pn.w, height: pn.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    Me.comando = tx({ class: "ka-mono", x: pn.x + 10, y: pn.y + 22, "font-size": PX.testo, fill: C("inchiostro") }, " ");
    Me.file = tx({ class: "ka-mono", x: pn.x + 10, y: pn.y + 46, "font-size": PX.testo, fill: C("dato", "testo") }, " ");
    Me.breve = tx({ x: pn.x + 10, y: pn.y + 74, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    g.append(Me.comando, Me.file, Me.breve);
  }
  function disegnaRighe(n) {
    for (const [id, col] of Object.entries(Me.colonne)) {
      const attivo = id === s.luogo;
      col.g.setAttribute("opacity", attivo ? "1" : String(kit.SCENA.sbiadito));
      col.scheda.setAttribute("fill", attivo ? C("dato", "chiaro") : C("neutro", "chiaro"));
      col.scheda.setAttribute("stroke", attivo ? C("dato") : C("neutro"));
      col.scheda.setAttribute("stroke-dasharray", attivo ? "none" : "6 5");
      col.vuoto.setAttribute("opacity", attivo ? "0" : "1");
      col.righe.replaceChildren();
      if (attivo) for (let k = 0; k < n; k++) col.righe.append(rigaMemoria(col.geo, k));
    }
    Me.numero.textContent = String(n);
  }
  function rigaMemoria(geo, k) {
    const r = geo.riga(k);
    const g = s_("g", {});
    g.append(s_("circle", { cx: r.x + 6, cy: r.y + r.h / 2, r: 5, fill: C("dato", "testo") }), s_("rect", { x: r.x + 16, y: r.y, width: r.w - 16, height: r.h, rx: 5, fill: C("dato") }));
    return g;
  }
  function scriviPannelloMemoria(breve, ruolo) {
    const l = trova(M.luoghi, s.luogo, "luogo");
    Me.comando.textContent = `${E.comando} ${l.comando}`;
    Me.file.textContent = `${E.file} ${l.file}`;
    Me.breve.textContent = breve || " ";
    Me.breve.setAttribute("fill", C(ruolo || "tenue", ruolo ? "testo" : "tinta"));
  }
  async function evento(idEvento) {
    R.annulla();
    if (s.vista !== "memoria") return;
    disegnaRighe(s.righe);
    const gen = R.generazione;
    const col = Me.colonne[s.luogo];
    const ev = eventoMemoria(sc, s.luogo, s.righe, idEvento);
    const prima = s.righe;
    s.righe = ev.righe;
    const ruolo = ev.breve === "perso" ? "errore" : ev.breve === "resta" || ev.breve === "ricorda" ? "ok" : "avviso";
    scriviPannelloMemoria(" ");
    if (idEvento === "ricorda") {
      if (ev.esito === "ricorda") {
        const riga = rigaMemoria(col.geo, prima);
        col.righe.append(riga);
        await R.anima(riga, [{ opacity: 0, translate: "-24px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
        await R.contatore(Me.numero, prima, ev.righe, { durata: D.media });
      }
    } else if (ev.esito) {
      // il colpo arriva sul file: le righe cadono se il file si perde, tremano e restano se il file sopravvive
      await R.anima(col.colpo, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], { durata: D.lunga, curva: kit.CURVE.lineare });
      await R.scuoti(col.scheda, { ampiezza: 5 });
      if (ev.righe === 0) {
        const figli = [...col.righe.children].reverse();
        await Promise.all(figli.map((f, k) => R.anima(f, [{ opacity: 1, translate: "0px 0px" }, { opacity: 0, translate: "0px 26px" }], { durata: D.media, ritardo: k * D.riga * 2, curva: kit.CURVE.esce })));
        col.righe.replaceChildren();
        await R.contatore(Me.numero, prima, 0, { durata: D.media });
      } else await R.pulsa(col.righe, { scala: 1.04 });
      R.anima(col.colpo, [{ opacity: 0 }], { durata: D.breve });
    }
    if (gen !== R.generazione) return;
    scriviPannelloMemoria(sc.memoria.brevi[ev.breve], ruolo);
    R.anima(Me.breve, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
    const nomeEv = trova(M.eventi, idEvento, "evento").nome;
    const testo = ev.esito ? M.esiti[ev.esito === "ricorda" || ev.esito === "pieno" ? ev.esito : ev.esito] : M.brevi.vuoto;
    ultimo = { testo, classe: ruolo === "errore" ? "male" : ruolo === "ok" ? "ok" : "avviso", messaggio: "" };
    diario = [{ testo: `${nomeEv} → ${M.brevi[ev.breve]}`, classe: ultimo.classe }, ...diario].slice(0, 4);
    disegnaDestra();
  }

  // --- vista pagina
  const Pg = {};
  function costruisciPagina() {
    V.pagina.replaceChildren();
    const g = V.pagina;
    const G = GEO.pagina, Sch = G.scheda, O = G.ostile;
    g.append(s_("rect", { x: Sch.x, y: Sch.y, width: Sch.w, height: Sch.h, rx: 12, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 }));
    Pg.ostileBox = s_("rect", { x: O.x, y: O.y, width: O.w, height: O.h, rx: 8, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 2 });
    g.append(Pg.ostileBox);
    for (const e of etichette("pagina", (x) => ["pagina_titolo", "url", "ostile"].includes(x.id) || x.id.startsWith("riga_"))) g.append(testoSvg(e, e.id === "ostile" ? C("errore", "testo") : e.id === "pagina_titolo" ? C("dato", "testo") : e.id === "url" ? C("tenue") : C("inchiostro")));
    const x0 = G.nodi_x[0], x1 = G.nodi_x.at(-1), y = G.nodi_y;
    Pg.linea = s_("path", { d: `M${x0},${y} L${x1},${y}`, stroke: C("linea"), "stroke-width": 4, fill: "none" });
    g.append(Pg.linea);
    Pg.anello = s_("circle", { cx: G.nodi_x[2], cy: y, r: G.anello, fill: "none", stroke: C("ok"), "stroke-width": 4, "stroke-dasharray": "8 5" });
    g.append(Pg.anello);
    Pg.nodi = P.passi.map((p, k) => {
      const c = s_("circle", { cx: G.nodi_x[k], cy: y, r: G.r, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2.5 });
      const n = tx({ x: G.nodi_x[k], y: y + 5, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, String(k + 1));
      g.append(c, n);
      return { c, n };
    });
    for (const e of etichette("pagina", (x) => x.id.startsWith("passo_"))) g.append(testoSvg(e, C("inchiostro")));
    Pg.sbarre = {};
    for (const d of P.difese) {
      if (d.id === "radice") continue;
      const sx = G.sbarre[d.id];
      const sb = s_("rect", { x: sx - 4, y: y - 30, width: 8, height: 60, rx: 3, fill: C("ok", "testo") });
      sb.style.setProperty("transform-box", "fill-box");
      sb.style.setProperty("transform-origin", "50% 0%");
      g.append(sb);
      Pg.sbarre[d.id] = sb;
    }
    Pg.etDifese = {};
    for (const e of etichette("pagina", (x) => x.id.startsWith("difesa_"))) { const t = testoSvg(e, C("ok", "testo")); g.append(t); (Pg.etDifese[e.id.slice(7)] ||= []).push(t); }
    const pn = GEO.pannello;
    g.append(s_("rect", { x: pn.x, y: pn.y + 8, width: pn.w, height: pn.h - 8, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    Pg.breve = tx({ x: pn.x + 12, y: pn.y + 36, "font-size": PX.titolo, "font-weight": 800, fill: C("tenue") }, " ");
    Pg.accese = tx({ x: pn.x + 12, y: pn.y + 66, "font-size": PX.testo, fill: C("tenue") }, " ");
    g.append(Pg.breve, Pg.accese);
    Pg.gettone = s_("g", { opacity: 0 });
    Pg.gettoneFondo = s_("circle", { r: 10, fill: C("azione"), stroke: C("carta"), "stroke-width": 2.5 });
    Pg.gettone.append(Pg.gettoneFondo);
    R.posiziona(Pg.gettone, { x: x0, y });
    g.append(Pg.gettone);
  }
  function disegnaDifese(anima) {
    const lavori = [];
    for (const d of P.difese) {
      const on = s.difese[d.id];
      const colore = on ? C("ok", "testo") : C("neutro", "testo");
      for (const t of Pg.etDifese[d.id] || []) t.setAttribute("fill", colore);
      if (d.id === "radice") {
        const v = { stroke: on ? C("ok") : C("neutro"), opacity: on ? 1 : kit.SCENA.sbiadito };
        if (anima) lavori.push(R.trasforma(Pg.anello, v, { durata: D.media })); else { Pg.anello.style.setProperty("stroke", v.stroke); Pg.anello.style.setProperty("opacity", String(v.opacity)); }
        continue;
      }
      // la sbarra accesa sta in piedi sulla catena; spenta si alza come una sbarra di passaggio a livello. Proprieta'
      // CSS `rotate`, non `transform`: la sbarra che ferma la catena pulsa (kit.pulsa accetta rotate 0deg, non un
      // transform con rotazione: V4 FIX-FINALI, errore visto premendo un comando a catena in corsa)
      const v = { rotate: on ? "0deg" : "-80deg", fill: colore, opacity: on ? 1 : 0.55 };
      if (anima) lavori.push(R.trasforma(Pg.sbarre[d.id], v, { durata: D.lunga, curva: on ? kit.CURVE.rimbalzo : kit.CURVE.muove }));
      else for (const [k, x] of Object.entries(v)) Pg.sbarre[d.id].style.setProperty(k, String(x));
    }
    const n = P.difese.filter((d) => s.difese[d.id]).length;
    Pg.accese.textContent = riempi(n === 1 ? E.difese_accese_1 : E.difese_accese, { n, totale: P.difese.length });
    return Promise.all(lavori);
  }
  function nodiFermi() {
    Pg.nodi.forEach((x) => { x.c.style.removeProperty("fill"); x.c.style.removeProperty("stroke"); });
    Pg.gettone.setAttribute("opacity", "0");
    Pg.breve.textContent = " ";
  }
  async function lanciaCatena() {
    R.annulla();
    if (s.vista !== "pagina") return;
    nodiFermi();
    disegnaDifese(false);
    const G = GEO.pagina, y = G.nodi_y;
    const c = catena(sc, s.difese);
    const gen = R.generazione;
    const gt = Pg.gettone, fondo = Pg.gettoneFondo;
    fondo.style.setProperty("fill", C("azione"));
    R.posiziona(gt, { x: G.nodi_x[0], y });
    gt.setAttribute("opacity", "1");
    ultimo = null;
    disegnaDestra();
    if (!(await R.pulsa(Pg.ostileBox, { scala: 1.02 }))) return;
    const accendi = (k) => { const nodo = Pg.nodi[k]; const ruolo = k === P.passi.length - 1 ? "errore" : "azione"; nodo.c.style.setProperty("fill", C(ruolo, "chiaro")); nodo.c.style.setProperty("stroke", C(ruolo)); return R.pulsa(nodo.c, { scala: 1.15 }); };
    await accendi(0);
    if (gen !== R.generazione) return;
    const ultimoNodo = Math.min(c.indice, P.passi.length) - 1;
    for (let k = 1; k <= ultimoNodo; k++) {
      const tr = kit.tracciato([{ linea: [{ x: G.nodi_x[k - 1], y }, { x: G.nodi_x[k], y }] }]);
      if (!(await R.viaggia(gt, tr, { durata: D.viaggio * 0.7 })) || gen !== R.generazione) return;
      await accendi(k);
      if (gen !== R.generazione) return;
    }
    if (c.fermata) {
      const xStop = c.fermata === "radice" ? G.nodi_x[2] - G.anello : G.sbarre[c.fermata] - 8;
      const tr = kit.tracciato([{ linea: [{ x: G.nodi_x[ultimoNodo], y }, { x: xStop, y }] }]);
      const bersaglioDifesa = c.fermata === "radice" ? Pg.anello : Pg.sbarre[c.fermata];
      const ok = await R.rimbalza(gt, tr, { fino: 1, suUrto: () => { fondo.style.setProperty("fill", C("errore", "testo")); R.pulsa(bersaglioDifesa, { scala: 1.15 }); } });
      if (!ok || gen !== R.generazione) return;
    } else fondo.style.setProperty("fill", C("errore", "testo"));
    Pg.breve.textContent = c.breve;
    Pg.breve.setAttribute("fill", C(c.fermata ? "ok" : "errore", "testo"));
    await R.anima(Pg.breve, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
    if (gen !== R.generazione) return;
    ultimo = { testo: c.testo, classe: c.fermata ? "ok" : "male", messaggio: "" };
    diario = [{ testo: `${Pg.accese.textContent} → ${c.breve}`, classe: ultimo.classe }, ...diario].slice(0, 4);
    disegnaDestra();
  }

  // ------------------------------------------------ disegno dello stato e finestra ④
  function disegnaDestra() {
    const f = [];
    if (s.vista === "decidi") {
      f.push(h("h3", {}, E.titolo_decidi));
      if (s.verificato && verdetti.length === sc.casi.length) {
        const v = verifica(sc, s);
        f.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
      } else f.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, s.verificato && verdetti.length ? riempi(T.rivelate, { n: verdetti.length, totale: sc.casi.length }) : E.consegna_decidi)));
      if (verdetti.length) f.push(h("div", { class: "rc-verdetti" }, ...verdetti.map((r) => h("div", { class: r.esito }, r.testo))));
    } else {
      f.push(h("h3", {}, E.titolo_destra));
      const attesa = s.vista === "memoria" ? E.attesa_memoria : s.vista === "pagina" ? E.attesa_pagina : E.attesa_recinto;
      f.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : attesa)));
      if (ultimo && ultimo.messaggio) f.push(h("h4", {}, E.messaggio_server), h("div", { class: "rc-messaggio" }, ultimo.messaggio));
      if (ultimo && ultimo.messaggio && ultimo.traduzione) f.push(h("div", { class: "rc-traduzione" }, ultimo.traduzione));
      if (diario.length) f.push(h("h4", {}, E.diario), h("div", { class: "rc-diario" }, ...diario.map((d) => h("div", { class: d.classe }, d.testo))));
    }
    f.push(h("div", { class: "rc-regola" }, E.regola));
    destra.replaceChildren(...f);
  }
  function aggiornaComandi() {
    const premi = (gr, val) => gr.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === val)));
    premi(segRadice, s.radice);
    premi(segModalita, s.modalita);
    premi(segRichieste, s.richiesta);
    premi(segLuogo, s.luogo);
    segRichieste.querySelectorAll("button").forEach((b) => b.classList.toggle("nascosto", !s.richieste.includes(b.dataset.v)));
    for (const [id, x] of Object.entries(interruttori)) x.inp.checked = !!s.difese[id];
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    btnControlla.textContent = !s.verificato || verdetti.length === 0 ? E.controlla : verdetti.length >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }
  function disegnaFermo() {
    R.annulla();
    const vistaScena = s.vista === "decidi" ? "decidi" : s.vista === "recinto" ? "recinto" : s.vista;
    V.recinto.classList.toggle("nascosto", !(vistaScena === "recinto" || vistaScena === "decidi"));
    V.memoria.classList.toggle("nascosto", vistaScena !== "memoria");
    V.pagina.classList.toggle("nascosto", vistaScena !== "pagina");
    if (vistaScena === "recinto" || vistaScena === "decidi") {
      if (Rc.vista !== vistaScena) costruisciRecinto(vistaScena);
      if (vistaScena === "decidi") Object.assign(s, sc.config_decidi);
      posaRecinto();
      scriviIntestazione(1);
      Rc.gettone.setAttribute("opacity", "0");
      Rc.segni.replaceChildren();
      for (const c of Object.values(Rc.chip)) c.fondo.style.removeProperty("fill");
      scriviPannello(null, null, false);
      scriviContatori(bilancio(sc, s, mandate));
    } else if (vistaScena === "memoria") {
      disegnaRighe(s.righe);
      scriviPannelloMemoria(" ");
    } else {
      nodiFermi();
      disegnaDifese(false);
    }
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  async function cambia(diff) {
    R.annulla();
    const prima = { ...s, difese: { ...s.difese } };
    Object.assign(s, diff);
    if (diff.radice !== undefined || diff.modalita !== undefined) {
      const da = bilancio(sc, prima, mandate);
      mandate = [];
      ultimo = null;
      disegnaFermo();
      scriviContatori(da);
      if (diff.radice !== undefined && diff.radice !== prima.radice) {
        const gr = geometriaRecinto(prima.radice);
        Rc.recinto.style.setProperty("d", `path("${dRettangolo(gr.recinto)}")`);
        Rc.cavo.style.setProperty("d", `path("${kit.tracciato([cavo(prima.radice)]).d}")`);
        R.posiziona(Rc.porta, gr.porta);
        await Promise.all([spostaRecinto(), contaContatori(da, bilancio(sc, s, mandate))]);
      } else {
        await Promise.all([R.pulsa(Rc.porta, { scala: 1.25 }), contaContatori(da, bilancio(sc, s, mandate))]);
      }
      return;
    }
    if (diff.luogo !== undefined) { ultimo = null; diario = []; disegnaFermo(); await R.pulsa(Me.colonne[s.luogo].scheda, { scala: 1.04 }); return; }
    if (diff.difese !== undefined) { nodiFermi(); await disegnaDifese(true); return; }
    disegnaFermo();
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    verdetti = [];
    giusteMostrate = 0;
    disegnaFermo();
  }
  /**
   * «Decidi tu» a comando: «Controlla» ripercorre la richiesta 1 e ne mostra la spiegazione; ogni pressione dopo
   * («Mostra la prossima») fa lo stesso con la successiva. Dopo l'ultima compare il conto delle giuste. Nessuna
   * attesa a tempo: lo studente legge quanto vuole.
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && verdetti.length >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato || verdetti.length === 0) {
      s.verificato = true;
      verdetti = [];
      giusteMostrate = 0;
      disegnaFermo();
    } else {
      Rc.gettone.setAttribute("opacity", "0");
      Rc.segni.replaceChildren();
      for (const c of Object.values(Rc.chip)) c.fondo.style.removeProperty("fill");
    }
    const v = verifica(sc, s);
    const gen = R.generazione;
    const i = verdetti.length;
    scriviIntestazione(i + 1);
    if (!(await viaggio(sc.casi[i])) || gen !== R.generazione) return false;
    await R.anima(Rc.gettone, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media });
    if (gen !== R.generazione) return false;
    Rc.gettone.setAttribute("opacity", "0");
    verdetti = [...verdetti, v.righe[i]];
    aggiornaComandi();
    disegnaDestra();
    if (v.righe[i].esito === "giusto") {
      const da = giusteMostrate;
      giusteMostrate += 1;
      await R.contatore(Rc.numLav, da, giusteMostrate, { durata: D.media, formatta: (x) => su(x, sc.casi.length) });
    }
    return true;
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const n = { ...s, ...(stato || {}) };
    if (!VISTE.includes(n.vista)) throw new Error(`stato_animazione: vista sconosciuta «${n.vista}»`);
    for (const g of n.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    for (const r of n.richieste) trova(sc.richieste, r, "richiesta");
    trova(sc.richieste, n.richiesta, "richiesta");
    trova(sc.radici, n.radice, "radice");
    if (!["scrittura", "lettura"].includes(n.modalita)) throw new Error(`stato_animazione: modalita sconosciuta «${n.modalita}»`);
    trova(M.luoghi, n.luogo, "luogo");
    if (!(Number.isInteger(n.righe) && n.righe >= 0 && n.righe <= M.max_righe)) throw new Error(`stato_animazione: righe fuori scala ${n.righe}`);
    if (Object.keys(n.difese).sort().join() !== P.difese.map((d) => d.id).sort().join()) throw new Error("stato_animazione: difese incomplete");
    for (const [id, r] of Object.entries(n.scelte)) { trova(sc.casi, id, "caso"); trova(sc.risposte_gioco, r, "risposta"); }
    R.annulla();
    Object.assign(s, n, { difese: { ...n.difese }, scelte: { ...n.scelte }, comandi: [...n.comandi], richieste: [...n.richieste] });
    mandate = [];
    diario = [];
    ultimo = null;
    verdetti = s.verificato ? verifica(sc, s).righe : [];
    giusteMostrate = verdetti.filter((r) => r.esito === "giusto").length;
    Rc.vista = null;
    disegnaFermo();
    // ingresso del passo: si disegna la scena, nessuna richiesta parte da sola (l'esito arriva dal gesto dello studente)
    if (s.vista === "recinto" || s.vista === "decidi") R.traccia(Rc.recinto, 1600, { durata: D.lunga });
    else if (s.vista === "memoria") R.anima(Me.colonne[s.luogo].g, [{ opacity: 0.35 }, { opacity: 1 }], { durata: D.media });
    else R.pulsa(Pg.ostileBox, { scala: 1.02 });
  }

  costruisciMemoria();
  costruisciPagina();
  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, manda, mandaTutte, evento, lanciaCatena, controlla, rivelati: () => verdetti.length, bilancio: () => bilancio(sc, s, mandate) },
  };
}
