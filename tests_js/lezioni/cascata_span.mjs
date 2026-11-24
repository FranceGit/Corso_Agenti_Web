// Prove della lezione PO8.1 "Gli span: la traccia vista dal tecnico" (approfondimento A di O8; logica e geometria pure, entrambe le lingue).
import { costruisciTraccia, tokenTotali, tracceInJaeger, diagnosi, verifica, statoCaso, plurale, riga, barra, xNome, tappeRichiesta, tappeBusta, tappeTubo, limiti, geometriaEtichette, riquadroEtichetta, VIEWBOX, GEO } from "../../webapp/animazioni/cascata_span.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "cascata_span: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("cascata_span.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;

  prova(`[${lingua}] cascata_span: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      assert.ok(diagnosi(sc, seg.stato_animazione).testo);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
      n += seg.narrazione.reduce((t, x) => t + parole(x), 0) + (seg.prova ? parole(seg.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto");
    assert.equal(r.narrazione.length, 3);
    assert.ok(!r.prova);
  });

  prova(`[${lingua}] cascata_span: i comandi visibili in ogni passo sono quelli che il «Prova tu» chiede`, () => {
    for (const seg of L.segmenti.filter((x) => x.prova)) {
      const c = seg.stato_animazione.comandi;
      if (seg.stato_animazione.vista === "decidi") { assert.deepEqual(c, ["decidi"]); continue; }
      assert.ok(c.includes("manda"), seg.id);
      for (const k of ["propagato", "token", "guasto", "registra", "cattura"]) if (seg.prova.includes(sc.etichette[k])) assert.ok(c.includes(k), `${seg.id}: «${sc.etichette[k]}» citato ma nascosto`);
      for (const k of c.filter((x) => x !== "manda" && x !== "porta")) assert.ok(seg.prova.includes(sc.etichette[k]), `${seg.id}: comando ${k} mostrato ma non usato`);
    }
  });

  prova(`[${lingua}] cascata_span: albero con nomi delle convenzioni, attributi e versione della ricetta`, () => {
    const tr = costruisciTraccia(sc, st({}));
    assert.deepEqual(tr.spans.map((x) => x.nome), [`invoke_agent ${sc.agente}`, "chat qwen2.5:3b", "execute_tool cerca_lead", "chat qwen2.5:3b", "execute_tool crea_bozza"]);
    assert.equal(sc.agente, "agente_risposte", "nome dell'agente del cambio comune (O7, O8, O9, O10)");
    assert.equal(tr.spans[0].padre, null);
    for (const sp of tr.spans.slice(1)) { assert.equal(sp.padre, "s1"); assert.ok(sp.inizio >= tr.spans[0].inizio && sp.fine <= tr.spans[0].fine, "il figlio sta dentro la radice"); }
    for (const sp of tr.spans) assert.ok(sp.attributi.some((a) => a.chiave === sc.chiavi.ricetta && a.valore === sc.ricetta_versione), sp.id);
    const chat = tr.spans[1];
    for (const k of ["operazione", "provider", "modello", "token_in", "token_out"]) assert.ok(chat.attributi.some((a) => a.chiave === sc.chiavi[k] && a.valore !== null), k);
    assert.ok(tr.spans[2].attributi.some((a) => a.chiave === sc.chiavi.strumento && a.valore === "cerca_lead"));
    assert.equal(tokenTotali(sc, st({})), 412 + 38 + 655 + 142);
    assert.ok(narr("albero").includes("invoke_agent") && narr("albero").includes("execute_tool"));
    // le due porte del testo sono quelle dello scenario (una riga ciascuna: dove arrivano, dove si guardano)
    for (const p of sc.porte) assert.ok(narr("contesto").includes(`${lingua === "it" ? "porta" : "port"} ${p}:`), `porta ${p}`);
  });

  prova(`[${lingua}] cascata_span: ogni interruttore cambia la traccia e l'esito`, () => {
    const ok = diagnosi(sc, st({}));
    assert.equal(ok.tipo, "ok");
    assert.equal(tracceInJaeger(sc, st({})), 1);
    const orf = st({ propagato: false });
    assert.ok(costruisciTraccia(sc, orf).spans.every((x) => x.padre === null));
    assert.equal(tracceInJaeger(sc, orf), 5);
    assert.equal(diagnosi(sc, orf).tipo, "orfani");
    assert.equal(tokenTotali(sc, st({ token: false })), null);
    assert.equal(diagnosi(sc, st({ token: false })).tipo, "token");
    const g = st({ guasto: true });
    assert.equal(costruisciTraccia(sc, g).spans.find((x) => x.id === "s3").stato, "errore");
    assert.ok(!costruisciTraccia(sc, g).spans.some((x) => x.id === "s5"), "con il guasto la bozza non parte");
    assert.equal(diagnosi(sc, g).tipo, "errore_visto");
    assert.equal(diagnosi(sc, g).classe, "ok");
    const ing = st({ guasto: true, registra: false });
    assert.equal(costruisciTraccia(sc, ing).spans.find((x) => x.id === "s3").stato, "inghiottito");
    assert.equal(diagnosi(sc, ing).tipo, "inghiottito");
    const cat = st({ cattura: true });
    assert.ok(costruisciTraccia(sc, cat).spans.filter((x) => x.op === "chat").every((x) => x.attributi.some((a) => a.chiave === sc.chiavi.messaggi)));
    assert.ok(!costruisciTraccia(sc, st({})).spans.some((x) => x.attributi.some((a) => a.chiave === sc.chiavi.messaggi)), "di base nessun contenuto");
    assert.equal(diagnosi(sc, cat).classe, "male");
    const porta = st({ porta: 16686 });
    assert.equal(tracceInJaeger(sc, porta), 0);
    assert.equal(diagnosi(sc, porta).tipo, "porta");
    const esiti = new Set([{}, { propagato: false }, { token: false }, { guasto: true }, { guasto: true, registra: false }, { cattura: true }, { porta: 16686 }].map((d) => diagnosi(sc, st(d)).breve));
    assert.equal(esiti.size, 7);
  });

  prova(`[${lingua}] cascata_span: niente testi del cliente negli attributi di base, solo l'id del lead`, () => {
    const tutti = costruisciTraccia(sc, st({})).spans.flatMap((x) => x.attributi.map((a) => `${a.chiave}=${a.valore}`)).join(" ");
    assert.ok(!tutti.includes("@") && !tutti.includes("Sara"), tutti);
    assert.ok(tutti.includes(sc.lead_id));
  });

  prova(`[${lingua}] cascata_span: Decidi tu senza sequenze indovinabili, plurali corretti`, () => {
    const ids = sc.risposte_gioco.map((r) => r.id);
    for (const c of sc.casi) { assert.ok(ids.includes(c.migliore)); for (const q of c.quasi) assert.ok(ids.includes(q) && q !== c.migliore); }
    // ogni caso, giocato, mostra davvero il difetto della sua risposta
    const atteso = { token: "token", contenuti: "contenuti", contesto: "orfani", errore: "inghiottito" };
    for (const c of sc.casi) assert.equal(diagnosi(sc, statoCaso(sc, base, c)).tipo, atteso[c.migliore], c.id);
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
    // la stessa risposta per tutti, o le risposte nell'ordine dell'elenco, non fanno punti
    for (const r of ids) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, r])) })).giuste <= 1, r);
    const posizioni = sc.casi.map((c) => ids.indexOf(c.migliore));
    assert.ok(posizioni.some((p, i) => i > 0 && Math.abs(p - posizioni[i - 1]) !== 1), "risposte in diagonale");
    assert.ok(new Set(posizioni).size === posizioni.length);
    assert.equal(plurale(T, "tracce_n", 1), lingua === "it" ? "1 traccia" : "1 trace");
    assert.ok(plurale(T, "tracce_n", 5).startsWith("5 "));
    const uno = verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].migliore } }));
    assert.equal(uno.giuste, 1);
    assert.ok(!/\b1 su \d+ giuste\b|\b1 out of \d+ right\b.*giuste/.test(uno.sintesi), uno.sintesi);
    assert.ok(uno.sintesi.startsWith("1 "));
  });

  prova(`[${lingua}] cascata_span: il «Prova tu» non anticipa il risultato`, () => {
    for (const seg of L.segmenti.filter((x) => x.prova)) for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(!seg.prova.includes(T[k]), `${seg.id} contiene «${T[k]}»`);
    assert.ok(!/orfan|orphan|\?»/.test(L.segmenti.find((x) => x.id === "contesto").prova));
  });

  prova(`[${lingua}] cascata_span: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}» a ${e.px}`);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    assert.ok(et.filter((e) => e.id === "scheda").length <= 2, "la richiesta sta in 2 righe");
  });

  prova(`[${lingua}] cascata_span: nomi degli span, contatori, esiti brevi e cartellini stanno al loro posto`, () => {
    const LI = limiti();
    for (const d of [{}, { guasto: true }, { propagato: false }, { guasto: true, propagato: false }]) {
      const tr = costruisciTraccia(sc, st(d));
      tr.spans.forEach((sp, i) => {
        const w = kit.larghezzaStimata(sp.nome, 14, { mono: true, grassetto: true });
        assert.ok(xNome(sp) + w <= GEO.barre.x0 - 6, `«${sp.nome}» invade le barre`);
        const r = riga(i), b = barra(sp, tr.durata);
        assert.ok(b.x >= GEO.barre.x0 && b.x + b.w <= GEO.barre.x1 + 0.01 && r.y0 + 44 <= GEO.cascata.y + GEO.cascata.h, sp.id);
      });
    }
    for (const n of [0, 1, 4, 5]) assert.ok(kit.larghezzaStimata(plurale(T, "tracce_n", n), 14, { grassetto: true }) <= LI.jaeger.max, `Jaeger: ${n}`);
    for (const p of sc.porte) assert.ok(kit.larghezzaStimata(kit.riempi(sc.etichette.tubo_etichetta, { p }), 14, { mono: true, grassetto: true }) <= LI.tubo.max, `tubo ${p}`);
    assert.ok(kit.larghezzaStimata(sc.agente, 14, { mono: true, grassetto: true }) <= LI.agente.max);
    for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(kit.aCapoPx(T[k], 14, LI.esito.max, { grassetto: true }).length <= LI.esito.righe, `esito: «${T[k]}»`);
    for (let n = 1; n <= sc.casi.length; n++) assert.ok(kit.aCapoPx(kit.riempi(sc.etichette.caso_corrente, { n, totale: sc.casi.length }), 14, LI.scheda.max, { grassetto: true }).length <= 2);
    assert.ok(kit.aCapoPx(sc.richiesta, 14, LI.scheda.max, { grassetto: true }).length <= 2, sc.richiesta);
    // primo piano: i cartellini piu' lunghi stanno nel pannello (al massimo 2 righe) e la colonna non esce in basso
    for (const d of [{ cattura: true }, { guasto: true }, { token: false }]) for (const sp of costruisciTraccia(sc, st(d)).spans) {
      let y = 20 + 52 + 14;
      const voci = sp.attributi.map((a) => `${a.chiave} = ${a.valore === null ? sc.etichette.assente : a.valore}`);
      if (sp.stato === "errore") voci.push(sc.etichette.stato_errore, kit.riempi(sc.etichette.evento, { e: sp.evento }));
      for (const v of voci) { const n = kit.aCapoPx(v, 14, LI.primo_piano.max, { mono: true }).length; assert.ok(n <= 2, v); y += n * 18 + 8 + 6; }
      assert.ok(y <= VIEWBOX.h - 20 - 24, `${sp.id}: cartellini fino a ${y}`);
    }
  });

  prova(`[${lingua}] cascata_span: i percorsi degli oggetti che viaggiano restano nella scena`, () => {
    const tr = costruisciTraccia(sc, st({}));
    const percorsi = [...tappeRichiesta(), ...tappeTubo(), ...tr.spans.map((sp, i) => (sp.op === "chat" ? tappeBusta(sp, i, tr.durata)[0] : null)).filter(Boolean)];
    for (const seg of percorsi) { const t = kit.tracciato([seg]); for (let k = 0; k <= 20; k++) { const p = t.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h, JSON.stringify(seg)); } }
  });
  prova(`[${lingua}] cascata_span: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 14 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("cascata_span.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
    for (const seg of L.segmenti) {
      seg.narrazione.forEach(conta);
      if (seg.id === "riassunto") { assert.ok(!seg.prova_tu); continue; }
      const p = seg.prova_tu;
      assert.ok(p && p.dove && Array.isArray(p.fai) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu incompleto`);
      assert.ok(/finestra|window/i.test(p.dove), `${seg.id}: «dove» senza finestra`);
      assert.ok(p.guarda.includes("?"), `${seg.id}: il «Guarda» non è una domanda`);
      assert.ok(/(finestra|window) [1-4]/i.test(p.guarda), `${seg.id}: il «Guarda» nomina la finestra`);
      [p.dove, p.guarda, ...p.fai].forEach(conta);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(scena.has(m[1]), `${seg.id}: «${m[1]}» non è un testo della scena`);
    }
    assert.ok(L.segmenti.some((x) => x.narrazione.some((n) => n.startsWith("• "))), "almeno un elenco puntato nella lezione");
    assert.ok(parole <= 500, `${parole} parole: il limite degli approfondimenti è 500 per lingua`);
    // passo 1 dal gancio: la prima frase e' una domanda sul caso, non una definizione
    assert.ok(L.segmenti[0].narrazione[0].includes("?"), "il passo 1 apre con la domanda del gancio");
    raccogli([L.titolo, L.sottotitolo, L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu])]);
    const tolte = lingua === "it" ? [/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/, /\bnastr[oi]\b/i, /\blente\b/i, /tassametr/i, /puntin/i, /sirena/i, /\bspia\b/i, /busta/i, /gettone/i, /istogramm/i, /invocazion/i, /riavvi/i, /\bgir[aoi]\b(?! a vuoto)/i, /\bgirano\b/i, /span radice/i, /cancell[oi] di O7/i, /workflow verde/i, /\bimpronta\b/i, /Interested/, /Needs\sFollow/, /smistator/i, /classificator/i, /set di valutazione/i, /produzion/i, /\bstabil[ei]\b/i, /candidat/i, /illustrativ/i, /\bevent[oi]\b/i, /confermar/i, /\btetto\b/i, /\bfirm[ai]/i, /Apache/] : [/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/, /\bbelt\b/i, /magnif/i, /\btaxi/i, /\bdots?\b/i, /\bsiren/i, /envelope/i, /histogram/i, /invocation/i, /restart/i, /\broot span/i, /\bgate\b/i, /green workflow/i, /fingerprint/i, /Interested/, /Needs\sFollow/, /\bsorter/i, /evaluation set/i, /production/i, /\bstable\b/i, /candidat/i, /illustrative/i, /\bevents?\b/i, /\bconfirm/i, /\bcap\b/i, /\bsign(ed|s)?\b/i, /Apache/];
    for (const t of testi.filter((x) => !/^[a-z0-9_.:-]+$/.test(x)).map((x) => x.replace(/\{\w+\}/g, "").replace(/«[^»]*»/g, ""))) { // gli identificativi interni e i nomi fra «» non sono parole del testo
      assert.ok(!/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/.test(t), `sigla di fonte in «${t}»`);
      assert.ok(!/^(?!L-\d+$)[A-Z][A-Z0-9]*(-[A-Z0-9]+)+$/.test(t), `sigla di fonte fra i dati dello scenario: «${t}»`); // L-0312: il codice di un lead
      for (const rx of tolte) assert.ok(!rx.test(t), `parola tolta ${rx} in «${t}»`);
    }
    // «Decidi tu»: le spiegazioni escono una per pressione, con questi tre testi
    assert.ok(sc.etichette.controlla && sc.etichette.prossima && sc.etichette.rivelate_tutte);
    assert.ok(/\{n\}/.test(sc.testi.rivelate) && /\{totale\}/.test(sc.testi.rivelate) && sc.testi.rivelate.includes(sc.etichette.prossima));
    const decidi = L.segmenti.at(-2).prova_tu.fai.join(" ");
    assert.ok(decidi.includes(`«${sc.etichette.controlla}»`) && decidi.includes(`«${sc.etichette.prossima}»`), "il «Prova tu» del Decidi tu nomina i due comandi");
    // legenda: una sola per la scena, con almeno tre righe complete
    assert.ok(Array.isArray(sc.legenda.scena) && sc.legenda.scena.length >= 3, "legenda della scena");
    for (const r of sc.legenda.scena) assert.ok(r.segno && r.significa, "legenda: riga incompleta");
    // l'esercizio 14 e' un approfondimento facoltativo: la lezione e la finestra 4 lo dicono
    const pen = L.segmenti.at(-2).narrazione.join(" ");
    assert.ok(/facoltativ|optional/i.test(pen) && pen.includes("14"), "il passo del Decidi tu cita l'esercizio 14 facoltativo");
    assert.ok(/facoltativ|optional/i.test(sc.etichette.esercizio) && sc.etichette.esercizio.includes("14"));
    // verdetto di una risposta sbagliata: comincia con «Non è così:» come le previsioni del nucleo di O8 (mai «No:» secco)
    const nonCosi = lingua === "it" ? "Non è così:" : "Not quite:";
    for (const k of ["ver_sbagliato", "ver_quasi"].filter((x) => x in sc.testi)) assert.ok(sc.testi[k].replace(/^\{n\}\. /, "").startsWith(nonCosi), `${k}: «${sc.testi[k]}»`);
    // nessuna frase con le sigle degli anelli in fila (progetto O8 §3.4)
    for (const seg of L.segmenti) for (const n of seg.narrazione) assert.ok(!/O7 rilascia|O8 sorveglia|O7 releases|O8 monitors/.test(n), `${seg.id}: frase con le sigle degli anelli`);
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("cascata_span.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
