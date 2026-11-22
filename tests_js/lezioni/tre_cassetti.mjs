// Prove della lezione PO4.3 "Il banco del server" (logica pura e geometria della scena, entrambe le lingue).
import { valida, giri, esitoRichiesta, posa, contenuto, verifica, GEO, postiVassoio, postoCassetto, riquadroCassetto, bersaglioCassetto, volo, tratteRichiesta, righeCarte, geometriaEtichette, riquadroEtichetta, limiti, posizioneAnnotazione } from "../../webapp/animazioni/tre_cassetti.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "tre_cassetti: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("tre_cassetti.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const GRUPPI = ["pezzi", "schede", "variante", "annotazione", "decidi"];
  const VB = GEO.vb;
  const tocca = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });

  prova(`[${lingua}] tre_cassetti: passi validi, stesse chiavi, comandi del passo, riassunto in 3 frasi, «Prova tu» senza il risultato`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      const s = seg.stato_animazione;
      assert.equal(Object.keys(s).sort().join(), chiavi, seg.id);
      for (const g of s.comandi) assert.ok(GRUPPI.includes(g), `${seg.id}: gruppo ${g}`);
      for (const v of s.varianti) assert.ok(sc.varianti.some((x) => x.id === v), `${seg.id}: variante ${v}`);
      if (seg.id === "riassunto") continue;
      assert.ok(seg.prova && s.comandi.length > 0, seg.id);
      assert.match(seg.prova, lingua === "it" ? /finestra \d|la \d/ : /window \d|\b\d carries/, `${seg.id}: finestre per numero`);
      assert.ok(!/isError true|passa al secondo|gets through|torna nel vassoio|back to the tray|è uno strumento|is a tool/i.test(seg.prova), `${seg.id}: il «Prova tu» anticipa l'esito`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    const tutto = L.segmenti.map((x) => x.narrazione.join(" ")).join(" ");
    assert.ok(tutto.includes(sc.versione_protocollo), "la revisione del protocollo e' nominata con la sua data");
    assert.ok(tutto.includes(lingua === "it" ? "esercizio 10" : "exercise 10"));
  });

  prova(`[${lingua}] tre_cassetti: il validatore applica required, additionalProperties false e i tipi`, () => {
    const sch = sc.strumento.input_schema;
    assert.equal(valida(sch, { email: "a@b.it" }), null);
    assert.deepEqual(valida(sch, {}), { tipo: "manca", campo: "email" });
    assert.deepEqual(valida(sch, { email: "a@b.it", cancella_tutto: true }), { tipo: "piu", campo: "cancella_tutto" });
    assert.deepEqual(valida(sch, { email: 42 }), { tipo: "tipo", campo: "email", atteso: "string" });
    assert.equal(sch.additionalProperties, false);
    assert.ok(sch.required.length > 0);
  });

  prova(`[${lingua}] tre_cassetti: ogni variante fa i suoi giri (isError e secondo giro, errore di protocollo, mail con l'etichetta)`, () => {
    const g = (v, a = false) => giri(sc, st({ variante: v, annotazione: a }));
    assert.equal(g("giusta").length, 1);
    assert.equal(g("giusta")[0].risultato.tipo, "ok");
    assert.ok(g("giusta")[0].risultato.uscita_valida);
    assert.deepEqual(Object.keys(g("giusta")[0].risultato.strutturato), sc.strumento.output_richiesti);
    for (const v of ["manca_campo", "campo_in_piu", "tipo_sbagliato"]) {
      const x = g(v);
      assert.equal(x.length, 2, v);
      assert.equal(x[0].ferma, "ingresso", v);
      assert.equal(x[0].risultato.tipo, "isError", v);
      assert.equal(x[1].risultato.tipo, "ok", v);
    }
    const ines = g("inesistente");
    assert.deepEqual([ines.length, ines[0].ferma, ines[0].risultato.tipo, ines[1].risultato.tipo], [2, "gestore", "isError", "ok"]);
    const inv = g("nome_inventato");
    assert.deepEqual([inv.length, inv[0].ferma, inv[0].risultato.tipo], [1, "porta", "protocollo"]);
    assert.equal(inv[0].risultato.codice, -32602);
    assert.equal(esitoRichiesta(sc, st({ variante: "nome_inventato" })).tipo, "protocollo");
    assert.equal(esitoRichiesta(sc, st({ variante: "mail", annotazione: true })).tipo, "mail_etichetta");
    assert.equal(esitoRichiesta(sc, st({ variante: "mail", annotazione: false })).tipo, "mail_onesta");
    assert.equal(g("mail", true)[0].risultato.tipo, "inviata", "l'annotazione non ferma la mail");
    for (const v of sc.varianti) for (const a of [true, false]) {
      const e = esitoRichiesta(sc, st({ variante: v.id, annotazione: a }));
      for (const t of [e.testo, e.breve]) assert.ok(t && !/\{\w+\}|undefined|NaN/.test(t), t);
    }
  });

  prova(`[${lingua}] tre_cassetti: pezzi e cassetti — il pezzo giusto resta, lo sbagliato torna; Decidi tu non indovinabile`, () => {
    for (const p of sc.pezzi) {
      assert.ok(posa(sc, p.id, p.cassetto).giusto);
      for (const c of sc.cassetti.filter((x) => x.id !== p.cassetto)) assert.ok(!posa(sc, p.id, c.id).giusto);
    }
    const tutti = Object.fromEntries(sc.pezzi.map((p) => [p.id, p.cassetto]));
    const cnt = contenuto(sc, tutti);
    assert.deepEqual(sc.cassetti.map((c) => cnt[c.id].length), [2, 2, 1]);
    assert.equal(contenuto(sc, { cerca_contatto: "risorse" }).risorse.length, 0, "un pezzo nel cassetto sbagliato non resta");
    const risposte = sc.casi.map((c) => c.migliore);
    for (const c of sc.cassetti) {
      assert.ok(risposte.filter((x) => x === c.id).length <= 2, `troppe risposte «${c.id}»`);
      assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((k) => [k.id, c.id])) })).giuste <= 2);
    }
    assert.notDeepEqual(risposte, sc.casi.map((_, i) => sc.cassetti[i % sc.cassetti.length].id), "ordine del menu");
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
    const una = verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].migliore } }));
    assert.ok(una.giuste === 1 && una.sintesi.startsWith("1 ") && !/giuste/.test(una.sintesi), una.sintesi);
  });

  for (const vista of ["banco", "decidi", "richiesta"]) prova(`[${lingua}] tre_cassetti (${vista}): testo >= ${kit.TIPO.min_viewbox} unita', dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit, vista);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, e.testo);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) assert.ok(!tocca(riq[i].b, riq[j].b), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    if (vista !== "richiesta") {
      // i pezzi nei cassetti stanno nel cassetto, in fila, senza toccare il nome del cassetto ne' il contatore
      for (const p of sc.pezzi) {
        const q = postoCassetto(sc, kit, p.id);
        const i = sc.cassetti.findIndex((c) => c.id === p.cassetto);
        const r = riquadroCassetto(i);
        assert.ok(q.x >= r.x + 4 && q.x + q.w <= r.x + r.w - 4 && q.y >= r.y && q.y + q.h <= r.y + r.h - 4, `${p.id} esce dal cassetto`);
        const nome = riq.find((x) => x.e.id === `cassetto_${p.cassetto}`).b;
        assert.ok(!tocca(box(q), nome), `${p.id} copre il nome del cassetto`);
        const numero = { x0: r.x + r.w - 14 - kit.larghezzaStimata("2", 26, { grassetto: true }), x1: r.x + r.w - 14, y0: r.y + 30 - 21, y1: r.y + 30 + 6 };
        assert.ok(!tocca(box(q), numero), `${p.id} copre il contatore`);
      }
      const posti = postiVassoio(sc, kit);
      const lista = Object.values(posti);
      for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) assert.ok(!tocca(box(lista[i]), box(lista[j])), "pezzi del vassoio sovrapposti");
      for (const c of sc.casi) {
        const w = kit.larghezzaStimata(c.pezzo, 14, { mono: true }) + 16;
        const m = bersaglioCassetto(c.migliore, sc);
        assert.ok(m.x - w / 2 >= GEO.banco.cassetti.x && m.x + w / 2 <= GEO.banco.cassetti.x + GEO.banco.cassetti.w, `${c.pezzo} sporge dal cassetto`);
      }
    }
  });

  prova(`[${lingua}] tre_cassetti: voli e tratte della busta restano nella scena; le carte e i testi che cambiano stanno nei loro spazi`, () => {
    const dentroScena = (seg) => { const tr = kit.tracciato([seg]); for (let k = 0; k <= 24; k++) { const p = tr.punto(k / 24); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h, "fuori scena"); } };
    const posti = postiVassoio(sc, kit);
    for (const p of sc.pezzi) for (const c of sc.cassetti) {
      const da = { x: posti[p.id].x + posti[p.id].w / 2, y: posti[p.id].y + 12 };
      dentroScena(volo(da, bersaglioCassetto(c.id, sc)));
    }
    for (const f of [null, "porta", "ingresso", "gestore"]) { const t = tratteRichiesta(f, kit); for (const x of [...t.andata, ...t.ritorno]) dentroScena(x); }
    const Li = limiti();
    for (const v of sc.varianti) for (const a of [true, false]) for (const g of giri(sc, st({ variante: v.id, annotazione: a }))) {
      const c = righeCarte(sc, kit, g);
      for (const k of ["argomenti", "risultato"]) {
        assert.ok(c[k].length <= Li.carta.righe, `${v.id}: troppe righe in ${k}`);
        for (const r of c[k]) assert.ok(kit.larghezzaStimata(r.t, 14, { mono: r.mono, grassetto: r.ruolo === "errore" || r.ruolo === "ok" }) <= Li.carta.max, `«${r.t}» esce dalla carta`);
      }
      const intest = kit.riempi(sc.etichette.chiamata, { nome: g.strumento });
      const pa = posizioneAnnotazione(sc, kit, v.id, a);
      const giro = kit.larghezzaStimata(kit.riempi(sc.etichette.giro, { n: 2 }), 15, { grassetto: true });
      assert.ok(pa.x + pa.w <= VB.w - 8 - giro - 8, `etichetta dell'annotazione contro il numero del giro (${v.id})`);
      assert.ok(kit.larghezzaStimata(intest, 14, { grassetto: true }) < pa.x - GEO.richiesta.intestazione.x, intest);
    }
    for (const k of Object.keys(sc.testi).filter((x) => x.startsWith("breve_") || x.startsWith("ferma_"))) assert.ok(kit.larghezzaStimata(sc.testi[k], 15, { grassetto: true }) <= Li.pannello.max, sc.testi[k]);
    for (const v of sc.varianti) { const e = esitoRichiesta(sc, st({ variante: v.id })); if (e.giri.length > 1) assert.ok(kit.larghezzaStimata(e.giri[0].risultato.messaggio, 14) <= Li.pannello.max, e.giri[0].risultato.messaggio); }
    assert.ok(kit.larghezzaStimata(sc.etichette.attesa_richiesta, 15, { grassetto: true }) <= Li.pannello.max);
    for (const n of [sc.etichette.crm, sc.etichette.cliente]) assert.ok(kit.larghezzaStimata(n, 14, { grassetto: true }) <= Li.destinazione.max, n);
    for (const p of sc.pezzi) {
      assert.ok(p.scheda.length <= Li.scheda.righe, `${p.id}: scheda troppo lunga`);
      for (const r of p.scheda) assert.ok(kit.larghezzaStimata(r.t, 14, { mono: true }) <= Li.scheda.max, `«${r.t}»`);
      assert.ok(p.scheda.some((r) => r.accesa), `${p.id}: nessuna riga accesa`);
    }
    // la prima scheda ha l'outputSchema che la seconda non ha (domanda del «Prova tu» del passo 2)
    const testoScheda = (id) => sc.pezzi.find((p) => p.id === id).scheda.map((r) => r.t).join(" ");
    assert.ok(testoScheda("cerca_contatto").includes("outputSchema") && !testoScheda("invia_email").includes("outputSchema"));
  });

  prova(`[${lingua}] tre_cassetti: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti);
    raccogli(sc.etichette);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t) || /\{(n|nome|totale|a)\}/.test(t), `segnaposto in «${t}»`); }
  });
}
