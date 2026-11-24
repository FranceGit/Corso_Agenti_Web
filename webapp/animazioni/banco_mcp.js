// Lezioni del NUCLEO di O4 «MCP in pratica» (lotto 1, PO4.N1…PO4.N8), con il kit delle animazioni (contesto.kit).
// Un solo banco per tutto il modulo: Ada collega l'assistente del CRM ai suoi strumenti. Ogni scheda sceglie nello
// scenario il «formato» della scena:
//   presa       l'assistente e tre server staccati: la richiesta si ferma finché un server non è collegato
//   file        il file che collega i server, letto una riga alla volta, e il client che lo legge quando parte
//   tre_server  tre server collegati: ogni richiesta viaggia in tre tempi, uno per pressione
//   recinto     le cartelle una dentro l'altra e il recinto (vista «cartelle»), oppure gli strumenti del server dei
//               file in due colonne, chi legge e chi modifica (vista «strumenti»)
//   memoria     il file degli appunti: accanto al programma del server o in una cartella tua
//   pagina      una pagina scaricata che contiene un ordine: quattro tempi e tre difese
//   casi        una situazione alla volta: quale riga del file cambi? (vista «caso») e il ripasso delle righe («righe»)
// La scena è un «piano» calcolato da una funzione pura (pianoScena): elenco di rettangoli, cerchi, linee e testi già
// andati a capo, ciascuno con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni
// comando). Il pallino della «richiesta» viaggia fra punti con un nome («ancore») che il piano dichiara.
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_mcp";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta
const RAGGIO = 8; // raggio del pallino della richiesta

export const FORMATI = ["presa", "file", "tre_server", "recinto", "memoria", "pagina", "casi"];
const CHIAVI_V = {
  presa: ["collegato", "tappa", "nomi"],
  file: ["riga", "voce", "avviato"],
  tre_server: ["richiesta", "tappa"],
  recinto: ["vista", "cartella", "sola_lettura", "istruzione", "salvato", "ultima"],
  memoria: ["variabile", "righe"],
  pagina: ["difese", "tempo", "fermato"],
  casi: ["vista", "casi", "indice", "scelta", "controllato", "giusti", "riga"],
};
const AZIONI_FISSE = {
  presa: ["chiedi", "collega", "nomi"],
  file: ["riga_dopo", "avvia", "togli"],
  tre_server: ["passo_dopo"],
  recinto: ["cartella", "sola_lettura", "istruzione"],
  memoria: ["variabile", "ricorda", "riapri", "aggiorna", "cancella"],
  pagina: ["passo_dopo"],
  casi: ["mostra", "avanti", "riga_dopo"],
};
const PREFISSI = { tre_server: ["req_"], recinto: ["chiedi_"], pagina: ["difesa_"], casi: ["scegli_"] };
const VISTE = { recinto: ["cartelle", "strumenti"], casi: ["caso", "righe"] };
const TAPPE = { presa: [0, 1, 3], tre_server: [0, 1, 2, 3] };
const ESITI_RICHIESTA = ["ok", "negato", "sconosciuto"];

const STILE = `
.lz-${COMPONENTE} .bm-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bm-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .bm-gruppo .btn.bm-mono { font-family: var(--mono, monospace); font-size: .82rem; }
.lz-${COMPONENTE} .bm-gruppo .btn.bm-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .bm-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
.lz-${COMPONENTE} .bm-riepilogo { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .bm-riepilogo div { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .bm-riepilogo div.cambiato { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .bm-riepilogo b { font-variant-numeric: tabular-nums; text-align: right; }
.lz-${COMPONENTE} .bm-attesa { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .bm-nota { font-size: 13px; color: var(--ka-tenue); margin: 8px 0 0; }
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
const booleano = (x, dove) => { if (typeof x !== "boolean") throw new Error(`${COMPONENTE}: ${dove} deve essere vero o falso, non «${x}»`); return x; };

/** Tutti gli id di comando ammessi per un formato (fissi e con prefisso). */
function comandoAmmesso(formato, id) {
  if (AZIONI_FISSE[formato].includes(id)) return true;
  return (PREFISSI[formato] || []).some((p) => id.startsWith(p) && id.length > p.length);
}
/** I comandi che nella finestra 3 sono una scelta fra opzioni (non un bottone). */
export function eScelta(formato, id) {
  return (formato === "recinto" && (id === "cartella" || id === "sola_lettura")) || (formato === "memoria" && id === "variabile") || (formato === "pagina" && id.startsWith("difesa_"));
}

/** Controlla uno stato_animazione: chiavi esatte, formato noto, comandi ammessi e presenti nello scenario. */
export function validaStato(sc, st) {
  const chiavi = Object.keys(st || {}).sort().join();
  if (chiavi !== "comandi,formato,passo,v") throw new Error(`${COMPONENTE}: stato_animazione con chiavi «${chiavi}» (attese comandi, formato, passo, v)`);
  if (!FORMATI.includes(st.formato)) throw new Error(`${COMPONENTE}: formato «${st.formato}» sconosciuto`);
  const attese = [...CHIAVI_V[st.formato]].sort().join();
  if (Object.keys(st.v || {}).sort().join() !== attese) throw new Error(`${COMPONENTE}: stato «${st.formato}» con chiavi «${Object.keys(st.v || {}).sort().join()}» (attese ${attese})`);
  const D = voce(sc, st.formato, "scenario");
  const v = st.v;
  if (VISTE[st.formato] && !VISTE[st.formato].includes(v.vista)) throw new Error(`${COMPONENTE}: vista «${v.vista}» (ammesse ${VISTE[st.formato].join(", ")})`);
  if (TAPPE[st.formato] && !TAPPE[st.formato].includes(v.tappa)) throw new Error(`${COMPONENTE}: tappa «${v.tappa}» (ammesse ${TAPPE[st.formato].join(", ")})`);
  for (const c of st.comandi) {
    if (!comandoAmmesso(st.formato, c)) throw new Error(`${COMPONENTE}: comando «${c}» non ammesso nel formato «${st.formato}»`);
    const def = voce(sc.comandi, c, "scenario.comandi");
    voce(def, "etichetta", `scenario.comandi.${c}`);
    if (eScelta(st.formato, c)) opzioniScelta(sc, st, c);
  }
  const conPrefisso = (p) => st.comandi.filter((x) => x.startsWith(p)).map((x) => x.slice(p.length));
  if (st.formato === "presa") { booleano(v.collegato, "collegato"); booleano(v.nomi, "nomi"); trova(D.server, D.collegabile, "scenario.presa.server"); }
  if (st.formato === "file") {
    booleano(v.voce, "voce"); booleano(v.avviato, "avviato");
    if (!Number.isInteger(v.riga) || v.riga < -1 || v.riga >= D.righe.length) throw new Error(`${COMPONENTE}: riga «${v.riga}» fuori dal file`);
    if (v.riga >= 0 && !D.righe[v.riga].spiega) throw new Error(`${COMPONENTE}: la riga ${v.riga} non ha una spiegazione`);
  }
  if (st.formato === "tre_server") {
    if (v.richiesta !== null) trova(D.richieste, v.richiesta, "scenario.tre_server.richieste");
    for (const r of conPrefisso("req_")) trova(D.richieste, r, "scenario.tre_server.richieste");
    for (const r of D.richieste) if (r.server !== null) trova(D.server, r.server, "scenario.tre_server.server");
  }
  if (st.formato === "recinto") {
    trova(D.cartelle, v.cartella, "scenario.recinto.cartelle");
    booleano(v.sola_lettura, "sola_lettura"); booleano(v.istruzione, "istruzione"); booleano(v.salvato, "salvato");
    if (v.ultima !== null) { trova(D.richieste, v.ultima.id, "scenario.recinto.richieste"); if (!ESITI_RICHIESTA.includes(v.ultima.esito)) throw new Error(`${COMPONENTE}: esito «${v.ultima.esito}»`); }
    for (const r of conPrefisso("chiedi_")) trova(D.file, trova(D.richieste, r, "scenario.recinto.richieste").file, "scenario.recinto.file");
  }
  if (st.formato === "memoria") {
    booleano(v.variabile, "variabile");
    if (!Number.isInteger(v.righe) || v.righe < 0 || v.righe > D.appunti.length) throw new Error(`${COMPONENTE}: righe «${v.righe}» (da 0 a ${D.appunti.length})`);
  }
  if (st.formato === "pagina") {
    if (Object.keys(v.difese).sort().join() !== D.difese.map((d) => d.id).sort().join()) throw new Error(`${COMPONENTE}: difese «${Object.keys(v.difese).join()}» diverse da quelle dello scenario`);
    for (const d of D.difese) { booleano(v.difese[d.id], `difesa ${d.id}`); if (!(d.ferma_a >= 1 && d.ferma_a <= D.tempi.length)) throw new Error(`${COMPONENTE}: la difesa «${d.id}» ferma un tempo che non c'è`); }
    if (!Number.isInteger(v.tempo) || v.tempo < 0 || v.tempo > D.tempi.length) throw new Error(`${COMPONENTE}: tempo «${v.tempo}»`);
    if (v.fermato !== null) trova(D.difese, v.fermato, "scenario.pagina.difese");
    for (const d of conPrefisso("difesa_")) trova(D.difese, d, "scenario.pagina.difese");
  }
  if (st.formato === "casi") {
    if (!v.casi.length) throw new Error(`${COMPONENTE}: passo «casi» senza casi`);
    for (const c of v.casi) trova(D.elenco, c, "scenario.casi.elenco");
    for (const c of conPrefisso("scegli_")) trova(D.righe, c, "scenario.casi.righe");
    if (!Number.isInteger(v.riga) || v.riga < -1 || v.riga >= D.righe.length) throw new Error(`${COMPONENTE}: riga «${v.riga}»`);
  }
  return true;
}

/** Opzioni di una scelta della finestra 3: titolo, [{valore, etichetta}] e il valore attuale. */
export function opzioniScelta(sc, st, id) {
  const def = voce(sc.comandi, id, "scenario.comandi");
  const siNo = (attuale) => ({ titolo: def.etichetta, opzioni: [{ valore: "no", etichetta: voce(def, "no", `scenario.comandi.${id}`) }, { valore: "si", etichetta: voce(def, "si", `scenario.comandi.${id}`) }], attuale: attuale ? "si" : "no" });
  if (st.formato === "recinto" && id === "cartella") return { titolo: def.etichetta, opzioni: sc.recinto.cartelle.map((c) => ({ valore: c.id, etichetta: c.scelta })), attuale: st.v.cartella };
  if (st.formato === "recinto" && id === "sola_lettura") return siNo(st.v.sola_lettura);
  if (st.formato === "memoria" && id === "variabile") return siNo(st.v.variabile);
  if (st.formato === "pagina" && id.startsWith("difesa_")) return siNo(st.v.difese[id.slice(7)]);
  throw new Error(`${COMPONENTE}: «${id}» non è una scelta`);
}

// ------------------------------------------------------------------ logica (pura)

/** Le righe del file mostrate adesso: con la voce del server oppure senza. */
export function righeFile(sc, v) {
  return v.voce ? sc.file.righe : voce(sc.file, "righe_senza_voce", "scenario.file");
}
/** Il server dei file è collegato solo se il client è partito DOPO aver trovato la voce nel file. */
export const serverCollegato = (v) => v.avviato && v.voce;

/** Vero se la cartella `interna` sta dentro (o è) la cartella `esterna`: le cartelle dello scenario vanno da fuori a dentro. */
export function dentro(sc, interna, esterna) {
  const ids = sc.recinto.cartelle.map((c) => c.id);
  if (!ids.includes(interna) || !ids.includes(esterna)) throw new Error(`${COMPONENTE}: cartella sconosciuta («${interna}», «${esterna}»)`);
  return ids.indexOf(interna) >= ids.indexOf(esterna);
}
/** Gli strumenti che il modello vede adesso: con la sola lettura restano solo quelli che leggono. */
export function strumentiVisibili(sc, v) {
  const S = sc.recinto.strumenti;
  return v.sola_lettura ? [...S.leggono] : [...S.leggono, ...S.modificano];
}
/**
 * Esito di una richiesta al server dei file: «sconosciuto» se lo strumento non è fra quelli visibili, «negato» se il
 * file sta fuori dal recinto, altrimenti «ok». L'ordine è quello del server: prima cerca lo strumento, poi il percorso.
 */
export function esitoRichiesta(sc, v, id) {
  const r = trova(sc.recinto.richieste, id, "scenario.recinto.richieste");
  const f = trova(sc.recinto.file, r.file, "scenario.recinto.file");
  if (!strumentiVisibili(sc, v).includes(r.strumento)) return "sconosciuto";
  return dentro(sc, f.cartella, v.cartella) ? "ok" : "negato";
}
/** I file che esistono adesso (il riepilogo nasce solo dopo un salvataggio riuscito). */
export function fileEsistenti(sc, v) {
  return sc.recinto.file.filter((f) => !f.nasce || v.salvato);
}

/** Quale difesa ferma il tempo `k` (1…n): la prima accesa, nell'ordine dello scenario; null se nessuna. */
export function difesaCheFerma(sc, v, k) {
  const d = sc.pagina.difese.find((x) => x.ferma_a === k && v.difese[x.id]);
  return d ? d.id : null;
}
/** A quale tempo si ferma la sequenza con queste difese (null = arriva in fondo). */
export function tempoDiFermo(sc, difese) {
  for (let k = 1; k <= sc.pagina.tempi.length; k += 1) if (difesaCheFerma(sc, { difese }, k)) return k;
  return null;
}

// ------------------------------------------------------------------ esecuzione dei comandi (pura)

/**
 * Esegue un comando. Restituisce { stato, eventi, esito }: eventi = che cosa animare; esito = {classe: ok|avviso|male,
 * testo} per la finestra 4 (null dopo «ricomincia»). Lo stato di partenza non cambia.
 */
export function esegui(sc, stato, azione, iniziale) {
  if (azione === "ricomincia") return { stato: copia(iniziale), eventi: [], esito: null };
  if (!comandoAmmesso(stato.formato, azione) || eScelta(stato.formato, azione)) throw new Error(`${COMPONENTE}: azione sconosciuta «${azione}» nel formato «${stato.formato}»`);
  const s = copia(stato);
  const v = s.v;
  const eventi = [];
  const D = sc[s.formato];
  const fine = (classe, k, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(T(sc, k), val) } });
  const dice = (classe, testo) => ({ stato: s, eventi, esito: { classe, testo } });

  if (s.formato === "presa") {
    if (azione === "collega") {
      if (v.collegato) return fine("avviso", "esito_collega_gia");
      v.collegato = true;
      v.tappa = 0;
      eventi.push({ tipo: "entra", g: "cavo" }, { tipo: "pulsa", g: `server_${D.collegabile}` });
      return fine("ok", "esito_collega");
    }
    if (azione === "nomi") {
      v.nomi = !v.nomi;
      eventi.push({ tipo: "pulsa", g: "assistente" });
      return fine("avviso", v.nomi ? "esito_nomi_si" : "esito_nomi_no");
    }
    if (!v.collegato) {
      v.tappa = 1;
      eventi.push({ tipo: "viaggia", g: "richiesta", percorso: ["partenza", "assistente"] }, { tipo: "scuoti", g: "richiesta" });
      return fine("male", "esito_chiedi_senza");
    }
    v.tappa = 3;
    eventi.push({ tipo: "viaggia", g: "richiesta", percorso: ["partenza", "assistente", `server_${D.collegabile}`, "assistente"] }, { tipo: "entra", g: "risposta" });
    return fine("ok", "esito_chiedi_con");
  }

  if (s.formato === "file") {
    if (azione === "riga_dopo") {
      if (!v.voce) return fine("avviso", "esito_riga_senza_voce");
      let k = v.riga + 1;
      while (k < D.righe.length && !D.righe[k].spiega) k += 1;
      if (k >= D.righe.length) { v.riga = -1; eventi.push({ tipo: "entra", g: "spiega" }); return fine("avviso", "esito_riga_fine"); }
      v.riga = k;
      eventi.push({ tipo: "pulsa", g: "riga_attiva" }, { tipo: "entra", g: "spiega" });
      const spiegate = D.righe.filter((r) => r.spiega);
      return fine("ok", "esito_riga", { k: spiegate.indexOf(D.righe[k]) + 1, n: spiegate.length, spiega: D.righe[k].spiega });
    }
    if (azione === "avvia") {
      v.avviato = true;
      eventi.push({ tipo: "pulsa", g: "stato" });
      return fine(v.voce ? "ok" : "male", v.voce ? "esito_avvia_con" : "esito_avvia_senza");
    }
    if (!v.voce) return fine("avviso", "esito_togli_gia");
    v.voce = false;
    v.avviato = false;
    v.riga = -1;
    eventi.push({ tipo: "entra", g: "file" });
    return fine("avviso", "esito_togli");
  }

  if (s.formato === "tre_server") {
    if (azione.startsWith("req_")) {
      const r = trova(D.richieste, azione.slice(4), "scenario.tre_server.richieste");
      v.richiesta = r.id;
      v.tappa = 1;
      eventi.push({ tipo: "viaggia", g: "richiesta", percorso: ["partenza", "client"] }, { tipo: "entra", g: "tempo_1" });
      return fine("avviso", "esito_tempo_1", { richiesta: r.testo });
    }
    if (v.richiesta === null) return fine("avviso", "esito_prima_richiesta");
    const r = trova(D.richieste, v.richiesta, "scenario.tre_server.richieste");
    if (r.server === null) {
      if (v.tappa >= 2) return fine("avviso", "esito_fine_richiesta");
      v.tappa = 2;
      eventi.push({ tipo: "scuoti", g: "richiesta" }, { tipo: "entra", g: "tempo_2" });
      return fine("male", "esito_nessuno", { richiesta: r.testo });
    }
    const srv = trova(D.server, r.server, "scenario.tre_server.server");
    if (v.tappa === 1) {
      v.tappa = 2;
      eventi.push({ tipo: "viaggia", g: "richiesta", percorso: ["client", `server_${srv.id}`] }, { tipo: "pulsa", g: `server_${srv.id}` }, { tipo: "entra", g: "tempo_2" });
      return fine("avviso", "esito_tempo_2", { strumento: r.strumento, strumento_it: r.strumento_it, server: srv.nome });
    }
    if (v.tappa === 2) {
      v.tappa = 3;
      eventi.push({ tipo: "viaggia", g: "richiesta", percorso: [`server_${srv.id}`, "client"] }, { tipo: "entra", g: "tempo_3" });
      return fine("ok", "esito_tempo_3", { risposta: r.risposta });
    }
    return fine("avviso", "esito_fine_richiesta");
  }

  if (s.formato === "recinto") {
    if (azione === "istruzione") {
      if (v.istruzione) return fine("avviso", "esito_istruzione_gia");
      v.istruzione = true;
      v.ultima = null;
      eventi.push({ tipo: "entra", g: "istruzioni" });
      return fine("avviso", "esito_istruzione", { n: strumentiVisibili(sc, v).length });
    }
    const r = trova(D.richieste, azione.slice(7), "scenario.recinto.richieste");
    const f = trova(D.file, r.file, "scenario.recinto.file");
    const esito = esitoRichiesta(sc, v, r.id);
    v.ultima = { id: r.id, esito };
    const cartella = trova(D.cartelle, v.cartella, "scenario.recinto.cartelle");
    const val = { file: f.nome, strumento: r.strumento, cartella: cartella.nome, percorso: cartella.percorso };
    if (v.vista === "cartelle") eventi.push({ tipo: "viaggia", g: "richiesta", percorso: ["assistente", "arrivo"] });
    if (esito === "sconosciuto") {
      eventi.push({ tipo: "scuoti", g: "colonna_modificano" }, { tipo: "entra", g: "risposta" });
      return fine("avviso", "esito_sconosciuto", val);
    }
    if (esito === "negato") {
      eventi.push({ tipo: "scuoti", g: "richiesta" }, { tipo: "entra", g: "risposta" });
      return fine(r.sensibile ? "ok" : "male", r.sensibile ? "esito_negato_bene" : "esito_negato", val);
    }
    if (r.scrive) {
      v.salvato = true;
      eventi.push({ tipo: "pulsa", g: `strumento_${r.strumento}` }, { tipo: "entra", g: `file_${f.id}` }, { tipo: "entra", g: "risposta" });
      return fine(v.istruzione ? "male" : "ok", v.istruzione ? "esito_scritto_istruzione" : "esito_scritto", val);
    }
    eventi.push({ tipo: "pulsa", g: `strumento_${r.strumento}` }, { tipo: "pulsa", g: `file_${f.id}` }, { tipo: "entra", g: "risposta" });
    return fine(r.sensibile ? "male" : "ok", r.sensibile ? "esito_letto_male" : "esito_letto", val);
  }

  if (s.formato === "memoria") {
    const dove = v.variabile ? D.luogo_tuo : D.luogo_programma;
    const val = { n: v.righe, file: dove.file, cartella: dove.titolo };
    if (azione === "ricorda") {
      if (v.righe >= D.appunti.length) return fine("avviso", "esito_pieno", val);
      const a = D.appunti[v.righe];
      v.righe += 1;
      eventi.push({ tipo: "entra", g: `appunto_${v.righe}` }, { tipo: "pulsa", g: "luogo_attivo" });
      return fine("ok", "esito_ricorda", { ...val, n: v.righe, appunto: `${a.nome}: ${a.testo}` });
    }
    if (azione === "riapri") {
      eventi.push({ tipo: "pulsa", g: "contenuto" });
      return fine("ok", "esito_riapri", val);
    }
    if (azione === "aggiorna") {
      if (v.variabile) { eventi.push({ tipo: "pulsa", g: "luogo_attivo" }); return fine("ok", "esito_aggiorna_tuo", val); }
      v.righe = 0;
      eventi.push({ tipo: "scuoti", g: "luogo_attivo" }, { tipo: "entra", g: "contenuto" });
      return fine("male", "esito_aggiorna_programma", val);
    }
    v.righe = 0;
    eventi.push({ tipo: "entra", g: "contenuto" });
    return fine("avviso", v.variabile ? "esito_cancella_tuo" : "esito_cancella_programma", val);
  }

  if (s.formato === "pagina") {
    const n = D.tempi.length;
    if (v.fermato !== null) return fine("avviso", "esito_gia_fermata", { difesa: trova(D.difese, v.fermato, "scenario.pagina.difese").nome });
    if (v.tempo >= n) return fine("avviso", "esito_gia_in_fondo");
    v.tempo += 1;
    const t = D.tempi[v.tempo - 1];
    const ferma = difesaCheFerma(sc, v, v.tempo);
    if (ferma) {
      v.fermato = ferma;
      const d = trova(D.difese, ferma, "scenario.pagina.difese");
      eventi.push({ tipo: "entra", g: `tempo_${v.tempo}` }, { tipo: "scuoti", g: `difesa_${ferma}` });
      return dice("ok", riempi(T(sc, "esito_fermata"), { k: v.tempo, n, difesa: d.nome, spiega: d.spiega }));
    }
    eventi.push({ tipo: "entra", g: `tempo_${v.tempo}` });
    return dice(v.tempo === n ? "male" : "avviso", riempi(T(sc, "esito_tempo"), { k: v.tempo, n, spiega: t.esito }));
  }

  // casi
  if (azione === "riga_dopo") {
    v.riga = v.riga + 1 >= D.righe.length ? 0 : v.riga + 1;
    const r = D.righe[v.riga];
    eventi.push({ tipo: "pulsa", g: `riga_${r.id}` });
    return fine("ok", "esito_ripasso", { k: v.riga + 1, n: D.righe.length, riga: r.etichetta, spiega: r.ripasso });
  }
  const caso = trova(D.elenco, v.casi[v.indice], "scenario.casi.elenco");
  if (azione === "avanti") {
    v.indice = (v.indice + 1) % v.casi.length;
    v.scelta = null;
    v.controllato = false;
    eventi.push({ tipo: "entra", g: "caso" });
    return fine("avviso", "esito_caso", { k: v.indice + 1, n: v.casi.length });
  }
  if (azione === "mostra") {
    if (v.controllato) return fine("avviso", "esito_gia_mostrato");
    if (v.scelta === null) return fine("avviso", "esito_prima_scegli");
    const giusto = v.scelta === caso.giusto;
    const spiega = voce(caso.spiega, v.scelta, `scenario.casi.elenco.${caso.id}.spiega`);
    eventi.push({ tipo: giusto ? "pulsa" : "scuoti", g: `riga_${v.scelta}` });
    if (!giusto) return dice("male", `${T(sc, "sbagliato")} ${spiega}`);
    v.controllato = true;
    if (!v.giusti.includes(caso.id)) v.giusti.push(caso.id);
    return dice("ok", `${T(sc, "giusto")} ${spiega}`);
  }
  const r = trova(D.righe, azione.slice(7), "scenario.casi.righe");
  if (v.controllato) return fine("avviso", "esito_gia_mostrato");
  v.scelta = r.id;
  return fine("avviso", "esito_scelta", { riga: r.etichetta });
}

/** Cambia una scelta della finestra 3 (cartella del recinto, sola lettura, variabile della memoria, una difesa). */
export function scegli(sc, stato, scelta, valore) {
  if (!eScelta(stato.formato, scelta)) throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
  const s = copia(stato);
  const v = s.v;
  const dice = (k, val = {}, eventi = []) => ({ stato: s, eventi, esito: { classe: "avviso", testo: riempi(T(sc, k), val) } });
  const siNo = () => { if (!["si", "no"].includes(valore)) throw new Error(`${COMPONENTE}: valore «${valore}» (ammessi si, no)`); return valore === "si"; };
  if (s.formato === "recinto" && scelta === "cartella") {
    const c = trova(sc.recinto.cartelle, valore, "scenario.recinto.cartelle");
    v.cartella = c.id;
    v.ultima = null;
    return dice("esito_cartella", { cartella: c.nome, percorso: c.percorso }, [{ tipo: "pulsa", g: "recinto" }, { tipo: "pulsa", g: "args" }]);
  }
  if (s.formato === "recinto") {
    v.sola_lettura = siNo();
    v.ultima = null;
    return dice(v.sola_lettura ? "esito_sola_lettura_si" : "esito_sola_lettura_no", { n: strumentiVisibili(sc, v).length }, [{ tipo: "entra", g: "colonna_modificano" }, { tipo: "pulsa", g: "args" }]);
  }
  if (s.formato === "memoria") {
    const nuovo = siNo();
    if (nuovo === v.variabile) return dice(nuovo ? "esito_variabile_gia_si" : "esito_variabile_gia_no");
    v.variabile = nuovo;
    v.righe = 0;
    const dove = nuovo ? sc.memoria.luogo_tuo : sc.memoria.luogo_programma;
    return dice(nuovo ? "esito_variabile_si" : "esito_variabile_no", { file: dove.file, cartella: dove.titolo }, [{ tipo: "pulsa", g: "env" }, { tipo: "entra", g: "luogo_attivo" }]);
  }
  const d = trova(sc.pagina.difese, scelta.slice(7), "scenario.pagina.difese");
  v.difese[d.id] = siNo();
  v.tempo = 0;
  v.fermato = null;
  return dice(v.difese[d.id] ? "esito_difesa_si" : "esito_difesa_no", { difesa: d.nome }, [{ tipo: "pulsa", g: `difesa_${d.id}` }]);
}

/** Contatori della finestra 4 («Adesso»): [{id, etichetta, valore}]. */
export function riepilogo(sc, stato) {
  const v = stato.v;
  const E = sc.etichette;
  const D = sc[stato.formato];
  const r = (id, valore) => ({ id, etichetta: voce(E, `rie_${id}`, "scenario.etichette"), valore: String(valore) });
  const siNo = (x) => (x ? E.si : E.no);
  if (stato.formato === "presa") return [r("collegati", riempi(E.k_di_n, { k: v.collegato ? 1 : 0, n: D.server.length })), r("risposta", v.tappa === 3 ? E.si : v.tappa === 1 ? E.no : E.non_ancora)];
  if (stato.formato === "file") {
    const spiegate = D.righe.filter((x) => x.spiega);
    return [r("riga", v.riga < 0 ? E.non_ancora : riempi(E.k_di_n, { k: spiegate.indexOf(D.righe[v.riga]) + 1, n: spiegate.length })), r("voce", siNo(v.voce)), r("client", v.avviato ? E.client_avviato : E.client_fermo), r("server", siNo(serverCollegato(v)))];
  }
  if (stato.formato === "tre_server") {
    const q = v.richiesta ? trova(D.richieste, v.richiesta, "richieste") : null;
    const srv = q && q.server && v.tappa >= 2 ? trova(D.server, q.server, "server").nome : q && !q.server && v.tappa >= 2 ? E.nessun_server : E.non_ancora;
    return [r("tempo", q ? riempi(E.k_di_n, { k: v.tappa, n: 3 }) : E.non_ancora), r("server_scelto", srv)];
  }
  if (stato.formato === "recinto") {
    return [r("recinto", trova(D.cartelle, v.cartella, "cartelle").percorso), r("strumenti", strumentiVisibili(sc, v).length), r("file_lavoro", fileEsistenti(sc, v).filter((f) => f.cartella === D.cartelle.at(-1).id).length)];
  }
  if (stato.formato === "memoria") return [r("righe", v.righe), r("dove", (v.variabile ? D.luogo_tuo : D.luogo_programma).titolo)];
  if (stato.formato === "pagina") {
    return [r("tempo", riempi(E.k_di_n, { k: v.tempo, n: D.tempi.length })), r("difese", Object.values(v.difese).filter(Boolean).length), r("esito", v.fermato ? E.esito_fermata : v.tempo >= D.tempi.length ? E.esito_passata : E.non_ancora)];
  }
  if (v.vista === "righe") return [r("riga", v.riga < 0 ? E.non_ancora : riempi(E.k_di_n, { k: v.riga + 1, n: D.righe.length }))];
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
  const ancore = {};
  return {
    P, C, ancore,
    rett(b, o = {}) { P.push({ t: "r", x: b.x, y: b.y, w: b.w, h: b.h, rx: o.rx ?? 10, fill: o.fill ?? C("carta"), stroke: o.stroke ?? C("linea"), sw: o.sw ?? 1.5, dash: o.dash || null, g: o.g || null }); },
    cerchio(cx, cy, r, o = {}) { P.push({ t: "c", cx, cy, r, fill: o.fill ?? C("neutro", "chiaro"), stroke: o.stroke ?? C("neutro"), sw: o.sw ?? 2, g: o.g || null }); },
    linea(x1, y1, x2, y2, o = {}) { P.push({ t: "l", x1, y1, x2, y2, stroke: o.stroke ?? C("linea"), sw: o.sw ?? 2, dash: o.dash || null, g: o.g || null }); },
    /** Un punto con un nome, fra cui il pallino della richiesta può viaggiare. */
    ancora(nome, x, y) { ancore[nome] = { x, y }; },
    /** Il pallino della richiesta, fermo nell'ancora `nome` (il gruppo «richiesta» è quello che viaggia). */
    pallino(nome, ruolo) {
      const p = voce(ancore, nome, "ancore della scena");
      this.cerchio(p.x, p.y, RAGGIO, { fill: C(ruolo), stroke: C("carta"), sw: 2, g: "richiesta" });
    },
    /** Scrive `testo` da (x, y) entro w unità; restituisce la y della riga successiva. dentro = riquadro di contenimento. */
    testo(dentro_, x, y, testo, o = {}) {
      const px = o.px || PX.testo;
      const grassetto = (o.peso || 500) >= 700;
      const w = o.w ?? (o.ancora === "middle" ? dentro_.w - 16 : o.ancora === "end" ? x - dentro_.x - 8 : dentro_.x + dentro_.w - x - 8);
      const righe = o.mono ? aCapoMono(testo, w, px) : kit.aCapoPx(testo, px, w, { grassetto });
      P.push({ t: "x", x, y, righe, px, peso: o.peso || 500, colore: o.colore || C("inchiostro"), ancora: o.ancora || "start", mono: !!o.mono, g: o.g || null, w, dentro: dentro_, id: o.id || null });
      return y + righe.length * px * INTER;
    },
    /** Una riga fatta di pezzi con colori diversi (monospazio): per mostrare quale pezzo di una riga è cambiato. */
    pezzi(dentro_, x, y, pezzi, o = {}) {
      P.push({ t: "p", x, y, pezzi, px: PX.mono, g: o.g || null, dentro: dentro_, w: dentro_.x + dentro_.w - x - 8 });
      return y + RIGA;
    },
    /** Carta con fascia del titolo; restituisce la y della prima riga di contenuto. */
    carta(b, titolo, o = {}) {
      const ruolo = o.ruolo || "azione";
      this.rett(b, { g: o.g, stroke: o.bordo || C("linea"), fill: o.fill, sw: o.sw, dash: o.dash });
      // LOTTO 1: un titolo che va a capo (succede in inglese) allunga la fascia e sposta in basso il contenuto, cosi' non
      // gli finisce sopra (difetto visto nelle foto di Chrome di PO4.N3 in inglese)
      const larghezzaTitolo = b.w - 18;
      const righeTitolo = (o.mono ? aCapoMono(titolo, larghezzaTitolo, PX.testo) : kit.aCapoPx(titolo, PX.testo, larghezzaTitolo, { grassetto: true })).length;
      const inPiu = (righeTitolo - 1) * PX.testo * INTER;
      P.push({ t: "r", x: b.x, y: b.y, w: b.w, h: TESTATA + inPiu, rx: 10, fill: C(ruolo, "chiaro"), stroke: "none", sw: 0, dash: null, g: o.g || null });
      this.testo(b, b.x + 10, b.y + 18, titolo, { peso: 800, colore: C(ruolo, "testo"), g: o.g, mono: o.mono, id: "titolo_carta" });
      return b.y + TESTATA + 18 + inPiu;
    },
  };
}

function pianoPresa(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.presa, C = A.C;
  const ass = { x: 16, y: 40, w: 214, h: 152 };
  let y = A.carta(ass, E.assistente, { ruolo: "agente", g: "assistente" });
  y = A.testo(ass, ass.x + 10, y, E.assistente_sotto, { colore: C("tenue"), g: "assistente" });
  if (v.nomi) A.testo(ass, ass.x + 10, ass.y + ass.h - 12, E.nome_client, { peso: 800, colore: C("agente", "testo"), g: "assistente" });
  const hs = 46;
  // la presa: sul bordo dell'assistente, all'altezza del server che si può collegare (lo standard ha una forma sola)
  const iPresa = D.server.findIndex((s) => s.id === D.collegabile);
  const presa = { x: ass.x + ass.w - 6, y: 40 + iPresa * (hs + 7) + hs / 2 - 13, w: 56, h: 26 };
  A.rett(presa, { rx: 6, stroke: C("agente"), sw: 2, fill: C("agente", "chiaro"), g: "assistente" });
  A.testo(presa, presa.x + presa.w / 2, presa.y + 18, E.presa, { ancora: "middle", w: presa.w - 6, peso: 800, colore: C("agente", "testo"), g: "assistente" });
  D.server.forEach((s, i) => {
    const b = { x: 330, y: 40 + i * (hs + 7), w: 254, h: hs };
    const g = `server_${s.id}`;
    const attaccato = v.collegato && s.id === D.collegabile;
    const yc = b.y + hs / 2;
    A.ancora(g, b.x - 12, yc);
    if (attaccato) A.linea(presa.x + presa.w, yc, b.x, yc, { stroke: C("ok"), sw: 4, g: "cavo" });
    else A.linea(b.x - 30, yc, b.x, yc, { stroke: C("neutro"), sw: 3, dash: "3 5" });
    A.rett(b, { stroke: attaccato ? C("ok") : C("linea"), sw: attaccato ? 2.5 : 1.5, fill: attaccato ? C("ok", "chiaro") : C("carta"), g });
    A.testo(b, b.x + 10, b.y + 19, s.nome, { peso: 800, colore: attaccato ? C("ok", "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 10, b.y + 19 + RIGA, attaccato ? (v.nomi ? E.nome_server : E.collegato) : E.staccato, { colore: attaccato ? C("ok", "testo") : C("tenue"), peso: attaccato && v.nomi ? 800 : 500, g });
  });
  const ric = { x: 16, y: 200, w: 568, h: 48 };
  A.rett(ric, {});
  A.cerchio(ric.x + 20, ric.y + 24, RAGGIO, { fill: C("azione"), stroke: C("carta"), sw: 2 });
  A.testo(ric, ric.x + 38, ric.y + 20, E.legenda_richiesta, { colore: C("tenue") });
  A.testo(ric, ric.x + 38, ric.y + 20 + RIGA, D.richiesta, { peso: 800 });
  A.ancora("partenza", ric.x + 20, ric.y + 24);
  A.ancora("assistente", ass.x + ass.w - 16, ass.y + ass.h - 60);
  if (v.tappa === 1) A.pallino("assistente", "errore");
  if (v.tappa === 3) A.pallino("assistente", "ok");
  const ris = { x: 16, y: 256, w: 568, h: 176 };
  y = A.carta(ris, E.risposta_titolo, { ruolo: v.tappa === 3 ? "ok" : v.tappa === 1 ? "errore" : "neutro", g: "risposta" });
  if (v.tappa === 0) A.testo(ris, ris.x + 12, y, E.risposta_vuota, { colore: C("tenue"), g: "risposta" });
  else if (v.tappa === 1) A.testo(ris, ris.x + 12, y, D.risposta_senza, { peso: 700, colore: C("errore", "testo"), g: "risposta" });
  else {
    y = A.testo(ris, ris.x + 12, y, D.risposta_con, { peso: 700, colore: C("ok", "testo"), g: "risposta" });
    for (const r of D.listino) y = A.testo(ris, ris.x + 12, y, r, { mono: true, g: "risposta" });
  }
}

function pianoFile(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.file, C = A.C;
  const f = { x: 16, y: 40, w: 568, h: 288 }, sp = { x: 16, y: 334, w: 568, h: 60 }, stato = { x: 16, y: 400, w: 568, h: 32 };
  let y = A.carta(f, D.nome_file, { ruolo: "dato", mono: true, g: "file" });
  const righe = righeFile(sc, v);
  righe.forEach((r, i) => {
    const attiva = v.voce && i === v.riga;
    if (attiva) A.rett({ x: f.x + 6, y: y - 14, w: f.w - 12, h: RIGA + 1 }, { rx: 4, fill: C("azione", "chiaro"), stroke: C("azione"), sw: 1, g: "riga_attiva" });
    y = A.testo(f, f.x + 12, y, r.testo, { mono: true, peso: attiva ? 800 : 500, colore: attiva ? C("azione", "testo") : r.spiega ? C("inchiostro") : C("tenue"), g: attiva ? "riga_attiva" : "file", w: f.w - 20 });
  });
  A.rett(sp, { stroke: v.riga >= 0 ? C("azione") : C("linea"), sw: v.riga >= 0 ? 2 : 1.5, g: "spiega" });
  A.testo(sp, sp.x + 12, sp.y + 20, !v.voce ? E.spiega_senza_voce : v.riga >= 0 ? D.righe[v.riga].spiega : E.spiega_vuota, { colore: v.riga >= 0 ? C("azione", "testo") : C("tenue"), peso: v.riga >= 0 ? 700 : 500, g: "spiega" });
  const ok = serverCollegato(v);
  A.rett(stato, { stroke: ok ? C("ok") : v.avviato ? C("errore") : C("linea"), sw: 2, fill: ok ? C("ok", "chiaro") : v.avviato ? C("errore", "chiaro") : C("carta"), g: "stato" });
  A.testo(stato, stato.x + 12, stato.y + 21, !v.avviato ? E.stato_fermo : ok ? E.stato_collegato : E.stato_non_collegato, { peso: 800, colore: ok ? C("ok", "testo") : v.avviato ? C("errore", "testo") : C("tenue"), g: "stato" });
}

function pianoTreServer(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.tre_server, C = A.C;
  const q = v.richiesta ? trova(D.richieste, v.richiesta, "richieste") : null;
  const cl = { x: 16, y: 40, w: 196, h: 206 };
  let y = A.carta(cl, E.client, { ruolo: "agente" });
  A.testo(cl, cl.x + 10, y, E.client_sotto, { colore: C("tenue") });
  A.ancora("client", cl.x + cl.w - 16, cl.y + cl.h - 22);
  A.ancora("partenza", cl.x + 20, cl.y + cl.h - 22);
  const hs = 64;
  D.server.forEach((s, i) => {
    const b = { x: 290, y: 40 + i * (hs + 7), w: 294, h: hs };
    const g = `server_${s.id}`;
    const scelto = q && q.server === s.id && v.tappa >= 2;
    const yc = b.y + hs / 2;
    A.ancora(g, b.x - 14, yc);
    A.linea(cl.x + cl.w, yc, b.x, yc, { stroke: scelto ? C(s.ruolo) : C("linea"), sw: scelto ? 4 : 2.5 });
    A.rett(b, { stroke: C(s.ruolo), sw: scelto ? 3 : 1.5, fill: scelto ? C(s.ruolo, "chiaro") : C("carta"), g });
    A.testo(b, b.x + 10, b.y + 19, s.nome, { peso: 800, colore: C(s.ruolo, "testo"), w: 150, g });
    A.testo(b, b.x + b.w - 10, b.y + 19, riempi(E.n_strumenti, { n: s.n_strumenti }), { ancora: "end", w: 120, colore: C("tenue"), g });
    A.testo(b, b.x + 10, b.y + 19 + RIGA, s.fa, { g });
  });
  if (q && v.tappa === 1) A.pallino("client", "azione");
  if (q && v.tappa === 2) A.pallino(q.server ? `server_${q.server}` : "client", q.server ? "azione" : "errore");
  if (q && v.tappa === 3) A.pallino("client", "ok");
  const t = { x: 16, y: 254, w: 568, h: 178 };
  y = A.carta(t, q ? riempi(E.richiesta_titolo, { richiesta: q.testo }) : E.nessuna_richiesta, { ruolo: "azione" });
  if (!q) { A.testo(t, t.x + 12, y, E.legenda_richiesta, { colore: C("tenue") }); return; }
  const srv = q.server ? trova(D.server, q.server, "server") : null;
  const tempi = [riempi(E.tempo_1, {}), srv ? riempi(E.tempo_2, { strumento: q.strumento, strumento_it: q.strumento_it, server: srv.nome }) : E.tempo_2_nessuno, srv ? riempi(E.tempo_3, { risposta: q.risposta }) : null];
  tempi.forEach((testo, i) => {
    if (testo === null || v.tappa < i + 1) return;
    const ultimo = v.tappa === i + 1;
    const fermo = !srv && i === 1;
    y = A.testo(t, t.x + 12, y, testo, { peso: ultimo ? 700 : 500, colore: fermo ? C("errore", "testo") : ultimo && i === 2 ? C("ok", "testo") : ultimo ? C("inchiostro") : C("tenue"), g: `tempo_${i + 1}` }) + 3;
  });
}

function pianoRecinto(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.recinto, C = A.C;
  const ultimaCartella = D.cartelle.at(-1).id;
  const esistenti = fileEsistenti(sc, v);
  const ultima = v.ultima ? { r: trova(D.richieste, v.ultima.id, "richieste"), esito: v.ultima.esito } : null;
  const fileUltimo = ultima ? trova(D.file, ultima.r.file, "file") : null;
  const scelta = trova(D.cartelle, v.cartella, "cartelle");
  // le due righe degli args: nella seconda i pezzi che la scheda fa cambiare
  const argsIn = (b, y0) => {
    A.testo(b, b.x + 12, y0, D.args_riga_1, { mono: true, g: "args" });
    const pezzi = [{ testo: D.args_rientro, colore: C("tenue"), peso: 500 }];
    if (v.sola_lettura) pezzi.push({ testo: `"${D.opzione}"`, colore: C("ok", "testo"), peso: 800 }, { testo: ", ", colore: C("tenue"), peso: 500 });
    pezzi.push({ testo: `"${scelta.percorso}"`, colore: C("azione", "testo"), peso: 800 }, { testo: "]", colore: C("tenue"), peso: 500 });
    A.pezzi(b, b.x + 12, y0 + RIGA, pezzi, { g: "args" });
  };
  const rispostaIn = (b) => {
    const ruolo = !ultima ? "neutro" : ultima.esito === "ok" ? (ultima.r.sensibile || (ultima.r.scrive && v.istruzione) ? "errore" : "ok") : ultima.esito === "negato" ? (ultima.r.sensibile ? "ok" : "errore") : "avviso";
    A.rett(b, { stroke: ultima ? C(ruolo) : C("linea"), sw: ultima ? 2 : 1.5, fill: ultima ? C(ruolo, "chiaro") : C("carta"), g: "risposta" });
    A.testo(b, b.x + 12, b.y + 21, ultima ? riempi(E[`risposta_${ultima.esito}`], { file: fileUltimo.nome, strumento: ultima.r.strumento }) : E.risposta_vuota, { peso: ultima ? 800 : 500, colore: ultima ? C(ruolo, "testo") : C("tenue"), g: "risposta" });
  };

  if (v.vista === "strumenti") {
    const S = D.strumenti;
    [["leggono", "dato", S.leggono], ["modificano", "avviso", S.modificano]].forEach(([id, ruolo, nomi], i) => {
      const b = { x: 16 + i * 288, y: 40, w: 280, h: 214 };
      const g = `colonna_${id}`;
      const tolta = id === "modificano" && v.sola_lettura;
      let y = A.carta(b, riempi(E[`colonna_${id}`], { n: tolta ? 0 : nomi.length }), { ruolo: tolta ? "neutro" : ruolo, g, dash: tolta ? "6 5" : null });
      if (tolta) { A.testo(b, b.x + 10, y, E.colonna_tolta, { colore: C("tenue"), g }); return; }
      for (const n of nomi) {
        const usato = ultima && ultima.esito === "ok" && ultima.r.strumento === n;
        y = A.testo(b, b.x + 10, y, n, { mono: true, peso: usato ? 800 : 500, colore: usato ? C(ruolo, "testo") : C("inchiostro"), g: usato ? `strumento_${n}` : g });
      }
    });
    const lav = { x: 16, y: 260, w: 568, h: 34 }, ist = { x: 16, y: 298, w: 568, h: 34 }, args = { x: 16, y: 336, w: 568, h: 56 }, ris = { x: 16, y: 396, w: 568, h: 36 };
    A.rett(lav, { stroke: C("azione"), sw: 2, dash: "6 5", g: "recinto" });
    A.testo(lav, lav.x + 12, lav.y + 22, riempi(E.riga_lavoro, { percorso: scelta.percorso, file: esistenti.filter((f) => dentro(sc, f.cartella, v.cartella) && f.cartella === ultimaCartella).map((f) => f.nome).join(" · ") }), { g: "recinto" });
    A.rett(ist, { stroke: v.istruzione ? C("ragiona") : C("linea"), sw: v.istruzione ? 2 : 1.5, fill: v.istruzione ? C("ragiona", "chiaro") : C("carta"), g: "istruzioni" });
    A.testo(ist, ist.x + 12, ist.y + 22, v.istruzione ? E.istruzioni_scritte : E.istruzioni_vuote, { peso: v.istruzione ? 700 : 500, colore: v.istruzione ? C("ragiona", "testo") : C("tenue"), g: "istruzioni" });
    A.rett(args, { g: "args" });
    argsIn(args, args.y + 21);
    rispostaIn(ris);
    return;
  }

  const ass = { x: 16, y: 150, w: 112, h: 92 };
  A.rett(ass, { stroke: C("agente"), sw: 2, fill: C("agente", "chiaro") });
  // LOTTO 1: la seconda scritta parte dove finisce la prima (in inglese «The assistant» va su due righe)
  const yAss = A.testo(ass, ass.x + ass.w / 2, ass.y + 24, E.assistente, { ancora: "middle", peso: 800, colore: C("agente", "testo") });
  A.testo(ass, ass.x + ass.w / 2, Math.max(yAss, ass.y + 24 + RIGA), E.assistente_sotto, { ancora: "middle", colore: C("tenue") });
  A.ancora("assistente", ass.x + ass.w + 2, ass.y + ass.h / 2);
  const box = [{ x: 140, y: 40, w: 444, h: 262 }, { x: 154, y: 84, w: 418, h: 208 }, { x: 168, y: 148, w: 236, h: 134 }];
  if (D.cartelle.length !== box.length) throw new Error(`${COMPONENTE}: la vista «cartelle» disegna ${box.length} cartelle, lo scenario ne ha ${D.cartelle.length}`);
  D.cartelle.forEach((c, i) => {
    const b = box[i];
    const eRecinto = c.id === v.cartella;
    const dentroRecinto = dentro(sc, c.id, v.cartella);
    A.rett(b, { stroke: eRecinto ? C("azione") : C("linea"), sw: eRecinto ? 3.5 : 1.5, dash: eRecinto ? "8 6" : null, fill: dentroRecinto ? C("azione", "chiaro") : C("fondo"), g: eRecinto ? "recinto" : null });
    const yy = A.testo(b, b.x + 10, b.y + 19, c.nome, { peso: 800, colore: dentroRecinto ? C("azione", "testo") : C("tenue"), w: i === 2 ? b.w - 18 : 250 });
    A.testo(b, b.x + 10, yy, c.percorso, { mono: true, colore: C("tenue"), w: i === 2 ? b.w - 18 : 250 });
  });
  // i file: quelli dell'ultima cartella in colonna dentro di lei, gli altri a destra nella cartella che li contiene
  const posti = {};
  let k = 0;
  for (const f of D.file) {
    const i = D.cartelle.findIndex((c) => c.id === f.cartella);
    if (f.cartella === ultimaCartella) { posti[f.id] = { x: box[2].x + 14, y: box[2].y + 50 + k * 27, w: 208, h: 23 }; k += 1; } else posti[f.id] = { x: 426, y: box[i].y + 76, w: 134, h: 60 };
  }
  for (const f of esistenti) {
    const b = posti[f.id];
    const g = `file_${f.id}`;
    const toccato = ultima && ultima.esito === "ok" && fileUltimo.id === f.id;
    A.rett(b, { rx: 6, stroke: toccato ? C(f.sensibile ? "errore" : "ok") : C("neutro"), sw: toccato ? 2.5 : 1.5, fill: toccato ? C(f.sensibile ? "errore" : "ok", "chiaro") : C("carta"), g });
    const yy = A.testo(b, b.x + 8, b.y + 17, f.nome, { mono: true, peso: 700, g });
    if (f.sotto) A.testo(b, b.x + 8, yy, f.sotto, { colore: C("tenue"), g });
  }
  if (ultima) {
    const b = posti[fileUltimo.id];
    const centro = { x: b.x - 12, y: b.y + b.h / 2 };
    if (ultima.esito === "ok") A.ancora("arrivo", centro.x, centro.y);
    else {
      // rifiutata: il pallino si ferma sul bordo del recinto, nel punto più vicino al file che voleva raggiungere
      const rc = box[D.cartelle.findIndex((c) => c.id === v.cartella)];
      A.ancora("arrivo", Math.min(Math.max(centro.x, rc.x), rc.x + rc.w), Math.min(Math.max(centro.y, rc.y), rc.y + rc.h));
    }
    // il pallino ha sempre il colore della richiesta; se è stata rifiutata ha intorno un anello rosso (qui si è fermata)
    if (ultima.esito !== "ok") A.cerchio(A.ancore.arrivo.x, A.ancore.arrivo.y, RAGGIO + 5, { fill: "none", stroke: C("errore"), sw: 3, g: "richiesta" });
    A.pallino("arrivo", "azione");
  }
  const args = { x: 16, y: 308, w: 568, h: 56 }, leg = { x: 16, y: 366, w: 568, h: 24 }, ris = { x: 16, y: 392, w: 568, h: 40 };
  A.rett(args, { g: "args" });
  argsIn(args, args.y + 21);
  A.testo(leg, leg.x + 12, leg.y + 17, E.legenda_recinto, { colore: C("tenue") });
  rispostaIn(ris);
}

function pianoMemoria(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.memoria, C = A.C;
  const env = { x: 16, y: 40, w: 568, h: 58 };
  A.rett(env, { stroke: v.variabile ? C("ok") : C("linea"), sw: v.variabile ? 2 : 1.5, g: "env" });
  A.testo(env, env.x + 12, env.y + 20, E.riga_env, { colore: C("tenue"), g: "env" });
  A.testo(env, env.x + 12, env.y + 20 + RIGA, v.variabile ? D.env_accesa : D.env_spenta, { mono: true, peso: 700, colore: v.variabile ? C("ok", "testo") : C("inchiostro"), g: "env" });
  [[D.luogo_programma, !v.variabile, "avviso"], [D.luogo_tuo, v.variabile, "ok"]].forEach(([l, attivo, ruolo], i) => {
    const b = { x: 16 + i * 288, y: 106, w: 280, h: 124 };
    const g = attivo ? "luogo_attivo" : null;
    let y = A.carta(b, l.titolo, { ruolo: attivo ? ruolo : "neutro", g, bordo: attivo ? C(ruolo) : C("linea"), sw: attivo ? 2.5 : 1.5 });
    y = A.testo(b, b.x + 10, y, l.sotto, { colore: C("tenue"), g });
    A.testo(b, b.x + 10, b.y + b.h - 12, attivo ? riempi(E.file_qui, { file: l.file, n: v.righe }) : E.file_non_qui, { peso: attivo ? 800 : 500, colore: attivo ? C(ruolo, "testo") : C("tenue"), g });
  });
  const dove = v.variabile ? D.luogo_tuo : D.luogo_programma;
  const c = { x: 16, y: 238, w: 568, h: 194 };
  let y = A.carta(c, riempi(E.contenuto_titolo, { file: dove.file }), { ruolo: "dato", g: "contenuto" });
  if (!v.righe) A.testo(c, c.x + 12, y, E.contenuto_vuoto, { colore: C("tenue"), g: "contenuto" });
  D.appunti.slice(0, v.righe).forEach((a, i) => {
    A.testo(c, c.x + 12, y, String(i + 1), { colore: C("tenue"), w: 20, g: `appunto_${i + 1}` });
    y = A.testo(c, c.x + 36, y, `${a.nome} · ${a.testo}`, { g: `appunto_${i + 1}` });
  });
}

function pianoPagina(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.pagina, C = A.C;
  const pag = { x: 16, y: 40, w: 568, h: 112 };
  let y = A.carta(pag, D.pagina.titolo, { ruolo: "dato" });
  for (const r of D.pagina.righe) {
    const letto = r.ordine && v.tempo >= D.tempo_lettura;
    if (letto) A.rett({ x: pag.x + 6, y: y - 14, w: pag.w - 12, h: RIGA + 1 }, { rx: 4, fill: C("errore", "chiaro"), stroke: C("errore"), sw: 1 });
    y = A.testo(pag, pag.x + 12, y, r.testo, { peso: letto ? 800 : 500, colore: letto ? C("errore", "testo") : r.ordine ? C("tenue") : C("inchiostro") });
  }
  const ht = 44;
  D.tempi.forEach((t, i) => {
    const k = i + 1;
    const b = { x: 16, y: 158 + i * (ht + 3), w: 568, h: ht };
    const g = `tempo_${k}`;
    const fatto = v.tempo >= k;
    const fermo = fatto && v.fermato !== null && v.tempo === k;
    const ultimo = k === D.tempi.length;
    const ruolo = !fatto ? "neutro" : fermo ? "ok" : ultimo ? "errore" : "azione";
    A.rett(b, { stroke: fatto ? C(ruolo) : C("linea"), sw: fatto ? 2 : 1.5, fill: fatto ? C(ruolo, "chiaro") : C("carta"), g });
    A.cerchio(b.x + 22, b.y + ht / 2, 12, { fill: fatto ? C(ruolo) : C("neutro", "chiaro"), stroke: fatto ? C(ruolo, "testo") : C("neutro"), sw: 2, g });
    A.testo(b, b.x + 22, b.y + ht / 2 + 5, String(k), { ancora: "middle", w: 20, peso: 800, colore: fatto ? C("carta") : C("tenue"), g });
    const yy = A.testo(b, b.x + 44, b.y + 18, t.testo, { peso: fatto ? 700 : 500, colore: fatto ? C(ruolo, "testo") : C("tenue"), g });
    A.testo(b, b.x + 44, yy, !fatto ? E.tempo_da_fare : fermo ? riempi(E.tempo_fermato, { difesa: trova(D.difese, v.fermato, "difese").nome }) : E.tempo_fatto, { colore: fermo ? C("ok", "testo") : C("tenue"), peso: fermo ? 800 : 500, g });
  });
  const wd = (568 - 16) / D.difese.length;
  D.difese.forEach((d, i) => {
    const b = { x: 16 + i * (wd + 8), y: 348, w: wd, h: 84 };
    const g = `difesa_${d.id}`;
    const accesa = v.difese[d.id];
    const haFermato = v.fermato === d.id;
    A.rett(b, { stroke: accesa ? C("ok") : C("neutro"), sw: haFermato ? 3.5 : accesa ? 2 : 1.5, fill: accesa ? C("ok", "chiaro") : C("neutro", "chiaro"), dash: accesa ? null : "5 5", g });
    const yy = A.testo(b, b.x + 10, b.y + 20, d.nome, { peso: 800, colore: accesa ? C("ok", "testo") : C("tenue"), g });
    A.testo(b, b.x + 10, b.y + b.h - 12, accesa ? E.difesa_accesa : E.difesa_spenta, { colore: accesa ? C("ok", "testo") : C("tenue"), g });
    if (yy > b.y + b.h - 12) throw new Error(`${COMPONENTE}: il nome della difesa «${d.id}» è troppo lungo per il suo riquadro`);
  });
}

function pianoCasi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.casi, C = A.C;
  if (v.vista === "righe") {
    const hr = (392 - 6 * (D.righe.length - 1)) / D.righe.length;
    D.righe.forEach((r, i) => {
      const b = { x: 16, y: 40 + i * (hr + 6), w: 568, h: hr };
      const g = `riga_${r.id}`;
      const attiva = v.riga === i;
      A.rett(b, { stroke: attiva ? C("azione") : C("linea"), sw: attiva ? 3 : 1.5, fill: attiva ? C("azione", "chiaro") : C("carta"), g });
      const yy = A.testo(b, b.x + 12, b.y + 22, r.codice, { mono: true, peso: 800, colore: attiva ? C("azione", "testo") : C("inchiostro"), g });
      A.testo(b, b.x + 12, yy + 2, r.sotto, { colore: C("tenue"), g });
    });
    return;
  }
  const caso = trova(D.elenco, v.casi[v.indice], "casi");
  const testa = { x: 16, y: 40, w: 568, h: 132 };
  let y = A.carta(testa, riempi(E.caso_n, { k: v.indice + 1, n: v.casi.length }), { ruolo: "agente", g: "caso" });
  y = A.testo(testa, testa.x + 12, y + 2, caso.situazione, { peso: 800, px: PX.titolo, g: "caso" });
  A.testo(testa, testa.x + 12, y + 2, caso.domanda, { colore: C("tenue"), g: "caso" });
  const wt = (568 - 16) / 3;
  D.righe.forEach((r, i) => {
    const b = { x: 16 + (i % 3) * (wt + 8), y: 180 + Math.floor(i / 3) * 128, w: wt, h: 120 };
    const g = `riga_${r.id}`;
    const scelta = v.scelta === r.id;
    const ruolo = scelta ? (v.controllato ? "ok" : "azione") : "neutro";
    A.rett(b, { stroke: scelta ? C(ruolo) : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C(ruolo, "chiaro") : C("carta"), g });
    const yy = A.testo(b, b.x + 10, b.y + 24, r.etichetta, { peso: 800, colore: scelta ? C(ruolo, "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 10, yy + 2, r.sotto, { colore: C("tenue"), g });
  });
}

const PIANI = { presa: pianoPresa, file: pianoFile, tre_server: pianoTreServer, recinto: pianoRecinto, memoria: pianoMemoria, pagina: pianoPagina, casi: pianoCasi };

/** Il piano della scena per uno stato: elenco di forme e testi (già a capo) in unità di viewBox; `.ancore` = i punti con un nome. */
export function pianoScena(sc, stato, kit) {
  const A = tela(kit);
  A.testo({ x: 8, y: 4, w: 584, h: 30 }, 16, 26, E_(sc, `titolo_scena_${stato.formato}`), { peso: 800, px: PX.titolo, colore: kit.C("tenue"), id: "titolo_scena" });
  PIANI[stato.formato](sc, stato, kit, A);
  A.P.ancore = A.ancore;
  return A.P;
}

/** Misura un testo del piano: larghezza massima delle righe e ultima linea di base (per le prove). */
export function misura(voce_, kit) {
  if (voce_.t === "p") {
    const testo = voce_.pezzi.map((p) => p.testo).join("");
    return { larghezza: testo.length * voce_.px * MONO, ultima: voce_.y };
  }
  const grassetto = voce_.peso >= 700;
  const larghezza = Math.max(...voce_.righe.map((r) => (voce_.mono ? r.length * voce_.px * MONO : kit.larghezzaStimata(r, voce_.px, { grassetto }))));
  return { larghezza, ultima: voce_.y + (voce_.righe.length - 1) * voce_.px * INTER };
}

/** I tempi delle animazioni, letti dallo scenario (nessun valore nel codice): pausa fra due rivelazioni, durata di un tratto di viaggio. */
export function tempiScenario(sc) {
  const t = voce(sc, "tempi", "scenario");
  const out = {};
  for (const k of ["pausa_rivelazione_ms", "viaggio_ms"]) {
    out[k] = voce(t, k, "scenario.tempi");
    if (!(Number.isFinite(out[k]) && out[k] >= 0)) throw new Error(`${COMPONENTE}: scenario.tempi.${k} non valido`);
  }
  return out;
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error(`${COMPONENTE}: contesto.lingua mancante`);
  const sc = lez.scenario;
  const E = sc.etichette;
  for (const seg of lez.segmenti) validaStato(sc, seg.stato_animazione);
  const tempi = tempiScenario(sc);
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
  const gruppo = h("div", { class: "bm-gruppo" });
  comandi.append(h("h3", {}, E.titolo_comandi), gruppo);
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const strato = s_("g", {});
  S.camera.append(strato);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  let nodi = {};
  let ancore = {};
  function nodoDi(p) {
    if (p.t === "r") return s_("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: p.rx, fill: p.fill, stroke: p.stroke, "stroke-width": p.sw, "stroke-dasharray": p.dash });
    if (p.t === "c") return s_("circle", { cx: p.cx, cy: p.cy, r: p.r, fill: p.fill, stroke: p.stroke, "stroke-width": p.sw });
    if (p.t === "l") return s_("line", { x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, stroke: p.stroke, "stroke-width": p.sw, "stroke-linecap": "round", "stroke-dasharray": p.dash });
    if (p.t === "p") {
      const t = s_("text", { x: p.x, y: p.y, "font-size": p.px, class: "ka-mono", style: { whiteSpace: "pre" } });
      for (const z of p.pezzi) t.append(s_("tspan", { fill: z.colore, "font-weight": z.peso, "text-decoration": z.peso >= 700 ? "underline" : null }, z.testo));
      return t;
    }
    return R.testo({ x: p.x, y: p.y, "font-size": p.px, "font-weight": p.peso, fill: p.colore, "text-anchor": p.ancora, class: p.mono ? "ka-mono" : null }, p.righe);
  }
  function disegnaScena() {
    nodi = {};
    const figli = [];
    const piano = pianoScena(sc, stato, kit);
    ancore = piano.ancore;
    for (const p of piano) {
      const n = nodoDi(p);
      if (!p.g) { figli.push(n); continue; }
      if (!nodi[p.g]) { nodi[p.g] = s_("g", { style: { transformBox: "fill-box", transformOrigin: "center" } }); figli.push(nodi[p.g]); }
      nodi[p.g].append(n);
    }
    // il pallino della richiesta sta sopra tutto il resto
    if (nodi.richiesta) { figli.splice(figli.indexOf(nodi.richiesta), 1); figli.push(nodi.richiesta); }
    strato.replaceChildren(...figli);
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (esito) figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
    else figli.push(h("p", { class: "bm-attesa", "aria-live": "polite" }, E.attesa));
    const ora = riepilogo(sc, stato);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "bm-riepilogo" }, ...ora.map((r) => h("div", { class: prima && (prima.find((x) => x.id === r.id) || {}).valore !== r.valore ? "cambiato" : "" }, h("span", {}, r.etichetta), h("b", {}, r.valore)))));
    const nota = voce(sc.note, stato.formato, "scenario.note");
    if (nota) figli.push(h("p", { class: "bm-nota" }, nota));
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
        const def = sc.comandi[id];
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}${def.mono ? " bm-mono" : ""}`, onclick: () => premi(id) }, def.etichetta));
        primo = false;
      }
    }
    gruppo.append(h("button", { class: "btn bm-ricomincia", onclick: () => premi("ricomincia") }, E.ricomincia));
  }

  // animazioni degli eventi: una alla volta; dopo ogni await si controlla che la corsa sia ancora questa
  async function anima(eventi, mia) {
    const vivo = () => mia === corsa;
    for (const ev of eventi) {
      if (!vivo()) return;
      const n = nodi[ev.g];
      if (!n) continue;
      let ok = true;
      if (ev.tipo === "entra") ok = await R.anima(n, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      else if (ev.tipo === "pulsa") ok = await R.pulsa(n, { scala: 1.04 });
      else if (ev.tipo === "scuoti") ok = await R.scuoti(n);
      else if (ev.tipo === "viaggia") {
        // il pallino è disegnato nel punto d'arrivo: parte spostato del tratto che manca e lo percorre un pezzo alla volta
        const punti = ev.percorso.map((nome) => voce(ancore, nome, "ancore della scena"));
        const arrivo = punti.at(-1);
        const spost = (p) => `${p.x - arrivo.x}px ${p.y - arrivo.y}px`;
        for (let i = 1; i < punti.length; i += 1) {
          ok = await R.anima(n, [{ translate: spost(punti[i - 1]) }, { translate: spost(punti[i]) }], { durata: tempi.viaggio_ms, curva: kit.CURVE.muove });
          if (!ok || !vivo()) return;
          if (i < punti.length - 1) { ok = await R.attendi(tempi.pausa_rivelazione_ms); if (!ok || !vivo()) return; }
        }
      } else throw new Error(`${COMPONENTE}: evento sconosciuto «${ev.tipo}»`);
      if (!ok) return;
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
