// Prove della lezione P3.4 "Scrivere l'email giusta (e spedirla in sicurezza)" riscritta con il kit (logica e geometria pure, IT ed EN).
import { componi, checklist, esito, daSistemare, testoProblemi, FORMATI, geometriaEtichette, riquadroEtichetta, limiti, segmentiInvio, yFrase, yCampo } from "../../webapp/animazioni/email_marca.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "email_marca: le prove richiedono il kit nel contesto");
  const grezza = leggi("email_marca.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const E = sc.etichette, T = sc.testi;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const st = (id, d = {}) => ({ ...seg(id).stato_animazione, ...d });
  const tutte = (v) => Object.fromEntries(sc.regole.map((r) => [r.id, v]));
  const VB = FORMATI.unico.vb;
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  // tutte le combinazioni delle 6 regole
  const combinazioni = [];
  for (let m = 0; m < 64; m++) combinazioni.push(Object.fromEntries(sc.regole.map((r, i) => [r.id, Boolean(m & (1 << i))])));

  prova(`[${lingua}] email_marca: una frase che entra o esce scivolando resta dentro la scena (V5 LOTTO 1, difetto visto su Chrome in P3.4)`, () => {
    const em = FORMATI.unico.email;
    assert.ok(Number.isFinite(em.uscita) && em.uscita > 0, "email.uscita mancante");
    assert.ok(em.x + em.w + em.uscita <= VB.w, `la frase in uscita arriva a ${em.x + em.w + em.uscita} su ${VB.w}`);
  });

  prova(`[${lingua}] email_marca: segmenti con stesse chiavi, «Prova tu» con le finestre, riassunto in 3 frasi, ≤ 500 parole`, () => {
    const chiavi = Object.keys(L.segmenti[0].stato_animazione).sort().join();
    for (const x of L.segmenti) {
      assert.equal(Object.keys(x.stato_animazione).sort().join(), chiavi, x.id);
      if (x.id !== "riassunto") assert.ok(x.prova && /(finestra|window) [1-4]/.test(x.prova), `${x.id}: «Prova tu» senza finestre`);
    }
    assert.deepEqual(L.segmenti.map((x) => x.id), ["frasi", "regole", "ipotesi", "prova", "lucchetto", "riassunto"]);
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const parole = L.segmenti.reduce((n, x) => n + x.narrazione.join(" ").split(/\s+/).length + (x.prova ? x.prova.split(/\s+/).length : 0), 0);
    assert.ok(parole <= 500, `${parole} parole`);
    for (const d of grezza.domande) assert.ok(L.segmenti.some((x) => x.id === d.segmento_aiuto), `domanda ${d.id}`);
  });

  prova(`[${lingua}] email_marca: stato iniziale coerente (bozza non inviata, nessuna decisione)`, () => {
    for (const x of L.segmenti) { assert.equal(x.stato_animazione.inviato, false); assert.equal(x.stato_animazione.decisione, "nessuna"); }
    assert.equal(esito(sc, st("prova")).codice, "bozza");
    assert.deepEqual(Object.values(st("frasi").regole), sc.regole.map(() => false));
  });

  prova(`[${lingua}] email_marca: le regole trasformano le frasi (statistica e sconto spariscono, ipotesi → domanda, arrivano firma e disiscrizione)`, () => {
    const senza = componi(sc, tutte(false)), con = componi(sc, tutte(true));
    assert.ok(senza.some((f) => f.stato === "non_supportata") && !con.some((f) => f.stato === "non_supportata"));
    assert.ok(senza.some((f) => f.id === "problema" && f.stato === "ipotesi") && con.some((f) => f.id === "problema" && f.stato === "domanda"));
    assert.ok(!senza.some((f) => f.stato === "disiscrizione") && con.some((f) => f.stato === "disiscrizione"));
    assert.ok(daSistemare(senza) >= 5 && daSistemare(con) === 0);
    const soloDati = componi(sc, { ...tutte(true), dati: false });
    assert.ok(soloDati.some((f) => f.stato === "ipotesi") && soloDati.some((f) => f.stato === "non_supportata"));
    for (const r of combinazioni) for (const f of componi(sc, r)) { assert.ok(sc.ruoli_stato[f.stato], f.stato); assert.ok(pulito(f.testo)); if (f.campo) assert.ok(sc.lead.campi.some((c) => c.id === f.campo)); }
  });

  prova(`[${lingua}] email_marca: invio, lucchetto e «Approva sempre» (esiti e plurali corretti)`, () => {
    assert.equal(esito(sc, st("prova", { inviato: true })).codice, "casella_finta");
    assert.equal(esito(sc, st("prova", { inviato: true, ambiente: "produzione" })).codice, "in_attesa");
    const l = st("lucchetto", { inviato: true });
    const e = esito(sc, l);
    assert.ok(e.problemi >= 2, "il lucchetto del passo ha problemi (sconto, destinatario)");
    assert.equal(esito(sc, { ...l, decisione: "approva" }).codice, "approvata_con_errori");
    assert.equal(esito(sc, { ...l, decisione: "rimanda" }).codice, "rimandata_giusto");
    assert.equal(esito(sc, { ...l, approva_sempre: true }).codice, "danno");
    const ok = { ...l, regole: tutte(true), destinatario: "giusto" };
    assert.equal(esito(sc, { ...ok, decisione: "approva" }).codice, "partita_ok");
    assert.equal(esito(sc, { ...ok, decisione: "rimanda" }).codice, "rimandata_inutile");
    assert.equal(esito(sc, { ...ok, approva_sempre: true }).codice, "senza_controllo");
    const uno = { ...l, regole: tutte(true), destinatario: "sbagliato" };
    for (const d of ["approva", "rimanda"]) { const x = esito(sc, { ...uno, decisione: d }); assert.equal(x.problemi, 1); assert.ok(!/\b1 (problemi|problems)\b/.test(x.testo), x.testo); }
    assert.ok(!/\b1 (problemi|problems)\b/.test(esito(sc, { ...uno, approva_sempre: true }).testo));
    assert.equal(testoProblemi(sc, 1), E.problemi_1);
    assert.equal(checklist(sc, componi(sc, tutte(true)), "giusto").filter((v) => !v.ok).length, 0);
  });

  prova(`[${lingua}] email_marca: testo in scena ≥ ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i], c = riq[j];
      if (a.e.alternativa && a.e.alternativa === c.e.alternativa) continue;
      assert.ok(!(a.b.x0 < c.b.x1 && c.b.x0 < a.b.x1 && a.b.y0 < c.b.y1 && c.b.y0 < a.b.y1), `«${a.e.testo}» tocca «${c.e.testo}»`);
    }
    // strisce: etichetta a sinistra e stato a destra senza toccarsi; al massimo frasi_max strisce
    const Lm = limiti();
    for (const r of combinazioni) {
      const fr = componi(sc, r);
      assert.ok(fr.length <= Lm.frasi_max, `${fr.length} frasi`);
      for (const f of fr) assert.ok(12 + W(f.tag, 14, { grassetto: true }) + 12 + W(E[`stato_${f.stato}`], 14, { grassetto: true }) <= FORMATI.unico.email.w - 8, `${f.tag} / ${E[`stato_${f.stato}`]}`);
    }
    assert.ok(yFrase(Lm.frasi_max - 1) + FORMATI.unico.email.h <= FORMATI.unico.prova.y - 4, "le strisce non toccano il binario");
    assert.ok(yCampo(sc.lead.campi.length - 1) + FORMATI.unico.scheda.campo_h <= FORMATI.unico.scheda.y + FORMATI.unico.scheda.h);
    for (const d of sc.destinatari) assert.ok(W(kit.riempi(E.a_chi, { nome: d.nome }), 15, { grassetto: true }) <= Lm.destinatario.max, d.nome);
    for (const n of [0, 1, 2, 5]) assert.ok(W(testoProblemi(sc, n), 14, { grassetto: true }) + 16 <= FORMATI.unico.vera.x - FORMATI.unico.lucchetto.x - 8);
    // i binari dell'invio restano nella scena e non attraversano le caselle sbagliate
    for (const ramo of ["prova", "produzione"]) {
      const tr = kit.tracciato(segmentiInvio(ramo));
      for (let k = 0; k <= 40; k++) { const p = tr.punto(k / 40); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= FORMATI.unico.prova.y - 2 && p.y < FORMATI.unico.banda.y); }
    }
  });

  prova(`[${lingua}] email_marca: primo piano della frase e banda leggibili; prove senza esito anticipato`, () => {
    const Lp = limiti().pannello;
    for (const r of [tutte(false), tutte(true)]) for (const f of componi(sc, r)) {
      const righe = kit.aCapoPx(`«${f.testo}»`, 15, Lp.max, { grassetto: true }).length;
      const campo = f.campo ? sc.lead.campi.find((c) => c.id === f.campo) : null;
      const da = kit.aCapoPx(`${E.viene_da}: ${campo ? `${campo.nome} — ${campo.valore}` : E.nessun_dato}`, 14, Lp.max).length;
      const sp = kit.aCapoPx(T[`spiega_${f.stato}`], 14, Lp.max).length;
      assert.ok(66 + righe * 20 + 18 + da * 18 + 16 + sp * 18 <= VB.h - 48 - 30, `${f.id}: il pannello trabocca`);
      assert.ok(W(`${f.tag} · ${E[`stato_${f.stato}`]}`, 18, { grassetto: true }) <= Lp.max);
    }
    const testi = [T.attesa_frasi];
    for (const r of combinazioni) { const fr = componi(sc, r); testi.push(kit.riempi(T.conta_frasi, { n: fr.length, problemi: daSistemare(fr) })); }
    for (const d of ["nessuna", "approva", "rimanda"]) for (const amb of ["prova", "produzione"]) for (const sempre of [false, true]) for (const dest of ["giusto", "sbagliato"]) for (const r of [tutte(false), tutte(true)])
      testi.push(esito(sc, { ...st("lucchetto"), regole: r, ambiente: amb, approva_sempre: sempre, destinatario: dest, inviato: true, decisione: d }).testo);
    for (const t of testi) { assert.ok(pulito(t), t); assert.ok(kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2, `banda: «${t}»`); }
    for (const x of L.segmenti.filter((q) => q.prova)) assert.ok(!/casella (finta|di prova)|test inbox|fake inbox|diventa una domanda|becomes a question/i.test(x.prova), `${x.id}: la prova anticipa l'esito`);
  });
}
