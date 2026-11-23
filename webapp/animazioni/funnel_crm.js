// Lezione interattiva P1.6 "Perche' il CRM e' un terreno ideale per gli agenti", con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Un funnel a sei stadi: i lead (pallini) cadono
// dall'alto e si fermano allo stadio dove escono, i contatori «al giorno» contano. Poi a ogni stadio si aggancia un
// agente (scivola da destra) e la sua barra del tempo risparmiato cresce, con il totale che conta. Con i dati sporchi
// meta' dei pallini e' segnata «da rifare» e le barre si fermano a meta' della loro sagoma tratteggiata. Alzando il
// costo di un errore i lucchetti scattano sugli stadi a rischio e le barre si accorciano dei minuti di controllo.
// Clic su un agente: primo piano con compito, che cosa riceve e produce, controllo umano e cautele. «Decidi tu»: chi
// studia mette i lucchetti e «Controlla» segna ogni stadio. Testi, numeri (illustrativi) e soglie dallo scenario.

const COMPONENTE = "funnel_crm";
const MODALITA = ["auto", "decidi"];
const COMANDI = ["avvia", "volume", "dati", "costo", "decidi"];
const PX = { testo: 14, nome: 15, numero: 22 };
const SEGNO = { ok: "M-5,0 L-1.5,3.5 L5,-3.5", no: "M-4,-4 L4,4 M4,-4 L-4,4" };
const ICONA_AGENTE = '<rect x="-7" y="-5" width="14" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="-2.5" cy="0" r="1.6" fill="currentColor"/><circle cx="2.5" cy="0" r="1.6" fill="currentColor"/><path d="M0,-5 v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
const ICONA_LUCCHETTO = '<rect x="-6" y="-1" width="12" height="9" rx="2" fill="currentColor"/><path d="M-3.5,-1 v-3 a3.5,3.5 0 0,1 7,0 v3" fill="none" stroke="currentColor" stroke-width="2"/>';

export const VIEWBOX = { w: 600, h: 410 };
export const GEO = {
  titoli_y: 24,
  righe: { y0: 40, passo: 48, h: 40 },
  imbuto: { cx: 102, larg_cima: 188, stretta: 20 },
  // pallini della caduta: raggio, distanza minima dal bordo dell'imbuto, scarto orizzontale delle colonne di partenza
  // (5 colonne) e di arrivo (3 colonne)
  pallino: { r: 5, bordo: 3, scarto_cima: 9, scarto_fondo: 6 },
  nomi_x: 204,
  agente_x: 346, lucchetto_x: 378, r: 14,
  barre: { x: 396, w: 140, h: 16, x_valore: 544 },
  totale: { x: 8, y: 340, w: 584, h: 62 },
};

const STILE = `
.lz-${COMPONENTE} .fc-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0; }
.lz-${COMPONENTE} .fc-casi { display: grid; gap: 6px; margin: 8px 0; }
.lz-${COMPONENTE} .fc-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .fc-caso.ok { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .fc-caso.manca, .lz-${COMPONENTE} .fc-caso.inutile { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
.lz-${COMPONENTE} .fc-avvia { margin: 6px 0 10px; width: 100%; justify-content: center; }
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
const arrotonda = (x, cifre) => { const f = 10 ** cifre; return Math.round(x * f) / f; };
export const numero = (sc, v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", sc.testi.decimale));

/** Per ogni stadio: lead al giorno, ore risparmiate (e quelle possibili con dati puliti), lucchetto consigliato e in uso. */
export function calcola(sc, s) {
  const p = sc.parametri;
  const fattore = s.dati_puliti ? 1 : p.fattore_dati_sporchi;
  const stadi = sc.stadi.map((st) => {
    const lead = Math.round(s.volume * st.quota_volume);
    const consigliato = st.rischio * s.costo_errore >= p.soglia_lucchetto;
    let lucchetto;
    if (s.modalita === "auto") lucchetto = consigliato;
    else if (s.modalita === "decidi") lucchetto = Boolean(s.lucchetti[st.id]);
    else throw new Error(`modalita sconosciuta: ${s.modalita}`);
    const minutiControllo = lucchetto ? lead * p.minuti_approvazione : 0;
    const minutiPieni = lead * st.minuti_per_lead * st.quota_automatizzabile;
    const ore = arrotonda(Math.max(0, minutiPieni * fattore - minutiControllo) / 60, 1);
    const orePulite = arrotonda(Math.max(0, minutiPieni - minutiControllo) / 60, 1);
    return { id: st.id, lead, ore, orePulite, consigliato, lucchetto, rischio: st.rischio };
  });
  const totale = arrotonda(stadi.reduce((a, x) => a + x.ore, 0), 1);
  const persone = arrotonda(totale / p.ore_giornata_lavoro, 1);
  return { stadi, totale, persone, massimo: Math.max(...stadi.map((x) => x.orePulite), 1) };
}
/** Riscontro di «Decidi tu»: per ogni stadio, il lucchetto messo da chi studia era giusto? */
export function verifica(sc, s) {
  const T = sc.testi;
  const calc = calcola(sc, { ...s, modalita: "decidi" });
  const righe = calc.stadi.map((x) => {
    const st = sc.stadi.find((y) => y.id === x.id);
    const messo = Boolean(s.lucchetti[x.id]);
    const esito = messo && x.consigliato ? "giusto_messo" : !messo && !x.consigliato ? "giusto_tolto" : !messo ? "manca" : "inutile";
    return { id: x.id, esito, classe: esito.startsWith("giusto") ? "ok" : esito, testo: riempi(T[`ver_${esito}`], { stadio: st.nome, cautela: st.cautela, minuti: sc.parametri.minuti_approvazione }) };
  });
  const giuste = righe.filter((r) => r.classe === "ok").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length }) };
}
/** Pallini della caduta: quanti partono dalla cima e a quale stadio si ferma ciascuno (proporzionali al funnel). */
export function pallini(sc) {
  const n0 = sc.parametri.punti_in_cima;
  const quote = sc.stadi.map((st) => Math.max(1, Math.round(n0 * st.quota_volume)));
  const out = [];
  quote.forEach((q, i) => { const dopo = i < quote.length - 1 ? quote[i + 1] : 0; for (let k = 0; k < q - Math.min(q, dopo); k++) out.push(i); });
  return out;
}
export const AVVIO_AL_PASSO = false;
/** Quadro da fermo: contatori, barre e totale a zero; nessun lucchetto in scena prima della corsa (in «Decidi tu» quelli scelti). */
export function quadroIniziale(sc, s) {
  return { lead: sc.stadi.map(() => 0), ore: sc.stadi.map(() => 0), totale: 0, lucchetti: s.modalita === "decidi" ? sc.stadi.filter((x) => s.lucchetti[x.id]).map((x) => x.id) : [] };
}

// ------------------------------------------------------------------ geometria (pura)

const G = GEO;
export const yRiga = (i) => G.righe.y0 + i * G.righe.passo;
/** Trapezio del gradino i dell'imbuto. */
export function gradino(i) {
  const I = G.imbuto;
  const a = I.larg_cima - i * I.stretta, b = I.larg_cima - (i + 1) * I.stretta;
  const y0 = yRiga(i), y1 = y0 + G.righe.h;
  return { punti: [[I.cx - a / 2, y0], [I.cx + a / 2, y0], [I.cx + b / 2, y1], [I.cx - b / 2, y1]], x0: I.cx - a / 2, x1: I.cx + a / 2, y0, y1 };
}
/** Mezza larghezza del bordo esterno del gradino i all'altezza y (fuori dalla sua altezza vale il bordo piu' vicino). */
export function mezzaLarghezzaGradino(i, y) {
  const f = Math.min(1, Math.max(0, (y - yRiga(i)) / G.righe.h));
  return (G.imbuto.larg_cima - (i + f) * G.imbuto.stretta) / 2;
}
/**
 * Percorso del pallino k che si ferma allo stadio `fermata`: entra dalla cima dentro il primo gradino, scende
 * verso il centro e, all'altezza del suo stadio, scivola verso il bordo sinistro restando dentro il trapezio.
 */
export function percorsoPallino(k, fermata) {
  const I = G.imbuto, P = G.pallino;
  const yCima = G.righe.y0 + P.r + P.bordo;
  const yF = yRiga(fermata) + G.righe.h / 2;
  const xFondo = I.cx + ((k % 3) - 1) * P.scarto_fondo;
  return [
    { x: I.cx + ((k % 5) - 2) * P.scarto_cima, y: yCima },
    { x: xFondo, y: yF },
    { x: I.cx - mezzaLarghezzaGradino(fermata, yF) + P.r + P.bordo, y: yF },
  ];
}
export function limiti() {
  return {
    nome: { max: G.agente_x - G.r - 6 - G.nomi_x, px: PX.testo },
    conteggio: { max: G.agente_x - G.r - 6 - G.nomi_x, px: PX.testo },
    valore: { max: VIEWBOX.w - 4 - G.barre.x_valore, px: PX.testo },
    totale: { max: G.totale.w - 24, px: PX.nome },
    scheda: { max: 520, px: PX.testo },
  };
}
/** Etichette fisse (per il disegno e le prove dei bordi). */
export function geometriaEtichette(sc) {
  const E = sc.etichette;
  const out = [
    { id: "funnel", x: 16, y: G.titoli_y, anchor: "start", testo: E.funnel, px: PX.testo, grassetto: true },
    { id: "risparmio", x: VIEWBOX.w - 8, y: G.titoli_y, anchor: "end", testo: E.risparmio, px: PX.testo, grassetto: true },
    { id: "totale", x: G.totale.x + 12, y: G.totale.y + 22, anchor: "start", testo: E.totale, px: PX.testo, grassetto: true },
  ];
  sc.stadi.forEach((st, i) => out.push({ id: `nome_${st.id}`, x: G.nomi_x, y: yRiga(i) + 16, anchor: "start", testo: st.breve, px: PX.testo, grassetto: true }));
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

  const s = { volume: sc.volume.min, costo_errore: sc.costo_errore.min, dati_puliti: true, modalita: "auto", lucchetti: {}, verificato: false, comandi: ["avvia"] };
  let pieno = false;       // la corsa e' arrivata alla fine (numeri in scena)
  let inCorsa = false;
  let mostrati = Infinity;
  let primo = null;        // primo piano aperto
  let lucchettiVisti = new Set();

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zona = {};
  zona.avvia = h("button", { class: "btn btn-primario fc-avvia", onclick: () => avvia() }, E.avvia);
  const cursore = (chiave, conf, formato) => {
    const valore = h("b", {});
    const input = h("input", { type: "range", min: conf.min, max: conf.max, step: conf.passo, "aria-label": conf.etichetta });
    input.addEventListener("input", () => { valore.textContent = formato(Number(input.value)); });
    input.addEventListener("change", () => cambia({ [chiave]: Number(input.value) }));
    const nodo = h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, conf.etichetta), valore), input);
    return { nodo, imposta: (v) => { input.value = String(v); valore.textContent = formato(v); } };
  };
  const cVol = cursore("volume", sc.volume, (v) => riempi(T.formato_volume, { n: v }));
  const cCosto = cursore("costo_errore", sc.costo_errore, (v) => riempi(T.formato_costo, { n: v, max: sc.costo_errore.max }));
  zona.volume = cVol.nodo;
  zona.costo = cCosto.nodo;
  const inDati = h("input", { type: "checkbox", "aria-label": E.dati_puliti, onchange: (e) => cambia({ dati_puliti: e.target.checked }) });
  zona.dati = h("label", { class: "interruttore" }, h("span", {}, E.dati_puliti), inDati);
  const interruttori = {};
  zona.decidi = h("div", {}, h("h4", {}, E.lucchetto_titolo), ...sc.stadi.map((st) => {
    const input = h("input", { type: "checkbox", "aria-label": st.nome, onchange: (e) => metti(st.id, e.target.checked) });
    interruttori[st.id] = input;
    return h("label", { class: "interruttore" }, h("span", {}, st.nome), input);
  }), h("button", { class: "btn btn-primario fc-avvia", onclick: () => controlla() }, E.controlla));
  comandi.append(h("h3", {}, E.titolo_comandi), zona.avvia, zona.volume, zona.dati, zona.costo, zona.decidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VIEWBOX, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  (function costruisci() {
    for (const e of geometriaEtichette(sc)) if (e.id !== "totale") cam.append(tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": 800, fill: e.id.startsWith("nome_") ? C("inchiostro") : C("tenue"), "letter-spacing": e.id.startsWith("nome_") ? "0" : "0.5" }, e.testo));
    V.righe = sc.stadi.map((st, i) => {
      const g = gradino(i);
      const y = yRiga(i);
      const forma = s_("polygon", { points: g.punti.map((p) => p.join(",")).join(" "), fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 });
      const conta = tx({ x: G.nomi_x, y: y + 34, "font-size": PX.testo, fill: C("tenue") }, " ");
      const agente = s_("g", {});
      const disco = s_("circle", { cx: G.agente_x, cy: y + 20, r: G.r, class: "ka-bordo-fuoco", fill: C("agente", "testo"), stroke: C("carta"), "stroke-width": 2 });
      const ic = s_("g", { transform: `translate(${G.agente_x},${y + 21})`, color: C("carta") });
      ic.innerHTML = ICONA_AGENTE;
      agente.append(disco, ic);
      R.cliccabile(agente, riempi(T.apri_scheda, { stadio: st.nome }), () => apriScheda(i));
      const lucchetto = s_("g", {});
      const lc = s_("circle", { cx: G.lucchetto_x, cy: y + 20, r: 12, fill: C("avviso", "testo") });
      const li = s_("g", { transform: `translate(${G.lucchetto_x},${y + 18})`, color: C("carta") });
      li.innerHTML = ICONA_LUCCHETTO;
      lucchetto.append(lc, li);
      const sagoma = s_("rect", { x: G.barre.x, y: y + 12, width: 0, height: G.barre.h, rx: 6, fill: "none", stroke: C("neutro"), "stroke-width": 1.5, "stroke-dasharray": "4 3" });
      const barra = s_("rect", { x: G.barre.x, y: y + 12, width: G.barre.w, height: G.barre.h, rx: 6, fill: C("ok") });
      barra.style.setProperty("transform-box", "fill-box");
      barra.style.setProperty("transform-origin", "0% 50%");
      barra.style.setProperty("transform", "scaleX(0)");
      const valore = tx({ x: G.barre.x_valore, y: y + 25, "font-size": PX.testo, "font-weight": 800, fill: C("ok", "testo") }, " ");
      const segno = s_("g", {});
      cam.append(forma, conta, s_("line", { x1: G.barre.x, x2: G.barre.x + G.barre.w, y1: y + 20, y2: y + 20, stroke: C("linea"), "stroke-width": 2 }), sagoma, barra, valore, agente, lucchetto, segno);
      return { forma, conta, agente, disco, lucchetto, lc, sagoma, barra, valore, segno, y };
    });
    V.totaleBox = s_("rect", { x: G.totale.x, y: G.totale.y, width: G.totale.w, height: G.totale.h, rx: 14, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 2 });
    const et = geometriaEtichette(sc).find((e) => e.id === "totale");
    V.totaleT = tx({ x: G.totale.x + 12, y: G.totale.y + 46, "font-size": PX.nome, "font-weight": 800, fill: C("ok", "testo") }, " ");
    V.totaleG = s_("g", {}, V.totaleBox, tx({ x: et.x, y: et.y, "font-size": et.px, "font-weight": 700, fill: C("inchiostro") }, et.testo), V.totaleT);
    cam.append(V.totaleG);
    V.pallini = s_("g", {});
    cam.append(V.pallini);
  })();

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const testoTotale = (calc, tot) => riempi(T.totale, { ore: numero(sc, tot), persone: numero(sc, arrotonda(tot / sc.parametri.ore_giornata_lavoro, 1)) });
  function disegnaNumeri(calc, mostra) {
    calc.stadi.forEach((x, i) => {
      const v = V.righe[i];
      v.conta.textContent = mostra ? riempi(T.lead_al_giorno, { n: x.lead }) : " ";
      v.barra.style.setProperty("transform", `scaleX(${mostra ? x.ore / calc.massimo : 0})`);
      v.sagoma.setAttribute("width", String(mostra && !s.dati_puliti ? (x.orePulite / calc.massimo) * G.barre.w : 0));
      v.valore.textContent = mostra ? riempi(T.ore_barra, { ore: numero(sc, x.ore) }) : " ";
    });
    V.totaleT.textContent = mostra ? testoTotale(calc, calc.totale) : " ";
  }
  function disegnaLucchetti(ids) {
    V.righe.forEach((v, i) => v.lucchetto.style.setProperty("opacity", ids.has(sc.stadi[i].id) ? "1" : "0"));
  }
  function aggiornaComandi() {
    const vis = new Set(s.modalita === "decidi" ? ["decidi"] : s.comandi);
    for (const k of COMANDI) zona[k].classList.toggle("nascosto", !vis.has(k));
    cVol.imposta(s.volume); cCosto.imposta(s.costo_errore);
    inDati.checked = s.dati_puliti;
    for (const [id, inp] of Object.entries(interruttori)) inp.checked = !!s.lucchetti[id];
  }
  function disegnaDestra() {
    const decidi = s.modalita === "decidi";
    const figli = [h("h3", {}, decidi ? E.titolo_decidi : E.titolo_destra)];
    if (decidi) {
      const v = s.verificato ? verifica(sc, s) : null;
      const tutto = !!v && mostrati >= v.totali;
      figli.push(h("div", { class: `esito-scheda ${tutto ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, tutto ? v.sintesi : T.nota_decidi)));
      if (v) figli.push(h("div", { class: "fc-casi" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: `fc-caso ${r.classe}` }, r.testo))));
    } else {
      const calc = calcola(sc, s);
      figli.push(h("div", { class: `esito-scheda ${pieno ? (s.dati_puliti ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, inCorsa ? E.in_corso : pieno ? testoTotale(calc, calc.totale) : E.in_attesa)));
      if (pieno && !s.dati_puliti) figli.push(h("p", {}, T.avviso_dati_sporchi));
      if (pieno) figli.push(h("p", { class: "fc-nota" }, riempi(T.nota_auto, { soglia: sc.parametri.soglia_lucchetto })));
    }
    figli.push(h("p", { class: "fc-nota" }, E.illustrativi));
    destra.replaceChildren(...figli);
  }
  function disegnaFermo() {
    inCorsa = false;
    if (primo) { primo.g.remove(); primo = null; }
    cam.style.removeProperty("opacity");
    const calc = calcola(sc, s);
    const decidi = s.modalita === "decidi";
    disegnaNumeri(calc, pieno && !decidi);
    lucchettiVisti = new Set(decidi ? sc.stadi.filter((x) => s.lucchetti[x.id]).map((x) => x.id) : pieno ? calc.stadi.filter((x) => x.lucchetto).map((x) => x.id) : []);
    disegnaLucchetti(lucchettiVisti);
    V.righe.forEach((v) => { v.segno.replaceChildren(); v.agente.style.setProperty("opacity", pieno || decidi ? "1" : "0.35"); });
    V.pallini.replaceChildren();
    V.totaleG.style.setProperty("opacity", decidi ? "0" : "1");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  async function caduta(calc) {
    const P = pallini(sc);
    const sporchi = !s.dati_puliti;
    const viaggi = P.map((fermata, k) => {
      const c = s_("circle", { r: G.pallino.r, fill: C(sporchi && k % 2 ? "avviso" : "dato", "testo"), stroke: C("carta"), "stroke-width": 1.5 });
      V.pallini.append(c);
      const [a, b, z] = percorsoPallino(k, fermata);
      const tr = kit.tracciato([{ linea: [a, b] }, { linea: [b, z] }]);
      R.posiziona(c, tr.inizio);
      return R.anima(c, kit.fotogrammiViaggio(tr), { durata: sc.tempi.ms_caduta + fermata * 120, ritardo: k * 60, curva: kit.CURVE.muove })
        .then((ok) => (ok ? R.anima(c, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }) : false));
    });
    const conti = calc.stadi.map((x, i) => R.contatore(V.righe[i].conta, 0, x.lead, { durata: sc.tempi.ms_caduta + i * 140, formatta: (n) => riempi(T.lead_al_giorno, { n }) }));
    const ok = await Promise.all([...viaggi, ...conti]);
    V.pallini.replaceChildren();
    return ok.every(Boolean);
  }
  async function agganciaEBarre(calc) {
    let tot = 0;
    for (let i = 0; i < calc.stadi.length; i++) {
      const x = calc.stadi[i];
      const v = V.righe[i];
      v.agente.style.setProperty("opacity", "1");
      if (!(await R.anima(v.agente, [{ transform: "translate(40px, 0px)", opacity: 0 }, { transform: "translate(0px, 0px)", opacity: 1 }], { durata: sc.tempi.ms_aggancio, curva: kit.CURVE.rimbalzo }))) return false;
      if (x.lucchetto) {
        lucchettiVisti.add(x.id);
        v.lucchetto.style.setProperty("opacity", "1");
        R.anima(v.lucchetto, [{ opacity: 0, transform: "translate(0px, -10px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
      }
      if (!s.dati_puliti) v.sagoma.setAttribute("width", String((x.orePulite / calc.massimo) * G.barre.w));
      const da = tot;
      tot = arrotonda(tot + x.ore, 1);
      const ok = await Promise.all([
        R.trasforma(v.barra, { transform: `scaleX(${x.ore / calc.massimo})` }, { durata: sc.tempi.ms_barre }),
        R.contatore(v.valore, 0, Math.round(x.ore * 10), { durata: sc.tempi.ms_barre, formatta: (n) => riempi(T.ore_barra, { ore: numero(sc, n / 10) }) }),
        R.contatore(V.totaleT, Math.round(da * 10), Math.round(tot * 10), { durata: sc.tempi.ms_barre, formatta: (n) => testoTotale(calc, n / 10) }),
      ]);
      if (!ok.every(Boolean)) return false;
    }
    V.totaleT.textContent = testoTotale(calc, calc.totale);
    return R.pulsa(V.totaleBox, { scala: 1.02 });
  }
  async function avvia() {
    R.annulla();
    pieno = false;
    disegnaFermo();
    inCorsa = true; disegnaDestra();
    const calc = calcola(sc, s);
    if (!(await caduta(calc))) return false;
    if (!(await agganciaEBarre(calc))) return false;
    inCorsa = false;
    pieno = true;
    disegnaDestra();
    return true;
  }
  /** Cambio di un comando a corsa gia' vista: le barre si trasformano dal valore di prima, i lucchetti scattano. */
  async function aggiorna(prima) {
    const calc = calcola(sc, s);
    const vecchio = calcola(sc, prima);
    disegnaNumeri(vecchio, true);
    const lavori = [];
    calc.stadi.forEach((x, i) => {
      const v = V.righe[i];
      lavori.push(R.trasforma(v.barra, { transform: `scaleX(${x.ore / calc.massimo})` }, { durata: sc.tempi.ms_barre }));
      lavori.push(R.contatore(v.valore, Math.round(vecchio.stadi[i].ore * 10), Math.round(x.ore * 10), { durata: sc.tempi.ms_barre, formatta: (n) => riempi(T.ore_barra, { ore: numero(sc, n / 10) }) }));
      lavori.push(R.contatore(v.conta, vecchio.stadi[i].lead, x.lead, { durata: sc.tempi.ms_barre, formatta: (n) => riempi(T.lead_al_giorno, { n }) }));
      v.sagoma.setAttribute("width", String(!s.dati_puliti ? (x.orePulite / calc.massimo) * G.barre.w : 0));
      if (x.lucchetto && !vecchio.stadi[i].lucchetto) { v.lucchetto.style.setProperty("opacity", "1"); lavori.push(R.anima(v.lucchetto, [{ opacity: 0, transform: "translate(0px, -12px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo })); }
      if (!x.lucchetto && vecchio.stadi[i].lucchetto) lavori.push(R.anima(v.lucchetto, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media }));
    });
    lavori.push(R.contatore(V.totaleT, Math.round(vecchio.totale * 10), Math.round(calc.totale * 10), { durata: sc.tempi.ms_barre, formatta: (n) => testoTotale(calc, n / 10) }));
    const ok = await Promise.all(lavori);
    disegnaDestra();
    return ok.every(Boolean);
  }
  function apriScheda(i) {
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const st = sc.stadi[i];
    const calc = calcola(sc, s);
    const lucch = s.modalita === "decidi" ? !!s.lucchetti[st.id] : calc.stadi[i].lucchetto;
    const v = V.righe[i];
    const a = { x: 24, y: 40, w: 552, h: 292 };
    primo = R.primoPiano(S.sopra, {
      da: { x: G.agente_x - G.r, y: v.y + 6, w: 2 * G.r, h: 2 * G.r }, a, ruolo: "agente", sfondo: [cam],
      costruisci: (g, b) => {
        let y = b.y + 32;
        g.append(tx({ x: b.x + 18, y, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C("agente", "testo") }, `${E.titolo_scheda} · ${st.nome}`));
        y += 26;
        const riga = (titolo, testo, ruolo = "inchiostro") => {
          const righe = kit.aCapoPx(`${titolo}: ${testo}`, PX.testo, b.w - 36);
          g.append(tx({ x: b.x + 18, y, "font-size": PX.testo, fill: C(ruolo, "testo") }, righe));
          y += righe.length * 18 + 8;
        };
        riga(E.compito, st.compito);
        riga(E.input, st.input);
        riga(E.output, st.output);
        riga(E.controllo_umano, lucch ? E.si : E.no, lucch ? "avviso" : "ok");
        riga(E.attenzione, st.cautela, "tenue");
        g.append(tx({ x: b.x + b.w - 18, y: b.y + b.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriScheda(i));
  }

  // ------------------------------------------------ «Decidi tu»
  function metti(id, si) {
    const lucchetti = { ...s.lucchetti };
    if (si) lucchetti[id] = true; else delete lucchetti[id];
    s.lucchetti = lucchetti;
    s.verificato = false;
    mostrati = Infinity;
    const i = sc.stadi.findIndex((x) => x.id === id);
    const v = V.righe[i];
    V.righe.forEach((r) => r.segno.replaceChildren());
    disegnaDestra();
    if (si) { v.lucchetto.style.setProperty("opacity", "1"); return R.anima(v.lucchetto, [{ opacity: 0, transform: "translate(0px, -12px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }); }
    return R.anima(v.lucchetto, [{ opacity: 1 }, { opacity: 0 }], { durata: D.breve });
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    mostrati = 0;
    disegnaFermo();
    const v = verifica(sc, s);
    for (let i = 0; i < v.righe.length; i++) {
      const r = v.righe[i];
      const ruolo = r.classe === "ok" ? "ok" : "errore";
      const riga = V.righe[i];
      const g = s_("g", { transform: `translate(${G.lucchetto_x + 30},${riga.y + 20})` });
      g.append(s_("circle", { r: 10, fill: C(ruolo, "testo") }), s_("path", { d: SEGNO[ruolo === "ok" ? "ok" : "no"], stroke: C("carta"), "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" }));
      riga.segno.replaceChildren(g);
      riga.disco.style.setProperty("stroke", C(ruolo, "testo"));
      if (!(await R.anima(g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
      if (ruolo === "errore") await R.scuoti(riga.lucchetto.style.opacity === "1" ? riga.lucchetto : riga.agente); else await R.pulsa(riga.disco, { scala: 1.15 });
      mostrati = i + 1;
      disegnaDestra();
    }
    mostrati = Infinity;
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  function cambia(diff) {
    R.annulla();
    const prima = { ...s };
    Object.assign(s, diff);
    if (!pieno) return avvia();
    disegnaFermo();
    return aggiorna(prima);
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!MODALITA.includes(nuovo.modalita)) throw new Error(`stato_animazione: modalita sconosciuta «${nuovo.modalita}»`);
    for (const [k, c] of [["volume", sc.volume], ["costo_errore", sc.costo_errore]]) if (!(nuovo[k] >= c.min && nuovo[k] <= c.max)) throw new Error(`stato_animazione: ${k} fuori dai limiti`);
    if (typeof nuovo.dati_puliti !== "boolean" || typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: dati_puliti e verificato devono essere booleani");
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((c) => !COMANDI.includes(c))) throw new Error("stato_animazione: comandi non validi");
    for (const id of Object.keys(nuovo.lucchetti || {})) if (!sc.stadi.some((x) => x.id === id)) throw new Error(`stato_animazione: stadio sconosciuto «${id}»`);
    R.annulla();
    Object.assign(s, nuovo, { lucchetti: { ...(nuovo.lucchetti || {}) }, comandi: [...nuovo.comandi] });
    pieno = false;
    mostrati = Infinity;
    disegnaFermo();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, calcola: () => calcola(sc, s), verifica: () => verifica(sc, s), regia: R, avvia, controlla },
  };
}
