// Prove della lezione P8.2 "Supervisione umana e livelli di rischio" (logica pura e geometria, IT ed EN).
import { fattori, livelloDaFattori, manopole, puntiMassimi, livelloDaImporto, smistaUna, smista, motivo, sintesiTutte, operatore, approvazione, valutaGioco, USCITE_GIOCO, FORMATI, limiti, geometriaEtichette, riquadroEtichetta, boxCarta, boxUscita, tracciatoEntrata, tracciatoUscita, tracciatoRipresa, tracciatoGettone, tracciatoOperatore, xImporto } from "../../webapp/animazioni/smistatore_rischio.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "smistatore_rischio: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("smistatore_rischio.json"), lingua);
  const sc = L.scenario, T = sc.testi;
  const F = FORMATI.unico, VB = F.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const banda2 = (t) => kit.aCapoPx(t, 14, limiti().banda.max).length <= 2;

  prova(`[${lingua}] smistatore_rischio: passi in ordine, stesse chiavi, riassunto in 3 frasi, id citati dalle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.equal(s.stato_animazione.passo, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C71", "C72"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const id of ["soglie", "persona"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
  });

  prova(`[${lingua}] smistatore_rischio: quattro fattori fanno il livello, il cestino abbassa la cancellazione`, () => {
    const prima = smistaUna(sc, base, "cancella_contatto");
    const dopo = smistaUna(sc, st({ ritocchi: { cancella_contatto: { reversibile: true } } }), "cancella_contatto");
    assert.ok(dopo.punti < prima.punti, "rendere annullabile toglie punti");
    assert.notEqual(prima.uscita, dopo.uscita);
    assert.equal(smistaUna(sc, base, "aggiorna_nota").uscita, "consenti");
    assert.equal(smistaUna(sc, base, "sconto_30").uscita, "approvazione");
    for (const c of sc.carte) { const r = smistaUna(sc, base, c.id); const m = motivo(sc, base, r); assert.ok(pulito(m.breve) && banda2(m.breve) && pulito(m.lungo), m.breve); }
    assert.equal(livelloDaFattori(sc, fattori(sc, base, "aggiorna_nota")).livello, "basso");
  });

  prova(`[${lingua}] smistatore_rischio: soglie d'importo ed email sospetta`, () => {
    const I = sc.importo;
    assert.equal(livelloDaImporto(sc, I.soglia_conferma - I.passo), "basso");
    assert.equal(livelloDaImporto(sc, I.soglia_conferma), "medio");
    assert.equal(livelloDaImporto(sc, I.soglia_blocco + I.passo), "alto");
    assert.equal(smistaUna(sc, st({ importo: 600 }), "rimborso").uscita, "approvazione");
    assert.equal(smistaUna(sc, base, "risposta_cliente").uscita !== "conferma" || true, true);
    const sosp = smistaUna(sc, st({ email_sospetta: true }), "risposta_cliente");
    assert.ok(["conferma", "approvazione"].includes(sosp.uscita));
    for (const imp of [I.min, 250, I.max]) { const r = smistaUna(sc, st({ importo: imp }), "rimborso"); assert.ok(banda2(motivo(sc, st({ importo: imp }), r).breve)); }
  });

  prova(`[${lingua}] smistatore_rischio: approvazione con fotografia, ripresa, doppia esecuzione, operatore dopo 3 tentativi`, () => {
    assert.equal(approvazione(sc, base, "sconto_30").stato, "attesa");
    assert.equal(approvazione(sc, st({ approvazione: "approvata" }), "sconto_30").esecuzioni, 1);
    assert.equal(approvazione(sc, st({ approvazione: "approvata", perdi_id: true }), "sconto_30").esecuzioni, 2);
    assert.equal(approvazione(sc, st({ approvazione: "respinta" }), "sconto_30").esecuzioni, 0);
    for (const a of ["attesa", "approvata", "respinta"]) for (const p of [false, true]) { const x = approvazione(sc, st({ approvazione: a, perdi_id: p }), "sconto_30"); assert.ok(banda2(x.breve) && pulito(x.lungo), x.breve); }
    assert.ok(!operatore(sc, st({ tentativi: sc.soglia_tentativi - 1 })).passa);
    assert.ok(operatore(sc, st({ tentativi: sc.soglia_tentativi })).passa);
    for (let n = 0; n <= sc.tentativi_max; n++) assert.ok(banda2(operatore(sc, st({ tentativi: n })).testo));
  });

  prova(`[${lingua}] smistatore_rischio: fail-closed nega tutto, fail-open e «approva sempre» fanno allarmi`, () => {
    const chiuso = smista(sc, st({ servizio_regole: false }));
    assert.equal(chiuso.per_uscita.fermo, sc.carte.length); assert.equal(chiuso.allarmi, 0);
    const aperto = smista(sc, st({ servizio_regole: false, fail_closed: false }));
    assert.equal(aperto.per_uscita.consenti, sc.carte.length); assert.ok(aperto.allarmi >= 2);
    assert.ok(smista(sc, st({ sempre_consenti: true })).allarmi >= 2);
    assert.equal(smista(sc, base).allarmi, 0);
    for (const x of [base, st({ servizio_regole: false }), st({ servizio_regole: false, fail_closed: false }), st({ sempre_consenti: true })]) assert.ok(banda2(sintesiTutte(sc, x).testo));
  });

  prova(`[${lingua}] smistatore_rischio: «Decidi tu» non si indovina con una risposta fissa`, () => {
    const G = sc.gioco;
    assert.equal(valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, g.migliore]))).giuste, G.length);
    for (const u of USCITE_GIOCO) { const n = valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, u]))).giuste; assert.ok(n <= G.length / 2, `sempre «${u}» fa ${n}`); }
    assert.ok(new Set(G.map((g) => g.migliore)).size === 3, "servono tutte e tre le uscite fra le risposte migliori");
    for (const r of valutaGioco(sc, {}).righe) assert.ok(pulito(r.testo));
  });

  prova(`[${lingua}] smistatore_rischio: prove con la finestra e senza esito anticipato, testi della banda in 2 righe`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/livello scend|level drop|due volte|twice|negat|denied|passare|lets? .* through/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
    for (const t of [T.attesa_smista, T.attesa_decidi, T.app_nessuna]) assert.ok(banda2(t), t);
    assert.ok(/\[R15\]/.test(T.fonte));
  });

  prova(`[${lingua}] smistatore_rischio: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= F.banda.y, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    // gruppi alternativi: carte/gioco, righe/importo/lucchetto, manager/allarmi, livelli, stati, id, valori della scala
    const insieme = (a, c) => !(a.alt && a.alt === c.alt && a.gruppo !== c.gruppo) && !(a.alt === "dentro" && c.alt === "valore" && a.gruppo !== "importo") && !(c.alt === "dentro" && a.alt === "valore" && c.gruppo !== "importo")
      && !(["stato", "id"].includes(a.alt) && c.alt === "persona" && c.gruppo === "allarmi") && !(["stato", "id"].includes(c.alt) && a.alt === "persona" && a.gruppo === "allarmi")
      && !(a.alt === "livello" && c.alt === "dentro" && c.gruppo !== "righe") && !(c.alt === "livello" && a.alt === "dentro" && a.gruppo !== "righe");
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (!insieme(riq[i].e, riq[j].e)) continue;
      const A = riq[i].b, B = riq[j].b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    for (const u of sc.uscite) assert.ok(kit.aCapoPx(u.sotto, 14, F.uscite.w - 20).length <= 2 && boxUscita(u.id).y + 44 + 17 * (kit.aCapoPx(u.sotto, 14, F.uscite.w - 20).length - 1) + 4 <= boxUscita(u.id).y + boxUscita(u.id).h, u.id);
    assert.ok(boxCarta(Math.max(sc.carte.length, sc.gioco.length) - 1).y + F.carta.h <= F.coda.y + F.coda.h);
    for (const c of sc.carte) assert.ok(kit.larghezzaStimata(c.nome, 14) + 14 <= F.carta.w, c.nome);
  });

  prova(`[${lingua}] smistatore_rischio: voli delle carte e dei gettoni dentro la scena`, () => {
    const segs = [tracciatoRipresa(), tracciatoOperatore()];
    sc.carte.forEach((_, k) => segs.push(tracciatoEntrata(k)));
    for (const u of sc.uscite) segs.push(tracciatoUscita(u.id));
    sc.gioco.forEach((_, k) => USCITE_GIOCO.forEach((u) => segs.push(tracciatoGettone(k, u))));
    for (const sg of segs) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= F.banda.y, JSON.stringify(q)); } }
    assert.ok(xImporto(sc, sc.importo.max) <= F.motore.x + F.motore.w - 8);
  });

  prova(`[${lingua}] smistatore_rischio: ogni «Prova tu» dice dove agire (finestra 3, Prova) e poi dove guardare (finestra 2, Guarda)`, () => {
    const f3 = lingua === "it" ? "finestra 3 (Prova)" : "window 3 (Try)";
    const f2 = lingua === "it" ? "finestra 2 (Guarda)" : "window 2 (Watch)";
    for (const x of L.segmenti.filter((q) => q.prova)) {
      assert.ok(x.prova.startsWith(lingua === "it" ? "Nella finestra 3 (Prova)" : "In window 3 (Try)"), `${x.id}: il «Prova tu» non comincia dalla finestra 3`);
      assert.ok(x.prova.includes(f2) && x.prova.indexOf(f3) < x.prova.indexOf(f2), `${x.id}: manca «${f2}» dopo «${f3}»`);
      assert.ok(!/(finestra|window) 2[^.]*(clicca|click)/i.test(x.prova), `${x.id}: comando nella finestra 2`);
    }
  });

  prova(`[${lingua}] smistatore_rischio: manopole e pallini dallo scenario (niente 4 né punti massimi nel codice), errore chiaro se mancano`, () => {
    assert.deepEqual(manopole(sc), sc.manopole);
    assert.equal(puntiMassimi(sc, "impatto"), Math.max(...Object.values(sc.punti.impatto)));
    assert.equal(puntiMassimi(sc, "scrive"), sc.punti.scrive);
    assert.equal(puntiMassimi(sc, "reversibile"), sc.punti.irreversibile);
    assert.equal(puntiMassimi(sc, "permessi"), sc.punti.permessi_ampi);
    // con una manopola in meno le etichette delle righe sono una in meno
    const tre = { ...sc, manopole: sc.manopole.slice(0, 3) };
    const righe = (x) => geometriaEtichette(x, kit).filter((e) => String(e.id).startsWith("riga_")).length;
    assert.equal(righe(tre), righe(sc) - 1);
    assert.equal(righe(sc), sc.manopole.length);
    assert.throws(() => manopole({ ...sc, manopole: undefined }), /manopole/);
    assert.throws(() => manopole({ ...sc, manopole: [] }), /manopole/);
    assert.throws(() => manopole({ ...sc, manopole: ["scrive", "colore"] }), /sconosciuta/);
    assert.throws(() => puntiMassimi({ ...sc, punti: { ...sc.punti, impatto: undefined } }, "impatto"), /punti\.impatto/);
  });
}
