// Prove della lezione PO0.7 "Il Codespace passo per passo" (logica e geometria pure, entrambe le lingue).
import {
  ore, indirizzoDi, valida, azione, esito, geometriaEtichette, riquadroEtichetta, limiti, FORMATI,
} from "../../webapp/animazioni/codespace_passi.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  const grezza = leggi("codespace_passi.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario, E = sc.etichette, T = sc.testi;
  const Fu = FORMATI.unico, VB = Fu.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const due = (t) => kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2;
  const parole = (seg) => seg.narrazione.join(" ").split(/\s+/).length
    + (seg.prova_tu ? [seg.prova_tu.dove, seg.prova_tu.guarda, ...seg.prova_tu.fai].join(" ").split(/\s+/).length : 0);
  const nomi = { [E.code]: "code", [E.codespaces]: "codespaces", [E.create]: "create", [E.terminale]: "terminale", [E.chiudi]: "chiudi", [E.passano]: "passano", [E.stop]: "stop" };
  const fa = (st, a) => { const r = azione(sc, st, a); return [{ ...st, schermata: r.schermata, terminale: r.terminale, acceso: r.acceso, mezzore: r.mezzore }, r]; };

  prova(`[${lingua}] codespace_passi: passi, stesse chiavi, riassunto in 3 frasi, ≤ 250 parole, pulsanti veri di GitHub`, () => {
    assert.equal(grezza.pillola, "PO0.7");
    assert.deepEqual(L.segmenti.map((x) => x.id), ["apri", "pronto", "ferma", "riassunto"]);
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
    // i nomi dei pulsanti di GitHub restano in inglese in tutte le lingue (sono quelli che lo studente vede)
    assert.deepEqual([E.code, E.codespaces, E.create, E.stop], ["Code", "Codespaces", "Create codespace", "Stop codespace"]);
  });

  prova(`[${lingua}] codespace_passi: ogni «Prova tu» funziona dal suo stato e porta allo stato seguente`, () => {
    let fine = null;
    for (const seg of L.segmenti.slice(0, -1)) {
      let st = { ...seg.stato_animazione };
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) {
        const [st2, r] = fa(st, nomi[m[1]]);
        assert.notEqual(r.testo, T.fuori_ordine, `${seg.id}: «${m[1]}» fuori ordine`);
        st = st2;
      }
      if (seg.id === "apri") assert.deepEqual([st.schermata, st.acceso], ["editor", true]);
      if (seg.id === "pronto") assert.equal(st.terminale, true);
      fine = st;
    }
    const ult = L.segmenti.at(-1).stato_animazione;
    assert.deepEqual([fine.schermata, fine.acceso, fine.mezzore], [ult.schermata, ult.acceso, ult.mezzore]);
  });

  prova(`[${lingua}] codespace_passi: l'ordine dei pulsanti conta; le ore salgono solo da acceso, anche a browser chiuso`, () => {
    assert.equal(azione(sc, base, "create").testo, T.fuori_ordine);
    assert.equal(azione(sc, base, "codespaces").testo, T.fuori_ordine);
    assert.equal(azione(sc, base, "terminale").testo, T.fuori_ordine);
    let [st] = fa(base, "code");
    [st] = fa(st, "codespaces");
    let r;
    [st, r] = fa(st, "create");
    assert.equal(r.testo, T.creato);
    assert.equal(st.mezzore, 0);
    [st, r] = fa(st, "passano");
    assert.equal(st.mezzore, 1);
    assert.ok(r.testo.includes(ore(sc, 1)));
    [st, r] = fa(st, "chiudi");
    assert.equal(st.acceso, true, "chiudere il browser non ferma il Codespace");
    [st] = fa(st, "passano");
    assert.equal(st.mezzore, 2, "a browser chiuso le ore salgono ancora");
    [st, r] = fa(st, "stop");
    assert.deepEqual([st.acceso, st.schermata, r.testo], [false, "lista", T.fermato]);
    [st, r] = fa(st, "passano");
    assert.equal(st.mezzore, 2, "fermo: le ore non salgono");
    assert.ok(r.testo.includes(ore(sc, 2)));
    assert.equal(azione(sc, st, "stop").testo, T.gia_fermo);
    assert.equal(azione(sc, { ...st, schermata: "chiusa" }, "chiudi").testo, T.fuori_ordine);
    assert.equal(ore(sc, 3), `1${sc.separatore_decimale}5`);
    assert.equal(ore(sc, 4), "2");
    assert.throws(() => ore(sc, -1), /mezzore/);
    assert.throws(() => ore({ ...sc, separatore_decimale: "" }, 1), /separatore/);
    assert.throws(() => azione(sc, base, "spegni"), /sconosciuta/);
    assert.throws(() => valida({ ...base, terminale: true }), /terminale/);
    assert.throws(() => valida({ ...base, schermata: "editor", acceso: false }), /acceso/);
    assert.throws(() => valida({ ...base, schermata: "altrove" }), /schermata/);
    assert.equal(esito(sc, null).testo, T.attesa);
    for (const t of Object.values(T)) { const x = kit.riempi(t, { ore: "12,5" }); assert.ok(pulito(x) && due(x), t); }
  });

  prova(`[${lingua}] codespace_passi: indirizzi completi (https://) e dentro la barra; etichette di ogni schermata al loro posto`, () => {
    for (const sch of ["repo", "menu", "tab", "prepara", "editor", "lista"]) {
      const ind = indirizzoDi(sc, sch);
      assert.match(ind, /^https:\/\//, sch);
      assert.ok(kit.larghezzaStimata(ind, 14, { mono: true }) <= limiti().indirizzo.max, `indirizzo lungo: ${ind}`);
    }
    assert.equal(indirizzoDi(sc, "chiusa"), "");
    assert.throws(() => indirizzoDi(sc, "altrove"), /schermata/);
    const et = geometriaEtichette(sc, kit);
    for (const e of et) {
      const b = riquadroEtichetta(e, kit);
      assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (const sch of ["repo", "menu", "tab", "prepara", "editor", "chiusa", "lista"]) {
      const qui = et.filter((e) => e.in.includes(sch)).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (let i = 0; i < qui.length; i++) for (let j = i + 1; j < qui.length; j++) {
        const a = qui[i].b, c = qui[j].b;
        assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `${sch}: «${qui[i].e.testo}» tocca «${qui[j].e.testo}»`);
      }
    }
    // contatore: titolo, valore e stato non si toccano
    const tit = riquadroEtichetta(et.find((e) => e.id === "contatore"), kit);
    assert.ok(tit.x1 + 10 <= Fu.contatore.x + 260, "contatore: titolo sul valore");
    for (const t of [E.acceso, E.fermo]) assert.ok(Fu.contatore.x + Fu.contatore.w - 102 + kit.larghezzaStimata(t, 14, { grassetto: true }) <= Fu.contatore.x + Fu.contatore.w - 6, t);
    assert.ok(Fu.browser.y + Fu.browser.h < Fu.contatore.y && Fu.contatore.y + Fu.contatore.h < Fu.banda.y && Fu.banda.y + Fu.banda.h <= VB.h);
    // i file del repo stanno a sinistra del menu di «Code» e sopra il fondo della pagina
    sc.file_repo.forEach((f, i) => { assert.ok(Fu.browser.x + 22 + kit.larghezzaStimata(f, 14, { mono: true }) < Fu.menu.x - 8, f); assert.ok(Fu.browser.y + Fu.barra.h + 62 + i * 26 < Fu.browser.y + Fu.browser.h - 6, f); });
  });
}
