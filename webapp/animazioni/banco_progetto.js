// Lezioni del NUCLEO di O10 «Progetto finale: l'agente CRM completo» (LOTTO 3, PO10.N1…PO10.N8), con il kit delle
// animazioni (contesto.kit). Un solo banco per tutto il modulo e una sola storia: l'agente delle risposte del CRM
// aziendale, montato in quattro tappe con i pezzi insegnati dalle schede di nucleo degli anelli 0-9. Ogni pezzo porta
// scritto da quale scheda viene («da O1 · 4»). Ogni scheda sceglie nello scenario il «formato» della scena:
//   mappa   le quattro tappe una alla volta, i loro pezzi, i pezzi pronti; da dove viene un pezzo
//   lista   la lista di consegna: voce, file che la dimostra, che cosa dice il correttore; spuntare solo il vero
//   tappa   i quattro pezzi di una tappa: una decisione per pezzo, la luce del correttore, la prova della tappa
//   segui   una risposta di un lead attraverso sei riquadri; un pezzo rotto: dove si ferma, chi se ne accorge
//   casi    una situazione alla volta: quale pezzo guardi per primo?
// La scena è un «piano» calcolato da una funzione pura (pianoScena): rettangoli e testi già andati a capo, ciascuno
// con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni comando).
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_progetto";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta

export const FORMATI = ["mappa", "lista", "tappa", "segui", "casi"];
const CHIAVI_V = {
  mappa: ["viste", "mostrata", "pronti", "origine", "previsione"],
  lista: ["spuntate", "sistemati", "consegnata", "pronto", "previsione"],
  tappa: ["tappa", "scelte", "controllati", "prova", "pronti", "previsione"],
  segui: ["guasto", "avanzati", "chi", "previsione"],
  casi: ["casi", "indice", "scelta", "controllato", "giusti", "previsione"],
};
const AZIONI_FISSE = {
  mappa: ["tappa_dopo", "mostra_pronti"],
  lista: ["spunta_tutto", "consegna", "sistema", "mostra_pronto"],
  tappa: ["controlla", "prova", "mostra_pronti"],
  segui: ["passo_dopo", "manda", "chi"],
  casi: ["controlla", "caso_dopo"],
};
// comandi con un prefisso: tappa «pezzo_<id>» = la scelta di un pezzo; casi «guarda_<id>» = il pezzo da guardare
const PREFISSI_SCELTA = { tappa: "pezzo_" };
const PREFISSI_AZIONE = { casi: "guarda_" };
// «prevedi» vale in ogni formato: lo studente sceglie una previsione PRIMA del comando che la mette alla prova
// (scenario.previsioni[passo] = {domanda, comando, quando?, opzioni: [{id, etichetta, giusta, esito_scelta, verdetto}]});
// stesso meccanismo di banco_difese (O9): verdetto prima del fatto, «Non è così: …» se sbagliata, mai rosso
const PREVEDI = "prevedi";
const SCELTE = { mappa: ["origine"], segui: ["guasto"] };
const HA_ALT = { mappa: ["mostra_pronti"], lista: ["spunta_tutto", "mostra_pronto"], tappa: ["mostra_pronti"] };
const PROVE = [null, "ok", "no", "ok_strumenti", "ok_conferma"];
const NESSUNO = "nessuno";

const STILE = `
.lz-${COMPONENTE} .bp-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bp-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .bp-gruppo .btn.bp-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .bp-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
.lz-${COMPONENTE} .bp-gruppo .segmentato { flex-wrap: wrap; }
.lz-${COMPONENTE} .bp-riepilogo { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .bp-riepilogo div { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .bp-riepilogo div.cambiato { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .bp-riepilogo b { font-variant-numeric: tabular-nums; text-align: right; }
.lz-${COMPONENTE} .bp-attesa { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .bp-nota { font-size: 13px; color: var(--ka-tenue); margin: 8px 0 0; }
`;

// ------------------------------------------------------------------ attrezzi (puri)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${JSON.stringify(modello)})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`${COMPONENTE}: segnaposto {${k}} senza valore in «${modello}»`);
    return String(valori[k]);
  });
}
function voce(oggetto, chiave, dove) {
  if (!oggetto || typeof oggetto !== "object" || !(chiave in oggetto)) throw new Error(`${COMPONENTE}: manca «${chiave}» in ${dove}`);
  return oggetto[chiave];
}
/** Un oggetto dello scenario che si lamenta se gli si chiede una voce che non ha (nessun «undefined» nella scena). */
function stretto(oggetto, dove) {
  if (!oggetto || typeof oggetto !== "object") throw new Error(`${COMPONENTE}: manca ${dove}`);
  return new Proxy(oggetto, { get(t, k) { if (typeof k === "symbol") return t[k]; return voce(t, k, dove); } });
}
const T = (sc, k) => voce(sc.testi, k, "scenario.testi");
const E_ = (sc, k) => voce(sc.etichette, k, "scenario.etichette");
const copia = (x) => JSON.parse(JSON.stringify(x));
const trova = (lista, id, dove) => { const x = lista.find((e) => e.id === id); if (!x) throw new Error(`${COMPONENTE}: «${id}» assente da ${dove}`); return x; };
const intero = (x, dove) => { if (!Number.isInteger(x) || x < 0) throw new Error(`${COMPONENTE}: ${dove} deve essere un intero non negativo, non «${x}»`); return x; };
const booleano = (x, dove) => { if (typeof x !== "boolean") throw new Error(`${COMPONENTE}: ${dove} deve essere vero o falso, non «${x}»`); return x; };
const lista = (x, dove) => { if (!Array.isArray(x)) throw new Error(`${COMPONENTE}: ${dove} deve essere un elenco`); return x; };
const fra = (x, ammessi, dove) => { if (!ammessi.includes(x)) throw new Error(`${COMPONENTE}: ${dove} «${x}» (ammessi: ${ammessi.join(", ")})`); return x; };

// ------------------------------------------------------------------ dati del progetto (puri)

/** Tutti i pezzi delle tappe, con la tappa a cui appartengono. */
export function pezzi(sc) {
  return voce(sc, "progetto", "scenario").tappe.flatMap((t) => t.pezzi.map((p) => ({ ...p, tappa: t.id })));
}
export function pezzo(sc, id) { return trova(pezzi(sc), id, "scenario.progetto.tappe"); }
export function tappaDi(sc, id) { return trova(sc.progetto.tappe, id, "scenario.progetto.tappe"); }
/** La scheda da cui viene un pezzo: {codice, titolo} (titolo solo per le schede di nucleo; la frase da ricordare sta nel pezzo). */
export function origine(sc, pid) { return voce(sc.progetto.origini, pid, "scenario.progetto.origini"); }
/** «da O1 · 4»: il codice della scheda di origine come lo vede lo studente. */
export function daDove(sc, pid) { return riempi(E_(sc, "da_codice"), { codice: origine(sc, pid).codice }); }

function comandoAmmesso(formato, id) {
  if (id === PREVEDI || AZIONI_FISSE[formato].includes(id) || eScelta(formato, id)) return true;
  const p = PREFISSI_AZIONE[formato];
  return !!p && id.startsWith(p) && id.length > p.length;
}
/** I comandi che nella finestra 3 sono una scelta fra opzioni (una sola accesa). */
export function eScelta(formato, id) {
  if (id === PREVEDI || (SCELTE[formato] || []).includes(id)) return true;
  const p = PREFISSI_SCELTA[formato];
  return !!p && id.startsWith(p) && id.length > p.length;
}
/** La previsione chiesta in un passo (null se il passo non ne ha). */
export function previsioneDi(sc, st) {
  if (!st.comandi.includes(PREVEDI)) return null;
  return voce(voce(sc, "previsioni", "scenario"), st.passo, "scenario.previsioni");
}
/** Le due possibilità di un pezzo, nell'ordine scritto nei dati (la giusta non sta sempre prima). */
export function possibilita(sc, pid) {
  const p = pezzo(sc, pid);
  const due = [{ id: "giusta", etichetta: p.giusta }, { id: "sbagliata", etichetta: p.sbagliata }];
  return fra(p.prima, ["giusta", "sbagliata"], `pezzo ${pid}: prima`) === "giusta" ? due : due.reverse();
}
/** Opzioni di una scelta della finestra 3: titolo, [{valore, etichetta}] e il valore attuale. */
export function opzioniScelta(sc, st, id) {
  const v = st.v;
  if (id === PREVEDI) { const P = previsioneDi(sc, st); return { titolo: voce(P, "domanda", "previsione"), opzioni: P.opzioni.map((x) => ({ valore: x.id, etichetta: voce(x, "etichetta", `previsione ${x.id}`) })), attuale: v.previsione }; }
  if (!eScelta(st.formato, id)) throw new Error(`${COMPONENTE}: «${id}» non è una scelta`);
  if (st.formato === "tappa") {
    const pid = id.slice(PREFISSI_SCELTA.tappa.length);
    return { titolo: pezzo(sc, pid).nome, opzioni: possibilita(sc, pid).map((o) => ({ valore: o.id, etichetta: o.etichetta })), attuale: v.scelte[pid] };
  }
  const titolo = voce(voce(sc.comandi, id, "scenario.comandi"), "etichetta", `scenario.comandi.${id}`);
  if (st.formato === "mappa") return { titolo, opzioni: sc.mappa.origini.map((x) => ({ valore: x, etichetta: pezzo(sc, x).nome })), attuale: v.origine };
  return { titolo, opzioni: [{ valore: NESSUNO, etichetta: E_(sc, "guasto_nessuno") }, ...sc.segui.guasti.map((g) => ({ valore: g.id, etichetta: g.nome }))], attuale: v.guasto };
}
/** L'interruttore ha due nomi: etichetta_alt quando è nello stato «cambiato». */
function interruttoreCambiato(st, id) {
  const v = st.v;
  if (st.formato === "mappa" || st.formato === "tappa") return id === "mostra_pronti" && v.pronti;
  if (st.formato === "lista") return (id === "spunta_tutto" && v.spuntate) || (id === "mostra_pronto" && v.pronto);
  return false;
}
/** L'etichetta di un bottone nello stato dato. */
export function etichettaComando(sc, st, id) {
  const def = voce(sc.comandi, id, "scenario.comandi");
  if (interruttoreCambiato(st, id)) return voce(def, "etichetta_alt", `scenario.comandi.${id}`);
  return voce(def, "etichetta", `scenario.comandi.${id}`);
}
const haAlt = (formato, id) => (HA_ALT[formato] || []).includes(id);

/** Controlla uno stato_animazione: chiavi esatte, formato noto, comandi ammessi e presenti nello scenario, dati coerenti. */
export function validaStato(sc, st) {
  const chiavi = Object.keys(st || {}).sort().join();
  if (chiavi !== "comandi,formato,passo,v") throw new Error(`${COMPONENTE}: stato_animazione con chiavi «${chiavi}» (attese comandi, formato, passo, v)`);
  if (!FORMATI.includes(st.formato)) throw new Error(`${COMPONENTE}: formato «${st.formato}» sconosciuto`);
  const attese = [...CHIAVI_V[st.formato]].sort().join();
  if (Object.keys(st.v || {}).sort().join() !== attese) throw new Error(`${COMPONENTE}: stato «${st.formato}» con chiavi «${Object.keys(st.v || {}).sort().join()}» (attese ${attese})`);
  const v = st.v;
  const tappe = voce(voce(sc, "progetto", "scenario"), "tappe", "scenario.progetto");
  if (tappe.length < 1) throw new Error(`${COMPONENTE}: il progetto non ha tappe`);
  for (const t of tappe) {
    if (lista(t.pezzi, `tappa ${t.id}`).length < 2) throw new Error(`${COMPONENTE}: la tappa «${t.id}» ha meno di due pezzi`);
    for (const p of t.pezzi) { voce(origine(sc, p.origine), "titolo", `scheda ${p.origine}`); voce(p, "frase", `pezzo ${p.id}`); for (const a of lista(p.anche, `pezzo ${p.id}: anche`)) origine(sc, a); possibilita(sc, p.id); }
    for (const p of lista(t.pronti, `tappa ${t.id}: pronti`)) origine(sc, p.approfondimento);
  }
  if (!lista(st.comandi, "comandi").length) throw new Error(`${COMPONENTE}: passo «${st.passo}» senza comandi`);
  for (const c of st.comandi) {
    if (!comandoAmmesso(st.formato, c)) throw new Error(`${COMPONENTE}: comando «${c}» non ammesso nel formato «${st.formato}»`);
    if (st.formato === "tappa" && eScelta(st.formato, c) && c !== PREVEDI) {
      const pid = c.slice(PREFISSI_SCELTA.tappa.length);
      if (pezzo(sc, pid).tappa !== v.tappa) throw new Error(`${COMPONENTE}: il pezzo «${pid}» non è della tappa «${v.tappa}»`);
    } else if (st.formato === "casi" && c.startsWith(PREFISSI_AZIONE.casi)) pezzo(sc, c.slice(PREFISSI_AZIONE.casi.length));
    else voce(voce(sc.comandi, c, "scenario.comandi"), "etichetta", `scenario.comandi.${c}`);
    if (eScelta(st.formato, c)) opzioniScelta(sc, st, c);
    if (haAlt(st.formato, c)) voce(sc.comandi[c], "etichetta_alt", `scenario.comandi.${c}`);
  }
  const P = previsioneDi(sc, st);
  if (P) {
    if (!st.comandi.includes(P.comando) || eScelta(st.formato, P.comando)) throw new Error(`${COMPONENTE}: la previsione del passo «${st.passo}» va messa alla prova da un bottone del passo, non da «${P.comando}»`);
    if (P.opzioni.filter((o) => booleano(o.giusta, `previsione ${o.id}`)).length !== 1) throw new Error(`${COMPONENTE}: la previsione del passo «${st.passo}» deve avere una sola opzione giusta`);
    for (const o of P.opzioni) { voce(o, "verdetto", `previsione ${o.id}`); voce(o, "esito_scelta", `previsione ${o.id}`); }
    for (const k of ["previsione_giusta", "previsione_sbagliata", "previsione_non_provata", "esito_prima_previsione"]) T(sc, k);
    condizioneVera(P, v);
    if (v.previsione !== null) trova(P.opzioni, v.previsione, `scenario.previsioni.${st.passo}`);
  } else if (v.previsione !== null) throw new Error(`${COMPONENTE}: previsione «${v.previsione}» in un passo senza «prevedi»`);
  if (st.formato === "mappa") {
    if (intero(v.viste, "viste") > tappe.length) throw new Error(`${COMPONENTE}: viste ${v.viste} oltre le tappe`);
    if (intero(v.mostrata, "mostrata") > v.viste || (v.viste > 0 && v.mostrata < 1)) throw new Error(`${COMPONENTE}: tappa mostrata ${v.mostrata} fuori da 1…${v.viste}`);
    booleano(v.pronti, "pronti");
    if (v.origine !== null) fra(v.origine, lista(sc.mappa.origini, "scenario.mappa.origini"), "origine");
    for (const x of sc.mappa.origini) pezzo(sc, x);
    for (const k of voce(sc.mappa, "compito", "scenario.mappa")) if (typeof k !== "string") throw new Error(`${COMPONENTE}: compito dell'agente non è un testo`);
    origine(sc, voce(sc.progetto, "globale", "scenario.progetto").origini[0]);
  }
  if (st.formato === "lista") {
    const D = sc.lista;
    for (const id of [...D.voci, ...D.giuste_da_subito]) pezzo(sc, id);
    for (const id of D.giuste_da_subito) if (!D.voci.includes(id)) throw new Error(`${COMPONENTE}: «${id}» è giusta da subito ma non è una voce`);
    if (D.giuste_da_subito.length >= D.voci.length) throw new Error(`${COMPONENTE}: nella lista serve almeno una voce da sistemare`);
    trova(tappaDi(sc, D.tappa).pronti, D.pronto, `tappa ${D.tappa}: pronti`);
    booleano(v.spuntate, "spuntate"); booleano(v.consegnata, "consegnata"); booleano(v.pronto, "pronto");
    for (const id of lista(v.sistemati, "sistemati")) { if (!D.voci.includes(id) || D.giuste_da_subito.includes(id)) throw new Error(`${COMPONENTE}: «${id}» non è una voce da sistemare`); }
  }
  if (st.formato === "tappa") {
    const t = tappaDi(sc, v.tappa);
    const ids = t.pezzi.map((p) => p.id).sort().join();
    if (Object.keys(v.scelte || {}).sort().join() !== ids) throw new Error(`${COMPONENTE}: scelte con pezzi «${Object.keys(v.scelte || {}).sort().join()}» (attesi ${ids})`);
    for (const [pid, s] of Object.entries(v.scelte)) if (s !== null) fra(s, ["giusta", "sbagliata"], `scelta di ${pid}`);
    for (const pid of lista(v.controllati, "controllati")) if (!(pid in v.scelte)) throw new Error(`${COMPONENTE}: «${pid}» controllato ma non è della tappa`);
    fra(v.prova, PROVE, "prova");
    booleano(v.pronti, "pronti");
    const pr = voce(t, "prova", `tappa ${t.id}`);
    for (const pid of lista(pr.pezzi, `prova della tappa ${t.id}`)) if (!(pid in v.scelte)) throw new Error(`${COMPONENTE}: la prova della tappa «${t.id}» guarda «${pid}», che non è della tappa`);
  }
  if (st.formato === "segui") {
    const D = sc.segui;
    if (lista(D.stazioni, "stazioni").length < 3) throw new Error(`${COMPONENTE}: servono almeno tre riquadri`);
    for (const s of D.stazioni) { voce(D.fatto, s.id, "scenario.segui.fatto"); if (s.origine !== null) origine(sc, s.origine); }
    for (const g of D.guasti) {
      if (g.ferma !== null) trova(D.stazioni, g.ferma, "scenario.segui.stazioni");
      for (const k of Object.keys(g.cambia)) trova(D.stazioni, k, "scenario.segui.stazioni");
      origine(sc, g.chi_origine);
    }
    if (v.guasto !== NESSUNO) trova(D.guasti, v.guasto, "scenario.segui.guasti");
    if (intero(v.avanzati, "avanzati") > fineCorsa(sc, v.guasto)) throw new Error(`${COMPONENTE}: avanzati ${v.avanzati} oltre il riquadro in cui si ferma`);
    booleano(v.chi, "chi");
  }
  if (st.formato === "casi") {
    const D = sc.casi;
    if (!lista(v.casi, "casi").length) throw new Error(`${COMPONENTE}: passo «casi» senza casi`);
    if (v.scelta !== null) pezzo(sc, v.scelta);
    if (intero(v.indice, "indice") >= v.casi.length) throw new Error(`${COMPONENTE}: indice ${v.indice} oltre i casi`);
    booleano(v.controllato, "controllato");
    const offerti = pezziOfferti(st);
    if (offerti.length < 2) throw new Error(`${COMPONENTE}: passo «${st.passo}» con meno di due pezzi da scegliere`);
    for (const id of v.casi) {
      const caso = trova(D.elenco, id, "scenario.casi.elenco");
      if (!offerti.includes(caso.giusto)) throw new Error(`${COMPONENTE}: il pezzo giusto del caso «${id}» non è fra quelli del passo «${st.passo}»`);
      for (const o of offerti) voce(caso.spiega, o, `scenario.casi.elenco.${id}.spiega`);
    }
    for (const g of lista(v.giusti, "giusti")) trova(D.elenco, g, "scenario.casi.elenco");
  }
  return true;
}

// ------------------------------------------------------------------ regole di ogni scena (pure)

/** casi: i pezzi che il passo offre (i comandi guarda_<id>, nell'ordine dei comandi). */
export function pezziOfferti(st) {
  const p = PREFISSI_AZIONE.casi;
  return st.comandi.filter((x) => x.startsWith(p)).map((x) => x.slice(p.length));
}

/** lista: che cosa dice il correttore di una voce: da_fare (prima della consegna), dimostrato, non_dimostrato. */
export function verdettoVoce(sc, v, id) {
  if (!v.consegnata) return "da_fare";
  return sc.lista.giuste_da_subito.includes(id) || v.sistemati.includes(id) ? "dimostrato" : "non_dimostrato";
}
/** lista: voci dimostrate dallo studente (il pezzo pronto non conta) e voci spuntate ma false. */
export function contiLista(sc, v) {
  const verdetti = sc.lista.voci.map((id) => verdettoVoce(sc, v, id));
  const dimostrate = verdetti.filter((x) => x === "dimostrato").length;
  const false_ = v.spuntate ? verdetti.filter((x) => x === "non_dimostrato").length : 0;
  return { dimostrate, false: false_, voci: sc.lista.voci.length, lista_vale: v.consegnata && v.spuntate && false_ === 0 && dimostrate === sc.lista.voci.length };
}

/** tappa: la luce di un pezzo: da_fare (non scelto o non controllato), dimostrato, non_dimostrato. */
export function luce(v, pid) {
  if (v.scelte[pid] === null || !v.controllati.includes(pid)) return "da_fare";
  return v.scelte[pid] === "giusta" ? "dimostrato" : "non_dimostrato";
}
/** tappa: quanti pezzi il correttore dice dimostrati e quanti non dimostrati. */
export function contiTappa(sc, v) {
  const ids = Object.keys(v.scelte);
  return { dimostrati: ids.filter((p) => luce(v, p) === "dimostrato").length, non: ids.filter((p) => luce(v, p) === "non_dimostrato").length, pezzi: ids.length };
}
/** tappa: l'esito della prova della tappa con le scelte date (null se manca una scelta che la prova guarda).
 *  Con più pezzi (tappa 4) basta il primo giusto, nell'ordine dei pezzi della prova: «ok_<pezzo>». */
export function esitoProva(sc, v) {
  const pr = tappaDi(sc, v.tappa).prova;
  if (pr.pezzi.some((p) => v.scelte[p] === null)) return null;
  const giusto = pr.pezzi.find((p) => v.scelte[p] === "giusta");
  if (pr.pezzi.length === 1) return giusto ? "ok" : "no";
  return giusto ? `ok_${giusto}` : "no";
}

/** segui: l'indice (da 1) del riquadro in cui la risposta si ferma con quel guasto, o l'ultimo se arriva in fondo. */
export function fineCorsa(sc, guasto) {
  const D = sc.segui;
  if (guasto === NESSUNO) return D.stazioni.length;
  const g = trova(D.guasti, guasto, "scenario.segui.guasti");
  return g.ferma === null ? D.stazioni.length : D.stazioni.findIndex((s) => s.id === g.ferma) + 1;
}
/** segui: che cosa scrive un riquadro: quello di sempre o quello cambiato dal guasto. */
export function fattoStazione(sc, guasto, sid) {
  const D = sc.segui;
  const g = guasto === NESSUNO ? null : trova(D.guasti, guasto, "scenario.segui.guasti");
  if (g && sid in g.cambia) return { testo: g.cambia[sid], cambiato: true };
  return { testo: voce(D.fatto, sid, "scenario.segui.fatto"), cambiato: false };
}

// ------------------------------------------------------------------ esecuzione dei comandi (pura)

/**
 * Esegue un comando. Restituisce { stato, eventi, esito }: eventi = che cosa animare; esito = {classe:
 * ok|avviso|male, testo} per la finestra 4 (null dopo «ricomincia»). Lo stato di partenza non cambia.
 * Eventi: {tipo: entra|pulsa|scuoti, g} su un gruppo della scena; {tipo: pausa}; {tipo: avanza, da, a} (segui: la
 * risposta passa un riquadro alla volta).
 */
export function esegui(sc, stato, azione, iniziale) {
  if (azione === "ricomincia") return { stato: copia(iniziale), eventi: [], esito: null };
  const P = previsioneDi(sc, stato);
  if (!P || azione !== P.comando) return senzaSegni(eseguiComando(sc, stato, azione, iniziale));
  const r = eseguiComando(sc, stato, azione, iniziale);
  // senza previsione il comando si ferma solo nella situazione di cui parla la domanda
  if (stato.v.previsione === null) {
    if (!condizioneVera(P, r.stato.v)) return senzaSegni(r);
    return { stato: copia(stato), eventi: [], esito: { classe: "avviso", testo: T(sc, "esito_prima_previsione") } };
  }
  // il verdetto arriva quando il comando mostra ciò che la domanda chiede, e viene PRIMA del fatto; sbagliare non è rosso
  if (r.provata === false) return senzaSegni(r);
  if (!condizioneVera(P, r.stato.v)) return { ...senzaSegni(r), esito: { classe: r.esito.classe, testo: `${r.esito.testo} ${riempi(T(sc, "previsione_non_provata"), { ricomincia: E_(sc, "ricomincia") })}` } };
  const o = trova(P.opzioni, stato.v.previsione, `scenario.previsioni.${stato.passo}`);
  const verdetto = riempi(T(sc, o.giusta ? "previsione_giusta" : "previsione_sbagliata"), { scelta: voce(o, "etichetta", `previsione ${o.id}`), verdetto: o.verdetto });
  return { ...senzaSegni(r), esito: { classe: o.giusta ? "ok" : "avviso", testo: `${verdetto} ${r.esito.testo}` } };
}
const senzaSegni = (r) => ({ stato: r.stato, eventi: r.eventi, esito: r.esito });
/** Vero se lo stato è quello di cui parla la domanda della previsione (scenario.previsioni[passo].quando, facoltativo:
 *  chiave dello stato → valore; un oggetto si confronta voce per voce, un elenco come insieme). */
export function condizioneVera(P, v) {
  if (!("quando" in P)) return true;
  const uguale = (a, b) => {
    if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every((x) => a.includes(x));
    if (b && typeof b === "object") return a && typeof a === "object" && Object.entries(b).every(([k, x]) => uguale(a[k], x));
    return a === b;
  };
  return Object.entries(P.quando).every(([k, atteso]) => {
    if (!(k in v)) throw new Error(`${COMPONENTE}: la condizione della previsione cita «${k}», che non è nello stato`);
    return uguale(v[k], atteso);
  });
}

function eseguiComando(sc, stato, azione, iniziale) {
  if (!comandoAmmesso(stato.formato, azione) || eScelta(stato.formato, azione)) throw new Error(`${COMPONENTE}: azione sconosciuta «${azione}» nel formato «${stato.formato}»`);
  const s = copia(stato);
  const v = s.v;
  const eventi = [];
  const fine = (classe, k, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(T(sc, k), val) } });
  const dice = (classe, testo, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(testo, val) } });
  // un esito che non mostra ancora il risultato chiesto da una previsione: la previsione non si giudica qui
  const manca = (r) => ({ ...r, provata: false });

  if (s.formato === "mappa") {
    const n = sc.progetto.tappe.length;
    if (azione === "tappa_dopo") {
      v.viste = Math.min(v.viste + 1, n);
      v.mostrata = v.mostrata >= n ? 1 : v.mostrata + 1;
      const t = sc.progetto.tappe[v.mostrata - 1];
      eventi.push({ tipo: "entra", g: "tappa" }, { tipo: "pulsa", g: `linguetta_${v.mostrata}` });
      return fine("avviso", "esito_tappa", { k: v.mostrata, n, titolo: t.titolo, pezzi: t.pezzi.length });
    }
    // mostra_pronti
    v.pronti = !v.pronti;
    if (!v.pronti) return fine("avviso", "esito_pronti_nascosti");
    if (v.mostrata === 0) return fine("avviso", "esito_pronti_senza_tappa");
    eventi.push({ tipo: "entra", g: "pronti" });
    const t = sc.progetto.tappe[v.mostrata - 1];
    return fine("avviso", "esito_pronti", { k: v.mostrata, n: t.pronti.length });
  }

  if (s.formato === "lista") {
    const D = sc.lista;
    if (azione === "spunta_tutto") {
      v.spuntate = !v.spuntate;
      v.consegnata = false;
      eventi.push({ tipo: "pulsa", g: "voci" });
      return manca(fine("avviso", v.spuntate ? "esito_spuntate" : "esito_spunte_tolte"));
    }
    if (azione === "sistema") {
      const prossima = D.voci.find((id) => !D.giuste_da_subito.includes(id) && !v.sistemati.includes(id));
      if (!prossima) return fine("avviso", "esito_niente_da_sistemare");
      v.sistemati.push(prossima);
      v.consegnata = false;
      eventi.push({ tipo: "pulsa", g: `voce_${prossima}` });
      const p = pezzo(sc, prossima);
      return fine("avviso", "esito_sistemato", { nome: p.nome, file: p.file });
    }
    if (azione === "mostra_pronto") {
      v.pronto = !v.pronto;
      if (!v.pronto) return fine("avviso", "esito_pronto_nascosto");
      eventi.push({ tipo: "entra", g: "pronto" });
      return fine("avviso", "esito_pronto");
    }
    // consegna: il correttore controlla ogni voce
    v.consegnata = true;
    const c = contiLista(sc, v);
    eventi.push({ tipo: "pulsa", g: "correttore" }, { tipo: "pausa" }, { tipo: "pulsa", g: "contatore" });
    if (!v.spuntate) return fine("avviso", "esito_consegna_senza_spunte", { k: c.dimostrate, n: c.voci });
    if (c.false) return fine("avviso", "esito_consegna_falsa", { k: c.false });
    return fine("ok", "esito_consegna_vera", { k: c.dimostrate, n: c.voci });
  }

  if (s.formato === "tappa") {
    const t = tappaDi(sc, v.tappa);
    if (azione === "controlla") {
      const senza = t.pezzi.filter((p) => v.scelte[p.id] === null);
      if (senza.length) return fine("avviso", "esito_scegli_prima", { nome: senza[0].nome });
      v.controllati = t.pezzi.map((p) => p.id);
      for (const p of t.pezzi) eventi.push({ tipo: v.scelte[p.id] === "giusta" ? "pulsa" : "scuoti", g: `pezzo_${p.id}` });
      const c = contiTappa(sc, v);
      const no = t.pezzi.filter((p) => v.scelte[p.id] === "sbagliata");
      if (!no.length) return fine("ok", "esito_tutti_dimostrati", { n: c.pezzi });
      return dice("avviso", `${riempi(T(sc, "esito_alcuni_no"), { k: c.dimostrati, n: c.pezzi })} ${no.map((p) => riempi(T(sc, "esito_perche_no"), { nome: p.nome, perche: p.perche_no })).join(" ")}`);
    }
    if (azione === "prova") {
      const e = esitoProva(sc, v);
      if (e === null) return manca(fine("avviso", "esito_prova_scegli", { nome: pezzo(sc, t.prova.pezzi.find((p) => v.scelte[p] === null)).nome }));
      v.prova = e;
      eventi.push({ tipo: "entra", g: "prova" }, { tipo: e === "no" ? "scuoti" : "pulsa", g: "prova" });
      // il danno è rosso solo con la scena com'era all'inizio del passo; una scelta sbagliata dello studente è un avviso
      const come_inizio = t.prova.pezzi.every((p) => v.scelte[p] === iniziale.v.scelte[p]);
      return dice(e === "no" ? (come_inizio ? "male" : "avviso") : "ok", voce(t.prova, e, `prova della tappa ${t.id}`));
    }
    // mostra_pronti
    v.pronti = !v.pronti;
    if (!v.pronti) return fine("avviso", "esito_pronti_nascosti");
    eventi.push({ tipo: "entra", g: "pronti" });
    return fine("avviso", "esito_pronti_tappa", { n: t.pronti.length });
  }

  if (s.formato === "segui") {
    const D = sc.segui;
    const fineK = fineCorsa(sc, v.guasto);
    const g = v.guasto === NESSUNO ? null : trova(D.guasti, v.guasto, "scenario.segui.guasti");
    const arrivo = () => {
      if (!g) return dice("ok", T(sc, "esito_arrivata"));
      const ferma = g.ferma !== null;
      return dice(ferma ? "ok" : "avviso", g.esito);
    };
    if (azione === "passo_dopo") {
      if (v.avanzati >= fineK) return manca(fine("avviso", "esito_gia_in_fondo"));
      v.avanzati += 1;
      const st_ = D.stazioni[v.avanzati - 1];
      eventi.push({ tipo: "entra", g: `stazione_${st_.id}` });
      if (v.avanzati < fineK) return manca(fine("avviso", "esito_riquadro", { k: v.avanzati, nome: st_.nome, fatto: fattoStazione(sc, v.guasto, st_.id).testo }));
      return arrivo();
    }
    if (azione === "manda") {
      eventi.push({ tipo: "avanza", da: 1, a: fineK });
      v.avanzati = fineK;
      v.chi = false;
      return arrivo();
    }
    // chi: chi se ne accorge
    if (!g) return fine("avviso", "esito_chi_senza_guasto");
    if (v.avanzati < fineK) return fine("avviso", "esito_chi_prima_manda");
    v.chi = true;
    eventi.push({ tipo: "entra", g: "chi" });
    const o = origine(sc, g.chi_origine);
    return dice("ok", `${g.chi} ${riempi(T(sc, "esito_ripassa"), { codice: o.codice, titolo: o.titolo })}`);
  }

  // casi
  const D = sc.casi;
  const caso = trova(D.elenco, v.casi[v.indice], "scenario.casi.elenco");
  if (azione === "caso_dopo") {
    v.indice = (v.indice + 1) % v.casi.length;
    v.scelta = null;
    v.controllato = false;
    eventi.push({ tipo: "entra", g: "caso" });
    return fine("avviso", "esito_caso", { k: v.indice + 1, n: v.casi.length });
  }
  if (azione === "controlla") {
    if (v.controllato) return fine("avviso", "esito_gia_controllato");
    if (v.scelta === null) return fine("avviso", "esito_prima_pezzo");
    const spiega = voce(caso.spiega, v.scelta, `scenario.casi.elenco.${caso.id}.spiega`);
    eventi.push({ tipo: "pulsa", g: `pezzo_${v.scelta}` });
    if (v.scelta !== caso.giusto) return dice("avviso", `${T(sc, "sbagliato")} ${spiega}`);
    v.controllato = true;
    if (!v.giusti.includes(caso.id)) v.giusti.push(caso.id);
    const o = origine(sc, pezzo(sc, caso.giusto).origine);
    return dice("ok", `${T(sc, "giusto")} ${spiega} ${riempi(T(sc, "esito_ripassa"), { codice: o.codice, titolo: o.titolo })}`);
  }
  const p = pezzo(sc, azione.slice(PREFISSI_AZIONE.casi.length));
  if (v.controllato) return fine("avviso", "esito_gia_controllato");
  v.scelta = p.id;
  return fine("avviso", "esito_pezzo_scelto", { nome: p.nome });
}

/** Cambia una scelta della finestra 3. */
export function scegli(sc, stato, scelta, valore) {
  if (!eScelta(stato.formato, scelta)) throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
  const s = copia(stato);
  const v = s.v;
  if (scelta === PREVEDI) {
    const o = trova(previsioneDi(sc, s).opzioni, valore, `scenario.previsioni.${s.passo}`);
    v.previsione = o.id;
    return { stato: s, eventi: [], esito: { classe: "avviso", testo: o.esito_scelta } };
  }
  if (s.formato === "tappa") {
    const pid = scelta.slice(PREFISSI_SCELTA.tappa.length);
    const o = trova(possibilita(sc, pid), valore, `possibilità di ${pid}`);
    v.scelte[pid] = o.id;
    v.controllati = v.controllati.filter((x) => x !== pid);
    if (tappaDi(sc, v.tappa).prova.pezzi.includes(pid)) v.prova = null;
    return { stato: s, eventi: [{ tipo: "pulsa", g: `pezzo_${pid}` }], esito: { classe: "avviso", testo: riempi(T(sc, "esito_scelta_pezzo"), { nome: pezzo(sc, pid).nome, scelta: o.etichetta }) } };
  }
  if (s.formato === "mappa") {
    const p = pezzo(sc, fra(valore, sc.mappa.origini, "origine"));
    v.origine = p.id;
    const k = sc.progetto.tappe.findIndex((t) => t.id === p.tappa) + 1;
    if (k > v.viste) return { stato: s, eventi: [], esito: { classe: "avviso", testo: riempi(T(sc, "esito_origine_non_vista"), { k }) } };
    v.mostrata = k;
    const o = origine(sc, p.origine);
    return { stato: s, eventi: [{ tipo: "entra", g: "tappa" }, { tipo: "pulsa", g: `riga_${p.id}` }], esito: { classe: "avviso", testo: riempi(T(sc, "esito_origine"), { nome: p.nome, codice: o.codice, titolo: o.titolo, frase: p.frase }) } };
  }
  // segui: il guasto
  if (valore !== NESSUNO) trova(sc.segui.guasti, valore, "scenario.segui.guasti");
  v.guasto = valore;
  v.avanzati = 0;
  v.chi = false;
  const nome = valore === NESSUNO ? E_(sc, "guasto_nessuno") : trova(sc.segui.guasti, valore, "guasti").nome;
  return { stato: s, eventi: [{ tipo: "pulsa", g: "riquadri" }], esito: { classe: "avviso", testo: riempi(T(sc, valore === NESSUNO ? "esito_guasto_nessuno" : "esito_guasto"), { nome }) } };
}

/** Contatori della finestra 4 («Adesso»): [{id, etichetta, valore}], più la previsione scelta se il passo ne ha una. */
export function riepilogo(sc, stato) {
  const righe = riepilogoFormato(sc, stato);
  const P = previsioneDi(sc, stato);
  if (P) righe.push({ id: "previsione", etichetta: E_(sc, "rie_previsione"), valore: stato.v.previsione === null ? E_(sc, "non_ancora") : trova(P.opzioni, stato.v.previsione, "previsione").etichetta });
  return righe;
}
function riepilogoFormato(sc, stato) {
  const v = stato.v;
  const E = stretto(sc.etichette, "scenario.etichette");
  const no = E.non_ancora;
  const r = (id, valore) => ({ id, etichetta: voce(sc.etichette, `rie_${id}`, "scenario.etichette"), valore: String(valore) });
  const kn = (k, n) => riempi(E.k_di_n, { k, n });
  if (stato.formato === "mappa") {
    const t = v.mostrata ? sc.progetto.tappe[v.mostrata - 1] : null;
    return [r("viste", kn(v.viste, sc.progetto.tappe.length)), r("pezzi", t ? t.pezzi.length : no), r("pronti", t && v.pronti ? t.pronti.length : no), r("origine", v.origine && v.mostrata && sc.progetto.tappe[v.mostrata - 1].id === pezzo(sc, v.origine).tappa ? origine(sc, pezzo(sc, v.origine).origine).codice : no)];
  }
  if (stato.formato === "lista") {
    const c = contiLista(sc, v);
    return [r("spuntate", v.spuntate ? E.si : E.no), r("dimostrate", v.consegnata ? kn(c.dimostrate, c.voci) : no), r("false", v.consegnata ? c.false : no), r("pronto", v.pronto ? E.pronto_senza_punti : no)];
  }
  if (stato.formato === "tappa") {
    const t = tappaDi(sc, v.tappa);
    const c = contiTappa(sc, v);
    return [r("dimostrati", kn(c.dimostrati, c.pezzi)), r("non_dimostrati", c.non), r("prova", v.prova === null ? no : voce(t.prova.conta, v.prova, `conta della prova ${t.id}`)), r("pronti", v.pronti ? t.pronti.length : no)];
  }
  if (stato.formato === "segui") {
    const D = sc.segui;
    const fineK = fineCorsa(sc, v.guasto);
    const dove = v.avanzati ? D.stazioni[v.avanzati - 1].nome : no;
    const ferma = v.avanzati === fineK && fineK < D.stazioni.length;
    return [r("guasto", v.guasto === NESSUNO ? E.guasto_nessuno : trova(D.guasti, v.guasto, "guasti").nome), r("dove", dove), r("in_fondo", v.avanzati === 0 ? no : v.avanzati === D.stazioni.length ? E.si : ferma ? E.fermata : E.no)];
  }
  return [r("caso", kn(v.indice + 1, v.casi.length)), r("giusti", v.giusti.length)];
}

// ------------------------------------------------------------------ geometria e piano della scena (puri)

/** Va a capo per caratteri (testo monospazio) dentro una larghezza. */
export function aCapoMono(testo, w, px = PX.mono) {
  const max = Math.max(8, Math.floor(w / (px * MONO)));
  const out = [];
  let resto = String(testo);
  while (resto.length > max) {
    let taglio = resto.lastIndexOf(" ", max);
    if (taglio < max * 0.5) taglio = max;
    out.push(resto.slice(0, taglio));
    resto = resto.slice(taglio).replace(/^ /, "");
  }
  out.push(resto);
  return out;
}

/** Costruttore del piano: ogni testo va a capo nella larghezza data e ricorda il riquadro in cui deve stare. */
function tela(kit) {
  const C = kit.C;
  const P = [];
  return {
    P, C, kit,
    rett(b, o = {}) { P.push({ t: "r", x: b.x, y: b.y, w: b.w, h: b.h, rx: o.rx ?? 10, fill: o.fill ?? C("carta"), stroke: o.stroke ?? C("linea"), sw: o.sw ?? 1.5, dash: o.dash || null, g: o.g || null }); },
    /** Quante righe occupa un testo in una larghezza. */
    righe(testo, w, o = {}) { return o.mono ? aCapoMono(testo, w, o.px || PX.mono).length : kit.aCapoPx(testo, o.px || PX.testo, w, { grassetto: (o.peso || 500) >= 700 }).length; },
    /** Scrive `testo` da (x, y) entro w unità; restituisce la y della riga successiva. dentro = riquadro di contenimento. */
    testo(dentro, x, y, testo, o = {}) {
      if (typeof testo !== "string" || !testo.length) throw new Error(`${COMPONENTE}: scritta mancante nella scena (${JSON.stringify(testo)})`);
      const px = o.px || PX.testo;
      const grassetto = (o.peso || 500) >= 700;
      const w = o.w ?? (o.ancora === "middle" ? dentro.w - 16 : o.ancora === "end" ? x - dentro.x - 8 : dentro.x + dentro.w - x - 8);
      const righe = o.mono ? aCapoMono(testo, w, px) : kit.aCapoPx(testo, px, w, { grassetto });
      P.push({ t: "x", x, y, righe, px, peso: o.peso || 500, colore: o.colore || C("inchiostro"), ancora: o.ancora || "start", mono: !!o.mono, g: o.g || null, w, dentro, id: o.id || null });
      return y + righe.length * px * INTER;
    },
    /** Carta con fascia del titolo (su una riga sola); restituisce la y della prima riga di contenuto. */
    carta(b, titolo, o = {}) {
      const ruolo = o.ruolo || "azione";
      if (this.righe(titolo, b.w - 18, { peso: 800 }) !== 1) throw new Error(`${COMPONENTE}: il titolo «${titolo}» non sta su una riga in ${b.w} unità`);
      this.rett(b, { g: o.g, stroke: o.bordo || C("linea"), fill: o.fill, sw: o.sw, dash: o.dash });
      P.push({ t: "r", x: b.x, y: b.y, w: b.w, h: TESTATA, rx: 10, fill: C(ruolo, "chiaro"), stroke: "none", sw: 0, dash: null, g: o.g || null });
      this.testo(b, b.x + 10, b.y + 18, titolo, { peso: 800, colore: C(ruolo, "testo"), g: o.g, id: "titolo_carta" });
      return b.y + TESTATA + 18;
    },
    /** Riquadro tratteggiato con una scritta al centro: «qui non c'è ancora niente». */
    vuoto(b, testo, o = {}) {
      this.rett(b, { fill: "none", dash: "6 5", sw: 2, g: o.g });
      const n = this.righe(testo, b.w - 16);
      this.testo(b, b.x + b.w / 2, b.y + b.h / 2 + 5 - ((n - 1) * RIGA) / 2, testo, { ancora: "middle", colore: C("tenue"), g: o.g });
    },
  };
}
// i colori della luce del correttore e dell'esito di un pezzo
const RUOLO_LUCE = { da_fare: "neutro", dimostrato: "ok", non_dimostrato: "avviso" };

function pianoMappa(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), C = A.C, n = sc.progetto.tappe.length;
  const ag = { x: 16, y: 34, w: 568, h: 72 };
  A.rett(ag, { fill: C("agente", "chiaro"), stroke: C("agente") });
  A.testo(ag, ag.x + 10, ag.y + 20, E.agente_titolo, { peso: 800, colore: C("agente", "testo") });
  const wc = (ag.w - 20) / sc.mappa.compito.length;
  sc.mappa.compito.forEach((c, i) => { const b = { x: ag.x + 10 + i * wc, y: ag.y + 26, w: wc, h: ag.h - 26 }; A.testo(b, b.x, b.y + 16, riempi(E.compito_passo, { k: i + 1, testo: c }), { w: wc - 12 }); });
  const wt = (568 - (n - 1) * 8) / n;
  sc.progetto.tappe.forEach((t, i) => {
    const b = { x: 16 + i * (wt + 8), y: 114, w: wt, h: 44 };
    const vista = i < v.viste, mostrata = i + 1 === v.mostrata;
    const g = `linguetta_${i + 1}`;
    A.rett(b, { g, fill: mostrata ? C("azione", "chiaro") : vista ? C("ok", "chiaro") : C("carta"), stroke: mostrata ? C("azione") : vista ? C("ok") : C("linea"), sw: mostrata ? 2.5 : 1.5, dash: vista ? null : "6 5" });
    A.testo(b, b.x + 10, b.y + 18, riempi(E.tappa_n, { k: t.numero }), { peso: 800, g });
    A.testo(b, b.x + 10, b.y + 36, vista ? riempi(E.tappa_pezzi, { n: t.pezzi.length }) : E.tappa_da_vedere, { colore: vista ? C("ok", "testo") : C("tenue"), g });
  });
  const gl = sc.progetto.globale;
  const lg = { x: 16, y: 160, w: 568, h: 22 };
  A.testo(lg, lg.x, lg.y + 16, riempi(E.globale, { nome: gl.nome, codici: gl.origini.map((o) => origine(sc, o).codice).join(", ") }), { colore: C("tenue") });
  const det = { x: 16, y: 186, w: 568, h: 250 };
  if (!v.mostrata) { A.vuoto(det, E.tappa_vuota, { g: "tappa" }); return; }
  const t = sc.progetto.tappe[v.mostrata - 1];
  let y = A.carta(det, riempi(E.tappa_titolo, { k: t.numero, titolo: t.titolo }), { ruolo: "azione", g: "tappa" });
  y = A.testo(det, det.x + 10, y, E.legenda_mappa, { colore: C("tenue"), g: "tappa" }) + 4;
  for (const p of t.pezzi) {
    const g = `riga_${p.id}`, sua = v.origine === p.id;
    const codice = daDove(sc, p.origine);
    A.testo(det, det.x + det.w - 10, y, codice, { ancora: "end", w: 110, peso: sua ? 800 : 500, colore: sua ? C("azione", "testo") : C("tenue"), g });
    y = A.testo(det, det.x + 10, y, riempi(E.punto, { testo: p.nome }), { w: det.w - 140, peso: sua ? 800 : 700, colore: sua ? C("azione", "testo") : C("inchiostro"), g }) + 2;
  }
  if (!v.pronti) return;
  y = A.testo(det, det.x + 10, y + 4, riempi(E.pronti_titolo, { n: t.pronti.length }), { peso: 700, colore: C("neutro", "testo"), g: "pronti" });
  for (const p of t.pronti) y = A.testo(det, det.x + 10, y, riempi(E.pronto_riga, { nome: p.nome, codice: origine(sc, p.approfondimento).codice }), { colore: C("neutro", "testo"), g: "pronti" });
}

function pianoLista(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.lista, C = A.C;
  const col = [{ x: 16, w: 200 }, { x: 216, w: 176 }, { x: 392, w: 192 }];
  const te = { x: 16, y: 36, w: 568, h: 42 };
  A.rett(te, { fill: C("azione", "chiaro"), stroke: C("azione"), rx: 6 });
  [E.col_voce, E.col_file, E.col_correttore].forEach((tt, i) => A.testo({ ...col[i], y: te.y, h: te.h }, col[i].x + 10, te.y + 18, tt, { peso: 800, colore: C("azione", "testo") }));
  const righe = [...D.voci.map((id) => ({ id, pronto: false })), ...(v.pronto ? [{ id: D.pronto, pronto: true }] : [])];
  // GIRO 2 STUDENTE O10: tutte le voci della tappa piu' il pezzo pronto stanno sopra il contatore (y 350): l'altezza della
  // riga si stringe con il numero delle righe; la spunta sta sotto il file, cosi' il nome ha due righe a disposizione
  const hr = Math.min(62, Math.floor((350 - 4 - 82) / righe.length) - 4);
  righe.forEach((r, i) => {
    const y0 = 82 + i * (hr + 4);
    const b = { x: 16, y: y0, w: 568, h: hr };
    const g = r.pronto ? "pronto" : `voce_${r.id}`;
    const nome = r.pronto ? trova(tappaDi(sc, D.tappa).pronti, r.id, "pronti").nome : pezzo(sc, r.id).nome;
    const ver = r.pronto ? "dimostrato" : verdettoVoce(sc, v, r.id);
    A.rett(b, { g, rx: 6, fill: r.pronto ? C("neutro", "chiaro") : C("carta"), dash: r.pronto ? "6 5" : null });
    const c0 = { ...col[0], y: y0, h: hr }, c1 = { ...col[1], y: y0, h: hr }, c2 = { ...col[2], y: y0, h: hr };
    A.testo(c0, c0.x + 10, y0 + 20, nome, { peso: 700, colore: r.pronto ? C("neutro", "testo") : C("inchiostro"), g });
    let y = A.testo(c1, c1.x + 10, y0 + 20, r.pronto ? E.file_pronto : pezzo(sc, r.id).file, { mono: !r.pronto, colore: r.pronto ? C("neutro", "testo") : C("inchiostro"), g });
    A.testo(c1, c1.x + 10, y, r.pronto ? E.voce_pronta : v.spuntate ? E.spuntata : E.non_spuntata, { colore: r.pronto ? C("neutro", "testo") : v.spuntate ? C("azione", "testo") : C("tenue"), peso: v.spuntate && !r.pronto ? 700 : 500, g });
    y = A.testo(c2, c2.x + 10, y0 + 20, E[`luce_${ver}`], { peso: 800, colore: C(RUOLO_LUCE[ver], "testo"), g: r.pronto ? "pronto" : "correttore" });
    if (r.pronto) A.testo(c2, c2.x + 10, y, E.pronto_non_merito, { colore: C("neutro", "testo"), g: "pronto" });
  });
  const c = contiLista(sc, v);
  const cb = { x: 16, y: 350, w: 568, h: 86 };
  A.rett(cb, { g: "contatore", fill: v.consegnata && c.false ? C("avviso", "chiaro") : C("carta"), stroke: v.consegnata && c.false ? C("avviso") : C("linea") });
  let y = A.testo(cb, cb.x + 10, cb.y + 22, riempi(E.contatore, { valore: v.consegnata ? riempi(E.k_di_n, { k: c.dimostrate, n: c.voci }) : E.non_ancora }), { peso: 800, g: "contatore" });
  y = A.testo(cb, cb.x + 10, y + 2, E.regola_spunta, { colore: C("tenue"), g: "contatore" });
  if (v.consegnata && c.false) A.testo(cb, cb.x + 10, y + 2, E.lista_annullata, { peso: 700, colore: C("avviso", "testo"), g: "contatore" });
}

function pianoTappa(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), C = A.C;
  const t = tappaDi(sc, v.tappa);
  A.testo({ x: 16, y: 34, w: 568, h: 20 }, 16, 48, E.legenda_tappa, { colore: C("tenue") });
  t.pezzi.forEach((p, i) => {
    const b = { x: 16 + (i % 2) * 288, y: 54 + Math.floor(i / 2) * 122, w: 280, h: 116 };
    const g = `pezzo_${p.id}`, l = luce(v, p.id);
    A.rett(b, { g, fill: l === "da_fare" ? C("carta") : C(RUOLO_LUCE[l], "chiaro"), stroke: l === "da_fare" ? C("linea") : C(RUOLO_LUCE[l]), sw: l === "da_fare" ? 1.5 : 2.5 });
    let y = A.testo(b, b.x + 10, b.y + 20, p.nome, { peso: 800, g });
    y = A.testo(b, b.x + 10, y, riempi(E.pezzo_origine, { da: daDove(sc, p.origine), file: p.file }), { colore: C("tenue"), g });
    const s = v.scelte[p.id];
    y = A.testo(b, b.x + 10, y, s === null ? E.scelta_vuota : riempi(E.scelta_fatta, { scelta: s === "giusta" ? p.giusta : p.sbagliata }), { colore: s === null ? C("tenue") : C("inchiostro"), g });
    A.testo(b, b.x + 10, y, riempi(E.luce_riga, { luce: E[`luce_${l}`] }), { peso: 800, colore: C(RUOLO_LUCE[l], "testo"), g });
  });
  if (v.pronti) {
    const pb = { x: 16, y: 298, w: 568, h: 138 };
    let y = A.carta(pb, riempi(E.pronti_titolo, { n: t.pronti.length }), { ruolo: "neutro", g: "pronti", dash: "6 5" });
    for (const p of t.pronti) y = A.testo(pb, pb.x + 10, y, riempi(E.pronto_riga, { nome: p.nome, codice: origine(sc, p.approfondimento).codice }), { colore: C("neutro", "testo"), g: "pronti" });
    return;
  }
  const pr = { x: 16, y: 298, w: 568, h: 72 };
  const ruolo = v.prova === null ? "neutro" : v.prova === "no" ? "errore" : "ok";
  const y = A.carta(pr, riempi(E.prova_titolo, { comando: t.prova.comando }), { ruolo, g: "prova" });
  A.testo(pr, pr.x + 10, y, v.prova === null ? E.prova_vuota : voce(t.prova, v.prova, `prova della tappa ${t.id}`), { colore: v.prova === null ? C("tenue") : C(ruolo, "testo"), peso: v.prova === null ? 500 : 700, g: "prova" });
  const nb = { x: 16, y: 376, w: 568, h: 60 };
  A.rett(nb, { fill: C("dato", "chiaro"), stroke: C("dato") });
  A.testo(nb, nb.x + 10, nb.y + 20, t.nota === null ? riempi(E.globale, { nome: sc.progetto.globale.nome, codici: sc.progetto.globale.origini.map((o) => origine(sc, o).codice).join(", ") }) : t.nota, { peso: 700, colore: C("dato", "testo") });
}

function pianoSegui(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.segui, C = A.C;
  A.testo({ x: 16, y: 34, w: 568, h: 20 }, 16, 48, E.legenda_segui, { colore: C("tenue") });
  const fineK = fineCorsa(sc, v.guasto);
  const per = Math.ceil(D.stazioni.length / 2), w = (568 - (per - 1) * 8) / per;
  D.stazioni.forEach((s, i) => {
    const b = { x: 16 + (i % per) * (w + 8), y: 56 + Math.floor(i / per) * 124, w, h: 118 };
    const g = `stazione_${s.id}`;
    const k = i + 1, raggiunta = k <= v.avanzati, ferma = raggiunta && k === fineK && fineK < D.stazioni.length;
    const f = fattoStazione(sc, v.guasto, s.id);
    const ruolo = !raggiunta ? "neutro" : ferma || f.cambiato ? "avviso" : "ok";
    A.rett(b, { g, fill: raggiunta ? C(ruolo, "chiaro") : C("carta"), stroke: raggiunta ? C(ruolo) : C("linea"), sw: raggiunta ? 2.5 : 1.5, dash: raggiunta ? null : "6 5" });
    let y = A.testo(b, b.x + 10, b.y + 20, riempi(E.stazione_n, { k, nome: s.nome }), { peso: 800, g });
    y = A.testo(b, b.x + 10, y, s.origine === null ? E.da_fuori : daDove(sc, s.origine), { colore: C("tenue"), g });
    const testo = !raggiunta ? (k > fineK ? E.non_raggiunta : E.in_attesa) : riempi(f.testo, {});
    A.testo(b, b.x + 10, y + 2, testo, { colore: raggiunta ? C(ruolo, "testo") : C("tenue"), peso: raggiunta ? 700 : 500, g });
  });
  const cb = { x: 16, y: 306, w: 568, h: 130 };
  if (!v.chi) {
    const g = v.guasto === NESSUNO ? null : trova(D.guasti, v.guasto, "guasti");
    let y = A.carta(cb, E.guasto_titolo, { ruolo: g ? "avviso" : "neutro", g: "riquadri" });
    y = A.testo(cb, cb.x + 10, y, g ? g.nome : E.guasto_nessuno, { peso: 700, g: "riquadri" });
    A.testo(cb, cb.x + 10, y + 2, g ? E.guasto_poi : E.guasto_spiega, { colore: C("tenue"), g: "riquadri" });
    return;
  }
  const g = trova(D.guasti, v.guasto, "guasti");
  let y = A.carta(cb, E.chi_titolo, { ruolo: "ok", g: "chi" });
  y = A.testo(cb, cb.x + 10, y, g.chi, { peso: 700, g: "chi" });
  A.testo(cb, cb.x + 10, y + 2, riempi(E.chi_ripassa, { da: daDove(sc, g.chi_origine) }), { colore: C("tenue"), g: "chi" });
}

function pianoCasi(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.casi, C = A.C;
  const caso = trova(D.elenco, v.casi[v.indice], "casi");
  const testa = { x: 16, y: 40, w: 568, h: 110 };
  let y = A.carta(testa, riempi(E.caso_n, { k: v.indice + 1, n: v.casi.length }), { ruolo: "agente", g: "caso" });
  y = A.testo(testa, testa.x + 12, y + 2, caso.sintomo, { peso: 800, px: PX.titolo, g: "caso" });
  A.testo(testa, testa.x + 12, y + 2, E.domanda_caso, { colore: C("tenue"), g: "caso" });
  const offerti = pezziOfferti(st).map((id) => pezzo(sc, id));
  const passo = (436 - 158 + 6) / offerti.length;
  offerti.forEach((p, i) => {
    const b = { x: 16, y: 158 + i * passo, w: 568, h: passo - 6 };
    const g = `pezzo_${p.id}`;
    const scelta = v.scelta === p.id;
    const ruolo = scelta ? (v.controllato ? "ok" : "azione") : "neutro";
    A.rett(b, { stroke: scelta ? C(ruolo) : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C(ruolo, "chiaro") : C("carta"), g });
    A.testo(b, b.x + b.w - 10, b.y + 22, daDove(sc, p.origine), { ancora: "end", w: 110, colore: C("tenue"), g });
    const yy = A.testo(b, b.x + 10, b.y + 22, p.nome, { peso: 800, colore: scelta ? C(ruolo, "testo") : C("inchiostro"), g, w: b.w - 140 });
    A.testo(b, b.x + 10, yy, riempi(E.riga_tappa, { k: tappaDi(sc, p.tappa).numero, titolo: tappaDi(sc, p.tappa).titolo }), { colore: C("tenue"), g, w: b.w - 140 });
  });
}

const PIANI = { mappa: pianoMappa, lista: pianoLista, tappa: pianoTappa, segui: pianoSegui, casi: pianoCasi };

/** Il titolo della scena. */
export function titoloScena(sc, stato) {
  return E_(sc, `titolo_scena_${stato.formato}`);
}

/** Il piano della scena per uno stato: elenco di forme e testi (già a capo) in unità di viewBox. */
export function pianoScena(sc, stato, kit) {
  const A = tela(kit);
  A.testo({ x: 8, y: 4, w: 584, h: 30 }, 16, 26, titoloScena(sc, stato), { peso: 800, px: PX.titolo, colore: kit.C("tenue"), id: "titolo_scena" });
  PIANI[stato.formato](sc, stato, kit, A);
  return A.P;
}

/** Misura un testo del piano: larghezza massima delle righe e ultima linea di base (per le prove). */
export function misura(voce_, kit) {
  const grassetto = voce_.peso >= 700;
  const larghezza = Math.max(...voce_.righe.map((r) => (voce_.mono ? r.length * voce_.px * MONO : kit.larghezzaStimata(r, voce_.px, { grassetto }))));
  return { larghezza, ultima: voce_.y + (voce_.righe.length - 1) * voce_.px * INTER };
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error(`${COMPONENTE}: contesto.lingua mancante`);
  const sc = lez.scenario;
  const E = stretto(sc.etichette, "scenario.etichette");
  for (const seg of lez.segmenti) validaStato(sc, seg.stato_animazione);
  const tempi = voce(sc, "tempi", "scenario");
  const tempo = (k) => { const x = voce(tempi, k, "scenario.tempi"); if (!(Number.isFinite(x) && x >= 0)) throw new Error(`${COMPONENTE}: scenario.tempi.${k} non valido`); return x; };
  const pausa = tempo("pausa_rivelazione_ms"), passoAvanza = tempo("passo_avanza_ms");
  const R = kit.regia();
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html;

  let iniziale = null;
  let stato = null;
  let esito = null;
  let prima = null; // riepilogo prima dell'ultimo comando (per evidenziare che cosa è cambiato)
  let corsa = 0;

  const comandi = h("aside", { class: "pannello" });
  const gruppo = h("div", { class: "bp-gruppo" });
  comandi.append(h("h3", {}, E.titolo_comandi), gruppo);
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const strato = s_("g", {});
  S.camera.append(strato);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  let nodi = {};
  function nodoDi(p) {
    if (p.t === "r") return s_("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: p.rx, fill: p.fill, stroke: p.stroke, "stroke-width": p.sw, "stroke-dasharray": p.dash });
    return R.testo({ x: p.x, y: p.y, "font-size": p.px, "font-weight": p.peso, fill: p.colore, "text-anchor": p.ancora, class: p.mono ? "ka-mono" : null }, p.righe);
  }
  // st = lo stato da mostrare: di norma quello vero; durante «avanza» uno stato intermedio (la vista)
  function disegnaScena(st = stato) {
    nodi = {};
    const figli = [];
    for (const p of pianoScena(sc, st, kit)) {
      const n = nodoDi(p);
      if (!p.g) { figli.push(n); continue; }
      if (!nodi[p.g]) { nodi[p.g] = s_("g", { style: { transformBox: "fill-box", transformOrigin: "center" } }); figli.push(nodi[p.g]); }
      nodi[p.g].append(n);
    }
    strato.replaceChildren(...figli);
  }
  function disegnaDestra(st = stato, conEsito = true) {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (esito && conEsito) figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
    else figli.push(h("p", { class: "bp-attesa", "aria-live": "polite" }, esito ? E.in_corso : E.attesa));
    const ora = riepilogo(sc, st);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "bp-riepilogo" }, ...ora.map((r) => h("div", { class: prima && (prima.find((x) => x.id === r.id) || {}).valore !== r.valore ? "cambiato" : "" }, h("span", {}, r.etichetta), h("b", {}, r.valore)))));
    const nota = voce(sc.note, stato.formato, "scenario.note");
    if (nota) figli.push(h("p", { class: "bp-nota" }, nota));
    destra.replaceChildren(...figli);
  }
  function disegnaComandi() {
    gruppo.replaceChildren();
    let primo = true;
    for (const id of stato.comandi) {
      if (eScelta(stato.formato, id)) {
        const o = opzioniScelta(sc, stato, id);
        gruppo.append(h("h4", {}, o.titolo), h("div", { class: "segmentato", role: "group", "aria-label": o.titolo },
          ...o.opzioni.map((x) => h("button", { "aria-pressed": String(x.valore === o.attuale), onclick: () => cambiaScelta(id, x.valore) }, x.etichetta))));
      } else {
        const etichetta = stato.formato === "casi" && id.startsWith(PREFISSI_AZIONE.casi) ? pezzo(sc, id.slice(PREFISSI_AZIONE.casi.length)).nome : etichettaComando(sc, stato, id);
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}`, onclick: () => premi(id) }, etichetta));
        primo = false;
      }
    }
    gruppo.append(h("button", { class: "btn bp-ricomincia", onclick: () => premi("ricomincia") }, E.ricomincia));
  }

  // animazioni degli eventi: una alla volta; dopo ogni await si controlla che la corsa sia ancora questa
  async function anima(eventi, mia) {
    const vivo = () => mia === corsa;
    for (const ev of eventi) {
      if (!vivo()) return;
      if (ev.tipo === "pausa") { if (!(await R.attendi(pausa))) return; if (!vivo()) return; continue; }
      if (ev.tipo === "avanza") {
        // la scena mostra la risposta un riquadro alla volta; lo stato vero è già quello finale
        for (let k = ev.da; k <= ev.a; k += 1) {
          const vista = copia(stato);
          vista.v.avanzati = k;
          disegnaScena(vista);
          disegnaDestra(vista, false);
          if (!(await R.attendi(passoAvanza))) return;
          if (!vivo()) return;
        }
        disegnaScena();
        disegnaDestra();
        continue;
      }
      const n = nodi[ev.g];
      if (!n) continue;
      let ok = true;
      if (ev.tipo === "entra") ok = await R.anima(n, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      else if (ev.tipo === "pulsa") ok = await R.pulsa(n, { scala: 1.04 });
      else if (ev.tipo === "scuoti") ok = await R.scuoti(n);
      else throw new Error(`${COMPONENTE}: evento sconosciuto «${ev.tipo}»`);
      if (!ok || !vivo()) return;
    }
  }

  function ridisegna() { disegnaScena(); disegnaDestra(); disegnaComandi(); }
  async function applicaRisultato(r) {
    R.annulla();
    corsa += 1;
    const mia = corsa;
    stato = r.stato;
    esito = r.esito;
    ridisegna();
    await anima(r.eventi, mia);
  }
  function premi(azione) {
    prima = azione === "ricomincia" ? null : riepilogo(sc, stato);
    return applicaRisultato(esegui(sc, stato, azione, iniziale));
  }
  function cambiaScelta(scelta, valore) {
    prima = riepilogo(sc, stato);
    return applicaRisultato(scegli(sc, stato, scelta, valore));
  }
  function applica(st) {
    validaStato(sc, st);
    R.annulla();
    corsa += 1;
    iniziale = copia(st);
    stato = copia(st);
    esito = null;
    prima = null;
    ridisegna();
  }

  applica(lez.segmenti[0].stato_animazione);
  return {
    applica,
    distruggi() { R.annulla(); corsa += 1; },
    _prova: { get stato() { return stato; }, get esito() { return esito; }, premi, cambiaScelta, regia: R },
  };
}
