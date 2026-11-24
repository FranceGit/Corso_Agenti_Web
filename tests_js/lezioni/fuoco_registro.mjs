// Prove della lezione PO8.4 "La correzione rifà la stessa strada" (approfondimento D di O8; logica e geometria pure, entrambe le lingue).
import { simulaMossa, esitoCancello, passaCancello, esito, verifica, plurale, euro, stazione, fermata, postoRegistro, contenitore, origine, limiti, geometriaEtichette, riquadroEtichetta, VIEWBOX, GEO } from "../../webapp/animazioni/fuoco_registro.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "fuoco_registro: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("fuoco_registro.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const T = sc.testi;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const parole = (t) => t.split(/\s+/).filter(Boolean).length;

  prova(`[${lingua}] fuoco_registro: segmenti validi, stesse chiavi, riassunto in 3 frasi, al massimo 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    let n = 0;
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      assert.ok(esito(sc, seg.stato_animazione).testo);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca la prova`);
      n += seg.narrazione.reduce((t, x) => t + parole(x), 0) + (seg.prova ? parole(seg.prova) : 0);
    }
    assert.ok(n <= 500, `${n} parole`);
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
  });

  prova(`[${lingua}] fuoco_registro: le tre prime mosse, i contatori e le quote`, () => {
    const c = simulaMossa(sc, "correggi"), i = simulaMossa(sc, "indietro"), s = simulaMossa(sc, "spegni");
    assert.ok(c.finale.costo > i.finale.costo * 10, "correggere subito brucia molto di piu'");
    assert.equal(c.finale.lead, 0);
    assert.equal(i.finale.lead, 0);
    assert.equal(i.finale.quota, 0);
    assert.equal(i.finale.allarme, false);
    assert.equal(s.finale.costo, i.finale.costo);
    assert.ok(s.finale.lead > 0);
    assert.equal(s.finale.stato, "spenta");
    assert.equal(c.minuti[1].stato, "in_modifica");
    for (const m of ["correggi", "indietro", "spegni"]) for (let k = 1; k < c.minuti.length; k++) { const x = simulaMossa(sc, m).minuti; assert.ok(x[k].costo >= x[k - 1].costo && x[k].lead >= x[k - 1].lead, "i contatori non scendono"); }
    assert.equal(new Set(["correggi", "indietro", "spegni"].map((m) => esito(sc, st({ mossa: m })).classe)).size, 3);
    assert.equal(esito(sc, st({ mossa: "indietro" })).classe, "ok");
    assert.ok(esito(sc, st({ mossa: "indietro" })).testo.includes(euro(sc, i.finale.costo)));
    // impatto dichiarato nel registro coerente con il costo al minuto
    assert.ok(sc.registro[0].testo.includes(euro(sc, 26 * sc.simulazione.costo_al_minuto).replace("€", "").trim()));
  });

  prova(`[${lingua}] fuoco_registro: il cancello di O7 con e senza il caso dell'incidente`, () => {
    assert.equal(esitoCancello(sc, "1.4.1", true), "promossa");
    assert.equal(esitoCancello(sc, "1.4.0", true), "fermata");
    assert.equal(esitoCancello(sc, "1.4.1", false), "cieca");
    assert.equal(esitoCancello(sc, "1.4.0", false), "regressione");
    assert.ok(!passaCancello("fermata") && passaCancello("regressione"));
    const cl = (r, c) => esito(sc, st({ fase: "cancello", ricetta: r, caso_nel_set: c })).classe;
    assert.deepEqual([cl("1.4.1", true), cl("1.4.0", true), cl("1.4.1", false), cl("1.4.0", false)], ["ok", "ok", "avviso", "male"]);
  });

  prova(`[${lingua}] fuoco_registro: registro e frasi senza colpe`, () => {
    assert.equal(esito(sc, st({ fase: "registro", composto: false })).tipo, "vuoto");
    assert.equal(esito(sc, st({ fase: "registro", composto: true })).tipo, "composto");
    assert.equal(sc.frasi.filter((f) => f.senza_colpe).length, 2);
    for (const f of sc.frasi) {
      const e = esito(sc, st({ fase: "frase", frase: f.id }));
      assert.equal(e.tipo, f.senza_colpe ? "sistema" : "colpa");
      assert.ok(e.testo.includes(f.azione));
      if (f.senza_colpe) assert.ok(/\.json|\.jsonl/.test(f.azione), `${f.id}: l'azione deve nominare un file`);
    }
    assert.equal(sc.registro.filter((p) => p.da).length, 3);
  });

  prova(`[${lingua}] fuoco_registro: Decidi tu senza sequenze indovinabili, plurali corretti`, () => {
    const ids = sc.categorie.map((k) => k.id);
    for (const c of sc.casi) assert.ok(ids.includes(c.migliore));
    for (const k of ids) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, k])) })).giuste <= 2, `sempre «${k}»`);
    const seq = sc.casi.map((c) => c.migliore);
    assert.ok(!seq.every((x, i) => i < 2 || x === seq[i - 2]), "risposte a ciclo");
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
    const quattro = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    quattro[sc.casi[0].id] = "proposito";
    assert.ok(verifica(sc, st({ scelte: quattro })).sintesi.startsWith(lingua === "it" ? "1 errore " : "1 mistake "));
    assert.equal(plurale(T, "ver_errori", 2, { totali: 5 }).split(" ")[1], lingua === "it" ? "errori" : "mistakes");
  });

  prova(`[${lingua}] fuoco_registro: il «Prova tu» non anticipa il risultato`, () => {
    for (const seg of L.segmenti.filter((x) => x.prova)) for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(!seg.prova.includes(T[k].replace(/\{\w+\}/g, "").trim()), `${seg.id}: «${T[k]}»`);
  });

  prova(`[${lingua}] fuoco_registro: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni; testi dinamici al loro posto`, () => {
    const et = geometriaEtichette(sc);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    const LI = limiti();
    const w = (t, px = 14, o = {}) => kit.larghezzaStimata(t, px, o);
    assert.ok(w(euro(sc, simulaMossa(sc, "correggi").finale.costo), 26, { grassetto: true }) <= LI.numero.max);
    assert.ok(w(String(simulaMossa(sc, "spegni").finale.lead), 26, { grassetto: true }) <= LI.numero_lead.max);
    for (const t of [sc.etichette.in_modifica, sc.etichette.spento]) assert.ok(w(t, 14, { grassetto: true }) <= LI.stato_produzione.max, t);
    for (const t of [sc.etichette.allarme, sc.etichette.allarme_spento]) assert.ok(34 + w(t, 14, { grassetto: true }) <= GEO.cruscotto.w - 8, t);
    for (const t of [...sc.ricette, sc.etichette.con_caso, sc.etichette.senza_caso, sc.etichette.verde, sc.etichette.rosso]) assert.ok(w(t) <= LI.etichetta_stazione.max, t);
    for (const p of sc.registro) assert.ok(w(p.testo) <= LI.posto.max, p.testo);
    for (const f of sc.frasi) { assert.ok(w(f.azione) <= LI.posto.max, f.azione); assert.ok(kit.aCapoPx(f.testo, 14, LI.frase.max, { grassetto: true }).length <= LI.frase.righe); }
    for (const c of sc.casi) assert.ok(kit.aCapoPx(c.testo, 14, LI.voce.max, { grassetto: true }).length <= LI.voce.righe, c.testo);
    for (const k of sc.categorie) assert.ok(kit.aCapoPx(k.nome, 14, LI.contenitore.max, { grassetto: true }).length <= LI.contenitore.righe, k.nome);
    // pila dei gettoni nel contenitore: al massimo tutte e cinque le voci nello stesso contenitore
    sc.categorie.forEach((k, i) => {
      const r = contenitore(i);
      const n = sc.casi.filter((c) => c.migliore === k.id).length;
      const righe = kit.aCapoPx(k.nome, 14, LI.contenitore.max, { grassetto: true }).length;
      assert.ok(r.y + 30 + righe * 18 + (n - 1) * 20 + 8 <= r.y + r.h, `contenitore ${k.id}: la pila esce`);
    });
    for (const k of Object.keys(T).filter((x) => x.startsWith("breve_"))) assert.ok(kit.aCapoPx(kit.riempi(T[k], { q: 5 }), 14, LI.banda.max, { grassetto: true }).length <= 2);
    for (let i = 0; i < 4; i++) { const r = stazione(i); assert.ok(r.x + r.w <= VIEWBOX.w - 6 && fermata(i).y > r.y + r.h); }
    for (let i = 0; i < 4; i++) { const r = postoRegistro(i); assert.ok(r.y + r.h <= GEO.registro.y + GEO.registro.h && r.x + r.w <= GEO.registro.x + GEO.registro.w); }
    for (const d of ["cruscotto", "produzione", "strada"]) { const o = origine(d); assert.ok(o.x > 0 && o.x < VIEWBOX.w && o.y > 0 && o.y < GEO.registro.y); }
  });
  prova(`[${lingua}] fuoco_registro: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 14 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("fuoco_registro.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const grezza = leggi("fuoco_registro.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
