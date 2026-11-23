// Prove della lezione P8.6 "Sintesi: il blueprint di un agente CRM" (logica pura e geometria, IT ed EN).
import { valutaBlueprint, tratti, regoleIncrociate, filiAccesi, fili, posizioni, riquadroParte, boxColonna, tracciatoBlocco, FORMATI, limiti, geometriaEtichette, riquadroEtichetta } from "../../webapp/animazioni/blueprint_crm.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "blueprint_crm: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("blueprint_crm.json"), lingua);
  const sc = L.scenario;
  const F = FORMATI.unico, VB = F.vb;
  const base = L.segmenti[0].stato_animazione;
  const ids = sc.sezioni.map((x) => x.id);
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);

  prova(`[${lingua}] blueprint_crm: passi in ordine, stesse chiavi, riassunto in 3 frasi, id citati dalle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.equal(s.stato_animazione.passo, s.id);
      if (s.id !== "riassunto") { assert.ok(s.prova, `${s.id}: manca la prova`); assert.equal(s.stato_animazione.verificato, false, `${s.id}: prima della verifica i semafori sono in attesa`); }
      for (const c of s.concetti) assert.equal(c, "C79");
      for (const [id, b] of Object.entries(s.stato_animazione.scelte)) assert.ok(sc.sezioni.find((x) => x.id === id).blocchi.some((x) => x.id === b), `${s.id}: ${b}`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const id of ["strumenti_memoria", "qualita_governance", "assembla"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
    assert.equal(sc.sezioni.length, 9);
  });

  prova(`[${lingua}] blueprint_crm: l'esempio guidato è coerente, il vuoto no, il difettoso (D8.6-a) accende gli avvisi giusti`, () => {
    const es = valutaBlueprint(sc, sc.preset.esempio);
    assert.ok(es.coerente && es.avvisi.length === 0 && filiAccesi(sc, sc.preset.esempio).length === 0);
    const vuoto = valutaBlueprint(sc, {});
    assert.equal(vuoto.verdi, 0); assert.ok(Object.values(vuoto.semafori).every((x) => x === "vuoto"));
    const d = valutaBlueprint(sc, sc.preset.difettoso);
    const idsAvvisi = d.avvisi.map((r) => r.id);
    for (const id of ["r_invio_auto", "r_nessun_set", "r_memoria_scadenza", "r_segreto", "r_rilascio_totale", "r_registro"]) assert.ok(idsAvvisi.includes(id), id);
    assert.ok(!d.coerente && filiAccesi(sc, sc.preset.difettoso).length >= 2);
  });

  prova(`[${lingua}] blueprint_crm: regole incrociate e fili fra le parti`, () => {
    const incr = regoleIncrociate(sc);
    assert.ok(incr.length >= 4);
    const x = valutaBlueprint(sc, { ...sc.preset.esempio, autonomia: "aut_approvazione", strumenti: "str_tutti" });
    assert.ok(x.avvisi.some((r) => r.id === "r_approvazione_senza_rischio"));
    assert.equal(x.semafori.autonomia, "rosso");
    const p = valutaBlueprint(sc, { ...sc.preset.esempio, memoria: "mem_condivisa" });
    assert.ok(p.avvisi.some((r) => r.id === "r_privacy_contraddetta") && p.semafori.regole === "rosso");
    const c = valutaBlueprint(sc, { ...sc.preset.esempio, istruzioni: "istr_libere" });
    assert.ok(c.avvisi.some((r) => r.id === "r_canary_senza_versioni"));
    assert.deepEqual(fili(sc).map((f) => f.id), incr.map((r) => r.id));
  });

  prova(`[${lingua}] blueprint_crm: cambiare un blocco cambia il semaforo della sua parte`, () => {
    const pieno = { ...sc.preset.esempio };
    for (const sez of sc.sezioni) for (const b of sez.blocchi) {
      const v = valutaBlueprint(sc, { ...pieno, [sez.id]: b.id });
      assert.ok(["verde", "giallo", "rosso"].includes(v.semafori[sez.id]));
      if (b.id !== pieno[sez.id]) assert.notEqual(v.semafori[sez.id], "verde", `${b.id} non deve essere verde`);
    }
    assert.ok(tratti(sc, pieno).has("approvazione"));
  });

  prova(`[${lingua}] blueprint_crm: «sempre lo stesso posto dell'elenco» non costruisce un blueprint coerente`, () => {
    for (let k = 0; k < 3; k++) {
      const v = valutaBlueprint(sc, Object.fromEntries(sc.sezioni.map((x) => [x.id, x.blocchi[k].id])));
      assert.ok(!v.coerente && v.verdi <= sc.sezioni.length / 2, `sempre il ${k + 1}° blocco: ${v.verdi} verdi`);
    }
    const posti = sc.sezioni.map((x) => x.blocchi.findIndex((b) => b.id === sc.preset.esempio[x.id]));
    for (let k = 0; k < 3; k++) assert.ok(posti.filter((p) => p === k).length <= 3, "il blocco buono non sta sempre nello stesso posto");
  });

  prova(`[${lingua}] blueprint_crm: prove con la finestra e senza esito anticipato`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/diventa|tornano verdi|turns? (green|red)|si accende di|lights up red|diventano tutte verdi|all turn green/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
    for (const k of ["in_verifica", "non_verificato", "coerente", "nessun_blocco"]) assert.ok(pulito(sc.testi[k]), k);
  });

  prova(`[${lingua}] blueprint_crm: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    const insieme = (a, c) => a.vista === c.vista && !(a.alt && a.alt === c.alt && a.gruppo !== c.gruppo);
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (!insieme(riq[i].e, riq[j].e)) continue;
      const A = riq[i].b, B = riq[j].b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    for (const sez of sc.sezioni.slice(1)) for (const b of sez.blocchi) assert.ok(kit.aCapoPx(b.breve, 14, limiti().breve.max).length <= limiti().breve.righe, b.breve);
    // le righe del blocco non toccano il semaforo (cerchio di raggio 8) e restano 4 unità sopra
    const P = F.parte;
    assert.ok(P.breve_dy + (limiti().breve.righe - 1) * P.breve_passo + 14 * 0.25 + 4 <= P.luce_dy - 8);
    assert.ok(P.luce_dy + 8 <= P.h - 2 && P.stato_dy + 14 * 0.25 <= P.h - 2);
    assert.ok(kit.aCapoPx(sc.testi.tasks_nota, 14, limiti().nota_sdd.max).length <= limiti().nota_sdd.righe);
  });

  prova(`[${lingua}] blueprint_crm: parti, colonne e fili dentro la scena, fili fuori dalle parti`, () => {
    for (const vista of ["tavola", "sdd"]) {
      const pos = posizioni(sc, vista);
      const qs = Object.values(pos);
      for (const q of qs) assert.ok(q.x >= 4 && q.y >= 4 && q.x + q.w <= VB.w - 4 && q.y + q.h <= VB.h - 4, `${vista}: ${JSON.stringify(q)}`);
      for (let i = 0; i < qs.length; i++) for (let j = i + 1; j < qs.length; j++) { const a = qs[i], b = qs[j]; assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `${vista}: parti sovrapposte`); }
    }
    sc.sdd.forEach((col, i) => { const c = boxColonna(i); for (const id of col.sezioni) { const q = riquadroParte(sc, id, "sdd"); assert.ok(q.x >= c.x && q.x + q.w <= c.x + c.w && q.y + q.h <= c.y + c.h, id); } });
    assert.deepEqual(sc.sdd.flatMap((c) => c.sezioni).sort(), [...ids].sort(), "ogni parte in una colonna SDD");
    const parti = Object.values(posizioni(sc, "tavola"));
    const segnali = [];
    for (const f of fili(sc)) {
      const tr = kit.tracciato(f.segmenti);
      for (let k = 0; k <= 60; k++) {
        const q = tr.punto(k / 60);
        assert.ok(q.x >= 2 && q.x <= VB.w - 2 && q.y >= 2 && q.y <= VB.h - 2, `${f.id} fuori`);
        for (const p of parti) assert.ok(!(q.x > p.x + 1 && q.x < p.x + p.w - 1 && q.y > p.y + 1 && q.y < p.y + p.h - 1), `${f.id} passa sopra una parte`);
      }
      segnali.push(tr.punto(0.5));
    }
    for (let i = 0; i < segnali.length; i++) for (let j = i + 1; j < segnali.length; j++) assert.ok(Math.hypot(segnali[i].x - segnali[j].x, segnali[i].y - segnali[j].y) >= 18, "segnali dei fili sovrapposti");
    for (const vista of ["tavola", "sdd"]) for (const id of ids) { const tr = kit.tracciato(tracciatoBlocco(sc, id, vista)); for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= VB.h); } }
  });
}
