// Prove della lezione P3.1 "Il viaggio di un lead" riscritta con il kit (logica e geometria pure, entrambe le lingue).
import {
  percorri, esito, provaCatena, verifica, stazioneCheProduce, chiLoUsa, FORMATI, geometriaEtichette, riquadroEtichetta, riquadroStazione,
  segmentiNastro, frazioneTappa, numeroStazioni, rigaStazione, posizioniChip, limiti, riquadroCartello,
  righeScheda, posizioniDecidi, coloreDi, aspettoStazioni, centroNumero,
} from "../../webapp/animazioni/pipeline_lead.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "pipeline_lead: le prove richiedono il kit nel contesto");
  const grezza = leggi("pipeline_lead.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const E = sc.etichette, T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, ...d, attive: { ...base.attive, ...(d.attive || {}) } });
  const VB = FORMATI.unico.vb;
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  const tutteSpente = sc.stazioni.map((x) => x.id);

  prova(`[${lingua}] pipeline_lead: segmenti con stesse chiavi, «Prova tu» con le finestre, riassunto in 3 frasi, ≤ 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") { assert.ok(seg.prova, `${seg.id}: manca il «Prova tu»`); assert.ok(/(finestra|window) [1-4]/.test(seg.prova), `${seg.id}: cita le finestre`); }
    }
    assert.deepEqual(L.segmenti.map((x) => x.id), ["viaggio", "contratto", "spegni", "tutorial", "catena", "decidi", "riassunto"]);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const parole = L.segmenti.reduce((n, s) => n + s.narrazione.join(" ").split(/\s+/).length + (s.prova ? s.prova.split(/\s+/).length : 0), 0);
    assert.ok(parole <= 500, `${parole} parole`);
    for (const d of grezza.domande) assert.ok(L.segmenti.some((s) => s.id === d.segmento_aiuto), `domanda ${d.id}: aiuto «${d.segmento_aiuto}»`);
  });

  prova(`[${lingua}] pipeline_lead: stato iniziale in attesa (scheda nel modulo, nessuna stazione attraversata)`, () => {
    const p = percorri(sc, st());
    assert.equal(p.scheda.length, sc.ingresso.length);
    assert.ok(p.stazioni.every((x) => !x.visto));
    const e = esito(sc, st(), p);
    assert.equal(e.tipo, "attesa");
    assert.ok(e.testo.includes(String(sc.ingresso.length)));
    assert.equal(L.segmenti.find((x) => x.id === "viaggio").stato_animazione.posizione, 0);
  });

  prova(`[${lingua}] pipeline_lead: il viaggio completo aggiunge campi a ogni stazione e arriva con i campi finali`, () => {
    let prima = sc.ingresso.length;
    for (let k = 1; k <= 6; k++) {
      const p = percorri(sc, st({ posizione: k }));
      assert.ok(p.scheda.length > prima, `stazione ${k}`);
      prima = p.scheda.length;
      const e = esito(sc, st({ posizione: k }), p);
      assert.ok(pulito(e.testo), e.testo);
    }
    const fine = percorri(sc, st({ posizione: 6 }));
    for (const id of sc.campi_finali) assert.ok(fine.disponibili.has(id), id);
    assert.equal(esito(sc, st({ posizione: 6 }), fine).tipo, "ok");
    assert.equal(fine.scheda.length, sc.campi.length);
  });

  prova(`[${lingua}] pipeline_lead: una stazione spenta ferma la scheda alla stazione dopo con «input mancante»`, () => {
    const p = percorri(sc, st({ posizione: 6, attive: { arricchimento: false } }));
    assert.equal(sc.stazioni[p.fermo].id, "punteggio");
    assert.deepEqual(p.stazioni[p.fermo].mancanti.sort(), ["dimensione", "gia_cliente", "settore"]);
    const e = esito(sc, st({ posizione: 6, attive: { arricchimento: false } }), p);
    assert.equal(e.tipo, "fermo");
    assert.ok(e.righe.length === 1 && pulito(e.righe[0]));
    const c = percorri(sc, st({ posizione: 6, attive: { classificazione: false } }));
    assert.equal(sc.stazioni[c.fermo].id, "crm");
    for (const id of tutteSpente) {
      const q = percorri(sc, st({ posizione: 6, attive: { [id]: false } }));
      const e2 = esito(sc, st({ posizione: 6, attive: { [id]: false } }), q);
      assert.ok(pulito(e2.testo) && ["fermo", "avviso"].includes(e2.tipo), `${id}: ${e2.tipo}`);
    }
  });

  prova(`[${lingua}] pipeline_lead: il flusso da tutorial non si ferma mai e porta i danni`, () => {
    const s = st({ flusso: "tutorial", posizione: 6 });
    const p = percorri(sc, s);
    assert.equal(p.fermo, -1);
    assert.equal(p.stazioni.filter((x) => x.stato === "assente").length, sc.tutorial.assenti.length);
    const e = esito(sc, s, p);
    assert.equal(e.tipo, "tutorial");
    assert.equal(e.righe.length, 3);
    assert.ok(W(kit.riempi(E.danni, { n: 3 }), 14, { grassetto: true }) < 200);
  });

  prova(`[${lingua}] pipeline_lead: la prova della catena trova l'errore nato in «Pulizia» e passa con la mappatura corretta`, () => {
    const ko = provaCatena(sc, st({ mappatura: "sbagliata" }));
    assert.equal(ko.esito, "ko");
    assert.equal(ko.radice, "pulizia");
    assert.ok(ko.rotti[0] === "azienda" && ko.rotti.length >= 3);
    assert.ok(percorri(sc, st({ mappatura: "sbagliata", posizione: 6 })).stazioni.every((x) => x.stato === "ok"), "ogni stazione da sola è verde");
    assert.equal(provaCatena(sc, st({ mappatura: "giusta" })).esito, "ok");
    for (const r of ko.righe) assert.ok(pulito(r), r);
  });

  prova(`[${lingua}] pipeline_lead: Decidi tu coerente con i contratti e non indovinabile`, () => {
    for (const q of sc.decidi) assert.equal(stazioneCheProduce(sc, q.campo).id, q.stazione);
    const giuste = Object.fromEntries(sc.decidi.map((q) => [q.campo, q.stazione]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, sc.decidi.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const x of sc.stazioni) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.decidi.map((q) => [q.campo, x.id])) })).giuste <= 1, `costante ${x.id}`);
    // l'ordine dell'elenco delle stazioni (in avanti e all'indietro) non fa più di 1 punto; le risposte non sono periodiche
    const ids = sc.stazioni.map((x) => x.id);
    for (const verso of [ids, [...ids].reverse()]) {
      const scelte = Object.fromEntries(sc.decidi.map((q, i) => [q.campo, verso[i % ids.length]]));
      assert.ok(verifica(sc, st({ scelte })).giuste <= 1, "ordine dell'elenco");
    }
    const seq = sc.decidi.map((q) => q.stazione);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    assert.ok(verifica(sc, st({ scelte: { [sc.decidi[0].campo]: sc.decidi[0].stazione } })).sintesi.includes("1"));
    for (const r of verifica(sc, st({ scelte: { fascia: "email" } })).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] pipeline_lead: testo in scena ≥ ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.alternativa && a.e.alternativa === c.e.alternativa) continue; // stati alternativi della stessa stazione: uno alla volta
      assert.ok(!(a.b.x0 < c.b.x1 && c.b.x0 < a.b.x1 && a.b.y0 < c.b.y1 && c.b.y0 < a.b.y1), `«${a.e.testo}» tocca «${c.e.testo}»`);
    }
    assert.ok(W(E.radice, 14) <= limiti().stato.max, E.radice);
    assert.ok(W(E.lead_nome, 14, { grassetto: true }) <= limiti().carta.max);
    for (const t of [E.catena_ok_timbro, kit.riempi(E.danni, { n: 3 })]) {
      const c = riquadroCartello(t, kit);
      assert.ok(c.x > FORMATI.unico.stazione.x[0] && c.x + c.w < FORMATI.unico.nastro.x1 - 20 && c.y > FORMATI.unico.nastro.y1 + 11 && c.y + c.h < FORMATI.unico.nastro.y2 - 11, `cartello «${t}» fra le righe del nastro`);
    }
  });

  prova(`[${lingua}] pipeline_lead: la scheda si legge per righe, una per stazione nell'ordine del nastro, nel colore della stazione`, () => {
    const pos = posizioniChip(sc, kit);
    const S = FORMATI.unico.scheda;
    const righe = righeScheda(sc, kit);
    // prima il modulo, poi le stazioni nell'ordine dello scenario; numero e nome della stazione nell'intestazione
    assert.deepEqual(righe.map((r) => r.id), ["modulo", ...sc.stazioni.map((x) => x.id)]);
    sc.stazioni.forEach((x, i) => { assert.ok(righe[i + 1].testa.includes(String(i + 1)) && righe[i + 1].testa.includes(x.nome), righe[i + 1].testa); assert.equal(righe[i + 1].colore, x.colore); });
    for (let k = 1; k < righe.length; k++) assert.ok(righe[k].y > righe[k - 1].y, "righe dall'alto in basso");
    // ogni campo sta in una sola riga: quella della stazione che lo scrive (o del modulo)
    const visti = new Set();
    for (const r of righe) for (const id of r.campi) {
      assert.ok(!visti.has(id), `${id} in due righe`); visti.add(id);
      const st = stazioneCheProduce(sc, id);
      assert.equal(st ? st.id : "modulo", r.id, id);
      assert.equal(pos[id].riga, r.id);
    }
    assert.equal(visti.size, sc.campi.length);
    // colori diversi fra stazioni vicine nella scheda e nessun colore di stato (errore/avviso/neutro) come identità
    for (let k = 1; k < righe.length; k++) assert.notEqual(righe[k].colore, righe[k - 1].colore, `${righe[k].id}`);
    assert.equal(new Set(righe.map((r) => r.colore)).size, righe.length, "ogni riga ha un colore suo");
    for (const r of righe) assert.ok(!["errore", "avviso", "neutro"].includes(r.colore), `${r.id}: ${r.colore}`);
    // geometria: intestazioni e campi dentro la scheda, senza toccarsi
    const tutti = [...Object.entries(pos).map(([id, p]) => ({ id, ...p })), ...righe.map((r) => ({ id: `testa_${r.id}`, ...r.testa_box }))];
    for (const p of tutti) assert.ok(p.x >= S.x + 4 && p.x + p.w <= S.x + S.w - 4 && p.y >= S.y + 2 && p.y + p.h <= S.y + S.h - 2, `${p.id} fuori dalla scheda`);
    for (const [id, p] of Object.entries(pos)) assert.ok(W(sc.campi.find((x) => x.id === id).breve, 14, { grassetto: true }) <= p.w - 10, id);
    for (let i = 0; i < tutti.length; i++) for (let j = i + 1; j < tutti.length; j++) {
      const a = tutti[i], b = tutti[j];
      assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `${a.id} tocca ${b.id}`);
    }
    // Decidi tu: i campi da assegnare stanno in fondo alla loro riga (nascosti non lasciano buchi) e nella riga «Da decidere»
    for (const r of righe) { const k = r.campi.findIndex((id) => sc.decidi.some((q) => q.campo === id)); if (k >= 0) assert.ok(r.campi.slice(k).every((id) => sc.decidi.some((q) => q.campo === id)), `${r.id}: buco`); }
    const d = posizioniDecidi(sc, kit);
    assert.deepEqual(Object.keys(d.campi), sc.decidi.map((q) => q.campo));
    assert.ok(d.fine <= S.x + S.w - 8, `riga «Da decidere» troppo lunga (${d.fine})`);
    for (const p of Object.values(d.campi)) assert.ok(p.y + p.h <= righe[0].y - 2, "la riga «Da decidere» tocca la prima riga");
    const tr = kit.tracciato(segmentiNastro());
    for (let k = 0; k <= 60; k++) { const p = tr.punto(k / 60); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); }
    let prima = -1;
    const N = numeroStazioni(sc);
    for (let k = -1; k <= N; k++) { const f = frazioneTappa(k, N); assert.ok(f > prima || (k === -1 && f === 0)); prima = f; }
    // la scheda che viaggia non copre le stazioni
    const cw = FORMATI.unico.carta;
    for (let k = 0; k < N; k++) {
      const p = tr.punto(frazioneTappa(k, N)), r = riquadroStazione(k);
      assert.ok(p.y - cw.h / 2 > r.y + r.h || p.y + cw.h / 2 < r.y, `la scheda copre la stazione ${k}`);
    }
  });

  prova(`[${lingua}] pipeline_lead: numero di stazioni dalla lista dello scenario (niente 6 cablato)`, () => {
    const N = numeroStazioni(sc);
    assert.equal(N, sc.stazioni.length);
    const posti = 2 * FORMATI.unico.stazione.x.length;
    // con una stazione in meno l'arrivo si sposta: la tappa N-1 diventa l'arrivo
    assert.equal(frazioneTappa(N - 1, N - 1), 1);
    assert.ok(frazioneTappa(N - 1, N) < 1);
    // le stazioni non si sovrappongono e seguono la serpentina (riga alta poi riga bassa)
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = riquadroStazione(i), b = riquadroStazione(j);
      assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `stazioni ${i} e ${j}`);
      assert.ok(rigaStazione(i) <= rigaStazione(j));
    }
    assert.throws(() => numeroStazioni({ ...sc, stazioni: undefined }), /stazioni/);
    assert.throws(() => numeroStazioni({ ...sc, stazioni: [] }), /stazioni/);
    assert.throws(() => numeroStazioni({ ...sc, stazioni: Array.from({ length: posti + 1 }, () => sc.stazioni[0]) }), /stazioni/);
    assert.throws(() => frazioneTappa(0), /numero di stazioni/);
    // gli stati dei passi con la scheda arrivata usano proprio N
    for (const x of L.segmenti) assert.ok(x.stato_animazione.posizione <= N, x.id);
  });

  prova(`[${lingua}] pipeline_lead: contratto in primo piano leggibile (colonne di ${limiti().contratto.colonna} unità) e testi completi`, () => {
    const col = limiti().contratto.colonna;
    for (const s of sc.stazioni) {
      for (const id of s.ingresso) {
        const da = stazioneCheProduce(sc, id);
        const t = kit.riempi(E.da, { stazione: da ? da.nome : E.ingresso });
        const c = sc.campi.find((x) => x.id === id);
        assert.ok(W(c.breve, 14, { grassetto: true }) + 16 + 8 + W(t, 14) <= col, `${s.id}: ${t}`);
      }
      for (const id of s.uscita) {
        const usa = chiLoUsa(sc, id).map((x) => sc.stazioni.find((y) => y.id === x).nome);
        const t = usa.length ? kit.riempi(E.verso, { stazioni: usa.join(", ") }) : E.verso_fine;
        const c = sc.campi.find((x) => x.id === id);
        assert.ok(W(c.breve, 14, { grassetto: true }) + 16 + 8 + W(t, 14) <= VB.w - 48 - 40 - col - 16, `${s.id}: ${t}`);
      }
      assert.ok(Math.max(s.ingresso.length, s.uscita.length) * 30 + 74 + 22 <= VB.h - 48 - 70, `${s.id}: troppe righe`);
      const rc = kit.aCapoPx(`${E.compito}: ${s.compito}`, 14, VB.w - 48 - 40).length, rd = kit.aCapoPx(`${E.senza_stazione}: ${s.danno}`, 14, VB.w - 48 - 40).length;
      assert.ok(rc <= 2 && rd <= 3, s.compito);
      const yD = 24 + VB.h - 48 - 52 - (rc - 1) * 18 - 14 - rd * 18;
      assert.ok(yD - 14 > 24 + 74 + Math.max(s.ingresso.length, s.uscita.length) * 30, `${s.id}: il danno tocca le colonne del contratto`);
      assert.ok(W(`${E.titolo_contratto}: ${s.nome}`, 18, { grassetto: true }) <= VB.w - 48 - 40);
    }
    // banda: ogni testo d'esito in 2 righe
    const casi = [st(), st({ posizione: 3 }), st({ posizione: 6 }), st({ posizione: 6, attive: { arricchimento: false } }), st({ posizione: 6, flusso: "tutorial" }), st({ posizione: 6, mappatura: "sbagliata" }), st({ posizione: 2, attive: { arricchimento: false } }), st({ posizione: 1, flusso: "tutorial" })];
    const testi = casi.map((s) => esito(sc, s, percorri(sc, s)).testo).concat([provaCatena(sc, st({ mappatura: "sbagliata" })).testo, provaCatena(sc, st({ mappatura: "sbagliata" })).righe[0], T.catena_ok, T.attesa_contratto, E.consegna_decidi, verifica(sc, st()).sintesi, T.ver_tutto]);
    for (const s of sc.stazioni) testi.push(kit.riempi(T.contratto_aperto, { stazione: s.nome, r: s.ingresso.length, c: s.uscita.length }));
    for (const t of testi) { assert.ok(pulito(t), t); assert.ok(kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2, `banda: «${t}»`); }
    for (const seg of L.segmenti.filter((x) => x.prova)) assert.ok(!/si ferma a|stops at|Punteggio»\s*$/.test(seg.prova), `${seg.id}: la prova anticipa l'esito`);
  });

  prova(`[${lingua}] pipeline_lead: colori delle stazioni dallo scenario (errore chiaro se mancano o non sono della palette)`, () => {
    for (const x of sc.stazioni) assert.ok(x.colore in kit.PALETTE, x.id);
    assert.ok(sc.colore_ingresso in kit.PALETTE);
    const senza = { ...sc, stazioni: sc.stazioni.map((x, i) => (i === 2 ? { ...x, colore: undefined } : x)) };
    assert.throws(() => coloreDi(senza, sc.stazioni[2].id, kit), /manca il colore/);
    assert.throws(() => righeScheda(senza, kit), /manca il colore/);
    assert.throws(() => coloreDi({ ...sc, colore_ingresso: "" }, null, kit), /colore_ingresso/);
    assert.throws(() => coloreDi({ ...sc, stazioni: sc.stazioni.map((x) => ({ ...x, colore: "viola" })) }, sc.stazioni[0].id, kit), /palette/);
  });

  prova(`[${lingua}] pipeline_lead: la stazione che lavora è in primo piano (piena, grande), le altre sbiadiscono; senza fuoco nessuna sbiadisce`, () => {
    const p = percorri(sc, st({ posizione: 3 }));
    const a = aspettoStazioni(p, 2, "lavora");
    assert.equal(a[2].modo, "lavora");
    assert.ok(a[2].fuoco && !a[2].sbiadita);
    assert.ok(a.filter((x, i) => i !== 2).every((x) => x.sbiadita));
    assert.deepEqual(a.slice(0, 2).map((x) => x.modo), ["ok", "ok"]);
    assert.ok(a.slice(3).every((x) => x.modo === "attesa"));
    const r = aspettoStazioni(p, -1, "appena");
    assert.ok(r.every((x) => !x.sbiadita && !x.fuoco));
    // la stazione che ferma Giulia resta «input mancante» anche in primo piano
    const f = percorri(sc, st({ posizione: 6, attive: { arricchimento: false } }));
    assert.equal(aspettoStazioni(f, f.fermo, "appena")[f.fermo].modo, "mancante");
    assert.equal(aspettoStazioni(f, f.fermo, "appena")[1].modo, "spenta");
    // la banda dice quale stazione lavora e in quale riga scrive (2 righe al massimo)
    sc.stazioni.forEach((x, i) => { const t = kit.riempi(x.uscita.length === 1 ? T.tappa_lavora_1 : T.tappa_lavora, { stazione: x.nome, n: x.uscita.length, riga: i + 1 }); assert.ok(pulito(t) && t.includes(String(i + 1)), t); assert.ok(kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2, t); });
    for (const k of ["stato_lavora", "stato_appena", "stato_ok", "stato_in_attesa"]) assert.ok(W(E[k], 14) <= limiti().stato.max, E[k]);
    // il numero della stazione sta sull'angolo, fuori dal nome
    sc.stazioni.forEach((x, i) => { const c = centroNumero(i), q = riquadroStazione(i); assert.ok(c.x > q.x + q.w / 2 + W(x.nome, 15, { grassetto: true }) / 2, `numero di ${x.id} sul nome`); });
  });

  prova(`[${lingua}] pipeline_lead: ogni «Prova tu» dice dove agire (finestra 3, Prova) e dove guardare, in ordine`, () => {
    const f3 = lingua === "it" ? "finestra 3 (Prova)" : "window 3 (Try)";
    const f2 = lingua === "it" ? "finestra 2 (Guarda)" : "window 2 (Watch)";
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      assert.ok(seg.prova.startsWith(lingua === "it" ? "Nella finestra 3 (Prova)" : "In window 3 (Try)"), `${seg.id}: il «Prova tu» non comincia dalla finestra 3`);
      assert.ok(seg.prova.includes(f3) && seg.prova.includes(f2), `${seg.id}: mancano finestra 3 o 2 con l'etichetta`);
      assert.ok(seg.prova.indexOf(f3) < seg.prova.indexOf(f2), `${seg.id}: prima si agisce, poi si guarda`);
      assert.ok(!/(finestra|window) 2[^.]*(clicca|click)/.test(seg.prova), `${seg.id}: comando nella finestra 2`);
    }
    // la narrazione del primo passo spiega come leggere la scheda
    const nar = L.segmenti[0].narrazione.join(" ");
    assert.ok(lingua === "it" ? /riga per stazione/.test(nar) : /row per station/.test(nar), "manca come leggere la scheda");
  });
}
