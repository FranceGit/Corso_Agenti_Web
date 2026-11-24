// Prove della lezione PO5.1 "Un solo ingresso per tutti i backend" (approfondimento A di O5) (logica pura e geometria, entrambe le lingue).
import { backendScelto, statoBackend, esitoRichiesta, chiediDue, postiDaToccare, verifica, plurale, angoloLeva, tappeRichiesta, limiti, geometria, riquadroEtichetta, puntoPuntina, riquadroBersaglio, VB, GEO } from "../../webapp/animazioni/commutatore_backend.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "commutatore_backend: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("commutatore_backend.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const LIM = limiti();

  prova(`[${lingua}] commutatore_backend: passi validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      assert.ok(esitoRichiesta(sc, seg.stato_animazione).testo);
      if (seg.id !== "riassunto") { assert.ok(seg.prova_tu, `${seg.id}: manca il «Prova tu»`); assert.ok(seg.stato_animazione.comandi.length >= 1, seg.id); }
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(L.segmenti.length - 1 >= 4 && L.segmenti.length - 1 <= 6);
    // i comandi del passo sono quelli che il «Prova tu» usa
    const seg = (id) => L.segmenti.find((x) => x.id === id).stato_animazione.comandi;
    assert.ok(seg("tre_motori").includes("chiedi") && seg("tre_motori").includes("condizioni"));
    assert.ok(seg("configurazione").includes("variabile") && seg("configurazione").includes("file"));
    assert.deepEqual(seg("decidi_commutatore"), ["decidi"]);
  });

  prova(`[${lingua}] commutatore_backend: modello e tetti di Groq solo nello scenario (nessun numero dei tetti nel testo), data dichiarata una volta nella finestra 4`, () => {
    const g = sc.groq;
    assert.equal(sc.backend.find((b) => b.id === "groq").modello, g.modello);
    assert.ok(/^\d{4}-\d\d-\d\d$/.test(g.verificato_il));
    assert.equal(sc.config.variabile_chiave, "GROQ_API_KEY");
    assert.deepEqual(sc.config.ammessi, ["finto", "ollama", "groq"]);
    // decisione di prodotto: nessun numero dei tetti del piano gratuito nel testo delle lezioni
    const testo = L.segmenti.map((x) => [x.narrazione, x.prova_tu ? [x.prova_tu.guarda, ...x.prova_tu.fai] : []]).flat(3).join(" ");
    for (const v of [g.richieste_al_minuto, g.token_al_minuto, g.richieste_al_giorno, g.token_al_giorno]) assert.ok(!new RegExp(`(^|\\D)${v}(\\D|$)`).test(testo), `il testo cita il tetto ${v}`);
    for (const k of ["{modello}", "{rpm}", "{tpm}", "{rpd}", "{data}"]) assert.ok(sc.testi.limiti.includes(k), `la riga della finestra 4 legge ${k} dallo scenario`);
    assert.ok(narr("decidi_commutatore").includes(String(sc.esercizio.numero)), "il passo nomina l'esercizio dell'unità");
    // il codice «a dettagli sparsi» è tradotto riga per riga
    assert.ok(sc.codice_tradotto.length >= 3);
    for (const r of sc.codice_tradotto) assert.ok(r.riga && r.vuol_dire && !/[{}]/.test(r.vuol_dire), r.riga);
    // la stessa risposta fissa del backend finto dell'assistente (esercizi/assistente/assistente.json), senza etichette di altri repo
    const f = sc.domande.find((d) => d.id === "lead").risposte.finto;
    assert.equal(f[0], f[1]);
    assert.ok(/interested, not interested (o|or) call back/.test(f[0]));
  });

  prova(`[${lingua}] commutatore_backend: vince la variabile, valore fuori elenco fermo al commutatore`, () => {
    assert.deepEqual(backendScelto(sc, st({ variabile: "", file_backend: "finto" })), { valore: "finto", da: "file", valido: true });
    assert.equal(backendScelto(sc, st({ variabile: "groq", file_backend: "finto" })).valore, "groq");
    const e = esitoRichiesta(sc, st({ variabile: "openai" }));
    assert.equal(e.tipo, "variabile");
    assert.equal(e.fermata, "commutatore");
    assert.ok(e.errore.includes("openai") && e.errore.includes("finto, ollama, groq"));
    assert.equal(angoloLeva(null), 90);
    assert.ok(angoloLeva("finto") < angoloLeva("ollama") && angoloLeva("ollama") < angoloLeva("groq"), "la leva punta in alto, al centro, in basso");
  });

  prova(`[${lingua}] commutatore_backend: ogni guasto si ferma dove nasce, con il messaggio vero`, () => {
    assert.equal(esitoRichiesta(sc, st({ variabile: "ollama", ollama_acceso: false })).tipo, "ollama");
    assert.ok(esitoRichiesta(sc, st({ variabile: "ollama", ollama_acceso: false })).errore.includes(sc.ollama.modello));
    assert.equal(esitoRichiesta(sc, st({ variabile: "groq", chiave: false })).tipo, "chiave");
    assert.equal(esitoRichiesta(sc, st({ variabile: "groq", rete: false })).fermata, "rete");
    assert.equal(esitoRichiesta(sc, st({ variabile: "finto", rete: false, chiave: false, ollama_acceso: false })).tipo, "ok", "il finto non ha bisogno di niente");
    assert.equal(statoBackend(st({ chiave: false }), "groq"), "senza_chiave");
    for (const id of ["pronto", "spento", "senza_chiave", "offline"]) assert.ok(sc.etichette[`stato_${id}`], id);
    for (const v of ["", "finto", "ollama", "groq", "openai"]) for (const c of [{}, { ollama_acceso: false, chiave: false, rete: false }]) {
      const t = tappeRichiesta(sc, st({ variabile: v, ...c }), 3);
      for (const seg of t.segmenti) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h, `${v}: fuori scena`); } }
    }
  });

  prova(`[${lingua}] commutatore_backend: chiedi due volte, il finto identico e i modelli veri no; il chiamante non cambia`, () => {
    for (const d of sc.domande) {
      assert.equal(chiediDue(sc, st({ variabile: "finto", domanda: d.id })).uguali, true, d.id);
      assert.equal(chiediDue(sc, st({ variabile: "ollama", domanda: d.id })).uguali, false, d.id);
      assert.equal(chiediDue(sc, st({ variabile: "groq", domanda: d.id })).uguali, false, d.id);
      for (const b of sc.backend) assert.equal(d.risposte[b.id].length, d.brevi[b.id].length);
    }
    assert.equal(chiediDue(sc, st({ variabile: "groq", chiave: false })).uguali, null);
  });

  prova(`[${lingua}] commutatore_backend: posti da toccare, 1 contro 4 chiamanti, e nessuno per i test senza rete`, () => {
    assert.deepEqual([postiDaToccare(sc, "cambia_modello", "interfaccia").n, postiDaToccare(sc, "cambia_modello", "interfaccia").chiamanti], [1, 0]);
    assert.deepEqual([postiDaToccare(sc, "cambia_modello", "sparso").n, postiDaToccare(sc, "cambia_modello", "sparso").chiamanti], [4, 4]);
    assert.equal(postiDaToccare(sc, "nuovo_backend", "interfaccia").chiamanti, 0);
    assert.equal(postiDaToccare(sc, "test_offline", "interfaccia").n, 0);
    for (const m of sc.modifiche) for (const stile of ["interfaccia", "sparso"]) for (const p of m[stile]) {
      const q = puntoPuntina(sc, p.bersaglio);
      const r = riquadroBersaglio(sc, p.bersaglio);
      assert.ok(q.x - 11 >= r.x && q.x + 11 <= r.x + r.w && q.y + 11 <= r.y + r.h, `puntina dentro ${p.bersaglio}`);
    }
    // testi con il numero: forma singolare con 1 e caso 0
    assert.ok(!plurale(sc.testi, "conta_esito", 1, { modifica: "x", stile: "y", c: 0 }).match(/\b1 posti\b|\b1 places\b/));
    assert.ok(plurale(sc.testi, "ver_punteggio", 1, { giuste: 1, totali: 5 }).startsWith("1 "));
    assert.ok(!/\b1 risposte\b|\b1 right answers\b/.test(plurale(sc.testi, "ver_punteggio", 1, { giuste: 1, totali: 5 })));
  });

  prova(`[${lingua}] commutatore_backend: Decidi tu senza sequenze indovinabili (costante, ciclo, diagonale)`, () => {
    const ids = sc.risposte_gioco.map((r) => r.id);
    for (const c of sc.casi) assert.ok(ids.includes(c.giusta), c.id);
    const punti = (f) => verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c, i) => [c.id, f(i)])) })).giuste;
    for (const r of ids) assert.ok(punti(() => r) <= 2, `rispondere sempre «${r}» fa troppi punti`);
    // con 5 casi e 3 risposte nessun ordine tiene tutti i cicli sotto 3 (calcolato): il tetto è 3, e l'ordine dell'elenco ne fa 1
    for (let o = 0; o < ids.length; o++) {
      assert.ok(punti((i) => ids[(i + o) % ids.length]) <= 3, "ciclo in avanti");
      assert.ok(punti((i) => ids[(ids.length * 5 + o - i) % ids.length]) <= 3, "ciclo all'indietro");
    }
    assert.ok(punti((i) => ids[i % ids.length]) <= 1, "l'ordine dell'elenco ripetuto");
    assert.equal(punti((i) => sc.casi[i].giusta), sc.casi.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const r of sc.risposte_gioco) assert.ok(["config", "modulo"].includes(r.bersaglio) || sc.chiamanti.some((c) => c.id === r.bersaglio), r.id);
  });

  for (const vista of ["commutatore", "sparso", "decidi"]) prova(`[${lingua}] commutatore_backend (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometria(sc, kit, vista);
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
  });

  prova(`[${lingua}] commutatore_backend: i testi dinamici stanno al loro posto (fumetti, note, chip, badge, banda)`, () => {
    const E = sc.etichette, T = sc.testi;
    for (const d of sc.domande) {
      assert.ok(kit.aCapoPx(d.testo, LIM.fumetto.px, LIM.fumetto.max).length <= LIM.fumetto.righe, `fumetto «${d.testo}»`);
      for (const b of sc.backend) for (const r of d.brevi[b.id]) assert.ok(kit.aCapoPx(r, 14, LIM.risposta.max, { grassetto: true }).length <= LIM.risposta.righe, `risposta «${r}»`);
    }
    // due risposte + la parola «diverse» stanno sopra il contatore del chiamante
    const alt = (r) => kit.aCapoPx(r, 14, LIM.risposta.max, { grassetto: true }).length * 18 + 20;
    for (const d of sc.domande) for (const b of sc.backend) assert.ok(GEO.risposte.y0 + alt(d.brevi[b.id][0]) + alt(d.brevi[b.id][1]) + 14 <= GEO.contatore.y - 14, `${d.id}/${b.id}: le risposte coprono il contatore`);
    // LOTTO 1: il numero del contatore (base della cifra) resta almeno 10 unita' sopra il bordo basso del chiamante, anche con l'etichetta su due righe
    const righeEtichetta = kit.aCapoPx(E.righe_cambiate, 14, GEO.chiamante.w - 24).length;
    assert.ok(GEO.contatore.y + righeEtichetta * 18 + GEO.contatore.dopo + 10 <= GEO.chiamante.y + GEO.chiamante.h, `il numero del contatore tocca il bordo del chiamante (${righeEtichetta} righe di etichetta)`);
    for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) {
      const t = kit.riempi(T[k], { backend: "ollama" });
      assert.ok(kit.aCapoPx(t, 14, LIM.nota.max, { grassetto: true }).length <= LIM.nota.righe, `nota «${t}»`);
    }
    for (const v of sc.config.ammessi) assert.ok(kit.larghezzaStimata(kit.riempi(E.chip_file_valore, { valore: v }), 14, { mono: true, grassetto: true }) <= LIM.chip.max);
    for (const v of sc.valori_variabile) {
      const t = v === "" ? E.non_impostata : kit.riempi(E.chip_var_valore, { valore: v });
      assert.ok(kit.larghezzaStimata(t, 14, { mono: true, grassetto: true }) <= LIM.chip.max, t);
    }
    for (const id of ["pronto", "spento", "senza_chiave", "offline"]) assert.ok(kit.larghezzaStimata(E[`stato_${id}`], 14, { grassetto: true }) + 20 <= LIM.badge.max, id);
    // i guasti che nascono nel backend si scrivono nel cartellino dello stato
    for (const k of ["breve_ollama", "breve_chiave"]) assert.ok(kit.larghezzaStimata(T[k], 14, { grassetto: true }) + 20 <= LIM.badge.max, k);
    for (const t of [T.vince_variabile, T.vale_file]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= GEO.backend.x - GEO.chiamante.x - GEO.chiamante.w - 16, t);
    for (const t of Object.values(sc.codice_stile)) assert.ok(kit.larghezzaStimata(t, 14, { mono: true }) <= GEO.sp_chiamanti.w - 24 - 26, t);
    for (const titolo of [E.posti, E.titolo_caso]) {
      const w = kit.larghezzaStimata(titolo, 14, { grassetto: true }) + 24 + 44 + kit.larghezzaStimata(kit.riempi(T.caso_corrente, { n: 5, totale: 5 }), 14) + 12;
      const w2 = kit.larghezzaStimata(titolo, 14, { grassetto: true }) + 24 + 44 + kit.larghezzaStimata(kit.riempi(E.di_cui_chiamanti, { n: 4 }), 14) + 12;
      assert.ok(Math.max(w, w2) <= GEO.banda.w, `banda «${titolo}»`);
    }
    for (const t of [T.uguali, T.diverse]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= LIM.risposta.max);
  });

  prova(`[${lingua}] commutatore_backend: nessun segnaposto aperto, nessun testo vuoto, nessun «undefined»`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((x) => ({ ...x, stato_animazione: null })));
    raccogli(sc.casi);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`); }
    for (const v of sc.valori_variabile) for (const c of [{}, { ollama_acceso: false }, { chiave: false }, { rete: false }]) {
      const e = esitoRichiesta(sc, st({ variabile: v, ...c }));
      for (const t of [e.testo, e.breve, e.errore || ""]) assert.ok(!/\{\w+\}|undefined|NaN/.test(t), t);
    }
  });
  prova(`[${lingua}] commutatore_backend: regole degli approfondimenti (Prova tu in tre parti, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of L.segmenti) {
      assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
      seg.narrazione.forEach(conta);
      if (seg.id === "riassunto") { assert.ok(!seg.prova_tu); continue; }
      const p = seg.prova_tu;
      assert.ok(p && p.dove && Array.isArray(p.fai) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu incompleto`);
      assert.ok(/finestra|window/i.test(p.dove), `${seg.id}: «dove» senza finestra`);
      [p.dove, p.guarda, ...p.fai].forEach(conta);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(scena.has(m[1]), `${seg.id}: «${m[1]}» non è un testo della scena`);
    }
    assert.ok(L.segmenti.some((x) => x.narrazione.some((n) => n.startsWith("• "))), "almeno un elenco puntato nella lezione");
    assert.ok(parole <= 500, `${parole} parole: il limite degli approfondimenti è 500 per lingua`);
    raccogli([L.titolo, L.sottotitolo, L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu])]);
    const tolte = lingua === "it" ? [/patowari/i, /repo adottato/i, /LLMService/, /Field required/, /Campaign processed/, /Needs\sFollow/, /Not Interested/, /\bMedium\b/, /\bUnknown\b/, /\bmotor[ei]\b/i, /\buscit[ae]\b/i, /\bstamp[oi]\b/i, /contratt/i, /\bperl[ae]\b/i, /\bpuntin[ae]\b/i, /gettone/i, /\bmur[oi]\b/i, /riavvi/i, /raddrizz/i, /\bstort[aeio]\b/i, /\bleads?\b/i, /gir[oi] a vuoto/i, /impront/i, /\bram[oi]\b/i] : [/patowari/i, /adopted repo/i, /LLMService/, /Field required/, /Campaign processed/, /Needs\sFollow/, /Not Interested/, /\bMedium\b/, /\bUnknown\b/, /\bengines?\b/i, /\bmoulds?\b/i, /\bbeads?\b/i, /\bpins?\b/i, /\bwalls?\b/i, /\brestart/i, /\bleads?\b/i];
    for (const t of testi.filter((x) => !/^[a-z0-9_]+$/.test(x)).map((x) => x.replace(/\{\w+\}/g, ""))) { // gli identificativi interni (id, ruoli di colore) non sono testo visibile
      assert.ok(!/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/.test(t), `sigla di fonte in «${t}»`);
      assert.ok(!/^[A-Z][A-Z0-9]*(-[A-Z0-9]+)+$/.test(t), `sigla di fonte fra i dati dello scenario: «${t}»`);
      for (const rx of tolte) assert.ok(!rx.test(t), `parola tolta ${rx} in «${t}»`);
    }
    // «Decidi tu»: le spiegazioni escono una per pressione, con questi tre testi
    assert.ok(sc.etichette.controlla && sc.etichette.prossima && sc.etichette.rivelate_tutte);
    assert.ok(/\{n\}/.test(sc.testi.rivelate) && /\{totale\}/.test(sc.testi.rivelate) && sc.testi.rivelate.includes(sc.etichette.prossima));
    const decidi = L.segmenti.at(-2).prova_tu.fai.join(" ");
    assert.ok(decidi.includes(`«${sc.etichette.controlla}»`) && decidi.includes(`«${sc.etichette.prossima}»`), "il «Prova tu» del Decidi tu nomina i due comandi");
    // legenda: una voce per ogni vista usata dai passi, e almeno una riga per ogni vista con figure
    for (const vista of new Set(L.segmenti.map((x) => x.stato_animazione.vista))) {
      assert.ok(Array.isArray(sc.legenda[vista]) && sc.legenda[vista].length >= 1, `legenda della vista ${vista}`);
      for (const r of sc.legenda[vista]) assert.ok(r.segno && r.significa, `legenda ${vista}: riga incompleta`);
    }
    // l'esercizio 11 è un approfondimento facoltativo: la lezione lo dice
    assert.ok(/facoltativ|optional/i.test(L.segmenti.at(-2).narrazione.join(" ")) && L.segmenti.at(-2).narrazione.join(" ").includes(String(sc.esercizio.numero)));
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("commutatore_backend.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
