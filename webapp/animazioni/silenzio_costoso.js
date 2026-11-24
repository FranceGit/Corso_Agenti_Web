// Lezione interattiva "Gli altri guasti e il conto dei limiti" (PO5.2, approfondimento B di O5; componente silenzio_costoso), scritta con il kit delle animazioni (contesto.kit, carta di
// stile docs/CARTA_STILE_ANIMAZIONI.md). Quattro viste:
//  «chiave»  la chiave GROQ_API_KEY viaggia fra quattro posti; compaiono uno a uno quelli che la vedono, con il raggio;
//  «guasti»  lo stesso guasto in due colonne: il terminale dell'assistente scrive l'errore parlante e il codice di uscita,
//            la campagna di campagne-crm (il repo d'esempio di O2) si riempie contatto per contatto (stato «unknown», buste
//            vuote che volano) e dichiara «Campaign completed»;
//  «limiti»  le chiamate della campagna sulla linea del tempo: la finestra di 60 s scorre, il contatore dei token del minuto sale fino al
//            tetto; dal primo 429 l'assistente si ferma e dice quando riprovare, campagne-crm lascia vuote le risposte;
//  «decidi»  sei casi: «Controlla» rivela il primo giudizio, «Mostra la prossima» gli altri, uno per pressione (mai a tempo).
// Legenda della scena nella finestra 4.
// Modello, limiti del piano gratuito, testi e dati: tutti dallo scenario (nulla di cablato nel modulo).

const COMPONENTE = "silenzio_costoso";
const VISTE = ["chiave", "guasti", "limiti", "decidi"];
const GRUPPI = ["dove", "guasto", "rilancia", "token", "pausa", "decidi"];
const AVVII = ["", "anima"];
const PX = { titolo: 15, nome: 15, testo: 14, grande: 18, numero: 28 };
export const VB = { w: 600, h: 440 };
const INTERLINEA = 18;
const RIGA_TERM = 20;

export const GEO = {
  titolo: { x: 8, y: 22 },
  posti: { x0: 8, y: 36, w: 140, h: 92, passo: 148 },
  parentesi_y: 142,
  chi_titolo_y: 186,
  chi: { x0: 56, passo: 97, testa_y: 216, etichetta_y: 272, w: 92 },
  banda_chiave: { x: 8, y: 320, w: 584, h: 112 },
  term: { x: 8, y: 64, w: 284, h: 236 },
  righe_repo: { x: 308, y0: 64, w: 284, h: 40, passo: 46 },
  banner: { x: 308, y: 296, w: 284, h: 36 },
  falso: { x: 308, y: 340, h: 28 },
  posta: { x: 568, y: 352 },
  verdetti: { y: 384, h: 48 },
  barra: { x: 8, y: 62, w: 584, h: 32 },
  asse: { x0: 28, x1: 572, y: 210, lead_y: 140, punto_y0: 196, punto_passo: 13 },
  esiti_limiti: { y: 254, h: 112 },
  legenda_y: 404,
  carta: { x: 40, y: 96, w: 520, h: 120 },
  timbro: { y: 240, h: 44 },
  progressi_y: 360,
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

/** Chi vede la chiave nel posto scelto, nell'ordine della scena. */
export function vedono(sc, idDove) {
  const d = trova(sc.dove, idDove, "posto");
  return sc.chi.filter((c) => d.chi.includes(c.id)).map((c) => c.id);
}
/**
 * La campagna di campagne-crm contro i limiti del minuto (finestra mobile di 60 s, numeri illustrativi): per ogni
 * chiamata il lead, l'indice nel lead, l'istante, se passa e i token nella finestra; il primo 429, l'attesa che
 * l'assistente dichiarerebbe e quante risposte campagne-crm lascia vuote.
 */
export function campagna(sc, s) {
  const c = sc.campagna, g = sc.groq;
  const chiamate = [];
  let t = 0;
  sc.lead.forEach((_, k) => {
    t += s.pausa;
    for (let j = 0; j < c.chiamate_per_lead; j++) { chiamate.push({ i: chiamate.length + 1, lead: k, j, t: Math.round(t * 100) / 100 }); t += c.durata_chiamata_s; }
  });
  const accettate = [];
  let primo = null, attesa = null, maxFinestra = 0;
  for (const ch of chiamate) {
    const dentro = accettate.filter((a) => a.t > ch.t - c.finestra_s);
    const token = dentro.reduce((n, a) => n + s.token_chiamata, 0);
    const passa = token + s.token_chiamata <= g.token_al_minuto && dentro.length + 1 <= g.richieste_al_minuto;
    ch.ok = passa;
    if (passa) { accettate.push(ch); ch.finestra = token + s.token_chiamata; } else ch.finestra = token;
    maxFinestra = Math.max(maxFinestra, ch.finestra);
    if (!passa && primo === null) {
      primo = ch.i;
      // attesa: fino a quando escono dalla finestra abbastanza chiamate per far entrare questa
      let tok = token, k = 0;
      while (tok + s.token_chiamata > g.token_al_minuto && k < dentro.length) { tok -= s.token_chiamata; k += 1; }
      attesa = Math.max(1, Math.ceil(dentro[k - 1].t + c.finestra_s - ch.t));
    }
  }
  return { chiamate, primo, attesa, vuote: chiamate.filter((x) => !x.ok).length, vere: chiamate.filter((x) => x.ok).length, maxFinestra, durata: t };
}
/**
 * Esito dello stesso guasto per le due colonne: righe del terminale dell'assistente, codice di esito, chiamate di
 * campagne-crm (vera o vuota) e come si comporta (ok, non_parte, silenzio).
 */
export function esitoGuasto(sc, s) {
  const T = sc.testi, g = trova(sc.guasti, s.guasto, "guasto");
  const cam = campagna(sc, s);
  const n = cam.chiamate.length;
  let vuote = 0;
  const risultato = cam.chiamate.map((ch) => {
    let vera = true;
    if (g.repo === "silenzio") vera = s.guasto === "limite" ? ch.ok : false;
    if (!vera) vuote += 1;
    return { ...ch, vera };
  });
  const var_ = sc.config.variabile_chiave;
  const vals = { var: var_, attesa: cam.attesa ?? 0, modello: sc.config.modello_sbagliato };
  let terminale, completo, uscita;
  if (s.guasto === "nessuno") { terminale = T.term_ok; completo = T.term_ok; uscita = 0; }
  else {
    const chiave = { chiave_mancante: "err_chiave", chiave_scaduta: "err_chiave_scaduta", limite: "err_limite", modello: "err_modello", rete: "err_rete" }[s.guasto];
    terminale = riempi(T[`term_${s.guasto}`], vals);
    completo = riempi(T[chiave], vals);
    uscita = sc.config.codice_uscita;
  }
  const repo = g.repo === "non_parte" ? T.repo_non_parte : g.repo === "ok" ? "" : plurale(T, "repo_silenzio", vuote, { vuote, totali: n });
  const testo = s.guasto === "nessuno" ? T.esito_nessuno : riempi(T.esito_guasto, { guasto: g.nome, n: uscita, repo });
  return { guasto: g, terminale, completo, uscita, repo: g.repo, chiamate: risultato, vuote, testo, fermaAlla: s.guasto === "limite" ? cam.primo : s.guasto === "nessuno" ? null : g.chiamata };
}
/**
 * Valori di ogni contatto nella colonna di campagne-crm: lo stato della sua risposta (quello vero, oppure quello di ripiego
 * che replies.py da' a un testo vuoto) e la busta, piena o vuota. Quale chiamata scrive l'email e quale legge la risposta
 * lo dice lo scenario (campagna.ordine_chiamate).
 */
export function righeRepo(sc, esito) {
  const ordine = sc.campagna.ordine_chiamate;
  const iEmail = ordine.indexOf("email"), iEtichetta = ordine.indexOf("etichetta");
  if (iEmail < 0 || iEtichetta < 0 || ordine.length !== sc.campagna.chiamate_per_lead) throw new Error("campagna.ordine_chiamate deve nominare «email» ed «etichetta», una voce per chiamata");
  return sc.lead.map((l, k) => {
    const ch = esito.chiamate.filter((c) => c.lead === k);
    const vera = ch[iEtichetta].vera;
    return { nome: l.nome_breve, stato: vera ? l.stato : sc.ripiego.stato, ripiego: !vera, email: ch[iEmail].vera, vuote: ch.filter((c) => !c.vera).length };
  });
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

export const riquadroPosto = (i) => ({ x: GEO.posti.x0 + i * GEO.posti.passo, y: GEO.posti.y, w: GEO.posti.w, h: GEO.posti.h });
export const puntoChiave = (i) => { const r = riquadroPosto(i); return { x: r.x + r.w / 2, y: r.y + r.h - 22 }; };
export const centroChi = (i) => ({ x: GEO.chi.x0 + i * GEO.chi.passo, y: GEO.chi.testa_y });
/** Viaggio della chiave da un posto all'altro: arco sopra i riquadri. */
export function arcoChiave(da, a) {
  const p = puntoChiave(da), q = puntoChiave(a);
  return { cubica: [p, { x: p.x, y: p.y - 46 }, { x: q.x, y: q.y - 46 }, q] };
}
export function xTempo(t, durata) {
  const fine = Math.max(60, Math.ceil((durata + 2) / 10) * 10);
  return GEO.asse.x0 + ((GEO.asse.x1 - GEO.asse.x0) * t) / fine;
}
export function fineAsse(durata) { return Math.max(60, Math.ceil((durata + 2) / 10) * 10); }
export function limiti() {
  return {
    nome_posto: { max: GEO.posti.w - 16, righe: 2, px: PX.testo },
    chi: { max: GEO.chi.w - 4, righe: 2, px: PX.testo },
    controllo: { max: GEO.banda_chiave.w - 24, righe: 2, px: PX.testo },
    term: { max: GEO.term.w - 20, righe: 4, px: PX.testo },
    nome_lead: { max: 110, px: PX.testo },
    banner: { max: GEO.banner.w - 16, px: PX.testo },
    verdetto: { max: GEO.term.w - 20, px: PX.testo },
    codice: { max: GEO.carta.w - 24, righe: 3, px: PX.testo },
    nota: { max: 200, righe: 2, px: PX.testo },
  };
}
/** Etichette fisse della scena per vista (per il disegno e per le prove dei bordi). */
export function geometria(sc, kit, vista) {
  const E = sc.etichette, LIM = limiti();
  const out = [{ id: "titolo", x: GEO.titolo.x, y: GEO.titolo.y, anchor: "start", testo: E[`titolo_${vista}`], px: PX.titolo, grassetto: true }];
  const box = (b) => ({ x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h });
  if (vista === "chiave") {
    sc.dove.forEach((d, i) => {
      const r = riquadroPosto(i);
      kit.aCapoPx(d.nome, PX.testo, LIM.nome_posto.max, { grassetto: true }).forEach((t, k) => out.push({ id: `posto_${d.id}_${k}`, x: r.x + 8, y: r.y + 22 + k * INTERLINEA, anchor: "start", testo: t, px: PX.testo, grassetto: true, riquadro: box(r) }));
    });
    const r0 = riquadroPosto(0), r1 = riquadroPosto(1), r2 = riquadroPosto(2), r3 = riquadroPosto(3);
    out.push({ id: "nel_repo", x: (r0.x + r1.x + r1.w) / 2, y: GEO.parentesi_y + 18, anchor: "middle", testo: E.nel_repo, px: PX.testo, grassetto: true });
    out.push({ id: "fuori_repo", x: (r2.x + r3.x + r3.w) / 2, y: GEO.parentesi_y + 18, anchor: "middle", testo: E.fuori_repo, px: PX.testo, grassetto: true });
    out.push({ id: "chi_vede", x: 8, y: GEO.chi_titolo_y, anchor: "start", testo: E.chi_vede, px: PX.testo, grassetto: true });
    sc.chi.forEach((c, i) => {
      const p = centroChi(i);
      kit.aCapoPx(c.nome, PX.testo, LIM.chi.max).forEach((t, k) => out.push({ id: `chi_${c.id}_${k}`, x: p.x, y: GEO.chi.etichetta_y + k * INTERLINEA, anchor: "middle", testo: t, px: PX.testo }));
    });
  } else if (vista === "guasti") {
    out.push({ id: "assistente", x: GEO.term.x, y: 52, anchor: "start", testo: E.assistente, px: PX.nome, grassetto: true });
    out.push({ id: "repo", x: GEO.righe_repo.x, y: 52, anchor: "start", testo: E.altro, px: PX.nome, grassetto: true });
  } else if (vista === "limiti") {
    out.push({ id: "token_minuto", x: GEO.barra.x, y: 52, anchor: "start", testo: E.token_minuto, px: PX.testo, grassetto: true });
    out.push({ id: "sx", x: 16, y: GEO.esiti_limiti.y + 24, anchor: "start", testo: E.assistente, px: PX.nome, grassetto: true, riquadro: { x0: 8, x1: 292, y0: GEO.esiti_limiti.y, y1: GEO.esiti_limiti.y + GEO.esiti_limiti.h } });
    out.push({ id: "dx", x: 316, y: GEO.esiti_limiti.y + 24, anchor: "start", testo: E.altro, px: PX.nome, grassetto: true, riquadro: { x0: 308, x1: 592, y0: GEO.esiti_limiti.y, y1: GEO.esiti_limiti.y + GEO.esiti_limiti.h } });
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
${L} .sc-gruppo { margin: 0 0 10px; }
${L} .sc-gruppo h4 { margin: 0 0 4px; font-size: 13px; color: var(--ka-tenue); }
${L} .sc-gruppo select { width: 100%; }
${L} .sc-azioni .btn { justify-content: center; width: 100%; }
${L} .sc-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
${L} .sc-dettaglio { font-size: 14px; margin: 6px 0; overflow-wrap: anywhere; }
${L} .sc-scheda { margin: 8px 0; padding: 8px 10px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); border-radius: 0 10px 10px 0; font-size: 14px; }
${L} .sc-voce { margin: 3px 0; }
${L} .sc-scheda h4 { margin: 0 0 4px; font-size: 13px; color: var(--ka-tenue); }
${L} .sc-scheda.sc-esercizio { border-left-color: var(--ka-agente); background: var(--ka-agente-chiaro); }
${L} .sc-elenco { display: grid; gap: 5px; margin: 6px 0; }
${L} .sc-elenco div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-fondo); overflow-wrap: anywhere; }
${L} .sc-elenco .giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
${L} .sc-elenco .sbagliato, ${L} .sc-elenco .vuoto { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
${L} .sc-elenco .corrente { outline: 2px solid var(--ka-azione); }
${L} .sc-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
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
  for (const r of sc.risposte_gioco) C(r.ruolo);

  const s = { vista: "chiave", dove: sc.dove[0].id, guasto: sc.guasti[0].id, pausa: sc.campagna.pausa_repo_s, token_chiamata: sc.scelte_token[0], scelte: {}, verificato: false, comandi: [], avvio: "" };
  let ultimo = null;
  let casoCorrente = -1;
  let rivelati = 0; // «Decidi tu»: spiegazioni gia' rivelate, una per ogni comando dello studente (mai a tempo)
  let postoMostrato = null;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const gruppo = (id, titolo, ...figli) => { gruppi[id] = h("div", { class: "sc-gruppo" }, titolo ? h("h4", {}, titolo) : null, ...figli); return gruppi[id]; };
  const segDove = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.dove }, ...sc.dove.map((d) => h("button", { "data-v": d.id, onclick: () => cambia({ dove: d.id }) }, d.nome)));
  const selGuasto = h("select", { "aria-label": E.guasto, onchange: (e) => cambia({ guasto: e.target.value }) }, ...sc.guasti.map((g) => h("option", { value: g.id }, g.nome)));
  const selPausa = h("select", { "aria-label": E.pausa, onchange: (e) => cambia({ pausa: Number(e.target.value) }) }, ...sc.scelte_pausa.map((v) => h("option", { value: String(v) }, riempi(E.secondi, { n: v }))));
  const selToken = h("select", { "aria-label": E.token, onchange: (e) => cambia({ token_chiamata: Number(e.target.value) }) }, ...sc.scelte_token.map((v) => h("option", { value: String(v) }, String(v))));
  const btnRilancia = h("button", { class: "btn btn-primario", onclick: () => anima() }, E.rilancia);
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { "aria-label": riempi(E.frammento, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte_gioco.map((r) => h("option", { value: r.id }, r.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "sc-scelta" }, h("span", {}, `${riempi(E.frammento, { n: i + 1 })} · ${c.testo}`), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(h("div", { class: "sc-azioni" }, btnControlla));
  comandi.append(h("h3", {}, E.titolo_comandi), gruppo("dove", E.dove, segDove), gruppo("guasto", E.guasto, selGuasto),
    gruppo("token", E.token, selToken), gruppo("pausa", E.pausa, selPausa), gruppo("decidi", null, zonaDecidi), gruppo("rilancia", null, h("div", { class: "sc-azioni" }, btnRilancia)));

  const scena = h("div", { class: "scena" });
  const destra = h("aside", { class: "pannello destra" });
  let V = null;
  const scrivi = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...attr }, e.testo);

  // ------------------------------------------------ costruzione delle viste
  function nuovaScena() {
    const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
    const geo = geometria(sc, kit, s.vista);
    S.camera.append(scrivi(geo[0], { fill: C("tenue") }));
    return { S, cam: S.camera, geo, nome: s.vista };
  }
  function disegnoChiave(g) {
    const k = s_("g", {});
    k.append(s_("circle", { cx: -14, cy: 0, r: 9, fill: "none", stroke: C("azione", "testo"), "stroke-width": 4 }),
      s_("path", { d: "M-5,0 L16,0 M10,0 L10,7 M15,0 L15,6", fill: "none", stroke: C("azione", "testo"), "stroke-width": 4, "stroke-linecap": "round" }));
    g.append(k);
    return k;
  }
  function costruisciChiave() {
    const v = nuovaScena();
    v.posti = {};
    sc.dove.forEach((d, i) => {
      const r = riquadroPosto(i);
      const g = s_("g", {});
      const rect = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C(d.nel_repo ? "errore" : "ok"), "stroke-width": 2 });
      g.append(rect, ...v.geo.filter((e) => e.id.startsWith(`posto_${d.id}_`)).map((e) => scrivi(e)));
      R.cliccabile(g, d.nome, () => cambia({ dove: d.id }));
      v.cam.append(g);
      v.posti[d.id] = { g, rect, i };
    });
    const r0 = riquadroPosto(0), r1 = riquadroPosto(1), r2 = riquadroPosto(2), r3 = riquadroPosto(3), y = GEO.parentesi_y;
    v.cam.append(s_("path", { d: `M${r0.x + 4},${y - 6} L${r0.x + 4},${y} L${r1.x + r1.w - 4},${y} L${r1.x + r1.w - 4},${y - 6}`, fill: "none", stroke: C("errore"), "stroke-width": 2 }),
      s_("path", { d: `M${r2.x + 4},${y - 6} L${r2.x + 4},${y} L${r3.x + r3.w - 4},${y} L${r3.x + r3.w - 4},${y - 6}`, fill: "none", stroke: C("ok"), "stroke-width": 2 }));
    v.cam.append(scrivi(v.geo.find((e) => e.id === "nel_repo"), { fill: C("errore", "testo") }), scrivi(v.geo.find((e) => e.id === "fuori_repo"), { fill: C("ok", "testo") }), scrivi(v.geo.find((e) => e.id === "chi_vede"), { fill: C("tenue") }));
    v.raggi = s_("g", {});
    v.cam.append(v.raggi);
    v.chi = {};
    sc.chi.forEach((c, i) => {
      const p = centroChi(i);
      const ruolo = c.rischio ? "errore" : "ok";
      const g = s_("g", { opacity: 0.15 });
      g.append(s_("circle", { cx: p.x, cy: p.y, r: 11, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2.5 }),
        s_("path", { d: `M${p.x - 17},${p.y + 38} C${p.x - 17},${p.y + 16} ${p.x + 17},${p.y + 16} ${p.x + 17},${p.y + 38} Z`, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2.5 }),
        ...v.geo.filter((e) => e.id.startsWith(`chi_${c.id}_`)).map((e) => scrivi(e, { fill: C(ruolo, "testo"), "font-weight": 700 })));
      v.cam.append(g);
      v.chi[c.id] = { g, i };
    });
    const b = GEO.banda_chiave;
    v.banda = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    v.bandaTesto = s_("g", {});
    v.cam.append(v.banda, v.bandaTesto);
    v.chiave = s_("g", {});
    disegnoChiave(v.chiave);
    R.posiziona(v.chiave, puntoChiave(0));
    v.cam.append(v.chiave);
    return v;
  }
  function costruisciGuasti() {
    const v = nuovaScena();
    const t = GEO.term;
    v.cam.append(scrivi(v.geo.find((e) => e.id === "assistente"), { fill: C("agente", "testo") }), scrivi(v.geo.find((e) => e.id === "repo"), { fill: C("tenue") }));
    v.cam.append(s_("rect", { x: t.x, y: t.y, width: t.w, height: t.h, rx: 12, fill: C("inchiostro") }));
    v.term = s_("g", {});
    v.cam.append(v.term);
    const rr = GEO.righe_repo;
    v.righe = sc.lead.map((l, k) => {
      const y = rr.y0 + k * rr.passo;
      const g = s_("g", {});
      const rect = s_("rect", { x: rr.x, y, width: rr.w, height: rr.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
      const badgeF = s_("rect", { x: rr.x + rr.w - 124, y: y + 8, width: 112, height: 24, rx: 12, fill: C("neutro", "chiaro"), opacity: 0 });
      const badgeT = tx({ x: rr.x + rr.w - 68, y: y + 25, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("neutro", "testo"), opacity: 0 }, " ");
      g.append(rect, tx({ x: rr.x + 10, y: y + 25, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, l.nome_breve), badgeF, badgeT);
      v.cam.append(g);
      return { g, rect, badgeF, badgeT, y };
    });
    v.busta = (y, piena) => {
      const g = s_("g", {});
      g.append(s_("rect", { x: -11, y: -8, width: 22, height: 16, rx: 3, fill: piena ? C("ok", "chiaro") : C("carta"), stroke: C(piena ? "ok" : "avviso", "testo"), "stroke-width": 2, "stroke-dasharray": piena ? "none" : "3 2" }),
        s_("path", { d: "M-10,-7 L0,1 L10,-7", fill: "none", stroke: C(piena ? "ok" : "avviso", "testo"), "stroke-width": 1.8 }));
      R.posiziona(g, { x: GEO.righe_repo.x + GEO.righe_repo.w - 140, y });
      return g;
    };
    v.buste = s_("g", {});
    v.cam.append(v.buste);
    const p = GEO.posta;
    v.posta = s_("g", {}, s_("rect", { x: p.x - 18, y: p.y - 12, width: 36, height: 24, rx: 5, fill: C("neutro", "chiaro"), stroke: C("neutro", "testo"), "stroke-width": 2 }));
    v.cam.append(v.posta);
    v.contaPosta = tx({ x: p.x - 26, y: p.y + 5, "text-anchor": "end", "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, " ");
    v.cam.append(v.contaPosta);
    const bn = GEO.banner;
    v.banner = s_("g", { opacity: 0 });
    v.bannerF = s_("rect", { x: bn.x, y: bn.y, width: bn.w, height: bn.h, rx: 10, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 2 });
    v.banner.append(v.bannerF, tx({ x: bn.x + 8, y: bn.y + 23, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, E.successo));
    v.cam.append(v.banner);
    v.falso = s_("g", { opacity: 0 });
    const wf = Math.ceil(kit.larghezzaStimata(E.falso, PX.testo, { grassetto: true }) + 20);
    v.falso.append(s_("rect", { x: GEO.falso.x, y: GEO.falso.y, width: wf, height: GEO.falso.h, rx: 6, fill: C("errore", "testo") }),
      tx({ x: GEO.falso.x + 10, y: GEO.falso.y + 19, "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.falso));
    v.cam.append(v.falso);
    v.nonParte = s_("g", { opacity: 0 });
    v.nonParte.append(s_("rect", { x: rr.x, y: 120, width: rr.w, height: 70, rx: 12, fill: C("avviso", "chiaro"), stroke: C("avviso"), "stroke-width": 2 }),
      tx({ class: "ka-mono", x: rr.x + 12, y: 150, "font-size": PX.testo, "font-weight": 700, fill: C("avviso", "testo") }, E.non_parte_1),
      tx({ class: "ka-mono", x: rr.x + 12, y: 172, "font-size": PX.testo, "font-weight": 700, fill: C("avviso", "testo") }, E.non_parte_2));
    v.cam.append(v.nonParte);
    v.verdetti = s_("g", {});
    v.cam.append(v.verdetti);
    return v;
  }
  function costruisciLimiti() {
    const v = nuovaScena();
    const b = GEO.barra, g = sc.groq;
    const scala = g.token_al_minuto * 1.25;
    v.xToken = (n) => b.x + (b.w * Math.min(n, scala)) / scala;
    v.cam.append(scrivi(v.geo.find((e) => e.id === "token_minuto"), { fill: C("tenue") }));
    v.cam.append(s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 8, fill: C("neutro", "chiaro") }));
    v.riempi = s_("rect", { x: b.x, y: b.y, width: 0, height: b.h, rx: 8, fill: C("dato") });
    const xc = v.xToken(g.token_al_minuto);
    v.taccaTetto = s_("rect", { x: xc - 3, y: b.y - 6, width: 6, height: b.h + 12, rx: 3, fill: C("errore", "testo") });
    v.cam.append(v.riempi, v.taccaTetto, tx({ x: xc - 8, y: 52, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo") }, riempi(E.limite, { n: g.token_al_minuto })));
    v.contaToken = tx({ x: b.x, y: b.y + b.h + 20, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, " ");
    v.cam.append(v.contaToken);
    v.asse = s_("g", {});
    v.finestra = s_("rect", { x: GEO.asse.x0, y: GEO.asse.lead_y - 16, width: 10, height: GEO.asse.y - GEO.asse.lead_y + 16, rx: 6, fill: C("dato", "chiaro"), opacity: 0 });
    v.punti = s_("g", {});
    v.cam.append(v.finestra, v.asse, v.punti);
    const e = GEO.esiti_limiti;
    for (const [x, id] of [[8, "sx"], [308, "dx"]]) v.cam.append(s_("rect", { x, y: e.y, width: 284, height: e.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }), scrivi(v.geo.find((q) => q.id === id), { fill: C(id === "sx" ? "agente" : "tenue", "testo") }));
    v.sx = s_("g", {});
    v.dx = s_("g", {});
    v.note = s_("g", {});
    v.cam.append(v.sx, v.dx, v.note);
    const ly = GEO.legenda_y;
    v.cam.append(s_("circle", { cx: 16, cy: ly - 5, r: 6, fill: C("ok") }), tx({ x: 28, y: ly, "font-size": PX.testo, fill: C("tenue") }, E.risposte_vere),
      s_("circle", { cx: 316, cy: ly - 5, r: 6, fill: C("errore") }), tx({ x: 328, y: ly, "font-size": PX.testo, fill: C("tenue") }, E.risposte_vuote));
    return v;
  }
  function costruisciDecidi() {
    const v = nuovaScena();
    const c = GEO.carta;
    v.etichetta = tx({ x: c.x, y: c.y - 12, "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " ");
    v.carta = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 12, fill: C("inchiostro") });
    v.codice = s_("g", {});
    v.timbro = s_("g", {});
    v.progressi = s_("g", {});
    v.cam.append(v.etichetta, v.carta, v.codice, v.timbro, v.progressi);
    return v;
  }
  function montaVista() {
    const nuova = { chiave: costruisciChiave, guasti: costruisciGuasti, limiti: costruisciLimiti, decidi: costruisciDecidi }[s.vista]();
    if (V) V.S.svg.replaceWith(nuova.S.svg); else scena.prepend(nuova.S.svg);
    V = nuova;
  }

  // ------------------------------------------------ vista «chiave»
  function scriviBandaChiave(d, anima) {
    const n = vedono(sc, d.id).length;
    const ruolo = d.esito === "ok" ? "ok" : "errore";
    const b = GEO.banda_chiave;
    V.banda.style.setProperty("stroke", C(ruolo));
    V.bandaTesto.replaceChildren(
      tx({ x: b.x + 12, y: b.y + 30, "font-size": PX.grande, "font-weight": 800, fill: C(ruolo, "testo") }, d.nome),
      tx({ x: b.x + b.w - 12, y: b.y + 30, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, plurale(T, "n_vedono", n, {})),
      tx({ x: b.x + 12, y: b.y + 58, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(d.controllo, PX.testo, LIM.controllo.max).slice(0, LIM.controllo.righe)));
    if (anima) R.anima(V.bandaTesto, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
  }
  async function animaChiave() {
    const d = trova(sc.dove, s.dove, "posto");
    const i = sc.dove.indexOf(d);
    const da = postoMostrato === null ? i : postoMostrato;
    postoMostrato = i;
    for (const [id, p] of Object.entries(V.posti)) p.rect.style.setProperty("stroke-width", id === d.id ? "4" : "2");
    V.raggi.replaceChildren();
    for (const c of Object.values(V.chi)) c.g.setAttribute("opacity", "0.15");
    if (da !== i) { if (!(await R.viaggia(V.chiave, kit.tracciato([arcoChiave(da, i)]), { durata: D.viaggio }))) return false; }
    else R.posiziona(V.chiave, puntoChiave(i));
    if (!(await R.pulsa(V.posti[d.id].rect, { scala: 1.03 }))) return false;
    const p0 = puntoChiave(i);
    for (const id of vedono(sc, d.id)) {
      const c = V.chi[id];
      const q = centroChi(c.i);
      const ruolo = trova(sc.chi, id, "chi").rischio ? "errore" : "ok";
      const raggio = s_("path", { d: `M${p0.x},${p0.y + 10} L${q.x},${q.y - 14}`, fill: "none", stroke: C(ruolo), "stroke-width": 2, "stroke-dasharray": "5 4" });
      V.raggi.append(raggio);
      if (!(await R.traccia(raggio, Math.hypot(q.x - p0.x, q.y - p0.y), { durata: D.media }))) return false;
      raggio.style.setProperty("stroke-dasharray", "5 4");
      R.anima(c.g, [{ opacity: 0.15 }, { opacity: 1 }], { durata: D.breve });
      if (!(await R.pulsa(c.g, { scala: 1.12 }))) return false;
      c.g.setAttribute("opacity", "1");
    }
    scriviBandaChiave(d, true);
    ultimo = { classe: d.esito === "ok" ? "ok" : "male", testo: riempi(T.esito_dove, { nome: d.nome, quanti: plurale(T, "n_vedono", vedono(sc, d.id).length, {}) }), dettagli: [d.spiega] };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista «guasti»
  function scriviTerminale(righe) {
    V.term.replaceChildren();
    righe.forEach((r, k) => V.term.append(tx({ class: "ka-mono", x: GEO.term.x + 10, y: GEO.term.y + 24 + k * RIGA_TERM, "font-size": PX.testo, "font-weight": r.grassetto ? 800 : 500, fill: C(r.ruolo, r.ruolo === "linea" ? "chiaro" : "chiaro") }, r.testo)));
    return [...V.term.children];
  }
  function righeTerminale(e) {
    const out = sc.comando.map((t) => ({ testo: t, ruolo: "linea" }));
    out.push({ testo: " ", ruolo: "linea" });
    const ruolo = e.uscita === 0 ? "ok" : "errore";
    for (const r of kit.aCapoPx(e.terminale, PX.testo, LIM.term.max, { mono: true }).slice(0, LIM.term.righe)) out.push({ testo: r, ruolo });
    out.push({ testo: riempi(T.term_uscita, { n: e.uscita }), ruolo, grassetto: true });
    return out;
  }
  function scriviVerdetti(e) {
    const y = GEO.verdetti.y;
    const sx = e.uscita === 0 ? ["ok", E.verdetto_ok] : ["ok", E.verdetto_parla];
    const dx = e.repo === "ok" ? ["ok", E.verdetto_ok] : e.repo === "non_parte" ? ["avviso", E.verdetto_non_parte] : ["errore", E.verdetto_tace];
    V.verdetti.replaceChildren();
    for (const [x, [r, t]] of [[8, sx], [308, dx]]) {
      const g = s_("g", {}, s_("rect", { x, y, width: 284, height: GEO.verdetti.h, rx: 12, fill: C(r, "chiaro"), stroke: C(r), "stroke-width": 2 }),
        tx({ x: x + 12, y: y + 30, "font-size": PX.grande, "font-weight": 800, fill: C(r, "testo") }, t));
      V.verdetti.append(g);
      R.anima(g, [{ opacity: 0, translate: "0px 8px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
    }
  }
  async function animaGuasti() {
    const e = esitoGuasto(sc, s);
    // terminale: le righe si scrivono una per volta
    const spans = scriviTerminale(righeTerminale(e));
    spans.forEach((x) => x.setAttribute("opacity", "0"));
    for (const sp of spans) { if (!(await R.anima(sp, [{ opacity: 0 }, { opacity: 1 }], { durata: D.riga * 3 }))) return false; sp.setAttribute("opacity", "1"); }
    // campagne-crm
    if (e.repo === "non_parte") {
      V.righe.forEach((r) => r.g.setAttribute("opacity", "0"));
      if (!(await R.anima(V.nonParte, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
      if (!(await R.scuoti(V.nonParte))) return false;
    } else {
      const righe = righeRepo(sc, e);
      let inviate = 0, vuote = 0;
      for (let k = 0; k < righe.length; k++) {
        const r = righe[k], vr = V.righe[k];
        vr.rect.style.setProperty("stroke", C("azione"));
        const ruolo = r.ripiego ? "avviso" : "ok";
        vr.badgeT.textContent = r.stato;
        vr.badgeF.style.setProperty("fill", C(ruolo, "chiaro"));
        vr.badgeT.style.setProperty("fill", C(ruolo, "testo"));
        if (!(await Promise.all([R.anima(vr.badgeF, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }), R.anima(vr.badgeT, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media })])).every(Boolean)) return false;
        vr.badgeF.setAttribute("opacity", "1"); vr.badgeT.setAttribute("opacity", "1");
        const busta = V.busta(vr.y + 20, r.email);
        V.buste.append(busta);
        const da = { x: GEO.righe_repo.x + GEO.righe_repo.w - 140, y: vr.y + 20 };
        const verso = { x: GEO.posta.x, y: GEO.posta.y };
        if (!(await R.viaggia(busta, kit.tracciato([{ cubica: [da, { x: da.x + 30, y: da.y }, { x: verso.x, y: verso.y - 60 }, verso] }]), { durata: D.viaggio * 0.8 }))) return false;
        busta.remove();
        inviate += 1; if (!r.email) vuote += 1;
        V.contaPosta.textContent = riempi(T.email_inviate, { n: inviate, vuote });
        R.pulsa(V.posta, { scala: 1.15 });
        vr.rect.style.setProperty("stroke", C("linea"));
      }
      if (!(await R.anima(V.banner, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
      V.banner.setAttribute("opacity", "1");
      if (e.repo === "silenzio") { { if (!(await R.anima(V.falso, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false; } V.falso.setAttribute("opacity", "1"); if (!(await R.scuoti(V.falso))) return false; }
    }
    scriviVerdetti(e);
    ultimo = { classe: e.uscita === 0 ? "ok" : "avviso", testo: e.testo, dettagli: [e.completo, e.guasto.spiega] };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista «limiti»
  function disegnaAsse(cam) {
    V.asse.replaceChildren();
    const a = GEO.asse, fine = fineAsse(cam.durata);
    V.asse.append(s_("line", { x1: a.x0, y1: a.y, x2: a.x1, y2: a.y, stroke: C("tenue"), "stroke-width": 2 }));
    const passo = fine <= 60 ? 20 : 40;
    for (let t = 0; t <= fine; t += passo) {
      const x = xTempo(t, cam.durata);
      V.asse.append(s_("line", { x1: x, y1: a.y, x2: x, y2: a.y + 6, stroke: C("tenue"), "stroke-width": 2 }),
        tx({ x, y: a.y + 24, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, riempi(E.secondi_asse, { n: t })));
    }
    sc.lead.forEach((l, k) => {
      const x = xTempo(cam.chiamate.find((c) => c.lead === k).t, cam.durata);
      V.asse.append(tx({ x, y: a.lead_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, riempi(E.lead_breve, { n: k + 1 })));
    });
  }
  async function animaLimiti() {
    const cam = campagna(sc, s), g = sc.groq;
    disegnaAsse(cam);
    V.punti.replaceChildren(); V.sx.replaceChildren(); V.dx.replaceChildren(); V.note.replaceChildren();
    V.riempi.setAttribute("width", "0");
    V.taccaTetto.style.setProperty("fill", C("errore", "testo"));
    V.finestra.setAttribute("opacity", "0.7");
    const a = GEO.asse;
    let tokenMostrati = 0;
    const e = GEO.esiti_limiti;
    const rigaSx = tx({ x: 16, y: e.y + 52, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, " ");
    const rigaSx2 = tx({ x: 16, y: e.y + 76, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, " ");
    const vere = tx({ x: 316, y: e.y + 56, "font-size": PX.numero, "font-weight": 800, fill: C("ok", "testo") }, "0");
    const vereT = tx({ x: 372, y: e.y + 52, "font-size": PX.testo, fill: C("tenue") }, E.risposte_vere);
    const vuote = tx({ x: 316, y: e.y + 96, "font-size": PX.numero, "font-weight": 800, fill: C("errore", "testo") }, "0");
    const vuoteT = tx({ x: 372, y: e.y + 92, "font-size": PX.testo, fill: C("tenue") }, E.risposte_vuote);
    V.sx.append(rigaSx, rigaSx2);
    V.dx.append(vere, vereT, vuote, vuoteT);
    let nVere = 0, nVuote = 0, fermo = false;
    for (const ch of cam.chiamate) {
      const x = xTempo(ch.t, cam.durata);
      const x0 = xTempo(Math.max(0, ch.t - sc.campagna.finestra_s), cam.durata);
      V.finestra.setAttribute("x", String(x0));
      V.finestra.setAttribute("width", String(Math.max(6, x - x0 + 6)));
      const y = a.punto_y0 - ch.j * a.punto_passo;
      const p = s_("circle", { cx: x, cy: y, r: 5.5, fill: C("azione") });
      V.punti.append(p);
      if (!(await R.anima(p, [{ transform: "translate(0px, -24px)", opacity: 0 }, { transform: "translate(0px, 0px)", opacity: 1 }], { durata: D.breve * 1.4, curva: kit.CURVE.rimbalzo }))) return false;
      p.style.setProperty("fill", C(ch.ok ? "ok" : "errore"));
      if (ch.ok) { nVere += 1; vere.textContent = String(nVere); }
      else { nVuote += 1; vuote.textContent = String(nVuote); }
      const verso = ch.finestra;
      const ok = await R.contatore(V.contaToken, tokenMostrati, verso, { durata: D.breve, formatta: (n) => riempi(E.conta_token, { n, max: g.token_al_minuto }) });
      if (!ok) return false;
      tokenMostrati = verso;
      V.riempi.setAttribute("width", String(Math.max(0, V.xToken(verso) - GEO.barra.x)));
      if (!ch.ok && !fermo) {
        fermo = true;
        V.taccaTetto.style.setProperty("fill", C("errore"));
        if (!(await R.pulsa(V.taccaTetto, { scala: 1.4 }))) return false;
        R.nota(V.note, { x: V.xToken(g.token_al_minuto) - 8, y: GEO.barra.y + GEO.barra.h + 22, testo: riempi(T.nota_429, { attesa: cam.attesa }), ruolo: "errore", ancora: "end", grassetto: true, max: LIM.nota.max, maxRighe: 2 });
        rigaSx.textContent = riempi(T.sx_fermo, { n: ch.i });
        rigaSx.style.setProperty("fill", C("ok", "testo"));
        rigaSx2.textContent = riempi(T.nota_429, { attesa: cam.attesa });
      }
    }
    if (!fermo) rigaSx.textContent = riempi(T.sx_tutte, { n: cam.chiamate.length });
    ultimo = cam.primo === null
      ? { classe: "ok", testo: riempi(T.esito_limiti_ok, { totali: cam.chiamate.length, max: cam.maxFinestra }), dettagli: [] }
      : { classe: "avviso", testo: plurale(T, "esito_limiti", cam.vuote, { n: cam.primo, totali: cam.chiamate.length, attesa: cam.attesa, vuote: cam.vuote }), dettagli: [riempi(T.err_limite, { attesa: cam.attesa })] };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista «decidi»
  function mostraFrammento(i, opz = {}) {
    const c = sc.casi[i];
    V.etichetta.textContent = riempi(T.caso_corrente, { n: i + 1, totale: sc.casi.length });
    V.codice.replaceChildren(tx({ class: "ka-mono", x: GEO.carta.x + 12, y: GEO.carta.y + 34, "font-size": PX.testo, fill: C("linea", "chiaro") }, c.codice.slice(0, LIM.codice.righe)));
    V.timbro.replaceChildren();
    if (opz.timbro) {
      const r = trova(sc.risposte_gioco, c.giusta, "risposta");
      const w = Math.ceil(kit.larghezzaStimata(r.nome, PX.grande, { grassetto: true }) + 28);
      const x = VB.w / 2 - w / 2;
      const g = s_("g", {}, s_("rect", { x, y: GEO.timbro.y, width: w, height: GEO.timbro.h, rx: 10, fill: C(r.ruolo, "chiaro"), stroke: C(r.ruolo, "testo"), "stroke-width": 3 }),
        tx({ x: VB.w / 2, y: GEO.timbro.y + 29, "text-anchor": "middle", "font-size": PX.grande, "font-weight": 800, fill: C(r.ruolo, "testo") }, r.nome));
      V.timbro.append(g);
      return g;
    }
    return null;
  }
  function disegnaProgressi(n, esiti) {
    V.progressi.replaceChildren();
    sc.casi.forEach((c, i) => {
      const x = VB.w / 2 + (i - (sc.casi.length - 1) / 2) * 34;
      const r = i < n && esiti ? (esiti[i] === "giusto" ? "ok" : "errore") : "neutro";
      V.progressi.append(s_("circle", { cx: x, cy: GEO.progressi_y, r: 10, fill: C(r, i < n ? "tinta" : "chiaro"), stroke: C(r), "stroke-width": 2 }));
    });
  }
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
    const v = verifica(sc, s);
    const g = mostraFrammento(i, { timbro: true });
    if (!(await R.anima(g, [{ opacity: 0, transform: "translate(0px, -30px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
    disegnaProgressi(i + 1, v.righe.map((r) => r.esito));
    rivelati = i + 1;
    casoCorrente = i;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ disegno fermo, finestra 4, comandi
  function disegnaFermo() {
    montaVista();
    if (s.vista === "chiave") {
      const d = trova(sc.dove, s.dove, "posto");
      postoMostrato = sc.dove.indexOf(d);
      R.posiziona(V.chiave, puntoChiave(postoMostrato));
      scriviBandaChiave(d, false);
    } else if (s.vista === "guasti") {
      scriviTerminale(sc.comando.map((t) => ({ testo: t, ruolo: "linea" })));
    } else if (s.vista === "limiti") {
      const cam = campagna(sc, s);
      disegnaAsse(cam);
      V.contaToken.textContent = riempi(E.conta_token, { n: 0, max: sc.groq.token_al_minuto });
    } else {
      mostraFrammento(0);
      disegnaProgressi(0, null);
    }
    aggiornaComandi();
    disegnaDestra();
  }
  function scheda(classe, titolo, ...figli) { return h("div", { class: `sc-scheda ${classe}` }, titolo ? h("h4", {}, titolo) : null, ...figli); }
  /** Legenda della scena: ogni figura ha la sua riga (segno: che cosa vuol dire). Senza la voce della vista si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda[s.vista];
    if (!Array.isArray(righe)) throw new Error(`legenda mancante per la vista «${s.vista}»`);
    return righe.length ? [scheda("sc-legenda", E.titolo_legenda, ...righe.map((r) => h("div", { class: "sc-voce" }, h("b", {}, `${r.segno}: `), r.significa)))] : [];
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_esiti)];
    if (s.vista === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        const rivelateTutte = rivelati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${!rivelateTutte ? "neutro" : v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, rivelateTutte ? v.sintesi : riempi(T.rivelate, { n: rivelati, totale: v.totali }))));
        figli.push(h("div", { class: "sc-elenco" }, ...v.righe.slice(0, rivelati).map((r, i) => h("div", { class: `${r.esito}${i === casoCorrente ? " corrente" : ""}` }, r.testo))));
      } else figli.push(h("p", { class: "sc-dettaglio" }, E.consegna_decidi));
    } else {
      figli.push(h("div", { class: `esito-scheda ${ultimo ? ultimo.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E[`titolo_${s.vista}`])));
      if (ultimo) for (const d of ultimo.dettagli) figli.push(h("p", { class: "sc-dettaglio" }, d));
      if (s.vista === "limiti" || s.guasto === "limite") {
        const g = sc.groq;
        figli.push(scheda("", E.titolo_limiti_groq, h("div", {}, riempi(T.limiti, { modello: g.modello, rpm: g.richieste_al_minuto, tpm: g.token_al_minuto, rpd: g.richieste_al_giorno, data: g.verificato_il }))));
      }
    }
    figli.push(...schedaLegenda());
    figli.push(scheda("sc-esercizio", E.titolo_esercizio, h("b", {}, riempi(T.esercizio, { n: sc.esercizio.numero, titolo: sc.esercizio.titolo })), h("div", {}, sc.esercizio.cosa)), h("div", { class: "sc-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    segDove.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.dove)));
    selGuasto.value = s.guasto;
    selPausa.value = String(s.pausa);
    selToken.value = String(s.token_chiamata);
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || rivelati === 0 ? E.controlla : rivelati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
    for (const id of GRUPPI) gruppi[id].classList.toggle("nascosto", !s.comandi.includes(id));
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  async function anima() {
    R.annulla();
    if (s.vista === "chiave") {
      // la chiave parte dal posto mostrato e viaggia verso quello scelto: si ridisegna solo la scena, non la posizione
      const mostrato = postoMostrato;
      disegnaFermo();
      if (mostrato !== null) { postoMostrato = mostrato; R.posiziona(V.chiave, puntoChiave(mostrato)); }
      return animaChiave();
    }
    disegnaFermo();
    if (s.vista === "guasti") return animaGuasti();
    if (s.vista === "limiti") return animaLimiti();
    return false;
  }
  function cambia(diff) {
    Object.assign(s, diff);
    s.verificato = false;
    rivelati = 0;
    ultimo = null;
    return anima();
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
    trova(sc.dove, nuovo.dove, "posto");
    trova(sc.guasti, nuovo.guasto, "guasto");
    if (!sc.scelte_pausa.includes(nuovo.pausa)) throw new Error(`stato_animazione: pausa non prevista «${nuovo.pausa}»`);
    if (!sc.scelte_token.includes(nuovo.token_chiamata)) throw new Error(`stato_animazione: token non previsti «${nuovo.token_chiamata}»`);
    if (typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: verificato non booleano");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((g) => !GRUPPI.includes(g))) throw new Error(`stato_animazione: comandi non validi ${JSON.stringify(nuovo.comandi)}`);
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    for (const [id, r] of Object.entries(nuovo.scelte)) { trova(sc.casi, id, "caso"); trova(sc.risposte_gioco, r, "risposta"); }
    R.annulla();
    Object.assign(s, nuovo);
    rivelati = s.verificato ? sc.casi.length : 0;
    ultimo = null;
    casoCorrente = -1;
    postoMostrato = null;
    disegnaFermo();
    if (s.avvio === "anima") anima();
  }

  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));
  applica({});
  return { applica, distruggi() { R.annulla(); }, _prova: { rivelati: () => rivelati, stato: s, regia: R, anima, controlla } };
}
