// LOTTO 3 (O10-APPROFONDIMENTI, 25/11/2026): il riquadro dei due finali dell'Officina nella shell (webapp/app.js:
// bloccoFinale, eUnitaFinale e le due righe che lo mettono nella conclusione dello spicchio e nella chiusura dell'unita').
// Le funzioni sono quelle vere di app.js, eseguite in un DOM jsdom senza server: l'API e le altre funzioni della shell
// sono sostituti dichiarati qui. Il sorgente si compila con il nome del file vero e con il resto di app.js sostituito da
// spazi (stessi a capo, stesse posizioni): con NODE_V8_COVERAGE la copertura cade sulle righe vere di webapp/app.js.
// Uso, dalla radice del progetto:  JSDOM_DIR=<cartella con node_modules/jsdom> node tests_js/finale_shell.mjs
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
const FINALI = piattaforma.officina.finali;
const VERE = ["h", "t", "bloccoFinale", "eUnitaFinale", "disegnaConclusione", "disegnaChiusuraUnita"];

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

/** Un ambiente nuovo: DOM, stato S, risposte dell'API e sostituti delle altre funzioni della shell (registrati). */
function ambiente({ livello = 2, risposta = null, rifiuta = false, unitaFinale = "O10" } = {}) {
  const dom = new JSDOM("<!doctype html><body><main id='principale'></main></body>");
  const chiamate = [];
  const errori = [];
  const S = {
    testi: Object.fromEntries(Object.entries(interfaccia).filter(([k]) => !k.startsWith("_")).map(([k, v]) => [k, v.it])),
    livello, cornice: { progetto_finale: { unita: unitaFinale }, unita: [{ id: "O10", titolo: "Progetto finale", promessa: "p", concetti: [], esercizio: 16, pezzo_progetto: null }] },
    stato: { padronanza: [] }, eserciziStato: { 16: false },
  };
  const segna = (nome, valore) => (...a) => { chiamate.push([nome, ...a]); return typeof valore === "function" ? valore(...a) : valore; };
  const ctx = {
    S, document: dom.window.document, Node: dom.window.Node, console: { error: (...a) => errori.push(a.join(" ")) },
    globalThis: null, setTimeout,
    api: segna("api", () => (rifiuta ? Promise.reject(new Error("rete giu'")) : Promise.resolve(risposta))),
    conLingua: (u) => `${u}?lingua=it`, icona: (n) => dom.window.document.createElement("i"),
    apriEsercizi: segna("apriEsercizi"), apriPillola: segna("apriPillola"), avviaVerifica: segna("avviaVerifica"),
    ricominciaPercorso: segna("ricominciaPercorso"), apriRiepilogo: segna("apriRiepilogo"), coriandoli: segna("coriandoli"),
    distruggiModulo: segna("distruggiModulo"), disegnaTutto: segna("disegnaTutto"), caricaStatoEsercizi: segna("caricaStatoEsercizi", Promise.resolve()),
    aggiornaDati: segna("aggiornaDati", Promise.resolve()), chiusuraUnitaAccesa: () => false, acceso: () => false, pres: () => null,
    formatoPercentuale: (x) => `${x}%`, riepilogoDisponibile: () => false, cornicePillola: () => null, pontePillola: () => null,
    unitaCompleta: () => ({ modulo: "O10", spicchi: [{ pillola: "PO10.N8", stato: "superato", puliti: 3, strisce: 3, codice: "O10 · 8", titolo: "Prova" }], completa: true }),
    unitaCornice: (id) => S.cornice.unita.find((u) => u.id === id), codiceVoce: (x) => x.codice, pulsantePonte: () => null,
    moduloSblocco: () => null, rigaChiusura: () => null, primaPillolaUnita: () => null, spicchio: () => null,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  SCRIPT.runInContext(ctx);
  return { f: ctx.__shell, S, doc: dom.window.document, chiamate, errori };
}
const finale = (tipo) => ({
  tipo, etichetta: FINALI[tipo || "in_corso"].etichetta.it, testo: FINALI[tipo || "in_corso"].testo.it.replace("{esercizio}", "16"),
  pratico: { esercizio: 16, disponibile: true, superato: tipo === "pieno" },
});

let prove = 0;
const fallite = [];
async function prova(nome, corpo) {
  try { await corpo(); prove++; console.log(`OK  ${nome}`); } catch (e) { fallite.push(nome); console.log(`NO  ${nome}\n    ${e.stack}`); }
}

await prova("bloccoFinale: prima della risposta dice che sta caricando, poi il finale pieno con l'etichetta della config", async () => {
  const a = ambiente({ risposta: { ok: true, dati: finale("pieno") } });
  const box = a.f.bloccoFinale("finale-prova");
  assert.equal(box.id, "finale-prova");
  assert.equal(box.textContent, a.S.testi.finale_caricamento);
  await attendi();
  assert.equal(box.dataset.tipo, "pieno");
  assert.ok(box.textContent.includes(FINALI.pieno.etichetta.it) && !box.querySelector("button"));
  assert.deepEqual(a.chiamate.find((c) => c[0] === "api").slice(1), ["GET", "/api/officina/finale?lingua=it"]);
});

await prova("bloccoFinale: finale ridotto con il pulsante che riapre l'esercizio 16", async () => {
  const a = ambiente({ risposta: { ok: true, dati: finale("ridotto") } });
  const box = a.f.bloccoFinale("finale-chiusura");
  await attendi();
  assert.equal(box.dataset.tipo, "ridotto");
  const b = box.querySelector("#finale-chiusura-riprendi");
  assert.ok(b && b.textContent.includes(a.S.testi.finale_riprendi.replace("{n}", "16")));
  b.click();
  assert.deepEqual(a.chiamate.filter((c) => c[0] === "apriEsercizi"), [["apriEsercizi", 16]]);
  // esercizi spenti: niente pulsante (il progetto pratico non si puo' riprendere)
  const spenti = ambiente({ risposta: { ok: true, dati: { ...finale("ridotto"), pratico: { esercizio: 16, disponibile: false, superato: false } } } });
  const box2 = spenti.f.bloccoFinale("x");
  await attendi();
  assert.ok(!box2.querySelector("button"));
});

await prova("bloccoFinale: corso in corso (tipo null), risposta non ok e rete giu' lo dicono a schermo", async () => {
  const a = ambiente({ risposta: { ok: true, dati: finale(null) } });
  const box = a.f.bloccoFinale("x");
  await attendi();
  assert.equal(box.dataset.tipo, "in_corso");
  assert.ok(box.textContent.includes(FINALI.in_corso.etichetta.it));
  const no = ambiente({ risposta: { ok: false, status: 503 } });
  const box2 = no.f.bloccoFinale("x");
  await attendi();
  assert.equal(box2.querySelector("[role=alert]").textContent, no.S.testi.finale_non_disponibile);
  const giu = ambiente({ rifiuta: true });
  const box3 = giu.f.bloccoFinale("x");
  await attendi();
  assert.equal(box3.querySelector("[role=alert]").textContent, giu.S.testi.finale_non_disponibile);
  assert.ok(giu.errori.some((e) => e.includes("finale dell'Officina")));
});

await prova("eUnitaFinale: vero solo per l'unita' del progetto finale, al livello 2 e con la cornice caricata", () => {
  const a = ambiente();
  assert.equal(a.f.eUnitaFinale("O10"), true);
  assert.equal(a.f.eUnitaFinale("O9"), false);
  a.S.livello = 1;
  assert.equal(a.f.eUnitaFinale("O10"), false);
  a.S.livello = 2;
  a.S.cornice = null;
  assert.equal(a.f.eUnitaFinale("O10"), false);
});

await prova("chiusura dell'unita' finale: il riquadro compare con e senza percorso completo; nelle altre unita' solo col percorso", async () => {
  const a = ambiente({ risposta: { ok: true, dati: finale("ridotto") } });
  await a.f.disegnaChiusuraUnita("PO10.N8", null);
  await attendi();
  const box = a.doc.getElementById("finale-chiusura");
  assert.ok(box && box.dataset.tipo === "ridotto", "unita' finale senza percorso completo: riquadro del finale");
  const b = ambiente({ risposta: { ok: true, dati: finale("pieno") } });
  await b.f.disegnaChiusuraUnita("PO10.N8", { nuovo_record: false, record: { quota_passaggi_puliti: 0.8, salute_finale: 90 } });
  await attendi();
  assert.equal(b.doc.getElementById("finale-chiusura").dataset.tipo, "pieno");
  const c = ambiente({ unitaFinale: "O9", risposta: { ok: true, dati: finale(null) } });
  await c.f.disegnaChiusuraUnita("PO10.N8", null);
  assert.equal(c.doc.getElementById("finale-chiusura"), null, "unita' non finale senza percorso: niente riquadro");
});

await prova("conclusione dello spicchio a percorso completo: riquadro del finale al livello 2, non al livello 1", async () => {
  const rp = { nuovo_record: true, record: { quota_passaggi_puliti: 1, salute_finale: 100 } };
  const e = { spicchio: { pillola: "PO10.N8", stato: "superato", punti: 9, punti_massimi: 9, percentuale: 1, soglia: 0.8 }, risultato_percorso: rp };
  const a = ambiente({ risposta: { ok: true, dati: finale("pieno") } });
  a.f.disegnaConclusione(e);
  await attendi(); await attendi();
  assert.equal(a.doc.getElementById("finale-conclusione").dataset.tipo, "pieno");
  const l1 = ambiente({ livello: 1, risposta: { ok: true, dati: finale("pieno") } });
  l1.f.disegnaConclusione(e);
  await attendi(); await attendi();
  assert.equal(l1.doc.getElementById("finale-conclusione"), null);
});

console.log(`\n${prove} prove superate, ${fallite.length} fallite`);
process.exitCode = fallite.length ? 1 : 0;
