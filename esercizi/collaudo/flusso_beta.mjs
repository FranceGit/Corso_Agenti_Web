// Collaudo d'insieme del profilo BETA (PROTEZIONI P6, PROGETTO_PROTEZIONI_v01 §2.5) in un browser simulato (jsdom)
// contro il server VERO: il caso d'uso di un tester invitato, dall'invito alla revoca.
// Uso (dalla radice del progetto):
//   JSDOM_DIR=<cartella con node_modules/jsdom> node esercizi/collaudo/flusso_beta.mjs --porta 9472 --python <python del venv>
// Il copione avvia da solo esercizi/collaudo/server_collaudo.py PORTA CARTELLA --beta (profilo beta vero, tabella degli
// inviti in una cartella temporanea creata qui e cancellata alla fine, inviti creati con strumenti/inviti.py, orologio
// del collaudo spostabile) e lo spegne alla fine. Dati e attese: esercizi/collaudo/flusso_beta.json + file
// d'informazioni scritto dal server; testi attesi da config/interfaccia.json: nessun valore scritto qui.
// Sostituti dichiarati (jsdom non li ha): misura del testo del canvas (larghezza = 7 px per carattere, serve solo al
// disegno della filigrana; la misura vera e' provata su Chrome da tests_js/layout_chrome.mjs --filigrana), ResizeObserver.
// Il secondo dispositivo e' un client HTTP (un secondo browser con il suo cookie, senza pagina): basta a far scattare
// la sostituzione della sessione, che si vede poi nella pagina del primo.
// Uscita: 0 = verde, 1 = rosso; una riga "AVVISI: ..." elenca cio' che e' saltato senza essere un guasto (P5).
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BETA = JSON.parse(fs.readFileSync(path.join(RADICE, "esercizi", "collaudo", "flusso_beta.json"), "utf8"));
const F = BETA.flusso;
const INTERFACCIA = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "interfaccia.json"), "utf8"));
const testo = (chiave, lingua, valori = {}) => INTERFACCIA[chiave][lingua].replace(/\{(\w+)\}/g, (_, k) => String(valori[k]));

function argomento(nome) {
  const i = process.argv.indexOf(nome);
  if (i < 0 || !process.argv[i + 1]) { console.error(`manca ${nome} (uso: --porta N --python <python del venv>)`); process.exit(1); }
  return process.argv[i + 1];
}
const PORTA = Number(argomento("--porta"));
const PYTHON = argomento("--python");
if (!process.env.JSDOM_DIR) { console.error("manca JSDOM_DIR (cartella con node_modules/jsdom)"); process.exit(1); }
const BASE = `http://127.0.0.1:${PORTA}`;
const require = createRequire(path.join(process.env.JSDOM_DIR, "/"));
const { JSDOM, VirtualConsole } = require("jsdom");

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const fetchNativo = globalThis.fetch;  // la shell ricevera' il fetch con cookie della pagina; il copione usa questo
const errori = [];
const passi = [];
const avvisi = [];
function controlla(cond, descrizione) {
  passi.push(`${cond ? "OK " : "NO "} ${descrizione}`);
  if (!cond) errori.push(descrizione);
  return cond;
}
async function aspetta(cond, descrizione, ms = F.millisecondi_attesa_passo) {
  const fine = Date.now() + ms;
  while (Date.now() < fine) {
    try { if (cond()) return controlla(true, descrizione); } catch (e) { /* non ancora */ }
    await pausa(40);
  }
  return controlla(false, descrizione);
}

// ------------------------------------------------------------------ server di collaudo (profilo beta)
try {
  await fetch(`${BASE}/api/lingue`);
  console.error(`porta ${PORTA} gia' occupata: spegni l'altro server o scegli un'altra porta`);
  process.exit(1);
} catch (e) { /* libera: si prosegue */ }
const cartella = fs.mkdtempSync(path.join(os.tmpdir(), "flusso_beta_"));
const COLLAUDO = path.join(RADICE, "esercizi", "collaudo", "server_collaudo.py");
const server = spawn(PYTHON, [COLLAUDO, String(PORTA), cartella, "--beta"], { cwd: RADICE, stdio: ["ignore", "ignore", "pipe"], detached: false });
let erroreServer = "";
server.stderr.on("data", (d) => { erroreServer += d.toString(); });
const serverFermo = new Promise((r) => server.once("exit", r));
async function chiudiTutto() {
  if (server.exitCode === null && server.signalCode === null) {
    server.kill("SIGTERM");
    if (await Promise.race([serverFermo.then(() => false), pausa(F.millisecondi_attesa_passo).then(() => true)])) { server.kill("SIGKILL"); await serverFermo; }
  }
  fs.rmSync(cartella, { recursive: true, force: true });
}
for (const segnale of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(segnale, async () => { console.error(`${segnale}: spengo il server di collaudo`); await chiudiTutto(); process.exit(1); });
}
process.on("exit", () => { if (server.exitCode === null && server.signalCode === null) { try { server.kill("SIGKILL"); } catch (e) { /* gia' spento */ } } });

let acceso = false;
for (let i = 0; i < F.secondi_attesa_server * 4 && server.exitCode === null; i++) {
  try { if ((await fetch(`${BASE}/api/lingue`)).ok) { acceso = true; break; } } catch (e) { /* non ancora */ }
  await pausa(250);
}
if (!acceso) {
  console.log(`NO  server di collaudo beta acceso entro ${F.secondi_attesa_server} s\n${erroreServer.slice(-3000)}`);
  await chiudiTutto();
  process.exit(1);
}
const INFO = JSON.parse(fs.readFileSync(path.join(cartella, F.file_info), "utf8"));
const [A, B] = INFO.inviti;
let scarto = 0;
const avanzaOrologio = (secondi) => { scarto += secondi; fs.writeFileSync(path.join(cartella, F.file_orologio), String(scarto)); };
const dopoLeFinestre = () => avanzaOrologio(INFO.secondi_finestra_limiti + 1);  // i limiti di velocita' ripartono da zero

// ------------------------------------------------------------------ client HTTP con il loro cookie
function client() {
  const c = { cookie: "" };
  c.fetch = async (url, opzioni = {}) => {
    const headers = new Headers(opzioni.headers || {});
    if (c.cookie) headers.set("cookie", c.cookie);
    const r = await fetchNativo(new URL(url, BASE).href, { ...opzioni, headers });
    // come un browser dietro HTTPS: il cookie Secure si rimanda (qui il server parla http su 127.0.0.1)
    for (const s of r.headers.getSetCookie()) {
      const [coppia] = s.split(";");
      c.cookie = coppia.endsWith("=") || /max-age=0|expires=Thu, 01 Jan 1970/i.test(s) ? "" : coppia;
    }
    return r;
  };
  c.entra = (email, codice) => c.fetch("/api/accesso", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, codice }) });
  return c;
}
const pagina = client();  // il browser simulato del tester A (la shell vera)

// ------------------------------------------------------------------ browser simulato con la shell vera
async function importa(url) {
  const r = await pagina.fetch(url);
  if (!r.ok) throw new Error(`import ${url}: HTTP ${r.status}`);
  const sorgente = (await r.text()).replaceAll("import(", "globalThis.__importa(");
  return import("data:text/javascript;base64," + Buffer.from(sorgente).toString("base64"));
}
const vc = new VirtualConsole();
vc.on("error", (...a) => errori.push("console.error: " + a.join(" ")));
vc.on("jsdomError", (e) => errori.push("jsdom: " + e.message));
const html = await (await pagina.fetch("/")).text();
const dom = new JSDOM(html, { url: BASE, pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window;
w.Element.prototype.scrollIntoView = function () {};
w.confirm = () => true;
w.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
w.Element.prototype.animate = function () { return { cancel() {}, finished: Promise.resolve(), onfinish: null }; };
w.Element.prototype.getAnimations = function () { return []; };
w.SVGElement.prototype.getTotalLength = function () { return 100; };
w.SVGElement.prototype.getPointAtLength = function (d) { return { x: d, y: d }; };
w.SVGElement.prototype.getBBox = function () { return { x: 0, y: 0, width: 10, height: 10 }; };
w.HTMLCanvasElement.prototype.getContext = function () { return { font: "", measureText: (t) => ({ width: t.length * 7 }) }; };
w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
for (const k of ["window", "document", "Node", "HTMLElement", "Event", "localStorage", "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle", "SVGElement", "Element", "MouseEvent", "KeyboardEvent", "CustomEvent", "ResizeObserver", "MutationObserver", "NodeFilter", "HTMLInputElement", "HTMLSelectElement"]) {
  globalThis[k] = k === "window" ? w : (typeof w[k] === "function" && /^[a-z]/.test(k) ? w[k].bind(w) : w[k]);
}
globalThis.fetch = pagina.fetch;
w.fetch = pagina.fetch;
globalThis.__importa = importa;
const d = w.document;
const $ = (s) => d.querySelector(s);
const $$ = (s) => [...d.querySelectorAll(s)];
const stile = d.createElement("style");
stile.textContent = await (await pagina.fetch("/shell/app.css")).text();
d.head.append(stile);

async function accedi(email, codice) {
  await aspetta(() => $("#email") && $("#codice"), `pagina d'accesso pronta (${email})`);
  $("#email").value = email;
  $("#codice").value = codice;
  $("form").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
}
const erroreAccesso = () => $(".accesso-errore")?.textContent || "";
const voce = (pid) => $(`.laterale .voce[data-pillola="${pid}"]`);
async function apriDallaBarra(pid) {
  const b = voce(pid);
  if (!b) throw new Error(`manca la voce della pillola ${pid} nella barra laterale`);
  b.click();
}
const schedaAperta = (pid) => !!$(`#principale .sopratitolo[data-pillola="${pid}"]`);
const lingua = (sigla) => $$(".lingue button").find((b) => b.textContent === sigla);

// La shell, quando il server chiude la sessione (401), torna alla pagina d'accesso e interrompe l'azione in corso con
// l'errore «accesso richiesto»: nel browser e' una promessa rifiutata senza gestore (comportamento di sempre, anche in
// alpha). Qui la si conta; qualunque altro rifiuto e' un errore del collaudo.
let interruzioniAccesso = 0;
process.on("unhandledRejection", (e) => {
  if (e && e.message === "accesso richiesto") interruzioniAccesso += 1;
  else errori.push("promessa rifiutata: " + (e && e.message ? e.message.slice(0, 300) : String(e).slice(0, 300)));
});
await importa("/shell/app.js");
let codiceUscita = 1;
try {
  const it = (k, v) => testo(k, "it", v);
  // ---------------------------------------------------------------- 1. accesso: chi non e' invitato resta fuori
  await accedi(F.email_estraneo, INFO.codice_condiviso);
  await aspetta(() => erroreAccesso() === it("accesso_negato"), "(F3) codice condiviso dell'alpha + email qualunque: rifiutato con il messaggio generico");
  await accedi(A.email, INFO.codice_condiviso);
  await aspetta(() => erroreAccesso() === it("accesso_negato"), "email invitata + codice sbagliato: stesso messaggio (non si scopre chi e' invitato)");

  // ---------------------------------------------------------------- 2. accesso con il codice personale e filigrana visibile
  await accedi(A.email, A.codice);
  await aspetta(() => $$(".laterale .voce[data-pillola]").length === INFO.pillole_l1.length, `tester A dentro con il codice personale: ${INFO.pillole_l1.length} pillole nella barra`);
  const stato = await (await pagina.fetch("/api/stato?lingua=it")).json();
  const fil = stato.filigrana || {};
  controlla(typeof fil.testo === "string" && fil.testo.includes(A.id) && !fil.testo.includes(A.email), "filigrana: il testo del server porta l'id dell'invito e non l'email intera");
  await aspetta(() => $("#filigrana"), "filigrana visibile presente nella pagina");
  const strato = $("#filigrana");
  controlla(strato.getAttribute("aria-hidden") === "true" && strato.parentElement === d.body && !strato.closest(".laterale") && !strato.hasAttribute("tabindex") && strato.textContent === "",
    "filigrana: un solo strato aria-hidden, figlio di <body>, fuori dalla barra laterale, senza focus e senza testo nel DOM");
  controlla($$(".filigrana").length === 1 && decodeURIComponent(strato.style.backgroundImage).includes(A.id), "filigrana: disegnata con l'id dell'invito");

  // ---------------------------------------------------------------- 3. prima di studiare: niente animazioni ne' esercizi
  const prime = INFO.pillole_l1.slice(0, INFO.quota);
  const oltre = INFO.pillole_l1[INFO.quota];
  const unitaAperte = new Set(prime.map((p) => INFO.modulo_di[p]));
  const esercizi = Object.entries(INFO.esercizi_livello1);
  const esAperto = esercizi.find(([, u]) => u === INFO.modulo_di[prime[0]]);
  const esChiuso = esercizi.find(([, u]) => !unitaAperte.has(u));
  if (!esAperto || !esChiuso) throw new Error(`esercizi del livello 1 non adatti alla prova (${JSON.stringify(INFO.esercizi_livello1)})`);
  const conLezione = prime.find((p) => INFO.componente_di[p]);
  const compConsegnati = new Set(prime.map((p) => INFO.componente_di[p]).filter(Boolean));
  const nonConsegnata = INFO.pillole_l1.slice(INFO.quota).find((p) => INFO.componente_di[p] && !compConsegnati.has(INFO.componente_di[p]));
  if (!conLezione || !nonConsegnata) throw new Error("servono una pillola con lezione fra le prime e una fuori quota con un'animazione propria");
  const animazione = (p) => pagina.fetch(`/protetto/animazioni/${INFO.componente_di[p]}.js`);
  const scheda = (n) => pagina.fetch(`/api/esercizi/${n}?lingua=it`);
  controlla((await animazione(conLezione)).status === 404, `(F6) animazione di ${conLezione} prima di ricevere la pillola: 404`);
  const prima = await scheda(esAperto[0]);
  controlla(prima.status === 409 && (await prima.json()).errore === "esercizio_non_ancora", `(F7) scheda dell'esercizio ${esAperto[0]} prima di una pillola di ${esAperto[1]}: 409 esercizio_non_ancora`);

  // ---------------------------------------------------------------- 4. studio fino alla quota
  dopoLeFinestre();
  for (const [i, pid] of prime.entries()) {
    if (i && i % 4 === 0) dopoLeFinestre();
    await apriDallaBarra(pid);
    await aspetta(() => schedaAperta(pid), `scheda nuova ${i + 1}/${INFO.quota} aperta: ${pid}`);
  }
  // ---------------------------------------------------------------- 5. quota superata (IT ed EN), rilettura libera
  dopoLeFinestre();
  await apriDallaBarra(oltre);
  await aspetta(() => $("#quota-pillole")?.textContent.includes(it("quota_pillole", { massimo: INFO.quota, ore: INFO.finestra_ore })),
    `(F5) scheda nuova numero ${INFO.quota + 1} (${oltre}): riquadro della quota con il messaggio`);
  controlla(!schedaAperta(oltre), `(F5) ${oltre} non consegnata oltre la quota`);
  lingua("EN").click();
  const esciIn = (l) => $$(".testata button").some((b) => b.textContent === testo("esci", l));
  await aspetta(() => esciIn("en"), "cambio lingua: interfaccia in inglese");
  await apriDallaBarra(oltre);
  await aspetta(() => $("#quota-pillole")?.textContent.includes(testo("quota_pillole", "en", { massimo: INFO.quota, ore: INFO.finestra_ore })), "[en] riquadro della quota in inglese");
  lingua("IT").click();
  await aspetta(() => esciIn("it"), "ritorno all'italiano");
  await apriDallaBarra(prime[0]);
  await aspetta(() => schedaAperta(prime[0]), `rilettura di ${prime[0]} gia' consegnata: servita anche oltre la quota`);

  // ---------------------------------------------------------------- 6. animazioni ed esercizi dopo lo studio
  dopoLeFinestre();
  controlla((await animazione(conLezione)).status === 200, `(F6) animazione di ${conLezione} dopo la consegna: 200`);
  controlla((await animazione(nonConsegnata)).status === 404, `(F6) animazione di ${nonConsegnata} (pillola non consegnata): 404`);
  controlla((await scheda(esAperto[0])).status === 200, `(F7) esercizio ${esAperto[0]} dopo una pillola di ${esAperto[1]}: 200`);
  controlla((await scheda(esChiuso[0])).status === 409, `(F7) esercizio ${esChiuso[0]} (unita' ${esChiuso[1]} mai aperta): 409`);

  // ---------------------------------------------------------------- 7. secondo dispositivo: il primo viene buttato fuori
  dopoLeFinestre();
  const secondo = client();
  controlla((await secondo.entra(A.email, A.codice)).status === 200, "secondo dispositivo con lo stesso invito: entra");
  await apriDallaBarra(prime[1]);
  await aspetta(() => erroreAccesso() === it("sessione_sostituita"), "(F9) primo dispositivo: torna alla pagina d'accesso con il messaggio «altro dispositivo»");
  controlla(!$("#filigrana"), "filigrana assente sulla pagina d'accesso");
  await accedi(A.email, A.codice);
  await aspetta(() => voce(prime[0]), "il tester rientra dal primo dispositivo");
  const r2 = await secondo.fetch("/api/stato?lingua=it");
  controlla(r2.status === 401 && (await r2.json()).errore === "sessione_sostituita", "(F9) ora e' il secondo dispositivo a essere chiuso (401 sessione_sostituita)");

  // ---------------------------------------------------------------- 8. uscita
  const cookieVecchio = pagina.cookie;
  const esci = $$(".testata button").find((b) => b.textContent === it("esci"));
  if (!esci) throw new Error("manca il pulsante Esci nella testata");
  esci.click();
  await aspetta(() => $("#email") && !$("#filigrana"), "uscita: pagina d'accesso, senza filigrana");
  const vecchio = await fetchNativo(`${BASE}/api/stato?lingua=it`, { headers: { cookie: cookieVecchio } });
  controlla(vecchio.status === 401, "uscita: il cookie di prima non vale piu' (401)");

  // ---------------------------------------------------------------- 9. filigrana invisibile (P5): testi diversi per due inviti
  dopoLeFinestre();
  if (INFO.filigrana_invisibile_attiva) {
    const ca = client();
    const cb = client();
    controlla((await ca.entra(A.email, A.codice)).status === 200 && (await cb.entra(B.email, B.codice)).status === 200, "(P5) tester A e B entrano");
    const lezione = async (c) => JSON.stringify((await (await c.fetch(`/api/pillole/${conLezione}?lingua=it`)).json()).lezione);
    const primaA = await lezione(ca);
    controlla(primaA !== (await lezione(cb)), `(P5) la stessa scheda ${conLezione} arriva con testi diversi ai due inviti`);
    controlla(primaA === (await lezione(ca)), `(P5) lo stesso invito riceve sempre lo stesso testo della scheda ${conLezione}`);
    dopoLeFinestre();
  } else {
    avvisi.push("P5 filigrana invisibile spenta in esercizi/collaudo/flusso_beta.json (protezioni.filigrana_invisibile.attiva): prova «testi diversi per due inviti» saltata");
  }

  // ---------------------------------------------------------------- 10. invito revocato durante l'uso
  await accedi(A.email, A.codice);
  await aspetta(() => voce(prime[0]), "il tester rientra");
  const revoca = execFileSync(PYTHON, [COLLAUDO, "inviti", cartella, "revoca", "--email", A.email], { cwd: RADICE, encoding: "utf8" });
  controlla(revoca.includes("stato=revocato"), "strumenti/inviti.py revoca: invito revocato");
  await apriDallaBarra(prime[0]);
  await aspetta(() => erroreAccesso() === it("accesso_negato"), "invito revocato: la sessione aperta si chiude alla richiesta seguente");
  await accedi(A.email, A.codice);
  await aspetta(() => erroreAccesso() === it("accesso_negato") && $("#email"), "invito revocato: il codice personale non fa piu' entrare");

  // ---------------------------------------------------------------- 11. invito scaduto
  avanzaOrologio((INFO.giorni_validita + 1) * 86400);
  await accedi(B.email, B.codice);
  await aspetta(() => erroreAccesso() === it("invito_scaduto"), `invito di B dopo ${INFO.giorni_validita + 1} giorni: «invito scaduto»`);

  // ---------------------------------------------------------------- 12. registro degli accessi
  const file = fs.existsSync(INFO.cartella_registro) ? fs.readdirSync(INFO.cartella_registro).filter((f) => f.endsWith(".jsonl")) : [];
  const testoRegistro = file.map((f) => fs.readFileSync(path.join(INFO.cartella_registro, f), "utf8")).join("");
  const righe = testoRegistro.split("\n").filter(Boolean).map((r) => JSON.parse(r));
  const eventi = new Set(righe.map((r) => r.evento));
  const mancanti = F.eventi_registro_attesi.filter((e) => !eventi.has(e));
  controlla(righe.length > 0 && mancanti.length === 0, `(F12) registro scritto: ${righe.length} righe, eventi ${[...eventi].sort().join(", ")}${mancanti.length ? `; MANCANO ${mancanti.join(", ")}` : ""}`);
  controlla(!testoRegistro.includes("@") && !testoRegistro.includes("127.0.0.1"), "(F12) nel registro nessuna email e nessun indirizzo intero");
  const ids = new Set(INFO.inviti.map((i) => i.id));
  controlla(righe.every((r) => r.utente === null || ids.has(r.utente)), "(F12) nel registro le persone sono solo id d'invito");
  controlla(righe.filter((r) => r.evento === "pillola_consegnata" && r.utente === A.id).length === INFO.quota, `(F12) pillole consegnate al tester A nel registro: ${INFO.quota}`);
  codiceUscita = errori.length ? 1 : 0;
} catch (e) {
  errori.push("interrotto: " + e.message + " " + String(e.stack || "").split("\n")[1]);
}
for (const p of passi) console.log(p);
console.log(`\n${passi.length} passi, ${errori.length} errori (azioni interrotte dalla chiusura della sessione: ${interruzioniAccesso})`);
for (const e of errori) console.log("ERRORE:", e);
if (avvisi.length) console.log(`AVVISI: ${avvisi.join(" | ")}`);
if (errori.length && erroreServer) console.log(`--- server (ultime righe) ---\n${erroreServer.slice(-3000)}`);
await chiudiTutto();
process.exit(errori.length ? 1 : codiceUscita);
