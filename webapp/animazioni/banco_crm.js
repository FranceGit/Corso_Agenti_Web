// Lezioni del NUCLEO di O3 «Dentro un CRM enterprise» (lotto 1, PO3.N1…PO3.N7), con il kit delle animazioni
// (contesto.kit). Un solo banco per il modulo: il CRM aziendale (inventato per il corso) in cui deve entrare l'agente
// di campagne-crm, visto da sei lati. Ogni scheda sceglie nello scenario il «formato» della scena:
//   mappa      le parti del CRM e le entità che ognuna conserva; una persona seguita da una parte all'altra
//   documento  l'indice del documento di progetto: in quale capitolo sta la risposta? (rivelazione a comando)
//   schema     lo schema del lead riga per riga, il lead che si può guastare, il controllo; con la vista «strade»
//              il lead parte verso il CRM dalla pagina o direttamente dal programma e il server risponde col codice
//   ingressi   tre utenti con cui l'agente può entrare; lo storico delle azioni dice a nome di chi
//   permessi   i permessi di partenza, quelli che il compito usa, l'agente che sbaglia
//   avvisi     l'evento dal CRM al webhook dell'agente, la risposta che si perde, lo stesso avviso due volte
// (La scheda PO3.N8 usa il formato «casi» di banco_repo, senza codice nuovo.)
// La scena è un «piano» calcolato da una funzione pura (pianoScena): elenco di rettangoli, cerchi, linee e testi già
// andati a capo, ciascuno con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni comando).
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_crm";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta

export const FORMATI = ["mappa", "documento", "schema", "ingressi", "permessi", "avvisi"];
const CHIAVI_V = {
  mappa: ["aperta", "viste", "seguito"],
  documento: ["domande", "domanda", "scelta", "rivelate", "giuste"],
  schema: ["vista", "riga", "modifiche", "controllato", "strada", "invio", "salvato"],
  ingressi: ["utente", "storico"],
  permessi: ["concessi", "eseguito", "cancellato", "ultimo"],
  avvisi: ["riga", "perdi", "ricorda", "fatto"],
};
const AZIONI_FISSE = {
  mappa: ["segui"],
  documento: ["mostra"],
  schema: ["riga_dopo", "ripristina", "controlla", "manda"],
  ingressi: ["esegui"],
  permessi: ["esegui", "sbaglia", "togli"],
  avvisi: ["sposta", "riga_dopo", "perdi", "ricorda"],
};
const PREFISSI = { mappa: ["apri_"], documento: ["dom_", "cap_"], schema: ["mod_"], ingressi: ["entra_"] };
const SCELTE = { schema: ["strada"] };
const VISTE_SCHEMA = ["controllo", "strade"];
const GIUDIZI = ["ok", "avviso", "male"];
const ULTIMI = [null, "compito_ok", "compito_vietato", "cancellato", "vietato"];

const STILE = `
.lz-${COMPONENTE} .bc-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bc-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .bc-gruppo .btn.bc-mono { font-family: var(--mono, monospace); font-size: .82rem; }
.lz-${COMPONENTE} .bc-gruppo .btn.bc-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .bc-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
.lz-${COMPONENTE} .bc-riepilogo { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .bc-riepilogo div { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .bc-riepilogo div.cambiato { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .bc-riepilogo b { font-variant-numeric: tabular-nums; text-align: right; }
.lz-${COMPONENTE} .bc-attesa { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .bc-nota { font-size: 13px; color: var(--ka-tenue); margin: 8px 0 0; }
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

/** Tutti gli id di comando ammessi per un formato (fissi, con prefisso, scelte), letti dallo scenario. */
function comandoAmmesso(formato, id) {
  if (AZIONI_FISSE[formato].includes(id) || (SCELTE[formato] || []).includes(id)) return true;
  return (PREFISSI[formato] || []).some((p) => id.startsWith(p) && id.length > p.length);
}
/** I comandi che nella finestra 3 sono una scelta fra opzioni (non un bottone). */
export function eScelta(formato, id) {
  return (SCELTE[formato] || []).includes(id);
}
const lista = (x, dove) => { if (!Array.isArray(x)) throw new Error(`${COMPONENTE}: ${dove} deve essere un elenco`); return x; };

/** Controlla uno stato_animazione: chiavi esatte, formato noto, comandi ammessi e presenti nello scenario. */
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
    const def = voce(sc.comandi, c, "scenario.comandi");
    voce(def, "etichetta", `scenario.comandi.${c}`);
    if (eScelta(st.formato, c)) opzioniScelta(sc, st, c);
  }
  const conPrefisso = (p) => st.comandi.filter((x) => x.startsWith(p)).map((x) => x.slice(p.length));
  if (st.formato === "mappa") {
    if (v.aperta !== null) trova(D.parti, v.aperta, "scenario.mappa.parti");
    for (const p of [...lista(v.viste, "v.viste"), ...conPrefisso("apri_")]) trova(D.parti, p, "scenario.mappa.parti");
    for (const r of D.percorso.righe) trova(D.parti, r.parte, "scenario.mappa.parti");
    for (const p of D.parti) for (const l of p.legge) trova(D.parti, l, "scenario.mappa.parti");
  }
  if (st.formato === "documento") {
    if (!lista(v.domande, "v.domande").length) throw new Error(`${COMPONENTE}: passo «documento» senza domande`);
    for (const q of [...v.domande, ...v.rivelate, ...v.giuste, ...conPrefisso("dom_")]) trova(D.domande, q, "scenario.documento.domande");
    if (v.domanda !== null && !v.domande.includes(v.domanda)) throw new Error(`${COMPONENTE}: la domanda «${v.domanda}» non è in questo passo`);
    for (const c of conPrefisso("cap_")) trova(D.capitoli, c, "scenario.documento.capitoli");
    if (v.scelta !== null) trova(D.capitoli, v.scelta, "scenario.documento.capitoli");
    for (const q of D.domande) trova(D.capitoli, q.capitolo, "scenario.documento.capitoli");
  }
  if (st.formato === "schema") {
    if (!VISTE_SCHEMA.includes(v.vista)) throw new Error(`${COMPONENTE}: vista «${v.vista}» (ammesse ${VISTE_SCHEMA.join(", ")})`);
    for (const m of [...lista(v.modifiche, "v.modifiche"), ...conPrefisso("mod_")]) voce(D.modifiche, m, "scenario.schema.modifiche");
    if (v.strada !== null) trova(D.strade, v.strada, "scenario.schema.strade");
    if (!(Number.isInteger(v.riga) && v.riga >= -1 && v.riga < D.righe.length)) throw new Error(`${COMPONENTE}: riga ${v.riga} fuori dallo schema`);
    for (const k of Object.keys(D.regole.riga_di)) trova(D.righe, D.regole.riga_di[k], "scenario.schema.righe");
    if (v.invio !== null) voce(v.invio, "fermato", "v.invio");
  }
  if (st.formato === "ingressi") {
    if (v.utente !== null) trova(D.utenti, v.utente, "scenario.ingressi.utenti");
    for (const u of conPrefisso("entra_")) trova(D.utenti, u, "scenario.ingressi.utenti");
    for (const u of D.utenti) if (!GIUDIZI.includes(u.giudizio)) throw new Error(`${COMPONENTE}: giudizio «${u.giudizio}» (ammessi ${GIUDIZI.join(", ")})`);
    for (const r of lista(v.storico, "v.storico")) { trova(D.utenti, r.utente, "scenario.ingressi.utenti"); trova(D.compito, r.azione, "scenario.ingressi.compito"); }
  }
  if (st.formato === "permessi") {
    for (const p of lista(v.concessi, "v.concessi")) trova(D.permessi, p, "scenario.permessi.permessi");
    for (const a of D.compito) trova(D.permessi, a.permesso, "scenario.permessi.permessi");
    trova(D.permessi, D.errore.permesso, "scenario.permessi.permessi");
    if (!ULTIMI.includes(v.ultimo)) throw new Error(`${COMPONENTE}: ultimo «${v.ultimo}»`);
  }
  if (st.formato === "avvisi") {
    if (!(Number.isInteger(v.riga) && v.riga >= -1 && v.riga < D.evento.righe.length)) throw new Error(`${COMPONENTE}: riga ${v.riga} fuori dall'evento`);
  }
  return true;
}

/** Opzioni di una scelta della finestra 3: [{valore, etichetta}] e il valore attuale. */
export function opzioniScelta(sc, st, id) {
  if (st.formato === "schema" && id === "strada") return { titolo: voce(sc.comandi, "strada", "scenario.comandi").etichetta, opzioni: sc.schema.strade.map((s) => ({ valore: s.id, etichetta: s.etichetta })), attuale: st.v.strada };
  throw new Error(`${COMPONENTE}: «${id}» non è una scelta`);
}

// ------------------------------------------------------------------ logica dello schema (pura)

/** I campi del lead dopo le modifiche attive: [{campo, valore, stato}] con stato normale | cambiato | aggiunto | tolto. */
export function campiLead(sc, v) {
  const D = sc.schema;
  const campi = D.lead.campi.map((c) => ({ campo: c.campo, valore: c.valore, stato: "normale" }));
  for (const id of v.modifiche) {
    const m = voce(D.modifiche, id, "scenario.schema.modifiche");
    const c = campi.find((x) => x.campo === m.campo);
    if (m.tipo === "togli") { if (!c) throw new Error(`${COMPONENTE}: la modifica «${id}» toglie un campo che non c'è`); c.stato = "tolto"; }
    else if (m.tipo === "cambia") { if (!c) throw new Error(`${COMPONENTE}: la modifica «${id}» cambia un campo che non c'è`); c.valore = m.valore; c.stato = "cambiato"; }
    else if (m.tipo === "aggiungi") campi.push({ campo: m.campo, valore: m.valore, stato: "aggiunto" });
    else throw new Error(`${COMPONENTE}: modifica «${id}» di tipo «${m.tipo}» (ammessi togli, cambia, aggiungi)`);
  }
  return campi;
}
/**
 * Controlla il lead contro le regole dello schema, nell'ordine: campi obbligatori, formato, campi in più.
 * Restituisce null (valido) oppure la prima violazione {tipo, campo, riga} (riga = id della riga dello schema).
 */
export function violazione(sc, v) {
  const R = voce(sc.schema, "regole", "scenario.schema");
  const presenti = campiLead(sc, v).filter((c) => c.stato !== "tolto");
  for (const campo of R.obbligatori) if (!presenti.some((c) => c.campo === campo)) return { tipo: "obbligatorio", campo, riga: R.riga_di.obbligatorio };
  for (const [campo, forma] of Object.entries(R.formati)) {
    const c = presenti.find((x) => x.campo === campo);
    if (c && !new RegExp(forma).test(c.valore)) return { tipo: "formato", campo, riga: R.riga_di.formato };
  }
  if (!R.altri_campi_ammessi) {
    const extra = presenti.find((c) => !R.campi_noti.includes(c.campo));
    if (extra) return { tipo: "in_piu", campo: extra.campo, riga: R.riga_di.in_piu };
  }
  return null;
}
/** Il messaggio del CRM per un controllo: {testo, traduzione} (quello di «valido» se non c'è violazione). */
export function messaggio(sc, viol) {
  const M = voce(sc.schema.messaggi, viol ? viol.tipo : "valido", "scenario.schema.messaggi");
  const val = viol ? { campo: viol.campo } : {};
  return { testo: riempi(M.testo, val), traduzione: riempi(M.traduzione, val) };
}

// ------------------------------------------------------------------ logica dei permessi e degli avvisi (pura)

/** I permessi che il compito usa davvero (senza doppioni, nell'ordine del compito). */
export function permessiUsati(sc) {
  return [...new Set(sc.permessi.compito.map((a) => a.permesso))];
}
/** Lo stato di un permesso nella scena: tolto | concesso (non ancora provato) | usato | mai_usato. */
export function statoPermesso(sc, v, id) {
  if (!v.concessi.includes(id)) return "tolto";
  if (!v.eseguito) return "concesso";
  return permessiUsati(sc).includes(id) ? "usato" : "mai_usato";
}
/**
 * La consegna dell'evento per le impostazioni correnti: quante volte arriva, quante email partono, quanti avvisi
 * doppi vengono messi da parte, e le righe del racconto [{k, tipo}] (tipo = chiave del testo tl_<tipo>).
 */
export function corsaAvvisi(v) {
  if (!v.fatto) return { consegne: 0, email: 0, scartati: 0, righe: [] };
  const righe = [{ tipo: "consegna", n: 1 }, { tipo: "email", n: 1 }, { tipo: v.perdi ? "risposta_persa" : "risposta_arrivata", n: 1 }];
  let email = 1, scartati = 0;
  if (v.perdi) {
    righe.push({ tipo: "consegna_bis", n: 2 });
    if (v.ricorda) { scartati = 1; righe.push({ tipo: "scartato", n: 1 }); } else { email = 2; righe.push({ tipo: "email", n: 2 }); }
    righe.push({ tipo: "risposta_arrivata", n: 2 });
  }
  return { consegne: v.perdi ? 2 : 1, email, scartati, righe: righe.map((r, i) => ({ ...r, k: i + 1 })) };
}
const CLASSE_TL = { consegna: "neutro", consegna_bis: "avviso", email: "dato", risposta_persa: "errore", risposta_arrivata: "ok", scartato: "ok" };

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
  const dice = (classe, testo) => ({ stato: s, eventi, esito: { classe, testo } });
  const inFila = (gruppi) => { for (const g of gruppi) eventi.push({ tipo: "entra", g, dopo: true }, { tipo: "pausa" }); };

  if (s.formato === "mappa") {
    if (azione === "segui") {
      v.seguito = true;
      v.aperta = null;
      inFila(D.percorso.righe.map((_, i) => `percorso_${i}`));
      return fine("ok", "esito_segui", { nome: D.percorso.nome, n: D.percorso.righe.length });
    }
    const p = trova(D.parti, azione.slice(5), "scenario.mappa.parti");
    v.aperta = p.id;
    v.seguito = false;
    if (!v.viste.includes(p.id)) v.viste.push(p.id);
    eventi.push({ tipo: "entra", g: "pannello" });
    if (p.legge.length) eventi.push({ tipo: "pulsa", g: "frecce" });
    return dice(p.entita.length ? "ok" : "avviso", p.esito);
  }

  if (s.formato === "documento") {
    if (azione.startsWith("dom_")) {
      const q = trova(D.domande, azione.slice(4), "scenario.documento.domande");
      if (!v.domande.includes(q.id)) throw new Error(`${COMPONENTE}: la domanda «${q.id}» non è in questo passo`);
      v.domanda = q.id;
      v.scelta = null;
      eventi.push({ tipo: "entra", g: "domanda" });
      return fine("avviso", v.rivelate.includes(q.id) ? "esito_domanda_gia" : "esito_domanda", { domanda: q.testo });
    }
    if (v.domanda === null) return fine("avviso", "esito_prima_domanda");
    const q = trova(D.domande, v.domanda, "scenario.documento.domande");
    if (v.rivelate.includes(q.id)) return fine("avviso", "esito_gia_rivelata");
    if (azione.startsWith("cap_")) {
      const c = trova(D.capitoli, azione.slice(4), "scenario.documento.capitoli");
      v.scelta = c.id;
      eventi.push({ tipo: "pulsa", g: `cap_${c.id}` });
      return fine("avviso", "esito_capitolo", { capitolo: c.titolo, mostra: sc.comandi.mostra.etichetta });
    }
    if (v.scelta === null) return fine("avviso", "esito_prima_capitolo");
    v.rivelate.push(q.id);
    const giusto = v.scelta === q.capitolo;
    if (giusto) v.giuste.push(q.id);
    eventi.push({ tipo: giusto ? "pulsa" : "scuoti", g: `cap_${v.scelta}` }, { tipo: "pausa" }, { tipo: "entra", g: "riga" }, { tipo: "pulsa", g: `cap_${q.capitolo}` });
    return dice(giusto ? "ok" : "male", `${T(sc, giusto ? "giusto" : "sbagliato")} ${q.spiega}`);
  }

  if (s.formato === "schema") {
    if (azione === "riga_dopo") {
      // dopo l'ultima riga si torna alla vista d'insieme (riga -1)
      v.riga = v.riga + 1 >= D.righe.length ? -1 : v.riga + 1;
      if (v.riga === -1) return fine("avviso", "esito_riga_fine", { n: D.righe.length });
      const r = D.righe[v.riga];
      eventi.push({ tipo: "pulsa", g: "riga_attiva" }, { tipo: "entra", g: "messaggi" });
      return fine("ok", "esito_riga", { k: v.riga + 1, n: D.righe.length, riga: r.testo, spiega: r.spiega });
    }
    if (azione === "ripristina") {
      if (!v.modifiche.length) return fine("avviso", "esito_ripristina_gia");
      v.modifiche = [];
      v.controllato = false;
      v.invio = null;
      eventi.push({ tipo: "entra", g: "lead" });
      return fine("avviso", "esito_ripristina");
    }
    if (azione.startsWith("mod_")) {
      const id = azione.slice(4);
      const m = voce(D.modifiche, id, "scenario.schema.modifiche");
      if (v.modifiche.includes(id)) return fine("avviso", "esito_modifica_gia");
      // due modifiche sullo stesso campo non convivono: vale l'ultima
      v.modifiche = [...v.modifiche.filter((x) => D.modifiche[x].campo !== m.campo), id];
      v.controllato = false;
      v.invio = null;
      v.riga = -1;
      eventi.push({ tipo: "pulsa", g: "lead" });
      return dice("avviso", m.esito);
    }
    const viol = violazione(sc, v);
    const msg = messaggio(sc, viol);
    const val = { messaggio: msg.testo, traduzione: msg.traduzione, campo: viol ? viol.campo : "", riga: viol ? trova(D.righe, viol.riga, "scenario.schema.righe").testo : "" };
    if (azione === "controlla") {
      v.controllato = true;
      v.riga = -1;
      eventi.push({ tipo: "entra", g: "sotto" });
      if (viol) eventi.push({ tipo: "pulsa", g: "riga_colpa" });
      return fine(viol ? "male" : "ok", viol ? `esito_controllo_${viol.tipo}` : "esito_controllo_valido", val);
    }
    // manda
    if (v.strada === null) return fine("avviso", "esito_prima_strada");
    v.riga = -1;
    const strada = trova(D.strade, v.strada, "scenario.schema.strade");
    if (viol && strada.controlla_prima) {
      v.invio = { fermato: "pagina", codice: null };
      eventi.push({ tipo: "scuoti", g: "box_pagina" });
      return fine("avviso", "esito_fermato_pagina", val);
    }
    if (viol) {
      v.invio = { fermato: "server", codice: D.codici.respinto };
      eventi.push({ tipo: "scuoti", g: "box_server" }, { tipo: "pulsa", g: "riga_colpa" }, { tipo: "entra", g: "messaggi" });
      return fine("male", "esito_respinto", { ...val, codice: codice(sc, D.codici.respinto).testo });
    }
    v.invio = { fermato: null, codice: D.codici.creato };
    v.salvato = true;
    eventi.push({ tipo: "pulsa", g: "box_server" }, { tipo: "pausa" }, { tipo: "entra", g: "box_crm" }, { tipo: "entra", g: "messaggi" });
    return fine("ok", "esito_creato", { codice: codice(sc, D.codici.creato).testo, nome: D.lead.nome });
  }

  if (s.formato === "ingressi") {
    if (azione.startsWith("entra_")) {
      const u = trova(D.utenti, azione.slice(6), "scenario.ingressi.utenti");
      v.utente = u.id;
      eventi.push({ tipo: "pulsa", g: `utente_${u.id}` }, { tipo: "entra", g: "chi" });
      return fine("avviso", "esito_entra", { nome: u.nome, esegui: sc.comandi.esegui.etichetta });
    }
    if (v.utente === null) return fine("avviso", "esito_prima_utente");
    const u = trova(D.utenti, v.utente, "scenario.ingressi.utenti");
    const da = v.storico.length;
    for (const a of D.compito) v.storico.push({ utente: u.id, azione: a.id });
    inFila(D.compito.map((_, i) => `storico_${da + i}`));
    return dice(u.giudizio, riempi(u.esito, { n: D.compito.length, in_piu: u.azioni_possibili - D.compito.length, possibili: u.azioni_possibili }));
  }

  if (s.formato === "permessi") {
    const usati = permessiUsati(sc);
    if (azione === "esegui") {
      v.eseguito = true;
      const manca = usati.find((p) => !v.concessi.includes(p));
      if (manca) {
        v.ultimo = "compito_vietato";
        eventi.push({ tipo: "scuoti", g: `perm_${manca}` });
        return fine("male", "esito_compito_vietato", { permesso: manca, codice: codice(sc, D.codici.vietato).testo });
      }
      v.ultimo = "compito_ok";
      inFila(usati.map((p) => `stato_${p}`));
      return fine("ok", "esito_compito", { usati: usati.length, concessi: v.concessi.length, mai: v.concessi.filter((p) => !usati.includes(p)).length });
    }
    if (azione === "togli") {
      const restano = v.concessi.filter((p) => usati.includes(p));
      if (restano.length === v.concessi.length) return fine("avviso", "esito_togli_gia");
      const tolti = v.concessi.length - restano.length;
      v.concessi = restano;
      eventi.push({ tipo: "pulsa", g: "elenco" });
      return fine("ok", "esito_togli", { tolti, restano: restano.length });
    }
    // sbaglia
    if (v.cancellato) return fine("avviso", "esito_sbaglia_gia", { nome: D.errore.contatto });
    if (v.concessi.includes(D.errore.permesso)) {
      v.cancellato = true;
      v.ultimo = "cancellato";
      eventi.push({ tipo: "scuoti", g: "contatti" });
      return fine("male", "esito_cancellato", { nome: D.errore.contatto, permesso: D.errore.permesso });
    }
    v.ultimo = "vietato";
    eventi.push({ tipo: "pulsa", g: "risposta" }, { tipo: "pulsa", g: "contatti" });
    return fine("ok", "esito_vietato", { nome: D.errore.contatto, permesso: D.errore.permesso, codice: codice(sc, D.codici.vietato).testo });
  }

  // avvisi
  if (azione === "riga_dopo") {
    if (!v.fatto) return fine("avviso", "esito_prima_sposta", { sposta: sc.comandi.sposta.etichetta });
    v.riga = v.riga + 1 >= D.evento.righe.length ? -1 : v.riga + 1;
    if (v.riga === -1) return fine("avviso", "esito_riga_fine", { n: D.evento.righe.length });
    const r = D.evento.righe[v.riga];
    eventi.push({ tipo: "pulsa", g: "riga_attiva" });
    return fine("ok", "esito_riga", { k: v.riga + 1, n: D.evento.righe.length, riga: r.testo, spiega: r.spiega });
  }
  if (azione === "perdi" || azione === "ricorda") {
    if (v[azione]) return fine("avviso", `esito_${azione}_gia`);
    v[azione] = true;
    v.fatto = false;
    v.riga = -1;
    eventi.push({ tipo: "pulsa", g: azione === "perdi" ? "filo" : "agente" });
    return fine("avviso", `esito_${azione}`, { sposta: sc.comandi.sposta.etichetta });
  }
  v.fatto = true;
  v.riga = -1;
  const c = corsaAvvisi(v);
  eventi.push({ tipo: "entra", g: "evento" }, { tipo: "pausa" });
  inFila(c.righe.map((r) => `tl_${r.k}`));
  eventi.push({ tipo: "pulsa", g: "contatore" });
  const val = { nome: D.contatto, id: D.evento.id, email: c.email, consegne: c.consegne };
  if (!v.perdi) return fine("ok", "esito_una", val);
  return fine(v.ricorda ? "ok" : "male", v.ricorda ? "esito_doppio_riconosciuto" : "esito_doppio", val);
}

/** Un codice di risposta con la sua traduzione: {testo, traduzione} (dallo scenario del formato corrente). */
function codice(sc, id) {
  for (const f of ["schema", "permessi"]) if (sc[f] && sc[f].codici && sc[f].codici.elenco && id in sc[f].codici.elenco) return sc[f].codici.elenco[id];
  throw new Error(`${COMPONENTE}: codice di risposta «${id}» assente dallo scenario`);
}

/** Cambia una scelta della finestra 3 (la strada del lead). */
export function scegli(sc, stato, scelta, valore) {
  const s = copia(stato);
  if (s.formato === "schema" && scelta === "strada") {
    const st = trova(sc.schema.strade, valore, "scenario.schema.strade");
    s.v.strada = st.id;
    s.v.invio = null;
    return { stato: s, eventi: [{ tipo: "pulsa", g: st.controlla_prima ? "box_pagina" : "box_agente" }], esito: { classe: "avviso", testo: st.esito } };
  }
  throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
}

/** Contatori della finestra 4 («Adesso»): [{id, etichetta, valore}]. */
export function riepilogo(sc, stato) {
  const v = stato.v;
  const E = sc.etichette;
  const D = sc[stato.formato];
  const r = (id, valore) => ({ id, etichetta: voce(E, `rie_${id}`, "scenario.etichette"), valore: String(valore) });
  const kn = (k, n) => riempi(voce(E, "k_di_n", "scenario.etichette"), { k, n });
  if (stato.formato === "mappa") return [r("parti_viste", kn(v.viste.length, D.parti.length)), r("entita_viste", v.viste.reduce((n, p) => n + trova(D.parti, p, "parti").entita.length, 0))];
  if (stato.formato === "documento") return [r("rivelate", kn(v.rivelate.length, v.domande.length)), r("giuste", v.giuste.length)];
  if (stato.formato === "schema") {
    if (v.vista === "controllo") return [r("campi", campiLead(sc, v).filter((c) => c.stato !== "tolto").length), r("controllo", !v.controllato ? E.non_ancora : violazione(sc, v) ? E.respinto : E.valido)];
    return [r("strada", v.strada ? trova(D.strade, v.strada, "strade").etichetta : E.non_ancora), r("codice", v.invio && v.invio.codice ? codice(sc, v.invio.codice).testo : E.non_ancora), r("salvati", Number(v.salvato))];
  }
  if (stato.formato === "ingressi") {
    const u = v.utente ? trova(D.utenti, v.utente, "utenti") : null;
    return [r("utente", u ? u.a_nome : E.non_ancora), r("righe", v.storico.length), r("a_nome_persona", v.storico.filter((x) => trova(D.utenti, x.utente, "utenti").persona).length), r("in_piu", u ? u.azioni_possibili - D.compito.length : E.non_ancora)];
  }
  if (stato.formato === "permessi") {
    const usati = permessiUsati(sc);
    return [r("concessi", v.concessi.length), r("usati", v.eseguito ? v.concessi.filter((p) => usati.includes(p)).length : E.non_ancora), r("mai_usati", v.eseguito ? v.concessi.filter((p) => !usati.includes(p)).length : E.non_ancora), r("contatti", D.contatti.length - Number(v.cancellato))];
  }
  const c = corsaAvvisi(v);
  return [r("consegne", c.consegne), r("email", c.email), r("scartati", c.scartati)];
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
      P.push({ t: "r", x: b.x, y: b.y, w: b.w, h: TESTATA, rx: 10, fill: C(ruolo, "chiaro"), stroke: "none", sw: 0, dash: null, g: o.g || null });
      this.testo(b, b.x + 10, b.y + 18, titolo, { peso: 800, colore: C(ruolo, "testo"), g: o.g, mono: o.mono, id: "titolo_carta" });
      return b.y + TESTATA + 18;
    },
  };
}

function pianoMappa(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.mappa, C = A.C;
  const sopra = D.parti.filter((p) => !p.legge.length), sotto = D.parti.filter((p) => p.legge.length);
  const aperta = v.aperta ? trova(D.parti, v.aperta, "parti") : null;
  const nelPercorso = (id) => v.seguito && D.percorso.righe.some((r) => r.parte === id);
  const ws = (568 - 8 * (sopra.length - 1)) / sopra.length;
  const box = {};
  sopra.forEach((p, i) => { box[p.id] = { x: 16 + i * (ws + 8), y: 40, w: ws, h: 92 }; });
  const wb = (568 - 8 * (sotto.length - 1)) / sotto.length;
  sotto.forEach((p, i) => { box[p.id] = { x: 16 + i * (wb + 8), y: 160, w: wb, h: 48 }; });
  for (const p of D.parti) {
    const b = box[p.id];
    const attiva = aperta && aperta.id === p.id;
    const letta = aperta && aperta.legge.includes(p.id);
    const ruolo = attiva ? "azione" : letta ? "dato" : nelPercorso(p.id) ? "ok" : null;
    A.rett(b, { stroke: ruolo ? C(ruolo) : C("linea"), sw: ruolo ? 3 : 1.5, fill: ruolo ? C(ruolo, "chiaro") : C("carta") });
    const y = A.testo(b, b.x + 8, b.y + 20, p.nome, { peso: 800, colore: C(ruolo || "agente", "testo") });
    A.testo(b, b.x + 8, y, p.sotto, { colore: C("tenue") });
  }
  // frecce: da ogni parte letta verso la parte che legge (solo quando quella parte è aperta)
  if (aperta) for (const id of aperta.legge) {
    const da = box[id], a = box[aperta.id];
    const x = da.x + da.w / 2;
    A.linea(x, da.y + da.h + 2, x, a.y - 4, { stroke: C("dato"), sw: 3, g: "frecce" });
    A.linea(x - 6, a.y - 11, x, a.y - 4, { stroke: C("dato"), sw: 3, g: "frecce" });
    A.linea(x + 6, a.y - 11, x, a.y - 4, { stroke: C("dato"), sw: 3, g: "frecce" });
  }
  const p = { x: 16, y: 216, w: 568, h: 216 };
  if (v.seguito) {
    let y = A.carta(p, riempi(E.percorso_titolo, { nome: D.percorso.nome }), { ruolo: "ok" });
    D.percorso.righe.forEach((r, i) => {
      const g = `percorso_${i}`;
      y = A.testo(p, p.x + 12, y, riempi(E.percorso_riga, { k: i + 1, entita: r.entita, parte: trova(D.parti, r.parte, "parti").nome }), { peso: 800, colore: C("ok", "testo"), g });
      y = A.testo(p, p.x + 12, y, r.testo, { g }) + 6;
    });
    return;
  }
  if (!aperta) {
    A.rett(p, { fill: "none", dash: "6 5", sw: 2, g: "pannello" });
    A.testo(p, p.x + p.w / 2, p.y + p.h / 2, E.pannello_vuoto, { ancora: "middle", colore: C("tenue"), g: "pannello" });
    return;
  }
  let y = A.carta(p, riempi(E.entita_di, { parte: aperta.nome }), { g: "pannello", ruolo: aperta.entita.length ? "azione" : "dato" });
  if (!aperta.entita.length) {
    y = A.testo(p, p.x + 12, y, E.nessuna_entita, { peso: 800, colore: C("avviso", "testo"), g: "pannello" });
    y = A.testo(p, p.x + 12, y + 4, riempi(E.legge_da, { parti: aperta.legge.map((id) => trova(D.parti, id, "parti").nome).join(", ") }), { g: "pannello" });
    A.testo(p, p.x + 12, y + 4, aperta.esempio, { colore: C("dato", "testo"), peso: 700, g: "pannello" });
    return;
  }
  for (const e of aperta.entita) {
    y = A.testo(p, p.x + 12, y, riempi(E.entita_riga, { nome: e.nome, cosa: e.cosa }), { peso: 800, g: "pannello" });
    y = A.testo(p, p.x + 12, y, e.esempio, { colore: C("dato", "testo"), g: "pannello" }) + 8;
  }
}

function pianoDocumento(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.documento, C = A.C;
  const q = v.domanda ? trova(D.domande, v.domanda, "domande") : null;
  const rivelata = q && v.rivelate.includes(q.id);
  const dentro = D.capitoli.filter((c) => !c.fuori), fuori = D.capitoli.filter((c) => c.fuori);
  const hc = 70;
  const disegna = (c, b) => {
    const g = `cap_${c.id}`;
    const scelta = v.scelta === c.id && !rivelata;
    const giusto = rivelata && q.capitolo === c.id;
    const sbagliata = rivelata && v.scelta === c.id && !giusto;
    const ruolo = giusto ? "ok" : sbagliata ? "errore" : scelta ? "azione" : null;
    A.rett(b, { stroke: ruolo ? C(ruolo) : C("linea"), sw: ruolo ? 3 : c.fuori ? 2 : 1.5, fill: ruolo ? C(ruolo, "chiaro") : c.fuori ? "none" : C("carta"), dash: c.fuori && !ruolo ? "6 5" : null, g });
    const y = A.testo(b, b.x + 10, b.y + 22, c.titolo, { peso: 800, colore: C(ruolo || (c.fuori ? "tenue" : "agente"), "testo"), g });
    A.testo(b, b.x + 10, y, c.sotto, { colore: C("tenue"), g });
  };
  dentro.forEach((c, i) => disegna(c, { x: 16, y: 40 + i * (hc + 6), w: 250, h: hc }));
  const y0 = 40 + dentro.length * (hc + 6);
  fuori.forEach((c, i) => disegna(c, { x: 16, y: y0 + i * (hc + 6), w: 250, h: 432 - y0 - (fuori.length - 1 - i) * (hc + 6) - (fuori.length - 1) * 0 }));
  const dom = { x: 274, y: 40, w: 310, h: 150 }, riga = { x: 274, y: 198, w: 310, h: 234 };
  let y = A.carta(dom, E.domanda_titolo, { ruolo: "agente", g: "domanda" });
  if (!q) A.testo(dom, dom.x + 10, y, E.domanda_nessuna, { colore: C("tenue"), g: "domanda" });
  else {
    y = A.testo(dom, dom.x + 10, y, q.testo, { peso: 800, g: "domanda" });
    const scelto = v.scelta ? trova(D.capitoli, v.scelta, "capitoli") : null;
    A.testo(dom, dom.x + 10, dom.y + dom.h - 12 - RIGA, scelto ? riempi(E.tu_dici, { capitolo: scelto.titolo }) : E.tu_non_hai_scelto, { colore: C("tenue"), g: "domanda" });
  }
  y = A.carta(riga, E.riga_titolo, { ruolo: "dato", g: "riga" });
  if (!rivelata) { A.testo(riga, riga.x + 10, y, E.riga_coperta, { colore: C("tenue"), g: "riga" }); return; }
  const cap = trova(D.capitoli, q.capitolo, "capitoli");
  const giusto = v.giuste.includes(q.id);
  y = A.testo(riga, riga.x + 10, y, cap.titolo, { peso: 800, colore: C("dato", "testo"), g: "riga" });
  y = A.testo(riga, riga.x + 10, y + 4, q.riga, { g: "riga" });
  A.testo(riga, riga.x + 10, y + 8, giusto ? E.verdetto_giusto : E.verdetto_sbagliato, { peso: 800, colore: C(giusto ? "ok" : "errore", "testo"), g: "riga" });
}

function pianoSchema(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.schema, C = A.C;
  const mostraEsito = v.vista === "controllo" ? v.controllato : !!v.invio;
  const viol = mostraEsito ? violazione(sc, v) : null;
  const sch = { x: 16, y: 40, w: 276, h: 232 }, lead = { x: 300, y: 40, w: 284, h: 128 }, mes = { x: 300, y: 176, w: 284, h: 96 }, giu = { x: 16, y: 280, w: 568, h: 152 };
  let y = A.carta(sch, E.schema_titolo, { ruolo: "ragiona" });
  D.righe.forEach((r, i) => {
    const attiva = i === v.riga;
    const colpa = viol && viol.riga === r.id;
    const n = aCapoMono(r.testo, sch.w - 20).length;
    const g = colpa ? "riga_colpa" : attiva ? "riga_attiva" : null;
    if (attiva || colpa) A.rett({ x: sch.x + 6, y: y - 14, w: sch.w - 12, h: n * RIGA + 2 }, { rx: 4, fill: C(colpa ? "errore" : "azione", "chiaro"), stroke: C(colpa ? "errore" : "azione"), sw: 1, g });
    y = A.testo(sch, sch.x + 12, y, r.testo, { mono: true, peso: attiva || colpa ? 700 : 500, colore: colpa ? C("errore", "testo") : C("inchiostro"), g });
  });
  y = A.carta(lead, riempi(E.lead_titolo, { nome: D.lead.nome }), { ruolo: "dato", g: "lead" });
  for (const c of campiLead(sc, v)) {
    if (c.stato === "tolto") { y = A.testo(lead, lead.x + 12, y, riempi(E.campo_tolto, { campo: c.campo }), { peso: 700, colore: C("errore", "testo"), g: "lead" }); continue; }
    y = A.testo(lead, lead.x + 12, y, riempi(D.lead.riga, { campo: c.campo, valore: c.valore }), { mono: true, peso: c.stato === "normale" ? 500 : 800, colore: c.stato === "normale" ? C("inchiostro") : C("avviso", "testo"), g: "lead" });
  }
  A.rett(mes, { g: "messaggi" });
  if (v.vista === "controllo") {
    if (v.riga >= 0) {
      const r = D.righe[v.riga];
      y = A.testo(mes, mes.x + 10, mes.y + 20, riempi(E.riga_k, { k: v.riga + 1, n: D.righe.length }), { peso: 800, colore: C("azione", "testo"), g: "messaggi" });
      A.testo(mes, mes.x + 10, y, r.spiega, { g: "messaggi" });
    } else A.testo(mes, mes.x + 10, mes.y + 20, E.riga_nessuna, { colore: C("tenue"), g: "messaggi" });
    y = A.carta(giu, E.controllo_titolo, { ruolo: !v.controllato ? "neutro" : viol ? "errore" : "ok", g: "sotto" });
    if (!v.controllato) { A.testo(giu, giu.x + 12, y, E.controllo_vuoto, { colore: C("tenue"), g: "sotto" }); return; }
    const m = messaggio(sc, viol);
    y = A.testo(giu, giu.x + 12, y, m.testo, { mono: true, peso: 800, colore: C(viol ? "errore" : "ok", "testo"), g: "sotto" });
    y = A.testo(giu, giu.x + 12, y, m.traduzione, { g: "sotto" });
    if (viol) A.testo(giu, giu.x + 12, y + 6, riempi(E.riga_colpevole, { riga: trova(D.righe, viol.riga, "righe").testo }), { colore: C("tenue"), g: "sotto" });
    return;
  }
  // vista «strade»: la risposta del CRM a destra, le strade in basso
  if (!v.invio) A.testo(mes, mes.x + 10, mes.y + 20, E.risposta_nessuna, { colore: C("tenue"), g: "messaggi" });
  else if (v.invio.fermato === "pagina") {
    y = A.testo(mes, mes.x + 10, mes.y + 20, E.risposta_mai_partita, { peso: 800, colore: C("avviso", "testo"), g: "messaggi" });
    A.testo(mes, mes.x + 10, y, riempi(E[`motivo_${viol.tipo}`], { campo: viol.campo }), { g: "messaggi" });
  } else {
    const cod = codice(sc, v.invio.codice);
    const ruolo = v.invio.fermato ? "errore" : "ok";
    y = A.testo(mes, mes.x + 10, mes.y + 20, cod.testo, { mono: true, peso: 800, colore: C(ruolo, "testo"), g: "messaggi" });
    y = A.testo(mes, mes.x + 10, y, cod.traduzione, { g: "messaggi" });
    if (viol) A.testo(mes, mes.x + 10, y, riempi(E[`motivo_${viol.tipo}`], { campo: viol.campo }), { colore: C("errore", "testo"), peso: 700, g: "messaggi" });
  }
  const strada = v.strada ? trova(D.strade, v.strada, "strade") : null;
  const viaPagina = !!(strada && strada.controlla_prima), diretta = !!(strada && !strada.controlla_prima);
  const ag = { x: 16, y: 334, w: 150, h: 98 }, sv = { x: 240, y: 334, w: 150, h: 98 }, crm = { x: 434, y: 334, w: 150, h: 98 }, pg = { x: 110, y: 280, w: 236, h: 44 };
  const fermoPagina = v.invio && v.invio.fermato === "pagina", fermoServer = v.invio && v.invio.fermato === "server", creato = v.invio && v.invio.fermato === null;
  const tratto = (x1, y1, x2, y2, on, ruolo = "azione") => A.linea(x1, y1, x2, y2, { stroke: on ? C(ruolo) : C("linea"), sw: on ? 3 : 2 });
  tratto(60, ag.y - 2, 60, 302, viaPagina); tratto(60, 302, pg.x - 2, 302, viaPagina);
  tratto(pg.x + pg.w + 2, 302, 366, 302, viaPagina && !fermoPagina); tratto(366, 302, 366, sv.y - 2, viaPagina && !fermoPagina);
  tratto(ag.x + ag.w + 2, 383, sv.x - 2, 383, diretta);
  tratto(sv.x + sv.w + 2, 383, crm.x - 2, 383, v.salvato, "ok");
  A.rett(ag, { stroke: C("agente"), sw: 2, fill: C("agente", "chiaro"), g: "box_agente" });
  y = A.testo(ag, ag.x + 8, ag.y + 20, E.box_agente, { peso: 800, colore: C("agente", "testo"), g: "box_agente" });
  A.testo(ag, ag.x + 8, y, E.box_agente_sotto, { colore: C("tenue"), g: "box_agente" });
  const rp = fermoPagina ? "errore" : viaPagina ? "azione" : "neutro";
  A.rett(pg, { stroke: C(rp), sw: viaPagina ? 2.5 : 1.5, fill: C(rp, "chiaro"), dash: diretta ? "6 5" : null, g: "box_pagina" });
  A.testo(pg, pg.x + 8, pg.y + 17, E.box_pagina, { peso: 800, colore: C(rp, "testo"), g: "box_pagina" });
  A.testo(pg, pg.x + 8, pg.y + 17 + RIGA, fermoPagina ? E.pagina_ferma : diretta ? E.pagina_saltata : E.pagina_controlla, { colore: fermoPagina ? C("errore", "testo") : C("tenue"), peso: fermoPagina ? 700 : 500, g: "box_pagina" });
  const rs = fermoServer ? "errore" : creato ? "ok" : "ragiona";
  A.rett(sv, { stroke: C(rs), sw: 2, fill: C(rs, "chiaro"), g: "box_server" });
  y = A.testo(sv, sv.x + 8, sv.y + 20, E.box_server, { peso: 800, colore: C(rs, "testo"), g: "box_server" });
  A.testo(sv, sv.x + 8, y, fermoServer ? E.server_respinge : creato ? E.server_accetta : fermoPagina ? E.server_non_raggiunto : E.box_server_sotto, { colore: fermoServer || creato ? C(rs, "testo") : C("tenue"), peso: fermoServer || creato ? 700 : 500, g: "box_server" });
  A.rett(crm, { stroke: v.salvato ? C("ok") : C("linea"), sw: v.salvato ? 2.5 : 1.5, fill: v.salvato ? C("ok", "chiaro") : C("carta"), g: "box_crm" });
  y = A.testo(crm, crm.x + 8, crm.y + 20, E.box_crm, { peso: 800, colore: C(v.salvato ? "ok" : "inchiostro", "testo"), g: "box_crm" });
  A.testo(crm, crm.x + 8, y, v.salvato ? riempi(E.crm_salvato, { nome: D.lead.nome }) : E.crm_vuoto, { colore: v.salvato ? C("inchiostro") : C("tenue"), g: "box_crm" });
}

function pianoIngressi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.ingressi, C = A.C;
  const ruoloDi = { ok: "ok", avviso: "avviso", male: "errore" };
  D.utenti.forEach((u, i) => {
    const b = { x: 16, y: 40 + i * 78, w: 250, h: 72 };
    const scelto = v.utente === u.id;
    const g = `utente_${u.id}`;
    A.rett(b, { stroke: scelto ? C("azione") : C("linea"), sw: scelto ? 3 : 1.5, fill: scelto ? C("azione", "chiaro") : C("carta"), g });
    const y = A.testo(b, b.x + 10, b.y + 22, u.nome, { peso: 800, colore: C(scelto ? "azione" : "agente", "testo"), g });
    A.testo(b, b.x + 10, y, u.sotto, { colore: C("tenue"), g });
  });
  const chi = { x: 274, y: 40, w: 310, h: 228 }, sto = { x: 16, y: 276, w: 568, h: 156 };
  const u = v.utente ? trova(D.utenti, v.utente, "utenti") : null;
  let y = A.carta(chi, E.chi_titolo, { ruolo: "agente", g: "chi" });
  y = A.testo(chi, chi.x + 10, y, E.lavora_davvero, { g: "chi" });
  if (!u) { A.testo(chi, chi.x + 10, y + 6, E.nessun_utente, { colore: C("tenue"), g: "chi" }); }
  else {
    const inPiu = u.azioni_possibili - D.compito.length;
    y = A.testo(chi, chi.x + 10, y + 6, riempi(E.entrato_come, { nome: u.a_nome }), { peso: 800, colore: C(u.persona ? "errore" : "ok", "testo"), g: "chi" });
    y = A.testo(chi, chi.x + 10, y + 6, riempi(E.puo_fare, { n: u.azioni_possibili }), { g: "chi" });
    y = A.testo(chi, chi.x + 10, y, riempi(E.compito_usa, { n: D.compito.length }), { g: "chi" });
    A.testo(chi, chi.x + 10, y + 6, riempi(E.in_piu, { n: inPiu }), { peso: 800, px: PX.titolo, colore: C(inPiu > 0 ? "avviso" : "ok", "testo"), g: "chi" });
  }
  y = A.carta(sto, E.storico_titolo, { ruolo: "dato" });
  if (!v.storico.length) { A.testo(sto, sto.x + 12, y, E.storico_vuoto, { colore: C("tenue") }); return; }
  const max = Math.floor((sto.y + sto.h - 6 - (y - PX.testo)) / RIGA);
  const da = Math.max(0, v.storico.length - max);
  v.storico.slice(da).forEach((r, j) => {
    const i = da + j;
    const ut = trova(D.utenti, r.utente, "utenti"), az = trova(D.compito, r.azione, "compito");
    const g = `storico_${i}`;
    A.testo(sto, sto.x + 12, y, String(i + 1), { w: 26, colore: C("tenue"), g });
    A.testo(sto, sto.x + 42, y, ut.a_nome, { w: 196, peso: 800, colore: C(ut.persona ? "errore" : ruoloDi[ut.giudizio], "testo"), g });
    A.testo(sto, sto.x + 244, y, az.testo, { w: 312, g });
    y += RIGA;
  });
}

function pianoPermessi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.permessi, C = A.C;
  const el = { x: 16, y: 40, w: 568, h: 44 + D.permessi.length * 24 + 4 };
  const ruolo = { tolto: "neutro", concesso: "agente", usato: "ok", mai_usato: "avviso" };
  let y = A.carta(el, riempi(E.elenco_titolo, { utente: D.utente }), { ruolo: "agente", g: "elenco" });
  for (const p of D.permessi) {
    const stato = statoPermesso(sc, v, p.id);
    const r = ruolo[stato];
    const tolto = stato === "tolto";
    A.cerchio(el.x + 16, y - 5, 6, { fill: tolto ? C("carta") : C(r), stroke: tolto ? C("neutro") : C(r, "testo"), sw: 1.5, g: `stato_${p.id}` });
    A.testo(el, el.x + 30, y, p.id, { mono: true, w: 200, peso: tolto ? 500 : 700, colore: tolto ? C("neutro") : C("inchiostro"), g: `perm_${p.id}` });
    A.testo(el, el.x + 236, y, p.traduzione, { w: 226, colore: tolto ? C("neutro") : C("tenue"), g: `perm_${p.id}` });
    A.testo(el, el.x + el.w - 10, y, E[`stato_${stato}`], { ancora: "end", w: 94, peso: 800, colore: C(r, "testo"), g: `stato_${p.id}` });
    y += 24;
  }
  const y0 = el.y + el.h + 8;
  const con = { x: 16, y: y0, w: 276, h: 432 - y0 }, ris = { x: 300, y: y0, w: 284, h: 432 - y0 };
  y = A.carta(con, E.contatti_titolo, { ruolo: v.cancellato ? "errore" : "dato", g: "contatti" });
  for (const nome of D.contatti) {
    const sparito = v.cancellato && nome === D.errore.contatto;
    y = A.testo(con, con.x + 12, y, sparito ? riempi(E.contatto_cancellato, { nome }) : nome, { peso: sparito ? 800 : 500, colore: sparito ? C("errore", "testo") : C("inchiostro"), g: "contatti" });
  }
  y = A.carta(ris, E.risposta_titolo, { ruolo: v.ultimo === "vietato" || v.ultimo === "compito_ok" ? "ok" : v.ultimo ? "errore" : "neutro", g: "risposta" });
  if (v.ultimo === null) { A.testo(ris, ris.x + 12, y, E.risposta_nessuna, { colore: C("tenue"), g: "risposta" }); return; }
  if (v.ultimo === "vietato" || v.ultimo === "compito_vietato") {
    const cod = codice(sc, D.codici.vietato);
    y = A.testo(ris, ris.x + 12, y, cod.testo, { mono: true, peso: 800, colore: C(v.ultimo === "vietato" ? "ok" : "errore", "testo"), g: "risposta" });
    A.testo(ris, ris.x + 12, y, cod.traduzione, { g: "risposta" });
    return;
  }
  A.testo(ris, ris.x + 12, y, E[`risposta_${v.ultimo}`], { peso: 700, colore: C(v.ultimo === "compito_ok" ? "ok" : "errore", "testo"), g: "risposta" });
}

function pianoAvvisi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.avvisi, C = A.C;
  const c = corsaAvvisi(v);
  const crm = { x: 16, y: 40, w: 150, h: 164 }, ev = { x: 174, y: 40, w: 252, h: 164 }, ag = { x: 434, y: 40, w: 150, h: 164 };
  let y = A.carta(crm, E.crm_titolo, { ruolo: "dato" });
  y = A.testo(crm, crm.x + 10, y, D.contatto, { peso: 800 });
  y = A.testo(crm, crm.x + 10, y, riempi(E.stato_contatto, { stato: v.fatto ? D.stati.dopo : D.stati.prima }), { colore: C(v.fatto ? "ok" : "tenue", "testo"), peso: v.fatto ? 800 : 500 });
  A.testo(crm, crm.x + 10, y + 6, v.perdi ? E.filo_perde : E.filo_regolare, { colore: C(v.perdi ? "errore" : "tenue", "testo"), peso: v.perdi ? 700 : 500, g: "filo" });
  y = A.carta(ag, E.agente_titolo, { ruolo: "agente", g: "agente" });
  y = A.testo(ag, ag.x + 10, y, E.webhook_etichetta, { colore: C("tenue"), g: "agente" });
  y = A.testo(ag, ag.x + 10, y, D.webhook, { mono: true, peso: 700, g: "agente" });
  A.testo(ag, ag.x + 10, y + 6, !v.ricorda ? E.memoria_no : c.consegne ? riempi(E.memoria_si_visti, { id: D.evento.id }) : E.memoria_si, { colore: C(v.ricorda ? "ok" : "tenue", "testo"), peso: v.ricorda ? 700 : 500, g: "agente" });
  if (!v.fatto) {
    A.rett(ev, { fill: "none", dash: "6 5", sw: 2, g: "evento" });
    A.testo(ev, ev.x + ev.w / 2, ev.y + ev.h / 2, E.evento_nessuno, { ancora: "middle", colore: C("tenue"), g: "evento" });
  } else {
    y = A.carta(ev, E.evento_titolo, { ruolo: "ragiona", g: "evento" });
    D.evento.righe.forEach((r, i) => {
      const attiva = i === v.riga;
      const g = attiva ? "riga_attiva" : "evento";
      if (attiva) A.rett({ x: ev.x + 6, y: y - 14, w: ev.w - 12, h: 2 * RIGA + 2 }, { rx: 4, fill: C("azione", "chiaro"), stroke: C("azione"), sw: 1, g });
      y = A.testo(ev, ev.x + 12, y, r.testo, { mono: true, peso: attiva ? 800 : 600, g });
      y = A.testo(ev, ev.x + 12, y, r.sotto, { colore: C("tenue"), g }) + 3;
    });
  }
  const tl = { x: 16, y: 212, w: 568, h: 156 }, conta = { x: 16, y: 376, w: 568, h: 56 };
  y = A.carta(tl, E.racconto_titolo, { ruolo: "neutro" });
  if (!c.righe.length) A.testo(tl, tl.x + 12, y, E.racconto_vuoto, { colore: C("tenue") });
  for (const r of c.righe) {
    const ruolo = CLASSE_TL[r.tipo];
    y = A.testo(tl, tl.x + 12, y, riempi(voce(E, `tl_${r.tipo}`, "scenario.etichette"), { k: r.k, n: r.n, id: D.evento.id, nome: D.contatto }), { peso: ruolo === "neutro" ? 500 : 700, colore: C(ruolo === "neutro" ? "inchiostro" : ruolo, "testo"), g: `tl_${r.k}` });
  }
  const rc = c.email === 0 ? "neutro" : c.email === 1 ? "ok" : "errore";
  A.rett(conta, { stroke: C(rc), sw: 2, fill: C(rc, "chiaro"), g: "contatore" });
  A.testo(conta, conta.x + 14, conta.y + 34, riempi(E.contatore, { nome: D.contatto }), { peso: 700, colore: C(rc, "testo"), w: 440, g: "contatore" });
  A.testo(conta, conta.x + conta.w - 16, conta.y + 36, String(c.email), { ancora: "end", w: 60, peso: 800, px: PX.titolo, colore: C(rc, "testo"), g: "contatore" });
}

const PIANI = { mappa: pianoMappa, documento: pianoDocumento, schema: pianoSchema, ingressi: pianoIngressi, permessi: pianoPermessi, avvisi: pianoAvvisi };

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
  const gruppo = h("div", { class: "bc-gruppo" });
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
    else figli.push(h("p", { class: "bc-attesa", "aria-live": "polite" }, E.attesa));
    const ora = riepilogo(sc, stato);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "bc-riepilogo" }, ...ora.map((r) => h("div", { class: prima && (prima.find((x) => x.id === r.id) || {}).valore !== r.valore ? "cambiato" : "" }, h("span", {}, r.etichetta), h("b", {}, r.valore)))));
    const nota = voce(sc.note, stato.formato, "scenario.note");
    if (nota) figli.push(h("p", { class: "bc-nota" }, nota));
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
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}${def.mono ? " bc-mono" : ""}`, onclick: () => premi(id) }, def.etichetta));
        primo = false;
      }
    }
    gruppo.append(h("button", { class: "btn bc-ricomincia", onclick: () => premi("ricomincia") }, E.ricomincia));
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
