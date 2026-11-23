// PROTEZIONI P1-P2: che cosa mostra la shell quando il server rifiuta per una protezione.
//  - pagina d'accesso: il motivo del 401 (altro dispositivo, invito scaduto, beta conclusa) compare nel riquadro
//    degli errori; un 401 qualunque (come in alpha) non mostra nulla; un accesso rifiutato mostra il testo del motivo;
//  - quota delle pillole (429 quota_pillole): riquadro con massimo, ore e quando si apre la prossima, e ritorno alla mappa.
// Le funzioni sono quelle vere di webapp/app.js, estratte ed eseguite in un DOM jsdom (nessun server).
// Uso, dalla radice del progetto:  JSDOM_DIR=<cartella con node_modules/jsdom> node tests_js/protezioni_shell.mjs
// Codice d'uscita 0 = tutto verde, 1 = almeno una prova fallita.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!process.env.JSDOM_DIR) throw new Error("variabile JSDOM_DIR non impostata");
const { JSDOM } = createRequire(path.join(process.env.JSDOM_DIR, "/"))("jsdom");
const appJs = fs.readFileSync(path.join(RADICE, "webapp", "app.js"), "utf8");
const interfaccia = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "interfaccia.json"), "utf8"));

function sorgente(nome) {
  const inizio = appJs.search(new RegExp(`^(async )?function ${nome}\\(`, "m"));
  assert.ok(inizio >= 0, `app.js: funzione ${nome} non trovata`);
  let i = appJs.indexOf("{", appJs.indexOf(")", inizio)), p = 0;
  for (; i < appJs.length; i++) {
    if (appJs[i] === "{") p++;
    if (appJs[i] === "}" && --p === 0) return appJs.slice(inizio, i + 1);
  }
  throw new Error(`funzione ${nome} non chiusa`);
}

function riga(prefisso) {
  const r = appJs.split("\n").find((x) => x.startsWith(prefisso));
  assert.ok(r, `app.js: riga «${prefisso}» non trovata`);
  return r;
}

function ambiente(lingua, api) {
  const dom = new JSDOM("<!doctype html><body><div id='radice'></div><main id='principale'></main></body>");
  const doc = dom.window.document;
  const testi = Object.fromEntries(Object.entries(interfaccia).filter(([k]) => !k.startsWith("_")).map(([k, v]) => [k, v[lingua]]));
  const nomi = ["h", "t", "mostraAccesso", "disegnaQuotaPillole"];
  const errori = [], chiamate = [];
  const corpo = `${riga("const MOTIVI_ACCESSO")}\n${riga("const testoAccesso")}\n${nomi.map(sorgente).join("\n")}\nreturn { ${nomi.join(", ")}, MOTIVI_ACCESSO };`;
  const f = new Function("S", "document", "Node", "console", "api", "icona", "radice", "distruggiModulo", "selettoreLingua",
    "avvia", "disegnaTutto", "marchio", corpo);
  const S = { testi, lingua, stato: { email: "x" }, vista: "pillola", pid: "P1.1" };
  const fn = f(S, doc, dom.window.Node, { error: (...a) => errori.push(a.join(" ")) }, api,
    () => doc.createElement("i"), doc.getElementById("radice"), () => chiamate.push("distruggiModulo"),
    () => doc.createElement("span"), async () => chiamate.push("avvia"), () => chiamate.push("disegnaTutto"), () => doc.createElement("span"));
  return { fn, S, doc, win: dom.window, errori, chiamate };
}

let prove = 0;
const fallite = [];
async function prova(nome, corpo) {
  try { await corpo(); prove++; console.log(`OK  ${nome}`); } catch (e) { fallite.push(nome); console.log(`NO  ${nome}\n    ${e.message}`); }
}

await prova("accesso: il motivo del 401 compare nella pagina, un 401 qualunque no (alpha invariata)", () => {
  for (const lingua of ["it", "en"]) {
    const { fn, doc, S, errori } = ambiente(lingua, async () => ({ ok: true }));
    fn.mostraAccesso();  // come sempre: nessun messaggio
    assert.equal(doc.querySelector(".accesso-errore").textContent, "");
    assert.equal(S.stato, null);
    fn.mostraAccesso("accesso");  // sessione scaduta o assente (codice di sempre): nessun messaggio
    assert.equal(doc.querySelector(".accesso-errore").textContent, "");
    for (const motivo of ["sessione_sostituita", "invito_scaduto", "invito_non_ancora_valido", "beta_conclusa"]) {
      fn.mostraAccesso(motivo);
      const riquadro = doc.querySelector(".accesso-errore");
      assert.equal(riquadro.textContent, interfaccia[motivo][lingua]);
      assert.equal(riquadro.getAttribute("role"), "alert");  // letto dai lettori di schermo
      assert.equal(doc.querySelectorAll(".accesso-errore").length, 1);
    }
    assert.ok(doc.getElementById("email") && doc.getElementById("codice"));  // si puo' rientrare subito
    assert.deepEqual(errori, []);
  }
});

await prova("accesso rifiutato: testo del motivo mandato dal server, generico per ogni altro 401", async () => {
  let risposta;
  const { fn, doc, chiamate } = ambiente("it", async () => risposta);
  fn.mostraAccesso();
  const invia = async () => {
    doc.querySelector("form").dispatchEvent(new (doc.defaultView.Event)("submit", { cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    return doc.querySelector(".accesso-errore").textContent;
  };
  risposta = { ok: false, status: 401, dati: { errore: "invito_scaduto" } };
  assert.equal(await invia(), interfaccia.invito_scaduto.it);
  risposta = { ok: false, status: 401, dati: { errore: "accesso" } };  // modalita' stub (alpha): testo di sempre
  assert.equal(await invia(), interfaccia.accesso_negato.it);
  risposta = { ok: false, status: 401, dati: { errore: "accesso_negato" } };
  assert.equal(await invia(), interfaccia.accesso_negato.it);
  risposta = { ok: false, status: 429, dati: { errore: "troppe_richieste", messaggio: "Troppe richieste: aspetta." } };
  assert.equal(await invia(), "Troppe richieste: aspetta.");  // il limite di velocita' si legge nella pagina d'accesso
  assert.ok(!chiamate.includes("avvia"));
  risposta = { ok: true, status: 200, dati: { email: "x" } };
  assert.equal(await invia(), "");
  assert.ok(chiamate.includes("avvia"));
});

await prova("quota delle pillole: riquadro con massimo, ore, quando riapre e ritorno alla mappa", () => {
  for (const lingua of ["it", "en"]) {
    const { fn, doc, S, chiamate, errori } = ambiente(lingua, async () => ({}));
    const el = doc.getElementById("principale");
    el.textContent = "caricamento";
    fn.disegnaQuotaPillole(el, { errore: "quota_pillole", massimo: 8, ore: 24, libera_alle: "2026-12-01T09:30:00+00:00" });
    const riquadro = doc.getElementById("quota-pillole");
    assert.equal(riquadro.getAttribute("role"), "status");
    const [quota, quando] = [...riquadro.querySelectorAll("p")].map((p) => p.textContent);
    assert.equal(quota, interfaccia.quota_pillole[lingua].replace("{massimo}", "8").replace("{ore}", "24"));
    assert.ok(!/[{}]/.test(quota + quando) && !quando.includes("Invalid") && /2026/.test(quando), quando);
    assert.ok(quando.startsWith(interfaccia.quota_pillole_quando[lingua].split("{quando}")[0]));
    assert.ok(!el.textContent.includes("caricamento"));
    riquadro.querySelector("button").click();
    assert.equal(S.vista, "mappa");
    assert.equal(S.pid, null);
    assert.deepEqual(chiamate, ["disegnaTutto"]);
    assert.deepEqual(errori, []);
  }
});

await prova("la shell chiama il riquadro della quota solo per 429 quota_pillole", () => {
  assert.match(appJs, /if \(r\.status === 429 && r\.dati\.errore === "quota_pillole"\) return disegnaQuotaPillole\(el, r\.dati\);/);
  assert.match(appJs, /mostraAccesso\(dati\.errore\);/);  // 401 su una rotta qualunque: il motivo arriva alla pagina d'accesso
});

console.log(`\n${prove} prove superate, ${fallite.length} fallite${fallite.length ? ": " + fallite.join(" | ") : ""}`);
process.exit(fallite.length ? 1 : 0);
