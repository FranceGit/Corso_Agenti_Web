// Lezione interattiva "Dal log al test piccolo" (PO2.3, approfondimento di O2), costruita con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Tre viste dell'errore nascosto del repo della finzione
// «campagne-crm» (con la chiave scaduta la campagna risulta «completata»):
//  - campagna: a sinistra le parti del programma da cui nasce ogni riga, a destra il log che si riempie riga per riga,
//    ogni riga legata con un filo alla sua parte; sopra la risposta del servizio che si gonfia in verde. «Tira il filo»
//    risale dalla riga alla parte, lungo la catena dichiarata nello scenario, fino alla prima causa
//    (sc.stazione_causa: la telecamera si avvicina); da li' le conseguenze si accendono e il contatore delle email
//    vuote sale. print o logger cambiano il log (gravita' davanti alla riga, punto del programma, righe INFO nascoste);
//  - banco: il test si compone con tre blocchi; un segnalino li attraversa e accende una delle tre luci (rosso per il
//    motivo giusto, rosso per il motivo sbagliato, verde inutile) con il messaggio di pytest;
//  - coda: l'orologio corre, i contatti passano uno ogni sc.attesa_secondi secondi e la seconda richiesta aspetta
//    dietro la sbarra (attesa che blocca) o passa subito (attesa che non blocca).
// Tutti i testi visibili e i dati vengono dallo scenario; le righe del log sono quelle stampate dal programma.

const COMPONENTE = "filo_log";
const VISTE = ["campagna", "banco", "coda"];
const PX = { titolo: 15, testo: 14, mono: 14, numero: 26 };
const MIN_SCALA = 13 / 14;
const STATO_BASE = { vista: "campagna", comandi: [], chiave: "scaduta", registro: "print", filo: "", client: "finto", chiave_test: "finta", attesa: "raises", sonno: "time", lanciato: true };
const VALORI = { chiave: ["valida", "scaduta"], registro: ["print", "logger"], client: ["finto", "vero"], chiave_test: ["finta", "vera_nel_file"], attesa: ["raises", "successo"], sonno: ["time", "asyncio"] };

const STILE = `
.lz-${COMPONENTE} .scena { display: flex; flex-direction: column; }
.lz-${COMPONENTE} .fl-gruppo { margin-bottom: 8px; }
.lz-${COMPONENTE} .fl-gruppo h4 { margin: 8px 0 4px; }
.lz-${COMPONENTE} .fl-vuoto { font-size: 14px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .fl-azione { width: 100%; justify-content: center; margin-top: 8px; }
.lz-${COMPONENTE} .fl-righe { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .fl-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; overflow-wrap: anywhere; }
.lz-${COMPONENTE} .fl-righe .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .fl-righe .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .fl-righe .male { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .fl-righe .neutro { background: var(--ka-fondo); color: var(--ka-inchiostro); }
.lz-${COMPONENTE} .fl-esercizio { margin-top: 10px; font-size: 14px; padding: 8px 10px; border-radius: 10px; background: var(--ka-agente-chiaro); color: var(--ka-agente-testo); font-weight: 700; }
.lz-${COMPONENTE} .fl-regola { margin-top: 8px; padding: 8px 10px; border-left: 4px solid var(--ka-errore); background: var(--ka-errore-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function stazione(sc, id) {
  const x = sc.stazioni.find((v) => v.id === id);
  if (!x) throw new Error(`parte del repo sconosciuta: ${id}`);
  return x;
}
/** La parte dove nasce l'errore (la prima causa): la dichiara lo scenario. */
export function stazioneCausa(sc) { return stazione(sc, sc.stazione_causa).id; }
/** Una riga e' rossa se e' un errore o la seconda riga dello stesso messaggio d'errore (gravita' SEGUITO). */
export const rigaRossa = (r) => r.livello === "ERROR" || r.livello === "SEGUITO";
/** Le righe del primo contatto secondo la chiave. */
export function righeLead(sc, s) {
  return s.chiave === "scaduta" ? sc.righe_scaduta : sc.righe_valida;
}
/**
 * Il log come lo vede lo studente: voci (riga, eventuale punto del programma), righe riassuntive. Con print: tutte le
 * righe del primo contatto e il riassunto degli altri. Con il logger: gravita' e punto del programma accanto agli
 * errori, le righe INFO nascoste (di norma un logger mostra da WARNING in su), solo le prime voci e un riassunto.
 */
export function nastro(sc, s) {
  const righe = righeLead(sc, s);
  const altri = sc.numero_lead - 1;
  const E = sc.etichette;
  const voci = [];
  if (s.registro === "print") {
    for (const r of righe) voci.push({ tipo: "riga", riga: r, testo: r.testo, livello: null });
  } else {
    const errori = righe.filter((r) => r.livello === "ERROR");
    const mostrate = errori.slice(0, sc.righe_logger_mostrate);
    for (const r of mostrate) { voci.push({ tipo: "riga", riga: r, testo: r.testo, livello: r.livello }); voci.push({ tipo: "traccia", riga: r, testo: r.traccia }); }
    if (errori.length > mostrate.length) voci.push({ tipo: "riassunto", testo: riempi(E.altre_righe, { n: errori.length - mostrate.length }) });
    if (righe.some((r) => r.livello === "INFO")) voci.push({ tipo: "riassunto", testo: E.info_nascoste });
  }
  const perLead = s.registro === "print" ? righe.length : righe.filter((r) => r.livello === "ERROR").length * 2;
  if (perLead > 0) voci.push({ tipo: "riassunto", testo: riempi(E.altri_lead, { n: perLead * altri, lead: altri }) });
  return voci;
}
/** Email vuote inviate dalla campagna (il ripiego silenzioso le fa partire comunque). */
export function emailVuote(sc, s) {
  return s.chiave === "scaduta" ? sc.numero_lead : 0;
}
/** Righe rosse in tutta la campagna. */
export function righeRosse(sc, s) {
  return righeLead(sc, s).filter((r) => r.livello === "ERROR").length * sc.numero_lead;
}
/**
 * Il filo tirato da una riga: le parti attraversate fino alla prima causa. La catena e' dichiarata nella riga
 * (campo `catena`): comincia dalla parte da cui nasce la riga e finisce sempre nella parte della prima causa.
 */
export function filo(sc, id) {
  const r = sc.righe_scaduta.find((x) => x.id === id);
  if (!r) throw new Error(`riga di log sconosciuta: ${id}`);
  const causa = stazioneCausa(sc);
  if (!Array.isArray(r.catena) || r.catena[0] !== r.stazione || r.catena.at(-1) !== causa) throw new Error(`riga ${id}: catena assente o che non va da ${r.stazione} a ${causa}`);
  for (const x of r.catena) stazione(sc, x);
  return { riga: r, catena: r.catena, causa };
}
/** Esito del test composto con i tre blocchi. */
export function esitoTest(sc, s) {
  let id;
  if (s.chiave_test === "vera_nel_file") id = "segreto";
  else if (s.client === "vero") id = "rete";
  else if (s.attesa === "successo") id = "verde_inutile";
  else id = "rosso_giusto";
  const e = sc.esiti_test[id];
  if (!e) throw new Error(`esito del test senza testi: ${id}`);
  return { id, ...e, testo: sc.testi[`test_${id}`], fermo: id === "segreto" ? 2 : null };
}
/** La coda: dopo quanti secondi riceve la risposta la seconda richiesta, con l'attesa che blocca o con quella che non blocca. */
export function coda(sc, s) {
  const totale = sc.numero_lead * sc.attesa_secondi;
  return { totale, risposta: s.sonno === "time" ? totale : 1, bloccato: s.sonno === "time" };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  alto: { vb: { w: 640, h: 460 }, banda: { y: 8, h: 36 }, staz: { x: 8, w: 168, y0: 56, passo: 66, h: 60, riga2: 42 }, nastro: { x: 206, w: 426, y0: 56, passo: 22 },
    banco: { titolo_y: 26, slot: { x: 8, w: 380, y0: 40, passo: 74, h: 66, riga1: 20, riga2: 50 }, semaforo: { x: 404, w: 228 }, msg_y: 266 },
    coda: { orologio_y: 8, corsia1: 92, corsia2: 252, tessera: { h: 64 }, barriera_x: 440 } },
  compatto: { vb: { w: 640, h: 340 }, banda: { y: 6, h: 30 }, staz: { x: 8, w: 168, y0: 44, passo: 49, h: 45, riga2: 38 }, nastro: { x: 206, w: 426, y0: 44, passo: 22 },
    banco: { titolo_y: 20, slot: { x: 8, w: 380, y0: 30, passo: 56, h: 50, riga1: 18, riga2: 40 }, semaforo: { x: 404, w: 228 }, msg_y: 204 },
    coda: { orologio_y: 6, corsia1: 76, corsia2: 196, tessera: { h: 52 }, barriera_x: 440 } },
};
export const VIEWBOX = FORMATI.alto.vb;
function formato(nome) {
  const f = FORMATI[nome];
  if (!f) throw new Error(`formato della scena sconosciuto: ${nome}`);
  return f;
}
export function sceltaFormato(larghezza, altezza) {
  const scala = (n) => Math.min(larghezza / FORMATI[n].vb.w, altezza / FORMATI[n].vb.h);
  const sa = scala("alto"), sk = scala("compatto");
  if (sa >= MIN_SCALA && sa * 1.04 >= sk) return "alto";
  return sk > sa ? "compatto" : "alto";
}
export function riquadroStazione(sc, id, nome) {
  const st = formato(nome).staz;
  const i = sc.stazioni.findIndex((x) => x.id === id);
  if (i < 0) throw new Error(`parte del repo sconosciuta: ${id}`);
  return { x: st.x, y: st.y0 + i * st.passo, w: st.w, h: st.h };
}
export function rigaNastro(k, nome) {
  const n = formato(nome).nastro;
  return { x: n.x + 10, y: n.y0 + 20 + k * n.passo, base: n.y0 + 20 + k * n.passo };
}
/** Il fondo che evidenzia la riga tirata dal filo: tutta la larghezza del nastro, alla quota della riga k. */
export function fondoRigaTirata(k, nome) {
  const n = formato(nome).nastro;
  const p = rigaNastro(k, nome);
  return { x: n.x + 4, y: p.y - 16, w: n.w - 8, h: n.passo - 1 };
}
export function righeVisibili(nome) {
  const f = formato(nome);
  return Math.floor((f.vb.h - 8 - f.nastro.y0 - 10) / f.nastro.passo);
}
/** Il filo da una riga del nastro alla parte che l'ha scritta. */
export function segmentoFilo(sc, k, idStazione, nome) {
  const r = riquadroStazione(sc, idStazione, nome);
  const n = formato(nome).nastro;
  const a = { x: n.x + 4, y: rigaNastro(k, nome).y - 5 };
  const b = { x: r.x + r.w, y: r.y + r.h / 2 };
  return [{ cubica: [a, { x: a.x - 24, y: a.y }, { x: b.x + 24, y: b.y }, b] }];
}
/** Il filo fra due parti (nella fessura fra parti e nastro). */
export function segmentoFraParti(sc, da, a, nome) {
  const p = riquadroStazione(sc, da, nome), q = riquadroStazione(sc, a, nome);
  const x = p.x + p.w;
  const P = { x, y: p.y + p.h / 2 }, Q = { x, y: q.y + q.h / 2 };
  return [{ cubica: [P, { x: x + 28, y: P.y }, { x: x + 28, y: Q.y }, Q] }];
}
export function riquadroSlot(i, nome) {
  const s = formato(nome).banco.slot;
  return { x: s.x, y: s.y0 + i * s.passo, w: s.w, h: s.h };
}
export function luci(nome) {
  const f = formato(nome);
  const b = f.banco;
  const y0 = b.slot.y0, h = b.slot.passo * 3 - (b.slot.passo - b.slot.h);
  const r = nome === "alto" ? 20 : 15;
  const cx = b.semaforo.x + 34;
  return ["errore", "avviso", "ok"].map((ruolo, i) => ({ ruolo, cx, cy: y0 + (h / 3) * (i + 0.5), r }));
}
/** Il server della vista coda (riquadro a destra del binario) e la quota del binario. */
export const SERVER = { x: 560, w: 64, h: 52 };
export function binarioCoda(nome) { return formato(nome).coda.corsia2 + 24; }
/** Quale scritta porta il servizio: con l'attesa che blocca il ciclo degli eventi e' fermo, con l'altra no. */
export function statoServer(s) {
  if (!VALORI.sonno.includes(s.sonno)) throw new Error(`sonno sconosciuto: ${s.sonno}`);
  return s.sonno === "time" ? "bloccato" : "libero";
}
export function tessera(i, nome) {
  const c = formato(nome).coda;
  const w = (640 - 16 - 4 * 8) / 5;
  return { x: 8 + i * (w + 8), y: c.corsia1, w, h: c.tessera.h };
}

/** Etichette fisse per vista (disegno e prove). */
export function geometriaEtichette(sc, kit, vista, nome) {
  const f = formato(nome);
  const E = sc.etichette;
  const out = [];
  if (vista === "campagna") {
    out.push({ id: "email_vuote", x: 470, y: f.banda.y + f.banda.h / 2 + 5, anchor: "start", testo: E.email_vuote, px: PX.testo });
    for (const st of sc.stazioni) {
      const r = riquadroStazione(sc, st.id, nome);
      const riq = { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h };
      out.push({ id: `staz_${st.id}`, x: r.x + 8, y: r.y + 19, anchor: "start", testo: st.nome, px: PX.testo, grassetto: true, riquadro: riq });
      out.push({ id: `sotto_${st.id}`, x: r.x + 8, y: r.y + f.staz.riga2, anchor: "start", testo: st.sotto, px: PX.mono, mono: true, riquadro: riq });
    }
  } else if (vista === "banco") {
    out.push({ id: "file_test", x: 8, y: f.banco.titolo_y, anchor: "start", testo: sc.file_test, px: PX.titolo, mono: true, grassetto: true });
    ["client", "chiave_test", "attesa"].forEach((k, i) => {
      const r = riquadroSlot(i, nome);
      out.push({ id: `slot_${k}`, x: r.x + 10, y: r.y + f.banco.slot.riga1, anchor: "start", testo: E[k], px: PX.testo, grassetto: true, riquadro: { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h } });
    });
  } else if (vista === "coda") {
    out.push({ id: "orologio", x: 8, y: f.coda.orologio_y + 16, anchor: "start", testo: E.orologio, px: PX.testo });
    out.push({ id: "campagna", x: 8, y: f.coda.corsia1 - 10, anchor: "start", testo: E.campagna, px: PX.mono, mono: true, grassetto: true });
    out.push({ id: "report", x: 8, y: f.coda.corsia2 - 10, anchor: "start", testo: E.richiesta_salute, px: PX.mono, mono: true, grassetto: true });
    // il disegno a destra e' il servizio; sotto la sbarra il suo stato (chiuso con l'attesa che blocca, aperto con l'altra)
    const y2 = binarioCoda(nome);
    out.push({ id: "server", x: SERVER.x + SERVER.w / 2, y: y2 - SERVER.h / 2 - 8, anchor: "middle", testo: E.server, px: PX.testo, grassetto: true });
    out.push({ id: "stato_server", x: f.coda.barriera_x, y: y2 + 30 + 20, anchor: "middle", testo: E.server_bloccato, varianti: [E.server_bloccato, E.server_libero], px: PX.testo, grassetto: true });
    for (let i = 0; i < sc.numero_lead; i++) {
      const t = tessera(i, nome);
      out.push({ id: `lead_${i}`, x: t.x + 8, y: t.y + 20, anchor: "start", testo: riempi(E.lead_n, { n: i + 1 }), px: PX.testo, grassetto: true, riquadro: { x0: t.x, x1: t.x + t.w, y0: t.y, y1: t.y + t.h } });
    }
  } else throw new Error(`vista sconosciuta: ${vista}`);
  return out;
}
export function limiti(nome) {
  const f = formato(nome);
  return {
    banda_risposta: { max: 452 - 16 },
    stazione: { max: f.staz.w - 16 },
    nastro: { max: f.nastro.w - 20, badge: 56 },
    slot: { max: f.banco.slot.w - 24 },
    semaforo: { max: f.banco.semaforo.w - 16 },
    messaggio: { max: 624 - 24 },
    tessera: { max: tessera(0, nome).w - 16 },
    righe: righeVisibili(nome),
  };
}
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
  const E = sc.etichette, T = sc.testi;
  const R = kit.regia();
  const C = kit.C, D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const GRUPPI = sc.gruppi_comandi;

  const s = { ...STATO_BASE, comandi: [] };
  let nomeFormato = "alto";
  let V = null;
  let esito = null; // { classe, testo, dettagli[] } per la finestra ④
  let eseguito = false;

  // ------------------------------------------------ comandi (finestra ③)
  const comandi = h("aside", { class: "pannello" });
  const gruppi = {};
  const segmentato = (chiave, valori, testo, azione) => h("div", { class: "fl-gruppo" }, h("h4", {}, E[chiave]),
    h("div", { class: "segmentato", role: "group", "aria-label": E[chiave] }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => azione(v) }, testo(v)))));
  gruppi.chiave = segmentato("chiave", VALORI.chiave, (v) => E[`chiave_${v}`], (v) => cambia({ chiave: v, filo: "" }));
  gruppi.lancia = h("button", { class: "btn btn-primario fl-azione", onclick: () => lancia() }, E.lancia);
  gruppi.filo = h("div", { class: "fl-gruppo" }, h("h4", {}, E.filo), h("div", { class: "segmentato verticale", role: "group", "aria-label": E.filo },
    ...sc.fili.map((x) => h("button", { "data-v": x.id, onclick: () => tira(x.id) }, x.nome))));
  gruppi.registro = segmentato("registro", VALORI.registro, (v) => E[`registro_${v}`], (v) => cambia({ registro: v }));
  for (const k of ["client", "chiave_test", "attesa"]) gruppi[k] = segmentato(k, VALORI[k], (v) => E[`${k}_${v}`], (v) => cambia({ [k]: v }));
  gruppi.esegui_test = h("button", { class: "btn btn-primario fl-azione", onclick: () => eseguiTest() }, E.esegui_test);
  gruppi.sonno = segmentato("sonno", VALORI.sonno, (v) => E[`sonno_${v}`], (v) => cambia({ sonno: v }));
  gruppi.lancia_coda = h("button", { class: "btn btn-primario fl-azione", onclick: () => lanciaCoda() }, E.lancia_coda);
  for (const g of GRUPPI) if (!gruppi[g]) throw new Error(`gruppo di comandi sconosciuto: ${g}`);
  const nessuno = h("p", { class: "fl-vuoto" }, E.comandi_nessuno);
  comandi.append(h("h3", {}, E.titolo_comandi), nessuno, ...GRUPPI.map((g) => gruppi[g]));

  const scena = h("div", { class: "scena" });
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));
  const etichetta = (e, attr = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, class: e.mono ? "ka-mono" : null, fill: C("inchiostro"), ...attr }, e.testo);

  // ------------------------------------------------ costruzione
  function costruisci() {
    const f = FORMATI[nomeFormato];
    const S = R.scena({ viewBox: f.vb, etichetta: E.descrizione_scena });
    const v = { f, S, cam: S.camera, geo: geometriaEtichette(sc, kit, s.vista, nomeFormato) };
    const trova = (id) => v.geo.find((e) => e.id === id);
    if (s.vista === "campagna") {
      const b = f.banda;
      v.bolla = s_("rect", { x: 8, y: b.y, width: 444, height: b.h, rx: b.h / 2, fill: C("carta"), stroke: C("neutro"), "stroke-width": 2 });
      v.bollaT = tx({ x: 24, y: b.y + b.h / 2 + 5, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.in_attesa);
      v.contatoreT = tx({ x: 632, y: b.y + b.h / 2 + 7, "text-anchor": "end", "font-size": 20, "font-weight": 800, fill: C("tenue") }, "0");
      v.cam.append(v.bolla, v.bollaT, etichetta(trova("email_vuote"), { fill: C("tenue") }), v.contatoreT);
      v.staz = {};
      for (const st of sc.stazioni) {
        const r = riquadroStazione(sc, st.id, nomeFormato);
        const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C(st.id === stazioneCausa(sc) ? "ragiona" : "agente"), "stroke-width": 2 });
        const nomeT = etichetta(trova(`staz_${st.id}`), { fill: C(st.id === stazioneCausa(sc) ? "ragiona" : "agente", "testo") });
        const sotto = etichetta(trova(`sotto_${st.id}`), { fill: C("tenue") });
        const g = s_("g", {}, box, nomeT, sotto);
        v.cam.append(g);
        v.staz[st.id] = { g, box, sotto, r, st };
      }
      const n = f.nastro;
      v.cam.append(s_("rect", { x: n.x, y: n.y0, width: n.w, height: f.vb.h - 8 - n.y0, rx: 10, fill: C("inchiostro") }));
      v.fili = s_("g", {});
      v.righe = s_("g", {});
      v.scintilla = s_("g", { opacity: 0 });
      v.scintilla.append(s_("circle", { cx: 0, cy: 0, r: 5, fill: C("azione") }));
      R.posiziona(v.scintilla, { x: riquadroStazione(sc, stazioneCausa(sc), nomeFormato).x + 170, y: riquadroStazione(sc, stazioneCausa(sc), nomeFormato).y + 20 });
      v.cam.append(v.fili, v.righe, v.scintilla);
    } else if (s.vista === "banco") {
      const b = f.banco;
      v.cam.append(etichetta(trova("file_test"), { fill: C("agente", "testo") }));
      v.slot = ["client", "chiave_test", "attesa"].map((k, i) => {
        const r = riquadroSlot(i, nomeFormato);
        const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
        const striscia = s_("rect", { x: r.x + 8, y: r.y + b.slot.riga2 - 18, width: r.w - 16, height: 26, rx: 6, fill: C("agente", "chiaro") });
        const codice = tx({ class: "ka-mono", x: r.x + 14, y: r.y + b.slot.riga2, "font-size": PX.mono, fill: C("inchiostro") }, " ");
        const g = s_("g", {}, box, etichetta(trova(`slot_${k}`), { fill: C("agente", "testo") }), striscia, codice);
        v.cam.append(g);
        return { k, g, box, striscia, codice, r };
      });
      const L = luci(nomeFormato);
      const hz = b.slot.passo * 3 - (b.slot.passo - b.slot.h);
      v.cam.append(s_("rect", { x: b.semaforo.x, y: b.slot.y0, width: b.semaforo.w, height: hz, rx: 14, fill: C("fondo"), stroke: C("inchiostro", "chiaro"), "stroke-width": 2 }));
      v.luci = L.map((l) => {
        const c = s_("circle", { cx: l.cx, cy: l.cy, r: l.r, fill: C("neutro", "chiaro"), stroke: C(l.ruolo), "stroke-width": 2.5 });
        const t = tx({ x: l.cx + l.r + 10, y: l.cy + 5, "font-size": PX.testo, "font-weight": 800, fill: C("neutro", "testo") }, " ");
        v.cam.append(c, t);
        return { ...l, c, t };
      });
      v.msgFondo = s_("rect", { x: 8, y: b.msg_y, width: 624, height: f.vb.h - 8 - b.msg_y, rx: 10, fill: C("inchiostro") });
      v.msg = s_("g", {});
      v.cam.append(v.msgFondo, v.msg);
      v.gettone = s_("g", { opacity: 0 });
      v.gettone.append(s_("circle", { cx: 0, cy: 0, r: 9, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }));
      R.posiziona(v.gettone, { x: riquadroSlot(0, nomeFormato).x + riquadroSlot(0, nomeFormato).w, y: riquadroSlot(0, nomeFormato).y });
      v.cam.append(v.gettone);
    } else {
      const c = f.coda;
      v.cam.append(etichetta(trova("orologio"), { fill: C("tenue") }));
      v.orologio = tx({ x: 8, y: c.orologio_y + 44, "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, riempi(E.secondi, { n: 0 }));
      v.cam.append(v.orologio, etichetta(trova("campagna"), { fill: C("agente", "testo") }), etichetta(trova("report"), { fill: C("dato", "testo") }));
      v.tessere = [];
      for (let i = 0; i < sc.numero_lead; i++) {
        const t = tessera(i, nomeFormato);
        const box = s_("rect", { x: t.x, y: t.y, width: t.w, height: t.h, rx: 10, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
        const barra = s_("rect", { x: t.x + 8, y: t.y + t.h - 18, width: 0, height: 10, rx: 5, fill: C("agente") });
        const fondo = s_("rect", { x: t.x + 8, y: t.y + t.h - 18, width: t.w - 16, height: 10, rx: 5, fill: C("agente", "chiaro") });
        v.cam.append(box, fondo, barra, etichetta(trova(`lead_${i}`), { fill: C("agente", "testo") }));
        v.tessere.push({ box, barra, t });
      }
      const y2 = binarioCoda(nomeFormato);
      const ruoloSbarra = statoServer(s) === "bloccato" ? "errore" : "ok";
      v.binario = s_("path", { d: `M24,${y2} L620,${y2}`, stroke: C("linea"), "stroke-width": 4, fill: "none", "stroke-linecap": "round" });
      v.sbarra = s_("rect", { x: c.barriera_x - 5, y: y2 - 30, width: 10, height: 60, rx: 4, fill: C(ruoloSbarra, "testo") });
      v.server = s_("rect", { x: SERVER.x, y: y2 - SERVER.h / 2, width: SERVER.w, height: SERVER.h, rx: 10, fill: C("carta"), stroke: C("agente"), "stroke-width": 2 });
      v.cam.append(etichetta(trova("server"), { fill: C("agente", "testo") }));
      v.statoServerT = etichetta(trova("stato_server"), { fill: C(ruoloSbarra, "testo") });
      v.statoServerT.textContent = E[`server_${statoServer(s)}`];
      v.cam.append(v.statoServerT);
      v.richiesta = s_("g", { opacity: 0 });
      v.richiesta.append(s_("rect", { x: -14, y: -11, width: 28, height: 22, rx: 6, fill: C("dato"), stroke: C("carta"), "stroke-width": 2 }));
      R.posiziona(v.richiesta, { x: 24, y: y2 });
      v.rispostaT = tx({ x: 24, y: y2 + 52, "font-size": PX.testo, "font-weight": 800, fill: C("ok", "testo") }, " ");
      v.cam.append(v.binario, v.server, v.sbarra, v.richiesta, v.rispostaT);
      v.y2 = y2;
    }
    const vecchio = V;
    V = v;
    if (vecchio) vecchio.S.svg.replaceWith(v.S.svg); else scena.prepend(v.S.svg);
    limitaAltezza();
  }

  // ------------------------------------------------ pannelli
  function aggiornaComandi() {
    const premi = (nodo, valore) => nodo.querySelectorAll("button[data-v]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === valore)));
    for (const k of Object.keys(VALORI)) if (gruppi[k]) premi(gruppi[k], s[k]);
    premi(gruppi.filo, s.filo);
    for (const g of GRUPPI) gruppi[g].classList.toggle("nascosto", !s.comandi.includes(g));
    nessuno.classList.toggle("nascosto", s.comandi.length > 0);
  }
  function disegnaDestra() {
    const e = esito || { classe: "neutro", testo: s.vista === "banco" ? T.test_da_eseguire : s.vista === "coda" ? T.coda_da_lanciare : T.filo_nessuno, dettagli: [] };
    const figli = [h("h3", {}, E.titolo_destra), h("div", { class: `esito-scheda ${e.classe}`, "aria-live": "polite" }, h("div", {}, e.testo))];
    if (e.dettagli.length) figli.push(h("div", { class: "fl-righe" }, ...e.dettagli.map((d) => h("div", { class: d.classe }, d.testo))));
    figli.push(h("div", { class: "fl-esercizio" }, riempi(E.esercizio, { numero: sc.esercizio.numero, titolo: sc.esercizio.titolo })), h("div", { class: "fl-regola" }, E.regola));
    destra.replaceChildren(...figli);
  }

  // ------------------------------------------------ vista campagna
  function vociNastro() { return nastro(sc, s).slice(0, righeVisibili(nomeFormato)); }
  function disegnaRiga(voce, k) {
    const p = rigaNastro(k, nomeFormato);
    const g = s_("g", {});
    let x = p.x;
    if (voce.tipo === "riga" && voce.livello) {
      const ruolo = voce.livello === "ERROR" ? "errore" : "dato";
      g.append(s_("rect", { x, y: p.y - 15, width: 50, height: 20, rx: 5, fill: C(ruolo, "testo") }), tx({ class: "ka-mono", x: x + 25, y: p.y, "text-anchor": "middle", "font-size": PX.mono, "font-weight": 800, fill: C("carta") }, voce.livello));
      x += 56;
    }
    const colore = voce.tipo === "riassunto" ? C("linea") : voce.tipo === "traccia" ? C("neutro") : rigaRossa(voce.riga) ? C("errore", "chiaro") : C("ok", "chiaro");
    g.append(tx({ class: voce.tipo === "riassunto" ? null : "ka-mono", x, y: p.y, "font-size": PX.mono, "font-weight": voce.tipo === "riassunto" ? 700 : 500, fill: colore }, voce.testo));
    return g;
  }
  function disegnaNastroFermo() {
    V.righe.replaceChildren(...vociNastro().map((v, k) => disegnaRiga(v, k)));
    V.fili.replaceChildren();
  }
  function disegnaStazioniFerme(accese) {
    for (const st of sc.stazioni) {
      const v = V.staz[st.id];
      const on = accese.includes(st.id);
      v.sotto.textContent = on ? st.stato : st.sotto;
      v.sotto.style.setProperty("fill", on ? C("errore", "testo") : C("tenue"));
      v.box.style.setProperty("stroke", on ? C("errore") : C(st.id === stazioneCausa(sc) ? "ragiona" : "agente"));
      v.box.style.setProperty("fill", on ? C("errore", "chiaro") : C("carta"));
    }
  }
  function esitoCampagna() {
    const vuote = emailVuote(sc, s);
    const d = [];
    if (s.chiave === "scaduta") d.push({ classe: "male", testo: riempi(T.dettaglio_scaduta, { righe: righeRosse(sc, s), n: sc.numero_lead }) });
    d.push({ classe: s.registro === "logger" ? "ok" : "neutro", testo: T[`registro_${s.registro}`] });
    return { classe: vuote ? "male" : "ok", testo: s.chiave === "scaduta" ? T.esito_scaduta : T.esito_valida, dettagli: d };
  }
  async function lancia() {
    if (s.vista !== "campagna") return false;
    R.annulla();
    costruisci();
    disegnaStazioniFerme([]);
    V.righe.replaceChildren(); V.fili.replaceChildren();
    V.bollaT.textContent = E.nessuna_risposta;
    esito = null;
    disegnaDestra();
    const voci = vociNastro();
    for (let k = 0; k < voci.length; k++) {
      const voce = voci[k];
      if (voce.tipo === "riga") {
        // la parte che scrive si accende, una scintilla corre lungo il filo fino al nastro, la riga compare
        const st = V.staz[voce.riga.stazione];
        R.pulsa(st.box, { scala: 1.04, durata: D.breve * 2 });
        const tr = kit.tracciato(segmentoFilo(sc, k, voce.riga.stazione, nomeFormato));
        const p = s_("path", { d: tr.d, fill: "none", stroke: C(rigaRossa(voce.riga) ? "errore" : "ok"), "stroke-width": 2 });
        V.fili.append(p);
        V.scintilla.setAttribute("opacity", "1");
        if (!(await R.viaggia(V.scintilla, tr, { da: 1, a: 0, durata: D.viaggio * 0.4 }))) return false;
        V.scintilla.setAttribute("opacity", "0");
        p.style.setProperty("stroke", C("linea"));
      }
      const g = disegnaRiga(voce, k);
      V.righe.append(g);
      if (!(await R.anima(g, [{ opacity: 0, translate: "-10px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.breve * 1.5 }))) return false;
    }
    // la risposta dell'API si gonfia in verde mentre il nastro e' rosso
    V.bolla.style.setProperty("stroke", C("ok"));
    V.bolla.style.setProperty("fill", C("ok", "chiaro"));
    V.bollaT.textContent = sc.risposta_api;
    V.bollaT.style.setProperty("fill", C("ok", "testo"));
    if (!(await R.pulsa(V.bolla, { scala: 1.05 }))) return false;
    const vuote = emailVuote(sc, s);
    V.contatoreT.style.setProperty("fill", vuote ? C("errore", "testo") : C("ok", "testo"));
    if (!(await R.contatore(V.contatoreT, 0, vuote, { durata: D.lunga }))) return false;
    eseguito = true;
    esito = esitoCampagna();
    disegnaDestra();
    return true;
  }
  function campagnaFerma() {
    disegnaNastroFermo();
    V.bolla.style.setProperty("stroke", C("ok")); V.bolla.style.setProperty("fill", C("ok", "chiaro"));
    V.bollaT.textContent = sc.risposta_api; V.bollaT.style.setProperty("fill", C("ok", "testo"));
    V.contatoreT.textContent = String(emailVuote(sc, s));
    V.contatoreT.style.setProperty("fill", emailVuote(sc, s) ? C("errore", "testo") : C("ok", "testo"));
  }
  async function tira(id) {
    if (s.vista !== "campagna") return false;
    R.annulla();
    s.filo = id;
    s.chiave = "scaduta";
    s.registro = "print";
    aggiornaComandi();
    costruisci();
    campagnaFerma();
    disegnaStazioniFerme([]);
    const f = filo(sc, id);
    esito = { classe: "avviso", testo: T[`filo_${id}`], dettagli: [] };
    disegnaDestra();
    const k = vociNastro().findIndex((v) => v.tipo === "riga" && v.riga.id === id);
    if (k < 0) throw new Error(`riga ${id} non visibile nel nastro`);
    // la riga scelta si accende (fondo evidenziato) e il filo risale alla parte che l'ha scritta, poi alle parti prima di lei
    const riga = V.righe.children[k];
    const fr = fondoRigaTirata(k, nomeFormato);
    const fondo = s_("rect", { x: fr.x, y: fr.y, width: fr.w, height: fr.h, rx: 5, fill: C("azione", "testo"), stroke: C("azione"), "stroke-width": 2, opacity: 0 });
    riga.prepend(fondo);
    for (const t of riga.querySelectorAll("text")) t.style.setProperty("fill", C("carta"));
    if (!(await R.trasforma(fondo, { opacity: 1 }, { durata: D.breve }))) return false;
    if (!(await R.pulsa(riga, { scala: 1.03 }))) return false;
    let tr = kit.tracciato(segmentoFilo(sc, k, f.catena[0], nomeFormato));
    let p = s_("path", { d: tr.d, fill: "none", stroke: C("azione"), "stroke-width": 3.5 });
    V.fili.append(p);
    if (!(await R.traccia(p, tr.lunghezza, { durata: D.lunga }))) return false;
    if (!(await R.pulsa(V.staz[f.catena[0]].box, { scala: 1.05 }))) return false;
    for (let i = 1; i < f.catena.length; i++) {
      tr = kit.tracciato(segmentoFraParti(sc, f.catena[i - 1], f.catena[i], nomeFormato));
      p = s_("path", { d: tr.d, fill: "none", stroke: C("azione"), "stroke-width": 3.5 });
      V.fili.append(p);
      if (!(await R.traccia(p, tr.lunghezza, { durata: D.lunga }))) return false;
      if (!(await R.pulsa(V.staz[f.catena[i]].box, { scala: 1.05 }))) return false;
    }
    // la telecamera si avvicina alla prima causa
    const causa = stazioneCausa(sc);
    const rc = V.staz[causa].r;
    if (!(await R.camera(V.cam, { x: rc.x - 6, y: rc.y - 10, w: 320, h: (320 * V.f.vb.h) / V.f.vb.w }, V.f.vb))) return false;
    disegnaStazioniFerme([causa]);
    if (!(await R.scuoti(V.staz[causa].g))) return false;
    if (!(await R.attendi(D.pausa * 1.5))) return false;
    if (!(await R.camera(V.cam, null, V.f.vb))) return false;
    // da li' la cascata si accende una parte alla volta e le email vuote si contano
    const accese = [causa];
    for (const id2 of sc.cascata) {
      accese.push(id2);
      disegnaStazioniFerme(accese);
      if (!(await R.pulsa(V.staz[id2].box, { scala: 1.05 }))) return false;
    }
    if (!(await R.contatore(V.contatoreT, 0, emailVuote(sc, s), { durata: D.lunga }))) return false;
    esito = { classe: "avviso", testo: T[`filo_${id}`], dettagli: id === sc.riga_causa ? [] : [{ classe: "neutro", testo: T[`filo_${sc.riga_causa}`] }] };
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista banco
  function scriviBlocchi() {
    for (const sl of V.slot) sl.codice.textContent = sc.blocchi[sl.k].find((b) => b.id === s[sl.k]).codice;
  }
  function scriviMessaggio(righe, ruolo) {
    const b = V.f.banco;
    V.msg.replaceChildren(...righe.map((r, i) => tx({ class: "ka-mono", x: 22, y: b.msg_y + 26 + i * 24, "font-size": PX.mono, "font-weight": i === righe.length - 1 ? 800 : 500, fill: i === righe.length - 1 ? C(ruolo, "chiaro") : C("linea") }, r)));
  }
  function spegniLuci() { for (const l of V.luci) { l.c.style.setProperty("fill", C("neutro", "chiaro")); l.t.textContent = " "; } }
  async function eseguiTest() {
    if (s.vista !== "banco") return false;
    R.annulla();
    costruisci();
    spegniLuci();
    scriviBlocchi();
    scriviMessaggio([`$ python -m pytest ${sc.file_test} -q`], "neutro");
    const e = esitoTest(sc, s);
    esito = null;
    disegnaDestra();
    // i tre blocchi entrano al loro posto uno dopo l'altro
    for (const sl of V.slot) if (!(await R.anima(sl.codice, [{ opacity: 0, translate: "-24px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media }))) return false;
    // il gettone percorre il test dall'alto in basso; una chiave vera nel file lo ferma al secondo blocco
    const x = V.slot[0].r.x + V.slot[0].r.w - 14;
    const fino = e.fermo ? e.fermo - 1 : 2;
    V.gettone.setAttribute("opacity", "1");
    for (let i = 0; i <= fino; i++) {
      const r = V.slot[i].r;
      const tr = kit.tracciato([{ linea: [{ x, y: i === 0 ? r.y + 8 : V.slot[i - 1].r.y + V.slot[i - 1].r.h / 2 }, { x, y: r.y + r.h / 2 }] }]);
      if (!(await R.viaggia(V.gettone, tr, { durata: D.viaggio * 0.5 }))) return false;
      if (!(await R.pulsa(V.slot[i].striscia, { scala: 1.02, durata: D.breve * 2 }))) return false;
    }
    if (e.fermo) { if (!(await R.scuoti(V.slot[e.fermo - 1].g))) return false; V.slot[e.fermo - 1].box.style.setProperty("stroke", C("avviso")); }
    const luce = V.luci.find((l) => l.ruolo === e.luce);
    const tr = kit.tracciato([{ cubica: [{ x, y: V.slot[fino].r.y + V.slot[fino].r.h / 2 }, { x: x + 30, y: V.slot[fino].r.y + 10 }, { x: luce.cx - 40, y: luce.cy }, { x: luce.cx - luce.r, y: luce.cy }] }]);
    if (!(await R.viaggia(V.gettone, tr))) return false;
    V.gettone.setAttribute("opacity", "0");
    if (!(await R.trasforma(luce.c, { fill: C(e.luce) }, { durata: D.media }))) return false;
    luce.t.textContent = E[`luce_${e.luce}`];
    luce.t.style.setProperty("fill", C(e.luce, "testo"));
    if (!(await R.pulsa(luce.c, { scala: 1.2 }))) return false;
    scriviMessaggio([`$ python -m pytest ${sc.file_test} -q`, e.messaggio], e.luce);
    if (!(await R.anima(V.msg.lastChild, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media }))) return false;
    esito = { classe: e.id === "rosso_giusto" ? "ok" : "avviso", testo: e.testo, dettagli: [] };
    eseguito = true;
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ vista coda
  async function lanciaCoda() {
    if (s.vista !== "coda") return false;
    R.annulla();
    costruisci();
    const q = coda(sc, s);
    esito = null;
    disegnaDestra();
    const y2 = V.y2;
    const versoSbarra = kit.tracciato([{ linea: [{ x: 24, y: y2 }, { x: V.f.coda.barriera_x - 22, y: y2 }] }]);
    const versoServer = kit.tracciato([{ linea: [{ x: V.f.coda.barriera_x - 22, y: y2 }, { x: SERVER.x, y: y2 }] }]);
    let risposto = false;
    const rispondi = async () => {
      if (!(await R.viaggia(V.richiesta, versoServer, { durata: D.viaggio * 0.6 }))) return false;
      if (!(await R.pulsa(V.server, { scala: 1.08 }))) return false;
      V.richiesta.querySelector("rect").style.setProperty("fill", C("ok"));
      if (!(await R.viaggia(V.richiesta, kit.tracciato([{ linea: [{ x: SERVER.x, y: y2 }, { x: 24, y: y2 }] }]), { durata: D.viaggio * 0.8 }))) return false;
      V.rispostaT.textContent = `${E.risposta_salute}: ${riempi(E.secondi, { n: q.risposta })}`;
      risposto = true;
      return true;
    };
    let tempo = 0;
    for (let i = 0; i < sc.numero_lead; i++) {
      const t = V.tessere[i];
      t.box.style.setProperty("stroke-width", "3.5");
      const fine = tempo + sc.attesa_secondi;
      const corsa = [R.contatore({ set textContent(x) { V.orologio.textContent = riempi(E.secondi, { n: x }); } }, tempo, fine, { durata: D.lunga * 1.4 }),
        R.trasforma(t.barra, { width: `${t.t.w - 16}px` }, { durata: D.lunga * 1.4, curva: kit.CURVE.lineare })];
      if (i === 0) {
        // al primo secondo parte la seconda richiesta: con l'attesa che blocca si ferma alla sbarra, con l'altra passa subito
        V.richiesta.setAttribute("opacity", "1");
        corsa.push((async () => {
          if (!(await R.viaggia(V.richiesta, versoSbarra, { durata: D.viaggio * 0.6 }))) return false;
          if (q.bloccato) return R.scuoti(V.sbarra);
          return rispondi();
        })());
      }
      if (!(await Promise.all(corsa)).every(Boolean)) return false;
      t.box.style.setProperty("stroke-width", "2");
      t.box.style.setProperty("fill", C("agente", "chiaro"));
      tempo = fine;
    }
    if (!risposto) {
      // la campagna e' finita: il ciclo degli eventi riparte, la sbarra si apre e il server torna libero
      V.sbarra.style.setProperty("fill", C("ok", "testo"));
      V.statoServerT.textContent = E.server_libero;
      if (!(await R.trasforma(V.statoServerT, { fill: C("ok", "testo") }, { durata: D.media }))) return false;
      if (!(await rispondi())) return false;
    }
    esito = { classe: q.bloccato ? "male" : "ok", testo: q.bloccato ? riempi(T.coda_time, { secondi: q.totale }) : T.coda_asyncio, dettagli: [] };
    eseguito = true;
    disegnaDestra();
    return true;
  }

  // ------------------------------------------------ comandi -> stato
  async function cambia(diff) {
    R.annulla();
    Object.assign(s, diff);
    aggiornaComandi();
    if (s.vista === "campagna") {
      if ("registro" in diff) {
        costruisci(); campagnaFerma();
        esito = esitoCampagna(); disegnaDestra();
        // il nastro si riscrive: le righe compaiono una alla volta con livello e traccia
        for (const g of [...V.righe.children]) if (!(await R.anima(g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve }))) return;
        return;
      }
      await lancia();
      return;
    }
    costruisci();
    if (s.vista === "banco") { scriviBlocchi(); spegniLuci(); scriviMessaggio([`$ python -m pytest ${sc.file_test} -q`], "neutro"); esito = null; disegnaDestra(); await R.pulsa(V.slot[["client", "chiave_test", "attesa"].indexOf(Object.keys(diff)[0])]?.striscia || V.slot[0].striscia, { scala: 1.03 }); }
    else { esito = null; disegnaDestra(); }
  }
  function applica(stato) {
    const ammessi = Object.keys(STATO_BASE);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...STATO_BASE, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    for (const g of nuovo.comandi) if (!GRUPPI.includes(g)) throw new Error(`stato_animazione: gruppo di comandi sconosciuto «${g}»`);
    for (const [k, valori] of Object.entries(VALORI)) if (!valori.includes(nuovo[k])) throw new Error(`stato_animazione: ${k} «${nuovo[k]}» non ammesso`);
    if (nuovo.filo && !sc.fili.some((x) => x.id === nuovo.filo)) throw new Error(`stato_animazione: filo sconosciuto «${nuovo.filo}»`);
    if (typeof nuovo.lanciato !== "boolean") throw new Error("stato_animazione: lanciato non booleano");
    R.annulla();
    Object.assign(s, nuovo, { comandi: [...nuovo.comandi] });
    esito = null; eseguito = false;
    costruisci();
    aggiornaComandi();
    disegnaDestra();
    if (s.vista === "campagna") {
      if (s.filo) tira(s.filo);
      else if (s.lanciato) lancia();
    } else if (s.vista === "banco") { scriviBlocchi(); spegniLuci(); scriviMessaggio([`$ python -m pytest ${sc.file_test} -q`], "neutro"); (async () => { for (const sl of V.slot) if (!(await R.pulsa(sl.striscia, { scala: 1.03 }))) return; })(); }
    else (async () => { for (const t of V.tessere) if (!(await R.pulsa(t.box, { scala: 1.04, durata: D.breve * 2 }))) return; })();
  }

  function altezzaDisponibile() {
    const hs = scena.clientHeight || 0;
    return hs ? Math.min(hs, window.innerHeight * 0.85) - 4 : 0;
  }
  function limitaAltezza() {
    if (!V || typeof window === "undefined") return;
    const hd = altezzaDisponibile();
    if (hd > 0) V.S.svg.style.setProperty("max-height", `${Math.max(Math.round(hd), 200)}px`);
  }
  let osservatore = null;
  if (typeof ResizeObserver === "function") {
    osservatore = new ResizeObserver(() => {
      const w = scena.clientWidth - 4, hd = altezzaDisponibile();
      if (!(w > 0 && hd > 0)) return;
      const scelto = sceltaFormato(w, hd);
      if (scelto === nomeFormato) { limitaAltezza(); return; }
      nomeFormato = scelto;
      applica({ ...s, comandi: [...s.comandi] });
    });
    osservatore.observe(scena);
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); if (osservatore) osservatore.disconnect(); },
    _prova: { stato: s, regia: R, lancia, tira, eseguiTest, lanciaCoda, formato: () => nomeFormato, eseguito: () => eseguito },
  };
}
