// PROTEZIONI P1-P2: che cosa mostra la shell quando il server rifiuta per una protezione.
//  - pagina d'accesso: il motivo del 401 (altro dispositivo, invito scaduto, beta conclusa) compare nel riquadro
//    degli errori; un 401 qualunque (come in alpha) non mostra nulla; un accesso rifiutato mostra il testo del motivo;
//  - quota delle pillole (429 quota_pillole): riquadro con massimo, ore e quando si apre la prossima, e ritorno alla mappa;
//  - PROTEZIONI P4, filigrana visibile: lo strato esiste solo se il server manda il campo filigrana (alpha: mai), uno
//    solo, aria-hidden, fuori dal tabulatore e senza focus, figlio di <body> fuori da #radice; sfondo con il testo del
//    server (caratteri XML protetti); posizionato sul rettangolo visibile di #principale; tolto dalla pagina d'accesso.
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
  // DISPOSITIVO-SEGNALAZIONI: smontaSegnala e' quella vera; la prova del browser e la nota sono sostituite (provate da
  // esercizi/collaudo/flusso_beta.mjs e da tests_js/dispositivo_chrome.mjs): l'accesso passa dallo stesso api() di prima
  const nomi = ["h", "t", "mostraAccesso", "disegnaQuotaPillole", "smontaSegnala"];
  const errori = [], chiamate = [];
  const corpo = `${riga("const MOTIVI_ACCESSO")}\n${riga("const testoAccesso")}\n${nomi.map(sorgente).join("\n")}\nreturn { ${nomi.join(", ")}, MOTIVI_ACCESSO };`;
  const f = new Function("S", "document", "Node", "console", "api", "icona", "radice", "distruggiModulo", "selettoreLingua",
    "avvia", "disegnaTutto", "marchio", "notaDispositivo", "accessoConDispositivo", corpo);
  const S = { testi, lingua, stato: { email: "x" }, vista: "pillola", pid: "P1.1" };
  const fn = f(S, doc, dom.window.Node, { error: (...a) => errori.push(a.join(" ")) }, api,
    () => doc.createElement("i"), doc.getElementById("radice"), () => chiamate.push("distruggiModulo"),
    () => doc.createElement("span"), async () => chiamate.push("avvia"), () => chiamate.push("disegnaTutto"), () => doc.createElement("span"),
    () => doc.createElement("p"), (email, codice) => api("POST", "/api/accesso", { email, codice }));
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
    for (const motivo of ["sessione_sostituita", "invito_scaduto", "invito_non_ancora_valido", "beta_conclusa",
      "dispositivo_rifiutato", "dispositivo_non_supportato"]) {  // DISPOSITIVO-SEGNALAZIONI: i due motivi nuovi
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

// ------------------------------------------------------------------ PROTEZIONI P4: filigrana visibile
function ambienteFiligrana(stato) {
  const dom = new JSDOM("<!doctype html><body><div id='radice'><header class='testata'></header><main id='principale' class='principale'></main></div></body>", { pretendToBeVisual: true });
  const win = dom.window, doc = win.document;
  const osservati = [], ascolti = [];
  class FintoOsservatore { constructor(f) { this.f = f; } observe(el) { osservati.push(el); } disconnect() { osservati.length = 0; } }
  const finestra = { addEventListener: (tipo, f, o) => ascolti.push({ tipo, f, o }), get innerHeight() { return 900; } };
  const misurati = [];
  const nomi = ["h", "montaFiligrana", "misuraTesto", "immagineFiligrana", "posizionaFiligrana"];
  const corpo = `${nomi.map(sorgente).join("\n")}\nreturn { ${nomi.join(", ")} };`;
  const f = new Function("S", "document", "Node", "window", "getComputedStyle", "ResizeObserver", corpo);
  const S = { stato };
  const fn = f(S, doc, win.Node, finestra, (el) => win.getComputedStyle(el), FintoOsservatore);
  // canvas 2d assente in jsdom: la misura del testo si sostituisce qui (la vera e' provata su Chrome da layout_chrome --filigrana)
  const misura = (testo, carattere) => { misurati.push(carattere); return testo.length * 7; };
  return { fn, S, doc, win, osservati, ascolti, misurati, misura };
}
const FILIGRANA = { testo: "3fa9c2d1 · t…r@esempio.it · 24/11/2026", colore: "#5b6684", opacita: 0.03, opacita_stampa: 0.25, angolo_gradi: -30, passo_px: 220, dimensione_carattere_px: 14 };

await prova("filigrana: nessuno strato senza il campo del server (alpha), uno solo con il campo, tolto se sparisce", () => {
  const { fn, S, doc, win, ascolti, osservati } = ambienteFiligrana({ email: "x" });
  fn.montaFiligrana();
  assert.equal(doc.querySelectorAll(".filigrana, #filigrana").length, 0);  // alpha: nessun campo, nessuno strato
  assert.equal(ascolti.length, 0);
  // jsdom non ha il canvas: misuraTesto lo dice con un errore, mai una misura inventata
  assert.throws(() => { S.stato = { filigrana: FILIGRANA }; fn.montaFiligrana(); }, /canvas 2d assente/);
  doc.getElementById("filigrana").remove();
  const proto = win.HTMLCanvasElement.prototype;
  proto.getContext = () => ({ set font(v) { this._f = v; }, measureText(t) { return { width: t.length * 7 }; } });
  fn.montaFiligrana();
  fn.montaFiligrana();  // ridisegno: sempre uno strato solo, ascolti registrati una volta
  const strati = doc.querySelectorAll(".filigrana");
  assert.equal(strati.length, 1);
  const s = strati[0];
  assert.equal(s.id, "filigrana");
  assert.equal(s.getAttribute("aria-hidden"), "true");
  assert.ok(!s.hasAttribute("tabindex") && s.tabIndex < 0, "lo strato non entra nel giro del tabulatore");
  s.focus();
  assert.notEqual(doc.activeElement, s, "lo strato non prende il focus");
  assert.equal(s.parentElement, doc.body);  // fuori da #radice: i ridisegni della shell non lo toccano
  assert.equal(s.children.length, 0);       // nessun testo nel DOM: lettori di schermo e Trova non lo vedono
  assert.equal(s.textContent, "");
  assert.equal(s.style.getPropertyValue("--filigrana-opacita"), "0.03");
  assert.equal(s.style.getPropertyValue("--filigrana-opacita-stampa"), "0.25");
  const svg = decodeURIComponent(s.style.backgroundImage);
  assert.ok(svg.includes("data:image/svg+xml") && svg.includes(">3fa9c2d1 · t…r@esempio.it · 24/11/2026</text>"), svg);
  assert.ok(svg.includes('fill="&#35;5b6684"') || svg.includes('fill="#5b6684"'));
  assert.deepEqual(ascolti.map((a) => a.tipo).sort(), ["resize", "scroll"]);
  assert.ok(ascolti.find((a) => a.tipo === "scroll").o.passive);
  assert.deepEqual(osservati, [doc.getElementById("principale")]);
  S.stato = { email: "x" };  // per esempio dopo un cambio di profilo: il campo non c'e' piu'
  fn.montaFiligrana();
  assert.equal(doc.querySelectorAll(".filigrana").length, 0);
});

await prova("filigrana: tessera SVG con il testo protetto, inclinazione e spazio della config", () => {
  const { fn, misura, misurati } = ambienteFiligrana(null);
  const url = fn.immagineFiligrana({ ...FILIGRANA, testo: `a<b>&"c'` }, "Arial", misura);
  const svg = decodeURIComponent(url.replace("data:image/svg+xml,", ""));
  assert.ok(svg.includes(">a&#60;b&#62;&#38;&#34;c&#39;</text>"), svg);  // nessun markup iniettato dal testo
  assert.ok(!url.includes('"') && !url.includes("<"), "dentro url(\"...\") nessun carattere che chiude la stringa");
  assert.ok(svg.includes("rotate(-30 "));
  assert.equal(misurati[0], "14px Arial");
  const w = Number(svg.match(/width="(\d+)"/)[1]), a = Number(svg.match(/height="(\d+)"/)[1]);
  const largo = 8 * 7, rad = Math.PI / 6;
  assert.equal(w, Math.ceil(largo * Math.cos(rad) + 14 * Math.sin(rad) + 220));
  assert.equal(a, Math.ceil(largo * Math.sin(rad) + 14 * Math.cos(rad) + 220));
});

await prova("filigrana: copre solo il rettangolo visibile di #principale, sotto la testata; nascosta se fuori vista", () => {
  const { fn, doc } = ambienteFiligrana(null);
  const strato = doc.createElement("div");
  strato.id = "filigrana";
  doc.body.append(strato);
  const rett = (el, r) => { el.getBoundingClientRect = () => ({ ...r, right: r.left + r.width, bottom: r.top + r.height }); };
  rett(doc.querySelector(".testata"), { left: 0, top: 0, width: 1600, height: 64 });
  rett(doc.getElementById("principale"), { left: 300, top: 64, width: 1300, height: 2000 });
  fn.posizionaFiligrana();
  assert.deepEqual([strato.style.top, strato.style.left, strato.style.width, strato.style.height], ["64px", "300px", "1300px", "836px"]);
  assert.ok(!strato.classList.contains("nascosto"));
  rett(doc.getElementById("principale"), { left: 0, top: 500, width: 800, height: 3000 });  // schermo stretto: barra laterale sopra
  fn.posizionaFiligrana();
  assert.deepEqual([strato.style.top, strato.style.left, strato.style.height], ["500px", "0px", "400px"]);
  rett(doc.getElementById("principale"), { left: 0, top: 950, width: 800, height: 100 });  // contenuti sotto la piega
  fn.posizionaFiligrana();
  assert.ok(strato.classList.contains("nascosto"));
  doc.getElementById("principale").remove();
  fn.posizionaFiligrana();
  assert.ok(strato.classList.contains("nascosto"));
  strato.remove();
  fn.posizionaFiligrana();  // nessuno strato: niente da fare, nessun errore
});

await prova("filigrana: mai sulla pagina d'accesso (mostraAccesso toglie lo strato)", () => {
  const { fn, doc } = ambiente("it", async () => ({ ok: true }));
  const strato = doc.createElement("div");
  strato.id = "filigrana";
  doc.body.append(strato);
  fn.mostraAccesso("sessione_sostituita");
  assert.equal(doc.getElementById("filigrana"), null);
  assert.ok(doc.getElementById("email"));
});

console.log(`\n${prove} prove superate, ${fallite.length} fallite${fallite.length ? ": " + fallite.join(" | ") : ""}`);
process.exit(fallite.length ? 1 : 0);
