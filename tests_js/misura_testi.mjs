// ALPHA-FIX (1) e (11): controllo che il testo non sbordi dai riquadri e che nessuna regola della shell finisca
// sopra le lezioni. Uso, dalla radice del progetto:  node tests_js/misura_testi.mjs
//
// Quattro parti:
//  1. geometria (finche' P1.3 e' la versione vecchia): le etichette del ciclo di P1.3 (il caso del primo screenshot di
//     France) misurate con la stima dei caratteri del componente, in IT e EN; la P1.3 riscritta col kit delle animazioni
//     (OFFICINA-V2, agente STILE) ha le sue prove geometriche in tests_js/lezioni/ciclo_agente.mjs;
//  2. regole CSS (sempre): una classe della shell scritta "nuda" (es. .avvisi, .corpo) con posizione fissa o griglia
//     non deve coincidere con una classe usata dai componenti delle lezioni (il caso del secondo screenshot: la
//     .avvisi del blueprint P8.6 prendeva position:fixed dalla shell e copriva la tavola);
//  3. DOM simulato (se jsdom e' installato): ogni lezione montata in IT e EN con app.css, nessun elemento del banco
//     in posizione fissa; nel blueprint gli esiti della verifica stanno in un pannello proprio SOTTO la tavola,
//     con scorrimento interno; ogni lezione, passo per passo e dopo un clic su ogni bottone dei comandi, non mostra mai
//     «null», «undefined», «NaN» o «[object …]»;
//  4. disposizione «colonne» delle lezioni (OFFICINA-V2), regole statiche su index.html, app.js, app.css e testi:
//     ordine spaziale delle aree = numerazione, targhe >= 24 px con etichetta IT/EN, riga-guida con i tre riferimenti,
//     banco che sta nello schermo (altezza legata alla finestra, colonne che scorrono), barra laterale ritirabile;
//     e il difetto di P3.2/P3.1/P8.3: nessun append/replaceChildren di un valore che puo' essere null o di un array.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// lezioni del livello 1 e dell'Officina: cartelle lette dalla config (percorsi_file e officina)
const configPiattaforma = JSON.parse(fs.readFileSync(path.join(radice, "config", "piattaforma.json"), "utf8"));
const CARTELLE_LEZIONI = [configPiattaforma.percorsi_file.cartella_lezioni, configPiattaforma.officina.cartella_lezioni].map((c) => path.join(radice, c));
const fileLezione = (nome) => CARTELLE_LEZIONI.map((c) => path.join(c, nome)).find((f) => fs.existsSync(f));
const leggi = (nome) => JSON.parse(fs.readFileSync(fileLezione(nome), "utf8"));
function risolvi(x, l) {
  if (x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).sort().join() === "en,it") return x[l];
  if (Array.isArray(x)) return x.map((v) => risolvi(v, l));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, risolvi(v, l)]));
  return x;
}
let prove = 0;
const prova = async (nome, fn) => { await fn(); prove += 1; console.log("ok -", nome); };

// ------------------------------------------------------------------ 1. geometria delle etichette di P1.3

// STILE (20/11/2026): P1.3 riscritta con il kit delle animazioni (webapp/kit_animazioni.js) in due formati di scena
// («alto» 600x480, «largo» 880x360): la geometria si misura con la stima del kit in ogni formato, testo >= 14 unita'.
const kit = await import(pathToFileURL(path.join(radice, "webapp", "kit_animazioni.js")).href);
const ciclo = await import(pathToFileURL(path.join(radice, "webapp", "animazioni", "ciclo_agente.js")).href);
const sovrapposti = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
for (const lingua of ["it", "en"]) {
  const sc = risolvi(leggi("ciclo_agente.json"), lingua).scenario;
  for (const formato of Object.keys(ciclo.FORMATI)) {
    const VB = ciclo.FORMATI[formato].vb;
    const et = ciclo.geometriaEtichette(sc, kit, formato);
    await prova(`[${lingua}] P1.3 (${formato}): ogni etichetta del ciclo sta dentro la scena (0-${VB.w}) e ha almeno ${kit.TIPO.min_viewbox} unita'`, () => {
      for (const e of et) {
        const r = ciclo.riquadroEtichetta(e, kit);
        assert.ok(r.x0 >= 2 && r.x1 <= VB.w - 2, `«${e.testo}» (${e.id}) va da ${r.x0.toFixed(0)} a ${r.x1.toFixed(0)}`);
        assert.ok(r.y0 >= 2 && r.y1 <= VB.h - 2, `«${e.testo}» fuori in verticale (${e.y})`);
        assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px} unita'`);
      }
    });
    await prova(`[${lingua}] P1.3 (${formato}): nomi degli strumenti nel loro riquadro`, () => {
      for (const e of et.filter((x) => x.strumento)) {
        const r = ciclo.riquadroEtichetta(e, kit);
        assert.ok(r.x0 >= e.riquadro.x0 && r.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal riquadro di ${e.id}: ${r.x1.toFixed(0)} > ${e.riquadro.x1}`);
      }
    });
    await prova(`[${lingua}] P1.3 (${formato}): le didascalie delle fasi non toccano strumenti, nodi, bolla e scheda`, () => {
      for (const e of et.filter((x) => !x.strumento)) for (const f of ciclo.formeFisse(sc, formato)) assert.ok(!sovrapposti(ciclo.riquadroEtichetta(e, kit), f), `«${e.testo}» tocca ${f.id}`);
    });
  }
}
await prova("P1.3: la misura riconosce il caso segnalato (vecchia geometria: «guarda il risultato» usciva a sinistra)", () => {
  // prima: centro x 262, raggio 156, etichetta a 44 px dal nodo, ancorata a destra => x = 62, una sola riga
  const w = kit.larghezzaStimata("guarda il risultato", 11, { grassetto: false });
  assert.ok(62 - w < 0, "con la vecchia geometria la didascalia doveva risultare fuori");
});

// ------------------------------------------------------------------ 2. regole CSS della shell contro le classi delle lezioni

const css = fs.readFileSync(path.join(radice, "webapp", "app.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const cartellaAnim = path.join(radice, "webapp", "animazioni");
const classiLezioni = new Set();
for (const f of fs.readdirSync(cartellaAnim).filter((x) => x.endsWith(".js"))) {
  const js = fs.readFileSync(path.join(cartellaAnim, f), "utf8");
  for (const m of js.matchAll(/class:\s*(["`])([^"`]*)\1/g)) for (const c of m[2].split(/\s+/)) if (/^[a-z][\w-]*$/.test(c)) classiLezioni.add(c);
}
// classi comuni della shell PENSATE per le lezioni (pannelli, comandi, diario...): possono avere regole proprie
const CONDIVISE = new Set(["banco", "pannello", "scena", "segmentato", "verticale", "cursore", "riga", "interruttore", "pericolo", "diario", "voce-diario",
  "chip", "chi", "testo", "fatti", "esito-scheda", "ok", "avviso", "male", "neutro", "elenco-errori", "avviso-cambio", "barra-riproduzione", "velocita",
  "prova-tu", "entra", "nascosto", "sr", "btn", "btn-primario", "btn-fantasma", "scelta", "icona-stato", "vuoto", "errore", "falso", "destra", "scheda", "grande"]);
const PERICOLOSE = /position\s*:\s*(fixed|absolute|sticky)|grid-template-columns|min-height\s*:\s*calc/;
await prova("CSS: nessuna classe 'nuda' della shell con posizione o griglia coincide con una classe delle lezioni", () => {
  const conflitti = [];
  for (const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const corpo = m[2];
    if (!PERICOLOSE.test(corpo)) continue;
    for (const sel of m[1].split(",").map((s) => s.trim())) {
      const nudo = sel.match(/^\.([\w-]+)$/);
      if (nudo && classiLezioni.has(nudo[1]) && !CONDIVISE.has(nudo[1])) conflitti.push(`${sel} { ${corpo.trim().slice(0, 60)} }`);
    }
  }
  assert.deepEqual(conflitti, [], `regole della shell che colpiscono le lezioni:\n${conflitti.join("\n")}`);
});
await prova("CSS: i casi segnalati sono legati alla shell (#avvisi, #radice > .corpo, .laterale .voce)", () => {
  assert.ok(!/(^|\})\s*\.avvisi\s*\{/.test(css), ".avvisi nuda ancora presente");
  assert.ok(!/(^|\})\s*\.corpo\s*\{/.test(css), ".corpo nuda ancora presente");
  assert.ok(/#avvisi\s*\{[^}]*position\s*:\s*fixed/.test(css));
});
await prova("CSS: cura generale del testo (overflow-wrap, min-width dei figli di griglia e dei bottoni a segmenti)", () => {
  assert.match(css, /\.pannello,[^{]*\.opzione[^{]*\{[^}]*overflow-wrap:\s*anywhere/);
  assert.match(css, /\.segmentato button\s*\{[^}]*min-width:\s*0/);
  assert.match(css, /\.banco > \*\s*\{[^}]*min-width:\s*0/);
});

// ------------------------------------------------------------------ 3. DOM simulato con app.css (jsdom)

let JSDOM = null;
// JSDOM_DIR = cartella (su disco locale) che contiene node_modules/jsdom: dal disco di rete il caricamento e' lentissimo
try {
  if (process.env.JSDOM_DIR) ({ JSDOM } = createRequire(path.join(process.env.JSDOM_DIR, "/"))("jsdom"));
  else ({ JSDOM } = await import("jsdom"));
} catch (e) { console.log("jsdom non installato: parte 3 (DOM simulato) saltata"); }
if (JSDOM) {
  const cssTesto = fs.readFileSync(path.join(radice, "webapp", "app.css"), "utf8");
  const dom = new JSDOM(`<!doctype html><html><head><style>${cssTesto}</style></head><body><div id="radice"><div id="banco"></div></div><div id="avvisi" class="avvisi"></div></body></html>`, { pretendToBeVisual: true });
  const w = dom.window;
  w.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  w.Element.prototype.animate = function () { return { cancel() {}, finished: Promise.resolve(), onfinish: null }; };
  w.Element.prototype.getAnimations = function () { return []; };
  w.SVGElement.prototype.getTotalLength = function () { return 100; };
  w.SVGElement.prototype.getPointAtLength = function (d) { return { x: d, y: d }; };
  w.SVGElement.prototype.getBBox = function () { return { x: 0, y: 0, width: 10, height: 10 }; };
  w.HTMLCanvasElement.prototype.getContext = function () { return null; };
  for (const k of ["window", "document", "Node", "HTMLElement", "SVGElement", "Element", "Event", "MouseEvent", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
    if (k === "window") globalThis.window = w;
    else if (w[k] !== undefined) globalThis[k] = typeof w[k] === "function" && /^[a-z]/.test(k) ? w[k].bind(w) : w[k];
  }
  const contenitore = w.document.getElementById("banco");
  const MAX_COMANDI = 40;  // bottoni provati per lezione: bastano a toccare tutti i comandi dei pannelli attuali
  const VIETATE = /\bnull\b|\bundefined\b|\bNaN\b|\[object /;
  const attesa = () => new Promise((r) => setTimeout(r, 20));  // un fotogramma (pretendToBeVisual) per i ridisegni asincroni
  // frasi degli autori che usano la parola come termine tecnico (es. «possono valere null»): ammesse
  const fraseAutori = (lez) => { const out = []; const v = (x) => { if (typeof x === "string") { if (VIETATE.test(x)) out.push(x.trim()); } else if (x && typeof x === "object") Object.values(x).forEach(v); }; v(lez); return out; };
  const nascosto = (el) => { for (let x = el; x && x !== contenitore; x = x.parentElement) { if (x.hidden || w.getComputedStyle(x).display === "none") return true; } return false; };
  function testiVietati(radiceDom, ammesse) {
    const out = [];
    const giro = w.document.createTreeWalker(radiceDom, w.NodeFilter.SHOW_TEXT);
    for (let t = giro.nextNode(); t; t = giro.nextNode()) {
      if (!VIETATE.test(t.textContent) || !t.parentElement || t.parentElement.closest("style, script")) continue;
      if (ammesse.some((a) => t.textContent.includes(a) || a.includes(t.textContent.trim())) || nascosto(t.parentElement)) continue;
      out.push(`«${t.textContent.trim().slice(0, 60)}»`);
    }
    return out;
  }
  const fileLezioni = CARTELLE_LEZIONI.flatMap((c) => fs.existsSync(c) ? fs.readdirSync(c).filter((f) => f.endsWith(".json")).sort() : []);
  for (const f of fileLezioni) {
    const grezza = leggi(f);
    const mod = await import(pathToFileURL(path.join(cartellaAnim, `${grezza.componente}.js`)).href);
    for (const lingua of ["it", "en"]) {
      const lez = risolvi(grezza, lingua);
      await prova(`[${lingua}] DOM ${grezza.componente}: nessun elemento del banco in posizione fissa`, () => {
        const m = mod.monta(contenitore, lez, { lingua, kit });
        try {
          for (const seg of lez.segmenti) {
            if (m && m.applica) m.applica(seg.stato_animazione);
            const fissi = [...contenitore.querySelectorAll("*")].filter((x) => w.getComputedStyle(x).position === "fixed");
            assert.deepEqual(fissi.map((x) => x.className.baseVal ?? x.className), [], `passo ${seg.id}`);
          }
        } finally { if (m && m.distruggi) m.distruggi(); contenitore.replaceChildren(); }
      });
      await prova(`[${lingua}] DOM ${grezza.componente}: mai «null», «undefined», «NaN» o «[object …]» a schermo, in ogni passo e dopo i comandi`, async () => {
        const ammesse = fraseAutori(lez);
        const m = mod.monta(contenitore, lez, { lingua, kit });
        const trovati = [];
        const controlla = (dove) => { for (const x of testiVietati(contenitore, ammesse)) trovati.push(`${dove}: ${x}`); };
        try {
          for (const seg of lez.segmenti) {
            if (m && m.applica) m.applica(seg.stato_animazione);
            await attesa();
            controlla(`passo ${seg.id}`);
          }
          // un clic su ogni bottone e interruttore dei comandi, una scelta diversa in ogni menu: i testi nati dalle interazioni
          const comandi = contenitore.querySelector(".banco > :not(.scena):not(.destra)");
          const bottoni = comandi ? [...comandi.querySelectorAll("button, input[type=checkbox], select")].slice(0, MAX_COMANDI) : [];
          for (const b of bottoni) {
            if (!b.isConnected || b.disabled) continue;
            if (b.tagName === "SELECT") { if (b.options.length > 1) { b.selectedIndex = (b.selectedIndex + 1) % b.options.length; b.dispatchEvent(new w.Event("change", { bubbles: true })); } }
            else b.click();
            await attesa();
            controlla(`dopo «${(b.getAttribute("aria-label") || b.textContent || b.name || "").trim().slice(0, 30)}»`);
          }
        } finally { if (m && m.distruggi) m.distruggi(); contenitore.replaceChildren(); }
        assert.deepEqual([...new Set(trovati)], []);
      });
    }
  }
  for (const lingua of ["it", "en"]) {
    await prova(`[${lingua}] DOM P8.6: gli esiti della verifica stanno sotto la tavola, mai sopra i blocchi`, async () => {
      const mod = await import(pathToFileURL(path.join(cartellaAnim, "blueprint_crm.js")).href);
      const lez = risolvi(leggi("blueprint_crm.json"), lingua);
      const m = mod.monta(contenitore, lez, { lingua, kit });
      try {
        m.applica({ scelte: { ...lez.scenario.preset.difettoso }, verificato: true });
        const scena = contenitore.querySelector(".scena");
        const esiti = scena.querySelector(".esiti-verifica");
        assert.ok(esiti, "pannello degli esiti assente");
        assert.equal(esiti.previousElementSibling.tagName.toLowerCase(), "svg", "gli esiti devono seguire la tavola");
        const elenco = esiti.querySelector(".esiti-elenco");
        assert.ok(elenco && elenco.children.length > 0, "nessun esito mostrato per il blueprint difettoso");
        for (const x of [esiti, elenco]) assert.notEqual(w.getComputedStyle(x).position, "fixed");
        assert.equal(w.getComputedStyle(elenco).overflowY, "auto");
        assert.ok(!contenitore.querySelector(".pannello.destra .esiti-elenco"), "gli esiti non vanno nel pannello dei blocchi");
      } finally { m.distruggi(); contenitore.replaceChildren(); }
    });
  }
}

// ------------------------------------------------------------------ 4. disposizione «colonne» delle lezioni (OFFICINA-V2)

const appJs = fs.readFileSync(path.join(radice, "webapp", "app.js"), "utf8");
const indexHtml = fs.readFileSync(path.join(radice, "webapp", "index.html"), "utf8");
const interfaccia = JSON.parse(fs.readFileSync(path.join(radice, "config", "interfaccia.json"), "utf8"));
const regolaCss = (selettore) => {
  const esc = selettore.replace(/[.*+?^${}()|[\]\\#>]/g, "\\$&").replace(/\s+/g, "\\s*");
  // tutte le regole con quel selettore (anche ripetuto in sezioni diverse del file), unite
  const corpi = [...css.matchAll(new RegExp(`(^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[2]);
  return corpi.length ? corpi.join(";") : null;
};
const blocco = appJs.match(/const DISPOSIZIONI = \{([\s\S]*?)\n\};/);
const disposizioni = {};
if (blocco) for (const m of blocco[1].matchAll(/(\w+): \{([^}]*)\}/g)) {
  disposizioni[m[1]] = Object.fromEntries([...m[2].matchAll(/(\w+): \[(\d+), "(\w+)"\]/g)].map((x) => [x[1], { numero: Number(x[2]), chiave: x[3] }]));
}
const RUOLI = ["concetto", "scena", "comandi", "spiegazioni"];
await prova("disposizione: index.html sceglie una disposizione che app.js conosce («colonne» o «classica»)", () => {
  const m = indexHtml.match(/<html[^>]*data-disposizione-lezione="(\w+)"/);
  assert.ok(m, "manca data-disposizione-lezione su <html>");
  assert.deepEqual(Object.keys(disposizioni).sort(), ["classica", "colonne"]);
  assert.ok(disposizioni[m[1]], `disposizione «${m[1]}» sconosciuta`);
  for (const [nome, d] of Object.entries(disposizioni)) {
    assert.deepEqual(Object.keys(d).sort(), [...RUOLI].sort(), `${nome}: ruoli`);
    assert.deepEqual(Object.values(d).map((x) => x.numero).sort(), [1, 2, 3, 4], `${nome}: numeri 1-4, una volta sola`);
    assert.equal(d.concetto.numero, 1, `${nome}: la colonna del passo e' sempre la ①`);
  }
});
await prova("disposizione «colonne»: l'ordine spaziale delle aree (alto→basso, sinistra→destra) e' la numerazione delle finestre", () => {
  const aula = regolaCss(".aula");
  assert.ok(aula, "regola .aula assente");
  const aree = [...aula.match(/grid-template-areas:\s*([^;]*);/)[1].matchAll(/"([^"]*)"/g)].map((r) => r[1].trim().split(/\s+/));
  const angolo = {};  // prima cella (riga, colonna) di ogni area
  aree.forEach((riga, r) => riga.forEach((a, c) => { if (!(a in angolo)) angolo[a] = [r, c]; }));
  const areaDi = {};
  for (const ruolo of RUOLI) {
    const sel = ruolo === "concetto" ? "#aula > .finestra-concetto" : `#aula .finestra-${ruolo}`;
    const corpo = regolaCss(sel);
    assert.ok(corpo && /grid-area:\s*(\w+)/.test(corpo), `manca grid-area per ${sel}`);
    areaDi[ruolo] = corpo.match(/grid-area:\s*(\w+)/)[1];
    assert.ok(angolo[areaDi[ruolo]], `area «${areaDi[ruolo]}» non presente nella griglia`);
    const targa = regolaCss(`.aula > .targa[data-per="${ruolo}"]`);
    assert.ok(targa && targa.includes(`grid-area: ${areaDi[ruolo]}`), `la targa di ${ruolo} non sta nell'area della sua finestra`);
  }
  const lettura = [...RUOLI].sort((a, b) => angolo[areaDi[a]][0] - angolo[areaDi[b]][0] || angolo[areaDi[a]][1] - angolo[areaDi[b]][1]);
  assert.deepEqual(lettura.map((r) => disposizioni.colonne[r].numero), [1, 2, 3, 4], `ordine di lettura: ${lettura.join(" → ")}`);
  assert.equal(new Set(Object.values(areaDi)).size, 4, "due finestre nella stessa area");
});
await prova("disposizione «colonne»: targhe dei numeri >= 24 px con etichetta testuale IT/EN breve", () => {
  const alto = css.match(/--targa-alto:\s*(\d+)px/);
  assert.ok(alto && Number(alto[1]) >= 24, "--targa-alto assente o sotto 24 px");
  assert.match(regolaCss(".aula > .targa .targa-numero") || "", /width:\s*var\(--targa-alto\)/);
  for (const { chiave } of Object.values(disposizioni.colonne)) for (const l of ["it", "en"]) {
    const testo = interfaccia[chiave] && interfaccia[chiave][l];
    assert.ok(testo && testo.trim().length > 0 && testo.length <= 12, `${chiave}.${l}: etichetta assente o troppo lunga per la targa («${testo}»)`);
  }
});
await prova("disposizione «colonne»: la riga-guida del passo e i messaggi di cambio citano le finestre, in IT e EN", () => {
  for (const chiave of ["guida_passo", "guida_passo_senza_prova"]) for (const l of ["it", "en"]) {
    for (const seg of ["{guarda}", "{prova}", "{risultati}"]) assert.ok(interfaccia[chiave][l].includes(seg), `${chiave}.${l} senza ${seg}`);
  }
  for (const chiave of ["guida_una", "guida_piu", "guida_una_premuto", "guida_piu_premuto"]) for (const l of ["it", "en"]) for (const seg of ["{cosa}", "{n}"]) assert.ok(interfaccia[chiave][l].includes(seg), `${chiave}.${l} senza ${seg}`);
  for (const l of ["it", "en"]) for (const seg of ["{n}", "{nome}"]) assert.ok(interfaccia.finestra_rif[l].includes(seg), `finestra_rif.${l} senza ${seg}`);
  // PILOTA: il «Prova tu» puo' essere anche in tre parti (prova_tu): la riga-guida lo conta come prova
  assert.match(appJs, /t\(seg\.prova \|\| seg\.prova_tu \? "guida_passo" : "guida_passo_senza_prova"/);
  // dopo un comando la guida non manda mai alla finestra dei comandi; la scena resta citata anche se il comando sta nella scena
  assert.match(appJs, /ruoloDi\(n\) !== "comandi" && \(n !== origine \|\| ruoloDi\(n\) === "scena"\)/);
});
// V4 (22/11/2026): dopo un bottone d'azione la guida dice «Hai premuto…», dopo interruttori, cursori e selettori «Hai cambiato…»
await prova("riga-guida dopo un comando: «Hai premuto» per i bottoni d'azione, «Hai cambiato» per interruttori, cursori e selettori (IT/EN)", () => {
  for (const l of ["it", "en"]) {
    const [cambiato, premuto] = [interfaccia.guida_una[l], interfaccia.guida_una_premuto[l]];
    assert.notEqual(cambiato.split("{cosa}")[0], premuto.split("{cosa}")[0], `guida_una e guida_una_premuto.${l} dicono la stessa cosa`);
    assert.equal(interfaccia.guida_piu_premuto[l].split("{cosa}")[0], premuto.split("{cosa}")[0], `guida_piu_premuto.${l} non comincia come guida_una_premuto`);
  }
  assert.match(interfaccia.guida_una_premuto.it, /^Hai premuto /);
  assert.match(interfaccia.guida_una_premuto.en, /^You pressed /);
  assert.match(interfaccia.guida_una.it, /^Hai cambiato /);
  assert.match(appJs, /tipo = tipoComando\(ev\.target\)/);
  assert.match(appJs, /tipo === "premuto" \? "_premuto" : ""/);
  if (!JSDOM) { console.log("jsdom non installato: classificazione dei comandi nel DOM saltata"); return; }
  // la funzione vera di app.js, estratta dal sorgente ed eseguita su elementi DOM simulati
  const sel = appJs.match(/^const SELETTORE_COMANDO_DI_STATO = .+;$/m);
  const fun = appJs.match(/^function tipoComando\(bersaglio\) \{[\s\S]+?^\}$/m);
  assert.ok(sel && fun, "SELETTORE_COMANDO_DI_STATO o tipoComando non trovati in app.js");
  const d = new JSDOM(`<!doctype html><body>
    <button id="avvia"><span id="avvia-testo">Avvia</span></button>
    <button id="int" aria-pressed="false">Strumenti</button>
    <div role="group"><button id="sel" aria-pressed="true">Alfa</button></div>
    <input id="cur" type="range" aria-label="Temperatura">
    <label id="lab"><input id="cas" type="checkbox"> Memoria</label>
    <select id="sce"><option>Uno</option></select>
    <div id="sw" role="switch" aria-checked="false">Interruttore</div>
    <div id="rb" role="button">Controlla</div></body>`).window;
  const tipoComando = new d.Function(`${sel[0]}\n${fun[0]}\nreturn tipoComando;`)();
  const atteso = { "avvia-testo": "premuto", avvia: "premuto", rb: "premuto", int: "cambiato", sel: "cambiato", cur: "cambiato", lab: "cambiato", cas: "cambiato", sce: "cambiato", sw: "cambiato" };
  for (const [id, tipo] of Object.entries(atteso)) assert.equal(tipoComando(d.document.getElementById(id)), tipo, `#${id}`);
});
await prova("disposizione «colonne»: il banco sta nello schermo (altezza legata alla finestra, colonne che scorrono, testata compatta)", () => {
  assert.match(regolaCss("#principale.con-aula") || "", /height:\s*calc\(100vh - var\(--alto-testata\)\)/);
  assert.match(regolaCss("#principale.con-aula") || "", /overflow-y:\s*auto/);
  assert.match(regolaCss(".aula") || "", /min-height:\s*0/);
  assert.match(regolaCss("#aula .finestra") || "", /overflow:\s*auto/);
  assert.match(regolaCss("#aula > #banco, #aula .banco.canone") || "", /display:\s*contents/);
  assert.match(regolaCss("#aula > .narrazione .narr-corpo") || "", /overflow-y:\s*auto/);
  assert.match(regolaCss(".testata") || "", /height:\s*var\(--alto-testata\)/);
});
await prova("disposizione «colonne»: la barra laterale si ritira durante la lezione e il bottone «Missioni» la riapre", () => {
  assert.match(css, /@media \(max-width: \d+px\) \{\s*#radice > \.corpo\.aula-aperta \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(css, /\.btn-missioni \{ display: none; \}/);
  assert.match(appJs, /id: "apri-missioni"/);
  assert.match(appJs, /classList\.toggle\("laterale-aperta"\)/);
});
// segnale «continua ↓» della colonna ① (testo del passo che scorre): il «Prova tu» tagliato in fondo non deve passare inosservato
await prova("disposizione «colonne»: fascia «continua ↓» sul testo del passo che scorre (CSS, JS, testi IT/EN)", () => {
  for (const v of ["--narr-spazio", "--lettura-sfuma-alto", "--lettura-sfuma-durata", "--su-primario"]) assert.match(css, new RegExp(`${v}:\\s*[^;]+;`), `custom property ${v} assente`);
  const fascia = regolaCss("#aula > .narrazione .narr-segnale") || "";
  assert.match(fascia, /height:\s*var\(--lettura-sfuma-alto\)/);
  assert.match(fascia, /margin-top:\s*calc\(-1 \* \(var\(--lettura-sfuma-alto\) \+ var\(--narr-spazio\)\)\)/, "la fascia deve sovrapporsi al testo senza occupare spazio");
  assert.match(fascia, /pointer-events:\s*none/);
  assert.match(fascia, /linear-gradient\(/);
  assert.match(fascia, /visibility:\s*hidden/);
  assert.match(fascia, /transition:[^;]*var\(--lettura-sfuma-durata\)/);
  assert.match(regolaCss("#aula > .narrazione .narr-segnale.visibile") || "", /visibility:\s*visible/);
  assert.match(regolaCss("#aula > .narrazione .narr-continua") || "", /pointer-events:\s*auto/);
  assert.match(regolaCss("#aula > .narrazione .narr-continua:hover") || "", /color:\s*var\(--su-primario\)/, "colore al passaggio dal tema, non cablato");
  for (const v of ["--lettura-soglia-fondo", "--lettura-margine-prova"]) assert.match(css, new RegExp(`${v}:\\s*\\d+(\\.\\d+)?px;`), `custom property ${v} assente o non in px`);
  assert.match(regolaCss("#aula > .narrazione") || "", /gap:\s*var\(--narr-spazio\)/);
  // ricalcolo al cambio passo, allo scorrimento, al ridimensionamento; clic verso il «Prova tu»; meno moto se richiesto
  assert.doesNotMatch(appJs, /const (SOGLIA_FONDO_PX|MARGINE_PROVA_PX) = \d/, "soglie del segnale cablate in app.js");
  assert.match(appJs, /misuraCssPx\("--lettura-soglia-fondo"\)/);
  assert.match(appJs, /misuraCssPx\("--lettura-margine-prova"\)/);
  assert.match(appJs, /const MEDIA_MENO_MOTO = "\(prefers-reduced-motion: reduce\)";/);
  assert.match(appJs, /corpo\.addEventListener\("scroll", aggiorna/);
  assert.match(appJs, /new ResizeObserver\(aggiorna\)/);
  assert.match(appJs, /S\.segnaleLettura\.osserva\(contenuto, Boolean\(seg\.prova \|\| seg\.prova_tu\)\)/);  // PILOTA: anche il «Prova tu» in tre parti
  assert.match(appJs, /corpo\.querySelector\("\.prova-tu"\)/);
  assert.match(appJs, /matchMedia\(MEDIA_MENO_MOTO\)\.matches \? "auto" : "smooth"/);
  assert.match(appJs, /function distruggiModulo\(\) \{\s*if \(S\.segnaleLettura\) S\.segnaleLettura\.distruggi\(\);/);
  for (const chiave of ["continua_lettura", "continua_lettura_prova", "continua_lettura_fondo"]) for (const l of ["it", "en"]) {
    const testo = interfaccia[chiave] && interfaccia[chiave][l];
    assert.ok(testo && testo.trim().length > 0, `${chiave}.${l} assente`);
    assert.match(appJs, new RegExp(`"${chiave}"`), `${chiave} non usata da app.js`);
  }
  for (const l of ["it", "en"]) assert.ok(interfaccia.continua_lettura[l].includes("↓") && interfaccia.continua_lettura[l].length <= 14, `continua_lettura.${l}: indicatore breve con la freccia`);
});
await prova("disposizione «colonne»: DOM della fascia «continua ↓» (compare con testo nascosto, sparisce in fondo, il clic porta al «Prova tu»)", async () => {
  if (!JSDOM) { console.log("  (jsdom assente: solo la parte statica)"); return; }
  // blocco SEGNALE-LETTURA di app.js: da MEDIA_MENO_MOTO alla fine di montaSegnaleLettura, cercato nel CODICE e non nei
  // commenti-segnaposto (NASCONDI-PROTEZIONI: la stessa prova gira anche sui file senza commenti serviti in beta)
  const inizioBlocco = appJs.indexOf("const MEDIA_MENO_MOTO = ");
  const inizioMonta = appJs.indexOf("function montaSegnaleLettura(", inizioBlocco);
  assert.ok(inizioBlocco >= 0 && inizioMonta > inizioBlocco, "blocco SEGNALE-LETTURA assente in app.js");
  let fineBlocco = appJs.indexOf("{", appJs.indexOf(")", inizioMonta));
  for (let profondita = 0; ; fineBlocco++) {
    if (appJs[fineBlocco] === "{") profondita++;
    else if (appJs[fineBlocco] === "}" && --profondita === 0) break;
  }
  const pezzo = [null, appJs.slice(inizioBlocco, fineBlocco + 1)];
  const misuraCss = (v) => { const m = css.match(new RegExp(`${v}:\\s*([^;]+);`)); assert.ok(m, `${v} assente in app.css`); return m[1].trim(); };
  const radiceCss = ["--lettura-soglia-fondo", "--lettura-margine-prova"].map((v) => `${v}: ${misuraCss(v)};`).join(" ");
  const d = new JSDOM(`<!doctype html><html style="${radiceCss}"><body><div class="narr-corpo"><div><h2>x</h2><p>y</p><div class="prova-tu">z</div></div></div><div class="narr-segnale"><button class="narr-continua"></button></div></body></html>`, { pretendToBeVisual: true });
  const dw = d.window;
  let riduci = false;
  dw.matchMedia = (q) => ({ matches: q.includes("reduce") && riduci });
  const osservati = [];
  class ROFinto { constructor(cb) { this.cb = cb; } observe(el) { osservati.push(el); } disconnect() { osservati.length = 0; } }
  const testi = Object.fromEntries(Object.entries(interfaccia).filter(([k]) => !k.startsWith("_")).map(([k, v]) => [k, v.it]));
  const crea = new Function("window", "ResizeObserver", "t", `${pezzo[1]}; return { montaSegnaleLettura, misuraCssPx };`);
  const api = crea(dw, ROFinto, (k) => { assert.ok(k in testi, `testo ${k} assente`); return testi[k]; });
  api.SOGLIA_FONDO_PX = api.misuraCssPx("--lettura-soglia-fondo");
  api.MARGINE_PROVA_PX = api.misuraCssPx("--lettura-margine-prova");
  assert.equal(`${api.SOGLIA_FONDO_PX}px`, misuraCss("--lettura-soglia-fondo"), "la soglia letta da JS e' quella di app.css");
  const corpo = dw.document.querySelector(".narr-corpo");
  const segnale = dw.document.querySelector(".narr-segnale");
  const prova = corpo.querySelector(".prova-tu");
  // geometria finta: riquadro di lettura alto 300 px, testo alto 500 px, «Prova tu» fra 420 e 480 px del testo
  const ALTO = 300; let TESTO = 500; let PROVA = [420, 480];
  let scorri = 0; let chiesto = null;
  Object.defineProperty(corpo, "clientHeight", { get: () => ALTO });
  Object.defineProperty(corpo, "scrollHeight", { get: () => TESTO });
  Object.defineProperty(corpo, "scrollTop", { get: () => scorri, set: (v) => { scorri = v; } });
  corpo.getBoundingClientRect = () => ({ top: 100, bottom: 100 + ALTO });
  prova.getBoundingClientRect = () => ({ top: 100 + PROVA[0] - scorri, bottom: 100 + PROVA[1] - scorri });
  corpo.scrollTo = (o) => { chiesto = o; scorri = o.top; corpo.dispatchEvent(new dw.Event("scroll")); };
  const s = api.montaSegnaleLettura(corpo, segnale);
  s.osserva(corpo.firstElementChild, true);
  assert.ok(segnale.classList.contains("visibile"), "con testo nascosto sotto la fascia deve vedersi");
  assert.equal(segnale.getAttribute("aria-hidden"), "false");
  assert.equal(segnale.querySelector("button").getAttribute("aria-label"), testi.continua_lettura_prova);
  assert.ok(osservati.includes(corpo) && osservati.includes(corpo.firstElementChild), "misure del riquadro e del testo osservate");
  segnale.querySelector("button").click();
  assert.equal(chiesto.behavior, "smooth");
  assert.equal(chiesto.top, PROVA[1] - ALTO + api.MARGINE_PROVA_PX, "il clic porta il «Prova tu» intero in vista");
  scorri = TESTO - ALTO - api.SOGLIA_FONDO_PX; corpo.dispatchEvent(new dw.Event("scroll"));
  assert.ok(!segnale.classList.contains("visibile"), "in fondo al testo la fascia sparisce");
  assert.equal(segnale.getAttribute("aria-hidden"), "true");
  scorri = 0; corpo.dispatchEvent(new dw.Event("scroll"));
  assert.ok(segnale.classList.contains("visibile"), "risalendo torna");
  riduci = true; prova.remove(); s.osserva(corpo.firstElementChild, false);
  assert.equal(segnale.querySelector("button").getAttribute("aria-label"), testi.continua_lettura_fondo);
  segnale.querySelector("button").click();
  assert.deepEqual(chiesto, { top: TESTO - ALTO, behavior: "auto" }, "senza «Prova tu» va in fondo, senza animazione se richiesto meno moto");
  // «Prova tu» piu' alto del riquadro e gia' scorso a meta' (cima sopra la vista): ogni clic scorre in GIU' e si arriva in fondo
  riduci = false; corpo.firstElementChild.appendChild(prova); s.osserva(corpo.firstElementChild, true);
  TESTO = 1100; PROVA = [150, 1000]; scorri = 200; corpo.dispatchEvent(new dw.Event("scroll"));
  assert.ok(segnale.classList.contains("visibile"), "premessa: sotto c'e' altro testo, la fascia si vede");
  assert.ok(100 + PROVA[0] - scorri < 100, "premessa: cima del «Prova tu» sopra la vista");
  const tappe = [];
  for (let i = 0; i < 10 && segnale.classList.contains("visibile"); i++) {
    const prima = scorri;
    segnale.querySelector("button").click();
    assert.ok(chiesto.top > prima, `clic ${i + 1}: deve scorrere verso il basso (da ${prima} a ${chiesto.top})`);
    assert.ok(chiesto.top - prima <= ALTO, `clic ${i + 1}: al massimo una schermata`);
    tappe.push(chiesto.top);
  }
  assert.equal(scorri, TESTO - ALTO, `col bottone si arriva in fondo (tappe ${tappe.join(", ")})`);
  assert.ok(!segnale.classList.contains("visibile"), "arrivati in fondo la fascia sparisce");
  // «Prova tu» tutto sotto la vista: il clic ne porta la cima in alto (col margine) se e' piu' alto del riquadro
  scorri = 0; corpo.dispatchEvent(new dw.Event("scroll"));
  TESTO = 1100; PROVA = [500, 1000];
  segnale.querySelector("button").click();
  assert.equal(chiesto.top, PROVA[0] - api.MARGINE_PROVA_PX, "«Prova tu» sotto la vista: il clic ne porta la cima in vista");
  // custom property mancante: errore esplicito, nessun ripiego
  dw.document.documentElement.style.removeProperty("--lettura-margine-prova");
  assert.throws(() => api.montaSegnaleLettura(corpo, segnale), /--lettura-margine-prova/);
  s.distruggi();
  assert.equal(osservati.length, 0);
});
await prova("barre di riproduzione: l'etichetta del cursore «Velocità» non si spezza a meta' parola", () => {
  assert.match(regolaCss(".barra-riproduzione .velocita") || "", /white-space:\s*nowrap/);
});

// il difetto di P3.2 («[object HTMLDivElement]») e di P3.1/P8.3/P1.6 («null»): append e replaceChildren del DOM, a
// differenza dell'aiutante el() delle lezioni, scrivono come testo null, false e gli array. Controllo statico su tutte le lezioni.
await prova("lezioni: nessun append/replaceChildren/prepend di un valore che puo' valere null o di un array non espanso", () => {
  const METODI = /\.(append|replaceChildren|prepend|before|after|replaceWith)\(/g;
  const argomenti = (src, i) => {
    const args = []; let prof = 0; let inizio = i; let j = i;
    while (j < src.length) {
      const c = src[j];
      if (c === '"' || c === "'" || c === "`") {
        const q = c; j++;
        while (j < src.length && src[j] !== q) {
          if (src[j] === "\\") j++;
          else if (q === "`" && src[j] === "$" && src[j + 1] === "{") { let p = 1; j += 2; while (p && j < src.length) { if (src[j] === "{") p++; else if (src[j] === "}") p--; j++; } continue; }
          j++;
        }
      } else if (c === "/" && src[j + 1] === "/") { while (j < src.length && src[j] !== "\n") j++; }
      else if ("([{".includes(c)) prof++;
      else if (")]}".includes(c)) { if (prof === 0) { args.push(src.slice(inizio, j)); return args; } prof--; }
      else if (c === "," && prof === 0) { args.push(src.slice(inizio, j)); inizio = j + 1; }
      j++;
    }
    return args;
  };
  const superficie = (a) => { let out = ""; let p = 0; for (const c of a) { if ("([{".includes(c)) { if (!p) out += c; p++; } else if (")]}".includes(c)) { p--; if (!p) out += c; } else if (!p) out += c; } return out; };
  const casi = [];
  for (const f of fs.readdirSync(cartellaAnim).filter((x) => x.endsWith(".js")).sort()) {
    const src = fs.readFileSync(path.join(cartellaAnim, f), "utf8");
    for (const m of src.matchAll(METODI)) {
      for (const a0 of argomenti(src, m.index + m[0].length)) {
        const a = a0.trim();
        if (!a || a.startsWith("...")) continue;
        const tl = superficie(a);
        const riga = src.slice(0, m.index).split("\n").length;
        if (/\?[^?]*:\s*(null|undefined|false)\s*$/.test(tl) || /\?\s*(null|undefined|false)\s*:/.test(tl) || /&&/.test(tl)) casi.push(`${f}:${riga} ${m[1]}(… ${a.slice(0, 50)} …) puo' scrivere «null»/«false»`);
        else if (/^\[/.test(tl) || /\.(map|filter|flatMap|slice|concat)\(\)$/.test(tl)) casi.push(`${f}:${riga} ${m[1]}(… ${a.slice(0, 50)} …) scrive «[object …]»`);
      }
    }
  }
  assert.deepEqual(casi, []);
});

console.log(`\n${prove} prove superate`);
process.exit(0); // i componenti montati possono lasciare timer di animazione: si chiude esplicitamente
