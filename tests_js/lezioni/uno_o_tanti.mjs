// Prove della lezione P6.1 "Perche' piu' agenti: la specializzazione" (logica e geometria pure, IT ed EN).
import { calcola, richieste, verifica, simili, aspetti, nomeCartellino, quadroIniziale, AVVIO_AL_PASSO, plurale, geometriaEtichette, riquadroEtichetta, righeContatore, righeColonna, cartellino, centroPiccolo, cavo, rotaia, riquadroContatore, slotColonna, slotVassoio, posizioniGettoni, agenteDi, VIEWBOX, GEO } from "../../webapp/animazioni/uno_o_tanti.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "uno_o_tanti: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("uno_o_tanti.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const E = sc.etichette;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;

  prova(`[${lingua}] uno_o_tanti: passi validi (id citati dalle domande), stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    for (const id of ["segnali", "squadra"]) assert.ok(seg(id), `${id}: passo citato dalle domande`);
    assert.equal(L.segmenti.length, 6);
  });

  prova(`[${lingua}] uno_o_tanti: comandi del passo coerenti con il «Prova tu», finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
      const c = x.stato_animazione.comandi;
      if (x.stato_animazione.vista === "decidi") { assert.deepEqual(c, ["decidi"]); assert.deepEqual(x.stato_animazione.scelte, {}); continue; }
      assert.ok(c.includes("avvia"), x.id);
      assert.ok(!c.includes("decidi"), x.id);
    }
    assert.deepEqual(seg("un_agente").stato_animazione.comandi, ["avvia", "sovrapposti"]);
    assert.equal(seg("un_agente").stato_animazione.sovrapposti, 0, "gli strumenti sovrapposti li aggiunge chi studia");
    assert.ok(seg("segnali").stato_animazione.comandi.includes("chiarisci") && seg("segnali").stato_animazione.comandi.includes("condizioni"));
    assert.equal(seg("segnali").stato_animazione.nomi_chiari, false);
    assert.equal(seg("squadra").stato_animazione.vista, "squadra");
    assert.ok(seg("costi").stato_animazione.comandi.includes("vista") && seg("costi").stato_animazione.vista === "uno");
  });

  prova(`[${lingua}] uno_o_tanti: sovrapposti, nomi chiari, condizioni e squadra cambiano le scelte corrette e i costi`, () => {
    const a = calcola(sc, st({ sovrapposti: 0 })), b = calcola(sc, st({ sovrapposti: 9 }));
    assert.ok(a.corrette - b.corrette >= 6, `${a.corrette} -> ${b.corrette}`);
    assert.equal(a.consiglio, "consiglio_ok");
    const s2 = seg("segnali").stato_animazione;
    const prima = calcola(sc, s2), chiari = calcola(sc, { ...s2, nomi_chiari: true }), logica = calcola(sc, { ...s2, nomi_chiari: true, condizioni: sc.condizioni.max });
    assert.equal(prima.consiglio, "consiglio_chiarisci");
    assert.ok(chiari.corrette > prima.corrette && chiari.consiglio === "consiglio_ok", "chiarire i nomi fa risalire senza dividere");
    assert.ok(logica.corrette < chiari.corrette && logica.consiglio === "consiglio_dividi_logica", "con troppe condizioni i nomi non bastano");
    const sq = calcola(sc, st({ vista: "squadra", condizioni: 8, sovrapposti: 5 }));
    assert.equal(sq.precisione, sc.parametri.precisione_squadra);
    const uno = calcola(sc, seg("costi").stato_animazione), sq2 = calcola(sc, { ...seg("costi").stato_animazione, vista: "squadra" });
    assert.ok(sq2.costi.chiamate > uno.costi.chiamate && sq2.costi.secondi > uno.costi.secondi && sq2.costi.messaggi > 0 && uno.costi.messaggi === 0);
    assert.ok(calcola(sc, st({ condizioni: sc.condizioni.max, sovrapposti: sc.sovrapposti.max })).precisione >= sc.parametri.precisione_minima);
  });

  prova(`[${lingua}] uno_o_tanti: le buste delle richieste (giuste = contatore, sbagliate prima sugli strumenti simili)`, () => {
    for (const s of [st({ sovrapposti: 9 }), st({ sovrapposti: 7, condizioni: 2 }), st({ vista: "squadra", condizioni: 8, sovrapposti: 5 }), st({ condizioni: 12 })]) {
      const r = richieste(sc, s);
      const c = calcola(sc, s);
      assert.equal(r.length, sc.richieste);
      assert.equal(r.filter((x) => x.giusto).length, c.corrette);
      for (const x of r) { assert.ok(x.scelto >= 0 && x.scelto < sc.strumenti.length); assert.equal(x.giusto, x.scelto === x.bersaglio); }
      if (s.vista === "squadra") for (const x of r) assert.equal(agenteDi(x.scelto), agenteDi(x.bersaglio), "lo specialista sceglie tra i suoi strumenti");
    }
    const s9 = st({ sovrapposti: 9 });
    const sim = new Set(simili(sc, s9));
    const r9 = richieste(sc, s9), sbagliate = r9.filter((x) => !x.giusto);
    assert.ok(sbagliate.filter((x) => sim.has(x.bersaglio)).every((x) => sim.has(x.scelto)), "con nomi simili lo sbaglio cade su uno strumento simile");
    assert.equal(sbagliate.filter((x) => sim.has(x.bersaglio)).length, Math.min(sbagliate.length, r9.filter((x) => sim.has(x.bersaglio)).length), "gli sbagli cadono prima sugli strumenti simili");
    assert.equal(aspetti(sc, s9).filter((a) => a === "simile").length, 9);
    assert.equal(aspetti(sc, { ...s9, nomi_chiari: true }).filter((a) => a === "chiarito").length, 9);
    assert.equal(aspetti(sc, st({ sovrapposti: 0 })).filter((a) => a !== "normale").length, 0);
    sc.strumenti.forEach((x, i) => assert.equal(sc.agenti[agenteDi(i)].id, x.agente, `${x.id}: nella riga del suo specialista`));
    assert.equal(sc.agenti.filter((a) => a.scrive_crm).length, 1, "un solo specialista scrive nel CRM");
  });

  prova(`[${lingua}] uno_o_tanti: Decidi tu non indovinabile (risposta costante, cicli, ordine dell'elenco)`, () => {
    const s5 = seg("decidi_uno_tanti").stato_animazione;
    const ids = sc.risposte_gioco.map((r) => r.id);
    const tutto = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, { ...s5, scelte: tutto }).giuste, sc.casi.length);
    assert.equal(verifica(sc, { ...s5, scelte: tutto }).sintesi, T.ver_tutto_giusto);
    for (const r of ids) assert.ok(verifica(sc, { ...s5, scelte: Object.fromEntries(sc.casi.map((c) => [c.id, r])) }).giuste <= sc.casi.length / 3, `sempre ${r}`);
    for (let k = 0; k < ids.length; k++) for (const verso of [1, -1]) {
      const scelte = Object.fromEntries(sc.casi.map((c, i) => [c.id, ids[(((k + verso * i) % ids.length) + ids.length) % ids.length]]));
      assert.ok(verifica(sc, { ...s5, scelte }).giuste <= sc.casi.length / 2, `ciclo ${k} ${verso}`);
    }
    assert.equal(verifica(sc, { ...s5, scelte: {} }).giuste, 0);
    assert.ok(plurale(T, "ver_punteggio", 1, { giuste: 1, totali: 5 }).includes("1"));
    for (const c of sc.casi) assert.ok(ids.includes(c.migliore) && c.quasi.every((q) => ids.includes(q) && q !== c.migliore), c.id);
  });

  prova(`[${lingua}] uno_o_tanti: il «Prova tu» non anticipa il risultato; stato iniziale a zero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.vista === "decidi", x.id);
      for (const k of ["consiglio_ok", "consiglio_chiarisci", "consiglio_dividi_logica", "ver_tutto_giusto"]) assert.ok(!x.prova.includes(T[k]), `${x.id} anticipa ${k}`);
      assert.ok(!/\b(scende|sale|risale|goes (up|down))\b/i.test(x.prova), `${x.id}: il «Prova tu» dice l'esito`);
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale(sc);
    assert.ok(q.corrette === 0 && q.chiamate === 0 && q.secondi === 0 && q.messaggi === 0);
    for (const x of L.segmenti) assert.equal(x.stato_animazione.verificato, false, x.id);
  });

  prova(`[${lingua}] uno_o_tanti: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
    const dentro = (b, nome) => assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${nome}» fuori dalla scena`);
    const tocca = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
    const chipBox = sc.strumenti.map((x, i) => { const c = cartellino(i); return { x0: c.x, x1: c.x + c.w, y0: c.y, y1: c.y + c.h }; });
    for (const vista of ["uno", "squadra", "decidi"]) {
      const riq = geometriaEtichette(sc, vista, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) { assert.ok(e.px >= kit.TIPO.min_viewbox); dentro(b, e.testo); }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) assert.ok(!tocca(riq[i].b, riq[j].b), `${vista}: «${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      if (vista !== "decidi") for (const { e, b } of riq) if (e.id !== "titolo" && !e.id.startsWith("cont_")) for (const c of chipBox) assert.ok(!tocca(b, c), `${vista}: «${e.testo}» sopra un cartellino`);
    }
    // nomi dei cartellini (normale e simile) dentro il cartellino
    for (const [i, x] of sc.strumenti.entries()) for (const nome of [x.nome, x.simile].filter(Boolean)) assert.ok(kit.larghezzaStimata(nome, 14, { mono: true }) <= GEO.chip.w - 16, nome);
    for (const s of [st({ sovrapposti: 9 }), st({ sovrapposti: 9, nomi_chiari: true })]) sc.strumenti.forEach((x, i) => assert.ok(nomeCartellino(sc, s, i)));
    // etichette dei contatori e delle colonne in 2 righe al massimo; valori dentro il riquadro
    for (const id of ["scelte_corrette", "chiamate", "tempo", "messaggi"]) assert.ok(righeContatore(kit, E[id]).length <= 2, E[id]);
    for (const r of sc.risposte_gioco) assert.ok(righeColonna(kit, r.nome).length <= 2, r.nome);
    assert.ok(kit.larghezzaStimata(kit.riempi(T.corrette, { n: sc.richieste, tot: sc.richieste }), 26, { grassetto: true }) <= GEO.contatori.w - 20);
    assert.ok(kit.larghezzaStimata(kit.riempi(T.secondi, { n: 99 }), 26, { grassetto: true }) <= GEO.contatori.w - 20);
    // riga di stato: una riga larga quanto la scena
    const righeStato = [T.riga_divide, T.riga_unisce, T.riga_coordina, kit.riempi(T.riga_giusta, { n: 20, tot: 20 }), kit.riempi(T.riga_sbagliata, { n: 20, tot: 20 }), ...["consiglio_ok", "consiglio_chiarisci", "consiglio_dividi_logica", "consiglio_dividi_strumenti", "consiglio_squadra"].map((k) => T[k])];
    for (const r of righeStato) assert.ok(kit.larghezzaStimata(r, 14, { grassetto: true }) <= VIEWBOX.w - 24, `riga di stato troppo lunga: «${r}»`);
    assert.ok(GEO.stato_y - 12 > GEO.chip.y0 + 7 * GEO.chip.dy + GEO.chip.h && GEO.stato_y + 4 < GEO.contatori.y, "la riga di stato sta fra cartellini e contatori");
    // istruzioni dell'agente unico sopra la riga di stato; specialisti e colonne dentro la scena
    assert.ok(GEO.grande.righe_y0 + (sc.parametri.righe_base_istruzioni + sc.condizioni.max) * GEO.grande.righe_dy < GEO.chip.y0 + 8 * GEO.chip.dy);
    for (let k = 0; k < 4; k++) { const p = centroPiccolo(k); assert.ok(p.y + GEO.piccolo.nome_dy + 4 < (k < 3 ? centroPiccolo(k + 1).y - GEO.piccolo.r : GEO.stato_y - 12)); }
    for (let k = 0; k < 4; k++) { const q = riquadroContatore(k); assert.ok(q.x >= 4 && q.x + q.w <= VIEWBOX.w - 4 && q.y + q.h <= VIEWBOX.h - 4); }
    for (const v of ["uno", "squadra"]) for (let i = 0; i < 16; i++) { const tr = kit.tracciato(cavo(v, i)); assert.ok(tr.lunghezza > 10 && tr.fine.x >= 0 && tr.fine.x <= VIEWBOX.w); }
    for (let k = 1; k < 4; k++) assert.ok(kit.tracciato(rotaia(k)).lunghezza > 40);
    // gettoni: dentro la loro colonna o nel vassoio, mai sovrapposti
    for (let k = 0; k < 3; k++) for (let m = 0; m < sc.casi.length; m++) { const p = slotColonna(k, m); const x0 = GEO.colonne.x0 + k * GEO.colonne.passo; assert.ok(p.x - GEO.gettone_r >= x0 + 4 && p.x + GEO.gettone_r <= x0 + GEO.colonne.w - 4 && p.y + GEO.gettone_r <= GEO.colonne.y + GEO.colonne.h - 4 && p.y - GEO.gettone_r > GEO.colonne.intestazione_y + 26); }
    for (let i = 0; i < sc.casi.length; i++) { const p = slotVassoio(i); assert.ok(p.x + GEO.gettone_r <= VIEWBOX.w - 4 && p.y + GEO.gettone_r <= VIEWBOX.h - 4); }
    const tutteUno = Object.fromEntries(sc.casi.map((c) => [c.id, "uno"]));
    const pos = posizioniGettoni(sc, { ...base, scelte: tutteUno }, false);
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) assert.ok(Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) >= 2 * GEO.gettone_r, "gettoni sovrapposti");
  });
}
