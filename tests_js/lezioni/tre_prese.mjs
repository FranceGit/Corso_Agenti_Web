// Prove della lezione PO4.1 "I tre server da vicino" (approfondimento A di O4) (logica pura, entrambe le lingue).
import { strumentiOfferti, strumentiVisti, configurazione, righeConfig, instrada, verifica, percorsoGettone, tappeRichiesta, vetrina, riquadroChip, geometriaEtichette, riquadroEtichetta, riquadroClient, limiti, FORMATI, sceltaFormato, riquadroNotaRifiuto } from "../../webapp/animazioni/tre_prese.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "tre_prese: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("tre_prese.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d, collegati: { ...base.collegati, ...((d && d.collegati) || {}) } });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const tutto = (x) => JSON.stringify(x);

  prova(`[${lingua}] tre_prese: segmenti validi, stesse chiavi, riassunto in 3 frasi senza prova`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      assert.ok(instrada(sc, seg.stato_animazione, seg.stato_animazione.richiesta).testo);
      if (seg.id !== "riassunto") assert.ok(seg.prova_tu, `${seg.id}: manca il «Prova tu»`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova && !r.prova_tu);
    // l'ultimo passo cita l'esercizio 10 dell'Officina con il suo titolo (esercizi/catalogo/e10_mcp_pratica.py)
    const ultimo = L.segmenti.at(-2);
    assert.equal(ultimo.id, "decidi_prese");
    assert.ok(new RegExp(lingua === "it" ? "esercizio 10 «MCP in pratica»" : "exercise 10 «MCP in practice»").test(narr(ultimo.id)), "citazione dell'esercizio 10");
    assert.ok(L.segmenti.length - 1 >= 4 && L.segmenti.length - 1 <= 6);
  });

  prova(`[${lingua}] tre_prese: i numeri del testo coincidono con i dati (15 + 1 + 9 = 25, 9 in sola lettura, 5000 caratteri)`, () => {
    const n = (id) => sc.server.find((x) => x.id === id).strumenti.length;
    assert.equal(n("filesystem"), 15);
    assert.equal(n("fetch"), 1);
    assert.equal(n("memory"), 9);
    assert.ok(narr("prese").includes("15") && narr("prese").includes("9"));
    assert.equal(strumentiVisti(sc, st({})), 25);
    assert.equal(strumentiVisti(sc, st({ collegati: { fetch: false } })), 24);
    // regola VALUTA-L2: il «Prova tu» non contiene il risultato (i numeri stanno nella narrazione)
    assert.ok(!JSON.stringify(L.segmenti[0].prova_tu).includes("24"));
    assert.equal(strumentiOfferti(sc, st({ sola_lettura: true }), "filesystem").length, 9);
    assert.ok(narr("filesystem").includes("9"));
    assert.equal(sc.max_length_fetch, 5000);
    assert.ok(narr("fetch").includes(String(sc.max_length_fetch)));
    assert.ok(narr("filesystem").includes(sc.cartella_lavoro));
  });

  prova(`[${lingua}] tre_prese: la configurazione si compone dalle prese e dalle opzioni`, () => {
    const c = configurazione(sc, st({}))[sc.chiave_config];
    assert.deepEqual(Object.keys(c), ["filesystem", "fetch", "memory"]);
    assert.equal(c.filesystem.command, "npx");
    assert.equal(c.fetch.command, "uvx");
    assert.deepEqual(c.fetch.args, ["mcp-server-fetch"]);
    assert.equal(c.filesystem.args.at(-1), sc.cartella_lavoro);
    assert.ok(!c.filesystem.args.includes("--read-only"));
    assert.equal(c.memory.env.MEMORY_FILE_PATH, sc.file_memoria);
    assert.ok(sc.file_memoria.startsWith("/") && sc.file_memoria.endsWith(".jsonl") && !sc.file_memoria.includes("node_modules"));
    const ro = configurazione(sc, st({ sola_lettura: true, memoria_file: false, collegati: { fetch: false } }))[sc.chiave_config];
    assert.ok(ro.filesystem.args.includes("--read-only"));
    assert.ok(!("fetch" in ro));
    assert.ok(!("env" in ro.memory));
    const vuota = righeConfig(sc, st({ collegati: { filesystem: false, fetch: false, memory: false } }));
    assert.equal(vuota.length, 3);
    // le righe sono JSON valido e coincidono con l'oggetto
    for (const s of [st({}), st({ sola_lettura: true, memoria_file: false }), st({ collegati: { memory: false } })]) {
      assert.deepEqual(JSON.parse(righeConfig(sc, s).map((r) => r.testo).join("\n")), configurazione(sc, s));
    }
  });

  prova(`[${lingua}] tre_prese: ogni comando cambia l'esito atteso della richiesta`, () => {
    assert.equal(instrada(sc, st({}), "listino").tipo, "ok");
    assert.equal(instrada(sc, st({}), "listino").strumento, "read_text_file");
    assert.equal(instrada(sc, st({}), "riepilogo").tipo, "ok");
    assert.equal(instrada(sc, st({ sola_lettura: true }), "riepilogo").tipo, "sconosciuto");
    assert.equal(instrada(sc, st({ sola_lettura: true }), "listino").tipo, "ok", "leggere resta possibile");
    assert.equal(instrada(sc, st({}), "pagina").strumento, "fetch");
    assert.equal(instrada(sc, st({ collegati: { fetch: false } }), "pagina").tipo, "scollegato");
    assert.equal(instrada(sc, st({}), "ricorda").strumento, "create_entities");
    assert.equal(instrada(sc, st({ memoria_file: false }), "ricorda").tipo, "avviso_memoria");
    assert.equal(instrada(sc, st({ memoria_file: false }), "ricorda").classe, "avviso");
    assert.equal(instrada(sc, st({}), "chi").strumento, "search_nodes");
    assert.equal(instrada(sc, st({ collegati: { memory: false } }), "chi").tipo, "scollegato");
    for (const s of [st({}), st({ collegati: { filesystem: false, fetch: false, memory: false } })]) assert.equal(instrada(sc, s, "mail").tipo, "nessuno");
    // ogni strumento chiamato esiste davvero nel suo server
    for (const r of sc.richieste.filter((x) => x.server)) assert.ok(sc.server.find((x) => x.id === r.server).strumenti.some((t) => t.nome === r.strumento), r.id);
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] tre_prese (${formato}): la richiesta si ferma dove deve (presa vuota, strumento tolto, nessuna presa) e resta nella scena`, () => {
    const VB = FORMATI[formato].vb;
    const ok = percorsoGettone(sc, st({}), "listino", kit, formato);
    assert.deepEqual(ok[3], ok[0], "con esito ok torna al client");
    const via = percorsoGettone(sc, st({ collegati: { fetch: false } }), "pagina", kit, formato);
    assert.deepEqual(via[1], via[3], "presa vuota: resta alla presa");
    const ro = tappeRichiesta(sc, st({ sola_lettura: true }), { server: "filesystem", strumento: "write_file", vista: "banco" }, 2, kit, formato);
    assert.equal(ro.verso, "strumento");
    assert.equal(tappeRichiesta(sc, st({}), { server: null }, 2, kit, formato).verso, "giro");
    const rc = riquadroClient(formato);
    for (const p of percorsoGettone(sc, st({}), "mail", kit, formato)) assert.ok(p.x <= rc.x1 + 20, "nessuna presa: non esce dalle prese");
    const destinazioni = sc.richieste.map((r) => ({ server: r.server, strumento: r.strumento, vista: "banco" }))
      .concat(sc.risposte_gioco.map((g) => ({ server: g.server, strumento: g.strumento, vista: "decidi" })));
    for (const d of destinazioni) for (const s of [st({}), st({ collegati: { fetch: false, memory: false }, sola_lettura: true })]) {
      const t = tappeRichiesta(sc, s, d, 4, kit, formato);
      for (const seg of t.segmenti) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h, `${JSON.stringify(d)}: fuori scena`); } }
    }
  });

  prova(`[${lingua}] tre_prese: il formato scelto rende il testo almeno di 13 px reali nelle zone tipiche`, () => {
    assert.equal(sceltaFormato(560, 400), "alto");
    assert.equal(sceltaFormato(611, 296), "compatto");
    for (const [w, hz] of [[560, 392], [611, 296], [640, 450], [714, 470], [804, 470], [820, 320], [1000, 420], [1000, 700]]) {
      const vb = FORMATI[sceltaFormato(w, hz)].vb;
      assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, vb) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
    }
  });

  prova(`[${lingua}] tre_prese: ogni strumento chiamato e' in vetrina (banco e Decidi tu), i colori dei server sono ruoli della palette`, () => {
    for (const r of sc.richieste.filter((x) => x.server)) assert.ok(vetrina(sc, r.server, "banco").includes(r.strumento), r.id);
    for (const g of sc.risposte_gioco) {
      if (!g.server) { assert.equal(g.id, "nessuno"); continue; }
      assert.ok(vetrina(sc, g.server, "decidi").includes(g.strumento), g.id);
      assert.ok(g.nome.startsWith(`${g.server} · ${g.strumento} (`) && g.nome.endsWith(")"), `${g.id}: nome tecnico con la traduzione fra parentesi`);
    }
    for (const srv of sc.server) {
      assert.ok(kit.PALETTE[srv.colore], `colore ${srv.colore} non e' un ruolo della palette`);
      for (const v of ["banco", "decidi"]) for (const n of vetrina(sc, srv.id, v)) assert.ok(srv.strumenti.some((t) => t.nome === n), `${srv.id}: ${n}`);
    }
  });

  prova(`[${lingua}] tre_prese: Decidi tu, risposte coerenti con i server e riscontro completo`, () => {
    const ids = sc.risposte_gioco.map((r) => r.id);
    for (const c of sc.casi) {
      assert.ok(ids.includes(c.migliore), c.id);
      for (const q of c.quasi) assert.ok(ids.includes(q) && q !== c.migliore, c.id);
    }
    const nomeStrumento = (id) => { const r = sc.risposte_gioco.find((x) => x.id === id); return r.server ? r.nome.replace(/ \(.*\)$/, "").split(" · ") : null; };
    for (const r of sc.risposte_gioco) {
      const p = nomeStrumento(r.id);
      if (p && p.length === 2) assert.ok(sc.server.find((x) => x.id === p[0]).strumenti.some((t) => t.nome === p[1]), r.id);
    }
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, st({ scelte: tutte })).giuste, sc.casi.length);
    const v0 = verifica(sc, st({ scelte: {} }));
    assert.equal(v0.giuste, 0);
    assert.ok(v0.righe.every((r) => r.esito === "vuoto"));
    const quasi = verifica(sc, st({ scelte: { k1: "fs_tree", k5: "fs_read" } }));
    assert.equal(quasi.righe[0].esito, "quasi");
    assert.equal(quasi.righe[4].esito, "sbagliato");
  });

  prova(`[${lingua}] tre_prese: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti);
    raccogli(sc.etichette);
    raccogli(sc.casi);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t) || /\{(nome|n|totale)\}/.test(t), `segnaposto in «${t}»`); }
    for (const seg of L.segmenti) for (const r of sc.richieste) {
      const e = instrada(sc, { ...seg.stato_animazione, sola_lettura: true, memoria_file: false }, r.id);
      for (const t of [e.testo, e.breve]) assert.ok(t && !/\{\w+\}|undefined|NaN/.test(t), t);
    }
  });

  for (const formato of Object.keys(FORMATI)) for (const vista of ["banco", "decidi"]) prova(`[${lingua}] tre_prese (${formato}, ${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const VIEWBOX = FORMATI[formato].vb;
    const LIMITI = limiti(formato);
    const et = geometriaEtichette(sc, kit, vista, formato);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    // intestazione del server: nome + conteggio piu' lungo nella stessa riga
    const conteggi = [sc.testi.n_scollegato, kit.riempi(sc.testi.n_strumenti_lettura, { n: 9 }), kit.riempi(sc.testi.n_strumenti, { n: 15 }), sc.testi.n_strumento];
    for (const srv of sc.server) for (const c of conteggi) {
      const w = kit.larghezzaStimata(srv.nome, 15, { grassetto: true }) + 16 + kit.larghezzaStimata(c, 14, { grassetto: true });
      assert.ok(w <= LIMITI.conteggio.max, `${srv.nome} + «${c}»`);
    }
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] tre_prese (${formato}): fumetto (4 righe), esito breve (2 righe), contatore e gettoni stanno al loro posto`, () => {
    const LIMITI = limiti(formato);
    const F = LIMITI.fumetto, B = LIMITI.breve;
    for (const r of sc.richieste) assert.ok(kit.aCapoPx(r.testo, F.px, F.max).length <= F.righe, `fumetto: «${r.testo}»`);
    for (let n = 1; n <= sc.casi.length; n++) assert.ok(kit.aCapoPx(kit.riempi(sc.etichette.caso_corrente, { n, totale: sc.casi.length }), F.px, F.max).length <= F.righe);
    for (const k of Object.keys(sc.testi).filter((x) => x.startsWith("breve_"))) {
      const t = kit.riempi(sc.testi[k], { strumento: "read_text_file", server: "filesystem" });
      assert.ok(kit.aCapoPx(t, B.px, B.max, { grassetto: true }).length <= B.righe, `breve: «${t}»`);
      assert.ok(kit.aCapoPx(t, 14, 200, { grassetto: true }).length <= 2, `nota: «${t}»`);
    }
    const [prima, dopo] = sc.testi.strumenti_visti.split("{n}");
    assert.ok(prima.trim() && dopo.trim(), "il contatore ha un testo prima e dopo il numero");
    assert.ok(kit.aCapoPx(prima.trim(), 14, LIMITI.contatore.max).length <= 2, prima);
    assert.ok(kit.larghezzaStimata("25", 30, { grassetto: true }) + 8 + kit.larghezzaStimata(dopo.trim(), 14, { grassetto: true }) <= LIMITI.contatore.max, dopo);
    for (const srv of sc.server) for (const v of ["banco", "decidi"]) for (const n of vetrina(sc, srv.id, v)) {
      const c = riquadroChip(sc, srv.id, n, v, kit, formato);
      assert.ok(c && c.x + c.w <= FORMATI[formato].srv.x + FORMATI[formato].srv.w - 8, `${formato}/${v}: il gettone ${n} esce dal server`);
    }
  });
  // nota «strumento sconosciuto»: nell'intestazione del server, mai sopra il nome del server ne' sopra i gettoni (carta §4)
  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] tre_prese (${formato}): la nota del rifiuto non copre il nome del server ne' gli strumenti`, () => {
    const f = FORMATI[formato];
    for (const r of sc.richieste.filter((x) => x.server === "filesystem")) {
      const n = riquadroNotaRifiuto(sc, kit, sc.testi.breve_sconosciuto, r.server, formato);
      assert.equal(n.righe, 1, "una riga sola");
      const i = sc.server.findIndex((x) => x.id === r.server);
      const y0 = f.srv.y0 + i * f.srv.passo;
      assert.ok(n.x0 >= f.srv.x + 4 && n.x1 <= f.srv.x + f.srv.w - 4 && n.y0 >= y0 && n.y1 <= y0 + f.srv.h, "dentro il riquadro del server");
      const altri = geometriaEtichette(sc, kit, "banco", formato).filter((e) => e.id === `nome_${r.server}` || (e.id.startsWith("chip_") && vetrina(sc, r.server, "banco").includes(e.testo)));
      assert.ok(altri.length >= 2);
      for (const e of altri) {
        const b = e.id.startsWith("chip_") ? e.riquadro : riquadroEtichetta(e, kit);
        assert.ok(!(n.x0 < b.x1 && b.x0 < n.x1 && n.y0 < b.y1 && b.y0 < n.y1), `la nota copre «${e.testo}»`);
      }
    }
  });
  prova(`[${lingua}] tre_prese: regole degli approfondimenti (Prova tu in tre parti, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    for (const seg of L.segmenti) {
      assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
      if (seg.id === "riassunto") { assert.ok(!seg.prova_tu); continue; }
      const p = seg.prova_tu;
      assert.ok(p && p.dove && Array.isArray(p.fai) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu incompleto`);
      assert.ok(/finestra|window/i.test(p.dove), `${seg.id}: «dove» senza finestra`);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(scena.has(m[1]), `${seg.id}: «${m[1]}» non è un testo della scena`);
    }
    raccogli([L.titolo, L.sottotitolo, L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu])]);
    const tolte = lingua === "it" ? [/\bpres[ae]\b/i, /\bagent[ei]\b/i, /gettone/i, /pacchett/i, /\bgrafo\b/i, /\bentit[aà]\b/i, /markdown/i, /node_modules/i, /\bcall\b/] : [/\bsockets?\b/i, /\bagents?\b/i, /\bpackages?\b/i, /\bgraph\b/i, /\bentit(y|ies)\b/i, /markdown/i, /node_modules/i];
    for (const t of testi.filter((x) => !/^[a-z0-9_]+$/.test(x))) { // gli identificativi interni (id, ruoli di colore) non sono testo visibile
      assert.ok(!/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/.test(t), `sigla di fonte in «${t}»`);
      for (const rx of tolte) assert.ok(!rx.test(t.replace(/[a-z]+_[a-z_]+/g, "")), `parola tolta ${rx} in «${t}»`);
    }
    // «Decidi tu»: le spiegazioni escono una per pressione, con questi tre testi
    assert.ok(sc.etichette.controlla && sc.etichette.prossima && sc.etichette.rivelate_tutte);
    assert.ok(/\{n\}/.test(sc.testi.rivelate) && /\{totale\}/.test(sc.testi.rivelate) && sc.testi.rivelate.includes(sc.etichette.prossima));
    const decidi = L.segmenti.at(-2).prova_tu.fai.join(" ");
    assert.ok(decidi.includes(`«${sc.etichette.controlla}»`) && decidi.includes(`«${sc.etichette.prossima}»`), "il «Prova tu» del Decidi tu nomina i due comandi");
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("tre_prese.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
