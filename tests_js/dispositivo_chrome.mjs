// Prova su Chrome VERO (headless) del legame al dispositivo e della finestra «Segnala» (DISPOSITIVO-SEGNALAZIONI).
// Uso, dalla radice del progetto:
//   JSDOM_DIR=<cartella con node_modules/puppeteer-core> node tests_js/dispositivo_chrome.mjs --porta 9581 \
//        --python <python del venv> --chrome <eseguibile di Chrome> --uscita <cartella esiti e foto>
// Avvia esercizi/collaudo/server_collaudo.py PORTA CARTELLA --beta (profilo beta vero: legame in blocco, segnalazioni
// accese, inviti di prova in una cartella temporanea) e due PROFILI di browser separati (createBrowserContext: ognuno
// con il suo IndexedDB, come due browser diversi). Prova, con WebCrypto e IndexedDB veri di Chrome:
//  (1) primo accesso del tester A: la chiave nasce nel magazzino del browser e NON si puo' esportare;
//  (2) ricarica della pagina: si resta dentro; uscita e nuovo accesso dallo stesso browser: si entra (firma della sfida);
//  (3) secondo profilo di browser con lo stesso invito e il codice giusto: rifiutato; MESSAGGI-SEGNALA: un terzo profilo
//      SENZA IndexedDB (come una finestra anonima che nega il magazzino) riceve la STESSA risposta (byte per byte) e lo
//      STESSO testo generico; ne' la risposta ne' il testo contengono le parole di config
//      protezioni.dispositivo.parole_che_rivelano (nel testo a schermo sono ammesse parole_ammesse_nel_testo);
//  (4) finestra «Segnala» con una schermata vera della pagina INCOLLATA (evento paste con l'immagine, come Ctrl+V):
//      ridotta e compressa da Chrome, inviata, salvata dal server; misura del peso delle schermate compresse
//      (mappa, scheda aperta, finestra «Segnala») per il tetto di spazio (config segnalazioni.spazio_totale_byte).
// Foto in <uscita>/*.png; esito in <uscita>/esito_dispositivo_chrome.txt, misure in <uscita>/misure_schermate.json.
// Codice d'uscita 0 (verde) / 1 (difetti) / 2 (errore di avvio). Il server si spegne sempre alla fine.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BETA = JSON.parse(fs.readFileSync(path.join(RADICE, "esercizi", "collaudo", "flusso_beta.json"), "utf8"));
const INTERFACCIA = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "interfaccia.json"), "utf8"));
const PIATTAFORMA = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "piattaforma.json"), "utf8"));
const it = (k) => INTERFACCIA[k].it;
// MESSAGGI-SEGNALA: codice neutro dei rifiuti del legame e parole che non devono arrivare al browser (config)
const LEGAME = PIATTAFORMA.protezioni.dispositivo;
const CODICE_PUBBLICO = LEGAME.risposta_pubblica.codice;
const rivelano = (testo, ammesse = []) => LEGAME.parole_che_rivelano.filter((p) => !ammesse.includes(p) && String(testo).toLowerCase().includes(p));
// parametri della prova (dichiarati qui)
const RISOLUZIONE = { width: 1600, height: 900 };
const RISOLUZIONE_GRANDE = { width: 1920, height: 1080 };  // schermata piu' larga del lato massimo: il browser la riduce
const ATTESA_MS = 20000;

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
function controlla(cond, descrizione) {
  passi.push(`${cond ? "OK " : "NO "} ${descrizione}`);
  if (!cond) errori.push(descrizione);
  return cond;
}

const cartella = fs.mkdtempSync(path.join(os.tmpdir(), "dispositivo_chrome_"));
const server = spawn(PYTHON, [path.join(RADICE, "esercizi", "collaudo", "server_collaudo.py"), String(PORTA), cartella, "--beta"],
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

let acceso = false;
for (let i = 0; i < BETA.flusso.secondi_attesa_server * 4 && server.exitCode === null; i++) {
  try { if ((await fetch(`${BASE}/api/lingue`)).ok) { acceso = true; break; } } catch (e) { /* non ancora */ }
  await pausa(250);
}
if (!acceso) { console.log(`server di collaudo non acceso\n${erroreServer.slice(-2000)}`); await chiudiTutto(); process.exit(2); }
const INFO = JSON.parse(fs.readFileSync(path.join(cartella, BETA.flusso.file_info), "utf8"));
const [A] = INFO.inviti;
let scarto = 0;
const dopoLeFinestre = () => { scarto += INFO.secondi_finestra_limiti + 1; fs.writeFileSync(path.join(cartella, BETA.flusso.file_orologio), String(scarto)); };

async function accedi(pagina, email, codice) {
  await pagina.waitForSelector("#email", { timeout: ATTESA_MS });
  await pagina.$eval("#email", (el, v) => { el.value = v; }, email);
  await pagina.$eval("#codice", (el, v) => { el.value = v; }, codice);
  await pagina.click("form button[type=submit]");
}
const foto = (pagina, nome) => pagina.screenshot({ path: path.join(USCITA, nome) });
async function testoErrore(pagina) {
  return pagina.$eval(".accesso-errore", (el) => el.textContent).catch(() => "");
}
async function aspettaTesto(pagina, atteso) {
  const fine = Date.now() + ATTESA_MS;
  while (Date.now() < fine) { if ((await testoErrore(pagina)) === atteso) return true; await pausa(100); }
  return false;
}
/** Incolla nella finestra «Segnala» una schermata vera (PNG di puppeteer), come Ctrl+V: evento paste con il file. */
async function incollaSchermata(pagina, png) {
  await pagina.evaluate((b64) => {
    const byte = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dati = new DataTransfer();
    dati.items.add(new File([byte], "schermata.png", { type: "image/png" }));
    document.getElementById("segnala-testo").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dati, bubbles: true, cancelable: true }));
  }, png.toString("base64"));
  await pagina.waitForFunction(() => { const a = document.getElementById("segnala-anteprima"); return a && !a.hidden && a.naturalWidth > 0; }, { timeout: ATTESA_MS });
}
async function segnala(pagina, png, testo, nomeFoto) {
  await pagina.click("#segnala-pulsante");
  await pagina.waitForSelector("#segnala-finestra", { timeout: ATTESA_MS });
  await pagina.select("#segnala-categoria", "errore");
  await pagina.type("#segnala-testo", testo);
  await incollaSchermata(pagina, png);
  if (nomeFoto) await foto(pagina, nomeFoto);
  const risposta = pagina.waitForResponse((r) => r.url().endsWith("/api/segnalazioni") && r.request().method() === "POST", { timeout: ATTESA_MS });
  await pagina.click("#segnala-invia");
  const r = await risposta;
  await pagina.waitForFunction(() => !document.getElementById("segnala-finestra"), { timeout: ATTESA_MS });
  return r.status();
}

let codice = 1;
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars"] });
  const profiloA = await browser.createBrowserContext();
  const profiloB = await browser.createBrowserContext();
  const a = await profiloA.newPage();
  await a.setViewport(RISOLUZIONE);
  const consoleErrori = [];
  a.on("pageerror", (e) => consoleErrori.push(e.message));
  // (1) primo accesso
  await a.goto(BASE, { waitUntil: "networkidle0" });
  await a.waitForSelector("#nota-accesso:not([hidden])", { timeout: ATTESA_MS });
  controlla((await a.$eval("#nota-accesso", (el) => el.textContent)) === it("accesso_nota_finestra"), "pagina d'accesso: nota generica «usa il browser di tutti i giorni»");
  await foto(a, "01_pagina_accesso_con_nota.png");
  await accedi(a, A.email, A.codice);
  await a.waitForSelector(".laterale .voce[data-pillola]", { timeout: ATTESA_MS });
  const chiave = await a.evaluate(() => new Promise((risolvi) => {
    const r = indexedDB.open("corso_avvio");
    r.onsuccess = () => {
      const q = r.result.transaction("stato", "readonly").objectStore("stato").get("avvio_v1");
      q.onsuccess = async () => {
        const v = q.result;
        let esportabile = true;
        try { await crypto.subtle.exportKey("pkcs8", v.privata); } catch (e) { esportabile = false; }
        risolvi({ c: Boolean(v && v.privata), extractable: v.privata.extractable, esportabile, tipo: v.privata.type });
      };
    };
  }));
  controlla(chiave.c && chiave.extractable === false && chiave.esportabile === false && chiave.tipo === "private",
    `primo accesso: chiave privata nel magazzino del browser, non esportabile (${JSON.stringify(chiave)})`);
  await foto(a, "02_primo_accesso_dentro.png");
  // (2) ricarica e nuovo accesso dallo stesso browser
  await a.reload({ waitUntil: "load" });
  controlla(Boolean(await a.waitForSelector(".laterale .voce[data-pillola]", { timeout: ATTESA_MS }).catch(() => null)), "ricarica della pagina: si resta dentro");
  dopoLeFinestre();
  await a.evaluate((t) => [...document.querySelectorAll(".testata button")].find((b) => b.textContent === t).click(), it("esci"));
  await accedi(a, A.email, A.codice);
  controlla(Boolean(await a.waitForSelector(".laterale .voce[data-pillola]", { timeout: ATTESA_MS }).catch(() => null)), "uscita e nuovo accesso dallo stesso browser: si entra (firma della sfida)");
  // (3) secondo profilo di browser
  const b = await profiloB.newPage();
  await b.setViewport(RISOLUZIONE);
  await b.goto(BASE, { waitUntil: "load" });
  const rispostaB = b.waitForResponse((r) => r.url().endsWith("/api/accesso"), { timeout: ATTESA_MS });
  await accedi(b, A.email, A.codice);
  const rb = await rispostaB;
  const corpoB = await rb.text();
  controlla(await aspettaTesto(b, it(CODICE_PUBBLICO)), `secondo profilo di browser con lo stesso invito e il codice giusto: «${it(CODICE_PUBBLICO)}»`);
  controlla(rb.status() === 401 && JSON.parse(corpoB).errore === CODICE_PUBBLICO, `risposta dell'API: 401 con il codice neutro (${corpoB})`);
  await foto(b, "03_secondo_browser_messaggio_generico.png");
  // MESSAGGI-SEGNALA: terzo profilo senza IndexedDB (finestra anonima che nega il magazzino)
  const profiloC = await browser.createBrowserContext();
  const c = await profiloC.newPage();
  await c.setViewport(RISOLUZIONE);
  await c.evaluateOnNewDocument(() => { Object.defineProperty(window, "indexedDB", { get() { throw new Error("SecurityError"); } }); });
  await c.goto(BASE, { waitUntil: "load" });
  const rispostaC = c.waitForResponse((r) => r.url().endsWith("/api/accesso"), { timeout: ATTESA_MS });
  await accedi(c, A.email, A.codice);
  const rc = await rispostaC;
  const corpoC = await rc.text();
  controlla(await aspettaTesto(c, it(CODICE_PUBBLICO)), "browser senza magazzino (finestra anonima): lo stesso testo generico");
  controlla(rc.status() === rb.status() && corpoC === corpoB, `risposte dell'API identiche nei due casi (${corpoC})`);
  const intestazioni = (r) => JSON.stringify(Object.entries(r.headers()).filter(([k]) => !["date", "content-length"].includes(k)).sort());
  controlla(intestazioni(rc) === intestazioni(rb), "intestazioni identiche nei due casi");
  const testoB = await testoErrore(b);
  controlla(rivelano(corpoB + intestazioni(rb)).length === 0 && rivelano(testoB, LEGAME.parole_ammesse_nel_testo).length === 0,
    `nessuna parola che rivela la protezione nella risposta e nel testo (${rivelano(corpoB + intestazioni(rb))} ${rivelano(testoB, LEGAME.parole_ammesse_nel_testo)})`);
  await foto(c, "03b_finestra_anonima_messaggio_generico.png");
  await c.setViewport({ width: 1280, height: 800 });
  await foto(c, "03c_messaggio_generico_1280.png");
  await profiloC.close();
  controlla((await a.evaluate(() => fetch("/api/stato?lingua=it").then((r) => r.status))) === 200, "il browser legato resta dentro (nessuna sessione chiusa)");
  // (4) segnalazioni con schermate vere incollate, e peso delle schermate compresse
  dopoLeFinestre();
  await a.waitForSelector(".testata #segnala-pulsante", { timeout: ATTESA_MS });
  await foto(a, "04_mappa_con_segnala_nella_testata.png");
  const stati = [];
  await a.setViewport(RISOLUZIONE_GRANDE);
  const schermataMappa = await a.screenshot();
  await a.setViewport(RISOLUZIONE);
  stati.push(await segnala(a, schermataMappa, "Schermata della mappa (prova su Chrome)", "05_segnala_con_schermata_incollata.png"));
  await foto(a, "06_segnalazione_inviata.png");
  dopoLeFinestre();
  await a.click(`.laterale .voce[data-pillola="${INFO.pillole_l1[0]}"]`);
  await a.waitForSelector(`#principale .sopratitolo[data-pillola="${INFO.pillole_l1[0]}"]`, { timeout: ATTESA_MS });
  await pausa(1500);
  await a.setViewport(RISOLUZIONE_GRANDE);
  const schermataScheda = await a.screenshot();
  await a.setViewport(RISOLUZIONE);
  stati.push(await segnala(a, schermataScheda, "Schermata di una scheda aperta (prova su Chrome)", "07_segnala_su_scheda_aperta.png"));
  dopoLeFinestre();
  await a.click("#segnala-pulsante");
  await a.waitForSelector("#segnala-finestra", { timeout: ATTESA_MS });
  const schermataFinestra = await a.screenshot();
  await a.keyboard.press("Escape");
  stati.push(await segnala(a, schermataFinestra, "Schermata con la finestra Segnala aperta (prova su Chrome)", null));
  controlla(stati.every((s) => s === 200), `tre segnalazioni con schermata incollata inviate: ${stati.join(", ")}`);
  const schermate = path.join(cartella, PIATTAFORMA.segnalazioni.cartella, "schermate");
  const fileJpeg = fs.existsSync(schermate) ? fs.readdirSync(schermate, { recursive: true }).filter((f) => String(f).endsWith(".jpg")) : [];
  const pesi = fileJpeg.map((f) => fs.statSync(path.join(schermate, String(f))).size);
  const misure = fileJpeg.map((f) => { const byte = fs.readFileSync(path.join(schermate, String(f))); return { file: String(f), byte: byte.length }; });
  const massimo = PIATTAFORMA.segnalazioni.immagine.byte_massimi;
  controlla(pesi.length === 3 && pesi.every((p) => p > 0 && p <= massimo), `schermate salvate dal server: ${pesi.length}, pesi ${pesi.join(", ")} byte (massimo ${massimo})`);
  const medio = pesi.length ? Math.round(pesi.reduce((x, y) => x + y, 0) / pesi.length) : 0;
  const quante = medio ? Math.floor(PIATTAFORMA.segnalazioni.spazio_totale_byte / medio) : 0;
  fs.writeFileSync(path.join(USCITA, "misure_schermate.json"), JSON.stringify({ schermate: misure, peso_medio_byte: medio,
    spazio_totale_byte: PIATTAFORMA.segnalazioni.spazio_totale_byte, schermate_che_stanno_col_peso_medio: quante,
    sorgente: `${RISOLUZIONE_GRANDE.width}x${RISOLUZIONE_GRANDE.height} PNG di Chrome, ridotte a ${PIATTAFORMA.segnalazioni.immagine.lato_massimo_px} px`,
    qualita: PIATTAFORMA.segnalazioni.immagine.qualita }, null, 1));
  controlla(consoleErrori.length === 0, `nessun errore di pagina (${consoleErrori.join(" | ")})`);
  codice = errori.length ? 1 : 0;
} catch (e) {
  errori.push(`interrotto: ${e.message}`);
  codice = 2;
}
const righe = [...passi, "", `${passi.length} passi, ${errori.length} errori`, ...errori.map((e) => `ERRORE: ${e}`)];
fs.writeFileSync(path.join(USCITA, "esito_dispositivo_chrome.txt"), righe.join("\n") + "\n");
console.log(righe.join("\n"));
if (errori.length && erroreServer) console.log(`--- server ---\n${erroreServer.slice(-2000)}`);
await chiudiTutto();
process.exit(codice);
