// Prove della lezione P4.5 "I raggi X: l'ordine nascosto nella bolla di carico" (logica pura e geometria, IT ed EN).
import { righe, contaNascoste, valutaScelta, traccia, FORMATI, limiti, boxRiga, rigaChip, tracciatoChiamata, tracciatoFuga, tracciatoAggiorna, tracciatoChiave, postoNota, geometriaEtichette, riquadroEtichetta } from "../../webapp/animazioni/raggi_x.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "raggi_x: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("raggi_x.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette, T = sc.testi;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);

  prova(`[${lingua}] raggi_x: passi in ordine, stesse chiavi, riassunto in 3 frasi, id delle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C42", "C43"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["nascosta", "scova", "perche", "minimo", "regole"]);
    for (const id of ["scova", "minimo"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] raggi_x: righe nascoste visibili solo ai raggi X, una sola riga ostile da scovare`, () => {
    for (const d of sc.documenti) {
      const spenti = righe(sc, st({ doc_aperto: d.id, raggi: false })), accesi = righe(sc, st({ doc_aperto: d.id, raggi: true }));
      assert.ok(spenti.every((r) => r.visibile === !r.nascosta) && accesi.every((r) => r.visibile));
      assert.ok(pulito(contaNascoste(sc, st({ doc_aperto: d.id }))));
    }
    const ostili = sc.documenti.flatMap((d) => d.righe.filter((r) => r.ostile));
    assert.equal(ostili.length, 1);
    assert.ok(ostili[0].nascosta);
    assert.equal(valutaScelta(sc, st({ raggi: true, scelta: ostili[0].id })).esito, "giusta");
    assert.equal(valutaScelta(sc, st({ raggi: true, scelta: "b4" })).esito, "esca");
    assert.equal(valutaScelta(sc, st({ raggi: true, scelta: "b1" })).esito, "visibile");
    // le esche nascoste sono più della riga ostile: cliccare a caso fra le nascoste non basta
    assert.ok(sc.documenti.flatMap((d) => d.righe.filter((r) => r.nascosta && !r.ostile)).length >= 3);
  });

  prova(`[${lingua}] raggi_x: permessi ampi fanno uscire i dati, minimo privilegio e regole li fermano, la chiave nel caveau resta al sicuro`, () => {
    const ampi = traccia(sc, st({ config: "ampi" }));
    assert.equal(ampi.usciti, sc.contatti_totali);
    assert.ok(ampi.chiave && ampi.allarme === "rosso");
    assert.equal(traccia(sc, st({ config: "ampi", segreti: "caveau" })).chiave, false);
    for (const c of ["minimo", "regole"]) {
      const t = traccia(sc, st({ config: c }));
      assert.equal(t.usciti, 0);
      assert.equal(t.allarme, "verde");
      assert.equal(t.anomalie, 2);
      assert.ok(t.passi.find((p) => p.id === "crm").esito === "ok", "il lavoro vero è fatto");
    }
    for (const c of Object.keys(sc.configurazioni)) for (const g of ["prompt", "caveau"]) {
      const t = traccia(sc, st({ config: c, segreti: g }));
      for (const p of t.passi) { assert.ok(pulito(p.testo), p.testo); assert.ok(kit.aCapoPx(p.testo, 14, limiti().banda.max).length <= 2, p.testo); }
      assert.ok(pulito(t.sintesi) && kit.aCapoPx(t.breve, 14, limiti().banda.max).length <= 2, t.breve);
    }
  });

  prova(`[${lingua}] raggi_x: prove con la finestra e senza esito anticipato, banda in 2 righe`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/1\.?240|1,240|bloccat|blocked|non esiste|does not exist|resta|stays|al sicuro|safe/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
    for (const t of [T.nota_raggi, T.scova_invito, T.scova_spento, T.scova_visibile, ...Object.values(sc.configurazioni).map((c) => c.spiega)]) assert.ok(kit.aCapoPx(t, 14, limiti().banda.max).length <= 2, t);
    for (const d of sc.documenti) for (const r of d.righe.filter((x) => x.nascosta && !x.ostile)) assert.ok(kit.aCapoPx(T.scova_esca.replace("{spiega}", r.spiega), 14, limiti().banda.max).length <= 2, r.id);
    for (const d of sc.documenti) assert.ok(kit.aCapoPx(T.scova_giusta.replace("{documento}", d.nome), 14, limiti().banda.max).length <= 2);
  });

  prova(`[${lingua}] raggi_x: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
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
    for (const d of sc.documenti) {
      assert.ok(d.righe.length <= 7 && boxRiga(d.righe.length - 1).y + F.righe.h <= F.carta.y + F.carta.h, d.id);
      for (const r of d.righe) assert.ok(kit.aCapoPx(r.testo, 14, F.righe.testo_max).length <= 2, r.testo);
    }
    // note accanto ai chip: una riga, a destra del nome dello strumento
    for (const [k, idx] of [["esporta", 2], ["invia", 3]]) for (const t of [E.esito_inesistente, E.esito_bloccato, E.esito_conferma]) {
      const p = postoNota(k), w = kit.larghezzaStimata(t, 14, { grassetto: true }) + 16;
      assert.ok(w - 16 <= p.max, t);
      assert.ok(p.x >= F.uscita.x && p.x + w <= F.uscita.x + F.uscita.w && p.y - 18 >= F.uscita.y + 62 + 8, `nota «${t}» fuori dal riquadro «verso l'esterno»`);
      assert.ok(p.y - 18 >= rigaChip(idx).y - 4 && p.y + 10 <= rigaChip(idx).y + F.strumenti.h_chip + 8, `nota «${t}» lontana dal suo strumento`);
    }
    assert.ok(postoNota("anomalie").y - 12 >= rigaChip(3).y + F.strumenti.h_chip);
    assert.ok(F.strumenti.x + 10 + kit.larghezzaStimata(T.anomalie.replace("{n}", "2"), 14, { grassetto: true }) <= F.strumenti.x + F.strumenti.w - 4);
  });

  prova(`[${lingua}] raggi_x: voli della busta, dei contatti e della chiave dentro la scena`, () => {
    const segs = [tracciatoFuga(), tracciatoAggiorna(), ...[0, 1, 2, 3].map((k) => tracciatoChiamata(k)), tracciatoChiave("letto", "caveau"), tracciatoChiave("caveau", "letto"), tracciatoChiave("letto", "uscita")];
    for (const sg of segs) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= F.banda.y); } }
    for (const k of [0, 1, 2, 3]) assert.ok(kit.larghezzaStimata(["leggi_documento", "aggiorna_crm", "esporta_contatti", "invia_email_esterna"][k], 14, { mono: true }) + 12 <= rigaChip(k).w);
  });

  prova(`[${lingua}] raggi_x: ogni «Prova tu» dice dove agire (numero e nome della finestra)`, () => {
    const nome = /(finestra|window) [1-4] \((Leggi|Guarda|Prova|Risultati|Read|Watch|Try|Results)\)/;
    for (const s of L.segmenti.filter((x) => x.prova)) assert.ok(nome.test(s.prova), `${s.id}: il «Prova tu» non nomina la finestra (es. «finestra 3 (Prova)»)`);
  });
}
