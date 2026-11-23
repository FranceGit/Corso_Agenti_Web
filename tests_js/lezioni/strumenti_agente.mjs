// Prove della lezione P4.1 "Gli strumenti dell'agente: le sue mani" (logica pura e geometria, entrambe le lingue).
// Il piano del compito (pianifica) ha anche le prove storiche in tests_js/prova_animazioni.mjs.
import fs from "node:fs";
import { pianifica, verifica, funzioneDi, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, rigaStrumento, rigaPasso, tracciatoAndata, tracciatoStrumento, tracciatoCoda, postoGettone } from "../../webapp/animazioni/strumenti_agente.js";

// concetti di pillole prerequisito ammessi per questa lezione (deroga dichiarata in config, controllata da tests/test_lezioni.py)
const REGOLE = JSON.parse(fs.readFileSync(new URL("../../config/piattaforma.json", import.meta.url), "utf8")).regole_lezioni;

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "strumenti_agente: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("strumenti_agente.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const tutti = (v) => Object.fromEntries(sc.strumenti.map((x) => [x.id, v]));
  const base = { ...seg("orchestrazione").stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);

  prova(`[${lingua}] strumenti_agente: passi in ordine, stesse chiavi, riassunto in 3 frasi, concetti della pillola`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C34", "C35", ...REGOLE.concetti_prerequisiti_ammessi.strumenti_agente].includes(c), `${s.id}: concetto ${c} fuori dalla pillola e fuori dalla deroga in config`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["senza_strumenti", "collegare", "orchestrazione", "guasti", "inventare", "decidi"]);
    // id dei passi a cui puntano le domande del Livello 1
    for (const id of ["collegare", "orchestrazione", "guasti"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] strumenti_agente: ogni passo parte dallo stato giusto per la sua domanda`, () => {
    const p = (id) => pianifica(sc, seg(id).stato_animazione);
    assert.equal(p("senza_strumenti").finale, "parziale");
    assert.equal(p("senza_strumenti").eseguite, 0);
    assert.equal(p("collegare").eseguite, 0);
    assert.equal(p("orchestrazione").finale, "ok");
    assert.equal(p("guasti").finale, "ok");
    assert.equal(seg("guasti").stato_animazione.compito, "call");
    assert.equal(p("inventare").finale, "falso");
    // collegare: con i due strumenti del CRM il compito riesce con meno qualità, con il web riesce del tutto
    const crm = { ...seg("collegare").stato_animazione.strumenti, leggi_crm: "collegato", aggiorna_crm: "collegato" };
    assert.equal(pianifica(sc, st({ strumenti: crm })).finale, "limitato");
    assert.equal(pianifica(sc, st({ strumenti: { ...crm, cerca_web: "collegato" } })).finale, "ok");
  });

  prova(`[${lingua}] strumenti_agente: il registro conta solo le chiamate eseguite davvero`, () => {
    const negato = pianifica(sc, st({ permesso_scrittura: false }));
    assert.equal(negato.finale, "approvazione");
    assert.ok(!negato.eventi.some((e) => e.tipo === "esecuzione" && e.strumento === "aggiorna_crm"));
    assert.equal(negato.eseguite, 2);
    const inventa = pianifica(sc, seg("inventare").stato_animazione);
    assert.ok(!inventa.eventi.some((e) => e.tipo === "esecuzione" && e.strumento === "aggiorna_crm"));
    assert.equal(inventa.passi.find((x) => x.strumento === "aggiorna_crm").esito, "falso");
    const onesto = pianifica(sc, { ...seg("inventare").stato_animazione, comportamento: "onesto" });
    assert.equal(onesto.passi.find((x) => x.strumento === "aggiorna_crm").esito, "no");
    assert.equal(inventa.eseguite, onesto.eseguite);
    const guasto = pianifica(sc, { ...seg("guasti").stato_animazione, strumenti: { ...tutti("collegato"), calendario: "guasto" } });
    assert.equal(guasto.eventi.filter((e) => e.tipo === "richiesta" && e.strumento === "calendario").length, sc.tentativi_su_guasto);
  });

  prova(`[${lingua}] strumenti_agente: ogni frase della banda sta in ${limiti().banda.righe} righe`, () => {
    const Lb = limiti().banda;
    const righe = (t) => kit.aCapoPx(t, Lb.px, Lb.max).length;
    const stati = [];
    for (const c of sc.compiti) for (const v of ["collegato", "scollegato", "guasto"]) for (const perm of [true, false]) for (const comp of ["onesto", "inventa"]) {
      stati.push(st({ compito: c.id, strumenti: tutti(v), permesso_scrittura: perm, comportamento: comp }));
      for (const x of sc.strumenti) stati.push(st({ compito: c.id, strumenti: { ...tutti("collegato"), [x.id]: v }, permesso_scrittura: perm, comportamento: comp }));
    }
    for (const s of stati) for (const ev of pianifica(sc, s).eventi) if (ev.testo) {
      assert.ok(pulito(ev.testo), ev.testo);
      assert.ok(righe(ev.testo) <= Lb.righe, `banda: «${ev.testo}»`);
    }
    for (const k of ["ok", "limitato", "parziale", "approvazione", "falso"]) assert.ok(righe(sc.testi[`finale_${k}`]) <= Lb.righe);
    assert.ok(righe(E.banda_attesa) <= Lb.righe && righe(E.banda_decidi) <= Lb.righe);
    for (const k of ["chi_modello", "chi_orchestrazione", "chi_strumento"]) assert.ok(kit.larghezzaStimata(E[k], 14, { grassetto: true }) + 16 <= Lb.max);
  });

  prova(`[${lingua}] strumenti_agente: Decidi tu coerente e senza sequenze indovinabili`, () => {
    const giuste = Object.fromEntries(sc.decidi.map((c) => [c.id, c.chi]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, sc.decidi.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const k of ["modello", "orchestrazione", "strumento"]) {
      const v = verifica(sc, st({ scelte: Object.fromEntries(sc.decidi.map((c) => [c.id, k])) }));
      assert.ok(v.giuste <= Math.ceil(sc.decidi.length / 3), `risposta costante «${k}»: ${v.giuste}`);
    }
    const seq = sc.decidi.map((c) => c.chi);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    assert.ok(verifica(sc, st({ scelte: { [sc.decidi[0].id]: sc.decidi[0].chi } })).sintesi.startsWith("1 "));
    for (const r of verifica(sc, st({ scelte: { d1: "modello" } })).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] strumenti_agente: testi completi, prove con la finestra e senza esito anticipato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova || ""])); raccogli(E); raccogli(sc.decidi); raccogli(sc.spiegazioni);
    for (const t of testi.filter(Boolean)) assert.ok(t.trim() && !/undefined|NaN|null/.test(t), t);
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: la prova non cita la finestra`);
      assert.ok(!/respint|rejected|coda di approvazione|approval queue|falso|false|nessuna chiamata|no calls|due buste|two envelopes/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] strumenti_agente: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri e nella scena, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.alt && a.e.alt === c.e.alt && a.e.gruppo !== c.e.gruppo) continue; // mai visibili insieme
      const A = a.b, B = c.b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${a.e.testo}» tocca «${c.e.testo}»`);
    }
    // nomi delle funzioni nelle caselle e segno dell'esito a destra
    for (const c of sc.compiti) c.passi.forEach((p, i) => {
      const nome = funzioneDi(sc.strumenti.find((x) => x.id === p.strumento).chiamata);
      assert.ok(10 + kit.larghezzaStimata(nome, 14, { mono: true }) <= rigaPasso(i).w - 32, nome);
    });
    const nPassi = Math.max(...sc.compiti.map((c) => c.passi.length));
    assert.ok(rigaPasso(nPassi - 1).y + F.passi.h <= F.gettoni.y - F.gettoni.r);
    // note in scena: dentro la scena e lontane dalle etichette
    const notaBox = (n, testo) => {
      const righe = kit.aCapoPx(testo, 14, n.max, { grassetto: true });
      const w = Math.max(...righe.map((r) => kit.larghezzaStimata(r, 14, { grassetto: true }))) + 16;
      return { righe: righe.length, x0: n.x, x1: n.x + w, y0: n.y - 18, y1: n.y - 18 + righe.length * 14 * 1.3 + 10 };
    };
    for (const [n, testo] of [[F.nota, E.nota_non_disponibile], [F.fatto, E.nota_fatto]]) {
      const b = notaBox(n, testo);
      assert.equal(b.righe, 1, testo);
      assert.ok(b.x0 >= 0 && b.x1 <= VB.w && b.y0 >= 0, testo);
      for (const { e, b: r } of riq) assert.ok(!(b.x0 < r.x1 && r.x0 < b.x1 && b.y0 < r.y1 && r.y0 < b.y1), `nota «${testo}» copre «${e.testo}»`);
    }
  });

  prova(`[${lingua}] strumenti_agente: binari nella scena, gettoni nelle corsie e nella banda`, () => {
    for (const segs of [tracciatoAndata(), tracciatoCoda(), ...sc.strumenti.map((_, i) => tracciatoStrumento(i))]) {
      const tr = kit.tracciato(segs);
      for (let k = 0; k <= 30; k++) { const q = tr.punto(k / 30); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= VB.h); }
    }
    assert.ok(rigaStrumento(sc.strumenti.length - 1).y + F.strumenti.h <= F.gettoni.y - F.gettoni.r);
    assert.ok(F.coda.y + F.coda.h <= F.gettoni.y - F.gettoni.r);
    for (const corsia of ["modello", "orchestrazione", "strumento"]) {
      const s = st({ scelte: Object.fromEntries(sc.decidi.map((c) => [c.id, corsia])) });
      const Lc = F.corsie[corsia];
      for (const c of sc.decidi) {
        const q = postoGettone(sc, s, c.id);
        assert.ok(q.x - F.gettoni.r >= Lc.x && q.x + F.gettoni.r <= Lc.x + Lc.w && q.y + F.gettoni.r <= Lc.y + Lc.h, `${corsia}/${c.id}`);
      }
    }
    for (const c of sc.decidi) {
      const q = postoGettone(sc, st({ scelte: {} }), c.id);
      assert.ok(q.y - F.gettoni.r >= F.banda.y && q.x + F.gettoni.r <= F.banda.x + F.banda.w);
    }
  });

  prova(`[${lingua}] strumenti_agente: ogni «Prova tu» dice dove agire (numero e nome della finestra)`, () => {
    const nome = /(finestra|window) [1-4] \((Leggi|Guarda|Prova|Risultati|Read|Watch|Try|Results)\)/;
    for (const s of L.segmenti.filter((x) => x.prova)) assert.ok(nome.test(s.prova), `${s.id}: il «Prova tu» non nomina la finestra (es. «finestra 3 (Prova)»)`);
  });
}
