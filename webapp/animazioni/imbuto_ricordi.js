// Lezione interattiva P5.3 "L'imbuto dei ricordi" (memoria a lungo termine), con il kit delle animazioni (contesto.kit,
// carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Una sola composizione: a sinistra le frasi della chiamata con Anna
// Riva, al centro l'imbuto dell'estrazione, a destra l'archivio dei ricordi, sotto il contesto dell'agente e la sua
// frase. A «Avvia» ogni frase parte come un gettone e cade nell'imbuto: se parla di un argomento scelto esce dal fondo
// e diventa una card nell'archivio, altrimenti rimbalza e sparisce; il contatore delle chiamate al modello conta.
// Nella 2ª chiamata i ricordi della 1ª volano nel contesto e cambiano il saluto; il fatto nuovo «ora il telefono» si
// confronta con la card vecchia, che diventa «superata» (consolidamento) oppure resta e crea un conflitto. Nel
// recupero le barre dei punteggi crescono, le card si mettono in classifica e le prime tre volano nel contesto.
// «Decidi tu»: ogni ricordo vola nel cassetto scelto (dichiarativa / procedurale) e riceve il suo segno.
// Testi e numeri (illustrativi) dallo scenario; colori dal kit.

const COMPONENTE = "imbuto_ricordi";
const VISTE = ["sessione", "recupero", "cassetti"];
const MANOPOLE = ["rilevanza", "recency", "importanza"];
const CASSETTI = ["dichiarativa", "procedurale"];
const COMANDI = ["avvia", "argomenti", "trigger", "memoria", "consolidamento", "manopole", "cassetti"];
const PX = { testo: 14, numero: 22 };
const ICONA_AGENTE = '<rect x="-7" y="-5" width="14" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="-2.5" cy="0" r="1.6" fill="currentColor"/><circle cx="2.5" cy="0" r="1.6" fill="currentColor"/><path d="M0,-5 v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
const SEGNO = { ok: "M-5,0 L-1.5,3.5 L5,-3.5", no: "M-4,-4 L4,4 M4,-4 L-4,4" };

export const VIEWBOX = { w: 600, h: 420 };
export const GEO = {
  titoli_y: 22, contatore_y: 42,
  frasi: { x: 8, w: 224, y0: 34, dy: 30, h: 26 },
  imbuto: { cx: 298, y0: 60, y1: 170, larg0: 100, larg1: 20 },
  contesto: { x: 8, y: 222, w: 344, h: 130, chip_x: 16, chip_y0: 252, chip_dy: 32, chip_h: 26 },
  cassetti: { x: 8, y: 34, w: 344, h: 318, gap: 8, testa: 52, voce_h: 40, voce_dy: 44 },
  archivio: { x: 366, w: 222, y0: 34, dy: 44, h: 40, x_testo: 378, x_segno: 574 },
  bolla: { x: 46, y: 362, w: 546, h: 50 },
  agente: { cx: 24, cy: 387, r: 14 },
};

const STILE = `
.lz-${COMPONENTE} .ir-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
.lz-${COMPONENTE} .ir-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .ir-riga { font-size: 14px; margin: 8px 0; }
.lz-${COMPONENTE} .ir-voce { display: grid; gap: 4px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .ir-casi { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .ir-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .ir-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .ir-caso.sbagliato, .lz-${COMPONENTE} .ir-caso.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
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
  const k = n === 1 && T[`${chiave}_1`] !== undefined ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
/** Ricordi estratti dalle frasi di una chiamata: solo quelli sugli argomenti scelti. */
export function estrai(frasi, argomenti, data) {
  return frasi.filter((f) => f.ricordo && argomenti.includes(f.argomento)).map((f) => ({
    id: f.id, testo: f.ricordo, carta: f.carta, argomento: f.argomento, fonte: f.fonte, data, canale: f.canale || null,
    somiglianza: f.somiglianza || 0, sostituisce: f.sostituisce || null, stato: "attiva", superata_il: null, operazione: "CREATE",
  }));
}
/** L'archivio dei ricordi dopo la chiamata 1 (e, se scelta, la 2): dati del CRM + ricordi estratti, consolidati o no. */
export function archivio(sc, s) {
  const carte = sc.crm.map((c) => ({ ...c, data: sc.date.crm, stato: "attiva", superata_il: null, operazione: "CRM", canale: null, somiglianza: 0, sostituisce: null }));
  carte.push(...estrai(sc.frasi1, s.argomenti, sc.date.s1));
  if (s.sessione === 2) {
    for (const nuova of estrai(sc.frasi2, s.argomenti, sc.date.s2)) {
      const vecchia = nuova.sostituisce && carte.find((c) => c.id === nuova.sostituisce);
      if (vecchia && s.consolidamento) { vecchia.stato = "superata"; vecchia.superata_il = sc.date.s2; nuova.operazione = "UPDATE"; }
      if (vecchia && !s.consolidamento) { vecchia.conflitto = true; nuova.conflitto = true; }
      carte.push(nuova);
    }
  }
  return carte;
}
/** Il saluto all'inizio della chiamata 2: usa i ricordi della chiamata 1 solo se l'agente ha la memoria. */
export function saluto(sc, s) {
  if (!s.memoria) return { testo: sc.testi.saluto_senza, parti: [], ricordi: [] };
  const prima = archivio(sc, { ...s, sessione: 1 }).filter((c) => c.operazione !== "CRM");
  const usati = sc.argomenti.map((a) => a.id).filter((a) => prima.some((c) => c.argomento === a) && sc.saluto_parti[a]);
  return { testo: [sc.testi.saluto_con, ...usati.map((a) => sc.saluto_parti[a])].join(" "), parti: [sc.testi.saluto_con, ...usati.map((a) => sc.saluto_parti[a])], ricordi: prima.map((c) => c.id) };
}
/** Dopo la chiamata 2: quale canale usa l'agente per il seguito? Conta i ricordi «contatto» ancora attivi. */
export function prossimaAzione(sc, s) {
  const T = sc.testi;
  if (!s.memoria) return { testo: T.azione_senza, bolla: T.b_senza, esito: "neutro", conflitto: false, usati: [] };
  const attive = archivio(sc, { ...s, sessione: 2 }).filter((c) => c.argomento === "contatto" && c.stato === "attiva" && c.canale);
  if (!attive.length) return { testo: T.azione_chiede, bolla: T.b_senza, esito: "neutro", conflitto: false, usati: [] };
  // il recupero prende il ricordo piu' simile alla richiesta: senza consolidamento vince la card vecchia
  const scelta = attive.reduce((a, b) => (b.somiglianza > a.somiglianza ? b : a));
  const giusta = scelta.canale === sc.canale_giusto;
  const conflitto = attive.length > 1;
  const canale = sc.canali[scelta.canale];
  const testo = riempi(conflitto ? T.azione_conflitto : giusta ? T.azione_giusta : T.azione_sbagliata, { canale, n: attive.length });
  return { testo, bolla: riempi(T.b_seguito, { canale }), esito: giusta ? "ok" : "errore", conflitto, canale: scelta.canale, usati: attive.map((c) => c.id), scelta: scelta.id };
}
/** Quando estrarre i ricordi: piu' spesso = piu' freschi ma piu' chiamate al modello (valori illustrativi). */
export function costi(sc, trigger) {
  const t = sc.trigger.find((x) => x.id === trigger);
  if (!t) throw new Error(`trigger sconosciuto «${trigger}»`);
  return { ...t };
}
/** Recupero per il rinnovo: punteggio = somma pesata di rilevanza, recency e importanza; entrano i primi N. */
export function recupera(sc, s) {
  const m = s.manopole;
  const R = sc.recupero;
  const righe = R.ricordi.map((r) => {
    const recency = Math.max(0, 1 - r.eta_giorni / R.orizzonte_giorni);
    const punteggio = m.rilevanza * r.rilevanza + m.recency * recency + m.importanza * r.importanza;
    return { ...r, recency, punteggio: Math.round(punteggio * 100) / 100 };
  });
  const attivo = m.rilevanza + m.recency + m.importanza > 0;
  const ordinati = attivo ? [...righe].sort((a, b) => b.punteggio - a.punteggio || a.id.localeCompare(b.id)) : [];
  const scelti = ordinati.slice(0, R.quanti).map((r) => r.id);
  const vecchi = righe.filter((r) => scelti.includes(r.id) && r.vecchio).length;
  const risposta = attivo ? [sc.testi.rinnovo_inizio, ...ordinati.slice(0, R.quanti).map((r) => r.uso)].join(" ") : sc.testi.rinnovo_vuoto;
  const bolla = attivo ? `${sc.testi.rinnovo_inizio} ${ordinati[0].uso}` : sc.testi.b_rinnovo_vuoto;
  const classifica = attivo ? ordinati.map((r) => r.id) : righe.map((r) => r.id);
  return { righe, scelti, vecchi, risposta, bolla, attivo, classifica, massimo: Math.max(1e-9, ...righe.map((r) => r.punteggio)) };
}
/** Riscontro del gioco dei cassetti (dichiarativa = sapere cosa, procedurale = sapere come). */
export function verificaCassetti(sc, s) {
  const T = sc.testi;
  const righe = sc.cassetti.map((c) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.giusto ? "giusto" : "sbagliato";
    return { id: c.id, esito, scelta, testo: riempi(T[`cas_${esito}`], { ricordo: c.breve, cassetto: sc.nomi_cassetti[c.giusto], spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.cas_tutto : riempi(T.cas_punteggio, { giuste, totali: righe.length }) };
}
/** La frase dell'agente in scena: al massimo 2 righe, aggiungendo le parti finche' ci stanno. */
export function frasePerBolla(parti, misura, max) {
  let testo = parti[0];
  for (const p of parti.slice(1)) {
    const prova = `${testo} ${p}`;
    if (misura(prova) > max) break;
    testo = prova;
  }
  return testo;
}
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo prima di «Avvia»: nessuna card nuova, contesto vuoto, contatore a zero. */
export function quadroIniziale(sc, s) {
  const prima = s.vista === "sessione" ? archivio(sc, { ...s, sessione: 1 }).filter((c) => s.sessione === 2 || c.operazione === "CRM") : [];
  return { carte: prima.map((c) => c.id), contesto: [], chiamate: 0 };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
export const yFrase = (i) => G.frasi.y0 + i * G.frasi.dy;
export const yCarta = (i) => G.archivio.y0 + i * G.archivio.dy;
export function puntiImbuto() {
  const I = G.imbuto;
  return [[I.cx - I.larg0 / 2, I.y0], [I.cx + I.larg0 / 2, I.y0], [I.cx + I.larg1 / 2, I.y1], [I.cx - I.larg1 / 2, I.y1]];
}
export function riquadroCassetto(k) {
  const Q = G.cassetti;
  const w = (Q.w - Q.gap) / 2;
  return { x: Q.x + k * (w + Q.gap), y: Q.y, w, h: Q.h };
}
export function limiti() {
  return {
    frase: { max: G.frasi.w - 30, px: PX.testo },
    carta: { max: G.archivio.x_segno - 12 - G.archivio.x_testo, px: PX.testo },
    chip: { max: G.contesto.w - 32, px: PX.testo },
    voce: { max: riquadroCassetto(0).w - 20, righe: 2, px: PX.testo },
    testa: { max: riquadroCassetto(0).w - 16, righe: 2, px: PX.testo },
    bolla: { max: G.bolla.w - 24, righe: 2, px: PX.testo },
    nota: { max: G.archivio.w - 12, righe: 2, px: PX.testo },
    titolo: { max: G.frasi.w, px: PX.testo },
  };
}
/** Etichette fisse (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc) {
  const E = sc.etichette;
  return [
    { id: "titolo_sinistra", x: G.frasi.x + 4, y: G.titoli_y, anchor: "start", testo: E.titolo_s1, px: PX.testo, grassetto: true },
    { id: "imbuto", x: G.imbuto.cx, y: G.titoli_y, anchor: "middle", testo: E.imbuto, px: PX.testo, grassetto: true },
    { id: "archivio", x: G.archivio.x, y: G.titoli_y, anchor: "start", testo: E.archivio, px: PX.testo, grassetto: true },
    { id: "contesto", x: G.contesto.x + 10, y: G.contesto.y + 20, anchor: "start", testo: E.contesto, px: PX.testo, grassetto: true },
  ];
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
export function segmentiFrase(i) {
  const a = { x: G.frasi.x + G.frasi.w - 8, y: yFrase(i) + G.frasi.h / 2 };
  const z = { x: G.imbuto.cx, y: G.imbuto.y0 + 6 };
  return [{ cubica: [a, { x: a.x + 30, y: a.y }, { x: z.x, y: z.y - 30 }, z] }];
}
export const segmentiCaduta = () => [{ linea: [{ x: G.imbuto.cx, y: G.imbuto.y0 + 6 }, { x: G.imbuto.cx, y: G.imbuto.y1 }] }];
export function segmentiArchivio(j) {
  const a = { x: G.imbuto.cx, y: G.imbuto.y1 };
  const z = { x: G.archivio.x + 10, y: yCarta(j) + G.archivio.h / 2 };
  return [{ cubica: [a, { x: a.x, y: a.y + 30 }, { x: z.x - 40, y: z.y }, z] }];
}
export function segmentiContesto(j, k) {
  const a = { x: G.archivio.x + 4, y: yCarta(j) + G.archivio.h / 2 };
  const z = { x: G.contesto.chip_x + 30, y: G.contesto.chip_y0 + k * G.contesto.chip_dy + G.contesto.chip_h / 2 };
  return [{ cubica: [a, { x: a.x - 60, y: a.y }, { x: z.x + 120, y: z.y }, z] }];
}
export function segmentiCassetto(j, cassetto, k) {
  const r = riquadroCassetto(CASSETTI.indexOf(cassetto));
  const a = { x: G.archivio.x + 4, y: yCarta(j) + G.archivio.h / 2 };
  const z = { x: r.x + r.w / 2, y: r.y + G.cassetti.testa + k * G.cassetti.voce_dy + G.cassetti.voce_h / 2 };
  return [{ cubica: [a, { x: a.x - 40, y: a.y }, { x: z.x + 60, y: z.y }, z] }];
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  const TM = sc.tempi;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const ruoloArg = (a) => (a ? sc.argomenti.find((x) => x.id === a).ruolo : "neutro");
  const LI = limiti();

  const s = { vista: "sessione", sessione: 1, argomenti: ["contatto", "budget", "decisore"], memoria: true, consolidamento: true, trigger: "fine", manopole: { rilevanza: 1, recency: 0, importanza: 0 }, scelte: {}, verificato: false, comandi: ["avvia"] };
  let fase = "attesa";
  let mostrati = Infinity; // righe del riscontro dei cassetti gia' rivelate

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario ir-avvia", onclick: () => avvia() }, E.avvia);
  const inArg = {};
  zona.argomenti = h("div", {}, h("h4", {}, E.argomenti), ...sc.argomenti.map((a) => {
    const input = h("input", { type: "checkbox", "aria-label": a.nome, onchange: (e) => cambia({ argomenti: e.target.checked ? [...s.argomenti, a.id] : s.argomenti.filter((x) => x !== a.id) }) });
    inArg[a.id] = input;
    return h("label", { class: "interruttore" }, h("span", {}, a.nome), input);
  }));
  const bottTrg = sc.trigger.map((t) => h("button", { type: "button", "data-v": t.id, "aria-pressed": "false", onclick: () => cambia({ trigger: t.id }) }, t.nome));
  zona.trigger = h("div", {}, h("h4", {}, E.trigger), h("div", { class: "segmentato verticale", role: "group", "aria-label": E.trigger }, ...bottTrg));
  const inMem = h("input", { type: "checkbox", "aria-label": E.memoria, onchange: (e) => cambia({ memoria: e.target.checked }) });
  zona.memoria = h("label", { class: "interruttore" }, h("span", {}, E.memoria), inMem);
  const inCons = h("input", { type: "checkbox", "aria-label": E.consolidamento, onchange: (e) => cambia({ consolidamento: e.target.checked }) });
  zona.consolidamento = h("label", { class: "interruttore" }, h("span", {}, E.consolidamento), inCons);
  const bottMan = {};
  zona.manopole = h("div", {}, ...MANOPOLE.map((m) => {
    bottMan[m] = [0, 1, 2].map((p) => h("button", { type: "button", "aria-pressed": "false", onclick: () => cambia({ manopole: { ...s.manopole, [m]: p } }) }, E[`peso_${p}`]));
    return h("div", {}, h("h4", {}, E[`man_${m}`]), h("div", { class: "segmentato", role: "group", "aria-label": E[`man_${m}`] }, ...bottMan[m]));
  }));
  const sel = {};
  zona.cassetti = h("div", {}, ...sc.cassetti.map((c) => {
    const m = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { ricordo: c.breve }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...CASSETTI.map((k) => h("option", { value: k }, sc.nomi_cassetti[k])));
    sel[c.id] = m;
    return h("label", { class: "ir-voce" }, h("span", {}, c.breve), m);
  }), h("button", { class: "btn btn-primario ir-avvia", onclick: () => controlla() }, E.controlla));
  comandi.append(h("h3", {}, E.titolo_comandi), ...COMANDI.map((k) => zona[k]));

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  (function costruisci() {
    const et = geometriaEtichette(sc);
    const fisso = (id, colore) => { const e = et.find((x) => x.id === id); return tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": 800, fill: colore }, e.testo); };
    V.titolo = fisso("titolo_sinistra", C("tenue"));
    V.titoloImbuto = fisso("imbuto", C("tenue"));
    V.chiamate = tx({ x: G.imbuto.cx, y: G.contatore_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("ragiona", "testo") }, " ");
    V.frasi = s_("g", {});
    V.imbuto = s_("g", {}, s_("polygon", { points: puntiImbuto().map((p) => p.join(",")).join(" "), fill: C("ragiona", "chiaro"), stroke: C("ragiona"), "stroke-width": 2 }));
    V.attesa = s_("g", {});
    const K = G.contesto;
    V.contesto = s_("g", {}, s_("rect", { x: K.x, y: K.y, width: K.w, height: K.h, rx: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 1.5 }), fisso("contesto", C("agente", "testo")));
    V.chip = s_("g", {});
    V.cassetti = s_("g", {});
    V.archivio = s_("g", {});
    cam.append(V.titolo, V.titoloImbuto, fisso("archivio", C("tenue")), V.chiamate, V.frasi, V.imbuto, V.attesa, V.contesto, V.chip, V.cassetti, V.archivio);
    const Ag = G.agente;
    const ia = s_("g", { transform: `translate(${Ag.cx},${Ag.cy + 1})`, color: C("carta") });
    ia.innerHTML = ICONA_AGENTE;
    const B = G.bolla;
    V.bollaFondo = s_("rect", { x: B.x, y: B.y, width: B.w, height: B.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    V.bollaTesto = s_("g", {});
    V.volanti = s_("g", {});
    V.note = s_("g", {});
    V.agente = s_("g", {}, s_("circle", { cx: Ag.cx, cy: Ag.cy, r: Ag.r, fill: C("agente", "testo") }), ia, V.bollaFondo, V.bollaTesto);
    cam.append(V.agente, V.volanti, V.note);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  const frasiDi = () => (s.sessione === 2 ? sc.frasi2 : sc.frasi1);
  const fonteTesto = (f) => (f === "crm" ? E.fonte_crm : E.fonte_dedotto);
  function scriviBolla(testo, ruolo) {
    V.bollaTesto.replaceChildren();
    V.bollaFondo.setAttribute("stroke", ruolo ? C(ruolo) : C("linea"));
    if (!testo) return;
    const righe = kit.aCapoPx(testo, PX.testo, LI.bolla.max);
    V.bollaTesto.append(tx({ x: G.bolla.x + 12, y: G.bolla.y + (righe.length === 1 ? 30 : 21), "font-size": PX.testo, "font-weight": 600, fill: C(ruolo || "tenue", "testo") }, righe.slice(0, 2)));
  }
  const misura = (t) => kit.aCapoPx(t, PX.testo, LI.bolla.max).length > 2 ? Infinity : 0;
  function disegnaFrasi() {
    V.frasi.replaceChildren();
    frasiDi().forEach((f, i) => {
      const y = yFrase(i);
      const scelta = f.ricordo && s.argomenti.includes(f.argomento);
      const ruolo = scelta ? ruoloArg(f.argomento) : "neutro";
      const g = s_("g", { "data-frase": f.id });
      g.append(s_("rect", { x: G.frasi.x, y, width: G.frasi.w, height: G.frasi.h, rx: 13, fill: scelta ? C(ruolo, "chiaro") : C("carta"), stroke: scelta ? C(ruolo) : C("linea"), "stroke-width": 1.5 }));
      g.append(s_("circle", { cx: G.frasi.x + 14, cy: y + G.frasi.h / 2, r: 5, fill: C(f.chi === "agente" ? "agente" : "dato") }));
      g.append(tx({ x: G.frasi.x + 26, y: y + 18, "font-size": PX.testo, "font-weight": scelta ? 700 : 500, fill: scelta ? C(ruolo, "testo") : C("tenue") }, f.breve));
      V.frasi.append(g);
    });
  }
  /** Una card dell'archivio: striscia del colore dell'argomento, testo, riga di servizio (fonte, data, stato). */
  function carta(j, o) {
    const y = yCarta(j);
    const A = G.archivio;
    const g = s_("g", { "data-carta": o.id });
    const fondo = s_("rect", { x: A.x, y, width: A.w, height: A.h, rx: 8, fill: o.superata ? C("fondo") : C("carta"), stroke: C(o.bordo || "linea"), "stroke-width": o.bordo ? 2 : 1.5, "stroke-dasharray": o.superata ? "5 3" : "none" });
    g.append(fondo, s_("rect", { x: A.x, y, width: 6, height: A.h, rx: 3, fill: C(o.ruolo) }));
    const t1 = tx({ x: A.x_testo, y: y + 16, "font-size": PX.testo, "font-weight": 700, fill: o.superata ? C("tenue") : C("inchiostro") }, o.testo);
    g.append(t1);
    if (o.superata) g.append(s_("line", { x1: A.x_testo, x2: A.x_testo + kit.larghezzaStimata(o.testo, PX.testo, { grassetto: true }), y1: y + 11, y2: y + 11, stroke: C("tenue"), "stroke-width": 1.5 }));
    g.append(tx({ x: A.x_testo, y: y + 32, "font-size": PX.testo, fill: C(o.ruoloMeta || "tenue", "testo") }, o.meta));
    if (o.barra !== undefined) {
      const b = s_("rect", { x: A.x + 10, y: y + A.h - 4, width: A.w - 20, height: 3, rx: 1.5, fill: C("ragiona") });
      b.style.setProperty("transform-box", "fill-box"); b.style.setProperty("transform-origin", "0% 50%"); b.style.setProperty("transform", `scaleX(${o.barra})`);
      g.append(b);
      g.barra = b;
    }
    g.fondo = fondo;
    V.archivio.append(g);
    return g;
  }
  function opzioniCarta(c) {
    const superata = c.stato === "superata";
    return {
      id: c.id, testo: c.carta, ruolo: ruoloArg(c.argomento), superata, bordo: c.conflitto ? "avviso" : null,
      meta: superata ? riempi(E.superata, { data: c.superata_il }) : c.operazione === "CRM" ? c.data : riempi(T.meta_carta, { fonte: fonteTesto(c.fonte), data: c.data }),
      ruoloMeta: superata || c.conflitto ? "avviso" : "tenue",
    };
  }
  function disegnaArchivioSessione(carte) {
    V.archivio.replaceChildren();
    carte.forEach((c, j) => carta(j, opzioniCarta(c)));
  }
  function disegnaArchivioRecupero(r, mostraPunti) {
    V.archivio.replaceChildren();
    const ordine = mostraPunti ? r.classifica : r.righe.map((x) => x.id);
    ordine.forEach((id, j) => {
      const x = r.righe.find((y) => y.id === id);
      const scelto = mostraPunti && r.scelti.includes(id);
      carta(j, { id, testo: x.carta, ruolo: x.vecchio ? "avviso" : "ragiona", bordo: scelto ? (x.vecchio ? "errore" : "ok") : null, barra: mostraPunti ? x.punteggio / r.massimo : 0,
        meta: riempi(T.meta_recupero, { eta: x.eta_testo, p: mostraPunti ? String(x.punteggio).replace(".", T.sep_decimale) : "—" }), ruoloMeta: "tenue" });
    });
  }
  function disegnaArchivioCassetti(v) {
    V.archivio.replaceChildren();
    sc.cassetti.forEach((c, j) => {
      const riga = v && j < mostrati ? v.righe[j] : null;
      const g = carta(j, { id: c.id, testo: c.breve, ruolo: "ragiona", bordo: riga ? (riga.esito === "giusto" ? "ok" : "errore") : null, meta: s.scelte[c.id] ? sc.nomi_cassetti[s.scelte[c.id]] : E.scegli, ruoloMeta: riga ? (riga.esito === "giusto" ? "ok" : "errore") : "tenue" });
      if (riga) {
        const r = riga.esito === "giusto" ? "ok" : "errore";
        g.append(s_("g", { transform: `translate(${G.archivio.x_segno},${yCarta(j) + G.archivio.h / 2})` }, s_("circle", { r: 9, fill: C(r, "testo") }), s_("path", { d: SEGNO[r === "ok" ? "ok" : "no"], stroke: C("carta"), "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" })));
      }
    });
  }
  function disegnaChip(ids, testoDi, ruoloDi) {
    V.chip.replaceChildren();
    ids.forEach((id, k) => {
      const K = G.contesto;
      const y = K.chip_y0 + k * K.chip_dy;
      const t = testoDi(id);
      const w = kit.larghezzaStimata(t, PX.testo, { grassetto: true }) + 20;
      V.chip.append(s_("g", { "data-chip": id }, s_("rect", { x: K.chip_x, y, width: w, height: K.chip_h, rx: 13, fill: C(ruoloDi(id), "chiaro"), stroke: C(ruoloDi(id)), "stroke-width": 1.5 }), tx({ x: K.chip_x + 10, y: y + 18, "font-size": PX.testo, "font-weight": 700, fill: C(ruoloDi(id), "testo") }, t)));
    });
  }
  function disegnaCassetti(v) {
    V.cassetti.replaceChildren();
    CASSETTI.forEach((k, i) => {
      const r = riquadroCassetto(i);
      const g = s_("g", {});
      g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C(`identita_${i + 1}`, "chiaro"), stroke: C(`identita_${i + 1}`), "stroke-width": 2 }));
      g.append(tx({ x: r.x + 10, y: r.y + 20, "font-size": PX.testo, "font-weight": 800, fill: C(`identita_${i + 1}`, "testo") }, kit.aCapoPx(sc.nomi_cassetti[k], PX.testo, LI.testa.max, { grassetto: true }).slice(0, 2)));
      const dentro = v ? sc.cassetti.filter((c, j) => j < mostrati && s.scelte[c.id] === k) : [];
      dentro.forEach((c, n) => g.append(voceCassetto(r, n, c, v.righe.find((x) => x.id === c.id).esito === "giusto" ? "ok" : "errore")));
      V.cassetti.append(g);
    });
  }
  function voceCassetto(r, n, c, ruolo) {
    const y = r.y + G.cassetti.testa + n * G.cassetti.voce_dy;
    return s_("g", { "data-voce": c.id }, s_("rect", { x: r.x + 6, y, width: r.w - 12, height: G.cassetti.voce_h, rx: 8, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2 }),
      tx({ x: r.x + 14, y: y + 16, "font-size": PX.testo, "font-weight": 600, fill: C("inchiostro") }, kit.aCapoPx(c.breve, PX.testo, LI.voce.max).slice(0, 2)));
  }
  function titoloSinistra() {
    V.titolo.textContent = s.vista === "recupero" ? E.titolo_recupero : s.vista === "cassetti" ? E.titolo_cassetti : s.sessione === 2 ? E.titolo_s2 : E.titolo_s1;
  }
  function disegnaRecuperoSinistra() {
    // le tre manopole come pesi visibili: la formula del punteggio diventa una figura
    V.frasi.replaceChildren();
    MANOPOLE.forEach((m, i) => {
      const y = yFrase(i * 2);
      const p = s.manopole[m];
      const g = s_("g", {});
      g.append(s_("rect", { x: G.frasi.x, y, width: G.frasi.w, height: 48, rx: 12, fill: C("carta"), stroke: C(p ? "ragiona" : "linea"), "stroke-width": 1.5 }));
      g.append(tx({ x: G.frasi.x + 12, y: y + 20, "font-size": PX.testo, "font-weight": 800, fill: C(p ? "ragiona" : "neutro", "testo") }, E[`man_${m}`]));
      g.append(tx({ x: G.frasi.x + 12, y: y + 39, "font-size": PX.testo, fill: C("tenue") }, E[`peso_${p}`]));
      for (let k = 0; k < 2; k++) g.append(s_("circle", { cx: G.frasi.x + G.frasi.w - 40 + k * 20, cy: y + 24, r: 7, fill: k < p ? C("ragiona") : C("carta"), stroke: C("ragiona"), "stroke-width": 1.5 }));
      V.frasi.append(g);
    });
  }
  /** Scena ferma, nello stato di partenza della vista (prima di «Avvia»). */
  function disegnaFermo() {
    V.volanti.replaceChildren(); V.note.replaceChildren(); V.attesa.replaceChildren();
    titoloSinistra();
    const cass = s.vista === "cassetti";
    for (const el of [V.imbuto, V.titoloImbuto, V.chiamate]) el.style.setProperty("opacity", s.vista === "sessione" ? "1" : "0");
    V.contesto.style.setProperty("opacity", cass ? "0" : "1");
    V.chip.replaceChildren();
    V.cassetti.replaceChildren();
    V.agente.style.setProperty("opacity", cass ? "0" : "1");
    V.chiamate.textContent = plurale(T, "chiamate_modello", 0);
    scriviBolla(null, null);
    if (s.vista === "sessione") {
      disegnaFrasi();
      disegnaArchivioSessione(archivio(sc, { ...s, sessione: 1 }).filter((c) => (s.sessione === 2 ? s.memoria || c.operazione === "CRM" : c.operazione === "CRM")));
    } else if (s.vista === "recupero") {
      disegnaRecuperoSinistra();
      disegnaArchivioRecupero(recupera(sc, s), false);
    } else {
      V.frasi.replaceChildren();
      const v = s.verificato ? verificaCassetti(sc, s) : null;
      disegnaCassetti(v);
      disegnaArchivioCassetti(v);
    }
  }
  function aggiornaComandi() {
    const vis = new Set(s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    for (const a of sc.argomenti) inArg[a.id].checked = s.argomenti.includes(a.id);
    bottTrg.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.trigger)));
    inMem.checked = s.memoria; inCons.checked = s.consolidamento;
    for (const m of MANOPOLE) bottMan[m].forEach((b, p) => b.setAttribute("aria-pressed", String(p === s.manopole[m])));
    for (const c of sc.cassetti) sel[c.id].value = s.scelte[c.id] || "";
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    const vivo = (cls, testo) => h("div", { class: `esito-scheda ${cls}`, "aria-live": "polite" }, h("div", {}, testo));
    if (s.vista === "cassetti") {
      const v = s.verificato ? verificaCassetti(sc, s) : null;
      const tutto = v && mostrati >= v.totali;
      figli.push(vivo(tutto ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro", tutto ? v.sintesi : T.in_attesa_cassetti));
      if (v) figli.push(h("div", { class: "ir-casi" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `ir-caso ${r.esito}` }, r.testo))));
      figli.push(h("p", { class: "ir-nota" }, T.nota_destra_cassetti));
    } else if (fase !== "fatto") figli.push(vivo("neutro", fase === "corsa" ? T.in_corso : T.in_attesa));
    else if (s.vista === "recupero") {
      const r = recupera(sc, s);
      figli.push(vivo(r.vecchi ? "avviso" : r.attivo ? "ok" : "neutro", r.risposta));
      if (r.vecchi) figli.push(h("p", { class: "ir-riga" }, T.avviso_vecchio));
      figli.push(h("p", { class: "ir-nota" }, T.nota_recupero), h("p", { class: "ir-nota" }, T.nota_formula));
    } else {
      const arch = archivio(sc, s);
      const estratti = arch.filter((c) => c.operazione !== "CRM" && c.stato === "attiva").length;
      if (s.sessione === 1) {
        figli.push(vivo(estratti ? "ok" : "neutro", riempi(T.conta_ricordi, { n: estratti, crm: sc.crm.length })));
        const c = costi(sc, s.trigger);
        figli.push(h("p", { class: "ir-riga" }, `${E.costo}: ${riempi(T.chiamate, { n: c.chiamate })}`), h("p", { class: "ir-riga" }, `${E.freschezza}: ${riempi(T.ritardo, { n: c.ritardo })}`));
        figli.push(h("p", { class: "ir-nota" }, T.nota_costi));
      } else {
        const sal = saluto(sc, s);
        const az = prossimaAzione(sc, s);
        figli.push(h("h4", {}, E.saluto), h("p", { class: "ir-riga" }, sal.testo));
        figli.push(h("h4", {}, E.dopo), vivo(az.esito === "ok" ? "ok" : az.esito === "errore" ? "male" : "neutro", az.testo));
        figli.push(h("p", { class: "ir-nota" }, T.nota_provenienza));
      }
    }
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ animazioni
  const gettone = (ruolo, p) => { const g = s_("circle", { r: 7, fill: C(ruolo), stroke: C("carta"), "stroke-width": 2 }); V.volanti.append(g); R.posiziona(g, p); return g; };
  async function compareCarta(j, opz) {
    const g = carta(j, opz);
    return R.anima(g, [{ opacity: 0, translate: "-14px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: TM.ms_compare, curva: kit.CURVE.rimbalzo });
  }
  /** Le frasi di una chiamata passano nell'imbuto; quelle utili diventano card a partire dalla posizione j0 dell'archivio. */
  async function estrazione(frasi, data, j0, suNuova) {
    const c = costi(sc, s.trigger);
    const estratte = estrai(frasi, s.argomenti, data);
    let j = j0;
    let fatte = 0;
    const inAttesa = [];
    const passa = async (f) => {
      const tr = kit.tracciato(segmentiArchivio(j));
      const gt = inAttesa.find((x) => x.f === f) ? inAttesa.find((x) => x.f === f).g : gettone(ruoloArg(f.argomento), tr.inizio);
      R.posiziona(gt, tr.inizio);
      if (!(await R.viaggia(gt, tr, { durata: TM.ms_carta }))) return false;
      gt.remove();
      const nuova = { ...estratte.find((x) => x.id === f.id) };
      if (suNuova) { if (!(await suNuova(nuova, j))) return false; }
      else if (!(await compareCarta(j, opzioniCarta(nuova)))) return false;
      j += 1;
      return true;
    };
    for (let i = 0; i < frasi.length; i++) {
      const f = frasi[i];
      const riga = V.frasi.querySelector(`[data-frase="${f.id}"]`);
      R.pulsa(riga, { scala: 1.03 });
      const utile = estratte.some((x) => x.id === f.id);
      if (s.trigger !== "fine") { fatte = Math.round((c.chiamate * (i + 1)) / frasi.length); V.chiamate.textContent = plurale(T, "chiamate_modello", fatte); }
      const g = gettone(utile ? ruoloArg(f.argomento) : "neutro", kit.tracciato(segmentiFrase(i)).inizio);
      if (!(await R.viaggia(g, kit.tracciato(segmentiFrase(i)), { durata: TM.ms_frase }))) return false;
      if (!utile) {
        // rimbalza sul bordo dell'imbuto e sparisce: non vale la pena ricordarla
        if (!(await R.anima(g, [{ transform: g.style.transform, opacity: 1 }, { transform: `${g.style.transform} translate(-26px, -14px)`, opacity: 0 }], { durata: TM.ms_rimbalzo, curva: kit.CURVE.esce }))) return false;
        g.remove();
      } else if (s.trigger === "fine") {
        // a fine chiamata: il gettone aspetta dentro l'imbuto
        const fondo = { x: G.imbuto.cx + (inAttesa.length % 3 - 1) * 14, y: G.imbuto.y0 + 46 + Math.floor(inAttesa.length / 3) * 14 };
        if (!(await R.viaggia(g, kit.tracciato([{ linea: [{ x: G.imbuto.cx, y: G.imbuto.y0 + 6 }, fondo] }]), { durata: TM.ms_caduta }))) return false;
        inAttesa.push({ f, g });
      } else {
        if (!(await R.viaggia(g, kit.tracciato(segmentiCaduta()), { durata: TM.ms_caduta }))) return false;
        g.remove();
        if (!(await passa(f))) return false;
      }
    }
    if (s.trigger === "fine") {
      V.chiamate.textContent = plurale(T, "chiamate_modello", c.chiamate);
      if (inAttesa.length) await R.pulsa(V.imbuto, { scala: 1.05 });
      for (const x of inAttesa) if (!(await passa(x.f))) return false;
    }
    V.chiamate.textContent = plurale(T, "chiamate_modello", c.chiamate);
    return j;
  }
  async function chipDalle(carteIds, testoDi, ruoloDi) {
    const voli = carteIds.map((id, k) => {
      const nodo = V.archivio.querySelector(`[data-carta="${id}"]`);
      const j = [...V.archivio.children].indexOf(nodo);
      const tr = kit.tracciato(segmentiContesto(Math.max(0, j), k));
      const g = s_("rect", { x: -14, y: -8, width: 28, height: 16, rx: 8, fill: C(ruoloDi(id)) });
      V.volanti.append(g);
      R.posiziona(g, tr.inizio);
      if (nodo) R.pulsa(nodo, { scala: 1.03 });
      return R.attendi(k * 140).then((ok) => ok && R.viaggia(g, tr, { durata: TM.ms_chip })).then((ok) => { g.remove(); return ok; });
    });
    const ok = (await Promise.all(voli)).every(Boolean);
    disegnaChip(carteIds, testoDi, ruoloDi);
    if (ok) await Promise.all([...V.chip.children].map((c) => R.anima(c, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve })));
    return ok;
  }
  async function bolla(testo, ruolo) {
    scriviBolla(testo, ruolo);
    return R.anima(V.bollaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  async function corsaSessione1() {
    const crm = archivio(sc, { ...s, sessione: 1 }).filter((c) => c.operazione === "CRM");
    disegnaArchivioSessione(crm);
    // all'inizio della chiamata l'agente ha nel contesto solo i dati del CRM
    if (!(await chipDalle(crm.map((c) => c.id), (id) => crm.find((c) => c.id === id).carta, () => "neutro"))) return false;
    const j = await estrazione(sc.frasi1, sc.date.s1, crm.length);
    return j !== false;
  }
  async function corsaSessione2() {
    const arch1 = archivio(sc, { ...s, sessione: 1 });
    const testoCarta = (id) => arch1.concat(estrai(sc.frasi2, s.argomenti, sc.date.s2)).find((c) => c.id === id).carta;
    const ruoloCarta = (id) => ruoloArg(arch1.concat(estrai(sc.frasi2, s.argomenti, sc.date.s2)).find((c) => c.id === id).argomento);
    const sal = saluto(sc, s);
    if (!s.memoria) {
      disegnaArchivioSessione(arch1.filter((c) => c.operazione === "CRM"));
      const n = R.nota(V.note, { x: G.archivio.x + G.archivio.w / 2, y: yCarta(2), testo: T.memoria_spenta, ancora: "middle", ruolo: "errore", grassetto: true, max: LI.nota.max, maxRighe: 2 });
      await n.comparsa;
      if (!(await bolla(sal.testo, "avviso"))) return false;
      for (const f of V.frasi.children) f.style.setProperty("opacity", String(kit.SCENA.sbiadito));
      if (!(await R.attendi(D.pausa))) return false;
      return bolla(prossimaAzione(sc, s).bolla, "avviso");
    }
    // inizio della 2ª chiamata: i ricordi della 1ª entrano nel contesto e cambiano il saluto
    if (!(await chipDalle(sal.ricordi, testoCarta, ruoloCarta))) return false;
    if (!(await bolla(frasePerBolla(sal.parti, misura, 0), "ok"))) return false;
    // la chiamata va avanti: il fatto nuovo si confronta con la card simile
    const finale = archivio(sc, s);
    const j = await estrazione(sc.frasi2, sc.date.s2, arch1.length, async (nuova, jj) => {
      const vecchia = arch1.find((c) => c.id === nuova.sostituisce);
      const definitiva = finale.find((c) => c.id === nuova.id);
      if (!(await compareCarta(jj, opzioniCarta({ ...definitiva, conflitto: false })))) return false;
      if (!vecchia) return true;
      const jv = arch1.indexOf(vecchia);
      const legame = s_("path", { d: `M${G.archivio.x + G.archivio.w - 4},${yCarta(jv) + 20} C${VIEWBOX.w},${yCarta(jv) + 20} ${VIEWBOX.w},${yCarta(jj) + 20} ${G.archivio.x + G.archivio.w - 4},${yCarta(jj) + 20}`, fill: "none", stroke: C(s.consolidamento ? "ragiona" : "avviso"), "stroke-width": 2, "stroke-dasharray": "4 3" });
      V.volanti.append(legame);
      if (!(await R.traccia(legame, 120, { durata: D.media }))) return false;
      // consolidamento: la card vecchia diventa «superata»; senza, restano due card opposte (bordo di avviso)
      disegnaArchivioSessione(finale);
      return s.consolidamento ? R.pulsa(V.archivio.querySelector(`[data-carta="${nuova.id}"]`), { scala: 1.04 }) : R.scuoti(V.archivio.querySelector(`[data-carta="${vecchia.id}"]`));
    });
    if (j === false) return false;
    // il seguito: il recupero porta nel contesto i ricordi sul canale ancora attivi
    const az = prossimaAzione(sc, s);
    V.chip.replaceChildren();
    if (!(await chipDalle(az.usati, (id) => finale.find((c) => c.id === id).carta, (id) => (finale.find((c) => c.id === id).conflitto ? "avviso" : ruoloArg("contatto"))))) return false;
    return bolla(az.bolla, az.esito === "neutro" ? "avviso" : az.esito);
  }
  async function corsaRecupero(daPunti) {
    const r = recupera(sc, s);
    const prima = daPunti || recupera(sc, { ...s, manopole: { rilevanza: 0, recency: 0, importanza: 0 } });
    disegnaRecuperoSinistra();
    disegnaArchivioRecupero(r, true);
    // barre dei punteggi che crescono
    const barre = [...V.archivio.children].map((g) => {
      const id = g.dataset.carta;
      const da = (prima.righe.find((x) => x.id === id).punteggio || 0) / prima.massimo;
      return R.anima(g.barra, [{ transform: `scaleX(${daPunti ? da : 0})` }, { transform: g.barra.style.transform }], { durata: D.lunga });
    });
    // le card scivolano dalla posizione di prima a quella in classifica
    const ordinePrima = daPunti ? prima.classifica : r.righe.map((x) => x.id);
    const scivola = [...V.archivio.children].map((g, j) => {
      const da = ordinePrima.indexOf(g.dataset.carta);
      return R.anima(g, [{ translate: `0px ${(da - j) * G.archivio.dy}px` }, { translate: "0px 0px" }], { durata: D.lunga, curva: kit.CURVE.muove });
    });
    if (!(await Promise.all([...barre, ...scivola])).every(Boolean)) return false;
    V.chip.replaceChildren();
    if (!r.attivo) return bolla(r.bolla, "avviso");
    if (!(await chipDalle(r.scelti, (id) => r.righe.find((x) => x.id === id).carta, (id) => (r.righe.find((x) => x.id === id).vecchio ? "avviso" : "ragiona")))) return false;
    return bolla(r.bolla, r.vecchi ? "errore" : "ok");
  }
  async function avvia() {
    if (s.vista === "cassetti") return controlla();
    R.annulla();
    fase = "corsa";
    disegnaFermo();
    disegnaDestra();
    const gen = R.generazione;
    let ok;
    if (s.vista === "recupero") ok = await corsaRecupero(null);
    else ok = s.sessione === 1 ? await corsaSessione1() : await corsaSessione2();
    if (!ok || gen !== R.generazione) return false;
    fase = "fatto";
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ «Decidi tu»: i cassetti
  function scegli(id, valore) {
    R.annulla();
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    mostrati = Infinity;
    disegnaFermo();
    disegnaDestra();
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    mostrati = 0;
    disegnaFermo();
    disegnaDestra();
    const v = verificaCassetti(sc, s);
    const conta = { dichiarativa: 0, procedurale: 0 };
    for (let j = 0; j < v.righe.length; j++) {
      const riga = v.righe[j];
      const c = sc.cassetti[j];
      if (riga.scelta) {
        const k = conta[riga.scelta]++;
        const tr = kit.tracciato(segmentiCassetto(j, riga.scelta, k));
        const g = gettone("ragiona", tr.inizio);
        if (!(await R.viaggia(g, tr, { durata: TM.ms_chip }))) return false;
        g.remove();
      }
      mostrati = j + 1;
      disegnaCassetti(v);
      disegnaArchivioCassetti(v);
      disegnaDestra();
      const nodo = V.archivio.querySelector(`[data-carta="${c.id}"]`);
      if (!(await (riga.esito === "giusto" ? R.pulsa(nodo, { scala: 1.03 }) : R.scuoti(nodo)))) return false;
    }
    mostrati = Infinity;
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    const prima = { ...s, manopole: { ...s.manopole } };
    Object.assign(s, diff);
    aggiornaComandi();
    if (s.vista === "recupero" && fase === "fatto" && "manopole" in diff) {
      fase = "corsa";
      disegnaDestra();
      const gen = R.generazione;
      return corsaRecupero(recupera(sc, prima)).then((ok) => { if (ok && gen === R.generazione) { fase = "fatto"; disegnaDestra(); } return ok; });
    }
    return avvia();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (![1, 2].includes(nuovo.sessione)) throw new Error("stato_animazione: sessione non valida");
    if (!Array.isArray(nuovo.argomenti) || nuovo.argomenti.some((a) => !sc.argomenti.some((x) => x.id === a))) throw new Error("stato_animazione: argomenti non validi");
    for (const k of ["memoria", "consolidamento", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} deve essere booleano`);
    if (!sc.trigger.some((t) => t.id === nuovo.trigger)) throw new Error(`stato_animazione: trigger sconosciuto «${nuovo.trigger}»`);
    if (MANOPOLE.some((m) => ![0, 1, 2].includes(nuovo.manopole[m]))) throw new Error("stato_animazione: manopole non valide");
    for (const [id, v] of Object.entries(nuovo.scelte || {})) if (!sc.cassetti.some((c) => c.id === id) || !CASSETTI.includes(v)) throw new Error(`stato_animazione: scelta non valida «${id}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    R.annulla();
    Object.assign(s, nuovo, { argomenti: [...nuovo.argomenti], manopole: { ...nuovo.manopole }, scelte: { ...nuovo.scelte }, comandi: [...nuovo.comandi] });
    fase = "attesa";
    mostrati = Infinity;
    disegnaFermo();
    aggiornaComandi();
    disegnaDestra();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, archivio: () => archivio(sc, s), regia: R, avvia, controlla },
  };
}
