// Prove della lezione P8.1 "Dal prototipo alla produzione: l'ultimo miglio" (logica pura e geometria, IT ed EN).
import { esitoScudo, esitoAmbiente, esitoCancello, esitoVersioni, versioniInProduzione, valutaGioco, FORMATI, limiti, geometriaEtichette, riquadroEtichetta, tracciatoMinaccia, tracciatoEmail, tracciatoChiaveCondivisa, tracciatoCarta, postoSegnale, boxStazione, boxVersione, boxGuasto, centroPallino } from "../../webapp/animazioni/prototipo_produzione.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "prototipo_produzione: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("prototipo_produzione.json"), lingua);
  const sc = L.scenario, T = sc.testi;
  const F = FORMATI.unico, VB = F.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const banda2 = (t) => kit.aCapoPx(t, 14, limiti().banda.max).length <= 2;

  prova(`[${lingua}] prototipo_produzione: la narrazione nomina il posto delle chiavi vere con la parola della scena`, () => {
    const prod = sc.ambienti.find((a) => a.id === "produzione");
    const parola = lingua === "it" ? "cassaforte" : "vault";
    assert.ok(prod.chiavi.includes(parola), "la scena usa la parola");
    const testo = L.segmenti.find((x) => x.id === "ambienti").narrazione.join(" ");
    assert.ok(testo.includes(parola), `la narrazione del passo «ambienti» non dice «${parola}»`);
  });

  prova(`[${lingua}] prototipo_produzione: passi in ordine, stesse chiavi, riassunto in 3 frasi, id citati dalle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.equal(s.stato_animazione.passo, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C69", "C70"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const id of ["ambienti", "versioni"]) assert.ok(L.segmenti.some((x) => x.id === id), `passo ${id} citato dalle domande`);
  });

  prova(`[${lingua}] prototipo_produzione: ogni protezione spenta fa passare la sua richiesta, tutte accese nessun guasto`, () => {
    assert.equal(esitoScudo(sc, base).guasti, 0);
    for (const p of sc.protezioni) {
      const e = esitoScudo(sc, st({ protezioni: { ...base.protezioni, [p.id]: false } }));
      assert.equal(e.guasti, 1);
      assert.equal(e.righe.find((r) => !r.fermata).id, p.id);
      assert.ok(pulito(e.breve) && banda2(e.breve));
      for (const r of e.righe) assert.ok(pulito(r.testo) && banda2(r.testo), r.testo);
    }
    const tutte = esitoScudo(sc, st({ protezioni: Object.fromEntries(sc.protezioni.map((p) => [p.id, false])) }));
    assert.equal(tutte.guasti, sc.protezioni.length);
    assert.ok(banda2(tutte.breve) && banda2(T.fonte_quota) && banda2(T.attesa_scudo));
  });

  prova(`[${lingua}] prototipo_produzione: chiavi proprie restano nell'ambiente, chiavi condivise portano ai clienti veri`, () => {
    for (const a of sc.ambienti) {
      const proprie = esitoAmbiente(sc, st({ ambiente: a.id }));
      const cond = esitoAmbiente(sc, st({ ambiente: a.id, chiavi_condivise: true }));
      if (a.id === sc.ambiente_reale) { assert.equal(proprie.clienti, sc.clienti_illustrativi); assert.equal(proprie.ruolo, "avviso"); }
      else { assert.equal(proprie.clienti, 0); assert.equal(proprie.destinazione, a.id); assert.equal(cond.destinazione, sc.ambiente_reale); assert.equal(cond.ruolo, "errore"); }
      for (const e of [proprie, cond]) assert.ok(pulito(e.testo) && banda2(e.testo), e.testo);
    }
  });

  prova(`[${lingua}] prototipo_produzione: il cancello firma, si chiude o viene saltato; il rollback torna alla versione nota`, () => {
    assert.equal(esitoCancello(sc, st({ modifica: "buona" })).stato, "firmato");
    const chiuso = esitoCancello(sc, st({ modifica: "regressione" }));
    assert.equal(chiuso.stato, "chiuso"); assert.equal(chiuso.rossi, sc.modifiche.regressione.casi_rossi); assert.ok(!chiuso.passa);
    const saltato = esitoCancello(sc, st({ modifica: "regressione", salta_cancello: true }));
    assert.equal(saltato.stato, "saltato"); assert.ok(saltato.passa && !saltato.clienti_ok);
    for (const c of [chiuso, saltato, esitoCancello(sc, st({ modifica: "buona" }))]) assert.ok(pulito(c.sintesi) && pulito(c.breve) && banda2(c.breve), c.breve);
    const prima = esitoVersioni(sc, st({ passo: "versioni", modifica: "regressione", salta_cancello: true }));
    const dopo = esitoVersioni(sc, st({ passo: "versioni", modifica: "regressione", salta_cancello: true, annullato: true }));
    const cambiate = sc.versioni.filter((v) => v.nuova !== v.stabile);
    assert.ok(cambiate.length >= 1 && !prima.clienti_ok && dopo.clienti_ok);
    for (const v of sc.versioni) { assert.equal(prima.ver[v.id], v.nuova); assert.equal(dopo.ver[v.id], v.stabile); }
    assert.deepEqual(versioniInProduzione(sc, false, false), Object.fromEntries(sc.versioni.map((v) => [v.id, v.stabile])));
    for (const e of [prima, dopo]) assert.ok(banda2(e.breve) && pulito(e.insieme), e.breve);
    for (const t of [T.attesa_cancello, T.in_prova, T.in_staging, T.attesa_amb, T.attesa_decidi, T.attesa_versioni]) assert.ok(banda2(t), t);
  });

  prova(`[${lingua}] prototipo_produzione: «Decidi tu» non si indovina con una risposta fissa né con l'ordine dell'elenco`, () => {
    const G = sc.gioco;
    assert.equal(valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, g.migliore]))).giuste, G.length);
    const posizioni = G.map((g) => g.opzioni.findIndex((o) => o.id === g.migliore));
    assert.ok(new Set(posizioni).size >= 3, `la migliore sta troppo spesso nello stesso posto: ${posizioni}`);
    const massimo = Math.max(...G.map((g) => g.opzioni.length));
    for (let k = 0; k < massimo; k++) {
      const fissa = valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, g.opzioni[Math.min(k, g.opzioni.length - 1)].id]))).giuste;
      assert.ok(fissa <= G.length / 2, `rispondere sempre la ${k + 1}ª fa ${fissa} punti`);
    }
    const vuoto = valutaGioco(sc, {});
    assert.equal(vuoto.giuste, 0);
    for (const r of vuoto.righe) assert.ok(pulito(r.testo));
    assert.ok(banda2(vuoto.testo));
  });

  prova(`[${lingua}] prototipo_produzione: prove con la finestra e senza esito anticipato`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/\b3 prove|3 tests|resta chius|stays closed|1\.?240|clienti veri ricev|tornare alla versione|go back to the version/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] prototipo_produzione: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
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
    // righe a capo: al massimo 2 per i dati e le chiavi degli ambienti e per i sottotitoli delle stazioni
    for (const pre of ["dati_", "sotto_"]) for (const id of new Set(et.filter((e) => e.id.startsWith(pre)).map((e) => e.id.replace(/_\d+$/, "")))) assert.ok(et.filter((e) => e.id.replace(/_\d+$/, "") === id).length <= 2, id);
    for (const a of sc.ambienti) assert.ok(et.filter((e) => e.id.startsWith(`chiavi_${a.id}_proprie_`)).length <= 2, a.id);
    // pallini delle prove dentro la stazione, sotto i testi; segnali del «Decidi tu» lontani dai testi
    const bp = boxStazione("prove");
    for (let k = 0; k < sc.casi_totali; k++) { const c = centroPallino(k); assert.ok(c.x - 4 >= bp.x + 4 && c.x + 4 <= bp.x + bp.w - 4 && c.y + 4 <= bp.y + bp.h - 4 && c.y - 4 >= bp.y + 70, `pallino ${k}`); }
    for (const g of sc.gioco) {
      const p = postoSegnale(g.segnale);
      for (const { e, b } of riq.filter((x) => x.e.vista === "catena")) assert.ok(!(p.x - 13 < b.x1 && b.x0 < p.x + 13 && p.y - 13 < b.y1 && b.y0 < p.y + 13), `segnale ${g.id} su «${e.testo}»`);
    }
    for (let k = 0; k < sc.protezioni.length; k++) assert.ok(boxGuasto(k).y + 28 <= F.prod.y + F.prod.h);
    for (let k = 0; k < sc.versioni.length; k++) assert.ok(boxVersione(k).x + boxVersione(k).w <= VB.w - 8 && boxVersione(k).y + boxVersione(k).h <= F.banda.y - 8);
  });

  prova(`[${lingua}] prototipo_produzione: voli di richieste, email, chiave e modifica dentro la scena`, () => {
    const segs = [];
    sc.protezioni.forEach((_, i) => { segs.push(tracciatoMinaccia(i, true), tracciatoMinaccia(i, false)); });
    sc.ambienti.forEach((_, i) => { segs.push(tracciatoEmail(i, i), tracciatoEmail(i, 2)); if (i < 2) segs.push(tracciatoChiaveCondivisa(i)); });
    for (const [a, b] of [["inizio", "prove"], ["prove", "staging"], ["staging", "porta"], ["porta", "produzione"], ["porta", "staging"]]) segs.push(tracciatoCarta(a, b));
    for (const sg of segs) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= F.banda.y, JSON.stringify(q)); } }
  });
}
