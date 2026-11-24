// Prove della lezione PO5.4 "L'assistente usa gli strumenti: giri, tetto, conferma" (approfondimento D di O5) (giro, tetto, conferma, cache, ritmo, geometria; entrambe le lingue).
import { pianoGiro, pianoDieci, argomentiCome, tokenChiamata, verifica, plurale, limiti, geometria, riquadroEtichetta, puntoPista, arco, VB, GEO } from "../../webapp/animazioni/pista_strumenti.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "pista_strumenti: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("pista_strumenti.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const LIM = limiti();

  prova(`[${lingua}] pista_strumenti: passi validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") { assert.ok(seg.prova_tu); assert.ok(/finestra 3|window 3/i.test(seg.prova_tu.dove), seg.id); }
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const c = (id) => L.segmenti.find((x) => x.id === id).stato_animazione.comandi;
    assert.ok(c("tetto_conferma").includes("tetto") && c("tetto_conferma").includes("guasto"));
    assert.ok(c("bilancio").includes("cache") && c("bilancio").includes("ritmo"));
    assert.deepEqual(c("decidi_manopole"), ["decidi"]);
  });

  prova(`[${lingua}] pista_strumenti: tetti di Groq solo nello scenario (nessun numero dei tetti nel testo); il conto dei dieci clienti torna`, () => {
    const g = sc.groq;
    const testo = L.segmenti.map((x) => [x.narrazione, x.prova_tu ? [x.prova_tu.guarda, ...x.prova_tu.fai] : []]).flat(3).join(" ");
    for (const v of [g.richieste_al_minuto, g.token_al_minuto, g.richieste_al_giorno, g.token_al_giorno]) assert.ok(!new RegExp(`(^|\\D)${v}(\\D|$)`).test(testo), `il testo cita il tetto ${v}`);
    for (const k of ["{modello}", "{rpm}", "{tpm}", "{rpd}", "{data}"]) assert.ok(sc.testi.limiti.includes(k), `la riga della finestra 4 legge ${k} dallo scenario`);
    assert.equal(sc.modelli.groq, g.modello);
    // «dieci clienti, quattro giri l'uno, quaranta chiamate»: gli stessi numeri dello scenario
    assert.equal(sc.lead_lotto, 10);
    assert.equal(sc.giri.length + 1, 4);
    assert.ok(/quaranta|forty/.test(narr("bilancio")) && /[Dd]ieci|[Tt]en/.test(narr("bilancio")) && /quattro|four/.test(narr("bilancio")));
    assert.ok(narr("decidi_manopole").includes("11"));
    // «giro», «conferma» e «cache» sono definiti nel testo; le tre parole tecniche stanno solo nel riquadro «per chi vuole il dettaglio»
    assert.ok(/Un giro è|A round is/.test(narr("il_giro")));
    assert.ok(/La conferma è|Confirmation is/.test(narr("tetto_conferma")));
    assert.ok(/memoria temporanea|temporary memory/.test(narr("bilancio")));
    for (const nome of ["tool_calls", "json.loads"]) { assert.ok(!testo.includes(nome), `${nome} nel testo`); assert.ok(sc.parole_tecniche.some((r) => r.nome === nome && r.ottieni)); }
  });

  prova(`[${lingua}] pista_strumenti: il giro normale finisce con la risposta dopo 4 chiamate; ogni giro rimanda più token`, () => {
    const p = pianoGiro(sc, st({}));
    assert.equal(p.fine.tipo, "fine");
    assert.equal(p.fine.k, sc.giri.length + 1);
    assert.ok(tokenChiamata(sc, 2) > tokenChiamata(sc, 1));
    assert.equal(p.eventi.filter((e) => e.tipo === "chiamata").length, sc.giri.length + 1);
    assert.ok(p.eventi.some((e) => e.tipo === "esegui" && e.scrive && e.attende), "invia_email aspetta la conferma");
    assert.ok(pianoGiro(sc, st({ conferma: false })).senzaConferma);
    // con un tetto più basso dei giri necessari il compito si ferma
    assert.equal(pianoGiro(sc, st({ tetto: 0 })).fine.tipo, "fine");
  });

  prova(`[${lingua}] pista_strumenti: giro a vuoto, senza tetto arriva il 429, con il tetto si ferma prima; la cache non toglie chiamate`, () => {
    const libero = pianoGiro(sc, st({ guasto: true, tetto: 0 }));
    assert.equal(libero.fine.tipo, "429", "senza tetto il limite del minuto arriva prima della fine della simulazione");
    assert.ok(libero.fine.k <= sc.giri_massimi_simulati && libero.fine.attesa > 0);
    for (const t of sc.tetti.filter((x) => x > 0)) {
      const p = pianoGiro(sc, st({ guasto: true, tetto: t }));
      if (t < libero.fine.k) { assert.equal(p.fine.tipo, "tetto", `tetto ${t}`); assert.equal(p.giri, t); }
    }
    const cache = pianoGiro(sc, st({ guasto: true, tetto: 0, cache: true }));
    assert.equal(cache.fine.k, libero.fine.k, "la cache non cambia le chiamate al modello");
    assert.equal(cache.letture, 1);
    assert.ok(cache.cache > 0);
  });

  prova(`[${lingua}] pista_strumenti: argomenti stringa con Groq, oggetto con Ollama`, () => {
    const r = sc.giri[0];
    const g = JSON.parse(argomentiCome(sc, "groq", r).testo);
    assert.equal(typeof g.arguments, "string");
    assert.deepEqual(JSON.parse(g.arguments), r.argomenti);
    const o = JSON.parse(argomentiCome(sc, "ollama", r).testo);
    assert.deepEqual(o.arguments, r.argomenti);
  });

  prova(`[${lingua}] pista_strumenti: 10 lead, senza ritmo un 429 presto, con il ritmo mai oltre i limiti; la cache toglie letture al CRM`, () => {
    const g = sc.groq;
    const senza = pianoDieci(sc, st({ ritmo: false, cache: false }));
    assert.equal(senza.chiamate.length, sc.lead_lotto * (sc.giri.length + 1));
    assert.ok(senza.primo429 !== null && senza.primo429 < senza.chiamate.length);
    const con = pianoDieci(sc, st({ ritmo: true, cache: true }));
    assert.equal(con.primo429, null);
    for (let m = 1; m <= con.minuti; m++) {
      const nel = con.chiamate.filter((c) => c.minuto === m);
      assert.ok(nel.reduce((n, c) => n + c.token, 0) <= g.token_al_minuto && nel.length <= g.richieste_al_minuto, `minuto ${m}`);
    }
    assert.equal(con.minuti, Math.max(...con.chiamate.map((c) => c.minuto)));
    assert.ok(con.letture < senza.letture);
    assert.equal(con.tokenTotali, senza.tokenTotali, "la cache non toglie token al modello");
    // le barre dei minuti stanno nel grafico
    const larg = (GEO.grafico.x1 - GEO.grafico.x0) / Math.max(con.minuti, 4);
    assert.ok(larg >= kit.larghezzaStimata(kit.riempi(sc.etichette.minuto, { n: con.minuti }), 14) + 4, "etichette dei minuti larghe quanto la barra");
  });

  prova(`[${lingua}] pista_strumenti: Decidi tu senza sequenze indovinabili`, () => {
    const ids = sc.risposte_gioco.map((r) => r.id);
    const punti = (f) => verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c, i) => [c.id, f(i)])) })).giuste;
    for (const x of ids) assert.ok(punti(() => x) <= 2, `sempre «${x}»`);
    for (let o = 0; o < ids.length; o++) { assert.ok(punti((i) => ids[(i + o) % ids.length]) <= 3); assert.ok(punti((i) => ids[(ids.length * 9 + o - i) % ids.length]) <= 3); }
    assert.ok(punti((i) => ids[i % ids.length]) <= 1);
    assert.equal(punti((i) => sc.casi[i].giusta), sc.casi.length);
    assert.ok(plurale(sc.testi, "ver_punteggio", 1, { giuste: 1, totali: 5 }).startsWith("1 "));
  });

  for (const vista of ["pista", "dieci", "decidi"]) prova(`[${lingua}] pista_strumenti (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const riq = geometria(sc, kit, vista).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) { const a = riq[i].b, c = riq[j].b; assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`); }
  });

  prova(`[${lingua}] pista_strumenti: stazioni, contatori, perla, banda e tracciati stanno al loro posto`, () => {
    const E = sc.etichette, T = sc.testi, g = sc.groq;
    for (const m of Object.values(sc.modelli)) assert.ok(kit.larghezzaStimata(m, 14, { mono: true }) <= LIM.stazione.max, m);
    for (const r of [...sc.giri, sc.giro_guasto]) assert.ok(kit.larghezzaStimata(r.strumento, 14, { mono: true }) <= LIM.stazione.max, r.strumento);
    assert.ok(kit.larghezzaStimata(kit.riempi(E.letture_cache, { n: 12 }), 14) <= LIM.cache.max);
    for (const t of [E.arg_groq, E.arg_ollama]) assert.ok(GEO.legenda.x + 36 + kit.larghezzaStimata(t, 14, { grassetto: true }) < GEO.modello.x - 6, t);
    assert.ok(GEO.legenda.x + 36 + kit.larghezzaStimata(E.arg_titolo, 14, { grassetto: true }) < GEO.modello.x - 6);
    assert.ok(kit.larghezzaStimata(E.perla_stringa, 14, { mono: true, grassetto: true }) <= 52 && kit.larghezzaStimata(E.perla_oggetto, 14, { mono: true, grassetto: true }) <= 30);
    for (const t of [kit.riempi(E.conta_token, { n: 9999, max: g.token_al_minuto }), kit.riempi(E.richieste, { n: 30, max: g.richieste_al_minuto }), E.token_minuto]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= GEO.barra.w, t);
    for (const t of [E.nessun_tetto, kit.riempi(E.di_tetto, { n: 8 })]) assert.ok(kit.larghezzaStimata(t, 14) <= 2 * GEO.pista.rx - 120, t);
    assert.ok(kit.larghezzaStimata(E.approva_scena, 14, { grassetto: true }) + 24 <= 2 * GEO.pista.rx - 80);
    const fini = [pianoGiro(sc, st({})), pianoGiro(sc, st({ guasto: true, tetto: 0 })), pianoGiro(sc, st({ guasto: true, tetto: 4 }))];
    const messaggi = [sc.compito, T.breve_fine, T.breve_tetto, T.breve_attesa, T.breve_inviata, T.breve_cache, kit.riempi(T.breve_429, { attesa: fini[1].fine.attesa }), E.consegna_decidi,
      ...sc.casi.map((c, i) => `${kit.riempi(T.caso_corrente, { n: i + 1, totale: sc.casi.length })} · ${c.testo}`),
      kit.riempi(T.esito_dieci, { n: 8, totali: 40, letture: 20 }), kit.riempi(T.esito_dieci_ritmo, { totali: 40, minuti: 7, max: g.token_al_minuto, letture: 11 })];
    for (const m of messaggi) assert.ok(kit.aCapoPx(m, 14, LIM.banda.max, { grassetto: true }).length <= LIM.banda.righe, `banda: «${m}»`);
    for (const id of ["chiamate_modello", "token_totali", "letture_crm", "minuti"]) assert.ok(kit.larghezzaStimata(E[id], 14, { grassetto: true }) <= LIM.contatore.max, E[id]);
    for (const r of sc.risposte_gioco) assert.ok(kit.larghezzaStimata(r.nome, 18, { grassetto: true }) <= LIM.manopola.max, r.nome);
    for (const [da, a] of [[0, -90], [270, 360], [0, 90], [90, 270], [0, 45], [45, 90], [0, 52], [52, 90], [90, 240]]) { const tr = kit.tracciato([arco(da, a)]); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); } }
    // le stazioni stanno sulla pista
    const near = (p, b) => p.x >= b.x - 2 && p.x <= b.x + b.w + 2 && p.y >= b.y - 2 && p.y <= b.y + b.h + 2;
    assert.ok(near(puntoPista(-90), GEO.modello) && near(puntoPista(0), GEO.codice) && near(puntoPista(90), GEO.crm));
    assert.ok(GEO.approva.y + GEO.approva.h < GEO.crm.y && GEO.approva.y > GEO.centro.y_num + 26, "«approva?» fra il contatore dei giri e il CRM");
    // LOTTO 1: la richiesta ferma sul modello (cerchio di raggio 17 nel punto piu' alto della pista) non copre il nome del modello (riga a y + 44, alta 14) e il riquadro del modello non arriva alla scritta «giri»
    assert.ok(puntoPista(-90).y + 17 <= GEO.modello.y + 44 - 14, "la richiesta copre il nome del modello");
    assert.ok(GEO.modello.y + GEO.modello.h + 14 <= GEO.centro.y_et, "il riquadro del modello tocca la scritta dei giri");
  });

  prova(`[${lingua}] pista_strumenti: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((x) => ({ ...x, stato_animazione: null })));
    raccogli(sc.casi);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`); }
  });
  prova(`[${lingua}] pista_strumenti: regole degli approfondimenti (Prova tu in tre parti, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, limite di parole)`, () => {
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
    const grezza = leggi("pista_strumenti.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
