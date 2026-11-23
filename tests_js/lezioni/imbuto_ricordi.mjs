// Prove della lezione P5.3 "L'imbuto dei ricordi" (logica e geometria pure, IT ed EN).
import { estrai, archivio, saluto, prossimaAzione, costi, recupera, verificaCassetti, frasePerBolla, plurale, quadroIniziale, AVVIO_AL_PASSO, yFrase, yCarta, puntiImbuto, riquadroCassetto, geometriaEtichette, riquadroEtichetta, limiti, segmentiFrase, segmentiCaduta, segmentiArchivio, segmentiContesto, segmentiCassetto, VIEWBOX, GEO } from "../../webapp/animazioni/imbuto_ricordi.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "imbuto_ricordi: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("imbuto_ricordi.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const TUTTI = sc.argomenti.map((a) => a.id);

  prova(`[${lingua}] imbuto_ricordi: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    for (const id of ["consolidamento", "cassetti"]) assert.ok(seg(id), `passo citato dalle domande: ${id}`);
  });

  prova(`[${lingua}] imbuto_ricordi: nella finestra 3 solo i comandi del passo, finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
    assert.ok(["argomenti", "trigger"].every((c) => seg("estrazione").stato_animazione.comandi.includes(c)));
    assert.ok(!seg("estrazione").stato_animazione.argomenti.includes("chiacchiere"), "le chiacchiere le accende chi studia");
    assert.ok(seg("tra_sessioni").stato_animazione.comandi.includes("memoria") && seg("tra_sessioni").stato_animazione.memoria);
    assert.ok(seg("consolidamento").stato_animazione.comandi.includes("consolidamento") && seg("consolidamento").stato_animazione.consolidamento);
    const r = seg("recupero").stato_animazione;
    assert.ok(r.vista === "recupero" && r.comandi.includes("manopole") && r.manopole.recency === 0 && r.manopole.importanza === 0);
    const c = seg("cassetti").stato_animazione;
    assert.ok(c.vista === "cassetti" && c.comandi.join() === "cassetti" && Object.keys(c.scelte).length === 0 && !c.verificato);
    for (const x of L.segmenti.filter((y) => y.stato_animazione.vista !== "cassetti")) assert.ok(x.stato_animazione.comandi.includes("avvia"), x.id);
  });

  prova(`[${lingua}] imbuto_ricordi: estrazione, memoria, consolidamento e recupero cambiano davvero l'esito`, () => {
    const s1 = seg("estrazione").stato_animazione;
    const n = (arg) => estrai(sc.frasi1, arg, "x").length;
    assert.ok(n([...s1.argomenti, "chiacchiere"]) === n(s1.argomenti) + 1 && n([]) === 0);
    const c = new Set(sc.trigger.map((t) => costi(sc, t.id).chiamate));
    assert.equal(c.size, sc.trigger.length);
    const s2 = seg("tra_sessioni").stato_animazione;
    assert.notEqual(saluto(sc, s2).testo, saluto(sc, { ...s2, memoria: false }).testo);
    assert.ok(saluto(sc, s2).ricordi.length >= 2 && saluto(sc, { ...s2, memoria: false }).ricordi.length === 0);
    const s3 = seg("consolidamento").stato_animazione;
    const con = prossimaAzione(sc, s3), senza = prossimaAzione(sc, { ...s3, consolidamento: false });
    assert.ok(con.esito === "ok" && senza.esito === "errore" && senza.conflitto && senza.usati.length === 2);
    assert.ok(archivio(sc, s3).some((x) => x.stato === "superata") && !archivio(sc, { ...s3, consolidamento: false }).some((x) => x.stato === "superata"));
    const s4 = seg("recupero").stato_animazione;
    const solo = recupera(sc, s4), tutte = recupera(sc, { ...s4, manopole: { rilevanza: 1, recency: 1, importanza: 1 } });
    assert.ok(solo.vecchi >= 1 && tutte.vecchi === 0 && solo.scelti.join() !== tutte.scelti.join());
    assert.equal(recupera(sc, { ...s4, manopole: { rilevanza: 0, recency: 0, importanza: 0 } }).scelti.length, 0);
  });

  prova(`[${lingua}] imbuto_ricordi: Decidi tu non indovinabile (cassetto fisso, alternato)`, () => {
    const ids = sc.cassetti.map((c) => c.id);
    const giusto = Object.fromEntries(sc.cassetti.map((c) => [c.id, c.giusto]));
    assert.equal(verificaCassetti(sc, { scelte: giusto }).giuste, ids.length);
    for (const k of ["dichiarativa", "procedurale"]) assert.ok(verificaCassetti(sc, { scelte: Object.fromEntries(ids.map((id) => [id, k])) }).giuste <= ids.length / 2, `sempre ${k}`);
    // con due cassetti e 3+3 ricordi l'alternanza fa sempre un numero pari di giuste: al massimo 4 su 6, mai il pieno
    for (const p of [0, 1]) assert.ok(verificaCassetti(sc, { scelte: Object.fromEntries(ids.map((id, i) => [id, (i + p) % 2 ? "procedurale" : "dichiarativa"])) }).giuste <= ids.length - 2, `alternato ${p}`);
    assert.equal(sc.cassetti.filter((c) => c.giusto === "dichiarativa").length, ids.length / 2, "tre fatti e tre procedure");
    assert.equal(verificaCassetti(sc, { scelte: {} }).giuste, 0);
    assert.equal(verificaCassetti(sc, { scelte: giusto }).sintesi, T.cas_tutto);
  });

  prova(`[${lingua}] imbuto_ricordi: il «Prova tu» non anticipa il risultato; stato iniziale coerente`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.vista === "cassetti", x.id);
      for (const k of ["saluto_con", "saluto_senza", "avviso_vecchio", "cas_tutto", "b_senza", "azione_senza", "azione_chiede"]) assert.ok(!x.prova.includes(T[k]), `${x.id}: ${k}`);
    }
    assert.equal(AVVIO_AL_PASSO, false);
    for (const x of L.segmenti) {
      const q = quadroIniziale(sc, x.stato_animazione);
      assert.ok(q.contesto.length === 0 && q.chiamate === 0, x.id);
      if (x.stato_animazione.vista === "sessione" && x.stato_animazione.sessione === 1) assert.deepEqual(q.carte, sc.crm.map((c) => c.id));
    }
    assert.ok(plurale(T, "chiamate_modello", 1).includes("1"));
  });

  prova(`[${lingua}] imbuto_ricordi: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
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
    const sinistra = riquadroEtichetta(et.find((e) => e.id === "titolo_sinistra"), kit);
    for (const k of ["titolo_s1", "titolo_s2", "titolo_recupero", "titolo_cassetti"]) assert.ok(sinistra.x0 + w(sc.etichette[k], 14, { grassetto: true }) <= GEO.imbuto.cx - w(sc.etichette.imbuto, 14, { grassetto: true }) / 2 - 6, k);
    for (const t of sc.trigger) assert.ok(w(plurale(T, "chiamate_modello", t.chiamate), 14, { grassetto: true }) <= GEO.archivio.x - GEO.frasi.x - GEO.frasi.w - 8, t.id);
    for (const f of [...sc.frasi1, ...sc.frasi2]) assert.ok(w(f.breve, 14, { grassetto: true }) <= LI.frase.max, f.breve);
    const carte = [...sc.crm.map((c) => c.carta), ...[...sc.frasi1, ...sc.frasi2].filter((f) => f.carta).map((f) => f.carta), ...sc.recupero.ricordi.map((r) => r.carta), ...sc.cassetti.map((c) => c.breve)];
    for (const t of carte) assert.ok(w(t, 14, { grassetto: true }) <= LI.carta.max, `card: «${t}»`);
    for (const t of carte) assert.ok(w(t, 14, { grassetto: true }) <= LI.chip.max, `chip: «${t}»`);
    for (const c of sc.cassetti) assert.ok(kit.aCapoPx(c.breve, 14, LI.voce.max).length <= LI.voce.righe, c.breve);
    for (const k of Object.keys(sc.nomi_cassetti)) assert.ok(kit.aCapoPx(sc.nomi_cassetti[k], 14, LI.testa.max, { grassetto: true }).length <= LI.testa.righe, k);
    const metas = [kit.riempi(sc.etichette.superata, { data: sc.date.s2 }), ...["crm", "s1", "s2"].map((d) => kit.riempi(T.meta_carta, { fonte: sc.etichette.fonte_dedotto, data: sc.date[d] })), ...sc.recupero.ricordi.map((r) => kit.riempi(T.meta_recupero, { eta: r.eta_testo, p: "2,55" }))];
    for (const t of metas) assert.ok(w(t, 14) <= LI.carta.max, t);
    // archivio: 7 card sopra la bolla; cassetti: 6 voci nello stesso cassetto ci stanno
    assert.ok(yCarta(sc.recupero.ricordi.length - 1) + GEO.archivio.h <= GEO.bolla.y - 4);
    assert.ok(GEO.cassetti.testa + (sc.cassetti.length - 1) * GEO.cassetti.voce_dy + GEO.cassetti.voce_h <= GEO.cassetti.h - 4);
    assert.ok(GEO.contesto.chip_y0 + 2 * GEO.contesto.chip_dy + GEO.contesto.chip_h <= GEO.contesto.y + GEO.contesto.h - 4);
    assert.ok(yFrase(5) + GEO.frasi.h <= GEO.contesto.y - 4 && puntiImbuto()[2][1] <= GEO.contesto.y - 20);
    // bolle: le frasi in scena stanno in 2 righe
    const misura = (t) => (kit.aCapoPx(t, 14, LI.bolla.max).length > 2 ? Infinity : 0);
    const s2 = seg("tra_sessioni").stato_animazione;
    const bolle = [frasePerBolla(saluto(sc, s2).parti, misura, 0), saluto(sc, { ...s2, memoria: false }).testo, T.b_senza, T.b_rinnovo_vuoto,
      ...["email", "telefono"].map((c) => kit.riempi(T.b_seguito, { canale: sc.canali[c] })), ...sc.recupero.ricordi.map((r) => `${T.rinnovo_inizio} ${r.uso}`)];
    for (const b of bolle) assert.ok(kit.aCapoPx(b, 14, LI.bolla.max).length <= LI.bolla.righe, b);
    assert.ok(kit.aCapoPx(T.memoria_spenta, 14, LI.nota.max, { grassetto: true }).length <= LI.nota.righe);
  });

  prova(`[${lingua}] imbuto_ricordi: percorsi dei gettoni dentro la scena`, () => {
    const dentro = (p) => p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h;
    const tutti = [segmentiCaduta()];
    for (let i = 0; i < 6; i++) tutti.push(segmentiFrase(i));
    for (let j = 0; j < 7; j++) { tutti.push(segmentiArchivio(j)); for (let k = 0; k < 3; k++) tutti.push(segmentiContesto(j, k)); }
    for (let j = 0; j < sc.cassetti.length; j++) for (const c of ["dichiarativa", "procedurale"]) tutti.push(segmentiCassetto(j, c, j));
    for (const sg of tutti) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) assert.ok(dentro(tr.punto(k / 20))); }
    assert.ok(riquadroCassetto(1).x + riquadroCassetto(1).w <= GEO.archivio.x - 6);
  });
}
