// Prove della lezione P8.4 "Dati, isolamento e protezione" (logica pura e geometria, IT ed EN).
import { esitoRichiesta, esitoAccessi, esitoLog, esitoSessione, esitoUscita, elaborazione, valutaGioco, FORMATI, limiti, geometriaEtichette, riquadroEtichetta, tracciatoRaggio, tracciatoLead, tracciatoChiave, tracciatoInganno, tracciatoParola, tracciatoOstile, tracciatoImmagine, tracciatoElabora, tracciatoGettone, boxPerm, xGiorni } from "../../webapp/animazioni/caveau_dati.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "caveau_dati: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("caveau_dati.json"), lingua);
  const sc = L.scenario, T = sc.testi;
  const F = FORMATI.unico, VB = F.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const banda2 = (t) => kit.aCapoPx(t, 14, limiti().banda.max).length <= 2;

  prova(`[${lingua}] caveau_dati: passi in ordine, stesse chiavi, riassunto in 3 frasi, id citati dalle domande`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.equal(s.stato_animazione.passo, s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
      for (const c of s.concetti) assert.ok(["C75", "C76"].includes(c), `${s.id}: ${c}`);
    }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const id of ["accessi", "uscita_dove", "mascheramento"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
  });

  prova(`[${lingua}] caveau_dati: la parete nei dati fa rimbalzare la richiesta scritta male, nell'interfaccia no`, () => {
    assert.equal(esitoRichiesta(sc, st({ isolamento: "dati" })).esito, "rimbalza");
    const passa = esitoRichiesta(sc, st({ isolamento: "interfaccia" }));
    assert.equal(passa.esito, "passa"); assert.equal(passa.lead_beta, sc.clienti[1].lead.length);
    assert.equal(esitoRichiesta(sc, st({ richiesta: "giusta", isolamento: "interfaccia" })).lead_beta, 0);
    for (const iso of ["dati", "interfaccia"]) for (const ric of ["giusta", "malcostruita"]) { const e = esitoRichiesta(sc, st({ isolamento: iso, richiesta: ric })); assert.ok(banda2(e.breve) && pulito(e.lungo), e.breve); }
  });

  prova(`[${lingua}] caveau_dati: chiave nelle istruzioni esposta, permessi ampi aprono azioni gravi`, () => {
    const sicuro = esitoAccessi(sc, base);
    assert.equal(sicuro.azioni.length, 0); assert.equal(sicuro.esposta.length, 0); assert.equal(sicuro.ruolo, "ok");
    const male = esitoAccessi(sc, st({ segreto: "istruzioni", permessi: "tutti" }));
    assert.equal(male.azioni.length, sc.permessi.tutti.length - sc.permessi.minimi.length);
    assert.equal(male.esposta.length, sc.esposizioni_chiave.length);
    for (const seg of ["servizio", "istruzioni"]) for (const p of ["minimi", "tutti"]) { const e = esitoAccessi(sc, st({ segreto: seg, permessi: p })); assert.ok(banda2(e.breve) && pulito(e.lungo), e.breve); }
  });

  prova(`[${lingua}] caveau_dati: mascheramento, cancellazione dopo il TTL, controllo dell'output, luogo di elaborazione`, () => {
    const ok = esitoLog(sc, base), ko = esitoLog(sc, st({ mascheramento: false }));
    for (const x of sc.messaggio.sostituzioni) { assert.ok(!ok.testo.includes(x.trova) && ok.testo.includes(x.con)); assert.ok(ko.testo.includes(x.trova)); }
    assert.equal(esitoSessione(sc, st({ giorni: sc.giorni.ttl })).stato, "viva");
    assert.equal(esitoSessione(sc, st({ giorni: sc.giorni.ttl + sc.giorni.passo })).stato, "cancellata");
    assert.equal(esitoSessione(sc, st({ giorni: sc.giorni.max, ttl: false })).stato, "eterna");
    assert.equal(esitoUscita(sc, st({ email_ostile: true })).stato, "bloccata");
    assert.equal(esitoUscita(sc, st({ email_ostile: true, controllo_output: false })).stato, "fuga");
    assert.ok(!elaborazione(sc, st({ elaborazione: "locale" })).fuori && elaborazione(sc, st({ elaborazione: "cloud_ue" })).fuori);
    for (const t of [ok.breve, ko.breve, T.attesa_log, T.attesa_uscita, T.attesa_richiesta, T.attesa_inganno, T.uscita_bloccata, T.uscita_fuga]) assert.ok(banda2(t), t);
    for (let g = sc.giorni.min; g <= sc.giorni.max; g += sc.giorni.passo) for (const ttl of [true, false]) assert.ok(banda2(esitoSessione(sc, st({ giorni: g, ttl })).testo));
    assert.ok(/\[EXP\]|\[R15\]/.test(JSON.stringify(L)));
  });

  prova(`[${lingua}] caveau_dati: «Decidi tu» non si indovina con una risposta fissa né con l'ordine`, () => {
    const G = sc.situazioni;
    assert.equal(valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, g.migliore]))).giuste, G.length);
    for (let k = 0; k < 3; k++) { const n = valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, g.opzioni[k]]))).giuste; assert.ok(n <= G.length / 2, `sempre la ${k + 1}ª fa ${n}`); }
    const ok = valutaGioco(sc, Object.fromEntries(G.map((g) => [g.id, "ok"]))).giuste;
    assert.ok(ok <= 1, "rispondere sempre «sicura» non deve pagare");
    for (const r of valutaGioco(sc, {}).righe) assert.ok(pulito(r.testo));
  });

  prova(`[${lingua}] caveau_dati: prove con la finestra e senza esito anticipato`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: manca la finestra`);
      assert.ok(!/rimbalz|bounces|attravers|crosses|danno possibile|possible damage|in chiaro|in clear|blocc|blocked/i.test(s.prova), `${s.id}: la prova anticipa l'esito`);
    }
  });

  prova(`[${lingua}] caveau_dati: etichette >= ${kit.TIPO.min_viewbox} unità, nei riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= F.banda.y, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    const insieme = (a, c) => a.vista === c.vista && !(a.alt && a.alt === c.alt && a.gruppo !== c.gruppo);
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (!insieme(riq[i].e, riq[j].e)) continue;
      const A = riq[i].b, B = riq[j].b;
      assert.ok(!(A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    assert.ok(kit.aCapoPx(sc.messaggio.testo, 14, F.messaggio.w - 20).length <= 2);
    assert.ok(boxPerm(sc.permessi.tutti.length - 1).y + F.perm.h <= F.permessi.y + F.permessi.h);
    assert.ok(xGiorni(sc, sc.giorni.max) <= F.sessione.x + F.sessione.w - 8);
    // le parole che volano nel log (in chiaro o mascherate) stanno nel riquadro del log
    sc.messaggio.sostituzioni.forEach((x, k) => { for (const t of [x.trova, x.con]) assert.ok(F.logD.x + 10 + kit.larghezzaStimata(t, 14, { grassetto: true }) <= F.logD.x + F.logD.w - 4 && F.logD.y + 44 + k * 14 + 4 <= F.logD.y + F.logD.h, t); });
  });

  prova(`[${lingua}] caveau_dati: voli di raggi, lead, chiave, parole, email e gettoni dentro la scena`, () => {
    const segs = [tracciatoRaggio("alfa"), tracciatoRaggio("beta"), tracciatoChiave("segreti", "istruzioni"), tracciatoChiave("istruzioni", "segreti"), tracciatoChiave("istruzioni", "log"), tracciatoInganno(), tracciatoOstile(), tracciatoImmagine(), tracciatoElabora(true), tracciatoElabora(false)];
    for (let k = 0; k < 3; k++) { segs.push(tracciatoParola(k), tracciatoLead(0, k, k), tracciatoLead(1, k, 3 + k)); }
    sc.situazioni.forEach((g, k) => g.opzioni.forEach((o) => segs.push(tracciatoGettone(k, o))));
    for (const sg of segs) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const q = tr.punto(k / 20); assert.ok(q.x >= 0 && q.x <= VB.w && q.y >= 0 && q.y <= F.banda.y, JSON.stringify(q)); } }
  });
}
