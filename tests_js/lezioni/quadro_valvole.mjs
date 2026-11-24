// Prove della lezione PO6.3 "Segreti e porte: i casi rari" (approfondimento C di O6; logica e geometria pure, entrambe le lingue).
import { nomeValido, flussi, esitoValvole, accessi, vedonoContatti, esitoPorte, verifica, indiciRisposte, geometriaEtichette, riquadroEtichetta, limiti, tracciatoTubo, tracciatoStoria, tracciatoVisita, riquadroFonte, VIEWBOX } from "../../webapp/animazioni/quadro_valvole.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "quadro_valvole: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("quadro_valvole.json"), lingua);
  const sc = L.scenario;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d) => ({ ...base, ...d });
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = lingua === "it" ? "finestra" : "window";

  prova(`[${lingua}] quadro_valvole: segmenti validi, stesse chiavi, comandi esistenti, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const s of L.segmenti) {
      assert.equal(Object.keys(s.stato_animazione).sort().join(), chiavi, s.id);
      for (const c of s.stato_animazione.comandi) assert.ok(sc.comandi.some((x) => x.id === c), `${s.id}: ${c}`);
      assert.ok(flussi(sc, s.stato_animazione).length >= 2);
      if (s.id !== "riassunto") assert.ok(s.prova_tu && new RegExp(`${W} [1-4]`, "i").test(s.prova_tu.dove), s.id);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(!L.segmenti.at(-1).prova_tu);
    assert.ok(L.segmenti.length - 1 >= 4 && L.segmenti.length - 1 <= 6);
  });

  prova(`[${lingua}] quadro_valvole: regole dei nomi dallo scenario (come nella documentazione)`, () => {
    assert.ok(nomeValido(sc, "GROQ_API_KEY"));
    assert.ok(!nomeValido(sc, "GITHUB_GROQ_KEY"));
    assert.ok(!nomeValido(sc, "github_groq_key"), "maiuscole e minuscole non contano");
    assert.ok(!nomeValido(sc, "1GROQ_KEY"));
    assert.ok(!nomeValido(sc, "GROQ-KEY"));
    for (const v of sc.comandi.find((c) => c.id === "nome").valori) assert.ok(narr("nomi").includes(v.v) || narr("nomi").includes(sc.regole_nomi.prefisso_vietato), v.v);
  });

  prova(`[${lingua}] quadro_valvole: dove, quando e come si chiama il segreto cambiano l'arrivo`, () => {
    const fin = (s) => flussi(sc, s).find((f) => f.id === "segreto").fine;
    assert.equal(fin(st({ dove: "personale" })), "entra");
    assert.equal(fin(st({ dove: "file" })), "file");
    assert.ok(esitoValvole(sc, st({ dove: "file" })).chiaveNelRepo);
    assert.equal(esitoValvole(sc, st({ dove: "file" })).classe, "errore");
    assert.equal(fin(st({ dove: "nessuno" })), "vuoto");
    assert.equal(fin(st({ momento: "dopo", riavviato: false })), "attesa");
    assert.equal(fin(st({ momento: "dopo", riavviato: true })), "entra");
    assert.equal(fin(st({ nome: "GITHUB_GROQ_KEY" })), "rifiutato");
    assert.equal(fin(st({ nome: "1GROQ_KEY" })), "rifiutato");
    const scontro = flussi(sc, st({ conflitto: true }));
    assert.equal(scontro.find((f) => f.id === "org").fine, "scontro");
    assert.equal(scontro.find((f) => f.id === "repo").fine, "entra", "vince il repo, il livello piu' basso");
    // il controllo dei segreti e' quello del nucleo (segreto.py): presente o assente, mai il valore (niente «echo» di un segreto)
    for (const s of [st({}), st({ dove: "file" }), st({ dove: "nessuno" }), st({ nome: "1GROQ_KEY" }), st({ momento: "dopo" }), st({ conflitto: true })]) {
      for (const f of flussi(sc, s).filter((x) => x.id !== "libera")) {
        assert.ok(f.righe.every((r) => !/echo/.test(r.testo)), `${f.id}: echo di un segreto`);
        for (const r of f.righe.filter((x) => x.tipo !== "cmd")) assert.ok(/: (presente|assente)\b/.test(r.testo) && !/gsk_|tok_|•/.test(r.testo), r.testo);
      }
    }
    assert.ok(sc.testi.cmd_controllo.includes("segreto.py"));
    // la variabile non segreta passa sempre dal file e resta verde
    for (const s of [st({}), st({ dove: "file" })]) assert.equal(flussi(sc, s)[0].righe.at(-1).tipo, "ok");
  });

  prova(`[${lingua}] quadro_valvole: porte, visitatori e contatore (privata = solo tu)`, () => {
    assert.equal(vedonoContatti(sc, st({ vis_8000: "private", vis_8025: "private" })), 1);
    assert.equal(vedonoContatti(sc, st({ vis_8000: "org", vis_8025: "private" })), 2);
    assert.equal(vedonoContatti(sc, st({ vis_8000: "public", vis_8025: "private" })), 3);
    assert.equal(esitoPorte(sc, st({ vis_8000: "public" })).classe, "errore");
    assert.equal(esitoPorte(sc, st({})).classe, "ok");
    assert.equal(esitoPorte(sc, st({})).righe[0].includes(sc.testi.chi_1), true, "con una persona si usa il singolare");
    assert.ok(accessi(sc, st({})).find((a) => a.id === "tu").porte.every((p) => p.entra));
    assert.ok(esitoPorte(sc, st({ attributi: false })).righe.length === 2);
  });

  prova(`[${lingua}] quadro_valvole: il «Prova tu» non anticipa il risultato`, () => {
    const vietati = Object.keys(sc.testi).filter((k) => k.startsWith("esito_") || k.startsWith("val_")).map((k) => sc.testi[k].split("{")[0].trim()).filter((x) => x.length > 6 && !sc.comandi.some((c) => c.etichetta.startsWith(x))); // i nomi dei comandi non anticipano niente
    for (const s of L.segmenti.filter((x) => x.prova_tu)) for (const v of vietati) assert.ok(![...s.prova_tu.fai, s.prova_tu.guarda].join(" ").includes(v), `${s.id}: «${v}»`);
  });

  prova(`[${lingua}] quadro_valvole: Decidi tu senza sequenze indovinabili e riscontro completo`, () => {
    const idx = indiciRisposte(sc);
    const n = sc.risposte.length;
    assert.ok(idx.every((x) => x >= 0));
    for (let k = 0; k < n; k++) assert.ok(idx.some((x, i) => x !== (i + k) % n), `scorrimento ${k}`);
    assert.equal(new Set(idx).size, idx.length);
    for (const a of sc.risposte) assert.ok(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, a.id])) })).giuste <= 1);
    assert.equal(verifica(sc, st({ scelte: Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore])) })).giuste, sc.casi.length);
    assert.equal(verifica(sc, st({ scelte: { [sc.casi[0].id]: sc.casi[0].migliore } })).sintesi, kit.riempi(sc.testi.ver_punteggio_1, { totali: sc.casi.length }));
    for (const c of sc.casi) { assert.ok(["valvole", "porte"].includes(c.vista)); for (const k of Object.keys(c.dopo)) assert.ok(k in base, `${c.id}: ${k}`); }
  });

  const varianti = [st({}), st({ nome: "GITHUB_GROQ_KEY" }), st({ dove: "file", conflitto: true }), st({ momento: "dopo" })];
  for (const vista of ["valvole", "porte", "decidi"]) prova(`[${lingua}] quadro_valvole (${vista}): testo in scena >= ${kit.TIPO.min_viewbox} unita', dentro i riquadri, senza sovrapposizioni`, () => {
    for (const vc of vista === "decidi" ? ["valvole", "porte"] : [null]) {
      const et = geometriaEtichette(sc, kit, st({ vista, vista_caso: vc }));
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

  prova(`[${lingua}] quadro_valvole: righe del terminale, tessere, contatore e tracciati stanno nella scena`, () => {
    const Lt = limiti().terminale;
    for (const s of [...varianti, st({ dove: "nessuno", conflitto: true }), st({ momento: "dopo", riavviato: true, conflitto: true, nome: "1GROQ_KEY" })]) {
      const righe = flussi(sc, s).flatMap((f) => f.righe);
      assert.ok(righe.length <= Lt.righe);
      for (const r of righe) assert.ok(kit.larghezzaStimata(r.testo, Lt.px, { mono: true }) <= Lt.max, `«${r.testo}»`);
    }
    for (const v of sc.comandi.find((c) => c.id === "nome").valori) assert.ok(kit.larghezzaStimata(v.v, 14, { mono: true }) + 16 <= limiti().tessera.max);
    assert.ok(limiti().numero_x(kit, sc.etichette) + kit.larghezzaStimata("3", 26, { grassetto: true }) <= VIEWBOX.w - 4);
    const tutti = [tracciatoStoria(), ...sc.fonti.map((_, i) => tracciatoTubo(i))];
    for (let j = 0; j < sc.visitatori.length; j++) for (let i = 0; i < sc.porte.length; i++) tutti.push(tracciatoVisita(j, i));
    for (const sg of tutti) { const tr = kit.tracciato(sg); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 0 && p.x <= VIEWBOX.w && p.y >= 0 && p.y <= VIEWBOX.h); } }
    // la scia verso la storia non attraversa le sorgenti 2-4
    const tS = kit.tracciato(tracciatoStoria());
    for (let k = 0; k <= 40; k++) { const p = tS.punto(k / 40); for (let i = 1; i < sc.fonti.length; i++) { const r = riquadroFonte(i); assert.ok(!(p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h), "scia sulla sorgente"); } }
  });

  prova(`[${lingua}] quadro_valvole: nessun segnaposto aperto, nessun testo vuoto`, () => {
    const testi = [];
    const raccogli = (x) => { if (typeof x === "string") testi.push(x); else if (Array.isArray(x)) x.forEach(raccogli); else if (x && typeof x === "object") Object.values(x).forEach(raccogli); };
    raccogli(L.segmenti); raccogli(sc.casi); raccogli(sc.risposte);
    for (const t of testi) { assert.ok(t.trim().length > 0); assert.ok(!/\{\w+\}/.test(t), `«${t}»`); }
    for (const s of varianti) for (const t of [...esitoValvole(sc, s).righe, ...esitoPorte(sc, s).righe]) assert.ok(!/\{\w+\}|undefined|NaN/.test(t), t);
  });
  prova(`[${lingua}] quadro_valvole: regole degli approfondimenti (Prova tu in tre parti con «Guarda» a domanda, nomi fra «» presenti nella scena, niente sigle di fonti, parole tolte, nessun numero del piano nel testo, rivelazioni a comando, legenda, limite di parole)`, () => {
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
    for (const vista of ["valvole", "porte"]) {
      assert.ok(Array.isArray(sc.legenda[vista]) && sc.legenda[vista].length >= 1, `legenda della vista ${vista}`);
      for (const r of sc.legenda[vista]) assert.ok(r.segno && r.significa, `legenda ${vista}: riga incompleta`);
    }
    // l'esercizio 12 è un approfondimento facoltativo: la lezione lo dice
    assert.ok(/facoltativ|optional/i.test(L.segmenti.at(-2).narrazione.join(" ")) && L.segmenti.at(-2).narrazione.join(" ").includes(String(sc.esercizio.numero)));
    // tracciatura interna: ogni frase della narrazione ha la sua voce, e nessuna sigla esce dal campo interno
    const grezza = leggi("quadro_valvole.json");
    for (const seg of grezza.segmenti) seg.narrazione.forEach((n, i) => {
      const v = grezza.fonti.filter((f) => f.segmento === seg.id && f.campo === "narrazione" && f.indice === i);
      assert.equal(v.length, 1, `${seg.id}[${i}]: voce di fonte`);
      assert.ok(n.it.includes(v[0].inizio), `${seg.id}[${i}]: inizio non trovato`);
      assert.equal(v[0].tipo === "fatto", v[0].fonti.length > 0);
    });
  });

}
