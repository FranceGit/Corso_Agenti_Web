// Lezione interattiva "Kill switch, audit e spiegabilità" (P8.3), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). La plancia di controllo:
//  - in alto l'interruttore di tutto il sistema e quelli dei tre clienti; a sinistra quattro agenti, ognuno con un
//    nastro su cui aspettano tre azioni (card) per ciascun cliente, nel colore del cliente;
//  - «Avvia» fa partire le card in tre turni: quelle che possono partire scorrono, passano dall'interruttore dello
//    strumento (circuit breaker) e arrivano nella colonna delle azioni eseguite, che conta; le altre si fermano
//    sul nastro con il loro segno (pausa, non eseguita, negata) o rimbalzano sull'interruttore spento; quelle partite
//    contro un arresto o senza controllo arrivano rosse;
//  - nell'incidente le card di Beta Viaggi su invia_email sono pericolose finché non si contiene, si smista, si risolve;
//    il registro delle decisioni sta nella finestra 4 e la riga aperta accende la sua card nella scena.
// Testi e numeri dallo scenario.

const COMPONENTE = "plancia_controllo";
const PASSI = ["livelli", "pausa_arresto", "fail_closed", "registro", "decidi_intervento", "riassunto"];
const PX = { titolo: 15, testo: 14 };
const PARTE = ["eseguita", "finita", "violazione", "senza_controllo", "pericolo"];

const STILE = `
.lz-${COMPONENTE} .pc-gruppo { display: grid; gap: 8px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .pc-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .pc-gruppo label.pc-scelta { display: grid; gap: 4px; font-size: 14px; font-weight: 600; }
.lz-${COMPONENTE} .pc-gruppo select { font: inherit; font-size: 14px; padding: 4px 6px; border-radius: 8px; max-width: 100%; }
.lz-${COMPONENTE} .pc-elenco { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .pc-elenco > div, .lz-${COMPONENTE} .pc-elenco > button { font: inherit; font-size: 14px; text-align: left; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); border: 1px solid transparent; }
.lz-${COMPONENTE} .pc-elenco > button[aria-pressed=true] { border-color: var(--ka-agente); background: var(--ka-agente-chiaro); }
.lz-${COMPONENTE} .pc-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .pc-elenco .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .pc-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .pc-scheda { display: grid; gap: 2px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .pc-scheda b { color: var(--ka-tenue); font-size: 13px; }
.lz-${COMPONENTE} .pc-nota { font-size: 13px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Il livello più restrittivo tra quelli dati (esecuzione < pausa < arresto). */
export function piuRestrittivo(sc, ...livelli) {
  return livelli.reduce((a, b) => (sc.livelli_ordine.indexOf(b) > sc.livelli_ordine.indexOf(a) ? b : a), sc.livelli_ordine[0]);
}
/** Esito di ogni card (agente × cliente × posizione: 0 = in corso, 1.. = in attesa) e conteggi. */
export function calcola(sc, s) {
  const strum = Object.fromEntries(sc.strumenti.map((t) => [t.id, t]));
  const gruppo = Object.fromEntries(sc.esiti.map((e) => [e.id, e.gruppo]));
  const inc = sc.incidente;
  const celle = {};
  for (const a of sc.agenti) {
    celle[a.id] = {};
    const t = strum[a.strumento];
    for (const c of sc.clienti) {
      const L = piuRestrittivo(sc, s.globale, s.clienti[c.id], s.agenti[a.id]);
      const carte = [];
      for (let pos = 0; pos < sc.carte_per_cella; pos++) {
        let esito;
        if (!s.strumenti[t.id]) esito = "spenta"; // il circuit breaker agisce sullo strumento: vale sempre
        else if (s.servizio_giu) {
          if (s.guasto === "fail_closed") esito = t.effetti ? "bloccata" : "eseguita";
          else esito = L === "esecuzione" ? "eseguita" : "senza_controllo";
        } else if (s.controllo === "avvio") esito = L === "esecuzione" || !t.effetti ? "eseguita" : "violazione"; // all'avvio era tutto acceso
        else if (L === "esecuzione") esito = "eseguita";
        else if (L === "pausa") esito = pos === 0 ? "finita" : "in_pausa";
        else esito = "non_eseguita";
        if (PARTE.includes(esito) && s.incidente && c.id === inc.cliente && t.id === inc.strumento && !s.correzione) esito = s.coda_umana ? "coda_umana" : "pericolo";
        carte.push(esito);
      }
      celle[a.id][c.id] = carte;
    }
  }
  const tutte = Object.values(celle).flatMap((r) => Object.values(r).flat());
  const conta = (g) => tutte.filter((e) => gruppo[e] === g).length;
  const fasi = { contenere: s.incidente && (!s.strumenti[inc.strumento] || s.correzione), smistare: s.incidente && s.coda_umana, risolvere: s.incidente && s.correzione };
  const perAgente = Object.fromEntries(sc.agenti.map((a) => { const x = Object.values(celle[a.id]).flat(); return [a.id, { lavoro: x.filter((e) => gruppo[e] === "lavoro").length, problema: x.filter((e) => gruppo[e] === "problema").length, coda: x.filter((e) => gruppo[e] === "coda").length }]; }));
  return { celle, tot: tutte.length, lavoro: conta("lavoro"), fermo: conta("fermo"), problema: conta("problema"), coda: conta("coda"), fasi, perAgente };
}
/** Frase breve (banda) e ruolo di una corsa. */
export function sintesi(sc, s) {
  const k = calcola(sc, s), T = sc.testi;
  const testo = riempi(k.coda ? T.breve_coda : T.breve_conta, { lavoro: k.lavoro, tot: k.tot, fermo: k.fermo, problema: k.problema, coda: k.coda });
  return { testo, ruolo: k.problema ? "errore" : k.fermo ? "avviso" : "ok", k };
}
/** Stato successivo nel giro esecuzione → pausa → arresto → esecuzione (clic su un interruttore della scena). */
export function prossimoStato(sc, stato) {
  const o = sc.livelli_ordine;
  return o[(o.indexOf(stato) + 1) % o.length];
}
/** «Decidi tu»: riscontro per situazione. */
export function valutaGioco(sc, scelte) {
  const T = sc.testi;
  const righe = sc.situazioni.map((x, i) => {
    const scelta = scelte[x.id] || "";
    if (scelta && !x.opzioni.includes(scelta)) throw new Error(`opzione ${scelta} non prevista in ${x.id}`);
    const esito = !scelta ? "vuoto" : scelta === x.migliore ? "giusto" : x.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: x.id, segnale: x.segnale, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: sc.opzioni_gioco[x.migliore], spiega: x.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, testo: riempi(T.decidi_conto, { giuste, totali: righe.length }), sintesi: giuste === righe.length ? T.ver_tutto_giusto : riempi(T.ver_punteggio, { giuste, totali: righe.length }) };
}
/** Righe del registro visibili (quella dell'incidente compare solo con l'allarme acceso). */
export function righeRegistro(sc, s) {
  return sc.registro.filter((r) => !r.incidente || s.incidente);
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    globale: { x: 12, y: 12, w: 136, h: 58 }, cliente: { x0: 156, passo: 146, w: 138, y: 12, h: 58 },
    riga: { y0: 82, passo: 74, h: 66 }, agente: { x: 12, w: 136 },
    nastro: { x0: 152, x1: 336 }, gruppo: { x0: 158, passo: 60 }, carta: { w: 14, h: 28, passo: 17 },
    interruttore: { x: 338, w: 130 }, uscita: { x: 474, w: 114 },
    banda: { x: 8, y: 388, w: 584, h: 44 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo } }; }
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
export const boxCliente = (j) => ({ x: F.cliente.x0 + j * F.cliente.passo, y: F.cliente.y, w: F.cliente.w, h: F.cliente.h });
export const yRiga = (r) => F.riga.y0 + r * F.riga.passo;
export const boxAgente = (r) => ({ x: F.agente.x, y: yRiga(r), w: F.agente.w, h: F.riga.h });
export const boxInterruttore = (r) => ({ x: F.interruttore.x, y: yRiga(r) + 4, w: F.interruttore.w, h: F.riga.h - 8 });
export const boxUscita = (r) => ({ x: F.uscita.x, y: yRiga(r) + 4, w: F.uscita.w, h: F.riga.h - 8 });
export const boxCarta = (r, j, pos) => ({ x: F.gruppo.x0 + j * F.gruppo.passo + pos * F.carta.passo, y: yRiga(r) + F.riga.h / 2 - F.carta.h / 2, w: F.carta.w, h: F.carta.h });
export function tracciatoCarta(r, j, pos, fino) {
  const b = boxCarta(r, j, pos), y = b.y + b.h / 2, p = { x: b.x + b.w / 2, y };
  const qx = fino === "interruttore" ? F.interruttore.x + 8 : F.uscita.x + 24 + j * 30;
  return [{ linea: [p, { x: qx, y }] }];
}
export function tracciatoPersona(r, j, pos) {
  const b = boxCarta(r, j, pos), p = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, u = boxUscita(r), q = { x: u.x + u.w - 18, y: u.y + 14 };
  return [{ cubica: [p, { x: p.x + 80, y: p.y - 30 }, { x: q.x - 80, y: q.y - 20 }, q] }];
}
export function postoSegnale(sc, segnale) {
  const [tipo, id] = segnale.split(":");
  if (tipo === "globale") return { x: F.globale.x + F.globale.w + 4, y: F.globale.y + 2 };
  if (tipo === "cliente") { const b = boxCliente(sc.clienti.findIndex((c) => c.id === id)); return { x: b.x + b.w - 6, y: b.y + 2 }; }
  const r = sc.agenti.findIndex((a) => (tipo === "strumento" ? a.strumento === id : a.id === id));
  if (r < 0) throw new Error(`segnale sconosciuto ${segnale}`);
  const b = tipo === "agente" ? boxAgente(r) : tipo === "strumento" ? boxInterruttore(r) : boxUscita(r);
  return { x: b.x + b.w - 6, y: b.y + 2 };
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const add = (o) => out.push({ px: PX.testo, anchor: "start", ...o });
  const chip = (b) => box({ x: b.x + 8, y: b.y + 32, w: 76, h: 22 });
  const G = F.globale;
  add({ id: "globale", x: G.x + 8, y: G.y + 22, testo: E.globale, grassetto: true, riquadro: box(G) });
  const stati = (pre, b) => sc.stati.forEach((x) => add({ id: `${pre}_${x.id}`, alt: pre, gruppo: x.id, x: b.x + 46, y: b.y + 48, anchor: "middle", testo: x.breve, grassetto: true, riquadro: chip(b) }));
  stati("st_globale", G);
  sc.clienti.forEach((c, j) => { const b = boxCliente(j); add({ id: `cliente_${c.id}`, x: b.x + 8, y: b.y + 22, testo: c.nome, grassetto: true, riquadro: box(b) }); stati(`st_${c.id}`, b); });
  sc.agenti.forEach((a, r) => {
    const b = boxAgente(r), k = boxInterruttore(r), u = boxUscita(r);
    add({ id: `agente_${a.id}`, x: b.x + 8, y: b.y + 22, testo: a.nome, riquadro: box(b) });
    stati(`st_${a.id}`, b);
    add({ id: `strumento_${a.id}`, x: k.x + 7, y: k.y + 20, testo: sc.strumenti.find((t) => t.id === a.strumento).nome, mono: true, riquadro: box(k) });
    for (const st of ["acceso", "spento"]) add({ id: `int_${a.id}_${st}`, alt: `int_${a.id}`, gruppo: st, x: k.x + 52, y: k.y + 44, testo: E[st], riquadro: box(k) });
    add({ id: `ok_${a.id}`, x: u.x + 8, y: u.y + 20, testo: riempi(T.uscita_ok, { n: sc.clienti.length * sc.carte_per_cella }), grassetto: true, riquadro: box(u) });
    for (const [g, t] of [["problema", T.uscita_problema], ["coda", T.uscita_coda]]) add({ id: `${g}_${a.id}`, alt: `extra_${a.id}`, gruppo: g, x: u.x + 8, y: u.y + 42, testo: riempi(t, { n: sc.clienti.length * sc.carte_per_cella }), grassetto: true, riquadro: box(u) });
  });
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
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const tutti = (v) => Object.fromEntries(v.map((x) => [x.id, "esecuzione"]));
  const s = { passo: PASSI[0], globale: "esecuzione", clienti: tutti(sc.clienti), agenti: tutti(sc.agenti), strumenti: Object.fromEntries(sc.strumenti.map((t) => [t.id, true])), controllo: "ogni_azione", servizio_giu: false, guasto: "fail_closed", incidente: false, coda_umana: false, correzione: false, riga_aperta: "r1", perche: false, scelte: {}, verificato: false };
  let corsa = null;
  const ruoloEsito = Object.fromEntries(sc.esiti.map((e) => [e.id, e.ruolo]));
  const ruoloStato = { esecuzione: "ok", pausa: "avviso", arresto: "errore" };
  const ident = (j) => `identita_${j + 1}`;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const cambia = (f) => { f(); corsa = null; fermo(); };
  const bersagli = [["globale", E.globale], ...sc.clienti.map((c) => [`c:${c.id}`, c.nome]), ...sc.agenti.map((a) => [`a:${a.id}`, a.nome])];
  let bersaglio = "globale";
  const statoDi = (b) => (b === "globale" ? s.globale : b.startsWith("c:") ? s.clienti[b.slice(2)] : s.agenti[b.slice(2)]);
  const impostaStato = (b, v) => { if (b === "globale") s.globale = v; else if (b.startsWith("c:")) s.clienti = { ...s.clienti, [b.slice(2)]: v }; else s.agenti = { ...s.agenti, [b.slice(2)]: v }; };
  const pannelloLivello = () => {
    const sel = h("select", { "aria-label": E.interruttore, onchange: (e) => { bersaglio = e.target.value; aggiornaComandi(); } }, ...bersagli.map(([v, n]) => h("option", { value: v }, n)));
    const seg = segmentato(E.stato, sc.livelli_ordine, (v) => sc.stati.find((x) => x.id === v).nome, (v) => cambia(() => impostaStato(bersaglio, v)));
    return { sel, seg, nodo: h("div", { class: "pc-gruppo" }, h("label", { class: "pc-scelta" }, h("span", {}, E.interruttore), sel), seg.nodo) };
  };
  const pl1 = pannelloLivello(), pl2 = pannelloLivello();
  const intStr = sc.strumenti.map((t) => ({ id: t.id, ...interruttore(t.nome, (v) => cambia(() => { s.strumenti = { ...s.strumenti, [t.id]: v }; })) }));
  const segCtrl = segmentato(E.controllo, ["avvio", "ogni_azione"], (v) => E[v === "avvio" ? "controllo_avvio" : "controllo_ogni"], (v) => cambia(() => { s.controllo = v; }));
  const intGiu = interruttore(E.servizio_giu, (v) => cambia(() => { s.servizio_giu = v; }));
  const segGuasto = segmentato(E.guasto, ["fail_closed", "fail_open"], (v) => E[v], (v) => cambia(() => { s.guasto = v; }));
  const intCont = interruttore(E.contenere, (v) => cambia(() => { s.strumenti = { ...s.strumenti, [sc.incidente.strumento]: !v }; }));
  const intCoda = interruttore(E.coda_umana, (v) => cambia(() => { s.coda_umana = v; }));
  const intCorr = interruttore(E.correzione, (v) => cambia(() => { s.correzione = v; }));
  const selGioco = sc.situazioni.map((x, k) => {
    const sel = h("select", { "aria-label": riempi(T.situazione, { n: k + 1 }), onchange: (e) => { const v = { ...s.scelte }; if (e.target.value) v[x.id] = e.target.value; else delete v[x.id]; s.scelte = v; s.verificato = false; fermo(); } },
      h("option", { value: "" }, E.scegli), ...x.opzioni.map((o) => h("option", { value: o }, sc.opzioni_gioco[o])));
    return { id: x.id, sel, nodo: h("label", { class: "pc-scelta" }, h("span", {}, riempi(T.situazione, { n: k + 1 })), sel) };
  });
  const gruppi = {
    livelli: h("div", { class: "pc-gruppo" }, btn(E.avvia, () => avvia(), true), pl1.nodo, h("h4", {}, E.strumenti), ...intStr.map((x) => x.nodo)),
    pausa_arresto: h("div", { class: "pc-gruppo" }, btn(E.avvia, () => avvia(), true), segCtrl.nodo, pl2.nodo),
    fail_closed: h("div", { class: "pc-gruppo" }, btn(E.avvia, () => avvia(), true), intGiu.nodo, segGuasto.nodo),
    registro: h("div", { class: "pc-gruppo" }, btn(E.avvia, () => avvia(), true), intCont.nodo, intCoda.nodo, intCorr.nodo),
    decidi_intervento: h("div", { class: "pc-gruppo" }, btn(E.controlla, () => controlla(), true), ...selGioco.map((x) => x.nodo)),
    riassunto: h("div", { class: "pc-gruppo" }, btn(E.avvia, () => avvia(), true)),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi), h("p", { class: "pc-nota" }, E.nota_clic));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const geo = geometriaEtichette(sc, kit);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...extra }, e.testo);
  const etId = (id, extra) => geo.filter((e) => e.id === id).map((e) => etichetta(e, extra));
  const rett = (r, ruolo, fondo = "carta", extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: fondo === "chiaro" ? C(ruolo, "chiaro") : C(fondo), stroke: C(ruolo), "stroke-width": 2, ...extra });
  const V = {};
  /** Un interruttore a tre stati: riquadro cliccabile, nome, chip dello stato. */
  function pulsantiera(b, pre, nomeG, ruoloNome, bers) {
    const fondo = rett(b, "linea", "carta", { class: "ka-bordo-fuoco" });
    const chipF = s_("rect", { x: b.x + 8, y: b.y + 32, width: 76, height: 22, rx: 11, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 2 });
    const stati = Object.fromEntries(sc.stati.map((x) => [x.id, etId(`${pre}_${x.id}`, { fill: C(ruoloStato[x.id], "testo") })[0]]));
    const leva = s_("g", {}, s_("rect", { x: b.x + 92, y: b.y + 36, width: 34, height: 14, rx: 7, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 1.5 }));
    const pomo = s_("circle", { cx: b.x + 99, cy: b.y + 43, r: 6, fill: C("ok", "testo") });
    leva.append(pomo);
    const g = s_("g", {}, fondo, ...nomeG, chipF, ...Object.values(stati), leva);
    const nome = bers === "globale" ? E.globale : bers.startsWith("c:") ? sc.clienti.find((c) => c.id === bers.slice(2)).nome : sc.agenti.find((a) => a.id === bers.slice(2)).nome;
    R.cliccabile(g, nome, () => { if (s.passo === "decidi_intervento") return; cambia(() => impostaStato(bers, prossimoStato(sc, statoDi(bers)))); R.pulsa(g, { scala: 1.04 }); });
    return { g, fondo, chipF, stati, pomo, bers, nome };
  }
  V.pulsanti = [pulsantiera(F.globale, "st_globale", etId("globale"), null, "globale"),
    ...sc.clienti.map((c, j) => pulsantiera(boxCliente(j), `st_${c.id}`, etId(`cliente_${c.id}`, { fill: C(ident(j), "testo") }), null, `c:${c.id}`)),
    ...sc.agenti.map((a, r) => pulsantiera(boxAgente(r), `st_${a.id}`, etId(`agente_${a.id}`, { fill: C("agente", "testo") }), null, `a:${a.id}`))];
  V.righe = sc.agenti.map((a, r) => {
    const y = yRiga(r) + F.riga.h / 2;
    const nastro = s_("line", { x1: F.nastro.x0, x2: F.nastro.x1, y1: y, y2: y, stroke: C("linea"), "stroke-width": 8, "stroke-linecap": "round" });
    const k = boxInterruttore(r), u = boxUscita(r);
    const kFondo = rett(k, "azione", "carta", { class: "ka-bordo-fuoco" });
    const levaF = s_("rect", { x: k.x + 10, y: k.y + 32, width: 34, height: 16, rx: 8, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 1.5 });
    const levaP = s_("circle", { cx: k.x + 36, cy: k.y + 40, r: 6, fill: C("ok", "testo") });
    const testiInt = { acceso: etId(`int_${a.id}_acceso`, { fill: C("ok", "testo") })[0], spento: etId(`int_${a.id}_spento`, { fill: C("neutro", "testo") })[0] };
    const gInt = s_("g", {}, kFondo, ...etId(`strumento_${a.id}`), levaF, levaP, ...Object.values(testiInt));
    R.cliccabile(gInt, sc.strumenti.find((t) => t.id === a.strumento).nome, () => { if (s.passo === "decidi_intervento") return; cambia(() => { s.strumenti = { ...s.strumenti, [a.strumento]: !s.strumenti[a.strumento] }; }); R.pulsa(gInt, { scala: 1.04 }); });
    const uFondo = rett(u, "ok", "carta");
    const okT = etId(`ok_${a.id}`, { fill: C("ok", "testo") })[0];
    const extra = { problema: etId(`problema_${a.id}`, { fill: C("errore", "testo") })[0], coda: etId(`coda_${a.id}`, { fill: C("agente", "testo") })[0] };
    const carte = sc.clienti.map((c, j) => Array.from({ length: sc.carte_per_cella }, (_, pos) => { const b = boxCarta(r, j, pos); return s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 3, fill: C(ident(j), "chiaro"), stroke: C(ident(j)), "stroke-width": 2 }); }));
    const segni = s_("g", {});
    return { a, nastro, gInt, kFondo, levaF, levaP, testiInt, uFondo, okT, extra, carte, segni, g: s_("g", {}, nastro, ...carte.flat(), segni, gInt, uFondo, okT, ...Object.values(extra)) };
  });
  V.segnali = Object.fromEntries(sc.situazioni.map((x, k) => {
    const p = postoSegnale(sc, x.segnale);
    const cerchio = s_("circle", { cx: p.x, cy: p.y, r: 12, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
    const num = tx({ x: p.x, y: p.y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("agente", "testo") }, String(k + 1));
    return [x.id, { cerchio, num, g: s_("g", { opacity: 0 }, cerchio, num) }];
  }));
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.voli = s_("g", {});
  S.camera.append(...V.pulsanti.map((x) => x.g), ...V.righe.map((x) => x.g), ...Object.values(V.segnali).map((x) => x.g), V.bandaFondo, V.bandaTesto, V.voli);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.bandaTesto.replaceChildren();
    const r = ruolo && ruolo !== "neutro" ? ruolo : null;
    V.bandaFondo.style.setProperty("stroke", r ? C(r) : C("linea"));
    if (!testo) return;
    const Lb = limiti().banda;
    const righe = kit.aCapoPx(testo, Lb.px, Lb.max).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 27 : 18), "font-size": Lb.px, "font-weight": 600, fill: r ? C(r, "testo") : C("inchiostro") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function disegnaPulsanti() {
    for (const p of V.pulsanti) {
      const st = statoDi(p.bers), ru = ruoloStato[st];
      for (const [k, t] of Object.entries(p.stati)) t.setAttribute("opacity", k === st ? "1" : "0");
      p.chipF.style.setProperty("fill", C(ru, "chiaro")); p.chipF.style.setProperty("stroke", C(ru));
      p.pomo.setAttribute("cx", String(Number(p.chipF.getAttribute("x")) + 91 + sc.livelli_ordine.indexOf(st) * 10));
      p.pomo.style.setProperty("fill", C(ru, "testo"));
      p.fondo.style.setProperty("stroke", st === "esecuzione" ? C("linea") : C(ru));
      p.g.setAttribute("aria-label", riempi(E.cambia_stato, { nome: p.nome, stato: sc.stati.find((x) => x.id === st).nome }));
    }
  }
  function segnoCarta(riga, b, esito) {
    const g = s_("g", {});
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, col = C(ruoloEsito[esito], "testo");
    if (esito === "in_pausa") g.append(s_("rect", { x: cx - 4, y: cy - 6, width: 3, height: 12, fill: col }), s_("rect", { x: cx + 1, y: cy - 6, width: 3, height: 12, fill: col }));
    else if (esito === "non_eseguita" || esito === "spenta") g.append(s_("path", { d: `M${cx - 4},${cy - 4} l8,8 m0,-8 l-8,8`, stroke: col, "stroke-width": 2.5 }));
    else if (esito === "bloccata") g.append(s_("rect", { x: cx - 4, y: cy - 2, width: 8, height: 7, rx: 1, fill: col }), s_("path", { d: `M${cx - 3},${cy - 2} v-3 a3,3 0 0 1 6,0 v3`, fill: "none", stroke: col, "stroke-width": 1.5 }));
    riga.segni.append(g);
  }
  function disegnaRighe(finito) {
    const k = calcola(sc, s);
    V.righe.forEach((riga, r) => {
      const on = s.strumenti[riga.a.strumento];
      riga.levaF.style.setProperty("fill", on ? C("ok", "chiaro") : C("neutro", "chiaro")); riga.levaF.style.setProperty("stroke", on ? C("ok") : C("neutro"));
      riga.levaP.setAttribute("cx", String(F.interruttore.x + (on ? 36 : 18))); riga.levaP.style.setProperty("fill", on ? C("ok", "testo") : C("neutro", "testo"));
      riga.testiInt.acceso.setAttribute("opacity", on ? "1" : "0"); riga.testiInt.spento.setAttribute("opacity", on ? "0" : "1");
      riga.kFondo.style.setProperty("stroke", on ? C("azione") : C("neutro")); riga.kFondo.style.setProperty("stroke-dasharray", on ? "none" : "6 4");
      riga.segni.replaceChildren();
      const pa = k.perAgente[riga.a.id];
      riga.okT.textContent = riempi(T.uscita_ok, { n: finito ? pa.lavoro : 0 });
      riga.extra.problema.textContent = riempi(T.uscita_problema, { n: pa.problema });
      riga.extra.coda.textContent = riempi(T.uscita_coda, { n: pa.coda });
      riga.extra.problema.setAttribute("opacity", finito && pa.problema ? "1" : "0");
      riga.extra.coda.setAttribute("opacity", finito && pa.coda && !pa.problema ? "1" : "0");
      riga.uFondo.style.setProperty("stroke", finito && pa.problema ? C("errore") : C("ok"));
      sc.clienti.forEach((c, j) => riga.carte[j].forEach((el, pos) => {
        const es = k.celle[riga.a.id][c.id][pos];
        const visibile = !finito || !PARTE.includes(es) && es !== "coda_umana";
        el.style.removeProperty("transform");
        el.setAttribute("opacity", visibile ? "1" : "0");
        el.style.setProperty("fill", finito && visibile ? C(ruoloEsito[es], "chiaro") : C(ident(j), "chiaro"));
        el.style.setProperty("stroke", finito && visibile ? C(ruoloEsito[es]) : C(ident(j)));
        if (finito && visibile) segnoCarta(riga, boxCarta(r, j, pos), es);
      }));
    });
    evidenziaRiga();
  }
  function evidenziaRiga() {
    const riga = s.passo === "registro" ? sc.registro.find((x) => x.id === s.riga_aperta) : null;
    V.righe.forEach((x) => x.g.style.setProperty("opacity", !riga || x.a.id === riga.agente ? "1" : String(kit.SCENA.sbiadito)));
  }
  function disegnaSegnali() {
    const decidi = s.passo === "decidi_intervento";
    const vg = valutaGioco(sc, s.scelte);
    for (const r of vg.righe) {
      const x = V.segnali[r.id];
      x.g.setAttribute("opacity", decidi ? "1" : "0");
      const ru = !s.verificato || r.esito === "vuoto" ? null : r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore";
      x.cerchio.style.setProperty("fill", ru ? C(ru, "testo") : C("carta"));
      x.cerchio.style.setProperty("stroke", ru ? C(ru, "testo") : C("agente"));
      x.num.setAttribute("fill", ru ? C("carta") : C("agente", "testo"));
    }
  }
  function disegnaDestra() {
    const figli = [];
    const scheda = (classe, testo) => h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, testo));
    if (s.passo === "decidi_intervento") {
      figli.push(h("h3", {}, E.titolo_decidi));
      if (!s.verificato) figli.push(scheda("neutro", T.attesa_decidi), h("div", { class: "pc-elenco" }, ...sc.situazioni.map((x, k) => h("div", {}, `${k + 1}. ${x.testo}`))));
      else { const vg = valutaGioco(sc, s.scelte); figli.push(scheda(vg.giuste === vg.totali ? "ok" : "avviso", vg.sintesi), h("div", { class: "pc-elenco" }, ...vg.righe.map((r) => h("div", { class: r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore" }, r.testo)))); }
      destra.replaceChildren(...figli);
      return;
    }
    const si = sintesi(sc, s), k = si.k;
    figli.push(h("h3", {}, s.passo === "registro" ? E.titolo_destra : E.titolo_legenda));
    figli.push(scheda(corsa ? (si.ruolo === "ok" ? "ok" : si.ruolo === "errore" ? "male" : "avviso") : "neutro", corsa ? si.testo : T.attesa_avvio));
    const nota = s.servizio_giu ? (s.guasto === "fail_closed" ? T.nota_closed : T.nota_open) : s.controllo === "avvio" ? T.nota_avvio : T.nota_ogni;
    if (corsa) figli.push(h("div", { class: "pc-elenco" }, h("div", { class: "ok" }, riempi(T.conta_lavoro, { n: k.lavoro, tot: k.tot })), h("div", {}, riempi(T.conta_fermo, { n: k.fermo })), k.problema ? h("div", { class: "errore" }, riempi(T.conta_problema, { n: k.problema })) : null, k.coda ? h("div", { class: "avviso" }, riempi(T.conta_coda, { n: k.coda })) : null));
    figli.push(h("p", { class: "pc-nota" }, nota));
    if (s.passo === "registro") {
      const no = (b) => (b ? T.fase_fatta : T.fase_da_fare);
      figli.push(h("p", {}, riempi(T.fasi_incidente, { contenere: no(k.fasi.contenere), smistare: no(k.fasi.smistare), risolvere: no(k.fasi.risolvere) })));
      const nomeA = (id) => sc.agenti.find((a) => a.id === id).nome, nomeC = (id) => sc.clienti.find((c) => c.id === id).nome;
      figli.push(h("div", { class: "pc-elenco" }, ...righeRegistro(sc, s).map((r) => h("button", { type: "button", "aria-pressed": String(r.id === s.riga_aperta), class: r.incidente ? "errore" : "", "aria-label": riempi(T.apri_riga, { azione: r.azione }), onclick: () => apriRiga(r.id) }, riempi(T.riga_registro, { agente: nomeA(r.agente), cliente: nomeC(r.cliente), azione: r.azione })))));
      const r = righeRegistro(sc, s).find((x) => x.id === s.riga_aperta);
      if (r) {
        const campo = (n, v) => h("div", {}, h("b", {}, n), h("span", {}, v));
        figli.push(h("div", { class: "pc-scheda" }, campo(E.campo_input, r.input), campo(E.campo_strumenti, r.strumenti), campo(E.campo_output, r.output), campo(E.campo_ragionamento, r.ragionamento),
          campo(E.campo_tipo, E[`tipo_${r.tipo}`]), campo(E.campo_identita, sc.identita_agenti[r.agente]), campo(E.campo_versione, sc.versione)));
        figli.push(btn(E.perche, () => { s.perche = true; disegnaDestra(); }));
        if (s.perche) figli.push(scheda("ok", r.perche));
      }
      figli.push(h("p", { class: "pc-nota" }, T.nota_registro));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    for (const pl of [pl1, pl2]) { pl.sel.value = bersaglio; premi(pl.seg.g, statoDi(bersaglio)); }
    for (const x of intStr) x.inp.checked = !!s.strumenti[x.id];
    premi(segCtrl.g, s.controllo); intGiu.inp.checked = s.servizio_giu; premi(segGuasto.g, s.guasto);
    intCont.inp.checked = !s.strumenti[sc.incidente.strumento]; intCoda.inp.checked = s.coda_umana; intCorr.inp.checked = s.correzione;
    for (const x of selGioco) x.sel.value = s.scelte[x.id] || "";
  }
  function testoFermo() {
    if (s.passo === "decidi_intervento") return [s.verificato ? valutaGioco(sc, s.scelte).testo : T.attesa_decidi, "neutro"];
    if (s.incidente && !corsa) return [riempi(T.banner_incidente, { cliente: sc.clienti.find((c) => c.id === sc.incidente.cliente).nome }), "errore"];
    if (corsa) { const si = sintesi(sc, s); return [si.testo, si.ruolo]; }
    return [T.attesa_avvio, "neutro"];
  }
  function fermo() {
    R.annulla();
    V.voli.replaceChildren();
    disegnaPulsanti();
    disegnaRighe(!!corsa);
    disegnaSegnali();
    scriviBanda(...testoFermo());
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  /** Le card sono disegnate al loro posto: il viaggio è uno spostamento relativo lungo il tracciato. */
  function viaggioRelativo(el, tr) {
    const p0 = tr.inizio;
    const fot = Array.from({ length: 13 }, (_, i) => { const q = tr.punto(i / 12); return { transform: `translate(${(q.x - p0.x).toFixed(2)}px, ${(q.y - p0.y).toFixed(2)}px)` }; });
    return R.anima(el, fot, { durata: D.viaggio, curva: kit.CURVE.muove, mantieni: false });
  }
  async function avvia() {
    corsa = null;
    fermo();
    const k = calcola(sc, s);
    const gen = R.generazione;
    const fatti = Object.fromEntries(sc.agenti.map((a) => [a.id, { lavoro: 0, problema: 0, coda: 0 }]));
    const gruppo = Object.fromEntries(sc.esiti.map((e) => [e.id, e.gruppo]));
    for (let pos = 0; pos < sc.carte_per_cella; pos++) {
      const mosse = [];
      V.righe.forEach((riga, r) => sc.clienti.forEach((c, j) => {
        const es = k.celle[riga.a.id][c.id][pos], el = riga.carte[j][pos], b = boxCarta(r, j, pos), ru = ruoloEsito[es];
        const segna = () => { el.style.setProperty("fill", C(ru, "chiaro")); el.style.setProperty("stroke", C(ru)); segnoCarta(riga, b, es); };
        if (PARTE.includes(es) || es === "coda_umana") {
          mosse.push((async () => {
            el.style.setProperty("fill", C(ru, "chiaro")); el.style.setProperty("stroke", C(ru));
            const tr = kit.tracciato(es === "coda_umana" ? tracciatoPersona(r, j, pos) : tracciatoCarta(r, j, pos, "uscita"));
            const ok = await viaggioRelativo(el, tr);
            if (!ok) return false;
            el.setAttribute("opacity", "0");
            const f = fatti[riga.a.id];
            if (gruppo[es] === "lavoro") f.lavoro += 1; else if (gruppo[es] === "coda") f.coda += 1; else f.problema += 1;
            riga.okT.textContent = riempi(T.uscita_ok, { n: f.lavoro });
            if (f.problema) { riga.extra.problema.textContent = riempi(T.uscita_problema, { n: f.problema }); riga.extra.problema.setAttribute("opacity", "1"); riga.uFondo.style.setProperty("stroke", C("errore")); R.scuoti(riga.uFondo); }
            else if (f.coda) { riga.extra.coda.textContent = riempi(T.uscita_coda, { n: f.coda }); riga.extra.coda.setAttribute("opacity", "1"); }
            return true;
          })());
        } else if (es === "spenta") {
          mosse.push((async () => {
            const tr = kit.tracciato(tracciatoCarta(r, j, pos, "interruttore"));
            const p0 = tr.inizio, fino = tr.punto(1);
            const dx = (fino.x - p0.x).toFixed(2);
            const ok = await R.anima(el, [{ transform: "translate(0px, 0px)" }, { transform: `translate(${dx}px, 0px)`, offset: 0.5 }, { transform: "translate(0px, 0px)" }], { durata: D.viaggio, curva: kit.CURVE.muove, mantieni: false });
            if (ok) segna();
            return ok;
          })());
        } else { segna(); mosse.push(R.pulsa(el, { scala: 1.15 })); }
      }));
      if (!(await Promise.all(mosse)).every(Boolean) || gen !== R.generazione) return;
      if (pos < sc.carte_per_cella - 1 && !(await R.attendi(D.breve))) return;
    }
    corsa = k;
    const si = sintesi(sc, s);
    scriviBanda(si.testo, si.ruolo);
    disegnaDestra();
  }
  function apriRiga(id) {
    s.riga_aperta = id;
    s.perche = false;
    evidenziaRiga();
    const r = sc.registro.find((x) => x.id === id);
    const riga = V.righe.find((x) => x.a.id === r.agente), j = sc.clienti.findIndex((c) => c.id === r.cliente);
    if (riga) for (const el of riga.carte[j]) R.pulsa(el, { scala: 1.3 });
    scriviBanda(riempi(T.riga_aperta, { azione: r.azione }), r.incidente ? "errore" : "neutro");
    disegnaDestra();
  }
  async function controlla() {
    s.verificato = true;
    fermo();
    const gen = R.generazione;
    for (const r of valutaGioco(sc, s.scelte).righe) {
      R.pulsa(V.segnali[r.id].g, { scala: 1.25 });
      if (!(await R.attendi(D.media)) || gen !== R.generazione) return;
    }
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    const livelloOk = (v) => sc.livelli_ordine.includes(v);
    if (!livelloOk(nuovo.globale) || !sc.clienti.every((c) => livelloOk(nuovo.clienti[c.id])) || !sc.agenti.every((a) => livelloOk(nuovo.agenti[a.id]))) throw new Error("stato_animazione: livello non valido");
    if (!sc.strumenti.every((t) => typeof nuovo.strumenti[t.id] === "boolean")) throw new Error("stato_animazione: strumenti");
    if (!["avvio", "ogni_azione"].includes(nuovo.controllo) || !["fail_closed", "fail_open"].includes(nuovo.guasto)) throw new Error("stato_animazione: controllo o guasto");
    if (!sc.registro.some((r) => r.id === nuovo.riga_aperta)) throw new Error(`stato_animazione: riga «${nuovo.riga_aperta}»`);
    valutaGioco(sc, nuovo.scelte);
    Object.assign(s, nuovo, { clienti: { ...nuovo.clienti }, agenti: { ...nuovo.agenti }, strumenti: { ...nuovo.strumenti }, scelte: { ...nuovo.scelte } });
    corsa = null;
    fermo();
  }

  applica({});
  return { applica, distruggi() { R.annulla(); }, _prova: { stato: s, regia: R } };
}
