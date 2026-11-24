// Prove delle 8 lezioni del nucleo di O6 «Il laboratorio in cloud» (PO6.N1…PO6.N8, componente banco_codespace):
// dati delle lezioni, regole di ogni scena (che cosa cambia dopo ogni comando), testi senza segnaposto, geometria del
// piano della scena (ogni scritta dentro il suo riquadro e nessuna scritta sopra un'altra, in ogni passo e dopo ogni
// comando). IT ed EN.
import { esegui, scegli, validaStato, riepilogo, pianoScena, misura, eScelta, opzioniScelta, etichettaComando, titoloScena, oreDiLavoro, minutiGiornata, durata, codespaceRimasti, spazio, chiEntra, letteraDi, lineeGitHub, numero, aCapoMono, riempi, valoriNota, FORMATI } from "../../webapp/animazioni/banco_codespace.js";

const LEZIONI = ["o6n1_file", "o6n2_macchina", "o6n3_giornata", "o6n4_spazio", "o6n5_segreto", "o6n6_porte", "o6n7_squadra", "o6n8_prova"];
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const TOLLERANZA = 6; // unità di viewBox: la stima delle larghezze è prudente, i riquadri hanno 8-12 unità di margine
const RIPETIZIONI = 4; // quante volte di fila si preme lo stesso comando
const TITOLO_MAX = 45; // caratteri del titolo di una scheda, IT ed EN (regola del lotto 2)

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_codespace: le prove richiedono il kit");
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
  /** Controlla il piano della scena di uno stato: ogni scritta sta nel suo riquadro e nel viewBox, e nessuna ne copre un'altra. */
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
      if (p.id === "titolo_scena") assert.equal(p.righe.length, 1, `${dove}: il titolo della scena va su una riga sola`);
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

  prova(`[${lingua}] banco_codespace: 8 lezioni del nucleo, 3 passi più il riassunto di 3 frasi, Prova tu in tre parti, titoli corti, stati validi`, () => {
    const pillole = new Set(), formati = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_codespace", nome);
      pillole.add(L.pillola);
      assert.ok(L.titolo.length <= TITOLO_MAX, `${nome}: titolo di ${L.titolo.length} caratteri («${L.titolo}»)`);
      const segs = L.segmenti;
      assert.equal(segs.length, 4, `${nome}: ${segs.length} segmenti (3 passi più il riassunto)`);
      for (const s of segs) {
        assert.ok(validaStato(L.scenario, s.stato_animazione), `${nome}/${s.id}`);
        formati.add(s.stato_animazione.formato);
        assert.equal(s.stato_animazione.passo, s.id);
        assert.equal(s.prova, undefined, `${nome}/${s.id}: niente «prova» testo`);
        assert.ok(s.titolo.length <= TITOLO_MAX, `${nome}/${s.id}: titolo del passo troppo lungo`);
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
    assert.deepEqual([...pillole].sort(), ["PO6.N1", "PO6.N2", "PO6.N3", "PO6.N4", "PO6.N5", "PO6.N6", "PO6.N7", "PO6.N8"]);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
  });

  prova(`[${lingua}] banco_codespace: al massimo 250 parole per scheda, nessuna sigla di fonte, nessun nome di prodotto di terzi nelle frasi, niente parole riservate ad altri moduli`, () => {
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
      assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(testi.join(" ")), `${nome}: sigla nel testo`);
      assert.doesNotMatch(testi.join(" "), lingua === "it" ? /\besercizio \d/i : /\bexercise \d/i, `${nome}: cita un esercizio numerato`);
      // tutto ciò che lo studente legge (testi e scena), senza i «_why» interni
      const visibile = JSON.stringify({ t: L.titolo, s: L.sottotitolo, seg: L.segmenti.map((s) => [s.titolo, s.narrazione, s.prova_tu]), sc: L.scenario }).replace(/"_why[^"]*":\s*"[^"]*"/g, "");
      assert.doesNotMatch(visibile, /patowari|crm_adottato|Needs\sFollow-up|Live Share|MailHog|Mailpit|Debian|GitHub Team|Enterprise/i, `${nome}: nome del repo vecchio o di un prodotto di terzi`);
      // i nomi tecnici di terzi restano solo dentro la riga di codice dell'immagine (PO6.N1)
      const fuoriCodice = visibile.replace(/"codice":\s*"(?:[^"\\]|\\.)*"/g, "");
      assert.doesNotMatch(fuoriCodice, /bookworm|mcr\.|ghcr\.|Microsoft/i, `${nome}: nome tecnico di terzi fuori dalla riga di codice`);
      if (lingua === "it") {
        // parole che il nucleo di O6 non usa: nascono in altri moduli, sono vietate o sono verbi esclusi («un programma parte»)
        assert.doesNotMatch(visibile, /\bschem[ai]\b|\bversion[ei]\b|\bpermess[oi]\b|\bevent[oi]\b|conferm[ae]|\btoken\b|\bbackend\b|\bcache\b|\btag\b|\bnastr[oi]\b|\bgetton[ei]\b|\buscit[ae]\b|\briquadr[oi]\b|\btagli[ae]\b|\btimeout\b|\bbranch\b|\bgira(no)?\b|\blanci[ao]\b|\briavvi\w+|\bavvi[ao]\b|\bprebuild\b/i, `${nome}: parola riservata, vietata o verbo escluso`);
        assert.doesNotMatch(visibile, /(?<!Stop |Create |-del-)\bcodespace\b/, `${nome}: «Codespace» si scrive con la maiuscola (tranne nei nomi dei pulsanti di GitHub «Stop codespace» e «Create codespace»)`);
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

  prova(`[${lingua}] banco_codespace: ogni pulsante citato nel «Fai» esiste fra i comandi del passo, nell'ordine in cui il «Fai» li nomina; il «Fai» non regala il risultato; i nomi citati nel «Guarda» sono scritti nella scena`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const st = s.stato_animazione;
        const visibili = etichetteVisibili(sc, st);
        for (const f of s.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${nome}/${s.id}: «${m[1]}» non è fra i comandi del passo`);
        assert.ok(!s.prova_tu.fai.some((f) => /(vedrai|you will see|compare |appears)/i.test(f)), `${nome}/${s.id}: il Fai anticipa il risultato`);
        const nominati = new Set(s.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1])));
        const bottoni = st.comandi.filter((c) => !eScelta(st.formato, c)).map((c) => etichettaComando(sc, st, c));
        // nel formato «casi» le quattro mosse sono una scelta libera: il Fai nomina la prima e l'ultima
        for (const b of bottoni) if (!(st.formato === "casi" && /^mossa_/.test(st.comandi.find((c) => etichettaComando(sc, st, c) === b)))) assert.ok(nominati.has(b), `${nome}/${s.id}: il bottone «${b}» non è spiegato nel Fai`);
        const ordineFai = [...nominati].filter((x) => bottoni.includes(x));
        assert.deepEqual(bottoni.filter((b) => nominati.has(b)), ordineFai, `${nome}/${s.id}: ordine dei bottoni diverso dal Fai`);
        // i nomi fra «» nel Guarda sono scritti identici nella scena o nella finestra 4 (etichette dello scenario)
        const etichette = new Set(Object.values(sc.etichette));
        for (const m of s.prova_tu.guarda.matchAll(/«([^»]+)»/g)) assert.ok(etichette.has(m[1]) || [...etichette].some((e) => typeof e === "string" && e.startsWith(m[1])), `${nome}/${s.id}: il Guarda cita «${m[1]}», che nella scena non c'è con questo nome`);
      }
    }
  });

  prova(`[${lingua}] banco_codespace: ogni comando di ogni passo, anche ripetuto, dà testi completi e una scena che sta nei riquadri, senza scritte sovrapposte`, () => {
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
        // ogni terna di azioni in fila: la scena regge qualunque ordine
        for (const a of azioni) for (const b of azioni) for (const c of azioni) {
          const x = sequenza(sc, st, [a, b, c]).s;
          controllaPiano(sc, x, `${nome}/${s.id}/${a}+${b}+${c}`);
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

  prova(`[${lingua}] banco_codespace: regole della Bibbia misurabili: il passo 1 non apre con una definizione, ogni «Guarda» è una domanda, almeno 2 «prova tu» su 3 hanno una scelta vera, ogni termine nuovo torna almeno due volte, l'ultimo «prova tu» può finire su una cosa che funziona`, () => {
    const TERMINI = { o6n1_file: [/\bcloud\b/gi, /devcontainer/gi], o6n2_macchina: [/tipo di macchina|machine type/gi, /ore-core|core-hours?/gi, /quota gratuita|free quota/gi], o6n3_giornata: [/arresto per inattivit|idle shutdown/gi], o6n4_spazio: [/periodo di conservazione|retention period/gi], o6n5_segreto: [/segret[oi] del codespace|codespace secrets?/gi], o6n6_porte: [/port[ae] inoltrat[ae]|forwarded ports?/gi, /visibilit[àa] della porta|port.s visibility|port visibility/gi], o6n7_squadra: [/\bram[oi]\b|\bbranch(es)?\b/gi, /git switch/gi, /pull request/gi], o6n8_prova: [] };
    const SCELTA = lingua === "it" ? /\b(scegli|decidi|oppure)\b| o «/i : /\b(choose|decide|or)\b/i;
    for (const { nome, L } of tutte) {
      const passi = L.segmenti.filter((s) => s.prova_tu);
      const prima = passi[0].narrazione[0];
      assert.doesNotMatch(prima, lingua === "it" ? /^(Un|Una|Il|La|Lo|L')?\s?[\w-]+( [\w-]+){0,3} (è|vuol dire) / : /^(A|An|The)?\s?[\w-]+( [\w-]+){0,3} (is|means) /, `${nome}: il passo 1 apre con una definizione («${prima}»)`);
      for (const s of passi) assert.ok(s.prova_tu.guarda.includes("?"), `${nome}/${s.id}: il «Guarda» non è una domanda`);
      const conScelta = passi.filter((s) => SCELTA.test(s.prova_tu.fai.join(" ")) && (s.stato_animazione.comandi.length >= 2));
      assert.ok(conScelta.length >= 2, `${nome}: solo ${conScelta.length} «prova tu» con una scelta vera`);
      const testo = L.segmenti.flatMap((s) => [...s.narrazione, ...(s.prova_tu ? [...s.prova_tu.fai, s.prova_tu.guarda] : [])]).join(" ");
      for (const t of TERMINI[nome]) assert.ok((testo.match(t) || []).length >= 2, `${nome}: il termine ${t} compare meno di due volte`);
    }
  });

  prova(`[${lingua}] banco_codespace (PO6.N1): la legenda del codice sta sopra la prima riga di codice; ogni riga si spiega a comando; senza la riga 2 il CRM non si accende: «command not found»`, () => {
    const sc = di("o6n1_file").scenario, st = passo("o6n1_file", "riassunto"), D = sc.file;
    const P = pianoScena(sc, st, kit).filter((p) => p.t === "x");
    const legenda = P.find((p) => p.righe.join(" ") === sc.etichette.legenda_file && p.id === "titolo_carta");
    const primoCodice = P.find((p) => p.mono);
    assert.ok(legenda && primoCodice && legenda.y < primoCodice.y, "la legenda viene prima del codice");
    assert.equal(D.righe.length, 4);
    assert.ok(!scritte(sc, st).includes(D.righe[0].spiega), "all'inizio nessuna riga è spiegata");
    let x = st;
    D.righe.slice(0, 2).forEach((r, i) => {
      const e = esegui(sc, x, "riga_dopo", st);
      x = e.stato;
      assert.equal(x.v.viste, i + 1);
      assert.equal(e.esito.testo, r.esito);
      assert.ok(scritte(sc, x).includes(r.spiega) && scritte(sc, x).includes(r.effetto), `riga ${i + 1}: spiegazione ed effetto in scena`);
    });
    const fine = sequenza(sc, passo("o6n1_file", "riassunto"), Array(6).fill("riga_dopo"));
    assert.equal(fine.s.v.viste, 4, "oltre l'ultima riga non si va");
    assert.equal(fine.r.esito.classe, "avviso");
    const m = passo("o6n1_file", "manca");
    assert.equal(etichettaComando(sc, m, "interruttore"), sc.comandi.interruttore.etichetta);
    const rimedio = passo("o6n1_file", "rimedio");
    assert.equal(etichettaComando(sc, rimedio, "interruttore"), sc.comandi.interruttore.etichetta_alt, "nel passo 3 la riga è già tolta");
    assert.equal(sequenza(sc, rimedio, ["crea"]).r.esito.classe, "male", "creare di nuovo senza la riga non basta");
    assert.equal(sequenza(sc, rimedio, ["interruttore", "crea"]).r.esito.classe, "ok", "rimessa la riga, il CRM si accende");
    const tolta = esegui(sc, m, "interruttore", m).stato;
    assert.equal(etichettaComando(sc, tolta, "interruttore"), sc.comandi.interruttore.etichetta_alt, "il bottone cambia nome");
    const creato = esegui(sc, tolta, "crea", m);
    assert.equal(creato.esito.classe, "male");
    assert.equal(creato.stato.v.creato, "manca");
    assert.match(scritte(sc, creato.stato).join(" "), /bash: uvicorn: command not found/, "il messaggio vero è nel terminale (anche se va a capo)");
    assert.match(creato.esito.testo, /command not found/, "e la finestra 4 lo traduce");
    assert.doesNotMatch(JSON.stringify(sc), /pytest/, "pytest è un termine di approfondimento: nel nucleo non compare");
    assert.ok(scritte(sc, creato.stato).includes(D.righe[1].effetto_tolta));
    const bene = sequenza(sc, m, ["crea"]);
    assert.equal(bene.r.esito.classe, "ok");
    assert.equal(rie(sc, bene.s).codespace, sc.etichette.creato_ok);
    assert.equal(sequenza(sc, m, ["interruttore", "interruttore", "crea"]).s.v.creato, "ok", "rimessa la riga, il Codespace nasce completo");
  });

  prova(`[${lingua}] banco_codespace (PO6.N2): un'ora consuma tante ore-core quanti sono i core; le ore di lavoro sono quota diviso core; oltre la quota non si lavora`, () => {
    const sc = di("o6n2_macchina").scenario, st = passo("o6n2_macchina", "riassunto"), D = sc.macchina;
    let x = sequenza(sc, st, [["macchina", "m2"], "lavora"]).s;
    assert.equal(x.v.consumate, 2);
    x = sequenza(sc, x, [["macchina", "m8"], "lavora"]).s;
    assert.equal(x.v.consumate, 10);
    assert.equal(x.v.ore, 2);
    assert.equal(rie(sc, x).rimaste, String(D.quota_ore_core - 10));
    assert.ok(scritte(sc, x).includes(riempi(sc.etichette.conto_riga, { core: 8 })), "il conto dell'ultima ora è scritto");
    assert.deepEqual(D.macchine.map((m) => oreDiLavoro(sc, m.id)), D.macchine.map((m) => D.quota_ore_core / m.core));
    assert.equal(oreDiLavoro(sc, "m2") / oreDiLavoro(sc, "m8"), 4, "il «quadruplo» del testo è vero");
    let y = st;
    D.macchine.forEach((m, i) => {
      const e = esegui(sc, y, "conto", st);
      y = e.stato;
      assert.equal(y.v.conti, i + 1);
      assert.ok(scritte(sc, y).includes(riempi(sc.etichette.divisione, { quota: D.quota_ore_core, core: m.core, ore: numero(sc, oreDiLavoro(sc, m.id)) })));
    });
    assert.equal(esegui(sc, y, "conto", st).esito.classe, "avviso");
    let z = scegli(sc, st, "macchina", "m8").stato;
    for (let i = 0; i < D.quota_ore_core / 8; i += 1) z = esegui(sc, z, "lavora", st).stato;
    assert.equal(z.v.consumate, D.quota_ore_core);
    const oltre = esegui(sc, z, "lavora", st);
    assert.equal(oltre.esito.classe, "male");
    assert.equal(oltre.stato.v.consumate, D.quota_ore_core, "la quota non si supera");
    assert.match(sc.note.macchina, lingua === "it" ? /esempio/ : /example/, "la quota è dichiarata come valore d'esempio");
  });

  prova(`[${lingua}] banco_codespace: le note delle scene prendono i valori d'esempio dallo scenario (nessun numero di piano riscritto a mano)`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const f of FORMATI) {
        const nota = sc.note[f];
        if (!nota) continue;
        const piena = riempi(nota, valoriNota(sc, f));
        assert.doesNotMatch(piena, SEGNAPOSTO, `${nome}: nota piena`);
        for (const k of nota.match(/\{(\w+)\}/g) || []) assert.ok(piena.includes(String(sc[f][k.slice(1, -1)])), `${nome}: ${k}`);
      }
    }
    const m = di("o6n2_macchina").scenario, a = di("o6n4_spazio").scenario;
    assert.match(m.note.macchina, /\{quota_ore_core\}/, "la quota della nota viene dallo scenario");
    assert.doesNotMatch(m.note.macchina, /\d/, "nessun numero scritto a mano nella nota della quota");
    assert.match(a.note.armadio, /\{quota_gb\}/, "lo spazio della nota viene dallo scenario");
    assert.doesNotMatch(a.note.armadio, /\d/, "nessun numero scritto a mano nella nota dello spazio");
    assert.throws(() => valoriNota(m, "armadio"), /manca «armadio»/);
    assert.deepEqual(Object.keys(valoriNota(m, "macchina")).includes("macchine"), false, "solo numeri e testi semplici");
  });

  prova(`[${lingua}] banco_codespace (PO6.N3): la pausa a Codespace acceso costa i minuti dell'arresto per inattività; con lo stop niente; la quota finita si dice in tre righe`, () => {
    const sc = di("o6n3_giornata").scenario, st = passo("o6n3_giornata", "riassunto"), D = sc.giornata;
    const base = minutiGiornata(sc, null), accesa = minutiGiornata(sc, "accesa"), ferma = minutiGiornata(sc, "ferma");
    assert.equal(base.vuoto, 0);
    assert.equal(accesa.vuoto, D.inattivita_minuti);
    assert.equal(accesa.ore_core - ferma.ore_core, (D.inattivita_minuti * D.core) / 60);
    assert.equal(ferma.ore_core, base.ore_core);
    const a = esegui(sc, st, "pausa_accesa", st);
    assert.equal(a.esito.classe, "avviso");
    assert.equal(rie(sc, a.stato).vuoto, riempi(sc.etichette.minuti, { m: D.inattivita_minuti }));
    assert.ok(scritte(sc, a.stato).includes(sc.etichette.leg_vuoto), "la legenda dei colori è in scena");
    const f = esegui(sc, a.stato, "pausa_ferma", st);
    assert.equal(f.esito.classe, "ok");
    assert.equal(rie(sc, f.stato).vuoto, riempi(sc.etichette.minuti, { m: 0 }));
    const q = esegui(sc, st, "fine_quota", st);
    assert.equal(q.esito.classe, "male");
    for (const r of D.quota_righe) assert.ok(scritte(sc, q.stato).includes(r) || scritte(sc, q.stato).some((t) => r.startsWith(t.slice(0, 20))), `riga della quota in scena: ${r}`);
    assert.equal(esegui(sc, q.stato, "fine_quota", st).esito.classe, "avviso");
    assert.equal(sc.etichette.ricomincia, lingua === "it" ? "Ricomincia la giornata" : "Start the day over");
    assert.equal(durata(sc, 90), lingua === "it" ? "1 ora e 30 minuti" : "1 hour 30 minutes");
    assert.equal(durata(sc, 240), lingua === "it" ? "4 ore" : "4 hours");
    assert.equal(numero(sc, 1.5), lingua === "it" ? "1,5" : "1.5");
  });

  prova(`[${lingua}] banco_codespace (PO6.N4): da fermo cresce lo spazio e non le ore; senza push il file si perde con il Codespace, con commit e push resta su GitHub; lettere dei commit consecutive`, () => {
    const sc = di("o6n4_spazio").scenario, st = passo("o6n4_spazio", "riassunto"), D = sc.armadio;
    const g1 = esegui(sc, st, "giorno", st).stato;
    const piu1 = spazio(sc, g1.v).percento;
    assert.ok(piu1 > 0);
    assert.equal(rie(sc, g1).ore, "0", "le ore-core non crescono");
    const g2 = sequenza(sc, g1, ["cancella", "giorno"]).s;
    assert.ok(spazio(sc, g2.v).percento - piu1 < piu1, "dopo la cancellazione lo spazio cresce più piano");
    assert.equal(codespaceRimasti(sc, g2.v).length, D.lista.length - 1);
    const perso = esegui(sc, st, "mese", st);
    assert.equal(perso.esito.classe, "male");
    assert.equal(perso.stato.v.file, "perso");
    assert.equal(codespaceRimasti(sc, perso.stato.v).length, 0);
    assert.ok(scritte(sc, perso.stato).includes(sc.etichette.file_dove_perso));
    assert.equal(esegui(sc, perso.stato, "commit", st).esito.classe, "avviso", "dopo la cancellazione non c'è più niente da salvare");
    assert.equal(esegui(sc, st, "push", st).stato.v.file, "modificato", "senza commit il push non manda niente");
    const salvo = sequenza(sc, st, ["commit", "push", "mese"]);
    assert.equal(salvo.r.esito.classe, "ok");
    assert.equal(salvo.s.v.file, "github");
    assert.ok(scritte(sc, salvo.s).includes(sc.etichette.file_qui_non_piu));
    assert.ok(scritte(sc, salvo.s).some((t) => t.replace(/\s+/g, "") === [...D.commit_iniziali, D.commit_nuovo].join("")), "A B C in fila");
    assert.deepEqual([...D.commit_iniziali, D.commit_nuovo], ["A", "B", "C"], "lettere consecutive (segnalazione A2)");
    let x = st;
    for (let i = 0; i < D.conservazione_giorni; i += 1) x = esegui(sc, x, "giorno", st).stato;
    assert.ok(x.v.scaduto, "anche un giorno alla volta si arriva alla cancellazione");
    assert.ok(sc.comandi.mese.etichetta.includes(String(D.conservazione_giorni)), "il nome del pulsante dice gli stessi giorni dello scenario");
  });

  prova(`[${lingua}] banco_codespace (PO6.N5): la chiave nel file arriva su GitHub e resta nei commit; il segreto creato a Codespace acceso risulta assente finché non si ferma e riapre; il valore non compare mai`, () => {
    const sc = di("o6n5_segreto").scenario, st = passo("o6n5_segreto", "riassunto"), D = sc.segreto;
    const p = sequenza(sc, st, ["scrivi", "push"]);
    assert.equal(p.r.esito.classe, "male");
    assert.ok(p.s.v.nel_repo);
    const t = esegui(sc, p.s, "togli", st);
    assert.ok(t.stato.v.nel_repo && !t.stato.v.nel_file, "toglierla dopo non la toglie dai commit");
    assert.ok(scritte(sc, t.stato).includes(sc.etichette.repo_resta));
    assert.equal(sequenza(sc, st, ["scrivi", "togli", "push"]).r.esito.classe, "ok");
    const a = sequenza(sc, st, ["crea_segreto", "controlla"]);
    assert.equal(a.s.v.controllo, "assente");
    assert.equal(a.r.esito.testo, riempi(sc.testi.esito_assente_da_riaprire, { nome: D.nome }));
    assert.ok(scritte(sc, a.s).includes(riempi(D.risposta_controllo, { nome: D.nome, esito: D.parole.assente })));
    const b = sequenza(sc, a.s, ["riapri", "controlla"]);
    assert.equal(b.s.v.controllo, "presente");
    assert.equal(b.r.esito.classe, "ok");
    assert.equal(sequenza(sc, st, ["riapri", "controlla"]).s.v.controllo, "assente", "senza segreto riaprire non basta");
    assert.equal(sequenza(sc, st, ["controlla"]).r.esito.testo, riempi(sc.testi.esito_assente, { nome: D.nome }));
    for (const x of [a.s, b.s, t.stato]) assert.ok(!scritte(sc, x).some((s) => /gsk_/.test(s)), "nessuna chiave vera in scena");
    assert.ok(scritte(sc, st).includes(D.strada) && scritte(sc, st).some((s) => D.strada_tradotta.startsWith(s.slice(0, 15))), "la strada delle impostazioni è scritta e tradotta");
  });

  prova(`[${lingua}] banco_codespace (PO6.N6): con la porta privata entra solo chi ha il Codespace, con la pubblica tutti; cambiando visibilità il risultato di prima sparisce`, () => {
    const sc = di("o6n6_porte").scenario, st = passo("o6n6_porte", "riassunto"), D = sc.porte;
    assert.deepEqual(chiEntra(sc, "privata"), ["ada"]);
    assert.equal(chiEntra(sc, "pubblica").length, D.visitatori.length);
    const pr = esegui(sc, st, "apri", st);
    assert.equal(pr.esito.classe, "ok");
    assert.equal(rie(sc, pr.stato).vedono, "1");
    const pu = sequenza(sc, st, [["visibilita", "pubblica"], "apri"]);
    assert.equal(pu.r.esito.classe, "male");
    assert.equal(rie(sc, pu.s).vedono, String(D.visitatori.length));
    const torna = scegli(sc, pu.s, "visibilita", "privata").stato;
    assert.equal(torna.v.provato, false, "il risultato vecchio non resta sullo schermo (segnalazione A1)");
    assert.equal(rie(sc, torna).vedono, sc.etichette.non_ancora);
    assert.ok(!scritte(sc, torna).includes(sc.etichette.vede));
    assert.ok(scritte(sc, st).includes(D.indirizzo) && D.pezzi.every((p) => scritte(sc, st).includes(p)), "l'indirizzo è spiegato pezzo per pezzo");
    assert.ok(D.indirizzo.includes(String(D.porta)));
    for (const v of D.visitatori) assert.ok(scritte(sc, st).includes(v.etichetta) && scritte(sc, st).includes(v.sotto), `chi è ${v.id} è scritto (segnalazione A8)`);
  });

  prova(`[${lingua}] banco_codespace (PO6.N7): su main il secondo push è rifiutato; con un ramo a testa riescono tutti e due; il commit arriva su main solo dopo «Approva e unisci»; lettere consecutive`, () => {
    const sc = di("o6n7_squadra").scenario, st = passo("o6n7_squadra", "riassunto"), D = sc.squadra;
    const m = sequenza(sc, st, ["tutti_main", "push_ada", "push_bruno"]);
    assert.equal(m.r.esito.classe, "male");
    assert.equal(m.s.v.rifiutato, "bruno");
    assert.deepEqual(lineeGitHub(sc, m.s.v).main, ["A", "B", "C"]);
    assert.equal(letteraDi(sc, m.s.v, "bruno"), "D");
    assert.match(m.r.esito.testo, /rejected/);
    const m2 = sequenza(sc, st, ["tutti_main", "push_bruno", "push_ada"]);
    assert.equal(m2.s.v.rifiutato, "ada", "è rifiutato chi arriva secondo, chiunque sia");
    assert.equal(letteraDi(sc, m2.s.v, "bruno"), "C");
    const r = sequenza(sc, st, ["rami", "push_ada", "push_bruno"]);
    assert.equal(r.r.esito.classe, "ok");
    assert.equal(r.s.v.rifiutato, null);
    assert.deepEqual(lineeGitHub(sc, r.s.v).main, ["A", "B"], "main non cambia");
    assert.deepEqual(lineeGitHub(sc, r.s.v).rami.map((x) => x.lettere), [["C"], ["D"]]);
    assert.ok(scritte(sc, r.s).includes(riempi(D.comando_ramo, { ramo: D.persone[0].ramo })), "il comando git switch -c è in scena");
    assert.match(sequenza(sc, st, ["rami"]).r.esito.testo, /git switch/);
    assert.equal(sequenza(sc, st, ["apri_pr"]).r.esito.classe, "avviso", "senza ramo e push non c'è niente da chiedere");
    assert.equal(sequenza(sc, st, ["rami", "push_ada", "unisci"]).r.esito.classe, "avviso");
    const pr = sequenza(sc, st, ["rami", "push_ada", "apri_pr"]);
    assert.deepEqual(lineeGitHub(sc, pr.s.v).main, ["A", "B"]);
    const u = esegui(sc, pr.s, "unisci", st);
    assert.deepEqual(lineeGitHub(sc, u.stato.v).main, ["A", "B", "C"]);
    assert.equal(rie(sc, u.stato).pr, sc.etichette.pr_unita);
    assert.equal(esegui(sc, u.stato, "tutti_main", st).stato.v.pr, null, "cambiando modo si riparte puliti");
  });

  prova(`[${lingua}] banco_codespace (PO6.N8): cinque situazioni, quattro mosse; una mossa sbagliata spiega perché senza dire quella giusta e si può riprovare; la rivelazione arriva solo dopo «Controlla»`, () => {
    const L = di("o6n8_prova"), sc = L.scenario, D = sc.casi;
    assert.equal(D.elenco.length, 5);
    assert.deepEqual(L.segmenti.at(-1).stato_animazione.v.casi, D.elenco.map((c) => c.id));
    for (const c of D.elenco) {
      assert.equal(c.mosse.length, 4);
      const giusta = c.mosse.find((m) => m.id === c.giusto).testo;
      for (const m of c.mosse) if (m.id !== c.giusto) assert.ok(!c.spiega[m.id].includes(giusta), `${c.id}/${m.id}: la spiegazione dell'errore non regala la mossa giusta`);
      const st = { ...L.segmenti.at(-1).stato_animazione, v: { ...L.segmenti.at(-1).stato_animazione.v, indice: D.elenco.indexOf(c) } };
      assert.equal(esegui(sc, st, "controlla", st).esito.classe, "avviso", "senza mossa non si controlla");
      const sbagliata = c.mosse.find((m) => m.id !== c.giusto).id;
      const scelta = esegui(sc, st, `mossa_${sbagliata}`, st);
      assert.equal(scelta.esito.classe, "avviso", "scegliere non rivela niente");
      const no = esegui(sc, scelta.stato, "controlla", st);
      assert.equal(no.esito.classe, "avviso", "l'errore dello studente non è rosso: il rosso è per i guasti del mondo simulato");
      assert.ok(no.esito.testo.startsWith(sc.testi.sbagliato));
      assert.equal(no.stato.v.controllato, false, "si può riprovare");
      const si = sequenza(sc, no.stato, [`mossa_${c.giusto}`, "controlla"]);
      assert.equal(si.r.esito.classe, "ok");
      assert.deepEqual(si.s.v.giusti, [c.id]);
      assert.ok(si.r.eventi.some((e) => e.tipo === "pausa"), "la rivelazione ha una pausa letta dallo scenario (segnalazione B5)");
    }
    assert.ok(sc.tempi.pausa_rivelazione_ms >= 600, "pausa abbastanza lunga da leggere");
    const st = passo("o6n8_prova", "ore");
    const giro = sequenza(sc, st, ["caso_dopo", "caso_dopo"]);
    assert.equal(giro.s.v.indice, 0, "dopo l'ultima situazione si torna alla prima");
  });

  prova(`[${lingua}] banco_codespace: errori chiari sui dati sbagliati (nessun ripiego muto)`, () => {
    const sc = di("o6n2_macchina").scenario;
    const st = passo("o6n2_macchina", "ora");
    assert.throws(() => validaStato(sc, { ...st, in_piu: 1 }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, formato: "inesistente" }), /formato/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["crea"] }), /non ammesso/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, macchina: "m16" } }), /assente/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, ore: -1 } }), /intero/);
    assert.throws(() => validaStato({ ...sc, macchina: { ...sc.macchina, quota_ore_core: 0 } }, st), /maggiore di zero/);
    assert.throws(() => riempi("{manca}", {}), /segnaposto/);
    assert.throws(() => riempi(undefined), /testo mancante/);
    assert.throws(() => pianoScena({ ...sc, etichette: {} }, st, kit), /manca/);
    const sg = di("o6n3_giornata").scenario, pg = passo("o6n3_giornata", "pausa");
    assert.throws(() => validaStato(sg, { ...pg, v: { ...pg.v, pausa: "forse" } }), /pausa/);
    assert.throws(() => validaStato({ ...sg, giornata: { ...sg.giornata, blocchi: sg.giornata.blocchi.filter((b) => b.tipo !== "pausa") } }, pg), /una sola pausa/);
    const sa = di("o6n4_spazio").scenario, pa = passo("o6n4_spazio", "spazio");
    assert.throws(() => validaStato(sa, { ...pa, v: { ...pa.v, file: "boh" } }), /file/);
    const sq = di("o6n7_squadra").scenario, pq = passo("o6n7_squadra", "main");
    assert.throws(() => validaStato(sq, { ...pq, comandi: ["push_carla"] }), /manca|assente/);
    assert.throws(() => validaStato({ ...sq, squadra: { ...sq.squadra, lettere: ["C"] } }, pq), /lettere/);
    const sk = di("o6n8_prova").scenario, pk = passo("o6n8_prova", "ore");
    assert.throws(() => validaStato(sk, { ...pk, v: { ...pk.v, casi: [] } }), /senza casi/);
    assert.throws(() => validaStato(sk, { ...pk, v: { ...pk.v, casi: ["c9"] } }), /assente/);
    assert.deepEqual(aCapoMono("abcdefghij klmnopqrst", 87), ["abcdefghij", "klmnopqrst"]);
  });
}
