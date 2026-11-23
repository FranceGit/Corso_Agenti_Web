// Prove della lezione P3.5 "Leggere le risposte dei clienti" riscritta con il kit (logica e geometria pure, IT ed EN).
import { daDecidere, voti, smista, verifica, testoConta, destinazioni, posizioniCard, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, yCorsia } from "../../webapp/animazioni/leggere_risposte.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "leggere_risposte: le prove richiedono il kit nel contesto");
  const grezza = leggi("leggere_risposte.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const E = sc.etichette, T = sc.testi;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const st = (id, d = {}) => ({ ...seg(id).stato_animazione, ...d });
  const VB = FORMATI.unico.vb;
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  const gioco = daDecidere(sc);

  prova(`[${lingua}] leggere_risposte: un solo nome per i contenitori delle risposte (quello del titolo della scena)`, () => {
    const termine = lingua === "it" ? /raccoglitor/i : /\btrays?\b/i;
    const altro = lingua === "it" ? /\bcorsi[ae]\b/i : /\blanes?\b/i;
    assert.ok(termine.test(E.titolo_scena), "il titolo della scena usa il termine");
    const testi = [L.sottotitolo, E.descrizione_scena, ...L.segmenti.flatMap((x) => [x.titolo, ...x.narrazione, x.prova || ""])];
    for (const x of testi) assert.ok(!altro.test(x), `termine diverso da quello della scena: «${x}»`);
  });

  prova(`[${lingua}] leggere_risposte: segmenti con stesse chiavi, «Prova tu» con le finestre, riassunto in 3 frasi, ≤ 500 parole`, () => {
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const x of L.segmenti) {
      assert.equal(Object.keys(x.stato_animazione).sort().join(), chiavi, x.id);
      if (x.id !== "riassunto") assert.ok(x.prova && /(finestra|window) [1-4]/.test(x.prova), `${x.id}: «Prova tu» senza finestre`);
    }
    assert.deepEqual(L.segmenti.map((x) => x.id), ["categorie", "soglia", "priorita", "decidi", "ciclo", "riassunto"]);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const parole = L.segmenti.reduce((n, x) => n + x.narrazione.join(" ").split(/\s+/).length + (x.prova ? x.prova.split(/\s+/).length : 0), 0);
    assert.ok(parole <= 500, `${parole} parole`);
    for (const d of grezza.domande) assert.ok(L.segmenti.some((x) => x.id === d.segmento_aiuto), `domanda ${d.id}`);
    // i comandi citati dai «Prova tu» esistono con lo stesso nome
    assert.ok(seg("priorita").prova.includes(E.priorita));
    assert.ok(seg("ciclo").prova.includes(E.ombra) && seg("ciclo").prova.includes(E.attiva));
  });

  prova(`[${lingua}] leggere_risposte: stato iniziale coerente (nessuna scelta, nulla verificato) e colori dalla palette`, () => {
    for (const x of L.segmenti) { assert.deepEqual(x.stato_animazione.scelte, {}); assert.equal(x.stato_animazione.verificato, false); }
    for (const d of destinazioni(sc)) { const r = d === "umano" ? sc.umano.ruolo : sc.categorie.find((c) => c.id === d).ruolo; assert.ok(kit.PALETTE[r], `${d}: ruolo ${r}`); }
    assert.ok(!JSON.stringify(grezza.scenario).match(/#[0-9a-f]{6}/i), "nessun colore esadecimale nello scenario");
  });

  prova(`[${lingua}] leggere_risposte: la soglia sposta il compromesso (più lavoro umano, meno errori)`, () => {
    const a = smista(sc, st("soglia", { soglia: sc.soglia.min })), b = smista(sc, st("soglia", { soglia: sc.soglia.max }));
    assert.ok(b.umano > a.umano, "più lavoro umano");
    assert.ok(b.errori < a.errori, "meno errori");
    for (const r of sc.risposte) { const v = voti(sc, r); assert.equal(Object.values(v.conteggi).reduce((x, y) => x + y, 0), sc.tentativi_totali); }
    assert.ok(pulito(testoConta(sc, a)) && pulito(testoConta(sc, b)));
  });

  prova(`[${lingua}] leggere_risposte: la regola della disiscrizione vince sempre (Elena Marchi)`, () => {
    const senza = smista(sc, st("priorita", { priorita: false })), con = smista(sc, st("priorita", { priorita: true }));
    const elena = sc.risposte.find((r) => r.mittente === "Elena Marchi");
    assert.notEqual(senza.righe.find((x) => x.id === elena.id).dest, "disiscrizione");
    assert.equal(con.righe.find((x) => x.id === elena.id).dest, "disiscrizione");
    assert.equal(con.gravi, 0);
  });

  prova(`[${lingua}] leggere_risposte: in ombra nessun errore arriva ai clienti e la persona legge tutto`, () => {
    const o = smista(sc, st("ciclo", { modalita: "ombra", soglia: 3, priorita: false })), at = smista(sc, st("ciclo", { modalita: "attiva", soglia: 3, priorita: false }));
    assert.equal(o.arrivati, 0);
    assert.equal(o.umano, o.tot);
    assert.equal(o.scoperti, at.errori);
    assert.ok(at.arrivati > 0);
    assert.ok(pulito(testoConta(sc, o)));
    const uno = { ...o, scoperti: 1 };
    assert.ok(!/\b1 (errori|errors)\b/.test(testoConta(sc, uno)), testoConta(sc, uno));
  });

  prova(`[${lingua}] leggere_risposte: Decidi tu coerente e non indovinabile`, () => {
    assert.equal(gioco.length, 4);
    assert.deepEqual([...gioco.map((r) => r.id)].sort(), sc.risposte.filter((r) => r.gioco).map((r) => r.id).sort());
    const giuste = Object.fromEntries(gioco.map((r) => [r.id, r.gioco.migliore]));
    assert.equal(verifica(sc, st("decidi", { scelte: giuste })).giuste, 4);
    assert.equal(verifica(sc, st("decidi")).giuste, 0);
    for (const d of destinazioni(sc)) assert.ok(verifica(sc, st("decidi", { scelte: Object.fromEntries(gioco.map((r) => [r.id, d])) })).giuste <= 1, `costante ${d}`);
    const ds = destinazioni(sc);
    for (const verso of [ds, [...ds].reverse()]) assert.ok(verifica(sc, st("decidi", { scelte: Object.fromEntries(gioco.map((r, i) => [r.id, verso[i]])) })).giuste <= 1, "ordine dell'elenco");
    const seq = gioco.map((r) => r.gioco.migliore);
    for (const p of [1, 2]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    assert.ok(verifica(sc, st("decidi", { scelte: { [gioco[0].id]: gioco[0].gioco.migliore } })).sintesi.includes("1"));
    for (const r of verifica(sc, st("decidi", { scelte: { r04: "umano", r08: "interessato" } })).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] leggere_risposte: testo in scena ≥ ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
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
    for (const r of sc.risposte) {
      assert.ok(W(r.sigla, 14) <= Lm.sigla.max, r.sigla);
      assert.ok(kit.aCapoPx(`«${r.testo}»`, 14, Lm.testo_carta.max).length <= Lm.testo_carta.righe, `testo di ${r.mittente} oltre 2 righe`);
      assert.ok(W(r.mittente, 15, { grassetto: true }) <= Lm.nome_carta.max);
      for (const s of [1, 3, 5]) assert.ok(W(kit.riempi(E.misura, { accordo: 5, totali: 5, soglia: s }), 14, { grassetto: true }) <= Lm.misura.max);
    }
    // pallini + nome della corsia votata stanno nella carta
    for (const d of destinazioni(sc)) {
      const nome = d === "umano" ? sc.umano.nome : sc.categorie.find((c) => c.id === d).nome;
      assert.ok(16 + W(E.tentativi_breve, 14, { grassetto: true }) + 5 * 20 + 6 + W(`→ ${nome}`, 14, { grassetto: true }) <= FORMATI.unico.carta.w - 6, `→ ${nome}`);
    }
    assert.ok(W(E.in_ombra, 14, { grassetto: true }) + 16 <= FORMATI.unico.corsie.x1 - FORMATI.unico.scivolo.x - 30, "cartello dell'ombra accanto allo scivolo");
    assert.ok(W(E.ciclo_titolo, 15, { grassetto: true }) <= Lm.misura.max);
    for (const t of [kit.riempi(E.ciclo_righe, { i: 3, n: 3 }), kit.riempi(E.ciclo_righe_1, { n: 3 }), E.azione_sospesa, E.attiva]) assert.ok(W(t, 14, { grassetto: true }) <= Lm.misura.max, t);
    for (const t of [kit.riempi(E.ore_breve, { ore: "16,7" }), kit.riempi(E.scoperti, { n: 3 }), kit.riempi(E.di_cui_gravi, { n: 1 })]) assert.ok(W(t, 14, { grassetto: true }) + W(kit.riempi(E.su_tot, { n: 11, tot: 11 }), 26, { grassetto: true }) + 24 <= FORMATI.unico.contatori.w, t);
  });

  prova(`[${lingua}] leggere_risposte: le card stanno nelle corsie senza sovrapporsi, in ogni soglia e regola`, () => {
    const C = FORMATI.unico.chip;
    for (const soglia of [3, 4, 5]) for (const priorita of [false, true]) for (const passo of ["categorie", "decidi"]) {
      const scelte = passo === "decidi" ? Object.fromEntries(gioco.map((r) => [r.id, "umano"])) : {};
      const pos = Object.entries(posizioniCard(sc, { ...st(passo), soglia, priorita, scelte, verificato: passo === "decidi" }));
      for (const [id, p] of pos) {
        assert.ok(p.x >= 0 && p.x + C.w <= VB.w - 4 && p.y >= 0, `${id} fuori`);
        if (p.corsia) { const i = destinazioni(sc).indexOf(p.corsia); assert.ok(p.y >= yCorsia(i) && p.y + C.h <= yCorsia(i) + FORMATI.unico.corsie.h, `${id} fuori dalla corsia`); assert.ok(p.x + C.w <= FORMATI.unico.corsie.x1, `${id} oltre la fine della corsia`); }
      }
      for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) { const a = pos[i][1], b = pos[j][1]; assert.ok(!(a.x < b.x + C.w && b.x < a.x + C.w && a.y < b.y + C.h && b.y < a.y + C.h), `${pos[i][0]} e ${pos[j][0]} si sovrappongono`); }
    }
    const attesa = posizioniCard(sc, st("decidi"));
    for (const r of gioco) { assert.equal(attesa[r.id].corsia, null); assert.ok(attesa[r.id].y >= FORMATI.unico.carta.y + FORMATI.unico.carta.h && attesa[r.id].y + C.h <= yCorsia(0), "la fila da decidere sta fra la carta e le corsie"); }
    assert.ok(FORMATI.unico.attesa.x + 3 * FORMATI.unico.attesa.passo + C.w <= VB.w - 4);
  });

  prova(`[${lingua}] leggere_risposte: banda e finestra 4 con testi completi (2 righe al massimo)`, () => {
    const testi = [T.attesa_decidi, T.ver_tutto_giusto];
    for (const soglia of [3, 4, 5]) for (const priorita of [false, true]) for (const modalita of ["attiva", "ombra"]) testi.push(testoConta(sc, smista(sc, { ...st("ciclo"), soglia, priorita, modalita })));
    testi.push(verifica(sc, st("decidi")).sintesi, verifica(sc, st("decidi", { scelte: { r04: "non_interessato" } })).sintesi);
    for (const t of testi) { assert.ok(pulito(t), t); assert.ok(kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2, `banda: «${t}»`); }
    for (const x of L.segmenti.filter((q) => q.prova)) assert.ok(!/salire|scendere|go up|go down|in «Disiscrizione»|to «Unsubscribe»/i.test(x.prova), `${x.id}: la prova anticipa l'esito`);
  });

  prova(`[${lingua}] leggere_risposte: ogni «Prova tu» dice dove agire (finestra 3, Prova) e poi dove guardare (finestra 2, Guarda)`, () => {
    const f3 = lingua === "it" ? "finestra 3 (Prova)" : "window 3 (Try)";
    const f2 = lingua === "it" ? "finestra 2 (Guarda)" : "window 2 (Watch)";
    for (const x of L.segmenti.filter((q) => q.prova)) {
      assert.ok(x.prova.startsWith(lingua === "it" ? "Nella finestra 3 (Prova)" : "In window 3 (Try)"), `${x.id}: il «Prova tu» non comincia dalla finestra 3`);
      assert.ok(x.prova.includes(f2) && x.prova.indexOf(f3) < x.prova.indexOf(f2), `${x.id}: manca «${f2}» dopo «${f3}»`);
      assert.ok(!/(finestra|window) 2[^.]*(clicca|click)/i.test(x.prova), `${x.id}: comando nella finestra 2`);
    }
  });
}
