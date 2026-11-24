// Prove della lezione PO7.1 "L'impronta e le tre cifre" (approfondimento A di O7; logica pura, entrambe le lingue).
import { createHash } from "node:crypto";
import { sha256, formaCanonica, ricettaCon, impronta, breveImpronta, sali, valoriBarattoli, esito, verifica, FORMATI, tracciati, geometriaEtichette, riquadroEtichetta, limiti, riquadroVaso, riquadroCifra, riquadroChipFuori, riquadroTarghetta } from "../../webapp/animazioni/ricettario_firmato.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "ricettario_firmato: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("ricettario_firmato.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const VB = FORMATI.unico.vb;

  prova(`[${lingua}] ricettario_firmato: segmenti validi, stesse chiavi, riassunto in 3 frasi, un passo per ogni vista`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["ricetta", "alias", "impronta", "versione", "decidi"]);
  });

  prova(`[${lingua}] ricettario_firmato: SHA-256 vero (uguale a node:crypto) e forma canonica a chiavi ordinate`, () => {
    for (const t of ["", "abc", "ricetta àèé €", "x".repeat(130)]) assert.equal(sha256(t), createHash("sha256").update(t, "utf8").digest("hex"), t);
    assert.equal(formaCanonica({ b: 1, a: { d: 2, c: 3 }, impronta: "x" }, "impronta"), '{"a":{"c":3,"d":2},"b":1}');
    const r = sc.ricetta;
    assert.equal(impronta(sc, r), createHash("sha256").update(formaCanonica(r, sc.campo_impronta)).digest("hex"));
    assert.equal(impronta(sc, { ...r, impronta: "qualsiasi" }), impronta(sc, r), "il campo impronta resta fuori dal calcolo");
  });

  prova(`[${lingua}] ricettario_firmato: ogni modifica cambia l'impronta, la ricetta di partenza la ritrova`, () => {
    const h0 = impronta(sc, ricettaCon(sc, null));
    const viste = new Set([h0]);
    for (const m of sc.modifiche) {
      const h = impronta(sc, ricettaCon(sc, m.id));
      assert.ok(!viste.has(h), `${m.id}: impronta non nuova`);
      viste.add(h);
      assert.notEqual(breveImpronta(sc, h), breveImpronta(sc, h0));
    }
    assert.equal(impronta(sc, ricettaCon(sc, null)), h0);
    // la virgola cambia di un solo carattere le istruzioni
    assert.equal([...ricettaCon(sc, "virgola").istruzioni].length, [...sc.ricetta.istruzioni].length + 1);
    assert.equal(esito(sc, st({ passo: "impronta", modifica: null }), "partenza").classe, "ok");
  });

  prova(`[${lingua}] ricettario_firmato: MAGGIORE.MINORE.CORREZIONE (le cifre a destra tornano a 0)`, () => {
    assert.equal(sali("1.3.0", "maggiore"), "2.0.0");
    assert.equal(sali("1.3.0", "minore"), "1.4.0");
    assert.equal(sali("1.3.0", "correzione"), "1.3.1");
    assert.equal(sali("1.3.7", "minore"), "1.4.0");
    assert.throws(() => sali("1.3", "minore"));
    assert.throws(() => sali("1.3.0", "nessuna"));
    for (const id of sc.modifiche_versione) assert.ok(["maggiore", "minore", "correzione"].includes(sc.modifiche.find((m) => m.id === id).cifra));
    assert.deepEqual(new Set(sc.modifiche_versione.map((id) => sc.modifiche.find((m) => m.id === id).cifra)), new Set(["maggiore", "minore", "correzione"]), "il passo versione mostra le tre cifre");
    const e = esito(sc, st({ passo: "versione", modifica: "formato" }), "modifica");
    assert.ok(e.breve.includes("2.0.0"));
  });

  prova(`[${lingua}] ricettario_firmato: gli esiti dei gesti dipendono dallo stato (alias = modifica invisibile)`, () => {
    assert.equal(esito(sc, st({ passo: "alias", modello: "alias" }), "notte").tipo, "invisibile");
    assert.equal(esito(sc, st({ passo: "alias", modello: "esatto" }), "notte").tipo, "stabile");
    assert.equal(esito(sc, st({}), "chiave").classe, "male");
    assert.equal(esito(sc, st({}), "dati").classe, "male");
    const seg = esito(sc, st({ passo: "versione", modifica: "priorita" }), "segui");
    assert.ok(seg.testo.includes("1.4.0") && seg.testo.includes(breveImpronta(sc, impronta(sc, ricettaCon(sc, "priorita")))));
    assert.notEqual(sc.risposte.base, sc.risposte.cambiata);
    assert.ok(sc.modello_alias.endsWith(":latest") && !sc.ricetta.modello.includes("latest"));
  });

  prova(`[${lingua}] ricettario_firmato: i numeri e i nomi del testo coincidono con i dati`, () => {
    assert.ok(narr("impronta").includes(String(sc.caratteri_impronta)));
    assert.ok(narr("alias").includes(sc.ricetta.modello) && narr("alias").includes(sc.modello_alias));
    assert.ok(narr("decidi_cifra").includes(sc.ricetta.versione));
    assert.ok(narr("decidi_cifra").includes("13"), "la lezione cita l'esercizio 13");
    assert.ok(/facoltativ|optional/i.test(narr("decidi_cifra")), "l'esercizio 13 e' un approfondimento facoltativo");
    assert.ok(sc.etichette.esercizio.includes("13"));
  });

  prova(`[${lingua}] ricettario_firmato: Decidi tu, riscontro completo e senza sequenze indovinabili`, () => {
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.cifra]));
    assert.equal(verifica(sc, st({ scelte: tutte })).giuste, sc.casi.length);
    const v0 = verifica(sc, st({ scelte: {} }));
    assert.equal(v0.giuste, 0);
    assert.ok(v0.righe.every((r) => r.esito === "vuoto"));
    for (const x of ["maggiore", "minore", "correzione"]) {
      const v = verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, x])) }));
      assert.ok(v.giuste <= 2, `sempre «${x}» fa ${v.giuste} punti`);
    }
    const seq = sc.casi.map((c) => c.cifra);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `sequenza ciclica di periodo ${p}`);
    assert.ok(verifica(sc, st({ scelte: { k1: "maggiore" } })).sintesi.startsWith("1 "), "plurale: 1 giusta");
    assert.ok(!/\b1 giuste\b|\b1 rights\b/.test(verifica(sc, st({ scelte: { k1: "maggiore" } })).sintesi));
  });

  prova(`[${lingua}] ricettario_firmato: il «Prova tu» non anticipa l'esito`, () => {
    const brevi = Object.entries(sc.testi).filter(([k]) => k.startsWith("breve_")).map(([, v]) => v.split(/[:.]/)[0].trim().toLowerCase());
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      const p = seg.prova.toLowerCase();
      for (const b of brevi) if (b.length > 8 && !b.includes("{")) assert.ok(!p.includes(b), `${seg.id}: la prova contiene «${b}»`);
      assert.ok(/\b[1-4]\b/.test(seg.prova), `${seg.id}: la prova cita le finestre per numero`);
    }
  });

  prova(`[${lingua}] ricettario_firmato: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.etichette); raccogli(sc.casi); raccogli(sc.modifiche);
    for (const t of testi) assert.ok(t.trim().length > 0, "testo vuoto");
    for (const seg of L.segmenti) for (const g of ["chiave", "dati", "notte", "partenza", "segui"]) {
      const e = esito(sc, seg.stato_animazione, g);
      for (const t of [e.testo, e.breve]) assert.ok(t && !/\{\w+\}|undefined|NaN|null/.test(t), t);
    }
    for (const id of [...sc.modifiche_impronta, ...sc.modifiche_versione]) for (const passo of ["impronta", "versione"]) {
      const e = esito(sc, st({ passo, modifica: id }), "modifica");
      assert.ok(!/\{\w+\}|undefined|NaN|null/.test(e.testo + e.breve), e.testo);
    }
  });

  prova(`[${lingua}] ricettario_firmato: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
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
    // etichetta del barattolo e suo valore piu' lungo non si toccano
    const Lm = limiti();
    for (const b of sc.barattoli) assert.ok(FORMATI.unico.vasi.etichetta_x + kit.larghezzaStimata(b.nome, 15, { grassetto: true }) + 6 <= FORMATI.unico.vasi.valore_x, b.nome);
    assert.ok(riquadroCifra(2).x + riquadroCifra(2).w <= FORMATI.unico.carta.x + FORMATI.unico.carta.w - 8);
    assert.ok(kit.larghezzaStimata("x".repeat(sc.caratteri_impronta), 14, { mono: true }) <= Lm.hex.max, "impronta breve troppo larga");
    assert.ok(riquadroChipFuori(1).y + riquadroChipFuori(1).h <= FORMATI.unico.fuori.y + FORMATI.unico.fuori.h - 4);
  });

  prova(`[${lingua}] ricettario_firmato: testi dinamici (valori, risposte, banda, targhetta) stanno al loro posto`, () => {
    const Lm = limiti();
    const ricette = [null, ...sc.modifiche.map((m) => m.id)].map((id) => ricettaCon(sc, id));
    for (const r of ricette) for (const nome of [sc.ricetta.modello, sc.modello_alias]) {
      for (const [k, v] of Object.entries(valoriBarattoli(sc, r, nome))) assert.ok(kit.larghezzaStimata(v, Lm.valore.px, { mono: true }) <= Lm.valore.max, `${k}: «${v}»`);
    }
    for (const t of Object.values(sc.risposte)) assert.ok(kit.aCapoPx(t, Lm.risposta.px, Lm.risposta.max).length <= Lm.risposta.righe, `risposta: «${t}»`);
    const pieni = { impronta: "abcdef123456", versione: "2.0.0", cifra: sc.etichette.cifra_correzione, modifica: sc.modifiche[0].nome, n: 5, testo: "", giuste: 4, totali: 5, perche: "" };
    const banda = [...Object.entries(sc.testi).filter(([k]) => k.startsWith("breve_")).map(([, v]) => kit.riempi(v, pieni)),
      ...Object.entries(sc.etichette).filter(([k]) => k.startsWith("banda_")).map(([, v]) => v), kit.riempi(sc.testi.banda_applico, pieni),
      ...sc.modifiche.map((m) => kit.riempi(sc.testi.banda_applico, { modifica: m.nome })),
      ...sc.casi.map((c, i) => kit.riempi(sc.testi.caso, { n: i + 1, testo: c.testo })), sc.testi.ver_tutto_giusto, kit.riempi(sc.testi.ver_punteggio, pieni)];
    for (const t of banda) assert.ok(kit.aCapoPx(t, Lm.banda.px, Lm.banda.max, { grassetto: true }).length <= Lm.banda.righe, `banda: «${t}»`);
    assert.ok(kit.larghezzaStimata("v10.10.10", 14, { mono: true }) <= Lm.targhetta.max);
    const tg = riquadroTarghetta();
    assert.ok(tg.y + tg.h <= FORMATI.unico.risposta.y + FORMATI.unico.risposta.h);
    for (let i = 0; i < sc.barattoli.length; i++) assert.ok(riquadroVaso(i).y + riquadroVaso(i).h <= FORMATI.unico.sigillo.y_etichetta - 16, `vaso ${i} tocca il sigillo`);
  });

  prova(`[${lingua}] ricettario_firmato: i tracciati restano nella scena e i colori sono ruoli della palette`, () => {
    const t = tracciati();
    for (const segs of [t.lead, t.fuori(0), t.fuori(1), t.aggiornamento]) {
      const tr = kit.tracciato(segs);
      for (let k = 0; k <= 40; k++) { const p = tr.punto(k / 40); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h, "fuori scena"); }
    }
    for (const b of sc.barattoli) assert.ok(kit.PALETTE[b.colore], b.colore);
  });  prova(`[${lingua}] ricettario_firmato: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 13 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("ricettario_firmato.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const grezza = leggi("ricettario_firmato.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
