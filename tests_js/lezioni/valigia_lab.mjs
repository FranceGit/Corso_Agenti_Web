// Prove della lezione PO6.1 "Il laboratorio in un file" (logica e geometria pure, entrambe le lingue).
import { livelloRequisito, apertura, righeTerminale, fileComposto, verifica, macchine, macchineAmmesse, macchinaEffettiva, indiciRisposte, geometriaEtichette, riquadroEtichetta, limiti, tracciatoScintilla, tracciatoChiave, tracciatoValigia, riquadriCorsia, VIEWBOX, plurale } from "../../webapp/animazioni/valigia_lab.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "valigia_lab: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("valigia_lab.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const narr = (id) => seg(id).narrazione.join(" ");
  const W = lingua === "it" ? "finestra" : "window";

  prova(`[${lingua}] valigia_lab: segmenti validi, stesse chiavi, comandi esistenti, riassunto in 3 frasi senza prova`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      for (const c of s.stato_animazione.comandi) assert.ok(sc.comandi.some((x) => x.id === c), `${s.id}: comando ${c}`);
      assert.ok(apertura(sc, s.stato_animazione).verdetto);
      if (s.id !== "riassunto") {
        assert.ok(s.prova, `${s.id}: manca la prova`);
        assert.ok(new RegExp(`${W} [1-4]`).test(s.prova), `${s.id}: il «Prova tu» cita le finestre per numero`);
      }
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
    assert.ok(L.segmenti.length - 1 >= 4 && L.segmenti.length - 1 <= 6);
  });

  prova(`[${lingua}] valigia_lab: quota del piano gratuito dallo scenario, con la data della verifica, uguale al testo`, () => {
    const P = sc.piano_gratuito;
    assert.ok(P.ore_core > 0 && P.verificato_il && P.fonte === "CODESPACES-DOC");
    const n = narr("macchina");
    assert.ok(n.includes(String(P.ore_core)), "la quota nel testo");
    assert.ok(n.includes(P.verificato_il), "la data della verifica nel testo");
    for (const m of macchine(sc)) {
      assert.equal(m.ore, Math.floor(P.ore_core / P.macchine.find((x) => x.core === m.core).molt));
      assert.ok(n.includes(String(m.ore)), `${m.ore} ore nel testo`);
    }
  });

  prova(`[${lingua}] valigia_lab: hostRequirements e' un minimo, non un tetto`, () => {
    assert.deepEqual(macchineAmmesse(sc, st({ requisito: "assente" })).map((m) => m.core), macchine(sc).map((m) => m.core));
    const grande = macchinaEffettiva(sc, st({ requisito: "2", macchina: 8 }));
    assert.equal(grande.core, 8, "con un minimo di 2 si puo' scegliere 8 core");
    assert.ok(!grande.rifiutata);
    const piccola = macchinaEffettiva(sc, st({ requisito: "4", macchina: 2 }));
    assert.ok(piccola.rifiutata, "sotto il minimo la scelta e' rifiutata");
    assert.equal(piccola.core, 4);
    assert.deepEqual(macchineAmmesse(sc, st({ requisito: "8" })).map((m) => m.core), [8]);
    assert.equal(livelloRequisito(sc, st({ requisito: "2", macchina: 8 })), "ok", "un minimo di 2 non e' un errore, anche se poi scegli 8 core");
    assert.equal(livelloRequisito(sc, st({ requisito: "8" })), "avviso");
    assert.ok(/minim/i.test(narr("macchina")) && /minim/i.test(L.segmenti.at(-1).narrazione.join(" ")));
    // la vecchia frase sbagliata («2 core fanno durare di piu' le ore» come effetto di hostRequirements) non c'e' piu'
    for (const v of sc.oggetti.find((o) => o.id === "requisito").valori) assert.ok(!/tetto|cap\b|massimo|maximum/i.test(v.perche), v.perche);
  });

  prova(`[${lingua}] valigia_lab: l'apertura colora gli esiti e conta con i plurali giusti`, () => {
    assert.equal(apertura(sc, st({})).classe, "ok");
    assert.equal(apertura(sc, st({ docker: "no" })).classe, "errore");
    assert.equal(apertura(sc, st({ segreto: "in_chiaro" })).classe, "bloccante");
    assert.equal(apertura(sc, st({ porte: "no" })).classe, "avviso");
    assert.equal(apertura(sc, st({ requisito: "8", macchina: 8 })).classe, "avviso", "8 core: le ore durano meno");
    const uno = apertura(sc, st({ porte: "no" })).riepilogo;
    assert.equal(uno, plurale(sc.testi, "conta_avvisi", 1));
    assert.ok(!/\b1 (avvisi|errori|warnings|errors)\b/.test(uno), uno);
    const due = apertura(sc, st({ porte: "no", estensioni: "no", docker: "no" })).riepilogo;
    assert.ok(due.includes(plurale(sc.testi, "conta_avvisi", 2)) && due.includes(plurale(sc.testi, "conta_errori", 1)), due);
    assert.equal(apertura(sc, st({ segreto: "dichiarato" })).passi.find((p) => p.oggetto === "segreto").chiave_da, "segreti");
    assert.equal(apertura(sc, st({ segreto: "in_chiaro" })).passi.find((p) => p.oggetto === "segreto").chiave_da, "file");
  });

  prova(`[${lingua}] valigia_lab: il file composto e' JSON valido e segue la valigia`, () => {
    for (const s of [st({}), st({ segreto: "in_chiaro", docker: "no", requisito: "4" }), st({ porte: "no", estensioni: "no", post_create: "nessuno", requisito: "assente" })]) {
      const f = fileComposto(sc, s);
      assert.deepEqual(JSON.parse(f.righe.map((r) => r.testo).join("\n")), f.dati);
    }
    assert.ok(!("containerEnv" in fileComposto(sc, st({})).dati));
    assert.ok("containerEnv" in fileComposto(sc, st({ segreto: "in_chiaro" })).dati);
    assert.equal(fileComposto(sc, st({ requisito: "4" })).dati.hostRequirements.cpus, 4);
    assert.ok(!("hostRequirements" in fileComposto(sc, st({ requisito: "assente" })).dati));
  });

  prova(`[${lingua}] valigia_lab: il «Prova tu» non anticipa il risultato`, () => {
    const vietati = [...Object.keys(sc.testi).filter((k) => /^(stato|verdetto)_/.test(k)).map((k) => sc.testi[k]), "command not found", "No module named"];
    for (const s of L.segmenti.filter((x) => x.prova)) {
      for (const v of vietati) assert.ok(!s.prova.includes(v), `${s.id}: «${v}»`);
      for (const m of macchine(sc)) assert.ok(!s.prova.includes(`${m.ore} `), `${s.id}: ore`);
    }
  });

  prova(`[${lingua}] valigia_lab: Decidi tu senza sequenze indovinabili, riscontro completo e plurale`, () => {
    const idx = indiciRisposte(sc);
    const n = sc.oggetti.length;
    assert.ok(idx.every((x) => x >= 0));
    assert.ok(idx.some((x, i) => x !== i), "non in diagonale");
    for (let k = 0; k < n; k++) assert.ok(idx.some((x, i) => x !== (i + k) % n), `non uno scorrimento di ${k}`);
    assert.equal(new Set(idx).size, idx.length, "sempre la stessa risposta non fa punti");
    for (const c of sc.casi) {
      for (const q of c.quasi) assert.ok(sc.oggetti.some((o) => o.id === q) && q !== c.migliore);
      for (const [k, v] of Object.entries(c.correzione)) assert.ok(sc.oggetti.find((o) => o.id === k).valori.some((x) => x.id === v), c.id);
    }
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, st({ scelte: tutte })).giuste, sc.casi.length);
    const v1 = verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].migliore } }));
    assert.equal(v1.giuste, 1);
    assert.equal(v1.sintesi, kit.riempi(sc.testi.ver_punteggio_1, { totali: sc.casi.length }));
    for (const o of sc.oggetti) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, o.id])) })).giuste <= 1, `sempre «${o.id}»`);
  });

  // tutte le varianti di ogni oggetto, una alla volta, piu' i casi peggiori
  const combinazioni = [st({})];
  for (const o of sc.oggetti) for (const v of o.valori) combinazioni.push(st({ [o.id]: o.id === "requisito" ? v.id : v.id }));
  for (const m of macchine(sc)) combinazioni.push(st({ macchina: m.core }));
  combinazioni.push(st({ immagine: "latest", docker: "no", requisito: "8", post_create: "solo_pytest", porte: "solo_8000", segreto: "in_chiaro", estensioni: "no" }));

  prova(`[${lingua}] valigia_lab: ogni riga del terminale entra nella larghezza e il terminale non trabocca`, () => {
    const Lt = limiti().terminale;
    for (const s of combinazioni) {
      const righe = righeTerminale(sc, s);
      assert.ok(righe.length <= Lt.righe, `${righe.length} righe`);
      for (const r of righe) assert.ok(kit.larghezzaStimata(r.testo, Lt.px, { mono: true }) <= Lt.max, `«${r.testo}»`);
    }
  });

  for (const vista of ["valigia", "macchina", "decidi"]) prova(`[${lingua}] valigia_lab (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unita', dentro i riquadri, senza sovrapposizioni`, () => {
    for (const s0 of combinazioni) {
      const s = { ...s0, vista };
      const et = geometriaEtichette(sc, kit, s);
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
        assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        const a = riq[i].b, c = riq[j].b;
        if (riq[i].e.alternativa && riq[i].e.alternativa === riq[j].e.alternativa) continue; // si mostra una sola delle due
        assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
    }
  });

  prova(`[${lingua}] valigia_lab: sintomi, verdetti e numero delle ore stanno nel codespace; i tracciati restano nella scena`, () => {
    const Ls = limiti().sintomo;
    for (let i = 0; i < sc.casi.length; i++) {
      assert.ok(kit.aCapoPx(sc.casi[i].testo, Ls.px, Ls.max).length <= Ls.righe, sc.casi[i].testo);
      assert.ok(kit.larghezzaStimata(kit.riempi(sc.testi.sintomo, { n: i + 1, totale: sc.casi.length }), 15, { grassetto: true }) <= Ls.max);
    }
    for (const k of ["breve_giusto", "breve_quasi", "breve_sbagliato", "breve_vuoto"]) assert.ok(kit.larghezzaStimata(sc.testi[k], 15, { grassetto: true }) <= Ls.max, sc.testi[k]);
    for (const o of sc.oggetti) {
      const t = kit.riempi(sc.testi.breve_migliore, { migliore: o.chiave });
      assert.ok(kit.larghezzaStimata(t, 14, { mono: true }) <= Ls.max, t);
      assert.ok(kit.larghezzaStimata(kit.riempi(sc.testi.tua_scelta, { scelta: o.chiave }), 14, { mono: true }) <= Ls.max);
    }
    for (const m of macchine(sc)) assert.ok(kit.larghezzaStimata(kit.riempi(sc.testi.ore_numero, { ore: m.ore }), 28, { grassetto: true }) <= limiti().ore.max);
    const segmenti = [tracciatoValigia(), tracciatoChiave("segreti"), tracciatoChiave("file")];
    for (let i = 0; i < sc.oggetti.length; i++) for (let k = 0; k < limiti().terminale.righe; k++) segmenti.push(tracciatoScintilla(i, k));
    for (let i = 0; i < sc.oggetti.length; i++) for (let k = 0; k < limiti().terminale.righe; k++) {
      const tr = kit.tracciato(tracciatoScintilla(i, k));
      for (let q = 0; q <= 60; q++) { const p = tr.punto(q / 60); for (const b of riquadriCorsia()) assert.ok(!(p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h), `scintilla ${i}->${k} attraversa la corsia`); }
    }
    for (const sg of segmenti) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h, "tracciato fuori scena"); } }
  });

  prova(`[${lingua}] valigia_lab: nessun segnaposto aperto, nessun testo vuoto o «undefined»`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.etichette); raccogli(sc.casi);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`); }
    for (const s of combinazioni) {
      const a = apertura(sc, s);
      for (const t of [a.verdetto, a.riepilogo, a.stato.testo, ...a.passi.flatMap((p) => p.righe.map((r) => r.testo))]) assert.ok(t && !/\{\w+\}|undefined|NaN|null/.test(t), t);
    }
  });
}
