// Lezione interattiva "La pila degli strati" (PO1.1, Officina O1), riscritta con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md).
// Tre viste della stessa scena:
//  - contenitori: un'immagine in sola lettura e fino a tre container, ognuno con il suo strato scrivibile; «docker run»
//    fa uscire un container dall'immagine, «POST /lead» fa cadere un lead nello strato del container scelto,
//    «docker rm» cancella container e strato mentre l'immagine resta ferma;
//  - build: il Dockerfile a sinistra, la pila a destra che sale strato per strato (cache verde o rifatto arancione),
//    il cronometro della build che conta; clic su uno strato = perché si è rifatto; «docker history» passa la lente
//    sulla pila e trova la chiave rimasta in uno strato;
//  - confronto: due pile affiancate («codice prima» e «dipendenze prima») ricostruite con la stessa modifica.
// Tutti i testi e i dati (istruzioni, secondi illustrativi, tag) vengono dallo scenario della lezione.

const COMPONENTE = "pila_strati";
const VISTE = ["contenitori", "build", "confronto"];
const ORDINI = ["codice_prima", "dipendenze_prima"];
const BASI = ["latest", "fissa"];
const UTENTI = ["root", "app"];
const AVVII = ["nessuno", "build"];
const GRUPPI = ["contenitori", "modifica", "ordine", "trappole", "build", "storia"];
const PX = { titolo: 16, nome: 15, testo: 15, numero: 28, codice: 15 };
export const VB = { w: 640, h: 400 };

const STILE = `
.lz-${COMPONENTE} .ps-dettagli { display: grid; gap: 4px; margin: 8px 0; }
.lz-${COMPONENTE} .ps-dettagli div { font-family: var(--mono, monospace); font-size: 13px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); overflow-wrap: anywhere; }
.lz-${COMPONENTE} .ps-dettagli div.ps-rosso { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); font-weight: 700; }
.lz-${COMPONENTE} .ps-dettagli div.ps-verde { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .ps-pratica { margin-top: 12px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-size: 14px; }
.lz-${COMPONENTE} .ps-pratica b { display: block; margin-bottom: 2px; color: var(--ka-agente-testo); }
.lz-${COMPONENTE} .ps-attesa { color: var(--ka-tenue); font-size: 14px; }
.lz-${COMPONENTE} .ps-bottone { margin-top: 6px; width: 100%; justify-content: center; }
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
const istruzione = (sc, id) => { const x = sc.istruzioni[id]; if (!x) throw new Error(`istruzione sconosciuta: ${id}`); return x; };

/** Le righe del Dockerfile per una configurazione (ordine, base, utente, segreto): [{id, testo, nome}]. */
export function righeDockerfile(sc, cfg) {
  const ordine = sc.composizione[cfg.ordine];
  if (!ordine) throw new Error(`ordine sconosciuto: ${cfg.ordine}`);
  const base = sc.basi[cfg.base];
  if (!base) throw new Error(`base sconosciuta: ${cfg.base}`);
  const ids = ordine.filter((id) => (id !== "useradd" && id !== "user") || cfg.utente === "app").filter((id) => id !== "env" || cfg.segreto);
  return ids.map((id) => {
    const i = istruzione(sc, id);
    return { id, testo: riempi(i.testo, { base: base.tag }), nome: i.nome };
  });
}

/**
 * Ricostruzione: confronta il Dockerfile della build precedente (cache) con quello attuale e i file cambiati.
 * Uno strato si riusa se la sua riga è identica nella stessa posizione, i file che legge non sono cambiati e tutti gli
 * strati sotto sono stati riusati. causa: "riga" (riga nuova o diversa), "file" (un file letto è cambiato),
 * "sotto" (si rifà solo perché uno strato sotto si è rifatto), null (dalla cache).
 */
export function ricostruisci(sc, prima, dopo, modifica) {
  const m = sc.modifiche[modifica];
  if (!m) throw new Error(`modifica sconosciuta: ${modifica}`);
  const vecchie = prima ? righeDockerfile(sc, prima) : [];
  const nuove = righeDockerfile(sc, dopo);
  let rotta = false;
  const strati = nuove.map((r, i) => {
    const legge = istruzione(sc, r.id).legge || [];
    let causa = null;
    if (!vecchie[i] || vecchie[i].testo !== r.testo) causa = "riga";
    else if (legge.some((f) => m.file.includes(f))) causa = "file";
    else if (rotta) causa = "sotto";
    if (causa) rotta = true;
    const secondi = causa ? istruzione(sc, r.id).secondi : 0;
    return { ...r, causa, rifatto: !!causa, secondi };
  });
  const totale = strati.reduce((a, s) => a + s.secondi, 0);
  return { strati, totale, rifatti: strati.filter((s) => s.rifatto).length, cache: strati.filter((s) => !s.rifatto).length };
}

/** Testo dell'esito di una build (plurali corretti). */
export function esitoBuild(sc, r) {
  const T = sc.testi;
  return riempi(T.esito_build, { secondi: plurale(T, "n_secondi", r.totale), cache: plurale(T, "n_cache", r.cache), rifatti: plurale(T, "n_rifatti", r.rifatti) });
}
/** Perché uno strato si è rifatto (o viene dalla cache): il riscontro del clic su uno strato. */
export function percheStrato(sc, strato, modifica) {
  const T = sc.testi;
  const file = sc.modifiche[modifica].nome_file;
  return riempi(T[`perche_${strato.causa || "cache"}`], { riga: strato.testo, file });
}

/** docker history (dallo strato più alto): righe, con il segno se una riga contiene la chiave. */
export function storia(sc, cfg) {
  return righeDockerfile(sc, cfg).slice().reverse().map((r) => ({ testo: r.testo, segreto: r.id === "env" }));
}
/** Le tre trappole del Dockerfile di partenza, attive o no nella configurazione. */
export function trappole(cfg) {
  return { latest: cfg.base === "latest", root: cfg.utente === "root", chiave: !!cfg.segreto };
}

/** Container dopo un'azione: run (primo posto libero), post (un lead nel container), rm (container cancellato). */
export function azioneContainer(sc, cont, azione, k) {
  const max = sc.parametri.max_contenitori;
  if (!Array.isArray(cont) || cont.length !== max) throw new Error(`contenitori: servono ${max} posti`);
  const nuovo = [...cont];
  if (azione === "run") {
    const libero = nuovo.indexOf(null);
    if (libero < 0) return { cont: nuovo, k: -1, esito: "pieno" };
    nuovo[libero] = 0;
    return { cont: nuovo, k: libero, esito: "run" };
  }
  if (!(k >= 0 && k < max)) throw new Error(`container sconosciuto: ${k}`);
  if (nuovo[k] === null) return { cont: nuovo, k, esito: "assente" };
  if (azione === "post") { nuovo[k] += 1; return { cont: nuovo, k, esito: "post" }; }
  if (azione === "rm") { const persi = nuovo[k]; nuovo[k] = null; return { cont: nuovo, k, esito: "rm", persi }; }
  throw new Error(`azione sconosciuta: ${azione}`);
}
/** Testo dell'esito di un'azione sui container. */
export function esitoContainer(sc, r) {
  const T = sc.testi;
  const nome = r.k >= 0 ? sc.nomi_contenitori[r.k] : "";
  if (r.esito === "pieno") return riempi(T.esito_pieno, { n: sc.parametri.max_contenitori });
  if (r.esito === "assente") return riempi(T.esito_assente, { nome });
  if (r.esito === "run") return riempi(T.esito_run, { nome });
  if (r.esito === "post") return riempi(T.esito_post, { nome, lead: plurale(T, "n_lead", r.cont[r.k]) });
  return riempi(T.esito_rm, { nome, lead: plurale(T, "n_lead", r.persi) });
}

// ------------------------------------------------------------------ geometria (pura)

/** Riquadri fissi delle tre viste (unità del viewBox 640 x 400). */
export const G = {
  codice: { x: 8, y: 40, w: 348, passo: 32, h: 26, titolo_y: 26 },
  pila: { x: 368, w: 264, base_y: 388, passo: 32, h: 28 },
  cronometro: { x: 368, y: 30 },
  note: { x: 16, y: 352, max: 330 },
  confronto: { colonne: [{ x: 12, w: 300 }, { x: 328, w: 300 }], base_y: 388, passo: 32, h: 28, titolo_y: 24, numero_y: 66 },
  immagine: { x: 16, w: 184, base_y: 388, passo: 46, h: 40, titolo_y: 120 },
  slot: { x0: 224, passo: 138, w: 126, y: 156, scrivibile_h: 96, fondo_y: 264, fondo_h: 124 },
  post: { x: 432, y: 34 },
  nota_alta: { x: 16, y: 74, max: 600 },
  badge: { x1: 632, y: [18, 50], h: 26 },
};
/** Riquadro dello strato i (dal basso) nella pila della vista build. */
export function riquadroStrato(i) {
  const p = G.pila;
  return { x: p.x, y: p.base_y - (i + 1) * p.passo + (p.passo - p.h), w: p.w, h: p.h };
}
/** Riquadro della riga i del Dockerfile (dall'alto). */
export function riquadroRiga(i) {
  const c = G.codice;
  return { x: c.x, y: c.y + i * c.passo, w: c.w, h: c.h };
}
/** Riquadro dello strato i nella colonna k del confronto. */
export function riquadroConfronto(k, i) {
  const c = G.confronto;
  const col = c.colonne[k];
  return { x: col.x, y: c.base_y - (i + 1) * c.passo + (c.passo - c.h), w: col.w, h: c.h };
}
/** Riquadro dello strato i dell'immagine nella vista contenitori. */
export function riquadroImmagine(i) {
  const g = G.immagine;
  return { x: g.x, y: g.base_y - (i + 1) * g.passo + (g.passo - g.h), w: g.w, h: g.h };
}
/** Riquadri di un posto container (k = 0..2): strato scrivibile e copia dell'immagine sotto. */
export function riquadroSlot(k) {
  const s = G.slot;
  const x = s.x0 + k * s.passo;
  return { x, w: s.w, scrivibile: { x, y: s.y, w: s.w, h: s.scrivibile_h }, fondo: { x, y: s.fondo_y, w: s.w, h: s.fondo_h } };
}
/** Centro del pallino j di un lead nel container k (fino a lead_visibili pallini). */
export function pallino(k, j) {
  const r = riquadroSlot(k).scrivibile;
  return { x: r.x + 16 + j * 22, y: r.y + r.h - 22 };
}
/** Tracciato di un container che esce dall'immagine e va al suo posto. */
export function viaggioRun(k) {
  const im = riquadroImmagine(2);
  const f = riquadroSlot(k).fondo;
  const a = { x: im.x + im.w, y: im.y + im.h / 2 };
  const b = { x: f.x + f.w / 2, y: f.y + 20 };
  return [{ cubica: [a, { x: a.x + 40, y: a.y - 60 }, { x: b.x - 30, y: b.y - 90 }, b] }];
}
/** Tracciato di un lead dal riquadro «POST /lead» allo strato scrivibile del container k. */
export function viaggioLead(k, j) {
  const a = { x: G.post.x, y: G.post.y + 14 };
  const b = pallino(k, j);
  return [{ cubica: [a, { x: a.x, y: a.y + 70 }, { x: b.x, y: b.y - 110 }, b] }];
}
/** Tracciato di uno strato che sale dalla riga del Dockerfile alla sua posizione nella pila. */
export function viaggioStrato(iRiga, iStrato) {
  const r = riquadroRiga(iRiga);
  const s = riquadroStrato(iStrato);
  const a = { x: r.x + r.w - 10, y: r.y + r.h / 2 };
  const b = { x: s.x + 20, y: s.y + s.h / 2 };
  return [{ cubica: [a, { x: a.x + 30, y: a.y }, { x: b.x - 40, y: b.y }, b] }];
}

/** Etichette fisse di una vista (coordinate, px, riquadro) per il disegno e per le prove geometriche. */
/** Lo stato più lungo che può comparire a destra di uno strato («rifatto · 40 s»). */
export function statoPiuLungo(sc) {
  const max = Math.max(...Object.values(sc.istruzioni).map((i) => i.secondi));
  return [riempi(sc.testi.stato_rifatto, { n: max }), sc.etichette.stato_cache].sort((a, b) => b.length - a.length)[0];
}
export function geometriaEtichette(sc, kit, vista, cfg) {
  const E = sc.etichette;
  const out = [];
  const larg = (t, px, o = {}) => kit.larghezzaStimata(t, px, o);
  if (vista === "build") {
    out.push({ id: "titolo_codice", x: G.codice.x + 4, y: G.codice.titolo_y, anchor: "start", testo: E.dockerfile, px: PX.titolo, grassetto: true });
    righeDockerfile(sc, cfg).forEach((r, i) => {
      const q = riquadroRiga(i);
      out.push({ id: `riga_${r.id}`, x: q.x + 10, y: q.y + 18, anchor: "start", testo: r.testo, px: PX.codice, mono: true, riquadro: { x0: q.x, x1: q.x + q.w, y0: q.y, y1: q.y + q.h } });
    });
    out.push({ id: "cronometro", x: G.cronometro.x, y: G.cronometro.y, anchor: "start", testo: E.cronometro, px: PX.testo, grassetto: true });
    for (const bd of badge(sc, kit, cfg)) out.push({ id: bd.id, x: bd.x + 8, y: bd.y + 18, anchor: "start", testo: bd.testo, px: PX.testo, grassetto: true, riquadro: { x0: bd.x, x1: bd.x + bd.w, y0: bd.y, y1: bd.y + bd.h } });
    righeDockerfile(sc, cfg).forEach((r, i) => {
      const q = riquadroStrato(i);
      out.push({ id: `strato_${r.id}`, x: q.x + 10, y: q.y + 19, anchor: "start", testo: r.nome, px: PX.nome, grassetto: true, riquadro: { x0: q.x, x1: q.x + q.w - larg(statoPiuLungo(sc), PX.testo, { grassetto: true }) - 14, y0: q.y, y1: q.y + q.h } });
    });
  } else if (vista === "confronto") {
    ORDINI.forEach((o, k) => {
      const col = G.confronto.colonne[k];
      out.push({ id: `titolo_${o}`, x: col.x + 4, y: G.confronto.titolo_y, anchor: "start", testo: E[`ordine_${o}`], px: PX.titolo, grassetto: true });
      righeDockerfile(sc, { ...cfg, ordine: o }).forEach((r, i) => {
        const q = riquadroConfronto(k, i);
        out.push({ id: `strato_${o}_${r.id}`, x: q.x + 10, y: q.y + 19, anchor: "start", testo: r.nome, px: PX.nome, grassetto: true, riquadro: { x0: q.x, x1: q.x + q.w - larg(statoPiuLungo(sc), PX.testo, { grassetto: true }) - 14, y0: q.y, y1: q.y + q.h } });
      });
    });
  } else {
    out.push({ id: "titolo_immagine", x: G.immagine.x + 4, y: G.immagine.titolo_y, anchor: "start", testo: E.immagine, px: PX.titolo, grassetto: true });
    out.push({ id: "sola_lettura", x: G.immagine.x + 4, y: G.immagine.titolo_y + 20, anchor: "start", testo: E.sola_lettura, px: PX.testo });
    sc.strati_immagine.forEach((n, i) => {
      const q = riquadroImmagine(i);
      out.push({ id: `immagine_${i}`, x: q.x + 10, y: q.y + 25, anchor: "start", testo: n, px: PX.nome, grassetto: true, riquadro: { x0: q.x, x1: q.x + q.w, y0: q.y, y1: q.y + q.h } });
    });
    sc.nomi_contenitori.forEach((n, k) => {
      const q = riquadroSlot(k);
      out.push({ id: `fondo_${k}`, x: q.fondo.x + q.fondo.w / 2, y: q.fondo.y + 66, anchor: "middle", testo: E.copia_immagine, px: PX.testo, riquadro: { x0: q.fondo.x, x1: q.fondo.x + q.fondo.w, y0: q.fondo.y, y1: q.fondo.y + q.fondo.h } });
    });
    out.push({ id: "post", x: G.post.x, y: G.post.y, anchor: "middle", testo: E.post, px: PX.nome, mono: true, grassetto: true });
  }
  return out;
}
/** Targhette delle trappole (base e utente) accanto al cronometro: testo, ruolo e riquadro. */
export function badge(sc, kit, cfg) {
  const E = sc.etichette;
  const voci = [
    { id: "badge_base", testo: E[`badge_base_${cfg.base}`], ruolo: cfg.base === "latest" ? "avviso" : "ok" },
    { id: "badge_utente", testo: E[`badge_utente_${cfg.utente}`], ruolo: cfg.utente === "root" ? "avviso" : "ok" },
  ];
  return voci.map((v, i) => {
    const w = Math.ceil(kit.larghezzaStimata(v.testo, PX.testo, { grassetto: true }) + 16);
    return { ...v, x: G.badge.x1 - w, y: G.badge.y[i], w, h: G.badge.h };
  });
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

  const s = { vista: "build", comandi: [], ordine: "dipendenze_prima", base: "fissa", modifica: "nessuna", segreto: false, utente: "app", contenitori: [null, null, null], avvio: "nessuno" };
  let selezionato = 0;
  let ultimaCfg = null; // configurazione della build precedente (la cache)
  let ultimaBuild = null;
  let esito = null; // { testo, classe, dettagli: [{testo, classe}] }

  // ------------------------------------------------ finestra 3: comandi del passo
  const comandi = h("aside", { class: "pannello" });
  const segmento = (etichetta, valori, chiave, su) => h("div", { class: "segmentato", role: "group", "aria-label": etichetta },
    ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, E[`${chiave}_${v}`])));
  const bottone = (testo, su, primario) => h("button", { class: `btn ${primario ? "btn-primario" : ""} ps-bottone`.trim(), onclick: su }, testo);
  const gruppi = {};
  const segContainer = h("div", { class: "segmentato", role: "group", "aria-label": E.scegli_container },
    ...sc.nomi_contenitori.map((n, k) => h("button", { "data-v": String(k), onclick: () => { selezionato = k; aggiornaComandi(); } }, n)));
  gruppi.contenitori = h("div", {}, h("h4", {}, E.gruppo_contenitori), bottone(E.docker_run, () => azione("run"), true),
    h("h4", {}, E.scegli_container), segContainer, bottone(E.post, () => azione("post")), bottone(E.docker_rm, () => azione("rm")));
  const segModifica = segmento(E.gruppo_modifica, Object.keys(sc.modifiche), "modifica", (v) => { s.modifica = v; aggiornaComandi(); });
  gruppi.modifica = h("div", {}, h("h4", {}, E.gruppo_modifica), segModifica);
  const segOrdine = segmento(E.gruppo_ordine, ORDINI, "ordine", (v) => cambiaDockerfile({ ordine: v }));
  gruppi.ordine = h("div", {}, h("h4", {}, E.gruppo_ordine), segOrdine);
  const segBase = segmento(E.gruppo_base, BASI, "base", (v) => cambiaDockerfile({ base: v }));
  const segUtente = segmento(E.gruppo_utente, UTENTI, "utente", (v) => cambiaDockerfile({ utente: v }));
  const chiaveInp = h("input", { type: "checkbox", "aria-label": E.chiave_env, onchange: (e) => cambiaDockerfile({ segreto: e.target.checked }) });
  gruppi.trappole = h("div", {}, h("h4", {}, E.gruppo_base), segBase, h("h4", {}, E.gruppo_utente), segUtente,
    h("label", { class: "interruttore pericolo" }, h("span", {}, E.chiave_env), chiaveInp));
  gruppi.build = h("div", {}, bottone(E.docker_build, () => (s.vista === "confronto" ? confronto() : build()), true));
  gruppi.storia = h("div", {}, bottone(E.docker_history, () => lente()));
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
      if (esito.dettagli && esito.dettagli.length) {
        figli.push(h("h4", {}, esito.titolo_dettagli));
        figli.push(h("div", { class: "ps-dettagli" }, ...esito.dettagli.map((d) => h("div", { class: d.classe || "" }, d.testo))));
      }
    } else figli.push(h("p", { class: "ps-attesa", "aria-live": "polite" }, E.attesa));
    figli.push(h("div", { class: "ps-pratica" }, h("b", {}, E.pratica_titolo), E.pratica_testo));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    const premi = (g, v) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(v))));
    premi(segContainer, selezionato);
    premi(segModifica, s.modifica);
    premi(segOrdine, s.ordine);
    premi(segBase, s.base);
    premi(segUtente, s.utente);
    chiaveInp.checked = s.segreto;
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
  }
  const cfg = () => ({ ordine: s.ordine, base: s.base, utente: s.utente, segreto: s.segreto });
  const nota = (testo, ruolo, pos = G.note) => R.nota(note, { x: pos.x, y: pos.y, testo, ruolo, max: pos.max, grassetto: true, maxRighe: 2 });

  // ------------------------------------------------ vista build: Dockerfile + pila
  let V = null; // nodi della vista corrente
  function disegnaBuild() {
    strato.replaceChildren(); sopra.replaceChildren(); note.replaceChildren();
    const c = cfg();
    const righe = righeDockerfile(sc, c);
    V = { righe: [], strati: [], vista: "build" };
    const geo = geometriaEtichette(sc, kit, "build", c);
    const lab = (id) => geo.find((e) => e.id === id);
    const tc = lab("titolo_codice");
    strato.append(tx({ x: tc.x, y: tc.y, "font-size": tc.px, "font-weight": 800, fill: C("tenue") }, tc.testo));
    righe.forEach((r, i) => {
      const q = riquadroRiga(i);
      const g = s_("g", {});
      const fondo = s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 6, fill: C("carta"), stroke: C("linea"), "stroke-width": 1 });
      const e = lab(`riga_${r.id}`);
      const t = tx({ class: "ka-mono", x: e.x, y: e.y, "font-size": e.px, fill: C("inchiostro") }, e.testo);
      g.append(fondo, t);
      strato.append(g);
      V.righe.push({ g, fondo, t, r });
    });
    const cr = lab("cronometro");
    strato.append(tx({ x: cr.x, y: cr.y, "font-size": cr.px, "font-weight": 700, fill: C("tenue") }, cr.testo));
    V.badge = {};
    if (s.comandi.includes("trappole")) for (const bd of badge(sc, kit, c)) {
      const g = s_("g", {});
      const fondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 13, fill: C(bd.ruolo, "chiaro"), stroke: C(bd.ruolo), "stroke-width": 2 });
      const t = tx({ x: bd.x + 8, y: bd.y + 18, "font-size": PX.testo, "font-weight": 700, fill: C(bd.ruolo, "testo") }, bd.testo);
      g.append(fondo, t);
      strato.append(g);
      V.badge[bd.id] = g;
    }
    V.numero = tx({ x: cr.x, y: cr.y + 32, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, riempi(T.secondi_breve, { n: 0 }));
    strato.append(V.numero);
    // terreno della pila
    strato.append(s_("line", { x1: G.pila.x - 4, x2: G.pila.x + G.pila.w + 4, y1: G.pila.base_y + 2, y2: G.pila.base_y + 2, stroke: C("linea"), "stroke-width": 3, "stroke-linecap": "round" }));
    righe.forEach((r, i) => {
      const q = riquadroStrato(i);
      const g = s_("g", { opacity: 0 });
      const fondo = s_("rect", { class: "ka-bordo-fuoco", x: q.x, y: q.y, width: q.w, height: q.h, rx: 7, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
      const e = lab(`strato_${r.id}`);
      const nome = tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": 700, fill: C("inchiostro") }, e.testo);
      const st = tx({ x: q.x + q.w - 10, y: q.y + 19, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " ");
      g.append(fondo, nome, st);
      if (r.id === "env") g.append(chiaveIcona(q.x + q.w - 120, q.y + q.h / 2, "chiave"));
      if (r.id === "from") V.tagFrom = st;
      strato.append(g);
      V.strati.push({ g, fondo, nome, st, r, q });
    });
    V.gettone = s_("rect", { x: -18, y: -10, width: 36, height: 20, rx: 6, fill: C("azione"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
    sopra.append(V.gettone);
    R.posiziona(V.gettone, { x: riquadroRiga(0).x + riquadroRiga(0).w - 10, y: riquadroRiga(0).y + 13 });
    V.lente = s_("rect", { x: G.pila.x - 6, y: 0, width: G.pila.w + 12, height: G.pila.h + 8, rx: 9, fill: "none", stroke: C("agente", "testo"), "stroke-width": 3, opacity: 0 });
    sopra.append(V.lente);
  }
  function chiaveIcona(x, y, ruolo) {
    const g = s_("g", { "data-chiave": ruolo });
    g.append(s_("circle", { cx: x, cy: y, r: 6, fill: "none", stroke: C("errore", "testo"), "stroke-width": 3 }));
    g.append(s_("path", { d: `M${x + 6},${y} L${x + 20},${y} M${x + 15},${y} L${x + 15},${y + 5} M${x + 19},${y} L${x + 19},${y + 5}`, fill: "none", stroke: C("errore", "testo"), "stroke-width": 3, "stroke-linecap": "round" }));
    return g;
  }
  function coloraStrato(v, st, modifica) {
    const rif = st.rifatto;
    v.fondo.style.setProperty("fill", rif ? C("azione", "chiaro") : C("ok", "chiaro"));
    v.fondo.style.setProperty("stroke", rif ? C("azione") : C("ok"));
    v.st.textContent = rif ? riempi(T.stato_rifatto, { n: st.secondi }) : E.stato_cache;
    v.st.style.setProperty("fill", rif ? C("azione", "testo") : C("ok", "testo"));
    v.azione = () => spiegaStrato(st, modifica);
    if (!v.cliccabile) { v.cliccabile = true; R.cliccabile(v.g, riempi(E.apri_strato, { nome: st.nome }), () => v.azione()); }
  }
  function spiegaStrato(st, modifica) {
    note.replaceChildren();
    esito = { testo: percheStrato(sc, st, modifica), classe: st.rifatto ? (st.causa === "sotto" ? "avviso" : "neutro") : "ok", dettagli: ultimaBuild ? dettagliBuild(ultimaBuild) : [], titolo_dettagli: E.titolo_strati };
    disegnaDestra();
    const v = V.strati.find((x) => x.r.id === st.id);
    if (v) R.pulsa(v.g, { scala: 1.04 });
  }
  function dettagliBuild(r) {
    return r.strati.slice().reverse().map((x) => ({ testo: `${x.rifatto ? riempi(T.stato_rifatto, { n: x.secondi }) : E.stato_cache} · ${x.testo}`, classe: x.rifatto ? "" : "ps-verde" }));
  }
  async function build() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    disegnaBuild();
    esito = null;
    disegnaDestra();
    const modifica = s.modifica;
    const r = ricostruisci(sc, ultimaCfg || cfg(), cfg(), modifica);
    ultimaCfg = cfg();
    ultimaBuild = r;
    // le righe toccate dalla modifica si accendono prima della salita
    const cambiate = r.strati.map((x, i) => (x.causa === "riga" || x.causa === "file" ? i : -1)).filter((i) => i >= 0);
    for (const i of cambiate) { V.righe[i].fondo.style.setProperty("stroke", C("azione")); V.righe[i].fondo.style.setProperty("fill", C("azione", "chiaro")); }
    let tot = 0;
    for (let i = 0; i < r.strati.length; i++) {
      const st = r.strati[i];
      const v = V.strati[i];
      V.righe[i].fondo.style.setProperty("stroke-width", "2.5");
      const tr = kit.tracciato(viaggioStrato(i, i));
      V.gettone.style.setProperty("fill", st.rifatto ? C("azione") : C("ok"));
      V.gettone.setAttribute("opacity", "1");
      if (!(await R.viaggia(V.gettone, tr, { durata: D.viaggio * 0.4 }))) return false;
      V.gettone.setAttribute("opacity", "0");
      coloraStrato(v, st, modifica);
      if (!(await R.anima(v.g, [{ opacity: 0, translate: "0px -10px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.breve * 1.5, curva: kit.CURVE.rimbalzo }))) return false;
      V.righe[i].fondo.style.setProperty("stroke-width", "1");
      if (st.secondi) {
        const da = tot; tot += st.secondi;
        if (!(await R.contatore(V.numero, da, tot, { durata: Math.min(D.lunga * 1.5, 60 * st.secondi), formatta: (n) => riempi(T.secondi_breve, { n }) }))) return false;
      }
    }
    V.numero.textContent = riempi(T.secondi_breve, { n: r.totale });
    R.pulsa(V.numero, { scala: 1.15 });
    const primo = r.strati.find((x) => x.rifatto);
    // un solo avviso, scelto prima dell'attesa (un «else» agganciato al controllo della corsa li mescolava)
    if (primo && primo.causa !== "riga") await nota(riempi(T.nota_cascata, { nome: primo.nome }), "azione").comparsa;
    else if (!primo) await nota(T.nota_tutto_cache, "ok").comparsa;
    if (via()) return false;
    esito = { testo: `${esitoBuild(sc, r)} ${E.invito_clic}`, classe: r.totale > sc.parametri.soglia_lenta ? "avviso" : "ok", dettagli: dettagliBuild(r), titolo_dettagli: E.titolo_strati };
    disegnaDestra();
    return true;
  }
  async function lente() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    if (!V || V.vista !== "build") disegnaBuild();
    note.replaceChildren();
    const r = ultimaBuild && righeDockerfile(sc, ultimaCfg).length === V.strati.length ? ultimaBuild : ricostruisci(sc, cfg(), cfg(), "nessuna");
    V.strati.forEach((v, i) => { coloraStrato(v, r.strati[i], "nessuna"); v.g.setAttribute("opacity", "1"); v.g.style.setProperty("opacity", "1"); });
    const st = storia(sc, cfg());
    V.lente.setAttribute("opacity", "1");
    let trovata = null;
    for (let i = V.strati.length - 1; i >= 0; i--) {
      const q = V.strati[i].q;
      if (!(await R.anima(V.lente, [{ transform: `translate(0px, ${q.y - 4}px)` }], { durata: D.media, curva: kit.CURVE.muove }))) return false;
      if (V.strati[i].r.id === "env") {
        trovata = V.strati[i];
        trovata.fondo.style.setProperty("fill", C("errore", "chiaro"));
        trovata.fondo.style.setProperty("stroke", C("errore"));
        await R.scuoti(trovata.g);
        if (via()) return false;
      }
    }
    V.lente.setAttribute("opacity", "0");
    // chiave trovata OPPURE assente: prima un «else» agganciato al controllo della corsa mostrava «assente» anche dopo «trovata»
    await nota(trovata ? T.nota_chiave_trovata : T.nota_chiave_assente, trovata ? "errore" : "ok").comparsa;
    if (via()) return false;
    esito = {
      testo: trovata ? T.esito_storia_chiave : T.esito_storia_pulita, classe: trovata ? "male" : "ok", titolo_dettagli: E.titolo_storia,
      dettagli: st.map((x) => ({ testo: x.testo, classe: x.segreto ? "ps-rosso" : "" })),
    };
    const t = trappole(cfg());
    const avvisi = [t.latest ? T.avviso_latest : null, t.root ? T.avviso_root : null].filter(Boolean);
    if (avvisi.length) esito.testo = `${esito.testo} ${avvisi.join(" ")}`;
    if (avvisi.length && !trovata) esito.classe = "avviso";
    disegnaDestra();
    return true;
  }
  function cambiaDockerfile(diff) {
    Object.assign(s, diff);
    aggiornaComandi();
    if (V && V.vista === "confronto") { confronto(); return; }
    R.annulla();
    disegnaBuild();
    // la riga cambiata lampeggia: la prossima build parte da lì
    esito = { testo: T.dockerfile_cambiato, classe: "neutro", dettagli: [], titolo_dettagli: "" };
    disegnaDestra();
    const nuove = righeDockerfile(sc, cfg());
    const vecchie = ultimaCfg ? righeDockerfile(sc, ultimaCfg) : [];
    nuove.forEach((r, i) => { if (!vecchie[i] || vecchie[i].testo !== r.testo) { V.righe[i].fondo.style.setProperty("fill", C("azione", "chiaro")); R.pulsa(V.righe[i].g, { scala: 1.03 }); } });
    const toccata = "base" in diff ? "badge_base" : "utente" in diff ? "badge_utente" : null;
    if (toccata && V.badge[toccata]) R.pulsa(V.badge[toccata], { scala: 1.12 });
  }

  // ------------------------------------------------ vista confronto: due pile, stessa modifica
  async function confronto() {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    strato.replaceChildren(); sopra.replaceChildren(); note.replaceChildren();
    V = { vista: "confronto", colonne: [] };
    esito = null;
    disegnaDestra();
    const geo = geometriaEtichette(sc, kit, "confronto", cfg());
    const risultati = ORDINI.map((o) => ricostruisci(sc, { ...cfg(), ordine: o }, { ...cfg(), ordine: o }, s.modifica));
    ORDINI.forEach((o, k) => {
      const col = G.confronto.colonne[k];
      const t = geo.find((e) => e.id === `titolo_${o}`);
      strato.append(tx({ x: t.x, y: t.y, "font-size": t.px, "font-weight": 800, fill: C("inchiostro") }, t.testo));
      const numero = tx({ x: col.x + 4, y: G.confronto.numero_y, "font-size": PX.numero, "font-weight": 800, fill: C("agente", "testo") }, riempi(T.secondi_breve, { n: 0 }));
      strato.append(numero, s_("line", { x1: col.x, x2: col.x + col.w, y1: G.confronto.base_y + 2, y2: G.confronto.base_y + 2, stroke: C("linea"), "stroke-width": 3 }));
      const strati = risultati[k].strati.map((st, i) => {
        const q = riquadroConfronto(k, i);
        const g = s_("g", { opacity: 0 });
        const fondo = s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 7, fill: C("neutro", "chiaro"), stroke: C("neutro"), "stroke-width": 2 });
        const e = geo.find((x) => x.id === `strato_${o}_${st.id}`);
        const nome = tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": 700, fill: C("inchiostro") }, e.testo);
        const stt = tx({ x: q.x + q.w - 10, y: q.y + 19, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("tenue") }, " ");
        g.append(fondo, nome, stt);
        strato.append(g);
        return { g, fondo, st: stt, nome };
      });
      V.colonne.push({ numero, strati });
    });
    // le due pile salgono insieme, strato per strato; i cronometri contano
    const tot = [0, 0];
    const n = Math.max(...risultati.map((x) => x.strati.length));
    for (let i = 0; i < n; i++) {
      const passi = ORDINI.map((o, k) => (async () => {
        const st = risultati[k].strati[i];
        if (!st) return true;
        const v = V.colonne[k].strati[i];
        coloraStrato(v, st, s.modifica);
        if (!(await R.anima(v.g, [{ opacity: 0, translate: "0px -14px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
        if (!st.secondi) return true;
        const da = tot[k]; tot[k] += st.secondi;
        return R.contatore(V.colonne[k].numero, da, tot[k], { durata: Math.min(D.lunga * 1.5, 60 * st.secondi), formatta: (x) => riempi(T.secondi_breve, { n: x }) });
      })());
      if (!(await Promise.all(passi)).every(Boolean)) return false;
    }
    V.colonne.forEach((c, k) => { c.numero.textContent = riempi(T.secondi_breve, { n: risultati[k].totale }); });
    const [a, b] = risultati;
    esito = {
      testo: riempi(T.esito_confronto, { modifica: E[`modifica_${s.modifica}`], prima: plurale(T, "n_secondi", a.totale), dopo: plurale(T, "n_secondi", b.totale) }),
      classe: a.totale > b.totale ? "avviso" : "ok", titolo_dettagli: E.titolo_confronto,
      dettagli: ORDINI.map((o, k) => ({ testo: `${E[`ordine_${o}`]}: ${riempi(T.esito_build, { secondi: plurale(T, "n_secondi", risultati[k].totale), cache: plurale(T, "n_cache", risultati[k].cache), rifatti: plurale(T, "n_rifatti", risultati[k].rifatti) })}` })),
    };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista contenitori: un'immagine, tanti container
  function disegnaContenitori() {
    strato.replaceChildren(); sopra.replaceChildren(); note.replaceChildren();
    V = { vista: "contenitori", slot: [] };
    const geo = geometriaEtichette(sc, kit, "contenitori", cfg());
    const lab = (id) => geo.find((e) => e.id === id);
    const ti = lab("titolo_immagine"), sl = lab("sola_lettura");
    strato.append(tx({ x: ti.x, y: ti.y, "font-size": ti.px, "font-weight": 800, fill: C("dato", "testo") }, ti.testo));
    strato.append(tx({ x: sl.x, y: sl.y, "font-size": sl.px, fill: C("tenue") }, sl.testo));
    V.immagine = s_("g", {});
    sc.strati_immagine.forEach((n, i) => {
      const q = riquadroImmagine(i);
      const e = lab(`immagine_${i}`);
      V.immagine.append(s_("rect", { x: q.x, y: q.y, width: q.w, height: q.h, rx: 7, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2 }),
        tx({ x: e.x, y: e.y, "font-size": e.px, "font-weight": 700, fill: C("dato", "testo") }, e.testo));
    });
    strato.append(V.immagine);
    const p = lab("post");
    const postG = s_("g", {});
    const wPost = kit.larghezzaStimata(p.testo, p.px, { mono: true, grassetto: true }) + 20;
    postG.append(s_("rect", { x: p.x - wPost / 2, y: p.y - 18, width: wPost, height: 26, rx: 13, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 }),
      tx({ class: "ka-mono", x: p.x, y: p.y, "text-anchor": "middle", "font-size": p.px, "font-weight": 700, fill: C("azione", "testo") }, p.testo));
    strato.append(postG);
    sc.nomi_contenitori.forEach((nome, k) => {
      const q = riquadroSlot(k);
      const g = s_("g", {});
      const fondo = s_("rect", { x: q.fondo.x, y: q.fondo.y, width: q.fondo.w, height: q.fondo.h, rx: 8, fill: C("carta"), stroke: C("dato"), "stroke-width": 1.5, "stroke-dasharray": "5 4" });
      const ef = lab(`fondo_${k}`);
      const tFondo = tx({ x: ef.x, y: ef.y, "text-anchor": "middle", "font-size": ef.px, fill: C("dato", "testo") }, ef.testo);
      const scr = s_("rect", { x: q.scrivibile.x, y: q.scrivibile.y, width: q.scrivibile.w, height: q.scrivibile.h, rx: 8, fill: C("azione", "chiaro"), stroke: C("azione"), "stroke-width": 2 });
      const tNome = tx({ x: q.x + 10, y: q.scrivibile.y + 24, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, nome);
      const tConta = tx({ x: q.x + q.w - 10, y: q.scrivibile.y + 24, "text-anchor": "end", "font-size": PX.testo, "font-weight": 700, fill: C("azione", "testo") }, " ");
      const pallini = s_("g", {});
      g.append(fondo, tFondo, scr, tNome, tConta, pallini);
      const vuoto = s_("rect", { x: q.x, y: q.scrivibile.y, width: q.w, height: q.fondo.y + q.fondo.h - q.scrivibile.y, rx: 10, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "6 6" });
      strato.append(vuoto, g);
      V.slot.push({ g, tConta, pallini, vuoto });
    });
    V.gettone = s_("g", { opacity: 0 });
    V.gettone.append(s_("circle", { cx: 0, cy: 0, r: 8, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }));
    V.ombra = s_("rect", { x: -40, y: -24, width: 80, height: 48, rx: 8, fill: C("dato", "chiaro"), stroke: C("dato"), "stroke-width": 2, opacity: 0 });
    R.posiziona(V.gettone, { x: G.post.x, y: G.post.y + 14 });
    R.posiziona(V.ombra, viaggioRun(0)[0].cubica[0]);
    sopra.append(V.ombra, V.gettone);
    disegnaSlot();
  }
  function disegnaSlot() {
    s.contenitori.forEach((n, k) => {
      const v = V.slot[k];
      const vivo = n !== null;
      v.g.setAttribute("opacity", vivo ? "1" : "0");
      v.g.style.removeProperty("opacity");
      v.g.style.removeProperty("transform");
      v.vuoto.setAttribute("opacity", vivo ? "0" : "1");
      v.tConta.textContent = vivo ? plurale(T, "n_lead", n) : " ";
      v.pallini.replaceChildren(...Array.from({ length: vivo ? Math.min(n, sc.parametri.lead_visibili) : 0 }, (_, j) => { const c = pallino(k, j); return s_("circle", { cx: c.x, cy: c.y, r: 9, fill: C("azione"), stroke: C("carta"), "stroke-width": 1.5 }); }));
    });
  }
  async function azione(tipo) {
    R.annulla();
    const g0 = R.generazione; // un disegno nuovo (altro comando) ferma questa animazione
    const via = () => g0 !== R.generazione;
    if (!V || V.vista !== "contenitori") disegnaContenitori();
    note.replaceChildren();
    disegnaSlot();
    const r = azioneContainer(sc, s.contenitori, tipo, selezionato);
    esito = null;
    disegnaDestra();
    if (r.esito === "pieno" || r.esito === "assente") {
      await nota(esitoContainer(sc, r), "avviso", G.nota_alta).comparsa;
      if (via()) return false;
      esito = { testo: esitoContainer(sc, r), classe: "avviso" };
      disegnaDestra();
      return true;
    }
    if (r.esito === "run") {
      const tr = kit.tracciato(viaggioRun(r.k));
      V.ombra.setAttribute("opacity", "1");
      await R.pulsa(V.immagine, { scala: 1.03 });
      if (via()) return false;
      if (!(await R.viaggia(V.ombra, tr))) return false;
      V.ombra.setAttribute("opacity", "0");
      s.contenitori = r.cont;
      disegnaSlot();
      if (!(await R.anima(V.slot[r.k].g, [{ opacity: 0, transform: "translate(0px, 20px)" }, { opacity: 1, transform: "translate(0px, 0px)" }], { durata: D.media, curva: kit.CURVE.rimbalzo }))) return false;
      selezionato = r.k;
    } else if (r.esito === "post") {
      const j = Math.min(r.cont[r.k] - 1, sc.parametri.lead_visibili - 1);
      const tr = kit.tracciato(viaggioLead(r.k, j));
      R.posiziona(V.gettone, tr.inizio);
      V.gettone.setAttribute("opacity", "1");
      if (!(await R.viaggia(V.gettone, tr))) return false;
      V.gettone.setAttribute("opacity", "0");
      s.contenitori = r.cont;
      disegnaSlot();
      await R.pulsa(V.slot[r.k].tConta, { scala: 1.2 });
      if (via()) return false;
    } else {
      const v = V.slot[r.k];
      await R.scuoti(v.g);
      if (via()) return false;
      if (!(await R.anima(v.g, [{ opacity: 1, transform: "translate(0px, 0px)" }, { opacity: 0, transform: "translate(0px, 40px)" }], { durata: D.lunga, curva: kit.CURVE.esce }))) return false;
      s.contenitori = r.cont;
      disegnaSlot();
      await R.pulsa(V.immagine, { scala: 1.04 });
      if (via()) return false;
      await nota(T.nota_immagine_ferma, "dato", G.nota_alta).comparsa;
      if (via()) return false;
    }
    esito = { testo: esitoContainer(sc, r), classe: r.esito === "rm" && r.persi ? "avviso" : "ok", titolo_dettagli: E.titolo_ps, dettagli: dockerPs() };
    aggiornaComandi();
    disegnaDestra();
    return true;
  }
  function dockerPs() {
    const vivi = s.contenitori.map((n, k) => (n === null ? null : { testo: `${sc.nomi_contenitori[k]} · ${E.immagine} · ${plurale(T, "n_lead", n)}` })).filter(Boolean);
    return vivi.length ? vivi : [{ testo: E.nessun_container }];
  }

  // ------------------------------------------------ stato del passo
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!ORDINI.includes(nuovo.ordine)) throw new Error(`stato_animazione: ordine sconosciuto «${nuovo.ordine}»`);
    if (!BASI.includes(nuovo.base)) throw new Error(`stato_animazione: base sconosciuta «${nuovo.base}»`);
    if (!UTENTI.includes(nuovo.utente)) throw new Error(`stato_animazione: utente sconosciuto «${nuovo.utente}»`);
    if (!sc.modifiche[nuovo.modifica]) throw new Error(`stato_animazione: modifica sconosciuta «${nuovo.modifica}»`);
    if (typeof nuovo.segreto !== "boolean") throw new Error("stato_animazione: segreto non booleano");
    if (!AVVII.includes(nuovo.avvio)) throw new Error(`stato_animazione: avvio sconosciuto «${nuovo.avvio}»`);
    if (!Array.isArray(nuovo.comandi) || nuovo.comandi.some((g) => !GRUPPI.includes(g))) throw new Error(`stato_animazione: comandi ammessi ${GRUPPI.join(", ")}`);
    azioneContainer(sc, nuovo.contenitori, "run", 0); // valida la forma dei posti
    R.annulla();
    Object.assign(s, nuovo, { contenitori: [...nuovo.contenitori], comandi: [...nuovo.comandi] });
    selezionato = Math.max(0, s.contenitori.findIndex((x) => x !== null));
    ultimaCfg = cfg(); // la cache è calda: l'ultima build era lo stesso Dockerfile
    ultimaBuild = null;
    esito = null;
    aggiornaComandi();
    disegnaDestra();
    if (s.vista === "contenitori") { disegnaContenitori(); return; }
    if (s.vista === "confronto") { if (s.avvio === "build") confronto(); else { strato.replaceChildren(); V = { vista: "confronto" }; } return; }
    disegnaBuild();
    if (s.avvio === "build") { build(); return; }
    // nessun avvio: la pila resta com'era dopo l'ultima build (tutto in cache), pronta per i comandi
    const r = ricostruisci(sc, cfg(), cfg(), "nessuna");
    V.strati.forEach((v, i) => { coloraStrato(v, r.strati[i], "nessuna"); v.g.setAttribute("opacity", "1"); });
    V.numero.textContent = riempi(T.secondi_breve, { n: 0 });
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, build, lente, confronto, azione, esito: () => esito },
  };
}
