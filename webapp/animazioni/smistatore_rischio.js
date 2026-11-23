// Lezione interattiva "Supervisione umana e livelli di rischio" (P8.2), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Una sola macchina: lo smistatore.
//  - a sinistra le azioni in arrivo (carte); premendo «Smista» una carta vola nel motore di regole, le quattro
//    manopole del rischio si accendono una alla volta e i punti contano; il livello si trasforma e la carta cade in
//    una delle quattro uscite a destra (consenti, chiedi conferma, approvazione, ferma), che contano;
//  - per il rimborso, al posto delle manopole, una scala d'importo con le due soglie;
//  - sotto il motore, il manager: la carta in approvazione resta in pausa con la fotografia e l'identificativo;
//    approvata riparte una volta (o due, se l'identificativo è perso); a sinistra i tentativi falliti;
//  - con il motore spento: fail-closed mette il lucchetto e tutto va in «ferma»; fail-open e «approva sempre»
//    lasciano passare tutto e contano gli allarmi.
// Testi e numeri dallo scenario.

const COMPONENTE = "smistatore_rischio";
const PASSI = ["fattori", "soglie", "persona", "fail_closed", "decidi_rischio", "riassunto"];
const PX = { titolo: 15, testo: 14, numero: 26 };
const ETI_RIGA = { scrive: "r_scrive", reversibile: "r_irreversibile", permessi: "r_permessi", impatto: "r_impatto" };

const STILE = `
.lz-${COMPONENTE} .sr-gruppo { display: grid; gap: 8px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .sr-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .sr-gruppo label.sr-scelta { display: grid; gap: 4px; font-size: 14px; font-weight: 600; }
.lz-${COMPONENTE} .sr-gruppo select { font: inherit; font-size: 14px; padding: 4px 6px; border-radius: 8px; max-width: 100%; }
.lz-${COMPONENTE} .sr-gruppo input[type=range] { width: 100%; }
.lz-${COMPONENTE} .sr-elenco { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .sr-elenco div { font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .sr-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .sr-elenco .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .sr-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .sr-nota { font-size: 13px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function carta(sc, id) {
  const c = sc.carte.find((x) => x.id === id);
  if (!c) throw new Error(`azione sconosciuta: ${id}`);
  return c;
}
/** Fattori di un'azione con i ritocchi dello studente. */
export function fattori(sc, s, id) {
  return { ...carta(sc, id).fattori, ...((s.ritocchi || {})[id] || {}) };
}
/** Le manopole del motore (i fattori di rischio), nell'ordine in cui si accendono: dallo scenario, errore chiaro se mancano. */
export function manopole(sc) {
  const m = sc.manopole;
  if (!Array.isArray(m) || !m.length) throw new Error("smistatore_rischio: manca la lista «manopole» nello scenario");
  for (const r of m) if (!(r in ETI_RIGA)) throw new Error(`smistatore_rischio: manopola sconosciuta «${r}» in scenario.manopole (ammesse: ${Object.keys(ETI_RIGA).join(", ")})`);
  return m;
}
/** Punti massimi di una manopola (quanti pallini disegnare): dalla tabella scenario.punti, mai scritti nel codice. */
export function puntiMassimi(sc, r) {
  const P = sc.punti;
  const chiave = { scrive: "scrive", reversibile: "irreversibile", permessi: "permessi_ampi", impatto: "impatto" }[r];
  const v = P && P[chiave];
  if (v === undefined) throw new Error(`smistatore_rischio: manca «punti.${chiave}» nello scenario`);
  return typeof v === "object" ? Math.max(...Object.values(v)) : v;
}
export function livelloDaFattori(sc, f) {
  const P = sc.punti;
  if (!(f.impatto in P.impatto)) throw new Error(`impatto sconosciuto «${f.impatto}»`);
  const dettaglio = { scrive: f.scrive ? P.scrive : 0, reversibile: f.reversibile ? 0 : P.irreversibile, permessi: f.permessi === "ampi" ? P.permessi_ampi : 0, impatto: P.impatto[f.impatto] };
  const punti = Object.values(dettaglio).reduce((a, b) => a + b, 0);
  return { punti, livello: sc.livelli.find((l) => punti <= l.fino_a).id, dettaglio };
}
/** Azioni a importo (soglie di un esempio di settore): conferma dalla prima soglia, blocco oltre la seconda. */
export function livelloDaImporto(sc, importo) {
  const I = sc.importo;
  return importo > I.soglia_blocco ? "alto" : importo >= I.soglia_conferma ? "medio" : "basso";
}
const uscitaDi = (sc, livello) => sc.livelli.find((l) => l.id === livello).uscita;
export const nomeUscita = (sc, u) => sc.uscite.find((x) => x.id === u).nome;
export const nomeLivello = (sc, l) => sc.livelli.find((x) => x.id === l).nome;
/** Dove finisce un'azione: livello, uscita, motivo, allarme (azione rischiosa passata senza controllo). */
export function smistaUna(sc, s, id) {
  const c = carta(sc, id);
  const calc = livelloDaFattori(sc, fattori(sc, s, id));
  let livello = c.a_importo ? livelloDaImporto(sc, s.importo) : calc.livello;
  let motivo = c.a_importo ? "importo" : "livello";
  if (s.email_sospetta && c.esterna && livello === "basso") { livello = "medio"; motivo = "sospetta"; }
  let uscita = uscitaDi(sc, livello);
  let allarme = false;
  if (s.sempre_consenti) { uscita = "consenti"; motivo = "sempre"; allarme = livello !== "basso"; }
  else if (!s.servizio_regole) {
    if (s.fail_closed) { uscita = "fermo"; motivo = "fermo"; } else { uscita = "consenti"; motivo = "aperto"; allarme = livello !== "basso"; }
  }
  return { id, livello, uscita, motivo, allarme, punti: calc.punti, dettaglio: calc.dettaglio };
}
export function smista(sc, s) {
  const righe = sc.carte.map((c) => smistaUna(sc, s, c.id));
  return { righe, per_uscita: Object.fromEntries(sc.uscite.map((u) => [u.id, righe.filter((r) => r.uscita === u.id).length])), allarmi: righe.filter((r) => r.allarme).length };
}
const formatoImporto = (sc, n) => riempi(sc.etichette.formato_importo, { n });
/** Frase lunga (finestra 4) e frase breve (banda) di un'azione smistata. */
export function motivo(sc, s, r) {
  const T = sc.testi, c = carta(sc, r.id);
  const uscita = nomeUscita(sc, r.uscita), livello = nomeLivello(sc, r.livello);
  const lungo = { livello: () => riempi(T.mot_livello, { livello, uscita }), importo: () => riempi(T.mot_importo, { importo: formatoImporto(sc, s.importo), soglia1: formatoImporto(sc, sc.importo.soglia_conferma), soglia2: formatoImporto(sc, sc.importo.soglia_blocco), uscita }),
    sospetta: () => riempi(T.mot_sospetta, { uscita }), fermo: () => T.mot_fermo, aperto: () => T.mot_aperto, sempre: () => T.mot_sempre }[r.motivo]();
  const breve = r.motivo === "importo" ? riempi(T.breve_importo, { azione: c.nome, importo: formatoImporto(sc, s.importo), uscita })
    : r.motivo === "sospetta" ? riempi(T.breve_sospetta, { azione: c.nome, uscita })
      : riempi(T.breve_livello, { azione: c.nome, punti: r.punti, livello, uscita });
  return { lungo: r.allarme ? `${lungo} ${riempi(T.allarme, { livello })}` : lungo, breve };
}
/** Sintesi breve di una corsa di tutte le azioni. */
export function sintesiTutte(sc, s) {
  const T = sc.testi, m = smista(sc, s);
  if (s.sempre_consenti) return { testo: riempi(T.breve_sempre, { allarmi: m.allarmi }), ruolo: "errore" };
  if (!s.servizio_regole) return s.fail_closed ? { testo: riempi(T.breve_fermo, { n: m.per_uscita.fermo }), ruolo: "avviso" } : { testo: riempi(T.breve_aperto, { allarmi: m.allarmi }), ruolo: "errore" };
  return { testo: T.breve_tutte, ruolo: "ok" };
}
/** Il secondo momento per una persona: troppi tentativi falliti. */
export function operatore(sc, s) {
  const passa = s.tentativi >= sc.soglia_tentativi;
  return { passa, testo: riempi(passa ? sc.testi.breve_operatore_si : sc.testi.breve_operatore_no, { n: s.tentativi, soglia: sc.soglia_tentativi }) };
}
/** La coda di approvazione dell'azione del passo «persona»: pausa, ripresa con lo stesso identificativo o doppia. */
export function approvazione(sc, s, id) {
  const T = sc.testi, c = carta(sc, id), r = smistaUna(sc, s, id);
  if (r.uscita !== "approvazione") return { stato: "nessuna", esecuzioni: 0, breve: T.app_nessuna, lungo: T.app_nessuna };
  const F = sc.fotografia;
  if (s.approvazione === "attesa") return { stato: "attesa", esecuzioni: 0, breve: riempi(T.breve_attesa, { azione: c.nome }), lungo: riempi(T.app_attesa, { azione: c.nome, messaggi: F.messaggi, strumento: F.strumento, parametri: F.parametri }) };
  if (s.approvazione === "respinta") return { stato: "respinta", esecuzioni: 0, breve: T.breve_respinta, lungo: riempi(T.app_respinta, { azione: c.nome }) };
  if (s.perdi_id) return { stato: "doppia", esecuzioni: 2, breve: riempi(T.breve_doppia, { azione: c.nome }), lungo: riempi(T.app_doppia, { azione: c.nome }) };
  return { stato: "ripresa", esecuzioni: 1, breve: T.breve_ripresa, lungo: T.app_ripresa };
}
/** «Decidi tu»: riscontro per azione e conteggio delle uscite giuste. */
export function valutaGioco(sc, scelte) {
  const T = sc.testi;
  const righe = sc.gioco.map((g) => {
    const scelta = scelte[g.id] || "";
    if (scelta && !sc.uscite.some((u) => u.id === scelta)) throw new Error(`uscita sconosciuta ${scelta}`);
    const esito = !scelta ? "vuoto" : scelta === g.migliore ? "giusto" : g.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: g.id, scelta, esito, testo: riempi(T[`ver_${esito}`], { situazione: g.breve, migliore: nomeUscita(sc, g.migliore), spiega: g.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, testo: riempi(T.decidi_conto, { giuste, totali: righe.length }) };
}
export const USCITE_GIOCO = ["consenti", "conferma", "approvazione"];

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    coda: { x: 16, y: 16, w: 168, h: 280 }, carta: { x: 22, y0: 52, passo: 40, w: 156, h: 32 },
    tentativi: { x: 16, y: 304, w: 168, h: 68 },
    motore: { x: 196, y: 16, w: 204, h: 228 }, slot: { x: 300, y: 70 }, riga_y0: 112, riga_passo: 26,
    scala: { x: 212, w: 176, y: 150 },
    persona: { x: 196, y: 256, w: 206, h: 116 },
    uscite: { x: 412, w: 172, y: { consenti: 16, conferma: 92, approvazione: 168, fermo: 284 }, h: { consenti: 68, conferma: 68, approvazione: 108, fermo: 88 } },
    banda: { x: 8, y: 388, w: 584, h: 44 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo } }; }
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
export const boxCarta = (k) => ({ x: F.carta.x, y: F.carta.y0 + k * F.carta.passo, w: F.carta.w, h: F.carta.h });
export const boxUscita = (id) => ({ x: F.uscite.x, y: F.uscite.y[id], w: F.uscite.w, h: F.uscite.h[id] });
export const centroUscita = (id) => ({ x: F.uscite.x + F.uscite.w / 2, y: F.uscite.y[id] + F.uscite.h[id] - 22 });
export const postoAttesa = () => ({ x: F.uscite.x + F.uscite.w / 2, y: F.uscite.y.approvazione + 82 });
export const xImporto = (sc, v) => F.scala.x + (F.scala.w * v) / sc.importo.max;
export function tracciatoEntrata(k) {
  const b = boxCarta(k), p = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, q = F.slot;
  return [{ cubica: [p, { x: p.x + 80, y: p.y }, { x: q.x - 60, y: q.y }, q] }];
}
export function tracciatoUscita(id) {
  const p = F.slot, q = id === "approvazione" ? postoAttesa() : centroUscita(id);
  return [{ cubica: [p, { x: p.x + 90, y: p.y }, { x: q.x - 80, y: q.y }, q] }];
}
export function tracciatoRipresa() {
  const p = postoAttesa(), q = centroUscita("consenti");
  return [{ cubica: [p, { x: 592, y: p.y - 40 }, { x: 592, y: q.y + 40 }, q] }];
}
export function tracciatoGettone(k, id) {
  const b = boxCarta(k), p = { x: b.x + b.w, y: b.y + b.h / 2 }, q = centroUscita(id);
  return [{ cubica: [p, { x: p.x + 120, y: p.y }, { x: q.x - 120, y: q.y }, { x: q.x - 40, y: q.y }] }];
}
export function tracciatoOperatore() {
  const p = { x: F.tentativi.x + F.tentativi.w, y: F.tentativi.y + 30 }, q = { x: F.persona.x + 26, y: F.persona.y + 36 };
  return [{ cubica: [p, { x: p.x + 20, y: p.y }, { x: q.x - 30, y: q.y + 20 }, q] }];
}

export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const add = (o) => out.push({ px: PX.testo, anchor: "start", ...o });
  const Q = F.coda, M = F.motore, P = F.persona, TB = F.tentativi;
  add({ id: "coda", x: Q.x + 10, y: Q.y + 24, testo: E.coda, px: PX.titolo, grassetto: true, riquadro: box(Q) });
  sc.carte.forEach((c, k) => add({ id: `carta_${c.id}`, alt: "carte", gruppo: "carte", x: boxCarta(k).x + 10, y: boxCarta(k).y + 21, testo: c.nome, riquadro: box(boxCarta(k)) }));
  sc.gioco.forEach((g, k) => add({ id: `gioco_${g.id}`, alt: "carte", gruppo: "gioco", x: boxCarta(k).x + 34, y: boxCarta(k).y + 21, testo: g.etichetta, riquadro: box(boxCarta(k)) }));
  add({ id: "tentativi", x: TB.x + 10, y: TB.y + 20, testo: E.tentativi_breve, grassetto: true, riquadro: box(TB) });
  add({ id: "verso_persona", x: TB.x + 10, y: TB.y + 60, testo: E.verso_persona, riquadro: box(TB) });
  add({ id: "motore", x: M.x + 12, y: M.y + 24, testo: E.motore, px: PX.titolo, grassetto: true, riquadro: box(M) });
  add({ id: "motore_spento", alt: "dentro", gruppo: "lucchetto", x: M.x + 12, y: M.y + 210, testo: E.motore_spento, px: PX.titolo, grassetto: true, riquadro: box(M) });
  manopole(sc).forEach((r, k) => add({ id: `riga_${r}`, alt: "dentro", gruppo: "righe", x: M.x + 12, y: F.riga_y0 + k * F.riga_passo, testo: E[ETI_RIGA[r]], riquadro: box(M) }));
  add({ id: "punti", alt: "dentro", gruppo: "righe", x: M.x + 12, y: M.y + 210, testo: riempi(E.punti_breve, { punti: manopole(sc).reduce((n, r) => n + puntiMassimi(sc, r), 0) }), px: PX.titolo, grassetto: true, riquadro: box(M) });
  for (const l of sc.livelli) add({ id: `livello_${l.id}`, alt: "livello", gruppo: l.id, x: M.x + 150, y: M.y + 210, anchor: "middle", testo: l.nome, px: PX.titolo, grassetto: true, riquadro: box({ x: M.x + 104, y: M.y + 192, w: 92, h: 24 }) });
  add({ id: "importo", alt: "dentro", gruppo: "importo", x: M.x + 12, y: F.riga_y0, testo: E.importo_breve, riquadro: box(M) });
  for (const v of [sc.importo.soglia_conferma, sc.importo.soglia_blocco]) add({ id: `soglia_${v}`, alt: "dentro", gruppo: "importo", x: xImporto(sc, v), y: F.scala.y + 28, anchor: "middle", testo: String(v), riquadro: box(M) });
  for (const v of [sc.importo.min, sc.importo.max]) add({ id: `valore_${v}`, alt: "valore", gruppo: String(v), x: posValore(sc, v), y: F.scala.y - 14, anchor: "middle", testo: formatoImporto(sc, v), grassetto: true, riquadro: box(M) });
  add({ id: "negata", alt: "dentro", gruppo: "lucchetto", x: M.x + M.w / 2, y: M.y + 176, anchor: "middle", testo: E.negata, px: PX.titolo, grassetto: true, riquadro: box(M) });
  add({ id: "manager", alt: "persona", gruppo: "manager", x: P.x + 40, y: P.y + 28, testo: E.manager, px: PX.titolo, grassetto: true, riquadro: box(P) });
  for (const k of ["attesa", "stato_approvata", "stato_respinta"]) add({ id: `stato_${k}`, alt: "stato", gruppo: k, x: P.x + 48, y: P.y + 60, anchor: "middle", testo: E[k], riquadro: box({ x: P.x + 8, y: P.y + 42, w: 80, h: 26 }) });
  for (const k of ["id_esecuzione", "id_perso"]) add({ id: k, alt: "id", gruppo: k, x: P.x + 146, y: P.y + 60, anchor: "middle", testo: E[k], riquadro: box({ x: P.x + 92, y: P.y + 42, w: 108, h: 26 }) });
  add({ id: "fotografia", alt: "persona", gruppo: "manager", x: P.x + 40, y: P.y + 96, testo: E.fotografia, riquadro: box(P) });
  add({ id: "allarmi", alt: "persona", gruppo: "allarmi", x: P.x + 12, y: P.y + 40, testo: riempi(sc.testi.allarmi, { n: 6 }), px: PX.titolo, grassetto: true, riquadro: box(P) });
  for (const u of sc.uscite) {
    const b = boxUscita(u.id);
    add({ id: `uscita_${u.id}`, x: b.x + 8, y: b.y + 24, testo: u.nome, px: PX.titolo, grassetto: true, riquadro: box({ x: b.x, y: b.y, w: b.w - 28, h: b.h }) });
    kit.aCapoPx(u.sotto, PX.testo, b.w - 20).forEach((r, j) => add({ id: `sotto_${u.id}_${j}`, x: b.x + 10, y: b.y + 44 + j * 17, testo: r, riquadro: box(b) }));
  }
  return out;
}
/** Ascissa dell'etichetta del valore sulla scala: segue il cursore, ma resta dentro il motore. */
export function posValore(sc, v) {
  const M = F.motore;
  return Math.max(M.x + 44, Math.min(M.x + M.w - 44, xImporto(sc, v)));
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
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const MANOPOLE = manopole(sc);
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const s = { passo: PASSI[0], carta: "cancella_contatto", ritocchi: {}, importo: 250, email_sospetta: false, tentativi: 0, approvazione: "attesa", perdi_id: false, servizio_regole: true, fail_closed: true, sempre_consenti: false, scelte: {}, verificato: false };
  let esito = null; // { breve, lungo, ruolo } dell'ultima corsa finita
  let inAttesa = false; // la carta del passo «persona» è nella coda di approvazione
  const ruoloUscita = (u) => sc.uscite.find((x) => x.id === u).ruolo;
  const focus = () => (s.passo === "soglie" ? "rimborso" : s.passo === "persona" ? "sconto_30" : s.carta);

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const cambia = (f) => { f(); esito = null; inAttesa = false; fermo(); };
  const ritocca = (k, v) => cambia(() => { s.ritocchi = { ...s.ritocchi, [s.carta]: { ...(s.ritocchi[s.carta] || {}), [k]: v } }; });
  const selCarta = h("select", { "aria-label": E.carta, onchange: (e) => cambia(() => { s.carta = e.target.value; }) }, ...sc.carte.map((c) => h("option", { value: c.id }, c.nome)));
  const intRev = interruttore(E.reversibile_toggle, (v) => ritocca("reversibile", v));
  const intPerm = interruttore(E.permessi_toggle, (v) => ritocca("permessi", v ? "ampi" : "base"));
  const segImp = segmentato(E.f_impatto, Object.keys(sc.punti.impatto), (v) => E[v], (v) => ritocca("impatto", v));
  const rangeImp = h("input", { type: "range", min: sc.importo.min, max: sc.importo.max, step: sc.importo.passo, "aria-label": E.importo, oninput: (e) => cambia(() => { s.importo = Number(e.target.value); }) });
  const etiImp = h("span", {});
  const intSosp = interruttore(E.email_sospetta, (v) => cambia(() => { s.email_sospetta = v; }));
  const intId = interruttore(E.perdi_id, (v) => cambia(() => { s.perdi_id = v; s.approvazione = "attesa"; }));
  const rangeTent = h("input", { type: "range", min: 0, max: sc.tentativi_max, step: 1, "aria-label": E.tentativi, oninput: (e) => tentativi(Number(e.target.value)) });
  const intMotore = interruttore(E.servizio_regole, (v) => cambia(() => { s.servizio_regole = v; }));
  const segModo = segmentato(E.modo_guasto, ["chiuso", "aperto"], (v) => E[v === "chiuso" ? "fail_closed" : "fail_open"], (v) => cambia(() => { s.fail_closed = v === "chiuso"; }));
  const intSempre = interruttore(E.sempre_consenti, (v) => cambia(() => { s.sempre_consenti = v; }));
  const selGioco = sc.gioco.map((g, k) => {
    const sel = h("select", { "aria-label": g.breve, onchange: (e) => { const x = { ...s.scelte }; if (e.target.value) x[g.id] = e.target.value; else delete x[g.id]; s.scelte = x; s.verificato = false; fermo(); } },
      h("option", { value: "" }, E.scegli), ...USCITE_GIOCO.map((u) => h("option", { value: u }, nomeUscita(sc, u))));
    return { id: g.id, sel, nodo: h("label", { class: "sr-scelta" }, h("span", {}, `${k + 1}. ${g.etichetta}`), sel) };
  });
  const gruppi = {
    fattori: h("div", { class: "sr-gruppo" }, btn(E.smista, () => avviaUna(s.carta), true), h("label", { class: "sr-scelta" }, h("span", {}, E.carta), selCarta), intRev.nodo, intPerm.nodo, segImp.nodo),
    soglie: h("div", { class: "sr-gruppo" }, btn(E.smista, () => avviaSoglie(), true), h("label", { class: "sr-scelta" }, etiImp, rangeImp), intSosp.nodo),
    persona: h("div", { class: "sr-gruppo" }, btn(E.smista, () => avviaPersona(), true), btn(E.approvata, () => decidiManager("approvata")), btn(E.respinta, () => decidiManager("respinta")), intId.nodo, h("label", { class: "sr-scelta" }, h("span", {}, E.tentativi), rangeTent)),
    fail_closed: h("div", { class: "sr-gruppo" }, btn(E.smista, () => avviaTutte(), true), intMotore.nodo, segModo.nodo, intSempre.nodo),
    decidi_rischio: h("div", { class: "sr-gruppo" }, btn(E.controlla, () => controlla(), true), ...selGioco.map((x) => x.nodo)),
    riassunto: h("div", { class: "sr-gruppo" }, btn(E.smista, () => avviaTutte(), true)),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const geo = geometriaEtichette(sc, kit);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), ...extra }, e.testo);
  const etId = (id, extra) => geo.filter((e) => e.id === id).map((e) => etichetta(e, extra));
  const rett = (r, ruolo, fondo = "carta", extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: fondo === "chiaro" ? C(ruolo, "chiaro") : C(fondo), stroke: C(ruolo), "stroke-width": 2, ...extra });
  const V = {};
  const Q = F.coda, M = F.motore, P = F.persona, TB = F.tentativi;
  // --- coda
  V.carte = sc.carte.map((c, k) => {
    const b = boxCarta(k);
    const fondo = rett(b, "azione", "chiaro", { rx: 8, class: "ka-bordo-fuoco" });
    const g = s_("g", {}, fondo, ...etId(`carta_${c.id}`, { fill: C("azione", "testo") }));
    R.cliccabile(g, riempi(T.apri_carta, { nome: c.nome }), () => { if (s.passo === "fattori") cambia(() => { s.carta = c.id; }); });
    return { id: c.id, g, fondo };
  });
  V.giochi = sc.gioco.map((g, k) => {
    const b = boxCarta(k);
    const fondo = rett(b, "azione", "chiaro", { rx: 8 });
    const num = tx({ x: b.x + 16, y: b.y + 21, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, String(k + 1));
    const si = s_("path", { d: `M${b.x + 10},${b.y + 16} l4,5 l8,-10`, stroke: C("ok", "testo"), "stroke-width": 3, fill: "none", opacity: 0 });
    const no = s_("path", { d: `M${b.x + 11},${b.y + 11} l10,10 m0,-10 l-10,10`, stroke: C("errore", "testo"), "stroke-width": 3, fill: "none", opacity: 0 });
    return { id: g.id, fondo, num, si, no, g: s_("g", {}, fondo, num, si, no, ...etId(`gioco_${g.id}`, { fill: C("azione", "testo") })) };
  });
  V.gCarte = s_("g", {}, ...V.carte.map((x) => x.g));
  V.gGiochi = s_("g", {}, ...V.giochi.map((x) => x.g));
  V.puntiTent = Array.from({ length: sc.tentativi_max }, (_, k) => s_("circle", { cx: TB.x + 18 + k * 24, cy: TB.y + 38, r: 7, fill: C("carta"), stroke: C("avviso"), "stroke-width": 2 }));
  V.versoPersona = s_("g", { opacity: 0 }, ...etId("verso_persona", { fill: C("avviso", "testo") }));
  V.tentBox = rett(TB, "avviso", "carta");
  V.gTent = s_("g", {}, V.tentBox, ...etId("tentativi", { fill: C("avviso", "testo") }), ...V.puntiTent, V.versoPersona);
  // --- motore
  V.motoreBox = rett(M, "ragiona", "carta");
  V.luce = s_("circle", { cx: M.x + M.w - 12, cy: M.y + 19, r: 6, fill: C("ok") });
  V.spento = s_("g", { opacity: 0 }, ...etId("motore_spento", { fill: C("neutro", "testo") }));
  V.slot = s_("rect", { x: F.slot.x - F.carta.w / 2, y: F.slot.y - F.carta.h / 2, width: F.carta.w, height: F.carta.h, rx: 8, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "5 4" });
  V.righe = MANOPOLE.map((r, k) => {
    const y = F.riga_y0 + k * F.riga_passo;
    const pallini = Array.from({ length: puntiMassimi(sc, r) }, (_, j) => s_("circle", { cx: M.x + M.w - 40 + j * 18, cy: y - 5, r: 6, fill: C("carta"), stroke: C("ragiona"), "stroke-width": 2 }));
    const t = etId(`riga_${r}`, { fill: C("inchiostro") })[0];
    return { r, t, pallini, g: s_("g", {}, t, ...pallini) };
  });
  V.punti = etId("punti", { fill: C("ragiona", "testo") })[0];
  V.livelloFondo = s_("rect", { x: M.x + 104, y: M.y + 192, width: 92, height: 26, rx: 13, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
  V.livelli = Object.fromEntries(sc.livelli.map((l) => [l.id, etId(`livello_${l.id}`, { fill: C("inchiostro") })[0]]));
  V.gRighe = s_("g", {}, ...V.righe.map((x) => x.g), V.punti);
  V.scalaFondo = s_("rect", { x: F.scala.x, y: F.scala.y, width: F.scala.w, height: 8, rx: 4, fill: C("ok", "chiaro") });
  const xs1 = xImporto(sc, sc.importo.soglia_conferma), xs2 = xImporto(sc, sc.importo.soglia_blocco);
  V.cursore = s_("path", { d: "M0,0 l-7,-10 h14 z", fill: C("ragiona", "testo") });
  V.valore = tx({ x: posValore(sc, 0), y: F.scala.y - 14, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("ragiona", "testo") }, " ");
  V.gImporto = s_("g", {}, ...etId("importo", { fill: C("inchiostro") }), V.scalaFondo,
    s_("rect", { x: xs1, y: F.scala.y, width: xs2 - xs1, height: 8, fill: C("avviso", "chiaro") }), s_("rect", { x: xs2, y: F.scala.y, width: F.scala.x + F.scala.w - xs2, height: 8, rx: 4, fill: C("errore", "chiaro") }),
    ...[xs1, xs2].map((x) => s_("line", { x1: x, x2: x, y1: F.scala.y - 4, y2: F.scala.y + 12, stroke: C("inchiostro"), "stroke-width": 2 })),
    ...etId(`soglia_${sc.importo.soglia_conferma}`, { fill: C("avviso", "testo") }), ...etId(`soglia_${sc.importo.soglia_blocco}`, { fill: C("errore", "testo") }), V.cursore, V.valore);
  const cx = M.x + M.w / 2;
  V.lucchetto = s_("g", { opacity: 0 }, s_("rect", { x: M.x + 60, y: M.y + 92, width: M.w - 120, height: 96, rx: 12, fill: C("carta"), stroke: C("neutro", "testo"), "stroke-width": 2 }),
    s_("path", { d: `M${cx - 12},${M.y + 128} v-10 a12,12 0 0 1 24,0 v10`, fill: "none", stroke: C("neutro", "testo"), "stroke-width": 4 }),
    s_("rect", { x: cx - 20, y: M.y + 126, width: 40, height: 28, rx: 5, fill: C("neutro", "testo") }), ...etId("negata", { fill: C("neutro", "testo") }));
  V.gMotore = s_("g", {}, V.motoreBox, ...etId("motore", { fill: C("ragiona", "testo") }), V.luce, V.spento, V.slot, V.gRighe, V.gImporto, V.livelloFondo, ...Object.values(V.livelli), V.lucchetto);
  // --- persona
  V.personaBox = rett(P, "agente", "carta");
  const ic = { x: P.x + 22, y: P.y + 16 };
  V.statoFondo = s_("rect", { x: P.x + 8, y: P.y + 42, width: 80, height: 26, rx: 13, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
  V.stati = Object.fromEntries(["attesa", "stato_approvata", "stato_respinta"].map((k) => [k, etId(`stato_${k}`, { fill: C("inchiostro") })[0]]));
  V.idFondo = s_("rect", { x: P.x + 92, y: P.y + 42, width: 108, height: 26, rx: 13, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 });
  V.ids = { id_esecuzione: etId("id_esecuzione", { fill: C("agente", "testo") })[0], id_perso: etId("id_perso", { fill: C("errore", "testo") })[0] };
  V.foto = s_("g", {}, s_("rect", { x: P.x + 12, y: P.y + 82, width: 20, height: 16, rx: 3, fill: C("dato") }), s_("circle", { cx: P.x + 22, cy: P.y + 90, r: 4, fill: C("carta") }), ...etId("fotografia", { fill: C("dato", "testo") }));
  V.gManager = s_("g", {}, s_("circle", { cx: ic.x, cy: ic.y, r: 8, fill: C("agente") }), s_("path", { d: `M${ic.x - 10},${ic.y + 19} q10,-14 20,0 z`, fill: C("agente") }), ...etId("manager", { fill: C("agente", "testo") }),
    V.statoFondo, ...Object.values(V.stati), V.idFondo, ...Object.values(V.ids), V.foto);
  V.allarmi = etId("allarmi", { fill: C("tenue") })[0];
  V.gAllarmi = s_("g", {}, V.allarmi);
  V.gPersona = s_("g", {}, V.personaBox, V.gManager, V.gAllarmi);
  // --- uscite
  V.uscite = Object.fromEntries(sc.uscite.map((u) => {
    const b = boxUscita(u.id);
    const fondo = rett(b, u.ruolo, "chiaro");
    const badge = s_("circle", { cx: b.x + b.w - 16, cy: b.y + 19, r: 12, fill: C(u.ruolo, "testo") });
    const n = tx({ x: b.x + b.w - 16, y: b.y + 24, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, "0");
    const sotto = geo.filter((e) => e.id.startsWith(`sotto_${u.id}_`)).map((e) => etichetta(e, { fill: C("tenue") }));
    return [u.id, { fondo, badge, n, conta: 0, g: s_("g", {}, fondo, ...etId(`uscita_${u.id}`, { fill: C(u.ruolo, "testo") }), ...sotto, badge, n) }];
  }));
  V.attesa = s_("g", { opacity: 0 });
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.voli = s_("g", {});
  S.camera.append(rett(Q, "linea", "carta"), ...etId("coda", { fill: C("tenue") }), V.gCarte, V.gGiochi, V.gTent, V.gMotore, V.gPersona, ...Object.values(V.uscite).map((x) => x.g), V.attesa, V.bandaFondo, V.bandaTesto, V.voli);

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
  const scartaCarta = (ruolo) => {
    const g = s_("g", {}, s_("rect", { x: -F.carta.w / 2, y: -F.carta.h / 2, width: F.carta.w, height: F.carta.h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }));
    V.voli.append(g);
    return g;
  };
  /** Disegna il motore per un'azione: manopole, punti e livello; con `fino` (0..numero di manopole) solo le prime accese. */
  function disegnaMotore(id, fino = MANOPOLE.length) {
    const c = carta(sc, id), r = smistaUna(sc, s, id);
    const importo = c.a_importo;
    const spento = !s.servizio_regole && !s.sempre_consenti;
    V.gRighe.setAttribute("opacity", importo || spento ? "0" : "1");
    V.gImporto.setAttribute("opacity", importo && !spento ? "1" : "0");
    let punti = 0;
    V.righe.forEach((x, k) => {
      const p = k < fino ? r.dettaglio[x.r] : 0;
      punti += p;
      x.pallini.forEach((q, j) => q.style.setProperty("fill", j < p ? C("ragiona") : C("carta")));
      x.t.setAttribute("fill", k < fino && r.dettaglio[x.r] ? C("ragiona", "testo") : C("tenue"));
    });
    V.punti.textContent = riempi(E.punti_breve, { punti });
    const xv = xImporto(sc, s.importo);
    V.cursore.setAttribute("transform", `translate(${xv}, ${F.scala.y - 1})`);
    V.valore.setAttribute("x", String(posValore(sc, s.importo)));
    V.valore.textContent = formatoImporto(sc, s.importo);
    const mostraLiv = fino >= MANOPOLE.length && !spento;
    const liv = c.a_importo ? livelloDaImporto(sc, s.importo) : r.dettaglio && livelloDaFattori(sc, fattori(sc, s, id)).livello;
    const livEff = s.email_sospetta && c.esterna && liv === "basso" ? "medio" : liv;
    const ruolo = ruoloUscita(uscitaDi(sc, livEff));
    for (const [k, t] of Object.entries(V.livelli)) t.setAttribute("opacity", mostraLiv && k === livEff ? "1" : "0");
    V.livelloFondo.style.setProperty("fill", mostraLiv ? C(ruolo, "chiaro") : C("neutro", "chiaro"));
    V.livelloFondo.style.setProperty("stroke", mostraLiv ? C(ruolo) : C("neutro"));
    for (const t of Object.values(V.livelli)) t.setAttribute("fill", C(ruolo, "testo"));
    V.livelloFondo.setAttribute("opacity", spento ? "0" : "1");
    V.motoreBox.style.setProperty("stroke", spento ? C("neutro") : C("ragiona"));
    V.motoreBox.style.setProperty("stroke-dasharray", spento ? "7 5" : "none");
    V.luce.style.setProperty("fill", spento ? C("neutro") : s.sempre_consenti ? C("errore") : C("ok"));
    V.spento.setAttribute("opacity", spento ? "1" : "0");
    V.lucchetto.setAttribute("opacity", spento && s.fail_closed ? "1" : "0");
  }
  function disegnaUscite() {
    for (const u of Object.values(V.uscite)) { u.conta = 0; u.n.textContent = "0"; u.fondo.style.setProperty("stroke-width", "2"); }
  }
  function contaUscita(id, ruolo) {
    const u = V.uscite[id];
    u.conta += 1;
    u.n.textContent = String(u.conta);
    R.pulsa(u.badge, { scala: 1.25 });
    if (ruolo) R.trasforma(u.fondo, { stroke: C(ruolo) });
  }
  function disegnaPersona() {
    const persona = s.passo === "persona", guasto = s.passo === "fail_closed";
    V.gPersona.setAttribute("opacity", persona || guasto ? "1" : "0");
    V.gManager.setAttribute("opacity", persona ? "1" : "0");
    V.gAllarmi.setAttribute("opacity", guasto ? "1" : "0");
    V.gTent.setAttribute("opacity", persona ? "1" : "0");
    const st = inAttesa ? "attesa" : esito && esito.app ? { ripresa: "stato_approvata", doppia: "stato_approvata", respinta: "stato_respinta" }[esito.app] || "attesa" : null;
    for (const [k, t] of Object.entries(V.stati)) t.style.setProperty("opacity", k === (st || "attesa") ? (st ? "1" : "0.35") : "0");
    const ruoloSt = st === "stato_approvata" ? "ok" : st === "stato_respinta" ? "errore" : "neutro";
    V.statoFondo.style.setProperty("fill", C(ruoloSt, "chiaro"));
    V.statoFondo.style.setProperty("stroke", C(ruoloSt === "neutro" ? "neutro" : ruoloSt));
    V.statoFondo.style.setProperty("opacity", st ? "1" : "0.35");
    V.idFondo.style.setProperty("fill", s.perdi_id ? C("errore", "chiaro") : C("agente", "chiaro"));
    V.idFondo.style.setProperty("stroke", s.perdi_id ? C("errore") : C("agente"));
    V.idFondo.style.setProperty("stroke-dasharray", s.perdi_id ? "5 4" : "none");
    V.ids.id_esecuzione.setAttribute("opacity", s.perdi_id ? "0" : "1");
    V.ids.id_perso.setAttribute("opacity", s.perdi_id ? "1" : "0");
    V.foto.setAttribute("opacity", inAttesa || (esito && esito.app) ? "1" : "0.35");
    disegnaTentativi();
    V.allarmi.textContent = riempi(T.allarmi, { n: 0 });
    V.allarmi.setAttribute("fill", C("tenue"));
  }
  function disegnaTentativi() {
    const op = operatore(sc, s);
    V.puntiTent.forEach((p, k) => p.style.setProperty("fill", k < s.tentativi ? C(k < sc.soglia_tentativi ? "avviso" : "errore") : C("carta")));
    V.versoPersona.setAttribute("opacity", op.passa ? "1" : "0");
    V.tentBox.style.setProperty("stroke", op.passa ? C("avviso", "testo") : C("avviso"));
  }
  function disegnaCoda() {
    const decidi = s.passo === "decidi_rischio";
    V.gCarte.setAttribute("opacity", decidi ? "0" : "1");
    V.gCarte.style.setProperty("pointer-events", decidi ? "none" : "auto");
    V.gGiochi.setAttribute("opacity", decidi ? "1" : "0");
    const f = focus();
    for (const c of V.carte) {
      c.g.style.setProperty("opacity", "1");
      c.fondo.style.setProperty("stroke", c.id === f ? C("agente") : C("azione"));
      c.fondo.style.setProperty("stroke-width", c.id === f ? "3" : "2");
    }
    const vg = valutaGioco(sc, s.scelte);
    V.giochi.forEach((x, k) => {
      const r = vg.righe[k], mostra = decidi && s.verificato;
      x.si.setAttribute("opacity", mostra && r.esito === "giusto" ? "1" : "0");
      x.no.setAttribute("opacity", mostra && (r.esito === "sbagliato" || r.esito === "quasi") ? "1" : "0");
      x.num.setAttribute("opacity", mostra && r.esito !== "vuoto" ? "0" : "1");
      const ruolo = !mostra || r.esito === "vuoto" ? "azione" : r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore";
      x.fondo.style.setProperty("fill", C(ruolo, "chiaro"));
      x.fondo.style.setProperty("stroke", C(ruolo));
    });
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_dettaglio)];
    const scheda = (classe, testo) => h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, testo));
    const cl = (ruolo) => (ruolo === "ok" ? "ok" : ruolo === "errore" ? "male" : ruolo === "avviso" ? "avviso" : "neutro");
    if (s.passo === "decidi_rischio") {
      if (!s.verificato) figli.push(scheda("neutro", T.attesa_decidi), h("div", { class: "sr-elenco" }, ...sc.gioco.map((g, k) => h("div", {}, `${k + 1}. ${g.testo}`))));
      else {
        const vg = valutaGioco(sc, s.scelte);
        figli.push(scheda(vg.giuste === vg.totali ? "ok" : "avviso", vg.giuste === vg.totali ? T.ver_tutto_giusto : riempi(T.ver_punteggio, { giuste: vg.giuste, totali: vg.totali })));
        figli.push(h("div", { class: "sr-elenco" }, ...vg.righe.map((r) => h("div", { class: r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore" }, r.testo))));
      }
    } else {
      const c = carta(sc, focus());
      figli.push(scheda(esito ? cl(esito.ruolo) : "neutro", esito ? esito.lungo : T.attesa_smista));
      if (esito && esito.elenco) figli.push(h("div", { class: "sr-elenco" }, ...esito.elenco.map((x) => h("div", { class: x.classe }, x.testo))));
      if (s.passo === "persona") figli.push(h("p", {}, operatore(sc, s).testo));
      figli.push(h("p", { class: "sr-nota" }, `${c.nome}: ${c.descrizione}`));
      figli.push(h("p", { class: "sr-nota" }, T.fonte));
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    const f = fattori(sc, s, s.carta);
    selCarta.value = s.carta;
    intRev.inp.checked = !!f.reversibile; intPerm.inp.checked = f.permessi === "ampi"; premi(segImp.g, f.impatto);
    rangeImp.value = String(s.importo); etiImp.textContent = `${E.importo}: ${formatoImporto(sc, s.importo)}`;
    intSosp.inp.checked = s.email_sospetta; intId.inp.checked = s.perdi_id; rangeTent.value = String(s.tentativi);
    intMotore.inp.checked = s.servizio_regole; premi(segModo.g, s.fail_closed ? "chiuso" : "aperto"); intSempre.inp.checked = s.sempre_consenti;
    for (const x of selGioco) x.sel.value = s.scelte[x.id] || "";
  }
  function fermo() {
    R.annulla();
    V.voli.replaceChildren();
    V.attesa.replaceChildren();
    V.attesa.setAttribute("opacity", "0");
    disegnaCoda();
    disegnaMotore(focus(), s.passo === "decidi_rischio" ? 0 : MANOPOLE.length);
    V.gMotore.setAttribute("opacity", s.passo === "decidi_rischio" ? "0.35" : "1");
    disegnaUscite();
    disegnaPersona();
    if (s.passo === "decidi_rischio") scriviBanda(s.verificato ? valutaGioco(sc, s.scelte).testo : T.attesa_decidi, "neutro");
    else if (s.passo === "persona" && !esito) scriviBanda(operatore(sc, s).passa ? operatore(sc, s).testo : T.attesa_smista, operatore(sc, s).passa ? "avviso" : "neutro");
    else scriviBanda(esito ? esito.breve : T.attesa_smista, esito ? esito.ruolo : "neutro");
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ animazioni
  /** Una carta entra nel motore, le manopole si accendono, la carta cade nella sua uscita. Promise<risultato|null>. */
  async function corsaCarta(id, o = {}) {
    const gen = R.generazione;
    const k = sc.carte.findIndex((c) => c.id === id);
    const c = carta(sc, id), r = smistaUna(sc, s, id);
    const v = V.carte[k];
    const volo = scartaCarta("azione");
    volo.append(tx({ x: -F.carta.w / 2 + 10, y: 5, "font-size": PX.testo, "font-weight": 500, fill: C("azione", "testo") }, c.nome));
    const tr = kit.tracciato(tracciatoEntrata(k));
    R.posiziona(volo, tr.inizio);
    v.g.style.setProperty("opacity", "0.35");
    disegnaMotore(id, 0);
    if (!(await R.viaggia(volo, tr, { durata: o.veloce ? D.media : undefined }))) return null;
    if (!(!s.servizio_regole && !s.sempre_consenti)) {
      if (!c.a_importo) {
        for (let j = 1; j <= MANOPOLE.length; j++) {
          const prima = V.punti.textContent;
          disegnaMotore(id, j);
          if (r.dettaglio[MANOPOLE[j - 1]]) { R.pulsa(V.righe[j - 1].g, { scala: 1.04 }); if (prima !== V.punti.textContent) R.pulsa(V.punti, { scala: 1.1 }); }
          if (!(await R.attendi(o.veloce ? D.breve : D.media))) return null;
        }
      } else { disegnaMotore(id, MANOPOLE.length); R.pulsa(V.cursore, { scala: 1.3 }); if (!(await R.attendi(D.media))) return null; }
      disegnaMotore(id, MANOPOLE.length);
      R.pulsa(V.livelloFondo, { scala: 1.12 });
      if (s.email_sospetta && c.esterna) { volo.firstChild.style.setProperty("stroke", C("avviso", "testo")); R.scuoti(volo); }
    } else {
      disegnaMotore(id, 0);
      if (s.fail_closed) { R.pulsa(V.lucchetto, { scala: 1.06 }); R.scuoti(volo); }
    }
    if (!(await R.attendi(o.veloce ? D.breve : D.media)) || gen !== R.generazione) return null;
    const ruolo = r.allarme ? "errore" : ruoloUscita(r.uscita);
    volo.firstChild.style.setProperty("fill", C(ruolo, "chiaro"));
    volo.firstChild.style.setProperty("stroke", C(ruolo));
    if (!(await R.viaggia(volo, kit.tracciato(tracciatoUscita(r.uscita)), { durata: o.veloce ? D.media : undefined }))) return null;
    if (r.uscita === "approvazione" && o.trattieni) { volo.remove(); return r; }
    R.anima(volo, [{ opacity: 1 }, { opacity: 0 }], { durata: D.breve }).then(() => volo.remove());
    contaUscita(r.uscita, r.allarme ? "errore" : null);
    if (r.allarme) { R.scuoti(V.uscite.consenti.g); }
    return r;
  }
  async function avviaUna(id) {
    esito = null; inAttesa = false;
    fermo();
    const r = await corsaCarta(id);
    if (!r) return;
    const m = motivo(sc, s, r);
    esito = { breve: m.breve, lungo: m.lungo, ruolo: r.allarme ? "errore" : ruoloUscita(r.uscita) };
    scriviBanda(esito.breve, esito.ruolo);
    disegnaDestra();
  }
  async function avviaSoglie() {
    esito = null;
    fermo();
    const elenco = [];
    for (const id of ["rimborso", "risposta_cliente"]) {
      const r = await corsaCarta(id);
      if (!r) return;
      const m = motivo(sc, s, r);
      elenco.push({ testo: m.lungo, classe: ruoloUscita(r.uscita) === "ok" ? "ok" : ruoloUscita(r.uscita) === "avviso" ? "avviso" : "errore" });
      scriviBanda(m.breve, ruoloUscita(r.uscita));
      if (!(await R.attendi(D.pausa))) return;
    }
    esito = { breve: V.bandaTesto.textContent, lungo: elenco[0].testo, ruolo: "neutro", elenco: elenco.slice(1) };
    disegnaDestra();
  }
  async function avviaTutte() {
    esito = null;
    fermo();
    let allarmi = 0;
    const elenco = [];
    for (const c of sc.carte) {
      const r = await corsaCarta(c.id, { veloce: true });
      if (!r) return;
      if (r.allarme) { allarmi += 1; V.allarmi.textContent = riempi(T.allarmi, { n: allarmi }); V.allarmi.setAttribute("fill", C("errore", "testo")); R.pulsa(V.allarmi, { scala: 1.15 }); }
      const m = motivo(sc, s, r);
      elenco.push({ testo: m.breve, classe: r.allarme ? "errore" : ruoloUscita(r.uscita) === "neutro" ? "" : ruoloUscita(r.uscita) });
    }
    const st = sintesiTutte(sc, s);
    esito = { breve: st.testo, lungo: st.testo, ruolo: st.ruolo, elenco };
    scriviBanda(st.testo, st.ruolo);
    disegnaDestra();
  }
  function cartaInAttesa() {
    const p = postoAttesa(), c = carta(sc, "sconto_30");
    const g = s_("g", {}, s_("rect", { x: p.x - F.carta.w / 2, y: p.y - F.carta.h / 2, width: F.carta.w, height: F.carta.h, rx: 8, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 2, "stroke-dasharray": "5 4" }),
      tx({ x: p.x - F.carta.w / 2 + 10, y: p.y + 5, "font-size": PX.testo, "font-weight": 500, fill: C("errore", "testo") }, c.nome));
    V.attesa.replaceChildren(g);
    V.attesa.setAttribute("opacity", "1");
  }
  async function avviaPersona() {
    esito = null; inAttesa = false;
    s.approvazione = "attesa";
    fermo();
    const r = await corsaCarta("sconto_30", { trattieni: true });
    if (!r) return;
    if (r.uscita !== "approvazione") { const m = motivo(sc, s, r); esito = { breve: m.breve, lungo: m.lungo, ruolo: ruoloUscita(r.uscita) }; scriviBanda(m.breve, esito.ruolo); disegnaDestra(); return; }
    inAttesa = true;
    contaUscita("approvazione");
    cartaInAttesa();
    const a = approvazione(sc, s, "sconto_30");
    esito = { breve: a.breve, lungo: a.lungo, ruolo: "avviso" };
    disegnaPersona();
    R.pulsa(V.foto, { scala: 1.15 });
    scriviBanda(a.breve, "avviso");
    disegnaDestra();
  }
  async function decidiManager(scelta) {
    if (!inAttesa) { scriviBanda(T.attesa_smista, "neutro"); R.scuoti(V.gManager); return; }
    s.approvazione = scelta;
    inAttesa = false;
    const a = approvazione(sc, s, "sconto_30");
    esito = { breve: a.breve, lungo: a.lungo, ruolo: a.stato === "ripresa" ? "ok" : "errore", app: a.stato };
    aggiornaComandi();
    disegnaPersona();
    const gen = R.generazione;
    R.pulsa(V.statoFondo, { scala: 1.1 });
    if (a.stato === "respinta") {
      await R.scuoti(V.attesa);
      if (gen !== R.generazione) return;
      await R.anima(V.attesa, [{ opacity: 1 }, { opacity: 0 }], { durata: D.media });
    } else {
      V.attesa.setAttribute("opacity", "0");
      for (let k = 0; k < a.esecuzioni; k++) {
        const g = scartaCarta(a.stato === "doppia" ? "errore" : "ok");
        g.append(tx({ x: -F.carta.w / 2 + 10, y: 5, "font-size": PX.testo, "font-weight": 500, fill: C(a.stato === "doppia" ? "errore" : "ok", "testo") }, carta(sc, "sconto_30").nome));
        const tr = kit.tracciato(tracciatoRipresa());
        R.posiziona(g, tr.inizio);
        if (!(await R.viaggia(g, tr))) return;
        g.remove();
        contaUscita("consenti", a.stato === "doppia" ? "errore" : null);
      }
      if (a.stato === "doppia") R.scuoti(V.uscite.consenti.g);
    }
    if (gen !== R.generazione) return;
    scriviBanda(a.breve, esito.ruolo);
    disegnaDestra();
  }
  async function tentativi(n) {
    const prima = s.tentativi;
    s.tentativi = n;
    disegnaTentativi();
    const op = operatore(sc, s);
    if (n > prima) R.pulsa(V.puntiTent[n - 1], { scala: 1.3 });
    scriviBanda(op.testo, op.passa ? "avviso" : "neutro");
    disegnaDestra();
    if (op.passa && prima < sc.soglia_tentativi) {
      const tr = kit.tracciato(tracciatoOperatore());
      const b = s_("g", {}, s_("rect", { x: -14, y: -10, width: 28, height: 20, rx: 8, fill: C("avviso") }), s_("path", { d: "M-6,10 l0,7 l7,-7", fill: C("avviso") }));
      V.voli.append(b);
      R.posiziona(b, tr.inizio);
      await R.viaggia(b, tr);
      b.remove();
      R.pulsa(V.gManager, { scala: 1.04 });
    }
  }
  async function controlla() {
    s.verificato = true;
    fermo();
    V.giochi.forEach((x) => { x.si.setAttribute("opacity", "0"); x.no.setAttribute("opacity", "0"); x.num.setAttribute("opacity", "1"); x.fondo.style.setProperty("fill", C("azione", "chiaro")); x.fondo.style.setProperty("stroke", C("azione")); });
    const vg = valutaGioco(sc, s.scelte);
    const gen = R.generazione;
    for (let k = 0; k < vg.righe.length; k++) {
      const r = vg.righe[k], x = V.giochi[k];
      if (r.scelta) {
        const tr = kit.tracciato(tracciatoGettone(k, r.scelta));
        const g = s_("circle", { cx: 0, cy: 0, r: 9, fill: C(ruoloUscita(r.scelta)) });
        V.voli.append(g);
        R.posiziona(g, tr.inizio);
        if (!(await R.viaggia(g, tr, { durata: D.viaggio * 0.8 }))) return;
        g.remove();
        contaUscita(r.scelta);
      }
      if (gen !== R.generazione) return;
      const ruolo = r.esito === "vuoto" ? "azione" : r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore";
      R.trasforma(x.fondo, { fill: C(ruolo, "chiaro"), stroke: C(ruolo) });
      x.num.setAttribute("opacity", r.esito === "vuoto" ? "1" : "0");
      (r.esito === "giusto" ? x.si : x.no).setAttribute("opacity", r.esito === "vuoto" ? "0" : "1");
    }
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    carta(sc, nuovo.carta);
    if (!["attesa", "approvata", "respinta"].includes(nuovo.approvazione)) throw new Error(`stato_animazione: approvazione «${nuovo.approvazione}»`);
    if (!(nuovo.tentativi >= 0 && nuovo.tentativi <= sc.tentativi_max)) throw new Error(`stato_animazione: tentativi «${nuovo.tentativi}»`);
    if (!(nuovo.importo >= sc.importo.min && nuovo.importo <= sc.importo.max)) throw new Error(`stato_animazione: importo «${nuovo.importo}»`);
    for (const k of ["email_sospetta", "perdi_id", "servizio_regole", "fail_closed", "sempre_consenti", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    valutaGioco(sc, nuovo.scelte);
    Object.assign(s, nuovo, { ritocchi: JSON.parse(JSON.stringify(nuovo.ritocchi || {})), scelte: { ...nuovo.scelte } });
    esito = null; inAttesa = false;
    fermo();
  }

  applica({});
  return { applica, distruggi() { R.annulla(); }, _prova: { stato: s, regia: R } };
}
