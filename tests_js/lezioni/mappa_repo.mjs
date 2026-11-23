// Prove della lezione PO2.1 "Seguire un contatto nel codice" (approfondimento di O2 sul repo della finzione
// «campagne-crm»): logica e geometria pure, entrambe le lingue.
import {
  apertura, esitoApertura, indiziTrovati, chiamateLlm, verifica, tappeLettura, fileDi, FORMATI, sceltaFormato, zone, zoneSinistra, zonaDestra, righeZonaDestra,
  riquadroChip, riquadroScheda, percorsoLead, filoLlm, fileIngresso, fileModello, geometriaEtichette, riquadroEtichetta, limiti, righeLente, conNumero,
} from "../../webapp/animazioni/mappa_repo.js";

import fs from "node:fs";
import { fileURLToPath } from "node:url";
// il repo della finzione, nel materiale dell'esercizio 8: le righe mostrate nelle lezioni si confrontano con i file veri
const REPO = fileURLToPath(new URL("../../esercizi/officina/materiale/o2/campagne-crm/", import.meta.url));
/** La riga n (da 1) del file vero contiene, in ordine, i pezzi di `codice` separati da «…». */
function rigaVera(assert, percorso, n, codice) {
  const righe = fs.readFileSync(REPO + percorso, "utf8").split("\n");
  assert.ok(n >= 1 && n <= righe.length, `${percorso}: riga ${n} inesistente`);
  let da = 0;
  for (const pezzo of codice.split("…").map((x) => x.trim()).filter(Boolean)) {
    const i = righe[n - 1].indexOf(pezzo, da);
    assert.ok(i >= 0, `${percorso}:${n} non contiene «${pezzo}» (riga vera: «${righe[n - 1]}»)`);
    da = i + pezzo.length;
  }
}

export default function ({ prova, risolvi, leggi, lingua, assert, kit }) {
  assert.ok(kit && typeof kit.larghezzaStimata === "function", "mappa_repo: le prove richiedono il kit nel contesto");
  const grezza = leggi("mappa_repo.json");
  const L = risolvi(grezza, lingua);
  const sc = L.scenario;
  const T = sc.testi, E = sc.etichette;
  const base = { ...L.segmenti[0].stato_animazione };
  const narr = (id) => L.segmenti.find((x) => x.id === id).narrazione.join(" ");
  const W = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  const tuttiITesti = (x, out = []) => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach((v) => tuttiITesti(v, out)); else if (x && typeof x === "object") Object.values(x).forEach((v) => tuttiITesti(v, out)); return out; };

  prova(`[${lingua}] mappa_repo: segmenti validi, stesse chiavi, comandi noti, «Prova tu» in tre parti, riassunto in 3 frasi`, () => {
    const chiavi = Object.keys(base).sort().join();
    for (const seg of L.segmenti) {
      assert.equal(Object.keys(seg.stato_animazione).sort().join(), chiavi, seg.id);
      for (const g of seg.stato_animazione.comandi) assert.ok(sc.gruppi_comandi.includes(g), `${seg.id}: comando ${g}`);
      for (const id of seg.stato_animazione.aperti) fileDi(sc, id);
      assert.ok(!("prova" in seg), `${seg.id}: niente «Prova tu» in forma di testo`);
      if (seg.id === "riassunto") continue;
      const p = seg.prova_tu;
      assert.ok(p && /(finestra|window) [1-4]/i.test(p.dove) && p.fai.length >= 1 && p.guarda, `${seg.id}: prova_tu con dove, fai, guarda`);
      assert.ok(seg.stato_animazione.comandi.length > 0, seg.id);
      // i nomi dei comandi fra «» nel «fai» esistono a schermo, scritti identici
      const visibili = new Set(tuttiITesti(sc));
      for (const f of p.fai) for (const m of f.matchAll(/«([^»]+)»/g)) assert.ok(visibili.has(m[1]), `${seg.id}: «${m[1]}» non e' un testo della scena`);
    }
    const r = L.segmenti.at(-1);
    assert.equal(r.id, "riassunto"); assert.equal(r.narrazione.length, 3); assert.ok(!r.prova_tu);
    for (const id of ["import_in_cima", "segui", "indizi", "decidi_sintomo"]) assert.ok(L.segmenti.some((x) => x.id === id), id);
    assert.ok(narr("decidi_sintomo").includes(String(sc.esercizio.numero)), "il passo «In pratica» cita l'esercizio");
  });

  prova(`[${lingua}] mappa_repo: «import» spiegato nel primo passo, prima di usarlo altrove (segnalazione B4)`, () => {
    assert.equal(L.segmenti[0].id, "import_in_cima");
    const testo = narr("import_in_cima");
    assert.ok(/import/.test(testo) && (lingua === "it" ? /in cima al file/.test(testo) && /prime righe/.test(testo) : /top of the file/.test(testo) && /first lines/.test(testo)), "che cos'e' e dove sta");
    // i file che il primo passo fa aprire mostrano davvero una riga import in cima
    for (const id of ["server", "ai", "settings"]) assert.ok(fileDi(sc, id).righe[0].codice.startsWith("import "), `${id}: la prima riga mostrata e' un import`);
    assert.ok(fileDi(sc, "test").righe[0].codice.includes(" import "));
    assert.ok(!fileDi(sc, "scoring").righe.some((r) => r.codice.startsWith("import ")));
  });

  prova(`[${lingua}] mappa_repo: zone in ordine, ogni indizio si apre con UN file e ha dove/vedi/perche (segnalazione B3)`, () => {
    assert.deepEqual(tappeLettura(sc).map((t) => t.id), [...zoneSinistra(sc), zonaDestra(sc)]);
    for (const f of sc.file) assert.ok([...zoneSinistra(sc), zonaDestra(sc)].includes(f.tappa), f.id);
    const ordinata = apertura(sc, ["readme", "requirements", "settings", "server"]);
    assert.equal(ordinata.salti, 0); assert.ok(ordinata.completa);
    const salto = apertura(sc, ["scoring"]);
    assert.equal(salto.salti, 1); assert.equal(salto.passi[0].saltate[0].id, zoneSinistra(sc)[0]);
    assert.equal(esitoApertura(sc, salto.passi[0]).classe, "avviso");
    // dallo stato di ogni passo lo studente non incontra mai un salto: le tre zone di sinistra sono gia' lette
    for (const seg of L.segmenti.filter((x) => x.stato_animazione.vista === "mappa")) for (const f of sc.file)
      assert.equal(apertura(sc, [...seg.stato_animazione.aperti, f.id]).salti, 0, `${seg.id}: aprire ${f.id} segnala un salto`);
    assert.equal(sc.indizi.length, 5);
    for (const i of sc.indizi) {
      assert.equal(i.richiede.length, 1, `${i.id}: un file solo`);
      for (const k of ["dove", "vedi", "perche"]) assert.ok(i[k] && i[k].trim() && E[`indizio_${k}`], `${i.id}.${k}`);
      assert.equal(indiziTrovati(sc, i.richiede).length, 1);
      assert.ok(i.dove.includes(fileDi(sc, i.richiede[0]).percorso), `${i.id}: «dove» nomina il file`);
    }
    assert.equal(indiziTrovati(sc, L.segmenti.find((x) => x.id === "indizi").stato_animazione.aperti).length, 0, "al passo degli indizi si parte da zero");
    assert.equal(indiziTrovati(sc, L.segmenti.at(-1).stato_animazione.aperti).length, sc.indizi.length);
    assert.equal(indiziTrovati(sc, sc.file.map((f) => f.id)).length, sc.indizi.length);
  });

  prova(`[${lingua}] mappa_repo: il viaggio del contatto e i dati di campagne-crm`, () => {
    assert.equal(sc.lead.nome, "Clelia Moretto");
    assert.equal(fileIngresso(sc), "server"); assert.equal(fileModello(sc), "ai");
    assert.deepEqual(sc.lead.tappe.map((t) => t.file), ["contacts", "scoring", "outbox", "replies", "server"]);
    assert.equal(chiamateLlm(sc), 2, "due chiamate al modello per contatto: l'email e l'etichetta");
    for (const t of sc.lead.tappe) { assert.ok(sc.colonna_flusso.includes(t.file)); assert.ok(t.campo && t.valore && t.spiega); }
    assert.equal(sc.lead.tappe[1].valore, "65");
    assert.equal(sc.lead.tappe.at(-1).valore, "not interested: 0"); assert.ok(sc.lead.tappe.at(-1).spiega.includes("interested 4, not interested 0, call back 1"));
    assert.equal(sc.attesa_lead_secondi, 5); assert.equal(sc.numero_lead, 5);
    assert.deepEqual(fileDi(sc, "requirements").righe.map((r) => r.codice), ["fastapi", "uvicorn", "httpx", "pandas", "requests"]);
    assert.ok(fileDi(sc, "replies").righe[0].codice.includes('"interested" in') && fileDi(sc, "replies").righe[1].codice.includes('"not interested" in'));
    assert.ok(fileDi(sc, "server").righe.some((r) => r.codice.includes("time.sleep(5)")));
    assert.ok(fileDi(sc, "ai").righe.some((r) => r.codice.includes('return ""')));
    assert.ok(fileDi(sc, "scoring").righe.some((r) => r.codice === "QUALIFIED_FROM = 60"));
    for (const f of sc.file) for (const r of f.righe) assert.ok(r.n === null || Number.isInteger(r.n), `${f.id}: n numero o null`);
    // ogni riga con il numero e' davvero quella riga del file del repo; senza numero solo il contenuto della cartella outbox
    for (const f of sc.file) for (const r of f.righe) { if (r.n === null) assert.equal(f.id, "outbox", `${f.id}: riga senza numero`); else rigaVera(assert, f.percorso, r.n, r.codice); }
    for (const i of sc.indizi) for (const m of i.dove.matchAll(/\b(\d+)\b/g)) assert.ok(fileDi(sc, i.richiede[0]).righe.some((r) => r.n === Number(m[1])) || i.richiede[0] === "scoring" && m[1] === "60" || i.richiede[0] === "server" && m[1] === "5", `${i.id}: la riga ${m[1]} citata in «dove» non e' fra quelle mostrate`);
  });

  prova(`[${lingua}] mappa_repo: Decidi tu spiega PRIMA la differenza e poi chiede (B6); risposte non indovinabili`, () => {
    const seg = L.segmenti.find((x) => x.id === "decidi_sintomo");
    const [definizione, esempio, caso] = seg.narrazione;
    const parola = lingua === "it" ? ["risultato", "sintomo", "Esempio"] : ["result", "symptom", "Example"];
    assert.ok(definizione.toLowerCase().includes(parola[0]) && definizione.toLowerCase().includes(parola[1]), "prima la definizione dei due");
    assert.ok(esempio.startsWith(parola[2]), "poi un esempio");
    assert.ok(caso.includes("not interested: 0") && caso.includes("Tullio Lanzi") && caso.includes("Ettore Mainardi"), "poi il caso del repo con i dati che lo smentiscono");
    const ids = sc.risposte_gioco.map((r) => r.id);
    assert.deepEqual(ids, ["risultato", "sintomo"]);
    const sequenza = sc.casi.map((c) => c.migliore);
    for (const m of sequenza) assert.ok(ids.includes(m));
    assert.ok(new Set(sequenza).size > 1, "non sempre la stessa risposta");
    assert.ok(!sequenza.every((m, i) => i === 0 || m !== sequenza[i - 1]), "non un'alternanza perfetta");
    for (const r of ids) { const n = sequenza.filter((x) => x === r).length; assert.ok(n < sequenza.length - 1, `«${r}» per (quasi) tutte fa troppi punti`); }
    for (const c of sc.casi) { for (const f of c.file) fileDi(sc, f); assert.ok(!c.testo.includes("not interested: 0"), "il caso gia' spiegato non e' una domanda"); }
    const tutte = Object.fromEntries(sc.casi.map((c) => [c.id, c.migliore]));
    assert.equal(verifica(sc, { scelte: tutte }).giuste, sc.casi.length);
    assert.ok(verifica(sc, { scelte: {} }).righe.every((r) => r.esito === "vuoto"));
    assert.equal(verifica(sc, { scelte: { k1: "risultato" } }).sintesi, kit.riempi(T.ver_punteggio_1, { totali: sc.casi.length }));
    // rivelazione a comando (B5): i tre nomi del comando esistono e la frase di avanzamento ha i suoi segnaposto
    for (const k of ["controlla", "prossima", "rivelate_tutte"]) assert.ok(E[k], k);
    assert.ok(kit.riempi(T.rivelate, { n: 1, totale: sc.casi.length }).includes(E.prossima));
  });

  prova(`[${lingua}] mappa_repo: il formato scelto rende il testo almeno di 13 px reali`, () => {
    assert.equal(sceltaFormato(611, 424), "compatto");
    assert.equal(sceltaFormato(804, 602), "alto");
    for (const [w, hz] of [[611, 424], [611, 523], [714, 602], [804, 602], [788, 782], [1000, 680]]) {
      const vb = FORMATI[sceltaFormato(w, hz)].vb;
      assert.ok(kit.pxReali(kit.TIPO.min_viewbox, { w, h: hz }, vb) >= kit.TIPO.min_px_reali - 0.05, `zona ${w}x${hz}`);
    }
  });

  for (const formato of Object.keys(FORMATI)) for (const vista of ["mappa", "decidi"]) prova(`[${lingua}] mappa_repo (${formato}, ${vista}): testo >= ${kit.TIPO.min_viewbox} unità, dentro i riquadri, senza sovrapposizioni`, () => {
    const VB = FORMATI[formato].vb;
    const riq = geometriaEtichette(sc, kit, formato, vista).map((e) => ({ e, b: riquadroEtichetta(e, kit) }));
    for (const { e, b } of riq) {
      assert.ok(e.px >= kit.TIPO.min_viewbox);
      assert.ok(b.x0 >= 2 && b.x1 <= VB.w - 2 && b.y0 >= 0 && b.y1 <= VB.h, `«${e.testo}» fuori`);
      if (e.riquadro) assert.ok(b.x0 >= e.riquadro.x0 + 4 && b.x1 <= e.riquadro.x1 - 4 && b.y0 >= e.riquadro.y0 && b.y1 <= e.riquadro.y1, `«${e.testo}» esce dal suo riquadro`);
    }
    for (let i = 0; i < riq.length; i++) for (let j = i + 1; j < riq.length; j++) {
      const a = riq[i].b, c = riq[j].b;
      assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), `«${riq[i].e.testo}» tocca «${riq[j].e.testo}»`);
    }
    const Z = zone(sc, formato);
    for (const z of Object.values(Z)) assert.ok(z.x >= 0 && z.y >= 0 && z.x + z.w <= VB.w && z.y + z.h <= VB.h, JSON.stringify(z));
    const chips = sc.file.map((f) => ({ f, c: riquadroChip(sc, kit, f.id, formato) }));
    for (const { f, c } of chips) { const z = Z[f.tappa]; assert.ok(c.x >= z.x + 4 && c.x + c.w <= z.x + z.w - 4 && c.y >= z.y && c.y + c.h <= z.y + z.h, `${f.id} esce dalla zona`); }
    for (let i = 0; i < chips.length; i++) for (let j = i + 1; j < chips.length; j++) {
      const a = chips[i].c, b = chips[j].c;
      assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `${chips[i].f.id} tocca ${chips[j].f.id}`);
    }
    assert.ok(sc.colonna_flusso.length <= righeZonaDestra(formato) - 2, "restano due righe libere per i dati del contatto");
    const rs = riquadroScheda(sc, formato);
    assert.ok(rs.y + rs.h <= VB.h && rs.x + rs.w <= VB.w);
    for (const { f, c } of chips) assert.ok(!(c.x < rs.x + rs.w && rs.x < c.x + c.w && c.y < rs.y + rs.h && rs.y < c.y + c.h), `i dati del contatto coprono ${f.id}`);
  });

  for (const formato of Object.keys(FORMATI)) prova(`[${lingua}] mappa_repo (${formato}): dati del contatto, banda, primo piano e percorsi dentro la scena`, () => {
    const VB = FORMATI[formato].vb;
    const LM = limiti(sc, formato);
    for (const t of sc.lead.tappe) {
      assert.ok(kit.aCapoPx(t.valore, 14, LM.scheda.max, { grassetto: true }).length <= LM.scheda.righe_valore, `dati del contatto: «${t.valore}»`);
      assert.ok(W(t.campo, 14) <= LM.scheda.max && W(sc.lead.nome, 14, { grassetto: true }) <= LM.scheda.max);
    }
    assert.ok(18 + 2 * LM.scheda.interlinea + LM.scheda.interlinea * (LM.scheda.righe_valore - 1) + 4 <= LM.scheda.h, "riquadro dei dati troppo basso");
    for (let i = 0; i < sc.casi.length; i++) for (const r of sc.risposte_gioco) for (const b of ["breve_giusto", "breve_sbagliato", "breve_vuoto"])
      assert.ok(W(`${kit.riempi(T.caso, { n: i + 1 })} · ${r.nome} · ${T[b]}`, 14, { grassetto: true }) <= LM.banda.max, "banda del verdetto");
    assert.ok(W(E.consegna_decidi, 14, { grassetto: true }) <= LM.banda.max, "consegna nella banda");
    assert.ok(W(kit.riempi(T.ver_punteggio, { giuste: 5, totali: 6 }), 14, { grassetto: true }) <= LM.banda.max && W(T.ver_tutto_giusto, 14, { grassetto: true }) <= LM.banda.max);
    for (const f of sc.file) {
      const lente = righeLente(sc, kit, f.id, sc.file.map((x) => x.id), LM.lente.max);
      for (const r of lente.codice) assert.ok(W(r, 14, { mono: true }) + 50 <= LM.lente.max + 8, `primo piano ${f.id}: «${r}»`);
      assert.ok(W(lente.titolo, 15, { mono: true, grassetto: true }) + 140 <= LM.lente.max + 40, f.id);
      assert.ok(lente.altezza <= LM.lente.h, `primo piano ${f.id} troppo alto (${lente.altezza} > ${LM.lente.h})`);
    }
    const percorsi = [...percorsoLead(sc, kit, formato).tratti.flat(), ...sc.lead.tappe.filter((t) => t.chiama_llm).flatMap((t) => filoLlm(sc, kit, t.file, formato))];
    for (const seg of percorsi) { const tr = kit.tracciato([seg]); for (let k = 0; k <= 20; k++) { const p = tr.punto(k / 20); assert.ok(p.x >= 4 && p.x <= VB.w - 4 && p.y >= 4 && p.y <= VB.h - 4, `percorso fuori: ${JSON.stringify(p)}`); } }
  });

  prova(`[${lingua}] mappa_repo: nessun segnaposto aperto, plurali corretti, nessuna sigla di fonte e nessun nome del repo vecchio`, () => {
    for (const k of ["tappe_fatte", "salti"]) assert.ok(!/\b1 zone\b|\b1 zones\b/.test(conNumero(T, k, { n: 1 })), k);
    const testi = tuttiITesti([L.titolo, L.sottotitolo, L.segmenti, sc.casi, sc.indizi, sc.lead, sc.file.map((f) => f.nota)]);
    for (const t of testi) assert.ok(String(t).trim() && !/\{\w+\}/.test(t), t);
    const visibile = tuttiITesti([L.titolo, L.sottotitolo, L.segmenti, sc]).join("\n");
    assert.ok(!/\[[A-Z0-9][A-Z0-9-]+\]/.test(visibile), "sigla di fonte nel testo visibile");
    assert.ok(grezza.fonti.length > 0 && !("fonti" in sc), "le fonti stanno solo nel campo interno");
  });
}
