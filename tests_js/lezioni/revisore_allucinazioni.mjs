// Prove della lezione P2.4 "Allucinazioni e grounding" riscritta con il kit (logica pura e geometria, entrambe le lingue).
// Il comportamento nel DOM (ogni passo, ogni comando) lo provano tests_js/misura_testi.mjs (DOM simulato) e le foto su
// Chrome vero del cantiere.
import { arricchisci, correggi, testoConteggio, geometriaEtichette, riquadroEtichetta, riquadroRiga, riquadroDoc, limiti, larghezzaTarga, segmentiViaggio, segmentiFalsa, FORMATI } from "../../webapp/animazioni/revisore_allucinazioni.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "revisore_allucinazioni: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("revisore_allucinazioni.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, ...d });
  const VB = FORMATI.unico.vb;
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  const combinazioni = [];
  for (let fonti = sc.fonti.min; fonti <= sc.fonti.max; fonti++) for (const agente of ["onesto", "inventa"]) for (const non_so of [true, false]) for (const citazioni of [true, false])
    combinazioni.push(st({ fonti, agente, non_so, citazioni }));
  const parole = (s) => s.narrazione.join(" ").split(/\s+/).length + (s.prova ? s.prova.split(/\s+/).length : 0);

  prova(`[${lingua}] revisore_allucinazioni: passi con «Prova tu», stesse chiavi, riassunto in 3 frasi, <= 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca il «Prova tu»`);
    }
    const r = L.segmenti.at(-1);
    assert.ok(r.id === "riassunto" && r.narrazione.length === 3 && !r.prova);
    const passi = L.segmenti.slice(0, -1);
    assert.ok(passi.length >= 5 && passi.length <= 6);
    assert.equal(passi.at(-1).id, "revisore", "il «Decidi tu» è l'ultimo passo");
    const n = L.segmenti.reduce((t, s) => t + parole(s), 0);
    assert.ok(n <= 500, `${n} parole`);
    for (const id of ["tre_tipi", "non_so", "grounding", "inventa", "revisore"]) assert.ok(L.segmenti.some((s) => s.id === id), `${id}: serve agli aiuti delle domande`);
  });

  prova(`[${lingua}] revisore_allucinazioni: comandi del passo noti, finestre citate, stato iniziale coerente`, () => {
    const gruppi = ["fonti", "regole", "agente", "revisore"];
    for (const seg of L.segmenti.slice(0, -1)) {
      const s = seg.stato_animazione;
      assert.ok(s.comandi.length > 0 && s.comandi.every((g) => gruppi.includes(g)), seg.id);
      assert.ok(/\b[1-4]\b/.test(seg.prova), `${seg.id}: il «Prova tu» non cita le finestre per numero`);
      assert.deepEqual(s.etichette, {});
      assert.equal(s.verificato, false);
      assert.equal(s.revisore, seg.id === "revisore");
    }
    const seg = (id) => L.segmenti.find((s) => s.id === id).stato_animazione;
    assert.ok(seg("tre_tipi").fonti === sc.fonti.max && seg("tre_tipi").comandi.includes("fonti"));
    assert.ok(seg("non_so").fonti === 0 && seg("non_so").non_so === false && seg("non_so").comandi.includes("regole"));
    assert.ok(seg("grounding").citazioni && seg("grounding").comandi.includes("regole"));
    assert.ok(seg("inventa").agente === "onesto" || seg("inventa").agente === "inventa");
    assert.ok(seg("inventa").comandi.includes("agente"));
    assert.ok(seg("revisore").comandi.includes("revisore"));
    for (const seg2 of L.segmenti.filter((x) => x.prova)) assert.ok(!/spariscono|disappear|diventano|turn (green|red|grey)|si accendono di|light up in/.test(seg2.prova.toLowerCase().replace(/«[^»]*»/g, "")), `${seg2.id}: la prova anticipa l'esito`);
  });

  prova(`[${lingua}] revisore_allucinazioni: più fonti = più campi verificati; «non lo so» toglie gli inventati; citazioni solo sui verificati`, () => {
    const v = (f) => arricchisci(sc, st({ fonti: f, agente: "onesto", non_so: false })).conteggi;
    for (let f = sc.fonti.min; f < sc.fonti.max; f++) assert.ok(v(f + 1).verificato > v(f).verificato, `fonti ${f}`);
    assert.ok(v(0).inventato > 0);
    assert.equal(arricchisci(sc, st({ fonti: 0, agente: "onesto", non_so: true })).conteggi.inventato, 0);
    const c = arricchisci(sc, st({ fonti: 2, citazioni: true }));
    for (const x of c.campi) assert.equal(!!x.citazione, x.origine === "verificato", x.id);
    assert.ok(arricchisci(sc, st({ fonti: 2, citazioni: false })).campi.every((x) => !x.citazione));
    // stessi valori con e senza citazioni
    assert.deepEqual(arricchisci(sc, st({ fonti: 2, citazioni: false })).campi.map((x) => x.valore), c.campi.map((x) => x.valore));
  });

  prova(`[${lingua}] revisore_allucinazioni: l'agente che inventa ignora «non lo so», spaccia ipotesi per fatti, cita una fonte falsa`, () => {
    const o = arricchisci(sc, st({ fonti: 1, agente: "onesto" }));
    const i = arricchisci(sc, st({ fonti: 1, agente: "inventa" }));
    assert.equal(i.conteggi.sconosciuto, 0);
    assert.ok(o.conteggi.sconosciuto > 0);
    assert.ok(i.falsa && i.campi.some((x) => x.falsa && x.citazione === sc.fonte_falsa_breve));
    assert.ok(!arricchisci(sc, st({ fonti: 1, agente: "inventa", citazioni: false })).falsa);
    const ip = sc.campi.find((x) => x.ipotesi !== null && x.fonte === null);
    assert.equal(i.campi.find((x) => x.id === ip.id).valore, ip.ipotesi_fatto);
    assert.equal(o.campi.find((x) => x.id === ip.id).valore, ip.ipotesi);
  });

  prova(`[${lingua}] revisore_allucinazioni: la soglia «quasi» viene da scenario.quota_quasi; chiave mancante = errore`, () => {
    const s = st({ fonti: 1, agente: "inventa", revisore: true });
    const veri = Object.fromEntries(arricchisci(sc, s).campi.filter((c) => c.origine !== "sconosciuto").map((c) => [c.id, c.origine]));
    const ids = Object.keys(veri);
    const altra = (e) => ["verificato", "ipotesi", "inventato"].find((x) => x !== e);
    // tutte etichettate, ne sbaglio abbastanza da stare appena sotto la quota
    const n = ids.length, giuste = Math.ceil(sc.quota_quasi * n) - 1;
    const et = Object.fromEntries(ids.map((id, i) => [id, i < giuste ? veri[id] : altra(veri[id])]));
    const r = correggi(sc, s, et);
    assert.equal(r.giusti, giuste);
    assert.equal(r.esito.tipo, "male");
    assert.equal(correggi({ ...sc, quota_quasi: giuste / n }, s, et).esito.tipo, "avviso", "la quota sposta il giallo");
    const { quota_quasi, ...senza } = sc;
    assert.throws(() => correggi(senza, s, et), /quota_quasi/);
  });

  prova(`[${lingua}] revisore_allucinazioni: Decidi tu — correzione campo per campo, senza scorciatoie costanti`, () => {
    const s = st({ fonti: 1, agente: "inventa", revisore: true });
    const veri = Object.fromEntries(arricchisci(sc, s).campi.filter((c) => c.origine !== "sconosciuto").map((c) => [c.id, c.origine]));
    const giusta = correggi(sc, s, veri);
    assert.equal(giusta.giusti, giusta.totale);
    assert.equal(giusta.esito.tipo, "ok");
    const vuota = correggi(sc, s, {});
    assert.equal(vuota.giusti, 0);
    assert.ok(vuota.risultati.every((r) => !r.dato));
    // risposta costante: mai più di 3 campi su 7 (tre etichette per sette campi: 3 è il minimo possibile)
    for (const e of ["verificato", "ipotesi", "inventato"]) {
      const r = correggi(sc, s, Object.fromEntries(Object.keys(veri).map((id) => [id, e])));
      assert.ok(r.giusti <= 3, `sempre «${e}»: ${r.giusti}`);
      assert.notEqual(r.esito.tipo, "ok");
    }
    // anche ciclando le tre etichette nell'ordine dell'elenco
    const ids = Object.keys(veri);
    const tre = ["verificato", "ipotesi", "inventato"];
    for (let sp = 0; sp < 3; sp++) {
      const avanti = correggi(sc, s, Object.fromEntries(ids.map((id, i) => [id, tre[(i + sp) % 3]])));
      const indietro = correggi(sc, s, Object.fromEntries(ids.map((id, i) => [id, tre[(((sp - i) % 3) + 3) % 3]])));
      assert.ok(avanti.giusti <= 3 && indietro.giusti <= 3, `ciclo ${sp}: ${avanti.giusti} / ${indietro.giusti}`);
    }
    for (const r of [...giusta.risultati, ...vuota.risultati]) assert.ok(pulito(r.testo), r.testo);
    for (const x of [giusta.esito, vuota.esito]) assert.ok(pulito(x.testo));
    assert.throws(() => correggi(sc, s, { settore: "boh" }));
    assert.equal(correggi(sc, st({ fonti: 3, agente: "onesto", non_so: true }), {}).totale, sc.campi.filter((c) => c.fonte !== null || c.ipotesi !== null).length);
  });

  prova(`[${lingua}] revisore_allucinazioni: testi completi; conteggi al singolare; ogni combinazione con valori brevi che stanno nella riga`, () => {
    for (const s of combinazioni) {
      const a = arricchisci(sc, s);
      assert.ok(pulito(a.riepilogo));
      a.campi.forEach((c, i) => {
        assert.ok(pulito(c.valore) && pulito(c.breve) && pulito(c.segnale), c.id);
        const r = riquadroRiga(i);
        const fineValore = r.x0 + 10 + kit.larghezzaStimata(c.breve, 14, { grassetto: true });
        assert.ok(fineValore <= r.x1 - 40, `valore troppo lungo: «${c.breve}»`);
        if (c.citazione) {
          const fineNome = r.x0 + 10 + kit.larghezzaStimata(c.nome, 14);
          assert.ok(fineNome + 6 <= r.x1 - 40 - larghezzaTarga(kit, c.citazione), `«${c.nome}» tocca la targhetta «${c.citazione}»`);
        }
      });
      assert.deepEqual(arricchisci(sc, s), a, "deterministico");
    }
    for (const o of ["verificato", "ipotesi", "inventato", "sconosciuto"]) for (const n of [0, 1, 7]) {
      const t = testoConteggio(sc, o, n);
      assert.ok(pulito(t));
      assert.ok(FORMATI.unico.conteggi.x + 40 + kit.larghezzaStimata(t, 14, { grassetto: true }) <= FORMATI.unico.fonti.x + FORMATI.unico.fonti.w + 30, t);
    }
    assert.throws(() => arricchisci(sc, st({ fonti: 9 })));
    assert.throws(() => arricchisci(sc, st({ agente: "boh" })));
  });

  prova(`[${lingua}] revisore_allucinazioni: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    const fisse = riq.filter((x) => !x.e.alternativa);
    for (let i = 0; i < fisse.length; i++) for (let j = i + 1; j < fisse.length; j++) {
      const a = fisse[i].b, d = fisse[j].b;
      assert.ok(!(a.x0 < d.x1 && d.x0 < a.x1 && a.y0 < d.y1 && d.y0 < a.y1), `«${fisse[i].e.testo}» tocca «${fisse[j].e.testo}»`);
    }
    const U = FORMATI.unico;
    assert.ok(riquadroRiga(sc.campi.length - 1).y1 <= U.scheda.y + U.scheda.h - 4, "l'ultima riga esce dalla scheda");
    assert.ok(riquadroDoc(3).y1 < U.conteggi.titolo_y - 16, "la fonte falsa tocca i conteggi");
    assert.ok(U.conteggi.y0 + 3 * U.conteggi.passo + 4 <= VB.h);
  });

  prova(`[${lingua}] revisore_allucinazioni: i viaggi dei valori e il filo della fonte falsa restano nella scena`, () => {
    for (let i = 0; i < sc.campi.length; i++) for (const d of [null, 0, 1, 2]) {
      const tr = kit.tracciato(segmentiViaggio(i, d));
      for (let k = 0; k <= 30; k++) { const p = tr.punto(k / 30); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); }
    }
    for (let i = 0; i < sc.campi.length; i++) { const tr = kit.tracciato(segmentiFalsa(i)); for (let k = 0; k <= 30; k++) { const p = tr.punto(k / 30); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); } }
  });
}
