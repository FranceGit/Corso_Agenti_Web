// Prove della lezione PO3.3 "Il varco dei permessi" (logica pura e geometria, entrambe le lingue).
import { valuta, eseguiCompito, azioniIngresso, plurale, etichetteScena, riquadroEtichetta, tracciatiVarco, tracciatoCorsia, riquadroAzione, GEO } from "../../webapp/animazioni/varco_permessi.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "varco_permessi: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("varco_permessi.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const tutti = L.segmenti.map((x) => x.stato_animazione);

  prova(`[${lingua}] varco_permessi: passi validi, stesse chiavi, riassunto in 3 frasi, prova senza risultato, esercizio 9 citato`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      valuta(sc, seg.stato_animazione);
      eseguiCompito(sc, seg.stato_animazione);
      if (seg.id !== "riassunto") {
        assert.ok(seg.prova, `${seg.id}: manca la prova`);
        assert.match(seg.prova, lingua === "it" ? /finestra|Accendi|Scegli|Esegui/ : /window|Turn|Choose|Run/);
        // regola VALUTA-L2: il «Prova tu» non dice l'esito (niente parole d'esito)
        for (const v of [sc.testi.breve_negata, sc.testi.breve_consentita, sc.testi.breve_scavalcata]) assert.ok(!seg.prova.toLowerCase().includes(v.toLowerCase()), `${seg.id}: la prova anticipa «${v}»`);
      }
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const tutto = JSON.stringify(L.segmenti) + sc.etichette.esercizio;
    assert.ok(tutto.includes(lingua === "it" ? "esercizio 9" : "exercise 9"));
    // ogni passo dichiara solo comandi che esistono e almeno uno della sua vista
    // e al massimo 3 gruppi in finestra 3: con di piu' (o con il profilo a 8 caselle sempre aperto) a 1600x900 il pulsante
    // fisso in fondo («Manda la richiesta», «Esegui il compito») copriva gli ultimi comandi (misurato su Chrome il 22/11/2026)
    for (const seg of L.segmenti) assert.ok(seg.stato_animazione.comandi.length >= 1 && seg.stato_animazione.comandi.length <= 3, `${seg.id}: ${seg.stato_animazione.comandi.length} gruppi di comandi`);
  });

  prova(`[${lingua}] varco_permessi: le regole del blueprint decidono nell'ordine e la prima che nega si accende`, () => {
    assert.equal(valuta(sc, st({})).tipo, "consentita");
    const del = valuta(sc, st({ azione: "contact:delete" }));
    assert.equal(del.tipo, "negata");
    assert.equal(del.decisiva, "concessa");
    assert.deepEqual(del.regole.map((r) => r.esito), ["no", "salta", "salta"]);
    assert.equal(valuta(sc, st({ soggetto: "admin", azione: "contact:delete" })).tipo, "consentita", "stessa azione, attributi diversi");
    assert.equal(valuta(sc, st({ soggetto: "admin", internal_only: true })).tipo, "consentita", "admin e' interno");
    const est = valuta(sc, st({ soggetto: "broker", internal_only: true }));
    assert.equal(est.decisiva, "internal_only");
    assert.equal(valuta(sc, st({ soggetto: "broker", broker_risorsa: "altro" })).decisiva, "perimetro_broker");
    assert.equal(valuta(sc, st({ soggetto: "broker" })).tipo, "consentita");
    // controllo solo nel frontend: l'interfaccia nasconde, la chiamata diretta scavalca
    const fi = valuta(sc, st({ soggetto: "broker", broker_risorsa: "altro", controllo: "frontend", canale: "interfaccia" }));
    assert.equal(fi.tipo, "nascosta");
    assert.equal(fi.audit, null, "senza chiamata al server non c'e' riga di audit");
    const fd = valuta(sc, st({ soggetto: "broker", broker_risorsa: "altro", controllo: "frontend", canale: "diretta" }));
    assert.equal(fd.tipo, "scavalcata");
    assert.equal(fd.classe, "male");
    assert.equal(valuta(sc, st({ soggetto: "broker", broker_risorsa: "altro", controllo: "server", canale: "diretta" })).tipo, "negata");
    for (const s of tutti) for (const t of [valuta(sc, s).testo, valuta(sc, s).nota]) assert.ok(t && !/\{\w+\}/.test(t), t);
  });

  prova(`[${lingua}] varco_permessi: identita' e minimo privilegio (contatore delle azioni mai usate, firma del registro)`, () => {
    const persona = eseguiCompito(sc, st({ ingresso: "persona" }));
    const admin = eseguiCompito(sc, st({ ingresso: "admin" }));
    const propria = eseguiCompito(sc, st({ ingresso: "propria" }));
    assert.ok(persona.maiUsate.length > 0 && admin.maiUsate.length > persona.maiUsate.length, "admin concede piu' superficie di una persona");
    assert.equal(propria.maiUsate.length, 0);
    assert.equal(propria.testo, sc.testi.compito_minimo);
    assert.equal(propria.firma, sc.soggetti.find((x) => x.id === "agente").firma, "con l'identita' propria firma l'agente");
    assert.ok(persona.prestata && admin.prestata && !propria.prestata);
    assert.deepEqual([...new Set(sc.compito.map((p) => p.azione))].sort(), [...base.profilo].sort(), "il profilo minimo e' esattamente cio' che il compito usa");
    // allineato all'esercizio 9 (AZIONI_NECESSARIE di esercizi/catalogo/e09_crm_enterprise.py): tre azioni, timeline compresa
    assert.deepEqual([...base.profilo].sort(), ["activity:create", "contact:read", "timeline:read"]);
    const stretto = eseguiCompito(sc, st({ ingresso: "propria", profilo: ["contact:read", "timeline:read"] }));
    assert.equal(stretto.bloccato, "activity:create");
    assert.equal(stretto.classe, "male");
    assert.equal(eseguiCompito(sc, st({ ingresso: "propria", profilo: ["contact:read", "activity:create"] })).bloccato, "timeline:read", "due azioni non bastano");
    assert.equal(azioniIngresso(sc, st({ ingresso: "admin" })).length, sc.azioni.length);
    // plurali: «1 mai usata», mai «1 mai usate»
    assert.equal(plurale(sc.testi, "mai_usate", 1), sc.testi.mai_usate_1);
    assert.ok(!plurale(sc.testi, "mai_usate", 2).includes("{"));
    const uno = eseguiCompito(sc, st({ ingresso: "propria", profilo: ["contact:read", "contact:update", "activity:create", "timeline:read"] }));
    assert.deepEqual(uno.maiUsate, ["contact:update"]);
    assert.equal(uno.testo, kit.riempi(sc.testi.compito_ok_mai_1, { ingresso: sc.ingressi[2].nome, usate: 3, concesse: 4 }));
  });

  prova(`[${lingua}] varco_permessi: etichette nei loro riquadri, nel viewBox, senza sovrapposizioni, >= 14 unita'`, () => {
    const VB = GEO.vb;
    const varianti = [st({}), st({ soggetto: "admin", internal_only: true, broker_risorsa: "altro" }), st({ soggetto: "broker", azione: "contact:update" })];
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
    // zone misurate (1280x800 meno la barra, 1600x900, 1920x1080) (la piu' stretta misurata e' 611 px)
    for (const [w, hz] of [[611, 384], [804, 600], [788, 780]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VB) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });
}
