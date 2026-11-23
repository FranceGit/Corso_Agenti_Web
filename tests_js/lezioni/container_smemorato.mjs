// Prove della lezione PO1.2 "Il container che dimentica" (Officina O1): logica pura e geometria, entrambe le lingue.
import { inizio, applicaAzione, notaDopo, simula, leadVisti, attaccato, volumeLs, esitoAzione, yamlVolume, connessioni, righePorte, avvio, plurale, geometriaEtichette, riquadroEtichetta, riquadroVolume, volumiVisibili, pallinoStrato, viaggioLead, tubo, carteStriscia, viaggioRete, xTempo, VB, G } from "../../webapp/animazioni/container_smemorato.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  // PILOTA (23/11/2026): il «Prova tu» e' in tre parti (dove, fai, guarda); le prove leggono il testo unito
  const testoProva = (s) => (s && s.prova_tu ? [s.prova_tu.dove, ...s.prova_tu.fai, s.prova_tu.guarda].join(" ") : "");
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "container_smemorato: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("container_smemorato.json"), lingua);
  const sc = L.scenario;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const segnaposto = /\{\w+\}|undefined|NaN|null/;
  const GRUPPI = ["montaggio", "azioni", "porte", "avvio_compose"];
  const TRE = ["post", "post", "post"];

  prova(`[${lingua}] container_smemorato: segmenti validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.ok(s.stato_animazione.comandi.length && s.stato_animazione.comandi.every((g) => GRUPPI.includes(g)), s.id);
      simula(sc, s.stato_animazione.montaggio, s.stato_animazione.azioni);
      if (s.id !== "riassunto") assert.ok(testoProva(s), `${s.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
  });

  prova(`[${lingua}] container_smemorato: parole <= 500, finestre citate per numero, il «Prova tu» non dice i conteggi`, () => {
    const parole = L.segmenti.flatMap((s) => [...s.narrazione, testoProva(s) || ""]).join(" ").split(/\s+/).filter(Boolean).length;
    assert.ok(parole <= 500, `${parole} parole`);
    for (const s of L.segmenti.filter((x) => testoProva(x))) assert.match(testoProva(s), /(finestra|window) [1-4]/, s.id);
    assert.ok(!/\b0\b|restano|vuot|empty|stay/.test(testoProva(seg("smemorato"))), "smemorato: la prova non anticipa che cosa resta");
    assert.ok(!/orfan|orphan/.test(testoProva(seg("volume"))));
    assert.ok(!/\b8 ?s\b|\b2 ?s\b/.test(testoProva(seg("salute"))));
  });

  prova(`[${lingua}] container_smemorato: dove vivono i lead (strato, anonimo, nominato, down -v)`, () => {
    let d = simula(sc, "nessuno", TRE);
    assert.equal(leadVisti(d), 3);
    assert.equal(leadVisti(applicaAzione(sc, d, "restart").d), 3, "restart: stesso container");
    const giu = applicaAzione(sc, d, "down_up");
    assert.equal(leadVisti(giu.d), 0, "down + up senza volume: si perde tutto");
    assert.equal(giu.ev.persi, 3);
    d = simula(sc, "anonimo", TRE);
    const an = applicaAzione(sc, d, "down_up");
    assert.equal(leadVisti(an.d), 0, "volume anonimo: il nuovo container ne riceve uno vuoto");
    assert.equal(an.d.volumi.filter((v) => !v.attaccato).length, 1, "il vecchio resta orfano");
    assert.equal(an.d.volumi.find((v) => !v.attaccato).lead, 3, "i lead restano nell'orfano");
    assert.ok(an.ev.orfano);
    d = simula(sc, "nominato", TRE);
    const nom = applicaAzione(sc, d, "down_up");
    assert.equal(leadVisti(nom.d), 3, "volume nominato: sopravvive");
    assert.equal(nom.d.volumi.length, 1);
    const v = applicaAzione(sc, d, "down_v_up");
    assert.equal(leadVisti(v.d), 0, "down -v cancella anche il nominato");
    assert.equal(v.ev.cancellato, sc.parametri.volume_nominato);
    assert.equal(attaccato(v.d).id, sc.parametri.volume_nominato, "up lo ricrea vuoto");
    // il nome completo del volume nominato porta il prefisso del progetto
    assert.ok(volumeLs(sc, d)[0].testo.includes(`${sc.parametri.progetto}_${sc.parametri.volume_nominato}`));
    assert.ok(yamlVolume(sc, "nominato").some((r) => r.includes(`${sc.parametri.volume_nominato}:/app/dati`)));
    assert.ok(yamlVolume(sc, "anonimo").some((r) => r.trim() === "- /app/dati"));
  });

  prova(`[${lingua}] container_smemorato: esiti completi, plurali corretti`, () => {
    for (const m of ["nessuno", "anonimo", "nominato"]) for (const a of ["post", "restart", "down_up", "down_v_up"]) for (const n of [0, 1, 3]) {
      const d = simula(sc, m, Array(n).fill("post"));
      const r = applicaAzione(sc, d, a);
      const t = esitoAzione(sc, r.d, r.ev);
      assert.ok(t && !segnaposto.test(t), t);
      if (leadVisti(r.d) === 1) assert.ok(t.includes(plurale(sc.testi, "n_lead", 1)));
    }
    assert.equal(plurale(sc.testi, "n_lead", 1), "1 lead");
    assert.ok(!plurale(sc.testi, "esito_rete_aperta", 1).startsWith("1 servizi "));
    for (const k of Object.keys(sc.testi)) if (k.endsWith("_1")) assert.ok(sc.testi[k.slice(0, -2)], `${k} senza plurale`);
  });

  prova(`[${lingua}] container_smemorato: porte (0.0.0.0, 127.0.0.1, db per nome)`, () => {
    const id = (p, d) => Object.fromEntries(connessioni(sc, p, d).map((c) => [c.id, c.arriva]));
    assert.deepEqual(id("tutte", "nessuna"), { browser_crm: true, altro_crm: true, crm_db: true, altro_db: false });
    assert.deepEqual(id("locale", "nessuna"), { browser_crm: true, altro_crm: false, crm_db: true, altro_db: false });
    assert.equal(id("locale", "aperta").altro_db, true);
    assert.equal(righePorte(sc, "locale", "nessuna").crm, "127.0.0.1:8000:8000");
    assert.equal(righePorte(sc, "tutte", "nessuna").db, null);
    for (const c of connessioni(sc, "tutte", "aperta").concat(connessioni(sc, "locale", "nessuna"))) assert.ok(sc.testi[`conn_${c.id}_${c.arriva ? "si" : "no"}`], c.id);
  });

  prova(`[${lingua}] container_smemorato: avvio con e senza healthcheck`, () => {
    const no = avvio(sc, "nessuna");
    assert.equal(no.collegato, false);
    assert.ok(no.partenza < no.db_pronto);
    const si = avvio(sc, "salute");
    assert.equal(si.collegato, true);
    assert.ok(si.partenza >= si.db_pronto);
    assert.ok(si.controlli.some((c) => !c.pronto) && si.controlli.at(-1).pronto);
    assert.ok(sc.yaml_avvio.salute.some((r) => r.includes("service_healthy")) && sc.yaml_avvio.salute.some((r) => r.includes("pg_isready")));
    const narr = seg("salute").narrazione.join(" ");
    assert.ok(narr.includes(String(sc.avvio.intervallo_s)), "la narrazione cita l'intervallo dello scenario");
  });

  prova(`[${lingua}] container_smemorato: la scena regge le zone misurate con testo >= 13 px reali`, () => {
    for (const [w, h] of [[560, 480], [611, 424], [804, 602], [788, 782]]) assert.ok(kit.pxReali(15, { w, h }, VB) >= 13, `${w}x${h}`);
  });

  const stati = [];
  for (const porta of ["tutte", "locale"]) for (const porta_db of ["nessuna", "aperta"]) stati.push({ porta, porta_db });
  for (const vista of ["volume", "rete", "avvio"]) prova(`[${lingua}] container_smemorato (${vista}): testo >= 15 unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    for (const st of vista === "rete" ? stati : [stati[0]]) {
      const et = geometriaEtichette(sc, kit, vista, st);
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= 15, `«${e.testo}» a ${e.px}`);
        assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori dalla scena`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        const a = riq[i].b, d = riq[j].b;
        assert.ok(!(a.x0 < d.x1 && d.x0 < a.x1 && a.y0 < d.y1 && d.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
      if (vista === "rete") {
        // le etichette delle porte non entrano nel browser ne' nella rete
        for (const e of et.filter((x) => x.id.startsWith("porta_"))) {
          const b = riquadroEtichetta(e, kit);
          assert.ok(b.x1 <= G.retep.x && b.x0 >= G.host.x + 4, e.testo);
          assert.ok(!(b.x0 < G.browser.x + G.browser.w && b.y0 < G.browser.y + G.browser.h && b.y1 > G.browser.y), `${e.testo} tocca il browser`);
        }
      }
      if (vista === "avvio") for (const k of ["corsia_db", "corsia_crm"]) assert.ok(riquadroEtichetta(et.find((x) => x.id === k), kit).x1 <= G.asse.x0 - 4, k);
    }
  });

  prova(`[${lingua}] container_smemorato: note, striscia, pallini, volumi e viaggi restano al loro posto`, () => {
    for (const t of [sc.testi.nota_restano, kit.riempi(sc.testi.nota_persi, { lead: plurale(sc.testi, "n_lead", 12) })]) assert.ok(kit.aCapoPx(t, 15, G.nota.max, { grassetto: true }).length <= 2, t);
    assert.ok(G.nota.x >= G.ctr.x + G.ctr.w + 8 && G.nota.x + G.nota.max + 16 <= VB.w, "la nota sta a destra del container");
    for (const t of [sc.testi.nota_aperta, sc.testi.nota_solo_tu]) assert.ok(kit.aCapoPx(t, 15, G.nota_rete.max, { grassetto: true }).length <= 2, t);
    assert.ok(G.nota_rete.x + G.nota_rete.max + 16 <= G.retep.x, "la nota della rete non entra nella rete");
    for (const t of [kit.riempi(sc.testi.nota_collegato, { t: 12 }), kit.riempi(sc.testi.nota_fermo, { t: 12, pronto: 12 })]) assert.ok(kit.aCapoPx(t, 15, G.nota_avvio.max, { grassetto: true }).length <= 2, t);
    const tante = ["post", "restart", "down_up", "down_v_up", "down_up", "post", "down_v_up", "restart"];
    for (const k of carteStriscia(sc, kit, tante)) assert.ok(k.x + k.w <= G.striscia.max_x, "carta fuori dalla striscia");
    assert.equal(carteStriscia(sc, kit, tante).at(-1).indice, tante.length - 1, "l'ultima carta si vede sempre");
    assert.ok(pallinoStrato(sc.parametri.lead_visibili - 1).x + 9 <= G.strato.x + G.strato.w);
    assert.ok(riquadroVolume(G.vol.max - 1).x + G.vol.w <= G.disco.x + G.disco.w);
    let d = inizio(sc, "anonimo");
    for (let k = 0; k < 6; k++) d = applicaAzione(sc, d, "down_up").d;
    assert.ok(volumiVisibili(d).length <= G.vol.max && volumiVisibili(d).some((v) => v.attaccato), "il volume attaccato si vede sempre");
    const tutti = [viaggioLead(null, 0), viaggioLead(null, sc.parametri.lead_visibili - 1)];
    for (let i = 0; i < G.vol.max; i++) tutti.push(viaggioLead(i, 0));
    for (const p of ["tutte", "locale"]) for (const pd of ["nessuna", "aperta"]) for (const c of connessioni(sc, p, pd)) tutti.push(viaggioRete(c).segmenti);
    for (const segm of tutti) for (const s of segm) { const tr = kit.tracciato([s]); for (let f = 0; f <= 20; f++) { const q = tr.punto(f / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= VB.h, JSON.stringify(q)); } }
    for (let i = 0; i < G.vol.max; i++) assert.match(tubo(i), /^M[\d.]+,[\d.]+ C/);
    assert.ok(xTempo(sc, sc.avvio.fine_s) <= VB.w - 8 && xTempo(sc, 0) >= G.asse.x0);
  });

  prova(`[${lingua}] container_smemorato: l'etichetta dopo un comando segue i lead visti prima e dopo (A5 di France)`, () => {
    // per ogni montaggio, dopo tre POST: down + up -d, down -v + up -d, restart
    for (const montaggio of ["nessuno", "anonimo", "nominato"]) {
      for (const azione of ["down_up", "down_v_up", "restart"]) {
        const d0 = simula(sc, montaggio, TRE);
        const { d } = applicaAzione(sc, d0, azione);
        const prima = leadVisti(d0), dopo = leadVisti(d);
        const n = notaDopo(prima, dopo, azione);
        if (dopo < prima) {
          assert.equal(n.chiave, "nota_persi", `${montaggio}/${azione}: lead calati, serve «Persi»`);
          assert.equal(n.persi, prima - dopo);
          assert.equal(n.classe, "errore");
        } else {
          assert.equal(dopo, prima, `${montaggio}/${azione}`);
          assert.equal(n.chiave, "nota_restano", `${montaggio}/${azione}: lead uguali`);
        }
      }
    }
    // i due casi delle schermate di France: senza volume e con volume anonimo, down + up -d perde i lead
    for (const montaggio of ["nessuno", "anonimo"]) {
      const d0 = simula(sc, montaggio, TRE);
      const n = notaDopo(leadVisti(d0), leadVisti(applicaAzione(sc, d0, "down_up").d), "down_up");
      assert.equal(n.chiave, "nota_persi", montaggio);
      assert.notEqual(n.chiave, "nota_restano");
    }
    // volume nominato: i lead restano davvero
    const dn = simula(sc, "nominato", TRE);
    assert.equal(notaDopo(leadVisti(dn), leadVisti(applicaAzione(sc, dn, "down_up").d), "down_up").chiave, "nota_restano");
    // una POST che aggiunge un lead non mostra etichette
    assert.equal(notaDopo(2, 3, "post"), null);
    assert.throws(() => notaDopo(1, 0, "boh"), /sconosciuta/);
    assert.ok(!segnaposto.test(kit.riempi(sc.testi.nota_persi, { lead: plurale(sc.testi, "n_lead", 3) })));
  });
}
