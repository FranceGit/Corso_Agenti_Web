// Prove della lezione PO2.3 "Il filo dei log" (logica e geometria pure, entrambe le lingue).
import {
  nastro, righeLead, emailVuote, righeRosse, filo, esitoTest, coda, FORMATI, sceltaFormato, geometriaEtichette, riquadroEtichetta, limiti,
  riquadroStazione, rigaNastro, righeVisibili, segmentoFilo, segmentoFraParti, riquadroSlot, luci, tessera,
  SERVER, binarioCoda, statoServer, fondoRigaTirata,
} from "../../webapp/animazioni/filo_log.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "filo_log: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("filo_log.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi, E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, chiave: "scaduta", ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const materiale = JSON.stringify(sc);

  prova(`[${lingua}] filo_log: segmenti validi, stesse chiavi, comandi noti, riassunto in 3 frasi, esercizio 8 nominato`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      for (const g of seg.stato_animazione.comandi) assert.ok(sc.gruppi_comandi.includes(g), `${seg.id}: comando ${g}`);
      if (seg.id !== "riassunto") { assert.ok(seg.prova && /(finestra|window) [1-4]/.test(seg.prova) && /\?/.test(seg.prova), seg.id); assert.ok(seg.stato_animazione.comandi.length); }
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova);
    assert.ok(L.segmenti.some((x) => x.concetti.includes("CO22")) && L.segmenti.some((x) => x.concetti.includes("CO23")));
    assert.ok(narr("coda").includes(String(sc.esercizio.numero)));
  });

  prova(`[${lingua}] filo_log: il difetto principale dell'esercizio 8 non compare (nessun ordine dei controlli, nessun «Not Interested»)`, () => {
    const tutto = JSON.stringify(L);
    assert.ok(!/Not Interested|not_prima|ordine dei controlli|order of the checks|"Interested" in/i.test(tutto), "PO2.3 non deve mostrare il difetto principale");
  });

  prova(`[${lingua}] filo_log: le righe di log sono le stringhe vere dei print del repo, nell'ordine delle chiamate`, () => {
    const veri = ["Error calling Groq API", "Error decoding Scoring Agent response", "Error decoding Enrichment Agent response", "Error decoding Response Classifier data", "Email sent to"];
    for (const v of veri) assert.ok(materiale.includes(v), v);
    assert.deepEqual(sc.righe_scaduta.map((r) => r.stazione), ["llm", "scoring", "llm", "enrichment", "llm", "llm", "classifier", "email"]);
    assert.equal(sc.righe_scaduta.filter((r) => r.testo.startsWith("Error calling Groq API")).length, 4);
    assert.ok(narr("sintomo").includes("Campaign processed successfully") && sc.risposta_api.includes("Campaign processed successfully"));
    assert.ok(/illustrativ/i.test(narr("sintomo")));
    assert.equal(righeRosse(sc, st({ chiave: "scaduta" })), 35);
    assert.equal(emailVuote(sc, st({ chiave: "scaduta" })), 5);
    assert.equal(emailVuote(sc, st({ chiave: "valida" })), 0);
    assert.equal(sc.attesa_secondi, 6); assert.ok(narr("coda").includes("time.sleep(6)"));
  });

  prova(`[${lingua}] filo_log: il filo risale sempre alla prima causa (_get_completion) e la cascata parte da lì`, () => {
    for (const f of sc.fili) {
      const x = filo(sc, f.id);
      assert.equal(x.catena.at(-1), "llm", f.id);
      assert.equal(x.causa, "llm");
    }
    assert.deepEqual(filo(sc, "groq").catena, ["llm"]);
    assert.deepEqual(filo(sc, "decodifica").catena, ["scoring", "llm"]);
    assert.deepEqual(filo(sc, "email").catena, ["email", "outreach", "llm"]);
    assert.equal(sc.righe_scaduta.findIndex((r) => r.id === "groq"), 0, "la prima riga rossa e' la prima in ordine di tempo");
    for (const id of sc.cascata) assert.ok(sc.stazioni.some((x) => x.id === id));
  });

  prova(`[${lingua}] filo_log: print e logger.exception cambiano il nastro; il nastro sta nelle righe visibili`, () => {
    const p = nastro(sc, st({ registro: "print" }));
    const g = nastro(sc, st({ registro: "logger" }));
    assert.ok(p.every((v) => v.tipo !== "traccia") && !p.some((v) => v.livello));
    assert.ok(g.some((v) => v.tipo === "traccia") && g.filter((v) => v.tipo === "riga").every((v) => v.livello === "ERROR"));
    assert.ok(!g.some((v) => v.tipo === "riga" && v.riga.livello === "INFO"), "con WARNING le righe INFO non compaiono");
    for (const f of Object.keys(FORMATI)) for (const s of [st({}), st({ registro: "logger" }), st({ chiave: "valida" })])
      assert.ok(nastro(sc, s).length <= righeVisibili(f), `${f}: il nastro non ci sta`);
    for (const f of sc.fili) assert.ok(nastro(sc, st({ registro: "print" })).some((v) => v.tipo === "riga" && v.riga.id === f.id), `riga ${f.id} visibile`);
    assert.equal(righeLead(sc, st({ chiave: "valida" })).length, 1);
  });

  prova(`[${lingua}] filo_log: banco del test, i quattro esiti`, () => {
    assert.equal(esitoTest(sc, st({})).id, "rosso_giusto");
    assert.equal(esitoTest(sc, st({ client: "vero" })).id, "rete");
    assert.equal(esitoTest(sc, st({ chiave_test: "vera_nel_file" })).id, "segreto");
    assert.equal(esitoTest(sc, st({ attesa: "successo" })).id, "verde_inutile");
    assert.equal(esitoTest(sc, st({})).luce, "errore");
    assert.equal(esitoTest(sc, st({ attesa: "successo" })).luce, "ok");
    assert.ok(esitoTest(sc, st({})).messaggio.includes("DID NOT RAISE"));
    for (const k of Object.keys(sc.esiti_test)) assert.ok(kit.PALETTE[sc.esiti_test[k].luce] && T[`test_${k}`], k);
    assert.ok(!/gsk_[A-Za-z0-9]{8,}/.test(materiale), "nessuna forma di chiave vera");
    assert.equal(statoServer(st({ sonno: "time" })), "bloccato");
    assert.equal(statoServer(st({ sonno: "asyncio" })), "libero");
    assert.throws(() => statoServer(st({ sonno: "altro" })));
    assert.equal(coda(sc, st({ sonno: "time" })).risposta, 30);
    assert.ok(coda(sc, st({ sonno: "asyncio" })).risposta < sc.attesa_secondi);
  });

  prova(`[${lingua}] filo_log: il formato scelto rende il testo almeno di 13 px reali`, () => {
    for (const [w, hz] of [[611, 424], [611, 523], [714, 602], [804, 602], [788, 782], [1000, 680]]) {
      const vb = FORMATI[sceltaFormato(w, hz)].vb;
      assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, vb) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
    }
  });

  for (const formato of Object.keys(FORMATI)) for (const vista of ["campagna", "banco", "coda"]) prova(`[${lingua}] filo_log (${formato}, ${vista}): testo >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const VB = FORMATI[formato].vb;
    // un'etichetta con varianti (es. «server bloccato» / «server libero») si prova in ogni variante
    const riq = geometriaEtichette(sc, kit, vista, formato).flatMap((e) => (e.varianti || [e.testo]).map((testo) => ({ e: { ...e, testo }, b: riquadroEtichetta({ ...e, testo }, kit) })));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (riq[i].e.id === riq[j].e.id) continue;
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] filo_log (${formato}): testi dinamici e percorsi al loro posto`, () => {
    const VB = FORMATI[formato].vb;
    const LM = limiti(formato);
    for (const t of [E.in_attesa, E.nessuna_risposta, sc.risposta_api]) assert.ok(W(t, 14, { grassetto: true }) <= LM.banda_risposta.max, t);
    for (const x of sc.stazioni) for (const t of [x.sotto, x.stato]) assert.ok(W(t, 14, { mono: true }) <= LM.stazione.max, t);
    for (const s of [st({}), st({ registro: "logger" }), st({ chiave: "valida" })]) for (const v of nastro(sc, s)) {
      const w = W(v.testo, 14, { mono: v.tipo !== "riassunto", grassetto: v.tipo === "riassunto" }) + (v.livello ? LM.nastro.badge : 0);
      assert.ok(w <= LM.nastro.max, `nastro: «${v.testo}»`);
    }
    for (const [k, blocchi] of Object.entries(sc.blocchi)) for (const b of blocchi) assert.ok(W(b.codice, 14, { mono: true }) <= LM.slot.max, `${k}: ${b.codice}`);
    const lc = luci(formato);
    for (const l of lc) assert.ok(l.cx + l.r + 10 + Math.max(...["errore", "avviso", "ok"].map((r) => W(E[`luce_${r}`], 14, { grassetto: true }))) <= 404 + 228 - 6, "etichetta della luce");
    for (let i = 1; i < lc.length; i++) assert.ok(lc[i].cy - lc[i - 1].cy >= 2 * lc[i].r + 6, "luci sovrapposte");
    for (const e of Object.values(sc.esiti_test)) assert.ok(W(e.messaggio, 14, { mono: true, grassetto: true }) <= LM.messaggio.max, e.messaggio);
    assert.ok(W(`$ python -m pytest ${sc.file_test} -q`, 14, { mono: true }) <= LM.messaggio.max);
    // vista coda: «server» sopra il riquadro del server, lo stato sotto la sbarra, lontano dalla risposta
    const geoC = geometriaEtichette(sc, kit, "coda", formato);
    const y2 = binarioCoda(formato);
    const bs = riquadroEtichetta(geoC.find((e) => e.id === "server"), kit);
    assert.ok(bs.y1 <= y2 - SERVER.h / 2 && bs.x0 >= SERVER.x - 8 && bs.x1 <= VB.w - 2, "«server» sopra il suo riquadro");
    const es = geoC.find((e) => e.id === "stato_server");
    assert.deepEqual(es.varianti, [E.server_bloccato, E.server_libero]);
    for (const testo of es.varianti) {
      const b = riquadroEtichetta({ ...es, testo }, kit);
      assert.ok(b.y0 >= y2 + 30, `«${testo}» sotto la sbarra`);
      assert.ok(b.y1 <= VB.h - 4, `«${testo}» dentro la scena`);
      const risposta = W(`${E.risposta_report}: ${E.secondi.replace("{n}", String(coda(sc, st({ sonno: "time" })).totale))}`, 14, { grassetto: true });
      assert.ok(24 + risposta + 8 <= b.x0, `«${testo}» lontano dalla risposta`);
    }
    // vista campagna: il fondo della riga tirata sta nel nastro e non tocca le righe vicine
    for (const f of sc.fili) {
      const kk = nastro(sc, st({})).findIndex((v) => v.tipo === "riga" && v.riga.id === f.id);
      const fr = fondoRigaTirata(kk, formato), n = FORMATI[formato].nastro, p = rigaNastro(kk, formato);
      assert.ok(fr.x >= n.x && fr.x + fr.w <= n.x + n.w && fr.y + fr.h <= VB.h - 8, `fondo della riga ${f.id} nel nastro`);
      assert.ok(fr.y <= p.y - 14 * 0.8 && fr.y + fr.h >= p.y + 14 * 0.25, `fondo della riga ${f.id} copre il testo`);
      assert.ok(fr.y >= rigaNastro(kk - 1, formato).y + 14 * 0.25 && fr.y + fr.h <= rigaNastro(kk + 1, formato).y - 14 * 0.8, `fondo della riga ${f.id} non tocca le vicine`);
    }
    for (let i = 0; i < sc.numero_lead; i++) { const t = tessera(i, formato); assert.ok(t.x >= 0 && t.x + t.w <= VB.w && t.y + t.h <= VB.h); }
    assert.ok(riquadroSlot(2, formato).y + riquadroSlot(2, formato).h < FORMATI[formato].banco.msg_y, "slot sopra il messaggio");
    assert.ok(FORMATI[formato].banco.msg_y + 26 + 24 + 6 <= VB.h - 8, "due righe di messaggio");
    const ultima = riquadroStazione(sc, sc.stazioni.at(-1).id, formato);
    assert.ok(ultima.y + ultima.h <= VB.h - 4);
    const k = nastro(sc, st({})).length - 1;
    assert.ok(rigaNastro(k, formato).y + 6 <= VB.h - 8);
    for (const f of sc.fili) {
      const kk = nastro(sc, st({})).findIndex((v) => v.tipo === "riga" && v.riga.id === f.id);
      const x = filo(sc, f.id);
      const segs = [...segmentoFilo(sc, kk, x.catena[0], formato)];
      for (let i = 1; i < x.catena.length; i++) segs.push(...segmentoFraParti(sc, x.catena[i - 1], x.catena[i], formato));
      for (const seg of segs) { const tr = kit.tracciato([seg]); for (let j = 0; j <= 20; j++) { const p = tr.punto(j / 20); assert.ok(p.x >= 4 && p.x <= VB.w - 4 && p.y >= 4 && p.y <= VB.h - 4); } }
    }
  });
}
