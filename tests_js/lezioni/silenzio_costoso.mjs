// Prove della lezione PO5.2 "Il silenzio che costa" (logica pura e geometria, entrambe le lingue).
import { vedono, campagna, esitoGuasto, righeRepo, verifica, plurale, limiti, geometria, riquadroEtichetta, arcoChiave, xTempo, VB, GEO } from "../../webapp/animazioni/silenzio_costoso.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "silenzio_costoso: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("silenzio_costoso.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const prova_ = (id) => L.segmenti.find((x) => x.id === id).prova;
  const LIM = limiti();

  prova(`[${lingua}] silenzio_costoso: passi validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") { assert.ok(seg.prova); assert.ok(/finestra 3|window 3/.test(seg.prova), `${seg.id}: il «Prova tu» cita la finestra 3`); }
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const c = (id) => L.segmenti.find((x) => x.id === id).stato_animazione.comandi;
    assert.deepEqual(c("dove_chiave"), ["dove"]);
    assert.ok(c("limiti").includes("token") && c("limiti").includes("pausa"));
    assert.deepEqual(c("trova_difetto"), ["decidi"]);
  });

  prova(`[${lingua}] silenzio_costoso: modello e limiti dallo scenario, il testo dice gli stessi numeri e la data`, () => {
    const g = sc.groq;
    const t = narr("limiti");
    for (const v of [g.modello, String(g.richieste_al_minuto), String(g.token_al_minuto), g.verificato_il.split("-").reverse().join("/"), String(sc.campagna.pausa_repo_s)]) assert.ok(t.includes(v), `manca ${v}`);
    assert.ok(/riverificare|checked again/.test(t));
    // la chiamata del primo 429 nel testo coincide con il calcolo
    const cam = campagna(sc, st({ pausa: sc.campagna.pausa_repo_s, token_chiamata: 600 }));
    assert.equal(cam.primo, Math.floor(g.token_al_minuto / 600) + 1);
    assert.ok(narr("trova_difetto").includes(String(sc.esercizio.numero)));
    // il «Prova tu» non dà il risultato
    assert.ok(!/\d{2,}/.test(prova_("limiti").replace(/finestra \d|window \d|429|404/g, "")), "il «Prova tu» dei limiti non contiene numeri di risultato");
  });

  prova(`[${lingua}] silenzio_costoso: chi vede la chiave, dal repo al segreto`, () => {
    assert.deepEqual(vedono(sc, "variabile"), ["tu"]);
    assert.ok(vedono(sc, "codice").includes("cronologia") && vedono(sc, "codice").includes("mondo"));
    assert.ok(vedono(sc, "env_committato").includes("cronologia"));
    assert.ok(vedono(sc, "segreto").includes("codespace") && !vedono(sc, "segreto").includes("repo"));
    for (const d of sc.dove) assert.equal(d.esito === "ok", !d.nel_repo, d.id);
    assert.equal(plurale(sc.testi, "n_vedono", 1, {}), sc.testi.n_vedono_1);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const tr = kit.tracciato([arcoChiave(a, b === a ? (a + 1) % 4 : b)]); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); } }
  });

  prova(`[${lingua}] silenzio_costoso: la campagna contro i limiti del minuto (finestra mobile)`, () => {
    const g = sc.groq;
    const rif = campagna(sc, st({ pausa: 6, token_chiamata: 600 }));
    assert.equal(rif.chiamate.length, sc.lead.length * sc.campagna.chiamate_per_lead);
    assert.ok(rif.primo !== null && rif.attesa > 0 && rif.attesa <= sc.campagna.finestra_s);
    assert.equal(rif.vere + rif.vuote, rif.chiamate.length);
    assert.equal(campagna(sc, st({ pausa: 6, token_chiamata: 300 })).primo, null, "con 300 token nessun 429");
    assert.equal(campagna(sc, st({ pausa: 24, token_chiamata: 600 })).primo, null, "con 24 s di pausa nessun 429");
    assert.ok(campagna(sc, st({ pausa: 6, token_chiamata: 900 })).primo < rif.primo, "più token, 429 prima");
    for (const p of sc.scelte_pausa) for (const t of sc.scelte_token) {
      const c = campagna(sc, st({ pausa: p, token_chiamata: t }));
      assert.ok(c.chiamate.every((x) => x.finestra <= g.token_al_minuto), "la finestra non supera mai il limite");
      for (const ch of c.chiamate) { const x = xTempo(ch.t, c.durata); assert.ok(x >= GEO.asse.x0 && x <= GEO.asse.x1); }
    }
  });

  prova(`[${lingua}] silenzio_costoso: stesso guasto, due reazioni`, () => {
    const nessuno = esitoGuasto(sc, st({ guasto: "nessuno" }));
    assert.equal(nessuno.uscita, 0);
    assert.equal(nessuno.vuote, 0);
    const manca = esitoGuasto(sc, st({ guasto: "chiave_mancante" }));
    assert.equal(manca.repo, "non_parte");
    assert.ok(manca.completo.includes(sc.config.variabile_chiave));
    for (const id of ["chiave_scaduta", "modello", "rete"]) {
      const e = esitoGuasto(sc, st({ guasto: id }));
      assert.equal(e.uscita, sc.config.codice_uscita, id);
      assert.equal(e.vuote, sc.lead.length * sc.campagna.chiamate_per_lead, id);
      assert.ok(righeRepo(sc, e).every((r) => r.ripiego && !r.email), id);
    }
    const lim = esitoGuasto(sc, st({ guasto: "limite", pausa: 6, token_chiamata: 600 }));
    assert.ok(lim.vuote > 0 && lim.vuote < 20);
    assert.ok(lim.completo.includes(String(campagna(sc, st({ pausa: 6, token_chiamata: 600 })).attesa)));
    for (const g of sc.guasti) { const e = esitoGuasto(sc, st({ guasto: g.id })); for (const t of [e.testo, e.terminale, e.completo]) assert.ok(!/\{\w+\}|undefined|NaN/.test(t), t); }
  });

  prova(`[${lingua}] silenzio_costoso: Trova il difetto senza sequenze indovinabili`, () => {
    const ids = sc.risposte_gioco.map((r) => r.id);
    const punti = (f) => verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c, i) => [c.id, f(i)])) })).giuste;
    for (const r of ids) assert.ok(punti(() => r) <= 2, `sempre «${r}»`);
    for (let o = 0; o < ids.length; o++) {
      assert.ok(punti((i) => ids[(i + o) % ids.length]) <= 3, "ciclo in avanti");
      assert.ok(punti((i) => ids[(ids.length * 9 + o - i) % ids.length]) <= 3, "ciclo all'indietro");
    }
    assert.ok(punti((i) => ids[i % ids.length]) <= 2, "l'ordine dell'elenco ripetuto");
    assert.equal(punti((i) => sc.casi[i].giusta), sc.casi.length);
    assert.ok(plurale(sc.testi, "ver_punteggio", 1, { giuste: 1, totali: 6 }).startsWith("1 "));
    for (const c of sc.casi) assert.ok(c.codice.length <= LIM.codice.righe && c.codice.every((r) => kit.larghezzaStimata(r, 14, { mono: true }) <= LIM.codice.max), c.id);
  });

  for (const vista of ["chiave", "guasti", "limiti", "decidi"]) prova(`[${lingua}] silenzio_costoso (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometria(sc, kit, vista);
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
    if (vista === "chiave") for (const d of sc.dove) assert.ok(kit.aCapoPx(d.nome, 14, LIM.nome_posto.max, { grassetto: true }).length <= 2, d.nome);
    if (vista === "chiave") for (const c of sc.chi) assert.ok(kit.aCapoPx(c.nome, 14, LIM.chi.max).length <= 2, c.nome);
  });

  prova(`[${lingua}] silenzio_costoso: i testi dinamici stanno al loro posto`, () => {
    const E = sc.etichette, T = sc.testi;
    for (const d of sc.dove) {
      assert.ok(kit.aCapoPx(d.controllo, 14, LIM.controllo.max).length <= LIM.controllo.righe, d.controllo);
      assert.ok(kit.larghezzaStimata(d.nome, 18, { grassetto: true }) + 24 + kit.larghezzaStimata(plurale(T, "n_vedono", 5, {}), 14, { grassetto: true }) <= GEO.banda_chiave.w, d.nome);
    }
    for (const g of sc.guasti) {
      const e = esitoGuasto(sc, st({ guasto: g.id, pausa: 6, token_chiamata: 900 }));
      assert.ok(kit.aCapoPx(e.terminale, 14, LIM.term.max, { mono: true }).length <= LIM.term.righe, e.terminale);
    }
    for (const r of sc.comando) assert.ok(kit.larghezzaStimata(r, 14, { mono: true }) <= LIM.term.max, r);
    for (const t of [E.non_parte_1, E.non_parte_2]) assert.ok(kit.larghezzaStimata(t, 14, { mono: true, grassetto: true }) <= GEO.righe_repo.w - 24, t);
    for (const l of sc.lead) assert.ok(kit.larghezzaStimata(l.nome_breve, 14, { grassetto: true }) <= GEO.righe_repo.w - 124 - 34 - 20, l.nome_breve);
    for (const v of [sc.ripiego.punteggio, ...sc.lead.map((l) => l.punteggio)]) assert.ok(kit.larghezzaStimata(v, 14, { grassetto: true }) <= 104, v);
    assert.ok(kit.larghezzaStimata(E.successo, 14, { grassetto: true }) <= LIM.banner.max);
    assert.ok(GEO.falso.x + kit.larghezzaStimata(E.falso, 14, { grassetto: true }) + 20 + 10 + kit.larghezzaStimata(kit.riempi(T.email_inviate, { n: 5, vuote: 5 }), 14) <= GEO.posta.x - 26, "FALSO e conteggio delle email non si toccano");
    for (const t of [E.verdetto_parla, E.verdetto_tace, E.verdetto_ok, E.verdetto_non_parte]) assert.ok(kit.larghezzaStimata(t, 18, { grassetto: true }) <= LIM.verdetto.max, t);
    for (const r of sc.risposte_gioco) assert.ok(kit.larghezzaStimata(r.nome, 18, { grassetto: true }) + 28 <= VB.w - 16);
    for (const p of sc.scelte_pausa) for (const t of sc.scelte_token) {
      const c = campagna(sc, st({ pausa: p, token_chiamata: t }));
      if (c.primo !== null) {
        assert.ok(kit.aCapoPx(kit.riempi(T.nota_429, { attesa: c.attesa }), 14, LIM.nota.max, { grassetto: true }).length <= 1);
        assert.ok(kit.larghezzaStimata(kit.riempi(T.sx_fermo, { n: c.primo }), 14, { grassetto: true }) <= 268);
      }
      // etichette dei lead sull'asse: non si toccano
      const xs = sc.lead.map((l, k) => xTempo(c.chiamate.find((q) => q.lead === k).t, c.durata));
      for (let k = 1; k < xs.length; k++) assert.ok(xs[k] - xs[k - 1] >= kit.larghezzaStimata(kit.riempi(E.lead_breve, { n: 5 }), 14, { grassetto: true }) + 2, `L${k} e L${k + 1} si toccano (pausa ${p})`);
    }
    assert.ok(kit.larghezzaStimata(kit.riempi(E.conta_token, { n: 8000, max: 8000 }), 14, { grassetto: true }) < VB.w / 2);
    const xc = GEO.barra.x + GEO.barra.w * 0.8;
    assert.ok(xc - 8 - kit.larghezzaStimata(kit.riempi(E.limite, { n: sc.groq.token_al_minuto }), 14, { grassetto: true }) > GEO.barra.x + kit.larghezzaStimata(E.token_minuto, 14, { grassetto: true }) + 8, "etichetta del limite e titolo della barra non si toccano");
  });

  prova(`[${lingua}] silenzio_costoso: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((x) => ({ ...x, stato_animazione: null })));
    raccogli(sc.casi);
    raccogli(sc.dove);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`); }
  });
}
