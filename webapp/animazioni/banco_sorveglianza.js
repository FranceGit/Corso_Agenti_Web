// Lezioni del NUCLEO di O8 «AgentOps 2: sorvegliare e diagnosticare» (LOTTO 2, PO8.N1…PO8.N8), con il kit delle
// animazioni (contesto.kit). Un solo banco per tutto il modulo: un solo guasto dell'agente delle risposte, seguito
// dall'inizio alla fine. Ogni scheda sceglie nello scenario il «formato» della scena:
//   racconto  la traccia di una richiesta, una riga per pressione; il log che mescola tre richieste; i totali
//   dati      il CRM e il servizio delle tracce divisi da una linea: che cosa finisce nella riga del modello, chi la legge
//   giro      la richiesta normale e quella che ripete la stessa riga; righe, token e costo stimato
//   allarme   la notte come linea del tempo, la scheda dell'allarme in quattro righe, la luce con i suoi tre stati
//   diagnosi  tre filtri sulle tracce, il segno che scende fino alla prima riga rossa, le due ricette a confronto
//   danno     tre prime mosse e i due contatori; il caso di prova che vede il guasto
//   registro  il foglio del post mortem in quattro sezioni; azione vera o buon proposito
//   casi      una situazione alla volta: dove guardi, o che cosa fai per primo?
// La traccia a righe è la stessa figura in racconto, dati, giro e diagnosi (righeTraccia).
// La scena è un «piano» calcolato da una funzione pura (pianoScena): rettangoli, linee e testi già andati a capo,
// ciascuno con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni comando).
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_sorveglianza";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14, numero: 20 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta
const ALT_RIGA = 22; // altezza di una riga della traccia

export const FORMATI = ["racconto", "dati", "giro", "allarme", "diagnosi", "danno", "registro", "casi"];
const CHIAVI_V = {
  racconto: ["righe", "log", "solo", "totale", "previsione"],
  dati: ["registra", "mandata", "chi", "previsione"],
  giro: ["vista", "ripetizioni", "normale_fatta", "previsione"],
  allarme: ["attesa", "destinatario", "fase", "previsione"],
  diagnosi: ["filtri", "riga", "confronto", "previsione"],
  danno: ["mossa", "ultima", "caso", "prove", "previsione"],
  registro: ["vista", "sezioni", "frase", "scritte", "indice", "casella", "controllato", "giuste", "previsione"],
  casi: ["casi", "indice", "scelta", "controllato", "giusti", "previsione"],
};
const AZIONI_FISSE = {
  racconto: ["manda", "mostra_log", "tieni_solo", "mostra_totale"],
  dati: ["manda", "interruttore", "chi_legge"],
  giro: ["manda_normale", "manda_guasto", "fino_fine"],
  allarme: ["attesa", "passa_notte", "interruttore"],
  diagnosi: ["scendi", "confronta"],
  danno: ["mossa", "passa", "aggiungi_caso", "prova_nuova", "prova_corretta"],
  registro: ["riempi", "frase", "scrivi", "casella", "controlla", "voce_dopo"],
  casi: ["controlla", "caso_dopo"],
};
const PREFISSI = { diagnosi: ["filtro_"], casi: ["luogo_"] };
// «prevedi» vale in ogni formato: lo studente sceglie una previsione PRIMA del comando che la mette alla prova
// (scenario.previsioni[passo] = {domanda, comando, quando?, opzioni: [{id, etichetta, giusta, esito_scelta, verdetto}]})
const PREVEDI = "prevedi";
// le scelte della finestra 3 (un gruppo di opzioni, non un bottone): formato → comando → dove stanno le opzioni
const SCELTE = {
  allarme: { attesa: (sc) => sc.allarme.attese },
  danno: { mossa: (sc) => sc.danno.mosse },
  registro: { frase: (sc) => sc.registro.frasi, casella: (sc) => sc.registro.caselle },
};
const LUCI = ["spento", "in_attesa", "attivo"];
const TIPI_RIGA = ["modello", "strumento"];
const TIPI_LUOGO = ["guarda", "fai"];

const STILE = `
.lz-${COMPONENTE} .bs-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bs-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .bs-gruppo .btn.bs-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .bs-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
.lz-${COMPONENTE} .bs-gruppo .segmentato { flex-wrap: wrap; }
.lz-${COMPONENTE} .bs-riepilogo { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .bs-riepilogo div { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .bs-riepilogo div.cambiato { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .bs-riepilogo b { font-variant-numeric: tabular-nums; text-align: right; }
.lz-${COMPONENTE} .bs-attesa { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .bs-nota { font-size: 13px; color: var(--ka-tenue); margin: 8px 0 0; }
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
const T = (sc, k) => voce(sc.testi, k, "scenario.testi");
const E_ = (sc, k) => voce(sc.etichette, k, "scenario.etichette");
const copia = (x) => JSON.parse(JSON.stringify(x));
const trova = (lista, id, dove) => { const x = lista.find((e) => e.id === id); if (!x) throw new Error(`${COMPONENTE}: «${id}» assente da ${dove}`); return x; };
const intero = (x, dove) => { if (!Number.isInteger(x) || x < 0) throw new Error(`${COMPONENTE}: ${dove} deve essere un intero non negativo, non «${x}»`); return x; };
const positivo = (x, dove) => { if (!(Number.isFinite(x) && x > 0)) throw new Error(`${COMPONENTE}: ${dove} deve essere un numero maggiore di zero, non «${x}»`); return x; };
const booleano = (x, dove) => { if (typeof x !== "boolean") throw new Error(`${COMPONENTE}: ${dove} deve essere vero o falso, non «${x}»`); return x; };

/** Un numero con i decimali chiesti e il separatore della lingua (scenario.formati.decimale). */
export function numero(sc, x, decimali = 0) {
  if (!Number.isFinite(x)) throw new Error(`${COMPONENTE}: «${x}» non è un numero`);
  return x.toFixed(intero(decimali, "decimali")).replace(".", voce(sc.formati, "decimale", "scenario.formati"));
}
/** Una somma di denaro nella forma della lingua (scenario.formati.soldi, per esempio «{v} €»). */
export function soldi(sc, x, decimali) {
  return riempi(voce(sc.formati, "soldi", "scenario.formati"), { v: numero(sc, x, decimali) });
}
/** I valori d'esempio che la nota di una scena può citare (RIPRESA O8): i numeri dello scenario del suo formato, con
 *  il nome del percorso unito da «_» (per esempio {prezzo_per_mille}) e i decimali del valore stesso. Nessuna cifra
 *  scritta a mano nelle note: la prova del componente lo controlla. */
export function valoriNota(sc, formato) {
  const val = {};
  const giro = (x, nome) => {
    for (const [k, v] of Object.entries(x)) {
      const n = nome ? `${nome}_${k}` : k;
      if (typeof v === "number") val[n] = numero(sc, v, (String(v).split(".")[1] || "").length);
      else if (v && typeof v === "object" && !Array.isArray(v)) giro(v, n);
    }
  };
  giro(voce(sc, formato, "scenario"), "");
  return val;
}
/** Il testo della nota della scena: con segnaposto, i valori vengono dallo scenario (valoriNota). */
export function testoNota(sc, formato) {
  const nota = voce(sc.note, formato, "scenario.note");
  if (!nota) return nota;
  return /\{\w+\}/.test(nota) ? riempi(nota, valoriNota(sc, formato)) : nota;
}
/** Un orario da minuti contati dalla mezzanotte (anche negativi: la sera prima). */
export function orario(sc, minuti) {
  const m = ((Math.round(minuti) % 1440) + 1440) % 1440;
  return riempi(voce(sc.formati, "ora", "scenario.formati"), { h: Math.floor(m / 60), m: String(m % 60).padStart(2, "0") });
}

function comandoAmmesso(formato, id) {
  if (id === PREVEDI || AZIONI_FISSE[formato].includes(id)) return true;
  return (PREFISSI[formato] || []).some((p) => id.startsWith(p) && id.length > p.length);
}
/** I comandi che nella finestra 3 sono una scelta fra opzioni (non un bottone). */
export function eScelta(formato, id) {
  return id === PREVEDI || !!(SCELTE[formato] && SCELTE[formato][id]);
}
/** La previsione chiesta in un passo (null se il passo non ne ha). */
export function previsioneDi(sc, st) {
  if (!st.comandi.includes(PREVEDI)) return null;
  return voce(voce(sc, "previsioni", "scenario"), st.passo, "scenario.previsioni");
}
/** Opzioni di una scelta della finestra 3: titolo, [{valore, etichetta}] e il valore attuale. */
export function opzioniScelta(sc, st, id) {
  if (!eScelta(st.formato, id)) throw new Error(`${COMPONENTE}: «${id}» non è una scelta`);
  if (id === PREVEDI) { const P = previsioneDi(sc, st); return { titolo: voce(P, "domanda", "previsione"), opzioni: P.opzioni.map((x) => ({ valore: x.id, etichetta: voce(x, "etichetta", `previsione ${x.id}`) })), attuale: st.v.previsione }; }
  const lista = SCELTE[st.formato][id](sc);
  return { titolo: voce(voce(sc.comandi, id, "scenario.comandi"), "etichetta", `scenario.comandi.${id}`), opzioni: lista.map((x) => ({ valore: x.id, etichetta: voce(x, "etichetta", `opzione ${x.id}`) })), attuale: st.v[id] };
}
/** L'interruttore ha due nomi: etichetta_alt quando è nello stato «cambiato» (testi registrati, destinatario tolto). */
function interruttoreCambiato(st) {
  return (st.formato === "dati" && st.v.registra) || (st.formato === "allarme" && !st.v.destinatario);
}
/** L'etichetta di un bottone nello stato dato. */
export function etichettaComando(sc, st, id) {
  const def = voce(sc.comandi, id, "scenario.comandi");
  if (id === "interruttore" && interruttoreCambiato(st)) return voce(def, "etichetta_alt", "scenario.comandi.interruttore");
  return voce(def, "etichetta", `scenario.comandi.${id}`);
}

function validaRighe(righe, dove) {
  if (!Array.isArray(righe) || !righe.length) throw new Error(`${COMPONENTE}: ${dove} senza righe`);
  for (const r of righe) {
    if (!TIPI_RIGA.includes(r.tipo)) throw new Error(`${COMPONENTE}: tipo di riga «${r.tipo}» in ${dove} (ammessi ${TIPI_RIGA.join(", ")})`);
    voce(r, "testo", dove);
    positivo(r.ms, `${dove}: ms`);
    if (r.tipo === "modello") positivo(r.token, `${dove}: token`);
    else if (r.token !== null) throw new Error(`${COMPONENTE}: in ${dove} una riga di strumento non ha token (metti null)`);
  }
}

/** Controlla uno stato_animazione: chiavi esatte, formato noto, comandi ammessi e presenti nello scenario, dati coerenti. */
export function validaStato(sc, st) {
  const chiavi = Object.keys(st || {}).sort().join();
  if (chiavi !== "comandi,formato,passo,v") throw new Error(`${COMPONENTE}: stato_animazione con chiavi «${chiavi}» (attese comandi, formato, passo, v)`);
  if (!FORMATI.includes(st.formato)) throw new Error(`${COMPONENTE}: formato «${st.formato}» sconosciuto`);
  const attese = [...CHIAVI_V[st.formato]].sort().join();
  if (Object.keys(st.v || {}).sort().join() !== attese) throw new Error(`${COMPONENTE}: stato «${st.formato}» con chiavi «${Object.keys(st.v || {}).sort().join()}» (attese ${attese})`);
  const D = voce(sc, st.formato, "scenario");
  const v = st.v;
  for (const c of st.comandi) {
    if (!comandoAmmesso(st.formato, c)) throw new Error(`${COMPONENTE}: comando «${c}» non ammesso nel formato «${st.formato}»`);
    voce(voce(sc.comandi, c, "scenario.comandi"), "etichetta", `scenario.comandi.${c}`);
    if (eScelta(st.formato, c)) opzioniScelta(sc, st, c);
    if (c === "interruttore") voce(sc.comandi[c], "etichetta_alt", "scenario.comandi.interruttore");
  }
  const P = previsioneDi(sc, st);
  if (P) {
    if (!st.comandi.includes(P.comando) || eScelta(st.formato, P.comando)) throw new Error(`${COMPONENTE}: la previsione del passo «${st.passo}» va messa alla prova da un bottone del passo, non da «${P.comando}»`);
    if (P.opzioni.filter((o) => booleano(o.giusta, `previsione ${o.id}`)).length !== 1) throw new Error(`${COMPONENTE}: la previsione del passo «${st.passo}» deve avere una sola opzione giusta`);
    for (const o of P.opzioni) { voce(o, "verdetto", `previsione ${o.id}`); voce(o, "esito_scelta", `previsione ${o.id}`); }
    for (const k of ["previsione_giusta", "previsione_sbagliata", "previsione_non_provata"]) T(sc, k);
    condizioneVera(P, v);
    if (v.previsione !== null) trova(P.opzioni, v.previsione, `scenario.previsioni.${st.passo}`);
  } else if (v.previsione !== null) throw new Error(`${COMPONENTE}: previsione «${v.previsione}» in un passo senza «prevedi»`);
  if (st.formato === "racconto") {
    validaRighe(D.righe, "scenario.racconto.righe");
    if (intero(v.righe, "righe") > D.righe.length) throw new Error(`${COMPONENTE}: righe ${v.righe} oltre la traccia`);
    for (const k of ["log", "solo", "totale"]) booleano(v[k], k);
    if (!D.log.some((l) => l.lead === D.lead) || !D.log.some((l) => l.lead !== D.lead)) throw new Error(`${COMPONENTE}: il log deve mescolare la richiesta ${D.lead} con altre`);
  }
  if (st.formato === "dati") {
    validaRighe(D.righe, "scenario.dati.righe");
    booleano(v.registra, "registra");
    booleano(v.chi, "chi");
    if (![null, "codice", "testo"].includes(v.mandata)) throw new Error(`${COMPONENTE}: mandata «${v.mandata}»`);
    if (D.righe.filter((r) => r.contenuto).length !== 1) throw new Error(`${COMPONENTE}: una sola riga di scenario.dati.righe porta il contenuto`);
  }
  if (st.formato === "giro") {
    validaRighe(D.normale.righe, "scenario.giro.normale.righe");
    if (![null, "normale", "guasto"].includes(v.vista)) throw new Error(`${COMPONENTE}: vista «${v.vista}»`);
    booleano(v.normale_fatta, "normale_fatta");
    if (intero(v.ripetizioni, "ripetizioni") > intero(D.guasto.ripetizioni, "scenario.giro.guasto.ripetizioni")) throw new Error(`${COMPONENTE}: ripetizioni ${v.ripetizioni} oltre ${D.guasto.ripetizioni}`);
    if (intero(D.guasto.a_mano, "a_mano") < 1 || D.guasto.a_mano > D.guasto.ripetizioni) throw new Error(`${COMPONENTE}: a_mano fuori da 1…ripetizioni`);
    positivo(D.prezzo.per_mille, "scenario.giro.prezzo.per_mille");
  }
  if (st.formato === "allarme") {
    trova(D.attese, v.attesa, "scenario.allarme.attese");
    booleano(v.destinatario, "destinatario");
    if (v.fase !== null && intero(v.fase, "fase") >= fasiNotte(sc, v).length) throw new Error(`${COMPONENTE}: fase ${v.fase} oltre la notte`);
    for (const a of D.attese) intero(a.minuti, `attesa ${a.id}`);
    if (!(D.normale < D.soglia && D.picco.costo_ora > D.soglia && D.giro.costo_ora > D.soglia)) throw new Error(`${COMPONENTE}: nella notte il costo normale sta sotto la soglia, il picco e il giro a vuoto sopra`);
    if (!(D.inizio_min < D.picco.inizio_min && D.picco.inizio_min + D.picco.durata_min < D.giro.inizio_min && D.giro.inizio_min < D.fine_min)) throw new Error(`${COMPONENTE}: ordine dei fatti della notte sbagliato`);
  }
  if (st.formato === "diagnosi") {
    validaRighe(D.traccia.righe, "scenario.diagnosi.traccia.righe");
    for (const f of v.filtri) trova(D.filtri, f, "scenario.diagnosi.filtri");
    for (const c of st.comandi.filter((x) => x.startsWith("filtro_"))) trova(D.filtri, c.slice(7), "scenario.diagnosi.filtri");
    if (primaRossa(sc) < 0) throw new Error(`${COMPONENTE}: la traccia della diagnosi non ha una riga rossa`);
    if (intero(v.riga, "riga") > primaRossa(sc) + 1) throw new Error(`${COMPONENTE}: il segno è oltre la prima riga rossa`);
    booleano(v.confronto, "confronto");
    if (contaTracce(sc, D.filtri.map((f) => f.id)) !== 1) throw new Error(`${COMPONENTE}: con tutti i filtri deve restare una traccia sola`);
    if (righePerse(sc).length !== 1) throw new Error(`${COMPONENTE}: fra le due ricette deve mancare una riga sola`);
  }
  if (st.formato === "danno") {
    if (v.mossa !== null) trova(D.mosse, v.mossa, "scenario.danno.mosse");
    if (v.ultima !== null) trova(D.mosse, v.ultima, "scenario.danno.mosse");
    booleano(v.caso, "caso");
    if (Object.keys(v.prove || {}).sort().join() !== "corretta,nuova") throw new Error(`${COMPONENTE}: prove con chiavi sbagliate (attese corretta, nuova)`);
    for (const k of ["nuova", "corretta"]) if (![null, "verde", "rosso"].includes(v.prove[k])) throw new Error(`${COMPONENTE}: prova «${v.prove[k]}»`);
    for (const m of D.mosse) { booleano(m.ricetta_nuova_attiva, `mossa ${m.id}`); booleano(m.agente_acceso, `mossa ${m.id}`); }
  }
  if (st.formato === "registro") {
    if (!["foglio", "voci"].includes(v.vista)) throw new Error(`${COMPONENTE}: vista «${v.vista}»`);
    if (intero(v.sezioni, "sezioni") > D.sezioni.length) throw new Error(`${COMPONENTE}: sezioni ${v.sezioni} oltre il foglio`);
    if (v.frase !== null) trova(D.frasi, v.frase, "scenario.registro.frasi");
    for (const f of v.scritte) trova(D.frasi, f, "scenario.registro.frasi");
    if (intero(v.indice, "indice") >= D.voci.length) throw new Error(`${COMPONENTE}: indice ${v.indice} oltre le voci`);
    if (v.casella !== null) trova(D.caselle, v.casella, "scenario.registro.caselle");
    booleano(v.controllato, "controllato");
    for (const g of v.giuste) trova(D.voci, g, "scenario.registro.voci");
    if (D.caselle.map((c) => c.id).sort().join() !== "proposito,vera") throw new Error(`${COMPONENTE}: le caselle sono «vera» e «proposito»`);
  }
  if (st.formato === "casi") {
    if (!v.casi.length) throw new Error(`${COMPONENTE}: passo «casi» senza casi`);
    for (const c of v.casi) trova(D.elenco, c, "scenario.casi.elenco");
    for (const c of st.comandi.filter((x) => x.startsWith("luogo_"))) trova(D.luoghi, c.slice(6), "scenario.casi.luoghi");
    // GIRO 2 O8: ogni possibilità dice se è un posto dove guardare o una cosa da fare (etichetta tipo_<tipo>)
    for (const l of D.luoghi) if (!TIPI_LUOGO.includes(l.tipo)) throw new Error(`${COMPONENTE}: il luogo «${l.id}» ha tipo «${l.tipo}», non uno di ${TIPI_LUOGO.join(", ")}`);
    if (intero(v.indice, "indice") >= v.casi.length) throw new Error(`${COMPONENTE}: indice ${v.indice} oltre i casi`);
  }
  return true;
}

// ------------------------------------------------------------------ regole di ogni scena (pure)

/** Somma di una traccia: quante righe, quanto tempo (ms), quanti token. */
export function totali(righe) {
  return { righe: righe.length, ms: righe.reduce((a, r) => a + r.ms, 0), token: righe.reduce((a, r) => a + (r.token || 0), 0) };
}
/** Il costo stimato: i token moltiplicati per il prezzo di un token (prezzo scritto «ogni mille token»). */
export function costoStimato(token, prezzoPerMille) {
  return (token * positivo(prezzoPerMille, "prezzo")) / 1000;
}
/** giro: le righe della richiesta guasta con n ripetizioni: il modello, poi n volte (la riga rossa, di nuovo il modello). */
export function righeGiro(sc, n) {
  const G = sc.giro.guasto;
  const modello = { tipo: "modello", testo: G.riga_modello.testo, ms: G.riga_modello.ms, token: G.riga_modello.token };
  const rossa = { tipo: "strumento", testo: G.riga_errore.testo, ms: G.riga_errore.ms, token: null, errore: true };
  const out = [modello];
  for (let i = 0; i < n; i += 1) out.push(rossa, modello);
  return out;
}
/** giro: righe, token e costo stimato della richiesta mostrata (null se non c'è ancora). */
export function contiGiro(sc, v) {
  if (v.vista === null) return null;
  const t = totali(v.vista === "normale" ? sc.giro.normale.righe : righeGiro(sc, v.ripetizioni));
  return { ...t, costo: costoStimato(t.token, sc.giro.prezzo.per_mille) };
}

/** allarme: la luce in un momento in cui il numero è sopra la soglia da `daMinuti` minuti, con l'attesa data. */
export function luceAllarme(sopraSoglia, daMinuti, attesa) {
  if (!sopraSoglia) return "spento";
  return daMinuti >= attesa ? "attivo" : "in_attesa";
}
/** allarme: i momenti della notte, in ordine: [{id, min, luce}]. Dipendono dall'attesa scelta e dal destinatario. */
export function fasiNotte(sc, v) {
  const D = sc.allarme;
  const attesa = trova(D.attese, v.attesa, "scenario.allarme.attese").minuti;
  const subito = attesa === 0;
  const fasi = [{ id: "calma", min: D.inizio_min, luce: "spento" }];
  fasi.push({ id: subito ? "picco_suona" : "picco_attesa", min: D.picco.inizio_min, luce: luceAllarme(true, 0, attesa) });
  const suonaNelPicco = D.picco.durata_min >= attesa;
  if (!subito && suonaNelPicco) fasi.push({ id: "picco_suona", min: D.picco.inizio_min + attesa, luce: "attivo" });
  fasi.push({ id: "picco_finito", min: D.picco.inizio_min + D.picco.durata_min, luce: "spento" });
  fasi.push({ id: subito ? "giro_attivo" : "giro_attesa", min: D.giro.inizio_min, luce: luceAllarme(true, 0, attesa) });
  if (!subito) fasi.push({ id: "giro_attivo", min: D.giro.inizio_min + attesa, luce: "attivo" });
  fasi.push({ id: v.destinatario ? "fine_ricevuto" : "fine_nessuno", min: v.destinatario ? D.giro.inizio_min + attesa : D.fine_min, luce: "attivo" });
  return fasi;
}
/** allarme: il bilancio della notte: allarmi inutili, quando l'allarme diventa attivo, se qualcuno lo riceve, costo già speso. */
export function esitoNotte(sc, v) {
  const D = sc.allarme;
  const attesa = trova(D.attese, v.attesa, "scenario.allarme.attese").minuti;
  const inutili = D.picco.durata_min >= attesa ? 1 : 0;
  const attivo_min = D.giro.inizio_min + attesa;
  const fermato_min = v.destinatario ? attivo_min : D.fine_min;
  return { attesa, inutili, attivo_min, ricevuto: v.destinatario, fermato_min, costo_speso: (D.giro.costo_ora * (fermato_min - D.giro.inizio_min)) / 60 };
}

/** diagnosi: quante tracce restano con i filtri dati (in qualunque ordine). */
export function contaTracce(sc, filtri) {
  const D = sc.diagnosi;
  const attivi = filtri.map((id) => trova(D.filtri, id, "scenario.diagnosi.filtri"));
  return D.gruppi.filter((g) => attivi.every((f) => voce(g, f.campo, "gruppo di tracce") === f.valore)).reduce((a, g) => a + intero(g.n, "n"), 0);
}
/** diagnosi: la posizione (da 0) della prima riga rossa della traccia; -1 se non c'è. */
export function primaRossa(sc) {
  return sc.diagnosi.traccia.righe.findIndex((r) => r.errore);
}
/** diagnosi: le righe di istruzioni che la ricetta in uso ha e la ricetta nuova no. */
export function righePerse(sc) {
  const R = sc.diagnosi.ricette;
  const nuove = new Set(R.nuova.righe.map((r) => r.id));
  return R.in_uso.righe.filter((r) => !nuove.has(r.id));
}
const tuttiIFiltri = (sc, v) => sc.diagnosi.filtri.every((f) => v.filtri.includes(f.id));
const sullaRossa = (sc, v) => v.riga === primaRossa(sc) + 1;

/** danno: che cosa succede nei minuti dopo l'allarme con una prima mossa: costo speso, lead che aspettano, quote. */
export function esitoMossa(sc, idMossa) {
  const D = sc.danno;
  const m = trova(D.mosse, idMossa, "scenario.danno.mosse");
  const guasta = m.agente_acceso && m.ricetta_nuova_attiva;
  return {
    costo: guasta ? (positivo(D.costo_ora_guasto, "costo_ora_guasto") * D.minuti) / 60 : 0,
    aspettano: !m.agente_acceso ? D.lead_arrivati : guasta ? D.lead_senza_email : 0,
    quota_nuova: guasta ? D.quota_nuova : 0,
    quota_in_uso: !m.agente_acceso ? 0 : guasta ? 100 - D.quota_nuova : 100,
  };
}
/** danno: l'esito dei casi di prova su una ricetta: rosso solo se c'è il caso nuovo e alla ricetta manca la riga. */
export function esitoProva(sc, quale, casoAggiunto) {
  const r = voce(sc.danno.ricette, quale, "scenario.danno.ricette");
  return casoAggiunto && !booleano(r.ha_riga, `ricetta ${quale}`) ? "rosso" : "verde";
}

/** registro: un'azione è vera se dice chi la fa ed entro quando; altrimenti è un buon proposito. */
export function azioneVera(a) {
  return !!(a && a.chi && a.entro);
}
/** registro: il testo di un'azione: che cosa cambia, chi, entro quando (con «nessuno» dove manca). */
export function testoAzione(sc, a) {
  const E = sc.etichette;
  return { cosa: voce(a, "cosa", "azione"), chi: riempi(E_(sc, "azione_chi"), { chi: a.chi || E.nessuno }), entro: riempi(E_(sc, "azione_entro"), { entro: a.entro || E.nessuna }) };
}

// ------------------------------------------------------------------ esecuzione dei comandi (pura)

/**
 * Esegue un comando. Restituisce { stato, eventi, esito }: eventi = che cosa animare; esito = {classe:
 * ok|avviso|male, testo} per la finestra 4 (null dopo «ricomincia»). Lo stato di partenza non cambia.
 * Eventi: {tipo: entra|pulsa|scuoti, g} su un gruppo della scena; {tipo: pausa}; {tipo: conta, da, a} (giro: le
 * ripetizioni compaiono una alla volta); {tipo: fasi, n} (allarme: i momenti della notte uno alla volta).
 */
export function esegui(sc, stato, azione, iniziale) {
  if (azione === "ricomincia") return { stato: copia(iniziale), eventi: [], esito: null };
  const P = previsioneDi(sc, stato);
  if (!P || azione !== P.comando) return senzaSegni(eseguiComando(sc, stato, azione));
  // il comando che mette alla prova la previsione: prima si sceglie, poi l'esito dice com'è andata e perché
  if (stato.v.previsione === null) return { stato: copia(stato), eventi: [], esito: { classe: "avviso", testo: T(sc, "esito_prima_previsione") } };
  const r = eseguiComando(sc, stato, azione);
  // GIRO 2 O8: il verdetto arriva solo quando il comando mostra davvero ciò che la domanda chiede, e viene PRIMA del
  // fatto: «Giusto…» oppure «Non è così…» (mai il solo fatto dopo una scelta sbagliata); sbagliare non è mai rosso
  if (r.provata === false) return senzaSegni(r);
  if (!condizioneVera(P, r.stato.v)) return { ...senzaSegni(r), esito: { classe: r.esito.classe, testo: `${r.esito.testo} ${riempi(T(sc, "previsione_non_provata"), { ricomincia: E_(sc, "ricomincia") })}` } };
  const o = trova(P.opzioni, stato.v.previsione, `scenario.previsioni.${stato.passo}`);
  const verdetto = riempi(T(sc, o.giusta ? "previsione_giusta" : "previsione_sbagliata"), { scelta: voce(o, "etichetta", `previsione ${o.id}`), verdetto: o.verdetto });
  return { ...senzaSegni(r), esito: { classe: o.giusta ? "ok" : "avviso", testo: `${verdetto} ${r.esito.testo}` } };
}
const senzaSegni = (r) => ({ stato: r.stato, eventi: r.eventi, esito: r.esito });
/** Vero se lo stato è quello di cui parla la domanda della previsione (scenario.previsioni[passo].quando, facoltativo:
 *  chiave dello stato → valore; un elenco vale come insieme). */
export function condizioneVera(P, v) {
  if (!("quando" in P)) return true;
  return Object.entries(P.quando).every(([k, atteso]) => {
    if (!(k in v)) throw new Error(`${COMPONENTE}: la condizione della previsione cita «${k}», che non è nello stato`);
    if (Array.isArray(atteso)) return Array.isArray(v[k]) && v[k].length === atteso.length && atteso.every((x) => v[k].includes(x));
    return v[k] === atteso;
  });
}

function eseguiComando(sc, stato, azione) {
  if (!comandoAmmesso(stato.formato, azione) || eScelta(stato.formato, azione)) throw new Error(`${COMPONENTE}: azione sconosciuta «${azione}» nel formato «${stato.formato}»`);
  const s = copia(stato);
  const v = s.v;
  const eventi = [];
  const D = sc[s.formato];
  const fine = (classe, k, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(T(sc, k), val) } });
  const dice = (classe, testo, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(testo, val) } });
  // GIRO 2 O8: un esito che non mostra ancora il risultato chiesto da una previsione (manca un passo prima, o il
  // risultato arriva alla pressione dopo): la previsione non si giudica qui
  const manca = (k, val = {}) => ({ ...fine("avviso", k, val), provata: false });

  if (s.formato === "racconto") {
    const n = D.righe.length;
    if (azione === "manda") {
      if (v.righe >= n) return fine("avviso", "esito_traccia_completa", { n });
      v.righe += 1;
      eventi.push({ tipo: "entra", g: `riga_${v.righe - 1}` });
      return dice("ok", voce(D.righe[v.righe - 1], "spiega", "scenario.racconto.righe"), { k: v.righe, n });
    }
    if (azione === "mostra_log") {
      v.log = true;
      eventi.push({ tipo: "entra", g: "log" });
      return fine("avviso", "esito_log", { n: D.log.length });
    }
    if (azione === "tieni_solo") {
      if (!v.log) return manca("esito_prima_log");
      v.solo = true;
      eventi.push({ tipo: "pulsa", g: "log" });
      return fine("ok", "esito_solo", { lead: D.lead, n: D.log.filter((l) => l.lead === D.lead).length });
    }
    if (v.righe < n) return manca("esito_prima_righe", { n });
    v.totale = true;
    eventi.push({ tipo: "entra", g: "totali" });
    const t = totali(D.righe);
    return fine("ok", "esito_totale", { secondi: numero(sc, t.ms / 1000, 1), token: t.token, ricetta: D.ricetta });
  }

  if (s.formato === "dati") {
    if (azione === "manda") {
      v.mandata = v.registra ? "testo" : "codice";
      eventi.push({ tipo: "entra", g: "traccia" }, { tipo: "pulsa", g: "contenuto" });
      return fine(v.registra ? "male" : "ok", v.registra ? "esito_testo" : "esito_codice", { lead: D.lead, nome: D.nome });
    }
    if (azione === "interruttore") {
      v.registra = !v.registra;
      v.mandata = null;
      return fine("avviso", v.registra ? "esito_acceso" : "esito_spento");
    }
    v.chi = true;
    eventi.push({ tipo: "entra", g: "lettori_crm" }, { tipo: "pausa" }, { tipo: "entra", g: "lettori_servizio" });
    return fine("avviso", "esito_chi", { crm: D.crm_lettori.length, servizio: D.servizio_lettori.length });
  }

  if (s.formato === "giro") {
    const G = D.guasto;
    const val = () => { const c = contiGiro(sc, v); return { righe: c.righe, token: c.token, costo: soldi(sc, c.costo, D.prezzo.decimali), k: v.ripetizioni, n: G.ripetizioni, messaggio: G.riga_errore.testo }; };
    if (azione === "manda_normale") {
      v.vista = "normale";
      v.ripetizioni = 0;
      v.normale_fatta = true;
      eventi.push({ tipo: "entra", g: "traccia" }, { tipo: "pulsa", g: "contatori" });
      return fine("ok", "esito_normale", val());
    }
    if (azione === "manda_guasto") {
      if (v.vista === "guasto" && v.ripetizioni >= G.a_mano) return fine("avviso", "esito_usa_fine", val());
      v.ripetizioni = v.vista === "guasto" ? v.ripetizioni + 1 : 1;
      v.vista = "guasto";
      eventi.push({ tipo: "entra", g: `riga_${2 * v.ripetizioni - 1}` }, { tipo: "pulsa", g: "contatori" });
      return fine("male", v.ripetizioni === 1 ? "esito_guasto_prima" : "esito_guasto_ancora", val());
    }
    if (v.vista !== "guasto") return manca("esito_prima_guasto");
    if (v.ripetizioni >= G.ripetizioni) return manca("esito_gia_fine", val());
    eventi.push({ tipo: "conta", da: v.ripetizioni + 1, a: G.ripetizioni }, { tipo: "pulsa", g: "contatori" });
    v.ripetizioni = G.ripetizioni;
    const c = contiGiro(sc, v);
    const normale = costoStimato(totali(D.normale.righe).token, D.prezzo.per_mille);
    return fine("male", "esito_fine", { ...val(), massimo: c.righe, volte: Math.round(c.costo / normale), normale: soldi(sc, normale, D.prezzo.decimali) });
  }

  if (s.formato === "allarme") {
    if (azione === "interruttore") {
      v.destinatario = !v.destinatario;
      v.fase = null;
      eventi.push({ tipo: "pulsa", g: "scheda_destinatario" });
      return fine("avviso", v.destinatario ? "esito_rimesso" : "esito_tolto");
    }
    const fasi = fasiNotte(sc, v);
    const e = esitoNotte(sc, v);
    v.fase = fasi.length - 1;
    eventi.push({ tipo: "fasi", n: fasi.length }, { tipo: e.ricevuto ? "pulsa" : "scuoti", g: "luce" });
    const val = { attesa: e.attesa, inutili: e.inutili, ora: orario(sc, e.attivo_min), costo: soldi(sc, e.costo_speso, D.decimali), ora_picco: orario(sc, D.picco.inizio_min), ora_fine: orario(sc, D.fine_min) };
    if (!e.ricevuto) return fine("male", "esito_notte_nessuno", val);
    const scelta = trova(D.attese, v.attesa, "scenario.allarme.attese");
    return dice(voce(scelta, "classe", `attesa ${scelta.id}`), voce(scelta, "esito_notte", `attesa ${scelta.id}`), val);
  }

  if (s.formato === "diagnosi") {
    if (azione.startsWith("filtro_")) {
      const f = trova(D.filtri, azione.slice(7), "scenario.diagnosi.filtri");
      if (v.filtri.includes(f.id)) return manca("esito_filtro_gia", { n: contaTracce(sc, v.filtri) });
      const prima = contaTracce(sc, v.filtri);
      v.filtri.push(f.id);
      const n = contaTracce(sc, v.filtri);
      eventi.push({ tipo: "pulsa", g: "conteggio" });
      if (n === 1) { eventi.push({ tipo: "entra", g: "traccia" }, { tipo: "pulsa", g: "casella_sintomo" }); return fine("ok", "esito_una_traccia", { prima, lead: D.traccia.lead }); }
      return dice("avviso", voce(f, "esito", `filtro ${f.id}`), { prima, n });
    }
    if (azione === "scendi") {
      if (!tuttiIFiltri(sc, v)) return manca("esito_prima_filtri", { n: contaTracce(sc, v.filtri) });
      if (sullaRossa(sc, v)) return manca("esito_gia_rossa");
      v.riga += 1;
      v.confronto = false;
      eventi.push({ tipo: "pulsa", g: `riga_${v.riga - 1}` });
      if (!sullaRossa(sc, v)) return manca("esito_riga_buona", { k: v.riga });
      const r = D.traccia.righe[v.riga - 1];
      eventi.push({ tipo: "pulsa", g: "casella_errore" });
      return fine("male", "esito_prima_rossa", { k: v.riga, messaggio: r.testo, spiega: voce(r, "sotto", "riga rossa") });
    }
    if (!sullaRossa(sc, v)) return fine("avviso", "esito_prima_scendi");
    v.confronto = true;
    eventi.push({ tipo: "entra", g: "ricetta_in_uso" }, { tipo: "pausa" }, { tipo: "entra", g: "ricetta_nuova" }, { tipo: "pulsa", g: "casella_causa" });
    return fine("ok", "esito_confronto", { riga: righePerse(sc)[0].testo, in_uso: D.ricette.in_uso.numero, nuova: D.ricette.nuova.numero });
  }

  if (s.formato === "danno") {
    if (azione === "passa") {
      if (v.mossa === null) return fine("avviso", "esito_prima_mossa");
      const m = trova(D.mosse, v.mossa, "scenario.danno.mosse");
      const e = esitoMossa(sc, m.id);
      v.ultima = m.id;
      eventi.push({ tipo: "pulsa", g: "contatore_costo" }, { tipo: "pausa" }, { tipo: "pulsa", g: "contatore_aspettano" });
      return dice(voce(m, "classe", `mossa ${m.id}`), voce(m, "esito", `mossa ${m.id}`), { minuti: D.minuti, costo: soldi(sc, e.costo, D.decimali), aspettano: e.aspettano });
    }
    if (azione === "aggiungi_caso") {
      if (v.caso) return fine("avviso", "esito_caso_gia");
      v.caso = true;
      v.prove = { nuova: null, corretta: null };
      eventi.push({ tipo: "entra", g: "caso_nuovo" });
      return fine("ok", "esito_caso", { n: D.casi_iniziali + 1 });
    }
    const quale = azione === "prova_nuova" ? "nuova" : "corretta";
    const r = esitoProva(sc, quale, v.caso);
    v.prove[quale] = r;
    eventi.push({ tipo: r === "rosso" ? "scuoti" : "pulsa", g: `prova_${quale}` });
    const val = { numero: D.ricette[quale].numero, n: D.casi_iniziali + (v.caso ? 1 : 0) };
    if (!v.caso) return manca("esito_prova_senza_caso", val);
    return fine(r === "rosso" ? "male" : "ok", `esito_prova_${quale}_${r}`, val);
  }

  if (s.formato === "registro") {
    if (azione === "riempi") {
      if (v.sezioni >= D.sezioni.length) return fine("avviso", "esito_foglio_pieno");
      v.sezioni += 1;
      const z = D.sezioni[v.sezioni - 1];
      eventi.push({ tipo: "entra", g: `sezione_${z.id}` });
      return dice("ok", voce(z, "spiega", `sezione ${z.id}`));
    }
    if (azione === "scrivi") {
      if (v.sezioni < D.sezioni.length) return fine("avviso", "esito_prima_foglio");
      if (v.frase === null) return fine("avviso", "esito_prima_frase");
      const f = trova(D.frasi, v.frase, "scenario.registro.frasi");
      if (!v.scritte.includes(f.id)) v.scritte.push(f.id);
      eventi.push({ tipo: "entra", g: `azione_${f.id}` });
      return dice(azioneVera(f.azione) ? "ok" : "avviso", voce(f, "esito", `frase ${f.id}`));
    }
    const voceOra = D.voci[v.indice];
    if (azione === "voce_dopo") {
      v.indice = (v.indice + 1) % D.voci.length;
      v.casella = null;
      v.controllato = false;
      eventi.push({ tipo: "entra", g: "voce" });
      return fine("avviso", "esito_voce", { k: v.indice + 1, n: D.voci.length });
    }
    if (v.controllato) return fine("avviso", "esito_gia_controllato");
    if (v.casella === null) return fine("avviso", "esito_prima_casella");
    const giusto = (v.casella === "vera") === azioneVera(voceOra);
    eventi.push({ tipo: giusto ? "pulsa" : "scuoti", g: `casella_${v.casella}` });
    const spiega = voce(voceOra.spiega, v.casella, `voce ${voceOra.id}`);
    if (!giusto) return dice("avviso", `${T(sc, "sbagliato")} ${spiega}`); // mai rosso per una scelta dello studente (regola 16 della Bibbia)
    v.controllato = true;
    if (!v.giuste.includes(voceOra.id)) v.giuste.push(voceOra.id);
    return dice("ok", `${T(sc, "giusto")} ${spiega}`);
  }

  // casi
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
    if (v.scelta === null) return fine("avviso", "esito_prima_luogo");
    const giusto = v.scelta === caso.giusto;
    const spiega = voce(caso.spiega, v.scelta, `scenario.casi.elenco.${caso.id}.spiega`);
    eventi.push({ tipo: giusto ? "pulsa" : "scuoti", g: `luogo_${v.scelta}` });
    if (!giusto) return dice("avviso", `${T(sc, "sbagliato")} ${spiega}`); // mai rosso per una scelta dello studente (regola 16 della Bibbia)
    v.controllato = true;
    if (!v.giusti.includes(caso.id)) v.giusti.push(caso.id);
    return dice("ok", `${T(sc, "giusto")} ${spiega}`);
  }
  const l = trova(D.luoghi, azione.slice(6), "scenario.casi.luoghi");
  if (v.controllato) return fine("avviso", "esito_gia_controllato");
  v.scelta = l.id;
  return fine("avviso", "esito_luogo", { luogo: l.etichetta });
}

/** Cambia una scelta della finestra 3 (attesa, mossa, frase, casella). Ogni opzione porta la sua frase per la finestra 4. */
export function scegli(sc, stato, scelta, valore) {
  if (!eScelta(stato.formato, scelta)) throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
  const s = copia(stato);
  const v = s.v;
  if (scelta === PREVEDI) {
    const o = trova(previsioneDi(sc, s).opzioni, valore, `scenario.previsioni.${s.passo}`);
    v.previsione = o.id;
    return { stato: s, eventi: [], esito: { classe: "avviso", testo: o.esito_scelta } };
  }
  const opz = trova(SCELTE[s.formato][scelta](sc), valore, `scenario.${s.formato} (${scelta})`);
  let g = null;
  if (s.formato === "registro" && scelta === "casella" && v.controllato) return { stato: s, eventi: [], esito: { classe: "avviso", testo: T(sc, "esito_gia_controllato") } };
  v[scelta] = opz.id;
  if (s.formato === "allarme") { v.fase = null; g = "scheda_attesa"; }
  if (s.formato === "danno") { v.ultima = null; g = "mosse"; }
  if (s.formato === "registro") g = scelta === "frase" ? "sezione_azioni" : `casella_${opz.id}`;
  return { stato: s, eventi: [{ tipo: "pulsa", g }], esito: { classe: "avviso", testo: voce(opz, "esito_scelta", `opzione ${opz.id}`) } };
}

/** Contatori della finestra 4 («Adesso»): [{id, etichetta, valore}]. */
export function riepilogo(sc, stato) {
  const righe = riepilogoFormato(sc, stato);
  const P = previsioneDi(sc, stato);
  if (P) righe.push({ id: "previsione", etichetta: E_(sc, "rie_previsione"), valore: stato.v.previsione === null ? E_(sc, "non_ancora") : trova(P.opzioni, stato.v.previsione, "previsione").etichetta });
  return righe;
}
function riepilogoFormato(sc, stato) {
  const v = stato.v;
  const E = sc.etichette;
  const D = sc[stato.formato];
  const no = voce(E, "non_ancora", "scenario.etichette");
  const r = (id, valore) => ({ id, etichetta: voce(E, `rie_${id}`, "scenario.etichette"), valore: String(valore) });
  const kn = (k, n) => riempi(voce(E, "k_di_n", "scenario.etichette"), { k, n });
  if (stato.formato === "racconto") {
    const viste = D.righe.slice(0, v.righe);
    const lunga = viste.length ? viste.reduce((a, x) => (x.ms > a.ms ? x : a)) : null;
    return [r("righe", kn(v.righe, D.righe.length)), r("lunga", lunga ? lunga.testo : no), r("token", viste.length ? totali(viste).token : no)];
  }
  if (stato.formato === "dati") return [r("registra", E[v.registra ? "acceso" : "spento"]), r("nella_riga", v.mandata === null ? no : E[`riga_${v.mandata}`]), r("lettori_crm", v.chi ? D.crm_lettori.length : no), r("lettori_servizio", v.chi ? D.servizio_lettori.length : no)];
  if (stato.formato === "giro") {
    const c = contiGiro(sc, v);
    const normale = costoStimato(totali(D.normale.righe).token, D.prezzo.per_mille);
    const guasto = v.vista === "guasto" ? c.costo : null;
    return [r("righe", c ? c.righe : no), r("ripetizioni", v.vista === "guasto" ? v.ripetizioni : no), r("costo_normale", v.normale_fatta ? soldi(sc, normale, D.prezzo.decimali) : no), r("costo_guasto", guasto === null ? no : soldi(sc, guasto, D.prezzo.decimali))];
  }
  if (stato.formato === "allarme") {
    const e = esitoNotte(sc, v);
    const passata = v.fase !== null;
    return [r("attesa", trova(D.attese, v.attesa, "attese").etichetta), r("destinatario", v.destinatario ? D.scheda.destinatario : E.nessuno), r("inutili", passata ? e.inutili : no), r("costo_speso", passata ? soldi(sc, e.costo_speso, D.decimali) : no)];
  }
  if (stato.formato === "diagnosi") {
    const piene = [contaTracce(sc, v.filtri) === 1, sullaRossa(sc, v), v.confronto].filter(Boolean).length;
    return [r("tracce", contaTracce(sc, v.filtri)), r("segno", v.riga ? riempi(E.riga_k, { k: v.riga }) : no), r("caselle", kn(piene, 3))];
  }
  if (stato.formato === "danno") {
    const e = v.ultima === null ? null : esitoMossa(sc, v.ultima);
    const colore = (x) => (x === null ? no : E[x]);
    return [r("costo", e ? soldi(sc, e.costo, D.decimali) : no), r("aspettano", e ? e.aspettano : no), r("prova_nuova", colore(v.prove.nuova)), r("prova_corretta", colore(v.prove.corretta))];
  }
  if (stato.formato === "registro") {
    if (v.vista === "voci") return [r("voce", kn(v.indice + 1, D.voci.length)), r("giuste", v.giuste.length)];
    const scritte = v.scritte.map((id) => trova(D.frasi, id, "frasi").azione);
    return [r("sezioni", kn(v.sezioni, D.sezioni.length)), r("vere", scritte.filter(azioneVera).length), r("propositi", scritte.filter((a) => !azioneVera(a)).length)];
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
    linea(x1, y1, x2, y2, o = {}) { P.push({ t: "l", x1, y1, x2, y2, stroke: o.stroke ?? C("linea"), sw: o.sw ?? 2, dash: o.dash || null, g: o.g || null }); },
    /** Quante righe occupa un testo in una larghezza. */
    righe(testo, w, o = {}) { return o.mono ? aCapoMono(testo, w, o.px || PX.mono).length : kit.aCapoPx(testo, o.px || PX.testo, w, { grassetto: (o.peso || 500) >= 700 }).length; },
    /** Scrive `testo` da (x, y) entro w unità; restituisce la y della riga successiva. dentro = riquadro di contenimento. */
    testo(dentro, x, y, testo, o = {}) {
      const px = o.px || PX.testo;
      const grassetto = (o.peso || 500) >= 700;
      const w = o.w ?? (o.ancora === "middle" ? dentro.w - 16 : o.ancora === "end" ? x - dentro.x - 8 : dentro.x + dentro.w - x - 8);
      const righe = o.mono ? aCapoMono(testo, w, px) : kit.aCapoPx(testo, px, w, { grassetto });
      P.push({ t: "x", x, y, righe, px, peso: o.peso || 500, colore: o.colore || C("inchiostro"), ancora: o.ancora || "start", mono: !!o.mono, g: o.g || null, w, dentro, id: o.id || null });
      return y + righe.length * px * INTER;
    },
    /** Carta con fascia del titolo; restituisce la y della prima riga di contenuto. */
    carta(b, titolo, o = {}) {
      const ruolo = o.ruolo || "azione";
      this.rett(b, { g: o.g, stroke: o.bordo || C("linea"), fill: o.fill, sw: o.sw });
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
    /** Un contatore: il nome scritto sopra, il numero grande sotto. Restituisce la y dopo il numero. */
    contatore(b, nome, valore, o = {}) {
      this.rett(b, { g: o.g, fill: o.fill ?? C("carta"), stroke: o.stroke ?? C("linea") });
      const y = this.testo(b, b.x + 10, b.y + 20, nome, { colore: C("tenue"), g: o.g });
      this.testo(b, b.x + 10, y + 8, valore, { px: PX.numero, peso: 800, colore: o.colore || C("inchiostro"), g: o.g });
      return y + 8 + PX.numero * INTER - 8;
    },
    /**
     * La traccia a righe (la stessa figura in quattro schede): per ogni riga il nome di ciò che l'agente ha fatto,
     * la barra del tempo e, se la riga ha chiesto al modello, i token. Ogni nome sta su una riga sola (altrimenti errore).
     * o: {wl: larghezza dei nomi, wb: barra più lunga, maxMs, x0: rientro dei nomi, segno: riga col segno, E}
     */
    traccia(b, y0, righe, o) {
      const x0 = b.x + (o.x0 ?? 10);
      const xb = x0 + o.wl + 8;
      const maxMs = o.maxMs || Math.max(...righe.map((r) => r.ms));
      righe.forEach((r, i) => {
        const y = y0 + i * ALT_RIGA;
        const g = `riga_${i}`;
        const peso = 500; // il rosso basta a distinguere la riga finita con un errore
        if (this.righe(r.testo, o.wl, { peso }) !== 1 || kit.larghezzaStimata(r.testo, PX.testo) > o.wl) throw new Error(`${COMPONENTE}: il nome della riga «${r.testo}» non sta in ${o.wl} unità`);
        if (o.segno === i) {
          this.rett({ x: b.x + 4, y: y - 15, w: b.w - 8, h: ALT_RIGA - 2 }, { rx: 5, fill: C("azione", "chiaro"), stroke: C("azione"), sw: 1.5, g });
          this.testo(b, b.x + 8, y, o.E.segno, { peso: 800, colore: C("azione", "testo"), g, w: 16 });
        }
        this.testo(b, x0, y, r.testo, { w: o.wl, peso, colore: r.errore ? C("errore", "testo") : C("inchiostro"), g });
        this.rett({ x: xb, y: y - 11, w: Math.max(4, (o.wb * r.ms) / maxMs), h: 12 }, { rx: 3, fill: r.errore ? C("errore") : r.tipo === "modello" ? C("agente") : C("dato"), stroke: "none", sw: 0, g });
        if (r.token !== null && r.token !== undefined) this.testo(b, b.x + b.w - 8, y, riempi(o.E.n_token, { n: r.token }), { ancora: "end", colore: C("tenue"), g, w: b.x + b.w - 8 - (xb + o.wb + 4) });
      });
      return y0 + righe.length * ALT_RIGA;
    },
  };
}

function pianoRacconto(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.racconto, C = A.C;
  const sin = { x: 16, y: 40, w: 160, h: 236 }, tr = { x: 184, y: 40, w: 400, h: 236 }, lg = { x: 16, y: 284, w: 568, h: 148 };
  let y = A.carta(sin, E.richiesta_titolo, { ruolo: "dato" });
  y = A.testo(sin, sin.x + 10, y, D.richiesta, { peso: 700 });
  if (v.totale) {
    const t = totali(D.righe);
    for (const [k, val] of [["tot_tempo", riempi(E.secondi, { s: numero(sc, t.ms / 1000, 1) })], ["tot_token", String(t.token)], ["tot_ricetta", D.ricetta]]) {
      y = A.testo(sin, sin.x + 10, y + 6, E[k], { colore: C("tenue"), g: "totali" });
      y = A.testo(sin, sin.x + 10, y, val, { peso: 800, g: "totali" });
    }
  }
  y = A.carta(tr, riempi(E.traccia_titolo, { lead: D.lead }), { ruolo: "agente" });
  y = A.testo(tr, tr.x + 10, y, E.legenda, { colore: C("tenue") });
  if (!v.righe) A.vuoto({ x: tr.x + 10, y: y - 6, w: tr.w - 20, h: tr.y + tr.h - y - 4 }, E.traccia_vuota);
  else A.traccia(tr, y + 8, D.righe.slice(0, v.righe), { wl: 226, wb: 90, maxMs: Math.max(...D.righe.map((r) => r.ms)), E });
  if (!v.log) { A.vuoto(lg, E.log_vuoto, { g: "log" }); return; }
  y = A.carta(lg, v.solo ? riempi(E.log_titolo_solo, { lead: D.lead }) : E.log_titolo, { ruolo: v.solo ? "ok" : "neutro", g: "log" });
  D.log.forEach((l, i) => {
    const mio = l.lead === D.lead;
    A.testo(lg, lg.x + 12, y + i * RIGA, riempi(E.forma_log, { ora: l.ora, lead: l.lead, testo: l.testo }), { mono: true, peso: v.solo && mio ? 700 : 500, colore: v.solo && !mio ? C("neutro") : C("inchiostro"), g: "log" });
  });
}

function pianoDati(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.dati, C = A.C;
  const crm = { x: 16, y: 40, w: 232, h: 392 }, ser = { x: 272, y: 40, w: 312, h: 392 };
  A.rett(crm, { fill: C("fondo") });
  A.rett(ser, { fill: C("fondo") });
  A.linea(260, 40, 260, 432, { stroke: C("inchiostro"), sw: 3, dash: "7 5" });
  A.testo(crm, crm.x + 10, crm.y + 20, E.zona_crm, { peso: 800, colore: C("dato", "testo") });
  A.testo(ser, ser.x + 10, ser.y + 20, E.zona_servizio, { peso: 800, colore: C("agente", "testo") });
  const lead = { x: crm.x + 8, y: crm.y + 32, w: crm.w - 16, h: 150 };
  let y = A.carta(lead, riempi(E.lead_titolo, { lead: D.lead }), { ruolo: "dato" });
  y = A.testo(lead, lead.x + 10, y, D.nome, { peso: 700 });
  y = A.testo(lead, lead.x + 10, y + 4, E.messaggio_titolo, { colore: C("tenue") });
  A.testo(lead, lead.x + 10, y, D.messaggio);
  const elenco = (zona, y0, titolo, lista, g) => {
    const b = { x: zona.x + 8, y: y0, w: zona.w - 16, h: zona.y + zona.h - y0 - 8 };
    if (!v.chi) { A.vuoto(b, E.lettori_vuoto, { g }); return; }
    let yy = A.carta(b, riempi(titolo, { n: lista.length }), { ruolo: "avviso", g });
    for (const x of lista) yy = A.testo(b, b.x + 10, yy, riempi(E.punto, { testo: x }), { g });
  };
  elenco(crm, lead.y + lead.h + 8, E.lettori_crm, D.crm_lettori, "lettori_crm");
  const tr = { x: ser.x + 8, y: ser.y + 32, w: ser.w - 16, h: 222 };
  if (v.mandata === null) A.vuoto(tr, E.traccia_vuota, { g: "traccia" });
  else {
    y = A.carta(tr, riempi(E.traccia_titolo, { lead: D.lead }), { ruolo: "agente", g: "traccia" });
    y = A.traccia(tr, y, D.righe, { wl: 216, wb: 22, E });
    const testo = v.mandata === "testo";
    const dentro = { x: tr.x + 8, y: y - 12, w: tr.w - 16, h: tr.y + tr.h - y + 6 };
    A.rett(dentro, { rx: 6, fill: testo ? C("errore", "chiaro") : C("ok", "chiaro"), stroke: testo ? C("errore") : C("ok"), sw: 1.5, g: "contenuto" });
    y = A.testo(dentro, dentro.x + 8, y + 6, riempi(E.dentro_riga, { riga: D.righe.find((r) => r.contenuto).testo }), { colore: C("tenue"), g: "contenuto" });
    y = A.testo(dentro, dentro.x + 8, y, testo ? D.messaggio : riempi(E.codice_lead, { lead: D.lead }), { peso: 700, g: "contenuto" });
    if (testo) A.testo(dentro, dentro.x + 8, y, E.testo_uscito, { peso: 700, colore: C("errore", "testo"), g: "contenuto" });
  }
  elenco(ser, tr.y + tr.h + 8, E.lettori_servizio, D.servizio_lettori, "lettori_servizio");
}

function pianoGiro(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.giro, C = A.C, G = D.guasto;
  const tr = { x: 16, y: 40, w: 392, h: 392 }, dx = { x: 416, y: 40, w: 168, h: 392 };
  const conti = contiGiro(sc, v);
  if (v.vista === null) A.vuoto(tr, E.traccia_vuota, { g: "traccia" });
  else {
    const guasto = v.vista === "guasto";
    let y = A.carta(tr, riempi(E.traccia_titolo, { lead: guasto ? G.lead : D.normale.lead }), { ruolo: guasto ? "errore" : "agente", g: "traccia" });
    y = A.testo(tr, tr.x + 10, y, E.legenda, { colore: C("tenue"), g: "traccia" });
    const maxMs = Math.max(...D.normale.righe.map((r) => r.ms), G.riga_modello.ms, G.riga_errore.ms);
    const mostrate = guasto ? righeGiro(sc, Math.min(v.ripetizioni, G.a_mano)) : D.normale.righe;
    y = A.traccia(tr, y + 8, mostrate, { wl: 262, wb: 44, maxMs, E });
    if (guasto) {
      const spiegato = riempi(E.messaggio_spiegato, { messaggio: G.riga_errore.testo, spiega: G.riga_errore.sotto });
      const b = { x: tr.x + 8, y: y - 8, w: tr.w - 16, h: (1 + A.righe(spiegato, tr.w - 32)) * RIGA + 14 };
      A.rett(b, { rx: 6, fill: C("errore", "chiaro"), stroke: C("errore"), sw: 1.5, g: "ripetizioni" });
      y = A.testo(b, b.x + 8, y + 12, riempi(E.stessa_riga, { n: v.ripetizioni }), { peso: 800, colore: C("errore", "testo"), g: "ripetizioni" });
      y = A.testo(b, b.x + 8, y, spiegato, { g: "ripetizioni" });
    }
  }
  const no = E.non_ancora;
  const c1 = { x: dx.x, y: dx.y, w: dx.w, h: 82 }, c2 = { x: dx.x, y: dx.y + 90, w: dx.w, h: 64 }, c3 = { x: dx.x, y: dx.y + 162, w: dx.w, h: 230 };
  A.contatore(c1, E.cont_righe, conti ? String(conti.righe) : no, { g: "contatori" });
  A.contatore(c2, E.cont_token, conti ? String(conti.token) : no, { g: "contatori" });
  let y = A.contatore(c3, E.cont_costo, conti ? soldi(sc, conti.costo, D.prezzo.decimali) : no, { g: "contatori", colore: v.vista === "guasto" ? C("errore", "testo") : C("inchiostro") });
  y = A.testo(c3, c3.x + 10, y + 12, E.conto_titolo, { colore: C("tenue"), g: "contatori" });
  y = A.testo(c3, c3.x + 10, y, conti ? riempi(E.conto, { token: conti.token, prezzo: soldi(sc, D.prezzo.per_mille, 2), costo: soldi(sc, conti.costo, D.prezzo.decimali) }) : E.conto_vuoto, { g: "contatori" });
  A.testo(c3, c3.x + 10, y + 4, E.prezzo_esempio, { colore: C("tenue"), g: "contatori" });
}

function pianoAllarme(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.allarme, C = A.C;
  const notte = { x: 16, y: 40, w: 568, h: 152 }, scheda = { x: 16, y: 200, w: 384, h: 232 }, luce = { x: 408, y: 200, w: 176, h: 232 };
  A.carta(notte, E.notte_titolo, { ruolo: "neutro" });
  const gx = { x0: 96, x1: 572, y0: 166, h: 84 }; // area del grafico: asse in basso a y0, alto h
  const top = Math.max(D.picco.costo_ora, D.giro.costo_ora) * 1.1;
  const X = (min) => gx.x0 + ((min - D.inizio_min) / (D.fine_min - D.inizio_min)) * (gx.x1 - gx.x0);
  const Y = (costo) => gx.y0 - (costo / top) * gx.h;
  const blocco = (da, a, costo, fill, g) => A.rett({ x: X(da), y: Y(costo), w: Math.max(4, X(a) - X(da)), h: gx.y0 - Y(costo) }, { rx: 0, fill, stroke: "none", sw: 0, g });
  blocco(D.inizio_min, D.fine_min, D.normale, C("neutro", "chiaro"));
  blocco(D.picco.inizio_min, D.picco.inizio_min + D.picco.durata_min, D.picco.costo_ora, C("avviso"), "picco");
  blocco(D.giro.inizio_min, D.fine_min, D.giro.costo_ora, C("errore", "chiaro"), "giro");
  A.linea(gx.x0, gx.y0, gx.x1, gx.y0, { stroke: C("tenue"), sw: 1.5 });
  A.linea(gx.x0, Y(D.soglia), gx.x1, Y(D.soglia), { stroke: C("errore"), sw: 2, dash: "6 4" });
  A.testo(notte, gx.x0 - 6, Y(D.soglia) + 5, E.soglia, { ancora: "end", peso: 700, colore: C("errore", "testo"), w: 70 });
  A.testo(notte, gx.x0 - 6, gx.y0, E.normale, { ancora: "end", colore: C("tenue"), w: 70 });
  for (const m of D.ore_asse) A.testo(notte, X(m), gx.y0 + 16, orario(sc, m), { ancora: m === D.ore_asse[0] ? "start" : "middle", colore: C("tenue"), w: 50 });
  A.testo(notte, X(D.giro.inizio_min) + 8, Y(D.giro.costo_ora) + 18, E.blocco_giro, { peso: 700, colore: C("errore", "testo"), g: "giro", w: gx.x1 - X(D.giro.inizio_min) - 12 });
  const fasi = fasiNotte(sc, v);
  const fase = v.fase === null ? null : fasi[v.fase];
  A.testo(notte, X(D.picco.inizio_min) + 6, Y(D.picco.costo_ora) - 4, E.blocco_picco, { peso: 700, colore: C("avviso", "testo"), g: "picco", w: X(D.giro.inizio_min) - X(D.picco.inizio_min) - 10 });
  if (fase) A.linea(X(fase.min), gx.y0 - gx.h - 2, X(fase.min), gx.y0 + 3, { stroke: C("inchiostro"), sw: 2.5, dash: "4 3", g: "ora" });
  // la scheda dell'allarme: quattro righe, ognuna col nome, il valore e la spiegazione accanto
  let y = A.carta(scheda, E.scheda_titolo, { ruolo: "azione" });
  const attesa = trova(D.attese, v.attesa, "scenario.allarme.attese");
  const righe = [["numero", D.scheda.numero], ["soglia", riempi(E.scheda_soglia_valore, { soglia: soldi(sc, D.soglia, 0) })], ["attesa", attesa.etichetta], ["destinatario", v.destinatario ? riempi(E.scheda_destinatario_valore, { chi: D.scheda.destinatario, cosa: D.scheda.prima_cosa }) : E.nessun_destinatario]];
  for (const [id, valore] of righe) {
    const g = `scheda_${id}`;
    const manca = id === "destinatario" && !v.destinatario;
    y = A.testo(scheda, scheda.x + 10, y, riempi(E.scheda_riga, { nome: E[`scheda_${id}`], valore }), { peso: 700, colore: manca ? C("errore", "testo") : C("inchiostro"), g });
    y = A.testo(scheda, scheda.x + 10, y, E[`scheda_${id}_spiega`], { colore: C("tenue"), g }) + 4;
  }
  y = A.carta(luce, E.luce_titolo, { ruolo: "azione", g: "luce" });
  const stato = fase ? fase.luce : "spento";
  const ruoli = { spento: "neutro", in_attesa: "avviso", attivo: "errore" };
  LUCI.forEach((l, i) => {
    const b = { x: luce.x + 10, y: luce.y + 36 + i * 38, w: luce.w - 20, h: 32 };
    const acceso = l === stato;
    A.rett(b, { rx: 16, fill: acceso ? C(ruoli[l]) : C("carta"), stroke: C(ruoli[l]), sw: acceso ? 3 : 1.5, g: "luce" });
    A.testo(b, b.x + b.w / 2, b.y + 21, E[`luce_${l}`], { ancora: "middle", peso: acceso ? 800 : 500, colore: acceso ? C("carta") : C("tenue"), g: "luce" });
  });
  const sotto = { x: luce.x + 4, y: luce.y + 152, w: luce.w - 8, h: 76 };
  const frase = fase ? riempi(voce(E, `fase_${fase.id}`, "scenario.etichette"), { ora: orario(sc, fase.min) }) : E.fase_prima;
  A.testo(sotto, sotto.x + 6, sotto.y + 14, frase, { peso: fase && fase.id === "fine_nessuno" ? 800 : 500, colore: fase && fase.id === "fine_nessuno" ? C("errore", "testo") : C("inchiostro"), g: "luce" });
}

function pianoDiagnosi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.diagnosi, C = A.C;
  const n = contaTracce(sc, v.filtri);
  const persa = righePerse(sc)[0];
  const caselle = [["sintomo", n === 1, D.caselle.sintomo], ["errore", sullaRossa(sc, v), D.caselle.errore], ["causa", v.confronto, D.caselle.causa]];
  caselle.forEach(([id, piena, testo], i) => {
    const b = { x: 16 + i * 192, y: 40, w: 184, h: 104 };
    const g = `casella_${id}`;
    A.rett(b, { stroke: piena ? C("ok") : C("linea"), sw: piena ? 3 : 1.5, fill: piena ? C("ok", "chiaro") : C("carta"), dash: piena ? null : "6 5", g });
    const y = A.testo(b, b.x + 10, b.y + 22, E[`casella_${id}`], { peso: 800, colore: piena ? C("ok", "testo") : C("tenue"), g });
    A.testo(b, b.x + 10, y + 2, piena ? testo : E.casella_vuota, { colore: piena ? C("inchiostro") : C("tenue"), g });
  });
  if (v.confronto) {
    for (const [k, x] of [["in_uso", 16], ["nuova", 304]]) {
      const R = D.ricette[k];
      const b = { x, y: 152, w: 280, h: 280 };
      const g = `ricetta_${k}`;
      let y = A.carta(b, riempi(E[`ricetta_${k}`], { numero: R.numero }), { ruolo: k === "in_uso" ? "ok" : "errore", g });
      R.righe.forEach((r, i) => {
        const solo = k === "in_uso" && r.id === persa.id;
        const righe = A.righe(riempi(E.riga_istruzione, { k: i + 1, testo: r.testo }), b.w - 28, { peso: solo ? 700 : 500 });
        if (solo) A.rett({ x: b.x + 6, y: y - 15, w: b.w - 12, h: (righe + 1) * RIGA + 6 }, { rx: 6, fill: C("avviso", "chiaro"), stroke: C("avviso"), sw: 1.5, g });
        y = A.testo(b, b.x + 14, y, riempi(E.riga_istruzione, { k: i + 1, testo: r.testo }), { peso: solo ? 700 : 500, g, w: b.w - 28 });
        if (solo) y = A.testo(b, b.x + 14, y, E.riga_solo_qui, { peso: 700, colore: C("avviso", "testo"), g, w: b.w - 28 });
        y += 8;
      });
    }
    return;
  }
  const sin = { x: 16, y: 152, w: 184, h: 280 }, tr = { x: 208, y: 152, w: 376, h: 280 };
  let y = A.carta(sin, E.tracce_titolo, { ruolo: "neutro" });
  y = A.testo(sin, sin.x + 10, y + 10, String(n), { px: PX.numero, peso: 800, g: "conteggio" }) + 2;
  y = A.testo(sin, sin.x + 10, y, E.filtri_titolo, { colore: C("tenue") });
  for (const f of D.filtri) {
    const su = v.filtri.includes(f.id);
    y = A.testo(sin, sin.x + 10, y + 2, riempi(su ? E.filtro_su : E.filtro_giu, { nome: f.breve }), { peso: su ? 700 : 500, colore: su ? C("ok", "testo") : C("tenue") });
  }
  if (n !== 1) { A.vuoto(tr, riempi(E.troppe_tracce, { n }), { g: "traccia" }); return; }
  y = A.carta(tr, riempi(E.traccia_titolo, { lead: D.traccia.lead }), { ruolo: "errore", g: "traccia" });
  y = A.traccia(tr, y + 2, D.traccia.righe, { wl: 250, wb: 30, x0: 28, segno: v.riga ? v.riga - 1 : null, E });
  y = A.testo(tr, tr.x + 10, y + 2, riempi(E.altre_righe, { n: D.traccia.ripetizioni }), { colore: C("tenue"), g: "traccia" });
  if (sullaRossa(sc, v)) {
    const r = D.traccia.righe[v.riga - 1];
    const spiegato = riempi(E.messaggio_spiegato, { messaggio: r.testo, spiega: r.sotto });
    const b = { x: tr.x + 8, y: y - 8, w: tr.w - 16, h: A.righe(spiegato, tr.w - 32) * RIGA + 14 };
    A.rett(b, { rx: 6, fill: C("errore", "chiaro"), stroke: C("errore"), sw: 1.5, g: "spiegazione" });
    A.testo(b, b.x + 8, y + 12, spiegato, { g: "spiegazione" });
  }
}

function pianoDanno(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.danno, C = A.C;
  const e = v.ultima === null ? null : esitoMossa(sc, v.ultima);
  const no = E.non_ancora;
  A.contatore({ x: 16, y: 40, w: 280, h: 74 }, riempi(E.cont_costo, { minuti: D.minuti }), e ? soldi(sc, e.costo, D.decimali) : no, { g: "contatore_costo", colore: e && e.costo > 0 ? C("errore", "testo") : C("inchiostro") });
  A.contatore({ x: 304, y: 40, w: 280, h: 74 }, E.cont_aspettano, e ? String(e.aspettano) : no, { g: "contatore_aspettano", colore: e && e.aspettano > 0 ? C("errore", "testo") : C("inchiostro") });
  const quote = e || { quota_nuova: D.quota_nuova, quota_in_uso: 100 - D.quota_nuova };
  [["in_uso", 16, quote.quota_in_uso, "ok"], ["nuova", 304, quote.quota_nuova, "errore"]].forEach(([k, x, q, ruolo]) => {
    const b = { x, y: 122, w: 280, h: 96 };
    let y = A.carta(b, riempi(E[`ricetta_${k}`], { numero: D.ricette[k].numero }), { ruolo: q ? ruolo : "neutro", g: "mosse" });
    y = A.testo(b, b.x + 10, y, riempi(E.quota, { q }), { peso: 700, g: "mosse" });
    A.testo(b, b.x + 10, y, e ? voce(trova(D.mosse, v.ultima, "mosse"), `stato_${k}`, `mossa ${v.ultima}`) : E[`stato_${k}_prima`], { colore: C("tenue"), g: "mosse" });
  });
  const casi = { x: 16, y: 226, w: 568, h: 206 };
  let y = A.carta(casi, E.casi_titolo, { ruolo: "azione" });
  y = A.testo(casi, casi.x + 10, y, riempi(E.casi_riga, { n: D.casi_iniziali }));
  if (v.caso) A.testo(casi, casi.x + 10, y, riempi(E.caso_nuovo, { caso: D.caso_nuovo }), { peso: 700, colore: C("azione", "testo"), g: "caso_nuovo" });
  else A.testo(casi, casi.x + 10, y, E.caso_assente, { colore: C("tenue"), g: "caso_nuovo" });
  [["nuova", 24], ["corretta", 304]].forEach(([k, x]) => {
    const b = { x, y: 320, w: 272, h: 104 };
    const r = v.prove[k];
    const ruolo = r === null ? "neutro" : r === "rosso" ? "errore" : "ok";
    const g = `prova_${k}`;
    A.rett(b, { stroke: C(ruolo), sw: r === null ? 1.5 : 3, fill: C(ruolo, "chiaro"), dash: r === null ? "6 5" : null, g });
    const yy = A.testo(b, b.x + 10, b.y + 22, riempi(E.prova_titolo, { numero: D.ricette[k].numero }), { peso: 800, colore: C(ruolo, "testo"), g });
    A.testo(b, b.x + 10, yy + 2, r === null ? E.prova_non_fatta : E[`prova_${r}`], { g });
  });
}

function pianoRegistro(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.registro, C = A.C;
  if (v.vista === "voci") {
    const a = D.voci[v.indice];
    const t = testoAzione(sc, a);
    const testa = { x: 16, y: 40, w: 568, h: 170 };
    let y = A.carta(testa, riempi(E.voce_n, { k: v.indice + 1, n: D.voci.length }), { ruolo: "agente", g: "voce" });
    y = A.testo(testa, testa.x + 12, y + 2, t.cosa, { peso: 800, px: PX.titolo, g: "voce" });
    y = A.testo(testa, testa.x + 12, y + 4, t.chi, { colore: a.chi ? C("inchiostro") : C("tenue"), g: "voce" });
    A.testo(testa, testa.x + 12, y, t.entro, { colore: a.entro ? C("inchiostro") : C("tenue"), g: "voce" });
    D.caselle.forEach((c, i) => {
      const b = { x: 16 + i * 288, y: 218, w: 280, h: 130 };
      const g = `casella_${c.id}`;
      const scelta = v.casella === c.id;
      const ruolo = scelta ? (v.controllato ? "ok" : "azione") : "neutro";
      A.rett(b, { stroke: scelta ? C(ruolo) : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C(ruolo, "chiaro") : C("carta"), g });
      const yy = A.testo(b, b.x + 10, b.y + 24, c.etichetta, { peso: 800, colore: scelta ? C(ruolo, "testo") : C("inchiostro"), g });
      A.testo(b, b.x + 10, yy + 2, c.sotto, { colore: C("tenue"), g });
    });
    return;
  }
  const foglio = { x: 16, y: 40, w: 568, h: 392 };
  A.rett(foglio, { fill: C("carta") });
  let y = foglio.y + 20;
  D.sezioni.forEach((z, i) => {
    const g = `sezione_${z.id}`;
    const piena = i < v.sezioni;
    const b = { x: foglio.x + 6, y: y - 16, w: foglio.w - 12, h: z.alto };
    A.rett(b, { rx: 6, fill: piena ? C("fondo") : "none", stroke: C("linea"), sw: 1.5, dash: piena ? null : "6 5", g });
    A.testo(b, b.x + 8, y + 2, riempi(E.sezione_titolo, { k: i + 1, titolo: z.titolo }), { peso: 800, colore: piena ? C("inchiostro") : C("tenue"), g, w: 250 });
    A.testo(b, b.x + b.w - 8, y + 2, z.da_dove, { ancora: "end", colore: C("tenue"), g, w: 280 });
    let yy = y + 2 + RIGA;
    if (!piena) A.testo(b, b.x + 8, yy, E.sezione_vuota, { colore: C("tenue"), g });
    else if (z.id !== "azioni") for (const r of z.righe) yy = A.testo(b, b.x + 8, yy, r, { g });
    else if (!v.scritte.length) A.testo(b, b.x + 8, yy, E.azioni_vuote, { colore: C("tenue"), g });
    else v.scritte.forEach((id, k) => {
      const f = trova(D.frasi, id, "scenario.registro.frasi");
      const vera = azioneVera(f.azione);
      const t = testoAzione(sc, f.azione);
      const q = { x: b.x + 8 + k * 274, y: yy - 12, w: 266, h: b.y + b.h - yy + 6 };
      const ga = `azione_${f.id}`;
      A.rett(q, { rx: 6, fill: vera ? C("ok", "chiaro") : C("carta"), stroke: vera ? C("ok") : C("avviso"), sw: vera ? 2.5 : 2, dash: vera ? null : "6 5", g: ga });
      let ya = A.testo(q, q.x + 8, q.y + 18, t.cosa, { peso: 700, g: ga });
      ya = A.testo(q, q.x + 8, ya, t.chi, { colore: f.azione.chi ? C("inchiostro") : C("avviso", "testo"), g: ga });
      A.testo(q, q.x + 8, ya, t.entro, { colore: f.azione.entro ? C("inchiostro") : C("avviso", "testo"), g: ga });
    });
    y += z.alto + 6;
  });
}

function pianoCasi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.casi, C = A.C;
  const caso = trova(D.elenco, v.casi[v.indice], "casi");
  const testa = { x: 16, y: 40, w: 568, h: 140 };
  let y = A.carta(testa, riempi(E.caso_n, { k: v.indice + 1, n: v.casi.length }), { ruolo: "agente", g: "caso" });
  y = A.testo(testa, testa.x + 12, y + 2, caso.sintomo, { peso: 800, px: PX.titolo, g: "caso" });
  A.testo(testa, testa.x + 12, y + 2, caso.domanda, { colore: C("tenue"), g: "caso" });
  const wt = (568 - 8) / 2;
  D.luoghi.forEach((l, i) => {
    const b = { x: 16 + (i % 2) * (wt + 8), y: 188 + Math.floor(i / 2) * 124, w: wt, h: 116 };
    const g = `luogo_${l.id}`;
    const scelta = v.scelta === l.id;
    const ruolo = scelta ? (v.controllato ? "ok" : "azione") : "neutro";
    A.rett(b, { stroke: scelta ? C(ruolo) : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C(ruolo, "chiaro") : C("carta"), g });
    const yt = A.testo(b, b.x + 10, b.y + 20, E_(sc, `tipo_${l.tipo}`), { colore: C("tenue"), g });
    const yy = A.testo(b, b.x + 10, yt + 2, l.etichetta, { peso: 800, colore: scelta ? C(ruolo, "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 10, yy + 2, l.sotto, { colore: C("tenue"), g });
  });
}

const PIANI = { racconto: pianoRacconto, dati: pianoDati, giro: pianoGiro, allarme: pianoAllarme, diagnosi: pianoDiagnosi, danno: pianoDanno, registro: pianoRegistro, casi: pianoCasi };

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
  const E = sc.etichette;
  for (const seg of lez.segmenti) validaStato(sc, seg.stato_animazione);
  const tempi = voce(sc, "tempi", "scenario");
  const tempo = (k) => { const x = voce(tempi, k, "scenario.tempi"); if (!(Number.isFinite(x) && x >= 0)) throw new Error(`${COMPONENTE}: scenario.tempi.${k} non valido`); return x; };
  const pausa = tempo("pausa_rivelazione_ms"), passoConta = tempo("passo_conta_ms"), pausaFase = tempo("pausa_fase_ms");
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
  const gruppo = h("div", { class: "bs-gruppo" });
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
    if (p.t === "l") return s_("line", { x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, stroke: p.stroke, "stroke-width": p.sw, "stroke-linecap": "round", "stroke-dasharray": p.dash });
    return R.testo({ x: p.x, y: p.y, "font-size": p.px, "font-weight": p.peso, fill: p.colore, "text-anchor": p.ancora, class: p.mono ? "ka-mono" : null }, p.righe);
  }
  // st = lo stato da mostrare: di norma quello vero; durante «conta» e «fasi» uno stato intermedio (la vista)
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
    else figli.push(h("p", { class: "bs-attesa", "aria-live": "polite" }, esito ? E.in_corso : E.attesa));
    const ora = riepilogo(sc, st);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "bs-riepilogo" }, ...ora.map((r) => h("div", { class: prima && (prima.find((x) => x.id === r.id) || {}).valore !== r.valore ? "cambiato" : "" }, h("span", {}, r.etichetta), h("b", {}, r.valore)))));
    const nota = testoNota(sc, stato.formato);
    if (nota) figli.push(h("p", { class: "bs-nota" }, nota));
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
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}`, onclick: () => premi(id) }, etichettaComando(sc, stato, id)));
        primo = false;
      }
    }
    gruppo.append(h("button", { class: "btn bs-ricomincia", onclick: () => premi("ricomincia") }, E.ricomincia));
  }

  // animazioni degli eventi: una alla volta; dopo ogni await si controlla che la corsa sia ancora questa
  async function anima(eventi, mia) {
    const vivo = () => mia === corsa;
    const lento = eventi.some((ev) => ev.tipo === "conta" || ev.tipo === "fasi");
    for (const ev of eventi) {
      if (!vivo()) return;
      if (ev.tipo === "pausa") { if (!(await R.attendi(pausa))) return; if (!vivo()) return; continue; }
      if (ev.tipo === "conta" || ev.tipo === "fasi") {
        // la scena mostra uno stato intermedio alla volta; lo stato vero è già quello finale
        const chiave = ev.tipo === "conta" ? "ripetizioni" : "fase";
        const [da, a] = ev.tipo === "conta" ? [ev.da, ev.a] : [0, ev.n - 1];
        for (let k = da; k <= a; k += 1) {
          const vista = copia(stato);
          vista.v[chiave] = k;
          disegnaScena(vista);
          disegnaDestra(vista, false);
          if (!(await R.attendi(ev.tipo === "conta" ? passoConta : pausaFase))) return;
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
    if (lento && vivo()) { disegnaScena(); disegnaDestra(); }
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
