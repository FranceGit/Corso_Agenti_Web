// Prove della lezione PO9.4 "Segui Marco Ruggeri" (logica pura e geometria, entrambe le lingue).
import { GRUPPI, campiPassati, righe, lente, esitoSetaccio, esitoOscura, esitoConserva, esitoCancella, verifica, viaggioCampo, riquadroChip, riquadroCopia, geometriaEtichette, spaziTesti, riquadroEtichetta, VIEWBOX, G } from "../../webapp/animazioni/setaccio_dati.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "setaccio_dati: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("setaccio_dati.json"), lingua);
  const sc = L.scenario;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("setaccio").stato_animazione };
  const st = (d) => ({ ...base, ...d, strategie: { ...base.strategie, ...((d && d.strategie) || {}) } });
  const narr = (id) => seg(id).narrazione.join(" ");

  prova(`[${lingua}] setaccio_dati: passi validi, stesse chiavi, riassunto in 3 frasi, comandi per ogni scena`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.ok(GRUPPI[s.stato_animazione.scena], s.id);
      assert.ok(sc.opzioni_conservazione.includes(s.stato_animazione.conservazione), s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const k of Object.keys(GRUPPI)) assert.ok(L.segmenti.some((s) => s.stato_animazione.scena === k), k);
  });

  prova(`[${lingua}] setaccio_dati: il «Prova tu» cita le finestre e i comandi veri, senza dare l'esito`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: nessuna finestra citata`);
      for (const t of Object.values(sc.testi)) assert.ok(!s.prova.includes(t.slice(0, 30)), `${s.id}: esito copiato`);
    }
    assert.ok(seg("cancella").prova.includes(sc.etichette.lancia));
    assert.ok(seg("trova_dimenticata").prova.includes(sc.etichette.controlla));
    assert.ok(/15/.test(narr("cancella")) && narr("cancella").includes("registro.json") && /15/.test(sc.etichette.esercizio));
    assert.ok(narr("conserva").includes(lingua === "it" ? "illustrativ" : "illustrative"));
  });

  prova(`[${lingua}] setaccio_dati: il setaccio lascia passare solo i campi del compito; plurali`, () => {
    assert.equal(campiPassati(sc, st({ compito: "tutti" })).length, sc.campi.length);
    assert.deepEqual(campiPassati(sc, st({ compito: "smistare" })), ["id_lead", "testo"]);
    for (const c of sc.compiti.filter((x) => x.id !== "tutti")) {
      assert.ok(c.campi.length < sc.campi.length, c.id);
      for (const id of c.campi) assert.ok(sc.campi.some((x) => x.id === id), id);
    }
    assert.ok(!campiPassati(sc, st({ compito: "punteggio" })).includes("telefono"));
    // il campo che non passa sparisce anche dal registro
    const rr = righe(sc, st({ compito: "smistare" }));
    assert.ok(rr.every((r) => !r.testo.includes(sc.campi.find((c) => c.id === "email").valore)));
    assert.equal(esitoSetaccio(sc, st({ compito: "tutti" })).classe, "male");
    assert.ok(esitoSetaccio(sc, st({ compito: "smistare" })).testo.includes("2"));
  });

  prova(`[${lingua}] setaccio_dati: maschera, pseudonimo, elimina; la lente si spezza con la maschera`, () => {
    const tutte = (v) => ({ strategie: Object.fromEntries(sc.campi_oscurabili.map((k) => [k, v])) });
    assert.ok(esitoOscura(sc, st(tutte("nessuna"))).n > 0);
    for (const v of ["maschera", "pseudonimo", "elimina"]) assert.equal(esitoOscura(sc, st(tutte(v))).n, 0, v);
    assert.equal(lente(sc, st({ strategie: { email: "pseudonimo" } })).collega, true);
    assert.equal(lente(sc, st({ strategie: { email: "maschera" } })).collega, false);
    assert.equal(lente(sc, st({ strategie: { email: "elimina" } })).collega, false);
    assert.equal(lente(sc, st({ strategie: { email: "nessuna" } })).caso, "chiaro");
    const p = righe(sc, st(tutte("pseudonimo")));
    assert.ok(p.find((r) => r.id === "t1").testo.includes(sc.pseudonimo) && p.find((r) => r.id === "t2").testo.includes(sc.pseudonimo), "stesso pseudonimo nelle due richieste");
    const m = righe(sc, st(tutte("maschera")));
    assert.ok(m.every((r) => !r.testo.includes(sc.campi.find((c) => c.id === "email").valore)));
    const uno = esitoOscura(sc, st({ strategie: { nome: "elimina", email: "elimina", telefono: "nessuna" } }));
    assert.equal(uno.n, 1);
    assert.ok(!/\b1 (dati|personal data items)\b/.test(uno.testo), "plurale: 1 dato");
  });

  prova(`[${lingua}] setaccio_dati: la conservazione fa scadere le righe più vecchie della soglia`, () => {
    const tot = sc.righe.length;
    assert.equal(esitoConserva(sc, st({ conservazione: Math.max(...sc.opzioni_conservazione) })).n, tot);
    const piccola = esitoConserva(sc, st({ conservazione: Math.min(...sc.opzioni_conservazione) }));
    assert.ok(piccola.n < tot && piccola.n > 0);
    const n30 = esitoConserva(sc, st({ conservazione: 30 })).n;
    assert.equal(n30, sc.righe.filter((r) => r.eta <= 30).length);
    // ogni soglia cambia qualcosa: niente opzioni inutili
    const valori = sc.opzioni_conservazione.map((g) => esitoConserva(sc, st({ conservazione: g })).n);
    assert.equal(new Set(valori).size, valori.length);
  });

  prova(`[${lingua}] setaccio_dati: la prova di cancellazione trova le copie dimenticate`, () => {
    assert.equal(esitoCancella(sc, st({}), []).n, sc.copie.length);
    assert.equal(esitoCancella(sc, st({}), sc.copie.map((c) => c.id)).n, 0);
    assert.equal(esitoCancella(sc, st({}), ["crm"]).n, sc.copie.length - 1);
    const una = esitoCancella(sc, st({}), sc.copie.map((c) => c.id).filter((x) => x !== "cache"));
    assert.equal(una.n, 1);
    assert.ok(!/\b1 (copie|copies)\b/.test(una.testo));
  });

  prova(`[${lingua}] setaccio_dati: trova la copia dimenticata, risposte diverse e senza sequenze`, () => {
    const ids = sc.copie.map((c) => c.id);
    for (const c of sc.casi) {
      assert.equal(c.cancellate.length, ids.length - 1, c.id);
      assert.deepEqual(ids.filter((x) => !c.cancellate.includes(x)), [c.migliore], c.id);
    }
    const migliori = sc.casi.map((c) => c.migliore);
    assert.equal(new Set(migliori).size, migliori.length);
    const pos = migliori.map((m) => ids.indexOf(m));
    assert.ok(!pos.every((p, i) => i === 0 || p === pos[i - 1] + 1) && !pos.every((p, i) => i === 0 || p === pos[i - 1] - 1), "diagonale");
    assert.ok(!migliori.includes(ids[0]), "mai la prima opzione");
    for (const id of ids) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, id])) })).giuste <= 1, id);
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
  });

  prova(`[${lingua}] setaccio_dati: la scena 600x416 dà testo >= 13 px in tutte le zone misurate`, () => {
    for (const [w, hz] of [[560, 480], [611, 424], [714, 602], [804, 602], [788, 782], [1000, 680]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VIEWBOX) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });

  prova(`[${lingua}] setaccio_dati: etichette fisse dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const riq = geometriaEtichette(sc, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, e.testo);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (riq[i].e.alternativa && riq[j].e.alternativa && riq[i].e.alternativa !== riq[j].e.alternativa) continue;
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  prova(`[${lingua}] setaccio_dati: ogni testo dinamico sta nel suo spazio`, () => {
    for (const t of spaziTesti(sc, kit)) {
      const r = kit.aCapoPx(t.testo, t.px, t.max, { grassetto: t.grassetto, mono: t.mono });
      assert.ok(r.length <= t.righe, `«${t.testo}»: ${r.length} righe su ${t.righe}`);
      for (const x of r) assert.ok(kit.larghezzaStimata(x, t.px, { grassetto: t.grassetto, mono: t.mono }) <= t.max + 0.5, `«${x}» più largo di ${t.max}`);
    }
  });

  prova(`[${lingua}] setaccio_dati: campi, setaccio, righe e mappa stanno nei loro riquadri`, () => {
    const sh = G.scheda, ag = G.agente;
    for (let i = 0; i < sc.campi.length; i++) {
      const a = riquadroChip(i), b = riquadroChip(i, true);
      assert.ok(a.x >= sh.x + 6 && a.x + a.w <= sh.x + sh.w - 6 && a.y > sh.y + 44 && a.y + a.h <= sh.y + sh.h - 4, `campo ${i} nella scheda`);
      assert.ok(b.x >= ag.x + 6 && b.x + b.w <= ag.x + ag.w - 6 && b.y + b.h <= ag.y + ag.h - 4, `campo ${i} nell'agente`);
      const v = viaggioCampo(i);
      assert.ok(v.p0.x < G.setaccio.x && v.p1.x > G.setaccio.x + G.setaccio.w);
    }
    assert.ok(sh.x + sh.w < G.setaccio.x && G.setaccio.x + G.setaccio.w < ag.x);
    assert.equal(G.righe_y.length, sc.righe.length);
    for (const y of G.righe_y) assert.ok(y - 15 > G.pannello.titolo_y + 4 && y + 6 < G.pannello.y + G.pannello.h);
    for (let i = 0; i < sc.copie.length; i++) {
      const b = riquadroCopia(i);
      assert.ok(b.x >= G.pannello.x + 8 && b.x + b.w <= G.pannello.x + G.pannello.w - 8 && b.y > G.pannello.titolo_y + 4 && b.y + b.h <= G.pannello.y + G.pannello.h - 4, `copia ${i}`);
    }
  });
}
