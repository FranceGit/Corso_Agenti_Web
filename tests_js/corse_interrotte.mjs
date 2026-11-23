// V4 FIX-FINALI (23/11/2026, difetto D2 del collaudo finale): comandi premuti A CORSA IN MOTO.
// Uso, dalla radice del progetto:  JSDOM_DIR=<cartella con node_modules/jsdom> node tests_js/corse_interrotte.mjs
//   opzioni: --solo comp1,comp2 (solo questi componenti)   --lingua it|en (default: CRITERIO.lingue_default)
//            --estesa (V5-O2-INTEGRAZIONE: vedi CRITERIO.estesa_why; piu' lenta, da usare con --solo sulle lezioni toccate)
//
// Il difetto: dopo un `await` una lezione toccava i nodi di un disegno che un altro comando aveva gia' rifatto
// (P6.2 schemi_orchestrazione, «Cannot read properties of undefined (reading 'box')»). layout_chrome e misura_testi
// non lo vedono perche' non premono i comandi mentre una corsa e' in moto.
//
// Che cosa fa: per ogni lezione dei due livelli (cartelle lette dalla config), in ogni passo, preme «Avvia» (ogni
// bottone primario della lezione, nella finestra ③ o nella scena) e subito dopo, a corsa in moto, ogni comando della
// finestra ③ (figli del banco che non sono la scena ne' il pannello destro, come in app.js ruoliBanco), con un ritardo
// diverso a ogni coppia per cogliere la corsa in punti diversi; alla fine del passo aspetta che tutte le animazioni
// finiscano. Fallisce su QUALUNQUE errore non gestito: eccezione in un gestore di evento (jsdomError), errore della
// finestra, promessa rifiutata senza gestore (unhandledRejection), eccezione in un callback (uncaughtException).
// Le animazioni (Web Animations) sono simulate con una durata vera ridotta (CRITERIO.scala) e annullabili come nel
// browser (cancel() rifiuta `finished`); requestAnimationFrame e' un macrotask (setImmediate).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const CRITERIO = {
  _why: "Parametri della prova, non dei contenuti: servono a premere i comandi mentre la corsa e' in moto in punti diversi senza far durare la prova ore.",
  scala: 0.01,
  scala_why: "durata simulata = durata dichiarata x scala (un'animazione di 900 ms dura 9 ms): la corsa resta ordinata come nel browser ma la prova finisce in pochi minuti",
  ritardi_ms: [0, 1, 3, 8, 20, 45],
  ritardi_ms_why: "ritardo fra «Avvia» e il comando, a rotazione sulle coppie: 0 = subito, poi punti sempre piu' avanti nella corsa (a scala 0.01, 45 ms sono circa 4,5 s di corsa vera, piu' del giro del collaudo D2 che premeva ogni 3,5 s)",
  dopo_comando_ms: 1,
  dopo_comando_ms_why: "dopo il comando basta un giro di macrotask: la corsa vecchia, annullata, riprende subito (microtask) o al fotogramma dopo (requestAnimationFrame = setImmediate) e un suo errore viene registrato qui; se arriva piu' tardi lo registra comunque la coppia successiva o la quiete di fine passo",
  lingue_default: ["it", "en"],
  lingue_default_why: "tutte e due le lingue: il codice dopo un await e' lo stesso, ma la rotazione dei ritardi continua, quindi in inglese ogni coppia viene colta in un punto diverso della corsa (piu' copertura a parita' di tempo, circa 4 minuti in tutto); --lingua it|en per una sola",
  max_comandi: 40,
  max_comandi_why: "comandi provati per passo, come MAX_COMANDI di misura_testi: bastano a toccare tutti i comandi dei pannelli attuali",
  quiete_max_ms: 4000,
  quiete_max_ms_why: "attesa massima, alla fine di ogni passo, perche' le corse annullate o rilanciate finiscano (animazioni simulate pendenti = 0); oltre si continua (le animazioni infinite, es. i nastri, non contano)",
  estesa_why: "Modalita' --estesa (V5-O2-INTEGRAZIONE, 23/11/2026; difetto visto su Chrome vero in PO2.2: «Cannot read properties of undefined (reading '1')» cambiando passo 2,6 s dopo aver premuto «Nel repo», che non e' un bottone primario): (a) ogni comando visibile della finestra 3 fa anche da avvio (molte corse partono da un comando normale: un selettore, un interruttore); (b) per ogni comando si prova anche il CAMBIO DI PASSO a corsa in moto (dopo il ritardo si applica lo stato del passo successivo, o del precedente se e' l'ultimo), perche' un passo con un'altra vista rifa' il disegno. Le coppie crescono col quadrato dei comandi: per questo non e' la modalita' di default.",
  starter: ".btn-primario",
  starter_why: "«Avvia» e gli altri comandi che fanno partire una corsa (Controlla, Esegui il compito…) sono i bottoni primari della lezione (classe btn-primario del CSS della shell)",
  comandi: "button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=switch], [role=checkbox], [role=radio], [role=tab], [role=option], [role=slider]",
  comandi_why: "gli stessi tipi di CRITERIO_COMANDI.comandi in layout_chrome.mjs (senza link e tabindex, che nelle lezioni non avviano nulla); solo quelli visibili nel passo (non hidden, non display:none con app.css): un comando nascosto lo studente non lo puo' premere",
};

const args = process.argv.slice(2);
const opz = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const solo = opz("--solo") ? new Set(opz("--solo").split(",")) : null;
const lingue = opz("--lingua") ? [opz("--lingua")] : CRITERIO.lingue_default;
for (const l of lingue) if (!["it", "en"].includes(l)) { console.error(`--lingua: «${l}» non ammessa (it, en)`); process.exit(2); }

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(fs.readFileSync(path.join(radice, "config", "piattaforma.json"), "utf8"));
const CARTELLE = [config.percorsi_file.cartella_lezioni, config.officina.cartella_lezioni].map((c) => path.join(radice, c));
const cartellaAnim = path.join(radice, config.percorsi_file.cartella_animazioni);
function risolvi(x, l) {
  if (x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).sort().join() === "en,it") return x[l];
  if (Array.isArray(x)) return x.map((v) => risolvi(v, l));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, risolvi(v, l)]));
  return x;
}

let JSDOM, VirtualConsole;
try {
  if (!process.env.JSDOM_DIR) throw new Error("variabile JSDOM_DIR non impostata");
  ({ JSDOM, VirtualConsole } = createRequire(path.join(process.env.JSDOM_DIR, "/"))("jsdom"));
} catch (e) { console.error(`jsdom non disponibile: ${e.message}`); process.exit(2); }

// ------------------------------------------------------------------ errori non gestiti
const errori = [];
let dove = "avvio";
// se il ciclo resta appeso su una promessa che non si risolve mai, Node esce da solo con codice 0 senza riepilogo:
// qui quell'uscita diventa rossa
let finito = false;
process.on("exit", (codice) => { if (!finito && codice === 0) { console.log(`USCITA PRIMA DELLA FINE (ultimo punto: ${dove})`); process.exitCode = 1; } });
const registra = (tipo, e) => errori.push(`${dove}: ${tipo}: ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : String(e)}`);
process.on("unhandledRejection", (e) => registra("promessa rifiutata senza gestore", e));
process.on("uncaughtException", (e) => registra("eccezione non gestita", e));
const vc = new VirtualConsole();
vc.on("jsdomError", (e) => registra("errore nella pagina", e.detail || e));
vc.on("error", (...a) => { if (a.some((x) => x instanceof Error)) registra("console.error", a.find((x) => x instanceof Error)); });

// con app.css: un comando nascosto (classe .nascosto della shell, display:none) lo studente non lo puo' premere e non si preme
const cssShell = fs.readFileSync(path.join(radice, "webapp", "app.css"), "utf8");
const dom = new JSDOM(`<!doctype html><html><head><style>${cssShell}</style></head><body><div id="radice"><div id="banco"></div></div></body></html>`, { pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window;
w.addEventListener("error", (ev) => registra("errore della finestra", ev.error || ev.message));
w.addEventListener("unhandledrejection", (ev) => registra("promessa rifiutata (finestra)", ev.reason));
w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); // movimento normale: durate vere

// animazioni simulate: finiscono dopo durata x scala, cancel() rifiuta `finished` come nel browser
let pendenti = 0;
w.Element.prototype.animate = function (fotogrammi, o = {}) {
  const t = typeof o === "number" ? { duration: o } : o;
  let fine, rifiuta, timer = null, chiusa = false;
  const finished = new Promise((a, r) => { fine = a; rifiuta = r; });
  finished.catch(() => {}); // come nel browser: il rifiuto di `finished` non e' un errore se nessuno lo aspetta
  const giri = t.iterations ?? 1;
  const anim = {
    finished, onfinish: null, playState: "running",
    cancel() { if (chiusa) return; chiusa = true; if (timer) { clearTimeout(timer); pendenti -= 1; } anim.playState = "idle"; const e = new Error("animazione annullata"); e.name = "AbortError"; rifiuta(e); },
    finish() { if (chiusa) return; chiusa = true; if (timer) { clearTimeout(timer); pendenti -= 1; } anim.playState = "finished"; fine(anim); },
    pause() {}, play() {}, commitStyles() {},
  };
  if (Number.isFinite(giri)) {
    const ms = Math.max(0, ((t.duration || 0) * giri + (t.delay || 0)) * CRITERIO.scala);
    pendenti += 1;
    timer = setTimeout(() => { timer = null; pendenti -= 1; if (chiusa) return; chiusa = true; anim.playState = "finished"; fine(anim); if (anim.onfinish) anim.onfinish(); }, ms);
  }
  return anim;
};
w.Element.prototype.getAnimations = function () { return []; };
w.SVGElement.prototype.getTotalLength = function () { return 100; };
w.SVGElement.prototype.getPointAtLength = function (d) { return { x: d, y: d }; };
w.SVGElement.prototype.getBBox = function () { return { x: 0, y: 0, width: 10, height: 10 }; };
w.HTMLCanvasElement.prototype.getContext = function () { return null; };
const raf = (cb) => { pendenti += 1; return setImmediate(() => { pendenti -= 1; cb(performance.now()); }); };
w.requestAnimationFrame = raf;
w.cancelAnimationFrame = (id) => { clearImmediate(id); };
for (const k of ["window", "document", "Node", "HTMLElement", "SVGElement", "Element", "Event", "MouseEvent", "getComputedStyle", "NodeFilter"]) {
  if (k === "window") globalThis.window = w;
  else if (w[k] !== undefined) globalThis[k] = typeof w[k] === "function" && /^[a-z]/.test(k) ? w[k].bind(w) : w[k];
}
globalThis.requestAnimationFrame = raf;
globalThis.cancelAnimationFrame = w.cancelAnimationFrame;

const kit = await import(pathToFileURL(path.join(radice, "webapp", "kit_animazioni.js")).href);
const contenitore = w.document.getElementById("banco");
const dormi = (ms) => new Promise((r) => setTimeout(r, ms));
async function quiete() {
  const limite = performance.now() + CRITERIO.quiete_max_ms;
  let calme = 0;
  while (performance.now() < limite && calme < 3) { await dormi(2); calme = pendenti === 0 ? calme + 1 : 0; }
}
const nome = (b) => (b.getAttribute("aria-label") || b.textContent || b.name || b.tagName).trim().replace(/\s+/g, " ").slice(0, 30);
function premi(b) {
  if (!b.isConnected || b.disabled) return false;
  if (b.tagName === "SELECT") {
    if (b.options.length < 2) return false;
    b.selectedIndex = (b.selectedIndex + 1) % b.options.length;
    b.dispatchEvent(new w.Event("input", { bubbles: true }));
    b.dispatchEvent(new w.Event("change", { bubbles: true }));
  } else if (b.tagName === "INPUT" && b.type === "range") {
    const min = Number(b.min || 0), max = Number(b.max || 100);
    b.value = String(Number(b.value) >= max ? min : max);
    b.dispatchEvent(new w.Event("input", { bubbles: true }));
    b.dispatchEvent(new w.Event("change", { bubbles: true }));
  } else if ((b.tagName === "INPUT" && !["checkbox", "radio", "button", "submit"].includes(b.type)) || b.tagName === "TEXTAREA") {
    b.value = `${b.value}x`;
    b.dispatchEvent(new w.Event("input", { bubbles: true }));
    b.dispatchEvent(new w.Event("change", { bubbles: true }));
  } else b.click();
  return true;
}
const finestra3 = () => [...contenitore.querySelectorAll(".banco > *")].filter((f) => !f.classList.contains("scena") && !f.classList.contains("destra"));
const visibile = (el) => { for (let x = el; x && x !== contenitore; x = x.parentElement) { if (x.hidden || w.getComputedStyle(x).display === "none" || w.getComputedStyle(x).visibility === "hidden") return false; } return true; };
const comandiF3 = () => finestra3().flatMap((f) => [...f.querySelectorAll(CRITERIO.comandi)]).filter(visibile).slice(0, CRITERIO.max_comandi);
const ESTESA = process.argv.includes("--estesa");
const starters = () => (ESTESA ? comandiF3() : [...contenitore.querySelectorAll(`.banco ${CRITERIO.starter}`)].filter(visibile));

const fileLezioni = CARTELLE.flatMap((c) => fs.existsSync(c) ? fs.readdirSync(c).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(c, f)) : []);
let lezioniProvate = 0, coppie = 0, rotazione = 0, cambiPasso = 0;
const senzaStarter = [];
const errorePrima = errori.length;
for (const f of fileLezioni) {
  const grezza = JSON.parse(fs.readFileSync(f, "utf8"));
  if (solo && !solo.has(grezza.componente)) continue;
  const mod = await import(pathToFileURL(path.join(cartellaAnim, `${grezza.componente}.js`)).href);
  lezioniProvate += 1;
  const primaLezione = errori.length;
  for (const lingua of lingue) {
    const lez = risolvi(grezza, lingua);
    dove = `[${lingua}] ${grezza.componente} (montaggio)`;
    let m;
    try { m = mod.monta(contenitore, lez, { lingua, kit }); } catch (e) { registra("monta", e); continue; }
    try {
      for (const seg of lez.segmenti) {
        dove = `[${lingua}] ${grezza.componente} passo ${seg.id}`;
        if (m && m.applica) m.applica(seg.stato_animazione);
        await quiete();
        const nS = starters().length;
        if (!nS) senzaStarter.push(`[${lingua}] ${grezza.componente} passo ${seg.id}`);
        // ogni coppia (starter, comando) su un passo appena riaperto: la corsa parte, il comando arriva dopo un ritardo
        const nC = comandiF3().length;
        for (let si = 0; si < Math.max(1, nS); si++) {
          for (let ci = 0; ci < nC; ci++) {
            if (m && m.applica) m.applica(seg.stato_animazione);
            const s = starters()[si];
            const c = comandiF3()[ci];
            if (!c) continue;
            const d = CRITERIO.ritardi_ms[rotazione++ % CRITERIO.ritardi_ms.length];
            dove = `[${lingua}] ${grezza.componente} passo ${seg.id}: «${s ? nome(s) : "-"}» poi, dopo ${d} ms, «${nome(c)}»`;
            if (s) premi(s);
            await dormi(d);
            premi(c);
            coppie += 1;
            await dormi(CRITERIO.dopo_comando_ms);
          }
        }
        if (ESTESA && m && m.applica && lez.segmenti.length > 1) {
          // (b) cambio di passo a corsa in moto: comando, ritardo, stato di un altro passo
          const k = lez.segmenti.indexOf(seg);
          const altro = lez.segmenti[k + 1 < lez.segmenti.length ? k + 1 : k - 1];
          for (let ci = 0; ci < nC; ci++) {
            m.applica(seg.stato_animazione);
            const c = comandiF3()[ci];
            if (!c) continue;
            const d = CRITERIO.ritardi_ms[rotazione++ % CRITERIO.ritardi_ms.length];
            dove = `[${lingua}] ${grezza.componente} passo ${seg.id}: «${nome(c)}» poi, dopo ${d} ms, cambio di passo verso ${altro.id}`;
            premi(c);
            await dormi(d);
            m.applica(altro.stato_animazione);
            cambiPasso += 1;
            await dormi(CRITERIO.dopo_comando_ms);
          }
        }
        await quiete();
      }
    } catch (e) {
      registra("eccezione durante i comandi", e);
    } finally {
      dove = `[${lingua}] ${grezza.componente} (smontaggio)`;
      try { if (m && m.distruggi) m.distruggi(); } catch (e) { registra("distruggi", e); }
      await quiete();
      contenitore.replaceChildren();
    }
  }
  console.log(`${errori.length > primaLezione ? "ROSSO" : "ok   "} - ${grezza.componente}`);
}
dove = "fine";
finito = true;
await quiete();
await dormi(20);
if (!lezioniProvate) errori.push("nessuna lezione provata (cartelle o --solo sbagliati?)");
if (!coppie) errori.push("nessun comando premuto a corsa in moto");
console.log(`lezioni provate: ${lezioniProvate}, coppie «Avvia» → comando: ${coppie}, passi senza bottone primario (solo comandi): ${senzaStarter.length}`);
if (ESTESA) console.log(`modalita' estesa: ogni comando fa da avvio; cambi di passo a corsa in moto: ${cambiPasso}`);
if (errori.length > errorePrima || errori.length) {
  const unici = [...new Set(errori)];
  console.log(`ERRORI NON GESTITI: ${unici.length}`);
  for (const e of unici.slice(0, 60)) console.log(`  - ${e}`);
  process.exit(1);
}
console.log(`0 errori non gestiti`);
process.exit(0);
