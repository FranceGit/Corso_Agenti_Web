// Lezione interattiva "Due strade per lo stesso strumento" (PO4.4), scritta con il kit delle animazioni (contesto.kit,
// carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Scena 640x440 con tre viste:
//  - stdio: client e sottoprocesso legati da un tubo a due corsie (stdin, stdout) e da un canale laterale (stderr) che
//    scende nel vassoio dei log; i messaggi sono perle, una per riga. Una «print di prova» manda su stdout una perla storta:
//    arriva al client, lo inceppa (rosso, scossa) e la chiamata fallisce.
//  - http: la chiamata diventa una busta POST /mcp; le intestazioni si attaccano una alla volta, la busta entra dalla
//    porta del server e torna come un solo pacco JSON oppure come nastro SSE di avanzamenti chiuso dal risultato.
//  - visite: cinque visite, una per corsia, attraversano quattro cancelli (ascolto, Origin, token, ambiti) verso il server;
//    la telecamera segue ciascuna fino a dove passa o si ferma (403, 401, «non arriva»); due contatori contano il lavoro
//    riuscito e gli attacchi passati. La visita 5 con gli ambiti minimi fa due giri (403 insufficient_scope, poi passa).
//  - decidi: cinque situazioni; dopo «Controlla» la scena ripercorre la risposta giusta di ciascuna.
// Tutti i testi visibili e i dati tecnici (intestazioni, versione, codici, indirizzi) vengono dallo scenario.

const COMPONENTE = "due_strade";
const VB = { w: 640, h: 440 };
const VISTE = ["stdio", "http", "visite", "decidi"];
const GRUPPI = ["stdio", "http", "ascolto", "origin", "token", "pubblico", "ambiti", "visite", "decidi"];
const DIFESE = ["ascolto", "origin", "token", "pubblico", "ambiti"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26, perla: 14 };

const STILE = `
.lz-${COMPONENTE} .ds-gruppo { margin-bottom: 10px; }
.lz-${COMPONENTE} .ds-gruppo h4 { margin: 6px 0 4px; }
.lz-${COMPONENTE} .ds-azioni { display: grid; gap: 6px; margin-top: 6px; }
.lz-${COMPONENTE} .ds-azioni .btn { width: 100%; justify-content: center; }
.lz-${COMPONENTE} .ds-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .ds-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .ds-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .ds-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .ds-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .ds-diario .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .ds-verdetti { display: grid; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .ds-verdetti div { font-size: 14px; padding: 6px 8px; border-radius: 8px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); }
.lz-${COMPONENTE} .ds-verdetti .giusto { border-left-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ds-verdetti .quasi { border-left-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .ds-verdetti .sbagliato, .lz-${COMPONENTE} .ds-verdetti .vuoto { border-left-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .ds-nota { margin-top: 10px; padding: 8px 10px; border: 1px dashed var(--ka-linea); border-radius: 10px; font-size: 14px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .ds-nota b { display: block; color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .ds-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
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

/**
 * Esito di una visita con le difese date, nell'ordine in cui la richiesta le incontra: indirizzo di ascolto (una macchina
 * della rete non raggiunge 127.0.0.1), Origin (403), token assente (401 con i metadati), token emesso per un altro
 * servizio (401, se il pubblico si verifica), ambiti (403 insufficient_scope e secondo giro dopo il consenso).
 */
export function esitoVisita(sc, difese, idVisita) {
  const v = trova(sc.visite, idVisita, "visita");
  const valori = { origin: v.origin || "", metadati: sc.indirizzo_metadati, scrittura: sc.ambito_scrittura };
  const ferma = (cancello, motivo) => ({ visita: v.id, fermata: cancello, motivo, passa: false, giri: 1, codice: sc.codici[motivo], testo: riempi(sc.fermate[motivo], valori), lavoro: v.lavoro });
  if (v.da === "rete" && difese.ascolto === "locale") return ferma("ascolto", "ascolto");
  if (difese.origin && v.origin && !sc.origini_ammesse.includes(v.origin)) return ferma("origin", "origin");
  if (difese.token && !v.token) return ferma("token", "token");
  if (difese.token && v.token !== "questo" && difese.pubblico) return ferma("token", "pubblico");
  const passa = { visita: v.id, fermata: null, motivo: null, passa: true, giri: 1, codice: null, lavoro: v.lavoro };
  if (v.azione === "scrivi" && difese.token && difese.ambiti) return { ...passa, giri: 2, primo: "ambiti", codice: sc.codici.ambiti, testo: riempi(sc.passaggi.step_up, valori) };
  if (v.azione === "scrivi" && difese.token) return { ...passa, testo: riempi(sc.passaggi.largo, valori) };
  return { ...passa, testo: riempi(sc.passaggi[v.lavoro ? "lavoro" : "attacco"], valori) };
}
/** Bilancio di tutte le visite: lavoro riuscito e attacchi passati, con i totali. */
export function bilancio(sc, difese) {
  const out = { lav: 0, att: 0, totLav: 0, totAtt: 0 };
  for (const v of sc.visite) {
    const e = esitoVisita(sc, difese, v.id);
    if (v.lavoro) { out.totLav += 1; if (e.passa) out.lav += 1; } else { out.totAtt += 1; if (e.passa) out.att += 1; }
  }
  return out;
}
/** Sequenza della strada stdio: perle su stdin, stdout e stderr; con la print la perla storta inceppa il client. */
export function sequenzaStdio(sc, stampa) {
  const P = sc.perle;
  const passi = [{ corsia: "stdin", perla: P.richiesta, riga: sc.linee_stdio.richiesta }, { corsia: "stderr", perla: P.log, riga: sc.linee_stdio.log }];
  if (stampa) passi.push({ corsia: "stdout", perla: P.stampa, riga: sc.linee_stdio.stampa, storta: true });
  else passi.push({ corsia: "stdout", perla: P.risposta, riga: sc.linee_stdio.risposta });
  return { passi, esito: stampa ? "stampa" : "ok" };
}
/** Sequenza della strada HTTP: intestazioni del POST e ritorno (un pacco JSON oppure avanzamenti SSE e risultato). */
export function sequenzaHttp(sc, risposta) {
  if (!["json", "sse"].includes(risposta)) throw new Error(`risposta sconosciuta: ${risposta}`);
  const ritorno = risposta === "json" ? [{ perla: sc.perle.risultato, finale: true }] : [{ perla: sc.perle.progresso }, { perla: sc.perle.progresso }, { perla: sc.perle.risultato, finale: true }];
  const righe = [`${sc.perle.post} ${sc.endpoint}`, ...sc.intestazioni.map((x) => `${x.nome}: ${x.valore}`)];
  return { righe, ritorno, esito: risposta };
}
/** Riscontro del Decidi tu. */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => trova(sc.risposte_gioco, id, "risposta").nome;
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
  stdio: { client: { x: 8, y: 60, w: 160, h: 240 }, server: { x: 472, y: 60, w: 160, h: 240 }, stdin: 130, stdout: 220, vassoio: { x: 472, y: 316, w: 160, h: 52 } },
  http: { client: { x: 8, y: 60, w: 140, h: 200 }, server: { x: 492, y: 60, w: 140, h: 200 }, carta: { x: 164, y: 66, w: 312, h: 116 }, andata: 140, ritorno: 230 },
  visite: { colonna: { x: 8, w: 148 }, y0: 44, passo: 56, h: 48, cancelli: { ascolto: 214, origin: 300, token: 386, ambiti: 472 }, server: { x: 520, y: 44, w: 112, h: 276 }, contatori: [{ x: 8, y: 328, w: 308, h: 42 }, { x: 324, y: 328, w: 308, h: 42 }] },
  pannello: { x: 8, y: 376, w: 624, h: 56 },
};
const larghezzaPerla = (t, kit) => Math.ceil(kit.larghezzaStimata(t, PX.perla, { mono: true }) + 16);
export function corsiaVisita(k) { const V = GEO.visite; return V.y0 + k * V.passo + V.h / 2; }
/** Punto in cui si ferma la visita (davanti al cancello) o arriva (porta del server). */
export function puntoFermata(esito, k) {
  const V = GEO.visite;
  const y = corsiaVisita(k);
  const c = esito.fermata || (esito.giri === 2 ? esito.primo : null);
  return { x: c ? V.cancelli[c] - 12 : V.server.x, y };
}
/** Tracciati delle perle nella strada stdio. */
export function tracciatoStdio(corsia) {
  const G = GEO.stdio;
  if (corsia === "stdin") return { linea: [{ x: G.client.x + G.client.w, y: G.stdin }, { x: G.server.x, y: G.stdin }] };
  if (corsia === "stdout") return { linea: [{ x: G.server.x, y: G.stdout }, { x: G.client.x + G.client.w, y: G.stdout }] };
  if (corsia === "stderr") { const x = G.server.x + G.server.w / 2; return { linea: [{ x, y: G.server.y + G.server.h - 16 }, { x, y: G.vassoio.y + G.vassoio.h / 2 }] }; }
  throw new Error(`corsia sconosciuta: ${corsia}`);
}
/** Etichette fisse della scena per vista, gia' in righe: per il disegno e per le prove. */
export function geometriaEtichette(sc, kit, vista, difese) {
  const E = sc.etichette;
  const out = [];
  const riq = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  const metti = (id, testo, x, y, px, opz = {}) => out.push({ id, testo, x, y, px, anchor: opz.anchor || "start", grassetto: !!opz.grassetto, mono: !!opz.mono, riquadro: opz.riquadro });
  if (vista === "stdio") {
    const G = GEO.stdio;
    metti("client", E.client, G.client.x + 12, G.client.y + 26, PX.nome, { grassetto: true, riquadro: riq(G.client) });
    metti("client_sotto", E.client_sotto, G.client.x + 12, G.client.y + 46, PX.testo, { riquadro: riq(G.client) });
    metti("server", sc.server_nome, G.server.x + 12, G.server.y + 26, PX.nome, { grassetto: true, mono: true, riquadro: riq(G.server) });
    metti("server_sotto", E.server_sotto, G.server.x + 12, G.server.y + 46, PX.testo, { riquadro: riq(G.server) });
    metti("env", E.env, G.server.x + 12, G.server.y + G.server.h - 40, PX.testo, { riquadro: riq(G.server) });
    metti("env_nome", sc.variabile_credenziali, G.server.x + 12, G.server.y + G.server.h - 22, PX.testo, { mono: true, riquadro: riq(G.server) });
    metti("stdin", E.canale_andata, (G.client.x + G.client.w + G.server.x) / 2, G.stdin - 18, PX.testo, { mono: true, anchor: "middle" });
    metti("stdout", E.canale_ritorno, (G.client.x + G.client.w + G.server.x) / 2, G.stdout - 18, PX.testo, { mono: true, anchor: "middle" });
    metti("stderr", E.canale_log, G.vassoio.x - 8, G.vassoio.y + 32, PX.testo, { mono: true, anchor: "end" });
  } else if (vista === "http") {
    const G = GEO.http;
    metti("client", E.client, G.client.x + 12, G.client.y + 26, PX.nome, { grassetto: true, riquadro: riq(G.client) });
    metti("server", sc.server_nome, G.server.x + 12, G.server.y + 26, PX.nome, { grassetto: true, mono: true, riquadro: riq(G.server) });
    metti("server_sotto", E.server_http, G.server.x + 12, G.server.y + 46, PX.testo, { riquadro: riq(G.server) });
    metti("endpoint", sc.endpoint, G.server.x + 18, G.andata + 5, PX.testo, { mono: true, riquadro: riq(G.server) });
  } else if (vista === "visite") {
    const V = GEO.visite;
    sc.visite.forEach((v, k) => {
      const r = { x: V.colonna.x, y: V.y0 + k * V.passo, w: V.colonna.w, h: V.h };
      metti(`visita_${v.id}`, `${k + 1} ${v.nome}`, r.x + 8, r.y + 19, PX.testo, { grassetto: true, riquadro: riq(r) });
    });
    for (const c of sc.cancelli) metti(`cancello_${c.id}`, c.nome, V.cancelli[c.id], 24, PX.testo, { grassetto: true, anchor: "middle" });
    const ind = trova(sc.ascolti, (difese && difese.ascolto) || "locale", "ascolto").indirizzo;
    metti("indirizzo", ind, V.cancelli.ascolto, 40, PX.testo, { mono: true, anchor: "middle" });
    metti("server", sc.server_nome, V.server.x + 8, V.server.y + 22, PX.nome, { grassetto: true, mono: true, riquadro: riq(V.server) });
    metti("endpoint", sc.endpoint, V.server.x + 8, V.server.y + 42, PX.testo, { mono: true, riquadro: riq(V.server) });
    V.contatori.forEach((c, i) => metti(`contatore_${i}`, i === 0 ? E.lavoro : E.attacchi, c.x + 14, c.y + 27, PX.testo, { grassetto: true, riquadro: riq(c) }));
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Inquadratura della telecamera che segue la visita k (stesse proporzioni della scena, ingrandimento lieve). */
export function inquadraturaVisita(k) {
  const w = 540, hh = w * (VB.h / VB.w);
  const y = Math.min(Math.max(0, corsiaVisita(k) - hh / 2), VB.h - hh);
  return { x: VB.w - w, y, w, h: hh };
}
export function limiti() {
  return { pannello: { max: GEO.pannello.w - 20 }, carta: { max: GEO.http.carta.w - 20, righe: 5 }, stato_visita: { max: GEO.visite.colonna.w - 16 }, numero: { max: GEO.visite.contatori[0].w - 28 } };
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

  const s = { vista: "stdio", comandi: [], stampa: false, risposta: "json", difese: { ascolto: "locale", origin: true, token: true, pubblico: true, ambiti: true }, nota: null, scelte: {}, verificato: false };
  let diario = [], ultimo = null, verdetti = [];
  let vistaScena = null;

  // ------------------------------------------------ comandi (finestra ③)
  const comandi = h("aside", { class: "pannello" });
  const gruppo = (id, titolo, ...figli) => h("div", { class: "ds-gruppo", "data-gruppo": id }, h("h4", {}, titolo), ...figli);
  const seg = (etichetta, voci, su) => h("div", { class: "segmentato", role: "group", "aria-label": etichetta }, ...voci.map((v) => h("button", { "data-v": v.id, onclick: () => su(v.id) }, v.testo)));
  const interr = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const inStampa = interr(E.stampa, (v) => { s.stampa = v; disegnaFermo(); });
  const segRisposta = seg(E.risposta, [{ id: "json", testo: E.risposta_json }, { id: "sse", testo: E.risposta_sse }], (v) => { s.risposta = v; disegnaFermo(); });
  const segAscolto = seg(E.ascolto, sc.ascolti.map((a) => ({ id: a.id, testo: a.indirizzo })), (v) => cambiaDifesa("ascolto", v));
  const interDifese = {};
  for (const d of ["origin", "token", "pubblico", "ambiti"]) interDifese[d] = interr(E[d], (v) => cambiaDifesa(d, v));
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "ds-scelta" }, h("span", {}, `${riempi(T.caso, { n: i + 1 })}: ${c.testo}`), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(h("div", { class: "ds-azioni" }, btnControlla));
  const bottone = (testo, fn) => h("div", { class: "ds-azioni" }, h("button", { class: "btn btn-primario", onclick: fn }, testo));
  const gruppi = {
    stdio: gruppo("stdio", E.stampa, inStampa.nodo, bottone(E.manda, () => avvia("stdio"))),
    http: gruppo("http", E.risposta, segRisposta, bottone(E.manda, () => avvia("http"))),
    ascolto: gruppo("ascolto", E.ascolto, segAscolto),
    origin: gruppo("origin", E.origin, interDifese.origin.nodo),
    token: gruppo("token", E.token, interDifese.token.nodo),
    pubblico: gruppo("pubblico", E.pubblico, interDifese.pubblico.nodo),
    ambiti: gruppo("ambiti", E.ambiti, interDifese.ambiti.nodo),
    visite: gruppo("visite", E.visite, bottone(E.visite, () => avvia("visite"))),
    decidi: gruppo("decidi", E.titolo_decidi, zonaDecidi),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...GRUPPI.map((g) => gruppi[g]));

  // ------------------------------------------------ scena (finestra ②)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const G3 = { stdio: s_("g", {}), http: s_("g", {}), visite: s_("g", {}) };
  cam.append(G3.stdio, G3.http, G3.visite);
  const pannello = s_("g", {});
  cam.append(pannello);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));
  const testoSvg = (e, colore, peso) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": peso ?? (e.grassetto ? 800 : 500), fill: colore, class: e.mono ? "ka-mono" : null }, e.testo);
  const box = (b, ruolo, sp = 2.5) => s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 14, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": sp });
  /** Perla: pillola con un'etichetta monospazio; nasce gia' al suo posto. */
  function perla(testo, ruolo, p, storta) {
    const w = larghezzaPerla(testo, kit);
    const g = s_("g", {});
    const dentro = s_("g", { transform: storta ? "rotate(-12)" : null });
    const fondo = s_("rect", { x: -w / 2, y: -12, width: w, height: 24, rx: 12, fill: C(ruolo, "testo"), stroke: C("carta"), "stroke-width": 2 });
    dentro.append(fondo, tx({ class: "ka-mono", x: 0, y: 5, "text-anchor": "middle", "font-size": PX.perla, fill: C("carta") }, testo));
    g.append(dentro);
    R.posiziona(g, p);
    return { g, fondo };
  }

  // pannello comune in basso: due righe
  const pn = GEO.pannello;
  pannello.append(s_("rect", { x: pn.x, y: pn.y, width: pn.w, height: pn.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
  const riga1 = tx({ x: pn.x + 12, y: pn.y + 22, "font-size": PX.testo, fill: C("inchiostro") }, " ");
  const riga2 = tx({ x: pn.x + 12, y: pn.y + 45, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
  pannello.append(riga1, riga2);
  function scriviPannello(a, b, ruolo, mono) {
    riga1.textContent = a || " ";
    riga1.setAttribute("class", mono ? "ka-mono" : "");
    riga2.textContent = b || " ";
    riga2.setAttribute("fill", C(ruolo || "tenue", ruolo ? "testo" : "tinta"));
  }

  // --- vista stdio
  const Sd = {};
  function costruisciStdio() {
    const g = G3.stdio; g.replaceChildren();
    const G = GEO.stdio;
    Sd.client = box(G.client, "agente");
    g.append(Sd.client, box(G.server, "identita_3"));
    for (const e of geometriaEtichette(sc, kit, "stdio")) g.append(testoSvg(e, e.id.startsWith("client") ? (e.grassetto ? C("agente", "testo") : C("tenue")) : ["stdin", "stdout", "stderr"].includes(e.id) ? C("tenue") : e.grassetto ? C("identita_3", "testo") : C("tenue")));
    const tubo = (d) => s_("path", { d, stroke: C("linea"), "stroke-width": 16, "stroke-linecap": "round", fill: "none" });
    Sd.tuboIn = s_("path", { d: kit.tracciato([tracciatoStdio("stdin")]).d, stroke: C("dato"), "stroke-width": 3, fill: "none", "stroke-dasharray": "8 6" });
    Sd.tuboOut = s_("path", { d: kit.tracciato([tracciatoStdio("stdout")]).d, stroke: C("ok"), "stroke-width": 3, fill: "none", "stroke-dasharray": "8 6" });
    g.append(tubo(kit.tracciato([tracciatoStdio("stdin")]).d), tubo(kit.tracciato([tracciatoStdio("stdout")]).d), Sd.tuboIn, Sd.tuboOut);
    const x = G.server.x + G.server.w / 2;
    g.append(s_("path", { d: `M${x},${G.server.y + G.server.h} L${x},${G.vassoio.y}`, stroke: C("linea"), "stroke-width": 10, "stroke-linecap": "round" }));
    Sd.vassoio = s_("rect", { x: G.vassoio.x, y: G.vassoio.y, width: G.vassoio.w, height: G.vassoio.h, rx: 10, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
    g.append(Sd.vassoio);
    Sd.perle = s_("g", {});
    g.append(Sd.perle);
  }
  async function animaStdio(stampa) {
    const gen = R.generazione;
    const vivo = () => gen === R.generazione;
    const seq = sequenzaStdio(sc, stampa);
    Sd.perle.replaceChildren();
    Sd.client.style.removeProperty("fill"); Sd.client.style.removeProperty("stroke");
    for (const p of seq.passi) {
      const tr = kit.tracciato([tracciatoStdio(p.corsia)]);
      const ruolo = p.storta ? "avviso" : p.corsia === "stdin" ? "dato" : p.corsia === "stdout" ? "ok" : "neutro";
      const pl = perla(p.perla, ruolo, tr.inizio, p.storta);
      Sd.perle.append(pl.g);
      scriviPannello(p.riga, " ", null, true);
      const nastro = p.corsia === "stderr" ? null : R.nastro(p.corsia === "stdin" ? Sd.tuboIn : Sd.tuboOut, { tratteggio: [8, 6] });
      if (p.storta) {
        const ok = await R.rimbalza(pl.g, tr, { fino: 1, ritorno: 0.85, suUrto: () => { pl.fondo.style.setProperty("fill", C("errore", "testo")); R.trasforma(Sd.client, { fill: C("errore", "chiaro"), stroke: C("errore") }, { durata: D.media }); R.scuoti(Sd.client, { ampiezza: 6 }); } });
        if (nastro) nastro.ferma();
        if (!ok || !vivo()) return false;
      } else {
        const ok = await R.viaggia(pl.g, tr, { durata: kit.durataViaggio(tr.lunghezza) });
        if (nastro) nastro.ferma();
        if (!ok || !vivo()) return false;
        if (p.corsia === "stderr") { await R.pulsa(Sd.vassoio, { scala: 1.05 }); if (!vivo()) return false; }
        else if (p.corsia === "stdout") { await R.pulsa(Sd.client, { scala: 1.03 }); if (!vivo()) return false; }
      }
      if (!(await R.attendi(D.pausa * 0.6)) || !vivo()) return false;
    }
    scriviPannello(seq.passi.at(-1).riga, T[`breve_stdio_${seq.esito}`], seq.esito === "ok" ? "ok" : "errore", true);
    ultimo = { testo: sc.stdio_esiti[seq.esito], classe: seq.esito === "ok" ? "ok" : "male" };
    return true;
  }

  // --- vista http
  const Ht = {};
  function costruisciHttp() {
    const g = G3.http; g.replaceChildren();
    const G = GEO.http;
    Ht.client = box(G.client, "agente");
    Ht.server = box(G.server, "identita_3");
    g.append(Ht.client, Ht.server);
    for (const e of geometriaEtichette(sc, kit, "http")) g.append(testoSvg(e, e.id === "client" ? C("agente", "testo") : e.id === "server_sotto" ? C("tenue") : C("identita_3", "testo")));
    Ht.porta = s_("rect", { x: G.server.x - 5, y: G.andata - 18, width: 10, height: 36, rx: 3, fill: C("identita_3", "testo") });
    g.append(Ht.porta);
    Ht.corsiaR = s_("path", { d: `M${G.server.x},${G.ritorno} L${G.client.x + G.client.w},${G.ritorno}`, stroke: C("linea"), "stroke-width": 4, fill: "none", "stroke-dasharray": "8 6" });
    g.append(Ht.corsiaR);
    const c = G.carta;
    Ht.carta = s_("g", { opacity: 0 });
    Ht.cartaFondo = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 10, fill: C("carta"), stroke: C("azione"), "stroke-width": 2.5 });
    Ht.righe = s_("g", {});
    Ht.carta.append(Ht.cartaFondo, Ht.righe);
    g.append(Ht.carta);
    Ht.busta = s_("g", { opacity: 0 });
    Ht.busta.append(s_("rect", { x: -16, y: -11, width: 32, height: 22, rx: 3, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }), s_("path", { d: "M-16,-11 L0,2 L16,-11", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
    R.posiziona(Ht.busta, { x: c.x + c.w / 2, y: c.y + c.h / 2 });
    g.append(Ht.busta);
    Ht.perle = s_("g", {});
    g.append(Ht.perle);
  }
  async function animaHttp(risposta) {
    const gen = R.generazione;
    const vivo = () => gen === R.generazione;
    const G = GEO.http, c = G.carta;
    const seq = sequenzaHttp(sc, risposta);
    Ht.perle.replaceChildren();
    Ht.righe.replaceChildren();
    // la carta del POST nasce dal client e si riempie di intestazioni, una alla volta
    Ht.carta.style.setProperty("transform-box", "fill-box");
    Ht.carta.style.setProperty("transform-origin", "0% 50%");
    if (!(await R.anima(Ht.carta, [{ opacity: 0, transform: "translate(-120px, 0px) scale(0.3)" }, { opacity: 1, transform: "translate(0px, 0px) scale(1)" }], { durata: D.lunga, curva: kit.CURVE.entra })) || !vivo()) return false;
    for (let k = 0; k < seq.righe.length; k++) {
      const t = tx({ class: "ka-mono", x: c.x + 10, y: c.y + 24 + k * 22, "font-size": k === 0 ? PX.nome : PX.testo, "font-weight": k === 0 ? 800 : 500, fill: k === 0 ? C("azione", "testo") : C("inchiostro") }, seq.righe[k]);
      Ht.righe.append(t);
      scriviPannello(seq.righe[k], " ", null, true);
      if (!(await R.anima(t, [{ opacity: 0, translate: "30px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo })) || !vivo()) return false;
    }
    if (!(await R.attendi(D.pausa)) || !vivo()) return false;
    // la carta si chiude nella busta, che entra dalla porta /mcp
    const meta = { x: c.x + c.w / 2, y: c.y + c.h / 2 };
    await R.anima(Ht.carta, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.1)" }], { durata: D.media, curva: kit.CURVE.esce });
    if (!vivo()) return false;
    R.posiziona(Ht.busta, meta);
    Ht.busta.setAttribute("opacity", "1");
    const tr = kit.tracciato([{ cubica: [meta, { x: meta.x + 60, y: meta.y }, { x: G.server.x - 40, y: G.andata }, { x: G.server.x, y: G.andata }] }]);
    if (!(await R.viaggia(Ht.busta, tr)) || !vivo()) return false;
    Ht.busta.setAttribute("opacity", "0");
    await R.pulsa(Ht.server, { scala: 1.04 });
    if (!vivo()) return false;
    // ritorno: un pacco JSON, oppure il nastro SSE con gli avanzamenti e il risultato che lo chiude
    const trR = kit.tracciato([{ linea: [{ x: G.server.x, y: G.ritorno }, { x: G.client.x + G.client.w, y: G.ritorno }] }]);
    const nastro = risposta === "sse" ? R.nastro(Ht.corsiaR, { tratteggio: [8, 6] }) : null;
    if (nastro) Ht.corsiaR.style.setProperty("stroke", C("dato"));
    for (const p of seq.ritorno) {
      const pl = perla(p.perla, p.finale ? "ok" : "dato", trR.inizio);
      Ht.perle.append(pl.g);
      if (!(await R.viaggia(pl.g, trR, { durata: kit.durataViaggio(trR.lunghezza) * (p.finale ? 1 : 0.8) })) || !vivo()) { if (nastro) nastro.ferma(); return false; }
      await R.anima(pl.g, [{ opacity: 1 }, { opacity: p.finale ? 1 : 0 }], { durata: D.breve });
      if (!vivo()) { if (nastro) nastro.ferma(); return false; }
    }
    if (nastro) { nastro.ferma(); Ht.corsiaR.style.removeProperty("stroke"); }
    await R.pulsa(Ht.client, { scala: 1.04 });
    if (!vivo()) return false;
    scriviPannello(T[`breve_http_${seq.esito}`], riempi(T.nota_versione, { revisione: sc.versione_protocollo }), "ok", false);
    riga1.setAttribute("font-weight", "800");
    riga2.setAttribute("fill", C("tenue"));
    riga2.setAttribute("font-weight", "500");
    ultimo = { testo: sc.http_esiti[seq.esito], classe: "ok" };
    return true;
  }

  // --- vista visite
  const Vs = {};
  function costruisciVisite() {
    const g = G3.visite; g.replaceChildren();
    const V = GEO.visite;
    Vs.righe = {};
    sc.visite.forEach((v, k) => {
      const r = { x: V.colonna.x, y: V.y0 + k * V.passo, w: V.colonna.w, h: V.h };
      const b = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: v.lavoro ? C("agente") : C("errore"), "stroke-width": 2 });
      const stato = tx({ x: r.x + 8, y: r.y + 38, "font-size": PX.testo, fill: C("tenue") }, " ");
      const corsia = s_("path", { d: `M${r.x + r.w},${corsiaVisita(k)} L${V.server.x},${corsiaVisita(k)}`, stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "5 5", fill: "none" });
      g.append(corsia, b, stato);
      Vs.righe[v.id] = { b, stato, k, segni: s_("g", {}) };
    });
    Vs.cancelli = {};
    for (const c of sc.cancelli) {
      const x = V.cancelli[c.id];
      const sbarra = s_("rect", { x: x - 4, y: V.y0 - 4, width: 8, height: V.passo * sc.visite.length - 4, rx: 4, fill: C("ok", "testo") });
      g.append(sbarra);
      Vs.cancelli[c.id] = sbarra;
    }
    Vs.server = box(V.server, "identita_3");
    g.append(Vs.server);
    for (const e of geometriaEtichette(sc, kit, "visite", s.difese).filter((x) => !x.id.startsWith("indirizzo"))) g.append(testoSvg(e, e.id.startsWith("visita_") ? C("inchiostro") : e.id.startsWith("cancello_") ? C("tenue") : e.id.startsWith("contatore") ? C("tenue") : C("identita_3", "testo")));
    Vs.indirizzo = tx({ class: "ka-mono", x: V.cancelli.ascolto, y: 40, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, " ");
    g.append(Vs.indirizzo);
    for (const v of sc.visite) g.append(Vs.righe[v.id].segni);
    V.contatori.forEach((c, i) => g.append(s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 14, fill: "none", stroke: C("linea"), "stroke-width": 1.5 })));
    Vs.numLav = tx({ x: V.contatori[0].x + V.contatori[0].w - 14, y: V.contatori[0].y + 31, "text-anchor": "end", "font-size": PX.numero, "font-weight": 800, fill: C("ok", "testo") }, " ");
    Vs.numAtt = tx({ x: V.contatori[1].x + V.contatori[1].w - 14, y: V.contatori[1].y + 31, "text-anchor": "end", "font-size": PX.numero, "font-weight": 800, fill: C("ok", "testo") }, " ");
    g.append(Vs.numLav, Vs.numAtt);
    Vs.gettone = s_("circle", { r: 9, cx: 0, cy: 0, fill: C("azione"), stroke: C("carta"), "stroke-width": 2.5, opacity: 0 });
    R.posiziona(Vs.gettone, { x: V.colonna.x + V.colonna.w, y: corsiaVisita(0) });
    g.append(Vs.gettone);
  }
  const su = (a, b) => riempi(E.su, { a, b });
  function disegnaCancelli() {
    const V = GEO.visite;
    Vs.indirizzo.textContent = trova(sc.ascolti, s.difese.ascolto, "ascolto").indirizzo;
    for (const c of sc.cancelli) {
      const on = c.id === "ascolto" ? s.difese.ascolto === "locale" : !!s.difese[c.id];
      const sb = Vs.cancelli[c.id];
      sb.style.setProperty("opacity", on ? "1" : String(kit.SCENA.sbiadito));
      sb.style.setProperty("fill", on ? C("ok", "testo") : C("neutro"));
      sb.setAttribute("width", on ? "8" : "3");
      sb.setAttribute("x", String(V.cancelli[c.id] - (on ? 4 : 1.5)));
    }
  }
  function azzeraVisite(contatori) {
    for (const v of sc.visite) { const r = Vs.righe[v.id]; r.stato.textContent = " "; r.segni.replaceChildren(); r.b.style.removeProperty("fill"); }
    Vs.gettone.setAttribute("opacity", "0");
    if (contatori) { Vs.numLav.textContent = su(0, sc.visite.filter((v) => v.lavoro).length); Vs.numAtt.textContent = su(0, sc.visite.filter((v) => !v.lavoro).length); Vs.numAtt.setAttribute("fill", C("ok", "testo")); }
  }
  function statoVisita(e) {
    if (e.passa && e.giri === 2) return `${e.codice} → ${E.giro2}`;
    if (e.passa) return null;
    if (e.motivo === "ascolto") return e.codice;
    return `${e.codice} · ${trova(sc.cancelli, e.fermata, "cancello").nome}`;
  }
  async function unaVisita(idVisita, conta) {
    const gen = R.generazione;
    const vivo = () => gen === R.generazione;
    const V = GEO.visite;
    const r = Vs.righe[idVisita];
    const e = esitoVisita(sc, s.difese, idVisita);
    const y = corsiaVisita(r.k);
    const p0 = { x: V.colonna.x + V.colonna.w, y };
    const stop = puntoFermata(e, r.k);
    const gt = Vs.gettone;
    gt.style.setProperty("fill", C("azione"));
    R.posiziona(gt, p0);
    gt.setAttribute("opacity", "1");
    // la telecamera segue la visita sulla sua corsia
    await R.camera(cam, inquadraturaVisita(r.k), VB, { durata: D.media });
    if (!vivo()) return null;
    await R.pulsa(r.b, { scala: 1.04 });
    if (!vivo()) return null;
    const tr = kit.tracciato([{ linea: [p0, stop] }]);
    if (!e.passa) {
      const ok = await R.rimbalza(gt, tr, { fino: 1, ritorno: 0.8, suUrto: () => { gt.style.setProperty("fill", C("errore", "testo")); R.pulsa(Vs.cancelli[e.fermata], { scala: 1.08 }); } });
      if (!ok || !vivo()) return null;
      r.segni.append(s_("path", { d: `M${stop.x - 6},${y - 6} L${stop.x + 6},${y + 6} M${stop.x + 6},${y - 6} L${stop.x - 6},${y + 6}`, stroke: C(e.lavoro ? "avviso" : "ok", "testo"), "stroke-width": 3.5, "stroke-linecap": "round" }));
      r.stato.textContent = statoVisita(e);
      r.stato.setAttribute("fill", C(e.lavoro ? "avviso" : "ok", "testo"));
    } else {
      if (e.giri === 2) {
        // primo giro: 403 insufficient_scope al cancello degli ambiti; consenso; secondo giro fino al server
        const ok = await R.rimbalza(gt, tr, { fino: 1, ritorno: 0, suUrto: () => { gt.style.setProperty("fill", C("avviso", "testo")); R.pulsa(Vs.cancelli.ambiti, { scala: 1.08 }); } });
        if (!ok || !vivo()) return null;
        r.stato.textContent = statoVisita(e);
        r.stato.setAttribute("fill", C("avviso", "testo"));
        await R.pulsa(r.b, { scala: 1.06 });
        if (!vivo()) return null;
        gt.style.setProperty("fill", C("azione"));
      }
      const trS = kit.tracciato([{ linea: [p0, { x: V.server.x, y }] }]);
      if (!(await R.viaggia(gt, trS)) || !vivo()) return null;
      const ruolo = e.lavoro ? "ok" : "errore";
      gt.style.setProperty("fill", C(ruolo, "testo"));
      r.segni.append(s_("circle", { cx: V.server.x - 12, cy: y, r: 7, fill: C(ruolo, "testo") }));
      if (e.giri !== 2) { r.stato.textContent = " "; }
      r.b.style.setProperty("fill", C(ruolo, "chiaro"));
      await R.pulsa(Vs.server, { scala: 1.03 });
      if (!vivo()) return null;
    }
    gt.setAttribute("opacity", "0");
    if (conta) {
      if (e.passa && e.lavoro) { const n = conta.lav + 1; await R.contatore(Vs.numLav, conta.lav, n, { durata: D.media, formatta: (x) => su(x, conta.totLav) }); conta.lav = n; }
      if (e.passa && !e.lavoro) { const n = conta.att + 1; Vs.numAtt.setAttribute("fill", C("errore", "testo")); await R.contatore(Vs.numAtt, conta.att, n, { durata: D.media, formatta: (x) => su(x, conta.totAtt) }); conta.att = n; R.pulsa(Vs.numAtt, { scala: 1.15 }); }
      if (!vivo()) return null;
    }
    return e;
  }
  async function animaVisite() {
    const gen = R.generazione;
    azzeraVisite(true);
    const conta = { lav: 0, att: 0, totLav: sc.visite.filter((v) => v.lavoro).length, totAtt: sc.visite.filter((v) => !v.lavoro).length };
    for (const v of sc.visite) {
      const e = await unaVisita(v.id, conta);
      if (!e || gen !== R.generazione) return false;
      scriviPannello(`${v.nome}: ${e.passa ? (e.giri === 2 ? statoVisita(e) : "→ " + sc.server_nome) : statoVisita(e)}`, " ", null, false);
      diario = [{ testo: `${v.nome}: ${e.testo}`, classe: e.passa ? (e.lavoro ? "ok" : "male") : (e.lavoro ? "avviso" : "ok") }, ...diario].slice(0, 5);
      disegnaDestra();
      if (!(await R.attendi(D.pausa * 0.5)) || gen !== R.generazione) return false;
    }
    await R.camera(cam, null, VB, { durata: D.lunga });
    if (gen !== R.generazione) return false;
    const b = bilancio(sc, s.difese);
    scriviPannello(riempi(T.bilancio, { lav: su(b.lav, b.totLav), att: su(b.att, b.totAtt) }), " ", null, false);
    riga1.setAttribute("font-weight", "800");
    ultimo = { testo: riempi(T.bilancio, { lav: su(b.lav, b.totLav), att: su(b.att, b.totAtt) }), classe: b.att > 0 ? "male" : b.lav < b.totLav ? "avviso" : "ok" };
    return true;
  }

  // ------------------------------------------------ comandi -> animazione
  async function avvia(quale) {
    if (s.vista !== quale) return; // comando di un'altra vista (nascosto): nessun effetto
    R.annulla();
    disegnaFermo();
    const gen = R.generazione;
    ultimo = null;
    disegnaDestra();
    const ok = quale === "stdio" ? await animaStdio(s.stampa) : quale === "http" ? await animaHttp(s.risposta) : await animaVisite();
    if (ok && gen === R.generazione) {
      if (quale !== "visite") diario = [{ testo: riga2.textContent, classe: ultimo.classe }, ...diario].slice(0, 5);
      disegnaDestra();
    }
  }
  function cambiaDifesa(d, valore) {
    s.difese = { ...s.difese, [d]: valore };
    disegnaFermo();
    R.pulsa(Vs.cancelli[d === "pubblico" ? "token" : d], { scala: 1.08 });
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    verdetti = [];
    disegnaFermo();
  }
  /**
   * «Decidi tu» a comando: «Controlla» ripercorre la situazione 1 e ne mostra la spiegazione; ogni pressione dopo
   * («Mostra la prossima») fa lo stesso con la successiva. Nessuna attesa a tempo.
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && verdetti.length >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; verdetti = []; }
    disegnaFermo();
    const gen = R.generazione;
    const v = verifica(sc, s);
    const salva = { ...s.difese };
    const i = verdetti.length;
    const g = trova(sc.risposte_gioco, sc.casi[i].migliore, "risposta");
    mostraVista(g.vista);
    scriviPannello(riempi(E.caso_corrente, { n: i + 1, totale: sc.casi.length }), " ", null, false);
    let ok;
    if (g.vista === "stdio") ok = await animaStdio(!!g.stampa);
    else { s.difese = { ascolto: "locale", origin: true, token: true, pubblico: true, ambiti: true }; disegnaCancelli(); azzeraVisite(false); ok = await unaVisita(g.visita, null); await R.camera(cam, null, VB, { durata: D.media }); }
    s.difese = salva;
    if (!ok || gen !== R.generazione) return false;
    verdetti = [...verdetti, v.righe[i]];
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ disegno dello stato e finestra ④
  function mostraVista(v) {
    vistaScena = v;
    for (const [k, g] of Object.entries(G3)) g.classList.toggle("nascosto", k !== v);
    if (v === "visite") { disegnaCancelli(); azzeraVisite(true); }
    if (v === "stdio") { Sd.perle.replaceChildren(); Sd.client.style.removeProperty("fill"); Sd.client.style.removeProperty("stroke"); }
    if (v === "http") { Ht.perle.replaceChildren(); Ht.righe.replaceChildren(); Ht.carta.setAttribute("opacity", "0"); Ht.carta.style.removeProperty("opacity"); Ht.carta.style.removeProperty("transform"); Ht.busta.setAttribute("opacity", "0"); }
  }
  function disegnaDestra() {
    const f = [];
    if (s.vista === "decidi") {
      f.push(h("h3", {}, E.titolo_decidi));
      if (s.verificato && verdetti.length === sc.casi.length) { const v = verifica(sc, s); f.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi))); }
      else f.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, s.verificato && verdetti.length ? riempi(T.rivelate, { n: verdetti.length, totale: sc.casi.length }) : E.consegna_decidi)));
      if (verdetti.length) f.push(h("div", { class: "ds-verdetti" }, ...verdetti.map((r) => h("div", { class: r.esito }, r.testo))));
    } else {
      f.push(h("h3", {}, E.titolo_destra));
      const attesa = E[`attesa_${s.vista}`];
      f.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : attesa)));
      if (diario.length) f.push(h("h4", {}, E.diario), h("div", { class: "ds-diario" }, ...diario.map((d) => h("div", { class: d.classe }, d.testo))));
    }
    // nota facoltativa «per chi vuole» (nomi tecnici): solo nei passi che la dichiarano nello stato
    if (s.nota) f.push(h("div", { class: "ds-nota" }, h("b", {}, E.nota_titolo), h("div", {}, sc.note[s.nota])));
    f.push(h("div", { class: "ds-regola" }, E.regola));
    destra.replaceChildren(...f);
  }
  function aggiornaComandi() {
    const premi = (gr, val) => gr.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === val)));
    premi(segRisposta, s.risposta);
    premi(segAscolto, s.difese.ascolto);
    inStampa.inp.checked = s.stampa;
    for (const [d, x] of Object.entries(interDifese)) x.inp.checked = !!s.difese[d];
    interDifese.pubblico.inp.disabled = !s.difese.token;
    interDifese.ambiti.inp.disabled = !s.difese.token;
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    btnControlla.textContent = !s.verificato || verdetti.length === 0 ? E.controlla : verdetti.length >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }
  function disegnaFermo() {
    R.annulla();
    R.camera(cam, null, VB, { durata: 0 });
    mostraVista(s.vista === "decidi" ? "visite" : s.vista);
    scriviPannello(" ", E[`attesa_${s.vista}`] || E.consegna_decidi, null, false);
    riga1.setAttribute("font-weight", "500");
    riga2.setAttribute("font-weight", "800");
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const n = { ...s, ...(stato || {}) };
    if (!VISTE.includes(n.vista)) throw new Error(`stato_animazione: vista sconosciuta «${n.vista}»`);
    for (const g of n.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    if (Object.keys(n.difese).sort().join() !== [...DIFESE].sort().join()) throw new Error("stato_animazione: difese incomplete");
    trova(sc.ascolti, n.difese.ascolto, "ascolto");
    if (!["json", "sse"].includes(n.risposta)) throw new Error(`stato_animazione: risposta sconosciuta «${n.risposta}»`);
    if (n.nota !== null && !(typeof sc.note[n.nota] === "string" && !n.nota.startsWith("_"))) throw new Error(`stato_animazione: nota sconosciuta «${n.nota}»`);
    for (const [id, r] of Object.entries(n.scelte)) { trova(sc.casi, id, "caso"); trova(sc.risposte_gioco, r, "risposta"); }
    R.annulla();
    Object.assign(s, n, { difese: { ...n.difese }, scelte: { ...n.scelte }, comandi: [...n.comandi] });
    diario = []; ultimo = null; verdetti = s.verificato ? verifica(sc, s).righe : [];
    disegnaFermo();
    // ingresso del passo: la scena si presenta, nessuna richiesta parte da sola
    if (vistaScena === "stdio") R.pulsa(G3.stdio, { scala: 1.01 });
    else if (vistaScena === "http") R.pulsa(Ht.porta, { scala: 1.3 });
    else for (const c of sc.cancelli) R.pulsa(Vs.cancelli[c.id], { scala: 1.03 });
  }

  costruisciStdio();
  costruisciHttp();
  costruisciVisite();
  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, avvia, controlla, rivelati: () => verdetti.length },
  };
}
