// Prove della lezione PO0.5 "Il terminale" (logica e geometria pure, entrambe le lingue).
import {
  pulisci, esegui, eseguiStoria, righeTerminale, ultimoEsito, esito, yRiga, geometriaEtichette, riquadroEtichetta, limiti, FORMATI,
} from "../../webapp/animazioni/terminale_guidato.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  const grezza = leggi("terminale_guidato.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario, E = sc.etichette, T = sc.testi;
  const Fu = FORMATI.unico, VB = Fu.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const due = (t) => kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2;
  const parole = (seg) => seg.narrazione.join(" ").split(/\s+/).length
    + (seg.prova_tu ? [seg.prova_tu.dove, seg.prova_tu.guarda, ...seg.prova_tu.fai].join(" ").split(/\s+/).length : 0);

  prova(`[${lingua}] terminale_guidato: passi, stesse chiavi, riassunto in 3 frasi, ≤ 250 parole, «Invio» esiste`, () => {
    assert.equal(grezza.pillola, "PO0.5");
    assert.deepEqual(L.segmenti.map((x) => x.id), ["comando", "esito", "errore", "riassunto"]);
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) { assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id); eseguiStoria(sc, seg.stato_animazione.storia); }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const n = L.segmenti.reduce((k, s) => k + parole(s), 0);
    assert.ok(n <= 250, `${n} parole`);
    for (const seg of L.segmenti.slice(0, -1)) {
      assert.equal(seg.stato_animazione.passo, seg.id);
      assert.ok(/\b(finestra|window) 3\b/i.test(seg.prova_tu.dove));
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.equal(m[1], E.invio, `${seg.id}: «${m[1]}»`);
    }
  });

  prova(`[${lingua}] terminale_guidato: i comandi del «Prova tu» danno le risposte attese, nell'ordine scritto`, () => {
    // passo comando: python --version risponde e lascia 0
    const p = esegui(sc, "python --version", 0);
    assert.equal(p.tipo, "ok");
    assert.equal(p.esito, 0);
    assert.match(p.righe[0], /^Python \d+\.\d+/);
    // passo esito: echo $? dopo python --version scrive 0
    const e = eseguiStoria(sc, [...L.segmenti[1].stato_animazione.storia, "echo $?"]).at(-1);
    assert.deepEqual([e.tipo, e.righe[0]], ["esito", "0"]);
    // passo errore: pyton --version → command not found, 127; echo $? lo scrive
    const r = eseguiStoria(sc, [...L.segmenti[2].stato_animazione.storia, "pyton --version", "echo $?"]);
    assert.equal(r.at(-2).tipo, "errore");
    assert.equal(r.at(-2).esito, 127);
    assert.match(r.at(-2).righe[0], /pyton: command not found/);
    assert.equal(r.at(-1).righe[0], "127");
    assert.equal(r.at(-1).esito, 0, "echo $? stesso riesce: il suo codice è 0");
    // il suggerimento nomina solo comandi che il terminale conosce
    for (const c of ["python --version", "ls", "echo $?"]) { assert.ok(E.suggerimento.includes(c)); assert.notEqual(esegui(sc, c, 0).tipo, "errore", c); }
  });

  prova(`[${lingua}] terminale_guidato: spazi tolti, vuoto rifiutato, esiti e spia coerenti`, () => {
    assert.equal(pulisci("  python   --version "), "python --version");
    assert.equal(esegui(sc, " ls ", 0).tipo, "ok");
    assert.throws(() => esegui(sc, "   ", 0), /vuoto/);
    assert.throws(() => esegui(sc, "echo $?", undefined), /senza un comando/);
    assert.equal(eseguiStoria(sc, ["echo $?"])[0].righe[0], "0", "terminale appena aperto: echo $? scrive 0");
    assert.equal(ultimoEsito(sc, []), null);
    assert.equal(ultimoEsito(sc, ["pyton"]), 127);
    assert.deepEqual(esito(sc, []), { classe: "neutro", testo: T.attesa });
    assert.equal(esito(sc, [], true).testo, T.vuoto);
    assert.equal(esito(sc, ["python --version"]).classe, "ok");
    assert.equal(esito(sc, ["pyton --version"]).classe, "male");
    assert.equal(esito(sc, ["pyton --version", "echo $?"]).classe, "avviso");
    assert.equal(esito(sc, ["ls", "echo $?"]).classe, "ok");
    for (const t of [T.attesa, T.vuoto, esito(sc, ["python --version"]).testo, esito(sc, ["pytonnnnnnnn --version"]).testo, esito(sc, ["x", "echo $?"]).testo]) assert.ok(pulito(t) && due(t), t);
  });

  prova(`[${lingua}] terminale_guidato: il terminale mostra le ultime righe, sempre con il segno di attesa in fondo, e tutto sta nella scena`, () => {
    const lunga = ["python --version", "ls", "pyton --version", "echo $?", "ls", "python --version", "echo $?", "ls"];
    const r = righeTerminale(sc, lunga);
    assert.equal(r.length, sc.righe_max);
    assert.equal(r.at(-1).tipo, "attesa");
    assert.equal(r.at(-1).testo, sc.prompt);
    assert.ok(yRiga(sc.righe_max - 1) + 6 <= Fu.terminale.y + Fu.terminale.h, "righe oltre il fondo del terminale");
    for (const x of righeTerminale(sc, [...lunga, "pytonnnnnnnn --version"])) assert.ok(kit.larghezzaStimata(x.testo, 14, { mono: true }) <= limiti().riga.max, x.testo);
    for (const e of geometriaEtichette(sc, kit)) { const b = riquadroEtichetta(e, kit); assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0, e.testo); }
    const spia = geometriaEtichette(sc, kit).find((e) => e.id === "spia");
    assert.ok(riquadroEtichetta(spia, kit).x1 + 10 + kit.larghezzaStimata(E.spia_vuota, 14, { grassetto: true }) <= Fu.spia.x + Fu.spia.w - 14, "spia: titolo e «nessun comando» si toccano");
    assert.ok(Fu.terminale.y + Fu.terminale.h < Fu.spia.y && Fu.spia.y + Fu.spia.h < Fu.banda.y && Fu.banda.y + Fu.banda.h <= VB.h);
  });
}
