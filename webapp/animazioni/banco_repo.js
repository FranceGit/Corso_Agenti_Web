// Lezioni del NUCLEO di O2 «Adotta un repo» (V5, PO2.N1…PO2.N8), con il kit delle animazioni (contesto.kit).
// Un solo banco per tutto il modulo: il repo «campagne-crm» (scritto per il corso, con difetti voluti) visto da otto
// lati, uno per scheda. Ogni scheda sceglie nello scenario il «formato» della scena:
//   clone     GitHub e il tuo computer: git clone, git status
//   mappa     i 12 file in 4 zone, il file aperto riga per riga, l'accensione che fallisce
//   promesse  le frasi del README accanto alla prova nei file (giudizio dello studente, poi rivelazione a comando)
//   setaccio  le due regole di replies.py, le risposte e i cesti: l'ordine delle regole cambia il report
//   spie      le spie «1 Test rosso», «2 Correzione», «3 Test verde» e «Regressione»
//   log       risposta del servizio, log ed email scritte, con la chiave giusta e con la chiave scaduta
//   semaforo  licenza × azione: sì, sì a una condizione, no
//   casi      un sintomo alla volta: dove guardi?
// La scena è un «piano» calcolato da una funzione pura (pianoScena): elenco di rettangoli, cerchi e testi già andati a
// capo, ciascuno con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni comando).
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_repo";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta

export const FORMATI = ["clone", "mappa", "promesse", "setaccio", "spie", "log", "semaforo", "casi"];
const CHIAVI_V = {
  clone: ["clonato", "modificato", "terminale"],
  mappa: ["accensioni", "pannello", "riga", "letti", "terminale"],
  promesse: ["promesse", "giudizi", "rivelate"],
  setaccio: ["ordine", "smistato", "seguito"],
  spie: ["ordine", "autore", "nuovo", "spie", "era_verde", "terminale"],
  log: ["chiave", "ripiego", "email", "prima"],
  semaforo: ["licenza", "viste"],
  casi: ["casi", "indice", "scelta", "controllato", "giusti"],
};
const AZIONI_FISSE = {
  clone: ["clone", "status", "modifica"],
  mappa: ["accendi", "riga_dopo"],
  promesse: [],
  setaccio: ["smista", "scambia"],
  spie: ["test_autore", "test_nuovo", "scambia", "rimetti"],
  log: ["lancia_giusta", "lancia_scaduta", "apri_email", "prima_riga", "correggi"],
  semaforo: ["licenza"],
  casi: ["controlla", "caso_dopo"],
};
const PREFISSI = { mappa: ["apri_"], promesse: ["giudica_", "prova_"], setaccio: ["segui_"], semaforo: ["az_"], casi: ["luogo_"] };
const ORDINI = ["repo", "scambiato"];

const STILE = `
.lz-${COMPONENTE} .br-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .br-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .br-gruppo .btn.br-mono { font-family: var(--mono, monospace); font-size: .82rem; }
.lz-${COMPONENTE} .br-gruppo .btn.br-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .br-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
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
function voce(oggetto, chiave, dove) {
  if (!oggetto || typeof oggetto !== "object" || !(chiave in oggetto)) throw new Error(`${COMPONENTE}: manca «${chiave}» in ${dove}`);
  return oggetto[chiave];
}
const T = (sc, k) => voce(sc.testi, k, "scenario.testi");
const E_ = (sc, k) => voce(sc.etichette, k, "scenario.etichette");
const copia = (x) => JSON.parse(JSON.stringify(x));
const trova = (lista, id, dove) => { const x = lista.find((e) => e.id === id); if (!x) throw new Error(`${COMPONENTE}: «${id}» assente da ${dove}`); return x; };

/** Tutti gli id di comando ammessi per un formato (fissi e con prefisso), letti dallo scenario. */
function comandoAmmesso(sc, formato, id) {
  if (AZIONI_FISSE[formato].includes(id)) return true;
  return (PREFISSI[formato] || []).some((p) => id.startsWith(p) && id.length > p.length);
}
/** I comandi che nella finestra 3 sono una scelta fra opzioni (non un bottone). */
export function eScelta(formato, id) {
  return (formato === "promesse" && id.startsWith("giudica_")) || (formato === "semaforo" && id === "licenza");
}

/** Controlla uno stato_animazione: chiavi esatte, formato noto, comandi ammessi e presenti nello scenario. */
export function validaStato(sc, st) {
  const chiavi = Object.keys(st || {}).sort().join();
  if (chiavi !== "comandi,formato,passo,v") throw new Error(`${COMPONENTE}: stato_animazione con chiavi «${chiavi}» (attese comandi, formato, passo, v)`);
  if (!FORMATI.includes(st.formato)) throw new Error(`${COMPONENTE}: formato «${st.formato}» sconosciuto`);
  const attese = [...CHIAVI_V[st.formato]].sort().join();
  if (Object.keys(st.v || {}).sort().join() !== attese) throw new Error(`${COMPONENTE}: stato «${st.formato}» con chiavi «${Object.keys(st.v || {}).sort().join()}» (attese ${attese})`);
  voce(sc, st.formato, "scenario");
  for (const c of st.comandi) {
    if (!comandoAmmesso(sc, st.formato, c)) throw new Error(`${COMPONENTE}: comando «${c}» non ammesso nel formato «${st.formato}»`);
    const def = voce(sc.comandi, c, "scenario.comandi");
    voce(def, "etichetta", `scenario.comandi.${c}`);
    if (eScelta(st.formato, c)) opzioniScelta(sc, st, c);
  }
  const v = st.v;
  const D = sc[st.formato];
  if (st.formato === "mappa") {
    if (v.pannello !== null && v.pannello !== "terminale") voce(D.file, v.pannello, "scenario.mappa.file");
    for (const c of st.comandi.filter((x) => x.startsWith("apri_"))) voce(D.file, c.slice(5), "scenario.mappa.file");
  }
  if (st.formato === "promesse") {
    if (!v.promesse.length || v.promesse.length > 2) throw new Error(`${COMPONENTE}: in un passo stanno 1 o 2 promesse, non ${v.promesse.length}`);
    for (const p of v.promesse) trova(D.elenco, p, "scenario.promesse.elenco");
  }
  if (st.formato === "setaccio" || st.formato === "spie") {
    if (!ORDINI.includes(v.ordine)) throw new Error(`${COMPONENTE}: ordine «${v.ordine}» (ammessi ${ORDINI.join(", ")})`);
  }
  if (st.formato === "setaccio") for (const c of st.comandi.filter((x) => x.startsWith("segui_"))) trova(sc.setaccio.contatti, c.slice(6), "scenario.setaccio.contatti");
  if (st.formato === "log" && ![null, "giusta", "scaduta"].includes(v.chiave)) throw new Error(`${COMPONENTE}: chiave «${v.chiave}»`);
  if (st.formato === "semaforo") {
    if (v.licenza !== null) trova(D.licenze, v.licenza, "scenario.semaforo.licenze");
    for (const c of st.comandi.filter((x) => x.startsWith("az_"))) trova(D.azioni, c.slice(3), "scenario.semaforo.azioni");
  }
  if (st.formato === "casi") {
    if (!v.casi.length) throw new Error(`${COMPONENTE}: passo «casi» senza casi`);
    for (const c of v.casi) trova(D.elenco, c, "scenario.casi.elenco");
    for (const c of st.comandi.filter((x) => x.startsWith("luogo_"))) trova(D.luoghi, c.slice(6), "scenario.casi.luoghi");
  }
  return true;
}

/** Opzioni di una scelta della finestra 3: [{valore, etichetta}] e il valore attuale. */
export function opzioniScelta(sc, st, id) {
  if (st.formato === "promesse") {
    const def = voce(sc.comandi, id, "scenario.comandi");
    return { titolo: def.etichetta, opzioni: [{ valore: "si", etichetta: voce(def, "si", `scenario.comandi.${id}`) }, { valore: "no", etichetta: voce(def, "no", `scenario.comandi.${id}`) }], attuale: st.v.giudizi[id.slice(8)] || null };
  }
  if (st.formato === "semaforo") return { titolo: sc.comandi.licenza.etichetta, opzioni: sc.semaforo.licenze.map((l) => ({ valore: l.id, etichetta: l.etichetta })), attuale: st.v.licenza };
  throw new Error(`${COMPONENTE}: «${id}» non è una scelta`);
}

// ------------------------------------------------------------------ logica del setaccio (usata anche dalle spie)

/** Le regole di replies.py nell'ordine in cui vengono lette: «repo» = come le ha scritte l'autore; «scambiato» = le prime due invertite. */
export function regoleInOrdine(sc, ordine) {
  const r = voce(sc.setaccio, "regole", "scenario.setaccio");
  if (!ORDINI.includes(ordine)) throw new Error(`${COMPONENTE}: ordine «${ordine}»`);
  return ordine === "repo" ? [...r] : [r[1], r[0], ...r.slice(2)];
}
/** In quale cesto finisce un'etichetta: la prima regola il cui testo cercato sta DENTRO l'etichetta (come «in» di Python). */
export function cestoDi(sc, etichetta, ordine) {
  for (const r of regoleInOrdine(sc, ordine)) if (String(etichetta).includes(r.cerca)) return { cesto: r.cesto, regola: r.id };
  return { cesto: voce(sc.setaccio, "cesto_ignoto", "scenario.setaccio"), regola: null };
}
/** Conteggio per cesto di tutte le risposte: { cesto: [nomi] } (i cesti dello scenario più quello degli ignoti). */
export function smista(sc, ordine) {
  const out = Object.fromEntries([...sc.setaccio.cesti.map((c) => c.id), sc.setaccio.cesto_ignoto].map((c) => [c, []]));
  for (const c of sc.setaccio.contatti) out[cestoDi(sc, c.etichetta, ordine).cesto].push(c.nome);
  return out;
}
/** Il report come lo stampa il programma: «interested: 4 · not interested: 0 · call back: 1» (gli ignoti solo se ce ne sono). */
export function report(sc, ordine) {
  const s = smista(sc, ordine);
  return Object.entries(s).filter(([k, v]) => k !== sc.setaccio.cesto_ignoto || v.length).map(([k, v]) => `${k}: ${v.length}`).join(" · ");
}
/** Vero se, con quest'ordine, ogni risposta finisce nel cesto che la persona intendeva (campo «vero» del contatto). */
export function smistamentoGiusto(sc, ordine) {
  return sc.setaccio.contatti.every((c) => cestoDi(sc, c.etichetta, ordine).cesto === c.vero);
}

// ------------------------------------------------------------------ logica del log

/** La campagna che si vede adesso: con la chiave giusta, con la chiave scaduta e il ripiego, o scaduta dopo la correzione. */
export function corsaLog(sc, v) {
  if (v.chiave === null) return null;
  const k = v.chiave === "giusta" ? "giusta" : v.ripiego ? "scaduta" : "scaduta_corretta";
  return voce(sc.log.corse, k, "scenario.log.corse");
}
const righeErrore = (corsa) => voce(corsa, "n_errori", "scenario.log.corse");
const emailPiene = (corsa) => corsa.email.filter((e) => e.testo !== null).length;

// ------------------------------------------------------------------ esecuzione dei comandi (pura)

/**
 * Esegue un comando. Restituisce { stato, eventi, esito }: eventi = che cosa animare ({tipo, g}); esito = {classe:
 * ok|avviso|male, testo} per la finestra 4 (null dopo «ricomincia»). Lo stato di partenza non cambia.
 */
export function esegui(sc, stato, azione, iniziale) {
  if (azione === "ricomincia") return { stato: copia(iniziale), eventi: [], esito: null };
  if (!comandoAmmesso(sc, stato.formato, azione) || eScelta(stato.formato, azione)) throw new Error(`${COMPONENTE}: azione sconosciuta «${azione}» nel formato «${stato.formato}»`);
  const s = copia(stato);
  const v = s.v;
  const eventi = [];
  const D = sc[s.formato];
  const fine = (classe, k, val = {}) => ({ stato: s, eventi, esito: { classe, testo: riempi(T(sc, k), val) } });
  const dice = (classe, testo) => ({ stato: s, eventi, esito: { classe, testo } });
  const scrivi = (tipo, testi) => { for (const t of [].concat(testi)) v.terminale.push({ tipo, testo: t }); };

  if (s.formato === "clone") {
    if (azione === "clone") {
      if (v.clonato) return fine("avviso", "esito_clone_gia");
      scrivi("comando", `${D.prompt} ${D.riga_clone}`);
      scrivi("risposta", D.risposta_clone);
      v.clonato = true;
      eventi.push({ tipo: "entra", g: "pc" });
      return fine("ok", "esito_clone");
    }
    if (!v.clonato) return fine("avviso", "esito_prima_clona");
    if (azione === "status") {
      scrivi("comando", `${D.prompt_cartella} ${D.riga_status}`);
      scrivi("risposta", v.modificato ? D.risposta_status_modificato : D.risposta_status_pulito);
      return fine(v.modificato ? "avviso" : "ok", v.modificato ? "esito_status_modificato" : "esito_status_pulito");
    }
    if (v.modificato) return fine("avviso", "esito_modifica_gia");
    v.modificato = true;
    eventi.push({ tipo: "pulsa", g: "pc" });
    return fine("avviso", "esito_modifica");
  }

  if (s.formato === "mappa") {
    if (azione === "accendi") {
      v.accensioni += 1;
      v.pannello = "terminale";
      v.riga = -1;
      v.terminale = [{ tipo: "comando", testo: `${D.prompt} ${D.riga_accendi}` }, ...D.risposta_accendi.map((t, i, a) => ({ tipo: i === a.length - 1 ? "errore" : "risposta", testo: t }))];
      eventi.push({ tipo: "scuoti", g: "pannello" });
      return fine("male", "esito_accendi");
    }
    if (azione.startsWith("apri_")) {
      const id = azione.slice(5);
      const f = voce(D.file, id, "scenario.mappa.file");
      v.pannello = id;
      v.riga = -1;
      if (!v.letti.includes(id)) v.letti.push(id);
      eventi.push({ tipo: "entra", g: "pannello" });
      return dice("ok", f.esito);
    }
    const f = v.pannello && v.pannello !== "terminale" ? D.file[v.pannello] : null;
    if (!f) return fine("avviso", "esito_riga_niente");
    // dopo l'ultima riga si torna alla vista d'insieme del file (riga -1), con la sua nota
    v.riga = v.riga + 1 >= f.righe.length ? -1 : v.riga + 1;
    if (v.riga === -1) { eventi.push({ tipo: "entra", g: "pannello" }); return fine("avviso", "esito_riga_fine", { file: f.nome, nota: f.nota }); }
    const r = f.righe[v.riga];
    eventi.push({ tipo: "pulsa", g: "riga_attiva" });
    return fine("ok", "esito_riga", { k: v.riga + 1, n: f.righe.length, file: f.nome, riga: r.testo, spiega: r.spiega });
  }

  if (s.formato === "promesse") {
    const pid = azione.slice(6);
    const p = trova(D.elenco, pid, "scenario.promesse.elenco");
    if (!v.promesse.includes(pid)) throw new Error(`${COMPONENTE}: la promessa «${pid}» non è in questo passo`);
    if (v.rivelate.includes(pid)) return fine("avviso", "esito_gia_rivelata");
    if (!v.giudizi[pid]) return fine("avviso", "esito_prima_scegli", { n: p.numero });
    v.rivelate.push(pid);
    const giusto = v.giudizi[pid] === p.verita;
    eventi.push({ tipo: "entra", g: `lettura_${pid}` }, { tipo: "pulsa", g: `verdetto_${pid}` });
    return dice(giusto ? "ok" : "male", `${T(sc, giusto ? "giusto" : "sbagliato")} ${p.spiega}`);
  }

  if (s.formato === "setaccio") {
    if (azione === "smista") {
      v.smistato = true;
      v.seguito = null;
      sc.setaccio.contatti.forEach((c) => eventi.push({ tipo: "entra", g: `nome_${c.id}`, dopo: true }, { tipo: "pausa" }));
      eventi.push({ tipo: "pulsa", g: "report" });
      const ok = smistamentoGiusto(sc, v.ordine);
      return fine(ok ? "ok" : "male", ok ? "esito_smista_giusto" : "esito_smista_sbagliato", { report: report(sc, v.ordine) });
    }
    if (azione === "scambia") {
      v.ordine = v.ordine === "repo" ? "scambiato" : "repo";
      v.smistato = false;
      v.seguito = null;
      eventi.push({ tipo: "pulsa", g: "codice" });
      return fine("avviso", `esito_scambia_${v.ordine}`);
    }
    const c = trova(sc.setaccio.contatti, azione.slice(6), "scenario.setaccio.contatti");
    const r = cestoDi(sc, c.etichetta, v.ordine);
    v.seguito = c.id;
    eventi.push({ tipo: "pulsa", g: `regola_${r.regola}` }, { tipo: "pulsa", g: "lente" });
    const regola = r.regola ? trova(sc.setaccio.regole, r.regola, "scenario.setaccio.regole") : null;
    if (!regola) return fine("avviso", "esito_segui_ignoto", { nome: c.nome, etichetta: c.etichetta, cesto: r.cesto });
    return fine(r.cesto === c.vero ? "ok" : "male", r.cesto === c.vero ? "esito_segui_giusto" : "esito_segui_sbagliato", { nome: c.nome, etichetta: c.etichetta, regola: regola.nome, cerca: regola.cerca, cesto: r.cesto });
  }

  if (s.formato === "spie") {
    if (azione === "test_autore") {
      v.autore = "verde";
      scrivi("comando", D.titolo_autore);
      scrivi("ok", D.righe_autore);
      eventi.push({ tipo: "pulsa", g: "risultati" });
      return fine("avviso", "esito_autore");
    }
    if (azione === "test_nuovo") {
      const ottenuto = cestoDi(sc, D.caso.etichetta, v.ordine).cesto;
      const val = { etichetta: D.caso.etichetta, atteso: D.caso.atteso, ottenuto };
      scrivi("comando", D.titolo_nuovo);
      if (ottenuto === D.caso.atteso) {
        v.nuovo = "verde";
        v.spie.verde = true;
        v.spie.regressione = false;
        v.era_verde = true;
        scrivi("ok", D.righe_nuovo_verde.map((t) => riempi(t, val)));
        eventi.push({ tipo: "pulsa", g: "spia_verde" });
        return fine("ok", "esito_verde", val);
      }
      v.nuovo = "rosso";
      scrivi("errore", D.righe_nuovo_rosso.map((t) => riempi(t, val)));
      if (v.era_verde) {
        v.spie.regressione = true;
        eventi.push({ tipo: "scuoti", g: "spia_regressione" });
        return fine("male", "esito_regressione", val);
      }
      v.spie.rosso = true;
      eventi.push({ tipo: "pulsa", g: "spia_rosso" });
      return fine("male", "esito_rosso", val);
    }
    if (azione === "scambia") {
      if (v.ordine === "scambiato") return fine("avviso", "esito_correzione_gia");
      v.ordine = "scambiato";
      v.nuovo = null;
      v.spie.correzione = true;
      eventi.push({ tipo: "pulsa", g: "regole" }, { tipo: "pulsa", g: "spia_correzione" });
      return fine("avviso", "esito_correzione");
    }
    if (v.ordine === "repo") return fine("avviso", "esito_rimetti_gia");
    v.ordine = "repo";
    v.nuovo = null;
    eventi.push({ tipo: "scuoti", g: "regole" });
    return fine("avviso", "esito_rimetti");
  }

  if (s.formato === "log") {
    if (azione === "lancia_giusta" || azione === "lancia_scaduta") {
      v.chiave = azione === "lancia_giusta" ? "giusta" : "scaduta";
      v.email = false;
      v.prima = false;
      eventi.push({ tipo: "entra", g: "risposta" }, { tipo: "entra", g: "log" });
      if (v.chiave === "giusta") return fine("ok", "esito_giusta");
      return fine(v.ripiego ? "avviso" : "ok", v.ripiego ? "esito_scaduta" : "esito_scaduta_corretta");
    }
    if (azione === "correggi") {
      if (!v.ripiego) return fine("avviso", "esito_correggi_gia");
      v.ripiego = false;
      v.chiave = null;
      v.email = false;
      v.prima = false;
      return fine("avviso", "esito_correggi");
    }
    const corsa = corsaLog(sc, v);
    if (!corsa) return fine("avviso", "esito_prima_lancia");
    if (azione === "apri_email") {
      v.email = true;
      eventi.push({ tipo: "entra", g: "email" });
      const piene = emailPiene(corsa);
      return fine(piene === corsa.email.length && piene > 0 ? "ok" : corsa.email.length ? "male" : "ok", !corsa.email.length ? "esito_email_nessuna" : piene === corsa.email.length ? "esito_email_piene" : "esito_email_vuote", { n: corsa.email.length, piene });
    }
    const prima = corsa.log.find((r) => r.errore);
    if (!prima) return fine("ok", "esito_prima_nessuna");
    v.prima = true;
    eventi.push({ tipo: "pulsa", g: "log_prima" });
    return fine("male", "esito_prima", { riga: prima.testo, n: righeErrore(corsa) });
  }

  if (s.formato === "semaforo") {
    const a = trova(D.azioni, azione.slice(3), "scenario.semaforo.azioni");
    if (v.licenza === null) return fine("avviso", "esito_prima_licenza");
    if (!v.viste.includes(a.id)) v.viste.push(a.id);
    const e = voce(voce(D.esiti, v.licenza, "scenario.semaforo.esiti"), a.id, `scenario.semaforo.esiti.${v.licenza}`);
    eventi.push({ tipo: "pulsa", g: `riga_${a.id}` });
    return dice(classeColore(e.colore), e.testo);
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

/** Cambia una scelta della finestra 3 (giudizio su una promessa, licenza). */
export function scegli(sc, stato, scelta, valore) {
  const s = copia(stato);
  const v = s.v;
  if (s.formato === "promesse" && scelta.startsWith("giudica_")) {
    const pid = scelta.slice(8);
    const p = trova(sc.promesse.elenco, pid, "scenario.promesse.elenco");
    if (!["si", "no"].includes(valore)) throw new Error(`${COMPONENTE}: giudizio «${valore}»`);
    if (v.rivelate.includes(pid)) return { stato: s, eventi: [], esito: { classe: "avviso", testo: T(sc, "esito_gia_rivelata") } };
    v.giudizi[pid] = valore;
    return { stato: s, eventi: [{ tipo: "pulsa", g: `verdetto_${pid}` }], esito: { classe: "avviso", testo: riempi(T(sc, "esito_giudizio"), { n: p.numero, scelta: sc.comandi[scelta][valore], prova: voce(sc.comandi, `prova_${pid}`, "scenario.comandi").etichetta }) } };
  }
  if (s.formato === "semaforo" && scelta === "licenza") {
    const l = trova(sc.semaforo.licenze, valore, "scenario.semaforo.licenze");
    v.licenza = l.id;
    v.viste = [];
    return { stato: s, eventi: [{ tipo: "entra", g: "licenza" }], esito: { classe: "avviso", testo: l.esito } };
  }
  throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
}

const classeColore = (c) => { const m = { verde: "ok", giallo: "avviso", rosso: "male" }[c]; if (!m) throw new Error(`${COMPONENTE}: colore «${c}» (ammessi verde, giallo, rosso)`); return m; };
const ruoloColore = (c) => ({ verde: "ok", giallo: "azione", rosso: "errore" }[c]);

/** Contatori della finestra 4 («Adesso»): [{id, etichetta, valore}]. */
export function riepilogo(sc, stato) {
  const v = stato.v;
  const E = sc.etichette;
  const r = (id, valore) => ({ id, etichetta: voce(E, `rie_${id}`, "scenario.etichette"), valore: String(valore) });
  if (stato.formato === "clone") return [r("file_github", sc.clone.n_file), r("file_computer", v.clonato ? sc.clone.n_file : 0), r("commit_copiati", v.clonato ? sc.clone.n_commit : 0), r("file_modificati", v.modificato ? 1 : 0)];
  if (stato.formato === "mappa") return [r("accensioni", v.accensioni), r("file_letti", v.letti.length)];
  if (stato.formato === "promesse") return [r("giudicate", Object.keys(v.giudizi).length), r("rivelate", v.rivelate.length), r("azzeccate", v.rivelate.filter((p) => v.giudizi[p] === trova(sc.promesse.elenco, p, "promesse").verita).length)];
  if (stato.formato === "setaccio") {
    const s = smista(sc, v.ordine);
    return [r("ordine", E[`ordine_${v.ordine}`]), ...sc.setaccio.cesti.map((c) => ({ id: `cesto_${c.id}`, etichetta: c.id, valore: v.smistato ? String(s[c.id].length) : E.non_ancora }))];
  }
  if (stato.formato === "spie") return [r("ordine", E[`ordine_${v.ordine}`]), r("test_autore", E[`esito_test_${v.autore}`]), r("test_nuovo", E[`esito_test_${v.nuovo}`])];
  if (stato.formato === "log") {
    const c = corsaLog(sc, v);
    return [r("spedite", c ? c.spedite_dichiarate : E.non_ancora), r("con_testo", c ? emailPiene(c) : E.non_ancora), r("righe_errore", c ? righeErrore(c) : E.non_ancora)];
  }
  if (stato.formato === "semaforo") {
    const es = v.licenza ? v.viste.map((a) => sc.semaforo.esiti[v.licenza][a].colore) : [];
    return ["verde", "giallo", "rosso"].map((c) => r(`colore_${c}`, es.filter((x) => x === c).length));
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
    P, C,
    rett(b, o = {}) { P.push({ t: "r", x: b.x, y: b.y, w: b.w, h: b.h, rx: o.rx ?? 10, fill: o.fill ?? C("carta"), stroke: o.stroke ?? C("linea"), sw: o.sw ?? 1.5, dash: o.dash || null, g: o.g || null }); },
    cerchio(cx, cy, r, o = {}) { P.push({ t: "c", cx, cy, r, fill: o.fill ?? C("neutro", "chiaro"), stroke: o.stroke ?? C("neutro"), sw: o.sw ?? 2, g: o.g || null }); },
    linea(x1, y1, x2, y2, o = {}) { P.push({ t: "l", x1, y1, x2, y2, stroke: o.stroke ?? C("linea"), sw: o.sw ?? 2, g: o.g || null }); },
    /** Scrive `testo` da (x, y) entro w unità; restituisce la y della riga successiva. dentro = riquadro di contenimento. */
    testo(dentro, x, y, testo, o = {}) {
      const px = o.px || PX.testo;
      const grassetto = (o.peso || 500) >= 700;
      const w = o.w ?? (o.ancora === "middle" ? dentro.w - 16 : o.ancora === "end" ? x - dentro.x - 8 : dentro.x + dentro.w - x - 8);
      const righe = o.mono ? aCapoMono(testo, w, px) : kit.aCapoPx(testo, px, w, { grassetto });
      P.push({ t: "x", x, y, righe, px, peso: o.peso || 500, colore: o.colore || C("inchiostro"), ancora: o.ancora || "start", mono: !!o.mono, g: o.g || null, w, dentro, id: o.id || null });
      return y + righe.length * px * INTER;
    },
    /** Una riga fatta di pezzi con colori diversi (monospazio): per mostrare un testo dentro un altro. */
    pezzi(dentro, x, y, pezzi, o = {}) {
      P.push({ t: "p", x, y, pezzi, px: PX.mono, g: o.g || null, dentro, w: dentro.x + dentro.w - x - 8 });
      return y + RIGA;
    },
    /** Carta con fascia del titolo; restituisce la y della prima riga di contenuto. */
    carta(b, titolo, o = {}) {
      const ruolo = o.ruolo || "azione";
      this.rett(b, { g: o.g, stroke: o.bordo || C("linea"), fill: o.fill, sw: o.sw });
      // un titolo che va a capo allunga la fascia e sposta in giù il contenuto (prima ci si scriveva sopra)
      const fascia = { t: "r", x: b.x, y: b.y, w: b.w, h: TESTATA, rx: 10, fill: C(ruolo, "chiaro"), stroke: "none", sw: 0, dash: null, g: o.g || null };
      P.push(fascia);
      const fine = this.testo(b, b.x + 10, b.y + 18, titolo, { peso: 800, colore: C(ruolo, "testo"), g: o.g, mono: o.mono, id: "titolo_carta" });
      const inPiu = fine - (b.y + 18) - RIGA; // 0 con un titolo di una riga
      fascia.h = TESTATA + inPiu;
      return b.y + TESTATA + 18 + inPiu;
    },
    /** Riquadro scuro del terminale con le ultime righe che ci stanno; tipi: comando, risposta, errore, ok. */
    terminale(b, titolo, righe, vuoto, o = {}) {
      this.rett(b, { fill: C("inchiostro"), stroke: C("inchiostro"), g: o.g });
      this.testo(b, b.x + 12, b.y + 20, titolo, { peso: 700, colore: C("linea"), g: o.g });
      const max = Math.floor((b.h - 34) / RIGA);
      const tutte = righe.flatMap((r) => aCapoMono(r.testo, b.w - 24).map((t) => ({ tipo: r.tipo, testo: t, primo: r.primo })));
      const vis = o.daInizio ? tutte.slice(0, max) : tutte.slice(-max);
      if (!vis.length && vuoto) this.testo(b, b.x + 12, b.y + 44, vuoto, { mono: true, colore: C("carta"), g: o.g });
      vis.forEach((r, i) => {
        const colore = r.tipo === "comando" ? C("carta") : r.tipo === "errore" ? C("errore", "chiaro") : r.tipo === "ok" ? C("ok", "chiaro") : r.tipo === "nota" ? C("azione", "chiaro") : C("linea");
        if (r.primo) this.rett({ x: b.x + 6, y: b.y + 30 + i * RIGA, w: b.w - 12, h: RIGA }, { rx: 4, fill: C("errore", "testo"), stroke: "none", sw: 0, g: "log_prima" });
        this.testo(b, b.x + 12, b.y + 44 + i * RIGA, r.testo, { mono: true, colore: r.primo ? C("carta") : colore, peso: r.tipo === "comando" || r.primo ? 700 : 500, g: r.primo ? "log_prima" : o.g });
      });
    },
  };
}

function pianoClone(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.clone, C = A.C;
  const gh = { x: 16, y: 40, w: 262, h: 176 }, pc = { x: 322, y: 40, w: 262, h: 176 }, term = { x: 16, y: 228, w: 568, h: 204 };
  let y = A.carta(gh, E.github, { ruolo: "agente" });
  y = A.testo(gh, gh.x + 12, y + 4, D.repo, { mono: true, peso: 700 });
  y = A.testo(gh, gh.x + 12, y + 4, E.autore, { colore: C("tenue") });
  y = A.testo(gh, gh.x + 12, y + 4, riempi(E.n_file, { n: D.n_file }), {});
  A.testo(gh, gh.x + 12, y, riempi(E.n_commit, { n: D.n_commit }), {});
  if (v.clonato) {
    A.linea(gh.x + gh.w + 6, 128, pc.x - 12, 128, { stroke: C("ok"), sw: 3 });
    A.linea(pc.x - 18, 121, pc.x - 8, 128, { stroke: C("ok"), sw: 3 });
    A.linea(pc.x - 18, 135, pc.x - 8, 128, { stroke: C("ok"), sw: 3 });
    y = A.carta(pc, E.tuo_computer, { ruolo: "ok", g: "pc" });
    y = A.testo(pc, pc.x + 12, y + 4, D.cartella, { mono: true, peso: 700, g: "pc" });
    y = A.testo(pc, pc.x + 12, y + 4, E.copia_identica, { colore: C("tenue"), g: "pc" });
    y = A.testo(pc, pc.x + 12, y + 4, riempi(E.n_file, { n: D.n_file }), { g: "pc" });
    y = A.testo(pc, pc.x + 12, y, riempi(E.n_commit, { n: D.n_commit }), { g: "pc" });
    if (v.modificato) A.testo(pc, pc.x + 12, y, E.file_modificato, { peso: 700, colore: C("avviso", "testo"), g: "pc" });
  } else {
    A.rett(pc, { fill: "none", dash: "6 5", sw: 2 });
    A.testo(pc, pc.x + pc.w / 2, pc.y + 26, E.tuo_computer, { ancora: "middle", peso: 800, colore: C("tenue") });
    A.testo(pc, pc.x + pc.w / 2, pc.y + pc.h / 2 + 6, E.nessuna_copia, { ancora: "middle", colore: C("tenue") });
  }
  A.terminale(term, E.terminale, v.terminale, v.clonato ? D.prompt_cartella : D.prompt);
}

function pianoMappa(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.mappa, C = A.C;
  const aperto = v.pannello && v.pannello !== "terminale" ? D.file[v.pannello] : null;
  D.zone.forEach((z, i) => {
    const b = { x: 16 + (i % 2) * 288, y: 40 + Math.floor(i / 2) * 104, w: 280, h: 98 };
    const attiva = aperto && aperto.zona === z.id;
    A.rett(b, { stroke: attiva ? C("azione") : C("linea"), sw: attiva ? 3 : 1.5, fill: attiva ? C("azione", "chiaro") : C("carta") });
    let y = A.testo(b, b.x + 10, b.y + 20, z.titolo, { peso: 800, colore: C("agente", "testo") });
    y = A.testo(b, b.x + 10, y, z.sotto, { colore: C("tenue") });
    // i nomi dei file scorrono su più righe; quello aperto è evidenziato
    let x = b.x + 10;
    for (const nome of z.file) {
      const w = nome.length * PX.mono * MONO;
      if (x + w > b.x + b.w - 8 && x > b.x + 10) { x = b.x + 10; y += RIGA; }
      const eAperto = aperto && aperto.nome === nome;
      A.testo(b, x, y, nome, { mono: true, w: w + 2, peso: eAperto ? 800 : 500, colore: eAperto ? C("azione", "testo") : C("inchiostro") });
      x += w + PX.mono * MONO * 2;
    }
  });
  const p = { x: 16, y: 248, w: 568, h: 184 };
  if (v.pannello === "terminale") { A.terminale(p, E.terminale, v.terminale, D.prompt, { g: "pannello" }); return; }
  if (!aperto) {
    A.rett(p, { fill: "none", dash: "6 5", sw: 2, g: "pannello" });
    A.testo(p, p.x + p.w / 2, p.y + p.h / 2, E.pannello_vuoto, { ancora: "middle", colore: C("tenue"), g: "pannello" });
    return;
  }
  let y = A.carta(p, aperto.titolo, { g: "pannello", mono: false });
  aperto.righe.forEach((r, i) => {
    const attiva = i === v.riga;
    const n = aCapoMono(r.testo, p.w - 24).length;
    if (attiva) A.rett({ x: p.x + 6, y: y - 14, w: p.w - 12, h: n * RIGA + 2 }, { rx: 4, fill: C("azione", "chiaro"), stroke: C("azione"), sw: 1, g: "riga_attiva" });
    y = A.testo(p, p.x + 12, y, r.testo, { mono: true, peso: attiva ? 700 : 500, g: attiva ? "riga_attiva" : "pannello" });
  });
  const sotto = v.riga >= 0 ? aperto.righe[v.riga].spiega : aperto.nota;
  A.testo(p, p.x + 12, y + 6, sotto, { colore: v.riga >= 0 ? C("azione", "testo") : C("avviso", "testo"), peso: 700, g: "pannello" });
}

function pianoPromesse(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.promesse, C = A.C;
  const n = v.promesse.length;
  const h = (392 - 8 * (n - 1)) / n;
  v.promesse.forEach((pid, i) => {
    const p = trova(D.elenco, pid, "scenario.promesse.elenco");
    const rivelata = v.rivelate.includes(pid);
    // una promessa sola: più spazio alla prova; con due la carta della prova è larga quanto basta perché la riga più
    // lunga di settings.py (34 caratteri) non vada a capo
    const ws = n === 1 ? 190 : 240;
    const sx = { x: 16, y: 40 + i * (h + 8), w: ws, h }, dx = { x: 16 + ws + 8, y: 40 + i * (h + 8), w: 568 - ws - 8, h };
    let y = A.carta(sx, riempi(E.promessa_n, { n: p.numero }), { ruolo: "agente" });
    y = A.testo(sx, sx.x + 10, y, p.testo, { peso: 700 });
    A.testo(sx, sx.x + 10, y + 2, p.traduzione, { colore: C("tenue") });
    const g = `verdetto_${pid}`;
    const giudizio = v.giudizi[pid];
    // con una promessa sola la carta è stretta e alta: il verdetto può andare a capo (4 righe riservate in fondo)
    const yv = sx.y + sx.h - 12 - (n === 1 ? 3 : 1) * RIGA;
    const yv2 = A.testo(sx, sx.x + 10, yv, giudizio ? riempi(E.tu_dici, { scelta: sc.comandi[`giudica_${pid}`][giudizio] }) : E.tu_non_hai_scelto, { colore: C("tenue"), g });
    if (rivelata) A.testo(sx, sx.x + 10, yv2, E[`verita_${p.verita}`], { peso: 800, colore: C(p.verita === "si" ? "ok" : "errore", "testo"), g });
    y = A.carta(dx, p.prova.titolo, { ruolo: "dato" });
    for (const r of p.prova.righe) {
      const segnata = rivelata && r.chiave;
      const y0 = y;
      y = A.testo(dx, dx.x + 10, y, r.testo, { mono: !!r.mono, peso: segnata ? 800 : 500, colore: segnata ? C(p.verita === "si" ? "ok" : "errore", "testo") : C("inchiostro") });
      if (r.sotto) y = A.testo(dx, dx.x + 10, y, r.sotto, { colore: C("tenue") });
      if (segnata) A.rett({ x: dx.x + 3, y: y0 - 13, w: 4, h: y - y0 }, { rx: 2, fill: C(p.verita === "si" ? "ok" : "errore"), stroke: "none", sw: 0 });
    }
    if (rivelata) A.testo(dx, dx.x + 10, y + 4, p.prova.lettura, { peso: 700, colore: C(p.verita === "si" ? "ok" : "errore", "testo"), g: `lettura_${pid}` });
    else A.testo(dx, dx.x + 10, y + 4, E.prova_coperta, { colore: C("tenue"), g: `lettura_${pid}` });
  });
}

function pianoSetaccio(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.setaccio, C = A.C;
  // margini di 8 unità (non 16): alla carta delle risposte servono 272 unità perché il nome più lungo e l'etichetta
  // più lunga («not interested», a spaziatura fissa) stiano sulla stessa riga senza toccarsi né andare a capo
  const X0 = 8, LARGO = 584;
  const cod = { x: X0, y: 40, w: 304, h: 212 }, con = { x: X0 + 312, y: 40, w: LARGO - 312, h: 212 };
  const W_ETICHETTA = 122, W_NOME = con.w - 24 - 8 - W_ETICHETTA;
  const regole = regoleInOrdine(sc, v.ordine);
  const seguito = v.seguito ? trova(D.contatti, v.seguito, "contatti") : null;
  const presa = seguito ? cestoDi(sc, seguito.etichetta, v.ordine).regola : null;
  let y = A.carta(cod, E.file_regole, { g: "codice", mono: false, ruolo: v.ordine === "repo" ? "azione" : "ok" });
  regole.slice(0, 2).forEach((r, i) => {
    const g = `regola_${r.id}`;
    const attiva = presa === r.id;
    const h = 4 * RIGA + 2;
    A.rett({ x: cod.x + 6, y: y - 14, w: cod.w - 12, h }, { rx: 6, fill: attiva ? C("azione", "chiaro") : C("fondo"), stroke: attiva ? C("azione") : C("linea"), sw: attiva ? 2 : 1, g });
    A.testo(cod, cod.x + 12, y, riempi(D.codice[i === 0 ? "primo" : "dopo"], { cerca: r.cerca }), { mono: true, g });
    A.testo(cod, cod.x + 12, y + RIGA, riempi(D.codice.esito, { cesto: r.cesto }), { mono: true, g });
    A.testo(cod, cod.x + 12, y + 2 * RIGA, riempi(E.regola_in_italiano, { nome: r.nome, cerca: r.cerca, cesto: r.cesto }), { colore: C("agente", "testo"), peso: 700, g });
    y += h + 6;
  });

  y = A.carta(con, E.risposte, { ruolo: "dato" });
  const s = smista(sc, v.ordine);
  for (const c of D.contatti) {
    const attivo = v.seguito === c.id;
    if (attivo) A.rett({ x: con.x + 4, y: y - 15, w: con.w - 8, h: RIGA + 12 }, { rx: 6, fill: C("azione", "chiaro"), stroke: C("azione"), sw: 1.5 });
    const cesto = cestoDi(sc, c.etichetta, v.ordine).cesto;
    const def = D.cesti.find((k) => k.id === cesto);
    A.cerchio(con.x + 14, y - 5, 5, v.smistato && def ? { fill: C(def.ruolo), stroke: C("carta"), sw: 1 } : { fill: C("carta"), stroke: C("linea"), sw: 1.5 });
    // il contatto seguito si riconosce dal riquadro: il grassetto allargherebbe il nome fino all'etichetta
    A.testo(con, con.x + 24, y, c.nome, { w: W_NOME });
    A.testo(con, con.x + con.w - 8, y, c.etichetta, { mono: true, ancora: "end", w: W_ETICHETTA, colore: C("dato", "testo") });
    y += RIGA + 12;
  }

  const wc = (LARGO - 8 * (D.cesti.length - 1)) / D.cesti.length;
  D.cesti.forEach((k, i) => {
    const b = { x: X0 + i * (wc + 8), y: 258, w: wc, h: 114 };
    A.rett(b, { stroke: C(k.ruolo), sw: 2, fill: C(k.ruolo, "chiaro"), g: `cesto_${k.id}` });
    A.testo(b, b.x + 10, b.y + 20, k.id, { mono: true, peso: 800, colore: C(k.ruolo, "testo"), w: b.w - 50 });
    A.testo(b, b.x + b.w - 10, b.y + 20, v.smistato ? String(s[k.id].length) : E.non_ancora, { ancora: "end", w: 30, peso: 800, px: PX.titolo, colore: C(k.ruolo, "testo") });
    A.testo(b, b.x + 10, b.y + 38, k.sotto, { colore: C("tenue") });
    if (v.smistato) D.contatti.filter((c) => cestoDi(sc, c.etichetta, v.ordine).cesto === k.id).forEach((c, j) => {
      A.testo(b, b.x + 10, b.y + 56 + j * RIGA, c.nome, { g: `nome_${c.id}`, peso: c.vero === k.id ? 500 : 800, colore: c.vero === k.id ? C("inchiostro") : C("errore", "testo") });
    });
  });
  const piede = { x: X0, y: 378, w: LARGO, h: 54 };
  if (seguito) {
    const regola = presa ? trova(D.regole, presa, "regole") : null;
    A.rett(piede, { stroke: C("azione"), sw: 2, g: "lente" });
    const i0 = regola ? seguito.etichetta.indexOf(regola.cerca) : -1;
    const pezzi = [{ testo: `${seguito.nome}: `, colore: C("inchiostro"), peso: 500 }];
    if (i0 >= 0) pezzi.push({ testo: seguito.etichetta.slice(0, i0), colore: C("tenue"), peso: 500 }, { testo: regola.cerca, colore: C("errore", "testo"), peso: 800 }, { testo: seguito.etichetta.slice(i0 + regola.cerca.length), colore: C("tenue"), peso: 500 });
    else pezzi.push({ testo: seguito.etichetta, colore: C("tenue"), peso: 500 });
    A.pezzi(piede, piede.x + 12, piede.y + 22, pezzi, { g: "lente" });
    A.testo(piede, piede.x + 12, piede.y + 22 + RIGA, regola ? riempi(E.lente_sotto, { regola: regola.nome, cerca: regola.cerca, cesto: regola.cesto }) : E.lente_ignoto, { colore: C("azione", "testo"), peso: 700, g: "lente" });
  } else {
    A.rett(piede, { g: "report" });
    A.testo(piede, piede.x + 12, piede.y + 22, E.report_titolo, { colore: C("tenue"), g: "report" });
    A.testo(piede, piede.x + 12, piede.y + 22 + RIGA, v.smistato ? report(sc, v.ordine) : E.report_vuoto, { mono: v.smistato, peso: v.smistato ? 800 : 500, colore: v.smistato ? C(smistamentoGiusto(sc, v.ordine) ? "ok" : "errore", "testo") : C("tenue"), g: "report" });
  }
}

function pianoSpie(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.spie, C = A.C;
  const fascia = { x: 16, y: 40, w: 568, h: 86 };
  A.rett(fascia, {});
  const spie = [["rosso", "errore"], ["correzione", "azione"], ["verde", "ok"], ["regressione", "avviso"]];
  spie.forEach(([id, ruolo], i) => {
    const cx = fascia.x + 71 + i * 142;
    const accesa = v.spie[id];
    const g = `spia_${id}`;
    A.cerchio(cx, fascia.y + 30, 15, { fill: accesa ? C(ruolo) : C("neutro", "chiaro"), stroke: accesa ? C(ruolo, "testo") : C("neutro"), sw: 2.5, g });
    A.testo({ x: cx - 71, y: fascia.y, w: 142, h: fascia.h }, cx, fascia.y + 68, E[`spia_${id}`], { ancora: "middle", w: 134, peso: accesa ? 800 : 500, colore: accesa ? C(ruolo, "testo") : C("tenue"), g });
  });
  const test = { x: 16, y: 134, w: 336, h: 146 }, reg = { x: 360, y: 134, w: 224, h: 146 }, ris = { x: 16, y: 288, w: 568, h: 144 };
  let y = A.carta(test, E.test_nuovo, { ruolo: "ragiona" });
  y = A.testo(test, test.x + 10, y, D.riga_test, { mono: true });
  A.testo(test, test.x + 10, y + 4, D.riga_test_italiano, { colore: C("ragiona", "testo"), peso: 700 });
  const giusto = v.ordine === "scambiato";
  y = A.carta(reg, E.regole_adesso, { ruolo: giusto ? "ok" : "azione", g: "regole" });
  regoleInOrdine(sc, v.ordine).slice(0, 2).forEach((r, i) => { y = A.testo(reg, reg.x + 10, y, riempi(E.regola_posto, { k: i + 1, nome: r.nome, cerca: r.cerca }), { g: "regole" }); });
  A.testo(reg, reg.x + 10, y + 4, E[`ordine_${v.ordine}`], { peso: 800, colore: C(giusto ? "ok" : "errore", "testo"), g: "regole" });
  A.terminale(ris, E.risultati, v.terminale, E.risultati_vuoto, { g: "risultati" });
}

function pianoLog(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, C = A.C;
  const corsa = corsaLog(sc, v);
  const ris = { x: 16, y: 40, w: 268, h: 140 }, em = { x: 292, y: 40, w: 292, h: 140 }, log = { x: 16, y: 188, w: 568, h: 244 };
  let y = A.carta(ris, E.risposta_servizio, { ruolo: "dato", g: "risposta" });
  if (!corsa) A.testo(ris, ris.x + 10, y, E.nessuna_campagna, { colore: C("tenue"), g: "risposta" });
  else for (const r of corsa.risposta) y = A.testo(ris, ris.x + 10, y, r.testo, { mono: true, peso: r.errore ? 800 : 500, colore: r.errore ? C("errore", "testo") : C("inchiostro"), g: "risposta" });
  y = A.carta(em, E.email_scritte, { ruolo: "ragiona", g: "email" });
  if (!corsa) A.testo(em, em.x + 10, y, E.nessuna_campagna, { colore: C("tenue"), g: "email" });
  else if (!v.email) A.testo(em, em.x + 10, y, riempi(E.email_chiuse, { n: corsa.email.length }), { colore: C("tenue"), g: "email" });
  else if (!corsa.email.length) A.testo(em, em.x + 10, y, E.email_zero, { peso: 700, g: "email" });
  else for (const e of corsa.email) {
    A.testo(em, em.x + 10, y, e.nome, { w: 118, g: "email" });
    A.testo(em, em.x + 134, y, e.testo === null ? E.file_vuoto : e.testo, { w: 150, peso: e.testo === null ? 800 : 500, colore: e.testo === null ? C("errore", "testo") : C("tenue"), g: "email" });
    y += RIGA;
  }
  let visto = false;
  const righe = corsa ? corsa.log.map((r) => {
    const primo = v.prima && !!r.errore && !visto;
    if (r.errore) visto = true;
    return { tipo: r.taglio ? "nota" : r.errore ? "errore" : "risposta", testo: r.testo, primo };
  }) : [];
  A.terminale(log, E.log, righe, E.log_vuoto, { g: "log", daInizio: true });
}

function pianoSemaforo(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.semaforo, C = A.C;
  const testa = { x: 16, y: 40, w: 568, h: 76 };
  const l = v.licenza ? trova(D.licenze, v.licenza, "licenze") : null;
  A.rett(testa, { stroke: C("agente"), sw: 2, g: "licenza" });
  let y = A.testo(testa, testa.x + 12, testa.y + 22, l ? riempi(E.licenza_scelta, { nome: l.etichetta }) : E.licenza_nessuna_scelta, { peso: 800, px: PX.titolo, colore: C("agente", "testo"), g: "licenza" });
  if (l) A.testo(testa, testa.x + 12, y, l.sotto, { colore: C("tenue"), g: "licenza" });
  D.azioni.forEach((a, i) => {
    const b = { x: 16, y: 124 + i * 70, w: 568, h: 64 };
    const g = `riga_${a.id}`;
    const vista = l && v.viste.includes(a.id);
    const e = vista ? D.esiti[l.id][a.id] : null;
    const ruolo = e ? ruoloColore(e.colore) : "neutro";
    classeColore(e ? e.colore : "verde");
    A.rett(b, { stroke: e ? C(ruolo) : C("linea"), sw: e ? 2 : 1.5, fill: e ? C(ruolo, "chiaro") : C("carta"), g });
    A.cerchio(b.x + 28, b.y + 32, 15, { fill: e ? C(ruolo) : C("neutro", "chiaro"), stroke: e ? C(ruolo, "testo") : C("neutro"), sw: 2.5, g });
    A.testo(b, b.x + 56, b.y + 20, e ? `${a.etichetta}: ${E[`colore_${e.colore}`]}` : a.etichetta, { peso: 800, colore: e ? C(ruolo, "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 56, b.y + 20 + RIGA, e ? e.testo : E.premi_azione, { colore: e ? C("inchiostro") : C("tenue"), g });
  });
  A.testo({ x: 16, y: 404, w: 568, h: 30 }, 300, 424, E.legenda_colori, { ancora: "middle", colore: C("tenue") });
}

function pianoCasi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.casi, C = A.C;
  const caso = trova(D.elenco, v.casi[v.indice], "casi");
  const testa = { x: 16, y: 40, w: 568, h: 140 };
  let y = A.carta(testa, riempi(E.caso_n, { k: v.indice + 1, n: v.casi.length }), { ruolo: "agente", g: "caso" });
  y = A.testo(testa, testa.x + 12, y + 2, caso.sintomo, { peso: 800, px: PX.titolo, g: "caso" });
  A.testo(testa, testa.x + 12, y + 2, caso.domanda, { colore: C("tenue"), g: "caso" });
  const wt = (568 - 16) / 3;
  D.luoghi.forEach((l, i) => {
    const b = { x: 16 + (i % 3) * (wt + 8), y: 188 + Math.floor(i / 3) * 124, w: wt, h: 116 };
    const g = `luogo_${l.id}`;
    const scelta = v.scelta === l.id;
    const ruolo = scelta ? (v.controllato ? "ok" : "azione") : "neutro";
    A.rett(b, { stroke: scelta ? C(ruolo) : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C(ruolo, "chiaro") : C("carta"), g });
    const yy = A.testo(b, b.x + 10, b.y + 24, l.etichetta, { peso: 800, colore: scelta ? C(ruolo, "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 10, yy + 2, l.sotto, { colore: C("tenue"), g });
  });
}

const PIANI = { clone: pianoClone, mappa: pianoMappa, promesse: pianoPromesse, setaccio: pianoSetaccio, spie: pianoSpie, log: pianoLog, semaforo: pianoSemaforo, casi: pianoCasi };

/** Il piano della scena per uno stato: elenco di forme e testi (già a capo) in unità di viewBox. */
export function pianoScena(sc, stato, kit) {
  const A = tela(kit);
  A.testo({ x: 8, y: 4, w: 584, h: 30 }, 16, 26, E_(sc, `titolo_scena_${stato.formato}`), { peso: 800, px: PX.titolo, colore: kit.C("tenue"), id: "titolo_scena" });
  PIANI[stato.formato](sc, stato, kit, A);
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
  const C = kit.C;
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
    if (p.t === "c") return s_("circle", { cx: p.cx, cy: p.cy, r: p.r, fill: p.fill, stroke: p.stroke, "stroke-width": p.sw });
    if (p.t === "l") return s_("line", { x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, stroke: p.stroke, "stroke-width": p.sw, "stroke-linecap": "round" });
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
    if (nota) figli.push(h("p", { class: "br-nota" }, nota));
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
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}${def.mono ? " br-mono" : ""}`, onclick: () => premi(id) }, def.etichetta));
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
      if (ev.tipo === "pausa") { if (!(await R.attendi(pausa))) return; continue; }
      const n = nodi[ev.g];
      if (!n) continue;
      let ok = true;
      if (ev.tipo === "entra") ok = await R.anima(n, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
      else if (ev.tipo === "pulsa") ok = await R.pulsa(n, { scala: 1.04 });
      else if (ev.tipo === "scuoti") ok = await R.scuoti(n);
      else throw new Error(`${COMPONENTE}: evento sconosciuto «${ev.tipo}»`);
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
