// Prove della lezione P2.1 "Le istruzioni di sistema" riscritta con il kit (logica pura e geometria, entrambe le lingue).
// Il comportamento nel DOM (ogni passo, ogni comando) lo provano tests_js/misura_testi.mjs (DOM simulato) e le foto su
// Chrome vero del cantiere.
import { numeroGenerazioni, componi, sposta, testoBlocco, statoCaso, verifica, difettoPrincipale, statoTessera, geometriaEtichette, riquadroEtichetta, riquadroRiga, riquadroTessera, limiti, FORMATI, segmentiCavo, segmentiPenna, segmentiFilo, segmentiBusta, altezzaBarra, lettera } from "../../webapp/animazioni/costruttore_istruzioni.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "costruttore_istruzioni: le prove richiedono il kit nel contesto");
  const grezza = leggi("costruttore_istruzioni.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const ids = sc.blocchi.map((b) => b.id);
  const base = { ...L.segmenti[0].stato_animazione };
  const tutti = Object.fromEntries(ids.map((id) => [id, true]));
  const st = (d = {}) => ({ ...base, attivi: { ...tutti }, ordine: ids.slice(), ...d });
  const senza = (id, d = {}) => st({ attivi: { ...tutti, [id]: false }, ...d });
  const VB = FORMATI.unico.vb;
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  // tutte le combinazioni dei comandi: 64 combinazioni di blocchi x 3 testi dei vincoli x 2 lead x 2 ordini
  const combinazioni = [];
  for (let m = 0; m < 64; m++) for (const v of ["chiaro", "ambiguo", "contraddittorio"]) for (const lead of sc.lead.map((x) => x.id)) for (const ordine of [ids.slice(), sposta(ids, "vincoli", ids.length - 1)]) {
    combinazioni.push(st({ attivi: Object.fromEntries(ids.map((id, i) => [id, !!(m & (1 << i))])), vincoli_testo: v, lead, ordine }));
  }
  const parole = (s) => s.narrazione.join(" ").split(/\s+/).length + (s.prova ? s.prova.split(/\s+/).length : 0);

  prova(`[${lingua}] costruttore_istruzioni: passi numerati con «Prova tu», stesse chiavi, riassunto in 3 frasi, <= 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca il «Prova tu»`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
    const passi = L.segmenti.slice(0, -1);
    assert.ok(passi.length >= 5 && passi.length <= 6, `${passi.length} passi`);
    assert.equal(passi.at(-1).id, "decidi");
    const n = L.segmenti.reduce((t, s) => t + parole(s), 0);
    assert.ok(n <= 500, `${n} parole`);
    // gli aiuti delle domande del Livello 1 puntano ai passi «vincoli» ed «esempi»
    for (const id of ["vincoli", "esempi"]) assert.ok(L.segmenti.some((s) => s.id === id), id);
  });

  prova(`[${lingua}] costruttore_istruzioni: ogni passo mostra in 3 solo comandi noti, e il comando che il «Prova tu» chiede c'è`, () => {
    const gruppi = ["blocchi", "ordine", "testo", "lead", "genera", "decidi"];
    for (const seg of L.segmenti.slice(0, -1)) {
      const c = seg.stato_animazione.comandi;
      assert.ok(c.length > 0 && c.every((g) => gruppi.includes(g)), seg.id);
      assert.ok(/\b[1-4]\b/.test(seg.prova), `${seg.id}: il «Prova tu» non cita le finestre per numero`);
    }
    const c = (id) => L.segmenti.find((s) => s.id === id).stato_animazione.comandi;
    assert.ok(c("esempi").includes("genera") && c("ambiguo").includes("genera") && c("ambiguo").includes("ordine") && c("ambiguo").includes("testo"));
    assert.ok(c("dubbio").includes("lead") && c("decidi").includes("decidi"));
    assert.deepEqual(L.segmenti.at(-1).stato_animazione.comandi, []);
  });

  prova(`[${lingua}] costruttore_istruzioni: stato iniziale coerente (generazioni in attesa, nessuna scelta, istruzioni del passo)`, () => {
    for (const seg of L.segmenti) {
      const s = seg.stato_animazione;
      assert.equal(s.generato, false, `${seg.id}: le generazioni partono solo con «Genera 5 volte»`);
      assert.equal(s.verificato, false);
      assert.deepEqual(s.scelte, {});
    }
    const seg = (id) => L.segmenti.find((s) => s.id === id).stato_animazione;
    assert.equal(seg("vincoli").attivi.vincoli, false);
    assert.equal(seg("dubbio").attivi.dubbio, false);
    assert.equal(seg("dubbio").lead, "senza_nome");
    assert.equal(seg("esempi").attivi.esempi, false);
    assert.equal(seg("ambiguo").vincoli_testo, "ambiguo");
    assert.ok(Object.values(seg("sei_blocchi").attivi).every(Boolean));
    assert.ok(pulito(E.in_attesa) && pulito(E.generazioni_attesa) && pulito(E.verifica_attesa));
  });

  prova(`[${lingua}] costruttore_istruzioni: ogni blocco spento produce il suo difetto, e il filo parte dal blocco giusto`, () => {
    assert.deepEqual(componi(sc, st(), 0).difetti, []);
    assert.ok(componi(sc, st(), 0).parole <= sc.parametri.limite_parole);
    const sconto = componi(sc, senza("vincoli"), 0);
    assert.ok(sconto.difetti.includes("sconto") && sconto.righe.some((x) => x.difetto === "sconto"));
    const formato = componi(sc, senza("formato"), 0);
    assert.ok(formato.difetti.includes("formato") && !formato.righe.some((x) => x.tipo === "oggetto" || x.tipo === "firma"));
    assert.equal(formato.righe.filter((x) => x.tipo === "mancante").length, 2);
    assert.ok(componi(sc, senza("ruolo"), 0).difetti.includes("tono"));
    const obiettivo = componi(sc, senza("obiettivo"), 0);
    assert.ok(obiettivo.difetti.includes("senza_cta") && !obiettivo.righe.some((x) => x.chiave === "cta"));
    const segnaposto = componi(sc, senza("dubbio", { lead: "senza_nome" }), 0);
    assert.ok(segnaposto.difetti.includes("segnaposto") && /\[/.test(segnaposto.righe.find((x) => x.tipo === "saluto").breve));
    const neutro = componi(sc, st({ lead: "senza_nome" }), 0);
    assert.ok(!neutro.difetti.includes("segnaposto") && neutro.righe.some((x) => x.tipo === "nota"));
    assert.deepEqual(componi(sc, senza("dubbio"), 0).difetti, [], "con il nome presente il blocco dubbio non serve");
    for (const d of sc.difetti) assert.ok(ids.includes(sc.blocco_del_difetto[d.id]), `difetto ${d.id} senza blocco`);
    for (const id of ids.filter((x) => x !== "esempi" && x !== "dubbio")) assert.equal(sc.blocco_del_difetto[difettoPrincipale(sc, id)], id);
    // tessere: spento, chiaro/ambiguo, vince/perde
    assert.equal(statoTessera(sc, senza("ruolo"), "ruolo", componi(sc, senza("ruolo"), 0)).ruolo, "neutro");
    const amb = st({ vincoli_testo: "ambiguo" });
    assert.equal(statoTessera(sc, amb, "vincoli", componi(sc, amb, 0)).ruolo, "avviso");
    const con = st({ vincoli_testo: "contraddittorio" });
    assert.equal(statoTessera(sc, con, "formato", componi(sc, con, 0)).testo, sc.stati_blocco.vince);
    assert.equal(statoTessera(sc, con, "vincoli", componi(sc, con, 0)).testo, sc.stati_blocco.perde);
  });

  prova(`[${lingua}] costruttore_istruzioni: generazioni (esempi, «sii breve»), contatore e lettere delle versioni`, () => {
    const con = componi(sc, st(), 0), senzaEs = componi(sc, senza("esempi"), 0);
    assert.equal(con.variabilita, 1);
    assert.ok(senzaEs.variabilita >= sc.parametri.soglia_variabilita_alta && senzaEs.variabilita > con.variabilita);
    const amb = componi(sc, st({ vincoli_testo: "ambiguo" }), 0);
    assert.ok(amb.difetti.includes("ambiguo") && amb.variabilita >= sc.parametri.soglia_variabilita_alta);
    const l = amb.generazioni.map((g) => g.parole);
    assert.ok(Math.max(...l) - Math.min(...l) > 100);
    for (const s of combinazioni) {
      const c = componi(sc, s, 0);
      assert.equal(c.generazioni.length, 5);
      assert.equal(c.generazioni[0].versione, 0, "la prima generazione è sempre la versione A");
      assert.equal(new Set(c.generazioni.map((g) => g.versione)).size, c.variabilita);
      for (const g of c.generazioni) { const hb = altezzaBarra(sc, g.parole); assert.ok(hb >= 4 && hb <= FORMATI.unico.gen.hmax); }
    }
    assert.equal(lettera(0), "A");
  });

  prova(`[${lingua}] costruttore_istruzioni: «Genera 5 volte» ripetuto dà barre diverse (serie già scritte che ruotano), sempre coerenti con la narrazione`, () => {
    const P = sc.parametri;
    const nSerie = P.serie_lunghezze_ambiguo.length;
    assert.ok(nSerie >= 4, `servono almeno 4 serie, ce ne sono ${nSerie}`);
    for (const k of ["serie_scarti_piccoli", "serie_scarti_grandi"]) assert.equal(P[k].length, nSerie, k);
    const lung = (c) => c.generazioni.map((g) => g.parole).join();
    for (let g = 0; g < nSerie * 2; g++) {
      // chiaro + esempi: lunghezze vicine, una sola versione; ambiguo: lunghezze molto diverse; senza esempi: tante versioni
      const con = componi(sc, st(), g);
      assert.equal(con.variabilita, 1, `giro ${g}: con istruzioni chiare ed esempi resta una versione`);
      const lc = con.generazioni.map((x) => x.parole);
      assert.ok(Math.max(...lc) - Math.min(...lc) <= P.passo_lunghezza, `giro ${g}: con l'istruzione chiara le lunghezze cambiano poco`);
      const amb = componi(sc, st({ vincoli_testo: "ambiguo" }), g);
      const la = amb.generazioni.map((x) => x.parole);
      assert.ok(Math.max(...la) - Math.min(...la) > 100 && amb.variabilita >= P.soglia_variabilita_alta, `giro ${g}: con l'istruzione ambigua le lunghezze cambiano molto`);
      assert.ok(componi(sc, senza("esempi"), g).variabilita >= P.soglia_variabilita_alta, `giro ${g}: senza esempi`);
      // due pressioni consecutive: barre diverse in ogni combinazione di comandi
      for (const s of combinazioni) {
        const c = componi(sc, s, g);
        const d = componi(sc, s, g + 1);
        // due pressioni di fila: almeno 3 dei 5 numeri mostrati sulle barre cambiano
        const diversi = c.generazioni.filter((x, i) => x.parole !== d.generazioni[i].parole).length;
        assert.ok(diversi >= 3, `giro ${g}→${g + 1}: solo ${diversi} numeri cambiano`);
        assert.equal(c.generazioni[0].versione, 0);
        for (const x of c.generazioni) { const hb = altezzaBarra(sc, x.parole); assert.ok(hb >= 4 && hb <= FORMATI.unico.gen.hmax); }
      }
    }
    // dove la narrazione dice che le email variano (istruzione ambigua, niente esempi) a ogni pressione si vede subito:
    // lunghezze diverse di decine di parole, lettere in un'altra sequenza, contatore delle versioni diverso
    for (const caso of [st({ vincoli_testo: "ambiguo" }), senza("esempi")]) for (let g = 0; g < nSerie; g++) {
      const a = componi(sc, caso, g), b = componi(sc, caso, g + 1);
      const lettereDi = (c) => c.generazioni.map((x) => x.versione).join();
      assert.notEqual(a.variabilita, b.variabilita, `giro ${g}: stesso contatore delle versioni`);
      assert.notEqual(lettereDi(a), lettereDi(b), `giro ${g}: stessa sequenza di lettere`);
      assert.ok(a.generazioni.filter((x, i) => Math.abs(x.parole - b.generazioni[i].parole) >= 10).length >= 3, `giro ${g}: differenze troppo piccole`);
      const alto = (c) => c.generazioni.map((x) => x.parole).indexOf(Math.max(...c.generazioni.map((x) => x.parole)));
      assert.notEqual(alto(a), alto(b), `giro ${g}: la barra più alta resta allo stesso posto`);
    }
    assert.ok(pulito(kit.riempi(E.giro_generazione, { n: 2 })) && pulito(kit.riempi(E.barra_etichetta, { lettera: "A", parole: 45 })));
    assert.throws(() => componi(sc, st(), -1));
    assert.throws(() => componi(sc, st()));
  });

  prova(`[${lingua}] costruttore_istruzioni: l'ordine conta SOLO con istruzioni in contrasto; determinismo`, () => {
    const giu = sposta(ids, "formato", 0);
    for (const v of ["chiaro", "ambiguo"]) {
      assert.deepEqual(componi(sc, st({ vincoli_testo: v }), 0), componi(sc, st({ vincoli_testo: v, ordine: giu }), 0), `con «${v}» l'ordine non deve cambiare nulla`);
      assert.deepEqual(componi(sc, senza("esempi", { vincoli_testo: v }), 0), componi(sc, senza("esempi", { vincoli_testo: v, ordine: giu }), 0));
    }
    const a = componi(sc, st({ vincoli_testo: "contraddittorio" }), 0);
    const b = componi(sc, st({ vincoli_testo: "contraddittorio", ordine: sposta(ids, "vincoli", ids.length - 1) }), 0);
    assert.ok(a.conflitto && b.conflitto && a.difetti.includes("conflitto"));
    assert.equal(a.vince, "formato");
    assert.equal(b.vince, "vincoli");
    assert.ok(a.righe.length > b.righe.length && a.parole > b.parole);
    assert.notEqual(testoBlocco(sc, st({ vincoli_testo: "contraddittorio" }), "formato"), testoBlocco(sc, st(), "formato"));
    assert.deepEqual(componi(sc, st({ vincoli_testo: "ambiguo" }), 0), componi(sc, st({ vincoli_testo: "ambiguo" }), 0));
    assert.throws(() => componi(sc, st({ ordine: ["ruolo"] }), 0));
    assert.throws(() => componi(sc, st({ lead: "boh" }), 0));
    assert.throws(() => componi(sc, st({ vincoli_testo: "boh" }), 0));
  });

  prova(`[${lingua}] costruttore_istruzioni: Decidi tu coerente con le riscritture e senza sequenze indovinabili`, () => {
    const giuste = Object.fromEntries(sc.casi.map((c) => [c.id, c.manca]));
    const v = verifica(sc, st({ scelte: giuste }), 0);
    assert.equal(v.giuste, sc.casi.length);
    assert.ok(v.righe.every((r) => r.riparata), "con il blocco giusto ogni email torna senza difetti");
    assert.equal(v.sintesi, E.tutto_giusto);
    assert.equal(verifica(sc, st({ scelte: {} }), 0).giuste, 0);
    // ogni caso, prima della scelta, mostra un difetto visibile nell'email
    for (const c of sc.casi) assert.ok(componi(sc, statoCaso(sc, base, c.id, null), 0).righe.some((r) => r.difetto), c.id);
    // risposta costante: al massimo 1 punto; scelta sbagliata = email non riparata
    for (const id of ids) {
      const r = verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, id])) }), 0);
      assert.ok(r.giuste <= 1, `sempre «${id}»: ${r.giuste}`);
      for (const x of r.righe) assert.equal(x.riparata, x.esito === "giusto", `${x.id} con ${id}`);
    }
    // ordine dell'elenco (i-esima opzione per l'i-esima email, anche al contrario) e cicli: nessun punto facile
    // (con 5 email e 6 blocchi nessuna disposizione azzera tutti gli scarti: l'elenco letto in ordine fa al massimo 1
    // punto, ogni altro scarto al massimo 2 su 5)
    for (const lista of [ids, ids.slice().reverse()]) for (let sp = 0; sp < ids.length; sp++) {
      const r = verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c, i) => [c.id, lista[(i + sp) % lista.length]])) }), 0);
      assert.ok(r.giuste <= (sp === 0 ? 1 : 2), `elenco con scarto ${sp}: ${r.giuste}`);
    }
    const seq = sc.casi.map((c) => c.manca);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    assert.ok(verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].manca } }), 0).sintesi.startsWith("1 "));
    for (const r of v.righe) assert.ok(pulito(r.testo), r.testo);
    for (const r of verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, "esempi"])) }), 0).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] costruttore_istruzioni: testi completi e «Prova tu» che non anticipano l'esito`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(E); raccogli(sc.frasi_brevi); raccogli(sc.stati_blocco); raccogli(sc.difetti);
    for (const t of testi) assert.ok(t.trim().length > 0);
    for (const s of combinazioni) {
      const c = componi(sc, s, 0);
      for (const r of c.righe) assert.ok(pulito(r.testo) && pulito(r.breve), r.chiave);
      for (const x of c.spiegazioni) assert.ok(pulito(x.testo), x.id);
    }
    for (const seg of L.segmenti.filter((x) => x.prova)) assert.ok(!/sparisce|disappears|30%|scompare|vanishes|riparat|repaired/.test(seg.prova.toLowerCase()), `${seg.id}: la prova anticipa l'esito`);
    assert.ok(L.segmenti.some((s) => /illustrativ|illustrative/.test(s.narrazione.join(" "))), "lunghezze dichiarate illustrative");
  });

  prova(`[${lingua}] costruttore_istruzioni: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const Lm = limiti();
    for (const s of combinazioni) {
      const et = geometriaEtichette(sc, kit, s, 0);
      const c = componi(sc, s, 0);
      assert.ok(c.righe.length <= FORMATI.unico.email.righe_max, `${c.righe.length} righe`);
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
        assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori dalla scena`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - (e.riga ? 30 : e.id.startsWith("stato") ? 22 : e.id.startsWith("tessera") ? 8 : 4) && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        const a = riq[i].b, d = riq[j].b;
        assert.ok(!(a.x0 < d.x1 && d.x0 < a.x1 && a.y0 < d.y1 && d.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
    }
    for (const t of [E.versioni, E.versioni_1, E.su_cinque, E.in_attesa]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= Lm.contatore.max, t);
    for (const t of [E.nota_giusto, E.nota_sbagliato]) assert.equal(kit.aCapoPx(t, 14, Lm.nota.max, { grassetto: true }).length, 1, t);
    for (const t of [E.tutto_giusto, kit.riempi(E.punteggio, { giuste: 4, totali: 5 }), kit.riempi(E.punteggio_1, { totali: 5 })]) assert.ok(kit.aCapoPx(t, 14, Lm.sintesi.max, { grassetto: true }).length <= Lm.sintesi.righe, t);
    const ultima = riquadroRiga(FORMATI.unico.email.righe_max - 1);
    assert.ok(ultima.y1 <= FORMATI.unico.email.y + FORMATI.unico.email.h - 2, "l'ultima riga esce dalla card dell'email");
    assert.ok(riquadroTessera(5).y1 < FORMATI.unico.lead.y, "le tessere toccano la scheda del lead");
    assert.ok(FORMATI.unico.lead.y + FORMATI.unico.lead.h < FORMATI.unico.gen.base - FORMATI.unico.gen.hmax - 20 + 30, "lead e generazioni");
    // il numero del contatore non tocca il testo accanto
    assert.ok(FORMATI.unico.contatore.x + kit.larghezzaStimata("5", 28, { grassetto: true }) + 6 <= FORMATI.unico.contatore.testo_x);
  });

  prova(`[${lingua}] costruttore_istruzioni: cavi, penna, fili e buste restano nella scena`, () => {
    const dentro = (segs) => { const tr = kit.tracciato(segs); for (let k = 0; k <= 30; k++) { const p = tr.punto(k / 30); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); } };
    for (let i = 0; i < 6; i++) dentro(segmentiCavo(i));
    for (let k = 0; k < FORMATI.unico.email.righe_max; k++) dentro(segmentiPenna(k));
    for (let i = 0; i < 6; i++) for (let k = 0; k < FORMATI.unico.email.righe_max; k++) dentro(segmentiFilo(i, k));
    for (let g = 0; g < 5; g++) dentro(segmentiBusta(g));
  });

  prova(`[${lingua}] costruttore_istruzioni: ogni «Prova tu» dice dove agire (numero e nome della finestra)`, () => {
    const nome = /(finestra|window) [1-4] \((Leggi|Guarda|Prova|Risultati|Read|Watch|Try|Results)\)/;
    for (const s of L.segmenti.filter((x) => x.prova)) assert.ok(nome.test(s.prova), `${s.id}: il «Prova tu» non nomina la finestra (es. «finestra 3 (Prova)»)`);
  });

  prova(`[${lingua}] costruttore_istruzioni: numero delle generazioni dallo scenario (barre, serie, varianti e testi coerenti)`, () => {
    const n = numeroGenerazioni(sc);
    const P = sc.parametri;
    for (const k of ["varianti_con_esempi", "schema_conflitto"]) assert.equal(P[k].length, n, k);
    for (const k of ["serie_varianti_ambiguo", "serie_varianti_senza_esempi"]) for (const v of P[k]) assert.equal(v.length, n, k);
    for (const k of ["serie_lunghezze_ambiguo", "serie_scarti_piccoli", "serie_scarti_grandi"]) for (const v of P[k]) assert.equal(v.length, n, k);
    assert.equal(componi(sc, st(), 0).generazioni.length, n);
    assert.ok(E.genera.includes(String(n)) && E.generazioni.includes(String(n)), "i testi dicono lo stesso numero di generazioni");
    assert.ok(FORMATI.unico.gen.x0 + (n - 1) * FORMATI.unico.gen.passo + FORMATI.unico.gen.w <= VB.w - 2, "le barre stanno nella scena");
    assert.throws(() => numeroGenerazioni({ ...sc, parametri: { ...P, generazioni: undefined } }), /generazioni/);
    assert.throws(() => componi({ ...sc, parametri: { ...P, generazioni: n + 1 } }, st(), 0), /varianti/);
  });
}
