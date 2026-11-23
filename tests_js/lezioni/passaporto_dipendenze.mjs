// Prove della lezione PO2.4 "Il passaporto delle dipendenze" (approfondimento di O2 sul repo della finzione
// «campagne-crm»): logica e geometria pure, entrambe le lingue.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  voci, daAggiornare, inutili, esitoAudit, azione, verifica, passaporto, basi, baseIniziale, FORMATI, sceltaFormato, riquadroSatellite, filoSatellite, porta, percorsoAzione,
  geometriaEtichette, riquadroEtichetta, limiti,
} from "../../webapp/animazioni/passaporto_dipendenze.js";

// il repo della finzione, nel materiale dell'esercizio 8: i dati della scena si confrontano con i file veri
const REPO = fileURLToPath(new URL("../../esercizi/officina/materiale/o2/campagne-crm/", import.meta.url));
const vero = (f) => fs.readFileSync(REPO + f, "utf8");

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "passaporto_dipendenze: le prove richiedono il kit nel contesto");
  const grezza = leggi("passaporto_dipendenze.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const T = sc.testi, E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const tuttiITesti = (x, out = []) => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach((v) => tuttiITesti(v, out)); else if (x && typeof x === "object") Object.values(x).forEach((v) => tuttiITesti(v, out)); return out; };

  prova(`[${lingua}] passaporto_dipendenze: segmenti validi, stesse chiavi, comandi noti, «Prova tu» in tre parti, riassunto in 3 frasi, esercizio 8`, () => {
    const chiavi = Object.keys(base).sort().join();
    const visibili = new Set(tuttiITesti(sc));
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      for (const g of seg.stato_animazione.comandi) assert.ok(sc.gruppi_comandi.includes(g), `${seg.id}: comando ${g}`);
      assert.ok(basi(sc).includes(seg.stato_animazione.base), `${seg.id}: immagine base nota`);
      assert.ok(!("prova" in seg), `${seg.id}: niente «Prova tu» in forma di testo`);
      if (seg.id === "riassunto") continue;
      const p = seg.prova_tu;
      assert.ok(p && /(finestra|window) [1-4]/i.test(p.dove) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu con dove, fai, guarda`);
      assert.ok(seg.stato_animazione.comandi.length, seg.id);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${seg.id}: «${m[1]}» non e' un testo della scena`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova_tu);
    assert.ok(narr("decidi_passaporto").includes(String(sc.esercizio.numero)), "il passo «In pratica» cita l'esercizio");
    assert.ok(/d'esempio|an example/i.test(narr("audit")), "l'avviso della scena e' dichiarato d'esempio");
  });

  prova(`[${lingua}] passaporto_dipendenze: dati coerenti con campagne-crm (5 righe, 2 mai chiamate, licenze permissive, immagine base del Dockerfile)`, () => {
    assert.deepEqual(vero("requirements.txt").trim().split("\n"), sc.requisiti.map((r) => r.nome), "le righe sono quelle di requirements.txt del repo");
    assert.deepEqual(inutili(sc), ["pandas", "requests"]);
    const py = ["server.py", "ai.py", "replies.py", "scoring.py", "settings.py"].map(vero).join("\n");
    for (const n of inutili(sc)) { assert.ok(narr("inutili").includes(n)); assert.ok(!new RegExp(`import ${n}|from ${n}`).test(py), `${n}: nessun file del repo la chiama`); }
    for (const r of sc.requisiti.filter((x) => x.uso === "codice")) assert.ok(new RegExp(`import ${r.nome}|from ${r.nome}`).test(py), `${r.nome}: chiamata davvero`);
    const permissive = new Set(["MIT", "BSD-3-Clause", "Apache-2.0"]);
    for (const r of sc.requisiti) assert.ok(permissive.has(r.licenza), `${r.nome}: ${r.licenza}`);
    assert.equal(sc.requisiti.filter((r) => r.avviso).length, 1, "un solo avviso, d'esempio");
    assert.equal(baseIniziale(sc), "vecchia");
    assert.ok(vero("Dockerfile").startsWith(`FROM ${sc.immagini.vecchia.nome}`), "l'immagine di partenza e' quella del Dockerfile del repo");
    assert.ok(sc.immagini.vecchia.tag && !sc.immagini.vecchia.mantenuta && !sc.immagini.senza.tag && sc.immagini.nuova.tag && sc.immagini.nuova.mantenuta);
    for (const id of basi(sc)) assert.ok(T[`base_${id}`], `spiegazione dell'immagine ${id}`);
    assert.ok(!/CVE-\d/.test(JSON.stringify(sc)), "nessun avviso reale citato");
    assert.ok(!fs.existsSync(REPO + "LICENSE") && E.licenza_vuota.includes("—"), "nella finzione il repo non ha licenza");
  });

  prova(`[${lingua}] passaporto_dipendenze: le tre famiglie di licenze, ognuna con il suo perche' (segnalazione B10)`, () => {
    assert.deepEqual(sc.azioni.map((a) => a.id), ["permissiva", "gpl", "nessuna"]);
    assert.ok(azione(sc, "permissiva").permesso && !azione(sc, "gpl").permesso && !azione(sc, "nessuna").permesso);
    for (const a of sc.azioni) assert.ok(a.spiega.length > 60, `${a.id}: la spiegazione dice che cosa cambia per chi consegna`);
    const testo = narr("licenza");
    for (const n of ["MIT", "BSD", "Apache-2.0", "GPL"]) assert.ok(testo.includes(n), n);
    // il tema e' dal punto di vista di chi consegna un programma, e nessuna sigla tecnica in piu'
    assert.ok(/consegn|hand/i.test(testo));
    assert.ok(!/SPDX/.test(tuttiITesti([L.segmenti, sc]).join(" ")), "niente sigla SPDX nel testo visibile");
  });

  prova(`[${lingua}] passaporto_dipendenze: ricerca degli import, contatore, pip-audit, immagine base`, () => {
    assert.equal(daAggiornare(sc, st({})), 5);
    assert.equal(daAggiornare(sc, st({ tolte: true })), 3);
    assert.equal(esitoAudit(sc, st({})).codice, 1);
    assert.equal(esitoAudit(sc, st({ aggiornato: true })).codice, 0);
    assert.equal(esitoAudit(sc, st({ tolte: true })).codice, 0, "togliere le inutili porta via anche l'avviso");
    assert.equal(voci(sc, st({})).length, 6);
    assert.equal(voci(sc, st({})).at(-1).id, "base");
    assert.equal(voci(sc, st({ base: "nuova" })).at(-1).etichetta, sc.immagini.nuova.etichetta);
    assert.equal(voci(sc, st({ base: "" })).at(-1).etichetta, sc.immagini.vecchia.etichetta, "senza scelta vale l'immagine del repo");
    const pp = passaporto(sc, st({ letto: true, audit: true }), voci(sc, st({}))[0]);
    assert.equal(pp[0][1], sc.requisiti[0].licenza);
    assert.equal(sc.colonna_sinistra, 3);
  });

  prova(`[${lingua}] passaporto_dipendenze: Decidi tu non indovinabile, riscontro completo, rivelazione a comando`, () => {
    const seq = sc.casi.map((c) => c.migliore);
    const ids = sc.risposte_gioco.map((r) => r.id);
    for (const m of seq) assert.ok(ids.includes(m));
    assert.ok(new Set(seq).size >= 3);
    for (const r of ids) assert.ok(seq.filter((x) => x === r).length <= 2, `«${r}» per troppi casi`);
    for (const c of sc.casi) { for (const q of c.quasi) assert.ok(ids.includes(q) && q !== c.migliore); if (c.voce !== "repo" && c.voce !== "base") assert.ok(sc.requisiti.some((r) => r.nome === c.voce), c.voce); }
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, { scelte: tutte }).giuste, sc.casi.length);
    assert.equal(verifica(sc, { scelte: { c1: "sostituisci" } }).righe[0].esito, "quasi");
    assert.equal(verifica(sc, { scelte: { c2: "togli" } }).sintesi, kit.riempi(T.ver_punteggio_1, { totali: sc.casi.length }));
    for (const k of ["controlla", "prossima", "rivelate_tutte"]) assert.ok(E[k], k);
    assert.ok(kit.riempi(T.rivelate, { n: 1, totale: sc.casi.length }).includes(E.prossima));
  });

  prova(`[${lingua}] passaporto_dipendenze: il formato scelto rende il testo almeno di 13 px reali`, () => {
    for (const [w, hz] of [[611, 424], [611, 523], [714, 602], [804, 602], [788, 782], [1000, 680]]) {
      const vb = FORMATI[sceltaFormato(w, hz)].vb;
      assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, vb) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
    }
  });

  for (const formato of Object.keys(FORMATI)) for (const s of [st({}), st({ base: "nuova" }), st({ base: "senza" }), st({ vista: "decidi", comandi: ["decidi"] })]) prova(`[${lingua}] passaporto_dipendenze (${formato}, ${s.vista}, ${s.base}): testo >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const VB = FORMATI[formato].vb;
    const riq = geometriaEtichette(sc, kit, formato, s).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] passaporto_dipendenze (${formato}): satelliti, fili, cancelli e testi dinamici al loro posto`, () => {
    const VB = FORMATI[formato].vb, F = FORMATI[formato];
    const LM = limiti(sc, formato);
    const n = voci(sc, st({})).length;
    for (let i = 0; i < n; i++) {
      const r = riquadroSatellite(sc, i, formato);
      assert.ok(r.x >= 0 && r.x + r.w <= VB.w && r.y >= 0 && r.y + r.h <= VB.h, `satellite ${i} fuori`);
      for (const seg of filoSatellite(sc, i, formato)) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 10; k++) { const p = tr.punto(k / 10); assert.ok(p.x <= LM.centro.x0 + 40 || p.x >= LM.centro.x1 - 40 || (p.y >= F.pacco.y && p.y <= F.pacco.y + F.pacco.h), "un filo attraversa il centro fuori dal pacco"); } }
    }
    for (const v of voci(sc, st({ letto: true }))) {
      const nome = v.tipo === "immagine" ? v.etichetta : v.nome;
      assert.ok(W(nome, 14, { mono: true, grassetto: true }) <= LM.satellite.max - (v.avviso ? 22 : 0), nome);
      for (const t of [v.licenza || "", E.licenza_ignota, E.senza_tag, E.tag_fisso]) assert.ok(W(t, 14, { mono: true }) <= LM.satellite.max, t);
    }
    for (const p of basi(sc)) assert.ok(W(sc.immagini[p].etichetta, 14, { mono: true, grassetto: true }) <= LM.satellite.max);
    const larg = LM.centro.x1 - LM.centro.x0;
    for (const t of [E.via_libera, E.serve_permesso, E.pipeline_ferma, E.pipeline_va, kit.riempi(E.audit_esce, { n: 1 }), E.audit_da_lanciare, E.da_aggiornare]) assert.ok(W(t, 14, { grassetto: true, mono: t.startsWith("pip") }) <= larg - 16, t);
    for (const t of [E.pipeline_ferma, E.pipeline_va]) assert.ok(262 + W(t, 14, { grassetto: true }) <= LM.centro.x1, t);
    for (const r of sc.risposte_gioco) assert.ok(W(r.nome, 14, { grassetto: true }) <= larg - 16, r.nome);
    for (let i = 1; i <= sc.casi.length; i++) for (const b of ["breve_giusto", "breve_quasi", "breve_sbagliato", "breve_vuoto"]) assert.ok(W(kit.riempi(E.caso_corrente, { n: i, esito: T[b] }), 14, { grassetto: true }) <= larg - 16);
    sc.azioni.forEach((a, i) => { const p = porta(sc, i, formato); assert.ok(p.x >= LM.centro.x0 && p.x + p.w <= LM.centro.x1 && p.y + p.h + 22 <= LM.zona.y1 - 30); });
    for (const a of sc.azioni) for (const seg of percorsoAzione(sc, a.id, formato)) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 10; k++) { const p = tr.punto(k / 10); assert.ok(p.x >= LM.centro.x0 && p.x <= LM.centro.x1); } }
    for (const a of sc.azioni) assert.ok(W(a.porta, 14, { grassetto: true }) <= 76, a.porta);
    assert.ok(F.num_y < F.zona.y && F.pacco.y + F.pacco.h < F.cont_y - 14);
    for (const v of voci(sc, st({ letto: true, audit: true }))) for (const [k, val] of passaporto(sc, st({ letto: true, audit: true }), v)) assert.ok(W(k, 14) <= 170 && 200 + W(val, 14, { grassetto: true }) <= LM.lente.max + 20, `${k}: ${val}`);
  });

  prova(`[${lingua}] passaporto_dipendenze: nessuna sigla di fonte nel testo visibile; le fonti stanno nel campo interno`, () => {
    const visibile = tuttiITesti([L.titolo, L.sottotitolo, L.segmenti, sc]).join("\n");
    assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(visibile), "sigla di fonte nel testo visibile");
    assert.ok(!/PyPI|fonte:|source:/i.test(visibile), "nessuna fonte nominata allo studente");
    assert.ok(grezza.fonti.length > 0 && !("fonti" in sc));
    assert.ok(kit.riempi(E.lette_il, { data: sc.data_licenze }).includes("20/11/2026"));
  });
}
