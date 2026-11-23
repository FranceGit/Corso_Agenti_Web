// Prove della lezione P3.2 "Il punteggio dei lead: regole o modello?" riscritta con il kit (logica e geometria pure, IT ed EN).
import {
  valoriCriteri, contributi, punteggioRegole, fascia, calcola, binarioSotto, verifica, esitoPasso, testoFonte, disponi,
  FORMATI, geometriaEtichette, riquadroEtichetta, limiti, xBilancia,
} from "../../webapp/animazioni/punteggio_lead.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "punteggio_lead: le prove richiedono il kit nel contesto");
  const grezza = leggi("punteggio_lead.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const E = sc.etichette, T = sc.testi;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const st = (id, d = {}) => ({ ...seg(id).stato_animazione, ...d });
  const VB = FORMATI.unico.vb;
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);

  prova(`[${lingua}] punteggio_lead: segmenti con stesse chiavi, «Prova tu» con le finestre, riassunto in 3 frasi, ≤ 500 parole`, () => {
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const x of L.segmenti) {
      assert.equal(Object.keys(x.stato_animazione).sort().join(), chiavi, x.id);
      if (x.id !== "riassunto") { assert.ok(x.prova && /(finestra|window) [1-4]/.test(x.prova), `${x.id}: «Prova tu» senza finestre`); }
    }
    assert.deepEqual(L.segmenti.map((x) => x.id), ["regole", "vaghe", "criteri", "confronto", "mista", "riassunto"]);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const parole = L.segmenti.reduce((n, x) => n + x.narrazione.join(" ").split(/\s+/).length + (x.prova ? x.prova.split(/\s+/).length : 0), 0);
    assert.ok(parole <= 500, `${parole} parole`);
    for (const d of grezza.domande) assert.ok(L.segmenti.some((x) => x.id === d.segmento_aiuto), `domanda ${d.id}`);
  });

  prova(`[${lingua}] punteggio_lead: stato iniziale coerente (modello non ancora interpellato, nessuna marcatura)`, () => {
    const s = st("regole");
    assert.equal(s.llm, "nascosto");
    assert.equal(binarioSotto(s), "nascosto");
    assert.equal(s.cinque, false);
    assert.deepEqual(s.marcature, {});
    assert.ok(pulito(esitoPasso(sc, s)));
  });

  prova(`[${lingua}] punteggio_lead: i contributi sommano il punteggio; il peso del ruolo fa scendere Marco dalla fascia alta`, () => {
    for (const ld of sc.lead) {
      const c = contributi(sc, st("regole").pesi, ld);
      assert.equal(Math.round(c.reduce((n, x) => n + x.punti, 0)), punteggioRegole(sc, st("regole").pesi, ld));
      for (const v of Object.values(valoriCriteri(sc, ld))) assert.ok(v >= 0 && v <= 1);
    }
    const marco = sc.lead.find((x) => x.id === "marco");
    const s = st("regole");
    assert.equal(fascia(punteggioRegole(sc, s.pesi, marco), s.soglia_alta, s.soglia_media), "alta");
    const piu = { ...s.pesi, ruolo: sc.pesi.max };
    assert.notEqual(fascia(punteggioRegole(sc, piu, marco), s.soglia_alta, s.soglia_media), "alta");
  });

  prova(`[${lingua}] punteggio_lead: senza criteri il modello ammucchia tutti in fascia alta; con criteri i 5 tentativi si stringono`, () => {
    const r = calcola(sc, st("vaghe")).righe;
    const v = r.map((x) => x.vaghe);
    assert.ok(Math.max(...v) - Math.min(...v) <= 2 && r.every((x) => x.fVaghe === "alta"));
    const dav = sc.lead.find((x) => x.id === "davide"), mar = sc.lead.find((x) => x.id === "marta");
    const sc5 = (l, t) => Math.max(...l.llm[t].punti) - Math.min(...l.llm[t].punti);
    for (const l of [dav, mar]) assert.ok(sc5(l, "vaghe") > 20 && sc5(l, "esplicite") <= 3, l.nome);
    const s = st("criteri");
    const f = (l) => new Set(l.llm.esplicite.punti.map((p) => fascia(p, s.soglia_alta, s.soglia_media)));
    assert.deepEqual([...f(dav)], [...f(mar)]);
    assert.equal(f(dav).size, 1);
    assert.equal(sc.gemelli.davide, "marta");
    assert.ok(pulito(esitoPasso(sc, { ...s, cinque: true })));
  });

  prova(`[${lingua}] punteggio_lead: Decidi tu (confronto) coerente con le fonti e non indovinabile`, () => {
    const s = st("confronto");
    const dis = calcola(sc, s).righe.filter((r) => r.disaccordo);
    assert.ok(dis.length >= 4, `${dis.length} disaccordi`);
    const giuste = Object.fromEntries(dis.map((r) => [r.id, r.fonte === "nessuna" ? "inventa" : "aiuta"]));
    assert.ok(new Set(Object.values(giuste)).size === 2, "servono sia «aiuta» sia «inventa»");
    assert.equal(verifica(sc, { ...s, marcature: giuste }).giusti, dis.length);
    for (const v of ["aiuta", "inventa"]) {
      const c = verifica(sc, { ...s, marcature: Object.fromEntries(dis.map((r) => [r.id, v])) });
      assert.equal(c.giusti, 0, `risposta costante «${v}»`);
      assert.ok(c.costante && pulito(c.sintesi));
    }
    // l'ordine dell'elenco (alternato a partire da una delle due) non fa tutti i punti
    for (const primo of [0, 1]) {
      const alterna = Object.fromEntries(dis.map((r, i) => [r.id, ["aiuta", "inventa"][(i + primo) % 2]]));
      assert.ok(verifica(sc, { ...s, marcature: alterna }).giusti < dis.length, "alternanza");
    }
    for (const r of dis) assert.ok(pulito(testoFonte(sc, sc.lead.find((x) => x.id === r.id))));
    const uno = verifica(sc, { ...s, marcature: { [dis[0].id]: giuste[dis[0].id] } });
    assert.ok(uno.sintesi.includes("1") && !uno.costante);
  });

  prova(`[${lingua}] punteggio_lead: calibrazione con i clienti veri, il peso del ruolo cambia il contatore`, () => {
    const s = st("mista");
    const a = calcola(sc, s).accordo;
    assert.ok(a.mista >= a.regole, "la soluzione mista non indovina meno delle regole");
    const meno = calcola(sc, { ...s, pesi: { ...s.pesi, ruolo: sc.pesi.min } }).accordo;
    assert.ok(meno.regole !== a.regole || meno.mista !== a.mista, "togliere peso al ruolo cambia almeno un contatore");
    assert.ok(/illustrativ/i.test(esitoPasso(sc, s)));
    assert.ok(L.segmenti.find((x) => x.id === "mista").narrazione.join(" ").match(/illustrativ/i));
  });

  prova(`[${lingua}] punteggio_lead: testo in scena ≥ ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni, in ogni passo`, () => {
    for (const x of L.segmenti) {
      const s = x.stato_animazione;
      const et = geometriaEtichette(sc, kit, s);
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
        assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal suo riquadro`);
        if (e.larghezza_max) assert.ok(b.x1 - b.x0 <= e.larghezza_max, `«${e.testo}» più largo della sua fascia`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        const a = riq[i].b, c = riq[j].b;
        assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `${x.id}: «${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
    }
    // soglie estreme dei cursori: le tacche e i nomi delle fasce restano leggibili
    for (const [media, alta] of [[sc.soglia_media.min, sc.soglia_alta.min], [sc.soglia_media.max, sc.soglia_alta.max], [sc.soglia_media.max - 5, sc.soglia_media.max + 5]]) {
      if (media >= alta) continue;
      const et = geometriaEtichette(sc, kit, { ...st("regole"), soglia_media: media, soglia_alta: alta });
      const t = ["t0", "tm", "ta", "t100"].map((id) => riquadroEtichetta(et.find((e) => e.id === id), kit));
      for (let i = 1; i < t.length; i++) assert.ok(t[i].x0 >= t[i - 1].x1 - 0.5 || alta - media < 10, `tacche ${media}/${alta} si toccano`);
    }
    const Lm = limiti();
    for (const ld of sc.lead) {
      assert.ok(W(ld.nome, 15, { grassetto: true }) <= Lm.nome.max, ld.nome);
      assert.ok(W(ld.ruolo, 14) <= Lm.riga_scheda.max, ld.ruolo);
      assert.ok(W(ld.azienda, 14) <= Lm.riga_scheda.max, ld.azienda);
      for (const tipo of ["vaghe", "esplicite"]) {
        const p = ld.llm[tipo].punti;
        for (const t of [kit.riempi(E.riga_tentativi, { nome: ld.nome, min: Math.min(...p), max: Math.max(...p) }), kit.riempi(E.riga_uno, { nome: ld.nome, n: p[0] }), kit.riempi(E.riga_senza, { nome: ld.nome })])
          assert.ok(W(t, 14, { grassetto: true }) <= Lm.riga_bilancia.max, t);
      }
    }
    for (const t of [E.nota_presente, E.nota_assente]) assert.ok(W(t, 14, { grassetto: true }) <= Lm.riga_scheda.max, t);
    for (const t of [E.riga_regole, E.riga_modello, E.riga_mista, kit.riempi(E.indovina, { n: 10, tot: 10 })]) assert.ok(W(t, 15, { grassetto: true }) <= Lm.etichetta_binario.max, t);
    // cartello «nessuna fonte» sotto la scheda, a sinistra dei nomi delle fasce
    const fb = geometriaEtichette(sc, kit, st("confronto")).find((e) => e.id === "fascia_bassa");
    assert.ok(FORMATI.unico.scheda.x + W(E.nessuna_fonte, 14, { grassetto: true }) + 16 < riquadroEtichetta(fb, kit).x0, "«nessuna fonte» tocca il nome della fascia bassa");
    assert.ok(W(E.modello_nascosto, 14, { grassetto: true }) <= FORMATI.unico.binari.x1 - FORMATI.unico.binari.x0 - 8);
    assert.ok(xBilancia(100) - W(E.alta, 15, { grassetto: true }) - 60 > FORMATI.unico.bilancia.x0 + W(E.punteggio_regole, 14), "intestazione della bilancia");
  });

  prova(`[${lingua}] punteggio_lead: i pallini dei binari non si sovrappongono e restano nel loro binario (anche ammucchiati)`, () => {
    const B = FORMATI.unico.binari;
    for (const x of L.segmenti) for (const tipo of ["regole", "vaghe", "esplicite", "mista"]) {
      const r = calcola(sc, x.stato_animazione).righe;
      const punti = r.map((q) => (tipo === "regole" ? q.regole : tipo === "vaghe" ? q.vaghe : tipo === "esplicite" ? q.espl : q.mista));
      const pos = disponi(punti);
      for (let i = 0; i < pos.length; i++) {
        assert.ok(pos[i].x - B.r >= B.x0 - 0.01 && pos[i].x + B.r <= B.x1 + 0.01 && Math.abs(pos[i].y) + B.r <= B.alto / 2 + B.r, `${x.id}/${tipo}: pallino fuori`);
        for (let j = i + 1; j < pos.length; j++) assert.ok(Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) >= 2 * B.r, `${x.id}/${tipo}: pallini sovrapposti`);
      }
    }
    // i binari e la bilancia stanno nella scena e non toccano la banda
    assert.ok(B.y2 + B.alto / 2 + 24 < FORMATI.unico.banda.y && B.y1 - B.alto / 2 - 20 > FORMATI.unico.bilancia.y_riga2 + 24);
  });

  prova(`[${lingua}] punteggio_lead: banda e finestra 4 con testi completi (2 righe al massimo)`, () => {
    const testi = [];
    for (const x of L.segmenti) for (const lead of sc.lead.map((l) => l.id)) for (const cinque of [false, true]) testi.push(esitoPasso(sc, { ...x.stato_animazione, lead, cinque }));
    testi.push(T.ver_tutto, T.ver_costante, verifica(sc, st("confronto")).sintesi);
    for (const t of testi) { assert.ok(pulito(t), t); assert.ok(kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2, `banda: «${t}»`); }
    for (const x of L.segmenti.filter((q) => q.prova)) assert.ok(!/scende (in|a) (media|bassa)|drops to (medium|low)|si stringono|tighter/i.test(x.prova), `${x.id}: la prova anticipa l'esito`);
  });

  prova(`[${lingua}] punteggio_lead: ogni «Prova tu» dice dove agire (finestra 3, Prova) e poi dove guardare (finestra 2, Guarda)`, () => {
    const f3 = lingua === "it" ? "finestra 3 (Prova)" : "window 3 (Try)";
    const f2 = lingua === "it" ? "finestra 2 (Guarda)" : "window 2 (Watch)";
    for (const x of L.segmenti.filter((q) => q.prova)) {
      assert.ok(x.prova.startsWith(lingua === "it" ? "Nella finestra 3 (Prova)" : "In window 3 (Try)"), `${x.id}: il «Prova tu» non comincia dalla finestra 3`);
      assert.ok(x.prova.includes(f2) && x.prova.indexOf(f3) < x.prova.indexOf(f2), `${x.id}: manca «${f2}» dopo «${f3}»`);
      assert.ok(!/(finestra|window) 2[^.]*(clicca|click)/i.test(x.prova), `${x.id}: comando nella finestra 2`);
    }
  });
}
