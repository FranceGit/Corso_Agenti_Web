// Prove della lezione PO2.3 "Dal log al test piccolo" (approfondimento di O2 sul repo della finzione «campagne-crm»):
// logica e geometria pure, entrambe le lingue.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  nastro, righeLead, emailVuote, righeRosse, filo, esitoTest, coda, stazioneCausa, rigaRossa, FORMATI, sceltaFormato, geometriaEtichette, riquadroEtichetta, limiti,
  riquadroStazione, rigaNastro, righeVisibili, segmentoFilo, segmentoFraParti, riquadroSlot, luci, tessera,
  SERVER, binarioCoda, statoServer, fondoRigaTirata,
} from "../../webapp/animazioni/filo_log.js";

// il repo della finzione, nel materiale dell'esercizio 8: i dati della scena si confrontano con i file veri
const REPO = fileURLToPath(new URL("../../esercizi/officina/materiale/o2/campagne-crm/", import.meta.url));
const vero = (f) => fs.readFileSync(REPO + f, "utf8");

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "filo_log: le prove richiedono il kit nel contesto");
  const grezza = leggi("filo_log.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const T = sc.testi, E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, chiave: "scaduta", ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const materiale = JSON.stringify(sc);
  const tuttiITesti = (x, out = []) => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach((v) => tuttiITesti(v, out)); else if (x && typeof x === "object") Object.values(x).forEach((v) => tuttiITesti(v, out)); return out; };

  prova(`[${lingua}] filo_log: segmenti validi, stesse chiavi, comandi noti, «Prova tu» in tre parti, riassunto in 3 frasi, esercizio 8 nominato`, () => {
    const chiavi = Object.keys(base).sort().join();
    const visibili = new Set(tuttiITesti(sc));
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      for (const g of seg.stato_animazione.comandi) assert.ok(sc.gruppi_comandi.includes(g), `${seg.id}: comando ${g}`);
      assert.ok(!("prova" in seg), `${seg.id}: niente «Prova tu» in forma di testo`);
      if (seg.id === "riassunto") continue;
      const p = seg.prova_tu;
      assert.ok(p && /(finestra|window) [1-4]/i.test(p.dove) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu con dove, fai, guarda`);
      assert.ok(seg.stato_animazione.comandi.length, seg.id);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${seg.id}: «${m[1]}» non e' un testo della scena`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova_tu);
    assert.ok(L.segmenti.some((x) => x.concetti.includes("CO22")) && L.segmenti.some((x) => x.concetti.includes("CO23")));
    assert.ok(narr("coda").includes(String(sc.esercizio.numero)), "il passo «In pratica» cita l'esercizio");
  });

  prova(`[${lingua}] filo_log: le righe del log sono quelle stampate dal programma, nell'ordine delle chiamate`, () => {
    const server = vero("server.py"), ai = vero("ai.py");
    assert.ok(ai.includes('print("model call failed:", e)') && ai.includes('return ""'), "ai.py scrive la riga e restituisce un testo vuoto");
    for (const pezzo of ["score ", "email saved for ", "reply of "]) assert.ok(server.includes(pezzo), `server.py stampa «${pezzo}»`);
    assert.deepEqual(sc.righe_scaduta.map((r) => r.id), ["punti", "modello", "seguito", "salvata", "modello2", "seguito2", "stato"]);
    assert.deepEqual(sc.righe_scaduta.map((r) => r.livello), ["INFO", "ERROR", "SEGUITO", "INFO", "ERROR", "SEGUITO", "INFO"]);
    assert.equal(sc.righe_scaduta[0].testo, "Clelia Moretto: score 65");
    assert.equal(sc.righe_scaduta[3].testo, "email saved for clelia.moretto@orvea.example");
    assert.equal(sc.righe_scaduta[6].testo, "reply of Clelia Moretto: unknown");
    for (const r of sc.righe_scaduta.filter((x) => x.livello === "ERROR")) assert.ok(r.testo.startsWith("model call failed:") && r.testo.includes("'401 Unauthorized'"));
    for (const r of sc.righe_scaduta.filter((x) => x.livello === "SEGUITO")) assert.ok(r.testo.startsWith("For more information check:") && rigaRossa(r), "la seconda riga dello stesso messaggio e' rossa come la prima");
    assert.deepEqual(sc.righe_valida.map((r) => r.testo), ["Clelia Moretto: score 65", "email saved for clelia.moretto@orvea.example", "reply of Clelia Moretto: interested"]);
    assert.equal(righeRosse(sc, st({ chiave: "scaduta" })), 10, "«model call failed» 10 volte: 2 chiamate per 5 contatti");
    assert.equal(sc.righe_scaduta.length * sc.numero_lead + 1, 36, "7 righe per contatto piu' la riga finale: le 36 del log generato");
    assert.equal(emailVuote(sc, st({ chiave: "scaduta" })), 5);
    assert.equal(emailVuote(sc, st({ chiave: "valida" })), 0);
    assert.ok(sc.risposta_api.includes("Campaign completed") && server.includes('"message": "Campaign completed"'));
    assert.ok(narr("prima_causa").includes("model call failed"));
    assert.equal(sc.attesa_secondi, 5); assert.ok(server.includes("time.sleep(5)") && T.coda_time.includes("time.sleep(5)"));
    assert.equal(sc.numero_lead, vero("contacts.csv").trim().split("\n").length - 1);
  });

  prova(`[${lingua}] filo_log: ogni messaggio inglese del log e di pytest ha la spiegazione accanto`, () => {
    assert.ok(T.filo_modello.includes("model call failed") && T.filo_modello.includes("401 Unauthorized") && T.filo_modello.includes("For more information check"), "le due righe dell'errore spiegate");
    assert.ok(T.filo_salvata.includes("email saved for") && T.filo_stato.includes("unknown"));
    assert.ok(T.test_rosso_giusto.includes("DID NOT RAISE") && T.test_rete.includes("ConnectError") && T.test_verde_inutile.includes("PASSED"));
    if (lingua === "it") for (const [k, parola] of [["filo_modello", "fallita"], ["filo_salvata", "salvata"], ["filo_stato", "sconosciuta"], ["test_rosso_giusto", "non ha sollevato"], ["test_rete", "collegamento"], ["test_verde_inutile", "superato"]]) assert.ok(T[k].includes(parola), `${k}: manca la traduzione («${parola}»)`);
  });

  prova(`[${lingua}] filo_log: il filo risale sempre alla prima causa (ask_model) e le conseguenze partono da lì`, () => {
    assert.equal(stazioneCausa(sc), "ask"); assert.equal(sc.stazioni[0].id, "ask");
    for (const f of sc.fili) {
      const x = filo(sc, f.id);
      assert.equal(x.catena.at(-1), "ask", f.id);
      assert.equal(x.causa, "ask");
      assert.ok(T[`filo_${f.id}`], `spiegazione del filo ${f.id}`);
    }
    assert.equal(sc.fili[0].id, sc.riga_causa);
    assert.deepEqual(filo(sc, "modello").catena, ["ask"]);
    assert.deepEqual(filo(sc, "salvata").catena, ["salva", "scrivi", "ask"]);
    assert.deepEqual(filo(sc, "stato").catena, ["stato", "etichetta", "ask"]);
    assert.throws(() => filo(sc, "punti"), "una riga senza catena non si puo' tirare");
    assert.equal(sc.righe_scaduta.findIndex((r) => r.livello === "ERROR"), sc.righe_scaduta.findIndex((r) => r.id === "modello"), "la prima riga rossa e' la prima in ordine di tempo");
    for (const id of sc.cascata) assert.ok(sc.stazioni.some((x) => x.id === id));
    for (const r of [...sc.righe_scaduta, ...sc.righe_valida]) assert.ok(sc.stazioni.some((x) => x.id === r.stazione), r.id);
  });

  prova(`[${lingua}] filo_log: print e logger cambiano il log; il log sta nelle righe visibili`, () => {
    const p = nastro(sc, st({ registro: "print" }));
    const g = nastro(sc, st({ registro: "logger" }));
    assert.ok(p.every((v) => v.tipo !== "traccia") && !p.some((v) => v.livello));
    assert.ok(g.some((v) => v.tipo === "traccia") && g.filter((v) => v.tipo === "riga").every((v) => v.livello === "ERROR"));
    assert.ok(!g.some((v) => v.tipo === "riga" && v.riga.livello === "INFO"), "con il logger le righe INFO non compaiono");
    for (const f of Object.keys(FORMATI)) for (const s of [st({}), st({ registro: "logger" }), st({ chiave: "valida" })])
      assert.ok(nastro(sc, s).length <= righeVisibili(f), `${f}: il log non ci sta`);
    for (const f of sc.fili) assert.ok(nastro(sc, st({ registro: "print" })).some((v) => v.tipo === "riga" && v.riga.id === f.id), `riga ${f.id} visibile`);
    assert.equal(righeLead(sc, st({ chiave: "valida" })).length, 3);
    // la parola vietata dal vocabolario («livello» = sinonimo di strato) non compare: si dice «quanto e' grave»
    if (lingua === "it") assert.ok(!/\blivell[oi]\b/i.test(tuttiITesti([L.segmenti, E, T]).join(" ")), "si dice «quanto è grave», non «livello»");
  });

  prova(`[${lingua}] filo_log: il test piccolo e' spiegato a parole prima dei tre blocchi (segnalazione B12)`, () => {
    const i3 = L.segmenti.findIndex((x) => x.id === "banco_prova"), i4 = L.segmenti.findIndex((x) => x.id === "rosso_giusto");
    assert.ok(i3 >= 0 && i4 === i3 + 1, "il vecchio passo 4 e' diviso in due passi consecutivi");
    const testo = narr("banco_prova");
    const parole = lingua === "it" ? ["test piccolo", "un pezzo solo", "sostituto", "chiave finta", "errore chiaro", "testo vuoto", "motivo giusto"] : ["small test", "one piece", "stand-in", "fake key", "clear error", "empty text", "right reason"];
    for (const p of parole) assert.ok(testo.includes(p), `manca «${p}»`);
    assert.ok(!/monkeypatch|setattr|setenv|pytest\.raises/.test(tuttiITesti(L.segmenti).join(" ")), "niente nomi di funzioni di pytest nel testo guida");
    for (const k of ["client", "chiave_test", "attesa"]) assert.ok(/^(Blocco|Block) [123] · /.test(E[k]), `${k}: il blocco ha un nome a parole`);
    assert.equal(L.segmenti[i3].stato_animazione.comandi.join(), "esegui_test", "nel primo dei due passi lo studente esegue soltanto");
  });

  prova(`[${lingua}] filo_log: sportello prima, nomi tecnici dopo (segnalazione B13)`, () => {
    const [paragone, fatto, nomi] = L.segmenti.find((x) => x.id === "coda").narrazione;
    const tecnici = lingua === "it" ? ["ciclo degli eventi", "chiamata bloccante", "async"] : ["event loop", "blocking call", "async"];
    assert.ok(/sportello|counter/.test(paragone) && /impiegato|clerk/.test(paragone));
    for (const t of tecnici) { assert.ok(!paragone.includes(t) && !fatto.includes(t), `«${t}» non prima del paragone e del fatto`); assert.ok(nomi.includes(t), `«${t}» spiegato con il paragone`); }
    assert.ok(fatto.includes("GET /health") && fatto.includes("25"));
    assert.ok(/sportello|counter/.test(E.server_bloccato) && /sportello|counter/.test(E.server_libero), "anche la scena parla di sportello");
    assert.ok(/sportello|counter/i.test(T.coda_time) && /sportello|counter/i.test(T.coda_asyncio));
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
    assert.ok(!/gsk_|sk-[A-Za-z0-9]{8,}/.test(materiale), "nessuna forma di chiave vera");
    assert.ok(sc.blocchi.client[0].codice.includes("_client") && vero("ai.py").includes("def _client():"), "il sostituto prende il posto di ai._client");
    assert.equal(statoServer(st({ sonno: "time" })), "bloccato");
    assert.equal(statoServer(st({ sonno: "asyncio" })), "libero");
    assert.throws(() => statoServer(st({ sonno: "altro" })));
    assert.equal(coda(sc, st({ sonno: "time" })).risposta, 25);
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
    // un'etichetta con varianti (lo stato dello sportello, chiuso o aperto) si prova in ogni variante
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
    // vista coda: il nome del servizio sopra il suo riquadro, lo stato sotto la sbarra, lontano dalla risposta
    const geoC = geometriaEtichette(sc, kit, "coda", formato);
    const y2 = binarioCoda(formato);
    const bs = riquadroEtichetta(geoC.find((e) => e.id === "server"), kit);
    assert.ok(bs.y1 <= y2 - SERVER.h / 2 && bs.x0 >= SERVER.x - 8 && bs.x1 <= VB.w - 2, "il nome del servizio sopra il suo riquadro");
    const es = geoC.find((e) => e.id === "stato_server");
    assert.deepEqual(es.varianti, [E.server_bloccato, E.server_libero]);
    for (const testo of es.varianti) {
      const b = riquadroEtichetta({ ...es, testo }, kit);
      assert.ok(b.y0 >= y2 + 30, `«${testo}» sotto la sbarra`);
      assert.ok(b.y1 <= VB.h - 4, `«${testo}» dentro la scena`);
      const risposta = W(`${E.risposta_salute}: ${E.secondi.replace("{n}", String(coda(sc, st({ sonno: "time" })).totale))}`, 14, { grassetto: true });
      assert.ok(24 + risposta + 8 <= b.x0, `«${testo}» lontano dalla risposta`);
    }
    // vista campagna: il fondo della riga tirata sta nel log e non tocca le righe vicine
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

  prova(`[${lingua}] filo_log: nessuna sigla di fonte nel testo visibile; le fonti stanno nel campo interno`, () => {
    const visibile = tuttiITesti([L.titolo, L.sottotitolo, L.segmenti, sc]).join("\n");
    assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(visibile), "sigla di fonte nel testo visibile");
    assert.ok(grezza.fonti.length > 0 && !("fonti" in sc));
    for (const t of tuttiITesti([L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu || []]), E, T])) assert.ok(String(t).trim());
  });
}
