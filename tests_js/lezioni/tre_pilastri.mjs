// Prove della lezione P7.2 "Osservabilità: log, tracce, metriche" (logica pura e geometria, entrambe le lingue).
import { ordineRighe, righeCaso, segmentiRiga, datiInChiaro, archivio, pallini, calo, esaminaSpan, verifica, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, riquadroPilastro, rigaLog, barra, piastra, miniatura, riquadroDomanda, puntoGrafico, postoPallino, postoPila, disponiRiga, postoValore } from "../../webapp/animazioni/tre_pilastri.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "tre_pilastri: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("tre_pilastri.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const F = FORMATI.unico;
  const VB = F.vb;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("log_cosa").stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const sovrapposti = (A, B) => A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1;
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  const span = sc.span.map((sp, i) => ({ ...sp, indice: i }));

  prova(`[${lingua}] tre_pilastri: passi in ordine, stesse chiavi, riassunto in 3 frasi, concetti della pillola`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C61", "C62"].includes(c), `${s.id}: concetto ${c} fuori dalla pillola`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.deepEqual(L.segmenti.slice(0, -1).map((x) => x.stato_animazione.passo), ["log", "traccia", "metriche", "privacy", "decidi"]);
    for (const id of ["metriche_quanto", "privacy_log"]) assert.ok(seg(id), `passo ${id} citato dalle domande`);
    assert.equal(seg("log_cosa").stato_animazione.id_comune, false, "il passo dei log parte senza identificativo comune");
    assert.equal(seg("privacy_log").stato_animazione.redazione, true);
  });

  prova(`[${lingua}] tre_pilastri: l'identificativo comune raggruppa le righe della richiesta del caso`, () => {
    const n = righeCaso(sc);
    assert.ok(n >= 3 && n < sc.log.length);
    const o = ordineRighe(sc, true);
    assert.ok(o.slice(0, n).every((i) => sc.log[i].richiesta === sc.richiesta_caso));
    assert.deepEqual(ordineRighe(sc, false), sc.log.map((_, i) => i));
    assert.ok(new Set(sc.log.map((r) => r.richiesta)).size === sc.richieste.length);
    // senza identificativo le righe del caso non sono già tutte in fila
    const pos = sc.log.map((r, i) => (r.richiesta === sc.richiesta_caso ? i : -1)).filter((i) => i >= 0);
    assert.ok(pos.at(-1) - pos[0] + 1 > n, "le righe del caso sono mescolate con le altre");
  });

  prova(`[${lingua}] tre_pilastri: la traccia ha una causa prima del sintomo, e il filo la attraversa`, () => {
    const cause = span.filter((sp) => esaminaSpan(sc, sp.id).causa);
    assert.equal(cause.length, 1);
    const errore = span.find((sp) => sp.tipo === "errore");
    assert.ok(cause[0].indice < errore.indice && cause[0].inizio < errore.inizio, "la causa viene prima del sintomo");
    assert.ok(sc.catena.includes(cause[0].id) && sc.catena.includes(errore.id));
    assert.ok(span.at(-1).inizio + span.at(-1).durata <= sc.durata_totale + 1e-9);
    // i valori cambiano proprio sulla causa: prima «10 lead», dopo un testo
    const v = sc.catena.map((id) => span.find((x) => x.id === id).valore);
    assert.ok(v.every(Boolean));
    assert.notEqual(v[0], v[1]);
  });

  prova(`[${lingua}] tre_pilastri: metriche, redazione e archivio coerenti`, () => {
    assert.equal(calo(sc).perc, -10);
    assert.equal(datiInChiaro(sc, true), 0);
    assert.ok(datiInChiaro(sc, false) >= 3);
    const redatta = segmentiRiga(sc, true).map((p) => p.testo).join(" ");
    for (const p of sc.riga_privata.filter((x) => x.dato)) assert.ok(!redatta.includes(p.chiaro), `«${p.chiaro}» resta in chiaro`);
    const tutto = archivio(sc, "tutto"), camp = archivio(sc, "campione");
    assert.equal(tutto.conservate, sc.metriche.richieste_giorno);
    assert.equal(camp.errori, sc.metriche.errori_giorno, "tutti gli errori si conservano");
    assert.ok(camp.conservate < tutto.conservate / 5);
    const pt = pallini(sc, "tutto"), pc = pallini(sc, "campione");
    assert.ok(pt.every((p) => p.tenuto));
    assert.ok(pc.filter((p) => p.errore).every((p) => p.tenuto));
    assert.ok(pc.filter((p) => p.tenuto).length < pt.length / 4);
    // la percentuale di errori del cruscotto è quella dell'archivio
    const quota = (100 * sc.metriche.errori_giorno) / sc.metriche.richieste_giorno;
    assert.ok(sc.metriche.sistema.some((x) => x.valore.replace(",", ".").startsWith(String(quota))), "errori del cruscotto coerenti");
  });

  prova(`[${lingua}] tre_pilastri: Decidi tu coerente e senza sequenze indovinabili`, () => {
    const giuste = Object.fromEntries(sc.domande.map((q) => [q.id, q.migliore]));
    assert.equal(verifica(sc, st({ scelte: giuste })).giuste, sc.ordine_domande.length);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    const P = ["log", "traccia", "metriche"];
    for (const p of P) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.ordine_domande.map((id) => [id, p])) })).giuste <= 2, `costante ${p}`);
    for (let k = 0; k < 3; k++) {
      const scelte = Object.fromEntries(sc.ordine_domande.map((id, i) => [id, P[(i + k) % 3]]));
      assert.ok(verifica(sc, st({ scelte })).giuste <= 2, `ordine dell'elenco spostato di ${k}`);
    }
    assert.ok(verifica(sc, st({ scelte: { q1: "log" } })).sintesi.includes("1"));
    for (const r of verifica(sc, st({ scelte: { q1: "traccia" } })).righe) assert.ok(pulito(r.testo), r.testo);
  });

  prova(`[${lingua}] tre_pilastri: testi completi, prove con la finestra e senza esito anticipato`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova || ""])); raccogli(sc);
    for (const t of testi.filter(Boolean)) assert.ok(!/\bundefined\b|\bNaN\b|\bnull\b/.test(t), t);
    assert.ok(!/#[0-9a-f]{6}/i.test(JSON.stringify(sc)), "colori esadecimali nello scenario");
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: la prova non cita la finestra`);
      assert.ok(!/call_llm|-10|10%[^,]|scende|goes down|in cima|at the top/i.test(s.prova.replace("10% riuscite", "").replace("10% successes", "")), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] tre_pilastri: ogni frase della banda sta in ${limiti().banda.righe} righe`, () => {
    const Lb = limiti().banda;
    const righe = (t) => kit.aCapoPx(t, Lb.px, Lb.max).length;
    const c = calo(sc);
    const a = archivio(sc, "campione");
    const frasi = [E.banda_log, E.banda_traccia, E.banda_metriche, E.banda_privacy, E.banda_decidi, T.scrive, T.senza_id, T.traccia_fatta, T.filo_prima, T.filo_acceso, T.contano, T.invito_calo, T.calo_prima, T.calo_aperto,
      T.pii_redatti, T.pii_chiaro.replace("{n}", 3), T.archivia_tutto, T.archivia_campione, T.archivio_tutto.replace("{tot}", "1.000"),
      T.archivio_campione.replace("{n}", a.conservate).replace("{tot}", "1.000").replace("{succ}", a.riuscite).replace("{err}", a.errori),
      T.righe_caso.replace("{id}", sc.richiesta_caso).replace("{n}", 4).replace("{tot}", 8), T.ver_tutto_giusto, verifica(sc, st({ scelte: {} })).sintesi];
    for (const id of sc.metriche.tracce_calo) frasi.push(T.traccia_aperta.replace("{id}", id));
    for (const sp of span) frasi.push(sp.spiega);
    for (const f of frasi) { assert.ok(pulito(f), f); assert.ok(righe(f) <= Lb.righe, `banda: «${f}»`); }
    assert.ok(pulito(T.calo.replace("{prima}", c.prima).replace("{dopo}", c.dopo).replace("{calo}", c.perc)));
  });

  prova(`[${lingua}] tre_pilastri: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni per vista`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= F.banda.y - 2, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x + 4 && b.x1 <= e.riquadro.x + e.riquadro.w - 4 && b.y0 >= e.riquadro.y && b.y1 <= e.riquadro.y + e.riquadro.h, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.vista !== c.e.vista && a.e.vista !== "tutte" && c.e.vista !== "tutte") continue;
      assert.ok(!sovrapposti(a.b, c.b), `«${a.e.testo}» tocca «${c.e.testo}»`);
    }
    // le viste stanno sotto i pilastri e sopra la banda
    const sotto = riquadroPilastro(0).y + F.pilastri.h;
    for (const { e, b } of riq.filter((x) => x.e.vista !== "tutte")) assert.ok(b.y0 >= sotto, `«${e.testo}» sale sui pilastri`);
  });

  prova(`[${lingua}] tre_pilastri: registro, traccia e cruscotti nei loro spazi`, () => {
    const Lr = limiti().riga_log;
    for (const r of sc.log) assert.ok(kit.larghezzaStimata(r.breve, 14) <= Lr.max, `riga «${r.breve}»`);
    for (const id of sc.richieste) assert.ok(kit.larghezzaStimata(id, 14, { grassetto: true }) <= F.chip_w - 8, id);
    assert.ok(kit.larghezzaStimata("10:42:01", 14, { mono: true }) <= F.chip_x - F.ora_x - 6);
    assert.ok(rigaLog(sc.log.length - 1).y + F.riga.h <= F.banda.y - 6);
    // barre: dentro la scena, nomi a sinistra delle barre, valori senza toccare nomi o la scena
    for (const sp of span) {
      const b = barra(sp);
      assert.ok(b.x >= F.asse.x0 - 0.01 && b.x + b.w <= VB.w - 8 && b.y + b.h <= F.banda.y - 8, sp.id);
      const nome = F.span.etichetta_x + sp.livello * F.span.rientro + kit.larghezzaStimata(sp.nome, 14, { mono: true });
      assert.ok(nome <= F.asse.x0 - 6, `nome «${sp.nome}» tocca le barre`);
      if (sp.valore) {
        const q = postoValore(sp, sp.valore, kit);
        assert.ok(q.x >= F.asse.x0 && q.x + q.w <= VB.w - 4, `valore di ${sp.id}`);
        for (const altra of span) if (altra.indice === sp.indice) assert.ok(!sovrapposti(box(q), box(barra(altra))), `valore di ${sp.id} copre la sua barra`);
      }
    }
    const causa = span.find((sp) => sp.causa);
    // la nota della causa sta a sinistra della sua barra, dopo il nome dello span
    const nota = kit.larghezzaStimata(E.nota_causa, 14, { grassetto: true }) + 16;
    const fineNome = F.span.etichetta_x + causa.livello * F.span.rientro + kit.larghezzaStimata(causa.nome, 14, { mono: true });
    assert.ok(barra(causa).x - 8 - nota >= fineNome + 4, "la nota della causa tocca il nome dello span");
    for (let i = 0; i < sc.metriche.sistema.length; i++) {
      const r = piastra(i);
      assert.ok(r.y + r.h <= F.sistema.y + F.sistema.h - 24, `piastra ${i}`);
      assert.ok(kit.larghezzaStimata(sc.metriche.sistema[i].valore, 18, { grassetto: true }) <= r.w - 20);
    }
    for (let i = 0; i < sc.metriche.qualita.length; i++) { const p = puntoGrafico(sc, i); assert.ok(p.y >= F.grafico.y - 1 && p.y <= F.grafico.y + F.grafico.h + 1, `punto ${i}`); }
    for (let i = 0; i < sc.metriche.tracce_calo.length; i++) { const r = miniatura(i); assert.ok(r.x + r.w <= F.qualita.x + F.qualita.w - 6 && r.y + r.h <= F.qualita.y + F.qualita.h - 4, `miniatura ${i}`); }
    assert.ok(F.miniature.y > F.grafico.y + F.grafico.h + 30, "miniature sotto i giorni");
    const ult = puntoGrafico(sc, sc.metriche.qualita.length - 1);
    const wc = kit.larghezzaStimata(T.calo_breve.replace("{perc}", calo(sc).perc), 14, { grassetto: true });
    assert.ok(ult.x - 12 - wc >= F.grafico.x && ult.y + 26 <= F.grafico.y + F.grafico.h + 8, "etichetta del calo");
  });

  prova(`[${lingua}] tre_pilastri: riga privata, pallini, archivio e domande nei loro spazi`, () => {
    for (const red of [true, false]) {
      const pezzi = disponiRiga(sc, red, kit);
      for (const p of pezzi) assert.ok(p.x + p.w <= F.riga_privata.x + F.riga_privata.w - 10, `riga privata (redazione ${red}): «${p.testo}»`);
    }
    const n = sc.metriche.richieste_giorno / sc.metriche.per_pallino;
    const ultimo = postoPallino(n - 1);
    assert.ok(ultimo.x + F.pallini.r <= F.archivio.x - 10 && ultimo.y + F.pallini.r <= F.banda.y - 50);
    for (const t of [riempiN(T.per_pallino, sc.metriche.per_pallino), T.rosso, riempiN(T.giorno, sc.metriche.richieste_giorno)]) assert.ok(F.pallini.x - 12 + kit.larghezzaStimata(t, 14, { grassetto: true }) <= F.archivio.x - 6, t);
    for (let k = 0; k < n; k++) { const q = postoPila(k); assert.ok(q.x + F.pila.r <= F.archivio.x + F.archivio.w - 8 && q.y + F.pila.r <= F.archivio.y + F.archivio.h - 4, `pila ${k}`); }
    assert.ok(kit.larghezzaStimata(T.conservate.replace("{n}", "1.000"), 18, { grassetto: true }) <= F.archivio.w - 24);
    for (const t of [T.errori_tenuti.replace("{n}", 4).replace("{tot}", 4), T.in_chiaro.replace("{n}", 3)]) assert.ok(kit.larghezzaStimata(t, 14) <= F.archivio.w - 24, t);
    assert.ok(F.archivio.y + 108 + 8 <= F.pila.y - F.pila.r, "contatori sopra la pila");
    sc.ordine_domande.forEach((id, i) => {
      const q = sc.domande.find((x) => x.id === id);
      assert.ok(kit.aCapoPx(q.testo, 14, limiti().domanda.max).length <= limiti().domanda.righe, q.testo);
      assert.ok(riquadroDomanda(i).y + F.domanda.h <= F.banda.y - 4, `domanda ${i}`);
    });
    for (const p of sc.pilastri) assert.ok(kit.larghezzaStimata(p.nome, 14, { grassetto: true }) <= F.domanda.pillola_w - 12, p.nome);
    function riempiN(t, v) { return t.replace("{n}", v); }
  });
}
