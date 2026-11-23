// Prove della lezione P1.6 "Perche' il CRM e' un terreno ideale per gli agenti" (logica e geometria pure, IT ed EN).
import { calcola, verifica, pallini, quadroIniziale, AVVIO_AL_PASSO, plurale, numero, geometriaEtichette, riquadroEtichetta, limiti, gradino, yRiga, VIEWBOX, GEO, percorsoPallino, mezzaLarghezzaGradino } from "../../webapp/animazioni/funnel_crm.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "funnel_crm: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("funnel_crm.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);

  prova(`[${lingua}] funnel_crm: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const x of L.segmenti) {
      assert.equal(Object.keys(x.stato_animazione).sort().join(), chiavi, x.id);
      if (x.id !== "riassunto") assert.ok(x.prova, `${x.id}: manca la prova`);
      n += x.narrazione.reduce((t, y) => t + parole(y), 0) + (x.prova ? parole(x.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova);
    for (const id of ["volume", "dati"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] funnel_crm: comandi del passo coerenti con il «Prova tu», finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
      if (x.stato_animazione.modalita === "decidi") { assert.deepEqual(x.stato_animazione.comandi, ["decidi"]); assert.deepEqual(x.stato_animazione.lucchetti, {}); continue; }
      assert.ok(x.stato_animazione.comandi.includes("avvia"), x.id);
    }
    assert.ok(seg("volume").stato_animazione.comandi.includes("volume") && seg("volume").stato_animazione.volume === 200);
    assert.ok(seg("dati").stato_animazione.comandi.includes("dati") && seg("dati").stato_animazione.dati_puliti === false, "i dati li mette in ordine chi studia");
    assert.ok(seg("lucchetti").stato_animazione.comandi.includes("costo") && seg("lucchetti").stato_animazione.costo_errore === sc.costo_errore.min);
    assert.equal(calcola(sc, seg("lucchetti").stato_animazione).stadi.filter((x) => x.lucchetto).length, 0, "all'inizio nessun lucchetto: li fa comparire chi studia");
  });

  prova(`[${lingua}] funnel_crm: volume, dati in ordine e lucchetti cambiano il tempo risparmiato`, () => {
    const a = calcola(sc, st({ volume: 200 })), b = calcola(sc, st({ volume: 2000 }));
    assert.ok(b.totale > a.totale * 5);
    const sporchi = calcola(sc, st({ volume: 1000, dati_puliti: false })), puliti = calcola(sc, st({ volume: 1000 }));
    assert.ok(Math.abs(sporchi.totale - puliti.totale * sc.parametri.fattore_dati_sporchi) < 1.5);
    assert.ok(sporchi.stadi.every((x, i) => x.orePulite === puliti.stadi[i].ore));
    const basso = calcola(sc, st({ volume: 1000, costo_errore: 1 })), alto = calcola(sc, st({ volume: 1000, costo_errore: 10 }));
    assert.equal(basso.stadi.filter((x) => x.lucchetto).length, 0);
    assert.ok(alto.stadi.filter((x) => x.lucchetto).length >= 4);
    assert.ok(alto.totale < basso.totale, "i lucchetti costano minuti di controllo");
    const P = pallini(sc);
    assert.equal(P.length, sc.parametri.punti_in_cima);
    assert.ok(P.filter((x) => x === 0).length > P.filter((x) => x === sc.stadi.length - 1).length);
  });

  prova(`[${lingua}] funnel_crm: Decidi tu non indovinabile (tutti, nessuno, alternati)`, () => {
    const s5 = seg("decidi").stato_animazione;
    const ids = sc.stadi.map((x) => x.id);
    const giusti = calcola(sc, s5).stadi.filter((x) => x.consigliato).map((x) => x.id);
    assert.equal(verifica(sc, { ...s5, lucchetti: Object.fromEntries(giusti.map((id) => [id, true])) }).giuste, ids.length);
    const tutti = verifica(sc, { ...s5, lucchetti: Object.fromEntries(ids.map((id) => [id, true])) }).giuste;
    const nessuno = verifica(sc, { ...s5, lucchetti: {} }).giuste;
    assert.ok(tutti <= ids.length / 2 && nessuno <= ids.length / 2, `tutti ${tutti}, nessuno ${nessuno}`);
    for (const k of [0, 1]) assert.ok(verifica(sc, { ...s5, lucchetti: Object.fromEntries(ids.filter((id, i) => i % 2 === k).map((id) => [id, true])) }).giuste < ids.length - 1, `alternati ${k}`);
    assert.equal(verifica(sc, { ...s5, lucchetti: Object.fromEntries(giusti.map((id) => [id, true])) }).sintesi, T.ver_tutto_giusto);
    assert.ok(plurale(T, "ver_punteggio", 1, { giuste: 1, totali: 6 }).includes("1"));
  });

  prova(`[${lingua}] funnel_crm: il «Prova tu» non anticipa il risultato; stato iniziale a zero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.modalita === "decidi", x.id);
      for (const k of ["avviso_dati_sporchi", "ver_tutto_giusto"]) assert.ok(!x.prova.includes(T[k]));
    }
    assert.equal(AVVIO_AL_PASSO, false);
    for (const x of L.segmenti) {
      const q = quadroIniziale(sc, x.stato_animazione);
      assert.ok(q.lead.every((v) => v === 0) && q.ore.every((v) => v === 0) && q.totale === 0);
      assert.equal(q.lucchetti.length, 0, `${x.id}: nessun lucchetto prima della corsa`);
      assert.equal(x.stato_animazione.verificato, false);
    }
  });

  prova(`[${lingua}] funnel_crm: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
    const et = geometriaEtichette(sc);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    const LI = limiti();
    const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);
    for (const x of sc.stadi) assert.ok(w(x.breve, 14, { grassetto: true }) <= LI.nome.max, x.breve);
    assert.ok(w(kit.riempi(T.lead_al_giorno, { n: sc.volume.max }), 14) <= LI.conteggio.max);
    const max = calcola(sc, st({ volume: sc.volume.max, costo_errore: 1 }));
    for (const x of max.stadi) assert.ok(w(kit.riempi(T.ore_barra, { ore: numero(sc, x.ore) }), 14, { grassetto: true }) <= LI.valore.max, String(x.ore));
    assert.ok(w(kit.riempi(T.totale, { ore: numero(sc, max.totale), persone: numero(sc, max.persone) }), 15, { grassetto: true }) <= LI.totale.max);
    assert.ok(w(kit.riempi(T.totale, { ore: "188,8", persone: "23,6" }), 15, { grassetto: true }) <= LI.totale.max);
    // risparmio (titolo a destra) non tocca la colonna dei nomi; il gradino piu' stretto resta visibile
    assert.ok(gradino(sc.stadi.length - 1).x1 - gradino(sc.stadi.length - 1).x0 >= 60 && gradino(0).x1 <= GEO.nomi_x - 6);
    assert.ok(yRiga(sc.stadi.length - 1) + GEO.righe.h <= GEO.totale.y - 4 && GEO.barre.x + GEO.barre.w <= GEO.barre.x_valore - 4);
  });

  // V4 (22/11/2026, foto P1.6_it_1280_p0_caduta): a meta' della caduta alcuni pallini uscivano dal bordo sinistro
  prova(`[${lingua}] funnel_crm: i pallini della caduta restano dentro l'imbuto e si fermano dentro il trapezio del loro stadio`, () => {
    const n = sc.stadi.length, r = GEO.pallino.r, cx = GEO.imbuto.cx;
    const fuori = (pt) => {
      const i = Math.min(n - 1, Math.max(0, Math.floor((pt.y - GEO.righe.y0) / GEO.righe.passo)));
      if (pt.y - r < yRiga(0) || pt.y + r > yRiga(n - 1) + GEO.righe.h) return `y ${pt.y.toFixed(1)} fuori dall'altezza dell'imbuto`;
      const m = mezzaLarghezzaGradino(i, pt.y);
      return Math.abs(pt.x - cx) + r > m + 1e-6 ? `x ${pt.x.toFixed(1)} oltre il bordo (mezza larghezza ${m.toFixed(1)} allo stadio ${i})` : null;
    };
    const percorre = (punti) => kit.fotogrammiViaggio(kit.tracciato(punti.slice(1).map((b, j) => ({ linea: [punti[j], b] })))).map((f) => {
      const m = f.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/);
      return { x: Number(m[1]), y: Number(m[2]) };
    });
    const P = pallini(sc);
    assert.ok(P.length > 0 && new Set(P).size > 1, "la caduta deve fermare pallini in piu' stadi");
    P.forEach((fermata, k) => {
      const punti = percorsoPallino(k, fermata);
      for (const pt of percorre(punti)) { const e = fuori(pt); assert.equal(e, null, `pallino ${k} (stadio ${fermata}): ${e}`); }
      const fine = punti.at(-1), g = gradino(fermata);
      assert.ok(fine.y - r >= g.y0 && fine.y + r <= g.y1, `pallino ${k}: si ferma fuori dall'altezza del suo stadio`);
      assert.ok(fine.x - r >= cx - mezzaLarghezzaGradino(fermata, fine.y) && fine.x + r <= cx + mezzaLarghezzaGradino(fermata, fine.y), `pallino ${k}: si ferma fuori dal trapezio del suo stadio`);
    });
    // la misura riconosce il caso segnalato: il vecchio arrivo a gradino.x0 - 4 usciva a sinistra
    const vecchio = percorsoPallino(0, 1); vecchio[2] = { x: gradino(1).x0 - 4, y: vecchio[2].y };
    assert.ok(percorre(vecchio).some((pt) => fuori(pt)), "la prova non riconosce il pallino che esce dal bordo");
  });
}
