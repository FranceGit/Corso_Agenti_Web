// Prova della disposizione delle lezioni su Chrome VERO (headless), contro il server di collaudo.
// Uso, dalla radice del progetto:
//   JSDOM_DIR=<cartella con node_modules/puppeteer-core> node tests_js/layout_chrome.mjs --porta 8811 \
//        --python <python del venv> --chrome <eseguibile di Chrome> --uscita <cartella esiti e foto>
// Opzioni: --livelli 1,2 (default entrambi)  --solo P1.3,PO4.1 (solo alcune lezioni)  --senza-foto
//          --lingua it|en (lingua in cui si apre l'interfaccia, default it: LINGUA_PREDEFINITA qui sotto; le lingue
//          ammesse sono quelle che il server elenca in /api/lingue). La pagina la riceve come la sceglie app.js:
//          dalla preferenza salvata nel browser (localStorage «corso_lingua»). Il controllo (4) prova sempre tutte le
//          lingue, partendo da quella scelta.
// Il server di collaudo avviato dallo script si spegne SEMPRE alla fine: esito verde, difetti, errore, Ctrl+C o
// SIGTERM (per esempio il tetto di tempo di chi lancia). Non e' staccato dal gruppo di processi dello script.
//
// Lo script avvia esercizi/collaudo/server_collaudo.py sulla porta indicata (stato in una cartella temporanea),
// entra con il codice stub, apre ogni lezione interattiva di entrambi i livelli e, per ogni risoluzione, controlla:
//  (1) la colonna ① e l'inizio dell'animazione sono visibili insieme all'apertura del passo, senza scorrere,
//      e tutte le finestre del banco stanno nello schermo;
//  (2) la numerazione delle finestre segue l'ordine di lettura spaziale (dall'alto in basso, poi da sinistra a destra);
//  (3) nessun elemento della lezione esce dalla sua finestra (ne' dal riquadro SVG che lo contiene);
//  (4) nessun testo «null», «undefined», «NaN», «[object » visibile (in ogni passo, IT ed EN); ammesse solo le frasi
//      scritte cosi' dagli autori nella lezione (la parola usata come termine tecnico);
//  (5) nessuna parola spezzata a meta' fra due righe (il caso «Veloci / tà»).
// Esito su <uscita>/esito_layout.txt, codice d'uscita 0 (tutto verde) / 1 (difetti) / 2 (errore di avvio).
// Foto: una per lezione a 1600x900 in <uscita>/<pid>.png; misure della colonna ② in <uscita>/misure_colonna2.json.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ------------------------------------------------------------------ parametri della prova (dichiarati qui)
const RISOLUZIONI = [[1280, 800], [1440, 900], [1600, 900], [1920, 1080]];
const RISOLUZIONE_FOTO = "1600x900";
const ACCESSO = { email: "layout@esempio.it", codice: "DEMO-AGENTI" }; // codice stub di config/piattaforma.json (account.codici_stub)
const PAROLE_VIETATE = /\bnull\b|\bundefined\b|\bNaN\b|\[object /;
const TOLLERANZA_PX = 1.5;      // arrotondamenti dei sotto-pixel
const BANDA_RIGA_PX = 40;       // finestre con il bordo superiore entro questa distanza stanno sulla stessa «riga» di lettura
const MIN_SCENA_VISIBILE_PX = 160; // quanta animazione deve vedersi almeno, dall'alto, all'apertura del passo
const ATTESA_STABILE_MS = 650;  // animazione d'ingresso .entra (.45s) + primo disegno dei componenti
const ATTESA_PASSO_MS = 300;    // cambio di passo per il controllo dei testi: basta il ridisegno, non serve la fine dell'animazione
const TEMPO_AVVIO_SERVER_MS = 60000;
const TEMPO_SPEGNIMENTO_SERVER_MS = 5000; // dopo SIGTERM uvicorn chiude in meno di un secondo; oltre questo tempo SIGKILL
const LINGUA_PREDEFINITA = "it";          // lingua dell'interfaccia senza --lingua (la stessa predefinita del corso)
const CHIAVE_LINGUA = "corso_lingua";     // chiave della preferenza di lingua letta da app.js (CHIAVE_LINGUA in webapp/app.js)

function argomento(nome, obbligatorio = true) {
  const i = process.argv.indexOf(`--${nome}`);
  if (i >= 0 && process.argv[i + 1] !== undefined) return process.argv[i + 1];
  if (obbligatorio) { console.error(`manca l'argomento --${nome}`); process.exit(2); }
  return null;
}
const PORTA = Number(argomento("porta"));
const PYTHON = argomento("python");
const CHROME = argomento("chrome");
const USCITA = argomento("uscita");
const LIVELLI = (argomento("livelli", false) || "1,2").split(",").map(Number);
const SOLO = argomento("solo", false) ? new Set(argomento("solo", false).split(",")) : null;
const FOTO = !process.argv.includes("--senza-foto");
const LINGUA = argomento("lingua", false) || LINGUA_PREDEFINITA;
if (!process.env.JSDOM_DIR) { console.error("manca JSDOM_DIR (cartella con node_modules/puppeteer-core)"); process.exit(2); }
const puppeteer = createRequire(path.join(process.env.JSDOM_DIR, "/"))("puppeteer-core");
fs.mkdirSync(USCITA, { recursive: true });

const BASE = `http://127.0.0.1:${PORTA}`;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const righe = [];
const difetti = [];
const misureColonna2 = {};
const scrivi = (s) => { righe.push(s); console.log(s); };

// ------------------------------------------------------------------ server di collaudo
// la porta deve essere libera: con un server gia' acceso (di un altro collaudo) la prova misurerebbe file e testi non suoi
try {
  await fetch(`${BASE}/api/lingue`);
  console.error(`porta ${PORTA} gia' occupata: spegni l'altro server o scegli un'altra porta`);
  process.exit(2);
} catch (e) { /* libera: si prosegue */ }
const cartellaStato = fs.mkdtempSync(path.join(os.tmpdir(), "layout_chrome_"));
// non staccato (detached: false): resta nel gruppo di processi dello script, cosi' anche chi uccide il gruppo intero
// (tetto di tempo, Ctrl+C nel terminale) spegne il server; uvicorn senza --workers e' un solo processo.
const server = spawn(PYTHON, [path.join(RADICE, "esercizi", "collaudo", "server_collaudo.py"), String(PORTA), cartellaStato],
  { cwd: RADICE, stdio: ["ignore", "ignore", "pipe"], detached: false });
let erroreServer = "";
server.stderr.on("data", (d) => { erroreServer += d.toString(); });
const serverFermo = new Promise((r) => server.once("exit", r));
let browser = null;
let chiusura = null;
function chiudiTutto() {
  // una sola chiusura anche se arrivano piu' segnali; ogni passo e' protetto, cosi' un errore non salta i successivi
  chiusura ??= (async () => {
    if (browser) { try { await browser.close(); } catch (e) { /* gia' chiuso */ } browser = null; }
    if (server.exitCode === null && server.signalCode === null) {
      try { server.kill("SIGTERM"); } catch (e) { /* gia' spento */ }
      const tempo = await Promise.race([serverFermo.then(() => false), pausa(TEMPO_SPEGNIMENTO_SERVER_MS).then(() => true)]);
      if (tempo) {
        console.error(`il server di collaudo non si e' fermato in ${TEMPO_SPEGNIMENTO_SERVER_MS} ms: SIGKILL`);
        try { server.kill("SIGKILL"); } catch (e) { /* gia' spento */ }
        await serverFermo;
      }
    }
    fs.rmSync(cartellaStato, { recursive: true, force: true });
  })();
  return chiusura;
}
for (const segnale of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(segnale, async () => { console.error(`${segnale}: chiudo browser e server di collaudo`); await chiudiTutto(); process.exit(2); });
}
// ultima rete, sincrona: se il processo esce per una strada imprevista il server non resta acceso
process.on("exit", () => { if (server.exitCode === null && server.signalCode === null) { try { server.kill("SIGKILL"); } catch (e) { /* gia' spento */ } } });

async function aspettaServer() {
  const fine = Date.now() + TEMPO_AVVIO_SERVER_MS;
  while (Date.now() < fine) {
    if (server.exitCode !== null) throw new Error(`il server di collaudo si e' fermato: ${erroreServer.slice(-800)}`);
    try { if ((await fetch(`${BASE}/api/lingue`)).ok) return; } catch (e) { /* non ancora */ }
    await pausa(250);
  }
  throw new Error("il server di collaudo non risponde");
}

// ------------------------------------------------------------------ misure nella pagina (eseguite dentro Chrome)
function misuraNellaPagina(args) {
  const { tolleranza, banda, minScena } = args;
  const vw = innerWidth, vh = innerHeight;
  const finestre = [...document.querySelectorAll("#area-scheda [data-finestra]")]
    .map((n) => ({ n, numero: Number(n.dataset.finestra), r: n.getBoundingClientRect() }));
  const rett = (r) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  const esito = { vw, vh, scroll: Math.round(scrollY), finestre: finestre.map((f) => ({ numero: f.numero, classe: f.n.className, ...rett(f.r) })), problemi: [] };
  const p = (s) => esito.problemi.push(s);
  if (finestre.length < 3) { p(`solo ${finestre.length} finestre numerate`); return esito; }
  // (1) visibili insieme
  const uno = finestre.find((f) => f.numero === 1);
  const scena = finestre.find((f) => f.n.classList.contains("finestra-scena"));
  if (!uno || !scena) p("manca la finestra ① o la finestra dell'animazione");
  else {
    if (uno.r.top < -tolleranza || uno.r.bottom > vh + tolleranza) p(`(1) colonna ① non intera nello schermo: ${Math.round(uno.r.top)}..${Math.round(uno.r.bottom)} su ${vh}`);
    if (scena.r.top < -tolleranza || scena.r.top + Math.min(minScena, scena.r.height) > vh) p(`(1) animazione non visibile con la colonna ①: inizia a ${Math.round(scena.r.top)} su ${vh}`);
  }
  for (const f of finestre) {
    if (f.r.bottom > vh + tolleranza || f.r.right > vw + tolleranza || f.r.top < -tolleranza || f.r.left < -tolleranza) {
      p(`(1) finestra ${f.numero} fuori dallo schermo: ${JSON.stringify(rett(f.r))} su ${vw}x${vh}`);
    }
  }
  // (2) numerazione = ordine di lettura spaziale
  const lettura = [...finestre].sort((a, b) => (Math.abs(a.r.top - b.r.top) <= banda ? a.r.left - b.r.left : a.r.top - b.r.top)).map((f) => f.numero);
  const atteso = [...finestre].map((f) => f.numero).sort((a, b) => a - b);
  if (lettura.join() !== atteso.join()) p(`(2) ordine di lettura spaziale ${lettura.join(",")} invece di ${atteso.join(",")}`);
  // targa del numero: elemento .targa della shell (disposizione a colonne) o ::before (classica); alta almeno 24 px,
  // con l'etichetta testuale, appoggiata all'angolo in alto a sinistra della sua finestra
  for (const f of finestre) {
    const targa = document.querySelector(`#area-scheda .targa[data-numero-finestra="${f.numero}"]`);
    if (targa) {
      const t = targa.getBoundingClientRect();
      if (t.height < 24) p(`(2) targa della finestra ${f.numero} alta ${Math.round(t.height)} px (< 24)`);
      if (!targa.querySelector(".targa-nome") || !targa.querySelector(".targa-nome").textContent.trim()) p(`(2) targa della finestra ${f.numero} senza etichetta`);
      if (targa.querySelector(".targa-numero").textContent.trim() !== String(f.numero)) p(`(2) targa della finestra ${f.numero} con il numero sbagliato`);
      if (Math.abs(t.left - f.r.left) > 40 || Math.abs(t.top + t.height / 2 - f.r.top) > 6) p(`(2) targa della finestra ${f.numero} lontana dal suo angolo`);
    } else {
      const badge = getComputedStyle(f.n, "::before");
      if (badge.content === "none" || parseFloat(badge.height) < 24) p(`(2) badge della finestra ${f.numero} assente o piccolo (${badge.height})`);
    }
  }
  // (3) nessun elemento esce dalla sua finestra
  const SALTA = new Set(["defs", "clippath", "mask", "marker", "pattern", "title", "desc", "lineargradient", "radialgradient", "stop", "option", "script", "style", "filter"]);
  const fuori = (r, c) => r.left < c.left - tolleranza || r.right > c.right + tolleranza || r.top < c.top - tolleranza || r.bottom > c.bottom + tolleranza;
  for (const f of finestre) {
    const uscite = [];
    for (const el of f.n.querySelectorAll("*")) {
      const tag = el.tagName.toLowerCase();
      if (SALTA.has(tag) || el.closest("defs, clipPath, mask, marker, pattern, option, select")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 && r.height < 1) continue;
      // anche gli elementi trasparenti (opacity 0) contano: sono pronti a comparire e non devono stare fuori posto
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      // contenitore che taglia: un riquadro SVG, oppure un antenato con overflow diverso da visible
      let taglio = f.n; let scorrevole = false;
      for (let x = el.parentElement; x && x !== f.n; x = x.parentElement) {
        if (x instanceof SVGSVGElement) { taglio = x; break; }
        const cs = getComputedStyle(x);
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
          scorrevole = /auto|scroll/.test(cs.overflowX + cs.overflowY);
          taglio = x; break;
        }
      }
      if (scorrevole) continue; // riquadro scorrevole voluto dal componente: raggiungibile scorrendo
      const c = taglio.getBoundingClientRect();
      // la finestra stessa scorre in verticale (la shell la limita all'altezza dello schermo): dentro di lei conta
      // solo il verso orizzontale, perche' nessuno deve scorrere di lato per leggere un comando o un esito
      const finestraScorre = taglio === f.n && /auto|scroll/.test(getComputedStyle(f.n).overflowY);
      const esce = finestraScorre ? r.left < c.left - tolleranza || r.right > c.right + tolleranza : fuori(r, c);
      if (esce) {
        const nome = `${tag}${el.id ? "#" + el.id : ""}${typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).join(".") : el.className && el.className.baseVal ? "." + el.className.baseVal.trim().split(/\s+/).join(".") : ""}`;
        const testo = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
        uscite.push(`${nome}${testo ? ` «${testo}»` : ""} ${JSON.stringify(rett(r))} fuori da ${taglio === f.n ? "finestra" : taglio.tagName.toLowerCase()} ${JSON.stringify(rett(taglio.getBoundingClientRect()))}`);
      }
    }
    // gli elementi annidati ripetono lo stesso difetto: si riportano i primi
    if (uscite.length) p(`(3) finestra ${f.numero}: ${uscite.length} elementi escono; primi: ${uscite.slice(0, 3).join(" | ")}`);
  }
  // (5) nessuna parola spezzata a meta' fra due righe (il caso «Veloci / tà»)
  const spezzate = [];
  const giro = document.createTreeWalker(document.getElementById("area-scheda"), NodeFilter.SHOW_TEXT);
  for (let t = giro.nextNode(); t; t = giro.nextNode()) {
    const el = t.parentElement;
    if (!el || el.closest("svg, select, option, script, style") || !el.checkVisibility({ visibilityProperty: true })) continue;
    // solo le parole vere (fra spazi, fatte di lettere): indirizzi, URL e codici lunghi possono andare a capo dove serve
    for (const m of t.textContent.matchAll(/\S+/gu)) {
      const parola = m[0].match(/^[«“"(]*(\p{L}{4,})[»”").,;:!?]*$/u);
      if (!parola) continue;
      const inizio = m.index + m[0].indexOf(parola[1]);
      const rg = document.createRange();
      rg.setStart(t, inizio); rg.setEnd(t, inizio + parola[1].length);
      const righe = new Set([...rg.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)));
      if (righe.size > 1) spezzate.push(`«${parola[1]}» in ${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className ? "." + el.className.split(" ")[0] : ""}`);
    }
  }
  if (spezzate.length) p(`(5) parole spezzate a meta': ${[...new Set(spezzate)].slice(0, 6).join(", ")}${spezzate.length > 6 ? ` (+${spezzate.length - 6})` : ""}`);
  return esito;
}

function testiVietatiNellaPagina(args) {
  const { regola, ammesse } = args;
  const re = new RegExp(regola);
  // una frase scritta dagli autori nella lezione che usa la parola come termine tecnico (es. «possono valere null»)
  const dagliAutori = (testo) => ammesse.some((a) => testo.includes(a) || a.includes(testo.trim()));
  const area = document.getElementById("principale");
  const trovati = [];
  const giro = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
  for (let t = giro.nextNode(); t; t = giro.nextNode()) {
    const el = t.parentElement;
    if (!el || !re.test(t.textContent)) continue;
    if (el.closest("script, style, option")) continue;
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    if (dagliAutori(t.textContent)) continue;
    trovati.push(`«${t.textContent.trim().slice(0, 70)}» in ${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""}`);
  }
  // attributi visibili come testo (title, aria-label dei comandi)
  for (const el of area.querySelectorAll("[title], [aria-label]")) {
    for (const a of ["title", "aria-label"]) if (el.getAttribute(a) && re.test(el.getAttribute(a)) && !dagliAutori(el.getAttribute(a))) trovati.push(`attributo ${a}=«${el.getAttribute(a).slice(0, 60)}»`);
  }
  return trovati;
}

function colonnaDue() {
  const s = document.querySelector("#area-scheda .finestra-scena");
  if (!s) return null;
  const cs = getComputedStyle(s);
  const r = s.getBoundingClientRect();
  const utileW = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  // altezza utile = quella che la cella della griglia concede alla scena (fino al bordo superiore della finestra ④ o al fondo del banco)
  const cella = s.parentElement.getBoundingClientRect();
  const sotto = document.querySelector("#area-scheda .finestra-spiegazioni");
  const fondo = sotto && sotto.getBoundingClientRect().top > r.top ? sotto.getBoundingClientRect().top - parseFloat(getComputedStyle(s.parentElement).rowGap || 0) : cella.bottom;
  return { larghezza: Math.round(utileW), altezza_disponibile: Math.round(fondo - r.top - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)), altezza_attuale: Math.round(r.height) };
}

// ------------------------------------------------------------------ navigazione
async function apriLezione(page, voce) {
  await page.evaluate((id) => {
    const b = [...document.querySelectorAll(".laterale .voce")].find((x) => x.querySelector(".sigla") && x.querySelector(".sigla").textContent === id);
    if (!b) throw new Error(`voce ${id} assente nella barra laterale`);
    b.click();
  }, voce.pid);
  await page.waitForFunction(() => document.querySelector("#area-scheda .banco.canone") && document.querySelector("#area-scheda .narrazione h2"), { timeout: 15000 });
  if (voce.laboratorio) {
    await page.evaluate(() => document.querySelector('.schede-tab [data-scheda="laboratorio"]').click());
    await page.waitForFunction(() => document.querySelector('.schede-tab [data-scheda="laboratorio"][aria-selected="true"]')
      && document.querySelector("#area-scheda .banco.canone") && document.querySelector("#area-scheda .narrazione h2"), { timeout: 15000 });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await pausa(ATTESA_STABILE_MS);
}

async function passi(page) {
  return page.evaluate(() => document.querySelectorAll("#area-scheda .narrazione .puntini button").length);
}

async function vaiAlPasso(page, k) {
  await page.evaluate((i) => document.querySelectorAll("#area-scheda .narrazione .puntini button")[i].click(), k);
  await pausa(ATTESA_PASSO_MS);
}

async function cambiaLingua(page, l) {
  await page.evaluate((x) => [...document.querySelectorAll(".testata .lingue button")].find((b) => b.textContent === x.toUpperCase()).click(), l);
  await page.waitForFunction((x) => document.documentElement.lang === x, { timeout: 10000 }, l);
  await pausa(ATTESA_STABILE_MS);
}

/** Frasi scritte dagli autori nella lezione (narrazione, scenario) che contengono una parola vietata: sono ammesse. */
async function frasiAutori(page, livello, voce, lingua) {
  return page.evaluate(async (liv, pid, lab, l, regola) => {
    const base = liv === 2 ? "/api/officina" : "/api";
    const d = await (await fetch(`${base}/pillole/${encodeURIComponent(pid)}?lingua=${l}`, { credentials: "same-origin" })).json();
    const re = new RegExp(regola);
    const frasi = [];
    const visita = (x) => {
      if (typeof x === "string") { if (re.test(x)) frasi.push(x.trim()); }
      else if (Array.isArray(x)) x.forEach(visita);
      else if (x && typeof x === "object") Object.values(x).forEach(visita);
    };
    visita(lab ? d.laboratorio : d.lezione);
    return frasi;
  }, livello, voce.pid, voce.laboratorio, lingua, PAROLE_VIETATE.source);
}

async function lezioniDelLivello(page, livello) {
  return page.evaluate(async (liv) => {
    const base = liv === 2 ? "/api/officina" : "/api";
    const d = await (await fetch(`${base}/percorso?lingua=it`, { credentials: "same-origin" })).json();
    const voci = [];
    for (const pid of d.anelli.flatMap((a) => a.spicchi.filter((s) => s.ha_lezione).map((s) => s.pillola))) {
      const p = await (await fetch(`${base}/pillole/${encodeURIComponent(pid)}?lingua=it`, { credentials: "same-origin" })).json();
      voci.push({ pid, laboratorio: false, nome: pid });
      if (p.laboratorio) voci.push({ pid, laboratorio: true, nome: `${pid}_laboratorio` });
    }
    return voci;
  }, livello);
}

// ------------------------------------------------------------------ prova
let codice = 0;
try {
  await aspettaServer();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars"] });
  const page = await browser.newPage();
  const erroriPagina = [];
  page.on("pageerror", (e) => erroriPagina.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") erroriPagina.push(m.text()); });
  await page.setViewport({ width: 1600, height: 900 });
  const lingue = (await (await fetch(`${BASE}/api/lingue`)).json()).lingue;
  if (!lingue.includes(LINGUA)) throw new Error(`--lingua ${LINGUA}: il server ammette solo ${lingue.join(", ")}`);
  // la lingua arriva alla pagina come la sceglie app.js all'avvio: dalla preferenza salvata nel browser
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await page.evaluate((k, l) => localStorage.setItem(k, l), CHIAVE_LINGUA, LINGUA);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction((l) => document.documentElement.lang === l, { timeout: 10000 }, LINGUA);
  await page.waitForSelector("#email");
  await page.type("#email", ACCESSO.email);
  await page.type("#codice", ACCESSO.codice);
  await page.click("form button[type=submit]");
  await page.waitForSelector(".laterale .voce .sigla", { timeout: 15000 });
  scrivi(`# Prova della disposizione su Chrome vero — ${new Date().toISOString()}`);
  scrivi(`# risoluzioni: ${RISOLUZIONI.map((r) => r.join("x")).join(", ")}; livelli: ${LIVELLI.join(", ")}; lingua: ${LINGUA}`);
  let lezioniProvate = 0;
  for (const livello of LIVELLI) {
    if (livello === 2) {
      await page.evaluate(() => document.getElementById("voce-livello-2").click());
      await page.waitForFunction(() => document.getElementById("voce-livello-1"), { timeout: 15000 });
    }
    const elenco = (await lezioniDelLivello(page, livello)).filter((v) => !SOLO || SOLO.has(v.pid))
      .sort((a, b) => a.nome.localeCompare(b.nome, "it", { numeric: true }));
    scrivi(`\n## Livello ${livello}: ${elenco.length} lezioni`);
    for (const voce of elenco) {
      const pid = voce.nome;
      lezioniProvate += 1;
      const problemi = [];
      erroriPagina.length = 0;
      misureColonna2[pid] = {};
      for (const [w, hgt] of RISOLUZIONI) {
        await page.setViewport({ width: w, height: hgt });
        await apriLezione(page, voce);
        const m = await page.evaluate(misuraNellaPagina, { tolleranza: TOLLERANZA_PX, banda: BANDA_RIGA_PX, minScena: MIN_SCENA_VISIBILE_PX });
        for (const x of m.problemi) problemi.push(`[${w}x${hgt}] ${x}`);
        misureColonna2[pid][`${w}x${hgt}`] = { colonna2: await page.evaluate(colonnaDue), finestre: m.finestre };
        if (FOTO && `${w}x${hgt}` === RISOLUZIONE_FOTO) await page.screenshot({ path: path.join(USCITA, `${pid}.png`) });
      }
      // (4) testi vietati in ogni passo, in tutte le lingue a partire da quella scelta (a 1600x900)
      await page.setViewport({ width: 1600, height: 900 });
      for (const lingua of [LINGUA, ...lingue.filter((l) => l !== LINGUA)]) {
        if (lingua !== LINGUA) await cambiaLingua(page, lingua);
        const ammesse = await frasiAutori(page, livello, voce, lingua);
        await apriLezione(page, voce);
        const n = await passi(page);
        for (let k = 0; k < n; k++) {
          if (k > 0) await vaiAlPasso(page, k);
          for (const x of await page.evaluate(testiVietatiNellaPagina, { regola: PAROLE_VIETATE.source, ammesse })) problemi.push(`[${lingua} passo ${k + 1}] (4) ${x}`);
        }
        if (lingua !== LINGUA) await cambiaLingua(page, LINGUA);
      }
      for (const e of erroriPagina) problemi.push(`errore nella pagina: ${e.slice(0, 160)}`);
      const unici = [...new Set(problemi)];
      if (unici.length) { difetti.push(pid); scrivi(`NO ${pid}`); for (const x of unici) scrivi(`   ${x}`); }
      else scrivi(`OK ${pid}`);
    }
    if (livello === 2) {
      await page.evaluate(() => document.getElementById("voce-livello-1").click());
      await page.waitForFunction(() => document.getElementById("voce-livello-2"), { timeout: 15000 });
    }
  }
  fs.writeFileSync(path.join(USCITA, "misure_colonna2.json"), JSON.stringify(misureColonna2, null, 1));
  scrivi(`\n${lezioniProvate} lezioni provate, ${difetti.length} con difetti${difetti.length ? ": " + difetti.join(", ") : ""}`);
  codice = difetti.length || lezioniProvate === 0 ? 1 : 0;
} catch (e) {
  scrivi(`ERRORE DI AVVIO: ${e.message}`);
  codice = 2;
} finally {
  fs.writeFileSync(path.join(USCITA, "esito_layout.txt"), righe.join("\n") + "\n");
  await chiudiTutto();
}
process.exit(codice);
