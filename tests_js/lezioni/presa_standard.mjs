// Prove della lezione P4.3 "Dal groviglio alla presa standard" (logica pura e geometria, entrambe le lingue).
import { soglieTappe, conto, contoDoppio, testoConto, testoFormula, testoDifferenza, costoSistema, costoApp, catalogo, serverConCatalogo, verifica, FORMATI, limiti, boxApp, boxSistema, boxClient, boxServer, tracciatoCavo, tracciatoPresa, tracciatoLinea, postoGettone, postoNota, geometriaEtichette, riquadroEtichetta } from "../../webapp/animazioni/presa_standard.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "presa_standard: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("presa_standard.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette, T = sc.testi;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);

  prova(`[${lingua}] presa_standard: passi in ordine, stesse chiavi, riassunto in 3 frasi, id delle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C38", "C39"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["groviglio", "standard", "ruoli", "catalogo", "fiducia", "decidi"]);
    for (const id of ["fiducia", "ruoli"]) assert.ok(seg(id), id);
  });

  prova(`[${lingua}] presa_standard: N×M senza standard, N+M con lo standard, un solo server per un sistema in più`, () => {
    assert.equal(conto(st({ standard: false })).pezzi, sc.app_base * sc.sistemi_base);
    assert.equal(conto(st({ standard: true })).pezzi, sc.app_base + sc.sistemi_base);
    assert.equal(conto(st({ standard: true, sistemi: 5 })).pezzi - conto(st({ standard: true })).pezzi, costoSistema(st({})).con);
    assert.equal(conto(st({ standard: false, sistemi: 5 })).pezzi - conto(st({ standard: false })).pezzi, costoSistema(st({})).senza);
    assert.equal(conto(st({ standard: true, app: 4 })).pezzi - conto(st({ standard: true })).pezzi, costoApp(st({})).con);
    assert.equal(conto(st({ standard: false, app: 4 })).pezzi - conto(st({ standard: false })).pezzi, costoApp(st({})).senza);
    for (const std of [true, false]) for (let n = 1; n <= sc.app.length; n++) for (let m = 1; m <= sc.sistemi.length; m++) {
      const s = st({ standard: std, app: n, sistemi: m });
      for (const lato of ["senza", "con"]) assert.ok(pulito(testoConto(sc, s, lato)) && pulito(testoFormula(sc, s, lato)));
      assert.ok(pulito(testoDifferenza(sc, s)));
    }
    assert.throws(() => testoFormula(sc, st({}), "boh"));
    assert.ok(seg("groviglio").narrazione.some((n) => n.includes("12")));
    assert.ok(seg("standard").narrazione.some((n) => /3 \+ 4 = 7/.test(n)));
  });

  prova(`[${lingua}] presa_standard: contatore doppio, i due conti sempre insieme e la differenza che cresce con app e sistemi`, () => {
    // i due conti non dipendono dallo standard acceso o spento: si vedono sempre affiancati
    for (const std of [true, false]) {
      const d = contoDoppio(st({ standard: std }));
      assert.deepEqual(d, { senza: sc.app_base * sc.sistemi_base, con: sc.app_base + sc.sistemi_base, differenza: sc.app_base * sc.sistemi_base - sc.app_base - sc.sistemi_base });
    }
    // aggiungendo un'app o un sistema (fino a tutti quelli dello scenario) la differenza cresce sempre
    let prima = contoDoppio(st({})).differenza;
    for (let m = sc.sistemi_base + 1; m <= sc.sistemi.length; m++) { const d = contoDoppio(st({ sistemi: m })).differenza; assert.ok(d > prima, `sistemi ${m}`); prima = d; }
    prima = contoDoppio(st({})).differenza;
    for (let n = sc.app_base + 1; n <= sc.app.length; n++) { const d = contoDoppio(st({ app: n })).differenza; assert.ok(d > prima, `app ${n}`); prima = d; }
    // nei passi che contano i collegamenti ci sono i comandi per aggiungere app e sistemi
    for (const id of ["groviglio", "standard"]) assert.ok(/«[^»]+»[^«]*«[^»]+»/.test(seg(id).prova), `${id}: il «Prova tu» nomina i due comandi`);
    assert.ok(pulito(E.aggiungi_app) && pulito(E.aggiungi_sistema) && pulito(E.in_uso));
    // banda: costo di un pezzo in più + differenza, al massimo 2 righe in ogni combinazione raggiungibile
    for (let n = sc.app_base; n <= sc.app.length; n++) for (let m = sc.sistemi_base; m <= sc.sistemi.length; m++) {
      const s = st({ app: n, sistemi: m });
      for (const costo of [kit.riempi(T.costo_sistema, costoSistema(s)), kit.riempi(T.costo_app, costoApp(s))]) {
        const testo = `${costo} ${testoDifferenza(sc, s)}`;
        assert.ok(kit.aCapoPx(testo, 14, limiti().banda.max).length <= 2, testo);
      }
      // numero e formula stanno nel loro riquadro del contatore doppio
      for (const lato of ["senza", "con"]) {
        const n2 = String(contoDoppio(s)[lato]);
        assert.ok(F.doppio.numero_dx + kit.larghezzaStimata(n2, 28, { grassetto: true }) + 4 <= F.doppio.unita_dx, `numero ${n2}`);
        assert.ok(10 + kit.larghezzaStimata(testoFormula(sc, s, lato), 14, { mono: true }) <= F.doppio.w - 8, testoFormula(sc, s, lato));
      }
    }
    // il contatore doppio sta sopra le scatole e non tocca i titoli delle colonne
    assert.ok(F.doppio.y + F.doppio.h < F.app.y && F.doppio.y + F.doppio.h < F.sistema.y);
  });

  prova(`[${lingua}] presa_standard: livello introduttivo coerente con la specifica delle lezioni O4`, () => {
    const testi = JSON.stringify([L.segmenti, sc.passi, sc.ruoli, sc.decidi]);
    assert.ok(!/initialize|stretta di mano|handshake|linea aperta|tiene aperta|keeps the line open|sessione|session/i.test(testi), "flusso superato nelle frasi della lezione");
    assert.equal(sc.passi.length, 6);
    assert.ok(/MCP/.test(seg("standard").narrazione.join(" ")));
  });

  prova(`[${lingua}] presa_standard: catalogo, diffusione datata, etichette dichiarate da un server non fidato`, () => {
    for (const x of serverConCatalogo(sc)) {
      const cat = catalogo(sc, st({ server_aperto: x.id }));
      assert.deepEqual(cat.map((c) => c.id), ["strumenti", "risorse", "prompt"]);
      assert.ok(cat.every((c) => c.voci.every((v) => !v.dichiarata)));
      const nf = catalogo(sc, st({ server_aperto: x.id, non_fidato: true }));
      assert.ok(nf[0].voci.filter((v) => v.etichetta).every((v) => v.dichiarata));
    }
    assert.ok(sc.diffusione.strumenti > sc.diffusione.risorse && sc.diffusione.strumenti > sc.diffusione.prompt);
    assert.ok(/2025/.test(E.diffusione_titolo) && /2025/.test(T.fonte_diffusione));
  });

  prova(`[${lingua}] presa_standard: Decidi tu senza sequenze indovinabili, prove senza esito`, () => {
    const giuste = Object.fromEntries(sc.decidi.map((c) => [c.id, c.chi]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, sc.decidi.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const r of ["host", "client", "server"]) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.decidi.map((c) => [c.id, r])) })).giuste <= Math.ceil(sc.decidi.length / 3), r);
    const seq = sc.decidi.map((c) => c.chi);
    for (const p of [1, 2, 3]) assert.ok(seq.some((x, i) => i >= p && x !== seq[i - p]), `periodo ${p}`);
    assert.ok(verifica(sc, st({ scelte: { r1: "host" } })).sintesi.startsWith("1 "));
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/\b(4|uno|one|1) (cavi|cables|server)\b|scende|goes down|dichiarat|claimed/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
    for (const p of sc.passi) assert.ok(kit.aCapoPx(p.testo, 14, limiti().banda.max).length <= 2, p.testo);
    for (const t of [E.banda_decidi, E.attesa_tappe, T.fonte_diffusione, T.standard_non_basta, ...[1, 2, 3].map((k) => riempiC(k))]) assert.ok(kit.aCapoPx(t, 14, limiti().banda.max).length <= 2, t);
    function riempiC(k) { return T.costo_sistema.replace("{senza}", k).replace("{con}", 1); }
    // «Prova tu»: dice dove agire, con il numero e il nome della finestra
    for (const s of L.segmenti.filter((x) => x.prova)) assert.ok(/(finestra|window) 3 \((Prova|Try)\)/.test(s.prova), `${s.id}: il «Prova tu» non dice «finestra 3 (Prova)»`);
  });

  prova(`[${lingua}] presa_standard: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    const insieme = (a, c) => a.vista === c.vista && !(a.alt && a.alt === c.alt && a.gruppo !== c.gruppo);
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (!insieme(riq[i].e, riq[j].e)) continue;
      const A = riq[i].b, B = riq[j].b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // targhette delle etichette dentro la colonna, note in fondo alle colonne senza coprire voci
    for (const x of serverConCatalogo(sc)) for (const [j, k] of ["strumenti", "risorse", "prompt"].entries()) x.catalogo[k].forEach((v, q) => {
      const y1 = F.colonne.y + 98 + q * 50;
      assert.ok(y1 <= F.colonne.y + F.colonne.h - 32, `${x.id}/${k}/${q}: la voce arriva sulla nota`);
      if (v.etichetta) assert.ok(kit.larghezzaStimata(E[`etichetta_${v.etichetta}`], 14) + 16 <= F.colonne.w - 20);
    });
    for (const [k, testo] of [["prompt", E.prompt_raramente], ["dichiarata", E.solo_dichiarazione]]) {
      const p = postoNota(k);
      assert.ok(kit.larghezzaStimata(testo, 14, { grassetto: true }) <= p.max, testo);
    }
  });

  prova(`[${lingua}] presa_standard: scatole, cavi, prese e gettoni dentro la scena`, () => {
    for (let i = 0; i < sc.app.length; i++) { const a = boxApp(i), c = boxClient(i); assert.ok(a.y + a.h <= F.rotaia.y2 && c.x + c.w < F.rotaia.x); }
    for (let j = 0; j < sc.sistemi.length; j++) { const b = boxSistema(j), c = boxServer(j); assert.ok(b.y + b.h <= F.banda.y - 30 && c.x > F.rotaia.x); }
    const segs = [];
    for (let i = 0; i < sc.app.length; i++) for (let j = 0; j < sc.sistemi.length; j++) segs.push(tracciatoCavo(i, j));
    for (let i = 0; i < sc.app.length; i++) segs.push(tracciatoPresa("app", i));
    for (let j = 0; j < sc.sistemi.length; j++) segs.push(tracciatoPresa("sis", j));
    segs.push(tracciatoLinea("client_server"), tracciatoLinea("server_crm"));
    for (const sg of segs) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= F.banda.y); } }
    for (const [j, r] of ["host", "client", "server"].entries()) {
      const s = st({ scelte: Object.fromEntries(sc.decidi.map((c) => [c.id, r])) });
      for (const c of sc.decidi) { const q = postoGettone(sc, s, c.id); assert.ok(q.x - F.gettoni.r >= F.pezzi.x[j] && q.x + F.gettoni.r <= F.pezzi.x[j] + F.pezzi.w && q.y + F.gettoni.r <= F.pezzi.y + F.pezzi.h); }
    }
    for (const c of sc.decidi) { const q = postoGettone(sc, st({}), c.id); assert.ok(q.y + F.gettoni.r <= F.pezzi.y); }
  });

  prova(`[${lingua}] presa_standard: soglie delle tappe dallo scenario, in ordine, errore chiaro se mancano`, () => {
    const S = soglieTappe(sc);
    assert.ok(S.luce_server < S.linea_client_server && S.linea_client_server < S.elenco_pieno && S.elenco_pieno < S.linea_server_crm && S.linea_server_crm <= sc.passi.length);
    assert.ok(sc._why_soglie_tappe && sc._why_soglie_tappe.length > 20);
    for (const k of Object.keys(S)) { const { [k]: _, ...resto } = S; assert.throws(() => soglieTappe({ ...sc, soglie_tappe: resto }), new RegExp(k)); }
    assert.throws(() => soglieTappe({ ...sc, soglie_tappe: undefined }), /soglie_tappe/);
    assert.throws(() => soglieTappe({ ...sc, soglie_tappe: { ...S, elenco_pieno: sc.passi.length + 1 } }), /elenco_pieno/);
  });
}
