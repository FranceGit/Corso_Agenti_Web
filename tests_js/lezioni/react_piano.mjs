// Prove della lezione P2.3 "Ragionare e pianificare" riscritta con il kit (logica pura e geometria, entrambe le lingue).
// Il comportamento nel DOM (ogni passo, ogni comando) lo provano tests_js/misura_testi.mjs (DOM simulato) e le foto su
// Chrome vero del cantiere.
import { pianifica, pianificaReact, pianificaPiano, valutaMossa, opzioni, contatoriFinoA, geometriaEtichette, riquadroEtichetta, riquadroCarta, riquadroVoce, scorrimento, segmentiLegame, limiti, FORMATI } from "../../webapp/animazioni/react_piano.js";

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "react_piano: le prove richiedono il kit nel contesto");
  const L = risolvi(leggi("react_piano.json"), lingua);
  const sc = L.scenario;
  const E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const st = (d = {}) => ({ ...base, ...d });
  const VB = FORMATI.unico.vb;
  const pulito = (t) => typeof t === "string" && t.trim() && !/\{\w+\}|undefined|NaN|null/.test(t);
  const combinazioni = [];
  for (const modalita of ["react", "piano"]) for (const imprevisto of ["nessuno", "zero_lead", "email_mancante"]) for (const guasto_passo3 of [false, true]) for (const dato_sbagliato of [false, true]) for (const indovina of [false, true])
    combinazioni.push(st({ modalita, imprevisto, guasto_passo3, dato_sbagliato, indovina }));
  const parole = (s) => s.narrazione.join(" ").split(/\s+/).length + (s.prova ? s.prova.split(/\s+/).length : 0);

  prova(`[${lingua}] react_piano: passi con «Prova tu», stesse chiavi, riassunto in 3 frasi, <= 500 parole`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      if (seg.id !== "riassunto") assert.ok(seg.prova, `${seg.id}: manca il «Prova tu»`);
    }
    const r = L.segmenti.at(-1);
    assert.ok(r.id === "riassunto" && r.narrazione.length === 3 && !r.prova);
    const passi = L.segmenti.slice(0, -1);
    assert.ok(passi.length >= 5 && passi.length <= 6);
    assert.equal(passi.at(-1).id, "indovina", "il «Decidi tu» è l'ultimo passo");
    assert.ok(passi.at(-1).stato_animazione.indovina);
    const n = L.segmenti.reduce((t, s) => t + parole(s), 0);
    assert.ok(n <= 500, `${n} parole`);
    for (const id of ["piano", "indovina"]) assert.ok(L.segmenti.some((s) => s.id === id), `${id}: serve agli aiuti delle domande`);
    assert.ok(/illustrativ|illustrative/.test(L.segmenti[0].narrazione.join(" ")), "numeri della scena dichiarati illustrativi");
  });

  prova(`[${lingua}] react_piano: comandi del passo noti e coerenti con il «Prova tu»; finestre citate per numero`, () => {
    const gruppi = ["modalita", "imprevisto", "guasto", "dato", "mossa"];
    for (const seg of L.segmenti.slice(0, -1)) {
      const s = seg.stato_animazione;
      assert.ok(s.comandi.length > 0 && s.comandi.every((g) => gruppi.includes(g)), seg.id);
      assert.ok(/\b[1-4]\b/.test(seg.prova), `${seg.id}: il «Prova tu» non cita le finestre per numero`);
      assert.ok(!/record|sbagliat|wrong|adatta|adapts|riscrive|rewrites/.test(seg.prova.toLowerCase()), `${seg.id}: la prova anticipa l'esito`);
    }
    const seg = (id) => L.segmenti.find((s) => s.id === id).stato_animazione;
    assert.ok(seg("imprevisti").comandi.includes("imprevisto"));
    assert.ok(seg("piano").modalita === "piano" && seg("piano").guasto_passo3 && seg("piano").comandi.includes("modalita") && seg("piano").comandi.includes("guasto"));
    assert.ok(seg("attenzione").dato_sbagliato && seg("attenzione").comandi.includes("dato"));
    assert.deepEqual(seg("indovina").comandi, ["mossa"]);
    assert.deepEqual(L.segmenti.at(-1).stato_animazione.comandi, []);
  });

  prova(`[${lingua}] react_piano: in ReAct si alternano pensiero, azione, osservazione; ogni pensiero cita l'ultima osservazione`, () => {
    for (const s of combinazioni.filter((x) => x.modalita === "react")) {
      const p = pianificaReact(sc, s);
      const ev = p.eventi;
      for (let i = 0; i < ev.length - 1; i += 3) assert.deepEqual(ev.slice(i, i + 3).map((e) => e.tipo), ["pensiero", "azione", "osservazione"]);
      assert.equal(ev.at(-1).tipo, "fine");
      for (const [i, e] of ev.entries()) {
        if ((e.tipo === "pensiero" || e.tipo === "fine") && i > 0) { assert.equal(ev[e.cita].tipo, "osservazione"); assert.equal(e.cita, i - 1); assert.equal(ev[e.cita].giro, e.giro - 1); }
        assert.ok(pulito(e.testo) && pulito(e.breve), e.chiave || e.mossa);
        assert.ok(kit.aCapoPx(e.breve, 14, limiti().carta.max).length <= limiti().carta.righe, `carta su più di 2 righe: «${e.breve}»`);
      }
      assert.equal(p.giri, ev.at(-1).giro);
      assert.deepEqual(contatoriFinoA(p, ev.length), p.contatori);
    }
    assert.equal(pianificaReact(sc, st()).giri, 6);
  });

  prova(`[${lingua}] react_piano: gli imprevisti aggiungono un giro di adattamento; il dato fuorviante accende l'allarme`, () => {
    const z = pianificaReact(sc, st({ imprevisto: "zero_lead" }));
    assert.equal(z.giri, 7);
    assert.ok(z.eventi.some((e) => e.mossa === "cerca_punteggio" && e.adatta));
    const m = pianificaReact(sc, st({ imprevisto: "email_mancante" }));
    assert.ok(m.eventi.some((e) => e.mossa === "chiedi" && e.adatta));
    assert.equal(m.esito.testo, sc.testi.esito_react_adatta);
    const d = pianificaReact(sc, st({ dato_sbagliato: true }));
    const allarme = d.eventi.find((e) => e.allarme);
    assert.ok(allarme && allarme.tipo === "pensiero" && d.eventi[allarme.cita].sorpresa);
    assert.equal(d.esito.tipo, "avviso");
    assert.ok(!pianificaReact(sc, st()).eventi.some((e) => e.allarme || e.adatta));
  });

  prova(`[${lingua}] react_piano: il piano si riscrive dove fallisce, con nuova approvazione; più punti di approvazione di ReAct`, () => {
    const p = pianificaPiano(sc, st({ modalita: "piano", guasto_passo3: true }));
    const fallito = p.eventi.find((e) => e.tipo === "passo" && e.esito === "fallito");
    assert.equal(fallito.indice, 2);
    const rip = p.eventi.find((e) => e.tipo === "ripiano");
    assert.ok(rip.voci.some((v) => v.id === "q3a" && v.nuovo) && rip.voci.some((v) => v.id === "q3" && v.stato === "tolto"));
    assert.equal(p.ripiani, 1);
    assert.ok(p.contatori.approvazioni > pianificaReact(sc, st()).contatori.approvazioni);
    assert.deepEqual(contatoriFinoA(p, p.eventi.length), p.contatori);
    const senza = pianificaPiano(sc, st({ modalita: "piano" }));
    assert.equal(senza.ripiani, 0);
    for (const s of combinazioni.filter((x) => x.modalita === "piano")) {
      const q = pianificaPiano(sc, s);
      assert.ok(q.voci.length <= 8, `${q.voci.length} voci`);
      assert.ok(riquadroVoce(q.voci.length - 1).y1 <= FORMATI.unico.area.y + FORMATI.unico.area.h, "la lista esce dall'area");
      // testo della voce, poi (a destra) l'etichetta «nuovo» e l'icona dell'approvazione: nessuna sovrapposizione
      q.voci.forEach((v, i) => {
        const r = riquadroVoce(i);
        const fine = r.x0 + 38 + kit.larghezzaStimata(v.breve, 14);
        const destra = r.x1 - 8 - (v.approvazione ? 26 : 0) - (v.nuovo ? kit.larghezzaStimata(E.nuovo, 14, { grassetto: true }) : 0);
        assert.ok(fine + 8 <= destra, `voce troppo lunga: «${v.breve}»`);
      });
      for (const e of q.eventi) assert.ok(pulito(e.testo));
      assert.deepEqual(contatoriFinoA(q, q.eventi.length), q.contatori);
      assert.deepEqual(pianifica(sc, s), q, "deterministico");
    }
    assert.throws(() => pianifica(sc, st({ modalita: "boh" })));
    assert.throws(() => pianifica(sc, st({ imprevisto: "boh" })));
  });

  prova(`[${lingua}] react_piano: Decidi tu — quattro opzioni per mossa, una sola giusta, nessuna sequenza indovinabile`, () => {
    const mosse = pianificaReact(sc, st({ indovina: true })).eventi.filter((e) => e.tipo === "azione").map((e) => e.mossa);
    assert.equal(mosse.length, 5);
    for (const k of Object.keys(sc.mosse)) {
      const o = opzioni(sc, k);
      assert.equal(o.length, 4, k);
      assert.equal(o.filter((x) => x.giusta).length, 1, k);
      for (const x of o) { assert.ok(pulito(x.testo) && pulito(x.perche)); assert.ok(pulito(valutaMossa(sc, k, x.id).testo)); }
    }
    const pos = mosse.map((m) => opzioni(sc, m).findIndex((x) => x.giusta));
    // posizione costante, cicli in avanti e all'indietro: al massimo 2 mosse su 5 (con 4 opzioni e 5 mosse è il minimo possibile)
    for (let c = 0; c < 4; c++) assert.ok(pos.filter((p) => p === c).length <= 2, `posizione costante ${c}`);
    for (let sp = 0; sp < 4; sp++) {
      assert.ok(pos.filter((p, i) => p === (i + sp) % 4).length <= 2, `ciclo avanti ${sp}`);
      assert.ok(pos.filter((p, i) => p === (((sp - i) % 4) + 4) % 4).length <= 2, `ciclo indietro ${sp}`);
    }
    assert.ok(pos[0] !== 0, "la prima mossa giusta non è la prima opzione");
    assert.ok(kit.aCapoPx(E.attesa_mossa, 14, limiti().carta.max).length <= limiti().carta.righe, "la carta in attesa della mossa");
    assert.ok(valutaMossa(sc, "cerca_caldi", "a").giusta && !valutaMossa(sc, "cerca_caldi", "d").giusta);
    assert.throws(() => valutaMossa(sc, "cerca_caldi", "z"));
  });

  prova(`[${lingua}] react_piano: testo in scena >= ${kit.TIPO.min_viewbox} unità, dentro la scena e i riquadri, senza sovrapposizioni`, () => {
    const U = FORMATI.unico;
    const et = geometriaEtichette(sc, kit);
    const riq = et.map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 - (e.spazio_numero || 0) && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, d = riq[j].b;
      assert.ok(!(a.x0 < d.x1 && d.x0 < a.x1 && a.y0 < d.y1 && d.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    assert.ok(kit.larghezzaStimata(sc.compito_breve, 15, { grassetto: true }) <= limiti().compito.max, sc.compito_breve);
    for (const t of [E.indovinate]) assert.ok(U.contatori[1].x + 10 + kit.larghezzaStimata(t, 14, { grassetto: true }) <= U.contatori[1].x + U.contatori[1].w - 4 - 34 - 10);
    assert.ok(kit.larghezzaStimata("5/5", 22, { grassetto: true }) <= 34 + 10 && kit.larghezzaStimata("8", 22, { grassetto: true }) <= 34);
    // carte: le righe visibili stanno nell'area; con lo scorrimento l'ultima riga resta dentro
    assert.ok(riquadroCarta(U.righe_visibili, "osservazione").y1 <= U.area.y + U.area.h);
    for (const g of [6, 7]) assert.ok(riquadroCarta(g, "pensiero").y1 - scorrimento(g) <= U.area.y + U.area.h && riquadroCarta(g, "pensiero").y0 - scorrimento(g) >= U.area.y);
    assert.ok(riquadroCarta(1, "osservazione").x1 <= VB.w - 4);
    // la scheda dell'approvazione non tocca la lista del piano
    assert.ok(U.lista.x + U.lista.w < U.approva.x);
  });

  prova(`[${lingua}] react_piano: i fili fra le carte corrono fra le righe e restano nella scena`, () => {
    for (let g = 1; g < 7; g++) {
      const tr = kit.tracciato(segmentiLegame(g, g + 1));
      for (let k = 0; k <= 30; k++) { const p = tr.punto(k / 30); assert.ok(p.x >= 0 && p.x <= VB.w && p.y >= riquadroCarta(g, "osservazione").y1 - 0.01 && p.y <= riquadroCarta(g + 1, "pensiero").y0 + 0.01); }
    }
  });

  prova(`[${lingua}] react_piano: ogni «Prova tu» dice dove agire (numero e nome della finestra)`, () => {
    const nome = /(finestra|window) [1-4] \((Leggi|Guarda|Prova|Risultati|Read|Watch|Try|Results)\)/;
    for (const s of L.segmenti.filter((x) => x.prova)) assert.ok(nome.test(s.prova), `${s.id}: il «Prova tu» non nomina la finestra (es. «finestra 3 (Prova)»)`);
  });
}
