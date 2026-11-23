// Prove della lezione P5.4 "La mappa dei significati" (logica e geometria pure, IT ed EN).
import { cerca, misura, rispondi, ruoloPorzione, ruoloEsito, formattaMisura, plurale, quadroIniziale, AVVIO_AL_PASSO, inScena, yRiga, riquadroMisura, geometriaEtichette, riquadroEtichetta, limiti, segmentiVolo, VIEWBOX, GEO } from "../../webapp/animazioni/mappa_significati.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "mappa_significati: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("mappa_significati.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);

  prova(`[${lingua}] mappa_significati: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const x of L.segmenti) {
      assert.equal(Object.keys(x.stato_animazione).sort().join(), chiavi, x.id);
      if (x.id !== "riassunto") assert.ok(x.prova, `${x.id}: manca la prova`);
      n += x.narrazione.reduce((t, y) => t + parole(y), 0) + (x.prova ? parole(x.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova);
    for (const id of ["codici", "non_so"]) assert.ok(seg(id), `passo citato dalle domande: ${id}`);
  });

  prova(`[${lingua}] mappa_significati: nella finestra 3 solo i comandi del passo, finestre citate per numero`, () => {
    for (const x of L.segmenti) {
      assert.equal(x.stato_animazione.comandi[0], "avvia", x.id);
      assert.equal(x.stato_animazione.riordino, false, x.id);
      if (x.prova) assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
    }
    assert.ok(["k", "riordino"].every((c) => seg("mappa").stato_animazione.comandi.includes(c)));
    assert.ok(seg("significato").stato_animazione.comandi.includes("modo") && seg("significato").stato_animazione.modo === "parole");
    assert.ok(seg("codici").stato_animazione.comandi.includes("modo") && seg("codici").stato_animazione.modo === "significato");
    assert.ok(seg("fonti").stato_animazione.comandi.includes("fonti") && seg("fonti").stato_animazione.fonti.includes("l24"));
    assert.ok(seg("non_so").stato_animazione.comandi.includes("non_so") && seg("non_so").stato_animazione.non_so);
  });

  prova(`[${lingua}] mappa_significati: il gesto di ogni passo cambia la ricerca e la risposta`, () => {
    const s1 = seg("mappa").stato_animazione;
    const m1 = misura(sc, { ...s1, k: 1 }), m20 = misura(sc, { ...s1, k: 20 });
    assert.ok(m20.richiamo >= m1.richiamo && m20.precisione < m1.precisione, "k alto: richiamo su, precisione giu'");
    const rr = cerca(sc, { ...s1, riordino: true });
    assert.ok(rr.candidati.length === sc.riordino.candidati && rr.lista.length <= sc.riordino.tenuti);
    assert.ok(misura(sc, { ...s1, riordino: true }).precisione >= misura(sc, { ...s1, k: 20 }).precisione);
    const s2 = seg("significato").stato_animazione;
    assert.equal(cerca(sc, s2).lista.length, 0);
    assert.notEqual(rispondi(sc, s2).esito, "giusta");
    assert.equal(rispondi(sc, { ...s2, modo: "significato" }).esito, "giusta");
    const s3 = seg("codici").stato_animazione;
    assert.equal(rispondi(sc, s3).esito, "sbagliata");
    assert.equal(rispondi(sc, { ...s3, modo: "ibrida" }).esito, "giusta");
    const s4 = seg("fonti").stato_animazione;
    assert.equal(rispondi(sc, s4).esito, "sbagliata");
    assert.equal(rispondi(sc, { ...s4, fonti: s4.fonti.filter((f) => f !== "l24") }).esito, "giusta");
    const s5 = seg("non_so").stato_animazione;
    assert.equal(rispondi(sc, s5).esito, "non_so");
    assert.equal(rispondi(sc, { ...s5, non_so: false }).esito, "inventata");
    assert.equal(rispondi(sc, { ...s5, non_so: false }).citazioni.length, 0);
    assert.equal(ruoloPorzione(sc, s4, "l24_a"), "errore");
    for (const e of ["giusta", "non_so", "sbagliata", "inventata"]) assert.ok(ruoloEsito(e));
  });

  prova(`[${lingua}] mappa_significati: il «Prova tu» non anticipa il risultato; stato iniziale vuoto`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova), x.id);
      for (const k of ["non_so", "nota_giusta", "nota_inventata", "nota_non_so"]) assert.ok(!x.prova.includes(T[k]), `${x.id}: ${k}`);
      for (const d of sc.domande) assert.ok(!x.prova.includes(d.inventata));
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale();
    assert.ok(q.lista.length === 0 && q.precisione === null && q.risposta === null);
    assert.equal(formattaMisura(sc, 0.5), lingua === "it" ? "0,50" : "0.50");
    assert.equal(formattaMisura(sc, null), T.nessun_valore);
    assert.ok(plurale(T, "altre", 1).includes("1") && plurale(T, "altre", 14).includes("14"));
  });

  prova(`[${lingua}] mappa_significati: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
    const et = geometriaEtichette(sc);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    const M = GEO.mappa;
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.mappa) assert.ok(b.x0 >= M.x + 4 && b.x1 <= M.x + M.w - 4 && b.y0 >= M.y + 2 && b.y1 <= M.y + M.h - 2, `«${e.testo}» esce dalla mappa`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // le etichette dei temi non coprono i puntini
    for (const { e, b } of riq.filter((x) => x.e.mappa)) for (const p of [...sc.porzioni, ...sc.domande]) {
      const q = inScena(sc, p), r = GEO.punto_r + 2;
      assert.ok(!(q.x + r > b.x0 && q.x - r < b.x1 && q.y + r > b.y0 && q.y - r < b.y1), `«${e.testo}» copre ${p.id}`);
    }
    const LI = limiti();
    const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);
    for (const d of sc.domande) assert.ok(w(kit.riempi(T.domanda_titolo, { q: d.testo }), 14, { grassetto: true }) <= LI.domanda.max, d.testo);
    for (const p of sc.porzioni) assert.ok(w(p.breve, 14, { grassetto: true }) <= LI.riga.max, `«${p.breve}»`);
    assert.ok(w(plurale(T, "altre", 14), 14) <= GEO.lista.w - 20 && w(T.lista_vuota, 14) <= GEO.lista.w - 20);
    for (const d of sc.domande) for (const fonti of [base.fonti, sc.fonti.map((f) => f.id)]) for (const modo of ["parole", "significato", "ibrida"]) for (const non_so of [true, false]) for (const k of [1, 3, 20]) {
      const r = rispondi(sc, st({ domanda: d.id, fonti, modo, non_so, k }));
      assert.ok(kit.aCapoPx(r.testo, 14, LI.bolla.max).length <= LI.bolla.righe, r.testo);
    }
    for (let i = 0; i < 2; i++) { const r = riquadroMisura(i); assert.ok(w(sc.etichette[i ? "richiamo" : "precisione"], 14, { grassetto: true }) + w("0,00", 14, { grassetto: true }) + 30 <= r.w); }
    assert.ok(yRiga(sc.righe_lista) + 14 <= GEO.lista.y + GEO.lista.h && GEO.misure.y + GEO.misure.h <= GEO.bolla.y - 6 && GEO.lista.x >= M.x + M.w + 8);
  });

  prova(`[${lingua}] mappa_significati: puntini e voli dentro la mappa e la scena`, () => {
    const M = GEO.mappa;
    for (const p of [...sc.porzioni, ...sc.domande]) {
      const q = inScena(sc, p);
      assert.ok(q.x - GEO.punto_r >= M.x && q.x + GEO.punto_r <= M.x + M.w && q.y - GEO.punto_r >= M.y && q.y + GEO.punto_r <= M.y + M.h, p.id);
    }
    const dentro = (p) => p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h;
    for (const p of sc.porzioni) for (let k = 0; k < sc.righe_lista; k++) { const tr = kit.tracciato(segmentiVolo(sc, p.id, k)); for (let i = 0; i <= 20; i++) assert.ok(dentro(tr.punto(i / 20)), p.id); }
  });
}
