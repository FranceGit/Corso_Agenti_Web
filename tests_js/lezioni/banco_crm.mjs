// Prove delle lezioni del nucleo di O3 «Dentro un CRM enterprise» (PO3.N1…PO3.N7, componente banco_crm; PO3.N8 usa il
// formato «casi» di banco_repo): dati delle lezioni, regole di ogni scena (che cosa cambia dopo ogni comando), testi
// senza segnaposto, geometria del piano della scena (ogni scritta dentro il suo spazio, in ogni passo e dopo ogni
// comando). IT ed EN.
import { esegui, scegli, validaStato, riepilogo, pianoScena, misura, eScelta, opzioniScelta, campiLead, violazione, messaggio, permessiUsati, statoPermesso, corsaAvvisi, FORMATI } from "../../webapp/animazioni/banco_crm.js";

const LEZIONI = ["o3n1_mappa", "o3n2_documento", "o3n3_schema", "o3n4_risposta", "o3n5_utente", "o3n6_permessi", "o3n7_avvisi"];
const LEZIONE_CASI = "o3n8_prova";
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const TOLLERANZA = 6; // unità di viewBox: la stima delle larghezze è prudente, gli spazi hanno 8-12 unità di margine
// parole che il vocabolario vieta nel nucleo o riserva ad altro, e nomi del progetto di terzi che O3 non deve più citare
const VIETATE_IT = /\b(varco|stanz[ae]|livell[oi]|amministrator[ei]|stampo|librerie|uscit[ae]|riquadr[oi]|propriet[aà]|conferm[ae]|firm[ae])\b/i;
const TERZI = /nebula|broker|submission|authentik|keycloak|ajv|njsonschema|problemdetails/i;

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_crm: le prove richiedono il kit");
  const tutte = [...LEZIONI, LEZIONE_CASI].map((n) => ({ nome: n, L: risolvi(leggi(`${n}.json`), lingua), grezza: leggi(`${n}.json`) }));
  const mie = tutte.filter((x) => x.nome !== LEZIONE_CASI);
  const di = (n) => tutte.find((x) => x.nome === n).L;
  const passo = (n, id) => di(n).segmenti.find((s) => s.id === id).stato_animazione;
  /** Esegue una sequenza: una stringa è un comando, una coppia [scelta, valore] una scelta. */
  const sequenza = (sc, st, azioni) => {
    let s = st, r = null;
    for (const a of azioni) { r = Array.isArray(a) ? scegli(sc, s, a[0], a[1]) : esegui(sc, s, a, st); s = r.stato; }
    return { r, s };
  };
  const scritte = (sc, st) => pianoScena(sc, st, kit).filter((p) => p.t === "x").map((p) => p.righe.join(" "));
  /** Controlla il piano della scena di uno stato: ogni scritta sta nel suo spazio e nel viewBox. */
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
      assert.ok(p.y - p.px >= d.y - 2 && m.ultima <= d.y + d.h - 3, `${dove}: «${testo}» esce in verticale (da ${p.y.toFixed(0)} a ${m.ultima.toFixed(0)}) dallo spazio ${d.y}-${d.y + d.h}`);
      const x0 = p.ancora === "middle" ? p.x - m.larghezza / 2 : p.ancora === "end" ? p.x - m.larghezza : p.x;
      assert.ok(x0 >= d.x - 2 && x0 + m.larghezza <= d.x + d.w + TOLLERANZA, `${dove}: «${testo}» esce in orizzontale (${x0.toFixed(0)}-${(x0 + m.larghezza).toFixed(0)}) dallo spazio ${d.x}-${d.x + d.w}`);
      assert.ok(x0 >= 2 && x0 + m.larghezza <= VB.w + 2 && m.ultima <= VB.h - 2, `${dove}: «${testo}» fuori dal viewBox`);
    }
    // nessuna scritta sopra un'altra: gli ingombri stimati (larghezza per righe) di due scritte non si toccano
    const ingombri = P.filter((x) => x.t === "x").map((p) => {
      const m = misura(p, kit);
      const x0 = p.ancora === "middle" ? p.x - m.larghezza / 2 : p.ancora === "end" ? p.x - m.larghezza : p.x;
      return { testo: p.righe.join(" "), x0, x1: x0 + m.larghezza, y0: p.y - p.px * 0.75, y1: m.ultima + p.px * 0.2 };
    });
    for (let i = 0; i < ingombri.length; i += 1) for (let j = i + 1; j < ingombri.length; j += 1) {
      const a = ingombri[i], b = ingombri[j];
      const sopra = a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
      assert.ok(!sopra, `${dove}: «${a.testo}» e «${b.testo}» si coprono`);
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
  const azioniDi = (sc, st) => {
    const azioni = [];
    for (const c of st.comandi) {
      if (eScelta(st.formato, c)) for (const o of opzioniScelta(sc, st, c).opzioni) azioni.push([c, o.valore]);
      else azioni.push(c);
    }
    return azioni;
  };

  prova(`[${lingua}] banco_crm: 8 lezioni del nucleo di O3, 3 passi più il riassunto di 3 frasi, Prova tu in tre parti, stati validi`, () => {
    const pillole = new Set(), formati = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, nome === LEZIONE_CASI ? "banco_repo" : "banco_crm", nome);
      pillole.add(L.pillola);
      const segs = L.segmenti;
      assert.equal(segs.length, 4, `${nome}: ${segs.length} segmenti (3 passi più il riassunto)`);
      for (const s of segs) {
        if (nome !== LEZIONE_CASI) { assert.ok(validaStato(L.scenario, s.stato_animazione), `${nome}/${s.id}`); formati.add(s.stato_animazione.formato); }
        else assert.equal(s.stato_animazione.formato, "casi");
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
      assert.ok(segs.some((s) => s.narrazione.some((f) => /^• /.test(f))), `${nome}: nessun elenco a punti`);
    }
    assert.deepEqual([...pillole].sort(), ["PO3.N1", "PO3.N2", "PO3.N3", "PO3.N4", "PO3.N5", "PO3.N6", "PO3.N7", "PO3.N8"]);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
  });

  prova(`[${lingua}] banco_crm: al massimo 250 parole per scheda, nessuna sigla di fonte, nessun nome di terzi, nessuna parola vietata, fonti interne tracciate`, () => {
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
      assert.doesNotMatch(tutto, TERZI, `${nome}: nomi del progetto di terzi`);
      if (lingua === "it") assert.doesNotMatch(tutto, VIETATE_IT, `${nome}: parola vietata dal vocabolario`);
      for (const s of grezza.segmenti) s.narrazione.forEach((f, i) => {
        const v = grezza.fonti.filter((x) => x.segmento === s.id && x.campo === "narrazione" && x.indice === i);
        assert.equal(v.length, 1, `${nome}/${s.id}: narrazione[${i}] con ${v.length} voci di fonte`);
        assert.ok(f.it.includes(v[0].inizio), `${nome}/${s.id}: «${v[0].inizio}» non trovato`);
        assert.ok(v[0].tipo === "didattica" ? v[0].fonti.length === 0 : v[0].fonti.length > 0, `${nome}/${s.id}[${i}]: tipo e fonti incoerenti`);
      });
    }
  });

  prova(`[${lingua}] banco_crm: ogni pulsante citato nel «Fai» esiste fra i comandi del passo, nell'ordine in cui il «Fai» li nomina; i comandi fissi sono tutti spiegati; il «Fai» non regala il risultato`, () => {
    for (const { nome, L } of mie) {
      const sc = L.scenario;
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const st = s.stato_animazione;
        const visibili = etichetteVisibili(sc, st);
        for (const f of s.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${nome}/${s.id}: «${m[1]}» non è fra i comandi del passo`);
        assert.ok(!s.prova_tu.fai.some((f) => /(vedrai|you will see|compare |appears)/i.test(f)), `${nome}/${s.id}: il Fai anticipa il risultato`);
        const nominati = new Set(s.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1])));
        // i comandi «a scelta fra tanti» (una parte, un capitolo) possono essere indicati a parole; tutti gli altri col loro nome
        const aScelta = (c) => /^(apri_|cap_|dom_)/.test(c);
        const bottoni = st.comandi.filter((c) => !eScelta(st.formato, c));
        for (const c of bottoni.filter((x) => !aScelta(x))) assert.ok(nominati.has(sc.comandi[c].etichetta), `${nome}/${s.id}: il bottone «${sc.comandi[c].etichetta}» non è spiegato nel Fai`);
        const etichette = bottoni.map((c) => sc.comandi[c].etichetta);
        assert.deepEqual(etichette.filter((b) => nominati.has(b)), [...nominati].filter((x) => etichette.includes(x)), `${nome}/${s.id}: ordine dei bottoni diverso dal Fai`);
      }
    }
  });

  prova(`[${lingua}] banco_crm: ogni comando di ogni passo, anche ripetuto, dà testi completi e una scena che sta nei suoi spazi`, () => {
    for (const { nome, L } of mie) {
      const sc = L.scenario;
      for (const s of L.segmenti) {
        const st = s.stato_animazione;
        controllaPiano(sc, st, `${nome}/${s.id}/inizio`);
        assert.ok(riepilogo(sc, st).every((r) => r.etichetta && !SEGNAPOSTO.test(r.valore)), `${nome}/${s.id}: riepilogo`);
        const azioni = azioniDi(sc, st);
        for (const a of azioni) {
          let x = st;
          for (let k = 0; k < 4; k += 1) {
            const prima = JSON.stringify(x);
            const r = Array.isArray(a) ? scegli(sc, x, a[0], a[1]) : esegui(sc, x, a, st);
            assert.ok(r.esito && r.esito.testo && !SEGNAPOSTO.test(r.esito.testo), `${nome}/${s.id}/${a}: «${r.esito && r.esito.testo}»`);
            assert.ok(["ok", "avviso", "male"].includes(r.esito.classe));
            validaStato(sc, r.stato);
            controllaPiano(sc, r.stato, `${nome}/${s.id}/${a}#${k}`);
            assert.ok(riepilogo(sc, r.stato).every((q) => !SEGNAPOSTO.test(q.valore)));
            assert.equal(JSON.stringify(x), prima, "lo stato di partenza non cambia");
            x = r.stato;
          }
        }
        // tutte le azioni in fila, in ordine e alla rovescia, poi di nuovo: la scena regge qualunque ordine
        for (const ordine of [azioni, [...azioni].reverse(), [...azioni, ...azioni], [...azioni, ...[...azioni].reverse()]]) {
          let x = st;
          for (const a of ordine) { x = (Array.isArray(a) ? scegli(sc, x, a[0], a[1]) : esegui(sc, x, a, st)).stato; controllaPiano(sc, x, `${nome}/${s.id}/sequenza`); }
        }
        const r = esegui(sc, sequenza(sc, st, azioni).s, "ricomincia", st);
        assert.deepEqual(r.stato, st, `${nome}/${s.id}: ricomincia`);
        assert.equal(r.esito, null);
        assert.throws(() => esegui(sc, st, "comando_inesistente", st), /azione sconosciuta/);
      }
      assert.throws(() => validaStato(sc, { ...L.segmenti[0].stato_animazione, v: { a: 1 } }), /con chiavi/);
      assert.throws(() => validaStato(sc, { ...L.segmenti[0].stato_animazione, formato: "inesistente" }), /sconosciuto/);
    }
  });

  prova(`[${lingua}] banco_crm (PO3.N1): cinque parti, ognuna con le sue entità; il Cruscotto non ne ha e legge dalle altre quattro; Marco Ruggeri sta in tre parti`, () => {
    const sc = di("o3n1_mappa").scenario;
    const st = passo("o3n1_mappa", "riassunto");
    const P = sc.mappa.parti;
    assert.equal(P.length, 5);
    const senza = P.filter((p) => !p.entita.length);
    assert.deepEqual(senza.map((p) => p.id), ["cruscotto"]);
    assert.deepEqual(senza[0].legge, P.filter((p) => p.entita.length).map((p) => p.id), "il Cruscotto legge da tutte le parti che conservano entità");
    assert.equal(P.reduce((n, p) => n + p.entita.length, 0), 5);
    let { r, s } = sequenza(sc, st, ["apri_contatti"]);
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), [lingua === "it" ? "1 di 5" : "1 of 5", "2"]);
    for (const e of P[0].entita) assert.ok(scritte(sc, s).some((t) => t.includes(e.nome)), `l'entità ${e.nome} è nella scena`);
    assert.ok(!pianoScena(sc, s, kit).some((p) => p.g === "frecce"), "nessuna freccia per una parte che conserva i suoi dati");
    ({ r, s } = sequenza(sc, s, ["apri_cruscotto"]));
    assert.equal(r.esito.classe, "avviso");
    assert.equal(pianoScena(sc, s, kit).filter((p) => p.g === "frecce").length, 4 * 3, "una freccia (tre tratti) da ognuna delle quattro parti lette");
    assert.ok(scritte(sc, s).includes(sc.etichette.nessuna_entita));
    assert.equal(riepilogo(sc, s)[1].valore, "2", "il Cruscotto non aggiunge entità");
    ({ r, s } = sequenza(sc, s, ["segui"]));
    assert.equal(s.v.aperta, null);
    assert.deepEqual(sc.mappa.percorso.righe.map((x) => x.parte), ["contatti", "vendite", "attivita"]);
    assert.deepEqual(r.eventi.filter((e) => e.tipo === "entra").map((e) => e.g), ["percorso_0", "percorso_1", "percorso_2"], "le righe arrivano una alla volta");
    assert.equal(r.eventi.filter((e) => e.tipo === "pausa").length, 3, "con una pausa fra una riga e l'altra");
    assert.equal(sequenza(sc, s, ["apri_vendite"]).s.v.seguito, false);
  });

  prova(`[${lingua}] banco_crm (PO3.N2): la riga del documento si scopre solo a comando e solo dopo la scelta; una domanda non ha capitolo`, () => {
    const sc = di("o3n2_documento").scenario;
    const D = sc.documento;
    assert.deepEqual(D.domande.map((q) => q.capitolo), ["c3", "c2", "nessuno"]);
    assert.equal(D.capitoli.filter((c) => !c.fuori).length, 4);
    const st = passo("o3n2_documento", "scritto");
    assert.equal(st.v.domanda, "q1");
    let r = esegui(sc, st, "mostra", st);
    assert.equal(r.esito.classe, "avviso", "senza scelta la riga resta coperta");
    assert.deepEqual(r.stato.v.rivelate, []);
    assert.ok(!scritte(sc, st).some((t) => t === kit.aCapoPx(D.domande[0].riga, 14, 9999).join(" ")), "prima della rivelazione la scena non mostra la riga");
    let { s } = sequenza(sc, st, ["cap_c2", "mostra"]);
    assert.deepEqual([s.v.rivelate, s.v.giuste], [["q1"], []]);
    assert.equal(sequenza(sc, st, ["cap_c2", "mostra"]).r.esito.classe, "male");
    assert.equal(sequenza(sc, st, ["cap_c3", "mostra"]).r.esito.classe, "ok");
    assert.equal(esegui(sc, s, "cap_c3", st).stato.v.scelta, "c2", "dopo la rivelazione la scelta non si cambia");
    assert.ok(pianoScena(sc, s, kit).some((p) => p.g === "riga" && p.t === "x" && p.righe.join(" ").includes(D.domande[0].riga.slice(0, 20))), "dopo la rivelazione la riga è nella scena");
    // la domanda senza capitolo: giusto solo «In nessun capitolo»
    const st3 = passo("o3n2_documento", "non_scritto");
    assert.equal(sequenza(sc, st3, ["cap_nessuno", "mostra"]).r.esito.classe, "ok");
    assert.equal(sequenza(sc, st3, ["cap_c4", "mostra"]).r.esito.classe, "male");
    // riassunto: senza domanda scelta i capitoli non rispondono; le tre domande si possono vedere tutte
    const sr = passo("o3n2_documento", "riassunto");
    assert.equal(esegui(sc, sr, "cap_c1", sr).esito.classe, "avviso");
    ({ s } = sequenza(sc, sr, ["dom_q1", "cap_c3", "mostra", "dom_q2", "cap_c2", "mostra", "dom_q3", "cap_c1", "mostra"]));
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), [lingua === "it" ? "3 di 3" : "3 of 3", "2"]);
    assert.throws(() => esegui(sc, st, "dom_q2", st), /non è in questo passo/);
  });

  prova(`[${lingua}] banco_crm (PO3.N3): il controllo è calcolato dalle regole dello schema: campo mancante, campo scritto male, lead giusto`, () => {
    const sc = di("o3n3_schema").scenario;
    const D = sc.schema;
    const st = passo("o3n3_schema", "riassunto");
    assert.equal(D.righe.length, 8);
    assert.deepEqual(D.regole.obbligatori, ["nome", "email", "azienda"]);
    for (const c of D.regole.obbligatori) assert.ok(D.righe.find((r) => r.id === "required").testo.includes(`"${c}"`), `la riga required nomina ${c}`);
    assert.equal(violazione(sc, st.v), null, "il lead di partenza è valido");
    assert.deepEqual(violazione(sc, { ...st.v, modifiche: ["togli_email"] }), { tipo: "obbligatorio", campo: "email", riga: "required" });
    assert.deepEqual(violazione(sc, { ...st.v, modifiche: ["email_sbagliata"] }), { tipo: "formato", campo: "email", riga: "email" });
    assert.deepEqual(violazione(sc, { ...st.v, modifiche: ["note"] }), { tipo: "in_piu", campo: "note", riga: "additional" });
    assert.deepEqual(violazione(sc, { ...st.v, modifiche: ["note", "togli_email"] }).tipo, "obbligatorio", "prima i campi obbligatori, poi il resto");
    assert.equal(campiLead(sc, { modifiche: ["togli_email"] }).find((c) => c.campo === "email").stato, "tolto");
    assert.equal(messaggio(sc, violazione(sc, { ...st.v, modifiche: ["togli_email"] })).testo, "must have required property 'email'");
    // spiegazione riga per riga: una riga per pressione, poi si ricomincia
    let x = st;
    for (let k = 0; k < D.righe.length; k += 1) {
      const r = esegui(sc, x, "riga_dopo", st);
      assert.equal(r.stato.v.riga, k);
      assert.ok(r.esito.testo.includes(D.righe[k].spiega), `la finestra 4 spiega la riga ${k + 1}`);
      assert.ok(scritte(sc, r.stato).some((t) => t === kit.aCapoPx(D.righe[k].spiega, 14, 9999).join(" ")), `la spiegazione della riga ${k + 1} è anche nella scena, accanto allo schema`);
      x = r.stato;
    }
    assert.equal(esegui(sc, x, "riga_dopo", st).stato.v.riga, -1);
    for (const r of D.righe) assert.ok(r.spiega.length > 20, "ogni riga ha la sua spiegazione");
    // togli l'email e controlla: respinto, riga «required» rossa, messaggio con la traduzione
    let { r, s } = sequenza(sc, st, ["mod_togli_email", "controlla"]);
    assert.equal(r.esito.classe, "male");
    assert.ok(r.esito.testo.includes("must have required property 'email'") && r.esito.testo.includes(D.messaggi.obbligatorio.traduzione.replace("{campo}", "email")), "messaggio inglese con la traduzione accanto");
    assert.ok(pianoScena(sc, s, kit).some((p) => p.g === "riga_colpa" && p.t === "x" && p.righe.join(" ").includes("required")), "la riga colpevole è evidenziata");
    ({ r, s } = sequenza(sc, s, ["mod_email_sbagliata"]));
    assert.deepEqual(s.v.modifiche, ["email_sbagliata"], "due modifiche sullo stesso campo non convivono");
    assert.equal(s.v.controllato, false, "dopo una modifica il controllo vecchio sparisce");
    ({ r, s } = sequenza(sc, s, ["controlla"]));
    assert.equal(r.esito.classe, "male");
    assert.ok(pianoScena(sc, s, kit).some((p) => p.g === "riga_colpa" && p.t === "x" && p.righe.join(" ").includes("format")));
    ({ r, s } = sequenza(sc, s, ["ripristina", "controlla"]));
    assert.equal(r.esito.classe, "ok");
    assert.ok(!pianoScena(sc, s, kit).some((p) => p.g === "riga_colpa"));
    assert.deepEqual(riepilogo(sc, s).map((q) => q.valore), ["3", sc.etichette.valido]);
  });

  prova(`[${lingua}] banco_crm (PO3.N4): 201 al lead giusto, 400 al campo in più; la pagina ferma il lead senza codice, il server lo respinge anche quando la pagina è saltata`, () => {
    const sc = di("o3n4_risposta").scenario;
    const D = sc.schema;
    assert.deepEqual(Object.keys(D.codici.elenco).sort(), ["201", "400", "403"]);
    let st = passo("o3n4_risposta", "codice");
    let { r, s } = sequenza(sc, st, ["manda"]);
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual([s.v.invio, s.v.salvato], [{ fermato: null, codice: "201" }, true]);
    assert.ok(r.esito.testo.includes("201 Created"));
    st = passo("o3n4_risposta", "respinto");
    ({ r, s } = sequenza(sc, st, ["mod_note", "manda"]));
    assert.equal(r.esito.classe, "male");
    assert.deepEqual([s.v.invio, s.v.salvato], [{ fermato: "server", codice: "400" }, false]);
    assert.ok(r.esito.testo.includes("400 Bad Request") && r.esito.testo.includes("note"));
    assert.ok(scritte(sc, s).includes(D.codici.elenco["400"].testo), "il codice è nella scena");
    assert.ok(scritte(sc, s).some((t) => t === kit.aCapoPx(D.codici.elenco["400"].traduzione, 14, 9999).join(" ")), "con accanto che cosa vuol dire");
    st = passo("o3n4_risposta", "server");
    assert.equal(esegui(sc, st, "manda", st).esito.classe, "avviso", "prima si sceglie la strada");
    ({ r, s } = sequenza(sc, st, ["mod_note", ["strada", "pagina"], "manda"]));
    assert.deepEqual([s.v.invio, s.v.salvato], [{ fermato: "pagina", codice: null }, false], "la pagina ferma il lead: nessun codice");
    assert.equal(riepilogo(sc, s).find((q) => q.id === "codice").valore, sc.etichette.non_ancora);
    ({ r, s } = sequenza(sc, s, [["strada", "programma"]]));
    assert.equal(s.v.invio, null, "cambiando strada la risposta vecchia sparisce");
    ({ r, s } = sequenza(sc, s, ["manda"]));
    assert.deepEqual(s.v.invio, { fermato: "server", codice: "400" }, "saltata la pagina, il server respinge lo stesso");
    // il lead giusto passa da tutte e due le strade
    for (const strada of ["pagina", "programma"]) assert.equal(sequenza(sc, st, [["strada", strada], "manda"]).s.v.invio.codice, "201", strada);
    // un lead già salvato resta salvato anche se poi ne mando uno sbagliato
    ({ s } = sequenza(sc, st, [["strada", "programma"], "manda", "mod_note", "manda"]));
    assert.deepEqual([s.v.salvato, s.v.invio.codice], [true, "400"]);
  });

  prova(`[${lingua}] banco_crm (PO3.N5): lo storico delle azioni porta il nome dell'utente con cui l'agente è entrato; le azioni in più sono calcolate`, () => {
    const sc = di("o3n5_utente").scenario;
    const D = sc.ingressi;
    const st = passo("o3n5_utente", "riassunto");
    assert.equal(D.compito.length, 3);
    assert.deepEqual(D.utenti.map((u) => [u.id, u.persona, u.giudizio]), [["laura", true, "male"], ["tutto", false, "avviso"], ["suo", false, "ok"]]);
    assert.equal(D.utenti[2].azioni_possibili, D.compito.length, "l'utente dell'agente può fare solo le azioni del compito");
    assert.ok(D.utenti[1].azioni_possibili > D.utenti[0].azioni_possibili && D.utenti[0].azioni_possibili > D.compito.length);
    assert.equal(esegui(sc, st, "esegui", st).esito.classe, "avviso", "senza utente l'agente non entra");
    let { r, s } = sequenza(sc, st, ["entra_laura", "esegui"]);
    assert.equal(r.esito.classe, "male");
    assert.deepEqual(s.v.storico.map((x) => x.utente), ["laura", "laura", "laura"]);
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["Laura Donati", "3", "3", String(D.utenti[0].azioni_possibili - 3)]);
    assert.equal(r.eventi.filter((e) => e.tipo === "pausa").length, 3, "le righe dello storico arrivano una alla volta");
    ({ r, s } = sequenza(sc, s, ["entra_tutto", "esegui"]));
    assert.equal(r.esito.classe, "avviso");
    assert.ok(r.esito.testo.includes(String(D.utenti[1].azioni_possibili - 3)), "le azioni in più sono nel testo");
    ({ r, s } = sequenza(sc, s, ["entra_suo", "esegui"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), [D.utenti[2].a_nome, "9", "3", "0"], "le righe di Laura Donati restano: lo storico non si cancella");
    // nello storico della scena le ultime righe portano il nome dell'utente dell'agente
    const nomi = pianoScena(sc, s, kit).filter((p) => /^storico_/.test(p.g || "") && p.peso >= 700).map((p) => p.righe.join(" "));
    assert.deepEqual(nomi.slice(-3), Array(3).fill(D.utenti[2].a_nome));
    // tante esecuzioni: la scena mostra solo le ultime righe e regge
    let x = s;
    for (let k = 0; k < 6; k += 1) x = esegui(sc, x, "esegui", st).stato;
    assert.equal(x.v.storico.length, 27);
  });

  prova(`[${lingua}] banco_crm (PO3.N6): otto permessi, tre usati; con contact:delete concesso il contatto sparisce, tolti i non usati il CRM risponde 403`, () => {
    const sc = di("o3n6_permessi").scenario;
    const D = sc.permessi;
    const st = passo("o3n6_permessi", "riassunto");
    assert.equal(D.permessi.length, 8);
    assert.deepEqual(permessiUsati(sc), ["contact:read", "timeline:read", "activity:create"]);
    for (const p of D.permessi) { assert.match(p.id, /^[a-z]+:[a-z]+$/, "forma cosa:azione"); assert.ok(p.traduzione.length > 5, `${p.id} ha la traduzione`); }
    assert.ok(!permessiUsati(sc).includes(D.errore.permesso));
    assert.equal(statoPermesso(sc, st.v, "contact:read"), "concesso");
    let { r, s } = sequenza(sc, st, ["esegui"]);
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["8", "3", "5", "2"]);
    assert.deepEqual(D.permessi.map((p) => statoPermesso(sc, s.v, p.id)).filter((x) => x === "mai_usato").length, 5);
    ({ r, s } = sequenza(sc, s, ["sbaglia"]));
    assert.equal(r.esito.classe, "male");
    assert.deepEqual([s.v.cancellato, s.v.ultimo], [true, "cancellato"]);
    assert.equal(riepilogo(sc, s).at(-1).valore, "1", "un contatto in meno");
    assert.equal(esegui(sc, s, "sbaglia", st).esito.classe, "avviso");
    ({ r, s } = sequenza(sc, st, ["togli"]));
    assert.deepEqual(s.v.concessi, ["contact:read", "timeline:read", "activity:create"]);
    assert.equal(esegui(sc, s, "togli", st).esito.classe, "avviso", "già tolti");
    ({ r, s } = sequenza(sc, s, ["sbaglia"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual([s.v.cancellato, s.v.ultimo], [false, "vietato"]);
    assert.ok(r.esito.testo.includes("403 Forbidden"));
    assert.ok(scritte(sc, s).includes("403 Forbidden") && scritte(sc, s).some((t) => t === kit.aCapoPx(D.codici.elenco["403"].traduzione, 14, 9999).join(" ")), "403 nella scena con accanto che cosa vuol dire");
    assert.equal(sequenza(sc, s, ["esegui"]).r.esito.classe, "ok", "con i soli tre permessi il compito riesce ancora");
    // se manca un permesso del compito, il compito si ferma con 403 (calcolato, non scritto)
    const monco = { ...st, v: { ...st.v, concessi: ["contact:read"] } };
    r = esegui(sc, monco, "esegui", st);
    assert.equal(r.esito.classe, "male");
    assert.equal(r.stato.v.ultimo, "compito_vietato");
    controllaPiano(sc, r.stato, "permessi/compito_vietato");
  });

  prova(`[${lingua}] banco_crm (PO3.N7): una consegna, una email; risposta persa, due consegne e due email; con gli id ricordati, due consegne e una email`, () => {
    const sc = di("o3n7_avvisi").scenario;
    const st = passo("o3n7_avvisi", "riassunto");
    assert.deepEqual(corsaAvvisi({ fatto: false, perdi: true, ricorda: true }), { consegne: 0, email: 0, scartati: 0, righe: [] });
    assert.deepEqual([false, true].flatMap((perdi) => [false, true].map((ricorda) => { const c = corsaAvvisi({ fatto: true, perdi, ricorda }); return [c.consegne, c.email, c.scartati]; })), [[1, 1, 0], [1, 1, 0], [2, 2, 0], [2, 1, 1]]);
    assert.equal(esegui(sc, st, "riga_dopo", st).esito.classe, "avviso", "senza evento non c'è niente da spiegare");
    let { r, s } = sequenza(sc, st, ["sposta"]);
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["1", "1", "0"]);
    for (const riga of sc.avvisi.evento.righe) assert.ok(riga.sotto.length > 5 && riga.spiega.length > 20, "ogni riga dell'evento è spiegata");
    assert.ok(sc.avvisi.evento.righe[0].testo.includes(sc.avvisi.evento.id));
    ({ r, s } = sequenza(sc, s, ["riga_dopo"]));
    assert.ok(r.esito.testo.includes(sc.avvisi.evento.righe[0].spiega));
    ({ r, s } = sequenza(sc, s, ["perdi"]));
    assert.equal(s.v.fatto, false, "cambiata l'impostazione, la prova va rifatta");
    ({ r, s } = sequenza(sc, s, ["sposta"]));
    assert.equal(r.esito.classe, "male");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["2", "2", "0"]);
    assert.equal(r.eventi.filter((e) => e.tipo === "pausa").length, 1 + 6, "ogni riga del racconto arriva dopo una pausa");
    ({ r, s } = sequenza(sc, s, ["ricorda", "sposta"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(riepilogo(sc, s).map((x) => x.valore), ["2", "1", "1"]);
    assert.ok(scritte(sc, s).some((t) => t.includes(sc.avvisi.evento.id) && /già visto|already seen/.test(t)), "la riga del doppione riconosciuto è nella scena");
    // il passo 3 parte con la risposta che si perde: basta ricordare gli id
    ({ r, s } = sequenza(sc, passo("o3n7_avvisi", "doppione"), ["sposta"]));
    assert.equal(riepilogo(sc, s)[1].valore, "2");
    ({ r, s } = sequenza(sc, passo("o3n7_avvisi", "doppione"), ["ricorda", "sposta"]));
    assert.equal(riepilogo(sc, s)[1].valore, "1");
  });

  prova(`[${lingua}] PO3.N8 (formato «casi» di banco_repo): sei casi, sei posti, una spiegazione per ogni scelta; quella sbagliata non nomina il posto giusto`, () => {
    const L = di(LEZIONE_CASI);
    const D = L.scenario.casi;
    assert.equal(D.luoghi.length, 6);
    assert.equal(D.elenco.length, 6);
    assert.deepEqual(D.elenco.map((c) => c.giusto).sort(), D.luoghi.map((l) => l.id).sort(), "ogni posto è la risposta giusta di un caso");
    for (const c of D.elenco) {
      assert.deepEqual(Object.keys(c.spiega).sort(), D.luoghi.map((l) => l.id).sort(), `${c.id}: una spiegazione per ogni posto`);
      for (const [luogo, testo] of Object.entries(c.spiega)) {
        assert.ok(testo.length > 20 && !SEGNAPOSTO.test(testo), `${c.id}/${luogo}`);
        if (luogo === c.giusto) continue;
        const giusto = D.luoghi.find((l) => l.id === c.giusto).etichetta;
        assert.ok(!testo.toLowerCase().includes(giusto.toLowerCase()), `${c.id}/${luogo}: la spiegazione di una scelta sbagliata nomina il posto giusto («${giusto}»)`);
      }
    }
    const usati = L.segmenti.filter((s) => s.id !== "riassunto").flatMap((s) => s.stato_animazione.v.casi);
    assert.deepEqual(usati, D.elenco.map((c) => c.id), "i tre passi coprono i sei casi, due per passo");
    for (const s of L.segmenti) for (const c of s.stato_animazione.comandi) assert.ok(L.scenario.comandi[c] && L.scenario.comandi[c].etichetta, `comando ${c}`);
    for (const k of ["titolo_comandi", "titolo_destra", "attesa", "titolo_riepilogo", "ricomincia", "titolo_scena_casi", "descrizione_scena", "caso_n", "k_di_n", "rie_caso", "rie_giusti"]) assert.ok(L.scenario.etichette[k], `etichetta ${k}`);
    for (const k of ["giusto", "sbagliato", "esito_luogo", "esito_prima_luogo", "esito_gia_controllato", "esito_caso"]) assert.ok(L.scenario.testi[k], `testo ${k}`);
    assert.ok("casi" in L.scenario.note && Number.isFinite(L.scenario.tempi.pausa_rivelazione_ms));
  });
}
