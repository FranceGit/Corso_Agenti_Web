// Prove della lezione P7.3 "Il set di valutazione e i test di regressione" (logica pura e geometria, entrambe le lingue).
import { postoEtichettaRegressione, caso, casiNelSet, versione, agenteDel, esitoCaso, rilancio, copertura, verifica, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, postoCasella, riquadroSituazione } from "../../webapp/animazioni/griglia_test.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "griglia_test: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("griglia_test.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("regressione").stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const tutti = [...sc.casi, sc.caso_produzione];
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const sovrapposti = (A, B) => A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1;
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });

  prova(`[${lingua}] griglia_test: passi in ordine, stesse chiavi, riassunto in 3 frasi, concetti della pillola`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C63", "C64"].includes(c), `${s.id}: concetto ${c} fuori dalla pillola`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["set", "famiglie", "regressione", "produzione", "decidi"]);
    for (const id of ["famiglie", "regressione"]) assert.ok(seg(id), `passo ${id} citato dalle domande`);
  });

  prova(`[${lingua}] griglia_test: famiglie, agente fragile e copertura`, () => {
    const soli = st({ passo: "famiglie", limite: false, avversari: false, modifica: false });
    assert.deepEqual(copertura(sc, soli), { tipico: 10, limite: 0, avversario: 0 });
    assert.equal(agenteDel(soli), "fragile");
    assert.equal(rilancio(sc, soli).rossi, 0, "con i soli casi tipici l'agente fragile passa tutto");
    const pieno = { ...soli, limite: true, avversari: true };
    assert.ok(rilancio(sc, pieno).rossi >= 2, "i casi limite e avversari scoprono l'agente fragile");
    for (const id of sc.fragile) assert.notEqual(caso(sc, id).famiglia, "tipico");
    assert.ok(rilancio(sc, { ...soli, limite: true }).rossi > 0 && rilancio(sc, { ...soli, avversari: true }).rossi > 0, "ogni famiglia da sola scopre qualcosa");
  });

  prova(`[${lingua}] griglia_test: la regressione si vede con il set completo, non con quello povero`, () => {
    const r = rilancio(sc, st({}));
    assert.equal(r.regressioni, 3);
    assert.equal(r.tot, 18);
    assert.ok(r.casi.filter((x) => x.esito === "regressione").every((x) => caso(sc, x.id).famiglia === "limite"));
    for (const x of r.casi.filter((y) => y.esito === "regressione")) assert.ok(caso(sc, x.id).effettivo, `${x.id}: manca l'ottenuto`);
    const povero = rilancio(sc, st({ set: "povero" }));
    assert.equal(povero.rossi, 0);
    assert.equal(povero.tot, 10);
    assert.equal(rilancio(sc, st({ modifica: false, passo: "set" })).rossi, 0, "con le istruzioni in uso tutto verde");
  });

  prova(`[${lingua}] griglia_test: il caso della produzione entra nel set e lo fa salire di versione`, () => {
    const prima = st({ passo: "produzione", modifica: false, produzione: false });
    const dopo = { ...prima, produzione: true };
    assert.equal(casiNelSet(sc, dopo).length, casiNelSet(sc, prima).length + 1);
    assert.equal(versione(sc, dopo), versione(sc, prima) + 1);
    assert.equal(rilancio(sc, prima).rossi, 0);
    assert.equal(esitoCaso(sc, dopo, sc.caso_produzione), "ko", "il nuovo caso è rosso: l'agente sbaglia ancora");
    assert.equal(seg("produzione").stato_animazione.produzione, false);
  });

  prova(`[${lingua}] griglia_test: Decidi tu coerente e senza sequenze indovinabili`, () => {
    const giuste = Object.fromEntries(sc.situazioni.map((q) => [q.id, q.migliore]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, sc.ordine_situazioni.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    const A = sc.azioni.map((a) => a.id);
    for (const a of A) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.ordine_situazioni.map((id) => [id, a])) })).giuste <= 2, `costante ${a}`);
    for (let k = 0; k < A.length; k++) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.ordine_situazioni.map((id, i) => [id, A[(i + k) % A.length]])) })).giuste <= 2, `ordine spostato di ${k}`);
    assert.ok(verifica(sc, st({ scelte: { s4: "non_serve" } })).sintesi.includes("1"));
    for (const r of verifica(sc, st({ scelte: { s1: "non_serve" } })).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] griglia_test: testi completi, prove con la finestra e senza esito anticipato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova || ""])); raccogli(sc);
    for (const t of testi.filter(Boolean)) assert.ok(!/\bundefined\b|\bNaN\b|\bnull\b/.test(t), t);
    assert.ok(!/#[0-9a-f]{6}/i.test(JSON.stringify(sc)), "colori esadecimali nello scenario");
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: la prova non cita la finestra`);
      assert.ok(!/ross[aoie]|\bred\b|tre caselle|three boxes|sale di versione|moves up a version/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] griglia_test: ogni frase della banda sta in ${limiti().banda.righe} righe`, () => {
    const Lb = limiti().banda;
    const righe = (t) => kit.aCapoPx(t, Lb.px, Lb.max).length;
    const frasi = [E.banda_set, E.banda_famiglie, E.banda_regressione, E.banda_produzione, E.banda_produzione_dentro, E.banda_decidi, T.povero_cieco, T.set_povero_scelto, T.pollice, T.produzione_rossa,
      T.tutto_verde.replace("{tot}", 19), T.fragile_promosso.replace("{tot}", 10), T.fragile_scoperto.replace("{n}", 3).replace("{tot}", 18), T.regressioni.replace("{n}", 3).replace("{verdi}", 15).replace("{tot}", 18),
      T.regressioni_1.replace("{verdi}", 17).replace("{tot}", 18), T.versione_su.replace("{v}", 4), T.ver_tutto_giusto, verifica(sc, st({ scelte: {} })).sintesi];
    for (const a of ["in_uso", "fragile", "modificato"]) frasi.push(T.parte_rilancio.replace("{tot}", 19).replace("{agente}", E[`agente_${a}`]));
    for (const f of sc.famiglie) frasi.push(T.entrano.replace("{n}", 4).replace("{famiglia}", f.nome), T.escono.replace("{famiglia}", f.nome));
    for (const f of frasi) { assert.ok(pulito(f), f); assert.ok(righe(f) <= Lb.righe, `banda: «${f}»`); }
  });

  prova(`[${lingua}] griglia_test: etichette >= ${kit.TIPO.min_viewbox} unità, caselle nella griglia, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= F.scheda.y - 2, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x + 3 && b.x1 <= e.riquadro.x + e.riquadro.w - 3, `«${e.testo}» esce dalla casella`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.alt && a.e.alt === c.e.alt && a.e.gruppo !== c.e.gruppo) continue;
      assert.ok(!sovrapposti(a.b, c.b), `«${a.e.testo}» tocca «${c.e.testo}»`);
    }
    // le caselle non si toccano, stanno sopra le istruzioni e dentro la scena
    const caselle = tutti.map((c) => ({ id: c.id, b: box(postoCasella(sc, c.id)) }));
    for (let i = 0; i < caselle.length; i++) {
      const b = caselle[i].b;
      assert.ok(b.x0 >= 8 && b.x1 <= VB.w - 8 && b.y1 + 12 <= F.istruzioni.y, caselle[i].id);
      for (let j = i + 1; j < caselle.length; j++) assert.ok(!sovrapposti(b, caselle[j].b), `${caselle[i].id} / ${caselle[j].id}`);
    }
    // l'etichetta comune delle regressioni sta sotto le caselle, nella scena, sopra la scheda e lontana dalle istruzioni
    const regr = rilancio(sc, st({})).casi.filter((x) => x.esito === "regressione").map((x) => x.id);
    const et1 = postoEtichettaRegressione(sc, regr, kit, E.regressioni_n);
    const be = box(et1);
    assert.ok(be.x0 >= 8 && be.x1 <= VB.w - 8 && be.y1 <= F.scheda.y - 4, "etichetta delle regressioni fuori posto");
    for (const c of casiNelSet(sc, st({}))) assert.ok(!sovrapposti(be, box(postoCasella(sc, c.id))), `etichetta delle regressioni su ${c.id}`);
    const wv2 = kit.larghezzaStimata(E.istruzioni_v2, 14, { grassetto: true }) + 24;
    assert.ok(!sovrapposti(be, { x0: F.istruzioni.x, x1: F.istruzioni.x + wv2, y0: F.istruzioni.y, y1: F.istruzioni.y + F.istruzioni.h }), "etichetta sulle istruzioni");
    // famiglie: il contatore non tocca la famiglia accanto
    const fam = sc.famiglie.map((f) => ({ id: f.id, x0: F.famiglie[f.id].x, x1: F.famiglie[f.id].x + kit.larghezzaStimata(T.famiglia_n.replace("{famiglia}", f.nome).replace("{n}", 10), 14, { grassetto: true }) }));
    for (let i = 1; i < fam.length; i++) assert.ok(fam[i - 1].x1 + 6 <= fam[i].x0, `${fam[i - 1].id} tocca ${fam[i].id}`);
    assert.ok(fam.at(-1).x1 <= VB.w - 6);
    // istruzioni v2 non escono
    assert.ok(F.istruzioni.x + kit.larghezzaStimata(E.istruzioni_v2, 14, { grassetto: true }) + 24 <= VB.w - 8);
  });

  prova(`[${lingua}] griglia_test: scheda del caso, scheda della produzione e situazioni nei loro spazi`, () => {
    const Ls = limiti().scheda;
    for (const c of tutti) {
      assert.ok(kit.larghezzaStimata(`${c.codice} · ${c.nome}`, 15, { grassetto: true }) <= Ls.max, c.nome);
      assert.ok(kit.larghezzaStimata(`${E.atteso}: ${c.breve_atteso}`, 14) <= Ls.max, `atteso di ${c.id}: «${c.breve_atteso}»`);
      if (c.breve_effettivo) assert.ok(kit.larghezzaStimata(`${E.ottenuto}: ${c.breve_effettivo}`, 14) <= Ls.max, `ottenuto di ${c.id}`);
    }
    assert.ok(F.scheda.y + 22 + 2 * 22 + 6 <= F.scheda.y + F.scheda.h, "tre righe nella scheda");
    assert.ok(kit.larghezzaStimata(E.dalla_produzione, 15, { grassetto: true }) <= F.scheda.w - 84);
    assert.ok(kit.aCapoPx(sc.caso_produzione.effettivo, 14, F.scheda.w - 84).length <= 1, "testo della scheda della produzione");
    assert.ok(F.scheda.y + F.scheda.h <= F.banda.y - 4);
    sc.ordine_situazioni.forEach((id, i) => {
      const q = sc.situazioni.find((x) => x.id === id);
      assert.ok(kit.aCapoPx(q.testo, 14, limiti().situazione.max).length <= limiti().situazione.righe, q.testo);
      assert.ok(riquadroSituazione(i).y + F.situazione.h <= F.banda.y - 4, `situazione ${i}`);
    });
    for (const a of sc.azioni) assert.ok(kit.larghezzaStimata(a.breve, 14, { grassetto: true }) <= F.situazione.pillola_w - 12, a.breve);
  });
}
