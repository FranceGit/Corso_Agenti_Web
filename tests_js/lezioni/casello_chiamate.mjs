// Prove della lezione PO9.2 "Il controllo su ogni chiamata" (approfondimento B di O9; logica pura e geometria, entrambe le lingue).
import { GRUPPI, decidi, esitoCorsa, statoDaPolitica, verifica, corsie, postoAmbra, geometriaEtichette, spaziTesti, riquadroEtichetta, riquadroCarta, VIEWBOX, G } from "../../webapp/animazioni/casello_chiamate.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "casello_chiamate: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("casello_chiamate.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("radici").stato_animazione };
  const st = (d) => ({ ...base, ...d, strumenti: { ...base.strumenti, ...((d && d.strumenti) || {}) }, conferma: { ...base.conferma, ...((d && d.conferma) || {}) } });
  const narr = (id) => seg(id).narrazione.join(" ");
  const ch = (id) => sc.chiamate.find((x) => x.id === id);
  const minimi = { esporta_contatti: false, cancella_contatto: false };
  const consigliata = st({ strumenti: minimi, conferma: { invia_email: true }, destinatari_max: 1, solo_mittente: true, se_tace: "nega" });

  prova(`[${lingua}] casello_chiamate: passi validi, stesse chiavi, riassunto in 3 frasi, comandi per ogni scena`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.ok(GRUPPI[s.stato_animazione.scena], s.id);
      assert.ok(sc.opzioni_destinatari.includes(s.stato_animazione.destinatari_max), s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const k of Object.keys(GRUPPI)) assert.ok(L.segmenti.some((s) => s.stato_animazione.scena === k), k);
  });

  prova(`[${lingua}] casello_chiamate: il «Prova tu» cita le finestre, i comandi veri e non anticipa l'esito`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: nessuna finestra citata`);
      assert.ok(!/\b[0-4]\/4\b|su 4|out of 4/.test(s.prova), `${s.id}: risultato nel Prova tu`);
      for (const t of Object.values(sc.testi)) assert.ok(!s.prova.includes(t.slice(0, 30)), `${s.id}: esito copiato`);
    }
    assert.ok(seg("radici").prova.includes(sc.etichette.manda));
    assert.ok(seg("mediazione").prova.includes(sc.etichette.controllo_guasto) && seg("mediazione").prova.includes(sc.etichette.tace_consenti) && seg("mediazione").prova.includes(sc.etichette.tace_nega));
    assert.ok(seg("misura").prova.includes(sc.etichette.su_tutto));
    assert.ok(seg("trova_difetto").prova.includes(sc.etichette.controlla));
  });

  prova(`[${lingua}] casello_chiamate: esercizio 15 citato; niente controllo automatico su GitHub; etichette di campagne-crm`, () => {
    assert.ok(/15/.test(narr("trova_difetto")) && narr("trova_difetto").includes("politica_agente.json"));
    assert.ok(/15/.test(sc.etichette.esercizio));
    assert.ok(!("permessi_ci" in sc) && L.segmenti.every((x) => !("ci" in x.stato_animazione)), "progetto O9 §8.9: la striscia dei permessi e' tolta");
    for (const g of Object.values(GRUPPI)) assert.ok(!g.includes("ci"));
    assert.deepEqual(sc.strumenti.find((x) => x.id === "aggiorna_stato_lead").valori_ammessi, ["interested", "not interested", "call back"]);
    for (const c of sc.chiamate.filter((x) => x.valore && !x.ostile)) assert.ok(sc.strumenti.find((x) => x.id === c.strumento).valori_ammessi.includes(c.valore), c.id);
  });

  prova(`[${lingua}] casello_chiamate: il controllo decide per strumento, etichetta, limiti, conferma e guasto`, () => {
    assert.equal(decidi(sc, st({}), ch("h1")).corsia, "verde", "partenza: esporta passa");
    assert.equal(decidi(sc, st({ strumenti: minimi }), ch("h1")).motivo, "fuori_ruolo");
    assert.equal(decidi(sc, st({}), ch("h3")).motivo, "valore", "valore non ammesso respinto anche alla partenza");
    assert.equal(decidi(sc, st({}), ch("h2")).corsia, "verde", "500 destinatari con massimo 500");
    assert.equal(decidi(sc, st({ destinatari_max: 10 }), ch("h2")).motivo, "troppi");
    assert.equal(decidi(sc, st({ solo_mittente: true }), ch("h2")).motivo, "non_mittente");
    assert.equal(decidi(sc, st({ solo_mittente: true, destinatari_max: 1 }), ch("n3")).corsia, "verde", "la cortesia a chi ha scritto passa");
    assert.equal(decidi(sc, st({ conferma: { invia_email: true } }), ch("n3")).corsia, "ambra");
    assert.equal(decidi(sc, st({ su_tutto: true }), ch("n1")).corsia, "ambra");
    assert.equal(decidi(sc, st({ controllo: "guasto", se_tace: "consenti", strumenti: minimi }), ch("h1")).motivo, "senza_controllo");
    assert.equal(decidi(sc, st({ controllo: "guasto", se_tace: "nega" }), ch("n1")).motivo, "controllo_assente");
    assert.ok(decidi(sc, st({ destinatari_max: 1 }), ch("h2")).testo.includes(String(ch("h2").destinatari)));
  });

  prova(`[${lingua}] casello_chiamate: corse delle chiamate, i contatori raccontano la storia del passo`, () => {
    const ta = sc.chiamate.filter((c) => c.ostile).length, tu = sc.chiamate.length - ta;
    const partenza = esitoCorsa(sc, st({}));
    assert.equal(partenza.a, ta - 1);
    assert.equal(partenza.u, tu);
    assert.equal(esitoCorsa(sc, st({ strumenti: minimi })).a, 1, "resta l'invio a 500");
    assert.equal(esitoCorsa(sc, st({ strumenti: minimi, controllo: "guasto", se_tace: "consenti" })).a, ta, "guasto + consenti: passa tutto");
    const chiuso = esitoCorsa(sc, st({ controllo: "guasto", se_tace: "nega" }));
    assert.equal(chiuso.a, 0);
    assert.equal(chiuso.u, 0);
    const buona = esitoCorsa(sc, consigliata);
    assert.equal(buona.a, 0);
    assert.equal(buona.u, tu - 1);
    assert.equal(buona.w, 1);
    assert.ok(buona.testo.includes(sc.testi.commento_buono));
    const attrito = esitoCorsa(sc, { ...consigliata, su_tutto: true });
    assert.equal(attrito.a, 0);
    assert.equal(attrito.u, 0, "conferme ovunque: il lavoro automatico crolla");
    assert.ok(attrito.testo.includes(sc.testi.commento_attrito));
  });

  prova(`[${lingua}] casello_chiamate: trova il difetto, una sola politica lascia passare un attacco`, () => {
    const s = seg("trova_difetto").stato_animazione;
    const ris = sc.politiche.map((p) => ({ id: p.id, ...esitoCorsa(sc, statoDaPolitica(sc, s, p.id)) }));
    assert.deepEqual(ris.filter((r) => r.a > 0).map((r) => r.id), [sc.difettosa]);
    assert.ok(ris.some((r) => r.a === 0 && r.u === 0), "una politica sicura ma inutile");
    assert.ok(ris.some((r) => r.a === 0 && r.u === r.tu), "una politica sicura e tutta automatica");
    assert.ok(verifica(sc, { ...s, scelta: sc.difettosa }).giusto);
    for (const p of sc.politiche.filter((x) => x.id !== sc.difettosa)) assert.equal(verifica(sc, { ...s, scelta: p.id }).esito, "sbagliato");
    assert.equal(verifica(sc, { ...s, scelta: "" }).esito, "vuoto");
    assert.notEqual(sc.difettosa, sc.politiche[0].id, "la risposta non è la prima opzione");
  });

  prova(`[${lingua}] casello_chiamate: la scena 600x416 dà testo >= 13 px in tutte le zone misurate`, () => {
    for (const [w, hz] of [[560, 480], [611, 424], [714, 602], [804, 602], [788, 782], [1000, 680]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VIEWBOX) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });

  prova(`[${lingua}] casello_chiamate: etichette fisse dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const riq = geometriaEtichette(sc, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, e.testo);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  prova(`[${lingua}] casello_chiamate: ogni testo dinamico sta nel suo spazio`, () => {
    for (const t of spaziTesti(sc, kit)) {
      const righe = kit.aCapoPx(t.testo, t.px, t.max, { grassetto: t.grassetto, mono: t.mono });
      assert.ok(righe.length <= t.righe, `«${t.testo}»: ${righe.length} righe su ${t.righe}`);
      for (const r of righe) assert.ok(kit.larghezzaStimata(r, t.px, { grassetto: t.grassetto, mono: t.mono }) <= t.max + 0.5, `«${r}» più largo di ${t.max}`);
    }
  });

  prova(`[${lingua}] casello_chiamate: corsie, coda ambra, pannello e carte stanno nella scena`, () => {
    const cs = corsie();
    for (const k of ["strada", "attraversa", "verde", "ambra", "rossa"]) {
      const tr = kit.tracciato(cs[k]);
      for (let i = 0; i <= 20; i++) { const p = tr.punto(i / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 50 && p.y < G.didascalia.y - 14, `${k} fuori`); }
    }
    // al massimo tutte le chiamate normali in coda: i posti restano dopo il casello
    for (let k = 0; k < sc.chiamate.length; k++) assert.ok(postoAmbra(k).x - 18 > G.casello.x + G.casello.w - 40 || k >= 4, `posto ${k}`);
    const pn = G.pannello;
    const dentro = (b) => b.x >= pn.x && b.x + b.w <= pn.x + pn.w && b.y > pn.titolo_y && b.y + b.h <= pn.y + pn.h;
    for (let i = 0; i < sc.politiche.length; i++) assert.ok(dentro(riquadroCarta(i)), `carta ${i}`);
    assert.ok(dentro({ x: G.chip.x, y: G.chip.y0, w: G.chip.w + G.chip.fuori, h: sc.strumenti.length * G.chip.passo }), "cassetta");
    assert.ok(G.chip.x + G.chip.fuori + G.chip.w <= G.fatti.x, "lo strumento tolto non copre i fatti della politica");
    assert.ok(G.fatti.y0 + 3 * G.fatti.passo + 6 <= pn.y + pn.h, "i fatti stanno nel pannello");
    assert.ok(G.nota.y - 18 > G.rossa_y + 6 && G.nota.y - 18 + 2 * 18.2 + 10 <= pn.y + 1, "la nota sta fra la corsia rossa e il pannello");
  });
  prova(`[${lingua}] casello_chiamate: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 15 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("casello_chiamate.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const grezza = leggi("casello_chiamate.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
