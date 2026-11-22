// Prove della lezione PO8.4 "Dal fuoco al registro" (logica e geometria pure, entrambe le lingue).
import { simulaMossa, esitoCancello, passaCancello, esito, verifica, plurale, euro, stazione, fermata, postoRegistro, contenitore, origine, limiti, geometriaEtichette, riquadroEtichetta, VIEWBOX, GEO } from "../../webapp/animazioni/fuoco_registro.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "fuoco_registro: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("fuoco_registro.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;

  prova(`[${lingua}] fuoco_registro: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      assert.ok(esito(sc, seg.stato_animazione).testo);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
      n += seg.narrazione.reduce((t, x) => t + parole(x), 0) + (seg.prova ? parole(seg.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
  });

  prova(`[${lingua}] fuoco_registro: le tre prime mosse, i contatori e le quote`, () => {
    const c = simulaMossa(sc, "correggi"), i = simulaMossa(sc, "indietro"), s = simulaMossa(sc, "spegni");
    assert.ok(c.finale.costo > i.finale.costo * 10, "correggere subito brucia molto di piu'");
    assert.equal(c.finale.lead, 0);
    assert.equal(i.finale.lead, 0);
    assert.equal(i.finale.quota, 0);
    assert.equal(i.finale.allarme, false);
    assert.equal(s.finale.costo, i.finale.costo);
    assert.ok(s.finale.lead > 0);
    assert.equal(s.finale.stato, "spenta");
    assert.equal(c.minuti[1].stato, "in_modifica");
    for (const m of ["correggi", "indietro", "spegni"]) for (let k = 1; k < c.minuti.length; k++) { const x = simulaMossa(sc, m).minuti; assert.ok(x[k].costo >= x[k - 1].costo && x[k].lead >= x[k - 1].lead, "i contatori non scendono"); }
    assert.equal(new Set(["correggi", "indietro", "spegni"].map((m) => esito(sc, st({ mossa: m })).classe)).size, 3);
    assert.equal(esito(sc, st({ mossa: "indietro" })).classe, "ok");
    assert.ok(esito(sc, st({ mossa: "indietro" })).testo.includes(euro(sc, i.finale.costo)));
    // impatto dichiarato nel registro coerente con il costo al minuto
    assert.ok(sc.registro[0].testo.includes(euro(sc, 26 * sc.simulazione.costo_al_minuto).replace("€", "").trim()));
  });

  prova(`[${lingua}] fuoco_registro: il cancello di O7 con e senza il caso dell'incidente`, () => {
    assert.equal(esitoCancello(sc, "1.4.1", true), "promossa");
    assert.equal(esitoCancello(sc, "1.4.0", true), "fermata");
    assert.equal(esitoCancello(sc, "1.4.1", false), "cieca");
    assert.equal(esitoCancello(sc, "1.4.0", false), "regressione");
    assert.ok(!passaCancello("fermata") && passaCancello("regressione"));
    const cl = (r, c) => esito(sc, st({ fase: "cancello", ricetta: r, caso_nel_set: c })).classe;
    assert.deepEqual([cl("1.4.1", true), cl("1.4.0", true), cl("1.4.1", false), cl("1.4.0", false)], ["ok", "ok", "avviso", "male"]);
  });

  prova(`[${lingua}] fuoco_registro: registro e frasi senza colpe`, () => {
    assert.equal(esito(sc, st({ fase: "registro", composto: false })).tipo, "vuoto");
    assert.equal(esito(sc, st({ fase: "registro", composto: true })).tipo, "composto");
    assert.equal(sc.frasi.filter((f) => f.senza_colpe).length, 2);
    for (const f of sc.frasi) {
      const e = esito(sc, st({ fase: "frase", frase: f.id }));
      assert.equal(e.tipo, f.senza_colpe ? "sistema" : "colpa");
      assert.ok(e.testo.includes(f.azione));
      if (f.senza_colpe) assert.ok(/\.json|\.jsonl/.test(f.azione), `${f.id}: l'azione deve nominare un file`);
    }
    assert.equal(sc.registro.filter((p) => p.da).length, 3);
  });

  prova(`[${lingua}] fuoco_registro: Decidi tu senza sequenze indovinabili, plurali corretti`, () => {
    const ids = sc.categorie.map((k) => k.id);
    for (const c of sc.casi) assert.ok(ids.includes(c.migliore));
    for (const k of ids) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, k])) })).giuste <= 2, `sempre «${k}»`);
    const seq = sc.casi.map((c) => c.migliore);
    assert.ok(!seq.every((x, i) => i < 2 || x === seq[i - 2]), "risposte a ciclo");
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
    const quattro = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    quattro[sc.casi[0].id] = "proposito";
    assert.ok(verifica(sc, st({ scelte: quattro })).sintesi.startsWith(lingua === "it" ? "1 errore " : "1 mistake "));
    assert.equal(plurale(T, "ver_errori", 2, { totali: 5 }).split(" ")[1], lingua === "it" ? "errori" : "mistakes");
  });

  prova(`[${lingua}] fuoco_registro: il «Prova tu» non anticipa il risultato`, () => {
    for (const seg of L.segmenti.filter((x) => x.prova)) for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(!seg.prova.includes(T[k].replace(/\{\w+\}/g, "").trim()), `${seg.id}: «${T[k]}»`);
  });

  prova(`[${lingua}] fuoco_registro: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni; testi dinamici al loro posto`, () => {
    const et = geometriaEtichette(sc);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    const LI = limiti();
    const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);
    assert.ok(w(euro(sc, simulaMossa(sc, "correggi").finale.costo), 26, { grassetto: true }) <= LI.numero.max);
    assert.ok(w(String(simulaMossa(sc, "spegni").finale.lead), 26, { grassetto: true }) <= LI.numero_lead.max);
    for (const t of [sc.etichette.in_modifica, sc.etichette.spento]) assert.ok(w(t, 14, { grassetto: true }) <= LI.stato_produzione.max, t);
    for (const t of [sc.etichette.allarme, sc.etichette.allarme_spento]) assert.ok(34 + w(t, 14, { grassetto: true }) <= GEO.cruscotto.w - 8, t);
    for (const t of [...sc.ricette, sc.etichette.con_caso, sc.etichette.senza_caso, sc.etichette.verde, sc.etichette.rosso]) assert.ok(w(t) <= LI.etichetta_stazione.max, t);
    for (const p of sc.registro) assert.ok(w(p.testo) <= LI.posto.max, p.testo);
    for (const f of sc.frasi) { assert.ok(w(f.azione) <= LI.posto.max, f.azione); assert.ok(kit.aCapoPx(f.testo, 14, LI.frase.max, { grassetto: true }).length <= LI.frase.righe); }
    for (const c of sc.casi) assert.ok(kit.aCapoPx(c.testo, 14, LI.voce.max, { grassetto: true }).length <= LI.voce.righe, c.testo);
    for (const k of sc.categorie) assert.ok(kit.aCapoPx(k.nome, 14, LI.contenitore.max, { grassetto: true }).length <= LI.contenitore.righe, k.nome);
    // pila dei gettoni nel contenitore: al massimo tutte e cinque le voci nello stesso contenitore
    sc.categorie.forEach((k, i) => {
      const r = contenitore(i);
      const n = sc.casi.filter((c) => c.migliore === k.id).length;
      const righe = kit.aCapoPx(k.nome, 14, LI.contenitore.max, { grassetto: true }).length;
      assert.ok(r.y + 30 + righe * 18 + (n - 1) * 20 + 8 <= r.y + r.h, `contenitore ${k.id}: la pila esce`);
    });
    for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(kit.aCapoPx(kit.riempi(T[k], { q: 5 }), 14, LI.banda.max, { grassetto: true }).length <= 2);
    for (let i = 0; i < 4; i++) { const r = stazione(i); assert.ok(r.x + r.w <= VIEWBOX.w - 6 && fermata(i).y > r.y + r.h); }
    for (let i = 0; i < 4; i++) { const r = postoRegistro(i); assert.ok(r.y + r.h <= GEO.registro.y + GEO.registro.h && r.x + r.w <= GEO.registro.x + GEO.registro.w); }
    for (const d of ["cruscotto", "produzione", "strada"]) { const o = origine(d); assert.ok(o.x > 0 && o.x < VIEWBOX.w && o.y > 0 && o.y < GEO.registro.y); }
  });
}
