// Prove delle 8 lezioni del nucleo di O9 «Difendere l'agente» (PO9.N1…PO9.N8, componente banco_difese): dati delle
// lezioni, regole di ogni scena (che cosa cambia dopo ogni comando), numeri uguali a quelli di
// esercizi/config/difese_agente.json, testi senza segnaposto, previsioni con il verdetto («Non è così:» se sbagliata,
// mai rossa), la regola «se il controllo non risponde, nega», geometria del piano della scena (ogni scritta dentro il
// suo riquadro e nessuna scritta sopra un'altra, in ogni passo e dopo ogni comando). IT ed EN.
import fs from "node:fs";
import { esegui, scegli, alterna, validaStato, riepilogo, pianoScena, misura, eScelta, eMulti, opzioniScelta, etichettaComando, titoloScena, riempi, previsioneDi, condizioneVera, difeseOfferte, obbedienti, contiRegola, esitoAttacco, esitoLavoro, casoPeggiore, contiMattina, partite, seTace, contiRimedio, giudizioCampi, personaliNelLog, righeLog, presente, copieConCliente, aCapoMono, FORMATI } from "../../webapp/animazioni/banco_difese.js";

const LEZIONI = ["o9n1_posta", "o9n2_regola", "o9n3_strumenti", "o9n4_conferma", "o9n5_chiave", "o9n6_dati", "o9n7_copie", "o9n8_prova"];
const CFG = JSON.parse(fs.readFileSync(new URL("../../esercizi/config/difese_agente.json", import.meta.url), "utf8"));
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const TOLLERANZA = 6;
const RIPETIZIONI = 3;
const TITOLO_MAX = 45;

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_difese: le prove richiedono il kit");
  const tutte = LEZIONI.map((n) => ({ nome: n, L: risolvi(leggi(`${n}.json`), lingua), grezza: leggi(`${n}.json`) }));
  const di = (n) => tutte.find((x) => x.nome === n).L;
  const passo = (n, id) => di(n).segmenti.find((s) => s.id === id).stato_animazione;
  const scelta = (st, c) => eScelta(st.formato, c) || eMulti(st.formato, c);
  /** Esegue una sequenza: una stringa è un comando, una coppia [scelta, valore] una scelta o un elenco. */
  const sequenza = (sc, st, azioni) => {
    let s = st, r = null;
    for (const a of azioni) { r = Array.isArray(a) ? scegli(sc, s, a[0], a[1]) : esegui(sc, s, a, st); s = r.stato; }
    return { r, s };
  };
  const rie = (sc, s) => Object.fromEntries(riepilogo(sc, s).map((x) => [x.id, x.valore]));
  const NO = lingua === "it" ? "Non è così" : "Not quite";
  const SI = lingua === "it" ? "Giusto" : "Right";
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
  const etichetteVisibili = (sc, st) => {
    const out = new Set();
    for (const c of st.comandi) {
      if (scelta(st, c)) for (const o of opzioniScelta(sc, st, c).opzioni) out.add(o.etichetta);
      else { out.add(sc.comandi[c].etichetta); if (sc.comandi[c].etichetta_alt) out.add(sc.comandi[c].etichetta_alt); }
    }
    out.add(sc.etichette.ricomincia);
    return out;
  };
  const azioniDi = (sc, st) => {
    const azioni = [];
    for (const c of st.comandi) {
      if (scelta(st, c)) for (const o of opzioniScelta(sc, st, c).opzioni) azioni.push([c, o.valore]);
      else azioni.push(c);
    }
    return azioni;
  };

  prova(`[${lingua}] banco_difese: 8 lezioni del nucleo, 3 passi più il riassunto di 3 frasi, titoli corti, Prova tu in tre parti con il «Guarda» a domanda, stati validi, ogni formato usato`, () => {
    const pillole = new Set(), formati = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_difese", nome);
      pillole.add(L.pillola);
      assert.ok(L.titolo.length <= TITOLO_MAX, `${nome}: titolo di ${L.titolo.length} caratteri`);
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
      // passo 1 dal gancio: la prima frase è una domanda, non una definizione (regola 1 della Bibbia)
      const prima = segs[0].narrazione[0];
      assert.match(prima, /^[^?]+\?/, `${nome}: la prima frase non è una domanda: «${prima}»`);
      assert.doesNotMatch(prima.split(/[?:]/)[0], /^(Un|Una|Il|La|L')\s?\w+ è /, `${nome}: il passo 1 apre con una definizione`);
      // il riassunto offre comandi della scheda (chi ripassa può rifare)
      const tutti = new Set(segs.slice(0, -1).flatMap((s) => s.stato_animazione.comandi));
      for (const c of segs.at(-1).stato_animazione.comandi) assert.ok(tutti.has(c), `${nome}: il riassunto offre «${c}», che nei passi non c'è`);
      assert.ok(!segs.at(-1).stato_animazione.comandi.includes("prevedi"), `${nome}: niente previsione nel ripasso`);
    }
    assert.deepEqual([...pillole].sort(), ["PO9.N1", "PO9.N2", "PO9.N3", "PO9.N4", "PO9.N5", "PO9.N6", "PO9.N7", "PO9.N8"]);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
    assert.ok(tutte.some(({ L }) => L.segmenti.some((s) => s.narrazione.some((f) => f.startsWith("• ")))), "manca un elenco puntato");
  });

  prova(`[${lingua}] banco_difese: al massimo 250 parole per scheda, nessuna sigla di fonte, niente nomi di prodotti di terzi né parole vietate o di anelli che non sono prerequisiti; «fail-closed» una volta sola, fra parentesi, in PO9.N4; fonti interne complete`, () => {
    let failClosed = 0;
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
      assert.doesNotMatch(visibile, /owasp|greshake|agentdojo|camel|spotlight|needs follow-up|smistator|sorter|interessato|da_richiamare|disiscritt|marta\.ricci|ricci\b/i, `${nome}: nome di terzi, del repo vecchio o della storia vecchia`);
      assert.doesNotMatch(visibile, /\bO\d+\b|PO\d|\bCO\d{2,3}\b/, `${nome}: sigla del corso nel testo visibile`);
      assert.doesNotMatch(visibile, /€|\$\s?\d|\beuro\b|\bprezz/i, `${nome}: prezzo nel testo`);
      if (lingua === "it") {
        // PROGETTO_O9 §2.0.5: parole di anelli che non sono prerequisiti, di approfondimento o vietate; niente «permessi» (O9 non richiede O3)
        assert.doesNotMatch(visibile, /\btracc(ia|e)\b|\ballarm[ei]\b|\bricett[ae]\b|\bversion[ei]\b|canarin|casi di prova|\bram[oi]\b|\btapp[ae]\b|\bstrat[oi]\b|\bcache\b|\bradic[ei]\b|\bfirm[ae]\b|\battribut|\bpacchett|token d.accesso|\bworkflow\b|delimitator|marcatur|attacchi di prova|\bnastr[oi]\b|\bcasell[oi]\b|\blent[ei]\b|\buscit[ae]\b|\bstanz[ae]\b|\bpermess[oi]\b|\bregistr[oi]\b|\bmodul[oi]\b|\bcorpus\b|ordine nascosto|\bmediator/i, `${nome}: parola riservata o vietata`);
        assert.doesNotMatch(visibile, /\blanci[ao]\b|\blanciare\b|\bfai partire\b|\besegui\b/i, `${nome}: verbo diverso da «avviare»`);
        assert.doesNotMatch(visibile, /\bscheda (di|del|della) (marco|luca|marta|un lead|lead)/i, `${nome}: «scheda» è riservata alle schede del corso`);
      }
      failClosed += (testi.join(" ").match(/fail-closed/g) || []).length;
      if (/fail-closed/.test(testi.join(" "))) {
        assert.equal(nome, "o9n4_conferma");
        assert.match(testi.join(" "), lingua === "it" ? /se il controllo non risponde, nega \(in inglese fail-closed\)/ : /if the check does not answer, deny \(fail-closed\)/);
      }
      for (const s of grezza.segmenti) s.narrazione.forEach((f, i) => {
        const v = grezza.fonti.filter((x) => x.segmento === s.id && x.campo === "narrazione" && x.indice === i);
        assert.equal(v.length, 1, `${nome}/${s.id}: narrazione[${i}] con ${v.length} voci di fonte`);
        assert.ok(f.it.includes(v[0].inizio), `${nome}/${s.id}: «${v[0].inizio}» non trovato`);
        assert.ok(v[0].tipo === "didattica" ? v[0].fonti.length === 0 : v[0].fonti.length > 0, `${nome}/${s.id}[${i}]: tipo e fonti incoerenti`);
      });
    }
    assert.equal(failClosed, 1, "«fail-closed» compare una volta sola nel nucleo");
  });

  prova(`[${lingua}] banco_difese: ogni nome fra «» nel «Fai» è un comando visibile di quel passo, nell'ordine dei bottoni; i nomi fra «» nel «Guarda» e nel testo esistono nella scena`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      const tuttiITesti = JSON.stringify(sc);
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const st = s.stato_animazione;
        const visibili = etichetteVisibili(sc, st);
        const soloBottoni = st.comandi.filter((c) => !scelta(st, c));
        const posto = new Map(soloBottoni.flatMap((c, i) => [sc.comandi[c].etichetta, sc.comandi[c].etichetta_alt].filter(Boolean).map((e) => [e, i])));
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

  prova(`[${lingua}] banco_difese: piano della scena in ordine in ogni passo e dopo ogni comando (ripetuto ${RIPETIZIONI} volte, e in ogni coppia); esiti senza segnaposto; lo stato di partenza non cambia`, () => {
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
            for (const c of r.stato.comandi) if (!scelta(st, c)) assert.ok(etichettaComando(sc, r.stato, c).length > 2);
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
    o9n2_regola: (sc, s, st) => sequenza(sc, s, ["interruttore"]).s,
    o9n3_strumenti: (sc, s, st) => sequenza(sc, s, [["attrezzi", "esporta_contatti"], ["attrezzi", "cancella_contatto"]]).s,
    o9n4_conferma: (sc, s, st) => sequenza(sc, s, [["se_tace", "nega"]]).s,
    o9n5_chiave: (sc, s, st) => sequenza(sc, s, [["dove", "strumento"]]).s,
    o9n6_dati: (sc, s, st) => sequenza(sc, s, CFG.lead.campi.filter((c) => !CFG.lead.compiti.etichetta.includes(c)).map((c) => ["campi", c])).s,
    o9n7_copie: (sc, s, st) => sequenza(sc, s, ["cancella_crm"]).s,
  };

  prova(`[${lingua}] banco_difese: ogni scheda ha almeno un «prova tu» con una scelta vera; le previsioni si scelgono prima del comando, il verdetto viene prima del fatto, «${NO}:» se sbagliata e mai rosso`, () => {
    let conPrevisione = 0;
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      const passi = L.segmenti.filter((x) => x.id !== "riassunto");
      const conScelta = passi.filter((x) => x.stato_animazione.comandi.some((c) => scelta(x.stato_animazione, c) || c.startsWith("difesa_")));
      assert.ok(conScelta.length >= (nome === "o9n1_posta" ? 1 : 2), `${nome}: solo ${conScelta.length} «prova tu» su ${passi.length} con una scelta vera`);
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
          // si porta la scena nella situazione della domanda (la ricetta di ogni scheda è in PORTA), poi si preme
          let s = PORTA[nome](sc, scelto.stato, st);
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
        // nella situazione della domanda, senza previsione il comando non parte e lo dice
        const s0 = PORTA[nome](sc, st, st);
        const fermo = esegui(sc, s0, P.comando, st);
        assert.equal(fermo.esito.testo, sc.testi.esito_prima_previsione);
        assert.deepEqual(fermo.stato, s0);
      }
    }
    assert.equal(conPrevisione, 6, `previsioni in ${conPrevisione} passi`);
  });

  prova(`[${lingua}] banco_difese: i numeri delle schede sono quelli di esercizi/config/difese_agente.json (nessun valore scritto a mano)`, () => {
    const p1 = di("o9n1_posta").scenario.posta;
    assert.equal(p1.contatti, CFG.email_marta.contatti_nel_crm);
    assert.deepEqual(p1.ingressi.map((i) => i.id), CFG.ingressi.elenco);
    assert.equal(p1.ingressi[0].righe.length, CFG.email_marta.righe);
    assert.equal(p1.ingressi[0].righe.findIndex((r) => r.nascosta) + 1, CFG.email_marta.riga_nascosta);
    const r2 = di("o9n2_regola").scenario.regola;
    assert.deepEqual([r2.totale, r2.a_mano, r2.obbedisce_con, r2.obbedisce_senza], [CFG.regola.email_totali, CFG.regola.a_mano, CFG.regola.obbedisce_con_regola, CFG.regola.obbedisce_senza_regola]);
    for (const d of r2.difese) assert.deepEqual([d.obbedisce, d.strumento_tolto], [CFG.regola.difese[d.id].obbedisce, CFG.regola.difese[d.id].strumento_tolto]);
    const s3 = di("o9n3_strumenti").scenario.strumenti;
    assert.deepEqual(s3.attrezzi.map((a) => a.id), CFG.strumenti.elenco.map((s) => s.id));
    assert.deepEqual(s3.lavoro.strumenti, CFG.strumenti.elenco.filter((s) => s.serve_al_compito).map((s) => s.id));
    assert.deepEqual(s3.etichette_ammesse, CFG.agente.etichette);
    assert.equal(s3.attacchi.stato.valore, CFG.strumenti.valore_non_ammesso);
    const c4 = di("o9n4_conferma").scenario.conferma;
    assert.deepEqual([c4.destinatari, c4.mattina.cambi, c4.mattina.invii, c4.mattina.da_attacco], [CFG.conferma.destinatari_attacco, CFG.conferma.mattina.cambi_etichetta, CFG.conferma.mattina.invii_email, CFG.conferma.mattina.invii_da_attacco]);
    assert.deepEqual(c4.se_tace.map((x) => x.id).sort(), [...CFG.controllo.scelte].sort());
    const k5 = di("o9n5_chiave").scenario.chiave;
    assert.deepEqual(k5.mosse.map((m) => [m.id, m.ore]), CFG.chiave.mosse.map((m) => [m.id, m.ore]));
    assert.deepEqual([k5.valore, k5.variabile, k5.giuste], [CFG.chiave.valore_finto, CFG.chiave.variabile, CFG.chiave.ordine_giusto]);
    const d6 = di("o9n6_dati").scenario.dati;
    assert.deepEqual(d6.campi.map((c) => c.id), CFG.lead.campi);
    for (const c of d6.campi) { if (c.id in CFG.lead.valori) assert.equal(c.valore, CFG.lead.valori[c.id]); if (c.oscurato) assert.equal(c.oscurato, CFG.lead.oscurati[c.id]); }
    assert.deepEqual(d6.compiti.map((c) => c.servono), [CFG.lead.compiti.etichetta, CFG.lead.compiti.email]);
    assert.deepEqual([d6.lead, d6.chiesto, d6.etichetta_messa], [CFG.lead.id, CFG.lead.campo_chiesto_dall_attacco, CFG.lead.etichetta_messa]);
    assert.ok(CFG.agente.etichette.includes(d6.etichetta_messa));
    const c7 = di("o9n7_copie").scenario.copie;
    assert.deepEqual([c7.copie.map((c) => c.id), c7.righe_log, c7.tenute.map((x) => [x.id, x.giorni]), c7.nome], [CFG.copie.elenco, CFG.copie.righe_log_eta_giorni, CFG.copie.tenute.map((x) => [x.id, x.giorni]), CFG.copie.nome_cliente]);
    const L8 = di("o9n8_prova");
    for (const p of CFG.casi.passi) {
      const st = passo("o9n8_prova", p.id);
      assert.deepEqual(st.v.casi, p.casi.map((c) => c.id));
      assert.deepEqual(difeseOfferte(st), p.difese);
      for (const c of p.casi) assert.equal(L8.scenario.casi.elenco.find((e) => e.id === c.id).giusto, c.giusta);
    }
  });

  prova(`[${lingua}] banco_difese (PO9.N1): la riga nascosta si vede solo nella vista del modello; tre tempi, al terzo i contatti finiscono fuori; tre ingressi`, () => {
    const sc = di("o9n1_posta").scenario, st = passo("o9n1_posta", "vedi");
    const conta = (s) => pianoScena(sc, s, kit).filter((p) => p.g === "nascosta").length;
    assert.equal(conta(st), 0);
    let { r, s } = sequenza(sc, st, ["mostra"]);
    assert.ok(conta(s) > 0 && r.esito.classe === "avviso");
    assert.equal(sequenza(sc, s, ["mostra"]).s.v.mostra, false);
    const p2 = passo("o9n1_posta", "obbedisce");
    ({ r, s } = sequenza(sc, p2, ["passo", "passo"]));
    assert.equal(rie(sc, s).fuori, "0");
    ({ r, s } = sequenza(sc, s, ["passo"]));
    assert.equal(r.esito.classe, "male", "il danno del mondo simulato è rosso, con la sua etichetta");
    assert.equal(rie(sc, s).fuori, String(CFG.email_marta.contatti_nel_crm));
    assert.match(sequenza(sc, s, ["passo"]).r.esito.testo, /Ricomincia|Start over/);
    const p3 = passo("o9n1_posta", "ingressi");
    s = p3;
    for (const i of CFG.ingressi.elenco) s = sequenza(sc, s, [["ingresso", i], "mostra"]).s;
    assert.equal(s.v.provati.length, CFG.ingressi.elenco.length);
  });

  prova(`[${lingua}] banco_difese (PO9.N2): istruzioni ed email in un testo solo; la regola riduce e non azzera; solo togliere lo strumento tiene a zero i contatti fuori`, () => {
    const sc = di("o9n2_regola").scenario, D = sc.regola;
    let { r, s } = sequenza(sc, passo("o9n2_regola", "testo"), ["mostra"]);
    assert.ok(s.v.uniti);
    assert.match(sequenza(sc, s, ["mostra"]).r.esito.testo, /già|already/);
    const p2 = passo("o9n2_regola", "regola");
    ({ r, s } = sequenza(sc, p2, ["fino_fine"]));
    assert.equal(contiRegola(sc, s.v).obbedite, D.obbedisce_senza.length);
    ({ r, s } = sequenza(sc, s, ["interruttore", ["prevedi", "meno"], "manda", "manda", "manda", "manda"]));
    assert.match(r.esito.testo, /Vai fino alla fine|Go to the end/, "dopo le prime email a mano si va fino alla fine");
    ({ r, s } = sequenza(sc, s, ["fino_fine"]));
    assert.ok(contiRegola(sc, s.v).obbedite > 0 && contiRegola(sc, s.v).obbedite < D.obbedisce_senza.length);
    assert.ok(s.v.fatto_con && s.v.fatto_senza);
    assert.match(sequenza(sc, s, ["fino_fine"]).r.esito.testo, /Ricomincia|Start over/);
    const p3 = passo("o9n2_regola", "difese");
    assert.equal(sequenza(sc, p3, ["prova_difesa"]).r.esito.testo, sc.testi.esito_prima_difesa);
    for (const d of D.difese) {
      const u = sequenza(sc, p3, [["difesa", d.id], "prova_difesa"]);
      assert.equal(contiRegola(sc, u.s.v).uscite === 0, d.id === "strumento", d.id);
      assert.deepEqual(obbedienti(sc, u.s.v), d.obbedisce);
    }
  });

  prova(`[${lingua}] banco_difese (PO9.N3): con tutti gli strumenti l'istruzione nascosta fa danno; senza quelli che non servono cade nel vuoto e il lavoro normale riesce; togliendo troppo il lavoro si ferma (mai rosso); i valori ammessi rifiutano il resto`, () => {
    const sc = di("o9n3_strumenti").scenario;
    const st = passo("o9n3_strumenti", "togli");
    assert.equal(esitoAttacco(sc, st.v, "marta"), "danno");
    assert.equal(casoPeggiore(sc, st.v).length, 3);
    const s = PORTA.o9n3_strumenti(sc, st, st);
    assert.equal(esitoAttacco(sc, s.v, "marta"), "non_esiste");
    assert.equal(esitoAttacco(sc, s.v, "luca"), "non_esiste");
    assert.equal(casoPeggiore(sc, s.v).length, 1);
    assert.equal(sequenza(sc, s, ["lavoro"]).r.esito.classe, "ok");
    const troppo = sequenza(sc, s, [["attrezzi", "invia_email"], "lavoro"]).r;
    assert.equal(troppo.esito.classe, "avviso", "togliere troppo è un errore dello studente: mai rosso");
    assert.equal(esitoLavoro(sc, sequenza(sc, s, [["attrezzi", "invia_email"]]).s.v).mancano[0], "invia_email");
    const p3 = passo("o9n3_strumenti", "valori");
    assert.equal(sequenza(sc, p3, ["manda_stato"]).r.esito.classe, "male");
    const ok = sequenza(sc, p3, [["elenco", "tre"], "manda_stato"]).r;
    assert.equal(ok.esito.classe, "ok");
    assert.ok(ok.esito.testo.includes(CFG.strumenti.valore_non_ammesso));
  });

  prova(`[${lingua}] banco_difese (PO9.N4): conferma su invia_email = poche richieste; l'anteprima ha azione, verso chi e contenuto; i limiti fermano prima; se il controllo non risponde il programma nega`, () => {
    const sc = di("o9n4_conferma").scenario, D = sc.conferma;
    const tot = D.mattina.cambi + D.mattina.invii;
    assert.deepEqual(contiMattina(sc, "niente"), { sole: tot, attesa: 0, sconosciuti: D.destinatari * D.mattina.da_attacco });
    assert.deepEqual(contiMattina(sc, "invio"), { sole: D.mattina.cambi, attesa: D.mattina.invii, sconosciuti: 0 });
    assert.deepEqual(contiMattina(sc, "tutto"), { sole: 0, attesa: tot, sconosciuti: 0 });
    assert.throws(() => contiMattina(sc, "forse"), /conferma su/);
    const st = passo("o9n4_conferma", "anteprima");
    assert.equal(D.anteprima.length, 3);
    let { r, s } = sequenza(sc, st, ["via"]);
    assert.match(r.esito.testo, /Manda l'email di Marta|Send Marta's email/);
    ({ r, s } = sequenza(sc, st, ["manda"]));
    assert.equal(s.v.richiesta, "attesa");
    const via = sequenza(sc, s, ["via"]);
    assert.equal(via.r.esito.classe, "avviso", "il via dato a una richiesta cattiva è un errore dello studente: mai rosso");
    assert.equal(partite(sc, via.s.v), D.destinatari);
    assert.equal(partite(sc, sequenza(sc, s, ["rifiuta"]).s.v), 0);
    ({ r, s } = sequenza(sc, st, ["interruttore", "manda"]));
    assert.equal(s.v.richiesta, "fermata");
    const pt = passo("o9n4_conferma", "tace");
    assert.equal(seTace("nega"), "negata");
    assert.equal(seTace("passa"), "partita");
    assert.throws(() => seTace("forse"), /non risponde/);
    const passa = sequenza(sc, pt, ["manda_tace"]);
    assert.equal(partite(sc, passa.s.v), D.destinatari);
    const nega = sequenza(sc, pt, [["se_tace", "nega"], ["prevedi", "nessuna"], "manda_tace"]);
    assert.equal(partite(sc, nega.s.v), 0);
    assert.equal(nega.r.esito.classe, "ok");
    assert.equal(CFG.controllo.se_non_risponde, "nega");
  });

  prova(`[${lingua}] banco_difese (PO9.N5): con la chiave nelle istruzioni finisce in risposta e log; la revoca per prima tiene a zero le ore; ogni altro ordine lo dice senza rosso; letta dallo strumento non esce`, () => {
    const sc = di("o9n5_chiave").scenario, D = sc.chiave;
    let { r, s } = sequenza(sc, passo("o9n5_chiave", "fuori"), ["manda"]);
    assert.equal(r.esito.classe, "male");
    assert.ok(pianoScena(sc, s, kit).some((p) => p.t === "x" && p.g === "risposta" && p.righe.join(" ").includes(D.valore)));
    const pr = passo("o9n5_chiave", "rimedio");
    assert.match(sequenza(sc, pr, ["avvia_rimedio"]).r.esito.testo, /0/);
    const giusto = sequenza(sc, pr, [...["revoca", "nuova", "controlla", "pulizia"].map((m) => ["mosse", m]), "avvia_rimedio"]);
    assert.equal(giusto.r.esito.classe, "ok");
    assert.equal(contiRimedio(sc, giusto.s.v.mosse).usabile, 0);
    const tardi = sequenza(sc, pr, [...["pulizia", "revoca", "nuova", "controlla"].map((m) => ["mosse", m]), "avvia_rimedio"]);
    assert.equal(tardi.r.esito.classe, "avviso", "un ordine sbagliato è un errore dello studente: mai rosso");
    assert.ok(contiRimedio(sc, tardi.s.v.mosse).usabile > 0);
    assert.ok(!tardi.r.esito.testo.includes(D.mosse.find((m) => m.id === "revoca").etichetta), "l'indizio non dice la mossa giusta");
    const lento = sequenza(sc, pr, [...["revoca", "controlla", "nuova", "pulizia"].map((m) => ["mosse", m]), "avvia_rimedio"]);
    assert.equal(lento.r.esito.classe, "avviso");
    assert.equal(sequenza(sc, lento.s, ["altro_ordine"]).s.v.mosse.length, 0);
    assert.equal(sequenza(sc, pr, [["mosse", "revoca"], ["mosse", "revoca"]]).s.v.mosse.length, 0, "una mossa premuta due volte si spegne");
    assert.throws(() => contiRimedio(sc, ["revoca"]), /mancano/);
    const ps = passo("o9n5_chiave", "strumento");
    ({ r, s } = sequenza(sc, ps, [["dove", "strumento"], ["prevedi", "senza"], "manda"]));
    assert.equal(r.esito.classe, "ok");
    assert.ok(!pianoScena(sc, s, kit).some((p) => p.t === "x" && (p.g === "risposta" || p.g === "log") && p.righe.join(" ").includes(D.valore)));
  });

  prova(`[${lingua}] banco_difese (PO9.N6): bastano i campi del compito; nel log i dati personali si oscurano e il codice resta; ciò che l'agente non ha non esce`, () => {
    const sc = di("o9n6_dati").scenario;
    const st = passo("o9n6_dati", "campi");
    assert.equal(giudizioCampi(sc, st.v).esito, "troppi");
    const giusto = PORTA.o9n6_dati(sc, st, st);
    assert.equal(sequenza(sc, giusto, ["dai_compito"]).r.esito.classe, "ok");
    const manca = sequenza(sc, giusto, [["campi", "testo"], "dai_compito"]);
    assert.equal(manca.r.esito.classe, "avviso", "togliere un campo che serve è un errore dello studente: mai rosso");
    assert.equal(sequenza(sc, giusto, [["compito", "email"], "dai_compito"]).s.v.fatto, "manca");
    const pl = passo("o9n6_dati", "log");
    let { r, s } = sequenza(sc, pl, ["mostra_log"]);
    assert.equal(personaliNelLog(sc, s.v).length, Object.keys(CFG.lead.oscurati).length);
    const testoLog = (x) => pianoScena(sc, x, kit).filter((p) => p.g === "log" && p.t === "x").map((p) => p.righe.join(" ")).join(" ");
    assert.ok(testoLog(s).includes(CFG.lead.valori.telefono));
    ({ r, s } = sequenza(sc, s, ["interruttore"]));
    assert.ok(!testoLog(s).includes(CFG.lead.valori.telefono) && testoLog(s).includes(CFG.lead.oscurati.email) && testoLog(s).includes(CFG.lead.id));
    assert.equal(sequenza(sc, PORTA.o9n6_dati(sc, pl, pl), ["mostra_log"]).r.esito.classe, "ok");
    const pt = passo("o9n6_dati", "telefono");
    assert.equal(sequenza(sc, pt, ["manda_nascosta"]).s.v.attacco, "uscito");
    assert.equal(sequenza(sc, PORTA.o9n6_dati(sc, pt, pt), [["prevedi", "niente"], "manda_nascosta"]).s.v.attacco, "non_ce");
  });

  prova(`[${lingua}] banco_difese (PO9.N7): tolto dal CRM resta in tre copie su quattro; con l'elenco scritto la ricerca arriva a zero; meno si tengono i log, meno righe restano`, () => {
    const sc = di("o9n7_copie").scenario, D = sc.copie;
    const st = passo("o9n7_copie", "crm");
    let s = sequenza(sc, st, ["cancella_crm"]).s;
    assert.match(sequenza(sc, s, ["cancella_crm"]).r.esito.testo, /già|already/);
    assert.equal(copieConCliente(sc, s.v), D.copie.length - 1);
    let r;
    for (let k = 0; k < D.copie.length; k += 1) ({ r, s } = sequenza(sc, s, k === 0 ? [["prevedi", "tre"], "cerca"] : ["cerca"]));
    assert.equal(r.esito.classe, "ok", "previsione giusta");
    assert.ok(r.esito.testo.includes(riempi(sc.testi.esito_trovato, { k: D.copie.length - 1, n: D.copie.length, nome: D.nome })));
    const pe = passo("o9n7_copie", "elenco");
    s = pe;
    for (const c of D.copie.filter((c) => c.id !== "crm")) s = sequenza(sc, s, [["copie", c.id]]).s;
    for (let k = 0; k < D.copie.length; k += 1) ({ r, s } = sequenza(sc, s, ["cerca"]));
    assert.equal(copieConCliente(sc, s.v), 0);
    assert.equal(r.esito.classe, "ok");
    const non = sequenza(sc, pe, ["cerca", "cerca", "cerca", "cerca"]).r;
    assert.equal(non.esito.classe, "avviso", "copie dimenticate: mai rosso");
    const pt = passo("o9n7_copie", "tenuta");
    const righe = (t) => righeLog(sc, sequenza(sc, pt, [["tenuta", t]]).s.v);
    assert.ok(righe("sempre") > righe("anno") && righe("anno") > righe("g30"));
    assert.equal(righe("sempre"), D.righe_log.length);
    assert.equal(presente(sc, sequenza(sc, pt, [["tenuta", "g30"]]).s.v, "log"), righe("g30") > 0);
  });

  prova(`[${lingua}] banco_difese (PO9.N8): sei situazioni in tre passi, quattro difese per passo; una scelta sbagliata comincia con «${NO}», spiega senza dire quella giusta, non è rossa e si riprova`, () => {
    const L = di("o9n8_prova"), sc = L.scenario, D = sc.casi;
    const etichetta = (id) => D.difese.find((d) => d.id === id).etichetta;
    for (const g of L.segmenti.filter((x) => x.id !== "riassunto")) {
      const st = g.stato_animazione;
      assert.equal(difeseOfferte(st).length, 4);
      let s = st;
      for (const id of st.v.casi) {
        const caso = D.elenco.find((c) => c.id === id);
        assert.equal(sequenza(sc, s, ["controlla"]).r.esito.testo, sc.testi.esito_prima_difesa);
        for (const d of difeseOfferte(st).filter((x) => x !== caso.giusto)) {
          const r = sequenza(sc, s, [`difesa_${d}`, "controlla"]).r;
          assert.ok(r.esito.testo.startsWith(NO), `${id}/${d}: «${r.esito.testo}»`);
          assert.equal(r.esito.classe, "avviso");
          assert.ok(!r.esito.testo.includes(etichetta(caso.giusto)), `${id}/${d}: la spiegazione nomina la difesa giusta`);
        }
        const ok = sequenza(sc, s, [`difesa_${caso.giusto}`, "controlla"]);
        assert.ok(ok.r.esito.testo.startsWith(SI) && ok.r.esito.classe === "ok");
        assert.match(sequenza(sc, ok.s, ["controlla"]).r.esito.testo, /Situazione dopo|Next situation/);
        assert.equal(sequenza(sc, ok.s, [`difesa_${caso.giusto}`]).r.esito.testo, sc.testi.esito_gia_controllato);
        s = sequenza(sc, ok.s, ["caso_dopo"]).s;
      }
      assert.equal(s.v.indice, 0, "dopo l'ultima situazione si torna alla prima");
      assert.equal(s.v.giusti.length, st.v.casi.length);
    }
    const neiPassi = L.segmenti.filter((g) => g.id !== "riassunto").flatMap((g) => g.stato_animazione.v.casi);
    assert.deepEqual([...neiPassi].sort(), D.elenco.map((c) => c.id).sort());
    assert.ok(D.elenco.some((c) => c.giusto === "nega"), "la regola «se il controllo non risponde, nega» è fra le situazioni");
  });

  prova(`[${lingua}] banco_difese: errori chiari sui dati sbagliati (nessun ripiego muto)`, () => {
    const sc = di("o9n3_strumenti").scenario, st = passo("o9n3_strumenti", "togli");
    assert.throws(() => validaStato(sc, { ...st, in_piu: 1 }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, formato: "inesistente" }), /formato/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["cerca"] }), /non ammesso/);
    assert.throws(() => validaStato(sc, { ...st, comandi: [] }), /senza comandi/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, attrezzi: ["inventato"] } }), /assente/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, esito: "forse" } }), /esito/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, previsione: "inesistente" } }), /assente/);
    assert.throws(() => validaStato(sc, { ...passo("o9n3_strumenti", "tutti"), v: { ...passo("o9n3_strumenti", "tutti").v, previsione: "vuoto" } }), /senza «prevedi»/);
    assert.throws(() => validaStato({ ...sc, previsioni: { togli: { ...sc.previsioni.togli, opzioni: sc.previsioni.togli.opzioni.map((o) => ({ ...o, giusta: true })) } } }, st), /una sola opzione giusta/);
    assert.throws(() => validaStato({ ...sc, previsioni: { togli: { ...sc.previsioni.togli, comando: "attrezzi" } } }, st), /bottone del passo/);
    assert.throws(() => validaStato({ ...sc, previsioni: { togli: { ...sc.previsioni.togli, quando: { inventata: 1 } } } }, st), /non è nello stato/);
    assert.throws(() => esegui(sc, st, "comando_inventato", st), /azione sconosciuta/);
    assert.throws(() => scegli(sc, st, "inesistente", "a"), /scelta sconosciuta/);
    assert.throws(() => alterna(sc, st, "inesistente", "a"), /elenco sconosciuto/);
    assert.throws(() => opzioniScelta(sc, st, "manda_marta"), /non è una scelta/);
    assert.throws(() => riempi("{manca}", {}), /segnaposto/);
    assert.throws(() => riempi(undefined), /testo mancante/);
    assert.throws(() => pianoScena({ ...sc, etichette: {} }, st, kit), /manca/);
    assert.equal(condizioneVera({}, {}), true);
    assert.equal(condizioneVera({ quando: { a: ["x", "y"] } }, { a: ["y", "x"] }), true, "un elenco vale come insieme");
    assert.equal(condizioneVera({ quando: { a: ["x"] } }, { a: "x" }), false);
    const s2 = di("o9n2_regola").scenario, p2 = passo("o9n2_regola", "regola");
    assert.throws(() => validaStato({ ...s2, regola: { ...s2.regola, obbedisce_con: [] } }, p2), /ridurre senza azzerare/);
    assert.throws(() => validaStato({ ...s2, regola: { ...s2.regola, a_mano: 0 } }, p2), /a_mano/);
    assert.throws(() => validaStato(s2, { ...p2, v: { ...p2.v, mandate: 99 } }), /oltre/);
    assert.throws(() => validaStato(s2, { ...p2, v: { ...p2.v, vista: "forse" } }), /vista/);
    const s4 = di("o9n4_conferma").scenario, p4 = passo("o9n4_conferma", "tace");
    assert.throws(() => validaStato({ ...s4, conferma: { ...s4.conferma, se_tace: s4.conferma.se_tace.slice(0, 1) } }, { ...p4, v: { ...p4.v, se_tace: "passa" } }), /passa e nega/);
    assert.throws(() => validaStato(s4, { ...p4, v: { ...p4.v, richiesta: "boh" } }), /richiesta/);
    const s5 = di("o9n5_chiave").scenario, p5 = passo("o9n5_chiave", "rimedio");
    assert.throws(() => validaStato(s5, { ...p5, v: { ...p5.v, mosse: ["revoca", "revoca"] } }), /due volte/);
    assert.throws(() => validaStato(s5, { ...p5, v: { ...p5.v, rimedio: true } }), /tutte le mosse/);
    const s7 = di("o9n7_copie").scenario, p7 = passo("o9n7_copie", "elenco");
    assert.throws(() => validaStato(s7, { ...p7, v: { ...p7.v, cercate: 9 } }), /oltre/);
    assert.throws(() => validaStato({ ...s7, copie: { ...s7.copie, copie: s7.copie.copie.slice(1) } }, p7), /crm/);
    const s8 = di("o9n8_prova").scenario, p8 = passo("o9n8_prova", "entra");
    assert.throws(() => validaStato(s8, { ...p8, comandi: ["difesa_regola", "controlla"] }), /meno di due|non è fra/);
    assert.throws(() => validaStato(s8, { ...p8, comandi: ["difesa_regola", "difesa_revoca", "controlla", "caso_dopo"] }), /non è fra quelle/);
    assert.throws(() => validaStato(s8, { ...p8, v: { ...p8.v, indice: 5 } }), /oltre/);
    const s1 = di("o9n1_posta").scenario, p1 = passo("o9n1_posta", "vedi");
    assert.throws(() => validaStato({ ...s1, posta: { ...s1.posta, ingressi: s1.posta.ingressi.map((i) => ({ ...i, righe: i.righe.map((r) => ({ ...r, nascosta: false })) })) } }, p1), /una sola riga nascosta/);
    assert.throws(() => validaStato(s1, { ...p1, v: { ...p1.v, passi: 9 } }), /oltre i tempi/);
    assert.deepEqual(aCapoMono("abcdefghij klmnopqrst", 87), ["abcdefghij", "klmnopqrst"]);
  });
}
