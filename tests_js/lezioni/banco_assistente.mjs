// Prove delle 8 lezioni del nucleo di O5 «L'assistente su modelli gratuiti» (PO5.N1…PO5.N8, componente
// banco_assistente): dati delle lezioni, regole di ogni scena (che cosa cambia dopo ogni comando), testi senza
// segnaposto, geometria del piano della scena (ogni scritta dentro il suo riquadro, in ogni passo e dopo ogni comando).
// IT ed EN.
import { esegui, scegli, validaStato, riepilogo, pianoScena, misura, eScelta, opzioniScelta, etichettaComando, titoloScena, rispostaDi, risposteUguali, lancioRiga, esitoChiave, mandaRichiesta, controllaOutput, daChiamare, aCapoMono, riempi, FORMATI } from "../../webapp/animazioni/banco_assistente.js";

const LEZIONI = ["o5n1_tre", "o5n2_dove", "o5n3_riga", "o5n4_chiave", "o5n5_guasti", "o5n6_limiti", "o5n7_modulo", "o5n8_prova"];
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const TOLLERANZA = 6; // unità di viewBox: la stima delle larghezze è prudente, i riquadri hanno 8-12 unità di margine
const RIPETIZIONI = 4; // quante volte di fila si preme lo stesso comando

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_assistente: le prove richiedono il kit");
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
  /** Controlla il piano della scena di uno stato: ogni scritta sta nel suo riquadro e nel viewBox. */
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
    // nessuna scritta sopra un'altra: i rettangoli delle righe di testo non si sovrappongono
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

  prova(`[${lingua}] banco_assistente: 8 lezioni del nucleo, 3-4 passi più il riassunto di 3 frasi, Prova tu in tre parti, stati validi`, () => {
    const pillole = new Set(), formati = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_assistente", nome);
      pillole.add(L.pillola);
      const segs = L.segmenti;
      assert.ok(segs.length >= 4 && segs.length <= 5, `${nome}: ${segs.length} segmenti (3-4 passi più il riassunto)`);
      for (const s of segs) {
        assert.ok(validaStato(L.scenario, s.stato_animazione), `${nome}/${s.id}`);
        formati.add(s.stato_animazione.formato);
        assert.equal(s.stato_animazione.passo, s.id);
        assert.equal(s.prova, undefined, `${nome}/${s.id}: niente «prova» testo`);
        if (s.id === "riassunto") { assert.ok(!s.prova_tu); continue; }
        assert.match(s.titolo, /^\d\. /, `${nome}/${s.id}: passo senza numero`);
        assert.ok(s.prova_tu && s.prova_tu.dove && s.prova_tu.fai.length && s.prova_tu.guarda, `${nome}/${s.id}: prova_tu`);
        assert.match(s.prova_tu.dove, /(finestra|window) 3/i, `${nome}/${s.id}: il «dove» nomina la finestra 3`);
        assert.match(s.prova_tu.guarda, /(finestra|window) [24]/i, `${nome}/${s.id}: il «guarda» dice in quale finestra guardare`);
      }
      assert.equal(segs.at(-1).id, "riassunto", nome);
      assert.equal(segs.at(-1).narrazione.length, 3, `${nome}: riassunto`);
      assert.ok(segs.some((s) => s.narrazione.some((f) => f.startsWith("• "))), `${nome}: manca un elenco puntato`);
    }
    assert.deepEqual([...pillole].sort(), ["PO5.N1", "PO5.N2", "PO5.N3", "PO5.N4", "PO5.N5", "PO5.N6", "PO5.N7", "PO5.N8"]);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
  });

  prova(`[${lingua}] banco_assistente: al massimo 250 parole per scheda, nessuna sigla di fonte, nessun esercizio numerato, niente repo vecchio, niente parole riservate ad altri moduli`, () => {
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
      const tutto = JSON.stringify({ ...L, fonti: undefined });
      assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(testi.join(" ")), `${nome}: sigla nel testo`);
      assert.doesNotMatch(testi.join(" "), lingua === "it" ? /\besercizio \d/i : /\bexercise \d/i, `${nome}: cita un esercizio numerato`);
      assert.doesNotMatch(tutto, /patowari|outreach_agent|process_campaign|crm_adottato|LLMService|Needs\sFollow-up/i, `${nome}: nomi del repo vecchio`);
      // parole che il nucleo di O5 non usa (nascono in altri moduli o sono vietate): controllo sui testi che lo studente legge
      if (lingua === "it") {
        const visibile = JSON.stringify({ t: L.titolo, s: L.sottotitolo, seg: L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova_tu]), sc: L.scenario }).replace(/"_why[^"]*":\s*"[^"]*"/g, "");
        assert.doesNotMatch(visibile, /\bschem[ai]\b|\bversion[ei]\b|\bpermess[oi]\b|\bevent[oi]\b|conferm[ae]|\bcache\b|\bimpront[ae]\b|\btapp[ae]\b|\bricett[ae]\b|\buscit[ae]\b|\bmotor[ei]\b|\bfornitor[ei]\b|\bstamp[oi]\b|\bcontratt[oi]\b|rate limit|\bmur[oi]\b|\bgetton[ei]\b|\bperl[ae]\b|\bpuntine\b/i, `${nome}: parola riservata o vietata`);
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

  prova(`[${lingua}] banco_assistente: ogni pulsante citato nel «Fai» esiste fra i comandi del passo, nell'ordine in cui il «Fai» li nomina; il «Fai» non regala il risultato`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const st = s.stato_animazione;
        const visibili = etichetteVisibili(sc, st);
        for (const f of s.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${nome}/${s.id}: «${m[1]}» non è fra i comandi del passo`);
        assert.ok(!s.prova_tu.fai.some((f) => /(vedrai|you will see|compare |appears)/i.test(f)), `${nome}/${s.id}: il Fai anticipa il risultato`);
        // ogni bottone del passo è nominato nel Fai: nessun bottone «muto» (nei casi i posti sono scelte libere)
        const nominati = new Set(s.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1])));
        const bottoni = st.comandi.filter((c) => !eScelta(st.formato, c)).map((c) => etichettaComando(sc, st, c));
        if (st.formato !== "casi") for (const b of bottoni) assert.ok(nominati.has(b), `${nome}/${s.id}: il bottone «${b}» non è spiegato nel Fai`);
        // l'ordine dei bottoni nella finestra 3 è quello in cui il Fai li nomina la prima volta
        const ordineFai = [...nominati].filter((x) => bottoni.includes(x));
        assert.deepEqual(bottoni.filter((b) => nominati.has(b)), ordineFai, `${nome}/${s.id}: ordine dei bottoni diverso dal Fai`);
      }
    }
  });

  prova(`[${lingua}] banco_assistente: ogni comando di ogni passo, anche ripetuto, dà testi completi e una scena che sta nei riquadri`, () => {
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
        // ogni coppia di azioni in fila (scelta + bottone, bottone + bottone): la scena regge qualunque ordine
        for (const a of azioni) for (const b of azioni) {
          const x = sequenza(sc, st, [a, b, b]).s;
          controllaPiano(sc, x, `${nome}/${s.id}/${a}+${b}`);
          riepilogo(sc, x);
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

  prova(`[${lingua}] banco_assistente (PO5.N1): il backend finto dà due risposte identiche, un modello vero no; la parola fra quadre dice chi ha risposto`, () => {
    const sc = di("o5n1_tre").scenario;
    const st = passo("o5n1_tre", "riassunto");
    assert.deepEqual(sc.tre.backend.map((b) => b.id), ["finto", "ollama", "groq"]);
    assert.ok(risposteUguali(sc, "finto") && !risposteUguali(sc, "ollama") && !risposteUguali(sc, "groq"));
    assert.ok(rispostaDi(sc, "finto", 0).startsWith("[finto] Ciao! Sono l'assistente finto dell'Officina: rispondo sempre uguale, senza rete."), "la risposta del finto è quella vera dell'assistente");
    assert.ok(rispostaDi(sc, "groq", 0).startsWith("[groq] "));
    assert.equal(esegui(sc, st, "chiedi_ancora", st).esito.classe, "avviso", "prima serve una prima risposta");
    let { r, s } = sequenza(sc, st, ["chiedi", "chiedi_ancora"]);
    assert.equal(r.esito.classe, "ok");
    assert.equal(rie(sc, s).confronto, sc.etichette.uguali);
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.risposta_2_uguale)));
    ({ r, s } = sequenza(sc, s, [["backend", "groq"]]));
    assert.equal(s.v.risposte, 0, "cambiando backend le risposte di prima spariscono");
    ({ r, s } = sequenza(sc, s, ["chiedi", "chiedi_ancora"]));
    assert.equal(r.esito.classe, "avviso");
    assert.equal(rie(sc, s).confronto, sc.etichette.diverse);
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.risposta_2_diversa)));
    assert.throws(() => scegli(sc, st, "backend", "openai"), /assente/);
  });

  prova(`[${lingua}] banco_assistente (PO5.N2): solo con Groq il testo lascia il computer; Ollama spento ferma la richiesta con il messaggio vero; la tabella si riempie una riga alla volta`, () => {
    const sc = di("o5n2_dove").scenario;
    const D = sc.dove;
    const st = passo("o5n2_dove", "riassunto");
    assert.deepEqual(D.backend.map((b) => b.lato), ["computer", "computer", "rete"]);
    let { r, s } = sequenza(sc, st, [["backend", "ollama"], "chiedi"]);
    assert.equal(r.esito.classe, "ok");
    assert.equal(rie(sc, s).testo, sc.etichette.testo_computer);
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.stato_computer)));
    ({ r, s } = sequenza(sc, s, [["backend", "groq"]]));
    assert.equal(s.v.chiesto, null, "cambiando backend la domanda di prima sparisce");
    ({ r, s } = sequenza(sc, s, ["chiedi"]));
    assert.equal(r.esito.classe, "avviso");
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.stato_rete)));
    ({ r, s } = sequenza(sc, st, ["interruttore", ["backend", "ollama"], "chiedi"]));
    assert.equal(r.esito.classe, "male");
    assert.equal(s.v.chiesto, "ferma");
    assert.ok(r.esito.testo.includes("Ollama non risponde su http://127.0.0.1:11434/api/chat ([Errno 111] Connection refused)"), "messaggio vero");
    assert.ok(r.esito.testo.includes("oppure usa il backend finto"));
    assert.equal(etichettaComando(sc, s, "interruttore"), sc.comandi.interruttore.etichetta_alt);
    assert.equal(sequenza(sc, s, [["backend", "finto"], "chiedi"]).r.esito.classe, "ok", "con Ollama spento il finto risponde lo stesso");
    assert.equal(sequenza(sc, s, ["interruttore", "chiedi"]).r.esito.classe, "ok", "riacceso, Ollama risponde");
    // tabella: 4 righe, una per pressione; i «sì» stanno tutti nella colonna di Groq
    assert.equal(D.tabella.length, 4);
    const no = scritte(sc, st).filter((t) => t === sc.etichette.non_ancora).length;
    assert.equal(no, 12, "all'inizio le 12 celle sono coperte");
    ({ r, s } = sequenza(sc, st, ["riga_tabella"]));
    assert.equal(scritte(sc, s).filter((t) => t === sc.etichette.non_ancora).length, 9);
    ({ r, s } = sequenza(sc, s, ["riga_tabella", "riga_tabella", "riga_tabella", "riga_tabella"]));
    assert.equal(s.v.righe, 4);
    assert.equal(r.esito.classe, "avviso", "oltre la quarta riga non c'è altro");
    for (const riga of D.tabella.slice(0, 3)) assert.deepEqual([riga.valori.finto, riga.valori.ollama, riga.valori.groq], [sc.etichette.no, sc.etichette.no, sc.etichette.si], riga.id);
  });

  prova(`[${lingua}] banco_assistente (PO5.N3): il file dice finto; la variabile vince sul file senza cambiarlo; un valore fuori elenco ferma con codice 2 e il messaggio vero`, () => {
    const sc = di("o5n3_riga").scenario;
    const D = sc.riga;
    const st = passo("o5n3_riga", "riassunto");
    assert.equal(D.file.righe.length, 4);
    for (const riga of D.file.righe) assert.ok(riga.spiega.length > 20, "ogni riga del file ha la sua spiegazione");
    assert.ok(D.file.righe[0].testo.includes(`"backend": "${D.nel_file}"`));
    for (const a of D.ammessi) { assert.ok(D.file.righe[2].testo.includes(`"${a}"`)); assert.ok(D.errore_non_ammesso.includes(`'${a}'`), "il messaggio elenca gli ammessi"); }
    assert.ok(D.file.righe[3].testo.includes(D.variabile));
    let l = lancioRiga(sc, "nessuna");
    assert.deepEqual([l.backend, l.codice, l.da_variabile, l.righe.length], ["finto", 0, false, 2]);
    assert.equal(l.righe[0].testo, '$ python -m assistente "ciao"');
    l = lancioRiga(sc, "ollama");
    assert.deepEqual([l.backend, l.codice, l.da_variabile], ["ollama", 0, true]);
    assert.equal(l.righe[0].testo, "$ export ASSISTENTE_BACKEND=ollama");
    assert.ok(l.righe[2].testo.startsWith("[ollama] "));
    l = lancioRiga(sc, "openai");
    assert.deepEqual([l.backend, l.codice], [null, 2]);
    assert.equal(l.righe.at(-1).testo, "ERRORE: ASSISTENTE_BACKEND='openai' non ammesso: scegli fra ['finto', 'ollama', 'groq']", "messaggio vero");
    let { r, s } = sequenza(sc, st, ["lancia"]);
    assert.deepEqual(rie(sc, s), { nel_file: "finto", variabile: sc.etichette.non_impostata, risponde: "finto", codice: "0" });
    ({ r, s } = sequenza(sc, s, [["variabile", "ollama"]]));
    assert.equal(s.v.codice, null, "cambiata la variabile, il comando va rilanciato");
    ({ r, s } = sequenza(sc, s, ["lancia"]));
    assert.deepEqual(rie(sc, s), { nel_file: "finto", variabile: "ollama", risponde: "ollama", codice: "0" });
    assert.ok(scritte(sc, s).some((t) => t.includes('"backend": "finto"')), "il file non è cambiato");
    ({ r, s } = sequenza(sc, s, [["variabile", "openai"], "lancia"]));
    assert.equal(r.esito.classe, "male");
    assert.deepEqual(rie(sc, s), { nel_file: "finto", variabile: "openai", risponde: sc.etichette.nessuno, codice: "2" });
    if (lingua === "it") for (const p of ["«python»", "«-m assistente»", "virgolette"]) assert.ok(sc.testi.esito_file.includes(p), `il comando è spiegato pezzo per pezzo: ${p}`);
  });

  prova(`[${lingua}] banco_assistente (PO5.N4): chiave nel file → rifiuto; chiave nel segreto → risposta; segreto vuoto → errore in tre fasce con i comandi chiusi finché non li apri`, () => {
    const sc = di("o5n4_chiave").scenario;
    const D = sc.chiave;
    const st = passo("o5n4_chiave", "riassunto");
    assert.deepEqual(D.casi.map((c) => esitoChiave(sc, c.id)), ["chiave_nel_file", "ok", "segreto_vuoto"]);
    assert.equal(esegui(sc, st, "lancia", st).esito.classe, "avviso", "prima si sceglie la situazione");
    for (const m of Object.values(D.messaggi)) { assert.deepEqual(m.fasce.map((f) => f.id), ["cosa", "perche", "fare"], "un errore parlante ha tre parti"); assert.equal(m.codice, 2); }
    assert.ok(!/gsk_[A-Za-z0-9]{8,}/.test(JSON.stringify(sc)), "nessuna chiave, nemmeno finta, nei dati");
    let { r, s } = sequenza(sc, st, [["caso", "nel_file"], "lancia"]);
    assert.equal(r.esito.classe, "male");
    assert.ok(scritte(sc, s).some((t) => t.includes("groq.variabile_chiave deve essere il NOME")), "il messaggio nomina il campo");
    assert.equal(rie(sc, s).codice, "2");
    ({ r, s } = sequenza(sc, st, [["caso", "nel_segreto"], "lancia"]));
    assert.equal(r.esito.classe, "ok");
    assert.equal(rie(sc, s).codice, "0");
    assert.ok(scritte(sc, s).some((t) => t.startsWith("[groq] ")));
    assert.equal(esegui(sc, s, "mostra_comandi", st).esito.classe, "avviso", "senza errore non ci sono comandi da aprire");
    ({ r, s } = sequenza(sc, st, [["caso", "vuoto"], "lancia"]));
    assert.equal(r.esito.classe, "male");
    const chiuso = scritte(sc, s).join(" ");
    assert.ok(chiuso.includes("la variabile d'ambiente GROQ_API_KEY è vuota o assente") && chiuso.includes("aggiungila come segreto GROQ_API_KEY"), "messaggio vero");
    assert.ok(!chiuso.includes("set GROQ_API_KEY") && chiuso.includes(sc.etichette.comandi_chiusi), "i comandi per Windows e Linux restano chiusi");
    ({ r, s } = sequenza(sc, s, ["mostra_comandi"]));
    assert.ok(scritte(sc, s).join(" ").includes("set GROQ_API_KEY=... (Windows) o export GROQ_API_KEY=... (Linux/macOS)"));
    for (const k of ["fascia_cosa", "fascia_perche", "fascia_fare"]) assert.ok(scritte(sc, s).includes(sc.etichette[k]), `la scena ha la fascia «${sc.etichette[k]}»`);
    assert.equal(sequenza(sc, s, [["caso", "nel_segreto"]]).s.v.lanciato, false, "cambiata situazione, il comando va rilanciato");
  });

  prova(`[${lingua}] banco_assistente (PO5.N5): stesso guasto, l'assistente si ferma con codice 2 e tre fasce, campagne-crm dichiara «Campaign completed» con 5 email vuote; il log ha l'errore`, () => {
    const sc = di("o5n5_guasti").scenario;
    const D = sc.guasti;
    const st = passo("o5n5_guasti", "riassunto");
    assert.deepEqual(D.elenco.map((g) => g.id), ["chiave", "rete"]);
    for (const g of D.elenco) {
      assert.deepEqual(g.assistente.fasce.map((f) => f.id), ["cosa", "perche", "fare"]);
      assert.equal(g.assistente.codice, 2);
      assert.equal(g.altro.dichiara, "Campaign completed");
      assert.equal(g.altro.email.length, 5);
      assert.ok(g.altro.email.every((e) => e.testo === null), "email vuote");
      assert.ok(g.altro.log.some((x) => x.errore && x.testo.startsWith("model call failed")));
    }
    assert.ok(D.elenco[0].assistente.fasce[0].testo.includes("Groq ha rifiutato la chiave in GROQ_API_KEY (HTTP 401)"), "messaggio vero");
    assert.ok(D.elenco[1].assistente.fasce[2].testo.includes("usa il backend finto o ollama"), "messaggio vero");
    assert.equal(esegui(sc, st, "lancia", st).esito.classe, "avviso");
    let { r, s } = sequenza(sc, st, [["guasto", "chiave"]]);
    assert.equal(esegui(sc, s, "apri_log", st).esito.classe, "avviso", "il log si apre dopo il lancio");
    assert.equal(titoloScena(sc, s), riempi(sc.etichette.titolo_scena_guasti_scelto, { nome: D.elenco[0].etichetta }), "in alto il guasto scelto");
    ({ r, s } = sequenza(sc, s, ["lancia"]));
    assert.deepEqual(rie(sc, s), { codice: "2", dichiara: "Campaign completed", email: riempi(sc.etichette.k_di_n, { k: 0, n: 5 }), errori_log: sc.etichette.non_ancora });
    assert.ok(scritte(sc, s).includes('"emails_sent": 5'));
    assert.ok(!scritte(sc, s).some((t) => t.includes("model call failed")), "a log chiuso l'errore non si vede");
    ({ r, s } = sequenza(sc, s, ["apri_log"]));
    assert.equal(r.esito.classe, "male");
    assert.equal(rie(sc, s).errori_log, "10");
    assert.ok(scritte(sc, s).some((t) => t.includes("model call failed")));
    ({ r, s } = sequenza(sc, s, [["guasto", "rete"]]));
    assert.deepEqual([s.v.lanciato, s.v.log], [false, false], "cambiato guasto, si rilancia");
    if (lingua === "it") for (const [k, parole] of [["esito_lancio", ["HTTP 401", "Campaign completed", "emails_sent", "unknown"]], ["esito_log", ["model call failed", "401 Unauthorized"]]]) for (const p of parole) assert.ok(D.elenco[0][k].includes(p), `${k} non spiega «${p}»`);
  });

  prova(`[${lingua}] banco_assistente (PO5.N6): la frase si spezza in token; con le richieste lunghe il tetto dei token arriva prima di quello delle richieste; aspettando si riparte`, () => {
    const sc = di("o5n6_limiti").scenario;
    const D = sc.limiti;
    const st = passo("o5n6_limiti", "riassunto");
    assert.equal(D.pezzi.join(""), D.frase);
    const parole = D.frase.split(/\s+/).length;
    assert.equal(parole / D.pezzi.length, 0.75, "tre quarti di parola per token, come dice la definizione");
    assert.deepEqual(mandaRichiesta(sc, { richieste: 0, token: 0, rifiutata: null }, D.costo.breve), { richieste: 1, token: D.costo.breve, rifiutata: null });
    assert.equal(mandaRichiesta(sc, { richieste: D.tetti.richieste, token: 0, rifiutata: null }, 1).rifiutata, "richieste");
    assert.equal(mandaRichiesta(sc, { richieste: 0, token: D.tetti.token, rifiutata: null }, 1).rifiutata, "token");
    let { r, s } = sequenza(sc, st, ["spezza"]);
    assert.ok(r.esito.testo.includes(String(D.pezzi.length)) && r.esito.testo.includes(String(parole)));
    assert.ok(scritte(sc, s).includes(riempi(sc.etichette.conteggio, { n: D.pezzi.length, parole })));
    ({ r, s } = sequenza(sc, s, ["manda", "manda", "manda"]));
    assert.deepEqual([s.v.richieste, s.v.token, s.v.rifiutata], [3, 3 * D.costo.breve, null]);
    ({ r, s } = sequenza(sc, s, ["manda_lunghe"]));
    assert.equal(s.v.rifiutata, "token", "il tetto dei token arriva per primo");
    assert.ok(s.v.richieste < D.tetti.richieste && s.v.token <= D.tetti.token && s.v.token + D.costo.lunga > D.tetti.token);
    assert.equal(r.esito.classe, "male");
    assert.ok(r.esito.testo.includes(`limite del piano gratuito di Groq raggiunto (richieste o token): riprova fra ${D.attesa_secondi} secondi. Nessuna risposta inventata al suo posto.`), "messaggio vero");
    assert.ok(scritte(sc, s).some((t) => t.includes(`riprova fra ${D.attesa_secondi} secondi`)), "il messaggio è nella scena");
    const fermo = { ...s.v };
    ({ r, s } = sequenza(sc, s, ["manda"]));
    assert.deepEqual(s.v, fermo, "dopo il rifiuto insistere non cambia niente");
    assert.equal(r.esito.classe, "male");
    ({ r, s } = sequenza(sc, s, ["aspetta"]));
    assert.deepEqual([s.v.richieste, s.v.token, s.v.rifiutata], [0, 0, null]);
    assert.equal(sequenza(sc, s, ["manda"]).r.esito.classe, "ok");
    // le 10 lunghe da zero: stesso esito (il passo 3 parte da zero)
    assert.equal(sequenza(sc, passo("o5n6_limiti", "tetto"), ["manda_lunghe"]).s.v.rifiutata, "token");
    // nessun numero dei tetti nel testo della scheda: li legge la scena
    const testo = di("o5n6_limiti").segmenti.flatMap((x) => x.narrazione).join(" ");
    assert.ok(!testo.includes(String(D.tetti.richieste)) && !testo.includes(String(D.tetti.token)), "i tetti non sono scritti nel testo");
    assert.match(sc.note.limiti, /20\/11\/2026/, "la data di lettura è scritta una volta, nella nota");
  });

  prova(`[${lingua}] banco_assistente (PO5.N7): un output giusto entra nel CRM, uno sbagliato è rifiutato; a validazione spenta entra e sparisce da «Da chiamare oggi»; un campo in più è rifiutato`, () => {
    const sc = di("o5n7_modulo").scenario;
    const D = sc.modulo;
    const st = passo("o5n7_modulo", "riassunto");
    assert.deepEqual(controllaOutput(sc, "sara"), []);
    assert.deepEqual(controllaOutput(sc, "marco"), [{ campo: "punteggio", motivo: "tipo" }]);
    assert.deepEqual(controllaOutput(sc, "nadia"), [{ campo: "azione", motivo: "in_piu" }]);
    for (const o of D.output) {
      assert.deepEqual(JSON.parse(o.riga), o.valori, `${o.id}: la riga mostrata è l'output`);
      const err = controllaOutput(sc, o.id);
      if (err.length) assert.ok(o.messaggio.includes(`${err[0].campo}:`), `${o.id}: il messaggio vero nomina il campo`);
    }
    assert.ok(D.output[1].messaggio.includes("punteggio: atteso integer, trovato string 'alto'"), "messaggio vero");
    assert.ok(D.output[2].messaggio.includes("azione: campo non ammesso"), "messaggio vero");
    // la regola scritta accanto a ogni campo dice ciò che il controllo fa
    const cat = D.campi.find((c) => c.id === "categoria"), pun = D.campi.find((c) => c.id === "punteggio");
    for (const x of cat.valori) assert.ok(cat.regola.includes(x));
    assert.ok(pun.regola.includes(String(pun.minimo)) && pun.regola.includes(String(pun.massimo)));
    let { r, s } = sequenza(sc, st, ["out_sara"]);
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual([s.v.crm, daChiamare(sc, s.v.crm)], [["sara"], ["sara"]]);
    ({ r, s } = sequenza(sc, s, ["out_marco"]));
    assert.equal(r.esito.classe, "male");
    assert.deepEqual(s.v.crm, ["sara"], "rifiutato: non entra");
    assert.ok(r.esito.testo.includes("punteggio"));
    assert.ok(scritte(sc, s).some((t) => t.includes("atteso integer")), "il messaggio vero è nella scena");
    ({ r, s } = sequenza(sc, s, ["interruttore", "out_marco"]));
    assert.equal(r.esito.classe, "avviso");
    assert.deepEqual([s.v.crm, daChiamare(sc, s.v.crm)], [["sara", "marco"], ["sara"]], "entra nel CRM ma non è fra quelli da chiamare");
    assert.ok(scritte(sc, s).includes(unaRiga(riempi(sc.etichette.oggi_manca, { nome: "Marco Ruggeri", valore: "alto" }))));
    assert.ok(scritte(sc, s).includes(unaRiga(sc.etichette.nessun_errore)));
    assert.deepEqual(rie(sc, s), { validazione: sc.etichette.spenta, nel_crm: "2", oggi: "1" });
    ({ r, s } = sequenza(sc, s, ["interruttore", "out_nadia"]));
    assert.equal(r.esito.classe, "male");
    assert.ok(r.esito.testo.includes("azione"));
    assert.ok(!s.v.crm.includes("nadia"));
    assert.equal(etichettaComando(sc, s, "interruttore"), sc.comandi.interruttore.etichetta);
    // la soglia: sotto non si è fra quelli da chiamare anche con un numero giusto
    assert.deepEqual(daChiamare(sc, ["nadia", "sara"]), ["sara"]);
    assert.ok(D.output.find((o) => o.id === "nadia").valori.punteggio < D.soglia);
  });

  prova(`[${lingua}] banco_assistente (PO5.N8): cinque situazioni, quattro posti; una scelta sbagliata spiega perché senza dire quella giusta e si può riprovare`, () => {
    const sc = di("o5n8_prova").scenario;
    const D = sc.casi;
    assert.equal(D.elenco.length, 5);
    assert.equal(D.luoghi.length, 4);
    assert.deepEqual([...new Set(D.elenco.map((c) => c.giusto))].sort(), D.luoghi.map((l) => l.id).sort(), "ogni posto è la risposta giusta di almeno una situazione");
    const nomi = Object.fromEntries(D.luoghi.map((l) => [l.id, l.etichetta]));
    for (const c of D.elenco) for (const l of D.luoghi) {
      assert.ok(c.spiega[l.id].length > 15, `${c.id}/${l.id}`);
      if (l.id !== c.giusto) assert.ok(!c.spiega[l.id].toLowerCase().includes(nomi[c.giusto].toLowerCase()), `${c.id}: la spiegazione di «${l.etichetta}» nomina il posto giusto`);
    }
    const st = passo("o5n8_prova", "scelta");
    assert.equal(esegui(sc, st, "controlla", st).esito.classe, "avviso");
    let { r, s } = sequenza(sc, st, ["luogo_file", "controlla"]);
    assert.equal(r.esito.classe, "male");
    assert.equal(s.v.controllato, false, "dopo un errore si può scegliere di nuovo");
    ({ r, s } = sequenza(sc, s, ["luogo_fuori", "controlla"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(s.v.giusti, ["c1"]);
    assert.equal(esegui(sc, s, "luogo_file", st).stato.v.scelta, "fuori", "a situazione risolta la scelta non cambia più");
    ({ r, s } = sequenza(sc, s, ["caso_dopo", "luogo_fuori", "controlla", "caso_dopo"]));
    assert.deepEqual(s.v.giusti, ["c1", "c2"]);
    assert.equal(s.v.indice, 0, "dopo l'ultima situazione del passo si torna alla prima");
    // tutti e cinque i casi, in fila, con la scelta giusta
    let x = passo("o5n8_prova", "riassunto");
    for (const c of D.elenco) x = sequenza(sc, x, [`luogo_${c.giusto}`, "controlla", "caso_dopo"]).s;
    assert.equal(x.v.giusti.length, 5);
  });

  prova(`[${lingua}] banco_assistente: errori chiari sui dati sbagliati (nessun ripiego muto)`, () => {
    const sc = di("o5n6_limiti").scenario;
    const st = passo("o5n6_limiti", "token");
    assert.throws(() => validaStato(sc, { ...st, in_piu: 1 }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, formato: "inesistente" }), /formato/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["chiedi"] }), /non ammesso/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, rifiutata: "forse" } }), /rifiutata/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, token: -1 } }), /intero/);
    assert.throws(() => validaStato({ ...sc, limiti: { ...sc.limiti, pezzi: ["Scrivi"] } }, st), /ricompongono/);
    assert.throws(() => riempi("{manca}", {}), /segnaposto/);
    assert.throws(() => riempi(undefined), /testo mancante/);
    assert.throws(() => pianoScena({ ...sc, etichette: {} }, st, kit), /manca/);
    const sm = di("o5n7_modulo").scenario;
    const pm = passo("o5n7_modulo", "giusto");
    assert.throws(() => validaStato(sm, { ...pm, comandi: ["out_nessuno"] }), /manca|assente/);
    assert.throws(() => validaStato({ ...sm, modulo: { ...sm.modulo, campi: [{ id: "x", tipo: "data", regola: "…" }] } }, pm), /tipo/);
    const sr = di("o5n3_riga").scenario;
    assert.throws(() => validaStato({ ...sr, riga: { ...sr.riga, nel_file: "openai" } }, passo("o5n3_riga", "file")), /ammessi/);
    assert.deepEqual(aCapoMono("abcdefghij klmnopqrst", 87), ["abcdefghij", "klmnopqrst"]);
  });
}
