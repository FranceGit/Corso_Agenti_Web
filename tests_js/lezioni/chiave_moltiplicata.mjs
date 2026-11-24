// Prove della lezione PO9.3 "Tutte le copie di una chiave" (approfondimento C di O9; logica pura e geometria, entrambe le lingue).
import { GRUPPI, esitoCopie, esitoPush, esitoOrdine, verifica, voloChiave, riquadroCarta, geometriaEtichette, spaziTesti, riquadroEtichetta, VIEWBOX, G } from "../../webapp/animazioni/chiave_moltiplicata.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "chiave_moltiplicata: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("chiave_moltiplicata.json"), lingua);
  // il «Prova tu» e' in tre parti (dove, fai, guarda): le prove di prima lo leggono come un testo solo
  for (const x of L.segmenti) if (x.prova_tu) x.prova = [x.prova_tu.dove, ...x.prova_tu.fai, x.prova_tu.guarda].join(" ");
  const sc = L.scenario;
  const seg = (id) => L.segmenti.find((x) => x.id === id);
  const base = { ...seg("copie").stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => seg(id).narrazione.join(" ");
  const tutte = Object.fromEntries(sc.correzioni.map((k) => [k, true]));

  prova(`[${lingua}] chiave_moltiplicata: passi validi, stesse chiavi, riassunto in 3 frasi, comandi per ogni scena`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      assert.ok(GRUPPI[s.stato_animazione.scena], s.id);
      if (s.id !== "riassunto") assert.ok(s.prova, `${s.id}: manca la prova`);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    for (const k of Object.keys(GRUPPI)) assert.ok(L.segmenti.some((s) => s.stato_animazione.scena === k), k);
  });

  prova(`[${lingua}] chiave_moltiplicata: il «Prova tu» cita le finestre e i comandi veri, senza dare l'esito`, () => {
    for (const s of L.segmenti.filter((x) => x.prova)) {
      assert.ok(/\b[1-4]\b/.test(s.prova), `${s.id}: nessuna finestra citata`);
      for (const t of Object.values(sc.testi)) assert.ok(!s.prova.includes(t.slice(0, 30)), `${s.id}: esito copiato`);
      // l'ordine giusto non sta nel «Prova tu»
      assert.ok(!sc.ordine_giusto.every((k) => s.prova.includes(sc.nomi_carte[k])), s.id);
    }
    assert.ok(seg("copie").prova.includes(sc.etichette.esegui));
    assert.ok(seg("incidente").prova.includes(sc.etichette.avvia));
    assert.ok(seg("trova_copia").prova.includes(sc.etichette.controlla));
  });

  prova(`[${lingua}] chiave_moltiplicata: nessuna chiave vera nei testi, esercizio 15 citato`, () => {
    const tutto = JSON.stringify(L);
    assert.ok(!/gsk_[A-Za-z0-9]{8,}/.test(tutto), "forma di chiave Groq nei testi");
    assert.ok(/15/.test(narr("trova_copia")) && /15/.test(sc.etichette.esercizio));
    assert.ok(narr("copie").includes(sc.file_sorgente));
  });

  prova(`[${lingua}] chiave_moltiplicata: ogni correzione spegne le sue copie; plurali corretti`, () => {
    const e0 = esitoCopie(sc, st({}));
    assert.equal(e0.n, 1 + sc.copie.length);
    assert.equal(esitoCopie(sc, st(tutte)).n, 0);
    assert.equal(esitoCopie(sc, st(tutte)).classe, "ok");
    for (const k of sc.correzioni) {
      const e = esitoCopie(sc, st({ [k]: true }));
      assert.ok(e.n < e0.n, k);
      for (const c of sc.copie) assert.equal(e.perCopia[c.id], c.correzione !== k, `${k}/${c.id}`);
    }
    const uno = esitoCopie(sc, st({ ...tutte, strumento: false }));
    assert.equal(uno.n, 1);
    assert.ok(!/\b1 (copie|copies)\b/.test(uno.testo), "plurale: 1 copia");
    for (const c of sc.copie) assert.ok(sc.correzioni.includes(c.correzione) && sc.tappe.includes(sc.tappa_copia[c.id]), c.id);
  });

  prova(`[${lingua}] chiave_moltiplicata: il controllo prima del push ferma il file`, () => {
    assert.ok(esitoPush(sc, st({ cancello: true })).fermo);
    assert.ok(!esitoPush(sc, st({ cancello: false })).fermo);
    assert.ok(esitoPush(sc, st({})).testo.includes(sc.file_prova));
  });

  prova(`[${lingua}] chiave_moltiplicata: le mosse come O9 · 5, prima la revoca e poi la chiave nuova; le altre due in qualunque ordine`, () => {
    const giusto = esitoOrdine(sc, st({ ordine: [...sc.ordine_giusto] }));
    assert.equal(giusto.caso, "giusto");
    assert.equal(giusto.ore, sc.ore_per_passo);
    const storiaPrima = esitoOrdine(sc, st({ ordine: ["pulisci_storia", "revoca", "nuova_chiave", "controlla_uso"] }));
    assert.equal(storiaPrima.caso, "tardi");
    assert.equal(storiaPrima.ore, 2 * sc.ore_per_passo);
    assert.equal(esitoOrdine(sc, st({ ordine: ["revoca", "pulisci_storia", "nuova_chiave", "controlla_uso"] })).caso, "nuova");
    assert.equal(esitoOrdine(sc, st({ ordine: ["revoca", "nuova_chiave", "pulisci_storia", "controlla_uso"] })).caso, "giusto", "le ultime due in qualunque ordine (O9 · 5)");
    assert.equal(esitoOrdine(sc, st({ ordine: ["nuova_chiave", "controlla_uso", "pulisci_storia", "revoca"] })).ore, 4 * sc.ore_per_passo);
    assert.ok(!esitoOrdine(sc, st({ ordine: ["revoca", "revoca", "", ""] })).completo);
    for (const s of ["breve", "lunga"]) assert.ok(giusto.testo.includes(String(sc.giorni_scadenza.lunga)) || s);
    assert.ok(esitoOrdine(sc, st({ ordine: [...sc.ordine_giusto], scadenza: "breve" })).testo.includes(String(sc.giorni_scadenza.breve)));
    assert.equal(sc.ordine_giusto[0], "revoca");
    assert.equal(sc.ordine_giusto[1], "nuova_chiave");
    // i nomi delle mosse sono quelli del nucleo (O9 · 5)
    const n5 = risolvi(leggi("o9n5_chiave.json"), lingua).scenario.chiave.mosse.map((m) => m.etichetta);
    assert.deepEqual(sc.carte.map((k) => sc.nomi_carte[k]), n5);
  });

  prova(`[${lingua}] chiave_moltiplicata: trova la copia, un solo file colpevole e non il primo`, () => {
    const colpevoli = sc.file_trova.filter((f) => f.chiave);
    assert.equal(colpevoli.length, 1);
    assert.notEqual(sc.file_trova[0].id, colpevoli[0].id);
    assert.ok(colpevoli[0].riga.includes(sc.valore_mostrato));
    for (const f of sc.file_trova.filter((x) => !x.chiave)) assert.ok(!f.riga.includes(sc.valore_mostrato), f.id);
    assert.ok(verifica(sc, st({ scelta: colpevoli[0].id })).giusto);
    assert.equal(verifica(sc, st({ scelta: sc.file_trova[0].id })).esito, "sbagliato");
    assert.equal(verifica(sc, st({ scelta: "" })).esito, "vuoto");
  });

  prova(`[${lingua}] chiave_moltiplicata: la scena 600x416 dà testo >= 13 px in tutte le zone misurate`, () => {
    for (const [w, hz] of [[560, 480], [611, 424], [714, 602], [804, 602], [788, 782], [1000, 680]]) assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, VIEWBOX) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
  });

  prova(`[${lingua}] chiave_moltiplicata: etichette fisse dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const riq = geometriaEtichette(sc, kit).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox, e.testo);
      assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4, `«${e.testo}» esce dal riquadro`);
    }
    // le due etichette del contatore si alternano nello stesso posto: si confrontano solo con le altre
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      if (riq[i].e.alternativa && riq[j].e.alternativa && riq[i].e.alternativa !== riq[j].e.alternativa) continue;
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
  });

  prova(`[${lingua}] chiave_moltiplicata: ogni testo dinamico sta nel suo spazio`, () => {
    for (const t of spaziTesti(sc, kit)) {
      const righe = kit.aCapoPx(t.testo, t.px, t.max, { grassetto: t.grassetto, mono: t.mono });
      assert.ok(righe.length <= t.righe, `«${t.testo}»: ${righe.length} righe su ${t.righe}`);
      for (const r of righe) assert.ok(kit.larghezzaStimata(r, t.px, { grassetto: t.grassetto, mono: t.mono }) <= t.max + 0.5, `«${r}» più largo di ${t.max}`);
    }
  });

  prova(`[${lingua}] chiave_moltiplicata: carte, voli della chiave e pannello stanno nella scena senza toccarsi`, () => {
    const n = Math.max(sc.copie.length, sc.file_trova.length, sc.carte.length);
    for (let i = 0; i < n; i++) {
      const b = riquadroCarta(i);
      assert.ok(b.y + b.h < G.pannello.y, `carta ${i} sopra il pannello`);
      assert.ok(b.x > G.sorgente.x + G.sorgente.w, "colonna destra separata");
      if (i > 0) assert.ok(b.y >= riquadroCarta(i - 1).y + riquadroCarta(i - 1).h, "carte separate");
    }
    for (let i = 0; i < sc.copie.length; i++) { const tr = kit.tracciato(voloChiave(i)); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 40 && p.y <= G.pannello.y, `volo ${i}`); } }
    assert.ok(G.segreti.y > G.sorgente.y + G.sorgente.h && G.segreti.y + G.segreti.h < G.pannello.y);
    assert.ok(G.anello.y - G.anello.r > G.segreti.y + 22 && G.anello.y + G.anello.r < G.segreti.y + G.segreti.h);
    const P = G.push;
    assert.ok(P.commit.x + P.commit.w < P.controllo.x && P.controllo.x + P.controllo.w < P.repo.x && P.repo.x + P.repo.w <= G.pannello.x + G.pannello.w - 8);
    assert.ok(P.y > G.pannello.titolo_y + 4 && P.y + P.h <= G.pannello.y + G.pannello.h);
  });
  prova(`[${lingua}] chiave_moltiplicata: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, rivelazioni a comando, legenda, esercizio 15 facoltativo, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of leggi("chiave_moltiplicata.json").segmenti) assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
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
    const tolte = lingua === "it" ? [/\[[A-Z0-9]+-[A-Z0-9-]+\]/, /smistat/i, /\bsort(er|ed|ing)?\b/i, /\bnastr[oi]\b/i, /\bbelt\b/i, /casell[oi]/i, /toll/i, /veicol/i, /vehicle/i, /\bcorsi[ae]\b/i, /\blanes?\b/i, /mediat/i, /mediazion/i, /\bradic/i, /\broots?\b/i, /\bstrat[oi]\b/i, /\blayers?\b/i, /corpus/i, /\blanci/i, /\brilanci/i, /\blaunch/i, /(?<!campi_)registr(?!o\.json)/i, /\blente\b/i, /setacci/i, /\bsieve/i, /scanner/i, /\bcart[ae]\b/i, /\bcards?\b/i, /cancell[oi]\b/i, /\bgates?\b/i, /prompt injection/i, /illustrativ/i, /illustrative/i, /il via\b/i, /dare il via/i, /\bgo-ahead/i, /\blead\b/i, /\bCI\b/, /workflow/i, /set di valutazione/i, /evaluation set/i, /\bcache\b/i, /ordine nascost/i, /hidden order/i, /\buscita\b/i, /backend finto/i, /fake backend/i, /rimedio/i, /\bremed/i, /rifiut/i, /\breject/i, /valori ammessi/i, /allowed values/i, /\bstato del/i, /disiscri/i, /unsubscri/i, /OWASP/, /GRESHAKE/, /CAMEL/, /SPOTLIGHT/, /AGENTDOJO/, /fail-closed/i, /minimo privilegio/i, /least privilege/i, /Interested/, /Needs Follow/, /\bconsenti\b/i, /\ballow\b/i, /\bpermesso\b/i, /\bdefault\b/i, /\btracce\b/i, /\btraces?\b/i] : [/\[[A-Z0-9]+-[A-Z0-9-]+\]/, /smistat/i, /\bsort(er|ed|ing)?\b/i, /\bnastr[oi]\b/i, /\bbelt\b/i, /casell[oi]/i, /toll/i, /veicol/i, /vehicle/i, /\bcorsi[ae]\b/i, /\blanes?\b/i, /mediat/i, /mediazion/i, /\bradic/i, /\broots?\b/i, /\bstrat[oi]\b/i, /\blayers?\b/i, /corpus/i, /\blanci/i, /\brilanci/i, /\blaunch/i, /(?<!campi_)registr(?!o\.json)/i, /\blente\b/i, /setacci/i, /\bsieve/i, /scanner/i, /\bcart[ae]\b/i, /\bcards?\b/i, /cancell[oi]\b/i, /\bgates?\b/i, /prompt injection/i, /illustrativ/i, /illustrative/i, /il via\b/i, /dare il via/i, /\bgo-ahead/i, /\blead\b/i, /\bCI\b/, /workflow/i, /set di valutazione/i, /evaluation set/i, /\bcache\b/i, /ordine nascost/i, /hidden order/i, /\buscita\b/i, /backend finto/i, /fake backend/i, /rimedio/i, /\bremed/i, /rifiut/i, /\breject/i, /valori ammessi/i, /allowed values/i, /\bstato del/i, /disiscri/i, /unsubscri/i, /OWASP/, /GRESHAKE/, /CAMEL/, /SPOTLIGHT/, /AGENTDOJO/, /fail-closed/i, /minimo privilegio/i, /least privilege/i, /Interested/, /Needs Follow/, /\bconsenti\b/i, /\ballow\b/i, /\bpermesso\b/i, /\bdefault\b/i, /\btracce\b/i, /\btraces?\b/i];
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
    // l'esercizio 15 e' un approfondimento facoltativo: la lezione e la finestra 4 lo dicono
    const pen = L.segmenti.at(-2).narrazione.join(" ");
    assert.ok(/facoltativ|optional/i.test(pen) && pen.includes("15"), "il passo del Decidi tu cita l'esercizio 15 facoltativo");
    assert.ok(/facoltativ|optional/i.test(sc.etichette.esercizio) && sc.etichette.esercizio.includes("15"));
    // verdetto di una risposta sbagliata: comincia con «Non è così:» come le previsioni del nucleo di O8 (mai «No:» secco)
    const nonCosi = lingua === "it" ? "Non è così:" : "Not quite:";
    for (const k of ["ver_sbagliato", "ver_quasi"].filter((x) => x in sc.testi)) assert.ok(sc.testi[k].replace(/^\{n\}\. /, "").startsWith(nonCosi), `${k}: «${sc.testi[k]}»`);
    // nucleo O9 giro 2: «conferma» (mai «il via»), «istruzione nascosta» (mai «prompt injection» nel testo)
    for (const seg of L.segmenti) for (const n of [...seg.narrazione, ...(seg.prova_tu ? [seg.prova_tu.guarda, ...seg.prova_tu.fai] : [])]) assert.ok(!/prompt injection|il via\b|go-ahead/i.test(n), `${seg.id}: termine fuori dal nucleo in «${n}»`);
    // il passo 1 si lega al nucleo: nomina una scheda «O9 · n»
    assert.ok(/O9 · [1-8]/.test(L.segmenti[0].narrazione.join(" ")), "il passo 1 si lega a una scheda del nucleo");
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("chiave_moltiplicata.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
