// Prove delle 8 lezioni del nucleo di O8 «AgentOps 2: sorvegliare e diagnosticare» (PO8.N1…PO8.N8, componente
// banco_sorveglianza): dati delle lezioni, regole di ogni scena (che cosa cambia dopo ogni comando), numeri uguali a
// quelli di esercizi/config/incidente_sorveglianza.json, testi senza segnaposto, geometria del piano della scena (ogni
// scritta dentro il suo riquadro e nessuna scritta sopra un'altra, in ogni passo e dopo ogni comando). IT ed EN.
import fs from "node:fs";
import { esegui, scegli, validaStato, riepilogo, pianoScena, misura, eScelta, opzioniScelta, etichettaComando, titoloScena, totali, costoStimato, righeGiro, contiGiro, luceAllarme, fasiNotte, esitoNotte, contaTracce, primaRossa, righePerse, esitoMossa, esitoProva, azioneVera, testoAzione, numero, soldi, orario, aCapoMono, riempi, previsioneDi, valoriNota, testoNota, condizioneVera, FORMATI } from "../../webapp/animazioni/banco_sorveglianza.js";

const LEZIONI = ["o8n1_traccia", "o8n2_dati", "o8n3_giro", "o8n4_allarme", "o8n5_diagnosi", "o8n6_danno", "o8n7_post_mortem", "o8n8_prova"];
const CFG = JSON.parse(fs.readFileSync(new URL("../../esercizi/config/incidente_sorveglianza.json", import.meta.url), "utf8"));
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const TOLLERANZA = 6; // unità di viewBox: la stima delle larghezze è prudente, i riquadri hanno 8-12 unità di margine
const RIPETIZIONI = 4; // quante volte di fila si preme lo stesso comando
const TITOLO_MAX = 45; // caratteri, IT ed EN (regola del lotto 2)

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_sorveglianza: le prove richiedono il kit");
  const tutte = LEZIONI.map((n) => ({ nome: n, L: risolvi(leggi(`${n}.json`), lingua), grezza: leggi(`${n}.json`) }));
  const di = (n) => tutte.find((x) => x.nome === n).L;
  const passo = (n, id) => di(n).segmenti.find((s) => s.id === id).stato_animazione;
  /** Esegue una sequenza: una stringa è un comando, una coppia [scelta, valore] una scelta. */
  const sequenza = (sc, st, azioni) => {
    let s = st, r = null;
    for (const a of azioni) { r = Array.isArray(a) ? scegli(sc, s, a[0], a[1]) : esegui(sc, s, a, st); s = r.stato; }
    return { r, s };
  };
  const rie = (sc, s) => Object.fromEntries(riepilogo(sc, s).map((x) => [x.id, x.valore]));
  const scritte = (sc, s) => pianoScena(sc, s, kit).filter((p) => p.t === "x").map((p) => p.righe.join(" "));
  /** Controlla il piano della scena di uno stato: ogni scritta sta nel suo riquadro e nel viewBox, e due scritte non si sovrappongono. */
  const controllaPiano = (sc, st, dove) => {
    const P = pianoScena(sc, st, kit);
    assert.ok(P.length > 3, `${dove}: piano quasi vuoto`);
    for (const p of P) {
      if (p.t === "r") { assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= VB.w && p.y + p.h <= VB.h + 0.5, `${dove}: rettangolo fuori dal viewBox ${JSON.stringify(p)}`); continue; }
      if (p.t !== "x") continue;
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
    // regola «due scritte non si sovrappongono»: i rettangoli delle righe di testo non si toccano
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
  /** Le etichette che lo studente può vedere nella finestra 3 in un passo (l'interruttore ha due nomi). */
  const etichetteVisibili = (sc, st) => {
    const out = new Set();
    for (const c of st.comandi) {
      if (eScelta(st.formato, c)) for (const o of opzioniScelta(sc, st, c).opzioni) out.add(o.etichetta);
      else { out.add(sc.comandi[c].etichetta); if (sc.comandi[c].etichetta_alt) out.add(sc.comandi[c].etichetta_alt); }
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

  prova(`[${lingua}] banco_sorveglianza: 8 lezioni del nucleo, 3 passi più il riassunto di 3 frasi, titoli corti, Prova tu in tre parti, stati validi, ogni formato usato`, () => {
    const pillole = new Set(), formati = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_sorveglianza", nome);
      pillole.add(L.pillola);
      assert.ok(L.titolo.length <= TITOLO_MAX, `${nome}: titolo di ${L.titolo.length} caratteri`);
      const segs = L.segmenti;
      assert.equal(segs.length, 4, `${nome}: ${segs.length} segmenti (3 passi più il riassunto)`);
      for (const s of segs) {
        assert.ok(validaStato(L.scenario, s.stato_animazione), `${nome}/${s.id}`);
        formati.add(s.stato_animazione.formato);
        assert.equal(s.stato_animazione.passo, s.id);
        assert.equal(s.prova, undefined, `${nome}/${s.id}: niente «prova» testo`);
        assert.ok(s.titolo.length <= TITOLO_MAX, `${nome}/${s.id}: titolo di ${s.titolo.length} caratteri`);
        if (s.id === "riassunto") { assert.ok(!s.prova_tu); continue; }
        assert.match(s.titolo, /^\d\. /, `${nome}/${s.id}: passo senza numero`);
        assert.ok(s.prova_tu && s.prova_tu.dove && s.prova_tu.fai.length && s.prova_tu.guarda, `${nome}/${s.id}: prova_tu`);
        assert.match(s.prova_tu.dove, /(finestra|window) 3/i, `${nome}/${s.id}: il «dove» nomina la finestra 3`);
        assert.match(s.prova_tu.guarda, /(finestra|window) [24]/i, `${nome}/${s.id}: il «guarda» dice in quale finestra guardare`);
        assert.match(s.prova_tu.guarda, /\?$/, `${nome}/${s.id}: il «guarda» è una domanda (regola 8 della Bibbia)`);
      }
      assert.equal(segs.at(-1).id, "riassunto", nome);
      assert.equal(segs.at(-1).narrazione.length, 3, `${nome}: riassunto`);
      assert.ok(segs.some((s) => s.narrazione.some((f) => f.startsWith("• "))), `${nome}: manca un elenco puntato`);
      // il riassunto offre tutti i comandi della scheda (chi ripassa può rifare tutto)
      const tutti = new Set(segs.slice(0, -1).flatMap((s) => s.stato_animazione.comandi).filter((c) => c !== "prevedi")); // la previsione vale la prima volta, non nel ripasso
      if (nome !== "o8n7_post_mortem") assert.deepEqual([...new Set(segs.at(-1).stato_animazione.comandi)].sort(), [...tutti].sort(), `${nome}: comandi del riassunto`);
    }
    assert.deepEqual([...pillole].sort(), ["PO8.N1", "PO8.N2", "PO8.N3", "PO8.N4", "PO8.N5", "PO8.N6", "PO8.N7", "PO8.N8"]);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
  });

  prova(`[${lingua}] banco_sorveglianza: al massimo 250 parole per scheda, nessuna sigla di fonte, nessun esercizio numerato, niente nomi di prodotti o del repo vecchio, niente parole riservate ad altri moduli, fonti interne complete`, () => {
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
      const visibile = JSON.stringify({ t: L.titolo, s: L.sottotitolo, seg: L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova_tu]), sc: L.scenario }).replace(/"_why[^"]*":\s*"[^"]*"/g, "");
      assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(testi.join(" ")), `${nome}: sigla nel testo`);
      assert.doesNotMatch(testi.join(" "), lingua === "it" ? /\besercizio \d/i : /\bexercise \d/i, `${nome}: cita un esercizio numerato`);
      // mandato del lotto 2: nel nucleo nessun nome di prodotto di sorveglianza, mai le etichette del repo vecchio, mai «smistatore»
      assert.doesNotMatch(visibile, /jaeger|opentelemetry|otlp|prometheus|grafana|datadog|langfuse|langsmith|needs follow-up|smistator|patowari|qwen|gen_ai/i, `${nome}: nome di prodotto o del repo vecchio`);
      assert.doesNotMatch(visibile, /\bO\d+\b|PO\d|\bCO\d{2,3}\b/, `${nome}: sigla del corso nel testo visibile`);
      if (lingua === "it") {
        // parole che il nucleo di O8 non usa (PROGETTO_O8 §2.0.5 e §6.5: nascono in anelli che non sono prerequisiti, o sono vietate)
        assert.doesNotMatch(visibile, /\bspan\b|\bevent[oi]\b|\bpermess[oi]\b|\bschem[ai]\b|conferm[ae]|dat[oi] personal|\battribut[oi]\b|\bimpront[ae]\b|\bworkflow\b|\btapp[ae]\b|\buscit[ae]\b|\bnastr[oi]\b|\blent[ei]\b|\bcancell[oi]\b|\btett[oi]\b|\bcartellin[oi]\b|\bgetton[ei]\b|\bcasell[oi]\b|\bpacchett[oi]\b|\blivell[oi]\b|\bstabile\b|\bcandidata\b|\bloop\b|\balert\b|\btrace\b|tracciato|allerta|retrospettiv/i, `${nome}: parola riservata o vietata`);
        // un solo verbo per «far partire»: «avviare», come negli anelli 0-1
        assert.doesNotMatch(visibile, /\blanci[ao]\b|\blanciare\b|\bfai partire\b|\besegui\b/i, `${nome}: verbo diverso da «avviare»`);
      }
      // tracciatura interna: ogni frase della narrazione ha la sua voce, i fatti hanno una fonte
      for (const s of grezza.segmenti) s.narrazione.forEach((f, i) => {
        const v = grezza.fonti.filter((x) => x.segmento === s.id && x.campo === "narrazione" && x.indice === i);
        assert.equal(v.length, 1, `${nome}/${s.id}: narrazione[${i}] con ${v.length} voci di fonte`);
        assert.ok(f.it.includes(v[0].inizio), `${nome}/${s.id}: «${v[0].inizio}» non trovato`);
        assert.ok(v[0].tipo === "didattica" ? v[0].fonti.length === 0 : v[0].fonti.length > 0, `${nome}/${s.id}[${i}]: tipo e fonti incoerenti`);
      });
    }
  });

  prova(`[${lingua}] banco_sorveglianza: ogni nome fra «» nel «Fai» è un comando visibile di quel passo; i bottoni sono nell'ordine in cui il «Fai» li nomina; i nomi fra «» nel «Guarda» e nel testo esistono nella scena`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      const tuttiITesti = JSON.stringify(sc);
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const st = s.stato_animazione;
        const visibili = etichetteVisibili(sc, st);
        const soloBottoni = st.comandi.filter((c) => !eScelta(st.formato, c));
        const posto = new Map(soloBottoni.flatMap((c, i) => [sc.comandi[c].etichetta, sc.comandi[c].etichetta_alt].filter(Boolean).map((e) => [e, i]))); // i due nomi dell'interruttore sono lo stesso bottone
        const citati = s.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1]));
        assert.ok(citati.length > 0, `${nome}/${s.id}: il «Fai» non nomina nessun comando`);
        for (const c of citati) assert.ok(visibili.has(c), `${nome}/${s.id}: «${c}» non è un comando del passo (${[...visibili].join(" | ")})`);
        const ordine = citati.filter((c) => posto.has(c)).map((c) => posto.get(c));
        const primi = ordine.filter((x, i) => ordine.indexOf(x) === i);
        assert.deepEqual(primi, [...primi].sort((a, b) => a - b), `${nome}/${s.id}: ordine dei bottoni diverso dal «Fai»`);
        for (const m of s.prova_tu.guarda.matchAll(/«([^»]+)»/g)) assert.ok(tuttiITesti.includes(m[1]), `${nome}/${s.id}: il «Guarda» nomina «${m[1]}», che nella scena non c'è`);
      }
      // i nomi di contatori, righe e riquadri citati fra «» nella narrazione sono identici a quelli della scena
      // (le frasi dette da qualcuno, riconoscibili dallo spazio o dalla minuscola iniziale, non sono nomi)
      for (const s of L.segmenti) for (const f of s.narrazione) for (const m of f.matchAll(/«([A-Z][^»]*)»/g)) {
        if (/^(Senza colpe|Blameless|Esercizio guidato|Guided exercise)$/.test(m[1])) continue; // un modo di dire e la linguetta della pagina
        assert.ok(tuttiITesti.includes(m[1]), `${nome}/${s.id}: il testo nomina «${m[1]}», che nella scena non c'è`);
      }
    }
  });

  prova(`[${lingua}] banco_sorveglianza: piano della scena in ordine in ogni passo e dopo ogni comando (ripetuto ${RIPETIZIONI} volte, e in ogni coppia); esiti senza segnaposto; lo stato di partenza non cambia`, () => {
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
            for (const c of r.stato.comandi) if (!eScelta(st.formato, c)) assert.ok(etichettaComando(sc, r.stato, c).length > 2);
            x = r.stato;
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

  prova(`[${lingua}] banco_sorveglianza: in ogni scheda almeno 2 «prova tu» su 3 hanno una scelta vera (regole 9 e 30 della Bibbia); una previsione si sceglie prima del comando, e l'esito dice se era giusta e perché`, () => {
    let conPrevisione = 0;
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      const passi = L.segmenti.filter((x) => x.id !== "riassunto");
      // scelta vera = una previsione, una scelta fra opzioni con esiti diversi, o una possibilità da scegliere in una situazione
      const conScelta = passi.filter((x) => x.stato_animazione.comandi.some((c) => eScelta(x.stato_animazione.formato, c) || c.startsWith("luogo_")));
      assert.ok(conScelta.length >= 2, `${nome}: solo ${conScelta.length} «prova tu» su ${passi.length} con una scelta vera`);
      assert.equal(riempi(sc.testi.esito_prima_previsione).length > 10, true);
      for (const x of passi) {
        const st = x.stato_animazione;
        const P = previsioneDi(sc, st);
        if (!P) { assert.equal(st.v.previsione, null); continue; }
        conPrevisione += 1;
        assert.equal(st.comandi[0], "prevedi", `${nome}/${x.id}: la previsione è la prima cosa della finestra 3`);
        assert.ok(x.prova_tu.fai.some((f) => /prevision|prediction/i.test(f)), `${nome}/${x.id}: il «Fai» dice di scegliere la previsione`);
        assert.equal(P.opzioni.filter((o) => o.giusta).length, 1, `${nome}/${x.id}: una sola previsione giusta`);
        assert.ok(P.opzioni.length >= 2 && new Set(P.opzioni.map((o) => o.etichetta)).size === P.opzioni.length);
        // senza previsione il comando non parte e lo dice; lo stato non cambia
        const fermo = esegui(sc, st, P.comando, st);
        assert.equal(fermo.esito.classe, "avviso");
        assert.equal(fermo.esito.testo, sc.testi.esito_prima_previsione);
        assert.deepEqual(fermo.stato, st);
        // GIRO 2 O8: si fanno i passi del «Fai» nell'ordine dei comandi (quelli prima del comando della previsione), poi
        // si preme il comando finché la scena mostra ciò che la domanda chiede; prima di allora nessun verdetto
        const prima = st.comandi.slice(0, st.comandi.indexOf(P.comando)).filter((c) => c !== "prevedi" && !eScelta(st.formato, c));
        const NO = sc.testi.sbagliato.replace(/\.$/, ""); // «Non è così» / «Not quite»: la stessa forma delle altre schede
        const SI = sc.testi.giusto.replace(/\.$/, "");
        assert.ok(/^(Non è così|Not quite)$/.test(NO) && /^(Giusto|Right)$/.test(SI), `${nome}: forme del verdetto «${NO}» / «${SI}»`);
        for (const o of P.opzioni) {
          let scelto = scegli(sc, st, "prevedi", o.id);
          assert.equal(scelto.stato.v.previsione, o.id);
          assert.ok(scelto.esito.testo.includes(o.etichetta) && scelto.esito.testo.includes(sc.comandi[P.comando].etichetta), `${nome}/${x.id}: scelta la previsione, l'esito dice quale comando premere`);
          assert.equal(rie(sc, scelto.stato).previsione, o.etichetta);
          let s = scelto.stato;
          for (const c of prima) s = esegui(sc, s, c, st).stato;
          let r = null;
          for (let k = 0; k < 40; k += 1) {
            r = esegui(sc, s, P.comando, st); s = r.stato;
            if (r.esito.testo.startsWith(NO) || r.esito.testo.startsWith(SI)) break;
            assert.ok(!r.esito.testo.includes(o.verdetto), `${nome}/${x.id}/${o.id}: verdetto prima che la scena lo mostri: «${r.esito.testo}»`);
          }
          const atteso = riempi(o.giusta ? sc.testi.previsione_giusta : sc.testi.previsione_sbagliata, { scelta: o.etichetta, verdetto: o.verdetto });
          assert.ok(r.esito.testo.startsWith(atteso), `${nome}/${x.id}/${o.id}: l'esito COMINCIA con il verdetto e il perché: «${r.esito.testo}»`);
          if (o.giusta) {
            assert.equal(r.esito.classe, "ok");
            assert.ok(r.esito.testo.startsWith(SI) && !r.esito.testo.includes(NO), `${nome}/${x.id}/${o.id}: previsione giusta detta «${SI}»`);
          } else {
            // il punto dello studente: dopo una scelta sbagliata l'esito dice per prima cosa «non è così», mai il solo fatto
            assert.ok(r.esito.testo.startsWith(`${NO}:`), `${nome}/${x.id}/${o.id}: verdetto sbagliato senza «${NO}»: «${r.esito.testo}»`);
            assert.ok(!r.esito.testo.startsWith(SI), `${nome}/${x.id}/${o.id}: verdetto sbagliato che comincia con «${SI}»`);
            assert.equal(r.esito.classe, "avviso", "una previsione sbagliata non è mai rossa (regola 16 della Bibbia)");
          }
          assert.ok(o.verdetto.length > 20, "il verdetto dà il perché, non solo giusto o sbagliato");
        }
      }
    }
    assert.ok(conPrevisione >= 8, `previsioni in ${conPrevisione} passi`);
    // le previsioni giuste dicono ciò che i dati dicono (non sono scritte a mano)
    const s1 = di("o8n1_traccia").scenario, d1 = s1.racconto;
    assert.equal(s1.previsioni.log.opzioni.find((o) => o.giusta).etichetta, String(d1.log.filter((l) => l.lead === d1.lead).length));
    const s5 = di("o8n5_diagnosi").scenario;
    assert.equal(s5.previsioni.filtri.opzioni.find((o) => o.giusta).etichetta, String(contaTracce(s5, s5.diagnosi.filtri.map((f) => f.id))));
    const s4 = di("o8n4_allarme").scenario, st4 = passo("o8n4_allarme", "scheda");
    assert.equal(fasiNotte(s4, st4.v).filter((f) => f.id.endsWith("_suona") || f.id === "giro_attivo").length, 2, "con l'attesa del passo 1 la luce diventa attiva due volte, come dice la previsione giusta");
    assert.equal(s4.previsioni.scheda.opzioni.find((o) => o.giusta).id, "due");
    const s6 = di("o8n6_danno").scenario;
    assert.equal(s6.previsioni.prova.opzioni.find((o) => o.giusta).id === "rossi", esitoProva(s6, "nuova", true) === "rosso");
    assert.throws(() => validaStato(s4, { ...st4, v: { ...st4.v, previsione: "inesistente" } }), /assente/);
    assert.throws(() => validaStato(s4, { ...passo("o8n4_allarme", "riassunto"), v: { ...passo("o8n4_allarme", "riassunto").v, previsione: "due" } }), /senza «prevedi»/);
    assert.throws(() => validaStato({ ...s4, previsioni: { scheda: { ...s4.previsioni.scheda, opzioni: s4.previsioni.scheda.opzioni.map((o) => ({ ...o, giusta: true })) } } }, st4), /una sola opzione giusta/);
  });

  prova(`[${lingua}] banco_sorveglianza: i numeri delle schede sono quelli di esercizi/config/incidente_sorveglianza.json (nessun valore scritto a mano)`, () => {
    const N = CFG.lead_normale, G = CFG.lead_incidente, R = CFG.ricette, NT = CFG.notte;
    const giro = di("o8n3_giro").scenario.giro;
    assert.deepEqual(giro.normale.righe.map((r) => [r.tipo, r.ms, r.token]), N.righe.map((r) => [r.tipo, r.ms, r.token]));
    assert.deepEqual(di("o8n1_traccia").scenario.racconto.righe.map((r) => [r.ms, r.token]), N.righe.map((r) => [r.ms, r.token]));
    assert.deepEqual([giro.guasto.lead, giro.guasto.ripetizioni, giro.guasto.riga_modello.token, giro.guasto.riga_errore.testo, giro.prezzo.per_mille], [G.id, G.ripetizioni, G.riga_modello.token, G.messaggio_errore, CFG.prezzo.per_mille_token]);
    assert.equal(righeGiro(di("o8n3_giro").scenario, G.ripetizioni).length, G.numero_massimo_righe, "le righe del giro a vuoto arrivano al numero massimo della configurazione");
    const al = di("o8n4_allarme").scenario.allarme;
    assert.deepEqual([al.normale, al.soglia, al.picco, al.giro, al.attese.map((a) => a.minuti)], [NT.costo_ora_normale, NT.soglia_costo_ora, NT.picco, NT.giro, NT.attese_min]);
    const dg = di("o8n5_diagnosi").scenario.diagnosi;
    assert.deepEqual(dg.gruppi, CFG.tracce_notte.gruppi);
    assert.deepEqual([dg.ricette.in_uso.numero, dg.ricette.nuova.numero], [R.in_uso, R.nuova]);
    assert.deepEqual(dg.ricette.in_uso.righe.map((r) => r.id), R.istruzioni[R.in_uso]);
    assert.deepEqual(dg.ricette.nuova.righe.map((r) => r.id), R.istruzioni[R.nuova]);
    assert.equal(righePerse(di("o8n5_diagnosi").scenario)[0].id, R.riga_persa);
    const dn = di("o8n6_danno").scenario.danno;
    assert.deepEqual([dn.minuti, dn.lead_arrivati, dn.lead_senza_email, dn.quota_nuova, dn.casi_iniziali, dn.costo_ora_guasto], [CFG.mezzora.minuti, CFG.mezzora.lead_arrivati, CFG.mezzora.lead_senza_email_alla_nuova, R.quota_nuova_su_100, R.casi_di_prova_iniziali, NT.giro.costo_ora - NT.costo_ora_normale]);
    assert.deepEqual([dn.ricette.in_uso.numero, dn.ricette.nuova.numero, dn.ricette.corretta.numero], [R.in_uso, R.nuova, R.corretta]);
    for (const k of ["in_uso", "nuova", "corretta"]) assert.equal(dn.ricette[k].ha_riga, R.istruzioni[R[k]].includes(R.riga_persa), `ha_riga di ${k}`);
    // le etichette dell'agente sono quelle di campagne-crm
    assert.deepEqual(CFG.agente.etichette, ["interested", "not interested", "call back"]);
    // nessun prezzo nei testi della scheda: lo legge la scena
    const testo = di("o8n3_giro").segmenti.flatMap((x) => x.narrazione).join(" ");
    assert.ok(!/\d[.,]\d/.test(testo), "nessun prezzo scritto nel testo di PO8.N3");
  });

  prova(`[${lingua}] banco_sorveglianza (PO8.N1): una riga per pressione; il log si filtra solo dopo averlo mostrato; i totali sono la somma delle righe`, () => {
    const sc = di("o8n1_traccia").scenario;
    const D = sc.racconto;
    const st = passo("o8n1_traccia", "riassunto");
    assert.equal(esegui(sc, st, "mostra_totale", st).esito.classe, "avviso", "senza righe niente totali");
    assert.equal(esegui(sc, st, "tieni_solo", st).esito.classe, "avviso", "senza log niente filtro");
    let { r, s } = sequenza(sc, st, ["manda"]);
    assert.equal(s.v.righe, 1);
    assert.ok(scritte(sc, s).includes(D.righe[0].testo) && !scritte(sc, s).includes(D.righe[1].testo), "una pressione = una riga");
    ({ r, s } = sequenza(sc, s, ["manda", "manda", "manda"]));
    assert.equal(s.v.righe, D.righe.length);
    assert.equal(rie(sc, s).lunga, D.righe.reduce((a, x) => (x.ms > a.ms ? x : a)).testo, "la finestra 4 dice quale riga ha la barra più lunga");
    assert.equal(esegui(sc, s, "manda", st).esito.classe, "avviso", "la traccia è completa");
    ({ r, s } = sequenza(sc, s, ["mostra_log", "tieni_solo", "mostra_totale"]));
    const t = totali(D.righe);
    assert.deepEqual(t, { righe: 4, ms: D.righe.reduce((a, x) => a + x.ms, 0), token: D.righe.reduce((a, x) => a + (x.token || 0), 0) });
    assert.ok(r.esito.testo.includes(String(t.token)) && r.esito.testo.includes(numero(sc, t.ms / 1000, 1)) && r.esito.testo.includes(D.ricetta));
    assert.ok(scritte(sc, s).includes(String(t.token)) && scritte(sc, s).includes(D.ricetta), "i totali sono nella scena");
    assert.equal(D.log.filter((l) => l.lead === D.lead).length, D.righe.length, "nel log le righe della richiesta sono quelle della traccia");
    assert.ok(new Set(D.log.map((l) => l.lead)).size >= 3, "il log mescola almeno tre richieste");
    // la legenda è nella scena prima di ogni riga
    assert.ok(scritte(sc, st).includes(sc.etichette.legenda.split(/\s+/).join(" ")) || scritte(sc, st).some((x) => x.startsWith(sc.etichette.legenda.slice(0, 20))), "legenda in scena a traccia vuota");
  });

  prova(`[${lingua}] banco_sorveglianza (PO8.N2): con «Registra i testi» spento nella riga c'è il codice, acceso c'è il messaggio; il servizio delle tracce ha più lettori del CRM`, () => {
    const sc = di("o8n2_dati").scenario;
    const D = sc.dati;
    const st = passo("o8n2_dati", "riassunto");
    let { r, s } = sequenza(sc, st, ["manda"]);
    assert.equal(r.esito.classe, "ok");
    assert.equal(s.v.mandata, "codice");
    const dopoLinea = (x) => pianoScena(sc, x, kit).filter((p) => p.t === "x" && p.x > 260).map((p) => p.righe.join(" "));
    assert.ok(!dopoLinea(s).some((t) => t.includes(D.messaggio.slice(1, 15))), "il messaggio non attraversa la linea");
    assert.ok(dopoLinea(s).includes(riempi(sc.etichette.codice_lead, { lead: D.lead })));
    assert.equal(etichettaComando(sc, s, "interruttore"), sc.comandi.interruttore.etichetta);
    ({ r, s } = sequenza(sc, s, ["interruttore"]));
    assert.equal(s.v.mandata, null, "cambiata l'impostazione, si rimanda la richiesta");
    assert.equal(etichettaComando(sc, s, "interruttore"), sc.comandi.interruttore.etichetta_alt);
    ({ r, s } = sequenza(sc, s, ["manda"]));
    assert.equal(r.esito.classe, "male");
    assert.ok(dopoLinea(s).some((t) => t.includes(D.messaggio.slice(1, 15))), "il messaggio è nella traccia");
    assert.ok(dopoLinea(s).includes(sc.etichette.testo_uscito));
    ({ r, s } = sequenza(sc, s, ["chi_legge"]));
    assert.ok(D.servizio_lettori.length > D.crm_lettori.length);
    assert.deepEqual([rie(sc, s).lettori_crm, rie(sc, s).lettori_servizio], [String(D.crm_lettori.length), String(D.servizio_lettori.length)]);
    for (const x of D.servizio_lettori) assert.ok(scritte(sc, s).includes(riempi(sc.etichette.punto, { testo: x })));
  });

  prova(`[${lingua}] banco_sorveglianza (PO8.N3): una pressione = una ripetizione per le prime; fino alla fine la stessa riga si ripete quanto dice la configurazione; il costo stimato è token × prezzo`, () => {
    const sc = di("o8n3_giro").scenario;
    const D = sc.giro, G = D.guasto;
    const st = passo("o8n3_giro", "riassunto");
    assert.equal(costoStimato(1000, 0.5), 0.5);
    assert.throws(() => costoStimato(10, 0), /maggiore di zero/);
    assert.equal(esegui(sc, st, "fino_fine", st).esito.classe, "avviso");
    let { r, s } = sequenza(sc, st, ["manda_normale"]);
    const normale = contiGiro(sc, s.v);
    assert.deepEqual([normale.righe, normale.token], [D.normale.righe.length, totali(D.normale.righe).token]);
    assert.ok(Math.abs(normale.costo - (normale.token * D.prezzo.per_mille) / 1000) < 1e-12);
    assert.ok(scritte(sc, s).some((t) => t.includes(String(normale.token)) && t.includes(soldi(sc, normale.costo, D.prezzo.decimali))), "il conto è scritto nella scena con i numeri");
    assert.ok(scritte(sc, s).includes(sc.etichette.prezzo_esempio), "il prezzo è dichiarato d'esempio");
    for (let k = 1; k <= G.a_mano; k += 1) {
      ({ r, s } = sequenza(sc, s, ["manda_guasto"]));
      assert.deepEqual([s.v.vista, s.v.ripetizioni], ["guasto", k]);
      assert.equal(r.esito.classe, "male");
      assert.equal(contiGiro(sc, s.v).righe, 1 + 2 * k);
      assert.equal(righeGiro(sc, k).filter((x) => x.errore).length, k);
    }
    assert.equal(sequenza(sc, s, ["manda_guasto"]).r.esito.classe, "avviso", "dopo le prime si usa «fino alla fine»");
    ({ r, s } = sequenza(sc, s, ["fino_fine"]));
    assert.equal(s.v.ripetizioni, G.ripetizioni);
    assert.deepEqual(r.eventi[0], { tipo: "conta", da: G.a_mano + 1, a: G.ripetizioni }, "le ripetizioni scorrono una alla volta");
    const guasto = contiGiro(sc, s.v);
    assert.equal(guasto.token, (G.ripetizioni + 1) * G.riga_modello.token);
    assert.ok(guasto.costo > 5 * normale.costo, "il giro a vuoto costa molte volte la richiesta normale");
    assert.ok(r.esito.testo.includes(String(G.ripetizioni)) && r.esito.testo.includes(soldi(sc, guasto.costo, D.prezzo.decimali)) && r.esito.testo.includes(String(Math.round(guasto.costo / normale.costo))));
    assert.ok(scritte(sc, s).includes(riempi(sc.etichette.stessa_riga, { n: G.ripetizioni })));
    assert.ok(scritte(sc, s).some((t) => t.includes(G.riga_errore.sotto)), "il messaggio d'errore ha accanto la spiegazione");
    assert.deepEqual([rie(sc, s).costo_normale, rie(sc, s).costo_guasto], [soldi(sc, normale.costo, D.prezzo.decimali), soldi(sc, guasto.costo, D.prezzo.decimali)], "la finestra 4 mette accanto i due costi");
    assert.equal(sequenza(sc, s, ["fino_fine"]).r.esito.classe, "avviso");
  });

  prova(`[${lingua}] banco_sorveglianza (PO8.N4): senza attesa l'allarme suona per il picco; con troppa attesa arriva tardi; con l'attesa giusta ignora il picco; senza destinatario nessuno lo riceve`, () => {
    const sc = di("o8n4_allarme").scenario;
    const D = sc.allarme;
    const st = passo("o8n4_allarme", "riassunto");
    assert.deepEqual([luceAllarme(false, 99, 0), luceAllarme(true, 0, 0), luceAllarme(true, 1, 2), luceAllarme(true, 2, 2)], ["spento", "attivo", "in_attesa", "attivo"]);
    const esito = (id, dest = true) => esitoNotte(sc, { attesa: id, destinatario: dest, fase: null });
    const corta = D.attese.find((a) => a.minuti === 0), lunga = D.attese.reduce((a, x) => (x.minuti > a.minuti ? x : a)), giusta = D.attese.find((a) => a.minuti > D.picco.durata_min && a.id !== lunga.id);
    assert.equal(esito(corta.id).inutili, 1, "0 minuti: il picco fa suonare");
    assert.equal(esito(corta.id).costo_speso, 0);
    assert.equal(esito(lunga.id).inutili, 0);
    assert.ok(Math.abs(esito(lunga.id).costo_speso - (D.giro.costo_ora * lunga.minuti) / 60) < 1e-9, "il costo già speso è il costo all'ora per i minuti di attesa");
    assert.equal(esito(giusta.id).inutili, 0);
    assert.ok(esito(giusta.id).costo_speso < esito(lunga.id).costo_speso);
    assert.ok(esito(giusta.id, false).costo_speso > 10 * esito(lunga.id).costo_speso, "senza destinatario il giro a vuoto dura fino al mattino");
    for (const a of D.attese) for (const d of [true, false]) {
      const v = { attesa: a.id, destinatario: d, fase: null };
      const fasi = fasiNotte(sc, v);
      assert.deepEqual(fasi.map((f) => f.min), [...fasi.map((f) => f.min)].sort((x, y) => x - y), "i momenti della notte sono in ordine");
      assert.equal(fasi[0].luce, "spento");
      assert.equal(fasi.at(-1).luce, "attivo");
      assert.equal(fasi.some((f) => f.id === "picco_suona"), esitoNotte(sc, v).inutili === 1);
      fasi.forEach((f, k) => { assert.ok(sc.etichette[`fase_${f.id}`], `manca la frase del momento ${f.id}`); controllaPiano(sc, { ...st, v: { ...v, fase: k } }, `allarme ${a.id} ${d} fase ${k}`); });
    }
    let { r, s } = sequenza(sc, st, [["attesa", corta.id], "passa_notte"]);
    assert.equal(r.eventi[0].tipo, "fasi", "la notte passa un momento alla volta");
    assert.equal(rie(sc, s).inutili, "1");
    ({ r, s } = sequenza(sc, s, [["attesa", giusta.id]]));
    assert.equal(s.v.fase, null, "cambiata l'attesa, la notte va rifatta");
    ({ r, s } = sequenza(sc, s, ["passa_notte"]));
    assert.equal(r.esito.classe, "ok");
    assert.equal(rie(sc, s).inutili, "0");
    assert.ok(r.esito.testo.includes(orario(sc, D.giro.inizio_min + giusta.minuti)));
    ({ r, s } = sequenza(sc, s, ["interruttore", "passa_notte"]));
    assert.equal(r.esito.classe, "male");
    assert.equal(rie(sc, s).destinatario, sc.etichette.nessuno);
    assert.ok(scritte(sc, s).some((t) => t.includes(sc.etichette.nessun_destinatario)), "la scheda dice che il destinatario manca");
    assert.ok(scritte(sc, s).includes(riempi(sc.etichette.fase_fine_nessuno, { ora: orario(sc, D.fine_min) }).split(/\s+/).join(" ")), "sotto la luce: nessuno lo riceve");
    assert.equal(etichettaComando(sc, s, "interruttore"), sc.comandi.interruttore.etichetta_alt);
    // le quattro righe della scheda hanno il nome scritto e la spiegazione accanto
    for (const k of ["numero", "soglia", "attesa", "destinatario"]) { assert.ok(scritte(sc, st).some((t) => t.startsWith(`${sc.etichette[`scheda_${k}`]}:`)), `riga ${k}`); assert.ok(scritte(sc, st).includes(sc.etichette[`scheda_${k}_spiega`])); }
    // regola 18 della Bibbia: la frase di ogni momento della notte resta almeno (parole ÷ 3) + 1 secondi
    const parole = Math.max(...Object.entries(sc.etichette).filter(([k]) => k.startsWith("fase_")).map(([, t]) => t.split(/\s+/).length));
    assert.ok(sc.tempi.pausa_fase_ms >= (parole / 3 + 1) * 1000, `pausa_fase_ms ${sc.tempi.pausa_fase_ms} per ${parole} parole`);
    for (const l of ["spento", "in_attesa", "attivo"]) assert.ok(scritte(sc, st).includes(sc.etichette[`luce_${l}`]), "i tre stati della luce sono scritti in parole");
    assert.equal(orario(sc, -80), riempi(sc.formati.ora, { h: 22, m: "40" }));
  });

  prova(`[${lingua}] banco_sorveglianza (PO8.N5): i tre filtri, in qualunque ordine, lasciano una traccia; il segno si ferma sulla prima riga rossa; il confronto trova la riga che manca`, () => {
    const sc = di("o8n5_diagnosi").scenario;
    const D = sc.diagnosi;
    const st = passo("o8n5_diagnosi", "riassunto");
    const ids = D.filtri.map((f) => f.id);
    const totale = D.gruppi.reduce((a, g) => a + g.n, 0);
    assert.equal(contaTracce(sc, []), totale);
    for (const a of ids) for (const b of ids) for (const c of ids) if (new Set([a, b, c]).size === 3) {
      assert.ok(contaTracce(sc, [a]) < totale && contaTracce(sc, [a, b]) < contaTracce(sc, [a]) && contaTracce(sc, [a, b, c]) === 1, `ordine ${a},${b},${c}: il conteggio scende fino a 1`);
    }
    assert.equal(esegui(sc, st, "scendi", st).esito.classe, "avviso", "prima i filtri");
    assert.equal(esegui(sc, st, "confronta", st).esito.classe, "avviso");
    let { r, s } = sequenza(sc, st, ids.map((f) => `filtro_${f}`));
    assert.equal(r.esito.classe, "ok");
    assert.equal(rie(sc, s).tracce, "1");
    assert.ok(scritte(sc, s).includes(D.caselle.sintomo.split(/\s+/).join(" ")), "la casella «Sintomo» si riempie");
    assert.equal(sequenza(sc, s, [`filtro_${ids[0]}`]).r.esito.classe, "avviso", "un filtro acceso non si riaccende");
    const rossa = primaRossa(sc);
    assert.ok(rossa > 0, "prima della riga rossa c'è almeno una riga buona");
    for (let k = 1; k <= rossa; k += 1) { ({ r, s } = sequenza(sc, s, ["scendi"])); assert.equal(r.esito.classe, "avviso"); assert.equal(sequenza(sc, s, ["confronta"]).r.esito.classe, "avviso"); }
    ({ r, s } = sequenza(sc, s, ["scendi"]));
    assert.equal(r.esito.classe, "male");
    assert.ok(r.esito.testo.includes(D.traccia.righe[rossa].testo) && r.esito.testo.includes(D.traccia.righe[rossa].sotto), "messaggio e spiegazione insieme");
    assert.equal(sequenza(sc, s, ["scendi"]).s.v.riga, rossa + 1, "il segno non va oltre la prima riga rossa");
    ({ r, s } = sequenza(sc, s, ["confronta"]));
    assert.equal(r.esito.classe, "ok");
    const persa = righePerse(sc);
    assert.equal(persa.length, 1);
    assert.ok(r.esito.testo.includes(persa[0].testo));
    assert.ok(scritte(sc, s).includes(sc.etichette.riga_solo_qui));
    assert.equal(rie(sc, s).caselle, riempi(sc.etichette.k_di_n, { k: 3, n: 3 }));
    assert.match(persa[0].testo, /call back/, "la riga persa usa l'etichetta di campagne-crm");
  });

  prova(`[${lingua}] banco_sorveglianza (PO8.N6): solo il ritorno indietro ferma costo e attese; il caso nuovo fa diventare rossa la ricetta nuova e verde quella corretta`, () => {
    const sc = di("o8n6_danno").scenario;
    const D = sc.danno;
    const st = passo("o8n6_danno", "riassunto");
    assert.deepEqual(esitoMossa(sc, "indietro"), { costo: 0, aspettano: 0, quota_nuova: 0, quota_in_uso: 100 });
    assert.deepEqual(esitoMossa(sc, "correggo"), { costo: (D.costo_ora_guasto * D.minuti) / 60, aspettano: D.lead_senza_email, quota_nuova: D.quota_nuova, quota_in_uso: 100 - D.quota_nuova });
    assert.deepEqual(esitoMossa(sc, "spengo"), { costo: 0, aspettano: D.lead_arrivati, quota_nuova: 0, quota_in_uso: 0 });
    const buone = D.mosse.filter((m) => { const e = esitoMossa(sc, m.id); return e.costo === 0 && e.aspettano === 0; });
    assert.deepEqual(buone.map((m) => m.id), ["indietro"]);
    for (const m of D.mosse) assert.equal(m.classe, m.id === "indietro" ? "ok" : "male");
    assert.equal(esegui(sc, st, "passa", st).esito.classe, "avviso", "prima si sceglie una mossa");
    let { r, s } = sequenza(sc, st, [["mossa", "correggo"], "passa"]);
    assert.equal(r.esito.classe, "male");
    assert.deepEqual([rie(sc, s).costo, rie(sc, s).aspettano], [soldi(sc, esitoMossa(sc, "correggo").costo, D.decimali), String(D.lead_senza_email)]);
    ({ r, s } = sequenza(sc, s, [["mossa", "indietro"]]));
    assert.equal(s.v.ultima, null, "cambiata la mossa, i contatori ripartono");
    ({ r, s } = sequenza(sc, s, ["passa"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual([esitoProva(sc, "nuova", false), esitoProva(sc, "nuova", true), esitoProva(sc, "corretta", true), esitoProva(sc, "in_uso", true)], ["verde", "rosso", "verde", "verde"]);
    ({ r, s } = sequenza(sc, s, ["prova_nuova"]));
    assert.equal(r.esito.classe, "avviso", "senza il caso nuovo i casi passano e il guasto non si vede");
    assert.equal(s.v.prove.nuova, "verde");
    ({ r, s } = sequenza(sc, s, ["aggiungi_caso"]));
    assert.deepEqual(s.v.prove, { nuova: null, corretta: null }, "aggiunto il caso, le prove vanno rifatte");
    ({ r, s } = sequenza(sc, s, ["prova_nuova"]));
    assert.equal(r.esito.classe, "male");
    ({ r, s } = sequenza(sc, s, ["prova_corretta"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual([rie(sc, s).prova_nuova, rie(sc, s).prova_corretta], [sc.etichette.rosso, sc.etichette.verde]);
    assert.ok(scritte(sc, s).includes(riempi(sc.etichette.caso_nuovo, { caso: D.caso_nuovo })));
    assert.equal(sequenza(sc, s, ["aggiungi_caso"]).r.esito.classe, "avviso");
  });

  prova(`[${lingua}] banco_sorveglianza (PO8.N7): quattro sezioni, una per pressione; dalla frase che accusa nasce un buon proposito, dall'altra un'azione vera; le voci si classificano con la regola «chi ed entro quando»`, () => {
    const sc = di("o8n7_post_mortem").scenario;
    const D = sc.registro;
    const st = passo("o8n7_post_mortem", "riassunto");
    assert.equal(D.sezioni.length, 4);
    assert.deepEqual([azioneVera({ cosa: "x", chi: "y", entro: "z" }), azioneVera({ cosa: "x", chi: "y", entro: null }), azioneVera({ cosa: "x", chi: null, entro: "z" }), azioneVera(null)], [true, false, false, false]);
    assert.equal(esegui(sc, st, "scrivi", st).esito.classe, "avviso", "prima il foglio");
    let { r, s } = sequenza(sc, st, ["riempi", "riempi", "riempi", "riempi"]);
    assert.equal(s.v.sezioni, 4);
    assert.equal(sequenza(sc, s, ["riempi"]).r.esito.classe, "avviso");
    assert.equal(sequenza(sc, s, ["scrivi"]).r.esito.classe, "avviso", "prima una frase");
    for (const z of D.sezioni) for (const x of z.righe) assert.ok(scritte(sc, s).includes(x.split(/\s+/).join(" ")), `sezione ${z.id}: «${x}»`);
    ({ r, s } = sequenza(sc, s, [["frase", "a"], "scrivi"]));
    assert.equal(r.esito.classe, "avviso", "mai rosso per una scelta dello studente");
    assert.deepEqual([rie(sc, s).vere, rie(sc, s).propositi], ["0", "1"]);
    const ta = testoAzione(sc, D.frasi[0].azione);
    assert.ok(ta.chi.includes(sc.etichette.nessuno) && ta.entro.includes(sc.etichette.nessuna), "il buon proposito mostra che cosa gli manca");
    ({ r, s } = sequenza(sc, s, [["frase", "b"], "scrivi", "scrivi"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(s.v.scritte, ["a", "b"], "la stessa frase non si scrive due volte");
    assert.deepEqual([rie(sc, s).vere, rie(sc, s).propositi], ["1", "1"]);
    // «senza colpe» non è «senza responsabili»: la spiegazione dell'azione vera nomina il responsabile
    if (lingua === "it") assert.match(D.frasi[1].esito, /responsabile/);
    // le voci
    const sv = passo("o8n7_post_mortem", "vera");
    assert.equal(esegui(sc, sv, "controlla", sv).esito.classe, "avviso");
    assert.ok(D.voci.some(azioneVera) && D.voci.some((x) => !azioneVera(x)), "ci sono voci dei due tipi");
    let x = sv;
    for (const voce of D.voci) {
      const giusta = azioneVera(voce) ? "vera" : "proposito", sbagliata = azioneVera(voce) ? "proposito" : "vera";
      ({ r, s: x } = sequenza(sc, x, [["casella", sbagliata], "controlla"]));
      assert.equal(r.esito.classe, "avviso", "mai rosso per una scelta dello studente");
      assert.equal(x.v.controllato, false, "dopo un errore si può scegliere di nuovo");
      ({ r, s: x } = sequenza(sc, x, [["casella", giusta], "controlla"]));
      assert.equal(r.esito.classe, "ok");
      assert.equal(sequenza(sc, x, [["casella", sbagliata]]).s.v.casella, giusta, "a voce risolta la scelta non cambia più");
      ({ r, s: x } = sequenza(sc, x, ["voce_dopo"]));
    }
    assert.equal(x.v.giuste.length, D.voci.length);
    assert.equal(x.v.indice, 0, "dopo l'ultima voce si torna alla prima");
  });

  prova(`[${lingua}] banco_sorveglianza (PO8.N8): cinque situazioni, quattro possibilità; una scelta sbagliata spiega perché senza dire quella giusta e si può riprovare`, () => {
    const sc = di("o8n8_prova").scenario;
    const D = sc.casi;
    assert.equal(D.elenco.length, 5);
    assert.equal(D.luoghi.length, 4);
    assert.deepEqual([...new Set(D.elenco.map((c) => c.giusto))].sort(), D.luoghi.map((l) => l.id).sort(), "ogni possibilità è la risposta giusta di almeno una situazione");
    const nomi = Object.fromEntries(D.luoghi.map((l) => [l.id, l.etichetta]));
    for (const c of D.elenco) for (const l of D.luoghi) {
      assert.ok(c.spiega[l.id].length > 15, `${c.id}/${l.id}`);
      if (l.id !== c.giusto) assert.ok(!c.spiega[l.id].toLowerCase().includes(nomi[c.giusto].toLowerCase()), `${c.id}: la spiegazione di «${l.etichetta}» nomina la possibilità giusta`);
    }
    const st = passo("o8n8_prova", "capire");
    assert.equal(esegui(sc, st, "controlla", st).esito.classe, "avviso");
    let { r, s } = sequenza(sc, st, ["luogo_postmortem", "controlla"]);
    assert.equal(r.esito.classe, "avviso", "mai rosso per una scelta dello studente");
    assert.equal(s.v.controllato, false, "dopo un errore si può scegliere di nuovo");
    ({ r, s } = sequenza(sc, s, ["luogo_tracce", "controlla"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(s.v.giusti, ["c1"]);
    assert.equal(esegui(sc, s, "luogo_scheda", st).stato.v.scelta, "tracce", "a situazione risolta la scelta non cambia più");
    let x = passo("o8n8_prova", "riassunto");
    for (const c of D.elenco) x = sequenza(sc, x, [`luogo_${c.giusto}`, "controlla", "caso_dopo"]).s;
    assert.equal(x.v.giusti.length, 5);
    assert.equal(x.v.indice, 0, "dopo l'ultima situazione si torna alla prima");
    // i tre passi coprono le cinque situazioni, ognuna una volta
    const neiPassi = di("o8n8_prova").segmenti.filter((g) => g.id !== "riassunto").flatMap((g) => g.stato_animazione.v.casi);
    assert.deepEqual(neiPassi, D.elenco.map((c) => c.id));
  });

  prova(`[${lingua}] banco_sorveglianza (GIRO 2 O8): il verdetto della previsione arriva solo quando la scena mostra ciò che la domanda chiede; prima, nessun «giusto» né «non è così»; in un'altra situazione l'esito lo dice`, () => {
    const NO = /^(Non è così|Not quite):/;
    // O8·1: «Tieni solo» prima di «Mostra il log» non giudica la previsione
    const s1 = di("o8n1_traccia").scenario, p1 = passo("o8n1_traccia", "log");
    let st = scegli(s1, p1, "prevedi", "meta").stato;
    let r = esegui(s1, st, "tieni_solo", p1);
    assert.equal(r.esito.testo, s1.testi.esito_prima_log);
    r = esegui(s1, esegui(s1, st, "mostra_log", p1).stato, "tieni_solo", p1);
    assert.match(r.esito.testo, NO);
    // O8·2: la domanda parla di «Registra i testi» acceso; spento, la previsione non si giudica e l'esito lo dice
    const s2 = di("o8n2_dati").scenario, p2 = passo("o8n2_dati", "testi");
    assert.deepEqual(s2.previsioni.testi.quando, { registra: true });
    st = scegli(s2, p2, "prevedi", "codice").stato;
    r = esegui(s2, st, "manda", p2);
    const nonProvata = riempi(s2.testi.previsione_non_provata, { ricomincia: s2.etichette.ricomincia });
    assert.ok(r.esito.testo.endsWith(nonProvata) && !NO.test(r.esito.testo), `«${r.esito.testo}»`);
    assert.ok(nonProvata.includes(s2.etichette.ricomincia), "l'esito dice quale bottone premere");
    r = esegui(s2, esegui(s2, st, "interruttore", p2).stato, "manda", p2);
    assert.match(r.esito.testo, NO);
    // O8·5: con un filtro solo la domanda (tre filtri insieme) non si giudica; la discesa non giudica prima della riga rossa
    const s5 = di("o8n5_diagnosi").scenario, p5 = passo("o8n5_diagnosi", "filtri");
    r = esegui(s5, scegli(s5, p5, "prevedi", "molte").stato, "filtro_righe", p5);
    assert.ok(r.esito.testo.includes(nonProvata.slice(0, 20)) && !NO.test(r.esito.testo));
    const pr = passo("o8n5_diagnosi", "rossa");
    r = esegui(s5, scegli(s5, pr, "prevedi", "ultima").stato, "scendi", pr);
    assert.equal(r.esito.testo, riempi(s5.testi.esito_riga_buona, { k: 1 }), "riga buona: nessun verdetto");
    // «molte righe» ha un numero, quello della configurazione, nel testo e nell'esito del filtro
    const oltre = String(CFG.tracce_notte.molte_righe_oltre), normali = String(CFG.lead_normale.righe.length);
    const testoFiltri = di("o8n5_diagnosi").segmenti.find((g) => g.id === "filtri").narrazione.join(" ");
    assert.ok(testoFiltri.includes(oltre) && testoFiltri.includes(normali), `il numero di «molte righe» (${oltre}) non è nel testo`);
    const esitoRighe = s5.diagnosi.filtri.find((f) => f.id === "righe").esito;
    assert.ok(esitoRighe.includes(oltre) && esitoRighe.includes(normali));
    // O8·6: senza il caso nuovo la prova non giudica la previsione
    const s6 = di("o8n6_danno").scenario, p6 = passo("o8n6_danno", "prova");
    r = esegui(s6, scegli(s6, p6, "prevedi", "verdi").stato, "prova_nuova", p6);
    assert.ok(!NO.test(r.esito.testo) && !r.esito.testo.includes(s6.previsioni.prova.opzioni[0].verdetto));
    // una condizione che cita una chiave che lo stato non ha è un errore, non un «vero» muto
    assert.throws(() => condizioneVera({ quando: { inventata: 1 } }, { registra: true }), /non è nello stato/);
    assert.equal(condizioneVera({}, {}), true);
    assert.equal(condizioneVera({ quando: { filtri: ["a", "b"] } }, { filtri: ["b", "a"] }), true, "un elenco vale come insieme");
    assert.equal(condizioneVera({ quando: { filtri: ["a", "b"] } }, { filtri: ["a"] }), false);
    assert.equal(condizioneVera({ quando: { filtri: ["a"] } }, { filtri: "a" }), false);
    assert.throws(() => validaStato({ ...s2, previsioni: { ...s2.previsioni, testi: { ...s2.previsioni.testi, quando: { inventata: true } } } }, p2), /non è nello stato/);
    const senzaTesto = { ...s2, testi: { ...s2.testi } };
    delete senzaTesto.testi.previsione_non_provata;
    assert.throws(() => validaStato(senzaTesto, p2), /previsione_non_provata/);
    // O8·8: tre posti dove guardare, una cosa da fare; ognuno lo dice nella scena
    const s8 = di("o8n8_prova").scenario, p8 = passo("o8n8_prova", "capire");
    assert.deepEqual(s8.casi.luoghi.map((l) => l.tipo), ["guarda", "guarda", "guarda", "fai"]);
    const testi8 = scritte(s8, p8);
    assert.equal(testi8.filter((t) => t === s8.etichette.tipo_guarda).length, 3);
    assert.equal(testi8.filter((t) => t === s8.etichette.tipo_fai).length, 1);
    assert.throws(() => validaStato({ ...s8, casi: { ...s8.casi, luoghi: s8.casi.luoghi.map((l) => ({ ...l, tipo: "altro" })) } }, p8), /tipo «altro»/);
    // O8·7: le frasi A e B si leggono nei bottoni, prima della scelta
    const s7 = di("o8n7_post_mortem").scenario, p7 = passo("o8n7_post_mortem", "colpe");
    for (const o of opzioniScelta(s7, p7, "frase").opzioni) assert.ok(/«.{20,}»/.test(o.etichetta), `frase senza testo nel bottone: «${o.etichetta}»`);
  });

  prova(`[${lingua}] banco_sorveglianza: errori chiari sui dati sbagliati (nessun ripiego muto)`, () => {
    const sc = di("o8n3_giro").scenario;
    const st = passo("o8n3_giro", "costo");
    assert.throws(() => validaStato(sc, { ...st, in_piu: 1 }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, formato: "inesistente" }), /formato/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["scendi"] }), /non ammesso/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, vista: "forse" } }), /vista/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, ripetizioni: -1 } }), /intero/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, ripetizioni: sc.giro.guasto.ripetizioni + 1 } }), /oltre/);
    assert.throws(() => validaStato({ ...sc, giro: { ...sc.giro, prezzo: { per_mille: 0, decimali: 3 } } }, st), /maggiore di zero/);
    assert.throws(() => validaStato({ ...sc, giro: { ...sc.giro, normale: { lead: "x", righe: [{ tipo: "strumento", testo: "x", ms: 10, token: 5 }] } } }, st), /non ha token/);
    assert.throws(() => esegui(sc, st, "comando_inventato", st), /azione sconosciuta/);
    assert.throws(() => riempi("{manca}", {}), /segnaposto/);
    assert.throws(() => riempi(undefined), /testo mancante/);
    assert.throws(() => pianoScena({ ...sc, etichette: {} }, st, kit), /manca/);
    assert.throws(() => numero(sc, NaN), /non è un numero/);
    assert.throws(() => numero({ formati: {} }, 1), /manca/);
    const sa = di("o8n4_allarme").scenario, pa = passo("o8n4_allarme", "scheda");
    assert.throws(() => validaStato(sa, { ...pa, v: { ...pa.v, attesa: "m99" } }), /assente/);
    assert.throws(() => validaStato({ ...sa, allarme: { ...sa.allarme, soglia: 1 } }, pa), /soglia/);
    assert.throws(() => validaStato({ ...sa, allarme: { ...sa.allarme, giro: { ...sa.allarme.giro, inizio_min: 10 } } }, pa), /ordine/);
    const sd = di("o8n5_diagnosi").scenario, pd = passo("o8n5_diagnosi", "filtri");
    assert.throws(() => validaStato({ ...sd, diagnosi: { ...sd.diagnosi, gruppi: [...sd.diagnosi.gruppi, sd.diagnosi.gruppi.at(-1)] } }, pd), /una traccia sola/);
    assert.throws(() => validaStato(sd, { ...pd, v: { ...pd.v, riga: 9 } }), /oltre la prima riga rossa/);
    assert.throws(() => validaStato(sd, { ...pd, comandi: ["filtro_nessuno"] }), /manca|assente/);
    const sm = di("o8n6_danno").scenario, pm = passo("o8n6_danno", "mossa");
    assert.throws(() => validaStato(sm, { ...pm, v: { ...pm.v, prove: { nuova: "blu", corretta: null } } }), /prova/);
    const sr = di("o8n7_post_mortem").scenario, pr = passo("o8n7_post_mortem", "foglio");
    assert.throws(() => validaStato(sr, { ...pr, v: { ...pr.v, vista: "altro" } }), /vista/);
    assert.throws(() => scegli(sr, pr, "inesistente", "a"), /scelta sconosciuta/);
    // una riga della traccia con un nome troppo lungo è un errore, non una scritta che esce
    const lungo = JSON.parse(JSON.stringify(sc));
    lungo.giro.normale.righe[0].testo = "x".repeat(80);
    assert.throws(() => pianoScena(lungo, { ...st, v: { vista: "normale", ripetizioni: 0, normale_fatta: true } }, kit), /non sta in/);
    assert.deepEqual(aCapoMono("abcdefghij klmnopqrst", 87), ["abcdefghij", "klmnopqrst"]);
  });

  prova(`[${lingua}] banco_sorveglianza (RIPRESA O8): le note dicono «valori d'esempio» e prendono i numeri dallo scenario (nessuna cifra scritta a mano); i contatori di PO8.N6 contano solo dopo la mossa`, () => {
    const esempio = lingua === "it" ? /valori d'esempio di questa scheda, non prezzi veri/ : /example values for this lesson, not real prices/;
    for (const [n, formato, attesi] of [["o8n3_giro", "giro", (sc) => [numero(sc, CFG.prezzo.per_mille_token, 2)]],
      ["o8n4_allarme", "allarme", (sc) => [numero(sc, CFG.notte.costo_ora_normale), numero(sc, CFG.notte.soglia_costo_ora)]],
      ["o8n6_danno", "danno", (sc) => [numero(sc, CFG.notte.giro.costo_ora - CFG.notte.costo_ora_normale)]]]) {
      const sc = di(n).scenario;
      const grezza = sc.note[formato];
      assert.match(grezza, esempio, `${n}: la nota dichiara i valori d'esempio`);
      assert.ok(!/\d/.test(grezza.replace(/\{\w+\}/g, "").replace(/1000/g, "")), `${n}: cifra scritta a mano nella nota «${grezza}»`);
      const t = testoNota(sc, formato);
      assert.ok(!SEGNAPOSTO.test(t), `${n}: segnaposto nella nota «${t}»`);
      for (const v of attesi(sc)) assert.ok(t.includes(v), `${n}: la nota non dice ${v}: «${t}»`);
    }
    // una nota senza segnaposto resta com'è; un segnaposto senza valore nello scenario è un errore, non un vuoto
    const s1 = di("o8n1_traccia").scenario;
    assert.equal(testoNota(s1, "racconto"), s1.note.racconto);
    const s3 = di("o8n3_giro").scenario;
    assert.throws(() => testoNota({ ...s3, note: { giro: "{inesistente}" } }, "giro"), /segnaposto/);
    assert.throws(() => valoriNota(s3, "formato_inesistente"), /manca/);
    assert.equal(valoriNota(s3, "giro").prezzo_per_mille, numero(s3, s3.giro.prezzo.per_mille, 2));
    // PO8.N6: il contatore del costo conta solo i minuti dopo la mossa (il costo della notte non torna a zero)
    const sd = di("o8n6_danno").scenario;
    const st = passo("o8n6_danno", "mossa");
    const { r } = sequenza(sd, st, [["mossa", "indietro"], "passa"]);
    assert.equal(rie(sd, r.stato).costo, soldi(sd, 0, sd.danno.decimali));
    assert.ok(r.esito.testo.includes("quota_nuova"), "il ritorno indietro dice che la quota_nuova torna a 0");
    assert.doesNotMatch(JSON.stringify(sd.etichette) + JSON.stringify(sd.danno.mosse), lingua === "it" ? /costo speso/i : /cost spent/i);
  });
}
