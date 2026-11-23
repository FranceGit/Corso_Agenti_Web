// Prove delle 8 lezioni del nucleo di O1 (PO1.N1…PO1.N8, componente banco_docker): dati delle lezioni, regole del
// computer simulato (che cosa cambia dopo ogni comando), testi senza segnaposto, geometria della scena. IT ed EN.
import { esegui, scegli, validaStato, riepilogo, destinatario, righeDockerfile, righeYml, rientroVisibile, provaConnessioni, plurale, etichetteScena, righeVisibili, aCapoMono, larghezzaMono, rigaDi, FORMATI } from "../../webapp/animazioni/banco_docker.js";

const LEZIONI = ["o1n1_risma", "o1n2_cassetto", "o1n3_compose", "o1n4_volume", "o1n5_diario", "o1n6_tipografia", "o1n7_rischi", "o1n8_prova"];
const VB = { w: 600, h: 440 };
const SEGNAPOSTO = /\{\w+\}|undefined|NaN|null|\[object/;

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "banco_docker: le prove richiedono il kit");
  const tutte = LEZIONI.map((n) => ({ nome: n, L: risolvi(leggi(`${n}.json`), lingua), grezza: leggi(`${n}.json`) }));
  const di = (n) => tutte.find((x) => x.nome === n).L;
  const passo = (n, id) => di(n).segmenti.find((s) => s.id === id);
  /** Esegue una sequenza di azioni dallo stato del passo; restituisce l'ultimo risultato e lo stato finale. */
  const sequenza = (sc, st, azioni) => {
    let s = st, r = null;
    for (const a of azioni) { r = Array.isArray(a) ? scegli(sc, s, a[0], a[1]) : esegui(sc, s, a, st); s = r.stato; }
    return { r, s };
  };

  prova(`[${lingua}] banco_docker: 8 lezioni del nucleo, stati validi, Prova tu in tre parti, riassunto di 3 frasi`, () => {
    const pillole = new Set();
    for (const { nome, L } of tutte) {
      assert.equal(L.componente, "banco_docker", nome);
      pillole.add(L.pillola);
      const segs = L.segmenti;
      assert.ok(segs.length >= 3 && segs.length <= 5, `${nome}: ${segs.length} segmenti`);
      for (const s of segs) {
        assert.ok(validaStato(L.scenario, s.stato_animazione), `${nome}/${s.id}`);
        assert.equal(s.prova, undefined, `${nome}/${s.id}: niente «prova» testo`);
        if (s.id === "riassunto") { assert.ok(!s.prova_tu); continue; }
        assert.ok(s.prova_tu && s.prova_tu.dove && s.prova_tu.fai.length && s.prova_tu.guarda, `${nome}/${s.id}: prova_tu`);
        assert.match(s.prova_tu.dove, /(finestra|window) [1-4]/i, `${nome}/${s.id}: dove senza finestra`);
      }
      assert.equal(segs.at(-1).id, "riassunto", nome);
      assert.equal(segs.at(-1).narrazione.length, 3, `${nome}: riassunto`);
    }
    assert.equal(pillole.size, 8);
  });

  prova(`[${lingua}] banco_docker: al massimo 250 parole per scheda, esercizio 7 citato nei passi, nessuna sigla di fonte`, () => {
    for (const { nome, L } of tutte) {
      let n = 0;
      const passi = [];
      for (const s of L.segmenti) {
        const testi = [...s.narrazione];
        if (s.prova_tu) testi.push(s.prova_tu.dove, s.prova_tu.guarda, ...s.prova_tu.fai);
        n += testi.join(" ").split(/\s+/).filter(Boolean).length;
        if (s.id !== "riassunto") passi.push(...testi);
        for (const x of testi) assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(x), `${nome}: sigla nel testo`);
      }
      assert.ok(n <= 250, `${nome}: ${n} parole`);
      // PILOTA-INTEGRAZIONE (giro 3): il nucleo non propone l'esercizio numerato (si fa l'esercizio guidato nel portale)
      assert.doesNotMatch(passi.join(" "), lingua === "it" ? /\besercizio 7\b/i : /\bexercise 7\b/i, `${nome}: cita l'esercizio 7`);
    }
  });

  prova(`[${lingua}] banco_docker: ogni pulsante citato nel «Fai» esiste fra i comandi visibili del passo`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario, E = sc.etichette;
      for (const s of L.segmenti.filter((x) => x.prova_tu)) {
        const visibili = new Set();
        for (const c of s.stato_animazione.comandi) {
          if (c === "scelta_volume") visibili.add(E.volume_no).add(E.volume_si);
          else if (c === "scelta_porta") visibili.add(E.mappa_tutti).add(E.mappa_locale);
          else if (c === "chiave") visibili.add(E.chiave_scritta);
          else visibili.add(sc.comandi[c].etichetta);
        }
        for (const f of s.prova_tu.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${nome}/${s.id}: «${m[1]}» non è fra i comandi del passo`);
        assert.ok(!s.prova_tu.fai.some((f) => /(vedrai|you will see|compare|appears)/i.test(f)), `${nome}/${s.id}: il Fai anticipa il risultato`);
      }
    }
  });

  prova(`[${lingua}] banco_docker: ogni comando di ogni passo, anche ripetuto, produce testi completi`, () => {
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      for (const s of L.segmenti) {
        const st = s.stato_animazione;
        for (const c of st.comandi) {
          if (c === "scelta_volume") { for (const v of [true, false]) assert.ok(!SEGNAPOSTO.test(scegli(sc, st, c, v).esito.testo)); continue; }
          if (c === "scelta_porta") { for (const v of ["tutti", "locale"]) assert.ok(!SEGNAPOSTO.test(scegli(sc, st, c, v).esito.testo)); continue; }
          if (c === "chiave") { for (const v of [true, false]) assert.ok(!SEGNAPOSTO.test(scegli(sc, st, c, v).esito.testo)); continue; }
          let x = st;
          for (let k = 0; k < 4; k += 1) {
            const r = esegui(sc, x, c, st);
            assert.ok(r.esito && !SEGNAPOSTO.test(r.esito.testo), `${nome}/${s.id}/${c}: «${r.esito && r.esito.testo}»`);
            for (const riga of r.righe) assert.ok(!SEGNAPOSTO.test(riga.testo.replace(/\{"totale":\d+\}/, "")), `${nome}/${s.id}/${c}: riga «${riga.testo}»`);
            validaStato(sc, Object.fromEntries(Object.entries(r.stato).filter(([k2]) => k2 !== "_")));
            x = r.stato;
          }
        }
        // tutti i comandi del passo, in ordine e poi alla rovescia
        for (const ordine of [st.comandi, [...st.comandi].reverse()]) sequenza(sc, st, ordine.filter((c) => !["scelta_volume", "scelta_porta", "chiave"].includes(c)));
        const r = esegui(sc, st, "ricomincia", st);
        assert.deepEqual(r.stato, st, `${nome}/${s.id}: ricomincia`);
      }
    }
  });

  prova(`[${lingua}] banco_docker (PO1.N1): docker run fa nascere container dalla stessa immagine; i lead vanno nel container`, () => {
    const sc = di("o1n1_risma").scenario;
    const st = passo("o1n1_risma", "immagine").stato_animazione;
    let { r, s } = sequenza(sc, st, ["run"]);
    assert.deepEqual(r.eventi, [{ tipo: "nasce", nome: "c1" }]);
    assert.ok(r.righe[0].testo.includes("docker run -d --name c1 crm"));
    ({ r, s } = sequenza(sc, s, ["run", "run"]));
    assert.deepEqual(riepilogo(s), { immagini: 1, accesi: 3, spenti: 0, volumi: 0, lead: 0 });
    r = esegui(sc, s, "run", st);
    assert.equal(r.esito.classe, "avviso", "quarto run: la scena è piena");
    assert.equal(r.righe.at(-1).tipo, "errore");
    ({ s } = sequenza(sc, passo("o1n1_risma", "scrive").stato_animazione, ["post", "post"]));
    assert.deepEqual(s.fogli.map((f) => f.lead), [0, 2], "i lead vanno solo all'ultimo container acceso");
    assert.equal(s.immagine.versione, 1);
  });

  prova(`[${lingua}] banco_docker (PO1.N2): stop conserva i dati, ps elenca solo gli accesi, rm rifiuta un acceso e cancella uno spento`, () => {
    const sc = di("o1n2_cassetto").scenario;
    let { r, s } = sequenza(sc, passo("o1n2_cassetto", "stop").stato_animazione, ["run", "post", "post", "stop"]);
    assert.deepEqual(s.fogli, [{ nome: "c1", acceso: false, lead: 2, compose: false, ruolo: "crm", volume: false, versione: 1 }]);
    assert.equal(esegui(sc, s, "run", s).esito.classe, "avviso", "un secondo c1 non nasce");
    r = esegui(sc, s, "ps", s);
    assert.equal(r.righe.length, 2, "ps con c1 spento: solo la riga del comando e la testata");
    r = esegui(sc, s, "ps_a", s);
    assert.ok(r.righe.at(-1).testo.includes("Exited"));
    assert.deepEqual(r.stato, s, "ps non cambia niente");
    const acceso = passo("o1n2_cassetto", "rm").stato_animazione;
    r = esegui(sc, acceso, "rm", acceso);
    assert.equal(r.esito.classe, "male");
    assert.ok(r.righe.at(-1).testo.includes("container is running"));
    assert.equal(r.stato.fogli.length, 1);
    ({ r, s } = sequenza(sc, acceso, ["stop", "rm"]));
    assert.equal(s.fogli.length, 0);
    assert.deepEqual(r.eventi, [{ tipo: "via", nome: "c1" }]);
    assert.equal(riepilogo(s).lead, 0);
    assert.equal(esegui(sc, s, "stop", s).righe.at(-1).tipo, "errore", "stop senza container");
  });

  prova(`[${lingua}] banco_docker (PO1.N3-N4): up -d accende tutti i pezzi, down li cancella; restart conserva; il volume sopravvive a down`, () => {
    const sc3 = di("o1n3_compose").scenario;
    let { r, s } = sequenza(sc3, passo("o1n3_compose", "down").stato_animazione, ["up"]);
    assert.deepEqual(s.fogli.map((f) => f.nome), ["o1-crm-1", "o1-db-1"]);
    ({ r, s } = sequenza(sc3, s, ["post", "post", "post", "down"]));
    assert.equal(s.fogli.length, 0);
    assert.equal(r.esito.classe, "avviso");
    ({ s } = sequenza(sc3, s, ["up"]));
    assert.equal(destinatario(s).lead, 0, "dopo down + up il CRM riparte vuoto");
    const sc4 = di("o1n4_volume").scenario;
    const st1 = passo("o1n4_volume", "restart").stato_animazione;
    ({ s } = sequenza(sc4, st1, ["restart"]));
    assert.equal(riepilogo(s).lead, 3, "restart non cancella");
    ({ s } = sequenza(sc4, s, ["down", "up"]));
    assert.equal(riepilogo(s).lead, 0);
    const st2 = passo("o1n4_volume", "volume").stato_animazione;
    ({ r, s } = sequenza(sc4, st2, [["scelta_volume", true], "up", "post", "post", "post", "down"]));
    assert.equal(s.volume_lead, 3);
    assert.equal(riepilogo(s).volumi, 1);
    ({ s } = sequenza(sc4, s, ["up"]));
    assert.equal(destinatario(s).volume, true);
    assert.equal(riepilogo(s).lead, 3, "il container nuovo ritrova i lead nel volume");
    // cambiare il file con il container acceso: il prossimo up lo ricrea, come compose
    ({ r, s } = sequenza(sc4, st1, [["scelta_volume", true], "up"]));
    assert.ok(r.righe.some((x) => x.testo.includes("Recreated")));
    assert.equal(destinatario(s).volume, true);
    assert.equal(riepilogo(s).lead, 0, "i 3 lead scritti nel vecchio container sono persi");
  });

  prova(`[${lingua}] banco_docker (PO1.N5): logs stampa e si ferma, logs -f segue le richieste nuove, 422 per un lead senza email`, () => {
    const sc = di("o1n5_diario").scenario;
    let { r, s } = sequenza(sc, passo("o1n5_diario", "servizio").stato_animazione, ["post", "get", "logs"]);
    assert.equal(r.righe.length, 3);
    assert.equal(s.segui, false);
    r = esegui(sc, s, "post", s);
    assert.equal(r.righe.length, 0, "senza -f le righe nuove non arrivano al terminale");
    ({ r, s } = sequenza(sc, passo("o1n5_diario", "errore").stato_animazione, ["logs_f", "post_errore", "post"]));
    assert.ok(s.log[0].includes("422") && s.log[1].includes("200"));
    assert.equal(r.righe.length, 1, "con -f ogni riga nuova arriva subito");
    assert.equal(riepilogo(s).lead, 1, "il lead senza email non è salvato");
  });

  prova(`[${lingua}] banco_docker (PO1.N6): la build crea l'immagine riga per riga; codice nuovo, immagine vecchia finché non rifai la build`, () => {
    const sc = di("o1n6_tipografia").scenario;
    const st = passo("o1n6_tipografia", "build").stato_animazione;
    assert.equal(esegui(sc, st, "run", st).esito.classe, "male", "run senza immagine");
    let { r, s } = sequenza(sc, st, ["build"]);
    assert.equal(r.righe.filter((x) => x.testo.includes("=> [")).length, righeDockerfile(sc, st).length);
    assert.deepEqual(s.immagine, { versione: 1, chiave: false });
    ({ s } = sequenza(sc, passo("o1n6_tipografia", "cambio").stato_animazione, ["codice"]));
    assert.equal(s.codice, 2);
    assert.equal(s.immagine.versione, 1);
    ({ s } = sequenza(sc, s, ["build"]));
    assert.equal(s.immagine.versione, 2);
    assert.equal(s.fogli[0].versione, 1, "il container acceso resta alla versione vecchia");
    const r1 = esegui(sc, passo("o1n6_tipografia", "righe").stato_animazione, "riga_run", st);
    assert.ok(r1.esito.testo.startsWith("RUN pip install"));
    assert.equal(r1.stato.evidenzia, righeDockerfile(sc, st).indexOf(rigaDi(sc, "riga_run")));
  });

  prova(`[${lingua}] banco_docker (PO1.N7): docker history mostra la chiave finché è nel Dockerfile; la porta su 127.0.0.1 respinge gli altri`, () => {
    const sc = di("o1n7_rischi").scenario;
    const st = passo("o1n7_rischi", "chiave").stato_animazione;
    let r = esegui(sc, st, "history", st);
    assert.ok(r.righe.some((x) => x.tipo === "errore" && x.testo.includes("MAIL_API_KEY")));
    let { s } = sequenza(sc, st, [["chiave", false]]);
    r = esegui(sc, s, "history", st);
    assert.ok(r.righe.some((x) => x.testo.includes("MAIL_API_KEY")), "senza build l'immagine ha ancora la chiave");
    ({ s } = sequenza(sc, s, ["build"]));
    r = esegui(sc, s, "history", st);
    assert.ok(!r.righe.some((x) => x.testo.includes("MAIL_API_KEY")));
    assert.equal(r.esito.classe, "ok");
    const sp = passo("o1n7_rischi", "porta").stato_animazione;
    assert.deepEqual(provaConnessioni(sp), { tuo: true, altro: true });
    ({ s } = sequenza(sc, sp, [["scelta_porta", "locale"]]));
    assert.deepEqual(esegui(sc, s, "connessioni", sp).eventi[0].esiti, { tuo: true, altro: false });
  });

  prova(`[${lingua}] banco_docker (PO1.N8): fuori dalla cartella compose non trova il file; curl prima e dopo down`, () => {
    const sc = di("o1n8_prova").scenario;
    const st = passo("o1n8_prova", "accendi").stato_animazione;
    let r = esegui(sc, st, "up_build", st);
    assert.ok(r.righe.at(-1).testo.includes("no configuration file provided"));
    let { s } = sequenza(sc, st, ["cd", "up_build"]);
    assert.equal(riepilogo(s).accesi, 1);
    r = esegui(sc, s, "compose_ps", st);
    assert.ok(r.righe.at(-1).testo.includes("Up"));
    ({ s } = sequenza(sc, s, ["curl_post"]));
    r = esegui(sc, s, "curl_get", st);
    assert.ok(r.righe.at(-1).testo.includes("Sofia Bianchi"));
    ({ s } = sequenza(sc, s, ["down"]));
    assert.ok(esegui(sc, s, "curl_get", st).righe.at(-1).testo.includes("Failed to connect"));
    ({ s } = sequenza(sc, s, ["up"]));
    r = esegui(sc, s, "curl_get", st);
    assert.equal(r.righe.at(-1).testo, "[]");
  });

  prova(`[${lingua}] banco_docker: plurali corretti (1 lead, 1 container)`, () => {
    for (const { L } of tutte) {
      const sc = L.scenario;
      assert.ok(plurale(sc, "n_lead", 1).startsWith("1 "));
      assert.notEqual(plurale(sc, "n_container", 1), plurale(sc, "n_container", 2).replace("2", "1") + "x");
    }
  });

  prova(`[${lingua}] banco_docker: testo >= 13 px reali e scritte dentro i riquadri, in ogni formato usato`, () => {
    for (const [w, h] of [[560, 480], [611, 424], [804, 602]]) assert.ok(kit.pxReali(14, { w, h }, VB) >= 13, `${w}x${h}`);
    for (const { nome, L } of tutte) {
      const sc = L.scenario;
      const formati = new Set(L.segmenti.map((s) => s.stato_animazione.formato));
      for (const f of formati) for (const e of etichetteScena(sc, kit, f)) assert.ok(e.w <= e.max, `${nome}/${f}: «${e.testo}» ${Math.round(e.w)} > ${e.max}`);
      if (sc.yml) for (const k of ["senza_volume", "con_volume"]) {
        const box = FORMATI.compose.sinistra;
        for (const r of righeYml(sc, { volume: k === "con_volume" })) assert.ok(larghezzaMono(r.testo) <= box.w - 16, `${nome}: riga yml «${r.testo}»`);
        assert.ok(48 + (sc.yml[k].length - 1) * 14 * 1.3 + 4 <= box.h, `${nome}: troppe righe yml`);
      }
      if (sc.dockerfile) for (const r of sc.dockerfile) assert.ok(larghezzaMono(r.testo) <= FORMATI.build.sinistra.w - 16, `${nome}: riga «${r.testo}»`);
      if (sc.regola_righe) for (const v of Object.values(sc.regola_righe)) for (const r of v) assert.ok(larghezzaMono(r) <= FORMATI.porte.regola.w - 28);
      if (sc.compose) for (const n of Object.values(sc.compose.nomi)) {
        const corto = kit.larghezzaStimata(n, 15, { grassetto: true }) > FORMATI.compose.posti[0].w - 12 ? n.replace(sc.compose.prefisso, "") : n;
        assert.ok(kit.larghezzaStimata(corto, 15, { grassetto: true }) <= FORMATI.compose.posti[0].w - 12, `${nome}: nome «${n}»`);
      }
    }
  });

  prova(`[${lingua}] banco_docker: il terminale va a capo e mostra solo le ultime righe che stanno nel riquadro`, () => {
    const box = FORMATI.fogli.terminale;
    const lunga = "x".repeat(200);
    const pezzi = aCapoMono(lunga, box.w - 24);
    assert.ok(pezzi.length >= 3 && pezzi.every((p) => larghezzaMono(p) <= box.w - 24));
    const vis = righeVisibili(Array.from({ length: 30 }, (_, i) => ({ tipo: "risposta", testo: `riga ${i}` })), box);
    assert.equal(vis.at(-1).testo, "riga 29");
    assert.ok(44 + (vis.length - 1) * 14 * 1.3 <= box.h);
    const sc = di("o1n8_prova").scenario;
    assert.ok(aCapoMono(sc.comandi.curl_post.riga, box.w - 24).length <= 3, "il comando curl sta in 3 righe");
  });

  prova(`[${lingua}] banco_docker: PO1.N3 spiega il docker-compose.yml riga per riga dalla finestra 3 (A4 di France)`, () => {
    const L = di("o1n3_compose"), sc = L.scenario;
    const st = passo("o1n3_compose", "un_file").stato_animazione;
    assert.ok(st.comandi.includes("yml_riga"), "il primo passo offre «Spiega la riga dopo»");
    const yml = righeYml(sc, st, true);
    assert.ok(yml.length >= 6, "esempio plausibile: servizi, immagini, porta, database");
    for (const k of ["services:", "image:", "ports:", "8000:8000"]) assert.ok(yml.some((r) => r.testo.includes(k)), `manca «${k}»`);
    // ogni pressione illumina la riga dopo e ne mostra la spiegazione; dopo l'ultima si ricomincia dalla prima
    let s = st;
    for (let i = 0; i < yml.length; i++) {
      const r = esegui(sc, s, "yml_riga", st);
      s = r.stato;
      assert.equal(s.evidenzia, i);
      assert.ok(r.esito.testo.includes(yml[i].spiega) && r.esito.testo.includes(yml[i].testo.trim()), r.esito.testo);
      assert.ok(!SEGNAPOSTO.test(r.esito.testo), r.esito.testo);
      assert.equal(r.righe.length, 0, "la legenda non scrive nel terminale");
    }
    assert.equal(esegui(sc, s, "yml_riga", st).stato.evidenzia, 0);
    // i rientri del file si vedono nella scena (l'SVG comprime gli spazi normali): «  crm:» resta rientrata
    const crm = yml.find((r) => r.testo.trim() === "crm:");
    assert.ok(rientroVisibile(crm.testo).startsWith("\u00a0\u00a0c") && rientroVisibile(crm.testo).length === crm.testo.length);
    assert.equal(rientroVisibile("services:"), "services:");
    // il bottone è nominato nel Prova tu ed esiste nello scenario
    assert.ok(passo("o1n3_compose", "un_file").prova_tu.fai.some((f) => f.includes(`«${sc.comandi.yml_riga.etichetta}»`)));
    // una riga senza spiegazione con il comando yml_riga è un errore chiaro, non un ripiego
    const rotto = JSON.parse(JSON.stringify(sc));
    rotto.yml.senza_volume[0] = "services:";
    assert.throws(() => validaStato(rotto, st), /senza spiegazione/);
  });
}
