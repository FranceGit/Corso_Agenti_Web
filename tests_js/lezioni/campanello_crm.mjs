// Prove della lezione PO3.4 «Eventi firmati: busta, firma, chiedere a intervalli» (approfondimento D di O3; crittografia,
// logica e geometria, entrambe le lingue). Il CRM è quello aziendale inventato: i conti si rifanno sui dati.
import { sha256, hmacSha256, esadecimale, base64, utf8, firma, busta, leggiBusta, polling, verificaPorta, consegna, plurale, etichetteScena, riquadroEtichetta, riquadroTessera, segmentiCavo, xTempo, GEO } from "../../webapp/animazioni/campanello_crm.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "campanello_crm: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("campanello_crm.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });

  prova(`[${lingua}] campanello_crm: SHA-256, HMAC-SHA256 e base64 danno i valori dei vettori di prova`, () => {
    assert.equal(esadecimale(sha256(utf8("abc"))), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    assert.equal(esadecimale(sha256(utf8(""))), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    // RFC 4231, caso 2
    assert.equal(esadecimale(hmacSha256("Jefe", "what do ya want for nothing?")), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    assert.equal(base64(utf8("Ma")), "TWE=");
    assert.equal(base64(utf8("Man")), "TWFu");
    const f = firma(sc.segreto, "evt_042", 1, "{}");
    assert.match(f, /^v1,[A-Za-z0-9+/]{43}=$/);
  });

  // ---- regole comuni degli approfondimenti riscritti di O3 (lotto 1): niente nomi di terzi, niente sigle, parole vietate,
  // «Prova tu» in tre parti con i nomi dei pulsanti presi dalla scena, al massimo 500 parole, esercizio 9 facoltativo
  prova(`[${lingua}] campanello_crm: approfondimento sul CRM aziendale inventato: nessun nome di terzi, nessuna sigla di fonte, parole vietate assenti, Prova tu in tre parti, al massimo 500 parole`, () => {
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

  prova(`[${lingua}] campanello_crm: ogni passo ha uno stato valido; l'evento è quello del nucleo (stesso id, stesso tipo, stesso lead)`, () => {
    for (const seg of L.segmenti) {
      verificaPorta(sc, seg.stato_animazione);
      consegna(sc, seg.stato_animazione);
      leggiBusta(sc, seg.stato_animazione);
      assert.ok(seg.stato_animazione.comandi.length >= 1 && seg.stato_animazione.comandi.length <= 3, seg.id);
    }
    assert.equal(sc.busta.id, "evt_0412");
    assert.ok(sc.busta.type_v1.startsWith("lead.qualified.") && sc.busta.type_v2.startsWith("lead.qualified."));
    assert.equal(sc.busta.data_v1[sc.busta.campo_fisso], sc.lead);
    assert.ok(Object.keys(sc.busta.campo_manomesso).every((k) => k in sc.busta.data_v1), "il campo manomesso è un campo della busta");
    const p = (id) => L.segmenti.find((x) => x.id === id).stato_animazione;
    assert.equal(p("busta").vista, "nascita");
    assert.equal(p("firma").vista, "porta");
    assert.equal(p("vecchia").vista, "porta");
    assert.equal(p("intervalli").vista, "confronto");
    assert.equal(p("idempotenza").vista, "doppia");
    // il passo «idempotenza» parte con la risposta persa: senza gli id ricordati le email sono due, con gli id una
    assert.equal(consegna(sc, p("idempotenza")).email, 2);
    assert.equal(consegna(sc, { ...p("idempotenza"), idempotenza: true }).email, 1);
    // il confronto «fino al primo diverso» è una nota facoltativa: nessun passo lo mette fra i suoi comandi
    for (const seg of L.segmenti) assert.ok(!seg.stato_animazione.comandi.includes("confronto"), seg.id);
    assert.ok(sc.glossario.some((v) => v.passi.includes("firma") && /facoltativ|optional/.test(v.termine)), "la nota facoltativa sul confronto");
  });

  prova(`[${lingua}] campanello_crm: la busta e' un contratto (tipo e versione decidono lo schema)`, () => {
    const e = busta(sc, st({}));
    for (const k of ["id", "source", "type", "specversion", "data"]) assert.ok(k in e, k);
    assert.equal(leggiBusta(sc, st({ forma: "v1" })).ok, true);
    assert.equal(leggiBusta(sc, st({ forma: "rinominato" })).ok, false, "dati di un'altra forma con lo stesso tipo: scartata");
    assert.equal(leggiBusta(sc, st({ forma: "v2" })).ok, true, "nuova versione del tipo: schema giusto");
    assert.notEqual(busta(sc, st({ forma: "v2" })).type, busta(sc, st({ forma: "v1" })).type);
  });

  prova(`[${lingua}] campanello_crm: polling contro webhook (richieste a vuoto e ritardo crescono in versi opposti)`, () => {
    const r = sc.intervalli.map((n) => polling(sc, n));
    for (let i = 1; i < r.length; i++) { assert.ok(r[i].vuote < r[i - 1].vuote, "intervallo piu' lungo, meno richieste a vuoto"); assert.ok(r[i].ritardo > r[i - 1].ritardo, "intervallo piu' lungo, piu' ritardo"); }
    assert.ok(r.at(-1).ritardo > r[0].ritardo);
    for (const p of r) assert.equal(p.richieste, p.vuote + 1);
    // plurale «1 a vuoto»: variante singolare
    const uno = r.find((p) => p.vuote === 1);
    if (uno) assert.ok(plurale(sc.testi, "polling_esito", 1, { intervallo: 1, richieste: 2, finestra: 3, vuote: 1, ritardo: 4 }).length > 0);
  });

  prova(`[${lingua}] campanello_crm: alla porta la firma si ricalcola davvero (manomissioni, tolleranza, ==)`, () => {
    const ok = verificaPorta(sc, st({}));
    assert.equal(ok.tipo, "ok");
    assert.equal(ok.ricevuta, ok.ricalcolata);
    assert.equal(ok.confrontati, ok.totale);
    assert.ok(ok.eta <= sc.tolleranza_s);
    const campo = verificaPorta(sc, st({ manomissione: "campo" }));
    assert.equal(campo.tipo, "campo");
    assert.notEqual(campo.ricevuta, campo.ricalcolata);
    assert.equal(campo.confrontati, campo.totale, "compare_digest confronta tutto");
    const campoUg = verificaPorta(sc, st({ manomissione: "campo", confronto: "uguale" }));
    assert.equal(campoUg.confrontati, campoUg.primoDiverso + 1, "== si ferma al primo carattere diverso");
    assert.ok(campoUg.confrontati < campoUg.totale);
    assert.equal(campoUg.classe, "avviso");
    const vecchia = verificaPorta(sc, st({ manomissione: "vecchia" }));
    assert.equal(vecchia.tipo, "vecchia");
    assert.equal(vecchia.ricevuta, vecchia.ricalcolata, "firma autentica, ma busta vecchia");
    assert.ok(vecchia.eta > sc.tolleranza_s);
    assert.equal(verificaPorta(sc, st({ manomissione: "senza_firma" })).tipo, "senza_firma");
    assert.equal(verificaPorta(sc, st({ confronto: "uguale" })).classe, "avviso", "accettata, ma con ==");
    for (const m of ["nessuna", "campo", "vecchia", "senza_firma"]) for (const c of ["compare_digest", "uguale"]) { const v = verificaPorta(sc, st({ manomissione: m, confronto: c })); assert.ok(v.testo && v.nota && !/\{\w+\}/.test(v.testo + v.nota), `${m}/${c}`); }
  });

  prova(`[${lingua}] campanello_crm: consegna doppia e chiave di idempotenza (plurali corretti)`, () => {
    assert.equal(consegna(sc, st({})).email, 1);
    assert.equal(consegna(sc, st({ rete_perde: true })).email, 2);
    const idem = consegna(sc, st({ rete_perde: true, idempotenza: true }));
    assert.equal(idem.email, 1);
    assert.equal(idem.scartate, 1);
    assert.equal(plurale(sc.testi, "breve_email", 1), sc.testi.breve_email_1);
    assert.ok(!/\{/.test(consegna(sc, st({ rete_perde: true })).testo));
  });

  prova(`[${lingua}] campanello_crm: etichette nei loro riquadri, nel viewBox, senza sovrapposizioni, >= 14 unita'`, () => {
    const VB = GEO.vb;
    for (const vista of ["nascita", "confronto", "porta", "doppia"]) {
      const et = etichetteScena(sc, kit, vista, st({}));
      const box = et.map((e) => ({ e, r: riquadroEtichetta(e, kit) }));
      for (const { e, r } of box) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, e.id);
        assert.ok(r.x0 >= 0 && r.x1 <= VB.w && r.y0 >= 0 && r.y1 <= VB.h, `${vista}/${e.id}: fuori scena`);
        if (e.riquadro) assert.ok(r.x0 >= e.riquadro.x0 - 0.5 && r.x1 <= e.riquadro.x1 + 0.5 && r.y0 >= e.riquadro.y0 - 2 && r.y1 <= e.riquadro.y1 + 2, `${vista}/${e.id}: «${e.testo}» esce dal riquadro (${Math.round(r.x0)}..${Math.round(r.x1)} contro ${e.riquadro.x0}..${e.riquadro.x1})`);
      }
      for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
        const A = box[i], B = box[j];
        if (A.e.alternativa && A.e.alternativa === B.e.alternativa) continue; // varianti dello stesso posto, mai insieme
        if (A.e.id.startsWith("stadio_") && B.e.id.startsWith("stadio_")) continue;
        const a = A.r, b = B.r;
        assert.ok(!(a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1), `${vista}: «${A.e.testo}» e «${B.e.testo}» si sovrappongono`);
      }
    }
    // le note brevi stanno in 2 righe nei loro spazi (sotto la porta dell'agente e nella banda)
    for (const [k, v] of Object.entries(sc.testi)) if (k.startsWith("nota_") || k.startsWith("breve_")) {
      const t = v.replace(/\{\w+\}/g, "125");
      assert.ok(kit.aCapoPx(t, 14, GEO.agente.w - 24, { grassetto: true }).length <= 2 || k.startsWith("nota_persa") || k === "breve_cancella", `nota «${k}» oltre 2 righe`);
    }
    assert.ok(riquadroTessera(GEO.tl.max - 1).y + GEO.tl.h <= GEO.crm.y + GEO.crm.h, "timeline dentro il CRM");
    const tr = kit.tracciato(segmentiCavo());
    assert.ok(tr.inizio.x >= GEO.crm.x + GEO.crm.w - 1 && tr.fine.x <= GEO.agente.x + 1);
    assert.ok(xTempo(sc, sc.finestra_s) <= GEO.banda.x + GEO.banda.w && xTempo(sc, 0) >= GEO.banda.x);
    for (const [w, hz] of [[611, 384], [804, 600], [788, 780]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VB) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });
}
