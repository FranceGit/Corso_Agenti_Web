// Lezione interattiva "Uguale fra sei mesi" (PO2.2, approfondimento di O2), fatta con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Tre viste del repo della finzione «campagne-crm»:
//  - dipendenze: le righe di requirements.txt entrano una alla volta nell'immagine, oggi o fra sei mesi, con o senza
//    versioni fissate; le dipendenze che nessun file chiama cadono fuori; l'immagine base cambia etichetta (versioni
//    illustrative); la porta pubblicata dal compose si sceglie fra «a tutta la rete» e «solo questo computer»;
//  - chiave e test: la chiave viaggia verso il suo posto (repo, variabile d'ambiente, assente); tre giri dello stesso
//    test fanno scendere l'etichetta scritta dal modello (vero o finto) nel CRM e accendono la luce dell'esito;
//  - i controlli: 8 etichette tipo (come il banco del correttore) scendono lungo lo scivolo, si fermano davanti a ogni
//    controllo nell'ordine scelto e, quando un controllo scatta, viaggiano sul cavo fino al loro cesto (verde se e'
//    quello atteso, rosso se no). Sotto la scena i tre indicatori «1. Test rosso», «2. Correzione», «3. Test verde».
// Nessun codice corretto mostrato (regola di France D1): i controlli si descrivono con regole a parole, il codice nella
// finestra 4 e' quello del repo. Tutti i testi visibili e i dati vengono dallo scenario.

const COMPONENTE = "filtro_bucato";
const VISTE = ["dipendenze", "ambiente", "filtro"];
const QUANDO = ["oggi", "sei_mesi"];
const CHIAVI = ["repo", "ambiente", "assente"];
const MODELLI = ["vero", "finto"];
const ORDINI = ["interested_prima", "not_prima"];
const CONFRONTI = ["contiene", "uguale"];
const PORTE = ["aperta", "locale"];
const PX = { titolo: 15, testo: 14, mono: 14, palla: 14 };
const STRISCIA_PX = 44; // altezza riservata ai tre indicatori del ciclo sotto l'SVG (vista filtro) quando si sceglie il formato
const STATO_BASE = {
  vista: "dipendenze", comandi: [], fissate: false, pulite: false, quando: "oggi", base: "vecchia", chiave: "ambiente", modello: "vero",
  porta: "aperta", ordine: "interested_prima", confronto: "contiene", normalizza: false, lanciato: false,
};

const STILE = `
.lz-${COMPONENTE} .scena { display: flex; flex-direction: column; }
.lz-${COMPONENTE} .ka-svg { flex: 0 0 auto; }
.lz-${COMPONENTE} .fb-striscia { display: flex; gap: 6px; margin-top: 8px; }
.lz-${COMPONENTE} .fb-striscia span { flex: 1 1 0; text-align: center; font-size: 13px; font-weight: 800; padding: 6px 4px; border-radius: 9px; border: 1.5px dashed var(--ka-linea); color: var(--ka-tenue); }
.lz-${COMPONENTE} .fb-striscia .fb-rosso { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); border-style: solid; border-color: var(--ka-errore); }
.lz-${COMPONENTE} .fb-striscia .fb-giallo { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); border-style: solid; border-color: var(--ka-azione); }
.lz-${COMPONENTE} .fb-striscia .fb-verde { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); border-style: solid; border-color: var(--ka-ok); }
.lz-${COMPONENTE} .fb-gruppo { margin-bottom: 6px; }
.lz-${COMPONENTE} .fb-gruppo h4 { margin: 8px 0 4px; }
.lz-${COMPONENTE} .fb-vuoto { font-size: 14px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .fb-codice { font-family: var(--mono, monospace); font-size: 13px; background: var(--ka-inchiostro); color: var(--ka-linea-chiaro); border-radius: 10px; padding: 8px 10px; margin: 4px 0 6px; white-space: pre-wrap; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .fb-codice span { display: block; }
.lz-${COMPONENTE} .fb-codice .fb-colpa { background: var(--ka-errore-testo); color: var(--ka-carta); border-radius: 4px; }
.lz-${COMPONENTE} .fb-righe { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .fb-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .fb-righe .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .fb-righe .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .fb-righe .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .fb-nota { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .fb-esercizio { margin-top: 10px; font-size: 14px; padding: 8px 10px; border-radius: 10px; background: var(--ka-agente-chiaro); color: var(--ka-agente-testo); font-weight: 700; }
.lz-${COMPONENTE} .fb-regola { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-errore); background: var(--ka-errore-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .fb-azione { width: 100%; justify-content: center; margin-top: 8px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Plurale corretto: con n = 1 usa la variante «<chiave>_1» se esiste nello scenario. */
export function conNumero(testi, chiave, valori) {
  const k1 = `${chiave}_1`;
  return riempi(valori.n === 1 && testi[k1] ? testi[k1] : testi[chiave], valori);
}

// dipendenze
/** Le righe di requirements.txt e che cosa entra nell'immagine (versione installata, cambiata, rotta, tolta). */
export function righeRequisiti(sc, s) {
  return sc.requisiti.map((r) => {
    const tolta = s.pulite && r.uso === "inutile";
    const fissata = s.fissate && !tolta;
    const versione = fissata || s.quando === "oggi" ? r.oggi : r.poi;
    const cambiata = !tolta && versione !== r.oggi;
    return { ...r, tolta, fissata, versione, cambiata, rotta: cambiata && r.rompe };
  });
}
export function riepilogoDipendenze(sc, s) {
  const righe = righeRequisiti(sc, s);
  const dentro = righe.filter((r) => !r.tolta);
  return {
    righe: dentro.length,
    libere: dentro.filter((r) => !r.fissata).length,
    inutili: dentro.filter((r) => r.uso === "inutile").length,
    cambiate: dentro.filter((r) => r.cambiata).length,
    rotte: dentro.filter((r) => r.rotta),
    base: sc.basi.find((b) => b.id === s.base),
  };
}
/** Esito della vista dipendenze: frase principale, classe e dettagli. */
export function esitoDipendenze(sc, s) {
  const T = sc.testi;
  const r = riepilogoDipendenze(sc, s);
  const righe = [];
  if (r.libere === 0) righe.push({ classe: "ok", testo: T.esito_fissate });
  else if (s.quando === "oggi") righe.push({ classe: "avviso", testo: T.esito_oggi });
  else righe.push({ classe: r.rotte.length ? "male" : "avviso", testo: conNumero(T, "esito_libere", { n: r.libere }) });
  righe.push(r.inutili ? { classe: "avviso", testo: riempi(T.esito_inutili, { n: r.inutili }) } : { classe: "ok", testo: riempi(T.esito_pulite, { n: r.righe }) });
  righe.push(r.base.supportata ? { classe: "ok", testo: riempi(T.esito_base_ok, { immagine: r.base.immagine }) }
    : { classe: "male", testo: riempi(T.esito_base_vecchia, { immagine: r.base.immagine }) });
  if (!PORTE.includes(s.porta)) throw new Error(`porta sconosciuta: ${s.porta}`);
  righe.push({ classe: s.porta === "locale" ? "ok" : "avviso", testo: T[`esito_porta_${s.porta}`] });
  const classe = righe.some((x) => x.classe === "male") ? "male" : righe.some((x) => x.classe === "avviso") ? "avviso" : "ok";
  return { classe, righe, riepilogo: r };
}

// i controlli di replies.py descritti a parole
export function codiceDi(s) {
  return { ordine: s.ordine, confronto: s.confronto, normalizza: s.normalizza };
}
export function stessoCodice(a, b) {
  return a.ordine === b.ordine && a.confronto === b.confronto && a.normalizza === b.normalizza;
}
/** Le etichette nei due controlli, nell'ordine scelto. */
export function ordineControlli(sc, codice) {
  const K = sc.classi;
  return codice.ordine === "not_prima" ? [K.not_interested, K.interested] : [K.interested, K.not_interested];
}
/**
 * I controlli configurati applicati all'etichetta scritta dal modello: stato deciso e indice del controllo che ha
 * deciso (0 e 1 = i due controlli nell'ordine scelto, 2 = il controllo di sc.classi.terzo, 3 = altrimenti).
 */
export function classifica(sc, codice, etichettaModello) {
  const K = sc.classi;
  if (typeof etichettaModello !== "string") throw new Error("etichetta del modello mancante");
  const valore = codice.normalizza ? etichettaModello.trim().toLowerCase() : etichettaModello;
  const scatta = (e) => (codice.confronto === "contiene" ? valore.includes(e) : valore === e);
  const ordine = [...ordineControlli(sc, codice), K.terzo];
  for (const [i, e] of ordine.entries()) if (scatta(e)) return { etichetta: e, porta: i };
  return { etichetta: K.unknown, porta: 3 };
}
/** Lo stato giusto per un'etichetta: quello dei controlli nell'ordine corretto, su etichetta senza spazi ne' maiuscole. */
export function statoGiusto(sc, etichettaModello) {
  return classifica(sc, { ordine: "not_prima", confronto: "contiene", normalizza: true }, etichettaModello).etichetta;
}
export function cestoDi(sc, etichetta) {
  const k = Object.keys(sc.classi).find((x) => sc.classi[x] === etichetta);
  if (!k) throw new Error(`etichetta senza cesto: ${etichetta}`);
  return k;
}
/** I quattro controlli, nell'ordine in cui l'etichetta li incontra, con il cesto a cui portano. */
export function porte(sc, codice) {
  const E = sc.etichette, T = sc.testi;
  const [a, b] = ordineControlli(sc, codice);
  const controllo = (e) => riempi(T.controllo, { confronto: E[`confronto_${codice.confronto}`], etichetta: e });
  const sotto = codice.normalizza ? E.normalizzata : E.grezza;
  return [
    { id: "primo", testo: controllo(a), sotto, cesto: cestoDi(sc, a) },
    { id: "secondo", testo: controllo(b), sotto, cesto: cestoDi(sc, b) },
    { id: "terzo", testo: controllo(sc.classi.terzo), sotto, cesto: cestoDi(sc, sc.classi.terzo) },
    { id: "altrimenti", testo: E.controllo_altrimenti, sotto: `→ ${sc.classi.unknown}`, cesto: "unknown" },
  ];
}
/** Esegue gli 8 casi: esito per caso e per gruppo. */
export function eseguiTest(sc, codice) {
  const casi = sc.casi.map((c) => {
    const r = classifica(sc, codice, c.risposta);
    return { id: c.id, gruppo: c.gruppo, etichetta: c.etichetta, atteso: c.atteso, uscito: r.etichetta, porta: r.porta, verde: r.etichetta === c.atteso };
  });
  const gruppi = sc.gruppi.map((g) => {
    const dentro = casi.filter((c) => c.gruppo === g.id);
    return { id: g.id, nome: g.nome, verdi: dentro.filter((c) => c.verde).length, totale: dentro.length };
  });
  return { casi, gruppi, verdi: casi.filter((c) => c.verde).length, totale: casi.length };
}
/** Perche' un caso e' rosso: la causa breve (per il display della scena) e la frase completa (per la finestra ④). */
export function percheBreve(sc, caso) {
  const T = sc.testi, K = sc.classi;
  if (caso.uscito === K.interested && caso.atteso === K.not_interested) return T.perche_contiene;
  if (caso.uscito === K.unknown && caso.atteso !== K.unknown) return T.perche_scrittura;
  return riempi(T.perche_altro, { atteso: caso.atteso });
}
export function percheRosso(sc, caso) {
  return riempi(sc.testi.dettaglio_rosso, { etichetta: caso.etichetta, uscito: caso.uscito, perche: percheBreve(sc, caso) });
}
/** «Lancio n: v verdi su t.» con il singolare per 1 verde. */
export function testoLancio(sc, n, esiti) {
  const T = sc.testi;
  return esiti.verdi === 1 ? riempi(T.lancio_verdi_1, { n, totale: esiti.totale }) : riempi(T.lancio_verdi, { n, verdi: esiti.verdi, totale: esiti.totale });
}
export function regressioni(prima, adesso) {
  if (!prima) return [];
  const verdiPrima = new Set(prima.esiti.casi.filter((c) => c.verde).map((c) => c.id));
  return adesso.esiti.casi.filter((c) => !c.verde && verdiPrima.has(c.id));
}
/** Il ciclo sulla storia dei lanci [{codice, esiti}]: rosso visto, correzione fatta, verde dopo la correzione. */
export function ciclo(storia, codiceAttuale, idDifetto) {
  const iRosso = storia.findIndex((l) => l.esiti.casi.some((c) => c.id === idDifetto && !c.verde));
  if (iRosso < 0) return { rosso: false, correzione: false, verde: false };
  const base = storia[iRosso].codice;
  const dopo = storia.slice(iRosso + 1);
  const correzione = dopo.some((l) => !stessoCodice(l.codice, base)) || !stessoCodice(codiceAttuale, base);
  const verde = dopo.some((l) => !stessoCodice(l.codice, base) && l.esiti.verdi === l.esiti.totale);
  return { rosso: true, correzione, verde };
}

// chiave e modello
/**
 * Tre giri dello stesso test: che cosa scrive il modello, che stato arriva nel CRM, esito. Il test controlla che lo
 * stato nel CRM sia quello giusto per l'etichetta scritta. Modello vero senza chiave: errore a ogni giro.
 */
export function giriTest(sc, s) {
  const caso = sc.casi.find((c) => c.id === sc.caso_dei_giri);
  if (!caso) throw new Error(`caso dei giri sconosciuto: ${sc.caso_dei_giri}`);
  const codice = codiceDi(s);
  return sc.giri_modello_vero.map((vero) => {
    if (s.modello === "vero" && s.chiave === "assente") return { scrive: null, crm: null, esito: "errore" };
    const scrive = s.modello === "vero" ? vero : caso.risposta;
    const crm = classifica(sc, codice, scrive).etichetta;
    return { scrive, crm, esito: crm === statoGiusto(sc, scrive) ? "verde" : "rosso" };
  });
}
export function giudizioGiri(giri) {
  if (giri.every((g) => g.esito === "errore")) return "errore";
  if (new Set(giri.map((g) => g.esito)).size > 1) return "variabili";
  return giri[0].esito === "verde" ? "stabili_verdi" : "stabili_rossi";
}

// ------------------------------------------------------------------ geometria (pura)

/** Due composizioni (carta §4): «alto» 600x460 per le zone alte, «compatto» 600x340 per 1280x800. */
export const FORMATI = {
  alto: {
    vb: { w: 600, h: 460 },
    dip: { y_titolo: 30, y0: 52, passo: 34, h: 28, foglio: { x: 8, w: 284 }, immagine: { x: 312, w: 280 }, y_piede: 432 },
    amb: { posti: { y: 8, h: 112 }, binario_y: 132, giri: { y: 148, h: 304 }, w: 186, passo: 197, x0: 8, righe: { titolo: 22, dice: 48, bolla: 58, crm: 128, etichetta: 138, luce: 214 } },
    fil: { display: { y: 8, h: 36 }, porte: { x: 8, w: 292, y0: 60, passo: 98, h: 84 }, scivolo_x: 326, cesti: { x: 384, w: 208 }, riga2: 46, palle_dy: 60 },
  },
  compatto: {
    vb: { w: 600, h: 340 },
    dip: { y_titolo: 24, y0: 40, passo: 26, h: 22, foglio: { x: 8, w: 284 }, immagine: { x: 312, w: 280 }, y_piede: 324 },
    amb: { posti: { y: 6, h: 82 }, binario_y: 98, giri: { y: 108, h: 226 }, w: 186, passo: 197, x0: 8, righe: { titolo: 20, dice: 40, bolla: 48, crm: 96, etichetta: 104, luce: 162 } },
    fil: { display: { y: 6, h: 32 }, porte: { x: 8, w: 292, y0: 48, passo: 72, h: 60 }, scivolo_x: 326, cesti: { x: 384, w: 208 }, riga2: 42, palle_dy: 44 },
  },
};
export const VIEWBOX = FORMATI.alto.vb;
function formato(nome) {
  const f = FORMATI[nome];
  if (!f) throw new Error(`formato della scena sconosciuto: ${nome}`);
  return f;
}
/** Formato che rende il testo piu' grande nella zona disponibile (px). */
const MIN_SCALA = 13 / 14; // 14 unita' di viewBox = 13 px reali
export function sceltaFormato(larghezza, altezza) {
  const scala = (n) => Math.min(larghezza / FORMATI[n].vb.w, altezza / FORMATI[n].vb.h);
  const sa = scala("alto"), sk = scala("compatto");
  // «alto» usa meglio l'altezza: lo si tiene se il testo resta >= 13 px reali (14 unita') e perde al massimo il 4%
  if (sa >= MIN_SCALA && sa * 1.04 >= sk) return "alto";
  return sk > sa ? "compatto" : "alto";
}
/** Riquadro della porta i e del cesto di indice j (stessa riga). */
export function riquadroPorta(i, nome) {
  const p = formato(nome).fil.porte;
  return { x: p.x, y: p.y0 + i * p.passo, w: p.w, h: p.h };
}
export function riquadroCesto(j, nome) {
  const f = formato(nome).fil;
  return { x: f.cesti.x, y: f.porte.y0 + j * f.porte.passo, w: f.cesti.w, h: f.porte.h };
}
/** Posto della palla k (0..7) dentro il cesto j. */
export function postoPalla(j, k, nome) {
  const c = riquadroCesto(j, nome);
  return { x: c.x + 18 + k * 22, y: c.y + formato(nome).fil.palle_dy };
}
/**
 * Percorso della palla di un caso: dallo scivolo fino alla porta che decide (si ferma davanti a ognuna), poi sul cavo
 * fino al cesto. Restituisce le fermate davanti alle porte e i segmenti per kit.tracciato.
 */
export function percorsoPalla(sc, codice, caso, nome, posto = 0) {
  const f = formato(nome).fil;
  const r = classifica(sc, codice, caso.risposta);
  const x = f.scivolo_x;
  const partenza = { x, y: f.display.y + f.display.h + 6 };
  const fermate = [];
  for (let i = 0; i <= r.porta; i++) { const p = riquadroPorta(i, nome); fermate.push({ x, y: p.y + p.h / 2 }); }
  const j = sc.ordine_cesti.indexOf(cestoDi(sc, r.etichetta));
  const c = riquadroCesto(j, nome);
  const ingresso = { x: c.x, y: c.y + c.h / 2 };
  const ultimo = fermate.at(-1);
  const arrivo = postoPalla(j, posto, nome);
  return {
    etichetta: r.etichetta, porta: r.porta, cesto: j, partenza, fermate, arrivo,
    discesa: [{ linea: [partenza, ultimo] }],
    cavo: [{ cubica: [ultimo, { x: ultimo.x + 34, y: ultimo.y }, { x: ingresso.x - 34, y: ingresso.y }, ingresso] }, { linea: [ingresso, arrivo] }],
  };
}
/** Riquadro del posto della chiave i e della colonna del giro i. */
export function riquadroPosto(i, nome) {
  const a = formato(nome).amb;
  return { x: a.x0 + i * a.passo, y: a.posti.y, w: a.w, h: a.posti.h };
}
export function riquadroGiro(i, nome) {
  const a = formato(nome).amb;
  return { x: a.x0 + i * a.passo, y: a.giri.y, w: a.w, h: a.giri.h };
}
/** Riga i del foglio requirements.txt e dell'immagine. */
export function rigaDip(i, nome) {
  const d = formato(nome).dip;
  const y = d.y0 + i * d.passo;
  return { y, h: d.h, foglio: { x: d.foglio.x, w: d.foglio.w }, immagine: { x: d.immagine.x, w: d.immagine.w }, base: y + d.h / 2 + 5 };
}

/**
 * Etichette fisse della scena (per il disegno e per le prove dei bordi), secondo vista e stato: testo, x, y, px,
 * ancora, mono/grassetto e riquadro che le contiene.
 */
export function geometriaEtichette(sc, kit, vista, nome, s = STATO_BASE) {
  const f = formato(nome);
  const E = sc.etichette, T = sc.testi;
  const out = [];
  if (vista === "dipendenze") {
    const d = f.dip;
    out.push({ id: "titolo_foglio", x: d.foglio.x + 4, y: d.y_titolo, anchor: "start", testo: E.file_requisiti, px: PX.titolo, grassetto: true, mono: true });
    out.push({ id: "conta_righe", x: d.foglio.x + d.foglio.w, y: d.y_titolo, anchor: "end", testo: conNumero(T, "righe_n", { n: sc.requisiti.length }), px: PX.testo, grassetto: true });
    out.push({ id: "titolo_immagine", x: d.immagine.x + 4, y: d.y_titolo, anchor: "start", testo: s.quando === "oggi" ? E.immagine_oggi : E.immagine_poi, px: PX.titolo, grassetto: true });
    righeRequisiti(sc, s).forEach((r, i) => {
      const g = rigaDip(i, nome);
      const riq = { x0: g.foglio.x, x1: g.foglio.x + g.foglio.w, y0: g.y, y1: g.y + g.h };
      out.push({ id: `riga_${i}`, x: g.foglio.x + 10, y: g.base, anchor: "start", testo: r.fissata ? riempi(T.riga_fissata, { nome: r.nome, versione: r.oggi }) : riempi(T.riga_libera, { nome: r.nome }), px: PX.mono, mono: true, riquadro: riq });
      out.push({ id: `inst_${i}`, x: g.immagine.x + 10, y: g.base, anchor: "start", testo: `${r.nome} ${r.versione}`, px: PX.mono, mono: true, riquadro: { x0: g.immagine.x, x1: g.immagine.x + g.immagine.w - 22, y0: g.y, y1: g.y + g.h } });
    });
    const base = sc.basi.find((b) => b.id === s.base);
    out.push({ id: "base", x: d.immagine.x + 4, y: d.y_piede, anchor: "start", testo: base.immagine, px: PX.mono, mono: true, grassetto: true });
    out.push({ id: "base_nota", x: d.immagine.x + d.immagine.w, y: d.y_piede, anchor: "end", testo: base.supportata ? E.base_ok_breve : E.base_vecchia_breve, px: PX.testo, grassetto: true });
    out.push({ id: "illustrative", x: d.foglio.x + 4, y: d.y_piede, anchor: "start", testo: E.illustrative, px: PX.testo });
  } else if (vista === "ambiente") {
    const a = f.amb;
    CHIAVI.forEach((k, i) => {
      const r = riquadroPosto(i, nome);
      const riq = { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h };
      out.push({ id: `posto_${k}`, x: r.x + 10, y: r.y + 22, anchor: "start", testo: E[`posto_${k}`], px: PX.titolo, grassetto: true, riquadro: riq });
      out.push({ id: `sotto_${k}`, x: r.x + 10, y: r.y + 42, anchor: "start", testo: E[`sotto_${k}`], px: PX.testo, riquadro: riq });
    });
    [0, 1, 2].forEach((i) => {
      const r = riquadroGiro(i, nome);
      const riq = { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h };
      out.push({ id: `giro_${i}`, x: r.x + 10, y: r.y + a.righe.titolo, anchor: "start", testo: riempi(T.giro, { n: i + 1 }), px: PX.titolo, grassetto: true, riquadro: riq });
      out.push({ id: `dice_${i}`, x: r.x + 10, y: r.y + a.righe.dice, anchor: "start", testo: E.modello_dice, px: PX.testo, riquadro: riq });
      out.push({ id: `crm_${i}`, x: r.x + 10, y: r.y + a.righe.crm, anchor: "start", testo: E.nel_crm, px: PX.testo, riquadro: riq });
    });
  } else if (vista === "filtro") {
    const fl = f.fil;
    porte(sc, codiceDi(s)).forEach((p, i) => {
      const r = riquadroPorta(i, nome);
      const riq = { x0: r.x, x1: r.x + r.w - 40, y0: r.y, y1: r.y + r.h };
      out.push({ id: `porta_${i}`, x: r.x + 12, y: r.y + 22, anchor: "start", testo: p.testo, px: PX.titolo, grassetto: true, riquadro: riq });
      out.push({ id: `porta_sotto_${i}`, x: r.x + 12, y: r.y + fl.riga2, anchor: "start", testo: p.sotto, px: PX.testo, riquadro: riq });
    });
    sc.ordine_cesti.forEach((k, j) => {
      const r = riquadroCesto(j, nome);
      const riq = { x0: r.x, x1: r.x + r.w - 30, y0: r.y, y1: r.y + r.h };
      out.push({ id: `cesto_${k}`, x: r.x + 10, y: r.y + 22, anchor: "start", testo: sc.classi[k], px: PX.titolo, grassetto: true, riquadro: riq });
    });
  } else throw new Error(`vista sconosciuta: ${vista}`);
  return out;
}
/** Testi dinamici e loro spazi (prove): display del filtro, note, esiti brevi. */
export function limiti(nome) {
  const f = formato(nome);
  return {
    display_sinistra: { x0: 18, x1: 150 },
    display_etichetta: { x0: 158, x1: 370 },
    display_atteso: { x0: 376, x1: 590 },
    display_perche: { x0: 158, x1: 590 },
    display_largo: { x0: 18, x1: 590 },
    nota_piede: { max: f.dip.foglio.w - 8 },
    base_piede: { max: f.dip.immagine.w - 12 },
    breve_posto: { max: f.amb.w - 20 },
    bolla: { max: f.amb.w - 28 },
    luce: { max: f.amb.w - 50 },
    badge: { max: 30 },
  };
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
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const GRUPPI = sc.gruppi_comandi;

  const s = { ...STATO_BASE, comandi: [] };
  let storia = [];
  let ultimo = null; // ultimo lancio dei test
  let nomeFormato = "alto";
  let V = null;
  let occupato = false;

  // ------------------------------------------------ comandi (finestra ③ Prova)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const segmentato = (chiave, valori, testo) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": E[chiave] },
      ...valori.map((v) => h("button", { "data-v": v, onclick: () => cambia({ [chiave]: v }) }, testo(v))));
    return h("div", { class: "fb-gruppo" }, h("h4", {}, E[chiave]), g);
  };
  const interruttore = (chiave) => {
    const inp = h("input", { type: "checkbox", "aria-label": E[chiave], onchange: (e) => cambia({ [chiave]: e.target.checked }) });
    const n = h("label", { class: "interruttore" }, h("span", {}, E[chiave]), inp);
    n.inp = inp;
    return n;
  };
  gruppi.quando = segmentato("quando", QUANDO, (v) => E[`quando_${v}`]);
  gruppi.fissate = interruttore("fissate");
  gruppi.pulite = interruttore("pulite");
  gruppi.base = segmentato("base", sc.basi.map((b) => b.id), (v) => sc.basi.find((b) => b.id === v).immagine);
  gruppi.porta = segmentato("porta", PORTE, (v) => E[`porta_${v}`]);
  gruppi.chiave = segmentato("chiave", CHIAVI, (v) => E[`chiave_${v}`]);
  gruppi.modello = segmentato("modello", MODELLI, (v) => E[`modello_${v}`]);
  gruppi.ordine = segmentato("ordine", ORDINI, (v) => E[`ordine_${v}`]);
  gruppi.confronto = segmentato("confronto", CONFRONTI, (v) => E[`confronto_${v}`]);
  gruppi.normalizza = interruttore("normalizza");
  gruppi.riparti = h("button", { class: "btn fb-azione", onclick: () => riparti() }, E.riparti);
  gruppi.lancia = h("button", { class: "btn btn-primario fb-azione", onclick: () => lancia() }, E.lancia);
  for (const g of GRUPPI) if (!gruppi[g]) throw new Error(`gruppo di comandi sconosciuto nello scenario: ${g}`);
  const nessuno = h("p", { class: "fb-vuoto" }, E.comandi_nessuno);
  comandi.append(h("h3", {}, E.titolo_comandi), nessuno, ...GRUPPI.map((g) => gruppi[g]));

  // ------------------------------------------------ scena (finestra ② Guarda) e risultati (finestra ④)
  const scena = h("div", { class: "scena" });
  const striscia = h("div", { class: "fb-striscia", "aria-live": "polite" },
    ...["ciclo_rosso", "ciclo_correzione", "ciclo_verde"].map((k) => h("span", { "data-k": k }, T[k])));
  scena.append(striscia);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  const etichetta = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, class: e.mono ? "ka-mono" : null, fill: C("inchiostro"), ...attr }, e.testo);

  // ------------------------------------------------ costruzione delle tre viste
  function costruisci() {
    const f = FORMATI[nomeFormato];
    const S = R.scena({ viewBox: f.vb, etichetta: E.descrizione_scena });
    const v = { f, S, cam: S.camera, geo: geometriaEtichette(sc, kit, s.vista, nomeFormato, s) };
    const trova = (id) => v.geo.find((e) => e.id === id);
    if (s.vista === "dipendenze") {
      const d = f.dip;
      const r0 = rigaDip(0, nomeFormato), r9 = rigaDip(9, nomeFormato);
      v.cam.append(s_("rect", { x: d.foglio.x, y: r0.y - 6, width: d.foglio.w, height: r9.y + r9.h - r0.y + 12, rx: 12, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 }));
      v.immagineBox = s_("rect", { x: d.immagine.x, y: r0.y - 6, width: d.immagine.w, height: r9.y + r9.h - r0.y + 12, rx: 12, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2.5 });
      v.cam.append(v.immagineBox);
      v.cam.append(etichetta(trova("titolo_foglio"), { fill: C("dato", "testo") }));
      v.contaRighe = etichetta(trova("conta_righe"), { fill: C("tenue") });
      v.titoloImmagine = etichetta(trova("titolo_immagine"), { fill: C("agente", "testo") });
      v.cam.append(v.contaRighe, v.titoloImmagine);
      v.righe = righeRequisiti(sc, s).map((r, i) => {
        const g = rigaDip(i, nomeFormato);
        const fondo = s_("rect", { x: g.foglio.x + 4, y: g.y, width: g.foglio.w - 8, height: g.h, rx: 6, fill: C("carta") });
        const testo = etichetta(trova(`riga_${i}`));
        const barra = s_("line", { x1: g.foglio.x + 8, x2: g.foglio.x + g.foglio.w - 8, y1: g.y + g.h / 2, y2: g.y + g.h / 2, stroke: C("errore", "testo"), "stroke-width": 2, opacity: 0 });
        const inst = s_("g", { opacity: 0 });
        const instFondo = s_("rect", { x: g.immagine.x + 4, y: g.y, width: g.immagine.w - 8, height: g.h, rx: 6, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
        const instTesto = etichetta(trova(`inst_${i}`));
        const punto = s_("circle", { cx: g.immagine.x + g.immagine.w - 16, cy: g.y + g.h / 2, r: 6, fill: C("ok") });
        inst.append(instFondo, instTesto, punto);
        const pacco = s_("g", { opacity: 0 });
        pacco.append(s_("rect", { x: -16, y: -9, width: 32, height: 18, rx: 4, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }), s_("path", { d: "M-16,-2 L16,-2", stroke: C("carta"), "stroke-width": 2 }));
        R.posiziona(pacco, { x: g.foglio.x + g.foglio.w - 20, y: g.y + g.h / 2 });
        v.cam.append(fondo, testo, barra, inst, pacco);
        return { fondo, testo, barra, inst, instFondo, instTesto, punto, pacco, g };
      });
      v.illustrative = etichetta(trova("illustrative"), { fill: C("tenue") });
      v.base = etichetta(trova("base"));
      v.baseNota = etichetta(trova("base_nota"));
      v.piede = s_("g", {});
      v.cam.append(v.illustrative, v.base, v.baseNota, v.piede);
    } else if (s.vista === "ambiente") {
      const a = f.amb;
      v.posti = CHIAVI.map((k, i) => {
        const r = riquadroPosto(i, nomeFormato);
        const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
        const g = s_("g", {}, box, etichetta(trova(`posto_${k}`)), etichetta(trova(`sotto_${k}`), { fill: C("tenue") }));
        const breve = s_("g", {});
        g.append(breve);
        if (k === "repo") for (let c = 0; c < 3; c++) g.append(s_("circle", { cx: r.x + r.w - 20 - c * 18, cy: r.y + 18, r: 6, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 }));
        v.cam.append(g);
        return { g, box, breve, r };
      });
      v.binario = s_("path", { d: `M${riquadroPosto(0, nomeFormato).x + 20},${a.binario_y} L${riquadroPosto(2, nomeFormato).x + a.w - 20},${a.binario_y}`, stroke: C("linea"), "stroke-width": 3, fill: "none", "stroke-linecap": "round" });
      v.cam.append(v.binario);
      v.giri = [0, 1, 2].map((i) => {
        const r = riquadroGiro(i, nomeFormato);
        const g = s_("g", {});
        g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 }));
        g.append(etichetta(trova(`giro_${i}`)), etichetta(trova(`dice_${i}`), { fill: C("tenue") }), etichetta(trova(`crm_${i}`), { fill: C("tenue") }));
        const bolla = s_("rect", { x: r.x + 10, y: r.y + a.righe.bolla, width: r.w - 20, height: 28, rx: 8, fill: C("ragiona", "chiaro"), stroke: C("ragiona"), "stroke-width": 1.5 });
        const bollaT = tx({ class: "ka-mono", x: r.x + 18, y: r.y + a.righe.bolla + 19, "font-size": PX.mono, fill: C("ragiona", "testo") }, " ");
        const filo = s_("path", { d: `M${r.x + r.w / 2},${r.y + a.righe.bolla + 28} L${r.x + r.w / 2},${r.y + a.righe.etichetta}`, stroke: C("linea"), "stroke-width": 3, fill: "none" });
        const crm = s_("rect", { x: r.x + 10, y: r.y + a.righe.etichetta, width: r.w - 20, height: 28, rx: 8, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 });
        const crmT = tx({ class: "ka-mono", x: r.x + 18, y: r.y + a.righe.etichetta + 19, "font-size": PX.mono, fill: C("inchiostro") }, " ");
        const luce = s_("circle", { cx: r.x + 26, cy: r.y + a.righe.luce, r: 12, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
        const luceT = tx({ x: r.x + 46, y: r.y + a.righe.luce + 5, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
        g.append(filo, bolla, bollaT, crm, crmT, luce, luceT);
        v.cam.append(g);
        return { g, bolla, bollaT, crm, crmT, luce, luceT, filo, r };
      });
      v.chiave = s_("g", {});
      v.chiave.append(s_("circle", { cx: -6, cy: 0, r: 7, fill: "none", stroke: C("azione", "testo"), "stroke-width": 3.5 }), s_("path", { d: "M1,0 L14,0 M10,0 L10,5 M14,0 L14,6", stroke: C("azione", "testo"), "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" }));
      R.posiziona(v.chiave, puntoChiave(s.chiave));
      v.gettone = s_("g", { opacity: 0 });
      v.gettone.append(s_("rect", { x: -10, y: -8, width: 20, height: 16, rx: 5, fill: C("ragiona"), stroke: C("carta"), "stroke-width": 2 }));
      R.posiziona(v.gettone, { x: riquadroGiro(0, nomeFormato).x + a.w / 2, y: riquadroGiro(0, nomeFormato).y + a.righe.bolla + 28 });
      v.note = s_("g", {});
      v.cam.append(v.chiave, v.gettone, v.note);
    } else {
      const fl = f.fil;
      const disp = s_("rect", { x: 8, y: fl.display.y, width: 584, height: fl.display.h, rx: 10, fill: C("carta"), stroke: C("ragiona"), "stroke-width": 2 });
      v.dispFondo = disp;
      v.dispPerche = tx({ x: 158, y: fl.display.y + fl.display.h / 2 + 5, "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo") }, " ");
      v.dispSinistra = tx({ x: 18, y: fl.display.y + fl.display.h / 2 + 5, "font-size": PX.testo, "font-weight": 800, fill: C("ragiona", "testo") }, " ");
      v.dispEtichetta = tx({ class: "ka-mono", x: 158, y: fl.display.y + fl.display.h / 2 + 5, "font-size": PX.mono, fill: C("inchiostro") }, " ");
      v.dispAtteso = tx({ x: 590, y: fl.display.y + fl.display.h / 2 + 5, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, " ");
      v.cam.append(disp, v.dispSinistra, v.dispEtichetta, v.dispAtteso, v.dispPerche);
      const x = fl.scivolo_x;
      v.scivolo = s_("path", { d: `M${x},${fl.display.y + fl.display.h} L${x},${riquadroPorta(3, nomeFormato).y + fl.porte.h / 2 + 8}`, stroke: C("linea"), "stroke-width": 6, fill: "none", "stroke-linecap": "round" });
      v.cam.append(v.scivolo);
      v.cavi = s_("g", {});
      v.cam.append(v.cavi);
      v.porte = porte(sc, codiceDi(s)).map((p, i) => {
        const r = riquadroPorta(i, nomeFormato);
        const box = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C(i === 3 ? "neutro" : "ragiona"), "stroke-width": 2 });
        const t1 = etichetta(trova(`porta_${i}`), { fill: C(i === 3 ? "tenue" : "ragiona", "testo") });
        const t2 = etichetta(trova(`porta_sotto_${i}`), { fill: C("tenue") });
        const braccio = s_("path", { d: `M${r.x + r.w},${r.y + r.h / 2} L${x - 14},${r.y + r.h / 2}`, stroke: C("linea"), "stroke-width": 3, fill: "none" });
        const badge = s_("g", { opacity: 0 });
        const badgeFondo = s_("rect", { x: r.x + r.w - 40, y: r.y + 6, width: 34, height: 20, rx: 6, fill: C("neutro", "chiaro") });
        const badgeT = tx({ x: r.x + r.w - 23, y: r.y + 21, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, T.no);
        badge.append(badgeFondo, badgeT);
        const g = s_("g", {}, braccio, box, t1, t2, badge);
        v.cam.append(g);
        return { g, box, t1, t2, braccio, badge, badgeFondo, badgeT, p, r };
      });
      v.cesti = sc.ordine_cesti.map((k, j) => {
        const r = riquadroCesto(j, nomeFormato);
        const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("fondo"), stroke: C("inchiostro", "chiaro"), "stroke-width": 2 });
        const nomeT = etichetta(trova(`cesto_${k}`));
        const conta = tx({ x: r.x + r.w - 10, y: r.y + 22, "text-anchor": "end", "font-size": PX.titolo, "font-weight": 800, fill: C("inchiostro") }, "0");
        const palle = s_("g", {});
        v.cam.append(box, nomeT, conta, palle);
        return { k, box, conta, palle, r, n: 0 };
      });
      v.palla = s_("g", { opacity: 0 });
      v.pallaFondo = s_("circle", { cx: 0, cy: 0, r: 12, fill: C("ragiona"), stroke: C("carta"), "stroke-width": 2 });
      v.pallaT = tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.palla, "font-weight": 800, fill: C("carta") }, "1");
      v.palla.append(v.pallaFondo, v.pallaT);
      R.posiziona(v.palla, { x, y: fl.display.y + fl.display.h + 6 });
      v.note = s_("g", {});
      v.cam.append(v.palla, v.note);
    }
    const vecchio = V;
    V = v;
    if (vecchio) vecchio.S.svg.replaceWith(v.S.svg); else scena.prepend(v.S.svg);
    striscia.classList.toggle("nascosto", s.vista !== "filtro");
    limitaAltezza();
  }
  function puntoChiave(k) {
    const a = FORMATI[nomeFormato].amb;
    const r = riquadroPosto(CHIAVI.indexOf(k), nomeFormato);
    return { x: r.x + r.w / 2, y: a.binario_y };
  }

  // ------------------------------------------------ disegno fermo e pannelli
  function aggiornaComandi() {
    const premi = (nodo, valore) => nodo.querySelectorAll("button[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(valore))));
    for (const k of ["quando", "base", "porta", "chiave", "modello", "ordine", "confronto"]) premi(gruppi[k], s[k]);
    for (const k of ["fissate", "pulite", "normalizza"]) gruppi[k].inp.checked = s[k];
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    nessuno.classList.toggle("nascosto", s.comandi.length > 0);
  }
  function disegnaStriscia() {
    const c = ciclo(storia, codiceDi(s), sc.casi[0].id);
    const [r, k, v] = striscia.children;
    r.className = c.rosso ? "fb-rosso" : "";
    k.className = c.correzione ? "fb-giallo" : "";
    v.className = c.verde ? "fb-verde" : "";
    return c;
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.vista === "dipendenze") {
      const e = esitoDipendenze(sc, s);
      figli.push(h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.righe[0].testo)));
      figli.push(h("div", { class: "fb-righe" }, ...e.righe.slice(1).map((x) => h("div", { class: x.classe }, x.testo))));
    } else if (s.vista === "ambiente") {
      const giri = giriTest(sc, s);
      const giud = giudizioGiri(giri);
      const classe = giud === "stabili_verdi" ? "ok" : giud === "variabili" ? "avviso" : "male";
      figli.push(h("div", { class: `esito-scheda ${s.chiave === "repo" ? "male" : classe}`, "aria-live": "polite" }, h("div", {}, T[`chiave_${s.chiave}`])));
      figli.push(h("h4", {}, E.titolo_giri), h("div", { class: "fb-righe" }, h("div", { class: classe }, T[`giri_${giud}`]),
        h("div", { class: "neutro" }, riempi(T[`modello_${s.modello}`]))));
    } else {
      const c = disegnaStriscia();
      let principale = T.non_lanciato, classe = "neutro";
      if (ultimo) {
        principale = testoLancio(sc, storia.length, ultimo.esiti);
        classe = ultimo.esiti.verdi === ultimo.esiti.totale ? "ok" : "male";
      }
      figli.push(h("div", { class: `esito-scheda ${classe}`, "aria-live": "polite" }, h("div", {}, principale)));
      if (ultimo) {
        figli.push(h("h4", {}, E.titolo_gruppi), h("div", { class: "fb-righe" },
          ...ultimo.esiti.gruppi.map((g) => h("div", { class: g.verdi === g.totale ? "ok" : "male" }, riempi(T.gruppo_riga, { nome: g.nome, verdi: g.verdi, totale: g.totale }))),
          ...ultimo.regressioni.map((x) => h("div", { class: "avviso" }, riempi(T.regressione, { etichetta: x.etichetta }))),
          ...ultimo.esiti.casi.filter((x) => !x.verde).map((x) => h("div", { class: "male" }, percheRosso(sc, x)))));
      }
      if (s.comandi.includes("riparti") || storia.length) {
        const testoCiclo = c.verde ? T.ciclo_completo : c.correzione ? T.ciclo_da_verde : c.rosso ? T.ciclo_da_correggere : T.ciclo_da_rosso;
        figli.push(h("h4", {}, E.titolo_ciclo), h("p", { class: "fb-nota" }, testoCiclo));
      }
      figli.push(h("h4", {}, E.codice_titolo), h("div", { class: "fb-codice" },
        ...sc.righe_repo.map((r) => h("span", { class: r.colpa && s.lanciato ? "fb-colpa" : null }, r.n === null ? r.codice : `${r.n}  ${r.codice}`))),
        h("p", { class: "fb-nota" }, E.nota_codice));
    }
    figli.push(h("div", { class: "fb-esercizio" }, riempi(E.esercizio, { numero: sc.esercizio.numero, titolo: sc.esercizio.titolo })));
    figli.push(h("div", { class: "fb-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ vista dipendenze: le righe entrano nell'immagine
  function scriviPiede(testo, ruolo) {
    V.piede.replaceChildren();
    V.illustrative.style.setProperty("opacity", testo ? "0" : "1");
    if (!testo) return;
    const d = V.f.dip;
    const t = tx({ x: d.foglio.x + 4, y: d.y_piede, "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, testo);
    V.piede.append(t);
    R.anima(t, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function disegnaBase() {
    const b = sc.basi.find((x) => x.id === s.base);
    V.base.textContent = b.immagine;
    V.baseNota.textContent = b.supportata ? E.base_ok_breve : E.base_vecchia_breve;
    V.baseNota.setAttribute("fill", C(b.supportata ? "ok" : "errore", "testo"));
  }
  async function animaDipendenze() {
    const righe = righeRequisiti(sc, s);
    const totale = righe.filter((r) => !r.tolta).length;
    V.titoloImmagine.textContent = s.quando === "oggi" ? E.immagine_oggi : E.immagine_poi;
    disegnaBase();
    scriviPiede(null);
    let contati = sc.requisiti.length;
    V.contaRighe.textContent = conNumero(T, "righe_n", { n: contati });
    for (let i = 0; i < righe.length; i++) {
      const r = righe[i], v = V.righe[i];
      v.testo.textContent = r.fissata ? riempi(T.riga_fissata, { nome: r.nome, versione: r.oggi }) : riempi(T.riga_libera, { nome: r.nome });
      v.fondo.style.setProperty("fill", C("dato", "chiaro"));
      if (r.tolta) {
        // la dipendenza che nessun file chiama cade fuori dal foglio
        v.barra.style.setProperty("opacity", "1");
        v.testo.style.setProperty("fill", C("neutro", "testo"));
        v.pacco.setAttribute("opacity", "1");
        const da = { x: v.g.foglio.x + v.g.foglio.w - 20, y: v.g.y + v.g.h / 2 };
        if (!(await R.anima(v.pacco, [{ transform: `translate(${da.x}px, ${da.y}px)`, opacity: 1 }, { transform: `translate(${da.x + 10}px, ${da.y + 26}px) rotate(25deg)`, opacity: 0 }], { durata: D.media, curva: kit.CURVE.esce }))) return false;
        v.pacco.setAttribute("opacity", "0");
        contati -= 1;
        V.contaRighe.textContent = conNumero(T, "righe_n", { n: contati });
        R.pulsa(V.contaRighe, { scala: 1.15 });
        v.fondo.style.setProperty("fill", C("carta"));
        continue;
      }
      v.barra.style.setProperty("opacity", "0");
      v.testo.style.setProperty("fill", C("inchiostro"));
      const tr = kit.tracciato([{ linea: [{ x: v.g.foglio.x + v.g.foglio.w - 20, y: v.g.y + v.g.h / 2 }, { x: v.g.immagine.x + 30, y: v.g.y + v.g.h / 2 }] }]);
      v.pacco.setAttribute("opacity", "1");
      if (!(await R.viaggia(v.pacco, tr, { durata: D.viaggio * 0.45 }))) return false;
      v.pacco.setAttribute("opacity", "0");
      v.instTesto.textContent = `${r.nome} ${r.versione}`;
      const ruolo = r.rotta ? "errore" : r.cambiata ? "avviso" : "ok";
      v.punto.style.setProperty("fill", C(ruolo));
      v.instFondo.style.setProperty("stroke", C(ruolo === "ok" ? "linea" : ruolo));
      v.instTesto.style.setProperty("fill", C(r.cambiata ? ruolo : "inchiostro", r.cambiata ? "testo" : "tinta"));
      if (!(await R.anima(v.inst, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.breve * 1.5 }))) return false;
      v.fondo.style.setProperty("fill", C("carta"));
      if (r.rotta) { if (!(await R.scuoti(v.inst))) return false; scriviPiede(riempi(T.nota_rompe, { nome: r.nome, versione: r.versione }), "errore"); }
    }
    if (contati !== totale) throw new Error("conteggio delle righe incoerente");
    return R.pulsa(V.immagineBox, { scala: 1.02 });
  }

  // ------------------------------------------------ vista ambiente: la chiave e i tre giri
  async function animaAmbiente(chiavePrima) {
    const giri = giriTest(sc, s);
    V.note.replaceChildren();
    V.posti.forEach((p, i) => { p.box.style.setProperty("stroke", C("linea")); p.breve.replaceChildren(); });
    const da = puntoChiave(chiavePrima || s.chiave), a = puntoChiave(s.chiave);
    V.chiave.style.setProperty("opacity", "1");
    if (da.x !== a.x) {
      const flusso = R.nastro(V.binario, { tratteggio: [8, 6] });
      const ok = await R.viaggia(V.chiave, kit.tracciato([{ linea: [da, a] }]));
      flusso.ferma();
      if (!ok) return false;
    } else R.posiziona(V.chiave, a);
    const i = CHIAVI.indexOf(s.chiave);
    const posto = V.posti[i];
    const ruolo = s.chiave === "ambiente" ? "ok" : s.chiave === "repo" ? "errore" : "avviso";
    posto.box.style.setProperty("stroke", C(ruolo));
    posto.breve.append(tx({ x: posto.r.x + 10, y: posto.r.y + posto.r.h - 12, "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, T[`breve_${s.chiave}`]));
    if (s.chiave === "repo") {
      // la chiave entra nella cronologia e ci resta: il commit si colora
      const ok = await R.anima(V.chiave, [{ transform: `translate(${a.x}px, ${a.y}px)` }, { transform: `translate(${posto.r.x + posto.r.w - 56}px, ${posto.r.y + 18}px) scale(.8)` }], { durata: D.media, curva: kit.CURVE.muove });
      if (!ok) return false;
      if (!(await R.scuoti(posto.g))) return false;
    } else if (s.chiave === "assente") {
      if (!(await R.anima(V.chiave, [{ opacity: 1 }, { opacity: 0.15 }], { durata: D.media }))) return false;
    } else if (!(await R.pulsa(posto.box, { scala: 1.03 }))) return false;
    // tre giri dello stesso test, uno dopo l'altro
    for (let k = 0; k < 3; k++) {
      const gv = V.giri[k], g = giri[k];
      gv.bollaT.textContent = " "; gv.crmT.textContent = " "; gv.luceT.textContent = " ";
      gv.luce.style.setProperty("fill", C("neutro", "chiaro")); gv.luce.style.setProperty("stroke", C("neutro"));
    }
    for (let k = 0; k < 3; k++) {
      const gv = V.giri[k], g = giri[k], r = gv.r, a2 = V.f.amb;
      if (!(await R.evidenzia([gv.g], V.giri.map((x) => x.g), { opacita: 0.5 }))) return false;
      if (g.esito === "errore") {
        gv.bollaT.textContent = "—";
        gv.luce.style.setProperty("fill", C("errore", "testo"));
        gv.luceT.textContent = T.giro_errore;
        gv.luceT.setAttribute("fill", C("errore", "testo"));
        if (!(await R.scuoti(gv.g))) return false;
        continue;
      }
      gv.bollaT.textContent = g.scrive;
      if (!(await R.anima(gv.bollaT, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve }))) return false;
      const tr = kit.tracciato([{ linea: [{ x: r.x + r.w / 2, y: r.y + a2.righe.bolla + 28 }, { x: r.x + r.w / 2, y: r.y + a2.righe.etichetta }] }]);
      V.gettone.setAttribute("opacity", "1");
      if (!(await R.viaggia(V.gettone, tr, { durata: D.viaggio * 0.5 }))) return false;
      V.gettone.setAttribute("opacity", "0");
      gv.crmT.textContent = g.crm;
      const r2 = g.esito === "verde" ? "ok" : "errore";
      if (!(await R.trasforma(gv.luce, { fill: C(r2), stroke: C(r2, "testo") }, { durata: D.media }))) return false;
      gv.luceT.textContent = T[g.esito];
      gv.luceT.setAttribute("fill", C(r2, "testo"));
      if (!(await R.pulsa(gv.luce, { scala: 1.25 }))) return false;
    }
    return R.ripristina(V.giri.map((x) => x.g));
  }

  // ------------------------------------------------ vista filtro: le risposte cadono nei cesti
  function svuotaCesti() {
    for (const c of V.cesti) { c.palle.replaceChildren(); c.n = 0; c.conta.textContent = "0"; }
    V.dispSinistra.textContent = E.in_attesa;
    V.dispEtichetta.textContent = " ";
    V.dispAtteso.textContent = " ";
    V.dispPerche.textContent = " ";
    V.dispFondo.style.setProperty("fill", C("carta"));
    V.palla.setAttribute("opacity", "0");
    V.note.replaceChildren();
  }
  function aggiornaPorte() {
    const nuove = porte(sc, codiceDi(s));
    V.porte.forEach((pv, i) => {
      if (pv.t1.textContent !== nuove[i].testo || pv.t2.textContent !== nuove[i].sotto) {
        pv.t1.textContent = nuove[i].testo; pv.t2.textContent = nuove[i].sotto;
        R.pulsa(pv.box, { scala: 1.03 });
      }
      pv.p = nuove[i];
    });
  }
  async function introFiltro() {
    // stato iniziale del passo: i quattro controlli si accendono uno dopo l'altro, nell'ordine in cui la risposta li incontra
    for (const pv of V.porte) {
      pv.box.style.setProperty("stroke-width", "3.5");
      if (!(await R.pulsa(pv.box, { scala: 1.03, durata: D.media }))) return false;
      pv.box.style.setProperty("stroke-width", "2");
    }
    return true;
  }
  async function cadePalla(caso, n, esito) {
    const c = sc.casi.find((x) => x.id === caso.id);
    const j = sc.ordine_cesti.indexOf(cestoDi(sc, caso.uscito));
    const cesto = V.cesti[j];
    const p = percorsoPalla(sc, codiceDi(s), c, nomeFormato, Math.min(cesto.n, 7));
    V.dispSinistra.textContent = riempi(E.risposta_n, { n, totale: sc.casi.length });
    V.dispEtichetta.textContent = caso.etichetta;
    V.dispAtteso.textContent = riempi(E.atteso, { x: caso.atteso });
    V.pallaT.textContent = String(n);
    V.pallaFondo.style.setProperty("fill", C("ragiona"));
    R.posiziona(V.palla, p.partenza);
    V.palla.setAttribute("opacity", "1");
    // giu' per lo scivolo: si ferma davanti a ogni controllo; quelli che non scattano dicono «no»
    let da = p.partenza;
    for (let i = 0; i < p.fermate.length; i++) {
      const tr = kit.tracciato([{ linea: [da, p.fermate[i]] }]);
      if (!(await R.viaggia(V.palla, tr, { durata: Math.max(D.breve, kit.durataViaggio(tr.lunghezza) * 0.35) }))) return false;
      da = p.fermate[i];
      const pv = V.porte[i];
      const scatta = i === p.porta;
      pv.badgeT.textContent = scatta ? T["sì"] : T.no;
      const ruolo = scatta ? "azione" : "neutro";
      pv.badgeFondo.style.setProperty("fill", C(ruolo, scatta ? "testo" : "chiaro"));
      pv.badgeT.setAttribute("fill", scatta ? C("carta") : C("tenue"));
      pv.badge.setAttribute("opacity", "1");
      pv.box.style.setProperty("stroke-width", scatta ? "4" : "2");
      pv.braccio.style.setProperty("stroke", C(scatta ? "azione" : "linea"));
      if (!(await R.attendi(scatta ? D.media : D.breve))) return false;
      if (!scatta) { pv.badge.setAttribute("opacity", "0"); pv.braccio.style.setProperty("stroke", C("linea")); }
    }
    // sul cavo fino al cesto: il cavo si accende mentre lo percorre
    const tr = kit.tracciato(p.cavo);
    const cavo = s_("path", { d: tr.d, stroke: C("azione"), "stroke-width": 3, fill: "none", opacity: 0.9 });
    V.cavi.append(cavo);
    const flusso = R.nastro(cavo, { tratteggio: [8, 6] });
    const ok = await R.viaggia(V.palla, tr, { durata: kit.durataViaggio(tr.lunghezza) * 0.75 });
    flusso.ferma();
    cavo.style.setProperty("stroke", C("linea"));
    const pv = V.porte[p.porta];
    pv.badge.setAttribute("opacity", "0"); pv.box.style.setProperty("stroke-width", "2"); pv.braccio.style.setProperty("stroke", C("linea"));
    if (!ok) return false;
    // la palla resta nel cesto: verde se e' quello atteso, rossa se no; il conteggio conta
    const ruolo = esito.verde ? "ok" : "errore";
    V.palla.setAttribute("opacity", "0");
    const ferma = s_("g", {});
    ferma.append(s_("circle", { cx: p.arrivo.x, cy: p.arrivo.y, r: 10, fill: C(ruolo, "testo") }), tx({ x: p.arrivo.x, y: p.arrivo.y + 5, "text-anchor": "middle", "font-size": PX.palla, "font-weight": 800, fill: C("carta") }, String(n)));
    cesto.palle.append(ferma);
    const prima = cesto.n;
    cesto.n += 1;
    R.contatore(cesto.conta, prima, cesto.n, { durata: D.media });
    cesto.box.style.setProperty("stroke", C(ruolo));
    if (!esito.verde) {
      // l'inciampo: il perche' compare nel display in alto, al posto dell'etichetta, e il controllo colpevole si scuote
      if (!(await R.scuoti(ferma))) return false;
      V.dispEtichetta.textContent = " ";
      V.dispAtteso.textContent = " ";
      V.dispPerche.textContent = percheBreve(sc, esito);
      V.dispFondo.style.setProperty("fill", C("errore", "chiaro"));
      R.scuoti(V.porte[p.porta].box, { ampiezza: 4 });
      const ok2 = await R.anima(V.dispPerche, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      if (!ok2 || !(await R.attendi(D.pausa * 1.3))) return false;
      V.dispPerche.textContent = " ";
      V.dispFondo.style.setProperty("fill", C("carta"));
    }
    if (!(await R.attendi(D.breve))) return false;
    cesto.box.style.setProperty("stroke", C("inchiostro", "chiaro"));
    return true;
  }
  async function lancia() {
    if (s.vista !== "filtro") return;
    R.annulla();
    occupato = true;
    aggiornaPorte();
    svuotaCesti();
    V.cavi.replaceChildren();
    s.lanciato = true;
    const esiti = eseguiTest(sc, codiceDi(s));
    const lancio = { codice: codiceDi(s), esiti };
    ultimo = null;
    disegnaDestra();
    for (let i = 0; i < esiti.casi.length; i++) {
      if (!(await cadePalla(esiti.casi[i], i + 1, esiti.casi[i]))) { occupato = false; return false; }
    }
    lancio.regressioni = regressioni(storia.at(-1), lancio);
    storia.push(lancio);
    ultimo = lancio;
    V.dispSinistra.textContent = testoLancio(sc, storia.length, esiti);
    V.dispEtichetta.textContent = " ";
    V.dispAtteso.textContent = " ";
    occupato = false;
    disegnaDestra();
    return true;
  }
  function riparti() {
    if (s.vista !== "filtro") return;
    R.annulla();
    Object.assign(s, sc.codice_repo, { lanciato: false });
    storia = []; ultimo = null;
    costruisci();
    svuotaCesti();
    aggiornaComandi();
    disegnaDestra();
    introFiltro();
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  async function cambia(diff) {
    R.annulla();
    const prima = { ...s };
    Object.assign(s, diff);
    aggiornaComandi();
    if (s.vista === "filtro") {
      aggiornaPorte();
      disegnaDestra();
      return;
    }
    costruisci();
    disegnaDestra();
    if (s.vista === "dipendenze") await animaDipendenze();
    else await animaAmbiente(prima.chiave);
  }
  function applica(stato) {
    const ammessi = Object.keys(STATO_BASE);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...STATO_BASE, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!Array.isArray(nuovo.comandi)) throw new Error("stato_animazione: comandi deve essere un elenco");
    for (const g of nuovo.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    const ammessiValori = { quando: QUANDO, chiave: CHIAVI, modello: MODELLI, ordine: ORDINI, confronto: CONFRONTI, porta: PORTE, base: sc.basi.map((b) => b.id) };
    for (const [k, valori] of Object.entries(ammessiValori)) if (!valori.includes(nuovo[k])) throw new Error(`stato_animazione: ${k} «${nuovo[k]}» non ammesso`);
    for (const k of ["fissate", "pulite", "normalizza", "lanciato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    R.annulla();
    Object.assign(s, nuovo, { comandi: [...nuovo.comandi] });
    storia = []; ultimo = null; occupato = false;
    costruisci();
    aggiornaComandi();
    disegnaDestra();
    if (s.vista === "dipendenze") animaDipendenze();
    else if (s.vista === "ambiente") animaAmbiente(CHIAVI[(CHIAVI.indexOf(s.chiave) + 1) % CHIAVI.length]);
    else { svuotaCesti(); if (s.lanciato) lancia(); else introFiltro(); }
  }

  // formato della scena secondo lo spazio (carta §4): zona dell'SVG = scena meno la striscia del ciclo
  function limitaAltezza() {
    if (!V || typeof window === "undefined") return;
    const hDisp = altezzaDisponibile();
    if (hDisp > 0) V.S.svg.style.setProperty("max-height", `${Math.max(Math.round(hDisp), 200)}px`);
  }
  function altezzaDisponibile() {
    const hScena = scena.clientHeight || 0;
    if (!hScena) return 0;
    return Math.min(hScena, window.innerHeight * 0.85) - (s.vista === "filtro" ? STRISCIA_PX : 0) - 4;
  }
  let osservatore = null;
  if (typeof ResizeObserver === "function") {
    osservatore = new ResizeObserver(() => {
      const w = scena.clientWidth - 4;
      const hDisp = altezzaDisponibile();
      if (!(w > 0 && hDisp > 0)) return;
      const scelto = sceltaFormato(w, hDisp);
      if (scelto === nomeFormato) { limitaAltezza(); return; }
      nomeFormato = scelto;
      applica({ ...s, comandi: [...s.comandi] });
    });
    osservatore.observe(scena);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); if (osservatore) osservatore.disconnect(); },
    _prova: { stato: s, regia: R, lancia, riparti, formato: () => nomeFormato, storia: () => storia },
  };
}
