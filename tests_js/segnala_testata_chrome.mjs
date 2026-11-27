// Prova su Chrome VERO (headless) del pulsante «Segnala» nella testata (MESSAGGI-SEGNALA, decisione di France 27/11/2026).
// Uso, dalla radice del progetto:
//   JSDOM_DIR=<cartella con node_modules/puppeteer-core> node tests_js/segnala_testata_chrome.mjs --porta 9583 \
//        --python <python del venv> --chrome <eseguibile di Chrome> --uscita <cartella esiti e foto>
// Avvia esercizi/collaudo/server_collaudo.py PORTA CARTELLA --segnala (profilo alpha con accesso stub e segnalazioni
// accese: l'Officina e' aperta dalla deroga alpha) e, in IT e in EN, a ogni larghezza di LARGHEZZE, in ogni vista di
// VISTE (mappa, scheda aperta, scheda aperta con la barra «Missioni» aperta sopra, esercizi, Officina: mappa, briefing e
// scheda aperta) controlla:
//  (1) il pulsante c'e', uno solo, figlio diretto della testata, intero dentro la finestra del browser, su una riga;
//  (2) geometria: il suo rettangolo non si sovrappone a NESSUN altro elemento visibile della pagina (esclusi solo i suoi
//      antenati, che lo contengono, e i suoi figli) oltre TOLLERANZA_PX; nei punti di una griglia dentro il pulsante
//      (dentro l'ellisse inscritta: gli angoli sono tondi) l'elemento in cima (elementFromPoint) e' sempre il pulsante;
//  (3) gli altri elementi della testata restano interi dentro la finestra (il pulsante non spinge fuori «Esci»);
//  (4) l'etichetta si vede sopra LARGHEZZA_SOLO_ICONA px; sotto resta l'icona, con il nome in aria-label e title;
//  (5) la pagina d'accesso (dopo «Esci») non ha il pulsante.
// Foto in <uscita>/*.png; esito in <uscita>/esito_segnala_testata.txt, misure in <uscita>/misure_segnala_testata.json.
// Codice d'uscita 0 (verde) / 1 (difetti) / 2 (errore di avvio). Il server si spegne sempre alla fine.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INTERFACCIA = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "interfaccia.json"), "utf8"));
// parametri della prova (dichiarati qui)
const LARGHEZZE = [[1280, 800], [1440, 900], [1920, 1080], [900, 800]];  // le tre del mandato + schermo stretto (< 960 px)
const LARGHEZZA_SOLO_ICONA = 960;  // la stessa soglia di app.css (@media (max-width: 960px): resta solo l'icona)
const LINGUE = ["it", "en"];
const CHIAVE_LINGUA = "corso_lingua";  // preferenza di lingua letta da app.js (CHIAVE_LINGUA in webapp/app.js)
const ACCESSO = { email: "segnala@esempio.it", codice: "DEMO-AGENTI" };  // codice stub di config/piattaforma.json
const TOLLERANZA_PX = 0.5;  // arrotondamenti dei sotto-pixel
const PUNTI_GRIGLIA = 5;    // punti per lato della griglia di elementFromPoint dentro il pulsante
const ATTESA_MS = 20000;
const ATTESA_STABILE_MS = 700;  // animazioni d'ingresso (.45s) + primo disegno dei componenti
const FOTO = {  // vista|larghezza|lingua -> nome della foto
  "mappa|1440|it": "10_testata_it_mappa_1440.png",
  "mappa|1440|en": "11_testata_en_mappa_1440.png",
  "scheda|1440|it": "12_scheda_aperta_it_1440.png",
  "scheda|1920|en": "13_scheda_aperta_en_1920.png",
  "missioni|1280|it": "14_scheda_con_missioni_aperte_it_1280.png",
  "officina_scheda|1440|en": "15_officina_scheda_en_1440.png",
  "esercizi|1280|en": "16_esercizi_en_1280.png",
  "mappa|900|it": "17_schermo_stretto_it_900.png",
};

function argomento(nome) {
  const i = process.argv.indexOf(nome);
  if (i < 0 || !process.argv[i + 1]) { console.error(`manca ${nome}`); process.exit(2); }
  return process.argv[i + 1];
}
const PORTA = Number(argomento("--porta"));
const PYTHON = argomento("--python");
const CHROME = argomento("--chrome");
const USCITA = argomento("--uscita");
if (!process.env.JSDOM_DIR) { console.error("manca JSDOM_DIR (cartella con node_modules/puppeteer-core)"); process.exit(2); }
const puppeteer = createRequire(path.join(process.env.JSDOM_DIR, "/"))("puppeteer-core");
fs.mkdirSync(USCITA, { recursive: true });
const BASE = `http://127.0.0.1:${PORTA}`;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const passi = [];
const errori = [];
const misure = [];
function controlla(cond, descrizione) {
  passi.push(`${cond ? "OK " : "NO "} ${descrizione}`);
  if (!cond) errori.push(descrizione);
  return cond;
}

try { await fetch(`${BASE}/api/lingue`); console.error(`porta ${PORTA} gia' occupata`); process.exit(2); } catch (e) { /* libera */ }
const cartella = fs.mkdtempSync(path.join(os.tmpdir(), "segnala_testata_"));
const server = spawn(PYTHON, [path.join(RADICE, "esercizi", "collaudo", "server_collaudo.py"), String(PORTA), cartella, "--segnala"],
  { cwd: RADICE, stdio: ["ignore", "ignore", "pipe"] });
let erroreServer = "";
server.stderr.on("data", (d) => { erroreServer += d.toString(); });
let browser = null;
async function chiudiTutto() {
  if (browser) await browser.close().catch(() => {});
  if (server.exitCode === null) server.kill("SIGTERM");
  fs.rmSync(cartella, { recursive: true, force: true });
}
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, async () => { await chiudiTutto(); process.exit(1); });
process.on("exit", () => { if (server.exitCode === null) { try { server.kill("SIGKILL"); } catch (e) { /* gia' spento */ } } });

let acceso = false;
for (let i = 0; i < 180 * 4 && server.exitCode === null; i++) {
  try { if ((await fetch(`${BASE}/api/lingue`)).ok) { acceso = true; break; } } catch (e) { /* non ancora */ }
  await pausa(250);
}
if (!acceso) { console.log(`server di collaudo non acceso\n${erroreServer.slice(-2000)}`); await chiudiTutto(); process.exit(2); }

/** Misura nella pagina: (1)-(4). Restituisce {rettangolo, problemi[]}. */
function misuraNellaPagina(tolleranza, puntiGriglia) {
  const b = document.getElementById("segnala-pulsante");
  const problemi = [];
  if (!b) return { problemi: ["pulsante assente"] };
  if (document.querySelectorAll("#segnala-pulsante").length !== 1) problemi.push("piu' di un pulsante");
  const testata = document.querySelector(".testata");
  if (b.parentElement !== testata) problemi.push("non e' figlio diretto della testata");
  const rb = b.getBoundingClientRect();
  if (rb.left < -tolleranza || rb.top < -tolleranza || rb.right > innerWidth + tolleranza || rb.bottom > innerHeight + tolleranza) {
    problemi.push(`fuori dalla finestra: ${JSON.stringify(rb)}`);
  }
  const etichetta = b.querySelector(".segnala-etichetta");
  const etichettaVisibile = etichetta && getComputedStyle(etichetta).display !== "none";
  if (etichettaVisibile) {
    const righe = etichetta.getClientRects().length;
    if (righe !== 1) problemi.push(`etichetta su ${righe} righe`);
  }
  const visibile = (el) => {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const sovrapposti = [];
  for (const el of document.querySelectorAll("body *")) {
    if (el === b || b.contains(el) || el.contains(b) || !visibile(el)) continue;
    const r = el.getBoundingClientRect();
    const w = Math.min(r.right, rb.right) - Math.max(r.left, rb.left);
    const h = Math.min(r.bottom, rb.bottom) - Math.max(r.top, rb.top);
    if (w > tolleranza && h > tolleranza) {
      sovrapposti.push(`${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${el.className && typeof el.className === "string" ? `.${el.className.trim().split(/\s+/).join(".")}` : ""} (${Math.round(w)}x${Math.round(h)} px)`);
    }
  }
  if (sovrapposti.length) problemi.push(`si sovrappone a: ${sovrapposti.slice(0, 6).join(", ")}${sovrapposti.length > 6 ? ` (+${sovrapposti.length - 6})` : ""}`);
  let coperti = 0, esaminati = 0;
  for (let i = 0; i < puntiGriglia; i++) {
    for (let j = 0; j < puntiGriglia; j++) {
      const x = rb.left + ((i + 0.5) * rb.width) / puntiGriglia;
      const y = rb.top + ((j + 0.5) * rb.height) / puntiGriglia;
      // solo i punti dentro l'ellisse inscritta: il pulsante ha gli angoli tondi (border-radius) e Chrome li rispetta
      // anche in elementFromPoint (gli angoli fuori dalla curva appartengono alla testata, non sono una copertura)
      const dx = (x - (rb.left + rb.width / 2)) / (rb.width / 2), dy = (y - (rb.top + rb.height / 2)) / (rb.height / 2);
      if (dx * dx + dy * dy > 1) continue;
      esaminati++;
      const sopra = document.elementFromPoint(x, y);
      if (!sopra || !(sopra === b || b.contains(sopra))) coperti++;
    }
  }
  if (coperti || !esaminati) problemi.push(`coperto in ${coperti}/${esaminati} punti`);
  const fuori = [...testata.children].filter((el) => visibile(el)).map((el) => [el, el.getBoundingClientRect()])
    .filter(([, r]) => r.left < -tolleranza || r.right > innerWidth + tolleranza).map(([el]) => el.className || el.tagName);
  if (fuori.length) problemi.push(`elementi della testata fuori dalla finestra: ${fuori.join(", ")}`);
  return {
    problemi,
    rettangolo: { x: Math.round(rb.left), y: Math.round(rb.top), w: Math.round(rb.width), h: Math.round(rb.height) },
    etichetta: Boolean(etichettaVisibile), nome: b.getAttribute("aria-label"), title: b.getAttribute("title"),
    testo: b.textContent,
  };
}

const vistaPronta = {
  mappa: () => document.querySelector(".mappa-svg, .mappa") && !document.querySelector("#area-scheda"),
  scheda: () => document.querySelector("#area-scheda .banco.canone") && document.querySelector("#area-scheda .narrazione h2"),
  esercizi: () => document.querySelector(".voce-esercizi.attiva"),
  briefing: () => document.querySelector(".voce-briefing.attiva"),
};

async function aspetta(page, nome) {
  await page.waitForFunction(vistaPronta[nome], { timeout: ATTESA_MS });
  await page.evaluate(() => window.scrollTo(0, 0));
  await pausa(ATTESA_STABILE_MS);
}
async function clic(page, selettore) {
  await page.evaluate((s) => { const el = document.querySelector(s); if (!el) throw new Error(`manca ${s}`); el.click(); }, selettore);
}
async function apriPrimaScheda(page) {
  await page.evaluate(() => {
    const voci = [...document.querySelectorAll(".laterale .voce[data-pillola]")];
    if (!voci.length) throw new Error("nessuna voce nella barra laterale");
    voci[0].click();
  });
  await aspetta(page, "scheda");
}
async function tornaAllaMappa(page) {
  await page.evaluate(() => { const el = document.querySelector(".laterale .voce-mappa, #voce-mappa"); if (el) el.click(); });
}

/** Le viste: [nome, come arrivarci (dalla vista precedente), larghezze in cui ha senso]. */
const VISTE = [
  ["mappa", async () => {}, null],
  ["scheda", async (p) => apriPrimaScheda(p), null],
  // sotto i 1700 px la scheda ritira la barra laterale: si apre sopra il banco con «Missioni» (finestra a comparsa)
  ["missioni", async (p) => {}, (w) => w < 1700],
  ["esercizi", async (p) => { await clic(p, "#voce-esercizi"); await aspetta(p, "esercizi"); }, null],
  ["officina_mappa", async (p) => {
    await clic(p, "#voce-livello-2");
    await p.waitForFunction(() => document.getElementById("voce-livello-1"), { timeout: ATTESA_MS });
    await pausa(ATTESA_STABILE_MS);
  }, null],
  ["officina_briefing", async (p) => {
    if (await p.$("#voce-briefing")) { await clic(p, "#voce-briefing"); await aspetta(p, "briefing"); }
  }, null],
  ["officina_scheda", async (p) => apriPrimaScheda(p), null],
];

let codice = 1;
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars"] });
  for (const lingua of LINGUE) {
    const contesto = await browser.createBrowserContext();
    const page = await contesto.newPage();
    const erroriPagina = [];
    page.on("pageerror", (e) => erroriPagina.push(e.message));
    await page.setViewport({ width: LARGHEZZE[0][0], height: LARGHEZZE[0][1] });
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    await page.evaluate((k, l) => localStorage.setItem(k, l), CHIAVE_LINGUA, lingua);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#email", { timeout: ATTESA_MS });
    controlla(!(await page.$("#segnala-pulsante")), `[${lingua}] pagina d'accesso: nessun «Segnala»`);
    await page.type("#email", ACCESSO.email);
    await page.type("#codice", ACCESSO.codice);
    await page.click("form button[type=submit]");
    await page.waitForSelector(".testata #segnala-pulsante", { timeout: ATTESA_MS });
    await aspetta(page, "mappa");
    for (const [vista, arriva, ammessa] of VISTE) {
      await arriva(page);
      for (const [w, hgt] of LARGHEZZE) {
        if (ammessa && !ammessa(w)) continue;
        await page.setViewport({ width: w, height: hgt });
        await pausa(ATTESA_STABILE_MS);
        if (vista === "missioni") {  // la barra laterale a comparsa sopra il banco, aperta con il bottone «Missioni»
          await page.evaluate(() => { const b = document.getElementById("apri-missioni"); if (b && getComputedStyle(b).display !== "none" && !document.querySelector(".corpo.laterale-aperta")) b.click(); });
          await pausa(ATTESA_STABILE_MS);
        }
        const m = await page.evaluate(misuraNellaPagina, TOLLERANZA_PX, PUNTI_GRIGLIA);
        const solaIcona = w <= LARGHEZZA_SOLO_ICONA;
        if (solaIcona === m.etichetta) m.problemi.push(solaIcona ? "etichetta visibile sotto la soglia" : "etichetta nascosta sopra la soglia");
        if (m.nome !== INTERFACCIA.segnala[lingua] || m.title !== INTERFACCIA.segnala[lingua]) m.problemi.push(`nome accessibile ${m.nome}/${m.title}`);
        misure.push({ lingua, vista, larghezza: w, ...m });
        controlla(m.problemi.length === 0, `[${lingua}] ${vista} ${w}x${hgt}: «Segnala» ${JSON.stringify(m.rettangolo)}${m.problemi.length ? ` — ${m.problemi.join("; ")}` : ""}`);
        const nomeFoto = FOTO[`${vista}|${w}|${lingua}`];
        if (nomeFoto) await page.screenshot({ path: path.join(USCITA, nomeFoto) });
        if (vista === "missioni") {
          await page.evaluate(() => { const b = document.getElementById("apri-missioni"); if (b && document.querySelector(".corpo.laterale-aperta")) b.click(); });
          await pausa(ATTESA_STABILE_MS / 2);
        }
      }
      if (vista === "scheda" || vista === "missioni") await page.setViewport({ width: LARGHEZZE[0][0], height: LARGHEZZE[0][1] });
    }
    // un ridisegno completo (cambio di lingua e ritorno) lascia un solo pulsante, con l'etichetta della lingua
    const altra = LINGUE.find((l) => l !== lingua);
    await page.evaluate((x) => [...document.querySelectorAll(".testata .lingue button")].find((b) => b.textContent === x.toUpperCase()).click(), altra);
    await page.waitForFunction((x) => document.documentElement.lang === x, { timeout: ATTESA_MS }, altra);
    await pausa(ATTESA_STABILE_MS);
    const dopo = await page.evaluate(() => [...document.querySelectorAll("#segnala-pulsante")].map((b) => b.getAttribute("aria-label")));
    controlla(dopo.length === 1 && dopo[0] === INTERFACCIA.segnala[altra], `[${lingua}] cambio di lingua: un solo «Segnala», etichetta ${altra} (${dopo.join(", ")})`);
    // «Esci»: pagina d'accesso senza pulsante
    await page.evaluate((t) => [...document.querySelectorAll(".testata button")].find((b) => b.textContent === t).click(), INTERFACCIA.esci[altra]);
    await page.waitForSelector("#email", { timeout: ATTESA_MS });
    controlla(!(await page.$("#segnala-pulsante")), `[${lingua}] dopo «Esci»: pagina d'accesso senza «Segnala»`);
    controlla(erroriPagina.length === 0, `[${lingua}] nessun errore di pagina (${erroriPagina.join(" | ")})`);
    await contesto.close();
  }
  fs.writeFileSync(path.join(USCITA, "misure_segnala_testata.json"), JSON.stringify(misure, null, 1));
  codice = errori.length ? 1 : 0;
} catch (e) {
  errori.push(`interrotto: ${e.message}`);
  codice = 2;
}
const righe = [...passi, "", `${passi.length} passi, ${errori.length} errori`, ...errori.map((e) => `ERRORE: ${e}`)];
fs.writeFileSync(path.join(USCITA, "esito_segnala_testata.txt"), righe.join("\n") + "\n");
console.log(righe.join("\n"));
if (errori.length && erroreServer) console.log(`--- server ---\n${erroreServer.slice(-2000)}`);
await chiudiTutto();
process.exit(codice);
