// Prove della lezione P6.2 "Schemi di orchestrazione" (logica e geometria pure, IT ed EN).
import { piano, verifica, nodiDi, archiDi, quadroIniziale, AVVIO_AL_PASSO, plurale, geometriaEtichette, riquadroEtichetta, centro, riquadroNodo, arco, riquadroStriscia, riquadroContatore, slotColonna, slotVassoio, posizioniGettoni, VIEWBOX, GEO } from "../../webapp/animazioni/schemi_orchestrazione.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "schemi_orchestrazione: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("schemi_orchestrazione.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const E = sc.etichette;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const SCHEMI = ["sequenziale", "parallelo", "ciclo", "coordinatore"];

  prova(`[${lingua}] schemi_orchestrazione: passi validi (id citati dalle domande), stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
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
    for (const id of ["ciclo_critico", "coordinatore_handoff"]) assert.ok(seg(id), `${id}: passo citato dalle domande`);
    if (lingua === "en") assert.ok(JSON.stringify(L).toLowerCase().includes("handoff"));
  });

  prova(`[${lingua}] schemi_orchestrazione: comandi del passo coerenti con il «Prova tu», finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      const s = x.stato_animazione;
      assert.ok(/finestra \d|window \d/i.test(x.prova), x.id);
      assert.ok(s.scelta_schemi.includes(s.schema_attivo), x.id);
      if (s.vista === "assegna") { assert.deepEqual(s.comandi, ["assegna"]); assert.deepEqual(s.assegnazioni, {}); continue; }
      assert.ok(s.comandi.includes("avvia") && !s.comandi.includes("assegna"), x.id);
      if (s.scelta_schemi.length > 1) assert.ok(s.comandi.includes("schemi"), x.id);
    }
    assert.deepEqual(seg("sequenza_parallelo").stato_animazione.scelta_schemi, ["sequenziale", "parallelo"]);
    assert.equal(seg("sequenza_parallelo").stato_animazione.dipendenza, false);
    assert.ok(seg("ciclo_critico").stato_animazione.comandi.includes("uscita") && seg("ciclo_critico").stato_animazione.comandi.includes("giri"));
    assert.ok(seg("coordinatore_handoff").stato_animazione.comandi.includes("modo") && seg("coordinatore_handoff").stato_animazione.modo_coordinatore === "manager");
    assert.ok(seg("pausa_umana").stato_animazione.comandi.includes("pausa") && seg("pausa_umana").stato_animazione.pausa_umana === false);
  });

  prova(`[${lingua}] schemi_orchestrazione: tempi e chiamate, dipendenza, ciclo con uscita e limite, manager e passaggio di consegne`, () => {
    const seq = piano(sc, st({ schema_attivo: "sequenziale" })), par = piano(sc, st({ schema_attivo: "parallelo" }));
    assert.ok(par.tempo < seq.tempo, `parallelo ${par.tempo} < sequenziale ${seq.tempo}`);
    assert.equal(seq.tempo, nodiDi(sc, st({ schema_attivo: "sequenziale" })).reduce((t, n) => t + n.secondi, 0));
    const dip = piano(sc, st({ schema_attivo: "parallelo", dipendenza: true }));
    assert.equal(dip.esito, "esito_par_dipendenza"); assert.ok(dip.eventi.some((e) => e.tipo === "conflitto"));
    const c = (d) => piano(sc, st({ schema_attivo: "ciclo", ...d }));
    const ok = c({ segnale_uscita: true, max_giri: 3 });
    assert.equal(ok.esito, "esito_ciclo_ok"); assert.equal(ok.giri, sc.parametri.giro_approvato);
    const senza = c({ segnale_uscita: false, max_giri: 5 });
    assert.equal(senza.esito, "esito_ciclo_senza_uscita"); assert.equal(senza.giri, 5); assert.ok(senza.chiamate > ok.chiamate, "senza uscita si sprecano chiamate");
    const limite = c({ segnale_uscita: true, max_giri: 1 });
    assert.equal(limite.esito, "esito_ciclo_limite"); assert.equal(limite.giri, 1);
    assert.equal(limite.eventi.at(-1).nodo, "persona");
    const man = piano(sc, st({ schema_attivo: "coordinatore", modo_coordinatore: "manager" })), hand = piano(sc, st({ schema_attivo: "coordinatore", modo_coordinatore: "handoff" }));
    assert.equal(man.parla, "triage"); assert.equal(hand.parla, "ordini");
    assert.ok(hand.eventi.some((e) => e.tipo === "passa") && !man.eventi.some((e) => e.tipo === "passa"));
    for (const sid of SCHEMI) {
      const senzaP = piano(sc, st({ schema_attivo: sid })), conP = piano(sc, st({ schema_attivo: sid, pausa_umana: true }));
      assert.ok(!senzaP.eventi.some((e) => e.tipo === "attesa"));
      const i = conP.eventi.findIndex((e) => e.tipo === "attesa");
      assert.ok(i > 0 && conP.eventi[i + 1].tipo === "viaggio" && !conP.eventi.slice(i + 2).some((e) => e.tipo === "viaggio"), `${sid}: la pausa sta prima dell'ultima mossa`);
      for (const e of conP.eventi.filter((x) => x.tipo === "viaggio")) for (const [a, b] of e.archi) assert.ok(archiDi(sc, st({ schema_attivo: sid, dipendenza: false })).some(([x, y]) => x === a && y === b), `${sid}: arco ${a}>${b} disegnato`);
    }
    for (const e of dip.eventi.filter((x) => x.tipo === "viaggio")) for (const [a, b] of e.archi) assert.ok(archiDi(sc, st({ schema_attivo: "parallelo", dipendenza: true })).some(([x, y]) => x === a && y === b));
  });

  prova(`[${lingua}] schemi_orchestrazione: Decidi tu non indovinabile (schema costante, cicli, ordine dell'elenco)`, () => {
    const s5 = seg("scegli_schema").stato_animazione;
    const tutto = Object.fromEntries(sc.processi.map((p) => [p.id, p.giusto]));
    assert.equal(verifica(sc, { ...s5, assegnazioni: tutto }).giuste, sc.processi.length);
    assert.equal(verifica(sc, { ...s5, assegnazioni: tutto }).sintesi, T.ver_tutto_giusto);
    for (const r of SCHEMI) assert.ok(verifica(sc, { ...s5, assegnazioni: Object.fromEntries(sc.processi.map((p) => [p.id, r])) }).giuste <= 2, `sempre ${r}`);
    for (let k = 0; k < 4; k++) for (const v of [1, -1]) {
      const a = Object.fromEntries(sc.processi.map((p, i) => [p.id, SCHEMI[(((k + v * i) % 4) + 4) % 4]]));
      assert.ok(verifica(sc, { ...s5, assegnazioni: a }).giuste <= 2, `ciclo ${k} ${v}`);
    }
    assert.ok(plurale(T, "ver_punteggio", 1, { giuste: 1, totali: 6 }).includes("1"));
    for (const p of sc.processi) assert.ok(SCHEMI.includes(p.giusto) && p.quasi.every((q) => SCHEMI.includes(q) && q !== p.giusto), p.id);
  });

  prova(`[${lingua}] schemi_orchestrazione: il «Prova tu» non anticipa il risultato; stato iniziale a zero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.vista === "assegna", x.id);
      for (const k of ["esito_par_dipendenza", "esito_ciclo_ok", "esito_handoff", "esito_manager", "risposta_ordini"]) assert.ok(!x.prova.includes(T[k]), `${x.id} anticipa ${k}`);
    }
    assert.equal(AVVIO_AL_PASSO, false);
    const q = quadroIniziale();
    assert.ok(q.tempo === 0 && q.chiamate === 0 && q.giro === 0);
    for (const x of L.segmenti) assert.equal(x.stato_animazione.verificato, false);
  });

  prova(`[${lingua}] schemi_orchestrazione: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena, senza sovrapposizioni; i testi dinamici ci stanno`, () => {
    const dentro = (b, nome) => assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${nome}» fuori dalla scena`);
    const tocca = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
    const stati = [...SCHEMI.map((sid) => st({ schema_attivo: sid })), st({ schema_attivo: "parallelo", dipendenza: true }), st({ vista: "assegna" })];
    for (const s of stati) {
      const riq = geometriaEtichette(sc, s).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) { assert.ok(e.px >= kit.TIPO.min_viewbox); dentro(b, e.testo); }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) assert.ok(!tocca(riq[i].b, riq[j].b), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      if (s.vista === "assegna") continue;
      // nomi dentro il nodo; nodi dentro il palco, fra striscia e riga di stato, senza toccarsi
      const nodi = nodiDi(sc, s);
      for (const n of nodi) {
        assert.ok(kit.larghezzaStimata(n.nome, 14, { grassetto: true }) <= GEO.nodo.w - 12, `«${n.nome}» non sta nel nodo`);
        const r = riquadroNodo(s.schema_attivo, n.id);
        assert.ok(r.x >= 4 && r.x + r.w <= VIEWBOX.w - 4 && r.y > GEO.striscia.y + GEO.striscia.h + 8 && r.y + r.h < GEO.stato_y - 16, `${n.id} fuori dal palco`);
      }
      for (let i = 0; i < nodi.length; i++) for (let j = i + 1; j < nodi.length; j++) { const a = riquadroNodo(s.schema_attivo, nodi[i].id), b = riquadroNodo(s.schema_attivo, nodi[j].id); assert.ok(!tocca({ x0: a.x, x1: a.x + a.w, y0: a.y, y1: a.y + a.h }, { x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h }), `${nodi[i].id} tocca ${nodi[j].id}`); }
      for (const [a, b] of archiDi(sc, s)) { const tr = kit.tracciato(arco(s.schema_attivo, a, b)); for (let f = 0; f <= 1; f += 0.05) { const p = tr.punto(f); assert.ok(p.x >= 2 && p.x <= VIEWBOX.w - 2 && p.y > GEO.striscia.y + GEO.striscia.h && p.y < GEO.stato_y - 12, `${a}>${b} esce dal palco`); } }
    }
    // contatori, riga di stato, contesto
    for (let k = 0; k < 2; k++) { const q = riquadroContatore(k); assert.ok(q.x + q.w <= GEO.contesto.x - 4); assert.ok(kit.larghezzaStimata(E[["tempo", "chiamate"][k]], 14, { grassetto: true }) <= q.w - 16); }
    assert.ok(GEO.contesto.x + GEO.contesto.w <= VIEWBOX.w - 4 && GEO.contesto.y + GEO.contesto.h <= VIEWBOX.h - 4);
    assert.ok(kit.larghezzaStimata(E.giri_limite, 14, { grassetto: true }) <= GEO.contesto.w - 20 && kit.larghezzaStimata(E.parla, 14, { grassetto: true }) <= GEO.contesto.w - 20);
    assert.ok(kit.larghezzaStimata(kit.riempi(T.giro_di, { n: 5, max: 5 }), 26, { grassetto: true }) <= GEO.contesto.w - 20);
    for (const n of nodiDi(sc, st({ schema_attivo: "coordinatore" }))) assert.ok(kit.larghezzaStimata(n.nome, 26, { grassetto: true }) <= GEO.contesto.w - 20);
    assert.ok(kit.larghezzaStimata(kit.riempi(T.tempo, { n: 99 }), 26, { grassetto: true }) <= GEO.contatori.w[0] - 20);
    const nomiTutti = sc.schemi.flatMap((x) => [...x.nodi, ...Object.values(x.nodi_dipendenza || {})].map((n) => n.nome));
    const righe = [T.riga_insieme, T.riga_rifinisce, T.riga_attesa, T.riga_approva, T.riga_conflitto, T.riga_passa, T.domanda_cliente, kit.riempi(T.riga_critico, { n: 5 }), kit.riempi(T.riga_approvato, { n: 5 }),
      ...nomiTutti.flatMap((nome) => [kit.riempi(T.riga_parte, { nome }), kit.riempi(T.riga_lavora, { nome, n: 5 })]),
      ...["triage", "ordini"].map((id) => `${kit.riempi(T.riga_risponde, { nome: nodiDi(sc, st({ schema_attivo: "coordinatore" })).find((n) => n.id === id).nome })} ${T.risposta_ordini}`)];
    for (const r of righe) assert.ok(kit.larghezzaStimata(r, 14, { grassetto: true }) <= VIEWBOX.w - 24, `riga di stato troppo lunga: «${r}»`);
    assert.ok(GEO.stato_y + 4 < GEO.contatori.y);
    // nota «APPROVATO» sopra il critico, sotto la striscia
    const rc = riquadroNodo("ciclo", "critico");
    assert.ok(GEO.nota_approvato_y - 18 >= GEO.striscia.y + GEO.striscia.h && GEO.nota_approvato_y + 10 <= rc.y + 2);
    assert.ok(kit.larghezzaStimata(E.approvato, 14, { grassetto: true }) + 16 <= GEO.nodo.w);
    // striscia e gettoni
    for (let k = 0; k < 4; k++) { const r = riquadroStriscia(k); assert.ok(r.x + r.w <= VIEWBOX.w - 4); }
    for (const x of sc.schemi) assert.ok(kit.larghezzaStimata(x.breve, 14, { grassetto: true }) <= GEO.striscia.w - 16, x.breve);
    for (let k = 0; k < 4; k++) for (let m = 0; m < sc.processi.length; m++) { const p = slotColonna(k, m); const r = riquadroStriscia(k); assert.ok(p.x - GEO.gettone_r >= r.x + 4 && p.x + GEO.gettone_r <= r.x + r.w - 4 && p.y + GEO.gettone_r <= GEO.colonne_assegna.y + GEO.colonne_assegna.h - 4 && p.y - GEO.gettone_r >= GEO.colonne_assegna.y + 8); }
    for (let i = 0; i < sc.processi.length; i++) { const p = slotVassoio(i); assert.ok(p.x + GEO.gettone_r <= VIEWBOX.w - 4 && p.y + GEO.gettone_r <= VIEWBOX.h - 4 && p.y - GEO.gettone_r > GEO.vassoio.titolo_y + 6); }
    const pos = posizioniGettoni(sc, { ...base, assegnazioni: Object.fromEntries(sc.processi.map((p) => [p.id, "ciclo"])) }, false);
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) assert.ok(Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) >= 2 * GEO.gettone_r);
    assert.ok(centro("ciclo", "critico").x === GEO.colonne[1]);
  });
}
