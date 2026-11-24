// Lezione interattiva "Segreti e porte: i casi rari" (PO6.3, approfondimento C di O6; componente quadro_valvole),
// scritta con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Vista «valvole»: a
// sinistra le quattro provenienze di un valore (il devcontainer.json, il segreto del Codespace dell'account, i segreti
// del repo e dell'organizzazione), ognuna con il suo cerchio e la sua linea verso il Codespace. Il valore scorre fino
// al terminale, dove il controllo del nucleo (segreto.py, accorciato) dice «presente» o «assente», mai il valore; una
// chiave scritta nel file scende anche nella storia dei commit (rossa); un segreto aggiunto a Codespace acceso aspetta
// davanti alla parete finche' il Codespace non viene fermato e riaperto; un nome non valido fa diventare rosso il
// cerchio; con due CRM_TOKEN (repo e organizzazione) passa quello del repo. Vista «porte»: le porte 8000 e 8025 con la
// loro visibilita', tre persone che provano ad aprirle e il contatore di chi vede i dati dei contatti. «Decidi tu»:
// «Controlla» ripercorre la prima situazione, «Mostra la prossima» le altre, una per pressione (mai a tempo). La
// finestra 4 mostra la legenda della scena. Tutti i testi, le regole dei nomi e i dati vengono dallo scenario.

const COMPONENTE = "quadro_valvole";
const VISTE = ["valvole", "porte", "decidi"];
const VB = { w: 600, h: 400 };
const PX = { nome: 15, testo: 14, numero: 26 };
const G = {
  fonte: { x: 8, y0: 36, w: 168, h: 64, passo: 76 },
  valvola_x: 190,
  ingresso: { x: 300, y: 182 },
  cs: { x: 300, y: 36, w: 292, h: 292 },
  chip: { x: 484, y: 42, w: 100, h: 24 },
  term: { x: 308, y: 72, w: 276, h: 248, riga0: 96, passo: 24 },
  storia: { x: 8, y: 340, w: 584, h: 48 },
  csP: { x: 8, y: 36, w: 236, h: 276 },
  porta: { y0: 104, passo: 104, x: 220, w: 32, h: 84 },
  visitatore: { x: 556, y0: 96, passo: 100, r: 16 },
  indirizzi_y: [338, 362],
  contatore: { x: 312, y: 360 },
};
const TERMINALE_RIGHE = 10;

const STILE = `
.lz-${COMPONENTE} .qv-comando { margin-bottom: 10px; }
.lz-${COMPONENTE} .qv-comando h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .qv-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .qv-esercizio { margin-top: 10px; padding: 8px 10px; border: 2px dashed var(--ka-ok); border-radius: 10px; font-size: 14px; }
.lz-${COMPONENTE} .qv-esercizio b { color: var(--ka-ok-testo); display: block; margin-bottom: 4px; }
.lz-${COMPONENTE} .qv-esercizio ul { margin: 0; padding-left: 18px; }
.lz-${COMPONENTE} .qv-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .qv-casi { display: grid; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .qv-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .qv-caso.qv-corrente { border-color: var(--ka-azione); }
.lz-${COMPONENTE} .qv-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .qv-caso.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .qv-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .qv-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .qv-voce { margin: 3px 0; }
.lz-${COMPONENTE} .qv-caso.sbagliato, .lz-${COMPONENTE} .qv-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .qv-caso .qv-verdetto { margin-top: 4px; }
.lz-${COMPONENTE} .qv-esiti { display: grid; gap: 5px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
/** Regole dei nomi dei segreti (dallo scenario): caratteri ammessi, niente cifra iniziale, niente prefisso riservato. */
export function nomeValido(sc, nome) {
  const r = sc.regole_nomi;
  if (!new RegExp(r.ammessi).test(nome)) return false;
  if (r.cifra_iniziale_vietata && /^[0-9]/.test(nome)) return false;
  return !nome.toUpperCase().startsWith(r.prefisso_vietato.toUpperCase());
}
/**
 * I flussi della vista valvole: per ogni tessera da dove parte, come finisce (entra, file, attesa, rifiutato,
 * vuoto, scontro) e le righe che scrive nel terminale; piu' l'esito complessivo.
 */
export function flussi(sc, s) {
  const T = sc.testi;
  const out = [{ id: "libera", fonte: "file", nome: sc.variabile_libera, fine: "entra", righe: [{ testo: riempi(T.cmd_echo, { nome: sc.variabile_libera }), tipo: "cmd" }, { testo: T.riga_backend, tipo: "ok" }] }];
  // il controllo (segreto.py) cerca sempre il nome che il programma usa: un nome rifiutato non crea nessun segreto
  const cmd = { testo: riempi(T.cmd_controllo, { nome: sc.segreto }), tipo: "cmd" };
  const val = (k) => riempi(T[k], { nome: sc.segreto });
  if (s.dove === "nessuno") out.push({ id: "segreto", fonte: null, nome: sc.segreto, fine: "vuoto", righe: [cmd, { testo: val("val_vuota"), tipo: "avviso" }] });
  else if (s.dove === "file") out.push({ id: "segreto", fonte: "file", nome: sc.segreto, fine: "file", righe: [cmd, { testo: val("val_file"), tipo: "errore" }] });
  else if (!nomeValido(sc, s.nome)) out.push({ id: "segreto", fonte: "personale", nome: s.nome, fine: "rifiutato", righe: [cmd, { testo: val("val_rifiutato"), tipo: "errore" }] });
  else if (s.momento === "dopo" && !s.riavviato) out.push({ id: "segreto", fonte: "personale", nome: s.nome, fine: "attesa", righe: [cmd, { testo: val("val_vuota"), tipo: "avviso" }] });
  else out.push({ id: "segreto", fonte: "personale", nome: s.nome, fine: "entra", righe: [cmd, { testo: val("val_segreto"), tipo: "ok" }] });
  if (s.conflitto) {
    out.push({ id: "org", fonte: "org", nome: sc.token_conflitto, fine: "scontro", righe: [] });
    out.push({ id: "repo", fonte: "repo", nome: sc.token_conflitto, fine: "entra", righe: [{ testo: riempi(T.cmd_controllo, { nome: sc.token_conflitto }), tipo: "cmd" }, { testo: riempi(T.val_repo, { nome: sc.token_conflitto }), tipo: "ok" }] });
  }
  return out;
}
/** Esito della vista valvole (finestra ④): testi e classe peggiore. */
export function esitoValvole(sc, s) {
  const T = sc.testi;
  const f = flussi(sc, s).find((x) => x.id === "segreto");
  const mappa = { entra: ["esito_segreto", "ok"], file: ["esito_file", "errore"], vuoto: ["esito_nessuno", "avviso"], attesa: ["esito_attesa", "avviso"], rifiutato: ["esito_rifiutato", "errore"] };
  let [chiave, classe] = mappa[f.fine];
  if (f.fine === "entra" && s.momento === "dopo" && s.riavviato) chiave = "esito_riaperto";
  const righe = [riempi(T[chiave], { nome: f.nome })];
  if (s.conflitto) righe.push(T.esito_conflitto);
  return { righe, classe, chiaveNelRepo: f.fine === "file" };
}
/** Chi entra da quale porta: visitatori ammessi secondo la visibilita' di ogni porta. */
export function accessi(sc, s) {
  return sc.visitatori.map((v) => ({ id: v.id, porte: sc.porte.map((p) => ({ numero: p.numero, entra: v.ammesso.includes(s[p.campo]) })) }));
}
/** Quante persone vedono i dati dei contatti (almeno una porta aperta per loro). */
export function vedonoContatti(sc, s) {
  return accessi(sc, s).filter((a) => a.porte.some((p) => p.entra)).length;
}
export function esitoPorte(sc, s) {
  const T = sc.testi, E = sc.etichette;
  const n = vedonoContatti(sc, s);
  const chi = n === 1 ? T.chi_1 : riempi(T.chi_n, { n });
  const righe = [riempi(T.esito_porte, { v8000: E[`vis_${s.vis_8000}`], v8025: E[`vis_${s.vis_8025}`], chi })];
  if (!s.attributi) righe.push(T.esito_attributi_no);
  const classe = sc.porte.some((p) => s[p.campo] === "public") ? "errore" : n > 1 ? "avviso" : "ok";
  return { righe, classe, n };
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.risposte.find((a) => a.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali }) };
}
export function indiciRisposte(sc) { return sc.casi.map((c) => sc.risposte.findIndex((a) => a.id === c.migliore)); }

// ------------------------------------------------------------------ geometria (pura)

export function riquadroFonte(i) { return { x: G.fonte.x, y: G.fonte.y0 + i * G.fonte.passo, w: G.fonte.w, h: G.fonte.h }; }
export function centroFonte(i) { const r = riquadroFonte(i); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
export function tracciatoTubo(i) {
  const cy = centroFonte(i).y;
  const a = { x: G.valvola_x + 9, y: cy };
  return [{ cubica: [a, { x: 250, y: cy }, { x: 250, y: G.ingresso.y }, { x: G.ingresso.x, y: G.ingresso.y }] }];
}
export function tracciatoStoria() {
  const r = riquadroFonte(0);
  return [{ cubica: [{ x: r.x + r.w, y: r.y + 16 }, { x: 288, y: r.y + 16 }, { x: 288, y: 300 }, { x: 288, y: G.storia.y + 14 }] }];
}
export function rigaY(k) { return G.term.riga0 + k * G.term.passo; }
export function centroPorta(i) { return { x: G.porta.x + G.porta.w / 2, y: G.porta.y0 + i * G.porta.passo + G.porta.h / 2 }; }
export function centroVisitatore(j) { return { x: G.visitatore.x, y: G.visitatore.y0 + j * G.visitatore.passo }; }
export function tracciatoVisita(j, i) {
  const a = centroVisitatore(j);
  const p = centroPorta(i);
  const b = { x: G.porta.x + G.porta.w + 18, y: p.y };
  return [{ cubica: [{ x: a.x, y: a.y }, { x: 420, y: a.y }, { x: 360, y: b.y }, b] }]; // parte e torna al centro di casa
}
/** Etichette fisse e variabili della scena, per il disegno e per le prove. */
export function geometriaEtichette(sc, kit, s) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const titoli = (x, y, riq) => {
    const lista = s.vista === "decidi" ? sc.casi.map((_, i) => riempi(T.situazione, { n: i + 1, totale: sc.casi.length })) : [E.codespace];
    lista.forEach((tt, i) => out.push({ id: `titolo_${i}`, x, y, anchor: "start", testo: tt, px: PX.nome, grassetto: true, riquadro: riq, alternativa: "titolo" }));
  };
  const vistaScena = s.vista === "decidi" ? s.vista_caso || "valvole" : s.vista;
  if (vistaScena === "valvole") {
    sc.fonti.forEach((f, i) => {
      const r = riquadroFonte(i);
      const riq = { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h };
      out.push({ id: `fonte_${f.id}`, x: r.x + 10, y: r.y + 24, anchor: "start", testo: f.titolo, px: PX.testo, grassetto: true, mono: f.mono, riquadro: riq });
      out.push({ id: `sotto_${f.id}`, x: r.x + 10, y: r.y + 46, anchor: "start", testo: f.sotto, px: PX.testo, mono: f.mono, riquadro: riq, alternativa: `sotto_${f.id}` });
      out.push({ id: `rifiutato_${f.id}`, x: r.x + 10, y: r.y + 46, anchor: "start", testo: E.nome_rifiutato, px: PX.testo, grassetto: true, riquadro: riq, alternativa: `sotto_${f.id}` });
    });
    const cs = { x0: G.cs.x, x1: G.chip.x - 4, y0: G.cs.y, y1: G.cs.y + 30 };
    titoli(G.cs.x + 12, G.cs.y + 22, cs);
    const ch = { x0: G.chip.x, x1: G.chip.x + G.chip.w, y0: G.chip.y, y1: G.chip.y + G.chip.h };
    for (const k of ["stato_acceso", "stato_fermo", "stato_riavviato"]) out.push({ id: k, x: G.chip.x + G.chip.w / 2, y: G.chip.y + 17, anchor: "middle", testo: E[k], px: PX.testo, grassetto: true, riquadro: ch, alternativa: "chip" });
    const st = { x0: G.storia.x, x1: G.storia.x + G.storia.w, y0: G.storia.y, y1: G.storia.y + G.storia.h };
    out.push({ id: "storia", x: G.storia.x + 12, y: G.storia.y + 30, anchor: "start", testo: E.storia, px: PX.testo, grassetto: true, riquadro: st });
    for (const k of ["storia_chiave", "storia_pulita"]) out.push({ id: k, x: G.storia.x + G.storia.w - 12, y: G.storia.y + 30, anchor: "end", testo: E[k], px: PX.testo, grassetto: true, riquadro: st, alternativa: "storia_stato" });
  } else {
    const b = { x0: G.csP.x, x1: G.csP.x + G.csP.w, y0: G.csP.y, y1: G.csP.y + G.csP.h };
    titoli(G.csP.x + 12, G.csP.y + 22, b);
    out.push({ id: "contatti", x: G.csP.x + 12, y: G.csP.y + 46, anchor: "start", testo: E.contatti, px: PX.testo, riquadro: b });
    sc.porte.forEach((p, i) => {
      const y = G.porta.y0 + i * G.porta.passo;
      const riq = { x0: G.csP.x, x1: G.porta.x - 4, y0: y - 4, y1: y + G.porta.h + 4 };
      out.push({ id: `porta_${p.numero}`, x: G.csP.x + 12, y: y + 16, anchor: "start", testo: String(p.numero), px: PX.nome, grassetto: true, riquadro: riq });
      out.push({ id: `etichetta_${p.numero}`, x: G.csP.x + 12, y: y + 38, anchor: "start", testo: p.etichetta, px: PX.testo, riquadro: riq });
      for (const v of ["private", "org", "public"]) out.push({ id: `vis_${p.numero}_${v}`, x: G.csP.x + 20, y: y + 68, anchor: "start", testo: E[`vis_${v}`], px: PX.testo, grassetto: true, riquadro: { ...riq, x0: G.csP.x + 12, x1: G.csP.x + 12 + 140 }, alternativa: `vis_${p.numero}` });
    });
    sc.visitatori.forEach((v, j) => {
      const c = centroVisitatore(j);
      out.push({ id: `visitatore_${v.id}`, x: c.x - G.visitatore.r - 8, y: c.y + 5, anchor: "end", testo: v.nome, px: PX.testo, grassetto: true, riquadro: { x0: 300, x1: c.x - G.visitatore.r, y0: c.y - 16, y1: c.y + 16 } });
    });
    sc.porte.forEach((p, i) => out.push({ id: `indirizzo_${p.numero}`, x: G.csP.x, y: G.indirizzi_y[i], anchor: "start", testo: riempi(E.indirizzo, { porta: p.numero }), px: PX.testo, mono: true, riquadro: { x0: 0, x1: G.contatore.x - 8, y0: 320, y1: VB.h } }));
    out.push({ id: "vedono", x: G.contatore.x, y: G.contatore.y, anchor: "start", testo: E.vedono, px: PX.testo, grassetto: true, riquadro: { x0: G.contatore.x - 4, x1: VB.w, y0: 320, y1: VB.h } });
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
export function limiti() {
  return { terminale: { max: G.term.w - 16, righe: TERMINALE_RIGHE, px: PX.testo }, tessera: { max: 150 }, numero_x: (kit, E) => G.contatore.x + kit.larghezzaStimata(E.vedono, PX.testo, { grassetto: true }) + 10 };
}
export const VIEWBOX = VB;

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
  const RUOLO = { ok: "ok", avviso: "avviso", errore: "errore", cmd: "tenue" };
  const CLASSE = { ok: "ok", avviso: "avviso", errore: "male" };
  const RUOLO_VIS = { private: "ok", org: "avviso", public: "errore" };

  const s = { vista: "valvole", comandi: [], ...sc.riferimento, scelte: {}, verificato: false };
  let ultimoEsito = null;
  let casoCorrente = -1;
  let verificati = 0;

  // ------------------------------------------------ comandi (finestra ③)
  const comandi = h("aside", { class: "pannello" });
  const zone = {};
  const bottoni = {};
  for (const c of sc.comandi) {
    if (c.tipo === "azione") {
      zone[c.id] = h("div", { class: "qv-comando", "data-comando": c.id }, h("button", { class: "btn btn-primario", style: { width: "100%", "justify-content": "center" }, onclick: () => riapri() }, c.etichetta));
      continue;
    }
    const lunghi = c.valori.some((v) => v.testo.length > 12);
    bottoni[c.id] = c.valori.map((v) => h("button", { "data-v": String(v.v), onclick: () => cambia({ [c.campo]: v.v }) }, v.testo));
    zone[c.id] = h("div", { class: "qv-comando", "data-comando": c.id }, h("h4", {}, c.etichetta), h("div", { class: `segmentato${lunghi ? " verticale" : ""}`, role: "group", "aria-label": c.etichetta }, ...bottoni[c.id]));
  }
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte.map((a) => h("option", { value: a.id }, a.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "qv-scelta" }, h("span", {}, riempi(T.situazione_breve, { n: i + 1 })), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(zone), zonaDecidi);

  // ------------------------------------------------ scena (finestra ②)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  const cam = S.camera;
  scena.append(S.svg);
  const gV = s_("g", {});
  const gP = s_("g", {});
  const note = s_("g", {});
  cam.append(gV, gP, note);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // -- vista valvole
  const geoV = geometriaEtichette(sc, kit, { vista: "valvole" });
  const eV = (id) => geoV.find((x) => x.id === id);
  const fonti = {};
  sc.fonti.forEach((f, i) => {
    const r = riquadroFonte(i);
    const cy = centroFonte(i).y;
    const tubo = s_("path", { d: kit.tracciato(tracciatoTubo(i)).d, fill: "none", stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" });
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C(f.ruolo), "stroke-width": 2 });
    const t1 = eV(`fonte_${f.id}`), t2 = eV(`sotto_${f.id}`);
    const titolo = tx({ class: f.mono ? "ka-mono" : "", x: t1.x, y: t1.y, "font-size": PX.testo, "font-weight": 800, fill: C(f.ruolo === "neutro" ? "inchiostro" : f.ruolo, "testo") }, t1.testo);
    const sotto = tx({ class: f.mono ? "ka-mono" : "", x: t2.x, y: t2.y, "font-size": PX.testo, fill: C("tenue") }, t2.testo);
    const valvola = s_("circle", { cx: G.valvola_x, cy, r: 9, fill: C("carta"), stroke: C(f.ruolo === "neutro" ? "tenue" : f.ruolo), "stroke-width": 3 });
    const asta = s_("path", { d: `M${r.x + r.w},${cy} H${G.valvola_x - 9}`, stroke: C("linea"), "stroke-width": 6 });
    gV.append(tubo, asta, box, titolo, sotto, valvola);
    fonti[f.id] = { tubo, box, titolo, sotto, valvola, i, f };
  });
  const csBox = s_("rect", { x: G.cs.x, y: G.cs.y, width: G.cs.w, height: G.cs.h, rx: 14, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
  const csTitolo = tx({ x: G.cs.x + 12, y: G.cs.y + 22, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, E.codespace);
  const chipFondo = s_("rect", { x: G.chip.x, y: G.chip.y, width: G.chip.w, height: G.chip.h, rx: 8, fill: C("agente", "testo") });
  const chipTesto = tx({ x: G.chip.x + G.chip.w / 2, y: G.chip.y + 17, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, E.stato_acceso);
  const ingresso = s_("rect", { x: G.ingresso.x - 5, y: G.ingresso.y - 14, width: 10, height: 28, rx: 3, fill: C("agente"), stroke: C("carta"), "stroke-width": 1.5 });
  const term = s_("rect", { x: G.term.x, y: G.term.y, width: G.term.w, height: G.term.h, rx: 8, fill: C("fondo"), stroke: C("inchiostro"), "stroke-width": 1.5 });
  const righe = s_("g", {});
  const storiaBox = s_("rect", { x: G.storia.x, y: G.storia.y, width: G.storia.w, height: G.storia.h, rx: 10, fill: C("carta"), stroke: C("neutro"), "stroke-width": 2 });
  const storiaTesto = tx({ x: eV("storia_pulita").x, y: eV("storia_pulita").y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("ok", "testo") }, E.storia_pulita);
  const scia = s_("path", { d: "M0,0", fill: "none", stroke: C("errore"), "stroke-width": 2, "stroke-dasharray": "5 5", opacity: 0 });
  gV.append(csBox, csTitolo, chipFondo, chipTesto, term, righe, ingresso, storiaBox,
    tx({ x: eV("storia").x, y: eV("storia").y, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, E.storia), storiaTesto, scia);
  // pallini dei commit nella storia
  for (let k = 0; k < 6; k++) gV.append(s_("circle", { cx: 250 + k * 24, cy: G.storia.y + 25, r: 5, fill: C("neutro") }));
  function nuovaTessera(nome, ruolo, da) {
    const w = Math.ceil(kit.larghezzaStimata(nome, PX.testo, { mono: true })) + 16;
    const g = s_("g", { opacity: 0 });
    const fondo = s_("rect", { x: -w / 2, y: -12, width: w, height: 24, rx: 6, fill: C(ruolo, "testo"), stroke: C("carta"), "stroke-width": 2 });
    g.append(fondo, tx({ class: "ka-mono", x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("carta") }, nome));
    R.posiziona(g, da);
    gV.append(g);
    return { g, fondo };
  }

  // -- vista porte
  const geoP = geometriaEtichette(sc, kit, { vista: "porte" });
  const eP = (id) => geoP.find((x) => x.id === id);
  const csPBox = s_("rect", { x: G.csP.x, y: G.csP.y, width: G.csP.w, height: G.csP.h, rx: 14, fill: C("carta"), stroke: C("agente"), "stroke-width": 2.5 });
  const csPTitolo = tx({ x: G.csP.x + 12, y: G.csP.y + 22, "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, E.codespace);
  gP.append(csPBox, csPTitolo, tx({ x: eP("contatti").x, y: eP("contatti").y, "font-size": PX.testo, fill: C("tenue") }, E.contatti));
  const porte = sc.porte.map((p, i) => {
    const y = G.porta.y0 + i * G.porta.passo;
    const g = s_("g", {});
    const anta = s_("rect", { x: G.porta.x, y, width: G.porta.w, height: G.porta.h, rx: 4, fill: C("ok", "chiaro"), stroke: C("ok"), "stroke-width": 2.5 });
    const maniglia = s_("circle", { cx: G.porta.x + G.porta.w - 8, cy: y + G.porta.h / 2, r: 3.5, fill: C("inchiostro") });
    const etichetta = tx({ x: G.csP.x + 12, y: eP(`etichetta_${p.numero}`).y, "font-size": PX.testo, fill: C("tenue") }, p.etichetta);
    const badge = s_("rect", { x: G.csP.x + 12, y: y + 50, width: 140, height: 26, rx: 13, fill: C("ok", "testo") });
    const badgeT = tx({ x: G.csP.x + 20, y: y + 68, "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, " ");
    g.append(tx({ x: G.csP.x + 12, y: y + 16, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, String(p.numero)), etichetta, badge, badgeT, anta, maniglia);
    gP.append(g);
    return { g, anta, etichetta, badge, badgeT, p, i };
  });
  const visitatori = sc.visitatori.map((v, j) => {
    const c = centroVisitatore(j);
    const e = eP(`visitatore_${v.id}`);
    const casa = s_("circle", { cx: c.x, cy: c.y, r: G.visitatore.r + 4, fill: "none", stroke: C("linea"), "stroke-width": 2, "stroke-dasharray": "4 3" });
    const omino = s_("g", {}, s_("circle", { cx: 0, cy: 0, r: G.visitatore.r, fill: C(`identita_${j + 1}`), stroke: C("carta"), "stroke-width": 2 }), s_("circle", { cx: 0, cy: -4, r: 5, fill: C("carta") }), s_("path", { d: "M-8,9 a8,7 0 0 1 16,0", fill: C("carta") }));
    R.posiziona(omino, c);
    gP.append(casa, tx({ x: e.x, y: e.y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C(`identita_${j + 1}`, "testo") }, v.nome), omino);
    return { omino, v, j, c };
  });
  sc.porte.forEach((p) => { const e = eP(`indirizzo_${p.numero}`); gP.append(tx({ class: "ka-mono", x: e.x, y: e.y, "font-size": PX.testo, fill: C("tenue") }, e.testo)); });
  const eVed = eP("vedono");
  const numeroVedono = tx({ x: limiti().numero_x(kit, E), y: G.contatore.y + 4, "font-size": PX.numero, "font-weight": 800, fill: C("ok", "testo") }, "1");
  gP.append(tx({ x: eVed.x, y: eVed.y, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, E.vedono), numeroVedono);

  // ------------------------------------------------ disegno dello stato (senza movimento)
  function vistaScena() { return s.vista === "decidi" ? (casoCorrente >= 0 ? sc.casi[casoCorrente].vista : "valvole") : s.vista; }
  function disegnaFonti() {
    for (const f of Object.values(fonti)) {
      f.sotto.textContent = f.f.sotto;
      f.sotto.setAttribute("fill", C("tenue"));
      f.valvola.style.setProperty("fill", C("carta"));
      f.tubo.style.setProperty("stroke", C("linea"));
    }
  }
  function disegnaChip(stato) {
    chipTesto.textContent = E[`stato_${stato}`];
    chipFondo.style.setProperty("fill", C(stato === "fermo" ? "neutro" : stato === "riavviato" ? "ok" : "agente", "testo"));
  }
  function disegnaStoria(chiave) {
    storiaBox.style.setProperty("stroke", chiave ? C("errore") : C("neutro"));
    storiaBox.style.setProperty("fill", chiave ? C("errore", "chiaro") : C("carta"));
    storiaTesto.textContent = chiave ? E.storia_chiave : E.storia_pulita;
    storiaTesto.setAttribute("fill", C(chiave ? "errore" : "ok", "testo"));
  }
  function disegnaPorte() {
    for (const po of porte) {
      const v = s[po.p.campo];
      const r = RUOLO_VIS[v];
      po.badge.style.setProperty("fill", C(r, "testo"));
      po.badgeT.textContent = E[`vis_${v}`];
      po.anta.style.setProperty("fill", C(r, "chiaro"));
      po.anta.style.setProperty("stroke", C(r));
      po.etichetta.setAttribute("opacity", s.attributi ? "1" : "0");
    }
    for (const v of visitatori) { R.posiziona(v.omino, v.c); v.omino.style.removeProperty("opacity"); }
  }
  function titoloScena() {
    return s.vista === "decidi" && casoCorrente >= 0 ? riempi(T.situazione, { n: casoCorrente + 1, totale: sc.casi.length }) : E.codespace;
  }
  function disegnaFermo() {
    R.annulla();
    note.replaceChildren();
    for (const x of [...gV.querySelectorAll("g[data-tessera]")]) x.remove();
    const v = vistaScena();
    gV.style.setProperty("display", v === "valvole" ? "inline" : "none");
    gP.style.setProperty("display", v === "porte" ? "inline" : "none");
    csTitolo.textContent = titoloScena();
    csPTitolo.textContent = titoloScena();
    righe.replaceChildren();
    scia.setAttribute("opacity", "0");
    disegnaFonti();
    disegnaChip("acceso");
    disegnaStoria(false);
    disegnaPorte();
    numeroVedono.textContent = "0";
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ finestra ④
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda[vista]). Senza la voce si ferma. */
  function schedaLegenda(vista) {
    const righe = sc.legenda[vista];
    if (!Array.isArray(righe) || !righe.length) throw new Error(`legenda mancante per la vista «${vista}»`);
    return h("div", { class: "qv-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "qv-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      const v = s.verificato ? verifica(sc, s) : null;
      if (v && verificati === sc.casi.length) figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
      else if (v) figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, riempi(T.rivelate, { n: verificati, totale: v.totali }))));
      else figli.push(h("p", {}, E.consegna_decidi));
      figli.push(h("div", { class: "qv-casi" }, ...sc.casi.map((c, i) => {
        const r = v && i < verificati ? v.righe[i] : null;
        return h("div", { class: `qv-caso ${r ? r.esito : ""}${i === casoCorrente && !r ? " qv-corrente" : ""}` }, h("b", {}, riempi(T.situazione_breve, { n: i + 1 })), " ", c.testo, r ? h("div", { class: "qv-verdetto" }, r.testo) : null);
      })));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      if (ultimoEsito) figli.push(h("div", { class: `esito-scheda ${CLASSE[ultimoEsito.classe]}`, "aria-live": "polite" }, h("div", { class: "qv-esiti" }, ...ultimoEsito.righe.map((r) => h("div", {}, r)))));
    }
    figli.push(schedaLegenda(vistaScena()), h("div", { class: "qv-regola" }, E.regola),
      h("div", { class: "qv-esercizio" }, h("b", {}, `${E.esercizio_titolo}: ${riempi(T.esercizio, { n: sc.esercizio.numero, titolo: sc.esercizio.titolo })}`), h("ul", {}, ...E.esercizio_punti.map((p) => h("li", {}, p)))));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [id, z] of Object.entries(zone)) {
      const visibile = s.vista !== "decidi" && s.comandi.includes(id) && !(id === "riavvia" && s.momento !== "dopo");
      z.classList.toggle("nascosto", !visibile);
    }
    for (const c of sc.comandi) if (bottoni[c.id]) bottoni[c.id].forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(s[c.campo]))));
    zonaDecidi.classList.toggle("nascosto", s.vista !== "decidi");
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || verificati === 0 ? E.controlla : verificati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }

  // ------------------------------------------------ animazioni
  let kRiga = 0;
  async function scriviRiga(riga) {
    const t = tx({ class: "ka-mono", x: G.term.x + 8, y: rigaY(kRiga), "font-size": PX.testo, "font-weight": riga.tipo === "cmd" ? 500 : 700, fill: C(RUOLO[riga.tipo], "testo") }, riga.testo);
    kRiga += 1;
    righe.append(t);
    return R.anima(t, [{ opacity: 0, translate: "-6px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.riga * 3 });
  }
  async function scorri(tessera, tubo, da, a, durata) {
    tubo.style.setProperty("stroke", C("dato"));
    const fl = R.nastro(tubo, { tratteggio: [10, 6] });
    const ok = await R.viaggia(tessera.g, kit.tracciato(tracciatoTubo(fonti[Object.keys(fonti).find((k) => fonti[k].tubo === tubo)].i)), { da, a, durata });
    fl.ferma();
    tubo.style.setProperty("stroke", C("linea"));
    return ok;
  }
  /** Un flusso: la tessera nasce sulla sua sorgente, passa la valvola e scorre (o si ferma, o rimbalza). */
  async function animaFlusso(fl) {
    if (!fl.fonte) {
      for (const r of fl.righe) if (!(await scriviRiga(r))) return false;
      return true;
    }
    const f = fonti[fl.fonte];
    const ruolo = fl.id === "libera" ? "ok" : fl.fine === "file" ? "errore" : fl.id === "org" ? "identita_2" : fl.id === "repo" ? "identita_1" : "identita_3";
    const tr = kit.tracciato(tracciatoTubo(f.i));
    const tess = nuovaTessera(fl.nome, ruolo, centroFonte(f.i));
    tess.g.dataset.tessera = fl.id;
    R.posiziona(tess.g, centroFonte(f.i));
    await R.trasforma(tess.g, { opacity: 1 }, { durata: D.breve });
    // alla valvola: il nome si controlla qui
    if (!(await R.viaggia(tess.g, kit.tracciato([{ linea: [centroFonte(f.i), tr.inizio] }]), { durata: D.media }))) return false;
    if (fl.fine === "rifiutato") {
      f.valvola.style.setProperty("fill", C("errore"));
      tess.fondo.style.setProperty("fill", C("errore", "testo"));
      await Promise.all([R.scuoti(tess.g, { ampiezza: 8 }), R.pulsa(f.valvola, { scala: 1.4 })]);
      f.sotto.textContent = E.nome_rifiutato;
      f.sotto.setAttribute("fill", C("errore", "testo"));
      // la tessera rifiutata sparisce: resta la valvola rossa e la scritta «nome rifiutato» sulla sorgente
      await R.trasforma(tess.g, { opacity: 0 }, { durata: D.media });
      for (const r of fl.righe) if (!(await scriviRiga(r))) return false;
      return true;
    }
    f.valvola.style.setProperty("fill", C("ok", "chiaro"));
    if (fl.fine === "attesa") {
      // il codespace e' acceso: la tessera arriva alla parete e rimbalza, resta in attesa davanti all'ingresso
      if (!(await scorri(tess, f.tubo, 0, 0.92, D.viaggio))) return false;
      R.scuoti(ingresso, { ampiezza: 4 });
      if (!(await R.viaggia(tess.g, tr, { da: 0.92, a: 0.72, durata: D.media }))) return false;
      for (const r of fl.righe) if (!(await scriviRiga(r))) return false;
      R.pulsa(tess.g, { scala: 1.08 });
      return true;
    }
    if (fl.fine === "scontro") {
      if (!(await scorri(tess, f.tubo, 0, 0.86, D.viaggio))) return false;
      tess.fondo.style.setProperty("fill", C("errore", "testo"));
      await R.scuoti(tess.g, { ampiezza: 6 });
      if (!(await R.viaggia(tess.g, tr, { da: 0.86, a: 0.3, durata: D.media }))) return false;
      await R.trasforma(tess.g, { opacity: 0.25 }, { durata: D.media });
      return true;
    }
    if (!(await scorri(tess, f.tubo, 0, 1, D.viaggio))) return false;
    R.pulsa(ingresso, { scala: 1.3 });
    await R.trasforma(tess.g, { opacity: 0 }, { durata: D.breve });
    for (const r of fl.righe) if (!(await scriviRiga(r))) return false;
    if (fl.fine === "file") {
      // la stessa chiave scende nella storia dei commit del repo: resta li' per sempre
      const tS = kit.tracciato(tracciatoStoria());
      scia.setAttribute("d", tS.d);
      scia.setAttribute("opacity", "0.9");
      const copia = nuovaTessera(fl.nome, "errore", tS.inizio);
      copia.g.dataset.tessera = "copia";
      copia.g.setAttribute("opacity", "1");
      if (!(await R.viaggia(copia.g, tS))) return false;
      scia.setAttribute("opacity", "0");
      disegnaStoria(true);
      await R.scuoti(storiaBox);
    }
    return true;
  }
  async function animaValvole(stato) {
    kRiga = 0;
    righe.replaceChildren();
    for (const x of [...gV.querySelectorAll("g[data-tessera]")]) x.remove();
    disegnaStoria(false);
    disegnaChip("acceso");
    const lista = flussi(sc, stato);
    for (const fl of lista) {
      if (fl.id === "org") {
        // scontro: le due tessere CRM_TOKEN partono insieme; passa quella del repo
        const repo = lista.find((x) => x.id === "repo");
        const ok = await Promise.all([animaFlusso(fl), animaFlusso({ ...repo, righe: [] })]);
        if (!ok.every(Boolean)) return false;
        for (const r of repo.righe) if (!(await scriviRiga(r))) return false;
        continue;
      }
      if (fl.id === "repo" && lista.some((x) => x.id === "org")) continue;
      if (!(await animaFlusso(fl))) return false;
    }
    return true;
  }
  async function riapri() {
    // ferma e riapri: il chip passa a «fermo», il terminale si svuota, poi «riaperto» e i flussi ripartono
    R.annulla();
    s.riavviato = true;
    aggiornaComandi();
    ultimoEsito = null;
    disegnaDestra();
    const attesa = gV.querySelector("g[data-tessera=segreto]");
    disegnaChip("fermo");
    await R.trasforma(term, { opacity: 0.3 }, { durata: D.media });
    righe.replaceChildren();
    if (!(await R.attendi(D.pausa))) return false;
    disegnaChip("riavviato");
    await R.trasforma(term, { opacity: 1 }, { durata: D.media });
    if (attesa) attesa.remove();
    if (!(await animaValvole(s))) return false;
    disegnaChip("riavviato");
    ultimoEsito = esitoValvole(sc, s);
    disegnaDestra();
    return true;
  }
  /** I visitatori provano le porte uno dopo l'altro: la porta si apre (verde) o resta chiusa (rimbalzo). */
  async function animaPorte(stato) {
    disegnaPorte();
    let visti = 0;
    numeroVedono.textContent = "0";
    numeroVedono.setAttribute("fill", C("ok", "testo"));
    const acc = accessi(sc, stato);
    for (const v of visitatori) {
      let entrato = false;
      for (const po of porte) {
        const tr = kit.tracciato(tracciatoVisita(v.j, po.i));
        const entra = acc[v.j].porte[po.i].entra;
        if (entra) {
          if (!(await R.viaggia(v.omino, tr, { durata: D.viaggio * 0.8 }))) return false;
          await R.pulsa(po.anta, { scala: 1.12 });
          entrato = true;
          if (!(await R.viaggia(v.omino, tr, { da: 1, a: 0, durata: D.viaggio * 0.5 }))) return false;
        } else if (!(await R.rimbalza(v.omino, tr, { fino: 0.95, suUrto: () => R.scuoti(po.anta, { ampiezza: 4 }) }))) return false;
      }
      if (entrato) {
        const prima = visti;
        visti += 1;
        if (!(await R.contatore(numeroVedono, prima, visti, { durata: D.media }))) return false;
        numeroVedono.setAttribute("fill", C(visti > 1 ? (sc.porte.some((p) => stato[p.campo] === "public") ? "errore" : "avviso") : "ok", "testo"));
        R.pulsa(numeroVedono, { scala: 1.2 });
      }
    }
    return true;
  }
  async function esegui() {
    disegnaFermo();
    ultimoEsito = null;
    disegnaDestra();
    const v = vistaScena();
    if (v === "valvole") {
      if (!(await animaValvole(s))) return false;
      if (s.momento === "dopo" && s.riavviato) disegnaChip("riavviato");
      ultimoEsito = esitoValvole(sc, s);
    } else {
      if (!(await animaPorte(s))) return false;
      ultimoEsito = esitoPorte(sc, s);
    }
    disegnaDestra();
    return true;
  }
  /**
   * «Decidi tu» a comando (segnalazione B5): «Controlla» mostra la prima situazione rifatta e la sua spiegazione, ogni
   * pressione dopo («Mostra la prossima») la successiva; dopo l'ultima compare il conto delle giuste. Nessuna attesa a
   * tempo fra una situazione e l'altra. Un comando dato durante l'animazione la interrompe: la spiegazione non si salta,
   * si ripete alla pressione dopo.
   */
  async function controlla() {
    if (s.vista !== "decidi") return false;
    if (s.verificato && verificati >= sc.casi.length) return true;
    R.annulla();
    if (!s.verificato) { s.verificato = true; verificati = 0; }
    const i = verificati;
    const c = sc.casi[i];
    casoCorrente = i;
    const scelte = s.scelte;
    Object.assign(s, { ...sc.riferimento, ...c.dopo, vista: "decidi", scelte, verificato: true });
    disegnaFermo();
    if (!(await R.attendi(D.pausa))) return false;
    const ok = c.vista === "valvole" ? await animaValvole(s) : await animaPorte(s);
    if (!ok) return false;
    verificati = i + 1;
    aggiornaComandi();
    disegnaDestra();
    return true;
  }
  function scegli(id, valore) {
    const scelte = { ...s.scelte };
    if (valore) scelte[id] = valore; else delete scelte[id];
    s.scelte = scelte;
    s.verificato = false;
    verificati = 0;
    casoCorrente = -1;
    aggiornaComandi();
    disegnaDestra();
  }
  async function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    if ("momento" in diff) s.riavviato = false;
    s.verificato = false;
    await esegui();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!Array.isArray(nuovo.comandi)) throw new Error("stato_animazione: comandi deve essere un elenco");
    for (const id of nuovo.comandi) if (!sc.comandi.some((c) => c.id === id)) throw new Error(`stato_animazione: comando sconosciuto «${id}»`);
    for (const c of sc.comandi.filter((x) => x.valori)) if (!c.valori.some((v) => v.v === nuovo[c.campo])) throw new Error(`stato_animazione: ${c.campo}=${nuovo[c.campo]} non previsto`);
    if (typeof nuovo.riavviato !== "boolean") throw new Error("stato_animazione: riavviato non booleano");
    for (const [id, r] of Object.entries(nuovo.scelte || {})) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.risposte.some((a) => a.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) } });
    ultimoEsito = null;
    casoCorrente = -1;
    verificati = s.verificato ? sc.casi.length : 0;
    disegnaFermo();
    if (s.vista !== "decidi") esegui();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => verificati, stato: s, flussi: () => flussi(sc, s), verifica: () => verifica(sc, s), regia: R, esegui, controlla, riapri },
  };
}
