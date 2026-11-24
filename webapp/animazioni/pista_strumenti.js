// Lezione interattiva "L'assistente usa gli strumenti: giri, tetto, conferma" (PO5.4, approfondimento D di O5; componente
// pista_strumenti), con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Una pista ellittica: il modello in alto, il nostro codice a destra (cancello che legge e
// valida gli argomenti), il CRM in basso, il ritorno a sinistra come messaggio tool. La perla tool_calls viaggia sulla
// pista: con Groq nasce come stringa JSON e al cancello diventa oggetto, con Ollama arriva gia' oggetto. Ogni arrivo al
// modello e' un giro: il contatore conta, la barra dei token del minuto cresce. Giro a vuoto senza tetto = 429 sul muro;
// con il tetto la barriera ferma la perla. La conferma ferma invia_email davanti ad «approva?». La cache fa rimbalzare
// le letture ripetute sul magazzino. Vista «10 clienti»: le chiamate cadono nei minuti, con e senza ritmo. «Decidi tu»:
// «Controlla» rivela la prima spiegazione, «Mostra la prossima» le altre, una per pressione (mai a tempo). Legenda e parole
// tecniche tradotte nella finestra 4. Dati dallo scenario.

const COMPONENTE = "pista_strumenti";
const VISTE = ["pista", "dieci", "decidi"];
const GRUPPI = ["backend", "guasto", "tetto", "conferma", "cache", "ritmo", "avvia", "approva", "decidi"];
const AVVII = ["", "avvia"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28, grande: 18 };
export const VB = { w: 600, h: 440 };

export const GEO = {
  titolo: { x: 8, y: 22 },
  pista: { cx: 300, cy: 214, rx: 172, ry: 120 },
  // LOTTO 1: il riquadro del modello sta SOTTO il punto piu' alto della pista (y 94), cosi' la richiesta ferma sul modello appoggia
  // sul bordo alto e non copre il nome del modello (difetto visto nelle foto: «{…}» sopra «openai/gpt-oss-20b»)
  modello: { x: 210, y: 96, w: 180, h: 56 },
  codice: { x: 440, y: 186, w: 152, h: 56 },
  crm: { x: 210, y: 306, w: 180, h: 56 },
  cache: { x: 456, y: 290, w: 136, h: 56 },
  angoli: { modello: -90, codice: 0, cache: 45, conferma: 52, crm: 90, ritorno: 270, barriera: 240 },
  barra: { x: 404, y: 60, w: 188, h: 20 },
  legenda: { x: 8, y: 52 },
  centro: { y_et: 180, y_num: 214 },
  approva: { y: 258, h: 28 },
  banda: { x: 8, y: 384, w: 584, h: 48 },
  // vista «10 lead»
  contatori: { x: 8, w: 168, h: 78, y0: 36, passo: 86 },
  grafico: { x0: 196, x1: 592, base: 330, cap: 120, alto: 56 },
  // vista «decidi»
  manopole: { x: [40, 310], y: [44, 184], w: 250, h: 120 },
};

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
const trova = (lista, id, cosa) => { const x = lista.find((v) => v.id === id); if (!x) throw new Error(`${cosa} sconosciuto: ${id}`); return x; };
export function plurale(T, chiave, n, valori) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { ...valori, n });
}

// ------------------------------------------------------------------ logica (pura)

/** Token di una chiamata al modello: la conversazione si allunga a ogni giro (numeri illustrativi dello scenario). */
export const tokenChiamata = (sc, k) => sc.token.base + (k - 1) * sc.token.crescita;
const chiave = (g) => `${g.strumento}:${JSON.stringify(g.argomenti)}`;
/**
 * Il giro di un lead: eventi (chiamata al modello k, poi esecuzione dello strumento richiesto, dal CRM o dalla cache) e
 * come finisce: fine (risposta finale), tetto (barriera prima della chiamata k), 429 (limite del minuto alla chiamata k).
 */
export function pianoGiro(sc, s) {
  const g = sc.groq;
  const eventi = [];
  const lette = new Set();
  let cumul = 0, letture = 0, cache = 0, senzaConferma = false;
  for (let k = 1; k <= sc.giri_massimi_simulati; k++) {
    if (s.tetto > 0 && k > s.tetto) return { eventi, fine: { tipo: "tetto", k, token: cumul }, letture, cache, senzaConferma, giri: k - 1 };
    const t = tokenChiamata(sc, k);
    if (cumul + t > g.token_al_minuto || k > g.richieste_al_minuto) {
      return { eventi, fine: { tipo: "429", k, token: cumul + t, attesa: Math.max(1, Math.round(60 - (k - 1) * sc.secondi_giro)) }, letture, cache, senzaConferma, giri: k - 1 };
    }
    cumul += t;
    const richiesta = s.guasto ? sc.giro_guasto : sc.giri[k - 1] || null;
    eventi.push({ tipo: "chiamata", k, token: t, cumul, richiesta });
    if (!richiesta) return { eventi, fine: { tipo: "fine", k, token: cumul }, letture, cache, senzaConferma, giri: k };
    let da = "crm";
    if (!richiesta.scrive) {
      if (s.cache && lette.has(chiave(richiesta))) { da = "cache"; cache += 1; } else { letture += 1; lette.add(chiave(richiesta)); }
    } else if (!s.conferma) senzaConferma = true;
    eventi.push({ tipo: "esegui", k, strumento: richiesta.strumento, da, scrive: richiesta.scrive, attende: richiesta.scrive && s.conferma });
  }
  return { eventi, fine: { tipo: "simulazione", k: sc.giri_massimi_simulati, token: cumul }, letture, cache, senzaConferma, giri: sc.giri_massimi_simulati };
}
/** Come arrivano gli argomenti dello strumento al nostro codice: stringa JSON (Groq) o oggetto (Ollama). */
export function argomentiCome(sc, backend, richiesta) {
  if (backend === "groq") return { forma: "stringa", testo: JSON.stringify({ name: richiesta.strumento, arguments: JSON.stringify(richiesta.argomenti) }) };
  if (backend === "ollama") return { forma: "oggetto", testo: JSON.stringify({ name: richiesta.strumento, arguments: richiesta.argomenti }) };
  throw new Error(`backend sconosciuto: ${backend}`);
}
/**
 * 10 lead, ciclo normale: le chiamate al modello (token crescenti per giro), il minuto in cui cadono (con il ritmo: un
 * minuto nuovo quando quello corrente supererebbe i limiti; senza: tutte nel primo, fino al 429), letture al CRM.
 */
export function pianoDieci(sc, s) {
  const g = sc.groq;
  const perLead = sc.giri.length + 1;
  const chiamate = [];
  let minuto = 1, tok = 0, req = 0, primo429 = null;
  for (let l = 0; l < sc.lead_lotto; l++) for (let j = 1; j <= perLead; j++) {
    const t = tokenChiamata(sc, j);
    const i = chiamate.length + 1;
    if (s.ritmo) {
      if (tok + t > g.token_al_minuto || req + 1 > g.richieste_al_minuto) { minuto += 1; tok = 0; req = 0; }
      tok += t; req += 1;
      chiamate.push({ i, lead: l, j, token: t, minuto, ok: true });
    } else {
      const ok = primo429 === null && tok + t <= g.token_al_minuto && req + 1 <= g.richieste_al_minuto;
      if (ok) { tok += t; req += 1; } else if (primo429 === null) primo429 = i;
      chiamate.push({ i, lead: l, j, token: t, minuto: 1, ok });
    }
  }
  const letturePerLead = sc.giri.filter((x) => !x.scrive);
  const letture = s.cache ? sc.lead_lotto * letturePerLead.filter((x) => !x.condivisa).length + letturePerLead.filter((x) => x.condivisa).length : sc.lead_lotto * letturePerLead.length;
  return { chiamate, primo429, minuti: s.ritmo ? minuto : 1, letture, tokenTotali: chiamate.reduce((n, c) => n + c.token, 0) };
}
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => trova(sc.risposte_gioco, id, "risposta").nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.giusta ? "giusto" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, giusta: nome(c.giusta), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

export function puntoPista(gradi) {
  const p = GEO.pista, a = (gradi * Math.PI) / 180;
  return { x: p.cx + p.rx * Math.cos(a), y: p.cy + p.ry * Math.sin(a) };
}
export function arco(da, a) { const p = GEO.pista; return { ellisse: { c: { x: p.cx, y: p.cy }, rx: p.rx, ry: p.ry, da, a } }; }
export function limiti() {
  return {
    stazione: { max: GEO.modello.w - 16, px: PX.testo },
    codice: { max: GEO.codice.w - 16, px: PX.testo },
    cache: { max: GEO.cache.w - 16, px: PX.testo },
    banda: { max: GEO.banda.w - 24, righe: 2, px: PX.testo },
    contatore: { max: GEO.contatori.w - 16, px: PX.testo },
    manopola: { max: GEO.manopole.w - 90, px: PX.grande },
  };
}
export function geometria(sc, kit, vista) {
  const E = sc.etichette;
  const out = [{ id: "titolo", x: GEO.titolo.x, y: GEO.titolo.y, anchor: "start", testo: E[`titolo_${vista}`], px: PX.titolo, grassetto: true }];
  const box = (b) => ({ x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h });
  if (vista === "pista") {
    out.push({ id: "modello", x: GEO.modello.x + 10, y: GEO.modello.y + 22, anchor: "start", testo: E.modello, px: PX.nome, grassetto: true, riquadro: box(GEO.modello) });
    out.push({ id: "codice", x: GEO.codice.x + 10, y: GEO.codice.y + 22, anchor: "start", testo: E.codice, px: PX.testo, grassetto: true, riquadro: box(GEO.codice) });
    out.push({ id: "codice_sotto", x: GEO.codice.x + 10, y: GEO.codice.y + 44, anchor: "start", testo: E.codice_sotto, px: PX.testo, riquadro: box(GEO.codice) });
    out.push({ id: "crm", x: GEO.crm.x + 10, y: GEO.crm.y + 22, anchor: "start", testo: E.crm, px: PX.nome, grassetto: true, riquadro: box(GEO.crm) });
    out.push({ id: "cache", x: GEO.cache.x + 10, y: GEO.cache.y + 22, anchor: "start", testo: E.cache_nome, px: PX.testo, grassetto: true, riquadro: box(GEO.cache) });
    const pr = puntoPista(180);
    out.push({ id: "messaggio_tool", x: pr.x + 14, y: pr.y + 5, anchor: "start", testo: E.messaggio_tool, px: PX.testo });
    out.push({ id: "giri", x: GEO.pista.cx, y: GEO.centro.y_et, anchor: "middle", testo: E.giri, px: PX.testo, grassetto: true });
    out.push({ id: "token_minuto", x: GEO.barra.x, y: GEO.barra.y - 8, anchor: "start", testo: E.token_minuto, px: PX.testo, grassetto: true });
    out.push({ id: "arg_titolo", x: GEO.legenda.x + 36, y: GEO.legenda.y, anchor: "start", testo: E.arg_titolo, px: PX.testo, grassetto: true });
  } else if (vista === "dieci") {
    ["chiamate_modello", "token_totali", "letture_crm", "minuti"].forEach((id, k) => {
      const y = GEO.contatori.y0 + k * GEO.contatori.passo;
      out.push({ id, x: GEO.contatori.x + 8, y: y + 20, anchor: "start", testo: E[id], px: PX.testo, grassetto: true, riquadro: { x0: GEO.contatori.x, x1: GEO.contatori.x + GEO.contatori.w, y0: y, y1: y + GEO.contatori.h } });
    });
  } else {
    sc.risposte_gioco.forEach((r, k) => {
      const x = GEO.manopole.x[k % 2], y = GEO.manopole.y[Math.floor(k / 2)];
      out.push({ id: `man_${r.id}`, x: x + 80, y: y + 66, anchor: "start", testo: r.nome, px: PX.grande, grassetto: true, riquadro: { x0: x, x1: x + GEO.manopole.w, y0: y, y1: y + GEO.manopole.h } });
    });
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}

// ------------------------------------------------------------------ stile
const L = `.lz-${COMPONENTE}`;
const STILE = `
${L} .ps-gruppo { margin: 0 0 10px; }
${L} .ps-gruppo h4 { margin: 0 0 4px; font-size: 13px; color: var(--ka-tenue); }
${L} .ps-gruppo select { width: 100%; }
${L} .ps-azioni { display: grid; gap: 6px; }
${L} .ps-azioni .btn { justify-content: center; width: 100%; }
${L} .ps-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
${L} .ps-dettaglio { font-size: 14px; margin: 6px 0; overflow-wrap: anywhere; }
${L} .ps-codice { margin: 6px 0; padding: 8px 10px; background: var(--ka-inchiostro); color: var(--ka-linea-chiaro); border-radius: 10px; font-family: var(--mono, monospace); font-size: 13px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
${L} .ps-scheda { margin: 8px 0; padding: 8px 10px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); border-radius: 0 10px 10px 0; font-size: 14px; }
${L} .ps-voce { margin: 3px 0; }
${L} .ps-scheda h4 { margin: 0 0 4px; font-size: 13px; color: var(--ka-tenue); }
${L} .ps-scheda.ps-esercizio { border-left-color: var(--ka-agente); background: var(--ka-agente-chiaro); }
${L} .ps-elenco { display: grid; gap: 5px; margin: 6px 0; }
${L} .ps-elenco div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); overflow-wrap: anywhere; }
${L} .ps-elenco .giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
${L} .ps-elenco .sbagliato, ${L} .ps-elenco .vuoto { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
${L} .ps-elenco .corrente { outline: 2px solid var(--ka-azione); }
${L} .ps-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
`;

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
  const LIM = limiti();

  const s = { vista: "pista", backend: "groq", guasto: false, tetto: sc.tetti[1], conferma: true, cache: false, ritmo: false, scelte: {}, verificato: false, comandi: [], avvio: "" };
  let ultimo = null;
  let ultimaChiamata = null;
  let casoCorrente = -1;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' rivelate, una per ogni comando dello studente (mai a tempo)
  let attesaConferma = null; // funzione che sblocca la perla ferma davanti ad «approva?»

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, titolo, ...figli) => { gruppi[id] = h("div", { class: "ps-gruppo" }, titolo ? h("h4", {}, titolo) : null, ...figli); return gruppi[id]; };
  const segBackend = h("div", { class: "segmentato", role: "group", "aria-label": E.backend }, ...Object.keys(sc.modelli).map((b) => h("button", { "data-v": b, onclick: () => cambia({ backend: b }) }, b)));
  const interruttore = (testo, k) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => cambia({ [k]: e.target.checked }) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp, k }; };
  const inter = { guasto: interruttore(E.guasto, "guasto"), conferma: interruttore(E.conferma, "conferma"), cache: interruttore(E.cache, "cache"), ritmo: interruttore(E.ritmo, "ritmo") };
  const selTetto = h("select", { "aria-label": E.tetto, onchange: (e) => cambia({ tetto: Number(e.target.value) }) }, ...sc.tetti.map((t) => h("option", { value: String(t) }, t === 0 ? E.nessun_tetto : String(t))));
  const btnAvvia = h("button", { class: "btn btn-primario", onclick: () => avvia() }, E.avvia);
  const btnApprova = h("button", { class: "btn", disabled: true, onclick: () => { if (attesaConferma) attesaConferma(); } }, E.approva);
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { "aria-label": riempi(E.caso, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "ps-scelta" }, h("span", {}, `${riempi(E.caso, { n: i + 1 })} · ${c.testo}`), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(h("div", { class: "ps-azioni" }, btnControlla));
  comandi.append(h("h3", {}, E.titolo_comandi), gruppo("backend", E.backend, segBackend), gruppo("guasto", null, inter.guasto.nodo), gruppo("tetto", E.tetto, selTetto),
    gruppo("conferma", null, inter.conferma.nodo), gruppo("cache", null, inter.cache.nodo), gruppo("ritmo", null, inter.ritmo.nodo), gruppo("decidi", null, zonaDecidi),
    gruppo("avvia", null, h("div", { class: "ps-azioni" }, btnAvvia)), gruppo("approva", null, h("div", { class: "ps-azioni" }, btnApprova)));

  const scena = h("div", { class: "scena" });
  const destra = h("aside", { class: "pannello destra" });
  let V = null;
  const scrivi = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...attr }, e.testo);
  const banda = (v) => {
    const b = GEO.banda;
    v.banda = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    v.bandaT = s_("g", {});
    v.cam.append(v.banda, v.bandaT);
  };
  function scriviBanda(testo, ruolo) {
    V.banda.style.setProperty("stroke", C(ruolo === "inchiostro" ? "linea" : ruolo));
    V.bandaT.replaceChildren(tx({ x: GEO.banda.x + 12, y: GEO.banda.y + 20, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, kit.aCapoPx(testo, PX.testo, LIM.banda.max, { grassetto: true }).slice(0, LIM.banda.righe)));
  }

  function costruisciPista() {
    const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
    const v = { S, cam: S.camera };
    const geo = geometria(sc, kit, "pista");
    const et = (id) => geo.find((x) => x.id === id);
    v.cam.append(scrivi(et("titolo"), { fill: C("tenue") }));
    const p = GEO.pista;
    v.pista = s_("ellipse", { cx: p.cx, cy: p.cy, rx: p.rx, ry: p.ry, fill: "none", stroke: C("linea"), "stroke-width": 6 });
    v.cam.append(v.pista);
    const sp = puntoPista(GEO.angoli.cache);
    v.cam.append(s_("line", { x1: sp.x, y1: sp.y, x2: GEO.cache.x, y2: GEO.cache.y + GEO.cache.h / 2, stroke: C("linea"), "stroke-width": 4 }));
    const stazione = (b, ruolo, ...testi) => { const g = s_("g", {}); const rect = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 12, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2.5 }); g.append(rect, ...testi); v.cam.append(g); return { g, rect }; };
    v.modello = stazione(GEO.modello, "agente", scrivi(et("modello"), { fill: C("agente", "testo") }));
    v.modelloId = tx({ class: "ka-mono", x: GEO.modello.x + 10, y: GEO.modello.y + 44, "font-size": PX.testo, fill: C("inchiostro") }, " ");
    v.modello.g.append(v.modelloId);
    v.codice = stazione(GEO.codice, "ragiona", scrivi(et("codice"), { fill: C("ragiona", "testo") }), scrivi(et("codice_sotto"), { fill: C("tenue") }));
    v.crm = stazione(GEO.crm, "dato", scrivi(et("crm"), { fill: C("dato", "testo") }));
    v.crmStrumento = tx({ class: "ka-mono", x: GEO.crm.x + 10, y: GEO.crm.y + 44, "font-size": PX.testo, fill: C("inchiostro") }, " ");
    v.crm.g.append(v.crmStrumento);
    v.cache = stazione(GEO.cache, "neutro", scrivi(et("cache"), { fill: C("neutro", "testo") }));
    v.cacheN = tx({ x: GEO.cache.x + 10, y: GEO.cache.y + 44, "font-size": PX.testo, fill: C("tenue") }, " ");
    v.cache.g.append(v.cacheN);
    v.cam.append(scrivi(et("messaggio_tool"), { fill: C("tenue") }), scrivi(et("giri"), { fill: C("tenue") }));
    v.giri = tx({ x: p.cx, y: GEO.centro.y_num, "text-anchor": "middle", "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, "0");
    v.diTetto = tx({ x: p.cx, y: GEO.centro.y_num + 22, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, " ");
    v.cam.append(v.giri, v.diTetto);
    // barra dei token del minuto
    const b = GEO.barra, g = sc.groq, scala = g.token_al_minuto * 1.25;
    v.xToken = (n) => b.x + (b.w * Math.min(n, scala)) / scala;
    v.cam.append(scrivi(et("token_minuto"), { fill: C("tenue") }), s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, fill: C("neutro", "chiaro") }));
    v.riempi = s_("rect", { x: b.x, y: b.y, width: 0, height: b.h, rx: 6, fill: C("dato") });
    v.muro = s_("rect", { x: v.xToken(g.token_al_minuto) - 2, y: b.y - 5, width: 4, height: b.h + 10, rx: 2, fill: C("errore", "testo") });
    v.contaToken = tx({ x: b.x, y: b.y + b.h + 20, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    v.richieste = tx({ x: b.x, y: b.y + b.h + 40, "font-size": PX.testo, fill: C("tenue") }, " ");
    v.cam.append(v.riempi, v.muro, v.contaToken, v.richieste);
    // legenda degli argomenti
    v.legenda = s_("g", {});
    v.cam.append(scrivi(et("arg_titolo"), { fill: C("tenue") }), v.legenda);
    // barriera del tetto e «approva?»
    const pb = puntoPista(GEO.angoli.barriera);
    v.barriera = s_("g", { opacity: 0 }, s_("rect", { x: pb.x - 22, y: pb.y - 6, width: 44, height: 12, rx: 4, fill: C("errore", "testo"), transform: `rotate(-35 ${pb.x} ${pb.y})` }));
    v.cam.append(v.barriera);
    const wa = Math.ceil(kit.larghezzaStimata(E.approva_scena, PX.testo, { grassetto: true }) + 24);
    v.approva = s_("g", { opacity: 0 }, s_("rect", { x: p.cx - wa / 2, y: GEO.approva.y, width: wa, height: GEO.approva.h, rx: 14, fill: C("avviso", "chiaro"), stroke: C("avviso"), "stroke-width": 2 }),
      tx({ x: p.cx, y: GEO.approva.y + 19, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("avviso", "testo") }, E.approva_scena));
    v.cam.append(v.approva);
    // la perla: stringa (rettangolo con le virgolette) o oggetto (cerchio con le graffe)
    v.perla = s_("g", { opacity: 0 });
    v.perlaStringa = s_("g", {}, s_("rect", { x: -27, y: -12, width: 54, height: 24, rx: 5, fill: C("azione", "chiaro"), stroke: C("azione", "testo"), "stroke-width": 2 }),
      tx({ class: "ka-mono", x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, E.perla_stringa));
    v.perlaOggetto = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: 17, fill: C("azione", "chiaro"), stroke: C("azione", "testo"), "stroke-width": 2 }),
      tx({ class: "ka-mono", x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, E.perla_oggetto));
    v.perla.append(v.perlaStringa, v.perlaOggetto);
    R.posiziona(v.perla, puntoPista(GEO.angoli.codice));
    v.cam.append(v.perla);
    banda(v);
    return v;
  }
  function costruisciDieci() {
    const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
    const v = { S, cam: S.camera, n: {} };
    const geo = geometria(sc, kit, "dieci");
    v.cam.append(scrivi(geo[0], { fill: C("tenue") }));
    ["chiamate_modello", "token_totali", "letture_crm", "minuti"].forEach((id, k) => {
      const y = GEO.contatori.y0 + k * GEO.contatori.passo;
      v.cam.append(s_("rect", { x: GEO.contatori.x, y, width: GEO.contatori.w, height: GEO.contatori.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }), scrivi(geo.find((e) => e.id === id), { fill: C("tenue") }));
      v.n[id] = tx({ x: GEO.contatori.x + 8, y: y + 56, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, "0");
      v.cam.append(v.n[id]);
    });
    const gr = GEO.grafico;
    v.cam.append(s_("line", { x1: gr.x0, y1: gr.base, x2: gr.x1, y2: gr.base, stroke: C("tenue"), "stroke-width": 2 }),
      s_("line", { x1: gr.x0, y1: gr.cap, x2: gr.x1, y2: gr.cap, stroke: C("errore", "testo"), "stroke-width": 2, "stroke-dasharray": "6 4" }),
      tx({ x: gr.x1, y: gr.cap - 8, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo") }, riempi(E.limite, { n: sc.groq.token_al_minuto })));
    v.barre = s_("g", {});
    v.etMinuti = s_("g", {});
    v.note = s_("g", {});
    v.cam.append(v.barre, v.etMinuti, v.note);
    banda(v);
    return v;
  }
  function costruisciDecidi() {
    const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
    const v = { S, cam: S.camera, man: {} };
    const geo = geometria(sc, kit, "decidi");
    v.cam.append(scrivi(geo[0], { fill: C("tenue") }));
    sc.risposte_gioco.forEach((r, k) => {
      const x = GEO.manopole.x[k % 2], y = GEO.manopole.y[Math.floor(k / 2)];
      const rect = s_("rect", { x, y, width: GEO.manopole.w, height: GEO.manopole.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 2.5 });
      const cx = x + 44, cy = y + 60;
      const quadrante = s_("circle", { cx, cy, r: 28, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 3 });
      const lancetta = s_("line", { x1: cx, y1: cy, x2: cx, y2: cy - 22, stroke: C("agente", "testo"), "stroke-width": 5, "stroke-linecap": "round" });
      lancetta.style.setProperty("transform-box", "view-box");
      lancetta.style.setProperty("transform-origin", `${cx}px ${cy}px`);
      v.cam.append(rect, quadrante, lancetta, scrivi(geo.find((e) => e.id === `man_${r.id}`), { fill: C("inchiostro") }));
      v.man[r.id] = { rect, lancetta, giri: 0 };
    });
    banda(v);
    return v;
  }
  function montaVista() {
    const nuova = { pista: costruisciPista, dieci: costruisciDieci, decidi: costruisciDecidi }[s.vista]();
    if (V) V.S.svg.replaceWith(nuova.S.svg); else scena.prepend(nuova.S.svg);
    V = nuova;
  }

  // ------------------------------------------------ disegno fermo
  function disegnaLegenda() {
    V.legenda.replaceChildren();
    const forma = s.backend === "groq" ? "stringa" : "oggetto";
    const icona = forma === "stringa"
      ? s_("rect", { x: GEO.legenda.x, y: GEO.legenda.y - 13, width: 28, height: 18, rx: 4, fill: C("azione", "chiaro"), stroke: C("azione", "testo"), "stroke-width": 2 })
      : s_("circle", { cx: GEO.legenda.x + 14, cy: GEO.legenda.y - 4, r: 10, fill: C("azione", "chiaro"), stroke: C("azione", "testo"), "stroke-width": 2 });
    V.legenda.append(icona, tx({ x: GEO.legenda.x + 36, y: GEO.legenda.y + 20, "font-size": PX.testo, "font-weight": 600, fill: C("azione", "testo") }, s.backend === "groq" ? E.arg_groq : E.arg_ollama));
  }
  function disegnaContatoriPista(giri, token, richieste) {
    V.giri.textContent = String(giri);
    V.diTetto.textContent = s.tetto > 0 ? riempi(E.di_tetto, { n: s.tetto }) : E.nessun_tetto;
    V.riempi.setAttribute("width", String(Math.max(0, V.xToken(token) - GEO.barra.x)));
    V.contaToken.textContent = riempi(E.conta_token, { n: token, max: sc.groq.token_al_minuto });
    V.richieste.textContent = riempi(E.richieste, { n: richieste, max: sc.groq.richieste_al_minuto });
  }
  function disegnaFermo() {
    attesaConferma = null;
    btnApprova.disabled = true;
    montaVista();
    if (s.vista === "pista") {
      V.modelloId.textContent = sc.modelli[s.backend];
      disegnaLegenda();
      disegnaContatoriPista(0, 0, 0);
      V.cacheN.textContent = riempi(E.letture_cache, { n: 0 });
      V.cache.g.setAttribute("opacity", s.cache ? "1" : String(kit.SCENA.sbiadito));
      scriviBanda(sc.compito, "inchiostro");
    } else if (s.vista === "dieci") {
      btnAvvia.textContent = E.avvia_dieci;
      scriviBanda(sc.compito, "inchiostro");
    } else scriviBanda(E.consegna_decidi, "inchiostro");
    if (s.vista !== "dieci") btnAvvia.textContent = E.avvia;
    aggiornaComandi();
    disegnaDestra();
  }
  function scheda(classe, titolo, ...figli) { return h("div", { class: `ps-scheda ${classe}` }, titolo ? h("h4", {}, titolo) : null, ...figli); }
  /** Legenda della scena: ogni figura ha la sua riga (segno: che cosa vuol dire). Senza la voce della vista si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda[s.vista];
    if (!Array.isArray(righe)) throw new Error(`legenda mancante per la vista «${s.vista}»`);
    return righe.length ? [scheda("ps-legenda", E.titolo_legenda, ...righe.map((r) => h("div", { class: "ps-voce" }, h("b", {}, `${r.segno}: `), r.significa)))] : [];
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_esiti)];
    if (s.vista === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        const rivelateTutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!rivelateTutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, rivelateTutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        figli.push(h("div", { class: "ps-elenco" }, ...v.righe.slice(0, rivelati).map((r, i) => h("div", { class: `${r.esito}${i === casoCorrente ? " corrente" : ""}` }, r.testo))));
      } else figli.push(h("p", { class: "ps-dettaglio" }, E.consegna_decidi));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : sc.compito)));
      if (ultimo && ultimo.dettagli) for (const d of ultimo.dettagli) figli.push(h("p", { class: "ps-dettaglio" }, d));
      if (s.vista === "pista" && ultimaChiamata) figli.push(h("h4", {}, E.titolo_chiamata), h("pre", { class: "ps-codice" }, ultimaChiamata));
      if (s.vista === "pista") figli.push(scheda("ps-parole", E.titolo_parole, ...sc.parole_tecniche.map((r) => h("div", { class: "ps-voce" }, h("code", {}, r.nome), " → ", r.ottieni))));
      const g = sc.groq;
      figli.push(scheda("", E.titolo_limiti, h("div", {}, riempi(T.limiti, { modello: g.modello, rpm: g.richieste_al_minuto, tpm: g.token_al_minuto, rpd: g.richieste_al_giorno, data: g.verificato_il }))));
    }
    figli.push(...schedaLegenda());
    figli.push(scheda("ps-esercizio", E.titolo_esercizio, h("b", {}, riempi(T.esercizio, { n: sc.esercizio.numero, titolo: sc.esercizio.titolo })), h("div", {}, sc.esercizio.cosa)), h("div", { class: "ps-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    segBackend.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.backend)));
    for (const x of Object.values(inter)) x.inp.checked = s[x.k];
    selTetto.value = String(s.tetto);
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const id of GRUPPI) gruppi[id].classList.toggle("nascosto", !s.comandi.includes(id));
  }

  // ------------------------------------------------ il giro sulla pista
  const A = GEO.angoli;
  function mostraForma(forma) {
    V.perlaStringa.setAttribute("opacity", forma === "stringa" ? "1" : "0");
    V.perlaOggetto.setAttribute("opacity", forma === "oggetto" ? "1" : "0");
  }
  const corri = (da, a, o = {}) => R.viaggia(V.perla, kit.tracciato([arco(da, a)]), { durata: o.durata ?? kit.durataViaggio(Math.abs(a - da) * 2.4) });
  function coloraPerla(ruolo) {
    for (const el of [V.perlaStringa.firstChild, V.perlaOggetto.firstChild]) { el.style.setProperty("fill", C(ruolo, "chiaro")); el.style.setProperty("stroke", C(ruolo, "testo")); }
    for (const el of [V.perlaStringa.lastChild, V.perlaOggetto.lastChild]) el.style.setProperty("fill", C(ruolo, "testo"));
  }
  async function arrivoAlModello(ev, richieste) {
    if (!(await R.pulsa(V.modello.rect, { scala: 1.04 }))) return false;
    const daT = ev.cumul - ev.token;
    R.contatore(V.giri, ev.k - 1, ev.k, { durata: D.media });
    const ok = await R.contatore(V.contaToken, daT, ev.cumul, { durata: D.media, formatta: (n) => { V.riempi.setAttribute("width", String(Math.max(0, V.xToken(n) - GEO.barra.x))); return riempi(E.conta_token, { n, max: sc.groq.token_al_minuto }); } });
    if (!ok) return false;
    V.richieste.textContent = riempi(E.richieste, { n: richieste, max: sc.groq.richieste_al_minuto });
    return true;
  }
  async function avvia() {
    R.annulla();
    disegnaFermo();
    if (s.vista === "dieci") return avviaDieci();
    if (s.vista !== "pista") return false;
    const piano = pianoGiro(sc, s);
    ultimo = null; ultimaChiamata = null;
    V.perla.setAttribute("opacity", "1");
    coloraPerla("azione");
    mostraForma("oggetto");
    R.posiziona(V.perla, puntoPista(A.codice));
    // la domanda parte dal nostro codice verso il modello
    if (!(await corri(A.codice, A.modello, { durata: D.viaggio }))) return false;
    let richieste = 0, cache = 0;
    for (const ev of piano.eventi) {
      if (ev.tipo === "chiamata") {
        richieste += 1;
        if (ev.k > 1) { // il risultato torna al modello dal lato sinistro (messaggio tool)
          coloraPerla("ok"); mostraForma("oggetto");
          if (!(await corri(A.crm, A.ritorno))) return false;
        }
        if (!(await arrivoAlModello(ev, richieste))) return false;
        if (!ev.richiesta) { // risposta finale
          coloraPerla("ok"); mostraForma("oggetto");
          if (!(await corri(A.ritorno, A.ritorno + 90))) return false;
          continue;
        }
        const arg = argomentiCome(sc, s.backend, ev.richiesta);
        ultimaChiamata = arg.testo;
        disegnaDestra();
        coloraPerla("azione");
        mostraForma(arg.forma);
        if (!(await corri(A.ritorno, A.ritorno + 90))) return false;
        // il cancello: legge la stringa (diventa oggetto) e valida
        if (!(await R.pulsa(V.codice.rect, { scala: 1.05 }))) return false;
        if (arg.forma === "stringa") {
          if (!(await R.anima(V.perlaStringa, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.4)" }], { durata: D.media }))) return false;
          V.perlaOggetto.setAttribute("opacity", "0");
          if (!(await R.anima(V.perlaOggetto, [{ opacity: 0, transform: "scale(1.6)" }, { opacity: 1, transform: "scale(1)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
          mostraForma("oggetto");
        }
      } else {
        V.crmStrumento.textContent = ev.strumento;
        if (ev.da === "cache") {
          if (!(await corri(A.codice, A.cache))) return false;
          const sp = puntoPista(A.cache);
          const tr = kit.tracciato([{ linea: [sp, { x: GEO.cache.x, y: GEO.cache.y + GEO.cache.h / 2 }] }]);
          if (!(await R.rimbalza(V.perla, tr, { fino: 1, suUrto: () => R.pulsa(V.cache.rect, { scala: 1.06 }) }))) return false;
          cache += 1;
          V.cacheN.textContent = riempi(E.letture_cache, { n: cache });
          scriviBanda(T.breve_cache, "ok");
          V.crm.g.setAttribute("opacity", String(kit.SCENA.sbiadito));
          if (!(await corri(A.cache, A.crm))) return false;
          V.crm.g.setAttribute("opacity", "1");
          continue;
        }
        if (ev.attende) {
          if (!(await corri(A.codice, A.conferma))) return false;
          V.approva.setAttribute("opacity", "1");
          scriviBanda(T.breve_attesa, "avviso");
          btnApprova.disabled = false;
          R.pulsa(V.approva, { scala: 1.1 });
          const gen = R.generazione;
          await new Promise((fine) => { attesaConferma = fine; });
          attesaConferma = null;
          btnApprova.disabled = true;
          if (gen !== R.generazione) return false;
          V.approva.setAttribute("opacity", "0");
          if (!(await corri(A.conferma, A.crm))) return false;
        } else {
          if (!(await corri(A.codice, A.crm))) return false;
          if (ev.scrive) scriviBanda(T.breve_inviata, "errore");
        }
        if (!(await R.pulsa(V.crm.rect, { scala: 1.05 }))) return false;
      }
    }
    // come finisce
    const f = piano.fine;
    if (f.tipo === "tetto") {
      V.barriera.setAttribute("opacity", "1");
      coloraPerla("errore");
      if (!(await R.rimbalza(V.perla, kit.tracciato([arco(A.crm, A.barriera)]), { fino: 1, ritorno: 0.85, suUrto: () => R.scuoti(V.barriera) }))) return false;
      scriviBanda(T.breve_tetto, "errore");
      ultimo = { classe: "avviso", testo: riempi(T.esito_tetto, { n: s.tetto, strumento: sc.giro_guasto.strumento }), dettagli: [] };
    } else if (f.tipo === "429") {
      coloraPerla("errore");
      if (!(await R.rimbalza(V.perla, kit.tracciato([arco(A.crm, A.ritorno)]), { fino: 1, ritorno: 0.8, suUrto: () => { R.scuoti(V.modello.g); V.muro.style.setProperty("fill", C("errore")); } }))) return false;
      V.riempi.setAttribute("width", String(Math.max(0, V.xToken(f.token) - GEO.barra.x)));
      V.riempi.style.setProperty("fill", C("errore"));
      scriviBanda(riempi(T.breve_429, { attesa: f.attesa }), "errore");
      ultimo = { classe: "male", testo: riempi(T.esito_429, { n: f.k, token: f.token, max: sc.groq.token_al_minuto, attesa: f.attesa }), dettagli: [] };
    } else {
      scriviBanda(T.breve_fine, "ok");
      ultimo = { classe: piano.senzaConferma ? "avviso" : "ok", testo: riempi(T.esito_fine, { n: f.k, token: f.token }), dettagli: piano.senzaConferma ? [T.esito_senza_conferma] : [] };
    }
    if (piano.senzaConferma && f.tipo !== "fine") ultimo.dettagli.push(T.esito_senza_conferma);
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ 10 lead
  async function avviaDieci() {
    const p = pianoDieci(sc, s), g = sc.groq, gr = GEO.grafico;
    const nMin = Math.max(p.minuti, 1);
    const larg = (gr.x1 - gr.x0) / Math.max(nMin, 4);
    const scala = (gr.base - gr.cap) / g.token_al_minuto;
    V.etMinuti.replaceChildren();
    for (let m = 1; m <= nMin; m++) V.etMinuti.append(tx({ x: gr.x0 + (m - 0.5) * larg, y: gr.base + 22, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, riempi(E.minuto, { n: m })));
    const alt = new Array(nMin + 1).fill(0);
    let chiamate = 0, token = 0;
    for (const c of p.chiamate) {
      const hSeg = c.token * scala;
      const y = Math.max(gr.alto, gr.base - alt[c.minuto] - hSeg);
      const seg = s_("rect", { x: gr.x0 + (c.minuto - 1) * larg + 6, y, width: larg - 12, height: Math.max(2, Math.min(hSeg, gr.base - alt[c.minuto] - gr.alto)), rx: 3, fill: C(c.ok ? (c.lead % 2 ? "dato" : "identita_1") : "errore"), stroke: C("carta"), "stroke-width": 1 });
      V.barre.append(seg);
      if (!(await R.anima(seg, [{ opacity: 0, transform: "translate(0px, -18px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.breve * 0.6 }))) return false;
      alt[c.minuto] += hSeg;
      chiamate += 1; token += c.token;
      V.n.chiamate_modello.textContent = String(chiamate);
      V.n.token_totali.textContent = String(token);
      if (!c.ok) {
        R.nota(V.note, { x: gr.x0 + larg, y: gr.alto + 20, testo: riempi(T.nota_429, { n: c.i }), ruolo: "errore", grassetto: true, max: 240, maxRighe: 1 });
        break;
      }
    }
    if (!(await R.contatore(V.n.letture_crm, 0, p.letture, { durata: D.media }))) return false;
    V.n.minuti.textContent = String(p.minuti);
    if (p.primo429 !== null) { V.n.minuti.style.setProperty("fill", C("errore", "testo")); V.n.chiamate_modello.textContent = String(p.primo429); }
    ultimo = p.primo429 !== null
      ? { classe: "male", testo: riempi(T.esito_dieci, { n: p.primo429, totali: p.chiamate.length, letture: p.letture }), dettagli: [] }
      : { classe: "ok", testo: riempi(T.esito_dieci_ritmo, { totali: p.chiamate.length, minuti: p.minuti, max: g.token_al_minuto, letture: p.letture }), dettagli: [] };
    scriviBanda(ultimo.testo, ultimo.classe === "ok" ? "ok" : "errore");
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ Decidi tu
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» rivela la prima spiegazione, ogni pressione dopo («Mostra la
   * prossima») rivela la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a tempo: lo studente
   * legge quanto vuole. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si ripete.
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && rivelati >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; rivelati = 0; }
    const i = rivelati;
    casoCorrente = -1;
    disegnaFermo();
    const c = sc.casi[i];
    scriviBanda(`${riempi(T.caso_corrente, { n: i + 1, totale: sc.casi.length })} · ${c.testo}`, "inchiostro");
    const m = V.man[c.giusta];
    const da = m.giri * 120;
    m.giri += 1;
    m.rect.style.setProperty("stroke", C("agente"));
    if (!(await R.anima(m.lancetta, [{ transform: `rotate(${da}deg)` }, { transform: `rotate(${da + 120}deg)` }], { durata: D.lunga, curva: kit.CURVE.rimbalzo }))) return false;
    if (!(await R.pulsa(m.rect, { scala: 1.04 }))) return false;
    rivelati = i + 1;
    casoCorrente = i;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato
  function cambia(diff) {
    Object.assign(s, diff);
    s.verificato = false;
    rivelati = 0;
    ultimo = null;
    ultimaChiamata = null;
    R.annulla();
    disegnaFermo();
    return Promise.resolve(true);
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    rivelati = 0;
    aggiornaComandi();
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.scelte = { ...(nuovo.scelte || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!(nuovo.backend in sc.modelli)) throw new Error(`stato_animazione: backend sconosciuto «${nuovo.backend}»`);
    if (!sc.tetti.includes(nuovo.tetto)) throw new Error(`stato_animazione: tetto non previsto «${nuovo.tetto}»`);
    for (const k of ["guasto", "conferma", "cache", "ritmo", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((g) => !GRUPPI.includes(g))) throw new Error(`stato_animazione: comandi non validi ${JSON.stringify(nuovo.comandi)}`);
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    for (const [id, r] of Object.entries(nuovo.scelte)) { trova(sc.casi, id, "caso"); trova(sc.risposte_gioco, r, "risposta"); }
    R.annulla();
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.casi.length : 0;
    ultimo = null; ultimaChiamata = null; casoCorrente = -1;
    disegnaFermo();
    if (s.avvio === "avvia") avvia();
  }

  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));
  applica({});
  return { applica, distruggi() { R.annulla(); if (attesaConferma) attesaConferma(); }, _prova: { rivelati: () => rivelati, stato: s, regia: R, avvia, controlla } };
}
