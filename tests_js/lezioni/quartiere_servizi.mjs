// Prove della lezione PO1.4 "Il quartiere dei servizi" (Officina O1): logica pura e geometria, entrambe le lingue.
import { connessioneDb, provaReti, viaggioChiave, righeLog, plurale, geometriaEtichette, riquadroEtichetta, percorsiPerNome, percorsiReti, percorsiChiave, riquadroServizioLog, VB, G } from "../../webapp/animazioni/quartiere_servizi.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  // PILOTA (23/11/2026): il «Prova tu» e' in tre parti (dove, fai, guarda); le prove leggono il testo unito
  const testoProva = (s) => (s && s.prova_tu ? [s.prova_tu.dove, ...s.prova_tu.fai, s.prova_tu.guarda].join(" ") : "");
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "quartiere_servizi: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("quartiere_servizi.json"), lingua);
  const sc = L.scenario;
  const segnaposto = /\{\w+\}|undefined|NaN|null/;
  const GRUPPI = ["connessione", "reti", "chiave", "log"];
  const MODI = ["scritta", "predefinita", "obbligatoria", "segreto"];

  prova(`[${lingua}] quartiere_servizi: segmenti validi, stesse chiavi, comandi del passo, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const s of L.segmenti) {
      const st = s.stato_animazione;
      assert.equal(Object.keys(st).sort().join(), chiavi, s.id);
      assert.ok(st.comandi.length && st.comandi.every((g) => GRUPPI.includes(g)), s.id);
      connessioneDb(sc, st.host_db); provaReti(sc, st.db_rete, st.interna); viaggioChiave(sc, st.modo, st.fonte); righeLog(sc, st.log_crm);
      if (s.id !== "riassunto") assert.ok(testoProva(s), `${s.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
  });

  prova(`[${lingua}] quartiere_servizi: parole <= 500, finestre citate per numero, il «Prova tu» non dice l'esito`, () => {
    const parole = L.segmenti.flatMap((s) => [...s.narrazione, testoProva(s) || ""]).join(" ").split(/\s+/).filter(Boolean).length;
    assert.ok(parole <= 500, `${parole} parole`);
    for (const s of L.segmenti.filter((x) => testoProva(x))) {
      assert.match(testoProva(s), /(finestra|window) [1-4]/, s.id);
      assert.ok(!/rifiut|refused|respint|arriva |stops|si ferma|vuot|empty/.test(testoProva(s)), `${s.id}: il «Prova tu» anticipa un risultato`);
    }
  });

  prova(`[${lingua}] quartiere_servizi: per nome, porta del container, localhost`, () => {
    assert.equal(connessioneDb(sc, "db").esito, "ok");
    assert.equal(connessioneDb(sc, "localhost").esito, "se_stesso");
    assert.equal(connessioneDb(sc, "localhost").dns, false);
    assert.equal(connessioneDb(sc, "porta_host").esito, "porta_sbagliata");
    assert.ok(sc.connessione.db.indirizzo.endsWith(":5432") && sc.connessione.porta_host.indirizzo.endsWith(":15432"));
    assert.ok(sc.connessione.yaml.some((r) => r.includes("127.0.0.1:15432:5432")), "la porta 15432 è quella pubblicata nel compose");
  });

  prova(`[${lingua}] quartiere_servizi: reti separate e internal`, () => {
    const id = (r, i) => Object.fromEntries(provaReti(sc, r, i).map((c) => [c.id, c.arriva]));
    assert.deepEqual(id("dati", true), { mailer_db: false, db_fuori: false, crm_db: true });
    assert.deepEqual(id("dati", false), { mailer_db: false, db_fuori: true, crm_db: true });
    assert.deepEqual(id("fronte", true), { mailer_db: true, db_fuori: true, crm_db: true }, "su fronte internal non protegge il db");
    assert.ok(sc.reti.yaml_reti.true.some((r) => r.includes("internal: true")));
    for (const r of ["dati", "fronte"]) for (const i of [true, false]) for (const c of provaReti(sc, r, i)) assert.ok(sc.testi[`rete_${c.id}_${c.arriva ? "si" : "no"}`], c.id);
  });

  prova(`[${lingua}] quartiere_servizi: la chiave (scritta, :-, :?, secrets:)`, () => {
    assert.equal(viaggioChiave(sc, "scritta", true).repo, true);
    assert.equal(viaggioChiave(sc, "predefinita", false).env, "vuota");
    assert.equal(viaggioChiave(sc, "predefinita", false).parte, true, ":- non ferma compose");
    assert.equal(viaggioChiave(sc, "obbligatoria", false).parte, false, ":? ferma compose");
    assert.equal(viaggioChiave(sc, "obbligatoria", true).env, "piena");
    const seg = viaggioChiave(sc, "segreto", true);
    assert.ok(seg.segreto && seg.env === "assente", "secrets: un file, non una variabile");
    for (const m of MODI) for (const f of [true, false]) {
      const r = viaggioChiave(sc, m, f);
      for (const k of [`nota_${r.esito}`, `esito_${r.esito}`, `terminale_${r.esito}`]) assert.ok(sc.testi[k] && !segnaposto.test(sc.testi[k]), k);
    }
    assert.ok(sc.chiave.yaml.obbligatoria.some((r) => r.includes(":?")) && sc.chiave.yaml.predefinita.some((r) => r.includes(":-}")));
    assert.ok(sc.chiave.yaml.segreto.some((r) => r.includes("file:")));
  });

  prova(`[${lingua}] quartiere_servizi: log su stdout o in un file`, () => {
    const out = righeLog(sc, "stdout");
    assert.ok(out.every((r) => r.dove === "terminale"));
    const file = righeLog(sc, "file");
    assert.ok(file.filter((r) => r.servizio === "crm").every((r) => r.dove === "file"));
    assert.ok(file.filter((r) => r.servizio !== "crm").every((r) => r.dove === "terminale"));
    assert.ok(sc.log.righe.some((r) => r.servizio === "crm" && r.livello === "errore"), "c'è un errore del CRM da perdere");
    assert.equal(plurale(sc.testi, "n_righe", 1), lingua === "it" ? "1 riga" : "1 line");
    assert.ok(!plurale(sc.testi, "esito_reti_aperte", 1).startsWith("1 richieste"));
    for (const k of Object.keys(sc.testi)) if (k.endsWith("_1")) assert.ok(sc.testi[k.slice(0, -2)], `${k} senza plurale`);
  });

  prova(`[${lingua}] quartiere_servizi: la scena regge le zone misurate con testo >= 13 px reali`, () => {
    for (const [w, h] of [[560, 480], [611, 424], [804, 602], [788, 782]]) assert.ok(kit.pxReali(15, { w, h }, VB) >= 13, `${w}x${h}`);
  });

  for (const vista of ["per_nome", "reti", "chiave", "log"]) prova(`[${lingua}] quartiere_servizi (${vista}): testo >= 15 unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit, vista, {});
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= 15, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori dalla scena`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], d = riq[j];
      if (a.e.alternativa && a.e.alternativa === d.e.alternativa) continue; // testi alternativi nello stesso posto
      if (a.e.alternativa && d.e.alternativa && a.e.alternativa.startsWith("db_") && d.e.alternativa.startsWith("db_")) continue; // il db sta in una sola rete
      const x = a.b, y = d.b;
      assert.ok(!(x.x0 < y.x1 && y.x0 < x.x1 && x.y0 < y.y1 && y.y0 < x.y1), `«${a.e.testo}» tocca «${d.e.testo}»`);
    }
  });

  prova(`[${lingua}] quartiere_servizi: box, note e viaggi al loro posto`, () => {
    const P = G.pn;
    assert.ok(P.browser.y + P.browser.h < P.crm.y + P.crm.h / 2 - 12 - 15, "il browser non tocca l'etichetta della porta del crm");
    for (const k of ["nota_ok", "nota_se_stesso", "nota_porta_sbagliata"]) assert.ok(kit.aCapoPx(sc.testi[k], 15, P.nota.max, { grassetto: true }).length <= 2, sc.testi[k]);
    assert.ok(P.nota.x + P.nota.max + 16 <= P.rete.x - 9, "la nota non entra nella rete");
    for (const k of ["nota_reti_aperte", "nota_reti_chiuse"]) assert.ok(kit.aCapoPx(sc.testi[k], 15, G.rt.nota.max, { grassetto: true }).length <= 2, sc.testi[k]);
    assert.ok(G.rt.nota.x + G.rt.nota.max + 16 <= G.rt.db.dati.x && G.rt.nota.y - 19 > G.rt.crm.y + G.rt.crm.h, "la nota delle reti non tocca crm e db");
    for (const k of ["nota_nel_repo", "nota_variabile", "nota_vuota", "nota_fermo", "nota_segreto", "nota_fermo_segreto"]) assert.ok(kit.aCapoPx(sc.testi[k], 15, G.ch.nota.max, { grassetto: true }).length <= 2, sc.testi[k]);
    assert.ok(G.ch.nota.y - 19 > G.ch.compose.y + G.ch.compose.h && G.ch.nota.y + 30 < G.ch.repo.y, "la nota della chiave sta fra compose e repository");
    const t = G.lg.terminale;
    assert.ok(G.lg.riga0 + (G.lg.righe_max - 1) * G.lg.passo + 6 <= t.y + t.h, "le righe stanno nel terminale");
    assert.ok(riquadroServizioLog(2).x + riquadroServizioLog(2).w <= VB.w - 8);
    const tutti = [...Object.values(percorsiPerNome()), ...Object.values(percorsiChiave()), ...Object.values(percorsiReti("dati")), ...Object.values(percorsiReti("fronte"))];
    for (const segm of tutti) for (const s of segm) { const tr = kit.tracciato([s]); for (let f = 0; f <= 20; f++) { const q = tr.punto(f / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= VB.h, JSON.stringify(q)); } }
  });
}
