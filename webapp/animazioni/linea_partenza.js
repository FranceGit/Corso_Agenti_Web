// Lezione interattiva "Avvio veloce: fasi e prebuild" (PO6.4, approfondimento D di O6; componente linea_partenza),
// scritta con il kit delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Vista «nastro» (la
// linea delle fasi): il segnale (il Codespace, un piccolo riquadro) corre sulla linea che attraversa le cinque fasi; in
// ogni fase i comandi assegnati si accendono, il cronometro conta i secondi (d'esempio), un comando che fallisce spegne
// tutte le fasi dopo di lui; «Stop codespace e riapri» fa ripartire solo postStart e postAttach (un CRM avviato alla
// creazione resta spento); con la prebuild le prime due fasi stanno in un riquadro tratteggiato e i contatori mostrano
// minuti di calcolo, GB-mese e secondi risparmiati. Vista «squadra»: tre persone, tre Codespace, tre rami che vanno
// verso main con le pull request; «tutti su main» fa scontrare le modifiche; la sessione condivisa porta Bruno nel
// Codespace di Ada finche' Ada non la chiude. «Decidi tu»: «Controlla» ripercorre la prima situazione, «Mostra la
// prossima» le altre, una per pressione (mai a tempo). La finestra 4 mostra la legenda della scena. Testi, fasi, regole
// dei comandi e numeri d'esempio vengono dallo scenario.

const COMPONENTE = "linea_partenza";
const VISTE = ["nastro", "squadra", "decidi"];
const VB = { w: 600, h: 400 };
const PX = { nome: 15, testo: 14 };
const G = {
  titolo: { x: 8, y: 24 },
  crono: { x: 592, y: 24 },
  riga0: { y: 36, h: 152, w: 192, passo: 196, x0: 8 },
  riga1: { y: 204, h: 152, w: 290, x: [8, 302] },
  nastro_y: 196,
  tessera: { dy0: 48, h: 22, passo: 26 },
  contatori: { x: 8, y: 386 },
  main_y: 64,
  persona: { y0: 128, passo: 84, x: 40, r: 16 },
  box: { x: 116, w: 96, h: 28 },
  pr_x: 362,
  innesto: { x: 500 },
};

const STILE = `
.lz-${COMPONENTE} .lp-comando { margin-bottom: 10px; }
.lz-${COMPONENTE} .lp-comando h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .lp-comando select { width: 100%; }
.lz-${COMPONENTE} .lp-nota { margin-top: 8px; font-size: 13px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .lp-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .lp-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; }
.lz-${COMPONENTE} .lp-righe .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .lp-righe .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .lp-righe .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .lp-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .lp-esercizio { margin-top: 10px; padding: 8px 10px; border: 2px dashed var(--ka-ok); border-radius: 10px; font-size: 14px; }
.lz-${COMPONENTE} .lp-esercizio b { color: var(--ka-ok-testo); display: block; margin-bottom: 4px; }
.lz-${COMPONENTE} .lp-esercizio ul { margin: 0; padding-left: 18px; }
.lz-${COMPONENTE} .lp-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .lp-casi { display: grid; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .lp-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .lp-caso.lp-corrente { border-color: var(--ka-azione); }
.lz-${COMPONENTE} .lp-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .lp-caso.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .lp-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .lp-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .lp-voce { margin: 3px 0; }
.lz-${COMPONENTE} .lp-caso.sbagliato, .lz-${COMPONENTE} .lp-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .lp-caso .lp-verdetto { margin-top: 4px; }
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
/** Fasi nell'ordine del ciclo di vita, come le elenca lo scenario (l'ordine in cui le esegue il codespace). */
export function fasiInOrdine(sc) {
  if (!Array.isArray(sc.fasi) || !sc.fasi.length) throw new Error("scenario: fasi mancanti");
  if (new Set(sc.fasi.map((f) => f.id)).size !== sc.fasi.length) throw new Error("scenario: fasi ripetute");
  return sc.fasi;
}
/**
 * La creazione (e il primo avvio): per ogni fase i lavori assegnati con secondi e livello; dove si ferma se un lavoro
 * fallisce; quali fasi vanno nella prebuild; tempo con e senza prebuild; tempo di un riavvio; righe ed esito.
 */
export function creazione(sc, s) {
  const Tm = sc.tempi;
  const fasi = fasiInOrdine(sc).map((f) => ({ ...f, lavori: sc.lavori.filter((l) => s[l.id] === f.id).map((l) => ({ id: l.id, nome: l.nome, secondi: l.secondi[s.repo], livello: l.fasi[f.id][0], perche: l.fasi[f.id][1] })) }));
  let fallito = null;
  for (const f of fasi) {
    f.stato = fallito ? "saltata" : "fatta";
    for (const l of f.lavori) {
      l.stato = fallito ? "saltato" : "fatto";
      if (!fallito && s.fallisce && l.id === "requisiti") { l.stato = "fallito"; fallito = { fase: f.id, nome: l.nome }; f.stato = "fallita"; }
    }
  }
  const secondiFase = (f) => f.lavori.filter((l) => l.stato !== "saltato").reduce((n, l) => n + l.secondi, 0);
  const senza = Tm.secondi_base + fasi.reduce((n, f) => n + secondiFase(f), 0);
  const con = Tm.secondi_base_prebuild + fasi.filter((f) => !f.prebuild).reduce((n, f) => n + secondiFase(f), 0);
  const riavvio = Tm.secondi_riavvio + fasi.filter((f) => f.quando !== "creazione").reduce((n, f) => n + f.lavori.reduce((m, l) => m + l.secondi, 0), 0);
  const livelli = fasi.flatMap((f) => f.lavori.map((l) => l.livello));
  const classe = fallito || livelli.includes("errore") ? "errore" : livelli.includes("avviso") ? "avviso" : "ok";
  return { fasi, fallito, senza, con, tempo: s.prebuild ? con : senza, riavvio, classe, conviene: senza > Tm.soglia_secondi };
}
/** I contatori della prebuild (minuti di Actions, GB-mese, secondi risparmiati), dallo scenario. */
export function contatori(sc, s) {
  const c = creazione(sc, s);
  return s.prebuild ? { minuti: sc.tempi.minuti_actions[s.repo], gb: sc.tempi.gb_mese[s.repo], risparmio: c.senza - c.con } : null;
}
/** Righe ed esito della vista nastro (finestra ④). */
export function esitoNastro(sc, s, conRiavvio) {
  const T = sc.testi;
  const c = creazione(sc, s);
  const righe = [];
  righe.push({ testo: c.fallito ? riempi(T.esito_fallito, { nome: c.fallito.nome, fase: c.fallito.fase }) : riempi(T.esito_creato, { s: c.tempo }), classe: c.fallito ? "errore" : "ok" });
  if (conRiavvio && !c.fallito) righe.push({ testo: riempi(T.esito_riavvio, { s: c.riavvio }), classe: "ok" });
  for (const f of c.fasi) for (const l of f.lavori) righe.push({ testo: riempi(T.riga_lavoro, { nome: l.nome, fase: f.id, perche: l.perche }), classe: l.livello });
  if (s.prebuild) righe.push({ testo: riempi(c.conviene ? T.esito_prebuild_conviene : T.esito_prebuild_no, { senza: c.senza, con: c.con, soglia: sc.tempi.soglia_secondi }), classe: c.conviene ? "ok" : "avviso" });
  return { righe, classe: c.classe };
}
/** La squadra: rami e pull request, o tutti su main (conflitto), e Live Share. */
export function squadra(sc, s) {
  const T = sc.testi;
  const righe = [{ testo: s.modo === "rami" ? T.esito_rami : T.esito_main, classe: s.modo === "rami" ? "ok" : "errore" }];
  if (s.live_share) righe.push({ testo: T.esito_live, classe: "ok" });
  return { righe, classe: s.modo === "rami" ? "ok" : "errore", pr: s.modo === "rami" ? sc.persone.length : 0, conflitto: s.modo === "main" };
}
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

export function riquadroFase(f) {
  if (f.riga === 0) return { x: G.riga0.x0 + f.colonna * G.riga0.passo, y: G.riga0.y, w: G.riga0.w, h: G.riga0.h };
  return { x: G.riga1.x[f.colonna], y: G.riga1.y, w: G.riga1.w, h: G.riga1.h };
}
export function riquadroTessera(f, k) {
  const r = riquadroFase(f);
  return { x: r.x + 8, y: r.y + G.tessera.dy0 + k * G.tessera.passo, w: r.w - 16, h: G.tessera.h };
}
/** Fermata del gettone sul nastro per una fase (centro della stazione, sulla linea del nastro). */
export function fermata(f) { const r = riquadroFase(f); return { x: r.x + r.w / 2, y: G.nastro_y }; }
export function yPersona(j) { return G.persona.y0 + j * G.persona.passo; }
export function tracciatoRamo(j) {
  const y = yPersona(j);
  const a = { x: G.box.x + G.box.w, y };
  return [{ linea: [a, { x: 400, y }] }, { cubica: [{ x: 400, y }, { x: 450, y }, { x: 470, y: G.main_y }, { x: G.innesto.x, y: G.main_y }] }, { linea: [{ x: G.innesto.x, y: G.main_y }, { x: 572, y: G.main_y }] }];
}
export function tracciatoMain(j) {
  const y = yPersona(j);
  return [{ linea: [{ x: G.box.x + G.box.w / 2, y: y - G.box.h / 2 }, { x: 300, y: G.main_y }] }];
}
export function tracciatoLive() {
  return [{ cubica: [{ x: G.persona.x, y: yPersona(1) }, { x: G.persona.x + 50, y: yPersona(1) - 20 }, { x: G.persona.x + 50, y: yPersona(0) + 40 }, { x: G.persona.x + 48, y: yPersona(0) + 36 }] }];
}
export function geometriaEtichette(sc, kit, s) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const vistaScena = s.vista === "decidi" ? s.vista_caso || "nastro" : s.vista;
  const titoli = s.vista === "decidi" ? sc.casi.map((_, i) => riempi(T.situazione, { n: i + 1, totale: sc.casi.length })) : [E.creazione];
  if (vistaScena === "nastro") {
    titoli.forEach((tt, i) => out.push({ id: `titolo_${i}`, x: G.titolo.x, y: G.titolo.y, anchor: "start", testo: tt, px: PX.testo, grassetto: true, riquadro: { x0: 0, x1: 340, y0: 0, y1: 34 }, alternativa: "titolo" }));
    for (const k of ["cronometro_crea", "cronometro_riavvio"]) out.push({ id: k, x: G.crono.x, y: G.crono.y, anchor: "end", testo: riempi(T[k], { s: 888 }), px: PX.nome, grassetto: true, riquadro: { x0: 350, x1: VB.w, y0: 0, y1: 34 }, alternativa: "crono" });
    for (const f of fasiInOrdine(sc)) {
      const r = riquadroFase(f);
      const riq = { x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h };
      out.push({ id: `fase_${f.id}`, x: r.x + 8, y: r.y + 20, anchor: "start", testo: f.id, px: PX.testo, mono: true, riquadro: riq });
      const sotto = f.quando === "creazione" ? E.una_volta : f.quando === "avvio" ? E.ogni_avvio : E.ogni_collegamento;
      out.push({ id: `quando_${f.id}`, x: r.x + 8, y: r.y + 38, anchor: "start", testo: sotto, px: PX.testo, riquadro: riq });
      sc.lavori.forEach((l, k) => {
        const t = riquadroTessera(f, k);
        const rt = { x0: t.x, x1: t.x + t.w, y0: t.y, y1: t.y + t.h };
        out.push({ id: `lavoro_${f.id}_${l.id}`, x: t.x + 8, y: t.y + 16, anchor: "start", testo: l.nome, px: PX.testo, riquadro: { ...rt, x1: t.x + t.w - 30 } });
        out.push({ id: `segno_${f.id}_${l.id}`, x: t.x + t.w - 8, y: t.y + 16, anchor: "end", testo: "×2", px: PX.testo, grassetto: true, riquadro: { ...rt, x0: t.x + t.w - 30 } });
      });
    }
    const pieno = { minuti: 88, gb: 8, risparmio: 888 };
    for (const k of ["contatori", "contatori_spenta"]) out.push({ id: k, x: G.contatori.x, y: G.contatori.y, anchor: "start", testo: riempi(T[k], pieno), px: PX.testo, riquadro: { x0: 0, x1: VB.w, y0: 362, y1: VB.h }, alternativa: "contatori" });
  } else {
    if (s.vista === "decidi") titoli.forEach((tt, i) => out.push({ id: `titolo_${i}`, x: G.titolo.x, y: G.titolo.y, anchor: "start", testo: tt, px: PX.testo, grassetto: true, riquadro: { x0: 0, x1: VB.w, y0: 0, y1: 34 }, alternativa: "titolo" }));
    out.push({ id: "main", x: 24, y: G.main_y - 14, anchor: "start", testo: E.main, px: PX.testo, mono: true, grassetto: true, riquadro: { x0: 0, x1: 120, y0: 34, y1: G.main_y - 6 } });
    sc.persone.forEach((p, j) => {
      const y = yPersona(j);
      out.push({ id: `nome_${p.id}`, x: G.persona.x + G.persona.r + 6, y: y + 5, anchor: "start", testo: p.nome, px: PX.testo, grassetto: true, riquadro: { x0: G.persona.x + G.persona.r, x1: G.box.x - 2, y0: y - 16, y1: y + 16 } });
      out.push({ id: `box_${p.id}`, x: G.box.x + 8, y: y + 5, anchor: "start", testo: E.codespace, px: PX.testo, riquadro: { x0: G.box.x, x1: G.box.x + G.box.w, y0: y - G.box.h / 2, y1: y + G.box.h / 2 } });
      out.push({ id: `pr_${p.id}`, x: G.pr_x, y: y + 5, anchor: "middle", testo: E.pr, px: PX.testo, grassetto: true, riquadro: { x0: G.pr_x - 18, x1: G.pr_x + 18, y0: y - 12, y1: y + 12 } });
    });
    out.push({ id: "conflitto", x: 316, y: 96, anchor: "start", testo: E.conflitto, px: PX.testo, grassetto: true, riquadro: { x0: 200, x1: 400, y0: G.main_y + 8, y1: yPersona(0) - G.box.h / 2 } });
    out.push({ id: "live", x: G.box.x + G.box.w + 14, y: (yPersona(0) + yPersona(1)) / 2 + 5, anchor: "start", testo: E.live_share, px: PX.testo, grassetto: true, riquadro: { x0: G.box.x + G.box.w, x1: 400, y0: yPersona(0) + 14, y1: yPersona(1) - 14 } });
    out.push({ id: "pr_unite", x: 24, y: 384, anchor: "start", testo: riempi(T.pr_unite, { n: 3 }), px: PX.testo, grassetto: true, riquadro: { x0: 0, x1: VB.w, y0: 360, y1: VB.h } });
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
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
  const CLASSE = { ok: "ok", avviso: "avviso", errore: "male" };
  const FASI = fasiInOrdine(sc);

  const s = { vista: "nastro", comandi: [], ...sc.riferimento, scelte: {}, verificato: false };
  let ultimoEsito = null;
  let casoCorrente = -1;
  let verificati = 0;
  let creato = false;

  // ------------------------------------------------ comandi (finestra ③)
  const comandi = h("aside", { class: "pannello" });
  const zone = {};
  const bottoni = {};
  const selFasi = {};
  const AZIONI = { crea: () => crea(false), riavvia: () => riavvia(), chiude: () => chiudiLive() };
  for (const c of sc.comandi) {
    if (c.tipo === "azione") {
      zone[c.id] = h("div", { class: "lp-comando", "data-comando": c.id }, h("button", { class: c.id === "crea" ? "btn btn-primario" : "btn", style: { width: "100%", "justify-content": "center" }, onclick: () => AZIONI[c.id]() }, c.etichetta));
    } else if (c.tipo === "fase") {
      selFasi[c.id] = h("select", { class: "scelta", "aria-label": c.etichetta, onchange: (e) => cambia({ [c.campo]: e.target.value }) }, ...FASI.map((f) => h("option", { value: f.id }, f.id)));
      zone[c.id] = h("div", { class: "lp-comando", "data-comando": c.id }, h("h4", {}, c.etichetta), selFasi[c.id]);
    } else {
      const lunghi = c.valori.some((v) => v.testo.length > 12);
      bottoni[c.id] = c.valori.map((v) => h("button", { "data-v": String(v.v), onclick: () => cambia({ [c.campo]: v.v }) }, v.testo));
      zone[c.id] = h("div", { class: "lp-comando", "data-comando": c.id }, h("h4", {}, c.etichetta), h("div", { class: `segmentato${lunghi ? " verticale" : ""}`, role: "group", "aria-label": c.etichetta }, ...bottoni[c.id]));
    }
  }
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.risposte.map((a) => h("option", { value: a.id }, a.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "lp-scelta" }, h("span", {}, riempi(T.situazione_breve, { n: i + 1 })), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(zone), zonaDecidi);

  // ------------------------------------------------ scena (finestra ②)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  const cam = S.camera;
  scena.append(S.svg);
  const titolo = tx({ x: G.titolo.x, y: G.titolo.y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.creazione);
  const gN = s_("g", {});
  const gQ = s_("g", {});
  cam.append(titolo, gN, gQ);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // -- vista nastro
  const capannone = s_("rect", { x: 4, y: 32, width: 392, height: 160, rx: 16, fill: C("identita_2", "chiaro"), stroke: C("identita_2"), "stroke-width": 2, "stroke-dasharray": "8 5", opacity: 0 });
  const nastro = s_("path", { d: `M${G.riga0.x0},${G.nastro_y} H${VB.w - 8}`, stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round", fill: "none" });
  const crono = tx({ x: G.crono.x, y: G.crono.y, "text-anchor": "end", "font-size": PX.nome, "font-weight": 800, fill: C("agente", "testo") }, " ");
  const contatoriT = tx({ x: G.contatori.x, y: G.contatori.y, "font-size": PX.testo, fill: C("tenue") }, " ");
  gN.append(capannone, nastro, crono, contatoriT);
  const stazioni = {};
  for (const f of FASI) {
    const r = riquadroFase(f);
    const box = s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 2 });
    const quando = f.quando === "creazione" ? E.una_volta : f.quando === "avvio" ? E.ogni_avvio : E.ogni_collegamento;
    const g = s_("g", { "data-fase": f.id }, box, tx({ class: "ka-mono", x: r.x + 8, y: r.y + 20, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, f.id), tx({ x: r.x + 8, y: r.y + 38, "font-size": PX.testo, fill: C("tenue") }, quando));
    const tessere = s_("g", {});
    g.append(tessere);
    gN.append(g);
    stazioni[f.id] = { g, box, tessere, f, lavori: {} };
  }
  const gettone = s_("g", { opacity: 0 }, s_("rect", { x: -14, y: -11, width: 28, height: 22, rx: 5, fill: C("agente"), stroke: C("carta"), "stroke-width": 2 }), s_("path", { d: "M-6,-2 h12 M-6,3 h8", stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(gettone, { x: G.riga0.x0 + 10, y: G.nastro_y });
  gN.append(gettone);

  // -- vista squadra
  const mainPath = s_("path", { d: `M24,${G.main_y} H576`, stroke: C("inchiostro"), "stroke-width": 6, "stroke-linecap": "round", fill: "none" });
  const geoQ = geometriaEtichette(sc, kit, { vista: "squadra" });
  const eQ = (id) => geoQ.find((x) => x.id === id);
  gQ.append(mainPath, tx({ class: "ka-mono", x: eQ("main").x, y: eQ("main").y, "font-size": PX.testo, "font-weight": 800, fill: C("inchiostro") }, E.main));
  const persone = sc.persone.map((p, j) => {
    const y = yPersona(j);
    const ruolo = `identita_${j + 1}`;
    const ramo = s_("path", { d: kit.tracciato(tracciatoRamo(j).slice(0, 2)).d, stroke: C(ruolo), "stroke-width": 4, fill: "none", "stroke-linecap": "round" });
    const diretto = s_("path", { d: kit.tracciato(tracciatoMain(j)).d, stroke: C("errore"), "stroke-width": 3, "stroke-dasharray": "6 5", fill: "none", opacity: 0 });
    const box = s_("rect", { x: G.box.x, y: y - G.box.h / 2, width: G.box.w, height: G.box.h, rx: 8, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 2 });
    const prChip = s_("g", {}, s_("rect", { x: G.pr_x - 18, y: y - 12, width: 36, height: 24, rx: 8, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2 }), tx({ x: G.pr_x, y: y + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, E.pr));
    const omino = s_("g", {}, s_("circle", { r: G.persona.r, fill: C(ruolo), stroke: C("carta"), "stroke-width": 2 }), s_("circle", { cx: 0, cy: -4, r: 5, fill: C("carta") }), s_("path", { d: "M-8,9 a8,7 0 0 1 16,0", fill: C("carta") }));
    R.posiziona(omino, { x: G.persona.x, y });
    const commit = s_("circle", { r: 7, fill: C(ruolo), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
    R.posiziona(commit, { x: G.box.x + G.box.w, y });
    gQ.append(ramo, diretto, prChip, box, tx({ x: eQ(`box_${p.id}`).x, y: eQ(`box_${p.id}`).y, "font-size": PX.testo, fill: C(ruolo, "testo") }, E.codespace),
      tx({ x: eQ(`nome_${p.id}`).x, y: eQ(`nome_${p.id}`).y, "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, p.nome), omino, commit);
    return { ramo, diretto, prChip, box, omino, commit, y, j, ruolo };
  });
  const conflitto = tx({ x: eQ("conflitto").x, y: eQ("conflitto").y, "text-anchor": "start", "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo"), opacity: 0 }, E.conflitto);
  const linkLive = s_("path", { d: `M${G.box.x + G.box.w / 2},${yPersona(1) - G.box.h / 2} V${yPersona(0) + G.box.h / 2}`, stroke: C("ok", "testo"), "stroke-width": 3, "stroke-dasharray": "6 4", fill: "none", opacity: 0 });
  const liveT = tx({ x: eQ("live").x, y: eQ("live").y, "font-size": PX.testo, "font-weight": 800, fill: C("ok", "testo"), opacity: 0 }, E.live_share);
  const prUnite = tx({ x: eQ("pr_unite").x, y: eQ("pr_unite").y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, riempi(T.pr_unite, { n: 0 }));
  gQ.append(conflitto, linkLive, liveT, prUnite);

  // ------------------------------------------------ disegno dello stato (senza movimento)
  function vistaScena() { return s.vista === "decidi" ? (casoCorrente >= 0 ? sc.casi[casoCorrente].vista : "nastro") : s.vista; }
  function disegnaTessere(stato) {
    const c = creazione(sc, stato);
    for (const f of c.fasi) {
      const st = stazioni[f.id];
      st.tessere.replaceChildren();
      st.lavori = {};
      f.lavori.forEach((l, k) => {
        const t = riquadroTessera(f, k);
        const fondo = s_("rect", { x: t.x, y: t.y, width: t.w, height: t.h, rx: 6, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
        const nome = tx({ x: t.x + 8, y: t.y + 16, "font-size": PX.testo, fill: C("inchiostro") }, l.nome);
        const segno = tx({ x: t.x + t.w - 8, y: t.y + 16, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, " ");
        const g = s_("g", {}, fondo, nome, segno);
        st.tessere.append(g);
        st.lavori[l.id] = { g, fondo, nome, segno, l };
      });
      st.box.style.setProperty("stroke", C("linea"));
      st.box.style.setProperty("stroke-dasharray", "none");
      st.box.style.setProperty("fill", C("carta"));
      st.g.style.removeProperty("opacity");
    }
  }
  function statoTessera(t, stato) {
    const mappa = { attesa: ["carta", "linea", " "], corre: ["azione", "azione", " "], ok: ["ok", "ok", "✓"], avviso: ["avviso", "avviso", "!"], errore: ["errore", "errore", "✗"], saltato: ["neutro", "neutro", " "] };
    const [f, b, segno] = mappa[stato];
    t.fondo.style.setProperty("fill", f === "carta" ? C("carta") : C(f, "chiaro"));
    t.fondo.style.setProperty("stroke", C(b));
    t.fondo.style.setProperty("stroke-dasharray", stato === "saltato" ? "4 3" : "none");
    t.segno.textContent = segno;
    t.segno.setAttribute("fill", C(f === "carta" ? "tenue" : f, "testo"));
  }
  function disegnaContatori(stato) {
    const k = contatori(sc, stato);
    contatoriT.textContent = k ? riempi(T.contatori, k) : T.contatori_spenta;
    contatoriT.setAttribute("fill", C(k ? "identita_2" : "tenue", "testo"));
    capannone.setAttribute("opacity", stato.prebuild ? "1" : "0");
  }
  function disegnaSquadra(finale) {
    const q = squadra(sc, s);
    for (const p of persone) {
      p.ramo.style.setProperty("opacity", s.modo === "rami" ? "1" : "0.25");
      p.prChip.style.setProperty("opacity", s.modo === "rami" ? "1" : "0.25");
      p.diretto.setAttribute("opacity", s.modo === "main" ? "1" : "0");
      p.commit.setAttribute("opacity", "0");
      R.posiziona(p.omino, { x: G.persona.x, y: p.y });
    }
    conflitto.setAttribute("opacity", finale && q.conflitto ? "1" : "0");
    linkLive.setAttribute("opacity", finale && s.live_share ? "1" : "0");
    liveT.setAttribute("opacity", finale && s.live_share ? "1" : "0");
    if (finale && s.live_share) R.posiziona(persone[1].omino, tracciatoLive()[0].cubica[3]);
    prUnite.textContent = riempi(T.pr_unite, { n: finale ? q.pr : 0 });
  }
  function disegnaFermo() {
    R.annulla();
    const v = vistaScena();
    gN.style.setProperty("display", v === "nastro" ? "inline" : "none");
    gQ.style.setProperty("display", v === "squadra" ? "inline" : "none");
    titolo.textContent = s.vista === "decidi" && casoCorrente >= 0 ? riempi(T.situazione, { n: casoCorrente + 1, totale: sc.casi.length }) : v === "nastro" ? E.creazione : " ";
    gettone.setAttribute("opacity", "0");
    crono.textContent = " ";
    disegnaTessere(s);
    for (const st of Object.values(stazioni)) for (const t of Object.values(st.lavori)) statoTessera(t, "attesa");
    disegnaContatori(s);
    disegnaSquadra(false);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ finestra ④
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda[vista]). Senza la voce si ferma. */
  function schedaLegenda(vista) {
    const righe = sc.legenda[vista];
    if (!Array.isArray(righe) || !righe.length) throw new Error(`legenda mancante per la vista «${vista}»`);
    return h("div", { class: "lp-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "lp-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      const v = s.verificato ? verifica(sc, s) : null;
      if (v && verificati === sc.casi.length) figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
      else if (v) figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, riempi(T.rivelate, { n: verificati, totale: v.totali }))));
      else figli.push(h("p", {}, E.consegna_decidi));
      figli.push(h("div", { class: "lp-casi" }, ...sc.casi.map((c, i) => {
        const r = v && i < verificati ? v.righe[i] : null;
        return h("div", { class: `lp-caso ${r ? r.esito : ""}${i === casoCorrente && !r ? " lp-corrente" : ""}` }, h("b", {}, riempi(T.situazione_breve, { n: i + 1 })), " ", c.testo, r ? h("div", { class: "lp-verdetto" }, r.testo) : null);
      })));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      if (ultimoEsito) {
        const [prima, ...altre] = ultimoEsito.righe;
        figli.push(h("div", { class: `esito-scheda ${CLASSE[ultimoEsito.classe]}`, "aria-live": "polite" }, h("div", {}, prima.testo)));
        if (altre.length) figli.push(h("div", { class: "lp-righe" }, ...altre.map((r) => h("div", { class: r.classe }, r.testo))));
      }
      if (s.vista === "nastro") figli.push(h("p", { class: "lp-nota" }, E.illustrativi));
    }
    figli.push(schedaLegenda(vistaScena()), h("div", { class: "lp-regola" }, E.regola),
      h("div", { class: "lp-esercizio" }, h("b", {}, `${E.esercizio_titolo}: ${riempi(T.esercizio, { n: sc.esercizio.numero, titolo: sc.esercizio.titolo })}`), h("ul", {}, ...E.esercizio_punti.map((p) => h("li", {}, p)))));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [id, z] of Object.entries(zone)) {
      let visibile = s.vista !== "decidi" && s.comandi.includes(id);
      if (id === "riavvia" && !creato) visibile = false;
      if (id === "chiude" && !s.live_share) visibile = false;
      z.classList.toggle("nascosto", !visibile);
    }
    for (const c of sc.comandi) if (bottoni[c.id]) bottoni[c.id].forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(s[c.campo]))));
    for (const [id, sel] of Object.entries(selFasi)) sel.value = s[id];
    zonaDecidi.classList.toggle("nascosto", s.vista !== "decidi");
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || verificati === 0 ? E.controlla : verificati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }

  // ------------------------------------------------ animazioni
  async function vaiA(p) {
    const da = { x: Number(gettone.dataset.x || G.riga0.x0 + 10), y: G.nastro_y };
    gettone.dataset.x = String(p.x);
    if (Math.abs(da.x - p.x) < 1) return true;
    const fl = R.nastro(nastro, { tratteggio: [12, 8], inverso: p.x < da.x });
    const ok = await R.viaggia(gettone, kit.tracciato([{ linea: [da, p] }]), { durata: kit.durataViaggio(Math.abs(p.x - da.x)) * 0.7 });
    fl.ferma();
    return ok;
  }
  /** Una corsa sul nastro: creazione (tutte le fasi) o riavvio (solo avvio e collegamento). */
  async function corsa(stato, soloAvvio) {
    const c = creazione(sc, stato);
    disegnaContatori(stato);
    let secondi = soloAvvio ? sc.tempi.secondi_riavvio : stato.prebuild ? sc.tempi.secondi_base_prebuild : sc.tempi.secondi_base;
    const modello = soloAvvio ? T.cronometro_riavvio : T.cronometro_crea;
    crono.textContent = riempi(modello, { s: secondi });
    gettone.dataset.x = String(G.riga0.x0 + 10);
    R.posiziona(gettone, { x: G.riga0.x0 + 10, y: G.nastro_y });
    gettone.setAttribute("opacity", "1");
    if (stato.prebuild && !soloAvvio) {
      // le prime fasi sono gia' pronte nel capannone della prebuild: si accendono tutte insieme
      await R.pulsa(capannone, { scala: 1.02 });
      for (const f of c.fasi.filter((x) => x.prebuild)) for (const l of f.lavori) statoTessera(stazioni[f.id].lavori[l.id], l.stato === "fallito" ? "errore" : l.stato === "saltato" ? "saltato" : l.livello);
    }
    for (const f of c.fasi) {
      const st = stazioni[f.id];
      if (soloAvvio && f.quando === "creazione") { st.g.style.setProperty("opacity", String(kit.SCENA.sbiadito)); continue; }
      if (stato.prebuild && !soloAvvio && f.prebuild) continue;
      if (!(await vaiA(fermata(f)))) return false;
      if (f.stato === "saltata" && !soloAvvio) {
        st.box.style.setProperty("stroke", C("neutro"));
        st.box.style.setProperty("stroke-dasharray", "6 4");
        for (const t of Object.values(st.lavori)) statoTessera(t, "saltato");
        await R.trasforma(st.g, { opacity: kit.SCENA.sbiadito }, { durata: D.media });
        continue;
      }
      st.box.style.setProperty("stroke", C("azione"));
      for (const l of f.lavori) {
        const t = st.lavori[l.id];
        if (!soloAvvio && l.stato === "saltato") { statoTessera(t, "saltato"); continue; }
        statoTessera(t, "corre");
        const prima = secondi;
        secondi += l.secondi;
        const [ok] = await Promise.all([R.pulsa(t.g, { scala: 1.05 }), R.contatore(crono, prima, secondi, { durata: D.media, formatta: (n) => riempi(modello, { s: n }) })]);
        if (!ok) return false;
        const fallito = !soloAvvio && l.stato === "fallito";
        statoTessera(t, fallito ? "errore" : l.livello);
        if (soloAvvio) t.segno.textContent = "×2";
        if (fallito) { await R.scuoti(t.g, { ampiezza: 6 }); st.box.style.setProperty("stroke", C("errore")); }
      }
      if (f.stato !== "fallita") st.box.style.setProperty("stroke", C("ok"));
    }
    // dopo il riavvio i lavori lasciati nelle fasi di creazione non girano: il CRM resta spento
    if (soloAvvio) for (const f of c.fasi.filter((x) => x.quando === "creazione")) for (const l of f.lavori) if (l.livello === "errore") { statoTessera(stazioni[f.id].lavori[l.id], "errore"); stazioni[f.id].g.style.setProperty("opacity", "1"); await R.scuoti(stazioni[f.id].lavori[l.id].g, { ampiezza: 6 }); }
    await R.pulsa(crono, { scala: 1.1 });
    return true;
  }
  async function crea(conRiavvio) {
    if (vistaScena() !== "nastro") return true;
    disegnaFermo();
    ultimoEsito = null;
    creato = false;
    aggiornaComandi();
    if (!(await corsa(s, false))) return false;
    creato = !creazione(sc, s).fallito;
    if (conRiavvio && creato) { if (!(await R.attendi(D.pausa))) return false; if (!(await corsa(s, true))) return false; }
    ultimoEsito = esitoNastro(sc, s, conRiavvio);
    aggiornaComandi();
    disegnaDestra();
    return true;
  }
  async function riavvia() {
    R.annulla();
    disegnaTessere(s);
    for (const st of Object.values(stazioni)) for (const t of Object.values(st.lavori)) statoTessera(t, "attesa");
    if (!(await corsa(s, true))) return false;
    ultimoEsito = esitoNastro(sc, s, true);
    disegnaDestra();
    return true;
  }
  async function animaSquadra(stato) {
    disegnaSquadra(false);
    const q = squadra(sc, stato);
    if (stato.modo === "rami") {
      let unite = 0;
      for (const p of persone) {
        const tr = kit.tracciato(tracciatoRamo(p.j));
        p.commit.setAttribute("opacity", "1");
        const fl = R.nastro(p.ramo, { tratteggio: [10, 6] });
        const ok = await R.viaggia(p.commit, tr, { durata: D.viaggio * 1.3 });
        fl.ferma();
        if (!ok) return false;
        R.pulsa(p.prChip, { scala: 1.2 });
        unite += 1;
        prUnite.textContent = riempi(T.pr_unite, { n: unite });
        p.commit.setAttribute("opacity", "0");
      }
    } else {
      for (const p of persone) { R.posiziona(p.commit, kit.tracciato(tracciatoMain(p.j)).inizio); p.commit.setAttribute("opacity", "1"); }
      const ok = await Promise.all(persone.map((p) => R.viaggia(p.commit, kit.tracciato(tracciatoMain(p.j)), { durata: D.viaggio })));
      if (!ok.every(Boolean)) return false;
      conflitto.setAttribute("opacity", "1");
      await Promise.all([R.pulsa(conflitto, { scala: 1.3 }), ...persone.map((p) => R.scuoti(p.commit, { ampiezza: 6 }))]);
    }
    if (stato.live_share) {
      linkLive.setAttribute("opacity", "1");
      await R.traccia(linkLive, yPersona(1) - yPersona(0) - G.box.h);
      liveT.setAttribute("opacity", "1");
      if (!(await R.viaggia(persone[1].omino, kit.tracciato(tracciatoLive())))) return false;
    }
    return q;
  }
  async function chiudiLive() {
    R.annulla();
    if (!(await R.viaggia(persone[1].omino, kit.tracciato(tracciatoLive()), { da: 1, a: 0 }))) return false;
    await Promise.all([R.trasforma(linkLive, { opacity: 0 }, { durata: D.media }), R.trasforma(liveT, { opacity: 0 }, { durata: D.media })]);
    s.live_share = false;
    aggiornaComandi();
    ultimoEsito = { righe: [{ testo: T.esito_chiusa, classe: "ok" }, ...squadra(sc, s).righe], classe: squadra(sc, s).classe };
    disegnaDestra();
    return true;
  }
  async function esegui() {
    if (vistaScena() === "nastro") return crea(false);
    disegnaFermo();
    ultimoEsito = null;
    disegnaDestra();
    if (!(await animaSquadra(s))) return false;
    ultimoEsito = squadra(sc, s);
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
    let ok;
    if (c.vista === "nastro") {
      ok = await corsa(s, false);
      if (ok && c.riavvio) ok = (await R.attendi(D.pausa)) && (await corsa(s, true));
    } else ok = await animaSquadra(s);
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
    for (const l of sc.lavori) if (!sc.fasi.some((f) => f.id === nuovo[l.id])) throw new Error(`stato_animazione: fase sconosciuta per ${l.id}: «${nuovo[l.id]}»`);
    for (const c of sc.comandi.filter((x) => x.valori)) if (!c.valori.some((v) => v.v === nuovo[c.campo])) throw new Error(`stato_animazione: ${c.campo}=${nuovo[c.campo]} non previsto`);
    for (const [id, r] of Object.entries(nuovo.scelte || {})) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.risposte.some((a) => a.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) } });
    ultimoEsito = null;
    casoCorrente = -1;
    verificati = s.verificato ? sc.casi.length : 0;
    creato = false;
    disegnaFermo();
    if (s.vista !== "decidi") esegui();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => verificati, stato: s, creazione: () => creazione(sc, s), verifica: () => verifica(sc, s), regia: R, crea, riavvia, controlla, esegui },
  };
}
