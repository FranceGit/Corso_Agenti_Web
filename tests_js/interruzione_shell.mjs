// V5 (regola di France del 25/11/2026, percorso.interruzione_anticipata): il riquadro della scheda interrotta nella shell
// (webapp/app.js: apriInterruzione, voceInterruzione e la riga di continua che lo apre).
// Le funzioni sono quelle vere di app.js, eseguite in un DOM jsdom senza server: l'API e le altre funzioni della shell
// sono sostituti dichiarati qui. Il sorgente si compila con il nome del file vero e con il resto di app.js sostituito da
// spazi (stessi a capo, stesse posizioni): con NODE_V8_COVERAGE la copertura cade sulle righe vere di webapp/app.js.
// Uso, dalla radice del progetto:  JSDOM_DIR=<cartella con node_modules/jsdom> node tests_js/interruzione_shell.mjs
// Codice d'uscita 0 = tutto verde, 1 = almeno una prova fallita.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!process.env.JSDOM_DIR) throw new Error("variabile JSDOM_DIR non impostata");
const { JSDOM } = createRequire(path.join(process.env.JSDOM_DIR, "/"))("jsdom");
const FILE_APP = path.join(RADICE, "webapp", "app.js");
const appJs = fs.readFileSync(FILE_APP, "utf8");
const interfaccia = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "interfaccia.json"), "utf8"));
const piattaforma = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "piattaforma.json"), "utf8"));
const VERE = ["h", "t", "apriInterruzione", "voceInterruzione", "continua"];

/** [inizio, fine) della funzione nome in app.js (dichiarazione intera, graffe bilanciate). */
function intervallo(nome) {
  const inizio = appJs.search(new RegExp(`^(async )?function ${nome}\\(`, "m"));
  assert.ok(inizio >= 0, `app.js: funzione ${nome} non trovata`);
  let i = appJs.indexOf("{", appJs.indexOf(")", inizio)), p = 0;
  for (; i < appJs.length; i++) {
    if (appJs[i] === "{") p++;
    if (appJs[i] === "}" && --p === 0) return [inizio, i + 1];
  }
  throw new Error(`funzione ${nome} non chiusa`);
}
const tieni = VERE.map(intervallo);
const sorgente = [...appJs].map((ch, i) => (ch === "\n" || tieni.some(([a, b]) => i >= a && i < b) ? ch : " ")).join("")
  + `\n;globalThis.__shell = { ${VERE.join(", ")} };\n`;
const SCRIPT = new vm.Script(sorgente, { filename: pathToFileURL(FILE_APP).href });

const attendi = () => new Promise((r) => setTimeout(r, 0));

/** Un ambiente nuovo: DOM, stato S nella lingua data, risposta dell'API e sostituti delle altre funzioni (registrati). */
function ambiente({ lingua = "it", risposta = null, riepilogo = false } = {}) {
  const dom = new JSDOM("<!doctype html><body><main id='principale'></main></body>");
  const chiamate = [];
  const S = {
    testi: Object.fromEntries(Object.entries(interfaccia).filter(([k]) => !k.startsWith("_")).map(([k, v]) => [k, v[lingua]])),
    lingua, vista: "quiz", pid: "P1.3",
  };
  const segna = (nome, valore) => (...a) => { chiamate.push([nome, ...a]); return typeof valore === "function" ? valore(...a) : valore; };
  const ctx = {
    S, document: dom.window.document, Node: dom.window.Node, console, globalThis: null, setTimeout,
    api: segna("api", () => Promise.resolve(risposta)), conLingua: (u) => `${u}?lingua=${lingua}`,
    icona: () => dom.window.document.createElement("i"), errore: segna("errore"),
    apriPillola: segna("apriPillola"), avviaVerifica: segna("avviaVerifica"), apriRiepilogo: segna("apriRiepilogo"),
    distruggiModulo: segna("distruggiModulo"), disegnaTutto: segna("disegnaTutto"), aggiornaDati: segna("aggiornaDati", Promise.resolve()),
    riepilogoDisponibile: () => riepilogo, disegnaConclusione: segna("disegnaConclusione"), disegnaDomanda: segna("disegnaDomanda"),
    caricaDomandaCorrente: segna("caricaDomandaCorrente"), apriDebriefing: segna("apriDebriefing"),
    disegnaFineDebriefing: segna("disegnaFineDebriefing"), avvisa: segna("avvisa"),
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  SCRIPT.runInContext(ctx);
  return { f: ctx.__shell, S, doc: dom.window.document, chiamate };
}
const SPICCHIO = { pillola: "P1.3", stato: "non_superato", interrotto: true };
const voce = (n, rimando, livelli) => ({ domanda: `D${n}`, testo: `Enunciato della domanda ${n}`, rimando,
  livelli: livelli || [{ livello: 1, corretta: false, perche: `Perche' ${n}.1` }, { livello: 2, corretta: false, perche: `Perche' ${n}.2` }] });
const SEGMENTO = { tipo: "segmento", pillola: "P1.3", segmento: "s2", scheda: "lezione" };
const PASSO = { tipo: "segmento", pillola: "P1.3", segmento: "passo_3", scheda: "scaletta", passo: 2 };
const INTERA = { tipo: "pillola_intera", pillola: "P1.3" };
const dati = (voci, altre = 0, extra = {}) => ({ ok: true, dati: { spicchio: SPICCHIO, pillola: "P1.3", voci, altre, riscontro_dopo_errore: "solo_perche", ...extra } });

let prove = 0;
const fallite = [];
async function prova(nome, corpo) {
  try { await corpo(); prove++; console.log(`OK  ${nome}`); } catch (e) { fallite.push(nome); console.log(`NO  ${nome}\n    ${e.stack}`); }
}

for (const lingua of ["it", "en"]) {
  await prova(`apriInterruzione (${lingua}): titolo e spiegazione dalla config, voci con perche' e rimando, nuovo tentativo`, async () => {
    const a = ambiente({ lingua, risposta: dati([voce(1, SEGMENTO), voce(2, PASSO), voce(3, INTERA)]) });
    await a.f.apriInterruzione("P1.3");
    assert.deepEqual(a.chiamate.find((c) => c[0] === "api").slice(1), ["GET", `/api/spicchi/P1.3/interruzione?lingua=${lingua}`]);
    assert.equal(a.S.vista, "interruzione");
    assert.equal(a.S.pid, "P1.3");
    assert.equal(a.doc.getElementById("interruzione-titolo").textContent, interfaccia.interruzione_titolo[lingua]);
    assert.equal(a.doc.getElementById("interruzione-spiega").textContent, interfaccia.interruzione_spiega[lingua]);
    assert.equal(a.doc.querySelector(".interruzione-sezione").textContent, interfaccia.interruzione_da_ripassare[lingua]);
    const voci = a.doc.querySelectorAll(".interruzione-voce");
    assert.equal(voci.length, 3);
    assert.ok(voci[0].textContent.includes("Enunciato della domanda 1") && voci[0].textContent.includes("Perche' 1.2"));
    assert.equal(voci[0].querySelectorAll(".riepilogo-livello.male").length, 2);
    assert.ok(!a.doc.getElementById("interruzione").textContent.includes(interfaccia.risposta_giusta[lingua]), "solo_perche: nessuna risposta giusta");
    assert.equal(a.doc.getElementById("interruzione-altre"), null);
    assert.equal(a.doc.getElementById("riepilogo-interruzione"), null, "riepilogo non disponibile: niente pulsante");
    // rimandi: segmento della lezione, passo della scaletta, lezione intera
    voci.forEach((v) => v.querySelector(".interruzione-lezione").click());
    assert.deepEqual(JSON.parse(JSON.stringify(a.chiamate.filter((c) => c[0] === "apriPillola").map((c) => c.slice(1)))), [
      ["P1.3", { segmento: "s2", scheda: "lezione" }],
      ["P1.3", { segmento: "passo_3", scheda: "scaletta", passo: 2 }],
      ["P1.3", { segmento: 0 }]]);
    const nuovo = a.doc.getElementById("interruzione-nuovo-tentativo");
    assert.equal(nuovo.textContent, interfaccia.interruzione_nuovo_tentativo[lingua]);
    nuovo.click();
    assert.deepEqual(a.chiamate.filter((c) => c[0] === "avviaVerifica"), [["avviaVerifica", "P1.3"]]);
  });
}

await prova("apriInterruzione: «altre» al singolare e al plurale, riepilogo se disponibile, risposta giusta solo se mandata", async () => {
  const una = ambiente({ risposta: dati([voce(1, SEGMENTO)], 1) });
  await una.f.apriInterruzione("P1.3");
  assert.equal(una.doc.getElementById("interruzione-altre").textContent, interfaccia.interruzione_altra.it);
  const piu = ambiente({ riepilogo: true, risposta: dati([voce(1, SEGMENTO, [{ livello: 1, corretta: true, perche: "p" },
    { livello: 2, corretta: false, perche: "q", risposta_giusta: "La giusta" }])], 4, { riscontro_dopo_errore: "opzione_e_perche" }) });
  await piu.f.apriInterruzione("P1.3");
  assert.equal(piu.doc.getElementById("interruzione-altre").textContent, interfaccia.interruzione_altre.it.replace("{n}", "4"));
  assert.ok(piu.doc.querySelector(".riepilogo-livello.ok") && piu.doc.querySelector(".riepilogo-livello.male").textContent.includes("La giusta"));
  piu.doc.getElementById("riepilogo-interruzione").click();
  assert.deepEqual(piu.chiamate.filter((c) => c[0] === "apriRiepilogo"), [["apriRiepilogo", "P1.3"]]);
  // torna alla mappa
  piu.doc.querySelector(".azioni-quiz .btn").click();
  assert.equal(piu.S.vista, "mappa");
  assert.equal(piu.S.pid, null);
});

await prova("apriInterruzione: nessuna voce (es. dopo la convalescenza) e risposta non ok", async () => {
  const vuota = ambiente({ risposta: dati([], 0) });
  await vuota.f.apriInterruzione("P1.3");
  assert.equal(vuota.doc.querySelector(".interruzione-sezione"), null);
  assert.ok(vuota.doc.getElementById("interruzione-nuovo-tentativo"));
  const no = ambiente({ risposta: { ok: false, status: 409, dati: { errore: "nessuna_interruzione" } } });
  await no.f.apriInterruzione("P1.3");
  assert.equal(no.chiamate.filter((c) => c[0] === "errore").length, 1);
  assert.equal(no.S.vista, "quiz", "errore: la vista non cambia");
});

await prova("continua: «spicchio_interrotto» aggiorna i dati e apre il riquadro dell'interruzione", async () => {
  const a = ambiente({ risposta: dati([voce(1, SEGMENTO)]) });
  a.S.quiz = { esito: { prossimo: "spicchio_interrotto", spicchio: SPICCHIO } };
  await a.f.continua();
  const nomi = a.chiamate.map((c) => c[0]);
  assert.ok(nomi.indexOf("aggiornaDati") >= 0 && nomi.indexOf("aggiornaDati") < nomi.indexOf("api"));
  assert.ok(a.doc.getElementById("interruzione"));
  assert.ok(!nomi.includes("avvisa"), "prossimo passo noto");
});

console.log(`\n${prove} prove superate, ${fallite.length} fallite`);
process.exitCode = fallite.length ? 1 : 0;
