// Prove della lezione P5.1 "La valigia" (logica e geometria pure, IT ed EN).
import { valigia, calcola, ruoloQualita, comandiAmmessi, quadroIniziale, AVVIO_AL_PASSO, righeScaffale, riquadroBlocco, yValigia, geometriaEtichette, riquadroEtichetta, limiti, segmentiVolo, formatta, ALTEZZA_ETICHETTA_BLOCCO, VIEWBOX, GEO } from "../../webapp/animazioni/valigia_contesto.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "valigia_contesto: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("valigia_contesto.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const TUTTI = sc.oggetti.map((o) => o.id);
  const AMMESSI = comandiAmmessi(sc);

  prova(`[${lingua}] valigia_contesto: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    // passi citati dalle domande del Livello 1
    for (const id of ["selezionare", "troppo"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] valigia_contesto: nella finestra 3 solo i comandi del passo, finestre citate per numero`, () => {
    for (const x of L.segmenti) {
      const s = x.stato_animazione;
      assert.ok(s.comandi.includes("avvia"), x.id);
      assert.ok(s.comandi.every((c) => AMMESSI.includes(c)), x.id);
      if (x.prova) assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
    }
    const s1 = seg("selezionare").stato_animazione;
    assert.ok(s1.comandi.includes("o_listino") && s1.comandi.includes("o_scheda") && !s1.oggetti.includes("listino") && !s1.oggetti.includes("scheda"), "listino e scheda li mette chi studia");
    const s2 = seg("troppo").stato_animazione;
    assert.ok(s2.comandi.includes("o_storico") && !s2.oggetti.includes("storico"));
    const s3 = seg("riassumere").stato_animazione;
    assert.ok(["riassunto", "togli_vecchi", "strumenti_utili"].every((a) => s3[a] === false && s3.comandi.includes(`aiuto_${a}`)));
    const s4 = seg("turni").stato_animazione;
    assert.ok(s4.turno === 2 && s4.modo === "prompt" && s4.comandi.includes("modo"));
    const s5 = seg("decidi").stato_animazione;
    assert.ok(s5.obiettivo && s5.oggetti.length === 0 && TUTTI.every((id) => s5.comandi.includes(`o_${id}`)));
  });

  prova(`[${lingua}] valigia_contesto: il gesto di ogni passo cambia davvero la risposta`, () => {
    const s1 = seg("selezionare").stato_animazione;
    assert.equal(calcola(sc, s1).risposta, "non_so");
    assert.equal(calcola(sc, { ...s1, oggetti: [...s1.oggetti, "listino"] }).risposta, "senza_sconto");
    assert.equal(calcola(sc, { ...s1, oggetti: [...s1.oggetti, "listino", "scheda"] }).risposta, "giusta");
    const s2 = seg("troppo").stato_animazione;
    const c2 = calcola(sc, s2);
    assert.ok(c2.rot && c2.blocchi.find((b) => b.id === "scheda").sbiadito && c2.risposta === "senza_sconto");
    const c2b = calcola(sc, { ...s2, oggetti: [...s2.oggetti, "storico"] });
    assert.ok(c2b.fallita && c2b.risposta === "fallita" && c2b.blocchi.some((b) => b.sporge));
    const s3 = seg("riassumere").stato_animazione;
    let prima = calcola(sc, s3);
    assert.ok(prima.fallita);
    const passi = [{ riassunto: true }, { riassunto: true, togli_vecchi: true }, { riassunto: true, togli_vecchi: true, strumenti_utili: true }];
    for (const d of passi) {
      const c = calcola(sc, { ...s3, ...d });
      assert.ok(c.spazio < prima.spazio && c.qualita >= prima.qualita, JSON.stringify(d));
      prima = c;
    }
    assert.equal(prima.risposta, "giusta"); assert.equal(prima.qualita, 100);
    const s4 = seg("turni").stato_animazione;
    assert.notEqual(calcola(sc, s4).risposta, "demo_giusta");
    const c4 = calcola(sc, { ...s4, modo: "contesto" });
    assert.ok(c4.rifatta && c4.risposta === "demo_giusta");
    const fuori = valigia(sc, s4).blocchi.map((b) => b.id).filter((id) => !c4.blocchi.some((b) => b.id === id));
    assert.ok(fuori.length >= 1, "rifacendo la valigia qualcosa esce");
  });

  prova(`[${lingua}] valigia_contesto: Decidi tu non indovinabile (tutto, niente, una famiglia sola)`, () => {
    const s5 = seg("decidi").stato_animazione;
    const ok = (oggetti) => calcola(sc, { ...s5, oggetti }).obiettivo;
    assert.ok(!ok(TUTTI), "tutto dentro");
    assert.ok(!ok([]), "valigia vuota");
    for (const f of Object.keys(sc.famiglie)) assert.ok(!ok(sc.oggetti.filter((o) => o.famiglia === f).map((o) => o.id)), `solo ${f}`);
    assert.ok(!ok(["listino", "scheda", "domanda"]), "solo i fatti, senza guida");
    assert.ok(ok(["istruzioni", "esempi", "scheda", "listino", "domanda"]), "una soluzione esiste");
    assert.equal(calcola(sc, { ...s5, turno: 2 }).obiettivo, false);
  });

  prova(`[${lingua}] valigia_contesto: soglie e punti della qualita' dallo scenario; chiave mancante = errore`, () => {
    const Q = sc.qualita;
    assert.ok(Q && Q.punteggi && Q.penalita, "manca scenario.qualita");
    // il verde parte da obiettivo.qualita_min, il giallo da qualita.soglia_avviso
    const qmin = sc.obiettivo.qualita_min, sa = Q.soglia_avviso;
    assert.equal(ruoloQualita(sc, qmin), "ok"); assert.equal(ruoloQualita(sc, qmin - 1), "avviso");
    assert.equal(ruoloQualita(sc, sa), "avviso"); assert.equal(ruoloQualita(sc, sa - 1), "errore");
    const sposta = { ...sc, obiettivo: { ...sc.obiettivo, qualita_min: qmin + 5 } };
    assert.equal(ruoloQualita(sposta, qmin), "avviso", "il verde segue obiettivo.qualita_min");
    // le penalita' vengono dallo scenario: si cerca una valigia con «mancano esempi» e «rumore»
    const ids = sc.oggetti.map((o) => o.id);
    let sR = null;
    for (let k = 0; k < 1 << ids.length && !sR; k++) {
      const s = st({ oggetti: ids.filter((_, i) => (k >> i) & 1) });
      const d = calcola(sc, s).difetti;
      if (d.includes("rumore") && d.includes("mancano_esempi")) sR = s;
    }
    assert.ok(sR, "nessuna valigia con rumore e senza esempi");
    const c0 = calcola(sc, sR);
    const piu = { ...sc, qualita: { ...Q, penalita: { ...Q.penalita, mancano_esempi: Q.penalita.mancano_esempi + 3, rumore: Q.penalita.rumore + 7 } } };
    assert.equal(c0.qualita - calcola(piu, sR).qualita, Math.min(10, c0.qualita), "penalita' dallo scenario");
    const alta = { ...sc, qualita: { ...Q, soglia_penalita: Q.punteggi[c0.risposta] + 1 } };
    assert.equal(calcola(alta, sR).difetti.includes("rumore"), false, "soglia_penalita dallo scenario");
    // ogni risposta possibile ha il suo punteggio
    for (const k of Object.keys(T).filter((k) => k.startsWith("b_"))) assert.equal(typeof Q.punteggi[k.slice(2)], "number", k);
    const senza = (fn) => assert.throws(fn, /manca/);
    senza(() => ruoloQualita({ ...sc, obiettivo: { spazio_max: 60 } }, 50));
    senza(() => ruoloQualita({ ...sc, qualita: { ...Q, soglia_avviso: undefined } }, 50));
    senza(() => calcola({ ...sc, qualita: undefined }, sR));
    senza(() => calcola({ ...sc, qualita: { ...Q, soglia_penalita: undefined } }, sR));
    senza(() => calcola({ ...sc, obiettivo: { spazio_max: 60 } }, sR));
    const { rumore, ...pen } = Q.penalita;
    senza(() => calcola({ ...sc, qualita: { ...Q, penalita: pen } }, sR));
    const pun = { ...Q.punteggi }; delete pun[c0.risposta];
    senza(() => calcola({ ...sc, qualita: { ...Q, punteggi: pun } }, sR));
  });

  prova(`[${lingua}] valigia_contesto: il «Prova tu» non anticipa il risultato; stato iniziale vuoto`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.obiettivo, x.id);
      for (const k of Object.keys(T).filter((k) => /^(b_|r_|d_)/.test(k))) assert.ok(!x.prova.includes(T[k]), `${x.id}: ${k}`);
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale();
    assert.ok(q.blocchi.length === 0 && q.percento === 0 && q.qualita === null);
    for (const x of L.segmenti) {
      const c = calcola(sc, x.stato_animazione);
      for (const d of c.difetti) assert.ok(T[`d_${d}`], `difetto senza testo: ${d}`);
      assert.ok(T[`b_${c.risposta}`] && T[`r_${c.risposta}`], c.risposta);
    }
    assert.equal(formatta(sc, 48400), lingua === "it" ? "48.400" : "48,400");
  });

  prova(`[${lingua}] valigia_contesto: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
    const et = geometriaEtichette(sc);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    const LI = limiti();
    const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);
    for (const o of sc.oggetti) {
      for (const n of [o.nome, o.nome_turno2, o.ridotto && o.ridotto.nome].filter(Boolean)) {
        assert.ok(w(n, 14, { grassetto: true }) <= LI.nome.max, `scaffale: «${n}»`);
        assert.ok(w(n, 14, { grassetto: true }) <= LI.blocco.max, `blocco: «${n}»`);
      }
    }
    for (const k of Object.keys(T).filter((k) => k.startsWith("b_"))) assert.ok(kit.aCapoPx(T[k], 14, LI.bolla.max).length <= LI.bolla.righe, k);
    assert.ok(w(kit.riempi(T.piena, { p: 121, token: kit.riempi(T.token, { n: formatta(sc, 48400) }) }), 14, { grassetto: true }) <= LI.piena.max);
    for (const t of [sc.etichette.non_chiude, T.nota_riscritte]) assert.ok(kit.aCapoPx(t, 14, LI.nota.max - 16, { grassetto: true }).length <= LI.nota.righe, t);
    // la pila piu' alta (tutti gli oggetti pieni) resta sopra la bolla; lo scaffale finisce prima della bolla
    const somma = sc.oggetti.reduce((t, o) => t + o.dimensione, 0);
    assert.ok(yValigia(somma) <= GEO.bolla.y - 6, `pila ${yValigia(somma)}`);
    const ultima = righeScaffale(sc).at(-1);
    assert.ok(ultima.y + GEO.scaffale.h <= GEO.bolla.y - 4);
    assert.ok(GEO.scaffale.x + GEO.scaffale.w <= GEO.piena.x - 8 && GEO.qualita.x >= GEO.bolla.x + GEO.bolla.w + 8);
    // i blocchi con l'etichetta sono quelli abbastanza alti
    for (const o of sc.oggetti) {
      const q = riquadroBlocco({ inizio: 0, dimensione: o.dimensione });
      if (q.h >= ALTEZZA_ETICHETTA_BLOCCO) assert.ok(q.h >= 17);
    }
  });

  prova(`[${lingua}] valigia_contesto: voli dei gettoni dentro la scena`, () => {
    const dentro = (p) => p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h;
    const tutti = calcola(sc, st({ oggetti: TUTTI }));
    for (const b of tutti.blocchi) {
      const tr = kit.tracciato(segmentiVolo(sc, b.id, b));
      for (let k = 0; k <= 20; k++) assert.ok(dentro(tr.punto(k / 20)), b.id);
    }
  });
}
