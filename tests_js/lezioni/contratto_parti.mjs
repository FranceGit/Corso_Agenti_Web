// Prove della lezione PO3.2 «Richiesta e dato salvato; chi scrive che cosa nel progetto» (approfondimento B di O3;
// logica pura e geometria, entrambe le lingue). Il CRM è quello aziendale inventato: i conti si rifanno sui dati.
import { corpo, valida, viaggio, esitoCompito, punteggio, plurale, tracciatoBusta, frazioneParte, riquadroZona, riquadroRuolo, freccia, etichetteScena, riquadroEtichetta, GEO } from "../../webapp/animazioni/contratto_parti.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "contratto_parti: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("contratto_parti.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = L.segmenti[0].stato_animazione;
  const st = (d) => ({ ...base, ...d, richiesta: { ...base.richiesta, ...((d && d.richiesta) || {}) } });

  // ---- regole comuni degli approfondimenti riscritti di O3 (lotto 1): niente nomi di terzi, niente sigle, parole vietate,
  // «Prova tu» in tre parti con i nomi dei pulsanti presi dalla scena, al massimo 500 parole, esercizio 9 facoltativo
  prova(`[${lingua}] contratto_parti: approfondimento sul CRM aziendale inventato: nessun nome di terzi, nessuna sigla di fonte, parole vietate assenti, Prova tu in tre parti, al massimo 500 parole`, () => {
    const TERZI = /nebula|broker|submission|authentik|keycloak|ajv|njsonschema|problemdetails|casbin|underwrit|\bmga\b/i;
    const VIETATE = lingua === "it" ? /\bvarc[oh]|\bstanz[ae]\b|\blivell[oi]\b|amministrator|\bstamp[oi]\b|\blibrerie\b|\buscit[ae]\b|\briquadr[oi]\b|\bmodul[oi]\b|\bperimetr|mascherat|campanell|\btasc[ah]|\blampad|\bcorridoi/i : /\bgate\b|\brooms?\b|\bpockets?\b|\blamps?\b|doorbell|\bperimeter/i;
    const testi = [];
    const giro = (o) => { if (typeof o === "string") testi.push(o); else if (Array.isArray(o)) o.forEach(giro); else if (o && typeof o === "object") Object.values(o).forEach(giro); };
    giro({ titolo: L.titolo, sottotitolo: L.sottotitolo, segmenti: L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu]), etichette: L.scenario.etichette, testi: L.scenario.testi, glossario: L.scenario.glossario });
    const tutto = testi.join("\n");
    assert.ok(!TERZI.test(JSON.stringify(L)), `nome di terzi: ${(JSON.stringify(L).match(TERZI) || [])[0]}`);
    assert.ok(!/\[[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+\]/.test(tutto), "sigla di fonte nel testo");
    for (const x of testi) assert.ok(!VIETATE.test(x), `parola vietata in «${x}»`);
    const testiScena = [];
    const giroScena = (o) => { if (typeof o === "string") testiScena.push(o); else if (Array.isArray(o)) o.forEach(giroScena); else if (o && typeof o === "object") Object.values(o).forEach(giroScena); };
    giroScena(L.scenario);
    let parole = 0;
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      parole += seg.narrazione.join(" ").split(/\s+/).filter(Boolean).length;
      assert.ok(!("prova" in seg), `${seg.id}: il vecchio campo «prova»`);
      if (seg.id === "riassunto") { assert.ok(!seg.prova_tu); continue; }
      const p = seg.prova_tu;
      assert.ok(p && p.dove && p.guarda && Array.isArray(p.fai) && p.fai.length >= 1, `${seg.id}: Prova tu in tre parti`);
      assert.match(p.dove, lingua === "it" ? /finestra 3/i : /window 3/i, seg.id);
      assert.match(p.guarda, lingua === "it" ? /finestra [24]/i : /window [24]/i, `${seg.id}: «guarda» dice in quale finestra`);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(testiScena.some((x) => x === m[1] || x.includes(m[1])), `${seg.id}: «${m[1]}» non è un nome della scena`);
      parole += [p.dove, p.guarda, ...p.fai].join(" ").split(/\s+/).filter(Boolean).length;
    }
    assert.ok(parole <= 500, `${parole} parole`);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(JSON.stringify(L.segmenti).includes(lingua === "it" ? "esercizio 9" : "exercise 9") && /facoltativo|optional/.test(JSON.stringify(L.segmenti)), "esercizio 9 citato come approfondimento facoltativo");
    assert.equal(L.scenario.esercizio.numero, 9);
    assert.ok(L.scenario.etichette.finzione, "nota «inventato per il corso»");
  });

  prova(`[${lingua}] contratto_parti: ogni passo ha uno stato valido; i comandi nominati nel «fai» sono fra quelli del passo`, () => {
    for (const seg of L.segmenti) viaggio(sc, seg.stato_animazione);
    const passo = (id) => L.segmenti.find((x) => x.id === id);
    assert.ok(passo("dato_salvato").stato_animazione.comandi.includes("invia"));
    assert.ok(passo("id").stato_animazione.comandi.includes("campi"));
    assert.ok(passo("oscurati").stato_animazione.comandi.includes("riservato"));
    for (const id of ["squadra", "confine"]) assert.equal(passo(id).stato_animazione.vista, "squadra");
    // lo schema della richiesta è quello del lead del nucleo: tre campi obbligatori, email con formato, nessun campo in più
    assert.deepEqual(sc.schema_richiesta.required, ["nome", "email", "azienda"]);
    assert.equal(sc.schema_richiesta.properties.email.format, "email");
    assert.equal(sc.schema_richiesta.additionalProperties, false);
    assert.deepEqual(sc.campi_richiesta.map((c) => c.campo), sc.schema_richiesta.required);
    assert.ok(sc.schema_risorsa.required.includes("id") && !("id" in sc.schema_richiesta.properties), "id: obbligatorio nel dato salvato, non ammesso nella richiesta");
    assert.ok(sc.etichette.solo_db.includes(String(sc.solo_database.length)), "il conto dei campi che restano solo nel CRM");
  });

  prova(`[${lingua}] contratto_parti: lo schema ferma il lead dove deve (required, format, minLength, campo in più); il server controlla sempre`, () => {
    const ok = viaggio(sc, st({}));
    assert.equal(ok.tipo, "salvata");
    assert.deepEqual(valida(sc.schema_richiesta, corpo(sc, st({})), T), []);
    assert.deepEqual(valida(sc.schema_risorsa, ok.risorsa, T), [], "il dato salvato rispetta il suo schema");
    const email = viaggio(sc, st({ richiesta: { email: "malformata" }, canale: "modulo" }));
    assert.equal(email.tipo, "respinta_modulo");
    assert.deepEqual(email.campi, ["email"]);
    const note = viaggio(sc, st({ richiesta: { extra: "note" } }));
    assert.equal(note.fermata, "api");
    assert.equal(note.errori[0].regola, "additional");
    assert.equal(viaggio(sc, st({ richiesta: { nome: "vuoto" } })).errori[0].regola, "minLength");
    assert.equal(viaggio(sc, st({ richiesta: { azienda: "assente" } })).errori[0].regola, "required");
    assert.equal(viaggio(sc, st({ richiesta: { email: "malformata" }, canale: "diretta" })).tipo, "respinta_api", "il server controlla sempre");
    // passo «id»: un id scelto da chi invia è un campo in più, quindi 400 e niente salvato
    const idc = viaggio(sc, st({ richiesta: { extra: "id" } }));
    assert.equal(idc.tipo, "respinta_api");
    assert.equal(idc.salvata, false);
    assert.deepEqual(idc.campi, ["id"]);
    assert.ok(idc.testo.includes("400"));
    // la copia a mano lascia passare ciò che lo schema vieta (comando secondario)
    const deriva = viaggio(sc, st({ richiesta: { extra: "id" }, canale: "diretta", copia_a_mano: true }));
    assert.equal(deriva.tipo, "fuori_contratto");
    assert.equal(deriva.risorsa.id, sc.extra.find((x) => x.id === "id").valore);
    assert.ok(deriva.note.includes(T.nota_id_client));
    // passo «oscurati»: chi non può vedere le email riceve null; l'id resta quello del server
    const osc = viaggio(sc, st({ riservato: true }));
    for (const k of sc.oscurati) assert.equal(osc.risorsa[k], null);
    assert.equal(osc.risorsa.id, sc.id_server);
    assert.ok(osc.note.includes(T.nota_oscurati) && osc.note.includes(T.nota_id_server));
    assert.deepEqual(valida(sc.schema_risorsa, osc.risorsa, T), [], "anche il dato con email oscurata rispetta il suo schema");
    for (const k of sc.righe_dato) assert.ok(k in sc.schema_risorsa.properties, k);
  });

  prova(`[${lingua}] contratto_parti: plurali corretti («1 regola», mai «1 regole»)`, () => {
    const una = viaggio(sc, st({ richiesta: { email: "malformata" }, canale: "modulo" }));
    assert.equal(una.errori.length, 1);
    assert.equal(una.testo, T.esito_respinta_modulo_1);
    assert.ok(!/\b1 regole\b|\b1 rules\b/.test(una.testo));
    const due = viaggio(sc, st({ richiesta: { email: "malformata", nome: "vuoto" } }));
    assert.equal(due.errori.length, 2);
    assert.ok(due.testo.includes("2"));
    assert.equal(plurale(T, "punteggio", 1, { tot: 7 }), kit.riempi(T.punteggio_1, { tot: 7 }));
  });

  prova(`[${lingua}] contratto_parti: squadra, sette compiti contati su 7 e tutti raggiungibili; il Revisore non corregge il codice`, () => {
    assert.equal(sc.compiti.length, 7);
    const giuste = {};
    sc.compiti.forEach((c) => { giuste[c.id] = c.proprietario || sc.sposta.id; });
    const p = punteggio(sc, giuste);
    assert.equal(p.giuste, 7);
    assert.equal(p.totale, 7);
    assert.ok(p.testo.includes("7"));
    const dif = esitoCompito(sc, "c_difetto", "revisore", 6);
    assert.equal(dif.esito, "fuori");
    assert.equal(dif.proprietario, "sviluppatore");
    assert.equal(esitoCompito(sc, "c_difetto", "sviluppatore", 6).esito, "ok");
    assert.equal(esitoCompito(sc, "c_schema", "sviluppatore", 1).esito, "fuori");
    assert.equal(esitoCompito(sc, "c_schema", "architetto", 1).esito, "ok");
    assert.equal(esitoCompito(sc, "c_esempio", "architetto", 7).esito, "posto");
    assert.equal(esitoCompito(sc, "c_esempio", sc.sposta.id, 7).esito, "ok");
    assert.equal(esitoCompito(sc, "c_schema", sc.sposta.id, 1).esito, "fuori");
    for (const c of sc.compiti) for (const r of [...sc.ruoli.map((x) => x.id), sc.sposta.id]) assert.ok(!/\{\w+\}/.test(esitoCompito(sc, c.id, r, 1).testo));
    assert.equal(punteggio(sc, {}).giuste, 0);
    // ogni compito con un proprietario sta in una cartella dove quel ruolo scrive; ogni cartella citata esiste
    for (const c of sc.compiti) if (c.proprietario) assert.ok(sc.ruoli.find((r) => r.id === c.proprietario).scrive.includes(c.zona), c.id);
    for (const r of sc.ruoli) for (const z of r.scrive) assert.ok(sc.zone.some((x) => x.id === z), `${r.id}: ${z}`);
    assert.equal(sc.zone.filter((z) => z.repo === "framework").length, 1);
  });

  prova(`[${lingua}] contratto_parti: geometria (binari, frecce, zone) ed etichette nei loro riquadri, senza sovrapposizioni`, () => {
    const VB = GEO.vb;
    for (const c of ["modulo", "diretta"]) {
      const tr = kit.tracciato(tracciatoBusta(c));
      for (let k = 0; k <= 30; k++) { const q = tr.punto(k / 30); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 30 && q.y <= GEO.banda.y, `${c}: fuori`); }
      for (const id of c === "modulo" ? ["modulo", "api"] : ["api"]) { const f = frazioneParte(kit, c, id); assert.ok(f > 0 && f < 1, `${c}/${id}`); }
    }
    for (const c of sc.compiti) for (const r of [...sc.ruoli.map((x) => x.id), sc.sposta.id]) {
      const tr = kit.tracciato(freccia(sc, r, c.zona, 3));
      for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 30 && q.y <= GEO.banda.y, "freccia fuori"); }
    }
    for (const z of sc.zone) { const q = riquadroZona(sc, z.id); const box = z.repo === "framework" ? GEO.framework : GEO.repo; assert.ok(q.x >= box.x && q.x + q.w <= box.x + box.w && q.y >= box.y && q.y + q.h <= box.y + box.h, z.id); }
    assert.ok(riquadroRuolo(sc.ruoli.length - 1).y + GEO.ruoli.h <= GEO.banda.y);
    for (const vista of ["contratto", "squadra"]) {
      const box = etichetteScena(sc, kit, vista).map((e) => ({ e, r: riquadroEtichetta(e, kit) }));
      for (const { e, r } of box) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, e.id);
        assert.ok(r.x0 >= 0 && r.x1 <= VB.w && r.y0 >= 0 && r.y1 <= VB.h, `${vista}/${e.id}: fuori scena`);
        if (e.riquadro) assert.ok(r.x0 >= e.riquadro.x0 - 0.5 && r.x1 <= e.riquadro.x1 + 0.5 && r.y0 >= e.riquadro.y0 - 2 && r.y1 <= e.riquadro.y1 + 2, `${vista}/${e.id}: «${e.testo}» esce dal riquadro (${Math.round(r.x0)}..${Math.round(r.x1)} su ${e.riquadro.x0}..${e.riquadro.x1})`);
      }
      for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
        const A = box[i], B = box[j];
        if (A.e.alternativa && A.e.alternativa === B.e.alternativa) continue;
        const a = A.r, b = B.r;
        assert.ok(!(a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1), `${vista}: «${A.e.testo}» e «${B.e.testo}» si sovrappongono`);
      }
    }
    // testi dinamici della risorsa e della banda nei loro spazi
    for (const t of [...sc.righe_dato.map((k) => `${k}: ${T.oscurato}`), kit.riempi(T.id_dal_server, { id: "3f2b8c1e" }), kit.riempi(T.id_dal_client, { id: "11111111" }), kit.riempi(T.campo_fuori_salvato, { campi: "note" })]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= GEO.risorsa.w - 16, `risorsa: «${t}» troppo largo`);
    for (const k of Object.keys(T).filter((x) => x.startsWith("err_") || x.startsWith("nota_"))) {
      const t = T[k].replace(/\{\w+\}/g, "azienda");
      assert.ok(kit.aCapoPx(kit.riempi(T.altre, { testo: t, n: 3 }), 14, GEO.banda.w - 44, { grassetto: true }).length <= 2 || k.startsWith("nota_risorsa"), `banda: «${k}» oltre 2 righe`);
    }
    for (const [w, hz] of [[611, 384], [804, 600], [788, 780]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VB) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });
}
