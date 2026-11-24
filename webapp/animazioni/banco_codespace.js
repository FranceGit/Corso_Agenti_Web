// Lezioni del NUCLEO di O6 «Il laboratorio in cloud» (LOTTO 2, PO6.N1…PO6.N8), con il kit delle animazioni
// (contesto.kit). Un solo banco per tutto il modulo: il Codespace visto da otto lati, uno per scheda. Ogni scheda
// sceglie nello scenario il «formato» della scena:
//   file      il file che prepara il Codespace, una riga alla volta, e che cosa succede se ne manca una
//   macchina  tre macchine e la quota del mese: quante ore-core consuma un'ora di lavoro
//   giornata  la linea di una giornata: la pausa a Codespace acceso, lo stop, la fine della quota
//   armadio   i Codespace fermi: lo spazio che occupano, la cancellazione dopo i giorni di conservazione, il file non mandato
//   segreto   dove sta la chiave: nel file del repo oppure nel segreto del Codespace; il controllo presente/assente
//   porte     chi apre il CRM del Codespace con la porta privata e con la porta pubblica
//   squadra   due persone sullo stesso repo: tutti sulla linea principale, oppure un ramo a testa e la pull request
//   casi      una situazione alla volta: quale mossa fai?
// La scena è un «piano» calcolato da una funzione pura (pianoScena): elenco di rettangoli, linee e testi già andati a
// capo, ciascuno con il riquadro in cui deve stare (le prove lo controllano per ogni passo e dopo ogni comando).
// Nessun testo e nessun numero di contenuto in questo file: tutto arriva dallo scenario della lezione (layout sì).

const COMPONENTE = "banco_codespace";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14 };
const INTER = 1.3; // interlinea, come kit.TIPO.interlinea
const MONO = 0.62; // larghezza di un carattere monospazio in frazioni del corpo (come kit.larghezzaStimata)
const RIGA = PX.testo * INTER;
const TESTATA = 26; // altezza della fascia col titolo di una carta

export const FORMATI = ["file", "macchina", "giornata", "armadio", "segreto", "porte", "squadra", "casi"];
const CHIAVI_V = {
  file: ["viste", "tolta", "creato"],
  macchina: ["macchina", "ore", "consumate", "ultima", "conti"],
  giornata: ["pausa", "quota_finita"],
  armadio: ["giorni", "gb_giorni", "cancellati", "file", "scaduto"],
  segreto: ["nel_file", "nel_repo", "segreto", "arrivato", "controllo"],
  porte: ["visibilita", "provato"],
  squadra: ["modo", "pushati", "rifiutato", "pr"],
  casi: ["casi", "indice", "scelta", "controllato", "giusti"],
};
const AZIONI_FISSE = {
  file: ["riga_dopo", "interruttore", "crea"],
  macchina: ["macchina", "lavora", "conto"],
  giornata: ["pausa_accesa", "pausa_ferma", "fine_quota"],
  armadio: ["giorno", "cancella", "mese", "commit", "push"],
  segreto: ["scrivi", "push", "togli", "crea_segreto", "controlla", "riapri"],
  porte: ["visibilita", "apri"],
  squadra: ["tutti_main", "rami", "apri_pr", "unisci"],
  casi: ["controlla", "caso_dopo"],
};
const PREFISSI = { squadra: ["push_"], casi: ["mossa_"] };
// le scelte della finestra 3 (un gruppo di opzioni, non un bottone): formato → comando → dove stanno le opzioni
const SCELTE = {
  macchina: { macchina: (sc) => sc.macchina.macchine },
  porte: { visibilita: (sc) => sc.porte.visibilita },
};
const STATI_FILE = ["modificato", "commit", "github", "perso"];
const TIPI_BLOCCO = ["lavoro", "pausa"];

const STILE = `
.lz-${COMPONENTE} .bc-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bc-gruppo .btn { justify-content: flex-start; width: 100%; text-align: left; }
.lz-${COMPONENTE} .bc-gruppo .btn.bc-mono { font-family: var(--mono, monospace); font-size: .82rem; }
.lz-${COMPONENTE} .bc-gruppo .btn.bc-ricomincia { justify-content: center; }
.lz-${COMPONENTE} .bc-gruppo h4 { margin: 6px 0 0; font-size: 14px; }
.lz-${COMPONENTE} .bc-gruppo .segmentato { flex-wrap: wrap; }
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
const intero = (x, dove) => { if (!Number.isInteger(x) || x < 0) throw new Error(`${COMPONENTE}: ${dove} deve essere un intero non negativo, non «${x}»`); return x; };
const positivo = (x, dove) => { if (!(Number.isFinite(x) && x > 0)) throw new Error(`${COMPONENTE}: ${dove} deve essere un numero maggiore di zero, non «${x}»`); return x; };
const bool = (x, dove) => { if (typeof x !== "boolean") throw new Error(`${COMPONENTE}: ${dove} deve essere vero o falso, non «${x}»`); return x; };

/** Valori per i segnaposto della nota della scena: i numeri e i testi semplici dei dati del formato (RIPRESA O6, punto 8:
 * i valori d'esempio della nota si leggono dallo scenario, non si riscrivono a mano nel testo). */
export function valoriNota(sc, formato) {
  const D = voce(sc, formato, "scenario");
  return Object.fromEntries(Object.entries(D).filter(([, x]) => typeof x === "number" || typeof x === "string"));
}

/** Un numero come lo legge lo studente: intero se lo è, altrimenti con un decimale e la virgola della lingua. */
export function numero(sc, x) {
  const r = Math.round(x * 10) / 10;
  return Number.isInteger(r) ? String(r) : String(r).replace(".", E_(sc, "virgola"));
}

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
/** L'etichetta di un bottone nello stato dato (l'interruttore del formato «file» ha due nomi: togli e rimetti). */
export function etichettaComando(sc, st, id) {
  const def = voce(sc.comandi, id, "scenario.comandi");
  if (id === "interruttore" && st.v.tolta) return voce(def, "etichetta_alt", "scenario.comandi.interruttore");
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
  if (st.formato === "file") {
    if (intero(v.viste, "viste") > D.righe.length) throw new Error(`${COMPONENTE}: viste ${v.viste} oltre le righe del file`);
    bool(v.tolta, "tolta");
    if (![null, "ok", "manca"].includes(v.creato)) throw new Error(`${COMPONENTE}: creato «${v.creato}»`);
    trova(D.righe, D.riga_tolta, "scenario.file.righe");
  }
  if (st.formato === "macchina") {
    trova(D.macchine, v.macchina, "scenario.macchina.macchine");
    if (v.ultima !== null) trova(D.macchine, v.ultima, "scenario.macchina.macchine");
    intero(v.ore, "ore");
    intero(v.consumate, "consumate");
    if (intero(v.conti, "conti") > D.macchine.length) throw new Error(`${COMPONENTE}: conti ${v.conti} oltre le macchine`);
    positivo(D.quota_ore_core, "scenario.macchina.quota_ore_core");
    for (const m of D.macchine) positivo(m.core, `core della macchina «${m.id}»`);
  }
  if (st.formato === "giornata") {
    if (![null, "accesa", "ferma"].includes(v.pausa)) throw new Error(`${COMPONENTE}: pausa «${v.pausa}»`);
    bool(v.quota_finita, "quota_finita");
    for (const b of D.blocchi) { if (!TIPI_BLOCCO.includes(b.tipo)) throw new Error(`${COMPONENTE}: blocco «${b.id}» di tipo «${b.tipo}»`); positivo(b.minuti, `minuti del blocco «${b.id}»`); }
    if (D.blocchi.filter((b) => b.tipo === "pausa").length !== 1) throw new Error(`${COMPONENTE}: la giornata deve avere una sola pausa`);
    positivo(D.inattivita_minuti, "scenario.giornata.inattivita_minuti");
    positivo(D.core, "scenario.giornata.core");
  }
  if (st.formato === "armadio") {
    intero(v.giorni, "giorni");
    if (!(Number.isFinite(v.gb_giorni) && v.gb_giorni >= 0)) throw new Error(`${COMPONENTE}: gb_giorni «${v.gb_giorni}»`);
    for (const id of v.cancellati) trova(D.lista, id, "scenario.armadio.lista");
    if (!STATI_FILE.includes(v.file)) throw new Error(`${COMPONENTE}: file «${v.file}» (ammessi ${STATI_FILE.join(", ")})`);
    bool(v.scaduto, "scaduto");
    if (D.lista.filter((c) => c.vecchio).length !== 1 || D.lista.filter((c) => c.file).length !== 1) throw new Error(`${COMPONENTE}: serve un solo Codespace «vecchio» e un solo Codespace con il file`);
    for (const k of ["quota_gb", "giorni_mese", "conservazione_giorni"]) positivo(D[k], `scenario.armadio.${k}`);
  }
  if (st.formato === "segreto") {
    for (const k of ["nel_file", "nel_repo", "segreto", "arrivato"]) bool(v[k], k);
    if (![null, "presente", "assente"].includes(v.controllo)) throw new Error(`${COMPONENTE}: controllo «${v.controllo}»`);
  }
  if (st.formato === "porte") {
    trova(D.visibilita, v.visibilita, "scenario.porte.visibilita");
    bool(v.provato, "provato");
    if (D.visitatori.filter((x) => x.proprietario).length !== 1) throw new Error(`${COMPONENTE}: serve un solo visitatore proprietario del Codespace`);
  }
  if (st.formato === "squadra") {
    if (!["main", "rami"].includes(v.modo)) throw new Error(`${COMPONENTE}: modo «${v.modo}»`);
    for (const id of v.pushati) trova(D.persone, id, "scenario.squadra.persone");
    if (v.rifiutato !== null) trova(D.persone, v.rifiutato, "scenario.squadra.persone");
    if (![null, "aperta", "unita"].includes(v.pr)) throw new Error(`${COMPONENTE}: pr «${v.pr}»`);
    trova(D.persone, D.autore_pr, "scenario.squadra.persone");
    for (const c of st.comandi.filter((x) => x.startsWith("push_"))) trova(D.persone, c.slice(5), "scenario.squadra.persone");
    if (D.lettere.length < D.persone.length) throw new Error(`${COMPONENTE}: servono almeno ${D.persone.length} lettere per i commit nuovi`);
  }
  if (st.formato === "casi") {
    if (!v.casi.length) throw new Error(`${COMPONENTE}: passo «casi» senza casi`);
    for (const id of v.casi) {
      const c = trova(D.elenco, id, "scenario.casi.elenco");
      trova(c.mosse, c.giusto, `scenario.casi.elenco.${id}.mosse`);
      for (const m of D.mosse) { trova(c.mosse, m, `scenario.casi.elenco.${id}.mosse`); voce(c.spiega, m, `scenario.casi.elenco.${id}.spiega`); }
    }
    for (const c of st.comandi.filter((x) => x.startsWith("mossa_"))) if (!D.mosse.includes(c.slice(6))) throw new Error(`${COMPONENTE}: mossa «${c.slice(6)}» assente da scenario.casi.mosse`);
  }
  return true;
}

// ------------------------------------------------------------------ regole di ogni scena (pure)

/** macchina: quante ore di lavoro dà la quota con una macchina (quota : core). */
export function oreDiLavoro(sc, idMacchina) {
  return sc.macchina.quota_ore_core / trova(sc.macchina.macchine, idMacchina, "scenario.macchina.macchine").core;
}

/** giornata: i minuti di accensione della giornata: tutti quelli di lavoro, più l'attesa dell'arresto se vai in pausa senza fermarlo. */
export function minutiGiornata(sc, pausa) {
  const D = sc.giornata;
  const lavoro = D.blocchi.filter((b) => b.tipo === "lavoro").reduce((a, b) => a + b.minuti, 0);
  const p = D.blocchi.find((b) => b.tipo === "pausa");
  const vuoto = pausa === "accesa" ? Math.min(D.inattivita_minuti, p.minuti) : 0;
  return { lavoro, vuoto, accesi: lavoro + vuoto, ore_core: ((lavoro + vuoto) * D.core) / 60, ore_core_vuoto: (vuoto * D.core) / 60 };
}
/** giornata: una durata in minuti scritta come «4 ore e 30 minuti», con i testi dello scenario. */
export function durata(sc, minuti) {
  const E = sc.etichette;
  const h = Math.floor(minuti / 60), m = minuti % 60;
  const e = (k) => voce(E, k, "scenario.etichette");
  if (!h) return riempi(e("solo_minuti"), { m });
  const ore = h === 1 ? e("una_ora") : riempi(e("solo_ore"), { h });
  return m ? riempi(e("ore_e_minuti"), { ore, m }) : ore;
}

/** armadio: i Codespace che esistono ancora (non cancellati da te, non cancellati da GitHub). */
export function codespaceRimasti(sc, v) {
  return v.scaduto ? [] : sc.armadio.lista.filter((c) => !v.cancellati.includes(c.id));
}
/** armadio: GB occupati adesso e percentuale dello spazio del mese già consumata. */
export function spazio(sc, v) {
  const D = sc.armadio;
  const gb = codespaceRimasti(sc, v).reduce((a, c) => a + c.gb, 0);
  return { gb, percento: Math.min(100, Math.round((1000 * v.gb_giorni) / (D.quota_gb * D.giorni_mese)) / 10) };
}

/** porte: chi arriva all'elenco dei contatti con la visibilità data (id dei visitatori). */
export function chiEntra(sc, idVisibilita) {
  const vis = trova(sc.porte.visibilita, idVisibilita, "scenario.porte.visibilita");
  return sc.porte.visitatori.filter((x) => vis.tutti || x.proprietario).map((x) => x.id);
}

/** squadra: la lettera del commit di una persona (lettere consecutive, nell'ordine in cui i commit compaiono). */
export function letteraDi(sc, v, idPersona) {
  const D = sc.squadra;
  const ordine = [...v.pushati, ...(v.rifiutato !== null ? [v.rifiutato] : [])];
  const i = ordine.indexOf(idPersona);
  return i < 0 ? null : D.lettere[i];
}
/** squadra: i commit su ogni linea di GitHub: { main: [lettere], rami: [{persona, ramo, lettere}] }. */
export function lineeGitHub(sc, v) {
  const D = sc.squadra;
  const main = [...D.commit_iniziali];
  const rami = [];
  if (v.modo === "main") for (const id of v.pushati) main.push(letteraDi(sc, v, id));
  else for (const p of D.persone) {
    const l = v.pushati.includes(p.id) ? [letteraDi(sc, v, p.id)] : [];
    rami.push({ persona: p.id, ramo: p.ramo, lettere: l });
    if (v.pr === "unita" && p.id === D.autore_pr) main.push(...l);
  }
  return { main, rami };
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

  if (s.formato === "file") {
    if (azione === "riga_dopo") {
      if (v.viste >= D.righe.length) return fine("avviso", "esito_righe_finite", { n: D.righe.length });
      v.viste += 1;
      const r = D.righe[v.viste - 1];
      eventi.push({ tipo: "entra", g: `riga_${r.id}` }, { tipo: "pausa" }, { tipo: "entra", g: `effetto_${r.id}` });
      return dice("ok", r.esito);
    }
    if (azione === "interruttore") {
      v.tolta = !v.tolta;
      v.creato = null;
      eventi.push({ tipo: "pulsa", g: `riga_${D.riga_tolta}` });
      return fine("avviso", v.tolta ? "esito_tolta" : "esito_rimessa");
    }
    v.creato = v.tolta ? "manca" : "ok";
    eventi.push({ tipo: v.tolta ? "scuoti" : "entra", g: "terminale" });
    return fine(v.tolta ? "male" : "ok", v.tolta ? "esito_crea_manca" : "esito_crea_ok");
  }

  if (s.formato === "macchina") {
    if (azione === "lavora") {
      const m = trova(D.macchine, v.macchina, "scenario.macchina.macchine");
      if (v.consumate + m.core > D.quota_ore_core) return fine("male", "esito_quota_finita", { quota: D.quota_ore_core });
      v.ore += 1;
      v.consumate += m.core;
      v.ultima = m.id;
      eventi.push({ tipo: "pulsa", g: `macchina_${m.id}` }, { tipo: "pulsa", g: "barra" }, { tipo: "entra", g: "conto" });
      return fine("ok", "esito_lavora", { core: m.core, consumate: v.consumate, rimaste: D.quota_ore_core - v.consumate, quota: D.quota_ore_core });
    }
    if (v.conti >= D.macchine.length) return fine("avviso", "esito_conti_finiti");
    v.conti += 1;
    const m = D.macchine[v.conti - 1];
    eventi.push({ tipo: "entra", g: `divisione_${m.id}` });
    return fine("ok", "esito_conto", { quota: D.quota_ore_core, core: m.core, ore: numero(sc, oreDiLavoro(sc, m.id)) });
  }

  if (s.formato === "giornata") {
    if (azione === "fine_quota") {
      if (v.quota_finita) return fine("avviso", "esito_quota_gia");
      v.quota_finita = true;
      eventi.push({ tipo: "scuoti", g: "quota" });
      return fine("male", "esito_fine_quota");
    }
    v.pausa = azione === "pausa_accesa" ? "accesa" : "ferma";
    const m = minutiGiornata(sc, v.pausa);
    eventi.push({ tipo: "entra", g: "pausa" }, { tipo: "pausa" }, { tipo: "pulsa", g: "contatore" });
    const val = { vuoto: m.vuoto, inattivita: D.inattivita_minuti, ore_core: numero(sc, m.ore_core), ore_core_vuoto: numero(sc, m.ore_core_vuoto), giorni: D.giorni_esempio, totale: numero(sc, m.ore_core_vuoto * D.giorni_esempio) };
    return fine(v.pausa === "accesa" ? "avviso" : "ok", v.pausa === "accesa" ? "esito_pausa_accesa" : "esito_pausa_ferma", val);
  }

  if (s.formato === "armadio") {
    const conserva = D.conservazione_giorni;
    const passa = (giorni) => {
      v.gb_giorni += spazio(sc, v).gb * giorni;
      v.giorni += giorni;
      if (v.giorni >= conserva) { v.scaduto = true; if (v.file !== "github") v.file = "perso"; }
    };
    const val = () => ({ giorni: v.giorni, conserva, percento: numero(sc, spazio(sc, v).percento), gb: spazio(sc, v).gb, file: D.file });
    if (azione === "giorno" || azione === "mese") {
      if (v.scaduto) return fine("avviso", "esito_niente_rimasto", val());
      passa(azione === "giorno" ? 1 : conserva);
      eventi.push({ tipo: "pulsa", g: "barra_spazio" });
      if (v.scaduto) {
        eventi.push({ tipo: "scuoti", g: "elenco" }, { tipo: "pulsa", g: "github" });
        return fine(v.file === "github" ? "ok" : "male", v.file === "github" ? "esito_scaduto_salvo" : "esito_scaduto_perso", val());
      }
      return fine("avviso", "esito_giorno", val());
    }
    if (v.scaduto) return fine("avviso", "esito_niente_rimasto", val());
    if (azione === "cancella") {
      const vecchio = D.lista.find((c) => c.vecchio);
      if (v.cancellati.includes(vecchio.id)) return fine("avviso", "esito_cancella_gia");
      v.cancellati.push(vecchio.id);
      eventi.push({ tipo: "pulsa", g: `cs_${vecchio.id}` });
      return fine("ok", "esito_cancella", { ...val(), nome: vecchio.nome });
    }
    if (azione === "commit") {
      if (v.file !== "modificato") return fine("avviso", "esito_commit_niente");
      v.file = "commit";
      eventi.push({ tipo: "pulsa", g: "file" });
      return fine("avviso", "esito_commit", val());
    }
    if (v.file === "modificato") return fine("avviso", "esito_push_senza_commit");
    if (v.file === "github") return fine("avviso", "esito_push_gia");
    v.file = "github";
    eventi.push({ tipo: "pulsa", g: "file" }, { tipo: "entra", g: "github" });
    return fine("ok", "esito_push", val());
  }

  if (s.formato === "segreto") {
    const val = { nome: D.nome };
    if (azione === "scrivi") {
      if (v.nel_file) return fine("avviso", "esito_scrivi_gia", val);
      v.nel_file = true;
      eventi.push({ tipo: "pulsa", g: "repo" });
      return fine("avviso", "esito_scrivi", val);
    }
    if (azione === "togli") {
      if (!v.nel_file) return fine("avviso", "esito_togli_niente", val);
      v.nel_file = false;
      eventi.push({ tipo: "pulsa", g: "repo" });
      return fine(v.nel_repo ? "avviso" : "ok", v.nel_repo ? "esito_togli_tardi" : "esito_togli", val);
    }
    if (azione === "push") {
      eventi.push({ tipo: v.nel_file ? "scuoti" : "pulsa", g: "repo" });
      if (v.nel_file) { v.nel_repo = true; return fine("male", "esito_push_chiave", val); }
      return fine(v.nel_repo ? "avviso" : "ok", v.nel_repo ? "esito_push_resta" : "esito_push_pulito", val);
    }
    if (azione === "crea_segreto") {
      if (v.segreto) return fine("avviso", "esito_segreto_gia", val);
      v.segreto = true;
      v.controllo = null;
      eventi.push({ tipo: "entra", g: "impostazioni" });
      return fine("ok", "esito_crea_segreto", val);
    }
    if (azione === "riapri") {
      v.arrivato = v.segreto;
      v.controllo = null;
      eventi.push({ tipo: "pulsa", g: "terminale" });
      return fine(v.arrivato ? "ok" : "avviso", v.arrivato ? "esito_riapri" : "esito_riapri_vuoto", val);
    }
    v.controllo = v.arrivato ? "presente" : "assente";
    eventi.push({ tipo: v.arrivato ? "entra" : "scuoti", g: "terminale" });
    if (v.arrivato) return fine("ok", "esito_presente", val);
    return fine("male", v.segreto ? "esito_assente_da_riaprire" : "esito_assente", val);
  }

  if (s.formato === "porte") {
    const vis = trova(D.visibilita, v.visibilita, "scenario.porte.visibilita");
    v.provato = true;
    const dentro = chiEntra(sc, vis.id);
    for (const x of D.visitatori) eventi.push({ tipo: dentro.includes(x.id) ? "entra" : "scuoti", g: `visitatore_${x.id}` }, { tipo: "pausa" });
    eventi.push({ tipo: "pulsa", g: "contatore" });
    return dice(vis.tutti ? "male" : "ok", vis.esito_apri, { n: dentro.length, totale: D.visitatori.length });
  }

  if (s.formato === "squadra") {
    const azzera = () => { v.pushati = []; v.rifiutato = null; v.pr = null; };
    const autore = trova(D.persone, D.autore_pr, "scenario.squadra.persone");
    if (azione === "tutti_main") { v.modo = "main"; azzera(); eventi.push({ tipo: "pulsa", g: "github" }); return fine("avviso", "esito_tutti_main"); }
    if (azione === "rami") {
      v.modo = "rami";
      azzera();
      for (const p of D.persone) eventi.push({ tipo: "entra", g: `persona_${p.id}` }, { tipo: "pausa" });
      return fine("ok", "esito_rami", { comando: riempi(D.comando_ramo, { ramo: autore.ramo }), ramo: autore.ramo });
    }
    if (azione === "apri_pr") {
      if (v.modo !== "rami" || !v.pushati.includes(autore.id)) return fine("avviso", "esito_pr_prima", { nome: autore.nome });
      if (v.pr !== null) return fine("avviso", "esito_pr_gia");
      v.pr = "aperta";
      eventi.push({ tipo: "entra", g: "pr" });
      return fine("ok", "esito_pr_aperta", { nome: autore.nome, ramo: autore.ramo, lettera: letteraDi(sc, v, autore.id) });
    }
    if (azione === "unisci") {
      if (v.pr === "unita") return fine("avviso", "esito_pr_gia_unita");
      if (v.pr !== "aperta") return fine("avviso", "esito_unisci_prima");
      v.pr = "unita";
      eventi.push({ tipo: "pulsa", g: "pr" }, { tipo: "pausa" }, { tipo: "pulsa", g: "linea_main" });
      return fine("ok", "esito_unita", { nome: autore.nome, lettera: letteraDi(sc, v, autore.id) });
    }
    const p = trova(D.persone, azione.slice(5), "scenario.squadra.persone");
    if (v.pushati.includes(p.id)) return fine("avviso", "esito_push_gia_fatto", { nome: p.nome });
    if (v.modo === "main" && v.pushati.length > 0) {
      v.rifiutato = p.id;
      eventi.push({ tipo: "scuoti", g: `persona_${p.id}` });
      return fine("male", "esito_push_rifiutato", { nome: p.nome, primo: trova(D.persone, v.pushati[0], "persone").nome, lettera: letteraDi(sc, v, p.id), messaggio: D.messaggio_rifiuto });
    }
    if (v.rifiutato === p.id) v.rifiutato = null;
    v.pushati.push(p.id);
    eventi.push({ tipo: "pulsa", g: `persona_${p.id}` }, { tipo: "entra", g: v.modo === "main" ? "linea_main" : `linea_${p.id}` });
    return fine("ok", v.modo === "main" ? "esito_push_main" : "esito_push_ramo", { nome: p.nome, ramo: p.ramo, lettera: letteraDi(sc, v, p.id) });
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
    if (v.scelta === null) return fine("avviso", "esito_prima_mossa");
    const giusto = v.scelta === caso.giusto;
    const spiega = voce(caso.spiega, v.scelta, `scenario.casi.elenco.${caso.id}.spiega`);
    eventi.push({ tipo: "pausa" }, { tipo: giusto ? "pulsa" : "scuoti", g: `mossa_${v.scelta}` });
    // una mossa sbagliata dello studente non è un guasto: avviso, non rosso; si può riprovare
    if (!giusto) return dice("avviso", `${T(sc, "sbagliato")} ${spiega}`);
    v.controllato = true;
    if (!v.giusti.includes(caso.id)) v.giusti.push(caso.id);
    return dice("ok", `${T(sc, "giusto")} ${spiega}`);
  }
  const m = azione.slice(6);
  if (v.controllato) return fine("avviso", "esito_gia_controllato");
  v.scelta = m;
  return fine("avviso", "esito_mossa", { mossa: voce(voce(sc.comandi, azione, "scenario.comandi"), "etichetta", azione) });
}

/** Cambia una scelta della finestra 3 (macchina, visibilità). Ogni opzione porta la sua frase per la finestra 4. */
export function scegli(sc, stato, scelta, valore) {
  if (!eScelta(stato.formato, scelta)) throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
  const s = copia(stato);
  const opz = trova(SCELTE[s.formato][scelta](sc), valore, `scenario.${s.formato} (${scelta})`);
  s.v[scelta] = opz.id;
  if (s.formato === "porte") s.v.provato = false;
  const g = s.formato === "macchina" ? `macchina_${opz.id}` : "crm";
  return { stato: s, eventi: [{ tipo: "pulsa", g }], esito: { classe: "avviso", testo: voce(opz, "esito_scelta", `opzione ${opz.id}`) } };
}

/** Contatori della finestra 4 («Adesso»): [{id, etichetta, valore}]. */
export function riepilogo(sc, stato) {
  const v = stato.v;
  const E = sc.etichette;
  const D = sc[stato.formato];
  const no = voce(E, "non_ancora", "scenario.etichette");
  const r = (id, valore) => ({ id, etichetta: voce(E, `rie_${id}`, "scenario.etichette"), valore: String(valore) });
  const e = (k) => voce(E, k, "scenario.etichette");
  if (stato.formato === "file") return [r("righe", riempi(e("k_di_n"), { k: v.viste, n: D.righe.length })), r("riga_tolta", e(v.tolta ? "tolta" : "presente")), r("codespace", v.creato === null ? e("non_creato") : e(v.creato === "ok" ? "creato_ok" : "creato_manca"))];
  if (stato.formato === "macchina") return [r("macchina", trova(D.macchine, v.macchina, "macchine").etichetta), r("ore", v.ore), r("consumate", v.consumate), r("rimaste", D.quota_ore_core - v.consumate)];
  if (stato.formato === "giornata") {
    const m = minutiGiornata(sc, v.pausa);
    return [r("pausa", v.pausa === null ? no : e(v.pausa === "accesa" ? "pausa_accesa" : "pausa_ferma")), r("vuoto", riempi(e("minuti"), { m: m.vuoto })), r("ore_core", numero(sc, m.ore_core)), r("quota", e(v.quota_finita ? "quota_finita" : "quota_disponibile"))];
  }
  if (stato.formato === "armadio") {
    const sp = spazio(sc, v);
    return [r("giorni", v.giorni), r("codespace", codespaceRimasti(sc, v).length), r("spazio", riempi(e("percento"), { p: numero(sc, sp.percento) })), r("ore", 0), r("file", e(`file_${v.file}`))];
  }
  if (stato.formato === "segreto") return [r("nel_file", e(v.nel_file ? "si" : "no")), r("nel_repo", e(v.nel_repo ? "si" : "no")), r("segreto", e(v.segreto ? "si" : "no")), r("controllo", v.controllo === null ? no : e(v.controllo))];
  if (stato.formato === "porte") return [r("visibilita", trova(D.visibilita, v.visibilita, "visibilita").etichetta), r("vedono", v.provato ? chiEntra(sc, v.visibilita).length : no)];
  if (stato.formato === "squadra") {
    const l = lineeGitHub(sc, v);
    return [r("modo", e(v.modo === "main" ? "modo_main" : "modo_rami")), r("su_main", l.main.join(" ")), r("rifiutato", v.rifiutato === null ? e("nessuno") : trova(D.persone, v.rifiutato, "persone").nome), r("pr", e(v.pr === null ? "pr_no" : `pr_${v.pr}`))];
  }
  return [r("caso", riempi(e("k_di_n"), { k: v.indice + 1, n: v.casi.length })), r("giusti", v.giusti.length)];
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
    /** Riquadro scuro del terminale; tipi di riga: comando, risposta, errore, ok. */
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
    /** Una barra con il nome a sinistra, il valore a destra e la parte piena in proporzione (quota fra 0 e 1). */
    barra(b, nome, valore, quota, o = {}) {
      const ruolo = o.ruolo || "ok";
      this.rett(b, { g: o.g });
      this.testo(b, b.x + 12, b.y + 22, nome, { peso: 800, w: b.w * 0.5, g: o.g });
      this.testo(b, b.x + b.w - 12, b.y + 22, valore, { ancora: "end", w: b.w * 0.42, peso: 800, colore: C(ruolo, "testo"), g: o.g });
      const pista = { x: b.x + 12, y: b.y + 32, w: b.w - 24, h: 18 };
      this.rett(pista, { rx: 6, fill: C("neutro", "chiaro"), stroke: C("neutro"), sw: 1, g: o.g });
      const q = Math.max(0, Math.min(1, quota));
      if (q > 0) this.rett({ x: pista.x, y: pista.y, w: Math.max(4, pista.w * q), h: pista.h }, { rx: 6, fill: C(ruolo), stroke: "none", sw: 0, g: o.g });
      if (o.sotto) this.testo(b, b.x + 12, b.y + 68, o.sotto, { colore: C("tenue"), g: o.g });
    },
  };
}

function pianoFile(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.file, C = A.C;
  const file = { x: 16, y: 40, w: 568, h: 250 }, cs = { x: 16, y: 296, w: 300, h: 136 }, term = { x: 324, y: 296, w: 260, h: 136 };
  // la legenda del codice è il titolo della carta: sta sopra la prima riga di codice
  let y = A.carta(file, E.legenda_file, { ruolo: "dato" });
  D.righe.forEach((r, i) => {
    const vista = i < v.viste;
    const tolta = v.tolta && r.id === D.riga_tolta;
    const g = `riga_${r.id}`;
    const nCodice = A.righe(r.codice, file.w - 24, { mono: true });
    // l'altezza della riga non cambia quando compare la spiegazione: si riserva il posto per il testo più lungo
    const nSotto = Math.max(...[r.spiega, E.riga_da_leggere, E.riga_tolta].map((x) => A.righe(x, file.w - 24)));
    const h = (nCodice + nSotto) * RIGA + 2;
    if (vista || tolta) A.rett({ x: file.x + 6, y: y - 14, w: file.w - 12, h }, { rx: 4, fill: tolta ? C("errore", "chiaro") : C("azione", "chiaro"), stroke: tolta ? C("errore") : C("azione"), sw: 1, g });
    const yy = A.testo(file, file.x + 12, y, r.codice, { mono: true, peso: vista ? 700 : 500, colore: tolta ? C("tenue") : C("inchiostro"), g });
    A.testo(file, file.x + 12, yy, tolta ? E.riga_tolta : vista ? r.spiega : E.riga_da_leggere, { colore: tolta ? C("errore", "testo") : vista ? C("agente", "testo") : C("tenue"), peso: tolta ? 700 : 500, g });
    y += h + 4;
  });
  y = A.carta(cs, E.codespace_titolo, { ruolo: v.creato === "manca" ? "errore" : "agente" });
  const visti = D.righe.filter((r, i) => i < v.viste);
  if (!visti.length) A.testo(cs, cs.x + 10, y, E.codespace_vuoto, { colore: C("tenue") });
  for (const r of visti) {
    const tolta = v.tolta && r.id === D.riga_tolta;
    y = A.testo(cs, cs.x + 10, y, tolta ? r.effetto_tolta : r.effetto, { peso: tolta ? 700 : 500, colore: tolta ? C("errore", "testo") : C("inchiostro"), g: `effetto_${r.id}` });
  }
  A.terminale(term, E.terminale, v.creato === null ? [] : voce(D.terminale, v.creato, "scenario.file.terminale"), E.terminale_attesa, { g: "terminale" });
}

function pianoMacchina(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.macchina, C = A.C;
  const n = D.macchine.length;
  const wm = (568 - 8 * (n - 1)) / n;
  D.macchine.forEach((m, i) => {
    const b = { x: 16 + i * (wm + 8), y: 40, w: wm, h: 86 };
    const scelta = v.macchina === m.id;
    const g = `macchina_${m.id}`;
    A.rett(b, { stroke: scelta ? C("azione") : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C("azione", "chiaro") : C("carta"), g });
    const y = A.testo(b, b.x + 10, b.y + 22, m.etichetta, { peso: 800, colore: scelta ? C("azione", "testo") : C("inchiostro"), g });
    A.testo(b, b.x + 10, y + 2, riempi(E.macchina_sotto, { core: m.core }), { colore: C("tenue"), g });
  });
  const barra = { x: 16, y: 134, w: 568, h: 78 };
  A.barra(barra, E.barra_quota, riempi(E.barra_valore, { consumate: v.consumate, quota: D.quota_ore_core }), v.consumate / D.quota_ore_core, { ruolo: "avviso", g: "barra", sotto: riempi(E.barra_sotto, { rimaste: D.quota_ore_core - v.consumate }) });
  const conto = { x: 16, y: 220, w: 568, h: 52 };
  if (v.ultima === null) A.vuoto(conto, E.conto_vuoto, { g: "conto" });
  else {
    const m = trova(D.macchine, v.ultima, "scenario.macchina.macchine");
    A.rett(conto, { stroke: C("azione"), sw: 2, fill: C("azione", "chiaro"), g: "conto" });
    A.testo(conto, conto.x + 12, conto.y + 22, E.conto_titolo, { colore: C("tenue"), g: "conto" });
    A.testo(conto, conto.x + 12, conto.y + 22 + RIGA, riempi(E.conto_riga, { core: m.core }), { peso: 800, g: "conto" });
  }
  const tab = { x: 16, y: 280, w: 568, h: 152 };
  let y = A.carta(tab, riempi(E.tabella_titolo, { quota: D.quota_ore_core }), { ruolo: "dato" });
  D.macchine.forEach((m, i) => {
    const g = `divisione_${m.id}`;
    const vista = i < v.conti;
    A.testo(tab, tab.x + 12, y, m.etichetta, { w: 150, peso: 700 });
    A.testo(tab, tab.x + 170, y, vista ? riempi(E.divisione, { quota: D.quota_ore_core, core: m.core, ore: numero(sc, oreDiLavoro(sc, m.id)) }) : E.divisione_da_fare, { w: 380, peso: vista ? 800 : 500, colore: vista ? C("agente", "testo") : C("tenue"), g });
    y += RIGA + 8;
  });
}

function pianoGiornata(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.giornata, C = A.C;
  const linea = { x: 16, y: 40, w: 568, h: 132 };
  A.carta(linea, E.linea_titolo, { ruolo: "dato" });
  const totale = D.blocchi.reduce((a, b) => a + b.minuti, 0);
  const x0 = linea.x + 10, wl = linea.w - 20, yb = linea.y + 36, hb = 34;
  let x = x0;
  for (const b of D.blocchi) {
    const w = (wl * b.minuti) / totale;
    const cella = { x, y: yb, w, h: hb + 2 * RIGA + 10 };
    if (b.tipo === "lavoro") A.rett({ x, y: yb, w, h: hb }, { rx: 4, fill: C("ok", "chiaro"), stroke: C("ok"), sw: 1.5 });
    else {
      const vuoto = v.pausa === "accesa" ? (w * Math.min(D.inattivita_minuti, b.minuti)) / b.minuti : 0;
      A.rett({ x, y: yb, w, h: hb }, { rx: 4, fill: v.pausa === null ? C("carta") : C("neutro", "chiaro"), stroke: C("neutro"), sw: 1.5, dash: v.pausa === null ? "5 4" : null, g: "pausa" });
      if (vuoto > 0) A.rett({ x, y: yb, w: vuoto, h: hb }, { rx: 4, fill: C("avviso"), stroke: C("avviso", "testo"), sw: 1.5, g: "pausa" });
    }
    const yy = A.testo(cella, x + w / 2, yb + hb + 18, b.etichetta, { ancora: "middle", w: w - 8, peso: 700 });
    A.testo(cella, x + w / 2, yy, durata(sc, b.minuti), { ancora: "middle", w: w - 8, colore: C("tenue") });
    x += w;
  }
  const leg = { x: 16, y: 176, w: 568, h: 44 };
  const voci = [["ok", "leg_lavoro", "ok"], ["avviso", "leg_vuoto", "avviso"], ["neutro", "leg_fermo", "neutro"]];
  const wv = leg.w / voci.length;
  voci.forEach(([ruolo, k, chiaro], i) => {
    const b = { x: leg.x + i * wv, y: leg.y, w: wv, h: leg.h };
    A.rett({ x: b.x + 4, y: b.y + 5, w: 16, h: 16 }, { rx: 3, fill: ruolo === "avviso" ? C(ruolo) : C(chiaro, "chiaro"), stroke: C(ruolo), sw: 1.5 });
    A.testo(b, b.x + 26, b.y + 18, E[k], { w: wv - 30 });
  });
  const m = minutiGiornata(sc, v.pausa);
  const cont = { x: 16, y: 226, w: 568, h: 84 };
  const ruolo = m.vuoto > 0 ? "avviso" : "agente";
  let y = A.carta(cont, E.contatore_titolo, { ruolo, g: "contatore" });
  y = A.testo(cont, cont.x + 12, y, riempi(E.contatore_riga, { tempo: durata(sc, m.accesi), core: D.core, ore_core: numero(sc, m.ore_core) }), { peso: 800, g: "contatore" });
  A.testo(cont, cont.x + 12, y, v.pausa === null ? E.contatore_attesa : riempi(v.pausa === "accesa" ? E.contatore_vuoto : E.contatore_niente_vuoto, { vuoto: m.vuoto, ore_core_vuoto: numero(sc, m.ore_core_vuoto) }), { colore: m.vuoto > 0 ? C("avviso", "testo") : C("tenue"), peso: m.vuoto > 0 ? 700 : 500, g: "contatore" });
  const quota = { x: 16, y: 316, w: 568, h: 116 };
  if (!v.quota_finita) { A.vuoto(quota, E.quota_attesa, { g: "quota" }); return; }
  y = A.carta(quota, E.quota_titolo, { ruolo: "errore", bordo: C("errore"), sw: 2, g: "quota" });
  for (const r of D.quota_righe) y = A.testo(quota, quota.x + 12, y, r, { g: "quota" });
}

function pianoArmadio(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.armadio, C = A.C;
  const elenco = { x: 16, y: 40, w: 348, h: 232 }, gh = { x: 372, y: 40, w: 212, h: 232 };
  let y = A.carta(elenco, E.elenco_titolo, { ruolo: "agente", g: "elenco" });
  for (const c of D.lista) {
    const g = `cs_${c.id}`;
    const tuo = v.cancellati.includes(c.id);
    const via = tuo || v.scaduto;
    const h = (c.file ? 4 : 2) * RIGA + 6;
    const b = { x: elenco.x + 6, y: y - 14, w: elenco.w - 12, h };
    A.rett(b, { rx: 6, fill: via ? C("neutro", "chiaro") : C("carta"), stroke: via ? C("neutro") : C("linea"), sw: 1, dash: via ? "5 4" : null, g });
    A.testo(b, b.x + 8, y, c.nome, { peso: 800, w: 240, colore: via ? C("tenue") : C("inchiostro"), g });
    if (!via) A.testo(b, b.x + b.w - 8, y, riempi(E.gb, { gb: c.gb }), { ancora: "end", w: 70, peso: 700, colore: C("avviso", "testo"), g });
    let yy = A.testo(b, b.x + 8, y + RIGA, tuo ? E.cancellato_da_te : v.scaduto ? riempi(E.cancellato_da_github, { giorni: D.conservazione_giorni }) : E.fermo, { colore: via ? C("errore", "testo") : C("tenue"), peso: via ? 700 : 500, g });
    if (c.file) {
      const persa = v.file === "perso";
      yy = A.testo(b, b.x + 8, yy, riempi(E.file_riga, { file: D.file }), { mono: true, peso: 700, colore: via ? C("tenue") : C("inchiostro"), g: "file" });
      const k = via && v.file === "github" ? "file_qui_non_piu" : `file_dove_${v.file}`;
      A.testo(b, b.x + 8, yy, E[k], { colore: persa ? C("errore", "testo") : v.file === "github" ? C("tenue") : C("avviso", "testo"), peso: 700, g: "file" });
    }
    y += h + 8;
  }
  y = A.carta(gh, E.github_titolo, { ruolo: "dato", g: "github" });
  y = A.testo(gh, gh.x + 10, y, E.github_commit, { colore: C("tenue"), g: "github" });
  const lettere = [...D.commit_iniziali, ...(v.file === "github" ? [D.commit_nuovo] : [])];
  y = A.testo(gh, gh.x + 10, y, lettere.join("  "), { mono: true, peso: 800, g: "github" }) + 4;
  if (v.file === "github") {
    y = A.testo(gh, gh.x + 10, y, riempi(E.github_file_si, { lettera: D.commit_nuovo, file: D.file }), { peso: 700, colore: C("ok", "testo"), g: "github" });
  } else A.testo(gh, gh.x + 10, y, riempi(E.github_file_no, { file: D.file }), { colore: v.file === "perso" ? C("errore", "testo") : C("tenue"), peso: v.file === "perso" ? 700 : 500, g: "github" });
  const sp = spazio(sc, v);
  A.barra({ x: 16, y: 280, w: 568, h: 76 }, E.barra_spazio, riempi(E.percento, { p: numero(sc, sp.percento) }), sp.percento / 100, { ruolo: "avviso", g: "barra_spazio", sotto: riempi(E.barra_spazio_sotto, { gb: sp.gb, giorni: v.giorni }) });
  A.barra({ x: 16, y: 362, w: 568, h: 70 }, E.barra_ore, E.barra_ore_valore, 0, { ruolo: "ok", g: "barra_ore" });
}

function pianoSegreto(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.segreto, C = A.C;
  const imp = { x: 16, y: 40, w: 232, h: 236 }, repo = { x: 256, y: 40, w: 328, h: 236 }, term = { x: 16, y: 284, w: 568, h: 148 };
  let y = A.carta(imp, E.impostazioni_titolo, { ruolo: v.segreto ? "ok" : "neutro", g: "impostazioni" });
  y = A.testo(imp, imp.x + 10, y, D.strada, { peso: 700, g: "impostazioni" });
  y = A.testo(imp, imp.x + 10, y, D.strada_tradotta, { colore: C("tenue"), g: "impostazioni" }) + 6;
  y = A.testo(imp, imp.x + 10, y, v.segreto ? riempi(D.segreto_pieno, { nome: D.nome }) : E.segreto_vuoto, { mono: v.segreto, peso: 700, colore: v.segreto ? C("ok", "testo") : C("tenue"), g: "impostazioni" });
  A.testo(imp, imp.x + 10, y, v.segreto ? E.segreto_sotto : E.segreto_vuoto_sotto, { colore: C("tenue"), g: "impostazioni" });
  const guaio = v.nel_file || v.nel_repo;
  y = A.carta(repo, E.repo_titolo, { ruolo: guaio ? "errore" : "dato", g: "repo" });
  y = A.testo(repo, repo.x + 10, y, D.file_programma, { colore: C("tenue"), g: "repo" });
  y = A.testo(repo, repo.x + 10, y, v.nel_file ? riempi(D.riga_chiave, { nome: D.nome }) : D.riga_pulita, { mono: true, peso: 700, colore: v.nel_file ? C("errore", "testo") : C("inchiostro"), g: "repo" });
  y = A.testo(repo, repo.x + 10, y, v.nel_repo ? (v.nel_file ? E.repo_su_github : E.repo_resta) : v.nel_file ? E.repo_solo_file : E.repo_pulito, { peso: guaio ? 700 : 500, colore: guaio ? C("errore", "testo") : C("tenue"), g: "repo" }) + 6;
  y = A.testo(repo, repo.x + 10, y, D.file_devcontainer, { colore: C("tenue"), g: "repo" });
  y = A.testo(repo, repo.x + 10, y, riempi(D.riga_secrets, { nome: D.nome }), { mono: true, peso: 700, g: "repo" });
  A.testo(repo, repo.x + 10, y, E.riga_secrets_sotto, { colore: C("agente", "testo"), g: "repo" });
  const righe = v.controllo === null ? [] : [{ tipo: "comando", testo: `${D.prompt} ${riempi(D.comando_controllo, { nome: D.nome })}` }, { tipo: v.controllo === "presente" ? "ok" : "errore", testo: riempi(D.risposta_controllo, { nome: D.nome, esito: voce(D.parole, v.controllo, "scenario.segreto.parole") }) }];
  A.terminale(term, v.arrivato ? E.terminale_riaperto : E.terminale_acceso, righe, D.prompt, { g: "terminale" });
  if (v.controllo !== null) A.testo(term, term.x + 12, term.y + term.h - 14, E[`controllo_${v.controllo}`], { colore: C("linea"), g: "terminale" });
}

function pianoPorte(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.porte, C = A.C;
  const vis = trova(D.visibilita, v.visibilita, "scenario.porte.visibilita");
  const ind = { x: 16, y: 40, w: 568, h: 92 };
  let y = A.carta(ind, E.indirizzo_titolo, { ruolo: "dato" });
  y = A.testo(ind, ind.x + 12, y, D.indirizzo, { mono: true, peso: 700 });
  for (const p of D.pezzi) y = A.testo(ind, ind.x + 12, y, p, { colore: C("tenue") });
  const crm = { x: 16, y: 138, w: 250, h: 246 };
  const dentro = v.provato ? chiEntra(sc, vis.id) : [];
  y = A.carta(crm, E.crm_titolo, { ruolo: "agente", g: "crm" });
  y = A.testo(crm, crm.x + 10, y, riempi(E.crm_porta, { porta: D.porta }), { colore: C("tenue"), g: "crm" });
  y = A.testo(crm, crm.x + 10, y, riempi(E.crm_visibilita, { visibilita: vis.etichetta }), { peso: 800, colore: C(vis.tutti ? "errore" : "ok", "testo"), g: "crm" }) + 6;
  y = A.testo(crm, crm.x + 10, y, E.crm_contatti, { peso: 700, g: "crm" });
  for (const c of D.contatti) y = A.testo(crm, crm.x + 18, y, c, { g: "crm" });
  const hv = (crm.h - 4 * (D.visitatori.length - 1)) / D.visitatori.length;
  D.visitatori.forEach((x, i) => {
    const b = { x: 274, y: crm.y + i * (hv + 4), w: 310, h: hv };
    const g = `visitatore_${x.id}`;
    const entra = dentro.includes(x.id);
    const ruolo = !v.provato ? "neutro" : entra ? (x.proprietario ? "ok" : "errore") : "neutro";
    A.rett(b, { stroke: v.provato ? C(ruolo) : C("linea"), sw: v.provato ? 2.5 : 1.5, fill: v.provato ? C(ruolo, "chiaro") : C("carta"), g });
    let yy = A.testo(b, b.x + 10, b.y + 20, x.etichetta, { peso: 800, g });
    yy = A.testo(b, b.x + 10, yy, x.sotto, { colore: C("tenue"), g });
    A.testo(b, b.x + 10, yy, !v.provato ? E.non_provato : entra ? E.vede : x.non_entra, { peso: 700, colore: !v.provato ? C("tenue") : entra ? C(x.proprietario ? "ok" : "errore", "testo") : C("inchiostro"), g });
  });
  const cont = { x: 16, y: 390, w: 568, h: 42 };
  const troppi = dentro.length > 1;
  A.rett(cont, { stroke: troppi ? C("errore") : C("linea"), sw: troppi ? 2.5 : 1.5, fill: troppi ? C("errore", "chiaro") : C("carta"), g: "contatore" });
  A.testo(cont, cont.x + 12, cont.y + 26, E.contatore, { peso: 800, w: 420, g: "contatore" });
  A.testo(cont, cont.x + cont.w - 12, cont.y + 26, v.provato ? riempi(E.k_di_n, { k: dentro.length, n: D.visitatori.length }) : E.non_ancora, { ancora: "end", w: 110, peso: 800, colore: C(troppi ? "errore" : "agente", "testo"), g: "contatore" });
}

function pianoSquadra(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.squadra, C = A.C;
  const n = D.persone.length;
  const wp = (568 - 8 * (n - 1)) / n;
  D.persone.forEach((p, i) => {
    const b = { x: 16 + i * (wp + 8), y: 40, w: wp, h: 150 };
    const g = `persona_${p.id}`;
    const rif = v.rifiutato === p.id;
    const fatto = v.pushati.includes(p.id);
    let y = A.carta(b, riempi(E.persona_titolo, { nome: p.nome }), { ruolo: rif ? "errore" : `identita_${i + 1}`, g });
    y = A.testo(b, b.x + 10, y, riempi(E.lavora_su, { linea: v.modo === "main" ? D.nome_main : p.ramo }), { peso: 700, g });
    if (v.modo === "rami") y = A.testo(b, b.x + 10, y, riempi(D.comando_ramo, { ramo: p.ramo }), { mono: true, g });
    const l = letteraDi(sc, v, p.id);
    A.testo(b, b.x + 10, y + 4, rif ? riempi(E.push_rifiutato, { lettera: l }) : fatto ? riempi(E.push_fatto, { lettera: l }) : E.push_da_fare, { peso: rif || fatto ? 700 : 500, colore: rif ? C("errore", "testo") : fatto ? C("ok", "testo") : C("tenue"), g });
  });
  const gh = { x: 16, y: 198, w: 568, h: 166 };
  let y = A.carta(gh, E.github_titolo, { ruolo: "dato", g: "github" });
  const linee = lineeGitHub(sc, v);
  const riga = (g, nome, lettere, vuota, ruolo) => {
    A.testo(gh, gh.x + 12, y, nome, { w: 230, peso: 700, g });
    let x = gh.x + 250;
    for (const l of lettere) {
      A.rett({ x, y: y - 16, w: 26, h: 22 }, { rx: 11, fill: C(ruolo, "chiaro"), stroke: C(ruolo), sw: 1.5, g });
      A.testo({ x: x - 2, y: y - 18, w: 30, h: 26 }, x + 13, y, l, { ancora: "middle", w: 24, peso: 800, g });
      x += 34;
    }
    if (!lettere.length) A.testo(gh, x, y, vuota, { colore: C("tenue"), g });
    y += RIGA + 12;
  };
  riga("linea_main", riempi(E.linea_main, { main: D.nome_main }), linee.main, E.linea_vuota, "agente");
  linee.rami.forEach((r, i) => riga(`linea_${r.persona}`, riempi(E.linea_ramo, { ramo: r.ramo }), r.lettere, E.linea_vuota, `identita_${i + 1}`));
  if (v.modo === "main") A.testo(gh, gh.x + 12, y, E.nessun_ramo, { colore: C("tenue") });
  const pr = { x: 16, y: 372, w: 568, h: 60 };
  const autore = trova(D.persone, D.autore_pr, "scenario.squadra.persone");
  if (v.pr === null) { A.vuoto(pr, riempi(E.pr_attesa, { nome: autore.nome }), { g: "pr" }); return; }
  const unita = v.pr === "unita";
  A.rett(pr, { stroke: C(unita ? "ok" : "azione"), sw: 2, fill: C(unita ? "ok" : "azione", "chiaro"), g: "pr" });
  y = A.testo(pr, pr.x + 12, pr.y + 22, riempi(E.pr_titolo, { nome: autore.nome, ramo: autore.ramo, main: D.nome_main }), { peso: 800, g: "pr" });
  A.testo(pr, pr.x + 12, y, unita ? E.pr_stato_unita : E.pr_stato_aperta, { colore: C(unita ? "ok" : "azione", "testo"), peso: 700, g: "pr" });
}

function pianoCasi(sc, st, kit, A) {
  const v = st.v, E = sc.etichette, D = sc.casi, C = A.C;
  const caso = trova(D.elenco, v.casi[v.indice], "scenario.casi.elenco");
  const testa = { x: 16, y: 40, w: 568, h: 112 };
  let y = A.carta(testa, riempi(E.caso_n, { k: v.indice + 1, n: v.casi.length }), { ruolo: "agente", g: "caso" });
  y = A.testo(testa, testa.x + 12, y + 2, caso.situazione, { peso: 800, px: PX.titolo, g: "caso" });
  A.testo(testa, testa.x + 12, y + 2, caso.domanda, { colore: C("tenue"), g: "caso" });
  const wt = (568 - 8) / 2;
  D.mosse.forEach((id, i) => {
    const m = trova(caso.mosse, id, "mosse");
    const b = { x: 16 + (i % 2) * (wt + 8), y: 160 + Math.floor(i / 2) * 138, w: wt, h: 130 };
    const g = `mossa_${id}`;
    const scelta = v.scelta === id;
    const ruolo = scelta ? (v.controllato ? "ok" : "azione") : "neutro";
    A.rett(b, { stroke: scelta ? C(ruolo) : C("linea"), sw: scelta ? 3 : 1.5, fill: scelta ? C(ruolo, "chiaro") : C("carta"), g });
    const yy = A.testo(b, b.x + 10, b.y + 24, voce(voce(sc.comandi, g, "scenario.comandi"), "etichetta", g), { peso: 800, colore: scelta ? C(ruolo, "testo") : C("tenue"), g });
    A.testo(b, b.x + 10, yy + 2, m.testo, { g });
  });
}

const PIANI = { file: pianoFile, macchina: pianoMacchina, giornata: pianoGiornata, armadio: pianoArmadio, segreto: pianoSegreto, porte: pianoPorte, squadra: pianoSquadra, casi: pianoCasi };

/** Il titolo della scena (una riga sola). */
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
  const pausa = voce(voce(sc, "tempi", "scenario"), "pausa_rivelazione_ms", "scenario.tempi");
  if (!(Number.isFinite(pausa) && pausa >= 0)) throw new Error(`${COMPONENTE}: scenario.tempi.pausa_rivelazione_ms non valido`);
  const R = kit.regia();
  const DUR = kit.DURATE;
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
    else figli.push(h("p", { class: "bc-attesa", "aria-live": "polite" }, E.attesa));
    const ora = riepilogo(sc, stato);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "bc-riepilogo" }, ...ora.map((r) => h("div", { class: prima && (prima.find((x) => x.id === r.id) || {}).valore !== r.valore ? "cambiato" : "" }, h("span", {}, r.etichetta), h("b", {}, r.valore)))));
    const nota = voce(sc.note, stato.formato, "scenario.note");
    if (nota) figli.push(h("p", { class: "bc-nota" }, riempi(nota, valoriNota(sc, stato.formato))));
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
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}${sc.comandi[id].mono ? " bc-mono" : ""}`, onclick: () => premi(id) }, etichettaComando(sc, stato, id)));
        primo = false;
      }
    }
    gruppo.append(h("button", { class: "btn bc-ricomincia", onclick: () => premi("ricomincia") }, E.ricomincia));
  }

  // animazioni degli eventi: una alla volta; dopo ogni await si controlla che la corsa sia ancora questa
  async function anima(eventi, mia) {
    const vivo = () => mia === corsa;
    for (const ev of eventi) {
      if (!vivo()) return;
      if (ev.tipo === "pausa") { if (!(await R.attendi(pausa))) return; if (!vivo()) return; continue; }
      const n = nodi[ev.g];
      if (!n) continue;
      let ok = true;
      if (ev.tipo === "entra") ok = await R.anima(n, [{ opacity: 0 }, { opacity: 1 }], { durata: DUR.lunga });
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
