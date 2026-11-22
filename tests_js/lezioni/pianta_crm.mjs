// Prove della lezione PO3.1 "Il CRM in pianta" (logica pura e geometria, entrambe le lingue).
import { valutaIpotesi, percorso, verifica, plurale, riquadroStanza, cammino, riquadroModulo, riquadroCarta, riquadroCassetto, etichetteScena, riquadroEtichetta, GEO } from "../../webapp/animazioni/pianta_crm.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "pianta_crm: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("pianta_crm.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;

  prova(`[${lingua}] pianta_crm: passi validi, stesse chiavi, riassunto in 3 frasi, prove con le finestre per numero e senza esito, esercizio 9`, () => {
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id === "riassunto") continue;
      assert.match(seg.prova, lingua === "it" ? /finestra \d|Scegli/ : /window \d|Choose/, seg.id);
      assert.ok(!/a destra|on the right/.test(seg.prova), `${seg.id}: «a destra» non e' una finestra`);
      for (const k of ["breve_giusta", "breve_vicina", "breve_lontana"]) assert.ok(!seg.prova.toLowerCase().includes(` ${T[k].toLowerCase()} `), `${seg.id}: la prova anticipa l'esito`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok((JSON.stringify(L.segmenti) + sc.etichette.esercizio).includes(lingua === "it" ? "esercizio 9" : "exercise 9"));
  });

  prova(`[${lingua}] pianta_crm: ogni clic su una stanza ha un esito con il suo testo (anche senza domanda: il difetto VALUTA-L2 PO3.1-1)`, () => {
    for (const st of sc.stanze) {
      const libera = valutaIpotesi(sc, "", st.id);
      assert.equal(libera.esito, "libera");
      assert.ok(libera.testo.includes(st.nome));
      for (const d of sc.domande) { const v = valutaIpotesi(sc, d.id, st.id); assert.ok(v.testo && !/\{\w+\}/.test(v.testo), `${d.id}/${st.id}`); }
    }
    for (const d of sc.domande) {
      assert.equal(valutaIpotesi(sc, d.id, d.risposta).esito, "giusta");
      for (const v of d.vicine) assert.equal(valutaIpotesi(sc, d.id, v).esito, "vicina");
      const t = percorso(sc, d.id);
      assert.equal(t.at(-1).stanza, d.risposta, `${d.id}: il percorso finisce nella stanza della risposta`);
      for (const x of t) assert.ok(kit.aCapoPx(x.breve, 14, GEO.banda.w - 44, { grassetto: true }).length <= 2, `tappa troppo lunga per la banda: ${x.breve}`);
    }
    const broker = percorso(sc, "broker").map((x) => x.stanza);
    assert.deepEqual(broker, ["bp_autorizzazione", "adr", "sicurezza"], "principio, meccanismo, regola puntuale");
  });

  prova(`[${lingua}] pianta_crm: «Decidi tu» senza sequenze indovinabili e con i plurali giusti`, () => {
    const risposte = sc.frasi.map((f) => f.migliore);
    const cat = sc.categorie.map((c) => c.id);
    for (const c of cat) assert.ok(risposte.filter((r) => r === c).length >= 1, `nessuna frase per ${c}`);
    for (const c of cat) assert.ok(verifica(sc, Object.fromEntries(sc.frasi.map((f) => [f.id, c]))).giuste <= 2, `sempre «${c}» fa troppi punti`);
    // ogni ciclo delle quattro categorie (24 ordini) ripetuto non supera meta' delle frasi
    const perm = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
    for (const p of perm(cat)) assert.ok(verifica(sc, Object.fromEntries(sc.frasi.map((f, i) => [f.id, p[i % 4]]))).giuste <= sc.frasi.length / 2, `ciclo ${p.join(",")}`);
    for (let i = 1; i < risposte.length; i++) assert.ok(!(risposte[i] === risposte[i - 1]), "due risposte uguali di fila");
    const tutte = verifica(sc, Object.fromEntries(sc.frasi.map((f) => [f.id, f.migliore])));
    assert.equal(tutte.sintesi, T.ver_tutto_giusto);
    const una = verifica(sc, { [sc.frasi[0].id]: sc.frasi[0].migliore });
    assert.equal(una.giuste, 1);
    assert.equal(una.sintesi, kit.riempi(T.ver_punteggio_1, { totali: sc.frasi.length }));
    assert.equal(plurale(T, "scelte_fatte", 1, { tot: 8 }), kit.riempi(T.scelte_fatte_1, { tot: 8 }));
  });

  prova(`[${lingua}] pianta_crm: geometria (stanze, corridoi, moduli, cassetti) dentro la scena e senza sovrapposizioni`, () => {
    const VB = GEO.vb;
    const dentro = (r, c, nome) => assert.ok(r.x >= c.x - 0.5 && r.y >= c.y - 0.5 && r.x + r.w <= c.x + c.w + 0.5 && r.y + r.h <= c.y + c.h + 0.5, nome);
    const ed = GEO.edificio;
    const rs = sc.stanze.map((st) => ({ id: st.id, r: riquadroStanza(sc, st.id) }));
    for (const { id, r } of rs) dentro(r, ed, id);
    const sov = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) assert.ok(!sov(rs[i].r, rs[j].r), `${rs[i].id} e ${rs[j].id}`);
    for (const st of sc.stanze) for (const da of ["ingresso", ...sc.stanze.map((x) => x.id)]) {
      const tr = kit.tracciato(cammino(sc, da, st.id));
      for (let k = 0; k <= 24; k++) { const p = tr.punto(k / 24); assert.ok(p.x >= ed.x && p.x <= ed.x + ed.w && p.y >= ed.y && p.y <= ed.y + ed.h + 1, `cammino ${da}→${st.id} fuori dall'edificio`); }
    }
    const rm = sc.moduli.map((m) => ({ id: m.id, r: riquadroModulo(sc, m.id) }));
    for (const { id, r } of rm) dentro(r, { x: 0, y: 30, w: VB.w, h: GEO.banda.y - 30 }, id);
    for (let i = 0; i < rm.length; i++) for (let j = i + 1; j < rm.length; j++) assert.ok(!sov(rm[i].r, rm[j].r), `${rm[i].id} e ${rm[j].id}`);
    for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) assert.ok(!sov(riquadroCarta(i), riquadroCassetto(k)), "carta sopra un cassetto");
  });

  prova(`[${lingua}] pianta_crm: etichette nei loro riquadri, nel viewBox, >= 14 unita', nessuna sovrapposizione`, () => {
    const VB = GEO.vb;
    for (const vista of ["pianta", "moduli", "classifica"]) {
      const box = etichetteScena(sc, kit, vista).map((e) => ({ e, r: riquadroEtichetta(e, kit) }));
      for (const { e, r } of box) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, e.id);
        assert.ok(r.x0 >= 0 && r.x1 <= VB.w && r.y0 >= 0 && r.y1 <= VB.h, `${vista}/${e.id}: fuori scena`);
        if (e.riquadro) assert.ok(r.x0 >= e.riquadro.x0 - 0.5 && r.x1 <= e.riquadro.x1 + 0.5 && r.y0 >= e.riquadro.y0 - 2 && r.y1 <= e.riquadro.y1 + 2, `${vista}/${e.id}: «${e.testo}» esce dal riquadro (${Math.round(r.x1)} > ${e.riquadro.x1})`);
      }
      for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
        const A = box[i], B = box[j];
        if (A.e.alternativa && A.e.alternativa === B.e.alternativa) continue;
        const a = A.r, b = B.r;
        assert.ok(!(a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1), `${vista}: «${A.e.testo}» e «${B.e.testo}» si sovrappongono`);
      }
    }
    for (const [w, hz] of [[611, 384], [804, 600], [788, 780]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VB) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });
}
