// Prove della lezione P1.3 "Che cos'e' un agente AI" riscritta con il kit (logica pura e geometria, entrambe le lingue).
// Le prove storiche del piano (decisioni, script, guasto, limite) restano in tests_js/prova_animazioni.mjs.
import { pianifica, calcolaPunteggio, statoScheda, geometriaEtichette, riquadroEtichetta, formeFisse, limitiTesti, FORMATI, sceltaFormato, segmentiRaggio, riquadroStrumento } from "../../webapp/animazioni/ciclo_agente.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "ciclo_agente: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("ciclo_agente.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const piano = (d) => pianifica(sc, { ...base, ...d });
  // tutte le combinazioni significative dei comandi
  const combinazioni = [];
  for (const obiettivo of sc.obiettivi.map((o) => o.id))
    for (const modalita of ["agente", "script"])
      for (const [gia_cliente, crm_guasto] of [[false, false], [true, false], [false, true]])
        for (const ruolo of sc.lead.ruoli.map((r) => r.id))
          for (const visite of [sc.lead.visite.min, sc.lead.visite.max])
            for (const limite_giri of [sc.limite_giri.min, 2, sc.limite_giri.max])
              combinazioni.push({ ...base, obiettivo, modalita, gia_cliente, crm_guasto, ruolo, visite, limite_giri, ha_risposto: visite > 5 });

  prova(`[${lingua}] ciclo_agente: segmenti con stesse chiavi, «Prova tu» nei passi, riassunto finale in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca il «Prova tu»`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
    const parole = L.segmenti.reduce((n, s) => n + s.narrazione.join(" ").split(/\s+/).length + (s.prova ? s.prova.split(/\s+/).length : 0), 0);
    assert.ok(parole <= 500, `${parole} parole`);
    // gli aiuti delle domande del dimostratore puntano a segmenti esistenti
    for (const d of leggi("ciclo_agente.json").domande) assert.ok(L.segmenti.some((s) => s.id === d.segmento_aiuto), d.id);
  });

  prova(`[${lingua}] ciclo_agente: ogni combinazione produce eventi con testo, nota breve e giro, senza segnaposto`, () => {
    for (const st of combinazioni) {
      const p = pianifica(sc, st);
      assert.ok(p.eventi.length > 0 && p.esito.testo);
      for (const ev of p.eventi) {
        for (const t of [ev.testo, ev.breve]) assert.ok(typeof t === "string" && t && !/\{\w+\}|undefined|NaN/.test(t), `${JSON.stringify(st)}: «${t}»`);
        assert.ok(ev.giro >= 1 && ev.giro <= Math.max(st.limite_giri, 3), `giro ${ev.giro}`);
        if (ev.stazione === "agisce") assert.ok(sc.strumenti.some((x) => x.id === ev.strumento), ev.strumento);
      }
    }
  });

  prova(`[${lingua}] ciclo_agente: la scheda «Alfa» si trasforma (stato e colore) secondo quello che l'agente osserva`, () => {
    const stati = (d) => piano(d).eventi.filter((e) => e.lead).map((e) => e.lead.stato === "punteggio" ? e.lead.livello : e.lead.stato);
    assert.deepEqual(stati({ visite: 10, ruolo: "direttore", ha_risposto: true, dipendenti: 300 }), ["non_cliente", "caldo"]);
    assert.deepEqual(stati({ visite: 0, ruolo: "stagista" }), ["non_cliente", "freddo"]);
    assert.deepEqual(stati({ gia_cliente: true }), ["cliente"]);
    assert.deepEqual(stati({ crm_guasto: true }), ["errore"]);
    const ruoli = new Set(["sconosciuto", "non_cliente", "cliente", "errore"].map((s) => statoScheda(sc, { stato: s }).ruolo));
    assert.ok(ruoli.has("neutro") && ruoli.has("agente") && ruoli.has("errore"));
    for (const liv of ["freddo", "tiepido", "caldo"]) {
      const st = statoScheda(sc, { stato: "punteggio", punteggio: 42, livello: liv });
      assert.equal(st.ruolo, liv);
      assert.ok(st.testo.includes("42") && st.testo.includes(sc.livelli[liv]));
      assert.ok(kit.PALETTE[liv], `ruolo di colore ${liv} assente dalla palette`);
    }
    assert.equal(calcolaPunteggio(sc, { ...base, visite: 10, ruolo: "direttore", ha_risposto: true, dipendenti: 300 }).livello, "caldo");
  });

  prova(`[${lingua}] ciclo_agente: gli strumenti che si accendono dipendono dall'obiettivo`, () => {
    const caldo = { visite: 10, ruolo: "direttore", ha_risposto: true, dipendenti: 300 };
    const usati = (d) => [...new Set(piano(d).eventi.filter((e) => e.strumento).map((e) => e.strumento))].sort().join();
    assert.equal(usati({ ...caldo, obiettivo: "qualifica" }), "crm,web");
    assert.equal(usati({ ...caldo, obiettivo: "call" }), "calendario,crm,email,web");
    assert.equal(usati({ ...caldo, obiettivo: "ordine" }), "crm,web");
    assert.equal(usati({ modalita: "script" }), "calendario,email");
  });

  prova(`[${lingua}] ciclo_agente: le condizioni di arresto fermano il flusso (barriera al limite, guasto con avviso)`, () => {
    const lim = piano({ limite_giri: 1 });
    assert.ok(lim.fermatoDalLimite && lim.eventi.at(-1).stop && lim.eventi.at(-1).stazione === "ragiona");
    assert.ok(lim.eventi.at(-1).breve.includes("1"));
    const g = piano({ crm_guasto: true });
    assert.equal(g.esito.tipo, "avviso");
    assert.ok(g.eventi.some((e) => e.stazione === "osserva" && e.stato === "errore" && e.breve));
    assert.ok(!piano({}).fermatoDalLimite, "con il limite massimo il lavoro finisce");
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] ciclo_agente (${formato}): testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro il viewBox, senza sovrapposizioni`, () => {
    const VB = FORMATI[formato].vb;
    const et = geometriaEtichette(sc, kit, formato);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 4 && b.x1 <= VB.w - 4 && b.y0 >= 2 && b.y1 <= VB.h - 2, `«${e.testo}» fuori: ${JSON.stringify(b)}`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    const forme = formeFisse(sc, formato);
    for (const { e, b } of riq) for (const f of forme) {
      if (e.strumento && f.id === `strumento_${e.id}`) continue;
      assert.ok(!(b.x0 < f.x1 && f.x0 < b.x1 && b.y0 < f.y1 && f.y0 < b.y1), `«${e.testo}» copre ${f.id}`);
    }
    for (const f of forme) assert.ok(f.x0 >= 0 && f.x1 <= VB.w && f.y0 >= 0 && f.y1 <= VB.h, `${f.id} fuori dalla scena`);
    for (const e of et.filter((x) => x.strumento)) {
      const b = riquadroEtichetta(e, kit);
      assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal riquadro di ${e.id}`);
    }
    assert.ok(et.filter((x) => x.strumento && x.id === "web").length <= 2, "nome dello strumento in al massimo 2 righe");
    // i raggi verso gli strumenti restano nella scena e non attraversano le etichette
    sc.strumenti.forEach((st, i) => {
      const tr = kit.tracciato(segmentiRaggio(i, formato));
      for (let k = 0; k <= 40; k++) {
        const p = tr.punto(k / 40);
        assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h, `raggio ${st.id} fuori`);
        for (const { e, b } of riq) assert.ok(!(p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1), `il raggio verso ${st.id} attraversa «${e.testo}»`);
      }
      const r = riquadroStrumento(i, formato);
      assert.ok(Math.abs(tr.fine.x - r.x0) < 1 || Math.abs(tr.fine.y - r.y0) < 1, `il raggio arriva al bordo di ${st.id}`);
    });
  });

  prova(`[${lingua}] ciclo_agente: il formato scelto rende il testo almeno di 13 px reali nelle zone tipiche`, () => {
    assert.equal(sceltaFormato(560, 480), "alto");
    assert.equal(sceltaFormato(1000, 380), "largo");
    for (const [w, hz] of [[560, 480], [600, 700], [611, 376], [714, 560], [760, 520], [804, 560], [1000, 680], [900, 360], [1000, 400]]) {
      const f = FORMATI[sceltaFormato(w, hz)].vb;
      const px = kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, f);
      assert.ok(px >= kit.TIPO.min_px_reali - 0.01, `zona ${w}x${hz}: ${px.toFixed(1)} px`);
    }
  });

  prova(`[${lingua}] ciclo_agente: note della bolla (2 righe) e stati della scheda (1 riga) stanno nel loro spazio`, () => {
    const B = limitiTesti("alto").bolla, K = { max: Math.min(...Object.keys(FORMATI).map((f) => limitiTesti(f).scheda.max)), px: limitiTesti("alto").scheda.px };
    const brevi = new Set([sc.obiettivi.map((o) => o.nome)].flat());
    for (const st of combinazioni) for (const ev of pianifica(sc, st).eventi) brevi.add(ev.breve);
    for (const t of brevi) assert.ok(kit.aCapoPx(t, B.px, B.max).length <= B.righe, `bolla: «${t}»`);
    const stati = ["sconosciuto", "non_cliente", "cliente", "errore"].map((s) => statoScheda(sc, { stato: s }).testo)
      .concat(["freddo", "tiepido", "caldo"].map((l) => statoScheda(sc, { stato: "punteggio", punteggio: sc.punteggio.massimo, livello: l }).testo));
    for (const t of stati) assert.ok(kit.larghezzaStimata(t, K.px, { grassetto: true }) <= K.max, `scheda: «${t}»`);
    assert.ok(kit.larghezzaStimata(sc.lead.azienda, limitiTesti("alto").scheda_titolo.px, { grassetto: true }) <= limitiTesti("alto").scheda_titolo.max, sc.lead.azienda);
    for (const k of ["stop", "saltato", "giri", "suggerimento", "chiudi", "chiamate", "nessuna_chiamata", "apri_strumento", "di_max_breve"]) assert.ok(sc.etichette[k], `etichetta ${k}`);
  });
}
