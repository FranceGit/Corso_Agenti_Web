// Prove della lezione PO8.3 "Leggere tutta la traccia, confrontare ricette" (approfondimento C di O8; logica e geometria pure, entrambe le lingue).
import { passaFiltri, conteggio, esito, esitoCatena, verifica, primoRosso, plurale, riquadriChip, yElenco, barraElenco, yAlbero, barraAlbero, posto, inPila, limiti, geometriaEtichette, riquadroEtichetta, VIEWBOX, GEO } from "../../webapp/animazioni/lente_traccia.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "lente_traccia: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("lente_traccia.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const tutti = { versione: true, tempo: true, chiamate: true };
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;

  prova(`[${lingua}] lente_traccia: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      assert.ok(esito(sc, seg.stato_animazione).testo);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
      n += seg.narrazione.reduce((t, x) => t + parole(x), 0) + (seg.prova ? parole(seg.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
  });

  prova(`[${lingua}] lente_traccia: i filtri restringono fino alla traccia dell'incidente, conteggi coerenti`, () => {
    const restano = (f) => sc.tracce.filter((t) => passaFiltri(sc, f, t)).map((t) => t.id);
    assert.deepEqual(restano(tutti), [sc.traccia_incidente]);
    for (const f of sc.filtri) assert.ok(restano({ ...base.filtri, [f.id]: true }).length > 1, `un filtro solo non basta: ${f.id}`);
    // ogni combinazione ha il suo conteggio, e aggiungere un filtro non lo fa mai crescere
    const ids = sc.filtri.map((f) => f.id);
    for (let m = 0; m < 8; m++) {
      const f = Object.fromEntries(ids.map((id, i) => [id, !!(m & (1 << i))]));
      const n = conteggio(sc, f);
      assert.ok(n >= restano(f).length, `conteggio ${n} minore delle tracce mostrate`);
      for (const id of ids) if (!f[id]) assert.ok(conteggio(sc, { ...f, [id]: true }) <= n);
    }
    assert.equal(conteggio(sc, tutti), 1);
    assert.equal(esito(sc, st({ filtri: tutti })).tipo, "trovata");
    assert.equal(plurale(T, "trovate", 1), lingua === "it" ? "1 traccia trovata" : "1 trace found");
    const inc = sc.tracce.find((t) => t.id === sc.traccia_incidente);
    assert.ok(esito(sc, st({ filtri: tutti })).testo.includes(String(inc.chiamate)));
    assert.equal(inc.chiamate, sc.ripetizioni.strumento);
  });

  prova(`[${lingua}] lente_traccia: albero, lente ed eccezione; catena; confronto; conferma`, () => {
    const a = (d) => esito(sc, st({ fase: "albero", filtri: tutti, ...d }));
    assert.deepEqual([a({}).tipo, a({ lente: true }).tipo, a({ lente: true, eccezione: true }).tipo], ["lunga", "pila", "eccezione"]);
    assert.ok(a({ eccezione: true }).testo.includes(sc.lead_incidente));
    assert.equal(sc.albero.findIndex((x) => x.primo_rosso), 2);
    assert.ok(sc.albero[0].rosso, "la radice e' rossa per i figli");
    const giusta = Object.fromEntries(sc.posti_catena.map((p) => [p.id, p.giusta]));
    assert.equal(esitoCatena(sc, giusta).tipo, "regge");
    assert.equal(esitoCatena(sc, {}).tipo, "incompleta");
    assert.equal(esitoCatena(sc, { sintomo: "giro", vicina: "regola", radice: "errore" }).posto.id, "vicina");
    assert.equal(esitoCatena(sc, { sintomo: "errore", vicina: "giro", radice: "regola" }).posto.id, "sintomo");
    assert.equal(esito(sc, st({ fase: "catena", catena: { sintomo: "giro", vicina: "errore", radice: "errore" } })).classe, "male");
    assert.equal(esito(sc, st({ fase: "confronto", affianca: true })).tipo, "differenza");
    assert.ok(esito(sc, st({ fase: "confronto", affianca: true })).testo.includes(sc.regola_tolta));
    assert.equal(esito(sc, st({ fase: "conferma", caso: "con_email" })).tipo, "ipotesi");
    assert.equal(esito(sc, st({ fase: "conferma", caso: "senza_email" })).tipo, "confermata");
    assert.ok(sc.traccia_stabile[0].fine < sc.albero[0].fine / 10, "la stabile e' molto piu' corta");
  });

  prova(`[${lingua}] lente_traccia: Decidi tu senza sequenze indovinabili, ogni traccia ha un primo rosso diverso`, () => {
    const giuste = sc.casi.map(primoRosso);
    assert.ok(giuste.every((g) => g > 0));
    assert.equal(new Set(giuste).size, sc.casi.length);
    assert.ok(!giuste.every((g, i) => i === 0 || g === giuste[i - 1] + 1), "diagonale");
    for (let k = 0; k < 5; k++) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, String(k)])) })).giuste <= 1, `sempre la riga ${k}`);
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, String(primoRosso(c))])) })).giuste, 3);
    assert.ok(verifica(sc, st({ scelte: { d1: "2" } })).sintesi.startsWith("1 "));
    for (const c of sc.casi) { assert.ok(c.righe[0].rosso, `${c.id}: radice rossa`); assert.ok(c.righe[primoRosso(c)].eccezione, c.id); }
  });

  prova(`[${lingua}] lente_traccia: il «Prova tu» non anticipa il risultato`, () => {
    for (const seg of L.segmenti.filter((x) => x.prova)) for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(!seg.prova.includes(T[k]), `${seg.id}: «${T[k]}»`);
    assert.ok(!/t5|23|campo email|email field/.test(L.segmenti.find((x) => x.id === "filtri").prova + L.segmenti.find((x) => x.id === "albero").prova));
  });

  prova(`[${lingua}] lente_traccia: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    const chip = riquadriChip(sc, kit);
    assert.ok(chip.at(-1).x + chip.at(-1).w <= VIEWBOX.w - 8, "i filtri escono a destra");
  });

  prova(`[${lingua}] lente_traccia: testi dinamici e righe stanno al loro posto in ogni fase`, () => {
    const LI = limiti();
    const w = (t, o = {}) => kit.larghezzaStimata(t, 14, o);
    for (const n of [240, 96, 1]) assert.ok(kit.larghezzaStimata(plurale(T, "trovate", n), 15, { grassetto: true }) <= LI.contatore.max);
    sc.tracce.forEach((t, i) => {
      assert.ok(w(kit.riempi(T.riga_traccia, { v: t.versione, m: t.minuti_fa, c: t.chiamate }), { grassetto: true }) <= LI.riga_elenco.max, t.id);
      const b = barraElenco(sc, t);
      assert.ok(b.x + b.w <= GEO.elenco.barra1 + 0.01 && yElenco(i) + GEO.elenco.alto <= GEO.banda.y - 4, t.id);
    });
    for (const sp of sc.albero) {
      const nome = sp.ripete ? kit.riempi(T.ripetuto, { nome: sp.nome, n: sc.ripetizioni[sp.ripete] }) : sp.nome;
      assert.ok(16 + 16 + w(nome, { mono: true, grassetto: true }) <= LI.nome_albero.max, nome);
      const b = barraAlbero(sc, sp);
      assert.ok(b.x >= GEO.albero.barra0 && b.x + b.w <= GEO.albero.barra1 + 0.01);
    }
    assert.ok(yAlbero(sc.albero.length) + 34 <= GEO.albero.box.y, "le righe senza lente non toccano il riquadro dell'eccezione");
    assert.ok(w(`${sc.eccezione.tipo}: ${sc.eccezione.messaggio}`, { mono: true, grassetto: true }) <= LI.box_eccezione.max);
    assert.ok(GEO.albero.box.y + GEO.albero.box.h <= GEO.banda.y - 2);
    for (const v of sc.voci_catena) assert.ok(kit.aCapoPx(v.testo, 14, LI.cartellino.max, { grassetto: true }).length <= LI.cartellino.righe, v.testo);
    sc.posti_catena.forEach((p, i) => { const r = posto(i); assert.ok(w(p.nome, { grassetto: true }) <= r.w); assert.ok(inPila(i).y + inPila(i).h <= GEO.banda.y); });
    assert.ok(kit.aCapoPx(sc.regola_tolta, 14, LI.diff.max, { grassetto: true }).length <= LI.diff.righe);
    for (const c of sc.casi_valutazione) assert.ok(kit.aCapoPx(c.gettone, 14, LI.gettone.max, { grassetto: true }).length <= LI.gettone.righe, c.gettone);
    for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(kit.aCapoPx(T[k], 14, LI.banda.max, { grassetto: true }).length <= LI.banda.righe, T[k]);
    for (const c of sc.casi) for (const r of c.righe) {
      assert.ok(12 + w(r.nome, { mono: true, grassetto: true }) <= LI.nome_decidi.max, r.nome);
      if (r.eccezione) assert.ok(kit.aCapoPx(`${r.nome}: ${r.eccezione}`, 14, LI.banda.max, { grassetto: true }).length <= 2);
    }
    assert.ok(GEO.decidi.y0 + 5 * GEO.decidi.passo <= GEO.banda.y);
  });
  prova(`[${lingua}] lente_traccia: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 14 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("lente_traccia.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const tolte = lingua === "it" ? [/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/, /\bnastr[oi]\b/i, /\blente\b/i, /tassametr/i, /puntin/i, /sirena/i, /\bspia\b/i, /busta/i, /gettone/i, /istogramm/i, /invocazion/i, /riavvi/i, /\bgir[aoi]\b(?! a vuoto)/i, /\bgirano\b/i, /span radice/i, /cancell[oi] di O7/i, /workflow verde/i, /\bimpronta\b/i, /Interested/, /Needs\sFollow/, /smistator/i, /classificator/i, /set di valutazione/i, /produzion/i, /\bstabil[ei]\b/i, /candidat/i, /illustrativ/i, /\bevent[oi]\b/i, /confermar/i, /\btetto\b/i, /\bfirm[ai]/i, /Apache/] : [/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/, /\bbelt\b/i, /magnif/i, /\btaxi/i, /\bdots?\b/i, /\bsiren/i, /envelope/i, /histogram/i, /invocation/i, /restart/i, /\broot span/i, /\bgate\b/i, /green workflow/i, /fingerprint/i, /Interested/, /Needs\sFollow/, /\bsorter/i, /evaluation set/i, /production/i, /\bstable\b/i, /candidat/i, /illustrative/i, /\bevents?\b/i, /\bconfirm/i, /\bcap\b/i, /\bsign(ed|s)?\b/i, /Apache/];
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
    // l'esercizio 14 e' un approfondimento facoltativo: la lezione e la finestra 4 lo dicono
    const pen = L.segmenti.at(-2).narrazione.join(" ");
    assert.ok(/facoltativ|optional/i.test(pen) && pen.includes("14"), "il passo del Decidi tu cita l'esercizio 14 facoltativo");
    assert.ok(/facoltativ|optional/i.test(sc.etichette.esercizio) && sc.etichette.esercizio.includes("14"));
    // verdetto di una risposta sbagliata: comincia con «Non è così:» come le previsioni del nucleo di O8 (mai «No:» secco)
    const nonCosi = lingua === "it" ? "Non è così:" : "Not quite:";
    for (const k of ["ver_sbagliato", "ver_quasi"].filter((x) => x in sc.testi)) assert.ok(sc.testi[k].replace(/^\{n\}\. /, "").startsWith(nonCosi), `${k}: «${sc.testi[k]}»`);
    // nessuna frase con le sigle degli anelli in fila (progetto O8 §3.4)
    for (const seg of L.segmenti) for (const n of seg.narrazione) assert.ok(!/O7 rilascia|O8 sorveglia|O7 releases|O8 monitors/.test(n), `${seg.id}: frase con le sigle degli anelli`);
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("lente_traccia.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
