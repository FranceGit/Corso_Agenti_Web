// Prove della lezione PO6.3 "Il quadro delle valvole" (logica e geometria pure, entrambe le lingue).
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
      if (s.id !== "riassunto") assert.ok(s.prova && new RegExp(`${W} [1-4]`).test(s.prova), s.id);
    }
    assert.equal(L.segmenti.at(-1).id, "riassunto");
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    assert.ok(!L.segmenti.at(-1).prova);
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
    const vietati = Object.keys(sc.testi).filter((k) => k.startsWith("esito_") || k.startsWith("val_")).map((k) => sc.testi[k].split("{")[0].trim()).filter((x) => x.length > 6);
    for (const s of L.segmenti.filter((x) => x.prova)) for (const v of vietati) assert.ok(!s.prova.includes(v), `${s.id}: «${v}»`);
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
}
