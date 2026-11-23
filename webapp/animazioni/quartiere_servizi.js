// Lezione interattiva "Il quartiere dei servizi" (PO1.4, Officina O1), scritta con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Quattro viste dello stesso compose:
//  - per_nome: una richiesta POST /lead entra dalla porta 127.0.0.1:8000 fino al CRM, che cerca il database: con
//    «db» una bolla DNS risolve il nome e la richiesta arriva alla porta del container; con «localhost» torna nel CRM
//    stesso; con la porta pubblicata sul computer si ferma davanti al db;
//  - reti: due reti (fronte e dati, internal: true); una richiesta da fuori prova a raggiungere il db, il db prova a
//    uscire, il CRM (su entrambe le reti) lo raggiunge: si vede dove rimbalzano;
//  - chiave: come arriva GROQ_API_KEY (scritta nel file, ${VAR:-}, ${VAR:?}, secrets:): la chiave viaggia come un
//    oggetto, finisce nel repository, arriva vuota, ferma compose o diventa un file in /run/secrets solo nel CRM;
//  - log: le righe di log scorrono da stdout di ogni servizio nel terminale di «docker compose logs -f»; un CRM che
//    scrive su file lascia la sua colonna muta.
// Tutti i testi e i dati (nomi, porte, righe di log, indirizzi illustrativi) vengono dallo scenario della lezione.

const COMPONENTE = "quartiere_servizi";
const VISTE = ["per_nome", "reti", "chiave", "log"];
const HOST_DB = ["db", "localhost", "porta_host"];
const RETI_DB = ["dati", "fronte"];
const MODI = ["scritta", "predefinita", "obbligatoria", "segreto"];
const LOG_CRM = ["stdout", "file"];
const AVVII = ["nessuno", "post", "prova", "up", "logs"];
const GRUPPI = ["connessione", "reti", "chiave", "log"];
const SERVIZI_LOG = ["crm", "db", "mailer"];
const PX = { titolo: 16, nome: 15, testo: 15, numero: 28 };
export const VB = { w: 640, h: 400 };

const STILE = `
.lz-${COMPONENTE} .qs-dettagli { display: grid; gap: 4px; margin: 8px 0; }
.lz-${COMPONENTE} .qs-dettagli div { font-family: var(--mono, monospace); font-size: 13px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); overflow-wrap: anywhere; white-space: pre-wrap; }
.lz-${COMPONENTE} .qs-dettagli div.qs-rosso { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); font-weight: 700; }
.lz-${COMPONENTE} .qs-dettagli div.qs-verde { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .qs-dettagli div.qs-grigio { color: var(--ka-tenue); }
.lz-${COMPONENTE} .qs-pratica { margin-top: 12px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .qs-pratica b { display: block; margin-bottom: 2px; color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .qs-attesa { color: var(--ka-tenue); font-size: 14px; }
.lz-${COMPONENTE} .qs-bottone { margin-top: 6px; width: 100%; justify-content: center; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il plurale giusto: con n = 1 usa la chiave <chiave>_1 dello scenario. */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}

/** Dove arriva la connessione del CRM al database secondo l'indirizzo scritto in DATABASE_URL. */
export function connessioneDb(sc, host) {
  if (!HOST_DB.includes(host)) throw new Error(`indirizzo sconosciuto: ${host}`);
  const c = sc.connessione[host];
  return { host, indirizzo: c.indirizzo, dns: host !== "localhost", esito: host === "db" ? "ok" : host === "localhost" ? "se_stesso" : "porta_sbagliata" };
}
/** Le tre richieste della vista reti e dove si fermano: due servizi si parlano solo con una rete in comune; chi sta solo su una rete internal non esce. */
export function provaReti(sc, dbRete, interna) {
  if (!RETI_DB.includes(dbRete) || typeof interna !== "boolean") throw new Error("reti: stato non valido");
  const soloInterna = dbRete === "dati" && interna;
  return [
    { id: "mailer_db", arriva: dbRete === "fronte", ferma: dbRete === "fronte" ? null : "rete" },
    { id: "db_fuori", arriva: !soloInterna, ferma: soloInterna ? "rete" : null },
    { id: "crm_db", arriva: true, ferma: null },
  ];
}
/** Come arriva la chiave secondo il modo scelto e se la fonte (.env o file del segreto) c'è. */
export function viaggioChiave(sc, modo, fonte) {
  if (!MODI.includes(modo)) throw new Error(`modo sconosciuto: ${modo}`);
  if (modo === "scritta") return { esito: "nel_repo", parte: true, env: "piena", segreto: false, repo: true };
  if (modo === "segreto") return fonte ? { esito: "segreto", parte: true, env: "assente", segreto: true, repo: false } : { esito: "fermo_segreto", parte: false, env: "assente", segreto: false, repo: false };
  if (fonte) return { esito: "variabile", parte: true, env: "piena", segreto: false, repo: false };
  return modo === "obbligatoria" ? { esito: "fermo", parte: false, env: "assente", segreto: false, repo: false } : { esito: "vuota", parte: true, env: "vuota", segreto: false, repo: false };
}
/** Le righe di log in ordine di arrivo e dove finiscono (terminale o file del CRM). */
export function righeLog(sc, logCrm) {
  if (!LOG_CRM.includes(logCrm)) throw new Error(`log sconosciuto: ${logCrm}`);
  return sc.log.righe.map((r) => ({ ...r, dove: r.servizio === "crm" && logCrm === "file" ? "file" : "terminale" }));
}

// ------------------------------------------------------------------ geometria (pura)

export const G = {
  // per_nome
  pn: {
    browser: { x: 16, y: 36, w: 120, h: 52 },
    rete: { x: 196, y: 44, w: 432, h: 344 },
    crm: { x: 236, y: 90, w: 184, h: 60 },
    dns: { x: 236, y: 182, w: 196, h: 32 },
    db: { x: 450, y: 280, w: 160, h: 60 },
    nota: { x: 16, y: 196, max: 150 },
  },
  // reti
  rt: {
    fuori: { x: 8, y: 160, w: 126, h: 48 },
    mailer: { x: 170, y: 80, w: 112, h: 60 },
    host: { x: 144, y: 8, w: 492, h: 388 },
    fronte: { x: 156, y: 40, w: 472, h: 150 },
    dati: { x: 156, y: 210, w: 472, h: 178 },
    crm: { x: 300, y: 148, w: 150, h: 104 },
    db: { dati: { x: 470, y: 296, w: 146, h: 60 }, fronte: { x: 470, y: 76, w: 146, h: 60 } },
    nota: { x: 168, y: 300, max: 270 },
  },
  // chiave
  ch: {
    fonte: { x: 16, y: 20, w: 314, h: 64 },
    compose: { x: 16, y: 104, w: 314, h: 118 },
    repo: { x: 16, y: 300, w: 314, h: 88 },
    crm: { x: 392, y: 20, w: 232, h: 168 },
    mailer: { x: 392, y: 226, w: 232, h: 162 },
    nota: { x: 16, y: 260, max: 300 },
  },
  // log
  lg: {
    servizi: { y: 20, h: 100, w: 184, x: [16, 228, 440] },
    terminale: { x: 16, y: 146, w: 608, h: 246 },
    riga0: 206, passo: 26, righe_max: 7,
  },
};
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
const centro = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
/** Tracciati della vista per_nome: ingresso del browser, CRM -> db, giro di localhost. */
export function percorsiPerNome() {
  const P = G.pn;
  const porta = { x: P.rete.x, y: P.crm.y + P.crm.h / 2 };
  const crmS = { x: P.crm.x, y: porta.y };
  const b = { x: P.browser.x + P.browser.w, y: P.browser.y + P.browser.h / 2 };
  const crmGiu = { x: P.crm.x + P.crm.w / 2, y: P.crm.y + P.crm.h };
  const dbSu = { x: P.db.x + P.db.w / 2, y: P.db.y };
  const crmD = { x: P.crm.x + P.crm.w, y: P.crm.y + P.crm.h / 2 };
  return {
    ingresso: [{ cubica: [b, { x: b.x + 40, y: b.y }, { x: porta.x - 40, y: porta.y }, porta] }, { linea: [porta, crmS] }],
    al_db: [{ cubica: [crmGiu, { x: crmGiu.x, y: crmGiu.y + 90 }, { x: dbSu.x, y: dbSu.y - 90 }, dbSu] }],
    giro: [{ cubica: [crmD, { x: crmD.x + 70, y: crmD.y - 50 }, { x: crmD.x + 70, y: crmD.y + 50 }, { x: crmD.x, y: crmD.y + 12 }] }],
  };
}
/** Tracciati della vista reti, secondo la rete del db: mailer -> db, db -> Internet, crm -> db. */
export function percorsiReti(dbRete) {
  const P = G.rt;
  const db = P.db[dbRete];
  const fuori = { x: P.fuori.x + P.fuori.w, y: P.fuori.y + P.fuori.h / 2 };
  const reteDb = dbRete === "dati" ? P.dati : P.fronte;
  const dbS = { x: db.x, y: db.y + db.h / 2 };
  const bordoUscita = { x: reteDb.x, y: dbRete === "dati" ? P.dati.y + 40 : fuori.y - 30 };
  const crmC = centro(P.crm);
  const m = P.mailer;
  const mailer_db = dbRete === "fronte"
    ? [{ cubica: [{ x: m.x + m.w, y: m.y + m.h / 2 }, { x: m.x + m.w + 60, y: m.y + 10 }, { x: dbS.x - 60, y: dbS.y - 20 }, dbS] }]
    : [{ cubica: [{ x: m.x + m.w / 2, y: m.y + m.h }, { x: m.x + m.w / 2, y: m.y + m.h + 30 }, { x: m.x + m.w / 2, y: P.dati.y - 30 }, { x: m.x + m.w / 2, y: P.dati.y }] }, { cubica: [{ x: m.x + m.w / 2, y: P.dati.y }, { x: m.x + m.w / 2, y: P.dati.y + 60 }, { x: dbS.x - 80, y: dbS.y }, dbS] }];
  return {
    mailer_db,
    db_fuori: [{ cubica: [dbS, { x: dbS.x - 120, y: dbS.y }, { x: bordoUscita.x + 80, y: bordoUscita.y }, bordoUscita] }, { cubica: [bordoUscita, { x: bordoUscita.x - 6, y: bordoUscita.y }, { x: fuori.x + 6, y: fuori.y }, fuori] }],
    crm_db: [{ cubica: [{ x: P.crm.x + P.crm.w, y: crmC.y }, { x: P.crm.x + P.crm.w + 30, y: crmC.y }, { x: dbS.x - 40, y: dbS.y }, dbS] }],
  };
}
/** Tracciati della vista chiave: dalla fonte (o dal compose) al CRM, al repository e al mailer. */
export function percorsiChiave() {
  const P = G.ch;
  const f = { x: P.fonte.x + P.fonte.w - 30, y: P.fonte.y + P.fonte.h / 2 };
  const c = { x: P.compose.x + P.compose.w - 30, y: P.compose.y + 40 };
  const crm = { x: P.crm.x + 20, y: P.crm.y + 100 };
  const crmSeg = { x: P.crm.x + 20, y: P.crm.y + 140 };
  const repo = { x: P.repo.x + P.repo.w - 40, y: P.repo.y + P.repo.h / 2 };
  return {
    fonte_compose: [{ cubica: [f, { x: f.x + 30, y: f.y + 20 }, { x: c.x + 30, y: c.y - 30 }, c] }],
    compose_crm: [{ cubica: [c, { x: c.x + 60, y: c.y }, { x: crm.x - 60, y: crm.y }, crm] }],
    fonte_segreto: [{ cubica: [f, { x: f.x + 80, y: f.y }, { x: crmSeg.x - 80, y: crmSeg.y }, crmSeg] }],
    compose_repo: [{ cubica: [c, { x: c.x + 20, y: c.y + 80 }, { x: repo.x + 20, y: repo.y - 60 }, repo] }],
  };
}
/** Riquadro del servizio k nella vista log. */
export function riquadroServizioLog(k) { const s = G.lg.servizi; return { x: s.x[k], y: s.y, w: s.w, h: s.h }; }

/** Etichette fisse di una vista (coordinate, px, riquadro) per il disegno e per le prove geometriche. */
export function geometriaEtichette(sc, kit, vista, s) {
  const E = sc.etichette;
  const out = [];
  if (vista === "per_nome") {
    const P = G.pn;
    out.push({ id: "host", x: 16, y: 24, anchor: "start", testo: E.tuo_computer, px: PX.nome, grassetto: true });
    out.push({ id: "browser", x: P.browser.x + 10, y: P.browser.y + 32, anchor: "start", testo: E.browser, px: PX.nome, grassetto: true, riquadro: box(P.browser) });
    out.push({ id: "rete", x: P.rete.x + 12, y: P.rete.y + 24, anchor: "start", testo: E.rete_progetto, px: PX.testo, grassetto: true, riquadro: box(P.rete) });
    out.push({ id: "crm", x: P.crm.x + 10, y: P.crm.y + 24, anchor: "start", testo: E.servizio_crm, px: PX.nome, grassetto: true, riquadro: box(P.crm) });
    for (const hst of HOST_DB) out.push({ id: `url_${hst}`, x: P.crm.x + 10, y: P.crm.y + 47, anchor: "start", testo: riempi(E.url, { indirizzo: sc.connessione[hst].indirizzo }), px: PX.testo, mono: true, riquadro: box(P.crm), alternativa: "url" });
    out.push({ id: "dns", x: P.dns.x + 10, y: P.dns.y + 21, anchor: "start", testo: sc.connessione.dns, px: PX.testo, mono: true, grassetto: true, riquadro: box(P.dns) });
    out.push({ id: "db", x: P.db.x + 10, y: P.db.y + 24, anchor: "start", testo: E.servizio_db, px: PX.nome, grassetto: true, riquadro: box(P.db) });
    out.push({ id: "db_int", x: P.db.x + 10, y: P.db.y + 47, anchor: "start", testo: sc.connessione.ascolta_db, px: PX.testo, mono: true, riquadro: box(P.db) });
    out.push({ id: "porta_crm", x: P.rete.x - 14, y: P.crm.y + P.crm.h / 2 - 12, anchor: "end", testo: sc.connessione.porta_crm, px: PX.testo, mono: true, grassetto: true });
    out.push({ id: "porta_db", x: P.rete.x - 14, y: P.db.y + P.db.h / 2 - 12, anchor: "end", testo: sc.connessione.porta_db_host, px: PX.testo, mono: true, grassetto: true });
  } else if (vista === "reti") {
    const P = G.rt;
    E.fuori.forEach((r, i) => out.push({ id: `fuori_${i}`, x: P.fuori.x + 10, y: P.fuori.y + 28 + i * 20, anchor: "start", testo: r, px: PX.nome, grassetto: i === 0, riquadro: box(P.fuori) }));
    out.push({ id: "host", x: P.host.x + 12, y: P.host.y + 22, anchor: "start", testo: E.tuo_computer, px: PX.nome, grassetto: true });
    out.push({ id: "fronte", x: P.fronte.x + 12, y: P.fronte.y + 22, anchor: "start", testo: E.rete_fronte, px: PX.testo, grassetto: true, riquadro: box(P.fronte) });
    for (const i of [true, false]) out.push({ id: `dati_${i}`, x: P.dati.x + 12, y: P.dati.y + P.dati.h - 12, anchor: "start", testo: i ? E.rete_dati_interna : E.rete_dati, px: PX.testo, grassetto: true, riquadro: box(P.dati), alternativa: "dati" });
    out.push({ id: "crm", x: P.crm.x + 10, y: P.crm.y + 26, anchor: "start", testo: E.servizio_crm, px: PX.nome, grassetto: true, riquadro: box(P.crm) });
    out.push({ id: "crm_reti", x: P.crm.x + 10, y: P.crm.y + 90, anchor: "start", testo: E.due_reti, px: PX.testo, riquadro: box(P.crm) });
    out.push({ id: "mailer", x: P.mailer.x + 10, y: P.mailer.y + 24, anchor: "start", testo: E.servizio_mailer, px: PX.nome, grassetto: true, riquadro: box(P.mailer) });
    out.push({ id: "mailer_rete", x: P.mailer.x + 10, y: P.mailer.y + 47, anchor: "start", testo: E.una_rete, px: PX.testo, riquadro: box(P.mailer) });
    for (const r of RETI_DB) {
      const d = P.db[r];
      out.push({ id: `db_${r}`, x: d.x + 10, y: d.y + 24, anchor: "start", testo: E.servizio_db, px: PX.nome, grassetto: true, riquadro: box(d), alternativa: `db_${r}` });
      out.push({ id: `db_porta_${r}`, x: d.x + 10, y: d.y + 47, anchor: "start", testo: E.nessuna_porta, px: PX.testo, riquadro: box(d), alternativa: `db_${r}` });
    }
  } else if (vista === "chiave") {
    const P = G.ch;
    for (const m of MODI) {
      const f = sc.chiave.fonti[m === "segreto" ? "file" : "env"];
      out.push({ id: `fonte_${m}`, x: P.fonte.x + 10, y: P.fonte.y + 26, anchor: "start", testo: f, px: PX.nome, mono: true, grassetto: true, riquadro: { ...box(P.fonte), x1: P.fonte.x + P.fonte.w - 40 }, alternativa: "fonte" });
      sc.chiave.righe[m].forEach((r, i) => out.push({ id: `riga_${m}_${i}`, x: P.compose.x + 10, y: P.compose.y + 64 + i * 22, anchor: "start", testo: r, px: PX.testo, mono: true, riquadro: box(P.compose), alternativa: `riga_${i}` }));
    }
    out.push({ id: "fonte_sotto", x: P.fonte.x + 10, y: P.fonte.y + 50, anchor: "start", testo: E.non_versionato, px: PX.testo, riquadro: box(P.fonte) });
    out.push({ id: "compose", x: P.compose.x + 10, y: P.compose.y + 24, anchor: "start", testo: E.file_compose, px: PX.nome, mono: true, grassetto: true, riquadro: box(P.compose) });
    out.push({ id: "compose_sotto", x: P.compose.x + 10, y: P.compose.y + 46, anchor: "start", testo: E.versionato, px: PX.testo, grassetto: true, riquadro: box(P.compose) });
    out.push({ id: "repo", x: P.repo.x + 10, y: P.repo.y + 26, anchor: "start", testo: E.repository, px: PX.nome, grassetto: true, riquadro: box(P.repo) });
    for (const k of ["repo_pulito", "repo_chiave"]) out.push({ id: k, x: P.repo.x + 10, y: P.repo.y + 52, anchor: "start", testo: E[k], px: PX.testo, grassetto: true, riquadro: box(P.repo), alternativa: "repo" });
    for (const sv of ["crm", "mailer"]) {
      const q = P[sv];
      out.push({ id: `nome_${sv}`, x: q.x + 10, y: q.y + 26, anchor: "start", testo: E[`servizio_${sv}`], px: PX.nome, grassetto: true, riquadro: box(q) });
      out.push({ id: `env_tit_${sv}`, x: q.x + 10, y: q.y + 60, anchor: "start", testo: E.ambiente, px: PX.testo, riquadro: box(q) });
      for (const k of ["env_piena", "env_vuota", "env_assente"]) out.push({ id: `${k}_${sv}`, x: q.x + 10, y: q.y + 82, anchor: "start", testo: E[k], px: PX.testo, mono: true, riquadro: box(q), alternativa: `env_${sv}` });
      out.push({ id: `seg_tit_${sv}`, x: q.x + 10, y: q.y + 116, anchor: "start", testo: E.segreti, px: PX.testo, riquadro: box(q) });
      for (const k of ["seg_presente", "seg_assente"]) out.push({ id: `${k}_${sv}`, x: q.x + 10, y: q.y + 138, anchor: "start", testo: E[k], px: PX.testo, mono: true, riquadro: box(q), alternativa: `seg_${sv}` });
    }
  } else {
    SERVIZI_LOG.forEach((sv, k) => {
      const q = riquadroServizioLog(k);
      out.push({ id: `nome_${sv}`, x: q.x + 10, y: q.y + 26, anchor: "start", testo: E[`servizio_${sv}`], px: PX.nome, grassetto: true, riquadro: box(q) });
      for (const m of LOG_CRM) if (sv === "crm" || m === "stdout") out.push({ id: `dest_${sv}_${m}`, x: q.x + 10, y: q.y + 52, anchor: "start", testo: E[`log_${m}`], px: PX.testo, mono: m === "stdout", riquadro: box(q), alternativa: `dest_${sv}` });
    });
    const t = G.lg.terminale;
    out.push({ id: "terminale", x: t.x + 12, y: t.y + 26, anchor: "start", testo: E.comando_log, px: PX.testo, mono: true, grassetto: true, riquadro: box(t) });
    for (const r of sc.log.righe) out.push({ id: `riga_${r.servizio}`, x: t.x + 26, y: G.lg.riga0, anchor: "start", testo: riempi(E.riga_log, { servizio: r.servizio, testo: r.testo }), px: PX.testo, mono: true, riquadro: box(t), alternativa: "riga" });
  }
  return out;
}
/** Riquadro (x0, y0, x1, y1) stimato di un'etichetta. */
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;

  const s = { vista: "per_nome", comandi: [], host_db: "db", db_rete: "dati", interna: true, modo: "scritta", fonte: true, log_crm: "stdout", avvio: "nessuno" };
  let esito = null;

  // ------------------------------------------------ finestra 3: comandi del passo
  const comandi = h("aside", { class: "pannello" });
  const segmento = (etichetta, valori, chiave, su, verticale) => h("div", { class: `segmentato ${verticale ? "verticale" : ""}`.trim(), role: "group", "aria-label": etichetta },
    ...valori.map((v) => h("button", { "data-v": String(v), onclick: () => su(v) }, E[`${chiave}_${v}`])));
  const bottone = (testo, su) => h("button", { class: "btn btn-primario qs-bottone", onclick: su }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const gruppi = {};
  const segHost = segmento(E.gruppo_host, HOST_DB, "host", (v) => { R.annulla(); s.host_db = v; disegnaPerNome(); aggiornaComandi(); }, true);
  gruppi.connessione = h("div", {}, h("h4", {}, E.gruppo_host), segHost, bottone(E.manda_post, () => post()));
  const segRete = segmento(E.gruppo_rete_db, RETI_DB, "rete_db", (v) => { R.annulla(); s.db_rete = v; disegnaReti(); aggiornaComandi(); });
  const inInterna = interruttore(E.interna, (v) => { R.annulla(); s.interna = v; disegnaReti(); aggiornaComandi(); });
  gruppi.reti = h("div", {}, h("h4", {}, E.gruppo_rete_db), segRete, inInterna.nodo, bottone(E.prova_reti, () => prova()));
  const segModo = segmento(E.gruppo_modo, MODI, "modo", (v) => { R.annulla(); s.modo = v; disegnaChiave(); aggiornaComandi(); }, true);
  const inFonte = interruttore(E.fonte_presente, (v) => { R.annulla(); s.fonte = v; disegnaChiave(); aggiornaComandi(); });
  gruppi.chiave = h("div", {}, h("h4", {}, E.gruppo_modo), segModo, inFonte.nodo, bottone(E.compose_up, () => up()));
  const segLog = segmento(E.gruppo_log, LOG_CRM, "log", (v) => { R.annulla(); s.log_crm = v; disegnaLog(); aggiornaComandi(); });
  gruppi.log = h("div", {}, h("h4", {}, E.gruppo_log), segLog, bottone(E.comando_log, () => logs()));
  comandi.append(h("h3", {}, E.titolo_comandi), ...GRUPPI.map((g) => gruppi[g]));

  // ------------------------------------------------ finestra 2: scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const strato = s_("g", {});
  const sopra = s_("g", {});
  const note = s_("g", {});
  S.camera.append(strato, sopra, note);

  // ------------------------------------------------ finestra 4: risultati
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  function disegnaDestra() {
    const figli = [h("h3", {}, E.titolo_destra)];
    if (esito) {
      figli.push(h("div", { class: `esito-scheda ${esito.classe}`, "aria-live": "polite" }, h("div", {}, esito.testo)));
      for (const b of esito.blocchi || []) figli.push(h("h4", {}, b.titolo), h("div", { class: "qs-dettagli" }, ...b.righe.map((d) => h("div", { class: d.classe || "" }, d.testo))));
    } else figli.push(h("p", { class: "qs-attesa", "aria-live": "polite" }, E.attesa));
    figli.push(h("div", { class: "qs-pratica" }, h("b", {}, E.pratica_titolo), E.pratica_testo));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (g, v) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(v))));
    premi(segHost, s.host_db);
    premi(segRete, s.db_rete);
    premi(segModo, s.modo);
    premi(segLog, s.log_crm);
    inInterna.inp.checked = s.interna;
    inFonte.inp.checked = s.fonte;
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
  }
  const nota = (testo, ruolo, pos) => R.nota(note, { x: pos.x, y: pos.y, testo, ruolo, max: pos.max, grassetto: true, maxRighe: 2 });
  const pulisci = () => { strato.replaceChildren(); sopra.replaceChildren(); note.replaceChildren(); esito = null; disegnaDestra(); };
  const scrivi = (e, colore) => tx({ class: e.mono ? "ka-mono" : null, x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: colore }, e.testo);
  const rett = (r, ruolo, o = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: o.rx || 12, fill: o.fondo || C(ruolo, "chiaro"), stroke: C(ruolo, o.bordo || "tinta"), "stroke-width": o.spessore || 2, "stroke-dasharray": o.tratteggio || "none" });
  function gettone(ruolo = "azione") {
    const g = s_("g", { opacity: 0 });
    const f = s_("rect", { x: -11, y: -9, width: 22, height: 18, rx: 6, fill: C(ruolo), stroke: C("carta"), "stroke-width": 2 });
    g.append(f);
    sopra.append(g);
    return { g, f };
  }
  async function vai(tok, segmenti, o = {}) {
    const tr = kit.tracciato(segmenti);
    R.posiziona(tok.g, tr.inizio);
    tok.g.setAttribute("opacity", "1");
    return R.viaggia(tok.g, tr, o);
  }

  // ------------------------------------------------ vista per_nome
  let V = null;
  function disegnaPerNome() {
    pulisci();
    V = { vista: "per_nome" };
    const P = G.pn;
    const geo = geometriaEtichette(sc, kit, "per_nome", s);
    const lab = (id) => geo.find((e) => e.id === id);
    strato.append(scrivi(lab("host"), C("tenue")));
    strato.append(rett(P.browser, "agente"), scrivi(lab("browser"), C("agente", "testo")));
    strato.append(rett(P.rete, "dato", { tratteggio: "8 5", rx: 16 }), scrivi(lab("rete"), C("dato", "testo")));
    V.crm = s_("g", {});
    V.crm.append(rett(P.crm, "agente", { fondo: C("carta"), spessore: 2.5 }), scrivi(lab("crm"), C("agente", "testo")), scrivi(lab(`url_${s.host_db}`), s.host_db === "db" ? C("ok", "testo") : C("tenue")));
    V.db = s_("g", {});
    V.db.append(rett(P.db, "identita_3", { fondo: C("carta"), spessore: 2.5 }), scrivi(lab("db"), C("identita_3", "testo")), scrivi(lab("db_int"), C("tenue")));
    for (const [id, y] of [["crm", P.crm.y + P.crm.h / 2], ["db", P.db.y + P.db.h / 2]]) {
      strato.append(s_("rect", { x: P.rete.x - 9, y: y - 16, width: 18, height: 32, rx: 5, fill: C("ok"), stroke: C("ok", "testo"), "stroke-width": 2 }), scrivi(lab(`porta_${id}`), C("ok", "testo")));
    }
    V.dns = s_("g", { opacity: 0 });
    V.dns.append(rett(P.dns, "ragiona", { rx: 16 }), scrivi(lab("dns"), C("ragiona", "testo")));
    strato.append(V.crm, V.db, V.dns);
    V.tok = gettone();
  }
  async function post() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    disegnaPerNome();
    const c = connessioneDb(sc, s.host_db);
    const p = percorsiPerNome();
    if (!(await vai(V.tok, p.ingresso))) return false;
    await R.pulsa(V.crm, { scala: 1.04 });
    if (via()) return false;
    if (c.dns) {
      if (!(await R.anima(V.dns, [{ opacity: 0, transform: "translate(0px, -10px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
      if (!(await R.attendi(D.pausa))) return false;
    }
    if (c.esito === "se_stesso") {
      if (!(await vai(V.tok, p.giro, { durata: D.viaggio }))) return false;
      V.tok.f.style.setProperty("fill", C("errore", "testo"));
      await R.scuoti(V.crm);
      if (via()) return false;
    } else if (c.esito === "porta_sbagliata") {
      const tr = kit.tracciato(p.al_db);
      if (!(await R.rimbalza(V.tok.g, tr, { fino: 1, suUrto: () => { V.tok.f.style.setProperty("fill", C("errore", "testo")); R.scuoti(V.db); } }))) return false;
    } else {
      if (!(await vai(V.tok, p.al_db))) return false;
      V.tok.f.style.setProperty("fill", C("ok", "testo"));
      await R.pulsa(V.db, { scala: 1.05 });
      if (via()) return false;
      if (!(await R.viaggia(V.tok.g, kit.tracciato(p.al_db), { da: 1, a: 0 }))) return false;
      if (!(await R.viaggia(V.tok.g, kit.tracciato(p.ingresso), { da: 1, a: 0 }))) return false;
    }
    V.tok.g.setAttribute("opacity", "0");
    const ok = c.esito === "ok";
    await nota(T[`nota_${c.esito}`], ok ? "ok" : "errore", G.pn.nota).comparsa;
    if (via()) return false;
    esito = { testo: T[`esito_${c.esito}`], classe: ok ? "ok" : "male", blocchi: [{ titolo: E.titolo_compose, righe: sc.connessione.yaml.map((r) => ({ testo: riempi(r, { indirizzo: c.indirizzo }) })) }] };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista reti
  function disegnaReti() {
    pulisci();
    V = { vista: "reti" };
    const P = G.rt;
    const geo = geometriaEtichette(sc, kit, "reti", s);
    const lab = (id) => geo.find((e) => e.id === id);
    strato.append(rett(P.fuori, "neutro", { bordo: "testo" }), ...geo.filter((e) => e.id.startsWith("fuori_")).map((e) => scrivi(e, C("neutro", "testo"))));
    strato.append(rett(P.host, "linea", { fondo: C("carta"), rx: 16 }), scrivi(lab("host"), C("tenue")));
    strato.append(rett(P.fronte, "dato", { tratteggio: "8 5", rx: 14 }), scrivi(lab("fronte"), C("dato", "testo")));
    V.dati = rett(P.dati, s.interna ? "identita_2" : "dato", { tratteggio: s.interna ? "none" : "8 5", spessore: s.interna ? 3 : 2, rx: 14 });
    strato.append(V.dati, scrivi(lab(`dati_${s.interna}`), s.interna ? C("identita_2", "testo") : C("dato", "testo")));
    V.crm = s_("g", {});
    V.crm.append(rett(P.crm, "agente", { fondo: C("carta"), spessore: 2.5 }), scrivi(lab("crm"), C("agente", "testo")), scrivi(lab("crm_reti"), C("tenue")));
    V.mailer = s_("g", {});
    V.mailer.append(rett(P.mailer, "identita_2", { fondo: C("carta"), spessore: 2.5 }), scrivi(lab("mailer"), C("identita_2", "testo")), scrivi(lab("mailer_rete"), C("tenue")));
    const d = P.db[s.db_rete];
    V.db = s_("g", {});
    V.db.append(rett(d, "identita_3", { fondo: C("carta"), spessore: 2.5 }), scrivi(lab(`db_${s.db_rete}`), C("identita_3", "testo")), scrivi(lab(`db_porta_${s.db_rete}`), C("tenue")));
    strato.append(V.crm, V.mailer, V.db);
    V.tok = gettone();
  }
  async function prova() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    disegnaReti();
    const lista = provaReti(sc, s.db_rete, s.interna);
    const p = percorsiReti(s.db_rete);
    const righe = [];
    for (const c of lista) {
      const tratti = p[c.id].map((x) => kit.tracciato([x]));
      V.tok.f.style.setProperty("fill", C("azione"));
      R.posiziona(V.tok.g, tratti[0].inizio);
      V.tok.g.setAttribute("opacity", "1");
      // dove si ferma: al bordo della rete del db (nessuna rete in comune) o al bordo della rete interna
      const stop = c.ferma === "rete" ? 0 : null;
      for (let k = 0; k < tratti.length; k++) {
        if (k === stop) {
          if (!(await R.rimbalza(V.tok.g, tratti[k], { fino: 1, suUrto: () => { V.tok.f.style.setProperty("fill", C("errore", "testo")); R.scuoti(V.dati); } }))) return false;
          break;
        }
        if (!(await R.viaggia(V.tok.g, tratti[k]))) return false;
      }
      // pulsazione annullata = un comando ha ridisegnato la scena: V.tok non e' piu' questo gettone
      if (c.arriva) { V.tok.f.style.setProperty("fill", C(c.id === "crm_db" ? "ok" : "avviso", c.id === "crm_db" ? "testo" : "tinta")); if (!(await R.pulsa(V.tok.g, { scala: 1.3 }))) return false; }
      V.tok.g.setAttribute("opacity", "0");
      righe.push({ testo: T[`rete_${c.id}_${c.arriva ? "si" : "no"}`], classe: c.arriva ? (c.id === "crm_db" ? "qs-verde" : "qs-rosso") : "qs-grigio" });
      if (!(await R.attendi(D.breve))) return false;
    }
    const aperte = lista.filter((c) => c.arriva && c.id !== "crm_db").length;
    await nota(aperte ? T.nota_reti_aperte : T.nota_reti_chiuse, aperte ? "avviso" : "ok", G.rt.nota).comparsa;
    if (via()) return false;
    esito = {
      testo: aperte ? plurale(T, "esito_reti_aperte", aperte) : T.esito_reti_chiuse, classe: aperte ? "avviso" : "ok",
      blocchi: [{ titolo: E.titolo_prove, righe }, { titolo: E.titolo_compose, righe: sc.reti.yaml[s.db_rete].concat(sc.reti.yaml_reti[String(s.interna)]).map((r) => ({ testo: r })) }],
    };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista chiave
  function disegnaChiave() {
    pulisci();
    V = { vista: "chiave" };
    const P = G.ch;
    const geo = geometriaEtichette(sc, kit, "chiave", s);
    const lab = (id) => geo.find((e) => e.id === id);
    V.fonte = s_("g", { opacity: s.fonte ? 1 : 0.45 });
    V.fonte.append(rett(P.fonte, s.fonte ? "dato" : "neutro", { tratteggio: s.fonte ? "none" : "6 5", bordo: s.fonte ? "tinta" : "testo" }), scrivi(lab(`fonte_${s.modo}`), C(s.fonte ? "dato" : "neutro", "testo")), scrivi(lab("fonte_sotto"), C("tenue")));
    if (s.fonte) V.fonte.append(chiaveIcona(P.fonte.x + P.fonte.w - 30, P.fonte.y + P.fonte.h / 2, "azione"));
    V.compose = s_("g", {});
    V.compose.append(rett(P.compose, "inchiostro", { fondo: C("carta") }), scrivi(lab("compose"), C("inchiostro")), scrivi(lab("compose_sotto"), C("avviso", "testo")));
    sc.chiave.righe[s.modo].forEach((_, i) => V.compose.append(scrivi(lab(`riga_${s.modo}_${i}`), s.modo === "scritta" && i === sc.chiave.righe.scritta.length - 1 ? C("errore", "testo") : C("inchiostro"))));
    if (s.modo === "scritta") V.compose.append(chiaveIcona(P.compose.x + P.compose.w - 30, P.compose.y + 40, "errore"));
    V.repo = s_("g", {});
    V.repoFondo = rett(P.repo, "neutro", { bordo: "testo" });
    V.repoStato = scrivi(lab("repo_pulito"), C("neutro", "testo"));
    V.repo.append(V.repoFondo, scrivi(lab("repo"), C("neutro", "testo")), V.repoStato);
    strato.append(V.fonte, V.compose, V.repo);
    V.servizi = {};
    for (const sv of ["crm", "mailer"]) {
      const q = P[sv];
      const g = s_("g", {});
      const env = scrivi(lab(`env_assente_${sv}`), C("tenue"));
      const seg = scrivi(lab(`seg_assente_${sv}`), C("tenue"));
      g.append(rett(q, sv === "crm" ? "agente" : "identita_2", { fondo: C("carta"), spessore: 2.5 }), scrivi(lab(`nome_${sv}`), C(sv === "crm" ? "agente" : "identita_2", "testo")),
        scrivi(lab(`env_tit_${sv}`), C("tenue")), env, scrivi(lab(`seg_tit_${sv}`), C("tenue")), seg);
      strato.append(g);
      V.servizi[sv] = { g, env, seg };
    }
    V.chiave = s_("g", { opacity: 0 });
    V.chiave.append(chiaveIcona(0, 0, "azione"));
    sopra.append(V.chiave);
    R.posiziona(V.chiave, { x: P.fonte.x + P.fonte.w - 30, y: P.fonte.y + P.fonte.h / 2 });
    V.stop = s_("g", { opacity: 0 });
    const sx = P.compose.x + P.compose.w - 40, sy = P.compose.y + P.compose.h - 30;
    V.stop.append(s_("polygon", { points: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const a = (Math.PI / 4) * k + Math.PI / 8; return `${(sx + 22 * Math.cos(a)).toFixed(1)},${(sy + 22 * Math.sin(a)).toFixed(1)}`; }).join(" "), fill: C("errore", "testo") }),
      s_("rect", { x: sx - 12, y: sy - 3, width: 24, height: 6, rx: 2, fill: C("carta") }));
    sopra.append(V.stop);
  }
  function chiaveIcona(x, y, ruolo) {
    const g = s_("g", {});
    const col = C(ruolo, ruolo === "azione" ? "testo" : "testo");
    g.append(s_("circle", { cx: x - 7, cy: y, r: 6, fill: "none", stroke: col, "stroke-width": 3 }),
      s_("path", { d: `M${x - 1},${y} L${x + 13},${y} M${x + 8},${y} L${x + 8},${y + 5} M${x + 12},${y} L${x + 12},${y + 5}`, fill: "none", stroke: col, "stroke-width": 3, "stroke-linecap": "round" }));
    return g;
  }
  function scriviServizio(sv, chiaveEnv, chiaveSeg) {
    const v = V.servizi[sv];
    const geo = geometriaEtichette(sc, kit, "chiave", s);
    const e = geo.find((x) => x.id === `env_${chiaveEnv}_${sv}`);
    const g = geo.find((x) => x.id === `seg_${chiaveSeg}_${sv}`);
    v.env.textContent = e.testo;
    v.env.style.setProperty("fill", chiaveEnv === "piena" ? C("avviso", "testo") : chiaveEnv === "vuota" ? C("errore", "testo") : C("tenue"));
    v.seg.textContent = g.testo;
    v.seg.style.setProperty("fill", chiaveSeg === "presente" ? C("ok", "testo") : C("tenue"));
  }
  async function up() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    disegnaChiave();
    const r = viaggioChiave(sc, s.modo, s.fonte);
    const p = percorsiChiave();
    const k = { g: V.chiave };
    if (s.modo === "scritta") {
      // la chiave è già nel file versionato: arriva al CRM, ma un commit la porta anche nel repository
      if (!(await vai(k, p.compose_crm))) return false;
      scriviServizio("crm", "piena", "assente");
      await R.pulsa(V.servizi.crm.g, { scala: 1.04 });
      if (via()) return false;
      if (!(await vai(k, p.compose_repo))) return false;
      V.repoFondo.style.setProperty("fill", C("errore", "chiaro"));
      V.repoFondo.style.setProperty("stroke", C("errore"));
      V.repoStato.textContent = E.repo_chiave;
      V.repoStato.style.setProperty("fill", C("errore", "testo"));
      await R.scuoti(V.repo);
      if (via()) return false;
    } else if (s.modo === "segreto") {
      if (!r.parte) { await R.scuoti(V.fonte); V.stop.setAttribute("opacity", "1"); await R.pulsa(V.stop, { scala: 1.2 }); }
      else {
        if (!(await vai(k, p.fonte_segreto, { durata: D.viaggio * 1.3 }))) return false;
        scriviServizio("crm", "assente", "presente");
        await R.pulsa(V.servizi.crm.g, { scala: 1.04 });
        if (via()) return false;
        await R.scuoti(V.servizi.mailer.g, { ampiezza: 2 });
        if (via()) return false;
      }
    } else if (!s.fonte && s.modo === "obbligatoria") {
      await R.scuoti(V.fonte);
      if (via()) return false;
      V.stop.setAttribute("opacity", "1");
      await R.pulsa(V.stop, { scala: 1.2 });
      if (via()) return false;
    } else {
      if (s.fonte) { if (!(await vai(k, p.fonte_compose))) return false; }
      else { V.chiave.setAttribute("opacity", "0.4"); R.posiziona(V.chiave, kit.tracciato(p.compose_crm).inizio); }
      await R.pulsa(V.compose, { scala: 1.03 });
      if (via()) return false;
      if (!(await vai(k, p.compose_crm))) return false;
      if (!s.fonte) V.chiave.setAttribute("opacity", "0.4");
      scriviServizio("crm", r.env, "assente");
      await R.pulsa(V.servizi.crm.g, { scala: 1.04 });
      if (via()) return false;
    }
    V.chiave.setAttribute("opacity", "0");
    const ruolo = { nel_repo: "errore", segreto: "ok", fermo_segreto: "errore", variabile: "avviso", fermo: "errore", vuota: "errore" }[r.esito];
    await nota(T[`nota_${r.esito}`], ruolo, G.ch.nota).comparsa;
    if (via()) return false;
    esito = {
      testo: T[`esito_${r.esito}`], classe: { errore: "male", ok: "ok", avviso: "avviso" }[ruolo],
      blocchi: [{ titolo: E.titolo_compose, righe: sc.chiave.yaml[s.modo].map((x) => ({ testo: x })) }, { titolo: E.titolo_terminale, righe: [{ testo: T[`terminale_${r.esito}`], classe: r.parte ? "" : "qs-rosso" }] }],
    };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista log
  function disegnaLog() {
    pulisci();
    V = { vista: "log", servizi: {} };
    const geo = geometriaEtichette(sc, kit, "log", s);
    const lab = (id) => geo.find((e) => e.id === id);
    SERVIZI_LOG.forEach((sv, k) => {
      const q = riquadroServizioLog(k);
      const ruolo = sc.log.colori[sv];
      const g = s_("g", {});
      const m = sv === "crm" ? s.log_crm : "stdout";
      g.append(rett(q, ruolo, { fondo: C("carta"), spessore: 2.5 }), scrivi(lab(`nome_${sv}`), C(ruolo, "testo")), scrivi(lab(`dest_${sv}_${m}`), m === "file" ? C("avviso", "testo") : C("tenue")));
      if (m === "file") g.append(s_("rect", { x: q.x + q.w - 44, y: q.y + q.h - 38, width: 30, height: 30, rx: 4, fill: C("avviso", "chiaro"), stroke: C("avviso"), "stroke-width": 2 }));
      strato.append(g);
      V.servizi[sv] = { g, q };
    });
    const t = G.lg.terminale;
    strato.append(s_("rect", { x: t.x, y: t.y, width: t.w, height: t.h, rx: 12, fill: C("inchiostro") }), scrivi(lab("terminale"), C("carta")));
    V.righe = s_("g", {});
    strato.append(V.righe);
    V.tok = gettone();
  }
  async function logs() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    disegnaLog();
    const lista = righeLog(sc, s.log_crm);
    const t = G.lg.terminale;
    const righe = [];
    const visti = { crm: 0, db: 0, mailer: 0 };
    for (const r of lista) {
      const v = V.servizi[r.servizio];
      const da = { x: v.q.x + v.q.w / 2, y: v.q.y + v.q.h };
      const rigaY = G.lg.riga0 + Math.min(righe.length, G.lg.righe_max - 1) * G.lg.passo;
      const a = r.dove === "file" ? { x: v.q.x + v.q.w - 29, y: v.q.y + v.q.h - 23 } : { x: t.x + 14, y: rigaY - 5 };
      V.tok.f.style.setProperty("fill", C(sc.log.colori[r.servizio]));
      const segm = r.dove === "file" ? [{ cubica: [{ x: da.x, y: da.y - 40 }, { x: da.x + 20, y: da.y - 30 }, { x: a.x - 10, y: a.y - 10 }, a] }] : [{ cubica: [da, { x: da.x, y: da.y + 30 }, { x: a.x, y: a.y - 40 }, a] }];
      if (!(await vai(V.tok, segm, { durata: D.viaggio * 0.6 }))) return false;
      V.tok.g.setAttribute("opacity", "0");
      if (r.dove === "file") { await R.pulsa(v.g, { scala: 1.03 }); continue; }
      visti[r.servizio] += 1;
      if (righe.length >= G.lg.righe_max) {
        // il terminale scorre: la riga più vecchia esce, le altre salgono di una riga
        righe.shift().g.remove();
        for (const x of righe) { x.dy -= G.lg.passo; x.g.setAttribute("transform", `translate(0, ${x.dy})`); }
      }
      const g = s_("g", {});
      g.append(s_("rect", { x: t.x + 12, y: rigaY - 12, width: 8, height: 14, rx: 2, fill: C(sc.log.colori[r.servizio]) }),
        tx({ class: "ka-mono", x: t.x + 26, y: rigaY, "font-size": PX.testo, fill: C("carta"), "font-weight": r.livello === "errore" ? 800 : 500 }, riempi(E.riga_log, { servizio: r.servizio, testo: r.testo })));
      V.righe.append(g);
      righe.push({ g, dy: 0 });
      if (!(await R.anima(g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve }))) return false;
    }
    const muto = s.log_crm === "file";
    await R.pulsa(V.servizi.crm.g, { scala: 1.05 });
    if (via()) return false;
    esito = {
      testo: muto ? T.esito_log_file : T.esito_log_stdout, classe: muto ? "avviso" : "ok",
      blocchi: [{ titolo: E.titolo_conteggio, righe: SERVIZI_LOG.map((sv) => ({ testo: `${sv}: ${plurale(T, "n_righe", visti[sv])}`, classe: visti[sv] ? "" : "qs-grigio" })) }],
    };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ stato del passo
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!HOST_DB.includes(nuovo.host_db) || !RETI_DB.includes(nuovo.db_rete) || !MODI.includes(nuovo.modo) || !LOG_CRM.includes(nuovo.log_crm)) throw new Error("stato_animazione: valore non previsto");
    if (typeof nuovo.interna !== "boolean" || typeof nuovo.fonte !== "boolean") throw new Error("stato_animazione: interna e fonte sono booleani");
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((g) => !GRUPPI.includes(g))) throw new Error(`stato_animazione: comandi ammessi ${GRUPPI.join(", ")}`);
    R.annulla();
    Object.assign(s, nuovo, { comandi: [...nuovo.comandi] });
    aggiornaComandi();
    const viste = { per_nome: [disegnaPerNome, post], reti: [disegnaReti, prova], chiave: [disegnaChiave, up], log: [disegnaLog, logs] };
    const [disegna, anima] = viste[s.vista];
    disegna();
    if (s.avvio !== "nessuno") anima();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, post, prova, up, logs, esito: () => esito },
  };
}
