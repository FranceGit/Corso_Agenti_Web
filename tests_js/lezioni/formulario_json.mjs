// Prove della lezione PO0.3 "JSON e YAML: formulari per i programmi" (logica e geometria pure, entrambe le lingue).
import {
  campoDi, valore, righeFile, leggiFile, esito, yRiga, casella, geometriaEtichette, riquadroEtichetta, limiti, FORMATI,
} from "../../webapp/animazioni/formulario_json.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  const grezza = leggi("formulario_json.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario, E = sc.etichette, T = sc.testi;
  const Fu = FORMATI.unico, VB = Fu.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const tre = (t) => kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= limiti().banda.righe;
  const parole = (seg) => seg.narrazione.join(" ").split(/\s+/).length
    + (seg.prova_tu ? [seg.prova_tu.dove, seg.prova_tu.guarda, ...seg.prova_tu.fai].join(" ").split(/\s+/).length : 0);

  prova(`[${lingua}] formulario_json: passi, stesse chiavi, riassunto in 3 frasi, ≤ 250 parole, comandi esistenti`, () => {
    assert.equal(grezza.pillola, "PO0.3");
    assert.deepEqual(L.segmenti.map((x) => x.id), ["campi", "virgola", "yaml", "riassunto"]);
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const n = L.segmenti.reduce((k, s) => k + parole(s), 0);
    assert.ok(n <= 250, `${n} parole`);
    const nomi = [E.cambia_email, E.togli_virgola, E.rimetti_virgola, E.mostra_yaml, E.mostra_json];
    for (const seg of L.segmenti.slice(0, -1)) {
      assert.equal(seg.stato_animazione.passo, seg.id);
      assert.ok(/\b(finestra|window) 3\b/i.test(seg.prova_tu.dove));
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(nomi.includes(m[1]), `${seg.id}: «${m[1]}»`);
    }
  });

  prova(`[${lingua}] formulario_json: il JSON ha graffe, campi «nome: valore» e virgole giuste; si legge tutto`, () => {
    const r = righeFile(sc, base);
    assert.equal(r.length, sc.campi.length + 2);
    assert.equal(r[0], sc.sintassi.json.apri);
    assert.equal(r.at(-1), sc.sintassi.json.chiudi);
    r.slice(1, -1).forEach((x, i) => {
      assert.ok(x.includes(`"${sc.campi[i].chiave}": "`), x);
      assert.equal(x.endsWith(","), i < sc.campi.length - 1, `virgola della riga ${x}`);
    });
    // il file prodotto è un JSON vero: lo legge anche JSON.parse con gli stessi valori
    const obj = JSON.parse(r.join("\n"));
    for (const c of sc.campi) assert.equal(obj[c.chiave], valore(sc, base, c.chiave));
    const l = leggiFile(sc, base);
    assert.ok(l.ok && l.campi.length === sc.campi.length);
    assert.equal(esito(sc, base).testo, T.attesa);
  });

  prova(`[${lingua}] formulario_json: cambiare l'email cambia file e formulario; i valori girano`, () => {
    const c = campoDi(sc, sc.campo_che_cambia);
    const visti = new Set();
    for (let i = 0; i < c.valori.length * 2; i++) {
      const st = { ...base, email: i };
      visti.add(valore(sc, st, c.chiave));
      assert.ok(JSON.parse(righeFile(sc, st).join("\n"))[c.chiave] === valore(sc, st, c.chiave));
      assert.ok(esito(sc, st, "email").testo.includes(valore(sc, st, c.chiave)));
    }
    assert.equal(visti.size, c.valori.length);
    assert.ok(c.valori.length >= 3, "servono almeno tre email perché «due volte» cambi davvero");
  });

  prova(`[${lingua}] formulario_json: senza una virgola il file non è più JSON e il programma non legge niente`, () => {
    const rotto = { ...base, passo: "virgola", virgola: false };
    const r = righeFile(sc, rotto);
    assert.throws(() => JSON.parse(r.join("\n")));
    const l = leggiFile(sc, rotto);
    assert.equal(l.ok, false);
    assert.deepEqual(l.campi, []);
    // la riga dell'errore è quella del campo dopo la virgola tolta
    const i = sc.campi.findIndex((x) => x.chiave === sc.virgola_tolta_dopo);
    assert.ok(r[l.riga - 1].includes(`"${sc.campi[i + 1].chiave}"`));
    const e = esito(sc, rotto, "togli");
    assert.equal(e.classe, "male");
    assert.ok(e.testo.includes(String(l.riga)) && pulito(e.testo) && tre(e.testo), e.testo);
    assert.equal(esito(sc, { ...rotto, virgola: true }, "rimetti").testo, T.rimessa);
    assert.throws(() => leggiFile({ ...sc, virgola_tolta_dopo: sc.campi.at(-1).chiave }, rotto), /non è l'ultimo/);
    assert.throws(() => campoDi(sc, "telefono"), /sconosciuto/);
  });

  prova(`[${lingua}] formulario_json: YAML scrive gli stessi campi senza graffe; il formulario resta uguale`, () => {
    const y = { ...base, formato: "yaml" };
    const r = righeFile(sc, y);
    assert.equal(r.length, sc.campi.length);
    assert.ok(r.every((x) => !x.includes("{") && !x.includes("\"")));
    assert.deepEqual(leggiFile(sc, y).campi, leggiFile(sc, base).campi);
    assert.equal(esito(sc, y, "yaml").testo, T.in_yaml);
    assert.equal(esito(sc, base, "json").testo, T.in_json);
    assert.throws(() => righeFile(sc, { ...base, formato: "xml" }), /formato/);
    assert.throws(() => righeFile({ ...sc, sintassi: {} }, base), /sintassi/);
    for (const t of Object.values(T)) assert.ok(pulito(kit.riempi(t, { n: 3, valore: "s.bianchi@esempio.it", riga: 3 })) && tre(kit.riempi(t, { n: 3, valore: "s.bianchi@esempio.it", riga: 3 })), t);
  });

  prova(`[${lingua}] formulario_json: righe del file, caselle ed etichette stanno nei loro riquadri`, () => {
    for (const st of [base, { ...base, formato: "yaml" }]) for (let e = 0; e < 3; e++) {
      const r = righeFile(sc, { ...st, email: e });
      r.forEach((x, i) => { assert.ok(kit.larghezzaStimata(x, 14, { mono: true }) <= limiti().riga.max, `riga lunga «${x}»`); assert.ok(yRiga(i) + 6 <= Fu.file.y + Fu.file.h); });
    }
    sc.campi.forEach((c, i) => {
      const b = casella(i);
      assert.ok(b.y + b.h <= Fu.modulo.y + Fu.modulo.h - 4, `casella ${c.chiave}`);
      for (const v of [...c.valori, E.illeggibile]) assert.ok(kit.larghezzaStimata(v, 14, { grassetto: true }) <= limiti().valore.max, v);
    });
    for (const e of geometriaEtichette(sc, kit)) { const b = riquadroEtichetta(e, kit); assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0, e.testo); }
    assert.ok(Fu.file.x + Fu.file.w < Fu.modulo.x && Fu.file.y + Fu.file.h < Fu.banda.y && Fu.banda.y + Fu.banda.h <= VB.h);
    assert.ok(kit.larghezzaStimata(E.titolo_formulario, 15, { grassetto: true }) <= Fu.modulo.w - 2 * Fu.modulo.pad);
  });
}
