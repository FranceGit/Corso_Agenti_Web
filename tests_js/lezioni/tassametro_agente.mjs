// Prove della lezione PO8.2 "Dalle tracce ai numeri: grafici e regole" (approfondimento B di O8; logica e geometria pure, entrambe le lingue).
import { simula, valuta, esito, quadro, AVVIO_AL_PASSO, verifica, regolaDi, regolaCaso, opzioniCaso, colonna, conteggi, testoRegola, plurale, euro, euroOra, euroOraBreve, migliaia, tappePuntino, limiti, geometriaEtichette, riquadroEtichetta, VIEWBOX, GEO } from "../../webapp/animazioni/tassametro_agente.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "tassametro_agente: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("tassametro_agente.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;

  prova(`[${lingua}] tassametro_agente: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      assert.ok(esito(sc, seg.stato_animazione).testo);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
      n += seg.narrazione.reduce((t, x) => t + parole(x), 0) + (seg.prova ? parole(seg.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
  });

  prova(`[${lingua}] tassametro_agente: comandi del passo coerenti con il «Prova tu»`, () => {
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      const c = seg.stato_animazione.comandi;
      if (seg.stato_animazione.vista === "decidi") { assert.deepEqual(c, ["decidi"]); continue; }
      assert.ok(c.includes("avvia"), seg.id);
    }
    const sa = (id) => L.segmenti.find((x) => x.id === id).stato_animazione;
    assert.ok(sa("costo").comandi.includes("backend"));
    assert.ok(sa("giro").comandi.includes("difetto") && !sa("giro").difetto, "il difetto lo accende chi studia");
    assert.ok(sa("allarme").comandi.includes("per") && sa("allarme").difetto);
    assert.ok(sa("pochi_allarmi").comandi.includes("budget") && sa("pochi_allarmi").regola === "costo");
  });

  prova(`[${lingua}] tassametro_agente: metriche dalla simulazione (picco, giro a vuoto, costo, backend locale)`, () => {
    const Z = sc.simulazione;
    const q = simula(sc, st({}));
    assert.equal(q.minuti.length, Z.minuti);
    assert.equal(q.minuti[Z.picco.minuto - 1].maxT, Z.picco.chiamate_strumenti);
    assert.ok(q.minuti.filter((x) => x.m !== Z.picco.minuto).every((x) => x.maxT === Z.chiamate_strumenti_normali));
    const d = simula(sc, st({ difetto: true }));
    assert.ok(d.minuti.filter((x) => x.m >= Z.difetto.da_minuto).every((x) => x.maxT === Z.difetto.chiamate_strumenti && x.inGiro));
    assert.ok(q.normale < 1 && q.normale > 0.5, `traffico normale ${q.normale}`);
    assert.ok(d.minuti.at(-1).costoOra > 2 && d.minuti.at(-1).costoOra < 3, "il giro a vuoto porta il costo fra 2 e 3 €/h");
    assert.ok(q.minuti[Z.picco.minuto - 1].costoOra < 2, "il picco non supera il budget");
    const loc = simula(sc, st({ backend: "locale" }));
    assert.equal(loc.minuti.at(-1).costoOra, 0);
    assert.equal(loc.minuti.at(-1).token, q.minuti.at(-1).token, "i token restano");
    const cnt = conteggi(sc, d);
    assert.equal(cnt.reduce((a, b) => a + b, 0), Z.minuti * Z.invocazioni_minuto);
    assert.equal(cnt[colonna(sc, Z.difetto.chiamate_strumenti)], (Z.minuti - Z.difetto.da_minuto + 1) * Z.difetto.invocazioni_in_giro);
    assert.equal(colonna(sc, Z.picco.chiamate_strumenti), 3);
  });

  prova(`[${lingua}] tassametro_agente: la regola con «per» filtra il picco, quella con durata 0 no, 128 non suona mai`, () => {
    const d = simula(sc, st({ difetto: true }));
    const g = (tetto, per) => valuta(sc, d, { tipo: "giri", tetto, per });
    assert.equal(g(10, 0).falsi, 1);
    assert.equal(g(10, 0).reazione, 0);
    assert.equal(g(10, 2).falsi, 0);
    assert.equal(g(10, 2).reazione, 2);
    assert.ok(g(10, 2).stati.includes("attesa"));
    assert.equal(g(10, 15).reazione, 15);
    assert.ok(g(10, 15).bruciato > g(10, 2).bruciato);
    assert.equal(g(128, 2).presa, null);
    assert.ok(g(128, 2).bruciato > g(10, 15).bruciato);
    const c = (budget, per) => valuta(sc, d, { tipo: "costo", budget, per });
    assert.equal(c(2, 2).reazione, 2);
    assert.equal(c(2, 2).falsi, 0);
    assert.ok(c(0.5, 2).falsi >= 1);
    assert.equal(c(10, 2).presa, null);
    const tipi = new Set([st({}), st({ difetto: true, per: 0 }), st({ difetto: true, per: 15 }), st({ difetto: true, tetto: 128 }), st({ difetto: true })].map((x) => `${esito(sc, x).tipo}/${esito(sc, x).classe}/${esito(sc, x).breve}`));
    assert.equal(tipi.size, 5);
    assert.equal(esito(sc, st({ difetto: true })).classe, "ok");
    assert.equal(esito(sc, st({ difetto: true, tetto: 128 })).classe, "male");
  });

  prova(`[${lingua}] tassametro_agente: Decidi tu non indovinabile, plurali corretti, testi senza segnaposti aperti`, () => {
    for (const c of sc.casi) {
      const ids = c.opzioni.map((o) => o.id);
      assert.ok(ids.includes(c.migliore));
      const ok = esito(sc, st({ difetto: true, regola: c.regola }), regolaCaso(sc, { scelte: { [c.id]: c.migliore } }, c));
      assert.equal(ok.tipo, "preso"); assert.equal(ok.classe, "ok");
      for (const o of c.opzioni.filter((x) => x.id !== c.migliore)) assert.notEqual(esito(sc, st({ difetto: true, regola: c.regola }), regolaCaso(sc, { scelte: { [c.id]: o.id } }, c)).classe, "ok", `${c.id}/${o.id} sembra giusta`);
      assert.equal(new Set(opzioniCaso(sc, c).map((o) => o.testo)).size, 4);
    }
    const pos = sc.casi.map((c) => c.opzioni.findIndex((o) => o.id === c.migliore));
    assert.notEqual(pos[0], pos[1], "la giusta nella stessa posizione in tutti i casi");
    for (let k = 0; k < 4; k++) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.opzioni[k].id])) })).giuste <= 1, `sempre l'opzione ${k + 1}`);
    assert.equal(plurale(T, "falsi", 1), lingua === "it" ? "1 allarme inutile" : "1 useless alert");
    assert.ok(plurale(T, "falsi", 2).startsWith("2 "));
    assert.ok(verifica(sc, st({ scelte: { g: "g3" } })).sintesi.startsWith("1 "));
    for (const s of [st({}), st({ difetto: true, per: 0 }), st({ difetto: true, tetto: 128 }), st({ backend: "locale" }), st({ difetto: true, regola: "costo", budget: 0.5 })]) {
      const e = esito(sc, s);
      for (const t of [e.testo, e.breve]) assert.ok(!/\{\w+\}|undefined|NaN|null/.test(t), t);
    }
    assert.ok(esito(sc, st({ backend: "locale" })).testo.includes(migliaia(sc, 19500)));
  });

  prova(`[${lingua}] tassametro_agente: il «Prova tu» non anticipa il risultato`, () => {
    for (const seg of L.segmenti.filter((x) => x.prova)) for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(!seg.prova.includes(T[k].replace(/\{\w+\}/g, "").trim()), `${seg.id}: «${T[k]}»`);
    assert.ok(!/23/.test(L.segmenti.find((x) => x.id === "giro").prova));
  });

  prova(`[${lingua}] tassametro_agente: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
    const et = geometriaEtichette(sc);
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
    const LI = limiti();
    const w = (t, o = {}) => kit.larghezzaStimata(t, 14, o);
    for (const b of sc.budget) for (const tok of [19500, 60450]) {
      const riga = w(kit.riempi(T.budget_riga, { b: euroOraBreve(sc, b) }), { grassetto: true }) + 12 + w(kit.riempi(T.token_minuto, { n: migliaia(sc, tok) }));
      assert.ok(riga <= LI.riga_tass.max, `riga del tassametro ${riga}`);
    }
    assert.ok(kit.larghezzaStimata(euroOra(sc, 2.9), 28, { grassetto: true }) <= GEO.tass.w - 24);
    for (const c of sc.casi) for (const o of opzioniCaso(sc, c)) assert.ok(w(o.testo, { mono: true, grassetto: true }) <= LI.regola.max, o.testo);
    for (const t of sc.tetti) for (const p of sc.durate) assert.ok(w(testoRegola(sc, { tipo: "giri", tetto: t, per: p }), { mono: true, grassetto: true }) <= LI.regola.max);
    assert.ok(w(kit.riempi(T.cartellino, { d: sc.destinatario, p: sc.primo_passo }), { grassetto: true }) <= LI.regola.max, "cartellino");
    for (const k of ["stato_spento", "stato_attesa", "stato_attivo"]) assert.ok(kit.larghezzaStimata(sc.etichette[k], 15, { grassetto: true }) <= LI.stato.max);
    assert.ok(w(kit.riempi(T.minuto, { m: 30, tot: 30 }), { grassetto: true }) <= LI.contatore.max[0]);
    assert.ok(w(plurale(T, "falsi", 2), { grassetto: true }) <= LI.contatore.max[1]);
    assert.ok(w(kit.riempi(T.bruciato, { v: euro(sc, 0.69) }), { grassetto: true }) <= LI.contatore.max[2]);
  });

  prova(`[${lingua}] tassametro_agente: stato iniziale coerente, prima di «Avvia» tutto a zero e «in attesa»`, () => {
    assert.equal(AVVIO_AL_PASSO, false, "la corsa non parte da sola all'apertura del passo");
    const zero = euroOra(sc, 0);
    for (const seg of L.segmenti.filter((x) => x.stato_animazione.vista === "banco")) {
      const q = quadro(sc, seg.stato_animazione, regolaDi(seg.stato_animazione), false);
      assert.equal(q.minuti, 0, seg.id);
      assert.equal(q.costoOra, 0, `${seg.id}: tassametro`);
      assert.equal(q.token, 0, `${seg.id}: token`);
      assert.equal(q.allarme, "spento", `${seg.id}: spia`);
      assert.equal(q.falsi, 0); assert.equal(q.bruciato, 0);
      assert.deepEqual(q.barre, sc.colonne.map(() => 0), `${seg.id}: istogramma vuoto`);
      assert.equal(q.minuto, kit.riempi(T.minuto_attesa, { tot: sc.simulazione.minuti }));
      assert.equal(euroOra(sc, q.costoOra), zero);
      // a corsa finita i numeri sono quelli dell'ultimo minuto
      const p = quadro(sc, seg.stato_animazione, regolaDi(seg.stato_animazione), true);
      assert.equal(p.minuti, sc.simulazione.minuti);
      assert.ok(p.costoOra > 0 || seg.stato_animazione.backend === "locale");
      assert.equal(p.barre.reduce((a, b) => a + b, 0), sc.simulazione.minuti * sc.simulazione.invocazioni_minuto);
    }
    assert.ok(T.minuto_attesa && T.minuto_attesa !== T.minuto, "testo «in attesa» proprio, dallo scenario");
    assert.ok(kit.larghezzaStimata(kit.riempi(T.minuto_attesa, { tot: sc.simulazione.minuti }), 14, { grassetto: true }) <= limiti().contatore.max[0]);
  });

  prova(`[${lingua}] tassametro_agente: i puntini restano nella scena e cadono nella loro colonna`, () => {
    for (const c of [2, 12, 23]) {
      const t = tappePuntino(sc, c);
      for (const parte of [t.prima, t.anello, t.dopo].filter(Boolean)) { const tr = kit.tracciato(parte); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h, `${c}`); } }
      assert.equal(t.giro, c === 23);
    }
  });
  prova(`[${lingua}] tassametro_agente: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 14 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("tassametro_agente.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
    for (const seg of L.segmenti) {
      seg.narrazione.forEach(conta);
      if (seg.id === "riassunto") { assert.ok(!seg.prova_tu); continue; }
      const p = seg.prova_tu;
      assert.ok(p && p.dove && Array.isArray(p.fai) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu incompleto`);
      assert.ok(/finestra|window/i.test(p.dove), `${seg.id}: «dove» senza finestra`);
      assert.ok(p.guarda.includes("?"), `${seg.id}: il «Guarda» non è una domanda`);
      assert.ok(/(finestra|window) [1-4]/i.test(p.guarda), `${seg.id}: il «Guarda» nomina la finestra`);
      [p.dove, p.guarda, ...p.fai].forEach(conta);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(scena.has(m[1]), `${seg.id}: «${m[1]}» non è un testo della scena`);
    }
    assert.ok(L.segmenti.some((x) => x.narrazione.some((n) => n.startsWith("• "))), "almeno un elenco puntato nella lezione");
    assert.ok(parole <= 500, `${parole} parole: il limite degli approfondimenti è 500 per lingua`);
    // passo 1 dal gancio: la prima frase e' una domanda sul caso, non una definizione
    assert.ok(L.segmenti[0].narrazione[0].includes("?"), "il passo 1 apre con la domanda del gancio");
    raccogli([L.titolo, L.sottotitolo, L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu])]);
    const tolte = lingua === "it" ? [/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/, /\bnastr[oi]\b/i, /\blente\b/i, /tassametr/i, /puntin/i, /sirena/i, /\bspia\b/i, /busta/i, /gettone/i, /istogramm/i, /invocazion/i, /riavvi/i, /\bgir[aoi]\b(?! a vuoto)/i, /\bgirano\b/i, /span radice/i, /cancell[oi] di O7/i, /workflow verde/i, /\bimpronta\b/i, /Interested/, /Needs\sFollow/, /smistator/i, /classificator/i, /set di valutazione/i, /produzion/i, /\bstabil[ei]\b/i, /candidat/i, /illustrativ/i, /\bevent[oi]\b/i, /confermar/i, /\btetto\b/i, /\bfirm[ai]/i, /Apache/] : [/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/, /\bbelt\b/i, /magnif/i, /\btaxi/i, /\bdots?\b/i, /\bsiren/i, /envelope/i, /histogram/i, /invocation/i, /restart/i, /\broot span/i, /\bgate\b/i, /green workflow/i, /fingerprint/i, /Interested/, /Needs\sFollow/, /\bsorter/i, /evaluation set/i, /production/i, /\bstable\b/i, /candidat/i, /illustrative/i, /\bevents?\b/i, /\bconfirm/i, /\bcap\b/i, /\bsign(ed|s)?\b/i, /Apache/];
    for (const t of testi.filter((x) => !/^[a-z0-9_.:-]+$/.test(x)).map((x) => x.replace(/\{\w+\}/g, "").replace(/«[^»]*»/g, ""))) { // gli identificativi interni e i nomi fra «» non sono parole del testo
      assert.ok(!/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/.test(t), `sigla di fonte in «${t}»`);
      assert.ok(!/^(?!L-\d+$)[A-Z][A-Z0-9]*(-[A-Z0-9]+)+$/.test(t), `sigla di fonte fra i dati dello scenario: «${t}»`); // L-0312: il codice di un lead
      for (const rx of tolte) assert.ok(!rx.test(t), `parola tolta ${rx} in «${t}»`);
    }
    // «Decidi tu»: le spiegazioni escono una per pressione, con questi tre testi
    assert.ok(sc.etichette.controlla && sc.etichette.prossima && sc.etichette.rivelate_tutte);
    assert.ok(/\{n\}/.test(sc.testi.rivelate) && /\{totale\}/.test(sc.testi.rivelate) && sc.testi.rivelate.includes(sc.etichette.prossima));
    const decidi = L.segmenti.at(-2).prova_tu.fai.join(" ");
    assert.ok(decidi.includes(`«${sc.etichette.controlla}»`) && decidi.includes(`«${sc.etichette.prossima}»`), "il «Prova tu» del Decidi tu nomina i due comandi");
    // legenda: una sola per la scena, con almeno tre righe complete
    assert.ok(Array.isArray(sc.legenda.scena) && sc.legenda.scena.length >= 3, "legenda della scena");
    for (const r of sc.legenda.scena) assert.ok(r.segno && r.significa, "legenda: riga incompleta");
    // l'esercizio 14 e' un approfondimento facoltativo: la lezione e la finestra 4 lo dicono
    const pen = L.segmenti.at(-2).narrazione.join(" ");
    assert.ok(/facoltativ|optional/i.test(pen) && pen.includes("14"), "il passo del Decidi tu cita l'esercizio 14 facoltativo");
    assert.ok(/facoltativ|optional/i.test(sc.etichette.esercizio) && sc.etichette.esercizio.includes("14"));
    // verdetto di una risposta sbagliata: comincia con «Non è così:» come le previsioni del nucleo di O8 (mai «No:» secco)
    const nonCosi = lingua === "it" ? "Non è così:" : "Not quite:";
    for (const k of ["ver_sbagliato", "ver_quasi"].filter((x) => x in sc.testi)) assert.ok(sc.testi[k].replace(/^\{n\}\. /, "").startsWith(nonCosi), `${k}: «${sc.testi[k]}»`);
    // nessuna frase con le sigle degli anelli in fila (progetto O8 §3.4)
    for (const seg of L.segmenti) for (const n of seg.narrazione) assert.ok(!/O7 rilascia|O8 sorveglia|O7 releases|O8 monitors/.test(n), `${seg.id}: frase con le sigle degli anelli`);
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("tassametro_agente.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
