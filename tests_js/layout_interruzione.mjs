// V5 (regola di France del 25/11/2026, percorso.interruzione_anticipata): disposizione su Chrome vero del riquadro
// «scheda interrotta» (webapp/app.js apriInterruzione, CSS .interruzione-*), in italiano e in inglese, a piu' larghezze.
// Avvia server_collaudo.py su una cartella temporanea, entra con il codice stub, apre la prima pillola del livello 1 e
// risponde sempre con la prima opzione finche' la scheda si ferma; poi misura il riquadro.
// Controlli a ogni larghezza e lingua: (1) nessun elemento del riquadro sporge dalla colonna principale (una pagina
// piu larga per testata o barra laterale si annota come AVVISO); (2) il riquadro, ogni voce e
// ogni pulsante stanno dentro la larghezza visibile; (3) i pulsanti non si sovrappongono fra loro; (4) nessun testo
// tagliato (scrollWidth > clientWidth) nelle voci e nei pulsanti; (5) le voci sono allineate a sinistra.
// Uso (dalla radice):  JSDOM_DIR=<cartella con node_modules/puppeteer-core> node tests_js/layout_interruzione.mjs
//                      --porta 8812 --python <python del venv> --chrome <eseguibile di Chrome> --uscita <cartella foto>
// Codice d'uscita: 0 = verde, 1 = almeno un difetto, 2 = errore d'uso o di avvio.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LARGHEZZE = [1440, 1280, 1024, 768, 390];  // da desktop largo a telefono
const ALTEZZA = 900;
const TOLLERANZA_PX = 1;  // arrotondamenti dei rettangoli
const RISPOSTE_MASSIME = 120;  // tetto del ciclo: tre tentativi da 40 risposte al massimo
const TEMPO_MS = { server: 30000, elemento: 15000 };

function argomento(nome) {
  const i = process.argv.indexOf(`--${nome}`);
  if (i >= 0 && process.argv[i + 1] !== undefined) return process.argv[i + 1];
  console.error(`manca l'argomento --${nome}`);
  process.exit(2);
}
const PORTA = Number(argomento("porta"));
const PYTHON = argomento("python");
const CHROME = argomento("chrome");
const USCITA = argomento("uscita");
if (!process.env.JSDOM_DIR) { console.error("manca JSDOM_DIR (cartella con node_modules/puppeteer-core)"); process.exit(2); }
const puppeteer = createRequire(path.join(process.env.JSDOM_DIR, "/"))("puppeteer-core");
const CONFIG = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "piattaforma.json"), "utf8"));
const CODICE = CONFIG.account.codici_stub[0];
const INTERFACCIA = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "interfaccia.json"), "utf8"));
fs.mkdirSync(USCITA, { recursive: true });

const BASE = `http://127.0.0.1:${PORTA}`;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const difetti = [];
const misure = [];
try {
  await fetch(`${BASE}/api/lingue`);
  console.error(`porta ${PORTA} gia' occupata`);
  process.exit(2);
} catch (e) { /* libera */ }
const cartella = fs.mkdtempSync(path.join(os.tmpdir(), "layout_interruzione_"));
const server = spawn(PYTHON, [path.join(RADICE, "esercizi", "collaudo", "server_collaudo.py"), String(PORTA), cartella],
  { cwd: RADICE, stdio: ["ignore", "ignore", "pipe"] });
let erroreServer = "";
server.stderr.on("data", (d) => { erroreServer += d.toString(); });
process.on("exit", () => { if (server.exitCode === null) { try { server.kill("SIGKILL"); } catch (e) { /* spento */ } } });
let browser = null;
async function chiudi() {
  if (browser) { try { await browser.close(); } catch (e) { /* chiuso */ } }
  if (server.exitCode === null) { server.kill("SIGTERM"); await new Promise((r) => server.once("exit", r)); }
  fs.rmSync(cartella, { recursive: true, force: true });
}

function misuraRiquadro() {
  const vw = document.documentElement.clientWidth;
  const problemi = [];
  const p = (s) => problemi.push(s);
  const r = (el) => el.getBoundingClientRect();
  const box = document.getElementById("interruzione");
  if (!box) return { problemi: ["riquadro #interruzione assente"], vw };
  // (1) la pagina non scorre di lato per colpa del riquadro: nessun suo elemento sporge oltre la colonna principale
  // (la larghezza della pagina dipende anche da testata e barra laterale, comuni a tutte le viste: si annota a parte)
  const colonna = document.getElementById("principale").getBoundingClientRect();
  for (const el of box.querySelectorAll("*")) {
    const q = el.getBoundingClientRect();
    if (q.width && q.right > colonna.right + 1) { p(`(1) «${(el.className || el.tagName).toString().slice(0, 30)}» sporge oltre la colonna principale`); break; }
  }
  const sporgenti = [...document.querySelectorAll("body *")].filter((el) => !box.contains(el) && el.getBoundingClientRect().right > vw + 1 && !el.closest("#interruzione"))
    .map((el) => (el.id ? "#" + el.id : el.className || el.tagName).toString().slice(0, 30)).slice(0, 5);
  const dentro = (el, nome) => { const q = r(el); if (q.left < colonna.left - 1 || q.right > colonna.right + 1) p(`(2) ${nome} fuori dalla colonna principale (${Math.round(q.left)}..${Math.round(q.right)})`); };
  dentro(box, "riquadro");
  const voci = [...box.querySelectorAll(".interruzione-voce")];
  voci.forEach((v, i) => dentro(v, `voce ${i + 1}`));
  const pulsanti = [...box.querySelectorAll("button")];
  pulsanti.forEach((b) => dentro(b, `pulsante «${b.textContent.trim()}»`));
  for (let i = 0; i < pulsanti.length; i++) {
    for (let j = i + 1; j < pulsanti.length; j++) {
      const a = r(pulsanti[i]), b = r(pulsanti[j]);
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (x > 1 && y > 1) p(`(3) pulsanti sovrapposti: «${pulsanti[i].textContent.trim()}» e «${pulsanti[j].textContent.trim()}»`);
    }
  }
  for (const el of [...box.querySelectorAll(".interruzione-voce p, .interruzione-voce b, button, h2, #interruzione-spiega")]) {
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== "visible") p(`(4) testo tagliato: «${el.textContent.trim().slice(0, 40)}»`);
  }
  for (const v of voci) if (getComputedStyle(v).textAlign !== "left" && getComputedStyle(v.parentElement).textAlign !== "left") p("(5) voce non allineata a sinistra");
  return { problemi, vw, larghezza_pagina: document.documentElement.scrollWidth, sporgenti_fuori_riquadro: sporgenti, voci: voci.length, pulsanti: pulsanti.length, altezza: Math.round(r(box).height) };
}

try {
  const fine = Date.now() + TEMPO_MS.server;
  for (;;) {
    if (server.exitCode !== null) throw new Error(`server fermo: ${erroreServer.slice(-500)}`);
    try { if ((await fetch(`${BASE}/api/lingue`)).ok) break; } catch (e) { /* non ancora */ }
    if (Date.now() > fine) throw new Error("il server non risponde");
    await pausa(250);
  }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  const pagina = await browser.newPage();
  const erroriJs = [];
  pagina.on("pageerror", (e) => erroriJs.push(e.message));
  await pagina.setViewport({ width: LARGHEZZE[0], height: ALTEZZA });
  await pagina.goto(BASE, { waitUntil: "networkidle0" });
  await pagina.waitForSelector("#email", { timeout: TEMPO_MS.elemento });
  await pagina.type("#email", "layout-interruzione@esempio.it");
  await pagina.type("#codice", CODICE);
  await pagina.click("form button[type=submit]");
  await pagina.waitForSelector(".laterale .voce[data-pillola]", { timeout: TEMPO_MS.elemento });
  const pid = await pagina.$eval(".laterale .voce[data-pillola]:not(.chiusa)", (b) => { b.click(); return b.dataset.pillola; });
  await pagina.waitForFunction(() => [...document.querySelectorAll("#principale .pillola-testa .azioni .btn-primario")].length, { timeout: TEMPO_MS.elemento });
  await pagina.evaluate(() => [...document.querySelectorAll("#principale .pillola-testa .azioni .btn-primario")].at(-1).click());
  let fatto = false;
  for (let i = 0; i < RISPOSTE_MASSIME && !fatto; i++) {
    await pagina.waitForFunction(() => document.getElementById("interruzione") || document.querySelector(".conclusione")
      || (document.querySelector("#opzioni .opzione") && !document.querySelector("#opzioni .opzione").disabled && !document.querySelector("#riscontro .riscontro")),
    { timeout: TEMPO_MS.elemento });
    fatto = await pagina.evaluate(() => {
      if (document.getElementById("interruzione")) return true;
      const ripeti = document.querySelector(".conclusione .btn-primario");
      if (ripeti) { [...document.querySelectorAll(".conclusione .btn-primario")].at(-1).click(); return false; }
      document.querySelector("#opzioni .opzione").click();
      return false;
    });
    if (!fatto) {
      await pagina.waitForFunction(() => document.getElementById("continua") || document.querySelector("#opzioni .opzione:not([disabled])"), { timeout: TEMPO_MS.elemento });
      await pagina.evaluate(() => document.getElementById("continua")?.click());
    }
  }
  if (!fatto) throw new Error(`la scheda ${pid} non si e' interrotta in ${RISPOSTE_MASSIME} risposte`);
  for (const lingua of ["it", "en"]) {
    if (lingua === "en") {
      await pagina.evaluate(() => [...document.querySelectorAll(".lingue button")].find((b) => b.textContent === "EN").click());
      await pagina.waitForFunction((t) => document.getElementById("interruzione-titolo")?.textContent === t, { timeout: TEMPO_MS.elemento }, INTERFACCIA.interruzione_titolo.en);
    }
    for (const larghezza of LARGHEZZE) {
      await pagina.setViewport({ width: larghezza, height: ALTEZZA });
      await pausa(600);  // animazione d'ingresso .entra e ridisposizione
      const m = await pagina.evaluate(misuraRiquadro);
      misure.push({ lingua, larghezza, ...m });
      for (const pr of m.problemi) difetti.push(`[${lingua} ${larghezza}px] ${pr}`);
      await pagina.screenshot({ path: path.join(USCITA, `interruzione_${lingua}_${larghezza}.png`), fullPage: true });
    }
  }
  for (const e of erroriJs) difetti.push(`errore JS: ${e}`);
} catch (e) {
  difetti.push(`interrotto: ${e.message}`);
}
await chiudi();
for (const m of misure) console.log(`${m.lingua} ${m.larghezza}px: voci ${m.voci}, pulsanti ${m.pulsanti}, altezza ${m.altezza}px, problemi ${m.problemi.length}`
  + (m.larghezza_pagina > m.vw + TOLLERANZA_PX ? ` (AVVISO: pagina larga ${m.larghezza_pagina}px per ${m.sporgenti_fuori_riquadro.join(", ")}: testata o barra, non il riquadro)` : ""));
fs.writeFileSync(path.join(USCITA, "layout_interruzione.json"), JSON.stringify({ misure, difetti }, null, 1));
console.log(`\n${misure.length} misure, ${difetti.length} difetti`);
for (const d of difetti) console.log("DIFETTO:", d);
process.exit(difetti.length ? 1 : 0);
