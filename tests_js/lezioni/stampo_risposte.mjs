// Prove della lezione PO5.3 "Lo stampo" (validatore, motori, CRM, geometria; entrambe le lingue).
import { schemaAttivo, valida, esitoInvio, ordinaCRM, fuoriOggi, tentativi, verifica, rispostaDelValidatore, righeCarta, valoreCarta, limiti, geometria, riquadroEtichetta, riquadroForma, riquadroCoperchio, rigaCRM, plurale, VB, GEO } from "../../webapp/animazioni/stampo_risposte.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "stampo_risposte: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("stampo_risposte.json"), lingua);
  const sc = L.scenario;
  const base = JSON.parse(JSON.stringify(L.segmenti[0].stato_animazione));
  const tutte = { elenco: true, limiti: true, obbligatori: true, chiuso: true };
  const st = (d) => ({ ...base, ...d, regole: { ...base.regole, ...((d && d.regole) || {}) } });
  const r = (id) => sc.risposte.find((x) => x.id === id);
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const LIM = limiti();

  prova(`[${lingua}] stampo_risposte: passi validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") { assert.ok(seg.prova); assert.ok(/finestra 3|window 3/.test(seg.prova), seg.id); }
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(L.segmenti.length - 1 >= 4 && L.segmenti.length - 1 <= 6);
    const c = (id) => L.segmenti.find((x) => x.id === id).stato_animazione.comandi;
    assert.ok(c("chiedere_al_motore").includes("motore"));
    assert.ok(c("validare_sempre").includes("validazione"));
    assert.ok(c("un_tentativo").includes("segui"));
    assert.deepEqual(c("decidi_stampo"), ["decidi"]);
  });

  prova(`[${lingua}] stampo_risposte: categorie e limiti dallo scenario, citati uguali nel testo; il modello rigoroso è quello di Groq scelto`, () => {
    const t = narr("contratto");
    for (const c of sc.categorie) assert.ok(t.includes(c), c);
    assert.ok(t.includes(String(sc.punteggio_min)) && t.includes(String(sc.punteggio_max)));
    assert.ok(narr("chiedere_al_motore").includes("openai/gpt-oss-20b"));
    assert.ok(narr("decidi_stampo").includes("11"), "il passo nomina l'esercizio dell'unità");
    const sch = schemaAttivo(sc, tutte);
    assert.deepEqual(sch.required, sc.campi);
    assert.equal(sch.additionalProperties, false);
    assert.deepEqual(sch.properties.categoria.enum, sc.categorie);
    assert.ok(!("required" in schemaAttivo(sc, { ...tutte, obbligatori: false })));
    assert.ok(!("enum" in schemaAttivo(sc, { ...tutte, elenco: false }).properties.categoria));
  });

  prova(`[${lingua}] stampo_risposte: il validatore ferma ogni risposta storta per il campo giusto, e solo con la sua regola accesa`, () => {
    assert.deepEqual(valida(sc, tutte, r("r1").campi), []);
    assert.deepEqual(valida(sc, tutte, r("r2").campi), []);
    assert.equal(valida(sc, tutte, r("r3").campi)[0].campo, "punteggio");
    assert.equal(valida(sc, tutte, r("r4").campi)[0].regola, "elenco");
    assert.equal(valida(sc, tutte, r("r5").campi)[0].regola, "chiuso");
    assert.equal(valida(sc, tutte, r("r6").campi)[0].regola, "obbligatori");
    assert.equal(valida(sc, tutte, r("r7").campi)[0].regola, "limiti");
    assert.deepEqual(valida(sc, { ...tutte, elenco: false }, r("r4").campi), []);
    assert.deepEqual(valida(sc, { ...tutte, chiuso: false }, r("r5").campi), []);
    assert.deepEqual(valida(sc, { ...tutte, obbligatori: false }, r("r6").campi), []);
    assert.deepEqual(valida(sc, { ...tutte, limiti: false }, r("r7").campi), []);
    assert.equal(valida(sc, { elenco: false, limiti: false, obbligatori: false, chiuso: false }, r("r3").campi).length, 1, "il tipo si controlla sempre");
    for (const x of sc.risposte) if (x.variante) assert.deepEqual(valida(sc, tutte, x.variante), [], `variante di ${x.id} valida`);
  });

  prova(`[${lingua}] stampo_risposte: motori, validazione spenta e CRM`, () => {
    assert.equal(esitoInvio(sc, st({ motore: "finto" }), r("r4").campi, r("r4").variante).tipo, "rifiutata");
    assert.equal(esitoInvio(sc, st({ motore: "groq_meglio" }), r("r4").campi, r("r4").variante).tipo, "rifiutata");
    const ol = esitoInvio(sc, st({ motore: "ollama" }), r("r4").campi, r("r4").variante);
    assert.ok(ol.vincolata && ol.tipo === "accettata");
    assert.equal(esitoInvio(sc, st({ motore: "groq_rigoroso", regole: { obbligatori: false } }), r("r1").campi, null).tipo, "motore_400");
    assert.equal(esitoInvio(sc, st({ motore: "groq_rigoroso", regole: { chiuso: false } }), r("r1").campi, null).tipo, "motore_400");
    // stampo incompleto: la risposta passa il nostro controllo ma arriva storta
    assert.equal(esitoInvio(sc, st({ regole: { elenco: false } }), r("r4").campi, r("r4").variante).tipo, "storta");
    assert.equal(esitoInvio(sc, st({ validazione: false }), r("r3").campi, r("r3").variante).tipo, "storta");
    // il punteggio «alto» finisce in fondo e il lead esce dalle chiamate di oggi; la risposta valida ci entra
    const lista = ordinaCRM(sc, r("r3").campi);
    assert.ok(lista.at(-1).nuovo);
    assert.ok(fuoriOggi(sc, r("r3").campi));
    assert.ok(!fuoriOggi(sc, r("r1").campi));
    assert.ok(esitoInvio(sc, st({ validazione: false }), r("r3").campi, null).testo.includes(sc.lead));
  });

  prova(`[${lingua}] stampo_risposte: un solo nuovo tentativo, poi stop con l'errore che nomina il campo`, () => {
    const t = tentativi(sc, st({}), r("r3"));
    assert.equal(t.tentativi.length, sc.tentativi_max);
    assert.ok(t.fermo);
    assert.ok(t.testo.includes("punteggio") && t.testo.includes(String(sc.tentativi_max)));
    assert.ok(!tentativi(sc, st({}), r("r1")).fermo);
  });

  prova(`[${lingua}] stampo_risposte: Decidi tu coerente col validatore e senza sequenze indovinabili`, () => {
    for (const c of sc.casi) assert.equal(rispostaDelValidatore(sc, c.campi), c.giusta, c.id);
    const ids = sc.risposte_gioco.map((x) => x.id);
    const punti = (f) => verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c, i) => [c.id, f(i)])) })).giuste;
    for (const x of ids) assert.ok(punti(() => x) <= 2, `sempre «${x}»`);
    for (let o = 0; o < ids.length; o++) { assert.ok(punti((i) => ids[(i + o) % ids.length]) <= 3); assert.ok(punti((i) => ids[(ids.length * 9 + o - i) % ids.length]) <= 3); }
    assert.ok(punti((i) => ids[i % ids.length]) <= 1, "risposta n = opzione n");
    assert.equal(punti((i) => sc.casi[i].giusta), sc.casi.length);
    assert.ok(plurale(sc.testi, "ver_punteggio", 1, { giuste: 1, totali: 5 }).startsWith("1 "));
  });

  prova(`[${lingua}] stampo_risposte: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    for (const vista of ["stampo", "decidi"]) {
      const riq = geometria(sc, kit, vista).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox);
        assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) { const a = riq[i].b, c = riq[j].b; assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`); }
    }
    // lo stampo sta sopra la banda, la lista del CRM non tocca lo stampo
    assert.ok(riquadroCoperchio().y + GEO.coperchio.h <= GEO.stampo.y + GEO.stampo.h && GEO.stampo.y + GEO.stampo.h < GEO.banda.y);
    assert.ok(GEO.stampo.x + GEO.stampo.w < GEO.crm.x);
  });

  prova(`[${lingua}] stampo_risposte: schede, valori nelle forme, regole, motore, CRM e banda ci stanno`, () => {
    const E = sc.etichette, T = sc.testi;
    const tutteCampi = [...sc.risposte.flatMap((x) => [x.campi, x.variante].filter(Boolean)), ...sc.casi.map((c) => c.campi)];
    for (const campi of tutteCampi) {
      const righe = righeCarta(sc, campi);
      assert.ok(righe.length <= LIM.carta.righe);
      for (const rg of righe) assert.ok(kit.larghezzaStimata(rg.testo, 14, { mono: true }) <= LIM.carta.max, rg.testo);
      sc.campi.forEach((c, k) => {
        if (!(c in campi)) return;
        const f = riquadroForma(k);
        const wNome = kit.larghezzaStimata(c, 14, { mono: true, grassetto: true });
        const wVal = kit.larghezzaStimata(valoreCarta(campi[c]), 14, { mono: true, grassetto: true });
        assert.ok(8 + wNome + 10 + wVal + 8 <= f.w, `forma ${c}: ${valoreCarta(campi[c])}`);
      });
    }
    for (const k of ["regola_categoria", "regola_categoria_libera", "regola_punteggio", "regola_punteggio_libera", "regola_motivo"]) assert.ok(kit.larghezzaStimata(E[k], 14) <= LIM.regola_forma.max, E[k]);
    for (const k of ["coperchio_si", "coperchio_no", "obbligatori_si", "obbligatori_no", "manca"]) assert.ok(kit.larghezzaStimata(E[k], 14, { grassetto: true }) <= LIM.regola_forma.max, E[k]);
    for (const m of sc.motori) { assert.ok(kit.larghezzaStimata(m.nome, 15, { grassetto: true }) <= LIM.motore.max, m.nome); assert.ok(kit.larghezzaStimata(m.parametro, 14, { mono: true }) <= LIM.motore.max, m.parametro); }
    for (const k of ["accettate", "rifiutate", "storte"]) assert.ok(kit.larghezzaStimata(E[k], 14, { grassetto: true }) <= LIM.contatore.max);
    for (const x of [...sc.crm, { nome: sc.lead_breve, punteggio: "alto" }, { nome: sc.lead_breve, punteggio: 140 }]) assert.ok(24 + kit.larghezzaStimata(x.nome, 14, { grassetto: true }) + 10 + kit.larghezzaStimata(valoreCarta(x.punteggio), 14, { grassetto: true }) + 8 <= GEO.crm.w, x.nome);
    for (const t of [E.crm, E.crm_sotto]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= GEO.crm.w, t);
    assert.ok(rigaCRM(sc.crm.length).y + GEO.crm.h <= GEO.banda.y - 4, "4 righe del CRM sopra la banda");
    const messaggi = [T.breve_rigoroso, ...sc.risposte.flatMap((x) => [x.campi, x.variante].filter(Boolean)).map((c) => esitoInvio(sc, st({ validazione: false }), c, null).testo),
      ...sc.risposte.map((x) => esitoInvio(sc, st({}), x.campi, null)).filter((e) => e.tipo === "rifiutata").map((e) => e.breve), tentativi(sc, st({}), r("r3")).testo,
      ...sc.risposte.map((x) => x.nome), E.consegna_decidi];
    for (const m of messaggi) assert.ok(kit.aCapoPx(m, 14, LIM.banda.max, { grassetto: true }).length <= LIM.banda.righe, `banda: «${m}»`);
  });

  prova(`[${lingua}] stampo_risposte: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((x) => ({ ...x, stato_animazione: null })));
    raccogli(sc.casi.map((c) => c.spiega));
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`); }
  });
}
