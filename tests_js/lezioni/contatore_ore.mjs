// Prove della lezione PO6.2 "Il contatore delle ore" (logica e geometria pure, entrambe le lingue).
import { mese, esitoMese, trasloco, verifica, indiciRisposte, giorniLavoro, geometriaEtichette, riquadroEtichetta, riquadroCella, tracciatoGoccia, limiti, VIEWBOX, plurale, moltiplicatore } from "../../webapp/animazioni/contatore_ore.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "contatore_ore: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("contatore_ore.json"), lingua);
  const sc = L.scenario;
  const P = sc.piano_gratuito;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = lingua === "it" ? "finestra" : "window";

  prova(`[${lingua}] contatore_ore: segmenti validi, stesse chiavi, comandi esistenti, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      for (const c of s.stato_animazione.comandi) assert.ok(sc.comandi.some((x) => x.id === c), `${s.id}: ${c}`);
      assert.ok(mese(sc, s.stato_animazione).giorni.length === sc.modello.giorni_mese);
      if (s.id !== "riassunto") assert.ok(s.prova && new RegExp(`${W} [1-4]`).test(s.prova), `${s.id}: prova con le finestre`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(!L.segmenti.at(-1).prova);
  });

  prova(`[${lingua}] contatore_ore: quote dallo scenario, con data, uguali al testo; ore = quota / moltiplicatore`, () => {
    assert.ok(narr("ore_core").includes(String(P.ore_core)) && narr("ore_core").includes(String(P.gb_mese)) && narr("ore_core").includes(P.verificato_il));
    for (const m of P.macchine) assert.ok(narr("ore_core").includes(String(P.ore_core / m.molt)), `${P.ore_core / m.molt} ore`);
    assert.ok(narr("inattivita").includes(String(P.inattivita_min)));
    assert.ok(narr("trasloco").includes(String(P.conservazione_giorni)));
    assert.ok(narr("ore_core").includes(String(sc.modello.ore_giorno)) && narr("ore_core").includes(String(sc.modello.giorni_lavoro)), "le ipotesi del calendario sono dichiarate");
    assert.equal(giorniLavoro(sc).length, sc.modello.giorni_lavoro);
    assert.equal(moltiplicatore(sc, 8), 8);
  });

  prova(`[${lingua}] contatore_ore: il colore segue il peso sulla quota (128 ore-core a vuoto non e' mai verde)`, () => {
    const caso = mese(sc, st({ core: 8, inattivita: 30, a_mano: false }));
    assert.ok(caso.vuoto > P.ore_core, `a vuoto ${caso.vuoto}`);
    assert.equal(caso.classe, "errore");
    assert.equal(mese(sc, st({ core: 2, a_mano: true })).classe, "ok");
    assert.notEqual(mese(sc, st({ core: 2, a_mano: false })).classe, "ok", "ore a vuoto: almeno un avviso");
    assert.equal(mese(sc, st({ core: 2, inattivita: 240 })).classe, "errore");
    for (const c of [2, 4, 8]) for (const i of [30, 60, 240]) for (const a of [true, false]) {
      const m = mese(sc, st({ core: c, inattivita: i, a_mano: a }));
      if (m.totale > P.ore_core) assert.notEqual(m.classe, "ok", `${c}/${i}/${a}`);
      if (m.classe === "ok") assert.ok(m.totale <= P.ore_core * sc.modello.soglia_avviso && m.vuoto === 0);
    }
  });

  prova(`[${lingua}] contatore_ore: core, arresto, spazio e pagamento cambiano il mese come dice il testo`, () => {
    const d2 = mese(sc, st({ core: 2 })).fine, d4 = mese(sc, st({ core: 4 })).fine, d8 = mese(sc, st({ core: 8 })).fine;
    assert.equal(d2, null, "su 2 core la quota basta");
    assert.ok(d4 !== null && d8 !== null && d8 < d4, "8 core finiscono prima di 4");
    const ferma = mese(sc, st({ core: 8, limite: "zero" }));
    assert.ok(ferma.giorni.some((g) => g.tipo === "fermo") && !ferma.giorni.some((g) => g.tipo === "paghi"));
    const paga = mese(sc, st({ core: 8, limite: "sopra" }));
    assert.ok(paga.giorni.some((g) => g.tipo === "paghi") && !paga.giorni.some((g) => g.tipo === "fermo"));
    // dopo la fine si segnano solo i giorni di lavoro (mai quelli di riposo)
    const lavoro = new Set(giorniLavoro(sc));
    for (const g of paga.giorni) if (g.tipo === "paghi" || g.tipo === "fermo") assert.ok(lavoro.has(g.d), `giorno ${g.d}`);
    const spazio = mese(sc, st({ tenuti: 4, gb: 4 }));
    assert.equal(spazio.causa, "spazio");
    assert.equal(mese(sc, st({ tenuti: 0, gb: 4 })).causa, null);
    // i serbatoi scendono senza salire mai
    for (const s of [st({ core: 8 }), st({ tenuti: 4, gb: 8 })]) {
      const m = mese(sc, s);
      for (let i = 1; i < m.giorni.length; i++) { assert.ok(m.giorni[i].ore <= m.giorni[i - 1].ore); assert.ok(m.giorni[i].gb <= m.giorni[i - 1].gb); }
    }
  });

  prova(`[${lingua}] contatore_ore: esiti con plurali giusti e numeri coerenti con la scena`, () => {
    const e = esitoMese(sc, st({ core: 8 }));
    const m = mese(sc, st({ core: 8 }));
    assert.ok(e.righe.join(" ").includes(String(m.totale)) && e.righe.join(" ").includes(String(m.fine)));
    for (const s of [st({ core: 4 }), st({ core: 8 }), st({ core: 4, limite: "sopra" }), st({ tenuti: 4, gb: 8 })]) for (const r of esitoMese(sc, s).righe) assert.ok(!/\b1 (giorni|days)\b/.test(r) && !/\{\w+\}|undefined|NaN/.test(r), r);
    assert.equal(plurale(sc.testi, "giorni", 1), sc.testi.giorni_1);
    assert.equal(trasloco(sc, st({ assenza: 35, push: false })).tipo, "errore");
    assert.equal(trasloco(sc, st({ assenza: 35, push: true })).tipo, "ok");
    assert.equal(trasloco(sc, st({ assenza: 10, push: false })).tipo, "avviso");
    assert.ok(trasloco(sc, st({ assenza: 35 })).cancellato && !trasloco(sc, st({ assenza: 10 })).cancellato);
  });

  prova(`[${lingua}] contatore_ore: il «Prova tu» non anticipa il risultato`, () => {
    const vietati = Object.keys(sc.testi).filter((k) => k.startsWith("esito_")).map((k) => sc.testi[k].split("{")[0].trim()).filter((x) => x.length > 8);
    for (const s of L.segmenti.filter((x) => x.prova)) for (const v of vietati) assert.ok(!s.prova.includes(v), `${s.id}: «${v}»`);
  });

  prova(`[${lingua}] contatore_ore: Decidi tu senza sequenze indovinabili, la mossa giusta migliora davvero il mese`, () => {
    const idx = indiciRisposte(sc);
    const n = sc.azioni.length;
    for (let k = 0; k < n; k++) assert.ok(idx.some((x, i) => x !== (i + k) % n), `scorrimento di ${k}`);
    assert.equal(new Set(idx).size, idx.length);
    for (const a of sc.azioni) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, a.id])) })).giuste <= 1);
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, st({ scelte: tutte })).giuste, sc.casi.length);
    assert.equal(verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].migliore } })).sintesi, kit.riempi(sc.testi.ver_punteggio_1, { totali: sc.casi.length }));
    const ordine = { ok: 0, avviso: 1, errore: 2 };
    for (const c of sc.casi) {
      const b = { ...base, ...sc.riferimento };
      if (c.vista === "mese") {
        const prima = mese(sc, { ...b, ...c.prima }), dopo = mese(sc, { ...b, ...c.dopo });
        assert.ok(ordine[dopo.classe] < ordine[prima.classe] || (prima.giorni.some((g) => g.tipo === "paghi") && !dopo.giorni.some((g) => g.tipo === "paghi")), `${c.id}: la mossa giusta non migliora il mese`);
      } else assert.ok(trasloco(sc, { ...b, ...c.dopo }).salvo && !trasloco(sc, { ...b, ...c.prima }).salvo, c.id);
    }
  });

  const combinazioni = [];
  for (const v of ["mese", "trasloco", "decidi"]) combinazioni.push(st({ vista: v }));
  for (const v of ["mese", "trasloco", "decidi"]) prova(`[${lingua}] contatore_ore (${v}): testo in scena >= ${kit.TIPO.min_viewbox} unita', dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit, st({ vista: v }));
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 2 && b.x1 <= e.riquadro.x1 - 2 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (riq[i].e.alternativa && riq[i].e.alternativa === riq[j].e.alternativa) continue;
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  prova(`[${lingua}] contatore_ore: valori delle celle, numeri dei serbatoi e giorni del cursore stanno al loro posto; gocce nella scena`, () => {
    for (const c of [2, 4, 8]) for (const i of [30, 60, 240]) {
      const m = mese(sc, st({ core: c, inattivita: i }));
      for (const g of m.giorni) assert.ok(kit.larghezzaStimata(String(Math.round((g.attive + g.vuoto) * 10) / 10), 14, { grassetto: true }) <= limiti().cella.max, `cella ${g.attive + g.vuoto}`);
    }
    assert.ok(kit.larghezzaStimata(String(P.ore_core), 26, { grassetto: true }) <= limiti().numero.max);
    for (const n of [0, 1, 35, 2 * P.conservazione_giorni]) assert.ok(kit.larghezzaStimata(plurale(sc.testi, "giorni", n), 15, { grassetto: true }) <= limiti().cursore.max);
    for (let d = 1; d <= sc.modello.giorni_mese; d++) {
      const c = riquadroCella(d, sc);
      assert.ok(c.x + c.w <= 404 && c.y + c.h <= 312, `cella ${d}`);
      const tr = kit.tracciato(tracciatoGoccia(d, sc));
      for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h, `goccia ${d}`); }
    }
  });

  prova(`[${lingua}] contatore_ore: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.casi); raccogli(sc.azioni);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`); }
  });
}
