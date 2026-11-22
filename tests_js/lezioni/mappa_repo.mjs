// Prove della lezione PO2.1 "La mappa del repo" (logica e geometria pure, entrambe le lingue).
import {
  apertura, esitoApertura, indiziTrovati, chiamateLlm, verifica, tappeLettura, fileDi, FORMATI, sceltaFormato, zone, riquadroChip, riquadroScheda,
  percorsoLead, filoLlm, filoIndizio, percorsoEsegui, geometriaEtichette, riquadroEtichetta, limiti, righeLente, conNumero,
} from "../../webapp/animazioni/mappa_repo.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "mappa_repo: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("mappa_repo.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi, E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);

  prova(`[${lingua}] mappa_repo: segmenti validi, stesse chiavi, comandi noti, riassunto in 3 frasi, id delle domande presenti`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      for (const g of seg.stato_animazione.comandi) assert.ok(sc.gruppi_comandi.includes(g), `${seg.id}: comando ${g}`);
      for (const id of seg.stato_animazione.aperti) fileDi(sc, id);
      if (seg.id !== "riassunto") { assert.ok(seg.prova && /(finestra|window) [1-4]/.test(seg.prova), `${seg.id}: prova con le finestre`); assert.ok(seg.stato_animazione.comandi.length > 0); }
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova);
    for (const id of ["mappa", "decidi_sintomo", "leggi_prima"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
    assert.ok(narr("decidi_sintomo").includes(String(sc.esercizio.numero)));
  });

  prova(`[${lingua}] mappa_repo: tappe in ordine, salti riconosciuti, indizi a due file, chiamate a llm`, () => {
    assert.deepEqual(tappeLettura(sc).map((t) => t.id), ["ingresso", "dipendenze", "configurazione", "flusso"]);
    const ordinata = apertura(sc, ["main", "requirements", "config", "scoring"]);
    assert.equal(ordinata.salti, 0); assert.ok(ordinata.completa);
    const salto = apertura(sc, ["scoring"]);
    assert.equal(salto.salti, 1); assert.equal(salto.passi[0].saltate[0].id, "ingresso");
    assert.equal(esitoApertura(sc, salto.passi[0]).classe, "avviso");
    assert.equal(esitoApertura(sc, apertura(sc, ["readme"]).passi[0]).classe, "neutro");
    assert.equal(indiziTrovati(sc, ["readme"]).length, 0, "un indizio a due file non si accende con un file solo");
    assert.ok(indiziTrovati(sc, ["readme", "llm"]).some((i) => i.id === "modello"));
    assert.equal(indiziTrovati(sc, L.segmenti.at(-1).stato_animazione.aperti).length, sc.indizi.length);
    assert.equal(indiziTrovati(sc, ["main", "requirements", "config"]).length, 3);
    assert.equal(sc.indizi.filter((i) => i.richiede.length === 2).length, 2);
    assert.equal(chiamateLlm(sc), 4);
    assert.ok(narr("indizi").split("•").length - 1 === sc.indizi.length);
    assert.equal(sc.attesa_lead_secondi, 6); assert.ok(narr("lead").includes("6"));
  });

  prova(`[${lingua}] mappa_repo: le righe citate sono quelle del repo (main.py, config.py, classificatore)`, () => {
    const riga = (id, n) => fileDi(sc, id).righe.find((r) => r.n === n);
    assert.ok(riga("main", 47).codice.includes("time.sleep(6)"));
    assert.ok(riga("config", 13).codice.includes("Settings()"));
    assert.ok(riga("classifier", 19).codice.includes('"Interested" in'));
    assert.ok(riga("classifier", 21).codice.includes('"Not Interested" in'));
    assert.ok(riga("llm", 33).codice.includes('return ""'));
    assert.ok(narr("lead").includes("56"));
  });

  prova(`[${lingua}] mappa_repo: Decidi tu, risposte non indovinabili e riscontro completo`, () => {
    const ids = sc.risposte_gioco.map((r) => r.id);
    const sequenza = sc.casi.map((c) => c.migliore);
    for (const m of sequenza) assert.ok(ids.includes(m));
    assert.ok(new Set(sequenza).size > 1, "non sempre la stessa risposta");
    const alterna = sequenza.every((m, i) => i === 0 || m !== sequenza[i - 1]);
    assert.ok(!alterna, "non un'alternanza perfetta");
    for (const r of ids) { const n = sequenza.filter((x) => x === r).length; assert.ok(n < sequenza.length - 1, `«${r}» per (quasi) tutte fa troppi punti`); }
    for (const c of sc.casi) for (const f of c.file) fileDi(sc, f);
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, { scelte: tutte }).giuste, sc.casi.length);
    assert.ok(verifica(sc, { scelte: {} }).righe.every((r) => r.esito === "vuoto"));
    const una = verifica(sc, { scelte: { k1: "difetto" } });
    assert.equal(una.sintesi, kit.riempi(T.ver_punteggio_1, { totali: sc.casi.length }));
  });

  prova(`[${lingua}] mappa_repo: il formato scelto rende il testo almeno di 13 px reali`, () => {
    assert.equal(sceltaFormato(611, 424), "compatto");
    assert.equal(sceltaFormato(804, 602), "alto");
    for (const [w, hz] of [[611, 424], [611, 523], [714, 602], [804, 602], [788, 782], [1000, 680]]) {
      const vb = FORMATI[sceltaFormato(w, hz)].vb;
      assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, vb) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
    }
  });

  for (const formato of Object.keys(FORMATI)) for (const vista of ["mappa", "decidi"]) prova(`[${lingua}] mappa_repo (${formato}, ${vista}): testo >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const VB = FORMATI[formato].vb;
    const riq = geometriaEtichette(sc, kit, formato, vista).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // zone e gettoni dentro la scena, gettoni dentro la loro zona, nessun gettone sopra un altro
    const Z = zone(sc, formato);
    for (const z of Object.values(Z)) assert.ok(z.x >= 0 && z.y >= 0 && z.x + z.w <= VB.w && z.y + z.h <= VB.h, JSON.stringify(z));
    const chips = sc.file.map((f) => ({ f, c: riquadroChip(sc, kit, f.id, formato) }));
    for (const { f, c } of chips) { const z = Z[f.tappa]; assert.ok(c.x >= z.x + 4 && c.x + c.w <= z.x + z.w - 4 && c.y >= z.y && c.y + c.h <= z.y + z.h, `${f.id} esce dalla zona`); }
    for (let i = 0; i < chips.length; i++) for (let j = i + 1; j < chips.length; j++) {
      const a = chips[i].c, b = chips[j].c;
      assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `${chips[i].f.id} tocca ${chips[j].f.id}`);
    }
    const rs = riquadroScheda(sc, formato);
    for (const { f, c } of chips) assert.ok(!(c.x < rs.x + rs.w && rs.x < c.x + c.w && c.y < rs.y + rs.h && rs.y < c.y + c.h), `la scheda copre ${f.id}`);
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] mappa_repo (${formato}): scheda, banda, lente e percorsi dentro la scena`, () => {
    const VB = FORMATI[formato].vb;
    const LM = limiti(sc, formato);
    for (const t of sc.lead.tappe) {
      assert.ok(kit.aCapoPx(t.valore, 14, LM.scheda.max, { grassetto: true }).length <= LM.scheda.righe_valore, `scheda: «${t.valore}»`);
      assert.ok(W(t.campo, 14) <= LM.scheda.max && W(sc.lead.nome, 14, { grassetto: true }) <= LM.scheda.max);
    }
    assert.ok(18 + 2 * LM.scheda.interlinea + LM.scheda.interlinea * (LM.scheda.righe_valore - 1) + 4 <= LM.scheda.h, "scheda troppo bassa");
    for (let i = 0; i < sc.casi.length; i++) for (const r of sc.risposte_gioco) for (const b of ["breve_giusto", "breve_sbagliato", "breve_vuoto"])
      assert.ok(W(`${kit.riempi(T.caso, { n: i + 1 })} · ${r.nome} · ${T[b]}`, 14, { grassetto: true }) <= LM.banda.max, "banda del verdetto");
    assert.ok(W(E.consegna_decidi, 14, { grassetto: true }) <= LM.banda.max);
    assert.ok(W(kit.riempi(T.ver_punteggio, { giuste: 5, totali: 6 }), 14, { grassetto: true }) <= LM.banda.max && W(T.ver_tutto_giusto, 14, { grassetto: true }) <= LM.banda.max);
    for (const f of sc.file) {
      const lente = righeLente(sc, kit, f.id, sc.file.map((x) => x.id), LM.lente.max);
      for (const r of lente.codice) assert.ok(W(r, 14, { mono: true }) + 50 <= LM.lente.max + 8, `lente ${f.id}: «${r}»`);
      assert.ok(W(lente.titolo, 15, { mono: true, grassetto: true }) + 140 <= LM.lente.max + 40, f.id);
      assert.ok(lente.altezza <= LM.lente.h, `lente ${f.id} troppo alta (${lente.altezza} > ${LM.lente.h})`);
    }
    for (const r of [sc.comando_avvio, ...sc.errore_avvio]) assert.ok(W(`$ ${r}`, 14, { mono: true }) <= LM.lente.max);
    const percorsi = [...percorsoLead(sc, kit, formato).tratti.flat(), ...sc.lead.tappe.filter((t) => t.chiama_llm).flatMap((t) => filoLlm(sc, kit, t.file, formato)),
      ...sc.indizi.filter((i) => i.richiede.length > 1).flatMap((i) => filoIndizio(sc, kit, i, formato)), ...percorsoEsegui(sc, kit, formato)];
    for (const seg of percorsi) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 4 && p.x <= VB.w - 4 && p.y >= 4 && p.y <= VB.h - 4, `percorso fuori: ${JSON.stringify(p)}`); } }
  });

  prova(`[${lingua}] mappa_repo: nessun segnaposto aperto, plurali corretti`, () => {
    for (const k of ["tappe_fatte", "salti"]) { assert.ok(!/\b1 tappe\b|\b1 steps\b/.test(conNumero(T, k, { n: 1 })), k); }
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.casi); raccogli(sc.indizi);
    for (const t of testi) assert.ok(t.trim() && !/\{\w+\}/.test(t), t);
  });
}
