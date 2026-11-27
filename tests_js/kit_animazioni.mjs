// Prove del kit delle animazioni (webapp/kit_animazioni.js) e delle due lezioni pilota montate con il kit.
// Uso, dalla radice del progetto:  node tests_js/kit_animazioni.mjs
// Con JSDOM_DIR (cartella con node_modules/jsdom) prova anche la regia nel DOM simulato e le lezioni ciclo_agente e
// tre_prese fino all'esito, con e senza prefers-reduced-motion. DOM simulato: NON e' una verifica visiva.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fileKit = path.join(radice, "webapp", "kit_animazioni.js");
const kit = await import(pathToFileURL(fileKit).href);
let prove = 0;
const prova = async (nome, fn) => { await fn(); prove += 1; console.log("ok -", nome); };

// ------------------------------------------------------------------ funzioni pure

await prova("palette: ogni scritta passa il contrasto AA (>= 4,5) su bianco, sul fondo della scena e sul proprio fondo chiaro", () => {
  for (const [ruolo, v] of Object.entries(kit.PALETTE)) {
    for (const fondo of [kit.C("carta"), kit.C("fondo"), v.chiaro]) assert.ok(kit.contrasto(v.testo, fondo) >= 4.5, `${ruolo}: ${v.testo} su ${fondo} = ${kit.contrasto(v.testo, fondo).toFixed(2)}`);
    if (!["carta", "fondo"].includes(ruolo)) assert.ok(kit.contrasto("#ffffff", v.testo) >= 4.5, `testo bianco su ${ruolo}-testo`);
  }
  assert.ok(kit.contrasto("#ffffff", kit.C("agente")) >= 4.5, "testo bianco sulla tinta dell'agente");
  assert.equal(kit.contrasto("#000000", "#ffffff").toFixed(0), "21");
});
await prova("palette: ruoli semantici richiesti dalla carta di stile, colori validi, errori espliciti", () => {
  for (const r of ["agente", "dato", "ragiona", "azione", "ok", "avviso", "errore", "neutro", "identita_1", "identita_2", "identita_3", "freddo", "tiepido", "caldo", "inchiostro", "tenue", "linea", "carta", "fondo"]) {
    assert.ok(kit.PALETTE[r], r);
    for (const k of ["tinta", "testo", "chiaro"]) assert.match(kit.PALETTE[r][k], /^#[0-9a-f]{6}$/i, `${r}.${k}`);
  }
  assert.throws(() => kit.C("viola"), /ruolo di colore sconosciuto/);
  assert.throws(() => kit.C("ok", "scuro"), /variante/);
  assert.throws(() => kit.luminanza("rosso"), /colore non valido/);
});
await prova("tipografia: 14 unità di viewBox valgono almeno 13 px reali nella zona minima della scena", () => {
  const px = kit.pxReali(kit.TIPO.min_viewbox, kit.SCENA.zona_min, { w: kit.SCENA.larghezza, h: kit.SCENA.altezza });
  assert.ok(px >= kit.TIPO.min_px_reali, px);
  assert.ok(kit.TIPO.testo >= kit.TIPO.min_viewbox && kit.TIPO.etichetta >= kit.TIPO.testo && kit.TIPO.titolo > kit.TIPO.etichetta);
});
await prova("misura dei testi: stima monotona, grassetto e monospazio più larghi, a capo entro la larghezza", () => {
  assert.ok(kit.larghezzaStimata("abc", 14) < kit.larghezzaStimata("abcd", 14));
  assert.ok(kit.larghezzaStimata("abc", 14, { grassetto: true }) > kit.larghezzaStimata("abc", 14));
  assert.ok(kit.larghezzaStimata("iiii", 14, { mono: true }) > kit.larghezzaStimata("iiii", 14));
  const righe = kit.aCapoPx("una frase abbastanza lunga da andare a capo almeno una volta", 14, 120);
  assert.ok(righe.length >= 3);
  for (const r of righe) assert.ok(kit.larghezzaStimata(r, 14) <= 120 || !r.includes(" "), r);
  assert.deepEqual(kit.aCapoPx("parolaunicamoltolunga", 14, 20), ["parolaunicamoltolunga"]);
});
await prova("riempi: segnaposto sostituiti, segnaposto senza valore = errore esplicito", () => {
  assert.equal(kit.riempi("{a} e {b}", { a: 1, b: "due" }), "1 e due");
  assert.throws(() => kit.riempi("{a}", {}), /senza valore/);
  assert.throws(() => kit.riempi(undefined, {}), /testo mancante/);
});
await prova("tracciati: lunghezza, estremi, punti intermedi e «d» SVG di linee, cubiche ed ellissi", () => {
  const l = kit.tracciato([{ linea: [{ x: 0, y: 0 }, { x: 30, y: 40 }] }]);
  assert.equal(Math.round(l.lunghezza), 50);
  assert.deepEqual(l.punto(0.5), { x: 15, y: 20 });
  assert.match(l.d, /^M0,0 L30,40$/);
  const e = kit.tracciato([{ ellisse: { c: { x: 0, y: 0 }, rx: 100, ry: 100, da: 0, a: 360 } }]);
  assert.ok(Math.abs(e.lunghezza - 2 * Math.PI * 100) < 2, e.lunghezza);
  const q = e.punto(0.25);
  assert.ok(Math.abs(q.x) < 1 && Math.abs(q.y - 100) < 1, JSON.stringify(q));
  assert.equal((e.d.match(/A/g) || []).length, 2, "archi da al massimo 180 gradi");
  const c = kit.tracciato([{ cubica: [{ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 100, y: 50 }, { x: 100, y: 100 }] }, { linea: [{ x: 100, y: 100 }, { x: 200, y: 100 }] }]);
  assert.deepEqual(c.fine, { x: 200, y: 100 });
  assert.ok(c.punto(1).x === 200 && c.punto(0).x === 0);
  assert.throws(() => kit.tracciato([]), /nessun segmento/);
  assert.throws(() => kit.tracciato([{ spirale: 1 }]), /segmento sconosciuto/);
});
await prova("viaggi e telecamera: fotogrammi deterministici, durata proporzionata, inquadratura centrata", () => {
  const tr = kit.tracciato([{ linea: [{ x: 0, y: 0 }, { x: 120, y: 0 }] }]);
  const f1 = kit.fotogrammiViaggio(tr), f2 = kit.fotogrammiViaggio(tr);
  assert.deepEqual(f1, f2);
  assert.equal(f1[0].transform, "translate(0px, 0px)");
  assert.equal(f1.at(-1).transform, "translate(120px, 0px)");
  assert.equal(kit.fotogrammiViaggio(tr, 1, 0).at(-1).transform, "translate(0px, 0px)");
  assert.equal(kit.durataViaggio(1), kit.DURATE.viaggio * 0.6);
  assert.equal(kit.durataViaggio(100000), kit.DURATE.viaggio * 1.8);
  const t = kit.inquadra({ x: 100, y: 100, w: 300, h: 240 }, { w: 600, h: 480 });
  assert.equal(t.s, 2);
  assert.equal(t.tx, 300 - 2 * 250);
  assert.deepEqual(kit.inquadra(null, { w: 600, h: 480 }), { s: 1, tx: 0, ty: 0 });
});
await prova("stile: variabili --ka-* e ogni regola sotto .lz-<componente>, mai position: fixed", () => {
  const css = kit.stileScena("prova_kit", ".lz-prova_kit .x { color: red; }");
  assert.match(css, /--ka-azione: #f59e0b;/);
  assert.match(css, /--ka-identita-2-testo: #065f46;/);
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)) for (const sel of m[1].split(",")) assert.ok(sel.trim().startsWith(".lz-prova_kit"), `selettore fuori dalla lezione: ${sel}`);
  assert.ok(!/position\s*:\s*fixed/.test(css));
  assert.throws(() => kit.cssVariabili("Nome Brutto"), /componente non valido/);
});
await prova("determinismo: nel kit niente Math.random, niente Date, niente import, nessuna risorsa esterna", () => {
  const js = fs.readFileSync(fileKit, "utf8");
  assert.ok(!js.includes("Math.random"));
  assert.ok(!/\bnew Date\b|\bDate\.now\b/.test(js));
  assert.ok(!/^\s*import\s/m.test(js));
  assert.ok(!/https?:\/\/(?!www\.w3\.org\/)/.test(js));
  assert.ok(!/setTimeout|setInterval/.test(js), "le pause sono animazioni annullabili, non timer");
});
await prova("le due lezioni pilota non hanno colori scritti nel codice: solo ruoli della palette", () => {
  for (const comp of ["ciclo_agente", "tre_prese"]) {
    const js = fs.readFileSync(path.join(radice, "webapp", "animazioni", `${comp}.js`), "utf8");
    assert.ok(!/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/.test(js.replace(/\/\/.*$/gm, "")), `${comp}: colore esadecimale nel codice`);
    assert.ok(/contesto\.kit/.test(js) && /kit\.regia\(\)/.test(js), `${comp}: non usa il kit`);
  }
});

// ------------------------------------------------------------------ pulsa e anima con un elemento finto (senza jsdom)
// Un elemento minimo (stile in linea + animate registrato) basta a fissare che cosa il kit anima e che cosa lascia stare.

await prova("traslazioneDi: riconosce solo traslazioni pure (translate, matrix senza rotazione/scala), altrimenti null", () => {
  assert.deepEqual(kit.traslazioneDi(""), { x: 0, y: 0 });
  assert.deepEqual(kit.traslazioneDi("none"), { x: 0, y: 0 });
  assert.deepEqual(kit.traslazioneDi("translate(120px, 88.5px)"), { x: 120, y: 88.5 });
  assert.deepEqual(kit.traslazioneDi("translate(-7px)"), { x: -7, y: 0 });
  assert.deepEqual(kit.traslazioneDi("matrix(1, 0, 0, 1, 300, 40)"), { x: 300, y: 40 });
  assert.deepEqual(kit.traslazioneDi("translate(1px, 2px) translateY(3px)"), { x: 1, y: 5 });
  // attributo SVG: numeri senza unità, separati da spazi o virgole
  assert.deepEqual(kit.traslazioneDi("translate(40 76)"), { x: 40, y: 76 });
  assert.deepEqual(kit.traslazioneDi("translate(40,76)"), { x: 40, y: 76 });
  assert.deepEqual(kit.traslazioneDi("matrix(1 0 0 1 5 6)"), { x: 5, y: 6 });
  assert.equal(kit.traslazioneDi("translate(40 76) rotate(10)"), null);
  for (const v of ["matrix(1.2, 0, 0, 1.2, 0, 0)", "rotate(10deg)", "translate(1px, 2px) scale(1.3)", "scale(0.6)", "translate(10%, 2px)", "skewX(5deg)"]) assert.equal(kit.traslazioneDi(v), null, v);
});

{
  const animazioniFinte = [];
  let dopoFine = null;
  const elementoFinto = () => {
    const valori = new Map();
    const el = {
      style: {
        setProperty(k, v) { valori.set(k, String(v)); },
        getPropertyValue(k) { return valori.get(k) || ""; },
        removeProperty(k) { valori.delete(k); },
        get transform() { return valori.get("transform") || ""; },
      },
      attributi: new Map(),
      getAttribute(k) { return el.attributi.has(k) ? el.attributi.get(k) : null; },
      animate(fotogrammi, opz) {
        const a = { fotogrammi, opz, cancellazioni: 0, finita: false, stileAllAvvio: Object.fromEntries(valori) };
        a.cancel = () => { a.cancellazioni += 1; };
        a.finished = new Promise((ok) => queueMicrotask(() => { a.finita = true; ok(); if (dopoFine) dopoFine(a); }));
        animazioniFinte.push(a);
        return a;
      },
    };
    return el;
  };
  const globaliPrima = { document: globalThis.document, window: globalThis.window, getComputedStyle: globalThis.getComputedStyle };
  globalThis.document = {};
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  // il valore calcolato simula un'animazione di scala IN CORSO: pulsa non deve leggerlo
  globalThis.getComputedStyle = () => ({ getPropertyValue: (k) => (k === "transform" ? "matrix(1.35, 0, 0, 1.35, 7, 9)" : k === "scale" ? "1.2" : "") });
  try {
    await prova("pulsa anima la proprietà `scale`, mai `transform`: il posto scritto da posiziona resta, la pulsazione è centrata", async () => {
      const R = kit.regia({ ridotto: false });
      const el = elementoFinto();
      R.posiziona(el, { x: 240, y: 132 });
      el.style.setProperty("transform-origin", "0px 0px");
      const p = R.pulsa(el, { scala: 1.4 });
      const a = animazioniFinte.at(-1);
      for (const f of a.fotogrammi) {
        assert.ok(!("transform" in f), `fotogramma con transform: ${JSON.stringify(f)}`);
        assert.ok("scale" in f, `fotogramma senza scale: ${JSON.stringify(f)}`);
      }
      assert.deepEqual(a.fotogrammi.map((f) => f.scale), ["1", "1.4", "1"]);
      // durante: riquadro dell'elemento, origine al suo centro più la traslazione di posiziona
      assert.equal(a.stileAllAvvio["transform-box"], "fill-box");
      assert.equal(a.stileAllAvvio["transform-origin"], "calc(50% + 240px) calc(50% + 132px)");
      assert.equal(el.style.transform, "translate(240px, 132px)");
      assert.equal(await p, true);
      // dopo: transform intatto, nessuna scala lasciata nello stile, origine e riquadro di prima ripristinati
      assert.equal(el.style.transform, "translate(240px, 132px)");
      assert.equal(el.style.getPropertyValue("scale"), "");
      assert.equal(el.style.getPropertyValue("transform-origin"), "0px 0px");
      assert.equal(el.style.getPropertyValue("transform-box"), "");
      assert.ok(a.cancellazioni >= 1, "l'animazione della pulsazione è staccata");
    });
    await prova("pulsa: due pulsazioni sovrapposte ripristinano l'origine solo alla fine dell'ultima; scuoti usa `translate`, non `transform`", async () => {
      const R = kit.regia({ ridotto: false });
      const el = elementoFinto();
      R.posiziona(el, { x: 10, y: 20 });
      const p1 = R.pulsa(el);
      const p2 = R.pulsa(el, { scala: 1.2 });
      assert.equal(await p1, true);
      assert.equal(await p2, true);
      assert.equal(el.style.getPropertyValue("transform-origin"), "");
      assert.equal(el.style.getPropertyValue("transform-box"), "");
      const q = R.scuoti(el);
      for (const f of animazioniFinte.at(-1).fotogrammi) assert.ok(!("transform" in f) && "translate" in f);
      assert.equal(await q, true);
      assert.equal(el.style.transform, "translate(10px, 20px)");
    });
    await prova("pulsa: elemento ruotato o scalato nel suo transform → errore esplicito (niente pulsazione fuori posto)", async () => {
      const R = kit.regia({ ridotto: false });
      const el = elementoFinto();
      el.style.setProperty("transform", "translate(5px, 5px) scale(0.6)");
      assert.throws(() => R.pulsa(el), /non di sola traslazione/);
      const el2 = elementoFinto();
      el2.style.setProperty("rotate", "-80deg");
      assert.throws(() => R.pulsa(el2), /ruotato/);
      el2.style.setProperty("rotate", "0deg");
      assert.equal(await R.pulsa(el2), true);
    });
    await prova("pulsa: animazione di scala in corso (valore calcolato con scala) e transform in linea solo translate → nessun errore, origine dal posto statico; attributo SVG usato se manca lo stile", async () => {
      const R = kit.regia({ ridotto: false });
      const el = elementoFinto();
      R.posiziona(el, { x: 40, y: 76 });
      const p = R.pulsa(el, { scala: 1.25 });
      assert.equal(animazioniFinte.at(-1).stileAllAvvio["transform-origin"], "calc(50% + 40px) calc(50% + 76px)");
      assert.equal(await p, true);
      const g = elementoFinto();
      g.attributi.set("transform", "translate(12 34)");
      const q = R.pulsa(g);
      assert.equal(animazioniFinte.at(-1).stileAllAvvio["transform-origin"], "calc(50% + 12px) calc(50% + 34px)");
      assert.equal(await q, true);
      const h = elementoFinto();
      h.attributi.set("transform", "scale(0.6)");
      assert.throws(() => R.pulsa(h), /non di sola traslazione/);
    });
    await prova("anima: se la generazione cambia mentre l'animazione finisce, niente stato finale ma l'animazione è comunque staccata", async () => {
      const R = kit.regia({ ridotto: false });
      const el = elementoFinto();
      let bersaglio = null;
      // tra la fine dell'animazione e la ripresa di anima, la generazione cambia senza passare da annulla()
      // (annulla la cancellerebbe da sé): si simula togliendola dal giro di annulla con un cambio di generazione diretto
      const p = R.anima(el, [{ opacity: 0 }, { opacity: 0.4 }], { durata: 800 });
      bersaglio = animazioniFinte.at(-1);
      dopoFine = (a) => { if (a === bersaglio) { const c = a.cancel; a.cancel = () => {}; R.annulla(); a.cancel = c; } };
      assert.equal(await p, false, "generazione cambiata: risultato false");
      dopoFine = null;
      assert.equal(el.style.getPropertyValue("opacity"), "", "lo stato finale non si scrive");
      assert.equal(bersaglio.cancellazioni, 1, "anima stacca l'animazione anche al cambio di generazione");
      // a generazione invariata: stato finale scritto e animazione staccata
      assert.equal(await R.anima(el, [{ opacity: 0 }, { opacity: 0.4 }], { durata: 800 }), true);
      assert.equal(el.style.getPropertyValue("opacity"), "0.4");
      assert.equal(animazioniFinte.at(-1).cancellazioni, 1);
    });
  } finally {
    for (const [k, v] of Object.entries(globaliPrima)) { if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
  }
}

// ------------------------------------------------------------------ DOM simulato (jsdom)

let JSDOM = null;
try {
  if (process.env.JSDOM_DIR) ({ JSDOM } = createRequire(path.join(process.env.JSDOM_DIR, "/"))("jsdom"));
  else ({ JSDOM } = await import("jsdom"));
} catch (e) { console.log("jsdom non installato: prove nel DOM simulato saltate"); }

if (JSDOM) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body><div id="banco"></div></body></html>`, { pretendToBeVisual: true });
  const w = dom.window;
  let ridottoSimulato = true;
  w.matchMedia = () => ({ matches: ridottoSimulato, addEventListener() {}, removeEventListener() {} });
  const animazioni = [];
  w.Element.prototype.animate = function (fotogrammi, opz) {
    let annullata = false;
    let rifiuta;
    const finished = new Promise((ok, ko) => { rifiuta = ko; queueMicrotask(() => { if (!annullata && opz.iterations !== Infinity) ok(); }); });
    finished.catch(() => {});
    const a = { opz, fotogrammi, cancel() { if (!annullata) { annullata = true; rifiuta(new Error("AbortError")); } }, finished };
    animazioni.push(a);
    return a;
  };
  for (const k of ["window", "document", "Node", "HTMLElement", "SVGElement", "Element", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
    if (k === "window") globalThis.window = w;
    else if (w[k] !== undefined) globalThis[k] = typeof w[k] === "function" && /^[a-z]/.test(k) ? w[k].bind(w) : w[k];
  }
  const attendiTutto = async (giri = 400) => { for (let i = 0; i < giri; i++) await new Promise((r) => setTimeout(r, 0)); };

  await prova("DOM regia: anima scrive lo stato finale; con movimento ridotto le durate sono zero", async () => {
    ridottoSimulato = true;
    const R = kit.regia();
    assert.equal(R.ridotto, true);
    const el = R.svg("rect", { x: 0 });
    assert.equal(await R.anima(el, [{ opacity: 0 }, { opacity: 0.5 }], { durata: 800 }), true);
    assert.equal(el.style.opacity, "0.5");
    assert.equal(animazioni.at(-1).opz.duration, 0);
    const R2 = kit.regia({ ridotto: false });
    R2.velocita = 2;
    await R2.anima(el, [{ opacity: 1 }], { durata: 800 });
    assert.equal(animazioni.at(-1).opz.duration, 400, "la velocità divide le durate");
    assert.throws(() => { R2.velocita = 0; }, /velocità non valida/);
  });
  await prova("DOM regia: annulla interrompe le animazioni in corso (risultato false), le pause sono annullabili", async () => {
    const R = kit.regia({ ridotto: false });
    const el = R.svg("circle", {});
    const p = R.anima(el, [{ opacity: 1 }], { durata: 5000 });
    R.annulla();
    assert.equal(await p, false);
    const q = R.attendi(1000);
    R.annulla();
    assert.equal(await q, false);
  });
  await prova("DOM regia: testo sotto 14 unità rifiutato, righe multiple in tspan, nota con fondo e righe a capo", async () => {
    const R = kit.regia({ ridotto: true });
    assert.throws(() => R.testo({ x: 0, y: 0, "font-size": 10 }, "piccolo"), /sotto il minimo/);
    const t = R.testo({ x: 5, y: 10, "font-size": 14 }, ["uno", "due"]);
    assert.equal(t.querySelectorAll("tspan").length, 2);
    const g = R.svg("g", {});
    const n = R.nota(g, { x: 10, y: 30, testo: "una nota abbastanza lunga da stare su due righe", max: 220, ruolo: "errore", maxRighe: 2 });
    assert.equal(n.righe.length, 2);
    assert.ok(g.querySelector("rect") && g.querySelectorAll("tspan").length === 2);
    assert.throws(() => R.nota(g, { x: 0, y: 0, testo: "parole ".repeat(30), max: 60, maxRighe: 2 }), /supera 2 righe/);
  });
  await prova("DOM regia: viaggio lungo un tracciato, nastro fermo con movimento ridotto, contatore al valore finale", async () => {
    const R = kit.regia({ ridotto: true });
    const el = R.svg("g", {});
    const tr = kit.tracciato([{ linea: [{ x: 0, y: 0 }, { x: 100, y: 50 }] }]);
    assert.equal(await R.viaggia(el, tr), true);
    assert.equal(el.style.transform, "translate(100px, 50px)");
    const p = R.svg("path", {});
    const n = R.nastro(p);
    assert.equal(p.style.strokeDasharray, "10 8");
    n.ferma();
    const testo = R.testo({ x: 0, y: 0, "font-size": 14 }, "0");
    assert.equal(await R.contatore(testo, 0, 25, { formatta: (v) => `${v} strumenti` }), true);
    assert.equal(testo.textContent, "25 strumenti");
    const R2 = kit.regia({ ridotto: false });
    const t2 = R2.testo({ x: 0, y: 0, "font-size": 14 }, "0");
    assert.equal(await R2.contatore(t2, 3, 9, { durata: 100 }), true);
    assert.equal(t2.textContent, "9");
  });
  await prova("DOM regia: sequenza di passi in ordine, «un passo», pausa e ricomincia", async () => {
    const R = kit.regia({ ridotto: true });
    const fatti = [];
    let reset = 0, fine = 0;
    const seq = R.sequenza({ passi: () => [1, 2, 3].map((k) => async () => { fatti.push(k); return true; }), pausa: 10, suReset: () => { reset += 1; }, suFine: () => { fine += 1; } });
    seq.ricomincia();
    await seq.passo();
    assert.deepEqual(fatti, [1]);
    await seq.avvia();
    assert.deepEqual(fatti, [1, 2, 3]);
    assert.equal(fine, 1);
    await seq.avvia();
    assert.equal(reset, 2, "avvia a fine sequenza riparte da capo");
    assert.deepEqual(fatti, [1, 2, 3, 1, 2, 3]);
  });
  await prova("DOM regia: primo piano si apre sopra la scena, sbiadisce lo sfondo e si chiude", async () => {
    const R = kit.regia({ ridotto: true });
    const S = R.scena({ viewBox: { w: 600, h: 480 }, etichetta: "prova" });
    const pp = R.primoPiano(S.sopra, { da: { x: 10, y: 10, w: 50, h: 40 }, a: { x: 40, y: 40, w: 500, h: 300 }, sfondo: [S.camera], costruisci: (g) => g.append(R.testo({ x: 50, y: 70, "font-size": 18 }, "titolo")) });
    await pp.aperto;
    assert.equal(S.camera.style.opacity, "0.15");
    assert.ok(S.sopra.querySelector(".ka-primo-piano text"));
    await pp.chiudi();
    assert.equal(S.camera.style.opacity, "1");
    assert.equal(S.sopra.children.length, 0);
  });

  const configPiattaforma = JSON.parse(fs.readFileSync(path.join(radice, "config", "piattaforma.json"), "utf8"));
  const cartelle = [configPiattaforma.percorsi_file.cartella_lezioni, configPiattaforma.officina.cartella_lezioni].map((c) => path.join(radice, c));
  const leggi = (nome) => JSON.parse(fs.readFileSync(cartelle.map((c) => path.join(c, nome)).find((f) => fs.existsSync(f)), "utf8"));
  const risolvi = (x, l) => (x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).sort().join() === "en,it" ? x[l]
    : Array.isArray(x) ? x.map((v) => risolvi(v, l)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, risolvi(v, l)])) : x);
  const banco = w.document.getElementById("banco");
  const ciclo = await import(pathToFileURL(path.join(radice, "webapp", "animazioni", "ciclo_agente.js")).href);
  const prese = await import(pathToFileURL(path.join(radice, "webapp", "animazioni", "tre_prese.js")).href);

  for (const ridotto of [true, false]) for (const lingua of ["it", "en"]) {
    await prova(`[${lingua}] DOM ciclo_agente (movimento ridotto: ${ridotto}): senza kit errore esplicito; ogni passo arriva all'esito`, async () => {
      ridottoSimulato = ridotto;
      const lez = risolvi(leggi("ciclo_agente.json"), lingua);
      assert.throws(() => ciclo.monta(banco, lez, { lingua }), /contesto\.kit mancante/);
      const m = ciclo.monta(banco, lez, { lingua, kit });
      try {
        for (const seg of lez.segmenti) {
          m.applica(seg.stato_animazione);
          await m._prova.sequenza.avvia();
          await attendiTutto(20);
          const esito = banco.querySelector(".ca-esito .esito-scheda");
          assert.ok(esito, `${seg.id}: nessun esito`);
          assert.ok(esito.textContent.includes(m._prova.pianifica().esito.testo), seg.id);
          { const m2 = banco.textContent.match(/.{0,40}(\bundefined\b|\bNaN\b|\bnull\b|\[object).{0,40}/); assert.ok(!m2, `${seg.id}: ${m2 && m2[0]}`); }
          const testiSvg = [...banco.querySelectorAll("svg text")];
          assert.ok(testiSvg.length > 20);
          for (const t of testiSvg) if (t.getAttribute("font-size")) assert.ok(Number(t.getAttribute("font-size")) >= kit.TIPO.min_viewbox, t.textContent);
        }
        // limite di giri: la barriera si vede
        m.applica({ ...lez.segmenti[0].stato_animazione, limite_giri: 1 });
        await m._prova.sequenza.avvia();
        await attendiTutto(20);
        assert.ok([...banco.querySelectorAll("svg text")].some((t) => t.textContent === lez.scenario.etichette.stop));
        // clic su uno strumento: primo piano con le chiamate
        banco.querySelector("[data-strumento=crm]").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
        await attendiTutto(10);
        assert.ok(banco.querySelector(".ka-primo-piano"), "primo piano dello strumento assente");
        // formato largo
        m._prova.montaFormato("largo");
        assert.equal(banco.querySelector("svg.ka-svg").getAttribute("viewBox"), "0 0 880 360");
      } finally { m.distruggi(); banco.replaceChildren(); }
    });
    await prova(`[${lingua}] DOM tre_prese (movimento ridotto: ${ridotto}): la richiesta arriva all'esito, Decidi tu ripercorre i 5 casi`, async () => {
      ridottoSimulato = ridotto;
      const lez = risolvi(leggi("tre_prese.json"), lingua);
      assert.throws(() => prese.monta(banco, lez, { lingua }), /contesto\.kit mancante/);
      const m = prese.monta(banco, lez, { lingua, kit });
      try {
        for (const seg of lez.segmenti) {
          m.applica(seg.stato_animazione);
          await attendiTutto(60);
          if (seg.stato_animazione.vista === "banco") {
            assert.ok(await m._prova.manda(true), seg.id);
            const atteso = m._prova.instrada();
            assert.ok(banco.querySelector(".pannello.destra .esito-scheda").textContent.includes(atteso.testo), seg.id);
            assert.equal(banco.querySelector(".tp-config").children.length, prese.righeConfig(lez.scenario, m._prova.stato).length);
          }
          { const m2 = banco.textContent.match(/.{0,40}(\bundefined\b|\bNaN\b|\bnull\b|\[object).{0,40}/); assert.ok(!m2, `${seg.id}: ${m2 && m2[0]}`); }
        }
        m.applica({ vista: "decidi", scelte: Object.fromEntries(lez.scenario.casi.map((c) => [c.id, c.migliore])) });
        // LOTTO 1 (segnalazione B5): le spiegazioni escono una per pressione, mai a tempo
        for (let k = 1; k <= lez.scenario.casi.length; k++) {
          assert.equal(await m._prova.controlla(), true);
          assert.equal(m._prova.rivelati(), k, `dopo ${k} pressioni`);
          assert.equal(banco.querySelectorAll(".tp-caso.giusto").length, k, `casi rivelati dopo ${k} pressioni`);
        }
        assert.equal(banco.querySelectorAll(".tp-caso.giusto").length, lez.scenario.casi.length);
        banco.querySelector("[data-server=filesystem]").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
        await attendiTutto(10);
        assert.equal(banco.querySelectorAll(".ka-primo-piano .ka-mono").length, 15, "il primo piano mostra i 15 strumenti del filesystem");
      } finally { m.distruggi(); banco.replaceChildren(); }
    });
  }
  // GIRO 1 STUDENTE O10 (25/11/2026): le quattro lezioni di approfondimento di O10 condividono lo stesso motore, copiato
  // in quattro file; il ramo «difetto» di «Controlla» lo usa solo la scheda di PO10.1 (telaio_tappe). Qui la copia
  // collaudo_finale lo percorre con quella scheda: un difetto del motore comune si vede anche in questa copia.
  const copiaMotore = await import(pathToFileURL(path.join(radice, "webapp", "animazioni", "collaudo_finale.js")).href);
  for (const lingua of ["it", "en"]) {
    await prova(`[${lingua}] DOM motore comune di O10: la copia collaudo_finale percorre il ramo «difetto» di «Controlla» con la scheda di PO10.1`, async () => {
      ridottoSimulato = true;
      const lez = risolvi(leggi("telaio_tappe.json"), lingua);
      assert.equal(lez.scenario.decidi.tipo, "difetto");
      const m = copiaMotore.monta(banco, lez, { lingua, kit });
      try {
        m.applica(lez.segmenti.find((x) => x.stato_animazione.vista === "decidi").stato_animazione);
        await attendiTutto(60);
        for (let k = 1; k <= lez.scenario.decidi.casi.length; k++) {
          assert.equal(await m._prova.controlla(), true, `pressione ${k}`);
          assert.equal(m._prova.mostrati(), k, `casi mostrati dopo ${k} pressioni`);
        }
        assert.equal(await m._prova.controlla(), true, "dopo l'ultimo caso «Controlla» non rifà niente");
        { const m2 = banco.textContent.match(/.{0,40}(\bundefined\b|\bNaN\b|\bnull\b|\[object).{0,40}/); assert.ok(!m2, m2 && m2[0]); }
      } finally { m.distruggi(); banco.replaceChildren(); }
    });
  }
}

console.log(`\n${prove} prove superate`);
process.exit(0);
