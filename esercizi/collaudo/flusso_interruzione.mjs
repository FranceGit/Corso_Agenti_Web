// V5 (regola di France del 25/11/2026, percorso.interruzione_anticipata): scheda interrotta -> ripasso -> nuovo tentativo,
// in un browser simulato (jsdom) contro il server VERO, livello 1, in italiano e in inglese.
// Uso: node esercizi/collaudo/flusso_interruzione.mjs http://127.0.0.1:8799   (con JSDOM_DIR)
// Le risposte sono sempre la prima opzione: con il seme dello studente il percorso e' riproducibile; se una scheda
// arrivasse alla fine senza interrompersi si ripete (al massimo TENTATIVI_MASSIMI volte, poi la prova e' rossa).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const INTERFACCIA = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "interfaccia.json"), "utf8"));
const testo = (chiave, lingua, valori = {}) => INTERFACCIA[chiave][lingua].replace(/\{(\w+)\}/g, (_, k) => String(valori[k]));
const TENTATIVI_MASSIMI = 3;
const RISPOSTE_MASSIME = 40;  // per tentativo: due livelli per ognuna delle strisce (al piu' 7 per concetto)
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


const S_pid = () => $("#principale .pillola-testa .sopratitolo")?.dataset.pillola || "";
const pronta = () => $$("#opzioni .opzione").length && !$("#opzioni .opzione").disabled && !$("#riscontro .riscontro");

// jsdom non scarica i fogli di stile: app.css va nella pagina a mano (la shell legge da li' le sue misure)
const stile = d.createElement("style");
stile.textContent = await (await fetchConCookie("/shell/app.css")).text();
d.head.append(stile);
await importa("/shell/app.js");
try {
// ---------------------------------------------------------------- accesso
await aspetta(() => $("#email"), "pagina di accesso");
$("#email").value = "interruzione@esempio.it";
$("#codice").value = "DEMO-AGENTI";
$("form").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
await aspetta(() => $$(".laterale .voce").some((x) => x.dataset.pillola), "dopo l'accesso: le pillole nella barra laterale", 10000);
const voce = $$(".laterale .voce").find((x) => x.dataset.pillola && !x.disabled && !x.classList.contains("chiusa"));
const PID = voce.dataset.pillola;
voce.click();
await aspetta(() => S_pid() === PID && $$("#principale .pillola-testa .azioni .btn-primario").length, `${PID}: pillola aperta con il pulsante della verifica`, 10000);
$$("#principale .pillola-testa .azioni .btn-primario").at(-1).click();

// ---------------------------------------------------------------- verifica fino all'interruzione
let interrotta = false;
for (let tentativo = 1; tentativo <= TENTATIVI_MASSIMI && !interrotta; tentativo++) {
  for (let i = 0; i < RISPOSTE_MASSIME; i++) {
    await aspetta(() => pronta() || $("#interruzione") || $(".conclusione"), `tentativo ${tentativo}, risposta ${i + 1}: domanda pronta`, 8000);
    if ($("#interruzione") || $(".conclusione")) break;
    $("#opzioni .opzione").click();
    await aspetta(() => $("#riscontro .riscontro") && $("#continua"), `tentativo ${tentativo}, risposta ${i + 1}: riscontro`, 8000);
    $("#continua").click();
    await aspetta(() => !$("#continua") || pronta(), `tentativo ${tentativo}, risposta ${i + 1}: si prosegue`, 8000);
  }
  await aspetta(() => $("#interruzione") || $(".conclusione"), `tentativo ${tentativo}: fine della scheda`, 8000);
  interrotta = Boolean($("#interruzione"));
  if (!interrotta) $$(".conclusione .btn-primario").at(-1)?.click();  // arrivata alla fine: si ripete
}
controlla(interrotta, "la scheda si e' fermata prima della fine (soglia non piu' raggiungibile)");

// ---------------------------------------------------------------- il riquadro del ripasso, in italiano
controlla($("#interruzione-titolo")?.textContent === testo("interruzione_titolo", "it"), "riquadro: titolo incoraggiante dalla config (IT)");
controlla($("#interruzione-spiega")?.textContent === testo("interruzione_spiega", "it"), "riquadro: spiegazione dalla config (IT)");
const voci = $$(".interruzione-voce");
controlla(voci.length >= 1 && voci.every((v) => v.querySelector(".interruzione-lezione") && v.querySelectorAll(".riepilogo-livello").length >= 1),
  "riquadro: ogni domanda sbagliata con il perche' e il rimando alla lezione");
controlla(!$("#interruzione").textContent.includes(testo("risposta_giusta", "it")) && !$("#interruzione .opzione.giusta"),
  "riquadro: nessuna risposta giusta (domande.riscontro_dopo_errore = solo_perche)");
controlla($("#interruzione-nuovo-tentativo")?.textContent === testo("interruzione_nuovo_tentativo", "it"), "riquadro: pulsante «Nuovo tentativo»");
// la rotta del server dice lo stesso
const r1 = await fetchConCookie(`/api/spicchi/${PID}/interruzione?lingua=it`);
const j1 = await r1.json();
controlla(r1.ok && j1.spicchio.interrotto === true && j1.voci.length === voci.length, "rotta dell'interruzione: spicchio interrotto, stesse voci del riquadro");

// rimando alla lezione e ritorno dal pulsante della pillola
voci[0].querySelector(".interruzione-lezione").click();
await aspetta(() => S_pid() === PID && $("#apri-interruzione"), "rimando: la lezione si apre e offre «Da ripassare»", 10000);
$("#apri-interruzione").click();
await aspetta(() => $("#interruzione") && $$(".interruzione-voce").length === voci.length, "dalla pillola: lo stesso riquadro del ripasso", 8000);

// ---------------------------------------------------------------- inglese: stesso riquadro, testi in inglese
$$(".lingue button").find((b) => b.textContent === "EN").click();
await aspetta(() => $("#interruzione-titolo")?.textContent === testo("interruzione_titolo", "en"), "cambio di lingua: riquadro in inglese", 8000);
controlla($("#interruzione-spiega")?.textContent === testo("interruzione_spiega", "en") && $$(".interruzione-voce").length === voci.length,
  "riquadro in inglese: spiegazione e stesse voci");
controlla($("#interruzione-nuovo-tentativo")?.textContent === testo("interruzione_nuovo_tentativo", "en"), "riquadro in inglese: «New attempt»");

// ---------------------------------------------------------------- nuovo tentativo
$("#interruzione-nuovo-tentativo").click();
await aspetta(() => pronta() && !$("#interruzione"), "nuovo tentativo: la prima domanda e' pronta", 8000);
const r2 = await fetchConCookie(`/api/spicchi/${PID}/interruzione?lingua=en`);
controlla(r2.status >= 400 && (await r2.json()).errore === "nessuna_interruzione", "nuovo tentativo: il ripasso dell'interruzione non c'e' piu'");
const r3 = await fetchConCookie("/api/percorso?lingua=en");
const sp = (await r3.json()).anelli.flatMap((a) => a.spicchi).find((s) => s.pillola === PID);
controlla(sp.stato === "in_corso" && sp.interrotto === false && sp.risposte === 0, "nuovo tentativo: spicchio in corso, da capo");
} catch (e) {
  errori.push("interrotto: " + e.message + " " + String(e.stack || "").split("\n")[1]);
}
for (const p of passi) console.log(p);
console.log(`\n${passi.length} passi, ${errori.length} errori`);
for (const e of errori) console.log("ERRORE:", e);
process.exit(errori.length ? 1 : 0);
