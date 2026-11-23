// Prove della lezione P6.3 "Come comunicano gli agenti: stato condiviso, eventi, A2A" (logica e geometria pure, IT ed EN).
import { corsaModo, bilancia, verifica, quadroIniziale, AVVIO_AL_PASSO, plurale, geometriaEtichette, riquadroEtichetta, righeColonna, riquadroAgente, riquadroStrumento, cavoMcp, arcoA2a, percorsoCliente, riquadroModo, percorsoModo, posEtichetta, estremiTrave, slotColonna, slotVassoio, posizioniGettoni, VIEWBOX, GEO } from "../../webapp/animazioni/due_piani_agenti.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "due_piani_agenti: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("due_piani_agenti.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const E = sc.etichette;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const IDS = sc.collegamenti.map((c) => c.id);
  const tocca = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });

  prova(`[${lingua}] due_piani_agenti: passi validi (id citati dalle domande), stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    for (const id of ["bilancia_a2a", "handoff_a2a"]) assert.ok(seg(id), `${id}: passo citato dalle domande`);
    if (lingua === "en") assert.ok(JSON.stringify(L).toLowerCase().includes("handoff"));
  });

  prova(`[${lingua}] due_piani_agenti: comandi del passo coerenti con il «Prova tu», finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      const s = x.stato_animazione;
      assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
      assert.ok(s.scelta_modi.includes(s.modo));
      if (s.vista === "decidi") { assert.deepEqual(s.comandi, ["decidi"]); assert.deepEqual(s.scelte, {}); continue; }
      if (s.vista === "bilancia") { assert.deepEqual(s.comandi, ["fattori"]); continue; }
      assert.ok(s.comandi.includes("avvia"), x.id);
      if (s.scelta_modi.length > 1) assert.ok(s.comandi.includes("modi"), x.id);
    }
    assert.deepEqual(seg("lavagna_strumento").stato_animazione.scelta_modi, ["lavagna", "strumento"]);
    assert.deepEqual(seg("handoff_a2a").stato_animazione.scelta_modi, ["handoff", "a2a"]);
    assert.ok(seg("handoff_a2a").stato_animazione.comandi.includes("fornitore") && seg("handoff_a2a").stato_animazione.fornitore_acceso === true, "il fornitore lo spegne chi studia");
    assert.equal(bilancia(sc, seg("bilancia_a2a").stato_animazione).n, 0, "all'inizio tutti i pesi stanno dalla parte del sotto-agente locale");
  });

  prova(`[${lingua}] due_piani_agenti: corsa dei quattro modi, comando, cliente, fornitore spento; bilancia`, () => {
    const c = (modo, d = {}) => corsaModo(sc, st({ vista: "modi", modo, scelta_modi: [modo], ...d }));
    assert.equal(c("lavagna").comanda, null);
    assert.ok(c("lavagna").passi.some((p) => p.verso === "lavagna") && c("lavagna").passi.some((p) => p.da === "lavagna"));
    const strum = c("strumento"), hand = c("handoff"), a2a = c("a2a");
    assert.equal(strum.comanda, strum.modo.a); assert.equal(strum.parla, strum.modo.a);
    assert.equal(hand.comanda, hand.modo.b); assert.equal(hand.parla, hand.modo.b); assert.ok(hand.passaggio);
    assert.equal(a2a.parla, a2a.modo.a); assert.ok(a2a.modo.esterno && !a2a.interrotto);
    const spento = c("a2a", { fornitore_acceso: false });
    assert.ok(spento.interrotto && spento.parla === null && spento.passi.at(-1).rimbalzo && spento.passi.at(-1).verso === "b");
    for (const m of ["lavagna", "strumento", "handoff"]) assert.ok(!c(m, { fornitore_acceso: false }).interrotto, `${m}: il fornitore non c'entra`);
    const b0 = bilancia(sc, st({ fattori: { team: "tuo", latenza: "bassa", contratto: "interno" } }));
    const b3 = bilancia(sc, st({ fattori: { team: "altro", latenza: "accettabile", contratto: "formale" } }));
    assert.ok(!b0.a2a && b0.gradi < 0 && b3.a2a && b3.gradi > 0);
    assert.equal(bilancia(sc, st({ fattori: { team: "altro", latenza: "bassa", contratto: "formale" } })).a2a, true);
    assert.equal(bilancia(sc, st({ fattori: { team: "altro", latenza: "bassa", contratto: "interno" } })).a2a, false);
    assert.ok(plurale(T, "punti", 1, { tot: 3 }).includes("1"));
  });

  prova(`[${lingua}] due_piani_agenti: Decidi tu non indovinabile (collegamento costante, cicli, ordine dell'elenco)`, () => {
    const s5 = seg("decidi_collegamento").stato_animazione;
    const tutto = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, { ...s5, scelte: tutto }).giuste, sc.casi.length);
    assert.equal(verifica(sc, { ...s5, scelte: tutto }).sintesi, T.ver_tutto_giusto);
    for (const r of IDS) assert.ok(verifica(sc, { ...s5, scelte: Object.fromEntries(sc.casi.map((c) => [c.id, r])) }).giuste <= 2, `sempre ${r}`);
    for (let k = 0; k < IDS.length; k++) for (const v of [1, -1]) {
      const scelte = Object.fromEntries(sc.casi.map((c, i) => [c.id, IDS[(((k + v * i) % IDS.length) + IDS.length) % IDS.length]]));
      assert.ok(verifica(sc, { ...s5, scelte }).giuste <= 2, `ciclo ${k} ${v}`);
    }
    for (const c of sc.casi) assert.ok(IDS.includes(c.migliore) && c.quasi.every((q) => IDS.includes(q) && q !== c.migliore), c.id);
  });

  prova(`[${lingua}] due_piani_agenti: il «Prova tu» non anticipa il risultato; stato iniziale fermo`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.vista === "decidi", x.id);
      for (const k of ["errore_rete", "verdetto_a2a", "verdetto_locale", "esito_piani"]) assert.ok(!x.prova.includes(T[k]), `${x.id} anticipa ${k}`);
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale();
    assert.ok(q.mcp === 0 && q.a2a === 0 && q.inViaggio === 0);
    for (const x of L.segmenti) assert.equal(x.stato_animazione.verificato, false);
  });

  prova(`[${lingua}] due_piani_agenti: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
    for (const vista of ["piani", "modi", "bilancia", "decidi"]) {
      const riq = geometriaEtichette(sc, vista, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) { assert.ok(e.px >= kit.TIPO.min_viewbox); assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `${vista}: «${e.testo}» fuori`); }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) assert.ok(!tocca(riq[i].b, riq[j].b), `${vista}: «${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // piani: nomi dentro i riquadri, riquadri separati, il muro fra le due aziende, cavi e arco dentro i piani
    for (const a of sc.agenti) { const r = riquadroAgente(a.id); assert.ok(kit.larghezzaStimata(a.breve, 15, { grassetto: true }) <= r.w - 12, a.breve); assert.ok(a.esterno ? r.x > GEO.muro_x : r.x + r.w < GEO.muro_x, `${a.id}: dal lato giusto del muro`); }
    for (const t of sc.strumenti) { const r = riquadroStrumento(t.id); assert.ok(kit.larghezzaStimata(t.nome, 14) <= r.w - 10, t.nome); }
    const ag = sc.agenti.map((a) => box(riquadroAgente(a.id))), stv = sc.strumenti.map((t) => box(riquadroStrumento(t.id)));
    for (const g of [ag, stv]) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) assert.ok(!tocca(g[i], g[j]), "riquadri sovrapposti");
    for (const a of sc.agenti) for (const sid of a.strumenti) { const tr = kit.tracciato(cavoMcp(a.id, sid)); const m = tr.punto(0.5); assert.ok(m.y > GEO.piano_alto.y + GEO.piano_alto.h && m.y < GEO.piano_basso.y, `${a.id}>${sid}: la pillola MCP sta fra i due piani`); }
    const pil = sc.agenti.flatMap((a) => a.strumenti.map((sid) => { const m = kit.tracciato(cavoMcp(a.id, sid)).punto(0.5); return { x0: m.x - GEO.pillola.w / 2, x1: m.x + GEO.pillola.w / 2, y0: m.y - GEO.pillola.h / 2, y1: m.y + GEO.pillola.h / 2 }; }));
    for (let i = 0; i < pil.length; i++) for (let j = i + 1; j < pil.length; j++) assert.ok(!tocca(pil[i], pil[j]), "pillole MCP sovrapposte");
    const a2a = kit.tracciato(arcoA2a());
    for (let f = 0; f <= 1; f += 0.05) { const p = a2a.punto(f); assert.ok(p.y >= GEO.piano_alto.y + 4, "l'arco A2A resta nel piano degli agenti"); }
    assert.ok(a2a.punto(0).x < GEO.muro_x && a2a.punto(1).x > GEO.muro_x, "l'arco A2A scavalca il muro");
    assert.ok(kit.tracciato(percorsoCliente()).lunghezza > 30);
    for (const t of [T.mcp_frase, T.a2a_frase]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= VIEWBOX.w - 24, t);
    const righe = [T.riga_fine_piani, kit.riempi(T.riga_cliente, { domanda: T.domanda_piani }), ...sc.agenti.flatMap((a) => a.strumenti.map((sid) => kit.riempi(T.riga_mcp, { agente: a.breve, strumento: sc.strumenti.find((x) => x.id === sid).nome }))),
      kit.riempi(T.riga_a2a, { da: sc.agenti[1].breve, a: sc.agenti[2].breve }), kit.riempi(T.riga_a2a_ritorno, { da: sc.agenti[2].breve, a: sc.agenti[1].breve })];
    for (const r of righe) assert.ok(kit.larghezzaStimata(r, 14, { grassetto: true }) <= VIEWBOX.w - 24, `riga troppo lunga: «${r}»`);
    assert.ok(GEO.piano_basso.y + GEO.piano_basso.h + 12 < GEO.stato_y && GEO.stato_y + 14 < GEO.frasi_y[0] && GEO.frasi_y[1] + 6 <= VIEWBOX.h);
    // modi: nomi dentro, etichette dei messaggi in 2 righe e dentro la scena, righe in basso
    for (const m of sc.modi) {
      for (const k of ["a", "b"]) assert.ok(kit.larghezzaStimata(m[k], 15, { grassetto: true }) <= GEO.modi.w - 12, m[k]);
      for (const p of m.passi) {
        const righeE = kit.aCapoPx(p.etichetta, 14, 200);
        assert.ok(righeE.length <= 2, p.etichetta);
        const pos = posEtichetta(p.da, p.verso, kit);
        const w = Math.max(...righeE.map((r) => kit.larghezzaStimata(r, 14))) + 16;
        assert.ok(pos.x - w / 2 >= 2 && pos.x + w / 2 <= VIEWBOX.w - 2 && pos.y - 18 >= 30, `${m.id}: etichetta «${p.etichetta}» fuori`);
        for (const k of ["a", "b"]) { const r = riquadroModo(k); assert.ok(!tocca({ x0: pos.x - w / 2, x1: pos.x + w / 2, y0: pos.y - 18, y1: pos.y - 18 + righeE.length * 18.2 + 10 }, box(r)), `${m.id}: «${p.etichetta}» copre un agente`); }
        const tr = kit.tracciato(percorsoModo(p.da, p.verso));
        assert.ok(tr.lunghezza > 30);
      }
      const ch = (x) => x || T.nessuno;
      const c = corsaModo(sc, st({ vista: "modi", modo: m.id, scelta_modi: [m.id] }));
      for (const r of [kit.riempi(T.comando_breve, { chi: ch(c.comanda) }), kit.riempi(T.parla_breve, { chi: ch(c.parla) })]) assert.ok(kit.larghezzaStimata(r, 14, { grassetto: true }) <= VIEWBOX.w - 24, r);
    }
    assert.ok(riquadroModo("a").x + riquadroModo("a").w < GEO.modi.muro_x && riquadroModo("b").x > GEO.modi.muro_x);
    assert.ok(GEO.modi.lavagna.cy + GEO.modi.lavagna.h / 2 + 8 < GEO.modi.righe_y[0] - 14);
    // bilancia: pesi e piatti dentro la scena nei due estremi, etichette sotto i piatti, pesi leggibili
    for (const g of [-12, 12]) {
      const e = estremiTrave(g);
      for (const p of [e.sx, e.dx]) {
        const yp = p.y + GEO.bilancia.filo;
        assert.ok(yp + 18 < GEO.bilancia.etichette_y - 14, "il piatto non tocca le etichette");
        assert.ok(yp - 3 * (GEO.bilancia.peso.h + 2) > GEO.titolo_y + 8, "i pesi impilati restano sotto il titolo");
        assert.ok(p.x - GEO.bilancia.piatto_w / 2 >= 4 && p.x + GEO.bilancia.piatto_w / 2 <= VIEWBOX.w - 4);
      }
    }
    for (const f of sc.fattori) assert.ok(kit.larghezzaStimata(f.breve, 14, { grassetto: true }) <= GEO.bilancia.peso.w - 12, f.breve);
    for (const t of [T.verdetto_a2a, T.verdetto_locale, kit.riempi(T.punti, { n: 3, tot: 3 })]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= VIEWBOX.w - 16, t);
    // decidi: intestazioni in 2 righe, gettoni dentro
    for (const c of sc.collegamenti) assert.ok(righeColonna(kit, c.nome).length <= 2, c.nome);
    for (let k = 0; k < 4; k++) for (let m = 0; m < sc.casi.length; m++) { const p = slotColonna(k, m); const x0 = GEO.colonne.x0 + k * GEO.colonne.passo; assert.ok(p.x - GEO.gettone_r >= x0 + 4 && p.x + GEO.gettone_r <= x0 + GEO.colonne.w - 4 && p.y + GEO.gettone_r <= GEO.colonne.y + GEO.colonne.h - 4 && p.y - GEO.gettone_r > GEO.colonne.intestazione_y + 26); }
    for (let i = 0; i < sc.casi.length; i++) { const p = slotVassoio(i); assert.ok(p.x + GEO.gettone_r <= VIEWBOX.w - 4 && p.y + GEO.gettone_r <= VIEWBOX.h - 4); }
    const pos = posizioniGettoni(sc, { ...base, scelte: Object.fromEntries(sc.casi.map((c) => [c.id, "a2a"])) }, false);
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) assert.ok(Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) >= 2 * GEO.gettone_r);
  });
}
