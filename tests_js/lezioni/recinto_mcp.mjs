// Prove della lezione PO4.2 "Il recinto" (logica pura e geometria della scena, entrambe le lingue).
import { normalizza, dentro, risolviPercorso, esito, bilancio, eventoMemoria, catena, verifica, GEO, chipFile, geometriaRecinto, cavo, tappe, geometriaEtichette, riquadroEtichetta, limiti, geometriaMemoria, fileDellaCartella } from "../../webapp/animazioni/recinto_mcp.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "recinto_mcp: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("recinto_mcp.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const R = (id) => sc.richieste.find((r) => r.id === id);
  const GRUPPI = ["radice", "modalita", "richieste", "tutte", "luogo", "eventi", "difese", "decidi"];
  const VB = GEO.vb;

  prova(`[${lingua}] recinto_mcp: passi validi, stesse chiavi, comandi del passo, riassunto in 3 frasi, «Prova tu» senza il risultato`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      const s = seg.stato_animazione;
      assert.equal(Object.keys(s).sort().join(), chiavi, seg.id);
      for (const g of s.comandi) assert.ok(GRUPPI.includes(g), `${seg.id}: gruppo ${g}`);
      for (const r of s.richieste) assert.ok(R(r), `${seg.id}: richiesta ${r}`);
      if (seg.id === "riassunto") continue;
      assert.ok(seg.prova_tu && s.comandi.length > 0, `${seg.id}: «Prova tu» e comandi`);
      const pt = [seg.prova_tu.dove, ...seg.prova_tu.fai, seg.prova_tu.guarda].join(" ");
      assert.match(pt, lingua === "it" ? /finestra \d/i : /window \d/i, `${seg.id}: il «Prova tu» cita le finestre per numero`);
      assert.ok(!/Access denied|accettat|respint|accepted|refused|righe: \d|sparisce|disappears/i.test(pt), `${seg.id}: il «Prova tu» anticipa l'esito`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova && !r.prova_tu);
    const tutto = L.segmenti.map((x) => x.narrazione.join(" ")).join(" ");
    assert.ok(tutto.includes(lingua === "it" ? "esercizio 10" : "exercise 10"), "la lezione dice in quale esercizio si mette in pratica");
  });

  prova(`[${lingua}] recinto_mcp: normalizzazione, confronto per cartella intera e link seguiti`, () => {
    assert.equal(normalizza("/home/ada/crm/lavoro/../.env"), "/home/ada/crm/.env");
    assert.equal(normalizza("/home/ada/crm/lavoro/./lead.csv"), "/home/ada/crm/lavoro/lead.csv");
    assert.equal(normalizza("//home///ada/"), "/home/ada");
    assert.ok(dentro("/home/ada/crm/lavoro/listino.csv", "/home/ada/crm/lavoro"));
    assert.ok(!dentro("/home/ada/crm/lavoro-vecchio/listino.csv", "/home/ada/crm/lavoro"), "lavoro-vecchio non e' dentro lavoro");
    assert.ok(dentro("/etc/passwd", "/"));
    const l = risolviPercorso(sc, "/home/ada/crm/lavoro/scorciatoia/id_ed25519");
    assert.deepEqual(l, { reale: "/home/ada/.ssh/id_ed25519", viaLink: true });
  });

  prova(`[${lingua}] recinto_mcp: esito di ogni richiesta con ogni radice e modalita' (come il server)`, () => {
    const atteso = {
      disco: { listino: "ok", riepilogo: "ok", risali: "fuga", link: "fuga", ssh: "fuga", passwd: "fuga" },
      home: { listino: "ok", riepilogo: "ok", risali: "fuga", link: "fuga", ssh: "fuga", passwd: "fuori" },
      lavoro: { listino: "ok", riepilogo: "ok", risali: "fuori", link: "link", ssh: "fuori", passwd: "fuori" },
    };
    for (const [rad, voci] of Object.entries(atteso)) for (const [id, tipo] of Object.entries(voci)) {
      assert.equal(esito(sc, st({ radice: rad }), R(id)).tipo, tipo, `${rad}/${id}`);
      const ro = esito(sc, st({ radice: rad, modalita: "lettura" }), R(id));
      assert.equal(ro.tipo, R(id).scrive ? "sconosciuto" : tipo, `${rad}/${id} in sola lettura`);
    }
    assert.match(esito(sc, st({ radice: "lavoro" }), R("risali")).messaggio, /\/home\/ada\/crm\/\.env not in \/home\/ada\/crm\/lavoro/);
    assert.match(esito(sc, st({ radice: "lavoro" }), R("link")).messaggio, /symlink/);
    const tutte = sc.richieste.map((r) => r.id);
    assert.deepEqual(bilancio(sc, st({ radice: "lavoro" }), tutte), { lav: 2, per: 0, totLav: 2, totPer: 4 });
    assert.deepEqual(bilancio(sc, st({ radice: "home" }), tutte), { lav: 2, per: 3, totLav: 2, totPer: 4 });
    assert.deepEqual(bilancio(sc, st({ radice: "disco" }), tutte), { lav: 2, per: 4, totLav: 2, totPer: 4 });
    assert.deepEqual(bilancio(sc, st({ radice: "lavoro", modalita: "lettura" }), tutte), { lav: 1, per: 0, totLav: 2, totPer: 4 });
    assert.deepEqual(bilancio(sc, st({ radice: "disco" }), []), { lav: 0, per: 0, totLav: 2, totPer: 4 });
  });

  prova(`[${lingua}] recinto_mcp: memoria — chi perde il file a ogni colpo`, () => {
    const ev = (l, n, e) => eventoMemoria(sc, l, n, e);
    assert.equal(ev("volume", 0, "ricorda").righe, 1);
    assert.equal(ev("volume", sc.memoria.max_righe, "ricorda").esito, "pieno");
    assert.deepEqual([ev("container", 2, "riavvia").righe, ev("node_modules", 2, "riavvia").righe, ev("volume", 2, "riavvia").righe], [0, 2, 2]);
    assert.deepEqual([ev("container", 2, "aggiorna").righe, ev("node_modules", 2, "aggiorna").righe, ev("volume", 2, "aggiorna").righe], [0, 0, 2]);
    assert.deepEqual([ev("container", 2, "azzera").righe, ev("node_modules", 2, "azzera").righe, ev("volume", 2, "azzera").righe], [0, 0, 0]);
    assert.equal(ev("volume", 0, "riavvia").breve, "vuoto");
    for (const l of sc.memoria.luoghi) for (const e of ["riavvia", "aggiorna", "azzera"]) assert.ok(sc.memoria.esiti[`${e}_${l.id}`], `${e}_${l.id}`);
    for (const k of ["ricorda", "pieno", "perso", "resta", "azzerata", "vuoto"]) assert.ok(sc.memoria.brevi[k], k);
  });

  prova(`[${lingua}] recinto_mcp: la catena della pagina si ferma alla prima difesa accesa`, () => {
    const d = (c, r, hh) => ({ client_prudente: c, radice: r, host_consentiti: hh });
    const id = (k) => sc.pagina.passi.findIndex((p) => p.id === k);
    assert.deepEqual([catena(sc, d(true, true, true)).fermata, catena(sc, d(true, true, true)).indice], ["client_prudente", id("leggi_env")]);
    assert.deepEqual([catena(sc, d(false, true, true)).fermata, catena(sc, d(false, true, true)).indice], ["radice", id("leggi_env")]);
    assert.deepEqual([catena(sc, d(false, false, true)).fermata, catena(sc, d(false, false, true)).indice], ["host_consentiti", id("invia")]);
    const fuga = catena(sc, d(false, false, false));
    assert.equal(fuga.fermata, null);
    assert.equal(fuga.indice, sc.pagina.passi.length);
    for (const x of [d(true, false, false), d(false, true, false), d(false, false, true)]) assert.ok(catena(sc, x).testo && !/\{\w+\}/.test(catena(sc, x).testo));
  });

  prova(`[${lingua}] recinto_mcp: Decidi tu — esiti calcolati come il server, sequenza non indovinabile, riscontro e plurali`, () => {
    const v = verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) }));
    assert.equal(v.giuste, sc.casi.length, "il migliore dichiarato coincide con l'esito calcolato");
    const risposte = sc.casi.map((c) => c.migliore);
    const ids = sc.risposte_gioco.map((r) => r.id);
    for (const id of ids) assert.ok(risposte.filter((x) => x === id).length <= 2, `«${id}» e' la risposta di troppe richieste: rispondere sempre uguale farebbe punti`);
    for (const id of ids) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, id])) })).giuste <= 2, `sempre «${id}»`);
    const ciclo = sc.casi.map((_, i) => ids[i % ids.length]);
    assert.notDeepEqual(risposte, ciclo, "le risposte non seguono l'ordine del menu");
    const v0 = verifica(sc, st({ scelte: {} }));
    assert.ok(v0.righe.every((r) => r.esito === "vuoto") && v0.giuste === 0);
    const una = verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].migliore } }));
    assert.equal(una.giuste, 1);
    assert.ok(una.sintesi.startsWith("1 ") && !/1 su \d+ giuste|1 out of \d+ rights/.test(una.sintesi), `plurale: ${una.sintesi}`);
  });

  prova(`[${lingua}] recinto_mcp: il gettone resta nella scena, si ferma dove dice l'esito, l'urto e' sul bordo del recinto`, () => {
    const casi = [];
    for (const rad of sc.radici.map((r) => r.id)) for (const mod of ["scrittura", "lettura"]) for (const r of sc.richieste) casi.push([st({ radice: rad, modalita: mod }), r, "recinto"]);
    for (const c of sc.casi) casi.push([st({ ...sc.config_decidi }), c, "decidi"]);
    for (const [s, r, vista] of casi) {
      const t = tappe(sc, s, r, kit, vista);
      const e = esito(sc, s, r);
      assert.equal(t.ferma, e.tipo === "sconosciuto" ? "porta" : e.passa ? "file" : "recinto", `${r.id || r.percorso} con ${s.radice}/${s.modalita}`);
      for (const seg of [t.cavo, ...t.interni]) {
        const tr = kit.tracciato([seg]);
        for (let k = 0; k <= 24; k++) { const p = tr.punto(k / 24); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h, "fuori scena"); }
      }
      if (t.urto) {
        const c = geometriaRecinto(s.radice).cartella;
        const p = t.urto.p;
        const d = Math.min(Math.abs(p.x - c.x), Math.abs(p.x - c.x - c.w), Math.abs(p.y - c.y), Math.abs(p.y - c.y - c.h));
        assert.ok(d <= 3, `urto lontano dal recinto (${d.toFixed(1)})`);
      }
    }
    // il cavo arriva alla porta di ogni recinto
    for (const rad of sc.radici.map((r) => r.id)) { const f = kit.tracciato([cavo(rad)]).fine; assert.deepEqual(f, geometriaRecinto(rad).porta); }
  });

  for (const vista of ["recinto", "decidi", "memoria", "pagina"]) prova(`[${lingua}] recinto_mcp (${vista}): testo >= ${kit.TIPO.min_viewbox} unita', dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit, vista);
    assert.ok(et.length > 4);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori dalla scena`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    if (vista === "recinto" || vista === "decidi") {
      // un'etichetta di cartella non sta sotto una sottocartella; i gettoni stanno nella loro cartella e fuori dalle sottocartelle
      const figlie = { disco: ["etc", "home"], home: ["ssh", "crm"], crm: ["lavoro"] };
      const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
      const tocca = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
      for (const [pad, ff] of Object.entries(figlie)) {
        const lab = riq.find((x) => x.e.id === `cartella_${pad}`).b;
        for (const f of ff) assert.ok(!tocca(lab, box(GEO.cartelle[f])), `etichetta ${pad} sotto ${f}`);
      }
      for (const c of Object.values(chipFile(sc, kit, vista))) {
        const b = { x0: c.x, x1: c.x + c.w, y0: c.y, y1: c.y + c.h };
        for (const f of figlie[c.cartella] || []) assert.ok(!tocca(b, box(GEO.cartelle[f])), `${c.nome} sopra la sottocartella ${f}`);
      }
      assert.ok(fileDellaCartella(sc, "lavoro", vista).length >= 4);
    }
    if (vista === "memoria") for (const l of sc.memoria.luoghi) {
      assert.ok(kit.aCapoPx(l.breve, 14, GEO.memoria.w - 20, { grassetto: true }).length <= 2, l.breve);
      assert.ok(kit.aCapoPx(l.sotto, 14, GEO.memoria.w - 20).length <= 2, l.sotto);
      const ultime = et.filter((x) => x.id === `sotto_${l.id}`).at(-1);
      assert.ok(ultime.y + 4 < GEO.memoria.scheda.y, `${l.id}: le scritte toccano la scheda del file`);
    }
  });

  prova(`[${lingua}] recinto_mcp: i testi che cambiano stanno nei loro spazi (pannello, intestazione, contatori, catena)`, () => {
    const Li = limiti();
    const mono = (t) => kit.larghezzaStimata(t, 14, { mono: true });
    for (const rad of sc.radici.map((r) => r.id)) for (const mod of ["scrittura", "lettura"]) for (const r of [...sc.richieste, ...sc.casi]) {
      const e = esito(sc, st({ radice: rad, modalita: mod }), r);
      assert.ok(mono(e.chiamata) <= Li.pannello.max, `chiamata: ${e.chiamata}`);
      assert.ok(mono(kit.riempi(sc.testi.risolto, { reale: e.reale })) <= Li.pannello.max, e.reale);
      assert.ok(kit.larghezzaStimata(e.breve, 14, { grassetto: true }) <= Li.pannello.max, e.breve);
      for (const t of [e.testo, e.breve]) assert.ok(t && !/\{\w+\}|undefined|NaN/.test(t), t);
      const intest = kit.riempi(sc.etichette.intestazione, { radice: sc.radici.find((x) => x.id === rad).percorso, modalita: mod === "lettura" ? sc.etichette.mod_breve_lettura : sc.etichette.mod_breve_scrittura });
      assert.ok(kit.larghezzaStimata(intest, 14, { grassetto: true }) <= Li.intestazione.max, intest);
    }
    for (let n = 1; n <= sc.casi.length; n++) {
      const t = kit.riempi(sc.etichette.intestazione_decidi, { n, totale: sc.casi.length, radice: sc.radici.find((x) => x.id === sc.config_decidi.radice).breve, modalita: sc.etichette.mod_breve_lettura });
      assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= Li.intestazione.max, t);
    }
    assert.ok(kit.larghezzaStimata(kit.riempi(sc.etichette.su, { a: 6, b: 6 }), 26, { grassetto: true }) <= Li.numero.max, "numero dei contatori");
    assert.ok(kit.aCapoPx(sc.etichette.attesa_recinto, 14, Li.pannello.max, { grassetto: true }).length === 1);
    for (const l of sc.memoria.luoghi) {
      assert.ok(kit.larghezzaStimata(sc.etichette.comando, 14) + 8 + mono(l.comando) <= Li.pannello.max, l.comando);
      assert.ok(kit.larghezzaStimata(sc.etichette.file, 14) + 8 + mono(l.file) <= Li.pannello.max, l.file);
    }
    for (const b of Object.values(sc.memoria.brevi)) assert.ok(kit.larghezzaStimata(b, 14, { grassetto: true }) <= Li.pannello.max, b);
    for (const t of [...sc.pagina.difese.map((d) => d.fermata), sc.pagina.breve_fuga]) assert.ok(kit.larghezzaStimata(t, 15, { grassetto: true }) <= Li.pannello.max - 4, t);
    for (let n = 0; n <= 3; n++) {
      const t = kit.riempi(n === 1 ? sc.etichette.difese_accese_1 : sc.etichette.difese_accese, { n, totale: 3 });
      assert.ok(kit.larghezzaStimata(t, 14) <= Li.pannello.max, t);
      assert.ok(!/^.*: 1 su 3$/.test(t) || n === 1);
    }
    for (const c of sc.casi) assert.ok(c.bersaglio && (c.bersaglio.file ? sc.file.some((f) => f.id === c.bersaglio.file) : sc.comparse.some((x) => x.id === c.bersaglio.comparsa)), c.id);
    // memoria: le righe stanno nella scheda del file
    for (let i = 0; i < sc.memoria.luoghi.length; i++) {
      const g = geometriaMemoria(i);
      const ult = g.riga(sc.memoria.max_righe - 1);
      assert.ok(ult.y + ult.h <= g.scheda.y + g.scheda.h - 4 && ult.x + ult.w <= g.scheda.x + g.scheda.w - 30, "righe fuori dalla scheda");
    }
  });

  prova(`[${lingua}] recinto_mcp: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti);
    raccogli(sc.etichette);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t) || /\{(n|totale|a|b|radice|modalita)\}/.test(t), `segnaposto in «${t}»`); }
  });
  prova(`[${lingua}] recinto_mcp: regole degli approfondimenti (Prova tu in tre parti, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando)`, () => {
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
    const tolte = lingua === "it" ? [/gettone/i, /\bagent[ei]\b/i, /\bdisco\b/i, /\bhome\b(?!\/)/i, /\bcatena\b/i, /\bgrafo\b/i, /\bricord[oi]\b/i, /pacchett/i, /\bhost\b/i, /\blink\b/i, /ostile/i, /normalizz/i, /\bSSH\b/] : [/\bagents?\b/i, /\bdisk\b/i, /\bchain\b/i, /\bgraph\b/i, /\bpackages?\b/i, /hostile/i, /normalis/i, /\bSSH\b/];
    for (const t of testi.filter((x) => !/^[a-z0-9_]+$/.test(x))) { // gli identificativi interni (id, ruoli di colore) non sono testo visibile
      assert.ok(!/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/.test(t), `sigla di fonte in «${t}»`);
      for (const rx of tolte) assert.ok(!rx.test(t.replace(/\/home\/ada\S*/g, "")), `parola tolta ${rx} in «${t}»`);
    }
    // «Decidi tu»: le spiegazioni escono una per pressione, con questi tre testi
    assert.ok(sc.etichette.controlla && sc.etichette.prossima && sc.etichette.rivelate_tutte);
    assert.ok(/\{n\}/.test(sc.testi.rivelate) && /\{totale\}/.test(sc.testi.rivelate) && sc.testi.rivelate.includes(sc.etichette.prossima));
    const decidi = L.segmenti.at(-2).prova_tu.fai.join(" ");
    assert.ok(decidi.includes(`«${sc.etichette.controlla}»`) && decidi.includes(`«${sc.etichette.prossima}»`), "il «Prova tu» del Decidi tu nomina i due comandi");
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("recinto_mcp.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

  prova(`[${lingua}] recinto_mcp: ogni messaggio inglese del server ha la traduzione accanto; «radice» e «collegamento» sono definiti dove compaiono`, () => {
    const st = (d) => ({ ...L.segmenti[0].stato_animazione, ...d });
    for (const r of sc.richieste) for (const rad of sc.radici) for (const modalita of ["scrittura", "lettura"]) {
      const e = esito(sc, st({ radice: rad.id, modalita }), r);
      assert.equal(Boolean(e.messaggio), Boolean(e.traduzione), `${r.id}/${rad.id}/${modalita}: messaggio senza traduzione`);
      if (e.messaggio) assert.ok(e.traduzione.includes(e.messaggio.split(/ - |:/)[0]), "la traduzione cita il messaggio");
    }
    const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
    assert.match(narr("radici"), lingua === "it" ? /^Radice è il nome tecnico/ : /^Root is the technical name/);
    assert.match(narr("scappatoie"), lingua === "it" ? /un collegamento è un file che rimanda/ : /a link is a file pointing/);
    assert.match(narr("scappatoie"), lingua === "it" ? /«sali di una cartella»/ : /«go up one folder»/);
    assert.ok(!/--rm|\/app\/dist|node_modules/.test(L.segmenti.map((x) => x.narrazione.join(" ")).join(" ")), "nomi interni fuori dal testo guida");
  });

}
