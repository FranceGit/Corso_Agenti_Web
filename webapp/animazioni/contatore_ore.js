// Lezione interattiva "Il conto del mese" (PO6.2, approfondimento B di O6; componente contatore_ore), scritta con il kit
// delle animazioni (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Un mese di Codespace giorno per giorno:
// il calendario si riempie, da ogni giorno di lavoro un pallino scende dalla barra delle ore-core (che si vuota e conta),
// lo spazio scende ogni giorno nella barra dei GB-mese. Le ore a vuoto (pause lasciate accese) sono la parte arancione
// delle celle; il giorno in cui una quota finisce compare lo STOP e i giorni di lavoro dopo diventano «fermo» (nessun
// modo di pagare) o «paghi» (tetto di spesa sopra zero). Vista «trasloco»: il corso nel Codespace, il push porta le
// modifiche sul repo, il cursore dei giorni di assenza supera la conservazione e il Codespace si cancella. «Decidi tu»:
// «Controlla» rifà il mese della prima situazione con la mossa giusta, «Mostra la prossima» le altre, una per pressione.
// La finestra 4 mostra la legenda della scena e la nota della quota D'ESEMPIO. Quote, conservazione e ipotesi del
// calendario vengono dallo scenario.

const COMPONENTE = "contatore_ore";
const VISTE = ["mese", "trasloco", "decidi"];
const VB = { w: 600, h: 400 };
const PX = { nome: 15, testo: 14, numero: 26 };
const G = {
  cal: { x: 8, y: 44, w: 52, h: 46, gx: 4, gy: 4 },
  titolo: { x: 8, y: 28 },
  legenda: { x: 8, y: 326, passo: 96 },
  tank: [{ x: 408, y: 56, w: 84, h: 210 }, { x: 504, y: 56, w: 84, h: 210 }],
  repo: { x: 8, y: 36, w: 188, h: 238 },
  cs: { x: 404, y: 36, w: 188, h: 238 },
  cartella: { dx: 10, dy0: 74, w: 168, h: 28, passo: 34 },
  linea: { x0: 40, x1: 560, y: 340 },
};

const STILE = `
.lz-${COMPONENTE} .co-comando { margin-bottom: 10px; }
.lz-${COMPONENTE} .co-comando h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .co-fonte { margin-top: 8px; font-size: 13px; color: var(--ka-tenue); }
.lz-${COMPONENTE} .co-regola { margin-top: 10px; padding: 8px 10px; border-left: 4px solid var(--ka-agente); background: var(--ka-agente-chiaro); border-radius: 0 10px 10px 0; font-weight: 700; font-size: 14px; }
.lz-${COMPONENTE} .co-esercizio { margin-top: 10px; padding: 8px 10px; border: 2px dashed var(--ka-ok); border-radius: 10px; font-size: 14px; }
.lz-${COMPONENTE} .co-esercizio b { color: var(--ka-ok-testo); display: block; margin-bottom: 4px; }
.lz-${COMPONENTE} .co-esercizio ul { margin: 0; padding-left: 18px; }
.lz-${COMPONENTE} .co-scelta { display: grid; gap: 3px; margin: 8px 0; font-size: 14px; }
.lz-${COMPONENTE} .co-casi { display: grid; gap: 6px; margin: 6px 0; }
.lz-${COMPONENTE} .co-caso { border: 2px solid var(--ka-linea); border-radius: 10px; padding: 6px 8px; font-size: 14px; background: var(--ka-carta); }
.lz-${COMPONENTE} .co-caso.co-corrente { border-color: var(--ka-azione); }
.lz-${COMPONENTE} .co-caso.giusto { border-color: var(--ka-ok); background: var(--ka-ok-chiaro); }
.lz-${COMPONENTE} .co-caso.quasi { border-color: var(--ka-avviso); background: var(--ka-avviso-chiaro); }
.lz-${COMPONENTE} .co-caso.sbagliato, .lz-${COMPONENTE} .co-caso.vuoto { border-color: var(--ka-neutro); background: var(--ka-neutro-chiaro); }
.lz-${COMPONENTE} .co-caso .co-verdetto { margin-top: 4px; }
.lz-${COMPONENTE} .co-legenda { margin-top: 10px; font-size: 14px; }
.lz-${COMPONENTE} .co-legenda h4 { margin: 0 0 4px; font-size: 13px; }
.lz-${COMPONENTE} .co-voce { margin: 3px 0; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** Testo con il numero: con n = 1 usa la variante singolare «<chiave>_1» se c'e' (carta §8). */
export function plurale(T, chiave, n, valori = {}) {
  const k = n === 1 && T[`${chiave}_1`] ? `${chiave}_1` : chiave;
  return riempi(T[k], { n, ...valori });
}
const tondo = (x) => Math.round(x * 10) / 10;
/** Moltiplicatore della macchina (dallo scenario): un'ora su quella macchina vale molt ore-core. */
export function moltiplicatore(sc, core) {
  const m = sc.piano_gratuito.macchine.find((x) => x.core === Number(core));
  if (!m) throw new Error(`macchina sconosciuta: ${core}`);
  return m.molt;
}
/** I giorni di lavoro del mese: giorni_lavoro sparsi in modo regolare sui feriali (ipotesi del modello). */
export function giorniLavoro(sc) {
  const M = sc.modello;
  const feriali = [];
  for (let d = 1; d <= M.giorni_mese; d++) if (!M.riposo.includes((d - 1) % M.giorni_settimana)) feriali.push(d);
  if (M.giorni_lavoro > feriali.length) throw new Error("modello: piu' giorni di lavoro che feriali");
  const scelti = [];
  for (let k = 0; k < M.giorni_lavoro; k++) scelti.push(feriali[Math.floor((k * feriali.length) / M.giorni_lavoro)]);
  return scelti;
}
/**
 * Il mese: per ogni giorno tipo (riposo, lavoro, stop, fermo, paghi), ore-core attive e a vuoto, livelli dei due
 * serbatoi a fine giorno; giorno e causa della fine della quota; totali; esito con classe (ok, avviso, errore).
 */
export function mese(sc, s) {
  const P = sc.piano_gratuito;
  const M = sc.modello;
  const molt = moltiplicatore(sc, s.core);
  const lavoro = new Set(giorniLavoro(sc));
  const vuotoOre = s.a_mano ? 0 : (M.pause_al_giorno * Number(s.inattivita)) / 60;
  const gbTot = (1 + Number(s.tenuti)) * Number(s.gb);
  const gbGiorno = gbTot / M.giorni_mese;
  let oc = 0, gbUsati = 0, fine = null, causa = null;
  let ocRichiesti = 0, vuotoRichiesto = 0;
  const giorni = [];
  for (let d = 1; d <= M.giorni_mese; d++) {
    gbUsati += gbGiorno;
    if (fine === null && gbUsati > P.gb_mese + 1e-9) {
      // lo spazio finisce oggi: STOP sul giorno (anche di riposo), da qui in poi niente codespace
      fine = d; causa = "spazio";
      if (lavoro.has(d)) { ocRichiesti += M.ore_giorno * molt + vuotoOre * molt; vuotoRichiesto += vuotoOre * molt; }
      giorni.push({ d, tipo: "stop", attive: 0, vuoto: 0, ore: tondo(Math.max(0, P.ore_core - oc)), gb: 0 });
      continue;
    }
    if (!lavoro.has(d)) { giorni.push({ d, tipo: "riposo", attive: 0, vuoto: 0, ore: tondo(Math.max(0, P.ore_core - oc)), gb: tondo(Math.max(0, P.gb_mese - gbUsati)) }); continue; }
    const attive = M.ore_giorno * molt, vuoto = vuotoOre * molt;
    ocRichiesti += attive + vuoto;
    vuotoRichiesto += vuoto;
    let tipo = "lavoro";
    if (fine !== null) tipo = s.limite === "zero" ? "fermo" : "paghi";
    else if (oc + attive + vuoto > P.ore_core + 1e-9) { fine = d; causa = "ore"; tipo = "stop"; oc = P.ore_core; }
    else oc += attive + vuoto;
    giorni.push({ d, tipo, attive: tondo(attive), vuoto: tondo(vuoto), ore: tondo(Math.max(0, P.ore_core - oc)), gb: tondo(Math.max(0, P.gb_mese - gbUsati)) });
  }
  const dopo = giorni.filter((g) => g.tipo === "fermo" || g.tipo === "paghi").length;
  const pieno = ocRichiesti / P.ore_core;
  const classe = fine !== null ? "errore" : pieno > M.soglia_avviso || gbTot / P.gb_mese > M.soglia_avviso || vuotoRichiesto > 0 ? "avviso" : "ok";
  return { giorni, fine, causa, dopo, classe, totale: tondo(ocRichiesti), vuoto: tondo(vuotoRichiesto), gb: tondo(gbTot), molt };
}
/** Il testo dell'esito del mese (finestra ④), coerente con mese(). */
export function esitoMese(sc, s) {
  const P = sc.piano_gratuito;
  const T = sc.testi;
  const m = mese(sc, s);
  const v = { core: s.core, totale: m.totale, quota: P.ore_core, vuoto: m.vuoto, giorno: m.fine, gb: m.gb, quota_gb: P.gb_mese };
  const righe = [];
  if (m.causa === "ore") righe.push(riempi(T.esito_finisce_ore, v)); else righe.push(riempi(T.esito_basta, v));
  righe.push(m.causa === "spazio" ? riempi(T.esito_finisce_spazio, v) : riempi(T.esito_spazio_ok, v));
  if (m.dopo) righe.push(plurale(T, s.limite === "zero" ? "esito_dopo_fermo" : "esito_dopo_paghi", m.dopo));
  return { righe, classe: m.classe };
}
/** Il trasloco: il codespace esiste ancora? il lavoro e' salvo? */
export function trasloco(sc, s) {
  const cons = sc.piano_gratuito.conservazione_giorni;
  const cancellato = Number(s.assenza) >= cons;
  const T = sc.testi;
  let tipo, testo;
  if (s.push) { tipo = "ok"; testo = cancellato ? riempi(T.esito_trasloco_cancellato_salvo, { conservazione: cons }) : riempi(T.esito_trasloco_salvo, { assenza: s.assenza }); }
  else if (cancellato) { tipo = "errore"; testo = riempi(T.esito_trasloco_perso, { conservazione: cons }); }
  else { tipo = "avviso"; testo = riempi(T.esito_trasloco_rischio, { assenza: s.assenza }); }
  return { cancellato, salvo: !!s.push, tipo, testo };
}
/** Riscontro del «Decidi tu». */
export function verifica(sc, s) {
  const T = sc.testi;
  const nome = (id) => sc.azioni.find((a) => a.id === id).nome;
  const righe = sc.casi.map((c, i) => {
    const scelta = s.scelte[c.id] || "";
    const esito = !scelta ? "vuoto" : scelta === c.migliore ? "giusto" : c.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: c.id, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: nome(c.migliore), spiega: c.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  const totali = righe.length;
  return { righe, giuste, totali, sintesi: giuste === totali ? T.ver_tutto_giusto : plurale(T, "ver_punteggio", giuste, { giuste, totali }) };
}
export function indiciRisposte(sc) { return sc.casi.map((c) => sc.azioni.findIndex((a) => a.id === c.migliore)); }

// ------------------------------------------------------------------ geometria (pura)

export function riquadroCella(d, sc) {
  const k = d - 1;
  const col = k % sc.modello.giorni_settimana, riga = Math.floor(k / sc.modello.giorni_settimana);
  return { x: G.cal.x + col * (G.cal.w + G.cal.gx), y: G.cal.y + riga * (G.cal.h + G.cal.gy), w: G.cal.w, h: G.cal.h };
}
export function riquadroCartella(lato, k) {
  const b = lato === "repo" ? G.repo : G.cs;
  return { x: b.x + G.cartella.dx, y: b.y + G.cartella.dy0 + k * G.cartella.passo, w: G.cartella.w, h: G.cartella.h };
}
/** Tracciato della goccia: dal fondo del serbatoio delle ore-core alla cella del giorno. */
export function tracciatoGoccia(d, sc) {
  const t = G.tank[0];
  const a = { x: t.x + t.w / 2, y: t.y + t.h + 6 };
  const c = riquadroCella(d, sc);
  const b = { x: c.x + c.w / 2, y: c.y + c.h / 2 };
  return [{ cubica: [a, { x: a.x, y: a.y + 40 }, { x: b.x + 60, y: b.y }, b] }];
}
export function xGiorno(giorno, sc) {
  const max = 2 * sc.piano_gratuito.conservazione_giorni;
  return G.linea.x0 + (Math.min(giorno, max) / max) * (G.linea.x1 - G.linea.x0);
}
/** Etichette fisse e variabili della scena (vista, testi dinamici possibili), per il disegno e per le prove. */
export function geometriaEtichette(sc, kit, s) {
  const E = sc.etichette;
  const T = sc.testi;
  const out = [];
  const tutto = { x0: 0, x1: VB.w, y0: 0, y1: VB.h };
  if (s.vista !== "trasloco") {
    const titoli = s.vista === "decidi" ? sc.casi.map((_, i) => riempi(T.situazione, { n: i + 1, totale: sc.casi.length })) : [E.calendario];
    titoli.forEach((tt, i) => out.push({ id: `titolo_${i}`, x: G.titolo.x, y: G.titolo.y, anchor: "start", testo: tt, px: PX.testo, grassetto: true, riquadro: { ...tutto, x1: G.tank[0].x - 8 }, alternativa: "titolo" }));
    for (let d = 1; d <= sc.modello.giorni_mese; d++) {
      const c = riquadroCella(d, sc);
      const riq = { x0: c.x, x1: c.x + c.w - 8, y0: c.y, y1: c.y + c.h };
      out.push({ id: `num_${d}`, x: c.x + 6, y: c.y + 18, anchor: "start", testo: String(d), px: PX.testo, riquadro: riq });
      for (const k of ["cella_fermo", "cella_paghi"]) out.push({ id: `${k}_${d}`, x: c.x + 6, y: c.y + 38, anchor: "start", testo: E[k], px: PX.testo, grassetto: true, riquadro: { ...riq, x1: c.x + c.w }, alternativa: `cella_${d}` });
      out.push({ id: `val_${d}`, x: c.x + 6, y: c.y + 38, anchor: "start", testo: "64", px: PX.testo, grassetto: true, riquadro: riq, alternativa: `cella_${d}` });
    }
    ["legenda_lavoro", "legenda_vuoto", "legenda_fermo", "legenda_paghi"].forEach((k, i) => out.push({ id: k, x: G.legenda.x + i * G.legenda.passo + 20, y: G.legenda.y + 5, anchor: "start", testo: E[k], px: PX.testo, riquadro: { x0: G.legenda.x + i * G.legenda.passo, x1: G.legenda.x + (i + 1) * G.legenda.passo, y0: G.legenda.y - 14, y1: G.legenda.y + 14 } }));
    [["serbatoio_ore", 0], ["serbatoio_gb", 1]].forEach(([k, i]) => {
      const t = G.tank[i];
      const riq = { x0: t.x - 4, x1: t.x + t.w + 4, y0: t.y - 24, y1: t.y + t.h + 80 };
      out.push({ id: k, x: t.x + t.w / 2, y: t.y - 10, anchor: "middle", testo: E[k], px: PX.testo, grassetto: true, riquadro: riq });
      out.push({ id: `restano_${i}`, x: t.x + t.w / 2, y: t.y + t.h + 20, anchor: "middle", testo: T.restano, px: PX.testo, riquadro: riq });
      out.push({ id: `numero_${i}`, x: t.x + t.w / 2, y: t.y + t.h + 48, anchor: "middle", testo: String(i === 0 ? sc.piano_gratuito.ore_core : sc.piano_gratuito.gb_mese), px: PX.numero, grassetto: true, riquadro: riq });
      out.push({ id: `su_${i}`, x: t.x + t.w / 2, y: t.y + t.h + 68, anchor: "middle", testo: riempi(T.su_quota, { quota: i === 0 ? sc.piano_gratuito.ore_core : sc.piano_gratuito.gb_mese }), px: PX.testo, riquadro: riq });
    });
  } else {
    for (const [lato, b, titolo] of [["repo", G.repo, E.repo], ["cs", G.cs, E.codespace]]) {
      const riq = { x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h };
      out.push({ id: `titolo_${lato}`, x: b.x + 10, y: b.y + 22, anchor: "start", testo: titolo, px: PX.nome, grassetto: true, riquadro: riq });
      if (lato === "repo") out.push({ id: "cartella_repo", x: b.x + 10, y: b.y + 44, anchor: "start", testo: E.cartella_repo, px: PX.testo, mono: true, riquadro: riq });
      if (lato === "cs") {
        out.push({ id: "percorso", x: b.x + 10, y: b.y + 44, anchor: "start", testo: E.percorso, px: PX.testo, mono: true, riquadro: riq, alternativa: "cs_sotto" });
        out.push({ id: "cancellato", x: b.x + 10, y: b.y + 44, anchor: "start", testo: E.cancellato, px: PX.testo, grassetto: true, riquadro: riq, alternativa: "cs_sotto" });
      }
      sc.unita.forEach((u, k) => {
        const c = riquadroCartella(lato, k);
        const rc = { x0: c.x, x1: c.x + c.w, y0: c.y, y1: c.y + c.h };
        out.push({ id: `cart_${lato}_${u.id}`, x: c.x + 8, y: c.y + 19, anchor: "start", testo: u.id, px: PX.testo, mono: true, riquadro: { ...rc, x1: c.x + 44 } });
        if (u.id === "o2") for (const k2 of ["modificato", "salvato", "perso"]) out.push({ id: `${k2}_${lato}`, x: c.x + c.w - 8, y: c.y + 19, anchor: "end", testo: E[k2], px: PX.testo, grassetto: true, riquadro: { ...rc, x0: c.x + 48 }, alternativa: `stato_${lato}` });
      });
    }
    out.push({ id: "clone", x: 300, y: 100, anchor: "middle", testo: E.clone, px: PX.testo, grassetto: true, riquadro: { x0: G.repo.x + G.repo.w, x1: G.cs.x, y0: 80, y1: 110 } });
    out.push({ id: "push", x: 300, y: 214, anchor: "middle", testo: E.push, px: PX.testo, grassetto: true, riquadro: { x0: G.repo.x + G.repo.w, x1: G.cs.x, y0: 194, y1: 224 } });
    out.push({ id: "assenza_titolo", x: G.linea.x0, y: 300, anchor: "start", testo: E.giorni_assenza, px: PX.testo, grassetto: true, riquadro: tutto });
    const cons = sc.piano_gratuito.conservazione_giorni;
    out.push({ id: "conservazione", x: xGiorno(cons, sc), y: 384, anchor: "middle", testo: riempi(T.conservazione, { n: cons }), px: PX.testo, grassetto: true, riquadro: tutto });
  }
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto, mono: e.mono });
  const x0 = e.anchor === "end" ? e.x - w : e.anchor === "middle" ? e.x - w / 2 : e.x;
  return { x0, x1: x0 + w, y0: e.y - e.px * 0.8, y1: e.y + e.px * 0.25 };
}
export function limiti() { return { cella: { max: G.cal.w - 14 }, numero: { max: G.tank[0].w + 8 }, cursore: { max: 120 } }; }
export const VIEWBOX = VB;

// ------------------------------------------------------------------ componente visivo

export function monta(radice, lez, contesto) {
  const kit = contesto && contesto.kit;
  if (!kit || typeof kit.regia !== "function") throw new Error(`${COMPONENTE}: contesto.kit mancante (la shell deve passare il kit delle animazioni)`);
  if (!contesto.lingua) throw new Error("contesto.lingua mancante");
  const sc = lez.scenario;
  const E = sc.etichette;
  const T = sc.testi;
  const P = sc.piano_gratuito;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const RUOLO_CLASSE = { ok: "ok", avviso: "avviso", errore: "male" };

  const s = { vista: "mese", comandi: [], ...sc.riferimento, scelte: {}, verificato: false };
  let ultimoEsito = null;
  let casoCorrente = -1;

  // ------------------------------------------------ comandi (finestra ③): solo quelli del passo
  const comandi = h("aside", { class: "pannello" });
  const zone = {};
  const bottoni = {};
  for (const c of sc.comandi) {
    if (c.tipo === "azione") {
      zone[c.id] = h("div", { class: "co-comando", "data-comando": c.id }, h("button", { class: "btn", style: { width: "100%", "justify-content": "center" }, onclick: () => rifai() }, c.etichetta));
      continue;
    }
    const lunghi = c.valori.some((v) => v.testo.length > 12);
    bottoni[c.id] = c.valori.map((v) => h("button", { "data-v": String(v.v), onclick: () => cambia({ [c.campo]: v.v }) }, v.testo));
    zone[c.id] = h("div", { class: "co-comando", "data-comando": c.id }, h("h4", {}, c.etichetta), h("div", { class: `segmentato${lunghi ? " verticale" : ""}`, role: "group", "aria-label": c.etichetta }, ...bottoni[c.id]));
  }
  const tendine = {};
  const zonaDecidi = h("div", {});
  sc.casi.forEach((c, i) => {
    const sel = h("select", { class: "scelta", "aria-label": riempi(T.scegli_per, { n: i + 1 }), onchange: (e) => scegli(c.id, e.target.value) },
      h("option", { value: "" }, E.scegli), ...sc.azioni.map((a) => h("option", { value: a.id }, a.nome)));
    tendine[c.id] = sel;
    zonaDecidi.append(h("label", { class: "co-scelta" }, h("span", {}, riempi(T.situazione_breve, { n: i + 1 })), sel));
  });
  const btnControlla = h("button", { class: "btn btn-primario", style: { "margin-top": "8px", width: "100%", "justify-content": "center" }, onclick: () => controlla() }, E.controlla);
  zonaDecidi.append(btnControlla);
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(zone), zonaDecidi);

  // ------------------------------------------------ scena (finestra ②)
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: VB, etichetta: E.descrizione_scena });
  const cam = S.camera;
  scena.append(S.svg);
  const gMese = s_("g", {});
  const gTrasloco = s_("g", {});
  const note = s_("g", {});
  cam.append(gMese, gTrasloco, note);
  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // -- vista mese: titolo, calendario, legenda, due serbatoi
  const titolo = tx({ x: G.titolo.x, y: G.titolo.y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.calendario);
  gMese.append(titolo);
  const celle = {};
  for (let d = 1; d <= sc.modello.giorni_mese; d++) {
    const c = riquadroCella(d, sc);
    const g = s_("g", { "data-giorno": String(d) });
    const fondo = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 7, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
    const striscia = s_("rect", { x: c.x + c.w - 8, y: c.y + c.h - 2, width: 6, height: 0, rx: 2, fill: C("avviso") });
    const num = tx({ x: c.x + 6, y: c.y + 18, "font-size": PX.testo, fill: C("tenue") }, String(d));
    const val = tx({ x: c.x + 6, y: c.y + 38, "font-size": PX.testo, "font-weight": 800, fill: C("dato", "testo") }, " ");
    const stop = s_("g", { opacity: 0 }, s_("path", { d: ottagono(c.x + c.w - 13, c.y + 13, 10), fill: C("errore", "testo") }), s_("rect", { x: c.x + c.w - 19, y: c.y + 11, width: 12, height: 4, fill: C("carta") }));
    g.append(fondo, striscia, num, val, stop);
    gMese.append(g);
    celle[d] = { g, fondo, striscia, num, val, stop, c };
  }
  const coloriLegenda = [["dato", "chiaro", "dato"], ["avviso", "tinta", "avviso"], ["neutro", "chiaro", "neutro"], ["errore", "chiaro", "errore"]];
  ["legenda_lavoro", "legenda_vuoto", "legenda_fermo", "legenda_paghi"].forEach((k, i) => {
    const x = G.legenda.x + i * G.legenda.passo;
    gMese.append(s_("rect", { x, y: G.legenda.y - 7, width: 14, height: 14, rx: 3, fill: C(coloriLegenda[i][0], coloriLegenda[i][1]), stroke: C(coloriLegenda[i][2]), "stroke-width": 1.5 }),
      tx({ x: x + 20, y: G.legenda.y + 5, "font-size": PX.testo, fill: C("tenue") }, E[k]));
  });
  const serbatoi = [0, 1].map((i) => {
    const t = G.tank[i];
    const ruolo = i === 0 ? "dato" : "identita_3";
    const g = s_("g", {});
    const vasca = s_("rect", { x: t.x, y: t.y, width: t.w, height: t.h, rx: 10, fill: C("carta"), stroke: C(ruolo), "stroke-width": 2.5 });
    const liquido = s_("rect", { x: t.x + 4, y: t.y + 4, width: t.w - 8, height: t.h - 8, rx: 7, fill: C(ruolo, "chiaro"), stroke: C(ruolo), "stroke-width": 1 });
    const geo = geometriaEtichette(sc, kit, { vista: "mese" });
    const e = (id) => geo.find((x) => x.id === id);
    const numero = tx({ x: t.x + t.w / 2, y: e(`numero_${i}`).y, "text-anchor": "middle", "font-size": PX.numero, "font-weight": 800, fill: C(ruolo, "testo") }, " ");
    g.append(vasca, liquido, tx({ x: t.x + t.w / 2, y: e(i === 0 ? "serbatoio_ore" : "serbatoio_gb").y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(ruolo, "testo") }, e(i === 0 ? "serbatoio_ore" : "serbatoio_gb").testo),
      tx({ x: t.x + t.w / 2, y: e(`restano_${i}`).y, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, T.restano), numero,
      tx({ x: t.x + t.w / 2, y: e(`su_${i}`).y, "text-anchor": "middle", "font-size": PX.testo, fill: C("tenue") }, e(`su_${i}`).testo));
    gMese.append(g);
    return { g, vasca, liquido, numero, t, ruolo, quota: i === 0 ? P.ore_core : P.gb_mese, mostrato: null };
  });
  const goccia = s_("circle", { r: 6, fill: C("dato"), stroke: C("carta"), "stroke-width": 2, opacity: 0 });
  R.posiziona(goccia, { x: G.tank[0].x + G.tank[0].w / 2, y: G.tank[0].y + G.tank[0].h });
  gMese.append(goccia);

  // -- vista trasloco: repo, codespace, cartelle, frecce, linea dei giorni
  const geoT = geometriaEtichette(sc, kit, { vista: "trasloco" });
  const eT = (id) => geoT.find((x) => x.id === id);
  const lati = {};
  for (const [lato, b, ruolo] of [["repo", G.repo, "inchiostro"], ["cs", G.cs, "agente"]]) {
    const g = s_("g", {});
    const box = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 14, fill: C("carta"), stroke: C(ruolo === "inchiostro" ? "tenue" : "agente"), "stroke-width": 2.5 });
    const et = eT(`titolo_${lato}`);
    g.append(box, tx({ x: et.x, y: et.y, "font-size": et.px, "font-weight": 800, fill: C(ruolo === "inchiostro" ? "inchiostro" : "agente", "testo") }, et.testo));
    const sotto = lato === "cs" ? tx({ class: "ka-mono", x: eT("percorso").x, y: eT("percorso").y, "font-size": PX.testo, fill: C("tenue") }, E.percorso)
      : tx({ class: "ka-mono", x: eT("cartella_repo").x, y: eT("cartella_repo").y, "font-size": PX.testo, fill: C("tenue") }, E.cartella_repo);
    g.append(sotto);
    const cartelle = sc.unita.map((u, k) => {
      const c = riquadroCartella(lato, k);
      const cg = s_("g", {});
      const fondo = s_("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 6, fill: C("fondo"), stroke: C("linea"), "stroke-width": 1.5 });
      cg.append(fondo, tx({ class: "ka-mono", x: c.x + 8, y: c.y + 19, "font-size": PX.testo, "font-weight": 700, fill: C("inchiostro") }, u.id));
      const stato = tx({ x: c.x + c.w - 8, y: c.y + 19, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C("azione", "testo") }, " ");
      cg.append(stato);
      g.append(cg);
      return { g: cg, fondo, stato, c, u };
    });
    gTrasloco.append(g);
    lati[lato] = { g, box, sotto, cartelle };
  }
  const freccia = (y, ruolo, verso) => s_("path", { d: verso > 0 ? `M${G.repo.x + G.repo.w + 8},${y} H${G.cs.x - 14} l-8,-6 m8,6 l-8,6` : `M${G.cs.x - 8},${y} H${G.repo.x + G.repo.w + 14} l8,-6 m-8,6 l8,6`, fill: "none", stroke: C(ruolo), "stroke-width": 3, "stroke-linecap": "round" });
  const frClone = freccia(120, "linea", 1);
  const frPush = freccia(234, "linea", -1);
  gTrasloco.append(frClone, frPush,
    tx({ x: 300, y: eT("clone").y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.clone),
    tx({ x: 300, y: eT("push").y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.push));
  const cons = P.conservazione_giorni;
  const linea = s_("path", { d: `M${G.linea.x0},${G.linea.y} H${G.linea.x1}`, stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round", fill: "none" });
  const tacca = s_("path", { d: `M${xGiorno(cons, sc)},${G.linea.y - 16} V${G.linea.y + 22}`, stroke: C("errore", "testo"), "stroke-width": 3, "stroke-dasharray": "4 3", fill: "none" });
  const cursore = s_("g", {}, s_("circle", { r: 9, fill: C("azione"), stroke: C("carta"), "stroke-width": 2 }));
  const giorniTesto = tx({ x: G.linea.x1, y: 300, "text-anchor": "end", "font-size": PX.nome, "font-weight": 800, fill: C("azione", "testo") }, " ");
  R.posiziona(cursore, { x: G.linea.x0, y: G.linea.y });
  gTrasloco.append(tx({ x: eT("assenza_titolo").x, y: eT("assenza_titolo").y, "font-size": PX.testo, "font-weight": 800, fill: C("tenue") }, E.giorni_assenza), giorniTesto, linea, tacca,
    tx({ x: eT("conservazione").x, y: eT("conservazione").y, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo") }, eT("conservazione").testo), cursore);
  const pacchetto = s_("g", { opacity: 0 }, s_("rect", { x: -12, y: -9, width: 24, height: 18, rx: 4, fill: C("ok"), stroke: C("carta"), "stroke-width": 2 }));
  R.posiziona(pacchetto, { x: G.cs.x, y: 234 });
  gTrasloco.append(pacchetto);

  function ottagono(cx, cy, r) {
    const p = [];
    for (let k = 0; k < 8; k++) { const a = ((22.5 + k * 45) * Math.PI) / 180; p.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`); }
    return `M${p.join(" L")} Z`;
  }

  // ------------------------------------------------ disegno dello stato (senza movimento)
  const RUOLI_CELLA = { riposo: ["fondo", "linea"], lavoro: ["dato", "dato"], stop: ["errore", "errore"], fermo: ["neutro", "neutro"], paghi: ["errore", "errore"] };
  function disegnaCella(g) {
    const c = celle[g.d];
    const [r, bordo] = RUOLI_CELLA[g.tipo];
    c.fondo.style.setProperty("fill", g.tipo === "riposo" ? C("fondo") : C(r, "chiaro"));
    c.fondo.style.setProperty("stroke", g.tipo === "riposo" ? C("linea") : C(bordo));
    c.fondo.style.setProperty("stroke-dasharray", g.tipo === "fermo" ? "5 4" : "none");
    c.val.textContent = g.tipo === "fermo" ? E.cella_fermo : g.tipo === "paghi" ? E.cella_paghi : g.tipo === "riposo" || g.attive + g.vuoto === 0 ? " " : String(tondo(g.attive + g.vuoto));
    c.val.setAttribute("fill", C(g.tipo === "fermo" ? "neutro" : g.tipo === "paghi" || g.tipo === "stop" ? "errore" : "dato", "testo"));
    const quota = g.attive + g.vuoto > 0 ? g.vuoto / (g.attive + g.vuoto) : 0;
    const hS = Math.round((c.c.h - 6) * quota);
    c.striscia.setAttribute("height", String(g.tipo === "lavoro" || g.tipo === "stop" ? hS : 0));
    c.striscia.setAttribute("y", String(c.c.y + c.c.h - 3 - hS));
    c.stop.setAttribute("opacity", g.tipo === "stop" ? "1" : "0");
  }
  function cellaVuota(d) {
    const c = celle[d];
    c.fondo.style.setProperty("fill", C("carta")); c.fondo.style.setProperty("stroke", C("linea")); c.fondo.style.setProperty("stroke-dasharray", "none");
    c.val.textContent = " "; c.striscia.setAttribute("height", "0"); c.stop.setAttribute("opacity", "0");
  }
  function livello(sb, valore) {
    const t = sb.t;
    const pieno = t.h - 8;
    const hL = Math.max(0, Math.round((pieno * valore) / sb.quota));
    return { y: t.y + 4 + (pieno - hL), height: hL };
  }
  function disegnaSerbatoio(sb, valore) {
    const l = livello(sb, valore);
    sb.liquido.setAttribute("y", String(l.y)); sb.liquido.setAttribute("height", String(l.height));
    sb.liquido.style.removeProperty("y"); sb.liquido.style.removeProperty("height");
    sb.numero.textContent = String(Math.round(valore));
    sb.numero.setAttribute("fill", C(valore <= 0 ? "errore" : sb.ruolo, "testo"));
    sb.mostrato = valore;
  }
  function disegnaTrasloco(finale) {
    const t = trasloco(sc, s);
    const cancellato = finale && t.cancellato;
    lati.cs.box.style.setProperty("stroke", cancellato ? C("neutro") : C("agente"));
    lati.cs.box.style.setProperty("stroke-dasharray", cancellato ? "7 5" : "none");
    lati.cs.g.style.setProperty("opacity", cancellato ? "0.55" : "1");
    lati.cs.sotto.textContent = cancellato ? E.cancellato : E.percorso;
    lati.cs.sotto.setAttribute("class", cancellato ? "" : "ka-mono");
    lati.cs.sotto.setAttribute("fill", cancellato ? C("errore", "testo") : C("tenue"));
    const o2cs = lati.cs.cartelle.find((x) => x.u.id === "o2");
    const o2r = lati.repo.cartelle.find((x) => x.u.id === "o2");
    o2cs.stato.textContent = cancellato && !t.salvo ? E.perso : E.modificato;
    o2cs.stato.setAttribute("fill", C(cancellato && !t.salvo ? "errore" : "azione", "testo"));
    o2r.stato.textContent = finale && t.salvo ? E.salvato : " ";
    o2r.stato.setAttribute("fill", C("ok", "testo"));
    o2r.fondo.style.setProperty("stroke", finale && t.salvo ? C("ok") : C("linea"));
    frPush.style.setProperty("stroke", finale && t.salvo ? C("ok") : C("linea"));
    const giorni = finale ? Number(s.assenza) : 0;
    R.posiziona(cursore, { x: xGiorno(giorni, sc), y: G.linea.y });
    giorniTesto.textContent = plurale(T, "giorni", giorni);
  }
  function disegnaMeseFinale() {
    const m = mese(sc, s);
    for (const g of m.giorni) disegnaCella(g);
    const ultimo = m.giorni.at(-1);
    disegnaSerbatoio(serbatoi[0], ultimo.ore);
    disegnaSerbatoio(serbatoi[1], ultimo.gb);
  }
  function disegnaMeseVuoto() {
    for (let d = 1; d <= sc.modello.giorni_mese; d++) cellaVuota(d);
    disegnaSerbatoio(serbatoi[0], P.ore_core);
    disegnaSerbatoio(serbatoi[1], P.gb_mese);
  }
  function mostraVista(v) {
    gMese.setAttribute("opacity", v === "trasloco" ? "0" : "1");
    gTrasloco.setAttribute("opacity", v === "trasloco" ? "1" : "0");
    gMese.style.setProperty("display", v === "trasloco" ? "none" : "inline");
    gTrasloco.style.setProperty("display", v === "trasloco" ? "inline" : "none");
  }
  function disegnaFermo() {
    R.annulla();
    note.replaceChildren();
    goccia.setAttribute("opacity", "0");
    pacchetto.setAttribute("opacity", "0");
    const v = s.vista === "decidi" ? (casoCorrente >= 0 ? sc.casi[casoCorrente].vista : "mese") : s.vista;
    mostraVista(v);
    titolo.textContent = s.vista === "decidi" ? riempi(T.situazione, { n: Math.max(0, casoCorrente) + 1, totale: sc.casi.length }) : E.calendario;
    if (v === "mese") disegnaMeseVuoto(); else disegnaTrasloco(false);
    aggiornaComandi();
    disegnaDestra();
  }

  // ------------------------------------------------ finestra ④
  /** Legenda della scena (finestra 4): una riga per figura, testi dallo scenario (sc.legenda[vista]). Senza la voce si ferma. */
  function schedaLegenda(vista) {
    const righe = sc.legenda[vista];
    if (!Array.isArray(righe) || !righe.length) throw new Error(`legenda mancante per la vista «${vista}»`);
    return h("div", { class: "co-legenda" }, h("h4", {}, E.titolo_legenda), ...righe.map((r) => h("div", { class: "co-voce" }, h("b", {}, `${r.segno}: `), r.significa)));
  }
  function disegnaDestra() {
    const figli = [];
    if (s.vista === "decidi") {
      figli.push(h("h3", {}, E.titolo_decidi));
      const v = s.verificato ? verifica(sc, s) : null;
      if (v && verificati >= v.totali) figli.push(h("div", { class: `esito-scheda ${v.giuste === v.totali ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
      else if (v) figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, riempi(T.rivelate, { n: verificati, totale: v.totali }))));
      else figli.push(h("p", {}, E.consegna_decidi));
      figli.push(h("div", { class: "co-casi" }, ...sc.casi.map((c, i) => {
        const r = v && i < verificati ? v.righe[i] : null;
        return h("div", { class: `co-caso ${r ? r.esito : ""}${i === casoCorrente && !r ? " co-corrente" : ""}` }, h("b", {}, riempi(T.situazione_breve, { n: i + 1 })), " ", c.testo, r ? h("div", { class: "co-verdetto" }, r.testo) : null);
      })));
    } else {
      figli.push(h("h3", {}, E.titolo_destra));
      if (ultimoEsito) figli.push(h("div", { class: `esito-scheda ${RUOLO_CLASSE[ultimoEsito.classe]}`, "aria-live": "polite" }, h("div", {}, ...ultimoEsito.righe.map((r) => h("div", {}, r)))));
      figli.push(h("p", { class: "co-fonte" }, riempi(E.fonte, { quota: P.ore_core, quota_gb: P.gb_mese })));
    }
    figli.push(schedaLegenda(s.vista === "decidi" ? (casoCorrente >= 0 ? sc.casi[casoCorrente].vista : "mese") : s.vista), h("div", { class: "co-regola" }, E.regola),
      h("div", { class: "co-esercizio" }, h("b", {}, `${E.esercizio_titolo}: ${riempi(T.esercizio, { n: sc.esercizio.numero, titolo: sc.esercizio.titolo })}`), h("ul", {}, ...E.esercizio_punti.map((p) => h("li", {}, p)))));
    destra.replaceChildren(...figli);
  }
  let verificati = 0;
  function aggiornaComandi() {
    for (const [id, z] of Object.entries(zone)) z.classList.toggle("nascosto", s.vista === "decidi" || !s.comandi.includes(id));
    for (const c of sc.comandi) if (bottoni[c.id]) bottoni[c.id].forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(s[c.campo]))));
    zonaDecidi.classList.toggle("nascosto", s.vista !== "decidi");
    for (const [id, sel] of Object.entries(tendine)) sel.value = s.scelte[id] || "";
    btnControlla.textContent = !s.verificato || verificati === 0 ? E.controlla : verificati >= sc.casi.length ? E.rivelate_tutte : E.prossima;
  }

  // ------------------------------------------------ animazioni
  /** Il mese giorno per giorno: gocce dal serbatoio, celle che si riempiono, serbatoi che scendono contando. */
  async function animaMese(stato) {
    const m = mese(sc, stato);
    disegnaMeseVuoto();
    let ore = P.ore_core;
    for (const g of m.giorni) {
      const c = celle[g.d];
      if (g.tipo === "lavoro" || (g.tipo === "stop" && m.causa === "ore")) {
        const tr = kit.tracciato(tracciatoGoccia(g.d, sc));
        goccia.style.setProperty("fill", C(g.vuoto > 0 ? "avviso" : "dato"));
        R.posiziona(goccia, tr.inizio);
        goccia.setAttribute("opacity", "1");
        const [ok] = await Promise.all([R.viaggia(goccia, tr, { durata: D.viaggio * 0.45 }), R.contatore(serbatoi[0].numero, Math.round(ore), Math.round(g.ore), { durata: D.viaggio * 0.45 })]);
        goccia.setAttribute("opacity", "0");
        if (!ok) return false;
      } else if (!(await R.attendi(D.riga))) return false;
      disegnaCella(g);
      const l0 = livello(serbatoi[0], g.ore), l1 = livello(serbatoi[1], g.gb);
      R.trasforma(serbatoi[0].liquido, { y: `${l0.y}px`, height: `${l0.height}px` }, { durata: D.breve });
      R.trasforma(serbatoi[1].liquido, { y: `${l1.y}px`, height: `${l1.height}px` }, { durata: D.breve });
      serbatoi[0].numero.textContent = String(Math.round(g.ore));
      serbatoi[1].numero.textContent = String(Math.round(g.gb));
      ore = g.ore;
      if (g.tipo === "stop") {
        // la quota finisce: STOP sulla cella, il serbatoio vuoto trema, il flusso si ferma per un respiro
        await Promise.all([R.pulsa(c.stop, { scala: 1.4 }), R.scuoti(serbatoi[m.causa === "ore" ? 0 : 1].vasca)]);
        if (!(await R.attendi(D.pausa))) return false;
      } else if (g.tipo === "paghi" || g.tipo === "fermo") await R.pulsa(c.g, { scala: 1.06 });
    }
    disegnaMeseFinale();
    return true;
  }
  /** Il trasloco: le cartelle passano nel codespace, (push), il cursore dei giorni avanza, il codespace sparisce. */
  async function animaTrasloco(stato) {
    const t = trasloco(sc, stato);
    disegnaTrasloco(false);
    for (const c of lati.cs.cartelle) c.g.style.setProperty("opacity", "0");
    const flusso = R.nastro(frClone, { tratteggio: [10, 6] });
    frClone.style.setProperty("stroke", C("dato"));
    for (const c of lati.cs.cartelle) {
      if (!(await R.trasforma(c.g, { opacity: 1 }, { durata: D.breve * 1.5 }))) { flusso.ferma(); return false; }
    }
    flusso.ferma();
    frClone.style.setProperty("stroke", C("linea"));
    if (!(await R.pulsa(lati.cs.cartelle[1].g, { scala: 1.06 }))) return false;
    if (stato.push) {
      // il pacchetto delle modifiche viaggia dal codespace al repo lungo la freccia del push
      const tr = kit.tracciato([{ linea: [{ x: G.cs.x - 10, y: 234 }, { x: G.repo.x + G.repo.w + 12, y: 234 }] }]);
      R.posiziona(pacchetto, tr.inizio);
      pacchetto.setAttribute("opacity", "1");
      frPush.style.setProperty("stroke", C("ok"));
      if (!(await R.viaggia(pacchetto, tr))) return false;
      pacchetto.setAttribute("opacity", "0");
      const o2r = lati.repo.cartelle.find((x) => x.u.id === "o2");
      o2r.stato.textContent = E.salvato;
      o2r.fondo.style.setProperty("stroke", C("ok"));
      await R.pulsa(o2r.g, { scala: 1.06 });
    }
    // il cursore dei giorni di assenza avanza contando; alla tacca della conservazione il codespace viene cancellato
    const fine = Number(stato.assenza);
    const tappa = t.cancellato ? cons : fine;
    const tr1 = kit.tracciato([{ linea: [{ x: xGiorno(0, sc), y: G.linea.y }, { x: xGiorno(tappa, sc), y: G.linea.y }] }]);
    const dur = D.viaggio * 1.6;
    const [ok1] = await Promise.all([R.viaggia(cursore, tr1, { durata: dur }), R.contatore(giorniTesto, 0, tappa, { durata: dur, formatta: (n) => plurale(T, "giorni", n) })]);
    if (!ok1) return false;
    if (t.cancellato) {
      await Promise.all([R.trasforma(lati.cs.g, { opacity: 0.55 }, { durata: D.lunga }), R.scuoti(lati.cs.box)]);
      disegnaTrasloco(true);
      if (!t.salvo) await R.scuoti(lati.cs.cartelle[1].g, { ampiezza: 8 });
      if (fine > tappa) {
        const tr2 = kit.tracciato([{ linea: [{ x: xGiorno(tappa, sc), y: G.linea.y }, { x: xGiorno(fine, sc), y: G.linea.y }] }]);
        const [ok2] = await Promise.all([R.viaggia(cursore, tr2, { durata: D.viaggio * 0.6 }), R.contatore(giorniTesto, tappa, fine, { durata: D.viaggio * 0.6, formatta: (n) => plurale(T, "giorni", n) })]);
        if (!ok2) return false;
      }
    }
    disegnaTrasloco(true);
    return true;
  }
  async function rifai() {
    if (s.vista === "decidi") return controlla();
    disegnaFermo();
    ultimoEsito = null;
    disegnaDestra();
    if (s.vista === "mese") {
      if (!(await animaMese(s))) return false;
      ultimoEsito = esitoMese(sc, s);
    } else {
      if (!(await animaTrasloco(s))) return false;
      const t = trasloco(sc, s);
      ultimoEsito = { righe: [t.testo], classe: t.tipo };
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
    const base = { ...sc.riferimento, vista: c.vista };
    disegnaFermo();
    // prima: la situazione cosi' com'e' (disegnata ferma), poi il mese rifatto con la mossa giusta
    const prima = { ...base, ...c.prima };
    const dopo = { ...base, ...c.dopo };
    const scelte = s.scelte;
    let ok;
    if (c.vista === "mese") {
      Object.assign(s, prima); disegnaMeseFinale(); Object.assign(s, { vista: "decidi" });
      ok = (await R.attendi(D.pausa * 2)) && (await animaMese(dopo));
    } else ok = await animaTrasloco(dopo);
    Object.assign(s, { ...sc.riferimento, vista: "decidi", scelte, verificato: true });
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
    await rifai();
  }
  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!VISTE.includes(nuovo.vista)) throw new Error(`stato_animazione: vista sconosciuta «${nuovo.vista}»`);
    if (!Array.isArray(nuovo.comandi)) throw new Error("stato_animazione: comandi deve essere un elenco");
    for (const id of nuovo.comandi) if (!sc.comandi.some((c) => c.id === id)) throw new Error(`stato_animazione: comando sconosciuto «${id}»`);
    for (const c of sc.comandi.filter((x) => x.campo)) if (!c.valori.some((v) => v.v === nuovo[c.campo])) throw new Error(`stato_animazione: ${c.campo}=${nuovo[c.campo]} non previsto`);
    for (const [id, r] of Object.entries(nuovo.scelte || {})) {
      if (!sc.casi.some((c) => c.id === id)) throw new Error(`stato_animazione: caso sconosciuto «${id}»`);
      if (!sc.azioni.some((a) => a.id === r)) throw new Error(`stato_animazione: risposta sconosciuta «${r}»`);
    }
    R.annulla();
    Object.assign(s, nuovo, { scelte: { ...(nuovo.scelte || {}) } });
    ultimoEsito = null;
    casoCorrente = -1;
    verificati = s.verificato ? sc.casi.length : 0;
    disegnaFermo();
    if (s.vista !== "decidi") rifai();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { rivelati: () => verificati, stato: s, mese: () => mese(sc, s), verifica: () => verifica(sc, s), regia: R, rifai, controlla },
  };
}
