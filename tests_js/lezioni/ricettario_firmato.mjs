// Prove della lezione PO7.1 "Il ricettario che si firma da solo" (logica pura, entrambe le lingue).
import { createHash } from "node:crypto";
import { sha256, formaCanonica, ricettaCon, impronta, breveImpronta, sali, valoriBarattoli, esito, verifica, FORMATI, tracciati, geometriaEtichette, riquadroEtichetta, limiti, riquadroVaso, riquadroCifra, riquadroChipFuori, riquadroTarghetta } from "../../webapp/animazioni/ricettario_firmato.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "ricettario_firmato: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("ricettario_firmato.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const VB = FORMATI.unico.vb;

  prova(`[${lingua}] ricettario_firmato: segmenti validi, stesse chiavi, riassunto in 3 frasi, un passo per ogni vista`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["ricetta", "alias", "impronta", "versione", "decidi"]);
  });

  prova(`[${lingua}] ricettario_firmato: SHA-256 vero (uguale a node:crypto) e forma canonica a chiavi ordinate`, () => {
    for (const t of ["", "abc", "ricetta àèé €", "x".repeat(130)]) assert.equal(sha256(t), createHash("sha256").update(t, "utf8").digest("hex"), t);
    assert.equal(formaCanonica({ b: 1, a: { d: 2, c: 3 }, impronta: "x" }, "impronta"), '{"a":{"c":3,"d":2},"b":1}');
    const r = sc.ricetta;
    assert.equal(impronta(sc, r), createHash("sha256").update(formaCanonica(r, sc.campo_impronta)).digest("hex"));
    assert.equal(impronta(sc, { ...r, impronta: "qualsiasi" }), impronta(sc, r), "il campo impronta resta fuori dal calcolo");
  });

  prova(`[${lingua}] ricettario_firmato: ogni modifica cambia l'impronta, la ricetta di partenza la ritrova`, () => {
    const h0 = impronta(sc, ricettaCon(sc, null));
    const viste = new Set([h0]);
    for (const m of sc.modifiche) {
      const h = impronta(sc, ricettaCon(sc, m.id));
      assert.ok(!viste.has(h), `${m.id}: impronta non nuova`);
      viste.add(h);
      assert.notEqual(breveImpronta(sc, h), breveImpronta(sc, h0));
    }
    assert.equal(impronta(sc, ricettaCon(sc, null)), h0);
    // la virgola cambia di un solo carattere le istruzioni
    assert.equal([...ricettaCon(sc, "virgola").istruzioni].length, [...sc.ricetta.istruzioni].length + 1);
    assert.equal(esito(sc, st({ passo: "impronta", modifica: null }), "partenza").classe, "ok");
  });

  prova(`[${lingua}] ricettario_firmato: MAGGIORE.MINORE.CORREZIONE (le cifre a destra tornano a 0)`, () => {
    assert.equal(sali("1.3.0", "maggiore"), "2.0.0");
    assert.equal(sali("1.3.0", "minore"), "1.4.0");
    assert.equal(sali("1.3.0", "correzione"), "1.3.1");
    assert.equal(sali("1.3.7", "minore"), "1.4.0");
    assert.throws(() => sali("1.3", "minore"));
    assert.throws(() => sali("1.3.0", "nessuna"));
    for (const id of sc.modifiche_versione) assert.ok(["maggiore", "minore", "correzione"].includes(sc.modifiche.find((m) => m.id === id).cifra));
    assert.deepEqual(new Set(sc.modifiche_versione.map((id) => sc.modifiche.find((m) => m.id === id).cifra)), new Set(["maggiore", "minore", "correzione"]), "il passo versione mostra le tre cifre");
    const e = esito(sc, st({ passo: "versione", modifica: "formato" }), "modifica");
    assert.ok(e.breve.includes("2.0.0"));
  });

  prova(`[${lingua}] ricettario_firmato: gli esiti dei gesti dipendono dallo stato (alias = modifica invisibile)`, () => {
    assert.equal(esito(sc, st({ passo: "alias", modello: "alias" }), "notte").tipo, "invisibile");
    assert.equal(esito(sc, st({ passo: "alias", modello: "esatto" }), "notte").tipo, "stabile");
    assert.equal(esito(sc, st({}), "chiave").classe, "male");
    assert.equal(esito(sc, st({}), "dati").classe, "male");
    const seg = esito(sc, st({ passo: "versione", modifica: "priorita" }), "segui");
    assert.ok(seg.testo.includes("1.4.0") && seg.testo.includes(breveImpronta(sc, impronta(sc, ricettaCon(sc, "priorita")))));
    assert.notEqual(sc.risposte.base, sc.risposte.cambiata);
    assert.ok(sc.modello_alias.endsWith(":latest") && !sc.ricetta.modello.includes("latest"));
  });

  prova(`[${lingua}] ricettario_firmato: i numeri e i nomi del testo coincidono con i dati`, () => {
    assert.ok(narr("impronta").includes(String(sc.caratteri_impronta)));
    assert.ok(narr("alias").includes(sc.ricetta.modello) && narr("alias").includes(sc.modello_alias));
    assert.ok(narr("decidi_cifra").includes(sc.ricetta.versione));
    assert.ok(narr("decidi_cifra").includes("13"), "la lezione cita l'esercizio 13");
    assert.ok(/O7/.test(narr("decidi_cifra")), "titolo dell'esercizio");
    assert.ok(sc.etichette.esercizio.includes("13"));
  });

  prova(`[${lingua}] ricettario_firmato: Decidi tu, riscontro completo e senza sequenze indovinabili`, () => {
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.cifra]));
    assert.equal(verifica(sc, st({ scelte: tutte })).giuste, sc.casi.length);
    const v0 = verifica(sc, st({ scelte: {} }));
    assert.equal(v0.giuste, 0);
    assert.ok(v0.righe.every((r) => r.esito === "vuoto"));
    for (const x of ["maggiore", "minore", "correzione"]) {
      const v = verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, x])) }));
      assert.ok(v.giuste <= 2, `sempre «${x}» fa ${v.giuste} punti`);
    }
    const seq = sc.casi.map((c) => c.cifra);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `sequenza ciclica di periodo ${p}`);
    assert.ok(verifica(sc, st({ scelte: { k1: "maggiore" } })).sintesi.startsWith("1 "), "plurale: 1 giusta");
    assert.ok(!/\b1 giuste\b|\b1 rights\b/.test(verifica(sc, st({ scelte: { k1: "maggiore" } })).sintesi));
  });

  prova(`[${lingua}] ricettario_firmato: il «Prova tu» non anticipa l'esito`, () => {
    const brevi = Object.entries(sc.testi).filter(([k]) => k.startsWith("breve_")).map(([, v]) => v.split(/[:.]/)[0].trim().toLowerCase());
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      const p = seg.prova.toLowerCase();
      for (const b of brevi) if (b.length > 8 && !b.includes("{")) assert.ok(!p.includes(b), `${seg.id}: la prova contiene «${b}»`);
      assert.ok(/\b[1-4]\b/.test(seg.prova), `${seg.id}: la prova cita le finestre per numero`);
    }
  });

  prova(`[${lingua}] ricettario_firmato: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.etichette); raccogli(sc.casi); raccogli(sc.modifiche);
    for (const t of testi) assert.ok(t.trim().length > 0, "testo vuoto");
    for (const seg of L.segmenti) for (const g of ["chiave", "dati", "notte", "partenza", "segui"]) {
      const e = esito(sc, seg.stato_animazione, g);
      for (const t of [e.testo, e.breve]) assert.ok(t && !/\{\w+\}|undefined|NaN|null/.test(t), t);
    }
    for (const id of [...sc.modifiche_impronta, ...sc.modifiche_versione]) for (const passo of ["impronta", "versione"]) {
      const e = esito(sc, st({ passo, modifica: id }), "modifica");
      assert.ok(!/\{\w+\}|undefined|NaN|null/.test(e.testo + e.breve), e.testo);
    }
  });

  prova(`[${lingua}] ricettario_firmato: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // etichetta del barattolo e suo valore piu' lungo non si toccano
    const Lm = limiti();
    for (const b of sc.barattoli) assert.ok(FORMATI.unico.vasi.etichetta_x + kit.larghezzaStimata(b.nome, 15, { grassetto: true }) + 6 <= FORMATI.unico.vasi.valore_x, b.nome);
    assert.ok(riquadroCifra(2).x + riquadroCifra(2).w <= FORMATI.unico.carta.x + FORMATI.unico.carta.w - 8);
    assert.ok(kit.larghezzaStimata("x".repeat(sc.caratteri_impronta), 14, { mono: true }) <= Lm.hex.max, "impronta breve troppo larga");
    assert.ok(riquadroChipFuori(1).y + riquadroChipFuori(1).h <= FORMATI.unico.fuori.y + FORMATI.unico.fuori.h - 4);
  });

  prova(`[${lingua}] ricettario_firmato: testi dinamici (valori, risposte, banda, targhetta) stanno al loro posto`, () => {
    const Lm = limiti();
    const ricette = [null, ...sc.modifiche.map((m) => m.id)].map((id) => ricettaCon(sc, id));
    for (const r of ricette) for (const nome of [sc.ricetta.modello, sc.modello_alias]) {
      for (const [k, v] of Object.entries(valoriBarattoli(sc, r, nome))) assert.ok(kit.larghezzaStimata(v, Lm.valore.px, { mono: true }) <= Lm.valore.max, `${k}: «${v}»`);
    }
    for (const t of Object.values(sc.risposte)) assert.ok(kit.aCapoPx(t, Lm.risposta.px, Lm.risposta.max).length <= Lm.risposta.righe, `risposta: «${t}»`);
    const pieni = { impronta: "abcdef123456", versione: "2.0.0", cifra: sc.etichette.cifra_correzione, modifica: sc.modifiche[0].nome, n: 5, testo: "", giuste: 4, totali: 5, perche: "" };
    const banda = [...Object.entries(sc.testi).filter(([k]) => k.startsWith("breve_")).map(([, v]) => kit.riempi(v, pieni)),
      ...Object.entries(sc.etichette).filter(([k]) => k.startsWith("banda_")).map(([, v]) => v), kit.riempi(sc.testi.banda_applico, pieni),
      ...sc.modifiche.map((m) => kit.riempi(sc.testi.banda_applico, { modifica: m.nome })),
      ...sc.casi.map((c, i) => kit.riempi(sc.testi.caso, { n: i + 1, testo: c.testo })), sc.testi.ver_tutto_giusto, kit.riempi(sc.testi.ver_punteggio, pieni)];
    for (const t of banda) assert.ok(kit.aCapoPx(t, Lm.banda.px, Lm.banda.max, { grassetto: true }).length <= Lm.banda.righe, `banda: «${t}»`);
    assert.ok(kit.larghezzaStimata("v10.10.10", 14, { mono: true }) <= Lm.targhetta.max);
    const tg = riquadroTarghetta();
    assert.ok(tg.y + tg.h <= FORMATI.unico.risposta.y + FORMATI.unico.risposta.h);
    for (let i = 0; i < sc.barattoli.length; i++) assert.ok(riquadroVaso(i).y + riquadroVaso(i).h <= FORMATI.unico.sigillo.y_etichetta - 16, `vaso ${i} tocca il sigillo`);
  });

  prova(`[${lingua}] ricettario_firmato: i tracciati restano nella scena e i colori sono ruoli della palette`, () => {
    const t = tracciati();
    for (const segs of [t.lead, t.fuori(0), t.fuori(1), t.aggiornamento]) {
      const tr = kit.tracciato(segs);
      for (let k = 0; k <= 40; k++) { const p = tr.punto(k / 40); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h, "fuori scena"); }
    }
    for (const b of sc.barattoli) assert.ok(kit.PALETTE[b.colore], b.colore);
  });
}
