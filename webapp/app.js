// Shell della piattaforma del corso: accesso, mappa a bersaglio, pillole con lezione interattiva, quiz a due
// livelli con salute, debriefing. Tutti i testi arrivano dalle API: questo file non contiene contenuti del corso.

const S = {
  lingua: null,
  lingue: [],
  testi: {},
  stato: null,
  percorso: null,
  vista: "mappa",
  pid: null,
  contenuto: null,
  linguaContenuto: null,
  segmento: 0,
  scheda: "lezione",
  passoScaletta: null,
  modulo: null,
  quiz: null,
  canone: null,
  livello: 1,     // 1 = Fondamenta (M1-M8), 2 = Officina (O1-O6): stesse viste, API sotto /api/officina
  livelli: null,  // da /api/livelli: titoli e stato del cancello dell'Officina
  segnaleLettura: null,  // indicatore «continua ↓» del testo del passo (disposizione a colonne): vedi montaSegnaleLettura
  lettureComplete: new Set(),  // lezioni di cui lo studente ha raggiunto l'ultimo passo (spegne l'avviso di lettura)
  presentazione: null,  // OFFICINA-V3: valori di presentazione (colori, coriandoli, icone, interruttori) da GET /api/presentazione
  cornice: null,        // OFFICINA-V3: cornice del livello 2 (promesse, ganci, tappe) da GET /api/officina/cornice, nella lingua attuale
  eserciziStato: null,  // OFFICINA-V3: { numero: superato } degli esercizi del livello corrente (legenda della mappa, chiusura d'unita')
  esercizioDaAprire: null,
  glossarioDi: null,  // PILOTA: contenuto della pillola per cui sono compilate le forme del glossario
  filigranaAscolti: false,  // PROTEZIONI P4: ascolti di scorrimento e ridimensionamento della filigrana gia' registrati
  osservaFiligrana: null,   // PROTEZIONI P4: ResizeObserver dell'area #principale (riposiziona la filigrana)
  glossarioRegole: [],  // forme del glossario compilate (regoleGlossario)  // numero d'esercizio da aprire direttamente (pulsante «Mettilo in pratica»)
};

// Livello 2 «Officina»: le API del percorso e degli esercizi sono le stesse del livello 1 sotto /api/officina.
// Un solo punto di instradamento: tutte le viste (mappa, pillola, quiz, debriefing, esercizi) restano invariate.
const API_PER_LIVELLO = /^\/api\/(stato|percorso|pillole|spicchi|risposta|debriefing|rapporto|esercizi)(\/|\?|$)/;
function instrada(url) {
  return S.livello === 2 && API_PER_LIVELLO.test(url) ? url.replace(/^\/api\//, "/api/officina/") : url;
}

// strumenti del collaudo alpha: li accende/spegne config alpha.modalita_alpha (in beta va spenta)
const alpha = () => Boolean(S.stato && S.stato.alpha && S.stato.alpha.modalita_alpha);
const NUMERI_FINESTRA = ["①", "②", "③", "④", "⑤", "⑥"];  // badge della disposizione «classica» (CSS ::before)

const radice = document.getElementById("radice");
const CHIAVE_LINGUA = "corso_lingua";

// ------------------------------------------------------------------ utilita'

function h(tag, attributi, ...figli) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attributi || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const f of figli.flat()) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}

function t(chiave, valori) {
  const testo = S.testi[chiave];
  if (testo === undefined) {
    console.error("testo di interfaccia mancante:", chiave);
    return `[${chiave}]`;
  }
  return valori ? testo.replace(/\{(\w+)\}/g, (_, k) => (k in valori ? valori[k] : `{${k}}`)) : testo;
}

const ICONE = {
  spunta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
  croce: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  lucchetto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
  stella: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.6 6.1 6.6.6-5 4.4 1.5 6.5L12 16.7 6.3 20.1l1.5-6.5-5-4.4 6.6-.6z"/></svg>',
  indietro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  avanti: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  cuore: '<svg viewBox="0 0 24 24" style="fill:var(--icona-cuore)"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3.1 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.7 0 5.9 3.8 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  coppa: '<svg viewBox="0 0 24 24" fill="none" style="stroke:var(--icona-coppa)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 01-8 0V4zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 21h8M9 17h6"/></svg>',
  scudo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/></svg>',
  orologio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  libro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13"/></svg>',
  lampo: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
};

function icona(nome, classe) {
  const span = h("span", { class: classe || "", "aria-hidden": "true", html: ICONE[nome] });
  return span;
}

function avvisa(testo, tipo) {
  const box = document.getElementById("avvisi");
  const el = h("div", { class: `avviso ${tipo || ""}` }, testo);
  box.append(el);
  setTimeout(() => el.remove(), 6000);
}

function conLingua(url) {
  return url + (url.includes("?") ? "&" : "?") + "lingua=" + encodeURIComponent(S.lingua);
}

async function api(metodo, url, corpo) {
  const opzioni = { method: metodo, headers: {}, credentials: "same-origin" };
  if (corpo !== undefined) {
    opzioni.headers["Content-Type"] = "application/json";
    opzioni.body = JSON.stringify(corpo);
  }
  let risposta;
  try {
    risposta = await fetch(instrada(url), opzioni);
  } catch (e) {
    avvisa(`${t("errore")}: ${e.message}`, "male");
    throw e;
  }
  const dati = await risposta.json().catch(() => ({}));
  if (risposta.status === 401 && !url.endsWith("/api/accesso")) {
    mostraAccesso(dati.errore);
    throw new Error("accesso richiesto");
  }
  return { ok: risposta.ok, status: risposta.status, dati, metodo, indirizzo: instrada(url) };
}

/** Testo di una risposta HTTP di errore: indirizzo chiamato, stato e messaggio del server (testi errore_http*).
 *  Il {"detail": "Not Found"} di FastAPI vuol dire rotta inesistente: tipico di un server vecchio, lo si dice. */
function testoErrore(r) {
  const d = r.dati || {};
  let dettaglio = "";
  if (d.messaggio) dettaglio = `: ${d.messaggio}`;
  else if (d.detail === "Not Found") dettaglio = t("errore_http_rotta_assente");
  else if (d.detail !== undefined) dettaglio = `: ${typeof d.detail === "string" ? d.detail : JSON.stringify(d.detail)}`;
  return t("errore_http", { metodo: r.metodo, indirizzo: r.indirizzo, stato: r.status, dettaglio });
}

function errore(r) {
  avvisa(`${t("errore")}: ${testoErrore(r)}`, "male");
}

// ------------------------------------------------------------------ presentazione e cornice (OFFICINA-V3)
// Valori di presentazione: config/piattaforma.json -> presentazione, serviti da GET /api/presentazione. Una chiave che manca
// non ha ripiego: avviso esplicito che la nomina (una volta per chiave) e la parte che ne dipende non si disegna.
const mancantiSegnalati = new Set();
function segnalaMancante(chiave) {
  if (mancantiSegnalati.has(chiave)) return;
  mancantiSegnalati.add(chiave);
  console.error("presentazione: chiave mancante", chiave);
  avvisa(t("presentazione_mancante", { chiave }), "male");
}

/** Valore di presentazione per percorso puntato («coriandoli.pezzi»); undefined (e avviso) se manca. */
function pres(percorso) {
  let v = S.presentazione;
  if (!v) { segnalaMancante("presentazione"); return undefined; }
  for (const k of percorso.split(".")) {
    if (v === null || typeof v !== "object" || !(k in v)) { segnalaMancante(`presentazione.${percorso}`); return undefined; }
    v = v[k];
  }
  if (Array.isArray(v) && !v.length) { segnalaMancante(`presentazione.${percorso}`); return undefined; }
  return v;
}

/** Interruttore di presentazione: vero solo se la chiave c'e' ed e' true. Se manca: avviso (da pres) e la parte non si
 *  disegna; se non e' un booleano: avviso che lo dice (mai un falso muto). */
function acceso(percorso) {
  const v = pres(percorso);
  if (v === undefined) return false;  // gia' segnalata da pres
  if (typeof v !== "boolean") {
    const chiave = `presentazione.${percorso}`;
    if (!mancantiSegnalati.has(chiave)) {
      mancantiSegnalati.add(chiave);
      console.error("presentazione: interruttore non booleano", chiave, v);
      avvisa(t("presentazione_tipo_errato", { chiave }), "male");
    }
    return false;
  }
  return v;
}

async function caricaPresentazione() {
  const r = await api("GET", "/api/presentazione");
  if (!r.ok) { S.presentazione = null; errore(r); return false; }
  S.presentazione = r.dati;
  return true;
}

/** Cornice del livello 2 nella lingua attuale; fuori dall'Officina non serve e si azzera. */
async function caricaCornice() {
  S.cornice = null;
  if (S.livello !== 2) return true;
  const r = await api("GET", conLingua("/api/officina/cornice"));
  if (!r.ok) { errore(r); return false; }
  S.cornice = r.dati;
  return true;
}

/** Stato degli esercizi del livello corrente (campo superato), per la legenda della mappa e la chiusura d'unita'. */
async function caricaStatoEsercizi() {
  const livello = S.livello;
  const r = await api("GET", conLingua("/api/esercizi"));
  if (S.livello !== livello) return false;  // risposta arrivata dopo un cambio di livello: non vale piu'
  if (!r.ok) { errore(r); S.eserciziStato = null; return false; }
  S.eserciziStato = Object.fromEntries(r.dati.esercizi.map((e) => [e.numero, Boolean(e.superato)]));
  return true;
}

/** Unita' della cornice per id (O1..O10); un id che la cornice non conosce e' un errore esplicito. */
function unitaCornice(id) {
  if (!S.cornice) return null;
  const u = S.cornice.unita.find((x) => x.id === id);
  if (!u) segnalaMancante(`cornice.unita.${id}`);
  return u || null;
}

/** Cornice visibile nella legenda della mappa e nella testata della pillola (livello 2, presentazione.cornice.attiva).
 *  Spenta: legenda e sottotitolo come prima di OFFICINA-V3. Briefing, ponte e chiusura hanno i loro interruttori. */
function corniceVisibile() {
  return S.livello === 2 && Boolean(S.cornice) && acceso("cornice.attiva");
}

/** Unita' e gancio della cornice per una pillola (livello 2), o null fuori dall'Officina. */
function cornicePillola(pid) {
  if (S.livello !== 2 || !S.cornice) return null;
  for (const u of S.cornice.unita) {
    const p = u.pillole.find((x) => x.id === pid);
    if (p) return { unita: u, pillola: p };
  }
  segnalaMancante(`cornice.pillole.${pid}`);
  return null;
}

/** Pulsante «Mettilo in pratica: Esercizio N» (livello 2, se presentazione.ponte_esercizio.attivo). */
function pulsantePonte(unita, id) {
  if (!unita || unita.esercizio === null || S.livello !== 2 || !acceso("ponte_esercizio.attivo")) return null;
  const superato = S.eserciziStato ? S.eserciziStato[unita.esercizio] : undefined;
  return h("button", { class: `btn ponte-esercizio ${superato ? "fatto" : ""}`, id, "data-esercizio": String(unita.esercizio),
    title: superato ? t("esercizio_stato_superato") : null, onclick: () => apriEsercizi(unita.esercizio) },
    icona(superato ? "spunta" : "lampo"), t("ponte_esercizio", { n: unita.esercizio }));
}

/** Vero se, per questa pillola, il ponte verso l'esercizio numerato va nascosto (PILOTA-CHIUSURA): nelle unita' di
 *  presentazione.ponte_esercizio.unita_solo_approfondimenti l'esercizio numerato e' un approfondimento, quindi il
 *  ponte della pillola compare solo sulle pillole bonus. Le altre unita' (non ancora riscritte) restano come prima. */
function ponteSoloApprofondimenti(unita, pillola) {
  if (!unita || eBonus(pillola)) return false;
  const pe = pres("ponte_esercizio");
  if (!pe) return false;  // gia' segnalata da pres
  const elenco = pe.unita_solo_approfondimenti;
  if (!Array.isArray(elenco)) { segnalaMancante("presentazione.ponte_esercizio.unita_solo_approfondimenti"); return false; }
  return elenco.includes(unita.id);
}

/** Ponte di una pillola (testata e fine spicchio): «Mettilo in pratica: Esercizio N», tranne sulle pillole di nucleo
 *  delle unita' dove l'esercizio numerato e' un approfondimento (ponteSoloApprofondimenti). */
function pontePillola(unita, pillola, id) {
  return ponteSoloApprofondimenti(unita, pillola) ? null : pulsantePonte(unita, id);
}

/** Rimando all'esercizio guidato del portale al posto del ponte (pillola di nucleo con esercizio_guidato, nelle unita'
 *  di ponteSoloApprofondimenti, se presentazione.ponte_esercizio.rimando_guidato): apre la scheda «Esercizio guidato». */
function rimandoGuidato(unita, c, id, apri) {
  if (!c.esercizio_guidato || !ponteSoloApprofondimenti(unita, c) || !acceso("ponte_esercizio.rimando_guidato")) return null;
  return h("button", { class: "btn ponte-esercizio rimando-guidato", id, onclick: apri }, icona("lampo"), t("rimando_guidato"));
}

function leggiLinguaSalvata() {
  try { return localStorage.getItem(CHIAVE_LINGUA); } catch (e) { return null; }
}
function salvaLingua(l) {
  try { localStorage.setItem(CHIAVE_LINGUA, l); } catch (e) { /* preferenza solo locale: se il browser la blocca resta quella della sessione */ }
}

async function caricaInterfaccia(lingua) {
  const r = await fetch(`/api/interfaccia?lingua=${encodeURIComponent(lingua)}`);
  const dati = await r.json();
  if (!r.ok) throw new Error(dati.messaggio || "interfaccia non disponibile");
  S.lingua = dati.lingua;
  S.lingue = dati.lingue;
  S.testi = dati.testi;
  document.documentElement.lang = S.lingua;
  document.title = t("app_titolo");
}

function selettoreLingua() {
  return h("div", { class: "lingue", role: "group", "aria-label": t("lingua") },
    S.lingue.map((l) => h("button", { "aria-pressed": String(l === S.lingua), onclick: () => cambiaLingua(l) }, l.toUpperCase())));
}

async function cambiaLingua(l) {
  if (l === S.lingua) return;
  salvaLingua(l);
  await caricaInterfaccia(l);
  if (!S.stato) { mostraAccesso(); return; }
  await aggiornaDati();
  await caricaCornice();  // la cornice e' nella lingua chiesta: si ricarica a ogni cambio
  if (S.vista === "pillola") await apriPillola(S.pid, { segmento: S.segmento, scheda: S.scheda });
  else if (S.vista === "quiz" && S.quiz && !S.quiz.risposto) await caricaDomandaCorrente();
  else if (S.vista === "riepilogo" && S.pid) await apriRiepilogo(S.pid);
  else if (S.vista === "interruzione" && S.pid) await apriInterruzione(S.pid);
  else if (S.vista === "chiusura" && S.pid) await disegnaChiusuraUnita(S.pid, S.chiusuraRp, { ridisegno: true });
  else disegnaTutto();
}

function marchio() {
  return h("div", { class: "marchio", html:
    '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="gm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--marchio-1)"/><stop offset=".5" style="stop-color:var(--marchio-2)"/><stop offset="1" style="stop-color:var(--marchio-3)"/></linearGradient></defs>' +
    '<circle cx="20" cy="20" r="17" fill="none" stroke="url(#gm)" stroke-width="3.5" stroke-dasharray="20 6.7"/><circle cx="20" cy="20" r="7" fill="url(#gm)"/></svg>' });
}

// ------------------------------------------------------------------ accesso

// PROTEZIONI P1: motivi di un 401 che il server spiega (campo "errore"); ognuno ha il testo omonimo in
// config/interfaccia.json. Qualunque altro motivo resta il generico accesso_negato, come sempre.
const MOTIVI_ACCESSO = ["accesso_negato", "invito_scaduto", "invito_non_ancora_valido", "beta_conclusa", "sessione_sostituita", "avvio_non_riconosciuto"];
const testoAccesso = (motivo) => t(MOTIVI_ACCESSO.includes(motivo) ? motivo : "accesso_negato");

function mostraAccesso(motivo) {
  S.stato = null;
  document.getElementById("filigrana")?.remove();  // PROTEZIONI P4: mai sulla pagina d'accesso
  smontaSegnala();  // DISPOSITIVO-SEGNALAZIONI: niente «Segnala» sulla pagina d'accesso
  distruggiModulo();
  radice.replaceChildren();
  const err = h("div", { class: "accesso-errore", role: "alert" });
  // sessione chiusa dal server con un motivo (altro dispositivo, invito scaduto, beta conclusa): lo si dice
  if (MOTIVI_ACCESSO.includes(motivo)) err.textContent = t(motivo);
  const email = h("input", { id: "email", type: "email", autocomplete: "email", required: true });
  const codice = h("input", { id: "codice", type: "password", autocomplete: "one-time-code", required: true });
  const form = h("form", {
    onsubmit: async (ev) => {
      ev.preventDefault();
      err.textContent = "";
      const r = await accessoConDispositivo(email.value, codice.value);  // DISPOSITIVO-SEGNALAZIONI
      if (!r.ok) { err.textContent = r.status === 401 ? testoAccesso(r.dati.errore) : (r.dati.messaggio || `HTTP ${r.status}`); return; }
      await avvia();
    },
  },
    h("div", { class: "campo" }, h("label", { for: "email" }, t("email")), email),
    h("div", { class: "campo" }, h("label", { for: "codice" }, t("codice")), codice),
    h("button", { class: "btn btn-primario", type: "submit" }, t("entra")),
    err);
  radice.append(h("div", { class: "accesso" },
    h("div", { class: "accesso-scheda entra" },
      h("div", { class: "accesso-lingue" }, selettoreLingua()),
      marchio(),
      h("h1", {}, t("accesso_titolo")),
      h("p", {}, t("accesso_spiega")),
      form,
      notaDispositivo(),  // DISPOSITIVO-SEGNALAZIONI
      h("div", { class: "nota-protezione" }, icona("scudo"), t("nota_protezione")))));
  email.focus();
}

// ------------------------------------------------------------------ dati

async function aggiornaDati() {
  const [s, p, l] = await Promise.all([api("GET", conLingua("/api/stato")), api("GET", conLingua("/api/percorso")),
    api("GET", conLingua("/api/livelli"))]);
  if (!s.ok) { errore(s); return false; }
  if (!p.ok) { errore(p); return false; }
  S.stato = s.dati;
  S.percorso = p.dati;
  S.livelli = l.ok ? l.dati.livelli : null;  // senza livelli la barra mostra solo il livello 1 (nessun errore a schermo)
  return true;
}

async function cambiaLivello(n) {
  if (n === S.livello) return;
  const prima = S.livello;
  distruggiModulo();
  S.livello = n;
  S.pid = null;
  S.quiz = null;
  S.eserciziStato = null;
  if (!(await aggiornaDati())) { S.livello = prima; await aggiornaDati(); }
  await caricaCornice();
  S.vista = S.stato.convalescenza ? "debriefing" : (devoMostrareBriefing() ? "briefing" : "mappa");
  disegnaTutto();
  if (S.vista === "debriefing") await apriDebriefing();
}

// Dopo i moduli del livello corrente: il passaggio all'altro livello (l'Officina compare dopo gli 8 moduli).
function voceLivelli() {
  const l2 = S.livelli && S.livelli.find((l) => l.numero === 2);
  if (!l2) return null;
  if (S.livello === 2) {
    return h("div", { class: "gruppo-anello gruppo-livelli" },
      h("h2", {}, t("livelli")),
      S.cornice && acceso("briefing_ingresso.attivo") ? h("button", { class: `voce voce-briefing ${S.vista === "briefing" ? "attiva" : ""}`, id: "voce-briefing", onclick: apriBriefing },
        icona("stella", "icona-stato"), h("span", {}, t("come_funziona_officina"))) : null,
      h("button", { class: "voce voce-livello", id: "voce-livello-1", onclick: () => cambiaLivello(1) },
        icona("libro", "icona-stato"), h("span", {}, t("torna_livello1"))));
  }
  return h("div", { class: "gruppo-anello gruppo-livelli" },
    h("h2", {}, t("livello2_titolo")),
    h("button", { class: "voce voce-livello", id: "voce-livello-2", disabled: !l2.sbloccato,
      title: l2.sbloccato ? l2.titolo : t("officina_bloccata", { superati: l2.livello1.spicchi_superati, totali: l2.livello1.spicchi_erogabili }),
      onclick: () => cambiaLivello(2) },
      l2.sbloccato ? icona("lampo", "icona-stato") : icona("lucchetto", "icona-stato"), h("span", {}, l2.titolo),
      l2.deroga_alpha ? h("span", { class: "distintivo" }, t("officina_deroga")) : ""),
    !l2.sbloccato ? h("small", {}, t("officina_bloccata", { superati: l2.livello1.spicchi_superati, totali: l2.livello1.spicchi_erogabili })) : null);
}

function spicchio(pid) {
  for (const a of S.percorso.anelli) for (const s of a.spicchi) if (s.pillola === pid) return { anello: a, spicchio: s };
  return null;
}

/** Codice VISIBILE di una pillola (V5, A9): lo manda il server (percorso.codice_visibile); l'id resta interno.
 *  Un codice assente e' un errore dichiarato (avviso a schermo), mai sostituito in silenzio. */
function codicePillola(pid) {
  const x = spicchio(pid);
  if (!x || typeof x.spicchio.codice !== "string" || !x.spicchio.codice) { segnalaMancante(`percorso.anelli[].spicchi[${pid}].codice`); return pid; }
  return x.spicchio.codice;
}
/** Codice di una voce che lo porta con se' ({id, codice}); assente = errore dichiarato. */
function codiceVoce(v) {
  if (typeof v.codice !== "string" || !v.codice) { segnalaMancante(`codice:${v.id}`); return v.id; }
  return v.codice;
}
/** Spicchi di un anello con il nucleo prima e gli approfondimenti dopo (ordine relativo invariato): i bonus non
 *  sono mai prerequisiti, quindi l'ordine resta compatibile con i prerequisiti. */
function nucleoPoiBonus(spicchi) {
  return [...spicchi.filter((x) => !eBonus(x)), ...spicchi.filter(eBonus)];
}

async function avvia() {
  const ok = await aggiornaDati();
  if (!ok) return;
  await caricaPresentazione();
  await caricaCornice();
  S.vista = S.stato.convalescenza ? "debriefing" : "mappa";
  disegnaTutto();
  await montaSegnala();  // DISPOSITIVO-SEGNALAZIONI: pulsante fisso «Segnala» (solo con segnalazioni.attive)
  if (S.vista === "debriefing") await apriDebriefing();
}

// ------------------------------------------------------------------ shell

function disegnaTutto() {
  // uscendo dalla pagina degli esercizi lo stato «superato» puo' essere cambiato (verifica fatta li'): si rilegge al bisogno
  if (S.vistaDisegnata === "esercizi" && S.vista !== "esercizi") S.eserciziStato = null;
  // V4 FIX-FINALI (F2.1 del collaudo): cambiando vista, livello o pillola la pagina riparte dall'alto; un ridisegno
  // della stessa vista (es. domanda successiva dello stesso quiz) lascia lo scorrimento dov'e'
  const altraPagina = S.vistaDisegnata !== S.vista || S.livelloDisegnato !== S.livello || S.pidDisegnato !== S.pid;
  S.vistaDisegnata = S.vista;
  S.livelloDisegnato = S.livello;
  S.pidDisegnato = S.pid;
  distruggiModulo();
  radice.replaceChildren(testata(), h("div", { class: "corpo" }, laterale(), h("main", { class: "principale", id: "principale" })));
  if (altraPagina) paginaInCima();
  disegnaPrincipale();
  montaFiligrana();  // PROTEZIONI P4: solo se il server manda il campo filigrana (profilo beta)
}

// ------------------------------------------------------------------ PROTEZIONI P4: filigrana visibile
// Testo e valori di disegno arrivano dal server (GET /api/stato, campo filigrana; config protezioni.filigrana_visibile):
// la shell non compone il testo e non ha valori propri. Un solo strato, figlio di <body> (fuori da #radice, che si
// ridisegna), in position: fixed sopra l'area #principale: e' fuori dal flusso, quindi non sposta nulla; aria-hidden,
// nessun focus, pointer-events: none, nessuna animazione (app.css, .filigrana). Mai sulla barra laterale (copre solo il
// rettangolo visibile di #principale, sotto la testata) ne' sulla pagina d'accesso (mostraAccesso lo toglie).
function montaFiligrana() {
  const f = S.stato && S.stato.filigrana;
  let strato = document.getElementById("filigrana");
  if (!f) { if (strato) strato.remove(); return; }
  if (!strato) {
    strato = h("div", { id: "filigrana", class: "filigrana", "aria-hidden": "true" });
    document.body.append(strato);
  }
  if (!S.filigranaAscolti) {
    S.filigranaAscolti = true;
    window.addEventListener("resize", posizionaFiligrana);
    window.addEventListener("scroll", posizionaFiligrana, { passive: true, capture: true });
    S.osservaFiligrana = new ResizeObserver(posizionaFiligrana);
  }
  const carattere = getComputedStyle(document.body).fontFamily;
  strato.style.backgroundImage = `url("${immagineFiligrana(f, carattere, misuraTesto)}")`;
  strato.style.setProperty("--filigrana-opacita", String(f.opacita));
  strato.style.setProperty("--filigrana-opacita-stampa", String(f.opacita_stampa));
  S.osservaFiligrana.disconnect();
  const area = document.getElementById("principale");
  if (area) S.osservaFiligrana.observe(area);
  posizionaFiligrana();
}

/** Larghezza del testo nel carattere dato (canvas 2d: la stessa misura del disegno del browser). */
function misuraTesto(testo, carattere) {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) throw new Error("filigrana: il browser non sa misurare il testo (canvas 2d assente)");
  ctx.font = carattere;
  return ctx.measureText(testo).width;
}

/** Tessera SVG (data URL) ripetuta come sfondo dello strato: il testo inclinato al centro, con passo_px di spazio vuoto
 *  attorno al suo ingombro, cosi' le ripetizioni non si toccano e la tessera si ripete senza tagli. */
function immagineFiligrana(f, carattere, misura) {
  const dim = f.dimensione_carattere_px;
  const largo = misura(f.testo, `${dim}px ${carattere}`);
  const rad = (Math.abs(f.angolo_gradi) * Math.PI) / 180;
  const w = Math.ceil(largo * Math.cos(rad) + dim * Math.sin(rad) + f.passo_px);
  const a = Math.ceil(largo * Math.sin(rad) + dim * Math.cos(rad) + f.passo_px);
  const xml = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${a}">`
    + `<text x="${w / 2}" y="${a / 2}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${f.angolo_gradi} ${w / 2} ${a / 2})"`
    + ` fill="${xml(f.colore)}" font-size="${dim}" font-family="${xml(carattere)}">${xml(f.testo)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Porta lo strato sul rettangolo VISIBILE di #principale (sotto la testata, dentro la finestra del browser). */
function posizionaFiligrana() {
  const strato = document.getElementById("filigrana");
  if (!strato) return;
  const area = document.getElementById("principale");
  const testata = document.querySelector(".testata");
  const r = area ? area.getBoundingClientRect() : null;
  const cima = r ? Math.max(r.top, testata ? testata.getBoundingClientRect().bottom : 0) : 0;
  const fondo = r ? Math.min(r.bottom, window.innerHeight) : 0;
  strato.classList.toggle("nascosto", !r || fondo <= cima || r.width <= 0);
  if (!r) return;
  Object.assign(strato.style, { top: `${cima}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${Math.max(0, fondo - cima)}px` });
}

/** Porta la pagina in cima: la finestra del browser (documento) e la colonna principale, che nella lezione scorre da sola. */
function paginaInCima() {
  for (const el of [document.scrollingElement || document.documentElement, document.body, document.getElementById("principale")]) {
    if (el) el.scrollTop = 0;
  }
}

function testata() {
  const st = S.stato;
  const quota = Math.round((st.salute / st.salute_massima) * 100);
  const record = st.record
    ? t("record_formato", { quota: Math.round(st.record.quota_passaggi_puliti * 100), salute: st.record.salute_finale })
    : t("record_nessuno");
  return h("header", { class: "testata" },
    marchio(),
    h("div", {}, h("div", { class: "titolo" }, t("app_titolo")), h("div", { class: "sottotitolo" }, S.percorso.corso)),
    h("div", { class: "spazio" }),
    h("div", { class: "salute", id: "salute", title: t("salute_spiega") },
      icona("cuore"),
      h("span", { class: "salute-etichetta" }, t("salute")),
      h("div", { class: "salute-barra", role: "meter", "aria-valuemin": "0", "aria-valuemax": String(st.salute_massima), "aria-valuenow": String(st.salute) },
        h("div", { class: "salute-riempimento", id: "salute-riempimento", style: `width:${quota}%` })),
      h("span", { class: "salute-valore", id: "salute-valore" }, `${st.salute}/${st.salute_massima}`)),
    h("div", { class: "record", title: t("record") }, icona("coppa"), h("span", {}, t("record"), ": ", h("b", {}, record))),
    pulsanteSegnala(),  // MESSAGGI-SEGNALA: «Segnala» nella testata (null se le segnalazioni sono spente)
    selettoreLingua(),
    h("button", { class: "btn btn-fantasma", onclick: esci }, t("esci")));
}

function aggiornaSalute(nuova, delta) {
  S.stato.salute = nuova;
  const riemp = document.getElementById("salute-riempimento");
  const val = document.getElementById("salute-valore");
  const box = document.getElementById("salute");
  if (!riemp) return;
  riemp.style.width = `${Math.round((nuova / S.stato.salute_massima) * 100)}%`;
  val.textContent = `${nuova}/${S.stato.salute_massima}`;
  // V4-REGOLE (A.3.5): il danno si vede solo dalla barra che cala; numero rosso e scossa solo con
  // presentazione.danno_salute.mostra_numero. Il recupero (+N, in verde) resta sempre.
  const numeroDanno = delta < 0 && acceso("danno_salute.mostra_numero");
  if (delta > 0 || numeroDanno) {
    const v = h("span", { class: `salute-volante ${delta > 0 ? "su" : ""}` }, `${delta > 0 ? "+" : ""}${delta}`);
    box.append(v);
    setTimeout(() => v.remove(), 1500);
  }
  if (numeroDanno) { box.classList.remove("colpita"); void box.offsetWidth; box.classList.add("colpita"); }
}

async function esci() {
  await api("POST", "/api/uscita");
  mostraAccesso();
}

/** Colore dell'anello i (ciclico) da presentazione.colori_anelli; undefined se la chiave manca (avviso gia' dato). */
function coloreAnello(i) {
  const c = pres("colori_anelli");
  return c ? c[i % c.length] : undefined;
}

const STATI_LEGENDA = ["da_iniziare", "in_corso", "superato", "non_superato"];  // stati con un colore in presentazione.colori_stati
const MISURE_SEGNO_SUPERATO = ["lato_px", "scarto_px", "tratto_px"];  // misure della spunta sugli spicchi superati (presentazione.segno_superato)

/** Nomi delle unita' (moduli) di un anello, nell'ordine in cui compaiono: un anello puo' riunirne piu' d'una. */
function unitaAnello(a) {
  return [...new Set(a.spicchi.map((s) => s.titolo_modulo).filter(Boolean))];
}

function iconaStato(stato) {
  if (stato === "superato") return h("span", { class: "icona-stato", style: "color:var(--ok)", html: ICONE.spunta });
  if (stato === "non_superato") return h("span", { class: "icona-stato", style: "color:var(--male)", html: ICONE.croce });
  if (stato === "in_corso") return h("span", { class: "icona-stato", style: "color:var(--agisce)", html: ICONE.orologio });
  if (stato === "in_preparazione") return h("span", { class: "icona-stato", style: "color:var(--tenue-2)", html: ICONE.libro });
  return h("span", { class: "icona-stato", style: "color:var(--primario)", html: ICONE.lampo });
}

function etichettaAnello(a) {
  // per posizione, non per numero: con l'anello 0 d'ingresso (O0 «Il banco di lavoro», PILOTA) l'esterno e' il primo
  const anelli = S.percorso.anelli;
  if (a === anelli[0]) return t("anello_esterno");
  if (a === anelli[anelli.length - 1]) return t("anello_interno");
  return "";
}

// ------------------------------------------------------------------ nucleo e bonus (PILOTA, regola di France 5)
// Il server dice la fascia di ogni pillola (spicchio.fascia, contenuto.fascia), se un'unita' e' superata col solo nucleo
// (moduli[].superato) e i punti bonus (percorso.punti_bonus). Una pillola bonus si riconosce da etichetta, bordo
// tratteggiato e testo (mai solo dal colore) e dice che si puo' saltare.

/** Vero se lo spicchio e' un approfondimento (bonus). */
function eBonus(s) {
  return Boolean(s) && s.fascia === "bonus";
}

/** Distintivo «approfondimento» per una pillola bonus; null per il nucleo. */
function distintivoBonus(s) {
  return eBonus(s) ? h("span", { class: "distintivo distintivo-bonus", title: t("bonus_spiega") }, t("bonus_etichetta")) : null;
}

/** Riquadro dei punti bonus sopra la legenda (solo se il server li tiene attivi e il corso ha pillole bonus). */
function riquadroPuntiBonus() {
  const pb = S.percorso.punti_bonus;
  if (!pb || !pb.attivo || !pb.pillole_bonus) return null;
  return h("div", { class: "punti-bonus", id: "punti-bonus", role: "status" },
    h("span", { class: "punti-bonus-numero" }, String(pb.punti)),
    h("div", { class: "punti-bonus-testo" },
      h("b", {}, t("punti_bonus_titolo")),
      h("span", {}, t("punti_bonus_conteggio", { n: pb.pillole_bonus_superate, totale: pb.pillole_bonus })),
      h("small", {}, t("bonus_spiega"))));
}

// ------------------------------------------------------------------ sblocco (V4-REGOLE, A.3.2)
// Il server dice per ogni pillola e unita' se e' aperta allo studente (sbloccato), se si puo' aprire (apribile: anche per
// la deroga del collaudo alpha) e, se chiusa, il motivo (si_apre_dopo). La shell lo scrive in chiaro, mai una porta muta.

/** Motivo della chiusura in una riga («Si apre dopo PO1.2, il completamento di O1, O2»); con lungo, anche i titoli. */
function motivoChiusura(m, lungo) {
  if (!m) return "";
  if (m.tipo === "anello") return t("si_apre_dopo_anello");
  const pillole = m.pillole.map((p) => (lungo ? `${codiceVoce(p)} «${p.titolo}»` : codiceVoce(p)));
  const unita = m.moduli.length ? [t("si_apre_dopo_unita", { unita: m.moduli.map((x) => x.id).join(", ") })] : [];
  return t("si_apre_dopo", { elenco: [...pillole, ...unita].join(", ") });
}

/** Stato di sblocco di un'unita' (modulo) dal percorso caricato; un id sconosciuto e' un errore esplicito. */
function moduloSblocco(id) {
  const m = S.percorso.moduli.find((x) => x.id === id);
  if (!m) console.error("sblocco: modulo sconosciuto al percorso", id);
  return m || null;
}

/** Prossima pillola (e unita') consigliata, calcolata dal server (percorso.consigliata.*): null se spenta o se non c'e'.
 *  Un percorso senza il campo viene da un server di un'altra versione: avviso esplicito, una volta. */
function consigliata() {
  const c = S.percorso.consigliata;
  if (c === undefined) {
    if (!mancantiSegnalati.has("percorso.consigliata")) {
      mancantiSegnalati.add("percorso.consigliata");
      console.error("percorso: manca il campo consigliata");
      avvisa(t("consigliata_mancante"), "male");
    }
    return null;
  }
  return c.attiva && c.pillola ? c : null;
}

/** Riquadro «Prossima unita' consigliata» in testa alla legenda della mappa, con il pulsante che apre la pillola. */
function riquadroConsigliata(c) {
  if (!c) return null;
  return h("div", { class: "consigliata-riquadro", id: "consigliata", "data-pillola": c.pillola, "data-unita": c.modulo },
    icona("stella", "consigliata-icona"),
    h("div", { class: "consigliata-testo" },
      h("b", {}, t("consigliata_titolo")),
      h("span", {}, t("consigliata_testo", { unita: c.modulo, titolo_unita: c.titolo_modulo, pillola: codiceVoce({ id: c.pillola, codice: c.codice }), titolo: c.titolo }))),
    h("button", { class: "btn btn-primario", id: "consigliata-apri", onclick: () => apriPillola(c.pillola) },
      t("consigliata_apri", { pillola: codiceVoce({ id: c.pillola, codice: c.codice }) }), icona("avanti")));
}

/** Riga «chiusa: si apre dopo …» (lucchetto + testo) per un'unita' o una pillola chiusa; null se aperta. */
function rigaChiusura(m, classe, lungo) {
  if (!m) return null;
  return h("span", { class: `motivo-chiusura ${classe || ""}` }, icona("lucchetto"), h("span", {}, motivoChiusura(m, lungo)));
}

function laterale() {
  return h("aside", { class: "laterale", id: "laterale" },
    // esercizi pratici (cantiere esercizi/): la pagina e' un modulo a parte, caricato dopo l'accesso
    h("button", { class: `voce voce-esercizi ${S.vista === "esercizi" ? "attiva" : ""}`, id: "voce-esercizi",
      onclick: () => apriEsercizi() }, icona("lampo", "icona-stato"), h("span", {}, t("esercizi_pratici"))),
    // V5 (R1): le fonti non si mostrano agli studenti; la voce c'e' solo con presentazione.bibliografia.visibile
    acceso("bibliografia.visibile") ? h("button", { class: `voce voce-bibliografia ${S.vista === "bibliografia" ? "attiva" : ""}`, id: "voce-bibliografia",
      onclick: apriBibliografia }, icona("libro", "icona-stato"), h("span", {}, t("bibliografia"))) : null,
    h("h2", {}, t("missioni")),
    S.percorso.anelli.map((a, i) => h("div", { class: "gruppo-anello" },
      h("h3", {}, coloreAnello(i) ? h("span", { class: "pallino", style: `background:${coloreAnello(i)}` }) : null,
        `${t("anello")} ${a.numero}`, h("small", {}, etichettaAnello(a)), !a.sbloccato ? icona("lucchetto", "icona-stato") : null),
      h("div", { class: "unita-anello" }, unitaAnello(a).join(" · ")),
      // unita' chiusa: il motivo sotto il titolo del gruppo (una pillola chiusa lo ripete in piccolo)
      moduliAnello(a).map((m) => { const ms = moduloSblocco(m.id); return ms && !ms.sbloccato ? rigaChiusura(ms.si_apre_dopo, "motivo-unita") : null; }),
      // nucleo prima; gli approfondimenti dopo, sotto la loro intestazione (V5, A9)
      nucleoPoiBonus(a.spicchi).flatMap((s, k, tutti) => [
        eBonus(s) && (k === 0 || !eBonus(tutti[k - 1])) ? h("h4", { class: "gruppo-approfondimenti", "data-gruppo": "approfondimenti" }, t("approfondimenti_gruppo")) : null,
        h("button", {
        class: `voce ${s.stato} ${S.pid === s.pillola && S.vista !== "mappa" ? "attiva" : ""} ${s.sbloccato ? "" : "chiusa"} ${eBonus(s) ? "bonus" : ""}`,
        disabled: !s.apribile,
        "data-pillola": s.pillola,
        title: `${codiceVoce({ id: s.pillola, codice: s.codice })} · ${s.sbloccato ? t("stato_" + s.stato) : motivoChiusura(s.si_apre_dopo, true)}`,
        onclick: () => apriPillola(s.pillola),
      }, s.sbloccato ? iconaStato(s.stato) : icona("lucchetto", "icona-stato"),
        h("span", {}, h("span", { class: "sigla" }, codiceVoce({ id: s.pillola, codice: s.codice })), " ", s.titolo, distintivoBonus(s),
          !s.sbloccato ? h("small", { class: "motivo-pillola" }, motivoChiusura(s.si_apre_dopo)) : null),
        s.ha_lezione ? h("span", { class: "distintivo" }, t("interattiva")) : "")]))),
    voceLivelli());
}

function disegnaPrincipale() {
  const el = document.getElementById("principale");
  if (!el) return;
  // V5: il suggerimento della mappa non resta sospeso sopra la vista nuova (lo spicchio cliccato sparisce senza mouseleave)
  const tip = document.getElementById("suggerimento");
  if (tip) tip.classList.remove("visibile");
  el.replaceChildren();
  if (S.vista === "mappa") el.append(vistaMappa());
  if (S.vista === "briefing") {
    el.append(vistaBriefing());
    const titolo = document.getElementById("briefing-titolo");
    if (titolo) titolo.focus({ preventScroll: true });  // accessibilita': il focus parte dal titolo della vista
  }
  if (S.vista === "esercizi") montaEsercizi(el);
  if (S.vista === "bibliografia" && acceso("bibliografia.visibile")) montaBibliografia(el);
}

// ------------------------------------------------------------------ bibliografia (dati/bibliografia.json, senza URL)

function apriBibliografia() {
  S.vista = "bibliografia";
  S.pid = null;
  disegnaTutto();
}

async function montaBibliografia(el) {
  el.replaceChildren(h("div", { class: "caricamento" }, t("caricamento")));
  const r = await api("GET", conLingua("/api/bibliografia"));
  if (!r.ok) return errore(r);
  if (S.vista !== "bibliografia") return;
  const b = r.dati;
  el.replaceChildren(h("div", { class: "bibliografia testo-lungo entra" },
    h("h1", {}, t("bibliografia")),
    h("p", { class: "sottotitolo" }, t("bibliografia_spiega")),
    b.esempio ? h("div", { class: "prova-tu", role: "note" }, icona("libro"), h("span", {}, t("bibliografia_esempio"))) : null,
    b.opere.length
      ? h("ol", { class: "opere" }, b.opere.map((o) => h("li", { class: "opera" },
        h("div", { class: "opera-titolo" }, o.titolo, o.tipo ? h("span", { class: "distintivo" }, o.tipo) : null),
        h("div", { class: "opera-dati" }, [o.autori, o.editore, o.anno].filter((x) => x !== undefined && x !== null && x !== "").join(" · ")),
        o.nota ? h("div", { class: "opera-nota" }, o.nota) : null)))
      : h("p", {}, t("bibliografia_vuota"))));
}

// ------------------------------------------------------------------ esercizi pratici (modulo protetto)

/** Pagina degli esercizi; con un numero apre direttamente quella scheda (pulsante «Mettilo in pratica: Esercizio N»). */
function apriEsercizi(numero) {
  if (numero !== undefined && !Number.isInteger(numero)) throw new Error(`apriEsercizi: numero d'esercizio non intero («${numero}»)`);
  S.vista = "esercizi";
  S.pid = null;
  S.esercizioDaAprire = numero === undefined ? null : numero;
  disegnaTutto();
}

async function montaEsercizi(el) {
  try {
    const mod = await import("/protetto/esercizi/esercizi.js");
    const apri = S.esercizioDaAprire;
    S.esercizioDaAprire = null;
    S.modulo = mod.monta(el, { lingua: S.lingua, livello: S.livello, api, conLingua, avvisa, h, apri: apri === null ? undefined : apri });
  } catch (e) {
    el.append(h("div", { class: "scheda" }, `${t("errore")}: ${e.message}`));
  }
}

// ------------------------------------------------------------------ mappa a bersaglio

function arco(cx, cy, r1, r2, a1, a2) {
  const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const grande = a2 - a1 > Math.PI ? 1 : 0;
  const [x1, y1] = p(r2, a1), [x2, y2] = p(r2, a2), [x3, y3] = p(r1, a2), [x4, y4] = p(r1, a1);
  return `M${x1},${y1} A${r2},${r2} 0 ${grande} 1 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 ${grande} 0 ${x4},${y4} Z`;
}

/** Centro dei segni di uno spicchio (punto medio dell'arco a raggio rm, angolo am): con scarto > 0 la stella va indietro
 * e la spunta avanti lungo l'arco, di scarto unita' ciascuna (funzione pura). */
function postiSegni(cx, cy, rm, am, scarto) {
  const punto = (d) => { const a = am + d / rm; return { x: cx + rm * Math.cos(a), y: cy + rm * Math.sin(a) }; };
  return { stella: punto(-scarto), spunta: punto(scarto) };
}

/** Spunta bianca dello stato «superato» (stessa forma di ICONE.spunta, 24 di lato) centrata in p, misure da presentazione.segno_superato. */
function spuntaSuperato(NS, p, segno) {
  const k = segno.lato_px / 24;
  const el = document.createElementNS(NS, "path");
  el.setAttribute("d", "M5 12.5l4.2 4.2L19 7");
  el.setAttribute("transform", `translate(${p.x - segno.lato_px / 2},${p.y - segno.lato_px / 2}) scale(${k})`);
  el.setAttribute("stroke-width", String(segno.tratto_px / k));
  el.setAttribute("class", "spunta-superato");
  el.setAttribute("pointer-events", "none");
  el.setAttribute("aria-hidden", "true");
  return el;
}

function coloreSpicchio(s, i) {
  const base = coloreAnello(i);
  switch (s.stato) {
    case "superato": return "url(#g-superato)";
    case "in_corso": return "url(#g-in-corso)";
    case "non_superato": return "url(#g-non-superato)";
    case "in_preparazione": return "url(#tratteggio)";
    default: return base;
  }
}

function vistaMappa() {
  // i colori della mappa arrivano tutti da presentazione (anelli, stati): se mancano la mappa non si disegna
  const anelli = pres("colori_anelli");
  const stati = pres("colori_stati");
  const prep = pres("colori_in_preparazione");
  const segno = pres("segno_superato");  // COLORI-RISERVA: spunta sugli spicchi superati (segno non cromatico)
  const mancaSegno = segno ? MISURE_SEGNO_SUPERATO.find((k) => !(k in segno)) : null;
  if (mancaSegno) segnalaMancante(`presentazione.segno_superato.${mancaSegno}`);
  const mancaStato = stati ? STATI_LEGENDA.find((k) => !(k in stati)) : null;
  if (mancaStato) segnalaMancante(`presentazione.colori_stati.${mancaStato}`);
  const mancaPrep = prep ? ["sfondo", "tratto"].find((k) => !(k in prep)) : null;
  if (mancaPrep) segnalaMancante(`presentazione.colori_in_preparazione.${mancaPrep}`);
  if (!anelli || !stati || mancaStato || !prep || mancaPrep || !segno || mancaSegno) return h("div", { class: "scheda mappa-mancante", role: "alert" }, t("presentazione_mancante", { chiave: "presentazione.colori_anelli / colori_stati / colori_in_preparazione / segno_superato" }));
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 600 600");
  svg.setAttribute("class", "mappa-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", t("mappa_titolo"));
  // gradienti degli stati costruiti dal colore di config: dal colore schiarito (quota in app.css, --mappa-gradiente-chiaro) al colore pieno
  // («superato» ha la sua quota, --mappa-gradiente-chiaro-superato: COLORI-RISERVA, deve restare piu' scuro di ogni anello)
  const gradiente = (id, colore, quota) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb, ${colore} var(${quota}), var(--superficie))"/><stop offset="1" style="stop-color:${colore}"/></linearGradient>`;
  svg.innerHTML = `<defs>
    ${gradiente("g-superato", stati.superato, "--mappa-gradiente-chiaro-superato")}
    ${gradiente("g-in-corso", stati.in_corso, "--mappa-gradiente-chiaro")}
    ${gradiente("g-non-superato", stati.non_superato, "--mappa-gradiente-chiaro")}
    <pattern id="tratteggio" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" style="fill:${prep.sfondo}"/><line x1="0" y1="0" x2="0" y2="8" style="stroke:${prep.tratto}" stroke-width="3"/></pattern>
    <pattern id="puntini-bonus" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.4" class="puntino-bonus"/></pattern>
    <pattern id="puntini-bonus-superato" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.4" class="puntino-bonus-superato"/></pattern>
    <radialGradient id="g-centro"><stop offset="0" style="stop-color:var(--superficie)"/><stop offset="1" style="stop-color:var(--primario-chiaro)"/></radialGradient>
  </defs>`;
  const cx = 300, cy = 300, rMax = 292, rMin = 58;
  const n = S.percorso.anelli.length;
  const banda = (rMax - rMin) / n;
  const tip = document.getElementById("suggerimento");
  const cons = consigliata();
  S.percorso.anelli.forEach((a, i) => {
    const r2 = rMax - i * banda, r1 = r2 - banda + 3;
    const ordinati = nucleoPoiBonus(a.spicchi);  // approfondimenti dopo il nucleo (V5, A9)
    const k = ordinati.length;
    const passo = (Math.PI * 2) / k;
    const scarto = Math.min(0.025, passo * 0.08);
    const gruppo = document.createElementNS(NS, "g");
    ordinati.forEach((s, j) => {
      const a1 = -Math.PI / 2 + j * passo + scarto, a2 = a1 + passo - 2 * scarto;
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", arco(cx, cy, r1, r2, a1, a2));
      path.setAttribute("fill", coloreSpicchio(s, i));
      path.setAttribute("stroke-width", "1.5");
      const eConsigliata = Boolean(cons) && cons.pillola === s.pillola;
      path.setAttribute("class", `spicchio ${s.ha_lezione && s.stato === "da_iniziare" ? "attesa" : ""} ${eConsigliata ? "consigliata" : ""}`);
      if (eBonus(s)) { path.classList.add("bonus"); path.setAttribute("data-fascia", "bonus"); }  // approfondimento (PILOTA)
      if (s.stato === "superato") path.classList.add("superato");  // COLORI-RISERVA: colore pieno e spunta
      if (eConsigliata) path.setAttribute("data-consigliata", "si");
      // pillola chiusa allo studente (A.3.2): spicchio spento, motivo nell'etichetta e nel suggerimento
      const statoTesto = (s.sbloccato ? t("stato_" + s.stato) : `${t("pillola_chiusa")} — ${motivoChiusura(s.si_apre_dopo)}`)
        + (eConsigliata ? ` — ${t("consigliata_distintivo")}` : "")
        + (eBonus(s) ? ` — ${t("bonus_etichetta")}: ${t("bonus_spiega")}` : "");
      if (!s.sbloccato) path.setAttribute("opacity", "0.35");
      path.setAttribute("tabindex", s.apribile ? "0" : "-1");
      path.setAttribute("role", "button");
      path.setAttribute("aria-label", `${codiceVoce({ id: s.pillola, codice: s.codice })} ${s.titolo}: ${statoTesto}`);
      if (s.stato === "da_iniziare" && !s.ha_lezione) path.setAttribute("fill-opacity", "0.55");
      const apri = () => { if (s.apribile) apriPillola(s.pillola); };
      path.addEventListener("click", apri);
      path.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); apri(); } });
      path.addEventListener("mousemove", (e) => {
        tip.textContent = `${codiceVoce({ id: s.pillola, codice: s.codice })} · ${s.titolo} — ${statoTesto}`;
        tip.style.left = `${e.clientX + 14}px`;
        tip.style.top = `${e.clientY + 14}px`;
        tip.classList.add("visibile");
      });
      path.addEventListener("mouseleave", () => tip.classList.remove("visibile"));
      gruppo.append(path);
      if (eBonus(s)) {
        // PILOTA: trama a puntini sopra lo spicchio approfondimento, anche quando e' chiuso (mai solo il colore o il bordo)
        const trama = document.createElementNS(NS, "path");
        trama.setAttribute("d", arco(cx, cy, r1, r2, a1, a2));
        // COLORI-RISERVA: sul blu notte del superato puntini e tratteggio chiari (scuri non si vedrebbero)
        trama.setAttribute("fill", s.stato === "superato" ? "url(#puntini-bonus-superato)" : "url(#puntini-bonus)");
        trama.setAttribute("class", `trama-bonus ${s.stato === "superato" ? "superato" : ""}`);
        trama.setAttribute("pointer-events", "none");
        trama.setAttribute("aria-hidden", "true");
        gruppo.append(trama);
      }
      // COLORI-RISERVA: spunta al centro dello spicchio superato; con la stella della lezione i due segni si scostano lungo l'arco
      const fatto = s.stato === "superato";
      const posti = postiSegni(cx, cy, (r1 + r2) / 2, (a1 + a2) / 2, s.ha_lezione && fatto ? segno.scarto_px : 0);
      if (fatto) gruppo.append(spuntaSuperato(NS, posti.spunta, segno));
      if (s.ha_lezione) {
        const stella = document.createElementNS(NS, "path");
        const { x, y } = posti.stella;
        stella.setAttribute("d", "M0,-7 L2,-2.2 7,-2 3.1,1.2 4.3,6.3 0,3.5 -4.3,6.3 -3.1,1.2 -7,-2 -2,-2.2Z");
        stella.setAttribute("transform", `translate(${x},${y})`);
        stella.setAttribute("class", "stella-lezione");
        stella.setAttribute("stroke-width", ".8");
        stella.setAttribute("pointer-events", "none");
        gruppo.append(stella);
      }
    });
    // confine fra nucleo e approfondimenti: un tratto netto sull'anello (V5, A9); la legenda lo spiega
    const primoBonus = ordinati.findIndex(eBonus);
    if (primoBonus > 0) {
      const ang = -Math.PI / 2 + primoBonus * passo;
      const sep = document.createElementNS(NS, "line");
      sep.setAttribute("x1", String(cx + (r1 - 3) * Math.cos(ang))); sep.setAttribute("y1", String(cy + (r1 - 3) * Math.sin(ang)));
      sep.setAttribute("x2", String(cx + (r2 + 3) * Math.cos(ang))); sep.setAttribute("y2", String(cy + (r2 + 3) * Math.sin(ang)));
      sep.setAttribute("class", "separatore-approfondimenti");
      sep.setAttribute("pointer-events", "none");
      sep.setAttribute("aria-hidden", "true");
      gruppo.append(sep);
    }
    // numero dell'anello sul suo bordo superiore: lo stesso numero della legenda delle unita' accanto alla mappa
    const rm = (r1 + r2) / 2;
    const rNum = Math.min(11, (r2 - r1) / 2 - 1);
    const num = document.createElementNS(NS, "g");
    num.setAttribute("pointer-events", "none");
    num.innerHTML = `<circle cx="${cx}" cy="${cy - rm}" r="${rNum}" class="numero-anello-sfondo" style="stroke:${coloreAnello(i)}" stroke-width="2"/>
      <text x="${cx}" y="${cy - rm + rNum * 0.42}" text-anchor="middle" font-size="${(rNum * 1.15).toFixed(1)}" font-weight="800" class="mappa-testo">${a.numero}</text>`;
    svg.append(gruppo, num);
  });
  const centro = document.createElementNS(NS, "g");
  centro.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${rMin - 4}" fill="url(#g-centro)" class="mappa-centro"/>
    <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="12" font-weight="700" class="mappa-testo-tenue">${t("anello")}</text>
    <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="18" font-weight="800" class="mappa-testo">${S.percorso.anelli[0].numero} → ${S.percorso.anelli[n - 1].numero}</text>`;
  svg.append(centro);

  const st = S.stato;
  const lato = h("div", {},
    h("h1", {}, t("mappa_titolo")),
    h("p", {}, t("mappa_spiega")),
    riquadroConsigliata(cons),
    riquadroPuntiBonus(),
    // legenda delle unita': i nomi si leggono senza passare il mouse (regge 10 anelli e piu' unita' per anello)
    // nel livello 2 ogni voce porta anche la promessa dell'unita' e l'esercizio con il suo stato (cornice), e si apre al clic
    h("ol", { class: `legenda-anelli ${corniceVisibile() ? "con-cornice" : ""}`, "aria-label": t("unita_mappa") }, S.percorso.anelli.map((a, i) => vocelegendaAnello(a, i, cons))),
    h("div", { class: "legenda" },
      [...STATI_LEGENDA, "in_preparazione"].map((k) => h("div", {},
        h("i", { class: `campione-stato campione-${k}`, style: k === "in_preparazione"
          ? `background:repeating-linear-gradient(45deg,${prep.sfondo} 0 3px,${prep.tratto} 3px 6px)` : `background:${stati[k]}` }),
        iconaStato(k), t("stato_" + k))),
      h("div", {}, h("i", { class: "campione-interattiva", html: '<svg viewBox="-8 -8 16 16" width="14" height="14"><path d="M0,-7 L2,-2.2 7,-2 3.1,1.2 4.3,6.3 0,3.5 -4.3,6.3 -3.1,1.2 -7,-2 -2,-2.2Z"/></svg>' }), t("interattiva")),
      // voce della legenda degli approfondimenti: solo se nel percorso ce n'e' almeno uno
      S.percorso.anelli.some((a) => a.spicchi.some(eBonus))
        ? h("div", { id: "legenda-bonus" }, h("i", { class: "campione-stato campione-bonus" }), t("bonus_legenda")) : null),
    st.padronanza.length ? h("div", { class: "scheda" },
      h("h3", { style: "margin:0;font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:var(--tenue)" }, t("padronanza")),
      h("div", { class: "padronanza-lista" }, st.padronanza.map((p) => h("div", { class: "riga" },
        h("span", {}, p.nome), h("div", { class: "mini-barra", title: `${p.puliti}/${p.tentativi}` }, h("span", { style: `width:${Math.round((p.puliti / p.tentativi) * 100)}%` })))))) : null);

  const contenitore = h("div", {});
  if (st.debriefing.motivo === "ripasso" && !st.convalescenza) {
    contenitore.append(h("div", { class: "banner-ripasso entra" }, icona("cuore"),
      h("div", { style: "flex:1" }, h("b", {}, t("ripasso_titolo")), " — ", t("ripasso_pronto", { n: st.debriefing.scaduti }), h("div", { style: "font-size:.85rem;color:var(--tenue)" }, t("ripasso_spiega"))),
      h("button", { class: "btn btn-primario", onclick: () => { S.vista = "debriefing"; apriDebriefing(); } }, t("inizia_ripasso"))));
  }
  contenitore.append(h("div", { class: `mappa entra ${corniceVisibile() ? "con-cornice" : ""}` }, h("div", {}, svg), lato));
  // stato degli esercizi per i distintivi della legenda (livello 2): arriva dopo, i distintivi si aggiornano al suo arrivo
  if (corniceVisibile() && !S.eserciziStato) caricaStatoEsercizi().then((ok) => { if (ok && S.cornice && contenitore.isConnected) aggiornaDistintiviEsercizi(contenitore); });
  return contenitore;
}

/** Moduli (unita') di un anello in ordine, con id e titolo: nel livello 2 un anello = un'unita'. */
function moduliAnello(a) {
  const visti = new Map();
  for (const s of a.spicchi) if (!visti.has(s.modulo)) visti.set(s.modulo, s.titolo_modulo);
  return [...visti.entries()].map(([id, titolo]) => ({ id, titolo }));
}

function vocelegendaAnello(a, i, cons) {
  // il conteggio guarda il nucleo (e' quello che chiude l'unita'); gli approfondimenti hanno il loro conteggio
  const nucleo = a.spicchi.filter((x) => !eBonus(x));
  const bonus = a.spicchi.filter(eBonus);
  const superati = nucleo.filter((x) => x.stato === "superato").length;
  const numero = h("span", { class: "numero-anello", style: `border-color:${coloreAnello(i)}` }, String(a.numero));
  // prossima unita' consigliata: voce marcata e distintivo (una sola in tutta la legenda)
  const eConsigliata = Boolean(cons) && a.spicchi.some((x) => x.modulo === cons.modulo);
  const distintivo = eConsigliata ? h("span", { class: "distintivo distintivo-consigliata" }, t("consigliata_distintivo")) : null;
  const conteggio = h("small", {}, t("spicchi_superati", { n: superati, totale: nucleo.length }),
    bonus.length ? h("span", { class: "conteggio-bonus" }, " · ", t("bonus_conteggio", { n: bonus.filter((x) => x.stato === "superato").length, totale: bonus.length })) : null,
    distintivo);
  const unita = corniceVisibile() ? moduliAnello(a).map((m) => ({ m, u: unitaCornice(m.id) })).filter((x) => x.u) : [];
  if (!unita.length) return h("li", { class: `${a.sbloccato ? "" : "bloccato"} ${eConsigliata ? "consigliata" : ""}`, "data-consigliata": eConsigliata ? "si" : null }, numero, h("span", {}, unitaAnello(a).join(" · ")), conteggio);
  // livello 2: titolo, promessa (piccola) e distintivo dell'esercizio; il clic apre il riquadro dell'unita'.
  // Unita' chiusa (A.3.2): sotto la promessa (che dice che cosa si guadagnera') il lucchetto e «si apre dopo …»
  const chiuse = unita.map((x) => moduloSblocco(x.m.id)).filter((ms) => ms && !ms.sbloccato);
  return h("li", { class: `${chiuse.length === unita.length ? "bloccato" : ""} ${eConsigliata ? "consigliata" : ""}`, "data-chiusa": chiuse.length ? "si" : null, "data-consigliata": eConsigliata ? "si" : null },
    h("button", { class: "voce-cornice", type: "button", "data-unita": unita.map((x) => x.u.id).join(" "),
      "aria-label": t("cornice_apri_dettagli", { unita: unita.map((x) => x.m.titolo).join(" · ") }), onclick: () => riquadroUnita(unita[0].u) },
      numero,
      h("span", { class: "voce-cornice-testo" },
        h("span", { class: "voce-cornice-riga" },
          h("span", { class: "voce-cornice-titolo" }, unita.map((x) => x.m.titolo).join(" · ")),
          conteggio, unita.map((x) => distintivoEsercizio(x.u))),
        unita.map((x) => h("span", { class: "voce-cornice-promessa", title: x.u.promessa }, x.u.promessa)),
        chiuse.map((ms) => rigaChiusura(ms.si_apre_dopo, "voce-cornice-motivo")))));
}

/** Distintivo «Esercizio N» con lo stato (superato o no) dell'esercizio dell'unita'. */
function distintivoEsercizio(u) {
  if (u.esercizio === null) return null;  // unita' senza esercizio numerato (O0)
  const superato = S.eserciziStato ? S.eserciziStato[u.esercizio] : undefined;
  return h("span", { class: `distintivo-esercizio ${superato ? "fatto" : ""}`, "data-esercizio": String(u.esercizio),
    title: superato === undefined ? null : t(superato ? "esercizio_stato_superato" : "esercizio_stato_da_fare") },
    superato ? icona("spunta") : null, t("esercizio_n", { n: u.esercizio }));
}

function aggiornaDistintiviEsercizi(radiceVista) {
  for (const el of radiceVista.querySelectorAll(".distintivo-esercizio[data-esercizio]")) {
    const u = S.cornice.unita.find((x) => String(x.esercizio) === el.dataset.esercizio);
    if (u) el.replaceWith(distintivoEsercizio(u));
  }
}

/** Prima pillola di un'unita' nel percorso dello studente (l'ordine dentro l'anello e' personale). */
function primaPillolaUnita(idUnita) {
  for (const a of S.percorso.anelli) for (const s of a.spicchi) if (s.modulo === idUnita) return { pillola: s.pillola, apribile: s.apribile, sbloccato: s.sbloccato };
  return null;
}

/** Riquadro dell'unita' (clic sulla legenda): promessa, gancio, consegna, pezzo del progetto, esercizio. */
function riquadroUnita(u) {
  const prima = primaPillolaUnita(u.id);
  const ms = moduloSblocco(u.id);
  const m = modale(`${u.id} · ${u.titolo}`,
    h("div", { class: "cornice-riquadro" },
      h("p", { class: "cornice-promessa" }, u.promessa),
      ms && !ms.sbloccato ? h("p", { id: "riquadro-chiusa" }, rigaChiusura(ms.si_apre_dopo, "", true)) : null,
      h("dl", { class: "cornice-voci" },
        h("dt", {}, t("cornice_gancio")), h("dd", {}, u.gancio),
        u.consegna ? [h("dt", {}, t("cornice_consegna")), h("dd", {}, u.consegna)] : null,
        u.pezzo_progetto ? [h("dt", {}, u.tappa_progetto ? t("cornice_pezzo_tappa", { tappa: u.tappa_progetto }) : t("cornice_pezzo")), h("dd", {}, u.pezzo_progetto)] : null),
      h("div", { class: "azioni-quiz" },
        prima ? h("button", { class: "btn", id: "riquadro-apri-unita", disabled: !prima.apribile, onclick: () => { m.chiudi(); apriPillola(prima.pillola); } },
          icona("avanti"), t("cornice_apri_unita")) : null,
        (() => { const b = pulsantePonte(u, "riquadro-ponte"); if (b) b.addEventListener("click", () => m.chiudi()); return b; })())));
}

// ------------------------------------------------------------------ briefing d'ingresso dell'Officina (OFFICINA-V3)
// Alla prima entrata nel livello 2 (chiave presentazione.briefing_ingresso.chiave_memoria_locale assente nel browser) e se
// presentazione.briefing_ingresso.attivo: che cosa si costruisce, quanto dura, come si lavora, le unita', il progetto finale.

function chiaveBriefing() {
  const k = pres("briefing_ingresso.chiave_memoria_locale");
  return typeof k === "string" && k ? k : null;
}

function devoMostrareBriefing() {
  if (S.livello !== 2 || !S.cornice || !acceso("briefing_ingresso.attivo")) return false;
  const k = chiaveBriefing();
  if (!k) return false;
  try { return localStorage.getItem(k) === null; } catch (e) { return true; /* memoria del browser bloccata: il briefing si mostra a ogni entrata */ }
}

function segnaBriefingVisto() {
  const k = chiaveBriefing();
  if (!k) return;
  try { localStorage.setItem(k, new Date().toISOString()); } catch (e) { /* memoria del browser bloccata: il briefing tornera' alla prossima entrata */ }
}

function apriBriefing() {
  distruggiModulo();
  S.vista = "briefing";
  S.pid = null;
  disegnaTutto();
}

function chiudiBriefing(poi) {
  segnaBriefingVisto();
  if (poi) return poi();
  S.vista = "mappa";
  disegnaTutto();
}

function vistaBriefing() {
  const C = S.cornice;
  if (!C) return h("div", { class: "scheda", role: "alert" }, t("presentazione_mancante", { chiave: "cornice" }));
  const L = C.livello;
  const primo = S.percorso.anelli[0] && S.percorso.anelli[0].spicchi[0];
  const primaUnita = C.unita[0];
  const tappe = C.progetto_finale ? C.progetto_finale.tappe : [];
  const indice = new Map(S.percorso.anelli.flatMap((a, i) => moduliAnello(a).map((m) => [m.id, i])));
  const sigla = (id) => h("span", { class: "briefing-sigla", style: indice.has(id) && coloreAnello(indice.get(id)) ? `--colore-unita:${coloreAnello(indice.get(id))}` : null }, id);
  return h("div", { class: "briefing entra", id: "briefing" },
    h("header", { class: "briefing-testa" },
      h("div", { class: "briefing-testa-testo" },
        h("div", { class: "briefing-occhiello" }, t("briefing_titolo")),
        h("h1", { tabindex: "-1", id: "briefing-titolo" }, L.titolo),
        h("p", { class: "briefing-promessa" }, L.promessa),
        h("p", { class: "briefing-durata", id: "briefing-durata" }, icona("orologio"),
          t("briefing_durata", { minuti: L.durata_lezioni_min, unita: L.numero_unita, pillole: L.numero_pillole }))),
      h("div", { class: "briefing-azioni" },
        primo ? h("button", { class: "btn btn-primario", id: "briefing-inizia", onclick: () => chiudiBriefing(() => apriPillola(primo.pillola)) },
          t("briefing_inizia", { unita: primaUnita ? primaUnita.id : primo.modulo }), icona("avanti")) : null,
        h("button", { class: "btn", id: "briefing-mappa", onclick: () => chiudiBriefing() }, t("briefing_mappa")))),
    h("div", { class: "briefing-griglia" },
      h("div", { class: "briefing-colonna" },
        h("section", { class: "briefing-blocco" },
          h("h2", {}, t("briefing_come")),
          h("ol", { class: "briefing-come" }, L.come_si_lavora.map((v) => h("li", {}, v)))),
        tappe.length ? h("section", { class: "briefing-blocco briefing-progetto", id: "briefing-progetto" },
          h("h2", {}, t("briefing_progetto")),
          h("ol", { class: "briefing-tappe" }, tappe.map((tp) => h("li", { "data-tappa": String(tp.numero) },
            h("span", { class: "briefing-tappa-numero" }, String(tp.numero)),
            h("span", { class: "briefing-tappa-testo" }, h("b", {}, tp.titolo),
              h("span", { class: "briefing-fonti" }, t("briefing_fonti"), " ", tp.unita_fonte.map(sigla))))))) : null),
      h("section", { class: "briefing-blocco briefing-elenco" },
        h("h2", {}, t("briefing_unita", { n: C.unita.length })),
        h("ol", { class: "briefing-unita", id: "briefing-unita" }, C.unita.map((u) => h("li", { "data-unita": u.id },
          sigla(u.id),
          h("span", { class: "briefing-unita-testo" }, h("b", {}, u.titolo), h("span", {}, u.promessa),
            (() => { const ms = moduloSblocco(u.id); return ms && !ms.sbloccato ? rigaChiusura(ms.si_apre_dopo, "briefing-chiusa") : null; })()),
          u.esercizio === null ? null : h("span", { class: "briefing-unita-esercizio" }, t("esercizio_n", { n: u.esercizio }))))))),
    // in fondo, per chi ha letto tutto: di nuovo l'inizio (stessa azione del pulsante in testa)
    primo ? h("div", { class: "briefing-piede" },
      h("button", { class: "btn btn-primario", id: "briefing-inizia-fondo", onclick: () => chiudiBriefing(() => apriPillola(primo.pillola)) },
        t("briefing_inizia", { unita: primaUnita ? primaUnita.id : primo.modulo }), icona("avanti"))) : null);
}

// ------------------------------------------------------------------ pillola

function distruggiModulo() {
  if (S.segnaleLettura) S.segnaleLettura.distruggi();
  S.segnaleLettura = null;
  if (S.canone) S.canone.distruggi();
  S.canone = null;
  if (S.modulo && S.modulo.distruggi) S.modulo.distruggi();
  S.modulo = null;
}

async function apriPillola(pid, opzioni) {
  const op = opzioni || {};
  distruggiModulo();
  S.vista = "pillola";
  S.pid = pid;
  S.segmento = op.segmento || 0;
  S.scheda = op.scheda || "lezione";
  S.passoScaletta = typeof op.passo === "number" ? op.passo : null;
  S.linguaContenuto = op.linguaContenuto || S.lingua;
  disegnaTutto();
  const el = document.getElementById("principale");
  el.replaceChildren(h("div", { class: "caricamento" }, t("caricamento")));
  const r = await api("GET", `/api/pillole/${encodeURIComponent(pid)}?lingua=${S.linguaContenuto}`);
  if (!r.ok) {
    if (r.dati.errore === "traduzione_mancante") return disegnaTraduzioneMancante(el, pid);
    if (r.status === 429 && r.dati.errore === "quota_pillole") return disegnaQuotaPillole(el, r.dati);
    errore(r);
    return;
  }
  S.contenuto = r.dati;
  if (S.scheda === "laboratorio" && !r.dati.laboratorio) S.scheda = "lezione";
  const aperta = S.scheda === "laboratorio" ? r.dati.laboratorio : r.dati.lezione;
  if (typeof op.segmento === "string" && aperta) {
    const i = aperta.segmenti.findIndex((s) => s.id === op.segmento);
    S.segmento = i >= 0 ? i : 0;
  }
  if (!r.dati.lezione) S.scheda = "scaletta";
  disegnaPillola(el);
}

function disegnaTraduzioneMancante(el, pid) {
  const altra = S.lingue.find((l) => l !== S.lingua);
  el.replaceChildren(h("div", { class: "scheda entra" },
    h("p", {}, t("traduzione_mancante")),
    h("div", { style: "display:flex;gap:10px" },
      h("button", { class: "btn", onclick: () => { S.vista = "mappa"; S.pid = null; disegnaTutto(); } }, icona("indietro"), t("torna_mappa")),
      altra ? h("button", { class: "btn btn-primario", onclick: () => apriPillola(pid, { linguaContenuto: altra }) }, t("vedi_in_altra_lingua")) : null)));
}

// PROTEZIONI P2: quota delle pillole nuove raggiunta (429 quota_pillole). Non e' un guasto: si dice quante schede
// nuove sono ammesse, quando si apre la prossima (ora locale del browser) e si torna alla mappa.
function disegnaQuotaPillole(el, dati) {
  const quando = new Date(dati.libera_alle).toLocaleString(S.lingua, { dateStyle: "medium", timeStyle: "short" });
  el.replaceChildren(h("div", { class: "scheda entra", id: "quota-pillole", role: "status" },
    h("p", {}, t("quota_pillole", { massimo: dati.massimo, ore: dati.ore })),
    h("p", {}, t("quota_pillole_quando", { quando })),
    h("div", { style: "display:flex;gap:10px" },
      h("button", { class: "btn btn-primario", onclick: () => { S.vista = "mappa"; S.pid = null; disegnaTutto(); } }, icona("indietro"), t("torna_mappa")))));
}

function pulsanteVerifica(sp) {
  if (!sp || sp.stato === "in_preparazione") return null;
  const etichette = { da_iniziare: "vai_verifica", in_corso: "riprendi_verifica", non_superato: "ripeti_verifica", superato: "verifica_superata" };
  return h("button", { class: "btn btn-primario", disabled: sp.stato === "superato", onclick: () => avviaVerifica(sp.pillola) },
    sp.stato === "superato" ? icona("spunta") : icona("avanti"), t(etichette[sp.stato]));
}

// ------------------------------------------------------------------ riepilogo, riassunto e strumenti del collaudo alpha

function riepilogoDisponibile(sp) {
  if (!sp || sp.stato === "in_preparazione") return false;
  if (alpha()) return true;
  const regola = S.stato.alpha ? S.stato.alpha.riepilogo_in_beta : "mai";
  if (regola === "sempre") return sp.stato !== "da_iniziare";
  if (regola === "solo_superato") return sp.stato === "superato";
  return false;
}

/** Striscia ben marcata con gli acceleratori del collaudo: c'e' solo con alpha.modalita_alpha = true. */
function strumentiAlpha(pid, sp) {
  if (!alpha()) return null;
  const erogabile = sp && sp.stato !== "in_preparazione";
  return h("div", { class: "strumenti-alpha", role: "group", "aria-label": t("alpha_etichetta") },
    h("span", { class: "alpha-etichetta" }, t("alpha_etichetta")),
    // compatta (la riga delle schede ospita anche il ponte verso l'esercizio): il motivo e la deroga stanno nel title
    sp && !sp.sbloccato ? h("span", { class: "alpha-chiusa", id: "alpha-chiusa", title: `${t("aperta_collaudo")} — ${motivoChiusura(sp.si_apre_dopo, true)}` },
      icona("lucchetto"), t("pillola_chiusa")) : null,
    h("button", { class: "btn", id: "riassumi-spicchio", onclick: () => apriRiassunto(pid) }, icona("libro"), t("riassumi_spicchio")),
    h("button", { class: "btn btn-alpha", id: "assumi-superato", disabled: !erogabile || sp.stato === "superato",
      onclick: () => confermaAssumi(pid) }, icona("lampo"), t("assumi_superato")));
}

function modale(titolo, ...contenuto) {
  const chiudi = () => { sfondo.remove(); document.removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") chiudi(); };
  const sfondo = h("div", { class: "modale-sfondo", onclick: (e) => { if (e.target === sfondo) chiudi(); } },
    h("div", { class: "modale entra", role: "dialog", "aria-modal": "true", "aria-label": titolo },
      h("div", { class: "modale-testa" }, h("h2", {}, titolo),
        h("button", { class: "btn btn-fantasma", "aria-label": t("chiudi"), onclick: () => chiudi() }, icona("croce"))),
      h("div", { class: "modale-corpo" }, ...contenuto)));
  document.addEventListener("keydown", esc);
  document.body.append(sfondo);
  return { chiudi, nodo: sfondo };
}

/** Riassunto dello spicchio costruito dai dati gia' esistenti della pillola (riassunto della lezione, passi, scaletta). */
function costruisciRiassunto(c) {
  const lez = c.lezione;
  const riassunto = lez ? lez.segmenti.find((s) => s.id === "riassunto") : null;
  const punti = riassunto ? riassunto.narrazione.slice() : c.scaletta.slice();
  const passi = lez ? lez.segmenti.filter((s) => s.id !== "riassunto").map((s) => ({ titolo: s.titolo, prova: s.prova || (s.prova_tu ? [s.prova_tu.dove, ...s.prova_tu.fai].join(" ") : null) })) : [];
  return { titolo: lez ? lez.titolo : c.titolo, obiettivo: c.obiettivo, punti, passi, concetti: c.concetti.map((k) => k.nome) };
}

async function apriRiassunto(pid) {
  let c = S.contenuto && S.contenuto.id === pid ? S.contenuto : null;
  if (!c) {
    const r = await api("GET", conLingua(`/api/pillole/${encodeURIComponent(pid)}`));
    if (!r.ok) return errore(r);
    c = r.dati;
  }
  const R = costruisciRiassunto(c);
  modale(`${t("riassunto_titolo")} · ${codicePillola(pid)}`,
    h("p", { class: "alpha-etichetta" }, t("alpha_etichetta")),
    h("h3", {}, R.titolo), h("p", {}, R.obiettivo),
    h("div", { class: "concetti-pill" }, R.concetti.map((n) => h("span", {}, n))),
    h("h4", {}, t("riassunto_punti_chiave")), h("ul", { class: "riassunto-punti" }, R.punti.map((p) => h("li", {}, p))),
    R.passi.length ? h("h4", {}, t("riassunto_passi")) : null,
    R.passi.length ? h("ol", { class: "riassunto-passi" }, R.passi.map((p) => h("li", {}, h("b", {}, p.titolo), p.prova ? h("div", { class: "nota-passo" }, `${t("prova_tu")}: ${p.prova}`) : null))) : null);
}

function confermaAssumi(pid) {
  const m = modale(t("assumi_superato"),
    h("p", { class: "alpha-etichetta" }, t("alpha_etichetta")),
    h("p", {}, t("assumi_conferma")),
    h("div", { class: "azioni-quiz" },
      h("button", { class: "btn", onclick: () => m.chiudi() }, t("chiudi")),
      h("button", { class: "btn btn-alpha", id: "conferma-assumi", onclick: async () => { m.chiudi(); await assumiSuperato(pid); } }, icona("lampo"), t("assumi_superato"))));
}

async function assumiSuperato(pid) {
  // il modulo della lezione si chiude solo a esito positivo: su errore la lezione resta viva
  const r = await api("POST", `/api/spicchi/${encodeURIComponent(pid)}/assumi_superato`);
  if (!r.ok) return errore(r);
  distruggiModulo();
  avvisa(t("assunto_fatto", { pid }));
  const prima = chiusuraUnitaAccesa() ? unitaCompleta(pid) : null;
  await aggiornaDati();
  const dopo = prima ? unitaCompleta(pid) : null;
  if (prima && !prima.completa && dopo && dopo.completa) return disegnaChiusuraUnita(pid, null);
  const prossimo = r.dati.prossimo_spicchio;
  if (prossimo) return apriPillola(prossimo);
  avvisa(t("nessun_successivo"));
  S.vista = "mappa"; S.pid = null; disegnaTutto();
}

/** Riepilogo di fine spicchio: domanda, risposta data, risposta giusta, spiegazione (in beta secondo config). */
async function apriRiepilogo(pid) {
  const r = await api("GET", conLingua(`/api/spicchi/${encodeURIComponent(pid)}/riepilogo`));
  if (!r.ok) return errore(r);
  distruggiModulo();
  // aperto dal quiz (o rimasto aperto dopo un cambio di lingua): si offre il ritorno alla domanda in corso
  const dalQuiz = (S.vista === "quiz" || S.vista === "riepilogo") && S.quiz && S.quiz.contesto === "spicchio" && S.quiz.pid === pid && S.quiz.domanda
    && (S.vista === "quiz" || S.riepilogoDalQuiz);
  S.riepilogoDalQuiz = Boolean(dalQuiz);
  S.vista = "riepilogo";
  S.pid = pid;
  disegnaTutto();
  const R = r.dati;
  const el = document.getElementById("principale");
  const rigaLivello = (L) => {
    const data = L.risposta_data;
    const stato = data ? (L.corretta ? "ok" : "male") : "vuoto";
    return h("div", { class: `riepilogo-livello ${stato}` },
      h("div", { class: "riepilogo-domanda" }, h("span", { class: `livello-badge ${L.livello === 2 ? "l2" : ""}` }, L.livello === 1 ? t("livello1") : t("livello2")), h("b", {}, L.testo)),
      h("p", {}, h("span", { class: "etichetta" }, t("tua_risposta")),
        data ? h("span", { class: "risposta-data" }, L.corretta ? icona("spunta") : icona("croce"), " ", data.testo)
          : h("i", {}, L._l1Sbagliata ? t("non_posta") : t("non_risposta")),
        data && !L.corretta && data.spiegazione ? h("span", { class: "spiega-scelta" }, "→ ", data.spiegazione) : null),
      L.risposta_giusta !== undefined ? h("p", {}, h("span", { class: "etichetta" }, t("risposta_giusta")), h("b", {}, L.risposta_giusta)) : null,
      L.perche !== undefined ? h("p", {}, h("span", { class: "etichetta" }, t("perche")), L.perche) : null);
  };
  el.replaceChildren(h("div", { class: "riepilogo-spicchio entra" },
    h("div", { class: "pillola-testa" },
      h("div", {}, h("div", { class: "sopratitolo" }, pid), h("h1", {}, t("riepilogo_titolo")),
        h("p", { class: "sottotitolo", id: "riepilogo-spiega" }, R.riscontro_dopo_errore === "solo_perche" ? t("riepilogo_spiega_solo_perche") : t("riepilogo_spiega")),
        R.assunto ? h("p", { class: "alpha-etichetta" }, t("spicchio_assunto")) : null),
      h("div", { class: "azioni" },
        dalQuiz ? h("button", { class: "btn btn-primario", id: "riepilogo-torna-quiz", onclick: tornaAlQuiz }, icona("indietro"), t("riprendi_verifica")) : null,
        h("button", { class: "btn", onclick: () => apriPillola(pid) }, icona("indietro"), t("scheda_lezione")),
        h("button", { class: "btn", onclick: () => { S.vista = "mappa"; S.pid = null; disegnaTutto(); } }, t("torna_mappa")))),
    R.voci.map((v) => {
      const [l1, l2] = v.livelli;
      if (l1.risposta_data && !l1.corretta) l2._l1Sbagliata = true;
      return h("section", { class: "domanda-scheda riepilogo-voce" },
        h("div", { class: "passo-di" }, `${t("domanda")} ${v.numero} ${t("di")} ${R.voci.length}`),
        rigaLivello(l1), rigaLivello(l2), riquadroTermini(v.glossario));
    })));
}

/** Dal riepilogo aperto durante la verifica torna alla domanda in corso: col riscontro se era gia' risposta,
 *  altrimenti ricaricata dal server (sola lettura, nella lingua attuale). */
function tornaAlQuiz() {
  S.riepilogoDalQuiz = false;
  S.vista = "quiz";
  disegnaTutto();
  if (S.quiz.risposto && S.quiz.esito) return ripristinaDomanda();
  return caricaDomandaCorrente();
}

function riquadroTermini(voci) {
  if (!voci || !voci.length) return null;
  return h("aside", { class: "glossario", "aria-label": t("termini") },
    h("h4", {}, t("termini")),
    h("dl", {}, voci.flatMap((v) => [h("dt", {}, v.termine), h("dd", {}, v.definizione)])));
}

function disegnaPillola(el) {
  const c = S.contenuto;
  const info = spicchio(c.id);
  // il laboratorio (seconda lezione facoltativa della pillola) ha una scheda tutta sua
  const lab = c.laboratorio;
  const lez = S.scheda === "laboratorio" && lab ? lab : c.lezione;
  // livello 2 con la cornice: sopratitolo = scena (titolo della lezione), titolo = pillola, sotto il gancio della pillola
  // (stessa altezza della testata di prima: il gancio prende il posto del sottotitolo, che resta nel title del titolo)
  const cp = cornicePillola(c.id);
  const ct = cp && corniceVisibile() ? cp : null;  // testata con la cornice (gancio) solo se presentazione.cornice.attiva
  el.replaceChildren();
  el.append(h("div", { class: "pillola-testa entra" },
    h("div", {},
      ct && lez
        ? h("div", { class: "sopratitolo", "data-pillola": c.id }, `${codiceVoce(c)} · ${lez.titolo}`)
        : h("div", { class: "sopratitolo", "data-pillola": c.id }, `${codiceVoce(c)} · ${info ? info.spicchio.titolo_modulo : ""}`),
      ct && lez ? h("h1", { title: lez.sottotitolo }, c.titolo) : h("h1", {}, lez ? lez.titolo : c.titolo),
      ct ? h("p", { class: "sottotitolo gancio-pillola", id: "gancio-pillola" }, ct.pillola.gancio)
        : h("p", { class: "sottotitolo" }, lez ? lez.sottotitolo : c.obiettivo),
      h("div", { class: "concetti-pill" }, c.concetti.map((k) => h("span", { title: k.id }, k.nome))),
      eBonus(c) ? h("p", { class: "nota-bonus", id: "nota-bonus", role: "note" }, distintivoBonus(c), " ", t("bonus_spiega")) : null),
    h("div", { class: "azioni" },
      // «Missioni»: visibile (CSS) solo quando la lezione ha ritirato la barra laterale per dare spazio al banco
      h("button", { class: "btn btn-missioni", id: "apri-missioni", "aria-controls": "laterale",
        onclick: () => { const c2 = document.querySelector("#radice > .corpo"); if (c2) c2.classList.toggle("laterale-aperta"); } },
        icona("libro"), t("missioni")),
      h("button", { class: "btn", onclick: () => { S.vista = "mappa"; S.pid = null; disegnaTutto(); } }, icona("indietro"), t("torna_mappa")),
      riepilogoDisponibile(info && info.spicchio) ? h("button", { class: "btn", id: "apri-riepilogo", onclick: () => apriRiepilogo(c.id) }, icona("libro"), t("apri_riepilogo")) : null,
      info && info.spicchio.interrotto ? h("button", { class: "btn", id: "apri-interruzione", onclick: () => apriInterruzione(c.id) }, icona("libro"), t("interruzione_da_ripassare")) : null,
      pulsanteVerifica(info && info.spicchio))));
  const attrezzi = strumentiAlpha(c.id, info && info.spicchio);
  const schede = [
    c.lezione ? ["lezione", t("scheda_lezione")] : null,
    lab ? ["laboratorio", t("scheda_laboratorio")] : null,
    c.esercizio_guidato ? ["guidato", t("scheda_guidato")] : null,
    ["scaletta", t("scheda_scaletta")],
  ].filter(Boolean);
  // schede e strumenti del collaudo sulla stessa riga: l'altezza resta al banco della lezione
  el.append(h("div", { class: "riga-schede" },
    h("div", { class: "schede-tab", role: "tablist" }, schede.map(([k, etichetta]) => h("button", {
      role: "tab", "aria-selected": String(S.scheda === k), "data-scheda": k,
      onclick: () => { if (S.scheda !== k) S.segmento = 0; distruggiModulo(); S.scheda = k; disegnaPillola(el); },
    }, etichetta))),
    attrezzi,
    // ponte verso l'esercizio dell'unita' (livello 2): sulla riga delle schede, in fondo a destra, cosi' la testata non cresce
    // PILOTA-CHIUSURA: sulle schede di nucleo delle unita' riscritte il ponte lascia il posto al rimando all'esercizio guidato
    cp ? pontePillola(cp.unita, c, "ponte-pillola") : null,
    cp && S.scheda !== "guidato" ? rimandoGuidato(cp.unita, c, "rimando-guidato-pillola",
      () => { distruggiModulo(); S.segmento = 0; S.scheda = "guidato"; disegnaPillola(el); }) : null));
  if (cp && !S.eserciziStato && acceso("ponte_esercizio.attivo")) caricaStatoEsercizi().then((ok) => {
    const b = document.getElementById("ponte-pillola");
    if (ok && b && S.vista === "pillola" && S.pid === c.id) b.replaceWith(pulsantePonte(cp.unita, "ponte-pillola"));
  });
  const area = h("div", { id: "area-scheda" });
  el.append(area);
  segnaAula(false);  // la lezione, se c'e', la riaccende quando monta la sua aula
  if ((S.scheda === "lezione" || S.scheda === "laboratorio") && lez) montaLezione(area, lez);
  else if (S.scheda === "guidato" && c.esercizio_guidato) montaGuidato(area, c);
  else disegnaScaletta(area, c);
}

function disegnaScaletta(area, c) {
  area.append(h("div", { class: "testo-lungo entra" },
    !c.lezione ? h("div", { class: "prova-tu", style: "margin-bottom:16px" }, icona("libro"), h("span", {}, t("lezione_non_pronta"))) : null,
    h("h3", {}, t("obiettivo_pillola")), h("p", {}, c.obiettivo),
    h("h3", {}, t("scheda_scaletta")), h("ol", {}, c.scaletta.map((v, k) => h("li", k === S.passoScaletta ? { class: "passo-aiuto" } : {}, v))),
    h("h3", {}, `${t("scheda_animazione_prevista")}: «${c.animazione.titolo}»`),
    h("ul", {}, c.animazione.progetto.split("\n").map((v) => h("li", {}, v.replace(/^- /, ""))))));
}

async function montaLezione(area, lez) {
  const disp = disposizione();
  if (S.segnaleLettura) S.segnaleLettura.distruggi();
  S.segnaleLettura = null;
  const narr = h("section", { class: "narrazione finestra", "aria-live": "polite", "data-finestra": "1" });
  const messaggio = h("div", { class: "guida-messaggio", id: "guida-messaggio", "aria-live": "polite" });
  const avviso = h("div", { class: "avviso-lettura", id: "avviso-lettura" }, icona("libro"), h("span", {}, t("avviso_lettura")));
  const rivedi = h("button", { class: "btn", id: "rivedi-animazione", onclick: () => rivediAnimazione(lez) }, icona("orologio"), t("rivedi_animazione"));
  const banco = h("div", { id: "banco" });
  let aula = null;
  if (disp === "colonne") {
    // colonna ① a struttura fissa: avviso in alto, testo del passo che scorre, riga-guida + «Rivedi» + navigazione sempre in vista
    // la fascia «continua ↓» sta fra testo e piede, sovrapposta al fondo del testo (CSS): appare solo se sotto c'e' altro testo
    const corpo = h("div", { class: "narr-corpo" });
    const segnale = h("div", { class: "narr-segnale", "aria-hidden": "true" },
      h("button", { class: "narr-continua", type: "button", tabindex: "-1" }, t("continua_lettura")));
    narr.append(avviso, corpo, segnale, h("div", { class: "narr-piede" }, messaggio, rivedi), h("div", { class: "narr-nav" }));
    S.segnaleLettura = montaSegnaleLettura(corpo, segnale);
    aula = h("div", { class: "aula", id: "aula" }, narr, banco);
    area.append(aula);
    segnaAula(true);
  } else {
    area.append(narr, h("div", { class: "guida-lezione", id: "guida-lezione" }, avviso, messaggio, rivedi), banco);
  }
  try {
    // KIT-ANIMAZIONI inizio: il kit delle animazioni si carica una volta e passa alle lezioni in contesto.kit
    if (!S.kitAnimazioni) S.kitAnimazioni = await import("/protetto/kit/kit_animazioni.js");
    const mod = await import(`/protetto/animazioni/${lez.componente}.js`);
    S.modulo = mod.monta(banco, lez, { lingua: S.lingua, kit: S.kitAnimazioni });
    // KIT-ANIMAZIONI fine
  } catch (e) {
    banco.append(h("div", { class: "scheda" }, `${t("errore")}: ${e.message}`));
    console.error(e);
    return;
  }
  // prima il canone (numeri ed etichette delle finestre), poi il passo: la riga-guida del passo cita le finestre per numero
  S.canone = applicaCanone(narr, banco.querySelector(".banco"), messaggio, aula);
  disegnaSegmento(narr, lez);
}

// SEGNALE-LETTURA inizio
// Colonna ① a colonne: il testo del passo scorre dentro .narr-corpo. Se sotto c'e' altro testo (tipicamente il «Prova tu»)
// compare in fondo una sfumatura con «continua ↓» (testo da config/interfaccia.json); sparisce arrivati in fondo.
// Ricalcolo: al cambio passo (osserva), allo scorrimento, a ogni cambio di misura del testo o del riquadro (ridimensionamento
// della finestra, riga-guida che cambia altezza, avviso di lettura che sparisce). Il clic porta in vista il «Prova tu».
// Misure in app.css (:root): --lettura-soglia-fondo (testo ancora da scorrere sotto il quale il passo si considera letto fino in
// fondo) e --lettura-margine-prova (spazio lasciato attorno al «Prova tu» quando l'indicatore lo porta in vista).
const MEDIA_MENO_MOTO = "(prefers-reduced-motion: reduce)";

/** Misura in px da una custom property di :root (app.css); errore esplicito se manca o non e' in px. */
function misuraCssPx(nome) {
  const valore = window.getComputedStyle(window.document.documentElement).getPropertyValue(nome).trim();
  const px = parseFloat(valore);
  if (!/^-?[\d.]+px$/.test(valore) || !Number.isFinite(px)) throw new Error(`app.css: custom property ${nome} assente o non in px («${valore}»)`);
  return px;
}

function montaSegnaleLettura(corpo, segnale) {
  const SOGLIA_FONDO_PX = misuraCssPx("--lettura-soglia-fondo");
  const MARGINE_PROVA_PX = misuraCssPx("--lettura-margine-prova");
  const bottone = segnale.querySelector(".narr-continua");
  const aggiorna = () => {
    const resto = corpo.scrollHeight - corpo.clientHeight - corpo.scrollTop;
    const visibile = resto > SOGLIA_FONDO_PX;
    segnale.classList.toggle("visibile", visibile);
    segnale.setAttribute("aria-hidden", String(!visibile));
    bottone.tabIndex = visibile ? 0 : -1;
  };
  // il clic scorre SEMPRE verso il basso: alla cima del «Prova tu» se e' sotto la vista; se e' piu' alto del riquadro di
  // lettura e gia' scorso a meta' (cima sopra la vista), di una schermata; senza «Prova tu» (o gia' in vista) fino in fondo
  const vaiAvanti = () => {
    const c = corpo.getBoundingClientRect();
    const fondo = corpo.scrollHeight - corpo.clientHeight;
    let meta = fondo;
    const prova = corpo.querySelector(".prova-tu");
    if (prova) {
      const r = prova.getBoundingClientRect();
      const sotto = r.bottom - c.bottom + MARGINE_PROVA_PX;  // quanto manca per vederne il fondo
      const cima = r.top - c.top - MARGINE_PROVA_PX;         // quanto manca per portarne la cima in alto
      if (sotto > 0) meta = corpo.scrollTop + Math.min(sotto, cima > 0 ? cima : corpo.clientHeight);
    }
    meta = Math.min(meta, fondo);
    corpo.scrollTo({ top: meta, behavior: window.matchMedia(MEDIA_MENO_MOTO).matches ? "auto" : "smooth" });
  };
  bottone.addEventListener("click", vaiAvanti);
  corpo.addEventListener("scroll", aggiorna, { passive: true });
  const misure = new ResizeObserver(aggiorna);
  misure.observe(corpo);
  return {
    aggiorna,
    /** nuovo passo: osserva le misure del suo testo e adegua l'etichetta per i lettori di schermo */
    osserva(contenuto, conProva) {
      misure.disconnect();
      misure.observe(corpo);
      misure.observe(contenuto);
      bottone.setAttribute("aria-label", t(conProva ? "continua_lettura_prova" : "continua_lettura_fondo"));
      aggiorna();
    },
    distruggi() {
      misure.disconnect();
      corpo.removeEventListener("scroll", aggiorna);
      bottone.removeEventListener("click", vaiAvanti);
    },
  };
}
// SEGNALE-LETTURA fine

// SEGNALE-COMANDI inizio (cantiere V4, COMANDI-COPERTI)
// Finestra ③ Prova nella disposizione a colonne: scorre quando i comandi del passo non ci stanno. Due aiuti comuni a
// tutte le lezioni, senza toccarle una per una:
//  - la linguetta «continua ↓» (testo continua_lettura di config/interfaccia.json) appesa sotto il bordo inferiore della
//    finestra, fuori dall'area che scorre (non copre nessun comando): visibile solo se sotto c'e' altro; il clic scorre di
//    una schermata utile (altezza visibile meno gli spazi riservati dallo scroll-padding);
//  - --comandi-incollato-alto = altezza misurata del gruppo incollato in basso dei componenti (position: sticky con bottom,
//    es. «Esegui il compito»): app.css la usa nello scroll-padding, cosi' Tab, scrollIntoView e la linguetta portano un
//    comando SOPRA il gruppo incollato, mai sotto.
// Ricalcolo: allo scorrimento, a ogni cambio di misura della finestra, a ogni cambio del suo contenuto (passo nuovo, gruppo
// «Altri comandi» aperto). Misure in app.css (:root): --comandi-soglia-fondo, --comandi-margine-scorri.
function montaSegnaleComandi(finestra, linguetta) {
  const SOGLIA_FONDO_PX = misuraCssPx("--comandi-soglia-fondo");
  misuraCssPx("--comandi-margine-scorri"); // letta da app.css nello scroll-padding: deve esistere
  let attesa = 0;
  // il gruppo incollato si posa a «bottom» dal bordo interno della finestra, cioe' sopra il suo padding inferiore:
  // la fascia riservata e' altezza del gruppo + bottom + padding inferiore della finestra
  const altoIncollati = () => {
    let alto = 0;
    for (const el of finestra.querySelectorAll("*")) {
      const cs = window.getComputedStyle(el);
      if (cs.position !== "sticky" || cs.bottom === "auto" || cs.display === "none") continue;
      alto = Math.max(alto, el.getBoundingClientRect().height + parseFloat(cs.bottom));
    }
    return alto ? Math.ceil(alto + parseFloat(window.getComputedStyle(finestra).paddingBottom)) : 0;
  };
  const aggiorna = () => {
    attesa = 0;
    finestra.style.setProperty("--comandi-incollato-alto", `${altoIncollati()}px`);
    const resto = finestra.scrollHeight - finestra.clientHeight - finestra.scrollTop;
    const visibile = resto > SOGLIA_FONDO_PX;
    linguetta.classList.toggle("visibile", visibile);
    linguetta.setAttribute("aria-hidden", String(!visibile));
    linguetta.tabIndex = visibile ? 0 : -1;
  };
  const piuTardi = () => { if (!attesa) attesa = window.requestAnimationFrame(aggiorna); };
  const vaiGiu = () => {
    const cs = window.getComputedStyle(finestra);
    const passo = finestra.clientHeight - parseFloat(cs.scrollPaddingTop) - parseFloat(cs.scrollPaddingBottom);
    finestra.scrollBy({ top: Math.max(passo, SOGLIA_FONDO_PX), behavior: window.matchMedia(MEDIA_MENO_MOTO).matches ? "auto" : "smooth" });
  };
  linguetta.addEventListener("click", vaiGiu);
  finestra.addEventListener("scroll", piuTardi, { passive: true });
  const misure = new ResizeObserver(piuTardi);
  misure.observe(finestra);
  const cambi = new MutationObserver(piuTardi);
  cambi.observe(finestra, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "style", "open", "hidden"] });
  aggiorna();
  return {
    distruggi() {
      if (attesa) window.cancelAnimationFrame(attesa);
      misure.disconnect();
      cambi.disconnect();
      finestra.removeEventListener("scroll", piuTardi);
      linguetta.removeEventListener("click", vaiGiu);
      linguetta.remove();
    },
  };
}
// SEGNALE-COMANDI fine

/** "Rivedi l'animazione": rilancia la sequenza del passo corrente dal suo stato di partenza. */
function rivediAnimazione(lez) {
  const seg = lez.segmenti[S.segmento];
  if (!S.modulo || !S.modulo.applica || !seg) return;
  try { S.modulo.applica(seg.stato_animazione); } catch (e) { console.error(e); avvisa(`${t("errore")}: ${e.message}`, "male"); }
}

// ------------------------------------------------------------------ canone di lettura delle lezioni (componente condiviso)
// Vale per TUTTE le lezioni (livello 1 e Officina) senza toccarle una per una: ogni componente costruisce il suo banco
// come [comandi, scena, pannello destro]; la shell assegna a ogni finestra il suo ruolo, il numero e l'etichetta
// secondo la disposizione scelta in index.html e, quando una manipolazione aggiorna una finestra, ne illumina il
// bordo e scrive il messaggio-guida nella colonna ①.
// Disposizione «colonne» (OFFICINA-V2): ordine di lettura = ordine spaziale = numerazione,
//   ① Leggi (sinistra) → ② Guarda (centro, l'animazione) → ③ Prova (destra, i comandi) → ④ Risultati (sotto ②).
// Disposizione «classica»: quella precedente (① sopra a tutta larghezza, poi ② spiegazioni, ③ animazione, ④ comandi).

const DISPOSIZIONI = {
  colonne: { concetto: [1, "finestra_leggi"], scena: [2, "finestra_guarda"], comandi: [3, "finestra_prova"], spiegazioni: [4, "finestra_risultati"] },
  classica: { concetto: [1, "finestra_leggi"], spiegazioni: [2, "finestra_risultati"], scena: [3, "finestra_guarda"], comandi: [4, "finestra_prova"] },
};

/** Disposizione delle lezioni: unico punto di scelta e' l'attributo data-disposizione-lezione di <html> in index.html. */
function disposizione() {
  const nome = document.documentElement.dataset.disposizioneLezione;
  if (!DISPOSIZIONI[nome]) throw new Error(`index.html: data-disposizione-lezione «${nome}» sconosciuta (ammesse: ${Object.keys(DISPOSIZIONI).join(", ")})`);
  return nome;
}

/** Segna corpo e area principale quando una lezione occupa lo schermo (la barra laterale si ritira sotto la soglia del CSS). */
function segnaAula(attiva) {
  const corpo = document.querySelector("#radice > .corpo");
  const principale = document.getElementById("principale");
  if (corpo) { corpo.classList.toggle("aula-aperta", attiva); corpo.classList.remove("laterale-aperta"); }
  if (principale) principale.classList.toggle("con-aula", attiva);
}

/** Riferimento a una finestra nei testi della guida: numero ed etichetta («2 (Guarda)»). */
function rifFinestra(ruolo) {
  const [numero, chiave] = DISPOSIZIONI[disposizione()][ruolo];
  return t("finestra_rif", { n: numero, nome: t(chiave) });
}

const DURATA_ILLUMINA_MS = 1400;
const ATTESA_GUIDA_MS = 380;
const MAX_BLOCCHI_ESITO = 2;  // blocchi aggiunti insieme oltre i quali e' un ridisegno del pannello, non una voce nuova

/** Ruolo di ciascun figlio del banco: "scena", "spiegazioni" (pannello destro/diario) o "comandi". */
function ruoliBanco(banco) {
  const figli = [...banco.children];
  return figli.map((f) => (f.classList.contains("scena") ? "scena" : f.classList.contains("destra") ? "spiegazioni" : "comandi"));
}

/** Etichetta succinta del comando toccato (testo del bottone, etichetta del cursore o dell'interruttore). */
function etichettaComando(bersaglio) {
  const el = bersaglio.closest("button, label, select, input, [role=button], [aria-label]") || bersaglio;
  let testo = "";
  if (el.matches("input[type=range]")) {
    const riga = el.closest(".cursore");
    testo = el.getAttribute("aria-label") || (riga && riga.querySelector(".riga span") ? riga.querySelector(".riga span").textContent : "");
  } else if (el.matches("input[type=checkbox], input[type=radio]")) {
    const lab = el.closest("label");
    testo = lab ? lab.textContent : el.getAttribute("aria-label") || "";
  } else if (el.matches("select")) {
    testo = el.getAttribute("aria-label") || (el.selectedOptions && el.selectedOptions[0] ? el.selectedOptions[0].textContent : "");
  } else {
    testo = el.getAttribute("aria-label") || el.textContent || "";
  }
  testo = testo.replace(/\s+/g, " ").trim();
  return testo.length > 48 ? `${testo.slice(0, 47).trimEnd()}…` : testo;
}

// comandi che cambiano uno stato (interruttori, cursori, selettori, caselle): la guida dice «Hai cambiato…»;
// ogni altro bottone e' un'azione e la guida dice «Hai premuto…»
const SELETTORE_COMANDO_DI_STATO = "input[type=range], input[type=checkbox], input[type=radio], select, [aria-pressed], [aria-checked], [aria-selected], [role=switch], [role=radio], [role=tab], [role=option]";

/** Tipo di comando per la riga-guida: "cambiato" (stato) oppure "premuto" (azione). */
function tipoComando(bersaglio) {
  const el = bersaglio.closest("button, label, select, input, [role=button], [role=switch], [role=radio], [role=tab], [role=option], [aria-label]") || bersaglio;
  if (el.matches(SELETTORE_COMANDO_DI_STATO)) return "cambiato";
  const dentro = el.matches("label") ? el.querySelector(SELETTORE_COMANDO_DI_STATO) : null;
  return dentro ? "cambiato" : "premuto";
}

/** Elenco delle finestre toccate per la guida: «2 (Guarda)», «2 (Guarda) e 4 (Risultati)». */
function elencoFinestre(finestre) {
  const segni = finestre.map((w) => t("finestra_rif", { n: w.numero, nome: w.etichetta }));
  if (segni.length <= 1) return segni.join("");
  return `${segni.slice(0, -1).join(", ")}${t("congiunzione_e")}${segni[segni.length - 1]}`;
}

function applicaCanone(narr, banco, messaggio, aula) {
  if (!banco) return { distruggi() {} };
  const D = DISPOSIZIONI[disposizione()];
  banco.classList.add("canone");
  const ruoli = ruoliBanco(banco);
  const finestre = [{ nodo: narr, ruolo: "concetto" }, ...[...banco.children].map((f, i) => ({ nodo: f, ruolo: ruoli[i] }))];
  const visti = new Set();
  for (const w of finestre) {
    // due finestre con lo stesso ruolo finirebbero una sopra l'altra: errore esplicito, mai una disposizione indovinata
    if (visti.has(w.ruolo)) throw new Error(`banco della lezione: due finestre con il ruolo «${w.ruolo}»`);
    visti.add(w.ruolo);
    [w.numero, w.chiave] = D[w.ruolo];
    w.etichetta = t(w.chiave);
    w.nodo.classList.add("finestra", `finestra-${w.ruolo}`);
    w.nodo.dataset.finestra = String(w.numero);
    w.nodo.dataset.etichetta = w.etichetta;
    w.nodo.setAttribute("aria-roledescription", t("finestra_n", { n: w.numero, nome: w.etichetta }));
    if (aula) {
      // targa ① Leggi / ② Guarda / ③ Prova / ④ Risultati: elemento della shell nella stessa cella della finestra
      // (non dentro la finestra: i componenti svuotano e ridisegnano i loro pannelli, e le finestre scorrono)
      w.targa = h("div", { class: "targa", "data-per": w.ruolo, "data-numero-finestra": String(w.numero), "aria-hidden": "true" },
        h("span", { class: "targa-numero" }, String(w.numero)), h("span", { class: "targa-nome" }, w.etichetta));
      aula.append(w.targa);
    } else {
      // disposizione classica: numero disegnato da CSS (::before su data-numero), resiste ai ridisegni dei componenti
      w.nodo.dataset.numero = NUMERI_FINESTRA[w.numero - 1];
    }
  }
  // linguetta «continua ↓» della finestra ③ (solo a colonne: nella classica le finestre non scorrono da sole)
  const comandiW = aula ? finestre.find((w) => w.ruolo === "comandi") : null;
  const segnaleComandi = comandiW ? montaSegnaleComandi(comandiW.nodo, (() => {
    const b = h("button", { class: "comandi-segnale", type: "button", tabindex: "-1", "aria-hidden": "true",
      "aria-label": t("continua_comandi", { finestra: t("finestra_rif", { n: comandiW.numero, nome: comandiW.etichetta }) }) }, t("continua_lettura"));
    aula.append(b);
    return b;
  })()) : null;
  let toccate = new Set();
  let origine = null;
  let cosa = "";
  let tipo = "";
  let timer = null;
  const timerLuce = new Map();
  const osservatori = finestre.filter((w) => w.ruolo !== "concetto").map((w) => {
    const o = new MutationObserver(() => { if (origine) toccate.add(w.numero); });
    o.observe(w.nodo, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "style", "transform", "fill", "stroke", "opacity", "d", "aria-pressed", "width", "height", "x", "y"] });
    return o;
  });
  const illumina = (w) => {
    const nodi = [w.nodo, w.targa].filter(Boolean);
    for (const n of nodi) { n.classList.remove("illumina"); void n.offsetWidth; n.classList.add("illumina"); }
    clearTimeout(timerLuce.get(w.numero));
    timerLuce.set(w.numero, setTimeout(() => nodi.forEach((n) => n.classList.remove("illumina")), DURATA_ILLUMINA_MS));
  };
  const concludi = () => {
    timer = null;
    // dove guardare dopo un comando: la scena se si e' mossa (anche quando il comando sta nella scena, es. «Avvia» nella
    // barra di riproduzione) e i risultati; mai la finestra dei comandi (pulsanti che si abilitano non sono un esito)
    // ne' quella da cui e' partito il comando, se non e' la scena
    const ruoloDi = (n) => finestre.find((w) => w.numero === n).ruolo;
    const numeri = [...toccate].filter((n) => ruoloDi(n) !== "comandi" && (n !== origine || ruoloDi(n) === "scena")).sort((a, b) => a - b);
    origine = null;
    if (!numeri.length || !cosa) return;
    const cambiate = finestre.filter((w) => numeri.includes(w.numero)).sort((a, b) => a.numero - b.numero);
    cambiate.forEach(illumina);
    const chiave = `${numeri.length === 1 ? "guida_una" : "guida_piu"}${tipo === "premuto" ? "_premuto" : ""}`;
    messaggio.textContent = t(chiave, { cosa, n: elencoFinestre(cambiate) });
    messaggio.classList.remove("anticipa", "nuovo"); void messaggio.offsetWidth; messaggio.classList.add("nuovo");
  };
  const suInterazione = (ev) => {
    const w = finestre.find((x) => x.ruolo !== "concetto" && x.nodo.contains(ev.target));
    if (!w) return;
    if (ev.type === "input" && !ev.target.matches("input[type=range]")) return;
    origine = w.numero;
    cosa = etichettaComando(ev.target);
    tipo = tipoComando(ev.target);
    toccate = new Set();
    clearTimeout(timer);
    timer = setTimeout(concludi, ATTESA_GUIDA_MS);
  };
  for (const tipo of ["click", "change", "input"]) banco.addEventListener(tipo, suInterazione, true);
  // ultimo esito in vista: quando nella finestra dei risultati compare una voce nuova (diario, esito di una verifica)
  // la finestra scorre fino a lei e la segna per un attimo. Un ridisegno completo del pannello (cambio di passo) non
  // conta come «voce nuova»: si riconosce dal numero di blocchi aggiunti insieme.
  const ris = finestre.find((w) => w.ruolo === "spiegazioni");
  let aggiunti = [];
  let timerEsito = null;
  const mostraUltimoEsito = () => {
    timerEsito = null;
    const vivi = aggiunti.filter((n) => n.isConnected && ris.nodo.contains(n));
    aggiunti = [];
    const esterni = vivi.filter((n) => !vivi.some((m) => m !== n && m.contains(n)));
    if (!esterni.length || esterni.length > MAX_BLOCCHI_ESITO) return;
    const ultimo = esterni.reduce((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? b : a));
    const r = ultimo.getBoundingClientRect();
    if (!r.height) return;
    const c = ris.nodo.getBoundingClientRect();
    if (r.bottom > c.bottom) ris.nodo.scrollTop += Math.min(r.bottom - c.bottom + 8, r.top - c.top - 8);
    else if (r.top < c.top) ris.nodo.scrollTop -= c.top - r.top + 8;
    ultimo.classList.remove("esito-nuovo"); void ultimo.offsetWidth; ultimo.classList.add("esito-nuovo");
    setTimeout(() => ultimo.classList.remove("esito-nuovo"), DURATA_ILLUMINA_MS);
  };
  const osservaEsiti = ris && aula ? new MutationObserver((lista) => {
    for (const m of lista) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.classList.contains("esito-nuovo")) aggiunti.push(n);
    clearTimeout(timerEsito);
    timerEsito = setTimeout(mostraUltimoEsito, ATTESA_GUIDA_MS);
  }) : null;
  if (osservaEsiti) osservaEsiti.observe(ris.nodo, { childList: true, subtree: true });
  // l'unico testo che non puo' andare a capo e' la voce scelta di un menu a tendina: ellissi (CSS) + title col testo intero
  const titoloMenu = (s) => { if (s.selectedOptions && s.selectedOptions[0]) s.title = s.selectedOptions[0].textContent; };
  banco.querySelectorAll("select").forEach(titoloMenu);
  banco.addEventListener("change", (ev) => { if (ev.target.matches && ev.target.matches("select")) titoloMenu(ev.target); });
  return {
    finestre: () => finestre.map((w) => ({ numero: w.numero, ruolo: w.ruolo })),
    distruggi() {
      finestre.forEach((w) => { if (w.targa) w.targa.remove(); });
      if (segnaleComandi) segnaleComandi.distruggi();
      if (osservaEsiti) osservaEsiti.disconnect();
      clearTimeout(timerEsito);
      osservatori.forEach((o) => o.disconnect());
      clearTimeout(timer);
      timerLuce.forEach((x) => clearTimeout(x));
      for (const tipo of ["click", "change", "input"]) banco.removeEventListener(tipo, suInterazione, true);
    },
  };
}

/** «Prova tu» in tre parti (PILOTA, regola di France 3): Dove, Fai (passi numerati), Guarda. Resta un .prova-tu
 *  (l'indicatore di lettura lo porta in vista come la forma di prima). */
function provaTuInTreParti(pt) {
  return h("div", { class: "prova-tu prova-tu-tre", role: "group", "aria-label": t("prova_tu") },
    h("b", { class: "prova-tu-titolo" }, t("prova_tu")),
    h("div", { class: "prova-tu-parte" }, h("span", { class: "prova-tu-etichetta" }, t("prova_tu_dove")), h("span", {}, pt.dove)),
    h("div", { class: "prova-tu-parte" }, h("span", { class: "prova-tu-etichetta" }, t("prova_tu_fai")),
      h("ol", { class: "prova-tu-passi" }, pt.fai.map((x) => h("li", {}, x)))),
    h("div", { class: "prova-tu-parte" }, h("span", { class: "prova-tu-etichetta" }, t("prova_tu_guarda")), h("span", {}, pt.guarda)));
}

/** Espressioni del glossario della pillola (termini gia' introdotti, dal vocabolario), compilate una volta per pillola.
 *  Le forme sono quelle del vocabolario (sintassi comune a Python e JavaScript); una forma che il browser non sa
 *  compilare e' saltata con un avviso in console (il termine resta senza sottolineatura, il testo resta intero). */
function regoleGlossario() {
  const c = S.contenuto;
  if (!c || !Array.isArray(c.glossario)) return [];
  if (S.glossarioDi === c) return S.glossarioRegole;
  const regole = [];
  for (const v of c.glossario) for (const f of v.forme) {
    try { regole.push({ voce: v, rx: new RegExp(f, "iu") }); } catch (e) { console.error("glossario: forma non valida", v.id, f, e); }
  }
  S.glossarioDi = c;
  S.glossarioRegole = regole;
  return regole;
}

/** Paragrafi della narrazione con i termini del glossario sottolineati (la prima volta per termine nel passo):
 *  bottone accessibile da tastiera che apre la definizione sotto il paragrafo (Esc o un secondo clic la chiude). */
function paragrafiConGlossario(paragrafi) {
  const regole = regoleGlossario();
  const visti = new Set();
  return paragrafi.map((testo, k) => {
    const p = h("p", {});
    const definizione = h("div", { class: "glossario-definizione nascosto", id: `glossario-def-${S.segmento}-${k}`, role: "note" });
    let resto = testo;
    while (resto) {
      let migliore = null;
      for (const r of regole) {
        if (visti.has(r.voce.id)) continue;
        const m = r.rx.exec(resto);
        if (m && m[0] && (!migliore || m.index < migliore.m.index)) migliore = { m, voce: r.voce };
      }
      if (!migliore) { p.append(resto); break; }
      const { m, voce } = migliore;
      visti.add(voce.id);
      p.append(resto.slice(0, m.index));
      const b = h("button", { class: "termine-glossario", type: "button", "data-termine": voce.id, "aria-expanded": "false",
        "aria-controls": definizione.id, title: t("glossario_ripassa") }, m[0]);
      b.addEventListener("click", () => mostraDefinizione(b, definizione, voce));
      b.addEventListener("keydown", (e) => { if (e.key === "Escape") chiudiDefinizione(b, definizione); });
      p.append(b);
      resto = resto.slice(m.index + m[0].length);
    }
    return [p, definizione];
  }).flat();
}

function mostraDefinizione(b, box, voce) {
  if (b.getAttribute("aria-expanded") === "true") return chiudiDefinizione(b, box);
  for (const altro of box.parentNode ? box.parentNode.querySelectorAll(".termine-glossario[aria-expanded='true']") : []) altro.setAttribute("aria-expanded", "false");
  box.replaceChildren(h("b", {}, voce.termine), " — ", voce.definizione);
  box.dataset.termine = voce.id;
  box.classList.remove("nascosto");
  b.setAttribute("aria-expanded", "true");
}

function chiudiDefinizione(b, box) {
  box.classList.add("nascosto");
  b.setAttribute("aria-expanded", "false");
}

// ------------------------------------------------------------------ esercizio guidato a passi (PILOTA, CONTRATTO §5)
// La pillola che ha esercizio_guidato mostra la scheda «Esercizio guidato»: passi numerati (dove, fai, comando, guarda);
// per i passi con consegna un riquadro dove incollare la risposta e «Verifica»; il server controlla un passo alla volta e
// risponde con il messaggio o con «se compare questo errore fai così». I controlli restano sul server.

async function montaGuidato(area, c) {
  const pid = c.id;
  area.replaceChildren(h("div", { class: "caricamento" }, t("caricamento")));
  const r = await api("GET", conLingua(`/api/officina/guidati/${encodeURIComponent(c.esercizio_guidato)}`));
  if (S.vista !== "pillola" || S.pid !== pid || S.scheda !== "guidato") return;  // la corsa non e' piu' quella corrente
  if (!r.ok) return errore(r);
  disegnaGuidato(area, c, r.dati);
}

function disegnaGuidato(area, c, g) {
  const passi = g.passi.map((p) => {
    const esito = h("div", { class: "guidato-esito", role: "status", "aria-live": "polite" });
    const aperto = p.superato || p.id === g.prossimo_passo;
    const campo = p.consegna ? h("textarea", { class: "guidato-testo", rows: "4", "aria-label": p.consegna.etichetta, disabled: !aperto }) : null;
    const bottone = h("button", { class: "btn btn-primario", type: "button", disabled: !aperto,
      onclick: () => verificaPassoGuidato(area, c, g, p, campo, esito) },
      p.consegna ? t("guidato_verifica") : t("guidato_fatto"));
    return h("li", { class: `guidato-passo ${p.superato ? "superato" : ""} ${aperto ? "" : "chiuso"}`, "data-passo": p.id },
      rimandoScheda(p.scheda),
      h("div", { class: "guidato-riga" }, h("b", {}, t("prova_tu_dove")), " ", p.dove),
      riquadroGuidato(p.riquadro),
      h("div", { class: "guidato-riga" }, h("b", {}, t("prova_tu_fai")), h("ol", {}, p.fai.map((x) => h("li", {}, x)))),
      p.comando ? h("pre", { class: "guidato-comando" }, h("code", {}, p.comando)) : null,
      h("div", { class: "guidato-riga" }, h("b", {}, t("prova_tu_guarda")), " ", p.guarda),
      p.consegna ? h("label", { class: "guidato-etichetta" }, p.consegna.etichetta, campo) : null,
      h("div", { class: "guidato-azioni" }, bottone, p.superato ? h("span", { class: "guidato-fatto" }, icona("spunta"), t("guidato_passo_superato")) : null),
      esito);
  });
  area.replaceChildren(h("div", { class: "guidato testo-lungo entra", id: "esercizio-guidato" },
    h("h2", {}, g.titolo), h("p", {}, g.introduzione),
    h("ol", { class: "guidato-passi" }, passi),
    g.completato ? h("div", { class: "guidato-conclusione", role: "status" }, icona("spunta"), g.conclusione) : null));
}

/** GIRO 2 O8: il materiale da leggere di un passo (una traccia, la scheda di un allarme) in un riquadro a parte, una riga
 *  sotto l'altra, prima del «Fai»: le sue righe non si confondono con le istruzioni numerate. */
function riquadroGuidato(r) {
  if (!r) return null;
  return h("div", { class: "guidato-riquadro" }, h("b", {}, r.titolo), ...r.righe.map((x) => h("div", { class: "guidato-riquadro-riga" }, x)));
}

/** Il rimando alla scheda da riaprire (CORREZIONI-STUDENTE): codice visibile, titolo e, se c'e', il passo della scheda. */
function rimandoScheda(r) {
  if (!r) return null;
  const testo = r.passo ? t("guidato_scheda_passo", r) : t("guidato_scheda_sola", r);
  return h("div", { class: "guidato-riga guidato-scheda" }, h("b", {}, t("guidato_scheda")), " ", testo);
}

async function verificaPassoGuidato(area, c, g, p, campo, esito) {
  const pid = c.id;
  const r = await api("POST", conLingua(`/api/officina/guidati/${encodeURIComponent(g.id)}/passi/${encodeURIComponent(p.id)}`),
    { testo: campo ? campo.value : null });
  if (S.vista !== "pillola" || S.pid !== pid || S.scheda !== "guidato") return;  // corsa superata
  if (!r.ok) { esito.replaceChildren(r.dati && r.dati.messaggio ? r.dati.messaggio : t("errore")); return; }
  const e = r.dati;
  if (!e.superato) {
    esito.className = "guidato-esito male";
    esito.replaceChildren(e.errore_noto
      ? h("span", {}, h("b", {}, t("guidato_errore_noto")), " ", e.errore_noto.spiega, " ", h("b", {}, t("guidato_cosa_fare")), " ", e.errore_noto.fai)
      : e.messaggio);
    return;
  }
  return montaGuidato(area, c);  // ridisegna con i passi aggiornati dal server
}

function disegnaSegmento(narr, lez) {
  const i = S.segmento;
  const seg = lez.segmenti[i];
  const corpo = narr.querySelector(":scope > .narr-corpo");
  // «Completa prima la lettura dei passi»: resta finche' lo studente non ha raggiunto l'ultimo passo di questa lezione
  // (memoria della sessione nel browser: riaprendo la lezione dopo averla letta tutta l'avviso non torna)
  const chiaveLettura = `${S.livello}:${S.pid}:${S.scheda}`;
  if (i === lez.segmenti.length - 1) S.lettureComplete.add(chiaveLettura);
  const avvisoLettura = document.getElementById("avviso-lettura");
  if (avvisoLettura) avvisoLettura.classList.toggle("nascosto", S.lettureComplete.has(chiaveLettura));
  const passoDi = h("div", { class: "passo-di" }, `${t("segmento")} ${i + 1} ${t("di")} ${lez.segmenti.length}`);
  const puntini = h("div", { class: "puntini" }, lez.segmenti.map((s, k) => h("button", {
    "aria-label": `${t("segmento")} ${k + 1}: ${s.titolo}`, "aria-current": String(k === i), title: s.titolo,
    onclick: () => { S.segmento = k; disegnaSegmento(narr, lez); },
  })));
  // a colonne i puntini dei passi stanno accanto a «Passo i di n»; nella classica restano sopra i bottoni
  const contenuto = h("div", { class: "entra" },
    corpo ? h("div", { class: "testa-passo" }, passoDi, puntini) : passoDi,
    h("h2", {}, seg.titolo),
    paragrafiConGlossario(seg.narrazione),
    seg.prova ? h("div", { class: "prova-tu" }, h("b", {}, `${t("prova_tu")}:`), h("span", {}, seg.prova)) : null,
    seg.prova_tu ? provaTuInTreParti(seg.prova_tu) : null);
  const navigazione = h("div", {},
    corpo ? null : puntini,
    h("div", { class: "nav-segmenti" },
      h("button", { class: "btn", disabled: i === 0, onclick: () => { S.segmento--; disegnaSegmento(narr, lez); } }, icona("indietro"), t("precedente")),
      i < lez.segmenti.length - 1
        ? h("button", { class: "btn btn-primario", onclick: () => { S.segmento++; disegnaSegmento(narr, lez); } }, t("successivo"), icona("avanti"))
        : pulsanteVerifica(spicchio(S.pid) && spicchio(S.pid).spicchio)));
  const guida = document.getElementById("guida-messaggio");
  if (corpo) {
    // disposizione a colonne: cambiano solo testo e navigazione; la riga-guida anticipa dove guardare in questo passo
    corpo.replaceChildren(contenuto);
    corpo.scrollTop = 0;
    if (S.segnaleLettura) S.segnaleLettura.osserva(contenuto, Boolean(seg.prova || seg.prova_tu));
    narr.querySelector(":scope > .narr-nav").replaceChildren(navigazione);
    if (guida) {
      guida.textContent = t(seg.prova || seg.prova_tu ? "guida_passo" : "guida_passo_senza_prova",
        { guarda: rifFinestra("scena"), prova: rifFinestra("comandi"), risultati: rifFinestra("spiegazioni") });
      guida.classList.remove("nuovo");
      guida.classList.add("anticipa");
    }
  } else {
    narr.replaceChildren(contenuto, navigazione);
    narr.dataset.numero = NUMERI_FINESTRA[0];
    if (guida) guida.textContent = "";
  }
  if (S.modulo && S.modulo.applica) S.modulo.applica(seg.stato_animazione);
}

// ------------------------------------------------------------------ verifica (quiz a due livelli)

async function avviaVerifica(pid) {
  distruggiModulo();
  const r = await api("POST", `/api/spicchi/${encodeURIComponent(pid)}/inizia`);
  if (!r.ok) {
    if (r.dati.errore === "convalescenza") { S.vista = "debriefing"; disegnaTutto(); return apriDebriefing(); }
    return errore(r);
  }
  S.vista = "quiz";
  S.pid = pid;
  S.quiz = { contesto: "spicchio", pid, risposto: false };
  disegnaTutto();
  await caricaDomandaCorrente();
}

async function caricaDomandaCorrente() {
  const q = S.quiz;
  const url = q.contesto === "spicchio" ? `/api/spicchi/${encodeURIComponent(q.pid)}/domanda` : "/api/debriefing/domanda";
  const r = await api("GET", conLingua(url));
  if (!r.ok) {
    if (r.dati.errore === "convalescenza") { S.vista = "debriefing"; disegnaTutto(); return apriDebriefing(); }
    return errore(r);
  }
  q.risposto = false;
  q.domanda = r.dati;
  q.progresso = r.dati.progresso;
  if (q.contesto === "spicchio") q.risposteDate = r.dati.progresso.risposte_date || 0;
  disegnaTutto();
  disegnaDomanda();
}

function disegnaDomanda() {
  const el = document.getElementById("principale");
  const q = S.quiz;
  const d = q.domanda;
  const media = d.opzioni.reduce((s, o) => s + o.testo.length, 0) / d.opzioni.length;
  const titolo = q.contesto === "spicchio"
    ? `${t("verifica")} · ${codicePillola(q.pid)}`
    : (S.stato.convalescenza ? t("convalescenza_titolo") : t("ripasso_titolo"));
  const pct = Math.round(((q.progresso.striscia - (d.livello === 1 ? 1 : 0.5)) / q.progresso.totale) * 100);
  const opzioni = h("div", { class: `opzioni ${media < 34 ? "compatte" : ""}`, id: "opzioni" },
    d.opzioni.map((o, i) => h("button", { class: "opzione", "data-pos": String(o.posizione), onclick: () => rispondi(o.posizione) },
      h("span", { class: "lettera" }, String.fromCharCode(65 + i)), h("span", {}, o.testo))));
  const indietro = indiceRevisione();
  el.replaceChildren(h("div", { class: "quiz entra" },
    h("div", { class: "quiz-testa" },
      q.contesto === "spicchio" ? h("button", { class: "btn btn-fantasma", "aria-label": t("scheda_lezione"), title: t("scheda_lezione"), onclick: () => apriPillola(q.pid) }, icona("indietro")) : null,
      h("b", {}, titolo),
      h("div", { class: "avanzamento", "aria-hidden": "true" }, h("span", { style: `width:${pct}%` })),
      h("span", { class: "contatore-domanda" }, `${t("domanda")} ${q.progresso.striscia} ${t("di")} ${q.progresso.totale}`),
      h("span", { class: `livello-badge ${d.livello === 2 ? "l2" : ""}` }, d.livello === 1 ? t("livello1") : t("livello2"))),
    alpha() && q.contesto === "spicchio" ? h("div", { class: "quiz-strumenti" },
      h("button", { class: "btn", id: "domanda-precedente", disabled: indietro < 0, onclick: () => disegnaRevisione(indietro) }, icona("indietro"), t("domanda_precedente")),
      h("button", { class: "btn", id: "riepilogo-quiz", onclick: () => apriRiepilogo(q.pid) }, icona("libro"), t("apri_riepilogo"))) : null,
    // ripasso sulla stessa domanda (nessuna alternativa sul concetto, §2.5 del piano): lo si dichiara allo studente
    q.contesto === "ripasso" && d.stessa_domanda === true ? h("p", { class: "nota-revisione", id: "nota-stessa-domanda", role: "note" }, icona("libro"), " ", t("ripasso_stessa_domanda")) : null,
    h("div", { class: "domanda-scheda" }, h("h2", {}, d.testo), opzioni, riquadroTermini(d.glossario), h("div", { id: "riscontro" }))));
}

/** Indice (nelle risposte date dello spicchio) della domanda da rivedere andando "indietro" da quella mostrata. */
function indiceRevisione() {
  const q = S.quiz;
  if (!q || q.contesto !== "spicchio") return -1;
  const n = q.risposteDate || 0;
  return q.risposto ? n - 2 : n - 1;
}

/** Rivede una risposta gia' data (solo alpha): scelta evidenziata, giusta in verde, salute mai ricalcolata. */
async function disegnaRevisione(indice) {
  const q = S.quiz;
  const r = await api("GET", conLingua(`/api/spicchi/${encodeURIComponent(q.pid)}/rivedi/${indice}`));
  if (!r.ok) return errore(r);
  const v = r.dati;
  const el = document.getElementById("principale");
  const opzioni = h("div", { class: "opzioni revisione", id: "opzioni" },
    v.opzioni.map((o, i) => {
      const classe = v.posizione_corretta !== undefined && o.posizione === v.posizione_corretta ? "giusta" : o.posizione === v.posizione_scelta ? "sbagliata" : "spenta";
      return h("button", { class: `opzione ${classe} ${o.posizione === v.posizione_scelta ? "scelta" : ""}`, disabled: true, "data-pos": String(o.posizione) },
        h("span", { class: "lettera" }, String.fromCharCode(65 + i)), h("span", {}, o.testo),
        o.posizione === v.posizione_scelta ? h("span", { class: "segno-scelta" }, t("tua_risposta")) : null);
    }));
  el.replaceChildren(h("div", { class: "quiz entra" },
    h("div", { class: "quiz-testa" },
      h("b", {}, `${t("rivedi_titolo")} · ${codicePillola(q.pid)}`),
      h("div", { class: "spazio" }),
      v.striscia ? h("span", { class: "contatore-domanda" }, `${t("domanda")} ${v.striscia} ${t("di")} ${v.strisce}`) : null,
      h("span", { class: `livello-badge ${v.livello === 2 ? "l2" : ""}` }, v.livello === 1 ? t("livello1") : t("livello2"))),
    h("div", { class: "quiz-strumenti" },
      h("button", { class: "btn", id: "revisione-indietro", disabled: indice <= 0, onclick: () => disegnaRevisione(indice - 1) }, icona("indietro"), t("piu_indietro")),
      h("button", { class: "btn", id: "revisione-avanti", disabled: indice >= v.totale - 1, onclick: () => disegnaRevisione(indice + 1) }, t("piu_avanti"), icona("avanti")),
      h("button", { class: "btn btn-primario", id: "torna-domanda", onclick: ripristinaDomanda }, t("torna_domanda_corrente"))),
    h("p", { class: "nota-revisione", role: "note" }, icona("cuore"), " ", t("rivedi_nota")),
    h("div", { class: "domanda-scheda" }, h("h2", {}, v.testo), opzioni, riquadroTermini(v.glossario),
      h("div", { class: `riscontro ${v.corretta ? "ok" : "male"}` },
        h("p", {}, h("span", { class: "etichetta" }, t("tua_risposta")), v.scelta.testo,
          !v.corretta && v.scelta.spiegazione ? h("span", { class: "spiega-scelta" }, "→ ", v.scelta.spiegazione) : null),
        // con domande.riscontro_dopo_errore = "solo_perche" la posizione giusta di una risposta sbagliata non arriva: la riga non c'e'
        !v.corretta && v.posizione_corretta !== undefined ? h("p", { id: "rivedi-giusta" }, h("span", { class: "etichetta" }, t("risposta_giusta")), h("b", {}, v.opzioni.find((o) => o.posizione === v.posizione_corretta).testo)) : null,
        h("p", {}, h("span", { class: "etichetta" }, t("perche")), v.perche)))));
}

/** Torna alla domanda in corso com'era (con il riscontro, se gia' risposta) senza richiamare il server. */
function ripristinaDomanda() {
  const q = S.quiz;
  disegnaDomanda();
  if (q.risposto && q.esito) {
    segnaOpzioni(q.esito, q.ultimaPosizione);
    disegnaRiscontro(q.esito);
  }
}

function segnaOpzioni(e, posizione) {
  document.querySelectorAll("#opzioni .opzione").forEach((b) => {
    b.disabled = true;
    const p = Number(b.dataset.pos);
    if (p === e.posizione_corretta) b.classList.add("giusta");
    else if (p === posizione) b.classList.add("sbagliata");
    else b.classList.add("spenta");
  });
}

async function rispondi(posizione) {
  const q = S.quiz;
  if (q.risposto) return;
  q.risposto = true;
  document.querySelectorAll("#opzioni .opzione").forEach((b) => { b.disabled = true; });
  const r = await api("POST", conLingua("/api/risposta"), { posizione });
  if (!r.ok) { q.risposto = false; return errore(r); }
  const e = r.dati;
  q.esito = e;
  q.ultimaPosizione = posizione;
  if (q.contesto === "spicchio") q.risposteDate = (q.risposteDate || 0) + 1;
  segnaOpzioni(e, posizione);
  const strumento = document.getElementById("domanda-precedente");
  if (strumento) strumento.disabled = indiceRevisione() < 0;
  const delta = e.salute - S.stato.salute;
  aggiornaSalute(e.salute, delta);
  S.stato.convalescenza = e.convalescenza;
  disegnaRiscontro(e, posizione);
}

function disegnaRiscontro(e) {
  const box = document.getElementById("riscontro");
  const giusta = e.corretta;
  const parti = [
    h("h3", {}, giusta ? icona("spunta") : icona("croce"), giusta ? t("giusto") : t("sbagliato"),
      !giusta && e.scelta.tipo_distrattore ? h("span", { class: "tipo-chip", style: "color:var(--male)" }, t("tipo_" + e.scelta.tipo_distrattore)) : null,
      e.danno && acceso("danno_salute.mostra_numero") ? h("span", { class: "danno-chip" }, `−${e.danno} ${t("danno")}`) : null),
  ];
  if (!giusta) {
    parti.push(h("p", {}, h("span", { class: "etichetta" }, t("hai_scelto")), e.scelta.testo, e.scelta.spiegazione ? h("span", { style: "display:block;color:var(--tenue)" }, "→ ", e.scelta.spiegazione) : null));
    // con domande.riscontro_dopo_errore = "solo_perche" il server non manda la risposta giusta: la riga non c'e'
    if (e.risposta_corretta) parti.push(h("p", { id: "riscontro-giusta" }, h("span", { class: "etichetta" }, t("risposta_giusta")), h("b", {}, e.risposta_corretta.testo)));
  }
  // con il livello 2 in arrivo il perche' del livello 1 non si mostra (darebbe la risposta del livello 2): dopo un livello 1
  // sbagliato il server non lo manda e arriva nell'esito del livello 2 (perche_livello1, domande.l2_dopo_l1_errata)
  if (e.prossimo !== "livello2") parti.push(h("p", {}, h("span", { class: "etichetta" }, t("perche")), e.perche));
  if (e.perche_livello1 !== undefined) parti.push(h("p", { id: "riscontro-perche-l1" }, h("span", { class: "etichetta" }, t("perche_livello1")), e.perche_livello1));
  if (e.prossimo === "livello2") parti.push(h("p", { class: "ora-il-perche" }, giusta ? t("ora_il_perche") : t("ora_il_perche_dopo_errore")));
  if (e.striscia_pulita) parti.push(h("p", { style: "color:var(--ok);font-weight:600" }, t("striscia_pulita")));
  if (e.punti_striscia) parti.push(...rigaPunti(e));
  if (e.recuperato) parti.push(h("p", { style: "color:var(--ok);font-weight:700" }, t("recuperato", { n: e.recuperato })));
  if (e.aiuto) {
    parti.push(h("div", { class: "aiuto" }, icona("libro"),
      h("div", { style: "flex:1" }, h("b", {}, t("aiuto_titolo")), h("div", {}, e.aiuto.tipo === "segmento" ? t("aiuto_segmento") : t("aiuto_pillola"))),
      h("button", { class: "btn", onclick: () => apriPillola(e.aiuto.pillola, e.aiuto.tipo === "segmento"
        ? { segmento: e.aiuto.segmento, scheda: e.aiuto.scheda, passo: e.aiuto.passo }
        : { segmento: 0 }) }, t("apri_aiuto"))));
  }
  box.replaceChildren(h("div", { class: `riscontro ${giusta ? "ok" : "male"}` }, parti),
    h("div", { class: "azioni-quiz" }, h("button", { class: "btn btn-primario", id: "continua", onclick: continua }, t("continua"), icona("avanti"))));
  document.getElementById("continua").focus({ preventScroll: true });
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/** Percentuale dei punti nella lingua dello studente (il server la arrotonda per difetto, punti_striscia.decimali_percentuale). */
function formatoPercentuale(x) {
  return Number(x).toLocaleString(S.lingua);
}

/** Punti della striscia appena chiusa e percentuale della scheda finora (decisione di France del 24/11/2026):
 * riscontro subito, una frase senza rimprovero per ogni esito (testi punti_esito_* in config/interfaccia.json). */
function rigaPunti(e) {
  const p = e.punti_striscia;
  const sp = e.spicchio;
  return [
    h("p", { id: "riscontro-punti", class: "riscontro-punti" }, h("b", {}, t("punti_striscia", { punti: p.punti, massimo: p.massimo })),
      " · ", t("punti_esito_" + p.esito)),
    h("p", { id: "riscontro-percentuale", class: "riscontro-percentuale" },
      t("punti_scheda_finora", { percentuale: formatoPercentuale(sp.percentuale), soglia: Math.round(sp.soglia * 100) })),
  ];
}

async function continua() {
  const q = S.quiz;
  const e = q.esito;
  if (e.prossimo === "livello2") {
    q.domanda = e.livello2;
    q.risposto = false;
    disegnaDomanda();
    return;
  }
  if (e.prossimo === "debriefing") { await aggiornaDati(); S.vista = "debriefing"; disegnaTutto(); return apriDebriefing(); }
  if (e.prossimo === "striscia_successiva" || e.prossimo === "ripasso_successivo") return caricaDomandaCorrente();
  if (e.prossimo === "spicchio_concluso") return disegnaConclusione(e);
  if (e.prossimo === "spicchio_interrotto") { await aggiornaDati(); return apriInterruzione(e.spicchio.pillola); }
  if (e.prossimo === "debriefing_finito") return disegnaFineDebriefing();
  avvisa(`${t("errore")}: prossimo passo sconosciuto «${e.prossimo}»`, "male");
}

/** Unita' (modulo) di uno spicchio e stato «tutti superati» dei suoi spicchi nel percorso caricato. */
function unitaCompleta(pid) {
  const info = spicchio(pid);
  if (!info) return null;
  const modulo = info.spicchio.modulo;
  const spicchi = S.percorso.anelli.flatMap((a) => a.spicchi).filter((x) => x.modulo === modulo);
  // superata secondo il server (percorso.superamento.modulo: nell'Officina il solo nucleo)
  const ms = moduloSblocco(modulo);
  return { modulo, spicchi, completa: Boolean(ms && ms.superato) };
}

/** Vero se la scheda di chiusura d'unita' e' accesa (livello 2, cornice caricata, presentazione.chiusura_unita.attiva). */
function chiusuraUnitaAccesa() {
  return S.livello === 2 && Boolean(S.cornice) && acceso("chiusura_unita.attiva");
}

function disegnaConclusione(e) {
  // chiusura d'unita': si guarda lo stato dell'unita' PRIMA della risposta (percorso ancora vecchio) e DOPO aggiornaDati()
  const prima = chiusuraUnitaAccesa() ? unitaCompleta(e.spicchio.pillola) : null;
  aggiornaDati().then(() => {
    disegnaTutto();
    const el = document.getElementById("principale");
    const sp = e.spicchio;
    const superato = sp.stato === "superato";
    const rp = e.risultato_percorso;
    const dopo = prima ? unitaCompleta(sp.pillola) : null;
    if (superato && prima && !prima.completa && dopo && dopo.completa) return disegnaChiusuraUnita(sp.pillola, rp);
    const cp = cornicePillola(sp.pillola);
    const icone = pres("icone_esito");
    el.replaceChildren(h("div", { class: "quiz entra" }, h("div", { class: "domanda-scheda conclusione" },
      icone ? h("div", { class: "grande" }, superato ? icone.superato : icone.non_superato) : null,
      h("h2", {}, superato ? t("esito_superato") : t("spicchio_concluso")),
      h("p", { id: "conclusione-punti" }, t("punti_su", { punti: sp.punti, massimo: sp.punti_massimi, percentuale: formatoPercentuale(sp.percentuale), soglia: Math.round(sp.soglia * 100) })),
      !superato ? h("p", {}, t("esito_non_superato")) : null,
      rp ? h("div", { class: "scheda", style: "margin:16px auto;max-width:460px" },
        h("p", {}, h("b", {}, t("percorso_completo"))),
        rp.nuovo_record ? h("p", { style: "color:var(--avviso);font-weight:800" }, icona("coppa"), " ", t("nuovo_record")) : null,
        h("p", {}, t("record_formato", { quota: Math.round(rp.record.quota_passaggi_puliti * 100), salute: rp.record.salute_finale })),
        S.livello === 2 ? bloccoFinale("finale-conclusione") : null) : null,
      h("div", { class: "azioni-quiz", style: "justify-content:center" },
        h("button", { class: "btn", onclick: () => { S.vista = "mappa"; S.pid = null; disegnaTutto(); } }, t("torna_mappa")),
        riepilogoDisponibile(sp) ? h("button", { class: "btn", id: "riepilogo-fine", onclick: () => apriRiepilogo(sp.pillola) }, icona("libro"), t("apri_riepilogo")) : null,
        cp ? pontePillola(cp.unita, sp, "ponte-conclusione") : null,
        !superato ? h("button", { class: "btn", onclick: () => apriPillola(sp.pillola) }, t("scheda_lezione")) : null,
        !superato ? h("button", { class: "btn btn-primario", onclick: () => avviaVerifica(sp.pillola) }, t("ripeti_verifica")) : null,
        rp ? h("button", { class: "btn btn-primario", onclick: ricominciaPercorso }, t("ricomincia_percorso")) : null))));
    if (superato && acceso("celebrazione.su_spicchio")) coriandoli();
    // livello 1: nessuna chiusura di modulo, si celebra il percorso completo (presentazione.celebrazione.su_percorso)
    else if (rp && acceso("celebrazione.su_percorso")) coriandoli();
  });
}

/** Scheda interrotta (regola di France del 25/11/2026, percorso.interruzione_anticipata): la soglia non era piu'
 *  raggiungibile. Tono incoraggiante, che cosa ripassare (rimando alla lezione e perche' delle domande sbagliate; la
 *  risposta giusta la manda il server solo con domande.riscontro_dopo_errore = "opzione_e_perche"), nuovo tentativo.
 *  Il server rilegge lo stato: lo stesso riquadro si riapre dalla pillola e dopo un cambio di lingua. */
async function apriInterruzione(pid) {
  const r = await api("GET", conLingua(`/api/spicchi/${encodeURIComponent(pid)}/interruzione`));
  if (!r.ok) return errore(r);
  distruggiModulo();
  S.vista = "interruzione";
  S.pid = pid;
  disegnaTutto();
  const R = r.dati;
  const sp = R.spicchio;
  const altre = R.altre === 1 ? t("interruzione_altra") : t("interruzione_altre", { n: R.altre });
  document.getElementById("principale").replaceChildren(h("div", { class: "quiz entra" },
    h("div", { class: "domanda-scheda conclusione interruzione", id: "interruzione" },
      h("h2", { id: "interruzione-titolo" }, t("interruzione_titolo")),
      h("p", { id: "interruzione-spiega" }, t("interruzione_spiega")),
      R.voci.length ? h("h3", { class: "interruzione-sezione" }, t("interruzione_da_ripassare")) : null,
      h("div", { class: "interruzione-voci" }, R.voci.map(voceInterruzione)),
      R.altre ? h("p", { id: "interruzione-altre" }, altre) : null,
      h("div", { class: "azioni-quiz", style: "justify-content:center" },
        h("button", { class: "btn", onclick: () => { S.vista = "mappa"; S.pid = null; disegnaTutto(); } }, t("torna_mappa")),
        riepilogoDisponibile(sp) ? h("button", { class: "btn", id: "riepilogo-interruzione", onclick: () => apriRiepilogo(pid) }, icona("libro"), t("apri_riepilogo")) : null,
        h("button", { class: "btn btn-primario", id: "interruzione-nuovo-tentativo", onclick: () => avviaVerifica(pid) }, t("interruzione_nuovo_tentativo"))))));
}

/** Una domanda sbagliata del tentativo interrotto: enunciato, perche' dei livelli posti, rimando alla lezione
 *  (come l'aiuto del riscontro: segmento, passo della scaletta o lezione intera, dichiarato dal server). */
function voceInterruzione(v) {
  const rif = v.rimando;
  const dove = rif.tipo === "segmento" ? { segmento: rif.segmento, scheda: rif.scheda, passo: rif.passo } : { segmento: 0 };
  return h("section", { class: "riepilogo-voce interruzione-voce" },
    h("p", { class: "interruzione-domanda" }, h("b", {}, v.testo)),
    v.livelli.map((L) => h("div", { class: `riepilogo-livello ${L.corretta ? "ok" : "male"}` },
      h("div", { class: "riepilogo-domanda" }, h("span", { class: `livello-badge ${L.livello === 2 ? "l2" : ""}` }, L.livello === 1 ? t("livello1") : t("livello2")),
        L.corretta ? icona("spunta") : icona("croce")),
      L.risposta_giusta !== undefined ? h("p", {}, h("span", { class: "etichetta" }, t("risposta_giusta")), h("b", {}, L.risposta_giusta)) : null,
      h("p", {}, h("span", { class: "etichetta" }, t("perche")), L.perche))),
    h("button", { class: "btn interruzione-lezione", onclick: () => apriPillola(rif.pillola, dove) }, icona("libro"), t("interruzione_apri_lezione")));
}

/** I due finali dell'Officina (LOTTO 3, O10; corso/finale.py): il server dice quale finale (GET /api/officina/finale),
 *  con etichetta e testo dalla config (officina.finali): pieno, ridotto (con il pulsante per riprendere il progetto
 *  pratico) oppure quanto manca. Il riquadro compare subito e si riempie alla risposta; un errore lo dice a schermo. */
function bloccoFinale(id) {
  const box = h("div", { class: "finale-attestato", id, "aria-live": "polite" }, h("p", { class: "finale-attesa" }, t("finale_caricamento")));
  api("GET", conLingua("/api/officina/finale")).then((r) => {
    if (!r.ok) { box.replaceChildren(h("p", { role: "alert" }, t("finale_non_disponibile"))); return; }
    const f = r.dati;
    box.dataset.tipo = f.tipo || "in_corso";
    box.replaceChildren(
      h("p", { class: "finale-etichetta" }, icona(f.tipo ? "coppa" : "orologio"), " ", h("b", {}, f.etichetta)),
      h("p", { class: "finale-testo" }, f.testo),
      f.tipo === "ridotto" && f.pratico.disponibile ? h("button", { class: "btn btn-primario", id: `${id}-riprendi`, onclick: () => apriEsercizi(f.pratico.esercizio) },
        icona("lampo"), t("finale_riprendi", { n: f.pratico.esercizio })) : null);
  }).catch((e) => { console.error("finale dell'Officina:", e); box.replaceChildren(h("p", { role: "alert" }, t("finale_non_disponibile"))); });
  return box;
}

/** Vero se pid e' una pillola dell'unita' del progetto finale (livello 2, cornice caricata). */
function eUnitaFinale(unita) {
  return S.livello === 2 && Boolean(S.cornice && S.cornice.progetto_finale) && unita === S.cornice.progetto_finale.unita;
}

/** Scheda di chiusura d'unita' (livello 2): che cosa hai fatto, che cosa sai fare ora, il passo successivo. */
async function disegnaChiusuraUnita(pid, rp, opzioni) {
  const ridisegno = Boolean(opzioni && opzioni.ridisegno);  // cambio di lingua: stessa scheda, niente coriandoli nuovi
  const info = unitaCompleta(pid);
  const u = info ? unitaCornice(info.modulo) : null;
  distruggiModulo();
  S.vista = "chiusura";
  S.pid = pid;
  S.chiusuraRp = rp || null;  // risultato del percorso (se la chiusura ha completato tutto): resta anche dopo un cambio di lingua
  disegnaTutto();
  if (!u) {
    // unita' sconosciuta alla cornice o al percorso: errore esplicito, mai una pagina vuota
    console.error("chiusura d'unita': unita' non trovata per", pid);
    document.getElementById("principale").replaceChildren(h("div", { class: "scheda", role: "alert", id: "chiusura-errore" },
      t("chiusura_non_disponibile", { pid }),
      h("div", { class: "azioni-quiz" }, h("button", { class: "btn", onclick: () => { S.vista = "mappa"; S.pid = null; disegnaTutto(); } }, t("torna_mappa")))));
    return;
  }
  if (!S.eserciziStato) await caricaStatoEsercizi();
  if (S.vista !== "chiusura") return;
  const el = document.getElementById("principale");
  const icone = pres("icone_esito");
  const puliti = info.spicchi.reduce((n, x) => n + x.puliti, 0);
  const strisce = info.spicchi.reduce((n, x) => n + x.strisce, 0);
  const padronanza = new Map(S.stato.padronanza.map((p) => [p.concetto, p]));
  const i = S.cornice.unita.findIndex((x) => x.id === u.id);
  const prossima = i >= 0 ? S.cornice.unita[i + 1] : null;
  const primaProssima = prossima ? primaPillolaUnita(prossima.id) : null;
  const superato = S.eserciziStato && u.esercizio !== null ? S.eserciziStato[u.esercizio] : undefined;
  el.replaceChildren(h("div", { class: "chiusura-unita entra", id: "chiusura-unita", "data-unita": u.id },
    h("header", { class: "chiusura-testa" },
      icone ? h("div", { class: "chiusura-icona", "aria-hidden": "true" }, icone.chiusura_unita) : null,
      h("div", {},
        h("h1", { tabindex: "-1", id: "chiusura-titolo" }, t("unita_completata", { unita: u.id })),
        h("p", { class: "chiusura-titolo-unita" }, u.titolo))),
    h("div", { class: "chiusura-parti" },
      h("section", { class: "chiusura-parte", "data-parte": "fatto" },
        h("h2", {}, h("span", { class: "chiusura-numero" }, "1"), t("unita_fatto")),
        h("p", { class: "chiusura-cifra" }, t("unita_pillole", { n: info.spicchi.filter((x) => x.stato === "superato").length, totale: info.spicchi.length })),
        h("p", { class: "chiusura-cifra" }, t("unita_puliti", { puliti, totale: strisce })),
        h("ul", { class: "chiusura-pillole" }, info.spicchi.map((x) => h("li", {}, icona("spunta"), h("span", {}, h("span", { class: "sigla" }, codiceVoce({ id: x.pillola, codice: x.codice })), " ", x.titolo))))),
      h("section", { class: "chiusura-parte", "data-parte": "sai-fare" },
        h("h2", {}, h("span", { class: "chiusura-numero" }, "2"), t("unita_sai_fare")),
        h("p", { class: "chiusura-promessa" }, u.promessa),
        h("ul", { class: "chiusura-concetti", id: "chiusura-concetti" }, u.concetti.map((k) => {
          // valore scritto accanto alla barra (passaggi puliti su tentativi) oppure «non ancora allenato» se non ci sono
          // risposte su quel concetto (succede anche con la scorciatoia alpha «Assumi superato»)
          const p = padronanza.get(k.id);
          const allenato = Boolean(p && p.tentativi);
          const quota = allenato ? Math.round((p.puliti / p.tentativi) * 100) : 0;
          const valore = allenato ? t("unita_concetto_valore", { puliti: p.puliti, tentativi: p.tentativi }) : t("unita_concetto_non_allenato");
          const idNome = `concetto-${k.id}`;
          return h("li", { "data-concetto": k.id, class: allenato ? "" : "non-allenato" },
            h("span", { class: "chiusura-concetto-nome", id: idNome, title: k.id }, k.nome),
            h("span", { class: "chiusura-concetto-valore" }, valore),
            h("div", { class: "mini-barra", role: "progressbar", "aria-labelledby": idNome, "aria-valuemin": "0", "aria-valuemax": "100",
              "aria-valuenow": String(quota), "aria-valuetext": valore }, h("span", { style: `width:${quota}%` })));
        }))),
      h("section", { class: "chiusura-parte", "data-parte": "prossimo" },
        h("h2", {}, h("span", { class: "chiusura-numero" }, "3"), t("unita_prossimo")),
        h("div", { class: "chiusura-esercizio" },
          pulsantePonte(u, "ponte-chiusura"),
          superato === undefined ? null : h("span", { class: `distintivo-esercizio ${superato ? "fatto" : ""}` }, t(superato ? "esercizio_stato_superato" : "esercizio_stato_da_fare"))),
        u.pezzo_progetto ? h("p", { class: "chiusura-pezzo", id: "chiusura-pezzo" },
          h("b", {}, u.tappa_progetto ? t("unita_pezzo", { tappa: u.tappa_progetto }) : t("cornice_pezzo")), " ", u.pezzo_progetto) : null,
        prossima ? h("div", { class: "chiusura-prossima" },
          h("p", {}, h("b", {}, `${prossima.id} · ${prossima.titolo}`), h("span", {}, prossima.gancio)),
          (() => { const ms = moduloSblocco(prossima.id); return ms && !ms.sbloccato ? h("p", { id: "chiusura-prossima-chiusa" }, rigaChiusura(ms.si_apre_dopo, "", true)) : null; })(),
          primaProssima && primaProssima.apribile ? h("button", { class: "btn btn-primario", id: "chiusura-prossima",
            onclick: () => apriPillola(primaProssima.pillola) }, t("unita_prossima_apri", { unita: prossima.id }), icona("avanti")) : null) : null)),
    rp ? h("div", { class: "scheda chiusura-percorso" },
      h("p", {}, h("b", {}, t("percorso_completo"))),
      rp.nuovo_record ? h("p", { style: "color:var(--avviso);font-weight:800" }, icona("coppa"), " ", t("nuovo_record")) : null,
      h("p", {}, t("record_formato", { quota: Math.round(rp.record.quota_passaggi_puliti * 100), salute: rp.record.salute_finale })),
      S.livello === 2 ? bloccoFinale("finale-chiusura") : null) : eUnitaFinale(u.id) ? h("div", { class: "scheda chiusura-percorso" }, bloccoFinale("finale-chiusura")) : null,
    h("div", { class: "azioni-quiz chiusura-piede" },
      h("button", { class: "btn", id: "chiusura-mappa", onclick: () => { S.vista = "mappa"; S.pid = null; disegnaTutto(); } }, t("torna_mappa")),
      riepilogoDisponibile(spicchio(pid) && spicchio(pid).spicchio) ? h("button", { class: "btn", onclick: () => apriRiepilogo(pid) }, icona("libro"), t("apri_riepilogo")) : null,
      rp ? h("button", { class: "btn btn-primario", onclick: ricominciaPercorso }, t("ricomincia_percorso")) : null)));
  // accessibilita': il focus va al titolo della vista nuova (chi usa la tastiera o un lettore di schermo parte da li')
  document.getElementById("chiusura-titolo").focus({ preventScroll: true });
  if (!ridisegno && acceso("celebrazione.su_unita")) coriandoli();
  else if (!ridisegno && rp && acceso("celebrazione.su_percorso")) coriandoli();
}

async function ricominciaPercorso() {
  const r = await api("POST", "/api/percorso/ricomincia");
  if (!r.ok) return errore(r);
  await aggiornaDati();
  S.vista = "mappa";
  disegnaTutto();
}

function coriandoli() {
  if (window.matchMedia(MEDIA_MENO_MOTO).matches) return;
  // quantita', durata e colori: presentazione.coriandoli (config); la fisica del lancio resta qui
  const cfg = pres("coriandoli");
  if (!cfg) return;
  for (const k of ["pezzi", "durata_ms", "colori"]) if (!(k in cfg)) { segnalaMancante(`presentazione.coriandoli.${k}`); return; }
  const tela = h("canvas", { class: "coriandoli" });
  document.body.append(tela);
  const ctx = tela.getContext("2d");
  tela.width = innerWidth; tela.height = innerHeight;
  const colori = cfg.colori;
  const pezzi = Array.from({ length: cfg.pezzi }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight / 3, vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 12 - 4,
    r: Math.random() * 6 + 3, c: colori[Math.floor(Math.random() * colori.length)], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3,
  }));
  const inizio = performance.now();
  (function frame(ora) {
    ctx.clearRect(0, 0, tela.width, tela.height);
    for (const p of pezzi) {
      p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.a += p.va; p.vx *= 0.99;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore();
    }
    if (ora - inizio < cfg.durata_ms) requestAnimationFrame(frame); else tela.remove();
  })(inizio);
}

// ------------------------------------------------------------------ debriefing (convalescenza e ripasso)

async function apriDebriefing() {
  const el = document.getElementById("principale");
  const r = await api("GET", "/api/debriefing");
  if (!r.ok) return errore(r);
  const info = r.dati;
  const conv = info.motivo === "convalescenza";
  if (!info.in_corso && !info.motivo) { S.vista = "mappa"; disegnaTutto(); return; }
  const avviaRip = async () => {
    const r2 = await api("POST", "/api/debriefing/inizia");
    if (!r2.ok) return errore(r2);
    if (r2.dati.elementi === 0) return disegnaFineDebriefing(true);
    S.quiz = { contesto: "ripasso", risposto: false };
    S.vista = "quiz";
    await caricaDomandaCorrente();
  };
  if (info.in_corso && info.indice < info.elementi) {
    S.quiz = { contesto: "ripasso", risposto: false };
    S.vista = "quiz";
    return caricaDomandaCorrente();
  }
  if (info.in_corso) return disegnaFineDebriefing();
  const icone = pres("icone_esito");
  el.replaceChildren(h("div", { class: "quiz entra" }, h("div", { class: "domanda-scheda conclusione" },
    icone ? h("div", { class: "grande" }, conv ? icone.convalescenza : icone.ripasso) : null,
    h("h2", {}, conv ? t("convalescenza_titolo") : t("ripasso_titolo")),
    h("p", {}, conv ? t("convalescenza_spiega") : t("ripasso_spiega")),
    h("p", {}, t("ripasso_pronto", { n: conv ? info.totale : info.scaduti })),
    h("div", { class: "azioni-quiz", style: "justify-content:center" },
      !conv ? h("button", { class: "btn", onclick: () => { S.vista = "mappa"; disegnaTutto(); } }, t("torna_mappa")) : null,
      h("button", { class: "btn btn-primario", onclick: avviaRip }, t("inizia_ripasso"))))));
}

function disegnaFineDebriefing(vuoto) {
  const el = document.getElementById("principale");
  const icone = pres("icone_esito");
  el.replaceChildren(h("div", { class: "quiz entra" }, h("div", { class: "domanda-scheda conclusione" },
    icone ? h("div", { class: "grande" }, icone.fine_ripasso) : null,
    h("h2", {}, S.stato.convalescenza ? t("convalescenza_titolo") : t("ripasso_titolo")),
    vuoto ? h("p", {}, t("ripasso_vuoto")) : null,
    h("div", { class: "azioni-quiz", style: "justify-content:center" },
      h("button", {
        class: "btn btn-primario",
        onclick: async () => {
          const r = await api("POST", "/api/debriefing/concludi");
          if (!r.ok) return errore(r);
          const prima = S.stato.salute;
          await aggiornaDati();
          S.vista = "mappa";
          disegnaTutto();
          aggiornaSalute(r.dati.salute, r.dati.salute - prima);
        },
      }, t("concludi_ripasso"))))));
}

/* DISPOSITIVO-SEGNALAZIONI inizio ------------------------------------------------------------------------------
 * (27/11/2026, decisioni di France; idee riprese da CWEG, client/src/device_id.js e la barra delle segnalazioni)
 *
 * 1. Legame dell'invito al browser (server: corso/dispositivo.py). Al primo accesso il browser crea una coppia di chiavi
 *    ECDSA P-256 NON esportabile (crypto.subtle.generateKey con extractable = false) e la custodisce in IndexedDB, l'unico
 *    magazzino che conserva un CryptoKey cosi' com'e' (localStorage conserva testo, e un testo si copia). La meta' privata
 *    non si puo' leggere, nemmeno da questa pagina: si puo' solo chiederle di firmare. A ogni accesso la shell chiede una
 *    sfida al server (GET /api/avvio/sfida) e firma <prefisso>|<email>|<sfida>; le decisioni (registrare, rifiutare)
 *    le prende solo il server. Un browser che non puo' custodire la chiave lo dichiara ({pronto: false}): che cosa
 *    succede lo decide la config del server (protezioni.dispositivo.senza_chiavi). Uscire («Esci») NON butta la chiave.
 *    MESSAGGI-SEGNALA (27/11/2026): cio' che si vede negli strumenti del browser e' neutro (rotta, campi, magazzino,
 *    messaggi della console); un rifiuto arriva con il codice generico di config (avvio_non_riconosciuto).
 * 2. Pulsante «Segnala» nella testata (MESSAGGI-SEGNALA; prima fisso in basso a destra) (server: corso/segnalazioni.py): categoria, testo, schermata facoltativa (incollata,
 *    allegata o catturata con getDisplayMedia, sempre col consenso del browser), ridotta e compressa qui con le regole
 *    che manda il server (GET /api/segnalazioni/regole): nessun valore scritto in questo blocco. */

// nomi del magazzino della chiave e algoritmi del protocollo (come i nomi delle tabelle: parte del formato, non parametri)
const DISPOSITIVO_MAGAZZINO = "corso_avvio";
const DISPOSITIVO_VERSIONE_MAGAZZINO = 1;
const DISPOSITIVO_ARCHIVIO = "stato";
const DISPOSITIVO_RIGA = "avvio_v1";
const DISPOSITIVO_ALGORITMO = "ECDSA-P256-SHA256";  // deve coincidere con quello dichiarato dal server nella sfida
const DISPOSITIVO_ALGO_CHIAVE = { name: "ECDSA", namedCurve: "P-256" };
const DISPOSITIVO_ALGO_FIRMA = { name: "ECDSA", hash: { name: "SHA-256" } };
const DISPOSITIVO_SFIDA_SCADUTA = "avvio_sfida_scaduta";
const DISPOSITIVO_ROTTA_SFIDA = "/api/avvio/sfida";  // la stessa di corso/dispositivo_segnalazioni_rotte.py (ROTTA_SFIDA)

const DISPOSITIVO = (() => {
  function supportato() {
    try {
      return Boolean(window.indexedDB && window.crypto && window.crypto.subtle &&
        typeof window.crypto.subtle.generateKey === "function" && typeof window.TextEncoder === "function");
    } catch (e) {
      return false;  // leggere window.indexedDB puo' sollevare (finestre anonime, dati dei siti bloccati)
    }
  }

  function base64url(buffer) {
    const byte = new Uint8Array(buffer);
    let testo = "";
    for (const b of byte) testo += String.fromCharCode(b);
    return window.btoa(testo).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function apri() {
    return new Promise((risolvi, rifiuta) => {
      let richiesta;
      try { richiesta = window.indexedDB.open(DISPOSITIVO_MAGAZZINO, DISPOSITIVO_VERSIONE_MAGAZZINO); } catch (e) { rifiuta(e); return; }
      richiesta.onupgradeneeded = () => {
        if (!richiesta.result.objectStoreNames.contains(DISPOSITIVO_ARCHIVIO)) richiesta.result.createObjectStore(DISPOSITIVO_ARCHIVIO);
      };
      richiesta.onsuccess = () => risolvi(richiesta.result);
      richiesta.onerror = () => rifiuta(richiesta.error);
      richiesta.onblocked = () => rifiuta(new Error("magazzino bloccato"));  // mai «Entra» fermo per sempre
    });
  }

  function leggi(db) {
    return new Promise((risolvi, rifiuta) => {
      const r = db.transaction(DISPOSITIVO_ARCHIVIO, "readonly").objectStore(DISPOSITIVO_ARCHIVIO).get(DISPOSITIVO_RIGA);
      r.onsuccess = () => risolvi(r.result || null);
      r.onerror = () => rifiuta(r.error);
    });
  }

  function scrivi(db, valore) {
    return new Promise((risolvi, rifiuta) => {
      const tx = db.transaction(DISPOSITIVO_ARCHIVIO, "readwrite");
      tx.objectStore(DISPOSITIVO_ARCHIVIO).put(valore, DISPOSITIVO_RIGA);
      tx.oncomplete = () => risolvi(valore);
      tx.onerror = () => rifiuta(tx.error);
      tx.onabort = () => rifiuta(tx.error);
    });
  }

  /** La coppia del browser: quella custodita o una nuova (non esportabile). null se non si puo' custodire. Si rilegge
   *  dal magazzino a ogni accesso (nessuna copia in memoria): se il tester cancella i dati del sito, la pagina lo sa. */
  function coppia() {
    if (!supportato()) return Promise.resolve(null);
    return apri().then((db) => leggi(db).then((riga) => {
      if (riga && riga.privata && riga.pubblica) return riga;
      return window.crypto.subtle.generateKey(DISPOSITIVO_ALGO_CHIAVE, false, ["sign", "verify"])
        .then((c) => scrivi(db, { privata: c.privateKey, pubblica: c.publicKey }))
        .then((nuova) => {
          // richiesta al browser di non sgomberare questo magazzino quando lo spazio scarseggia: e' solo una richiesta,
          // l'esito non cambia niente qui (una chiave persa la libera France: strumenti/inviti.py libera-dispositivo)
          if (navigator.storage && typeof navigator.storage.persist === "function") navigator.storage.persist().catch(() => false);
          return nuova;
        });
    })).catch((e) => {
      // una chiave che non si riesce a CONSERVARE sarebbe peggio di nessuna (una nuova a ogni accesso = sempre «un altro
      // browser»): il browser si dichiara non adatto e il server decide (dispositivo_non_supportato)
      console.error("avvio: preparazione non riuscita:", e && e.message);
      return null;
    });
  }

  /** La prova da mandare con l'accesso: firma della sfida, oppure {pronto: false}. */
  async function presenta(sfida, email) {
    if (sfida.algoritmo !== DISPOSITIVO_ALGORITMO) {
      console.error("avvio: versione non prevista dalla shell:", sfida.algoritmo);
      return { pronto: false };
    }
    const c = await coppia();
    if (!c) return { pronto: false };
    try {
      const pubblica = base64url(await window.crypto.subtle.exportKey("raw", c.pubblica));
      const testo = [sfida.prefisso, String(email || "").trim().toLowerCase(), sfida.sfida].join("|");
      const firma = base64url(await window.crypto.subtle.sign(DISPOSITIVO_ALGO_FIRMA, c.privata, new window.TextEncoder().encode(testo)));
      return { pronto: true, sigillo: pubblica, sfida: sfida.sfida, firma };
    } catch (e) {
      console.error("avvio: preparazione non riuscita:", e && e.message);
      return { pronto: false };
    }
  }

  return { supportato, presenta };
})();

async function chiediSfida() {
  const r = await fetch(DISPOSITIVO_ROTTA_SFIDA, { credentials: "same-origin" });
  if (!r.ok) throw new Error(`avvio: HTTP ${r.status}`);
  return r.json();
}

/** POST /api/accesso con la prova del browser; una sfida scaduta (riavvio del server) si richiede UNA volta. */
async function accessoConDispositivo(email, codice) {
  let r = null;
  for (const ultimo of [false, true]) {
    const corpo = { email, codice };
    const sfida = await chiediSfida();
    if (sfida.attivo) corpo.avvio = await DISPOSITIVO.presenta(sfida, email);  // nome neutro in viaggio (CAMPO_ACCESSO)
    r = await api("POST", "/api/accesso", corpo);
    if (ultimo || !(r.status === 401 && r.dati.errore === DISPOSITIVO_SFIDA_SCADUTA)) break;
  }
  if (r.status === 401 && r.dati.errore === DISPOSITIVO_SFIDA_SCADUTA) r.dati.errore = "accesso_negato";
  return r;
}

/** Nota della pagina d'accesso (solo con il legame acceso): dal 27/11/2026 generica, «usa il browser di tutti i giorni,
 *  non una finestra anonima» (MESSAGGI-SEGNALA: non dice piu' che l'invito si lega al browser). */
function notaDispositivo() {
  const nota = h("p", { class: "accesso-nota", id: "nota-accesso", hidden: true });
  chiediSfida().then((s) => { if (s.attivo) { nota.textContent = t("accesso_nota_finestra"); nota.hidden = false; } })
    .catch((e) => console.error(e.message));
  return nota;
}

// ------------------------------------------------------------------ pulsante «Segnala»
let regoleSegnala = null;

// MESSAGGI-SEGNALA (27/11/2026, decisione di France): il pulsante sta nella testata, accanto alla lingua, cosi' non copre
// mai la pagina (mappa, finestre della scheda, Officina, esercizi). testata() lo disegna a ogni ridisegno se le regole
// sono gia' arrivate; montaSegnala lo inserisce nella testata gia' disegnata la prima volta. Mai sulla pagina d'accesso.
function smontaSegnala() {
  regoleSegnala = null;
  document.getElementById("segnala-pulsante")?.remove();
}

function pulsanteSegnala() {
  if (!regoleSegnala) return null;
  return h("button", { class: "btn btn-fantasma segnala-pulsante", id: "segnala-pulsante", type: "button", title: t("segnala"), "aria-label": t("segnala"), onclick: apriSegnala },
    h("span", { class: "segnala-icona", "aria-hidden": "true", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V4h11l1 2h4v9h-7l-1-2H4"/></svg>' }),
    h("span", { class: "segnala-etichetta" }, t("segnala")));
}

async function montaSegnala() {
  smontaSegnala();
  const r = await fetch("/api/segnalazioni/regole", { credentials: "same-origin" });
  if (r.status === 404) return;  // segnalazioni spente in config (segnalazioni.attive): nessun pulsante
  if (!r.ok) { avvisa(`${t("errore")}: /api/segnalazioni/regole HTTP ${r.status}`, "male"); return; }
  regoleSegnala = await r.json();
  const lingue = document.querySelector(".testata > .lingue");
  if (lingue && !document.getElementById("segnala-pulsante")) lingue.before(pulsanteSegnala());
}

// campi di contesto che la shell sa leggere; la config del server (segnalazioni.contesto.campi_shell) dice quali mandare
const CONTESTO_SEGNALA = {
  livello: () => S.livello,
  vista: () => S.vista,
  pillola: () => S.pid,
  codice: () => (S.pid && spicchio(S.pid) ? spicchio(S.pid).spicchio.codice : null),
  scheda: () => (S.pid ? S.scheda : null),
  anello: () => (S.pid && spicchio(S.pid) ? spicchio(S.pid).anello.numero : null),
  lingua: () => S.lingua,
  finestra: () => `${window.innerWidth}x${window.innerHeight}`,
  ora_browser: () => new Date().toISOString(),
};

function contestoSegnala() {
  const contesto = {};
  for (const campo of regoleSegnala.contesto.campi_shell) {
    if (!(campo in CONTESTO_SEGNALA)) throw new Error(`campo di contesto «${campo}» dichiarato in config ma sconosciuto alla shell`);
    const valore = CONTESTO_SEGNALA[campo]();
    contesto[campo] = valore === undefined ? null : valore;
  }
  return contesto;
}

function blobInBase64(blob) {
  return new Promise((risolvi, rifiuta) => {
    const lettore = new FileReader();
    lettore.onload = () => risolvi(String(lettore.result).split(",", 2)[1]);
    lettore.onerror = () => rifiuta(lettore.error);
    lettore.readAsDataURL(blob);
  });
}

/** Riduce (lato lungo <= lato_massimo_px) e ricomprime l'immagine con le qualita' di config finche' non sta nel peso.
 *  Ricomprimere toglie anche i dati nascosti del file (es. la posizione di una foto). */
async function preparaImmagine(sorgente) {
  const reg = regoleSegnala.immagine;
  const bitmap = await createImageBitmap(sorgente);
  const scala = Math.min(1, reg.lato_massimo_px / Math.max(bitmap.width, bitmap.height));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(bitmap.width * scala));
  tela.height = Math.max(1, Math.round(bitmap.height * scala));
  tela.getContext("2d").drawImage(bitmap, 0, 0, tela.width, tela.height);
  if (typeof bitmap.close === "function") bitmap.close();
  for (const q of reg.qualita) {
    const blob = await new Promise((risolvi) => tela.toBlob(risolvi, reg.tipo_invio, q));
    if (blob && blob.size <= reg.byte_massimi) return { blob, tipo: reg.tipo_invio, larghezza: tela.width, altezza: tela.height };
  }
  return null;  // troppo pesante anche alla qualita' piu' bassa: lo dice chi chiama (segnala_errore_peso)
}

function apriSegnala() {
  const reg = regoleSegnala;
  let immagine = null;
  const stato = h("p", { class: "segnala-stato", id: "segnala-stato", role: "status" });
  const categoria = h("select", { id: "segnala-categoria" },
    ...reg.categorie.map((c) => h("option", { value: c }, t(`segnala_categoria_${c}`))));
  const contatore = h("small", { class: "segnala-contatore", id: "segnala-contatore" });
  const testo = h("textarea", { id: "segnala-testo", rows: "5", maxlength: String(reg.testo_caratteri_massimi), required: true,
    oninput: () => { contatore.textContent = t("segnala_caratteri", { usati: testo.value.length, massimo: reg.testo_caratteri_massimi }); } });
  contatore.textContent = t("segnala_caratteri", { usati: 0, massimo: reg.testo_caratteri_massimi });
  const anteprima = h("img", { class: "segnala-anteprima", id: "segnala-anteprima", alt: t("segnala_anteprima"), hidden: true });
  const togli = h("button", { class: "btn btn-fantasma", id: "segnala-togli", type: "button", hidden: true,
    onclick: () => mettiImmagine(null) }, icona("croce"), t("segnala_togli_schermata"));
  const file = h("input", { type: "file", id: "segnala-file", accept: reg.immagine.tipi_ammessi.join(","), hidden: true,
    onchange: () => { if (file.files && file.files[0]) usaSorgente(file.files[0]); file.value = ""; } });
  const allega = h("button", { class: "btn", id: "segnala-allega", type: "button", onclick: () => file.click() }, t("segnala_allega"));
  const puoCatturare = Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === "function");
  const cattura = puoCatturare ? h("button", { class: "btn", id: "segnala-cattura", type: "button", title: t("segnala_cattura_spiega"),
    onclick: () => catturaSchermo() }, t("segnala_cattura")) : null;
  const invia = h("button", { class: "btn btn-primario", id: "segnala-invia", type: "button", onclick: () => manda() }, t("segnala_invia"));

  function mettiImmagine(nuova) {
    if (anteprima.getAttribute("src")) URL.revokeObjectURL(anteprima.src);
    if (nuova) anteprima.src = URL.createObjectURL(nuova.blob); else anteprima.removeAttribute("src");
    immagine = nuova;
    anteprima.hidden = !nuova;
    togli.hidden = !nuova;
  }

  async function usaSorgente(sorgente) {
    stato.textContent = "";
    if (!sorgente || !String(sorgente.type || "").startsWith("image/")) { stato.textContent = t("segnala_errore_immagine"); return; }
    try {
      const pronta = await preparaImmagine(sorgente);
      if (!pronta) { stato.textContent = t("segnala_errore_peso"); return; }
      mettiImmagine(pronta);
    } catch (e) {
      console.error("schermata non leggibile:", e && e.message);
      stato.textContent = t("segnala_errore_immagine");
    }
  }

  async function catturaSchermo() {
    let flusso = null;
    finestra.nodo.style.visibility = "hidden";  // la finestra «Segnala» non deve finire nella schermata
    try {
      flusso = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false, preferCurrentTab: true });
      const video = h("video", { muted: true, playsinline: true });
      video.srcObject = flusso;
      await video.play();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const tela = document.createElement("canvas");
      tela.width = video.videoWidth;
      tela.height = video.videoHeight;
      tela.getContext("2d").drawImage(video, 0, 0);
      const grezza = await new Promise((r) => tela.toBlob(r, reg.immagine.tipo_invio, reg.immagine.qualita[0]));
      await usaSorgente(grezza);
    } catch (e) {
      console.error("cattura dello schermo:", e && e.message);
      stato.textContent = t("segnala_errore_cattura");
    } finally {
      if (flusso) flusso.getTracks().forEach((traccia) => traccia.stop());
      finestra.nodo.style.visibility = "";
    }
  }

  function incolla(ev) {
    const voce = [...((ev.clipboardData && ev.clipboardData.items) || [])].find((i) => i.kind === "file" && i.type.startsWith("image/"));
    if (!voce) return;  // testo incollato nella casella: lo gestisce il browser
    ev.preventDefault();
    usaSorgente(voce.getAsFile());
  }

  async function manda() {
    stato.textContent = "";
    const scritto = testo.value.trim();
    if (!scritto || scritto.length > reg.testo_caratteri_massimi) {
      stato.textContent = t("segnala_errore_testo", { massimo: reg.testo_caratteri_massimi });
      testo.focus();
      return;
    }
    let contesto;
    try { contesto = contestoSegnala(); } catch (e) { stato.textContent = e.message; console.error(e.message); return; }
    invia.disabled = true;
    stato.textContent = t("segnala_invio_in_corso");
    try {
      const corpo = { categoria: categoria.value, testo: scritto, contesto };
      if (immagine) corpo.immagine = { tipo: immagine.tipo, dati: await blobInBase64(immagine.blob) };
      const r = await api("POST", "/api/segnalazioni", corpo);
      if (r.ok) { finestra.chiudi(); avvisa(t("segnala_grazie"), "ok"); return; }
      const codici = {
        segnalazioni_quota: () => t("segnala_errore_quota", { massimo: r.dati.massimo }),
        segnalazioni_spazio_pieno: () => t("segnala_errore_spazio"),
        segnalazione_testo: () => t("segnala_errore_testo", { massimo: reg.testo_caratteri_massimi }),
        segnalazione_immagine: () => t("segnala_errore_immagine"),
        segnalazione_troppo_grande: () => t("segnala_errore_peso"),
      };
      stato.textContent = codici[r.dati.errore] ? codici[r.dati.errore]() : testoErrore(r);
    } finally {
      invia.disabled = false;
    }
  }

  const finestra = modale(t("segnala_titolo"),
    h("div", { class: "segnala", id: "segnala-finestra" },
      h("p", { class: "segnala-spiega" }, t("segnala_spiega")),
      h("label", { for: "segnala-categoria" }, t("segnala_categoria")), categoria,
      h("label", { for: "segnala-testo" }, t("segnala_testo")), testo, contatore,
      h("fieldset", { class: "segnala-schermata" },
        h("legend", {}, t("segnala_schermata")),
        h("p", { class: "segnala-incolla" }, t("segnala_incolla")),
        h("div", { class: "segnala-azioni" }, allega, cattura, file),
        cattura ? h("small", {}, t("segnala_cattura_spiega")) : null,
        anteprima, togli),
      stato,
      h("div", { class: "segnala-azioni segnala-fondo" }, invia)));
  finestra.nodo.addEventListener("paste", incolla);
  const chiudiPrima = finestra.chiudi;
  finestra.chiudi = () => { mettiImmagine(null); chiudiPrima(); };
  testo.focus();
  return finestra;
}
/* DISPOSITIVO-SEGNALAZIONI fine -------------------------------------------------------------------------------- */

// ------------------------------------------------------------------ avvio

(async function inizio() {
  const preferita = leggiLinguaSalvata();
  const r0 = await fetch("/api/lingue");
  const base = await r0.json();
  const lingua = preferita && base.lingue.includes(preferita) ? preferita : base.predefinita;
  await caricaInterfaccia(lingua);
  const r = await fetch(conLingua("/api/stato"), { credentials: "same-origin" });
  if (r.status === 401) { mostraAccesso((await r.json().catch(() => ({}))).errore); return; }
  await avvia();
})();
