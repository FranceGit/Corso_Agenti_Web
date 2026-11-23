// Prove della lezione P1.5 "Lo spettro dell'autonomia" (logica e geometria pure, entrambe le lingue).
import { indicatori, lavoro, scenaDi, valuta, riepilogo, quadroIniziale, AVVIO_AL_PASSO, plurale, geometriaEtichette, riquadroEtichetta, limiti, xTacca, riquadroPasso, riquadroStrumento, riquadroAgente, postoScheda, VIEWBOX, GEO } from "../../webapp/animazioni/spettro_autonomia.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "spettro_autonomia: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("spettro_autonomia.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);

  prova(`[${lingua}] spettro_autonomia: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    for (const id of ["workflow_o_agente", "livello_minimo", "prezzo"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] spettro_autonomia: comandi del passo coerenti con il «Prova tu», finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
      if (x.stato_animazione.vista === "decidi") { assert.deepEqual(x.stato_animazione.comandi, ["decidi"]); assert.deepEqual(x.stato_animazione.scelte, {}); continue; }
      assert.ok(x.stato_animazione.comandi.includes("avvia") && x.stato_animazione.comandi.includes("livello"), x.id);
      assert.ok(x.stato_animazione.livello < 5, `${x.id}: la tacca 5 la raggiunge chi studia`);
    }
    assert.equal(seg("livello_minimo").stato_animazione.vista, "decidi");
  });

  prova(`[${lingua}] spettro_autonomia: più autonomia = più flessibilità, costo e rischio, meno prevedibilità; il lavoro cambia forma`, () => {
    const v = [1, 2, 3, 4, 5].map((n) => Object.fromEntries(indicatori(sc, n).map((x) => [x.id, x.valore])));
    for (let n = 1; n < 5; n++) {
      assert.ok(v[n].flessibilita > v[n - 1].flessibilita && v[n].costo > v[n - 1].costo && v[n].rischio > v[n - 1].rischio);
      assert.ok(v[n].prevedibilita < v[n - 1].prevedibilita);
    }
    assert.ok(v.every((x) => Object.values(x).every((y) => y >= 0 && y <= 100)));
    const ai = [1, 2, 3].map((n) => lavoro(sc, n).passi.filter((p) => p.ai).length);
    assert.ok(ai[0] === 0 && ai[1] === 1 && ai[2] > 1, `riquadri con AI: ${ai}`);
    assert.equal(lavoro(sc, 4).tipo, "agente"); assert.equal(lavoro(sc, 5).tipo, "multi");
    const percorsi = new Set([0, 1, 2].map((k) => lavoro(sc, 4, k).percorso.join()));
    assert.ok(percorsi.size >= 2, "alla tacca 4 l'ordine dei passi cambia da un giro all'altro");
    assert.equal(lavoro(sc, 3, 0).passi.map((p) => p.nome).join(), lavoro(sc, 3, 7).passi.map((p) => p.nome).join(), "alla tacca 3 l'ordine e' fisso");
  });

  prova(`[${lingua}] spettro_autonomia: Decidi tu coerente e non indovinabile (costante, in ordine, a cicli)`, () => {
    const ids = sc.scenari.map((x) => x.id);
    assert.equal(new Set(sc.scenari.map((x) => x.giusto)).size, 5, "ogni tacca ha almeno una scheda");
    const giuste = Object.fromEntries(sc.scenari.map((x) => [x.id, x.giusto]));
    assert.equal(riepilogo(sc, giuste).giuste, ids.length);
    assert.equal(riepilogo(sc, giuste).sintesi, T.gioco_completo);
    for (let n = 1; n <= 5; n++) assert.ok(riepilogo(sc, Object.fromEntries(ids.map((id) => [id, n]))).giuste <= 2, `sempre la tacca ${n}`);
    for (let k = 0; k < 5; k++) assert.ok(riepilogo(sc, Object.fromEntries(ids.map((id, i) => [id, ((i + k) % 5) + 1]))).giuste <= 2, `a ciclo (+${k})`);
    for (const x of sc.scenari) {
      for (let n = 1; n <= 5; n++) { const e = valuta(sc, x.id, n).esito; assert.equal(e, n === x.giusto ? "giusto" : n > x.giusto ? "troppo" : "poco"); assert.ok(!/\{\w+\}|undefined/.test(valuta(sc, x.id, n).testo)); }
      if (x.giusto > 1) assert.ok(x.se_poco, `${x.id}: manca se_poco`);
      if (x.giusto < 5) assert.ok(x.se_troppo, `${x.id}: manca se_troppo`);
    }
    assert.equal(valuta(sc, ids[0], 0).esito, "vuoto");
    assert.ok(plurale(T, "gioco_punteggio", 1, { giuste: 1, totali: 6 }).includes("1"));
  });

  prova(`[${lingua}] spettro_autonomia: il «Prova tu» non anticipa il risultato; stato iniziale coerente`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.vista === "decidi", x.id);
      for (const l of sc.livelli) assert.ok(!x.prova.includes(l.breve) && !x.prova.includes(l.didascalia));
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale(sc);
    assert.ok(q.indicatori.every((v) => v === 0)); assert.equal(q.gettone, false);
  });

  for (const vista of ["spettro", "decidi"]) prova(`[${lingua}] spettro_autonomia (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit, vista);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  prova(`[${lingua}] spettro_autonomia: i testi dinamici ci stanno (passi, strumenti, agenti, note, didascalie, indicatori, schede)`, () => {
    const LI = limiti();
    const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);
    const righe = (t, max, o = {}) => kit.aCapoPx(t, 14, max, o).length;
    for (const p of sc.processo) {
      assert.ok(righe(p.nome, LI.passo_nome.max, { grassetto: true }) <= LI.passo_nome.righe, p.nome);
      for (const t of [p.regola, p.con_ai]) assert.ok(righe(t, LI.passo_testo.max) <= LI.passo_testo.righe, t);
    }
    for (const l of sc.livelli) {
      assert.ok(righe(l.didascalia, LI.didascalia.max) <= LI.didascalia.righe, l.didascalia);
      assert.ok(w(l.sigla, 14, { grassetto: true }) <= LI.nome_tacca.max, l.sigla);
    }
    for (const t of sc.strumenti_agente) assert.ok(w(t.nome, 14, { grassetto: true }) <= LI.strumento.max, t.nome);
    for (const a of sc.agenti_multi) { assert.ok(w(a.nome, 14, { grassetto: true }) <= LI.agente_nome.max); assert.ok(righe(a.compito, LI.agente_compito.max) <= LI.agente_compito.righe); }
    for (const m of sc.messaggi_multi) assert.ok(righe(m.testo, LI.nota.max) <= LI.nota.righe, m.testo);
    for (const i of sc.indicatori) assert.ok(w(`${i.nome} ${i.freccia}`, 14, { grassetto: true }) <= LI.indicatore.max);
    assert.ok(w(kit.riempi(T.valore, { v: 100 }), 14, { grassetto: true }) <= LI.valore.max);
    for (const x of sc.scenari) assert.ok(w(x.sigla, 14, { grassetto: true }) <= LI.scheda.max, x.sigla);
    // la didascalia sta fra il disegno e gli indicatori; le note della squadra non scendono sulla didascalia
    assert.ok(GEO.didascalia.y + 17 + 4 <= GEO.indicatori.y0 && riquadroPasso(0).y1 <= GEO.binario_y - 10 && GEO.binario_y + 12 <= GEO.didascalia.y - 11);
    assert.ok(riquadroStrumento(0).y1 <= GEO.didascalia.y - 14 && riquadroAgente(0).y1 + 28 - 18 >= riquadroAgente(0).y1 + 6 && riquadroAgente(0).y1 + 28 - 18 + 2 * 14 * 1.3 + 10 <= GEO.didascalia.y - 11);
    for (let i = 0; i < sc.scenari.length; i++) for (const n of [null, 1, 2, 3, 4, 5]) { const r = postoScheda(i, n); assert.ok(r.x0 >= 8 && r.x1 <= VIEWBOX.w - 8 && r.y1 <= GEO.indicatori.y0 + 120); }
    assert.ok(xTacca(5) + 14 <= VIEWBOX.w - 8 && riquadroStrumento(3).x1 <= VIEWBOX.w - 8 && riquadroAgente(2).x1 <= VIEWBOX.w - 8 && riquadroPasso(3).x1 <= VIEWBOX.w - 8);
  });

  prova(`[${lingua}] spettro_autonomia: ogni «Prova tu» dice dove agire (finestra 3, Prova) e poi dove guardare (finestra 2, Guarda)`, () => {
    const f3 = lingua === "it" ? "finestra 3 (Prova)" : "window 3 (Try)";
    const f2 = lingua === "it" ? "finestra 2 (Guarda)" : "window 2 (Watch)";
    for (const x of L.segmenti.filter((q) => q.prova)) {
      assert.ok(x.prova.startsWith(lingua === "it" ? "Nella finestra 3 (Prova)" : "In window 3 (Try)"), `${x.id}: il «Prova tu» non comincia dalla finestra 3`);
      assert.ok(x.prova.includes(f2) && x.prova.indexOf(f3) < x.prova.indexOf(f2), `${x.id}: manca «${f2}» dopo «${f3}»`);
      assert.ok(!/(finestra|window) 2[^.]*(clicca|click)/i.test(x.prova), `${x.id}: comando nella finestra 2`);
    }
  });

  prova(`[${lingua}] spettro_autonomia: il disegno di ogni tacca viene dallo scenario (livelli[].scena), errore chiaro se manca`, () => {
    for (const l of sc.livelli) { assert.equal(scenaDi(sc, l.n), l.scena); assert.equal(lavoro(sc, l.n).tipo, l.scena); }
    // cambiare il campo cambia il disegno, senza toccare il codice
    const altro = { ...sc, livelli: sc.livelli.map((l) => (l.n === 3 ? { ...l, scena: "agente" } : l)) };
    assert.equal(lavoro(altro, 3).tipo, "agente");
    const senza = { ...sc, livelli: sc.livelli.map((l) => (l.n === 2 ? { ...l, scena: undefined } : l)) };
    assert.throws(() => lavoro(senza, 2), /livelli\[n=2\]\.scena/);
    assert.throws(() => scenaDi({ ...sc, livelli: sc.livelli.map((l) => ({ ...l, scena: "boh" })) }, 1), /sconosciuta/);
  });
}
