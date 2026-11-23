// Lezioni del NUCLEO di O1 «Docker da vicino» (PILOTA, PO1.N1…PO1.N8), con il kit delle animazioni (contesto.kit).
// Un solo computer simulato per tutto il modulo, con il paragone della carta intestata: l'immagine è l'originale (logo
// e intestazione che non cambiano mai), ogni container è un foglio stampato dall'originale su cui si scrive, il volume è
// il raccoglitore fuori dal foglio, il Dockerfile è l'ordine alla tipografia (la build prepara l'originale). Nel codice
// la figura dell'immagine si chiama ancora «risma» (nome interno, mai mostrato). Lo studente «dà» i comandi con i bottoni della finestra 3; la scena (finestra 2) mostra che
// cosa nasce, parte, si ferma o sparisce, e un terminale simulato riporta il comando e la sua risposta; la finestra 4
// dice che cosa è cambiato sul computer. Ogni lezione sceglie nello scenario i pezzi visibili, i comandi e i testi:
// nessun testo e nessun numero di contenuto in questo file (layout e regole del computer simulato sì).

const COMPONENTE = "banco_docker";
const VB = { w: 600, h: 440 };
const PX = { titolo: 15, testo: 14, mono: 14 };
const MONO = 0.6; // larghezza di un carattere monospazio, in frazioni del corpo
const RIGA = PX.mono * 1.3;
const MAX_PUNTI = 12; // pallini dei lead disegnati in un foglio (oltre si legge il numero)

/** Disposizioni della scena (unità di viewBox). Ogni passo della lezione ne sceglie una con stato_animazione.formato. */
export const FORMATI = {
  fogli: { sinistra: { x: 16, y: 40, w: 150, h: 196 }, posti: [{ x: 182, y: 40, w: 128, h: 196 }, { x: 319, y: 40, w: 128, h: 196 }, { x: 456, y: 40, w: 128, h: 196 }], terminale: { x: 16, y: 250, w: 568, h: 182 } },
  compose: { sinistra: { x: 16, y: 40, w: 236, h: 196 }, posti: [{ x: 266, y: 40, w: 152, h: 196 }, { x: 432, y: 40, w: 152, h: 196 }], terminale: { x: 16, y: 250, w: 568, h: 182 } },
  build: { sinistra: { x: 16, y: 40, w: 320, h: 196 }, risma: { x: 346, y: 40, w: 116, h: 196 }, posti: [{ x: 472, y: 40, w: 112, h: 196 }], terminale: { x: 16, y: 250, w: 568, h: 182 } },
  porte: { pc: [{ x: 16, y: 52, w: 200, h: 64 }, { x: 16, y: 156, w: 200, h: 64 }], crm: { x: 360, y: 40, w: 224, h: 196 }, regola: { x: 16, y: 262, w: 568, h: 150 } },
};
const AZIONI = ["run", "post", "post_errore", "get", "ps", "ps_a", "stop", "rm", "up", "up_build", "down", "restart", "compose_ps", "logs", "logs_f", "ferma_log", "build", "codice", "history", "connessioni", "cd", "curl_post", "curl_get", "yml_riga", "ricomincia"];
// azioni che non scrivono una riga nel terminale (quindi senza «riga» nello scenario)
const SENZA_TERMINALE = ["ricomincia", "yml_riga"];
const SCELTE = ["scelta_volume", "chiave", "scelta_porta"];
const CHIAVI_STATO = ["passo", "formato", "comandi", "immagine", "fogli", "volume", "volume_lead", "cartella", "codice", "chiave_dockerfile", "porta", "log", "segui", "evidenzia"];

const STILE = `
.lz-${COMPONENTE} .bd-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .bd-gruppo .btn { justify-content: flex-start; width: 100%; font-family: var(--mono, monospace); font-size: .82rem; }
.lz-${COMPONENTE} .bd-gruppo .btn.bd-testo { font-family: inherit; justify-content: center; }
.lz-${COMPONENTE} .bd-riepilogo { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .bd-riepilogo div { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .bd-riepilogo div.cambiato { background: var(--ka-azione-chiaro); color: var(--ka-azione-testo); font-weight: 700; }
.lz-${COMPONENTE} .bd-riepilogo b { font-variant-numeric: tabular-nums; }
.lz-${COMPONENTE} .bd-attesa { font-size: 14px; color: var(--ka-tenue); margin: 4px 0; }
.lz-${COMPONENTE} .bd-nota { font-size: 13px; color: var(--ka-tenue); margin: 6px 0 0; }
`;

// ------------------------------------------------------------------ logica pura: il computer simulato

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`${COMPONENTE}: testo mancante nello scenario (${JSON.stringify(modello)})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`${COMPONENTE}: segnaposto {${k}} senza valore in «${modello}»`);
    return String(valori[k]);
  });
}
function voce(oggetto, chiave, dove) {
  if (!oggetto || !(chiave in oggetto)) throw new Error(`${COMPONENTE}: manca «${chiave}» in ${dove}`);
  return oggetto[chiave];
}
const T = (sc, k) => voce(sc.testi, k, "scenario.testi");
const R_ = (sc, k) => voce(sc.risposte, k, "scenario.risposte");
const CMD = (sc, id) => voce(voce(sc.comandi, id, "scenario.comandi"), "riga", `scenario.comandi.${id}`);

/** Plurale dallo scenario: chiave «k_1» per uno, «k» per gli altri. */
export function plurale(sc, k, n) { return riempi(n === 1 ? T(sc, `${k}_1`) : T(sc, k), { n }); }

/** Copia profonda dello stato (solo dati semplici). */
function copia(s) { return JSON.parse(JSON.stringify(s)); }

/** Controlla uno stato_animazione: tutte le chiavi, nessuna in più, valori ammessi. Errore chiaro, mai un default. */
export function validaStato(sc, st) {
  const chiavi = Object.keys(st || {}).sort().join();
  if (chiavi !== [...CHIAVI_STATO].sort().join()) throw new Error(`${COMPONENTE}: stato_animazione con chiavi ${chiavi} (attese ${[...CHIAVI_STATO].sort().join()})`);
  if (!FORMATI[st.formato]) throw new Error(`${COMPONENTE}: formato «${st.formato}» sconosciuto`);
  for (const c of st.comandi) {
    if (c.startsWith("riga_")) { rigaDi(sc, c); voce(voce(sc.comandi, c, "scenario.comandi"), "etichetta", `scenario.comandi.${c}`); continue; }
    if (!AZIONI.includes(c) && !SCELTE.includes(c)) throw new Error(`${COMPONENTE}: comando «${c}» sconosciuto`);
    if (AZIONI.includes(c) && !SENZA_TERMINALE.includes(c)) CMD(sc, c);
    if (c === "yml_riga") { voce(voce(sc.comandi, c, "scenario.comandi"), "etichetta", `scenario.comandi.${c}`); for (const v of [false, true]) righeYml(sc, { ...st, volume: v }, true); }
  }
  if (st.immagine !== null && !(Number.isInteger(st.immagine.versione) && typeof st.immagine.chiave === "boolean")) throw new Error(`${COMPONENTE}: immagine non valida`);
  if (!["casa", "o1"].includes(st.cartella)) throw new Error(`${COMPONENTE}: cartella «${st.cartella}»`);
  if (!["tutti", "locale"].includes(st.porta)) throw new Error(`${COMPONENTE}: porta «${st.porta}»`);
  for (const f of st.fogli) if (!(typeof f.nome === "string" && typeof f.acceso === "boolean" && Number.isInteger(f.lead) && typeof f.compose === "boolean")) throw new Error(`${COMPONENTE}: foglio non valido ${JSON.stringify(f)}`);
  const posti = FORMATI[st.formato].posti;
  if (posti && st.fogli.length > posti.length) throw new Error(`${COMPONENTE}: ${st.fogli.length} container in ${posti.length} posti`);
  return true;
}

const crmCompose = (s) => s.fogli.find((f) => f.compose && f.ruolo === "crm");
const accesi = (s) => s.fogli.filter((f) => f.acceso);
/** Il container che riceve le richieste: il crm del compose, altrimenti l'ultimo container acceso. */
export function destinatario(s) { const c = crmCompose(s); return c ? (c.acceso ? c : null) : (accesi(s).at(-1) || null); }
/** Lead letti da GET /lead: quelli del volume se il container lo usa, altrimenti quelli scritti nel container. */
export function leadDi(s, f) { return f.volume ? s.volume_lead : f.lead; }
export function riepilogo(s) {
  return {
    immagini: s.immagine ? 1 : 0,
    accesi: accesi(s).length,
    spenti: s.fogli.filter((f) => !f.acceso).length,
    volumi: s.volume_lead === null ? 0 : 1,
    lead: s.fogli.filter((f) => !f.volume).reduce((a, f) => a + f.lead, 0) + (s.volume_lead || 0),
  };
}

/**
 * Esegue un comando sul computer simulato. Restituisce { stato, righe, eventi, esito }:
 * righe = righe nuove del terminale ({tipo: comando|risposta|errore, testo}); eventi = che cosa animare;
 * esito = {classe: ok|avviso|male, testo} per la finestra 4. Lo stato di partenza non cambia.
 */
export function esegui(sc, stato, azione, iniziale) {
  const s = copia(stato);
  const righe = [];
  const eventi = [];
  const prompt = riempi(voce(sc.terminale, s.cartella === "o1" ? "prompt_o1" : "prompt", "scenario.terminale"), {});
  const comando = (id, v = {}) => righe.push({ tipo: "comando", testo: `${prompt} ${riempi(CMD(sc, id), v)}` });
  const risposta = (k, v = {}, tipo = "risposta") => { for (const r of [].concat(R_(sc, k))) righe.push({ tipo, testo: riempi(r, v) }); };
  const esito = (classe, k, v = {}) => ({ stato: s, righe, eventi, esito: { classe, testo: riempi(T(sc, k), v) } });
  const logga = (k, v = {}) => {
    // il diario (log) esiste solo nelle lezioni che lo dichiarano: le altre non hanno ancora introdotto la parola
    const diario = voce(sc, "diario", "scenario");
    if (typeof diario !== "boolean") throw new Error(`${COMPONENTE}: scenario.diario deve essere vero o falso`);
    if (!diario) return;
    const r = riempi(R_(sc, k), v);
    s.log.push(r);
    if (s.segui) righe.push({ tipo: "risposta", testo: r });
  };
  const fuoriCartella = () => { risposta("no_compose", {}, "errore"); return esito("male", "esito_no_compose"); };
  const nomeCompose = (ruolo) => voce(voce(sc, "compose", "scenario").nomi, ruolo, "scenario.compose.nomi");

  if (azione === "yml_riga") {
    // legenda del docker-compose.yml: ogni pressione illumina la riga dopo e la spiega nella finestra 4
    const yml = righeYml(sc, s, true);
    s.evidenzia = (s.evidenzia + 1) % yml.length;
    const r = yml[s.evidenzia];
    eventi.push({ tipo: "riga" });
    return { stato: s, righe, eventi, esito: { classe: "ok", testo: riempi(T(sc, "esito_yml_riga"), { k: s.evidenzia + 1, n: yml.length, riga: r.testo.trim(), spiega: r.spiega }) } };
  }
  if (azione.startsWith("riga_")) {
    const r = rigaDi(sc, azione);
    s.evidenzia = righeDockerfile(sc, s).indexOf(r);
    eventi.push({ tipo: "riga" });
    return { stato: s, righe, eventi, esito: { classe: "ok", testo: `${r.testo}: ${voce(r, "spiega", "riga del Dockerfile")}` } };
  }
  switch (azione) {
    case "ricomincia":
      return { stato: copia(iniziale), righe: [], eventi: [{ tipo: "ricomincia" }], esito: null, pulisci: true };
    case "run": {
      const nomi = voce(sc, "nomi_run", "scenario");
      const nome = nomi.find((n) => !s.fogli.some((f) => f.nome === n));
      if (!s.immagine) { comando("run", { nome: nomi[0] }); return esito("male", "esito_senza_immagine"); }
      if (!nome || s.fogli.length >= FORMATI[s.formato].posti.length) {
        comando("run", { nome: nomi.at(-1) });
        risposta("nome_occupato", { nome: nomi.at(-1) }, "errore");
        return esito("avviso", "esito_pieno", { n: s.fogli.length });
      }
      comando("run", { nome });
      risposta("id_container", { id: voce(sc, "id_run", "scenario")[nomi.indexOf(nome)] });
      s.fogli.push({ nome, acceso: true, lead: 0, compose: false, ruolo: "crm", volume: false, versione: s.immagine.versione });
      eventi.push({ tipo: "nasce", nome });
      return esito("ok", s.fogli.length === 1 ? "esito_run_1" : "esito_run", { nome, n: s.fogli.length, contati: plurale(sc, "n_container", s.fogli.length) });
    }
    case "post": case "post_errore": {
      const d = destinatario(s);
      if (!d) return esito("avviso", "esito_post_nessuno");
      if (azione === "post_errore") { logga("log_post_422", { nome: d.nome }); eventi.push({ tipo: "rifiuto", nome: d.nome }); return esito("avviso", "esito_post_errore", { nome: d.nome }); }
      if (d.volume) s.volume_lead += 1; else d.lead += 1;
      logga("log_post", { nome: d.nome });
      eventi.push({ tipo: "lead", nome: d.nome, volume: !!d.volume });
      return esito("ok", d.volume ? "esito_post_volume" : "esito_post", { nome: d.nome, lead: plurale(sc, "n_lead", leadDi(s, d)) });
    }
    case "get": {
      const d = destinatario(s);
      if (!d) return esito("avviso", "esito_post_nessuno");
      logga("log_get", { nome: d.nome });
      return esito("ok", "esito_get", { nome: d.nome, lead: plurale(sc, "n_lead", leadDi(s, d)) });
    }
    case "ps": case "ps_a": {
      comando(azione);
      const elenco = azione === "ps" ? accesi(s) : s.fogli;
      risposta("ps_testata");
      for (const f of elenco) risposta(f.acceso ? "ps_riga_su" : "ps_riga_giu", { nome: f.nome });
      eventi.push({ tipo: "elenca", nomi: elenco.map((f) => f.nome) });
      if (azione === "ps_a") return esito("ok", "esito_ps_a", { n: elenco.length });
      return esito("ok", elenco.length ? "esito_ps" : "esito_ps_vuoto", { n: elenco.length, spenti: plurale(sc, "n_container", s.fogli.length - elenco.length) });
    }
    case "stop": {
      const f = accesi(s).filter((x) => !x.compose).at(-1);
      if (!f) { comando("stop", { nome: (s.fogli.at(-1) || { nome: sc.nomi_run[0] }).nome }); risposta(s.fogli.length ? "stop_gia_spento" : "nessun_container", { nome: (s.fogli.at(-1) || { nome: sc.nomi_run[0] }).nome }, s.fogli.length ? "risposta" : "errore"); return esito("avviso", s.fogli.length ? "esito_stop_gia" : "esito_nessuno"); }
      comando("stop", { nome: f.nome });
      risposta("nome", { nome: f.nome });
      f.acceso = false;
      eventi.push({ tipo: "spento", nome: f.nome });
      return esito("ok", "esito_stop", { nome: f.nome, lead: plurale(sc, "n_lead", f.lead) });
    }
    case "rm": {
      const f = s.fogli.filter((x) => !x.compose)[0];
      if (!f) { comando("rm", { nome: sc.nomi_run[0] }); risposta("nessun_container", { nome: sc.nomi_run[0] }, "errore"); return esito("avviso", "esito_nessuno"); }
      comando("rm", { nome: f.nome });
      if (f.acceso) { risposta("rm_acceso", { nome: f.nome }, "errore"); eventi.push({ tipo: "rifiuto", nome: f.nome }); return esito("male", "esito_rm_acceso", { nome: f.nome }); }
      risposta("nome", { nome: f.nome });
      s.fogli = s.fogli.filter((x) => x !== f);
      eventi.push({ tipo: "via", nome: f.nome });
      return esito("ok", f.lead ? "esito_rm_persi" : "esito_rm", { nome: f.nome, lead: plurale(sc, "n_lead", f.lead) });
    }
    case "up": case "up_build": {
      comando(azione);
      if (s.cartella !== "o1") return fuoriCartella();
      const servizi = voce(sc.compose, "servizi", "scenario.compose");
      if (azione === "up_build") { risposta("build_breve"); s.immagine = { versione: s.codice, chiave: s.chiave_dockerfile }; }
      if (!s.immagine) return esito("male", "esito_senza_immagine");
      let nati = 0;
      for (const ruolo of servizi) {
        const nome = nomeCompose(ruolo);
        const c = s.fogli.find((f) => f.nome === nome);
        const vuole = ruolo === "crm" && s.volume;
        if (c && c.volume !== vuole) {
          s.fogli = s.fogli.filter((f) => f !== c);
          if (vuole && s.volume_lead === null) { s.volume_lead = 0; risposta("volume_creato", { volume: voce(sc.compose, "volume", "scenario.compose") }); eventi.push({ tipo: "volume" }); }
          s.fogli.push({ nome, acceso: true, lead: 0, compose: true, ruolo, volume: vuole, versione: s.immagine.versione });
          risposta("compose_ricreato", { nome });
          eventi.push({ tipo: "nasce", nome });
          nati += 1;
          continue;
        }
        if (c && c.acceso) { risposta("compose_gia", { nome }); continue; }
        if (c) { c.acceso = true; risposta("compose_avviato", { nome }); eventi.push({ tipo: "acceso", nome }); continue; }
        const vol = vuole;
        if (vol && s.volume_lead === null) { s.volume_lead = 0; risposta("volume_creato", { volume: voce(sc.compose, "volume", "scenario.compose") }); eventi.push({ tipo: "volume" }); }
        s.fogli.push({ nome, acceso: true, lead: 0, compose: true, ruolo, volume: vol, versione: s.immagine.versione });
        risposta("compose_creato", { nome });
        risposta("compose_avviato", { nome });
        eventi.push({ tipo: "nasce", nome });
        nati += 1;
      }
      const c = crmCompose(s);
      if (!nati) return esito("ok", "esito_up_gia");
      return esito("ok", c.volume ? "esito_up_volume" : "esito_up", { n: nati, contati: plurale(sc, "n_container", nati), lead: plurale(sc, "n_lead", leadDi(s, c)) });
    }
    case "down": {
      comando("down");
      if (s.cartella !== "o1") return fuoriCartella();
      const via = s.fogli.filter((f) => f.compose);
      if (!via.length) return esito("avviso", "esito_down_vuoto");
      for (const f of via) { if (f.acceso) risposta("compose_fermato", { nome: f.nome }); risposta("compose_rimosso", { nome: f.nome }); eventi.push({ tipo: "via", nome: f.nome }); }
      const persi = via.filter((f) => !f.volume).reduce((a, f) => a + f.lead, 0);
      s.fogli = s.fogli.filter((f) => !f.compose);
      return esito(persi ? "avviso" : "ok", s.volume_lead !== null ? "esito_down_volume" : persi ? "esito_down_persi" : "esito_down", { lead: plurale(sc, "n_lead", persi), salvati: plurale(sc, "n_lead", s.volume_lead || 0) });
    }
    case "restart": {
      comando("restart");
      if (s.cartella !== "o1") return fuoriCartella();
      const c = s.fogli.filter((f) => f.compose);
      if (!c.length) return esito("avviso", "esito_down_vuoto");
      for (const f of c) { f.acceso = true; risposta("compose_avviato", { nome: f.nome }); eventi.push({ tipo: "riavvio", nome: f.nome }); }
      const crm = crmCompose(s);
      return esito("ok", "esito_restart", { lead: plurale(sc, "n_lead", leadDi(s, crm)) });
    }
    case "compose_ps": {
      comando("compose_ps");
      if (s.cartella !== "o1") return fuoriCartella();
      risposta("compose_ps_testata");
      for (const f of s.fogli.filter((x) => x.compose && x.acceso)) risposta("compose_ps_riga", { nome: f.nome });
      return esito("ok", crmCompose(s) && crmCompose(s).acceso ? "esito_compose_ps" : "esito_compose_ps_vuoto");
    }
    case "logs": case "logs_f": {
      comando(azione);
      if (s.cartella !== "o1") return fuoriCartella();
      if (!s.fogli.some((f) => f.compose)) { risposta("log_nessuno", {}, "errore"); return esito("avviso", "esito_down_vuoto"); }
      for (const r of s.log) righe.push({ tipo: "risposta", testo: r });
      s.segui = azione === "logs_f";
      eventi.push({ tipo: "diario" });
      return esito("ok", s.segui ? "esito_logs_f" : s.log.length ? "esito_logs" : "esito_logs_vuoto", { righe: plurale(sc, "n_righe", s.log.length) });
    }
    case "ferma_log": {  // Ctrl+C: chiude il log aperto con -f e ridà il terminale (PILOTA-INTEGRAZIONE)
      comando("ferma_log");
      const aperto = s.segui;
      s.segui = false;
      return esito(aperto ? "ok" : "avviso", aperto ? "esito_ferma_log" : "esito_ferma_log_niente");
    }
    case "build": {
      comando("build");
      const df = righeDockerfile(sc, s);
      risposta("build_inizio");
      df.forEach((r, i) => righe.push({ tipo: "risposta", testo: riempi(R_(sc, "build_riga"), { i: i + 1, n: df.length, riga: r.testo }) }));
      risposta("build_fine");
      s.immagine = { versione: s.codice, chiave: s.chiave_dockerfile };
      eventi.push({ tipo: "build", righe: df.length });
      return esito("ok", s.chiave_dockerfile ? "esito_build_chiave" : "esito_build", { v: s.codice });
    }
    case "codice":
      s.codice += 1;
      eventi.push({ tipo: "codice" });
      return esito("avviso", s.immagine ? "esito_codice" : "esito_codice_senza", { v: s.codice, vi: s.immagine ? s.immagine.versione : 0 });
    case "history": {
      comando("history");
      if (!s.immagine) { risposta("history_nessuna", {}, "errore"); return esito("male", "esito_senza_immagine"); }
      risposta("history_testata");
      const df = righeDockerfile(sc, { ...s, chiave_dockerfile: s.immagine.chiave });
      for (const r of [...df].reverse()) righe.push({ tipo: r.chiave ? "errore" : "risposta", testo: r.testo });
      eventi.push({ tipo: "history", chiave: s.immagine.chiave });
      return esito(s.immagine.chiave ? "male" : "ok", s.immagine.chiave ? "esito_history_chiave" : "esito_history_pulita");
    }
    case "connessioni": {
      const esiti = provaConnessioni(s);
      eventi.push({ tipo: "connessioni", esiti });
      return esito(esiti.altro ? "male" : "ok", esiti.altro ? "esito_porte_tutti" : "esito_porte_locale");
    }
    case "cd":
      comando("cd");
      s.cartella = "o1";
      return esito("ok", "esito_cd");
    case "curl_post": case "curl_get": {
      comando(azione);
      const d = destinatario(s);
      if (!d) { risposta("curl_rifiutato", {}, "errore"); return esito("male", "esito_curl_rifiutato"); }
      if (azione === "curl_post") {
        if (d.volume) s.volume_lead += 1; else d.lead += 1;
        logga("log_post", { nome: d.nome });
        risposta("curl_totale", { n: leadDi(s, d) });
        eventi.push({ tipo: "lead", nome: d.nome, volume: !!d.volume });
        return esito("ok", "esito_curl_post", { lead: plurale(sc, "n_lead", leadDi(s, d)) });
      }
      logga("log_get", { nome: d.nome });
      const n = leadDi(s, d);
      risposta(n ? "curl_lista" : "curl_vuota", { n });
      return esito(n ? "ok" : "avviso", n ? "esito_curl_get" : "esito_curl_vuota", { lead: plurale(sc, "n_lead", n) });
    }
    default:
      throw new Error(`${COMPONENTE}: azione sconosciuta «${azione}»`);
  }
}

/** Cambia una scelta della finestra 3 (volume, chiave nel Dockerfile, porta). Cambiare il file non tocca ciò che esiste già. */
export function scegli(sc, stato, scelta, valore) {
  const s = copia(stato);
  if (scelta === "scelta_volume") { if (typeof valore !== "boolean") throw new Error("scelta_volume: atteso vero/falso"); s.volume = valore; s.evidenzia = -1; return { stato: s, esito: { classe: "avviso", testo: T(sc, valore ? "esito_scelta_volume_si" : "esito_scelta_volume_no") } }; }
  if (scelta === "chiave") { if (typeof valore !== "boolean") throw new Error("chiave: atteso vero/falso"); s.chiave_dockerfile = valore; return { stato: s, esito: { classe: "avviso", testo: T(sc, valore ? "esito_chiave_si" : "esito_chiave_no") } }; }
  if (scelta === "scelta_porta") { if (!["tutti", "locale"].includes(valore)) throw new Error(`scelta_porta: «${valore}»`); s.porta = valore; return { stato: s, esito: { classe: "avviso", testo: T(sc, valore === "tutti" ? "esito_scelta_tutti" : "esito_scelta_locale") } }; }
  throw new Error(`${COMPONENTE}: scelta sconosciuta «${scelta}»`);
}

/**
 * Righe del docker-compose.yml mostrato (con o senza volume). Ogni riga è un testo, oppure {testo, spiega} quando la
 * lezione spiega il file riga per riga (comando «yml_riga»): in quel caso tutte le righe devono avere la spiegazione.
 */
export function righeYml(sc, s, spiegate = false) {
  const righe = voce(voce(sc, "yml", "scenario"), s.volume ? "con_volume" : "senza_volume", "scenario.yml");
  if (!Array.isArray(righe) || !righe.length) throw new Error(`${COMPONENTE}: scenario.yml senza righe`);
  return righe.map((t, i) => {
    if (typeof t === "string" && !spiegate) return { testo: t };
    if (t && typeof t === "object" && typeof t.testo === "string" && typeof t.spiega === "string" && t.spiega.trim()) return { testo: t.testo, spiega: t.spiega };
    throw new Error(`${COMPONENTE}: riga ${i + 1} di scenario.yml ${spiegate ? "senza spiegazione (serve {testo, spiega} per il comando yml_riga)" : "non valida"}`);
  });
}
/** Riga del Dockerfile spiegata da un comando «riga_<id>». */
export function rigaDi(sc, azione) {
  const id = azione.slice("riga_".length);
  const r = voce(sc, "dockerfile", "scenario").find((x) => x.id === id);
  if (!r) throw new Error(`${COMPONENTE}: riga «${id}» assente dal Dockerfile dello scenario`);
  return r;
}
/** Righe del Dockerfile dello scenario; la riga con la chiave c'è solo se chiave_dockerfile è vero. */
export function righeDockerfile(sc, s) {
  return voce(sc, "dockerfile", "scenario").filter((r) => !r.chiave || s.chiave_dockerfile);
}
/** Chi raggiunge il CRM: questo computer sempre (se il CRM è acceso), un altro computer solo con la porta su tutti. */
export function provaConnessioni(s) {
  const su = !!destinatario(s);
  return { tuo: su, altro: su && s.porta === "tutti" };
}

// ------------------------------------------------------------------ geometria (pura, provata)

export const larghezzaMono = (testo, px = PX.mono) => testo.length * px * MONO;
/** Spazi in testa a una riga di codice resi visibili nell'SVG (che altrimenti li comprime): stessi caratteri, stessa larghezza. */
export const rientroVisibile = (t) => t.replace(/^ +/, (m) => "\u00a0".repeat(m.length));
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
/** Righe del terminale che si vedono (le ultime che stanno nel riquadro), già andate a capo. */
export function righeVisibili(righe, box) {
  const max = Math.floor((box.h - 34) / RIGA);
  const tutte = righe.flatMap((r) => aCapoMono(r.testo, box.w - 24).map((t) => ({ tipo: r.tipo, testo: t })));
  return tutte.slice(-max);
}
/** Tutte le scritte proporzionali della scena di un formato, con il riquadro in cui devono stare (per le prove). */
export function etichetteScena(sc, kit, formato) {
  const E = sc.etichette;
  const F = FORMATI[formato];
  const out = [];
  const in_ = (id, testo, box, px = PX.testo, grassetto = false, aCapo = false) => {
    // le scritte che vanno a capo (kit.aCapoPx) devono avere almeno ogni parola dentro il riquadro
    const w = aCapo ? Math.max(...kit.aCapoPx(testo, px, box.w - 20, { grassetto }).map((r) => kit.larghezzaStimata(r, px, { grassetto }))) : kit.larghezzaStimata(testo, px, { grassetto });
    out.push({ id, testo, w, max: box.w - 12, box });
  };
  if (formato === "porte") {
    in_("pc_tuo", E.pc_tuo, F.pc[0], PX.titolo, true);
    in_("pc_altro", E.pc_altro, F.pc[1], PX.titolo, true);
    in_("crm_box", E.crm_box, F.crm, PX.titolo, true);
    in_("regola", E.regola_titolo, F.regola, PX.titolo, true);
    return out;
  }
  const p0 = F.posti[0];
  for (const k of ["acceso", "spento"]) in_(k, E[k], p0);
  in_("posto_libero", E.posto_libero, p0, PX.testo, false, true);
  if (formato === "fogli" || formato === "build") {
    const r = formato === "fogli" ? F.sinistra : F.risma;
    in_("immagine", E.immagine, { ...r, w: r.w - 12 }, PX.testo, true);
    in_("nessuna_immagine", E.nessuna_immagine, r, PX.testo, true, true);
    in_("immagine_sotto", E.immagine_sotto, { ...r, w: r.w - 8 }, PX.testo, false, true);
    if (E.chiave_dentro) in_("chiave_dentro", E.chiave_dentro, { ...r, w: r.w - 8 }, PX.testo, true, true);
  }
  if (formato === "compose" && E.raccoglitore) in_("raccoglitore", E.raccoglitore, F.posti[1], PX.testo, true);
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
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  let iniziale = null;
  let stato = null;
  let righe = [];
  let esito = null;
  let prima = null; // riepilogo prima dell'ultimo comando (per evidenziare che cosa è cambiato)
  let corsa = 0;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const gruppo = h("div", { class: "bd-gruppo" });
  comandi.append(h("h3", {}, E.titolo_comandi), gruppo);

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const strato = s_("g", {});
  const sopra = s_("g", {});
  S.camera.append(strato, sopra);

  // ------------------------------------------------ ④ risultati
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  const nodi = {};
  function testo(x, y, t, o = {}) {
    return tx({ x, y, "font-size": o.px || PX.testo, "font-weight": o.peso || 500, fill: o.colore || C("inchiostro"), "text-anchor": o.ancora || "start", class: o.mono ? "ka-mono" : null }, t);
  }
  function risma(r) {
    const g = s_("g", {});
    if (!stato.immagine) {
      g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "6 5" }));
      g.append(testo(r.x + r.w / 2, r.y + r.h / 2, kit.aCapoPx(E.nessuna_immagine, PX.testo, r.w - 12, { grassetto: true }), { ancora: "middle", peso: 700, colore: C("tenue") }));
      return g;
    }
    for (let i = 3; i >= 1; i -= 1) g.append(s_("rect", { x: r.x + i * 4, y: r.y + i * 4, width: r.w - 12, height: r.h - 12, rx: 8, fill: C("carta"), stroke: C("agente"), "stroke-width": 1.2 }));
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w - 12, height: r.h - 12, rx: 8, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 }));
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w - 12, height: 30, rx: 8, fill: C("agente", "testo") }));
    g.append(testo(r.x + (r.w - 12) / 2, r.y + 20, E.immagine, { ancora: "middle", peso: 800, colore: C("carta") }));
    const nome = riempi(E.nome_immagine, { v: stato.immagine.versione });
    g.append(testo(r.x + (r.w - 12) / 2, r.y + 62, nome, { ancora: "middle", peso: 800, px: PX.titolo, colore: C("agente", "testo") }));
    g.append(testo(r.x + (r.w - 12) / 2, r.y + r.h - 30, kit.aCapoPx(E.immagine_sotto, PX.testo, r.w - 20), { ancora: "middle", colore: C("tenue") }));
    if (stato.immagine.chiave) g.append(testo(r.x + (r.w - 12) / 2, r.y + 100, kit.aCapoPx(E.chiave_dentro, PX.testo, r.w - 20, { grassetto: true }), { ancora: "middle", peso: 700, colore: C("errore", "testo") }));
    nodi.risma = g;
    return g;
  }
  function foglio(f, r) {
    const ruolo = f.acceso ? "ok" : "neutro";
    const g = s_("g", { style: { transformBox: "fill-box", transformOrigin: "center" } });
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: f.acceso ? C("carta") : C("neutro", "chiaro"), stroke: C(ruolo), "stroke-width": 2 }));
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: 30, rx: 8, fill: f.acceso ? C("ok", "testo") : C("neutro", "testo") }));
    const nome = kit.larghezzaStimata(f.nome, PX.titolo, { grassetto: true }) > r.w - 12 ? f.nome.replace(sc.compose ? sc.compose.prefisso : "", "") : f.nome;
    g.append(testo(r.x + r.w / 2, r.y + 20, nome, { ancora: "middle", peso: 800, px: PX.titolo, colore: C("carta") }));
    g.append(testo(r.x + r.w / 2, r.y + 52, f.acceso ? E.acceso : E.spento, { ancora: "middle", peso: 700, colore: f.acceso ? C("ok", "testo") : C("tenue") }));
    if (stato.formato === "build" && f.versione) g.append(testo(r.x + r.w / 2, r.y + 74, riempi(E.versione, { v: f.versione }), { ancora: "middle", colore: C("tenue") }));
    if (f.ruolo === "crm" && stato.formato !== "build") {
      const n = f.volume ? 0 : f.lead;
      punti(g, r, n, f.acceso ? "dato" : "neutro");
      g.append(testo(r.x + r.w / 2, r.y + r.h - 12, f.volume ? E.usa_volume : plurale(sc, "n_lead", f.lead), { ancora: "middle", peso: 700, colore: f.volume ? C("ragiona", "testo") : C("dato", "testo") }));
    }
    nodi[`foglio_${f.nome}`] = g;
    nodi[`box_${f.nome}`] = r;
    return g;
  }
  function punti(g, r, n, ruolo) {
    const colonne = Math.max(1, Math.floor((r.w - 16) / 20));
    for (let i = 0; i < Math.min(n, MAX_PUNTI); i += 1) {
      const cx = r.x + 18 + (i % colonne) * 20, cy = r.y + 100 + Math.floor(i / colonne) * 20;
      g.append(s_("circle", { cx, cy, r: 7, fill: C(ruolo), stroke: C("carta"), "stroke-width": 1.5 }));
    }
  }
  function postoLibero(r) {
    return s_("g", {}, s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 8, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "6 5" }),
      testo(r.x + r.w / 2, r.y + r.h / 2, kit.aCapoPx(E.posto_libero, PX.testo, r.w - 12), { ancora: "middle", colore: C("tenue") }));
  }
  function raccoglitore(r) {
    const g = s_("g", { style: { transformBox: "fill-box", transformOrigin: "center" } });
    const c = stato.volume_lead !== null;
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: c ? C("ragiona", "chiaro") : "none", stroke: C(c ? "ragiona" : "linea"), "stroke-width": 2, "stroke-dasharray": c ? "none" : "6 5" }));
    g.append(testo(r.x + r.w / 2, r.y + 22, E.raccoglitore, { ancora: "middle", peso: 800, colore: C("ragiona", "testo") }));
    g.append(testo(r.x + r.w / 2, r.y + 44, c ? sc.compose.volume : E.nessun_volume, { ancora: "middle", colore: C("tenue"), mono: c }));
    if (c) {
      punti(g, r, stato.volume_lead, "ragiona");
      g.append(testo(r.x + r.w / 2, r.y + r.h - 12, plurale(sc, "n_lead", stato.volume_lead), { ancora: "middle", peso: 700, colore: C("ragiona", "testo") }));
    }
    nodi.raccoglitore = g;
    nodi.box_raccoglitore = r;
    return g;
  }
  function cartaCodice(r, righeTesto, titolo, evidenzia) {
    const g = s_("g", {});
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: 28, rx: 10, fill: C("azione", "chiaro") }));
    g.append(testo(r.x + 10, r.y + 19, titolo, { peso: 800, colore: C("azione", "testo"), mono: true }));
    nodi.righe = [];
    righeTesto.forEach((t, i) => {
      const y = r.y + 48 + i * RIGA;
      const fondo = s_("rect", { x: r.x + 4, y: y - 14, width: r.w - 8, height: RIGA, rx: 4, fill: C(t.chiave ? "errore" : "azione", "chiaro"), opacity: evidenzia === i || t.chiave ? 1 : 0 });
      // i rientri contano (in YAML dicono chi sta dentro chi): gli spazi in testa diventano spazi non divisibili, che l'SVG non comprime
      const riga = testo(r.x + 10, y, rientroVisibile(t.testo), { mono: true, colore: t.chiave ? C("errore", "testo") : C("inchiostro") });
      g.append(fondo, riga);
      nodi.righe.push({ fondo, riga });
    });
    return g;
  }
  function terminale(r) {
    const g = s_("g", {});
    g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("inchiostro") }));
    g.append(testo(r.x + 12, r.y + 20, stato.segui ? E.terminale_segui : E.terminale, { peso: 700, colore: C("linea") }));
    const vis = righeVisibili(righe, r);
    nodi.terminale = [];
    vis.forEach((x, i) => {
      const colore = x.tipo === "comando" ? C("carta") : x.tipo === "errore" ? C("errore", "chiaro") : C("linea");
      const t = testo(r.x + 12, r.y + 44 + i * RIGA, x.testo, { mono: true, colore, peso: x.tipo === "comando" ? 700 : 500 });
      g.append(t);
      nodi.terminale.push(t);
    });
    if (!vis.length) g.append(testo(r.x + 12, r.y + 44, riempi(voce(sc.terminale, stato.cartella === "o1" ? "prompt_o1" : "prompt", "scenario.terminale"), {}), { mono: true, colore: C("carta") }));
    return g;
  }
  function porte(F) {
    const g = s_("g", {});
    const su = !!destinatario(stato);
    F.pc.forEach((r, i) => {
      g.append(s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C(i ? "identita_2" : "identita_1"), "stroke-width": 2 }));
      g.append(testo(r.x + r.w / 2, r.y + 26, i ? E.pc_altro : E.pc_tuo, { ancora: "middle", peso: 800, px: PX.titolo, colore: C(i ? "identita_2" : "identita_1", "testo") }));
      g.append(testo(r.x + r.w / 2, r.y + 48, i ? E.pc_altro_sotto : E.pc_tuo_sotto, { ancora: "middle", colore: C("tenue") }));
    });
    const c = F.crm;
    g.append(s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 12, fill: su ? C("ok", "chiaro") : C("neutro", "chiaro"), stroke: C(su ? "ok" : "neutro"), "stroke-width": 2 }));
    g.append(testo(c.x + c.w / 2, c.y + 26, E.crm_box, { ancora: "middle", peso: 800, px: PX.titolo, colore: C(su ? "ok" : "neutro", "testo") }));
    g.append(testo(c.x + c.w / 2, c.y + 50, su ? E.acceso : E.spento, { ancora: "middle", colore: C("tenue") }));
    g.append(testo(c.x + c.w / 2, c.y + c.h / 2 + 30, riempi(E.porta_riga, { mappa: E[`mappa_${stato.porta}`] }), { ancora: "middle", mono: true, peso: 700 }));
    // porta sul bordo sinistro del CRM
    g.append(s_("rect", { x: c.x - 10, y: c.y + c.h / 2 - 22, width: 20, height: 44, rx: 4, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 }));
    nodi.frecce = F.pc.map((r) => {
      const da = { x: r.x + r.w, y: r.y + r.h / 2 }, a = { x: c.x - 12, y: c.y + c.h / 2 };
      const tr = kit.tracciato([{ cubica: [da, { x: da.x + 60, y: da.y }, { x: a.x - 60, y: a.y }, a] }]);
      const p = s_("path", { d: tr.d, fill: "none", stroke: C("linea"), "stroke-width": 3, "stroke-dasharray": "6 5" });
      g.append(p);
      return { p, tr, da, a };
    });
    nodi.segni = s_("g", {});
    g.append(nodi.segni);
    const q = F.regola;
    g.append(s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }));
    g.append(testo(q.x + 14, q.y + 26, E.regola_titolo, { peso: 800, px: PX.titolo }));
    voce(voce(sc, "regola_righe", "scenario"), stato.porta, "scenario.regola_righe").forEach((t, i, arr) => g.append(testo(q.x + 14, q.y + 56 + i * RIGA, rientroVisibile(t), { mono: true, colore: i === arr.length - 1 ? C("azione", "testo") : C("inchiostro"), peso: i === arr.length - 1 ? 700 : 500 })));
    return g;
  }
  function disegnaScena() {
    const F = FORMATI[stato.formato];
    for (const k of Object.keys(nodi)) delete nodi[k];
    const figli = [testo(16, 26, E.titolo_scena, { peso: 800, px: PX.titolo, colore: C("tenue") })];
    if (stato.formato === "porte") figli.push(porte(F));
    else {
      if (stato.formato === "fogli") figli.push(risma(F.sinistra));
      if (stato.formato === "compose") figli.push(cartaCodice(F.sinistra, righeYml(sc, stato, stato.comandi.includes("yml_riga")), E.file_compose, stato.evidenzia));
      if (stato.formato === "build") {
        figli.push(cartaCodice(F.sinistra, righeDockerfile(sc, stato), riempi(E.file_dockerfile, { v: stato.codice }), stato.evidenzia));
        figli.push(risma(F.risma));
      }
      const fogli = stato.fogli;
      F.posti.forEach((r, i) => {
        if (stato.formato === "compose" && i === 1 && sc.etichette.raccoglitore && !fogli[1]) figli.push(raccoglitore(r));
        else figli.push(fogli[i] ? foglio(fogli[i], r) : postoLibero(r));
      });
      figli.push(terminale(F.terminale));
    }
    strato.replaceChildren(...figli);
    sopra.replaceChildren();
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (esito) figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
    else figli.push(h("p", { class: "bd-attesa", "aria-live": "polite" }, E.attesa));
    const ora = riepilogo(stato);
    figli.push(h("h4", {}, E.titolo_riepilogo));
    figli.push(h("div", { class: "bd-riepilogo" }, ...voce(sc, "riepilogo", "scenario").map((k) => h("div", { class: prima && prima[k] !== ora[k] ? "cambiato" : "" }, h("span", {}, voce(E, `rie_${k}`, "scenario.etichette")), h("b", {}, String(ora[k]))))));
    if (E.nota_destra) figli.push(h("p", { class: "bd-nota" }, E.nota_destra));
    destra.replaceChildren(...figli);
  }
  function disegnaComandi() {
    gruppo.replaceChildren();
    let primo = true;
    for (const id of stato.comandi) {
      if (id === "scelta_volume" || id === "scelta_porta") {
        const vol = id === "scelta_volume";
        const valori = vol ? [false, true] : ["tutti", "locale"];
        const attuale = vol ? stato.volume : stato.porta;
        gruppo.append(h("h4", {}, E[vol ? "titolo_volume" : "titolo_porta"]),
          h("div", { class: "segmentato", role: "group", "aria-label": E[vol ? "titolo_volume" : "titolo_porta"] },
            ...valori.map((v) => h("button", { "aria-pressed": String(v === attuale), onclick: () => cambiaScelta(id, v) }, E[vol ? (v ? "volume_si" : "volume_no") : `mappa_${v}`]))));
      } else if (id === "chiave") {
        const inp = h("input", { type: "checkbox", "aria-label": E.chiave_scritta, onchange: (e) => cambiaScelta("chiave", e.target.checked) });
        inp.checked = stato.chiave_dockerfile;
        gruppo.append(h("label", { class: "interruttore" }, h("span", {}, E.chiave_scritta), inp));
      } else {
        gruppo.append(h("button", { class: `btn${primo ? " btn-primario" : ""}`, onclick: () => premi(id) }, sc.comandi[id].etichetta));
        primo = false;
      }
    }
    gruppo.append(h("button", { class: "btn bd-testo", onclick: () => premi("ricomincia") }, E.ricomincia));
  }

  // ------------------------------------------------ animazioni degli eventi (dopo ogni await: la corsa è ancora questa?)
  async function anima(eventi, mia) {
    const vivo = () => mia === corsa;
    for (const ev of eventi) {
      if (!vivo()) return;
      const n = ev.nome ? nodi[`foglio_${ev.nome}`] : null;
      if (ev.tipo === "nasce" && n) {
        if (!(await R.anima(n, [{ opacity: 0, transform: "translateX(-40px) scale(0.7)" }, { opacity: 1, transform: "translateX(0) scale(1)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return;
      } else if ((ev.tipo === "acceso" || ev.tipo === "riavvio") && n) {
        if (!(await R.pulsa(n, { scala: 1.06 }))) return;
      } else if (ev.tipo === "spento" && n) {
        if (!(await R.anima(n, [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], { durata: D.media, mantieni: false }))) return;
      } else if (ev.tipo === "rifiuto" && n) {
        if (!(await R.scuoti(n))) return;
      } else if (ev.tipo === "lead") {
        const bersaglio = ev.volume ? nodi.raccoglitore : n;
        const b = ev.volume ? nodi.box_raccoglitore : nodi[`box_${ev.nome}`];
        if (!bersaglio || !b) continue;
        const cx = b.x + b.w / 2;
        const cy = b.y + 100;
        const p = s_("circle", { cx: 0, cy: 0, r: 7, fill: C(ev.volume ? "ragiona" : "dato") });
        sopra.append(p);
        const tr = kit.tracciato([{ cubica: [{ x: cx, y: 0 }, { x: cx, y: cy * 0.3 }, { x: cx, y: cy * 0.7 }, { x: cx, y: cy }] }]);
        const ok = await R.viaggia(p, tr, { durata: D.media });
        p.remove();
        if (!ok || !vivo()) return;
        if (!(await R.pulsa(bersaglio, { scala: 1.04 }))) return;
      } else if (ev.tipo === "volume" && nodi.raccoglitore) {
        if (!(await R.pulsa(nodi.raccoglitore, { scala: 1.06 }))) return;
      } else if (ev.tipo === "build" && nodi.righe) {
        for (const r of nodi.righe) {
          r.fondo.setAttribute("opacity", "1");
          if (!(await R.attendi(D.breve * 2))) return;
          if (!vivo()) return;
          r.fondo.setAttribute("opacity", r.riga.getAttribute("fill") === C("errore", "testo") ? "1" : "0");
        }
        if (nodi.risma && !(await R.anima(nodi.risma, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return;
      } else if (ev.tipo === "history" && ev.chiave && nodi.risma) {
        if (!(await R.scuoti(nodi.risma))) return;
      } else if (ev.tipo === "connessioni" && nodi.frecce) {
        const esiti = [ev.esiti.tuo, ev.esiti.altro];
        for (let i = 0; i < nodi.frecce.length; i += 1) {
          const f = nodi.frecce[i];
          f.p.setAttribute("stroke", C(esiti[i] ? "ok" : "errore"));
          f.p.setAttribute("stroke-dasharray", "none");
          if (!(await R.traccia(f.p, f.tr.lunghezza, { durata: D.lunga }))) return;
          if (!vivo()) return;
          const segno = testo(f.a.x - 34, f.a.y + (i ? 40 : -24), esiti[i] ? E.segno_ok : E.segno_no, { px: PX.titolo, peso: 800, colore: C(esiti[i] ? "ok" : "errore", "testo"), ancora: "middle" });
          nodi.segni.append(segno);
          if (!(await R.pulsa(segno, { scala: 1.3 }))) return;
        }
      }
    }
    if (vivo() && nodi.terminale && nodi.terminale.length) {
      const ultime = nodi.terminale.slice(-Math.min(3, nodi.terminale.length));
      await Promise.all(ultime.map((t, i) => R.anima(t, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve, ritardo: i * D.breve })));
    }
  }

  // ------------------------------------------------ azioni
  function ridisegna() { disegnaScena(); disegnaDestra(); disegnaComandi(); }
  async function premi(azione) {
    R.annulla();
    corsa += 1;
    const mia = corsa;
    prima = riepilogo(stato);
    const r = esegui(sc, stato, azione, iniziale);
    // ciò che sparisce si dissolve prima del ridisegno
    const via = r.eventi.filter((e) => e.tipo === "via").map((e) => nodi[`foglio_${e.nome}`]).filter(Boolean);
    stato = r.stato;
    esito = r.esito;
    if (r.pulisci) { righe = []; prima = null; }
    righe = righe.concat(r.righe);
    if (via.length) {
      const ok = await Promise.all(via.map((n) => R.anima(n, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.85)" }], { durata: D.media, curva: kit.CURVE.esce })));
      if (mia !== corsa || !ok.every(Boolean)) { if (mia === corsa) ridisegna(); return; }
    }
    ridisegna();
    await anima(r.eventi, mia);
  }
  function cambiaScelta(scelta, valore) {
    R.annulla();
    corsa += 1;
    prima = riepilogo(stato);
    const r = scegli(sc, stato, scelta, valore);
    stato = r.stato;
    esito = r.esito;
    ridisegna();
  }
  function applica(st) {
    validaStato(sc, st);
    R.annulla();
    corsa += 1;
    iniziale = copia(st);
    stato = copia(st);
    righe = [];
    esito = null;
    prima = null;
    ridisegna();
  }

  applica(lez.segmenti[0].stato_animazione);
  return {
    applica,
    distruggi() { R.annulla(); corsa += 1; },
    _prova: { get stato() { return stato; }, get righe() { return righe; }, get esito() { return esito; }, premi, cambiaScelta, regia: R },
  };
}
