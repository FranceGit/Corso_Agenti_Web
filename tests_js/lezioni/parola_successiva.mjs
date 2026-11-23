// Prove della lezione P1.2 "Come funziona un LLM (quanto basta)" (logica e geometria pure, entrambe le lingue).
import { tokenizza, tokenFrase, probabilita, genera, finestraContesto, conoscenza, quadroIniziale, AVVIO_AL_PASSO, plurale, decimale, percentuale, dispostaStriscia, geometriaEtichette, riquadroEtichetta, limiti, postoNelContesto, yBarra, yGen, xTemp, VIEWBOX, GEO } from "../../webapp/animazioni/parola_successiva.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "parola_successiva: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("parola_successiva.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);

  prova(`[${lingua}] parola_successiva: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const x of L.segmenti) {
      assert.equal(Object.keys(x.stato_animazione).sort().join(), chiavi, x.id);
      if (x.id !== "riassunto") assert.ok(x.prova, `${x.id}: manca la prova`);
      n += x.narrazione.reduce((t, y) => t + parole(y), 0) + (x.prova ? parole(x.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova);
    for (const id of ["token", "previsione", "temperatura", "finestra", "cutoff"]) assert.ok(seg(id), id);
    // il livello resta quello della pillola: nessun dettaglio nuovo su architetture dei modelli
    const tutto = JSON.stringify(L.segmenti);
    assert.ok(!/transformer|attenzione|attention|embedding|neuron/i.test(tutto), "dettagli sugli LLM oltre il livello della pillola");
  });

  prova(`[${lingua}] parola_successiva: comandi del passo coerenti con il «Prova tu», finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
    assert.deepEqual(seg("token").stato_animazione.comandi.sort(), ["frase", "taglia"]);
    assert.deepEqual(seg("previsione").stato_animazione.comandi, ["genera"]);
    assert.ok(seg("temperatura").stato_animazione.comandi.includes("temperatura") && seg("temperatura").stato_animazione.comandi.includes("genera"));
    assert.equal(seg("finestra").stato_animazione.vista, "finestra");
    assert.ok(seg("finestra").stato_animazione.comandi.includes("finestra") && seg("finestra").stato_animazione.comandi.includes("chiedi"));
    assert.equal(seg("finestra").stato_animazione.finestra, Math.max(...sc.finestra.valori), "la finestra la stringe chi studia");
    assert.equal(seg("cutoff").stato_animazione.vista, "cutoff");
    assert.deepEqual(seg("cutoff").stato_animazione.nel_contesto, [], "i fatti li mette chi studia");
  });

  prova(`[${lingua}] parola_successiva: token, probabilità, temperatura, estrazioni riproducibili`, () => {
    for (const f of sc.frasi) {
      const tk = tokenFrase(sc, f.id);
      assert.ok(tk.length >= 6 && tk.every((t) => t.length <= sc.token.lunghezza_pezzo || !/^[\p{L}]+$/u.test(t)), f.id);
      assert.ok(tk.length > f.testo.split(/\s+/).length, `${f.id}: qualche parola va spezzata`);
      for (const t of sc.temperatura.valori) {
        const p = probabilita(sc, f.id, t);
        assert.ok(Math.abs(p.reduce((a, b) => a + b.p, 0) - 1) < 1e-9);
      }
      const p0 = probabilita(sc, f.id, 0), p2 = probabilita(sc, f.id, 2), p1 = probabilita(sc, f.id, 1);
      assert.equal(Math.max(...p0.map((x) => x.p)), 1, "a temperatura 0 vince sempre il primo");
      assert.ok(Math.max(...p2.map((x) => x.p)) < Math.max(...p1.map((x) => x.p)), "alzando la temperatura le barre si livellano");
      const g0 = genera(sc, st({ frase: f.id, temperatura: 0 }), 0);
      assert.equal(g0.diverse, 1);
      const g2 = [0, 1, 2].map((l) => genera(sc, st({ frase: f.id, temperatura: 2 }), l));
      assert.ok(g2.some((g) => g.diverse >= 3), `${f.id}: a temperatura 2 i finali variano`);
      assert.deepEqual(genera(sc, st({ frase: f.id, temperatura: 1 }), 4).scelte, genera(sc, st({ frase: f.id, temperatura: 1 }), 4).scelte, "riproducibile");
    }
    assert.equal(tokenizza("lead nurturing", 5).join("|"), "lead|nurtu|ring");
    assert.equal(percentuale(0.384), "38%");
    assert.equal(decimale(sc, 0.5), lingua === "it" ? "0,5" : "0.5");
  });

  prova(`[${lingua}] parola_successiva: la finestra stretta fa uscire la frase dello sconto; i fatti di oggi cambiano la risposta`, () => {
    const vals = sc.finestra.valori;
    const stati = vals.map((v) => finestraContesto(sc, st({ finestra: v })).stato);
    assert.equal(stati[0], "dentro");
    assert.equal(stati.at(-1), "fuori");
    assert.ok(stati.includes("parziale"), "un passo taglia a metà la frase");
    assert.equal(finestraContesto(sc, st({ finestra: vals[0] })).risposta.tipo, "ok");
    assert.equal(finestraContesto(sc, st({ finestra: vals.at(-1) })).risposta.tipo, "male");
    assert.throws(() => finestraContesto(sc, st({ finestra: 33 })));
    const ids = sc.cutoff.fatti.map((f) => f.id);
    const tipi = [[], [ids[0]], [ids[1]], ids].map((n) => conoscenza(sc, st({ nel_contesto: n })).risposta.tipo);
    assert.deepEqual(tipi, ["male", "avviso", "avviso", "ok"]);
    assert.equal(new Set([[], [ids[0]], [ids[1]], ids].map((n) => conoscenza(sc, st({ nel_contesto: n })).risposta.breve)).size, 4);
  });

  prova(`[${lingua}] parola_successiva: il «Prova tu» non anticipa il risultato; plurali; nessun nome del cast con lo stesso cognome`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova), `${x.id}: meglio una domanda`);
      assert.ok(!/5 (risposte|answers) (uguali|identical)/i.test(x.prova), `${x.id}: esito anticipato`);
      for (const k of ["risposta_ok", "risposta_ko", "breve_ok", "breve_ko"]) assert.ok(!x.prova.includes(sc.finestra[k]));
    }
    assert.equal(plurale(T, "diverse", 1, { totale: 5 }), lingua === "it" ? "1 finale diverso su 5" : "1 different ending out of 5");
    assert.ok(plurale(T, "diverse", 3, { totale: 5 }).startsWith("3 "));
    const tutto = JSON.stringify(sc);
    for (const cognome of ["Neri", "Rossi", "Bianchi", "Donati"]) assert.ok(!tutto.includes(cognome), cognome);
  });

  prova(`[${lingua}] parola_successiva: stato iniziale coerente (token in attesa, barre a zero, nessuna generazione né risposta)`, () => {
    assert.equal(AVVIO_AL_PASSO, false);
    for (const x of L.segmenti) {
      const q = quadroIniziale(sc, x.stato_animazione);
      assert.equal(q.token_contati, null); assert.ok(q.barre.every((b) => b === 0)); assert.deepEqual(q.generazioni, []); assert.equal(q.risposta, null);
      assert.equal(q.tagliata, !x.stato_animazione.comandi.includes("taglia"), x.id);
    }
    assert.ok(T.conta_token_attesa && T.conta_token_attesa !== T.conta_token);
  });

  for (const vista of ["parola", "finestra", "cutoff"]) prova(`[${lingua}] parola_successiva (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit, vista);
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
  });

  prova(`[${lingua}] parola_successiva: i testi dinamici ci stanno (gettoni, barre, generazioni, nastro, risposte, fatti)`, () => {
    const LI = limiti();
    const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);
    const righe = (t, max) => kit.aCapoPx(t, 14, max).length;
    for (const f of sc.frasi) {
      const d = dispostaStriscia(sc, kit, f.id);
      assert.ok(d.righe <= GEO.striscia.righe.length, `${f.id}: la frase sta in ${GEO.striscia.righe.length} righe`);
      for (const g of [...d.gettoni, d.buco]) assert.ok(g.x1 <= GEO.striscia.x + GEO.striscia.w - 6 && g.y0 + GEO.striscia.h_gettone <= GEO.striscia.y + GEO.striscia.h);
      for (const c of f.candidati) {
        assert.ok(w(c.parola) <= LI.barra_etichetta.max, c.parola);
        assert.ok(w(`5. ${c.parola}`, 14, { grassetto: true }) <= LI.gen.max, c.parola);
      }
      assert.ok(w(kit.riempi(T.conta_token, { n: tokenFrase(sc, f.id).length }), 15, { grassetto: true }) <= LI.contatore.max);
    }
    assert.ok(w(T.conta_token_attesa, 15, { grassetto: true }) <= LI.contatore.max);
    assert.ok(w(plurale(T, "diverse", 5, { totale: 5 }), 14, { grassetto: true }) <= LI.diverse.max);
    assert.ok(w(kit.riempi(T.temperatura_valore, { t: decimale(sc, 1.5) }), 14, { grassetto: true }) <= GEO.temp.x0 - GEO.temp.x_titolo - 16);
    assert.ok(righe(sc.finestra.domanda, LI.domanda.max) <= LI.domanda.righe && righe(sc.cutoff.domanda, LI.domanda.max) <= LI.domanda.righe);
    assert.ok(righe(sc.finestra.chiave_breve, LI.chiave.max) <= LI.chiave.righe);
    for (const k of ["chiave_dentro", "chiave_fuori", "chiave_parziale"]) assert.ok(kit.aCapoPx(T[k], 14, LI.stato.max, { grassetto: true }).length <= LI.stato.righe, k);
    for (const k of ["breve_ok", "breve_ko"]) assert.ok(righe(sc.finestra[k], LI.risposta.max) <= LI.risposta.righe, k);
    for (const r of sc.cutoff.risposte) assert.ok(righe(r.breve, LI.risposta.max) <= LI.risposta.righe, r.breve);
    assert.ok(righe(sc.etichette.nessuna_risposta, LI.risposta.max) <= LI.risposta.righe);
    for (const v of sc.finestra.valori) {
      const f = finestraContesto(sc, st({ finestra: v }));
      assert.ok(w(kit.riempi(T.fuori_n, { n: f.fuori }), 14, { grassetto: true }) <= LI.nastro_sotto.max && w(kit.riempi(T.dentro_n, { n: v }), 14, { grassetto: true }) <= LI.nastro_sotto.max);
      assert.ok(w(kit.riempi(T.finestra_uso, { totale: f.totale, finestra: v })) + w(sc.etichette.email_cliente, 14, { grassetto: true }) + 16 <= GEO.nastro.x1 - GEO.nastro.x0);
    }
    assert.ok(righe(sc.cutoff.fatto_vecchio, LI.vecchio.max) <= LI.vecchio.righe);
    for (const f of sc.cutoff.fatti) { assert.ok(righe(f.testo, LI.fatto.max) <= LI.fatto.righe, f.testo); assert.ok(postoNelContesto(sc, kit, f.id).x1 <= LI.contesto.x1, f.breve); }
    assert.ok(yBarra(5) + GEO.barre.h <= GEO.temp.y - 24 && yGen(4) + GEO.gen.h <= GEO.gen.y_diverse - 14 && GEO.gen.y_diverse <= GEO.temp.y - 24);
    assert.ok(xTemp(sc, sc.temperatura.valori.at(-1)) === GEO.temp.x1);
  });
}
