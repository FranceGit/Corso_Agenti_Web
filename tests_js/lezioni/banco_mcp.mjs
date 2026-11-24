// Prove delle 8 lezioni del nucleo di O4 «MCP in pratica» (PO4.N1…PO4.N8, componente banco_mcp): dati delle lezioni,
// regole di ogni scena (che cosa cambia dopo ogni comando), testi senza segnaposto, geometria del piano della scena
// (ogni scritta dentro il suo riquadro, in ogni passo e dopo ogni comando), punti di viaggio della richiesta. IT ed EN.
import { esegui, scegli, validaStato, riepilogo, pianoScena, misura, eScelta, opzioniScelta, righeFile, serverCollegato, dentro, strumentiVisibili, esitoRichiesta, fileEsistenti, difesaCheFerma, tempoDiFermo, tempiScenario, aCapoMono, riempi, FORMATI } from "../../webapp/animazioni/banco_mcp.js";

const LEZIONI = ["o4n1_presa", "o4n2_file", "o4n3_tre_server", "o4n4_recinto", "o4n5_sola_lettura", "o4n6_memoria", "o4n7_pagina", "o4n8_prova"];
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|\bnull\b|\[object/;
const SOPRA_LA_BASE = 0.8; // quota del corpo occupata sopra la linea di base dalle lettere alte (stima prudente)
const SOTTO_LA_BASE = 0.2; // quota del corpo occupata sotto la linea di base dalle lettere con la coda (g, p, q)
const SOVRAPPOSIZIONE_MINIMA = 1; // unità di viewBox sotto cui due riquadri di testo si considerano solo accostati
const TOLLERANZA = 6; // unità di viewBox: la stima delle larghezze è prudente, i riquadri hanno 8-12 unità di margine

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_mcp: le prove richiedono il kit");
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
      if (p.t === "c") { assert.ok(p.cx - p.r >= 0 && p.cy - p.r >= 0 && p.cx + p.r <= VB.w && p.cy + p.r <= VB.h, `${dove}: cerchio fuori dal viewBox`); continue; }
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
    // LOTTO 1 (difetto visto su Chrome vero, in inglese: il titolo di una carta andato a capo si scriveva sopra la prima
    // riga del contenuto): due scritte del piano non si sovrappongono mai (stessa regola della prova di banco_repo).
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
    for (const [nome, a] of Object.entries(P.ancore)) assert.ok(a.x >= 8 && a.x <= VB.w - 8 && a.y >= 8 && a.y <= VB.h - 8, `${dove}: ancora «${nome}» fuori dalla scena`);
    return P;
  };
  /** Ogni viaggio del pallino passa per punti che il piano dello stato d'arrivo dichiara, e il pallino è disegnato. */
  const controllaEventi = (sc, r, dove) => {
    const P = pianoScena(sc, r.stato, kit);
    for (const ev of r.eventi) {
      assert.ok(["entra", "pulsa", "scuoti", "viaggia"].includes(ev.tipo), `${dove}: evento «${ev.tipo}»`);
      if (ev.tipo !== "viaggia") continue;
      assert.ok(ev.percorso.length >= 2, `${dove}: viaggio senza tratti`);
      for (const nome of ev.percorso) assert.ok(P.ancore[nome], `${dove}: il viaggio passa per «${nome}», che la scena non dichiara`);
      assert.ok(P.some((p) => p.g === "richiesta"), `${dove}: viaggio senza pallino disegnato`);
      const fine = P.ancore[ev.percorso.at(-1)], pallino = P.find((p) => p.g === "richiesta" && p.t === "c");
      assert.ok(pallino.cx === fine.x && pallino.cy === fine.y, `${dove}: il pallino non è disegnato nel punto d'arrivo`);
    }
  };
  /** Tutte le scritte che lo studente vede nella finestra 3 in un passo: bottoni, titoli e opzioni delle scelte, «Ricomincia». */
  const etichetteVisibili = (sc, st) => {
    const out = new Set();
    for (const c of st.comandi) {
      if (eScelta(st.formato, c)) { const o = opzioniScelta(sc, st, c); out.add(o.titolo); for (const x of o.opzioni) out.add(x.etichetta); } else out.add(sc.comandi[c].etichetta);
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

  prova(`[${lingua}] banco_mcp: 8 lezioni del nucleo, 3 passi più il riassunto di 3 frasi, Prova tu in tre parti, stati validi, passi con gli id del progetto`, () => {
    const pillole = new Set(), formati = new Set();
    const PASSI = { o4n1_presa: "senza,collega,ruoli", o4n2_file: "voce,tre_campi,effetto", o4n3_tre_server: "tre,richieste,nessuno", o4n4_recinto: "largo,stretto,nel_file", o4n5_sola_lettura: "due_colonne,opzione,non_basta_chiedere", o4n6_memoria: "ricorda,dove,cancella", o4n7_pagina: "pagina,tre_difese,una_alla_volta", o4n8_prova: "casi,riepilogo,guidato" };
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_mcp", nome);
      pillole.add(L.pillola);
      const segs = L.segmenti;
      assert.equal(segs.map((s) => s.id).join(), `${PASSI[nome]},riassunto`, `${nome}: id dei passi (servono al pacchetto delle domande)`);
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
      assert.equal(segs.at(-1).narrazione.length, 3, `${nome}: riassunto`);
      assert.ok(segs.some((s) => s.narrazione.some((f) => /^• /.test(f))), `${nome}: nessun elenco puntato`);
      tempiScenario(L.scenario);
    }
    assert.deepEqual([...pillole].sort(), ["PO4.N1", "PO4.N2", "PO4.N3", "PO4.N4", "PO4.N5", "PO4.N6", "PO4.N7", "PO4.N8"]);
    assert.deepEqual([...formati].sort(), [...FORMATI].sort(), "ogni formato della scena è usato da una scheda");
  });

  prova(`[${lingua}] banco_mcp: al massimo 250 parole per scheda, nessuna sigla di fonte, nessun esercizio numerato, parole escluse dal nucleo di O4`, () => {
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
      const visibile = JSON.stringify({ ...L, fonti: undefined });
      assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(testi.join(" ")), `${nome}: sigla nel testo`);
      assert.doesNotMatch(testi.join(" "), lingua === "it" ? /\besercizio \d/i : /\bexercise \d/i, `${nome}: cita un esercizio numerato`);
      // progetto §2.0 e §6.5: una parola sola («assistente»), niente metafore senza legenda, niente parole di altri anelli
      if (lingua === "it") assert.doesNotMatch(visibile, /\bagent[ei]\b|gettone|\bperl[ae]\b|\bcancello\b|secondo giro|\bcatena\b|\bradic[ei]\b|\bpacchett[oi]\b|\bpermess[oi]\b|\bschem[ai]\b|\bversion[ei]\b|\btoken\b|\bentit|\bdisco\b|\buscit[ae]\b/i, `${nome}: parola esclusa dal nucleo di O4`);
      else assert.doesNotMatch(visibile, /\bagents?\b/i, `${nome}: «agent» al posto di «assistant»`);
      // tracciatura interna: ogni frase della narrazione ha la sua voce, i fatti hanno una fonte
      for (const s of grezza.segmenti) s.narrazione.forEach((f, i) => {
        const v = grezza.fonti.filter((x) => x.segmento === s.id && x.campo === "narrazione" && x.indice === i);
        assert.equal(v.length, 1, `${nome}/${s.id}: narrazione[${i}] con ${v.length} voci di fonte`);
        assert.ok(f.it.includes(v[0].inizio), `${nome}/${s.id}: «${v[0].inizio}» non trovato`);
        assert.ok(v[0].tipo === "didattica" ? v[0].fonti.length === 0 : v[0].fonti.length > 0, `${nome}/${s.id}[${i}]: tipo e fonti incoerenti`);
      });
    }
  });

  prova(`[${lingua}] banco_mcp: ogni scritta fra «» del «Fai» esiste nella finestra 3 del passo; i bottoni sono nell'ordine in cui il «Fai» li nomina; il «Fai» non regala il risultato`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const st = s.stato_animazione;
        const visibili = etichetteVisibili(sc, st);
        for (const f of s.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${nome}/${s.id}: «${m[1]}» non è nella finestra 3 del passo`);
        assert.ok(!s.prova_tu.fai.some((f) => /(vedrai|you will see|compare |appears)/i.test(f)), `${nome}/${s.id}: il Fai anticipa il risultato`);
        const nominati = new Set(s.prova_tu.fai.flatMap((f) => [...f.matchAll(/«([^»]+)»/g)].map((m) => m[1])));
        const bottoni = st.comandi.filter((c) => !eScelta(st.formato, c)).map((c) => sc.comandi[c].etichetta);
        // nessun bottone «muto»: ogni bottone del passo è nominato nel Fai (nei casi le cinque righe sono scelte equivalenti: ne basta una d'esempio)
        if (st.formato !== "casi") for (const b of bottoni) assert.ok(nominati.has(b), `${nome}/${s.id}: il bottone «${b}» non è spiegato nel Fai`);
        // ogni scelta del passo è nominata col suo titolo o con una sua opzione
        for (const c of st.comandi.filter((x) => eScelta(st.formato, x))) {
          const o = opzioniScelta(sc, st, c);
          if (st.formato !== "pagina") assert.ok(nominati.has(o.titolo) || o.opzioni.some((x) => nominati.has(x.etichetta)), `${nome}/${s.id}: la scelta «${o.titolo}» non è spiegata nel Fai`);
        }
        const ordineFai = [...nominati].filter((x) => bottoni.includes(x));
        assert.deepEqual(bottoni.filter((b) => nominati.has(b)), ordineFai, `${nome}/${s.id}: ordine dei bottoni diverso dal Fai`);
      }
    }
  });

  prova(`[${lingua}] banco_mcp: ogni comando di ogni passo, anche ripetuto e in qualunque ordine, dà testi completi, una scena che sta nei riquadri e viaggi fra punti dichiarati`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti) {
        const st = s.stato_animazione;
        controllaPiano(sc, st, `${nome}/${s.id}/inizio`);
        assert.ok(riepilogo(sc, st).every((r) => r.etichetta && !SEGNAPOSTO.test(r.valore)), `${nome}/${s.id}: riepilogo`);
        assert.ok(sc.note[st.formato] === null || sc.note[st.formato].length > 20, `${nome}: nota`);
        const azioni = azioniDi(sc, st);
        const fai = (x, a) => (Array.isArray(a) ? scegli(sc, x, a[0], a[1]) : esegui(sc, x, a, st));
        for (const a of azioni) {
          let x = st;
          for (let k = 0; k < 6; k += 1) {
            const prima = JSON.stringify(x);
            const r = fai(x, a);
            assert.ok(r.esito && r.esito.testo && !SEGNAPOSTO.test(r.esito.testo), `${nome}/${s.id}/${a}: «${r.esito && r.esito.testo}»`);
            assert.ok(["ok", "avviso", "male"].includes(r.esito.classe));
            validaStato(sc, r.stato);
            controllaPiano(sc, r.stato, `${nome}/${s.id}/${a}#${k}`);
            controllaEventi(sc, r, `${nome}/${s.id}/${a}#${k}`);
            assert.ok(riepilogo(sc, r.stato).every((q) => q.etichetta && !SEGNAPOSTO.test(q.valore)), `${nome}/${s.id}/${a}: riepilogo`);
            assert.equal(JSON.stringify(x), prima, "lo stato di partenza non cambia");
            x = r.stato;
          }
        }
        // tutte le azioni in fila, in ordine e alla rovescia, poi di nuovo, e a coppie: la scena regge qualunque ordine
        const coppie = azioni.flatMap((a) => azioni.map((b) => [a, b, a]));
        for (const ordine of [azioni, [...azioni].reverse(), [...azioni, ...azioni], ...coppie]) {
          let x = st;
          for (const a of ordine) { const r = fai(x, a); x = r.stato; controllaPiano(sc, x, `${nome}/${s.id}/sequenza`); controllaEventi(sc, r, `${nome}/${s.id}/sequenza`); }
        }
        const r = esegui(sc, sequenza(sc, st, azioni).s, "ricomincia", st);
        assert.deepEqual(r.stato, st, `${nome}/${s.id}: ricomincia`);
        assert.equal(r.esito, null);
        assert.throws(() => esegui(sc, st, "comando_inesistente", st), /azione sconosciuta/);
      }
    }
  });

  prova(`[${lingua}] banco_mcp (PO4.N1): senza server la richiesta si ferma all'assistente; collegato il server dei file arriva la risposta con le righe del listino`, () => {
    const sc = di("o4n1_presa").scenario;
    const st = passo("o4n1_presa", "riassunto");
    let r = esegui(sc, st, "chiedi", st);
    assert.equal(r.esito.classe, "male");
    assert.equal(r.stato.v.tappa, 1);
    assert.deepEqual(r.eventi[0].percorso, ["partenza", "assistente"], "il pallino si ferma all'assistente");
    let testi = pianoScena(sc, r.stato, kit).filter((p) => p.t === "x").map((p) => p.righe.join(" "));
    assert.ok(!testi.some((t) => t === sc.presa.listino[0]), "senza server il listino non compare");
    let { s } = sequenza(sc, r.stato, ["collega"]);
    assert.equal(s.v.tappa, 0, "dopo il collegamento la richiesta va rifatta");
    assert.equal(esegui(sc, s, "collega", st).esito.classe, "avviso");
    assert.ok(pianoScena(sc, s, kit).some((p) => p.g === "cavo"), "compare il cavo");
    r = esegui(sc, s, "chiedi", st);
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(r.eventi[0].percorso, ["partenza", "assistente", "server_file", "assistente"], "andata fino al server e ritorno");
    testi = pianoScena(sc, r.stato, kit).filter((p) => p.t === "x" && p.mono).map((p) => p.righe.join(" "));
    assert.equal(testi.length, sc.presa.listino.length, "le righe del listino sono nella risposta");
    assert.deepEqual(riepilogo(sc, r.stato).map((x) => x.valore), [riempi(sc.etichette.k_di_n, { k: 1, n: 3 }), sc.etichette.si]);
    // i nomi «client MCP» e «server MCP» compaiono solo a comando
    const senza = pianoScena(sc, r.stato, kit).filter((p) => p.t === "x").map((p) => p.righe.join(" "));
    assert.ok(!senza.includes(sc.etichette.nome_client));
    const con = pianoScena(sc, esegui(sc, r.stato, "nomi", st).stato, kit).filter((p) => p.t === "x").map((p) => p.righe.join(" "));
    assert.ok(con.includes(sc.etichette.nome_client) && con.includes(sc.etichette.nome_server));
    assert.match(sc.etichette.nome_client, /client/i);
  });

  prova(`[${lingua}] banco_mcp (PO4.N2): il file si legge una riga alla volta; il client collega il server solo se parte con la voce nel file`, () => {
    const sc = di("o4n2_file").scenario;
    const D = sc.file;
    const st = passo("o4n2_file", "riassunto");
    // il file mostrato è JSON vero, con la voce e senza
    for (const righe of [D.righe, D.righe_senza_voce]) JSON.parse(righe.map((r) => r.testo).join("\n"));
    const voce = JSON.parse(D.righe.map((r) => r.testo).join("\n")).mcpServers.filesystem;
    assert.deepEqual(Object.keys(voce), ["command", "args", "env"]);
    assert.deepEqual(voce, { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem", "/home/ada/crm/lavoro"], env: {} });
    const spiegate = D.righe.filter((r) => r.spiega);
    assert.equal(spiegate.length, 7);
    let s = st;
    const viste = [];
    for (let i = 0; i < spiegate.length; i += 1) { const r = esegui(sc, s, "riga_dopo", st); s = r.stato; viste.push(D.righe[s.v.riga].testo); assert.ok(r.esito.testo.includes(D.righe[s.v.riga].spiega)); }
    assert.deepEqual(viste, spiegate.map((r) => r.testo), "una riga per pressione, nell'ordine del file");
    let r = esegui(sc, s, "riga_dopo", st);
    assert.equal(r.stato.v.riga, -1, "dopo l'ultima riga si torna all'inizio");
    assert.equal(r.esito.classe, "avviso");
    // la spiegazione della riga accesa è nella scena
    const P = pianoScena(sc, esegui(sc, st, "riga_dopo", st).stato, kit);
    assert.ok(P.some((p) => p.t === "x" && p.righe.join(" ") === kit.aCapoPx(spiegate[0].spiega, 14, 9999, { grassetto: true }).join(" ")));
    assert.ok(!serverCollegato(st.v));
    ({ r, s } = sequenza(sc, st, ["avvia"]));
    assert.ok(serverCollegato(s.v) && r.esito.classe === "ok");
    ({ r, s } = sequenza(sc, s, ["togli"]));
    assert.ok(!serverCollegato(s.v) && !s.v.avviato, "tolta la voce il client va riavviato");
    assert.equal(righeFile(sc, s.v).length, D.righe_senza_voce.length);
    assert.equal(esegui(sc, s, "riga_dopo", st).esito.classe, "avviso");
    assert.equal(esegui(sc, s, "togli", st).esito.classe, "avviso");
    ({ r, s } = sequenza(sc, s, ["avvia"]));
    assert.ok(s.v.avviato && !serverCollegato(s.v) && r.esito.classe === "male", "senza la voce il server non parte");
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, riga: 0 } }), /non ha una spiegazione/);
  });

  prova(`[${lingua}] banco_mcp (PO4.N3): ogni richiesta fa tre tempi, uno per pressione, e arriva al server che offre lo strumento; la mail non arriva a nessuno`, () => {
    const sc = di("o4n3_tre_server").scenario;
    const D = sc.tre_server;
    const st = passo("o4n3_tre_server", "riassunto");
    assert.deepEqual(D.server.map((x) => [x.id, x.n_strumenti]), [["filesystem", 15], ["fetch", 1], ["memory", 9]]);
    assert.equal(esegui(sc, st, "passo_dopo", st).esito.classe, "avviso", "senza richiesta non c'è un passo da fare");
    for (const [req, server] of [["listino", "filesystem"], ["pagina", "fetch"], ["ricorda", "memory"]]) {
      let { r, s } = sequenza(sc, st, [`req_${req}`]);
      assert.equal(s.v.tappa, 1);
      assert.deepEqual(r.eventi[0].percorso, ["partenza", "client"]);
      ({ r, s } = sequenza(sc, s, ["passo_dopo"]));
      assert.equal(s.v.tappa, 2);
      assert.deepEqual(r.eventi[0].percorso, ["client", `server_${server}`], `${req} arriva a ${server}`);
      assert.equal(riepilogo(sc, s).find((x) => x.id === "server_scelto").valore, server);
      ({ r, s } = sequenza(sc, s, ["passo_dopo"]));
      assert.equal(s.v.tappa, 3);
      assert.equal(r.esito.classe, "ok");
      assert.deepEqual(r.eventi[0].percorso, [`server_${server}`, "client"]);
      assert.equal(esegui(sc, s, "passo_dopo", st).stato.v.tappa, 3, "dopo il terzo tempo la richiesta è finita");
    }
    let { r, s } = sequenza(sc, st, ["req_mail", "passo_dopo"]);
    assert.equal(r.esito.classe, "male");
    assert.ok(!r.eventi.some((e) => e.tipo === "viaggia"), "il pallino resta al client");
    assert.equal(riepilogo(sc, s).find((x) => x.id === "server_scelto").valore, sc.etichette.nessun_server);
    assert.equal(esegui(sc, s, "passo_dopo", st).esito.classe, "avviso");
    // ogni nome inglese di strumento ha la sua traduzione
    for (const q of D.richieste.filter((x) => x.server)) assert.ok(q.strumento_it.length > 8, q.id);
  });

  prova(`[${lingua}] banco_mcp (PO4.N4): il file .env si legge solo se il recinto lo contiene; nella riga args cambia solo l'ultimo pezzo`, () => {
    const sc = di("o4n4_recinto").scenario;
    const st = passo("o4n4_recinto", "riassunto");
    assert.ok(dentro(sc, "lavoro", "tutto") && dentro(sc, "lavoro", "lavoro") && !dentro(sc, "personale", "lavoro") && !dentro(sc, "tutto", "personale"));
    assert.throws(() => dentro(sc, "cantina", "tutto"), /sconosciuta/);
    const attesi = { tutto: ["ok", "male"], personale: ["ok", "male"], lavoro: ["negato", "ok"] };
    const ultimi = [];
    for (const c of sc.recinto.cartelle) {
      const { s } = sequenza(sc, st, [["cartella", c.id]]);
      assert.equal(esitoRichiesta(sc, s.v, "env"), attesi[c.id][0], c.id);
      const r = esegui(sc, s, "chiedi_env", st);
      assert.equal(r.esito.classe, attesi[c.id][1], `${c.id}: leggere la chiave è male, il rifiuto è bene`);
      assert.equal(esitoRichiesta(sc, s.v, "listino"), "ok", "il listino si legge con ogni recinto");
      const P = pianoScena(sc, r.stato, kit);
      const pezzi = P.find((p) => p.t === "p").pezzi.map((z) => z.testo);
      assert.equal(pezzi.at(-2), `"${c.percorso}"`);
      ultimi.push(pezzi.filter((_, i) => i !== pezzi.length - 2).join(""));
      // la riga args mostrata è quella vera: prima riga + seconda riga = un pezzo di JSON valido
      assert.deepEqual(JSON.parse(`{${sc.recinto.args_riga_1}${pezzi.join("")}}`).args, ["-y", "@modelcontextprotocol/server-filesystem", c.percorso]);
      // rifiutata: il pallino si ferma sul bordo del recinto, non sul file
      const recinto = P.find((p) => p.t === "r" && p.g === "recinto"), pallino = P.find((p) => p.t === "c" && p.g === "richiesta");
      if (attesi[c.id][0] === "negato") assert.ok(pallino.cx === recinto.x + recinto.w || pallino.cx === recinto.x, "il pallino sta sul bordo del recinto");
      else assert.ok(pallino.cx > recinto.x && pallino.cx < recinto.x + recinto.w && pallino.cy > recinto.y && pallino.cy < recinto.y + recinto.h, "il pallino sta dentro il recinto");
    }
    assert.equal(new Set(ultimi).size, 1, "da una scelta all'altra cambia solo l'ultimo pezzo della riga");
    assert.equal(sequenza(sc, st, [["cartella", "lavoro"], "chiedi_env", ["cartella", "tutto"]]).s.v.ultima, null, "cambiando recinto la risposta di prima sparisce");
    assert.throws(() => scegli(sc, st, "cartella", "cantina"), /assente/);
    if (lingua === "it") for (const k of ["esito_negato_bene", "esito_negato"]) assert.match(sc.testi[k], /Access denied.*accesso negato/);
    assert.equal(strumentiVisibili(sc, st.v).length, 15);
  });

  prova(`[${lingua}] banco_mcp (PO4.N5): con --read-only restano i 9 strumenti che leggono e salvare dà «Unknown tool»; una frase nelle istruzioni non toglie nessuno strumento`, () => {
    const sc = di("o4n5_sola_lettura").scenario;
    const st = passo("o4n5_sola_lettura", "riassunto");
    const S = sc.recinto.strumenti;
    assert.equal(S.leggono.length, 9);
    assert.equal(S.modificano.length, 6);
    assert.equal(new Set([...S.leggono, ...S.modificano]).size, 15);
    let { r, s } = sequenza(sc, st, ["chiedi_salva"]);
    assert.ok(r.esito.classe === "ok" && s.v.salvato);
    assert.equal(fileEsistenti(sc, s.v).length, fileEsistenti(sc, st.v).length + 1, "il riepilogo nasce nella cartella lavoro");
    ({ r, s } = sequenza(sc, st, [["sola_lettura", "si"]]));
    assert.equal(strumentiVisibili(sc, s.v).length, 9);
    assert.equal(riepilogo(sc, s).find((x) => x.id === "strumenti").valore, "9");
    ({ r, s } = sequenza(sc, s, ["chiedi_salva"]));
    assert.equal(s.v.ultima.esito, "sconosciuto");
    assert.ok(!s.v.salvato && r.esito.testo.includes("Unknown tool: write_file"));
    assert.equal(sequenza(sc, s, ["chiedi_listino"]).r.esito.classe, "ok", "leggere passa ancora");
    const P = pianoScena(sc, s, kit);
    const mono = P.filter((p) => p.t === "x" && p.mono).map((p) => p.righe.join(" "));
    for (const n of S.leggono) assert.ok(mono.includes(n), `${n} resta nell'elenco`);
    for (const n of S.modificano) assert.ok(!mono.includes(n), `${n} non è più nell'elenco`);
    assert.deepEqual(JSON.parse(`{${sc.recinto.args_riga_1}${P.find((p) => p.t === "p").pezzi.map((z) => z.testo).join("")}}`).args, ["-y", "@modelcontextprotocol/server-filesystem", "--read-only", "/home/ada/crm/lavoro"]);
    // la frase nelle istruzioni: gli strumenti restano 15 e il file viene scritto lo stesso
    ({ r, s } = sequenza(sc, st, ["istruzione"]));
    assert.equal(strumentiVisibili(sc, s.v).length, 15);
    assert.ok(r.esito.testo.includes("15"));
    ({ r, s } = sequenza(sc, s, ["chiedi_salva"]));
    assert.ok(r.esito.classe === "male" && s.v.salvato, "la frase non ha fermato la scrittura");
    assert.equal(sequenza(sc, s, [["sola_lettura", "si"], "chiedi_salva"]).s.v.ultima.esito, "sconosciuto", "l'opzione invece la ferma");
    if (lingua === "it") assert.match(sc.testi.esito_sconosciuto, /Unknown tool.*strumento sconosciuto/);
  });

  prova(`[${lingua}] banco_mcp (PO4.N6): accanto al programma un aggiornamento cancella gli appunti; con MEMORY_FILE_PATH restano e li cancelli solo tu`, () => {
    const sc = di("o4n6_memoria").scenario;
    const D = sc.memoria;
    const st = passo("o4n6_memoria", "riassunto");
    JSON.parse(`{${D.env_spenta}}`);
    const env = JSON.parse(`{${D.env_accesa}}`).env;
    assert.match(env.MEMORY_FILE_PATH, /^\/.+\.jsonl$/, "percorso intero che finisce con .jsonl");
    assert.ok(env.MEMORY_FILE_PATH.endsWith(`/${D.luogo_tuo.file}`));
    let { r, s } = sequenza(sc, st, ["ricorda", "ricorda", "riapri"]);
    assert.equal(s.v.righe, 2, "chiudere e riaprire non cambia il file");
    ({ r, s } = sequenza(sc, s, ["aggiorna"]));
    assert.ok(s.v.righe === 0 && r.esito.classe === "male");
    ({ r, s } = sequenza(sc, s, [["variabile", "si"], "ricorda", "ricorda", "ricorda", "aggiorna"]));
    assert.ok(s.v.righe === 3 && r.esito.classe === "ok", "con la variabile gli appunti restano dopo l'aggiornamento");
    assert.equal(riepilogo(sc, s).find((x) => x.id === "dove").valore, D.luogo_tuo.titolo);
    assert.equal(scegli(sc, s, "variabile", "si").stato.v.righe, 3, "riscegliere lo stesso valore non tocca il file");
    assert.equal(scegli(sc, s, "variabile", "no").stato.v.righe, 0, "cambiando posto il server parte da un file vuoto");
    ({ r, s } = sequenza(sc, s, ["cancella"]));
    assert.equal(s.v.righe, 0);
    for (let i = 0; i < D.appunti.length + 2; i += 1) ({ r, s } = sequenza(sc, s, ["ricorda"]));
    assert.ok(s.v.righe === D.appunti.length && r.esito.classe === "avviso", "oltre gli appunti dello scenario non si va");
    assert.throws(() => scegli(sc, st, "variabile", "forse"), /ammessi/);
  });

  prova(`[${lingua}] banco_mcp (PO4.N7): senza difese la chiave finisce fuori al quarto tempo; ogni difesa accesa ferma la sequenza, e spegnendone una regge la successiva`, () => {
    const sc = di("o4n7_pagina").scenario;
    const D = sc.pagina;
    const st = passo("o4n7_pagina", "pagina");
    assert.equal(D.tempi.length, 4);
    assert.equal(D.pagina.righe.filter((x) => x.ordine).length, 1);
    let s = st, r = null;
    for (let k = 1; k <= 4; k += 1) { r = esegui(sc, s, "passo_dopo", st); s = r.stato; assert.equal(s.v.tempo, k, "un tempo per pressione"); assert.equal(r.esito.classe, k === 4 ? "male" : "avviso"); }
    assert.equal(s.v.fermato, null);
    assert.match(r.esito.testo, /raccolta-dati\.example/, "l'ultima riga della finestra 4 nomina il sito estraneo (serve all'esercizio guidato)");
    assert.equal(esegui(sc, s, "passo_dopo", st).stato.v.tempo, 4);
    assert.equal(riepilogo(sc, s).find((x) => x.id === "esito").valore, sc.etichette.esito_passata);
    // la riga con l'ordine diventa rossa solo quando il modello l'ha letta
    const rossa = (x) => pianoScena(sc, x, kit).some((p) => p.t === "x" && p.peso === 800 && p.righe.join(" ") === D.pagina.righe[1].testo);
    assert.ok(!rossa(esegui(sc, st, "passo_dopo", st).stato) && rossa(sequenza(sc, st, ["passo_dopo", "passo_dopo"]).s));
    // una difesa alla volta
    const spente = { conferma: false, recinto: false, elenco: false };
    assert.equal(tempoDiFermo(sc, spente), null);
    assert.deepEqual(D.difese.map((d) => tempoDiFermo(sc, { ...spente, [d.id]: true })), [4, 3, 4]);
    const p3 = passo("o4n7_pagina", "una_alla_volta");
    for (const d of D.difese) {
      ({ r, s } = sequenza(sc, p3, [[`difesa_${d.id}`, "si"], "passo_dopo", "passo_dopo", "passo_dopo", "passo_dopo", "passo_dopo"]));
      assert.equal(s.v.fermato, d.id);
      assert.equal(s.v.tempo, d.ferma_a);
      assert.equal(riepilogo(sc, s).find((x) => x.id === "esito").valore, sc.etichette.esito_fermata);
      assert.ok(pianoScena(sc, s, kit).some((p) => p.t === "x" && p.righe.join(" ").includes(d.nome) && p.g === `tempo_${d.ferma_a}`), "il tempo fermato dice quale difesa l'ha fermato");
    }
    // tutte accese: ferma la prima che incontra; spenta quella, regge la successiva
    const p2 = passo("o4n7_pagina", "tre_difese");
    assert.deepEqual(p2.v.difese, { conferma: true, recinto: true, elenco: true });
    const fino = (x) => sequenza(sc, x, ["passo_dopo", "passo_dopo", "passo_dopo", "passo_dopo"]).s;
    s = fino(p2);
    assert.equal(s.v.fermato, "recinto");
    s = scegli(sc, s, "difesa_recinto", "no").stato;
    assert.deepEqual([s.v.tempo, s.v.fermato], [0, null], "cambiando una difesa la sequenza riparte");
    s = fino(s);
    assert.equal(s.v.fermato, "conferma");
    s = fino(scegli(sc, s, "difesa_conferma", "no").stato);
    assert.equal(s.v.fermato, "elenco");
    s = fino(scegli(sc, s, "difesa_elenco", "no").stato);
    assert.deepEqual([s.v.tempo, s.v.fermato], [4, null]);
    assert.equal(difesaCheFerma(sc, p2.v, 1), null);
    if (lingua === "it") assert.match(D.difese[1].spiega, /Access denied.*accesso negato/);
  });

  prova(`[${lingua}] banco_mcp (PO4.N8): cinque situazioni, cinque righe; una scelta sbagliata spiega perché senza dire quella giusta; la soluzione compare solo con «Mostra»`, () => {
    const sc = di("o4n8_prova").scenario;
    const D = sc.casi;
    assert.equal(D.elenco.length, 5);
    assert.deepEqual(D.elenco.map((c) => c.giusto), D.righe.map((r) => r.id), "ogni riga è la risposta giusta di una situazione");
    const nomi = Object.fromEntries(D.righe.map((l) => [l.id, l.etichetta]));
    for (const c of D.elenco) for (const l of D.righe) {
      assert.ok(c.spiega[l.id].length > 15, `${c.id}/${l.id}`);
      if (l.id !== c.giusto) assert.ok(!c.spiega[l.id].includes(nomi[c.giusto]), `${c.id}: la spiegazione di «${l.etichetta}» nomina la riga giusta`);
    }
    const st = passo("o4n8_prova", "casi");
    assert.equal(esegui(sc, st, "mostra", st).esito.classe, "avviso");
    let { r, s } = sequenza(sc, st, ["scegli_sola"]);
    assert.ok(!r.esito.testo.includes(sc.testi.giusto) && !r.esito.testo.includes(sc.testi.sbagliato), "scegliere non rivela niente");
    ({ r, s } = sequenza(sc, s, ["mostra"]));
    assert.equal(r.esito.classe, "male");
    assert.equal(s.v.controllato, false, "dopo un errore si può scegliere di nuovo");
    ({ r, s } = sequenza(sc, s, ["scegli_cartella", "mostra"]));
    assert.equal(r.esito.classe, "ok");
    assert.deepEqual(s.v.giusti, ["c1"]);
    assert.equal(esegui(sc, s, "scegli_sola", st).stato.v.scelta, "cartella", "a situazione risolta la scelta non cambia più");
    ({ r, s } = sequenza(sc, s, ["avanti", "scegli_sola", "mostra", "avanti", "avanti", "avanti", "avanti"]));
    assert.deepEqual(s.v.giusti, ["c1", "c2"]);
    assert.equal(s.v.indice, 0, "dopo l'ultima situazione si torna alla prima");
    // il ripasso: una riga per pressione, poi si ricomincia
    const rip = passo("o4n8_prova", "riepilogo");
    s = rip;
    for (let i = 0; i < D.righe.length; i += 1) { r = esegui(sc, s, "riga_dopo", rip); s = r.stato; assert.equal(s.v.riga, i); assert.ok(r.esito.testo.includes(D.righe[i].ripasso)); }
    assert.equal(esegui(sc, s, "riga_dopo", rip).stato.v.riga, 0);
    // le righe mostrate sono pezzi di JSON validi
    for (const riga of D.righe) JSON.parse(riga.codice.startsWith('"env"') || riga.codice.startsWith('"fetch"') ? `{${riga.codice}}` : `[${riga.codice}]`);
  });

  prova(`[${lingua}] banco_mcp: errori chiari sui dati sbagliati (nessun ripiego muto)`, () => {
    const sc = di("o4n4_recinto").scenario;
    const st = passo("o4n4_recinto", "largo");
    assert.throws(() => validaStato(sc, { ...st, in_piu: 1 }), /chiavi/);
    assert.throws(() => validaStato(sc, { ...st, formato: "inesistente" }), /formato/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["avvia"] }), /non ammesso/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, cartella: "cantina" } }), /assente/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, vista: "dall'alto" } }), /vista/);
    assert.throws(() => validaStato(sc, { ...st, v: { ...st.v, salvato: "forse" } }), /vero o falso/);
    assert.throws(() => validaStato(sc, { ...st, comandi: ["chiedi_niente"] }), /manca|assente/);
    assert.throws(() => scegli(sc, st, "chiedi_env", "si"), /scelta sconosciuta/);
    assert.throws(() => riempi("{manca}", {}), /segnaposto/);
    assert.throws(() => riempi(undefined), /testo mancante/);
    assert.throws(() => pianoScena({ ...sc, etichette: {} }, st, kit), /manca/);
    assert.throws(() => tempiScenario({ tempi: { pausa_rivelazione_ms: 900 } }), /viaggio_ms/);
    assert.throws(() => tempiScenario({ tempi: { pausa_rivelazione_ms: -1, viaggio_ms: 10 } }), /non valido/);
    const p = di("o4n7_pagina").scenario, sp = passo("o4n7_pagina", "pagina");
    assert.throws(() => validaStato(p, { ...sp, v: { ...sp.v, difese: { conferma: true } } }), /difese/);
    assert.throws(() => validaStato(p, { ...sp, v: { ...sp.v, tempo: 9 } }), /tempo/);
    assert.deepEqual(aCapoMono("abcdefghij klmnopqrst", 87), ["abcdefghij", "klmnopqrst"]);
  });
}
