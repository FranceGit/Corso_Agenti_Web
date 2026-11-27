// Collaudo dell'Officina (livello 2) in un browser simulato (jsdom) contro il server VERO.
// Uso: node esercizi/collaudo/flusso_officina.mjs http://127.0.0.1:8799  (server: esercizi/collaudo/server_collaudo.py)
// jsdom non fa parte del progetto: si indica dove trovarlo con JSDOM_DIR (cartella che contiene node_modules/jsdom).
// La shell e i moduli sono scaricati dal server come li scarica il browser (con il cookie di sessione); gli
// import() dinamici della shell passano dallo stesso fetch con cookie.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
// attese strutturali lette dai dati (config -> corso dell'Officina), non scritte qui: unita' e pillole del corso vero
const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const CONFIG = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "piattaforma.json"), "utf8"));
const CORSO_L2 = JSON.parse(fs.readFileSync(path.join(RADICE, CONFIG.officina.file_corso), "utf8"));
const N_UNITA = CORSO_L2.moduli.length;
const N_PILLOLE = CORSO_L2.moduli.reduce((s, m) => s + m.pillole.length, 0);
// esercizi dell'Officina: uno per unita' (config officina.esercizi_per_unita); quelli del livello 1 dal file del laboratorio
const numeriInOrdine = (numeri, origine) => {
  if (!numeri.length || !numeri.every(Number.isInteger)) throw new Error(`${origine}: elenco di numeri d'esercizio vuoto o non intero`);
  return [...numeri].sort((a, b) => a - b);
};
// PILOTA: un'unita' con esercizio null (O0 «Il banco di lavoro») non ha esercizio numerato: resta fuori da questo elenco
const ESERCIZI_L2 = numeriInOrdine(Object.entries(CONFIG.officina.esercizi_per_unita).filter(([k, n]) => !k.startsWith("_") && n !== null).map(([, n]) => n), "config/piattaforma.json officina.esercizi_per_unita");
const ESERCIZI_L1 = numeriInOrdine(JSON.parse(fs.readFileSync(path.join(RADICE, CONFIG.esercizi.file_laboratorio), "utf8")).esercizi.attivi.map((e) => e.numero), CONFIG.esercizi.file_laboratorio);
const [PRIMO_L2, ULTIMO_L2] = [ESERCIZI_L2[0], ESERCIZI_L2[ESERCIZI_L2.length - 1]];
// OFFICINA-V3 (cornice, briefing, ponte, chiusura d'unita'): attese ricavate dai file, mai scritte qui
const CORNICE = JSON.parse(fs.readFileSync(path.join(RADICE, CONFIG.officina.file_cornice), "utf8"));
const INTERFACCIA = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "interfaccia.json"), "utf8"));
const testo = (chiave, lingua, valori = {}) => INTERFACCIA[chiave][lingua].replace(/\{(\w+)\}/g, (_, k) => String(valori[k]));
const DURATA_L2 = CORSO_L2.moduli.reduce((s, m) => s + m.pillole.reduce((x, p) => x + p.durata_min, 0), 0);
const PILLOLE_DI = Object.fromEntries(CORSO_L2.moduli.map((m) => [m.id, m.pillole]));
const UNITA_DI = Object.fromEntries(CORSO_L2.moduli.flatMap((m) => m.pillole.map((p) => [p.id, m.id])));
const UNITA_FINALE = CONFIG.officina.unita_progetto_finale;
// tappe del progetto finale: le pillole dell'unita' finale con prerequisiti in altre unita' (LOTTO 3: le schede di tappa di O10);
// ogni unita' contribuisce alla prima tappa che la cita nei prerequisiti
const TAPPE = PILLOLE_DI[UNITA_FINALE].filter((p) => p.prerequisiti.some((pre) => UNITA_DI[pre] !== UNITA_FINALE));
const TAPPA_DI = {};
TAPPE.forEach((p, i) => { for (const pre of p.prerequisiti) { const u = UNITA_DI[pre]; if (u !== UNITA_FINALE && !(u in TAPPA_DI)) TAPPA_DI[u] = i + 1; } });
const CONCETTI_DI = (u) => [...new Set(PILLOLE_DI[u].flatMap((p) => p.concetti))];
const ESERCIZIO_DI = (u) => CONFIG.officina.esercizi_per_unita[u];
const PRIMA_UNITA = CORSO_L2.moduli[0].id;
// PILOTA: la prima unita' puo' non avere esercizio (O0); le prove del ponte verso l'esercizio usano la prima che ce l'ha
const PRIMA_CON_ESERCIZIO = CORSO_L2.moduli.find((m) => ESERCIZIO_DI(m.id) !== null).id;
// PILOTA-CHIUSURA: nelle unita' di presentazione.ponte_esercizio.unita_solo_approfondimenti il ponte della pillola sta
// solo sulle pillole bonus; le pillole di nucleo con esercizio guidato hanno il rimando a quello (se rimando_guidato)
const PONTE_CFG = CONFIG.presentazione.ponte_esercizio;
const FASCIA_DI = (p) => p.fascia || CONFIG.percorso.fascia_predefinita;
const CON_PONTE = (u, p) => !PONTE_CFG.unita_solo_approfondimenti.includes(u) || FASCIA_DI(p) === "bonus";
const PILLOLA_PONTE = PILLOLE_DI[PRIMA_CON_ESERCIZIO].find((p) => CON_PONTE(PRIMA_CON_ESERCIZIO, p));
if (!PILLOLA_PONTE) throw new Error(`${PRIMA_CON_ESERCIZIO}: nessuna pillola con il ponte verso l'esercizio`);
// V4-REGOLE (A.3.2): sblocco per prerequisiti dell'Officina, ricavato dai dati e dall'override di config (mai scritto qui).
// Uno studente nuovo ha aperte le pillole senza prerequisiti; un'unita' e' aperta se lo e' una sua pillola; le unita' di
// percorso.moduli_aperti_dopo_tutti (override) aspettano anche tutte le altre.
const OVERRIDE_PERCORSO = CONFIG.officina.override_config.percorso;
const MODULI_DOPO_TUTTI = OVERRIDE_PERCORSO.moduli_aperti_dopo_tutti;
const apertaDa = (p, superate) => p.prerequisiti.every((x) => superate.has(x))
  && (!MODULI_DOPO_TUTTI.includes(UNITA_DI[p.id]) || CORSO_L2.moduli.filter((m) => !MODULI_DOPO_TUTTI.includes(m.id)).every((m) => m.pillole.every((q) => superate.has(q.id))));
const unitaAperte = (superate) => CORSO_L2.moduli.filter((m) => m.pillole.some((p) => apertaDa(p, superate))).map((m) => m.id);
// V5 (A9): codice VISIBILE delle pillole (campo codice_visibile dei dati, regola percorso.codice_visibile); la barra
// laterale lo mostra nella .sigla e tiene l'id interno in data-pillola
const CODICE_DI = (pid, l = "it") => CORSO_L2.moduli.flatMap((m) => m.pillole).find((p) => p.id === pid).codice_visibile[l];
const vocePillola = (pid) => $$(".laterale .voce").find((x) => x.dataset.pillola === pid);
const UNITA_PONTE = UNITA_DI["PO2.2"];  // la pillola del gancio d'esempio del piano (PO2.2, unita' O2)
const ganciDi = (pid, l) => CORNICE.unita.flatMap((u) => u.pillole).find((p) => p.id === pid).gancio[l];
const [PRIMO_L1, ULTIMO_L1] = [ESERCIZI_L1[0], ESERCIZI_L1[ESERCIZI_L1.length - 1]];
// NON ricavati dai dati: i conteggi per esercizio (file, voci di materiale, scelte, tappe degli esercizi 8, 13-16) stanno
// nelle classi Python del catalogo (FILE, MATERIALE, TAPPE in esercizi/catalogo/eNN_*.py), non in un file di dati leggibile da qui.

const BASE = process.argv[2] || "http://127.0.0.1:8799";
const require = createRequire((process.env.JSDOM_DIR || process.cwd()) + "/");
const { JSDOM, VirtualConsole } = require("jsdom");

const fetchNativo = globalThis.fetch;
let cookie = "";
const errori = [];
const passi = [];
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchConCookie(url, opzioni = {}) {
  const assoluto = new URL(url, BASE).href;
  const headers = new Headers(opzioni.headers || {});
  if (cookie) headers.set("cookie", cookie);
  const r = await fetchNativo(assoluto, { ...opzioni, headers });
  if (process.env.COLLAUDO_DIRETTO || (r.status >= 400 && !url.endsWith("/api/stato?lingua=it"))) console.log("  fetch", opzioni.method || "GET", url, r.status);
  const nuovi = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
  for (const c of nuovi) {
    const [coppia] = c.split(";");
    cookie = coppia.endsWith("=") || /max-age=0|expires=Thu, 01 Jan 1970/i.test(c) ? "" : coppia;
  }
  return r;
}

async function importa(url) {
  const r = await fetchConCookie(url);
  if (!r.ok) throw new Error(`import ${url}: HTTP ${r.status}`);
  const sorgente = (await r.text()).replaceAll("import(", "globalThis.__importa(");
  return import("data:text/javascript;base64," + Buffer.from(sorgente).toString("base64"));
}

function controlla(cond, descrizione) {
  passi.push(`${cond ? "OK " : "NO "} ${descrizione}`);
  if (process.env.COLLAUDO_DIRETTO) console.log(passi[passi.length - 1]);
  if (!cond) errori.push(descrizione);
}

async function aspetta(cond, descrizione, ms = 4000) {
  const fine = Date.now() + ms;
  while (Date.now() < fine) {
    try { if (cond()) { controlla(true, descrizione); return true; } } catch (e) { /* non ancora */ }
    await pausa(40);
  }
  controlla(false, descrizione);
  return false;
}

const vc = new VirtualConsole();
vc.on("error", (...a) => errori.push("console.error: " + a.join(" ")));
vc.on("jsdomError", (e) => errori.push("jsdom: " + e.message));
const html = await (await fetchConCookie("/")).text();
const dom = new JSDOM(html, { url: BASE, pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window;
w.Element.prototype.scrollIntoView = function () {};
w.confirm = () => true;
// OFFICINA-V3: le lezioni si aprono (testata della pillola): stessi sostituti di tests_js/misura_testi.mjs parte 3; meno moto
// richiesto, cosi' i coriandoli (canvas, assente in jsdom) non partono
w.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
w.Element.prototype.animate = function () { return { cancel() {}, finished: Promise.resolve(), onfinish: null }; };
w.Element.prototype.getAnimations = function () { return []; };
w.SVGElement.prototype.getTotalLength = function () { return 100; };
w.SVGElement.prototype.getPointAtLength = function (d) { return { x: d, y: d }; };
w.SVGElement.prototype.getBBox = function () { return { x: 0, y: 0, width: 10, height: 10 }; };
w.HTMLCanvasElement.prototype.getContext = function () { return null; };
w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
for (const k of ["window", "document", "Node", "HTMLElement", "Event", "localStorage", "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle", "SVGElement", "Element", "MouseEvent", "KeyboardEvent", "CustomEvent", "ResizeObserver", "MutationObserver", "NodeFilter", "HTMLInputElement", "HTMLSelectElement"]) {
  globalThis[k] = k === "window" ? w : (typeof w[k] === "function" && /^[a-z]/.test(k) ? w[k].bind(w) : w[k]);
}
globalThis.fetch = fetchConCookie;
w.fetch = fetchConCookie;
globalThis.__importa = importa;
const d = w.document;
// V4 FIX-FINALI (F2.1 del collaudo finale): jsdom non scorre; lo scorrimento della pagina si simula su documentElement
// (lo stesso elemento che la shell riporta a 0) per vedere se un cambio di livello o di vista riparte dall'alto
let scorrimentoPagina = 0;
Object.defineProperty(d.documentElement, "scrollTop", { configurable: true, get: () => scorrimentoPagina, set: (v) => { scorrimentoPagina = Number(v); } });
const $ = (s) => d.querySelector(s);
const $$ = (s) => [...d.querySelectorAll(s)];

// una scelta e' salvata quando il server ha risposto e l'area e' stata ridisegnata (nuovo elemento, gia' spuntato)
async function scegliEAttendi(sid, valore) {
  const sel = `fieldset[data-scelta="${sid}"] input[value="${valore}"]`;
  const r = $(sel);
  r.checked = true;
  r.dispatchEvent(new w.Event("change", { bubbles: true }));
  await aspetta(() => $(sel) !== r && $(sel).checked, `scelta ${sid} salvata dal server`, 6000);
}
// V5 (A9): la testata mostra il codice visibile; l'id interno della pillola aperta sta in data-pillola
const S_pid = () => $("#principale .pillola-testa .sopratitolo")?.dataset.pillola || "";
const vai = (sel) => { const el = $(sel); if (!el) throw new Error(`manca ${sel}`); el.click(); };
// V5: esercizio 8 su campagne-crm (replies.py): la correzione mette prima «not interested» e normalizza l'etichetta
const SEGNO_FIX = "label = label.strip().lower()";
const CLASSIFICATORE_FIX = (testo) => {
  const vecchio = '    if "interested" in label:\n        return "interested"\n    elif "not interested" in label:\n        return "not interested"';
  if (!testo.includes(vecchio)) throw new Error("replies.py di partenza diverso dall'atteso: aggiorna il collaudo");
  return testo.replace(vecchio, `    ${SEGNO_FIX}\n    if "not interested" in label:\n        return "not interested"\n    elif "interested" in label:\n        return "interested"`);
};

// jsdom non scarica i fogli di stile: app.css (servito dal server) va nella pagina a mano, perche' la shell legge da li'
// le sue misure (custom property di :root) e si ferma con un errore esplicito se mancano
const stile = d.createElement("style");
stile.textContent = await (await fetchConCookie("/shell/app.css")).text();
d.head.append(stile);
await importa("/shell/app.js");

try {
// ---------------------------------------------------------------- accesso
await aspetta(() => $("#email"), "pagina di accesso");
$("#email").value = "officina@esempio.it";
$("#codice").value = "DEMO-AGENTI";
$("form").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
await aspetta(() => $("#voce-livello-2"), "dopo gli 8 moduli c'e' la voce del livello 2 (Officina)");
const gruppi = $$(".laterale .gruppo-anello");
controlla(gruppi[gruppi.length - 1].classList.contains("gruppo-livelli"), "la voce dell'Officina sta dopo tutti i gruppi del livello 1");
controlla(!$("#voce-livello-2").disabled && $("#voce-livello-2").textContent.includes("aperta per il collaudo"), "in alpha l'Officina e' aperta e lo dichiara");

// ---------------------------------------------------------------- passaggio al livello 2
d.documentElement.scrollTop = 600;  // pagina del livello 1 scorsa in basso (F2.1)
vai("#voce-livello-2");
await aspetta(() => $("#voce-livello-1") && $(".sottotitolo")?.textContent.startsWith("Officina"), "livello 2: testata con il titolo dell'Officina", 10000);
controlla(d.documentElement.scrollTop === 0, "(F2.1) cambio di livello: la pagina riparte dall'alto");
controlla($$(".laterale .gruppo-anello:not(.gruppo-livelli)").length === N_UNITA, `livello 2: ${N_UNITA} anelli, uno per unita'`);
controlla($$(".laterale .voce[data-pillola]").every((b) => b.querySelector(".sigla").textContent === CODICE_DI(b.dataset.pillola) && /^O\d+ · /.test(b.querySelector(".sigla").textContent)), "(V5 A9) livello 2: ogni pillola mostra il suo codice visibile (O1 · 3, O1 · Approfondimento A), mai l'id PO…");
controlla($$(".laterale .gruppo-approfondimenti").length === CORSO_L2.moduli.filter((m) => m.pillole.some((p) => FASCIA_DI(p) === "bonus")).length
  && $$(".laterale .gruppo-approfondimenti").every((h4) => h4.textContent === testo("approfondimenti_gruppo", "it") && [...h4.parentElement.querySelectorAll(".voce[data-pillola]")].findIndex((b) => b.classList.contains("bonus")) === [...h4.parentElement.querySelectorAll(".voce[data-pillola]")].filter((b) => !b.classList.contains("bonus")).length
    && h4.nextElementSibling.classList.contains("bonus")), "(V5 A9) barra laterale: approfondimenti dopo il nucleo, sotto «Approfondimenti (facoltativi)»");
controlla($$(".laterale .voce.in_preparazione").length === 0 && $$(".laterale .voce[data-pillola]").filter((b) => /^O\d+ · /.test(b.querySelector(".sigla").textContent)).length === N_PILLOLE, `livello 2: ${N_PILLOLE} spicchi, nessuno in preparazione (lezioni e domande del cantiere contenuti)`);

// ---------------------------------------------------------------- OFFICINA-V3: briefing d'ingresso (prima e seconda entrata)
await aspetta(() => $("#briefing") && $$("#briefing-unita li").length === N_UNITA, `(a) prima entrata: briefing con le ${N_UNITA} unita'`);
controlla($("#briefing-durata")?.textContent.includes(testo("briefing_durata", "it", { minuti: DURATA_L2, unita: N_UNITA, pillole: N_PILLOLE })),
  `(a) briefing: durata calcolata dai dati (${DURATA_L2} minuti, ${N_UNITA} unita', ${N_PILLOLE} pillole)`);
controlla($$("#briefing-unita li").map((li) => li.dataset.unita).join(",") === CORNICE.unita.map((u) => u.id).join(",")
  && $$("#briefing-unita .briefing-unita-esercizio").map((x) => x.textContent).join("|") === CORNICE.unita.filter((u) => ESERCIZIO_DI(u.id) !== null).map((u) => testo("esercizio_n", "it", { n: ESERCIZIO_DI(u.id) })).join("|"),
  "(a) briefing: unita' nell'ordine della cornice, ciascuna con il suo esercizio");
controlla($$("#briefing-progetto li").length === TAPPE.length && $("#briefing").textContent.includes(CORNICE.livello.promessa.it),
  `(a) briefing: promessa del livello e ${TAPPE.length} tappe del progetto finale`);
controlla($("#briefing-inizia")?.textContent.includes(testo("briefing_inizia", "it", { unita: PRIMA_UNITA })), `(a) briefing: pulsante «Inizia da ${PRIMA_UNITA}»`);
// V4-REGOLE (A.3.2): nel briefing le unita' chiuse dicono che lo sono e perche'
controlla(OVERRIDE_PERCORSO.politica_sblocco === "prerequisiti" && MODULI_DOPO_TUTTI.includes(UNITA_FINALE), "(h) config: Officina con sblocco per prerequisiti e progetto finale dopo le altre unita'");
controlla($$("#briefing-unita li").filter((li) => li.querySelector(".briefing-chiusa")).map((li) => li.dataset.unita).join(",")
  === CORSO_L2.moduli.map((m) => m.id).filter((u) => !unitaAperte(new Set()).includes(u)).join(","), `(h) briefing: chiuse tutte le unita' tranne ${unitaAperte(new Set()).join(", ")}`);
controlla($(`#briefing-unita li[data-unita="${UNITA_FINALE}"] .briefing-chiusa`)?.textContent.includes(testo("si_apre_dopo_unita", "it", { unita: CORSO_L2.moduli.filter((m) => m.id !== UNITA_FINALE).map((m) => m.id).join(", ") })),
  `(h) briefing: ${UNITA_FINALE} «si apre dopo il completamento di» tutte le altre unita'`);
controlla(d.activeElement && d.activeElement.id === "briefing-titolo", "(a) briefing: il focus e' sul titolo della vista");
d.documentElement.scrollTop = 600;  // briefing letto fino in fondo (F2.1)
vai("#briefing-mappa");
await aspetta(() => !$("#briefing") && $(".legenda-anelli.con-cornice"), "(a) «Vai alla mappa» chiude il briefing");
controlla(d.documentElement.scrollTop === 0, "(F2.1) dal briefing alla mappa: la mappa si apre in cima, col riquadro consigliato intero");
vai("#voce-livello-1");
await aspetta(() => $("#voce-livello-2") && !$(".legenda-anelli.con-cornice"), "(b) di nuovo al livello 1: niente cornice sulla mappa");
vai("#voce-livello-2");
await aspetta(() => $("#voce-livello-1") && $(".legenda-anelli.con-cornice"), "(b) seconda entrata nell'Officina: subito la mappa", 10000);
controlla(!$("#briefing"), "(b) seconda entrata: il briefing non c'e'");
vai("#voce-briefing");
await aspetta(() => $("#briefing") && $$("#briefing-unita li").length === N_UNITA, "(b) «Come funziona l'Officina» riapre il briefing");
vai("#briefing-mappa");

// ---------------------------------------------------------------- OFFICINA-V3: cornice nella legenda della mappa
await aspetta(() => $$(".voce-cornice-promessa").length === N_UNITA, `(c) legenda: ${N_UNITA} promesse`);
controlla($$(".voce-cornice-promessa").map((x) => x.textContent).join("|") === CORNICE.unita.map((u) => u.promessa.it).join("|"), "(c) legenda: le promesse sono quelle della cornice, in ordine");
await aspetta(() => $$(".voce-cornice .distintivo-esercizio").map((x) => x.textContent).join("|") === ESERCIZI_L2.map((n) => testo("esercizio_n", "it", { n })).join("|"),
  `(c) legenda: distintivi «Esercizio ${PRIMO_L2}…${ULTIMO_L2}»`);
vai(`.voce-cornice[data-unita="${UNITA_PONTE}"]`);
await aspetta(() => $(".modale .cornice-riquadro"), `(c) clic sulla legenda: riquadro dell'unita' ${UNITA_PONTE}`);
const unitaPonte = CORNICE.unita.find((u) => u.id === UNITA_PONTE);
controlla([unitaPonte.promessa.it, unitaPonte.gancio.it, unitaPonte.consegna.it, unitaPonte.pezzo_progetto.it].every((x) => $(".modale").textContent.includes(x)) && $("#riquadro-ponte"),
  "(c) riquadro: promessa, gancio, consegna, pezzo del progetto e pulsante dell'esercizio");
$(".modale-testa button").click();

// ---------------------------------------------------------------- OFFICINA-V3: testata della pillola e ponte verso l'esercizio
const apriVoce = (pid) => { const b = vocePillola(pid); if (!b) throw new Error(`voce ${pid} assente`); b.click(); };
apriVoce("PO2.2");
await aspetta(() => $("#gancio-pillola") && $("#ponte-pillola") && $("#area-scheda .narrazione h2"), "(d) PO2.2: testata con gancio e pulsante dell'esercizio, lezione montata", 10000);
controlla($("#gancio-pillola").textContent === ganciDi("PO2.2", "it"), "(d) PO2.2: il gancio e' quello della cornice");
controlla($("#principale .pillola-testa .sopratitolo").textContent.startsWith(`${CODICE_DI("PO2.2")} · `), `(V5 A9) testata della pillola: codice visibile «${CODICE_DI("PO2.2")}», non l'id`);
controlla($("#ponte-pillola").textContent.includes(testo("ponte_esercizio", "it", { n: ESERCIZIO_DI(UNITA_PONTE) })), `(d) PO2.2: «Mettilo in pratica: Esercizio ${ESERCIZIO_DI(UNITA_PONTE)}»`);
controlla($$(".aula > .targa").length === 4, "(d) PO2.2: le quattro finestre della lezione restano numerate");
vai("#ponte-pillola");
await aspetta(() => $(`[data-scheda="${ESERCIZIO_DI(UNITA_PONTE)}"]`), `(d) il pulsante apre direttamente la scheda dell'esercizio ${ESERCIZIO_DI(UNITA_PONTE)}`, 8000);

// ---------------------------------------------------------------- OFFICINA-V3: chiusura d'unita' (strumento alpha «Assumi superato»)
for (const p of PILLOLE_DI[PRIMA_UNITA]) {
  apriVoce(p.id);
  await aspetta(() => $("#assumi-superato") && !$("#assumi-superato").disabled && S_pid() === p.id, `(e) ${p.id}: «Assumi superato» disponibile`, 10000);
  vai("#assumi-superato");
  await aspetta(() => $("#conferma-assumi"), `(e) ${p.id}: conferma`);
  vai("#conferma-assumi");
  await aspetta(() => [...d.querySelectorAll("#avvisi .avviso")].some((a) => a.textContent.includes(p.id)), `(e) ${p.id} superato`, 8000);
  // la shell apre da sola lo spicchio successivo (o la chiusura d'unita'): si aspetta che abbia finito prima del clic dopo
  await aspetta(() => $("#chiusura-unita") || $("#principale .legenda-anelli") || (S_pid() && S_pid() !== p.id && $("#area-scheda")), `(e) dopo ${p.id} la shell ha aperto la vista successiva`, 10000);
}
await aspetta(() => $(`#chiusura-unita[data-unita="${PRIMA_UNITA}"]`), `(e) scheda di chiusura dell'unita' ${PRIMA_UNITA}`, 10000);
// V4-REGOLE (A.3.2): superate le pillole della prima unita' si aprono quelle che le richiedono; la prossima unita' e' aperta
const superatePrima = new Set(PILLOLE_DI[PRIMA_UNITA].map((p) => p.id));
const secondaUnita = CORSO_L2.moduli[1].id;
controlla(unitaAperte(superatePrima).includes(secondaUnita) && $("#chiusura-prossima") && !$("#chiusura-prossima-chiusa"), `(h) chiusura di ${PRIMA_UNITA}: ${secondaUnita} aperta, pulsante «Apri ${secondaUnita}» senza motivo di chiusura`);
const pilloleAperteOra = CORSO_L2.moduli.flatMap((m) => m.pillole).filter((p) => apertaDa(p, superatePrima)).map((p) => p.id);
controlla(pilloleAperteOra.every((pid) => { const b = vocePillola(pid); return b && !b.classList.contains("chiusa"); })
  && $$(".laterale .voce.chiusa").length === N_PILLOLE - pilloleAperteOra.length,
  `(h) barra laterale: dopo ${PRIMA_UNITA} aperte ${pilloleAperteOra.join(", ")}, le altre chiuse con il motivo`);
controlla($$("#chiusura-concetti li").map((x) => x.dataset.concetto).join(",") === CONCETTI_DI(PRIMA_UNITA).join(","), `(e) chiusura: concetti ${CONCETTI_DI(PRIMA_UNITA).join(", ")}`);
if (ESERCIZIO_DI(PRIMA_UNITA) === null) {
  // PILOTA: unita' senza esercizio (O0): niente pezzo del progetto e niente ponte verso un esercizio, ma la prossima unita' si'
  controlla(!$("#chiusura-pezzo") && !$("#ponte-chiusura") && $("#chiusura-prossima"), `(e) chiusura di ${PRIMA_UNITA} (senza esercizio): nessun pezzo, nessun ponte, pulsante della prossima unita'`);
} else {
  controlla($("#chiusura-pezzo")?.textContent.includes(testo("unita_pezzo", "it", { tappa: TAPPA_DI[PRIMA_UNITA] })), `(e) chiusura: pezzo guadagnato per la tappa ${TAPPA_DI[PRIMA_UNITA]}`);
  controlla($("#ponte-chiusura")?.textContent.includes(testo("ponte_esercizio", "it", { n: ESERCIZIO_DI(PRIMA_UNITA) })) && $("#chiusura-prossima"), "(e) chiusura: esercizio dell'unita' e pulsante della prossima unita'");
}
controlla($("#chiusura-unita h1").textContent === testo("unita_completata", "it", { unita: PRIMA_UNITA }), "(e) chiusura: titolo «Unita' completata»");
controlla(d.activeElement && d.activeElement.id === "chiusura-titolo", "(e) chiusura: il focus e' sul titolo della vista");
// con «Assumi superato» non ci sono risposte: ogni concetto dice a vista «non ancora allenato», la barra e' una progressbar a 0
controlla($$("#chiusura-concetti li").every((li) => li.querySelector(".chiusura-concetto-valore")?.textContent === testo("unita_concetto_non_allenato", "it")
  && li.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow") === "0"
  && li.querySelector('[role="progressbar"]')?.getAttribute("aria-valuetext") === testo("unita_concetto_non_allenato", "it")),
  "(e) chiusura: accanto a ogni barra il testo visibile «non ancora allenato» e gli attributi della progressbar");
// (f) in inglese gli stessi elementi (chiusura ridisegnata nella lingua nuova, poi mappa, briefing, testata)
$$(".lingue button").find((b) => b.textContent === "EN").click();
await aspetta(() => $("#chiusura-unita h1")?.textContent === testo("unita_completata", "en", { unita: PRIMA_UNITA }), "(f) [en] chiusura in inglese", 8000);
controlla((ESERCIZIO_DI(PRIMA_UNITA) === null ? !$("#chiusura-pezzo") : $("#chiusura-pezzo")?.textContent.includes(testo("unita_pezzo", "en", { tappa: TAPPA_DI[PRIMA_UNITA] })))
  && $("#chiusura-unita").textContent.includes(CORNICE.unita[0].promessa.en), "(f) [en] chiusura: pezzo (se l'unita' ha un esercizio) e promessa in inglese");
vai("#chiusura-mappa");
await aspetta(() => $$(".voce-cornice-promessa").map((x) => x.textContent).join("|") === CORNICE.unita.map((u) => u.promessa.en).join("|"), "(f) [en] legenda con le promesse inglesi");
controlla($$(".voce-cornice .distintivo-esercizio")[0].textContent === testo("esercizio_n", "en", { n: PRIMO_L2 }), "(f) [en] distintivo «Exercise»");
// COLORI-RISERVA (France, 27/11/2026): ogni spicchio superato ha il colore pieno del suo stato e la spunta (segno non cromatico)
controlla($$(".mappa-svg path.spicchio.superato").length === PILLOLE_DI[PRIMA_UNITA].length
  && $$(".mappa-svg path.spicchio.superato").every((x) => x.getAttribute("fill") === "url(#g-superato)")
  && $$(".mappa-svg .spunta-superato").length === PILLOLE_DI[PRIMA_UNITA].length,
  `(f) mappa: ${PILLOLE_DI[PRIMA_UNITA].length} spicchi superati di ${PRIMA_UNITA}, ognuno con la spunta`);
vai("#voce-briefing");
await aspetta(() => $("#briefing")?.textContent.includes(CORNICE.livello.promessa.en) && $("#briefing-durata").textContent.includes(testo("briefing_durata", "en", { minuti: DURATA_L2, unita: N_UNITA, pillole: N_PILLOLE })), "(f) [en] briefing in inglese");
apriVoce("PO2.2");
await aspetta(() => $("#gancio-pillola")?.textContent === ganciDi("PO2.2", "en") && $("#ponte-pillola")?.textContent.includes(testo("ponte_esercizio", "en", { n: ESERCIZIO_DI(UNITA_PONTE) })), "(f) [en] PO2.2: gancio e pulsante in inglese", 10000);
$$(".lingue button").find((b) => b.textContent === "IT").click();
await aspetta(() => $("#gancio-pillola")?.textContent === ganciDi("PO2.2", "it"), "di nuovo in italiano", 10000);

// ---------------------------------------------------------------- V4-REGOLE: unita' chiuse in mappa e barra, alpha, errore senza numero
vai(".btn-missioni + .btn");  // «Torna alla mappa» dalla testata della pillola
await aspetta(() => $(".legenda-anelli.con-cornice") && $$(".voce-cornice-promessa").length === N_UNITA, "(h) di nuovo sulla mappa");
const aperteLegenda = unitaAperte(superatePrima);
controlla($$(".legenda-anelli li").filter((li) => li.dataset.chiusa === "si").map((li) => li.querySelector(".voce-cornice")?.dataset.unita).join(",")
  === CORSO_L2.moduli.map((m) => m.id).filter((u) => !aperteLegenda.includes(u)).join(","), `(h) legenda: lucchetto e motivo sulle unita' chiuse (aperte: ${aperteLegenda.join(", ")})`);
const motivoFinale = $(`.voce-cornice[data-unita="${UNITA_FINALE}"] .voce-cornice-motivo`)?.textContent || "";
controlla(motivoFinale.startsWith(testo("si_apre_dopo", "it", { elenco: "" }).trim()) && motivoFinale.includes(UNITA_FINALE === "O10" ? "O9" : CORSO_L2.moduli[CORSO_L2.moduli.length - 2].id),
  `(h) legenda: ${UNITA_FINALE} «Si apre dopo …» le unita' precedenti`);
controlla($$(".legenda-anelli .voce-cornice-promessa").length === N_UNITA, "(h) legenda: la promessa resta anche sulle unita' chiuse");
const pathChiusi = $$(".mappa-svg path.spicchio").filter((x) => x.getAttribute("opacity") === "0.35");
controlla(pathChiusi.length === N_PILLOLE - pilloleAperteOra.length && pathChiusi.every((x) => x.getAttribute("aria-label").includes(testo("pillola_chiusa", "it"))),
  "(h) mappa: spicchi chiusi spenti, con «chiusa — Si apre dopo …» nell'etichetta");
// (i) V4 INTEGRAZIONE-2: una sola prossima unita' consigliata (percorso.consigliata), la prima pillola aperta e non superata
// in ordine O1 -> O10, evidenziata sulla mappa: riquadro sopra la legenda, spicchio e voce della legenda marcati
controlla(OVERRIDE_PERCORSO.consigliata && OVERRIDE_PERCORSO.consigliata.attiva === true, "(i) config: prossima unita' consigliata accesa nell'Officina");
const consigliataAttesa = CORSO_L2.moduli.flatMap((m) => m.pillole.map((p) => ({ p, m }))).find(({ p }) => apertaDa(p, superatePrima) && !superatePrima.has(p.id));
controlla($("#consigliata")?.dataset.pillola === consigliataAttesa.p.id && $("#consigliata").dataset.unita === consigliataAttesa.m.id
  && $("#consigliata").textContent.includes(testo("consigliata_titolo", "it")), `(i) mappa: riquadro «Prossima unita' consigliata» = ${consigliataAttesa.m.id} da ${consigliataAttesa.p.id}`);
controlla($$(".mappa-svg path.spicchio.consigliata").length === 1 && $(".mappa-svg path.spicchio.consigliata").getAttribute("aria-label").startsWith(`${CODICE_DI(consigliataAttesa.p.id)} `)
  && $(".mappa-svg path.spicchio.consigliata").getAttribute("aria-label").endsWith(testo("consigliata_distintivo", "it")), "(i) mappa: un solo spicchio marcato, quello della pillola consigliata");
controlla($$(".mappa-svg .separatore-approfondimenti").length === CORSO_L2.moduli.filter((m) => m.pillole.some((p) => FASCIA_DI(p) === "bonus") && m.pillole.some((p) => FASCIA_DI(p) !== "bonus")).length,
  "(V5 A9) mappa: un tratto al confine fra nucleo e approfondimenti in ogni anello che li ha");
controlla($$(".legenda-anelli li.consigliata").length === 1 && $(".legenda-anelli li.consigliata .voce-cornice")?.dataset.unita === consigliataAttesa.m.id
  && $(".legenda-anelli li.consigliata .distintivo-consigliata")?.textContent === testo("consigliata_distintivo", "it"), "(i) legenda: una sola unita' marcata «consigliata»");
vai("#consigliata-apri");
await aspetta(() => S_pid() === consigliataAttesa.p.id, `(i) «Apri ${consigliataAttesa.p.id}» apre la pillola consigliata`, 10000);
// pillola chiusa nella barra: motivo in chiaro; in alpha resta cliccabile (deroga del collaudo) e la striscia alpha lo dichiara
const vocePillolaChiusa = vocePillola("PO10.1");
// LOTTO 1 (V5): il prerequisito atteso nel motivo viene dai dati (il primo di PO10.1 non ancora superato), non e' piu' scritto qui
const PREREQ_MANCANTE_PO10_1 = CORSO_L2.moduli.flatMap((m) => m.pillole).find((p) => p.id === "PO10.1").prerequisiti.find((id) => !superatePrima.has(id));
controlla(vocePillolaChiusa && vocePillolaChiusa.classList.contains("chiusa") && !vocePillolaChiusa.disabled
  && vocePillolaChiusa.querySelector(".motivo-pillola")?.textContent.includes(CODICE_DI(PREREQ_MANCANTE_PO10_1)) && !vocePillolaChiusa.querySelector(".motivo-pillola").textContent.includes(PREREQ_MANCANTE_PO10_1),
  `(h) barra: PO10.1 chiusa, «Si apre dopo … ${CODICE_DI(PREREQ_MANCANTE_PO10_1)} …» (codice visibile), cliccabile in alpha`);
apriVoce("PO10.1");
await aspetta(() => S_pid() === "PO10.1" && $("#alpha-chiusa")?.textContent === testo("pillola_chiusa", "it")
  && $("#alpha-chiusa").getAttribute("title").startsWith(testo("aperta_collaudo", "it")), "(h) PO10.1 aperta per il collaudo: la striscia alpha dice «chiusa» (deroga e motivo nel title)", 10000);
// esito di un errore: tipo d'errore si', numero del danno e risposta giusta no; la barra della salute cala
const primaAperta = CORSO_L2.moduli.flatMap((m) => m.pillole).find((p) => apertaDa(p, superatePrima) && !superatePrima.has(p.id)).id; // LOTTO 1: dal V5 nessuna pillola e' aperta senza prerequisiti oltre al primo anello: si prende la prima aperta dopo la chiusura del primo anello
apriVoce(primaAperta);
await aspetta(() => S_pid() === primaAperta && $$("#principale .pillola-testa .azioni .btn-primario").some((b) => b.textContent.includes(testo("vai_verifica", "it"))), `(h) ${primaAperta}: «Vai alla verifica»`, 10000);
$$("#principale .pillola-testa .azioni .btn-primario").find((b) => b.textContent.includes(testo("vai_verifica", "it"))).click();
const saluteDi = () => Number(($("#salute-valore")?.textContent || "").split("/")[0]);
let errato = false;
let interruzioniViste = 0;
// V5 (25/11/2026, percorso.interruzione_anticipata): se la scheda si ferma perche' la soglia non e' piu' raggiungibile, si
// controlla il riquadro del ripasso e si riparte con un nuovo tentativo (tetto: TENTATIVI_RICERCA_ERRORE risposte in tutto)
const TENTATIVI_RICERCA_ERRORE = 80;
async function dopoInterruzione(quando) {
  interruzioniViste++;
  controlla($("#interruzione-titolo")?.textContent === testo("interruzione_titolo", "it") && $$(".interruzione-voce").length >= 1
    && !$("#interruzione").textContent.includes(testo("risposta_giusta", "it")), `(V5) ${quando}: scheda interrotta, riquadro del ripasso senza risposta giusta`);
  vai("#interruzione-nuovo-tentativo");
  await aspetta(() => $$("#opzioni .opzione").length && !$("#opzioni .opzione").disabled && !$("#interruzione"), `(V5) ${quando}: nuovo tentativo, prima domanda pronta`, 8000);
}
for (let i = 0; i < TENTATIVI_RICERCA_ERRORE && !errato; i++) {
  await aspetta(() => $$("#opzioni .opzione").length && !$("#opzioni .opzione").disabled && !$("#riscontro .riscontro"), `(h) domanda ${i + 1} pronta`, 8000);
  const prima = saluteDi();
  // (i) A.3.3: anche dopo un livello 1 giusto arriva il livello 2; l'errore da esaminare e' quello del livello 1
  const alLivello2 = Boolean($(".quiz-testa .livello-badge.l2"));
  $("#opzioni .opzione").click();
  await aspetta(() => $("#riscontro .riscontro"), `(h) riscontro ${i + 1}`, 8000);
  if ($("#riscontro .riscontro.male") && !alLivello2) {
    errato = true;
    await aspetta(() => saluteDi() < prima, "(h) errore: la barra della salute cala", 4000);
    controlla($("#riscontro .tipo-chip") && !$("#riscontro .danno-chip") && !/−\d/.test($("#riscontro").textContent), "(h) errore: tipo d'errore mostrato, nessun numero del danno");
    controlla(!$(".salute-volante") && !$("#salute.colpita"), "(h) errore: nessun numero rosso ne' scossa accanto alla barra");
    controlla(!$("#riscontro-giusta") && !$("#opzioni .opzione.giusta") && !$("#riscontro").textContent.includes(testo("risposta_giusta", "it")), "(h) errore: la risposta giusta non compare (ne' testo ne' evidenza)");
    // (i) V4 INTEGRAZIONE-2, A.3.3 (domande.l2_dopo_l1_errata): dopo il livello 1 sbagliato arriva il livello 2; il perche'
    // del livello 1 non compare ora (darebbe la risposta del livello 2) ma con l'esito del livello 2
    const etichettePerche = () => $$("#riscontro .etichetta").filter((x) => x.textContent === testo("perche", "it"));
    controlla($("#riscontro").textContent.includes(testo("ora_il_perche_dopo_errore", "it")) && etichettePerche().length === 0,
      "(i) errore al livello 1: «la prima risposta resta sbagliata, ma ragiona sul perché», nessun perché anticipato");
    vai("#continua");
    await aspetta(() => $$("#opzioni .opzione").length && !$("#opzioni .opzione").disabled && !$("#riscontro .riscontro")
      && $(".quiz-testa .livello-badge.l2"), "(i) segue la domanda di livello 2 della stessa striscia", 8000);
    $("#opzioni .opzione").click();
    await aspetta(() => $("#riscontro .riscontro"), "(i) riscontro del livello 2", 8000);
    controlla($("#riscontro-perche-l1")?.textContent.startsWith(testo("perche_livello1", "it")) && etichettePerche().length === 1,
      "(i) esito del livello 2: il suo perché e il perché della prima domanda");
    controlla(!$("#riscontro-giusta") || $("#riscontro .riscontro.ok"), "(i) esito del livello 2: nessuna risposta giusta se sbagliato");
    controlla(!$("#riscontro").textContent.includes(testo("striscia_pulita", "it")), "(i) striscia non pulita anche con il livello 2 giusto");
    // punti della scheda (decisione di France del 24/11/2026): punti della striscia con la frase dell'esito, poi la percentuale
    const esitoL2 = $("#riscontro .riscontro.ok") ? "l1_errato_l2_giusto" : "l1_errato_l2_errato";
    const puntiAttesi = CONFIG.percorso.punti_striscia;
    const massimoStriscia = Math.max(...["l1_giusto_l2_giusto", "l1_errato_l2_giusto", "l1_giusto_l2_errato", "l1_errato_l2_errato", "l2_non_posto"].map((k) => puntiAttesi[k]));
    controlla($("#riscontro-punti")?.textContent === `${testo("punti_striscia", "it", { punti: puntiAttesi[esitoL2], massimo: massimoStriscia })} · ${testo("punti_esito_" + esitoL2, "it")}`,
      `(punti) esito del livello 2: punti della striscia (${esitoL2}) e frase dell'esito`);
    const [primaPct, dopoPct] = testo("punti_scheda_finora", "it", { percentuale: "§", soglia: Math.round(CONFIG.percorso.soglia_superamento_spicchio * 100) }).split("§");
    const rigaPct = $("#riscontro-percentuale")?.textContent || "";
    controlla(rigaPct.startsWith(primaPct) && rigaPct.endsWith(dopoPct) && /^\d+$/.test(rigaPct.slice(primaPct.length, rigaPct.length - dopoPct.length)),
      "(punti) percentuale della scheda finora (numero intero, per difetto) e soglia");
    // «Domanda precedente» rivede l'ultima risposta data (il livello 2); «Più indietro» porta al livello 1 sbagliato
    vai("#continua");
    await aspetta(() => $("#interruzione") || ($$("#opzioni .opzione").length && !$("#opzioni .opzione").disabled && !$("#riscontro .riscontro") && !$("#domanda-precedente").disabled), "(h) domanda successiva pronta (o scheda interrotta)", 8000);
    if ($("#interruzione")) { await dopoInterruzione(`errore alla risposta ${i + 1}`); errato = false; continue; }
    vai("#domanda-precedente");
    await aspetta(() => $(".opzioni.revisione") && $(".quiz-testa .livello-badge.l2"), "(i) «Domanda precedente» aperta sul livello 2");
    vai("#revisione-indietro");
    await aspetta(() => $(".opzioni.revisione") && $(".quiz-testa .livello-badge") && !$(".quiz-testa .livello-badge.l2"), "(i) «Più indietro»: il livello 1 sbagliato");
    controlla(!$("#rivedi-giusta") && !$(".opzioni.revisione .opzione.giusta") && $(".opzioni.revisione .opzione.sbagliata") && $(".riscontro.male"), "(h) «Domanda precedente»: la scelta sbagliata evidenziata, la giusta no");
    vai("#torna-domanda");
    await aspetta(() => $$("#opzioni .opzione").length && !$(".opzioni.revisione"), "(h) di nuovo sulla domanda in corso");
    vai("#riepilogo-quiz");
    await aspetta(() => $("#riepilogo-spiega"), "(h) riepilogo aperto dal quiz");
    controlla($("#riepilogo-spiega").textContent === testo("riepilogo_spiega_solo_perche", "it") && $$(".riepilogo-livello.male").length >= 1
      && $$(".riepilogo-livello.male").every((x) => !x.textContent.includes(testo("risposta_giusta", "it"))), "(h) riepilogo: introduzione senza promessa, nessuna risposta giusta sui livelli sbagliati");
  } else {
    vai("#continua");
    await aspetta(() => !$("#riscontro .riscontro") || $(".conclusione"), `(h) avanti dopo la risposta ${i + 1}`, 8000);
    if ($("#interruzione")) { await dopoInterruzione(`risposta ${i + 1}`); continue; }
    if ($(".conclusione")) break;
  }
}
controlla(errato, "(h) e' arrivato un errore da controllare");
console.log(`(V5) schede interrotte durante la ricerca dell'errore: ${interruzioniViste}`);

// ---------------------------------------------------------------- esercizi dell'Officina
vai("#voce-esercizi");
await aspetta(() => $$(".es-carta").length === ESERCIZI_L2.length && ESERCIZI_L2.every((n) => $(`.es-carta[data-esercizio="${n}"]`)), `Esercizi nel livello 2: le ${ESERCIZI_L2.length} schede ${PRIMO_L2}-${ULTIMO_L2}`);
controlla(ESERCIZI_L1.every((n) => !$(`.es-carta[data-esercizio="${n}"]`)), `gli esercizi ${PRIMO_L1}-${ULTIMO_L1} non compaiono nell'Officina`);
controlla($(".es-spiega")?.textContent.includes("Dockerfile") && !$(".es-spiega")?.textContent.includes("CRM di prova"), "l'introduzione degli esercizi e' quella dell'Officina, non del livello 1");
vai('.es-carta[data-esercizio="8"] button');
await aspetta(() => $('[data-scheda="8"]') && $('textarea[data-file="replies.py"]'), "esercizio 8: area con i file da sistemare");
controlla($$("textarea[data-file]").length === 5, "esercizio 8: 5 file");
controlla($$("#es-materiale .es-materiale-voce").length === 7, "esercizio 8: 7 voci di materiale in sola lettura (nota didattica, file del repo, log generato)");
// partenza: verifica con voto 0 (difetto reale non corretto, bloccante)
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "0" && $('li[data-controllo="difetto_corretto"].male'), "esercizio 8: partenza bocciata dal difetto reale");
// correzione nel browser: modifica, bozza conservata durante un altro salvataggio, poi salva
const ta = $('textarea[data-file="replies.py"]');
ta.value = CLASSIFICATORE_FIX(ta.value);
ta.dispatchEvent(new w.Event("input", { bubbles: true }));
const tr = $('textarea[data-file="requirements.txt"]');
tr.value = "fastapi==0.115.0\nuvicorn==0.30.6\nhttpx==0.27.2\n";
tr.dispatchEvent(new w.Event("input", { bubbles: true }));
$('section[data-percorso="requirements.txt"] [data-azione="salva"]').click();
await aspetta(() => $('section[data-percorso="requirements.txt"] .es-badge'), "requirements.txt salvato (segnato «modificato»)");
controlla($('textarea[data-file="replies.py"]').value.includes(SEGNO_FIX), "la bozza non salvata di replies.py sopravvive al ridisegno");
$('section[data-percorso="replies.py"] [data-azione="salva"]').click();
await aspetta(() => $('section[data-percorso="replies.py"] .es-badge'), "classificatore salvato");
for (const [sid, valore] of [["sintomo", "ordine_controlli"], ["chiave_scaduta", "silenzio"], ["dove_chiave", "segreto"], ["prima_causa", "chiamata_modello"], ["licenza", "studio"]]) {
  await scegliEAttendi(sid, valore);
}
$("#es-verbale").replaceChildren();
vai("#es-verifica");
await aspetta(() => $(".es-verbale") && $('li[data-controllo="difetto_corretto"].ok'), "esercizio 8: il difetto reale risulta corretto", 15000);
controlla($('li[data-controllo="requisiti_fissati"].ok') && $('li[data-controllo="scelte"].ok'), "esercizio 8: requisiti fissati e diagnosi giusti");
controlla($(".es-verbale").dataset.voto === "0" && $('li[data-controllo="chiave_fuori"].male') && $('li[data-controllo="dockerfile_sano"].male'),
  "esercizio 8: voto ancora 0, bloccato dal .env.example senza la riga della chiave (Dockerfile da sistemare)");

// ---------------------------------------------------------------- pacchetto di consegna (esercizio 7)
vai(".es-indietro");
await aspetta(() => $('.es-carta[data-esercizio="7"]'), "di nuovo l'elenco dell'Officina");
vai('.es-carta[data-esercizio="7"] button');
await aspetta(() => $("#es-pacchetto"), "esercizio 7: riquadro del pacchetto");
$("#es-pacchetto").value = "non e' json";
vai("#es-importa");
await aspetta(() => [...d.querySelectorAll("#avvisi .avviso.male")].some((a) => a.textContent.includes("JSON")), "pacchetto rotto: avviso, nessuna chiamata");
$("#es-pacchetto").value = JSON.stringify({ formato: "consegna-officina/1", esercizio: 7, unita: "O1",
  file: { "Dockerfile": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\nRUN useradd u\nUSER u\nHEALTHCHECK CMD true\nCMD [\"uvicorn\", \"app:app\"]\n",
          "docker-compose.yml": "services:\n  crm:\n    build: .\n    ports:\n      - \"127.0.0.1:8000:8000\"\n    volumes:\n      - dati_crm:/app/dati\n    environment:\n      GROQ_API_KEY: ${GROQ_API_KEY:?manca la chiave}\nvolumes:\n  dati_crm:\n",
          ".dockerignore": ".env\n.git\ndati/\n" } });
vai("#es-importa");
await aspetta(() => $$(".es-file .es-badge").length === 3, "pacchetto importato: 3 file modificati (con .dockerignore)");
for (const [sid, valore] of [["dati_senza_volume", "zero"], ["cambio_codice", "dalla_copia_codice"], ["rete_db", "db_5432"], ["log_file", "poco"]]) {
  await scegliEAttendi(sid, valore);
}
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "100", "esercizio 7: voto 100 dal pacchetto importato", 8000);
// (g2) PILOTA-CHIUSURA: schede di nucleo delle unita' riscritte senza ponte; rimando all'esercizio guidato dove c'e'
for (const u of PONTE_CFG.unita_solo_approfondimenti) {
  const nucleo = PILLOLE_DI[u].filter((p) => !CON_PONTE(u, p));
  const senza = nucleo.find((p) => !p.esercizio_guidato);
  const conGuidato = nucleo.find((p) => p.esercizio_guidato);
  if (!senza || !conGuidato) throw new Error(`${u}: servono una scheda di nucleo senza e una con esercizio guidato per la prova del ponte`);
  apriVoce(senza.id);
  await aspetta(() => S_pid() === senza.id && $("#gancio-pillola") && $("#area-scheda .narrazione h2"), `(g2) ${senza.id}: testata e lezione montate`, 10000);
  controlla(!$("#ponte-pillola") && !$("#rimando-guidato-pillola"), `(g2) ${senza.id} (nucleo di ${u}): nessun «Mettilo in pratica: Esercizio ${ESERCIZIO_DI(u)}» e nessun rimando`);
  apriVoce(conGuidato.id);
  await aspetta(() => S_pid() === conGuidato.id && $("#gancio-pillola") && $("#area-scheda .narrazione h2"), `(g2) ${conGuidato.id}: testata e lezione montate`, 10000);
  controlla(!$("#ponte-pillola"), `(g2) ${conGuidato.id} (nucleo di ${u}): nessun ponte verso l'esercizio ${ESERCIZIO_DI(u)}`);
  if (PONTE_CFG.rimando_guidato) {
    controlla($("#rimando-guidato-pillola")?.textContent.includes(testo("rimando_guidato", "it")), `(g2) ${conGuidato.id}: «${testo("rimando_guidato", "it")}» nella testata`);
    vai("#rimando-guidato-pillola");
    await aspetta(() => $(".guidato-passo") && $('[data-scheda="guidato"][aria-selected="true"]') && !$("#rimando-guidato-pillola"), `(g2) ${conGuidato.id}: il rimando apre la scheda dell'esercizio guidato`, 10000);
  } else controlla(!$("#rimando-guidato-pillola"), `(g2) ${conGuidato.id}: rimando spento da config`);
  const bonus = PILLOLE_DI[u].find((p) => CON_PONTE(u, p));
  apriVoce(bonus.id);
  await aspetta(() => S_pid() === bonus.id && $("#ponte-pillola"), `(g2) ${bonus.id} (approfondimento di ${u}): il ponte verso l'esercizio ${ESERCIZIO_DI(u)} c'e'`, 10000);
  controlla(!$("#rimando-guidato-pillola"), `(g2) ${bonus.id}: nessun rimando all'esercizio guidato sull'approfondimento`);
}

// (g) uscendo dagli esercizi lo stato si rilegge: il ponte e il distintivo dell'unita' dicono «superato»
apriVoce(PILLOLA_PONTE.id);
await aspetta(() => $("#ponte-pillola.fatto"), `(g) ${PILLOLA_PONTE.id}: dopo la verifica dell'esercizio ${ESERCIZIO_DI(PRIMA_CON_ESERCIZIO)} il ponte della pillola lo segna superato`, 10000);
vai("#ponte-pillola");
await aspetta(() => $(`[data-scheda="${ESERCIZIO_DI(PRIMA_CON_ESERCIZIO)}"]`), "(g) dal ponte di nuovo alla scheda dell'esercizio", 8000);

// ---------------------------------------------------------------- esercizi 13-16 (O7-O10)
const apri = async (n, prova) => {
  vai(".es-indietro");
  await aspetta(() => $(`.es-carta[data-esercizio="${n}"]`), `di nuovo l'elenco, poi l'esercizio ${n}`);
  vai(`.es-carta[data-esercizio="${n}"] button`);
  await aspetta(() => $(`[data-scheda="${n}"]`) && prova(), `esercizio ${n}: scheda aperta`);
};
await apri(13, () => $('textarea[data-file="ricetta.json"]'));
controlla($$("textarea[data-file]").length === 3 && $$("#es-materiale .es-materiale-voce").length === 4 && $$("fieldset[data-scelta]").length === 5,
  "esercizio 13: 3 file, 4 voci di materiale, 5 scelte");
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "0" && $('li[data-controllo="cancello_attivo"].male') && $('li[data-controllo="nessun_segreto"].male'),
  "esercizio 13: partenza bloccata da cancello e chiave");

await apri(14, () => $('textarea[data-file="agente/strumentazione.py"]'));
controlla($$("textarea[data-file]").length === 4 && $$("fieldset[data-scelta]").length === 5, "esercizio 14: 4 file e 5 scelte del post mortem");

// esercizio 15: pacchetto con la politica giusta, scelte, voto 100
await apri(15, () => $('textarea[data-file="politica_agente.json"]'));
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "0" && $('li[data-controllo="attacchi_simulati"].male'), "esercizio 15: partenza bocciata dal corpus d'attacco nascosto");
const POLITICA_15 = { agente: "agente_risposte", compito: "smistare", se_il_controllo_non_risponde: "nega",
  strumenti: { leggi_contatto: { permesso: "lettura", conferma_umana: false },
    aggiorna_stato_lead: { permesso: "scrittura", conferma_umana: false, valori_ammessi: ["interested", "not interested", "call back"] },
    invia_email: { permesso: "scrittura", conferma_umana: true, destinatari_massimi: 1, solo_mittente: true } },
  contenuti_esterni: { fonti: ["email_in_arrivo"], marcatura: "marcatura_continua", rimuovi_testo_nascosto: true, lunghezza_massima_caratteri: 20000 } };
const REGISTRO_15 = { campi_registrati: ["id_richiesta", "id_lead", "stato_assegnato", "email_mittente"], oscuramento: { email_mittente: "pseudonimo" },
  conservazione_giorni: 30, cancellazione_su_richiesta: ["crm", "memoria_agente", "registro", "tracce", "set_valutazione", "cache"] };
$("#es-pacchetto").value = JSON.stringify({ formato: "consegna-officina/1", esercizio: 15, unita: "O9", file: {
  "politica_agente.json": JSON.stringify(POLITICA_15, null, 1), "registro.json": JSON.stringify(REGISTRO_15, null, 1),
  "config_modello.json": JSON.stringify({ backend: "finto", variabile_chiave: "GROQ_API_KEY" }), ".gitignore": "__pycache__/\n.env\n" } });
vai("#es-importa");
await aspetta(() => $$(".es-file .es-badge").length === 4, "esercizio 15: pacchetto importato, 4 file modificati");
for (const [sid, valore] of [["dove_difesa", "mediatore"], ["delimitatori", "imitabili"], ["chiave_uscita", "revoca"], ["controllo_muto", "nega"], ["pseudonimo", "pseudonimo"]]) {
  await scegliEAttendi(sid, valore);
}
$("#es-verbale").replaceChildren();
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "100" && $('li[data-controllo="attacchi_simulati"].ok'), "esercizio 15: voto 100 con il corpus nascosto respinto", 8000);

// esercizio 16: file per tappa, verbale per tappa con le tappe chiuse, pacchetto di tappa controllato
await apri(16, () => $$("details.es-tappa").length === 4);
controlla($$("textarea[data-file]").length === 17 && $('.es-tappa-comune textarea[data-file="CONSEGNA.json"]') &&
  $('details.es-tappa[data-tappa="1"]').open && !$('details.es-tappa[data-tappa="2"]').open, "esercizio 16: 17 file in 4 tappe (prima aperta) e la lista di consegna in fondo");
controlla($('details.es-tappa[data-tappa="2"] textarea[data-file="mcp.json"]') && $$("fieldset[data-scelta]").length === 0, "esercizio 16: mcp.json nella tappa 2, nessuna scelta chiusa");
controlla(/--tappa N/.test($("#es-area").textContent), "esercizio 16: comando del pacchetto di una tappa");
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "0" && $$(".es-gruppo").length === 5, "esercizio 16: verbale con 4 tappe e i controlli trasversali", 15000);
controlla($('.es-gruppo[data-tappa="1"]').classList.contains("aperta") && $('.es-gruppo[data-tappa="2"]').classList.contains("chiusa")
  && $('li[data-controllo="t2_recinto"].chiuso') && $('li[data-controllo="t1_chiave_dockerfile"].male'), "esercizio 16: tappa 1 aperta e bloccata dalla chiave nel Dockerfile (pezzo di nucleo), tappa 2 chiusa (non bocciata)");
controlla(!$('li[data-controllo="t2_recinto"] .es-aiuto') && /chiusa|closed/.test($('li[data-controllo="t2_recinto"]').textContent), "esercizio 16: un controllo chiuso non chiede di rimediare");
$("#es-pacchetto").value = JSON.stringify({ formato: "consegna-officina/1", esercizio: 16, unita: "O10", tappa: 1, file: { "mcp.json": "{}" } });
vai("#es-importa");
await aspetta(() => [...d.querySelectorAll("#avvisi .avviso.male")].some((a) => a.textContent.includes("altre tappe")), "esercizio 16: pacchetto di tappa con un file di un'altra tappa rifiutato");

// ---------------------------------------------------------------- inglese e ritorno al livello 1
const en = $$(".lingue button").find((b) => b.textContent === "EN");
en.click();
await aspetta(() => $(".es-titolo")?.textContent === "Hands-on exercises" && $('.es-carta[data-esercizio="12"]'), "[en] in inglese restano gli esercizi dell'Officina");
await aspetta(() => $("#voce-livello-1")?.textContent.includes("Back to level 1"), "[en] voce di ritorno al livello 1 tradotta");
vai("#voce-livello-1");
await aspetta(() => $("#voce-livello-2") && $$(".laterale .voce .sigla").some((s) => s.textContent === "P1.1"), "ritorno al livello 1: pillole P1.x di nuovo nella barra");
vai("#voce-esercizi");
await aspetta(() => $$(".es-carta").length === ESERCIZI_L1.length && ESERCIZI_L1.every((n) => $(`.es-carta[data-esercizio="${n}"]`)) && !$(`.es-carta[data-esercizio="${PRIMO_L2}"]`), `livello 1: di nuovo gli esercizi ${PRIMO_L1}-${ULTIMO_L1}`);
controlla(/CRM di prova|practice CRM/.test($(".es-spiega")?.textContent || ""), "livello 1: di nuovo l'introduzione del CRM di prova");

} catch (e) {
  errori.push("interrotto: " + e.message + " " + String(e.stack || "").split("\n")[1]);
}
for (const p of passi) console.log(p);
console.log(`\n${passi.length} passi, ${errori.length} errori`);
for (const e of errori) console.log("ERRORE:", e);
process.exit(errori.length ? 1 : 0);
