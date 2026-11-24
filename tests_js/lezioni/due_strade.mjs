// Prove della lezione PO4.4 "Due strade per lo stesso strumento" (logica pura e geometria della scena, entrambe le lingue).
import { esitoVisita, bilancio, sequenzaStdio, sequenzaHttp, verifica, GEO, corsiaVisita, puntoFermata, tracciatoStdio, geometriaEtichette, riquadroEtichetta, limiti, inquadraturaVisita } from "../../webapp/animazioni/due_strade.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "due_strade: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("due_strade.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const TUTTE = { ascolto: "locale", origin: true, token: true, pubblico: true, ambiti: true };
  const dif = (d) => ({ ...TUTTE, ...d });
  const GRUPPI = ["stdio", "http", "ascolto", "origin", "token", "pubblico", "ambiti", "visite", "decidi"];
  const VB = GEO.vb;
  const tocca = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;

  prova(`[${lingua}] due_strade: passi validi, stesse chiavi, comandi del passo, riassunto in 3 frasi, «Prova tu» senza il risultato`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      const s = seg.stato_animazione;
      assert.equal(Object.keys(s).sort().join(), chiavi, seg.id);
      for (const g of s.comandi) assert.ok(GRUPPI.includes(g), `${seg.id}: gruppo ${g}`);
      if (seg.id === "riassunto") continue;
      assert.ok(seg.prova_tu && s.comandi.length > 0, seg.id);
      const pt = [seg.prova_tu.dove, ...seg.prova_tu.fai, seg.prova_tu.guarda].join(" ");
      assert.match(pt, lingua === "it" ? /finestra \d/i : /window \d/i, `${seg.id}: finestre per numero`);
      assert.ok(!/\b40[13]\b|si blocca|freezes|non arriva|never arrives|passa ancora: la|insufficient_scope/i.test(pt), `${seg.id}: il «Prova tu» anticipa l'esito`);
      assert.ok(s.nota === null || (typeof sc.note[s.nota] === "string" && sc.note[s.nota].length > 20), `${seg.id}: nota sconosciuta`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const tutto = L.segmenti.map((x) => x.narrazione.join(" ")).join(" ");
    assert.ok(tutto.includes(lingua === "it" ? "esercizio 10" : "exercise 10"));
    // i nomi tecnici (intestazioni, canali, Origin, OAuth, DNS rebinding) stanno nelle note «per chi vuole», non nel testo guida
    assert.ok(!/stdin|stdout|stderr|JSON-RPC|Mcp-Method|\bOrigin\b|OAuth|DNS|SSE|endpoint|insufficient_scope/.test(tutto), "nomi tecnici nel testo guida");
    for (const x of sc.intestazioni) assert.ok(sc.note.intestazioni.includes(x.nome), `intestazione ${x.nome} assente dalla nota`);
    for (const x of ["stdin", "stdout", "stderr"]) assert.ok(sc.note.canali.includes(x));
    assert.ok(sc.note.provenienza.includes("Origin") && sc.note.provenienza.includes("DNS rebinding") && sc.note.token.includes("OAuth 2.1"));
    assert.deepEqual(L.segmenti.filter((x) => x.stato_animazione.nota).map((x) => [x.id, x.stato_animazione.nota]), [["stdio", "canali"], ["http", "intestazioni"], ["locale", "provenienza"], ["token", "token"]]);
    // il token d'accesso, l'ambito e il paragone dello sportello sono spiegati nella riga in cui compaiono
    const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
    assert.match(narr("token"), lingua === "it" ? /Un token d'accesso è una chiave temporanea/ : /An access token is a temporary key/);
    assert.match(narr("ambiti"), lingua === "it" ? /^Un ambito è un'azione che un token consente/ : /^A scope is an action a token allows/);
    assert.match(narr("locale"), lingua === "it" ? /sportello in cortile.*sulla strada/ : /courtyard counter.*faces the street/);
    // la lezione non presenta come attuali le sessioni o il flusso GET: li nomina solo per dire che non ci sono piu'
    assert.ok(!/Mcp-Session-Id|initialize/.test(JSON.stringify(L.segmenti)), "flusso superato nei passi");
  });

  prova(`[${lingua}] due_strade: ogni visita si ferma alla difesa giusta (ascolto, Origin, token, pubblico, ambiti)`, () => {
    const e = (d, v) => esitoVisita(sc, dif(d), v);
    assert.deepEqual(["v1", "v2", "v3", "v4", "v5"].map((v) => { const x = e({}, v); return x.passa ? (x.giri === 2 ? "2giri" : "passa") : x.motivo; }), ["passa", "origin", "ascolto", "pubblico", "2giri"]);
    assert.deepEqual(bilancio(sc, TUTTE), { lav: 2, att: 0, totLav: 2, totAtt: 3 });
    assert.equal(e({ ascolto: "tutte", origin: false, token: false }, "v2").passa, true, "pagina ostile senza difese");
    assert.equal(e({ ascolto: "tutte", origin: false, token: false }, "v3").passa, true, "collega senza difese");
    assert.equal(e({ ascolto: "tutte", origin: true, token: false }, "v3").passa, true, "l'Origin non ferma chi non e' un browser");
    assert.equal(e({ ascolto: "tutte", token: true }, "v3").motivo, "token");
    assert.equal(e({ pubblico: false }, "v4").passa, true, "senza verifica del pubblico il token altrui passa");
    assert.equal(e({ token: false }, "v4").passa, true);
    assert.equal(e({ ambiti: false }, "v5").giri, 1);
    assert.equal(e({ ambiti: true }, "v5").giri, 2);
    assert.deepEqual(bilancio(sc, { ascolto: "tutte", origin: false, token: false, pubblico: true, ambiti: true }), { lav: 2, att: 3, totLav: 2, totAtt: 3 });
    for (const v of sc.visite) for (const d of [TUTTE, { ascolto: "tutte", origin: false, token: false, pubblico: false, ambiti: false }]) {
      const x = esitoVisita(sc, d, v.id);
      assert.ok(x.testo && !/\{\w+\}|undefined|NaN/.test(x.testo), x.testo);
    }
    assert.ok(sc.fermate.token.includes("{metadati}") || /401/.test(sc.fermate.token));
  });

  prova(`[${lingua}] due_strade: le strade stdio e HTTP seguono la revisione corrente`, () => {
    const ok = sequenzaStdio(sc, false), st = sequenzaStdio(sc, true);
    assert.deepEqual(ok.passi.map((p) => p.corsia), ["stdin", "stderr", "stdout"]);
    assert.ok(st.passi.at(-1).storta && st.esito === "stampa");
    assert.ok(!ok.passi.some((p) => /\n/.test(p.riga)), "un messaggio per riga, senza a capo dentro");
    const j = sequenzaHttp(sc, "json"), e = sequenzaHttp(sc, "sse");
    assert.equal(j.ritorno.length, 1);
    assert.ok(e.ritorno.length > 1 && e.ritorno.at(-1).finale, "il risultato chiude il flusso SSE");
    const nomi = sc.intestazioni.map((x) => x.nome);
    assert.deepEqual(nomi, ["MCP-Protocol-Version", "Mcp-Method", "Mcp-Name"]);
    assert.equal(sc.intestazioni[0].valore, sc.versione_protocollo);
    assert.ok(!nomi.some((n) => /session/i.test(n)), "nessuna intestazione di sessione");
    assert.ok(j.righe[0].startsWith("POST ") && j.righe[0].endsWith(sc.endpoint));
    const Li = limiti();
    j.righe.forEach((r, k) => assert.ok(kit.larghezzaStimata(r, k === 0 ? 15 : 14, { mono: true }) <= Li.carta.max, r));
    assert.ok(j.righe.length <= Li.carta.righe);
  });

  prova(`[${lingua}] due_strade: Decidi tu non indovinabile, riscontro e plurali`, () => {
    const ids = sc.risposte_gioco.map((r) => r.id);
    const risposte = sc.casi.map((c) => c.migliore);
    for (const c of sc.casi) { assert.ok(ids.includes(c.migliore)); for (const q of c.quasi) assert.ok(ids.includes(q) && q !== c.migliore); }
    for (const id of ids) assert.ok(verifica(sc, { scelte: Object.fromEntries(sc.casi.map((c) => [c.id, id])) }).giuste <= 2, `sempre «${id}»`);
    assert.notDeepEqual(risposte, sc.casi.map((_, i) => ids[i % ids.length]));
    assert.equal(verifica(sc, { scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) }).giuste, sc.casi.length);
    const una = verifica(sc, { scelte: { [sc.casi[0].id]: sc.casi[0].migliore } });
    assert.ok(una.giuste === 1 && una.sintesi.startsWith("1 ") && !/giuste/.test(una.sintesi), una.sintesi);
    for (const g of sc.risposte_gioco) {
      assert.ok(["stdio", "visite"].includes(g.vista), g.id);
      if (g.vista === "visite") assert.ok(sc.visite.some((v) => v.id === g.visita), g.id);
    }
  });

  for (const vista of ["stdio", "http", "visite"]) prova(`[${lingua}] due_strade (${vista}): testo >= ${kit.TIPO.min_viewbox} unita', dentro i riquadri, senza sovrapposizioni`, () => {
    for (const d of [TUTTE, dif({ ascolto: "tutte" })]) {
      const et = geometriaEtichette(sc, kit, vista, d);
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, e.testo);
        assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) assert.ok(!tocca(riq[i].b, riq[j].b), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      const pn = GEO.pannello;
      for (const { e, b } of riq) assert.ok(b.y1 < pn.y, `«${e.testo}» sotto il pannello`);
    }
  });

  prova(`[${lingua}] due_strade: corse, fermate e testi che cambiano restano nei loro spazi`, () => {
    const V = GEO.visite;
    const Li = limiti();
    for (const c of ["stdin", "stdout", "stderr"]) { const tr = kit.tracciato([tracciatoStdio(c)]); for (let k = 0; k <= 10; k++) { const p = tr.punto(k / 10); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y < GEO.pannello.y); } }
    sc.visite.forEach((v, k) => {
      const y = corsiaVisita(k);
      assert.ok(y > V.y0 && y < V.contatori[0].y, "corsia fuori dalle righe");
      for (const d of [TUTTE, { ascolto: "tutte", origin: false, token: false, pubblico: false, ambiti: false }]) {
        const e = esitoVisita(sc, d, v.id);
        const p = puntoFermata(e, k);
        assert.ok(p.x > V.colonna.x + V.colonna.w && p.x <= V.server.x, `${v.id}: fermata fuori`);
        const stato = e.passa ? (e.giri === 2 ? `${e.codice} → ${sc.etichette.giro2}` : "") : e.motivo === "ascolto" ? e.codice : `${e.codice} · ${sc.cancelli.find((c) => c.id === e.fermata).nome}`;
        assert.ok(kit.larghezzaStimata(stato, 14) <= Li.stato_visita.max, `stato «${stato}»`);
      }
      const cam = inquadraturaVisita(k);
      assert.ok(cam.x >= 0 && cam.y >= 0 && cam.x + cam.w <= VB.w + 0.01 && cam.y + cam.h <= VB.h + 0.01, "telecamera fuori");
      assert.ok(Math.abs(cam.w / cam.h - VB.w / VB.h) < 0.01, "telecamera deformata");
      assert.ok(y > cam.y + 20 && y < cam.y + cam.h - 20, "la telecamera perde la visita");
    });
    assert.ok(kit.larghezzaStimata(kit.riempi(sc.etichette.su, { a: 3, b: 3 }), 26, { grassetto: true }) + kit.larghezzaStimata(sc.etichette.attacchi, 14, { grassetto: true }) + 40 <= V.contatori[1].w, "contatore");
    const testi = [...Object.values(sc.testi).filter((t) => !/\{(n|giuste|totali|spiega|migliore)\}/.test(t)), sc.linee_stdio.richiesta, sc.linee_stdio.risposta, sc.linee_stdio.stampa, sc.linee_stdio.log,
      ...Object.keys(sc.etichette).filter((k) => k.startsWith("attesa_")).map((k) => sc.etichette[k])];
    for (const t of testi) {
      const r = kit.riempi(t.replace(/\{lav\}|\{att\}/g, "3 su 3"), { revisione: sc.versione_protocollo });
      assert.ok(kit.larghezzaStimata(r, 14, { grassetto: true, mono: /^\{|debug/.test(r) }) <= Li.pannello.max, `pannello: «${r}»`);
    }
    for (const v of sc.visite) assert.ok(kit.larghezzaStimata(`${v.nome}: ${sc.codici.ascolto} · ${sc.cancelli[0].nome}`, 14) <= Li.pannello.max);
  });

  prova(`[${lingua}] due_strade: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti);
    raccogli(sc.etichette);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t) || /\{(n|totale|a|b)\}/.test(t), `segnaposto in «${t}»`); }
  });
  prova(`[${lingua}] due_strade: regole degli approfondimenti (Prova tu in tre parti, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando)`, () => {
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
    const tolte = lingua === "it" ? [/\bagent[ei]\b/i, /\bperl[ae]\b/i, /\btubo\b/i, /sottoprocess/i, /\bostile\b/i, /\bLAN\b/, /\bPC\b/, /\bversion[ei]\b/i, /credenzial/i, /\bdebug\b/i, /\bprint\b/i, /secondo giro|\bgiro\b/i] : [/\bagents?\b/i, /\bbeads?\b/i, /\bpipe\b/i, /subprocess/i, /hostile/i, /\bLAN\b/, /\bPC\b/, /\bdebug\b/i, /\bprint\b/i];
    for (const t of testi.filter((x) => !/^[a-z0-9_]+$/.test(x))) { // gli identificativi interni (id, ruoli di colore) non sono testo visibile
      assert.ok(!/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/.test(t), `sigla di fonte in «${t}»`);
      for (const rx of tolte) assert.ok(!rx.test(t), `parola tolta ${rx} in «${t}»`);
    }
    // «Decidi tu»: le spiegazioni escono una per pressione, con questi tre testi
    assert.ok(sc.etichette.controlla && sc.etichette.prossima && sc.etichette.rivelate_tutte);
    assert.ok(/\{n\}/.test(sc.testi.rivelate) && /\{totale\}/.test(sc.testi.rivelate) && sc.testi.rivelate.includes(sc.etichette.prossima));
    const decidi = L.segmenti.at(-2).prova_tu.fai.join(" ");
    assert.ok(decidi.includes(`«${sc.etichette.controlla}»`) && decidi.includes(`«${sc.etichette.prossima}»`), "il «Prova tu» del Decidi tu nomina i due comandi");
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("due_strade.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
