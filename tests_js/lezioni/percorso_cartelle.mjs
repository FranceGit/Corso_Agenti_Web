// Prove della lezione PO0.2 "File, cartelle e percorsi" (logica e geometria pure, entrambe le lingue).
import {
  elemento, figli, validaAperte, percorso, pezzi, righeArchivio, scelte, apri, su, esito, separatore,
  posizioneRiga, gettoni, geometriaEtichette, riquadroEtichetta, limiti, FORMATI,
} from "../../webapp/animazioni/percorso_cartelle.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  const grezza = leggi("percorso_cartelle.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario, E = sc.etichette, T = sc.testi;
  const VB = FORMATI.unico.vb, Fu = FORMATI.unico;
  const base = { ...L.segmenti[0].stato_animazione };
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const due = (t) => kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2;
  const parole = (seg) => seg.narrazione.join(" ").split(/\s+/).length
    + (seg.prova_tu ? [seg.prova_tu.dove, seg.prova_tu.guarda, ...seg.prova_tu.fai].join(" ").split(/\s+/).length : 0);
  const nomi = sc.elementi.map((x) => x.nome);

  prova(`[${lingua}] percorso_cartelle: passi, stesse chiavi, riassunto in 3 frasi, ≤ 250 parole, comandi esistenti`, () => {
    assert.equal(grezza.pillola, "PO0.2");
    assert.deepEqual(L.segmenti.map((x) => x.id), ["file", "cartelle", "percorso", "riassunto"]);
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) { assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id); validaAperte(sc, seg.stato_animazione.aperte, seg.stato_animazione.file); }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const n = L.segmenti.reduce((k, s) => k + parole(s), 0);
    assert.ok(n <= 250, `${n} parole`);
    for (const seg of L.segmenti.slice(0, -1)) {
      assert.equal(seg.stato_animazione.passo, seg.id);
      assert.ok(/\b(finestra|window) 3\b/i.test(seg.prova_tu.dove));
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok([...nomi, E.torna_su].includes(m[1]), `${seg.id}: «${m[1]}»`);
    }
  });

  prova(`[${lingua}] percorso_cartelle: ogni «Prova tu» si può eseguire dal suo stato, nell'ordine scritto`, () => {
    for (const seg of L.segmenti.slice(0, -1)) {
      let st = { ...seg.stato_animazione, aperte: [...seg.stato_animazione.aperte] };
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) {
        const volte = /due volte|twice/.test(f) ? 2 : 1;
        for (let v = 0; v < volte; v++) {
          if (m[1] === E.torna_su) st = { ...st, ...su(sc, st) };
          else { const x = sc.elementi.find((y) => y.nome === m[1]); assert.ok(scelte(sc, st.aperte).includes(x.id), `${seg.id}: «${m[1]}» non si può premere qui`); st = { ...st, ...apri(sc, st, x.id) }; }
        }
      }
    }
  });

  prova(`[${lingua}] percorso_cartelle: aprire e tornare su compongono e accorciano il percorso`, () => {
    const sep = separatore(sc);
    assert.equal(sep, "/");
    let st = { passo: "percorso", aperte: [sc.radice], file: "" };
    assert.equal(esito(sc, st).testo, T.attesa);
    assert.equal(percorso(sc, st.aperte), elemento(sc, sc.radice).nome);
    for (const id of ["officina", "o0", "clienti"]) { st = { ...st, ...apri(sc, st, id) }; assert.equal(esito(sc, st, "apri").classe, "ok"); }
    st = { ...st, ...apri(sc, st, "sofia") };
    assert.equal(percorso(sc, st.aperte, st.file), ["corso", "officina", "o0", "clienti", "sofia"].map((id) => elemento(sc, id).nome).join(sep));
    assert.ok(esito(sc, st).testo.includes(percorso(sc, st.aperte, st.file)));
    assert.equal(pezzi(sc, st.aperte, st.file).length, 5);
    st = { ...st, ...su(sc, st) };
    assert.equal(st.file, "");
    st = { ...st, ...su(sc, st) };
    assert.deepEqual(st.aperte, ["corso", "officina", "o0"]);
    assert.ok(esito(sc, st, "su").testo.includes(elemento(sc, "o0").nome));
    const cima = su(sc, { aperte: [sc.radice], file: "" });
    assert.equal(cima.cambia, false);
    assert.equal(esito(sc, { aperte: [sc.radice], file: "" }, "su_fermo").testo, T.gia_in_cima);
    // errori chiari
    assert.throws(() => apri(sc, { aperte: [sc.radice], file: "" }, "sofia"), /non sta nella cartella aperta/);
    assert.throws(() => validaAperte(sc, ["officina"]), /cominciare/);
    assert.throws(() => validaAperte(sc, ["corso", "o0"]), /non sta dentro/);
    assert.throws(() => validaAperte(sc, ["corso"], "note"), /non sta nell'ultima/);
    assert.throws(() => figli(sc, "note"), /non è una cartella/);
    assert.throws(() => elemento(sc, "nulla"), /sconosciuto/);
    assert.throws(() => separatore({ ...sc, separatore: "" }), /separatore/);
    for (const t of [T.attesa, T.gia_in_cima, esito(sc, st, "su").testo]) assert.ok(pulito(t) && due(t), t);
  });

  prova(`[${lingua}] percorso_cartelle: archivio, foglio e percorso stanno nella scena nel caso più lungo`, () => {
    // il caso più lungo: tutte le cartelle aperte fino a clienti, con il file aperto
    const lungo = { aperte: ["corso", "officina", "o0", "clienti"], file: "sofia" };
    const righe = righeArchivio(sc, lungo.aperte, lungo.file);
    const A = Fu.archivio;
    righe.forEach((r, i) => {
      const p = posizioneRiga(r, i);
      const w = kit.larghezzaStimata(elemento(sc, r.id).nome, 15, { grassetto: true });
      assert.ok(p.x + A.icona + 8 + w <= A.x + A.w - 6, `riga ${r.id} larga`);
      assert.ok(p.y + 8 <= A.y + A.h && p.y - 12 >= A.y, `riga ${r.id} fuori`);
    });
    // anche con o1 aperta al posto di o0
    righeArchivio(sc, ["corso", "officina", "o1"], "elenco").forEach((r, i) => assert.ok(posizioneRiga(r, i).y + 8 <= A.y + A.h));
    const g = gettoni(sc, lungo.aperte, lungo.file, kit);
    assert.ok(g.at(-1).x + g.at(-1).w <= Fu.riga.x + Fu.riga.w - 6, "percorso troppo lungo per la riga");
    for (const x of sc.elementi.filter((y) => y.tipo === "file")) {
      assert.ok(kit.larghezzaStimata(x.nome, 15, { grassetto: true }) <= Fu.foglio.w - 2 * Fu.foglio.pad, x.nome);
      for (const r of x.righe) assert.ok(kit.aCapoPx(r, 14, limiti().foglio.max).length <= limiti().foglio.righe, r);
    }
    for (const e of geometriaEtichette(sc, kit)) { const b = riquadroEtichetta(e, kit); assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0, e.testo); }
    assert.ok(Fu.archivio.y + Fu.archivio.h < Fu.riga.y && Fu.riga.y + Fu.riga.h < Fu.banda.y && Fu.banda.y + Fu.banda.h <= VB.h);
    for (const t of sc.elementi.filter((x) => x.tipo === "cartella")) assert.ok(pulito(kit.riempi(T.apri_cartella, { nome: t.nome, n: t.dentro.length })) && due(kit.riempi(T.apri_cartella, { nome: t.nome, n: 9 })));
    assert.ok(due(kit.riempi(T.apri_file, { nome: "sofia_bianchi.txt", percorso: percorso(sc, lungo.aperte, lungo.file) })));
  });
}
