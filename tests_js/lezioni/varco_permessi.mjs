// Prove della lezione PO3.3 «Permessi che dipendono dalle caratteristiche (ABAC)» (approfondimento C di O3; logica pura
// e geometria, entrambe le lingue). Il CRM è quello aziendale inventato: i conti si rifanno sui dati dello scenario.
import { valuta, eseguiCompito, azioniIngresso, plurale, etichetteScena, riquadroEtichetta, tracciatiVarco, tracciatoCorsia, riquadroAzione, righeFirma, GEO } from "../../webapp/animazioni/varco_permessi.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "varco_permessi: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("varco_permessi.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const tutti = L.segmenti.map((x) => x.stato_animazione);

  // ---- regole comuni degli approfondimenti riscritti di O3 (lotto 1): niente nomi di terzi, niente sigle, parole vietate,
  // «Prova tu» in tre parti con i nomi dei pulsanti presi dalla scena, al massimo 500 parole, esercizio 9 facoltativo
  prova(`[${lingua}] varco_permessi: approfondimento sul CRM aziendale inventato: nessun nome di terzi, nessuna sigla di fonte, parole vietate assenti, Prova tu in tre parti, al massimo 500 parole`, () => {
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

  prova(`[${lingua}] varco_permessi: ogni passo ha uno stato valido e al massimo 3 gruppi di comandi nella finestra 3`, () => {
    for (const seg of L.segmenti) {
      valuta(sc, seg.stato_animazione);
      eseguiCompito(sc, seg.stato_animazione);
      // con più di 3 gruppi a 1600x900 il pulsante fisso in fondo copriva gli ultimi comandi (misurato su Chrome il 22/11/2026)
      assert.ok(seg.stato_animazione.comandi.length >= 1 && seg.stato_animazione.comandi.length <= 3, `${seg.id}: ${seg.stato_animazione.comandi.length} gruppi di comandi`);
    }
    assert.equal(sc.azioni.length, 8, "gli otto permessi del file di partenza del nucleo");
    assert.equal(sc.regole.length, 3);
    assert.ok(sc.tempi.pausa_regola_ms >= 800, "le regole si accendono una alla volta, abbastanza lente da seguire");
  });

  prova(`[${lingua}] varco_permessi: le tre regole decidono in ordine; la prima che nega decide e le successive non si provano`, () => {
    assert.equal(valuta(sc, st({})).tipo, "consentita");
    // passo «caratteristiche»: contact:delete non è fra i permessi dell'agente → regola 1
    const del = valuta(sc, st({ azione: "contact:delete" }));
    assert.equal(del.tipo, "negata");
    assert.equal(del.decisiva, "concessa");
    assert.deepEqual(del.regole.map((r) => r.esito), ["no", "salta", "salta"]);
    assert.equal(valuta(sc, st({ soggetto: "generale", azione: "contact:delete" })).tipo, "consentita", "stessa azione, altro utente");
    assert.equal(valuta(sc, st({ soggetto: "generale", solo_interno: true })).tipo, "consentita", "l'utente che può tutto è interno");
    // passo «regole»: stessa azione concessa, ma il rivenditore esterno legge solo la sua zona → regola 3
    assert.equal(valuta(sc, st({ soggetto: "esterno" })).tipo, "consentita");
    const zona = valuta(sc, st({ soggetto: "esterno", zona_risorsa: "altro" }));
    assert.equal(zona.decisiva, "zona_esterno");
    assert.deepEqual(zona.regole.map((r) => r.esito), ["ok", "ok", "no"]);
    assert.equal(valuta(sc, st({ zona_risorsa: "altro" })).tipo, "consentita", "per l'agente, interno, la zona non conta");
    // passo «una_alla_volta»: con «solo uso interno» decide la regola 2 e la 3 non viene provata
    const pre = L.segmenti.find((x) => x.id === "una_alla_volta").stato_animazione;
    assert.equal(valuta(sc, pre).decisiva, "zona_esterno", "all'apertura del passo nega la regola 3");
    const int = valuta(sc, { ...pre, solo_interno: true });
    assert.equal(int.decisiva, "solo_interno");
    assert.deepEqual(int.regole.map((r) => r.esito), ["ok", "no", "salta"]);
    // passo «server»: controllo solo nella pagina: la pagina nasconde il pulsante, il programma passa
    const ps = L.segmenti.find((x) => x.id === "server").stato_animazione;
    assert.equal(valuta(sc, ps).tipo, "negata");
    const fi = valuta(sc, { ...ps, controllo: "frontend", canale: "interfaccia" });
    assert.equal(fi.tipo, "nascosta");
    assert.equal(fi.audit, null, "senza richiesta al server non c'è riga nello storico");
    const fd = valuta(sc, { ...ps, controllo: "frontend", canale: "diretta" });
    assert.equal(fd.tipo, "scavalcata");
    assert.equal(fd.classe, "male");
    assert.equal(valuta(sc, { ...ps, controllo: "server", canale: "diretta" }).tipo, "negata");
    for (const s of tutti) for (const t of [valuta(sc, s).testo, valuta(sc, s).nota]) assert.ok(t && !/\{\w+\}/.test(t), t);
    for (const sog of sc.soggetti) for (const z of ["stesso", "altro"]) for (const i of [true, false]) for (const az of sc.azioni_varco) assert.ok(!/\{\w+\}/.test(valuta(sc, st({ soggetto: sog.id, zona_risorsa: z, solo_interno: i, azione: az })).testo));
  });

  prova(`[${lingua}] varco_permessi: richiamo del nucleo (un utente suo, permessi minimi, contatore dei permessi mai usati, nome nello storico)`, () => {
    const persona = eseguiCompito(sc, st({ ingresso: "persona" }));
    const generale = eseguiCompito(sc, st({ ingresso: "generale" }));
    const propria = eseguiCompito(sc, st({ ingresso: "propria" }));
    assert.ok(persona.maiUsate.length > 0 && generale.maiUsate.length > persona.maiUsate.length, "l'utente che può tutto lascia più permessi mai usati di una persona");
    assert.equal(generale.maiUsate.length, sc.azioni.length - 3);
    assert.equal(propria.maiUsate.length, 0);
    assert.equal(propria.testo, sc.testi.compito_minimo);
    assert.equal(propria.a_nome, sc.soggetti.find((x) => x.id === "agente").a_nome, "con l'utente suo le righe sono a nome dell'agente");
    assert.ok(persona.prestata && generale.prestata && !propria.prestata);
    assert.deepEqual([...new Set(sc.compito.map((p) => p.azione))].sort(), [...base.profilo].sort(), "i permessi minimi sono esattamente quelli che il compito usa");
    // allineato al nucleo (PO3.N6) e all'esercizio 9: tre permessi
    assert.deepEqual([...base.profilo].sort(), ["activity:create", "contact:read", "timeline:read"]);
    const stretto = eseguiCompito(sc, st({ ingresso: "propria", profilo: ["contact:read", "timeline:read"] }));
    assert.equal(stretto.bloccato, "activity:create");
    assert.equal(stretto.classe, "male");
    assert.equal(eseguiCompito(sc, st({ ingresso: "propria", profilo: ["contact:read", "activity:create"] })).bloccato, "timeline:read", "due permessi non bastano");
    assert.equal(azioniIngresso(sc, st({ ingresso: "generale" })).length, sc.azioni.length);
    // plurali: «1 mai usato», mai «1 mai usati»
    assert.equal(plurale(sc.testi, "mai_usate", 1), sc.testi.mai_usate_1);
    assert.ok(!plurale(sc.testi, "mai_usate", 2).includes("{"));
    const uno = eseguiCompito(sc, st({ ingresso: "propria", profilo: ["contact:read", "contact:update", "activity:create", "timeline:read"] }));
    assert.deepEqual(uno.maiUsate, ["contact:update"]);
    assert.equal(uno.testo, kit.riempi(sc.testi.compito_ok_mai_1, { ingresso: sc.ingressi[2].nome, usate: 3, concesse: 4 }));
    // nessun testo della lezione usa la parola dell'approfondimento D (firma): qui si dice «a nome di»
    const visibili = JSON.stringify([L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu]), sc.etichette, sc.testi]);
    assert.ok(!(lingua === "it" ? /\bfirm[ae]\b/i : /\bsignatures?\b/i).test(visibili), "«firma» è un termine dell'approfondimento D");
  });

  prova(`[${lingua}] varco_permessi: etichette nei loro riquadri, nel viewBox, senza sovrapposizioni, >= 14 unita'`, () => {
    const VB = GEO.vb;
    const varianti = [st({}), st({ soggetto: "generale", solo_interno: true, zona_risorsa: "altro" }), st({ soggetto: "esterno", azione: "contact:update" })];
    for (const vista of ["varco", "corridoi"]) for (const s of varianti) {
      const et = etichetteScena(sc, kit, vista, s);
      const box = et.map((e) => ({ e, r: riquadroEtichetta(e, kit) }));
      for (const { e, r } of box) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, `${e.id}: ${e.px}`);
        assert.ok(r.x0 >= 0 && r.x1 <= VB.w && r.y0 >= 0 && r.y1 <= VB.h, `${vista}/${e.id}: fuori scena «${e.testo}»`);
        if (e.riquadro) assert.ok(r.x0 >= e.riquadro.x0 - 0.5 && r.x1 <= e.riquadro.x1 + 0.5 && r.y0 >= e.riquadro.y0 - 2 && r.y1 <= e.riquadro.y1 + 2, `${vista}/${e.id}: «${e.testo}» esce dal riquadro (${Math.round(r.x1)} > ${e.riquadro.x1})`);
      }
      for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
        const a = box[i].r, b = box[j].r;
        if (box[i].e.id === "varco" && box[j].e.id === "varco_assente") continue; // alternative: mai insieme
        const sovrapposti = a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
        assert.ok(!sovrapposti, `${vista}: «${box[i].e.testo}» e «${box[j].e.testo}» si sovrappongono`);
      }
    }
    // la zona delle note (2 righe) non copre etichette fisse della vista varco
    const n = GEO.nota;
    const zona = { x0: n.x, x1: n.x + n.max + 16, y0: n.y - 18, y1: n.y - 18 + 2 * 14 * kit.TIPO.interlinea + 10 };
    assert.ok(zona.y1 <= GEO.registro.y && zona.x1 <= VB.w, "la nota esce dalla sua zona");
    for (const e of etichetteScena(sc, kit, "varco", st({}))) {
      const r = riquadroEtichetta(e, kit);
      assert.ok(!(r.x0 < zona.x1 && zona.x0 < r.x1 && r.y0 < zona.y1 && zona.y0 < r.y1), `la nota coprirebbe «${e.testo}»`);
    }
    for (const t of Object.values(sc.testi).filter((x) => typeof x === "string" && x.length < 40)) assert.ok(kit.aCapoPx(t, 14, n.max, { grassetto: true }).length <= 2, `nota troppo lunga: ${t}`);
  });

  prova(`[${lingua}] varco_permessi: tracciati nel viewBox e testo >= 13 px reali nelle zone della colonna 2`, () => {
    const VB = GEO.vb;
    const dentro = (segs) => { const tr = kit.tracciato(segs); for (let k = 0; k <= 30; k++) { const p = tr.punto(k / 30); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= 0 && p.y <= VB.h); } };
    for (const c of ["interfaccia", "diretta"]) { const t = tracciatiVarco(c); dentro(t.andata); dentro(t.dopo); }
    for (const i of sc.ingressi) dentro(tracciatoCorsia(sc, i.id));
    for (const a of sc.azioni) { const r = riquadroAzione(sc, a); assert.ok(r.x + r.w <= GEO.tessera.x + GEO.tessera.w && r.y + r.h <= GEO.tessera.y + GEO.tessera.h, a); }
    // LOTTO 1: il nome dell'utente usato sta dentro il riquadro dell'agente (al massimo due righe, nessuna piu' larga del riquadro)
    for (const i of sc.ingressi) {
      const rf = righeFirma(kit, i.a_nome);
      assert.ok(rf.length <= 2 && rf.join("") === i.a_nome.replace(/ /g, "") || rf.join(" ") === i.a_nome, `${i.a_nome}: ${rf.join(" | ")}`);
      for (const r of rf) assert.ok(kit.larghezzaStimata(r, 14) <= GEO.agente.w - 20, `«${r}» esce dal riquadro dell'agente`);
      assert.ok(GEO.agente.y + 160 + (rf.length - 1) * 18 + 8 <= GEO.agente.y + GEO.agente.h, i.a_nome);
    }
    // zone misurate (1280x800 meno la barra, 1600x900, 1920x1080) (la piu' stretta misurata e' 611 px)
    for (const [w, hz] of [[611, 384], [804, 600], [788, 780]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VB) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });
}
