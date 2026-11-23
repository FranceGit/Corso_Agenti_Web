// Prove della lezione P3.3 "Gli strati della scheda" (logica e geometria pure, entrambe le lingue).
import {
  statoScheda, contaPerStrato, esitoEmail, esitoTempo, esitoLimiti, testoPalco, azioneGiusta, verifica, esitoStrati, righeEtichetta, testoEtichetta,
  geometriaStrati, riquadroOrigine, cavo, segmentiVolo, frazioneCancello, larghezzaMeta, riquadriContatori, riquadriVaschette, riquadriDati,
  xMese, limiti, geometriaEtichette, riquadroEtichetta, coloreDi, campiDelloStrato, etaArricchiti, FORMATI,
} from "../../webapp/animazioni/strati_scheda.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "strati_scheda: le prove richiedono il kit nel contesto");
  const grezza = leggi("strati_scheda.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const E = sc.etichette, T = sc.testi;
  const VB = FORMATI.unico.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, arricchito: true, ...d, regole: { ...base.regole, ...(d.regole || {}) } });
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const due = (t, max) => kit.aCapoPx(t, 14, max, { grassetto: true }).length <= 2;
  const arricchiti = sc.strati.filter((x) => x.scadenza_mesi !== null).map((x) => x.id);
  const lead = sc.strati.find((x) => x.scadenza_mesi === null).id;
  const parole = (s) => s.narrazione.join(" ").split(/\s+/).length + (s.prova ? s.prova.split(/\s+/).length : 0);

  prova(`[${lingua}] strati_scheda: passi, stesse chiavi, riassunto in 3 frasi, ≤ 500 parole, segmenti per le domande di P3.3`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
    assert.deepEqual(L.segmenti.map((x) => x.id), ["strati", "etichette", "email", "tempo", "limiti", "decidi", "riassunto"]);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(!L.segmenti.at(-1).prova);
    const n = L.segmenti.reduce((k, s) => k + parole(s), 0);
    assert.ok(n <= 500, `${n} parole`);
    // ogni passo ha il suo stato: il passo dell'animazione coincide con l'id del segmento
    for (const seg of L.segmenti.slice(0, -1)) assert.equal(seg.stato_animazione.passo, seg.id);
    assert.equal(grezza.pillola, "P3.3");
  });

  prova(`[${lingua}] strati_scheda: stato iniziale (solo ciò che ha scritto Giulia, contatori degli altri strati a zero)`, () => {
    const s0 = { ...base };
    assert.equal(s0.arricchito, false);
    const n = contaPerStrato(sc, s0);
    assert.equal(n[lead], campiDelloStrato(sc, lead).length);
    for (const id of arricchiti) assert.equal(n[id], 0, id);
    const e = esitoStrati(sc, s0);
    assert.equal(e.classe, "neutro");
    assert.ok(pulito(e.testo) && e.testo.includes(String(n[lead])));
    assert.ok(statoScheda(sc, s0).filter((x) => x.visibile).every((x) => sc.campi.find((c) => c.id === x.id).strato === lead));
  });

  prova(`[${lingua}] strati_scheda: «Arricchisci» apre tre strati, ognuno con i suoi campi e la sua origine`, () => {
    const s = st();
    const n = contaPerStrato(sc, s);
    for (const x of sc.strati) assert.equal(n[x.id], sc.campi.filter((c) => c.strato === x.id && !c.regola).length, x.id);
    const e = esitoStrati(sc, s);
    assert.equal(e.classe, "ok");
    for (const x of sc.strati) assert.ok(e.testo.includes(String(n[x.id])));
    // i campi proposti solo nel passo «limiti» non compaiono negli altri passi
    for (const c of sc.campi.filter((x) => x.regola)) assert.ok(!statoScheda(sc, s).find((x) => x.id === c.id).visibile, c.id);
    // tre strati con tre colori diversi, nessuno dei colori di stato
    const colori = sc.strati.map((x) => coloreDi(sc, x.id, kit));
    assert.equal(new Set(colori).size, colori.length);
    for (const c of colori) assert.ok(!["errore", "avviso", "neutro", "ok"].includes(c), c);
  });

  prova(`[${lingua}] strati_scheda: etichette complete; fonte e modello si distinguono in «Quanto fidarsi»`, () => {
    for (const c of sc.campi.filter((x) => !x.regola)) {
      const righe = righeEtichetta(sc, c.id);
      assert.equal(righe.length, 7);
      for (const [k, v] of righe) assert.ok(pulito(k) && pulito(v), `${c.id}: ${k}`);
      assert.ok(pulito(testoEtichetta(sc, c.id)));
    }
    const fid = (id) => righeEtichetta(sc, id).find(([k]) => k === E.riga_fiducia)[1];
    assert.notEqual(fid("settore"), fid("pain"));
    // un'inferenza ha sempre la confidenza; un dato scritto da Giulia o da fonte no
    for (const c of sc.campi.filter((x) => !x.regola)) assert.equal(!!c.confidenza, c.strato === "modello", c.id);
    assert.equal(righeEtichetta(sc, "nome").find(([k]) => k === E.riga_confidenza)[1], E.confidenza_nessuna);
  });

  prova(`[${lingua}] strati_scheda: email — solo l'ipotesi scritta come fatto accende l'avviso`, () => {
    const tipi = Object.fromEntries(sc.email.frasi.map((f) => [f.id, esitoEmail(sc, f.id).tipo]));
    assert.deepEqual(tipi, { pain_fatto: "rischio", pain_spunto: "tono", settore_fatto: "fatto" });
    assert.equal(esitoEmail(sc, "").tipo, "attesa");
    for (const f of sc.email.frasi) {
      const e = esitoEmail(sc, f.id);
      assert.ok(pulito(e.testo) && pulito(e.spiega), f.id);
      assert.ok(kit.aCapoPx(f.testo, 14, limiti().email.max).length <= 2, `email: «${f.testo}»`);
      assert.ok(W(f.bottone, 14) < 260);
    }
    assert.ok(kit.aCapoPx(sc.email.vuota, 14, limiti().email.max).length <= 2);
    assert.ok(W(sc.email.testa, 14, { grassetto: true }) <= limiti().email.max);
  });

  prova(`[${lingua}] strati_scheda: il tempo invecchia solo gli strati arricchiti; alla scadenza l'orologio, la riverifica azzera l'età`, () => {
    const lim = Math.min(...sc.strati.filter((x) => x.scadenza_mesi !== null).map((x) => x.scadenza_mesi));
    assert.ok(lim < sc.parametri.mesi_max, "la scadenza deve stare dentro il cursore");
    for (let m = 0; m <= sc.parametri.mesi_max; m++) {
      const s = st({ passo: "tempo", mesi: m });
      const e = esitoTempo(sc, s);
      assert.ok(pulito(e.testo) && due(e.testo, limiti().banda.max), e.testo);
      const att = sc.campi.filter((c) => !c.regola && sc.strati.find((x) => x.id === c.strato).scadenza_mesi !== null && m >= sc.strati.find((x) => x.id === c.strato).scadenza_mesi).map((c) => c.id);
      assert.deepEqual([...e.scaduti].sort(), att.sort(), `mese ${m}`);
      for (const id of e.scaduti) assert.notEqual(sc.campi.find((c) => c.id === id).strato, lead);
    }
    assert.equal(esitoTempo(sc, st({ passo: "tempo", mesi: lim - 1 })).tipo, "fresco");
    assert.equal(esitoTempo(sc, st({ passo: "tempo", mesi: lim })).tipo, "scaduto");
    const dopo = st({ passo: "tempo", mesi: sc.parametri.mesi_max, riverificato: sc.parametri.mesi_max });
    assert.equal(etaArricchiti(dopo), 0);
    assert.equal(esitoTempo(sc, dopo).tipo, "riverificato");
    assert.throws(() => etaArricchiti(st({ mesi: 2, riverificato: 3 })), /riverificato/);
    assert.ok(pulito(T.tempo_fresco_1) && pulito(kit.riempi(T.tempo_scaduto_1, { n: 7 })));
    // il righello copre tutti i mesi dentro il palco
    assert.ok(xMese(sc, 0) >= FORMATI.unico.palco.x + 20 && xMese(sc, sc.parametri.mesi_max) <= FORMATI.unico.palco.x + FORMATI.unico.palco.w - 20);
  });

  prova(`[${lingua}] strati_scheda: regole dell'arricchimento — i cancelli fermano ciò che non va raccolto`, () => {
    const tutte = Object.fromEntries(sc.regole.map((r) => [r.id, true]));
    const nessuna = Object.fromEntries(sc.regole.map((r) => [r.id, false]));
    assert.equal(esitoLimiti(sc, st({ passo: "limiti", proposti: false })).tipo, "attesa");
    const on = esitoLimiti(sc, st({ passo: "limiti", proposti: true, regole: tutte }));
    assert.equal(on.rischio, 0);
    assert.equal(on.fermati, sc.regole.length);
    const off = esitoLimiti(sc, st({ passo: "limiti", proposti: true, regole: nessuna }));
    assert.equal(off.rischio, sc.regole.length);
    assert.equal(off.classe, "male");
    for (const r of sc.regole) {
      const una = esitoLimiti(sc, st({ passo: "limiti", proposti: true, regole: { ...tutte, [r.id]: false } }));
      assert.equal(una.rischio, 1, r.id);
      assert.equal(una.righe.find((x) => x.esito === "entrato_male").campo, r.campo);
    }
    // con la regola accesa: il campo senza fonte resta un posto vuoto dichiarato; la vita privata non entra affatto
    const vista = (regole) => Object.fromEntries(statoScheda(sc, st({ passo: "limiti", proposti: true, regole })).map((x) => [x.id, x]));
    const a = vista(tutte), b = vista(nessuna);
    assert.ok(a.budget.visibile && a.budget.modo === "vuoto");
    assert.ok(!a.vita_privata.visibile);
    assert.equal(b.budget.modo, "rischio");
    assert.equal(b.vita_privata.modo, "rischio");
    for (const x of [...on.righe, ...off.righe]) assert.ok(pulito(x.testo), x.testo);
    for (const t of [on.testo, off.testo, T.attesa_limiti, kit.riempi(T.limiti_rischio_1, {})]) assert.ok(pulito(t) && due(t, limiti().banda.max), t);
    // la pillola dell'esito accanto al nome della regola, nel palco, senza toccarlo
    for (const x of [...on.righe, ...off.righe].filter((q) => q.regola)) {
      const r = sc.regole.find((q) => q.id === x.regola);
      const P = FORMATI.unico.palco;
      const w = W(testoPalco(sc, x), 14, { grassetto: true }) + 16;
      assert.ok(P.x + P.pad + W(r.nome, 14, { grassetto: true }) + 8 <= P.x + P.w - P.pad - w, `regola «${r.nome}» e «${x.testo}»`);
    }
    // il cancello sta sul cavo, prima della scheda
    for (const r of sc.regole) {
      const f = frazioneCancello(sc, r.campo, kit);
      assert.ok(f > 0 && f < 0.5, `${r.id}: ${f}`);
      const [p0, p1] = cavo(sc, sc.campi.find((c) => c.id === r.campo).strato);
      assert.ok(FORMATI.unico.cancello.x > p1.x && FORMATI.unico.cancello.x + FORMATI.unico.cancello.w < p0.x);
    }
  });

  prova(`[${lingua}] strati_scheda: Decidi tu — risposta ricavata dalle caratteristiche e non indovinabile`, () => {
    const dati = sc.decidi.dati;
    const giuste = Object.fromEntries(dati.map((d) => [d.id, azioneGiusta(sc, d)]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, dati.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    // ogni azione è giusta almeno una volta e nessuna risposta costante supera 2 punti su 6
    for (const a of sc.decidi.azioni) assert.ok(Object.values(giuste).includes(a.id), `azione ${a.id} mai giusta`);
    for (const a of sc.decidi.azioni) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(dati.map((d) => [d.id, a.id])) })).giuste <= 2, `costante ${a.id}`);
    // l'ordine dell'elenco delle azioni (in avanti e all'indietro, ciclico) non fa più di 1 punto; le risposte non sono periodiche
    const ids = sc.decidi.azioni.map((a) => a.id);
    for (const verso of [ids, [...ids].reverse()]) {
      const scelte = Object.fromEntries(dati.map((d, i) => [d.id, verso[i % ids.length]]));
      assert.ok(verifica(sc, st({ scelte })).giuste <= 1, "ordine dell'elenco");
    }
    const seq = dati.map((d) => giuste[d.id]);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    // ogni regola della lezione ha il suo dato
    assert.ok(dati.some((d) => d.fuori_scopo) && dati.some((d) => d.vietato_dai_termini));
    assert.ok(dati.some((d) => giuste[d.id] === "riverifica" && d.strato !== lead));
    assert.ok(dati.filter((d) => d.strato === "modello").every((d) => giuste[d.id] === "tono"), "anche con confidenza alta un'inferenza è solo per il tono");
    const v1 = verifica(sc, st({ scelte: { [dati[0].id]: giuste[dati[0].id] } }));
    assert.ok(v1.sintesi.includes("1"));
    for (const r of verifica(sc, st({ scelte: Object.fromEntries(dati.map((d) => [d.id, "fatto"])) })).righe) assert.ok(pulito(r.testo), r.testo);
    for (const t of [T.ver_tutto, v1.sintesi, verifica(sc, st({ scelte: giuste })).sintesi]) assert.ok(due(t, limiti().banda.max), t);
  });

  prova(`[${lingua}] strati_scheda: testo in scena ≥ ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      if (e.px) assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo || e.id}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo || e.id}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.alternativa && c.e.alternativa && a.e.alternativa !== c.e.alternativa) continue; // contenuti del palco di passi diversi: uno alla volta
      assert.ok(!(a.b.x0 < c.b.x1 && c.b.x0 < a.b.x1 && a.b.y0 < c.b.y1 && c.b.y0 < a.b.y1), `«${a.e.testo || a.e.id}» tocca «${c.e.testo || c.e.id}»`);
    }
    // strati, origini, palco e banda non si toccano e stanno nella scena
    const geo = geometriaStrati(sc);
    const P = FORMATI.unico.palco, B = FORMATI.unico.banda;
    for (let k = 1; k < geo.length; k++) assert.ok(geo[k].y >= geo[k - 1].y + geo[k - 1].h + 2);
    assert.ok(geo.at(-1).y + geo.at(-1).h < P.y && P.y + P.h < B.y && B.y + B.h <= VB.h);
    for (const g of geo) {
      const o = riquadroOrigine(sc, g.id);
      assert.ok(o.x > g.x + g.w + 24 && o.x + o.w <= VB.w - 6 && o.y >= g.y - 2 && o.y + o.h <= g.y + g.h + 2, `origine ${g.id}`);
    }
    // l'ultimo strato dello scenario sta in cima, il primo in fondo (le ipotesi sopra i dati dichiarati)
    assert.deepEqual(geo.map((g) => g.id), [...sc.strati].reverse().map((x) => x.id));
    // il volo di un campo resta nella scena e finisce nella sua riga
    for (const c of sc.campi) {
      const tr = kit.tracciato(segmentiVolo(sc, c.id));
      for (let k = 0; k <= 30; k++) { const p = tr.punto(k / 30); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= P.y, `volo ${c.id}`); }
    }
    // contatori, vaschette e gettoni del «Decidi tu»
    for (const r of riquadriContatori(sc)) assert.ok(W(sc.strati.find((x) => x.id === r.id).origine, 14, { grassetto: true }) + 26 + 30 <= r.w, `contatore ${r.id}`);
    for (const r of riquadriVaschette(sc)) {
      const a = sc.decidi.azioni.find((x) => x.id === r.id);
      const rr = kit.aCapoPx(a.nome, 14, r.w - 16, { grassetto: true });
      assert.ok(rr.length <= limiti().vaschetta.righe, `vaschetta «${a.nome}»`);
      assert.ok(18 + (rr.length - 1) * 14 * kit.TIPO.interlinea + 6 < r.h - FORMATI.unico.vaschetta.numero_dal_fondo - 22 * 0.8, `vaschetta «${a.nome}»: il numero tocca il nome`);
    }
    const rd = riquadriDati(sc);
    sc.decidi.dati.forEach((d, i) => assert.ok(34 + W(d.testo, 14, { grassetto: true }) <= rd[i].w - 8, `dato «${d.testo}»`));
    assert.ok(rd.at(-1).y + rd.at(-1).h <= P.y - 4);
    // etichetta in primo piano: righe di 2 righe al massimo, dentro il pannello
    const PP = FORMATI.unico.primo;
    for (const c of sc.campi.filter((x) => !x.regola)) {
      let y = PP.y + PP.y_prima;
      for (const [k, v] of righeEtichetta(sc, c.id)) {
        assert.ok(W(k, 14, { grassetto: true }) <= PP.col_valore - 28, k);
        const n = kit.aCapoPx(v, 14, limiti().primo.max).length;
        assert.ok(n <= limiti().primo.righe, `${c.id}: «${v}»`);
        y += PP.passo + (n - 1) * 18;
      }
      assert.ok(y <= PP.y + PP.h - 30, `${c.id}: l'etichetta tocca «${E.chiudi}»`);
      assert.ok(W(`${E.titolo_etichetta}: ${c.nome}`, 18, { grassetto: true }) + 44 <= PP.w - 20);
    }
    // ogni riga: nome, valore e parte destra (tacche, età, «riverifica») stanno nella riga senza toccarsi
    for (const g of geo) for (const r of g.righe) {
      const c = sc.campi.find((x) => x.id === r.campo);
      const fine = FORMATI.unico.strati.x_testo + W(`${c.nome}:`, 14, { grassetto: true }) + 5 + W(c.valore, 14);
      assert.ok(g.x + fine + 10 <= r.x + r.w - FORMATI.unico.strati.meta_dx - larghezzaMeta(sc, kit, c.id), `riga ${c.id}`);
      if (c.regola === "affidabilita") assert.ok(FORMATI.unico.strati.x_testo + W(`${c.nome}:`, 14, { grassetto: true }) + 10 + W(E.vuoto_nessuna_fonte, 14, { grassetto: true }) <= r.w - FORMATI.unico.strati.meta_dx, `riga ${c.id}: «${E.vuoto_nessuna_fonte}»`);
    }
  });

  prova(`[${lingua}] strati_scheda: testi della banda in 2 righe e completi`, () => {
    const testi = [esitoStrati(sc, base).testo, esitoStrati(sc, st()).testo, T.attesa_etichette, T.attesa_email, T.tempo_riverificato];
    for (const x of sc.strati) testi.push(kit.riempi(T.arricchisce_strato, { strato: x.nome, n: 9 }), kit.riempi(T.arricchisce_strato_1, { strato: x.nome }));
    for (const c of sc.campi.filter((x) => !x.regola)) testi.push(testoEtichetta(sc, c.id));
    for (const f of sc.email.frasi) testi.push(esitoEmail(sc, f.id).testo);
    for (const t of testi) { assert.ok(pulito(t), t); assert.ok(due(t, limiti().banda.max), `banda: «${t}»`); }
  });

  prova(`[${lingua}] strati_scheda: colori degli strati dallo scenario (errore chiaro se mancano o non sono della palette)`, () => {
    for (const x of sc.strati) assert.ok(x.colore in kit.PALETTE, x.id);
    const senza = { ...sc, strati: sc.strati.map((x, i) => (i === 1 ? { ...x, colore: undefined } : x)) };
    assert.throws(() => coloreDi(senza, sc.strati[1].id, kit), /manca il colore/);
    assert.throws(() => coloreDi({ ...sc, strati: sc.strati.map((x) => ({ ...x, colore: "viola" })) }, sc.strati[0].id, kit), /palette/);
    assert.throws(() => statoScheda(sc, { ...st(), mesi: 1, riverificato: 2 }), /riverificato/);
    assert.throws(() => geometriaStrati({ ...sc, campi: [...sc.campi, ...sc.campi.map((c) => ({ ...c, id: `${c.id}_2` }))] }), /non stanno sopra il palco/);
  });

  prova(`[${lingua}] strati_scheda: ogni «Prova tu» dice dove agire (finestra 3, Prova) e dove guardare, in ordine, senza dare l'esito`, () => {
    const f3 = lingua === "it" ? "finestra 3 (Prova)" : "window 3 (Try)";
    const f2 = lingua === "it" ? "finestra 2 (Guarda)" : "window 2 (Watch)";
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      assert.ok(seg.prova.startsWith(lingua === "it" ? "Nella finestra 3 (Prova)" : "In window 3 (Try)"), `${seg.id}: il «Prova tu» non comincia dalla finestra 3`);
      assert.ok(seg.prova.includes(f3) && seg.prova.includes(f2), `${seg.id}: mancano finestra 3 o 2 con l'etichetta`);
      assert.ok(seg.prova.indexOf(f3) < seg.prova.indexOf(f2), `${seg.id}: prima si agisce, poi si guarda`);
      assert.ok(!/(finestra|window) 2[^.]*(clicca|click|premi|press)/.test(seg.prova), `${seg.id}: comando nella finestra 2`);
      assert.ok(seg.prova.trim().endsWith("?"), `${seg.id}: il «Prova tu» chiude con una domanda, non con il risultato`);
      assert.ok(!/(si accende|lights up|compare dopo|appears after|si ferma|stops) /.test(seg.prova.split(f2)[1]), `${seg.id}: anticipa l'esito`);
    }
    // i comandi citati nel «Prova tu» esistono con lo stesso nome
    const nomi = [E.arricchisci, E.riverifica, E.mesi, E.controlla, E.riga_fiducia, ...sc.email.frasi.map((f) => f.bottone), ...sc.campi.map((c) => c.nome)];
    for (const seg of L.segmenti.filter((x) => x.prova)) for (const m of seg.prova.matchAll(/«([^»]+)»/g)) assert.ok(nomi.includes(m[1]), `${seg.id}: comando «${m[1]}» inesistente`);
    // «output dell'agente», mai «uscita» (regola dei testi del corso)
    assert.ok(!/\buscit[ae]\b/i.test(JSON.stringify(L)), "«uscita» nei testi");
  });
}
