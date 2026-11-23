// Prove della lezione P5.5 "Dove si nasconde un dato" (logica e geometria pure, IT ed EN).
import { contenitori, prove, revoca, clienti, plurale, quadroIniziale, AVVIO_AL_PASSO, yCont, xMese, geometriaEtichette, riquadroEtichetta, limiti, segmentiIngresso, segmentiCopia, segmentiEmail, VIEWBOX, GEO } from "../../webapp/animazioni/dove_dato.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "dove_dato: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("dove_dato.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const TUTTI = sc.contenitori.map((c) => c.id);

  prova(`[${lingua}] dove_dato: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    for (const id of ["oblio", "avvelenamento"]) assert.ok(seg(id), `passo citato dalle domande: ${id}`);
    assert.ok(!JSON.stringify(L).includes("Bianchi"), "nessun cognome del cast dell'Officina");
  });

  prova(`[${lingua}] dove_dato: nella finestra 3 solo i comandi del passo, finestre citate per numero`, () => {
    for (const x of L.segmenti) {
      assert.equal(x.stato_animazione.comandi[0], "avvia", x.id);
      assert.equal(x.stato_animazione.oblio, false, `${x.id}: l'oblio lo chiede chi studia`);
      if (x.prova) assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
    }
    assert.ok(seg("ricorda").stato_animazione.comandi.includes("oscuramento") && !seg("ricorda").stato_animazione.oscuramento);
    assert.deepEqual(seg("oblio").stato_animazione.cancella, ["memoria"]);
    assert.ok(seg("oblio").stato_animazione.comandi.includes("cancella"));
    assert.ok(seg("isolamento").stato_animazione.vista === "clienti" && seg("isolamento").stato_animazione.comandi.includes("isolamento"));
    assert.ok(seg("avvelenamento").stato_animazione.vista === "clienti" && seg("avvelenamento").stato_animazione.comandi.includes("verifica"));
    assert.ok(["mesi", "ttl", "revoca"].every((c) => seg("scadenza").stato_animazione.comandi.includes(c)) && seg("scadenza").stato_animazione.mesi === 0);
  });

  prova(`[${lingua}] dove_dato: il gesto di ogni passo cambia davvero l'esito`, () => {
    const s1 = seg("ricorda").stato_animazione;
    assert.equal(prove(sc, s1).collega.esito, "errore");
    assert.equal(prove(sc, s1).copie, sc.contenitori.length);
    assert.ok(prove(sc, { ...s1, oscuramento: true }).collega.esito === "ok" && prove(sc, { ...s1, oscuramento: true }).copie === 0);
    const s2 = { ...seg("oblio").stato_animazione, oblio: true };
    assert.equal(prove(sc, s2).rimaste, sc.contenitori.length - 1);
    assert.equal(prove(sc, { ...s2, cancella: TUTTI }).rimaste, 0);
    assert.equal(prove(sc, { ...s2, cancella: TUTTI }).oblio.esito, "ok");
    const s3 = seg("isolamento").stato_animazione;
    assert.ok(!clienti(sc, s3).risposta_b.fuga && clienti(sc, { ...s3, isolamento: false }).risposta_b.fuga);
    const s4 = seg("avvelenamento").stato_animazione;
    assert.ok(!clienti(sc, s4).preventivo_a.avvelenato && clienti(sc, { ...s4, verifica: false }).preventivo_a.avvelenato);
    assert.equal(clienti(sc, { ...s4, verifica: false }).archivio_a.length, sc.cliente_a.ricordi.length + 1);
    const s5 = seg("scadenza").stato_animazione;
    const a12 = contenitori(sc, { ...s5, mesi: 12 }).filter((x) => x.scaduto).length;
    assert.ok(a12 >= 3 && contenitori(sc, { ...s5, mesi: 12, ttl: false }).filter((x) => x.scaduto).length === 0);
    const tutto = revoca(sc, { ...s5, revoca: "tutto" }), rig = revoca(sc, { ...s5, revoca: "rigenera" });
    assert.ok(tutto.persi_validi > rig.persi_validi && rig.costo > tutto.costo && rig.rimasti > tutto.rimasti);
    assert.equal(revoca(sc, { ...s5, optout: true }).rimasti, 0);
  });

  prova(`[${lingua}] dove_dato: il «Prova tu» non anticipa il risultato; stato iniziale vuoto`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova), x.id);
      for (const k of ["oblio_ovunque", "collega_niente", "b_collega_niente", "b_collega_trova", "risposta_b_isolata", "preventivo_pulito", "nota_anomalia"]) assert.ok(!x.prova.includes(T[k]), `${x.id}: ${k}`);
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale();
    assert.ok(q.copie === 0 && q.contenitori_pieni === 0 && q.risposta === null);
    assert.ok(plurale(T, "copie", 1).includes("1") && plurale(T, "copie", 0) === T.copie_0);
    assert.equal(plurale(T, "scade_dopo", 1, { mesi: 1 }), T.scade_dopo_1);
    assert.equal(plurale(T, "scaduto_dopo", 1), T.scaduto_dopo_1);
  });

  prova(`[${lingua}] dove_dato: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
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
    for (const t of [sc.contatto, sc.cliente_b.nome, sc.etichette.titolo_email]) assert.ok(w(t, 14, { grassetto: true }) <= LI.sinistra.max, t);
    for (const t of [sc.etichette.titolo_copie, sc.etichette.titolo_clienti]) assert.ok(w(t, 14, { grassetto: true }) <= GEO.cont.w - 8, t);
    for (const righe of [sc.frase_ingresso, sc.email_ostile.righe, sc.domanda_b_righe]) { assert.ok(righe.length <= LI.frase.righe); for (const r of righe) assert.ok(w(r, 14, { grassetto: true }) <= LI.frase.max, r); }
    for (const c of sc.contenitori) {
      assert.ok(w(c.nome, 14, { grassetto: true }) <= LI.nome.max, c.nome);
      for (const t of [c.breve_chiaro, c.breve_oscurato, T.vuoto]) assert.ok(w(t, 14, { grassetto: true }) <= LI.contenuto.max, t);
      for (const t of [plurale(T, "scade_dopo", c.scadenza_mesi, { mesi: c.scadenza_mesi }), plurale(T, "scaduto_dopo", c.scadenza_mesi), sc.etichette.stato_cancellato, sc.etichette.copia_rimasta, T.da_cancellare]) {
        assert.ok(w(t, 14) <= LI.badge.max, t);
        assert.ok(w(c.nome, 14, { grassetto: true }) + w(t, 14) + 36 <= GEO.cont.w, `${c.nome} + ${t}`);
      }
    }
    for (const t of [sc.etichette.badge_oscurato, sc.etichette.badge_chiaro, sc.etichette.badge_verificato, sc.etichette.badge_non_verificato, sc.etichette.scartata, sc.etichette.salvata]) assert.ok(w(t, 14, { grassetto: true }) <= GEO.frase.w, t);
    for (const n of [0, 1, 5]) assert.ok(w(plurale(T, "copie", n), 14, { grassetto: true }) <= GEO.frase.w, String(n));
    assert.ok(w(plurale(T, "ricordi_conto", sc.ricordi_marco.length), 14, { grassetto: true }) + 8 <= GEO.ricordi.x_quadri - GEO.frase.x);
    assert.ok(GEO.ricordi.x_quadri + sc.ricordi_marco.length * GEO.ricordi.passo <= GEO.frase.x + GEO.frase.w);
    for (const r of [...sc.cliente_a.ricordi, ...sc.cliente_b.ricordi, { breve: sc.email_ostile.breve, fonte: sc.email_ostile.fonte_breve }].map((x) => ({ ...x, fonte: x.fonte_breve || x.fonte }))) {
      assert.ok(w(r.breve, 14, { grassetto: true }) <= LI.card.max, r.breve);
      assert.ok(w(kit.riempi(T.badge_fonte, { fonte: r.fonte }), 14) <= LI.card.max, r.fonte);
    }
    for (const t of [sc.cliente_a.nome, sc.cliente_b.nome]) assert.ok(w(t, 14, { grassetto: true }) <= GEO.clienti.wa - 20, t);
    for (const t of [sc.etichette.muro, sc.etichette.muro_spento]) assert.ok(w(t, 14, { grassetto: true }) / 2 <= Math.min(GEO.clienti.muro_x - GEO.clienti.xa, GEO.clienti.xb + GEO.clienti.wb - GEO.clienti.muro_x), t);
    for (const k of ["b_collega_trova", "b_collega_niente", "risposta_b_isolata", "risposta_b_fuga", "preventivo_pulito", "preventivo_avvelenato", "richiama_ricorda", "richiama_oblio"]) assert.ok(kit.aCapoPx(T[k], 14, LI.bolla.max).length <= LI.bolla.righe, k);
    assert.ok(w(plurale(T, "mesi_passati", sc.mesi_max), 14, { grassetto: true }) <= 2 * 40);
    // impilamento verticale della colonna sinistra e dei contenitori
    assert.ok(GEO.frase.y + GEO.frase.h <= GEO.cancello.y - 6 && GEO.cancello.badge_y + 6 <= GEO.copie_y - 12 && GEO.copie_y + 6 <= GEO.ricordi.y);
    assert.ok(GEO.ricordi.y + GEO.ricordi.lato <= GEO.tempo.y - 30 && GEO.tempo.etichette_y + 6 <= GEO.bolla.y);
    assert.ok(yCont(sc.contenitori.length - 1) + GEO.cont.h <= GEO.bolla.y - 8 && GEO.clienti.y + GEO.clienti.h <= GEO.clienti.muro_et_y - 14 && GEO.clienti.muro_et_y + 6 <= GEO.bolla.y);
    assert.ok(GEO.clienti.card_y0 + 2 * GEO.clienti.card_dy + GEO.clienti.card_h <= GEO.clienti.y + GEO.clienti.h);
    assert.ok(xMese(sc, sc.mesi_max) <= GEO.frase.x + GEO.frase.w);
  });

  prova(`[${lingua}] dove_dato: percorsi del numero, delle copie e dell'email dentro la scena`, () => {
    const dentro = (p) => p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h;
    const tutti = [segmentiIngresso(), segmentiEmail(true), segmentiEmail(false), ...sc.contenitori.map((c, i) => segmentiCopia(i))];
    for (const sg of tutti) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) assert.ok(dentro(tr.punto(k / 20))); }
  });
}
