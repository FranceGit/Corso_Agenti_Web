// Prove della lezione P2.2 "Output strutturati" riscritta con il kit (logica pura e geometria, entrambe le lingue).
// Il comportamento nel DOM (ogni passo, ogni comando) lo provano tests_js/misura_testi.mjs (DOM simulato) e le foto su
// Chrome vero del cantiere.
import { simula, valida, datiAgente, verdetto, nomeVerdetto, verifica, mostraValore, geometriaEtichette, riquadroEtichetta, riquadroRiga, limiti, FORMATI, segmentiRitorno, segmentiPersona, segmentiValore, frazioneCancello } from "../../webapp/animazioni/cancello_validazione.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "cancello_validazione: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("cancello_validazione.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const base = { ...L.segmenti.find((x) => x.id === "formato").stato_animazione }; // formato acceso, nessun guasto
  const st = (d = {}) => ({ ...base, ...d });
  const VB = FORMATI.unico.vb;
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  const combinazioni = [];
  for (const formato of [true, false]) for (const guasto of sc.guasti.map((g) => g.id)) for (const ritenta of [true, false]) for (let t = sc.tentativi.min; t <= sc.tentativi.max; t++) for (const json_grezzo of [false, true])
    combinazioni.push(st({ formato, guasto, ritenta, tentativi_max: t, json_grezzo }));
  const parole = (s) => s.narrazione.join(" ").split(/\s+/).length + (s.prova ? s.prova.split(/\s+/).length : 0);

  prova(`[${lingua}] cancello_validazione: passi con «Prova tu», stesse chiavi, riassunto in 3 frasi, <= 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca il «Prova tu»`);
    }
    const r = L.segmenti.at(-1);
    assert.ok(r.id === "riassunto" && r.narrazione.length === 3 && !r.prova);
    const passi = L.segmenti.slice(0, -1);
    assert.ok(passi.length >= 5 && passi.length <= 6);
    assert.equal(passi.at(-1).id, "decidi");
    const n = L.segmenti.reduce((t, s) => t + parole(s), 0);
    assert.ok(n <= 500, `${n} parole`);
    for (const id of ["formato", "cancello"]) assert.ok(L.segmenti.some((s) => s.id === id), `${id}: serve agli aiuti delle domande`);
  });

  prova(`[${lingua}] cancello_validazione: comandi del passo noti, finestre citate, stato iniziale in attesa`, () => {
    const gruppi = ["invia", "formato", "grezzo", "guasto", "ritenta", "tentativi", "decidi"];
    for (const seg of L.segmenti.slice(0, -1)) {
      const s = seg.stato_animazione;
      assert.ok(s.comandi.length > 0 && s.comandi.every((g) => gruppi.includes(g)), seg.id);
      assert.ok(/\b[1-4]\b/.test(seg.prova), `${seg.id}: il «Prova tu» non cita le finestre per numero`);
      assert.equal(s.verificato, false);
      assert.deepEqual(s.scelte, {});
      if (seg.id !== "decidi") assert.ok(s.comandi.includes("invia"), `${seg.id}: manca «Invia al CRM»`);
    }
    const seg = (id) => L.segmenti.find((s) => s.id === id).stato_animazione;
    assert.equal(seg("frase").formato, false);
    assert.ok(seg("formato").comandi.includes("grezzo"));
    assert.equal(seg("cancello").guasto, "fascia");
    assert.ok(seg("cancello").comandi.includes("guasto"));
    assert.ok(seg("persona").ritenta === false && seg("persona").comandi.includes("ritenta"));
    assert.ok(pulito(E.in_attesa) && pulito(E.vuoto_crm) && pulito(E.diario_attesa));
  });

  prova(`[${lingua}] cancello_validazione: senza formato la frase non passa mai, con il formato la scheda si compila`, () => {
    const frase = simula(sc, st({ formato: false }));
    assert.equal(frase.compilato, null);
    assert.ok(frase.eventi.some((e) => e.tipo === "persona"));
    assert.ok(frase.eventi.filter((e) => e.tipo === "uscita").every((e) => e.forma === "frase"));
    const ok = simula(sc, st({ formato: true, guasto: "nessuno" }));
    assert.ok(ok.compilato && ok.tentativi === 1 && ok.esito.tipo === "ok");
    for (const c of sc.schema) assert.ok(c.id in ok.compilato, c.id);
    assert.ok(pulito(sc.testi.frase_breve) && kit.aCapoPx(sc.testi.frase_breve, 14, limiti().frase.max).length <= limiti().frase.righe);
  });

  prova(`[${lingua}] cancello_validazione: ogni guasto è fermato sulla casella giusta, con il messaggio breve`, () => {
    const atteso = { fascia: "fascia", mancante: "motivazione", testo: "punteggio", fuori_scala: "punteggio" };
    for (const [g, campo] of Object.entries(atteso)) {
      const err = valida(sc, datiAgente(sc, st({ guasto: g }), 1));
      assert.equal(err.length, 1, g);
      assert.equal(err[0].campo, campo, g);
      assert.ok(pulito(err[0].testo) && pulito(err[0].breve));
      assert.ok(kit.larghezzaStimata(err[0].breve, 15, { grassetto: true }) <= limiti().banda.max, err[0].breve);
      assert.deepEqual(valida(sc, datiAgente(sc, st({ guasto: g }), 2)), [], `${g}: al secondo tentativo corretto`);
    }
    const c = simula(sc, st({ guasto: "fascia" }));
    assert.equal(c.tentativi, 2);
    assert.ok(c.eventi.some((e) => e.tipo === "ritorno") && c.eventi.some((e) => e.corregge === "fascia"));
    assert.equal(c.esito.tipo, "ok");
    const uno = c.eventi.find((e) => e.tipo === "cancello" && !e.ok);
    assert.ok(uno.testo.startsWith(sc.testi.cancello_ko_1), "con un solo problema il singolare");
  });

  prova(`[${lingua}] cancello_validazione: senza nuovi tentativi (o finiti) decide una persona e il CRM resta vuoto`, () => {
    const p = simula(sc, st({ guasto: "mancante", ritenta: false }));
    assert.equal(p.compilato, null);
    assert.equal(p.eventi.at(-1).tipo, "persona");
    assert.ok(!p.eventi.some((e) => e.tipo === "ritorno" || e.tipo === "compila"));
    assert.equal(simula(sc, st({ guasto: "mancante", ritenta: true })).esito.tipo, "ok");
    const frase = simula(sc, st({ formato: false, tentativi_max: 3 }));
    assert.equal(frase.eventi.filter((e) => e.tipo === "uscita").length, 3);
    assert.equal(frase.eventi.filter((e) => e.tipo === "ritorno").length, 2);
  });

  prova(`[${lingua}] cancello_validazione: ogni combinazione produce eventi completi; stati non previsti rifiutati`, () => {
    for (const s of combinazioni) {
      const p = simula(sc, s);
      assert.ok(pulito(p.esito.testo));
      for (const e of p.eventi) assert.ok(pulito(e.testo), `${JSON.stringify(s)}: «${e.testo}»`);
      assert.deepEqual(simula(sc, s), p, "deterministico");
      if (s.formato) for (const c of sc.schema) {
        const v = mostraValore(sc, c.id, datiAgente(sc, s, 1)[c.id], s.json_grezzo, sc.output_breve.motivazione);
        if (v !== null) assert.ok(kit.larghezzaStimata(v, 14, { grassetto: true }) <= limiti().valore.max, v);
      }
    }
    assert.throws(() => simula(sc, st({ guasto: "boh" })));
    assert.throws(() => simula(sc, st({ tentativi_max: 0 })));
    assert.throws(() => simula(sc, st({ formato: "si" })));
  });

  prova(`[${lingua}] cancello_validazione: Decidi tu coerente con il cancello e senza sequenze indovinabili`, () => {
    const veri = sc.decidi.casi.map((c) => verdetto(sc, c.dati));
    assert.equal(new Set(veri).size, veri.length, "ogni verdetto compare una volta sola");
    for (const v of veri) assert.ok(sc.decidi.verdetti.includes(v), v);
    for (const c of sc.decidi.casi) assert.ok(valida(sc, c.dati).length <= 1, `${c.id}: un solo errore per output`);
    const giuste = Object.fromEntries(sc.decidi.casi.map((c, i) => [c.id, veri[i]]));
    const v = verifica(sc, st({ scelte: giuste }));
    assert.equal(v.giuste, sc.decidi.casi.length);
    assert.equal(v.sintesi, E.tutto_giusto);
    assert.equal(verifica(sc, st({ scelte: {} })).giuste, 0);
    for (const x of sc.decidi.verdetti) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.decidi.casi.map((c) => [c.id, x])) })).giuste <= 1, `sempre «${x}»`);
    const lista = sc.decidi.verdetti;
    for (const l of [lista, lista.slice().reverse()]) for (let sp = 0; sp < l.length; sp++) {
      const r = verifica(sc, st({ scelte: Object.fromEntries(sc.decidi.casi.map((c, i) => [c.id, l[(i + sp) % l.length]])) }));
      assert.ok(r.giuste <= 1, `elenco con scarto ${sp}: ${r.giuste}`);
    }
    assert.ok(verifica(sc, st({ scelte: { [sc.decidi.casi[0].id]: veri[0] } })).sintesi.startsWith("1 "));
    for (const r of v.righe) assert.ok(pulito(r.testo));
    for (const r of verifica(sc, st({ scelte: Object.fromEntries(sc.decidi.casi.map((c) => [c.id, "passa"])) })).righe) assert.ok(pulito(r.testo));
    for (const x of lista) assert.ok(pulito(nomeVerdetto(sc, x)));
    // i valori dei casi stanno nelle righe dell'output e nelle caselle del CRM
    for (const c of sc.decidi.casi) for (const f of sc.schema) {
      const val = mostraValore(sc, f.id, c.dati[f.id], false, c.breve.motivazione);
      if (val !== null && val !== "") { assert.ok(kit.larghezzaStimata(val, 14, { grassetto: true }) <= limiti().valore.max, val); assert.ok(kit.larghezzaStimata(val, 14, { grassetto: true }) <= limiti().slot.max, val); }
    }
  });

  prova(`[${lingua}] cancello_validazione: «Prova tu» che non anticipano l'esito; testi completi`, () => {
    for (const seg of L.segmenti.filter((x) => x.prova)) assert.ok(!/persona|person|rimbalza|bounces|rosso|red|nessuna|none/.test(seg.prova.toLowerCase().replace(/«[^»]*»/g, "")), `${seg.id}: la prova anticipa l'esito`);
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(E); raccogli(sc.testi);
    for (const t of testi) assert.ok(t.trim().length > 0, "testo vuoto");
    for (const t of [E.tutto_giusto, kit.riempi(E.punteggio, { giuste: 4, totali: 5 }), kit.riempi(E.punteggio_1, { totali: 5 })]) assert.ok(kit.larghezzaStimata(t, 15, { grassetto: true }) <= limiti().banda.max, t);
    for (const k of ["breve_ok", "breve_persona", "breve_frase"]) assert.ok(kit.larghezzaStimata(sc.testi[k], 15, { grassetto: true }) <= limiti().banda.max, k);
    sc.decidi.casi.forEach((c, i) => {
      const t = `${kit.riempi(E.output_n, { n: i + 1 })}: ${E.nota_sbagliato} · ${nomeVerdetto(sc, verdetto(sc, c.dati))}`;
      assert.ok(kit.larghezzaStimata(t, 15, { grassetto: true }) <= limiti().banda.max, t);
    });
  });

  prova(`[${lingua}] cancello_validazione: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, d = riq[j].b;
      assert.ok(!(a.x0 < d.x1 && d.x0 < a.x1 && a.y0 < d.y1 && d.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // titolo del pannello e graffa, nomi delle caselle (chiavi JSON), tentativi
    const U = FORMATI.unico;
    assert.ok(U.pannello.x + 10 + kit.larghezzaStimata(E.uscita, 15, { grassetto: true }) <= U.pannello.x + U.pannello.w - 26, "titolo e graffa");
    for (const c of sc.schema) {
      assert.ok(kit.larghezzaStimata(`"${c.chiave}":`, 14, { mono: true }) <= limiti().chiave.max, c.chiave);
      assert.ok(kit.larghezzaStimata(c.nome, 14) <= limiti().chiave.max, c.nome);
    }
    for (const t of [E.manca, E.vuoto_crm]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= limiti().valore.max);
    for (let n = 1; n <= sc.tentativi.max; n++) assert.ok(kit.larghezzaStimata(String(n), 26, { grassetto: true }) + 6 + kit.larghezzaStimata(kit.riempi(E.tentativi_di, { max: sc.tentativi.max }), 14) <= limiti().tentativi.max);
    assert.ok(riquadroRiga(sc.schema.length - 1).y1 <= U.pannello.y + U.pannello.h - 18, "l'ultima riga tocca la graffa di chiusura");
    assert.ok(U.pannello.y + U.pannello.h < U.ritorno_y - 6 && U.persona.y + U.persona.h < U.banda.y);
  });

  prova(`[${lingua}] cancello_validazione: strade e viaggi restano nella scena; il valore che rimbalza tocca il cancello`, () => {
    for (const segs of [segmentiRitorno(), segmentiPersona(), ...sc.schema.map((_, i) => segmentiValore(i))]) {
      const tr = kit.tracciato(segs);
      for (let k = 0; k <= 30; k++) { const p = tr.punto(k / 30); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); }
    }
    // il gettone parte dalla riga, tocca il cancello e arriva nella casella del CRM anche quando è largo
    for (let i = 0; i < sc.schema.length; i++) for (const w of [48, 120, limiti().valore.max + 24]) {
      const f = frazioneCancello(i, w); assert.ok(f > 0 && f < 1, `${f}`);
      const [a, b] = segmentiValore(i, w)[0].linea;
      assert.ok(a.x - w / 2 >= FORMATI.unico.pannello.x && b.x + w / 2 <= FORMATI.unico.crm.x + FORMATI.unico.crm.w, `gettone largo ${w}`);
    }
  });
}
