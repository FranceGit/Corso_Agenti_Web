// Prove della lezione P1.1 "Dal chatbot all'agente" (logica e geometria pure, entrambe le lingue).
import { confronta, valutaApprovazioni, verifica, quadroIniziale, AVVIO_AL_PASSO, plurale, geometriaEtichette, riquadroEtichetta, limiti, dispostaGettoni, postoCaso, riquadroStrumento, riquadroProposta, segmentiDiscesa, segmentiCavo, segmentiVolo, VIEWBOX, GEO } from "../../webapp/animazioni/chatbot_agente.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "chatbot_agente: le prove richiedono il kit nel contesto");
  const grezza = leggi("chatbot_agente.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;
  const seg = (id) => L.segmenti.find((x) => x.id === id);

  prova(`[${lingua}] chatbot_agente: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const x of L.segmenti) {
      assert.equal(Object.keys(x.stato_animazione).sort().join(), chiavi, x.id);
      if (x.id !== "riassunto") assert.ok(x.prova, `${x.id}: manca la prova`);
      n += x.narrazione.reduce((t, y) => t + parole(y), 0) + (x.prova ? parole(x.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
    // i passi citati dalle domande del livello 1 restano
    for (const id of ["due_corsie", "solo_testo", "azione", "senza_strumenti"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] chatbot_agente: comandi del passo coerenti con il «Prova tu», finestre citate per numero`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      const c = x.stato_animazione.comandi;
      assert.ok(/finestra \d|window \d/i.test(x.prova), `${x.id}: finestre per numero`);
      if (x.stato_animazione.vista === "decidi") { assert.deepEqual(c, ["decidi"]); continue; }
      assert.ok(c.includes("avvia"), x.id);
    }
    assert.ok(seg("solo_testo").stato_animazione.comandi.includes("richiesta"));
    assert.equal(confronta(sc, seg("solo_testo").stato_animazione).agente.tipo, "testo");
    assert.ok(seg("azione").stato_animazione.comandi.includes("approva"));
    assert.equal(confronta(sc, seg("azione").stato_animazione).agente.tipo, "azione");
    const ss = seg("senza_strumenti").stato_animazione;
    assert.ok(ss.comandi.includes("strumenti") && ss.strumenti === true, "gli strumenti li spegne chi studia");
  });

  prova(`[${lingua}] chatbot_agente: le due corsie (testo, azione, senza strumenti) e il conteggio dei passi`, () => {
    for (const r of sc.richieste) {
      const c = confronta(sc, st({ richiesta: r.id }));
      assert.equal(c.chatbot.passi, 1);
      if (r.tipo === "testo") { assert.equal(c.agente.tipo, "testo"); assert.equal(c.agente.passi, 1); assert.equal(c.agente.chiamate.length, 0); }
      else {
        assert.equal(c.agente.tipo, "azione");
        assert.equal(c.agente.passi, r.passi.length + 1);
        assert.equal(c.agente.proposte.length, 3);
        assert.ok(c.agente.proposte.some((p) => p.giusta === "scarta"), `${r.id}: manca il tranello`);
        const senza = confronta(sc, st({ richiesta: r.id, strumenti: false }));
        assert.equal(senza.agente.tipo, "senza"); assert.equal(senza.agente.passi, 1); assert.equal(senza.agente.chiamate.length, 0);
        assert.equal(senza.agente.esito.classe, "avviso");
      }
    }
    assert.notEqual(confronta(sc, st({ richiesta: "followup" })).agente.esito.testo, confronta(sc, st({ richiesta: "followup", strumenti: false })).agente.esito.testo);
  });

  prova(`[${lingua}] chatbot_agente: approvazioni — salvate solo le approvate, il tranello va scartato`, () => {
    for (const r of sc.richieste.filter((x) => x.tipo === "azione")) {
      const pr = r.proposte;
      const giuste = Object.fromEntries(pr.map((p, i) => [i, p.giusta]));
      const v = valutaApprovazioni(sc, pr, giuste);
      assert.ok(v.completo && v.tutte);
      assert.equal(v.salvate, pr.filter((p) => p.giusta === "approva").length);
      const tutteSi = valutaApprovazioni(sc, pr, Object.fromEntries(pr.map((p, i) => [i, "approva"])));
      assert.ok(!tutteSi.tutte, "approvare tutto non e' il controllo umano");
      const tutteNo = valutaApprovazioni(sc, pr, Object.fromEntries(pr.map((p, i) => [i, "scarta"])));
      assert.ok(!tutteNo.tutte);
      assert.equal(valutaApprovazioni(sc, pr, { 0: "approva" }).completo, false);
    }
    assert.throws(() => valutaApprovazioni(sc, sc.richieste[3].proposte, { 0: "forse" }));
  });

  prova(`[${lingua}] chatbot_agente: Decidi tu non indovinabile (risposta costante, alternata, vuota)`, () => {
    const casi = sc.decidi.casi;
    const tutte = (f) => verifica(sc, st({ scelte: Object.fromEntries(casi.map((c, i) => [c.id, f(i)])) }));
    assert.equal(tutte((i) => casi[i].giusto).giuste, casi.length);
    assert.equal(tutte((i) => casi[i].giusto).sintesi, T.ver_tutto_giusto);
    for (const v of ["chatbot", "agente"]) assert.ok(tutte(() => v).giuste <= casi.length / 2, `sempre ${v}`);
    for (const k of [0, 1]) assert.ok(tutte((i) => ((i + k) % 2 ? "agente" : "chatbot")).giuste < casi.length - 1, "alternando");
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    assert.ok(verifica(sc, st({ scelte: { [casi[0].id]: casi[0].giusto } })).sintesi.startsWith("1 ") || verifica(sc, st({ scelte: { [casi[0].id]: casi[0].giusto } })).sintesi.includes(" 1 "));
    assert.equal(new Set(casi.map((c) => c.giusto)).size, 2);
  });

  prova(`[${lingua}] chatbot_agente: il «Prova tu» non anticipa il risultato; plurali; nessun segnaposto aperto`, () => {
    for (const x of L.segmenti.filter((y) => y.prova)) {
      for (const k of ["esito_testo", "esito_senza_strumenti", "tutte_giuste", "chatbot_fine"]) assert.ok(!x.prova.includes(T[k]), `${x.id}: ${k}`);
      assert.ok(!/\b1 passo contro|1 step against/.test(x.prova), `${x.id}: conta anticipata`);
      assert.ok(/[?]/.test(x.prova) || x.stato_animazione.vista === "decidi", `${x.id}: meglio una domanda`);
    }
    assert.equal(plurale(T, "passi", 1), lingua === "it" ? "1 passo" : "1 step");
    assert.ok(plurale(T, "passi", 4).startsWith("4 "));
    assert.equal(plurale(T, "modifiche", 1), lingua === "it" ? "1 modifica" : "1 change");
    for (const r of sc.richieste) for (const strumenti of [true, false]) {
      const c = confronta(sc, st({ richiesta: r.id, strumenti }));
      for (const t of [c.agente.obiettivo, c.agente.esito.testo, ...c.agente.diario.map((d) => d.testo)]) assert.ok(t && !/\{\w+\}|undefined|NaN|\bnull\b/.test(t), t);
    }
  });

  prova(`[${lingua}] chatbot_agente: stato iniziale coerente, prima di «Avvia» contatori a zero e nulla in scena`, () => {
    assert.equal(AVVIO_AL_PASSO, false);
    for (const x of L.segmenti) {
      const q = quadroIniziale(sc, x.stato_animazione);
      assert.equal(q.passi_chatbot, 0); assert.equal(q.passi_agente, 0); assert.equal(q.modifiche, 0);
      assert.equal(q.osservazioni, 0); assert.equal(q.proposte, 0); assert.equal(q.fumetto, "");
      assert.deepEqual(x.stato_animazione.decisioni, {}, `${x.id}: nessuna decisione presa in partenza`);
      assert.equal(x.stato_animazione.verificato, false);
    }
    assert.equal(quadroIniziale(sc, st({ strumenti: false })).tagliati, true);
  });

  prova(`[${lingua}] chatbot_agente: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    for (const vista of ["corsie", "decidi"]) {
      const et = geometriaEtichette(sc, kit, vista);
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
      // le didascalie delle corsie non scendono sopra il fumetto e l'obiettivo
      for (const { e, b } of riq.filter((x) => x.e.id.startsWith("sotto_"))) assert.ok(b.y1 <= (e.id === "sotto_chatbot" ? GEO.fumetto.y : GEO.obiettivo.y) - 4, `«${e.testo}» troppo in basso`);
    }
  });

  prova(`[${lingua}] chatbot_agente: i testi dinamici ci stanno (richiesta, fumetti, obiettivo, gettoni, proposte, richieste del Decidi tu)`, () => {
    const LI = limiti();
    const w = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
    for (const r of sc.richieste) {
      assert.ok(w(r.nome, LI.richiesta.px, { grassetto: true }) <= LI.richiesta.max, r.nome);
      assert.ok(kit.aCapoPx(r.breve, 14, LI.fumetto.max).length <= LI.fumetto.righe, `fumetto «${r.breve}»`);
      for (const strumenti of [true, false]) {
        const c = confronta(sc, st({ richiesta: r.id, strumenti }));
        assert.ok(w(c.agente.obiettivo, 14, { grassetto: true }) <= LI.obiettivo.max, c.agente.obiettivo);
        if (c.agente.breve) assert.ok(kit.aCapoPx(c.agente.breve, 14, LI.fumetto_agente.max).length <= LI.fumetto_agente.righe);
      }
      if (r.tipo === "azione") {
        const g = dispostaGettoni(kit, r.passi.map((p) => p.fatto));
        assert.ok(g.every((x) => x.riga < LI.oss_righe && x.x1 <= GEO.oss.x1), "gettoni oltre le righe disponibili");
        assert.ok(g.at(-1).y1 <= GEO.proposte.y - 4, "gettoni sopra le proposte");
        for (const p of r.proposte) {
          assert.ok(w(p.riga1, 14, { grassetto: true }) <= LI.proposta.max, p.riga1);
          assert.ok(kit.aCapoPx(p.riga2, 14, LI.proposta_riga2.max).length <= LI.proposta_riga2.righe, p.riga2);
        }
      }
    }
    assert.ok(w(sc.etichette.richieste_decidi, LI.richiesta.px, { grassetto: true }) <= LI.richiesta.max);
    for (const c of sc.decidi.casi) {
      assert.ok(w(c.sigla, 14, { grassetto: true }) <= LI.caso.max, c.sigla);
      assert.ok(w(`${c.sigla} · ${sc.etichette.senza_risposta}`, 14, { grassetto: true }) <= LI.caso_vuoto.max);
    }
    assert.ok(w(sc.etichette.nessuna_modifica, 14) <= LI.crm.max && w(plurale(T, "modifiche", 3), 14) <= LI.crm.max);
    assert.ok(w(plurale(T, "passi", 4), 15, { grassetto: true }) <= LI.contatore.max);
    assert.ok(w(sc.etichette.nessuno_strumento, 14, { grassetto: true }) <= GEO.oss.x1 - GEO.oss.x0);
    assert.ok(w(sc.etichette.fine, 14, { grassetto: true }) + 20 <= GEO.corsia.chatbot.w - 8);
  });

  prova(`[${lingua}] chatbot_agente: tracciati e posti restano nella scena e nelle corsie`, () => {
    const dentro = (p) => p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h;
    const tutti = [...["chatbot", "agente"].map((c) => segmentiDiscesa(c)), ...[0, 1, 2].map((i) => segmentiCavo(i)), ...[0, 1, 2].map((i) => segmentiVolo(i))];
    for (const sgm of tutti) { const tr = kit.tracciato(sgm); for (let k = 0; k <= 20; k++) assert.ok(dentro(tr.punto(k / 20))); }
    for (const corsia of ["chatbot", "agente", "nessuna"]) for (let i = 0; i < sc.decidi.casi.length; i++) { const r = postoCaso(i, corsia); assert.ok(r.y1 <= GEO.corsia.chatbot.y + GEO.corsia.chatbot.h - 4); }
    for (let i = 0; i < 3; i++) { const a = riquadroStrumento(i), b = riquadroProposta(i); assert.ok(a.x1 <= VIEWBOX.w - 8 && b.y1 <= GEO.corsia.agente.y + GEO.corsia.agente.h); }
  });
}
