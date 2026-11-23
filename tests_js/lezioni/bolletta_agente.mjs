// Prove della lezione P8.5 "Costi, latenza e scelta di modello e fornitore" (logica pura e geometria, IT ed EN).
import { bolletta, partenza, qualita, giri, falsoRisparmio, tokenIngressoEffettivi, statoCache, quoteChiamata, ruoliChiamate, esitoMese, verifica, plurale, FORMATI, limiti, geometriaEtichette, riquadroEtichetta, segmentiChiamata, posSegno, maxTotale, boxSlot, boxStazione, boxBarraBolletta, tracciatoBinario, tracciatoErrore, tracciatoCache, tracciatoGettone, posGettone, boxCassetto } from "../../webapp/animazioni/bolletta_agente.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "bolletta_agente: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("bolletta_agente.json"), lingua);
  const sc = L.scenario, T = sc.testi;
  const F = FORMATI.unico, VB = F.vb;
  const numero = (x, c = 0) => x.toLocaleString(lingua, { minimumFractionDigits: c, maximumFractionDigits: c });
  const fmt = { numero, euro: (x, c = 0) => T.euro.replace("{n}", numero(x, c)) };
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const banda2 = (t) => kit.aCapoPx(t, 14, limiti().banda.max).length <= 2;
  const PGM = { classifica: "piccolo", email: "medio", offerta: "grande" };

  prova(`[${lingua}] bolletta_agente: passi in ordine, stesse chiavi, riassunto in 3 frasi, id citati dalle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.equal(s.stato_animazione.passo, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C77", "C78"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const id of ["cache", "ruoli"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
    assert.deepEqual(Object.fromEntries(Object.keys(sc.riferimento).map((k) => [k, base[k]])), sc.riferimento, "il primo passo parte dal riferimento");
  });

  prova(`[${lingua}] bolletta_agente: i rapporti citati nel testo coincidono con i dati (prezzi illustrativi)`, () => {
    const testo = JSON.stringify(L.segmenti);
    for (const m of sc.modelli) assert.equal(m.euro_uscita, 5 * m.euro_ingresso, m.id);
    const rapporto = sc.modelli.at(-1).euro_ingresso / sc.modelli[0].euro_ingresso;
    assert.ok(testo.includes(String(rapporto)) && testo.includes("5"), "60 volte e 5 volte nel testo");
    assert.equal(sc.cache.rapporto_prezzo, 0.1);
    assert.ok(new RegExp(`\\b${sc.chiamate_necessarie}\\b`).test(L.segmenti.find((x) => x.id === "giri").narrazione.join(" ")));
    assert.ok(/illustrativ|illustration/i.test(T.nota_prezzi));
  });

  prova(`[${lingua}] bolletta_agente: costo = chiamate x token x prezzo x volume, attesa cresce col modello`, () => {
    const b = bolletta(sc, base), m = sc.modelli.find((x) => x.id === base.modello_unico);
    const atteso = base.volume * base.chiamate * (base.token * m.euro_ingresso + sc.token_uscita * m.euro_uscita) / 1e6;
    assert.ok(Math.abs(b.modello - atteso) < 1e-6);
    assert.ok(Math.abs(bolletta(sc, st({ volume: base.volume * 2 })).modello - 2 * atteso) < 1e-6);
    const sec = sc.modelli.map((x) => bolletta(sc, st({ modello_unico: x.id })).secondi);
    assert.ok(sec[0] < sec[1] && sec[1] < sec[2]);
    assert.ok(bolletta(sc, st({ modello_unico: "grande" })).totale > b.totale, "il grande per tutto costa di più");
  });

  prova(`[${lingua}] bolletta_agente: la cache risparmia, la data in testa la annulla, la qualità non cambia`, () => {
    const senza = bolletta(sc, base), con = bolletta(sc, st({ cache: true })), persa = bolletta(sc, st({ cache: true, data_in_testa: true }));
    assert.ok(con.modello < senza.modello && con.risparmio_cache > 0);
    assert.ok(Math.abs(persa.modello - senza.modello) < 1e-9 && persa.risparmio_cache === 0);
    assert.deepEqual(con.ruoli.map((r) => r.qualita), senza.ruoli.map((r) => r.qualita));
    assert.equal(statoCache(st({ cache: true })), "trovata"); assert.equal(statoCache(st({ cache: true, data_in_testa: true })), "persa"); assert.equal(statoCache(base), "spenta");
    assert.ok(tokenIngressoEffettivi(sc, st({ cache: true })) < base.token);
    const q = quoteChiamata(sc, st({ cache: true }));
    assert.ok(Math.abs(q.ripetuta - q.ripetuta_piena * sc.cache.rapporto_prezzo) < 1e-9);
    const q0 = quoteChiamata(sc, base);
    assert.ok(Math.abs(q0.ripetuta + q0.scheda + q0.risposta - 1) < 1e-9);
  });

  prova(`[${lingua}] bolletta_agente: il modello giusto per ruolo batte il grande ovunque; il piccolo sull'offerta è falso risparmio`, () => {
    const ruoli = st({ modalita: "ruoli", cache: true });
    const grande = bolletta(sc, { ...ruoli, modelli_ruolo: { classifica: "grande", email: "grande", offerta: "grande" } });
    const giusto = bolletta(sc, { ...ruoli, modelli_ruolo: PGM });
    assert.ok(giusto.totale < grande.totale);
    const pClass = { ...ruoli, modelli_ruolo: { classifica: "piccolo", email: "grande", offerta: "grande" } };
    assert.ok(!bolletta(sc, pClass).ruoli[0].sotto_soglia && bolletta(sc, pClass).totale < grande.totale);
    const pOff = { ...ruoli, modelli_ruolo: { classifica: "piccolo", email: "grande", offerta: "piccolo" } };
    assert.ok(bolletta(sc, pOff).ruoli[2].sotto_soglia && bolletta(sc, pOff).totale > bolletta(sc, pClass).totale);
    const tuttoPiccolo = st({ modello_unico: "piccolo" });
    assert.ok(falsoRisparmio(sc, tuttoPiccolo), "il piccolo ovunque deve essere un falso risparmio");
    assert.equal(esitoMese(sc, tuttoPiccolo, fmt).ruolo, "errore");
  });

  prova(`[${lingua}] bolletta_agente: meno giri risparmia, troppo pochi costa; la fila delle chiamate è divisa fra i ruoli`, () => {
    const g = st({ modalita: "ruoli", cache: true, modelli_ruolo: PGM, passo: "giri" });
    const otto = bolletta(sc, g), quattro = bolletta(sc, { ...g, chiamate: 4 }), due = bolletta(sc, { ...g, chiamate: 2 });
    assert.ok(quattro.totale < otto.totale);
    assert.ok(due.rilavorazioni > quattro.rilavorazioni && due.totale > quattro.totale);
    assert.equal(giri(sc, g).tipo, "vuoto"); assert.equal(giri(sc, { ...g, chiamate: 2 }).tipo, "pochi"); assert.equal(giri(sc, { ...g, chiamate: 4 }).tipo, "giusti");
    assert.ok(qualita(sc, { ...g, chiamate: 2 }, "classifica") < qualita(sc, g, "classifica"));
    for (let n = sc.chiamate.min; n <= sc.chiamate.max; n++) {
      const r = ruoliChiamate(sc, n);
      assert.equal(r.length, n);
      if (n >= sc.ruoli.length) assert.deepEqual([...new Set(r)], sc.ruoli.map((x) => x.id), `n=${n}`);
    }
    for (const k of ["a_vuoto", "mancano", "errori_breve", "breve_vuoto", "giri_vuoto", "giri_pochi", "errori_ruolo"]) assert.equal(plurale(T, k, 1, { totale: "x", errore: "x" }), T[`${k}_1`].replace("{totale}", "x").replace("{errore}", "x"), `${k}: variante singolare`);
  });

  prova(`[${lingua}] bolletta_agente: le frasi della banda stanno in 2 righe, in ogni combinazione`, () => {
    for (const passo of ["conto", "cache", "ruoli", "giri", "riassunto"]) for (const cache of [false, true]) for (const data of [false, true])
      for (const n of [1, 2, 3, 4, 5, 8, 12]) for (const m of ["piccolo", "medio", "grande"]) {
        const e = esitoMese(sc, st({ passo, cache, data_in_testa: data, chiamate: n, modello_unico: m, volume: sc.volume.max, token: sc.token.max }), fmt);
        assert.ok(banda2(e.breve) && pulito(e.breve), e.breve);
      }
    for (const t of [T.attesa, T.attesa_decidi]) assert.ok(banda2(t), t);
  });

  prova(`[${lingua}] bolletta_agente: «Decidi tu» non si indovina con una risposta fissa, con l'ordine né con un ciclo`, () => {
    const K = sc.casi, R = sc.risposte_gioco.map((r) => r.id);
    assert.equal(verifica(sc, Object.fromEntries(K.map((c) => [c.id, c.migliore]))).giuste, K.length);
    for (const r of R) { const n = verifica(sc, Object.fromEntries(K.map((c) => [c.id, r]))).giuste; assert.ok(n <= K.length / 2, `sempre «${r}» fa ${n}`); }
    for (let k = 0; k < 3; k++) for (const verso of [1, -1]) {
      const n = verifica(sc, Object.fromEntries(K.map((c, i) => [c.id, R[(((k + verso * i) % 3) + 3) % 3]]))).giuste;
      assert.ok(n <= 3, `il ciclo ${k}/${verso} fa ${n}`);
    }
    for (const r of verifica(sc, {}).righe) assert.ok(pulito(r.testo));
  });

  prova(`[${lingua}] bolletta_agente: prove con la finestra e senza esito anticipato`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/sale|scende|crolla|sparisc|resta verde|diventa|goes up|goes down|collaps|disappear|stays green|turns/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] bolletta_agente: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit, fmt);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= F.banda.y, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    const insieme = (a, c) => a.vista === c.vista && !(a.alt && a.alt === c.alt && a.gruppo !== c.gruppo);
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (!insieme(riq[i].e, riq[j].e)) continue;
      const A = riq[i].b, B = riq[j].b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    for (const c of sc.casi) assert.ok(kit.aCapoPx(c.breve, 14, limiti().carta.max).length <= limiti().carta.righe, c.breve);
    // forme dentro i loro riquadri: posti della fila, barra della chiamata, barre della bolletta, stazioni
    assert.ok(boxSlot(F.max_slot - 1).x + F.slot.w <= F.chiamate.x + F.chiamate.w - 4 && F.max_slot >= sc.chiamate.max);
    for (const c of [{ cache: false }, { cache: true }, { token: sc.token.min }, { token: sc.token.max }]) {
      const g = segmentiChiamata(sc, st(c));
      assert.ok(Math.abs(g.risposta.x + g.risposta.w - (F.barra.x + (c.cache ? F.barra.w - (g.fantasma.w - g.ripetuta.w) : F.barra.w))) < 1e-6);
    }
    assert.ok(F.barra.x + F.barra.w <= F.pacchetto.x + F.pacchetto.w - 4 && F.data.x + F.data.w <= F.barra.x);
    for (const k of [0, 1]) { const b = boxBarraBolletta(k); assert.ok(b.x + b.w <= F.bolletta.x + F.bolletta.w - 4); }
    assert.ok(boxStazione(2).x + F.stazione.w <= F.bolletta.x - 4);
    assert.ok(maxTotale(sc) > 0);
    for (let n = sc.chiamate.min; n <= sc.chiamate.max; n++) if (giri(sc, { chiamate: n }).tipo !== "giusti") assert.ok(posSegno(sc, n).y < F.chiamate.y + F.chiamate.h);
  });

  prova(`[${lingua}] bolletta_agente: binario, errori, cache e gettoni dentro la scena`, () => {
    const segs = [tracciatoCache()];
    for (let k = 0; k < 4; k++) segs.push(tracciatoBinario(k, k + 1));
    for (let k = 0; k < 3; k++) segs.push(tracciatoErrore(k));
    sc.casi.forEach((_, k) => sc.risposte_gioco.forEach((_, j) => { for (let i = 0; i < sc.casi.length; i++) segs.push(tracciatoGettone(k, j, i)); }));
    for (let j = 0; j < sc.risposte_gioco.length; j++) { const q = posGettone(j, sc.casi.length - 1), c = boxCassetto(j); assert.ok(q.x + 12 <= c.x + c.w - 4 && q.y + 12 <= c.y + c.h - 4 && q.y - 12 >= c.y + 34, "gettoni nel cassetto"); }
    for (const sg of segs) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= F.banda.y, JSON.stringify(q)); } }
  });
}
