// Lezione interattiva «Tappa 3 dietro le quinte» (PO10.3, O10 · Approfondimento C; componente catena_versioni), unità O10
// «Progetto finale». Scritta con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md).
// Le quattro lezioni di approfondimento di O10 (telaio_tappe, prima_corsa, catena_versioni, collaudo_finale) condividono
// lo stesso motore: i pezzi di una tappa dell'agente delle risposte, uno sotto l'altro. Cambia solo lo scenario.
// Che cosa si vede (finestra 2):
//  - in alto le quattro tappe; i quadratini di ogni tappa sono i suoi pezzi: si riempiono quando il pezzo passa il
//    controllo del correttore e la tappa si accende quando la consegna è dimostrata;
//  - a sinistra i pezzi della tappa in colonna, collegati da una linea; ogni pezzo ha la variante scelta e la luce del
//    correttore (verde, arancione, rossa, con un segno dentro: il colore non è mai l'unico segnale);
//  - una richiesta (la pillola con il suo nome) scende lungo la linea: ogni pezzo la lascia passare, le toglie o le
//    aggiunge un segno, o la ferma con un errore che parla; arriva in fondo pulita (verde) o sporca (rossa: errore
//    silenzioso o attacco riuscito);
//  - a destra la lista di consegna (CONSEGNA.json): una voce spuntata ma falsa diventa rossa e trema; i contatori
//    «controlli verdi» e «voci dimostrate» contano; sotto, il riquadro con il verdetto del correttore.
// Comandi (finestra 3): varianti dei pezzi, spunte, richiesta, «Manda la richiesta», «Consegna la tappa», «Decidi tu».
// «Decidi tu» a comando: «Controlla» mostra il primo caso e la sua spiegazione, ogni pressione dopo («Mostra la
// prossima») il successivo; nessuna attesa a tempo. La risposta sbagliata dello studente resta grigia, mai rossa.
// La finestra 4 mostra sempre la legenda della scena.
// Tutti i testi visibili, i pezzi, le varianti e le regole vengono dallo scenario della lezione: niente nel JS.

const COMPONENTE = "catena_versioni";
const VISTE = ["banco", "decidi"];
const AVVII = ["nessuno", "monta", "corsa", "consegna"];
const COMANDI_AMMESSI = ["spunte", "richiesta", "corsa", "consegna"];
const LAMPADE = ["ok", "avviso", "errore"];
const AZIONI = ["passa", "ferma", "togli", "segna"];
const NATURE = ["valida", "da_fermare"];
const TIPI_DECIDI = ["dove", "difetto", "voce"];
const PX = { nome: 15, testo: 14, numero: 26, gettone: 14, stazione: 14, titolo: 15 };
const RIGHE_ESITO = 4;
const MAX_PEZZI = 5;
const MAX_VOCI = 6;
const FONDO = "fondo"; // risposta «arriva in fondo» nel gioco «Decidi tu» di tipo «dove»

/** Geometria unica della scena (carta §4): 640 x 400 regge da 611 x 424 (1280x800) a 804 x 644 (1600x900) con testo >= 13 px. */
export const VB = { w: 640, h: 400 };
const G = {
  metro: { y: 18, x0: 20, passo: 152, r: 9, nome_y: 44, pip: 10, pip_passo: 14, pip_dx: 16 },
  separatore_y: 54,
  binario_x: 40,
  sorgente: { y: 76, testo_x: 74, testo_y: 81 },
  pezzi: { x: 74, w: 318, y0: 92, area: 244, gap: 6 },
  destinazione: { y: 344, h: 48 },
  destra: { x: 404, w: 228 },
  consegna: { titolo_y: 76, voce_y0: 90, voce_h: 24, casella: 14 },
  contatori: { y1: 268, y2: 296 },
  esito: { y: 306, h: 86 },
  lampada_r: 8,
};
const PANNELLO_PRIMO_PIANO = { x: 20, y: 20, w: 600, h: 360 };

const STILE = `
.lz-${COMPONENTE} .ka-svg { flex: 0 0 auto; }
/* la scena è più larga che alta (640 x 400): in una finestra 2 alta resta in cima, sotto il titolo, invece di
   lasciare una fascia vuota sopra la linea delle tappe */
.lz-${COMPONENTE} .scena { justify-content: flex-start; }
.lz-${COMPONENTE} .cn-gruppo { margin: 6px 0 10px; }
.lz-${COMPONENTE} .cn-gruppo label.cn-pezzo { display: grid; gap: 3px; margin: 6px 0; font-size: 14px; }
.lz-${COMPONENTE} .cn-gruppo label.cn-pezzo span { font-family: var(--mono, monospace); font-size: 13px; color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .cn-fermi { font-size: 13px; color: var(--ka-tenue); margin: 4px 0 8px; }
.lz-${COMPONENTE} .cn-azioni { display: grid; gap: 6px; margin-top: 10px; }
.lz-${COMPONENTE} .cn-azioni .btn { width: 100%; justify-content: center; }
.lz-${COMPONENTE} .cn-caso { display: grid; gap: 4px; margin: 8px 0; padding: 8px; border: 2px solid var(--ka-linea); border-radius: 10px; font-size: 14px; }
.lz-${COMPONENTE} .cn-caso.cn-corrente { border-color: var(--ka-azione); }
.lz-${COMPONENTE} .cn-caso b { color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .cn-lista { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .cn-lista div { font-size: 14px; padding: 5px 8px; border-radius: 8px; border-left: 4px solid var(--ka-linea); background: var(--ka-fondo); overflow-wrap: anywhere; }
.lz-${COMPONENTE} .cn-lista .ok { border-left-color: var(--ka-ok); }
.lz-${COMPONENTE} .cn-lista .avviso { border-left-color: var(--ka-avviso); }
.lz-${COMPONENTE} .cn-lista .errore { border-left-color: var(--ka-errore); }
.lz-${COMPONENTE} .cn-lista .vuoto { color: var(--ka-tenue); }
.lz-${COMPONENTE} .cn-lista .attesa { border-left-color: var(--ka-neutro); color: var(--ka-tenue); }
.lz-${COMPONENTE} .cn-lista code { font-family: var(--mono, monospace); font-size: 13px; }
.lz-${COMPONENTE} .cn-verdetti div.giusto { border-left-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .cn-verdetti div.quasi { border-left-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .cn-verdetti div.sbagliato, .lz-${COMPONENTE} .cn-verdetti div.vuoto { border-left-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .cn-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .cn-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .cn-voce-legenda { margin: 3px 0; }
.lz-${COMPONENTE} .cn-esercizio { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-azione); background: var(--ka-azione-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .cn-esercizio code { font-family: var(--mono, monospace); font-size: 13px; }
.lz-${COMPONENTE} .cn-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il plurale giusto: se n === 1 usa la chiave <chiave>_1 (carta §8). */
export function plurale(testi, chiave, n, valori = {}) {
  const k = n === 1 && `${chiave}_1` in testi ? `${chiave}_1` : chiave;
  return riempi(testi[k], { n, ...valori });
}
export function pezzo(sc, id) {
  const p = sc.pezzi.find((x) => x.id === id);
  if (!p) throw new Error(`${COMPONENTE}: pezzo sconosciuto «${id}»`);
  return p;
}
export function richiesta(sc, id) {
  const r = sc.richieste.find((x) => x.id === id);
  if (!r) throw new Error(`${COMPONENTE}: richiesta sconosciuta «${id}»`);
  return r;
}
export function voce(sc, id) {
  const v = sc.voci.find((x) => x.id === id);
  if (!v) throw new Error(`${COMPONENTE}: voce sconosciuta «${id}»`);
  return v;
}
function segno(sc, id) {
  const g = (sc.segni || []).find((x) => x.id === id);
  if (!g) throw new Error(`${COMPONENTE}: segno sconosciuto «${id}»`);
  return g;
}
/** Variante scelta di un pezzo (i pezzi fissi hanno una sola variante). */
export function variante(sc, s, idPezzo) {
  const p = pezzo(sc, idPezzo);
  const id = p.fisso ? p.varianti[0].id : s.varianti[idPezzo];
  const v = p.varianti.find((x) => x.id === id);
  if (!v) throw new Error(`${COMPONENTE}: variante «${id}» sconosciuta per il pezzo «${idPezzo}»`);
  return v;
}
/** Pezzi della tappa (quelli che chi studia sceglie e il correttore controlla). */
export const pezziTappa = (sc) => sc.pezzi.filter((p) => !p.fisso);
/** Lampada del correttore per un pezzo: ok, avviso, errore (i pezzi fissi sono già consegnati: ok). */
export function lampada(sc, s, idPezzo) {
  return variante(sc, s, idPezzo).lampada;
}
/** Contatori: controlli verdi della tappa, voci dichiarate e dimostrate, voci false. */
export function conteggi(sc, s) {
  const tp = pezziTappa(sc);
  const verdi = tp.filter((p) => lampada(sc, s, p.id) === "ok").length;
  const dichiarate = sc.voci.filter((v) => s.spunte[v.id]);
  const dimostrate = dichiarate.filter((v) => lampada(sc, s, v.pezzo) === "ok");
  const false_ = dichiarate.filter((v) => lampada(sc, s, v.pezzo) !== "ok");
  return { verdi, totale: tp.length, dichiarate: dichiarate.length, dimostrate: dimostrate.length, false: false_.map((v) => v.id), voci: sc.voci.length };
}
/**
 * Fase del correttore all'apertura del passo: «coperte» nel «Decidi tu» (le lampade non si mostrano per non dare la
 * risposta), «prima» quando i pezzi entrano nel telaio e il correttore non li ha ancora provati, «provato» altrimenti.
 */
export function faseApertura(s) {
  return s.vista === "decidi" ? "coperte" : s.avvio === "monta" ? "prima" : "provato";
}
/**
 * Testi dei due contatori. Denominatori: controlli della tappa e voci della checklist (mai le sole voci spuntate).
 * Fase «prima»: nessun controllo ancora verde se non quelli già accesi (verdiAccesi), nessuna voce dimostrata.
 * Fase «coperte»: numeratore nascosto con il testo dello scenario. Fase «provato»: i conteggi veri.
 */
export function testiContatori(sc, s, fase, verdiAccesi = 0) {
  const T = sc.testi;
  const c = conteggi(sc, s);
  const f = (n, totale) => riempi(T.contatore, { n, totale });
  if (fase === "coperte") return { verdi: riempi(T.contatore_coperto, { totale: c.totale }), voci: riempi(T.contatore_coperto, { totale: c.voci }) };
  if (fase === "prima") return { verdi: f(verdiAccesi, c.totale), voci: f(0, c.voci) };
  if (fase !== "provato") throw new Error(`${COMPONENTE}: fase del correttore sconosciuta «${fase}»`);
  return { verdi: f(c.verdi, c.totale), voci: f(c.dimostrate, c.voci) };
}
/**
 * Righe della finestra 4 «Lampade del correttore»: un pezzo che il correttore non ha ancora provato (lampada spenta
 * nella scena) è «in attesa», mai già verde; gli altri portano lampada, motivo e id del controllo.
 */
export function righeCorrettore(sc, s, provati) {
  const E = sc.etichette;
  return pezziTappa(sc).map((p) => {
    const v = variante(sc, s, p.id);
    if (!provati.has(p.id)) return { id: p.id, pezzo: p.nome, classe: "attesa", stato: E.lampada_attesa, motivo: E.motivo_attesa, controllo: v.controllo };
    return { id: p.id, pezzo: p.nome, classe: v.lampada, stato: E[`lampada_${v.lampada}`], motivo: v.motivo, controllo: v.controllo };
  });
}
/** La tappa si consegna se ogni controllo è verde e ogni voce è spuntata e dimostrata. */
export function consegnabile(sc, s) {
  const c = conteggi(sc, s);
  return c.verdi === c.totale && c.dichiarate === c.voci && c.dimostrate === c.dichiarate;
}
/** Verbale della consegna: motivo principale (il primo che manca) e testo. */
export function verbale(sc, s) {
  const T = sc.testi;
  const c = conteggi(sc, s);
  if (c.false.length) return { ok: false, motivo: "voce_falsa", testo: riempi(T.verbale_voce_falsa, { voce: voce(sc, c.false[0]).testo, controllo: voce(sc, c.false[0]).controllo }) };
  const rosso = pezziTappa(sc).find((p) => lampada(sc, s, p.id) !== "ok");
  if (rosso) return { ok: false, motivo: "controllo", testo: riempi(T.verbale_controllo, { pezzo: rosso.nome, motivo: variante(sc, s, rosso.id).motivo }) };
  if (c.dichiarate < c.voci) return { ok: false, motivo: "non_spuntate", testo: plurale(T, "verbale_non_spuntate", c.voci - c.dichiarate) };
  return { ok: true, motivo: "ok", testo: T.verbale_ok };
}
function corrisponde(se, gettone, r) {
  if (se === undefined || se === "*") return true;
  if (NATURE.includes(se)) return r.natura === se;
  const m = /^(!?)segno:(\w+)$/.exec(se);
  if (!m) throw new Error(`${COMPONENTE}: condizione sconosciuta «${se}»`);
  return m[1] ? !gettone.has(m[2]) : gettone.has(m[2]);
}
/**
 * La corsa di una richiesta lungo il telaio. Per ogni pezzo vale la prima regola della variante che corrisponde
 * (natura della richiesta o segni del gettone): passa, togli un segno, aggiungi un segno, ferma. Esito: fermata
 * (con la classe della regola; se il gettone porta un segno di pericolo la fermata è tardiva: errore), oppure arrivo
 * pulito (ok) o sporco (errore: errore silenzioso o attacco riuscito).
 */
export function corsa(sc, s, idRichiesta) {
  const r = richiesta(sc, idRichiesta);
  const gettone = new Set(r.segni || []);
  for (const g of gettone) segno(sc, g);
  const passi = [];
  for (const p of sc.pezzi) {
    const v = variante(sc, s, p.id);
    const regola = (v.effetti || []).find((e) => corrisponde(e.se, gettone, r)) || { fa: "passa" };
    if (!AZIONI.includes(regola.fa)) throw new Error(`${COMPONENTE}: azione sconosciuta «${regola.fa}» (${p.id}/${v.id})`);
    const passo = { pezzo: p.id, fa: regola.fa, segno: regola.segno || null, testo: regola.testo || null, segni_prima: [...gettone] };
    if (regola.fa === "togli") gettone.delete(segno(sc, regola.segno).id);
    if (regola.fa === "segna") gettone.add(segno(sc, regola.segno).id);
    passo.segni_dopo = [...gettone];
    passi.push(passo);
    if (regola.fa === "ferma") {
      const pericoli = [...gettone].filter((g) => segno(sc, g).pericolo);
      const classe = pericoli.length ? "errore" : regola.classe;
      if (!LAMPADE.includes(classe)) throw new Error(`${COMPONENTE}: classe mancante nella regola di fermata (${p.id}/${v.id})`);
      const danno = pericoli.length ? segno(sc, pericoli[0]) : null;
      const testo = danno ? riempi(sc.testi.fermata_tardiva, { fermata: regola.testo, danno: danno.testo }) : regola.testo;
      const breve = danno ? riempi(sc.testi.fermata_tardiva_breve, { danno: danno.breve || danno.testo }) : regola.breve || regola.testo;
      return { richiesta: r.id, passi, arrivata: false, fermata: p.id, classe, testo, breve, segni: [...gettone] };
    }
  }
  const pericoli = [...gettone].filter((g) => segno(sc, g).pericolo);
  if (pericoli.length) {
    const g = segno(sc, pericoli[0]);
    return { richiesta: r.id, passi, arrivata: true, fermata: null, classe: "errore", testo: g.testo, breve: g.breve || g.testo, segni: [...gettone] };
  }
  return { richiesta: r.id, passi, arrivata: true, fermata: null, classe: "ok", testo: r.arrivo, breve: r.arrivo_breve || r.arrivo, segni: [...gettone] };
}
/** Traccia della richiesta seguita dopo il rilascio (numeri illustrativi dello scenario): totali di durata e costo. */
export function misure(sc) {
  if (!sc.traccia) return null;
  let ms = 0, eur = 0;
  for (const p of sc.traccia.passi) { ms += p.ms; eur += p.eur; }
  return { ms, eur: Math.round(eur * 10000) / 10000, passi: sc.traccia.passi.length };
}
/** Riga della traccia: id, durata e costo (euro con 4 decimali e il separatore della lingua). */
export function rigaMisure(sc, ms, eur) {
  return riempi(sc.testi.misure_traccia, { id: sc.traccia.id, ms, eur: eur.toFixed(4).replace(".", sc.testi.separatore_decimale) });
}
/** Stato di un caso del gioco «Decidi tu»: lo stato base con le varianti e le spunte del caso. */
export function statoCaso(sc, s, caso) {
  return { ...s, varianti: { ...s.varianti, ...(caso.varianti || {}) }, spunte: { ...s.spunte, ...(caso.spunte || {}) }, richiesta: caso.richiesta || s.richiesta };
}
/** Risposta giusta di un caso, calcolata (mai scritta a mano): dove si ferma, quale pezzo ha il difetto, quale voce mente. */
export function rispostaGiusta(sc, s, caso) {
  const tipo = sc.decidi.tipo;
  const st = statoCaso(sc, s, caso);
  if (tipo === "dove") { const e = corsa(sc, st, st.richiesta); return e.fermata || FONDO; }
  if (tipo === "difetto") {
    const rotti = pezziTappa(sc).filter((p) => lampada(sc, st, p.id) !== "ok").map((p) => p.id);
    if (rotti.length !== 1) throw new Error(`${COMPONENTE}: il caso «${caso.id}» deve avere un solo pezzo difettoso (ne ha ${rotti.length})`);
    return rotti[0];
  }
  if (tipo === "voce") {
    const c = conteggi(sc, st);
    if (c.false.length !== 1) throw new Error(`${COMPONENTE}: il caso «${caso.id}» deve avere una sola voce falsa (ne ha ${c.false.length})`);
    return c.false[0];
  }
  throw new Error(`${COMPONENTE}: tipo di «Decidi tu» sconosciuto «${tipo}»`);
}
/** Opzioni del gioco: per «dove» e «difetto» i pezzi (più «in fondo» per «dove»), per «voce» le voci. */
export function opzioniDecidi(sc) {
  const tipo = sc.decidi.tipo;
  if (tipo === "voce") return sc.voci.map((v) => ({ id: v.id, nome: v.testo }));
  const pz = (tipo === "difetto" ? pezziTappa(sc) : sc.pezzi).map((p) => ({ id: p.id, nome: p.nome }));
  return tipo === "dove" ? [...pz, { id: FONDO, nome: sc.etichette.opzione_fondo }] : pz;
}
/** Riscontro del gioco «Decidi tu». */
export function verificaDecidi(sc, s) {
  const T = sc.testi;
  const nome = (id) => opzioniDecidi(sc).find((o) => o.id === id).nome;
  const righe = sc.decidi.casi.map((c, i) => {
    const giusta = rispostaGiusta(sc, s, c);
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === giusta ? "giusto" : (c.quasi || []).includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, giusta, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, giusta: nome(giusta), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, sintesi: giuste === righe.length ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali: righe.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

/** Riquadro del pezzo i (0..n-1) nel telaio: altezza distribuita nell'area dei pezzi. */
export function riquadroPezzo(i, n) {
  if (n < 1 || n > MAX_PEZZI) throw new Error(`${COMPONENTE}: da 1 a ${MAX_PEZZI} pezzi (sono ${n})`);
  const P = G.pezzi;
  const h = (P.area - P.gap * (n - 1)) / n;
  return { x: P.x, y: P.y0 + i * (h + P.gap), w: P.w, h };
}
export function centroPezzo(i, n) { const r = riquadroPezzo(i, n); return { x: r.x, y: r.y + r.h / 2 }; }
export const PUNTO_PARTENZA = { x: G.binario_x, y: G.sorgente.y };
export const PUNTO_ARRIVO = { x: G.binario_x, y: G.destinazione.y + G.destinazione.h / 2 };
export function centroLampada(i, n) { const r = riquadroPezzo(i, n); return { x: r.x + r.w - 18, y: r.y + r.h / 2 }; }
export function centroStazione(k) { return { x: G.metro.x0 + k * G.metro.passo, y: G.metro.y }; }
/** Quadratino k della stazione j (un pezzo dell'agente). */
export function riquadroPip(j, k) {
  const c = centroStazione(j);
  return { x: c.x + G.metro.pip_dx + k * G.metro.pip_passo, y: c.y - G.metro.pip / 2, w: G.metro.pip, h: G.metro.pip };
}
export function rigaVoce(k) { return { x: G.destra.x, y: G.consegna.voce_y0 + k * G.consegna.voce_h, w: G.destra.w, h: G.consegna.voce_h }; }
export const RIQUADRO_ESITO = { x: G.destra.x, y: G.esito.y, w: G.destra.w, h: G.esito.h };
export const RIQUADRO_DESTINAZIONE = { x: G.pezzi.x, y: G.destinazione.y, w: G.pezzi.w, h: G.destinazione.h };
/** Larghezza del gettone (pillola con l'etichetta della richiesta). */
export function larghezzaGettone(testo, kit) { return Math.ceil(kit.larghezzaStimata(testo, PX.gettone, { grassetto: true }) + 14); }
/** Numero di quadratini della stazione j: per la tappa corrente i pezzi della tappa, per le altre il numero dichiarato. */
export function pipStazione(sc, j) {
  return j === sc.tappa - 1 ? pezziTappa(sc).length : sc.tappe[j].pezzi;
}
/** Tracciato del gettone fra due altezze del binario (segmento verticale). */
export function trattoBinario(y0, y1) { return [{ linea: [{ x: G.binario_x, y: y0 }, { x: G.binario_x, y: y1 }] }]; }
/** Tracciato del collegamento fra un pezzo (o una voce) e il riquadro del verdetto. */
export function collegamento(da, a) {
  return [{ cubica: [da, { x: da.x + 10, y: da.y }, { x: a.x - 10, y: a.y }, a] }];
}
/** Limiti dei testi dinamici: le prove controllano che tutto ci stia. */
export function limiti() {
  return {
    sorgente: { max: VB.w - G.destra.w - G.sorgente.testo_x - 16, px: PX.testo },
    nome_pezzo: { max: G.pezzi.w - 24 - 2 * G.lampada_r - 12, px: PX.nome },
    variante: { max: G.pezzi.w - 24 - 2 * G.lampada_r - 12, px: PX.testo },
    voce: { max: G.destra.w - G.consegna.casella - 14, px: PX.testo },
    esito: { max: G.destra.w - 16, righe: RIGHE_ESITO, px: PX.testo },
    destinazione: { max: G.pezzi.w - 24, px: PX.testo },
    stazione: { max: G.metro.passo - 10, px: PX.stazione },
    contatore: { max: G.destra.w - 8, px: PX.testo },
    gettone: { max: 2 * (G.pezzi.x - G.binario_x - 4) },
    primo_piano: { max: PANNELLO_PRIMO_PIANO.w - 40, righe: 9, px: PX.testo },
  };
}
/** Etichette fisse della scena (per il disegno e per le prove): stazioni, sorgente, nomi e varianti dei pezzi, voci, titoli. */
export function geometriaEtichette(sc, kit, s) {
  const out = [];
  const E = sc.etichette;
  sc.tappe.forEach((t, j) => {
    const c = centroStazione(j);
    out.push({ id: `stazione_${j}`, x: c.x - G.metro.r, y: G.metro.nome_y, anchor: "start", testo: t.nome, px: PX.stazione, grassetto: true });
  });
  const n = sc.pezzi.length;
  sc.pezzi.forEach((p, i) => {
    const r = riquadroPezzo(i, n);
    const riquadro = { x0: r.x, x1: r.x + r.w - 2 * G.lampada_r - 14, y0: r.y, y1: r.y + r.h };
    out.push({ id: `nome_${p.id}`, x: r.x + 12, y: r.y + r.h / 2 - 4, anchor: "start", testo: p.nome, px: PX.nome, grassetto: true, mono: true, riquadro });
    const v = variante(sc, s, p.id);
    const testoV = p.fisso ? riempi(sc.testi.pezzo_fisso, { tappa: p.tappa_origine, variante: v.etichetta }) : v.etichetta;
    out.push({ id: `variante_${p.id}`, x: r.x + 12, y: r.y + r.h / 2 + 14, anchor: "start", testo: testoV, px: PX.testo, riquadro });
  });
  out.push({ id: "consegna_titolo", x: G.destra.x, y: G.consegna.titolo_y, anchor: "start", testo: E.consegna_titolo, px: PX.titolo, grassetto: true, mono: true });
  sc.voci.forEach((v, k) => {
    const r = rigaVoce(k);
    out.push({ id: `voce_${v.id}`, x: r.x + G.consegna.casella + 8, y: r.y + 16, anchor: "start", testo: v.testo, px: PX.testo, riquadro: { x0: r.x, x1: r.x + r.w + 4, y0: r.y, y1: r.y + r.h } });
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
  if (!contesto.lingua) throw new Error(`${COMPONENTE}: contesto.lingua mancante`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  for (const g of sc.segni || []) C(g.ruolo); // ogni segno ha un ruolo della palette
  if (sc.pezzi.length > MAX_PEZZI) throw new Error(`${COMPONENTE}: al massimo ${MAX_PEZZI} pezzi`);
  if (sc.voci.length > MAX_VOCI) throw new Error(`${COMPONENTE}: al massimo ${MAX_VOCI} voci`);
  const N = sc.pezzi.length;
  const L = limiti();
  const ruoloLampada = { ok: "ok", avviso: "avviso", errore: "errore" };

  const statoIniziale = () => ({
    vista: "banco",
    varianti: Object.fromEntries(pezziTappa(sc).map((p) => [p.id, p.varianti[0].id])),
    spunte: Object.fromEntries(sc.voci.map((v) => [v.id, false])),
    richiesta: sc.richieste[0].id,
    comandi: [],
    avvio: "nessuno",
    scelte: {},
    verificato: false,
  });
  const s = statoIniziale();
  let diario = [];
  let ultimo = null; // { classe, testo }
  let consegnata = false;
  let primoPiano = null;
  let casoMostrato = null;
  let mostrati = 0; // «Decidi tu»: casi gia' spiegati, uno per comando dello studente (mai a tempo)
  let giroDecidi = 0; // numero dell'ultimo comando del «Decidi tu»: un comando superato non conta piu'
  let baseDecidi = null; // stato del passo «Decidi tu»: i casi si calcolano sempre da qui (mai dallo stato di un altro caso)
  const statoDecidi = () => (baseDecidi ? { ...s, varianti: { ...baseDecidi.varianti }, spunte: { ...baseDecidi.spunte }, richiesta: baseDecidi.richiesta } : s);
  const tornaBase = () => { if (baseDecidi) Object.assign(s, { varianti: { ...baseDecidi.varianti }, spunte: { ...baseDecidi.spunte }, richiesta: baseDecidi.richiesta }); };

  // ------------------------------------------------ comandi (finestra 3)
  const comandi = h("aside", { class: "pannello" });
  const zonaPezzi = h("div", { class: "cn-gruppo" });
  const selPezzi = {};
  for (const p of pezziTappa(sc)) {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_variante, { pezzo: p.nome }), onchange: (e) => cambiaVariante(p.id, e.target.value) },
      ...p.varianti.map((v) => h("option", { value: v.id }, v.etichetta)));
    selPezzi[p.id] = { nodo: h("label", { class: "cn-pezzo" }, h("span", {}, p.nome), sel), sel };
    zonaPezzi.append(selPezzi[p.id].nodo);
  }
  const notaFermi = h("div", { class: "cn-fermi" }, E.pezzi_fermi);
  const zonaSpunte = h("div", { class: "cn-gruppo" }, h("h4", {}, E.spunte_titolo));
  const inSpunte = {};
  for (const v of sc.voci) {
    const inp = h("input", { type: "checkbox", "aria-label": v.testo, onchange: (e) => spunta(v.id, e.target.checked) });
    inSpunte[v.id] = inp;
    zonaSpunte.append(h("label", { class: "interruttore" }, h("span", {}, v.testo), inp));
  }
  const segRichiesta = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.richiesta_titolo },
    ...sc.richieste.map((r) => h("button", { "data-v": r.id, onclick: () => scegliRichiesta(r.id) }, r.testo)));
  const zonaRichiesta = h("div", { class: "cn-gruppo" }, h("h4", {}, E.richiesta_titolo), segRichiesta);
  const btnCorsa = h("button", { class: "btn btn-primario", onclick: () => partire(true) }, E.fai_partire);
  const btnConsegna = h("button", { class: "btn", onclick: () => consegna() }, E.consegna_tappa);
  const zonaAzioni = h("div", { class: "cn-azioni" }, btnCorsa, btnConsegna);
  const zonaBanco = h("div", {}, h("h4", {}, E.pezzi_titolo), zonaPezzi, notaFermi, zonaSpunte, zonaRichiesta, zonaAzioni);
  const tendine = {};
  const schede = {};
  const zonaDecidi = h("div", {}, h("p", {}, E.consegna_decidi));
  sc.decidi.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value), onfocus: () => mostraCaso(i) },
      h("option", { value: "" }, E.scegli), ...opzioniDecidi(sc).map((o) => h("option", { value: o.id }, o.nome)));
    tendine[c.id] = sel;
    const btnMostra = h("button", { class: "btn", onclick: () => mostraCaso(i) }, E.mostra_caso);
    schede[c.id] = h("div", { class: "cn-caso" }, h("b", {}, riempi(T.caso, { n: i + 1 })), h("span", {}, c.testo), btnMostra, sel);
    zonaDecidi.append(schede[c.id]);
  });
  const btnControlla = h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(h("div", { class: "cn-azioni" }, btnControlla));
  comandi.append(h("h3", {}, E.titolo_comandi), zonaBanco, zonaDecidi);

  // ------------------------------------------------ scena (finestra 2)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  const cam = S.camera;
  scena.append(S.svg);
  const V = { pezzi: {}, voci: {}, pip: [], stazioni: [], tratti: [] };

  // le quattro tappe in alto
  const gMetro = s_("g", {});
  for (let j = 0; j < sc.tappe.length - 1; j++) {
    const a = centroStazione(j), b = centroStazione(j + 1);
    const t = s_("line", { x1: a.x + G.metro.r, y1: a.y, x2: b.x - G.metro.r, y2: b.y, stroke: C("linea"), "stroke-width": 4, "stroke-linecap": "round" });
    V.tratti.push(t);
    gMetro.append(t);
  }
  sc.tappe.forEach((t, j) => {
    const c = centroStazione(j);
    const cerchio = s_("circle", { cx: c.x, cy: c.y, r: G.metro.r, fill: C("carta"), stroke: C("neutro"), "stroke-width": 3 });
    const pips = [];
    for (let k = 0; k < pipStazione(sc, j); k++) {
      const q = riquadroPip(j, k);
      const r = s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 2, fill: C("carta"), stroke: C("neutro"), "stroke-width": 1.5 });
      pips.push(r);
      gMetro.append(r);
    }
    gMetro.append(cerchio);
    V.stazioni.push({ cerchio, nome: null });
    V.pip.push(pips);
  });
  for (const e of geometriaEtichette(sc, kit, s).filter((x) => x.id.startsWith("stazione_"))) {
    const j = Number(e.id.split("_")[1]);
    const t = tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": 800, fill: C("tenue") }, e.testo);
    V.stazioni[j].nome = t;
    gMetro.append(t);
  }
  gMetro.append(s_("line", { x1: 8, y1: G.separatore_y, x2: VB.w - 8, y2: G.separatore_y, stroke: C("linea"), "stroke-width": 1.5 }));
  cam.append(gMetro);

  // linea dei pezzi, sorgente, pezzi, destinazione
  const gTelaio = s_("g", {});
  const binario = s_("line", { x1: G.binario_x, y1: G.sorgente.y, x2: G.binario_x, y2: PUNTO_ARRIVO.y, stroke: C("linea"), "stroke-width": 5, "stroke-linecap": "round" });
  gTelaio.append(binario);
  V.sorgenteTesto = tx({ x: G.sorgente.testo_x, y: G.sorgente.testo_y, "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, " ");
  gTelaio.append(V.sorgenteTesto);
  sc.pezzi.forEach((p, i) => {
    const r = riquadroPezzo(i, N);
    const cy = r.y + r.h / 2;
    const aggancio = s_("line", { x1: G.binario_x, y1: cy, x2: r.x, y2: cy, stroke: C("linea"), "stroke-width": 3 });
    const g = s_("g", { "data-pezzo": p.id });
    const box = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: p.fisso ? C("neutro", "chiaro") : C("carta"), stroke: p.fisso ? C("neutro") : C("agente"), "stroke-width": 2 });
    const nome = tx({ class: "ka-mono", x: r.x + 12, y: cy - 4, "font-size": PX.nome, "font-weight": 800, fill: p.fisso ? C("neutro", "testo") : C("inchiostro") }, p.nome);
    const varG = s_("g", {});
    const cl = centroLampada(i, N);
    const lampadaC = s_("circle", { cx: cl.x, cy: cl.y, r: G.lampada_r, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
    const segnoL = s_("path", { d: "", fill: "none", stroke: C("carta"), "stroke-width": 2.2, "stroke-linecap": "round" });
    g.append(box, nome, varG, lampadaC, segnoL);
    R.cliccabile(g, riempi(E.apri_pezzo, { pezzo: p.nome }), () => apriPezzo(p));
    gTelaio.append(aggancio, g);
    V.pezzi[p.id] = { g, box, nome, varG, lampadaC, segnoL, aggancio, i, r, cy, mostrata: null };
  });
  const rd = RIQUADRO_DESTINAZIONE;
  V.destBox = s_("rect", { x: rd.x, y: rd.y, width: rd.w, height: rd.h, rx: 12, fill: C("carta"), stroke: C("inchiostro", "chiaro"), "stroke-width": 2 });
  V.destTitolo = tx({ x: rd.x + 12, y: rd.y + 19, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, E.destinazione);
  V.destRiga = tx({ x: rd.x + 12, y: rd.y + 38, "font-size": PX.testo, fill: C("tenue") }, E.destinazione_vuota);
  V.destAggancio = s_("line", { x1: G.binario_x, y1: PUNTO_ARRIVO.y, x2: rd.x, y2: PUNTO_ARRIVO.y, stroke: C("linea"), "stroke-width": 3 });
  gTelaio.append(V.destAggancio, V.destBox, V.destTitolo, V.destRiga);
  cam.append(gTelaio);

  // lista di consegna, contatori, verdetto
  const gConsegna = s_("g", {});
  for (const e of geometriaEtichette(sc, kit, s).filter((x) => x.id === "consegna_titolo")) gConsegna.append(tx({ class: "ka-mono", x: e.x, y: e.y, "font-size": e.px, "font-weight": 800, fill: C("inchiostro") }, e.testo));
  sc.voci.forEach((v, k) => {
    const r = rigaVoce(k);
    const q = G.consegna.casella;
    const casella = s_("rect", { x: r.x, y: r.y + 4, width: q, height: q, rx: 3, fill: C("carta"), stroke: C("tenue"), "stroke-width": 1.8 });
    const spuntaP = s_("path", { d: `M${r.x + 3},${r.y + 11} L${r.x + 6},${r.y + 15} L${r.x + 11},${r.y + 7}`, fill: "none", stroke: C("carta"), "stroke-width": 2.2, "stroke-linecap": "round", opacity: 0 });
    const testo = tx({ x: r.x + q + 8, y: r.y + 16, "font-size": PX.testo, "font-weight": 500, fill: C("inchiostro") }, v.testo);
    const g = s_("g", { "data-voce": v.id }, casella, spuntaP, testo);
    gConsegna.append(g);
    V.voci[v.id] = { g, casella, spuntaP, testo, k, r, mostrata: null };
  });
  V.cont1N = tx({ x: G.destra.x, y: G.contatori.y1, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, "0");
  V.cont1L = tx({ x: G.destra.x + 60, y: G.contatori.y1, "font-size": PX.testo, "font-weight": 500, fill: C("tenue") }, E.contatore_verdi);
  V.cont2N = tx({ x: G.destra.x, y: G.contatori.y2, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, "0");
  V.cont2L = tx({ x: G.destra.x + 60, y: G.contatori.y2, "font-size": PX.testo, "font-weight": 500, fill: C("tenue") }, E.contatore_voci);
  const re = RIQUADRO_ESITO;
  V.esitoBox = s_("rect", { x: re.x, y: re.y, width: re.w, height: re.h, rx: 10, fill: C("carta"), stroke: C("inchiostro", "chiaro"), "stroke-width": 2 });
  V.esitoTesto = s_("g", {});
  gConsegna.append(V.cont1N, V.cont1L, V.cont2N, V.cont2L, V.esitoBox, V.esitoTesto);
  cam.append(gConsegna);
  V.collegamenti = s_("g", {});
  cam.append(V.collegamenti);

  // la richiesta (pillola: nasce gia' sulla linea, mai in 0,0) e i suoi segni
  V.gettone = s_("g", { opacity: 0 });
  V.gettoneFondo = s_("rect", { x: -20, y: -10, width: 40, height: 20, rx: 10, fill: C("azione", "testo"), stroke: C("carta"), "stroke-width": 2 });
  V.gettoneTesto = tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.gettone, "font-weight": 800, fill: C("carta") }, " ");
  V.gettoneSegni = s_("g", {});
  V.gettone.append(V.gettoneFondo, V.gettoneTesto, V.gettoneSegni);
  R.posiziona(V.gettone, PUNTO_PARTENZA);
  cam.append(V.gettone);
  V.volanti = s_("g", {});
  cam.append(V.volanti);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: "banco lz-catena_versioni" }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato (senza movimento)
  const lampadaFill = (l) => C(ruoloLampada[l], l === "avviso" ? "tinta" : "testo");
  function segnoLampada(cl, l) {
    const { x, y } = cl;
    if (l === "ok") return `M${x - 4},${y} L${x - 1},${y + 3.5} L${x + 4.5},${y - 3.5}`;
    if (l === "avviso") return `M${x},${y - 4.5} L${x},${y + 1} M${x},${y + 3.6} L${x},${y + 4}`;
    return `M${x - 3.5},${y - 3.5} L${x + 3.5},${y + 3.5} M${x + 3.5},${y - 3.5} L${x - 3.5},${y + 3.5}`;
  }
  function testoVariante(p) {
    const v = variante(sc, s, p.id);
    return p.fisso ? riempi(T.pezzo_fisso, { tappa: p.tappa_origine, variante: v.etichetta }) : v.etichetta;
  }
  function scriviVariante(p) {
    const v = V.pezzi[p.id];
    v.varG.replaceChildren(tx({ x: v.r.x + 12, y: v.cy + 14, "font-size": PX.testo, fill: C("tenue") }, testoVariante(p)));
  }
  function disegnaLampada(p, coperta) {
    const v = V.pezzi[p.id];
    const cl = centroLampada(v.i, N);
    if (coperta) {
      v.lampadaC.style.setProperty("fill", C("neutro", "chiaro"));
      v.lampadaC.style.setProperty("stroke", C("neutro"));
      v.segnoL.setAttribute("d", "");
      v.mostrata = null;
      return;
    }
    const l = lampada(sc, s, p.id);
    v.lampadaC.style.setProperty("fill", lampadaFill(l));
    v.lampadaC.style.setProperty("stroke", lampadaFill(l));
    v.segnoL.setAttribute("d", segnoLampada(cl, l));
    v.mostrata = l;
  }
  function disegnaPezzo(p, coperta = false) {
    const v = V.pezzi[p.id];
    v.box.style.setProperty("stroke", p.fisso ? C("neutro") : C("agente"));
    v.box.style.setProperty("fill", p.fisso ? C("neutro", "chiaro") : C("carta"));
    scriviVariante(p);
    disegnaLampada(p, coperta);
  }
  function statoVoce(v) {
    if (!s.spunte[v.id]) return "vuota";
    return lampada(sc, s, v.pezzo) === "ok" ? "vera" : "falsa";
  }
  function disegnaVoce(v, forza = null) {
    const w = V.voci[v.id];
    let st = forza || statoVoce(v);
    if (st === "coperta") st = s.spunte[v.id] ? "dichiarata" : "vuota";
    const fondo = st === "vuota" ? C("carta") : st === "vera" ? C("ok", "testo") : st === "dichiarata" ? C("agente", "testo") : C("errore", "testo");
    w.casella.style.setProperty("fill", fondo);
    w.casella.style.setProperty("stroke", st === "vuota" ? C("tenue") : fondo);
    w.spuntaP.style.setProperty("opacity", st === "vuota" ? "0" : "1");
    w.testo.style.setProperty("fill", st === "falsa" ? C("errore", "testo") : C("inchiostro"));
    w.mostrata = st;
  }
  function disegnaPip(coperte = false) {
    sc.tappe.forEach((t, j) => {
      const corrente = j === sc.tappa - 1;
      const fatta = j < sc.tappa - 1 || (corrente && consegnata);
      V.pip[j].forEach((q, k) => {
        let pieno = fatta;
        if (corrente && !consegnata) pieno = !coperte && lampada(sc, s, pezziTappa(sc)[k].id) === "ok";
        q.style.setProperty("fill", pieno ? C("ok", "testo") : C("carta"));
        q.style.setProperty("stroke", pieno ? C("ok", "testo") : j > sc.tappa - 1 ? C("linea") : C("neutro"));
        q.style.setProperty("stroke-dasharray", j > sc.tappa - 1 ? "3 2" : "none");
      });
    });
  }
  function disegnaStazioni() {
    sc.tappe.forEach((t, j) => {
      const st = V.stazioni[j];
      const corrente = j === sc.tappa - 1;
      const fatta = j < sc.tappa - 1 || (corrente && consegnata);
      const aperta = j === sc.tappa && consegnata;
      st.cerchio.style.setProperty("fill", fatta ? C("ok", "testo") : corrente ? C("agente", "chiaro") : C("carta"));
      st.cerchio.style.setProperty("stroke", fatta ? C("ok", "testo") : corrente || aperta ? C("agente") : C("neutro"));
      st.nome.style.setProperty("fill", corrente ? C("agente", "testo") : fatta ? C("ok", "testo") : aperta ? C("agente", "testo") : C("tenue"));
    });
    V.tratti.forEach((t, j) => t.style.setProperty("stroke", j < sc.tappa - 1 || (j === sc.tappa - 1 && consegnata) ? C("ok", "testo") : C("linea")));
  }
  function scriviContatori(fase = "provato", verdiAccesi = 0) {
    const c = conteggi(sc, s);
    const t = testiContatori(sc, s, fase, verdiAccesi);
    V.cont1N.textContent = t.verdi;
    V.cont2N.textContent = t.voci;
    const tenue = fase !== "provato";
    V.cont1N.style.setProperty("fill", tenue ? C("tenue") : C("agente", "testo"));
    V.cont2N.style.setProperty("fill", tenue ? C("tenue") : c.false.length ? C("errore", "testo") : C("agente", "testo"));
  }
  /** Pezzi della tappa che il correttore ha già provato (lampada accesa nella scena). */
  const provati = () => new Set(pezziTappa(sc).filter((p) => V.pezzi[p.id].mostrata !== null).map((p) => p.id));
  function scriviEsito(testo, ruolo) {
    V.esitoTesto.replaceChildren();
    const ru = ruolo || "inchiostro";
    V.esitoBox.style.setProperty("stroke", ru === "inchiostro" ? C("inchiostro", "chiaro") : C(ru));
    V.esitoBox.style.setProperty("fill", ru === "inchiostro" ? C("carta") : C(ru, "chiaro"));
    if (!testo) return Promise.resolve(true);
    const righe = kit.aCapoPx(testo, PX.testo, L.esito.max);
    if (righe.length > RIGHE_ESITO) throw new Error(`${COMPONENTE}: verdetto troppo lungo per il riquadro («${testo}»)`);
    const t = tx({ x: RIQUADRO_ESITO.x + 8, y: RIQUADRO_ESITO.y + 20, "font-size": PX.testo, "font-weight": 500, fill: ru === "inchiostro" ? C("tenue") : C(ru, "testo") }, righe);
    V.esitoTesto.append(t);
    return R.anima(t, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviSorgente(testo) {
    const righe = kit.aCapoPx(testo, PX.testo, L.sorgente.max, { grassetto: true });
    if (righe.length > 1) throw new Error(`${COMPONENTE}: testo della richiesta troppo lungo («${testo}»)`);
    V.sorgenteTesto.textContent = righe[0];
  }
  function scriviDestinazione(titolo, riga, ruolo) {
    V.destTitolo.textContent = titolo;
    V.destRiga.textContent = riga;
    const ru = ruolo || null;
    V.destBox.style.setProperty("fill", ru ? C(ru, "chiaro") : C("carta"));
    V.destBox.style.setProperty("stroke", ru ? C(ru) : C("inchiostro", "chiaro"));
    V.destRiga.style.setProperty("fill", ru ? C(ru, "testo") : C("tenue"));
  }
  function scriviGettone(testo) {
    const w = larghezzaGettone(testo, kit);
    V.gettoneFondo.setAttribute("x", String(-w / 2));
    V.gettoneFondo.setAttribute("width", String(w));
    V.gettoneTesto.textContent = testo;
  }
  function disegnaSegniGettone(ids) {
    V.gettoneSegni.replaceChildren(...ids.map((id, k) => s_("circle", { "data-segno": id, cx: (k - (ids.length - 1) / 2) * 13, cy: -18, r: 5, fill: C(segno(sc, id).ruolo), stroke: C("carta"), "stroke-width": 1.5 })));
  }
  function disegnaFermo(opz = {}) {
    if (primoPiano) { primoPiano.g.remove(); primoPiano = null; }
    cam.style.removeProperty("opacity");
    V.collegamenti.replaceChildren();
    V.volanti.replaceChildren();
    V.gettone.setAttribute("opacity", "0");
    R.posiziona(V.gettone, PUNTO_PARTENZA);
    const coperte = !!opz.coperte;
    for (const p of sc.pezzi) { disegnaPezzo(p, coperte && !p.fisso); V.pezzi[p.id].g.style.removeProperty("opacity"); }
    for (const v of sc.voci) disegnaVoce(v, coperte ? "coperta" : null);
    disegnaPip(coperte);
    disegnaStazioni();
    scriviContatori(coperte ? (s.vista === "decidi" ? "coperte" : "prima") : "provato");
    const r = richiesta(sc, s.richiesta);
    scriviSorgente(opz.sorgente || r.testo);
    scriviGettone(r.gettone);
    scriviDestinazione(E.destinazione, E.destinazione_vuota, null);
    if (!opz.tieniEsito) scriviEsito(ultimo ? ultimo.breve : E.esito_vuoto, ultimo ? ruoloLampada[ultimo.classe] : null);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ finestra 4: risultati
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda.scena). Senza la voce si ferma. */
  function schedaLegenda() {
    const righe = sc.legenda && sc.legenda.scena;
    if (!Array.isArray(righe) || !righe.length) throw new Error(`${COMPONENTE}: legenda della scena mancante nello scenario`);
    return h("div", { class: "cn-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "cn-voce-legenda" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      if (s.verificato) {
        const v = verificaDecidi(sc, statoDecidi());
        const finito = mostrati >= v.totali;
        figli.push(h("div", { class: `esito-scheda ${finito ? (v.giuste === v.totali ? "ok" : "avviso") : "neutro"}`, "aria-live": "polite" },
          h("div", {}, finito ? v.sintesi : riempi(T.rivelate, { n: mostrati, totale: v.totali }))));
        figli.push(h("div", { class: "cn-lista cn-verdetti" }, ...v.righe.slice(0, mostrati).map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("p", {}, E.consegna_decidi));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      const cl = ultimo ? (ultimo.classe === "ok" ? "ok" : ultimo.classe === "avviso" ? "avviso" : "male") : "neutro";
      figli.push(h("div", { class: `esito-scheda ${cl}`, "aria-live": "polite" }, h("div", {}, ultimo ? ultimo.testo : E.esito_vuoto)));
      figli.push(h("h4", {}, E.correttore_titolo), h("div", { class: "cn-lista" },
        ...righeCorrettore(sc, s, provati()).map((r) => h("div", { class: r.classe }, h("code", {}, r.pezzo), ` · ${r.stato} · `, r.motivo, " ", h("code", {}, `(${r.controllo})`)))));
      figli.push(h("h4", {}, E.diario_titolo), h("div", { class: "cn-lista" },
        ...(diario.length ? diario.map((d) => h("div", { class: d.classe }, d.testo)) : [h("div", { class: "vuoto" }, E.diario_vuoto)])));
    }
    figli.push(h("div", { class: "cn-esercizio" }, h("b", {}, E.esercizio_titolo), h("div", {}, E.esercizio_testo), h("code", {}, E.esercizio_comando)));
    figli.push(schedaLegenda());
    figli.push(h("div", { class: "cn-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const banco = s.vista === "banco";
    zonaBanco.classList.toggle("nascosto", !banco);
    zonaDecidi.classList.toggle("nascosto", banco);
    let visibili = 0;
    for (const p of pezziTappa(sc)) {
      const on = s.comandi.includes(p.id);
      selPezzi[p.id].nodo.classList.toggle("nascosto", !on);
      selPezzi[p.id].sel.value = s.varianti[p.id];
      if (on) visibili += 1;
    }
    zonaPezzi.previousElementSibling.classList.toggle("nascosto", !visibili);
    notaFermi.classList.toggle("nascosto", visibili === pezziTappa(sc).length);
    zonaSpunte.classList.toggle("nascosto", !s.comandi.includes("spunte"));
    for (const v of sc.voci) inSpunte[v.id].checked = !!s.spunte[v.id];
    zonaRichiesta.classList.toggle("nascosto", !s.comandi.includes("richiesta"));
    segRichiesta.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.richiesta)));
    btnCorsa.classList.toggle("nascosto", !s.comandi.includes("corsa"));
    btnConsegna.classList.toggle("nascosto", !s.comandi.includes("consegna"));
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || mostrati === 0 ? E.controlla : mostrati >= sc.decidi.casi.length ? E.rivelate_tutte : E.prossima;
  }

  // ------------------------------------------------ movimento
  const tuttiPezzi = () => sc.pezzi.map((p) => V.pezzi[p.id].g);
  async function colleghi(da, a, ruolo) {
    V.collegamenti.replaceChildren();
    const tr = kit.tracciato(collegamento(da, a));
    const path = s_("path", { d: tr.d, fill: "none", stroke: C(ruolo), "stroke-width": 2.5, "stroke-linecap": "round" });
    V.collegamenti.append(path);
    return R.traccia(path, tr.lunghezza, { durata: D.media });
  }
  const versoEsito = () => ({ x: RIQUADRO_ESITO.x - 2, y: RIQUADRO_ESITO.y + 18 });
  const latoPezzo = (id) => { const v = V.pezzi[id]; return { x: v.r.x + v.r.w, y: v.cy }; };
  /** Il pezzo cambia variante: l'etichetta si trasforma, la lampada del correttore si riaccende, il quadratino vola sulla linea se il pezzo è verde. */
  async function animaCambio(p, primaL) {
    const v = V.pezzi[p.id];
    if (!(await R.anima(v.varG, [{ opacity: 1 }, { opacity: 0, translate: "10px 0px" }], { durata: D.breve, curva: kit.CURVE.esce }))) return false;
    scriviVariante(p);
    disegnaLampada(p, true);
    if (!(await R.anima(v.varG, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    // la lampada del correttore «gira» e si accende col nuovo verdetto
    if (!(await R.pulsa(v.lampadaC, { scala: 1.4, durata: D.media }))) return false;
    disegnaLampada(p, false);
    const l = lampada(sc, s, p.id);
    const ru = ruoloLampada[l];
    R.anima(v.box, [{ stroke: C(ru) }, { stroke: C("agente") }], { durata: D.lunga, mantieni: false });
    const ok1 = await Promise.all([colleghi(latoPezzo(p.id), versoEsito(), ru), scriviEsito(riempi(T.verdetto_pezzo, { pezzo: p.nome, lampada: E[`lampada_${l}`], motivo: variante(sc, s, p.id).motivo }), ru)]);
    if (!ok1.every(Boolean)) return false;
    if (l !== "ok") await R.scuoti(v.g, { ampiezza: 4 });
    if (l === "ok" && primaL !== "ok") return volaPip(p);
    disegnaPip();
    return true;
  }
  /** Un pezzo verde diventa parte dell'agente: un quadratino vola dal pezzo alla sua stazione sulla linea. */
  async function volaPip(p) {
    const k = pezziTappa(sc).findIndex((x) => x.id === p.id);
    const q = riquadroPip(sc.tappa - 1, k);
    const cl = centroLampada(V.pezzi[p.id].i, N);
    const arrivo = { x: q.x + q.w / 2, y: q.y + q.h / 2 };
    const vol = s_("rect", { x: -5, y: -5, width: 10, height: 10, rx: 2, fill: C("ok", "testo") });
    R.posiziona(vol, cl);
    V.volanti.append(vol);
    const tr = kit.tracciato([{ cubica: [cl, { x: cl.x + 40, y: cl.y - 60 }, { x: arrivo.x + 30, y: arrivo.y + 60 }, arrivo] }]);
    const ok = await R.viaggia(vol, tr, { durata: D.viaggio });
    vol.remove();
    disegnaPip();
    if (ok) await R.pulsa(V.pip[sc.tappa - 1][k], { scala: 1.5 });
    return ok;
  }
  async function animaContatori(prima) {
    const c = conteggi(sc, s);
    const fmt1 = (x) => riempi(T.contatore, { n: x, totale: c.totale });
    const fmt2 = (x) => riempi(T.contatore, { n: x, totale: c.voci });
    const ok = await Promise.all([
      R.contatore(V.cont1N, prima.verdi, c.verdi, { formatta: fmt1, durata: D.lunga }),
      R.contatore(V.cont2N, prima.dimostrate, c.dimostrate, { formatta: fmt2, durata: D.lunga }),
    ]);
    scriviContatori();
    if (prima.verdi !== c.verdi) R.pulsa(V.cont1N, { scala: 1.15 });
    if (prima.dimostrate !== c.dimostrate || prima.dichiarate !== c.dichiarate) R.pulsa(V.cont2N, { scala: 1.15 });
    return ok.every(Boolean);
  }
  async function animaVoce(v) {
    const w = V.voci[v.id];
    const prima = w.mostrata;
    disegnaVoce(v);
    if (w.mostrata === prima) return true;
    await R.pulsa(w.casella, { scala: 1.3 });
    if (w.mostrata === "falsa") {
      const ok = await Promise.all([colleghi({ x: w.r.x - 2, y: w.r.y + 11 }, latoPezzo(v.pezzo), "errore"), R.scuoti(w.g, { ampiezza: 5 })]);
      await scriviEsito(riempi(T.voce_falsa, { voce: v.testo, controllo: v.controllo }), "errore");
      return ok.every(Boolean);
    }
    return true;
  }
  /** Le voci spuntate ma false si accendono di rosso (e tremano) appena il pezzo che le dovrebbe dimostrare non è verde. */
  async function animaVoci() {
    let ok = true;
    for (const v of sc.voci) if (!(await animaVoce(v))) ok = false;
    return ok;
  }

  /** Apertura del passo: i pezzi della tappa entrano uno per uno, le luci del correttore si accendono. */
  async function montaPezzi() {
    const tp = sc.pezzi;
    let verdiAccesi = 0;
    for (const p of tp) V.pezzi[p.id].g.style.setProperty("opacity", "0");
    for (const p of tp) {
      const v = V.pezzi[p.id];
      disegnaPezzo(p, true);
      if (!(await R.anima(v.g, [{ opacity: 0, translate: "60px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
      v.g.style.removeProperty("opacity");
      if (!p.fisso) {
        if (!(await R.pulsa(v.lampadaC, { scala: 1.4, durata: D.breve * 2 }))) return false;
        disegnaLampada(p, false);
        disegnaDestra();
        if (lampada(sc, s, p.id) === "ok") {
          verdiAccesi += 1;
          V.cont1N.style.setProperty("fill", C("agente", "testo"));
          const c = conteggi(sc, s);
          R.contatore(V.cont1N, verdiAccesi - 1, verdiAccesi, { formatta: (x) => riempi(T.contatore, { n: x, totale: c.totale }), durata: D.media });
          if (!(await volaPip(p))) return false;
        }
      } else disegnaLampada(p, false);
    }
    disegnaPip();
    return true;
  }

  /** La corsa animata di una richiesta lungo la linea dei pezzi: ogni pezzo agisce, la richiesta si ferma o arriva. */
  async function viaggio(esito, opz = {}) {
    const r = richiesta(sc, esito.richiesta);
    V.collegamenti.replaceChildren();
    scriviGettone(r.gettone);
    disegnaSegniGettone(r.segni || []);
    V.gettoneFondo.style.setProperty("fill", C("azione", "testo"));
    R.posiziona(V.gettone, PUNTO_PARTENZA);
    V.gettone.setAttribute("opacity", "1");
    scriviDestinazione(E.destinazione, E.destinazione_vuota, null);
    if (!(await R.pulsa(V.gettone, { scala: 1.25 }))) return false;
    const flusso = R.nastro(binario, { tratteggio: [10, 7] });
    let y = PUNTO_PARTENZA.y;
    try {
      for (const passo of esito.passi) {
        const v = V.pezzi[passo.pezzo];
        const p = pezzo(sc, passo.pezzo);
        R.evidenzia([v.g], tuttiPezzi());
        if (passo.fa === "ferma") {
          // rifiuto (carta §6.5): la richiesta arriva, rimbalza, cambia colore, accanto compare il perché
          const tr = kit.tracciato(trattoBinario(y, v.cy));
          const ok = await R.rimbalza(V.gettone, tr, { fino: 1, ritorno: 0.55, suUrto: () => { V.gettoneFondo.style.setProperty("fill", C(ruoloLampada[esito.classe], "testo")); R.scuoti(v.g); } });
          if (!ok) return false;
          flusso.ferma();
          binario.style.setProperty("stroke", C(ruoloLampada[esito.classe]));
          v.box.style.setProperty("stroke", C(ruoloLampada[esito.classe]));
          if (!opz.senzaCamera) {
            if (!(await R.camera(cam, { x: 0, y: Math.max(0, v.r.y - 70), w: 420, h: 262 }, VB, { durata: D.lunga }))) return false;
            if (!(await R.attendi(D.pausa))) return false;
            if (!(await R.camera(cam, null, VB, { durata: D.lunga }))) return false;
          }
          const ok2 = await Promise.all([colleghi(latoPezzo(p.id), versoEsito(), ruoloLampada[esito.classe]), scriviEsito(esito.breve, ruoloLampada[esito.classe])]);
          return ok2.every(Boolean);
        }
        const tr = kit.tracciato(trattoBinario(y, v.cy));
        if (!(await R.viaggia(V.gettone, tr, { durata: Math.max(D.breve * 2, kit.durataViaggio(tr.lunghezza) * 0.8) }))) return false;
        y = v.cy;
        const traccia = s_("line", { x1: G.binario_x, y1: v.cy, x2: v.r.x, y2: v.cy, stroke: C("azione"), "stroke-width": 3 });
        V.volanti.append(traccia);
        if (passo.fa === "togli") {
          const pallino = V.gettoneSegni.querySelector(`[data-segno="${passo.segno}"]`);
          if (pallino) await R.anima(pallino, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(2.2)" }], { durata: D.lunga, curva: kit.CURVE.esce });
          disegnaSegniGettone(passo.segni_dopo);
          await scriviEsito(passo.testo, "ok");
        } else if (passo.fa === "segna") {
          disegnaSegniGettone(passo.segni_dopo);
          const nuovo = V.gettoneSegni.querySelector(`[data-segno="${passo.segno}"]`);
          if (nuovo) await R.anima(nuovo, [{ transform: "scale(0)" }, { transform: "scale(1)" }], { durata: D.media, curva: kit.CURVE.rimbalzo });
          await scriviEsito(passo.testo, segno(sc, passo.segno).pericolo ? "errore" : "avviso");
        } else {
          await R.pulsa(v.box, { scala: 1.02, durata: D.breve * 2 });
        }
      }
      // arrivo in fondo
      const tr = kit.tracciato(trattoBinario(y, PUNTO_ARRIVO.y));
      if (!(await R.viaggia(V.gettone, tr))) return false;
      flusso.ferma();
      const ru = ruoloLampada[esito.classe];
      V.gettoneFondo.style.setProperty("fill", C(ru, "testo"));
      let titolo = E.destinazione;
      if (sc.traccia) {
        // la prima richiesta dopo il rilascio: la traccia si srotola passo per passo, durata e costo contano
        let ms = 0, eur = 0;
        for (const pt of sc.traccia.passi) {
          V.destRiga.textContent = riempi(T.passo_traccia, { passo: pt.nome, ms: pt.ms });
          const da = ms;
          ms += pt.ms; eur += pt.eur;
          if (!(await R.contatore(V.destTitolo, da, ms, { durata: D.media, formatta: (x) => rigaMisure(sc, x, eur) }))) return false;
          if (!(await R.attendi(D.breve))) return false;
        }
        titolo = rigaMisure(sc, ms, eur);
      }
      scriviDestinazione(titolo, kit.aCapoPx(esito.breve, PX.testo, L.destinazione.max)[0], ru);
      const ok = await Promise.all([R.pulsa(V.destBox, { scala: 1.03 }), scriviEsito(esito.breve, ru)]);
      if (esito.classe !== "ok") await R.scuoti(V.destBox);
      return ok.every(Boolean);
    } finally {
      flusso.ferma();
    }
  }
  function finisciViaggio() {
    R.ripristina(tuttiPezzi());
    binario.style.removeProperty("stroke");
    for (const p of sc.pezzi) V.pezzi[p.id].box.style.setProperty("stroke", p.fisso ? C("neutro") : C("agente"));
  }

  async function partire(annota) {
    if (s.vista !== "banco") return false; // comando nascosto nella vista «Decidi tu»
    R.annulla();
    disegnaFermo({ tieniEsito: true });
    const e = corsa(sc, s, s.richiesta);
    ultimo = null;
    disegnaDestra();
    const ok = await viaggio(e);
    if (!ok) return false;
    finisciViaggio();
    ultimo = e;
    if (annota) diario = [{ classe: e.classe, testo: `${richiesta(sc, e.richiesta).testo} → ${e.breve}` }, ...diario].slice(0, 4);
    disegnaDestra();
    return true;
  }

  /** La consegna: il correttore confronta voce per voce ciò che è dichiarato con ciò che è vero; se torna, la stazione si accende. */
  async function verificaVoci() {
    let dim = 0, dic = 0;
    V.cont2N.textContent = "0/0";
    for (const v of sc.voci) {
      const w = V.voci[v.id];
      R.evidenzia([w.g], sc.voci.map((x) => V.voci[x.id].g));
      if (!s.spunte[v.id]) { if (!(await R.attendi(D.breve))) return false; continue; }
      dic += 1;
      if (!(await colleghi({ x: w.r.x - 2, y: w.r.y + 11 }, latoPezzo(v.pezzo), "agente"))) return false;
      if (!(await R.pulsa(V.pezzi[v.pezzo].lampadaC, { scala: 1.5 }))) return false;
      const vera = lampada(sc, s, v.pezzo) === "ok";
      disegnaVoce(v);
      if (vera) { dim += 1; await R.pulsa(w.casella, { scala: 1.3 }); }
      else { await R.scuoti(w.g, { ampiezza: 5 }); await scriviEsito(riempi(T.voce_falsa, { voce: v.testo, controllo: v.controllo }), "errore"); }
      V.cont2N.textContent = `${dim}/${dic}`;
      if (!(await R.attendi(D.breve))) return false;
    }
    R.ripristina(sc.voci.map((x) => V.voci[x.id].g));
    V.collegamenti.replaceChildren();
    scriviContatori();
    return true;
  }
  async function accendiStazione() {
    consegnata = true;
    const j = sc.tappa - 1;
    // i pezzi della tappa volano tutti sulla loro stazione: l'agente ha un pezzo in più
    disegnaPip();
    disegnaStazioni();
    if (!(await R.pulsa(V.stazioni[j].cerchio, { scala: 1.6, durata: D.lunga }))) return false;
    if (j < V.tratti.length) {
      const t = V.tratti[j];
      const lung = G.metro.passo - 2 * G.metro.r;
      if (!(await R.traccia(t, lung, { durata: D.lunga }))) return false;
      if (!(await R.pulsa(V.stazioni[j + 1].cerchio, { scala: 1.4 }))) return false;
    }
    return true;
  }
  async function consegna() {
    if (s.vista !== "banco") return false;
    R.annulla();
    consegnata = false;
    disegnaFermo({ tieniEsito: true });
    await scriviEsito(E.consegna_in_corso, null);
    if (!(await verificaVoci())) return false;
    const vb = verbale(sc, s);
    ultimo = { classe: vb.ok ? "ok" : "errore", testo: vb.testo, breve: vb.testo };
    if (vb.ok) { if (!(await accendiStazione())) return false; }
    else { const rosso = pezziTappa(sc).find((p) => lampada(sc, s, p.id) !== "ok"); if (rosso) await colleghi(latoPezzo(rosso.id), versoEsito(), "errore"); }
    await scriviEsito(vb.testo, vb.ok ? "ok" : "errore");
    diario = [{ classe: vb.ok ? "ok" : "errore", testo: `${E.consegna_tappa} → ${vb.testo}` }, ...diario].slice(0, 4);
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ primo piano di un pezzo: il file e il controllo che lo provano
  function apriPezzo(p) {
    if (primoPiano) { const pp = primoPiano; primoPiano = null; pp.chiudi(); return; }
    const v = V.pezzi[p.id];
    const va = variante(sc, s, p.id);
    const a = PANNELLO_PRIMO_PIANO;
    const l = va.lampada;
    primoPiano = R.primoPiano(S.sopra, {
      da: { x: v.r.x, y: v.r.y, w: v.r.w, h: v.r.h }, a, ruolo: ruoloLampada[l], sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ class: "ka-mono", x: box.x + 20, y: box.y + 32, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C("inchiostro") }, p.nome));
        g.append(tx({ x: box.x + 20, y: box.y + 56, "font-size": PX.testo, "font-weight": 700, fill: C(ruoloLampada[l], "testo") }, kit.aCapoPx(riempi(T.verdetto_pezzo, { pezzo: va.etichetta, lampada: E[`lampada_${l}`], motivo: va.motivo }), PX.testo, box.w - 40, { grassetto: true }).slice(0, 2)));
        g.append(tx({ class: "ka-mono", x: box.x + 20, y: box.y + 96, "font-size": PX.testo, fill: C("tenue") }, riempi(T.controllo_del_pezzo, { controllo: va.controllo })));
        const righe = va.righe || [];
        const fondo = s_("rect", { x: box.x + 16, y: box.y + 108, width: box.w - 32, height: Math.max(24, righe.length * 20 + 12), rx: 8, fill: C("inchiostro") });
        g.append(fondo);
        righe.forEach((riga, k) => g.append(tx({ class: "ka-mono", x: box.x + 26, y: box.y + 128 + k * 20, "font-size": PX.testo, fill: C("carta") }, riga)));
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primoPiano.g, E.chiudi, () => apriPezzo(p));
  }

  // ------------------------------------------------ comandi -> stato -> animazione
  async function cambiaVariante(id, valore) {
    if (s.vista !== "banco") return;
    R.annulla();
    const primaC = conteggi(sc, s);
    const primaL = lampada(sc, s, id);
    s.verificato = false;
    consegnata = false;
    disegnaFermo({ tieniEsito: true }); // lo stato di prima: poi si trasforma
    s.varianti = { ...s.varianti, [id]: valore };
    if (!(await animaCambio(pezzo(sc, id), primaL))) return;
    if (!(await animaContatori(primaC))) return;
    await animaVoci();
    disegnaDestra();
  }
  async function spunta(id, valore) {
    if (s.vista !== "banco") return;
    R.annulla();
    const primaC = conteggi(sc, s);
    consegnata = false;
    disegnaFermo({ tieniEsito: true }); // lo stato di prima: poi si trasforma
    s.spunte = { ...s.spunte, [id]: valore };
    if (!(await animaVoce(voce(sc, id)))) return;
    if (valore && statoVoce(voce(sc, id)) === "vera") await scriviEsito(riempi(T.voce_vera, { voce: voce(sc, id).testo, controllo: voce(sc, id).controllo }), "ok");
    await animaContatori(primaC);
    disegnaDestra();
  }
  function scegliRichiesta(id) {
    if (s.vista !== "banco") return;
    s.richiesta = id;
    partire(true);
  }
  function scegli(id, valore) {
    if (s.vista !== "decidi") return;
    mostrati = 0;
    giroDecidi += 1;
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    disegnaDestra();
  }
  /** «Decidi tu»: la scena mostra la configurazione del caso (varianti visibili, lampade coperte), senza dire l'esito. */
  function mostraCaso(i) {
    if (s.vista !== "decidi") return;
    R.annulla();
    casoMostrato = i;
    const c = sc.decidi.casi[i];
    tornaBase();
    Object.assign(s, statoCaso(sc, s, c));
    disegnaFermo({ coperte: true, sorgente: riempi(T.caso_corrente, { n: i + 1, totale: sc.decidi.casi.length, richiesta: richiesta(sc, s.richiesta).gettone }), tieniEsito: true });
    scriviEsito(riempi(T.caso_mostrato, { n: i + 1 }), null);
    for (const [id, sk] of Object.entries(schede)) sk.classList.toggle("cn-corrente", id === c.id);
    tornaBase();
    aggiornaComandi();
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» fa vedere il primo caso nella scena (la richiesta che scende, il
   * pezzo difettoso che trema o la voce che mente) e ne scrive la spiegazione nella finestra 4; ogni pressione dopo
   * («Mostra la prossima») il caso successivo; dopo l'ultimo compare il conto delle giuste. Nessuna attesa a tempo fra
   * un caso e l'altro. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta, si ripete alla
   * pressione dopo (giroDecidi dice se questo comando e' ancora l'ultimo). Il riquadro del verdetto e' verde se la
   * risposta e' giusta, arancio se quasi, neutro se sbagliata o vuota (mai rosso: R16).
   */
  async function controlla() {
    if (s.vista !== "decidi" || !baseDecidi) return false; // comando nascosto nella vista del banco
    if (s.verificato && mostrati >= sc.decidi.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; mostrati = 0; }
    const i = mostrati;
    const mio = ++giroDecidi;
    tornaBase();
    const v = verificaDecidi(sc, statoDecidi());
    disegnaDestra();
    const gen = R.generazione;
    try {
      const c = sc.decidi.casi[i];
      Object.assign(s, statoCaso(sc, s, c));
      for (const [id, sk] of Object.entries(schede)) sk.classList.toggle("cn-corrente", id === c.id);
      disegnaFermo({ sorgente: riempi(T.caso_corrente, { n: i + 1, totale: sc.decidi.casi.length, richiesta: richiesta(sc, s.richiesta).gettone }), tieniEsito: true });
      let ok;
      if (sc.decidi.tipo === "voce") ok = await verificaVoci();
      else if (sc.decidi.tipo === "difetto") {
        const rotto = V.pezzi[v.righe[i].giusta];
        ok = await viaggio(corsa(sc, s, s.richiesta), { senzaCamera: true });
        if (ok) { R.evidenzia([rotto.g], tuttiPezzi()); ok = await R.scuoti(rotto.g, { ampiezza: 5 }); }
      } else ok = await viaggio(corsa(sc, s, s.richiesta), { senzaCamera: true });
      if (!ok || mio !== giroDecidi) return false;
      const breveV = riempi(T.ver_breve, { n: i + 1, giusta: opzioniDecidi(sc).find((o) => o.id === v.righe[i].giusta).nome });
      await scriviEsito(breveV, v.righe[i].esito === "giusto" ? "ok" : v.righe[i].esito === "quasi" ? "avviso" : null);
      finisciViaggio();
      if (mio !== giroDecidi) return false;
      mostrati = i + 1;
      aggiornaComandi();
      disegnaDestra();
      return true;
    } finally {
      if (gen === R.generazione) { tornaBase(); for (const sk of Object.values(schede)) sk.classList.remove("cn-corrente"); }
    }
  }

  function applica(stato) {
    const ammessi = Object.keys(statoIniziale());
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...statoIniziale(), ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    nuovo.varianti = { ...statoIniziale().varianti, ...(nuovo.varianti || {}) };
    for (const [k, v] of Object.entries(nuovo.varianti)) { const p = pezzo(sc, k); if (p.fisso) throw new Error(`stato_animazione: il pezzo fisso «${k}» non ha varianti`); if (!p.varianti.some((x) => x.id === v)) throw new Error(`stato_animazione: variante «${v}» sconosciuta per «${k}»`); }
    nuovo.spunte = { ...statoIniziale().spunte, ...(nuovo.spunte || {}) };
    for (const [k, v] of Object.entries(nuovo.spunte)) { voce(sc, k); if (typeof v !== "boolean") throw new Error(`stato_animazione: spunta «${k}» non booleana`); }
    richiesta(sc, nuovo.richiesta);
    for (const c of nuovo.comandi) if (!COMANDI_AMMESSI.includes(c) && !pezziTappa(sc).some((p) => p.id === c)) throw new Error(`stato_animazione: comando sconosciuto «${c}»`);
    for (const [k, v] of Object.entries(nuovo.scelte || {})) { if (!sc.decidi.casi.some((c) => c.id === k)) throw new Error(`stato_animazione: caso sconosciuto «${k}»`); if (!opzioniDecidi(sc).some((o) => o.id === v)) throw new Error(`stato_animazione: risposta sconosciuta «${v}»`); }
    if (typeof nuovo.verificato !== "boolean") throw new Error("stato_animazione: verificato non booleano");
    R.annulla();
    Object.assign(s, nuovo);
    mostrati = s.verificato ? sc.decidi.casi.length : 0;
    giroDecidi += 1;
    diario = [];
    ultimo = null;
    consegnata = false;
    casoMostrato = null;
    baseDecidi = s.vista === "decidi" ? { varianti: { ...s.varianti }, spunte: { ...s.spunte }, richiesta: s.richiesta } : null;
    disegnaFermo({ coperte: s.vista === "banco" && s.avvio === "monta" });
    if (s.vista === "decidi") { mostraCaso(0); return; }
    if (s.avvio === "monta") (async () => {
      if (!(await montaPezzi())) return;
      const c = conteggi(sc, s);
      if (await animaContatori({ verdi: c.verdi, dimostrate: 0, dichiarate: c.dichiarate })) await animaVoci();
    })();
    else if (s.avvio === "corsa") partire(false);
    else if (s.avvio === "consegna") consegna();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { mostrati: () => mostrati, stato: s, corsa: () => corsa(sc, s, s.richiesta), conteggi: () => conteggi(sc, s), verbale: () => verbale(sc, s), verifica: () => verificaDecidi(sc, s), partire, consegna, controlla, regia: R, caso: () => casoMostrato },
  };
}
