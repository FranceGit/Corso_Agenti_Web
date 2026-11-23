// Lezione interattiva "Il viaggio di un lead: la pipeline e i suoi contratti" (P3.1), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Un nastro a serpentina porta la scheda di Giulia dal
// modulo del sito attraverso sei stazioni numerate, ognuna con il suo colore, fino al CRM e al report. La stazione che
// lavora si riempie del suo colore, si ingrandisce e scrive «sta lavorando»; le altre sbiadiscono. La scheda in basso
// si legge dall'alto in basso: una riga per stazione, nell'ordine del nastro, con intestazione nel colore della
// stazione; i campi che la stazione scrive volano nella sua riga in quel momento, le righe non ancora scritte restano
// vuote e tratteggiate. Un clic su una stazione apre in primo piano il suo contratto; una stazione spenta fa scattare
// «input mancante» alla stazione dopo; il flusso da tutorial toglie tre stazioni; la prova della catena segue
// l'errore all'indietro fino alla stazione dove nasce. Testi, colori e numeri dallo scenario della lezione.

const COMPONENTE = "pipeline_lead";
const PASSI = ["viaggio", "contratto", "spegni", "tutorial", "catena", "decidi"];
const PX = { titolo: 15, nome: 15, testo: 14, chip: 14 };
const ARRETRA = 0.058; // frazione del nastro: dove si ferma la scheda respinta, prima della stazione

const STILE = `
.lz-${COMPONENTE} .pl-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .pl-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .pl-due { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px; }
.lz-${COMPONENTE} .pl-due .btn { min-width: 0; padding-left: .45em; padding-right: .45em; font-size: .85rem; }
.lz-${COMPONENTE} .pl-scelta { display: grid; grid-template-columns: 7.5em 1fr; align-items: center; gap: 6px; margin: 2px 0; font-size: 14px; }
.lz-${COMPONENTE} .pl-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .pl-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .pl-righe div.giusto { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .pl-righe div.vuoto { background: var(--ka-neutro-chiaro); color: var(--ka-neutro-testo); }
.lz-${COMPONENTE} .pl-campi { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .pl-campi div { font-size: 14px; padding: 3px 8px; border-left: 5px solid var(--ka-linea); background: var(--ka-carta); border-radius: 0 6px 6px 0; }
.lz-${COMPONENTE} .pl-campi div.pl-testa { border: 0; background: none; padding: 6px 0 0; font-weight: 800; color: var(--pl-c); }
.lz-${COMPONENTE} .pl-campi div.rotto { background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .pl-campi b { font-weight: 700; }
.lz-${COMPONENTE} .pl-origine { color: var(--ka-tenue); font-size: 13px; }
.lz-${COMPONENTE} .pl-nota { font-size: 13px; color: var(--ka-tenue); margin: 2px 0 4px; }
.lz-${COMPONENTE} .pl-corpo { transform-box: fill-box; transform-origin: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function campoDi(sc, id) {
  const c = sc.campi.find((x) => x.id === id);
  if (!c) throw new Error(`campo sconosciuto: ${id}`);
  return c;
}
export function stazioneDi(sc, id) {
  const s = sc.stazioni.find((x) => x.id === id);
  if (!s) throw new Error(`stazione sconosciuta: ${id}`);
  return s;
}
export function stazioneCheProduce(sc, idCampo) {
  return sc.stazioni.find((st) => st.uscita.includes(idCampo)) || null;
}
export function origineDi(sc, id) {
  const o = sc.origini.find((x) => x.id === id);
  if (!o) throw new Error(`origine sconosciuta: ${id}`);
  return o;
}
/** Stazioni che usano un campo (per il primo piano del contratto). */
export function chiLoUsa(sc, idCampo) {
  return sc.stazioni.filter((st) => st.ingresso.includes(idCampo)).map((st) => st.id);
}

/**
 * Il viaggio del lead fino alla stazione `s.posizione` (0 = ancora nel modulo, n = tutte attraversate).
 * Per ogni stazione: stato (ok | spenta | mancante | assente | non_raggiunta), campi mancanti, campi prodotti, visto.
 */
export function percorri(sc, s) {
  const tutorial = s.flusso === "tutorial";
  if (!tutorial && s.flusso !== "completo") throw new Error(`flusso sconosciuto: ${s.flusso}`);
  const rotta = !tutorial && s.mappatura === "sbagliata";
  const valoreDi = (c) => {
    if (tutorial && c.valore_tutorial) return { valore: c.valore_tutorial, rotto: false };
    if (rotta && c.valore_rotto) return { valore: c.valore_rotto, rotto: true };
    return { valore: c.valore, rotto: false };
  };
  const disponibili = new Map();
  for (const id of sc.ingresso) disponibili.set(id, { ...valoreDi(campoDi(sc, id)), stazione: null });
  let fermo = -1;
  const stazioni = sc.stazioni.map((st, i) => {
    const visto = i < s.posizione;
    const base = { id: st.id, mancanti: [], prodotti: [], visto };
    if (tutorial && sc.tutorial.assenti.includes(st.id)) return { ...base, stato: "assente" };
    if (!tutorial && !s.attive[st.id]) return { ...base, stato: "spenta" };
    if (fermo >= 0) return { ...base, stato: "non_raggiunta" };
    if (!tutorial) {
      const mancanti = st.ingresso.filter((c) => !disponibili.has(c));
      if (mancanti.length) { fermo = i; return { ...base, stato: "mancante", mancanti }; }
    }
    for (const c of st.uscita) disponibili.set(c, { ...valoreDi(campoDi(sc, c)), stazione: st.id });
    return { ...base, stato: "ok", prodotti: [...st.uscita] };
  });
  const tot = sc.stazioni.length;
  const arrivato = fermo >= 0 ? s.posizione > fermo : s.posizione >= tot;
  const visibili = new Set(sc.ingresso);
  stazioni.forEach((x) => { if (x.visto) x.prodotti.forEach((c) => visibili.add(c)); });
  const scheda = sc.campi.filter((c) => visibili.has(c.id) && disponibili.has(c.id)).map((c) => ({ id: c.id, ...disponibili.get(c.id) }));
  const mancanti = fermo >= 0 && stazioni[fermo].visto ? stazioni[fermo].mancanti : [];
  return { stazioni, disponibili, scheda, mancanti, fermo, arrivato, tot, tutorial, rotta };
}

/** Esito leggibile del viaggio: tipo (attesa | in_corso | ok | fermo | avviso | tutorial), classe, testo e righe di danno. */
export function esito(sc, s, p) {
  const T = sc.testi;
  const nome = (id) => stazioneDi(sc, id).nome;
  if (s.posizione === 0) return { tipo: "attesa", classe: "neutro", testo: riempi(T.attesa, { n: sc.ingresso.length }), righe: [] };
  if (p.tutorial && p.arrivato) return { tipo: "tutorial", classe: "male", testo: T.esito_tutorial, righe: sc.tutorial.assenti.map((id) => riempi(T.danno_assente, { danno: stazioneDi(sc, id).danno_tutorial })) };
  const spente = p.stazioni.filter((x) => x.stato === "spenta").map((x) => x.id);
  const righeSpente = spente.map((id) => riempi(T.danno_spenta, { stazione: nome(id), danno: stazioneDi(sc, id).danno }));
  if (p.fermo >= 0 && p.arrivato) {
    const campi = p.stazioni[p.fermo].mancanti.map((c) => campoDi(sc, c).nome).join(", ");
    return { tipo: "fermo", classe: "avviso", testo: riempi(T.esito_fermo, { stazione: nome(sc.stazioni[p.fermo].id), campi }), righe: righeSpente };
  }
  if (!p.arrivato) {
    const ultima = p.stazioni[s.posizione - 1];
    const st = stazioneDi(sc, ultima.id);
    const testo = ultima.stato === "ok" ? riempi(ultima.prodotti.length === 1 ? T.tappa_1 : T.tappa, { stazione: st.nome, n: ultima.prodotti.length, riga: s.posizione })
      : riempi(ultima.stato === "spenta" ? T.tappa_spenta : T.tappa_assente, { stazione: st.nome });
    return { tipo: "in_corso", classe: "neutro", testo, righe: [] };
  }
  if (spente.length) return { tipo: "avviso", classe: "avviso", testo: T.esito_arrivato_spente, righe: righeSpente };
  return { tipo: "ok", classe: p.rotta ? "neutro" : "ok", testo: p.rotta ? T.esito_ok_apparente : T.esito_ok, righe: [] };
}

/** «Prova tutta la catena»: controlla il risultato finale, non le singole stazioni. */
export function provaCatena(sc, s) {
  const T = sc.testi;
  const p = percorri(sc, { ...s, posizione: sc.stazioni.length });
  const nome = (st) => (st ? st.nome : T.origine_modulo);
  if (p.tutorial) {
    const righe = sc.tutorial.assenti.map((id) => stazioneDi(sc, id).danno_tutorial);
    return { esito: "ko", testo: riempi(T.catena_tutorial, { n: righe.length }), righe, rotti: [], radice: null };
  }
  if (p.fermo >= 0) return { esito: "interrotta", testo: T.catena_interrotta, righe: [], rotti: [], radice: null };
  const righe = [];
  const rotti = sc.campi.filter((c) => p.disponibili.has(c.id) && p.disponibili.get(c.id).rotto).map((c) => c.id);
  if (rotti.length) {
    const radice = campoDi(sc, rotti[0]);
    righe.push(riempi(T.catena_radice, { campo: radice.nome, valore: p.disponibili.get(radice.id).valore, stazione: nome(stazioneCheProduce(sc, radice.id)) }));
    const effetto = campoDi(sc, rotti.at(-1));
    if (effetto !== radice) righe.push(riempi(T.catena_effetto, { campo: effetto.nome, valore: p.disponibili.get(effetto.id).valore }));
  }
  for (const id of sc.campi_finali) if (!p.disponibili.has(id)) righe.push(riempi(T.catena_manca, { campo: campoDi(sc, id).nome }));
  if (!righe.length) return { esito: "ok", testo: T.catena_ok, righe: [], rotti: [], radice: null };
  return { esito: "ko", testo: rotti.length ? T.catena_ko_verde : riempi(T.catena_ko_mancano, { n: righe.length }), righe, rotti, radice: rotti.length ? stazioneCheProduce(sc, rotti[0]).id : null };
}

/** Riscontro del «Decidi tu»: per ogni campo, la stazione che lo consegna. */
export function verifica(sc, s) {
  const T = sc.testi;
  const righe = sc.decidi.map((q) => {
    const scelta = s.scelte[q.campo] || "";
    const giusta = stazioneCheProduce(sc, q.campo);
    if (!giusta || giusta.id !== q.stazione) throw new Error(`decidi: ${q.campo} non e' consegnato da ${q.stazione}`);
    const e = !scelta ? "vuoto" : scelta === q.stazione ? "giusto" : "sbagliato";
    const valori = { campo: campoDi(sc, q.campo).nome, stazione: giusta.nome, scelta: scelta ? stazioneDi(sc, scelta).nome : "" };
    return { campo: q.campo, scelta, esito: e, testo: riempi(T[`ver_${e}`], valori) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  return { righe, giuste, totali: n, sintesi: giuste === n ? T.ver_tutto : giuste === 1 ? riempi(T.ver_sintesi_1, { totali: n }) : riempi(T.ver_sintesi, { giuste, totali: n }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    modulo: { x: 8, y: 28, w: 88, h: 46 },
    report: { x: 8, y: 166, w: 88, h: 46 },
    stazione: { w: 156, h: 46, x: [104, 268, 432], y1: 28, y2: 166, y_nome: 23, y_stato: 40, scala_attiva: 1.06 },
    numero: { r: 10, dx: 13, dy: 0 },
    nastro: { y1: 92, y2: 146, x0: 52, x1: 548, spessore: 20 },
    carta: { w: 74, h: 26 },
    scheda: { x: 8, y: 218, w: 584, h: 176, testa: 27, riga: 21, chip_h: 18, gap: 6, pad_chip: 12, x_testa: 16, pad_testa: 14 },
    banda: { x: 8, y: 398, w: 584, h: 38 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }

/** Numero di stazioni: dalla lista dello scenario; deve stare nei posti della scena (due righe di FORMATI.stazione.x). */
export function numeroStazioni(sc) {
  const n = Array.isArray(sc.stazioni) ? sc.stazioni.length : 0;
  const posti = 2 * F.stazione.x.length;
  if (n < 1 || n > posti) throw new Error(`pipeline_lead: scenario.stazioni ha ${n} stazioni, la scena ne ospita da 1 a ${posti}`);
  return n;
}
/** Colore (ruolo della palette del kit) di una stazione o del modulo: dallo scenario, errore chiaro se manca. */
export function coloreDi(sc, idStazione, kit) {
  const v = idStazione === null ? sc.colore_ingresso : stazioneDi(sc, idStazione).colore;
  const chi = idStazione === null ? "scenario.colore_ingresso" : `scenario.stazioni[${idStazione}].colore`;
  if (typeof v !== "string" || !v) throw new Error(`pipeline_lead: manca il colore «${chi}» nello scenario`);
  if (kit && !(v in kit.PALETTE)) throw new Error(`pipeline_lead: il colore «${v}» di ${chi} non è un ruolo della palette del kit`);
  return v;
}
/** Riga della stazione i: 0 = alta (verso destra), 1 = bassa (verso sinistra). */
export const rigaStazione = (i) => (i < F.stazione.x.length ? 0 : 1);
/** Riquadro della stazione i: prima riga da sinistra a destra, seconda riga da destra a sinistra. */
export function riquadroStazione(i) {
  const riga = rigaStazione(i);
  const col = riga === 0 ? i : 2 * F.stazione.x.length - 1 - i;
  return { x: F.stazione.x[col], y: riga === 0 ? F.stazione.y1 : F.stazione.y2, w: F.stazione.w, h: F.stazione.h };
}
/** Centro del bollino col numero della stazione (angolo in alto a destra, a cavallo del bordo). */
export function centroNumero(i) {
  const r = riquadroStazione(i);
  return { x: r.x + r.w - F.numero.dx, y: r.y + F.numero.dy };
}
/** Il nastro a serpentina: riga alta verso destra, curva, riga bassa verso sinistra. */
export function segmentiNastro() {
  const n = F.nastro;
  const r = (n.y2 - n.y1) / 2;
  return [
    { linea: [{ x: n.x0, y: n.y1 }, { x: n.x1, y: n.y1 }] },
    { ellisse: { c: { x: n.x1, y: n.y1 + r }, rx: r, ry: r, da: -90, a: 90 } },
    { linea: [{ x: n.x1, y: n.y2 }, { x: n.x0, y: n.y2 }] },
  ];
}
function lunghezze() {
  const n = F.nastro;
  const L1 = n.x1 - n.x0, arco = (Math.PI * (n.y2 - n.y1)) / 2;
  return { L1, arco, tot: 2 * L1 + arco };
}
/** Frazione del nastro di una tappa: -1 = partenza (modulo), 0..n-1 = stazioni, n = arrivo (report); n = numeroStazioni. */
export function frazioneTappa(k, n_stazioni) {
  if (!Number.isInteger(n_stazioni) || n_stazioni < 1) throw new Error(`pipeline_lead: frazioneTappa senza numero di stazioni (${n_stazioni})`);
  const n = F.nastro;
  const { L1, arco, tot } = lunghezze();
  if (k < 0) return 0;
  if (k >= n_stazioni) return 1;
  const r = riquadroStazione(k);
  const cx = r.x + r.w / 2;
  return rigaStazione(k) === 0 ? (cx - n.x0) / tot : (L1 + arco + (n.x1 - cx)) / tot;
}
/**
 * Le righe della scheda, nell'ordine della pipeline: prima i campi del modulo, poi una riga per ogni stazione con i
 * campi che quella stazione scrive. Ogni riga ha un'intestazione (numero e nome della stazione) nel colore della
 * stazione. Dentro la riga i campi del «Decidi tu» vanno in fondo: così, quando sono nascosti, non lasciano buchi
 * che suggeriscano la risposta.
 */
export function righeScheda(sc, kit) {
  const S = F.scheda;
  const E = sc.etichette;
  const daDecidere = new Set(sc.decidi.map((q) => q.campo));
  const ordina = (ids) => [...ids.filter((x) => !daDecidere.has(x)), ...ids.filter((x) => daDecidere.has(x))];
  const righe = [{ id: "modulo", stazione: null, indice: -1, testa: E.ingresso, colore: coloreDi(sc, null, kit), campi: ordina(sc.ingresso) }];
  sc.stazioni.forEach((st, i) => righe.push({ id: st.id, stazione: st.id, indice: i, testa: riempi(E.riga_stazione, { n: i + 1, stazione: st.nome }), colore: coloreDi(sc, st.id, kit), campi: ordina(st.uscita) }));
  const wTesta = Math.max(...righe.map((r) => kit.larghezzaStimata(r.testa, PX.chip, { grassetto: true }))) + S.pad_testa;
  return righe.map((r, k) => ({ ...r, y: S.y + S.testa + k * S.riga, testa_box: { x: S.x_testa, y: S.y + S.testa + k * S.riga, w: wTesta, h: S.chip_h } }));
}
/** Posizioni fisse dei campi nella scheda: ogni campo nella riga della stazione che lo scrive (nessuno scorrimento). */
export function posizioniChip(sc, kit) {
  const S = F.scheda;
  const out = {};
  for (const r of righeScheda(sc, kit)) {
    let x = r.testa_box.x + r.testa_box.w + S.gap + 2;
    for (const id of r.campi) {
      const c = campoDi(sc, id);
      const w = kit.larghezzaStimata(c.breve, PX.chip, { grassetto: true }) + S.pad_chip;
      out[id] = { x, y: r.y, w, h: S.chip_h, riga: r.id };
      x += w + S.gap;
    }
  }
  return out;
}
/** Riga «Da decidere» (passo Decidi tu): al posto del titolo della scheda, i campi da assegnare in colore neutro. */
export function posizioniDecidi(sc, kit) {
  const S = F.scheda;
  const etichetta = { x: S.x_testa, y: S.y + 18, testo: sc.etichette.da_decidere };
  let x = S.x_testa + kit.larghezzaStimata(etichetta.testo, PX.titolo, { grassetto: true }) + S.gap + 4;
  const campi = {};
  for (const q of sc.decidi) {
    const w = kit.larghezzaStimata(campoDi(sc, q.campo).breve, PX.chip, { grassetto: true }) + S.pad_chip;
    campi[q.campo] = { x, y: S.y + 5, w, h: S.chip_h };
    x += w + S.gap;
  }
  return { etichetta, campi, fine: x - S.gap };
}
/** Cartello (danni, timbro della catena) fra le due righe del nastro. */
export function riquadroCartello(testo, kit) {
  const w = kit.larghezzaStimata(testo, PX.testo, { grassetto: true }) + 20;
  const yc = (F.nastro.y1 + F.nastro.y2) / 2;
  return { x: F.vb.w / 2 - w / 2, y: yc - 14, w, h: 28 };
}
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    stazione: { max: F.stazione.w - 12, px: PX.nome },
    stato: { max: F.stazione.w - 12, px: PX.testo },
    carta: { max: F.carta.w - 26, px: PX.testo },
    scheda_titolo: { max: F.scheda.w - 16, px: PX.titolo },
    contratto: { colonna: 250, px: PX.testo },
  };
}
const STATI_STAZIONE = ["stato_in_attesa", "stato_lavora", "stato_appena", "stato_ok", "stato_spenta", "stato_mancante", "stato_assente", "stato_non_raggiunta", "radice"];
export function geometriaEtichette(sc, kit) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: 10, y: 20, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  for (const [id, r, sotto] of [["modulo", F.modulo, E.ingresso_sotto], ["report", F.report, null]]) {
    out.push({ id, x: r.x + r.w / 2, y: r.y + (sotto ? F.stazione.y_nome : 29), anchor: "middle", testo: id === "modulo" ? E.ingresso : E.report, px: PX.nome, grassetto: true, riquadro: box(r) });
    if (sotto) out.push({ id: `${id}_sotto`, x: r.x + r.w / 2, y: r.y + F.stazione.y_stato, anchor: "middle", testo: sotto, px: PX.testo, riquadro: box(r) });
  }
  sc.stazioni.forEach((st, i) => {
    const r = riquadroStazione(i);
    out.push({ id: `st_${st.id}`, x: r.x + r.w / 2, y: r.y + F.stazione.y_nome, anchor: "middle", testo: st.nome, px: PX.nome, grassetto: true, riquadro: box(r) });
    for (const k of STATI_STAZIONE)
      out.push({ id: `stato_${st.id}_${k}`, x: r.x + r.w / 2, y: r.y + F.stazione.y_stato, anchor: "middle", testo: E[k], px: PX.testo, riquadro: box(r), alternativa: `stato_${st.id}` });
    const c = centroNumero(i);
    out.push({ id: `num_${st.id}`, x: c.x, y: c.y + 5, anchor: "middle", testo: String(i + 1), px: PX.testo, grassetto: true });
  });
  out.push({ id: "scheda", x: F.scheda.x + 10, y: F.scheda.y + 18, anchor: "start", testo: riempi(E.scheda_titolo, { n: sc.campi.length }), px: PX.titolo, grassetto: true, riquadro: box(F.scheda), alternativa: "testa_scheda" });
  const d = posizioniDecidi(sc, kit);
  out.push({ id: "da_decidere", x: d.etichetta.x, y: d.etichetta.y, anchor: "start", testo: d.etichetta.testo, px: PX.titolo, grassetto: true, riquadro: box(F.scheda), alternativa: "testa_scheda" });
  for (const r of righeScheda(sc, kit)) out.push({ id: `testa_${r.id}`, x: r.testa_box.x + r.testa_box.w / 2, y: r.y + 13.5, anchor: "middle", testo: r.testa, px: PX.chip, grassetto: true, riquadro: box(r.testa_box) });
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}

/**
 * Aspetto di ogni stazione: stato del viaggio + quale stazione è «in primo piano» (quella che sta lavorando o che ha
 * appena scritto i suoi campi). La stazione in primo piano è piena del suo colore e più grande; le altre sbiadiscono.
 * modo: attesa | lavora | appena | ok | spenta | mancante | assente | non_raggiunta.
 */
export function aspettoStazioni(p, fuoco, modoFuoco) {
  return p.stazioni.map((x, i) => {
    const stato = x.visto || x.stato === "assente" || x.stato === "spenta" ? x.stato : null;
    let modo = stato || "attesa";
    if (i === fuoco) modo = stato === "mancante" ? "mancante" : modoFuoco;
    return { id: x.id, modo, fuoco: i === fuoco, sbiadita: fuoco >= 0 ? i !== fuoco : modo === "assente" };
  });
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const P = sc.parametri;
  const N = numeroStazioni(sc);
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const colSt = Object.fromEntries(sc.stazioni.map((st) => [st.id, coloreDi(sc, st.id, kit)]));
  const colIngresso = coloreDi(sc, null, kit);
  const coloreCampo = (id) => { const st = stazioneCheProduce(sc, id); return st ? colSt[st.id] : colIngresso; };
  const SBIADITO = String(kit.SCENA.sbiadito);

  const s = { passo: "viaggio", posizione: 0, attive: Object.fromEntries(sc.stazioni.map((x) => [x.id, true])), flusso: "completo", mappatura: "giusta", aperta: "", scelte: {}, verificato: false };
  let primo = null;
  let ultimoCatena = null;
  let flusso = null;

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segFlusso = h("div", { class: "segmentato", role: "group", "aria-label": E.flusso }, ...["completo", "tutorial"].map((v) => h("button", { "data-v": v, onclick: () => cambia({ flusso: v }) }, E[v])));
  const interr = Object.fromEntries(sc.stazioni.map((st) => [st.id, interruttore(st.nome, (v) => cambia({ attive: { ...s.attive, [st.id]: v } }))]));
  const inMappatura = interruttore(E.mappatura, (v) => cambia({ mappatura: v ? "giusta" : "sbagliata" }));
  const gruppi = {
    viaggio: h("div", { class: "pl-gruppo" }, btn(E.avanti, () => avanti(), true), h("div", { class: "pl-due" }, btn(E.riproduci, () => riproduci()), btn(E.ricomincia, () => daCapo()))),
    contratto: h("div", { class: "pl-gruppo" }, h("h4", {}, E.apri_contratto), h("div", { class: "pl-due" }, ...sc.stazioni.map((st) => btn(st.nome, () => apriContratto(st.id))))),
    spegni: h("div", { class: "pl-gruppo" }, btn(E.riproduci, () => riproduci(), true), h("h4", {}, E.titolo_stazioni), ...Object.values(interr).map((x) => x.nodo)),
    tutorial: h("div", { class: "pl-gruppo" }, h("h4", {}, E.flusso), segFlusso, btn(E.riproduci, () => riproduci(), true)),
    catena: h("div", { class: "pl-gruppo" }, inMappatura.nodo, btn(E.prova_catena, () => catena(), true)),
    decidi: h("div", { class: "pl-gruppo" }, h("h4", {}, E.titolo_decidi)),
  };
  const tendine = {};
  sc.decidi.forEach((q) => {
    const sel = h("select", { class: "scelta", "aria-label": campoDi(sc, q.campo).nome, onchange: (e) => scegli(q.campo, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.stazioni.map((st) => h("option", { value: st.id }, st.nome)));
    tendine[q.campo] = sel;
    gruppi.decidi.append(h("label", { class: "pl-scelta" }, h("span", {}, campoDi(sc, q.campo).breve), sel));
  });
  gruppi.decidi.append(btn(E.controlla, () => controlla(), true));
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const geo = geometriaEtichette(sc, kit);
  const et = (id, extra = {}) => geo.filter((e) => e.id === id).map((e) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo));
  const V = {};
  V.titolo = s_("g", {}, ...et("titolo", { fill: C("tenue") }));
  // nastro
  const trNastro = kit.tracciato(segmentiNastro());
  V.nastroFondo = s_("path", { d: trNastro.d, fill: "none", stroke: C("neutro", "chiaro"), "stroke-width": F.nastro.spessore, "stroke-linecap": "round" });
  V.nastroBordo = s_("path", { d: trNastro.d, fill: "none", stroke: C("linea"), "stroke-width": F.nastro.spessore + 3, "stroke-linecap": "round" });
  V.nastroRiga = s_("path", { d: trNastro.d, fill: "none", stroke: C("carta"), "stroke-width": 3 });
  V.traccia = s_("path", { d: trNastro.d, fill: "none", stroke: C("errore"), "stroke-width": 6, "stroke-linecap": "round", opacity: 0 });
  V.gNastro = s_("g", {}, V.nastroBordo, V.nastroFondo, V.nastroRiga, V.traccia);
  // modulo e report
  const blocco = (r, id, ruolo) => s_("g", {}, s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }), ...et(id, { fill: C(ruolo, "testo") }), ...et(`${id}_sotto`, { fill: C(ruolo, "testo") }));
  V.modulo = blocco(F.modulo, "modulo", colIngresso);
  V.report = blocco(F.report, "report", "agente");
  V.timbro = s_("g", { opacity: 0 });
  // stazioni: corpo (scalabile) con fondo, nome, stato; bollino col numero nel colore della stazione
  V.st = sc.stazioni.map((st, i) => {
    const r = riquadroStazione(i);
    const col = colSt[st.id];
    const fondo = s_("rect", { class: "ka-bordo-fuoco", x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C(col), "stroke-width": 2 });
    const nome = et(`st_${st.id}`, { fill: C(col, "testo") })[0];
    const stato = tx({ x: r.x + r.w / 2, y: r.y + F.stazione.y_stato, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, E.stato_in_attesa);
    const c = centroNumero(i);
    const numero = s_("g", {}, s_("circle", { cx: c.x, cy: c.y, r: F.numero.r, fill: C(col, "testo"), stroke: C("carta"), "stroke-width": 2 }), ...et(`num_${st.id}`, { fill: C("carta") }));
    const corpo = s_("g", { class: "pl-corpo" }, fondo, nome, stato, numero);
    const g = s_("g", {}, corpo);
    R.cliccabile(g, riempi(E.apri_stazione, { stazione: st.nome }), () => apriContratto(st.id));
    return { id: st.id, g, corpo, fondo, nome, stato, r, col };
  });
  // scheda: righe nell'ordine della pipeline, intestazione nel colore della stazione, spazi fissi dei campi
  const righe = righeScheda(sc, kit);
  const pos = posizioniChip(sc, kit);
  const posD = posizioniDecidi(sc, kit);
  V.schedaTitolo = tx({ x: F.scheda.x + 10, y: F.scheda.y + 18, "font-size": PX.titolo, "font-weight": 800, fill: C("inchiostro") }, " ");
  V.decidiTesta = s_("g", { opacity: 0 }, ...et("da_decidere", { fill: C("inchiostro") }));
  V.righe = {};
  V.chips = {};
  V.chipsD = {};
  const gRighe = s_("g", {});
  const gChips = s_("g", {});
  const SK = F.scheda;
  for (const r of righe) {
    const b = r.testa_box;
    const banda = s_("rect", { x: SK.x + 4, y: r.y - 1.5, width: SK.w - 8, height: SK.chip_h + 3, rx: 6, fill: C(r.colore, "chiaro"), opacity: 0 });
    const pill = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 9, fill: C("carta"), stroke: C(r.colore), "stroke-width": 1.5 });
    const testo = et(`testa_${r.id}`, { fill: C(r.colore, "testo") })[0];
    const testa = s_("g", {}, pill, testo);
    gRighe.append(banda, testa);
    V.righe[r.id] = { banda, testa, pill, testo, colore: r.colore };
  }
  const chip = (p, ruolo, testoCampo) => {
    const vuoto = s_("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: 6, fill: "none", stroke: C("linea"), "stroke-width": 1.2, "stroke-dasharray": "4 3" });
    const fondo = s_("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: 6, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 });
    const testo = tx({ x: p.x + p.w / 2, y: p.y + 13.5, "text-anchor": "middle", "font-size": PX.chip, "font-weight": 700, fill: C(ruolo, "testo") }, testoCampo);
    const pieno = s_("g", { opacity: 0 }, fondo, testo);
    return { vuoto, pieno, fondo, testo, ruolo, p };
  };
  for (const c of sc.campi) {
    const x = chip(pos[c.id], coloreCampo(c.id), c.breve);
    gChips.append(x.vuoto, x.pieno);
    V.chips[c.id] = x;
  }
  for (const q of sc.decidi) {
    const x = chip(posD.campi[q.campo], "neutro", campoDi(sc, q.campo).breve);
    x.vuoto.setAttribute("opacity", "0");
    V.decidiTesta.append(x.pieno);
    V.chipsD[q.campo] = x;
  }
  V.gScheda = s_("g", {}, s_("rect", { x: SK.x, y: SK.y, width: SK.w, height: SK.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }), V.schedaTitolo, V.decidiTesta, gRighe, gChips);
  // banda
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.gBanda = s_("g", {}, V.bandaFondo, V.bandaTesto);
  // la scheda che viaggia, con il contatore dei campi
  const cw = F.carta.w, ch = F.carta.h;
  V.cartaFondo = s_("rect", { x: -cw / 2, y: -ch / 2, width: cw, height: ch, rx: 8, fill: C("dato", "testo"), stroke: C("carta"), "stroke-width": 2 });
  V.cartaNome = tx({ x: -cw / 2 + 8, y: 5, "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, E.lead_nome);
  V.cartaConta = tx({ x: cw / 2 - 12, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, "0");
  V.carta = s_("g", {}, V.cartaFondo, V.cartaNome, s_("circle", { cx: cw / 2 - 12, cy: 0, r: 11, fill: C("carta") }), V.cartaConta);
  V.stop = s_("g", { opacity: 0 });
  V.segni = s_("g", {});
  V.volanti = s_("g", {});
  cam.append(V.titolo, V.gNastro, V.modulo, V.report, ...V.st.map((x) => x.g), V.gScheda, V.gBanda, V.segni, V.carta, V.stop, V.volanti, V.timbro);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno dello stato
  const puntoTappa = (k) => trNastro.punto(frazioneTappa(k, N));
  /** Aspetto di una stazione (vedi aspettoStazioni): colori, scritta di stato, grandezza, sbiadimento. */
  function disegnaStazione(i, a, animato) {
    const v = V.st[i];
    const col = v.col;
    const pieno = a.modo === "lavora" || a.modo === "appena";
    const ruolo = { mancante: "errore", spenta: "neutro", assente: "neutro", non_raggiunta: "neutro" }[a.modo];
    const fill = pieno ? C(col, "testo") : ruolo ? C(ruolo, "chiaro") : a.modo === "ok" ? C(col, "chiaro") : C("carta");
    const stroke = pieno ? C(col, "testo") : ruolo ? C(ruolo === "neutro" ? "neutro" : ruolo) : C(col);
    const testoNome = pieno ? C("carta") : ruolo === "neutro" ? C("tenue") : ruolo ? C("errore", "testo") : C(col, "testo");
    const testoStato = pieno ? C("carta") : ruolo === "errore" ? C("errore", "testo") : a.modo === "ok" ? C(col, "testo") : C("tenue");
    v.stato.textContent = E[{ attesa: "stato_in_attesa", lavora: "stato_lavora", appena: "stato_appena", ok: "stato_ok", spenta: "stato_spenta", mancante: "stato_mancante", assente: "stato_assente", non_raggiunta: "stato_non_raggiunta" }[a.modo]];
    v.nome.setAttribute("fill", testoNome);
    v.stato.setAttribute("fill", testoStato);
    v.fondo.style.setProperty("stroke-dasharray", a.modo === "spenta" || a.modo === "assente" ? "6 5" : "none");
    v.fondo.style.setProperty("stroke-width", pieno ? "3" : "2");
    v.corpo.style.setProperty("scale", pieno ? String(F.stazione.scala_attiva) : "1");
    v.g.style.setProperty("opacity", a.sbiadita ? SBIADITO : "1");
    if (animato) return R.trasforma(v.fondo, { fill, stroke }, { durata: D.media });
    v.fondo.style.setProperty("fill", fill);
    v.fondo.style.setProperty("stroke", stroke);
    return Promise.resolve(true);
  }
  function disegnaStazioni(p, fuoco, modoFuoco, animato) {
    return Promise.all(aspettoStazioni(p, fuoco, modoFuoco).map((a, i) => disegnaStazione(i, a, animato))).then((v) => v.every(Boolean));
  }
  /** Righe della scheda: intestazione piena quando la stazione ha scritto, tratteggiata se spenta/assente; fascia colorata sulla riga in primo piano. */
  function disegnaRighe(p, fuoco) {
    for (const r of righe) {
      const v = V.righe[r.id];
      const x = r.stazione ? p.stazioni[r.indice] : null;
      const scritta = !x || (x.visto && x.stato === "ok");
      const fuori = x && (x.stato === "spenta" || x.stato === "assente");
      v.pill.style.setProperty("fill", scritta ? C(r.colore, "testo") : fuori ? C("neutro", "chiaro") : C("carta"));
      v.pill.style.setProperty("stroke", fuori ? C("neutro") : scritta ? C(r.colore, "testo") : C(r.colore));
      v.pill.style.setProperty("stroke-dasharray", scritta ? "none" : "4 3");
      v.testo.setAttribute("fill", scritta ? C("carta") : fuori ? C("tenue") : C(r.colore, "testo"));
      v.testa.style.setProperty("opacity", scritta || fuoco === r.indice ? "1" : SBIADITO);
      v.banda.setAttribute("opacity", fuoco >= 0 && fuoco === r.indice ? "1" : "0");
    }
  }
  function accendiRiga(i, acceso) {
    const v = V.righe[sc.stazioni[i].id];
    v.banda.setAttribute("opacity", acceso ? "1" : "0");
    v.testa.style.setProperty("opacity", "1");
  }
  function scriviRigaScritta(i) {
    const r = righe.find((x) => x.indice === i);
    const v = V.righe[r.id];
    v.pill.style.setProperty("fill", C(r.colore, "testo"));
    v.pill.style.setProperty("stroke", C(r.colore, "testo"));
    v.pill.style.setProperty("stroke-dasharray", "none");
    v.testo.setAttribute("fill", C("carta"));
    return R.pulsa(v.testa, { scala: 1.08 });
  }
  function mostraChip(id, modo, insieme = V.chips) {
    const c = insieme[id];
    if (!modo) { c.pieno.style.setProperty("opacity", "0"); return; }
    c.pieno.style.setProperty("opacity", "1");
    const ruolo = modo === "manca" || modo === "rotto" ? "errore" : modo === "giusto" ? "ok" : c.ruolo;
    c.fondo.style.setProperty("fill", C(ruolo, "chiaro"));
    c.fondo.style.setProperty("stroke", C(ruolo));
    c.fondo.style.setProperty("stroke-dasharray", modo === "manca" ? "4 3" : "none");
    c.testo.style.setProperty("fill", C(ruolo, "testo"));
  }
  function scriviTitoloScheda(n) { V.schedaTitolo.textContent = riempi(E.scheda_titolo, { n }); }
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    if (!testo) return;
    const L = limiti().banda;
    const rr = kit.aCapoPx(testo, L.px, L.max, { grassetto: true }).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (rr.length === 1 ? 24 : 15), "font-size": L.px, "font-weight": 700, fill: C(ruolo, "testo") }, rr));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function scriviConta(n) { V.cartaConta.textContent = String(n); }
  /** Passo Decidi tu: la riga «Da decidere» sostituisce il titolo, i campi da assegnare spariscono dalle loro righe. */
  function modoDecidi() {
    const dec = s.passo === "decidi";
    V.schedaTitolo.setAttribute("opacity", dec ? "0" : "1");
    V.decidiTesta.setAttribute("opacity", dec ? "1" : "0");
    for (const q of sc.decidi) {
      V.chips[q.campo].vuoto.setAttribute("opacity", dec ? "0" : "1");
      if (dec) mostraChip(q.campo, null);
      mostraChip(q.campo, dec ? "pieno" : null, V.chipsD);
    }
  }
  /** Quale stazione è in primo piano a riposo: quella che ha appena scritto (o dove la scheda si è fermata). */
  function fuocoARiposo(p, k) {
    if (s.passo === "contratto" || s.passo === "decidi") return -1;
    if (p.fermo >= 0 && k > p.fermo) return p.fermo;
    if (k <= 0 || k >= N) return -1;
    return p.stazioni[k - 1].stato === "ok" ? k - 1 : -1;
  }
  /** Disegna, senza animazioni, lo stato alla posizione k. */
  function disegnaFermo(k = s.posizione) {
    R.annulla();
    if (flusso) { flusso.ferma(); flusso = null; }
    if (primo) { primo.g.remove(); primo = null; }
    s.aperta = "";
    cam.style.removeProperty("transform");
    cam.style.removeProperty("opacity");
    V.segni.replaceChildren();
    V.volanti.replaceChildren();
    V.stop.setAttribute("opacity", "0");
    V.timbro.setAttribute("opacity", "0");
    V.timbro.replaceChildren();
    V.traccia.setAttribute("opacity", "0");
    V.traccia.style.removeProperty("stroke-dasharray");
    V.traccia.style.removeProperty("stroke-dashoffset");
    const p = percorri(sc, { ...s, posizione: k });
    const fuoco = fuocoARiposo(p, k);
    disegnaStazioni(p, fuoco, "appena", false);
    disegnaRighe(p, fuoco);
    for (const c of sc.campi) mostraChip(c.id, null);
    for (const c of p.scheda) mostraChip(c.id, "pieno");
    for (const id of p.mancanti) mostraChip(id, "manca");
    for (const q of sc.decidi) mostraChip(q.campo, null, V.chipsD);
    modoDecidi();
    scriviTitoloScheda(p.scheda.length);
    scriviConta(p.scheda.length);
    // posizione della scheda che viaggia
    const ferma = p.fermo >= 0 && k > p.fermo;
    const punto = ferma ? trNastro.punto(frazioneTappa(p.fermo, N) - ARRETRA) : k === 0 ? puntoTappa(-1) : puntoTappa(k >= N ? N : k - 1);
    R.posiziona(V.carta, punto);
    V.carta.setAttribute("opacity", k >= N && !ferma ? "0.9" : "1");
    if (ferma) mostraStop(p.fermo, false);
    const e = esito(sc, { ...s, posizione: k }, p);
    scriviBanda(s.passo === "contratto" ? T.attesa_contratto : s.passo === "decidi" ? E.consegna_decidi : e.testo, s.passo === "contratto" || s.passo === "decidi" ? "neutro" : e.classe);
    aggiornaComandi();
    disegnaDestra(e, p);
  }
  function mostraStop(i, animato) {
    const { x, y } = trNastro.punto(frazioneTappa(i, N) + 0.004);
    const ws = kit.larghezzaStimata(E.stop, PX.testo, { grassetto: true }) + 14;
    V.stop.replaceChildren(s_("rect", { x: -ws / 2, y: -12, width: ws, height: 24, rx: 12, fill: C("errore", "testo"), stroke: C("carta"), "stroke-width": 2 }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.stop));
    R.posiziona(V.stop, { x, y });
    V.stop.setAttribute("opacity", "1");
    return animato ? R.pulsa(V.stop, { scala: 1.3 }) : Promise.resolve(true);
  }
  /** ④: esito, poi la scheda di Giulia riga per riga (stesso ordine e stessi colori della scheda in scena). */
  function disegnaDestra(e, p) {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "decidi") {
      if (s.verificato) {
        const v = verifica(sc, s);
        figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
        figli.push(h("div", { class: "pl-righe" }, ...v.righe.map((r) => h("div", { class: r.esito }, r.testo))));
      } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, E.consegna_decidi)));
    } else if (s.passo === "catena" && ultimoCatena) {
      figli.push(h("div", { class: `esito-scheda ${ultimoCatena.esito === "ok" ? "ok" : "male"}`, "aria-live": "polite" }, h("div", {}, ultimoCatena.testo)));
      if (ultimoCatena.righe.length) figli.push(h("div", { class: "pl-righe" }, ...ultimoCatena.righe.map((r) => h("div", {}, r))));
    } else if (s.aperta) {
      const st = stazioneDi(sc, s.aperta);
      figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, riempi(T.contratto_aperto, { stazione: st.nome, r: st.ingresso.length, c: st.uscita.length }))));
      figli.push(h("p", {}, h("b", {}, `${E.compito}: `), st.compito), h("p", {}, h("b", {}, `${E.senza_stazione}: `), st.danno));
    } else {
      figli.push(h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, s.passo === "contratto" ? T.attesa_contratto : e.testo)));
      if (e.righe.length) figli.push(h("h4", {}, E.titolo_danni), h("div", { class: "pl-righe" }, ...e.righe.map((r) => h("div", {}, r))));
    }
    figli.push(h("h4", {}, E.titolo_scheda_dettaglio));
    const nascosti = s.passo === "decidi" ? new Set(sc.decidi.map((q) => q.campo)) : new Set();
    const presenti = new Map(p.scheda.map((c) => [c.id, c]));
    const lista = h("div", { class: "pl-campi" });
    for (const r of righe) {
      const campi = r.campi.filter((id) => presenti.has(id) && !nascosti.has(id));
      if (!campi.length) continue;
      const t = h("div", { class: "pl-testa" }, r.testa);
      t.style.setProperty("--pl-c", C(r.colore, "testo"));
      lista.append(t);
      for (const id of campi) {
        const c = presenti.get(id);
        const d = h("div", { class: c.rotto ? "rotto" : "" }, h("b", {}, `${campoDi(sc, id).nome}: `), c.valore, h("span", { class: "pl-origine" }, ` · ${origineDi(sc, campoDi(sc, id).origine).nome}`));
        d.style.setProperty("border-left-color", C(r.colore));
        lista.append(d);
      }
    }
    figli.push(h("p", { class: "pl-nota" }, E.legenda), lista);
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    segFlusso.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === s.flusso)));
    for (const [id, x] of Object.entries(interr)) x.inp.checked = !!s.attive[id];
    inMappatura.inp.checked = s.mappatura === "giusta";
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
  }

  // ------------------------------------------------ il viaggio
  const scala = (ms, veloce) => (veloce ? ms * P.scala_veloce : ms);
  const puntoUscita = (i) => { const r = riquadroStazione(i); return { x: r.x + r.w / 2, y: rigaStazione(i) === 0 ? r.y + r.h : r.y }; };
  async function volo(da, c, ruolo, veloce) {
    const a = { x: c.p.x + c.p.w / 2, y: c.p.y + c.p.h / 2 };
    const tr = kit.tracciato([{ cubica: [da, { x: da.x, y: (da.y + a.y) / 2 + 30 }, { x: a.x, y: a.y - 40 }, a] }]);
    const punto = s_("circle", { cx: 0, cy: 0, r: 7, fill: C(ruolo), stroke: C("carta"), "stroke-width": 2 });
    R.posiziona(punto, da);
    V.volanti.append(punto);
    const ok = await R.viaggia(punto, tr, { durata: scala(D.viaggio * 0.7, veloce) });
    punto.remove();
    return ok;
  }
  /** Anima il passaggio dalla posizione k alla k+1 (stazione k). */
  async function tappa(k, veloce = false) {
    const p = percorri(sc, { ...s, posizione: k + 1 });
    const x = p.stazioni[k];
    if (x.stato === "non_raggiunta") return true;
    const fr0 = k === 0 ? 0 : frazioneTappa(k - 1, N);
    if (!flusso) flusso = R.nastro(V.nastroRiga, { tratteggio: [10, 8] });
    const prima = percorri(sc, { ...s, posizione: k });
    disegnaStazioni(prima, -1, "appena", false);
    disegnaRighe(prima, -1);
    if (x.stato === "mancante") {
      // la scheda arriva alla stazione, il contratto la respinge: rimbalzo, stazione rossa, campi mancanti, STOP
      const fk = frazioneTappa(k, N);
      if (!(await R.viaggia(V.carta, trNastro, { da: fr0, a: fk - 0.012, durata: scala(kit.durataViaggio(trNastro.lunghezza * (fk - fr0)), veloce), curva: kit.CURVE.entra }))) return false;
      if (!(await R.anima(V.cartaFondo, [{ fill: C("dato", "testo") }, { fill: C("errore", "testo") }, { fill: C("dato", "testo") }], { durata: D.media, mantieni: false }))) return false;
      if (!(await R.viaggia(V.carta, trNastro, { da: fk - 0.012, a: fk - ARRETRA, durata: scala(D.media, veloce) }))) return false;
      if (!(await disegnaStazioni(p, k, "mancante", true))) return false;
      R.scuoti(V.st[k].g);
      for (const id of x.mancanti) mostraChip(id, "manca");
      await mostraStop(k, true);
      return true;
    }
    if (!(await R.viaggia(V.carta, trNastro, { da: fr0, a: frazioneTappa(k, N), durata: scala(kit.durataViaggio(trNastro.lunghezza * (frazioneTappa(k, N) - fr0)), veloce) }))) return false;
    if (x.stato === "ok") {
      // la stazione «sta lavorando»: piena del suo colore, più grande; le altre sbiadiscono; la sua riga si accende
      if (!(await disegnaStazioni({ ...prima, stazioni: prima.stazioni.map((y, i) => (i === k ? { ...y, visto: true, stato: "ok" } : y)) }, k, "lavora", true))) return false;
      accendiRiga(k, true);
      scriviBanda(riempi(x.prodotti.length === 1 ? T.tappa_lavora_1 : T.tappa_lavora, { stazione: sc.stazioni[k].nome, n: x.prodotti.length, riga: k + 1 }), "neutro");
      const da = puntoUscita(k);
      const quanti = p.scheda.length - x.prodotti.length;
      let arrivati = 0;
      const esiti = await Promise.all(x.prodotti.map(async (id, j) => {
        if (j && !(await R.attendi(scala(D.breve, veloce) * j))) return false;
        if (!(await volo(da, V.chips[id], V.st[k].col, veloce))) return false;
        mostraChip(id, "pieno");
        R.anima(V.chips[id].pieno, [{ opacity: 0, scale: "0.6" }, { opacity: 1, scale: "1" }], { durata: scala(D.media, veloce), curva: kit.CURVE.rimbalzo });
        arrivati += 1;
        scriviConta(quanti + arrivati);
        scriviTitoloScheda(quanti + arrivati);
        return true;
      }));
      if (!esiti.every(Boolean)) return false;
      await scriviRigaScritta(k);
      R.pulsa(V.carta, { scala: 1.15 });
      await disegnaStazioni(p, k, "appena", false);
      disegnaRighe(p, k);
    } else {
      if (!(await disegnaStazioni(p, -1, "appena", true))) return false;
      if (x.stato === "spenta") R.scuoti(V.st[k].g, { ampiezza: 3 });
    }
    return true;
  }
  async function arrivo(veloce) {
    if (!(await R.viaggia(V.carta, trNastro, { da: frazioneTappa(N - 1, N), a: 1, durata: scala(D.viaggio, veloce) }))) return false;
    if (flusso) { flusso.ferma(); flusso = null; }
    await R.pulsa(V.report, { scala: 1.08 });
    return true;
  }
  function chiudiAzione(k) {
    s.posizione = k;
    const p = percorri(sc, s);
    const e = esito(sc, s, p);
    const fuoco = fuocoARiposo(p, k);
    disegnaStazioni(p, fuoco, "appena", false);
    disegnaRighe(p, fuoco);
    scriviBanda(e.testo, e.classe);
    if (s.passo === "tutorial" && p.tutorial && p.arrivato) segnaDanni();
    disegnaDestra(e, p);
  }
  /** Cartello al centro della serpentina (fra le due righe del nastro). */
  function cartello(testo, ruolo) {
    const c = riquadroCartello(testo, kit);
    return s_("g", {}, s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 }),
      tx({ x: c.x + c.w / 2, y: c.y + 19, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, testo));
  }
  function segnaDanni() {
    V.segni.replaceChildren();
    sc.tutorial.assenti.forEach((id, j) => {
      const i = sc.stazioni.findIndex((x) => x.id === id);
      const r = riquadroStazione(i);
      const g = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: 12, fill: C("errore", "testo"), stroke: C("carta"), "stroke-width": 2 }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.segno_danno));
      R.posiziona(g, { x: r.x + 6, y: r.y + 6 });
      V.segni.append(g);
      R.anima(g, [{ opacity: 0, scale: "0.4" }, { opacity: 1, scale: "1" }], { durata: D.media, ritardo: j * D.breve * 2, curva: kit.CURVE.rimbalzo });
    });
    const testo = riempi(E.danni, { n: sc.tutorial.assenti.length });
    const g = cartello(testo, "errore");
    V.segni.append(g);
    R.anima(g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
  }
  async function avanti() {
    if (s.posizione >= N) { s.posizione = 0; disegnaFermo(0); return; }
    const p = percorri(sc, s);
    if (p.fermo >= 0 && s.posizione > p.fermo) { s.posizione = 0; disegnaFermo(0); return; }
    const k = s.posizione;
    disegnaFermo(k);
    if (!(await tappa(k))) return;
    if (k === N - 1 && !(await arrivo(false))) return;
    if (flusso) { flusso.ferma(); flusso = null; }
    chiudiAzione(k + 1);
  }
  async function riproduci(veloce = false) {
    s.posizione = 0;
    disegnaFermo(0);
    for (let k = 0; k < N; k++) {
      if (!(await tappa(k, veloce))) return false;
      const p = percorri(sc, { ...s, posizione: k + 1 });
      if (p.fermo >= 0 && k >= p.fermo) { if (flusso) { flusso.ferma(); flusso = null; } chiudiAzione(k + 1); return true; }
      if (!(await R.attendi(scala(P.ms_pausa_tappa, veloce)))) return false;
    }
    if (!(await arrivo(veloce))) return false;
    chiudiAzione(N);
    return true;
  }
  function daCapo() { s.posizione = 0; disegnaFermo(0); }
  async function catena() {
    ultimoCatena = null;
    if (!(await riproduci(true))) return;
    const c = provaCatena(sc, s);
    ultimoCatena = c;
    if (c.esito === "ok") {
      for (const c2 of sc.campi_finali) mostraChip(c2, "giusto");
      V.timbro.replaceChildren(cartello(E.catena_ok_timbro, "ok"));
      V.timbro.setAttribute("opacity", "1");
      await R.pulsa(V.timbro, { scala: 1.1 });
    } else if (c.radice) {
      for (const id of c.rotti) { mostraChip(id, "rotto"); if (!(await R.pulsa(V.chips[id].pieno, { scala: 1.15 }))) return; }
      // l'errore si segue all'indietro lungo il nastro, dal report alla stazione dove nasce
      const i = sc.stazioni.findIndex((x) => x.id === c.radice);
      const fr = frazioneTappa(i, N);
      const punti = [];
      for (let q = 0; q <= 60; q++) punti.push(trNastro.punto(1 - (1 - fr) * (q / 60)));
      const d = punti.map((pt, q) => `${q ? "L" : "M"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
      V.traccia.setAttribute("d", d);
      V.traccia.setAttribute("opacity", "1");
      let L = 0;
      for (let q = 1; q < punti.length; q++) L += Math.hypot(punti[q].x - punti[q - 1].x, punti[q].y - punti[q - 1].y);
      if (!(await R.traccia(V.traccia, L, { durata: D.lunga * 1.5 }))) return;
      const p = percorri(sc, s);
      if (!(await disegnaStazioni({ ...p, stazioni: p.stazioni.map((y, j) => (j === i ? { ...y, stato: "mancante" } : y)) }, i, "mancante", true))) return;
      V.st[i].stato.textContent = E.radice;
      R.scuoti(V.st[i].g);
    }
    scriviBanda(c.righe.length ? c.righe[0] : c.testo, c.esito === "ok" ? "ok" : "male");
    disegnaDestra(esito(sc, s, percorri(sc, s)), percorri(sc, s));
  }

  // ------------------------------------------------ contratto in primo piano
  function apriContratto(id) {
    if (primo) { const pp = primo; primo = null; const stessa = s.aperta === id; s.aperta = ""; pp.chiudi(); if (stessa) { disegnaDestra(esito(sc, s, percorri(sc, s)), percorri(sc, s)); return; } }
    s.aperta = id;
    const i = sc.stazioni.findIndex((x) => x.id === id);
    const st = stazioneDi(sc, id);
    const r = riquadroStazione(i);
    const a = { x: 24, y: 24, w: F.vb.w - 48, h: F.vb.h - 48 };
    const Lc = limiti().contratto;
    primo = R.primoPiano(S.sopra, {
      da: r, a, ruolo: colSt[id], sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 30, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C(colSt[id], "testo") }, `${E.titolo_contratto}: ${riempi(E.riga_stazione, { n: i + 1, stazione: st.nome })}`));
        const colonna = (titolo, ids, x0, sotto) => {
          g.append(tx({ x: x0, y: box.y + 60, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, titolo));
          ids.forEach((cid, j) => {
            const c = campoDi(sc, cid);
            const ruolo = coloreCampo(cid);
            const y = box.y + 74 + j * 30;
            const w = kit.larghezzaStimata(c.breve, PX.chip, { grassetto: true }) + 16;
            g.append(s_("rect", { x: x0, y, width: w, height: 22, rx: 6, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1.5 }),
              tx({ x: x0 + w / 2, y: y + 16, "text-anchor": "middle", "font-size": PX.chip, "font-weight": 700, fill: C(ruolo, "testo") }, c.breve),
              tx({ x: x0 + w + 8, y: y + 16, "font-size": PX.testo, fill: C("tenue") }, sotto(cid)));
          });
        };
        colonna(E.riceve, st.ingresso, box.x + 20, (cid) => { const da = stazioneCheProduce(sc, cid); return riempi(E.da, { stazione: da ? da.nome : E.ingresso }); });
        colonna(E.consegna, st.uscita, box.x + 20 + Lc.colonna + 16, (cid) => { const usa = chiLoUsa(sc, cid).map((x) => stazioneDi(sc, x).nome); return usa.length ? riempi(E.verso, { stazioni: usa.join(", ") }) : E.verso_fine; });
        const rc = kit.aCapoPx(`${E.compito}: ${st.compito}`, PX.testo, box.w - 40);
        const danno = kit.aCapoPx(`${E.senza_stazione}: ${st.danno}`, PX.testo, box.w - 40);
        const yD = box.y + box.h - 52 - (rc.length - 1) * 18 - 14 - danno.length * 18;
        g.append(tx({ x: box.x + 20, y: yD, "font-size": PX.testo, "font-weight": 600, fill: C("errore", "testo") }, danno));
        g.append(tx({ x: box.x + 20, y: box.y + box.h - 52 - (rc.length - 1) * 18, "font-size": PX.testo, fill: C("inchiostro") }, rc));
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriContratto(id));
    scriviBanda(riempi(T.contratto_aperto, { stazione: st.nome, r: st.ingresso.length, c: st.uscita.length }), "neutro");
    disegnaDestra(esito(sc, s, percorri(sc, s)), percorri(sc, s));
  }

  // ------------------------------------------------ Decidi tu
  function scegli(id, v) {
    const scelte = { ...s.scelte };
    if (v) scelte[id] = v; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    disegnaDestra(esito(sc, s, percorri(sc, s)), percorri(sc, s));
  }
  async function controlla() {
    s.verificato = true;
    disegnaFermo(N);
    const v = verifica(sc, s);
    for (const r of v.righe) {
      const giusta = stazioneCheProduce(sc, r.campo);
      const i = sc.stazioni.findIndex((x) => x.id === (r.scelta || giusta.id));
      const da = puntoUscita(i);
      if (r.esito === "vuoto") { mostraChip(r.campo, "neutro", V.chipsD); continue; }
      await R.pulsa(V.st[i].g, { scala: 1.04 });
      if (r.esito === "giusto") {
        // il campo parte dalla stazione scelta e si posa nella riga di quella stazione
        if (!(await volo(da, V.chips[r.campo], V.st[i].col, false))) return;
        V.chips[r.campo].vuoto.setAttribute("opacity", "1");
        mostraChip(r.campo, "pieno");
        mostraChip(r.campo, "giusto", V.chipsD);
      } else {
        // il campo parte dalla stazione scelta ma la scheda non lo accetta: torna indietro, resta «da decidere» in rosso
        const c = V.chipsD[r.campo];
        const a = { x: c.p.x + c.p.w / 2, y: c.p.y + c.p.h / 2 };
        const tr = kit.tracciato([{ cubica: [da, { x: da.x, y: (da.y + a.y) / 2 + 30 }, { x: a.x, y: a.y + 40 }, a] }]);
        const punto = s_("circle", { cx: 0, cy: 0, r: 7, fill: C("errore"), stroke: C("carta"), "stroke-width": 2 });
        R.posiziona(punto, da);
        V.volanti.append(punto);
        const ok = await R.rimbalza(punto, tr, { fino: 0.85 });
        punto.remove();
        if (!ok) return;
        mostraChip(r.campo, "manca", V.chipsD);
      }
    }
    scriviBanda(v.sintesi, v.giuste === v.totali ? "ok" : "avviso");
  }

  // ------------------------------------------------ cambi di stato
  function cambia(diff) {
    Object.assign(s, diff);
    s.posizione = 0;
    ultimoCatena = null;
    disegnaFermo(0);
    if (diff.flusso === "tutorial") for (const id of sc.tutorial.assenti) R.pulsa(V.st[sc.stazioni.findIndex((x) => x.id === id)].g, { scala: 0.94 });
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.attive = { ...s.attive, ...((stato && stato.attive) || {}) };
    nuovo.scelte = { ...((stato && stato.scelte) || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!(Number.isInteger(nuovo.posizione) && nuovo.posizione >= 0 && nuovo.posizione <= sc.stazioni.length)) throw new Error(`stato_animazione: posizione ${nuovo.posizione}`);
    if (!["completo", "tutorial"].includes(nuovo.flusso)) throw new Error(`stato_animazione: flusso «${nuovo.flusso}»`);
    if (!["giusta", "sbagliata"].includes(nuovo.mappatura)) throw new Error(`stato_animazione: mappatura «${nuovo.mappatura}»`);
    if (nuovo.aperta && !sc.stazioni.some((x) => x.id === nuovo.aperta)) throw new Error(`stato_animazione: stazione «${nuovo.aperta}»`);
    for (const [k, v] of Object.entries(nuovo.attive)) { stazioneDi(sc, k); if (typeof v !== "boolean") throw new Error(`stato_animazione: attive.${k} non booleano`); }
    for (const [k, v] of Object.entries(nuovo.scelte)) { if (!sc.decidi.some((q) => q.campo === k)) throw new Error(`stato_animazione: campo «${k}»`); stazioneDi(sc, v); }
    Object.assign(s, nuovo);
    s.aperta = "";
    ultimoCatena = null;
    disegnaFermo(s.posizione);
    // ingresso: le stazioni si accendono una dopo l'altra lungo il nastro
    (async () => {
      for (const v of V.st) if (!(await R.pulsa(v.fondo, { scala: 1.03, durata: D.breve * 1.5 }))) return;
    })();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, avanti, riproduci, catena, controlla, apriContratto, cambia },
  };
}
