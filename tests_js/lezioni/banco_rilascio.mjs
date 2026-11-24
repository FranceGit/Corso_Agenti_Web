// Prove delle 8 lezioni del nucleo di O7 «AgentOps 1: rilasciare senza regressioni» (PO7.N1…PO7.N8, componente
// banco_rilascio): dati delle lezioni, regole di ogni scena (che cosa cambia dopo ogni comando), testi senza
// segnaposto, geometria del piano della scena (ogni scritta dentro il suo riquadro e mai sopra un'altra, in ogni
// passo e dopo ogni comando). IT ed EN.
import { esegui, scegli, validaStato, riepilogo, pianoScena, misura, eScelta, interruttoreDi, opzioniScelta, etichettaComando, titoloScena, versioneRicetta, statoNome, conteggio, peggiorati, esitoValuta, esitoControllo, leadNuova, esitoCanarino, statoIndietro, aCapoMono, riempi, valoriNota, FORMATI } from "../../webapp/animazioni/banco_rilascio.js";

const LEZIONI = ["o7n1_ricetta", "o7n2_nome", "o7n3_prove", "o7n4_passa", "o7n5_controllo", "o7n6_canarino", "o7n7_indietro", "o7n8_prova"];
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const TOLLERANZA = 6; // unità di viewBox: la stima delle larghezze è prudente, i riquadri hanno 8-12 unità di margine
const SOPRA_LA_BASE = 0.8; // quota del corpo occupata sopra la linea di base dalle lettere alte (stima prudente)
const SOTTO_LA_BASE = 0.2; // quota del corpo occupata sotto la linea di base dalle lettere con la coda (g, p, q)
const SOVRAPPOSIZIONE_MINIMA = 1; // unità di viewBox sotto cui due riquadri di testo si considerano solo accostati
const RIPETIZIONI = 4; // quante volte di fila si preme lo stesso comando
const PAROLE_MASSIME = 250; // regola del nucleo (config regole_schede.parole_massime_nucleo): qui come specchio
const TITOLO_MASSIMO = 45; // caratteri del titolo di una scheda, IT ed EN (regola del mandato del lotto 2)

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_rilascio: le prove richiedono il kit");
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
  const unaRiga = (testo) => String(testo).split(/\s+/).join(" ");
  /** Controlla il piano della scena di uno stato: ogni scritta sta nel suo riquadro e nel viewBox, e nessuna sopra un'altra. */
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
    // due scritte del piano non si sovrappongono mai (regola del pilota, tests_js/lezioni/banco_repo.mjs): riquadro di
    // ogni scritta = dalla sommità della prima riga alla coda delle lettere dell'ultima, per la larghezza stimata
    const riquadri = P.filter((p) => p.t === "x").map((p) => {
      const m = misura(p, kit);
      const x0 = p.ancora === "middle" ? p.x - m.larghezza / 2 : p.ancora === "end" ? p.x - m.larghezza : p.x;
      return { testo: p.righe.join(" / "), x0, x1: x0 + m.larghezza, y0: p.y - p.px * SOPRA_LA_BASE, y1: m.ultima + p.px * SOTTO_LA_BASE };
    });
    for (let i = 0; i < riquadri.length; i += 1) for (let j = i + 1; j < riquadri.length; j += 1) {
      const a = riquadri[i], b = riquadri[j];
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      assert.ok(!(ox > SOVRAPPOSIZIONE_MINIMA && oy > SOVRAPPOSIZIONE_MINIMA), `${dove}: «${a.testo}» e «${b.testo}» si sovrappongono (${ox.toFixed(0)} × ${oy.toFixed(0)} unità)`);
    }
    return P;
  };
  /** Le etichette che lo studente può vedere nella finestra 3 in un passo (un interruttore ha due nomi). */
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

  prova(`[${lingua}] banco_rilascio: 8 lezioni del nucleo, 3 passi più il riassunto di 3 frasi, Prova tu in tre parti, titoli corti, stati validi`, () => {
    const pillole = new Set(), formati = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_rilascio", nome);
      assert.ok(L.titolo.length <= TITOLO_MASSIMO, `${nome}: titolo di ${L.titolo.length} caratteri`);
      pillole.add(L.pillola);
      const segs = L.segmenti;
      assert.equal(segs.length, 4, `${nome}: ${segs.length} segmenti (3 passi più il riassunto)`);
      for (const s of segs) {
        assert.ok(validaStato(L.scenario, s.stato_animazione), `${nome}/${s.id}`);
        formati.add(s.stato_animazione.formato);
        assert.equal(s.stato_animazione.passo, s.id);
        assert.equal(s.prova, undefined, `${nome}/${s.id}: niente «prova» testo`);
        if (s.id === "riassunto") { assert.ok(!s.prova_tu); continue; }
        assert.match(s.titolo, /^\d\. /, `${nome}/${s.id}: passo senza numero`);
        assert.ok(s.titolo.length <= TITOLO_MASSIMO, `${nome}/${s.id}: titolo del passo lungo`);
        assert.ok(s.prova_tu && s.prova_tu.dove && s.prova_tu.fai.length && s.prova_tu.guarda, `${nome}/${s.id}: prova_tu`);
        assert.match(s.prova_tu.dove, /(finestra|window) 3/i, `${nome}/${s.id}: il «dove» nomina la finestra 3`);
        assert.match(s.prova_tu.guarda, /(finestra|window) [24]/i, `${nome}/${s.id}: il «guarda» dice in quale finestra guardare`);
      }
      assert.equal(segs.at(-1).id, "riassunto", nome);
      assert.equal(segs.at(-1).narrazione.length, 3, `${nome}: riassunto`);
      assert.ok(segs.some((s) => s.narrazione.some((f) => f.startsWith("• "))), `${nome}: manca un elenco puntato`);
    }
    assert.deepEqual([...pillole].sort(), ["PO7.N1", "PO7.N2", "PO7.N3", "PO7.N4", "PO7.N5", "PO7.N6", "PO7.N7", "PO7.N8"]);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
  });

  prova(`[${lingua}] banco_rilascio: al massimo ${PAROLE_MASSIME} parole per scheda, nessuna sigla di fonte, nessun esercizio numerato, niente nomi vecchi, niente parole di altri moduli, un solo verbo per «far partire»`, () => {
    for (const { nome, L, grezza } of tutte) {
      let n = 0;
      const testi = [];
      for (const s of L.segmenti) {
        const t = [...s.narrazione];
        if (s.prova_tu) t.push(s.prova_tu.dove, s.prova_tu.guarda, ...s.prova_tu.fai);
        n += t.join(" ").split(/\s+/).filter(Boolean).length;
        testi.push(...t);
      }
      assert.ok(n <= PAROLE_MASSIME, `${nome}: ${n} parole`);
      const tutto = JSON.stringify({ ...L, fonti: undefined });
      assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(testi.join(" ")), `${nome}: sigla nel testo`);
      assert.doesNotMatch(testi.join(" "), lingua === "it" ? /\besercizio \d/i : /\bexercise \d/i, `${nome}: cita un esercizio numerato`);
      assert.doesNotMatch(tutto, /patowari|smistator|Needs Follow-up|Semantic Versioning|DeepEval|GitHub Actions|\bworkflow\b/i, `${nome}: nomi vecchi o di prodotti che il nucleo non nomina`);
      // parole che il nucleo di O7 non usa (nascono in altri moduli, sono degli approfondimenti o sono vietate)
      if (lingua === "it") {
        const visibile = JSON.stringify({ t: L.titolo, s: L.sottotitolo, seg: L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova_tu]), sc: L.scenario }).replace(/"_why[^"]*":\s*"[^"]*"/g, "");
        assert.doesNotMatch(visibile, /\bschem[ai]\b|\bpermess[oi]\b|\bevent[oi]\b|conferm[ae]|\bram[oi]\b|pull request|\bimpront[ae]\b|linea di base|\btolleranz[ae]\b|\bsogli[ae]\b|\buscit[ae]\b|\bcasell[oi]\b|\bcancell[oi]\b|\bgetton[ei]\b|\bnastr[oi]\b|\btracc[ei]a?\b|\ballarm[ei]\b|set di valutazione|\balias\b|\bdeploy\b|\bCI\b/, `${nome}: parola riservata o vietata`);
        assert.doesNotMatch(visibile, /\blanci(a|are|o|ato|ati)\b|\besegui(re)? i casi|fa(i|re)? girare/i, `${nome}: per «far partire» si usa solo «avviare»`);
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

  prova(`[${lingua}] banco_rilascio (regole della Bibbia, soglie misurabili): il passo 1 non apre con una definizione, ogni «Guarda» è una domanda, ogni scheda ha un «Prova tu» con una scelta, nessuna scritta sparisce da sola`, () => {
    const DEFINIZIONE = lingua === "it" ? /^(?:[A-ZÀ-Ý«][^.?!:]*?)\s(?:è|sono)\s(?:il|lo|la|l'|i|gli|le|un|uno|una|tutto)\b/ : /^(?:[A-Z«][^.?!:]*?)\s(?:is|are)\s(?:the|a|an|everything)\b/;
    const SCELTA = lingua === "it" ? /\boppure\b|\bScegli tu\b|\bDecidi\b|decidi tu|\bScegli (?:una|uno|quale)\b|Scegli «[^»]+» e poi «/ : /\bor\b|\bYou choose\b|\bDecide\b|decide which|\bPick\b|\bChoose (?:a|one|which)\b|Choose «[^»]+» and then «/;
    for (const { nome, L } of tutte) {
      const passi = L.segmenti.filter((s) => s.prova_tu);
      const prima = passi[0].narrazione[0].split(/(?<=[.?!])\s/)[0];
      assert.doesNotMatch(prima, DEFINIZIONE, `${nome}: il passo 1 apre con una definizione («${prima}»)`);
      for (const s of passi) assert.match(s.prova_tu.guarda, /\?/, `${nome}/${s.id}: il «Guarda» non è una domanda`);
      const conScelta = passi.filter((s) => s.prova_tu.fai.some((f) => SCELTA.test(f)) || s.stato_animazione.formato === "casi");
      assert.ok(conScelta.length >= 1, `${nome}: nessun «Prova tu» con una scelta`);
      // nessun timer: gli eventi di un comando sono solo entrate, pulsazioni, scosse e pause; niente «esci» o «nascondi»
      for (const s of L.segmenti) for (const a of azioniDi(L.scenario, s.stato_animazione)) {
        const r = Array.isArray(a) ? scegli(L.scenario, s.stato_animazione, a[0], a[1]) : esegui(L.scenario, s.stato_animazione, a, s.stato_animazione);
        for (const e of r.eventi) assert.ok(["entra", "pulsa", "scuoti", "pausa"].includes(e.tipo), `${nome}/${s.id}/${a}: evento «${e.tipo}»`);
      }
    }
  });

  prova(`[${lingua}] banco_rilascio: ogni pulsante citato nel «Fai» esiste fra i comandi del passo, nell'ordine in cui il «Fai» li nomina; il «Fai» non regala il risultato`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const st = s.stato_animazione;
        const visibili = etichetteVisibili(sc, st);
        for (const f of s.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${nome}/${s.id}: «${m[1]}» non è fra i comandi del passo`);
        assert.ok(!s.prova_tu.fai.some((f) => /(vedrai|you will see|compare |appears)/i.test(f)), `${nome}/${s.id}: il Fai anticipa il risultato`);
        // ogni bottone del passo è nominato nel Fai: nessun bottone «muto» (nei casi le scelte sono libere)
        const nominati = new Set(s.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1])));
        const bottoni = st.comandi.filter((c) => !eScelta(st.formato, c)).map((c) => etichettaComando(sc, st, c));
        if (st.formato !== "casi") for (const b of bottoni) assert.ok(nominati.has(b), `${nome}/${s.id}: il bottone «${b}» non è spiegato nel Fai`);
        // l'ordine dei bottoni nella finestra 3 è quello in cui il Fai li nomina la prima volta
        const ordineFai = [...nominati].filter((x) => bottoni.includes(x));
        assert.deepEqual(bottoni.filter((b) => nominati.has(b)), ordineFai, `${nome}/${s.id}: ordine dei bottoni diverso dal Fai`);
        // i nomi fra «» citati nel «Guarda» esistono nella scena (stessi nomi in testo e scena)
        const tuttiITesti = JSON.stringify(sc);
        for (const m of s.prova_tu.guarda.matchAll(/«([^»]+)»/g)) assert.ok(tuttiITesti.includes(m[1]), `${nome}/${s.id}: il Guarda cita «${m[1]}», che nella scena non c'è`);
      }
    }
  });

  prova(`[${lingua}] banco_rilascio: ogni comando di ogni passo, anche ripetuto e in ogni coppia, dà testi completi e una scena che sta nei riquadri senza scritte sovrapposte`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti) {
        const st = s.stato_animazione;
        controllaPiano(sc, st, `${nome}/${s.id}/inizio`);
        assert.ok(riepilogo(sc, st).every((r) => r.etichetta && !SEGNAPOSTO.test(r.valore)), `${nome}/${s.id}: riepilogo`);
        assert.ok(titoloScena(sc, st).length > 5);
        const azioni = azioniDi(sc, st);
        for (const a of azioni) {
          let x = st;
          for (let k = 0; k < RIPETIZIONI; k += 1) {
            const r = Array.isArray(a) ? scegli(sc, x, a[0], a[1]) : esegui(sc, x, a, st);
            assert.ok(r.esito && r.esito.testo && !SEGNAPOSTO.test(r.esito.testo), `${nome}/${s.id}/${a}: «${r.esito && r.esito.testo}»`);
            assert.ok(["ok", "avviso", "male"].includes(r.esito.classe));
            validaStato(sc, r.stato);
            controllaPiano(sc, r.stato, `${nome}/${s.id}/${a}#${k}`);
            assert.ok(riepilogo(sc, r.stato).every((q) => !SEGNAPOSTO.test(q.valore)), `${nome}/${s.id}/${a}: riepilogo`);
            assert.deepEqual(x, JSON.parse(JSON.stringify(x)), "lo stato di partenza non cambia");
            x = r.stato;
          }
        }
        // ogni coppia e ogni terna di azioni in fila: la scena regge qualunque ordine
        for (const a of azioni) for (const b of azioni) {
          const x = sequenza(sc, st, [a, b, b]).s;
          controllaPiano(sc, x, `${nome}/${s.id}/${a}+${b}`);
          riepilogo(sc, x);
          if (azioni.length <= 6) for (const c of azioni) controllaPiano(sc, sequenza(sc, st, [a, b, c]).s, `${nome}/${s.id}/${a}+${b}+${c}`);
        }
        for (const ordine of [azioni, [...azioni].reverse(), [...azioni, ...azioni]]) {
          let x = st;
          for (const a of ordine) { x = (Array.isArray(a) ? scegli(sc, x, a[0], a[1]) : esegui(sc, x, a, st)).stato; controllaPiano(sc, x, `${nome}/${s.id}/sequenza`); }
        }
        const r = esegui(sc, sequenza(sc, st, azioni).s, "ricomincia", st);
        assert.deepEqual(r.stato, st, `${nome}/${s.id}: ricomincia`);
        assert.equal(r.esito, null);
        assert.throws(() => esegui(sc, st, "comando_inesistente", st), /azione sconosciuta/);
      }
    }
  });

  prova(`[${lingua}] banco_rilascio (PO7.N1): chiave e dati restano fuori dalla ricetta; una frase cambiata dà un numero diverso; la risposta porta il cartellino della ricetta rilasciata`, () => {
    const sc = di("o7n1_ricetta").scenario;
    const D = sc.ricetta;
    const st = passo("o7n1_ricetta", "riassunto");
    assert.equal(D.file.righe.length, 5);
    for (const riga of D.file.righe) assert.ok(riga.spiega.length > 15, "ogni riga del file ha la sua spiegazione");
    assert.ok(!/gsk_|api[_ ]key/i.test(JSON.stringify(D.file)), "nel file della ricetta non c'è nessuna chiave");
    assert.equal(versioneRicetta(sc, 0), "1.3.0");
    assert.notEqual(versioneRicetta(sc, 1), versioneRicetta(sc, 0), "ricetta diversa, numero diverso");
    let { r, s } = sequenza(sc, st, ["aggiungi_chiave", "aggiungi_dati", "aggiungi_chiave"]);
    assert.deepEqual(s.v.fuori, ["chiave", "dati"]);
    assert.equal(r.esito.classe, "avviso");
    assert.equal(scritte(sc, s).filter((t) => t === unaRiga(sc.etichette.fuori_resta)).length, 2, "i due oggetti restano fuori");
    assert.ok(!scritte(sc, s).some((t) => /chiave|key/i.test(t) && t.startsWith('"')), "nessuna riga del file parla della chiave");
    assert.ok(scritte(sc, s).includes('"versione": "1.3.0"'), "aggiungere oggetti non cambia la ricetta");
    ({ r, s } = sequenza(sc, s, ["cambia_frase"]));
    assert.equal(r.esito.classe, "ok");
    assert.ok(scritte(sc, s).includes(`"versione": "${D.versioni[1]}"`), "il numero nel file è cambiato");
    assert.ok(r.esito.testo.includes(D.frasi[0]) && r.esito.testo.includes(D.frasi[1]), "la finestra 4 dice quale frase è cambiata");
    assert.equal(esegui(sc, s, "cambia_frase", st).esito.classe, "avviso", "le frasi d'esempio sono finite");
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.nessun_rilascio)), "prima del rilascio nessuna risposta");
    ({ r, s } = sequenza(sc, s, ["rilascia"]));
    assert.ok(scritte(sc, s).includes(unaRiga(riempi(sc.etichette.cartellino, { versione: D.versioni[1] }))), "il cartellino porta il numero della ricetta rilasciata");
    assert.equal(rie(sc, s).al_lavoro, D.versioni[1]);
    assert.ok(scritte(sc, s).some((t) => t.includes(D.lead.nome)));
    // rilasciando senza modifiche il cartellino porta il numero di partenza
    assert.equal(rie(sc, sequenza(sc, st, ["rilascia"]).s).al_lavoro, "1.3.0");
    if (lingua === "it") assert.match(di("o7n1_ricetta").segmenti[0].narrazione[0], /si chiama AgentOps\.$/, "AgentOps è spiegato in una riga alla prima scheda, dopo il caso concreto");
  });

  prova(`[${lingua}] banco_rilascio (PO7.N2): col nome generico dopo una notte cambia la risposta ma non il file né il numero; col nome esatto non cambia niente finché non lo decidi tu`, () => {
    const sc = di("o7n2_nome").scenario;
    const D = sc.nome;
    const st = passo("o7n2_nome", "riassunto");
    assert.match(D.nome_generico, /latest$/);
    let { r, s } = sequenza(sc, st, [["nome", "generico"], "notte"]);
    let x = statoNome(sc, s.v);
    assert.deepEqual([x.file_cambiato, x.versione_cambiata, x.risposta_cambiata], [false, false, true], "modifica che nessuno ha deciso");
    assert.equal(r.esito.classe, "male");
    assert.equal(x.scritto, D.nome_generico);
    assert.equal(x.modello.id, "nuovo");
    assert.ok(scritte(sc, s).includes(`"modello": "${D.nome_generico}"`), "il file dice ancora il nome generico");
    assert.ok(scritte(sc, s).includes(unaRiga(D.modelli[1].bozza)), "la bozza è quella del modello nuovo");
    assert.equal(esegui(sc, s, "passa_nuovo", st).esito.classe, "avviso", "col nome generico non decidi tu");
    assert.equal(esegui(sc, s, "notte", st).esito.classe, "avviso", "la notte è già passata");
    ({ r, s } = sequenza(sc, st, [["nome", "esatto"]]));
    assert.equal(esegui(sc, s, "passa_nuovo", st).esito.classe, "avviso", "il modello nuovo non è ancora pubblicato");
    ({ r, s } = sequenza(sc, s, ["notte"]));
    x = statoNome(sc, s.v);
    assert.deepEqual([x.file_cambiato, x.versione_cambiata, x.risposta_cambiata], [false, false, false], "col nome esatto niente cambia");
    assert.equal(r.esito.classe, "ok");
    assert.equal(x.modello.id, "oggi");
    assert.equal(x.punta.id, "nuovo", "il fornitore ha comunque spostato il nome generico");
    ({ r, s } = sequenza(sc, s, ["passa_nuovo"]));
    x = statoNome(sc, s.v);
    assert.deepEqual([x.file_cambiato, x.versione_cambiata, x.risposta_cambiata], [true, true, true], "modifica decisa da te, con il suo numero");
    assert.equal(x.versione, D.versioni[1]);
    assert.ok(scritte(sc, s).includes(`"modello": "${D.modelli[1].nome}"`));
    assert.equal(esegui(sc, s, "passa_nuovo", st).esito.classe, "avviso");
    assert.equal(sequenza(sc, s, [["nome", "generico"]]).s.v.notti, 0, "cambiando scelta si riparte da prima della notte");
    // la legenda nomina il bordo e il cartellino, e il cartellino è nella scena
    assert.ok(scritte(sc, st).includes(D.cartellino));
    assert.ok(sc.etichette.legenda_nome.includes(`«${D.cartellino}»`));
    assert.throws(() => scegli(sc, st, "nome", "inventato"), /assente/);
  });

  prova(`[${lingua}] banco_rilascio (PO7.N3): dieci casi, tre etichette di campagne-crm; i conteggi sono calcolati; il caso peggiorato è un «no» letto come interested; lo stesso caso ripetuto non dà sempre lo stesso esito`, () => {
    const sc = di("o7n3_prove").scenario;
    const D = sc.prove;
    const st = passo("o7n3_prove", "riassunto");
    assert.equal(D.casi.length, 10);
    assert.deepEqual(D.etichette_ammesse, ["interested", "not interested", "call back"]);
    assert.deepEqual([conteggio(sc, "in_uso"), conteggio(sc, "nuova")], [9, 8]);
    assert.deepEqual(peggiorati(sc), ["C07"]);
    const c07 = D.casi.find((c) => c.id === "C07");
    assert.deepEqual([c07.attesa, c07.in_uso, c07.nuova], ["not interested", "not interested", "interested"]);
    assert.equal(scritte(sc, st).filter((t) => t === sc.etichette.non_ancora).length, 22, "all'inizio le 20 caselle e i 2 conteggi sono vuoti");
    assert.ok(scritte(sc, st).includes(unaRiga(sc.etichette.legenda_prove)), "la legenda è nella scena");
    assert.equal(esegui(sc, st, "mostra_peggiorati", st).esito.classe, "avviso", "prima servono i due risultati");
    let { r, s } = sequenza(sc, st, ["avvia_in_uso"]);
    assert.equal(r.esito.classe, "ok");
    assert.equal(rie(sc, s).in_uso, riempi(sc.etichette.k_su_n, { k: 9, n: 10 }));
    assert.equal(r.eventi.filter((e) => e.tipo === "entra" && e.dopo).length, 10, "le caselle si riempiono una alla volta");
    ({ r, s } = sequenza(sc, s, ["avvia_nuova"]));
    assert.equal(r.esito.classe, "avviso", "il conteggio è sceso");
    assert.equal(rie(sc, s).nuova, riempi(sc.etichette.k_su_n, { k: 8, n: 10 }));
    // RIPRESA O7 (studente, punto 3): l'esito dice il numero della ricetta nuova, letto dallo scenario
    assert.ok(r.esito.testo.includes(sc.prove.versione_nuova) && r.esito.testo.includes(sc.prove.versione_in_uso), "l'esito nomina le due versioni");
    assert.equal(scritte(sc, s).filter((t) => t === sc.etichette.non_ancora).length, 0);
    ({ r, s } = sequenza(sc, s, ["mostra_peggiorati"]));
    assert.equal(r.esito.classe, "male");
    assert.ok(r.esito.testo.includes("C07"));
    assert.ok(scritte(sc, s).includes(unaRiga(riempi(sc.etichette.fascia_peggiorati, { casi: "C07" }))));
    assert.equal(rie(sc, s).peggiorati, "1");
    ({ r, s } = sequenza(sc, s, ["ripeti"]));
    const e = D.ripetizioni.esiti;
    assert.ok(e.includes(true) && e.includes(false), "con un modello vero lo stesso caso non dà sempre lo stesso esito");
    assert.ok(sc.comandi.ripeti.etichetta.includes(String(e.length)), "il bottone dice quante volte, come i dati");
    assert.ok(r.esito.testo.includes(String(e.filter(Boolean).length)));
    assert.ok(scritte(sc, s).some((t) => t.includes(D.ripetizioni.caso) && t.includes(e.map((ok) => sc.etichette[ok ? "rip_giusto" : "rip_sbagliato"]).join(sc.etichette.rip_separatore))));
    assert.match(sc.note.prove, lingua === "it" ? /esempio/ : /example/, "i risultati sono dichiarati come esempio");
  });

  prova(`[${lingua}] banco_rilascio (PO7.N4): col difetto non passa (codice 1), corretta passa (codice 0), col criterio comodo il difetto passa, con zero casi è un errore (codice 2) e mai «passa»`, () => {
    const sc = di("o7n4_passa").scenario;
    const D = sc.passa;
    const st = passo("o7n4_passa", "riassunto");
    const base = { corretta: false, comodo: false, vuoti: false, avviato: true };
    assert.deepEqual([esitoValuta(sc, base).tipo, esitoValuta(sc, base).codice], ["non_passa", 1]);
    assert.deepEqual([esitoValuta(sc, { ...base, corretta: true }).tipo, esitoValuta(sc, { ...base, corretta: true }).codice], ["passa", 0]);
    assert.equal(esitoValuta(sc, { ...base, comodo: true }).tipo, "passa", "un criterio comodo lascia passare la regressione");
    for (const corretta of [false, true]) for (const comodo of [false, true]) assert.deepEqual([esitoValuta(sc, { corretta, comodo, vuoti: true, avviato: true }).tipo, esitoValuta(sc, { corretta, comodo, vuoti: true, avviato: true }).codice], ["errore", 2], "zero casi: errore, mai «passa»");
    // le righe del file dicono ciò che il controllo fa
    for (const k of ["serio", "comodo"]) {
      assert.ok(D.file.righe[k][0].testo.includes(String(D.criteri[k].minimo)), `${k}: il minimo scritto nel file è quello applicato`);
      assert.ok(D.file.righe[k][1].testo.includes(String(D.criteri[k].mai_peggio)), `${k}: la seconda riga è quella applicata`);
    }
    assert.equal(D.righe.conteggio.includes("{giusti}"), true);
    let { r, s } = sequenza(sc, st, ["avvia"]);
    assert.equal(r.esito.classe, "male");
    assert.deepEqual([rie(sc, s).verdetto, rie(sc, s).codice], [sc.etichette.verdetto_non_passa, "1"]);
    assert.ok(scritte(sc, s).some((t) => t.includes("C07")), "il caso peggiorato è nominato con il motivo");
    assert.ok(scritte(sc, s).includes(`${D.prompt} ${D.comando}`), "il comando è nel terminale");
    assert.equal(D.comando, "python strumenti/valuta.py officina/o7/ricetta.json");
    ({ r, s } = sequenza(sc, s, ["correggi"]));
    assert.equal(s.v.avviato, false, "dopo la correzione i casi vanno riavviati");
    ({ r, s } = sequenza(sc, s, ["avvia"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual([rie(sc, s).verdetto, rie(sc, s).codice], [sc.etichette.verdetto_passa, "0"]);
    ({ r, s } = sequenza(sc, st, ["abbassa", "avvia"]));
    assert.equal(r.esito.classe, "avviso", "passa, ma è un avviso");
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.sotto_passa_comodo)));
    assert.equal(etichettaComando(sc, s, "abbassa"), sc.comandi.abbassa.etichetta_alt);
    ({ r, s } = sequenza(sc, s, ["svuota", "avvia"]));
    assert.equal(r.esito.classe, "male");
    assert.deepEqual([rie(sc, s).verdetto, rie(sc, s).codice, rie(sc, s).casi_nel_file], [sc.etichette.verdetto_errore, "2", "0"]);
    assert.ok(!scritte(sc, s).includes(sc.etichette.verdetto_passa), "con zero casi «passa» non compare");
    ({ r, s } = sequenza(sc, s, ["svuota", "abbassa", "avvia"]));
    assert.equal(rie(sc, s).verdetto, sc.etichette.verdetto_non_passa, "rimessi casi e criterio, il difetto torna a non passare");
    for (const p of ["«python»", "«strumenti/valuta.py»", "«officina/o7/ricetta.json»"]) assert.ok(sc.note.passa.includes(p), `il comando è spiegato pezzo per pezzo: ${p}`);
  });

  prova(`[${lingua}] banco_rilascio (PO7.N5): modifica buona → rilascio; col difetto → rilascio saltato; controllo scollegato → il difetto arriva ai lead; se guarda solo la ricetta, una modifica alle istruzioni passa senza casi`, () => {
    const sc = di("o7n5_controllo").scenario;
    const D = sc.controllo;
    const st = passo("o7n5_controllo", "riassunto");
    const v0 = { scollegato: false, solo_ricetta: false, ultima: null };
    assert.equal(esitoControllo(sc, v0), null);
    const e = (v) => { const x = esitoControllo(sc, { ...v0, ...v }); return [x.parte, x.verdi, x.rilascio, x.versione, x.difetto_ai_lead]; };
    assert.deepEqual(e({ ultima: "buona" }), [true, true, "partito", D.nuova, false]);
    assert.deepEqual(e({ ultima: "difetto" }), [true, false, "saltato", D.in_uso, false]);
    assert.deepEqual(e({ ultima: "difetto", scollegato: true }), [true, false, "lo_stesso", D.nuova, true]);
    assert.deepEqual(e({ ultima: "buona", scollegato: true }), [true, true, "partito", D.nuova, false]);
    assert.deepEqual(e({ ultima: "testo" }), [true, false, "saltato", D.in_uso, false], "anche le istruzioni fanno partire il controllo");
    assert.deepEqual(e({ ultima: "testo", solo_ricetta: true }), [false, null, "senza_casi", D.nuova, true]);
    assert.deepEqual(e({ ultima: "difetto", solo_ricetta: true }), [true, false, "saltato", D.in_uso, false], "la ricetta è sempre guardata");
    for (const k of ["modifica", "casi", "rilascio"]) assert.ok(scritte(sc, st).includes(unaRiga(D.riquadri[k])), `il riquadro «${D.riquadri[k]}» porta il suo nome`);
    assert.ok(scritte(sc, st).includes(unaRiga(sc.etichette.legenda_controllo)), "la legenda dei colori è nella scena");
    let { r, s } = sequenza(sc, st, ["manda_buona"]);
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual([rie(sc, s).casi, rie(sc, s).rilascio, rie(sc, s).ai_lead], [sc.etichette.verdi, sc.etichette.rilascio_partito, D.nuova]);
    ({ r, s } = sequenza(sc, st, ["manda_difetto"]));
    assert.equal(r.esito.classe, "ok", "il controllo ha fatto il suo lavoro");
    assert.deepEqual([rie(sc, s).casi, rie(sc, s).rilascio, rie(sc, s).ai_lead], [sc.etichette.rossi, sc.etichette.rilascio_saltato, D.in_uso]);
    ({ r, s } = sequenza(sc, s, ["scollega"]));
    assert.equal(s.v.ultima, null, "cambiato il collegamento, la modifica va rimandata");
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.fascia_scollegato)));
    ({ r, s } = sequenza(sc, s, ["manda_difetto"]));
    assert.equal(r.esito.classe, "male");
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.lead_con_difetto)));
    ({ r, s } = sequenza(sc, st, ["solo_ricetta", "manda_testo"]));
    assert.equal(r.esito.classe, "male");
    assert.equal(rie(sc, s).casi, sc.etichette.non_avviati);
    assert.equal(etichettaComando(sc, s, "solo_ricetta"), sc.comandi.solo_ricetta.etichetta_alt);
    assert.equal(sequenza(sc, s, ["solo_ricetta", "manda_testo"]).r.esito.classe, "ok");
  });

  prova(`[${lingua}] banco_rilascio (PO7.N6): la quota decide quanti lead ricevono la ricetta nuova; con i criteri il rilascio si ferma da solo e la quota torna a 0; senza criteri nessuno ferma niente`, () => {
    const sc = di("o7n6_canarino").scenario;
    const D = sc.canarino;
    const st = passo("o7n6_canarino", "riassunto");
    assert.equal(leadNuova(20, 5), 1);
    assert.equal(leadNuova(20, 50), 10);
    assert.equal(leadNuova(20, 0), 0);
    assert.equal(D.file.righe.length, 3);
    for (const riga of D.file.righe) assert.ok(riga.spiega.length > 15);
    assert.ok(D.criteri.some((c) => c.misura > c.limite), "almeno un criterio viene superato");
    // i numeri scritti nelle frasi delle quote sono quelli calcolati
    for (const q of D.quote) assert.ok(q.esito_scelta.includes(String(leadNuova(D.n_lead, q.valore))) || q.esito_scelta.match(/dieci|ten/i), `quota ${q.valore}`);
    let { r, s } = sequenza(sc, st, [["quota", "q50"]]);
    assert.equal(esitoCanarino(sc, s.v).n_nuova, 10);
    assert.ok(scritte(sc, s).includes('"quota_nuova": 50'));
    ({ r, s } = sequenza(sc, s, [["quota", "q5"], "avvia"]));
    let x = esitoCanarino(sc, s.v);
    assert.deepEqual([x.fermo, x.quota_file, x.n_nuova, x.visti], [true, 0, 0, 1]);
    assert.equal(r.esito.classe, "ok", "il criterio ha fatto il suo lavoro");
    assert.ok(scritte(sc, s).includes('"quota_nuova": 0'), "la quota nel file è tornata a 0");
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.superato)));
    assert.equal(rie(sc, s).fermo, sc.etichette.si);
    ({ r, s } = sequenza(sc, s, ["togli_criteri"]));
    assert.equal(s.v.avviato, false);
    ({ r, s } = sequenza(sc, s, ["avvia"]));
    x = esitoCanarino(sc, s.v);
    assert.deepEqual([x.fermo, x.quota_file, x.n_nuova], [false, 5, 1], "senza criteri la ricetta nuova continua a lavorare");
    assert.equal(r.esito.classe, "male");
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.limite_tolto)));
    assert.equal(etichettaComando(sc, s, "togli_criteri"), sc.comandi.togli_criteri.etichetta_alt);
    assert.match(sc.note.canarino, lingua === "it" ? /non prezzi veri/ : /not real prices/, "i numeri sono dichiarati come esempio");
    // RIPRESA O7: nessuna cifra scritta a mano nella nota; i limiti si leggono dallo scenario (valoriNota)
    assert.doesNotMatch(sc.note.canarino, /\d/, "nota del canarino senza cifre scritte a mano");
    const nota = riempi(sc.note.canarino, valoriNota(sc, "canarino"));
    for (const c of D.criteri) assert.ok(nota.includes(String(c.limite)), `limite di ${c.id} letto dallo scenario`);
    assert.equal(valoriNota(sc, "canarino").n_lead, D.n_lead);
    const testo = di("o7n6_canarino").segmenti.flatMap((q) => q.narrazione).join(" ");
    assert.doesNotMatch(testo, /centesim|cents|€|\$/, "nessun prezzo nel testo della scheda");
  });

  prova(`[${lingua}] banco_rilascio (PO7.N7): il ritorno indietro è la quota a 0; il cartellino di Elena Vitale dice la ricetta vera; se la ricetta di prima è cancellata non c'è dove tornare; le mosse escono una alla volta`, () => {
    const sc = di("o7n7_indietro").scenario;
    const D = sc.indietro;
    const st = passo("o7n7_indietro", "riassunto");
    const v0 = { tornato: false, cancellata: false, seguita: false, mosse: 0 };
    assert.deepEqual(statoIndietro(sc, v0), { stabile: D.in_uso, quota_file: D.quota, n_nuova: 1, elena: D.nuova, riuscito: false });
    assert.deepEqual(statoIndietro(sc, { ...v0, tornato: true }), { stabile: D.in_uso, quota_file: 0, n_nuova: 0, elena: D.in_uso, riuscito: true });
    assert.deepEqual(statoIndietro(sc, { ...v0, tornato: true, cancellata: true }), { stabile: D.nuova, quota_file: 0, n_nuova: 0, elena: D.nuova, riuscito: false });
    let { r, s } = sequenza(sc, st, ["torna"]);
    assert.equal(r.esito.classe, "ok");
    assert.ok(scritte(sc, s).includes('"quota_nuova": 0'));
    assert.ok(scritte(sc, s).includes(`"ricetta_nuova": "${D.nuova}"`), "la ricetta nuova resta scritta nel file");
    assert.ok(scritte(sc, s).includes(unaRiga(riempi(sc.etichette.gruppo_ricevono, { versione: D.in_uso, n: D.n_lead }))));
    assert.equal(esegui(sc, s, "torna", st).esito.classe, "avviso");
    ({ r, s } = sequenza(sc, s, ["segui"]));
    assert.ok(scritte(sc, s).includes(unaRiga(riempi(sc.etichette.cartellino, { versione: D.in_uso }))));
    ({ r, s } = sequenza(sc, st, ["cancella"]));
    assert.ok(scritte(sc, s).includes(`"ricetta_in_uso": "${D.nuova}"`), "errore voluto: la riga della ricetta in uso dice la nuova");
    ({ r, s } = sequenza(sc, s, ["torna"]));
    assert.equal(r.esito.classe, "male", "non c'è più un posto dove tornare");
    assert.ok(scritte(sc, s).includes(unaRiga(riempi(sc.etichette.gruppo_ricevono, { versione: D.nuova, n: D.n_lead }))), "tutti i lead ricevono ancora la ricetta nuova");
    assert.equal(rie(sc, s).sulla_nuova, riempi(sc.etichette.k_su_n, { k: D.n_lead, n: D.n_lead }));
    ({ r, s } = sequenza(sc, s, ["segui"]));
    assert.ok(scritte(sc, s).includes(unaRiga(riempi(sc.etichette.cartellino, { versione: D.nuova }))));
    ({ r, s } = sequenza(sc, s, ["cancella"]));
    assert.deepEqual([s.v.tornato, s.v.seguita], [false, false], "rimessa la ricetta, si riparte");
    assert.ok(sc.comandi.cancella.etichetta.includes(D.in_uso), "il bottone nomina la ricetta che cancella");
    // RIPRESA O7: nota senza cifre scritte a mano; un nome solo per le due ricette nel file (studente, punto 1)
    assert.doesNotMatch(sc.note.indietro, /\d/, "nota del ritorno indietro senza cifre scritte a mano");
    assert.ok(riempi(sc.note.indietro, valoriNota(sc, "indietro")).includes(String(D.n_lead)));
    const tutto = [...Object.values(sc.testi), ...Object.values(sc.etichette), ...D.file.righe.flatMap((x) => [x.testo, x.spiega])].join(" ").replace(/\{\w+\}/g, "");
    assert.doesNotMatch(tutto, /stabile|candidat|stable|candidate/, "nel file e nei testi solo «ricetta in uso» e «ricetta nuova»");
    // le mosse: una per pressione, nell'ordine dello scenario
    assert.equal(D.mosse.length, 3);
    let m = st;
    for (let k = 0; k < 3; k += 1) {
      const y = esegui(sc, m, "mossa", st);
      assert.equal(y.esito.testo, D.mosse[k].spiega);
      m = y.stato;
      assert.equal(scritte(sc, m).filter((t) => /^\d\. /.test(t)).length, k + 1);
    }
    assert.equal(esegui(sc, m, "mossa", st).esito.classe, "avviso");
  });

  prova(`[${lingua}] banco_rilascio (PO7.N8): sei situazioni, cinque scelte; una scelta sbagliata spiega perché senza dire quella giusta e si può riprovare`, () => {
    const sc = di("o7n8_prova").scenario;
    const D = sc.casi;
    assert.equal(D.elenco.length, 6);
    assert.equal(D.luoghi.length, 5);
    assert.deepEqual([...new Set(D.elenco.map((c) => c.giusto))].sort(), D.luoghi.map((l) => l.id).sort(), "ogni scelta è la risposta giusta di almeno una situazione");
    const nomi = Object.fromEntries(D.luoghi.map((l) => [l.id, l.etichetta]));
    for (const c of D.elenco) for (const l of D.luoghi) {
      assert.ok(c.spiega[l.id].length > 15, `${c.id}/${l.id}`);
      if (l.id !== c.giusto) assert.ok(!c.spiega[l.id].toLowerCase().includes(nomi[c.giusto].toLowerCase()), `${c.id}: la spiegazione di «${l.etichetta}» nomina la scelta giusta`);
    }
    const st = passo("o7n8_prova", "prima");
    assert.equal(esegui(sc, st, "controlla", st).esito.classe, "avviso");
    let { r, s } = sequenza(sc, st, ["fai_versione", "controlla"]);
    assert.equal(r.esito.classe, "male");
    assert.equal(s.v.controllato, false, "dopo un errore si può scegliere di nuovo");
    ({ r, s } = sequenza(sc, s, ["fai_nome", "controlla"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(s.v.giusti, ["c1"]);
    assert.equal(esegui(sc, s, "fai_criterio", st).stato.v.scelta, "nome", "a situazione risolta la scelta non cambia più");
    ({ r, s } = sequenza(sc, s, ["caso_dopo", "fai_criterio", "controlla", "caso_dopo"]));
    assert.deepEqual(s.v.giusti, ["c1", "c2"]);
    assert.equal(s.v.indice, 0, "dopo l'ultima situazione del passo si torna alla prima");
    let x = passo("o7n8_prova", "riassunto");
    for (const c of D.elenco) x = sequenza(sc, x, [`fai_${c.giusto}`, "controlla", "caso_dopo"]).s;
    assert.equal(x.v.giusti.length, 6);
    // la rivelazione arriva a comando («Controlla») e dopo una pausa letta dallo scenario
    assert.equal(esegui(sc, sequenza(sc, st, ["fai_nome"]).s, "controlla", st).eventi[0].tipo, "pausa");
    assert.ok(di("o7n8_prova").scenario.tempi.pausa_rivelazione_ms >= 600, "pausa abbastanza lenta da leggere");
    const dopo = di("o7n8_prova").segmenti.find((q) => q.id === "dopo").narrazione.join(" ");
    assert.match(dopo, lingua === "it" ? /non premi pulsanti: scrivi tu/ : /press no buttons: you type/, "la scheda dice quando si passa dai pulsanti allo scrivere");
  });

  prova(`[${lingua}] banco_rilascio: errori chiari sui dati sbagliati (nessun ripiego muto)`, () => {
    const sc = di("o7n6_canarino").scenario;
    const st = passo("o7n6_canarino", "criteri");
    assert.throws(() => validaStato(sc, { ...st, in_piu: 1 }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, formato: "inesistente" }), /formato/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["torna"] }), /non ammesso/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, quota: "q99" } }), /assente/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, senza_criteri: "forse" } }), /vero o falso/);
    assert.throws(() => validaStato({ ...sc, canarino: { ...sc.canarino, n_lead: 0 } }, st), /nessun lead/);
    assert.throws(() => riempi("{manca}", {}), /segnaposto/);
    assert.throws(() => riempi(undefined), /testo mancante/);
    assert.throws(() => pianoScena({ ...sc, etichette: {} }, st, kit), /manca/);
    const sr = di("o7n1_ricetta").scenario;
    const pr = passo("o7n1_ricetta", "numero");
    assert.throws(() => validaStato({ ...sr, ricetta: { ...sr.ricetta, versioni: ["1.3.0", "1.3.0"] } }, pr), /numero diverso/);
    assert.throws(() => validaStato(sr, { ...pr, v: { ...pr.v, modifiche: 7 } }), /oltre/);
    assert.throws(() => validaStato(sr, { ...pr, v: { ...pr.v, fuori: ["password"] } }), /fuori/);
    const sp = di("o7n3_prove").scenario;
    const pp = passo("o7n3_prove", "caso");
    assert.throws(() => validaStato({ ...sp, prove: { ...sp.prove, casi: [{ ...sp.prove.casi[0], nuova: "Needs Follow-up" }] } }, pp), /fuori dalle ammesse/);
    const sk = di("o7n5_controllo").scenario;
    assert.throws(() => validaStato(sk, { ...passo("o7n5_controllo", "solo"), comandi: ["manda_inventata"] }), /manca|assente/);
    assert.equal(interruttoreDi("passa", "avvia"), null);
    assert.equal(interruttoreDi("passa", "svuota"), "vuoti");
    assert.deepEqual(aCapoMono("abcdefghij klmnopqrst", 87), ["abcdefghij", "klmnopqrst"]);
  });
}
