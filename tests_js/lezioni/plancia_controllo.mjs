// Prove della lezione P8.3 "Kill switch, audit e spiegabilità" (logica pura e geometria, IT ed EN).
import { calcola, sintesi, prossimoStato, valutaGioco, righeRegistro, FORMATI, limiti, geometriaEtichette, riquadroEtichetta, boxCarta, boxInterruttore, boxUscita, tracciatoCarta, tracciatoPersona, postoSegnale } from "../../webapp/animazioni/plancia_controllo.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "plancia_controllo: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("plancia_controllo.json"), lingua);
  const sc = L.scenario, T = sc.testi;
  const F = FORMATI.unico, VB = F.vb;
  const base = JSON.parse(JSON.stringify(L.segmenti[0].stato_animazione));
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const banda2 = (t) => kit.aCapoPx(t, 14, limiti().banda.max).length <= 2;
  const tot = sc.agenti.length * sc.clienti.length * sc.carte_per_cella;

  prova(`[${lingua}] plancia_controllo: passi in ordine, stesse chiavi, riassunto in 3 frasi, id citati dalle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.equal(s.stato_animazione.passo, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C73", "C74"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const id of ["fail_closed", "livelli", "registro"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
  });

  prova(`[${lingua}] plancia_controllo: livelli (sistema, cliente, agente, strumento), pausa e arresto`, () => {
    assert.equal(calcola(sc, base).lavoro, tot);
    const beta = calcola(sc, st({ clienti: { ...base.clienti, c2: "arresto" } }));
    assert.equal(beta.fermo, sc.agenti.length * sc.carte_per_cella);
    for (const a of sc.agenti) assert.ok(beta.celle[a.id].c2.every((e) => e === "non_eseguita"));
    const email = calcola(sc, st({ strumenti: { ...base.strumenti, invia_email: false } }));
    assert.ok(email.celle.bozze.c1.every((e) => e === "spenta") && email.celle.qualifica.c1.every((e) => e === "eseguita"));
    const pausa = calcola(sc, st({ agenti: { ...base.agenti, bozze: "pausa" } }));
    assert.deepEqual(pausa.celle.bozze.c1, ["finita", ...Array(sc.carte_per_cella - 1).fill("in_pausa")]);
    assert.equal(calcola(sc, st({ globale: "arresto" })).lavoro, 0);
    assert.equal(prossimoStato(sc, "esecuzione"), "pausa"); assert.equal(prossimoStato(sc, "arresto"), "esecuzione");
  });

  prova(`[${lingua}] plancia_controllo: controllo solo all'avvio fa partire azioni contro l'arresto; fail-closed e fail-open`, () => {
    const avvio = calcola(sc, st({ globale: "arresto", controllo: "avvio" }));
    assert.ok(avvio.problema > 0, "con il controllo solo all'avvio partono azioni contro l'arresto");
    assert.equal(calcola(sc, st({ globale: "arresto" })).problema, 0);
    const chiuso = calcola(sc, st({ servizio_giu: true, clienti: { ...base.clienti, c3: "arresto" } }));
    assert.equal(chiuso.problema, 0); assert.ok(chiuso.celle.qualifica.c3.every((e) => e === "eseguita"), "le letture continuano");
    const aperto = calcola(sc, st({ servizio_giu: true, guasto: "fail_open", clienti: { ...base.clienti, c3: "arresto" } }));
    assert.ok(aperto.problema > 0);
  });

  prova(`[${lingua}] plancia_controllo: incidente contenuto, smistato, risolto; registro con la riga dell'incidente`, () => {
    const inc = st({ incidente: true });
    assert.ok(calcola(sc, inc).problema > 0);
    const cont = calcola(sc, st({ incidente: true, strumenti: { ...base.strumenti, invia_email: false } }));
    assert.equal(cont.problema, 0); assert.ok(cont.fasi.contenere && cont.perAgente.qualifica.lavoro === sc.clienti.length * sc.carte_per_cella);
    assert.ok(calcola(sc, st({ incidente: true, coda_umana: true })).coda > 0);
    const ris = calcola(sc, st({ incidente: true, correzione: true }));
    assert.ok(ris.fasi.risolvere && ris.problema === 0);
    assert.ok(righeRegistro(sc, inc).some((r) => r.incidente) && !righeRegistro(sc, base).some((r) => r.incidente));
    for (const x of [base, inc, st({ incidente: true, coda_umana: true }), st({ globale: "arresto", controllo: "avvio" })]) assert.ok(banda2(sintesi(sc, x).testo) && pulito(sintesi(sc, x).testo));
    for (const r of sc.registro) assert.ok(banda2(T.riga_aperta.replace("{azione}", r.azione)), r.id);
    assert.ok(banda2(T.banner_incidente.replace("{cliente}", sc.clienti[1].nome)) && banda2(T.attesa_avvio));
    assert.ok(/\[R15\]/.test(T.nota_registro));
  });

  prova(`[${lingua}] plancia_controllo: «Decidi tu» non si indovina con una risposta fissa né con l'ordine`, () => {
    const G = sc.situazioni;
    assert.equal(valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, g.migliore]))).giuste, G.length);
    for (let k = 0; k < 3; k++) { const n = valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, g.opzioni[k]]))).giuste; assert.ok(n <= G.length / 2, `sempre la ${k + 1}ª fa ${n}`); }
    for (const r of valutaGioco(sc, {}).righe) assert.ok(pulito(r.testo));
  });

  prova(`[${lingua}] plancia_controllo: prove con la finestra e senza esito anticipato`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/si fermano le|stop only|negat|denied|partono lo stesso|go out anyway|pericolos|dangerous/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] plancia_controllo: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= F.banda.y, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    const insieme = (a, c) => !(a.alt && a.alt === c.alt && a.gruppo !== c.gruppo);
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (!insieme(riq[i].e, riq[j].e)) continue;
      const A = riq[i].b, B = riq[j].b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // carte sul nastro prima dell'interruttore; segnali del «Decidi tu» lontani dalle scritte
    sc.agenti.forEach((_, r) => sc.clienti.forEach((_, j) => { for (let p = 0; p < sc.carte_per_cella; p++) { const b = boxCarta(r, j, p); assert.ok(b.x + b.w <= boxInterruttore(r).x - 4 && b.x >= F.nastro.x0); } }));
    for (const x of sc.situazioni) {
      const p = postoSegnale(sc, x.segnale);
      for (const { e, b } of riq) if (!e.alt || !e.alt.startsWith("st_")) assert.ok(!(p.x - 12 < b.x1 && b.x0 < p.x + 12 && p.y - 12 < b.y1 && b.y0 < p.y + 12), `segnale ${x.id} su «${e.testo}»`);
    }
  });

  prova(`[${lingua}] plancia_controllo: viaggi delle carte dentro la scena`, () => {
    const segs = [];
    sc.agenti.forEach((_, r) => sc.clienti.forEach((_, j) => { for (let p = 0; p < sc.carte_per_cella; p++) segs.push(tracciatoCarta(r, j, p, "uscita"), tracciatoCarta(r, j, p, "interruttore"), tracciatoPersona(r, j, p)); }));
    for (const sg of segs) { const tr = kit.tracciato(sg); for (let k = 0; k <= 12; k++) { const q = tr.punto(k / 12); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= F.banda.y, JSON.stringify(q)); } }
    sc.agenti.forEach((_, r) => sc.clienti.forEach((_, j) => assert.ok(F.uscita.x + 24 + j * 30 <= boxUscita(r).x + boxUscita(r).w)));
  });
}
