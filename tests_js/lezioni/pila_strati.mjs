// Prove della lezione PO1.1 "La pila degli strati" (Officina O1): logica pura e geometria, entrambe le lingue.
import { righeDockerfile, ricostruisci, esitoBuild, percheStrato, storia, trappole, azioneContainer, esitoContainer, plurale, geometriaEtichette, riquadroEtichetta, statoPiuLungo, riquadroStrato, riquadroRiga, riquadroConfronto, riquadroSlot, pallino, viaggioRun, viaggioLead, viaggioStrato, VB, G } from "../../webapp/animazioni/pila_strati.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  // PILOTA (23/11/2026): il «Prova tu» e' in tre parti (dove, fai, guarda); le prove leggono il testo unito
  const testoProva = (s) => (s && s.prova_tu ? [s.prova_tu.dove, ...s.prova_tu.fai, s.prova_tu.guarda].join(" ") : "");
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "pila_strati: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("pila_strati.json"), lingua);
  const sc = L.scenario;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const cfg = (d = {}) => ({ ordine: "dipendenze_prima", base: "fissa", utente: "app", segreto: false, ...d });
  const tutteCfg = [];
  for (const ordine of ["codice_prima", "dipendenze_prima"]) for (const base of ["latest", "fissa"]) for (const utente of ["root", "app"]) for (const segreto of [true, false]) tutteCfg.push({ ordine, base, utente, segreto });
  const segnaposto = /\{\w+\}|undefined|NaN|null/;
  const GRUPPI = ["contenitori", "modifica", "ordine", "trappole", "build", "storia"];

  prova(`[${lingua}] pila_strati: segmenti validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const s of L.segmenti) {
      const st = s.stato_animazione;
      assert.equal(Object.keys(st).sort().join(), chiavi, s.id);
      assert.ok(Array.isArray(st.comandi) && st.comandi.length && st.comandi.every((g) => GRUPPI.includes(g)), `${s.id}: comandi`);
      assert.ok(righeDockerfile(sc, st).length >= 7, s.id);
      if (s.id !== "riassunto") assert.ok(testoProva(s), `${s.id}: manca la prova`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!testoProva(r));
  });

  prova(`[${lingua}] pila_strati: parole di narrazione + Prova tu <= 500, finestre citate per numero`, () => {
    const testi = L.segmenti.flatMap((s) => [...s.narrazione, testoProva(s) || ""]);
    const parole = testi.join(" ").split(/\s+/).filter(Boolean).length;
    assert.ok(parole <= 500, `${parole} parole`);
    for (const s of L.segmenti.filter((x) => testoProva(x))) assert.match(testoProva(s), /(finestra|window) [1-4]/, s.id);
  });

  prova(`[${lingua}] pila_strati: la cache a cascata (codice prima vs dipendenze prima)`, () => {
    const cp = ricostruisci(sc, cfg({ ordine: "codice_prima" }), cfg({ ordine: "codice_prima" }), "app_py");
    const pip = cp.strati.find((x) => x.id === "pip");
    assert.equal(pip.causa, "sotto", "codice prima: pip install si rifà solo per la cascata");
    assert.equal(cp.strati.find((x) => x.id === "copia").causa, "file");
    assert.equal(cp.totale, 41);
    const dp = ricostruisci(sc, cfg(), cfg(), "app_py");
    assert.equal(dp.strati.find((x) => x.id === "pip").causa, null, "dipendenze prima: pip install resta in cache");
    assert.equal(dp.totale, 1);
    const rq = ricostruisci(sc, cfg(), cfg(), "requirements");
    assert.equal(rq.strati.find((x) => x.id === "copia_req").causa, "file");
    assert.equal(rq.strati.find((x) => x.id === "pip").causa, "sotto");
    assert.equal(rq.totale, 41);
    const zero = ricostruisci(sc, cfg(), cfg(), "nessuna");
    assert.equal(zero.totale, 0);
    assert.equal(zero.rifatti, 0);
    // cambiare la base cambia la prima riga: si rifà tutto
    const tutto = ricostruisci(sc, cfg({ base: "latest" }), cfg(), "nessuna");
    assert.equal(tutto.cache, 0);
    assert.equal(tutto.strati[0].causa, "riga");
    // togliere la chiave: si rifà dalla riga cambiata in su, sotto resta in cache
    const via = ricostruisci(sc, cfg({ segreto: true }), cfg(), "nessuna");
    assert.ok(via.strati.slice(0, 6).every((x) => !x.rifatto) && via.strati[6].rifatto);
    // senza cache (prima build): tutto rifatto
    assert.equal(ricostruisci(sc, null, cfg(), "nessuna").cache, 0);
  });

  prova(`[${lingua}] pila_strati: docker history trova la chiave solo se c'è, trappole coerenti`, () => {
    assert.ok(storia(sc, cfg({ segreto: true })).some((x) => x.segreto && x.testo.includes("GROQ_API_KEY")));
    assert.ok(!storia(sc, cfg()).some((x) => x.segreto));
    assert.equal(storia(sc, cfg()).at(-1).testo, `FROM ${sc.basi.fissa.tag}`, "history parte dallo strato più alto");
    assert.deepEqual(trappole(cfg({ base: "latest", utente: "root", segreto: true })), { latest: true, root: true, chiave: true });
    assert.ok(!righeDockerfile(sc, cfg({ utente: "root" })).some((r) => r.id === "user"));
    assert.ok(righeDockerfile(sc, cfg()).some((r) => r.testo === "USER app"));
    // il Dockerfile di partenza dell'esercizio 7 ha la stessa forma: latest, codice prima, chiave in ENV, niente USER
    const partenza = righeDockerfile(sc, { ordine: "codice_prima", base: "latest", utente: "root", segreto: true }).map((r) => r.testo);
    assert.deepEqual(partenza.slice(0, 4), ["FROM python:latest", "WORKDIR /app", "COPY . .", "RUN pip install -r requirements.txt"]);
  });

  prova(`[${lingua}] pila_strati: container dall'immagine (run, post, rm, pieno, assente)`, () => {
    let r = azioneContainer(sc, [0, null, null], "run", 0);
    assert.deepEqual(r.cont, [0, 0, null]);
    r = azioneContainer(sc, r.cont, "post", 0);
    r = azioneContainer(sc, r.cont, "post", 0);
    assert.deepEqual(r.cont, [2, 0, null]);
    const rm = azioneContainer(sc, r.cont, "rm", 0);
    assert.deepEqual(rm.cont, [null, 0, null]);
    assert.equal(rm.persi, 2);
    assert.equal(azioneContainer(sc, [0, 0, 0], "run", 0).esito, "pieno");
    assert.equal(azioneContainer(sc, [null, 0, null], "post", 0).esito, "assente");
    for (const x of [r, rm, azioneContainer(sc, [0, 0, 0], "run", 0), azioneContainer(sc, [null, 0, null], "rm", 0), azioneContainer(sc, [1, null, null], "rm", 0)]) {
      const t = esitoContainer(sc, x);
      assert.ok(t && !segnaposto.test(t), t);
    }
  });

  prova(`[${lingua}] pila_strati: plurali corretti (1 secondo, 1 lead, 1 strato) e nessun segnaposto aperto`, () => {
    assert.ok(plurale(sc.testi, "n_secondi", 1).startsWith("1 "));
    assert.notEqual(plurale(sc.testi, "n_secondi", 1), plurale(sc.testi, "n_secondi", 2).replace("2", "1"));
    assert.notEqual(plurale(sc.testi, "n_cache", 1), plurale(sc.testi, "n_cache", 2).replace("2", "1"));
    const uno = esitoBuild(sc, ricostruisci(sc, cfg(), cfg(), "app_py"));
    assert.ok(uno.includes(plurale(sc.testi, "n_secondi", 1)), uno);
    for (const c of tutteCfg) for (const m of Object.keys(sc.modifiche)) {
      const r = ricostruisci(sc, c, c, m);
      assert.ok(!segnaposto.test(esitoBuild(sc, r)));
      for (const st of r.strati) assert.ok(!segnaposto.test(percheStrato(sc, st, m)));
    }
    for (const k of Object.keys(sc.testi)) if (k.endsWith("_1")) assert.ok(sc.testi[k.slice(0, -2)], `${k} senza plurale`);
  });

  prova(`[${lingua}] pila_strati: il «Prova tu» non anticipa il risultato`, () => {
    const risultati = new Set();
    for (const c of tutteCfg) for (const m of Object.keys(sc.modifiche)) { const r = ricostruisci(sc, c, c, m); if (r.totale) risultati.add(String(r.totale)); }
    for (const s of L.segmenti.filter((x) => testoProva(x))) for (const n of risultati) assert.ok(!new RegExp(`\\b${n} ?(s|secondi|seconds)\\b`).test(testoProva(s)), `${s.id}: «${n}» nel Prova tu`);
    assert.ok(!/cache/i.test(testoProva(seg("strati"))) && !/pip/i.test(testoProva(seg("strati"))), "la prova degli strati non dice quale strato");
  });

  prova(`[${lingua}] pila_strati: la scena regge le zone misurate con testo >= 13 px reali`, () => {
    for (const [w, h] of [[560, 480], [611, 424], [611, 523], [714, 602], [804, 602], [788, 782]]) assert.ok(kit.pxReali(15, { w, h }, VB) >= 13, `${w}x${h}`);
  });

  for (const vista of ["build", "confronto", "contenitori"]) prova(`[${lingua}] pila_strati (${vista}): testo >= 15 unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    for (const c of vista === "contenitori" ? [cfg()] : tutteCfg) {
      const et = geometriaEtichette(sc, kit, vista, c);
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= 15 && e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
        assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori dalla scena`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        const a = riq[i].b, d = riq[j].b;
        assert.ok(!(a.x0 < d.x1 && d.x0 < a.x1 && a.y0 < d.y1 && d.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
    }
  });

  prova(`[${lingua}] pila_strati: pila, codice, cronometro, note e posti dei container non si toccano`, () => {
    const n = 9;
    const top = riquadroStrato(n - 1);
    assert.ok(top.y > G.cronometro.y + 36, "la pila più alta resta sotto il cronometro");
    assert.ok(riquadroRiga(n - 1).y + riquadroRiga(n - 1).h < G.note.y - 15 - 4, "le righe del codice restano sopra la zona delle note");
    assert.ok(riquadroRiga(0).x + riquadroRiga(0).w < riquadroStrato(0).x, "codice e pila affiancati");
    assert.ok(riquadroConfronto(0, n - 1).y > G.confronto.numero_y + 6);
    assert.ok(riquadroConfronto(0, 0).x + riquadroConfronto(0, 0).w < riquadroConfronto(1, 0).x);
    const ultimo = riquadroSlot(2);
    assert.ok(ultimo.x + ultimo.w <= VB.w - 4);
    for (let k = 0; k < 3; k++) {
      const p = pallino(k, sc.parametri.lead_visibili - 1);
      assert.ok(p.x + 8 <= riquadroSlot(k).x + riquadroSlot(k).w, `pallini fuori da c${k + 1}`);
    }
    // stato più lungo + nome dello strato più lungo stanno nello strato
    const stato = kit.larghezzaStimata(statoPiuLungo(sc), 15, { grassetto: true });
    for (const i of Object.values(sc.istruzioni)) assert.ok(kit.larghezzaStimata(i.nome, 15, { grassetto: true }) + stato + 28 <= G.pila.w, i.nome);
    // le note (al massimo 2 righe) stanno nella loro zona
    const note = [sc.testi.nota_tutto_cache, sc.testi.nota_chiave_trovata, sc.testi.nota_chiave_assente, sc.testi.nota_immagine_ferma, ...Object.values(sc.istruzioni).map((i) => kit.riempi(sc.testi.nota_cascata, { nome: i.nome }))];
    for (const t of note) assert.ok(kit.aCapoPx(t, 15, G.note.max, { grassetto: true }).length <= 2, t);
    for (const t of [sc.testi.esito_pieno.replace("{n}", "3"), sc.testi.esito_assente.replace("{nome}", "c2")]) assert.ok(kit.aCapoPx(t, 15, G.nota_alta.max, { grassetto: true }).length <= 2, t);
  });

  prova(`[${lingua}] pila_strati: ogni viaggio (container, lead, strato) resta nella scena`, () => {
    const tutti = [];
    for (let k = 0; k < 3; k++) { tutti.push(viaggioRun(k)); for (let j = 0; j < sc.parametri.lead_visibili; j++) tutti.push(viaggioLead(k, j)); }
    for (let i = 0; i < 9; i++) tutti.push(viaggioStrato(i, i));
    for (const segm of tutti) { const tr = kit.tracciato(segm); for (let f = 0; f <= 20; f++) { const p = tr.punto(f / 20); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h, JSON.stringify(p)); } }
  });
}
