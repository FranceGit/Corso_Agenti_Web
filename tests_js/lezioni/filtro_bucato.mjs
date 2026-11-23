// Prove della lezione PO2.2 "Uguale fra sei mesi" (approfondimento di O2 sul repo della finzione «campagne-crm»):
// logica e geometria pure, entrambe le lingue.
import {
  righeRequisiti, riepilogoDipendenze, esitoDipendenze, classifica, statoGiusto, eseguiTest, porte, percorsoPalla, percheBreve, percheRosso, regressioni, ciclo,
  giriTest, giudizioGiri, testoLancio, FORMATI, sceltaFormato, geometriaEtichette, riquadroEtichetta, riquadroPorta, riquadroCesto, limiti, conNumero,
} from "../../webapp/animazioni/filtro_bucato.js";

import fs from "node:fs";
import { fileURLToPath } from "node:url";
// il repo della finzione, nel materiale dell'esercizio 8: le righe mostrate nelle lezioni si confrontano con i file veri
const REPO = fileURLToPath(new URL("../../esercizi/officina/materiale/o2/campagne-crm/", import.meta.url));
/** La riga n (da 1) del file vero contiene, in ordine, i pezzi di `codice` separati da «…». */
function rigaVera(assert, percorso, n, codice) {
  const righe = fs.readFileSync(REPO + percorso, "utf8").split("\n");
  assert.ok(n >= 1 && n <= righe.length, `${percorso}: riga ${n} inesistente`);
  let da = 0;
  for (const pezzo of codice.split("…").map((x) => x.trim()).filter(Boolean)) {
    const i = righe[n - 1].indexOf(pezzo, da);
    assert.ok(i >= 0, `${percorso}:${n} non contiene «${pezzo}» (riga vera: «${righe[n - 1]}»)`);
    da = i + pezzo.length;
  }
}

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "filtro_bucato: le prove richiedono il kit nel contesto");
  const grezza = leggi("filtro_bucato.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const T = sc.testi, E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const codici = [];
  for (const ordine of ["interested_prima", "not_prima"]) for (const confronto of ["contiene", "uguale"]) for (const normalizza of [false, true]) codici.push({ ordine, confronto, normalizza });
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const tuttiITesti = (x, out = []) => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach((v) => tuttiITesti(v, out)); else if (x && typeof x === "object") Object.values(x).forEach((v) => tuttiITesti(v, out)); return out; };

  prova(`[${lingua}] filtro_bucato: segmenti validi, stesse chiavi, comandi noti, «Prova tu» in tre parti, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    const visibili = new Set(tuttiITesti(sc));
    for (const b of sc.basi) visibili.add(b.immagine);
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      for (const g of seg.stato_animazione.comandi) assert.ok(sc.gruppi_comandi.includes(g), `${seg.id}: comando ${g}`);
      assert.ok(!("prova" in seg), `${seg.id}: niente «Prova tu» in forma di testo`);
      if (seg.id === "riassunto") continue;
      const p = seg.prova_tu;
      assert.ok(p && /(finestra|window) [1-4]/i.test(p.dove) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu con dove, fai, guarda`);
      assert.ok(seg.stato_animazione.comandi.length > 0, `${seg.id}: nessun comando`);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${seg.id}: «${m[1]}» non e' un testo della scena`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova_tu);
    for (const id of ["fissate", "chiave_finto", "ordine", "ciclo"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
  });

  prova(`[${lingua}] filtro_bucato: i numeri del testo coincidono con i dati di campagne-crm, l'esercizio 8 e' nominato`, () => {
    assert.deepEqual(sc.requisiti.map((r) => r.nome), ["fastapi", "uvicorn", "httpx", "pandas", "requests"]);
    assert.ok(narr("fissate").includes(String(sc.requisiti.length)));
    const inutili = sc.requisiti.filter((r) => r.uso === "inutile").map((r) => r.nome);
    assert.deepEqual(inutili, ["pandas", "requests"]);
    for (const n of inutili) assert.ok(narr("fissate").includes(n));
    assert.equal(sc.basi[0].immagine, "python:3.8-slim");
    assert.ok(narr("fissate").includes(sc.basi[0].immagine) && !sc.basi[0].supportata && sc.basi[1].supportata);
    assert.ok(narr("fissate").includes("127.0.0.1") && E.porta_locale.startsWith("127.0.0.1:") && E.porta_aperta === "8000:8000");
    assert.ok(narr("chiave_finto").includes("LLM_API_KEY") && E.chiave.includes("LLM_API_KEY"));
    assert.ok(narr("ciclo").includes(String(sc.esercizio.numero)), "il passo «In pratica» cita l'esercizio");
    assert.equal(sc.casi.length, 8);
    assert.deepEqual(sc.gruppi.map((g) => sc.casi.filter((c) => c.gruppo === g.id).length), [1, 3, 4], "difetto 1, modi di scrivere 3, casi che gia' funzionano 4");
    // il codice mostrato e' solo quello del repo: «interested» controllato per primo (difetto incluso)
    const iInt = sc.righe_repo.findIndex((r) => r.codice.includes('"interested" in'));
    const iNot = sc.righe_repo.findIndex((r) => r.codice.includes('"not interested" in'));
    assert.ok(iInt >= 0 && iNot > iInt, "il codice nella finestra 4 deve restare quello del repo");
    assert.deepEqual(sc.righe_repo.filter((r) => r.colpa).map((r) => sc.righe_repo.indexOf(r)), [iInt, iNot]);
    for (const r of sc.righe_repo) rigaVera(assert, "replies.py", r.n, r.codice);
    assert.deepEqual(fs.readFileSync(REPO + "requirements.txt", "utf8").trim().split("\n"), sc.requisiti.map((r) => r.nome), "le righe di requirements.txt sono quelle del repo");
    assert.ok(fs.readFileSync(REPO + "Dockerfile", "utf8").startsWith(`FROM ${sc.basi[0].immagine}`), "l'immagine base vecchia e' quella del Dockerfile del repo");
    assert.ok(fs.readFileSync(REPO + "docker-compose.yml", "utf8").includes(`"${E.porta_aperta}"`), "la porta aperta e' quella del compose del repo");
  });

  prova(`[${lingua}] filtro_bucato: i tre indicatori hanno a schermo lo stesso nome usato nel testo (segnalazione B9)`, () => {
    const nomi = [T.ciclo_rosso, T.ciclo_correzione, T.ciclo_verde];
    const testo = narr("ciclo");
    for (const n of nomi) assert.ok(testo.includes(`«${n}»`), `il passo nomina «${n}» com'e' scritto nella scena`);
    assert.ok(/indicator/i.test(testo), "si chiamano indicatori");
    const tutto = tuttiITesti([L.segmenti, T, E]).join(" ");
    assert.ok(!/striscia|tre tempi|\bstrip\b|three beats/i.test(tutto), "niente «striscia» ne' «tre tempi»");
    for (const k of ["ciclo_da_rosso", "ciclo_da_correggere", "ciclo_da_verde", "ciclo_completo"]) assert.ok(T[k]);
    assert.ok(T.ciclo_da_correggere.includes(T.ciclo_rosso) && T.ciclo_da_correggere.includes(T.ciclo_correzione) && T.ciclo_da_verde.includes(T.ciclo_verde));
  });

  prova(`[${lingua}] filtro_bucato: «regressione» usata solo dopo che la scena la mostra a parole (segnalazione B8)`, () => {
    const seg = L.segmenti.find((x) => x.id === "ordine");
    const frase = seg.narrazione.find((x) => /regression/i.test(x));
    assert.ok(frase && (lingua === "it" ? /rosso un caso verde/.test(frase) : /green case red/.test(frase)), "la frase dice che cosa e' una regressione");
    assert.ok(lingua === "it" ? /era verde e ora è rosso/.test(T.regressione) : /was green and is now red/.test(T.regressione));
    assert.ok(L.segmenti.findIndex((x) => x.id === "ordine") < L.segmenti.findIndex((x) => x.id === "ciclo"));
  });

  prova(`[${lingua}] filtro_bucato: i controlli del repo mandano «not interested» nel cesto sbagliato; ordine giusto + etichetta ripulita = 8 su 8`, () => {
    const repo = sc.codice_repo;
    const ni = classifica(sc, repo, sc.casi[0].risposta);
    assert.equal(ni.etichetta, sc.classi.interested); assert.equal(ni.porta, 0);
    const r0 = eseguiTest(sc, repo);
    assert.equal(r0.verdi, 4, "sul codice del repo: 4 verdi su 8"); assert.ok(!r0.casi[0].verde);
    assert.equal(eseguiTest(sc, { ...repo, ordine: "not_prima" }).verdi, 6, "il solo scambio lascia rossi i due casi con le maiuscole");
    assert.equal(eseguiTest(sc, { ...repo, ordine: "not_prima", normalizza: true }).verdi, 8);
    assert.equal(eseguiTest(sc, { ...repo, confronto: "uguale", normalizza: true }).verdi, 8);
    for (const c of sc.casi) assert.equal(statoGiusto(sc, c.risposta), c.atteso, `${c.id}: lo stato atteso e' quello dei controlli giusti`);
    // l'ultima azione del «Prova tu» del passo «ordine» crea davvero una regressione
    const buono = { codice: { ...repo, ordine: "not_prima", normalizza: true }, esiti: eseguiTest(sc, { ...repo, ordine: "not_prima", normalizza: true }) };
    const rotto = { codice: { ordine: "not_prima", confronto: "uguale", normalizza: false }, esiti: eseguiTest(sc, { ordine: "not_prima", confronto: "uguale", normalizza: false }) };
    assert.deepEqual(regressioni(buono, rotto).map((c) => c.id).sort(), ["interested_spazio", "not_interested_maiuscole", "not_interested_spazi"]);
    assert.equal(classifica(sc, repo, "").porta, 3, "etichetta vuota: nessun controllo scatta");
    assert.equal(classifica(sc, repo, "call back").porta, 2);
    assert.deepEqual(porte(sc, repo).map((p) => p.cesto), ["interested", "not_interested", "terzo", "unknown"]);
    assert.equal(percheBreve(sc, r0.casi[0]), T.perche_contiene);
    assert.equal(percheBreve(sc, r0.casi[1]), T.perche_scrittura);
  });

  prova(`[${lingua}] filtro_bucato: Test rosso → Correzione → Test verde`, () => {
    const repo = sc.codice_repo;
    const giusto = { ...repo, ordine: "not_prima", normalizza: true };
    const l1 = { codice: repo, esiti: eseguiTest(sc, repo) };
    const l2 = { codice: giusto, esiti: eseguiTest(sc, giusto) };
    const id = sc.casi[0].id;
    assert.deepEqual(ciclo([], repo, id), { rosso: false, correzione: false, verde: false });
    assert.deepEqual(ciclo([l1], repo, id), { rosso: true, correzione: false, verde: false });
    assert.deepEqual(ciclo([l1], giusto, id), { rosso: true, correzione: true, verde: false });
    assert.deepEqual(ciclo([l1, l2], giusto, id), { rosso: true, correzione: true, verde: true });
    assert.equal(testoLancio(sc, 1, { verdi: 1, totale: 8 }), kit.riempi(T.lancio_verdi_1, { n: 1, totale: 8 }));
    assert.ok(!/\b1 verdi\b|\b1 greens\b/.test(testoLancio(sc, 2, { verdi: 1, totale: 8 })));
  });

  prova(`[${lingua}] filtro_bucato: tre giri, modello vero variabile, finto stabile, senza chiave errore`, () => {
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "vero" }))), "variabili");
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "finto" }))), "stabili_rossi");
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "finto", ordine: "not_prima" }))), "stabili_verdi");
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "vero", chiave: "assente" }))), "errore");
    assert.equal(giudizioGiri(giriTest(sc, st({ modello: "finto", chiave: "assente" }))), "stabili_rossi", "al modello finto la chiave non serve");
  });

  prova(`[${lingua}] filtro_bucato: dipendenze oggi, fra sei mesi, fissate, pulite, porta`, () => {
    assert.equal(riepilogoDipendenze(sc, st({ quando: "oggi" })).cambiate, 0);
    const poi = riepilogoDipendenze(sc, st({ quando: "sei_mesi" }));
    assert.ok(poi.cambiate > 0 && poi.rotte.length === 1);
    assert.equal(riepilogoDipendenze(sc, st({ quando: "sei_mesi", fissate: true })).cambiate, 0);
    assert.equal(riepilogoDipendenze(sc, st({ pulite: true })).righe, 3);
    assert.equal(esitoDipendenze(sc, st({ quando: "sei_mesi" })).classe, "male");
    assert.equal(esitoDipendenze(sc, st({ quando: "sei_mesi", fissate: true, pulite: true, base: "supportata" })).classe, "avviso", "resta la porta aperta a tutta la rete");
    const tutto = esitoDipendenze(sc, st({ quando: "sei_mesi", fissate: true, pulite: true, base: "supportata", porta: "locale" }));
    assert.equal(tutto.classe, "ok"); assert.equal(tutto.righe.length, 4, "le quattro righe del «Guarda»");
    assert.ok(righeRequisiti(sc, st({ pulite: true })).filter((r) => r.tolta).every((r) => r.uso === "inutile"));
    assert.equal(conNumero(T, "righe_n", { n: 1 }), T.righe_n_1);
  });

  prova(`[${lingua}] filtro_bucato: il formato scelto rende il testo almeno di 13 px reali nelle zone tipiche`, () => {
    assert.equal(sceltaFormato(611, 380), "compatto");
    assert.equal(sceltaFormato(804, 600), "alto");
    for (const [w, hz] of [[560, 380], [611, 380], [611, 479], [714, 560], [804, 560], [804, 600], [788, 780], [1000, 680]]) {
      const vb = FORMATI[sceltaFormato(w, hz)].vb;
      assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, vb) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
    }
  });

  const stati = [st({}), st({ fissate: true, quando: "sei_mesi", base: "supportata", porta: "locale" }), st({ pulite: true, quando: "sei_mesi" })];
  for (const formato of Object.keys(FORMATI)) for (const vista of ["dipendenze", "ambiente", "filtro"]) prova(`[${lingua}] filtro_bucato (${formato}, ${vista}): testo >= ${kit.TIPO.min_viewbox} unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const VB = FORMATI[formato].vb;
    const varianti = vista === "filtro" ? codici.map((c) => st({ ...c })) : stati;
    for (const s of varianti) {
      const riq = geometriaEtichette(sc, kit, vista, formato, s).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
        assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori dalla scena`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        const a = riq[i].b, c = riq[j].b;
        assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
    }
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] filtro_bucato (${formato}): testi dinamici al loro posto (display, piede, posti, giri) e palle dentro la scena`, () => {
    const LM = limiti(formato);
    const VB = FORMATI[formato].vb;
    const dentro = (testo, zona, o = {}) => assert.ok(zona.x0 + W(testo, 14, o) <= zona.x1, `«${testo}» non sta in ${zona.x0}-${zona.x1}`);
    dentro(kit.riempi(E.risposta_n, { n: 8, totale: 8 }), LM.display_sinistra, { grassetto: true });
    for (const c of sc.casi) {
      dentro(c.etichetta, LM.display_etichetta, { mono: true });
      dentro(kit.riempi(E.atteso, { x: c.atteso }), LM.display_atteso);
    }
    for (const k of ["perche_contiene", "perche_scrittura"]) dentro(T[k], LM.display_perche, { grassetto: true });
    for (const c of sc.casi) dentro(kit.riempi(T.perche_altro, { atteso: c.atteso }), LM.display_perche, { grassetto: true });
    dentro(E.in_attesa, LM.display_largo, { grassetto: true });
    dentro(testoLancio(sc, 12, { verdi: 8, totale: 8 }), LM.display_largo, { grassetto: true });
    for (const r of sc.requisiti.filter((x) => x.rompe)) assert.ok(W(kit.riempi(T.nota_rompe, { nome: r.nome, versione: r.poi }), 14, { grassetto: true }) <= LM.nota_piede.max, r.nome);
    assert.ok(W(E.illustrative, 14) <= LM.nota_piede.max);
    for (const b of sc.basi) for (const n of [E.base_ok_breve, E.base_vecchia_breve]) assert.ok(W(b.immagine, 14, { mono: true, grassetto: true }) + 12 + W(n, 14, { grassetto: true }) <= LM.base_piede.max, `${b.immagine} + ${n}`);
    for (const k of ["repo", "ambiente", "assente"]) assert.ok(W(T[`breve_${k}`], 14, { grassetto: true }) <= LM.breve_posto.max, k);
    for (const v of [...sc.giri_modello_vero, ...Object.values(sc.classi), "—"]) assert.ok(W(v, 14, { mono: true }) <= LM.bolla.max, v);
    for (const k of ["verde", "rosso", "giro_errore"]) assert.ok(W(T[k], 14, { grassetto: true }) <= LM.luce.max, k);
    for (const k of ["sì", "no"]) assert.ok(W(T[k], 14, { grassetto: true }) <= LM.badge.max, k);
    for (const codice of codici) for (const caso of sc.casi) for (const posto of [0, 7]) {
      const p = percorsoPalla(sc, codice, caso, formato, posto);
      for (const seg of [...p.discesa, ...p.cavo]) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 16; k++) { const q = tr.punto(k / 16); assert.ok(q.x >= 10 && q.x <= VB.w - 10 && q.y >= 10 && q.y <= VB.h - 10, `${caso.id}: palla fuori`); } }
      const cesto = riquadroCesto(p.cesto, formato);
      assert.ok(p.arrivo.x + 10 <= cesto.x + cesto.w - 4 && p.arrivo.y + 10 <= cesto.y + cesto.h, `${caso.id}: palla fuori dal cesto`);
      assert.equal(porte(sc, codice)[p.porta].cesto, sc.ordine_cesti[p.cesto], `${caso.id}: la porta porta al suo cesto`);
    }
    // i cesti e le porte non si toccano e non escono
    for (let i = 0; i < 4; i++) { const pr = riquadroPorta(i, formato), c = riquadroCesto(i, formato); assert.ok(pr.x + pr.w < c.x && c.y + c.h <= VB.h - 4); }
  });

  prova(`[${lingua}] filtro_bucato: nessun segnaposto aperto, nessun testo vuoto, frasi d'esito complete`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(E); raccogli(T);
    for (const t of testi) assert.ok(t.trim().length > 0);
    const visibile = tuttiITesti([L.titolo, L.sottotitolo, L.segmenti, sc]).join("\n");
    assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(visibile), "sigla di fonte nel testo visibile");
    assert.ok(grezza.fonti.length > 0 && !("fonti" in sc), "le fonti stanno solo nel campo interno");
    for (const c of codici) for (const caso of eseguiTest(sc, c).casi.filter((x) => !x.verde)) assert.ok(!/\{\w+\}|undefined|NaN/.test(percheRosso(sc, caso)));
    for (const s of [st({}), st({ quando: "sei_mesi" }), st({ fissate: true, pulite: true, base: "supportata", porta: "locale" })]) for (const r of esitoDipendenze(sc, s).righe) assert.ok(r.testo && !/\{\w+\}/.test(r.testo), r.testo);
  });
}
