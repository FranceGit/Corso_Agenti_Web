// Prove della lezione P4.4 "La valigia che scoppia" (logica pura e geometria, entrambe le lingue).
import { ruoloLancetta, carico, sandbox, misura, verifica, disposizione, unitaPerToken, FORMATI, limiti, posRiga, tracciatoRiga, postoGettone, postoNota, geometriaEtichette, riquadroEtichetta } from "../../webapp/animazioni/valigia_strumenti.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "valigia_strumenti: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("valigia_strumenti.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette, T = sc.testi, P = sc.parametri;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });

  prova(`[${lingua}] valigia_strumenti: passi in ordine, stesse chiavi, riassunto in 3 frasi, id delle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C40", "C41"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["conto", "specialista", "progressiva", "sandbox", "misure", "decidi"]);
    for (const id of ["conto", "misure"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] valigia_strumenti: colori delle lancette dalle soglie dello scenario; chiave mancante = errore`, () => {
    const S = sc.colori_lancette;
    assert.ok(S, "manca scenario.colori_lancette");
    const ok = { trabocca: false };
    assert.equal(ruoloLancetta(sc, "spazio", 0, { ...ok, pct: S.spazio_avviso }), "ok");
    assert.equal(ruoloLancetta(sc, "spazio", 0, { ...ok, pct: S.spazio_avviso + 1 }), "avviso");
    assert.equal(ruoloLancetta(sc, "spazio", 0, { trabocca: true, pct: 10 }), "errore");
    for (const k of ["qualita", "copertura"]) {
      assert.equal(ruoloLancetta(sc, k, S.ok_da, ok), "ok"); assert.equal(ruoloLancetta(sc, k, S.ok_da - 1, ok), "avviso");
      assert.equal(ruoloLancetta(sc, k, S.avviso_da, ok), "avviso"); assert.equal(ruoloLancetta(sc, k, S.avviso_da - 1, ok), "errore");
    }
    const sposta = { ...sc, colori_lancette: { ...S, ok_da: S.ok_da + 10 } };
    assert.equal(ruoloLancetta(sposta, "qualita", S.ok_da, ok), "avviso", "il verde segue colori_lancette.ok_da");
    // le tre modalita' del racconto hanno i colori attesi con 22 strumenti (qualita' verde senza traboccare)
    for (const m of ["tutto", "specialista", "progressiva"]) assert.equal(ruoloLancetta(sc, "qualita", carico(sc, st({ strumenti: 22, modalita: m })).qualita, ok), "ok", m);
    for (const chiave of ["spazio_avviso", "ok_da", "avviso_da"]) {
      const { [chiave]: _, ...resto } = S;
      const sc2 = { ...sc, colori_lancette: resto };
      const k = chiave === "spazio_avviso" ? "spazio" : "qualita";
      const v = chiave === "avviso_da" ? 0 : 50;
      assert.throws(() => ruoloLancetta(sc2, k, v, { ...ok, pct: 50 }), /manca/, chiave);
    }
    assert.throws(() => ruoloLancetta({ ...sc, colori_lancette: undefined }, "qualita", 50, ok), /manca/);
  });

  prova(`[${lingua}] valigia_strumenti: la valigia trabocca con tanti strumenti, la scoperta progressiva resta quasi uguale`, () => {
    assert.equal(carico(sc, st({ strumenti: 22 })).trabocca, false);
    assert.equal(carico(sc, st({ strumenti: 60 })).trabocca, true);
    assert.equal(carico(sc, st({ strumenti: 60 })).qualita, 0);
    const p5 = carico(sc, st({ strumenti: 5, modalita: "progressiva" })).usati, p100 = carico(sc, st({ strumenti: 100, modalita: "progressiva" })).usati;
    assert.ok(p100 < P.capienza / 3 && p100 - p5 < P.token_strumento * 6);
    const sp = carico(sc, st({ strumenti: 40, modalita: "specialista" }));
    assert.ok(!sp.trabocca && sp.copertura < 100 && sp.inValigia === P.elenco_specialista);
    assert.ok(carico(sc, st({ strumenti: 40 })).qualita < sp.qualita);
    // 22 x 700 = 15.400, vicino alla stima del repository (numeri illustrativi dichiarati nel _why)
    assert.equal(22 * P.token_strumento, 15400);
  });

  prova(`[${lingua}] valigia_strumenti: il nastro riempie la valigia, l'eccesso cade fuori e si conta`, () => {
    const u = unitaPerToken(sc);
    for (const s of [st({ strumenti: 5 }), st({ strumenti: 22 }), st({ strumenti: 45 }), st({ strumenti: 100 }), st({ strumenti: 100, modalita: "progressiva" }), st({ strumenti: 22, modalita: "progressiva", filtro: false })]) {
      const risultato = s.filtro === false ? sandbox(sc, s).tokenChiamata : 0;
      const c = carico(sc, s, risultato);
      const d = disposizione(sc, c.blocchi);
      const dentro = d.pezzi.filter((p) => !p.fuori).reduce((a, p) => a + p.w, 0);
      const fuori = d.pezzi.filter((p) => p.fuori).reduce((a, p) => a + p.w, 0);
      assert.ok(Math.abs((dentro + fuori) / u + d.oltre - c.usati) < 2, `token persi: ${s.strumenti}/${s.modalita}`);
      assert.equal(fuori > 0, c.trabocca);
      for (const p of d.pezzi) {
        const z = p.fuori ? F.fuori : F.nastro;
        assert.ok(p.x >= z.x - 0.01 && p.x + p.w <= z.x + z.w + 0.01 && p.y >= z.y && p.y + p.h <= z.y + z.righe * (z.h + z.gap));
        if (!p.fuori) assert.ok(p.y + p.h <= F.valigia.y + F.valigia.h - 4);
      }
    }
    assert.ok(disposizione(sc, carico(sc, st({ strumenti: 100 })).blocchi).oltre > 0);
  });

  prova(`[${lingua}] valigia_strumenti: sandbox, tappe dei risparmi, Decidi tu senza sequenze indovinabili`, () => {
    assert.equal(sandbox(sc, st({ filtro: true })).alModello, sc.righe_filtrate.length);
    assert.equal(sandbox(sc, st({ filtro: false })).alModello, P.righe_risultato);
    assert.deepEqual(sc.tappe.map((t) => t.pct), [98.7, 95.7, 74.8]);
    assert.ok(misura(sc, st({ tappa: 2 })).mostraTempo && !misura(sc, st({ tappa: 0 })).mostraTempo);
    assert.ok(sc.misura_reale.tempo_codice > sc.misura_reale.tempo_classico);
    const giuste = Object.fromEntries(sc.decidi.map((c) => [c.id, c.rimedio]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, sc.decidi.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const r of ["specialista", "progressiva", "sandbox"]) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.decidi.map((c) => [c.id, r])) })).giuste <= 2, r);
    const seq = sc.decidi.map((c) => c.rimedio);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    assert.ok(verifica(sc, st({ scelte: { v1: "specialista" } })).sintesi.startsWith("1 "));
  });

  prova(`[${lingua}] valigia_strumenti: testi della banda in 2 righe, prove senza esito, nessun colore cablato nello scenario`, () => {
    const Lb = limiti().banda;
    for (const t of [T.spiega_fallita, T.nota_tutto, T.nota_specialista, T.nota_progressiva, T.nota_sandbox, T.filtro_si, T.filtro_no, T.fonte_misure, E.banda_decidi]) assert.ok(kit.aCapoPx(t, Lb.px, Lb.max).length <= 2, t);
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/trabocca|overflow|fallisce|fails|resta|stays|scende|goes down|sale|goes up/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
    assert.ok(!/#[0-9a-f]{6}/i.test(JSON.stringify(sc)), "colori cablati nello scenario");
    for (const filtro of [true, false]) {
      const x = sandbox(sc, st({ filtro }));
      assert.ok(kit.aCapoPx(T.righe_arrivano.replace("{n}", x.alModello), 14, limiti().sb.max, { grassetto: true }).length <= 2);
      assert.ok(kit.aCapoPx(T.token_passi.replace("{token}", "29.880").replace("{passi}", x.passi), 14, limiti().sb.max).length <= 2);
    }
  });

  prova(`[${lingua}] valigia_strumenti: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].e, c = riq[j].e;
      if (!(a.vista === "tutte" || c.vista === "tutte" || a.vista === c.vista)) continue;
      const A = riq[i].b, B = riq[j].b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${a.testo}» tocca «${c.testo}»`);
    }
    // lancette: etichetta prima della barra; zona «fuori» e nota sopra le lancette; contatore token nel titolo
    for (const k of ["spazio", "qualita", "copertura"]) assert.ok(16 + kit.larghezzaStimata(E[k], 14) + 8 <= F.lancette.barra_x, E[k]);
    const p = postoNota("trabocca");
    const wN = kit.larghezzaStimata(E.trabocca, 14, { grassetto: true }) + 16;
    assert.ok(wN - 16 <= p.max && p.y + 10 <= F.lancette.y[0] - 12 && p.y - 18 >= F.fuori.y + 2 * F.fuori.h + F.fuori.gap);
    assert.ok(F.fuori.x + kit.larghezzaStimata(T.oltre.replace("{n}", "40.000"), 14, { grassetto: true }) + 8 <= p.x - wN, "conteggio «oltre» sotto la nota");
    assert.ok(16 + kit.larghezzaStimata(E.valigia, 15, { grassetto: true }) + 16 <= 584 - kit.larghezzaStimata(E.conta_token.replace("{usati}", "102.300").replace("{capienza}", "32.000"), 15, { grassetto: true }));
    for (const k of ["tempo"]) assert.ok(16 + kit.larghezzaStimata(E[k], 14, { grassetto: true }) + 8 <= F.tempo.barra_x);
    for (const t of sc.tappe) assert.ok(16 + kit.larghezzaStimata(t.nome, 14, { grassetto: true }) + 8 <= F.tappe.barra_x, t.nome);
  });

  prova(`[${lingua}] valigia_strumenti: righe della sandbox, voli e gettoni dentro la scena`, () => {
    for (let k = 0; k < P.righe_risultato; k++) { const q = posRiga(k); assert.ok(q.x >= F.sandbox.x + 8 && q.x + F.righe.w <= F.sandbox.x + F.sandbox.w - 8 && q.y + 3 <= F.sandbox.y + F.sandbox.h - 28, `riga ${k}`); }
    const tr = kit.tracciato(tracciatoRiga(P.righe_risultato - 1, { x: F.nastro.x + F.nastro.w - 10, y: F.nastro.y + 10 }));
    for (let k = 0; k <= 30; k++) { const q = tr.punto(k / 30); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= F.banda.y); }
    for (const [j, r] of ["specialista", "progressiva", "sandbox"].entries()) {
      const s = st({ scelte: Object.fromEntries(sc.decidi.map((c) => [c.id, r])) });
      for (const c of sc.decidi) { const q = postoGettone(sc, s, c.id); assert.ok(q.x - F.gettoni.r >= F.rimedi.x[j] && q.x + F.gettoni.r <= F.rimedi.x[j] + F.rimedi.w); }
    }
    for (const c of sc.decidi) { const q = postoGettone(sc, st({}), c.id); assert.ok(q.y + F.gettoni.r <= F.rimedi.y && q.y - F.gettoni.r >= F.valigia.y + F.valigia.h); }
  });

  prova(`[${lingua}] valigia_strumenti: ogni «Prova tu» dice dove agire (numero e nome della finestra)`, () => {
    const nome = /(finestra|window) [1-4] \((Leggi|Guarda|Prova|Risultati|Read|Watch|Try|Results)\)/;
    for (const s of L.segmenti.filter((x) => x.prova)) assert.ok(nome.test(s.prova), `${s.id}: il «Prova tu» non nomina la finestra (es. «finestra 3 (Prova)»)`);
  });
}
