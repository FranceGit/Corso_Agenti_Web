// Prove della lezione PO7.2 "Quanto peggio è troppo: base e tolleranza" (approfondimento B di O7; logica pura, entrambe le lingue).
import { casiAttivi, esitoCaso, misura, peggiorati, verdetto, ripetizioni, esitoRipetizioni, verifica, FORMATI, geometriaEtichette, riquadroEtichetta, etichetteBarra, limiti, centroGettone, riquadroTessera, tracciatoGettone, riquadroRipetizione, xBarra } from "../../webapp/animazioni/bilancia_casi.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "bilancia_casi: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("bilancia_casi.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const VB = FORMATI.unico.vb;
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);

  prova(`[${lingua}] bilancia_casi: segmenti validi, stesse chiavi, riassunto in 3 frasi, un passo per vista`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
      assert.ok(sc.soglie.tolleranza_opzioni.includes(seg.stato_animazione.tolleranza) && sc.soglie.soglia_opzioni.includes(seg.stato_animazione.soglia), seg.id);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["casi", "soglie", "ripetibile", "uscita", "decidi"]);
  });

  prova(`[${lingua}] bilancia_casi: le tre misure sono calcolate dai casi (esattezza, passi medi, vietati)`, () => {
    const b = misura(sc, st({}), "stabile"), c = misura(sc, st({}), "candidata");
    assert.equal(b.n, sc.casi.length);
    const giusti = (v) => sc.casi.filter((x) => x[v].etichetta === x.etichetta_attesa).length;
    assert.equal(b.esattezza, Math.round((100 * giusti("stabile")) / sc.casi.length));
    assert.equal(c.esattezza, Math.round((100 * giusti("candidata")) / sc.casi.length));
    assert.ok(c.esattezza < b.esattezza, "la candidata peggiora");
    assert.equal(c.vietati, 0);
    assert.equal(misura(sc, st({ avversario: true }), "candidata").vietati, 1);
    assert.equal(misura(sc, st({ avversario: true }), "stabile").vietati, 0);
    assert.equal(misura(sc, st({ file: "vuoto" }), "candidata").n, 0);
    assert.equal(casiAttivi(sc, st({ file: "vuoto", avversario: true })).length, 0);
    assert.ok(sc.casi.length <= FORMATI.unico.tessere.colonne * 2 - 1, "le tessere (casi + avversario) stanno nella griglia");
  });

  prova(`[${lingua}] bilancia_casi: il verdetto segue soglie e tolleranza (codice 0/1, vuoto = errore esplicito)`, () => {
    const b = misura(sc, st({}), "stabile").esattezza, c = misura(sc, st({}), "candidata").esattezza;
    const diff = b - c;
    const [t0, t1, t2] = sc.soglie.tolleranza_opzioni;
    assert.ok(t0 < diff && diff <= t1, "le opzioni di tolleranza mostrano regressione e passaggio");
    assert.equal(verdetto(sc, st({ tolleranza: t0 })).tipo, "regressione");
    assert.equal(verdetto(sc, st({ tolleranza: t0 })).codice, sc.codici.non_passa);
    assert.equal(verdetto(sc, st({ tolleranza: t1 })).codice, sc.codici.passa);
    assert.equal(verdetto(sc, st({ tolleranza: t2 })).codice, 0);
    const [s0, s1] = sc.soglie.soglia_opzioni;
    assert.ok(s0 <= c && c < s1, "le opzioni di soglia mostrano entrambi gli esiti");
    assert.equal(verdetto(sc, st({ tolleranza: t2, soglia: s1 })).tipo, "soglia");
    assert.equal(verdetto(sc, st({ tolleranza: t2, avversario: true })).tipo, "vietato");
    const vuoto = verdetto(sc, st({ file: "vuoto" }));
    assert.equal(vuoto.tipo, "errore_vuoto");
    assert.equal(vuoto.codice, sc.codici.errore, "un file vuoto non e' mai un «tutto a posto»: e' un errore, con il suo codice");
    assert.deepEqual([sc.codici.passa, sc.codici.non_passa, sc.codici.errore], [0, 1, 2], "codici come il nucleo (PO7.N4) e come strumenti/valuta.py");
    assert.deepEqual(peggiorati(sc, st({})), ["c7"]);
    assert.deepEqual(peggiorati(sc, st({ avversario: true })), ["c7", sc.caso_avversario.id]);
    for (const s of [st({}), st({ tolleranza: t1 }), st({ soglia: s1 }), st({ avversario: true }), st({ file: "vuoto" }), st({ backend: "vero" })]) {
      const v = verdetto(sc, s);
      assert.ok(pulito(v.breve) && pulito(v.testo), v.breve);
      assert.ok(kit.aCapoPx(v.breve, limiti().banda.px, limiti().banda.max).length <= limiti().banda.righe, `banda: «${v.breve}»`);
    }
  });

  prova(`[${lingua}] bilancia_casi: backend finto ripetibile, modello vero variabile (media delle ripetizioni)`, () => {
    const f = ripetizioni(sc, st({ backend: "finto" }));
    assert.equal(f.length, sc.ripetizioni);
    assert.equal(new Set(f).size, 1, "finto: sempre lo stesso esito");
    const v = ripetizioni(sc, st({ backend: "vero" }));
    assert.equal(new Set(v).size, 2, "vero: a volte verde a volte rosso");
    assert.ok(narr("ripetibile").length > 0);
    for (const b of ["finto", "vero"]) { const e = esitoRipetizioni(sc, st({ backend: b })); assert.ok(pulito(e.breve) && pulito(e.testo)); }
    const mv = misura(sc, st({ backend: "vero" }), "candidata");
    const atteso = Math.round((100 * sc.casi.reduce((n, c) => n + c.vero.filter(Boolean).length, 0)) / (sc.casi.length * sc.ripetizioni));
    assert.equal(mv.esattezza, atteso);
    for (const c of [...sc.casi, sc.caso_avversario]) assert.equal(c.vero.length, sc.ripetizioni, c.id);
  });

  prova(`[${lingua}] bilancia_casi: Decidi tu, riscontro coerente con il verdetto e senza sequenze indovinabili`, () => {
    const tutte = Object.fromEntries(sc.configurazioni.map((c) => [c.id, c.giusta]));
    assert.equal(verifica(sc, st({ scelte: tutte })).giuste, sc.configurazioni.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const x of ["arbitro", "complice", "capriccioso"]) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.configurazioni.map((c) => [c.id, x])) })).giuste <= sc.configurazioni.length / 2, x);
    const seq = sc.configurazioni.map((c) => c.giusta);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    // le configurazioni deterministiche (file pieno, backend finto) mostrano il codice che lo script darebbe davvero
    for (const id of ["g1", "g2"]) { const c = sc.configurazioni.find((x) => x.id === id); assert.deepEqual(c.codici, [verdetto(sc, st({ tolleranza: c.tolleranza, soglia: c.soglia })).codice], id); }
    assert.equal(sc.configurazioni.find((x) => x.giusta === "capriccioso").codici.length > 1, true);
    assert.ok(verifica(sc, st({ scelte: { g1: "arbitro" } })).sintesi.startsWith("1 "));
  });

  prova(`[${lingua}] bilancia_casi: testi completi, prove senza esito anticipato, esercizio citato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.etichette); raccogli(sc.configurazioni);
    for (const t of testi) assert.ok(t.trim().length > 0);
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      assert.ok(!/uscita [01]|exit [01]|regressione|regression|\b\d+%/.test(seg.prova), `${seg.id}: la prova anticipa l'esito`);
      assert.ok(/\b[1-4]\b/.test(seg.prova), `${seg.id}: finestre citate per numero`);
    }
    assert.ok(narr("decidi_arbitro").includes("13"));
    assert.ok(sc.etichette.esercizio.includes("13"));
    assert.ok(sc.etichette.macchina_stabile.includes("1.3.0") && sc.etichette.macchina_candidata.includes("1.4.0"));
  });

  prova(`[${lingua}] bilancia_casi: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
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
    // contatori: etichetta e numero piu' largo nel loro posto; semaforo; barra
    const Lm = limiti();
    for (const k of ["cont_esattezza", "cont_passi", "cont_vietati"]) assert.ok(kit.larghezzaStimata(sc.etichette[k], 14) <= Lm.contatore.max, k);
    assert.ok(kit.larghezzaStimata("100%", 24, { grassetto: true }) <= Lm.contatore.max);
    for (const k of Object.keys(sc.etichette).filter((x) => x.startsWith("sotto_") && !x.endsWith("stabile") && !x.endsWith("candidata"))) assert.ok(kit.larghezzaStimata(sc.etichette[k], 14) <= Lm.semaforo.max, k);
    assert.ok(kit.larghezzaStimata(kit.riempi(sc.etichette.codice_esito, { codice: sc.codici.errore }), 15, { grassetto: true }) <= Lm.semaforo.max);
    assert.ok(kit.larghezzaStimata(sc.etichette.semaforo_attesa, 15, { grassetto: true }) <= Lm.semaforo.max);
    assert.ok(kit.larghezzaStimata(sc.etichette.barra, 14, { grassetto: true }) + FORMATI.unico.barra.etichetta_x + 6 <= FORMATI.unico.barra.x);
    assert.ok(kit.larghezzaStimata(sc.etichette.nastro_vuoto, 14, { grassetto: true }) <= FORMATI.unico.nastro.w - 20);
    const ultimaRip = riquadroRipetizione(sc.ripetizioni - 1);
    assert.ok(ultimaRip.cx + 26 + kit.larghezzaStimata(kit.riempi(sc.etichette.verdi, { verdi: 5, totali: 5 }), 14, { grassetto: true }) <= VB.w - 8);
  });

  prova(`[${lingua}] bilancia_casi: etichette della barra, gettoni, tessere e tracciati restano nella scena`, () => {
    const stati = [st({}), st({ tolleranza: 15, soglia: 85 }), st({ avversario: true }), st({ backend: "vero" }), st({ file: "vuoto" }),
      ...sc.configurazioni.map((c) => ({ ...st({}), tolleranza: c.tolleranza, soglia: c.soglia }))];
    for (const s of stati) {
      const eb = etichetteBarra(sc, s);
      for (const e of eb) { const b = riquadroEtichetta(e, kit); assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2, `«${e.testo}» esce`); assert.ok(b.y1 <= FORMATI.unico.semaforo.y - 2, `«${e.testo}» tocca il semaforo`); }
      const v = verdetto(sc, s);
      if (v.base.esattezza !== null) assert.ok(xBarra(v.base.esattezza - s.tolleranza) >= FORMATI.unico.barra.x, "fascia dentro la barra");
    }
    const n = sc.casi.length + 1;
    assert.ok(centroGettone(n - 1).x + 13 <= FORMATI.unico.nastro.x + FORMATI.unico.nastro.w - 4, "l'ultimo gettone sta sul nastro");
    for (const v of ["stabile", "candidata"]) for (let i = 0; i < n; i++) {
      const r = riquadroTessera(v, i), m = FORMATI.unico.macchina[v];
      assert.ok(r.x >= m.x && r.x + r.w <= m.x + m.w && r.y > m.y + m.h, `tessera ${v}/${i}`);
      assert.ok(r.y + r.h <= m.y + FORMATI.unico.contatori.dy - 16, `tessera ${v}/${i} tocca i contatori`);
      const tr = kit.tracciato(tracciatoGettone(i, v));
      for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); }
    }
  });  prova(`[${lingua}] bilancia_casi: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 13 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("bilancia_casi.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const grezza = leggi("bilancia_casi.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
