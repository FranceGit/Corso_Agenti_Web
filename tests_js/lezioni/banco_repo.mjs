// Prove delle 8 lezioni del nucleo di O2 «Adotta un repo» (PO2.N1…PO2.N8, componente banco_repo): dati delle lezioni,
// regole di ogni scena (che cosa cambia dopo ogni comando), testi senza segnaposto, geometria del piano della scena
// (ogni scritta dentro il suo riquadro, in ogni passo e dopo ogni comando). IT ed EN.
import { esegui, scegli, validaStato, riepilogo, pianoScena, misura, eScelta, opzioniScelta, cestoDi, smista, report, smistamentoGiusto, regoleInOrdine, corsaLog, aCapoMono, riempi, FORMATI } from "../../webapp/animazioni/banco_repo.js";

const LEZIONI = ["o2n1_clone", "o2n2_mappa", "o2n3_promesse", "o2n4_setaccio", "o2n5_test", "o2n6_log", "o2n7_licenza", "o2n8_prova"];
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const TOLLERANZA = 6; // unità di viewBox: la stima delle larghezze è prudente, i riquadri hanno 8-12 unità di margine
const SOPRA_LA_BASE = 0.8; // quota del corpo occupata sopra la linea di base dalle lettere alte (stima prudente)
const SOTTO_LA_BASE = 0.2; // quota del corpo occupata sotto la linea di base dalle lettere con la coda (g, p, q)
const SOVRAPPOSIZIONE_MINIMA = 1; // unità di viewBox sotto cui due riquadri di testo si considerano solo accostati

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_repo: le prove richiedono il kit");
  const tutte = LEZIONI.map((n) => ({ nome: n, L: risolvi(leggi(`${n}.json`), lingua), grezza: leggi(`${n}.json`) }));
  const di = (n) => tutte.find((x) => x.nome === n).L;
  const passo = (n, id) => di(n).segmenti.find((s) => s.id === id).stato_animazione;
  /** Esegue una sequenza: una stringa è un comando, una coppia [scelta, valore] una scelta. */
  const sequenza = (sc, st, azioni) => {
    let s = st, r = null;
    for (const a of azioni) { r = Array.isArray(a) ? scegli(sc, s, a[0], a[1]) : esegui(sc, s, a, st); s = r.stato; }
    return { r, s };
  };
  /** Controlla il piano della scena di uno stato: ogni scritta sta nel suo riquadro e nel viewBox. */
  const controllaPiano = (sc, st, dove) => {
    const P = pianoScena(sc, st, kit);
    assert.ok(P.length > 3, `${dove}: piano quasi vuoto`);
    for (const p of P) {
      if (p.t === "r") { assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= VB.w && p.y + p.h <= VB.h + 0.5, `${dove}: rettangolo fuori dal viewBox ${JSON.stringify(p)}`); continue; }
      if (p.t !== "x" && p.t !== "p") continue;
      const testo = p.t === "p" ? p.pezzi.map((z) => z.testo).join("") : p.righe.join(" ");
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
    // V5-O2-INTEGRAZIONE (difetto visto su Chrome vero: un nome andato a capo si scriveva sopra il nome della riga dopo):
    // due scritte del piano non si sovrappongono mai. Riquadro di ogni scritta = dalla sommità della prima riga alla
    // coda delle lettere dell'ultima, per la larghezza stimata; SOVRAPPOSIZIONE_MINIMA = quanto due riquadri possono
    // toccarsi (le stime sono prudenti e l'interlinea lascia un filo di margine).
    const scritte = P.filter((p) => p.t === "x" || p.t === "p").map((p) => {
      const m = misura(p, kit);
      const x0 = p.ancora === "middle" ? p.x - m.larghezza / 2 : p.ancora === "end" ? p.x - m.larghezza : p.x;
      const testo = p.t === "p" ? p.pezzi.map((z) => z.testo).join("") : p.righe.join(" / ");
      return { testo, x0, x1: x0 + m.larghezza, y0: p.y - p.px * SOPRA_LA_BASE, y1: m.ultima + p.px * SOTTO_LA_BASE };
    });
    for (let i = 0; i < scritte.length; i++) for (let j = i + 1; j < scritte.length; j++) {
      const a = scritte[i], b = scritte[j];
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      assert.ok(!(ox > SOVRAPPOSIZIONE_MINIMA && oy > SOVRAPPOSIZIONE_MINIMA), `${dove}: «${a.testo}» e «${b.testo}» si sovrappongono (${ox.toFixed(0)} × ${oy.toFixed(0)} unità)`);
    }
    return P;
  };
  const etichetteVisibili = (sc, st) => {
    const out = new Set();
    for (const c of st.comandi) {
      if (eScelta(st.formato, c)) for (const o of opzioniScelta(sc, st, c).opzioni) out.add(o.etichetta);
      else out.add(sc.comandi[c].etichetta);
    }
    out.add(sc.etichette.ricomincia);
    return out;
  };

  prova(`[${lingua}] banco_repo: 8 lezioni del nucleo, 3 passi più il riassunto di 3 frasi, Prova tu in tre parti, stati validi`, () => {
    const pillole = new Set(), formati = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_repo", nome);
      pillole.add(L.pillola);
      const segs = L.segmenti;
      assert.ok(segs.length >= 4 && segs.length <= 6, `${nome}: ${segs.length} segmenti (3-5 passi più il riassunto)`);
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
    }
    assert.equal(pillole.size, 8);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
  });

  prova(`[${lingua}] banco_repo: al massimo 250 parole per scheda, nessuna sigla di fonte, nessun rimando all'esercizio numerato, niente repo vecchio`, () => {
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
      assert.doesNotMatch(tutto, /patowari|outreach_agent|process_campaign|crm_adottato/i, `${nome}: nomi del repo vecchio`);
      // tracciatura interna: ogni frase della narrazione ha la sua voce, i fatti hanno una fonte
      for (const s of grezza.segmenti) s.narrazione.forEach((f, i) => {
        const v = grezza.fonti.filter((x) => x.segmento === s.id && x.campo === "narrazione" && x.indice === i);
        assert.equal(v.length, 1, `${nome}/${s.id}: narrazione[${i}] con ${v.length} voci di fonte`);
        assert.ok(f.it.includes(v[0].inizio), `${nome}/${s.id}: «${v[0].inizio}» non trovato`);
        assert.ok(v[0].tipo === "didattica" ? v[0].fonti.length === 0 : v[0].fonti.length > 0, `${nome}/${s.id}[${i}]: tipo e fonti incoerenti`);
      });
    }
  });

  prova(`[${lingua}] banco_repo: ogni pulsante citato nel «Fai» esiste fra i comandi del passo, nell'ordine in cui il «Fai» li nomina; il «Fai» non regala il risultato`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const visibili = etichetteVisibili(sc, s.stato_animazione);
        for (const f of s.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${nome}/${s.id}: «${m[1]}» non è fra i comandi del passo`);
        assert.ok(!s.prova_tu.fai.some((f) => /(vedrai|you will see|compare |appears)/i.test(f)), `${nome}/${s.id}: il Fai anticipa il risultato`);
        // ogni comando del passo (tolte le scelte) è nominato nel Fai o è l'unico modo di proseguire: nessun bottone «muto»
        const nominati = new Set(s.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1])));
        const bottoni = s.stato_animazione.comandi.filter((c) => !eScelta(s.stato_animazione.formato, c)).map((c) => sc.comandi[c].etichetta);
        if (!["semaforo", "casi"].includes(s.stato_animazione.formato)) for (const b of bottoni) assert.ok(nominati.has(b), `${nome}/${s.id}: il bottone «${b}» non è spiegato nel Fai`);
        // l'ordine dei bottoni nella finestra 3 è quello in cui il Fai li nomina la prima volta
        const ordineFai = [...nominati].filter((x) => bottoni.includes(x));
        assert.deepEqual(bottoni.filter((b) => nominati.has(b)), ordineFai, `${nome}/${s.id}: ordine dei bottoni diverso dal Fai`);
      }
    }
  });

  prova(`[${lingua}] banco_repo: ogni comando di ogni passo, anche ripetuto, dà testi completi e una scena che sta nei riquadri`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti) {
        const st = s.stato_animazione;
        controllaPiano(sc, st, `${nome}/${s.id}/inizio`);
        assert.ok(riepilogo(sc, st).every((r) => r.etichetta && !SEGNAPOSTO.test(r.valore)), `${nome}/${s.id}: riepilogo`);
        const azioni = [];
        for (const c of st.comandi) {
          if (eScelta(st.formato, c)) for (const o of opzioniScelta(sc, st, c).opzioni) azioni.push([c, o.valore]);
          else azioni.push(c);
        }
        for (const a of azioni) {
          let x = st;
          for (let k = 0; k < 4; k += 1) {
            const r = Array.isArray(a) ? scegli(sc, x, a[0], a[1]) : esegui(sc, x, a, st);
            assert.ok(r.esito && r.esito.testo && !SEGNAPOSTO.test(r.esito.testo), `${nome}/${s.id}/${a}: «${r.esito && r.esito.testo}»`);
            assert.ok(["ok", "avviso", "male"].includes(r.esito.classe));
            validaStato(sc, r.stato);
            controllaPiano(sc, r.stato, `${nome}/${s.id}/${a}#${k}`);
            riepilogo(sc, r.stato);
            assert.deepEqual(x, JSON.parse(JSON.stringify(x)), "lo stato di partenza non cambia");
            x = r.stato;
          }
        }
        // tutte le azioni in fila, in ordine e alla rovescia, poi di nuovo: la scena regge qualunque ordine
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

  prova(`[${lingua}] banco_repo (PO2.N1): git clone copia file e commit senza toccare GitHub; git status guarda soltanto e vede la modifica`, () => {
    const sc = di("o2n1_clone").scenario;
    const st = passo("o2n1_clone", "riassunto");
    let r = esegui(sc, st, "status", st);
    assert.equal(r.esito.classe, "avviso", "status prima del clone: niente da guardare");
    assert.equal(r.stato.v.terminale.length, 0);
    assert.equal(esegui(sc, st, "modifica", st).stato.v.modificato, false);
    let { s } = sequenza(sc, st, ["clone"]);
    assert.ok(s.v.clonato && s.v.terminale[0].testo.includes("git clone https://github.example/o-lunardi/campagne-crm"));
    assert.ok(s.v.terminale[1].testo.startsWith("Cloning into 'campagne-crm'"));
    const rie = Object.fromEntries(riepilogo(sc, s).map((x) => [x.id, x.valore]));
    assert.deepEqual(rie, { file_github: "12", file_computer: "12", commit_copiati: "3", file_modificati: "0" });
    assert.equal(esegui(sc, s, "clone", st).esito.classe, "avviso", "secondo clone: la cartella c'è già");
    r = esegui(sc, s, "status", st);
    assert.equal(r.stato.v.terminale.at(-1).testo, "nothing to commit, working tree clean");
    assert.deepEqual({ ...r.stato.v, terminale: 0 }, { ...s.v, terminale: 0 }, "git status non cambia niente");
    ({ r, s } = sequenza(sc, s, ["modifica", "status"]));
    assert.ok(r.stato.v.terminale.at(-1).testo.includes("modified:   contacts.csv"));
    assert.equal(riepilogo(sc, s).find((x) => x.id === "file_github").valore, "12", "GitHub resta com'era");
    assert.equal(riepilogo(sc, s).find((x) => x.id === "file_modificati").valore, "1");
  });

  prova(`[${lingua}] banco_repo (PO2.N2): accendere subito dà KeyError; il README non nomina la chiave, settings.py sì; i 12 file stanno in 4 zone`, () => {
    const sc = di("o2n2_mappa").scenario;
    const st = passo("o2n2_mappa", "riassunto");
    assert.equal(sc.mappa.zone.length, 4);
    assert.equal(sc.mappa.zone.flatMap((z) => z.file).length, 12);
    let r = esegui(sc, st, "accendi", st);
    assert.equal(r.esito.classe, "male");
    assert.equal(r.stato.v.terminale.at(-1).testo, "KeyError: 'LLM_API_KEY'");
    assert.equal(r.stato.v.terminale.at(-1).tipo, "errore");
    assert.equal(esegui(sc, r.stato, "riga_dopo", st).esito.classe, "avviso", "col terminale aperto non c'è una riga da spiegare");
    const F = sc.mappa.file;
    assert.ok(!JSON.stringify(F.readme.righe).includes("LLM_API_KEY"), "il README non nomina la chiave");
    assert.ok(F.settings.righe[0].testo.includes('os.environ["LLM_API_KEY"]'));
    assert.ok(F.settings.righe[1].testo.includes("https://api.groq.com/openai/v1"));
    let { s } = sequenza(sc, st, ["apri_settings", "riga_dopo"]);
    assert.equal(s.v.riga, 0);
    ({ r, s } = sequenza(sc, s, ["riga_dopo", "riga_dopo", "riga_dopo"]));
    assert.equal(s.v.riga, -1, "dopo l'ultima riga si torna alla vista d'insieme, con la nota del file");
    assert.ok(r.esito.testo.includes(F.settings.nota));
    ({ s } = sequenza(sc, s, ["apri_readme"]));
    assert.equal(s.v.riga, -1);
    assert.deepEqual(s.v.letti, ["settings", "readme"]);
    for (const f of Object.values(F)) for (const riga of f.righe) assert.ok(riga.spiega.length > 20, "ogni riga mostrata ha la sua traduzione");
    // la riga accanto al comando nel piano: la riga attiva è nel piano con la sua spiegazione
    const P = pianoScena(sc, sequenza(sc, st, ["apri_settings", "riga_dopo"]).s, kit);
    assert.ok(P.some((p) => p.t === "x" && p.righe.join(" ") === F.settings.righe[0].spiega.split(/\s+/).join(" ")), "la traduzione della riga attiva è nella scena");
  });

  prova(`[${lingua}] banco_repo (PO2.N3): la prova si scopre solo a comando e solo dopo il giudizio dello studente`, () => {
    const sc = di("o2n3_promesse").scenario;
    const el = sc.promesse.elenco;
    assert.deepEqual(el.map((p) => p.verita), ["si", "no", "no", "no"], "una promessa mantenuta su quattro");
    const st = passo("o2n3_promesse", "due");
    let r = esegui(sc, st, "prova_p1", st);
    assert.equal(r.esito.classe, "avviso", "senza giudizio la prova resta coperta");
    assert.deepEqual(r.stato.v.rivelate, []);
    const coperta = pianoScena(sc, st, kit).filter((p) => p.t === "x").map((p) => p.righe.join(" "));
    assert.ok(!coperta.some((t) => t === el[0].prova.lettura || t.includes(sc.etichette.verita_si) || t.includes(sc.etichette.verita_no)), "prima della rivelazione la scena non dice il verdetto");
    let { s } = sequenza(sc, st, [["giudica_p1", "si"], "prova_p1"]);
    assert.deepEqual(s.v.rivelate, ["p1"]);
    assert.equal(sequenza(sc, st, [["giudica_p1", "si"], "prova_p1"]).r.esito.classe, "ok");
    assert.equal(sequenza(sc, st, [["giudica_p1", "no"], "prova_p1"]).r.esito.classe, "male");
    assert.equal(scegli(sc, s, "giudica_p1", "no").stato.v.giudizi.p1, "si", "dopo la rivelazione il giudizio non si cambia");
    ({ s } = sequenza(sc, s, [["giudica_p2", "no"], "prova_p2"]));
    assert.equal(riepilogo(sc, s).find((x) => x.id === "azzeccate").valore, "2");
    const scoperta = pianoScena(sc, s, kit).filter((p) => p.t === "x").map((p) => p.righe.join(" "));
    assert.ok(scoperta.some((t) => t === kit.aCapoPx(el[0].prova.lettura, 14, 9999).join(" ")));
    // la promessa 4: nel file dei contatti due «no», nel README zero
    const p4 = el[3];
    assert.equal(p4.prova.righe.filter((x) => x.chiave).length, 2);
    assert.ok(p4.prova.righe[0].testo.includes("not interested 0"));
    assert.throws(() => esegui(sc, st, "prova_p4", st), /non è in questo passo/);
  });

  prova(`[${lingua}] banco_repo (PO2.N4): con le regole dell'autore il report è 4-0-1, scambiandole diventa 2-2-1 (calcolato, non scritto)`, () => {
    const sc = di("o2n4_setaccio").scenario;
    assert.equal(report(sc, "repo"), "interested: 4 · not interested: 0 · call back: 1");
    assert.equal(report(sc, "scambiato"), "interested: 2 · not interested: 2 · call back: 1");
    assert.ok(!smistamentoGiusto(sc, "repo") && smistamentoGiusto(sc, "scambiato"));
    assert.deepEqual(cestoDi(sc, "not interested", "repo"), { cesto: "interested", regola: "a" });
    assert.deepEqual(cestoDi(sc, "not interested", "scambiato"), { cesto: "not interested", regola: "b" });
    assert.deepEqual(cestoDi(sc, "", "repo"), { cesto: "unknown", regola: null }, "un'etichetta vuota finisce fra gli sconosciuti");
    assert.deepEqual(regoleInOrdine(sc, "scambiato").map((r) => r.id), ["b", "a", "c"]);
    assert.deepEqual(smista(sc, "repo").interested.length, 4);
    const st = passo("o2n4_setaccio", "riassunto");
    let { r, s } = sequenza(sc, st, ["smista"]);
    assert.equal(r.esito.classe, "male");
    assert.ok(r.esito.testo.includes("not interested: 0"));
    ({ r, s } = sequenza(sc, s, ["segui_lanzi"]));
    assert.equal(r.esito.classe, "male");
    const lente = pianoScena(sc, s, kit).find((p) => p.t === "p");
    assert.deepEqual(lente.pezzi.map((z) => z.testo).slice(1), ["not ", "interested", ""], "le lettere trovate dentro l'etichetta sono un pezzo a parte");
    ({ r, s } = sequenza(sc, s, ["scambia"]));
    assert.equal(s.v.smistato, false, "dopo lo scambio il report vecchio sparisce: va rilanciato");
    ({ r, s } = sequenza(sc, s, ["smista"]));
    assert.equal(r.esito.classe, "ok");
    assert.ok(r.esito.testo.includes("not interested: 2"));
    assert.equal(sequenza(sc, s, ["segui_lanzi"]).r.esito.classe, "ok");
    // le righe di codice mostrate sono quelle del file: «if» alla prima regola, «elif» alla seconda, in qualunque ordine
    for (const ordine of ["repo", "scambiato"]) {
      const mono = pianoScena(sc, { ...st, v: { ...st.v, ordine } }, kit).filter((p) => p.t === "x" && p.mono).map((p) => p.righe.join(" "));
      const prime = regoleInOrdine(sc, ordine);
      assert.ok(mono.includes(`if "${prime[0].cerca}" in label:`) && mono.includes(`elif "${prime[1].cerca}" in label:`), `ordine ${ordine}`);
    }
  });

  prova(`[${lingua}] banco_repo (PO2.N5): test rosso, correzione, test verde; rimettendo l'ordine sbagliato si accende «Regressione»`, () => {
    const sc = di("o2n5_test").scenario;
    const st = passo("o2n5_test", "riassunto");
    let { r, s } = sequenza(sc, st, ["test_autore"]);
    assert.equal(s.v.autore, "verde");
    assert.ok(s.v.terminale.at(-1).testo.includes("2 passed"));
    assert.deepEqual(s.v.spie, { rosso: false, correzione: false, verde: false, regressione: false }, "il test dell'autore non accende nessuna spia");
    ({ r, s } = sequenza(sc, s, ["test_nuovo"]));
    assert.equal(r.esito.classe, "male");
    assert.deepEqual(s.v.terminale.slice(-2).map((x) => x.testo), ["E   AssertionError: assert 'interested' == 'not interested'", "1 failed"]);
    assert.deepEqual(s.v.spie, { rosso: true, correzione: false, verde: false, regressione: false });
    ({ r, s } = sequenza(sc, s, ["scambia"]));
    assert.equal(s.v.nuovo, null, "dopo la correzione il test va rilanciato");
    assert.equal(s.v.spie.correzione, true);
    ({ r, s } = sequenza(sc, s, ["test_nuovo"]));
    assert.equal(r.esito.classe, "ok");
    assert.equal(s.v.terminale.at(-1).testo, "1 passed");
    assert.deepEqual(s.v.spie, { rosso: true, correzione: true, verde: true, regressione: false });
    ({ r, s } = sequenza(sc, s, ["rimetti", "test_nuovo"]));
    assert.equal(s.v.spie.regressione, true);
    assert.equal(r.esito.classe, "male");
    ({ s } = sequenza(sc, s, ["scambia", "test_nuovo"]));
    assert.equal(s.v.spie.regressione, false, "corretta di nuovo, la regressione si spegne");
    // il passo 3 parte da tutto verde: basta rimettere l'ordine sbagliato e rilanciare
    ({ s } = sequenza(sc, passo("o2n5_test", "regressione"), ["rimetti", "test_nuovo"]));
    assert.equal(s.v.spie.regressione, true);
    // i nomi delle spie sono gli stessi nella scena e nei testi del passo 2
    const E = sc.etichette;
    const p2 = di("o2n5_test").segmenti.find((x) => x.id === "verde").narrazione.join(" ");
    for (const k of ["spia_rosso", "spia_correzione", "spia_verde"]) assert.ok(p2.includes(`«${E[k]}»`), `la narrazione chiama la spia «${E[k]}» col suo nome`);
  });

  prova(`[${lingua}] banco_repo (PO2.N6): con la chiave scaduta la risposta dice ancora 5 email spedite, ma le email sono vuote e il log ha 10 errori`, () => {
    const sc = di("o2n6_log").scenario;
    const st = passo("o2n6_log", "riassunto");
    const C = sc.log.corse;
    assert.deepEqual(C.giusta.risposta.slice(0, 2), C.scaduta.risposta.slice(0, 2).map((x) => ({ testo: x.testo })), "le prime due righe della risposta sono identiche");
    assert.equal(esegui(sc, st, "apri_email", st).esito.classe, "avviso", "senza campagna non c'è niente da aprire");
    let { r, s } = sequenza(sc, st, ["lancia_giusta", "apri_email"]);
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["5", "5", "0"]);
    assert.equal(esegui(sc, s, "prima_riga", st).esito.classe, "ok", "log sano: nessuna riga di errore");
    ({ r, s } = sequenza(sc, st, ["lancia_scaduta", "apri_email"]));
    assert.equal(r.esito.classe, "male");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["5", "0", "10"]);
    ({ r, s } = sequenza(sc, s, ["prima_riga"]));
    assert.ok(r.esito.testo.includes("401 Unauthorized") && s.v.prima);
    assert.ok(pianoScena(sc, s, kit).some((p) => p.g === "log_prima"), "la prima riga di errore è evidenziata nella scena");
    ({ r, s } = sequenza(sc, s, ["correggi"]));
    assert.equal(corsaLog(sc, s.v), null, "dopo la correzione la campagna va rilanciata");
    ({ r, s } = sequenza(sc, s, ["lancia_scaduta", "apri_email"]));
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["0", "0", "1"]);
    assert.ok(corsaLog(sc, s.v).log.at(-1).testo.includes("chiave non valida (401)"));
    assert.equal(sequenza(sc, s, ["lancia_giusta", "apri_email"]).r.esito.classe, "ok", "con la chiave giusta il programma corretto lavora come prima");
    // ogni messaggio inglese del log e della risposta è spiegato nella finestra 4 (solo in italiano serve la traduzione)
    if (lingua === "it") {
      const t = sc.testi;
      for (const [k, parole] of [["esito_giusta", ["Campaign completed", "emails_sent", "unknown", "score", "email saved for", "reply of"]], ["esito_scaduta", ["model call failed", "401 Unauthorized", "For more information check"]], ["esito_scaduta_corretta", ["500 Internal Server Error"]]]) {
        for (const p of parole) assert.ok(t[k].includes(p), `${k} non spiega «${p}»`);
      }
    }
  });

  prova(`[${lingua}] banco_repo (PO2.N7): senza licenza si può solo guardare; MIT e GPL lasciano fare, con una condizione alla consegna`, () => {
    const sc = di("o2n7_licenza").scenario;
    const st = passo("o2n7_licenza", "nessuna");
    const ES = sc.semaforo.esiti;
    assert.deepEqual(Object.values(ES.nessuna).map((x) => x.colore), ["verde", "rosso", "rosso", "rosso"]);
    assert.deepEqual(Object.values(ES.mit).map((x) => x.colore), ["verde", "verde", "verde", "giallo"]);
    assert.deepEqual(Object.values(ES.gpl).map((x) => x.colore), ["verde", "verde", "verde", "giallo"]);
    assert.notEqual(ES.mit.consegnare.testo, ES.gpl.consegnare.testo, "la condizione di MIT e quella di GPL sono diverse");
    assert.equal(esegui(sc, st, "az_usare", st).esito.classe, "avviso", "prima si sceglie la situazione");
    let { r, s } = sequenza(sc, st, [["licenza", "nessuna"], "az_studiare", "az_usare", "az_modificare", "az_consegnare"]);
    assert.equal(r.esito.classe, "male");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["1", "0", "3"]);
    ({ r, s } = sequenza(sc, s, [["licenza", "mit"]]));
    assert.deepEqual(s.v.viste, [], "cambiando situazione le azioni tornano da premere");
    ({ r, s } = sequenza(sc, s, ["az_consegnare"]));
    assert.equal(r.esito.classe, "avviso");
    assert.throws(() => scegli(sc, s, "licenza", "apache"), /assente/);
    // la finzione è dichiarata accanto alla scena
    assert.match(sc.note.semaforo, /MIT/);
  });

  prova(`[${lingua}] banco_repo (PO2.N8): sei casi, sei posti; una scelta sbagliata spiega perché senza dire quella giusta e si può riprovare`, () => {
    const sc = di("o2n8_prova").scenario;
    const D = sc.casi;
    assert.equal(D.elenco.length, 6);
    assert.deepEqual(D.elenco.map((c) => c.giusto), ["readme", "settings", "dati", "log", "test", "licenza"], "ogni posto è la risposta giusta di un caso");
    const nomi = Object.fromEntries(D.luoghi.map((l) => [l.id, l.etichetta]));
    for (const c of D.elenco) for (const l of D.luoghi) {
      assert.ok(c.spiega[l.id].length > 15, `${c.id}/${l.id}`);
      if (l.id !== c.giusto) assert.ok(!c.spiega[l.id].includes(nomi[c.giusto]), `${c.id}: la spiegazione di «${l.etichetta}» nomina il posto giusto`);
    }
    const st = passo("o2n8_prova", "prima");
    assert.equal(esegui(sc, st, "controlla", st).esito.classe, "avviso");
    let { r, s } = sequenza(sc, st, ["luogo_log", "controlla"]);
    assert.equal(r.esito.classe, "male");
    assert.equal(s.v.controllato, false, "dopo un errore si può scegliere di nuovo");
    ({ r, s } = sequenza(sc, s, ["luogo_readme", "controlla"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(s.v.giusti, ["c1"]);
    assert.equal(esegui(sc, s, "luogo_log", st).stato.v.scelta, "readme", "a caso risolto la scelta non cambia più");
    ({ r, s } = sequenza(sc, s, ["caso_dopo", "luogo_settings", "controlla", "caso_dopo"]));
    assert.deepEqual(s.v.giusti, ["c1", "c2"]);
    assert.equal(s.v.indice, 0, "dopo l'ultimo caso del passo si torna al primo");
  });

  prova(`[${lingua}] banco_repo: errori chiari sui dati sbagliati (nessun ripiego muto)`, () => {
    const sc = di("o2n4_setaccio").scenario;
    const st = passo("o2n4_setaccio", "smista");
    assert.throws(() => validaStato(sc, { ...st, in_piu: 1 }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, formato: "inesistente" }), /formato/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["clone"] }), /non ammesso/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, ordine: "a caso" } }), /ordine/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["segui_nessuno"] }), /manca|assente/);
    assert.throws(() => riempi("{manca}", {}), /segnaposto/);
    assert.throws(() => riempi(undefined), /testo mancante/);
    assert.throws(() => pianoScena({ ...sc, etichette: {} }, st, kit), /manca/);
    assert.deepEqual(aCapoMono("abcdefghij klmnopqrst", 87), ["abcdefghij", "klmnopqrst"]);
  });
}
