// Prove della lezione P7.5 "Metriche di business e metriche tecniche" (logica pura e geometria, entrambe le lingue).
import { indice, altezzaBarra, valori, salita, esperimento, gruppi, volano, verifica, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, livello, postoMetrica, postoBarra, postoRuota, postoPuntino, puntoCurva, riquadroSituazione } from "../../webapp/animazioni/metriche_impatto.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "metriche_impatto: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("metriche_impatto.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("attivita_rischio").stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const sovrapposti = (A, B) => A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1;
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });

  prova(`[${lingua}] metriche_impatto: passi in ordine, stesse chiavi, riassunto in 3 frasi, concetti della pillola`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C67", "C68"].includes(c), `${s.id}: concetto ${c} fuori dalla pillola`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["piramide", "volume", "esperimento", "volano", "decidi"]);
    for (const id of ["attivita_rischio", "gruppo_controllo"]) assert.ok(seg(id), `passo ${id} citato dalle domande`);
  });

  prova(`[${lingua}] metriche_impatto: la latenza arriva alla stella polare, le email inviate no`, () => {
    const lat = salita(sc, "latenza");
    assert.ok(lat.arriva && lat.cammino.length >= 3, lat.cammino.join(">"));
    const em = salita(sc, "email");
    assert.ok(em.isolata && !em.arriva);
    for (const id of sc.impulsi) assert.ok(sc.metriche.some((m) => m.id === id), id);
    for (const [a, b] of sc.collegamenti) assert.ok(sc.metriche.some((m) => m.id === a) && sc.metriche.some((m) => m.id === b), `${a}>${b}`);
  });

  prova(`[${lingua}] metriche_impatto: il volume fa salire attività e rischio, non le opportunità`, () => {
    const v1 = valori(sc, 0), v5 = valori(sc, sc.volume.livelli.length - 1);
    assert.ok(v5.email >= 4 * v1.email);
    assert.ok(Math.abs(v5.opportunita - v1.opportunita) <= 0.2 * v1.opportunita, "opportunità quasi piatte");
    assert.ok(v5.disiscrizioni >= 10 * v1.disiscrizioni && v5.reclami > v1.reclami);
    for (const b of sc.barre) assert.ok(b.id in v1, b.id);
    // sulla scala comune: al volume ×1 le barre sono uguali; al massimo l'email è molto più alta delle opportunità
    const top = sc.volume.livelli.length - 1;
    assert.ok(new Set(sc.barre.map((b) => Math.round(altezzaBarra(sc, b.id, 0)))).size === 1);
    assert.ok(altezzaBarra(sc, "email", top) > 3 * altezzaBarra(sc, "opportunita", top));
    assert.ok(altezzaBarra(sc, "disiscrizioni", top) >= altezzaBarra(sc, "email", top));
  });

  prova(`[${lingua}] metriche_impatto: mese contro mese esagera, il gruppo di controllo si chiarisce con le settimane`, () => {
    const e = esperimento(sc, sc.settimane.valori[0]);
    assert.equal(e.apparente, 20);
    assert.ok(e.effetto_finale < (sc.esperimento.dicembre_agente - sc.esperimento.novembre), "l'effetto vero è minore di quello apparente");
    assert.ok(!esperimento(sc, sc.settimane.valori[0]).chiaro, "dopo 2 settimane è presto");
    assert.ok(esperimento(sc, sc.settimane.valori.at(-1)).chiaro, "dopo 12 settimane la differenza si vede");
    const g = gruppi(sc);
    assert.equal(g.length, sc.esperimento.lead_puntini);
    const n = g.filter((x) => x === "agente").length;
    assert.ok(n > g.length / 4 && n < (3 * g.length) / 4, "due gruppi di misura simile");
    assert.deepEqual(gruppi(sc), g, "divisione deterministica");
    assert.ok(sc.esperimento.barre_mese.filter((b) => b.nascosta).length === 1);
  });

  prova(`[${lingua}] metriche_impatto: il volano trasforma l'errore in un caso e migliora i numeri`, () => {
    const v0 = volano(sc, 0), v4 = volano(sc, sc.volano.passi.length);
    assert.equal(v4.casi, v0.casi + 1);
    assert.ok(v4.corrette > v0.corrette && v4.risposte > v0.risposte);
    assert.ok(!volano(sc, sc.volano.passi.length - 1).finito);
  });

  prova(`[${lingua}] metriche_impatto: Decidi tu coerente e senza sequenze indovinabili`, () => {
    const giuste = Object.fromEntries(sc.casi.map((q) => [q.id, q.migliore]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, sc.ordine_casi.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    const A = sc.numeri.map((n) => n.id);
    for (const a of A) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.ordine_casi.map((id) => [id, a])) })).giuste <= 2, `costante ${a}`);
    for (let k = 0; k < A.length; k++) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.ordine_casi.map((id, i) => [id, A[(i + k) % A.length]])) })).giuste <= 1, `ordine spostato di ${k}`);
    const q = sc.casi.find((c) => c.quasi.length);
    assert.equal(verifica(sc, st({ scelte: { [q.id]: q.quasi[0] } })).righe.find((r) => r.id === q.id).esito, "quasi");
    for (const r of verifica(sc, st({ scelte: {} })).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] metriche_impatto: testi completi, prove con la finestra e senza esito anticipato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova || ""])); raccogli(sc);
    for (const t of testi.filter(Boolean)) assert.ok(!/\bundefined\b|\bNaN\b|\bnull\b/.test(t), t);
    assert.ok(!/#[0-9a-f]{6}/i.test(JSON.stringify(sc)), "colori esadecimali nello scenario");
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: la prova non cita la finestra`);
      assert.ok(!/pipeline|rimbalz|bounces|piatt|flat|12 settimane si|set di valutazione|evaluation set/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] metriche_impatto: ogni frase della banda sta in ${limiti().banda.righe} righe`, () => {
    const Lb = limiti().banda;
    const righe = (t) => kit.aCapoPx(t, Lb.px, Lb.max).length;
    const v5 = valori(sc, 4);
    const frasi = [E.banda_piramide, E.banda_volume, E.banda_prima_dopo, E.banda_controllo, E.banda_volano, E.banda_decidi, T.nota_prima_dopo, T.divisi, T.verdetto_presto, T.verdetto_chiaro.replace("{diff}", "0,4"), T.volano_fine, sc.volano.osservazione, T.ver_tutto_giusto, verifica(sc, st({ scelte: {} })).sintesi,
      T.volume_attivita.replace("{f}", 5).replace("{email}", "10.000").replace("{opp}", v5.opportunita), T.volume_rischio.replace("{f}", 5).replace("{email}", "10.000").replace("{opp}", v5.opportunita).replace("{dis}", v5.disiscrizioni).replace("{rec}", v5.reclami)];
    for (const m of sc.metriche) frasi.push(m.spiega, T.parte_impulso.replace("{nome}", m.nome), T.isolata.replace("{nome}", m.nome), T.arriva.replace("{nome}", m.nome).replace("{arrivo}", sc.metriche[0].nome).replace("{passi}", 3));
    for (const p of sc.volano.passi) frasi.push(p.esito);
    for (const f of frasi) { assert.ok(pulito(f), f); assert.ok(righe(f) <= Lb.righe, `banda: «${f}»`); }
  });

  prova(`[${lingua}] metriche_impatto: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni per vista`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= F.banda.y - 2, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x + 4 && b.x1 <= e.riquadro.x + e.riquadro.w - 4, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.vista !== c.e.vista) continue;
      assert.ok(!sovrapposti(a.b, c.b), `«${a.e.testo}» tocca «${c.e.testo}»`);
    }
    // schede della piramide: dentro il loro livello e fra loro separate; le schede di lato non toccano la piramide
    const schede = sc.metriche.map((m) => ({ m, b: box(postoMetrica(sc, m.id)) }));
    for (const { m, b } of schede) {
      if (["stella", "obiettivi", "tecniche", "tracce"].includes(m.livello)) {
        const L = livello(m.livello);
        assert.ok(b.x0 >= L.x0 && b.x1 <= L.x1 && b.y1 <= L.y + L.h - 2, `${m.id} esce dal livello`);
      } else assert.ok(b.x0 >= livello("tracce").x1 + 8 && b.x1 <= VB.w - 8, `${m.id} di lato`);
      assert.ok(b.y1 <= F.banda.y - 4);
    }
    for (let i = 0; i < schede.length; i++) for (let j = i + 1; j < schede.length; j++) assert.ok(!sovrapposti(schede[i].b, schede[j].b), `${schede[i].m.id} / ${schede[j].m.id}`);
    for (const m of sc.metriche) assert.ok(kit.larghezzaStimata(m.breve, 14, { grassetto: true }) <= postoMetrica(sc, m.id).w - 12, m.breve);
    const nota = kit.larghezzaStimata(E.nota_isolata, 14, { grassetto: true }) + 16;
    // la nota «nessun collegamento» sta in alto a destra, sopra la colonna dell'attività e fuori dalla piramide
    const bn = { x0: VB.w - 8 - nota, x1: VB.w - 8, y0: F.nota_isolata_y - 18, y1: F.nota_isolata_y - 18 + 14 * 1.3 + 10 };
    assert.ok(bn.y0 >= 0 && bn.x0 >= livello("stella").x1 + 4, "nota fuori posto");
    for (const { e, b: q } of riq.filter((x) => x.e.vista === "piramide")) assert.ok(!sovrapposti(bn, q), `la nota copre «${e.testo}»`);
  });

  prova(`[${lingua}] metriche_impatto: barre, esperimento, volano e situazioni nei loro spazi`, () => {
    sc.barre.forEach((b, i) => {
      const p = postoBarra(i);
      assert.ok(p.x >= 8 && p.x + p.w <= VB.w - 8, b.id);
      assert.ok(kit.aCapoPx(b.nome, 14, limiti().barra.max).length <= limiti().barra.righe, b.nome);
      for (let k = 0; k < sc.volume.livelli.length; k++) {
        const i = indice(sc, b.id, k);
        const t = T.valore_indice.replace("{v}", valori(sc, k)[b.id].toLocaleString(sc.locale)).replace("{i}", i.toLocaleString(sc.locale, { maximumFractionDigits: 1 }));
        assert.ok(kit.larghezzaStimata(t, 15, { grassetto: true }) <= F.barre.passo - 8, t);
        assert.ok(F.barre.base - altezzaBarra(sc, b.id, k) - 10 - 15 >= 4, `valore di ${b.id} fuori dalla scena`);
      }
    });
    assert.ok(F.barre.etichetta_y + 18 + 4 <= F.banda.y - 4);
    for (let i = 0; i < sc.esperimento.lead_puntini; i++) {
      const q = postoPuntino(sc, i, "recinto");
      assert.ok(q.y + F.recinti.puntino <= F.recinti.y + F.recinti.h - 2 && q.x >= 8 && q.x <= VB.w - 8, `puntino ${i}`);
    }
    assert.ok(F.recinti.y + F.recinti.h + 18 <= F.grafico.y0, "recinti sopra il grafico");
    for (const k of [0, sc.esperimento.serie_agente.length - 1]) for (const v of [sc.esperimento.grafico_min - 1, sc.esperimento.grafico_max + 1]) { const p = puntoCurva(sc, k, v); assert.ok(p.y >= F.grafico.y0 && p.y <= F.grafico.y1); }
    const n = sc.volano.passi.length;
    for (let i = 0; i < n; i++) {
      const q = postoRuota(i, n);
      const b = { x0: q.x - F.ruota.chip_w / 2, x1: q.x + F.ruota.chip_w / 2, y0: q.y - F.ruota.chip_h / 2, y1: q.y + F.ruota.chip_h / 2 };
      assert.ok(b.x0 >= 4 && b.x1 <= F.pannello.x - 4 && b.y0 >= 4 && b.y1 <= F.banda.y - 4, `passo ${i} del volano`);
      assert.ok(kit.aCapoPx(sc.volano.passi[i].nome, 14, limiti().ruota.max, { grassetto: true }).length <= limiti().ruota.righe, sc.volano.passi[i].nome);
    }
    for (const t of [E.email_corrette, E.risposte_positive, T.volano_set.replace("{n}", 41)]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= limiti().pannello.max, t);
    sc.ordine_casi.forEach((id, i) => {
      const q = sc.casi.find((x) => x.id === id);
      assert.ok(kit.aCapoPx(q.testo, 14, limiti().situazione.max).length <= limiti().situazione.righe, q.testo);
      assert.ok(riquadroSituazione(i).y + F.situazione.h <= F.banda.y - 4, `situazione ${i}`);
    });
    for (const x of sc.numeri) assert.ok(kit.larghezzaStimata(x.breve, 14, { grassetto: true }) <= F.situazione.pillola_w - 12, x.breve);
  });

  prova(`[${lingua}] metriche_impatto: ogni «Prova tu» dice dove agire (finestra 3, Prova) e poi dove guardare (finestra 2, Guarda)`, () => {
    const f3 = lingua === "it" ? "finestra 3 (Prova)" : "window 3 (Try)";
    const f2 = lingua === "it" ? "finestra 2 (Guarda)" : "window 2 (Watch)";
    for (const x of L.segmenti.filter((q) => q.prova)) {
      assert.ok(x.prova.startsWith(lingua === "it" ? "Nella finestra 3 (Prova)" : "In window 3 (Try)"), `${x.id}: il «Prova tu» non comincia dalla finestra 3`);
      assert.ok(x.prova.includes(f2) && x.prova.indexOf(f3) < x.prova.indexOf(f2), `${x.id}: manca «${f2}» dopo «${f3}»`);
      assert.ok(!/(finestra|window) 2[^.]*(clicca|click)/i.test(x.prova), `${x.id}: comando nella finestra 2`);
    }
  });

  prova(`[${lingua}] metriche_impatto: la regola «differenza chiara» viene dallo scenario (esperimento.bande_differenza_chiara), errore chiaro se manca`, () => {
    const X = sc.esperimento;
    assert.ok(typeof X.bande_differenza_chiara === "number");
    for (let t = 1; t <= X.serie_agente.length; t++) {
      const e = esperimento(sc, t);
      assert.equal(e.chiaro, e.diff > X.bande_differenza_chiara * (X.banda_base / Math.sqrt(t)), `settimana ${t}`);
    }
    // alzando la soglia la differenza diventa chiara più tardi (o mai)
    const n = X.serie_agente.length;
    const prima = (x) => { for (let t = 1; t <= n; t++) if (esperimento(x, t).chiaro) return t; return n + 1; };
    assert.ok(prima({ ...sc, esperimento: { ...X, bande_differenza_chiara: X.bande_differenza_chiara * 2 } }) >= prima(sc));
    assert.throws(() => esperimento({ ...sc, esperimento: { ...X, bande_differenza_chiara: undefined } }, 4), /bande_differenza_chiara/);
    assert.throws(() => esperimento({ ...sc, esperimento: { ...X, bande_differenza_chiara: 0 } }, 4), /bande_differenza_chiara/);
  });
}
