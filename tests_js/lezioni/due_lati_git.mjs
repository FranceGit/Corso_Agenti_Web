// Prove della lezione PO0.6 "GitHub e repo" (logica e geometria pure, entrambe le lingue). La regola che conta: dopo
// ogni comando si sa che cosa cambia sul tuo computer e che cosa cambia su GitHub.
import {
  commitDi, fileDi, valida, applicaComando, esito, zona, rigaIn, testoCommit, lato, geometriaEtichette, riquadroEtichetta, limiti, FORMATI,
} from "../../webapp/animazioni/due_lati_git.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  const grezza = leggi("due_lati_git.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario, E = sc.etichette, T = sc.testi;
  const Fu = FORMATI.unico, VB = Fu.vb;
  const base = { ...L.segmenti[0].stato_animazione };
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(t);
  const due = (t) => kit.aCapoPx(t, 14, limiti().banda.max, { grassetto: true }).length <= 2;
  const parole = (seg) => seg.narrazione.join(" ").split(/\s+/).length
    + (seg.prova_tu ? [seg.prova_tu.dove, seg.prova_tu.guarda, ...seg.prova_tu.fai].join(" ").split(/\s+/).length : 0);
  const nomiCmd = { [E.modifica]: "modifica", [E.git_add]: "add", [E.git_commit]: "commit", [E.git_push]: "push", [E.collega]: "collega", [E.git_pull]: "pull" };
  const lati = (s) => ({ tuo: { lavoro: s.lavoro, pronti: s.pronti, commit: s.locali.join() }, github: s.remoti.join() });

  prova(`[${lingua}] due_lati_git: passi, stesse chiavi, riassunto in 3 frasi, ≤ 250 parole, comandi esistenti`, () => {
    assert.equal(grezza.pillola, "PO0.6");
    assert.deepEqual(L.segmenti.map((x) => x.id), ["repo", "add_commit", "push_pull", "riassunto"]);
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) { assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id); valida(sc, seg.stato_animazione); }
    assert.equal(L.segmenti.at(-1).narrazione.length, 3);
    const n = L.segmenti.reduce((k, s) => k + parole(s), 0);
    assert.ok(n <= 250, `${n} parole`);
    for (const seg of L.segmenti.slice(0, -1)) {
      assert.equal(seg.stato_animazione.passo, seg.id);
      assert.ok(/\b(finestra|window) 3\b/i.test(seg.prova_tu.dove));
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(m[1] in nomiCmd, `${seg.id}: «${m[1]}»`);
    }
  });

  prova(`[${lingua}] due_lati_git: ogni «Prova tu», eseguito dal suo stato, porta allo stato seguente (e il riassunto è la fine)`, () => {
    const finali = [];
    for (const seg of L.segmenti.slice(0, -1)) {
      let st = { ...seg.stato_animazione };
      for (const f of seg.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) {
        const r = applicaComando(sc, st, nomiCmd[m[1]]);
        // PILOTA-INTEGRAZIONE (studente simulato): il push rifiutato si fa VEDERE, ma solo nel passo il cui testo lo spiega
        const spiegaRifiuto = seg.narrazione.some((x) => /rifiuta|refuses/.test(typeof x === "string" ? x : x[lingua]));
        if (r.rifiutato && spiegaRifiuto) { assert.equal(r.esito, "male"); continue; }
        assert.notEqual(r.esito, "male", `${seg.id}: «${m[1]}» rifiutato`);
        assert.equal(r.esito, "ok", `${seg.id}: «${m[1]}» non fa niente`);
        st = { ...st, lavoro: r.lavoro, pronti: r.pronti, locali: r.locali, remoti: r.remoti };
      }
      finali.push(st);
    }
    const ultimo = L.segmenti.at(-1).stato_animazione;
    assert.deepEqual(lati(finali.at(-1)), lati(ultimo));
  });

  prova(`[${lingua}] due_lati_git: git add e git commit cambiano solo il tuo computer; push e pull spostano i commit fra i lati`, () => {
    const A = sc.commit[0].id;
    let st = { ...base };
    const passo = (cmd) => { const r = applicaComando(sc, st, cmd); const prima = st; st = { ...st, lavoro: r.lavoro, pronti: r.pronti, locali: r.locali, remoti: r.remoti }; return { r, prima }; };
    let x = passo("modifica");
    assert.equal(x.r.testo, T.modificato);
    assert.deepEqual(st.remoti, x.prima.remoti, "modifica: GitHub non cambia");
    assert.ok(st.lavoro && !st.pronti);
    x = passo("add");
    assert.ok(!st.lavoro && st.pronti);
    assert.deepEqual(st.remoti, [A], "add: GitHub non cambia");
    assert.deepEqual(st.locali, [A], "add: nessun commit");
    x = passo("commit");
    assert.deepEqual(st.locali, [A, sc.commit_tuoi[0]]);
    assert.deepEqual(st.remoti, [A], "commit: GitHub non cambia");
    assert.ok(x.r.testo.includes(commitDi(sc, sc.commit_tuoi[0]).messaggio));
    // i file: dopo il commit il tuo computer ha la nuova stesura di note.txt, GitHub quella vecchia
    assert.notEqual(fileDi(sc, st.locali)[sc.file_modificato], fileDi(sc, st.remoti)[sc.file_modificato]);
    x = passo("push");
    assert.deepEqual(st.remoti, st.locali, "push: GitHub riceve il commit");
    assert.ok(x.r.testo.includes("1"));
    x = passo("collega");
    assert.ok(st.remoti.includes(sc.commit_collega) && !st.locali.includes(sc.commit_collega));
    assert.ok(fileDi(sc, st.remoti)["elenco.txt"] && !fileDi(sc, st.locali)["elenco.txt"], "il file del collega c'è solo su GitHub");
    x = passo("pull");
    assert.ok(st.locali.includes(sc.commit_collega));
    assert.deepEqual(fileDi(sc, st.locali), fileDi(sc, st.remoti), "dopo pull i due lati hanno gli stessi file");
  });

  prova(`[${lingua}] due_lati_git: casi a vuoto e push rifiutato quando GitHub ha un commit che non hai`, () => {
    const A = sc.commit[0].id;
    const vuoto = { ...base };
    for (const [cmd, t] of [["add", T.add_vuoto], ["commit", T.commit_vuoto], ["push", T.push_niente], ["pull", T.pull_niente]]) {
      const r = applicaComando(sc, vuoto, cmd);
      assert.equal(r.testo, t, cmd);
      assert.deepEqual([r.locali, r.remoti], [vuoto.locali, vuoto.remoti], `${cmd} a vuoto non cambia niente`);
    }
    assert.equal(applicaComando(sc, { ...vuoto, lavoro: true }, "modifica").testo, T.gia_modificato);
    assert.equal(applicaComando(sc, { ...vuoto, remoti: [A, sc.commit_collega] }, "collega").testo, T.collega_gia);
    const div = { ...vuoto, locali: [A, sc.commit_tuoi[0]], remoti: [A, sc.commit_collega] };
    const r = applicaComando(sc, div, "push");
    assert.equal(r.esito, "male");
    assert.ok(r.rifiutato);
    assert.deepEqual(r.remoti, div.remoti, "push rifiutato: GitHub non cambia");
    const pieno = { ...vuoto, pronti: true, locali: [A, ...sc.commit_tuoi] };
    assert.equal(applicaComando(sc, pieno, "commit").testo, T.commit_pieno);
    assert.throws(() => applicaComando(sc, vuoto, "merge"), /sconosciuto/);
    assert.throws(() => valida(sc, { ...vuoto, lavoro: true, pronti: true }), /insieme/);
    assert.throws(() => valida(sc, { ...vuoto, locali: [sc.commit_tuoi[0]] }), /cominciare/);
    assert.throws(() => valida(sc, { ...vuoto, remoti: [A, A] }), /ripetuti/);
    assert.throws(() => commitDi(sc, "Z"), /sconosciuto/);
    assert.equal(esito(sc, null).testo, T.attesa);
    for (const t of Object.values(T)) { const x = kit.riempi(t, { n: 2, messaggio: commitDi(sc, sc.commit_collega).messaggio }); assert.ok(pulito(x) && due(x), t); }
  });

  prova(`[${lingua}] due_lati_git: zone, gettoni ed etichette stanno nei due lati anche con tutti i commit`, () => {
    for (const e of geometriaEtichette(sc, kit)) {
      const b = riquadroEtichetta(e, kit);
      assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce`);
    }
    const tutti = sc.commit.map((c) => c.id);
    for (const l of ["tuo", "github"]) {
      const z = zona(l, "zona_commit");
      tutti.forEach((id, k) => {
        const r = rigaIn(l, "zona_commit", k);
        assert.ok(r.y + r.h <= z.y + z.h - 2, `${l}: commit ${k} fuori zona`);
        assert.ok(kit.larghezzaStimata(testoCommit(sc, id), 14, { grassetto: true }) + 16 <= r.w, `${l}: «${testoCommit(sc, id)}» largo`);
      });
      const files = Object.keys(fileDi(sc, tutti));
      const zf = zona(l, "zona_file");
      files.forEach((nome, k) => {
        const r = rigaIn(l, "zona_file", k);
        assert.ok(r.y + r.h <= zf.y + zf.h - 2);
        assert.ok(kit.larghezzaStimata(`${nome} (9)`, 14, { grassetto: true }) + kit.larghezzaStimata(E.modificato, 14, { grassetto: true }) + 24 <= r.w, `${l}: file ${nome} e «${E.modificato}» si toccano`);
      });
      for (const a of ["zona_file", "zona_commit"]) { const r = zona(l, a), L2 = lato(l); assert.ok(r.y + r.h <= L2.y + L2.h - 4); }
    }
    assert.throws(() => zona("github", "zona_pronti"), /pronti/);
    assert.throws(() => lato("server"), /lato/);
    assert.ok(Fu.tuo.x + Fu.tuo.w < Fu.github.x && Fu.github.x + Fu.github.w <= VB.w - 4 && Fu.tuo.y + Fu.tuo.h < Fu.banda.y);
  });

  prova(`[${lingua}] due_lati_git: lo studente non vede le lettere interne dei commit (A2 di France)`, () => {
    for (const c of sc.commit) {
      const t = testoCommit(sc, c.id);
      assert.equal(t, c.messaggio);
      assert.ok(!new RegExp(`(^|\\s)${c.id}(\\s|·|$)`).test(t), `«${t}» mostra la lettera ${c.id}`);
    }
    assert.equal(new Set(sc.commit.map((c) => c.messaggio)).size, sc.commit.length, "messaggi dei commit tutti diversi");
  });
}
