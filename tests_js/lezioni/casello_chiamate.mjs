// Prove della lezione PO9.2 "Il casello delle chiamate" (logica pura e geometria, entrambe le lingue).
import { GRUPPI, decidi, esitoCorsa, statoDaPolitica, verifica, corsie, postoAmbra, geometriaEtichette, spaziTesti, riquadroEtichetta, riquadroCarta, VIEWBOX, G } from "../../webapp/animazioni/casello_chiamate.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "casello_chiamate: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("casello_chiamate.json"), lingua);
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
    assert.ok(seg("mediazione").prova.includes(sc.etichette.controllo_guasto.toLowerCase()) && seg("mediazione").prova.includes(sc.etichette.tace_consenti.toLowerCase()));
    assert.ok(seg("misura").prova.includes(sc.etichette.su_tutto));
    assert.ok(seg("trova_difetto").prova.includes(sc.etichette.controlla));
  });

  prova(`[${lingua}] casello_chiamate: esercizio 15 citato, permessi della CI letti dallo scenario`, () => {
    assert.ok(/15/.test(narr("misura")) && narr("misura").includes("politica_agente.json"));
    assert.ok(narr("misura").includes(sc.permessi_ci.lettura));
    assert.ok(/15/.test(sc.etichette.esercizio));
  });

  prova(`[${lingua}] casello_chiamate: il mediatore decide per strumento, valore, limiti, conferma e guasto`, () => {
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

  prova(`[${lingua}] casello_chiamate: corse del corpus, i contatori raccontano la storia del passo`, () => {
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
    assert.ok(dentro(G.ci));
    assert.ok(G.chip.x + G.chip.fuori + G.chip.w <= G.fatti.x, "lo strumento tolto non copre i fatti della politica");
    assert.ok(G.fatti.y0 + 3 * G.fatti.passo < G.ci.etich_y - 14, "i fatti non toccano la striscia della CI");
    assert.ok(G.nota.y - 18 > G.rossa_y + 6 && G.nota.y - 18 + 2 * 18.2 + 10 <= pn.y + 1, "la nota sta fra la corsia rossa e il pannello");
  });
}
