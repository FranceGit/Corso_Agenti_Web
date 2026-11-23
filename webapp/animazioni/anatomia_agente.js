// Lezione interattiva P1.4 "Anatomia di un agente", con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). L'agente e' aperto in quattro pezzi disposti ad anello (orchestrazione, memoria,
// strumenti, modello): al primo «Avvia» i pezzi si separano (vista esplosa). Il gettone di ogni lead parte dalla sua
// scheda in basso, sale, attraversa i pezzi lungo l'anello e torna sulla scheda, che si trasforma (colore e stato).
// Un pezzo spento si vede: il gettone rimbalza o si ferma davanti a lui, il pezzo trema; senza orchestrazione il giro
// non riparte e le schede restano in coda; senza memoria il secondo arrivo di Alfa viene contattato di nuovo.
// «Decidi tu»: quattro misteri, il pezzo rotto non si vede (nessun segno sui pezzi): chi studia lo trova dai sintomi;
// conta il primo tentativo. Testi, lead, arrivi e misteri dallo scenario della lezione.

const COMPONENTE = "anatomia_agente";
const BLOCCHI = ["modello", "strumenti", "orchestrazione", "memoria"];
const ANELLO = ["orchestrazione", "memoria", "strumenti", "modello"];
const MODALITA = ["prova", "diagnosi"];
const COMANDI = ["avvia", "pezzi", "diagnosi"];
const RUOLO_BLOCCO = { modello: "ragiona", strumenti: "azione", orchestrazione: "agente", memoria: "dato" };
const RUOLO_STATO = { in_coda: "neutro", fatto: "ok", saltato: "ok", doppio: "errore", ipotesi: "avviso", fermo: "avviso" };
const PX = { testo: 14, nome: 15 };

export const VIEWBOX = { w: 600, h: 364 };
export const GEO = {
  testata: { x: 8, y: 8, w: 584, h: 36 },
  blocchi: {
    orchestrazione: { x: 40, y: 58, w: 250, h: 78 },
    memoria: { x: 310, y: 58, w: 250, h: 78 },
    strumenti: { x: 310, y: 152, w: 250, h: 78 },
    modello: { x: 40, y: 152, w: 250, h: 78 },
  },
  corridoio_x: 20,
  sotto_y: 254,
  schede: { y: 286, h: 66, x0: 8, passo: 148, w: 140 },
};

const ICONE = {
  modello: '<path d="M-7,6 C-12,2 -12,-9 0,-11 C12,-9 12,2 7,6 L6,10 L-6,10Z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/><path d="M-4,14 h8" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
  strumenti: '<path d="M-9,9 L3,-3 M3,-3 a6,6 0 1,0 6,-6 l-4,4 -3,-1 -1,-3 4,-4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  orchestrazione: '<path d="M-10,8 L6,-8 M6,-8 l4,-2 M-6,-6 a9,9 0 1,1 0,12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  memoria: '<rect x="-10" y="-11" width="20" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M-10,0 h20 M-3,-6 h6 M-3,5 h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
};

const STILE = `
.lz-${COMPONENTE} .an-diario { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .an-diario div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .an-diario .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .an-diario .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .an-diario .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .an-diario .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .an-sintomi { margin: 6px 0; padding-left: 18px; font-size: 14px; }
.lz-${COMPONENTE} .an-scelte { display: grid; grid-template-columns: 1fr; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .an-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export const misteroDi = (sc, s) => {
  const id = sc.misteri[s.mistero];
  if (!BLOCCHI.includes(id)) throw new Error(`mistero sconosciuto: ${s.mistero}`);
  return id;
};
/** Pezzi accesi: in prova li decide chi studia, nella diagnosi e' spento solo il pezzo del mistero (nascosto). */
export function blocchiEffettivi(sc, s) {
  if (s.modalita === "diagnosi") { const m = misteroDi(sc, s); return Object.fromEntries(BLOCCHI.map((b) => [b, b !== m])); }
  if (s.modalita !== "prova") throw new Error(`modalita sconosciuta: ${s.modalita}`);
  return Object.fromEntries(BLOCCHI.map((b) => [b, Boolean(s[b])]));
}
/**
 * Il lavoro dell'agente sui lead in arrivo. Per ogni lead: i passaggi del gettone sull'anello ({blocco, esito:
 * "ok" | "spento" | "salta"}), il diario e lo stato finale della scheda. Senza orchestrazione il giro si ferma dopo il
 * primo lead. Restituisce anche i sintomi (un pezzo che si e' fatto notare) e l'esito.
 */
export function esegui(sc, s) {
  const T = sc.testi;
  const tx = (k, v) => riempi(T[k], v || {});
  const on = blocchiEffettivi(sc, s);
  const perId = Object.fromEntries(sc.lead.map((l) => [l.id, l]));
  const giri = [];
  const statiLead = sc.arrivi.map(() => "in_coda");
  const manifesti = new Set();
  const visti = new Set();
  let fermato = null;
  for (let i = 0; i < sc.arrivi.length; i++) {
    const lead = perId[sc.arrivi[i]];
    if (!lead) throw new Error(`lead sconosciuto negli arrivi: ${sc.arrivi[i]}`);
    if (!on.orchestrazione && i >= 1) {
      fermato = { indice: i, testo: tx("stop", { rimasti: sc.arrivi.length - i }) };
      manifesti.add("orchestrazione");
      break;
    }
    const v = { nome: lead.nome, dato: lead.dato, livello: lead.livello };
    const giaVisto = visti.has(lead.id);
    const diario = [];
    const passaggi = [{ blocco: "orchestrazione", esito: "ok" }];
    let stato;
    if (!on.modello) {
      passaggi.push({ blocco: "memoria", esito: on.memoria ? "ok" : "spento" }, { blocco: "strumenti", esito: on.strumenti ? "ok" : "spento" }, { blocco: "modello", esito: "spento" });
      diario.push({ testo: tx("nessuno_decide", v), classe: "avviso" });
      stato = "fermo";
      manifesti.add("modello");
    } else if (giaVisto && on.memoria) {
      passaggi.push({ blocco: "memoria", esito: "salta" });
      diario.push({ testo: tx("memoria_salta", v), classe: "ok" });
      stato = "saltato";
    } else {
      passaggi.push({ blocco: "memoria", esito: giaVisto ? "spento" : on.memoria ? "ok" : "spento" });
      if (giaVisto) { diario.push({ testo: tx("memoria_doppio", v), classe: "errore" }); manifesti.add("memoria"); }
      if (!on.strumenti) {
        passaggi.push({ blocco: "strumenti", esito: "spento" }, { blocco: "modello", esito: "ok" });
        diario.push({ testo: tx("ipotesi", v), classe: "avviso" });
        stato = giaVisto ? "doppio" : "ipotesi";
        manifesti.add("strumenti");
      } else {
        passaggi.push({ blocco: "strumenti", esito: "ok" }, { blocco: "modello", esito: "ok" });
        diario.push({ testo: tx("leggi", v), classe: "ok" }, { testo: tx("decide", v), classe: giaVisto ? "errore" : "ok" });
        stato = giaVisto ? "doppio" : "fatto";
      }
    }
    statiLead[i] = stato;
    giri.push({ indice: i, lead, passaggi, diario, stato });
    visti.add(lead.id);
  }
  const fine = on.orchestrazione ? tx("fine") : null;
  const sintomi = BLOCCHI.filter((b) => manifesti.has(b)).map((b) => ({ blocco: b, testo: tx(`sintomo_${b}`) }));
  const esito = sintomi.length ? { classe: "male", testo: tx("esito_male") } : { classe: "ok", testo: tx("esito_ok") };
  return { giri, statiLead, sintomi, esito, attivi: on, fermato, fine };
}
/** Riscontro di una risposta del detective (solo in diagnosi). */
export function diagnostica(sc, s, scelta) {
  if (s.modalita !== "diagnosi") throw new Error("la diagnosi vale solo in modalita «diagnosi»");
  const perId = Object.fromEntries(sc.blocchi.map((b) => [b.id, b]));
  if (!perId[scelta]) throw new Error(`blocco sconosciuto: ${scelta}`);
  const m = misteroDi(sc, s);
  const giusto = scelta === m;
  return { giusto, testo: giusto ? riempi(sc.testi.diagnosi_giusta, { spiegazione: perId[m].spiegazione }) : riempi(sc.testi.diagnosi_sbagliata, { blocco: perId[scelta].nome, indizio: perId[m].indizio }) };
}
/** Riepilogo dei misteri: conta il primo tentativo di ciascuno (risposte = { indice mistero: blocco }). */
export function riepilogo(sc, risposte) {
  const n = sc.misteri.filter((m, i) => risposte[i] === m).length;
  const totale = sc.misteri.length;
  return { n, totale, testo: n === totale ? sc.testi.risolti_tutti : riempi(sc.testi.risolti, { n, totale }) };
}
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo: schede in coda, nessun lead trattato, diario vuoto. */
export function quadroIniziale(sc) {
  return { trattati: 0, stati: sc.arrivi.map(() => "in_coda") };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
/** Fermata del gettone su un pezzo: sotto l'icona, a sinistra dei testi (il gettone non copre le scritte). */
export const centro = (b) => { const r = G.blocchi[b]; if (!r) throw new Error(`pezzo sconosciuto: ${b}`); return { x: r.x + 26, y: r.y + r.h - 14 }; };
export const riquadroScheda = (i) => ({ x0: G.schede.x0 + i * G.schede.passo, x1: G.schede.x0 + i * G.schede.passo + G.schede.w, y0: G.schede.y, y1: G.schede.y + G.schede.h });
/** Salita dalla scheda i fino al primo pezzo dell'anello (per il corridoio di sinistra). */
export function segmentiSalita(i) {
  const r = riquadroScheda(i);
  const a = { x: (r.x0 + r.x1) / 2, y: r.y0 };
  const c = centro(ANELLO[0]);
  return [{ linea: [a, { x: a.x, y: G.sotto_y }] }, { linea: [{ x: a.x, y: G.sotto_y }, { x: G.corridoio_x, y: G.sotto_y }] }, { linea: [{ x: G.corridoio_x, y: G.sotto_y }, { x: G.corridoio_x, y: c.y }] }, { linea: [{ x: G.corridoio_x, y: c.y }, c] }];
}
/** Tratto dell'anello fra due pezzi consecutivi. */
export function segmentiTratto(da, a) {
  return [{ linea: [centro(da), centro(a)] }];
}
/** Discesa da un pezzo alla scheda i (sotto i pezzi, poi giu'). */
export function segmentiDiscesa(da, i) {
  const r = riquadroScheda(i);
  const b = { x: (r.x0 + r.x1) / 2, y: r.y0 };
  const c = centro(da);
  const yb = G.blocchi[da].y + G.blocchi[da].h;
  const ys = Math.max(G.sotto_y, yb + 12);
  return [{ linea: [c, { x: c.x, y: ys }] }, { linea: [{ x: c.x, y: ys }, { x: b.x, y: ys }] }, { linea: [{ x: b.x, y: ys }, b] }];
}
export function limiti() {
  return {
    compito: { max: 330, px: PX.nome },
    contatore: { max: 220, px: PX.testo },
    ruolo: { max: G.blocchi.memoria.w - 60, righe: 2, px: PX.testo },
    nome_scheda: { max: G.schede.w - 16, px: PX.testo },
    stato_scheda: { max: G.schede.w - 16, righe: 2, px: PX.testo },
  };
}
/** Etichette fisse (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [{ id: "compito", x: G.testata.x + 12, y: G.testata.y + 24, anchor: "start", testo: E.compito, px: PX.nome, grassetto: true, riquadro: box(G.testata) }];
  for (const b of sc.blocchi) {
    const r = G.blocchi[b.id];
    out.push({ id: `nome_${b.id}`, x: r.x + 50, y: r.y + 28, anchor: "start", testo: b.nome, px: PX.nome, grassetto: true, riquadro: box(r) });
    kit.aCapoPx(b.ruolo, PX.testo, r.w - 60).forEach((t, k) => out.push({ id: `ruolo_${b.id}`, x: r.x + 50, y: r.y + 50 + k * 17, anchor: "start", testo: t, px: PX.testo, riquadro: box(r) }));
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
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
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const nomeBlocco = Object.fromEntries(sc.blocchi.map((b) => [b.id, b.nome]));

  const s = { modalita: "prova", modello: true, strumenti: true, orchestrazione: true, memoria: true, mistero: 0, risposte: {}, comandi: ["avvia"] };
  let esploso = false;
  let corsa = null;      // esito di esegui per la corsa in scena
  let diario = [];
  let finita = false;
  let inCorsa = false;
  let verdetto = null;
  let trattati = 0;

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario an-avvia", onclick: () => avvia() }, E.avvia);
  const interruttori = {};
  zona.pezzi = h("div", {}, h("h4", {}, E.pezzi), ...sc.blocchi.map((b) => {
    const input = h("input", { type: "checkbox", "aria-label": b.nome, onchange: (e) => cambia({ [b.id]: e.target.checked }) });
    interruttori[b.id] = input;
    return h("label", { class: "interruttore" }, h("span", {}, b.nome), input);
  }));
  const bottoniRotto = sc.blocchi.map((b) => h("button", { class: "btn", "data-v": b.id, onclick: () => rispondi(b.id) }, b.nome));
  zona.diagnosi = h("div", {}, h("h4", {}, E.scegli_rotto), h("div", { class: "an-scelte" }, ...bottoniRotto),
    h("button", { class: "btn an-avvia", onclick: () => nuovoMistero() }, E.nuovo_mistero));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, zona.pezzi, zona.diagnosi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  (function costruisci() {
    const rett = (r, attr) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 14, ...attr });
    const geo = geometriaEtichette(sc, kit);
    cam.append(rett(G.testata, { fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }));
    const et = geo.find((e) => e.id === "compito");
    cam.append(tx({ x: et.x, y: et.y, "font-size": et.px, "font-weight": 800, fill: C("inchiostro") }, et.testo));
    V.contatore = tx({ x: G.testata.x + G.testata.w - 12, y: G.testata.y + 24, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, " ");
    cam.append(V.contatore);
    // anello e corridoi
    const pts = ANELLO.map(centro);
    V.anello = s_("path", { d: `M${pts.map((p) => `${p.x},${p.y}`).join(" L")} Z`, fill: "none", stroke: C("linea"), "stroke-width": 6, "stroke-linejoin": "round" });
    V.corridoio = s_("path", { d: `M${G.corridoio_x},${centro(ANELLO[0]).y} L${G.corridoio_x},${G.sotto_y} L${riquadroScheda(3).x1 - 70},${G.sotto_y}`, fill: "none", stroke: C("linea"), "stroke-width": 3, "stroke-dasharray": "4 6" });
    cam.append(V.anello, V.corridoio);
    // pezzi
    V.blocchi = {};
    for (const b of sc.blocchi) {
      const r = G.blocchi[b.id];
      const ruolo = RUOLO_BLOCCO[b.id];
      const g = s_("g", { "data-blocco": b.id });
      const sposta = s_("g", {});
      const fondo = rett(r, { class: "ka-bordo-fuoco", fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2.5 });
      const ic = s_("g", { transform: `translate(${r.x + 26},${r.y + 30})`, color: C(ruolo, "testo") });
      ic.innerHTML = ICONE[b.id];
      const testi = geo.filter((e) => e.id === `nome_${b.id}` || e.id === `ruolo_${b.id}`).map((e) => tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: e.grassetto ? C(ruolo, "testo") : C("tenue") }, e.testo));
      const wsp = kit.larghezzaStimata(E.spento, PX.testo, { grassetto: true }) + 16;
      const spento = s_("g", { opacity: 0 });
      spento.append(s_("rect", { x: r.x + r.w - wsp - 12, y: r.y - 11, width: wsp, height: 22, rx: 11, fill: C("errore", "testo") }),
        tx({ x: r.x + r.w - 12 - wsp / 2, y: r.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.spento));
      sposta.append(fondo, ic, ...testi, spento);
      g.append(sposta);
      R.cliccabile(g, riempi(E.apri_blocco, { nome: b.nome }), () => { if (s.modalita === "diagnosi") rispondi(b.id); });
      cam.append(g);
      V.blocchi[b.id] = { g, sposta, fondo, ic, spento, ruolo, testi };
    }
    // schede dei lead
    V.schede = sc.arrivi.map((id, i) => {
      const lead = sc.lead.find((l) => l.id === id);
      const r = riquadroScheda(i);
      const g = s_("g", {});
      const fondo = s_("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, rx: 12, fill: C("carta"), stroke: C("neutro"), "stroke-width": 2 });
      const stato = s_("g", {});
      g.append(fondo, tx({ x: r.x0 + 8, y: r.y0 + 20, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, lead.nome), stato);
      cam.append(g);
      return { g, fondo, stato, r };
    });
    V.gettone = s_("g", { opacity: 0 });
    V.gettoneF = s_("circle", { r: 11, fill: C("dato"), stroke: C("carta"), "stroke-width": 3 });
    V.gettone.append(V.gettoneF);
    R.posiziona(V.gettone, centro(ANELLO[0]));
    V.stop = s_("g", { opacity: 0 });
    const co = G.blocchi.orchestrazione;
    V.stop.append(s_("rect", { x: co.x - 30, y: co.y + co.h / 2 - 16, width: 24, height: 32, rx: 6, fill: C("errore", "testo") }), s_("path", { d: `M${co.x - 24},${co.y + co.h / 2} h12`, stroke: C("carta"), "stroke-width": 4, "stroke-linecap": "round" }));
    cam.append(V.gettone, V.stop);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  function scriviScheda(i, stato) {
    const sch = V.schede[i];
    const ruolo = RUOLO_STATO[stato];
    sch.fondo.style.setProperty("stroke", C(ruolo, ruolo === "neutro" ? "tinta" : "testo"));
    sch.fondo.style.setProperty("fill", stato === "in_coda" ? C("carta") : C(ruolo, "chiaro"));
    sch.stato.replaceChildren(tx({ x: sch.r.x0 + 8, y: sch.r.y0 + 40, "font-size": PX.testo, "font-weight": 700, fill: C(ruolo, "testo") }, kit.aCapoPx(sc.stati_lead[stato], PX.testo, G.schede.w - 16).slice(0, 2)));
  }
  function posaBlocchi(aperti) {
    // vista chiusa: i pezzi stretti verso il centro dell'anello; vista esplosa: al loro posto
    const c = { x: 300, y: 144 };
    for (const b of BLOCCHI) {
      const p = centro(b);
      const k = aperti ? 0 : 0.18;
      V.blocchi[b].sposta.style.setProperty("transform", `translate(${(c.x - p.x) * k}px, ${(c.y - p.y) * k}px)`);
    }
    V.anello.style.setProperty("opacity", aperti ? "1" : "0");
  }
  function disegnaBlocchi() {
    const on = blocchiEffettivi(sc, s);
    for (const b of BLOCCHI) {
      const v = V.blocchi[b];
      const visibileSpento = s.modalita === "prova" && !on[b];
      v.fondo.style.setProperty("fill", visibileSpento ? C("neutro", "chiaro") : C(v.ruolo, "chiaro"));
      v.fondo.style.setProperty("stroke", visibileSpento ? C("neutro") : C(v.ruolo));
      v.fondo.style.setProperty("stroke-dasharray", visibileSpento ? "7 6" : "none");
      v.ic.setAttribute("color", visibileSpento ? C("neutro", "testo") : C(v.ruolo, "testo"));
      v.spento.setAttribute("opacity", visibileSpento ? "1" : "0");
      v.g.classList.toggle("ka-cliccabile", s.modalita === "diagnosi");
      v.g.setAttribute("tabindex", s.modalita === "diagnosi" ? "0" : "-1");
    }
  }
  function scriviContatore() {
    V.contatore.textContent = s.modalita === "diagnosi" ? riempi(T.mistero_n, { n: s.mistero + 1, totale: sc.misteri.length }) : riempi(T.trattati, { n: trattati, totale: sc.arrivi.length });
  }
  function aggiornaComandi() {
    const vis = new Set(s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k) || (k === "diagnosi" && s.modalita !== "diagnosi") || (k === "pezzi" && s.modalita === "diagnosi"));
    for (const [id, inp] of Object.entries(interruttori)) inp.checked = !!s[id];
    const risposta = s.risposte[s.mistero];
    bottoniRotto.forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.v === risposta)); if (finita) b.removeAttribute("disabled"); else b.setAttribute("disabled", ""); });
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    const es = finita && corsa ? corsa.esito : null;
    if (s.modalita === "diagnosi") {
      const rip = riepilogo(sc, s.risposte);
      const classe = verdetto ? (verdetto.giusto ? "ok" : "avviso") : "neutro";
      figli.push(h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, verdetto ? verdetto.testo : inCorsa ? E.in_corso : finita ? T.diagnosi_istruzioni : T.prima_avvia)));
      figli.push(h("div", { class: `esito-scheda ${Object.keys(s.risposte).length === sc.misteri.length ? (rip.n === rip.totale ? "ok" : "avviso") : "neutro"}` }, h("div", {}, rip.testo)));
    } else {
      figli.push(h("div", { class: `esito-scheda ${es ? es.classe : "neutro"}`, "aria-live": "polite" }, h("div", {}, es ? es.testo : inCorsa ? E.in_corso : E.in_attesa)));
      if (es && corsa.sintomi.length) figli.push(h("h4", {}, E.sintomi), h("ul", { class: "an-sintomi" }, ...corsa.sintomi.map((x) => h("li", {}, `${nomeBlocco[x.blocco]}: ${x.testo}`))));
    }
    figli.push(h("h4", {}, E.diario), h("div", { class: "an-diario" }, ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.in_attesa)])));
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    inCorsa = false;
    corsa = esegui(sc, s);
    finita = false;
    trattati = 0;
    diario = [];
    posaBlocchi(esploso);
    disegnaBlocchi();
    V.schede.forEach((x, i) => scriviScheda(i, "in_coda"));
    V.gettone.style.setProperty("opacity", "0");
    V.stop.style.setProperty("opacity", "0");
    scriviContatore();
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ la corsa
  async function passaggio(p) {
    const v = V.blocchi[p.blocco];
    const visibile = s.modalita === "prova";
    if (p.esito === "spento" && visibile) { await R.scuoti(v.g); return true; }
    if (p.esito === "salta") { v.fondo.style.setProperty("stroke", C("ok", "testo")); await R.pulsa(v.fondo, { scala: 1.04, durata: D.media }); v.fondo.style.setProperty("stroke", C(v.ruolo)); return true; }
    if (p.esito === "ok") return R.pulsa(v.fondo, { scala: 1.03, durata: D.breve });
    return R.attendi(D.breve);
  }
  async function giro(g) {
    const i = g.indice;
    V.gettoneF.style.setProperty("fill", C("dato"));
    V.gettone.style.setProperty("opacity", "1");
    const sal = kit.tracciato(segmentiSalita(i));
    R.posiziona(V.gettone, sal.inizio);
    if (!(await R.viaggia(V.gettone, sal, { durata: sc.tempi.ms_viaggio * 1.4 }))) return false;
    let ultimo = ANELLO[0];
    for (let k = 0; k < g.passaggi.length; k++) {
      const p = g.passaggi[k];
      if (k > 0) {
        const tr = kit.tracciato(segmentiTratto(ultimo, p.blocco));
        if (!(await R.viaggia(V.gettone, tr, { durata: sc.tempi.ms_viaggio }))) return false;
      }
      ultimo = p.blocco;
      if (!(await passaggio(p))) return false;
      if (p.esito === "spento" && p.blocco === "strumenti" && s.modalita === "prova") V.gettoneF.style.setProperty("fill", C("avviso"));
    }
    const ruolo = RUOLO_STATO[g.stato];
    V.gettoneF.style.setProperty("fill", C(ruolo, ruolo === "neutro" ? "tinta" : "testo"));
    const dis = kit.tracciato(segmentiDiscesa(ultimo, i));
    if (!(await R.viaggia(V.gettone, dis, { durata: sc.tempi.ms_viaggio * 1.4 }))) return false;
    V.gettone.style.setProperty("opacity", "0");
    scriviScheda(i, g.stato);
    for (const d of g.diario) diario.push(d);
    trattati += 1;
    scriviContatore();
    disegnaDestra();
    const sch = V.schede[i];
    if (g.stato === "doppio") await R.scuoti(sch.g); else await R.pulsa(sch.fondo, { scala: 1.05 });
    return R.attendi(sc.tempi.ms_pausa);
  }
  async function avvia() {
    R.annulla();
    verdetto = null;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    if (!esploso) {
      // vista esplosa: i pezzi si separano e l'anello compare
      const c = { x: 300, y: 144 };
      const ok = await Promise.all([...BLOCCHI.map((b) => { const p = centro(b); return R.anima(V.blocchi[b].sposta, [{ transform: `translate(${(c.x - p.x) * 0.18}px, ${(c.y - p.y) * 0.18}px)` }, { transform: "translate(0px, 0px)" }], { durata: sc.tempi.ms_esploso, curva: kit.CURVE.muove }); }), R.anima(V.anello, [{ opacity: 0 }, { opacity: 1 }], { durata: sc.tempi.ms_esploso })]);
      if (!ok.every(Boolean)) return false;
      esploso = true;
    }
    for (const g of corsa.giri) if (!(await giro(g))) return false;
    if (corsa.fermato) {
      diario.push({ testo: corsa.fermato.testo, classe: "avviso" });
      V.stop.style.setProperty("opacity", "1");
      const ok = await R.anima(V.stop, [{ opacity: 0, transform: "translate(-10px, 0px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
      if (!ok) return false;
      if (s.modalita === "prova") await R.scuoti(V.blocchi.orchestrazione.g);
    } else if (corsa.fine) diario.push({ testo: corsa.fine, classe: "ok" });
    inCorsa = false;
    finita = true;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }
  function rispondi(id) {
    if (s.modalita !== "diagnosi" || !finita) return;
    const v = diagnostica(sc, s, id);
    if (s.risposte[s.mistero] === undefined) s.risposte = { ...s.risposte, [s.mistero]: id };
    verdetto = s.risposte[s.mistero] !== id ? { giusto: v.giusto, testo: `${v.testo} ${T.gia_risposto}` } : v;
    const b = V.blocchi[id];
    if (v.giusto) { b.fondo.style.setProperty("stroke", C("ok", "testo")); R.pulsa(b.fondo, { scala: 1.06 }); }
    else R.scuoti(b.g);
    aggiornaComandi();
    disegnaDestra();
  }
  function nuovoMistero() {
    R.annulla();
    s.mistero = (s.mistero + 1) % sc.misteri.length;
    verdetto = null;
    disegnaFermo();
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    return avvia();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!MODALITA.includes(nuovo.modalita)) throw new Error(`stato_animazione: modalita sconosciuta «${nuovo.modalita}»`);
    for (const b of BLOCCHI) if (typeof nuovo[b] !== "boolean") throw new Error(`stato_animazione: ${b} non booleano`);
    if (!Number.isInteger(nuovo.mistero) || !sc.misteri[nuovo.mistero]) throw new Error(`stato_animazione: mistero fuori dall'elenco ${nuovo.mistero}`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const [i, b] of Object.entries(nuovo.risposte || {})) if (!sc.misteri[Number(i)] || !BLOCCHI.includes(b)) throw new Error(`stato_animazione: risposta non valida ${i}=${b}`);
    R.annulla();
    Object.assign(s, nuovo, { risposte: { ...(nuovo.risposte || {}) }, comandi: [...nuovo.comandi] });
    verdetto = null;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, esegui: () => esegui(sc, s), regia: R, avvia, rispondi, nuovoMistero },
  };
}
