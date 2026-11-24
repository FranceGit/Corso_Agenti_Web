// Prove della lezione PO6.4 "Avvio veloce: fasi e prebuild" (approfondimento D di O6; logica e geometria pure, entrambe le lingue).
import { fasiInOrdine, creazione, contatori, esitoNastro, squadra, verifica, indiciRisposte, geometriaEtichette, riquadroEtichetta, riquadroFase, riquadroTessera, fermata, tracciatoRamo, tracciatoMain, tracciatoLive, VIEWBOX } from "../../webapp/animazioni/linea_partenza.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "linea_partenza: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("linea_partenza.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = lingua === "it" ? "finestra" : "window";

  prova(`[${lingua}] linea_partenza: segmenti validi, stesse chiavi, comandi esistenti, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      for (const c of s.stato_animazione.comandi) assert.ok(sc.comandi.some((x) => x.id === c), `${s.id}: ${c}`);
      assert.ok(creazione(sc, s.stato_animazione).tempo > 0);
      if (s.id !== "riassunto") assert.ok(s.prova_tu && new RegExp(`${W} [1-4]`, "i").test(s.prova_tu.dove), s.id);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(!L.segmenti.at(-1).prova_tu);
  });

  prova(`[${lingua}] linea_partenza: fasi del ciclo di vita come nella documentazione (prebuild fino a updateContentCommand)`, () => {
    const f = fasiInOrdine(sc).map((x) => x.id);
    assert.deepEqual(f, ["onCreateCommand", "updateContentCommand", "postCreateCommand", "postStartCommand", "postAttachCommand"]);
    assert.deepEqual(sc.fasi.filter((x) => x.prebuild).map((x) => x.id), ["onCreateCommand", "updateContentCommand"]);
    for (const id of f) assert.ok(narr("fasi").includes(id) || narr("fallimento").includes(id) || narr("prebuild").includes(id), id);
    assert.ok(narr("prebuild").includes("updateContentCommand") && narr("prebuild").includes("postCreateCommand"));
    for (const l of sc.lavori) for (const id of f) assert.ok(l.fasi[id] && ["ok", "avviso", "errore"].includes(l.fasi[id][0]), `${l.id}/${id}`);
  });

  prova(`[${lingua}] linea_partenza: un comando che fallisce spegne quelli dopo`, () => {
    const c = creazione(sc, st({ fallisce: true, requisiti: "onCreateCommand" }));
    assert.equal(c.fallito.fase, "onCreateCommand");
    const dopo = c.fasi.slice(1);
    assert.ok(dopo.every((f) => f.stato === "saltata" && f.lavori.every((l) => l.stato === "saltato")));
    assert.equal(c.classe, "errore");
    const tardi = creazione(sc, st({ fallisce: true, requisiti: "postStartCommand" }));
    assert.ok(tardi.fasi.slice(0, 3).every((f) => f.stato === "fatta"));
    assert.equal(tardi.fasi.find((f) => f.id === "postAttachCommand").stato, "saltata");
  });

  prova(`[${lingua}] linea_partenza: CRM alla creazione = spento dopo il riavvio; prebuild e soglia dallo scenario`, () => {
    assert.equal(creazione(sc, st({ crm: "postCreateCommand" })).classe, "errore");
    assert.equal(creazione(sc, st({})).classe, "ok", "la disposizione di partenza e' quella giusta");
    const piccolo = creazione(sc, st({ prebuild: true, repo: "piccolo" }));
    const grande = creazione(sc, st({ prebuild: true, repo: "grande" }));
    assert.ok(!piccolo.conviene && grande.conviene, "conviene solo sopra la soglia");
    assert.ok(piccolo.con < piccolo.senza && grande.con < grande.senza);
    assert.equal(contatori(sc, st({ prebuild: false })), null);
    const k = contatori(sc, st({ prebuild: true, repo: "grande" }));
    assert.equal(k.minuti, sc.tempi.minuti_actions.grande);
    assert.equal(k.risparmio, grande.senza - grande.con);
    assert.ok(creazione(sc, st({ requisiti: "postStartCommand" })).riavvio > creazione(sc, st({})).riavvio, "requisiti in postStart rallentano ogni avvio");
    const e = esitoNastro(sc, st({ prebuild: true, repo: "piccolo" }), true);
    assert.ok(e.righe.some((r) => r.testo.includes(String(sc.tempi.soglia_secondi))));
  });

  prova(`[${lingua}] linea_partenza: squadra con rami e PR, tutti su main = conflitto, sessione condivisa`, () => {
    assert.equal(squadra(sc, st({ modo: "rami" })).pr, sc.persone.length);
    assert.ok(squadra(sc, st({ modo: "main" })).conflitto);
    assert.equal(squadra(sc, st({ modo: "main" })).classe, "errore");
    assert.equal(squadra(sc, st({ live_share: true })).righe.length, 2);
  });

  prova(`[${lingua}] linea_partenza: il «Prova tu» non anticipa il risultato`, () => {
    const vietati = Object.keys(sc.testi).filter((k) => k.startsWith("esito_")).map((k) => sc.testi[k].split("{")[0].trim()).filter((x) => x.length > 8);
    for (const s of L.segmenti.filter((x) => x.prova_tu)) for (const v of vietati) assert.ok(![...s.prova_tu.fai, s.prova_tu.guarda].join(" ").includes(v), `${s.id}: «${v}»`);
  });

  prova(`[${lingua}] linea_partenza: Decidi tu senza sequenze indovinabili e riscontro completo`, () => {
    const idx = indiciRisposte(sc);
    const n = sc.risposte.length;
    assert.ok(idx.every((x) => x >= 0));
    for (let k = 0; k < n; k++) assert.ok(idx.some((x, i) => x !== (i + k) % n), `scorrimento ${k}`);
    assert.equal(new Set(idx).size, idx.length);
    for (const a of sc.risposte) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, a.id])) })).giuste <= 1);
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
    assert.equal(verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].migliore } })).sintesi, kit.riempi(sc.testi.ver_punteggio_1, { totali: sc.casi.length }));
    for (const c of sc.casi) for (const k of Object.keys(c.dopo)) assert.ok(k in base, `${c.id}: ${k}`);
  });

  for (const vista of ["nastro", "squadra", "decidi"]) prova(`[${lingua}] linea_partenza (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unita', dentro i riquadri, senza sovrapposizioni`, () => {
    for (const vc of vista === "decidi" ? ["nastro", "squadra"] : [null]) {
      const et = geometriaEtichette(sc, kit, st({ vista, vista_caso: vc }));
      // in ogni stazione si vede un lavoro per riga: le etichette dei lavori di stazioni diverse non si toccano
      const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
      for (const { e, b } of riq) {
        assert.ok(e.px >= kit.TIPO.min_viewbox, `«${e.testo}»`);
        assert.ok(b.x0 >= 2 && b.x1 <= VIEWBOX.w - 2 && b.y0 >= 0 && b.y1 <= VIEWBOX.h, `«${e.testo}» fuori`);
        if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 2 && b.x1 <= e.riquadro.x1 - 2 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
      }
      for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
        if (riq[i].e.alternativa && riq[i].e.alternativa === riq[j].e.alternativa) continue;
        const a = riq[i].b, c = riq[j].b;
        assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
      }
    }
  });

  prova(`[${lingua}] linea_partenza: tessere nelle stazioni, fermate sul nastro, tracciati nella scena`, () => {
    for (const f of fasiInOrdine(sc)) {
      const r = riquadroFase(f);
      for (let k = 0; k < sc.lavori.length; k++) { const t = riquadroTessera(f, k); assert.ok(t.y + t.h <= r.y + r.h - 2 && t.x + t.w <= r.x + r.w, `${f.id}/${k}`); }
      const p = fermata(f);
      assert.ok(p.x > r.x && p.x < r.x + r.w);
    }
    const tutti = [tracciatoLive(), ...sc.persone.flatMap((_, j) => [tracciatoRamo(j), tracciatoMain(j)])];
    for (const sg of tutti) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h); } }
  });

  prova(`[${lingua}] linea_partenza: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.casi); raccogli(sc.risposte); raccogli(sc.lavori);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `«${t}»`); }
    for (const s of [st({}), st({ fallisce: true }), st({ prebuild: true, repo: "grande" }), st({ crm: "onCreateCommand", benvenuto: "postStartCommand" })]) for (const r of esitoNastro(sc, s, true).righe) assert.ok(!/\{\w+\}|undefined|NaN/.test(r.testo), r.testo);
  });
  prova(`[${lingua}] linea_partenza: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, nessun numero del piano nel testo, rivelazioni a comando, legenda, limite di parole)`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(sc);
    const scena = new Set(testi);
    let parole = 0;
    const conta = (x) => { parole += x.split(/\s+/).filter(Boolean).length; };
    for (const seg of L.segmenti) {
      assert.ok(!("prova" in seg), `${seg.id}: «Prova tu» in forma di testo`);
      seg.narrazione.forEach(conta);
      if (seg.id === "riassunto") { assert.ok(!seg.prova_tu); continue; }
      const p = seg.prova_tu;
      assert.ok(p && p.dove && Array.isArray(p.fai) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu incompleto`);
      assert.ok(/finestra|window/i.test(p.dove), `${seg.id}: «dove» senza finestra`);
      assert.ok(p.guarda.includes("?"), `${seg.id}: il «Guarda» non è una domanda`);
      [p.dove, p.guarda, ...p.fai].forEach(conta);
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(scena.has(m[1]), `${seg.id}: «${m[1]}» non è un testo della scena`);
    }
    assert.ok(L.segmenti.some((x) => x.narrazione.some((n) => n.startsWith("• "))), "almeno un elenco puntato nella lezione");
    assert.ok(parole <= 500, `${parole} parole: il limite degli approfondimenti è 500 per lingua`);
    raccogli([L.titolo, L.sottotitolo, L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu])]);
    const tolte = lingua === "it" ? [/valigi/i, /scintill/i, /serbatoi/i, /valvol/i, /tubatur/i, /tesser/i, /\bnastr[oi]\b/i, /gettone/i, /capannone/i, /\bgocci/i, /\bgir[aoi]\b/i, /\bgirano\b/i, /riavvi/i, /Live Share/, /Mailpit/, /MailHog/, /\bTeam\b/, /Enterprise/, /GitHub Actions/, /verificat[ae] il/i, /nessun addebito/i, /\bbudget\b/i, /Needs\sFollow/, /Not Interested/, /smistatore/i, /classificatore/i, /adottato/i, /\bversion[ei]\b/i, /segret[oi] personal/i, /laboratorio in cloud/i, /\bscontro\b/i, /\bfeature\b/i] : [/suitcase/i, /\bsparks?\b/i, /\btanks?\b/i, /\bvalves?\b/i, /\bpipes?\b/i, /\btiles?\b/i, /\bbelt\b/i, /\bshed\b/i, /\bdrops?\b/i, /restart/i, /Live Share/, /Mailpit/, /MailHog/, /\bTeam\b/, /Enterprise/, /GitHub Actions/, /checked on/i, /no charge/i, /\bbudget\b/i, /Needs\sFollow/, /Not Interested/, /(?<!-)\bversions?\b/i, /personal secret/i, /lab in the cloud/i];
    for (const t of testi.filter((x) => !/^[a-z0-9_]+$/.test(x)).map((x) => x.replace(/\{\w+\}/g, ""))) { // gli identificativi interni (id, ruoli di colore) non sono testo visibile
      assert.ok(!/\[[A-Z][A-Z0-9]*-[A-Z0-9-]+\]/.test(t), `sigla di fonte in «${t}»`);
      assert.ok(!/^[A-Z][A-Z0-9]*(-[A-Z0-9]+)+$/.test(t), `sigla di fonte fra i dati dello scenario: «${t}»`);
      for (const rx of tolte) assert.ok(!rx.test(t), `parola tolta ${rx} in «${t}»`);
    }
    // regola del lotto 2: nessun numero del piano come fatto. La quota d'esempio sta solo nello scenario (letta dalle scene
    // e dichiarata «valore d'esempio»): il testo della lezione non la scrive, ne' scrive le ore che ne derivano
    const P = sc.piano_gratuito;
    assert.ok(!("verificato_il" in P) && !("fonte" in P), "la quota d'esempio non porta data ne' sigla");
    const testo = L.segmenti.map((x) => [x.titolo, x.narrazione, x.prova_tu ? [x.prova_tu.guarda, ...x.prova_tu.fai] : []]).flat(3).join(" ");
    const derivati = [P.ore_core, ...P.macchine.map((m) => Math.floor(P.ore_core / m.molt))];
    for (const n of derivati) assert.ok(!new RegExp(`(^|[^\\d.,])${n}([^\\d]|$)`).test(testo), `il testo scrive il numero ${n}, che viene dalla quota d'esempio`);
    assert.ok(!new RegExp(`(^|\\D)${P.gb_mese} ?GB`).test(testo), "il testo scrive lo spazio d'esempio");
    // «Decidi tu»: le spiegazioni escono una per pressione, con questi tre testi
    assert.ok(sc.etichette.controlla && sc.etichette.prossima && sc.etichette.rivelate_tutte);
    assert.ok(/\{n\}/.test(sc.testi.rivelate) && /\{totale\}/.test(sc.testi.rivelate) && sc.testi.rivelate.includes(sc.etichette.prossima));
    const decidi = L.segmenti.at(-2).prova_tu.fai.join(" ");
    assert.ok(decidi.includes(`«${sc.etichette.controlla}»`) && decidi.includes(`«${sc.etichette.prossima}»`), "il «Prova tu» del Decidi tu nomina i due comandi");
    // legenda: una voce per ogni vista della scena (anche quelle che il «Decidi tu» mostra), con almeno una riga
    for (const vista of ["nastro", "squadra"]) {
      assert.ok(Array.isArray(sc.legenda[vista]) && sc.legenda[vista].length >= 1, `legenda della vista ${vista}`);
      for (const r of sc.legenda[vista]) assert.ok(r.segno && r.significa, `legenda ${vista}: riga incompleta`);
    }
    // l'esercizio 12 è un approfondimento facoltativo: la lezione lo dice
    assert.ok(/facoltativ|optional/i.test(L.segmenti.at(-2).narrazione.join(" ")) && L.segmenti.at(-2).narrazione.join(" ").includes(String(sc.esercizio.numero)));
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("linea_partenza.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
