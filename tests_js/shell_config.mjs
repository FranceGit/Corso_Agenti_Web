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
//  6. le parti nuove sono spegnibili: coriandoli dello spicchio e dell'unita', briefing, chiusura, ponte passano da acceso("...").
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
const CHIAVI_CONTRATTO = ["colori_anelli", "colori_stati", "coriandoli", "celebrazione", "icone_esito", "briefing_ingresso", "chiusura_unita", "ponte_esercizio"];
const INTERRUTTORI = ["celebrazione.su_spicchio", "celebrazione.su_unita", "briefing_ingresso.attivo", "chiusura_unita.attiva", "ponte_esercizio.attivo", "cornice.attiva"];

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

prova("CSS: ogni var(--x) usata da app.js e' dichiarata in webapp/app.css", () => {
  const dichiarate = new Set([...appCss.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  // le variabili che app.js stesso scrive nello stile in linea (es. --colore-unita) contano come dichiarate
  for (const m of codice.matchAll(/["`](--[\w-]+):/g)) dichiarate.add(m[1]);
  const usate = [...new Set([...codice.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))];
  assert.deepEqual(usate.filter((v) => !dichiarate.has(v)), []);
});

console.log(`\n${prove} prove superate, ${fallite.length} fallite${fallite.length ? ": " + fallite.join(" | ") : ""}`);
process.exit(fallite.length ? 1 : 0);
