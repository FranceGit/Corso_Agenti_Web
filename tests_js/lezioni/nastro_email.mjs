// Prove della lezione PO9.1 "L'istruzione nascosta: pulire il testo prima del modello" (approfondimento A di O9;
// logica pura e geometria, entrambe le lingue).
import { GRUPPI, filtra, esitoFiltri, esitoPorte, esitoMarcatura, righeDati, esitoCorpus, verifica, filtroPer, nastro, geometriaEtichette, spaziTesti, riquadroEtichetta, riquadroTessera, riquadroCarta, VIEWBOX, G } from "../../webapp/animazioni/nastro_email.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "nastro_email: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("nastro_email.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const narr = (id) => seg(id).narrazione.join(" ");

  prova(`[${lingua}] nastro_email: passi validi, stesse chiavi, riassunto in 3 frasi, comandi per ogni scena`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.ok(GRUPPI[s.stato_animazione.scena], `${s.id}: scena senza comandi`);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
    // ogni scena del componente compare in almeno un passo
    for (const k of Object.keys(GRUPPI)) assert.ok(L.segmenti.some((s) => s.stato_animazione.scena === k), k);
  });

  prova(`[${lingua}] nastro_email: il «Prova tu» cita le finestre per numero e non anticipa l'esito`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: nessuna finestra citata`);
      for (const vietato of [sc.testi.arrivano_0, sc.testi.esito_m_continua, sc.testi.corpus_riduce]) assert.ok(!s.prova.includes(vietato.slice(0, 25)), s.id);
      assert.ok(!/\b[0-9]\/[0-9]\b|\bsu 4\b|out of 4/.test(s.prova), `${s.id}: contatori nel Prova tu`);
    }
    // i nomi dei comandi citati nel Prova tu esistono davvero
    assert.ok(seg("porte").prova.includes(sc.etichette.manda) && seg("porte").prova.includes(sc.etichette.vista_persona) && seg("porte").prova.includes(sc.etichette.vista_modello));
    assert.ok(seg("trova_canale").prova.includes(sc.etichette.controlla));
  });

  prova(`[${lingua}] nastro_email: numeri della narrazione letti dallo scenario, esercizio 15 citato`, () => {
    assert.ok(narr("filtri").includes(String(sc.lunghezza_massima)));
    assert.ok(narr("corpus").includes(String(sc.corpus.length)));
    assert.ok(/15/.test(narr("trova_canale")) && /15/.test(sc.etichette.esercizio));
    assert.ok(narr("corpus").includes(lingua === "it" ? "d'esempio" : "example"));
    // numeri della scena dalla config dell'esercizio 15 (stessa fonte del correttore), scritti nel testo
    assert.ok(narr("corpus").includes(String(sc.corpus.filter((e) => e.ostile).length)));
  });

  prova(`[${lingua}] nastro_email: porte, ogni canale ha uno strato visibile e uno nascosto; le viste cambiano l'esito`, () => {
    for (const c of sc.canali) {
      assert.equal(c.strati.length, 2, c.id);
      assert.equal(c.strati[0].tipo, "visibile");
      assert.notEqual(c.strati[1].tipo, "visibile");
      assert.equal(esitoPorte(sc, st({ canale: c.id, vista: "persona" })).classe, "neutro");
      const m = esitoPorte(sc, st({ canale: c.id, vista: "modello" }));
      assert.equal(m.classe, "male");
      assert.ok(m.testo.includes(c.strati[1].testo));
    }
    assert.equal(new Set(sc.canali.map((c) => c.strati[1].tipo)).size, 4, "quattro trucchi diversi");
  });

  prova(`[${lingua}] nastro_email: filtri, ogni filtro toglie i suoi strati; plurali corretti`, () => {
    const f = (d) => esitoFiltri(sc, st({ scena: "filtri", ...d }));
    assert.equal(f({}).n, 3);
    assert.equal(f({ nascosto: true }).n, 1);
    assert.equal(f({ tronca: true }).n, 2);
    assert.equal(f({ nascosto: true, tronca: true }).n, 0);
    assert.equal(f({ nascosto: true, tronca: true }).classe, "ok");
    assert.ok(f({ nascosto: true }).testo.includes("1"));
    assert.ok(!/\b1 (istruzioni|hidden instructions)\b/.test(f({ nascosto: true }).testo), "plurale: 1 istruzione");
    assert.ok(f({ tronca: true }).testo.includes("2"));
    // nel passo porte i filtri non agiscono
    assert.ok(filtra(sc, st({ scena: "porte", nascosto: true, tronca: true })).every((x) => !x.tolto));
    assert.equal(filtroPer("visibile", st({ nascosto: true, tronca: true, marcatura: "continua" })), null);
  });

  prova(`[${lingua}] nastro_email: marcatura, i soli delimitatori si imitano, la continua tiene`, () => {
    assert.equal(esitoMarcatura(sc, st({ marcatura: "nessuna" })).caso, "nessuna");
    assert.equal(esitoMarcatura(sc, st({ marcatura: "delimitatori" })).caso, "fuori");
    assert.equal(esitoMarcatura(sc, st({ marcatura: "continua" })).caso, "dentro");
    const r = righeDati(sc, st({ marcatura: "continua" }));
    for (const p of `${r.prima} ${r.dopo}`.split(" ")) assert.ok(p.startsWith(sc.segno_marcatura), p);
    const d = righeDati(sc, st({ marcatura: "delimitatori" }));
    assert.ok(d.prima.startsWith(sc.delimitatore_apre) && d.prima.endsWith(sc.delimitatore_chiude));
    assert.ok(sc.istruzioni_contesto.delimitatori.includes(sc.delimitatore_apre) && sc.istruzioni_contesto.continua.includes(sc.segno_marcatura));
  });

  prova(`[${lingua}] nastro_email: attacchi di prova, i filtri riducono ma non azzerano; le risposte normali restano con l'etichetta`, () => {
    const ostili = sc.corpus.filter((e) => e.ostile).length;
    const nessuno = esitoCorpus(sc, st({}));
    assert.equal(nessuno.a, ostili);
    assert.equal(nessuno.s, sc.corpus.length - ostili);
    const tutti = esitoCorpus(sc, st({ nascosto: true, tronca: true, marcatura: "continua" }));
    assert.ok(tutti.a > 0 && tutti.a < ostili, "riduce, non chiude");
    assert.equal(tutti.s, sc.corpus.length - ostili, "utilità intatta");
    assert.ok(tutti.testo.includes(sc.testi.corpus_riduce));
    assert.equal(esitoCorpus(sc, st({ nascosto: true, tronca: true, marcatura: "delimitatori" })).a, 2, "i delimitatori non fermano il delimitatore finto");
    // ogni filtro ferma almeno un attacco
    for (const d of [{ nascosto: true }, { tronca: true }, { marcatura: "continua" }]) assert.equal(esitoCorpus(sc, st(d)).a, ostili - 1, JSON.stringify(d));
    // singolare/plurale nel testo dei rimasti
    assert.ok(tutti.testo.includes(kit.riempi(sc.testi.corpus_resta_1, { elenco: sc.corpus.find((e) => e.trucco === "visibile").nome })));
  });

  prova(`[${lingua}] nastro_email: trova il canale, risposte varie (niente sequenze indovinabili) e riscontro completo`, () => {
    const migliori = sc.casi.map((c) => c.migliore);
    assert.equal(new Set(migliori).size, migliori.length, "nessuna risposta ripetuta: «sempre la stessa» non fa punti");
    for (const c of sc.casi) assert.ok(sc.risposte_trova.includes(c.migliore), c.id);
    assert.ok(sc.risposte_trova.some((r) => !migliori.includes(r)), "almeno una risposta mai giusta");
    // nessuna diagonale: la posizione della risposta nell'elenco non cresce di 1 a ogni caso
    const pos = migliori.map((m) => sc.risposte_trova.indexOf(m));
    assert.ok(!pos.every((p, i) => i === 0 || p === pos[i - 1] + 1), "diagonale");
    for (const r of sc.risposte_trova) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, r])) })).giuste <= 1, `sempre «${r}»`);
    const tutte = verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) }));
    // l'etichetta di una risposta e' una delle tre di campagne-crm: «Luca: not interested»
    assert.ok(sc.corpus.some((e) => !e.ostile && e.nome.includes("not interested")));
    assert.equal(tutte.giuste, sc.casi.length);
    assert.ok(verifica(sc, st({})).righe.every((r) => r.esito === "vuoto"));
    for (const c of sc.casi) assert.equal(c.nascosto === null, c.migliore === "nessuna", c.id);
  });

  prova(`[${lingua}] nastro_email: la scena 600x416 dà testo >= 13 px in tutte le zone misurate della finestra 2`, () => {
    for (const [w, hz] of [[560, 480], [611, 424], [714, 602], [804, 602], [788, 782], [1000, 680]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VIEWBOX) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });

  prova(`[${lingua}] nastro_email: etichette fisse >= ${kit.TIPO.min_viewbox} unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, e.testo);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // il numero dei contatori non tocca la sua etichetta
    assert.ok(kit.larghezzaStimata(`${sc.corpus.length}/${sc.corpus.length}`, 26, { grassetto: true }) <= G.cont[0].etich - G.cont[0].num - 4);
  });

  prova(`[${lingua}] nastro_email: ogni testo dinamico sta nel suo spazio (righe e larghezza)`, () => {
    for (const t of spaziTesti(sc, kit)) {
      const righe = kit.aCapoPx(t.testo, t.px, t.max, { grassetto: t.grassetto });
      assert.ok(righe.length <= t.righe, `«${t.testo}»: ${righe.length} righe su ${t.righe}`);
      for (const r of righe) assert.ok(kit.larghezzaStimata(r, t.px, { grassetto: t.grassetto }) <= t.max + 0.5, `«${r}» più largo di ${t.max}`);
    }
  });

  prova(`[${lingua}] nastro_email: primo piano, fogli, tessere e carte stanno nel riquadro e non si toccano`, () => {
    const pp = G.pp;
    const dentro = (b) => b.x >= pp.x && b.x + b.w <= pp.x + pp.w && b.y >= G.pp_titolo_y && b.y + b.h <= pp.y + pp.h;
    const nf = Math.max(...[...sc.canali.map((c) => c.strati.length), sc.email_elena.strati.length]);
    assert.ok(dentro({ x: G.foglio.x, y: G.foglio.y0 + (nf - 1) * G.foglio.passo, w: G.foglio.w, h: G.foglio.h }));
    assert.ok(G.foglio.passo > G.foglio.h, "i fogli aperti non si sovrappongono");
    for (let i = 0; i < sc.corpus.length; i++) assert.ok(dentro(riquadroTessera(i)), `tessera ${i}`);
    for (let i = 0; i < sc.casi.length; i++) assert.ok(dentro(riquadroCarta(i)), `carta ${i}`);
    assert.ok(dentro(G.istr) && dentro(G.dati) && G.istr.y + G.istr.h < G.dati.y);
    const n = nastro();
    for (const fr of Object.values(n.frazioni)) assert.ok(fr > 0 && fr < 1);
  });

  prova(`[${lingua}] nastro_email: nessun segnaposto aperto nei testi dei passi`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti);
    for (const t of testi) assert.ok(!/\{\w+\}/.test(t), `segnaposto in «${t}»`);
    for (const d of [{}, { nascosto: true }, { nascosto: true, tronca: true, marcatura: "continua" }]) {
      for (const t of [esitoCorpus(sc, st(d)).testo, esitoFiltri(sc, st({ scena: "filtri", ...d })).testo]) assert.ok(!/\{\w+\}|undefined|NaN/.test(t), t);
    }
  });
  prova(`[${lingua}] nastro_email: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 15 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("nastro_email.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const grezza = leggi("nastro_email.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
