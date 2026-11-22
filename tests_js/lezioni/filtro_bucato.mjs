// Prove della lezione PO2.2 "Il filtro bucato" (logica e geometria pure, entrambe le lingue).
import {
  righeRequisiti, riepilogoDipendenze, esitoDipendenze, classifica, eseguiTest, porte, percorsoPalla, percheBreve, percheRosso, regressioni, ciclo,
  giriTest, giudizioGiri, codiceDi, testoLancio, FORMATI, sceltaFormato, geometriaEtichette, riquadroEtichetta, riquadroPorta, riquadroCesto, limiti, conNumero,
} from "../../webapp/animazioni/filtro_bucato.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "filtro_bucato: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("filtro_bucato.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi, E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const prova_ = (id) => L.segmenti.find((x) => x.id === id).prova;
  const codici = [];
  for (const ordine of ["interested_prima", "not_prima"]) for (const confronto of ["contiene", "uguale"]) for (const normalizza of [false, true]) for (const pulisci of [false, true]) codici.push({ ordine, confronto, normalizza, pulisci });
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);

  prova(`[${lingua}] filtro_bucato: segmenti validi, stesse chiavi, comandi noti, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      for (const g of seg.stato_animazione.comandi) assert.ok(sc.gruppi_comandi.includes(g), `${seg.id}: comando ${g}`);
      if (seg.id !== "riassunto") { assert.ok(seg.prova, `${seg.id}: manca la prova`); assert.ok(seg.stato_animazione.comandi.length > 0, `${seg.id}: nessun comando`); }
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
    // gli id dei segmenti citati dalle domande esistenti restano
    for (const id of ["fissate", "chiave_finto", "difetto", "ordine", "ciclo"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
  });

  prova(`[${lingua}] filtro_bucato: i numeri del testo coincidono con i dati, l'esercizio 8 e' nominato`, () => {
    assert.equal(sc.requisiti.length, 10);
    assert.ok(narr("fissate").includes("10"));
    const inutili = sc.requisiti.filter((r) => r.uso === "inutile").map((r) => r.nome);
    assert.deepEqual(inutili, ["aiofiles", "jinja2", "requests"]);
    for (const n of inutili) assert.ok(narr("fissate").includes(n));
    assert.ok(narr("fissate").includes(sc.basi[0].immagine) && !sc.basi[0].supportata && sc.basi[1].supportata);
    assert.ok(narr("chiave_finto").includes(sc.temperatura));
    assert.ok(narr("ciclo").includes(sc.comando_test));
    assert.ok(narr("ciclo").includes(String(sc.esercizio.numero)));
    assert.equal(sc.casi.length, 8);
    assert.ok(narr("difetto").includes("19") && narr("difetto").includes("21"));
    assert.deepEqual(sc.righe_repo.filter((r) => r.colpa).map((r) => r.n), [19, 21]);
    // il codice mostrato e' solo quello vero del repo: nessuna riga con «Not Interested» controllato per primo
    const iInt = sc.righe_repo.findIndex((r) => r.codice.includes('"Interested" in'));
    const iNot = sc.righe_repo.findIndex((r) => r.codice.includes('"Not Interested" in'));
    assert.ok(iInt >= 0 && iNot > iInt, "il codice in ④ deve restare quello del repo (difetto incluso)");
  });

  prova(`[${lingua}] filtro_bucato: il «Prova tu» chiede e non dice il risultato`, () => {
    assert.ok(!/groq|interfaccia|interface/i.test(prova_("fissate")));
    assert.ok(!/8 su 8|8 of 8|verde|green|Interested»\s*(→|finisce|ends)/i.test(prova_("difetto")));
    for (const seg of L.segmenti.filter((x) => x.prova)) assert.ok(/[?]/.test(seg.prova), `${seg.id}: meglio una domanda`);
    for (const seg of L.segmenti.filter((x) => x.prova)) assert.ok(/(finestra|window) [1-4]/.test(seg.prova), `${seg.id}: cita le finestre per numero`);
  });

  prova(`[${lingua}] filtro_bucato: il classificatore del repo devia «Not Interested» al primo controllo; le correzioni corrette fanno 8 su 8`, () => {
    const repo = sc.codice_repo;
    const ni = classifica(sc, repo, sc.casi[0].risposta);
    assert.equal(ni.etichetta, sc.classi.interested);
    assert.equal(ni.porta, 1);
    const r0 = eseguiTest(sc, repo);
    assert.ok(r0.verdi < 8 && !r0.casi[0].verde);
    assert.equal(eseguiTest(sc, { ...repo, ordine: "not_prima", normalizza: true }).verdi, 8);
    assert.equal(eseguiTest(sc, { ...repo, confronto: "uguale", normalizza: true }).verdi, 8);
    assert.ok(eseguiTest(sc, { ...repo, ordine: "not_prima" }).verdi < 8, "senza normalizzare qualche caso resta rosso");
    // togliere la pulizia dei ``` rompe il caso recintato: regressione
    const buono = { codice: { ...repo, ordine: "not_prima", normalizza: true }, esiti: eseguiTest(sc, { ...repo, ordine: "not_prima", normalizza: true }) };
    const rotto = { codice: { ...repo, ordine: "not_prima", normalizza: true, pulisci: false }, esiti: eseguiTest(sc, { ...repo, ordine: "not_prima", normalizza: true, pulisci: false }) };
    assert.deepEqual(regressioni(buono, rotto).map((c) => c.id), ["not_interested_recintato"]);
    assert.equal(classifica(sc, repo, sc.casi.find((c) => c.id === "non_json").risposta).porta, 0);
    assert.equal(classifica(sc, repo, sc.casi.find((c) => c.id === "senza_classificazione").risposta).porta, 3);
  });

  prova(`[${lingua}] filtro_bucato: ciclo rosso → correzione → verde`, () => {
    const repo = sc.codice_repo;
    const giusto = { ...repo, ordine: "not_prima", normalizza: true };
    const l1 = { codice: repo, esiti: eseguiTest(sc, repo) };
    const l2 = { codice: giusto, esiti: eseguiTest(sc, giusto) };
    assert.deepEqual(ciclo([], repo, "not_interested"), { rosso: false, correzione: false, verde: false });
    assert.deepEqual(ciclo([l1], repo, "not_interested"), { rosso: true, correzione: false, verde: false });
    assert.deepEqual(ciclo([l1], giusto, "not_interested"), { rosso: true, correzione: true, verde: false });
    assert.deepEqual(ciclo([l1, l2], giusto, "not_interested"), { rosso: true, correzione: true, verde: true });
    assert.equal(testoLancio(sc, 1, { verdi: 1, totale: 8 }), kit.riempi(T.lancio_verdi_1, { n: 1, totale: 8 }));
    assert.ok(!/\b1 verdi\b|\b1 greens\b/.test(testoLancio(sc, 2, { verdi: 1, totale: 8 })));
  });

  prova(`[${lingua}] filtro_bucato: tre giri, modello vero variabile, finto stabile, senza chiave errore`, () => {
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "vero" }))), "variabili");
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "finto" }))), "stabili_rossi");
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "finto", ordine: "not_prima" }))), "stabili_verdi");
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "vero", chiave: "assente" }))), "errore");
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "finto", chiave: "assente" }))), "stabili_rossi", "al modello finto la chiave non serve");
  });

  prova(`[${lingua}] filtro_bucato: dipendenze oggi, fra sei mesi, fissate, pulite`, () => {
    assert.equal(riepilogoDipendenze(sc, st({ quando: "oggi" })).cambiate, 0);
    const poi = riepilogoDipendenze(sc, st({ quando: "sei_mesi" }));
    assert.ok(poi.cambiate > 0 && poi.rotte.length === 1);
    assert.equal(riepilogoDipendenze(sc, st({ quando: "sei_mesi", fissate: true })).cambiate, 0);
    assert.equal(riepilogoDipendenze(sc, st({ pulite: true })).righe, 7);
    assert.equal(esitoDipendenze(sc, st({ quando: "sei_mesi" })).classe, "male");
    assert.equal(esitoDipendenze(sc, st({ quando: "sei_mesi", fissate: true, pulite: true, base: "supportata" })).classe, "ok");
    assert.ok(righeRequisiti(sc, st({ pulite: true })).filter((r) => r.tolta).every((r) => r.uso === "inutile"));
    assert.equal(conNumero(T, "righe_n", { n: 1 }), T.righe_n_1);
  });

  prova(`[${lingua}] filtro_bucato: il formato scelto rende il testo almeno di 13 px reali nelle zone tipiche`, () => {
    assert.equal(sceltaFormato(611, 380), "compatto");
    assert.equal(sceltaFormato(804, 600), "alto");
    for (const [w, hz] of [[560, 380], [611, 380], [611, 479], [714, 560], [804, 560], [804, 600], [788, 780], [1000, 680]]) {
      const vb = FORMATI[sceltaFormato(w, hz)].vb;
      assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, vb) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
    }
  });

  const stati = [st({}), st({ fissate: true, quando: "sei_mesi", base: "supportata" }), st({ pulite: true, quando: "sei_mesi" })];
  for (const formato of Object.keys(FORMATI)) for (const vista of ["dipendenze", "ambiente", "filtro"]) prova(`[${lingua}] filtro_bucato (${formato}, ${vista}): testo >= ${kit.TIPO.min_viewbox} unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const VB = FORMATI[formato].vb;
    const varianti = vista === "filtro" ? codici.map((c) => st({ ...c })) : stati;
    for (const s of varianti) {
      const riq = geometriaEtichette(sc, kit, vista, formato, s).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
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

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] filtro_bucato (${formato}): testi dinamici al loro posto (display, piede, posti, giri) e palle dentro la scena`, () => {
    const LM = limiti(formato);
    const VB = FORMATI[formato].vb;
    const dentro = (testo, zona, o = {}) => assert.ok(zona.x0 + W(testo, 14, o) <= zona.x1, `«${testo}» non sta in ${zona.x0}-${zona.x1}`);
    dentro(kit.riempi(E.risposta_n, { n: 8, totale: 8 }), LM.display_sinistra, { grassetto: true });
    for (const c of sc.casi) {
      dentro(c.etichetta, LM.display_etichetta, { mono: true });
      dentro(kit.riempi(E.atteso, { x: c.atteso }), LM.display_atteso);
    }
    for (const k of ["perche_contiene", "perche_scrittura", "perche_json"]) dentro(T[k], LM.display_perche, { grassetto: true });
    for (const c of sc.casi) dentro(kit.riempi(T.perche_altro, { atteso: c.atteso }), LM.display_perche, { grassetto: true });
    dentro(E.in_attesa, LM.display_largo, { grassetto: true });
    dentro(testoLancio(sc, 12, { verdi: 8, totale: 8 }), LM.display_largo, { grassetto: true });
    for (const r of sc.requisiti.filter((x) => x.rompe)) assert.ok(W(kit.riempi(T.nota_rompe, { nome: r.nome, versione: r.poi }), 14, { grassetto: true }) <= LM.nota_piede.max, r.nome);
    assert.ok(W(E.illustrative, 14) <= LM.nota_piede.max);
    for (const b of sc.basi) for (const n of [E.base_ok_breve, E.base_vecchia_breve]) assert.ok(W(b.immagine, 14, { mono: true, grassetto: true }) + 12 + W(n, 14, { grassetto: true }) <= LM.base_piede.max, `${b.immagine} + ${n}`);
    for (const k of ["repo", "ambiente", "assente"]) assert.ok(W(T[`breve_${k}`], 14, { grassetto: true }) <= LM.breve_posto.max, k);
    for (const v of [...sc.giri_modello_vero, ...Object.values(sc.classi), "—"]) assert.ok(W(v, 14, { mono: true }) <= LM.bolla.max, v);
    for (const k of ["verde", "rosso", "giro_errore"]) assert.ok(W(T[k], 14, { grassetto: true }) <= LM.luce.max, k);
    for (const k of ["sì", "no"]) assert.ok(W(T[k], 14, { grassetto: true }) <= LM.badge.max, k);
    for (const codice of codici) for (const caso of sc.casi) for (const posto of [0, 7]) {
      const p = percorsoPalla(sc, codice, caso, formato, posto);
      for (const seg of [...p.discesa, ...p.cavo]) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 16; k++) { const q = tr.punto(k / 16); assert.ok(q.x >= 10 && q.x <= VB.w - 10 && q.y >= 10 && q.y <= VB.h - 10, `${caso.id}: palla fuori`); } }
      const cesto = riquadroCesto(p.cesto, formato);
      assert.ok(p.arrivo.x + 10 <= cesto.x + cesto.w - 4 && p.arrivo.y + 10 <= cesto.y + cesto.h, `${caso.id}: palla fuori dal cesto`);
      assert.equal(porte(sc, codice)[p.porta].cesto, sc.ordine_cesti[p.cesto], `${caso.id}: la porta porta al suo cesto`);
    }
    // i cesti e le porte non si toccano e non escono
    for (let i = 0; i < 4; i++) { const pr = riquadroPorta(i, formato), c = riquadroCesto(i, formato); assert.ok(pr.x + pr.w < c.x && c.y + c.h <= VB.h - 4); }
  });

  prova(`[${lingua}] filtro_bucato: nessun segnaposto aperto, nessun testo vuoto, frasi d'esito complete`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(E);
    for (const t of testi) assert.ok(t.trim().length > 0);
    for (const c of codici) for (const caso of eseguiTest(sc, c).casi.filter((x) => !x.verde)) assert.ok(!/\{\w+\}|undefined|NaN/.test(percheRosso(sc, caso)));
    for (const s of [st({}), st({ quando: "sei_mesi" }), st({ fissate: true, pulite: true, base: "supportata" })]) for (const r of esitoDipendenze(sc, s).righe) assert.ok(r.testo && !/\{\w+\}/.test(r.testo), r.testo);
  });
}
