// Lezione interattiva "I tre server da vicino" (PO4.1, approfondimento A di O4), scritta con il kit delle animazioni (contesto.kit,
// carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Un client MCP con tre prese: filesystem, fetch, memory.
// La richiesta del CRM parte dal fumetto del client, scorre fino alla presa giusta, lungo il cavo fino al server e
// allo strumento che risponde; la risposta torna indietro. Una presa vuota o uno strumento tolto da --read-only
// fanno rimbalzare la richiesta, con la nota del perche'. Le spine si staccano e si riattaccano, il contatore degli
// strumenti conta, la configurazione «mcpServers» si scrive riga per riga in sincronia. Clic su un server: primo
// piano con tutti i suoi strumenti. "Decidi tu": «Controlla» rivela la prima spiegazione, «Mostra la prossima» le altre,
// una per pressione (mai a tempo).
// Tutti i testi visibili e i dati (comandi, pacchetti, strumenti) vengono dallo scenario.

const COMPONENTE = "tre_prese";
const VISTE = ["banco", "decidi"];
const SERVER_ID = ["filesystem", "fetch", "memory"];
const PX = { titolo: 14, nome: 15, testo: 14, numero: 30, chip: 14 };
const PANNELLO_MIN_PX = 120; // altezza minima riservata al pannello del codice quando si sceglie il formato della scena

const STILE = `
.lz-${COMPONENTE} .ka-svg { flex: 0 0 auto; }
.lz-${COMPONENTE} .tp-pannello { margin-top: 8px; border-top: 1px solid var(--ka-linea); padding-top: 8px; display: flex; flex-direction: column; gap: 6px; flex: 1 1 0; min-height: 120px; }
.lz-${COMPONENTE} .tp-pannello h4 { margin: 0; font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--ka-tenue); }
.lz-${COMPONENTE} .tp-config { margin: 0; padding: 8px 10px; background: var(--ka-inchiostro); color: var(--ka-linea-chiaro); border-radius: 10px; font-family: var(--mono, monospace); font-size: 13px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; flex: 1 1 auto; min-height: 60px; max-height: 420px; overflow-y: auto; }
.lz-${COMPONENTE} .tp-config span { display: block; border-radius: 4px; padding: 0 6px; }
.lz-${COMPONENTE} .tp-config span.tp-nuova { background: var(--ka-azione-testo); color: var(--ka-carta); }
.lz-${COMPONENTE} .tp-config span.tp-attiva { background: var(--ka-agente); color: var(--ka-carta); }
.lz-${COMPONENTE} .tp-config span.tp-tolta { text-decoration: line-through; color: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .tp-chiamata { font-family: var(--mono, monospace); font-size: 13px; color: var(--ka-tenue); overflow-wrap: anywhere; min-height: 1.4em; }
.lz-${COMPONENTE} .tp-casi { display: grid; gap: 8px; flex: 1 1 auto; min-height: 80px; max-height: 460px; overflow-y: auto; padding-right: 2px; }
.lz-${COMPONENTE} .tp-caso { border: 2px solid var(--ka-linea); border-radius: 12px; padding: 8px 10px; background: var(--ka-carta); font-size: 14px; }
.lz-${COMPONENTE} .tp-caso b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .tp-caso .tp-scelta-fatta { font-family: var(--mono, monospace); font-size: 13px; color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .tp-caso.tp-corrente { border-color: var(--ka-azione); }
.lz-${COMPONENTE} .tp-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .tp-caso.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .tp-caso.sbagliato, .lz-${COMPONENTE} .tp-caso.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .tp-caso .tp-verdetto { margin-top: 4px; font-size: 14px; }
.lz-${COMPONENTE} .tp-server { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .tp-server div { font-size: 14px; padding: 6px 8px; border-left: 4px solid var(--ka-linea); border-radius: 0 8px 8px 0; background: var(--ka-fondo); }
.lz-${COMPONENTE} .tp-server div.spento { opacity: .55; }
.lz-${COMPONENTE} .tp-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .tp-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .tp-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .tp-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .tp-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .tp-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .tp-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-identita-1); background: var(--ka-identita-1-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .tp-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return valori[k];
  });
}
/** Spezza un testo in righe di al massimo n caratteri (a parole). */
export function aCapo(testo, n) {
  const righe = [];
  let riga = "";
  for (const p of String(testo).split(" ")) {
    if (riga && (riga + " " + p).length > n) { righe.push(riga); riga = p; } else riga = riga ? `${riga} ${p}` : p;
  }
  if (riga) righe.push(riga);
  return righe;
}
const server = (sc, id) => { const x = sc.server.find((v) => v.id === id); if (!x) throw new Error(`server sconosciuto: ${id}`); return x; };
const richiesta = (sc, id) => { const x = sc.richieste.find((v) => v.id === id); if (!x) throw new Error(`richiesta sconosciuta: ${id}`); return x; };

/** Strumenti che un server espone al client: nessuno se scollegato; con --read-only il filesystem perde quelli che scrivono. */
export function strumentiOfferti(sc, s, id) {
  if (!s.collegati[id]) return [];
  return server(sc, id).strumenti.filter((t) => !(id === "filesystem" && s.sola_lettura && t.scrive)).map((t) => t.nome);
}
/** Quanti strumenti vede il modello in tutto. */
export function strumentiVisti(sc, s) {
  return sc.server.reduce((n, x) => n + strumentiOfferti(sc, s, x.id).length, 0);
}
/** La configurazione del client, come oggetto: una voce per ogni server collegato. */
export function configurazione(sc, s) {
  const voci = {};
  for (const srv of sc.server) {
    if (!s.collegati[srv.id]) continue;
    const args = [...srv.args];
    if (srv.id === "filesystem") {
      if (s.sola_lettura) args.push(sc.opzione_sola_lettura);
      args.push(sc.cartella_lavoro);
    }
    const voce = { command: srv.comando, args };
    if (srv.id === "memory" && s.memoria_file) voce.env = { [sc.variabile_memoria]: sc.file_memoria };
    voci[srv.id] = voce;
  }
  return { [sc.chiave_config]: voci };
}
/** La configurazione scritta riga per riga (array in linea, come nei README), con il server a cui appartiene ogni riga. */
export function righeConfig(sc, s) {
  const q = JSON.stringify;
  const voci = configurazione(sc, s)[sc.chiave_config];
  const ids = Object.keys(voci);
  const righe = [{ testo: "{", server: null }];
  if (!ids.length) righe.push({ testo: `  ${q(sc.chiave_config)}: {}`, server: null });
  else {
    righe.push({ testo: `  ${q(sc.chiave_config)}: {`, server: null });
    ids.forEach((id, i) => {
      const v = voci[id];
      righe.push({ testo: `    ${q(id)}: {`, server: id });
      righe.push({ testo: `      "command": ${q(v.command)},`, server: id });
      righe.push({ testo: `      "args": [${v.args.map((a) => q(a)).join(", ")}]${v.env ? "," : ""}`, server: id });
      if (v.env) righe.push({ testo: `      "env": { ${Object.entries(v.env).map(([k, x]) => `${q(k)}: ${q(x)}`).join(", ")} }`, server: id });
      righe.push({ testo: `    }${i < ids.length - 1 ? "," : ""}`, server: id });
    });
    righe.push({ testo: "  }", server: null });
  }
  righe.push({ testo: "}", server: null });
  return righe;
}
/**
 * Dove va una richiesta e come finisce: tipo (ok, avviso_memoria, scollegato, sconosciuto, nessuno), classe
 * (ok/avviso/male), server, strumento, testo dell'esito, etichetta breve per la scena e la chiamata con gli argomenti.
 */
export function instrada(sc, s, idRichiesta) {
  const r = richiesta(sc, idRichiesta);
  const T = sc.testi;
  let tipo;
  if (!r.server) tipo = "nessuno";
  else if (!s.collegati[r.server]) tipo = "scollegato";
  else if (!strumentiOfferti(sc, s, r.server).includes(r.strumento)) tipo = "sconosciuto";
  else if (r.server === "memory" && !s.memoria_file) tipo = "avviso_memoria";
  else tipo = "ok";
  const classe = tipo === "ok" ? "ok" : tipo === "avviso_memoria" ? "avviso" : "male";
  const valori = { server: r.server || "", strumento: r.strumento || "", risposta: r.risposta };
  return {
    tipo, classe, server: r.server, strumento: r.strumento,
    testo: riempi(T[`esito_${tipo}`], valori),
    breve: riempi(T[`breve_${tipo}`], valori),
    chiamata: r.strumento ? `${r.strumento} ${JSON.stringify(r.argomenti)}` : "",
    risponde: tipo === "ok" || tipo === "avviso_memoria",
  };
}
/** Riscontro del gioco "Decidi tu". */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.risposte_gioco.find((r) => r.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto_giusto : riempi(T.ver_punteggio, { giuste, totali: righe.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

/**
 * Due composizioni della scena (carta §4): «alto» 600x420 (server impilati, gettoni in due colonne) per zone strette,
 * «largo» 860x330 (server larghi, gettoni in fila) per zone larghe e basse. Sotto l'SVG c'e' il pannello del codice.
 */
export const FORMATI = {
  alto: {
    vb: { w: 600, h: 420 },
    client: { x: 8, y: 30, w: 176, h: 372 },
    fumetto: { x: 16, y: 88, w: 160 },
    presa: { x: 184, w: 18, h: 30 },
    srv: { x: 256, y0: 30, passo: 124, w: 336, h: 114 },
    chip: { colonne: 2, w: 152, h: 24, dx: 12, dy0: 38, passo_y: 30, scarto: 8 },
    nota: { dx: 12, dy: 84 },
    contatore_y: 340,
    titolo: { x: 8, y: 20, ancora: "start" },
    suggerimento: { x: 424, y: 414, ancora: "middle" },
  },
  largo: {
    vb: { w: 860, h: 330 },
    client: { x: 8, y: 26, w: 170, h: 300 },
    fumetto: { x: 16, y: 80, w: 154 },
    presa: { x: 178, w: 18, h: 30 },
    srv: { x: 268, y0: 26, passo: 102, w: 584, h: 94 },
    chip: { colonne: 0, h: 24, dx: 12, dy0: 34, scarto: 8, margine: 9 },
    nota: { dy: 46, accanto: true },
    contatore_y: 262,
    titolo: { x: 8, y: 18, ancora: "start" },
    suggerimento: { x: 852, y: 18, ancora: "end" },
  },
  // zone basse e strette (finestra «Guarda» a 1280x800: circa 611 x 296 px per il disegno sopra il codice):
  // niente titolo ne' suggerimento, gettoni in fila che vanno a capo
  compatto: {
    vb: { w: 650, h: 300 },
    client: { x: 6, y: 6, w: 170, h: 288 },
    fumetto: { x: 14, y: 60, w: 154 },
    presa: { x: 176, w: 18, h: 30 },
    srv: { x: 258, y0: 6, passo: 98, w: 386, h: 90 },
    chip: { colonne: 0, h: 24, dx: 12, dy0: 30, passo_y: 30, scarto: 8, margine: 9 },
    nota: { dy: 46, accanto: true },
    contatore_y: 236,
    titolo: null,
    suggerimento: null,
  },
};
const FUMETTO_RIGHE = 4;
const FUMETTO_INTERLINEA = 18;
function formato(nome) {
  const f = FORMATI[nome];
  if (!f) throw new Error(`formato della scena sconosciuto: ${nome}`);
  return f;
}
/** Formato che rende il testo piu' grande nella zona dell'SVG (larghezza x altezza disponibili, in px). */
export function sceltaFormato(larghezza, altezza) {
  const scala = (n) => Math.min(larghezza / FORMATI[n].vb.w, altezza / FORMATI[n].vb.h);
  let scelto = "alto";
  for (const n of ["compatto", "largo"]) if (scala(n) > scala(scelto) * 1.04) scelto = n;
  return scelto;
}
/** Centro verticale della presa (e del server) di indice i. */
export function centroPresa(i, nome = "alto") {
  const v = formato(nome).srv;
  return v.y0 + i * v.passo + v.h / 2;
}
/** Strumenti in vetrina nel riquadro di un server, secondo la vista. */
export function vetrina(sc, id, vista) {
  const srv = server(sc, id);
  return vista === "decidi" ? srv.vetrina_decidi : srv.vetrina;
}
const larghezzaChip = (nome, kit, f) => (f.chip.colonne ? f.chip.w : Math.ceil(kit.larghezzaStimata(nome, PX.chip, { mono: true }) + 2 * f.chip.margine));
/** Riquadro del gettone (chip) di uno strumento in vetrina, o null se lo strumento non e' in vetrina. */
export function riquadroChip(sc, id, nome, vista, kit, nomeFormato = "alto") {
  const f = formato(nomeFormato);
  const lista = vetrina(sc, id, vista);
  const k = lista.indexOf(nome);
  if (k < 0) return null;
  const i = SERVER_ID.indexOf(id);
  const y0 = f.srv.y0 + i * f.srv.passo;
  if (f.chip.colonne) {
    const x = f.srv.x + f.chip.dx + (k % f.chip.colonne) * (f.chip.w + f.chip.scarto);
    return { x, y: y0 + f.chip.dy0 + Math.floor(k / f.chip.colonne) * f.chip.passo_y, w: f.chip.w, h: f.chip.h };
  }
  // gettoni in fila: vanno a capo quando non ci stanno piu' nella larghezza del server
  const limite = f.srv.x + f.srv.w - 8;
  let x = f.srv.x + f.chip.dx, riga = 0;
  for (let j = 0; j <= k; j++) {
    const w = larghezzaChip(lista[j], kit, f);
    if (x + w > limite && x > f.srv.x + f.chip.dx) { riga += 1; x = f.srv.x + f.chip.dx; }
    if (j === k) return { x, y: y0 + f.chip.dy0 + riga * (f.chip.passo_y || 30), w, h: f.chip.h };
    x += w + f.chip.scarto;
  }
  return null;
}
/** Punto di partenza delle richieste: il bordo destro del fumetto del client. */
export function partenza(righeFumetto, nome = "alto") {
  const u = formato(nome).fumetto;
  return { x: u.x + u.w - 6, y: u.y + 6 + (Math.max(1, righeFumetto) * FUMETTO_INTERLINEA) / 2 };
}
/** Spina della presa i: posizione da collegata e da staccata, e il cavo (path d) dal server alla spina. */
export function geometriaSpina(i, collegata, nome = "alto") {
  const f = formato(nome);
  const cy = centroPresa(i, nome);
  const sx = f.srv.x;
  const spina = collegata ? { x: f.presa.x + f.presa.w + 7, y: cy } : { x: f.presa.x + f.presa.w + 22, y: cy + 36 };
  const d = collegata
    ? `M${sx},${cy} C${sx - 16},${cy} ${spina.x + 16},${cy} ${spina.x},${cy}`
    : `M${sx},${cy} C${sx - 10},${cy + 28} ${spina.x + 14},${cy + 36} ${spina.x},${cy + 36}`;
  return { spina, d };
}
/**
 * Tappe della richiesta (segmenti per kit.tracciato) e dove si ferma: verso = "client" (risposta che torna), "presa"
 * (presa vuota: rimbalzo), "strumento" (strumento tolto: rimbalzo), "giro" (nessuna presa adatta: giro delle prese).
 */
export function tappeRichiesta(sc, s, destinazione, righeFumetto, kit, nome = "alto") {
  const f = formato(nome);
  const p0 = partenza(righeFumetto, nome);
  const versoPresa = (i, da) => {
    const a = { x: f.presa.x + f.presa.w / 2, y: centroPresa(i, nome) };
    return { cubica: [da, { x: da.x + 14, y: da.y }, { x: a.x - 18, y: a.y }, a] };
  };
  if (!destinazione.server) {
    const segmenti = [];
    let da = p0;
    SERVER_ID.forEach((id, i) => { const seg = versoPresa(i, da); segmenti.push(seg); da = seg.cubica[3]; });
    return { segmenti, verso: "giro", fermate: segmenti.map((x) => x.cubica[3]) };
  }
  const i = SERVER_ID.indexOf(destinazione.server);
  if (i < 0) throw new Error(`server sconosciuto: ${destinazione.server}`);
  const cy = centroPresa(i, nome);
  const segPresa = versoPresa(i, p0);
  if (!s.collegati[destinazione.server]) return { segmenti: [segPresa], verso: "presa", fermate: [segPresa.cubica[3]] };
  const chip = riquadroChip(sc, destinazione.server, destinazione.strumento, destinazione.vista || "banco", kit, nome);
  if (!chip) throw new Error(`lo strumento ${destinazione.strumento} non e' in vetrina nel server ${destinazione.server}`);
  const ingresso = { x: f.srv.x + 6, y: cy };
  const c = { x: chip.x + 14, y: chip.y + chip.h / 2 };
  const segmenti = [segPresa, { linea: [segPresa.cubica[3], ingresso] }, { cubica: [ingresso, { x: ingresso.x + 20, y: cy }, { x: c.x - 20, y: c.y }, c] }];
  const tolto = destinazione.server === "filesystem" && s.sola_lettura && server(sc, "filesystem").strumenti.some((t) => t.nome === destinazione.strumento && t.scrive);
  return { segmenti, verso: tolto ? "strumento" : "client", fermate: [segPresa.cubica[3], ingresso, c] };
}
/** Posizione del gettone per ogni fase (0 nel client, 1 alla presa, 2 allo strumento, 3 alla fine): per le prove. */
export function percorsoGettone(sc, s, idRichiesta, kit, nome = "alto") {
  const r = richiesta(sc, idRichiesta);
  const t = tappeRichiesta(sc, s, { server: r.server, strumento: r.strumento, vista: "banco" }, 2, kit, nome);
  const p0 = partenza(2, nome);
  if (t.verso === "giro") return [p0, t.fermate[0], t.fermate.at(-1), p0];
  if (t.verso === "presa") return [p0, t.fermate[0], t.fermate[0], t.fermate[0]];
  if (t.verso === "strumento") return [p0, t.fermate[0], t.fermate[2], t.fermate[2]];
  return [p0, t.fermate[0], t.fermate[2], p0];
}
export function riquadroClient(nome = "alto") {
  const c = formato(nome).client;
  return { x0: c.x, x1: c.x + c.w, y0: c.y, y1: c.y + c.h };
}
/**
 * Etichette fisse della scena con coordinate e px, per il disegno e per le prove dei bordi: titolo, client, nomi dei
 * server, nomi degli strumenti in vetrina (per vista), note di fetch, suggerimento.
 */
export function geometriaEtichette(sc, kit, vista = "banco", nome = "alto") {
  const f = formato(nome);
  const out = [];
  const E = sc.etichette;
  if (f.titolo) out.push({ id: "titolo", x: f.titolo.x, y: f.titolo.y, anchor: f.titolo.ancora, testo: E[`titolo_scena_${vista}`], px: PX.titolo, grassetto: true });
  const rc = riquadroClient(nome);
  out.push({ id: "client", x: f.client.x + 12, y: f.client.y + 26, anchor: "start", testo: E.client, px: PX.nome, grassetto: true, riquadro: rc });
  out.push({ id: "client_sotto", x: f.client.x + 12, y: f.client.y + 44, anchor: "start", testo: E.client_sotto, px: PX.testo, grassetto: false, riquadro: rc });
  sc.server.forEach((srv, i) => {
    const y = f.srv.y0 + i * f.srv.passo;
    const riquadro = { x0: f.srv.x, x1: f.srv.x + f.srv.w, y0: y, y1: y + f.srv.h };
    out.push({ id: `nome_${srv.id}`, x: f.srv.x + 12, y: y + 22, anchor: "start", testo: srv.nome, px: PX.nome, grassetto: true, riquadro });
    const lista = vetrina(sc, srv.id, vista);
    for (const n of lista) {
      const c = riquadroChip(sc, srv.id, n, vista, kit, nome);
      out.push({ id: `chip_${n}`, x: c.x + 8, y: c.y + 17, anchor: "start", testo: n, px: PX.chip, mono: true, riquadro: { x0: c.x, x1: c.x + c.w, y0: c.y, y1: c.y + c.h } });
    }
    if (srv.nota && lista.length <= 2) {
      const ultimo = riquadroChip(sc, srv.id, lista.at(-1), vista, kit, nome);
      const x = f.nota.accanto ? ultimo.x + ultimo.w + 14 : f.srv.x + f.nota.dx;
      kit.aCapoPx(srv.nota, PX.testo, f.srv.x + f.srv.w - 12 - x).forEach((r, k) => out.push({ id: `nota_${srv.id}`, x, y: y + f.nota.dy + k * 17, anchor: "start", testo: r, px: PX.testo, riquadro }));
    }
  });
  if (f.suggerimento) out.push({ id: "suggerimento", x: f.suggerimento.x, y: f.suggerimento.y, anchor: f.suggerimento.ancora, testo: E.suggerimento, px: PX.testo });
  return out;
}
/** Spazi dei testi dinamici (fumetto, esito breve, conteggi, contatore): le prove controllano che tutto ci stia. */
export function limiti(nome = "alto") {
  const f = formato(nome);
  return {
    fumetto: { max: f.fumetto.w - 16, righe: FUMETTO_RIGHE, px: PX.testo },
    breve: { max: f.client.w - 24, righe: 2, px: PX.testo },
    conteggio: { max: f.srv.w - 24, px: PX.testo },
    contatore: { max: f.client.w - 24, px: PX.testo },
    riga_chip: { max: f.srv.w - 12 },
  };
}
/**
 * Posto della nota «strumento sconosciuto» (rimbalzo su uno strumento tolto): nell'intestazione del server, allineata
 * a destra al posto del conteggio (che si nasconde mentre la nota c'e'), sopra la prima fila di gettoni e a destra del
 * nome del server. Restituisce x (ancora "end"), y (linea di base) e il riquadro della nota come la disegna kit.nota.
 */
export function riquadroNotaRifiuto(sc, kit, testo, idServer, nomeFormato = "alto") {
  const f = formato(nomeFormato);
  const i = SERVER_ID.indexOf(idServer);
  if (i < 0) throw new Error(`server sconosciuto: ${idServer}`);
  const y0 = f.srv.y0 + i * f.srv.passo;
  const x = f.srv.x + f.srv.w - 6;
  const y = y0 + Math.min(22, f.chip.dy0 - 11);
  const righe = kit.aCapoPx(testo, PX.testo, 200, { grassetto: true });
  const larghezza = Math.max(...righe.map((r) => kit.larghezzaStimata(r, PX.testo, { grassetto: true }))) + 16;
  const altezza = righe.length * PX.testo * kit.TIPO.interlinea + 10;
  return { x, y, righe: righe.length, x0: x - larghezza, x1: x, y0: y - PX.testo - 4, y1: y - PX.testo - 4 + altezza };
}
/** Riquadro (x0, y0, x1, y1) stimato di un'etichetta della geometria. */
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
export const VIEWBOX = FORMATI.alto.vb;

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  const lingua = contesto.lingua;
  if (!lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const ruolo = (id) => server(sc, id).colore;
  for (const srv of sc.server) C(srv.colore); // colore dello scenario: deve essere un ruolo della palette

  const s = { vista: "banco", collegati: { filesystem: true, fetch: true, memory: true }, sola_lettura: false, memoria_file: true, richiesta: sc.richieste[0].id, scelte: {}, verificato: false };
  let diario = [];
  let righeMostrate = [];
  let contatoreMostrato = null;
  let primoPiano = null;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' rivelate, una per ogni comando dello studente (mai a tempo)
  let ultimoEsito = null;
  let nomeFormato = "alto";
  let V = null;

  // ------------------------------------------------ comandi (finestra ④)
  const comandi = h("aside", { class: "pannello" });
  const segVista = h("div", { class: "segmentato", role: "group", "aria-label": E.vista },
    ...VISTE.map((v) => h("button", { "data-v": v, onclick: () => cambia({ vista: v }) }, E[`vista_${v}`])));
  const interruttore = (testo, su) => {
    const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) });
    return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp };
  };
  const prese = {};
  for (const srv of sc.server) prese[srv.id] = interruttore(srv.collega, (v) => cambia({ collegati: { ...s.collegati, [srv.id]: v } }, true));
  const inLettura = interruttore(E.sola_lettura, (v) => cambia({ sola_lettura: v }, true));
  const inMemoria = interruttore(E.memoria_file, (v) => cambia({ memoria_file: v }, true));
  const segRichiesta = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.richiesta },
    ...sc.richieste.map((r) => h("button", { "data-v": r.id, onclick: () => cambia({ richiesta: r.id }, true) }, r.testo)));
  const btnRimanda = h("button", { class: "btn", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: () => manda(true) }, E.rimanda);
  const zonaBanco = h("div", {}, h("h4", {}, E.prese), ...Object.values(prese).map((p) => p.nodo), h("h4", {}, E.opzioni), inLettura.nodo, inMemoria.nodo,
    h("h4", {}, E.richiesta), segRichiesta, btnRimanda);
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "tp-scelta" }, h("span", {}, riempi(T.caso, { n: i + 1 })), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), h("h4", {}, E.vista), segVista, zonaBanco, zonaDecidi);

  // ------------------------------------------------ scena (finestra ③): SVG del formato scelto + pannello del codice
  const scena = h("div", { class: "scena" });
  const preConfig = h("pre", { class: "tp-config", "aria-label": E.config_titolo });
  const rigaChiamata = h("div", { class: "tp-chiamata" });
  const pannelloBanco = h("section", { class: "tp-pannello" }, h("h4", {}, E.config_titolo), preConfig, rigaChiamata);
  const elencoCasi = h("div", { class: "tp-casi", "aria-live": "polite" });
  const pannelloDecidi = h("section", { class: "tp-pannello" }, h("h4", {}, E.titolo_decidi), elencoCasi);
  scena.append(pannelloBanco, pannelloDecidi);

  function costruisciScena(nome) {
    const f = FORMATI[nome];
    const S = R.scena({ viewBox: f.vb, etichetta: E.descrizione_scena });
    const v = { nome, f, S, cam: S.camera, sv: {} };
    v.titolo = s_("g", {});
    v.cam.append(v.titolo);
    const rc = riquadroClient(nome);
    const gClient = s_("g", {});
    gClient.append(s_("rect", { x: rc.x0, y: rc.y0, width: f.client.w, height: f.client.h, rx: 16, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 }));
    for (const e of geometriaEtichette(sc, kit, s.vista, nome).filter((x) => x.id === "client" || x.id === "client_sotto"))
      gClient.append(tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: e.grassetto ? C("agente", "testo") : C("tenue") }, e.testo));
    v.fumettoFondo = s_("rect", { x: f.fumetto.x, y: f.fumetto.y, width: f.fumetto.w, height: 40, rx: 12, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 });
    v.fumettoTesto = s_("g", {});
    v.breve = s_("g", {});
    v.contPre = s_("g", {});
    v.contNumero = tx({ x: f.client.x + 12, y: f.contatore_y + 36, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, "0");
    v.contPost = tx({ x: f.client.x + 12, y: f.contatore_y + 36, "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, " ");
    gClient.append(v.fumettoFondo, v.fumettoTesto, v.breve, v.contPre, v.contNumero, v.contPost);
    v.cam.append(gClient);
    const gServer = s_("g", {});
    sc.server.forEach((srv, i) => {
      const cy = centroPresa(i, nome);
      const y = f.srv.y0 + i * f.srv.passo;
      const presa = s_("rect", { x: f.presa.x, y: cy - f.presa.h / 2, width: f.presa.w, height: f.presa.h, rx: 5, fill: C(ruolo(srv.id)), stroke: C("inchiostro"), "stroke-width": 1.5 });
      const fori = s_("g", {}, s_("circle", { cx: f.presa.x + f.presa.w / 2, cy: cy - 7, r: 2.6, fill: C("inchiostro") }), s_("circle", { cx: f.presa.x + f.presa.w / 2, cy: cy + 7, r: 2.6, fill: C("inchiostro") }));
      const g0 = geometriaSpina(i, true, nome);
      const cavo = s_("path", { d: g0.d, fill: "none", stroke: C(ruolo(srv.id)), "stroke-width": 4, "stroke-linecap": "round" });
      const spina = s_("g", {});
      spina.append(s_("rect", { x: -7, y: -10, width: 16, height: 20, rx: 4, fill: C(ruolo(srv.id), "testo") }));
      R.posiziona(spina, g0.spina);
      const g = s_("g", { "data-server": srv.id });
      const box = s_("rect", { class: "ka-bordo-fuoco", x: f.srv.x, y, width: f.srv.w, height: f.srv.h, rx: 14, fill: C("carta"), stroke: C(ruolo(srv.id)), "stroke-width": 2.5 });
      const nomeT = tx({ x: f.srv.x + 12, y: y + 22, "font-size": PX.nome, "font-weight": 800, fill: C(ruolo(srv.id), "testo") }, srv.nome);
      const conta = tx({ x: f.srv.x + f.srv.w - 12, y: y + 22, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
      const chips = s_("g", {});
      const note = s_("g", {});
      g.append(box, nomeT, conta, chips, note);
      R.cliccabile(g, riempi(E.apri_server, { nome: srv.nome }), () => apriServer(srv));
      gServer.append(cavo, presa, fori, spina, g);
      v.sv[srv.id] = { g, box, conta, chips, note, cavo, spina, presa, i, y, collegato: true, chip: {} };
    });
    v.cam.append(gServer);
    v.suggerimento = s_("g", {});
    v.cam.append(v.suggerimento);
    v.gettone = s_("g", { opacity: 0 });
    v.gettoneFondo = s_("rect", { x: -11, y: -9, width: 22, height: 18, rx: 6, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 });
    v.gettone.append(v.gettoneFondo, s_("path", { d: "M-6,-3 L0,2 L6,-3", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
    v.note = s_("g", {});
    R.posiziona(v.gettone, partenza(1, nome)); // nasce gia' al suo posto, mai in 0,0
    v.cam.append(v.gettone, v.note);
    return v;
  }
  function montaFormato(nome) {
    const vecchio = V;
    nomeFormato = nome;
    V = costruisciScena(nome);
    if (vecchio) vecchio.S.svg.replaceWith(V.S.svg); else scena.prepend(V.S.svg);
  }

  const destra = h("aside", { class: "pannello destra" });
  montaFormato("alto");
  radice.replaceChildren(h("div", { class: "banco lz-tre_prese" }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato (senza movimento)
  const L = () => limiti(nomeFormato);
  function righeFumetto(testo) { return kit.aCapoPx(testo, PX.testo, L().fumetto.max).slice(0, FUMETTO_RIGHE); }
  function scriviFumetto(testo) {
    const righe = righeFumetto(testo);
    const u = V.f.fumetto;
    V.fumettoFondo.setAttribute("height", String(righe.length * FUMETTO_INTERLINEA + 14));
    V.fumettoTesto.replaceChildren(tx({ x: u.x + 8, y: u.y + 20, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, righe));
    return righe.length;
  }
  function scriviBreve(testo, classe) {
    V.breve.replaceChildren();
    if (!testo) return;
    const righe = kit.aCapoPx(testo, PX.testo, L().breve.max, { grassetto: true }).slice(0, L().breve.righe);
    const yf = V.f.fumetto.y + Number(V.fumettoFondo.getAttribute("height")) + 24;
    const r = { ok: "ok", avviso: "avviso", male: "errore" }[classe];
    V.breve.append(tx({ x: V.f.client.x + 12, y: yf, "font-size": PX.testo, "font-weight": 800, fill: C(r, "testo") }, righe));
    R.anima(V.breve, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  const [primaN, dopoN] = T.strumenti_visti.split("{n}");
  function scriviContatore(n) {
    const x = V.f.client.x + 12;
    V.contPre.replaceChildren(tx({ x, y: V.f.contatore_y, "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, kit.aCapoPx(primaN.trim(), PX.testo, L().contatore.max)));
    V.contNumero.textContent = String(n);
    V.contPost.textContent = dopoN.trim();
    V.contPost.setAttribute("x", String(x + kit.larghezzaStimata(String(n), PX.numero, { grassetto: true }) + 8));
  }
  function conteggio(srv) {
    const n = strumentiOfferti(sc, s, srv.id).length;
    return !s.collegati[srv.id] ? T.n_scollegato : srv.id === "filesystem" && s.sola_lettura ? riempi(T.n_strumenti_lettura, { n }) : n === 1 ? T.n_strumento : riempi(T.n_strumenti, { n });
  }
  function disegnaServer(srv) {
    const v = V.sv[srv.id];
    const on = s.collegati[srv.id];
    const offerti = strumentiOfferti(sc, s, srv.id);
    v.conta.textContent = conteggio(srv);
    v.conta.setAttribute("fill", on ? C("inchiostro") : C("neutro", "testo"));
    v.conta.style.setProperty("opacity", v.notaSopra ? "0" : "1"); // nascosto mentre la nota del rifiuto sta al suo posto
    v.box.style.setProperty("stroke", on ? C(ruolo(srv.id)) : C("neutro"));
    v.box.style.setProperty("stroke-dasharray", on ? "none" : "6 5");
    v.box.style.setProperty("fill", on ? C("carta") : C("neutro", "chiaro"));
    v.presa.style.setProperty("fill", on ? C(ruolo(srv.id)) : C("neutro", "chiaro"));
    v.chips.replaceChildren();
    v.chip = {};
    for (const nome of vetrina(sc, srv.id, s.vista)) {
      const c = riquadroChip(sc, srv.id, nome, s.vista, kit, nomeFormato);
      const tolto = on && !offerti.includes(nome);
      const g = s_("g", {});
      const fondo = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 7, fill: tolto ? C("neutro", "chiaro") : C("carta"), stroke: on && !tolto ? C(ruolo(srv.id)) : C("neutro"), "stroke-width": 1.5, "stroke-dasharray": tolto ? "4 3" : "none" });
      const t = tx({ class: "ka-mono", x: c.x + 8, y: c.y + 17, "font-size": PX.chip, fill: tolto || !on ? C("neutro", "testo") : C("inchiostro") }, nome);
      g.append(fondo, t);
      if (tolto) g.append(s_("line", { x1: c.x + 4, y1: c.y + c.h / 2, x2: c.x + c.w - 4, y2: c.y + c.h / 2, stroke: C("errore", "testo"), "stroke-width": 2 }));
      v.chips.append(g);
      v.chip[nome] = { g, fondo, t, c };
    }
    v.note.replaceChildren();
    for (const e of geometriaEtichette(sc, kit, s.vista, nomeFormato).filter((x) => x.id === `nota_${srv.id}`)) v.note.append(tx({ x: e.x, y: e.y, "font-size": e.px, fill: on ? C("tenue") : C("neutro", "testo") }, e.testo));
  }
  function disegnaSpina(srv, collegata) {
    const v = V.sv[srv.id];
    const g = geometriaSpina(v.i, collegata, nomeFormato);
    v.cavo.style.setProperty("d", `path("${g.d}")`);
    v.cavo.style.setProperty("stroke", collegata ? C(ruolo(srv.id)) : C("neutro"));
    R.posiziona(v.spina, g.spina);
    v.collegato = collegata;
  }
  async function animaSpina(srv, collegata) {
    const v = V.sv[srv.id];
    if (v.collegato === collegata) return true;
    const g = geometriaSpina(v.i, collegata, nomeFormato);
    v.collegato = collegata;
    const ok = await Promise.all([
      R.trasforma(v.cavo, { d: `path("${g.d}")`, stroke: collegata ? C(ruolo(srv.id)) : C("neutro") }, { durata: D.lunga }),
      R.anima(v.spina, [{ transform: `translate(${g.spina.x}px, ${g.spina.y}px)` }], { durata: D.lunga, curva: collegata ? kit.CURVE.rimbalzo : kit.CURVE.muove }),
    ]);
    return ok.every(Boolean);
  }
  function disegnaTitolo() {
    const geo = geometriaEtichette(sc, kit, s.vista, nomeFormato);
    V.titolo.replaceChildren(...geo.filter((x) => x.id === "titolo").map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": 800, fill: C("tenue") }, e.testo)));
    V.suggerimento.replaceChildren(...geo.filter((x) => x.id === "suggerimento").map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, fill: C("tenue") }, e.testo)));
  }
  function disegnaConfig(opz = {}) {
    const righe = righeConfig(sc, s);
    const prima = new Set(righeMostrate.map((r) => r.testo));
    const nuove = [];
    preConfig.replaceChildren(...righe.map((r) => {
      const span = h("span", { "data-server": r.server || "" }, r.testo);
      if (opz.diff && !prima.has(r.testo)) { span.classList.add("tp-nuova"); nuove.push(span); }
      if (opz.nascoste) span.style.setProperty("opacity", "0");
      return span;
    }));
    righeMostrate = righe;
    return { spans: [...preConfig.children], nuove };
  }
  async function scriviConfigRigaPerRiga() {
    const { spans } = disegnaConfig({ nascoste: true });
    for (const span of spans) {
      span.classList.add("tp-nuova");
      const ok = await R.anima(span, [{ opacity: 0, translate: "-8px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 2, curva: kit.CURVE.entra });
      span.classList.remove("tp-nuova");
      if (!ok) { spans.forEach((x) => x.style.setProperty("opacity", "1")); return false; }
      preConfig.scrollTop = span.offsetTop - preConfig.offsetTop - preConfig.clientHeight + span.offsetHeight + 8;
    }
    return true;
  }
  async function aggiornaConfigConDiff() {
    const nuoveTesti = new Set(righeConfig(sc, s).map((r) => r.testo));
    const tolte = [...preConfig.children].filter((sp) => !nuoveTesti.has(sp.textContent));
    for (const sp of tolte) sp.classList.add("tp-tolta");
    if (tolte.length) {
      preConfig.scrollTop = tolte[0].offsetTop - preConfig.offsetTop - 30;
      if (!(await Promise.all(tolte.map((sp) => R.anima(sp, [{ opacity: 1 }, { opacity: 0.15 }], { durata: D.lunga })))).every(Boolean)) return false;
    }
    const { nuove } = disegnaConfig({ diff: true });
    if (nuove.length) preConfig.scrollTop = nuove[0].offsetTop - preConfig.offsetTop - 30;
    const ok = await Promise.all(nuove.map((sp, k) => R.anima(sp, [{ opacity: 0, translate: "-8px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, ritardo: k * D.riga * 2 })));
    return ok.every(Boolean);
  }
  function evidenziaRighe(id) {
    let prima = null;
    for (const sp of preConfig.children) {
      const attiva = !!id && sp.dataset.server === id;
      sp.classList.toggle("tp-attiva", attiva);
      sp.classList.remove("tp-nuova");
      if (attiva && !prima) prima = sp;
    }
    if (prima) preConfig.scrollTop = prima.offsetTop - preConfig.offsetTop - 8;
  }
  async function aggiornaContatore() {
    const n = strumentiVisti(sc, s);
    const da = contatoreMostrato === null ? n : contatoreMostrato;
    contatoreMostrato = n;
    scriviContatore(da);
    const ok = await R.contatore(V.contNumero, da, n, { durata: D.lunga, formatta: (x) => { scriviContatore(x); return String(x); } });
    if (ok && da !== n) R.pulsa(V.contNumero, { scala: 1.2 });
    return ok;
  }

  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      if (s.verificato) {
        const v = verifica(sc, s);
        const tutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!tutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" },
          h("div", {}, tutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))), h("p", {}, E.vedi_sotto));
      } else figli.push(h("p", {}, E.consegna_decidi));
    } else {
      const e = ultimoEsito;
      figli.push(h("h3", {}, E.titolo_destra));
      figli.push(h("div", { class: `esito-scheda ${e ? e.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, e ? e.testo : richiesta(sc, s.richiesta).testo)));
      figli.push(h("h4", {}, E.titolo_server), h("div", { class: "tp-server" },
        ...sc.server.map((srv) => h("div", { class: s.collegati[srv.id] ? null : "spento", style: { "border-left-color": C(ruolo(srv.id)) } }, h("b", {}, srv.nome), " — ", srv.ruolo))));
      figli.push(h("h4", {}, E.diario), h("div", { class: "tp-diario" },
        ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, `${d.testo} → ${d.breve}`)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(h("div", { class: "tp-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }
  function disegnaCasi() {
    const v = s.verificato ? verifica(sc, s) : null;
    elencoCasi.replaceChildren(...sc.casi.map((c, i) => {
      const scelta = s.scelte[c.id];
      const r = v && i < rivelati ? v.righe[i] : null;
      return h("div", { class: `tp-caso ${r ? r.esito : ""}`, "data-caso": c.id },
        h("b", {}, riempi(T.caso, { n: i + 1 })), " ", c.testo,
        h("div", { class: "tp-scelta-fatta" }, scelta ? sc.risposte_gioco.find((x) => x.id === scelta).nome : E.scegli),
        r ? h("div", { class: "tp-verdetto" }, r.testo) : null);
    }));
  }
  function aggiornaComandi() {
    const premi = (gruppo, valore) => gruppo.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === valore)));
    premi(segVista, s.vista);
    premi(segRichiesta, s.richiesta);
    for (const id of SERVER_ID) prese[id].inp.checked = s.collegati[id];
    inLettura.inp.checked = s.sola_lettura;
    inMemoria.inp.checked = s.memoria_file;
    zonaBanco.classList.toggle("nascosto", s.vista !== "banco");
    zonaDecidi.classList.toggle("nascosto", s.vista !== "decidi");
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }
  /** Toglie le note della scena e rimette i conteggi che una nota di rifiuto aveva nascosto. */
  function togliNote() {
    V.note.replaceChildren();
    for (const v of Object.values(V.sv)) { v.notaSopra = false; v.conta.style.setProperty("opacity", "1"); }
  }
  function disegnaFermo() {
    disegnaTitolo();
    for (const srv of sc.server) { disegnaServer(srv); disegnaSpina(srv, s.collegati[srv.id]); }
    pannelloBanco.classList.toggle("nascosto", s.vista !== "banco");
    pannelloDecidi.classList.toggle("nascosto", s.vista !== "decidi");
    V.gettone.setAttribute("opacity", "0");
    togliNote();
    if (primoPiano) { primoPiano.g.remove(); primoPiano = null; }
    V.cam.style.removeProperty("opacity");
    scriviBreve(null);
    if (s.vista === "banco") scriviFumetto(richiesta(sc, s.richiesta).testo);
    else scriviFumetto(riempi(E.caso_corrente, { n: 1, totale: sc.casi.length }));
    contatoreMostrato = strumentiVisti(sc, s);
    scriviContatore(contatoreMostrato);
    disegnaCasi();
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ il viaggio della richiesta
  const tuttiServer = () => sc.server.map((x) => V.sv[x.id].g);
  async function viaggio(dest, testoFumetto) {
    const nr = scriviFumetto(testoFumetto);
    togliNote();
    const t = tappeRichiesta(sc, s, dest, nr, kit, nomeFormato);
    const tratti = t.segmenti.map((x) => kit.tracciato([x]));
    const gettone = V.gettone, fondo = V.gettoneFondo, f = V.f;
    fondo.style.setProperty("fill", C("azione"));
    R.posiziona(gettone, tratti[0].inizio);
    gettone.setAttribute("opacity", "1");
    if (!(await R.pulsa(V.fumettoFondo, { scala: 1.04 }))) return false;
    const nota = (p, testo, ruoloNota) => R.nota(V.note, { x: p.x, y: p.y, testo, ruolo: ruoloNota, max: 200, ancora: p.x > f.vb.w / 2 ? "end" : "start", grassetto: true, maxRighe: 2 });
    const va = (k, o = {}) => R.viaggia(gettone, tratti[k], { durata: o.durata ?? kit.durataViaggio(tratti[k].lunghezza), da: o.indietro ? 1 : 0, a: o.indietro ? 0 : 1 });
    if (t.verso === "giro") {
      // nessuna presa adatta: la richiesta prova le tre prese una dopo l'altra, poi torna indietro
      for (let k = 0; k < tratti.length; k++) {
        if (!(await va(k, { durata: D.viaggio * 0.6 }))) return false;
        await R.scuoti(V.sv[SERVER_ID[k]].presa, { ampiezza: 3 });
      }
      fondo.style.setProperty("fill", C("errore", "testo"));
      for (let k = tratti.length - 1; k >= 0; k--) if (!(await va(k, { indietro: true, durata: D.viaggio * 0.4 }))) return false;
      return true;
    }
    const sv = V.sv[dest.server];
    if (t.verso === "presa") {
      return R.rimbalza(gettone, tratti[0], { fino: 1, suUrto: () => { fondo.style.setProperty("fill", C("errore", "testo")); R.scuoti(sv.presa); nota({ x: f.presa.x + f.presa.w + 10, y: centroPresa(sv.i, nomeFormato) - 24 }, T.breve_scollegato, "errore"); } });
    }
    // fino al server: il cavo scorre, il server si accende, le sue righe di configurazione pure
    if (!(await va(0))) return false;
    const flusso = R.nastro(sv.cavo, { tratteggio: [10, 6] });
    let ok = await va(1, { durata: D.viaggio * 0.6 });
    flusso.ferma();
    if (!ok) return false;
    evidenziaRighe(dest.server);
    R.evidenzia([sv.g], tuttiServer());
    const chip = sv.chip[dest.strumento];
    if (t.verso === "strumento") {
      // la nota prende il posto del conteggio nell'intestazione del server: non copre il nome ne' i gettoni
      ok = await R.rimbalza(gettone, tratti[2], { fino: 1, suUrto: () => {
        fondo.style.setProperty("fill", C("errore", "testo"));
        R.scuoti(chip.g);
        const p = riquadroNotaRifiuto(sc, kit, T.breve_sconosciuto, dest.server, nomeFormato);
        sv.notaSopra = true;
        sv.conta.style.setProperty("opacity", "0");
        R.nota(V.note, { x: p.x, y: p.y, testo: T.breve_sconosciuto, ruolo: "errore", max: 200, ancora: "end", grassetto: true, maxRighe: 1 });
      } });
      if (!ok) return false;
      return (await va(1, { indietro: true, durata: D.viaggio * 0.5 })) && va(0, { indietro: true });
    }
    if (!(await va(2))) return false;
    chip.fondo.style.setProperty("fill", C(ruolo(dest.server), "testo"));
    chip.t.style.setProperty("fill", C("carta"));
    await R.pulsa(chip.g, { scala: 1.08 });
    fondo.style.setProperty("fill", C(dest.avviso ? "avviso" : "ok", "testo"));
    if (!(await va(2, { indietro: true }))) return false;
    const flussoRitorno = R.nastro(sv.cavo, { tratteggio: [10, 6], inverso: true });
    ok = await va(1, { indietro: true, durata: D.viaggio * 0.6 });
    flussoRitorno.ferma();
    return ok && va(0, { indietro: true });
  }
  function finisciViaggio() {
    V.gettone.setAttribute("opacity", "0");
    evidenziaRighe(null);
    R.ripristina(tuttiServer());
    for (const srv of sc.server) disegnaServer(srv);
  }
  async function manda(annota) {
    R.annulla();
    disegnaFermo();
    const r = richiesta(sc, s.richiesta);
    const e = instrada(sc, s, s.richiesta);
    ultimoEsito = null;
    rigaChiamata.textContent = "";
    disegnaDestra();
    const ok = await viaggio({ server: r.server, strumento: r.strumento, vista: "banco", avviso: e.tipo === "avviso_memoria" }, r.testo);
    if (!ok) return false;
    finisciViaggio();
    ultimoEsito = e;
    scriviBreve(e.breve, e.classe);
    rigaChiamata.textContent = e.chiamata ? `${E.chiamata}: ${e.chiamata}` : "";
    if (annota) diario = [{ testo: r.testo, breve: e.breve, classe: e.classe }, ...diario].slice(0, 5);
    disegnaDestra();
    return true;
  }
  /**
   * «Decidi tu» a comando: «Controlla» rivela la spiegazione della richiesta 1, ogni pressione dopo («Mostra la
   * prossima») rivela la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo: lo studente
   * legge quanto vuole.
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && rivelati >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; rivelati = 0; }
    const i = rivelati;
    disegnaFermo();
    const v = verifica(sc, s);
    const c = sc.casi[i];
    const carta = elencoCasi.children[i];
    [...elencoCasi.children].forEach((x) => x.classList.toggle("tp-corrente", x === carta));
    elencoCasi.scrollTop = carta.offsetTop - elencoCasi.offsetTop - 4;
    const giusta = sc.risposte_gioco.find((x) => x.id === c.migliore);
    const ok = await viaggio({ server: giusta.server, strumento: giusta.strumento, vista: "decidi" }, riempi(E.caso_corrente, { n: i + 1, totale: sc.casi.length }));
    if (!ok) return false;
    finisciViaggio();
    rivelati = i + 1;
    disegnaCasi();
    aggiornaComandi();
    disegnaDestra();
    const verdetto = elencoCasi.children[i].querySelector(".tp-verdetto");
    if (verdetto && !(await R.anima(verdetto, [{ opacity: 0.2, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    return true;
  }

  // primo piano di un server: tutti i suoi strumenti, quelli che scrivono marcati, quelli tolti barrati
  function apriServer(srv) {
    if (primoPiano) { const p = primoPiano; primoPiano = null; p.chiudi(); return; }
    const v = V.sv[srv.id];
    const f = V.f;
    const offerti = strumentiOfferti(sc, s, srv.id);
    const a = { x: 24, y: 24, w: f.vb.w - 48, h: f.vb.h - 48 };
    primoPiano = R.primoPiano(V.S.sopra, {
      da: { x: f.srv.x, y: v.y, w: f.srv.w, h: f.srv.h }, a, ruolo: ruolo(srv.id), sfondo: [V.cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 34, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(ruolo(srv.id), "testo") }, riempi(E.tutti_strumenti, { nome: srv.nome })));
        g.append(tx({ x: box.x + box.w - 20, y: box.y + 34, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, conteggio(srv)));
        [["legge", "dato"], ["scrive", "azione"]].forEach(([k, r], j) => {
          const lx = box.x + 20 + j * 120;
          g.append(s_("circle", { cx: lx + 5, cy: box.y + 56, r: 5, fill: C(r) }), tx({ x: lx + 16, y: box.y + 61, "font-size": PX.testo, fill: C("tenue") }, E[k]));
        });
        const colonne = box.w > 700 ? 3 : 2;
        const larg = (box.w - 40) / colonne;
        const righePerColonna = Math.ceil(srv.strumenti.length / colonne);
        srv.strumenti.forEach((t, k) => {
          const cx = box.x + 20 + Math.floor(k / righePerColonna) * larg;
          const cy = box.y + 92 + (k % righePerColonna) * 22;
          const tolto = !offerti.includes(t.nome);
          g.append(s_("circle", { cx: cx + 5, cy: cy - 5, r: 5, fill: C(t.scrive ? "azione" : "dato") }));
          g.append(tx({ class: "ka-mono", x: cx + 16, y: cy, "font-size": PX.chip, fill: tolto ? C("neutro", "testo") : C("inchiostro") }, t.nome));
          if (tolto) g.append(s_("line", { x1: cx + 14, x2: cx + 18 + kit.larghezzaStimata(t.nome, PX.chip, { mono: true }), y1: cy - 5, y2: cy - 5, stroke: C("errore", "testo"), "stroke-width": 2 }));
        });
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primoPiano.g, E.chiudi, () => apriServer(srv));
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  async function cambia(diff, rimanda) {
    R.annulla();
    const prima = { collegati: { ...s.collegati }, sola_lettura: s.sola_lettura, memoria_file: s.memoria_file };
    Object.assign(s, diff);
    s.verificato = false;
    rivelati = 0;
    if (s.vista !== "banco") { disegnaFermo(); return; }
    if (!righeMostrate.length) disegnaConfig();
    pannelloBanco.classList.remove("nascosto");
    pannelloDecidi.classList.add("nascosto");
    // le spine si staccano o si riattaccano, la configurazione cambia riga per riga, il contatore conta
    const spine = sc.server.filter((x) => prima.collegati[x.id] !== s.collegati[x.id]);
    disegnaTitolo();
    for (const srv of sc.server) disegnaServer(srv);
    aggiornaComandi();
    disegnaDestra();
    const cambiaConfig = spine.length || prima.sola_lettura !== s.sola_lettura || prima.memoria_file !== s.memoria_file;
    if (cambiaConfig) {
      const ok = await Promise.all([...spine.map((srv) => animaSpina(srv, s.collegati[srv.id])), aggiornaConfigConDiff(), aggiornaContatore()]);
      if (!ok.every(Boolean)) return;
    }
    if (rimanda) await manda(true);
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    rivelati = 0;
    disegnaCasi();
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.collegati = { ...(nuovo.collegati || {}) };
    nuovo.scelte = { ...(nuovo.scelte || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (Object.keys(nuovo.collegati).sort().join() !== [...SERVER_ID].sort().join()) throw new Error(`stato_animazione: collegati deve avere ${SERVER_ID.join(", ")}`);
    for (const [k, v] of Object.entries(nuovo.collegati)) if (typeof v !== "boolean") throw new Error(`stato_animazione: collegati.${k} non booleano`);
    for (const k of ["sola_lettura", "memoria_file", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    richiesta(sc, nuovo.richiesta);
    for (const [id, r] of Object.entries(nuovo.scelte)) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.risposte_gioco.some((x) => x.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.casi.length : 0;
    diario = [];
    ultimoEsito = null;
    righeMostrate = [];
    rigaChiamata.textContent = "";
    disegnaFermo();
    if (s.vista !== "banco") return;
    // sequenza: la configurazione si scrive riga per riga, poi la richiesta parte
    (async () => { if (await scriviConfigRigaPerRiga()) await manda(false); })();
  }

  // formato della scena secondo lo spazio (carta §4): si misura la zona dell'SVG (scena meno pannello del codice)
  let osservatore = null;
  if (typeof ResizeObserver === "function") {
    osservatore = new ResizeObserver(() => {
      const w = scena.clientWidth - 4;
      const pannello = s.vista === "banco" ? pannelloBanco : pannelloDecidi;
      const hDisp = Math.min(scena.clientHeight || Infinity, window.innerHeight * 0.85) - Math.min(pannello.offsetHeight, PANNELLO_MIN_PX) - 8;
      if (!(w > 0 && hDisp > 0)) return;
      const scelto = sceltaFormato(w, hDisp);
      // l'SVG non supera lo spazio che gli spetta: il pannello del codice resta sempre in vista sotto
      const limita = () => V.S.svg.style.setProperty("max-height", `${Math.max(Math.round(hDisp), 200)}px`);
      if (scelto === nomeFormato) { limita(); return; }
      R.annulla();
      montaFormato(scelto);
      limita();
      disegnaFermo();
      if (s.vista === "banco") { disegnaConfig(); if (ultimoEsito) scriviBreve(ultimoEsito.breve, ultimoEsito.classe); }
    });
    osservatore.observe(scena);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); if (osservatore) osservatore.disconnect(); },
    _prova: { stato: s, instrada: () => instrada(sc, s, s.richiesta), configurazione: () => configurazione(sc, s), verifica: () => verifica(sc, s), regia: R, manda, controlla, rivelati: () => rivelati, formato: () => nomeFormato },
  };
}
