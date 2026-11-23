// Lezione interattiva "Strumento confuso contro strumento chiaro" (P4.2), con il kit delle animazioni (contesto.kit,
// carta di stile docs/CARTA_STILE_ANIMAZIONI.md). In alto la scheda dello strumento (nome, descrizione, parametri) e il
// misuratore delle scelte corrette su 20 compiti (numeri illustrativi). Sotto, secondo il passo: la cassetta
// dell'agente, dove i 20 compiti volano dalla pila allo strumento giusto (verde) o a uno sbagliato (rosso); il viaggio
// di una busta dopo un messaggio d'errore (agente, strumento, CRM, commerciale); la casella del cliente colpita da un
// doppio clic con e senza idempotenza; tre cassetti (lettura, azione, agente come strumento) per il «Decidi tu».
// Testi e numeri dallo scenario.

const COMPONENTE = "strumento_chiaro";
const PASSI = ["nome", "parametri", "sovrapposti", "errori", "azioni", "decidi"];
const VISTA = { nome: "cassetta", parametri: "cassetta", sovrapposti: "cassetta", errori: "errore", azioni: "invio", decidi: "cassetti" };
const NODI_ERRORE = ["agente", "strumento", "crm", "persona"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28, mono: 14 };
const RUOLO_TRACCIA = { ok: "ok", avviso: "avviso", male: "errore" };
const RUOLO_FINE = { fermo: "errore", segnalato: "avviso", aggiornato: "ok", falso: "errore" };
const NODO_FINE = { fermo: "agente", segnalato: "persona", aggiornato: "crm", falso: "crm" };

const STILE = `
.lz-${COMPONENTE} .sc-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .sc-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .sc-scelta { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .sc-traccia { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .sc-traccia div { font-size: 14px; padding: 4px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .sc-traccia .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .sc-traccia .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .sc-traccia .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .sc-messaggio { font-family: var(--mono, monospace); font-size: 13px; padding: 6px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .sc-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; margin: 5px 0; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .sc-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .sc-caso.sbagliato, .lz-${COMPONENTE} .sc-caso.vuoto { border-color: var(--ka-errore); background: var(--ka-errore-chiaro); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il plurale giusto: chiave_1 quando n = 1. */
export function plurale(T, chiave, n) { return riempi(n === 1 && T[`${chiave}_1`] ? T[`${chiave}_1`] : T[chiave], { n }); }

/** Scelte corrette su 20 compiti (valori illustrativi dello scenario). */
export function punteggio(sc, s) {
  const P = sc.penalita;
  const voci = [];
  if (s.nome === "vago") voci.push({ chiave: "nome", penalita: P.nome_vago });
  if (s.descrizione === "vaga") voci.push({ chiave: "descrizione", penalita: P.descrizione_vaga });
  if (s.parametri === "grezzi") voci.push({ chiave: "parametri", penalita: P.parametri_grezzi });
  if (s.granularita === "api") voci.push({ chiave: "api", penalita: P.granularita_api });
  if (s.granularita === "multi") voci.push({ chiave: "multi", penalita: P.granularita_multi });
  // non conta il numero di strumenti, conta quanto si somigliano (osservazione qualitativa della fonte)
  if (s.sovrapposti) voci.push({ chiave: "sovrapposti", penalita: P.sovrapposti_base + Math.floor(s.strumenti / P.sovrapposti_ogni) });
  const totale = sc.compiti_totali;
  const corrette = Math.max(P.minimo, totale - voci.reduce((a, v) => a + v.penalita, 0));
  return { corrette, totale, voci, ciclo: s.sovrapposti };
}
/** Esito di ogni compito (true = strumento giusto): gli sbagliati sono distribuiti in modo regolare, senza caso. */
export function esitiCompiti(sc, s) {
  const { corrette, totale } = punteggio(sc, s);
  const sbagliate = totale - corrette;
  return Array.from({ length: totale }, (_, i) => Math.floor(((i + 1) * sbagliate) / totale) === Math.floor((i * sbagliate) / totale));
}
/** Che cosa fa l'agente sul compito, passo per passo, con la scheda attuale. */
export function traccia(sc, s) {
  const T = sc.testi;
  const nome = sc.nomi[s.nome];
  const passi = [];
  if (s.nome === "vago" || s.descrizione === "vaga") passi.push({ tipo: "male", testo: riempi(T.tr_dubbio, { nome }) });
  else passi.push({ tipo: "ok", testo: riempi(T.tr_capisce, { nome }) });
  if (s.parametri === "grezzi") passi.push({ tipo: "avviso", testo: riempi(T.tr_param_grezzi, { n: sc.parametri.grezzi.length }) });
  else passi.push({ tipo: "ok", testo: T.tr_param_ok });
  if (s.granularita === "api") passi.push({ tipo: "male", testo: T.tr_api });
  else if (s.granularita === "multi") passi.push({ tipo: "avviso", testo: T.tr_multi });
  else passi.push({ tipo: "ok", testo: riempi(T.tr_compito, { nome }) });
  if (s.sovrapposti) passi.push({ tipo: "male", testo: riempi(T.tr_ciclo, { n: s.strumenti }) });
  return passi;
}
export function esitoErrore(sc, s) {
  const e = sc.errori.find((x) => x.id === s.errore);
  if (!e) throw new Error(`errore sconosciuto «${s.errore}»`);
  return e;
}
/** Il viaggio della busta dopo il messaggio d'errore: salti fra i nodi, tentativi contati, esito finale. */
export function reazione(sc, s) {
  const e = esitoErrore(sc, s);
  const salti = sc.reazioni[e.id];
  const fine = sc.fine_reazione[e.id];
  if (!salti || !fine) throw new Error(`reazione mancante per «${e.id}»`);
  for (const [da, a] of salti) if (!NODI_ERRORE.includes(da) || !NODI_ERRORE.includes(a)) throw new Error(`nodo sconosciuto nella reazione ${e.id}`);
  const tentativi = salti.filter(([da, a]) => da === "agente" && a === "crm").length;
  return { errore: e, salti: salti.map(([da, a, ruolo]) => ({ da, a, ruolo })), tentativi, fine, nodo_fine: NODO_FINE[fine], ruolo_fine: RUOLO_FINE[fine] };
}
/** Email che arrivano al cliente dopo i clic su «invia follow-up». */
export function emailInviate(s, clic) {
  if (clic === 0) return 0;
  return s.idempotenza ? 1 : clic;
}
/** Riscontro dei cassetti lettura / azione / agente come strumento. */
export function verificaCassetti(sc, s) {
  const T = sc.testi;
  const nomeCassetto = (id) => sc.cassetti.find((c) => c.id === id).nome;
  const righe = sc.utensili.map((u) => {
    const scelta = s.scelte[u.id] || "";
    const esito = !scelta ? "vuoto" : scelta === u.giusto ? "giusto" : "sbagliato";
    return { id: u.id, esito, testo: riempi(T[`cas_${esito}`], { nome: u.nome, cassetto: nomeCassetto(u.giusto), spiega: u.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  const sintesi = giuste === n ? T.cas_tutto_giusto : riempi(giuste === 1 ? T.cas_punteggio_1 : T.cas_punteggio, { giuste, totali: n });
  return { righe, giuste, totali: n, sintesi };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    scheda: { x: 8, y: 8, w: 328, h: 196 },
    misura: { x: 344, y: 8, w: 248, h: 196 },
    palco: { x: 8, y: 212, w: 584, h: 170 },
    banda: { x: 8, y: 388, w: 584, h: 44 },
    chip: { y: 130, h: 22, gap: 6, riga: 28, pad: 8 },
    pallini: { x: 364, y: 116, passo: 22, colonne: 10, r: 8 },
    cassetta: { x: 104, y: 290, h: 30, gap: 4, fine: 584, nostro: { api: 132, compito: 44, multi: 72 } },
    pila: { x: 24, y: 284, w: 48, h: 40 },
    nodi: { y: 240, h: 50, agente: { x: 16, w: 124 }, strumento: { x: 162, w: 132 }, crm: { x: 316, w: 124 }, persona: { x: 462, w: 122 } },
    arco_y: 222,
    messaggio: { x: 16, y: 326, w: 568, h: 50 },
    invio: { y: 240, h: 96, agente: { x: 16, w: 124 }, strumento: { x: 196, w: 176 }, casella: { x: 428, w: 156 } },
    cassetti: { y: 264, h: 116, x: [16, 208, 400], w: 184 },
    gettoni: { r: 12, passo: 30, attesa_y: 238, attesa_x: 40, riga_y: 362 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    descrizione: { max: F.scheda.w - 24, righe: 2, px: PX.testo },
    messaggio: { max: F.messaggio.w - 20, righe: 2, px: PX.testo },
    chip: { max: F.scheda.w - 24, px: PX.mono },
  };
}
/** Gettoni (chip) dei parametri della scheda: a capo quando la riga è piena; al massimo 2 righe. */
export function chipsParametri(sc, s, kit) {
  const voci = s.parametri === "grezzi" ? sc.parametri.grezzi : sc.parametri.tipizzati;
  const out = [];
  let x = F.scheda.x + 12, riga = 0;
  for (const v of voci) {
    const w = kit.larghezzaStimata(v, PX.mono, { mono: true }) + 2 * F.chip.pad;
    if (x + w > F.scheda.x + F.scheda.w - 12) { riga += 1; x = F.scheda.x + 12; }
    out.push({ testo: v, x, y: F.chip.y + riga * F.chip.riga, w, h: F.chip.h, riga });
    x += w + F.chip.gap;
  }
  return out;
}
/** La cassetta: lo strumento nostro (forma secondo la granularità) e gli altri, simili o diversi. */
export function cassetta(s) {
  const K = F.cassetta;
  const wN = K.nostro[s.granularita];
  if (!wN) throw new Error(`granularità sconosciuta: ${s.granularita}`);
  const nostro = { x: K.x, y: K.y, w: wN, h: K.h };
  const altri = [];
  const n = s.strumenti - 1;
  const x0 = K.x + wN + 12;
  const w = Math.min(36, (K.fine - x0 - (n - 1) * K.gap) / n);
  for (let i = 0; i < n; i++) altri.push({ x: x0 + i * (w + K.gap), y: K.y, w, h: K.h, simile: !!s.sovrapposti });
  return { nostro, altri };
}
export function centroNodo(id) {
  const N = F.nodi[id];
  return { x: N.x + N.w / 2, y: F.nodi.y };
}
/** Arco sopra i nodi, da un nodo all'altro (la busta vola sopra lo strumento quando va dall'agente al CRM). */
export function tracciatoSalto(da, a) {
  const p = centroNodo(da), q = centroNodo(a);
  const alto = F.arco_y - Math.min(10, Math.abs(q.x - p.x) / 40);
  return [{ cubica: [{ x: p.x, y: p.y }, { x: p.x, y: alto }, { x: q.x, y: alto }, { x: q.x, y: q.y }] }];
}
export function tracciatoCompito(i, esiti, s) {
  const K = cassetta(s);
  const giusto = esiti[i];
  const altri = K.altri;
  const bersaglio = giusto ? K.nostro : altri[(i * 7) % altri.length];
  const p0 = { x: F.pila.x + F.pila.w / 2, y: F.pila.y };
  const p3 = { x: bersaglio.x + bersaglio.w / 2, y: bersaglio.y - 6 };
  return [{ cubica: [p0, { x: p0.x + 30, y: F.palco.y + 26 }, { x: p3.x, y: F.palco.y + 26 }, p3] }];
}
export const yInvio = () => F.invio.y + 20;
export function tracciatoInvio(tratto) {
  const I = F.invio;
  const a = I.agente.x + I.agente.w, b = I.strumento.x, c = I.strumento.x + I.strumento.w, d = I.casella.x + 24;
  if (tratto === "andata") return [{ linea: [{ x: a, y: yInvio() }, { x: b + 30, y: yInvio() }] }];
  return [{ linea: [{ x: b + 30, y: yInvio() }, { x: c, y: yInvio() }] }, { linea: [{ x: c, y: yInvio() }, { x: d, y: yInvio() }] }];
}
export function postoBustaCasella(k) { return { x: F.invio.casella.x + 26 + k * 34, y: F.invio.y + F.invio.h - 18 }; }
export function postoGettone(sc, s, id) {
  const G = F.gettoni;
  const i = sc.utensili.findIndex((u) => u.id === id);
  if (i < 0) throw new Error(`strumento sconosciuto: ${id}`);
  const c = s.scelte[id];
  if (!c) return { x: G.attesa_x + i * G.passo, y: G.attesa_y };
  const j = sc.cassetti.findIndex((x) => x.id === c);
  if (j < 0) throw new Error(`cassetto sconosciuto: ${c}`);
  const nel = sc.utensili.filter((u) => s.scelte[u.id] === c);
  const k = nel.findIndex((u) => u.id === id);
  const cx = F.cassetti.x[j] + F.cassetti.w / 2;
  return { x: cx - ((nel.length - 1) * G.passo) / 2 + k * G.passo, y: G.riga_y };
}
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  const sk = F.scheda, ms = F.misura;
  out.push({ id: "scheda", vista: "tutte", x: sk.x + 12, y: sk.y + 20, anchor: "start", testo: E.scheda, px: PX.testo, riquadro: box(sk) });
  for (const k of ["vago", "chiaro"]) out.push({ id: `nome_${k}`, vista: "tutte", alt: "nome", gruppo: k, x: sk.x + 12, y: sk.y + 44, anchor: "start", testo: sc.nomi[k], px: PX.nome, grassetto: true, mono: true, riquadro: box(sk) });
  for (const k of ["vaga", "chiara"]) kit.aCapoPx(sc.descrizioni[k], PX.testo, limiti().descrizione.max).forEach((r, j) => out.push({ id: `desc_${k}_${j}`, vista: "tutte", alt: "desc", gruppo: k, x: sk.x + 12, y: sk.y + 68 + j * 18, anchor: "start", testo: r, px: PX.testo, riquadro: box(sk) }));
  out.push({ id: "lbl_parametri", vista: "tutte", x: sk.x + 12, y: sk.y + 114, anchor: "start", testo: E.lbl_parametri, px: PX.testo, riquadro: box(sk) });
  out.push({ id: "misuratore", vista: "tutte", x: ms.x + 12, y: ms.y + 20, anchor: "start", testo: E.misuratore, px: PX.testo, riquadro: box(ms) });
  out.push({ id: "su_venti", vista: "tutte", x: ms.x + 60, y: ms.y + 62, anchor: "start", testo: riempi(E.su_venti, { tot: sc.compiti_totali }), px: PX.testo, riquadro: box(ms) });
  out.push({ id: "illustrativo", vista: "tutte", x: ms.x + 12, y: ms.y + ms.h - 12, anchor: "start", testo: E.illustrativo, px: PX.testo, riquadro: box(ms) });
  // cassetta
  const pl = F.palco;
  for (const n of [sc.strumenti.min, sc.strumenti.max]) out.push({ id: `cassetta_${n}`, vista: "cassetta", alt: "cassetta", gruppo: String(n), x: pl.x + 12, y: pl.y + 20, anchor: "start", testo: riempi(E.cassetta, { n }), px: PX.testo });
  out.push({ id: "richieste", vista: "cassetta", x: F.pila.x + F.pila.w / 2, y: F.pila.y + F.pila.h + 20, anchor: "middle", testo: E.richieste, px: PX.testo, grassetto: true });
  for (const k of ["vago", "chiaro"]) out.push({ id: `nostro_${k}`, vista: "cassetta", alt: "nostro", gruppo: k, x: F.cassetta.x, y: F.cassetta.y + F.cassetta.h + 22, anchor: "start", testo: sc.nomi[k], px: PX.mono, mono: true });
  // errore
  for (const id of NODI_ERRORE) {
    const N = F.nodi[id];
    const r = { x: N.x, y: F.nodi.y, w: N.w, h: F.nodi.h };
    out.push({ id: `nodo_${id}`, vista: "errore", x: N.x + 10, y: F.nodi.y + 21, anchor: "start", testo: E[id], px: PX.nome, grassetto: true, riquadro: box(r) });
    out.push({ id: `nodo_${id}_sotto`, vista: "errore", x: N.x + 10, y: F.nodi.y + 40, anchor: "start", testo: E[`${id}_sotto`], px: PX.testo, riquadro: box(r) });
  }
  // invio
  const I = F.invio;
  const ri = (k) => ({ x: I[k].x, y: I.y, w: I[k].w, h: I.h });
  out.push({ id: "invio_agente", vista: "invio", x: I.agente.x + 10, y: I.y + 50, anchor: "start", testo: E.agente, px: PX.nome, grassetto: true, riquadro: box(ri("agente")) });
  out.push({ id: "invio_nome", vista: "invio", x: I.strumento.x + 10, y: I.y + 50, anchor: "start", testo: E.invio, px: PX.mono, grassetto: true, mono: true, riquadro: box(ri("strumento")) });
  for (const k of ["invio_sotto", "invio_sotto_no"]) out.push({ id: k, vista: "invio", alt: "invio_sotto", gruppo: k, x: I.strumento.x + 10, y: I.y + 68, anchor: "start", testo: E[k], px: PX.testo, riquadro: box(ri("strumento")) });
  kit.aCapoPx(E.casella, PX.nome, I.casella.w - 20, { grassetto: true }).forEach((r, j) => out.push({ id: `casella_${j}`, vista: "invio", x: I.casella.x + 10, y: I.y + 46 + j * 18, anchor: "start", testo: r, px: PX.nome, grassetto: true, riquadro: box(ri("casella")) }));
  // cassetti
  sc.cassetti.forEach((c, j) => {
    const r = { x: F.cassetti.x[j], y: F.cassetti.y, w: F.cassetti.w, h: F.cassetti.h };
    out.push({ id: `cassetto_${c.id}`, vista: "cassetti", x: r.x + 10, y: r.y + 22, anchor: "start", testo: c.nome, px: PX.nome, grassetto: true, riquadro: box(r) });
    kit.aCapoPx(c.spiega, PX.testo, F.cassetti.w - 20).forEach((t, k) => out.push({ id: `cassetto_${c.id}_spiega_${k}`, vista: "cassetti", x: r.x + 10, y: r.y + 42 + k * 18, anchor: "start", testo: t, px: PX.testo, riquadro: box(r) }));
  });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/** Posto delle note in scena (una riga): ciclo della cassetta, fine della reazione, «già inviato». */
export function postoNota(chiave) {
  const pl = F.palco;
  if (chiave === "ciclo") return { x: pl.x + pl.w - 12, y: pl.y + 50, ancora: "end", max: 220 };
  if (chiave === "gia_inviato") return { x: F.invio.strumento.x + F.invio.strumento.w / 2, y: F.invio.y + F.invio.h + 28, ancora: "middle", max: 170 };
  if (NODI_ERRORE.includes(chiave)) { const N = F.nodi[chiave]; return { x: N.x + N.w / 2, y: F.nodi.y + F.nodi.h + 22, ancora: "middle", max: N.w + 20 }; }
  throw new Error(`nota sconosciuta: ${chiave}`);
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { passo: PASSI[0], nome: "vago", descrizione: "vaga", parametri: "grezzi", granularita: "api", strumenti: sc.strumenti.min, sovrapposti: false, errore: sc.errori[0].id, idempotenza: false, scelte: {} };
  let fatto = false; // la corsa dei compiti (o la reazione, o l'invio) è finita
  let clic = 0;
  let verificato = false;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const segmentato = (titolo, valori, nome, su, verticale) => {
    const g = h("div", { class: `segmentato${verticale ? " verticale" : ""}`, role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segNome = segmentato(E.grp_nome, ["vago", "chiaro"], (v) => sc.nomi[v], (v) => cambia({ nome: v }));
  const segDesc = segmentato(E.grp_descrizione, ["vaga", "chiara"], (v) => E[v], (v) => cambia({ descrizione: v }));
  const segPar = segmentato(E.grp_parametri, ["grezzi", "tipizzati"], (v) => riempi(E[`par_${v}`], { n: sc.parametri[v].length }), (v) => cambia({ parametri: v }));
  const segGran = segmentato(E.grp_granularita, ["api", "compito", "multi"], (v) => E[`gran_${v}`], (v) => cambia({ granularita: v }), true);
  const intSimili = interruttore(E.sovrapposti, (v) => cambia({ sovrapposti: v }));
  const valStr = h("b", {});
  const curStr = h("input", { type: "range", min: sc.strumenti.min, max: sc.strumenti.max, step: 1, "aria-label": E.strumenti });
  curStr.addEventListener("input", () => { valStr.textContent = curStr.value; });
  curStr.addEventListener("change", () => cambia({ strumenti: Number(curStr.value) }));
  const segErr = segmentato(E.grp_errore, sc.errori.map((e) => e.id), (v) => sc.errori.find((e) => e.id === v).nome, (v) => cambia({ errore: v }), true);
  const intIdem = interruttore(E.idempotenza, (v) => { s.idempotenza = v; clic = 0; fermo(); });
  const gruppi = {
    nome: h("div", { class: "sc-gruppo" }, segNome.nodo, segDesc.nodo),
    parametri: h("div", { class: "sc-gruppo" }, segPar.nodo, segGran.nodo),
    sovrapposti: h("div", { class: "sc-gruppo" }, intSimili.nodo, h("div", { class: "cursore" }, h("div", { class: "riga" }, h("span", {}, E.strumenti), valStr), curStr)),
    errori: h("div", { class: "sc-gruppo" }, segErr.nodo),
    azioni: h("div", { class: "sc-gruppo" }, intIdem.nodo, btn(E.doppio_clic, () => doppioClic(), true), btn(E.svuota, () => { clic = 0; fermo(); })),
    decidi: h("div", { class: "sc-gruppo" }),
  };
  const tendine = {};
  sc.utensili.forEach((u, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.cassetto_n, { n: i + 1 }), onchange: (e) => scegli(u.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.cassetti.map((c) => h("option", { value: c.id }, c.nome)));
    tendine[u.id] = sel;
    gruppi.decidi.append(h("label", { class: "sc-scelta" }, h("span", { class: "ka-mono" }, riempi(E.strumento_n, { n: i + 1, nome: u.nome })), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => { verificato = true; segnaGettoni(); disegnaDestra(); }, true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), class: e.mono ? "ka-mono" : null, ...extra }, e.testo);
  const et = (filtro, extra) => geo.filter(filtro).map((e) => etichetta(e, extra));
  const etId = (id, extra) => et((e) => e.id === id, extra);
  const riquadro = (r, ruolo = "linea", fondo = "carta") => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C(fondo), stroke: C(ruolo), "stroke-width": 1.5 });
  const V = {};
  // scheda dello strumento
  V.nomi = Object.fromEntries(["vago", "chiaro"].map((k) => [k, s_("g", {}, ...etId(`nome_${k}`, { fill: C("identita_1", "testo") }))]));
  V.desc = Object.fromEntries(["vaga", "chiara"].map((k) => [k, s_("g", {}, ...et((e) => e.alt === "desc" && e.gruppo === k))]));
  V.chips = s_("g", {});
  V.scheda = s_("g", {}, riquadro(F.scheda, "identita_1"), ...etId("scheda", { fill: C("tenue") }), ...Object.values(V.nomi), ...Object.values(V.desc), ...etId("lbl_parametri", { fill: C("tenue") }), V.chips);
  // misuratore
  const ms = F.misura;
  V.numero = tx({ x: ms.x + 12, y: ms.y + 64, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
  V.pallini = Array.from({ length: sc.compiti_totali }, (_, i) => {
    const P = F.pallini;
    return s_("circle", { cx: P.x + (i % P.colonne) * P.passo, cy: P.y + Math.floor(i / P.colonne) * P.passo, r: P.r, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
  });
  V.misura = s_("g", {}, riquadro(ms), ...etId("misuratore", { fill: C("tenue") }), V.numero, ...etId("su_venti", { fill: C("tenue") }), ...V.pallini, ...etId("illustrativo", { fill: C("tenue"), "font-style": "italic" }));
  // palco: cassetta
  V.cassettaTitolo = Object.fromEntries([sc.strumenti.min, sc.strumenti.max].map((n) => [n, null]));
  V.cassettaTesto = tx({ x: F.palco.x + 12, y: F.palco.y + 20, "font-size": PX.testo, fill: C("tenue") }, " ");
  const pl = F.pila;
  V.pila = s_("g", {}, ...[8, 4, 0].map((d) => s_("rect", { x: pl.x + d, y: pl.y - d, width: pl.w - 8, height: pl.h - 8, rx: 6, fill: C("carta"), stroke: C("dato"), "stroke-width": 1.5 })), ...etId("richieste", { fill: C("dato", "testo") }));
  V.attrezzi = s_("g", {});
  V.nostroNome = Object.fromEntries(["vago", "chiaro"].map((k) => [k, s_("g", {}, ...etId(`nostro_${k}`, { fill: C("identita_1", "testo") }))]));
  V.voli = s_("g", {});
  V.vistaCassetta = s_("g", {}, V.cassettaTesto, V.pila, V.attrezzi, ...Object.values(V.nostroNome), V.voli);
  // palco: errore
  V.nodi = {};
  for (const id of NODI_ERRORE) {
    const N = F.nodi[id];
    const r = { x: N.x, y: F.nodi.y, w: N.w, h: F.nodi.h };
    const box = riquadro(r, id === "agente" ? "agente" : id === "persona" ? "tenue" : "dato");
    V.nodi[id] = { g: s_("g", {}, box, ...etId(`nodo_${id}`), ...etId(`nodo_${id}_sotto`, { fill: C("tenue") })), box };
  }
  V.badge = s_("g", { opacity: 0 });
  V.badgeCerchio = s_("circle", { cx: F.nodi.agente.x + F.nodi.agente.w - 4, cy: F.nodi.y + 4, r: 12, fill: C("errore", "testo") });
  V.badgeNumero = tx({ x: F.nodi.agente.x + F.nodi.agente.w - 4, y: F.nodi.y + 9, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, "0");
  V.badge.append(V.badgeCerchio, V.badgeNumero);
  V.arco = s_("path", { d: "M0,0", fill: "none", stroke: C("linea"), "stroke-width": 3, opacity: 0 });
  V.messaggioFondo = riquadro(F.messaggio, "linea", "fondo");
  V.messaggioTesto = s_("g", {});
  V.vistaErrore = s_("g", {}, V.arco, ...NODI_ERRORE.map((id) => V.nodi[id].g), V.badge, V.messaggioFondo, V.messaggioTesto);
  // palco: invio
  const I = F.invio;
  const rI = (k) => ({ x: I[k].x, y: I.y, w: I[k].w, h: I.h });
  V.invioBox = riquadro(rI("strumento"), "azione");
  V.casellaBox = riquadro(rI("casella"), "dato");
  V.invioSotto = { invio_sotto: s_("g", {}, ...etId("invio_sotto", { fill: C("ok", "testo") })), invio_sotto_no: s_("g", {}, ...etId("invio_sotto_no", { fill: C("tenue") })) };
  V.cancelletto = s_("line", { x1: I.strumento.x + I.strumento.w - 12, x2: I.strumento.x + I.strumento.w - 12, y1: yInvio() - 14, y2: yInvio() + 14, stroke: C("ok", "testo"), "stroke-width": 4, "stroke-linecap": "round" });
  const trA = kit.tracciato(tracciatoInvio("andata")), trB = kit.tracciato(tracciatoInvio("ritorno"));
  V.contaEmail = tx({ x: I.casella.x + I.casella.w, y: I.y + I.h + 24, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("dato", "testo") }, " ");
  V.buste = s_("g", {});
  V.vistaInvio = s_("g", {},
    s_("path", { d: trA.d, stroke: C("linea"), "stroke-width": 3, fill: "none" }), s_("path", { d: trB.d, stroke: C("linea"), "stroke-width": 3, fill: "none" }),
    riquadro(rI("agente"), "agente"), ...etId("invio_agente", { fill: C("agente", "testo") }),
    V.invioBox, ...etId("invio_nome", { fill: C("azione", "testo") }), ...Object.values(V.invioSotto), V.cancelletto,
    V.casellaBox, ...et((e) => /^casella_/.test(e.id), { fill: C("dato", "testo") }), V.contaEmail, V.buste);
  // palco: cassetti
  V.cassetti = sc.cassetti.map((c, j) => {
    const r = { x: F.cassetti.x[j], y: F.cassetti.y, w: F.cassetti.w, h: F.cassetti.h };
    return s_("g", {}, s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C(c.ruolo, "chiaro"), stroke: C(c.ruolo), "stroke-width": 2 }),
      ...etId(`cassetto_${c.id}`, { fill: C(c.ruolo, "testo") }), ...et((e) => e.id.startsWith(`cassetto_${c.id}_spiega_`), { fill: C("tenue") }));
  });
  V.gettoni = s_("g", {});
  V.vistaCassetti = s_("g", {}, ...V.cassetti, V.gettoni);
  // banda
  const bd = F.banda;
  V.bandaFondo = riquadro(bd);
  V.bandaTesto = s_("g", {});
  V.note = s_("g", {});
  V.viste = { cassetta: V.vistaCassetta, errore: V.vistaErrore, invio: V.vistaInvio, cassetti: V.vistaCassetti };
  cam.append(V.scheda, V.misura, s_("rect", { x: F.palco.x, y: F.palco.y, width: F.palco.w, height: F.palco.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1 }), ...Object.values(V.viste), V.bandaFondo, V.bandaTesto, V.note);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.bandaTesto.replaceChildren();
    V.bandaFondo.style.setProperty("stroke", ruolo && ruolo !== "neutro" ? C(ruolo) : C("linea"));
    if (!testo) return;
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 27 : 18), "font-size": L.px, "font-weight": 600, fill: ruolo && ruolo !== "neutro" ? C(ruolo, "testo") : C("inchiostro") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function nota(chiave, testo, ruolo) {
    const p = postoNota(chiave);
    return R.nota(V.note, { x: p.x, y: p.y, testo, ruolo, grassetto: true, ancora: p.ancora, max: p.max, maxRighe: 1 });
  }
  function disegnaScheda(anima) {
    for (const k of ["vago", "chiaro"]) V.nomi[k].setAttribute("opacity", s.nome === k ? "1" : "0");
    for (const k of ["vaga", "chiara"]) V.desc[k].setAttribute("opacity", s.descrizione === k ? "1" : "0");
    V.chips.replaceChildren(...chipsParametri(sc, s, kit).map((c, i) => {
      const g = s_("g", {}, s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 6, fill: C(s.parametri === "grezzi" ? "neutro" : "ok", "chiaro"), stroke: C(s.parametri === "grezzi" ? "neutro" : "ok"), "stroke-width": 1.5 }),
        tx({ class: "ka-mono", x: c.x + F.chip.pad, y: c.y + 16, "font-size": PX.mono, fill: C(s.parametri === "grezzi" ? "neutro" : "ok", "testo") }, c.testo));
      if (anima) R.anima(g, [{ opacity: 0, translate: "0px -6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, ritardo: i * D.riga });
      return g;
    }));
    if (anima) {
      R.anima(V.nomi[s.nome], [{ translate: "-10px 0px" }, { translate: "0px 0px" }], { durata: D.media, mantieni: false });
      R.anima(V.desc[s.descrizione], [{ translate: "0px 6px" }, { translate: "0px 0px" }], { durata: D.media, mantieni: false });
    }
  }
  function disegnaCassetta() {
    const K = cassetta(s);
    V.cassettaTesto.textContent = riempi(E.cassetta, { n: s.strumenti });
    for (const k of ["vago", "chiaro"]) V.nostroNome[k].setAttribute("opacity", s.nome === k ? "1" : "0");
    const n = K.nostro;
    const nostro = s_("g", {});
    if (s.granularita === "api") {
      const w = (n.w - 9 * 2) / 10;
      for (let i = 0; i < 10; i++) nostro.append(s_("rect", { x: n.x + i * (w + 2), y: n.y + 4, width: w, height: n.h - 8, rx: 3, fill: C("identita_1", "chiaro"), stroke: C("identita_1"), "stroke-width": 1.5 }));
    } else {
      nostro.append(s_("rect", { x: n.x, y: n.y, width: n.w, height: n.h, rx: 7, fill: C("identita_1", "chiaro"), stroke: C("identita_1"), "stroke-width": 2 }));
      if (s.granularita === "multi") {
        // fa tutto: quattro segni dentro, l'ultimo è una busta (invia email)
        for (let i = 0; i < 3; i++) nostro.append(s_("circle", { cx: n.x + 12 + i * 14, cy: n.y + n.h / 2, r: 4, fill: C("identita_1") }));
        nostro.append(s_("rect", { x: n.x + n.w - 20, y: n.y + 9, width: 14, height: 11, rx: 2, fill: C("azione") }));
      } else nostro.append(s_("path", { d: `M${n.x + 12},${n.y + n.h / 2} h${n.w - 24}`, stroke: C("identita_1"), "stroke-width": 3, "stroke-linecap": "round" }));
    }
    V.nostro = nostro;
    const tinte = ["identita_2", "identita_3", "neutro"];
    V.altri = K.altri.map((a, i) => {
      const ruolo = a.simile ? "identita_1" : tinte[i % tinte.length];
      return s_("rect", { x: a.x, y: a.y + (a.simile ? (i % 2) * 3 : 0), width: a.w, height: a.h, rx: 5, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 });
    });
    V.attrezzi.replaceChildren(nostro, ...V.altri);
  }
  function azzeraMisura() {
    V.numero.textContent = "0";
    V.pallini.forEach((p) => { p.style.setProperty("fill", C("carta")); p.style.setProperty("stroke", C("linea")); });
  }
  function disegnaErrore() {
    V.badge.setAttribute("opacity", "0");
    V.badgeNumero.textContent = "0";
    V.arco.setAttribute("opacity", "0");
    for (const id of NODI_ERRORE) V.nodi[id].box.style.removeProperty("stroke");
    V.messaggioTesto.replaceChildren();
    V.messaggioFondo.style.setProperty("stroke", C("linea"));
  }
  function disegnaInvio() {
    V.invioSotto.invio_sotto.setAttribute("opacity", s.idempotenza ? "1" : "0");
    V.invioSotto.invio_sotto_no.setAttribute("opacity", s.idempotenza ? "0" : "1");
    V.cancelletto.setAttribute("opacity", s.idempotenza ? "1" : "0");
    V.buste.replaceChildren();
    V.contaEmail.textContent = plurale(T, "email_arrivate", 0);
    V.casellaBox.style.setProperty("stroke", C("dato"));
  }
  function disegnaGettoni(anima) {
    if (VISTA[s.passo] !== "cassetti") { V.gettoni.replaceChildren(); V.gmap = null; return; }
    if (!V.gmap) {
      V.gmap = {};
      sc.utensili.forEach((u, i) => {
        const cerchio = s_("circle", { cx: 0, cy: 0, r: F.gettoni.r, fill: C("carta"), stroke: C("tenue"), "stroke-width": 2 });
        const segno = s_("g", {});
        const g = s_("g", {}, cerchio, tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, String(i + 1)), segno);
        R.posiziona(g, postoGettone(sc, s, u.id));
        V.gettoni.append(g);
        V.gmap[u.id] = { g, cerchio, segno };
      });
    }
    for (const u of sc.utensili) {
      const t = V.gmap[u.id];
      const a = postoGettone(sc, s, u.id);
      const da = kit.traslazioneDi(t.g.style.getPropertyValue("transform")) || a;
      if (!anima || (Math.abs(da.x - a.x) < 0.5 && Math.abs(da.y - a.y) < 0.5)) R.posiziona(t.g, a);
      else R.viaggia(t.g, kit.tracciato([{ linea: [da, a] }]), { durata: D.media });
    }
  }
  function segnaGettoni() {
    if (!V.gmap) return;
    const v = verificato ? verificaCassetti(sc, s) : null;
    for (const u of sc.utensili) {
      const t = V.gmap[u.id];
      const riga = v && v.righe.find((r) => r.id === u.id);
      const ruolo = !riga ? null : riga.esito === "giusto" ? "ok" : "errore";
      t.cerchio.style.setProperty("stroke", ruolo ? C(ruolo, "testo") : C("tenue"));
      t.cerchio.style.setProperty("fill", ruolo ? C(ruolo, "chiaro") : C("carta"));
      t.segno.replaceChildren();
      if (ruolo) {
        t.segno.append(s_("circle", { cx: 10, cy: -10, r: 7, fill: C(ruolo, "testo") }), s_("path", { d: ruolo === "ok" ? "M6,-10 l3,3 l5,-6" : "M7,-13 l6,6 M13,-13 l-6,6", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
        R.pulsa(t.g, { scala: 1.15 });
      }
    }
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    const vista = VISTA[s.passo];
    if (vista === "cassetta") {
      const p = punteggio(sc, s);
      figli.push(h("div", { class: `esito-scheda ${fatto ? (p.corrette >= sc.compiti_totali - 4 ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" }, h("div", {}, riempi(T.sintesi_punteggio, { n: fatto ? p.corrette : 0, tot: p.totale }))));
      figli.push(h("h4", {}, E.traccia), h("div", { class: "sc-traccia" }, ...traccia(sc, s).map((x) => h("div", { class: x.tipo }, x.testo))));
      if (s.parametri === "tipizzati") figli.push(h("p", { class: "sc-messaggio" }, sc.parametri.spiega_tipizzati));
    } else if (vista === "errore") {
      const e = esitoErrore(sc, s);
      figli.push(h("h4", {}, E.messaggio), h("div", { class: "sc-messaggio" }, `${T.chiamata} → ${e.messaggio}`));
      figli.push(h("h4", {}, E.reazione), h("div", { class: `esito-scheda ${fatto ? e.esito : "neutro"}`, "aria-live": "polite" }, h("div", {}, fatto ? e.reazione : E.attesa_errore)));
    } else if (vista === "invio") {
      const n = emailInviate(s, clic);
      figli.push(h("div", { class: `esito-scheda ${!fatto ? "neutro" : n > 1 ? "male" : "ok"}`, "aria-live": "polite" }, h("div", {}, !fatto ? T.attesa_email : n > 1 ? T.doppione : T.idem_ok)));
      figli.push(h("p", {}, plurale(T, "email_arrivate", fatto ? n : 0)));
    } else if (verificato) {
      const v = verificaCassetti(sc, s);
      figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
      v.righe.forEach((r) => figli.push(h("div", { class: `sc-caso ${r.esito}` }, r.testo)));
    } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    premi(segNome.g, s.nome); premi(segDesc.g, s.descrizione); premi(segPar.g, s.parametri); premi(segGran.g, s.granularita); premi(segErr.g, s.errore);
    intSimili.inp.checked = s.sovrapposti; intIdem.inp.checked = s.idempotenza;
    curStr.value = String(s.strumenti); valStr.textContent = String(s.strumenti);
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }
  function fermo(anima) {
    R.annulla();
    fatto = false;
    V.note.replaceChildren();
    V.voli.replaceChildren();
    const vista = VISTA[s.passo];
    for (const [k, g] of Object.entries(V.viste)) g.setAttribute("opacity", k === vista ? "1" : "0");
    const inPrimo = vista === "cassetta";
    for (const g of [V.scheda, V.misura]) g.style.setProperty("opacity", inPrimo ? "1" : String(kit.SCENA.sbiadito));
    disegnaScheda(anima);
    disegnaCassetta();
    azzeraMisura();
    disegnaErrore();
    disegnaInvio();
    disegnaGettoni(false);
    segnaGettoni();
    scriviBanda(vista === "cassetti" ? E.banda_decidi : null, "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni dei passi
  async function corsaCompiti() {
    const esiti = esitiCompiti(sc, s);
    const gen = R.generazione;
    let giuste = 0;
    const p = punteggio(sc, s);
    if (p.ciclo) R.scuoti(V.attrezzi, { ampiezza: 4 });
    const lavori = esiti.map(async (ok, i) => {
      if (!(await R.attendi(i * D.riga * 1.6))) return false;
      const tr = kit.tracciato(tracciatoCompito(i, esiti, s));
      const g = s_("circle", { cx: 0, cy: 0, r: 6, fill: C("dato"), stroke: C("carta"), "stroke-width": 1.5 });
      R.posiziona(g, tr.inizio);
      V.voli.append(g);
      if (!(await R.viaggia(g, tr, { durata: D.viaggio * 0.8 }))) return false;
      g.style.setProperty("fill", C(ok ? "ok" : "errore"));
      const pal = V.pallini[i];
      pal.style.setProperty("fill", C(ok ? "ok" : "errore", "chiaro"));
      pal.style.setProperty("stroke", C(ok ? "ok" : "errore", "testo"));
      if (ok) { giuste += 1; V.numero.textContent = String(giuste); }
      R.pulsa(pal, { scala: 1.3, durata: D.breve * 2 });
      return R.anima(g, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media, ritardo: D.breve });
    });
    const ok = (await Promise.all(lavori)).every(Boolean);
    if (!ok || gen !== R.generazione) return;
    fatto = true;
    V.numero.textContent = String(p.corrette);
    if (p.ciclo) { nota("ciclo", E.ciclo, "avviso"); }
    scriviBanda(riempi(T.sintesi_punteggio, { n: p.corrette, tot: p.totale }), p.corrette >= sc.compiti_totali - 4 ? "ok" : "avviso");
    disegnaDestra();
  }
  async function corsaErrore() {
    const r = reazione(sc, s);
    const gen = R.generazione;
    const busta = s_("g", {}, s_("rect", { x: -16, y: -11, width: 32, height: 22, rx: 4, fill: C("azione") }), s_("path", { d: "M-13,-8 L0,2 L13,-8", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
    R.posiziona(busta, centroNodo("agente"));
    V.voli.append(busta);
    let tentativi = 0;
    for (const salto of r.salti) {
      const tr = kit.tracciato(tracciatoSalto(salto.da, salto.a));
      V.arco.setAttribute("d", tr.d);
      V.arco.setAttribute("opacity", "1");
      V.arco.style.setProperty("stroke", C(salto.ruolo));
      busta.firstChild.style.setProperty("fill", C(salto.ruolo, salto.ruolo === "azione" ? "tinta" : "testo"));
      if (salto.da === "agente" && salto.a === "crm") {
        tentativi += 1;
        if (tentativi > 1 || r.tentativi > 1) { V.badge.setAttribute("opacity", "1"); R.contatore(V.badgeNumero, tentativi - 1, tentativi, { durata: D.media }); }
      }
      if (!(await R.viaggia(busta, tr)) || gen !== R.generazione) return;
      const arrivo = V.nodi[salto.a];
      if (salto.a === "agente" && salto.da === "crm" && !V.messaggioTesto.childNodes.length) {
        // il messaggio d'errore torna al modello: lo si legge nel riquadro sotto i nodi
        const e = r.errore;
        V.messaggioTesto.replaceChildren(tx({ x: F.messaggio.x + 10, y: F.messaggio.y + (kit.aCapoPx(e.messaggio, PX.testo, limiti().messaggio.max).length > 1 ? 20 : 30), "font-size": PX.testo, fill: C(salto.ruolo, "testo") }, kit.aCapoPx(e.messaggio, PX.testo, limiti().messaggio.max).slice(0, 2)));
        V.messaggioFondo.style.setProperty("stroke", C(salto.ruolo));
        R.anima(V.messaggioTesto, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      }
      if (salto.ruolo === "errore" && salto.a !== "persona") R.scuoti(arrivo.g); else R.pulsa(arrivo.box, { scala: 1.04 });
      if (!(await R.attendi(D.breve))) return;
    }
    busta.remove();
    V.arco.setAttribute("opacity", "0");
    fatto = true;
    const nodo = V.nodi[r.nodo_fine];
    nodo.box.style.setProperty("stroke", C(r.ruolo_fine));
    R.pulsa(nodo.box, { scala: 1.05 });
    nota(r.nodo_fine, E[`fine_${r.fine}`], r.ruolo_fine);
    scriviBanda(r.errore.reazione, RUOLO_TRACCIA[r.errore.esito]);
    disegnaDestra();
  }
  async function doppioClic() {
    clic = 0;
    fermo();
    const gen = R.generazione;
    const lancio = async (k) => {
      if (!(await R.attendi(k * D.media))) return false;
      clic += 1;
      const busta = s_("g", {}, s_("rect", { x: -14, y: -10, width: 28, height: 20, rx: 3, fill: C("azione") }), s_("path", { d: "M-11,-7 L0,2 L11,-7", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
      R.posiziona(busta, trA.inizio);
      V.voli.append(busta);
      if (!(await R.viaggia(busta, trA))) return false;
      if (s.idempotenza && k > 0) {
        // il registro degli invii riconosce il doppione: la busta torna indietro
        R.scuoti(V.cancelletto);
        busta.firstChild.style.setProperty("fill", C("ok", "testo"));
        nota("gia_inviato", E.gia_inviato, "ok");
        await R.rimbalza(busta, kit.tracciato([{ linea: [trB.inizio, { x: F.invio.strumento.x + F.invio.strumento.w - 22, y: yInvio() }] }]), { fino: 1, ritorno: 0 });
        return R.anima(busta, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media });
      }
      if (!(await R.viaggia(busta, trB))) return false;
      const arrivate = V.buste.childNodes.length;
      R.posiziona(busta, postoBustaCasella(arrivate));
      V.buste.append(busta);
      V.contaEmail.textContent = plurale(T, "email_arrivate", arrivate + 1);
      if (arrivate > 0) { V.casellaBox.style.setProperty("stroke", C("errore")); R.scuoti(V.casellaBox); } else R.pulsa(V.casellaBox, { scala: 1.03 });
      return true;
    };
    const ok = (await Promise.all([lancio(0), lancio(1)])).every(Boolean);
    if (!ok || gen !== R.generazione) return;
    fatto = true;
    const n = emailInviate(s, clic);
    scriviBanda(n > 1 ? T.doppione : T.idem_ok, n > 1 ? "errore" : "ok");
    disegnaDestra();
  }

  // ------------------------------------------------ comandi
  function avviaVista() {
    const vista = VISTA[s.passo];
    if (vista === "cassetta") corsaCompiti();
    else if (vista === "errore") corsaErrore();
  }
  function cambia(diff) {
    Object.assign(s, diff);
    fermo(true);
    avviaVista();
  }
  function scegli(id, valore) {
    if (valore) s.scelte = { ...s.scelte, [id]: valore };
    else { const { [id]: _, ...resto } = s.scelte; s.scelte = resto; }
    verificato = false;
    segnaGettoni();
    disegnaGettoni(true);
    disegnaDestra();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}), scelte: { ...((stato && stato.scelte) || {}) } };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!sc.nomi[nuovo.nome] || !sc.descrizioni[nuovo.descrizione] || !sc.parametri[nuovo.parametri]) throw new Error("stato_animazione: scheda non valida");
    if (!F.cassetta.nostro[nuovo.granularita]) throw new Error(`stato_animazione: granularità «${nuovo.granularita}»`);
    if (!(nuovo.strumenti >= sc.strumenti.min && nuovo.strumenti <= sc.strumenti.max)) throw new Error(`stato_animazione: strumenti ${nuovo.strumenti}`);
    esitoErrore(sc, nuovo);
    for (const k of ["sovrapposti", "idempotenza"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    for (const [id, v] of Object.entries(nuovo.scelte)) {
      if (!sc.utensili.some((u) => u.id === id)) throw new Error(`stato_animazione: strumento sconosciuto «${id}»`);
      if (!sc.cassetti.some((c) => c.id === v)) throw new Error(`stato_animazione: cassetto sconosciuto «${v}»`);
    }
    Object.assign(s, nuovo);
    clic = 0;
    verificato = false;
    V.gmap = null;
    V.gettoni.replaceChildren();
    fermo(true);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R },
  };
}
