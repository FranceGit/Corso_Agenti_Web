// Prove della lezione P6.4 "Trappole dei sistemi multi-agente" (logica e geometria pure, IT ed EN).
import { catena, rimpallo, esplode, archiGrafo, colpa, verifica, quadroIniziale, AVVIO_AL_PASSO, plurale, geometriaEtichette, riquadroEtichetta, righeColonna, righeProdotto, righeTitoloCont, cxAgente, riquadroCatena, xControllo, riquadroModo, arcoRimpallo, versoPersona, posNodo, etichettaNodo, posEvento, oreRegistro, slotColonna, slotVassoio, posizioniGettoni, VIEWBOX, GEO } from "../../webapp/animazioni/trappole_squadra.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "trappole_squadra: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("trappole_squadra.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const E = sc.etichette;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const IDS = sc.risposte_gioco.map((r) => r.id);
  const tocca = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
  const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);

  prova(`[${lingua}] trappole_squadra: passi validi (id citati dalle domande), stesse chiavi, riassunto in 3 frasi, al massimo 500 parole, viste e trace ID`, () => {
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
    for (const id of ["telefono", "esplode"]) assert.ok(seg(id), `${id}: passo citato dalle domande`);
    const viste = new Set(L.segmenti.map((x) => x.stato_animazione.vista));
    for (const v of ["catena", "rimpallo", "esplode", "colpa", "decidi"]) assert.ok(viste.has(v), v);
    if (lingua === "en") { const t = JSON.stringify(L).toLowerCase(); assert.ok(t.includes("trace id") && !t.includes("correlation")); }
  });

  prova(`[${lingua}] trappole_squadra: comandi del passo coerenti con il «Prova tu», finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      const s = x.stato_animazione;
      assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
      if (s.vista === "decidi") { assert.deepEqual(s.comandi, ["decidi"]); assert.deepEqual(s.scelte, {}); continue; }
      assert.ok(s.comandi.includes("avvia") && !s.comandi.includes("decidi"), x.id);
    }
    const t = seg("telefono").stato_animazione;
    assert.ok(["errore", "controlli", "passaggio"].every((c) => t.comandi.includes(c)) && t.errore === false && t.controlli.length === 0 && t.passaggio === "riassunto");
    const r = seg("rimpallo").stato_animazione;
    assert.ok(r.comandi.includes("limite") && r.comandi.includes("ruoli") && r.limite === 0 && !r.ruoli_chiari);
    const e = seg("esplode").stato_animazione;
    assert.ok(e.comandi.includes("agenti") && e.comandi.includes("topologia") && e.agenti === 2 && e.topologia === "tutti");
    const c = seg("colpa").stato_animazione;
    assert.ok(c.comandi.includes("traccia") && c.comandi.includes("sospetta") && !c.traccia && c.sospettato === "");
  });

  prova(`[${lingua}] trappole_squadra: telefono senza fili (macchia, fatti persi, controllo, scheda strutturata)`, () => {
    const pulita = catena(sc, st({ passaggio: "scheda" }));
    assert.ok(pulita.ok && pulita.intatti === pulita.totale && pulita.avvisi === 0);
    const persi = catena(sc, st({}));
    assert.ok(!persi.ok && persi.intatti < persi.totale, "con il riassunto libero qualche fatto si perde");
    const macchia = catena(sc, st({ errore: true, passaggio: "scheda" }));
    assert.ok(macchia.agenti.every((a) => a.macchiato), "senza controlli la macchia arriva fino al report");
    assert.ok(macchia.agenti.at(-1).prodotto.includes(sc.catena.fatti[0].errato));
    const ferma = catena(sc, st({ errore: true, passaggio: "scheda", controlli: [1] }));
    assert.ok(ferma.agenti[0].macchiato && ferma.agenti.slice(1).every((a) => !a.macchiato) && ferma.avvisi === 1, "il controllo dopo Qualifica ferma la macchia");
    assert.ok(ferma.chiamate === pulita.chiamate + sc.catena.chiamate_per_controllo, "il controllo costa una chiamata");
    const tutti = catena(sc, st({ errore: true, controlli: [1, 2, 3] }));
    assert.ok(tutti.agenti.slice(1).every((a) => !a.macchiato) && tutti.avvisi === 3, "ogni controllo ripulisce, ma il riassunto dopo perde di nuovo qualcosa");
    assert.ok(catena(sc, st({ errore: true, passaggio: "scheda", controlli: [1] })).intatti === pulita.totale);
  });

  prova(`[${lingua}] trappole_squadra: rimpallo, grafo che esplode, colpa con e senza identificativo`, () => {
    const inf = rimpallo(sc, st({ limite: 0 })), lim = rimpallo(sc, st({ limite: 4 })), ruoli = rimpallo(sc, st({ limite: 0, ruoli_chiari: true }));
    assert.equal(inf.fine, "infinito"); assert.equal(inf.passaggi, sc.rimpallo.simulazione_max);
    assert.equal(lim.fine, "persona"); assert.equal(lim.passaggi, 4);
    assert.equal(ruoli.fine, "risolto"); assert.ok(ruoli.costo_mese < lim.costo_mese && lim.costo_mese < inf.costo_mese);
    assert.ok(inf.seq.every((p, k) => p.da !== p.a && (k === 0 || p.da === inf.seq[k - 1].a)), "la richiesta rimbalza avanti e indietro");
    const e8 = esplode(sc, st({ agenti: 8, topologia: "tutti" })), c8 = esplode(sc, st({ agenti: 8, topologia: "coordinatore" })), e2 = esplode(sc, st({ agenti: 2 }));
    assert.equal(e8.messaggi, 56, "con 8 agenti tutti con tutti sono 56 messaggi (narrazione)");
    assert.ok(c8.messaggi < e8.messaggi && c8.costo_mese < e8.costo_mese && e2.costo_mese < e8.costo_mese);
    assert.equal(archiGrafo(8, "tutti").length * 2, e8.messaggi);
    assert.equal(archiGrafo(8, "coordinatore").length * 2, c8.messaggi);
    assert.equal(e8.consiglio, "consiglio_esplode_spreco"); assert.equal(e2.consiglio, "consiglio_esplode_ok");
    assert.equal(colpa(sc, st({ sospettato: "" })), null);
    for (const a of sc.colpa.agenti) assert.equal(colpa(sc, st({ sospettato: a.id })).esito, "non_dimostrabile", "senza identificativo non si dimostra niente");
    assert.equal(colpa(sc, st({ traccia: true, sospettato: sc.colpa.colpevole })).esito, "giusto");
    assert.equal(colpa(sc, st({ traccia: true, sospettato: "report" })).esito, "sbagliato");
    assert.ok(sc.colpa.agenti.some((a) => a.id === sc.colpa.colpevole) && sc.rimpallo.limite.min === 0);
  });

  prova(`[${lingua}] trappole_squadra: Decidi tu non indovinabile (contromisura costante, cicli, ordine dell'elenco)`, () => {
    const s5 = seg("decidi_trappole").stato_animazione;
    const tutto = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, { ...s5, scelte: tutto }).giuste, sc.casi.length);
    assert.equal(verifica(sc, { ...s5, scelte: tutto }).sintesi, T.ver_tutto_giusto);
    for (const r of IDS) assert.ok(verifica(sc, { ...s5, scelte: Object.fromEntries(sc.casi.map((c) => [c.id, r])) }).giuste <= 1, `sempre ${r}`);
    for (let k = 0; k < IDS.length; k++) for (const v of [1, -1]) {
      const scelte = Object.fromEntries(sc.casi.map((c, i) => [c.id, IDS[(((k + v * i) % IDS.length) + IDS.length) % IDS.length]]));
      assert.ok(verifica(sc, { ...s5, scelte }).giuste <= 2, `ciclo ${k} ${v}`);
    }
    assert.ok(plurale(T, "ver_punteggio", 1, { giuste: 1, totali: 5 }).includes("1"));
  });

  prova(`[${lingua}] trappole_squadra: il «Prova tu» non anticipa il risultato; stato iniziale a zero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.vista === "decidi", x.id);
      for (const k of ["esito_catena_ok", "esito_infinito", "esito_persona", "esito_risolto", "consiglio_esplode_spreco"]) assert.ok(!x.prova.includes(T[k]), `${x.id} anticipa ${k}`);
      assert.ok(!x.prova.includes(sc.colpa.agenti.find((a) => a.id === sc.colpa.colpevole).nome), `${x.id}: il «Prova tu» svela il colpevole`);
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale(sc);
    assert.ok(["intatti", "avvisi", "passaggi", "costo", "messaggi", "righe"].every((k) => q[k] === 0));
    for (const x of L.segmenti) assert.equal(x.stato_animazione.verificato, false);
  });

  prova(`[${lingua}] trappole_squadra: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
    for (const vista of ["catena", "rimpallo", "esplode", "colpa", "decidi"]) {
      const riq = geometriaEtichette(sc, vista, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) { assert.ok(e.px >= kit.TIPO.min_viewbox); assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `${vista}: «${e.testo}» fuori`); }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) assert.ok(!tocca(riq[i].b, riq[j].b), `${vista}: «${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // catena
    const K = GEO.catena;
    for (const f of sc.catena.fatti) assert.ok(w(`${f.etichetta}: ${f.valore}`) <= K.crm.w - 44, f.valore);
    assert.ok(K.crm.riga0 + (sc.catena.fatti.length - 1) * K.crm.passo + 6 <= K.crm.y + K.crm.h);
    for (const [k, t] of [E.intatti, E.avvisi_breve].entries()) assert.ok(righeTitoloCont(kit, t, K.cont.w[k]).length <= 2, t);
    assert.ok(K.cont.x[0] >= K.crm.x + K.crm.w + 8 && K.cont.x[1] + K.cont.w[1] <= VIEWBOX.w - 4);
    sc.catena.agenti.forEach((a, i) => { const r = riquadroCatena(i); assert.ok(w(a.nome, 15, { grassetto: true }) <= r.w - 10, a.nome); assert.ok(r.x >= 4 && r.x + r.w <= VIEWBOX.w - 4); if (i) assert.ok(r.x - (riquadroCatena(i - 1).x + K.w) >= 32, "spazio per lo scudo"); });
    for (let k = 1; k < sc.catena.agenti.length; k++) assert.ok(xControllo(k) - 14 > riquadroCatena(k - 1).x + K.w && xControllo(k) + 14 < riquadroCatena(k).x);
    for (const s of [st({}), st({ errore: true })]) catena(sc, s).agenti.forEach((a, i) => { const rr = righeProdotto(kit, a.prodotto); assert.ok(rr.length <= 2, a.prodotto); const lw = Math.max(...rr.map((r) => w(r, 14, { grassetto: true }))); assert.ok(cxAgente(i) - lw / 2 >= 4 && cxAgente(i) + lw / 2 <= VIEWBOX.w - 4, `prodotto fuori: «${a.prodotto}»`); });
    assert.ok(K.prodotto_y + 19 + 8 < K.stato_y - 12 && K.stato_y + 8 < K.regola_y - 12 && K.regola_y + 19 <= VIEWBOX.h - 4);
    assert.ok(kit.aCapoPx(E.regola, 14, VIEWBOX.w - 24).length <= 2, "la regola sta in 2 righe");
    const nomi = sc.catena.agenti.map((a) => a.nome);
    const righeCat = [T.riga_pulito, ...nomi.map((nome) => kit.riempi(T.riga_macchia, { nome })), ...nomi.map((nome) => kit.riempi(T.riga_controllo, { nome })), ...nomi.slice(1).map((nome, i) => kit.riempi(T.riga_passa, { da: nomi[i], a: nome, fatti: kit.riempi(T.fatti_n, { n: 4, tot: 4 }) }))];
    for (const r of righeCat) assert.ok(w(r, 14, { grassetto: true }) <= VIEWBOX.w - 24, `riga troppo lunga: «${r}»`);
    // rimpallo
    const P = GEO.rimpallo;
    assert.ok(kit.aCapoPx(sc.rimpallo.richiesta, 14, P.bolla.w - 24).length <= 2);
    for (const b of [sc.rimpallo.battute.vendite, sc.rimpallo.battute.assistenza, T.riga_ruoli]) assert.ok(w(b, 14, { grassetto: true }) <= VIEWBOX.w - 24, `battuta troppo lunga: «${b}»`);
    for (const k of ["riga_infinito", "riga_persona", "riga_risolto"]) assert.ok(w(T[k], 14, { grassetto: true }) <= VIEWBOX.w - 24, T[k]);
    for (const [k, t] of [E.passaggi_titolo, E.costo_mese_breve, sc.rimpallo.limite.etichetta].entries()) assert.ok(w(t, 14, { grassetto: true }) <= P.cont.w[k] - 16, t);
    assert.ok(w(kit.riempi(T.euro_mese, { n: rimpallo(sc, st({})).costo_mese }), 26, { grassetto: true }) <= P.cont.w[1] - 16);
    for (const d of ["vendite", "assistenza"]) { for (const tr of [kit.tracciato(arcoRimpallo(d)), kit.tracciato(versoPersona(d))]) for (let f = 0; f <= 1; f += 0.05) { const p = tr.punto(f); assert.ok(p.y > P.bolla.y + P.bolla.h + 6 && p.y < P.stato_y - 12, `${d}: percorso fuori dalla sua fascia`); } }
    assert.ok(P.persona.cy + P.persona.h / 2 + 8 < P.stato_y - 12 && P.stato_y + 4 < P.cont.y);
    // esplode
    const X = GEO.esplode;
    for (let n = 1; n <= 8; n++) {
      const box = [];
      for (let k = 0; k < n; k++) {
        const e = etichettaNodo(k, n);
        const b = riquadroEtichetta({ x: e.x, y: e.y, anchor: e.anchor, testo: sc.esplode.nomi[k], px: 14, grassetto: true }, kit);
        assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 > GEO.titolo_y + 4 && b.y1 < X.cont.y - 4, `${n}: etichetta «${sc.esplode.nomi[k]}» fuori`);
        const p = posNodo(k, n);
        box.push(b, { x0: p.x - X.nodo_r, x1: p.x + X.nodo_r, y0: p.y - X.nodo_r, y1: p.y + X.nodo_r });
      }
      for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) if (!(i % 2 === 0 && j === i + 1)) assert.ok(!tocca(box[i], box[j]), `${n} agenti: etichette o nodi sovrapposti`);
    }
    const titoloEsp = riquadroEtichetta(geometriaEtichette(sc, "esplode", kit)[0], kit);
    assert.ok(titoloEsp.x1 < X.c.x - 60, "il titolo non tocca l'etichetta del nodo in alto");
    for (const [k, t] of [E.messaggi_titolo, E.costo_mese_breve, E.qualita_titolo].entries()) assert.ok(w(t, 14, { grassetto: true }) <= X.cont.w[k] - 16, t);
    assert.ok(w(kit.riempi(T.euro_mese, { n: esplode(sc, st({ agenti: 8 })).costo_mese }), 26, { grassetto: true }) <= X.cont.w[1] - 16);
    assert.ok(w(kit.riempi(T.qualita_breve, { n: 100 }), 26, { grassetto: true }) <= 84, "la qualità sta prima della barra");
    // colpa
    const CPg = GEO.colpa;
    for (const a of sc.colpa.agenti) assert.ok(w(a.nome, 14, { grassetto: true }) + CPg.nomi_x + 4 < CPg.x0 - CPg.scarto - CPg.punto_r - 4, a.nome);
    assert.ok(CPg.x0 + (oreRegistro(sc).length - 1) * CPg.passo + CPg.scarto + CPg.punto_r <= VIEWBOX.w - 10);
    const punti = sc.colpa.eventi.map((ev) => posEvento(sc, ev));
    for (let i = 0; i < punti.length; i++) for (let j = i + 1; j < punti.length; j++) assert.ok(Math.hypot(punti[i].x - punti[j].x, punti[i].y - punti[j].y) >= 2 * CPg.punto_r, "punti del registro sovrapposti");
    assert.ok(CPg.y0 + (sc.colpa.agenti.length - 1) * CPg.dy + 20 < CPg.dettaglio.y - 4 && CPg.dettaglio.y + CPg.dettaglio.h < CPg.stato_y - 14 && CPg.stato_y + 8 < CPg.legenda_y - 12);
    for (const ev of sc.colpa.eventi) { const nome = sc.colpa.agenti.find((a) => a.id === ev.agente).nome; assert.ok(kit.aCapoPx(`${kit.riempi(T.riga_registro, { ora: ev.ora, nome })} · ${ev.req}: ${ev.testo}`, 14, CPg.dettaglio.w - 24).length <= 2, ev.testo); }
    assert.ok(w(T.clicca_punto) <= CPg.dettaglio.w - 24);
    for (const r of [kit.riempi(T.riga_traccia, { req: sc.colpa.richiesta }), kit.riempi(T.registro_mescolato, { n: 11 }), ...sc.colpa.agenti.map((a) => kit.riempi(T.riga_colpevole, { nome: a.nome }))]) assert.ok(w(r, 14, { grassetto: true }) <= VIEWBOX.w - 24, r);
    // decidi
    for (const r of sc.risposte_gioco) assert.ok(righeColonna(kit, r.breve).length <= 3, r.breve);
    for (let k = 0; k < 5; k++) for (let m = 0; m < sc.casi.length; m++) { const p = slotColonna(k, m); const x0 = GEO.colonne.x0 + k * GEO.colonne.passo; assert.ok(p.x - GEO.gettone_r >= x0 + 4 && p.x + GEO.gettone_r <= x0 + GEO.colonne.w - 4 && p.y - GEO.gettone_r > GEO.colonne.intestazione_y + 2 * 18 + 6 && p.y + GEO.gettone_r <= GEO.colonne.y + GEO.colonne.h - 4); }
    for (let i = 0; i < sc.casi.length; i++) { const p = slotVassoio(i); assert.ok(p.x + GEO.gettone_r <= VIEWBOX.w - 4 && p.y + GEO.gettone_r <= VIEWBOX.h - 4); }
    assert.ok(GEO.colonne.x0 + 4 * GEO.colonne.passo + GEO.colonne.w <= VIEWBOX.w - 4);
    const pos = posizioniGettoni(sc, { ...base, scelte: Object.fromEntries(sc.casi.map((c) => [c.id, "ruoli"])) }, false);
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) assert.ok(Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) >= 2 * GEO.gettone_r);
    assert.ok(cxAgente(0) > 0 && riquadroModo("v").x >= 4);
  });
}
