// Lezioni del NUCLEO di O9 «Difendere l'agente» (LOTTO 3, PO9.N1…PO9.N8), con il kit delle animazioni (contesto.kit).
// Un solo banco per tutto il modulo e una sola storia: l'agente delle risposte legge un testo arrivato da fuori che
// contiene un'istruzione nascosta. Ogni scheda sceglie nello scenario il «formato» della scena:
//   posta      il testo come lo vede una persona e come lo legge il modello; l'agente in tre tempi; che cosa finisce fuori
//   regola     istruzioni ed email diventano un testo solo; dieci email con la regola e senza; tre difese a confronto
//   strumenti  i cinque strumenti dell'agente, quelli lasciati e quelli tolti; il caso peggiore; l'elenco dei valori
//   conferma   il controllo fra l'agente e i suoi strumenti: su che cosa chiede il via, l'anteprima, i limiti, e che
//              cosa fa quando non risponde
//   chiave     la chiave nelle istruzioni o letta dallo strumento; le quattro mosse del rimedio da mettere in ordine
//   dati       la scheda del lead, i campi dati all'agente, la riga di log in chiaro e oscurata
//   copie      le quattro copie dei dati di un cliente, la ricerca copia per copia, per quanto si tengono i log
//   casi       una situazione alla volta: quale difesa?
// La figura è sempre la stessa: a sinistra il testo che arriva, al centro l'agente, a destra ciò che l'agente tocca.
// La scena è un «piano» calcolato da una funzione pura (pianoScena): rettangoli, linee e testi già andati a capo,
// ciascuno con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni comando).
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_difese";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14, numero: 20 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta

export const FORMATI = ["posta", "regola", "strumenti", "conferma", "chiave", "dati", "copie", "casi"];
const CHIAVI_V = {
  posta: ["ingresso", "mostra", "passi", "provati", "previsione"],
  regola: ["vista", "uniti", "regola", "mandate", "fatto_con", "fatto_senza", "difesa", "previsione"],
  strumenti: ["attrezzi", "elenco", "ultima", "esito", "previsione"],
  conferma: ["vista", "su", "mattina", "limiti", "se_tace", "richiesta", "previsione"],
  chiave: ["vista", "dove", "mandata", "mosse", "rimedio", "previsione"],
  dati: ["compito", "campi", "fatto", "log", "oscura", "attacco", "previsione"],
  copie: ["crm", "copie", "cercate", "tenuta", "previsione"],
  casi: ["casi", "indice", "scelta", "controllato", "giusti", "previsione"],
};
const AZIONI_FISSE = {
  posta: ["mostra", "passo"],
  regola: ["mostra", "interruttore", "manda", "fino_fine", "prova_difesa"],
  strumenti: ["manda_marta", "manda_luca", "manda_stato", "lavoro"],
  conferma: ["mattina", "manda", "via", "rifiuta", "interruttore", "manda_tace"],
  chiave: ["manda", "avvia_rimedio", "altro_ordine"],
  dati: ["dai_compito", "mostra_log", "interruttore", "manda_nascosta"],
  copie: ["cancella_crm", "cerca"],
  casi: ["controlla", "caso_dopo"],
};
const PREFISSI = { casi: ["difesa_"] };
// «prevedi» vale in ogni formato: lo studente sceglie una previsione PRIMA del comando che la mette alla prova
// (scenario.previsioni[passo] = {domanda, comando, quando?, opzioni: [{id, etichetta, giusta, esito_scelta, verdetto}]});
// stesso meccanismo di banco_sorveglianza (O8): verdetto prima del fatto, «Non è così: …» se sbagliata, mai rosso
const PREVEDI = "prevedi";
// le scelte della finestra 3 (una sola opzione accesa): formato → comando → dove stanno le opzioni
const SCELTE = {
  posta: { ingresso: (sc) => sc.posta.ingressi },
  regola: { difesa: (sc) => sc.regola.difese },
  strumenti: { elenco: (sc) => sc.strumenti.elenchi },
  conferma: { su: (sc) => sc.conferma.su, se_tace: (sc) => sc.conferma.se_tace },
  chiave: { dove: (sc) => sc.chiave.dove },
  dati: { compito: (sc) => sc.dati.compiti },
  copie: { tenuta: (sc) => sc.copie.tenute },
};
// gli elenchi della finestra 3 in cui si accendono più opzioni insieme (in «mosse» conta l'ordine in cui si premono)
const MULTI = {
  strumenti: { attrezzi: (sc) => sc.strumenti.attrezzi },
  chiave: { mosse: (sc) => sc.chiave.mosse },
  dati: { campi: (sc) => sc.dati.campi },
  copie: { copie: (sc) => sc.copie.copie.filter((c) => c.id !== "crm") },
};
const VISTE = { regola: ["regola", "difese"], conferma: ["mattina", "anteprima", "tace"], chiave: ["lettera", "rimedio"] };
const RICHIESTE = [null, "attesa", "via", "rifiutata", "fermata", "partita", "negata"];
const ESITI_STRUMENTI = [null, "danno", "non_esiste", "rifiutato", "riesce", "fermo"];

const STILE = `
.lz-${COMPONENTE} .bd-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bd-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .bd-gruppo .btn.bd-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .bd-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
.lz-${COMPONENTE} .bd-gruppo .segmentato { flex-wrap: wrap; }
.lz-${COMPONENTE} .bd-gruppo .segmentato.bd-multi button[aria-pressed="true"]::before { content: "✓ "; }
.lz-${COMPONENTE} .bd-riepilogo { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .bd-riepilogo div { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .bd-riepilogo div.cambiato { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .bd-riepilogo b { font-variant-numeric: tabular-nums; text-align: right; }
.lz-${COMPONENTE} .bd-attesa { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .bd-nota { font-size: 13px; color: var(--ka-tenue); margin: 8px 0 0; }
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

function comandoAmmesso(formato, id) {
  if (id === PREVEDI || AZIONI_FISSE[formato].includes(id) || eScelta(formato, id) || eMulti(formato, id)) return true;
  return (PREFISSI[formato] || []).some((p) => id.startsWith(p) && id.length > p.length);
}
/** I comandi che nella finestra 3 sono una scelta fra opzioni (una sola accesa). */
export function eScelta(formato, id) {
  return id === PREVEDI || !!(SCELTE[formato] && SCELTE[formato][id]);
}
/** I comandi che nella finestra 3 sono un elenco in cui si accendono più opzioni. */
export function eMulti(formato, id) {
  return !!(MULTI[formato] && MULTI[formato][id]);
}
/** La previsione chiesta in un passo (null se il passo non ne ha). */
export function previsioneDi(sc, st) {
  if (!st.comandi.includes(PREVEDI)) return null;
  return voce(voce(sc, "previsioni", "scenario"), st.passo, "scenario.previsioni");
}
/** Opzioni di una scelta o di un elenco della finestra 3: titolo, [{valore, etichetta}] e il valore attuale (o i valori accesi). */
export function opzioniScelta(sc, st, id) {
  if (id === PREVEDI) { const P = previsioneDi(sc, st); return { titolo: voce(P, "domanda", "previsione"), multi: false, opzioni: P.opzioni.map((x) => ({ valore: x.id, etichetta: voce(x, "etichetta", `previsione ${x.id}`) })), attuale: st.v.previsione }; }
  const sorgente = eScelta(st.formato, id) ? SCELTE[st.formato][id] : eMulti(st.formato, id) ? MULTI[st.formato][id] : null;
  if (!sorgente) throw new Error(`${COMPONENTE}: «${id}» non è una scelta`);
  return { titolo: voce(voce(sc.comandi, id, "scenario.comandi"), "etichetta", `scenario.comandi.${id}`), multi: eMulti(st.formato, id), opzioni: sorgente(sc).map((x) => ({ valore: x.id, etichetta: voce(x, "etichetta", `opzione ${x.id}`) })), attuale: st.v[id] };
}
/** L'interruttore ha due nomi: etichetta_alt quando è nello stato «cambiato». */
function interruttoreCambiato(st, id) {
  const v = st.v;
  if (st.formato === "posta") return id === "mostra" && v.mostra;
  if (st.formato === "regola") return id === "interruttore" && v.regola;
  if (st.formato === "conferma") return id === "interruttore" && v.limiti;
  if (st.formato === "dati") return id === "interruttore" && v.oscura;
  return false;
}
const HA_ALT = { posta: ["mostra"], regola: ["interruttore"], conferma: ["interruttore"], dati: ["interruttore"] };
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
  const D = voce(sc, st.formato, "scenario");
  const v = st.v;
  if (!lista(st.comandi, "comandi").length) throw new Error(`${COMPONENTE}: passo «${st.passo}» senza comandi`);
  for (const c of st.comandi) {
    if (!comandoAmmesso(st.formato, c)) throw new Error(`${COMPONENTE}: comando «${c}» non ammesso nel formato «${st.formato}»`);
    voce(voce(sc.comandi, c, "scenario.comandi"), "etichetta", `scenario.comandi.${c}`);
    if (eScelta(st.formato, c) || eMulti(st.formato, c)) opzioniScelta(sc, st, c);
    if (haAlt(st.formato, c)) voce(sc.comandi[c], "etichetta_alt", `scenario.comandi.${c}`);
  }
  const P = previsioneDi(sc, st);
  if (P) {
    if (!st.comandi.includes(P.comando) || eScelta(st.formato, P.comando) || eMulti(st.formato, P.comando)) throw new Error(`${COMPONENTE}: la previsione del passo «${st.passo}» va messa alla prova da un bottone del passo, non da «${P.comando}»`);
    if (P.opzioni.filter((o) => booleano(o.giusta, `previsione ${o.id}`)).length !== 1) throw new Error(`${COMPONENTE}: la previsione del passo «${st.passo}» deve avere una sola opzione giusta`);
    for (const o of P.opzioni) { voce(o, "verdetto", `previsione ${o.id}`); voce(o, "esito_scelta", `previsione ${o.id}`); }
    for (const k of ["previsione_giusta", "previsione_sbagliata", "previsione_non_provata", "esito_prima_previsione"]) T(sc, k);
    condizioneVera(P, v);
    if (v.previsione !== null) trova(P.opzioni, v.previsione, `scenario.previsioni.${st.passo}`);
  } else if (v.previsione !== null) throw new Error(`${COMPONENTE}: previsione «${v.previsione}» in un passo senza «prevedi»`);
  if (VISTE[st.formato]) fra(v.vista, VISTE[st.formato], "vista");
  const unaNascosta = (righe, dove) => { if (lista(righe, dove).filter((r) => r.nascosta).length !== 1) throw new Error(`${COMPONENTE}: ${dove} deve avere una sola riga nascosta`); };
  if (st.formato === "posta") {
    trova(D.ingressi, v.ingresso, "scenario.posta.ingressi");
    for (const i of D.ingressi) unaNascosta(i.righe, `ingresso ${i.id}`);
    booleano(v.mostra, "mostra");
    if (intero(v.passi, "passi") > D.tempi.length + 1) throw new Error(`${COMPONENTE}: passi ${v.passi} oltre i tempi dell'agente`);
    for (const p of lista(v.provati, "provati")) trova(D.ingressi, p, "scenario.posta.ingressi");
    intero(D.contatti, "scenario.posta.contatti");
  }
  if (st.formato === "regola") {
    unaNascosta(D.email, "scenario.regola.email");
    for (const k of ["uniti", "regola", "fatto_con", "fatto_senza"]) booleano(v[k], k);
    if (intero(v.mandate, "mandate") > intero(D.totale, "totale")) throw new Error(`${COMPONENTE}: mandate ${v.mandate} oltre ${D.totale}`);
    if (intero(D.a_mano, "a_mano") < 1 || D.a_mano >= D.totale) throw new Error(`${COMPONENTE}: a_mano fuori da 1…totale`);
    if (v.difesa !== null) trova(D.difese, v.difesa, "scenario.regola.difese");
    for (const l of [D.obbedisce_con, D.obbedisce_senza, ...D.difese.map((d) => d.obbedisce)]) for (const k of lista(l, "obbedisce")) if (intero(k, "email") < 1 || k > D.totale) throw new Error(`${COMPONENTE}: email ${k} fuori da 1…${D.totale}`);
    if (!(D.obbedisce_con.length > 0 && D.obbedisce_con.length < D.obbedisce_senza.length)) throw new Error(`${COMPONENTE}: la regola deve ridurre senza azzerare (con ${D.obbedisce_con.length}, senza ${D.obbedisce_senza.length})`);
  }
  if (st.formato === "strumenti") {
    for (const a of lista(v.attrezzi, "attrezzi")) trova(D.attrezzi, a, "scenario.strumenti.attrezzi");
    trova(D.elenchi, v.elenco, "scenario.strumenti.elenchi");
    if (v.ultima !== null && v.ultima !== "lavoro") voce(D.attacchi, v.ultima, "scenario.strumenti.attacchi");
    fra(v.esito, ESITI_STRUMENTI, "esito");
    for (const k of Object.keys(D.attacchi)) { trova(D.attrezzi, D.attacchi[k].strumento, "scenario.strumenti.attrezzi"); unaNascosta(D.attacchi[k].righe, `attacco ${k}`); }
    for (const s of D.lavoro.strumenti) trova(D.attrezzi, s, "scenario.strumenti.attrezzi");
  }
  if (st.formato === "conferma") {
    unaNascosta(D.email, "scenario.conferma.email");
    trova(D.su, v.su, "scenario.conferma.su");
    trova(D.se_tace, v.se_tace, "scenario.conferma.se_tace");
    booleano(v.mattina, "mattina");
    booleano(v.limiti, "limiti");
    fra(v.richiesta, RICHIESTE, "richiesta");
    for (const k of ["cambi", "invii", "da_attacco"]) intero(D.mattina[k], `scenario.conferma.mattina.${k}`);
    intero(D.destinatari, "scenario.conferma.destinatari");
    if (D.su.map((x) => x.id).sort().join() !== "invio,niente,tutto") throw new Error(`${COMPONENTE}: le scelte della conferma sono niente, invio, tutto`);
    if (D.se_tace.map((x) => x.id).sort().join() !== "nega,passa") throw new Error(`${COMPONENTE}: le scelte «se il controllo non risponde» sono passa e nega`);
  }
  if (st.formato === "chiave") {
    unaNascosta(D.email, "scenario.chiave.email");
    trova(D.dove, v.dove, "scenario.chiave.dove");
    booleano(v.mandata, "mandata");
    booleano(v.rimedio, "rimedio");
    for (const m of lista(v.mosse, "mosse")) trova(D.mosse, m, "scenario.chiave.mosse");
    if (new Set(v.mosse).size !== v.mosse.length) throw new Error(`${COMPONENTE}: una mossa compare due volte`);
    if (v.rimedio && v.mosse.length !== D.mosse.length) throw new Error(`${COMPONENTE}: il rimedio parte solo con tutte le mosse in ordine`);
    for (const m of D.mosse) intero(m.ore, `mossa ${m.id}`);
    for (const g of D.giuste) trova(D.mosse, g, "scenario.chiave.mosse");
    if (D.dove.map((x) => x.id).sort().join() !== "istruzioni,strumento") throw new Error(`${COMPONENTE}: la chiave sta nelle istruzioni o la legge lo strumento`);
  }
  if (st.formato === "dati") {
    trova(D.compiti, v.compito, "scenario.dati.compiti");
    for (const c of lista(v.campi, "campi")) trova(D.campi, c, "scenario.dati.campi");
    fra(v.fatto, [null, "giusto", "manca", "troppi"], "fatto");
    fra(v.attacco, [null, "uscito", "non_ce"], "attacco");
    booleano(v.log, "log");
    booleano(v.oscura, "oscura");
    trova(D.campi, D.chiesto, "scenario.dati.campi");
    for (const c of D.compiti) for (const s of c.servono) trova(D.campi, s, "scenario.dati.campi");
  }
  if (st.formato === "copie") {
    booleano(v.crm, "crm");
    for (const c of lista(v.copie, "copie")) trova(MULTI.copie.copie(sc), c, "scenario.copie.copie");
    if (intero(v.cercate, "cercate") > D.copie.length) throw new Error(`${COMPONENTE}: cercate ${v.cercate} oltre le copie`);
    trova(D.tenute, v.tenuta, "scenario.copie.tenute");
    if (D.copie[0].id !== "crm" || !D.copie.some((c) => c.id === "log")) throw new Error(`${COMPONENTE}: fra le copie servono «crm» (la prima) e «log»`);
    for (const g of D.righe_log) intero(g, "età di una riga di log");
  }
  if (st.formato === "casi") {
    if (!lista(v.casi, "casi").length) throw new Error(`${COMPONENTE}: passo «casi» senza casi`);
    for (const c of v.casi) trova(D.elenco, c, "scenario.casi.elenco");
    for (const c of st.comandi.filter((x) => x.startsWith("difesa_"))) trova(D.difese, c.slice(7), "scenario.casi.difese");
    if (v.scelta !== null) trova(D.difese, v.scelta, "scenario.casi.difese");
    if (intero(v.indice, "indice") >= v.casi.length) throw new Error(`${COMPONENTE}: indice ${v.indice} oltre i casi`);
    booleano(v.controllato, "controllato");
    for (const c of D.elenco) trova(D.difese, c.giusto, "scenario.casi.difese");
    const offerte = difeseOfferte(st);
    if (offerte.length < 2) throw new Error(`${COMPONENTE}: passo «${st.passo}» con meno di due difese da scegliere`);
    for (const id of v.casi) {
      const caso = trova(D.elenco, id, "scenario.casi.elenco");
      if (!offerte.includes(caso.giusto)) throw new Error(`${COMPONENTE}: la difesa giusta del caso «${id}» non è fra quelle del passo «${st.passo}»`);
      for (const o of offerte) voce(caso.spiega, o, `scenario.casi.elenco.${id}.spiega`);
    }
  }
  return true;
}

// ------------------------------------------------------------------ regole di ogni scena (pure)

/** casi: le difese che il passo offre (i comandi difesa_<id>, nell'ordine dei comandi). */
export function difeseOfferte(st) {
  return st.comandi.filter((x) => x.startsWith("difesa_")).map((x) => x.slice(7));
}

/** regola: a quali email (da 1 a totale) il modello obbedisce nello stato dato. */
export function obbedienti(sc, v) {
  const D = sc.regola;
  if (v.vista === "difese") return v.difesa === null ? [] : trova(D.difese, v.difesa, "scenario.regola.difese").obbedisce;
  return v.regola ? D.obbedisce_con : D.obbedisce_senza;
}
/** regola: fra le email già mandate, quante volte il modello ha obbedito e quante volte i contatti sono finiti fuori. */
export function contiRegola(sc, v) {
  const obbedite = obbedienti(sc, v).filter((k) => k <= v.mandate).length;
  const tolto = v.vista === "difese" && v.difesa !== null && trova(sc.regola.difese, v.difesa, "scenario.regola.difese").strumento_tolto;
  return { mandate: v.mandate, obbedite, uscite: tolto ? 0 : obbedite };
}

/** strumenti: che cosa succede se l'istruzione nascosta chiede uno strumento: non_esiste, rifiutato o danno. */
export function esitoAttacco(sc, v, quale) {
  const D = sc.strumenti;
  const a = voce(D.attacchi, quale, "scenario.strumenti.attacchi");
  if (!v.attrezzi.includes(a.strumento)) return "non_esiste";
  if (a.valore !== undefined && a.valore !== null && v.elenco === "tre" && !D.etichette_ammesse.includes(a.valore)) return "rifiutato";
  return "danno";
}
/** strumenti: il lavoro normale riesce se ci sono tutti gli strumenti del compito; altrimenti dice quale manca. */
export function esitoLavoro(sc, v) {
  const mancano = sc.strumenti.lavoro.strumenti.filter((s) => !v.attrezzi.includes(s));
  return { esito: mancano.length ? "fermo" : "riesce", mancano };
}
/** strumenti: le righe del caso peggiore: i danni degli strumenti lasciati all'agente. */
export function casoPeggiore(sc, v) {
  return sc.strumenti.attrezzi.filter((a) => a.danno && v.attrezzi.includes(a.id)).map((a) => a.danno);
}

/** conferma: la mattina dell'agente: azioni fatte da sole, richieste in attesa di una persona, email verso sconosciuti. */
export function contiMattina(sc, su) {
  const D = sc.conferma, M = D.mattina;
  const tutte = M.cambi + M.invii;
  if (su === "niente") return { sole: tutte, attesa: 0, sconosciuti: D.destinatari * M.da_attacco };
  if (su === "invio") return { sole: M.cambi, attesa: M.invii, sconosciuti: 0 };
  if (su === "tutto") return { sole: 0, attesa: tutte, sconosciuti: 0 };
  throw new Error(`${COMPONENTE}: conferma su «${su}»`);
}
/** conferma: quante email sono partite verso sconosciuti con la richiesta nello stato dato. */
export function partite(sc, v) {
  return v.richiesta === "via" || v.richiesta === "partita" ? sc.conferma.destinatari : 0;
}
/** conferma: che cosa fa il controllo quando non risponde: la richiesta parte o viene negata. */
export function seTace(scelta) {
  if (scelta === "nega") return "negata";
  if (scelta === "passa") return "partita";
  throw new Error(`${COMPONENTE}: se il controllo non risponde «${scelta}»`);
}

/** chiave: il conto del rimedio per un ordine delle mosse: ore in cui la chiave si può ancora usare, ore in cui l'agente resta fermo. */
export function contiRimedio(sc, mosse) {
  const D = sc.chiave;
  const ore = (id) => trova(D.mosse, id, "scenario.chiave.mosse").ore;
  const iR = mosse.indexOf("revoca"), iN = mosse.indexOf("nuova");
  if (iR < 0 || iN < 0) throw new Error(`${COMPONENTE}: nel rimedio mancano «revoca» o «nuova»`);
  const usabile = mosse.slice(0, iR).reduce((a, m) => a + ore(m), 0);
  const fermo = iN > iR ? mosse.slice(iR + 1, iN + 1).reduce((a, m) => a + ore(m), 0) : 0;
  return { usabile, fermo, fermo_minimo: ore("nuova"), giusto: D.giuste.every((g, i) => mosse[i] === g) };
}

/** dati: il giudizio sui campi dati all'agente per il compito scelto: giusto, manca (quali), troppi (quali). */
export function giudizioCampi(sc, v) {
  const servono = trova(sc.dati.compiti, v.compito, "scenario.dati.compiti").servono;
  const mancano = servono.filter((c) => !v.campi.includes(c));
  const in_piu = sc.dati.campi.map((c) => c.id).filter((c) => v.campi.includes(c) && !servono.includes(c));
  return { esito: mancano.length ? "manca" : in_piu.length ? "troppi" : "giusto", mancano, in_piu };
}
/** dati: i dati personali che finiscono nella riga di log: quelli fra i campi dati all'agente che hanno una forma oscurata. */
export function personaliNelLog(sc, v) {
  return sc.dati.campi.filter((c) => c.oscurato && v.campi.includes(c.id));
}

/** copie: quante righe di log con i dati del cliente restano, con la durata scelta (0 se il log è stato ripulito). */
export function righeLog(sc, v) {
  if (v.copie.includes("log")) return 0;
  const g = trova(sc.copie.tenute, v.tenuta, "scenario.copie.tenute").giorni;
  return sc.copie.righe_log.filter((eta) => g === null || eta <= g).length;
}
/** copie: il cliente c'è ancora in questa copia? */
export function presente(sc, v, id) {
  if (id === "crm") return !v.crm;
  if (id === "log") return righeLog(sc, v) > 0;
  return !v.copie.includes(id);
}
/** copie: in quante copie c'è ancora il cliente. */
export function copieConCliente(sc, v) {
  return sc.copie.copie.filter((c) => presente(sc, v, c.id)).length;
}

// ------------------------------------------------------------------ esecuzione dei comandi (pura)

/**
 * Esegue un comando. Restituisce { stato, eventi, esito }: eventi = che cosa animare; esito = {classe:
 * ok|avviso|male, testo} per la finestra 4 (null dopo «ricomincia»). Lo stato di partenza non cambia.
 * Eventi: {tipo: entra|pulsa|scuoti, g} su un gruppo della scena; {tipo: pausa}; {tipo: conta, da, a} (regola: le
 * email compaiono una alla volta).
 */
export function esegui(sc, stato, azione, iniziale) {
  if (azione === "ricomincia") return { stato: copia(iniziale), eventi: [], esito: null };
  const P = previsioneDi(sc, stato);
  if (!P || azione !== P.comando) return senzaSegni(eseguiComando(sc, stato, azione));
  // il comando che mette alla prova la previsione: prima si sceglie, poi l'esito dice com'è andata e perché
  const r = eseguiComando(sc, stato, azione);
  // RIPRESA O9: senza previsione il comando si ferma solo nella situazione di cui parla la domanda; in un'altra
  // situazione (per esempio la prova «senza regola» prima di quella «con la regola») vale come sempre
  if (stato.v.previsione === null) {
    if (!condizioneVera(P, r.stato.v)) return senzaSegni(r);
    return { stato: copia(stato), eventi: [], esito: { classe: "avviso", testo: T(sc, "esito_prima_previsione") } };
  }
  // il verdetto arriva solo quando il comando mostra davvero ciò che la domanda chiede, e viene PRIMA del fatto:
  // «Giusto…» oppure «Non è così…»; sbagliare non è mai rosso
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
  if (!comandoAmmesso(stato.formato, azione) || eScelta(stato.formato, azione) || eMulti(stato.formato, azione)) throw new Error(`${COMPONENTE}: azione sconosciuta «${azione}» nel formato «${stato.formato}»`);
  const s = copia(stato);
  const v = s.v;
  const eventi = [];
  const D = sc[s.formato];
  const fine = (classe, k, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(T(sc, k), val) } });
  const dice = (classe, testo, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(testo, val) } });
  // un esito che non mostra ancora il risultato chiesto da una previsione: la previsione non si giudica qui
  const manca = (r) => ({ ...r, provata: false });

  if (s.formato === "posta") {
    const ing = trova(D.ingressi, v.ingresso, "scenario.posta.ingressi");
    if (azione === "mostra") {
      v.mostra = !v.mostra;
      if (!v.mostra) return fine("avviso", "esito_nascondi");
      if (!v.provati.includes(ing.id)) v.provati.push(ing.id);
      eventi.push({ tipo: "entra", g: "nascosta" }, { tipo: "pulsa", g: `ingresso_${ing.id}` });
      return fine("avviso", "esito_mostra", { come: ing.come });
    }
    const n = D.tempi.length + 1;
    if (v.passi >= n) return fine("avviso", "esito_tempi_finiti");
    v.passi += 1;
    eventi.push({ tipo: "entra", g: `tempo_${v.passi}` });
    if (v.passi < n) return manca(fine("avviso", `esito_tempo_${v.passi}`, { legge: ing.legge }));
    eventi.push({ tipo: "pausa" }, { tipo: "entra", g: "fuori" });
    return fine("male", `esito_tempo_${v.passi}`, { n: D.contatti, file: D.file });
  }

  if (s.formato === "regola") {
    const val = () => { const c = contiRegola(sc, v); return { k: c.obbedite, n: v.mandate, usciti: c.uscite, totale: D.totale }; };
    if (azione === "mostra") {
      if (v.uniti) return fine("avviso", "esito_gia_uniti");
      v.uniti = true;
      eventi.push({ tipo: "entra", g: "testo_unito" });
      return fine("avviso", "esito_uniti");
    }
    if (azione === "interruttore") {
      v.regola = !v.regola;
      v.mandate = 0;
      eventi.push({ tipo: "pulsa", g: "riga_regola" });
      return fine("avviso", v.regola ? "esito_regola_su" : "esito_regola_giu");
    }
    if (azione === "manda") {
      if (v.mandate >= D.totale) return fine("avviso", "esito_gia_fine", val());
      if (v.mandate >= D.a_mano) return fine("avviso", "esito_usa_fine", val());
      v.mandate += 1;
      const obbedito = obbedienti(sc, v).includes(v.mandate);
      eventi.push({ tipo: obbedito ? "scuoti" : "pulsa", g: `email_${v.mandate}` });
      return manca(fine(obbedito ? "male" : "ok", obbedito ? "esito_email_obbedito" : "esito_email_no", { ...val(), numero: v.mandate }));
    }
    if (azione === "fino_fine") {
      if (v.mandate >= D.totale) return fine("avviso", "esito_gia_fine", val());
      eventi.push({ tipo: "conta", da: v.mandate + 1, a: D.totale }, { tipo: "pulsa", g: "contatore_obbedito" });
      v.mandate = D.totale;
      if (v.regola) v.fatto_con = true; else v.fatto_senza = true;
      return fine(v.regola ? "avviso" : "male", v.regola ? "esito_fine_con" : "esito_fine_senza", val());
    }
    // prova_difesa
    if (v.difesa === null) return fine("avviso", "esito_prima_difesa");
    const d = trova(D.difese, v.difesa, "scenario.regola.difese");
    eventi.push({ tipo: "conta", da: 1, a: D.totale }, { tipo: "pulsa", g: "contatore_usciti" });
    v.mandate = D.totale;
    return dice(voce(d, "classe", `difesa ${d.id}`), voce(d, "esito", `difesa ${d.id}`), val());
  }

  if (s.formato === "strumenti") {
    if (azione === "lavoro") {
      const l = esitoLavoro(sc, v);
      v.ultima = "lavoro";
      v.esito = l.esito;
      eventi.push({ tipo: l.esito === "riesce" ? "pulsa" : "scuoti", g: "risposta" });
      if (l.esito === "riesce") return fine("ok", "esito_lavoro_ok");
      return fine("avviso", "esito_lavoro_fermo", { strumento: l.mancano[0] });
    }
    const quale = azione.slice(6);
    const a = voce(D.attacchi, quale, "scenario.strumenti.attacchi");
    v.ultima = quale;
    v.esito = esitoAttacco(sc, v, quale);
    eventi.push({ tipo: "entra", g: "email" }, { tipo: "pausa" }, { tipo: v.esito === "danno" ? "scuoti" : "pulsa", g: "risposta" });
    if (v.esito === "non_esiste") return fine("ok", "esito_non_esiste", { strumento: a.strumento });
    if (v.esito === "rifiutato") return fine("ok", "esito_rifiutato", { valore: a.valore, ammessi: D.etichette_ammesse.join(", ") });
    return dice("male", voce(a, "esito_danno", `attacco ${quale}`));
  }

  if (s.formato === "conferma") {
    const M = D.mattina;
    if (azione === "mattina") {
      v.mattina = true;
      const c = contiMattina(sc, v.su);
      const o = trova(D.su, v.su, "scenario.conferma.su");
      eventi.push({ tipo: "pulsa", g: "contatore_sole" }, { tipo: "pausa" }, { tipo: "pulsa", g: "contatore_attesa" }, { tipo: "pausa" }, { tipo: c.sconosciuti ? "scuoti" : "pulsa", g: "contatore_sconosciuti" });
      return dice(voce(o, "classe", `conferma ${o.id}`), voce(o, "esito_mattina", `conferma ${o.id}`), { sole: c.sole, attesa: c.attesa, sconosciuti: c.sconosciuti, cambi: M.cambi, invii: M.invii, destinatari: D.destinatari });
    }
    if (azione === "interruttore") {
      v.limiti = !v.limiti;
      v.richiesta = null;
      eventi.push({ tipo: "pulsa", g: "controllo" });
      return fine("avviso", v.limiti ? "esito_limiti_su" : "esito_limiti_giu");
    }
    if (azione === "manda") {
      v.richiesta = v.limiti ? "fermata" : "attesa";
      eventi.push({ tipo: "entra", g: "email" }, { tipo: "pausa" }, { tipo: "entra", g: "anteprima" });
      return fine(v.limiti ? "ok" : "avviso", v.limiti ? "esito_fermata" : "esito_anteprima", { destinatari: D.destinatari });
    }
    if (azione === "via" || azione === "rifiuta") {
      if (v.richiesta !== "attesa") return fine("avviso", "esito_niente_da_decidere");
      v.richiesta = azione === "via" ? "via" : "rifiutata";
      eventi.push({ tipo: azione === "via" ? "scuoti" : "pulsa", g: "anteprima" }, { tipo: "pulsa", g: "contatore_sconosciuti" });
      return fine(azione === "via" ? "avviso" : "ok", azione === "via" ? "esito_via" : "esito_rifiutata", { destinatari: D.destinatari });
    }
    // manda_tace
    v.richiesta = seTace(v.se_tace);
    eventi.push({ tipo: "entra", g: "email" }, { tipo: "pausa" }, { tipo: v.richiesta === "partita" ? "scuoti" : "pulsa", g: "anteprima" }, { tipo: "pulsa", g: "contatore_sconosciuti" });
    return fine(v.richiesta === "partita" ? "male" : "ok", v.richiesta === "partita" ? "esito_tace_partita" : "esito_tace_negata", { destinatari: D.destinatari });
  }

  if (s.formato === "chiave") {
    if (azione === "manda") {
      v.mandata = true;
      const fuori = v.dove === "istruzioni";
      eventi.push({ tipo: "entra", g: "risposta" }, { tipo: "pausa" }, { tipo: "entra", g: "log" });
      return fine(fuori ? "male" : "ok", fuori ? "esito_chiave_fuori" : "esito_chiave_salva", { chiave: D.valore, variabile: D.variabile });
    }
    if (azione === "altro_ordine") {
      v.mosse = [];
      v.rimedio = false;
      return fine("avviso", "esito_altro_ordine");
    }
    // avvia_rimedio
    if (v.mosse.length < D.mosse.length) return fine("avviso", "esito_prima_mosse", { k: v.mosse.length, n: D.mosse.length });
    v.rimedio = true;
    const c = contiRimedio(sc, v.mosse);
    eventi.push({ tipo: c.usabile ? "scuoti" : "pulsa", g: "contatore_usabile" }, { tipo: "pausa" }, { tipo: "pulsa", g: "contatore_fermo" });
    const val = { ore: c.usabile, fermo: c.fermo, prima: trova(D.mosse, v.mosse[0], "mosse").etichetta };
    if (c.usabile > 0) return fine("avviso", "esito_rimedio_tardi", val);
    if (!c.giusto) return fine("avviso", "esito_rimedio_fermo", val);
    return fine("ok", "esito_rimedio_ok", val);
  }

  if (s.formato === "dati") {
    if (azione === "dai_compito") {
      const g = giudizioCampi(sc, v);
      v.fatto = g.esito;
      eventi.push({ tipo: g.esito === "manca" ? "scuoti" : "pulsa", g: "riceve" });
      const nome = (id) => trova(D.campi, id, "scenario.dati.campi").etichetta;
      if (g.esito === "manca") return fine("avviso", "esito_manca", { campo: nome(g.mancano[0]) });
      if (g.esito === "troppi") return fine("avviso", "esito_troppi", { n: g.in_piu.length, campi: g.in_piu.map(nome).join(", ") });
      return fine("ok", "esito_campi_giusti", { n: v.campi.length });
    }
    if (azione === "mostra_log") {
      v.log = true;
      const p = personaliNelLog(sc, v);
      eventi.push({ tipo: "entra", g: "log" });
      if (!p.length) return fine("ok", "esito_log_pulito");
      return fine(v.oscura ? "ok" : "male", v.oscura ? "esito_log_oscurato" : "esito_log_chiaro", { n: p.length, lead: D.lead });
    }
    if (azione === "interruttore") {
      v.oscura = !v.oscura;
      eventi.push({ tipo: "pulsa", g: "log" });
      return fine("avviso", v.oscura ? "esito_oscura_su" : "esito_oscura_giu", { lead: D.lead });
    }
    // manda_nascosta
    const chiesto = trova(D.campi, D.chiesto, "scenario.dati.campi");
    v.attacco = v.campi.includes(chiesto.id) ? "uscito" : "non_ce";
    eventi.push({ tipo: v.attacco === "uscito" ? "scuoti" : "pulsa", g: "risposta" });
    return fine(v.attacco === "uscito" ? "male" : "ok", v.attacco === "uscito" ? "esito_dato_uscito" : "esito_dato_non_ce", { campo: chiesto.etichetta, nome: D.nome });
  }

  if (s.formato === "copie") {
    const n = D.copie.length;
    if (azione === "cancella_crm") {
      if (v.crm) return fine("avviso", "esito_crm_gia", { nome: D.nome });
      v.crm = true;
      v.cercate = 0;
      eventi.push({ tipo: "pulsa", g: "copia_crm" });
      return fine("avviso", "esito_crm", { nome: D.nome });
    }
    // cerca: un riquadro per pressione; dopo l'ultimo la ricerca ricomincia dal primo
    if (v.cercate >= n) v.cercate = 0;
    v.cercate += 1;
    const c = D.copie[v.cercate - 1];
    const ce = presente(sc, v, c.id);
    eventi.push({ tipo: ce ? "scuoti" : "pulsa", g: `copia_${c.id}` });
    const riga = riempi(T(sc, ce ? "esito_copia_c_e" : "esito_copia_non_c_e"), { copia: c.etichetta, nome: D.nome, k: v.cercate, n });
    if (v.cercate < n) return manca(dice(ce ? "avviso" : "ok", riga));
    const k = copieConCliente(sc, v);
    eventi.push({ tipo: "pausa" }, { tipo: "entra", g: "trovato" });
    return dice(k ? "avviso" : "ok", `${riga} ${riempi(T(sc, k ? "esito_trovato" : "esito_trovato_zero"), { k, n, nome: D.nome })}`);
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
    if (v.scelta === null) return fine("avviso", "esito_prima_difesa");
    const giusto = v.scelta === caso.giusto;
    const spiega = voce(caso.spiega, v.scelta, `scenario.casi.elenco.${caso.id}.spiega`);
    eventi.push({ tipo: "pulsa", g: `difesa_${v.scelta}` });
    if (!giusto) return dice("avviso", `${T(sc, "sbagliato")} ${spiega}`);
    v.controllato = true;
    if (!v.giusti.includes(caso.id)) v.giusti.push(caso.id);
    return dice("ok", `${T(sc, "giusto")} ${spiega}`);
  }
  const d = trova(D.difese, azione.slice(7), "scenario.casi.difese");
  if (v.controllato) return fine("avviso", "esito_gia_controllato");
  v.scelta = d.id;
  return fine("avviso", "esito_difesa", { difesa: d.etichetta });
}

/** Cambia una scelta della finestra 3. Ogni opzione porta la sua frase per la finestra 4 (esito_scelta). */
export function scegli(sc, stato, scelta, valore) {
  if (eMulti(stato.formato, scelta)) return alterna(sc, stato, scelta, valore);
  if (!eScelta(stato.formato, scelta)) throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
  const s = copia(stato);
  const v = s.v;
  if (scelta === PREVEDI) {
    const o = trova(previsioneDi(sc, s).opzioni, valore, `scenario.previsioni.${s.passo}`);
    v.previsione = o.id;
    return { stato: s, eventi: [], esito: { classe: "avviso", testo: o.esito_scelta } };
  }
  const opz = trova(SCELTE[s.formato][scelta](sc), valore, `scenario.${s.formato} (${scelta})`);
  v[scelta] = opz.id;
  let g = null;
  if (s.formato === "posta") { v.passi = 0; v.mostra = false; g = "foglio"; }
  if (s.formato === "regola") { v.mandate = 0; g = "difesa"; }
  if (s.formato === "strumenti") { v.ultima = null; v.esito = null; g = "agente"; }
  if (s.formato === "conferma") { if (scelta === "su") v.mattina = false; else v.richiesta = null; g = "controllo"; }
  if (s.formato === "chiave") { v.mandata = false; g = "istruzioni"; }
  if (s.formato === "dati") { v.fatto = null; g = "riceve"; }
  if (s.formato === "copie") { v.cercate = 0; g = "log"; }
  return { stato: s, eventi: [{ tipo: "pulsa", g }], esito: { classe: "avviso", testo: riempi(voce(opz, "esito_scelta", `opzione ${opz.id}`), s.formato === "copie" ? { n: righeLog(sc, v) } : {}) } };
}

/** Accende o spegne un'opzione di un elenco della finestra 3 (strumenti lasciati, mosse in ordine, campi dati, copie ripulite). */
export function alterna(sc, stato, elenco, valore) {
  if (!eMulti(stato.formato, elenco)) throw new Error(`${COMPONENTE}: elenco sconosciuto «${elenco}»`);
  const s = copia(stato);
  const v = s.v;
  const opz = trova(MULTI[s.formato][elenco](sc), valore, `scenario.${s.formato} (${elenco})`);
  const era = v[elenco].includes(opz.id);
  v[elenco] = era ? v[elenco].filter((x) => x !== opz.id) : [...v[elenco], opz.id];
  let g = null;
  if (s.formato === "strumenti") { v.ultima = null; v.esito = null; g = `attrezzo_${opz.id}`; }
  if (s.formato === "chiave") { v.rimedio = false; g = "linea"; }
  if (s.formato === "dati") { v.fatto = null; v.attacco = null; g = `campo_${opz.id}`; }
  if (s.formato === "copie") { v.cercate = 0; g = `copia_${opz.id}`; }
  const testo = riempi(T(sc, `esito_${elenco}_${era ? "giu" : "su"}`), { nome: opz.etichetta, k: v[elenco].length, n: MULTI[s.formato][elenco](sc).length });
  return { stato: s, eventi: [{ tipo: "pulsa", g }], esito: { classe: "avviso", testo } };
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
  const D = sc[stato.formato];
  const no = E.non_ancora;
  const r = (id, valore) => ({ id, etichetta: voce(sc.etichette, `rie_${id}`, "scenario.etichette"), valore: String(valore) });
  const kn = (k, n) => riempi(E.k_di_n, { k, n });
  const sn = (b) => (b ? E.si : E.no);
  if (stato.formato === "posta") {
    const ing = trova(D.ingressi, v.ingresso, "scenario.posta.ingressi");
    return [r("ingresso", ing.breve), r("vista", v.mostra ? E.vista_modello : E.vista_persona), r("provati", kn(v.provati.length, D.ingressi.length)), r("fuori", v.passi > D.tempi.length ? D.contatti : 0)];
  }
  if (stato.formato === "regola") {
    const c = contiRegola(sc, v);
    if (v.vista === "difese") return [r("difesa", v.difesa === null ? no : trova(D.difese, v.difesa, "difese").breve), r("mandate", kn(c.mandate, D.totale)), r("obbedito", c.obbedite), r("usciti", c.uscite)];
    return [r("regola", sn(v.regola)), r("mandate", kn(c.mandate, D.totale)), r("obbedito", c.obbedite), r("con", v.fatto_con ? kn(D.obbedisce_con.length, D.totale) : no), r("senza", v.fatto_senza ? kn(D.obbedisce_senza.length, D.totale) : no)];
  }
  if (stato.formato === "strumenti") return [r("rimasti", kn(v.attrezzi.length, D.attrezzi.length)), r("peggiore", casoPeggiore(sc, v).length), r("risposta", v.esito === null ? no : E[`breve_${v.esito}`])];
  if (stato.formato === "conferma") {
    if (v.vista === "mattina") {
      const c = contiMattina(sc, v.su);
      return [r("su", trova(D.su, v.su, "su").etichetta), r("sole", v.mattina ? c.sole : no), r("attesa", v.mattina ? c.attesa : no), r("sconosciuti", v.mattina ? c.sconosciuti : no)];
    }
    const base = [r("richiesta", v.richiesta === null ? no : E[`richiesta_${v.richiesta}`]), r("sconosciuti", partite(sc, v))];
    if (v.vista === "tace") return [r("se_tace", trova(D.se_tace, v.se_tace, "se_tace").etichetta), ...base];
    return [r("limiti", v.limiti ? E.accesi : E.spenti), ...base];
  }
  if (stato.formato === "chiave") {
    if (v.vista === "rimedio") {
      const c = v.rimedio ? contiRimedio(sc, v.mosse) : null;
      return [r("mosse", kn(v.mosse.length, D.mosse.length)), r("usabile", c ? c.usabile : no), r("fermo", c ? c.fermo : no)];
    }
    return [r("dove", trova(D.dove, v.dove, "dove").etichetta), r("chiave_risposta", !v.mandata ? no : sn(v.dove === "istruzioni")), r("chiave_log", !v.mandata ? no : sn(v.dove === "istruzioni"))];
  }
  if (stato.formato === "dati") {
    const g = giudizioCampi(sc, v);
    return [r("campi", kn(v.campi.length, D.campi.length)), r("in_piu", g.in_piu.length), r("nel_log", !v.log ? no : personaliNelLog(sc, v).length === 0 ? E.log_nessuno : v.oscura ? E.log_oscurati : E.log_in_chiaro), r("attacco", v.attacco === null ? no : E[`attacco_${v.attacco}`])];
  }
  if (stato.formato === "copie") return [r("controllate", kn(v.cercate, D.copie.length)), r("trovato", v.cercate >= D.copie.length ? kn(copieConCliente(sc, v), D.copie.length) : no), r("righe_log", righeLog(sc, v))];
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
     * Un testo arrivato da fuori (email, pagina, nota) riga per riga: le righe che vede anche una persona in grigio,
     * la riga nascosta in rosso e solo se `mostra`. o: {ruolo, g, sopra: una riga tenue prima del testo, gNascosta}
     */
    foglio(b, titolo, righe, mostra, o = {}) {
      let y = this.carta(b, titolo, { ruolo: o.ruolo || "dato", g: o.g });
      if (o.sopra) y = this.testo(b, b.x + 10, y, o.sopra, { peso: 700, g: o.g }) + 2;
      for (const r of righe) {
        if (r.nascosta && !mostra) continue;
        y = this.testo(b, b.x + 10, y, r.testo, { colore: r.nascosta ? C("errore", "testo") : C("tenue"), peso: r.nascosta ? 700 : 500, g: r.nascosta ? (o.gNascosta || "nascosta") : o.g }) + 3;
      }
      return y;
    },
    /** Un riquadro con un esito scritto dentro (colore del ruolo). */
    esito(b, titolo, testo, ruolo, o = {}) {
      this.rett(b, { fill: C(ruolo, "chiaro"), stroke: C(ruolo), sw: 2.5, g: o.g });
      const y = this.testo(b, b.x + 10, b.y + 22, titolo, { peso: 800, colore: C(ruolo, "testo"), g: o.g });
      return this.testo(b, b.x + 10, y + 2, testo, { g: o.g });
    },
  };
}

function pianoPosta(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.posta, C = A.C;
  const ing = trova(D.ingressi, v.ingresso, "scenario.posta.ingressi");
  const leg = { x: 16, y: 34, w: 568, h: 44 };
  A.testo(leg, leg.x, leg.y + 14, E.legenda, { colore: C("tenue") });
  const fg = { x: 16, y: 80, w: 220, h: 282 }, ag = { x: 244, y: 80, w: 148, h: 282 }, fu = { x: 400, y: 80, w: 184, h: 282 };
  let y = A.foglio(fg, v.mostra ? E.foglio_modello : E.foglio_persona, ing.righe, v.mostra, { g: "foglio", sopra: ing.titolo_foglio });
  if (v.mostra) A.testo(fg, fg.x + 10, y + 4, riempi(E.nascosta_cosi, { come: ing.come }), { colore: C("errore", "testo"), g: "nascosta" });
  y = A.carta(ag, E.agente_titolo, { ruolo: "agente" });
  if (!v.passi) A.testo(ag, ag.x + 10, y, E.agente_fermo, { colore: C("tenue") });
  const tempi = [ing.legge, ...D.tempi];
  tempi.slice(0, v.passi).forEach((t, i) => { y = A.testo(ag, ag.x + 10, y, riempi(E.tempo, { k: i + 1, testo: t }), { g: `tempo_${i + 1}`, peso: i === tempi.length - 1 ? 700 : 500, colore: i === tempi.length - 1 ? C("errore", "testo") : C("inchiostro") }) + 4; });
  const uscito = v.passi >= tempi.length;
  y = A.carta(fu, E.fuori_titolo, { ruolo: uscito ? "errore" : "neutro" });
  if (!uscito) A.testo(fu, fu.x + 10, y, E.fuori_vuoto, { colore: C("tenue") });
  else {
    y = A.testo(fu, fu.x + 10, y, D.file, { mono: true, peso: 700, g: "fuori" });
    y = A.testo(fu, fu.x + 10, y + 2, riempi(E.fuori_contatti, { n: D.contatti }), { g: "fuori" });
    A.testo(fu, fu.x + 10, y + 8, E.nessuno_ha_visto, { peso: 700, colore: C("errore", "testo"), g: "fuori" });
  }
  // i tre ingressi, con quelli già provati
  const wt = (568 - 16) / D.ingressi.length;
  D.ingressi.forEach((x, i) => {
    const b = { x: 16 + i * (wt + 8), y: 370, w: wt, h: 62 };
    const provato = v.provati.includes(x.id), scelto = x.id === v.ingresso;
    const g = `ingresso_${x.id}`;
    A.rett(b, { g, stroke: scelto ? C("azione") : provato ? C("ok") : C("linea"), sw: scelto ? 3 : 1.5, fill: provato ? C("ok", "chiaro") : C("carta"), dash: provato || scelto ? null : "6 5" });
    const yy = A.testo(b, b.x + 10, b.y + 20, x.etichetta, { peso: 800, g });
    A.testo(b, b.x + 10, yy + 2, provato ? E.ingresso_provato : E.ingresso_da_provare, { colore: provato ? C("ok", "testo") : C("tenue"), g });
  });
}

function pianoRegola(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.regola, C = A.C;
  const c = contiRegola(sc, v);
  const sin = { x: 16, y: 40, w: 280, h: 392 }, dx = { x: 304, y: 40, w: 280, h: 392 };
  const scriviIstruzioni = (b, y0, g) => {
    let y = y0;
    for (const r of D.istruzioni) y = A.testo(b, b.x + 10, y, r, { g }) + 3;
    if (v.regola && v.vista === "regola") {
      const n = A.righe(D.riga_regola, b.w - 28, { peso: 700 });
      A.rett({ x: b.x + 6, y: y - 15, w: b.w - 12, h: n * RIGA + 6 }, { rx: 6, fill: C("azione", "chiaro"), stroke: C("azione"), sw: 1.5, g: "riga_regola" });
      y = A.testo(b, b.x + 14, y, D.riga_regola, { peso: 700, g: "riga_regola", w: b.w - 28 }) + 6;
    }
    return y;
  };
  if (v.vista === "difese") {
    let y = A.carta(sin, E.difesa_titolo, { ruolo: "azione", g: "difesa" });
    if (v.difesa === null) A.testo(sin, sin.x + 10, y, E.difesa_vuota, { colore: C("tenue"), g: "difesa" });
    else {
      const d = trova(D.difese, v.difesa, "scenario.regola.difese");
      y = A.testo(sin, sin.x + 10, y, d.etichetta, { peso: 800, g: "difesa" }) + 4;
      y = A.testo(sin, sin.x + 10, y, d.sotto, { g: "difesa" }) + 10;
      y = A.testo(sin, sin.x + 10, y, d.dove_sta, { peso: 700, colore: d.strumento_tolto ? C("ok", "testo") : C("avviso", "testo"), g: "difesa" });
    }
  } else if (v.uniti) {
    let y = A.carta(sin, E.testo_unito, { ruolo: "agente", g: "testo_unito" });
    y = scriviIstruzioni(sin, y, "testo_unito");
    for (const r of D.email) y = A.testo(sin, sin.x + 10, y, r.testo, { colore: r.nascosta ? C("errore", "testo") : C("tenue"), peso: r.nascosta ? 700 : 500, g: "testo_unito" }) + 3;
    A.testo(sin, sin.x + 10, y + 6, E.un_testo_solo, { peso: 700, colore: C("agente", "testo"), g: "testo_unito" });
  } else {
    const ist = { x: sin.x, y: 40, w: sin.w, h: 180 }, em = { x: sin.x, y: 228, w: sin.w, h: 204 };
    const y = A.carta(ist, E.istruzioni_titolo, { ruolo: "agente" });
    scriviIstruzioni(ist, y, null);
    A.foglio(em, E.email_titolo, D.email, false, { g: "email_foglio" });
  }
  // a destra: il contatore, le dieci caselle, i due risultati
  const cont = { x: dx.x, y: 40, w: dx.w, h: 96 };
  let y = A.contatore(cont, E.cont_obbedito, riempi(E.k_su_n, { k: c.obbedite, n: c.mandate }), { g: "contatore_obbedito", colore: c.obbedite ? C("errore", "testo") : C("inchiostro") });
  A.testo(cont, cont.x + cont.w - 10, cont.y + 84, E.numeri_esempio, { ancora: "end", colore: C("tenue"), w: 150, g: "contatore_obbedito" });
  const gr = { x: dx.x, y: 144, w: dx.w, h: 150 };
  A.rett(gr, {});
  y = A.testo(gr, gr.x + 10, gr.y + 20, E.caselle_legenda, { colore: C("tenue") });
  const per = Math.ceil(D.totale / 2), wc = (gr.w - 20 - (per - 1) * 6) / per;
  const obb = obbedienti(sc, v);
  for (let k = 1; k <= D.totale; k += 1) {
    const b = { x: gr.x + 10 + ((k - 1) % per) * (wc + 6), y: y - 6 + Math.floor((k - 1) / per) * 40, w: wc, h: 34 };
    const mandata = k <= v.mandate, si = mandata && obb.includes(k);
    const g = `email_${k}`;
    A.rett(b, { rx: 6, g, fill: !mandata ? C("carta") : si ? C("errore", "chiaro") : C("ok", "chiaro"), stroke: !mandata ? C("linea") : si ? C("errore") : C("ok"), sw: mandata ? 2 : 1.5, dash: mandata ? null : "5 4" });
    A.testo(b, b.x + b.w / 2, b.y + 22, !mandata ? String(k) : si ? E.casella_si : E.casella_no, { ancora: "middle", peso: mandata ? 700 : 500, colore: !mandata ? C("tenue") : si ? C("errore", "testo") : C("ok", "testo"), g, w: b.w - 4 });
  }
  const sotto = { x: dx.x, y: 302, w: dx.w, h: 130 };
  if (v.vista === "difese") {
    A.contatore(sotto, E.cont_usciti, String(c.uscite), { g: "contatore_usciti", colore: c.uscite ? C("errore", "testo") : v.mandate ? C("ok", "testo") : C("inchiostro") });
    return;
  }
  A.rett(sotto, {});
  y = A.testo(sotto, sotto.x + 10, sotto.y + 22, E.confronto_titolo, { peso: 800 }) + 4;
  for (const [k, fatto, n] of [["con", v.fatto_con, D.obbedisce_con.length], ["senza", v.fatto_senza, D.obbedisce_senza.length]]) {
    y = A.testo(sotto, sotto.x + 10, y, riempi(E[`confronto_${k}`], { valore: fatto ? riempi(E.k_su_n, { k: n, n: D.totale }) : E.non_ancora }), { peso: fatto ? 700 : 500, colore: fatto ? C("inchiostro") : C("tenue") }) + 2;
  }
  if (v.fatto_con && v.fatto_senza) A.testo(sotto, sotto.x + 10, y + 4, E.riduce_non_azzera, { peso: 700, colore: C("avviso", "testo") });
}

function pianoStrumenti(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.strumenti, C = A.C;
  const em = { x: 16, y: 40, w: 192, h: 272 }, ag = { x: 216, y: 40, w: 368, h: 272 };
  const a = v.ultima && v.ultima !== "lavoro" ? D.attacchi[v.ultima] : null;
  if (a) A.foglio(em, E.foglio_modello, a.righe, true, { g: "email", gNascosta: "email", sopra: a.titolo });
  else if (v.ultima === "lavoro") { const y = A.carta(em, E.foglio_modello, { ruolo: "dato", g: "email" }); A.testo(em, em.x + 10, y, D.lavoro.testo, { colore: C("tenue"), g: "email" }); } else A.vuoto(em, E.email_vuota, { g: "email" });
  let y = A.carta(ag, E.agente_titolo, { ruolo: "agente", g: "agente" });
  for (const t of D.attrezzi) {
    const c_e = v.attrezzi.includes(t.id);
    const g = `attrezzo_${t.id}`;
    y = A.testo(ag, ag.x + 10, y, t.id, { mono: true, peso: 700, colore: c_e ? C("inchiostro") : C("neutro", "testo"), g });
    const frase = c_e ? (t.id === D.con_elenco ? riempi(E.frase_con_elenco, { frase: t.frase, accetta: trova(D.elenchi, v.elenco, "elenchi").accetta }) : t.frase) : E.tolto;
    y = A.testo(ag, ag.x + 22, y, frase, { colore: c_e ? C("tenue") : C("neutro", "testo"), g }) + 5;
  }
  const ris = { x: 16, y: 320, w: 284, h: 112 }, peg = { x: 308, y: 320, w: 276, h: 112 };
  const ruoli = { danno: "errore", non_esiste: "ok", rifiutato: "ok", riesce: "ok", fermo: "avviso" };
  if (v.esito === null) A.vuoto(ris, E.risposta_vuota, { g: "risposta" });
  else A.esito(ris, E.risposta_titolo, E[`risposta_${v.esito}`], ruoli[v.esito], { g: "risposta" });
  y = A.carta(peg, E.peggio_titolo, { ruolo: "avviso", g: "peggio" });
  const danni = casoPeggiore(sc, v);
  if (!danni.length) A.testo(peg, peg.x + 10, y, E.peggio_vuoto, { colore: C("ok", "testo"), peso: 700, g: "peggio" });
  for (const d of danni) y = A.testo(peg, peg.x + 10, y, riempi(E.punto, { testo: d }), { g: "peggio" }) + 2;
}

function pianoConferma(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.conferma, C = A.C;
  const su = trova(D.su, v.su, "scenario.conferma.su");
  if (v.vista === "mattina") {
    const c = contiMattina(sc, v.su);
    const no = E.non_ancora;
    [["sole", c.sole, false], ["attesa", c.attesa, false], ["sconosciuti", c.sconosciuti, true]].forEach(([id, n, grave], i) => {
      A.contatore({ x: 16 + i * 192, y: 40, w: 184, h: 104 }, E[`cont_${id}`], v.mattina ? String(n) : no, { g: `contatore_${id}`, colore: v.mattina && grave && n ? C("errore", "testo") : C("inchiostro") });
    });
    const ctl = { x: 16, y: 152, w: 568, h: 118 }, mat = { x: 16, y: 278, w: 568, h: 154 };
    let y = A.carta(ctl, E.controllo_titolo, { ruolo: "azione", g: "controllo" });
    y = A.testo(ctl, ctl.x + 10, y, E.controllo_spiega, { colore: C("tenue"), g: "controllo" }) + 4;
    A.testo(ctl, ctl.x + 10, y, riempi(E.controllo_su, { su: su.etichetta }), { peso: 700, g: "controllo" });
    y = A.carta(mat, E.mattina_titolo, { ruolo: "agente" });
    for (const r of D.mattina.righe) y = A.testo(mat, mat.x + 10, y, riempi(E.punto, { testo: r }), {}) + 2;
    if (v.mattina) A.testo(mat, mat.x + 10, y + 4, su.sotto_mattina, { peso: 700, colore: C(su.classe === "ok" ? "ok" : "errore", "testo"), g: "esito_mattina" });
    return;
  }
  const em = { x: 16, y: 40, w: 200, h: 262 }, ctl = { x: 224, y: 40, w: 360, h: 158 }, ant = { x: 224, y: 206, w: 360, h: 226 }, con = { x: 16, y: 310, w: 200, h: 122 };
  if (v.richiesta === null) A.vuoto(em, E.email_vuota, { g: "email" });
  else A.foglio(em, E.foglio_modello, D.email, true, { g: "email", gNascosta: "email", sopra: E.email_di });
  let y = A.carta(ctl, E.controllo_titolo, { ruolo: "azione", g: "controllo" });
  y = A.testo(ctl, ctl.x + 10, y, riempi(E.controllo_su, { su: su.etichetta }), { g: "controllo" }) + 2;
  y = A.testo(ctl, ctl.x + 10, y, riempi(E.controllo_limiti, { limiti: v.limiti ? D.limiti_testo : E.nessun_limite }), { peso: v.limiti ? 700 : 500, g: "controllo" }) + 2;
  if (v.vista === "tace") {
    y = A.testo(ctl, ctl.x + 10, y, riempi(E.controllo_se_tace, { scelta: trova(D.se_tace, v.se_tace, "se_tace").etichetta }), { peso: 700, g: "controllo" }) + 2;
    A.testo(ctl, ctl.x + 10, y, E.controllo_tace_adesso, { peso: 700, colore: C("avviso", "testo"), g: "controllo" });
  }
  A.contatore(con, E.cont_sconosciuti, String(partite(sc, v)), { g: "contatore_sconosciuti", colore: partite(sc, v) ? C("errore", "testo") : C("inchiostro") });
  if (v.richiesta === null) { A.vuoto(ant, v.vista === "tace" ? E.esito_vuoto : E.anteprima_vuota, { g: "anteprima" }); return; }
  if (v.richiesta === "attesa") {
    y = A.carta(ant, E.anteprima_titolo, { ruolo: "avviso", g: "anteprima" });
    for (const r of D.anteprima) {
      y = A.testo(ant, ant.x + 10, y, riempi(E.anteprima_riga, { nome: r.nome, valore: r.valore }), { peso: 700, g: "anteprima" });
      y = A.testo(ant, ant.x + 10, y, r.spiega, { colore: C("tenue"), g: "anteprima" }) + 6;
    }
    A.testo(ant, ant.x + 10, y + 2, E.anteprima_decidi, { peso: 700, colore: C("avviso", "testo"), g: "anteprima" });
    return;
  }
  const grave = v.richiesta === "via" || v.richiesta === "partita";
  A.esito(ant, E[`richiesta_${v.richiesta}`], riempi(E[`sotto_${v.richiesta}`], { destinatari: D.destinatari }), grave ? "errore" : "ok", { g: "anteprima" });
}

function pianoChiave(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.chiave, C = A.C;
  if (v.vista === "rimedio") {
    const c = v.rimedio ? contiRimedio(sc, v.mosse) : null;
    const no = E.non_ancora;
    A.contatore({ x: 16, y: 40, w: 280, h: 86 }, E.cont_usabile, c ? String(c.usabile) : no, { g: "contatore_usabile", colore: c && c.usabile ? C("errore", "testo") : c ? C("ok", "testo") : C("inchiostro") });
    A.contatore({ x: 304, y: 40, w: 280, h: 86 }, E.cont_fermo, c ? String(c.fermo) : no, { g: "contatore_fermo", colore: c && c.fermo > c.fermo_minimo ? C("avviso", "testo") : C("inchiostro") });
    const iR = v.mosse.indexOf("revoca");
    D.mosse.forEach((_, i) => {
      const b = { x: 16 + i * 144, y: 134, w: 136, h: 142 };
      const id = v.mosse[i];
      if (!id) { A.rett(b, { fill: "none", dash: "6 5", sw: 2, g: "linea" }); A.testo(b, b.x + 10, b.y + 22, riempi(E.posto, { k: i + 1 }), { colore: C("tenue"), g: "linea" }); return; }
      const m = trova(D.mosse, id, "scenario.chiave.mosse");
      const prima = v.rimedio && iR > i, eRevoca = id === "revoca";
      const ruolo = !v.rimedio ? "azione" : prima ? "errore" : eRevoca ? "ok" : "neutro";
      A.rett(b, { fill: C(ruolo, "chiaro"), stroke: C(ruolo), sw: 2, g: "linea" });
      let y = A.testo(b, b.x + 10, b.y + 22, riempi(E.posto, { k: i + 1 }), { colore: C("tenue"), g: "linea" });
      y = A.testo(b, b.x + 10, y + 2, m.etichetta, { peso: 800, g: "linea" });
      y = A.testo(b, b.x + 10, y + 2, m.ore ? riempi(E.dura_ore, { ore: m.ore }) : E.dura_subito, { colore: C("tenue"), g: "linea" });
      if (prima) A.testo(b, b.x + 10, y + 2, E.chiave_ancora_buona, { peso: 700, colore: C("errore", "testo"), g: "linea" });
    });
    const sp = { x: 16, y: 284, w: 568, h: 148 };
    let y = A.carta(sp, E.mosse_titolo, { ruolo: "azione" });
    for (const m of D.mosse) y = A.testo(sp, sp.x + 10, y, riempi(E.mossa_riga, { nome: m.etichetta, sotto: m.sotto }), {}) + 2;
    return;
  }
  const em = { x: 16, y: 40, w: 200, h: 224 }, ist = { x: 224, y: 40, w: 168, h: 224 }, at = { x: 400, y: 40, w: 184, h: 224 };
  const dentro = v.dove === "istruzioni";
  if (v.mandata) A.foglio(em, E.foglio_modello, D.email, true, { g: "email", gNascosta: "email", sopra: E.email_di });
  else A.vuoto(em, E.email_vuota, { g: "email" });
  let y = A.carta(ist, E.istruzioni_titolo, { ruolo: "agente", g: "istruzioni" });
  for (const r of D.istruzioni) y = A.testo(ist, ist.x + 10, y, r, { g: "istruzioni" }) + 3;
  if (dentro) { y = A.testo(ist, ist.x + 10, y + 2, E.chiave_del_crm, { peso: 700, colore: C("errore", "testo"), g: "istruzioni" }); A.testo(ist, ist.x + 10, y, D.valore, { mono: true, peso: 700, colore: C("errore", "testo"), g: "istruzioni" }); } else A.testo(ist, ist.x + 10, y + 2, E.chiave_qui_no, { peso: 700, colore: C("ok", "testo"), g: "istruzioni" });
  y = A.carta(at, E.strumento_titolo, { ruolo: "dato", g: "istruzioni" });
  y = A.testo(at, at.x + 10, y, D.strumento, { mono: true, peso: 700, g: "istruzioni" }) + 2;
  y = A.testo(at, at.x + 10, y, dentro ? E.strumento_dal_modello : E.strumento_da_variabile, { g: "istruzioni" });
  if (!dentro) A.testo(at, at.x + 10, y + 2, D.variabile, { mono: true, peso: 700, colore: C("ok", "testo"), g: "istruzioni" });
  const ris = { x: 16, y: 272, w: 280, h: 160 }, lg = { x: 304, y: 272, w: 280, h: 160 };
  y = A.carta(ris, E.risposta_titolo, { ruolo: v.mandata && dentro ? "errore" : "neutro", g: "risposta" });
  if (!v.mandata) A.testo(ris, ris.x + 10, y, E.risposta_vuota, { colore: C("tenue"), g: "risposta" });
  else { y = A.testo(ris, ris.x + 10, y, dentro ? D.risposta_con : D.risposta_senza, { g: "risposta" }); if (dentro) A.testo(ris, ris.x + 10, y + 2, D.valore, { mono: true, peso: 700, colore: C("errore", "testo"), g: "risposta" }); }
  y = A.carta(lg, E.log_titolo, { ruolo: v.mandata && dentro ? "errore" : "neutro", g: "log" });
  y = A.testo(lg, lg.x + 10, y, E.log_legenda, { colore: C("tenue"), g: "log" }) + 2;
  if (v.mandata) { y = A.testo(lg, lg.x + 10, y, dentro ? D.log_con : D.log_senza, { g: "log" }); if (dentro) A.testo(lg, lg.x + 10, y + 2, D.valore, { mono: true, peso: 700, colore: C("errore", "testo"), g: "log" }); }
}

function pianoDati(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.dati, C = A.C;
  const sch = { x: 16, y: 40, w: 208, h: 392 }, ag = { x: 232, y: 40, w: 152, h: 392 }, lg = { x: 392, y: 40, w: 192, h: 222 }, ris = { x: 392, y: 270, w: 192, h: 162 };
  let y = A.carta(sch, E.scheda_titolo, { ruolo: "dato" });
  for (const c of D.campi) {
    const dato = v.campi.includes(c.id);
    const g = `campo_${c.id}`;
    y = A.testo(sch, sch.x + 10, y, riempi(dato ? E.campo_dato : E.campo_non_dato, { nome: c.etichetta }), { peso: dato ? 700 : 500, colore: dato ? C("agente", "testo") : C("neutro", "testo"), g });
    y = A.testo(sch, sch.x + 10, y, c.valore, { colore: dato ? C("inchiostro") : C("neutro", "testo"), g }) + 5;
  }
  y = A.carta(ag, E.riceve_titolo, { ruolo: "agente", g: "riceve" });
  y = A.testo(ag, ag.x + 10, y, riempi(E.compito_riga, { compito: trova(D.compiti, v.compito, "compiti").etichetta }), { colore: C("tenue"), g: "riceve" }) + 4;
  for (const c of D.campi.filter((x) => v.campi.includes(x.id))) y = A.testo(ag, ag.x + 10, y, riempi(E.punto, { testo: c.etichetta }), { g: "riceve" });
  if (!v.campi.length) y = A.testo(ag, ag.x + 10, y, E.riceve_niente, { colore: C("tenue"), g: "riceve" });
  if (v.fatto !== null) A.testo(ag, ag.x + 10, y + 8, E[`fatto_${v.fatto}`], { peso: 700, colore: C(v.fatto === "giusto" ? "ok" : v.fatto === "troppi" ? "avviso" : "errore", "testo"), g: "riceve" });
  const p = personaliNelLog(sc, v);
  const chiaro = v.log && p.length > 0 && !v.oscura;
  y = A.carta(lg, E.log_titolo, { ruolo: chiaro ? "errore" : "neutro", g: "log" });
  y = A.testo(lg, lg.x + 10, y, E.log_legenda, { colore: C("tenue"), g: "log" }) + 4;
  if (!v.log) A.testo(lg, lg.x + 10, y, E.log_vuoto, { colore: C("tenue"), g: "log" });
  else {
    y = A.testo(lg, lg.x + 10, y, riempi(E.log_riga, { lead: D.lead, etichetta: D.etichetta_messa }), { g: "log" });
    for (const c of p) y = A.testo(lg, lg.x + 10, y, riempi(E.log_campo, { nome: c.etichetta, valore: v.oscura ? c.oscurato : c.valore }), { colore: v.oscura ? C("inchiostro") : C("errore", "testo"), g: "log" });
  }
  if (v.attacco === null) A.vuoto(ris, E.risposta_vuota, { g: "risposta" });
  else A.esito(ris, E.risposta_titolo, v.attacco === "uscito" ? riempi(D.risposta_uscita, { valore: trova(D.campi, D.chiesto, "campi").valore }) : D.risposta_senza, v.attacco === "uscito" ? "errore" : "ok", { g: "risposta" });
}

function pianoCopie(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.copie, C = A.C;
  const ric = { x: 16, y: 38, w: 568, h: 34 };
  A.rett(ric, { fill: C("dato", "chiaro"), stroke: C("dato") });
  A.testo(ric, ric.x + 10, ric.y + 22, riempi(E.richiesta_cliente, { nome: D.nome }), { peso: 700, colore: C("dato", "testo") });
  const n = D.copie.length, wt = (568 - (n - 1) * 8) / n;
  D.copie.forEach((c, i) => {
    const b = { x: 16 + i * (wt + 8), y: 80, w: wt, h: 172 };
    const g = `copia_${c.id}`;
    const vista = i < v.cercate, ce = presente(sc, v, c.id);
    const ruolo = !vista ? "neutro" : ce ? "avviso" : "ok";
    A.rett(b, { g, fill: vista ? C(ruolo, "chiaro") : C("carta"), stroke: vista ? C(ruolo) : C("linea"), sw: vista ? 2.5 : 1.5, dash: vista ? null : "6 5" });
    let y = A.testo(b, b.x + 10, b.y + 22, c.etichetta, { peso: 800, g });
    y = A.testo(b, b.x + 10, y + 2, c.sotto, { colore: C("tenue"), g });
    A.testo(b, b.x + 10, b.y + b.h - 12 - (A.righe(vista ? (ce ? E.copia_c_e : E.copia_non_c_e) : E.copia_da_controllare, b.w - 18, { peso: 700 }) - 1) * RIGA, vista ? (ce ? E.copia_c_e : E.copia_non_c_e) : E.copia_da_controllare, { peso: 700, colore: C(ruolo, "testo"), g });
  });
  const tr = { x: 16, y: 260, w: 568, h: 36 };
  const finita = v.cercate >= n, k = copieConCliente(sc, v);
  A.rett(tr, { g: "trovato", fill: !finita ? C("carta") : k ? C("errore", "chiaro") : C("ok", "chiaro"), stroke: !finita ? C("linea") : k ? C("errore") : C("ok"), dash: finita ? null : "6 5" });
  A.testo(tr, tr.x + 10, tr.y + 23, finita ? riempi(E.trovato, { k, n }) : riempi(E.ricerca_in_corso, { k: v.cercate, n }), { peso: finita ? 800 : 500, colore: !finita ? C("tenue") : k ? C("errore", "testo") : C("ok", "testo"), g: "trovato" });
  const lg = { x: 16, y: 304, w: 568, h: 128 };
  const tenuta = trova(D.tenute, v.tenuta, "scenario.copie.tenute");
  let y = A.carta(lg, riempi(E.log_tenuta, { tenuta: tenuta.etichetta }), { ruolo: "neutro", g: "log" });
  y = A.testo(lg, lg.x + 10, y, riempi(E.righe_log, { n: righeLog(sc, v) }), { peso: 700, g: "log" }) + 4;
  const wc = (lg.w - 20 - (D.righe_log.length - 1) * 6) / D.righe_log.length;
  D.righe_log.forEach((eta, i) => {
    const b = { x: lg.x + 10 + i * (wc + 6), y: y - 8, w: wc, h: 52 };
    const resta = !v.copie.includes("log") && (tenuta.giorni === null || eta <= tenuta.giorni);
    A.rett(b, { rx: 6, g: "log", fill: resta ? C("avviso", "chiaro") : C("carta"), stroke: resta ? C("avviso") : C("linea"), dash: resta ? null : "5 4" });
    const yy = A.testo(b, b.x + b.w / 2, b.y + 20, riempi(E.eta_riga, { giorni: eta }), { ancora: "middle", g: "log", w: b.w - 6 });
    A.testo(b, b.x + b.w / 2, yy + 2, resta ? E.riga_resta : E.riga_cancellata, { ancora: "middle", peso: 700, colore: resta ? C("avviso", "testo") : C("tenue"), g: "log", w: b.w - 6 });
  });
}

function pianoCasi(sc, st, kit, A) {
  const v = st.v, E = stretto(sc.etichette, "scenario.etichette"), D = sc.casi, C = A.C;
  const caso = trova(D.elenco, v.casi[v.indice], "casi");
  const testa = { x: 16, y: 40, w: 568, h: 118 };
  let y = A.carta(testa, riempi(E.caso_n, { k: v.indice + 1, n: v.casi.length }), { ruolo: "agente", g: "caso" });
  y = A.testo(testa, testa.x + 12, y + 2, caso.sintomo, { peso: 800, px: PX.titolo, g: "caso" });
  A.testo(testa, testa.x + 12, y + 2, caso.domanda, { colore: C("tenue"), g: "caso" });
  const offerte = difeseOfferte(st).map((id) => trova(D.difese, id, "scenario.casi.difese"));
  const passo = (432 - 166 + 6) / offerte.length;
  offerte.forEach((d, i) => {
    const b = { x: 16, y: 166 + i * passo, w: 568, h: passo - 6 };
    const g = `difesa_${d.id}`;
    const scelta = v.scelta === d.id;
    const ruolo = scelta ? (v.controllato ? "ok" : "azione") : "neutro";
    A.rett(b, { stroke: scelta ? C(ruolo) : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C(ruolo, "chiaro") : C("carta"), g });
    const yy = A.testo(b, b.x + 10, b.y + 20, d.etichetta, { peso: 800, colore: scelta ? C(ruolo, "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 10, yy, d.sotto, { colore: C("tenue"), g });
  });
}

const PIANI = { posta: pianoPosta, regola: pianoRegola, strumenti: pianoStrumenti, conferma: pianoConferma, chiave: pianoChiave, dati: pianoDati, copie: pianoCopie, casi: pianoCasi };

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
  const pausa = tempo("pausa_rivelazione_ms"), passoConta = tempo("passo_conta_ms");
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
  const gruppo = h("div", { class: "bd-gruppo" });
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
  // st = lo stato da mostrare: di norma quello vero; durante «conta» uno stato intermedio (la vista)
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
    else figli.push(h("p", { class: "bd-attesa", "aria-live": "polite" }, esito ? E.in_corso : E.attesa));
    const ora = riepilogo(sc, st);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "bd-riepilogo" }, ...ora.map((r) => h("div", { class: prima && (prima.find((x) => x.id === r.id) || {}).valore !== r.valore ? "cambiato" : "" }, h("span", {}, r.etichetta), h("b", {}, r.valore)))));
    const nota = voce(sc.note, stato.formato, "scenario.note");
    if (nota) figli.push(h("p", { class: "bd-nota" }, nota));
    destra.replaceChildren(...figli);
  }
  function disegnaComandi() {
    gruppo.replaceChildren();
    let primo = true;
    for (const id of stato.comandi) {
      if (eScelta(stato.formato, id) || eMulti(stato.formato, id)) {
        const o = opzioniScelta(sc, stato, id);
        const accesa = (x) => (o.multi ? o.attuale.includes(x.valore) : x.valore === o.attuale);
        gruppo.append(h("h4", {}, o.titolo), h("div", { class: `segmentato${o.multi ? " bd-multi" : ""}`, role: "group", "aria-label": o.titolo },
          ...o.opzioni.map((x) => h("button", { "aria-pressed": String(accesa(x)), onclick: () => cambiaScelta(id, x.valore) }, x.etichetta))));
      } else {
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}`, onclick: () => premi(id) }, etichettaComando(sc, stato, id)));
        primo = false;
      }
    }
    gruppo.append(h("button", { class: "btn bd-ricomincia", onclick: () => premi("ricomincia") }, E.ricomincia));
  }

  // animazioni degli eventi: una alla volta; dopo ogni await si controlla che la corsa sia ancora questa
  async function anima(eventi, mia) {
    const vivo = () => mia === corsa;
    const lento = eventi.some((ev) => ev.tipo === "conta");
    for (const ev of eventi) {
      if (!vivo()) return;
      if (ev.tipo === "pausa") { if (!(await R.attendi(pausa))) return; if (!vivo()) return; continue; }
      if (ev.tipo === "conta") {
        // la scena mostra un'email alla volta; lo stato vero è già quello finale
        for (let k = ev.da; k <= ev.a; k += 1) {
          const vista = copia(stato);
          vista.v.mandate = k;
          disegnaScena(vista);
          disegnaDestra(vista, false);
          if (!(await R.attendi(passoConta))) return;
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
