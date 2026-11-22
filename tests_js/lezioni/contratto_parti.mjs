// Prove della lezione PO3.2 "Il contratto fra le parti" (logica pura e geometria, entrambe le lingue).
import { corpo, valida, viaggio, esitoCompito, punteggio, plurale, tracciatoBusta, frazioneParte, riquadroZona, riquadroRuolo, freccia, etichetteScena, riquadroEtichetta, GEO } from "../../webapp/animazioni/contratto_parti.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "contratto_parti: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("contratto_parti.json"), lingua);
  const sc = L.scenario;
  const T = sc.testi;
  const base = L.segmenti[0].stato_animazione;
  const st = (d) => ({ ...base, ...d, richiesta: { ...base.richiesta, ...((d && d.richiesta) || {}) } });

  prova(`[${lingua}] contratto_parti: passi validi, riassunto in 3 frasi, prove con le finestre e senza esito, esercizio 9`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      viaggio(sc, seg.stato_animazione);
      if (seg.id === "riassunto") continue;
      for (const k of ["ferma_modulo", "ferma_api", "salvata", "salvata_rotta", "breve_fuori", "breve_posto"]) assert.ok(!seg.prova.toLowerCase().includes(T[k].toLowerCase()), `${seg.id}: la prova anticipa «${T[k]}»`);
    }
    // VALUTA-L2 PO3.2-2: la prova del primo passo rimette l'email valida prima di aggiungere notes
    assert.match(L.segmenti[0].prova, lingua === "it" ? /rimettila valida/ : /valid again/);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok((JSON.stringify(L.segmenti) + sc.etichette.esercizio).includes(lingua === "it" ? "esercizio 9" : "exercise 9"));
  });

  prova(`[${lingua}] contratto_parti: lo schema vero ferma la richiesta dove deve (required, format, maxLength, pattern, additionalProperties)`, () => {
    const ok = viaggio(sc, st({}));
    assert.equal(ok.tipo, "salvata");
    assert.deepEqual(valida(sc.schema_richiesta, corpo(sc, st({})), T), []);
    const email = viaggio(sc, st({ richiesta: { email: "malformata" } }));
    assert.equal(email.tipo, "respinta_modulo");
    assert.deepEqual(email.campi, ["email"]);
    const notes = viaggio(sc, st({ richiesta: { extra: "notes" } }));
    assert.equal(notes.fermata, "modulo");
    assert.equal(notes.errori[0].regola, "additional");
    assert.equal(viaggio(sc, st({ richiesta: { fullName: "troppo_lungo" } })).errori[0].regola, "maxLength");
    assert.equal(viaggio(sc, st({ richiesta: { phone: "malformato" } })).errori[0].regola, "pattern");
    assert.equal(viaggio(sc, st({ richiesta: { brokerId: "assente" } })).errori[0].regola, "required");
    assert.equal(viaggio(sc, st({ richiesta: { email: "malformata" }, canale: "diretta" })).tipo, "respinta_api", "il server valida sempre");
    // la copia a mano lascia passare cio' che lo schema vieta: due verita'
    const deriva = viaggio(sc, st({ richiesta: { extra: "notes" }, canale: "diretta", copia_a_mano: true }));
    assert.equal(deriva.tipo, "fuori_contratto");
    assert.ok(deriva.testo.includes(lingua === "it" ? "due verità" : "two truths"));
    const idc = viaggio(sc, st({ richiesta: { extra: "id" }, canale: "diretta", copia_a_mano: true }));
    assert.equal(idc.risorsa.id, sc.extra.find((x) => x.id === "id").valore);
    const mask = viaggio(sc, st({ broker_inattivo: true }));
    assert.equal(mask.risorsa.email, null);
    assert.equal(mask.risorsa.id, sc.id_server);
  });

  prova(`[${lingua}] contratto_parti: plurali corretti («1 violazione», mai «1 violazioni»)`, () => {
    const una = viaggio(sc, st({ richiesta: { email: "malformata" } }));
    assert.equal(una.errori.length, 1);
    assert.equal(una.testo, T.esito_respinta_modulo_1);
    assert.ok(!/\b1 violazioni\b|\b1 violations\b/.test(una.testo));
    const due = viaggio(sc, st({ richiesta: { email: "malformata", phone: "malformato" } }));
    assert.equal(due.errori.length, 2);
    assert.ok(due.testo.includes("2"));
    assert.equal(plurale(T, "punteggio", 1, { tot: 7 }), kit.riempi(T.punteggio_1, { tot: 7 }));
  });

  prova(`[${lingua}] contratto_parti: squadra, sette compiti contati su 7 e tutti raggiungibili`, () => {
    assert.equal(sc.compiti.length, 7);
    const giuste = {};
    sc.compiti.forEach((c) => { giuste[c.id] = c.proprietario || sc.sposta.id; });
    const p = punteggio(sc, giuste);
    assert.equal(p.giuste, 7);
    assert.equal(p.totale, 7);
    assert.ok(p.testo.includes("7"));
    assert.equal(esitoCompito(sc, "c_difetto", "code-reviewer", 6).esito, "fuori");
    assert.equal(esitoCompito(sc, "c_termine", "architect", 7).esito, "posto");
    assert.equal(esitoCompito(sc, "c_termine", sc.sposta.id, 7).esito, "ok");
    assert.equal(esitoCompito(sc, "c_schema", sc.sposta.id, 1).esito, "fuori");
    for (const c of sc.compiti) for (const r of [...sc.ruoli.map((x) => x.id), sc.sposta.id]) assert.ok(!/\{\w+\}/.test(esitoCompito(sc, c.id, r, 1).testo));
    assert.equal(punteggio(sc, {}).giuste, 0);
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
    for (const t of [`email: ${T.mascherato}`, `phone: ${T.mascherato}`, kit.riempi(T.id_dal_server, { id: "3f2b8c1e" }), kit.riempi(T.id_dal_client, { id: "11111111" }), kit.riempi(T.campo_fuori_salvato, { campi: "notes" })]) assert.ok(kit.larghezzaStimata(t, 14, { grassetto: true }) <= GEO.risorsa.w - 16, `risorsa: «${t}» troppo largo`);
    for (const k of Object.keys(T).filter((x) => x.startsWith("err_") || x.startsWith("nota_"))) {
      const t = T[k].replace(/\{\w+\}/g, "fullName");
      assert.ok(kit.aCapoPx(kit.riempi(T.altre, { testo: t, n: 3 }), 14, GEO.banda.w - 44, { grassetto: true }).length <= 2 || k.startsWith("nota_risorsa"), `banda: «${k}» oltre 2 righe`);
    }
    for (const [w, hz] of [[611, 384], [804, 600], [788, 780]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VB) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });
}
