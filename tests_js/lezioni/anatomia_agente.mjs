// Prove della lezione P1.4 "Anatomia di un agente" (logica e geometria pure, entrambe le lingue).
import { esegui, diagnostica, riepilogo, blocchiEffettivi, quadroIniziale, AVVIO_AL_PASSO, geometriaEtichette, riquadroEtichetta, limiti, riquadroScheda, segmentiSalita, segmentiTratto, segmentiDiscesa, centro, VIEWBOX, GEO } from "../../webapp/animazioni/anatomia_agente.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "anatomia_agente: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("anatomia_agente.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const BLOCCHI = sc.blocchi.map((b) => b.id);

  prova(`[${lingua}] anatomia_agente: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    for (const id of ["senza_strumenti", "orchestrazione_memoria", "senza_modello", "diagnosi"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] anatomia_agente: comandi del passo coerenti con il «Prova tu», i pezzi li spegne chi studia`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
      assert.ok(x.stato_animazione.comandi.includes("avvia"), x.id);
      assert.ok(BLOCCHI.every((b) => x.stato_animazione[b] === true), `${x.id}: si parte con tutti i pezzi accesi`);
    }
    for (const id of ["senza_strumenti", "orchestrazione_memoria", "senza_modello"]) assert.ok(seg(id).stato_animazione.comandi.includes("pezzi"), id);
    assert.equal(seg("diagnosi").stato_animazione.modalita, "diagnosi");
    assert.ok(seg("diagnosi").stato_animazione.comandi.includes("diagnosi"));
    assert.deepEqual(seg("diagnosi").stato_animazione.risposte, {});
  });

  prova(`[${lingua}] anatomia_agente: ogni pezzo spento ha il suo guasto tipico`, () => {
    const ok = esegui(sc, st({}));
    assert.equal(ok.esito.classe, "ok"); assert.equal(ok.sintomi.length, 0);
    assert.deepEqual(ok.statiLead, ["fatto", "fatto", "saltato", "fatto"]);
    assert.ok(ok.giri.every((g) => g.passaggi[0].blocco === "orchestrazione"));
    const sen = esegui(sc, st({ strumenti: false }));
    assert.ok(sen.statiLead.includes("ipotesi") && sen.sintomi.map((x) => x.blocco).join() === "strumenti");
    const orc = esegui(sc, st({ orchestrazione: false }));
    assert.equal(orc.giri.length, 1); assert.ok(orc.fermato); assert.deepEqual(orc.statiLead.slice(1), ["in_coda", "in_coda", "in_coda"]);
    const mem = esegui(sc, st({ memoria: false }));
    assert.ok(mem.statiLead.includes("doppio")); assert.equal(mem.sintomi.map((x) => x.blocco).join(), "memoria");
    const mod = esegui(sc, st({ modello: false }));
    assert.ok(mod.statiLead.every((x) => x === "fermo")); assert.ok(mod.giri.every((g) => g.passaggi.at(-1).blocco === "modello" && g.passaggi.at(-1).esito === "spento"));
    const due = esegui(sc, st({ strumenti: false, memoria: false }));
    assert.equal(due.sintomi.length, 2);
    const firme = new Set(BLOCCHI.map((b) => esegui(sc, st({ [b]: false })).statiLead.join()));
    assert.equal(firme.size, 4, "i quattro guasti lasciano quattro firme diverse sulle schede");
  });

  prova(`[${lingua}] anatomia_agente: Decidi tu — il pezzo nascosto si trova dai sintomi, non da sequenze indovinabili`, () => {
    assert.equal(new Set(sc.misteri).size, 4);
    assert.ok(sc.misteri.every((m) => BLOCCHI.includes(m)));
    for (let i = 0; i < sc.misteri.length; i++) {
      const s = st({ modalita: "diagnosi", mistero: i });
      const on = blocchiEffettivi(sc, s);
      assert.equal(Object.values(on).filter((x) => !x).length, 1);
      assert.ok(esegui(sc, s).sintomi.some((x) => x.blocco === sc.misteri[i]), "il mistero lascia un sintomo");
      assert.ok(diagnostica(sc, s, sc.misteri[i]).giusto);
      for (const b of BLOCCHI.filter((x) => x !== sc.misteri[i])) assert.ok(!diagnostica(sc, s, b).giusto);
    }
    for (const b of BLOCCHI) assert.ok(riepilogo(sc, Object.fromEntries(sc.misteri.map((m, i) => [i, b]))).n <= 1, `sempre ${b}`);
    for (let k = 0; k < 4; k++) assert.ok(riepilogo(sc, Object.fromEntries(sc.misteri.map((m, i) => [i, BLOCCHI[(i + k) % 4]]))).n <= 2, `in ordine dell'elenco (+${k})`);
    assert.equal(riepilogo(sc, Object.fromEntries(sc.misteri.map((m, i) => [i, m]))).testo, T.risolti_tutti);
    assert.throws(() => diagnostica(sc, st({}), "modello"));
  });

  prova(`[${lingua}] anatomia_agente: il «Prova tu» non anticipa il risultato; testi completi`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?:]/.test(x.prova), x.id);
      for (const k of Object.keys(sc.stati_lead).filter((k) => k !== "in_coda")) assert.ok(!x.prova.includes(sc.stati_lead[k]), `${x.id}: «${sc.stati_lead[k]}»`);
      for (const k of Object.keys(T).filter((k) => k.startsWith("sintomo_"))) assert.ok(!x.prova.includes(T[k]));
    }
    for (const b of BLOCCHI) for (const g of esegui(sc, st({ [b]: false })).giri) for (const d of g.diario) assert.ok(!/\{\w+\}|undefined|NaN|\bnull\b/.test(d.testo), d.testo);
  });

  prova(`[${lingua}] anatomia_agente: stato iniziale coerente (schede in coda, nessun lead trattato)`, () => {
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale(sc);
    assert.equal(q.trattati, 0); assert.ok(q.stati.every((x) => x === "in_coda"));
  });

  prova(`[${lingua}] anatomia_agente: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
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
    const LI = limiti();
    const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);
    for (const b of sc.blocchi) {
      assert.ok(kit.aCapoPx(b.ruolo, 14, LI.ruolo.max).length <= LI.ruolo.righe, b.ruolo);
      const r = GEO.blocchi[b.id];
      // il cartellino SPENTO sta a cavallo del bordo superiore, sopra il nome: non lo tocca e resta nella scena
      assert.ok(r.y + 11 < r.y + 28 - 15 * 0.8 && r.y - 11 >= 46, `«${b.nome}»: SPENTO fuori posto`);
      assert.ok(w(sc.etichette.spento, 14, { grassetto: true }) + 16 + 24 <= r.w);
    }
    for (const l of sc.lead) assert.ok(w(l.nome, 14, { grassetto: true }) <= LI.nome_scheda.max, l.nome);
    for (const k of Object.keys(sc.stati_lead)) assert.ok(kit.aCapoPx(sc.stati_lead[k], 14, LI.stato_scheda.max).length <= LI.stato_scheda.righe, k);
    assert.ok(w(kit.riempi(T.trattati, { n: 4, totale: 4 }), 14, { grassetto: true }) <= LI.contatore.max);
    assert.ok(w(kit.riempi(T.mistero_n, { n: 4, totale: 4 }), 14, { grassetto: true }) <= LI.contatore.max);
    assert.ok(w(sc.etichette.compito, 15, { grassetto: true }) + LI.contatore.max + 36 <= GEO.testata.w);
  });

  prova(`[${lingua}] anatomia_agente: percorsi del gettone dentro la scena, schede in fila`, () => {
    const dentro = (p) => p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h;
    for (let i = 0; i < sc.arrivi.length; i++) {
      for (const sg of [segmentiSalita(i), ...["modello", "memoria", "strumenti"].map((b) => segmentiDiscesa(b, i))]) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) assert.ok(dentro(tr.punto(k / 20))); }
      const r = riquadroScheda(i);
      assert.ok(r.x1 <= VIEWBOX.w - 4 && r.y1 <= VIEWBOX.h - 4);
    }
    assert.ok(kit.tracciato(segmentiTratto("orchestrazione", "memoria")).lunghezza > 0);
    assert.ok(centro("modello").y > centro("orchestrazione").y);
    // la fermata del gettone (raggio 11) non tocca icona e testi del pezzo
    for (const b of sc.blocchi) {
      const r = GEO.blocchi[b.id], c = centro(b.id);
      assert.ok(c.x + 14 <= r.x + 50 && c.y - 14 >= r.y + 30 + 13 && c.y + 14 <= r.y + r.h + 4, b.id);
    }
  });
}
