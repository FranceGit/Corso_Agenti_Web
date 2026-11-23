// Prove della lezione PO1.3 "La dieta dell'immagine" (Officina O1): logica pura e geometria, entrambe le lingue.
import { contesto, righeIgnora, torri, size, bersaglio, peso, plurale, geometriaEtichette, riquadroEtichetta, riquadroScheda, riquadroChip, riquadriTorre, viaggioScheda, rimbalzoScheda, frecciaCopia, frecciaStadi, VB, G } from "../../webapp/animazioni/dieta_immagine.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  // PILOTA (23/11/2026): il «Prova tu» e' in tre parti (dove, fai, guarda); le prove leggono il testo unito
  const testoProva = (s) => (s && s.prova_tu ? [s.prova_tu.dove, ...s.prova_tu.fai, s.prova_tu.guarda].join(" ") : "");
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "dieta_immagine: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("dieta_immagine.json"), lingua);
  const sc = L.scenario;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const segnaposto = /\{\w+\}|undefined|NaN|null/;
  const GRUPPI = ["ignora", "build", "stadi", "bersaglio"];
  const tutteVoci = sc.voci_ignora.map((v) => v.id);

  prova(`[${lingua}] dieta_immagine: segmenti validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.ok(s.stato_animazione.comandi.length && s.stato_animazione.comandi.every((g) => GRUPPI.includes(g)), s.id);
      contesto(sc, s.stato_animazione.ignora);
      bersaglio(sc, s.stato_animazione.target);
      if (s.id !== "riassunto") assert.ok(testoProva(s), `${s.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
  });

  prova(`[${lingua}] dieta_immagine: parole <= 500, finestre citate per numero, il «Prova tu» non dice l'esito`, () => {
    const parole = L.segmenti.flatMap((s) => [...s.narrazione, testoProva(s) || ""]).join(" ").split(/\s+/).filter(Boolean).length;
    assert.ok(parole <= 500, `${parole} parole`);
    for (const s of L.segmenti.filter((x) => testoProva(x))) assert.match(testoProva(s), /(finestra|window) [1-4]/, s.id);
    for (const s of L.segmenti.filter((x) => testoProva(x))) assert.ok(!/\bMB\b|\bGB\b|\.env|saltat|skipped/.test(testoProva(s)), `${s.id}: il «Prova tu» anticipa un risultato`);
  });

  prova(`[${lingua}] dieta_immagine: il contesto e .dockerignore`, () => {
    const tutto = contesto(sc, []);
    assert.equal(tutto.inviati.length, sc.file.length);
    assert.ok(tutto.segreto, "senza .dockerignore il .env arriva al builder");
    const senzaEnv = contesto(sc, ["env"]);
    assert.ok(!senzaEnv.segreto && senzaEnv.esclusi.includes("env"));
    const pulito = contesto(sc, tutteVoci);
    assert.deepEqual(pulito.inviati, ["app", "req"], "restano solo codice e requirements");
    assert.ok(pulito.kb < tutto.kb / 100, "il contesto pulito pesa molto meno");
    assert.deepEqual(righeIgnora(sc, ["git", "env"]), [".env", ".git"], "righe nell'ordine del file");
    assert.throws(() => contesto(sc, ["sconosciuta"]));
  });

  prova(`[${lingua}] dieta_immagine: multi-stage e --target (BuildKit salta gli stadi che non servono)`, () => {
    assert.equal(torri(sc, "uno").length, 1);
    assert.equal(torri(sc, "multi").length, 2);
    assert.ok(size(sc, "multi") < size(sc, "uno") / 4, "l'immagine multi-stage è molto più piccola");
    const fin = torri(sc, "multi").find((t) => t.finale);
    assert.ok(!fin.strati.some((x) => x.pesante), "nell'immagine finale niente base completa ne' cache");
    assert.ok(fin.strati.some((x) => x.id === sc.copia.a) && torri(sc, "multi")[0].strati.some((x) => x.id === sc.copia.da));
    assert.deepEqual(bersaglio(sc, "finale"), { costruiti: ["costruzione", "finale"], saltati: ["test"], immagine: "finale" });
    assert.deepEqual(bersaglio(sc, "test").saltati, ["finale"]);
    assert.deepEqual(bersaglio(sc, "costruzione").costruiti, ["costruzione"]);
    assert.ok(sc.dockerfile.multi.some((r) => r.startsWith("COPY --from=")) && sc.dockerfile.multi.filter((r) => r.startsWith("FROM")).length === 2);
  });

  prova(`[${lingua}] dieta_immagine: pesi leggibili, plurali, esiti senza segnaposto`, () => {
    assert.equal(peso(sc, 3), "3 KB");
    assert.equal(peso(sc, 1024), "1 MB");
    assert.equal(peso(sc, 1536), `1${sc.etichette.separatore_decimale}5 MB`);
    assert.ok(peso(sc, size(sc, "uno") * 1024).endsWith("GB"));
    assert.equal(plurale(sc.testi, "n_file", 1), "1 file");
    for (const ign of [[], ["env"], tutteVoci]) {
      const c = contesto(sc, ign);
      for (const k of ["esito_contesto_segreto", "esito_contesto_pulito"]) {
        const t = kit.riempi(sc.testi[k], { peso: peso(sc, c.kb), inviati: plurale(sc.testi, "n_file", c.inviati.length), esclusi: plurale(sc.testi, "n_file", c.esclusi.length) });
        assert.ok(!segnaposto.test(t), t);
      }
    }
    for (const k of Object.keys(sc.testi)) if (k.endsWith("_1")) assert.ok(sc.testi[k.slice(0, -2)], `${k} senza plurale`);
  });

  prova(`[${lingua}] dieta_immagine: la scena regge le zone misurate con testo >= 13 px reali`, () => {
    for (const [w, h] of [[560, 480], [611, 424], [804, 602], [788, 782]]) assert.ok(kit.pxReali(15, { w, h }, VB) >= 13, `${w}x${h}`);
  });

  for (const vista of ["contesto", "stadi", "bersaglio"]) prova(`[${lingua}] dieta_immagine (${vista}): testo >= 15 unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit, vista, {});
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= 15, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori dalla scena`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], d = riq[j];
      if (a.e.alternativa && a.e.alternativa === d.e.alternativa && a.e.y === d.e.y) continue; // stati alternativi dello stesso stadio
      if (a.e.gruppo && d.e.gruppo && a.e.gruppo !== d.e.gruppo) continue; // composizioni diverse (uno stadio / multi-stage)
      if ((a.e.gruppo === "uno" && d.e.id.startsWith("freccia")) || (d.e.gruppo === "uno" && a.e.id.startsWith("freccia"))) continue;
      const x = a.b, y = d.b;
      assert.ok(!(x.x0 < y.x1 && y.x0 < x.x1 && x.y0 < y.y1 && y.y0 < x.y1), `«${a.e.testo}» tocca «${d.e.testo}»`);
    }
  });

  prova(`[${lingua}] dieta_immagine: schede, chip, torri, frecce e note al loro posto`, () => {
    const ultima = riquadroScheda(sc.file.length - 1);
    assert.ok(ultima.y + ultima.h <= G.cartella.y + G.cartella.h - 4, "le schede stanno nella cartella");
    const ultimoChip = riquadroChip(sc.file.length - 1);
    assert.ok(ultimoChip.y + ultimoChip.h <= G.strato.y + G.strato.h - 4, "i chip stanno nello strato");
    assert.ok(G.cartella.x + G.cartella.w < G.builder.x && G.builder.x + G.builder.w < G.immagine.x, "cartella, builder e immagine affiancati");
    for (const st of ["uno", "multi"]) torri(sc, st).forEach((t, k) => {
      const r = riquadriTorre(sc, st, k);
      assert.ok(r.at(-1).y > G.torre.titolo_y + 8, `${st}/${t.id}: la torre resta sotto il titolo`);
      for (const q of r) assert.ok(q.h >= 24, `${st}/${t.id}: strato troppo basso per il testo`);
    });
    const [c0, c1] = G.colonne.multi;
    const larghezzaFreccia = Math.max(...sc.etichette.freccia_copia.map((r) => kit.larghezzaStimata(r, 15, { mono: true, grassetto: true })));
    assert.ok(larghezzaFreccia <= c1.x - (c0.x + c0.w) - 4, "la scritta della freccia sta fra le due torri");
    // la nota degli stadi sta sopra la torre finale, quella del contesto sotto il builder
    const torreFinale = riquadriTorre(sc, "multi", 1);
    const righeStadi = kit.aCapoPx(sc.testi.nota_fuori, 15, G.nota_stadi.max, { grassetto: true });
    assert.ok(righeStadi.length <= 2 && G.nota_stadi.y + righeStadi.length * 19.5 - 9 < torreFinale.at(-1).y, "nota sopra la torre finale");
    for (const t of [sc.testi.nota_segreto, sc.testi.nota_pulito]) assert.ok(kit.aCapoPx(t, 15, G.nota.max, { grassetto: true }).length <= 2, t);
    assert.ok(G.nota.x + G.nota.max + 16 <= G.immagine.x, "la nota del contesto non entra nell'immagine");
    const tutti = [];
    sc.file.forEach((_, i) => { tutti.push(viaggioScheda(i, i), rimbalzoScheda(i)); });
    tutti.push(frecciaCopia(sc));
    for (const d of sc.bersaglio.stadi) for (const p of d.dipende) tutti.push(frecciaStadi(p, d.id));
    for (const segm of tutti) for (const s of segm) { const tr = kit.tracciato([s]); for (let f = 0; f <= 20; f++) { const q = tr.punto(f / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= VB.h, JSON.stringify(q)); } }
    const t = kit.riempi(sc.testi.immagine_uguale, { stadio: sc.bersaglio.stadi[0].nome });
    assert.ok(kit.larghezzaStimata(t, 16, { grassetto: true }) + G.risultato.x <= G.stadio.finale.x - 8 || G.risultato.y > G.stadio.finale.y + G.stadio.finale.h, "il risultato non tocca lo stadio finale");
  });
}
