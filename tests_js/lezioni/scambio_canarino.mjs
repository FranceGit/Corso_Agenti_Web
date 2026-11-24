// Prove della lezione PO7.4 "Canarino: stesso lead, stessa ricetta; i gradini" (approfondimento D di O7; logica pura, entrambe le lingue).
import { fnv, secchio, binario, distribuzione, metriche, limitiArresto, superati, righeRilascio, fileRilascio, esito, verifica, decisioneRegole, formattaMetrica, righeFileRilascio, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, riquadroCarta, tracciatoVagone } from "../../webapp/animazioni/scambio_canarino.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "scambio_canarino: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("scambio_canarino.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const VB = FORMATI.unico.vb;
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);

  prova(`[${lingua}] scambio_canarino: segmenti validi, stesse chiavi, riassunto in 3 frasi, un passo per vista`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["quota", "assegnazione", "arresto", "indietro", "decidi"]);
  });

  prova(`[${lingua}] scambio_canarino: assegnazione per lead stabile, casuale incoerente, quota rispettata`, () => {
    assert.equal(fnv("a"), 0xe40c292c, "FNV-1a di riferimento");
    assert.equal(secchio("x"), secchio("x"));
    for (const l of sc.lead) for (const q of [0, ...sc.gradini]) {
      const s = st({ quota: q });
      const b = [0, 1, 2].map((k) => binario(sc, s, l.id, k));
      assert.equal(new Set(b).size, 1, `${l.id}: per lead deve restare sullo stesso binario`);
    }
    assert.equal(distribuzione(sc, st({ quota: 0 })).candidata, 0);
    assert.equal(distribuzione(sc, st({ quota: 100 })).candidata, sc.lead.length);
    let prima = -1;
    for (const q of sc.gradini) { const n = distribuzione(sc, st({ quota: q })).candidata; assert.ok(n >= prima, "crescente"); prima = n; }
    assert.ok(distribuzione(sc, st({ quota: sc.gradini[0] })).candidata >= 1, "al primo gradino almeno un vagone va alla candidata");
    const passo = L.segmenti.find((x) => x.id === "assegnazione").stato_animazione;
    assert.equal(esito(sc, { ...passo, assegnazione: "per_lead" }, "segui").tipo, "segui_coerente");
    assert.equal(esito(sc, { ...passo, assegnazione: "casuale" }, "segui").tipo, "segui_incoerente", "nel passo dell'assegnazione la casuale fa rimbalzare Elena");
    assert.ok(sc.lead.some((l) => l.id === sc.lead_seguito));
  });

  prova(`[${lingua}] scambio_canarino: criteri di arresto (costo relativo alla stabile) e canarino`, () => {
    const lim = limitiArresto(sc);
    assert.equal(lim.costo, Math.round(sc.metriche.stabile.costo * sc.criteri.costo_medio_max_rapporto * 100) / 100);
    assert.deepEqual(superati(sc, metriche(sc, "candidata", "sana")), []);
    assert.ok(superati(sc, metriche(sc, "candidata", "ciclo")).includes("passi"), "il giro a vuoto fa salire i passi oltre il limite");
    assert.equal(esito(sc, st({ criteri: true }), "canarino").tipo, "fermato");
    assert.equal(esito(sc, st({ criteri: false }), "canarino").tipo, "senza_criteri");
    assert.equal(esito(sc, st({ criteri: false }), "canarino").classe, "male");
    assert.ok(fileRilascio(sc, st({ criteri: true })).criteri_arresto);
    assert.ok(!fileRilascio(sc, st({ criteri: false })).criteri_arresto);
    assert.ok(sc.gradini[0] <= 10, "quota iniziale bassa");
  });

  prova(`[${lingua}] scambio_canarino: ritorno indietro = una riga; impossibile se la stabile e' la candidata`, () => {
    const a = righeRilascio(sc, st({ quota: 5 })), b = righeRilascio(sc, st({ quota: 5 }), 0);
    assert.equal(a.filter((x, i) => x !== b[i]).length, 1, "cambia una sola riga");
    assert.ok(b[1].includes('"quota_candidata": 0'));
    assert.equal(esito(sc, st({ stabile: "precedente" }), "indietro").tipo, "indietro_ok");
    assert.equal(esito(sc, st({ stabile: "uguale" }), "indietro").tipo, "indietro_impossibile");
    assert.ok(righeRilascio(sc, st({ stabile: "uguale" }))[0].includes(`"stabile": "${sc.versioni.candidata}"`));
    for (const r of [...a, ...righeRilascio(sc, st({ stabile: "uguale", assegnazione: "casuale", quota: 100 }))]) assert.ok(kit.larghezzaStimata(r, 14, { mono: true }) <= limiti().pannello.max, r);
    const pp = righeFileRilascio(sc, st({}));
    assert.deepEqual(JSON.parse(pp.join("\n")), fileRilascio(sc, st({})));
    assert.ok(56 + pp.length * 18 <= VB.h - 48 - 26, `rilascio.json troppo lungo per il primo piano (${pp.length} righe)`);
    for (const r of pp) assert.ok(kit.larghezzaStimata(r, 14, { mono: true }) <= VB.w - 48 - 40, r);
  });

  prova(`[${lingua}] scambio_canarino: Decidi tu coerente con le regole e senza sequenze indovinabili`, () => {
    for (const c of sc.cruscotti) assert.equal(decisioneRegole(sc, c), c.giusta, c.id);
    const tutte = Object.fromEntries(sc.cruscotti.map((c) => [c.id, c.giusta]));
    assert.equal(verifica(sc, st({ scelte: tutte })).giuste, sc.cruscotti.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const x of ["salire", "restare", "tornare"]) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.cruscotti.map((c) => [c.id, x])) })).giuste <= sc.cruscotti.length / 2, x);
    const seq = sc.cruscotti.map((c) => c.giusta);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    for (const c of sc.cruscotti) assert.ok(sc.gradini.includes(c.gradino));
    assert.ok(verifica(sc, st({ scelte: { d1: "salire" } })).sintesi.startsWith("1 "));
  });

  prova(`[${lingua}] scambio_canarino: testi completi, plurali, prove senza esito anticipato, esercizio citato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.etichette); raccogli(sc.cruscotti);
    for (const t of testi) assert.ok(t.trim().length > 0);
    const stati = [st({}), st({ quota: 0 }), st({ quota: 25 }), st({ quota: 50, assegnazione: "casuale" }), st({ quota: 100 }), st({ criteri: false }), st({ stabile: "uguale" })];
    for (const s of stati) for (const g of ["flusso", "segui", "canarino", "indietro"]) {
      const e = esito(sc, s, g);
      assert.ok(pulito(e.breve) && pulito(e.testo), e.breve);
      assert.ok(!/\b1 richieste\b|\b1 requests\b/.test(e.testo + e.breve), `plurale: ${e.breve}`);
      assert.ok(kit.aCapoPx(e.breve, limiti().banda.px, limiti().banda.max, { grassetto: true }).length <= limiti().banda.righe, `banda: «${e.breve}»`);
    }
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      assert.ok(!/rosso|red|rimbalza|bounce|stop|ferma|stessa|same track/.test(seg.prova.replace(/«[^»]*»/g, "").toLowerCase()), `${seg.id}: la prova anticipa l'esito`);
      assert.ok(/\b[1-4]\b/.test(seg.prova));
    }
    assert.ok(narr("decidi_gradini").includes("13"));
    assert.ok(sc.etichette.esercizio.includes("13"));
    assert.ok(narr("quota").includes(sc.versioni.stabile) && narr("quota").includes(sc.versioni.candidata));
  });

  prova(`[${lingua}] scambio_canarino: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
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
    const valori = [sc.metriche.stabile, sc.metriche.candidata_sana, sc.metriche.candidata_ciclo, ...sc.cruscotti];
    for (const m of ["errori", "costo", "passi"]) for (const v of valori) assert.ok(kit.larghezzaStimata(formattaMetrica(sc, m, v[m]), 22, { grassetto: true }) <= Lm.carta_numero.max, `${m}: ${v[m]}`);
    assert.ok(kit.larghezzaStimata("100%", 22, { grassetto: true }) <= Lm.quota.max);
    // le etichette dei binari non toccano le carte; STOP e canarino stanno fra i binari
    const yS = FORMATI.unico.binario_y.stabile, yC = FORMATI.unico.binario_y.candidata;
    assert.ok(riquadroCarta("stabile", 0).y + FORMATI.unico.carte.h < yS - 4 && riquadroCarta("candidata", 0).y > yC + 4);
    const sp = FORMATI.unico.stop;
    assert.ok(sp.y > yS + 10 && sp.y + sp.h < yC - 10);
    // le etichette dei binari non sono attraversate dal loro binario
    for (const e of et.filter((x) => x.id.startsWith("binario_"))) { const b = riquadroEtichetta(e, kit); assert.ok(b.y1 < yC - 3 && b.y0 > yS + 3, e.testo); }
  });

  prova(`[${lingua}] scambio_canarino: i binari restano nella scena e lo STOP non sta sui binari`, () => {
    const sp = FORMATI.unico.stop;
    for (const b of ["stabile", "candidata"]) {
      const tr = kit.tracciato(tracciatoVagone(b));
      for (let k = 0; k <= 60; k++) {
        const p = tr.punto(k / 60);
        assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h);
        assert.ok(!(p.x > sp.x - 4 && p.x < sp.x + sp.w + 4 && p.y > sp.y - 4 && p.y < sp.y + sp.h + 4), `il binario ${b} passa sullo STOP`);
      }
    }
    for (const l of sc.lead) assert.ok(kit.PALETTE[l.colore], l.colore);
  });  prova(`[${lingua}] scambio_canarino: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 13 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("scambio_canarino.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const tolte = lingua === "it" ? [/barattol/i, /sigill/i, /\bcasell[oi]\b/i, /strad[ae]/i, /automobil/i, /\btarga/i, /sbarr/i, /cartone/i, /\bcavo\b/i, /forbic/i, /binari/i, /vagon/i, /\bleva\b/i, /scambio/i, /\bnastr[oi]\b/i, /gettone/i, /uscita/i, /set di valutazione/i, /Semantic/, /DeepEval/, /\bCI\b/, /Interested/, /Needs\sFollow/, /smistator/i, /classificator/i, /in locale/i, /\balias/i, /verificat[ae] il/i, /\b2\.?000\b/, /anomal/i, /produzion/i, /\bram[oi]\b/i, /\bmain\b/, /pull request/i, /\bscript\b/i, /\bsoglia/i, /\bgir[aoi]\b/i] : [/\bjars?\b/i, /\bseal/i, /\btoll\b/i, /\broads?\b/i, /\bcars?\b/i, /\bplates?\b/i, /barrier/i, /cardboard/i, /\bcables?\b/i, /scissor/i, /\btracks?\b/i, /wagon/i, /\blevers?\b/i, /\bbelt\b/i, /\btokens?\b/i, /evaluation set/i, /Semantic/, /DeepEval/, /\bCI\b/, /Interested/, /Needs\sFollow/, /\blocally\b/i, /\balias/i, /checked on/i, /\b2,?000\b/, /anomal/i, /production/i, /\bbranch/i, /\bmain\b/, /pull request/i, /\bscript\b/i, /threshold/i];
    for (const t of testi.filter((x) => !/^[a-z0-9_.:-]+$/.test(x)).map((x) => x.replace(/\{\w+\}/g, "").replace(/«[^»]*»/g, ""))) { // gli identificativi interni e i nomi fra «» non sono parole del testo
      assert.ok(!/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/.test(t), `sigla di fonte in «${t}»`);
      assert.ok(!/^[A-Z][A-Z0-9]*(-[A-Z0-9]+)+$/.test(t), `sigla di fonte fra i dati dello scenario: «${t}»`);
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
    // l'esercizio 13 e' un approfondimento facoltativo: la lezione e la finestra 4 lo dicono
    const pen = L.segmenti.at(-2).narrazione.join(" ");
    assert.ok(/facoltativ|optional/i.test(pen) && pen.includes("13"), "il passo del Decidi tu cita l'esercizio 13 facoltativo");
    assert.ok(/facoltativ|optional/i.test(sc.etichette.esercizio) && sc.etichette.esercizio.includes("13"));
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("scambio_canarino.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
