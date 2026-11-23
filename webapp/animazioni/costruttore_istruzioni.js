// Lezione interattiva P2.1 "Le istruzioni di sistema", con il kit delle animazioni (contesto.kit, carta di stile
// docs/CARTA_STILE_ANIMAZIONI.md). Sei blocchi di istruzioni (Ruolo, Obiettivo, Vincoli, Formato, Esempi, In caso di
// dubbio) stanno in colonna a sinistra; i blocchi accesi viaggiano lungo i loro cavi dentro l'agente, che scrive
// l'email a destra riga per riga (una penna va dall'agente a ogni riga). Una riga difettosa diventa rossa con il
// segno «!» e un filo rosso la collega al blocco spento che l'ha causata. Sotto, cinque generazioni: buste che
// escono dall'agente e diventano barre (altezza = parole, lettera = versione), con il contatore delle versioni.
// L'errore classico: istruzione ambigua e istruzioni in contrasto (solo li' l'ordine dei blocchi cambia l'email;
// i blocchi si spostano davvero nella colonna). «Decidi tu»: cinque email con un blocco spento, lo studente sceglie
// quale riaccendere e l'agente le riscrive. Tutti i testi arrivano dallo scenario; numeri illustrativi.

const COMPONENTE = "costruttore_istruzioni";
const PASSI = ["blocchi", "dubbio", "esempi", "ambiguo", "decidi"];
const GRUPPI = ["blocchi", "ordine", "testo", "lead", "genera", "decidi"];
const VARIANTI_VINCOLI = ["chiaro", "ambiguo", "contraddittorio"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 28 };
const FILO = { zona: 46, sopra: 42, sotto: 62 }; // fili rossi: fascia attorno all'agente da aggirare, scarto sopra e sotto (sotto anche l'etichetta)

const STILE = `
.lz-${COMPONENTE} .ci-gruppo { display: grid; gap: 6px; margin: 4px 0 12px; }
.lz-${COMPONENTE} .ci-blocco { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 8px; border: 1.5px solid var(--ka-linea); border-radius: 10px; background: var(--ka-carta); font-size: 14px; }
.lz-${COMPONENTE} .ci-blocco label { display: flex; align-items: center; gap: 8px; font-weight: 700; cursor: pointer; }
.lz-${COMPONENTE} .ci-blocco input { width: 18px; height: 18px; accent-color: var(--ka-agente); margin: 0; }
.lz-${COMPONENTE} .ci-frecce { display: flex; gap: 4px; }
.lz-${COMPONENTE} .ci-frecce button { min-width: 32px; padding: 2px 6px; }
.lz-${COMPONENTE} .ci-caso { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px; font-size: 14px; padding: 4px; }
.lz-${COMPONENTE} .ci-caso select { grid-column: 1 / -1; width: 100%; }
.lz-${COMPONENTE} .ci-caso.visto { outline: 2px solid var(--ka-agente); outline-offset: 2px; border-radius: 8px; }
.lz-${COMPONENTE} .ci-nota { font-size: 14px; color: var(--ka-tenue); margin: 2px 0 8px; }
.lz-${COMPONENTE} .ci-email { border: 1.5px solid var(--ka-linea); border-radius: 12px; background: var(--ka-carta); padding: 8px 10px; display: grid; gap: 4px; font-size: 14px; }
.lz-${COMPONENTE} .ci-email div { padding: 2px 6px; border-radius: 6px; }
.lz-${COMPONENTE} .ci-email .oggetto { font-weight: 700; }
.lz-${COMPONENTE} .ci-email .firma { color: var(--ka-tenue); font-style: italic; }
.lz-${COMPONENTE} .ci-email .nota { background: var(--ka-dato-chiaro); color: var(--ka-dato-testo); }
.lz-${COMPONENTE} .ci-email .difetto { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); box-shadow: inset 3px 0 0 var(--ka-errore); }
.lz-${COMPONENTE} .ci-email .mancante { color: var(--ka-errore-testo); border: 1px dashed var(--ka-errore); font-style: italic; }
.lz-${COMPONENTE} .ci-elenco { display: grid; gap: 6px; margin: 4px 0 10px; }
.lz-${COMPONENTE} .ci-elenco div { font-size: 14px; padding: 6px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .ci-elenco .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .ci-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .ci-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .ci-elenco b { display: block; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/**
 * Serie di risultati già scritte nello scenario (niente caso): a ogni pressione di «Genera 5 volte» si passa
 * alla serie dopo, in giro. `giro` = numero della pressione (0 = la prima del passo).
 */
/** Quante generazioni produce «Genera»: dallo scenario (parametri.generazioni), errore chiaro se manca. */
export function numeroGenerazioni(sc) {
  const n = sc.parametri && sc.parametri.generazioni;
  if (!Number.isInteger(n) || n < 1) throw new Error(`parametri.generazioni mancante o non valido: ${n}`);
  return n;
}
function serie(P, nome, giro, valido = Number.isFinite) {
  const elenco = P[nome];
  if (!Array.isArray(elenco) || elenco.length === 0) throw new Error(`parametri.${nome}: serve un elenco di serie`);
  const scelta = elenco[giro % elenco.length];
  if (!Array.isArray(scelta) || scelta.some((n) => !valido(n))) throw new Error(`parametri.${nome}: serie non valida`);
  return scelta;
}
const eVariante = (v) => typeof v === "string" && v.length > 0;
const contaParole = (t) => t.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;

function controllaIstruzioni(sc, s) {
  const ids = sc.blocchi.map((b) => b.id);
  if (!Array.isArray(s.ordine) || s.ordine.length !== ids.length || ids.some((id) => !s.ordine.includes(id))) throw new Error(`ordine dei blocchi non valido: ${s.ordine}`);
  for (const id of ids) if (typeof (s.attivi || {})[id] !== "boolean") throw new Error(`blocco ${id}: attivo deve essere vero o falso`);
  if (!VARIANTI_VINCOLI.includes(s.vincoli_testo)) throw new Error(`testo dei vincoli sconosciuto: ${s.vincoli_testo}`);
  if (!sc.lead.some((l) => l.id === s.lead)) throw new Error(`lead sconosciuto: ${s.lead}`);
}

/** Testo che ogni blocco mostra in questo momento (Vincoli e Formato dipendono dalla variante scelta). */
export function testoBlocco(sc, s, id) {
  const b = sc.blocchi.find((x) => x.id === id);
  if (!b) throw new Error(`blocco sconosciuto: ${id}`);
  if (id === "vincoli") return b.varianti[s.vincoli_testo];
  if (id === "formato" && s.vincoli_testo === "contraddittorio") return b.testo_contraddittorio;
  return b.testo;
}

/** Compone l'email che l'agente scriverebbe con queste istruzioni, i difetti e le 5 generazioni di prova. */
export function componi(sc, s, giro) {
  controllaIstruzioni(sc, s);
  if (!Number.isInteger(giro) || giro < 0) throw new Error(`giro delle generazioni non valido: ${giro}`);
  const F = sc.frasi;
  const B = sc.frasi_brevi;
  const P = sc.parametri;
  const A = s.attivi;
  const lead = sc.lead.find((l) => l.id === s.lead);
  const valori = { nome: lead.nome, azienda: sc.azienda };
  const difetti = new Set();

  // Conflitto: solo con la variante "contraddittorio" e con entrambi i blocchi accesi vince quello che viene DOPO.
  const conflitto = s.vincoli_testo === "contraddittorio" && A.vincoli && A.formato;
  let lunghezza = "normale";
  let vince = null;
  if (s.vincoli_testo === "contraddittorio") {
    if (conflitto) {
      vince = s.ordine.indexOf("vincoli") > s.ordine.indexOf("formato") ? "vincoli" : "formato";
      lunghezza = vince === "vincoli" ? "corta" : "lunga";
      difetti.add("conflitto");
    } else if (A.vincoli) lunghezza = "corta";
    else if (A.formato) lunghezza = "lunga";
  }
  if (A.vincoli && s.vincoli_testo === "ambiguo") difetti.add("ambiguo");

  const righe = [];
  const riga = (tipo, chiave, difetto) => {
    righe.push({ tipo, chiave, testo: riempi(F[chiave], valori), breve: riempi(B[chiave], valori), difetto: difetto || null });
    if (difetto) difetti.add(difetto);
  };
  const mancante = (chiave) => righe.push({ tipo: "mancante", chiave, testo: F[chiave], breve: B[chiave], difetto: "formato" });
  if (A.formato) riga("oggetto", "oggetto"); else mancante("manca_oggetto");
  if (lead.ha_nome) riga("saluto", A.ruolo ? "saluto_formale" : "saluto_informale", A.ruolo ? null : "tono");
  else if (A.dubbio) riga("saluto", A.ruolo ? "saluto_neutro" : "saluto_informale_neutro", A.ruolo ? null : "tono");
  else riga("saluto", A.ruolo ? "saluto_segnaposto" : "saluto_informale_segnaposto", "segnaposto");
  if (!A.ruolo) difetti.add("tono");
  riga("testo", A.ruolo ? "intro" : "intro_informale", A.ruolo ? null : "tono");
  if (lunghezza !== "corta") riga("testo", A.ruolo ? "valore" : "valore_informale", A.ruolo ? null : "tono");
  if (lunghezza === "lunga") riga("testo", "dettagli", conflitto ? "conflitto" : null);
  if (!A.obiettivo && lunghezza !== "corta") riga("testo", "divaga", "senza_cta");
  if (!A.obiettivo) difetti.add("senza_cta");
  if (!A.vincoli) riga("testo", "sconto", "sconto");
  if (A.obiettivo) riga("testo", "cta");
  if (A.formato) riga("firma", "firma"); else mancante("manca_firma");
  if (!lead.ha_nome && A.dubbio) riga("nota", "nota_dubbio");
  if (!A.formato) difetti.add("formato");
  if (!A.esempi) difetti.add("variabilita");

  const parole = righe.filter((r) => r.tipo === "saluto" || r.tipo === "testo").reduce((n, r) => n + contaParole(r.testo), 0);

  // Cinque generazioni: lunghezze dalle serie già scritte dello scenario, una serie diversa a ogni pressione.
  // Dipendono dalle istruzioni (quale serie e quale base) ma NON dall'ordine dei blocchi (salvo in caso di conflitto).
  const conAmbiguita = difetti.has("ambiguo") || conflitto;
  // anche i tipi (strutture) delle 5 email ruotano con le serie: senza esempi o con l'istruzione ambigua le lettere cambiano
  const varianti = A.esempi ? (conAmbiguita ? serie(P, "serie_varianti_ambiguo", giro, eVariante) : P.varianti_con_esempi) : serie(P, "serie_varianti_senza_esempi", giro, eVariante);
  if (varianti.length !== numeroGenerazioni(sc)) throw new Error(`parametri: le varianti devono essere ${numeroGenerazioni(sc)} (una per generazione)`);
  if (P.schema_conflitto.length !== numeroGenerazioni(sc)) throw new Error(`parametri.schema_conflitto: servono ${numeroGenerazioni(sc)} valori`);
  const lunghe = serie(P, "serie_lunghezze_ambiguo", giro);
  const piccoli = serie(P, "serie_scarti_piccoli", giro);
  const grandi = serie(P, "serie_scarti_grandi", giro);
  for (const [nome, v] of [["serie_lunghezze_ambiguo", lunghe], ["serie_scarti_piccoli", piccoli], ["serie_scarti_grandi", grandi]]) {
    if (v.length !== varianti.length) throw new Error(`parametri.${nome}: ogni serie deve avere ${varianti.length} valori`);
  }
  const grezze = varianti.map((variante, i) => {
    let n;
    if (difetti.has("ambiguo")) n = lunghe[i];
    else if (conflitto) n = (P.schema_conflitto[i] === "lunga" ? P.parole_lunga : P.parole_corta) + piccoli[i];
    // senza vincoli o senza esempi le lunghezze variano molto. Un'email cortissima si alza quanto basta perché nessuna
    // generazione scenda sotto parole_minime: così gli scarti della serie restano tutti visibili (niente valori schiacciati)
    else if (!A.vincoli || !A.esempi) n = Math.max(parole, P.parole_minime - Math.min(...grandi)) + grandi[i];
    else n = Math.max(parole, P.parole_minime - Math.min(...piccoli)) + piccoli[i];
    return { variante, parole: Math.max(P.parole_minime, n) };
  });
  // Variabilita' = quante versioni davvero diverse: stessa struttura (variante) e lunghezza simile contano come una.
  // Le lunghezze si raggruppano in fasce: una nuova fascia comincia quando lo stacco supera passo_lunghezza parole.
  const lunghezze = grezze.map((g) => g.parole);
  const ordinate = [...new Set(lunghezze)].sort((a, b) => a - b);
  const fascia = {};
  ordinate.forEach((n, i) => { fascia[n] = i === 0 ? 0 : fascia[ordinate[i - 1]] + (n - ordinate[i - 1] > P.passo_lunghezza ? 1 : 0); });
  const lettere = [];
  const generazioni = grezze.map((g) => {
    const chiave = `${g.variante}:${fascia[g.parole]}`;
    if (!lettere.includes(chiave)) lettere.push(chiave);
    return { ...g, versione: lettere.indexOf(chiave) };
  });
  const variabilita = lettere.length;

  const ordineDifetti = sc.difetti.map((d) => d.id).filter((id) => difetti.has(id));
  const spiegazioni = ordineDifetti.map((id) => {
    const d = sc.difetti.find((x) => x.id === id);
    return { id, nome: d.nome, testo: riempi(d.spiega, { n: variabilita, min: Math.min(...lunghezze), max: Math.max(...lunghezze), vince: vince ? sc.blocchi.find((b) => b.id === vince).nome : "" }) };
  });
  return { righe, difetti: ordineDifetti, spiegazioni, parole, generazioni, variabilita, conflitto, vince, lunghezza };
}

/** Sposta un blocco nella posizione `verso` (indice) e restituisce il nuovo ordine. */
export function sposta(ordine, id, verso) {
  const da = ordine.indexOf(id);
  if (da < 0) throw new Error(`blocco sconosciuto: ${id}`);
  const a = Math.max(0, Math.min(ordine.length - 1, verso));
  const nuovo = ordine.slice();
  nuovo.splice(da, 1);
  nuovo.splice(a, 0, id);
  return nuovo;
}
/** Lettera della versione (A, B, C...) dall'indice. */
export const lettera = (i) => String.fromCharCode(65 + i);

/** Stato delle istruzioni di un caso del «Decidi tu»: tutti accesi tranne il blocco che manca (piu' quello scelto). */
export function statoCaso(sc, base, caso, scelta) {
  const c = sc.casi.find((x) => x.id === caso);
  if (!c) throw new Error(`caso sconosciuto: ${caso}`);
  const attivi = Object.fromEntries(sc.blocchi.map((b) => [b.id, b.id !== c.manca]));
  if (scelta) {
    if (!(scelta in attivi)) throw new Error(`blocco scelto sconosciuto: ${scelta}`);
    attivi[scelta] = true;
  }
  return { ...base, attivi, lead: c.lead, vincoli_testo: "chiaro", ordine: sc.blocchi.map((b) => b.id) };
}
/** Verifica del «Decidi tu»: per ogni email, la scelta ripara il difetto? (riscrive l'email con il blocco scelto). */
export function verifica(sc, s, giro) {
  const E = sc.etichette;
  const nome = (id) => sc.blocchi.find((b) => b.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelto = s.scelte[c.id] || null;
    const dopo = componi(sc, statoCaso(sc, s, c.id, scelto), giro);
    const perche = sc.difetti.find((d) => d.id === difettoPrincipale(sc, c.manca)).spiega;
    const valori = { n: i + 1, blocco: nome(c.manca), scelto: scelto ? nome(scelto) : "", perche: riempi(perche, { n: dopo.variabilita, min: 0, max: 0, vince: "" }) };
    const esito = !scelto ? "vuoto" : scelto === c.manca ? "giusto" : "sbagliato";
    return { id: c.id, scelto, manca: c.manca, esito, riparata: dopo.difetti.filter((d) => d !== "variabilita").length === 0, testo: riempi(E[esito], valori) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const n = righe.length;
  const sintesi = giuste === n ? E.tutto_giusto : riempi(giuste === 1 ? E.punteggio_1 : E.punteggio, { giuste, totali: n });
  return { righe, giuste, totali: n, sintesi };
}
/** Il difetto che un blocco spento produce (inverso di scenario.blocco_del_difetto, il primo in ordine). */
export function difettoPrincipale(sc, blocco) {
  const d = sc.difetti.map((x) => x.id).find((id) => sc.blocco_del_difetto[id] === blocco && id !== "ambiguo" && id !== "conflitto");
  if (!d) throw new Error(`nessun difetto per il blocco ${blocco}`);
  return d;
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 420 },
    titolo: { x: 12, y: 22 },
    tessera: { x: 8, y0: 32, w: 164, h: 40, passo: 45 },
    lead: { x: 8, y: 306, w: 164, h: 44 },
    agente: { c: { x: 216, y: 166 }, r: 24, etichetta_y: 210 },
    email: { x: 256, y: 8, w: 336, h: 340, riga0: 40, passo: 30, alta: 26, righe_max: 10 },
    gen: { etichetta: { x: 12, y: 380 }, giro_y: 400, x0: 150, passo: 50, w: 34, base: 396, hmax: 42, lettera_y: 414 },
    contatore: { x: 404, numero_y: 392, testo_x: 444, riga1: 380, riga2: 398, max: 146 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function riquadroTessera(i) {
  const t = F.tessera;
  return { x0: t.x, y0: t.y0 + i * t.passo, x1: t.x + t.w, y1: t.y0 + i * t.passo + t.h };
}
export function riquadroRiga(k) {
  const e = F.email;
  const y0 = e.y + e.riga0 + k * e.passo;
  return { x0: e.x + 10, y0, x1: e.x + e.w - 10, y1: y0 + e.alta };
}
export function limiti() {
  return {
    riga: { max: F.email.w - 20 - 10 - 34, px: PX.testo },
    tessera: { max: F.tessera.w - 12 - 8, px: PX.nome },
    lead: { max: F.lead.w - 20, px: PX.testo },
    contatore: { max: F.contatore.max, px: PX.testo },
    nota: { max: 200, px: PX.testo },
    sintesi: { max: F.email.w - 40, righe: 2, px: PX.testo },
  };
}
/** Cavo dal blocco nello slot i all'agente. */
export function segmentiCavo(i) {
  const r = riquadroTessera(i);
  const da = { x: r.x1, y: (r.y0 + r.y1) / 2 };
  const a = { x: F.agente.c.x - F.agente.r, y: F.agente.c.y };
  return [{ cubica: [da, { x: da.x + 18, y: da.y }, { x: a.x - 14, y: a.y }, a] }];
}
/** Penna dall'agente alla riga k dell'email. */
export function segmentiPenna(k) {
  const r = riquadroRiga(k);
  const da = { x: F.agente.c.x + F.agente.r, y: F.agente.c.y };
  const a = { x: r.x0, y: (r.y0 + r.y1) / 2 };
  return [{ cubica: [da, { x: da.x + 14, y: da.y }, { x: a.x - 12, y: a.y }, a] }];
}
/** Filo rosso dal blocco nello slot i alla riga difettosa k. */
export function segmentiFilo(i, k) {
  const t = riquadroTessera(i), r = riquadroRiga(k);
  const da = { x: t.x1, y: (t.y0 + t.y1) / 2 + 8 };
  const a = { x: r.x0, y: (r.y0 + r.y1) / 2 + 4 };
  // il filo gira attorno all'agente (sopra o sotto) invece di passargli dietro
  const ag = F.agente;
  const m = (da.y + a.y) / 2;
  if (Math.abs(m - ag.c.y) > FILO.zona) return [{ cubica: [da, { x: da.x + 50, y: da.y }, { x: a.x - 50, y: a.y }, a] }];
  const w = { x: ag.c.x, y: m < ag.c.y ? ag.c.y - FILO.sopra : ag.c.y + FILO.sotto };
  return [{ cubica: [da, { x: da.x + 26, y: da.y }, { x: w.x - 22, y: w.y }, w] }, { cubica: [w, { x: w.x + 22, y: w.y }, { x: a.x - 22, y: a.y }, a] }];
}
/** Busta della generazione g: dall'agente alla base della sua barra. */
export function segmentiBusta(g) {
  const da = { x: F.agente.c.x, y: F.agente.c.y + F.agente.r };
  const x = F.gen.x0 + g * F.gen.passo + F.gen.w / 2;
  const a = { x, y: F.gen.base - 10 };
  return [{ cubica: [da, { x: da.x, y: da.y + 80 }, { x, y: a.y - 70 }, a] }];
}
export function altezzaBarra(sc, parole) {
  return Math.max(4, Math.min(F.gen.hmax, (parole / sc.parametri.parole_scala) * F.gen.hmax));
}
/** Stato di una tessera: testo e ruolo di colore. */
export function statoTessera(sc, s, id, comp) {
  const S = sc.stati_blocco;
  if (!s.attivi[id]) return { testo: S.spento, ruolo: "neutro" };
  if (comp.conflitto && (id === "vincoli" || id === "formato")) return { testo: comp.vince === id ? S.vince : S.perde, ruolo: "errore" };
  if (id === "vincoli") return { testo: s.vincoli_testo === "ambiguo" ? S.ambiguo : S.chiaro, ruolo: s.vincoli_testo === "ambiguo" ? "avviso" : "agente" };
  return { testo: S.acceso, ruolo: "agente" };
}
/** Riquadro (x0, x1, y0, y1) di un'etichetta stimato con il kit. */
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
/**
 * Etichette della scena per uno stato (titoli, tessere, lead, agente, email, generazioni, contatore): usate dal
 * disegno e dalle prove dei bordi. Le righe dell'email hanno ognuna il suo riquadro.
 */
export function geometriaEtichette(sc, kit, s, giro) {
  const E = sc.etichette;
  const comp = componi(sc, s, giro);
  const out = [];
  const push = (e) => out.push({ px: PX.testo, grassetto: false, anchor: "start", ...e });
  push({ id: "titolo", x: F.titolo.x, y: F.titolo.y, testo: E.istruzioni, px: PX.titolo, grassetto: true });
  s.ordine.forEach((id, i) => {
    const r = riquadroTessera(i);
    const b = sc.blocchi.find((x) => x.id === id);
    const st = statoTessera(sc, s, id, comp);
    push({ id: `tessera_${id}`, x: r.x0 + 12, y: r.y0 + 17, testo: b.nome, px: PX.nome, grassetto: true, riquadro: r });
    push({ id: `stato_${id}`, x: r.x0 + 12, y: r.y0 + 34, testo: st.testo, riquadro: r });
  });
  const lead = sc.lead.find((l) => l.id === s.lead);
  const L = F.lead;
  const rl = { x0: L.x, y0: L.y, x1: L.x + L.w, y1: L.y + L.h };
  push({ id: "lead_titolo", x: L.x + 10, y: L.y + 17, testo: E.a_chi, riquadro: rl });
  push({ id: "lead_valore", x: L.x + 10, y: L.y + 36, testo: lead.ha_nome ? E.lead_con_nome : E.lead_senza_nome, grassetto: true, riquadro: rl });
  push({ id: "agente", x: F.agente.c.x, y: F.agente.etichetta_y, testo: E.agente, px: PX.nome, grassetto: true, anchor: "middle" });
  push({ id: "email", x: F.email.x + 14, y: F.email.y + 24, testo: E.email, px: PX.titolo, grassetto: true });
  comp.righe.forEach((r, k) => {
    const q = riquadroRiga(k);
    push({ id: `riga_${k}`, x: q.x0 + 10, y: q.y0 + 18, testo: r.breve, grassetto: r.tipo === "oggetto", riquadro: q, riga: true });
  });
  push({ id: "gen", x: F.gen.etichetta.x, y: F.gen.etichetta.y, testo: E.generazioni, px: PX.titolo, grassetto: true });
  // etichetta di ogni barra: lettera della versione + parole (misurata sul caso più largo: «W» e il massimo delle serie)
  const piuLunga = Math.max(...sc.parametri.serie_lunghezze_ambiguo.flat(), sc.parametri.parole_lunga + Math.max(...sc.parametri.serie_scarti_piccoli.flat()));
  for (let g = 0; g < numeroGenerazioni(sc); g++) push({ id: `lettera_${g}`, x: F.gen.x0 + g * F.gen.passo + F.gen.w / 2, y: F.gen.lettera_y, testo: riempi(E.barra_etichetta, { lettera: "W", parole: piuLunga }), grassetto: true, anchor: "middle" });
  push({ id: "giro", x: F.gen.etichetta.x, y: F.gen.giro_y, testo: riempi(E.giro_generazione, { n: 88 }) });
  const K = F.contatore;
  push({ id: "contatore_1", x: K.testo_x, y: K.riga1, testo: E.versioni, grassetto: true });
  push({ id: "contatore_2", x: K.testo_x, y: K.riga2, testo: E.su_cinque });
  return out;
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  const sc = lez.scenario;
  const E = sc.etichette;
  const P = sc.parametri;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const ORDINE0 = sc.blocchi.map((b) => b.id);
  const nomeBlocco = (id) => sc.blocchi.find((b) => b.id === id).nome;

  const s = { passo: "blocchi", comandi: [], attivi: Object.fromEntries(ORDINE0.map((id) => [id, true])), ordine: ORDINE0.slice(), vincoli_testo: "chiaro", lead: sc.lead[0].id, generato: false, scelte: {}, verificato: false };
  let premuto = false;   // «Genera 5 volte» già premuto in questo passo?
  let giro = 0;          // pressione corrente di «Genera 5 volte» (0 = la prima del passo): sceglie la serie dello scenario
  let casoVisto = null;   // id del caso del «Decidi tu» mostrato nella scena (null = istruzioni dello studente)
  let esitoVerifica = null;
  let primo = null;

  // ------------------------------------------------ ③ comandi: solo quelli del passo corrente
  const comandi = h("aside", { class: "pannello" });
  const gruppi = Object.fromEntries(GRUPPI.map((g) => [g, h("div", { class: "ci-gruppo" })]));
  const nessuno = h("p", { class: "ci-nota" }, E.comandi_nessuno);
  comandi.append(h("h3", {}, E.titolo_comandi), nessuno, ...GRUPPI.map((g) => gruppi[g]));
  // blocchi (accendi/spegni) e ordine (frecce): ridisegnati quando cambia l'ordine
  function disegnaBlocchi() {
    gruppi.blocchi.replaceChildren(h("h4", {}, E.blocchi), ...s.ordine.map((id) => {
      const inp = h("input", { type: "checkbox", "aria-label": riempi(E.accendi, { blocco: nomeBlocco(id) }), onchange: (e) => cambia({ attivi: { ...s.attivi, [id]: e.target.checked } }) });
      inp.checked = !!s.attivi[id];
      return h("div", { class: "ci-blocco" }, h("label", {}, inp, h("span", {}, nomeBlocco(id))));
    }));
    gruppi.ordine.replaceChildren(h("h4", {}, E.ordine), ...s.ordine.map((id, i) => h("div", { class: "ci-blocco" }, h("span", {}, nomeBlocco(id)),
      h("span", { class: "ci-frecce" },
        h("button", { class: "btn", "aria-label": riempi(E.su, { blocco: nomeBlocco(id) }), disabled: i === 0, onclick: () => cambia({ ordine: sposta(s.ordine, id, i - 1) }) }, E.freccia_su),
        h("button", { class: "btn", "aria-label": riempi(E.giu, { blocco: nomeBlocco(id) }), disabled: i === s.ordine.length - 1, onclick: () => cambia({ ordine: sposta(s.ordine, id, i + 1) }) }, E.freccia_giu)))));
  }
  const segTesto = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.testo_vincoli },
    ...VARIANTI_VINCOLI.map((v) => h("button", { "data-v": v, onclick: () => cambia({ vincoli_testo: v }) }, E[`vincoli_${v}`])));
  gruppi.testo.append(h("h4", {}, E.testo_vincoli), segTesto);
  const segLead = h("div", { class: "segmentato verticale", role: "group", "aria-label": E.lead },
    ...sc.lead.map((l) => h("button", { "data-v": l.id, onclick: () => cambia({ lead: l.id }) }, l.etichetta)));
  gruppi.lead.append(h("h4", {}, E.lead), segLead);
  gruppi.genera.append(h("button", { class: "btn btn-primario", onclick: () => genera() }, E.genera));
  const tendine = {};
  const righeCaso = {};
  gruppi.decidi.append(h("h4", {}, E.decidi_titolo));
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(E.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.blocchi.map((b) => h("option", { value: b.id }, b.nome)));
    tendine[c.id] = sel;
    righeCaso[c.id] = h("div", { class: "ci-caso" }, h("b", {}, riempi(E.email_n, { n: i + 1 })), h("button", { class: "btn", onclick: () => guarda(c.id) }, E.guarda), sel);
    gruppi.decidi.append(righeCaso[c.id]);
  });
  gruppi.decidi.append(h("button", { class: "btn btn-primario", onclick: () => controlla() }, E.controlla));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = { tessere: {}, righe: [], fili: [] };

  // cavi (uno per posizione della colonna) e gettoni che vi viaggiano
  V.gCavi = s_("g", {});
  V.cavi = [0, 1, 2, 3, 4, 5].map((i) => {
    const tr = kit.tracciato(segmentiCavo(i));
    const p = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 3, "stroke-linecap": "round" });
    V.gCavi.append(p);
    return { p, tr };
  });
  V.gFili = s_("g", {});
  V.gPenne = s_("g", {});
  cam.append(V.gCavi, V.gFili);

  // colonna delle istruzioni
  cam.append(tx({ x: F.titolo.x, y: F.titolo.y, "font-size": PX.titolo, "font-weight": 800, fill: C("tenue") }, E.istruzioni));
  V.gTessere = s_("g", {});
  for (const b of sc.blocchi) {
    const t = F.tessera;
    const g = s_("g", { "data-blocco": b.id });
    const fondo = s_("rect", { class: "ka-bordo-fuoco", x: 0, y: 0, width: t.w, height: t.h, rx: 10, fill: C("agente", "chiaro"), stroke: C("agente"), "stroke-width": 2 });
    const nome = tx({ x: 12, y: 17, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, b.nome);
    const stato = tx({ x: 12, y: 34, "font-size": PX.testo, "font-weight": 600, fill: C("agente", "testo") }, " ");
    const segno = s_("g", { opacity: 0, transform: `translate(${t.w - 14},${t.h - 12})` }, s_("circle", { r: 9, fill: C("errore", "testo") }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.segno_difetto));
    g.append(fondo, nome, stato, segno);
    R.cliccabile(g, riempi(E.apri_blocco, { blocco: b.nome }), () => apriBlocco(b.id));
    V.gTessere.append(g);
    V.tessere[b.id] = { g, fondo, nome, stato, segno };
  }
  cam.append(V.gTessere);
  // a chi scrive
  const L = F.lead;
  V.leadFondo = s_("rect", { x: L.x, y: L.y, width: L.w, height: L.h, rx: 10, fill: C("carta"), stroke: C("dato"), "stroke-width": 2 });
  V.leadValore = tx({ x: L.x + 10, y: L.y + 36, "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, " ");
  cam.append(V.leadFondo, tx({ x: L.x + 10, y: L.y + 17, "font-size": PX.testo, fill: C("tenue") }, E.a_chi), V.leadValore);
  // agente
  const A0 = F.agente;
  V.agente = s_("g", {}, s_("circle", { cx: A0.c.x, cy: A0.c.y, r: A0.r + 8, fill: C("agente", "chiaro") }), s_("circle", { cx: A0.c.x, cy: A0.c.y, r: A0.r, fill: C("agente", "testo") }));
  const occhi = s_("g", { transform: `translate(${A0.c.x},${A0.c.y})` });
  occhi.innerHTML = `<rect x="-11" y="-8" width="22" height="16" rx="5" fill="none" stroke="${C("carta")}" stroke-width="2.4"/><circle cx="-4.5" cy="0" r="2.4" fill="${C("carta")}"/><circle cx="4.5" cy="0" r="2.4" fill="${C("carta")}"/>`;
  V.agente.append(occhi);
  cam.append(V.agente, tx({ x: A0.c.x, y: A0.etichetta_y, "text-anchor": "middle", "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, E.agente));
  // email
  const M = F.email;
  V.emailFondo = s_("rect", { x: M.x, y: M.y, width: M.w, height: M.h, rx: 14, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
  V.emailTitolo = tx({ x: M.x + 14, y: M.y + 24, "font-size": PX.titolo, "font-weight": 800, fill: C("inchiostro") }, E.email);
  V.gRighe = s_("g", {});
  cam.append(V.emailFondo, V.emailTitolo, V.gRighe, V.gPenne);
  // generazioni
  const G = F.gen;
  V.gGen = s_("g", {});
  cam.append(V.gGen);
  V.gGen.append(tx({ x: G.etichetta.x, y: G.etichetta.y, "font-size": PX.titolo, "font-weight": 800, fill: C("tenue") }, E.generazioni));
  V.barre = Array.from({ length: numeroGenerazioni(sc) }, (_, g) => g).map((g) => {
    const x = G.x0 + g * G.passo;
    const traccia = s_("rect", { x, y: G.base - G.hmax, width: G.w, height: G.hmax, rx: 6, fill: C("neutro", "chiaro") });
    const barra = s_("rect", { x, y: G.base - 4, width: G.w, height: 4, rx: 4, fill: C("neutro") });
    const let_ = tx({ x: x + G.w / 2, y: G.lettera_y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
    V.gGen.append(traccia, barra, let_);
    return { barra, lettera: let_ };
  });
  V.giro = tx({ x: F.gen.etichetta.x, y: F.gen.giro_y, "font-size": PX.testo, fill: C("tenue") }, " ");
  V.gGen.append(V.giro);
  const K = F.contatore;
  V.numero = tx({ x: K.x, y: K.numero_y, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, " ");
  V.cont1 = tx({ x: K.testo_x, y: K.riga1, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, " ");
  V.cont2 = tx({ x: K.testo_x, y: K.riga2, "font-size": PX.testo, fill: C("tenue") }, " ");
  V.gGen.append(V.numero, V.cont1, V.cont2);
  // gettoni: uno per cavo (nascono sul loro cavo), una penna, una busta
  V.gettoni = V.cavi.map((c) => { const g = s_("circle", { r: 6, fill: C("agente"), stroke: C("carta"), "stroke-width": 2, opacity: 0 }); R.posiziona(g, c.tr.inizio); cam.append(g); return g; });
  V.penna = s_("g", { opacity: 0 }, s_("circle", { r: 7, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(V.penna, { x: A0.c.x + A0.r, y: A0.c.y });
  V.busta = s_("g", { opacity: 0 }, s_("rect", { x: -11, y: -8, width: 22, height: 16, rx: 3, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 }), s_("path", { d: "M-10,-6 L0,2 L10,-6", fill: "none", stroke: C("agente"), "stroke-width": 2 }));
  R.posiziona(V.busta, { x: A0.c.x, y: A0.c.y + A0.r });
  cam.append(V.penna, V.busta);
  V.gNote = s_("g", {});
  cam.append(V.gNote);

  // ------------------------------------------------ ④ risultati
  const destra = h("aside", { class: "pannello destra" });
  const boxEmail = h("div", { class: "ci-email", "aria-live": "polite" });
  const boxDifetti = h("div", { class: "ci-elenco" });
  const titoloGen = h("h3", {}, E.titolo_generazioni);
  const boxGen = h("div", { class: "ci-elenco" });
  const titoloVer = h("h3", {}, E.titolo_verifica);
  const boxVer = h("div", { class: "ci-elenco", "aria-live": "polite" });
  destra.append(h("h3", {}, E.titolo_email), boxEmail, h("h3", {}, E.titolo_difetti), boxDifetti, titoloGen, boxGen, titoloVer, boxVer);

  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  const statoMostrato = () => (casoVisto ? statoCaso(sc, s, casoVisto, null) : s);
  const slot = (st, id) => st.ordine.indexOf(id);
  function posTessera(i) { const r = riquadroTessera(i); return { x: r.x0, y: r.y0 }; }

  function disegnaTessere(st, comp) {
    for (const b of sc.blocchi) {
      const t = V.tessere[b.id];
      const stt = statoTessera(sc, st, b.id, comp);
      R.posiziona(t.g, posTessera(slot(st, b.id)));
      t.stato.textContent = stt.testo;
      const acceso = st.attivi[b.id];
      t.fondo.style.setProperty("fill", acceso ? C(stt.ruolo, "chiaro") : C("carta"));
      t.fondo.style.setProperty("stroke", acceso ? C(stt.ruolo, stt.ruolo === "agente" ? "tinta" : "testo") : C("neutro"));
      t.fondo.style.setProperty("stroke-dasharray", acceso ? "none" : "6 5");
      t.nome.setAttribute("fill", acceso ? C("inchiostro") : C("tenue"));
      t.stato.setAttribute("fill", C(stt.ruolo, "testo"));
      const causa = !acceso && comp.difetti.some((d) => sc.blocco_del_difetto[d] === b.id);
      t.segno.setAttribute("opacity", causa ? "1" : "0");
    }
    V.cavi.forEach((c, i) => c.p.setAttribute("stroke", st.attivi[st.ordine[i]] ? C("agente") : C("linea")));
    const lead = sc.lead.find((l) => l.id === st.lead);
    V.leadValore.textContent = lead.ha_nome ? E.lead_con_nome : E.lead_senza_nome;
    V.leadValore.setAttribute("fill", lead.ha_nome ? C("dato", "testo") : C("avviso", "testo"));
    V.leadFondo.setAttribute("stroke", lead.ha_nome ? C("dato") : C("avviso"));
  }
  function stileRiga(r) {
    if (r.tipo === "mancante") return { fondo: C("carta"), bordo: C("errore", "testo"), testo: C("errore", "testo"), tratteggio: "5 4" };
    if (r.difetto) return { fondo: C("errore", "chiaro"), bordo: C("errore"), testo: C("errore", "testo"), tratteggio: "none" };
    if (r.tipo === "nota") return { fondo: C("dato", "chiaro"), bordo: C("dato"), testo: C("dato", "testo"), tratteggio: "none" };
    return { fondo: C("fondo"), bordo: C("linea"), testo: r.tipo === "firma" ? C("tenue") : C("inchiostro"), tratteggio: "none" };
  }
  function costruisciRighe(comp, nascoste) {
    V.gRighe.replaceChildren();
    V.righe = comp.righe.map((r, k) => {
      const q = riquadroRiga(k);
      const st = stileRiga(r);
      const g = s_("g", { opacity: nascoste ? 0 : 1 });
      g.append(s_("rect", { x: q.x0, y: q.y0, width: q.x1 - q.x0, height: q.y1 - q.y0, rx: 7, fill: st.fondo, stroke: st.bordo, "stroke-width": 1.5, "stroke-dasharray": st.tratteggio }),
        tx({ x: q.x0 + 10, y: q.y0 + 18, "font-size": PX.testo, "font-weight": r.tipo === "oggetto" || r.difetto ? 700 : 500, fill: st.testo }, r.breve));
      let segno = null;
      if (r.difetto) {
        segno = s_("g", { transform: `translate(${q.x1 - 16},${(q.y0 + q.y1) / 2})`, opacity: nascoste ? 0 : 1 }, s_("circle", { r: 9, fill: C("errore", "testo") }), tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.segno_difetto));
        g.append(segno);
      }
      V.gRighe.append(g);
      return { g, segno, r, k };
    });
  }
  /** Fili rossi: dal blocco spento (o in contrasto) alla prima riga che il suo difetto rovina. */
  function fili(st, comp) {
    const out = [];
    const visti = new Set();
    comp.righe.forEach((r, k) => {
      if (!r.difetto || visti.has(r.difetto)) return;
      visti.add(r.difetto);
      const blocchi = r.difetto === "conflitto" ? ["vincoli", "formato"] : [sc.blocco_del_difetto[r.difetto]];
      for (const b of blocchi) out.push({ i: slot(st, b), k });
    });
    return out;
  }
  function costruisciFili(st, comp, nascosti) {
    V.gFili.replaceChildren();
    V.fili = fili(st, comp).map(({ i, k }) => {
      const tr = kit.tracciato(segmentiFilo(i, k));
      const p = s_("path", { d: tr.d, fill: "none", stroke: C("errore"), "stroke-width": 2.5, "stroke-dasharray": "7 5", opacity: nascosti ? 0 : 0.9 });
      V.gFili.append(p);
      return { p, tr };
    });
  }
  function disegnaGenerazioni(comp, visibili) {
    comp.generazioni.forEach((g, i) => {
      const b = V.barre[i];
      const hh = visibili ? altezzaBarra(sc, g.parole) : 4;
      b.barra.setAttribute("y", String(F.gen.base - hh));
      b.barra.setAttribute("height", String(hh));
      b.barra.style.removeProperty("transform");
      b.barra.setAttribute("fill", !visibili ? C("neutro") : g.versione === 0 ? C("ok") : C("avviso"));
      b.lettera.textContent = visibili ? riempi(E.barra_etichetta, { lettera: lettera(g.versione), parole: g.parole }) : " ";
      b.lettera.setAttribute("fill", g.versione === 0 ? C("ok", "testo") : C("avviso", "testo"));
    });
    V.giro.textContent = visibili ? riempi(E.giro_generazione, { n: giro + 1 }) : " ";
    if (visibili) {
      V.numero.textContent = String(comp.variabilita);
      V.numero.setAttribute("fill", comp.variabilita >= P.soglia_variabilita_alta ? C("avviso", "testo") : C("ok", "testo"));
      V.cont1.textContent = comp.variabilita === 1 ? E.versioni_1 : E.versioni;
      V.cont2.textContent = E.su_cinque;
    } else {
      V.numero.textContent = " ";
      V.cont1.textContent = E.in_attesa;
      V.cont2.textContent = " ";
    }
  }
  function disegnaDestra(st, comp) {
    boxEmail.replaceChildren(...comp.righe.map((r) => h("div", { class: [r.tipo, r.difetto ? "difetto" : ""].join(" ").trim() }, r.tipo === "oggetto" ? `${E.oggetto} ${r.testo}` : r.testo)));
    boxDifetti.replaceChildren(...(comp.spiegazioni.length
      ? comp.spiegazioni.filter((x) => s.generato || casoVisto || !["variabilita", "ambiguo"].includes(x.id) || s.passo === "blocchi" || s.passo === "dubbio").map((x) => h("div", { class: "male" }, h("b", {}, x.nome), x.testo))
      : [h("div", { class: "ok" }, E.nessun_difetto)]));
    const conGen = s.passo === "esempi" || s.passo === "ambiguo";
    titoloGen.classList.toggle("nascosto", !conGen);
    boxGen.classList.toggle("nascosto", !conGen);
    if (conGen) boxGen.replaceChildren(...(s.generato
      ? [...comp.generazioni.map((g, i) => h("div", { class: g.versione === 0 ? "ok" : "avviso" }, riempi(E.riga_generazione, { numero: i + 1, parole: g.parole, lettera: lettera(g.versione) }))),
        h("div", { class: comp.variabilita >= P.soglia_variabilita_alta ? "avviso" : "ok" }, h("b", {}, comp.variabilita === 1 ? E.sintesi_generazioni_1 : riempi(E.sintesi_generazioni, { n: comp.variabilita })))]
      : [h("div", {}, E.generazioni_attesa)]));
    const conVer = s.passo === "decidi";
    // nel «Decidi tu» il controllo sta in cima alla finestra 4
    if (conVer && destra.firstChild !== titoloVer) destra.prepend(titoloVer, boxVer);
    if (!conVer && destra.lastChild !== boxVer) destra.append(titoloVer, boxVer);
    titoloVer.classList.toggle("nascosto", !conVer);
    boxVer.classList.toggle("nascosto", !conVer);
    if (conVer) boxVer.replaceChildren(...(esitoVerifica
      ? [...esitoVerifica.righe.map((r) => h("div", { class: r.esito === "giusto" ? "ok" : "male" }, r.testo)), h("div", { class: esitoVerifica.giuste === esitoVerifica.totali ? "ok" : "avviso" }, h("b", {}, esitoVerifica.sintesi))]
      : [h("div", {}, E.verifica_attesa)]));
  }
  function aggiornaComandi() {
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    for (const g of s.comandi) comandi.append(gruppi[g]); // nell'ordine del passo: il primo è quello che il «Prova tu» chiede per primo
    nessuno.classList.toggle("nascosto", s.comandi.length > 0);
    segTesto.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.vincoli_testo)));
    segLead.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.lead)));
    for (const c of sc.casi) { tendine[c.id].value = s.scelte[c.id] || ""; righeCaso[c.id].classList.toggle("visto", casoVisto === c.id); }
    disegnaBlocchi();
  }
  /** Stato fermo completo (nessuna animazione): la base da cui parte ogni gesto. */
  function disegnaFermo() {
    const st = statoMostrato();
    const comp = componi(sc, st, giro);
    disegnaTessere(st, comp);
    costruisciRighe(comp, false);
    costruisciFili(st, comp, false);
    disegnaGenerazioni(comp, s.generato && !casoVisto);
    V.gGen.style.setProperty("opacity", s.comandi.includes("genera") ? "1" : String(kit.SCENA.sbiadito));
    V.emailTitolo.textContent = casoVisto ? `${E.email} · ${riempi(E.email_n, { n: sc.casi.findIndex((c) => c.id === casoVisto) + 1 })}` : E.email;
    V.gNote.replaceChildren();
    for (const t of V.gettoni) t.setAttribute("opacity", "0");
    V.penna.setAttribute("opacity", "0");
    V.busta.setAttribute("opacity", "0");
    disegnaDestra(st, comp);
    aggiornaComandi();
    return { st, comp };
  }

  // ------------------------------------------------ animazioni
  /** I blocchi accesi viaggiano nell'agente, la penna scrive le righe una alla volta, poi i difetti si accendono. */
  async function scriviEmail(st, comp, o = {}) {
    costruisciRighe(comp, true);
    costruisciFili(st, comp, true);
    const accesi = st.ordine.map((id, i) => ({ id, i })).filter((x) => st.attivi[x.id]);
    const viaggi = accesi.map(({ i }) => {
      const g = V.gettoni[i];
      g.setAttribute("opacity", "1");
      return R.viaggia(g, V.cavi[i].tr, { durata: D.viaggio * 0.6 }).then((ok) => { g.setAttribute("opacity", "0"); return ok; });
    });
    if (!(await Promise.all(viaggi)).every(Boolean)) return false;
    if (!(await R.pulsa(V.agente, { scala: 1.12, durata: D.media }))) return false;
    for (const riga of V.righe) {
      const tr = kit.tracciato(segmentiPenna(riga.k));
      V.penna.setAttribute("opacity", "1");
      if (!(await R.viaggia(V.penna, tr, { durata: (o.msRiga ?? P.ms_riga) * 0.7 }))) return false;
      if (!(await R.anima(riga.g, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: P.ms_riga * 0.6 }))) return false;
    }
    V.penna.setAttribute("opacity", "0");
    const difettose = V.righe.filter((x) => x.r.difetto);
    if (!difettose.length) return true;
    const lavori = difettose.map((x) => R.anima(x.segno, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve }).then(() => R.scuoti(x.g)));
    for (const f of V.fili) { f.p.setAttribute("opacity", "0.9"); lavori.push(R.traccia(f.p, f.tr.lunghezza, { durata: D.media })); }
    return (await Promise.all(lavori)).every(Boolean);
  }
  async function genera() {
    R.annulla();
    if (premuto) giro += 1; // ogni nuova pressione mostra la serie dopo: due pressioni di fila non danno mai le stesse barre
    premuto = true;
    s.generato = true;
    const { comp } = disegnaFermo();
    disegnaGenerazioni(comp, false);
    V.giro.textContent = riempi(E.giro_generazione, { n: giro + 1 });
    R.pulsa(V.giro, { scala: 1.15 });
    if (!(await R.pulsa(V.agente, { scala: 1.12, durata: D.media }))) return false;
    for (let i = 0; i < numeroGenerazioni(sc); i++) {
      const g = comp.generazioni[i];
      const b = V.barre[i];
      V.busta.setAttribute("opacity", "1");
      if (!(await R.viaggia(V.busta, kit.tracciato(segmentiBusta(i)), { durata: P.ms_generazione * 2 }))) return false;
      V.busta.setAttribute("opacity", "0");
      const hh = altezzaBarra(sc, g.parole);
      b.barra.setAttribute("y", String(F.gen.base - hh));
      b.barra.setAttribute("height", String(hh));
      b.barra.setAttribute("fill", g.versione === 0 ? C("ok") : C("avviso"));
      b.barra.style.setProperty("transform-box", "fill-box");
      b.barra.style.setProperty("transform-origin", "50% 100%");
      if (!(await R.anima(b.barra, [{ transform: "scaleY(0.1)" }, { transform: "scaleY(1)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
      b.lettera.textContent = riempi(E.barra_etichetta, { lettera: lettera(g.versione), parole: g.parole });
      b.lettera.setAttribute("fill", g.versione === 0 ? C("ok", "testo") : C("avviso", "testo"));
      const corrente = new Set(comp.generazioni.slice(0, i + 1).map((x) => x.versione)).size;
      V.numero.setAttribute("fill", corrente >= P.soglia_variabilita_alta ? C("avviso", "testo") : C("ok", "testo"));
      V.cont1.textContent = corrente === 1 ? E.versioni_1 : E.versioni;
      V.cont2.textContent = E.su_cinque;
      const prima = i === 0 ? 0 : new Set(comp.generazioni.slice(0, i).map((x) => x.versione)).size;
      if (!(await R.contatore(V.numero, prima, corrente, { durata: D.breve }))) return false;
      if (corrente > prima) R.pulsa(V.numero, { scala: 1.2 });
    }
    return true;
  }
  /** Gesto dello studente sui blocchi (accendi/spegni, ordine, lead, testo dei vincoli). */
  async function cambia(diff) {
    const vecchio = { ordine: s.ordine.slice(), attivi: { ...s.attivi } };
    Object.assign(s, diff);
    casoVisto = null;
    if (diff.attivi || diff.vincoli_testo || diff.lead || diff.ordine) s.generato = false;
    R.annulla();
    const { st, comp } = disegnaFermo();
    // l'ordine si vede cambiare: le tessere scivolano dal posto vecchio al nuovo
    if (diff.ordine) {
      const spostamenti = sc.blocchi.filter((b) => vecchio.ordine.indexOf(b.id) !== st.ordine.indexOf(b.id)).map((b) => {
        const da = posTessera(vecchio.ordine.indexOf(b.id)), a = posTessera(st.ordine.indexOf(b.id));
        return R.anima(V.tessere[b.id].g, [{ transform: `translate(${da.x}px, ${da.y}px)` }, { transform: `translate(${a.x}px, ${a.y}px)` }], { durata: D.media, curva: kit.CURVE.muove });
      });
      if (!(await Promise.all(spostamenti)).every(Boolean)) return false;
    }
    // il blocco appena acceso o spento pulsa
    if (diff.attivi) for (const k of Object.keys(diff.attivi)) if (diff.attivi[k] !== vecchio.attivi[k] && V.tessere[k]) R.pulsa(V.tessere[k].fondo, { scala: 1.04 });
    return scriviEmail(st, comp);
  }
  async function guarda(caso) {
    R.annulla();
    casoVisto = caso;
    const { st, comp } = disegnaFermo();
    return scriviEmail(st, comp, { msRiga: P.ms_riga * 0.7 });
  }
  function scegli(caso, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[caso] = valore; else delete scelte[caso];
    s.scelte = scelte;
    s.verificato = false;
    esitoVerifica = null;
    disegnaDestra(statoMostrato(), componi(sc, statoMostrato(), giro));
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    esitoVerifica = verifica(sc, s, giro);
    const esito = esitoVerifica;
    for (let i = 0; i < sc.casi.length; i++) {
      const c = sc.casi[i];
      casoVisto = c.id;
      const { st, comp } = disegnaFermo();
      boxVer.replaceChildren(...esito.righe.slice(0, i).map((r) => h("div", { class: r.esito === "giusto" ? "ok" : "male" }, r.testo)));
      if (!(await scriviEmail(st, comp, { msRiga: P.ms_riga * 0.5 }))) return false;
      const scelto = s.scelte[c.id];
      if (scelto) {
        // il blocco scelto si riaccende e l'agente riscrive l'email
        const dopo = statoCaso(sc, s, c.id, scelto);
        const compDopo = componi(sc, dopo, giro);
        if (!(await R.pulsa(V.tessere[scelto].fondo, { scala: 1.08 }))) return false;
        disegnaTessere(dopo, compDopo);
        if (!(await scriviEmail(dopo, compDopo, { msRiga: P.ms_riga * 0.5 }))) return false;
      }
      const r = esito.righe[i];
      const n = R.nota(V.gNote, { x: F.email.x + F.email.w - 14, y: F.email.y + F.email.h - 14, ancora: "end", testo: r.esito === "giusto" ? E.nota_giusto : E.nota_sbagliato, ruolo: r.esito === "giusto" ? "ok" : "errore", grassetto: true, max: limiti().nota.max });
      if (!(await n.comparsa)) return false;
      if (!(await R.attendi(D.pausa * 1.5))) return false;
    }
    casoVisto = null;
    disegnaFermo();
    const fine = R.nota(V.gNote, { x: F.email.x + F.email.w / 2, y: F.email.y + F.email.h - 40, ancora: "middle", testo: esito.sintesi, ruolo: esito.giuste === esito.totali ? "ok" : "avviso", grassetto: true, max: limiti().sintesi.max, maxRighe: 2 });
    return fine.comparsa;
  }
  // primo piano: il testo intero del blocco cliccato
  function apriBlocco(id) {
    if (primo) { const p = primo; primo = null; p.chiudi(); return; }
    const st = statoMostrato();
    const r = riquadroTessera(slot(st, id));
    const a = { x: 40, y: 70, w: F.vb.w - 80, h: 220 };
    primo = R.primoPiano(S.sopra, {
      da: { x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 }, a, ruolo: "agente", sfondo: [cam],
      costruisci: (g, box) => {
        g.append(tx({ x: box.x + 20, y: box.y + 34, "font-size": kit.TIPO.titolo, "font-weight": 800, fill: C("agente", "testo") }, nomeBlocco(id)));
        g.append(tx({ x: box.x + 20, y: box.y + 60, "font-size": PX.testo, fill: C("tenue") }, st.attivi[id] ? sc.stati_blocco.acceso : sc.stati_blocco.spento));
        g.append(tx({ class: "ka-mono", x: box.x + 20, y: box.y + 92, "font-size": PX.testo, fill: C("inchiostro") }, kit.aCapoPx(testoBlocco(sc, st, id), PX.testo, box.w - 40, { mono: true })));
        g.append(tx({ x: box.x + box.w - 20, y: box.y + box.h - 14, "text-anchor": "end", "font-size": PX.testo, fill: C("tenue") }, E.chiudi));
      },
    });
    R.cliccabile(primo.g, E.chiudi, () => apriBlocco(id));
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!Array.isArray(nuovo.comandi)) throw new Error("stato_animazione: comandi deve essere un elenco");
    for (const g of nuovo.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    for (const [id, v] of Object.entries(nuovo.scelte || {})) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!ORDINE0.includes(v)) throw new Error(`stato_animazione: blocco sconosciuto «${v}»`);
    }
    for (const k of ["generato", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    componi(sc, nuovo, 0); // valida attivi, ordine, testo dei vincoli e lead (errore esplicito)
    Object.assign(s, nuovo, { attivi: { ...nuovo.attivi }, ordine: [...nuovo.ordine], comandi: [...nuovo.comandi], scelte: { ...(nuovo.scelte || {}) } });
    casoVisto = null;
    giro = 0; premuto = false; // ogni passo riparte dalla prima serie di generazioni
    esitoVerifica = s.verificato ? verifica(sc, s, giro) : null;
    if (primo) { primo.g.remove(); primo = null; }
    R.annulla();
    const { st, comp } = disegnaFermo();
    // ingresso del passo: l'agente scrive l'email delle istruzioni di questo passo
    scriviEmail(st, comp, { msRiga: P.ms_riga * 0.6 });
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, cambia, genera, guarda, scegli, controlla, componi: () => componi(sc, statoMostrato(), giro), giro: () => giro, casoVisto: () => casoVisto },
  };
}
