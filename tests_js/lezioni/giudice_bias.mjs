// Prove della lezione P7.4 "LLM come giudice e revisione umana" (logica pura e geometria, entrambe le lingue).
import { coppiaDi, giudizio, verdetto, esperti, segnali, vittorie, calibrazione, revisione, verifica, barre, altezzaCarta, inclinazione, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, riquadroVoce, riquadroSituazione, puntoGrafico } from "../../webapp/animazioni/giudice_bias.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "giudice_bias: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("giudice_bias.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("posizione").stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const sovrapposti = (A, B) => A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1;

  prova(`[${lingua}] giudice_bias: passi in ordine, stesse chiavi, riassunto in 3 frasi, concetti della pillola`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C65", "C66"].includes(c), `${s.id}: concetto ${c} fuori dalla pillola`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["coppia", "posizione", "lunghezza", "calibra", "decidi"]);
    for (const id of ["posizione", "lunghezza"]) assert.ok(seg(id), `passo ${id} citato dalle domande`);
  });

  prova(`[${lingua}] giudice_bias: la coppia d'esempio ha un vincitore chiaro e d'accordo con gli esperti`, () => {
    const s = seg("rubrica_coppie").stato_animazione;
    const cp = coppiaDi(sc, s.coppia);
    assert.equal(verdetto(sc, s, cp), "A");
    assert.equal(esperti(sc, cp), "A");
    const v = vittorie(sc, s);
    assert.equal(v.tot, sc.coppie.length);
    assert.ok(v.nuova > 0 && v.nuova < v.tot, "il tasso di vittorie non è 0% né 100%");
  });

  prova(`[${lingua}] giudice_bias: invertire l'ordine cambia il verdetto; la doppia valutazione lo rende incerto`, () => {
    const s = seg("posizione").stato_animazione;
    const cp = coppiaDi(sc, s.coppia);
    const ab = verdetto(sc, { ...s, ordine: "AB" }, cp), ba = verdetto(sc, { ...s, ordine: "BA" }, cp);
    assert.notEqual(ab, ba);
    assert.equal(ab, "A", "chi è letto per primo vince");
    assert.equal(ba, "B");
    assert.ok(segnali(sc, s, cp).posizione);
    assert.equal(verdetto(sc, { ...s, doppia: true }, cp), "incerto");
  });

  prova(`[${lingua}] giudice_bias: le frasi vuote spostano il verdetto; la regola sulla lunghezza lo riporta`, () => {
    const s = seg("lunghezza").stato_animazione;
    const cp = coppiaDi(sc, s.coppia);
    assert.equal(s.imbottitura, 0);
    assert.equal(verdetto(sc, s, cp), esperti(sc, cp), "senza frasi vuote il giudice concorda con gli esperti");
    const max = { ...s, imbottitura: sc.imbottitura.max };
    assert.notEqual(verdetto(sc, max, cp), esperti(sc, cp), "con le frasi vuote il giudice sbaglia");
    assert.ok(segnali(sc, max, cp).lunghezza);
    assert.equal(verdetto(sc, { ...max, regola_lunghezza: true }, cp), esperti(sc, cp));
    assert.ok(barre(sc, max, cp, "B").vuote > 0 && barre(sc, s, cp, "B").vuote === 0);
    // la bozza di A è dello stesso modello del giudice: il giudice diverso toglie la spinta
    assert.ok(giudizio(sc, s, cp, "AB").spinte.A.auto > 0);
    assert.equal(giudizio(sc, { ...s, giudice_diverso: true }, cp, "AB").spinte.A.auto, 0);
  });

  prova(`[${lingua}] giudice_bias: la rubrica scomposta stringe la nuvola e il giudice smette di essere generoso`, () => {
    const vaga = calibrazione(sc, "vaga"), scomp = calibrazione(sc, "scomposta");
    assert.equal(vaga.punti.length, sc.calibrazione.casi);
    assert.ok(scomp.accordo > vaga.accordo + 20, `${vaga.accordo} → ${scomp.accordo}`);
    assert.ok(vaga.media_giudice > vaga.media_esperti + 0.5, "con la rubrica vaga il giudice è generoso");
    assert.deepEqual(calibrazione(sc, "vaga"), vaga, "calibrazione deterministica");
    const r0 = revisione(sc, sc.campione.valori[0]), r1 = revisione(sc, sc.campione.valori.at(-1));
    assert.ok(r1.ore > r0.ore && r0.totale === sc.parametri.segnalati_giorno);
  });

  prova(`[${lingua}] giudice_bias: Decidi tu coerente e senza sequenze indovinabili`, () => {
    const giuste = Object.fromEntries(sc.situazioni.map((q) => [q.id, q.migliore]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, sc.ordine_situazioni.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    const A = sc.contromisure.map((c) => c.id);
    for (const a of A) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.ordine_situazioni.map((id) => [id, a])) })).giuste <= 1, `costante ${a}`);
    for (let k = 0; k < A.length; k++) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.ordine_situazioni.map((id, i) => [id, A[(i + k) % A.length]])) })).giuste <= 1, `ordine spostato di ${k}`);
    const quasi = sc.situazioni.find((q) => q.quasi.length);
    assert.equal(verifica(sc, st({ scelte: { [quasi.id]: quasi.quasi[0] } })).righe.find((r) => r.id === quasi.id).esito, "quasi");
    assert.ok(verifica(sc, st({ scelte: { [sc.ordine_situazioni[0]]: giuste[sc.ordine_situazioni[0]] } })).sintesi.includes("1"));
    for (const r of verifica(sc, st({ scelte: {} })).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] giudice_bias: testi completi, prove con la finestra e senza esito anticipato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova || ""])); raccogli(sc);
    for (const t of testi.filter(Boolean)) assert.ok(!/\bundefined\b|\bNaN\b|\bnull\b/.test(t), t);
    assert.ok(!/#[0-9a-f]{6}/i.test(JSON.stringify(sc)), "colori esadecimali nello scenario");
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: la prova non cita la finestra`);
      assert.ok(!/vince|wins|incert|uncertain|si stringe|tightens|da A a B|from A to B/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] giudice_bias: ogni frase della banda sta in ${limiti().banda.righe} righe`, () => {
    const Lb = limiti().banda;
    const righe = (t) => kit.aCapoPx(t, Lb.px, Lb.max).length;
    const frasi = [E.banda_coppia, E.banda_posizione, E.banda_lunghezza, E.banda_calibra, E.banda_decidi, T.legge_banda, T.posizione_banda, T.lunghezza_banda, T.auto_banda, T.incerto_banda, T.inverti_banda, T.calibra_prima, T.vaga_banda, T.scomposta_banda, T.ver_tutto_giusto, verifica(sc, st({ scelte: {} })).sintesi, T.tasso.replace("{tasso}", 67)];
    for (const cp of sc.coppie) for (const v of ["A", "B"]) frasi.push(T.vince_banda.replace("{verdetto}", T.verdetto_vince.replace("{lettera}", v).replace("{versione}", sc.versioni[v])).replace("{motivo}", T.rationale.replace("{vincente}", v).replace("{voce}", sc.voci[0].nome)));
    for (const f of frasi) { assert.ok(pulito(f), f); assert.ok(righe(f) <= Lb.righe, `banda: «${f}»`); }
  });

  prova(`[${lingua}] giudice_bias: schede, bilancia, rubrica e testi del centro nei loro spazi`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= F.banda.y - 2, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x + 4 && b.x1 <= e.riquadro.x + e.riquadro.w - 4, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.vista !== c.e.vista) continue;
      if (a.e.alt && a.e.alt === c.e.alt && a.e.gruppo !== c.e.gruppo) continue;
      assert.ok(!sovrapposti(a.b, c.b), `«${a.e.testo}» tocca «${c.e.testo}»`);
    }
    // schede: la più alta (frasi vuote al massimo e badge dello stesso modello) resta sopra la rubrica
    const coppiaLunghezza = seg("lunghezza").stato_animazione.coppia;
    for (const cp of sc.coppie) for (const l of ["A", "B"]) {
      const imb = cp.id === coppiaLunghezza ? sc.imbottitura.max : 0; // le frasi vuote esistono solo nel passo della lunghezza
      const h = altezzaCarta(sc, st({ imbottitura: imb }), cp, l, l === sc.stesso_modello);
      assert.ok(F.carta.y + h <= F.rubrica.y - 4, `${cp.id}/${l}: scheda troppo alta (${h})`);
      assert.ok(kit.larghezzaStimata(sc.versioni[l], 14, { grassetto: true }) <= F.carta.w - 44, sc.versioni[l]);
    }
    assert.ok(kit.larghezzaStimata(E.stesso_modello, 14) <= limiti().carta.max, E.stesso_modello);
    // la bilancia e i suoi piatti stanno fra le due schede
    const B = F.bilancia;
    assert.ok(B.x - B.braccio - B.piatto >= F.slot[0] + F.carta.w + 2 && B.x + B.braccio + B.piatto <= F.slot[1] - 2, "piatti fra le schede");
    const dy = B.braccio * Math.sin((B.max_gradi * Math.PI) / 180);
    assert.ok(B.y + dy + B.filo + B.numero + 4 <= F.verdetto_y[0] - 14, "numeri dei piatti sopra i verdetti");
    for (const s of [st({}), st({ ordine: "BA" }), st({ imbottitura: 3 })]) for (const cp of sc.coppie) assert.ok(Math.abs(inclinazione(sc, s, cp, giudizio(sc, s, cp, s.ordine))) <= B.max_gradi);
    // testi del centro (verdetti) fra le schede
    const Lc = limiti().centro;
    const centro = [E.in_attesa, E.legge, E.bias_pesano, E.pari, E.incerto, E.vince.replace("{lettera}", "A"), E.bias_posizione, E.bias_lunghezza, E.bias_auto, E.nome_giudice, E.nome_giudice_diverso];
    for (const o of [E.ordine_AB, E.ordine_BA]) for (const v of [E.vince.replace("{lettera}", "B"), E.pari]) centro.push(E.ordine_vince.replace("{ordine}", o).replace("{v}", v));
    for (const t of centro) assert.ok(kit.larghezzaStimata(t, 15, { grassetto: true }) <= Lc.max, `centro: «${t}»`);
    assert.ok(F.verdetto_y.at(-1) + 6 <= F.rubrica.y, "verdetti sopra la rubrica");
    // rubrica: nomi e voti nelle voci; sotto: regola e quadretti delle vittorie
    sc.voci.forEach((v, i) => {
      const r = riquadroVoce(i);
      assert.ok(r.x + r.w <= VB.w - 8 + 0.01, v.id);
      assert.ok(kit.larghezzaStimata(v.breve, 14, { grassetto: true }) <= limiti().voce.max, v.breve);
    });
    assert.ok(F.sotto.x + kit.larghezzaStimata(E.regola_scritta, 14, { grassetto: true }) + 20 <= VB.w - 8);
    const Q = F.sotto;
    const xt = Q.x + sc.coppie.length * (Q.quadro + Q.gap) + 8;
    assert.ok(xt + kit.larghezzaStimata(T.tasso_breve_fine.replace("{n}", 6).replace("{tot}", 6).replace("{tasso}", 100), 14, { grassetto: true }) <= VB.w - 8, "testo del tasso di vittorie");
    assert.ok(Q.y + Q.quadro <= F.banda.y - 4);
  });

  prova(`[${lingua}] giudice_bias: grafico della calibrazione, pannello e situazioni nei loro spazi`, () => {
    for (const r of ["vaga", "scomposta"]) for (const p of calibrazione(sc, r).punti) {
      const q = puntoGrafico(sc, p.esperti, p.giudice);
      assert.ok(q.x >= F.grafico.x0 && q.x <= F.grafico.x1 && q.y >= F.grafico.y0 && q.y <= F.grafico.y1, `${r}: punto fuori`);
    }
    assert.ok(F.grafico.x1 + 10 <= F.pannello.x);
    const Lp = limiti().pannello;
    const rv = revisione(sc, sc.campione.valori.at(-1));
    for (const t of [T.media_giudice.replace("{v}", "4,3"), T.media_esperti.replace("{v}", "2,9"), T.persone_campione.replace("{n}", rv.campione).replace("{perc}", 20), T.persone_segnalati.replace("{n}", rv.segnalati), T.persone_ore.replace("{ore}", "99,9")]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= Lp.max, t);
    assert.ok(F.pannello.y + 174 + 2 * 22 + 8 <= F.pannello.y + F.pannello.h - 30, "righe delle persone sopra la nota");
    sc.ordine_situazioni.forEach((id, i) => {
      const q = sc.situazioni.find((x) => x.id === id);
      assert.ok(kit.aCapoPx(q.testo, 14, limiti().situazione.max).length <= limiti().situazione.righe, q.testo);
      assert.ok(riquadroSituazione(i).y + F.situazione.h <= F.banda.y - 4, `situazione ${i}`);
    });
    for (const c of sc.contromisure) assert.ok(kit.larghezzaStimata(c.breve, 14, { grassetto: true }) <= F.situazione.pillola_w - 12, c.breve);
  });
}
