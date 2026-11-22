// Prove della lezione PO7.3 "Il casello prima della produzione" (logica pura, entrambe le lingue).
import { corrisponde, parte, minuti, corsa, righeWorkflow, yamlFile, verifica, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, tappe, tracciatoStrada, tracciatoSorpasso, sbarra } from "../../webapp/animazioni/casello_rilascio.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "casello_rilascio: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("casello_rilascio.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const VB = FORMATI.unico.vb;
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  const caratteri = Math.floor((FORMATI.unico.yaml.w - 24) / (0.62 * 14));

  prova(`[${lingua}] casello_rilascio: segmenti validi, stesse chiavi, riassunto in 3 frasi, un passo per vista`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["paths", "continua", "needs", "minuti", "decidi"]);
  });

  prova(`[${lingua}] casello_rilascio: il filtro paths decide se il workflow parte`, () => {
    assert.ok(corrisponde("**.py", "strumenti/a.py") && !corrisponde("**.py", "README.md"));
    assert.ok(corrisponde("istruzioni/**", "istruzioni/1.4.0.md") && !corrisponde("istruzioni/**", "ricetta.json"));
    assert.ok(corrisponde("ricetta.json", "ricetta.json"));
    assert.equal(parte(sc, st({ paths: "py" }), "istruzioni"), false);
    assert.equal(parte(sc, st({ paths: "completo" }), "istruzioni"), true);
    assert.equal(parte(sc, st({ paths: "completo" }), "casi"), true);
    assert.equal(parte(sc, st({ paths: "completo" }), "readme"), false);
    assert.equal(corsa(sc, st({ paths: "py" }), "istruzioni").tipo, "senza_controllo");
    assert.equal(corsa(sc, st({ paths: "py" }), "readme").tipo, "nessun_bisogno");
    for (const p of ["ricetta.json", "istruzioni/**", "strumenti/**", "valutazione/**", "**.py"]) assert.ok(sc.filtri.completo.includes(p), p);
  });

  prova(`[${lingua}] casello_rilascio: continue-on-error e needs decidono se una valutazione rossa arriva in produzione`, () => {
    const c = (d) => corsa(sc, st({ paths: "completo", ...d }), "istruzioni");
    assert.equal(c({}).tipo, "bloccato");
    assert.equal(c({}).rilascio, false);
    assert.equal(c({ continua: true }).tipo, "sfondato");
    assert.equal(c({ continua: true }).rilascio, true);
    assert.equal(c({ needs: false }).tipo, "sorpasso");
    assert.equal(c({ needs: false }).rilascio, true);
    assert.equal(corsa(sc, st({ paths: "completo" }), "strumento").tipo, "rilasciato");
    assert.equal(corsa(sc, st({ paths: "completo" }), "istruzioni").classe, "ok");
    assert.equal(c({ continua: true }).classe, "male");
  });

  prova(`[${lingua}] casello_rilascio: minuti solo nei repo privati, timeout contro il predefinito di 360`, () => {
    const m = sc.minuti;
    assert.equal(m.predefinito, 360);
    assert.ok(m.timeout < m.predefinito);
    assert.equal(minuti(sc, st({ paths: "completo", repo: "privato", timeout: true }), "ciclo"), m.timeout);
    assert.equal(minuti(sc, st({ paths: "completo", repo: "privato", timeout: false }), "ciclo"), m.predefinito);
    assert.equal(minuti(sc, st({ paths: "completo", repo: "pubblico", timeout: false }), "ciclo"), 0);
    assert.equal(corsa(sc, st({ paths: "completo", timeout: true }), "ciclo").tipo, "tagliato");
    assert.equal(corsa(sc, st({ paths: "completo", timeout: false }), "ciclo").tipo, "consumato");
    assert.ok(narr("minuti").includes(String(m.predefinito)) && narr("minuti").includes(String(m.timeout)));
    assert.ok(/2[.,]000/.test(narr("minuti")) && m.credito_stima === 2000);
  });

  prova(`[${lingua}] casello_rilascio: righe del workflow nella striscia (al massimo ${FORMATI.unico.yaml.righe_max}) e file completo leggibile`, () => {
    for (const s of [st({}), st({ paths: "completo", continua: true, needs: false, timeout: false })]) {
      const r = righeWorkflow(sc, s, caratteri);
      assert.ok(r.length <= FORMATI.unico.yaml.righe_max, `${r.length} righe`);
      for (const x of r) assert.ok(kit.larghezzaStimata(x.testo, 14, { mono: true }) <= limiti().yaml.max, x.testo);
    }
    const tutti = st({ paths: "completo", continua: true, needs: true, timeout: true });
    for (const parteYaml of ["on", "jobs"]) {
      const righe = yamlFile(sc, tutti, parteYaml);
      assert.ok(56 + righe.length * 18 <= VB.h - 48 - 28, `${parteYaml}: troppe righe (${righe.length})`);
      for (const r of righe) assert.ok(kit.larghezzaStimata(r.testo, 14, { mono: true }) <= VB.w - 48 - 40, r.testo);
    }
    const jobs = yamlFile(sc, st({ continua: false, needs: false, timeout: false }), "jobs").map((r) => r.testo).join("\n");
    assert.ok(!jobs.includes("continue-on-error") && !jobs.includes("needs") && !jobs.includes("timeout-minutes"));
    assert.ok(yamlFile(sc, tutti, "jobs").some((r) => r.testo.includes(`timeout-minutes: ${sc.minuti.timeout}`)));
    assert.ok(yamlFile(sc, tutti, "jobs").some((r) => r.testo.includes("actions/checkout@v7")));
    assert.ok(yamlFile(sc, tutti, "jobs").some((r) => r.testo.includes("ASSISTENTE_BACKEND: finto")));
  });

  prova(`[${lingua}] casello_rilascio: Decidi tu coerente con le corse e senza sequenze indovinabili`, () => {
    const tutte = Object.fromEntries(sc.workflow.map((w) => [w.id, w.falla]));
    assert.equal(verifica(sc, st({ scelte: tutte })).giuste, sc.workflow.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const f of sc.falle) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.workflow.map((w) => [w.id, f])) })).giuste <= 1, f);
    const seq = sc.workflow.map((w) => w.falla);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    const atteso = { nessuna: ["bloccato"], paths: ["senza_controllo"], continua: ["sfondato"], needs: ["sorpasso"] };
    for (const w of sc.workflow) assert.ok(atteso[w.falla].includes(corsa(sc, st(w.stato), sc.auto_decidi).tipo), w.id);
    assert.ok(verifica(sc, st({ scelte: { w1: "paths" } })).sintesi.startsWith("1 "));
  });

  prova(`[${lingua}] casello_rilascio: testi completi, prove senza esito anticipato, esercizio citato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.etichette); raccogli(sc.workflow); raccogli(sc.auto);
    for (const t of testi) assert.ok(t.trim().length > 0);
    for (const a of sc.auto) for (const s of [st({}), st({ paths: "completo" }), st({ paths: "completo", continua: true, needs: false, timeout: false, repo: "pubblico" })]) {
      const e = corsa(sc, s, a.id);
      assert.ok(pulito(e.breve) && pulito(e.testo), e.breve);
      assert.ok(kit.aCapoPx(e.breve, limiti().banda.px, limiti().banda.max, { grassetto: true }).length <= limiti().banda.righe, `banda: «${e.breve}»`);
    }
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      assert.ok(!/saltato|skipped|sfonda|breaks|produzione|production/.test(seg.prova.toLowerCase()), `${seg.id}: la prova anticipa l'esito`);
      assert.ok(/\b[1-4]\b/.test(seg.prova));
    }
    assert.ok(narr("decidi_falla").includes("13") && narr("decidi_falla").includes("O7"));
    assert.ok(sc.etichette.esercizio.includes("13"));
  });

  prova(`[${lingua}] casello_rilascio: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    const Lm = limiti();
    for (const a of sc.auto) assert.ok(kit.larghezzaStimata(a.targa, 14, { grassetto: true }) <= Lm.targa.max, a.targa);
    assert.ok(kit.larghezzaStimata(sc.etichette.targa_rilascio, 14, { grassetto: true }) <= Lm.targa.max);
    for (const f of Object.values(sc.filtri)) { const t = f.length === 1 ? f[0] : kit.riempi(sc.etichette.cartello_piu, { primo: f[0], altri: f.length - 1 }); assert.ok(kit.larghezzaStimata(t, 14, { mono: true }) <= Lm.cartello.max, t); }
    for (const t of [kit.riempi(sc.etichette.minuti_valore, { n: sc.minuti.credito_stima }), sc.etichette.minuti_gratis]) assert.ok(kit.larghezzaStimata(t, 24, { grassetto: true }) <= Lm.minuti.max, t);
    // cartello «rilascio saltato» accanto al casello dentro la scena
    assert.ok(sbarra("rilascia") + 8 + kit.larghezzaStimata(sc.etichette.rilascio_saltato, 14, { grassetto: true }) + 16 <= FORMATI.unico.produzione.x + FORMATI.unico.produzione.w);
    // i caselli e la produzione non coprono la strada fuori posto; le tappe sono in ordine
    const t = tappe();
    assert.ok(t.partenza < t.filtro && t.filtro < t.valuta && t.valuta < t.rilascia && t.rilascia < t.arrivo);
    assert.ok(t.valuta + 70 > sbarra("valuta") && t.valuta + 70 < t.rilascia, "l'auto che sfonda supera la sbarra");
  });

  prova(`[${lingua}] casello_rilascio: strada e corsia di sorpasso restano nella scena e lontane dal cartello e dal credito`, () => {
    for (const segs of [tracciatoStrada(), tracciatoSorpasso()]) {
      const tr = kit.tracciato(segs);
      for (let k = 0; k <= 40; k++) {
        const p = tr.punto(k / 40);
        assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h);
        const c = FORMATI.unico.cartello, m = FORMATI.unico.minuti;
        assert.ok(!(p.x > c.x && p.x < c.x + c.w && p.y > c.y && p.y < c.y + c.h), "la corsia passa sul cartello");
        assert.ok(!(p.x > m.x && p.y < m.y + m.h), "la corsia passa sul credito");
      }
    }
  });
}
