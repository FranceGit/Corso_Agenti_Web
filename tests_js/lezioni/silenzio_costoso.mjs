// Prove della lezione PO5.2 "Gli altri guasti e il conto dei limiti" (approfondimento B di O5) (logica pura e geometria, entrambe le lingue).
import { vedono, campagna, esitoGuasto, righeRepo, verifica, plurale, limiti, geometria, riquadroEtichetta, arcoChiave, xTempo, VB, GEO } from "../../webapp/animazioni/silenzio_costoso.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "silenzio_costoso: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("silenzio_costoso.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const prova_ = (id) => { const p = L.segmenti.find((x) => x.id === id).prova_tu; return [p.dove, p.guarda, ...p.fai].join(" "); };
  const LIM = limiti();

  prova(`[${lingua}] silenzio_costoso: passi validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") { assert.ok(seg.prova_tu); assert.ok(/finestra 3|window 3/i.test(seg.prova_tu.dove), `${seg.id}: il «Prova tu» cita la finestra 3`); }
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const c = (id) => L.segmenti.find((x) => x.id === id).stato_animazione.comandi;
    assert.deepEqual(c("dove_chiave"), ["dove"]);
    assert.ok(c("limiti").includes("token") && c("limiti").includes("pausa"));
    assert.deepEqual(c("trova_difetto"), ["decidi"]);
  });

  prova(`[${lingua}] silenzio_costoso: tetti di Groq solo nello scenario (nessun numero dei tetti nel testo); i numeri della campagna sono quelli di campagne-crm`, () => {
    const g = sc.groq, c = sc.campagna;
    const testo = L.segmenti.map((x) => [x.narrazione, x.prova_tu ? [x.prova_tu.guarda, ...x.prova_tu.fai] : []]).flat(3).join(" ");
    for (const v of [g.richieste_al_minuto, g.token_al_minuto, g.richieste_al_giorno, g.token_al_giorno]) assert.ok(!new RegExp(`(^|\\D)${v}(\\D|$)`).test(testo), `il testo cita il tetto ${v}`);
    for (const k of ["{modello}", "{rpm}", "{tpm}", "{rpd}", "{data}"]) assert.ok(sc.testi.limiti.includes(k), `la riga della finestra 4 legge ${k} dallo scenario`);
    // campagne-crm (server.py): due chiamate per contatto, prima l'email poi l'etichetta, 5 secondi fra un contatto e l'altro, cinque contatti
    assert.equal(c.chiamate_per_lead, 2);
    assert.deepEqual(c.ordine_chiamate, ["email", "etichetta"]);
    assert.equal(c.pausa_repo_s, 5);
    assert.equal(sc.lead.length, 5);
    assert.equal(sc.ripiego.stato, "unknown");
    assert.equal(sc.etichette.successo, "Campaign completed");
    assert.equal(sc.etichette.non_parte_2, "KeyError: 'LLM_API_KEY'");
    assert.deepEqual(sc.casi.find((x) => x.id === "except_vuoto").codice, ["except Exception as e:", '    print("model call failed:", e)', '    return ""']);
    // con i valori di partenza del passo il tetto dei token scatta durante la campagna
    const s0 = L.segmenti.find((x) => x.id === "limiti").stato_animazione;
    const cam = campagna(sc, s0);
    assert.equal(cam.primo, Math.floor(g.token_al_minuto / s0.token_chiamata) + 1);
    assert.ok(cam.primo <= cam.chiamate.length);
    assert.ok(narr("trova_difetto").includes(String(sc.esercizio.numero)));
    // il «Prova tu» non dà il risultato
    assert.ok(!/\d{2,}/.test(prova_("limiti").replace(/finestra \d|window \d|60/g, "")), "il «Prova tu» dei limiti non contiene numeri di risultato");
  });

  prova(`[${lingua}] silenzio_costoso: chi vede la chiave, dal repo al segreto`, () => {
    assert.deepEqual(vedono(sc, "variabile"), ["tu"]);
    assert.ok(vedono(sc, "codice").includes("cronologia") && vedono(sc, "codice").includes("mondo"));
    assert.ok(vedono(sc, "env_committato").includes("cronologia"));
    assert.ok(vedono(sc, "segreto").includes("codespace") && !vedono(sc, "segreto").includes("repo"));
    for (const d of sc.dove) assert.equal(d.esito === "ok", !d.nel_repo, d.id);
    assert.equal(plurale(sc.testi, "n_vedono", 1, {}), sc.testi.n_vedono_1);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const tr = kit.tracciato([arcoChiave(a, b === a ? (a + 1) % 4 : b)]); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); } }
  });

  prova(`[${lingua}] silenzio_costoso: la campagna contro i limiti del minuto (finestra mobile)`, () => {
    const g = sc.groq;
    const rif = campagna(sc, st({ pausa: 5, token_chiamata: 900 }));
    assert.equal(rif.chiamate.length, sc.lead.length * sc.campagna.chiamate_per_lead);
    assert.ok(rif.primo !== null && rif.attesa > 0 && rif.attesa <= sc.campagna.finestra_s);
    assert.equal(rif.vere + rif.vuote, rif.chiamate.length);
    assert.equal(campagna(sc, st({ pausa: 5, token_chiamata: 600 })).primo, null, "con 600 token nessun 429");
    assert.equal(campagna(sc, st({ pausa: 15, token_chiamata: 900 })).primo, null, "con 15 s di pausa nessun 429");
    assert.ok(campagna(sc, st({ pausa: 5, token_chiamata: 1200 })).primo < rif.primo, "più token, 429 prima");
    for (const p of sc.scelte_pausa) for (const t of sc.scelte_token) {
      const c = campagna(sc, st({ pausa: p, token_chiamata: t }));
      assert.ok(c.chiamate.every((x) => x.finestra <= g.token_al_minuto), "la finestra non supera mai il limite");
      for (const ch of c.chiamate) { const x = xTempo(ch.t, c.durata); assert.ok(x >= GEO.asse.x0 && x <= GEO.asse.x1); }
    }
  });

  prova(`[${lingua}] silenzio_costoso: stesso guasto, due reazioni`, () => {
    const nessuno = esitoGuasto(sc, st({ guasto: "nessuno" }));
    assert.equal(nessuno.uscita, 0);
    assert.equal(nessuno.vuote, 0);
    const manca = esitoGuasto(sc, st({ guasto: "chiave_mancante" }));
    assert.equal(manca.repo, "non_parte");
    assert.ok(manca.completo.includes(sc.config.variabile_chiave));
    for (const id of ["chiave_scaduta", "modello", "rete"]) {
      const e = esitoGuasto(sc, st({ guasto: id }));
      assert.equal(e.uscita, sc.config.codice_uscita, id);
      assert.equal(e.vuote, sc.lead.length * sc.campagna.chiamate_per_lead, id);
      assert.ok(righeRepo(sc, e).every((r) => r.ripiego && !r.email && r.stato === sc.ripiego.stato), id);
    }
    const lim = esitoGuasto(sc, st({ guasto: "limite", pausa: 5, token_chiamata: 900 }));
    assert.ok(lim.vuote > 0 && lim.vuote < lim.chiamate.length);
    assert.ok(lim.completo.includes(String(campagna(sc, st({ pausa: 5, token_chiamata: 900 })).attesa)));
    // senza guasto ogni contatto ha la risposta smistata e l'email scritta; al tetto gli ultimi restano vuoti
    assert.ok(righeRepo(sc, nessuno).every((r) => !r.ripiego && r.email && r.stato === sc.lead[0].stato));
    assert.ok(righeRepo(sc, lim).at(-1).ripiego && !righeRepo(sc, lim)[0].ripiego);
    for (const g of sc.guasti) { const e = esitoGuasto(sc, st({ guasto: g.id })); for (const t of [e.testo, e.terminale, e.completo]) assert.ok(!/\{\w+\}|undefined|NaN/.test(t), t); }
  });

  prova(`[${lingua}] silenzio_costoso: Trova il difetto senza sequenze indovinabili`, () => {
    const ids = sc.risposte_gioco.map((r) => r.id);
    const punti = (f) => verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c, i) => [c.id, f(i)])) })).giuste;
    for (const r of ids) assert.ok(punti(() => r) <= 2, `sempre «${r}»`);
    for (let o = 0; o < ids.length; o++) {
      assert.ok(punti((i) => ids[(i + o) % ids.length]) <= 3, "ciclo in avanti");
      assert.ok(punti((i) => ids[(ids.length * 9 + o - i) % ids.length]) <= 3, "ciclo all'indietro");
    }
    assert.ok(punti((i) => ids[i % ids.length]) <= 2, "l'ordine dell'elenco ripetuto");
    assert.equal(punti((i) => sc.casi[i].giusta), sc.casi.length);
    assert.ok(plurale(sc.testi, "ver_punteggio", 1, { giuste: 1, totali: 6 }).startsWith("1 "));
    for (const c of sc.casi) assert.ok(c.codice.length <= LIM.codice.righe && c.codice.every((r) => kit.larghezzaStimata(r, 14, { mono: true }) <= LIM.codice.max), c.id);
  });

  for (const vista of ["chiave", "guasti", "limiti", "decidi"]) prova(`[${lingua}] silenzio_costoso (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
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
    if (vista === "chiave") for (const d of sc.dove) assert.ok(kit.aCapoPx(d.nome, 14, LIM.nome_posto.max, { grassetto: true }).length <= 2, d.nome);
    if (vista === "chiave") for (const c of sc.chi) assert.ok(kit.aCapoPx(c.nome, 14, LIM.chi.max).length <= 2, c.nome);
  });

  prova(`[${lingua}] silenzio_costoso: i testi dinamici stanno al loro posto`, () => {
    const E = sc.etichette, T = sc.testi;
    for (const d of sc.dove) {
      assert.ok(kit.aCapoPx(d.controllo, 14, LIM.controllo.max).length <= LIM.controllo.righe, d.controllo);
      assert.ok(kit.larghezzaStimata(d.nome, 18, { grassetto: true }) + 24 + kit.larghezzaStimata(plurale(T, "n_vedono", 5, {}), 14, { grassetto: true }) <= GEO.banda_chiave.w, d.nome);
    }
    for (const g of sc.guasti) {
      const e = esitoGuasto(sc, st({ guasto: g.id, pausa: 5, token_chiamata: 900 }));
      assert.ok(kit.aCapoPx(e.terminale, 14, LIM.term.max, { mono: true }).length <= LIM.term.righe, e.terminale);
    }
    for (const r of sc.comando) assert.ok(kit.larghezzaStimata(r, 14, { mono: true }) <= LIM.term.max, r);
    for (const t of [E.non_parte_1, E.non_parte_2]) assert.ok(kit.larghezzaStimata(t, 14, { mono: true, grassetto: true }) <= GEO.righe_repo.w - 24, t);
    for (const l of sc.lead) assert.ok(kit.larghezzaStimata(l.nome_breve, 14, { grassetto: true }) <= GEO.righe_repo.w - 124 - 34 - 20, l.nome_breve);
    for (const v of [sc.ripiego.stato, ...sc.lead.map((l) => l.stato)]) assert.ok(kit.larghezzaStimata(v, 14, { grassetto: true }) <= 104, v);
    assert.ok(kit.larghezzaStimata(E.successo, 14, { grassetto: true }) <= LIM.banner.max);
    assert.ok(GEO.falso.x + kit.larghezzaStimata(E.falso, 14, { grassetto: true }) + 20 + 10 + kit.larghezzaStimata(kit.riempi(T.email_inviate, { n: 5, vuote: 5 }), 14) <= GEO.posta.x - 26, "FALSO e conteggio delle email non si toccano");
    for (const t of [E.verdetto_parla, E.verdetto_tace, E.verdetto_ok, E.verdetto_non_parte]) assert.ok(kit.larghezzaStimata(t, 18, { grassetto: true }) <= LIM.verdetto.max, t);
    for (const r of sc.risposte_gioco) assert.ok(kit.larghezzaStimata(r.nome, 18, { grassetto: true }) + 28 <= VB.w - 16);
    for (const p of sc.scelte_pausa) for (const t of sc.scelte_token) {
      const c = campagna(sc, st({ pausa: p, token_chiamata: t }));
      if (c.primo !== null) {
        assert.ok(kit.aCapoPx(kit.riempi(T.nota_429, { attesa: c.attesa }), 14, LIM.nota.max, { grassetto: true }).length <= 1);
        assert.ok(kit.larghezzaStimata(kit.riempi(T.sx_fermo, { n: c.primo }), 14, { grassetto: true }) <= 268);
      }
      // etichette dei lead sull'asse: non si toccano
      const xs = sc.lead.map((l, k) => xTempo(c.chiamate.find((q) => q.lead === k).t, c.durata));
      for (let k = 1; k < xs.length; k++) assert.ok(xs[k] - xs[k - 1] >= kit.larghezzaStimata(kit.riempi(E.lead_breve, { n: 5 }), 14, { grassetto: true }) + 2, `L${k} e L${k + 1} si toccano (pausa ${p})`);
    }
    assert.ok(kit.larghezzaStimata(kit.riempi(E.conta_token, { n: 8000, max: 8000 }), 14, { grassetto: true }) < VB.w / 2);
    const xc = GEO.barra.x + GEO.barra.w * 0.8;
    assert.ok(xc - 8 - kit.larghezzaStimata(kit.riempi(E.limite, { n: sc.groq.token_al_minuto }), 14, { grassetto: true }) > GEO.barra.x + kit.larghezzaStimata(E.token_minuto, 14, { grassetto: true }) + 8, "etichetta del limite e titolo della barra non si toccano");
  });

  prova(`[${lingua}] silenzio_costoso: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((x) => ({ ...x, stato_animazione: null })));
    raccogli(sc.casi);
    raccogli(sc.dove);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`); }
  });
  prova(`[${lingua}] silenzio_costoso: regole degli approfondimenti (Prova tu in tre parti, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, limite di parole)`, () => {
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
    const grezza = leggi("silenzio_costoso.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
