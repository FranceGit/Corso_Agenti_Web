// Prove della lezione PO6.4 "La linea di partenza" (logica e geometria pure, entrambe le lingue).
import { fasiInOrdine, creazione, contatori, esitoNastro, squadra, verifica, indiciRisposte, geometriaEtichette, riquadroEtichetta, riquadroFase, riquadroTessera, fermata, tracciatoRamo, tracciatoMain, tracciatoLive, VIEWBOX } from "../../webapp/animazioni/linea_partenza.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "linea_partenza: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("linea_partenza.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = lingua === "it" ? "finestra" : "window";

  prova(`[${lingua}] linea_partenza: segmenti validi, stesse chiavi, comandi esistenti, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      for (const c of s.stato_animazione.comandi) assert.ok(sc.comandi.some((x) => x.id === c), `${s.id}: ${c}`);
      assert.ok(creazione(sc, s.stato_animazione).tempo > 0);
      if (s.id !== "riassunto") assert.ok(s.prova && new RegExp(`${W} [1-4]`).test(s.prova), s.id);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(!L.segmenti.at(-1).prova);
  });

  prova(`[${lingua}] linea_partenza: fasi del ciclo di vita come nella documentazione (prebuild fino a updateContentCommand)`, () => {
    const f = fasiInOrdine(sc).map((x) => x.id);
    assert.deepEqual(f, ["onCreateCommand", "updateContentCommand", "postCreateCommand", "postStartCommand", "postAttachCommand"]);
    assert.deepEqual(sc.fasi.filter((x) => x.prebuild).map((x) => x.id), ["onCreateCommand", "updateContentCommand"]);
    for (const id of f) assert.ok(narr("fasi").includes(id) || narr("fallimento").includes(id) || narr("prebuild").includes(id), id);
    assert.ok(narr("prebuild").includes("updateContentCommand") && narr("prebuild").includes("postCreateCommand"));
    for (const l of sc.lavori) for (const id of f) assert.ok(l.fasi[id] && ["ok", "avviso", "errore"].includes(l.fasi[id][0]), `${l.id}/${id}`);
  });

  prova(`[${lingua}] linea_partenza: un comando che fallisce spegne quelli dopo`, () => {
    const c = creazione(sc, st({ fallisce: true, requisiti: "onCreateCommand" }));
    assert.equal(c.fallito.fase, "onCreateCommand");
    const dopo = c.fasi.slice(1);
    assert.ok(dopo.every((f) => f.stato === "saltata" && f.lavori.every((l) => l.stato === "saltato")));
    assert.equal(c.classe, "errore");
    const tardi = creazione(sc, st({ fallisce: true, requisiti: "postStartCommand" }));
    assert.ok(tardi.fasi.slice(0, 3).every((f) => f.stato === "fatta"));
    assert.equal(tardi.fasi.find((f) => f.id === "postAttachCommand").stato, "saltata");
  });

  prova(`[${lingua}] linea_partenza: CRM alla creazione = spento dopo il riavvio; prebuild e soglia dallo scenario`, () => {
    assert.equal(creazione(sc, st({ crm: "postCreateCommand" })).classe, "errore");
    assert.equal(creazione(sc, st({})).classe, "ok", "la disposizione di partenza e' quella giusta");
    const piccolo = creazione(sc, st({ prebuild: true, repo: "piccolo" }));
    const grande = creazione(sc, st({ prebuild: true, repo: "grande" }));
    assert.ok(!piccolo.conviene && grande.conviene, "conviene solo sopra la soglia");
    assert.ok(piccolo.con < piccolo.senza && grande.con < grande.senza);
    assert.equal(contatori(sc, st({ prebuild: false })), null);
    const k = contatori(sc, st({ prebuild: true, repo: "grande" }));
    assert.equal(k.minuti, sc.tempi.minuti_actions.grande);
    assert.equal(k.risparmio, grande.senza - grande.con);
    assert.ok(creazione(sc, st({ requisiti: "postStartCommand" })).riavvio > creazione(sc, st({})).riavvio, "requisiti in postStart rallentano ogni avvio");
    const e = esitoNastro(sc, st({ prebuild: true, repo: "piccolo" }), true);
    assert.ok(e.righe.some((r) => r.testo.includes(String(sc.tempi.soglia_secondi))));
  });

  prova(`[${lingua}] linea_partenza: squadra con rami e PR, tutti su main = conflitto, Live Share`, () => {
    assert.equal(squadra(sc, st({ modo: "rami" })).pr, sc.persone.length);
    assert.ok(squadra(sc, st({ modo: "main" })).conflitto);
    assert.equal(squadra(sc, st({ modo: "main" })).classe, "errore");
    assert.equal(squadra(sc, st({ live_share: true })).righe.length, 2);
  });

  prova(`[${lingua}] linea_partenza: il «Prova tu» non anticipa il risultato`, () => {
    const vietati = Object.keys(sc.testi).filter((k) => k.startsWith("esito_")).map((k) => sc.testi[k].split("{")[0].trim()).filter((x) => x.length > 8);
    for (const s of L.segmenti.filter((x) => x.prova)) for (const v of vietati) assert.ok(!s.prova.includes(v), `${s.id}: «${v}»`);
  });

  prova(`[${lingua}] linea_partenza: Decidi tu senza sequenze indovinabili e riscontro completo`, () => {
    const idx = indiciRisposte(sc);
    const n = sc.risposte.length;
    assert.ok(idx.every((x) => x >= 0));
    for (let k = 0; k < n; k++) assert.ok(idx.some((x, i) => x !== (i + k) % n), `scorrimento ${k}`);
    assert.equal(new Set(idx).size, idx.length);
    for (const a of sc.risposte) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, a.id])) })).giuste <= 1);
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
    assert.equal(verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].migliore } })).sintesi, kit.riempi(sc.testi.ver_punteggio_1, { totali: sc.casi.length }));
    for (const c of sc.casi) for (const k of Object.keys(c.dopo)) assert.ok(k in base, `${c.id}: ${k}`);
  });

  for (const vista of ["nastro", "squadra", "decidi"]) prova(`[${lingua}] linea_partenza (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unita', dentro i riquadri, senza sovrapposizioni`, () => {
    for (const vc of vista === "decidi" ? ["nastro", "squadra"] : [null]) {
      const et = geometriaEtichette(sc, kit, st({ vista, vista_caso: vc }));
      // in ogni stazione si vede un lavoro per riga: le etichette dei lavori di stazioni diverse non si toccano
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}»`);
        assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 2 && b.x1 <= e.riquadro.x1 - 2 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        if (riq[i].e.alternativa && riq[i].e.alternativa === riq[j].e.alternativa) continue;
        const a = riq[i].b, c = riq[j].b;
        assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
    }
  });

  prova(`[${lingua}] linea_partenza: tessere nelle stazioni, fermate sul nastro, tracciati nella scena`, () => {
    for (const f of fasiInOrdine(sc)) {
      const r = riquadroFase(f);
      for (let k = 0; k < sc.lavori.length; k++) { const t = riquadroTessera(f, k); assert.ok(t.y + t.h <= r.y + r.h - 2 && t.x + t.w <= r.x + r.w, `${f.id}/${k}`); }
      const p = fermata(f);
      assert.ok(p.x > r.x && p.x < r.x + r.w);
    }
    const tutti = [tracciatoLive(), ...sc.persone.flatMap((_, j) => [tracciatoRamo(j), tracciatoMain(j)])];
    for (const sg of tutti) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h); } }
  });

  prova(`[${lingua}] linea_partenza: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.casi); raccogli(sc.risposte); raccogli(sc.lavori);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `«${t}»`); }
    for (const s of [st({}), st({ fallisce: true }), st({ prebuild: true, repo: "grande" }), st({ crm: "onCreateCommand", benvenuto: "postStartCommand" })]) for (const r of esitoNastro(sc, s, true).righe) assert.ok(!/\{\w+\}|undefined|NaN/.test(r.testo), r.testo);
  });
}
