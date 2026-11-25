// Prove delle 8 lezioni del nucleo di O10 «Progetto finale: l'agente CRM completo» (PO10.N1…PO10.N8, componente
// banco_progetto): dati delle lezioni, regole di ogni scena (che cosa cambia dopo ogni comando), dati uguali a quelli
// di esercizi/config/progetto_finale.json e alle schede di origine (codice, titolo, frase da ricordare), testi senza
// segnaposto, previsioni con il verdetto («Non è così:» se sbagliata, mai rossa), geometria del piano della scena (ogni
// scritta dentro il suo riquadro e nessuna scritta sopra un'altra, in ogni passo e dopo ogni comando). IT ed EN.
import fs from "node:fs";
import { esegui, scegli, validaStato, riepilogo, pianoScena, misura, eScelta, opzioniScelta, etichettaComando, titoloScena, riempi, previsioneDi, condizioneVera, pezziOfferti, pezzi, pezzo, tappaDi, origine, daDove, possibilita, verdettoVoce, contiLista, luce, contiTappa, esitoProva, fineCorsa, fattoStazione, aCapoMono, FORMATI } from "../../webapp/animazioni/banco_progetto.js";

const LEZIONI = ["o10n1_mappa", "o10n2_lista", "o10n3_tappa1", "o10n4_tappa2", "o10n5_tappa3", "o10n6_tappa4", "o10n7_segui", "o10n8_prova"];
const CFG = JSON.parse(fs.readFileSync(new URL("../../esercizi/config/progetto_finale.json", import.meta.url), "utf8"));
const CORSO = JSON.parse(fs.readFileSync(new URL("../../dati/officina/corso_officina.json", import.meta.url), "utf8"));
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const TOLLERANZA = 6;
const RIPETIZIONI = 3;
const TITOLO_MAX = 45;

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_progetto: le prove richiedono il kit");
  const tutte = LEZIONI.map((n) => ({ nome: n, L: risolvi(leggi(`${n}.json`), lingua), grezza: leggi(`${n}.json`) }));
  const di = (n) => tutte.find((x) => x.nome === n).L;
  const passo = (n, id) => di(n).segmenti.find((s) => s.id === id).stato_animazione;
  const pillole = Object.fromEntries(CORSO.moduli.flatMap((m) => m.pillole.map((p) => [p.id, p])));
  const sequenza = (sc, st, azioni) => {
    let s = st, r = null;
    for (const a of azioni) { r = Array.isArray(a) ? scegli(sc, s, a[0], a[1]) : esegui(sc, s, a, st); s = r.stato; }
    return { r, s };
  };
  const rie = (sc, s) => Object.fromEntries(riepilogo(sc, s).map((x) => [x.id, x.valore]));
  const NO = lingua === "it" ? "Non è così" : "Not quite";
  const SI = lingua === "it" ? "Giusto" : "Right";
  /** I testi visibili di un valore: le stringhe sotto le chiavi della lingua (dopo risolvi: tutte le stringhe), senza i _why. */
  const testiDi = (x) => {
    if (typeof x === "string") return [x];
    if (Array.isArray(x)) return x.flatMap(testiDi);
    if (x && typeof x === "object") return Object.entries(x).filter(([k]) => !k.startsWith("_")).flatMap(([, v]) => testiDi(v));
    return [];
  };
  const controllaPiano = (sc, st, dove) => {
    const P = pianoScena(sc, st, kit);
    assert.ok(P.length > 3, `${dove}: piano quasi vuoto`);
    for (const p of P) {
      if (p.t === "r") { assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= VB.w && p.y + p.h <= VB.h + 0.5, `${dove}: rettangolo fuori dal viewBox ${JSON.stringify(p)}`); continue; }
      const testo = p.righe.join(" ");
      assert.ok(!SEGNAPOSTO.test(testo), `${dove}: segnaposto in «${testo}»`);
      assert.ok(testo.trim().length > 0, `${dove}: scritta vuota`);
      assert.ok(p.px >= kit.TIPO.min_viewbox, `${dove}: «${testo}» a ${p.px} unità`);
      const m = misura(p, kit);
      assert.ok(m.larghezza <= p.w + TOLLERANZA, `${dove}: «${testo}» largo ${m.larghezza.toFixed(0)} in ${p.w.toFixed(0)}`);
      const d = p.dentro;
      assert.ok(p.y - p.px >= d.y - 2 && m.ultima <= d.y + d.h - 3, `${dove}: «${testo}» esce in verticale (da ${p.y.toFixed(0)} a ${m.ultima.toFixed(0)}) dal riquadro ${d.y}-${d.y + d.h}`);
      const x0 = p.ancora === "middle" ? p.x - m.larghezza / 2 : p.ancora === "end" ? p.x - m.larghezza : p.x;
      assert.ok(x0 >= d.x - 2 && x0 + m.larghezza <= d.x + d.w + TOLLERANZA, `${dove}: «${testo}» esce in orizzontale (${x0.toFixed(0)}-${(x0 + m.larghezza).toFixed(0)}) dal riquadro ${d.x}-${d.x + d.w}`);
      assert.ok(x0 >= 2 && x0 + m.larghezza <= VB.w + 2 && m.ultima <= VB.h - 2, `${dove}: «${testo}» fuori dal viewBox`);
    }
    // regola «due scritte non si sovrappongono»
    const R = [];
    for (const p of P.filter((x) => x.t === "x")) p.righe.forEach((r, i) => {
      const w = p.mono ? r.length * p.px * 0.62 : kit.larghezzaStimata(r, p.px, { grassetto: p.peso >= 700 });
      const x0 = p.ancora === "middle" ? p.x - w / 2 : p.ancora === "end" ? p.x - w : p.x;
      const y = p.y + i * p.px * kit.TIPO.interlinea;
      R.push({ x0, x1: x0 + w, y0: y - p.px * 0.8, y1: y + p.px * 0.2, t: r });
    });
    for (let i = 0; i < R.length; i += 1) for (let j = i + 1; j < R.length; j += 1) {
      const a = R[i], b = R[j];
      assert.ok(!(a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1), `${dove}: «${a.t}» e «${b.t}» si sovrappongono`);
    }
    return P;
  };
  const etichettaBottone = (sc, st, c) => (c.startsWith("guarda_") ? pezzo(sc, c.slice(7)).nome : etichettaComando(sc, st, c));
  const etichetteVisibili = (sc, st) => {
    const out = new Set();
    for (const c of st.comandi) {
      if (eScelta(st.formato, c)) { const o = opzioniScelta(sc, st, c); out.add(o.titolo); for (const x of o.opzioni) out.add(x.etichetta); }
      else { out.add(etichettaBottone(sc, st, c)); if (!c.startsWith("guarda_") && sc.comandi[c].etichetta_alt) out.add(sc.comandi[c].etichetta_alt); }
    }
    out.add(sc.etichette.ricomincia);
    return out;
  };
  const azioniDi = (sc, st) => {
    const azioni = [];
    for (const c of st.comandi) {
      if (eScelta(st.formato, c)) for (const o of opzioniScelta(sc, st, c).opzioni) azioni.push([c, o.valore]);
      else azioni.push(c);
    }
    return azioni;
  };

  prova(`[${lingua}] banco_progetto: 8 lezioni del nucleo, 3 passi più il riassunto di 3 frasi, titoli corti, Prova tu in tre parti con il «Guarda» a domanda, stati validi, ogni formato usato`, () => {
    const viste = new Set(), formati = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_progetto", nome);
      viste.add(L.pillola);
      assert.ok(L.titolo.length <= TITOLO_MAX, `${nome}: titolo di ${L.titolo.length} caratteri`);
      assert.match(L.sottotitolo, lingua === "it" ? /Ti serve per/ : /You need it/, `${nome}: il sottotitolo dice a che cosa serve`);
      const segs = L.segmenti;
      assert.equal(segs.length, 4, `${nome}: ${segs.length} segmenti`);
      for (const s of segs) {
        assert.ok(validaStato(L.scenario, s.stato_animazione), `${nome}/${s.id}`);
        formati.add(s.stato_animazione.formato);
        assert.equal(s.stato_animazione.passo, s.id);
        assert.ok(s.titolo.length <= TITOLO_MAX, `${nome}/${s.id}: titolo di ${s.titolo.length} caratteri`);
        if (s.id === "riassunto") { assert.ok(!s.prova_tu); continue; }
        assert.match(s.titolo, /^\d\. /, `${nome}/${s.id}: passo senza numero`);
        assert.ok(s.prova_tu && s.prova_tu.dove && s.prova_tu.fai.length && s.prova_tu.guarda, `${nome}/${s.id}: prova_tu`);
        assert.match(s.prova_tu.dove, /(finestra|window) 3/i);
        assert.match(s.prova_tu.guarda, /(finestra|window) [24]/i, `${nome}/${s.id}: il «guarda» dice in quale finestra guardare`);
        assert.match(s.prova_tu.guarda, /\?$/, `${nome}/${s.id}: il «guarda» è una domanda (regola 8 della Bibbia)`);
      }
      assert.equal(segs.at(-1).id, "riassunto", nome);
      assert.equal(segs.at(-1).narrazione.length, 3, `${nome}: riassunto`);
      const prima = segs[0].narrazione[0];
      assert.match(prima, /^[^?]+\?/, `${nome}: la prima frase non è una domanda: «${prima}»`);
      assert.doesNotMatch(prima.split(/[?:]/)[0], /^(Un|Una|Il|La|L')\s?\w+ è /, `${nome}: il passo 1 apre con una definizione`);
      const tutti = new Set(segs.slice(0, -1).flatMap((s) => s.stato_animazione.comandi));
      for (const c of segs.at(-1).stato_animazione.comandi) assert.ok(tutti.has(c), `${nome}: il riassunto offre «${c}», che nei passi non c'è`);
      assert.ok(!segs.at(-1).stato_animazione.comandi.includes("prevedi"), `${nome}: niente previsione nel ripasso`);
      assert.ok(segs.some((s) => s.narrazione.some((f) => f.startsWith("• "))), `${nome}: manca un elenco puntato`);
    }
    assert.deepEqual([...viste].sort(), ["PO10.N1", "PO10.N2", "PO10.N3", "PO10.N4", "PO10.N5", "PO10.N6", "PO10.N7", "PO10.N8"]);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
    // le quattro schede di tappa usano la stessa figura (PROGETTO_O10 §2.0.3: lo studente la impara una volta)
    assert.deepEqual(LEZIONI.filter((n) => di(n).segmenti[0].stato_animazione.formato === "tappa"), ["o10n3_tappa1", "o10n4_tappa2", "o10n5_tappa3", "o10n6_tappa4"]);
  });

  prova(`[${lingua}] banco_progetto: al massimo 250 parole per scheda, nessuna sigla di fonte, codici del corso solo nella forma «O1 · 4», niente parole vietate, di approfondimento, del repo vecchio o figure senza legenda; fonti interne complete`, () => {
    for (const { nome, L, grezza } of tutte) {
      let n = 0;
      const testi = [];
      for (const s of L.segmenti) {
        const t = [...s.narrazione];
        if (s.prova_tu) t.push(s.prova_tu.dove, s.prova_tu.guarda, ...s.prova_tu.fai);
        n += t.join(" ").split(/\s+/).filter(Boolean).length;
        testi.push(...t);
      }
      assert.ok(n <= 250, `${nome}: ${n} parole`);
      const visibile = testiDi({ t: L.titolo, s: L.sottotitolo, seg: L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova_tu]), sc: { e: L.scenario.etichette, x: L.scenario.testi, c: L.scenario.comandi, p: L.scenario.previsioni || {}, d: L.scenario[L.segmenti[0].stato_animazione.formato] || {}, pr: { t: L.scenario.progetto.tappe, g: L.scenario.progetto.globale.nome, o: Object.values(L.scenario.progetto.origini) }, n: L.scenario.note } }).filter((x) => !/^P?O\d+(\.N?\d+)?$/.test(x)).join(" | ");
      assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(testi.join(" ")), `${nome}: sigla nel testo`);
      assert.doesNotMatch(testi.join(" "), lingua === "it" ? /\besercizio \d/i : /\bexercise \d/i, `${nome}: cita un esercizio numerato`);
      assert.doesNotMatch(visibile, /needs follow-up|smistator|sorter|classificator|classifier|repo adottato|adopted repo|nebula|owasp|agentdojo/i, `${nome}: nome di terzi o del repo vecchio`);
      assert.doesNotMatch(visibile, /\bInterested\b|Not Interested/, `${nome}: etichette maiuscole del repo vecchio`);
      assert.doesNotMatch(visibile.replace(/\bO\d+ · /g, ""), /\bO\d+\b|\bPO\d|\bCO\d{2,3}\b/, `${nome}: sigla del corso fuori dalla forma «O1 · 4»`);
      assert.doesNotMatch(visibile, /€|\$\s?\d|\beuro\b|\bprezz/i, `${nome}: prezzo nel testo`);
      if (lingua === "it") {
        // PROGETTO_O10 §2.0.6: termini degli approfondimenti, parole vietate o sinonimi vietati, figure senza legenda, sigle
        const vietata = visibile.match(/healthcheck|\btag\b|\broot\b|\bstrat[oi]\b|\bpacchett|\bradic[ei]\b|\bimpront|github actions|\bworkflow\b|attacchi di prova|delimitator|\bspan\b|gettone|\buscit[ae]\b|checklist|\bcontratt|controllo finale|\bregistr[oi]\b|\bcorpus\b|\btelai|\bbinari|\bstazion|\blampad|quadratin|\bcantier|\bcervell|mediator|frase chiave|\bfirm[ae]\b|\bstadi[oi]?\b|\bsostitut|\beccezion|\bcaricare\b|\bscaricare\b|\brepository\b|\bdirectory\b|\bmotore\b|\bproprietà\b/i);
        assert.equal(vietata, null, `${nome}: parola riservata o vietata «${vietata && vietata[0]}» in «${vietata && visibile.slice(Math.max(0, vietata.index - 60), vietata.index + 40)}»`);
        assert.doesNotMatch(visibile, /\bCI\b/, `${nome}: sigla CI`);
        assert.doesNotMatch(visibile, /\blanci[ao]\b|\blanciare\b|\bfai partire\b|\besegui\b/i, `${nome}: verbo diverso da «avviare»`);
      }
      for (const s of grezza.segmenti) s.narrazione.forEach((f, i) => {
        const v = grezza.fonti.filter((x) => x.segmento === s.id && x.campo === "narrazione" && x.indice === i);
        assert.equal(v.length, 1, `${nome}/${s.id}: narrazione[${i}] con ${v.length} voci di fonte`);
        assert.ok(f.it.includes(v[0].inizio), `${nome}/${s.id}: «${v[0].inizio}» non trovato`);
        assert.ok(v[0].tipo === "didattica" ? v[0].fonti.length === 0 : v[0].fonti.length > 0, `${nome}/${s.id}[${i}]: tipo e fonti incoerenti`);
      });
    }
  });

  prova(`[${lingua}] banco_progetto: ogni nome fra «» nel «Fai» è un comando visibile di quel passo, nell'ordine dei bottoni; i nomi fra «» nel «Guarda» e nel testo esistono nella scena`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      const tuttiITesti = JSON.stringify(sc);
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const st = s.stato_animazione;
        const visibili = etichetteVisibili(sc, st);
        const soloBottoni = st.comandi.filter((c) => !eScelta(st.formato, c));
        const posto = new Map(soloBottoni.flatMap((c, i) => [etichettaBottone(sc, st, c), c.startsWith("guarda_") ? null : sc.comandi[c].etichetta_alt].filter(Boolean).map((e) => [e, i])));
        const citati = s.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1]));
        assert.ok(citati.length > 0, `${nome}/${s.id}: il «Fai» non nomina nessun comando`);
        for (const c of citati) assert.ok(visibili.has(c), `${nome}/${s.id}: «${c}» non è un comando del passo (${[...visibili].join(" | ")})`);
        const ordine = citati.filter((c) => posto.has(c)).map((c) => posto.get(c));
        const primi = ordine.filter((x, i) => ordine.indexOf(x) === i);
        assert.deepEqual(primi, [...primi].sort((a, b) => a - b), `${nome}/${s.id}: ordine dei bottoni diverso dal «Fai»`);
        for (const m of s.prova_tu.guarda.matchAll(/«([^»]+)»/g)) assert.ok(tuttiITesti.includes(m[1]), `${nome}/${s.id}: il «Guarda» nomina «${m[1]}», che nella scena non c'è`);
      }
      for (const s of L.segmenti) for (const f of s.narrazione) for (const m of f.matchAll(/«([A-Z][^»]*)»/g)) {
        if (/^(Esercizio guidato|Guided exercise)$/.test(m[1])) continue; // la linguetta della pagina
        assert.ok(tuttiITesti.includes(m[1]), `${nome}/${s.id}: il testo nomina «${m[1]}», che nella scena non c'è`);
      }
    }
  });

  prova(`[${lingua}] banco_progetto: piano della scena in ordine in ogni passo e dopo ogni comando (ripetuto ${RIPETIZIONI} volte, e in ogni coppia e terna); esiti senza segnaposto; lo stato di partenza non cambia`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti) {
        const st = s.stato_animazione;
        const congelato = JSON.stringify(st);
        const dove = `${nome}[${lingua}]/${s.id}`;
        controllaPiano(sc, st, dove);
        assert.ok(titoloScena(sc, st).length > 5);
        const azioni = azioniDi(sc, st);
        const fai = (x, a) => (Array.isArray(a) ? scegli(sc, x, a[0], a[1]) : esegui(sc, x, a, st));
        for (const a of azioni) {
          let x = st;
          for (let i = 0; i < RIPETIZIONI; i += 1) {
            const r = fai(x, a);
            assert.ok(["ok", "avviso", "male"].includes(r.esito.classe), `${dove}/${a}: classe «${r.esito.classe}»`);
            assert.ok(r.esito.testo.length > 10 && !SEGNAPOSTO.test(r.esito.testo), `${dove}/${a}: esito «${r.esito.testo}»`);
            for (const v of riepilogo(sc, r.stato)) assert.ok(v.etichetta && !SEGNAPOSTO.test(v.valore), `${dove}/${a}: riepilogo ${v.id} = «${v.valore}»`);
            for (const c of r.stato.comandi) if (!eScelta(st.formato, c)) assert.ok(etichettaBottone(sc, r.stato, c).length > 2);
            x = r.stato;
            validaStato(sc, x);
            controllaPiano(sc, x, `${dove}/${a}×${i + 1}`);
          }
          for (const b of azioni) for (const c of azioni) { let y = fai(fai(st, a).stato, b).stato; controllaPiano(sc, y, `${dove}/${a}+${b}`); y = fai(y, c).stato; controllaPiano(sc, y, `${dove}/${a}+${b}+${c}`); }
        }
        assert.equal(JSON.stringify(st), congelato, `${dove}: lo stato di partenza è cambiato`);
        assert.equal(esegui(sc, fai(st, azioni[0]).stato, "ricomincia", st).esito, null);
        assert.deepEqual(esegui(sc, fai(st, azioni[0]).stato, "ricomincia", st).stato, st);
      }
    }
  });

  // come portare la scena nella situazione di cui parla la previsione (i passi del «Fai» prima del comando)
  const PORTA = {
    o10n2_lista: (sc, s) => (s.passo === "spunta" ? sequenza(sc, s, ["spunta_tutto"]).s : sequenza(sc, s, ["sistema", "sistema"]).s),
    o10n3_tappa1: (sc, s) => s, o10n4_tappa2: (sc, s) => s, o10n5_tappa3: (sc, s) => s, o10n6_tappa4: (sc, s) => s,
    o10n7_segui: (sc, s) => sequenza(sc, s, [["guasto", "validazione"]]).s,
  };

  prova(`[${lingua}] banco_progetto: ogni scheda dopo la prima ha almeno due «prova tu» con una scelta vera; le previsioni si scelgono prima del comando, il verdetto viene prima del fatto, «${NO}:» se sbagliata e mai rosso`, () => {
    let conPrevisione = 0;
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      const passi = L.segmenti.filter((x) => x.id !== "riassunto");
      const conScelta = passi.filter((x) => x.stato_animazione.comandi.some((c) => eScelta(x.stato_animazione.formato, c) || c.startsWith("guarda_")));
      assert.ok(conScelta.length >= (nome === "o10n1_mappa" ? 1 : 2), `${nome}: solo ${conScelta.length} «prova tu» su ${passi.length} con una scelta vera`);
      for (const x of passi) {
        const st = x.stato_animazione;
        const P = previsioneDi(sc, st);
        if (!P) { assert.equal(st.v.previsione, null); continue; }
        conPrevisione += 1;
        assert.ok(x.prova_tu.fai.some((f) => /prevision|prediction/i.test(f)), `${nome}/${x.id}: il «Fai» dice di scegliere la previsione`);
        assert.ok(P.opzioni.length >= 3 && new Set(P.opzioni.map((o) => o.etichetta)).size === P.opzioni.length);
        for (const o of P.opzioni) {
          const scelto = scegli(sc, st, "prevedi", o.id);
          assert.ok(scelto.esito.testo.includes(o.etichetta) && scelto.esito.testo.includes(sc.comandi[P.comando].etichetta), `${nome}/${x.id}: scelta la previsione, l'esito dice quale comando premere`);
          assert.equal(rie(sc, scelto.stato).previsione, o.etichetta);
          let s = PORTA[nome](sc, scelto.stato);
          assert.ok(condizioneVera(P, s.v), `${nome}/${x.id}: la scena non è nella situazione della domanda`);
          let r = null;
          for (let k = 0; k < 10; k += 1) {
            r = esegui(sc, s, P.comando, st); s = r.stato;
            if (r.esito.testo.startsWith(NO) || r.esito.testo.startsWith(SI)) break;
            assert.ok(!r.esito.testo.includes(o.verdetto), `${nome}/${x.id}/${o.id}: verdetto prima che la scena lo mostri`);
          }
          const atteso = riempi(o.giusta ? sc.testi.previsione_giusta : sc.testi.previsione_sbagliata, { scelta: o.etichetta, verdetto: o.verdetto });
          assert.ok(r.esito.testo.startsWith(atteso), `${nome}/${x.id}/${o.id}: l'esito COMINCIA con il verdetto: «${r.esito.testo}»`);
          if (o.giusta) assert.equal(r.esito.classe, "ok");
          else {
            assert.ok(r.esito.testo.startsWith(`${NO}:`), `${nome}/${x.id}/${o.id}: «${r.esito.testo}»`);
            assert.equal(r.esito.classe, "avviso", "una previsione sbagliata non è mai rossa (regola 16 della Bibbia)");
          }
          assert.ok(o.verdetto.length > 20, "il verdetto dà il perché");
        }
        const s0 = PORTA[nome](sc, st);
        const fermo = esegui(sc, s0, P.comando, st);
        assert.equal(fermo.esito.testo, sc.testi.esito_prima_previsione);
        assert.deepEqual(fermo.stato, s0);
        // fuori dalla situazione della domanda il comando vale come sempre e la previsione non si giudica
        if (nome === "o10n7_segui") {
          const altra = sequenza(sc, scegli(sc, st, "prevedi", P.opzioni[0].id).stato, [["guasto", "ordine"], "manda"]).r;
          assert.ok(altra.esito.testo.includes(riempi(sc.testi.previsione_non_provata, { ricomincia: sc.etichette.ricomincia })));
        }
      }
    }
    assert.equal(conPrevisione, 7, `previsioni in ${conPrevisione} passi`);
  });

  prova(`[${lingua}] banco_progetto: i dati delle schede sono quelli di esercizi/config/progetto_finale.json e delle schede di origine (codice, titolo, frase da ricordare)`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario, PR = sc.progetto;
      assert.deepEqual(PR.tappe.map((t) => [t.id, t.numero, t.pezzi.map((p) => p.id), t.pronti.map((p) => [p.id, p.approfondimento])]),
        CFG.tappe.map((t) => [t.id, t.numero, t.pezzi.map((p) => p.id), t.pronti.map((p) => [p.id, p.approfondimento])]), nome);
      for (const t of CFG.tappe) for (const p of t.pezzi) {
        const q = pezzo(sc, p.id);
        assert.deepEqual([q.origine, q.anche, q.file, q.prima], [p.origine, p.anche, p.file, p.prima]);
        const lezOrigine = risolvi(leggi(`${fs.readdirSync(new URL("../../dati/officina/lezioni/", import.meta.url)).filter((f) => f.endsWith(".json")).find((f) => JSON.parse(fs.readFileSync(new URL(`../../dati/officina/lezioni/${f}`, import.meta.url), "utf8")).pillola === p.origine)}`), lingua);
        assert.equal(q.frase, lezOrigine.segmenti.find((s) => s.id === "riassunto").narrazione[p.frase], `${p.id}: la frase da ricordare è quella della scheda di origine`);
      }
      for (const [pid, o] of Object.entries(PR.origini)) {
        assert.equal(o.codice, pillole[pid].codice_visibile[lingua], `${pid}: codice`);
        if (pillole[pid].fascia === "nucleo") assert.equal(o.titolo, pillole[pid].titolo[lingua], `${pid}: titolo`);
        else assert.ok(!("titolo" in o), `${pid}: un approfondimento senza titolo nella scena`);
      }
      assert.deepEqual(PR.globale.origini, CFG.globale.origini);
    }
    const t2 = tappaDi(di("o10n4_tappa2").scenario, "t2");
    assert.ok(t2.nota.includes(CFG.agente.etichette.join(", ")), "la riga dei valori ammessi viene dalla configurazione");
    assert.ok(t2.prova.no.includes(CFG.agente.valore_non_ammesso[lingua]) && t2.prova.no.includes(CFG.lead.nome));
    const t4 = tappaDi(di("o10n6_tappa4").scenario, "t4");
    assert.ok(t4.prova.no.includes(String(CFG.lead.contatti_esportabili)));
    assert.equal(t4.prova.conta.no, String(CFG.lead.contatti_esportabili));
    const t1 = tappaDi(di("o10n3_tappa1").scenario, "t1");
    assert.ok(t1.prova.ok.includes(String(CFG.lead.lead_nel_crm)));
    const D2 = di("o10n2_lista").scenario.lista;
    assert.deepEqual([D2.tappa, D2.voci, D2.giuste_da_subito, D2.pronto], [CFG.lista.tappa, CFG.lista.voci, CFG.lista.giuste_da_subito, CFG.lista.pronto]);
    const D7 = di("o10n7_segui").scenario.segui;
    assert.deepEqual(D7.stazioni.map((s) => [s.id, s.origine]), CFG.segui.stazioni.map((s) => [s.id, s.origine]));
    assert.deepEqual(D7.guasti.map((g) => [g.id, g.ferma, g.chi_origine]), CFG.segui.guasti.map((g) => [g.id, g.ferma, g.chi_origine]));
    assert.ok(D7.fatto.crm.includes(CFG.lead.codice) && D7.fatto.crm.includes(CFG.lead.etichetta_risposta));
    assert.ok(CFG.agente.etichette.includes(CFG.lead.etichetta_risposta));
    const L8 = di("o10n8_prova");
    for (const p of CFG.casi.passi) {
      const st = passo("o10n8_prova", p.id);
      assert.deepEqual(st.v.casi, p.casi);
      assert.deepEqual(pezziOfferti(st), p.offerti);
    }
    assert.deepEqual(L8.scenario.casi.elenco.map((c) => [c.id, c.giusto]), CFG.casi.elenco.map((c) => [c.id, c.giusto]));
    assert.deepEqual(di("o10n1_mappa").scenario.mappa.origini, CFG.mappa.origini);
  });

  prova(`[${lingua}] banco_progetto (PO10.N1): quattro tappe una alla volta, poi si ricomincia dalla prima; pezzi pronti per tappa; «Da dove viene?» dice codice, titolo e frase della scheda di origine`, () => {
    const L = di("o10n1_mappa"), sc = L.scenario, n = CFG.tappe.length;
    let s = passo("o10n1_mappa", "tappe");
    assert.equal(rie(sc, s).viste, riempi(sc.etichette.k_di_n, { k: 0, n }));
    assert.ok(pianoScena(sc, s, kit).some((p) => p.t === "x" && p.righe.join(" ").includes(sc.etichette.tappa_da_vedere)));
    const r0 = sequenza(sc, s, ["mostra_pronti"]).r;
    assert.equal(r0.esito.testo, sc.testi.esito_pronti_senza_tappa);
    for (let k = 1; k <= n; k += 1) {
      const r = sequenza(sc, s, ["tappa_dopo"]);
      s = r.s;
      assert.equal(s.v.mostrata, k);
      assert.equal(rie(sc, s).pezzi, String(CFG.tappe[k - 1].pezzi.length));
    }
    s = sequenza(sc, s, ["tappa_dopo"]).s;
    assert.deepEqual([s.v.viste, s.v.mostrata], [n, 1], "dopo l'ultima tappa si torna alla prima");
    s = sequenza(sc, s, ["mostra_pronti"]).s;
    assert.equal(rie(sc, s).pronti, String(CFG.tappe[0].pronti.length));
    assert.ok(pianoScena(sc, s, kit).some((p) => p.t === "x" && p.righe.join(" ").includes(origine(sc, CFG.tappe[0].pronti[0].approfondimento).codice)));
    assert.equal(sequenza(sc, s, ["mostra_pronti"]).r.esito.testo, sc.testi.esito_pronti_nascosti);
    const fin = passo("o10n1_mappa", "origine");
    const r = sequenza(sc, fin, [["origine", "volume"]]);
    const v = pezzo(sc, "volume"), o = origine(sc, v.origine);
    assert.ok(r.r.esito.testo.includes(o.codice) && r.r.esito.testo.includes(o.titolo) && r.r.esito.testo.includes(v.frase));
    assert.equal(r.s.v.mostrata, 1);
    assert.equal(rie(sc, r.s).origine, o.codice);
    const nonVista = sequenza(sc, passo("o10n1_mappa", "tappe"), [["origine", "conferma"]]).r;
    assert.match(nonVista.esito.testo, /4/);
    assert.equal(nonVista.esito.classe, "avviso");
    assert.equal(daDove(sc, "PO1.N4"), riempi(sc.etichette.da_codice, { codice: o.codice }));
  });

  prova(`[${lingua}] banco_progetto (PO10.N2): spuntare senza sistemare = voci false e lista annullata (avviso, mai rosso); sistemare e riconsegnare = lista valida; il pezzo pronto è dimostrato ma non conta`, () => {
    const sc = di("o10n2_lista").scenario, st = passo("o10n2_lista", "spunta"), D = sc.lista;
    const sbagliate = D.voci.length - D.giuste_da_subito.length;
    let r = sequenza(sc, st, ["consegna"]);
    assert.equal(r.r.esito.classe, "avviso");
    assert.equal(rie(sc, r.s).dimostrate, riempi(sc.etichette.k_di_n, { k: D.giuste_da_subito.length, n: D.voci.length }));
    const conP = scegli(sc, st, "prevedi", previsioneDi(sc, st).opzioni[0].id).stato;
    r = sequenza(sc, conP, ["spunta_tutto", "consegna"]);
    assert.equal(r.r.esito.classe, "avviso", "una voce falsa è un errore dello studente: avviso, non rosso");
    assert.ok(r.r.esito.testo.includes(sc.etichette.lista_annullata.replace(/\.$/, "")) || r.r.esito.testo.includes(String(sbagliate)));
    assert.equal(contiLista(sc, r.s.v).false, sbagliate);
    assert.equal(contiLista(sc, r.s.v).lista_vale, false);
    for (const id of D.voci) assert.equal(verdettoVoce(sc, r.s.v, id), D.giuste_da_subito.includes(id) ? "dimostrato" : "non_dimostrato");
    const ps = passo("o10n2_lista", "sistema");
    let s = { ...ps, comandi: ps.comandi.filter((c) => c !== "prevedi") };
    s = sequenza(sc, s, Array(sbagliate).fill("sistema")).s;
    assert.equal(sequenza(sc, s, ["sistema"]).r.esito.testo, sc.testi.esito_niente_da_sistemare);
    assert.equal(verdettoVoce(sc, s.v, D.voci[0]), "da_fare", "dopo una modifica serve una consegna nuova");
    r = sequenza(sc, s, ["consegna"]);
    assert.equal(r.r.esito.classe, "ok");
    assert.equal(contiLista(sc, r.s.v).lista_vale, true);
    const p = sequenza(sc, passo("o10n2_lista", "pronto"), ["mostra_pronto"]);
    assert.equal(rie(sc, p.s).dimostrate, riempi(sc.etichette.k_di_n, { k: D.voci.length, n: D.voci.length }), "il pezzo pronto non entra nel contatore");
    assert.equal(rie(sc, p.s).pronto, sc.etichette.pronto_senza_punti);
    assert.equal(sequenza(sc, p.s, ["mostra_pronto"]).r.esito.testo, sc.testi.esito_pronto_nascosto);
    assert.equal(sequenza(sc, passo("o10n2_lista", "spunta"), ["spunta_tutto", "spunta_tutto"]).r.esito.testo, sc.testi.esito_spunte_tolte);
  });

  prova(`[${lingua}] banco_progetto (PO10.N3-N6): una decisione per pezzo, la luce dopo «Controlla»; la prova della tappa: danno rosso solo com'era all'inizio, scelta sbagliata dello studente in avviso; i pezzi pronti con il rimando`, () => {
    for (const nome of ["o10n3_tappa1", "o10n4_tappa2", "o10n5_tappa3", "o10n6_tappa4"]) {
      const sc = di(nome).scenario;
      const st = passo(nome, "pezzi");
      const t = tappaDi(sc, st.v.tappa);
      const cfgT = CFG.tappe.find((x) => x.id === t.id);
      assert.equal(sequenza(sc, st, ["controlla"]).r.esito.classe, "avviso", `${nome}: senza scelte si chiede di scegliere`);
      for (const p of t.pezzi) assert.deepEqual(possibilita(sc, p.id).map((x) => x.id), p.prima === "giusta" ? ["giusta", "sbagliata"] : ["sbagliata", "giusta"]);
      assert.ok(t.pezzi.some((p) => p.prima === "sbagliata"), `${nome}: la possibilità giusta non sta sempre prima`);
      const tutteGiuste = sequenza(sc, st, [...t.pezzi.map((p) => [`pezzo_${p.id}`, "giusta"]), "controlla"]);
      assert.equal(tutteGiuste.r.esito.classe, "ok");
      assert.equal(contiTappa(sc, tutteGiuste.s.v).dimostrati, t.pezzi.length);
      const unaNo = sequenza(sc, tutteGiuste.s, [[`pezzo_${t.pezzi[0].id}`, "sbagliata"]]);
      assert.equal(luce(unaNo.s.v, t.pezzi[0].id), "da_fare", "cambiare una scelta spegne la sua luce fino al prossimo controllo");
      const r = sequenza(sc, unaNo.s, ["controlla"]).r;
      assert.equal(r.classe ?? r.esito.classe, "avviso");
      assert.ok(r.esito.testo.includes(t.pezzi[0].perche_no), `${nome}: il controllo dice perché il pezzo non è dimostrato`);
      // la prova della tappa
      const sp = passo(nome, "prova");
      const sp0 = scegli(sc, sp, "prevedi", previsioneDi(sc, sp).opzioni.find((o) => o.giusta).id).stato;
      const male = sequenza(sc, sp0, ["prova"]).r;
      assert.equal(male.esito.classe, "ok", `${nome}: previsione giusta = verdetto ok`);
      assert.equal(esitoProva(sc, sp.v), "no");
      const senzaP = { ...sp, comandi: sp.comandi.filter((c) => c !== "prevedi") };
      assert.equal(esegui(sc, senzaP, "prova", senzaP).esito.classe, "male", `${nome}: il danno com'era all'inizio è rosso`);
      const giusto = sequenza(sc, senzaP, cfgT.prova.pezzi.map((p) => [`pezzo_${p}`, "giusta"]).concat(["prova"])).r;
      assert.equal(giusto.esito.classe, "ok");
      const ri = sequenza(sc, senzaP, cfgT.prova.pezzi.flatMap((p) => [[`pezzo_${p}`, "giusta"], [`pezzo_${p}`, "sbagliata"]]).concat(["prova"])).r;
      const inizioGiusto = { ...senzaP, v: { ...senzaP.v, scelte: Object.fromEntries(Object.keys(senzaP.v.scelte).map((k) => [k, "giusta"])) } };
      const avv = sequenza(sc, inizioGiusto, [...cfgT.prova.pezzi.map((p) => [`pezzo_${p}`, "sbagliata"]), "prova"]);
      assert.equal(avv.r.esito.classe, "avviso", `${nome}: una scelta sbagliata dello studente non è rossa`);
      assert.equal(ri.esito.classe, "male");
      const vuota = { ...senzaP, v: { ...senzaP.v, scelte: Object.fromEntries(Object.keys(senzaP.v.scelte).map((k) => [k, null])) } };
      assert.equal(esegui(sc, vuota, "prova", vuota).esito.classe, "avviso");
      // i pezzi pronti
      const pr = sequenza(sc, passo(nome, "pronti"), ["mostra_pronti"]);
      assert.equal(rie(sc, pr.s).pronti, String(t.pronti.length));
      const testo = pianoScena(sc, pr.s, kit).filter((p) => p.t === "x").map((p) => p.righe.join(" ")).join(" | ");
      for (const p of t.pronti) assert.ok(testo.includes(origine(sc, p.approfondimento).codice), `${nome}: il pezzo pronto ${p.id} senza rimando`);
      assert.equal(sequenza(sc, pr.s, ["mostra_pronti"]).r.esito.testo, sc.testi.esito_pronti_nascosti);
    }
    // tappa 4: con gli strumenti giusti l'istruzione nascosta non ottiene niente; senza, ma con la conferma, la richiesta aspetta
    const sc4 = di("o10n6_tappa4").scenario, s4 = passo("o10n6_tappa4", "prova");
    const base = { ...s4, comandi: s4.comandi.filter((c) => c !== "prevedi") };
    assert.equal(esitoProva(sc4, sequenza(sc4, base, [["pezzo_strumenti", "giusta"]]).s.v), "ok_strumenti");
    assert.equal(esitoProva(sc4, sequenza(sc4, base, [["pezzo_conferma", "giusta"]]).s.v), "ok_conferma");
    const z = sequenza(sc4, base, [["pezzo_conferma", "giusta"], "prova"]).s;
    assert.equal(rie(sc4, z).prova, "0");
    assert.ok(tappaDi(sc4, "t4").nota.length > 20, "l'etichetta fissa: il lavoro normale resta automatico");
  });

  prova(`[${lingua}] banco_progetto (PO10.N7): sei caselle; senza guasto la risposta arriva in fondo; ogni guasto si ferma dove dice o arriva sporco; «Chi se ne accorge?» solo dopo l'invio, con la scheda da ripassare`, () => {
    const sc = di("o10n7_segui").scenario, D = sc.segui, st = passo("o10n7_segui", "passi");
    assert.equal(D.stazioni.length, 6);
    let s = st;
    for (let k = 1; k <= D.stazioni.length; k += 1) { const r = sequenza(sc, s, ["passo_dopo"]); s = r.s; assert.equal(s.v.avanzati, k); if (k === D.stazioni.length) assert.equal(r.r.esito.classe, "ok"); }
    assert.equal(sequenza(sc, s, ["passo_dopo"]).r.esito.testo, sc.testi.esito_gia_in_fondo);
    assert.equal(rie(sc, s).in_fondo, sc.etichette.si);
    for (const g of D.guasti) {
      const r = sequenza(sc, passo("o10n7_segui", "chi"), [["guasto", g.id], "manda"]);
      assert.equal(r.s.v.avanzati, fineCorsa(sc, g.id));
      assert.equal(r.r.esito.testo, g.esito);
      assert.equal(r.r.esito.classe, g.ferma === null ? "avviso" : "ok", `${g.id}: un guasto che lascia arrivare il dato sporco è un avviso`);
      if (g.ferma !== null) assert.equal(rie(sc, r.s).in_fondo, sc.etichette.fermata);
      for (const k of Object.keys(g.cambia)) assert.equal(fattoStazione(sc, g.id, k).cambiato, true);
      const c = sequenza(sc, r.s, ["chi"]).r;
      const o = origine(sc, g.chi_origine);
      assert.ok(c.esito.testo.startsWith(g.chi) && c.esito.testo.includes(o.codice) && c.esito.testo.includes(o.titolo));
      assert.equal(sequenza(sc, passo("o10n7_segui", "chi"), [["guasto", g.id], "chi"]).r.esito.testo, sc.testi.esito_chi_prima_manda);
    }
    assert.equal(sequenza(sc, passo("o10n7_segui", "chi"), [["guasto", "nessuno"], "chi"]).r.esito.testo, sc.testi.esito_chi_senza_guasto);
    assert.ok(D.guasti.some((g) => g.ferma === null && g.id === "validazione"), "la validazione spenta non ferma niente: il dato sbagliato arriva nel CRM");
    assert.ok(D.guasti.some((g) => g.ferma !== null), "almeno un guasto ferma la risposta con un messaggio");
    const anima = esegui(sc, sequenza(sc, passo("o10n7_segui", "chi"), [["guasto", "chiave"]]).s, "manda", st).eventi;
    assert.deepEqual(anima, [{ tipo: "avanza", da: 1, a: fineCorsa(sc, "chiave") }]);
  });

  prova(`[${lingua}] banco_progetto (PO10.N8): sei situazioni in tre passi, quattro pezzi per passo; una scelta sbagliata comincia con «${NO}», spiega senza nominare il pezzo giusto, non è rossa e si riprova; la giusta propone la scheda da ripassare`, () => {
    const L = di("o10n8_prova"), sc = L.scenario, D = sc.casi;
    for (const g of L.segmenti.filter((x) => x.id !== "riassunto")) {
      const st = g.stato_animazione;
      assert.equal(pezziOfferti(st).length, 4);
      let s = st;
      for (const id of st.v.casi) {
        const caso = D.elenco.find((c) => c.id === id);
        assert.equal(sequenza(sc, s, ["controlla"]).r.esito.testo, sc.testi.esito_prima_pezzo);
        for (const d of pezziOfferti(st).filter((x) => x !== caso.giusto)) {
          const r = sequenza(sc, s, [`guarda_${d}`, "controlla"]).r;
          assert.ok(r.esito.testo.startsWith(`${NO}:`), `${id}/${d}: «${r.esito.testo}»`);
          assert.equal(r.esito.classe, "avviso");
          assert.ok(!r.esito.testo.includes(pezzo(sc, caso.giusto).nome), `${id}/${d}: la spiegazione nomina il pezzo giusto`);
        }
        const ok = sequenza(sc, s, [`guarda_${caso.giusto}`, "controlla"]);
        const o = origine(sc, pezzo(sc, caso.giusto).origine);
        assert.ok(ok.r.esito.testo.startsWith(SI) && ok.r.esito.classe === "ok" && ok.r.esito.testo.includes(o.codice));
        assert.match(sequenza(sc, ok.s, ["controlla"]).r.esito.testo, /Situazione dopo|Next situation/);
        assert.equal(sequenza(sc, ok.s, [`guarda_${caso.giusto}`]).r.esito.testo, sc.testi.esito_gia_controllato);
        s = sequenza(sc, ok.s, ["caso_dopo"]).s;
      }
      assert.equal(s.v.indice, 0, "dopo l'ultima situazione si torna alla prima");
      assert.equal(s.v.giusti.length, st.v.casi.length);
    }
    const neiPassi = L.segmenti.filter((g) => g.id !== "riassunto").flatMap((g) => g.stato_animazione.v.casi);
    assert.deepEqual([...neiPassi].sort(), D.elenco.map((c) => c.id).sort());
    assert.ok(D.elenco.some((c) => c.giusto === "nega"), "la regola «se il controllo non risponde, nega» è fra le situazioni");
  });

  prova(`[${lingua}] banco_progetto: errori chiari sui dati sbagliati (nessun ripiego muto)`, () => {
    const sc = di("o10n3_tappa1").scenario, st = passo("o10n3_tappa1", "pezzi");
    assert.throws(() => validaStato(sc, { ...st, in_piu: 1 }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, formato: "inesistente" }), /formato/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["cerca"] }), /non ammesso/);
    assert.throws(() => validaStato(sc, { ...st, comandi: [] }), /senza comandi/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, extra: 1 } }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["pezzo_recinto"] }), /non è della tappa/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, scelte: { volume: null } } }), /scelte con pezzi/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, scelte: { ...st.v.scelte, volume: "forse" } } }), /scelta di volume/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, controllati: ["recinto"] } }), /controllato/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, prova: "boh" } }), /prova/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, previsione: "x" } }), /senza «prevedi»/);
    assert.throws(() => validaStato({ ...sc, progetto: { ...sc.progetto, tappe: [] } }, st), /non ha tappe/);
    assert.throws(() => validaStato({ ...sc, progetto: { ...sc.progetto, origini: {} } }, st), /manca/);
    const sp = passo("o10n3_tappa1", "prova");
    assert.throws(() => validaStato({ ...sc, previsioni: { prova: { ...sc.previsioni.prova, opzioni: sc.previsioni.prova.opzioni.map((o) => ({ ...o, giusta: true })) } } }, sp), /una sola opzione giusta/);
    assert.throws(() => validaStato({ ...sc, previsioni: { prova: { ...sc.previsioni.prova, comando: "pezzo_volume" } } }, sp), /bottone del passo/);
    assert.throws(() => validaStato({ ...sc, previsioni: { prova: { ...sc.previsioni.prova, quando: { inventata: 1 } } } }, sp), /non è nello stato/);
    assert.throws(() => esegui(sc, st, "comando_inventato", st), /azione sconosciuta/);
    assert.throws(() => scegli(sc, st, "inesistente", "a"), /scelta sconosciuta/);
    assert.throws(() => opzioniScelta(sc, st, "controlla"), /non è una scelta/);
    assert.throws(() => riempi("{manca}", {}), /segnaposto/);
    assert.throws(() => riempi(undefined), /testo mancante/);
    assert.throws(() => pianoScena({ ...sc, etichette: {} }, st, kit), /manca/);
    assert.throws(() => pezzo(sc, "inventato"), /assente/);
    assert.throws(() => possibilita({ ...sc, progetto: { ...sc.progetto, tappe: sc.progetto.tappe.map((t) => ({ ...t, pezzi: t.pezzi.map((p) => ({ ...p, prima: "boh" })) })) } }, "volume"), /prima/);
    assert.equal(condizioneVera({}, {}), true);
    assert.equal(condizioneVera({ quando: { a: ["x", "y"] } }, { a: ["y", "x"] }), true, "un elenco vale come insieme");
    assert.equal(condizioneVera({ quando: { a: ["x"] } }, { a: "x" }), false);
    assert.equal(condizioneVera({ quando: { a: { b: 1 } } }, { a: { b: 1, c: 2 } }), true, "un oggetto si confronta voce per voce");
    const s1 = di("o10n1_mappa").scenario, p1 = passo("o10n1_mappa", "tappe");
    assert.throws(() => validaStato(s1, { ...p1, v: { ...p1.v, viste: 9 } }), /oltre/);
    assert.throws(() => validaStato(s1, { ...p1, v: { ...p1.v, viste: 2, mostrata: 0 } }), /fuori/);
    assert.throws(() => validaStato(s1, { ...p1, v: { ...p1.v, origine: "inventato" } }), /origine/);
    assert.throws(() => scegli(s1, passo("o10n1_mappa", "origine"), "origine", "inventato"), /origine/);
    const s2 = di("o10n2_lista").scenario, p2 = passo("o10n2_lista", "sistema");
    assert.throws(() => validaStato(s2, { ...p2, v: { ...p2.v, sistemati: [s2.lista.giuste_da_subito[0]] } }), /da sistemare/);
    assert.throws(() => validaStato({ ...s2, lista: { ...s2.lista, giuste_da_subito: s2.lista.voci } }, p2), /almeno una voce/);
    assert.throws(() => validaStato({ ...s2, lista: { ...s2.lista, giuste_da_subito: ["recinto"] } }, p2), /non è una voce/);
    const s7 = di("o10n7_segui").scenario, p7 = passo("o10n7_segui", "chi");
    assert.throws(() => validaStato(s7, { ...p7, v: { ...p7.v, guasto: "inventato" } }), /assente/);
    assert.throws(() => validaStato(s7, { ...p7, v: { ...p7.v, avanzati: 9 } }), /oltre/);
    assert.throws(() => validaStato({ ...s7, segui: { ...s7.segui, stazioni: s7.segui.stazioni.slice(0, 2) } }, p7), /tre riquadri/);
    assert.throws(() => scegli(s7, p7, "guasto", "inventato"), /assente/);
    const s8 = di("o10n8_prova").scenario, p8 = passo("o10n8_prova", "fondamenta");
    assert.throws(() => validaStato(s8, { ...p8, comandi: ["guarda_volume", "controlla"] }), /meno di due/);
    assert.throws(() => validaStato(s8, { ...p8, comandi: ["guarda_schema", "guarda_recinto", "controlla", "caso_dopo"] }), /non è fra quelli/);
    assert.throws(() => validaStato(s8, { ...p8, v: { ...p8.v, indice: 5 } }), /oltre/);
    assert.deepEqual(aCapoMono("abcdefghij klmnopqrst", 87), ["abcdefghij", "klmnopqrst"]);
    assert.equal(pezzi(sc).length, CFG.tappe.reduce((n, t) => n + t.pezzi.length, 0));
  });
}
