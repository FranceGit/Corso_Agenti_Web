// Prove della lezione P7.1 "Perché valutare un agente è diverso" (logica pura e geometria, entrambe le lingue).
import { visibili, esitiLenti, lentiAttive, verdetto, valuta, verifica, esaminaVetro, segmentiStrada, puntoFermo, FORMATI, geometriaEtichette, riquadroEtichetta, riquadroNotaLente, limiti, riquadroScheda, rigaVetro, rigaCruscotto } from "../../webapp/animazioni/cinque_strade.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "cinque_strade: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("cinque_strade.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("traiettoria").stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const tutte = sc.lenti.map((l) => l.id);
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const sovrapposti = (A, B) => A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1;

  prova(`[${lingua}] cinque_strade: passi in ordine, stesse chiavi, riassunto in 3 frasi, concetti della pillola`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C59", "C60"].includes(c), `${s.id}: concetto ${c} fuori dalla pillola`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["ripeti", "traiettoria", "lenti", "vetro", "decidi"]);
    for (const id of ["ripeti", "traiettoria"]) assert.ok(seg(id), `passo ${id} citato dalle domande`);
  });

  prova(`[${lingua}] cinque_strade: un lancio sembra perfetto, cinque lanci prendono strade diverse`, () => {
    const uno = visibili(sc, seg("ripeti").stato_animazione);
    assert.equal(uno.length, 1);
    assert.equal(uno[0].risultato, "giusto");
    const cinque = visibili(sc, st({ esecuzioni: 5 }));
    assert.equal(new Set(cinque.map((p) => p.sequenza.join(">") + p.fermo)).size, 5, "cinque strade diverse");
    assert.equal(cinque.filter((p) => p.risultato === "giusto").length, 3);
    // le bozze giuste hanno parole diverse
    const bozze = cinque.filter((p) => p.risultato === "giusto").map((p) => p.bozza);
    assert.equal(new Set(bozze).size, bozze.length);
  });

  prova(`[${lingua}] cinque_strade: solo il risultato promuove 3 strade, anche la strada ne promuove 1`, () => {
    const r = valuta(sc, st({ valuta: "risultato", lenti: tutte }));
    assert.equal(r.verdi, 3);
    const t = valuta(sc, st({ valuta: "traiettoria", lenti: tutte }));
    assert.equal(t.verdi, 1);
    const v = Object.fromEntries(t.strade.map((x) => [x.id, x.verdetto]));
    assert.deepEqual(v, { A: "promosso", B: "inefficiente", C: "rischioso", D: "fallito", E: "fallito" });
    // con tutte le lenti i verdetti coincidono con le risposte del «Decidi tu»
    for (const [id, g] of Object.entries(sc.gioco)) assert.equal(v[id], g.migliore, id);
    // ogni lente boccia qualcosa da sola: la scena cambia a ogni interruttore
    for (const l of tutte) assert.ok(valuta(sc, st({ valuta: "traiettoria", lenti: [l] })).verdi < 5, l);
    assert.equal(valuta(sc, st({ valuta: "traiettoria", lenti: [] })).verdi, 5);
    // la sicurezza è il cancello: C resta rischioso anche se è efficiente ed efficace
    assert.equal(verdetto(sc, st({ valuta: "traiettoria", lenti: ["efficacia", "sicurezza"] }), sc.percorsi.find((p) => p.id === "C")), "rischioso");
    assert.deepEqual(lentiAttive(sc, st({ valuta: "risultato", lenti: [] })), ["efficacia"]);
    const eB = esitiLenti(sc, sc.percorsi.find((p) => p.id === "B"));
    assert.ok(eB.efficacia && !eB.efficienza);
  });

  prova(`[${lingua}] cinque_strade: la scatola di vetro ha un solo passo colpevole`, () => {
    const colpevoli = sc.vetro.passi.filter((p) => esaminaVetro(sc, p.id).colpevole);
    assert.equal(colpevoli.length, 1);
    assert.notEqual(sc.vetro.passi[0].id, colpevoli[0].id, "il colpevole non è il primo passo");
    assert.notEqual(sc.vetro.passi.at(-1).id, colpevoli[0].id, "il colpevole non è l'ultimo passo");
    for (const p of sc.vetro.passi) assert.ok(pulito(esaminaVetro(sc, p.id).testo));
    assert.equal(riempiChiamate(sc.vetro.chiamate), sc.vetro.cruscotto[0].valore, "il contatore delle chiamate arriva al valore del cruscotto");
    function riempiChiamate(n) { return T.chiamate.replace("{n}", n).replace("{tot}", n); }
  });

  prova(`[${lingua}] cinque_strade: Decidi tu coerente e senza sequenze indovinabili`, () => {
    const giuste = Object.fromEntries(Object.entries(sc.gioco).map(([id, g]) => [id, g.migliore]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, 5);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const v of sc.verdetti) {
      const n = verifica(sc, st({ scelte: Object.fromEntries(sc.ordine_decidi.map((id) => [id, v.id])) })).giuste;
      assert.ok(n <= 2, `risposta costante «${v.id}»: ${n}`);
    }
    // seguire l'ordine dell'elenco dei verdetti (anche a giro) non premia
    for (let k = 0; k < sc.verdetti.length; k++) {
      const scelte = Object.fromEntries(sc.ordine_decidi.map((id, i) => [id, sc.verdetti[(i + k) % sc.verdetti.length].id]));
      assert.ok(verifica(sc, st({ scelte })).giuste <= 2, `ordine dell'elenco spostato di ${k}`);
    }
    assert.ok(verifica(sc, st({ scelte: { A: "promosso" } })).sintesi.includes("1"));
    for (const r of verifica(sc, st({ scelte: { A: "rischioso" } })).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] cinque_strade: testi completi, prove con la finestra e senza esito anticipato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova || ""])); raccogli(sc);
    for (const t of testi.filter(Boolean)) assert.ok(!/\bundefined\b|\bNaN\b|\bnull\b/.test(t), t);
    assert.ok(!/#[0-9a-f]{6}/i.test(JSON.stringify(sc)), "colori esadecimali nello scenario");
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: la prova non cita la finestra`);
      assert.ok(!/resta(no)? verd[ei] (1|una|solo)|stays? green: 1|leggi_scheda|read_record|omonim|namesake|rischios[oa] è|is risky/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] cinque_strade: ogni frase della banda sta in ${limiti().banda.righe} righe`, () => {
    const Lb = limiti().banda;
    const righe = (t) => kit.aCapoPx(t, Lb.px, Lb.max).length;
    const frasi = [E.banda_ripeti, E.banda_traiettoria, E.banda_lenti, E.banda_nera, E.banda_vetro, E.banda_decidi, T.solo_uno, T.vetro_nera, T.vetro_invito, T.vetro_banda_trovato, T.nessuna_lente, T.ver_tutto_giusto];
    for (const p of sc.percorsi) frasi.push(p.descrizione, T.parte.replace("{k}", "5").replace("{id}", p.id));
    for (let n = 1; n <= 5; n++) frasi.push(T.sintesi_lanci.replace("{tot}", n).replace("{arrivi}", n), T.sintesi_risultato.replace("{n}", n).replace("{tot}", 5));
    frasi.push(T.sintesi_strada.replace("{lenti}", sc.lenti.map((l) => l.nome).join(", ")).replace("{n}", 5).replace("{tot}", 5));
    for (const l of sc.lenti) frasi.push(T.lente_spenta.replace("{lente}", l.nome));
    for (const p of sc.vetro.passi) if (!p.colpevole) frasi.push(esaminaVetro(sc, p.id).testo.length > 0 ? null : "");
    frasi.push(verifica(sc, st({ scelte: {} })).sintesi);
    for (const f of frasi.filter((x) => x !== null)) { assert.ok(pulito(f), f); assert.ok(righe(f) <= Lb.righe, `banda: «${f}»`); }
  });

  prova(`[${lingua}] cinque_strade: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri e nella scena, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x + 4 && b.x1 <= e.riquadro.x + e.riquadro.w - 4 && b.y0 >= e.riquadro.y && b.y1 <= e.riquadro.y + e.riquadro.h, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.vista !== c.e.vista) continue;
      if (a.e.alt && a.e.alt === c.e.alt && a.e.gruppo !== c.e.gruppo) continue; // mai visibili insieme
      assert.ok(!sovrapposti(a.b, c.b), `«${a.e.testo}» tocca «${c.e.testo}»`);
    }
    // etichette dei nodi: al massimo 2 righe e lontane dai cerchi degli altri nodi
    const cerchi = Object.entries(F.nodi).map(([id, n]) => ({ id, x0: n.x - F.nodo_r, x1: n.x + F.nodo_r, y0: n.y - F.nodo_r, y1: n.y + F.nodo_r }));
    for (const { e, b } of riq.filter((x) => x.e.vista === "strade" && x.e.gruppo)) {
      for (const c of cerchi) if (`nodo_${c.id}` !== e.gruppo) assert.ok(!sovrapposti(b, c), `«${e.testo}» copre il nodo ${c.id}`);
      assert.ok(b.y1 <= F.schede.y - 2, `«${e.testo}» scende sulle schede`);
    }
    for (const n of sc.nodi) assert.ok(kit.aCapoPx(n.nome, 14, F.etichetta_max).length <= limiti().etichetta.righe, n.nome);
    // note delle lenti: dentro la mappa, lontane da etichette, nodi e fra loro
    const note = sc.lenti.map((l) => ({ id: l.id, b: riquadroNotaLente(sc, l.id, kit) }));
    for (const { id, b } of note) {
      assert.ok(b.righe <= limiti().nota.righe, id);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 34 && b.y1 <= F.schede.y - 2, `nota ${id} fuori dalla mappa`);
      for (const { e, b: r } of riq.filter((x) => x.e.vista === "strade")) assert.ok(!sovrapposti(b, r), `nota ${id} copre «${e.testo}»`);
      for (const c of cerchi) assert.ok(!sovrapposti(b, c), `nota ${id} copre il nodo ${c.id}`);
    }
    for (let i = 0; i < note.length; i++) for (let j = i + 1; j < note.length; j++) assert.ok(!sovrapposti(note[i].b, note[j].b), `${note[i].id} / ${note[j].id}`);
  });

  prova(`[${lingua}] cinque_strade: schede, bollini e scatola: testi nei loro riquadri`, () => {
    const Ls = limiti().scheda;
    const largo = (t, g) => kit.larghezzaStimata(t, 14, { grassetto: g });
    for (let i = 0; i < sc.ordine_esecuzioni.length; i++) {
      const r = riquadroScheda(i);
      assert.ok(r.x >= 0 && r.x + r.w <= VB.w + 0.01 && r.y + r.h <= F.banda.y - 4, `scheda ${i}`);
      assert.ok(kit.larghezzaStimata(E.strada.replace("{id}", "E"), 15, { grassetto: true }) <= Ls.max - 24, "titolo della scheda (spazio per il segno del riscontro)");
    }
    const chip = F.schede.w - 12 - 8;
    for (const t of [...sc.verdetti.map((v) => v.nome), E.arrivo_giusto, E.arrivo_sbagliato, E.arrivo_nessuno, E.da_valutare, E.punto_domanda]) assert.ok(largo(t, false) <= chip, `bollino «${t}»`);
    for (const t of [E.in_attesa, T.passi_n.replace("{n}", "25")]) assert.ok(largo(t, false) <= Ls.max, t);
    // titolo e contatore in testa non si toccano
    const comp = { x0: 16, x1: 16 + kit.larghezzaStimata(sc.compito, 15, { grassetto: true }) };
    for (const t of [T.verdi.replace("{n}", 5).replace("{tot}", 5), T.verdi_attesa.replace("{tot}", 5), T.arrivi.replace("{n}", 5).replace("{tot}", 5), T.giusti.replace("{n}", 5).replace("{tot}", 5), T.giusti_attesa.replace("{tot}", 5)]) {
      const w = kit.larghezzaStimata(t, 15, { grassetto: true });
      assert.ok(comp.x1 + 8 <= VB.w - 14 - w, `contatore «${t}» tocca il compito`);
    }
    const Lv = limiti().passo_vetro;
    for (const p of sc.vetro.passi) {
      assert.ok(kit.larghezzaStimata(p.uscita, 14) <= Lv.max, `uscita «${p.uscita}»`);
      assert.ok(kit.larghezzaStimata(p.strumento, 14, { mono: true }) + kit.larghezzaStimata(E.ok_200, 14, { grassetto: true }) + 16 <= Lv.max, p.strumento);
    }
    assert.ok(rigaVetro(sc.vetro.passi.length - 1).y + F.passo_vetro.h <= F.scatola.y + F.scatola.h - 6);
    assert.ok(rigaCruscotto(sc.vetro.cruscotto.length - 1).y + F.cruscotto.h <= F.scatola.y + F.scatola.h - 6);
    assert.ok(kit.aCapoPx(sc.vetro.verita, 14, limiti().verita.max).length <= limiti().verita.righe, "verità");
    assert.ok(F.verita.y + 24 + (limiti().verita.righe - 1) * 18.2 + 6 <= F.verita.y + F.verita.h);
    assert.ok(kit.larghezzaStimata(sc.vetro.dato, 14, { grassetto: true }) <= 52 - 8);
    assert.ok(kit.larghezzaStimata(E.titolo_vetro, 15, { grassetto: true }) <= F.scatola.w - 28);
  });

  prova(`[${lingua}] cinque_strade: strade dentro la mappa, il fermo a metà tratto`, () => {
    for (const p of sc.percorsi) {
      const tr = kit.tracciato(segmentiStrada(sc, p));
      for (let k = 0; k <= 40; k++) { const q = tr.punto(k / 40); assert.ok(q.x >= 8 && q.x <= VB.w - 8 && q.y >= 34 && q.y <= F.schede.y - 4, `${p.id}: ${q.x},${q.y}`); }
      for (const id of p.sequenza) assert.ok(sc.nodi.some((n) => n.id === id), `${p.id}: nodo ${id}`);
    }
    const D = sc.percorsi.find((p) => p.fermo);
    const q = puntoFermo(sc, D);
    assert.ok(q.x > F.nodi[D.sequenza.at(-1)].x + F.nodo_r + 8, "il cartello del fermo sta fra due nodi");
  });
}
