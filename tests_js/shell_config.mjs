// OFFICINA-V3 (piano B6, AUDIT_CORSO_v01 §3.8): la shell non scrive valori di presentazione nel codice.
// Uso, dalla radice del progetto:  node tests_js/shell_config.mjs   (Node puro, senza jsdom)
//
// Controlla webapp/app.js (commenti esclusi, stringhe e modelli comprese):
//  1. nessun colore esadecimale (#rgb ... #rrggbbaa): i colori stanno in config (presentazione.*) o nel tema (app.css :root);
//  2. nessuno dei numeri dei coriandoli di prima (140 pezzi, 2600 ms) e nessuna emoji (le icone degli esiti stanno in
//     config presentazione.icone_esito; nemmeno altre emoji sfuggite);
//  3. ogni chiave letta con pres("...") esiste in config/piattaforma.json -> presentazione (stesso percorso puntato) e
//     ogni chiave minima del contratto (PIANO_IMPLEMENTAZIONE_v01 §2.4) e' letta da app.js;
//  4. ogni testo t("...") usato da app.js esiste in config/interfaccia.json, in tutte le lingue, non vuoto;
//  5. ogni variabile CSS var(--x) usata da app.js e' dichiarata in webapp/app.css;
//  6. le parti nuove sono spegnibili: coriandoli dello spicchio e dell'unita', briefing, chiusura, ponte passano da acceso("...");
//  7. V4-REGOLE (decisioni di France del 22/11/2026): danno senza numero se presentazione.danno_salute.mostra_numero e' spento,
//     nessun punto mostra la risposta giusta quando il server non la manda, celebrazione del percorso completo, pillole e
//     unita' chiuse con il motivo in chiaro in barra laterale, mappa, legenda, riquadro, briefing e chiusura d'unita';
//  8. PROTEZIONI P4, filigrana visibile: lo strato nasce solo dal campo filigrana del server (nessun testo ne' valore di
//     disegno nella shell), e' aria-hidden e senza tabindex, la pagina d'accesso lo toglie; in app.css non riceve clic
//     ne' selezione, sta fuori dal flusso (fixed), non e' animato, in stampa copre la pagina con l'opacita' di stampa.
// Codice d'uscita 0 = tutto verde, 1 = almeno una prova fallita.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Eccezioni dichiarate (valore -> motivo). Oggi nessuna: anche i neutri del tratteggio «in preparazione» stanno in app.css.
const ECCEZIONI_COLORI = new Map([]);
const NUMERI_VIETATI = [140, 2600];  // pezzi e durata dei coriandoli prima di OFFICINA-V3: ora presentazione.coriandoli
// chiavi minime del blocco presentazione (contratto §2.4) che la shell deve leggere
const CHIAVI_CONTRATTO = ["colori_anelli", "colori_stati", "coriandoli", "celebrazione", "icone_esito", "briefing_ingresso", "chiusura_unita", "ponte_esercizio", "danno_salute"];
const INTERRUTTORI = ["celebrazione.su_spicchio", "celebrazione.su_unita", "celebrazione.su_percorso", "briefing_ingresso.attivo", "chiusura_unita.attiva", "ponte_esercizio.attivo", "ponte_esercizio.rimando_guidato", "cornice.attiva", "danno_salute.mostra_numero", "bibliografia.visibile"];

const leggi = (...p) => fs.readFileSync(path.join(RADICE, ...p), "utf8");
const appJs = leggi("webapp", "app.js");
const appCss = leggi("webapp", "app.css");
const config = JSON.parse(leggi("config", "piattaforma.json"));
const interfaccia = JSON.parse(leggi("config", "interfaccia.json"));

/** Toglie i commenti // e /* *\/ fuori da stringhe, modelli e espressioni regolari (lunghezza e righe conservate). */
function senzaCommenti(src) {
  let out = "";
  let i = 0;
  let ultimoSignificativo = "";
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "/") { while (i < src.length && src[i] !== "\n") { out += " "; i++; } continue; }
    if (c === "/" && d === "*") {
      out += "  "; i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) { out += src[i] === "\n" ? "\n" : " "; i++; }
      out += "  "; i += 2; continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const q = c; out += c; i++;
      while (i < src.length && src[i] !== q) { if (src[i] === "\\") { out += src[i]; i++; } out += src[i]; i++; }
      out += src[i] || ""; i++; ultimoSignificativo = q; continue;
    }
    // espressione regolare: «/» dove non puo' esserci una divisione (dopo ( , = : [ ! & | ? { } ; o a inizio riga)
    if (c === "/" && /^$|[(,=:[!&|?{};]/.test(ultimoSignificativo)) {
      out += c; i++;
      let classe = false;
      while (i < src.length && (src[i] !== "/" || classe)) {
        if (src[i] === "\\") { out += src[i]; i++; } else if (src[i] === "[") classe = true; else if (src[i] === "]") classe = false;
        out += src[i]; i++;
      }
      out += src[i] || ""; i++; ultimoSignificativo = "/"; continue;
    }
    out += c;
    if (!/\s/.test(c)) ultimoSignificativo = c;
    i++;
  }
  return out;
}

let prove = 0;
const fallite = [];
function prova(nome, fn) {
  try { fn(); prove += 1; console.log(`OK  ${nome}`); } catch (e) { fallite.push(nome); console.log(`NO  ${nome}\n    ${e.message.split("\n").join("\n    ")}`); }
}
const riga = (src, indice) => src.slice(0, indice).split("\n").length;

const codice = senzaCommenti(appJs);

prova("lo spoglia-commenti conserva il codice (stessa lunghezza, stesse righe, URL nelle stringhe intatti)", () => {
  assert.equal(codice.length, appJs.length);
  assert.equal(codice.split("\n").length, appJs.split("\n").length);
  assert.ok(codice.includes('"http://www.w3.org/2000/svg"'), "una stringa con // non deve essere scambiata per un commento");
  const campione = senzaCommenti('const a = "#fff"; // #000\n/* #111 */ const r = /\\/api\\//; const b = `#222`;');
  assert.ok(campione.includes("#fff") && campione.includes("#222") && !campione.includes("#000") && !campione.includes("#111"));
});

prova("app.js: nessun colore esadecimale fuori dai commenti (eccezioni dichiarate in testa alla prova)", () => {
  const trovati = [...codice.matchAll(/#[0-9a-fA-F]{3,8}\b/g)]
    .filter((m) => !ECCEZIONI_COLORI.has(m[0].toLowerCase()))
    // non e' un colore un id di un frammento usato come riferimento SVG (url(#g-...)) ne' un selettore (#principale)
    .filter((m) => !/[g-zG-Z_-]/.test(codice.slice(m.index + 1, m.index + 12).split(/[^\w-]/)[0]))
    .map((m) => `riga ${riga(codice, m.index)}: ${m[0]}`);
  assert.deepEqual(trovati, []);
});

prova(`app.js: nessuno dei numeri dei coriandoli di prima (${NUMERI_VIETATI.join(", ")})`, () => {
  const trovati = NUMERI_VIETATI.flatMap((n) => [...codice.matchAll(new RegExp(`\\b${n}\\b`, "g"))].map((m) => `riga ${riga(codice, m.index)}: ${n}`));
  assert.deepEqual(trovati, []);
});

prova("app.js: nessuna emoji (le icone degli esiti di presentazione.icone_esito, ne' altre)", () => {
  assert.ok(config.presentazione && config.presentazione.icone_esito, "config/piattaforma.json: manca presentazione.icone_esito");
  const icone = Object.entries(config.presentazione.icone_esito).filter(([k]) => !k.startsWith("_")).map(([, v]) => v);
  assert.ok(icone.length >= 6, "presentazione.icone_esito: attese almeno le 6 icone del contratto");
  const delleIcone = icone.filter((e) => codice.includes(e)).map((e) => `icona di config scritta nel codice: ${e}`);
  const altre = [...codice.matchAll(/\p{Extended_Pictographic}/gu)].map((m) => `riga ${riga(codice, m.index)}: ${m[0]}`);
  assert.deepEqual([...delleIcone, ...altre], []);
});

prova("presentazione: ogni pres(\"...\") e acceso(\"...\") di app.js esiste in config; ogni chiave del contratto e' letta", () => {
  const P = config.presentazione;
  assert.ok(P && typeof P === "object", "config/piattaforma.json: manca il blocco presentazione");
  const usate = [...new Set([...codice.matchAll(/\b(?:pres|acceso)\("([\w.]+)"\)/g)].map((m) => m[1]))];
  assert.ok(usate.length > 0, "app.js non legge nessuna chiave di presentazione");
  const mancanti = usate.filter((p) => {
    let v = P;
    for (const k of p.split(".")) { if (v === null || typeof v !== "object" || !(k in v)) return true; v = v[k]; }
    return false;
  });
  assert.deepEqual(mancanti, [], "chiavi lette da app.js ma assenti in config presentazione");
  const nonLette = CHIAVI_CONTRATTO.filter((k) => !usate.some((p) => p === k || p.startsWith(`${k}.`)));
  assert.deepEqual(nonLette, [], "chiavi del contratto §2.4 che app.js non legge");
  for (const k of CHIAVI_CONTRATTO) assert.ok(k in P, `config presentazione: manca ${k}`);
  for (const k of Object.keys(P).filter((x) => !x.startsWith("_"))) assert.ok(`_why_${k}` in P || (P[k] && typeof P[k] === "object" && "_why" in P[k]) || "_why" in P, `config presentazione.${k} senza _why`);
});

prova("presentazione: le parti nuove sono spegnibili (interruttori letti con acceso)", () => {
  for (const k of INTERRUTTORI) {
    assert.match(codice, new RegExp(`acceso\\("${k.replace(".", "\\.")}"\\)`), `${k} non governa la sua parte`);
    let v = config.presentazione;
    for (const x of k.split(".")) v = v && v[x];
    assert.equal(typeof v, "boolean", `config presentazione.${k}: atteso un booleano`);
  }
  // i coriandoli: quelli dello spicchio solo con su_spicchio, quelli dell'unita' solo con su_unita
  assert.match(codice, /if \(superato && acceso\("celebrazione\.su_spicchio"\)\) coriandoli\(\);/);
  // (un ridisegno della chiusura per cambio di lingua non rilancia i coriandoli)
  assert.match(codice, /if \(!ridisegno && acceso\("celebrazione\.su_unita"\)\) coriandoli\(\);/);
  // cornice visibile (legenda della mappa e gancio nella testata) governata da cornice.attiva
  assert.match(codice, /function corniceVisibile\(\) \{\s*return S\.livello === 2 && Boolean\(S\.cornice\) && acceso\("cornice\.attiva"\);/);
  assert.match(codice, /const unita = corniceVisibile\(\) \?/, "legenda della mappa non governata da cornice.attiva");
  assert.match(codice, /const ct = cp && corniceVisibile\(\) \? cp : null;/, "testata della pillola non governata da cornice.attiva");
  // quantita', durata e colori dei coriandoli dalla config
  assert.match(codice, /pres\("coriandoli"\)/);
  assert.match(codice, /length: cfg\.pezzi/);
  assert.match(codice, /< cfg\.durata_ms/);
});

prova("testi: ogni t(\"...\") di app.js esiste in config/interfaccia.json in tutte le lingue, non vuoto", () => {
  const lingue = config.lingue.disponibili;
  const chiavi = [...new Set([...codice.matchAll(/\bt\("(\w+)"\s*[,)]/g)].map((m) => m[1]))];
  const problemi = [];
  for (const k of chiavi) {
    if (!(k in interfaccia)) { problemi.push(`${k}: assente`); continue; }
    for (const l of lingue) if (!interfaccia[k][l] || !String(interfaccia[k][l]).trim()) problemi.push(`${k}.${l}: vuoto o assente`);
  }
  // testi nuovi del piano (§4 B2-B5, B7): devono esserci e servire
  for (const k of ["briefing_titolo", "briefing_durata", "briefing_progetto", "briefing_inizia", "briefing_mappa", "come_funziona_officina",
    "ponte_esercizio", "unita_completata", "unita_fatto", "unita_sai_fare", "unita_prossimo", "unita_pezzo", "unita_prossima_apri", "ripasso_stessa_domanda",
    "unita_concetto_valore", "unita_concetto_non_allenato", "chiusura_non_disponibile"]) {
    if (!chiavi.includes(k)) problemi.push(`${k}: testo del piano non usato da app.js`);
  }
  for (const l of lingue) {
    if (!/\{minuti\}/.test(interfaccia.briefing_durata[l]) || !/\{unita\}/.test(interfaccia.briefing_durata[l]) || !/\{pillole\}/.test(interfaccia.briefing_durata[l])) problemi.push(`briefing_durata.${l}: servono {minuti}, {unita}, {pillole}`);
    if (!/\{n\}/.test(interfaccia.ponte_esercizio[l])) problemi.push(`ponte_esercizio.${l}: serve {n}`);
    if (!/\{tappa\}/.test(interfaccia.unita_pezzo[l])) problemi.push(`unita_pezzo.${l}: serve {tappa}`);
  }
  assert.deepEqual(problemi, []);
});

prova("viste nuove: stato degli esercizi riletto, chiusura senza ripieghi muti, accessibilita' di titoli e barre", () => {
  // lo stato «superato» degli esercizi si rilegge uscendo dalla pagina degli esercizi (verifica fatta li')
  assert.match(codice, /if \(S\.vistaDisegnata === "esercizi" && S\.vista !== "esercizi"\) S\.eserciziStato = null;/);
  // cambio di lingua sulla chiusura: stesso risultato del percorso, nessun coriandolo nuovo
  assert.match(codice, /disegnaChiusuraUnita\(S\.pid, S\.chiusuraRp, \{ ridisegno: true \}\)/);
  assert.match(codice, /S\.chiusuraRp = rp \|\| null;/);
  // unita' non trovata: errore esplicito a schermo (testo d'interfaccia), mai un return muto
  assert.match(codice, /if \(!u\) \{[\s\S]{0,400}t\("chiusura_non_disponibile"/);
  // focus sul titolo della vista all'apertura di briefing e chiusura
  for (const id of ["briefing-titolo", "chiusura-titolo"]) {
    assert.match(codice, new RegExp(`tabindex: "-1", id: "${id}"`), `${id} senza tabindex -1`);
    assert.match(codice, new RegExp(`getElementById\\("${id}"\\)[^;]*\\.focus\\(|const titolo = document\\.getElementById\\("${id}"\\);\\s*if \\(titolo\\) titolo\\.focus\\(`), `focus su ${id} assente`);
  }
  // barre dei concetti: progressbar con valore e testo visibile accanto
  assert.match(codice, /role: "progressbar", "aria-labelledby": idNome, "aria-valuemin": "0", "aria-valuemax": "100",\s*"aria-valuenow": String\(quota\), "aria-valuetext": valore/);
  assert.match(codice, /h\("span", \{ class: "chiusura-concetto-valore" \}, valore\)/);
});

prova("V4-REGOLE: danno senza numero, risposta giusta mai inventata, celebrazione del percorso (A.1.1, A.3.1, A.3.5)", () => {
  // il numero del danno (chip nell'esito, numero volante e scossa accanto alla barra) solo con danno_salute.mostra_numero
  assert.match(codice, /e\.danno && acceso\("danno_salute\.mostra_numero"\) \? h\("span", \{ class: "danno-chip" \}/);
  assert.match(codice, /const numeroDanno = delta < 0 && acceso\("danno_salute\.mostra_numero"\);/);
  assert.match(codice, /if \(delta > 0 \|\| numeroDanno\) \{/);
  assert.match(codice, /if \(numeroDanno\) \{ box\.classList\.remove\("colpita"\)/);
  assert.equal([...codice.matchAll(/danno-chip/g)].length, 1, "un solo punto disegna il chip del danno");
  // risposta giusta: nell'esito solo se c'e' risposta_corretta, nel riepilogo solo se c'e' risposta_giusta, in «rivedi» solo
  // se c'e' posizione_corretta (con «solo il perche'» il server non le manda: mai un ripiego che le ricostruisca)
  assert.match(codice, /if \(e\.risposta_corretta\) parti\.push\(h\("p", \{ id: "riscontro-giusta" \}/);
  assert.match(codice, /L\.risposta_giusta !== undefined \? h\("p"/);
  assert.match(codice, /!v\.corretta && v\.posizione_corretta !== undefined \? h\("p", \{ id: "rivedi-giusta" \}/);
  assert.match(codice, /const classe = v\.posizione_corretta !== undefined && o\.posizione === v\.posizione_corretta \? "giusta"/);
  assert.match(codice, /L\.perche !== undefined \? h\("p", \{\}, h\("span", \{ class: "etichetta" \}, t\("perche"\)\), L\.perche\) : null/);
  assert.match(codice, /R\.riscontro_dopo_errore === "solo_perche" \? t\("riepilogo_spiega_solo_perche"\) : t\("riepilogo_spiega"\)/);
  // celebrazione: il percorso completo si celebra anche con su_spicchio spento (livello 1: nessuna chiusura di modulo)
  assert.match(codice, /else if \(rp && acceso\("celebrazione\.su_percorso"\)\) coriandoli\(\);/);
  assert.match(codice, /else if \(!ridisegno && rp && acceso\("celebrazione\.su_percorso"\)\) coriandoli\(\);/);
  assert.equal(config.presentazione.celebrazione.su_spicchio, false, "decisione A.3.1: coriandoli non a ogni spicchio");
  assert.equal(config.presentazione.danno_salute.mostra_numero, false, "decisione A.3.5: numero del danno nascosto");
  assert.equal(config.domande.riscontro_dopo_errore, "solo_perche", "decisione A.1.1: dopo un errore solo il perche'");
});

prova("V4-REGOLE: pillole e unita' chiuse si vedono come tali, con il motivo, ovunque (A.3.2)", () => {
  // nessuna porta decisa dall'anello intero: ogni pillola usa il suo apribile/sbloccato
  assert.doesNotMatch(codice, /disabled: !a\.sbloccato/);
  assert.doesNotMatch(codice, /if \(a\.sbloccato\) apriPillola/);
  assert.match(codice, /disabled: !s\.apribile,/, "barra laterale: pillola chiusa disabilitata (salvo deroga alpha)");
  assert.match(codice, /!s\.sbloccato \? h\("small", \{ class: "motivo-pillola" \}, motivoChiusura\(s\.si_apre_dopo\)\)/, "barra laterale: motivo della pillola");
  assert.match(codice, /rigaChiusura\(ms\.si_apre_dopo, "motivo-unita"\)/, "barra laterale: motivo dell'unita'");
  assert.match(codice, /path\.setAttribute\("tabindex", s\.apribile \? "0" : "-1"\);/, "mappa: spicchio chiuso non raggiungibile");
  assert.match(codice, /const apri = \(\) => \{ if \(s\.apribile\) apriPillola\(s\.pillola\); \};/);
  assert.match(codice, /tip\.textContent = `\$\{codiceVoce\(\{ id: s\.pillola, codice: s\.codice \}\)\} · \$\{s\.titolo\} — \$\{statoTesto\}`;/, "mappa: motivo nel suggerimento (con il codice visibile, V5 A9)");
  assert.match(codice, /rigaChiusura\(ms\.si_apre_dopo, "voce-cornice-motivo"\)/, "legenda: motivo dell'unita'");
  assert.match(codice, /rigaChiusura\(ms\.si_apre_dopo, "briefing-chiusa"\)/, "briefing: motivo dell'unita'");
  assert.match(codice, /h\("p", \{ id: "riquadro-chiusa" \}, rigaChiusura\(ms\.si_apre_dopo, "", true\)\)/, "riquadro dell'unita': motivo");
  assert.match(codice, /h\("p", \{ id: "chiusura-prossima-chiusa" \}, rigaChiusura\(ms\.si_apre_dopo, "", true\)\)/, "chiusura d'unita': motivo della prossima");
  assert.match(codice, /primaProssima && primaProssima\.apribile \? h\("button", \{ class: "btn btn-primario", id: "chiusura-prossima"/, "chiusura: niente pulsante morto");
  assert.match(codice, /disabled: !prima\.apribile/, "riquadro: pulsante secondo la pillola");
  assert.match(codice, /sp && !sp\.sbloccato \? h\("span", \{ class: "alpha-chiusa", id: "alpha-chiusa"/, "alpha: aperta per il collaudo, dichiarato");
  for (const k of ["si_apre_dopo", "si_apre_dopo_unita", "si_apre_dopo_anello", "pillola_chiusa", "aperta_collaudo", "riepilogo_spiega_solo_perche"]) {
    assert.match(codice, new RegExp(`t\\("${k}"`), `testo ${k} non usato da app.js`);
  }
  for (const l of config.lingue.disponibili) assert.match(interfaccia.si_apre_dopo[l], /\{elenco\}/, `si_apre_dopo.${l}: serve {elenco}`);
});

// ---------------------------------------------------------------- V4 INTEGRAZIONE-2: funzioni vere estratte da app.js
/** Sorgente di una funzione dichiarata in app.js (function nome(...) { ... } fino alla graffa che la chiude). */
function sorgenteFunzione(nome) {
  const inizio = appJs.search(new RegExp(`^(async )?function ${nome}\\(`, "m"));
  assert.ok(inizio >= 0, `app.js: funzione ${nome} non trovata`);
  let i = appJs.indexOf("{", appJs.indexOf(")", inizio)), profondita = 0;
  for (; i < appJs.length; i++) {
    if (appJs[i] === "{") profondita++;
    if (appJs[i] === "}" && --profondita === 0) return appJs.slice(inizio, i + 1);
  }
  throw new Error(`app.js: funzione ${nome} non chiusa`);
}
/** Ambiente minimo della shell (testi dell'interfaccia veri in italiano, avvisi raccolti) con le funzioni estratte. */
function ambienteShell(nomi, S) {
  const avvisi = [];
  const errori = [];
  const testi = Object.fromEntries(Object.entries(interfaccia).filter(([k]) => !k.startsWith("_")).map(([k, v]) => [k, v.it]));
  const corpo = `${sorgenteFunzione("t")}\n${nomi.map(sorgenteFunzione).join("\n")}\nreturn { ${nomi.join(", ")} };`;
  const S2 = { testi, ...S };
  const fabbrica = new Function("S", "avvisa", "console", "mancantiSegnalati", "h", "icona", "apriPillola", corpo);
  const finti = { error: (...a) => errori.push(a.join(" ")) };
  const h = (tag, attr, ...figli) => ({ tag, attr: attr || {}, figli: figli.flat().filter((f) => f !== null && f !== undefined && f !== false) });
  const fn = fabbrica(S2, (testo, tipo) => avvisi.push({ testo, tipo }), finti, new Set(), h, (n) => ({ icona: n }), () => {});
  return { fn, avvisi, errori, S: S2 };
}
const testoDi = (nodo) => (typeof nodo === "string" ? nodo : nodo && nodo.figli ? nodo.figli.map(testoDi).join("") : "");

prova("V4 INTEGRAZIONE-2: errore() mostra indirizzo e stato (testi errore_http*), mai «Not Found» nudo", () => {
  const { fn, avvisi } = ambienteShell(["testoErrore", "errore"], {});
  fn.errore({ ok: false, status: 404, dati: { detail: "Not Found" }, metodo: "GET", indirizzo: "/api/presentazione" });
  fn.errore({ ok: false, status: 409, dati: { errore: "pillola_bloccata", messaggio: "la pillola PO2.1 si apre dopo" }, metodo: "POST", indirizzo: "/api/officina/spicchi/PO2.1/inizia" });
  fn.errore({ ok: false, status: 422, dati: { detail: [{ loc: ["body", "posizione"] }] }, metodo: "POST", indirizzo: "/api/risposta?lingua=it" });
  fn.errore({ ok: false, status: 500, dati: {}, metodo: "GET", indirizzo: "/api/stato" });
  const [a, b, c, d] = avvisi.map((x) => x.testo);
  assert.equal(a, `Errore: la richiesta GET /api/presentazione ha risposto 404${interfaccia.errore_http_rotta_assente.it}`);
  assert.ok(!a.includes('"Not Found"') && !a.includes("Not Found"), a);
  assert.equal(b, "Errore: la richiesta POST /api/officina/spicchi/PO2.1/inizia ha risposto 409: la pillola PO2.1 si apre dopo");
  assert.equal(c, 'Errore: la richiesta POST /api/risposta?lingua=it ha risposto 422: [{"loc":["body","posizione"]}]');
  assert.equal(d, "Errore: la richiesta GET /api/stato ha risposto 500");
  assert.ok(avvisi.every((x) => x.tipo === "male"));
  // api() restituisce metodo e indirizzo instradato (quello davvero chiamato, anche /api/officina/...)
  assert.match(codice, /return \{ ok: risposta\.ok, status: risposta\.status, dati, metodo, indirizzo: instrada\(url\) \};/);
  for (const l of config.lingue.disponibili) for (const k of ["{metodo}", "{indirizzo}", "{stato}", "{dettaglio}"]) assert.ok(interfaccia.errore_http[l].includes(k), `errore_http.${l}: serve ${k}`);
});

prova("V4 INTEGRAZIONE-2: acceso() non risponde falso in silenzio (chiave mancante o non booleana = avviso)", () => {
  const { fn, avvisi, errori } = ambienteShell(["segnalaMancante", "pres", "acceso"],
    { presentazione: { celebrazione: { su_unita: true, su_spicchio: false, su_percorso: "true" } } });
  assert.equal(fn.acceso("celebrazione.su_unita"), true);
  assert.equal(fn.acceso("celebrazione.su_spicchio"), false);
  assert.equal(avvisi.length, 0, "un interruttore valido non da' avvisi");
  assert.equal(fn.acceso("celebrazione.su_percorso"), false);  // stringa: non e' un booleano
  assert.equal(fn.acceso("celebrazione.su_percorso"), false);  // una volta sola per chiave
  assert.equal(fn.acceso("cornice.attiva"), false);            // chiave assente
  assert.deepEqual(avvisi.map((a) => a.testo), [
    interfaccia.presentazione_tipo_errato.it.replace("{chiave}", "presentazione.celebrazione.su_percorso"),
    interfaccia.presentazione_mancante.it.replace("{chiave}", "presentazione.cornice.attiva"),
  ]);
  assert.equal(errori.length, 2);
  // presentazione non caricata: avviso «presentazione», falso
  const vuoto = ambienteShell(["segnalaMancante", "pres", "acceso"], { presentazione: null });
  assert.equal(vuoto.fn.acceso("celebrazione.su_unita"), false);
  assert.equal(vuoto.avvisi.length, 1);
});

prova("V4 INTEGRAZIONE-2: prossima unita' consigliata, una sola, evidenziata (riquadro, spicchio, legenda)", () => {
  // V5 (A9): il testo mostra il codice visibile («O1 · Approfondimento A»), mai l'id interno; data-pillola resta l'id
  const percorso = { consigliata: { attiva: true, criterio: "ordine_corso", pillola: "PO1.1", codice: "O1 · Approfondimento A", titolo: "Immagini e container", modulo: "O1", titolo_modulo: "Docker da vicino" } };
  const { fn, avvisi } = ambienteShell(["segnalaMancante", "codiceVoce", "consigliata", "riquadroConsigliata"], { percorso });
  const c = fn.consigliata();
  assert.equal(c.pillola, "PO1.1");
  const r = fn.riquadroConsigliata(c);
  assert.equal(r.attr.id, "consigliata");
  assert.equal(r.attr["data-pillola"], "PO1.1");
  const testo = testoDi(r);
  assert.ok(testo.includes(interfaccia.consigliata_titolo.it), testo);
  assert.ok(testo.includes("O1 «Docker da vicino», dalla pillola O1 · Approfondimento A «Immagini e container»"), testo);
  assert.ok(testo.includes(interfaccia.consigliata_apri.it.replace("{pillola}", "O1 · Approfondimento A")), testo);
  assert.ok(!testo.includes("PO1.1"), "l'id interno non si vede");
  assert.equal(fn.riquadroConsigliata(null), null);
  assert.equal(avvisi.length, 0);
  // spenta o finita: niente riquadro, nessun avviso
  for (const altro of [{ ...percorso.consigliata, attiva: false, pillola: null }, { ...percorso.consigliata, pillola: null }]) {
    const a = ambienteShell(["consigliata"], { percorso: { consigliata: altro } });
    assert.equal(a.fn.consigliata(), null);
    assert.equal(a.avvisi.length, 0);
  }
  // campo assente (server di un'altra versione): avviso esplicito, una volta
  const vecchio = ambienteShell(["consigliata"], { percorso: {} });
  assert.equal(vecchio.fn.consigliata(), null);
  assert.equal(vecchio.fn.consigliata(), null);
  assert.deepEqual(vecchio.avvisi.map((a) => a.testo), [interfaccia.consigliata_mancante.it]);
  // resa sulla mappa: riquadro sopra la legenda, spicchio marcato, voce della legenda marcata con il distintivo
  assert.match(codice, /h\("p", \{\}, t\("mappa_spiega"\)\),\s*riquadroConsigliata\(cons\),/);
  assert.match(codice, /const eConsigliata = Boolean\(cons\) && cons\.pillola === s\.pillola;/);
  assert.match(codice, /`spicchio \$\{[^`]*\} \$\{eConsigliata \? "consigliata" : ""\}`/);
  assert.match(codice, /const eConsigliata = Boolean\(cons\) && a\.spicchi\.some\(\(x\) => x\.modulo === cons\.modulo\);/);
  assert.equal([...codice.matchAll(/riquadroConsigliata\(/g)].length, 2, "il riquadro si disegna in un solo punto");
  assert.match(appCss, /\.mappa-svg \.spicchio\.consigliata \{/);
  assert.match(appCss, /prefers-reduced-motion: reduce\) \{ \.mappa-svg \.spicchio\.consigliata \{ animation: none; \}/);
});

prova("V4 INTEGRAZIONE-2: livello 2 dopo un livello 1 sbagliato (A.3.3): niente perche' anticipato, perche' del livello 1 dopo", () => {
  assert.equal(config.domande.l2_dopo_l1_errata, true, "decisione A.3.3: livello 2 anche dopo un livello 1 sbagliato");
  assert.match(codice, /if \(e\.prossimo !== "livello2"\) parti\.push\(h\("p", \{\}, h\("span", \{ class: "etichetta" \}, t\("perche"\)\), e\.perche\)\);/);
  assert.match(codice, /if \(e\.perche_livello1 !== undefined\) parti\.push\(h\("p", \{ id: "riscontro-perche-l1" \}/);
  assert.match(codice, /giusta \? t\("ora_il_perche"\) : t\("ora_il_perche_dopo_errore"\)/);
});

prova("V5 (A9): codici visibili ovunque, nucleo prima e approfondimenti dopo sotto la loro intestazione, mai l'id interno", () => {
  const sp = (pillola, codice, fascia) => ({ pillola, codice, fascia, titolo: `T ${pillola}`, stato: "da_iniziare", sbloccato: true, apribile: true, modulo: "O1", titolo_modulo: "Docker", ha_lezione: true, si_apre_dopo: null });
  // ordine «sbagliato» in arrivo: la shell mette comunque il nucleo prima
  const spicchi = [sp("PO1.N1", "O1 · 1", "nucleo"), sp("PO1.1", "O1 · Approfondimento A", "bonus"), sp("PO1.N2", "O1 · 2", "nucleo"), sp("PO1.2", "O1 · Approfondimento B", "bonus")];
  const percorso = { anelli: [{ numero: 1, sbloccato: true, spicchi }] };
  const { fn, avvisi } = ambienteShell(["segnalaMancante", "eBonus", "spicchio", "codicePillola", "codiceVoce", "nucleoPoiBonus", "motivoChiusura"], { percorso });
  assert.deepEqual(fn.nucleoPoiBonus(spicchi).map((x) => x.pillola), ["PO1.N1", "PO1.N2", "PO1.1", "PO1.2"]);
  assert.equal(fn.codicePillola("PO1.2"), "O1 · Approfondimento B");
  assert.equal(fn.motivoChiusura({ tipo: "prerequisiti", pillole: [{ id: "PO1.N7", codice: "O1 · 7", titolo: "Due rischi" }], moduli: [] }, true),
    interfaccia.si_apre_dopo.it.replace("{elenco}", "O1 · 7 «Due rischi»"));
  assert.equal(avvisi.length, 0);
  // codice assente: avviso esplicito (mai sostituito in silenzio)
  fn.codicePillola("PO9.9");
  assert.equal(avvisi.length, 1);
  // nessun punto della shell scrive l'id come codice: barra laterale, mappa, testata, riassunto, verifica, chiusura
  for (const vietato of [/h\("span", \{ class: "sigla" \}, s\.pillola\)/, /`\$\{s\.pillola\} · /, /`\$\{c\.id\} · /, /\$\{t\("verifica"\)\} · \$\{q\.pid\}/, /\$\{t\("rivedi_titolo"\)\} · \$\{q\.pid\}/, /\$\{t\("riassunto_titolo"\)\} · \$\{pid\}/, /class: "sigla" \}, x\.pillola\)/, /p\.id \u00ab/])
    assert.doesNotMatch(codice, vietato);
  assert.match(codice, /t\("approfondimenti_gruppo"\)/, "barra laterale: intestazione del gruppo degli approfondimenti");
  // h() appiattisce un solo livello: intestazione e voce vanno date come elenco piatto (flatMap), mai come elenchi annidati
  assert.match(codice, /nucleoPoiBonus\(a\.spicchi\)\.flatMap\(/, "barra laterale: flatMap, altrimenti le voci diventano testo");
  assert.match(codice, /const ordinati = nucleoPoiBonus\(a\.spicchi\);/, "mappa: approfondimenti dopo il nucleo");
  assert.match(codice, /separatore-approfondimenti/, "mappa: confine fra nucleo e approfondimenti");
  assert.match(appCss, /\.laterale \.gruppo-approfondimenti \{/);
  for (const l of config.lingue.disponibili) assert.ok(interfaccia.approfondimenti_gruppo[l] && interfaccia.bonus_legenda[l].includes("O1 · "), l);
});

prova("PILOTA: pillole bonus riconoscibili (etichetta e testo, mai solo colore), punti bonus separati, O0 prima di O1", () => {
  const percorso = { punti_bonus: { attivo: true, punti: 12, pillole_bonus: 4, pillole_bonus_superate: 1 },
    anelli: [{ numero: 0, spicchi: [] }, { numero: 1, spicchi: [] }, { numero: 2, spicchi: [] }] };
  const { fn } = ambienteShell(["eBonus", "distintivoBonus", "riquadroPuntiBonus", "etichettaAnello", "distintivoEsercizio", "provaTuInTreParti"], { percorso, eserciziStato: null });
  assert.equal(fn.eBonus({ fascia: "bonus" }), true);
  assert.equal(fn.eBonus({ fascia: "nucleo" }), false);
  assert.equal(fn.distintivoBonus({ fascia: "nucleo" }), null);
  const d = fn.distintivoBonus({ fascia: "bonus" });
  assert.equal(testoDi(d), interfaccia.bonus_etichetta.it);
  assert.equal(d.attr.title, interfaccia.bonus_spiega.it);
  const r = fn.riquadroPuntiBonus();
  assert.equal(r.attr.id, "punti-bonus");
  assert.ok(testoDi(r).startsWith("12") && testoDi(r).includes(interfaccia.bonus_spiega.it), testoDi(r));
  for (const pb of [{ ...percorso.punti_bonus, attivo: false }, { ...percorso.punti_bonus, pillole_bonus: 0 }]) {
    assert.equal(ambienteShell(["riquadroPuntiBonus"], { percorso: { punti_bonus: pb } }).fn.riquadroPuntiBonus(), null);
  }
  // l'anello 0 (O0) e' l'esterno: l'etichetta va per posizione, non per numero
  assert.equal(fn.etichettaAnello(percorso.anelli[0]), interfaccia.anello_esterno.it);
  assert.equal(fn.etichettaAnello(percorso.anelli[1]), "");
  assert.equal(fn.etichettaAnello(percorso.anelli[2]), interfaccia.anello_interno.it);
  assert.equal(fn.distintivoEsercizio({ esercizio: null }), null);  // O0 senza esercizio numerato
  const pt = fn.provaTuInTreParti({ dove: "Finestra 3 Prova.", fai: ["Premi A.", "Premi B."], guarda: "Guarda C." });
  assert.ok(pt.attr.class.includes("prova-tu"));
  const t3 = testoDi(pt);
  for (const k of ["prova_tu_dove", "prova_tu_fai", "prova_tu_guarda"]) assert.ok(t3.includes(interfaccia[k].it), k);
  assert.ok(t3.includes("Premi A.Premi B.") && t3.includes("Guarda C."), t3);
  // spicchio bonus sulla mappa: classe e testo accessibile (non solo il colore), legenda e testata della pillola
  assert.match(codice, /if \(eBonus\(s\)\) \{ path\.classList\.add\("bonus"\);/);
  assert.match(codice, /eBonus\(s\) \? ` — \$\{t\("bonus_etichetta"\)\}: \$\{t\("bonus_spiega"\)\}`/);
  assert.match(codice, /t\("bonus_legenda"\)/);
  assert.match(codice, /eBonus\(c\) \? h\("p", \{ class: "nota-bonus"/);
  assert.match(appCss, /\.mappa-svg \.spicchio\.bonus \{[^}]*stroke-dasharray/);
});

prova("PUNTEGGIO: rigaPunti() mostra i punti della striscia, la frase dell'esito e la percentuale (testi da config)", () => {
  const esiti = ["l1_giusto_l2_giusto", "l1_errato_l2_giusto", "l1_giusto_l2_errato", "l1_errato_l2_errato", "l2_non_posto"];
  const ps = config.percorso.punti_striscia;
  const massimo = Math.max(...esiti.map((k) => ps[k]));
  for (const lingua of ["it", "en"]) {
    const { fn } = ambienteShell(["formatoPercentuale", "rigaPunti"], { lingua });
    for (const k of esiti) {
      const [punti, pct] = fn.rigaPunti({ punti_striscia: { esito: k, punti: ps[k], massimo }, spicchio: { percentuale: 69.5, soglia: config.percorso.soglia_superamento_spicchio } });
      assert.equal(punti.attr.id, "riscontro-punti");
      assert.equal(testoDi(punti), `${interfaccia.punti_striscia.it.replace("{punti}", ps[k]).replace("{massimo}", massimo)} · ${interfaccia["punti_esito_" + k].it}`);
      assert.equal(pct.attr.id, "riscontro-percentuale");
      // percentuale nel formato della lingua (69,5 / 69.5); soglia in percento intero
      assert.equal(testoDi(pct), interfaccia.punti_scheda_finora.it.replace("{percentuale}", lingua === "it" ? "69,5" : "69.5")
        .replace("{soglia}", Math.round(config.percorso.soglia_superamento_spicchio * 100)));
      assert.ok(!JSON.stringify(punti.attr).includes("male") && !JSON.stringify(pct.attr).includes("male"), "niente rosso sui punti (Bibbia 16)");
    }
  }
  assert.match(codice, /if \(e\.punti_striscia\) parti\.push\(\.\.\.rigaPunti\(e\)\);/);
  assert.match(codice, /t\("punti_su", \{ punti: sp\.punti, massimo: sp\.punti_massimi, percentuale: formatoPercentuale\(sp\.percentuale\)/);
  for (const l of config.lingue.disponibili) for (const k of ["{punti}", "{massimo}", "{percentuale}", "{soglia}"]) assert.ok(interfaccia.punti_su[l].includes(k), `punti_su.${l}: serve ${k}`);
});

prova("PROTEZIONI P4: lo strato della filigrana esiste solo se il server manda il campo; aria-hidden, senza focus", () => {
  const corpo = sorgenteFunzione("montaFiligrana");
  assert.match(corpo, /const f = S\.stato && S\.stato\.filigrana;\s*let strato = document\.getElementById\("filigrana"\);\s*if \(!f\) \{ if \(strato\) strato\.remove\(\); return; \}/);
  assert.match(corpo, /h\("div", \{ id: "filigrana", class: "filigrana", "aria-hidden": "true" \}\)/);
  assert.ok(!/tabindex|tabIndex|focus\(/.test(corpo), "lo strato non deve diventare raggiungibile col tabulatore");
  assert.match(corpo, /document\.body\.append\(strato\)/);  // fuori da #radice
  // testo e valori di disegno: tutti dal campo del server (f.*), nessun numero o colore della shell
  const immagine = sorgenteFunzione("immagineFiligrana");
  for (const campo of ["testo", "colore", "angolo_gradi", "passo_px", "dimensione_carattere_px"]) assert.ok(immagine.includes(`f.${campo}`), `immagineFiligrana non usa f.${campo}`);
  for (const campo of ["opacita", "opacita_stampa"]) assert.ok(corpo.includes(`String(f.${campo})`), `montaFiligrana non usa f.${campo}`);
  assert.ok(!/\b(0\.\d+|220|14|-?30)\b/.test(senzaCommenti(immagine + corpo)), "numeri di disegno scritti nella shell");
  assert.match(sorgenteFunzione("disegnaTutto"), /disegnaPrincipale\(\);\s*montaFiligrana\(\);/);
  assert.match(sorgenteFunzione("mostraAccesso"), /document\.getElementById\("filigrana"\)\?\.remove\(\);/);
  // le chiavi lette dalla shell sono quelle che il server manda (corso/filigrana_visibile.py, vista)
  const server = leggi("corso", "filigrana_visibile.py");
  for (const campo of ["testo", "colore", "opacita", "opacita_stampa", "angolo_gradi", "passo_px", "dimensione_carattere_px"]) assert.ok(server.includes(`"${campo}":`), `il server non manda ${campo}`);
});

prova("PROTEZIONI P4: in app.css lo strato non riceve clic ne' selezione, e' fuori dal flusso, non animato; stampa piu' marcata", () => {
  const regola = appCss.match(/\n\.filigrana \{([^}]*)\}/);
  assert.ok(regola, "app.css: manca la regola .filigrana");
  const r = regola[1];
  for (const atteso of ["position: fixed", "pointer-events: none", "user-select: none", "opacity: var(--filigrana-opacita)", "z-index: var(--filigrana-livello)"]) assert.ok(r.includes(atteso), `.filigrana: manca «${atteso}»`);
  assert.ok(!/animation|transition/.test(r), ".filigrana: nessuna animazione (nulla da fermare con prefers-reduced-motion)");
  assert.ok(!/\.filigrana[^{]*\{[^}]*(animation|transition)/.test(appCss));
  assert.match(appCss, /--filigrana-livello:\s*\d+;/);
  const stampa = appCss.match(/@media print \{\s*\.filigrana \{([^}]*)\}/);
  assert.ok(stampa, "app.css: manca la regola di stampa della filigrana");
  for (const atteso of ["inset: 0 !important", "opacity: var(--filigrana-opacita-stampa)", "print-color-adjust: exact"]) assert.ok(stampa[1].includes(atteso), `stampa: manca «${atteso}»`);
});

prova("CSS: ogni var(--x) usata da app.js e' dichiarata in webapp/app.css", () => {
  const dichiarate = new Set([...appCss.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  // le variabili che app.js stesso scrive nello stile in linea (es. --colore-unita) contano come dichiarate
  for (const m of codice.matchAll(/["`](--[\w-]+):/g)) dichiarate.add(m[1]);
  const usate = [...new Set([...codice.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))];
  assert.deepEqual(usate.filter((v) => !dichiarate.has(v)), []);
});

console.log(`\n${prove} prove superate, ${fallite.length} fallite${fallite.length ? ": " + fallite.join(" | ") : ""}`);
process.exit(fallite.length ? 1 : 0);
