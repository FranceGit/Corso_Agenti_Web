// Prove della lezione PO9.4 "Maschera, pseudonimo, scadenza dei log" (approfondimento D di O9; logica pura e geometria, entrambe le lingue).
import { GRUPPI, campiPassati, righe, lente, esitoSetaccio, esitoOscura, esitoConserva, esitoCancella, verifica, viaggioCampo, riquadroChip, riquadroCopia, geometriaEtichette, spaziTesti, riquadroEtichetta, VIEWBOX, G } from "../../webapp/animazioni/setaccio_dati.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "setaccio_dati: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("setaccio_dati.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("setaccio").stato_animazione };
  const st = (d) => ({ ...base, ...d, strategie: { ...base.strategie, ...((d && d.strategie) || {}) } });
  const narr = (id) => seg(id).narrazione.join(" ");

  prova(`[${lingua}] setaccio_dati: passi validi, stesse chiavi, riassunto in 3 frasi, comandi per ogni scena`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.ok(GRUPPI[s.stato_animazione.scena], s.id);
      assert.ok(sc.opzioni_conservazione.includes(s.stato_animazione.conservazione), s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const k of Object.keys(GRUPPI)) assert.ok(L.segmenti.some((s) => s.stato_animazione.scena === k), k);
  });

  prova(`[${lingua}] setaccio_dati: il «Prova tu» cita le finestre e i comandi veri, senza dare l'esito`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: nessuna finestra citata`);
      for (const t of Object.values(sc.testi)) assert.ok(!s.prova.includes(t.slice(0, 30)), `${s.id}: esito copiato`);
    }
    assert.ok(seg("cancella").prova.includes(sc.etichette.lancia));
    assert.ok(seg("trova_dimenticata").prova.includes(sc.etichette.controlla));
    assert.ok(/15/.test(narr("trova_dimenticata")) && narr("trova_dimenticata").includes("registro.json") && /15/.test(sc.etichette.esercizio));
    assert.ok(narr("conserva").includes(lingua === "it" ? "d'esempio" : "example"));
  });

  prova(`[${lingua}] setaccio_dati: il filtro dei campi lascia passare solo i campi del compito; plurali`, () => {
    assert.equal(campiPassati(sc, st({ compito: "tutti" })).length, sc.campi.length);
    assert.deepEqual(campiPassati(sc, st({ compito: "etichetta" })), ["id_lead", "testo"]);
    // Marco ha gli stessi dati del nucleo (O9 · 6): codice, email e azienda
    const n6 = Object.fromEntries(risolvi(leggi("o9n6_dati.json"), lingua).scenario.dati.campi.map((c) => [c.id, c.valore]));
    for (const [mio, suo] of [["id_lead", "id"], ["nome", "nome"], ["email", "email"], ["telefono", "telefono"], ["azienda", "azienda"]]) assert.equal(sc.campi.find((c) => c.id === mio).valore, n6[suo], mio);
    for (const c of sc.compiti.filter((x) => x.id !== "tutti")) {
      assert.ok(c.campi.length < sc.campi.length, c.id);
      for (const id of c.campi) assert.ok(sc.campi.some((x) => x.id === id), id);
    }
    assert.ok(!campiPassati(sc, st({ compito: "punteggio" })).includes("telefono"));
    // il campo che non passa sparisce anche dal registro
    const rr = righe(sc, st({ compito: "etichetta" }));
    assert.ok(rr.every((r) => !r.testo.includes(sc.campi.find((c) => c.id === "email").valore)));
    assert.equal(esitoSetaccio(sc, st({ compito: "tutti" })).classe, "male");
    assert.ok(esitoSetaccio(sc, st({ compito: "etichetta" })).testo.includes("2"));
  });

  prova(`[${lingua}] setaccio_dati: maschera, pseudonimo, elimina; il confronto si spezza con la maschera`, () => {
    const tutte = (v) => ({ strategie: Object.fromEntries(sc.campi_oscurabili.map((k) => [k, v])) });
    assert.ok(esitoOscura(sc, st(tutte("nessuna"))).n > 0);
    for (const v of ["maschera", "pseudonimo", "elimina"]) assert.equal(esitoOscura(sc, st(tutte(v))).n, 0, v);
    assert.equal(lente(sc, st({ strategie: { email: "pseudonimo" } })).collega, true);
    assert.equal(lente(sc, st({ strategie: { email: "maschera" } })).collega, false);
    assert.equal(lente(sc, st({ strategie: { email: "elimina" } })).collega, false);
    assert.equal(lente(sc, st({ strategie: { email: "nessuna" } })).caso, "chiaro");
    const p = righe(sc, st(tutte("pseudonimo")));
    assert.ok(p.find((r) => r.id === "t1").testo.includes(sc.pseudonimo) && p.find((r) => r.id === "t2").testo.includes(sc.pseudonimo), "stesso pseudonimo nelle due richieste");
    const m = righe(sc, st(tutte("maschera")));
    assert.ok(m.every((r) => !r.testo.includes(sc.campi.find((c) => c.id === "email").valore)));
    const uno = esitoOscura(sc, st({ strategie: { nome: "elimina", email: "elimina", telefono: "nessuna" } }));
    assert.equal(uno.n, 1);
    assert.ok(!/\b1 (dati|personal data items)\b/.test(uno.testo), "plurale: 1 dato");
  });

  prova(`[${lingua}] setaccio_dati: la conservazione fa scadere le righe più vecchie della soglia`, () => {
    const tot = sc.righe.length;
    assert.equal(esitoConserva(sc, st({ conservazione: Math.max(...sc.opzioni_conservazione) })).n, tot);
    const piccola = esitoConserva(sc, st({ conservazione: Math.min(...sc.opzioni_conservazione) }));
    assert.ok(piccola.n < tot && piccola.n > 0);
    const n30 = esitoConserva(sc, st({ conservazione: 30 })).n;
    assert.equal(n30, sc.righe.filter((r) => r.eta <= 30).length);
    // ogni soglia cambia qualcosa: niente opzioni inutili
    const valori = sc.opzioni_conservazione.map((g) => esitoConserva(sc, st({ conservazione: g })).n);
    assert.equal(new Set(valori).size, valori.length);
  });

  prova(`[${lingua}] setaccio_dati: la prova di cancellazione trova le copie dimenticate`, () => {
    assert.equal(esitoCancella(sc, st({}), []).n, sc.copie.length);
    assert.equal(esitoCancella(sc, st({}), sc.copie.map((c) => c.id)).n, 0);
    assert.equal(esitoCancella(sc, st({}), ["crm"]).n, sc.copie.length - 1);
    const una = esitoCancella(sc, st({}), sc.copie.map((c) => c.id).filter((x) => x !== "cache"));
    assert.equal(una.n, 1);
    assert.ok(!/\b1 (copie|copies)\b/.test(una.testo));
  });

  prova(`[${lingua}] setaccio_dati: trova la copia dimenticata, risposte diverse e senza sequenze`, () => {
    const ids = sc.copie.map((c) => c.id);
    for (const c of sc.casi) {
      assert.equal(c.cancellate.length, ids.length - 1, c.id);
      assert.deepEqual(ids.filter((x) => !c.cancellate.includes(x)), [c.migliore], c.id);
    }
    const migliori = sc.casi.map((c) => c.migliore);
    assert.equal(new Set(migliori).size, migliori.length);
    const pos = migliori.map((m) => ids.indexOf(m));
    assert.ok(!pos.every((p, i) => i === 0 || p === pos[i - 1] + 1) && !pos.every((p, i) => i === 0 || p === pos[i - 1] - 1), "diagonale");
    assert.ok(!migliori.includes(ids[0]), "mai la prima opzione");
    for (const id of ids) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, id])) })).giuste <= 1, id);
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
  });

  prova(`[${lingua}] setaccio_dati: la scena 600x416 dà testo >= 13 px in tutte le zone misurate`, () => {
    for (const [w, hz] of [[560, 480], [611, 424], [714, 602], [804, 602], [788, 782], [1000, 680]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VIEWBOX) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });

  prova(`[${lingua}] setaccio_dati: etichette fisse dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const riq = geometriaEtichette(sc, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, e.testo);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (riq[i].e.alternativa && riq[j].e.alternativa && riq[i].e.alternativa !== riq[j].e.alternativa) continue;
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  prova(`[${lingua}] setaccio_dati: ogni testo dinamico sta nel suo spazio`, () => {
    for (const t of spaziTesti(sc, kit)) {
      const r = kit.aCapoPx(t.testo, t.px, t.max, { grassetto: t.grassetto, mono: t.mono });
      assert.ok(r.length <= t.righe, `«${t.testo}»: ${r.length} righe su ${t.righe}`);
      for (const x of r) assert.ok(kit.larghezzaStimata(x, t.px, { grassetto: t.grassetto, mono: t.mono }) <= t.max + 0.5, `«${x}» più largo di ${t.max}`);
    }
  });

  prova(`[${lingua}] setaccio_dati: campi, setaccio, righe e mappa stanno nei loro riquadri`, () => {
    const sh = G.scheda, ag = G.agente;
    for (let i = 0; i < sc.campi.length; i++) {
      const a = riquadroChip(i), b = riquadroChip(i, true);
      assert.ok(a.x >= sh.x + 6 && a.x + a.w <= sh.x + sh.w - 6 && a.y > sh.y + 44 && a.y + a.h <= sh.y + sh.h - 4, `campo ${i} nella scheda`);
      assert.ok(b.x >= ag.x + 6 && b.x + b.w <= ag.x + ag.w - 6 && b.y + b.h <= ag.y + ag.h - 4, `campo ${i} nell'agente`);
      const v = viaggioCampo(i);
      assert.ok(v.p0.x < G.setaccio.x && v.p1.x > G.setaccio.x + G.setaccio.w);
    }
    assert.ok(sh.x + sh.w < G.setaccio.x && G.setaccio.x + G.setaccio.w < ag.x);
    assert.equal(G.righe_y.length, sc.righe.length);
    for (const y of G.righe_y) assert.ok(y - 15 > G.pannello.titolo_y + 4 && y + 6 < G.pannello.y + G.pannello.h);
    for (let i = 0; i < sc.copie.length; i++) {
      const b = riquadroCopia(i);
      assert.ok(b.x >= G.pannello.x + 8 && b.x + b.w <= G.pannello.x + G.pannello.w - 8 && b.y > G.pannello.titolo_y + 4 && b.y + b.h <= G.pannello.y + G.pannello.h - 4, `copia ${i}`);
    }
  });
  prova(`[${lingua}] setaccio_dati: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 15 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("setaccio_dati.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const tolte = lingua === "it" ? [/\[[A-Z0-9]+-[A-Z0-9-]+\]/, /smistat/i, /\bsort(er|ed|ing)?\b/i, /\bnastr[oi]\b/i, /\bbelt\b/i, /casell[oi]/i, /toll/i, /veicol/i, /vehicle/i, /\bcorsi[ae]\b/i, /\blanes?\b/i, /mediat/i, /mediazion/i, /\bradic/i, /\broots?\b/i, /\bstrat[oi]\b/i, /\blayers?\b/i, /corpus/i, /\blanci/i, /\brilanci/i, /\blaunch/i, /(?<!campi_)registr(?!o\.json)/i, /\blente\b/i, /setacci/i, /\bsieve/i, /scanner/i, /\bcart[ae]\b/i, /\bcards?\b/i, /cancell[oi]\b/i, /\bgates?\b/i, /prompt injection/i, /illustrativ/i, /illustrative/i, /il via\b/i, /dare il via/i, /\bgo-ahead/i, /\blead\b/i, /\bCI\b/, /workflow/i, /set di valutazione/i, /evaluation set/i, /\bcache\b/i, /ordine nascost/i, /hidden order/i, /\buscita\b/i, /backend finto/i, /fake backend/i, /rimedio/i, /\bremed/i, /rifiut/i, /\breject/i, /valori ammessi/i, /allowed values/i, /\bstato del/i, /disiscri/i, /unsubscri/i, /OWASP/, /GRESHAKE/, /CAMEL/, /SPOTLIGHT/, /AGENTDOJO/, /fail-closed/i, /minimo privilegio/i, /least privilege/i, /Interested/, /Needs Follow/, /\bconsenti\b/i, /\ballow\b/i, /\bpermesso\b/i, /\bdefault\b/i, /\btracce\b/i, /\btraces?\b/i] : [/\[[A-Z0-9]+-[A-Z0-9-]+\]/, /smistat/i, /\bsort(er|ed|ing)?\b/i, /\bnastr[oi]\b/i, /\bbelt\b/i, /casell[oi]/i, /toll/i, /veicol/i, /vehicle/i, /\bcorsi[ae]\b/i, /\blanes?\b/i, /mediat/i, /mediazion/i, /\bradic/i, /\broots?\b/i, /\bstrat[oi]\b/i, /\blayers?\b/i, /corpus/i, /\blanci/i, /\brilanci/i, /\blaunch/i, /(?<!campi_)registr(?!o\.json)/i, /\blente\b/i, /setacci/i, /\bsieve/i, /scanner/i, /\bcart[ae]\b/i, /\bcards?\b/i, /cancell[oi]\b/i, /\bgates?\b/i, /prompt injection/i, /illustrativ/i, /illustrative/i, /il via\b/i, /dare il via/i, /\bgo-ahead/i, /\blead\b/i, /\bCI\b/, /workflow/i, /set di valutazione/i, /evaluation set/i, /\bcache\b/i, /ordine nascost/i, /hidden order/i, /\buscita\b/i, /backend finto/i, /fake backend/i, /rimedio/i, /\bremed/i, /rifiut/i, /\breject/i, /valori ammessi/i, /allowed values/i, /\bstato del/i, /disiscri/i, /unsubscri/i, /OWASP/, /GRESHAKE/, /CAMEL/, /SPOTLIGHT/, /AGENTDOJO/, /fail-closed/i, /minimo privilegio/i, /least privilege/i, /Interested/, /Needs Follow/, /\bconsenti\b/i, /\ballow\b/i, /\bpermesso\b/i, /\bdefault\b/i, /\btracce\b/i, /\btraces?\b/i];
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
    // l'esercizio 15 e' un approfondimento facoltativo: la lezione e la finestra 4 lo dicono
    const pen = L.segmenti.at(-2).narrazione.join(" ");
    assert.ok(/facoltativ|optional/i.test(pen) && pen.includes("15"), "il passo del Decidi tu cita l'esercizio 15 facoltativo");
    assert.ok(/facoltativ|optional/i.test(sc.etichette.esercizio) && sc.etichette.esercizio.includes("15"));
    // verdetto di una risposta sbagliata: comincia con «Non è così:» come le previsioni del nucleo di O8 (mai «No:» secco)
    const nonCosi = lingua === "it" ? "Non è così:" : "Not quite:";
    for (const k of ["ver_sbagliato", "ver_quasi"].filter((x) => x in sc.testi)) assert.ok(sc.testi[k].replace(/^\{n\}\. /, "").startsWith(nonCosi), `${k}: «${sc.testi[k]}»`);
    // nucleo O9 giro 2: «conferma» (mai «il via»), «istruzione nascosta» (mai «prompt injection» nel testo)
    for (const seg of L.segmenti) for (const n of [...seg.narrazione, ...(seg.prova_tu ? [seg.prova_tu.guarda, ...seg.prova_tu.fai] : [])]) assert.ok(!/prompt injection|il via\b|go-ahead/i.test(n), `${seg.id}: termine fuori dal nucleo in «${n}»`);
    // il passo 1 si lega al nucleo: nomina una scheda «O9 · n»
    assert.ok(/O9 · [1-8]/.test(L.segmenti[0].narrazione.join(" ")), "il passo 1 si lega a una scheda del nucleo");
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("setaccio_dati.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
