// PILOTA: glossario a portata di mano (termini gia' introdotti sottolineati nella finestra 1, definizione al clic o con
// la tastiera) ed esercizio guidato a passi (un passo alla volta, errore noto spiegato, corsa superata ignorata).
// Le funzioni sono quelle vere di webapp/app.js, estratte ed eseguite in un DOM jsdom (nessun server).
// Uso, dalla radice del progetto:  JSDOM_DIR=<cartella con node_modules/jsdom> node tests_js/pilota_shell.mjs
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

function ambiente(S, api) {
  const dom = new JSDOM("<!doctype html><body><main id='m'></main></body>");
  const testi = Object.fromEntries(Object.entries(interfaccia).filter(([k]) => !k.startsWith("_")).map(([k, v]) => [k, v.it]));
  const nomi = ["h", "t", "regoleGlossario", "paragrafiConGlossario", "mostraDefinizione", "chiudiDefinizione",
    "montaGuidato", "disegnaGuidato", "rimandoScheda", "riquadroGuidato", "verificaPassoGuidato"];
  const errori = [];
  const corpo = `${nomi.map(sorgente).join("\n")}\nreturn { ${nomi.join(", ")} };`;
  const f = new Function("S", "document", "Node", "console", "api", "conLingua", "icona", "errore", corpo);
  const S2 = { testi, glossarioDi: null, glossarioRegole: [], ...S };
  const fn = f(S2, dom.window.document, dom.window.Node, { error: (...a) => errori.push(a.join(" ")) }, api,
    (u) => `${u}?lingua=it`, (n) => dom.window.document.createElement("i"), (r) => errori.push(`errore ${r.status}`));
  return { fn, S: S2, doc: dom.window.document, win: dom.window, errori };
}

let prove = 0;
const fallite = [];
async function prova(nome, corpo) {
  try { await corpo(); prove++; console.log(`OK  ${nome}`); } catch (e) { fallite.push(nome); console.log(`NO  ${nome}\n    ${e.message}`); }
}

await prova("glossario: termini gia' introdotti sottolineati una volta, definizione al clic, Esc la chiude", () => {
  const contenuto = { glossario: [
    { id: "finestra", termine: "finestra", definizione: "Una delle quattro zone.", forme: ["\\bfinestr[ae]\\b"] },
    { id: "file", termine: "file", definizione: "Un documento salvato.", forme: ["\\bfile\\b"] },
    { id: "rotta", termine: "rotta", definizione: "x", forme: ["(?<nome"] },  // forma che il browser non compila: saltata
  ] };
  const { fn, doc, win, errori } = ambiente({ contenuto, segmento: 0 });
  const nodi = fn.paragrafiConGlossario(["Apri la finestra 3 e poi la finestra 2.", "Salva il file."]);
  assert.equal(nodi.length, 4);  // paragrafo + riquadro della definizione, per ogni paragrafo
  const radice = doc.getElementById("m");
  radice.append(...nodi);
  const termini = radice.querySelectorAll(".termine-glossario");
  assert.deepEqual([...termini].map((b) => b.textContent), ["finestra", "file"]);  // la seconda «finestra» resta testo
  assert.equal(radice.querySelector("p").textContent, "Apri la finestra 3 e poi la finestra 2.");  // testo intero
  assert.equal(errori.length, 1);
  const b = termini[0];
  assert.equal(b.tagName, "BUTTON");  // raggiungibile da tastiera, Invio e spazio lo attivano
  const box = doc.getElementById(b.getAttribute("aria-controls"));
  assert.ok(box.classList.contains("nascosto"));
  b.click();
  assert.equal(b.getAttribute("aria-expanded"), "true");
  assert.ok(!box.classList.contains("nascosto") && box.textContent.includes("Una delle quattro zone."));
  b.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape" }));
  assert.equal(b.getAttribute("aria-expanded"), "false");
  assert.ok(box.classList.contains("nascosto"));
  b.click(); b.click();  // secondo clic: chiude
  assert.equal(b.getAttribute("aria-expanded"), "false");
  // senza glossario (livello 1): testo semplice
  const vuoto = ambiente({ contenuto: { glossario: [] }, segmento: 0 });
  const p = vuoto.fn.paragrafiConGlossario(["Il file."]);
  assert.equal(p[0].querySelectorAll("button").length, 0);
});

const GUIDATO = {
  id: "g1", pillola: "PO0.2", titolo: "Il primo comando", introduzione: "Un comando alla volta.", conclusione: "Fatto.",
  completato: false, prossimo_passo: "versione",
  passi: [
    { id: "apri", numero: 1, dove: "Nel browser.", riquadro: { titolo: "La traccia", righe: ["1. una riga", "2. un'altra"] }, fai: ["Apri."], comando: null, guarda: "La pagina.", consegna: null, superato: true,
      scheda: { pillola: "PO0.1", codice: "O0 · 1", titolo: "Le quattro finestre", passo: "2. Agisci in una" } },
    { id: "versione", numero: 2, dove: "Nel terminale.", fai: ["Scrivi."], comando: "docker --version", guarda: "Docker version.", consegna: { etichetta: "Incolla" }, superato: false,
      scheda: { pillola: "PO0.1", codice: "O0 · 1", titolo: "Le quattro finestre", passo: null } },
    { id: "vuoto", numero: 3, dove: "Nel terminale.", fai: ["Scrivi."], comando: "curl x", guarda: "[]", consegna: { etichetta: "Incolla" }, superato: false },
  ],
};

await prova("esercizio guidato: passi numerati, solo il prossimo aperto, errore noto spiegato, corsa superata ignorata", async () => {
  const chiamate = [];
  let risposta = { ok: true, dati: { superato: false, messaggio: null, errore_noto: { spiega: "Non sei nella cartella.", fai: "Ripeti il passo 1." } } };
  const api = async (metodo, url, corpo) => { chiamate.push([metodo, url, corpo]); return metodo === "GET" ? { ok: true, dati: GUIDATO } : risposta; };
  const { fn, doc, S } = ambiente({ vista: "pillola", pid: "PO0.2", scheda: "guidato" }, api);
  const area = doc.getElementById("m");
  const c = { id: "PO0.2", esercizio_guidato: "g1" };
  await fn.montaGuidato(area, c);
  const passi = area.querySelectorAll(".guidato-passo");
  assert.equal(passi.length, 3);
  assert.equal(area.querySelectorAll(".guidato-comando")[0].textContent, "docker --version");
  // GIRO 2 O8: il materiale da leggere sta in un riquadro a parte, una riga per elemento, prima del «Fai»; senza riquadro, niente
  const riq = passi[0].querySelector(".guidato-riquadro");
  assert.deepEqual([...riq.querySelectorAll(".guidato-riquadro-riga")].map((x) => x.textContent), ["1. una riga", "2. un'altra"]);
  assert.equal(riq.querySelector("b").textContent, "La traccia");
  assert.ok(riq.compareDocumentPosition(passi[0].querySelector("ol")) & 4, "il riquadro viene prima del «Fai»");
  assert.equal(passi[1].querySelector(".guidato-riquadro"), null);
  // CORREZIONI-STUDENTE: il rimando alla scheda da riaprire, con il passo se c'e'; nessuna riga se il passo non ne ha
  const rim = [...passi].map((p) => p.querySelector(".guidato-scheda"));
  assert.equal(rim[0].textContent, `${interfaccia.guidato_scheda.it} la scheda O0 · 1 «Le quattro finestre», passo «2. Agisci in una».`);
  assert.equal(rim[1].textContent, `${interfaccia.guidato_scheda.it} la scheda O0 · 1 «Le quattro finestre».`);
  assert.equal(rim[2], null);
  assert.ok(passi[0].classList.contains("superato") && passi[2].classList.contains("chiuso"));
  assert.equal(passi[2].querySelector("button").disabled, true);
  const campo = passi[1].querySelector("textarea");
  campo.value = "no configuration file provided";
  passi[1].querySelector("button").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(chiamate[1], ["POST", "/api/officina/guidati/g1/passi/versione?lingua=it", { testo: "no configuration file provided" }]);
  const esito = passi[1].querySelector(".guidato-esito");
  assert.ok(esito.textContent.includes("Non sei nella cartella.") && esito.textContent.includes("Ripeti il passo 1."), esito.textContent);
  assert.ok(esito.textContent.includes(interfaccia.guidato_cosa_fare.it));
  // la corsa cambia (lo studente torna alla mappa) prima della risposta: nessun disegno
  risposta = { ok: true, dati: { superato: false, messaggio: "Non vedo la versione.", errore_noto: null } };
  S.vista = "mappa";
  passi[1].querySelector("button").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(!esito.textContent.includes("Non vedo la versione."));
  S.vista = "pillola";
  passi[1].querySelector("button").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(esito.textContent, "Non vedo la versione.");
  // passo giusto: si ridisegna dal server
  risposta = { ok: true, dati: { superato: true } };
  const prima = chiamate.length;
  passi[1].querySelector("button").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(chiamate[prima + 1][0], "GET");
});

console.log(`\n${prove} prove superate, ${fallite.length} fallite${fallite.length ? ": " + fallite.join(" | ") : ""}`);
process.exit(fallite.length ? 1 : 0);
