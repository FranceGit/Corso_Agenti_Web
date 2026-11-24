// Lezioni del NUCLEO di O7 «AgentOps 1: rilasciare senza regressioni» (LOTTO 2, PO7.N1…PO7.N8), con il kit delle
// animazioni (contesto.kit). Un solo banco per tutto il modulo: l'agente delle risposte del CRM del corso e la sua
// ricetta, visti da otto lati, uno per scheda. Ogni scheda sceglie nello scenario il «formato» della scena:
//   ricetta    il file della ricetta riga per riga; che cosa resta fuori; una modifica dà un numero di versione nuovo
//   nome       nome generico o nome esatto del modello: che cosa cambia dopo una notte dal fornitore
//   prove      i casi di prova: stessa lista sulla ricetta in uso e sulla ricetta nuova, con il conteggio
//   passa      il criterio di passaggio scritto prima: passa o non passa, con il codice di esito
//   controllo  modifica mandata al repo → casi di prova → rilascio ai lead: il rilascio parte solo se passano
//   canarino   la ricetta nuova a pochi lead, con i criteri di arresto
//   indietro   il ritorno indietro: una riga del file e i lead tornano alla ricetta di prima
//   casi       una situazione alla volta: che cosa guardi o fai?
// La scena è un «piano» calcolato da una funzione pura (pianoScena): elenco di rettangoli, linee e testi già andati a
// capo, ciascuno con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni comando).
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_rilascio";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14, grande: 20 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta

export const FORMATI = ["ricetta", "nome", "prove", "passa", "controllo", "canarino", "indietro", "casi"];
const CHIAVI_V = {
  ricetta: ["fuori", "modifiche", "rilasciata"],
  nome: ["nome", "notti", "passato"],
  prove: ["in_uso", "nuova", "peggiorati", "ripetuto"],
  passa: ["corretta", "comodo", "vuoti", "avviato"],
  controllo: ["scollegato", "solo_ricetta", "ultima"],
  canarino: ["quota", "senza_criteri", "avviato"],
  indietro: ["tornato", "cancellata", "seguita", "mosse"],
  casi: ["casi", "indice", "scelta", "controllato", "giusti"],
};
const AZIONI_FISSE = {
  ricetta: ["aggiungi_chiave", "aggiungi_dati", "cambia_frase", "rilascia"],
  nome: ["nome", "notte", "passa_nuovo"],
  prove: ["avvia_in_uso", "avvia_nuova", "mostra_peggiorati", "ripeti"],
  passa: ["avvia", "correggi", "abbassa", "svuota"],
  controllo: ["scollega", "solo_ricetta"],
  canarino: ["quota", "avvia", "togli_criteri"],
  indietro: ["torna", "segui", "cancella", "mossa"],
  casi: ["controlla", "caso_dopo"],
};
const PREFISSI = { controllo: ["manda_"], casi: ["fai_"] };
// le scelte della finestra 3 (un gruppo di opzioni, non un bottone): formato → comando → dove stanno le opzioni
const SCELTE = {
  nome: { nome: (sc) => sc.nome.nomi },
  canarino: { quota: (sc) => sc.canarino.quote },
};
// gli interruttori: bottoni con due nomi (etichetta / etichetta_alt) legati a un sì/no dello stato
const INTERRUTTORI = {
  passa: { abbassa: "comodo", svuota: "vuoti" },
  controllo: { scollega: "scollegato", solo_ricetta: "solo_ricetta" },
  canarino: { togli_criteri: "senza_criteri" },
  indietro: { cancella: "cancellata" },
};
const OGGETTI_FUORI = ["chiave", "dati"];

const STILE = `
.lz-${COMPONENTE} .br-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .br-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .br-gruppo .btn.br-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .br-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
.lz-${COMPONENTE} .br-gruppo .segmentato { flex-wrap: wrap; }
.lz-${COMPONENTE} .br-riepilogo { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .br-riepilogo div { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .br-riepilogo div.cambiato { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .br-riepilogo b { font-variant-numeric: tabular-nums; text-align: right; }
.lz-${COMPONENTE} .br-attesa { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .br-nota { font-size: 13px; color: var(--ka-tenue); margin: 8px 0 0; }
`;

// ------------------------------------------------------------------ attrezzi (puri)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${JSON.stringify(modello)})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`${COMPONENTE}: segnaposto {${k}} senza valore in «${modello}»`);
    return String(valori[k]);
  });
}
/** RIPRESA O7: i numeri d'esempio della nota (segnaposto) si leggono dallo scenario del formato: i valori semplici e,
 * per i contatori del canarino, limite_<id> e misura_<id>. Nessuna cifra scritta a mano nella nota. */
export function valoriNota(sc, formato) {
  const D = voce(sc, formato, "scenario");
  const val = Object.fromEntries(Object.entries(D).filter(([, x]) => typeof x === "number" || typeof x === "string"));
  for (const c of Array.isArray(D.criteri) ? D.criteri : []) Object.assign(val, { [`limite_${c.id}`]: c.limite, [`misura_${c.id}`]: c.misura });
  return val;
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
const siNoVero = (x, dove) => { if (typeof x !== "boolean") throw new Error(`${COMPONENTE}: ${dove} deve essere vero o falso, non «${x}»`); return x; };

function comandoAmmesso(formato, id) {
  if (AZIONI_FISSE[formato].includes(id)) return true;
  return (PREFISSI[formato] || []).some((p) => id.startsWith(p) && id.length > p.length);
}
/** I comandi che nella finestra 3 sono una scelta fra opzioni (non un bottone). */
export function eScelta(formato, id) {
  return !!(SCELTE[formato] && SCELTE[formato][id]);
}
/** I comandi che sono un interruttore: restituisce la chiave dello stato che accendono, oppure null. */
export function interruttoreDi(formato, id) {
  return (INTERRUTTORI[formato] && INTERRUTTORI[formato][id]) || null;
}
/** Opzioni di una scelta della finestra 3: titolo, [{valore, etichetta}] e il valore attuale. */
export function opzioniScelta(sc, st, id) {
  if (!eScelta(st.formato, id)) throw new Error(`${COMPONENTE}: «${id}» non è una scelta`);
  const lista = SCELTE[st.formato][id](sc);
  return { titolo: voce(voce(sc.comandi, id, "scenario.comandi"), "etichetta", `scenario.comandi.${id}`), opzioni: lista.map((x) => ({ valore: x.id, etichetta: voce(x, "etichetta", `opzione ${x.id}`) })), attuale: st.v[id] };
}
/** L'etichetta di un bottone nello stato dato (un interruttore acceso mostra il nome per tornare indietro). */
export function etichettaComando(sc, st, id) {
  const def = voce(sc.comandi, id, "scenario.comandi");
  const k = interruttoreDi(st.formato, id);
  if (k && st.v[k]) return voce(def, "etichetta_alt", `scenario.comandi.${id}`);
  return voce(def, "etichetta", `scenario.comandi.${id}`);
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
    if (interruttoreDi(st.formato, c)) voce(sc.comandi[c], "etichetta_alt", `scenario.comandi.${c}`);
  }
  for (const k of Object.values(INTERRUTTORI[st.formato] || {})) siNoVero(v[k], k);
  if (st.formato === "ricetta") {
    if (!Array.isArray(v.fuori) || v.fuori.some((x) => !OGGETTI_FUORI.includes(x))) throw new Error(`${COMPONENTE}: fuori «${v.fuori}» (ammessi ${OGGETTI_FUORI.join(", ")})`);
    if (intero(v.modifiche, "modifiche") >= D.versioni.length) throw new Error(`${COMPONENTE}: modifiche ${v.modifiche} oltre le versioni dello scenario`);
    if (v.rilasciata !== null && intero(v.rilasciata, "rilasciata") >= D.versioni.length) throw new Error(`${COMPONENTE}: rilasciata ${v.rilasciata} oltre le versioni`);
    if (new Set(D.versioni).size !== D.versioni.length) throw new Error(`${COMPONENTE}: due versioni uguali nello scenario (ricetta diversa, numero diverso)`);
    if (D.frasi.length !== D.versioni.length) throw new Error(`${COMPONENTE}: servono tante frasi quante versioni`);
    for (const id of [D.riga_versione, D.riga_istruzioni]) trova(D.file.righe, id, "scenario.ricetta.file.righe");
  }
  if (st.formato === "nome") {
    trova(D.nomi, v.nome, "scenario.nome.nomi");
    if (![0, 1].includes(v.notti)) throw new Error(`${COMPONENTE}: notti «${v.notti}» (ammessi 0, 1)`);
    siNoVero(v.passato, "passato");
    if (D.modelli.length !== 2) throw new Error(`${COMPONENTE}: il fornitore dello scenario deve avere due modelli (quello di oggi e quello nuovo)`);
    if (D.versioni.length !== 2) throw new Error(`${COMPONENTE}: servono due versioni (prima e dopo il passaggio deciso)`);
    for (const n of D.nomi) if (!["generico", "esatto"].includes(n.tipo)) throw new Error(`${COMPONENTE}: tipo «${n.tipo}» del nome «${n.id}»`);
  }
  if (st.formato === "prove") {
    for (const k of ["in_uso", "nuova", "peggiorati", "ripetuto"]) siNoVero(v[k], k);
    if (!D.casi.length) throw new Error(`${COMPONENTE}: nessun caso di prova nello scenario`);
    for (const c of D.casi) for (const k of ["attesa", "in_uso", "nuova"]) if (!D.etichette_ammesse.includes(c[k])) throw new Error(`${COMPONENTE}: etichetta «${c[k]}» del caso «${c.id}» fuori dalle ammesse`);
    trova(D.casi, D.ripetizioni.caso, "scenario.prove.casi");
    for (const x of D.ripetizioni.esiti) siNoVero(x, "ripetizioni.esiti");
  }
  if (st.formato === "passa") {
    siNoVero(v.corretta, "corretta");
    siNoVero(v.avviato, "avviato");
    for (const k of ["serio", "comodo"]) { intero(voce(voce(D.criteri, k, "scenario.passa.criteri"), "minimo", `criteri.${k}`), "minimo"); siNoVero(D.criteri[k].mai_peggio, "mai_peggio"); voce(D.file.righe, k, "scenario.passa.file.righe"); }
    for (const k of ["difetto", "corretta"]) if (intero(voce(D.ricette, k, "scenario.passa.ricette").giusti, "giusti") > D.n_casi) throw new Error(`${COMPONENTE}: più giusti che casi nella ricetta «${k}»`);
    for (const k of ["passa", "non_passa", "errore"]) intero(voce(D.codici, k, "scenario.passa.codici"), `codici.${k}`);
  }
  if (st.formato === "controllo") {
    if (v.ultima !== null) trova(D.modifiche, v.ultima, "scenario.controllo.modifiche");
    for (const c of st.comandi.filter((x) => x.startsWith("manda_"))) trova(D.modifiche, c.slice(6), "scenario.controllo.modifiche");
    for (const m of D.modifiche) { trova(D.sorvegliati, m.tocca, "scenario.controllo.sorvegliati"); siNoVero(m.difetto, "difetto"); }
    trova(D.sorvegliati, D.sempre_sorvegliato, "scenario.controllo.sorvegliati");
  }
  if (st.formato === "canarino" || st.formato === "indietro") {
    if (intero(D.n_lead, "n_lead") === 0) throw new Error(`${COMPONENTE}: nessun lead nello scenario`);
    if (D.file.righe.length !== 3) throw new Error(`${COMPONENTE}: il file del rilascio ha tre righe (ricetta in uso, ricetta nuova, quota)`);
  }
  if (st.formato === "canarino") {
    trova(D.quote, v.quota, "scenario.canarino.quote");
    siNoVero(v.avviato, "avviato");
    for (const q of D.quote) if (intero(q.valore, "quota") > 100) throw new Error(`${COMPONENTE}: quota ${q.valore} oltre 100`);
    for (const c of D.criteri) { intero(c.limite, `limite di ${c.id}`); intero(c.misura, `misura di ${c.id}`); }
  }
  if (st.formato === "indietro") {
    for (const k of ["tornato", "seguita"]) siNoVero(v[k], k);
    if (intero(v.mosse, "mosse") > D.mosse.length) throw new Error(`${COMPONENTE}: mosse ${v.mosse} oltre l'elenco`);
    if (intero(D.quota, "quota") > 100) throw new Error(`${COMPONENTE}: quota ${D.quota} oltre 100`);
  }
  if (st.formato === "casi") {
    if (!v.casi.length) throw new Error(`${COMPONENTE}: passo «casi» senza casi`);
    for (const c of v.casi) trova(D.elenco, c, "scenario.casi.elenco");
    for (const c of st.comandi.filter((x) => x.startsWith("fai_"))) trova(D.luoghi, c.slice(4), "scenario.casi.luoghi");
  }
  return true;
}

// ------------------------------------------------------------------ regole di ogni scena (pure)

/** ricetta: il numero di versione dopo k modifiche (ricetta diversa, numero diverso). */
export function versioneRicetta(sc, k) {
  const D = sc.ricetta;
  if (!(k in D.versioni)) throw new Error(`${COMPONENTE}: nessuna versione per ${k} modifiche`);
  return D.versioni[k];
}

/** nome: che cosa c'è nel file e quale modello lavora davvero: {riga, modello, versione, file_cambiato, versione_cambiata, risposta_cambiata}. */
export function statoNome(sc, v) {
  const D = sc.nome;
  const n = trova(D.nomi, v.nome, "scenario.nome.nomi");
  const [oggi, nuovo] = D.modelli;
  const passato = n.tipo === "esatto" && v.passato;
  const scritto = n.tipo === "generico" ? D.nome_generico : passato ? nuovo.nome : oggi.nome;
  const punta = v.notti > 0 ? nuovo : oggi; // dove il fornitore fa puntare il nome generico
  const modello = n.tipo === "generico" ? punta : passato ? nuovo : oggi;
  return {
    tipo: n.tipo, scritto, modello, punta, pubblicato: v.notti > 0,
    versione: D.versioni[passato ? 1 : 0],
    file_cambiato: passato, versione_cambiata: passato, risposta_cambiata: modello.id !== oggi.id,
  };
}

/** prove: quanti casi giusti in una colonna («in_uso» o «nuova»). */
export function conteggio(sc, colonna) {
  return sc.prove.casi.filter((c) => c[colonna] === c.attesa).length;
}
/** prove: i casi che la ricetta in uso faceva giusti e la ricetta nuova sbaglia (le regressioni). */
export function peggiorati(sc) {
  return sc.prove.casi.filter((c) => c.in_uso === c.attesa && c.nuova !== c.attesa).map((c) => c.id);
}

/** passa: che cosa risponde il programma dei casi di prova: {tipo: errore|passa|non_passa, codice, giusti, minimo, righe}. */
export function esitoValuta(sc, v) {
  const D = sc.passa;
  const comando = { tipo: "comando", testo: `${D.prompt} ${D.comando}` };
  if (v.vuoti) return { tipo: "errore", codice: D.codici.errore, giusti: null, minimo: null, righe: [comando, { tipo: "errore", testo: D.righe.vuoto }] };
  const r = D.ricette[v.corretta ? "corretta" : "difetto"];
  const c = D.criteri[v.comodo ? "comodo" : "serio"];
  const abbastanza = r.giusti >= c.minimo;
  const peggio = r.giusti < D.in_uso || r.peggiorati.length > 0;
  const passa = abbastanza && !(c.mai_peggio && peggio);
  const righe = [comando, { tipo: "risposta", testo: riempi(D.righe.conteggio, { giusti: r.giusti, n: D.n_casi, in_uso: D.in_uso }) }];
  if (r.peggiorati.length) righe.push({ tipo: passa ? "risposta" : "errore", testo: riempi(D.righe.peggiorato, { motivo: r.motivo }) });
  righe.push({ tipo: passa ? "ok" : "errore", testo: passa ? D.righe.passa : D.righe.non_passa });
  return { tipo: passa ? "passa" : "non_passa", codice: passa ? D.codici.passa : D.codici.non_passa, giusti: r.giusti, minimo: c.minimo, peggio, righe };
}

/** controllo: che cosa succede all'ultima modifica mandata: {parte, verdi, rilascio: partito|saltato|lo_stesso|senza_casi, versione, difetto_ai_lead}. */
export function esitoControllo(sc, v) {
  const D = sc.controllo;
  if (v.ultima === null) return null;
  const m = trova(D.modifiche, v.ultima, "scenario.controllo.modifiche");
  const parte = !(v.solo_ricetta && m.tocca !== D.sempre_sorvegliato);
  const verdi = parte ? !m.difetto : null;
  const rilascio = !parte ? "senza_casi" : verdi ? "partito" : v.scollegato ? "lo_stesso" : "saltato";
  return { modifica: m, parte, verdi, rilascio, versione: rilascio === "saltato" ? D.in_uso : D.nuova, difetto_ai_lead: m.difetto && rilascio !== "saltato" };
}

/** canarino e indietro: quanti lead su n ricevono la ricetta nuova con una quota (su 100). */
export function leadNuova(n, quota) {
  return Math.round((n * quota) / 100);
}
/** canarino: {quota, quota_file, n_nuova, visti, misure: [{id, valore, limite, superato}], fermo}. */
export function esitoCanarino(sc, v) {
  const D = sc.canarino;
  const q = trova(D.quote, v.quota, "scenario.canarino.quote").valore;
  const misure = D.criteri.map((c) => ({ id: c.id, valore: v.avviato ? c.misura : 0, limite: c.limite, superato: v.avviato && c.misura > c.limite }));
  const fermo = v.avviato && !v.senza_criteri && misure.some((m) => m.superato);
  return { quota: q, quota_file: fermo ? 0 : q, n_nuova: fermo ? 0 : leadNuova(D.n_lead, q), visti: v.avviato ? leadNuova(D.n_lead, q) : 0, misure, fermo };
}
/** indietro: {stabile, quota_file, n_nuova, tutti_su, elena} — quale ricetta ricevono davvero i lead. */
export function statoIndietro(sc, v) {
  const D = sc.indietro;
  const stabile = v.cancellata ? D.nuova : D.in_uso;
  const quota = v.tornato ? 0 : D.quota;
  const n_nuova = leadNuova(D.n_lead, quota);
  return { stabile, quota_file: quota, n_nuova, elena: v.tornato ? stabile : D.nuova, riuscito: v.tornato && stabile === D.in_uso };
}

// ------------------------------------------------------------------ esecuzione dei comandi (pura)

/**
 * Esegue un comando. Restituisce { stato, eventi, esito }: eventi = che cosa animare ({tipo, g}); esito = {classe:
 * ok|avviso|male, testo} per la finestra 4 (null dopo «ricomincia»). Lo stato di partenza non cambia.
 */
export function esegui(sc, stato, azione, iniziale) {
  if (azione === "ricomincia") return { stato: copia(iniziale), eventi: [], esito: null };
  if (!comandoAmmesso(stato.formato, azione) || eScelta(stato.formato, azione)) throw new Error(`${COMPONENTE}: azione sconosciuta «${azione}» nel formato «${stato.formato}»`);
  const s = copia(stato);
  const v = s.v;
  const eventi = [];
  const D = sc[s.formato];
  const fine = (classe, k, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(T(sc, k), val) } });
  const dice = (classe, testo, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(testo, val) } });

  if (s.formato === "ricetta") {
    const val = () => ({ versione: versioneRicetta(sc, v.modifiche), prima: D.versioni[Math.max(0, v.modifiche - 1)], frase_prima: D.frasi[Math.max(0, v.modifiche - 1)], frase_dopo: D.frasi[v.modifiche] });
    if (azione === "aggiungi_chiave" || azione === "aggiungi_dati") {
      const k = azione.slice(9);
      if (!v.fuori.includes(k)) v.fuori.push(k);
      eventi.push({ tipo: "scuoti", g: "file" }, { tipo: "pulsa", g: `fuori_${k}` });
      return fine("avviso", `esito_fuori_${k}`);
    }
    if (azione === "cambia_frase") {
      if (v.modifiche + 1 >= D.versioni.length) return fine("avviso", "esito_frase_gia", val());
      v.modifiche += 1;
      eventi.push({ tipo: "pulsa", g: "riga_istruzioni" }, { tipo: "pausa" }, { tipo: "pulsa", g: "riga_versione" });
      return fine("ok", "esito_frase", val());
    }
    v.rilasciata = v.modifiche;
    eventi.push({ tipo: "entra", g: "risposta" }, { tipo: "pausa" }, { tipo: "pulsa", g: "cartellino" });
    return fine("ok", "esito_rilascia", val());
  }

  if (s.formato === "nome") {
    const prima = statoNome(sc, v);
    if (azione === "notte") {
      if (v.notti > 0) return fine("avviso", "esito_notte_gia");
      v.notti = 1;
      const r = statoNome(sc, v);
      eventi.push({ tipo: "entra", g: `modello_${r.punta.id}` }, { tipo: "pausa" }, { tipo: "pulsa", g: "risposta" });
      return fine(r.tipo === "generico" ? "male" : "ok", `esito_notte_${r.tipo}${v.passato ? "_passato" : ""}`, { modello: r.modello.nome, nuovo: D.modelli[1].nome, versione: r.versione });
    }
    if (prima.tipo !== "esatto") return fine("avviso", "esito_passa_generico");
    if (v.notti === 0) return fine("avviso", "esito_passa_presto");
    if (v.passato) return fine("avviso", "esito_passa_gia");
    v.passato = true;
    const r = statoNome(sc, v);
    eventi.push({ tipo: "pulsa", g: "riga_modello" }, { tipo: "pausa" }, { tipo: "pulsa", g: "riga_versione" }, { tipo: "pausa" }, { tipo: "pulsa", g: "risposta" });
    return fine("ok", "esito_passa", { modello: r.modello.nome, versione: r.versione, prima: D.versioni[0] });
  }

  if (s.formato === "prove") {
    const val = { in_uso: conteggio(sc, "in_uso"), nuova: conteggio(sc, "nuova"), versione: D.versione_nuova, versione_in_uso: D.versione_in_uso, n: D.casi.length, peggiorati: peggiorati(sc).join(", "), quanti: peggiorati(sc).length, caso: D.ripetizioni.caso, volte: D.ripetizioni.esiti.length, giuste: D.ripetizioni.esiti.filter(Boolean).length };
    if (azione === "avvia_in_uso" || azione === "avvia_nuova") {
      const k = azione.slice(6);
      v[k] = true;
      D.casi.forEach((c) => eventi.push({ tipo: "entra", g: `cella_${k}_${c.id}`, dopo: true }, { tipo: "pausa", breve: true }));
      eventi.push({ tipo: "pulsa", g: `conto_${k}` });
      return fine(k === "nuova" && val.nuova < val.in_uso ? "avviso" : "ok", `esito_${azione}`, val);
    }
    if (azione === "mostra_peggiorati") {
      if (!v.in_uso || !v.nuova) return fine("avviso", "esito_prima_avvia");
      v.peggiorati = true;
      for (const id of peggiorati(sc)) eventi.push({ tipo: "scuoti", g: `riga_${id}` });
      eventi.push({ tipo: "entra", g: "fascia_peggiorati" });
      return fine(val.quanti ? "male" : "ok", val.quanti ? "esito_peggiorati" : "esito_nessun_peggiorato", val);
    }
    v.ripetuto = true;
    eventi.push({ tipo: "entra", g: "fascia_ripetizioni" });
    return fine("avviso", "esito_ripeti", val);
  }

  if (s.formato === "passa") {
    if (azione === "avvia") {
      v.avviato = true;
      const r = esitoValuta(sc, v);
      eventi.push({ tipo: "entra", g: "terminale" }, { tipo: "pausa" }, { tipo: r.tipo === "passa" ? "pulsa" : "scuoti", g: "verdetto" });
      const k = r.tipo === "errore" ? "esito_vuoto" : r.tipo === "passa" ? (v.comodo && !v.corretta ? "esito_passa_comodo" : "esito_passa") : "esito_non_passa";
      return fine(r.tipo === "passa" ? (v.comodo && !v.corretta ? "avviso" : "ok") : "male", k, { codice: r.codice, giusti: r.giusti ?? "", minimo: r.minimo ?? "", n: D.n_casi, in_uso: D.in_uso });
    }
    if (azione === "correggi") {
      if (v.corretta) return fine("avviso", "esito_corretta_gia");
      v.corretta = true;
      v.avviato = false;
      eventi.push({ tipo: "pulsa", g: "terminale" });
      return fine("avviso", "esito_correggi");
    }
    const k = interruttoreDi("passa", azione);
    v[k] = !v[k];
    v.avviato = false;
    eventi.push({ tipo: "pulsa", g: azione === "abbassa" ? "criterio" : "terminale" });
    return fine("avviso", `esito_${azione}_${v[k] ? "si" : "no"}`, { minimo: D.criteri[v.comodo ? "comodo" : "serio"].minimo, n: D.n_casi });
  }

  if (s.formato === "controllo") {
    const k = interruttoreDi("controllo", azione);
    if (k) {
      v[k] = !v[k];
      v.ultima = null;
      eventi.push({ tipo: "pulsa", g: azione === "scollega" ? "fascia" : "sorvegliati" });
      return fine("avviso", `esito_${azione}_${v[k] ? "si" : "no"}`);
    }
    const m = trova(D.modifiche, azione.slice(6), "scenario.controllo.modifiche");
    v.ultima = m.id;
    const r = esitoControllo(sc, v);
    eventi.push({ tipo: "entra", g: "riquadro_modifica", dopo: true }, { tipo: "pausa" }, { tipo: "entra", g: "riquadro_casi", dopo: true }, { tipo: "pausa" }, { tipo: "entra", g: "riquadro_rilascio", dopo: true }, { tipo: r.difetto_ai_lead ? "scuoti" : "pulsa", g: "lead" });
    const classe = r.rilascio === "partito" || r.rilascio === "saltato" ? "ok" : "male";
    return fine(classe, `esito_${r.rilascio}`, { modifica: m.descrizione, versione: r.versione, in_uso: D.in_uso, nuova: D.nuova, giusti: m.giusti, n: D.n_casi });
  }

  if (s.formato === "canarino") {
    if (azione === "togli_criteri") {
      v.senza_criteri = !v.senza_criteri;
      v.avviato = false;
      eventi.push({ tipo: "pulsa", g: "contatori" });
      return fine("avviso", v.senza_criteri ? "esito_togli_si" : "esito_togli_no");
    }
    v.avviato = true;
    const r = esitoCanarino(sc, v);
    const sup = r.misure.filter((m) => m.superato).map((m) => trova(D.criteri, m.id, "criteri"));
    eventi.push({ tipo: "pulsa", g: "gruppo_nuova" }, { tipo: "pausa" });
    for (const m of r.misure) eventi.push({ tipo: m.superato ? "scuoti" : "pulsa", g: `contatore_${m.id}` });
    eventi.push({ tipo: "pausa" }, { tipo: "entra", g: "banda" });
    const val = { quota: r.quota, visti: r.visti, n: D.n_lead, criterio: sup.length ? sup[0].etichetta : "", misura: sup.length ? sup[0].misura : "", limite: sup.length ? sup[0].limite : "", in_uso: D.in_uso, nuova: D.nuova };
    if (!sup.length) return fine("ok", "esito_avvia_tranquillo", val);
    return fine(r.fermo ? "ok" : "male", r.fermo ? "esito_fermo" : "esito_non_fermato", val);
  }

  if (s.formato === "indietro") {
    const val = () => { const r = statoIndietro(sc, v); return { stabile: r.stabile, elena: r.elena, in_uso: D.in_uso, nuova: D.nuova, n: D.n_lead, n_nuova: r.n_nuova, quota: D.quota, nome: D.elena.nome }; };
    if (azione === "cancella") {
      v.cancellata = !v.cancellata;
      v.tornato = false;
      v.seguita = false;
      eventi.push({ tipo: "pulsa", g: "riga_stabile" });
      return fine("avviso", v.cancellata ? "esito_cancella_si" : "esito_cancella_no", val());
    }
    if (azione === "torna") {
      if (v.tornato) return fine("avviso", "esito_torna_gia", val());
      v.tornato = true;
      v.seguita = false;
      const r = statoIndietro(sc, v);
      eventi.push({ tipo: "pulsa", g: "riga_quota" }, { tipo: "pausa" }, { tipo: r.riuscito ? "pulsa" : "scuoti", g: "gruppo_in_uso" });
      return fine(r.riuscito ? "ok" : "male", r.riuscito ? "esito_torna" : "esito_torna_vuoto", val());
    }
    if (azione === "segui") {
      v.seguita = true;
      eventi.push({ tipo: "entra", g: "elena" });
      const r = statoIndietro(sc, v);
      return fine(r.elena === D.in_uso ? "ok" : "avviso", "esito_segui", val());
    }
    if (v.mosse >= D.mosse.length) return fine("avviso", "esito_mosse_finite");
    v.mosse += 1;
    const m = D.mosse[v.mosse - 1];
    eventi.push({ tipo: "entra", g: `mossa_${v.mosse - 1}` });
    return dice("ok", m.spiega);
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
    if (v.scelta === null) return fine("avviso", "esito_prima_scelta");
    const giusto = v.scelta === caso.giusto;
    const spiega = voce(caso.spiega, v.scelta, `scenario.casi.elenco.${caso.id}.spiega`);
    eventi.push({ tipo: "pausa" }, { tipo: giusto ? "pulsa" : "scuoti", g: `luogo_${v.scelta}` });
    if (!giusto) return dice("male", `${T(sc, "sbagliato")} ${spiega}`);
    v.controllato = true;
    if (!v.giusti.includes(caso.id)) v.giusti.push(caso.id);
    return dice("ok", `${T(sc, "giusto")} ${spiega}`);
  }
  const l = trova(D.luoghi, azione.slice(4), "scenario.casi.luoghi");
  if (v.controllato) return fine("avviso", "esito_gia_controllato");
  v.scelta = l.id;
  return fine("avviso", "esito_scelta", { scelta: l.etichetta });
}

/** Cambia una scelta della finestra 3 (nome del modello, quota). Ogni opzione porta la sua frase per la finestra 4. */
export function scegli(sc, stato, scelta, valore) {
  if (!eScelta(stato.formato, scelta)) throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
  const s = copia(stato);
  const v = s.v;
  const opz = trova(SCELTE[s.formato][scelta](sc), valore, `scenario.${s.formato} (${scelta})`);
  v[scelta] = opz.id;
  let g = null;
  if (s.formato === "nome") { v.notti = 0; v.passato = false; g = "riga_modello"; }
  if (s.formato === "canarino") { v.avviato = false; g = "riga_quota"; }
  return { stato: s, eventi: [{ tipo: "pulsa", g }], esito: { classe: "avviso", testo: voce(opz, "esito_scelta", `opzione ${opz.id}`) } };
}

/** Contatori della finestra 4 («Adesso»): [{id, etichetta, valore}]. */
export function riepilogo(sc, stato) {
  const v = stato.v;
  const E = sc.etichette;
  const D = sc[stato.formato];
  const no = voce(E, "non_ancora", "scenario.etichette");
  const r = (id, valore) => ({ id, etichetta: voce(E, `rie_${id}`, "scenario.etichette"), valore: String(valore) });
  const siNo = (x) => voce(E, x ? "si" : "no", "scenario.etichette");
  if (stato.formato === "ricetta") return [r("versione", versioneRicetta(sc, v.modifiche)), r("rifiutati", v.fuori.length), r("al_lavoro", v.rilasciata === null ? no : versioneRicetta(sc, v.rilasciata))];
  if (stato.formato === "nome") { const x = statoNome(sc, v); return [r("scritto", x.scritto), r("modello", x.modello.nome), r("versione", x.versione), r("file_cambiato", siNo(x.file_cambiato)), r("risposta_cambiata", siNo(x.risposta_cambiata))]; }
  if (stato.formato === "prove") {
    const su = (k) => riempi(E.k_su_n, { k: conteggio(sc, k), n: D.casi.length });
    return [r("in_uso", v.in_uso ? su("in_uso") : no), r("nuova", v.nuova ? su("nuova") : no), r("peggiorati", v.peggiorati ? peggiorati(sc).length : no)];
  }
  if (stato.formato === "passa") {
    const x = v.avviato ? esitoValuta(sc, v) : null;
    return [r("minimo", riempi(E.k_su_n, { k: D.criteri[v.comodo ? "comodo" : "serio"].minimo, n: D.n_casi })), r("casi_nel_file", v.vuoti ? 0 : D.n_casi), r("verdetto", x ? E[`verdetto_${x.tipo}`] : no), r("codice", x ? x.codice : no)];
  }
  if (stato.formato === "controllo") {
    const x = esitoControllo(sc, v);
    return [r("collegato", siNo(!v.scollegato)), r("casi", !x ? no : x.verdi === null ? E.non_avviati : E[x.verdi ? "verdi" : "rossi"]), r("rilascio", !x ? no : E[`rilascio_${x.rilascio}`]), r("ai_lead", x ? x.versione : D.in_uso)];
  }
  if (stato.formato === "canarino") {
    const x = esitoCanarino(sc, v);
    return [r("quota", x.quota_file), r("visti", v.avviato ? riempi(E.k_su_n, { k: x.visti, n: D.n_lead }) : no), r("criteri", siNo(!v.senza_criteri)), r("fermo", v.avviato ? siNo(x.fermo) : no)];
  }
  if (stato.formato === "indietro") {
    const x = statoIndietro(sc, v);
    return [r("quota", x.quota_file), r("stabile", x.stabile), r("sulla_nuova", riempi(E.k_su_n, { k: x.stabile === D.nuova ? D.n_lead : x.n_nuova, n: D.n_lead })), r("mosse", riempi(E.k_di_n, { k: v.mosse, n: D.mosse.length }))];
  }
  return [r("caso", riempi(E.k_di_n, { k: v.indice + 1, n: v.casi.length })), r("giusti", v.giusti.length)];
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
    /** Scrive `testo` da (x, y) entro w unità; restituisce la y della riga successiva. dentro = riquadro di contenimento. */
    testo(dentro, x, y, testo, o = {}) {
      const px = o.px || PX.testo;
      const grassetto = (o.peso || 500) >= 700;
      const w = o.w ?? (o.ancora === "middle" ? dentro.w - 16 : o.ancora === "end" ? x - dentro.x - 8 : dentro.x + dentro.w - x - 8);
      const righe = o.mono ? aCapoMono(testo, w, px) : kit.aCapoPx(String(testo), px, w, { grassetto });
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
      this.testo(b, b.x + b.w / 2, b.y + b.h / 2 + 5, testo, { ancora: "middle", colore: C("tenue"), g: o.g });
    },
    /** Riquadro scuro del terminale con le righe date; tipi: comando, risposta, errore, ok. */
    terminale(b, titolo, righe, vuoto, o = {}) {
      this.rett(b, { fill: C("inchiostro"), stroke: C("inchiostro"), g: o.g });
      this.testo(b, b.x + 12, b.y + 20, titolo, { peso: 700, colore: C("linea"), g: o.g });
      const max = Math.floor((b.h - 34) / RIGA);
      const tutte = righe.flatMap((r) => aCapoMono(r.testo, b.w - 24).map((t) => ({ tipo: r.tipo, testo: t })));
      if (tutte.length > max) throw new Error(`${COMPONENTE}: ${tutte.length} righe in un terminale da ${max} («${titolo}»)`);
      if (!tutte.length && vuoto) this.testo(b, b.x + 12, b.y + 44, vuoto, { mono: true, colore: C("carta"), g: o.g });
      tutte.forEach((r, i) => {
        const colore = r.tipo === "comando" ? C("carta") : r.tipo === "errore" ? C("errore", "chiaro") : r.tipo === "ok" ? C("ok", "chiaro") : C("linea");
        this.testo(b, b.x + 12, b.y + 44 + i * RIGA, r.testo, { mono: true, colore, peso: r.tipo === "comando" ? 700 : 500, g: o.g });
      });
    },
    /**
     * Un file mostrato riga per riga: sopra la riga com'è scritta (monospazio), sotto la spiegazione in parole
     * semplici. `accese` = id delle righe evidenziate. Ogni riga è un gruppo `riga_<id>`. Restituisce la y dopo l'ultima.
     */
    file(b, titolo, righe, o = {}) {
      let y = this.carta(b, titolo, { ruolo: "dato", g: o.g });
      const accese = o.accese || [];
      for (const r of righe) {
        const g = `riga_${r.id}`;
        const accesa = accese.includes(r.id);
        const ruolo = o.ruolo_accese || "azione";
        if (accesa) this.rett({ x: b.x + 6, y: y - 14, w: b.w - 12, h: 2 * RIGA + 2 }, { rx: 4, fill: C(ruolo, "chiaro"), stroke: C(ruolo), sw: 1, g });
        this.testo(b, b.x + 12, y, r.testo, { mono: true, peso: accesa ? 700 : 500, g });
        this.testo(b, b.x + 12, y + RIGA, r.spiega, { colore: C("agente", "testo"), g });
        y += 2 * RIGA + 4;
      }
      return y;
    },
    /** Due gruppi di lead, uno per ricetta: titolo e un quadratino per ogni lead. gruppi = [{g, titolo, n, ruolo}]. */
    gruppiLead(b, gruppi, perRiga) {
      const w = (b.w - 8) / gruppi.length;
      gruppi.forEach((x, i) => {
        const r = { x: b.x + i * (w + 8), y: b.y, w, h: b.h };
        this.rett(r, { stroke: C(x.ruolo), sw: x.n ? 2 : 1.5, fill: x.n ? C(x.ruolo, "chiaro") : C("carta"), g: x.g });
        this.testo(r, r.x + 10, r.y + 20, x.titolo, { peso: 800, colore: C(x.ruolo, "testo"), g: x.g });
        for (let k = 0; k < x.n; k += 1) this.rett({ x: r.x + 10 + (k % perRiga) * 20, y: r.y + 30 + Math.floor(k / perRiga) * 20, w: 16, h: 16 }, { rx: 3, fill: C(x.ruolo), stroke: "none", sw: 0, g: x.g });
        if (!x.n) this.testo(r, r.x + 10, r.y + 48, x.vuoto, { colore: C("tenue"), g: x.g });
      });
    },
  };
}

function pianoRicetta(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.ricetta, C = A.C;
  const file = { x: 16, y: 40, w: 568, h: 232 };
  const versione = versioneRicetta(sc, v.modifiche);
  const righe = D.file.righe.map((r) => ({ id: r.id, testo: riempi(r.testo, { versione }), spiega: r.id === D.riga_istruzioni && v.modifiche > 0 ? riempi(E.istruzioni_cambiate, { frase: D.frasi[v.modifiche] }) : r.spiega }));
  A.file(file, D.file.titolo, righe, { g: "file", accese: v.modifiche > 0 ? [D.riga_versione, D.riga_istruzioni] : [] });
  OGGETTI_FUORI.forEach((k, i) => {
    const b = { x: 16 + i * 288, y: 278, w: 280, h: 60 };
    const g = `fuori_${k}`;
    const provato = v.fuori.includes(k);
    A.rett(b, { stroke: provato ? C("avviso") : C("linea"), sw: provato ? 2 : 1.5, fill: provato ? C("avviso", "chiaro") : C("carta"), g });
    const y = A.testo(b, b.x + 10, b.y + 20, E[`fuori_${k}`], { peso: 800, colore: provato ? C("avviso", "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 10, y, provato ? E.fuori_resta : E[`fuori_${k}_sotto`], { colore: provato ? C("avviso", "testo") : C("tenue"), g });
  });
  const ris = { x: 16, y: 344, w: 568, h: 92 };
  if (v.rilasciata === null) { A.vuoto(ris, E.nessun_rilascio, { g: "risposta" }); return; }
  A.rett(ris, { stroke: C("agente"), sw: 2, g: "risposta" });
  let y = A.testo(ris, ris.x + 12, ris.y + 20, riempi(E.lead_scrive, { nome: D.lead.nome, messaggio: D.lead.messaggio }), { g: "risposta" });
  y = A.testo(ris, ris.x + 12, y, riempi(E.agente_risponde, { etichetta: D.lead.etichetta }), { peso: 700, g: "risposta" });
  A.testo(ris, ris.x + 12, y, riempi(E.cartellino, { versione: versioneRicetta(sc, v.rilasciata) }), { peso: 800, colore: C("agente", "testo"), g: "cartellino" });
}

function pianoNome(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.nome, C = A.C;
  const x = statoNome(sc, v);
  const file = { x: 16, y: 40, w: 280, h: 150 }, forn = { x: 304, y: 40, w: 280, h: 150 };
  const accese = [];
  if (x.file_cambiato) accese.push("modello", "versione");
  A.file(file, D.file.titolo, [
    { id: "versione", testo: riempi(D.file.versione, { versione: x.versione }), spiega: E.spiega_versione },
    { id: "modello", testo: riempi(D.file.modello, { nome: x.scritto }), spiega: E[`spiega_${x.tipo}`] },
  ], { accese });
  A.carta(forn, E.fornitore, { ruolo: "neutro" });
  D.modelli.forEach((m, i) => {
    const b = { x: forn.x + 8, y: forn.y + 32 + i * 58, w: forn.w - 16, h: 54 };
    const g = `modello_${m.id}`;
    const pubblicato = i === 0 || x.pubblicato;
    const usato = x.modello.id === m.id;
    A.rett(b, { stroke: usato ? C("agente") : C("linea"), sw: usato ? 3.5 : 1.5, fill: !pubblicato ? C("fondo") : usato ? C("agente", "chiaro") : C("carta"), dash: pubblicato ? null : "5 4", g });
    A.testo(b, b.x + 10, b.y + 20, pubblicato ? m.nome : E.non_pubblicato, { mono: pubblicato, peso: 700, colore: pubblicato ? C("inchiostro") : C("tenue"), w: 150, g });
    if (x.punta.id === m.id) {
      A.rett({ x: b.x + b.w - 84, y: b.y + 6, w: 78, h: 20 }, { rx: 4, fill: C("azione"), stroke: "none", sw: 0, g });
      A.testo({ x: b.x + b.w - 84, y: b.y + 4, w: 78, h: 24 }, b.x + b.w - 45, b.y + 21, D.cartellino, { ancora: "middle", mono: true, peso: 700, colore: C("inchiostro"), w: 74, g });
    }
    A.testo(b, b.x + 10, b.y + 40, pubblicato ? m.sotto : E.non_pubblicato_sotto, { colore: C("tenue"), g });
  });
  const leg = { x: 16, y: 194, w: 568, h: 42 };
  A.rett(leg, { fill: C("fondo"), rx: 6, sw: 1 });
  A.testo(leg, leg.x + 10, leg.y + 17, E.legenda_nome, { colore: C("tenue") });
  const ris = { x: 16, y: 240, w: 568, h: 96 };
  let y = A.carta(ris, riempi(E.bozza_titolo, { nome: D.lead }), { ruolo: x.risposta_cambiata ? "avviso" : "agente", g: "risposta" });
  y = A.testo(ris, ris.x + 12, y, x.modello.bozza, { g: "risposta" });
  A.testo(ris, ris.x + 12, ris.y + ris.h - 10, riempi(E.scritta_con, { modello: x.modello.nome }), { peso: 800, colore: C("agente", "testo"), g: "risposta" });
  [["file_cambiato", x.file_cambiato], ["versione_cambiata", x.versione_cambiata], ["risposta_cambiata", x.risposta_cambiata]].forEach(([k, val], i) => {
    const b = { x: 16 + i * 192, y: 342, w: 184, h: 92 };
    const ruolo = val ? (k === "risposta_cambiata" && !x.versione_cambiata ? "errore" : "azione") : "neutro";
    A.rett(b, { stroke: C(ruolo), sw: val ? 2.5 : 1.5, fill: C(ruolo, "chiaro"), g: `spia_${k}` });
    A.testo(b, b.x + 10, b.y + 20, E[`spia_${k}`], { colore: C("tenue"), g: `spia_${k}` });
    A.testo(b, b.x + 10, b.y + 76, E[val ? "si" : "no"], { px: PX.grande, peso: 800, colore: C(ruolo, "testo"), g: `spia_${k}` });
  });
}

function pianoProve(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.prove, C = A.C;
  const col = { id: { x: 16, w: 30 }, testo: { x: 46, w: 200 }, attesa: { x: 246, w: 106 }, in_uso: { x: 352, w: 116 }, nuova: { x: 468, w: 116 } };
  const leg = { x: 16, y: 34, w: 568, h: 24 };
  A.testo(leg, leg.x + 4, leg.y + 17, E.legenda_prove, { colore: C("agente", "testo"), peso: 700 });
  const testa = { x: 16, y: 60, w: 568, h: 42 };
  A.rett(testa, { fill: C("neutro", "chiaro"), rx: 6, sw: 1 });
  for (const k of ["testo", "attesa", "in_uso", "nuova"]) {
    const c = { x: col[k].x, y: testa.y, w: col[k].w, h: testa.h };
    const titolo = k === "in_uso" || k === "nuova" ? riempi(E[`col_${k}`], { versione: D[`versione_${k}`] }) : E[`col_${k}`];
    A.testo(c, c.x + 4, c.y + 17, titolo, { peso: 800, w: c.w - 8, colore: k === "nuova" ? C("azione", "testo") : C("inchiostro") });
  }
  const peggio = v.peggiorati ? peggiorati(sc) : [];
  D.casi.forEach((c, i) => {
    const y0 = 104 + i * 26;
    const g = `riga_${c.id}`;
    const riga = { x: 16, y: y0, w: 568, h: 24 };
    const acceso = peggio.includes(c.id);
    A.rett(riga, { rx: 5, fill: acceso ? C("errore", "chiaro") : C("carta"), stroke: acceso ? C("errore") : C("linea"), sw: acceso ? 2.5 : 1, g });
    A.testo({ x: col.id.x, y: y0, w: col.id.w, h: 24 }, col.id.x + 4, y0 + 17, c.id, { mono: true, w: col.id.w - 6, colore: C("tenue"), g });
    A.testo({ x: col.testo.x, y: y0, w: col.testo.w, h: 24 }, col.testo.x + 4, y0 + 17, c.testo, { w: col.testo.w - 8, g });
    A.testo({ x: col.attesa.x, y: y0, w: col.attesa.w, h: 24 }, col.attesa.x + 4, y0 + 17, c.attesa, { w: col.attesa.w - 6, g });
    for (const k of ["in_uso", "nuova"]) {
      const cella = { x: col[k].x, y: y0 + 2, w: col[k].w - 4, h: 20 };
      const gc = `cella_${k}_${c.id}`;
      if (!v[k]) { A.testo(cella, cella.x + cella.w / 2, y0 + 17, E.non_ancora, { ancora: "middle", colore: C("tenue"), g: gc }); continue; }
      const giusto = c[k] === c.attesa;
      A.rett(cella, { rx: 4, fill: C(giusto ? "ok" : "errore", "chiaro"), stroke: C(giusto ? "ok" : "errore"), sw: 1.5, g: gc });
      A.testo(cella, cella.x + cella.w / 2, y0 + 17, riempi(E[giusto ? "cella_giusta" : "cella_sbagliata"], { etichetta: c[k] }), { ancora: "middle", w: cella.w - 4, colore: C(giusto ? "ok" : "errore", "testo"), g: gc });
    }
  });
  const yC = 104 + D.casi.length * 26 + 2;
  const conti = { x: 16, y: yC, w: 568, h: 24 };
  A.testo({ x: col.testo.x, y: yC, w: col.testo.w + col.attesa.w, h: 24 }, col.testo.x + 4, yC + 17, E.riga_conteggio, { peso: 800 });
  for (const k of ["in_uso", "nuova"]) {
    const c = { x: col[k].x, y: yC, w: col[k].w, h: 24 };
    A.testo(c, c.x + (c.w - 4) / 2, yC + 17, v[k] ? riempi(E.k_su_n, { k: conteggio(sc, k), n: D.casi.length }) : E.non_ancora, { ancora: "middle", peso: 800, w: c.w - 8, colore: v[k] ? C("inchiostro") : C("tenue"), g: `conto_${k}` });
  }
  const yF = conti.y + conti.h + 2;
  const f1 = { x: 16, y: yF, w: 568, h: 21 }, f2 = { x: 16, y: yF + 21, w: 568, h: 21 };
  const ids = peggiorati(sc);
  A.testo(f1, f1.x + 4, f1.y + 15, v.peggiorati ? (ids.length ? riempi(E.fascia_peggiorati, { casi: ids.join(", ") }) : E.fascia_nessun_peggiorato) : E.fascia_peggiorati_attesa, { peso: v.peggiorati ? 800 : 500, colore: v.peggiorati && ids.length ? C("errore", "testo") : C("tenue"), g: "fascia_peggiorati" });
  const esiti = D.ripetizioni.esiti.map((ok) => E[ok ? "rip_giusto" : "rip_sbagliato"]).join(E.rip_separatore);
  A.testo(f2, f2.x + 4, f2.y + 15, v.ripetuto ? riempi(E.fascia_ripetizioni, { caso: D.ripetizioni.caso, esiti }) : E.fascia_ripetizioni_attesa, { peso: v.ripetuto ? 700 : 500, colore: v.ripetuto ? C("avviso", "testo") : C("tenue"), g: "fascia_ripetizioni" });
}

function pianoPassa(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.passa, C = A.C;
  const crit = { x: 16, y: 40, w: 568, h: 128 }, term = { x: 16, y: 174, w: 568, h: 170 }, ver = { x: 16, y: 350, w: 568, h: 84 };
  const k = v.comodo ? "comodo" : "serio";
  A.file(crit, D.file.titolo, D.file.righe[k].map((r, i) => ({ id: `criterio_${i}`, testo: r.testo, spiega: r.spiega })), { g: "criterio", accese: v.comodo ? ["criterio_0", "criterio_1"] : [], ruolo_accese: "avviso" });
  const r = v.avviato ? esitoValuta(sc, v) : null;
  A.terminale(term, v.vuoti ? E.terminale_vuoti : E.terminale, r ? r.righe : [], `${D.prompt} ${D.comando}`, { g: "terminale" });
  if (!r) { A.vuoto(ver, E.verdetto_attesa, { g: "verdetto" }); return; }
  const ruolo = r.tipo === "passa" ? "ok" : "errore";
  A.rett(ver, { stroke: C(ruolo), sw: 3, fill: C(ruolo, "chiaro"), g: "verdetto" });
  A.testo(ver, ver.x + 14, ver.y + 30, E[`verdetto_${r.tipo}`], { px: PX.grande, peso: 800, colore: C(ruolo, "testo"), w: 250, g: "verdetto" });
  A.testo(ver, ver.x + ver.w - 14, ver.y + 30, riempi(E.codice_di_esito, { codice: r.codice }), { ancora: "end", peso: 800, w: 280, g: "verdetto" });
  A.testo(ver, ver.x + 14, ver.y + 54, E[`sotto_${r.tipo}${r.tipo === "passa" && v.comodo && !v.corretta ? "_comodo" : ""}`], { colore: C(ruolo, "testo"), g: "verdetto" });
}

function pianoControllo(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.controllo, C = A.C;
  const r = esitoControllo(sc, v);
  const B = [{ x: 16, y: 40, w: 172, h: 150 }, { x: 214, y: 40, w: 172, h: 150 }, { x: 412, y: 40, w: 172, h: 150 }];
  const stati = [
    { id: "modifica", ruolo: r ? "azione" : "neutro", testo: r ? r.modifica.descrizione : E.attesa_modifica },
    { id: "casi", ruolo: !r || r.verdi === null ? "neutro" : r.verdi ? "ok" : "errore", testo: !r ? E.attesa_casi : r.verdi === null ? E.casi_non_avviati : riempi(E[r.verdi ? "casi_verdi" : "casi_rossi"], { giusti: r.modifica.giusti, n: D.n_casi }) },
    { id: "rilascio", ruolo: !r ? "neutro" : r.rilascio === "saltato" ? "neutro" : r.difetto_ai_lead ? "errore" : "ok", testo: !r ? E.attesa_rilascio : E[`rilascio_${r.rilascio}_lungo`] },
  ];
  stati.forEach((s, i) => {
    const b = B[i];
    const g = `riquadro_${s.id}`;
    A.rett(b, { stroke: C(s.ruolo), sw: s.ruolo === "neutro" ? 1.5 : 2.5, fill: C(s.ruolo, "chiaro"), g });
    A.testo(b, b.x + 10, b.y + 20, D.riquadri[s.id], { peso: 800, colore: C("inchiostro"), g });
    A.testo(b, b.x + 10, b.y + 76, s.testo, { colore: C(s.ruolo, "testo"), peso: s.ruolo === "neutro" ? 500 : 700, g });
    if (i > 0) { // freccia verso destra: asta più due tratti di punta
      const xp = b.x - 4;
      A.linea(B[i - 1].x + B[i - 1].w + 4, 115, xp, 115, { stroke: C("inchiostro"), sw: 3 });
      A.linea(xp - 8, 108, xp, 115, { stroke: C("inchiostro"), sw: 3 });
      A.linea(xp - 8, 122, xp, 115, { stroke: C("inchiostro"), sw: 3 });
    }
  });
  const fascia = { x: 16, y: 196, w: 568, h: 30 };
  A.rett(fascia, { rx: 6, stroke: C(v.scollegato ? "errore" : "ok"), sw: 2, fill: C(v.scollegato ? "errore" : "ok", "chiaro"), g: "fascia" });
  A.testo(fascia, fascia.x + fascia.w / 2, fascia.y + 20, v.scollegato ? E.fascia_scollegato : E.fascia_collegato, { ancora: "middle", peso: 800, colore: C(v.scollegato ? "errore" : "ok", "testo"), g: "fascia" });
  const sor = { x: 16, y: 232, w: 280, h: 118 }, lead = { x: 304, y: 232, w: 280, h: 118 };
  let y = A.carta(sor, E.sorvegliati_titolo, { ruolo: v.solo_ricetta ? "avviso" : "neutro", g: "sorvegliati" });
  for (const s of D.sorvegliati) {
    const acceso = !v.solo_ricetta || s.id === D.sempre_sorvegliato;
    A.testo(sor, sor.x + 10, y, s.etichetta, { w: 200, colore: acceso ? C("inchiostro") : C("tenue"), g: "sorvegliati" });
    A.testo(sor, sor.x + sor.w - 10, y, E[acceso ? "si" : "no"], { ancora: "end", w: 44, peso: 800, colore: C(acceso ? "ok" : "errore", "testo"), g: "sorvegliati" });
    y += RIGA + 4;
  }
  const difetto = r ? r.difetto_ai_lead : false;
  y = A.carta(lead, E.lead_titolo, { ruolo: difetto ? "errore" : "agente", g: "lead" });
  y = A.testo(lead, lead.x + 10, y, riempi(E.lead_ricetta, { versione: r ? r.versione : D.in_uso }), { peso: 800, g: "lead" });
  A.testo(lead, lead.x + 10, y + 2, difetto ? E.lead_con_difetto : E.lead_senza_difetto, { colore: C(difetto ? "errore" : "ok", "testo"), peso: 700, g: "lead" });
  const leg = { x: 16, y: 356, w: 568, h: 78 };
  A.rett(leg, { fill: C("fondo"), rx: 6, sw: 1 });
  A.testo(leg, leg.x + 10, leg.y + 20, E.legenda_controllo, { colore: C("tenue") });
}

function righeRilascio(D, valori) {
  return D.file.righe.map((r) => ({ id: r.id, testo: riempi(r.testo, valori), spiega: r.spiega }));
}

function pianoCanarino(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.canarino, C = A.C;
  const x = esitoCanarino(sc, v);
  const file = { x: 16, y: 40, w: 568, h: 166 };
  A.file(file, D.file.titolo, righeRilascio(D, { in_uso: D.in_uso, nuova: D.nuova, quota: x.quota_file }), { accese: ["quota"], ruolo_accese: x.fermo ? "errore" : "azione" });
  A.gruppiLead({ x: 16, y: 212, w: 568, h: 78 }, [
    { g: "gruppo_in_uso", titolo: riempi(E.gruppo_in_uso, { versione: D.in_uso, n: D.n_lead - x.n_nuova }), n: D.n_lead - x.n_nuova, ruolo: "agente", vuoto: E.gruppo_vuoto },
    { g: "gruppo_nuova", titolo: riempi(E.gruppo_nuova, { versione: D.nuova, n: x.n_nuova }), n: x.n_nuova, ruolo: "azione", vuoto: E.gruppo_vuoto },
  ], 13);
  D.criteri.forEach((c, i) => {
    const b = { x: 16 + i * 288, y: 296, w: 280, h: 62 };
    const g = `contatore_${c.id}`;
    const m = x.misure[i];
    const ruolo = m.superato ? "errore" : v.avviato ? "ok" : "neutro";
    A.rett(b, { stroke: C(ruolo), sw: m.superato ? 2.5 : 1.5, fill: C(ruolo, "chiaro"), g });
    A.testo(b, b.x + 10, b.y + 22, riempi(E.contatore, { nome: c.etichetta, valore: v.avviato ? riempi(c.forma, { v: m.valore }) : E.non_ancora }), { peso: 800, colore: C(ruolo, "testo"), g });
    A.testo(b, b.x + 10, b.y + 46, v.senza_criteri ? E.limite_tolto : riempi(E.limite, { limite: riempi(c.forma, { v: c.limite }) }), { w: 170, colore: C("tenue"), g });
    if (m.superato) A.testo(b, b.x + b.w - 10, b.y + 46, v.senza_criteri ? E.oltre : E.superato, { ancora: "end", w: 84, peso: 800, colore: C("errore", "testo"), g });
  });
  const banda = { x: 16, y: 364, w: 568, h: 70 };
  const k = !v.avviato ? "banda_attesa" : x.fermo ? "banda_fermo" : x.misure.some((m) => m.superato) ? "banda_nessuno_ferma" : "banda_avanti";
  const ruolo = !v.avviato ? "neutro" : x.fermo ? "errore" : x.misure.some((m) => m.superato) ? "avviso" : "ok";
  A.rett(banda, { stroke: C(ruolo), sw: v.avviato ? 2.5 : 1.5, fill: C(ruolo, "chiaro"), dash: v.avviato ? null : "6 5", g: "banda" });
  A.testo(banda, banda.x + 12, banda.y + 24, riempi(E[k], { visti: x.visti, n: D.n_lead }), { peso: v.avviato ? 800 : 500, colore: C(ruolo, "testo"), g: "banda" });
}

function pianoIndietro(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.indietro, C = A.C;
  const x = statoIndietro(sc, v);
  const file = { x: 16, y: 40, w: 568, h: 166 };
  const accese = [];
  if (v.tornato) accese.push("quota");
  if (v.cancellata) accese.push("stabile");
  A.file(file, D.file.titolo, righeRilascio(D, { in_uso: x.stabile, nuova: D.nuova, quota: x.quota_file }), { accese, ruolo_accese: v.cancellata ? "errore" : "azione" });
  const tuttiNuova = x.stabile === D.nuova;
  const nIn = tuttiNuova ? 0 : D.n_lead - x.n_nuova;
  const nNu = tuttiNuova ? D.n_lead : x.n_nuova;
  A.gruppiLead({ x: 16, y: 212, w: 568, h: 78 }, [
    { g: "gruppo_in_uso", titolo: riempi(E.gruppo_ricevono, { versione: D.in_uso, n: nIn }), n: nIn, ruolo: "agente", vuoto: E.gruppo_vuoto },
    { g: "gruppo_nuova", titolo: riempi(E.gruppo_ricevono, { versione: D.nuova, n: nNu }), n: nNu, ruolo: "azione", vuoto: E.gruppo_vuoto },
  ], 13);
  const el = { x: 16, y: 296, w: 280, h: 138 }, mo = { x: 304, y: 296, w: 280, h: 138 };
  let y = A.carta(el, D.elena.nome, { ruolo: "agente", g: "elena" });
  if (!v.seguita) A.testo(el, el.x + 10, y, E.elena_attesa, { colore: C("tenue"), g: "elena" });
  else {
    y = A.testo(el, el.x + 10, y, E.elena_prossima, { colore: C("tenue"), g: "elena" });
    A.testo(el, el.x + 10, y + 2, riempi(E.cartellino, { versione: x.elena }), { peso: 800, colore: C(x.elena === D.in_uso ? "ok" : "avviso", "testo"), g: "elena" });
  }
  y = A.carta(mo, E.mosse_titolo, { ruolo: "neutro" });
  if (!v.mosse) A.testo(mo, mo.x + 10, y, E.mosse_attesa, { colore: C("tenue") });
  D.mosse.slice(0, v.mosse).forEach((m, i) => { y = A.testo(mo, mo.x + 10, y, riempi(E.mossa_riga, { k: i + 1, testo: m.testo }), { peso: 700, g: `mossa_${i}` }) + 2; });
}

function pianoCasi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.casi, C = A.C;
  const caso = trova(D.elenco, v.casi[v.indice], "casi");
  const testa = { x: 16, y: 40, w: 568, h: 140 };
  let y = A.carta(testa, riempi(E.caso_n, { k: v.indice + 1, n: v.casi.length }), { ruolo: "agente", g: "caso" });
  y = A.testo(testa, testa.x + 12, y + 2, caso.sintomo, { peso: 800, px: PX.titolo, g: "caso" });
  A.testo(testa, testa.x + 12, y + 2, caso.domanda, { colore: C("tenue"), g: "caso" });
  const colonne = D.luoghi.length <= 4 ? 2 : 3;
  const wt = (568 - 8 * (colonne - 1)) / colonne;
  D.luoghi.forEach((l, i) => {
    const b = { x: 16 + (i % colonne) * (wt + 8), y: 188 + Math.floor(i / colonne) * 124, w: wt, h: 116 };
    const g = `luogo_${l.id}`;
    const scelta = v.scelta === l.id;
    const ruolo = scelta ? (v.controllato ? "ok" : "azione") : "neutro";
    A.rett(b, { stroke: scelta ? C(ruolo) : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C(ruolo, "chiaro") : C("carta"), g });
    const yy = A.testo(b, b.x + 10, b.y + 24, l.etichetta, { peso: 800, colore: scelta ? C(ruolo, "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 10, yy + 2, l.sotto, { colore: C("tenue"), g });
  });
}

const PIANI = { ricetta: pianoRicetta, nome: pianoNome, prove: pianoProve, passa: pianoPassa, controllo: pianoControllo, canarino: pianoCanarino, indietro: pianoIndietro, casi: pianoCasi };

/** Il titolo della scena, uno per formato. */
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
  const pause = { lunga: voce(tempi, "pausa_rivelazione_ms", "scenario.tempi"), breve: voce(tempi, "pausa_breve_ms", "scenario.tempi") };
  for (const [k, x] of Object.entries(pause)) if (!(Number.isFinite(x) && x >= 0)) throw new Error(`${COMPONENTE}: scenario.tempi (pausa ${k}) non valido`);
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
  const gruppo = h("div", { class: "br-gruppo" });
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
  function disegnaScena() {
    nodi = {};
    const figli = [];
    for (const p of pianoScena(sc, stato, kit)) {
      const n = nodoDi(p);
      if (!p.g) { figli.push(n); continue; }
      if (!nodi[p.g]) { nodi[p.g] = s_("g", { style: { transformBox: "fill-box", transformOrigin: "center" } }); figli.push(nodi[p.g]); }
      nodi[p.g].append(n);
    }
    strato.replaceChildren(...figli);
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (esito) figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
    else figli.push(h("p", { class: "br-attesa", "aria-live": "polite" }, E.attesa));
    const ora = riepilogo(sc, stato);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "br-riepilogo" }, ...ora.map((r) => h("div", { class: prima && (prima.find((x) => x.id === r.id) || {}).valore !== r.valore ? "cambiato" : "" }, h("span", {}, r.etichetta), h("b", {}, r.valore)))));
    const nota = voce(sc.note, stato.formato, "scenario.note");
    if (nota) figli.push(h("p", { class: "br-nota" }, riempi(nota, valoriNota(sc, stato.formato))));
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
    gruppo.append(h("button", { class: "btn br-ricomincia", onclick: () => premi("ricomincia") }, E.ricomincia));
  }

  // animazioni degli eventi: una alla volta; dopo ogni await si controlla che la corsa sia ancora questa
  async function anima(eventi, mia) {
    const vivo = () => mia === corsa;
    for (const ev of eventi) if (ev.dopo && nodi[ev.g]) nodi[ev.g].style.setProperty("opacity", "0");
    for (const ev of eventi) {
      if (!vivo()) return;
      if (ev.tipo === "pausa") { if (!(await R.attendi(ev.breve ? pause.breve : pause.lunga))) return; if (!vivo()) return; continue; }
      const n = nodi[ev.g];
      if (!n) continue;
      let ok = true;
      if (ev.tipo === "entra") ok = await R.anima(n, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      else if (ev.tipo === "pulsa") ok = await R.pulsa(n, { scala: 1.04 });
      else if (ev.tipo === "scuoti") ok = await R.scuoti(n);
      else throw new Error(`${COMPONENTE}: evento sconosciuto «${ev.tipo}»`);
      if (!ok || !vivo()) return;
      if (ev.dopo) n.style.removeProperty("opacity");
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
