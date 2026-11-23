// Prove della lezione PO0.1 "Le quattro finestre della lezione" (logica e geometria pure, entrambe le lingue).
import {
  esito, premi, ordine, testoMostra, testoTappa, coloreDi, finestraDi, zona, pulsanteFinto, tracciatoPremi,
  geometriaEtichette, riquadroEtichetta, limiti, FORMATI,
} from "../../webapp/animazioni/quattro_finestre.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  const grezza = leggi("quattro_finestre.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario, E = sc.etichette, T = sc.testi;
  const VB = FORMATI.unico.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const due = (t) => kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2;
  const parole = (seg) => seg.narrazione.join(" ").split(/\s+/).length
    + (seg.prova_tu ? [seg.prova_tu.dove, seg.prova_tu.guarda, ...seg.prova_tu.fai].join(" ").split(/\s+/).length : 0);

  prova(`[${lingua}] quattro_finestre: passi, stesse chiavi, riassunto in 3 frasi, ≤ 250 parole, «Prova tu» in tre parti`, () => {
    assert.equal(grezza.pillola, "PO0.1");
    assert.deepEqual(L.segmenti.map((x) => x.id), ["finestre", "lampadina", "scheda", "riassunto"]);
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(!L.segmenti.at(-1).prova_tu && !L.segmenti.at(-1).prova);
    const n = L.segmenti.reduce((k, s) => k + parole(s), 0);
    assert.ok(n <= 250, `${n} parole`);
    for (const seg of L.segmenti.slice(0, -1)) {
      assert.equal(seg.stato_animazione.passo, seg.id);
      assert.ok(seg.prova_tu && seg.prova_tu.fai.length >= 1 && !seg.prova, seg.id);
      assert.ok(/\b(finestra|window) 3\b/i.test(seg.prova_tu.dove), `${seg.id}: «dove» senza la finestra 3`);
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok([E.mostra, E.accendi, E.spegni, E.segui, E.da_capo].includes(m[1]), `${seg.id}: «${m[1]}» non è un comando`);
    }
    assert.ok(!/\buscit[ae]\b/i.test(JSON.stringify(L)));
  });

  prova(`[${lingua}] quattro_finestre: stato iniziale in attesa, finestre mostrate in ordine di numero`, () => {
    assert.deepEqual(esito(sc, base), { classe: "neutro", testo: T.attesa });
    for (let k = 1; k < sc.finestre.length; k++) {
      const e = esito(sc, { ...base, mostrate: k });
      assert.equal(e.classe, "neutro");
      assert.ok(e.testo.includes(String(k)) && pulito(e.testo) && due(e.testo), e.testo);
    }
    assert.equal(esito(sc, { ...base, mostrate: 4 }).testo, T.mostra_fine);
    assert.throws(() => testoMostra(sc, 9), /numero 9/);
    assert.deepEqual(sc.finestre.map((f) => f.numero), [1, 2, 3, 4]);
  });

  prova(`[${lingua}] quattro_finestre: la lampadina cambia solo se serve, e la frase lo dice`, () => {
    assert.deepEqual(premi(sc, false, "accendi"), { lampadina: true, cambia: true, testo: T.accesa });
    assert.deepEqual(premi(sc, true, "accendi"), { lampadina: true, cambia: false, testo: T.gia_accesa });
    assert.deepEqual(premi(sc, true, "spegni"), { lampadina: false, cambia: true, testo: T.spenta });
    assert.deepEqual(premi(sc, false, "spegni"), { lampadina: false, cambia: false, testo: T.gia_spenta });
    assert.throws(() => premi(sc, false, "rompi"), /azione sconosciuta/);
    const st = { ...base, passo: "lampadina" };
    assert.equal(esito(sc, st).testo, T.attesa);
    assert.equal(esito(sc, { ...st, premuto: "accendi", lampadina: true }).testo, T.accesa);
    assert.equal(esito(sc, { ...st, premuto: "accendi", lampadina: true, cambio: false }).testo, T.gia_accesa);
    assert.equal(esito(sc, { ...st, premuto: "spegni", lampadina: false }).testo, T.spenta);
    assert.equal(esito(sc, { ...st, premuto: "spegni", lampadina: false, cambio: false }).testo, T.gia_spenta);
    for (const t of [T.accesa, T.spenta, T.gia_accesa, T.gia_spenta, T.attesa, T.mostra_fine, T.ordine_fine]) assert.ok(pulito(t) && due(t), t);
    // le frasi della finestra 4 in piccolo stanno nella zona
    for (const t of [T.mini_accesa, T.mini_spenta]) assert.ok(kit.aCapoPx(t, 14, limiti().mini.max, { grassetto: true }).length <= limiti().mini.righe, t);
  });

  prova(`[${lingua}] quattro_finestre: l'ordine di un passo visita ogni finestra una volta (leggi, agisci, guarda)`, () => {
    const o = ordine(sc);
    assert.equal(o[0], "leggi");
    assert.ok(o.indexOf("prova") < o.indexOf("guarda") && o.indexOf("guarda") < o.indexOf("risultati"));
    const st = { ...base, passo: "scheda" };
    for (let k = 1; k < 4; k++) assert.equal(esito(sc, { ...st, visitate: k }).testo, testoTappa(sc, k));
    assert.equal(esito(sc, { ...st, visitate: 4 }).testo, T.ordine_fine);
    assert.throws(() => ordine({ ...sc, ordine: ["leggi", "leggi", "prova", "guarda"] }), /una volta/);
    assert.throws(() => finestraDi(sc, "quinta"), /sconosciuta/);
  });

  prova(`[${lingua}] quattro_finestre: testo in scena ≥ ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni; colori dalla palette`, () => {
    const et = geometriaEtichette(sc, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of et) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < et.length; i++) for (let j = i + 1; j < et.length; j++) {
      const a = et[i].b, c = et[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${et[i].e.testo}» tocca «${et[j].e.testo}»`);
    }
    for (const f of sc.finestre) assert.ok(coloreDi(sc, f.id, kit) in kit.PALETTE);
    assert.throws(() => coloreDi({ ...sc, finestre: sc.finestre.map((f) => ({ ...f, colore: "viola" })) }, "leggi", kit), /palette/);
    assert.throws(() => coloreDi({ ...sc, finestre: sc.finestre.map((f) => ({ ...f, colore: "" })) }, "leggi", kit), /manca il colore/);
    // le zone non si toccano e stanno sopra la banda; il volo del pallino resta nella scena
    const ids = Object.keys(FORMATI.unico.zone);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = zona(ids[i]), c = zona(ids[j]);
      assert.ok(!(a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h), `${ids[i]} tocca ${ids[j]}`);
      assert.ok(a.y + a.h < FORMATI.unico.banda.y);
    }
    for (const i of [0, 1]) {
      const p = pulsanteFinto(i), z = zona("prova");
      assert.ok(p.y + p.h <= z.y + z.h - 4);
      const tr = tracciatoPremi(i);
      for (const parte of [tr.andata, tr.ritorno]) { const t = kit.tracciato(parte); for (let k = 0; k <= 20; k++) { const q = t.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= FORMATI.unico.banda.y, `volo ${i}`); } }
    }
    assert.throws(() => zona("quinta"), /sconosciuta/);
  });
}
