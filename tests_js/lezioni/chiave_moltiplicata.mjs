// Prove della lezione PO9.3 "La chiave che si moltiplica" (logica pura e geometria, entrambe le lingue).
import { GRUPPI, esitoCopie, esitoPush, esitoOrdine, verifica, voloChiave, riquadroCarta, geometriaEtichette, spaziTesti, riquadroEtichetta, VIEWBOX, G } from "../../webapp/animazioni/chiave_moltiplicata.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "chiave_moltiplicata: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("chiave_moltiplicata.json"), lingua);
  const sc = L.scenario;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("copie").stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => seg(id).narrazione.join(" ");
  const tutte = Object.fromEntries(sc.correzioni.map((k) => [k, true]));

  prova(`[${lingua}] chiave_moltiplicata: passi validi, stesse chiavi, riassunto in 3 frasi, comandi per ogni scena`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.ok(GRUPPI[s.stato_animazione.scena], s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const k of Object.keys(GRUPPI)) assert.ok(L.segmenti.some((s) => s.stato_animazione.scena === k), k);
  });

  prova(`[${lingua}] chiave_moltiplicata: il «Prova tu» cita le finestre e i comandi veri, senza dare l'esito`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: nessuna finestra citata`);
      for (const t of Object.values(sc.testi)) assert.ok(!s.prova.includes(t.slice(0, 30)), `${s.id}: esito copiato`);
      // l'ordine giusto non sta nel «Prova tu»
      assert.ok(!sc.ordine_giusto.every((k) => s.prova.includes(sc.nomi_carte[k])), s.id);
    }
    assert.ok(seg("copie").prova.includes(sc.etichette.esegui));
    assert.ok(seg("incidente").prova.includes(sc.etichette.avvia));
    assert.ok(seg("trova_copia").prova.includes(sc.etichette.controlla));
  });

  prova(`[${lingua}] chiave_moltiplicata: nessuna chiave vera nei testi, esercizio 15 citato`, () => {
    const tutto = JSON.stringify(L);
    assert.ok(!/gsk_[A-Za-z0-9]{8,}/.test(tutto), "forma di chiave Groq nei testi");
    assert.ok(/15/.test(narr("cancello")) && /15/.test(sc.etichette.esercizio));
    assert.ok(narr("copie").includes(sc.file_sorgente));
  });

  prova(`[${lingua}] chiave_moltiplicata: ogni correzione spegne le sue copie; plurali corretti`, () => {
    const e0 = esitoCopie(sc, st({}));
    assert.equal(e0.n, 1 + sc.copie.length);
    assert.equal(esitoCopie(sc, st(tutte)).n, 0);
    assert.equal(esitoCopie(sc, st(tutte)).classe, "ok");
    for (const k of sc.correzioni) {
      const e = esitoCopie(sc, st({ [k]: true }));
      assert.ok(e.n < e0.n, k);
      for (const c of sc.copie) assert.equal(e.perCopia[c.id], c.correzione !== k, `${k}/${c.id}`);
    }
    const uno = esitoCopie(sc, st({ ...tutte, strumento: false }));
    assert.equal(uno.n, 1);
    assert.ok(!/\b1 (copie|copies)\b/.test(uno.testo), "plurale: 1 copia");
    for (const c of sc.copie) assert.ok(sc.correzioni.includes(c.correzione) && sc.tappe.includes(sc.tappa_copia[c.id]), c.id);
  });

  prova(`[${lingua}] chiave_moltiplicata: il controllo prima del push ferma il file`, () => {
    assert.ok(esitoPush(sc, st({ cancello: true })).fermo);
    assert.ok(!esitoPush(sc, st({ cancello: false })).fermo);
    assert.ok(esitoPush(sc, st({})).testo.includes(sc.file_prova));
  });

  prova(`[${lingua}] chiave_moltiplicata: rimedio, la revoca per prima chiude la finestra; la storia per ultima`, () => {
    const giusto = esitoOrdine(sc, st({ ordine: [...sc.ordine_giusto] }));
    assert.equal(giusto.caso, "giusto");
    assert.equal(giusto.ore, sc.ore_per_passo);
    const storiaPrima = esitoOrdine(sc, st({ ordine: ["pulisci_storia", "revoca", "nuova_chiave", "controlla_uso"] }));
    assert.equal(storiaPrima.caso, "tardi");
    assert.equal(storiaPrima.ore, 2 * sc.ore_per_passo);
    assert.equal(esitoOrdine(sc, st({ ordine: ["revoca", "pulisci_storia", "nuova_chiave", "controlla_uso"] })).caso, "storia");
    assert.equal(esitoOrdine(sc, st({ ordine: ["nuova_chiave", "controlla_uso", "pulisci_storia", "revoca"] })).ore, 4 * sc.ore_per_passo);
    assert.ok(!esitoOrdine(sc, st({ ordine: ["revoca", "revoca", "", ""] })).completo);
    for (const s of ["breve", "lunga"]) assert.ok(giusto.testo.includes(String(sc.giorni_scadenza.lunga)) || s);
    assert.ok(esitoOrdine(sc, st({ ordine: [...sc.ordine_giusto], scadenza: "breve" })).testo.includes(String(sc.giorni_scadenza.breve)));
    assert.equal(sc.ordine_giusto[0], "revoca");
    assert.equal(sc.ordine_giusto.at(-1), "pulisci_storia");
  });

  prova(`[${lingua}] chiave_moltiplicata: trova la copia, un solo file colpevole e non il primo`, () => {
    const colpevoli = sc.file_trova.filter((f) => f.chiave);
    assert.equal(colpevoli.length, 1);
    assert.notEqual(sc.file_trova[0].id, colpevoli[0].id);
    assert.ok(colpevoli[0].riga.includes(sc.valore_mostrato));
    for (const f of sc.file_trova.filter((x) => !x.chiave)) assert.ok(!f.riga.includes(sc.valore_mostrato), f.id);
    assert.ok(verifica(sc, st({ scelta: colpevoli[0].id })).giusto);
    assert.equal(verifica(sc, st({ scelta: sc.file_trova[0].id })).esito, "sbagliato");
    assert.equal(verifica(sc, st({ scelta: "" })).esito, "vuoto");
  });

  prova(`[${lingua}] chiave_moltiplicata: la scena 600x416 dà testo >= 13 px in tutte le zone misurate`, () => {
    for (const [w, hz] of [[560, 480], [611, 424], [714, 602], [804, 602], [788, 782], [1000, 680]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VIEWBOX) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });

  prova(`[${lingua}] chiave_moltiplicata: etichette fisse dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const riq = geometriaEtichette(sc, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, e.testo);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal riquadro`);
    }
    // le due etichette del contatore si alternano nello stesso posto: si confrontano solo con le altre
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (riq[i].e.alternativa && riq[j].e.alternativa && riq[i].e.alternativa !== riq[j].e.alternativa) continue;
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  prova(`[${lingua}] chiave_moltiplicata: ogni testo dinamico sta nel suo spazio`, () => {
    for (const t of spaziTesti(sc, kit)) {
      const righe = kit.aCapoPx(t.testo, t.px, t.max, { grassetto: t.grassetto, mono: t.mono });
      assert.ok(righe.length <= t.righe, `«${t.testo}»: ${righe.length} righe su ${t.righe}`);
      for (const r of righe) assert.ok(kit.larghezzaStimata(r, t.px, { grassetto: t.grassetto, mono: t.mono }) <= t.max + 0.5, `«${r}» più largo di ${t.max}`);
    }
  });

  prova(`[${lingua}] chiave_moltiplicata: carte, voli della chiave e pannello stanno nella scena senza toccarsi`, () => {
    const n = Math.max(sc.copie.length, sc.file_trova.length, sc.carte.length);
    for (let i = 0; i < n; i++) {
      const b = riquadroCarta(i);
      assert.ok(b.y + b.h < G.pannello.y, `carta ${i} sopra il pannello`);
      assert.ok(b.x > G.sorgente.x + G.sorgente.w, "colonna destra separata");
      if (i > 0) assert.ok(b.y >= riquadroCarta(i - 1).y + riquadroCarta(i - 1).h, "carte separate");
    }
    for (let i = 0; i < sc.copie.length; i++) { const tr = kit.tracciato(voloChiave(i)); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 40 && p.y <= G.pannello.y, `volo ${i}`); } }
    assert.ok(G.segreti.y > G.sorgente.y + G.sorgente.h && G.segreti.y + G.segreti.h < G.pannello.y);
    assert.ok(G.anello.y - G.anello.r > G.segreti.y + 22 && G.anello.y + G.anello.r < G.segreti.y + G.segreti.h);
    const P = G.push;
    assert.ok(P.commit.x + P.commit.w < P.controllo.x && P.controllo.x + P.controllo.w < P.repo.x && P.repo.x + P.repo.w <= G.pannello.x + G.pannello.w - 8);
    assert.ok(P.y > G.pannello.titolo_y + 4 && P.y + P.h <= G.pannello.y + G.pannello.h);
  });
}
