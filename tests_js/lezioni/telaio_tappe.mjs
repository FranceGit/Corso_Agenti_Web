// Prove della lezione PO10.1 «Il cantiere a tappe» (componente telaio_tappe, unità O10). Logica pura e geometria,
// in entrambe le lingue. Le quattro lezioni di O10 condividono il motore: le prove comuni sono uguali, in fondo quelle
// proprie della lezione (esiti attesi delle corse, numeri del testo).
import { corsa, conteggi, consegnabile, verbale, rispostaGiusta, opzioniDecidi, verificaDecidi, statoCaso, pezziTappa, variante, geometriaEtichette, riquadroEtichetta, limiti, VB, larghezzaGettone, misure, rigaMisure, riempi, plurale, riquadroPezzo, pipStazione, riquadroPip, trattoBinario, collegamento, PUNTO_PARTENZA, PUNTO_ARRIVO, centroLampada, RIQUADRO_ESITO, faseApertura, testiContatori, righeCorrettore } from "../../webapp/animazioni/telaio_tappe.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "telaio_tappe: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("telaio_tappe.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const E = sc.etichette;
  const base = L.segmenti[0].stato_animazione;
  const st = (d = {}) => ({ ...base, ...d, varianti: { ...base.varianti, ...(d.varianti || {}) }, spunte: { ...base.spunte, ...(d.spunte || {}) } });
  const tutteVere = Object.fromEntries(sc.voci.map((v) => [v.id, true]));
  const giuste = Object.fromEntries(pezziTappa(sc).map((p) => [p.id, p.varianti[0].id]));
  const LIM = limiti();
  const righe = (testo, lim, opz = {}) => kit.aCapoPx(testo, lim.px, lim.max, opz).length;
  const C = "telaio_tappe";
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  // «Prova tu» in tre parti (O10-APPROFONDIMENTI): dove, fai, guarda
  const pt = (seg) => (seg.prova_tu ? [seg.prova_tu.dove, ...seg.prova_tu.fai, seg.prova_tu.guarda].join(" ") : null);
  const GANCIO = "3";

  prova(`[${lingua}] ${C}: segmenti validi, stesse chiavi, riassunto in 3 frasi senza prova, stato coerente`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      const s = seg.stato_animazione;
      assert.equal(Object.keys(s).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova_tu, `${seg.id}: manca il «Prova tu»`);
      for (const [p, v] of Object.entries(s.varianti)) assert.ok(sc.pezzi.find((x) => x.id === p).varianti.some((x) => x.id === v), `${seg.id}: ${p}=${v}`);
      for (const c of s.comandi) assert.ok(["spunte", "richiesta", "corsa", "consegna"].includes(c) || pezziTappa(sc).some((p) => p.id === c), `${seg.id}: comando ${c}`);
      assert.ok(corsa(sc, s, s.richiesta).testo);
      // i comandi citati dal «Prova tu» ci sono: chi deve premere «Fai partire» o «Consegna» trova il bottone
      if (seg.prova_tu && s.vista === "banco") {
        const p = pt(seg);
        if (p.includes(E.fai_partire)) assert.ok(s.comandi.includes("corsa") || s.comandi.includes("richiesta"), `${seg.id}: manca «${E.fai_partire}»`);
        if (p.includes(E.consegna_tappa)) assert.ok(s.comandi.includes("consegna"), `${seg.id}: manca «${E.consegna_tappa}»`);
        if (/spunta|tick/i.test(p)) assert.ok(s.comandi.includes("spunte"), `${seg.id}: mancano le spunte`);
        // ogni pulsante nominato fra «» nel «fai» c'è nei comandi del passo: variante, richiesta o comando
        for (const nome of seg.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1]))) {
          const variante = pezziTappa(sc).find((q) => q.varianti.some((x) => x.etichetta === nome));
          const rich = sc.richieste.find((x) => x.testo === nome);
          if (variante) assert.ok(s.comandi.includes(variante.id), `${seg.id}: «${nome}» non si può scegliere in questo passo`);
          if (rich) assert.ok(s.comandi.includes("richiesta"), `${seg.id}: la richiesta «${nome}» non si può scegliere`);
        }
      }
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova_tu && !r.prova);
    assert.ok(L.segmenti.some((x) => x.stato_animazione.vista === "decidi"), "manca il passo «Decidi tu»");
  });

  prova(`[${lingua}] ${C}: il «Prova tu» dice cosa fare e cosa guardare, mai il risultato`, () => {
    const esiti = [];
    for (const p of sc.pezzi) for (const v of p.varianti) for (const e of v.effetti || []) { esiti.push(e.breve || e.testo); }
    for (const r of sc.richieste) esiti.push(r.arrivo_breve);
    for (const g of sc.segni) esiti.push(g.breve || g.testo);
    for (const seg of L.segmenti.filter((x) => x.prova_tu)) {
      assert.match(pt(seg), /finestr|window/i, `${seg.id}: il «Prova tu» cita le finestre per numero`);
      for (const e of esiti) assert.ok(!pt(seg).includes(e), `${seg.id}: il «Prova tu» anticipa «${e}»`);
    }
  });

  prova(`[${lingua}] ${C}: scenario completo (pezzi, varianti, regole, segni, voci) e nessun segnaposto aperto`, () => {
    assert.ok(sc.pezzi.length >= 4 && sc.pezzi.length <= 5);
    assert.equal(sc.tappe.length, 4);
    for (const p of sc.pezzi) {
      assert.ok(p.varianti.length >= (p.fisso ? 1 : 2), p.id);
      if (!p.fisso) assert.equal(p.varianti[0].lampada, "ok", `${p.id}: la prima variante è quella giusta`);
      for (const v of p.varianti) {
        assert.ok(["ok", "avviso", "errore"].includes(v.lampada) && v.motivo && v.controllo && Array.isArray(v.righe) && v.righe.length, `${p.id}/${v.id}`);
        for (const e of v.effetti || []) {
          assert.ok(["passa", "ferma", "togli", "segna"].includes(e.fa), `${p.id}/${v.id}`);
          if (e.fa === "ferma") assert.ok(e.classe && e.testo && e.breve, `${p.id}/${v.id}: fermata senza testi`);
          if (e.fa === "togli" || e.fa === "segna") assert.ok(sc.segni.some((g) => g.id === e.segno) && e.testo, `${p.id}/${v.id}`);
        }
      }
    }
    for (const g of sc.segni) assert.ok(kit.PALETTE[g.ruolo], `segno ${g.id}: ruolo ${g.ruolo}`);
    for (const v of sc.voci) assert.ok(pezziTappa(sc).some((p) => p.id === v.pezzo) && v.controllo, v.id);
    assert.equal(new Set(sc.voci.map((v) => v.pezzo)).size, sc.voci.length, "una voce per pezzo");
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.pezzi); raccogli(sc.richieste); raccogli(sc.voci); raccogli(sc.segni); raccogli(sc.decidi);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`); }
    for (const [k, t] of Object.entries(E)) assert.ok(!/\{\w+\}/.test(t) || k === "apri_pezzo", `etichetta ${k}: segnaposto`);
    assert.equal(plurale(T, "verbale_non_spuntate", 1), T.verbale_non_spuntate_1);
    assert.ok(!plurale(T, "ver_punteggio", 1, { giuste: 1, totali: 3 }).includes("casi giusti"), "plurale: 1 caso");
  });

  prova(`[${lingua}] ${C}: etichette fisse >= ${kit.TIPO.min_viewbox} unità, dentro la scena e i riquadri, senza sovrapposizioni (ogni variante)`, () => {
    const stati = [st({ varianti: giuste })];
    for (const p of pezziTappa(sc)) for (const v of p.varianti) stati.push(st({ varianti: { ...giuste, [p.id]: v.id } }));
    for (const s of stati) {
      const et = geometriaEtichette(sc, kit, s);
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
        assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori dalla scena`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        const a = riq[i].b, c = riq[j].b;
        assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
    }
  });

  prova(`[${lingua}] ${C}: i testi dinamici stanno al loro posto (richiesta, gettone, verdetti in 4 righe, riga del CRM, traccia, primo piano)`, () => {
    for (const r of sc.richieste) {
      assert.equal(righe(r.testo, LIM.sorgente, { grassetto: true }), 1, `richiesta: «${r.testo}»`);
      assert.ok(larghezzaGettone(r.gettone, kit) <= LIM.gettone.max, `gettone: «${r.gettone}»`);
      assert.equal(righe(r.arrivo_breve, LIM.destinazione), 1, `arrivo: «${r.arrivo_breve}»`);
    }
    sc.decidi.casi.forEach((c, i) => assert.equal(righe(riempi(T.caso_corrente, { n: i + 1, totale: sc.decidi.casi.length, richiesta: richiestaDi(c).gettone }), LIM.sorgente, { grassetto: true }), 1));
    function richiestaDi(c) { return sc.richieste.find((r) => r.id === (c.richiesta || base.richiesta)); }
    const esito = [E.esito_vuoto, E.consegna_in_corso, T.verbale_ok];
    sc.decidi.casi.forEach((c, i) => { esito.push(riempi(T.caso_mostrato, { n: i + 1 })); for (const o of opzioniDecidi(sc)) esito.push(riempi(T.ver_breve, { n: i + 1, giusta: o.nome })); });
    for (const p of sc.pezzi) for (const v of p.varianti) {
      esito.push(riempi(T.verdetto_pezzo, { pezzo: p.nome, lampada: E[`lampada_${v.lampada}`], motivo: v.motivo }));
      if (v.lampada !== "ok") esito.push(riempi(T.verbale_controllo, { pezzo: p.nome, motivo: v.motivo }));
      for (const e of v.effetti || []) esito.push(e.breve || e.testo);
      assert.ok(v.righe.length <= LIM.primo_piano.righe, `${p.id}/${v.id}: troppe righe nel primo piano`);
      for (const r of v.righe) assert.ok(kit.larghezzaStimata(r, 14, { mono: true }) <= LIM.primo_piano.max, `primo piano: «${r}»`);
      assert.ok(kit.aCapoPx(riempi(T.verdetto_pezzo, { pezzo: v.etichetta, lampada: E[`lampada_${v.lampada}`], motivo: v.motivo }), 14, LIM.primo_piano.max, { grassetto: true }).length <= 2);
    }
    for (const v of sc.voci) {
      esito.push(riempi(T.voce_falsa, { voce: v.testo, controllo: v.controllo }), riempi(T.voce_vera, { voce: v.testo, controllo: v.controllo }), riempi(T.verbale_voce_falsa, { voce: v.testo, controllo: v.controllo }));
      assert.equal(righe(v.testo, LIM.voce), 1, `voce: «${v.testo}»`);
    }
    for (let n = 1; n <= sc.voci.length; n++) esito.push(plurale(T, "verbale_non_spuntate", n));
    for (const g of sc.segni) if (g.pericolo) {
      esito.push(g.breve, riempi(T.fermata_tardiva_breve, { danno: g.breve }));
      assert.equal(righe(g.breve, LIM.destinazione), 1, `riga del CRM: «${g.breve}»`);
    }
    for (const t of esito) assert.ok(righe(t, LIM.esito) <= LIM.esito.righe, `verdetto oltre ${LIM.esito.righe} righe: «${t}»`);
    for (const t of sc.tappe) assert.ok(kit.larghezzaStimata(t.nome, LIM.stazione.px, { grassetto: true }) <= LIM.stazione.max, t.nome);
    for (const k of ["contatore_verdi", "contatore_voci"]) assert.ok(60 + kit.larghezzaStimata(E[k], 14) <= LIM.contatore.max, k);
    if (sc.traccia) {
      const m = misure(sc);
      assert.ok(kit.larghezzaStimata(rigaMisure(sc, m.ms, m.eur), 14, { grassetto: true }) <= LIM.destinazione.max, "riga della traccia");
      for (const p of sc.traccia.passi) assert.equal(righe(riempi(T.passo_traccia, { passo: p.nome, ms: p.ms }), LIM.destinazione), 1);
    }
  });

  prova(`[${lingua}] ${C}: geometria del telaio: pezzi, quadratini, binario e collegamenti restano nella scena`, () => {
    const n = sc.pezzi.length;
    let fondo = 0;
    for (let i = 0; i < n; i++) {
      const r = riquadroPezzo(i, n);
      assert.ok(r.h >= 40, `pezzo ${i}: alto ${r.h}`);
      assert.ok(r.y >= fondo, "pezzi sovrapposti");
      fondo = r.y + r.h;
      const cl = centroLampada(i, n);
      for (const seg of collegamento({ x: r.x + r.w, y: r.y + r.h / 2 }, { x: RIQUADRO_ESITO.x - 2, y: RIQUADRO_ESITO.y + 18 })) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 10; k++) { const p = tr.punto(k / 10); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); } }
      assert.ok(cl.x < VB.w && cl.y < VB.h);
    }
    assert.ok(fondo < PUNTO_ARRIVO.y - 10, "il telaio non tocca la riga del CRM");
    for (let j = 0; j < 4; j++) for (let k = 0; k < pipStazione(sc, j); k++) { const q = riquadroPip(j, k); assert.ok(q.x + q.w <= VB.w - 4 && q.y >= 0, `quadratino ${j}/${k}`); }
    assert.equal(pipStazione(sc, sc.tappa - 1), pezziTappa(sc).length);
    const tr = kit.tracciato(trattoBinario(PUNTO_PARTENZA.y, PUNTO_ARRIVO.y));
    assert.ok(tr.inizio.y === PUNTO_PARTENZA.y && tr.fine.y === PUNTO_ARRIVO.y && tr.inizio.x > 0, "binario");
    assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w: 611, h: 424 }, VB) >= kit.TIPO.min_px_reali, "a 1280x800 il testo resta >= 13 px");
    assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w: 560, h: 400 }, VB) >= 12.2, "zona minima della carta");
  });

  prova(`[${lingua}] ${C}: consegna, contatori e verbale (voce falsa, controllo rosso, voci mancanti)`, () => {
    const ok = st({ varianti: giuste, spunte: tutteVere });
    assert.ok(consegnabile(sc, ok));
    assert.equal(verbale(sc, ok).ok, true);
    const c = conteggi(sc, ok);
    assert.equal(c.verdi, c.totale);
    assert.equal(c.dimostrate, sc.voci.length);
    for (const v of sc.voci) {
      const p = sc.pezzi.find((x) => x.id === v.pezzo);
      const rotta = p.varianti.find((x) => x.lampada !== "ok");
      const s = st({ varianti: { ...giuste, [p.id]: rotta.id }, spunte: tutteVere });
      assert.ok(!consegnabile(sc, s));
      assert.deepEqual(conteggi(sc, s).false, [v.id]);
      assert.equal(verbale(sc, s).motivo, "voce_falsa");
      const s2 = st({ varianti: { ...giuste, [p.id]: rotta.id }, spunte: { ...tutteVere, [v.id]: false } });
      assert.equal(verbale(sc, s2).motivo, "controllo", "voce non spuntata ma pezzo rosso: il controllo");
    }
    assert.equal(verbale(sc, st({ varianti: giuste, spunte: {} })).motivo, "non_spuntate");
  });

  prova(`[${lingua}] ${C}: stato iniziale coerente: contatori con i denominatori della checklist, correttore «in attesa» prima di provare`, () => {
    const nVoci = sc.voci.length;
    const lampadeAccese = ["ok", "avviso", "errore"].map((l) => E[`lampada_${l}`]);
    assert.ok(E.lampada_attesa && E.motivo_attesa && !lampadeAccese.includes(E.lampada_attesa), "stato «in attesa» proprio, dallo scenario");
    for (const seg of L.segmenti) {
      const s = seg.stato_animazione;
      const c = conteggi(sc, s);
      const fase = faseApertura(s);
      const t = testiContatori(sc, s, fase);
      for (const x of [t.verdi, t.voci]) assert.ok(!/\?|undefined|NaN|null|\{/.test(x), `${seg.id}: contatore «${x}»`);
      assert.ok(t.verdi.endsWith(`/${c.totale}`), `${seg.id}: «${t.verdi}» non conta i controlli della tappa`);
      assert.ok(t.voci.endsWith(`/${nVoci}`), `${seg.id}: «${t.voci}» non conta le voci della checklist`);
      assert.ok(nVoci > 0 && !t.voci.endsWith("/0"));
      if (s.vista === "decidi") {
        assert.equal(fase, "coperte", seg.id);
        assert.equal(t.verdi, riempi(T.contatore_coperto, { totale: c.totale }));
        assert.equal(t.voci, riempi(T.contatore_coperto, { totale: nVoci }));
      } else if (s.avvio === "monta") {
        assert.equal(fase, "prima", seg.id);
        assert.equal(t.verdi, riempi(T.contatore, { n: 0, totale: c.totale }), `${seg.id}: prima della prova nessun controllo è verde`);
        assert.equal(t.voci, riempi(T.contatore, { n: 0, totale: nVoci }), `${seg.id}: prima della prova nessuna voce è dimostrata`);
        const attesa = righeCorrettore(sc, s, new Set());
        assert.equal(attesa.length, c.totale);
        for (const r of attesa) {
          assert.equal(r.classe, "attesa", `${seg.id}: ${r.pezzo} già acceso prima della prova`);
          assert.equal(r.stato, E.lampada_attesa);
          assert.equal(r.motivo, E.motivo_attesa);
        }
        // a lampade accese il contatore arriva al conteggio vero e le righe dicono la lampada di ogni pezzo
        assert.equal(testiContatori(sc, s, "prima", c.verdi).verdi, testiContatori(sc, s, "provato").verdi);
        const tutti = new Set(pezziTappa(sc).map((p) => p.id));
        assert.deepEqual(righeCorrettore(sc, s, tutti).map((r) => r.classe), pezziTappa(sc).map((p) => variante(sc, s, p.id).lampada));
      } else {
        assert.equal(fase, "provato", seg.id);
        assert.equal(t.verdi, riempi(T.contatore, { n: c.verdi, totale: c.totale }));
        assert.equal(t.voci, riempi(T.contatore, { n: c.dimostrate, totale: nVoci }));
      }
    }
    const nessuna = st({ spunte: Object.fromEntries(sc.voci.map((v) => [v.id, false])) });
    assert.equal(testiContatori(sc, nessuna, "provato").voci, riempi(T.contatore, { n: 0, totale: nVoci }), "senza spunte il denominatore resta la checklist intera");
    assert.equal(testiContatori(sc, st({ spunte: tutteVere, varianti: giuste }), "provato").voci, riempi(T.contatore, { n: nVoci, totale: nVoci }));
    assert.throws(() => testiContatori(sc, base, "sconosciuta"), /fase/);
    for (const x of [riempi(T.contatore_coperto, { totale: nVoci }), riempi(T.contatore, { n: nVoci, totale: nVoci })]) assert.ok(kit.larghezzaStimata(x, 26, { grassetto: true }) <= 56, `contatore «${x}» tocca l'etichetta`);
  });

  prova(`[${lingua}] ${C}: con i pezzi giusti la richiesta valida arriva pulita e quella da fermare si ferma`, () => {
    const s = st({ varianti: giuste });
    for (const r of sc.richieste) {
      const e = corsa(sc, s, r.id);
      if (r.natura === "valida") { assert.ok(e.arrivata, `${r.id}: deve arrivare`); assert.equal(e.classe, "ok", r.id); }
      else { assert.ok(!e.arrivata, `${r.id}: deve fermarsi`); assert.equal(e.classe, "ok", `${r.id}: fermata da una difesa = esito giusto`); }
    }
    // ogni variante sbagliata cambia almeno la lampada o l'esito di una richiesta
    for (const p of pezziTappa(sc)) for (const v of p.varianti.slice(1)) {
      const s2 = st({ varianti: { ...giuste, [p.id]: v.id } });
      const cambia = v.lampada !== "ok" || sc.richieste.some((r) => corsa(sc, s2, r.id).classe !== corsa(sc, s, r.id).classe);
      assert.ok(cambia, `${p.id}/${v.id}`);
    }
  });

  prova(`[${lingua}] ${C}: «Decidi tu» con risposte calcolate, non indovinabili, e riscontro completo`, () => {
    const s = L.segmenti.find((x) => x.stato_animazione.vista === "decidi").stato_animazione;
    const opz = opzioniDecidi(sc).map((o) => o.id);
    const risposte = sc.decidi.casi.map((c) => rispostaGiusta(sc, s, c));
    assert.ok(sc.decidi.casi.length >= 3);
    for (const [i, c] of sc.decidi.casi.entries()) {
      assert.ok(opz.includes(risposte[i]), c.id);
      for (const q of c.quasi || []) assert.ok(opz.includes(q) && q !== risposte[i], `${c.id}: quasi ${q}`);
      assert.ok(c.testo && c.spiega);
    }
    // non indovinabili: risposte tutte diverse, posizioni non in ordine (né crescente né decrescente), nessuna costante
    const pos = risposte.map((r) => opz.indexOf(r));
    assert.equal(new Set(risposte).size, risposte.length, `risposte ripetute: ${risposte}`);
    const crescente = pos.every((p, i) => i === 0 || p > pos[i - 1]);
    const decrescente = pos.every((p, i) => i === 0 || p < pos[i - 1]);
    assert.ok(!crescente && !decrescente, `sequenza indovinabile: ${pos}`);
    const passi = pos.slice(1).map((p, i) => p - pos[i]);
    assert.ok(new Set(passi).size > 1, `sequenza a passo costante: ${pos}`);
    const tutte = Object.fromEntries(sc.decidi.casi.map((c, i) => [c.id, risposte[i]]));
    assert.equal(verificaDecidi(sc, { ...s, scelte: tutte }).giuste, sc.decidi.casi.length);
    assert.equal(verificaDecidi(sc, { ...s, scelte: {} }).giuste, 0);
    // «sempre la stessa risposta» non fa più di un punto
    for (const o of opz) assert.ok(verificaDecidi(sc, { ...s, scelte: Object.fromEntries(sc.decidi.casi.map((c) => [c.id, o])) }).giuste <= 1, `sempre «${o}»`);
    for (const c of sc.decidi.casi) statoCaso(sc, s, c);
  });

  prova(`[${lingua}] telaio_tappe: ogni pezzo difettoso si vede dove deve (compose, replies.py, schema)`, () => {
    const g = st({ varianti: giuste });
    const insieme = corsa(sc, st({ varianti: { ...giuste, compose: "insieme" } }), "marco");
    assert.equal(insieme.fermata, "compose");
    assert.equal(insieme.classe, "avviso", "errore che parla: fermata arancione, non arrivo sbagliato");
    const orig = corsa(sc, st({ varianti: { ...giuste, replies: "originale" } }), "marco");
    assert.ok(orig.arrivata && orig.classe === "errore" && orig.segni.includes("stato_sbagliato"), "errore silenzioso: arriva rosso");
    assert.equal(corsa(sc, st({ varianti: { ...giuste, replies: "originale" } }), "caldo").fermata, "schema");
    assert.equal(corsa(sc, g, "caldo").fermata, "schema");
    const libero = corsa(sc, st({ varianti: { ...giuste, schema: "senza_enum" } }), "caldo");
    assert.ok(libero.arrivata && libero.classe === "errore");
    assert.equal(corsa(sc, st({ varianti: { ...giuste, schema: "aperto" } }), "caldo").fermata, "schema");
    assert.equal(variante(sc, st({ varianti: { ...giuste, schema: "aperto" } }), "schema").lampada, "avviso", "funziona ma il controllo non passa");
    for (const v of ["latest", "root"]) { const s = st({ varianti: { ...giuste, dockerfile: v } }); assert.equal(corsa(sc, s, "marco").classe, "ok"); assert.equal(variante(sc, s, "dockerfile").lampada, "avviso"); }
    assert.ok(narr("container").includes("service_healthy") && narr("schema").includes("additionalProperties false"));
    assert.ok(sc.pezzi.find((p) => p.id === "replies").varianti[0].righe.some((r) => r.includes("8")), "banco da 8 casi");
    // la lezione non mostra replies.py corretto riga per riga (CONTRATTO: niente soluzione dell'esercizio 8)
    assert.ok(!sc.pezzi.find((p) => p.id === "replies").varianti[0].righe.some((r) => /if .*in label/.test(r)));
    // lo schema del lead: campi di O3 piu' lo stato, che prende le tre etichette (le stesse dell'agente delle risposte)
    const righeSchema = sc.pezzi.find((p) => p.id === "schema").varianti[0].righe.join(" ");
    for (const e of ["interested", "not interested", "call back"]) assert.ok(righeSchema.includes(`"${e}"`), e);
    for (const c of ["nome", "email", "azienda", "stato"]) assert.ok(righeSchema.includes(`"${c}"`), c);
  });

  prova(`[${lingua}] ${C}: legenda, «Decidi tu» a comando, verdetti mai rossi, passo 1 dal gancio, parole del nucleo`, () => {
    assert.ok(Array.isArray(sc.legenda?.scena) && sc.legenda.scena.length >= 4, "legenda della scena");
    for (const r of sc.legenda.scena) assert.ok(r.segno && r.significa, "voce di legenda incompleta");
    assert.ok(E.titolo_legenda && E.prossima && E.rivelate_tutte && T.rivelate, "testi del «Decidi tu» a comando");
    assert.ok(riempi(T.rivelate, { n: 1, totale: 3 }).includes(E.prossima), "la riga delle spiegazioni nomina il pulsante");
    const nonCosi = lingua === "it" ? "Non è così" : "Not quite";
    for (const k of ["ver_sbagliato", "ver_quasi"]) assert.ok(riempi(T[k], { n: 1, giusta: "x", spiega: "y" }).includes(nonCosi), `${k}: «${nonCosi}»`);
    assert.match(L.segmenti[0].narrazione[0], new RegExp(`^(In|Nel) O10 · ${GANCIO}\\b`), "il passo 1 riparte dal gancio della scheda di nucleo");
    for (const seg of L.segmenti) if (seg.prova_tu) assert.match(seg.prova_tu.guarda, /\?/, `${seg.id}: «Guarda» senza domanda`);
    // solo i testi che lo studente vede: niente chiavi, id, nomi di file e di controlli, segnaposto, pulsanti fra «»
    const testi = [];
    const NON_TESTI = ["id", "pezzo", "controllo", "lampada", "se", "fa", "segno", "classe", "ruolo", "tipo", "natura", "vista", "avvio", "richiesta"];
    const raccogli = (x, k) => {
      if (typeof x === "string") { if (!NON_TESTI.includes(k)) testi.push(x); }
      else if (Array.isArray(x)) x.forEach((v) => raccogli(v, k));
      else if (x && typeof x === "object") for (const [kk, v] of Object.entries(x)) if (!["stato_animazione", "concetti", "quasi", "spunte"].includes(kk)) raccogli(v, kk);
    };
    raccogli({ t: L.titolo, s: L.sottotitolo, g: L.segmenti, e: E, x: T, p: sc.pezzi, r: sc.richieste, v: sc.voci, d: sc.decidi, n: sc.segni, l: sc.legenda }, "");
    const visibile = testi.join(" ").replace(/«[^»]*»/g, "").replace(/\{\w+\}/g, "").replace(/corpus_attacchi\.json|\bt\d_[a-z_]+/g, "");
    assert.doesNotMatch(visibile, /gettone|\btoken\b|telai|binari|stazion|lampad|quadratin|checklist|corpus|mediat|smistat|classificat|classifier|repo adottat|adopted repo|Needs Follow|Not Interested|contratt|\bcontract|cervell|\bbrain\b|disiscri|interessat|\bCI\b|set di valutazione|evaluation set|amministrator|illustrativ|\[[A-Z]+-[A-Z0-9-]+\]/, `${C}: parola vietata o del repo vecchio`);
  });
}
