// Prove della lezione P4.2 "Strumento confuso contro strumento chiaro" (logica pura e geometria, entrambe le lingue).
import { punteggio, esitiCompiti, traccia, reazione, emailInviate, verificaCassetti, plurale, FORMATI, limiti, chipsParametri, cassetta, tracciatoSalto, tracciatoCompito, tracciatoInvio, postoGettone, postoNota, geometriaEtichette, riquadroEtichetta, postoBustaCasella } from "../../webapp/animazioni/strumento_chiaro.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "strumento_chiaro: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("strumento_chiaro.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  const schede = [];
  for (const nome of ["vago", "chiaro"]) for (const descrizione of ["vaga", "chiara"]) for (const parametri of ["grezzi", "tipizzati"]) for (const granularita of ["api", "compito", "multi"])
    for (const [strumenti, sovrapposti] of [[sc.strumenti.min, false], [sc.strumenti.max, false], [sc.strumenti.max, true]]) schede.push(st({ nome, descrizione, parametri, granularita, strumenti, sovrapposti }));

  prova(`[${lingua}] strumento_chiaro: passi in ordine, stesse chiavi, riassunto in 3 frasi, id delle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C36", "C37"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["nome", "parametri", "sovrapposti", "errori", "azioni", "decidi"]);
    for (const id of ["errori", "parametri"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] strumento_chiaro: la scheda decide le scelte corrette (illustrative), distribuite senza caso`, () => {
    const peggio = punteggio(sc, st({})).corrette;
    const meglio = punteggio(sc, st({ nome: "chiaro", descrizione: "chiara", parametri: "tipizzati", granularita: "compito" })).corrette;
    assert.ok(meglio > peggio);
    assert.equal(meglio, sc.compiti_totali);
    // il numero di strumenti distinti non penalizza, i sovrapposti sì
    const dist = (n, sov) => punteggio(sc, st({ nome: "chiaro", descrizione: "chiara", parametri: "tipizzati", granularita: "compito", strumenti: n, sovrapposti: sov })).corrette;
    assert.equal(dist(sc.strumenti.min, false), dist(sc.strumenti.max, false));
    assert.ok(dist(sc.strumenti.max, true) < dist(sc.strumenti.min, true));
    for (const s of schede) {
      const e = esitiCompiti(sc, s);
      assert.equal(e.length, sc.compiti_totali);
      assert.equal(e.filter(Boolean).length, punteggio(sc, s).corrette);
      for (const t of traccia(sc, s)) assert.ok(pulito(t.testo), t.testo);
    }
  });

  prova(`[${lingua}] strumento_chiaro: ogni messaggio d'errore porta la busta su una strada diversa`, () => {
    const fini = new Set();
    for (const e of sc.errori) {
      const r = reazione(sc, st({ errore: e.id }));
      fini.add(r.fine);
      assert.equal(r.salti[0].da, "agente");
      for (let i = 1; i < r.salti.length; i++) assert.equal(r.salti[i].da, r.salti[i - 1].a, `${e.id}: salto ${i} non parte da dove è arrivata la busta`);
      assert.ok(pulito(e.reazione) && pulito(e.messaggio));
    }
    assert.equal(fini.size, sc.errori.length);
    assert.equal(reazione(sc, st({ errore: "e500" })).tentativi, 3);
    assert.ok(seg("errori").narrazione.some((n) => n.includes("success")));
  });

  prova(`[${lingua}] strumento_chiaro: idempotenza, cassetti senza sequenze indovinabili, plurali`, () => {
    assert.equal(emailInviate(st({ idempotenza: false }), 2), 2);
    assert.equal(emailInviate(st({ idempotenza: true }), 2), 1);
    assert.equal(emailInviate(st({}), 0), 0);
    const giuste = Object.fromEntries(sc.utensili.map((u) => [u.id, u.giusto]));
    assert.equal(verificaCassetti(sc, st({ scelte: giuste })).giuste, sc.utensili.length);
    assert.equal(verificaCassetti(sc, st({ scelte: {} })).giuste, 0);
    for (const c of sc.cassetti) assert.ok(verificaCassetti(sc, st({ scelte: Object.fromEntries(sc.utensili.map((u) => [u.id, c.id])) })).giuste <= Math.ceil(sc.utensili.length / 3), c.id);
    const seq = sc.utensili.map((u) => u.giusto);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    assert.ok(verificaCassetti(sc, st({ scelte: { [sc.utensili[0].id]: sc.utensili[0].giusto } })).sintesi.includes("1 "));
    assert.ok(plurale(T, "email_arrivate", 1) !== riempiN(T.email_arrivate, 1));
    function riempiN(m, n) { return m.replace("{n}", n); }
  });

  prova(`[${lingua}] strumento_chiaro: testi della banda e del messaggio in 2 righe, prove senza esito`, () => {
    const Lb = limiti().banda, Lm = limiti().messaggio;
    const righe = (t, Lx) => kit.aCapoPx(t, Lx.px, Lx.max).length;
    for (const e of sc.errori) { assert.ok(righe(e.reazione, Lb) <= 2, `banda: ${e.reazione}`); assert.ok(righe(e.messaggio, Lm) <= 2, `messaggio: ${e.messaggio}`); }
    for (const t of [T.doppione, T.idem_ok, E.banda_decidi, riempiN(T.sintesi_punteggio)]) assert.ok(righe(t, Lb) <= 2, t);
    function riempiN(m) { return m.replace("{n}", "20").replace("{tot}", "20"); }
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/salgono|go up|due email|two emails|una sola|just one|gira in tondo|circles|cassetto giusto|right drawer/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
    for (const t of [E.ciclo, E.gia_inviato, ...["fermo", "segnalato", "aggiornato", "falso"].map((k) => E[`fine_${k}`])]) assert.ok(t.trim());
  });

  prova(`[${lingua}] strumento_chiaro: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    const insieme = (a, c) => (a.vista === "tutte" || c.vista === "tutte" || a.vista === c.vista) && !(a.alt && a.alt === c.alt && a.gruppo !== c.gruppo);
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (!insieme(riq[i].e, riq[j].e)) continue;
      const A = riq[i].b, B = riq[j].b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // descrizioni in 2 righe, chip dei parametri in 2 righe dentro la scheda, sotto l'etichetta «Parametri»
    for (const k of ["vaga", "chiara"]) assert.ok(kit.aCapoPx(sc.descrizioni[k], 14, limiti().descrizione.max).length <= 2, sc.descrizioni[k]);
    for (const p of ["grezzi", "tipizzati"]) for (const c of chipsParametri(sc, st({ parametri: p }), kit)) {
      assert.ok(c.riga <= 1 && c.y + c.h <= F.scheda.y + F.scheda.h - 4 && c.x + c.w <= F.scheda.x + F.scheda.w - 8, c.testo);
      assert.ok(c.y >= F.scheda.y + 118, c.testo);
    }
    // note in scena dentro il palco e lontane dalle etichette della loro vista
    const notaBox = (k, testo) => { const p = postoNota(k); const w = kit.larghezzaStimata(testo, 14, { grassetto: true }) + 16; const x0 = p.ancora === "middle" ? p.x - w / 2 : p.ancora === "end" ? p.x - w : p.x; return { x0, x1: x0 + w, y0: p.y - 18, y1: p.y + 10, w, max: p.max, vista: k === "ciclo" ? "cassetta" : k === "gia_inviato" ? "invio" : "errore" }; };
    const note = [["ciclo", E.ciclo], ["gia_inviato", E.gia_inviato], ["agente", E.fine_fermo], ["persona", E.fine_segnalato], ["crm", E.fine_aggiornato], ["crm", E.fine_falso]];
    for (const [k, testo] of note) {
      const b = notaBox(k, testo);
      assert.ok(b.w - 16 <= b.max, `nota «${testo}» su più righe`);
      assert.ok(b.x0 >= F.palco.x && b.x1 <= F.palco.x + F.palco.w && b.y0 >= F.palco.y && b.y1 <= F.palco.y + F.palco.h, `nota «${testo}» fuori dal palco`);
      for (const { e, b: r } of riq) if (e.vista === b.vista) assert.ok(!(b.x0 < r.x1 && r.x0 < b.x1 && b.y0 < r.y1 && r.y0 < b.y1), `nota «${testo}» copre «${e.testo}»`);
      if (b.vista === "errore") assert.ok(b.y1 <= F.messaggio.y, `nota «${testo}» sul messaggio`);
    }
  });

  prova(`[${lingua}] strumento_chiaro: cassetta, voli, buste e gettoni dentro il palco`, () => {
    for (const s of schede) {
      const K = cassetta(s);
      assert.equal(K.altri.length, s.strumenti - 1);
      for (const a of [K.nostro, ...K.altri]) assert.ok(a.x >= F.palco.x && a.x + a.w <= F.palco.x + F.palco.w + 0.01 && a.w >= 8, JSON.stringify(a));
      const esiti = esitiCompiti(sc, s);
      for (const i of [0, 7, esiti.length - 1]) { const tr = kit.tracciato(tracciatoCompito(i, esiti, s)); for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= F.palco.y && q.y <= F.palco.y + F.palco.h); } }
    }
    for (const e of sc.errori) for (const sa of reazione(sc, st({ errore: e.id })).salti) {
      const tr = kit.tracciato(tracciatoSalto(sa.da, sa.a));
      for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.y >= F.palco.y && q.y <= F.palco.y + F.palco.h && q.x >= 0 && q.x <= VB.w); }
    }
    for (const t of ["andata", "ritorno"]) { const tr = kit.tracciato(tracciatoInvio(t)); assert.ok(tr.fine.x <= F.invio.casella.x + F.invio.casella.w); }
    for (const k of [0, 1]) { const q = postoBustaCasella(k); assert.ok(q.x + 14 <= F.invio.casella.x + F.invio.casella.w && q.y + 10 <= F.invio.y + F.invio.h); }
    for (const c of sc.cassetti) {
      const s = st({ scelte: Object.fromEntries(sc.utensili.map((u) => [u.id, c.id])) });
      const j = sc.cassetti.indexOf(c);
      for (const u of sc.utensili) { const q = postoGettone(sc, s, u.id); assert.ok(q.x - F.gettoni.r >= F.cassetti.x[j] && q.x + F.gettoni.r <= F.cassetti.x[j] + F.cassetti.w, `${c.id}/${u.id}`); }
    }
    for (const u of sc.utensili) { const q = postoGettone(sc, st({}), u.id); assert.ok(q.y + F.gettoni.r <= F.cassetti.y && q.y - F.gettoni.r >= F.palco.y); }
    // la spiegazione dei cassetti non arriva alla riga dei gettoni
    for (const c of sc.cassetti) assert.ok(F.cassetti.y + 42 + (kit.aCapoPx(c.spiega, 14, F.cassetti.w - 20).length - 1) * 18 + 4 <= F.gettoni.riga_y - F.gettoni.r, c.id);
  });

  prova(`[${lingua}] strumento_chiaro: ogni «Prova tu» dice dove agire (numero e nome della finestra)`, () => {
    const nome = /(finestra|window) [1-4] \((Leggi|Guarda|Prova|Risultati|Read|Watch|Try|Results)\)/;
    for (const s of L.segmenti.filter((x) => x.prova)) assert.ok(nome.test(s.prova), `${s.id}: il «Prova tu» non nomina la finestra (es. «finestra 3 (Prova)»)`);
  });
}
