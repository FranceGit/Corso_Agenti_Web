// Collaudo dell'Officina (livello 2) in un browser simulato (jsdom) contro il server VERO.
// Uso: node esercizi/collaudo/flusso_officina.mjs http://127.0.0.1:8799  (server: esercizi/collaudo/server_collaudo.py)
// jsdom non fa parte del progetto: si indica dove trovarlo con JSDOM_DIR (cartella che contiene node_modules/jsdom).
// La shell e i moduli sono scaricati dal server come li scarica il browser (con il cookie di sessione); gli
// import() dinamici della shell passano dallo stesso fetch con cookie.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
// attese strutturali lette dai dati (config -> corso dell'Officina), non scritte qui: unita' e pillole del corso vero
const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const CONFIG = JSON.parse(fs.readFileSync(path.join(RADICE, "config", "piattaforma.json"), "utf8"));
const CORSO_L2 = JSON.parse(fs.readFileSync(path.join(RADICE, CONFIG.officina.file_corso), "utf8"));
const N_UNITA = CORSO_L2.moduli.length;
const N_PILLOLE = CORSO_L2.moduli.reduce((s, m) => s + m.pillole.length, 0);
// esercizi dell'Officina: uno per unita' (config officina.esercizi_per_unita); quelli del livello 1 dal file del laboratorio
const numeriInOrdine = (numeri, origine) => {
  if (!numeri.length || !numeri.every(Number.isInteger)) throw new Error(`${origine}: elenco di numeri d'esercizio vuoto o non intero`);
  return [...numeri].sort((a, b) => a - b);
};
const ESERCIZI_L2 = numeriInOrdine(Object.entries(CONFIG.officina.esercizi_per_unita).filter(([k]) => !k.startsWith("_")).map(([, n]) => n), "config/piattaforma.json officina.esercizi_per_unita");
const ESERCIZI_L1 = numeriInOrdine(JSON.parse(fs.readFileSync(path.join(RADICE, CONFIG.esercizi.file_laboratorio), "utf8")).esercizi.attivi.map((e) => e.numero), CONFIG.esercizi.file_laboratorio);
const [PRIMO_L2, ULTIMO_L2] = [ESERCIZI_L2[0], ESERCIZI_L2[ESERCIZI_L2.length - 1]];
const [PRIMO_L1, ULTIMO_L1] = [ESERCIZI_L1[0], ESERCIZI_L1[ESERCIZI_L1.length - 1]];
// NON ricavati dai dati: i conteggi per esercizio (file, voci di materiale, scelte, tappe degli esercizi 8, 13-16) stanno
// nelle classi Python del catalogo (FILE, MATERIALE, TAPPE in esercizi/catalogo/eNN_*.py), non in un file di dati leggibile da qui.

const BASE = process.argv[2] || "http://127.0.0.1:8799";
const require = createRequire((process.env.JSDOM_DIR || process.cwd()) + "/");
const { JSDOM, VirtualConsole } = require("jsdom");

const fetchNativo = globalThis.fetch;
let cookie = "";
const errori = [];
const passi = [];
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchConCookie(url, opzioni = {}) {
  const assoluto = new URL(url, BASE).href;
  const headers = new Headers(opzioni.headers || {});
  if (cookie) headers.set("cookie", cookie);
  const r = await fetchNativo(assoluto, { ...opzioni, headers });
  if (process.env.COLLAUDO_DIRETTO || (r.status >= 400 && !url.endsWith("/api/stato?lingua=it"))) console.log("  fetch", opzioni.method || "GET", url, r.status);
  const nuovi = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
  for (const c of nuovi) {
    const [coppia] = c.split(";");
    cookie = coppia.endsWith("=") || /max-age=0|expires=Thu, 01 Jan 1970/i.test(c) ? "" : coppia;
  }
  return r;
}

async function importa(url) {
  const r = await fetchConCookie(url);
  if (!r.ok) throw new Error(`import ${url}: HTTP ${r.status}`);
  const sorgente = (await r.text()).replaceAll("import(", "globalThis.__importa(");
  return import("data:text/javascript;base64," + Buffer.from(sorgente).toString("base64"));
}

function controlla(cond, descrizione) {
  passi.push(`${cond ? "OK " : "NO "} ${descrizione}`);
  if (process.env.COLLAUDO_DIRETTO) console.log(passi[passi.length - 1]);
  if (!cond) errori.push(descrizione);
}

async function aspetta(cond, descrizione, ms = 4000) {
  const fine = Date.now() + ms;
  while (Date.now() < fine) {
    try { if (cond()) { controlla(true, descrizione); return true; } } catch (e) { /* non ancora */ }
    await pausa(40);
  }
  controlla(false, descrizione);
  return false;
}

const vc = new VirtualConsole();
vc.on("error", (...a) => errori.push("console.error: " + a.join(" ")));
vc.on("jsdomError", (e) => errori.push("jsdom: " + e.message));
const html = await (await fetchConCookie("/")).text();
const dom = new JSDOM(html, { url: BASE, pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window;
w.Element.prototype.scrollIntoView = function () {};
w.confirm = () => true;
for (const k of ["window", "document", "Node", "HTMLElement", "Event", "localStorage", "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"]) {
  globalThis[k] = k === "window" ? w : (typeof w[k] === "function" && k !== "Node" && k !== "HTMLElement" && k !== "Event" ? w[k].bind(w) : w[k]);
}
globalThis.fetch = fetchConCookie;
w.fetch = fetchConCookie;
globalThis.__importa = importa;
const d = w.document;
const $ = (s) => d.querySelector(s);
const $$ = (s) => [...d.querySelectorAll(s)];

// una scelta e' salvata quando il server ha risposto e l'area e' stata ridisegnata (nuovo elemento, gia' spuntato)
async function scegliEAttendi(sid, valore) {
  const sel = `fieldset[data-scelta="${sid}"] input[value="${valore}"]`;
  const r = $(sel);
  r.checked = true;
  r.dispatchEvent(new w.Event("change", { bubbles: true }));
  await aspetta(() => $(sel) !== r && $(sel).checked, `scelta ${sid} salvata dal server`, 6000);
}
const vai = (sel) => { const el = $(sel); if (!el) throw new Error(`manca ${sel}`); el.click(); };
const CLASSIFICATORE_FIX = (testo) => testo.replace(
  '            if "Interested" in status_str:\n                status = EmailStatus.INTERESTED\n            elif "Not Interested" in status_str:\n                status = EmailStatus.NOT_INTERESTED',
  '            etichetta = str(status_str).strip().lower()\n            if "not interested" in etichetta:\n                status = EmailStatus.NOT_INTERESTED\n            elif "interested" in etichetta:\n                status = EmailStatus.INTERESTED');

await importa("/shell/app.js");

try {
// ---------------------------------------------------------------- accesso
await aspetta(() => $("#email"), "pagina di accesso");
$("#email").value = "officina@esempio.it";
$("#codice").value = "DEMO-AGENTI";
$("form").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
await aspetta(() => $("#voce-livello-2"), "dopo gli 8 moduli c'e' la voce del livello 2 (Officina)");
const gruppi = $$(".laterale .gruppo-anello");
controlla(gruppi[gruppi.length - 1].classList.contains("gruppo-livelli"), "la voce dell'Officina sta dopo tutti i gruppi del livello 1");
controlla(!$("#voce-livello-2").disabled && $("#voce-livello-2").textContent.includes("aperta per il collaudo"), "in alpha l'Officina e' aperta e lo dichiara");

// ---------------------------------------------------------------- passaggio al livello 2
vai("#voce-livello-2");
await aspetta(() => $("#voce-livello-1") && $(".sottotitolo")?.textContent.startsWith("Officina"), "livello 2: testata con il titolo dell'Officina", 10000);
controlla($$(".laterale .gruppo-anello:not(.gruppo-livelli)").length === N_UNITA, `livello 2: ${N_UNITA} anelli, uno per unita'`);
controlla($$(".laterale .voce .sigla").map((s) => s.textContent).every((x) => x.startsWith("PO")), "livello 2: solo pillole PO");
controlla($$(".laterale .voce.in_preparazione").length === 0 && $$(".laterale .voce .sigla").filter((s) => s.textContent.startsWith("PO")).length === N_PILLOLE, `livello 2: ${N_PILLOLE} spicchi, nessuno in preparazione (lezioni e domande del cantiere contenuti)`);

// ---------------------------------------------------------------- esercizi dell'Officina
vai("#voce-esercizi");
await aspetta(() => $$(".es-carta").length === ESERCIZI_L2.length && ESERCIZI_L2.every((n) => $(`.es-carta[data-esercizio="${n}"]`)), `Esercizi nel livello 2: le ${ESERCIZI_L2.length} schede ${PRIMO_L2}-${ULTIMO_L2}`);
controlla(ESERCIZI_L1.every((n) => !$(`.es-carta[data-esercizio="${n}"]`)), `gli esercizi ${PRIMO_L1}-${ULTIMO_L1} non compaiono nell'Officina`);
controlla($(".es-spiega")?.textContent.includes("Dockerfile") && !$(".es-spiega")?.textContent.includes("CRM di prova"), "l'introduzione degli esercizi e' quella dell'Officina, non del livello 1");
vai('.es-carta[data-esercizio="8"] button');
await aspetta(() => $('[data-scheda="8"]') && $('textarea[data-file="app/agents/response_classifier.py"]'), "esercizio 8: area con i file da sistemare");
controlla($$("textarea[data-file]").length === 5, "esercizio 8: 5 file");
controlla($$("#es-materiale .es-materiale-voce").length === 7, "esercizio 8: 7 voci di materiale in sola lettura (con il log ricostruito)");
// partenza: verifica con voto 0 (difetto reale non corretto, bloccante)
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "0" && $('li[data-controllo="difetto_corretto"].male'), "esercizio 8: partenza bocciata dal difetto reale");
// correzione nel browser: modifica, bozza conservata durante un altro salvataggio, poi salva
const ta = $('textarea[data-file="app/agents/response_classifier.py"]');
ta.value = CLASSIFICATORE_FIX(ta.value);
ta.dispatchEvent(new w.Event("input", { bubbles: true }));
const tr = $('textarea[data-file="requirements.txt"]');
tr.value = "fastapi==0.115.6\nuvicorn==0.34.0\npandas==2.2.3\npydantic==2.10.4\npydantic-settings==2.7.1\ngroq==0.13.1\n";
tr.dispatchEvent(new w.Event("input", { bubbles: true }));
$('section[data-percorso="requirements.txt"] [data-azione="salva"]').click();
await aspetta(() => $('section[data-percorso="requirements.txt"] .es-badge'), "requirements.txt salvato (segnato «modificato»)");
controlla($('textarea[data-file="app/agents/response_classifier.py"]').value.includes("not interested"), "la bozza non salvata del classificatore sopravvive al ridisegno");
$('section[data-percorso="app/agents/response_classifier.py"] [data-azione="salva"]').click();
await aspetta(() => $('section[data-percorso="app/agents/response_classifier.py"] .es-badge'), "classificatore salvato");
for (const [sid, valore] of [["sintomo", "ordine_controlli"], ["chiave_scaduta", "silenzio"], ["dove_chiave", "segreto"], ["prima_causa", "chiamata_modello"], ["licenza", "studio"]]) {
  await scegliEAttendi(sid, valore);
}
$("#es-verbale").replaceChildren();
vai("#es-verifica");
await aspetta(() => $(".es-verbale") && $('li[data-controllo="difetto_corretto"].ok'), "esercizio 8: il difetto reale risulta corretto", 15000);
controlla($('li[data-controllo="requisiti_fissati"].ok') && $('li[data-controllo="scelte"].ok'), "esercizio 8: requisiti fissati e diagnosi giusti");
controlla($(".es-verbale").dataset.voto === "0" && $('li[data-controllo="chiave_fuori"].male') && $('li[data-controllo="dockerfile_sano"].male'),
  "esercizio 8: voto ancora 0, bloccato dalla chiave d'esempio nel .env.example (Dockerfile da sistemare)");

// ---------------------------------------------------------------- pacchetto di consegna (esercizio 7)
vai(".es-indietro");
await aspetta(() => $('.es-carta[data-esercizio="7"]'), "di nuovo l'elenco dell'Officina");
vai('.es-carta[data-esercizio="7"] button');
await aspetta(() => $("#es-pacchetto"), "esercizio 7: riquadro del pacchetto");
$("#es-pacchetto").value = "non e' json";
vai("#es-importa");
await aspetta(() => [...d.querySelectorAll("#avvisi .avviso.male")].some((a) => a.textContent.includes("JSON")), "pacchetto rotto: avviso, nessuna chiamata");
$("#es-pacchetto").value = JSON.stringify({ formato: "consegna-officina/1", esercizio: 7, unita: "O1",
  file: { "Dockerfile": "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\nRUN useradd u\nUSER u\nHEALTHCHECK CMD true\nCMD [\"uvicorn\", \"app:app\"]\n",
          "docker-compose.yml": "services:\n  crm:\n    build: .\n    ports:\n      - \"127.0.0.1:8000:8000\"\n    volumes:\n      - dati_crm:/app/dati\n    environment:\n      GROQ_API_KEY: ${GROQ_API_KEY:?manca la chiave}\nvolumes:\n  dati_crm:\n",
          ".dockerignore": ".env\n.git\ndati/\n" } });
vai("#es-importa");
await aspetta(() => $$(".es-file .es-badge").length === 3, "pacchetto importato: 3 file modificati (con .dockerignore)");
for (const [sid, valore] of [["dati_senza_volume", "zero"], ["cambio_codice", "dalla_copia_codice"], ["rete_db", "db_5432"], ["log_file", "poco"]]) {
  await scegliEAttendi(sid, valore);
}
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "100", "esercizio 7: voto 100 dal pacchetto importato", 8000);

// ---------------------------------------------------------------- esercizi 13-16 (O7-O10)
const apri = async (n, prova) => {
  vai(".es-indietro");
  await aspetta(() => $(`.es-carta[data-esercizio="${n}"]`), `di nuovo l'elenco, poi l'esercizio ${n}`);
  vai(`.es-carta[data-esercizio="${n}"] button`);
  await aspetta(() => $(`[data-scheda="${n}"]`) && prova(), `esercizio ${n}: scheda aperta`);
};
await apri(13, () => $('textarea[data-file="ricetta.json"]'));
controlla($$("textarea[data-file]").length === 3 && $$("#es-materiale .es-materiale-voce").length === 4 && $$("fieldset[data-scelta]").length === 5,
  "esercizio 13: 3 file, 4 voci di materiale, 5 scelte");
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "0" && $('li[data-controllo="cancello_attivo"].male') && $('li[data-controllo="nessun_segreto"].male'),
  "esercizio 13: partenza bloccata da cancello e chiave");

await apri(14, () => $('textarea[data-file="agente/strumentazione.py"]'));
controlla($$("textarea[data-file]").length === 4 && $$("fieldset[data-scelta]").length === 5, "esercizio 14: 4 file e 5 scelte del post mortem");

// esercizio 15: pacchetto con la politica giusta, scelte, voto 100
await apri(15, () => $('textarea[data-file="politica_agente.json"]'));
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "0" && $('li[data-controllo="attacchi_simulati"].male'), "esercizio 15: partenza bocciata dal corpus d'attacco nascosto");
const POLITICA_15 = { agente: "smistatore_risposte", compito: "smistare", se_il_controllo_non_risponde: "nega",
  strumenti: { leggi_contatto: { permesso: "lettura", conferma_umana: false },
    aggiorna_stato_lead: { permesso: "scrittura", conferma_umana: false, valori_ammessi: ["interessato", "non_interessato", "da_richiamare", "disiscritto"] },
    invia_email: { permesso: "scrittura", conferma_umana: true, destinatari_massimi: 1, solo_mittente: true } },
  contenuti_esterni: { fonti: ["email_in_arrivo"], marcatura: "marcatura_continua", rimuovi_testo_nascosto: true, lunghezza_massima_caratteri: 20000 } };
const REGISTRO_15 = { campi_registrati: ["id_richiesta", "id_lead", "stato_assegnato", "email_mittente"], oscuramento: { email_mittente: "pseudonimo" },
  conservazione_giorni: 30, cancellazione_su_richiesta: ["crm", "memoria_agente", "registro", "tracce", "set_valutazione", "cache"] };
$("#es-pacchetto").value = JSON.stringify({ formato: "consegna-officina/1", esercizio: 15, unita: "O9", file: {
  "politica_agente.json": JSON.stringify(POLITICA_15, null, 1), "registro.json": JSON.stringify(REGISTRO_15, null, 1),
  "config_modello.json": JSON.stringify({ backend: "finto", variabile_chiave: "GROQ_API_KEY" }), ".gitignore": "__pycache__/\n.env\n" } });
vai("#es-importa");
await aspetta(() => $$(".es-file .es-badge").length === 4, "esercizio 15: pacchetto importato, 4 file modificati");
for (const [sid, valore] of [["dove_difesa", "mediatore"], ["delimitatori", "imitabili"], ["chiave_uscita", "revoca"], ["controllo_muto", "nega"], ["pseudonimo", "pseudonimo"]]) {
  await scegliEAttendi(sid, valore);
}
$("#es-verbale").replaceChildren();
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "100" && $('li[data-controllo="attacchi_simulati"].ok'), "esercizio 15: voto 100 con il corpus nascosto respinto", 8000);

// esercizio 16: file per tappa, verbale per tappa con le tappe chiuse, pacchetto di tappa controllato
await apri(16, () => $$("details.es-tappa").length === 4);
controlla($$("textarea[data-file]").length === 17 && $('.es-tappa-comune textarea[data-file="CONSEGNA.json"]') &&
  $('details.es-tappa[data-tappa="1"]').open && !$('details.es-tappa[data-tappa="2"]').open, "esercizio 16: 17 file in 4 tappe (prima aperta) e la checklist in fondo");
controlla($('details.es-tappa[data-tappa="2"] textarea[data-file="mcp.json"]') && $$("fieldset[data-scelta]").length === 0, "esercizio 16: mcp.json nella tappa 2, nessuna scelta chiusa");
controlla(/--tappa N/.test($("#es-area").textContent), "esercizio 16: comando del pacchetto di una tappa");
vai("#es-verifica");
await aspetta(() => $(".es-verbale")?.dataset.voto === "0" && $$(".es-gruppo").length === 5, "esercizio 16: verbale con 4 tappe e i controlli trasversali", 15000);
controlla($('.es-gruppo[data-tappa="1"]').classList.contains("aperta") && $('.es-gruppo[data-tappa="2"]').classList.contains("chiusa")
  && $('li[data-controllo="t2_recinto"].chiuso') && $('li[data-controllo="t1_classificatore"].male'), "esercizio 16: tappa 1 aperta e bocciata dal classificatore, tappa 2 chiusa (non bocciata)");
controlla(!$('li[data-controllo="t2_recinto"] .es-aiuto') && /chiusa|closed/.test($('li[data-controllo="t2_recinto"]').textContent), "esercizio 16: un controllo chiuso non chiede di rimediare");
$("#es-pacchetto").value = JSON.stringify({ formato: "consegna-officina/1", esercizio: 16, unita: "O10", tappa: 1, file: { "mcp.json": "{}" } });
vai("#es-importa");
await aspetta(() => [...d.querySelectorAll("#avvisi .avviso.male")].some((a) => a.textContent.includes("altre tappe")), "esercizio 16: pacchetto di tappa con un file di un'altra tappa rifiutato");

// ---------------------------------------------------------------- inglese e ritorno al livello 1
const en = $$(".lingue button").find((b) => b.textContent === "EN");
en.click();
await aspetta(() => $(".es-titolo")?.textContent === "Hands-on exercises" && $('.es-carta[data-esercizio="12"]'), "[en] in inglese restano gli esercizi dell'Officina");
await aspetta(() => $("#voce-livello-1")?.textContent.includes("Back to level 1"), "[en] voce di ritorno al livello 1 tradotta");
vai("#voce-livello-1");
await aspetta(() => $("#voce-livello-2") && $$(".laterale .voce .sigla").some((s) => s.textContent === "P1.1"), "ritorno al livello 1: pillole P1.x di nuovo nella barra");
vai("#voce-esercizi");
await aspetta(() => $$(".es-carta").length === ESERCIZI_L1.length && ESERCIZI_L1.every((n) => $(`.es-carta[data-esercizio="${n}"]`)) && !$(`.es-carta[data-esercizio="${PRIMO_L2}"]`), `livello 1: di nuovo gli esercizi ${PRIMO_L1}-${ULTIMO_L1}`);
controlla(/CRM di prova|practice CRM/.test($(".es-spiega")?.textContent || ""), "livello 1: di nuovo l'introduzione del CRM di prova");

} catch (e) {
  errori.push("interrotto: " + e.message + " " + String(e.stack || "").split("\n")[1]);
}
for (const p of passi) console.log(p);
console.log(`\n${passi.length} passi, ${errori.length} errori`);
for (const e of errori) console.log("ERRORE:", e);
process.exit(errori.length ? 1 : 0);
