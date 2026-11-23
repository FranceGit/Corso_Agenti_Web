// Prove della lezione P5.2 "La linea che si arrotola" (logica e geometria pure, IT ed EN).
import { eventi, eventiFinoA, persa, statoSessione, compatta, turnoTaglio, prossimaMossa, fine, plurale, migliaia, quadroIniziale, AVVIO_AL_PASSO, riquadroTessera, posizioniCard, geometriaEtichette, riquadroEtichetta, limiti, segmentiPacchetto, segmentiFatto, segmentiCard, VIEWBOX, GEO } from "../../webapp/animazioni/linea_sessione.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "linea_sessione: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("linea_sessione.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const N = sc.turni.length;

  prova(`[${lingua}] linea_sessione: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    for (const id of ["eventi", "riavvio"]) assert.ok(seg(id), `passo citato dalle domande: ${id}`);
  });

  prova(`[${lingua}] linea_sessione: nella finestra 3 solo i comandi del passo, finestre citate per numero`, () => {
    for (const x of L.segmenti) {
      const s = x.stato_animazione;
      assert.ok(s.comandi[0] === "avvia", x.id);
      assert.equal(s.evento, "attiva", `${x.id}: si parte da una sessione viva`);
      if (x.prova) assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
    }
    assert.ok(seg("eventi").stato_animazione.comandi.includes("turni"));
    assert.ok(seg("compatta").stato_animazione.comandi.includes("strategia"));
    assert.ok(["aggressivo", "trigger"].every((c) => seg("aggressivo").stato_animazione.comandi.includes(c)) && seg("aggressivo").stato_animazione.aggressivo === false);
    assert.ok(["archivio", "riavvia"].every((c) => seg("riavvio").stato_animazione.comandi.includes(c)) && seg("riavvio").stato_animazione.archivio === "memoria");
    assert.ok(["memoria", "chiudi"].every((c) => seg("chiudi").stato_animazione.comandi.includes(c)) && seg("chiudi").stato_animazione.memoria.length === 0);
  });

  prova(`[${lingua}] linea_sessione: storia, stato e compattazione si comportano come dice la lezione`, () => {
    assert.ok(eventiFinoA(sc, 6) > 6 && eventiFinoA(sc, N) > eventiFinoA(sc, 6));
    assert.notDeepEqual(statoSessione(sc, 1), statoSessione(sc, 6), "lo stato cambia con i turni");
    for (const t of sc.turni) assert.ok(eventi(t).length >= 2 && eventi(t).length <= 4);
    const sCompatta = seg("compatta").stato_animazione;
    const nessuna = compatta(sc, { ...sCompatta, strategia: "nessuna" });
    assert.ok(!nessuna.scattata && nessuna.lunedi_nel_contesto);
    for (const strategia of ["ultimi", "tetto"]) {
      const c = compatta(sc, { ...sCompatta, strategia });
      assert.ok(c.scattata && c.token_contesto < c.token_archivio, strategia);
    }
    assert.equal(prossimaMossa(sc, { ...sCompatta, strategia: "ultimi" }).ok, false, "gli ultimi 10 turni perdono il turno 3");
    const esiti = new Set(["nessuna", "ultimi", "tetto", "riassunto"].map((strategia) => compatta(sc, { ...sCompatta, strategia }).tenuti.join()));
    assert.equal(esiti.size, 4, "le strategie tengono turni diversi");
    const riass = compatta(sc, { ...sCompatta, strategia: "riassunto" });
    assert.ok(riass.scattata && riass.capsula && riass.lunedi_nel_contesto && prossimaMossa(sc, { ...sCompatta, strategia: "riassunto" }).ok);
    const aggr = compatta(sc, { ...seg("aggressivo").stato_animazione, aggressivo: true });
    assert.ok(aggr.capsula.persi.some((f) => f.decisione) && !aggr.lunedi_nel_contesto);
    const momenti = new Set(["conteggio", "tempo", "evento"].map((trigger) => turnoTaglio(sc, { ...sCompatta, strategia: "riassunto", trigger })));
    assert.equal(momenti.size, 3, "i tre momenti della compattazione tagliano in punti diversi");
    assert.equal(prossimaMossa(sc, st({ turni: sc.turno_domanda - 1 })), null);
    assert.ok(persa({ evento: "riavviata", archivio: "memoria" }) && !persa({ evento: "riavviata", archivio: "database" }) && persa({ evento: "chiusa", archivio: "database" }));
  });

  prova(`[${lingua}] linea_sessione: Decidi tu sulle card della memoria non indovinabile`, () => {
    const s5 = { ...seg("chiudi").stato_animazione, evento: "chiusa" };
    const tutte = sc.memoria.map((m) => m.id);
    const utili = sc.memoria.filter((m) => !m.inutile).map((m) => m.id);
    assert.ok(!fine(sc, { ...s5, memoria: tutte }).perfetto, "tutte le card");
    assert.ok(!fine(sc, { ...s5, memoria: [] }).perfetto, "nessuna card");
    for (const id of tutte) assert.ok(!fine(sc, { ...s5, memoria: [id] }).perfetto, `solo ${id}`);
    assert.ok(fine(sc, { ...s5, memoria: utili }).perfetto);
    assert.ok(utili.length >= 2 && tutte.length > utili.length);
    assert.equal(fine(sc, { ...s5, evento: "attiva", memoria: utili }).sopravvive.length, 0, "senza chiusura non si giudica");
    assert.ok(plurale(T, "fine_scelta", 1, { utili: 1, totale: 3 }).includes("1"));
  });

  prova(`[${lingua}] linea_sessione: il «Prova tu» non anticipa il risultato; stato iniziale vuoto`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova), x.id);
      for (const k of ["mossa_ok", "mossa_lunedi", "b_mossa_ok", "b_mossa_lunedi", "riavvio_perso", "riavvio_salvo"]) assert.ok(!x.prova.includes(T[k]), `${x.id}: ${k}`);
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale(sc);
    assert.ok(q.tessere === 0 && q.eventi === 0 && q.token === 0);
    assert.deepEqual(q.stato, sc.stato_iniziale);
    assert.equal(migliaia(sc, 4020), lingua === "it" ? "4.020" : "4,020");
  });

  prova(`[${lingua}] linea_sessione: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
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
    // titoli dentro le loro colonne
    assert.ok(w(sc.etichette.col_archivio, 14, { grassetto: true }) <= GEO.tessere.dx + GEO.tessere.w);
    assert.ok(w(sc.etichette.col_contesto, 14, { grassetto: true }) <= GEO.contesto.w - 16);
    assert.ok(w(sc.etichette.col_memoria, 14, { grassetto: true }) <= GEO.memoria.w - 16);
    for (const c of sc.campi_stato) assert.ok(w(sc.etichette_stato[c], 14, { grassetto: true }) <= LI.nome_stato.max, c);
    // valori dello stato al massimo su 2 righe
    for (let n = 0; n <= N; n++) for (const v of Object.values(statoSessione(sc, n))) assert.ok(kit.aCapoPx(String(v), 14, LI.valore.max).length <= LI.valore.righe, String(v));
    // pillole del contesto
    for (const t of [plurale(T, "pill_capsula", 8), kit.riempi(T.pill_turni, { da: 12, a: 14 }), kit.riempi(T.pill_stato, { n: sc.campi_stato.length })]) assert.ok(w(t, 14, { grassetto: true }) <= LI.pill.max, t);
    for (const a of ["memoria", "database"]) assert.ok(w(plurale(T, "archivio_eventi", 99, { dove: sc.etichette[`archivio_${a}`] }), 14) <= LI.archivio.max, a);
    // tutte le card stanno nella memoria; titolo e card non si toccano
    const tutte = posizioniCard(sc, sc.memoria.map((m) => m.id), kit);
    assert.ok(tutte.at(-1).x + tutte.at(-1).w <= GEO.memoria.x + GEO.memoria.w - 6, "card fuori dalla memoria");
    assert.ok(GEO.memoria.y + 18 + 4 <= GEO.memoria.card_y);
    for (const k of ["b_mossa_ok", "b_mossa_lunedi", "b_persa"]) assert.ok(kit.aCapoPx(T[k], 14, LI.bolla.max).length <= LI.bolla.righe, k);
    assert.ok(kit.aCapoPx(kit.riempi(T.b_attesa, { n: sc.turno_domanda }), 14, LI.bolla.max).length <= 1);
    for (const t of [sc.etichette.sessione_persa, sc.etichette.sessione_chiusa]) assert.ok(kit.aCapoPx(t, 14, LI.nota.max, { grassetto: true }).length <= LI.nota.righe, t);
    assert.ok(w(kit.riempi(T.taglio, { n: 12 }), 14, { grassetto: true }) <= GEO.tessere.dx + GEO.tessere.w);
    // tessere: 14 nella colonna, sopra l'archivio, sigla e puntini dentro
    const ultima = riquadroTessera(N - 1);
    assert.ok(ultima.x + ultima.w <= GEO.modello.x - 8 && ultima.y + ultima.h <= GEO.taglio_y - 14);
    assert.ok(GEO.contesto.pill_y.stato + GEO.contesto.pill_h <= GEO.contesto.numero_y - 26 && GEO.contesto.token_y + 4 <= GEO.contesto.y + GEO.contesto.h);
  });

  prova(`[${lingua}] linea_sessione: voli del pacchetto, dei fatti e delle card dentro la scena`, () => {
    const dentro = (p) => p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h;
    const slot = posizioniCard(sc, sc.memoria.map((m) => m.id), kit);
    for (let i = 0; i < N; i++) for (const sg of [segmentiPacchetto(i), segmentiFatto(i), segmentiCard(i, slot[i % slot.length])]) {
      const tr = kit.tracciato(sg);
      for (let k = 0; k <= 20; k++) assert.ok(dentro(tr.punto(k / 20)), `turno ${i + 1}`);
    }
  });
}
