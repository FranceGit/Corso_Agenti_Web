// Lezioni del NUCLEO di O5 «L'assistente su modelli gratuiti» (LOTTO 1, PO5.N1…PO5.N8), con il kit delle animazioni
// (contesto.kit). Un solo banco per tutto il modulo: l'assistente del corso (python -m assistente) visto da otto lati,
// uno per scheda. Ogni scheda sceglie nello scenario il «formato» della scena:
//   tre      una domanda, l'assistente, tre backend: chi risponde, e se due risposte sono uguali
//   dove     il tuo computer e la rete: da che parte si ferma il testo della domanda; la tabella dei tre backend
//   riga     il file assistente.json spiegato riga per riga, la variabile d'ambiente, il terminale
//   chiave   dentro il repo e fuori dal repo: dove sta la chiave; il messaggio d'errore in tre fasce
//   guasti   lo stesso guasto, due programmi: uno lo dice, l'altro lo nasconde (e il log lo rivela)
//   limiti   la frase spezzata in token e le due barre del piano gratuito con il loro tetto
//   modulo   l'output del modello controllato campo per campo prima di entrare nel CRM
//   casi     una situazione alla volta: dove guardi?
// La scena è un «piano» calcolato da una funzione pura (pianoScena): elenco di rettangoli, cerchi e testi già andati a
// capo, ciascuno con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni comando).
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_assistente";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta

export const FORMATI = ["tre", "dove", "riga", "chiave", "guasti", "limiti", "modulo", "casi"];
const CHIAVI_V = {
  tre: ["backend", "risposte"],
  dove: ["backend", "chiesto", "acceso", "righe"],
  riga: ["variabile", "lanci", "terminale", "codice"],
  chiave: ["caso", "lanciato", "comandi_aperti"],
  guasti: ["guasto", "lanciato", "log"],
  limiti: ["spezzata", "richieste", "token", "rifiutata"],
  modulo: ["validazione", "inviato", "crm"],
  casi: ["casi", "indice", "scelta", "controllato", "giusti"],
};
const AZIONI_FISSE = {
  tre: ["backend", "chiedi", "chiedi_ancora"],
  dove: ["backend", "chiedi", "riga_tabella", "interruttore"],
  riga: ["variabile", "lancia"],
  chiave: ["caso", "lancia", "mostra_comandi"],
  guasti: ["guasto", "lancia", "apri_log"],
  limiti: ["spezza", "manda", "manda_lunghe", "aspetta"],
  modulo: ["interruttore"],
  casi: ["controlla", "caso_dopo"],
};
const PREFISSI = { modulo: ["out_"], casi: ["luogo_"] };
// le scelte della finestra 3 (un gruppo di opzioni, non un bottone): formato → comando → dove stanno le opzioni
const SCELTE = {
  tre: { backend: (sc) => sc.tre.backend },
  dove: { backend: (sc) => sc.dove.backend },
  riga: { variabile: (sc) => sc.riga.valori },
  chiave: { caso: (sc) => sc.chiave.casi },
  guasti: { guasto: (sc) => sc.guasti.elenco },
};
const FASCE = [["cosa", "errore"], ["perche", "avviso"], ["fare", "ok"]];
const TIPI_CAMPO = ["uno_fra", "intero", "testo"];

const STILE = `
.lz-${COMPONENTE} .ba-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .ba-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .ba-gruppo .btn.ba-mono { font-family: var(--mono, monospace); font-size: .82rem; }
.lz-${COMPONENTE} .ba-gruppo .btn.ba-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .ba-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
.lz-${COMPONENTE} .ba-gruppo .segmentato { flex-wrap: wrap; }
.lz-${COMPONENTE} .ba-riepilogo { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .ba-riepilogo div { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .ba-riepilogo div.cambiato { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .ba-riepilogo b { font-variant-numeric: tabular-nums; text-align: right; }
.lz-${COMPONENTE} .ba-attesa { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .ba-nota { font-size: 13px; color: var(--ka-tenue); margin: 8px 0 0; }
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

function comandoAmmesso(formato, id) {
  if (AZIONI_FISSE[formato].includes(id)) return true;
  return (PREFISSI[formato] || []).some((p) => id.startsWith(p) && id.length > p.length);
}
/** I comandi che nella finestra 3 sono una scelta fra opzioni (non un bottone). */
export function eScelta(formato, id) {
  return !!(SCELTE[formato] && SCELTE[formato][id]);
}
/** Opzioni di una scelta della finestra 3: titolo, [{valore, etichetta}] e il valore attuale. */
export function opzioniScelta(sc, st, id) {
  if (!eScelta(st.formato, id)) throw new Error(`${COMPONENTE}: «${id}» non è una scelta`);
  const lista = SCELTE[st.formato][id](sc);
  return { titolo: voce(voce(sc.comandi, id, "scenario.comandi"), "etichetta", `scenario.comandi.${id}`), opzioni: lista.map((x) => ({ valore: x.id, etichetta: voce(x, "etichetta", `opzione ${x.id}`) })), attuale: st.v[id] };
}
/** L'interruttore ha due nomi: quello per spegnere e quello per riaccendere (etichetta_alt). */
function interruttoreSpento(st) {
  return (st.formato === "dove" && !st.v.acceso) || (st.formato === "modulo" && !st.v.validazione);
}
/** L'etichetta di un bottone nello stato dato. */
export function etichettaComando(sc, st, id) {
  const def = voce(sc.comandi, id, "scenario.comandi");
  if (id === "interruttore" && interruttoreSpento(st)) return voce(def, "etichetta_alt", "scenario.comandi.interruttore");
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
    if (c === "interruttore") voce(sc.comandi[c], "etichetta_alt", "scenario.comandi.interruttore");
  }
  if (st.formato === "tre") {
    trova(D.backend, v.backend, "scenario.tre.backend");
    if (![0, 1, 2].includes(v.risposte)) throw new Error(`${COMPONENTE}: risposte «${v.risposte}» (ammessi 0, 1, 2)`);
    for (const b of D.backend) if (!Array.isArray(b.risposte) || b.risposte.length !== 2) throw new Error(`${COMPONENTE}: il backend «${b.id}» deve avere due risposte`);
  }
  if (st.formato === "dove") {
    trova(D.backend, v.backend, "scenario.dove.backend");
    trova(D.backend, D.interruttore, "scenario.dove.backend");
    if (![null, "arrivata", "ferma"].includes(v.chiesto)) throw new Error(`${COMPONENTE}: chiesto «${v.chiesto}»`);
    if (intero(v.righe, "righe") > D.tabella.length) throw new Error(`${COMPONENTE}: righe ${v.righe} oltre la tabella`);
    for (const b of D.backend) if (!["computer", "rete"].includes(b.lato)) throw new Error(`${COMPONENTE}: lato «${b.lato}» del backend «${b.id}»`);
  }
  if (st.formato === "riga") {
    trova(D.valori, v.variabile, "scenario.riga.valori");
    intero(v.lanci, "lanci");
    if (!D.ammessi.includes(D.nel_file)) throw new Error(`${COMPONENTE}: il valore del file «${D.nel_file}» non è fra gli ammessi`);
  }
  if (st.formato === "chiave" && v.caso !== null) trova(D.casi, v.caso, "scenario.chiave.casi");
  if (st.formato === "guasti" && v.guasto !== null) trova(D.elenco, v.guasto, "scenario.guasti.elenco");
  if (st.formato === "limiti") {
    intero(v.richieste, "richieste");
    intero(v.token, "token");
    if (![null, "richieste", "token"].includes(v.rifiutata)) throw new Error(`${COMPONENTE}: rifiutata «${v.rifiutata}»`);
    if (D.pezzi.join("") !== D.frase) throw new Error(`${COMPONENTE}: i pezzi non ricompongono la frase «${D.frase}»`);
    for (const k of ["richieste", "token"]) if (intero(voce(D.tetti, k, "scenario.limiti.tetti"), `tetti.${k}`) === 0) throw new Error(`${COMPONENTE}: tetto «${k}» a zero`);
  }
  if (st.formato === "modulo") {
    if (v.inviato !== null) trova(D.output, v.inviato, "scenario.modulo.output");
    for (const id of v.crm) trova(D.output, id, "scenario.modulo.output");
    for (const c of st.comandi.filter((x) => x.startsWith("out_"))) trova(D.output, c.slice(4), "scenario.modulo.output");
    for (const c of D.campi) if (!TIPI_CAMPO.includes(c.tipo)) throw new Error(`${COMPONENTE}: tipo «${c.tipo}» del campo «${c.id}» (ammessi ${TIPI_CAMPO.join(", ")})`);
    trova(D.campi, D.campo_soglia, "scenario.modulo.campi");
  }
  if (st.formato === "casi") {
    if (!v.casi.length) throw new Error(`${COMPONENTE}: passo «casi» senza casi`);
    for (const c of v.casi) trova(D.elenco, c, "scenario.casi.elenco");
    for (const c of st.comandi.filter((x) => x.startsWith("luogo_"))) trova(D.luoghi, c.slice(6), "scenario.casi.luoghi");
  }
  return true;
}

// ------------------------------------------------------------------ regole di ogni scena (pure)

/** tre: la risposta k (0 o 1) del backend, come la stampa l'assistente: «[finto] Ciao…». */
export function rispostaDi(sc, idBackend, k) {
  const b = trova(sc.tre.backend, idBackend, "scenario.tre.backend");
  return riempi(sc.tre.forma_risposta, { backend: b.id, testo: b.risposte[k] });
}
/** tre: le due risposte del backend sono uguali parola per parola? (calcolato dai testi, non scritto) */
export function risposteUguali(sc, idBackend) {
  const b = trova(sc.tre.backend, idBackend, "scenario.tre.backend");
  return b.risposte[0] === b.risposte[1];
}

/** riga: che cosa succede lanciando il comando con la variabile scelta: chi risponde, righe del terminale, codice di esito. */
export function lancioRiga(sc, idVariabile) {
  const D = sc.riga;
  const opz = trova(D.valori, idVariabile, "scenario.riga.valori");
  const righe = [];
  if (opz.valore !== null) righe.push({ tipo: "comando", testo: `${D.prompt} ${riempi(D.riga_variabile, { nome: D.variabile, valore: opz.valore })}` });
  righe.push({ tipo: "comando", testo: `${D.prompt} ${D.riga_comando}` });
  const scelto = opz.valore === null ? D.nel_file : opz.valore;
  if (!D.ammessi.includes(scelto)) {
    righe.push({ tipo: "errore", testo: riempi(D.errore_non_ammesso, { nome: D.variabile, valore: scelto }) });
    return { backend: null, scelto, righe, codice: D.codice_errore, da_variabile: opz.valore !== null };
  }
  righe.push({ tipo: "ok", testo: riempi(D.forma_risposta, { backend: scelto, testo: voce(D.risposte, scelto, "scenario.riga.risposte") }) });
  return { backend: scelto, scelto, righe, codice: D.codice_ok, da_variabile: opz.valore !== null };
}

/** chiave: che cosa fa l'assistente in un caso: prima controlla il file (chiave scritta dentro), poi il segreto. */
export function esitoChiave(sc, idCaso) {
  const c = trova(sc.chiave.casi, idCaso, "scenario.chiave.casi");
  if (c.nel_file) return "chiave_nel_file";
  return c.segreto ? "ok" : "segreto_vuoto";
}

/** limiti: prova a mandare una richiesta che costa `costo` token; restituisce lo stato dei contatori dopo. */
export function mandaRichiesta(sc, v, costo) {
  const tetti = sc.limiti.tetti;
  const out = { richieste: v.richieste, token: v.token, rifiutata: v.rifiutata };
  if (out.rifiutata) return out;
  if (out.richieste + 1 > tetti.richieste) out.rifiutata = "richieste";
  else if (out.token + costo > tetti.token) out.rifiutata = "token";
  else { out.richieste += 1; out.token += costo; }
  return out;
}

/** modulo: gli errori di un output rispetto ai campi del modulo: [{campo, motivo}] (motivo: mancante, tipo, valore, in_piu). */
export function controllaOutput(sc, idOutput) {
  const D = sc.modulo;
  const o = trova(D.output, idOutput, "scenario.modulo.output");
  const err = [];
  for (const c of D.campi) {
    if (!(c.id in o.valori)) { err.push({ campo: c.id, motivo: "mancante" }); continue; }
    const x = o.valori[c.id];
    if (c.tipo === "intero") {
      if (!Number.isInteger(x)) err.push({ campo: c.id, motivo: "tipo" });
      else if (x < c.minimo || x > c.massimo) err.push({ campo: c.id, motivo: "valore" });
    } else if (typeof x !== "string") err.push({ campo: c.id, motivo: "tipo" });
    else if (c.tipo === "uno_fra" && !c.valori.includes(x)) err.push({ campo: c.id, motivo: "valore" });
  }
  for (const k of Object.keys(o.valori)) if (!D.campi.some((c) => c.id === k)) err.push({ campo: k, motivo: "in_piu" });
  return err;
}
/** modulo: l'elenco «Da chiamare oggi»: chi è nel CRM con un NUMERO dalla soglia in su, dal più alto. */
export function daChiamare(sc, crm) {
  const D = sc.modulo;
  return crm.map((id) => trova(D.output, id, "scenario.modulo.output"))
    .filter((o) => typeof o.valori[D.campo_soglia] === "number" && o.valori[D.campo_soglia] >= D.soglia)
    .sort((a, b) => b.valori[D.campo_soglia] - a.valori[D.campo_soglia]).map((o) => o.id);
}

const messaggioGuasto = (g) => g.assistente.fasce.map((f) => f.testo).join(" ");
const emailPiene = (g) => g.altro.email.filter((e) => e.testo !== null).length;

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

  if (s.formato === "tre") {
    const b = trova(D.backend, v.backend, "scenario.tre.backend");
    if (azione === "chiedi") {
      v.risposte = 1;
      eventi.push({ tipo: "pulsa", g: `backend_${b.id}` }, { tipo: "entra", g: "r1" });
      return dice("ok", b.esito_prima);
    }
    if (v.risposte === 0) return fine("avviso", "esito_prima_chiedi");
    v.risposte = 2;
    eventi.push({ tipo: "pulsa", g: `backend_${b.id}` }, { tipo: "entra", g: "r2" });
    return dice(risposteUguali(sc, b.id) ? "ok" : "avviso", b.esito_seconda);
  }

  if (s.formato === "dove") {
    const b = trova(D.backend, v.backend, "scenario.dove.backend");
    if (azione === "chiedi") {
      if (b.id === D.interruttore && !v.acceso) {
        v.chiesto = "ferma";
        eventi.push({ tipo: "scuoti", g: `backend_${b.id}` });
        return fine("male", "esito_spento", { messaggio: D.messaggio_spento });
      }
      v.chiesto = "arrivata";
      eventi.push({ tipo: "entra", g: "viaggio" }, { tipo: "pulsa", g: "stato" });
      return dice(b.lato === "rete" ? "avviso" : "ok", b.esito);
    }
    if (azione === "riga_tabella") {
      if (v.righe >= D.tabella.length) return fine("avviso", "esito_tabella_piena");
      v.righe += 1;
      const r = D.tabella[v.righe - 1];
      eventi.push({ tipo: "entra", g: `riga_${r.id}` });
      return dice("ok", r.spiega);
    }
    v.acceso = !v.acceso;
    v.chiesto = null;
    eventi.push({ tipo: "pulsa", g: `backend_${D.interruttore}` });
    return fine("avviso", v.acceso ? "esito_acceso" : "esito_spegni");
  }

  if (s.formato === "riga") {
    const r = lancioRiga(sc, v.variabile);
    v.lanci += 1;
    v.terminale = r.righe;
    v.codice = r.codice;
    eventi.push({ tipo: r.backend ? "entra" : "scuoti", g: "terminale" });
    if (!r.backend) return fine("male", "esito_non_ammesso", { valore: r.scelto, codice: r.codice });
    return fine("ok", r.da_variabile ? "esito_variabile" : "esito_file", { backend: r.backend, codice: r.codice });
  }

  if (s.formato === "chiave") {
    if (v.caso === null) return fine("avviso", "esito_prima_caso");
    const r = esitoChiave(sc, v.caso);
    if (azione === "lancia") {
      v.lanciato = true;
      v.comandi_aperti = false;
      eventi.push({ tipo: r === "ok" ? "entra" : "scuoti", g: "pannello" });
      return fine(r === "ok" ? "ok" : "male", `esito_${r}`);
    }
    const m = r === "ok" ? null : voce(D.messaggi, r, "scenario.chiave.messaggi");
    if (!v.lanciato || !m || !m.fasce.some((f) => f.comandi)) return fine("avviso", "esito_comandi_niente");
    v.comandi_aperti = true;
    eventi.push({ tipo: "pulsa", g: "fascia_fare" });
    return fine("avviso", "esito_comandi");
  }

  if (s.formato === "guasti") {
    if (v.guasto === null) return fine("avviso", "esito_prima_guasto");
    const g = trova(D.elenco, v.guasto, "scenario.guasti.elenco");
    if (azione === "lancia") {
      v.lanciato = true;
      v.log = false;
      eventi.push({ tipo: "entra", g: "sinistra" }, { tipo: "pausa" }, { tipo: "entra", g: "destra" });
      return dice("avviso", g.esito_lancio);
    }
    if (!v.lanciato) return fine("avviso", "esito_prima_lancia");
    v.log = true;
    eventi.push({ tipo: "entra", g: "log" });
    return dice("male", g.esito_log);
  }

  if (s.formato === "limiti") {
    const val = () => ({ richieste: v.richieste, token: v.token, tetto_richieste: D.tetti.richieste, tetto_token: D.tetti.token, messaggio: riempi(D.messaggio, { attesa: D.attesa_secondi }), attesa: D.attesa_secondi });
    if (azione === "spezza") {
      if (v.spezzata) return fine("avviso", "esito_spezza_gia", { n: D.pezzi.length });
      v.spezzata = true;
      D.pezzi.forEach((_, i) => eventi.push({ tipo: "entra", g: `pezzo_${i}`, dopo: true }));
      eventi.push({ tipo: "pulsa", g: "conteggio" });
      return fine("ok", "esito_spezza", { n: D.pezzi.length, parole: D.frase.split(/\s+/).filter(Boolean).length });
    }
    if (azione === "aspetta") {
      v.richieste = 0;
      v.token = 0;
      v.rifiutata = null;
      eventi.push({ tipo: "pulsa", g: "barra_richieste" }, { tipo: "pulsa", g: "barra_token" });
      return fine("avviso", "esito_aspetta");
    }
    if (v.rifiutata) return fine("male", "esito_ancora_rifiutata", val());
    const quante = azione === "manda" ? 1 : intero(D.n_lunghe, "n_lunghe");
    const costo = voce(D.costo, azione === "manda" ? "breve" : "lunga", "scenario.limiti.costo");
    let accettate = 0;
    for (let i = 0; i < quante; i += 1) {
      const dopo = mandaRichiesta(sc, v, costo);
      if (!dopo.rifiutata) accettate += 1;
      Object.assign(v, dopo);
      if (dopo.rifiutata) break;
    }
    eventi.push({ tipo: "pulsa", g: "barra_richieste" }, { tipo: "pulsa", g: "barra_token" });
    if (v.rifiutata) {
      eventi.push({ tipo: "scuoti", g: `barra_${v.rifiutata}` }, { tipo: "entra", g: "messaggio" });
      return fine("male", `esito_rifiuto_${v.rifiutata}`, { ...val(), accettate, quante, costo });
    }
    return fine("ok", azione === "manda" ? "esito_manda" : "esito_lunghe", { ...val(), accettate, quante, costo });
  }

  if (s.formato === "modulo") {
    if (azione === "interruttore") {
      v.validazione = !v.validazione;
      v.inviato = null;
      eventi.push({ tipo: "pulsa", g: "modulo" });
      return fine("avviso", v.validazione ? "esito_riaccesa" : "esito_spenta");
    }
    const o = trova(D.output, azione.slice(4), "scenario.modulo.output");
    const err = controllaOutput(sc, o.id);
    v.inviato = o.id;
    D.campi.forEach((c) => eventi.push({ tipo: "entra", g: `campo_${c.id}`, dopo: true }, { tipo: "pausa" }));
    eventi.push({ tipo: "entra", g: "campo_extra", dopo: true });
    const val = { nome: o.nome, campo: err.length ? err[0].campo : "", messaggio: err.length ? voce(o, "messaggio", `scenario.modulo.output.${o.id}`) : "", soglia: D.soglia };
    if (err.length && v.validazione) {
      eventi.push({ tipo: "scuoti", g: "messaggio" });
      return dice("male", o.esito_rifiutato, val);
    }
    if (!v.crm.includes(o.id)) v.crm.push(o.id);
    eventi.push({ tipo: "pulsa", g: "crm" });
    if (err.length) return dice("avviso", o.esito_storto, val);
    return dice("ok", o.esito_accettato, val);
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
    if (!giusto) return dice("male", `${T(sc, "sbagliato")} ${spiega}`);
    v.controllato = true;
    if (!v.giusti.includes(caso.id)) v.giusti.push(caso.id);
    return dice("ok", `${T(sc, "giusto")} ${spiega}`);
  }
  const l = trova(D.luoghi, azione.slice(6), "scenario.casi.luoghi");
  if (v.controllato) return fine("avviso", "esito_gia_controllato");
  v.scelta = l.id;
  return fine("avviso", "esito_luogo", { luogo: l.etichetta });
}

/** Cambia una scelta della finestra 3 (backend, variabile, caso, guasto). Ogni opzione porta la sua frase per la finestra 4. */
export function scegli(sc, stato, scelta, valore) {
  if (!eScelta(stato.formato, scelta)) throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
  const s = copia(stato);
  const v = s.v;
  const opz = trova(SCELTE[s.formato][scelta](sc), valore, `scenario.${s.formato} (${scelta})`);
  v[scelta] = opz.id;
  let g = null;
  if (s.formato === "tre") { v.risposte = 0; g = `backend_${opz.id}`; }
  if (s.formato === "dove") { v.chiesto = null; g = `backend_${opz.id}`; }
  if (s.formato === "riga") { v.terminale = []; v.codice = null; g = "variabile"; }
  if (s.formato === "chiave") { v.lanciato = false; v.comandi_aperti = false; g = "cassetti"; }
  if (s.formato === "guasti") { v.lanciato = false; v.log = false; g = "sinistra"; }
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
  if (stato.formato === "tre") return [r("backend", trova(D.backend, v.backend, "backend").etichetta), r("domande", v.risposte), r("confronto", v.risposte < 2 ? no : E[risposteUguali(sc, v.backend) ? "uguali" : "diverse"])];
  if (stato.formato === "dove") {
    const b = trova(D.backend, v.backend, "backend");
    return [r("backend", b.etichetta), r("testo", v.chiesto === null ? no : v.chiesto === "ferma" ? E.testo_fermo : E[`testo_${b.lato}`]), r("acceso", siNo(v.acceso)), r("righe", riempi(E.k_di_n, { k: v.righe, n: D.tabella.length }))];
  }
  if (stato.formato === "riga") {
    const opz = trova(D.valori, v.variabile, "valori");
    const l = v.codice === null ? null : lancioRiga(sc, v.variabile);
    return [r("nel_file", D.nel_file), r("variabile", opz.valore === null ? E.non_impostata : opz.valore), r("risponde", l === null ? no : l.backend === null ? E.nessuno : l.backend), r("codice", v.codice === null ? no : v.codice)];
  }
  if (stato.formato === "chiave") {
    const c = v.caso === null ? null : trova(D.casi, v.caso, "casi");
    const e = c && v.lanciato ? esitoChiave(sc, c.id) : null;
    return [r("nel_file", c ? siNo(c.nel_file) : no), r("nel_segreto", c ? siNo(c.segreto) : no), r("codice", e === null ? no : e === "ok" ? D.codice_ok : D.messaggi[e].codice)];
  }
  if (stato.formato === "guasti") {
    const g = v.guasto === null ? null : trova(D.elenco, v.guasto, "elenco");
    const ok = g && v.lanciato;
    return [r("codice", ok ? g.assistente.codice : no), r("dichiara", ok ? g.altro.dichiara : no), r("email", ok ? riempi(E.k_di_n, { k: emailPiene(g), n: g.altro.email.length }) : no), r("errori_log", ok && v.log ? g.altro.n_errori : no)];
  }
  if (stato.formato === "limiti") return [r("richieste", riempi(E.su, { v: v.richieste, tetto: D.tetti.richieste })), r("token", riempi(E.su, { v: v.token, tetto: D.tetti.token })), r("ultima", v.rifiutata ? E.rifiutata : v.richieste ? E.accettata : no)];
  if (stato.formato === "modulo") return [r("validazione", E[v.validazione ? "accesa" : "spenta"]), r("nel_crm", v.crm.length), r("oggi", daChiamare(sc, v.crm).length)];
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
      this.testo(b, b.x + b.w / 2, b.y + b.h / 2 + 5, testo, { ancora: "middle", colore: C("tenue"), g: o.g });
    },
    /** Riquadro scuro del terminale con le prime righe che ci stanno; tipi: comando, risposta, errore, ok, nota. */
    terminale(b, titolo, righe, vuoto, o = {}) {
      this.rett(b, { fill: C("inchiostro"), stroke: C("inchiostro"), g: o.g });
      this.testo(b, b.x + 12, b.y + 20, titolo, { peso: 700, colore: C("linea"), g: o.g });
      const max = Math.floor((b.h - 34) / RIGA);
      const tutte = righe.flatMap((r) => aCapoMono(r.testo, b.w - 24).map((t) => ({ tipo: r.tipo, testo: t })));
      if (tutte.length > max) throw new Error(`${COMPONENTE}: ${tutte.length} righe in un terminale da ${max} («${titolo}»)`);
      if (!tutte.length && vuoto) this.testo(b, b.x + 12, b.y + 44, vuoto, { mono: true, colore: C("carta"), g: o.g });
      tutte.forEach((r, i) => {
        const colore = r.tipo === "comando" ? C("carta") : r.tipo === "errore" ? C("errore", "chiaro") : r.tipo === "ok" ? C("ok", "chiaro") : r.tipo === "nota" ? C("azione", "chiaro") : C("linea");
        this.testo(b, b.x + 12, b.y + 44 + i * RIGA, r.testo, { mono: true, colore, peso: r.tipo === "comando" ? 700 : 500, g: o.g });
      });
    },
    /**
     * Le tre fasce di un messaggio d'errore («che cosa è successo», «perché», «che cosa fare»): ogni fascia ha il
     * pezzo letterale del messaggio e, se serve, una riga sotto in parole semplici. Una fascia che il messaggio non
     * ha resta grigia con la scritta «il messaggio non lo dice». Restituisce la y dopo l'ultima fascia.
     */
    fasce(b, y0, fasce, E, o = {}) {
      const w = b.w - 32;
      let y = y0;
      for (const [id, ruolo] of FASCE) {
        const f = fasce.find((x) => x.id === id);
        const g = `fascia_${id}`;
        const testo = f ? (f.comandi ? riempi(f.testo, { comandi: o.aperti ? f.comandi : voce(E, "comandi_chiusi", "scenario.etichette") }) : f.testo) : voce(E, "fascia_assente", "scenario.etichette");
        const nT = this.righe(testo, w, { mono: !!o.mono && !!f });
        const nS = f && f.sotto ? this.righe(f.sotto, w) : 0;
        const h = (1 + nT + nS) * RIGA + 4;
        this.rett({ x: b.x + 6, y: y - 15, w: b.w - 12, h }, { rx: 6, fill: f ? C(ruolo, "chiaro") : C("neutro", "chiaro"), stroke: f ? C(ruolo) : C("neutro"), sw: 1, g });
        this.testo(b, b.x + 14, y, voce(E, g, "scenario.etichette"), { peso: 800, colore: f ? C(ruolo, "testo") : C("tenue"), g, w });
        let yy = this.testo(b, b.x + 14, y + RIGA, testo, { mono: !!o.mono && !!f, colore: f ? C("inchiostro") : C("tenue"), g, w });
        if (nS) yy = this.testo(b, b.x + 14, yy, f.sotto, { colore: C("tenue"), g, w });
        y = yy + 8;
      }
      return y;
    },
  };
}

function pianoTre(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.tre, C = A.C;
  const per = { x: 16, y: 40, w: 138, h: 190 }, ass = { x: 166, y: 40, w: 138, h: 190 };
  let y = A.carta(per, E.persona, { ruolo: "dato" });
  y = A.testo(per, per.x + 10, y, E.domanda_titolo, { colore: C("tenue") });
  A.testo(per, per.x + 10, y + 2, D.domanda, { mono: true, peso: 700 });
  y = A.carta(ass, E.assistente, { ruolo: "agente" });
  A.testo(ass, ass.x + 10, y, E.assistente_sotto, { colore: C("tenue") });
  A.linea(per.x + per.w + 2, 150, ass.x - 2, 150, { stroke: v.risposte ? C("agente") : C("linea"), sw: 3 });
  D.backend.forEach((b, i) => {
    const r = { x: 320, y: 40 + i * 65, w: 264, h: 60 };
    const g = `backend_${b.id}`;
    const scelto = v.backend === b.id;
    const attivo = scelto && v.risposte > 0;
    if (attivo) A.linea(ass.x + ass.w + 2, 150, r.x - 3, r.y + r.h / 2, { stroke: C("azione"), sw: 3 });
    A.rett(r, { stroke: scelto ? C("azione") : C("linea"), sw: scelto ? 3 : 1.5, fill: attivo ? C("azione", "chiaro") : C("carta"), g });
    const yy = A.testo(r, r.x + 10, r.y + 22, b.etichetta, { peso: 800, colore: scelto ? C("azione", "testo") : C("inchiostro"), g });
    A.testo(r, r.x + 10, yy, b.sotto, { colore: C("tenue"), g });
  });
  [0, 1].forEach((k) => {
    const b = { x: 16, y: 240 + k * 98, w: 568, h: 92 };
    const g = `r${k + 1}`;
    if (v.risposte <= k) { A.vuoto(b, E[`risposta_vuota_${k + 1}`], { g }); return; }
    const uguali = risposteUguali(sc, v.backend);
    const titolo = k === 0 ? E.risposta_1 : uguali ? E.risposta_2_uguale : E.risposta_2_diversa;
    const yy = A.carta(b, titolo, { ruolo: k === 0 ? "dato" : uguali ? "ok" : "avviso", g });
    A.testo(b, b.x + 10, yy, rispostaDi(sc, v.backend, k), { mono: true, g });
  });
}

function pianoDove(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.dove, C = A.C;
  const comp = { x: 16, y: 40, w: 352, h: 204 }, rete = { x: 384, y: 40, w: 200, h: 204 };
  A.rett(comp, { fill: C("fondo") });
  A.rett(rete, { fill: C("fondo") });
  A.testo(comp, comp.x + 10, comp.y + 20, E.zona_computer, { peso: 800, colore: C("agente", "testo") });
  A.testo(rete, rete.x + 10, rete.y + 20, E.zona_rete, { peso: 800, colore: C("avviso", "testo") });
  A.linea(376, 40, 376, 244, { stroke: C("inchiostro"), sw: 3, dash: "7 5" });
  const dom = { x: 24, y: 68, w: 152, h: 168 };
  const yd = A.carta(dom, E.domanda_titolo, { ruolo: "dato" });
  A.testo(dom, dom.x + 10, yd, D.domanda, { peso: 700 });
  const scelto = trova(D.backend, v.backend, "scenario.dove.backend");
  const conta = { computer: 0, rete: 0 };
  D.backend.forEach((b) => {
    const i = conta[b.lato];
    conta[b.lato] += 1;
    const r = b.lato === "computer" ? { x: 186, y: 68 + i * 86, w: 174, h: 82 } : { x: 392, y: 68 + i * 86, w: 184, h: 82 };
    const g = `backend_${b.id}`;
    const spento = b.id === D.interruttore && !v.acceso;
    const eScelto = scelto.id === b.id;
    const arrivata = eScelto && v.chiesto === "arrivata";
    const ruolo = b.lato === "rete" ? "avviso" : "ok";
    if (arrivata) A.linea(dom.x + dom.w + 1, r.y + r.h / 2, r.x - 3, r.y + r.h / 2, { stroke: C(ruolo), sw: 4, g: "viaggio" });
    A.rett(r, { stroke: eScelto ? C("azione") : C("linea"), sw: eScelto ? 3 : 1.5, fill: spento ? C("neutro", "chiaro") : arrivata ? C(ruolo, "chiaro") : C("carta"), g });
    const yy = A.testo(r, r.x + 10, r.y + 22, b.etichetta, { peso: 800, colore: spento ? C("tenue") : C("inchiostro"), g });
    A.testo(r, r.x + 10, yy, spento ? E.spento : arrivata ? E.ha_la_domanda : b.sotto, { colore: spento ? C("errore", "testo") : arrivata ? C(ruolo, "testo") : C("tenue"), peso: spento || arrivata ? 700 : 500, g });
  });
  const stato = { x: 392, y: 156, w: 184, h: 80 };
  const k = v.chiesto === null ? "stato_attesa" : v.chiesto === "ferma" ? "stato_fermo" : `stato_${scelto.lato}`;
  const ruolo = v.chiesto === null ? "neutro" : v.chiesto === "ferma" ? "errore" : scelto.lato === "rete" ? "avviso" : "ok";
  A.rett(stato, { stroke: C(ruolo), sw: 2, fill: C(ruolo, "chiaro"), g: "stato" });
  A.testo(stato, stato.x + 10, stato.y + 22, E[k], { peso: v.chiesto === null ? 500 : 800, colore: C(ruolo, "testo"), g: "stato" });
  // la tabella: le domande si vedono subito, le risposte una riga alla volta
  const wl = 196, wc = (568 - wl) / D.backend.length;
  const testa = { x: 16, y: 250, w: 568, h: 24 };
  A.rett(testa, { fill: C("neutro", "chiaro"), rx: 6 });
  A.testo({ x: 16, y: 250, w: wl, h: 24 }, 26, 267, E.tabella_titolo, { peso: 800, colore: C("tenue") });
  D.backend.forEach((b, j) => {
    const cella = { x: 16 + wl + j * wc, y: 250, w: wc, h: 24 };
    A.testo(cella, cella.x + wc / 2, 267, b.etichetta, { ancora: "middle", peso: 800 });
  });
  D.tabella.forEach((r, i) => {
    const y0 = 276 + i * 39;
    const vista = i < v.righe;
    const g = `riga_${r.id}`;
    const riga = { x: 16, y: y0, w: 568, h: 37 };
    A.rett(riga, { rx: 6, fill: vista ? C("carta") : C("fondo"), stroke: C("linea"), sw: 1 });
    A.testo({ x: 16, y: y0, w: wl, h: 37 }, 26, y0 + 15, r.etichetta, { w: wl - 14, colore: vista ? C("inchiostro") : C("tenue") });
    D.backend.forEach((b, j) => {
      const cella = { x: 16 + wl + j * wc, y: y0, w: wc, h: 37 };
      A.testo(cella, cella.x + wc / 2, y0 + 15, vista ? voce(r.valori, b.id, `scenario.dove.tabella.${r.id}.valori`) : E.non_ancora, { ancora: "middle", peso: vista ? 700 : 500, colore: vista ? C("agente", "testo") : C("tenue"), g });
    });
  });
}

function pianoRiga(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.riga, C = A.C;
  const file = { x: 16, y: 40, w: 568, h: 206 }, striscia = { x: 16, y: 252, w: 568, h: 34 }, term = { x: 16, y: 292, w: 568, h: 140 };
  const opz = trova(D.valori, v.variabile, "scenario.riga.valori");
  const attiva = opz.valore === null ? D.riga_backend : D.riga_variabile_file;
  let y = A.carta(file, D.file.titolo, { ruolo: "dato" });
  D.file.righe.forEach((r) => {
    const eAttiva = r.id === attiva;
    if (eAttiva) A.rett({ x: file.x + 6, y: y - 14, w: file.w - 12, h: 2 * RIGA + 2 }, { rx: 4, fill: C("azione", "chiaro"), stroke: C("azione"), sw: 1, g: "riga_attiva" });
    A.testo(file, file.x + 12, y, r.testo, { mono: true, peso: eAttiva ? 700 : 500, g: eAttiva ? "riga_attiva" : null });
    A.testo(file, file.x + 12, y + RIGA, r.spiega, { colore: C("agente", "testo"), g: eAttiva ? "riga_attiva" : null });
    y += 2 * RIGA + 4;
  });
  const impostata = opz.valore !== null;
  A.rett(striscia, { stroke: impostata ? C("azione") : C("linea"), sw: impostata ? 2 : 1.5, fill: impostata ? C("azione", "chiaro") : C("carta"), g: "variabile" });
  A.testo(striscia, striscia.x + 12, striscia.y + 22, impostata ? riempi(E.variabile_impostata, { nome: D.variabile, valore: opz.valore }) : riempi(E.variabile_non_impostata, { nome: D.variabile }), { peso: 700, colore: impostata ? C("azione", "testo") : C("tenue"), g: "variabile" });
  A.terminale(term, E.terminale, v.terminale, D.prompt, { g: "terminale" });
}

function pianoChiave(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.chiave, C = A.C;
  const dentro = { x: 16, y: 40, w: 280, h: 100 }, fuori = { x: 304, y: 40, w: 280, h: 100 }, pan = { x: 16, y: 148, w: 568, h: 284 };
  const c = v.caso === null ? null : trova(D.casi, v.caso, "scenario.chiave.casi");
  let y = A.carta(dentro, E.cassetto_dentro, { ruolo: c && c.nel_file ? "errore" : "dato", g: "cassetti" });
  y = A.testo(dentro, dentro.x + 10, y, c && c.nel_file ? D.riga_chiave : D.riga_nome, { mono: true, peso: 700, g: "cassetti" });
  A.testo(dentro, dentro.x + 10, y, c ? (c.nel_file ? E.sotto_chiave : E.sotto_nome) : E.scegli_caso, { colore: c && c.nel_file ? C("errore", "testo") : C("tenue"), g: "cassetti" });
  y = A.carta(fuori, E.cassetto_fuori, { ruolo: c && c.segreto ? "ok" : "neutro", g: "cassetti" });
  y = A.testo(fuori, fuori.x + 10, y, c && c.segreto ? D.segreto_pieno : D.segreto_vuoto, { mono: true, peso: 700, g: "cassetti" });
  A.testo(fuori, fuori.x + 10, y, c ? (c.segreto ? E.sotto_segreto_pieno : E.sotto_segreto_vuoto) : E.scegli_caso, { colore: C("tenue"), g: "cassetti" });
  if (!c || !v.lanciato) { A.vuoto(pan, E.pannello_attesa, { g: "pannello" }); return; }
  const r = esitoChiave(sc, c.id);
  const comando = { tipo: "comando", testo: `${D.prompt} ${D.riga_comando}` };
  if (r === "ok") { A.terminale(pan, E.terminale, [comando, { tipo: "ok", testo: D.risposta_ok }], D.prompt, { g: "pannello" }); return; }
  const m = voce(D.messaggi, r, "scenario.chiave.messaggi");
  A.rett(pan, { stroke: C("errore"), sw: 2, g: "pannello" });
  A.fasce(pan, pan.y + 24, m.fasce, E, { mono: true, aperti: v.comandi_aperti });
}

function pianoGuasti(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.guasti, C = A.C;
  const sx = { x: 16, y: 40, w: 276, h: 276 }, dx = { x: 300, y: 40, w: 284, h: 276 }, log = { x: 16, y: 322, w: 568, h: 110 };
  const g = v.guasto === null ? null : trova(D.elenco, v.guasto, "scenario.guasti.elenco");
  let y = A.carta(sx, D.nome_assistente, { ruolo: "agente", g: "sinistra" });
  if (!g || !v.lanciato) A.testo(sx, sx.x + 10, y, g ? E.non_lanciato : E.scegli_guasto, { colore: C("tenue"), g: "sinistra" });
  else A.fasce(sx, y + 2, g.assistente.fasce, E, {});
  y = A.carta(dx, D.nome_altro, { ruolo: "dato", g: "destra" });
  if (!g || !v.lanciato) A.testo(dx, dx.x + 10, y, g ? E.non_lanciato : E.scegli_guasto, { colore: C("tenue"), g: "destra" });
  else {
    for (const r of g.altro.risposta) y = A.testo(dx, dx.x + 10, y, r, { mono: true, peso: 700, g: "destra" });
    y = A.testo(dx, dx.x + 10, y + 6, riempi(E.email_titolo, { n: g.altro.email.length }), { colore: C("tenue"), g: "destra" });
    for (const e of g.altro.email) {
      A.testo(dx, dx.x + 10, y, e.nome, { w: 140, g: "destra" });
      A.testo(dx, dx.x + dx.w - 10, y, e.testo === null ? E.file_vuoto : e.testo, { ancora: "end", w: 110, peso: e.testo === null ? 800 : 500, colore: e.testo === null ? C("errore", "testo") : C("tenue"), g: "destra" });
      y += RIGA;
    }
  }
  if (!g || !v.log) A.vuoto(log, E.log_chiuso, { g: "log" });
  else A.terminale(log, riempi(E.log_titolo, { nome: D.nome_altro }), g.altro.log.map((r) => ({ tipo: r.taglio ? "nota" : r.errore ? "errore" : "risposta", testo: r.testo })), null, { g: "log" });
}

function pianoLimiti(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.limiti, C = A.C;
  const fr = { x: 16, y: 40, w: 568, h: 112 };
  const y = A.carta(fr, E.frase_titolo, { ruolo: "dato" });
  if (!v.spezzata) {
    const yy = A.testo(fr, fr.x + 12, y + 4, D.frase, { mono: true, peso: 700 });
    A.testo(fr, fr.x + 12, yy + 6, E.frase_intera, { colore: C("tenue") });
  } else {
    let x = fr.x + 12;
    D.pezzi.forEach((p, i) => {
      const testo = p.trim();
      const w = testo.length * PX.mono * MONO + 12;
      const b = { x, y: 72, w, h: 26 };
      const g = `pezzo_${i}`;
      A.rett(b, { rx: 5, fill: C(i % 2 ? "azione" : "dato", "chiaro"), stroke: C(i % 2 ? "azione" : "dato"), sw: 1, g });
      A.testo({ x: b.x - 2, y: 70, w: w + 4, h: 30 }, b.x + 6, 90, testo, { mono: true, w: w, g });
      A.testo({ x: b.x - 6, y: 98, w: w + 12, h: 24 }, b.x + w / 2, 115, String(i + 1), { ancora: "middle", w: w + 8, colore: C("tenue"), g });
      x += w + 6;
    });
    A.testo(fr, fr.x + 12, 140, riempi(E.conteggio, { n: D.pezzi.length, parole: D.frase.split(/\s+/).filter(Boolean).length }), { peso: 700, colore: C("dato", "testo"), g: "conteggio" });
  }
  ["richieste", "token"].forEach((k, i) => {
    const b = { x: 16, y: 160 + i * 96, w: 568, h: 88 };
    const g = `barra_${k}`;
    const tetto = D.tetti[k];
    const piena = v.rifiutata === k;
    const quota = Math.min(1, v[k] / tetto);
    A.rett(b, { stroke: piena ? C("errore") : C("linea"), sw: piena ? 2.5 : 1.5, g });
    A.testo(b, b.x + 12, b.y + 22, E[`barra_${k}`], { peso: 800, w: 330, g });
    A.testo(b, b.x + b.w - 12, b.y + 22, riempi(E.su, { v: v[k], tetto }), { ancora: "end", w: 200, peso: 800, colore: C(piena ? "errore" : "agente", "testo"), g });
    A.rett({ x: b.x + 12, y: b.y + 34, w: b.w - 24, h: 22 }, { rx: 6, fill: C("neutro", "chiaro"), stroke: C("neutro"), sw: 1, g });
    if (quota > 0) A.rett({ x: b.x + 12, y: b.y + 34, w: (b.w - 24) * quota, h: 22 }, { rx: 6, fill: C(piena ? "errore" : "ok"), stroke: "none", sw: 0, g });
    A.testo(b, b.x + b.w - 12, b.y + 76, riempi(E.tetto, { tetto }), { ancora: "end", w: 330, colore: C("tenue"), g });
    if (piena) A.testo(b, b.x + 12, b.y + 76, E.tetto_toccato, { peso: 800, w: 200, colore: C("errore", "testo"), g });
  });
  const msg = { x: 16, y: 352, w: 568, h: 80 };
  if (!v.rifiutata) { A.vuoto(msg, E.nessun_rifiuto, { g: "messaggio" }); return; }
  A.rett(msg, { stroke: C("errore"), sw: 2, fill: C("errore", "chiaro"), g: "messaggio" });
  A.testo(msg, msg.x + 12, msg.y + 24, riempi(D.messaggio, { attesa: D.attesa_secondi }), { mono: true, peso: 700, g: "messaggio" });
}

function pianoModulo(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.modulo, C = A.C;
  const mod = { x: 16, y: 40, w: 300, h: 256 }, crm = { x: 324, y: 40, w: 260, h: 256 }, giu = { x: 16, y: 302, w: 568, h: 130 };
  const o = v.inviato === null ? null : trova(D.output, v.inviato, "scenario.modulo.output");
  const err = o ? controllaOutput(sc, o.id) : [];
  let y = A.carta(mod, v.validazione ? E.modulo_acceso : E.modulo_spento, { ruolo: v.validazione ? "ragiona" : "neutro", g: "modulo" });
  for (const c of D.campi) {
    const g = `campo_${c.id}`;
    const e = err.find((x) => x.campo === c.id);
    y = A.testo(mod, mod.x + 10, y, `${c.id}: ${c.regola}`, { colore: C("tenue") });
    if (!o) y = A.testo(mod, mod.x + 20, y, E.non_ancora, { colore: C("tenue"), g });
    else {
      const valore = c.id in o.valori ? String(o.valori[c.id]) : E.campo_mancante;
      const colore = !v.validazione ? C("inchiostro") : e ? C("errore", "testo") : C("ok", "testo");
      y = A.testo(mod, mod.x + 20, y, v.validazione ? riempi(e ? E.campo_no : E.campo_si, { valore }) : valore, { peso: 700, colore, g });
    }
    y += 4;
  }
  if (o) for (const e of err.filter((x) => x.motivo === "in_piu")) y = A.testo(mod, mod.x + 10, y, riempi(E.campo_in_piu, { campo: e.campo, valore: o.valori[e.campo] }), { peso: 700, colore: v.validazione ? C("errore", "testo") : C("inchiostro"), g: "campo_extra" });
  y = A.carta(crm, E.crm_titolo, { ruolo: "dato", g: "crm" });
  if (!v.crm.length) y = A.testo(crm, crm.x + 10, y, E.crm_vuoto, { colore: C("tenue"), g: "crm" });
  for (const id of v.crm) {
    const x = trova(D.output, id, "scenario.modulo.output");
    A.testo(crm, crm.x + 10, y, x.nome, { w: 160, g: "crm" });
    A.testo(crm, crm.x + crm.w - 10, y, String(x.valori[D.campo_soglia]), { ancora: "end", w: 70, mono: true, peso: 700, g: "crm" });
    y += RIGA;
  }
  y = A.testo(crm, crm.x + 10, y + 8, riempi(E.oggi_titolo, { soglia: D.soglia }), { peso: 800, colore: C("agente", "testo"), g: "crm" });
  const oggi = daChiamare(sc, v.crm);
  if (!oggi.length) y = A.testo(crm, crm.x + 10, y, E.oggi_vuoto, { colore: C("tenue"), g: "crm" });
  oggi.forEach((id, i) => { y = A.testo(crm, crm.x + 10, y, riempi(E.oggi_riga, { k: i + 1, nome: trova(D.output, id, "output").nome }), { g: "crm" }); });
  for (const id of v.crm) {
    const x = trova(D.output, id, "scenario.modulo.output");
    if (typeof x.valori[D.campo_soglia] !== "number") y = A.testo(crm, crm.x + 10, y, riempi(E.oggi_manca, { nome: x.nome, valore: x.valori[D.campo_soglia] }), { peso: 700, colore: C("errore", "testo"), g: "crm" });
  }
  if (!o) { A.vuoto(giu, E.output_attesa, { g: "messaggio" }); return; }
  const rifiutato = err.length > 0 && v.validazione;
  const ruolo = rifiutato ? "errore" : err.length ? "avviso" : "ok";
  A.rett(giu, { stroke: C(ruolo), sw: 2, g: "messaggio" });
  y = A.testo(giu, giu.x + 12, giu.y + 22, riempi(E.output_di, { nome: o.nome }), { peso: 800, colore: C("tenue"), g: "messaggio" });
  y = A.testo(giu, giu.x + 12, y, o.riga, { mono: true, g: "messaggio" });
  A.testo(giu, giu.x + 12, y + 4, rifiutato ? o.messaggio : err.length ? E.nessun_errore : E.accettato, { mono: rifiutato, peso: 800, colore: C(ruolo, "testo"), g: "messaggio" });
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

const PIANI = { tre: pianoTre, dove: pianoDove, riga: pianoRiga, chiave: pianoChiave, guasti: pianoGuasti, limiti: pianoLimiti, modulo: pianoModulo, casi: pianoCasi };

/** Il titolo della scena: nel formato «guasti» dice anche quale guasto è stato scelto. */
export function titoloScena(sc, stato) {
  if (stato.formato === "guasti" && stato.v.guasto !== null) return riempi(E_(sc, "titolo_scena_guasti_scelto"), { nome: trova(sc.guasti.elenco, stato.v.guasto, "scenario.guasti.elenco").etichetta });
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
  const pausa = voce(voce(sc, "tempi", "scenario"), "pausa_rivelazione_ms", "scenario.tempi");
  if (!(Number.isFinite(pausa) && pausa >= 0)) throw new Error(`${COMPONENTE}: scenario.tempi.pausa_rivelazione_ms non valido`);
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
  const gruppo = h("div", { class: "ba-gruppo" });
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
    else figli.push(h("p", { class: "ba-attesa", "aria-live": "polite" }, E.attesa));
    const ora = riepilogo(sc, stato);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "ba-riepilogo" }, ...ora.map((r) => h("div", { class: prima && (prima.find((x) => x.id === r.id) || {}).valore !== r.valore ? "cambiato" : "" }, h("span", {}, r.etichetta), h("b", {}, r.valore)))));
    const nota = voce(sc.note, stato.formato, "scenario.note");
    if (nota) figli.push(h("p", { class: "ba-nota" }, nota));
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
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}${sc.comandi[id].mono ? " ba-mono" : ""}`, onclick: () => premi(id) }, etichettaComando(sc, stato, id)));
        primo = false;
      }
    }
    gruppo.append(h("button", { class: "btn ba-ricomincia", onclick: () => premi("ricomincia") }, E.ricomincia));
  }

  // animazioni degli eventi: una alla volta; dopo ogni await si controlla che la corsa sia ancora questa
  async function anima(eventi, mia) {
    const vivo = () => mia === corsa;
    for (const ev of eventi) if (ev.dopo && nodi[ev.g]) nodi[ev.g].style.setProperty("opacity", "0");
    for (const ev of eventi) {
      if (!vivo()) return;
      if (ev.tipo === "pausa") { if (!(await R.attendi(pausa))) return; if (!vivo()) return; continue; }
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
