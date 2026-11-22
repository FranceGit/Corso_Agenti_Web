// Prove della lezione PO8.3 "L'investigatore della traccia" (logica e geometria pure, entrambe le lingue).
import { passaFiltri, conteggio, esito, esitoCatena, verifica, primoRosso, plurale, riquadriChip, yElenco, barraElenco, yAlbero, barraAlbero, posto, inPila, limiti, geometriaEtichette, riquadroEtichetta, VIEWBOX, GEO } from "../../webapp/animazioni/lente_traccia.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "lente_traccia: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("lente_traccia.json"), lingua);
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
}
