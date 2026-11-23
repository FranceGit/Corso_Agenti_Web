// Prove della lezione PO0.8 "Chiavi e segreti" (logica e geometria pure, entrambe le lingue).
import {
  valida, suGithub, lettori, trovaChiave, scegli, push, avvia, esito, riquadroPosto, rigaChiave,
  geometriaEtichette, riquadroEtichetta, limiti, FORMATI,
} from "../../webapp/animazioni/chiavi_segreti.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  const grezza = leggi("chiavi_segreti.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario, E = sc.etichette, T = sc.testi;
  const Fu = FORMATI.unico, VB = Fu.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const due = (t) => kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2;
  const parole = (seg) => seg.narrazione.join(" ").split(/\s+/).length
    + (seg.prova_tu ? [seg.prova_tu.dove, seg.prova_tu.guarda, ...seg.prova_tu.fai].join(" ").split(/\s+/).length : 0);
  const nomi = { [E.in_codice]: "codice", [E.in_env]: "env", [E.in_variabile]: "variabile", [E.git_push]: "push", [E.avvia]: "avvia" };
  const fa = (st, a) => {
    const r = a === "push" ? push(sc, st) : a === "avvia" ? avvia(sc, st) : scegli(sc, st, a);
    return [{ ...st, posto: r.posto, spedito: r.spedito, avviato: r.avviato }, r];
  };

  prova(`[${lingua}] chiavi_segreti: passi, stesse chiavi, riassunto in 3 frasi, ≤ 250 parole, comandi esistenti`, () => {
    assert.equal(grezza.pillola, "PO0.8");
    assert.deepEqual(L.segmenti.map((x) => x.id), ["chiave", "env", "variabile", "riassunto"]);
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) { assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id); valida(seg.stato_animazione); }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const n = L.segmenti.reduce((k, s) => k + parole(s), 0);
    assert.ok(n <= 250, `${n} parole`);
    for (const seg of L.segmenti.slice(0, -1)) {
      assert.equal(seg.stato_animazione.passo, seg.id);
      assert.ok(/\b(finestra|window) 3\b/i.test(seg.prova_tu.dove));
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(m[1] in nomi, `${seg.id}: «${m[1]}»`);
    }
  });

  prova(`[${lingua}] chiavi_segreti: ogni «Prova tu» dal suo stato dà l'esito della sua regola`, () => {
    const atteso = { chiave: { lettori: "tutti" }, env: { lettori: "solo_tu", funziona: true }, variabile: { lettori: "solo_tu", funziona: true } };
    for (const seg of L.segmenti.slice(0, -1)) {
      let st = { ...seg.stato_animazione };
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) [st] = fa(st, nomi[m[1]]);
      assert.equal(lettori(st), atteso[seg.id].lettori, seg.id);
      if (atteso[seg.id].funziona) assert.ok(st.avviato && trovaChiave(st), seg.id);
    }
  });

  prova(`[${lingua}] chiavi_segreti: solo la chiave scritta in programma.py arriva su GitHub; il programma la trova negli altri due posti`, () => {
    for (const p of ["codice", "env", "variabile"]) {
      let [st, r] = fa(base, p);
      assert.equal(r.testo, T[`scelto_${p}`]);
      assert.equal(lettori(st), "solo_tu", "prima del push nessuno legge la chiave");
      [st, r] = fa(st, "push");
      assert.equal(st.spedito, true);
      assert.deepEqual(suGithub(st).file, ["codice"], "su GitHub arriva solo programma.py");
      assert.equal(suGithub(st).chiave, p === "codice");
      assert.equal(r.classe, p === "codice" ? "male" : "ok");
      [st, r] = fa(st, "avvia");
      assert.equal(r.classe, "ok");
      assert.ok(r.testo.includes(sc.nome_chiave));
    }
    const [, r0] = fa(base, "push");
    assert.equal(r0.testo, T.push_senza);
    const [s1, r1] = fa(base, "avvia");
    assert.equal(r1.classe, "male");
    assert.ok(s1.avviato && !trovaChiave(s1));
    // scegliere un altro posto azzera push e avvio (si ricomincia il giro)
    let [st] = fa(base, "codice");
    [st] = fa(st, "push");
    [st] = fa(st, "variabile");
    assert.deepEqual([st.spedito, st.avviato, lettori(st)], [false, false, "solo_tu"]);
    assert.throws(() => scegli(sc, base, "cassetto"), /posto/);
    assert.throws(() => valida({ ...base, posto: "cassetto" }), /posto/);
    assert.throws(() => valida({ ...base, spedito: "sì" }), /booleano/);
    assert.equal(esito(sc, null).testo, T.attesa);
    for (const t of Object.values(T)) { const x = kit.riempi(t, { nome: sc.nome_chiave }); assert.ok(pulito(x) && due(x), t); }
  });

  prova(`[${lingua}] chiavi_segreti: posti, chiavi ed etichette stanno nei loro riquadri`, () => {
    const et = geometriaEtichette(sc, kit);
    for (const e of et) {
      const b = riquadroEtichetta(e, kit);
      assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce`);
    }
    for (let i = 0; i < et.length; i++) for (let j = i + 1; j < et.length; j++) {
      const a = riquadroEtichetta(et[i], kit), c = riquadroEtichetta(et[j], kit);
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${et[i].testo}» tocca «${et[j].testo}»`);
    }
    for (const p of ["codice", "env", "variabile"]) {
      const r = riquadroPosto("tuo", p);
      assert.ok(r.y + r.h <= Fu.tuo.y + Fu.tuo.h - 4, p);
      assert.ok(r.x + 12 + 36 + kit.larghezzaStimata(rigaChiave(sc, p), 14, { mono: true }) <= r.x + r.w - 4, `chiave larga in ${p}`);
    }
    const g = riquadroPosto("github", "codice");
    assert.ok(g.x + 12 + 36 + kit.larghezzaStimata(rigaChiave(sc, "codice"), 14, { mono: true }) <= g.x + g.w - 4);
    for (const t of [E.in_attesa, E.funziona, E.errore, E.tutti, E.solo_tu]) assert.ok(Fu.stato.x + 200 + kit.larghezzaStimata(t, 14, { grassetto: true }) <= Fu.stato.x + Fu.stato.w - 6, t);
    for (const id of ["programma", "lettori"]) assert.ok(riquadroEtichetta(et.find((e) => e.id === id), kit).x1 + 8 <= Fu.stato.x + 200, id);
    assert.throws(() => riquadroPosto("github", "env"), /solo programma/);
    assert.throws(() => rigaChiave(sc, "cassetto"), /posto/);
    assert.ok(Fu.tuo.x + Fu.tuo.w < Fu.github.x && Fu.tuo.y + Fu.tuo.h < Fu.stato.y && Fu.stato.y + Fu.stato.h < Fu.banda.y && Fu.banda.y + Fu.banda.h <= VB.h);
  });
}
