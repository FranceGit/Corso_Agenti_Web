// Prove della lezione PO0.4 "Programmi che rispondono" (logica e geometria pure, entrambe le lingue).
import {
  voce, etichettaBusta, leadDi, invia, esito, risposta, NON_RISPOSTE, riquadroSportello, tracciatoBusta, posizioneLead,
  geometriaEtichette, riquadroEtichetta, limiti, FORMATI,
} from "../../webapp/animazioni/sportello_server.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  const grezza = leggi("sportello_server.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario, E = sc.etichette, T = sc.testi;
  const Fu = FORMATI.unico, VB = Fu.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const due = (t) => kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2;
  const parole = (seg) => seg.narrazione.join(" ").split(/\s+/).length
    + (seg.prova_tu ? [seg.prova_tu.dove, seg.prova_tu.guarda, ...seg.prova_tu.fai].join(" ").split(/\s+/).length : 0);

  prova(`[${lingua}] sportello_server: passi, stesse chiavi, riassunto in 3 frasi, ≤ 250 parole, comandi esistenti`, () => {
    assert.equal(grezza.pillola, "PO0.4");
    assert.deepEqual(L.segmenti.map((x) => x.id), ["sportello", "porta", "questo_computer", "riassunto"]);
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const n = L.segmenti.reduce((k, s) => k + parole(s), 0);
    assert.ok(n <= 250, `${n} parole`);
    const nomi = [E.manda_get, E.manda_post, E.porta_crm, E.porta_vuota, E.chi_questo, E.chi_altro];
    for (const seg of L.segmenti.slice(0, -1)) {
      assert.equal(seg.stato_animazione.passo, seg.id);
      assert.ok(/\b(finestra|window) 3\b/i.test(seg.prova_tu.dove));
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(nomi.includes(m[1]), `${seg.id}: «${m[1]}»`);
    }
    // i pulsanti delle porte nominano davvero le porte della scena
    assert.ok(E.porta_crm.includes(String(sc.porta_server)));
    assert.ok(E.porta_vuota.includes(String(sc.porte.find((p) => p !== sc.porta_server))));
  });

  prova(`[${lingua}] sportello_server: GET legge, POST aggiunge un lead del cast; oltre l'elenco il server rifiuta`, () => {
    assert.equal(esito(sc, null).testo, T.attesa);
    const g = invia(sc, base, "GET");
    assert.equal(g.tipo, "get");
    assert.ok(g.testo.includes(String(sc.lead_iniziali.length)));
    let st = { ...base };
    for (let k = 1; k <= sc.lead_nuovi.length; k++) {
      const p = invia(sc, st, "POST");
      assert.equal(p.tipo, "post");
      assert.equal(p.aggiunti, k);
      assert.ok(p.testo.includes(sc.lead_nuovi[k - 1]));
      st = { ...st, aggiunti: p.aggiunti };
      assert.equal(leadDi(sc, k).length, sc.lead_iniziali.length + k);
      assert.ok(invia(sc, st, "GET").testo.includes(String(leadDi(sc, k).length)));
    }
    const pieno = invia(sc, st, "POST");
    assert.equal(pieno.tipo, "pieno");
    assert.equal(esito(sc, pieno).classe, "avviso");
    assert.equal(esito(sc, g).classe, "ok");
    assert.throws(() => invia(sc, base, "DELETE"), /listino/);
    assert.throws(() => leadDi(sc, 99), /aggiunti/);
    assert.equal(etichettaBusta(sc, "GET"), `${voce(sc, "GET").metodo} ${voce(sc, "GET").via}`);
  });

  prova(`[${lingua}] sportello_server: porta sbagliata e 127.0.0.1 da un altro computer non ricevono risposta`, () => {
    const altra = sc.porte.find((p) => p !== sc.porta_server);
    for (const m of ["GET", "POST"]) {
      const r = invia(sc, { ...base, porta: altra }, m);
      assert.equal(r.tipo, "porta_vuota");
      assert.equal(r.arriva, false);
      assert.equal(r.aggiunti, base.aggiunti, "una richiesta senza risposta non cambia niente");
      assert.ok(r.testo.includes(String(altra)));
      const a = invia(sc, { ...base, chi: "altro" }, m);
      assert.equal(a.tipo, "altro");
      assert.equal(esito(sc, a).classe, "male");
    }
    assert.throws(() => invia(sc, { ...base, chi: "nessuno" }, "GET"), /chi/);
    assert.throws(() => riquadroSportello(sc, 1234), /non prevista/);
    for (const t of [T.altro, kit.riempi(T.porta_vuota, { porta: altra }), kit.riempi(T.risposta_post, { nome: "Marco Ruggeri", n: 4 }), kit.riempi(T.post_pieno, { n: 4 }), kit.riempi(T.scelta_chi, { chi: E.chi_altro }), kit.riempi(T.scelta_porta, { porta: altra }), T.attesa]) assert.ok(pulito(t) && due(t), t);
  });

  prova(`[${lingua}] sportello_server: etichette nei loro riquadri, lead dentro lo sportello, buste nella scena`, () => {
    for (const e of geometriaEtichette(sc, kit)) {
      const b = riquadroEtichetta(e, kit);
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    const et = geometriaEtichette(sc, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (let i = 0; i < et.length; i++) for (let j = i + 1; j < et.length; j++) {
      const a = et[i].b, c = et[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${et[i].e.testo}» tocca «${et[j].e.testo}»`);
    }
    const S = Fu.sportello;
    leadDi(sc, sc.lead_nuovi.length).forEach((n, k) => {
      const p = posizioneLead(sc, k);
      assert.ok(p.y + 4 <= S.y + S.h && p.x + kit.larghezzaStimata(n, 14, { grassetto: true }) <= (k % 2 ? S.x + S.w - 6 : S.x + S.w / 2 + 4), `lead ${n}`);
    });
    for (const st of [base, { ...base, porta: 8001 }, { ...base, chi: "altro" }]) {
      const t = kit.tracciato(tracciatoBusta(sc, st));
      for (let k = 0; k <= 20; k++) { const q = t.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y < Fu.banda.y, "busta fuori"); }
    }
    assert.ok(Fu.collega.x + Fu.collega.w < Fu.tuo.x && Fu.tuo.y + Fu.tuo.h < Fu.banda.y);
  });

  prova(`[${lingua}] sportello_server: il riquadro «Risposta» segue l'ultima richiesta vera (A1 di France: mai la risposta di prima)`, () => {
    const altra = sc.porte.find((p) => p !== sc.porta_server);
    // prima di ogni richiesta, dopo una scelta e durante il viaggio: nessun riquadro «Risposta»
    assert.equal(risposta(sc, null, 0), null);
    for (const t of NON_RISPOSTE) assert.equal(risposta(sc, { tipo: t, testo: "x" }, 0), null, t);
    assert.equal(esito(sc, { tipo: "scelta", testo: "x" }).classe, "neutro");
    // GET riuscita sulla porta del server: i lead veri
    const g = invia(sc, base, "GET");
    assert.deepEqual(risposta(sc, g, 0).righe, leadDi(sc, 0));
    // poi la porta vuota: nessun lead nella risposta, il messaggio nomina la porta e spiega «connection refused»
    const v = invia(sc, { ...base, porta: altra }, "GET");
    const rv = risposta(sc, v, 0);
    assert.equal(rv.classe, "male");
    assert.ok(rv.righe[0].includes(String(altra)));
    assert.ok(rv.righe.join(" ").includes("connection refused"));
    for (const n of leadDi(sc, 0)) assert.ok(!rv.righe.join(" ").includes(n), `«${n}» non deve comparire come risposta`);
    const ra = risposta(sc, invia(sc, { ...base, chi: "altro" }, "GET"), 0);
    assert.equal(ra.classe, "male");
    assert.ok(ra.righe.join(" ").includes("connection refused"));
    for (const t of [...rv.righe, ...ra.righe, T.in_viaggio]) assert.ok(pulito(t), t);
    assert.equal(risposta(sc, invia(sc, { ...base, aggiunti: sc.lead_nuovi.length }, "POST"), sc.lead_nuovi.length), null, "POST rifiutata: nessun elenco");
  });
}
