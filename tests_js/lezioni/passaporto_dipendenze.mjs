// Prove della lezione PO2.4 "Il passaporto delle dipendenze" (logica e geometria pure, entrambe le lingue).
import {
  voci, daAggiornare, inutili, esitoAudit, azione, verifica, passaporto, FORMATI, sceltaFormato, riquadroSatellite, filoSatellite, porta, percorsoAzione,
  geometriaEtichette, riquadroEtichetta, limiti,
} from "../../webapp/animazioni/passaporto_dipendenze.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "passaporto_dipendenze: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("passaporto_dipendenze.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi, E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);

  prova(`[${lingua}] passaporto_dipendenze: segmenti validi, stesse chiavi, comandi noti, riassunto in 3 frasi, esercizio 8`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      for (const g of seg.stato_animazione.comandi) assert.ok(sc.gruppi_comandi.includes(g), `${seg.id}: comando ${g}`);
      if (seg.id !== "riassunto") { assert.ok(seg.prova && /(finestra|window) [1-4]/.test(seg.prova) && /\?/.test(seg.prova), seg.id); assert.ok(seg.stato_animazione.comandi.length); }
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova);
    assert.ok(narr("decidi_passaporto").includes(String(sc.esercizio.numero)));
    assert.ok(/illustrativ/i.test(narr("audit")));
  });

  prova(`[${lingua}] passaporto_dipendenze: dati coerenti col repo (10 righe, 3 mai importate, licenze SPDX, mailhog senza tag)`, () => {
    assert.equal(sc.requisiti.length, 10);
    assert.deepEqual(inutili(sc), ["aiofiles", "jinja2", "requests"]);
    for (const n of inutili(sc)) assert.ok(narr("inutili").includes(n));
    const spdx = new Set(["MIT", "BSD-3-Clause", "Apache-2.0"]);
    for (const r of sc.requisiti) assert.ok(spdx.has(r.licenza), `${r.nome}: ${r.licenza}`);
    assert.equal(sc.requisiti.filter((r) => r.avviso).length, 1, "un solo avviso, illustrativo");
    assert.ok(!sc.immagini.mailhog.tag && !sc.immagini.mailhog.mantenuta && sc.immagini.mailpit.tag);
    assert.ok(narr("audit").includes(sc.immagini.mailpit.nome) && narr("audit").includes(sc.comando_audit));
    assert.ok(!/CVE-\d/.test(JSON.stringify(sc)), "nessun avviso reale citato");
  });

  prova(`[${lingua}] passaporto_dipendenze: azioni, scansione, contatore, pip-audit`, () => {
    assert.ok(azione(sc, "studiare").permesso);
    assert.ok(!azione(sc, "pubblicare").permesso && !azione(sc, "copiare").permesso);
    assert.equal(daAggiornare(sc, st({})), 10);
    assert.equal(daAggiornare(sc, st({ tolte: true })), 7);
    assert.equal(esitoAudit(sc, st({})).codice, 1);
    assert.equal(esitoAudit(sc, st({ aggiornato: true })).codice, 0);
    assert.equal(esitoAudit(sc, st({ tolte: true })).codice, 0, "togliere le inutili porta via anche l'avviso");
    assert.equal(voci(sc, st({})).length, 11);
    assert.equal(voci(sc, st({ posta: "mailpit" })).at(-1).etichetta, sc.immagini.mailpit.etichetta);
    const pp = passaporto(sc, st({ letto: true, audit: true }), voci(sc, st({}))[0]);
    assert.equal(pp[0][1], sc.requisiti[0].licenza);
  });

  prova(`[${lingua}] passaporto_dipendenze: Decidi tu non indovinabile, riscontro completo`, () => {
    const seq = sc.casi.map((c) => c.migliore);
    const ids = sc.risposte_gioco.map((r) => r.id);
    for (const m of seq) assert.ok(ids.includes(m));
    assert.ok(new Set(seq).size >= 3);
    for (const r of ids) assert.ok(seq.filter((x) => x === r).length <= 2, `«${r}» per troppi casi`);
    for (let i = 2; i < seq.length; i++) assert.ok(!(seq[i] === seq[i - 2] && seq[i - 1] === seq[i - 3]) || i < 3, "ciclo di periodo 2");
    for (const c of sc.casi) { for (const q of c.quasi) assert.ok(ids.includes(q) && q !== c.migliore); if (c.voce !== "repo" && c.voce !== "posta") assert.ok(sc.requisiti.some((r) => r.nome === c.voce), c.voce); }
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, { scelte: tutte }).giuste, sc.casi.length);
    assert.equal(verifica(sc, { scelte: { c1: "sostituisci" } }).righe[0].esito, "quasi");
    assert.equal(verifica(sc, { scelte: { c2: "togli" } }).sintesi, kit.riempi(T.ver_punteggio_1, { totali: sc.casi.length }));
  });

  prova(`[${lingua}] passaporto_dipendenze: il formato scelto rende il testo almeno di 13 px reali`, () => {
    for (const [w, hz] of [[611, 424], [611, 523], [714, 602], [804, 602], [788, 782], [1000, 680]]) {
      const vb = FORMATI[sceltaFormato(w, hz)].vb;
      assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, vb) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
    }
  });

  for (const formato of Object.keys(FORMATI)) for (const s of [st({}), st({ posta: "mailpit" }), st({ vista: "decidi", comandi: ["decidi"] })]) prova(`[${lingua}] passaporto_dipendenze (${formato}, ${s.vista}, ${s.posta}): testo >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const VB = FORMATI[formato].vb;
    const riq = geometriaEtichette(sc, kit, formato, s).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] passaporto_dipendenze (${formato}): satelliti, fili, cancelli e testi dinamici al loro posto`, () => {
    const VB = FORMATI[formato].vb, F = FORMATI[formato];
    const LM = limiti(sc, formato);
    const n = voci(sc, st({})).length;
    for (let i = 0; i < n; i++) {
      const r = riquadroSatellite(sc, i, formato);
      assert.ok(r.x >= 0 && r.x + r.w <= VB.w && r.y >= 0 && r.y + r.h <= VB.h, `satellite ${i} fuori`);
      for (const seg of filoSatellite(sc, i, formato)) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 10; k++) { const p = tr.punto(k / 10); assert.ok(p.x <= LM.centro.x0 + 40 || p.x >= LM.centro.x1 - 40 || (p.y >= F.pacco.y && p.y <= F.pacco.y + F.pacco.h), "un filo attraversa il centro fuori dal pacco"); } }
    }
    for (const v of voci(sc, st({ letto: true }))) {
      const nome = v.tipo === "immagine" ? v.etichetta : v.nome;
      assert.ok(W(nome, 14, { mono: true, grassetto: true }) <= LM.satellite.max - (v.avviso ? 22 : 0), nome);
      for (const t of [v.licenza || "", E.licenza_ignota, E.senza_tag, E.tag_fisso]) assert.ok(W(t, 14, { mono: true }) <= LM.satellite.max, t);
    }
    for (const p of ["mailhog", "mailpit"]) assert.ok(W(sc.immagini[p].etichetta, 14, { mono: true, grassetto: true }) <= LM.satellite.max);
    const larg = LM.centro.x1 - LM.centro.x0;
    for (const t of [E.via_libera, E.serve_permesso, E.pipeline_ferma, E.pipeline_va, kit.riempi(E.audit_esce, { n: 1 }), E.audit_da_lanciare, E.da_aggiornare]) assert.ok(W(t, 14, { grassetto: true, mono: t.startsWith("pip") }) <= larg - 16, t);
    for (const t of [E.pipeline_ferma, E.pipeline_va]) assert.ok(262 + W(t, 14, { grassetto: true }) <= LM.centro.x1, t);
    for (const r of sc.risposte_gioco) assert.ok(W(r.nome, 14, { grassetto: true }) <= larg - 16, r.nome);
    for (let i = 1; i <= sc.casi.length; i++) for (const b of ["breve_giusto", "breve_quasi", "breve_sbagliato", "breve_vuoto"]) assert.ok(W(kit.riempi(E.caso_corrente, { n: i, esito: T[b] }), 14, { grassetto: true }) <= larg - 16);
    sc.azioni.forEach((a, i) => { const p = porta(sc, i, formato); assert.ok(p.x >= LM.centro.x0 && p.x + p.w <= LM.centro.x1 && p.y + p.h + 22 <= LM.zona.y1 - 30); });
    for (const a of sc.azioni) for (const seg of percorsoAzione(sc, a.id, formato)) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 10; k++) { const p = tr.punto(k / 10); assert.ok(p.x >= LM.centro.x0 && p.x <= LM.centro.x1); } }
    for (const a of sc.azioni) assert.ok(W(a.porta, 14, { grassetto: true }) <= 76, a.porta);
    assert.ok(F.num_y < F.zona.y && F.pacco.y + F.pacco.h < F.cont_y - 14);
    for (const v of voci(sc, st({ letto: true, audit: true }))) for (const [k, val] of passaporto(sc, st({ letto: true, audit: true }), v)) assert.ok(W(k, 14) <= 170 && 200 + W(val, 14, { grassetto: true }) <= LM.lente.max + 20, `${k}: ${val}`);
  });
}
