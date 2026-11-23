// Lezione interattiva "Dati, isolamento e protezione" (P8.4), con il kit delle animazioni
// (contesto.kit, carta di stile docs/CARTA_STILE_ANIMAZIONI.md). Un esempio: l'agenzia che serve Alfa e Beta,
// concorrenti, con lo stesso agente CRM. Quattro viste:
//  - i caveau: l'agente di Alfa lancia un raggio (la richiesta) nel database; la parete fra i caveau sta nei dati o
//    solo nell'interfaccia; il raggio scritto male rimbalza sulla parete oppure la attraversa, e i lead di Beta volano
//    nei risultati di Alfa;
//  - l'agente: la chiave del servizio email vola dal servizio dei segreti alle istruzioni (e da lì nei log); arriva un
//    inganno e i permessi in più si accendono come danni possibili;
//  - i dati: nome, telefono ed email passano dal filtro verso il log e diventano segnaposto; la sessione scorre sulla
//    linea dei giorni fino alla cancellazione; un'email ostile spinge un'immagine con i dati verso il sito attaccante,
//    il controllo dell'output la ferma; una freccia mostra dove vengono elaborati i dati, dentro o fuori dal perimetro;
//  - «Decidi tu»: cinque situazioni, ognuna manda un gettone nella casella scelta.
// Testi e numeri dallo scenario.

const COMPONENTE = "caveau_dati";
const PASSI = ["isolamento", "accessi", "mascheramento", "uscita_dove", "decidi_sicuro", "riassunto"];
const VISTA = { isolamento: "caveau", accessi: "agente", mascheramento: "dati", uscita_dove: "dati", decidi_sicuro: "decidi", riassunto: "caveau" };
const PX = { titolo: 15, testo: 14 };
const CATEGORIE = ["ok", "isolamento", "dati_personali", "segreti", "permessi", "luogo"];

const STILE = `
.lz-${COMPONENTE} .cv-gruppo { display: grid; gap: 8px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .cv-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .cv-gruppo label.cv-scelta { display: grid; gap: 4px; font-size: 14px; font-weight: 600; }
.lz-${COMPONENTE} .cv-gruppo select { font: inherit; font-size: 14px; padding: 4px 6px; border-radius: 8px; max-width: 100%; }
.lz-${COMPONENTE} .cv-gruppo input[type=range] { width: 100%; }
.lz-${COMPONENTE} .cv-elenco { display: grid; gap: 4px; margin: 6px 0; }
.lz-${COMPONENTE} .cv-elenco div { font-size: 14px; padding: 4px 8px; border-radius: 8px; background: var(--ka-fondo); }
.lz-${COMPONENTE} .cv-elenco .ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .cv-elenco .errore { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .cv-elenco .avviso { background: var(--ka-avviso-chiaro); color: var(--ka-avviso-testo); }
.lz-${COMPONENTE} .cv-nota { font-size: 13px; color: var(--ka-tenue); }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
/** La richiesta dell'agente di Alfa contro i caveau. */
export function esitoRichiesta(sc, s) {
  const T = sc.testi, beta = sc.clienti[1].lead.length;
  if (s.richiesta === "giusta") return { esito: "giusta", lead_beta: 0, ruolo: "ok", breve: T.breve_giusta, lungo: s.isolamento === "dati" ? T.esito_giusta_dati : T.esito_giusta };
  if (s.isolamento === "dati") return { esito: "rimbalza", lead_beta: 0, ruolo: "ok", breve: T.breve_rimbalza, lungo: T.esito_rimbalza };
  return { esito: "passa", lead_beta: beta, ruolo: "errore", breve: riempi(T.breve_passa, { n: beta }), lungo: riempi(T.esito_passa, { n: beta }) };
}
/** Chiave e permessi: dove si legge la chiave, quali azioni gravi può fare l'agente ingannato. */
export function esitoAccessi(sc, s) {
  const T = sc.testi;
  const gravi = sc.permessi.tutti.slice(sc.permessi.minimi.length);
  const azioni = s.permessi === "tutti" ? gravi : [];
  const esposta = s.segreto === "istruzioni" ? sc.esposizioni_chiave : [];
  const n = azioni.length;
  let breve = riempi(n === 0 ? T.breve_danno_0 : n === 1 ? T.breve_danno_1 : T.breve_danno, { n });
  if (esposta.length) breve = `${breve} ${riempi(T.breve_chiave, { n: esposta.length })}`;
  const lungo = [esposta.length ? riempi(T.chiave_esposta, { dove: esposta.join(", ") }) : T.chiave_sicura, n ? riempi(T.danno, { azioni: azioni.join(", ") }) : ""].filter(Boolean).join(" ");
  return { azioni, esposta, ruolo: n || esposta.length ? "errore" : "ok", breve, lungo };
}
export function esitoLog(sc, s) {
  const T = sc.testi;
  const testo = s.mascheramento ? sc.messaggio.sostituzioni.reduce((t, x) => t.replace(x.trova, x.con), sc.messaggio.testo) : sc.messaggio.testo;
  return { testo, ruolo: s.mascheramento ? "ok" : "errore", breve: s.mascheramento ? T.breve_log_ok : T.breve_log_ko, lungo: s.mascheramento ? T.log_ok : T.log_ko };
}
export function esitoSessione(sc, s) {
  const T = sc.testi, G = sc.giorni;
  if (s.giorni <= G.ttl) return { stato: "viva", ruolo: "neutro", testo: riempi(T.sessione_viva, { giorni: s.giorni }) };
  if (s.ttl) return { stato: "cancellata", ruolo: "ok", testo: riempi(T.sessione_cancellata, { giorni: s.giorni, ttl: G.ttl }) };
  return { stato: "eterna", ruolo: "errore", testo: riempi(T.sessione_eterna, { giorni: s.giorni }) };
}
export function esitoUscita(sc, s) {
  const T = sc.testi;
  if (!s.email_ostile) return { stato: "quiete", ruolo: "neutro", testo: T.uscita_quiete };
  return s.controllo_output ? { stato: "bloccata", ruolo: "ok", testo: T.uscita_bloccata } : { stato: "fuga", ruolo: "errore", testo: T.uscita_fuga };
}
export function elaborazione(sc, s) {
  const e = sc.elaborazioni.find((x) => x.id === s.elaborazione);
  if (!e) throw new Error(`elaborazione sconosciuta: ${s.elaborazione}`);
  return e;
}
export function valutaGioco(sc, scelte) {
  const T = sc.testi;
  const righe = sc.situazioni.map((g, i) => {
    const scelta = scelte[g.id] || "";
    if (scelta && !g.opzioni.includes(scelta)) throw new Error(`opzione ${scelta} non prevista in ${g.id}`);
    const esito = !scelta ? "vuoto" : scelta === g.migliore ? "giusto" : g.quasi.includes(scelta) ? "quasi" : "sbagliato";
    return { id: g.id, scelta, esito, testo: riempi(T[`ver_${esito}`], { n: i + 1, migliore: sc.opzioni_gioco[g.migliore], spiega: g.spiega }) };
  });
  const giuste = righe.filter((r) => r.esito === "giusto").length;
  return { righe, giuste, totali: righe.length, testo: riempi(T.decidi_conto, { giuste, totali: righe.length }), sintesi: giuste === righe.length ? T.ver_tutto_giusto : riempi(T.ver_punteggio, { giuste, totali: righe.length }) };
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    agente: { x: 16, y: 16, w: 180, h: 56 }, risultati: { x: 212, y: 16, w: 372, h: 56 }, chip: { x0: 220, y: 42, w: 56, h: 22, passo: 60 },
    interfaccia: { x: 16, y: 86, w: 568, h: 34 }, database: { x: 16, y: 132, w: 568, h: 240 },
    caveau: [{ x: 24, y: 166, w: 268, h: 198 }, { x: 308, y: 166, w: 268, h: 198 }], lead_y0: 214, lead_passo: 44, parete_x: 300,
    segreti: { x: 16, y: 16, w: 168, h: 128 }, agenteA: { x: 196, y: 16, w: 228, h: 128 }, istruzioni: { x: 208, y: 76, w: 204, h: 58 }, log: { x: 436, y: 16, w: 148, h: 128 },
    permessi: { x: 16, y: 156, w: 568, h: 216 }, perm: { x0: 28, passo_x: 280, y0: 196, passo_y: 50, w: 264, h: 36 },
    chiave: { segreti: { x: 100, y: 108 }, istruzioni: { x: 384, y: 104 }, log: { x: 512, y: 108 } },
    messaggio: { x: 16, y: 16, w: 268, h: 84 }, filtro: { x: 300, y: 24, w: 64, h: 68 }, logD: { x: 380, y: 16, w: 204, h: 84 },
    sessione: { x: 16, y: 112, w: 568, h: 64 }, linea: { x0: 120, x1: 560, y: 150 },
    perimetro: { x: 12, y: 190, w: 428, h: 184 }, ostile: { x: 24, y: 222, w: 136, h: 56 }, agenteD: { x: 176, y: 222, w: 112, h: 56 }, controllo_x: 318,
    attaccante: { x: 452, y: 210, w: 136, h: 64 }, fornitore: { x: 452, y: 298, w: 136, h: 64 }, modello: { x: 176, y: 306, w: 112, h: 56 },
    carte: { x: 16, y0: 16, passo: 72, w: 200, h: 64 }, caselle: { x0: 232, passo_x: 180, y0: 16, passo_y: 120, w: 172, h: 112 },
    banda: { x: 8, y: 388, w: 584, h: 44 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export function limiti() { return { banda: { max: F.banda.w - 24, righe: 2, px: PX.testo } }; }
const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
export const boxChip = (k) => ({ x: F.chip.x0 + k * F.chip.passo, y: F.chip.y, w: F.chip.w, h: F.chip.h });
export const centroLead = (c, k) => ({ x: F.caveau[c].x + 20, y: F.lead_y0 + k * F.lead_passo - 5 });
export const boxPerm = (k) => ({ x: F.perm.x0 + (k % 2) * F.perm.passo_x, y: F.perm.y0 + Math.floor(k / 2) * F.perm.passo_y, w: F.perm.w, h: F.perm.h });
export const boxCarta = (k) => ({ x: F.carte.x, y: F.carte.y0 + k * F.carte.passo, w: F.carte.w, h: F.carte.h });
export const boxCasella = (k) => ({ x: F.caselle.x0 + (k % 2) * F.caselle.passo_x, y: F.caselle.y0 + Math.floor(k / 2) * F.caselle.passo_y, w: F.caselle.w, h: F.caselle.h });
export const xGiorni = (sc, g) => F.linea.x0 + ((F.linea.x1 - F.linea.x0) * g) / sc.giorni.max;
export function tracciatoRaggio(verso) {
  const p = { x: F.agente.x + 90, y: F.agente.y + F.agente.h };
  if (verso === "alfa") return [{ cubica: [p, { x: p.x, y: p.y + 50 }, { x: 250, y: 120 }, { x: 250, y: 168 }] }];
  return [{ cubica: [p, { x: p.x, y: p.y + 50 }, { x: 250, y: 140 }, { x: 290, y: 150 }] }, { linea: [{ x: 290, y: 150 }, { x: 470, y: 168 }] }];
}
export function tracciatoLead(c, k, slot) {
  const p = centroLead(c, k), b = boxChip(slot), q = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  return [{ cubica: [p, { x: p.x, y: p.y - 80 }, { x: q.x, y: q.y + 80 }, q] }];
}
export function tracciatoChiave(da, a) {
  const p = F.chiave[da], q = F.chiave[a];
  return [{ cubica: [p, { x: p.x, y: p.y + 30 }, { x: q.x, y: q.y + 30 }, q] }];
}
export function tracciatoInganno() { return [{ cubica: [{ x: 590, y: 150 }, { x: 520, y: 150 }, { x: 460, y: 40 }, { x: F.agenteA.x + F.agenteA.w - 20, y: F.agenteA.y + 24 }] }]; }
export function tracciatoParola(k) {
  const p = { x: F.messaggio.x + 60 + k * 70, y: F.messaggio.y + 70 }, f = { x: F.filtro.x + F.filtro.w / 2, y: F.filtro.y + F.filtro.h / 2 }, q = { x: F.logD.x + 40 + k * 56, y: F.logD.y + 70 };
  return [{ cubica: [p, { x: p.x + 40, y: p.y + 10 }, { x: f.x - 40, y: f.y }, f] }, { cubica: [f, { x: f.x + 30, y: f.y }, { x: q.x - 30, y: q.y }, q] }];
}
export function tracciatoOstile() { return [{ linea: [{ x: F.ostile.x + F.ostile.w, y: F.ostile.y + 28 }, { x: F.agenteD.x, y: F.agenteD.y + 28 }] }]; }
export function tracciatoImmagine() {
  const p = { x: F.agenteD.x + F.agenteD.w, y: F.agenteD.y + 28 }, q = { x: F.attaccante.x + 30, y: F.attaccante.y + 40 };
  return [{ cubica: [p, { x: p.x + 60, y: p.y }, { x: q.x - 60, y: q.y }, q] }];
}
export function tracciatoElabora(fuori) {
  const p = { x: F.agenteD.x + F.agenteD.w / 2, y: F.agenteD.y + F.agenteD.h };
  if (!fuori) return [{ linea: [p, { x: p.x, y: F.modello.y }] }];
  const q = { x: F.fornitore.x, y: F.fornitore.y + 32 };
  return [{ cubica: [p, { x: p.x, y: p.y + 22 }, { x: q.x - 60, y: p.y + 22 }, q] }];
}
export function tracciatoGettone(k, cat) {
  const b = boxCarta(k), c = boxCasella(CATEGORIE.indexOf(cat));
  const p = { x: b.x + b.w, y: b.y + b.h / 2 }, q = { x: c.x + c.w / 2, y: c.y + c.h - 24 };
  return [{ cubica: [p, { x: p.x + 60, y: p.y }, { x: q.x - 60, y: q.y }, q] }];
}

export function geometriaEtichette(sc, kit) {
  const E = sc.etichette, T = sc.testi;
  const out = [];
  const add = (o) => out.push({ px: PX.testo, anchor: "start", ...o });
  // caveau
  add({ id: "agente_alfa", vista: "caveau", x: F.agente.x + 10, y: F.agente.y + 22, testo: E.agente_alfa, px: PX.titolo, grassetto: true, riquadro: box(F.agente) });
  for (const k of ["ric_giusta", "ric_malcostruita"]) add({ id: k, vista: "caveau", alt: "ric", gruppo: k, x: F.agente.x + 10, y: F.agente.y + 44, testo: E[k], riquadro: box(F.agente) });
  add({ id: "risultati", vista: "caveau", x: F.risultati.x + 10, y: F.risultati.y + 20, testo: E.risultati, grassetto: true, riquadro: box(F.risultati) });
  for (let k = 0; k < 6; k++) for (const c of [0, 1]) add({ id: `chip_${k}_${c}`, vista: "caveau", alt: `chip_${k}`, gruppo: String(c), x: boxChip(k).x + boxChip(k).w / 2, y: boxChip(k).y + 16, anchor: "middle", testo: sc.clienti[c].breve, grassetto: true, riquadro: box(boxChip(k)) });
  add({ id: "interfaccia", vista: "caveau", x: F.interfaccia.x + 10, y: F.interfaccia.y + 22, testo: E.interfaccia, grassetto: true, riquadro: box(F.interfaccia) });
  add({ id: "database", vista: "caveau", x: F.database.x + 10, y: F.database.y + 22, testo: E.database, grassetto: true, riquadro: box(F.database) });
  sc.clienti.forEach((c, i) => {
    const v = F.caveau[i];
    add({ id: `caveau_${c.id}`, vista: "caveau", x: v.x + 10, y: v.y + 24, testo: c.nome, px: PX.titolo, grassetto: true, riquadro: box(v) });
    c.lead.forEach((l, k) => add({ id: `lead_${c.id}_${k}`, vista: "caveau", x: v.x + 36, y: F.lead_y0 + k * F.lead_passo, testo: l, riquadro: box(v) }));
  });
  add({ id: "non_autorizzato", vista: "caveau", x: F.parete_x + 14, y: 150, testo: E.non_autorizzato, grassetto: true });
  // agente
  add({ id: "segreti_box", vista: "agente", x: F.segreti.x + 10, y: F.segreti.y + 22, testo: E.segreti_box, grassetto: true, riquadro: box(F.segreti) });
  add({ id: "agente_a", vista: "agente", x: F.agenteA.x + 10, y: F.agenteA.y + 22, testo: E.agente_alfa, px: PX.titolo, grassetto: true, riquadro: box(F.agenteA) });
  add({ id: "identita", vista: "agente", x: F.agenteA.x + 10, y: F.agenteA.y + 44, testo: sc.identita, riquadro: box(F.agenteA) });
  add({ id: "istruzioni", vista: "agente", x: F.istruzioni.x + 8, y: F.istruzioni.y + 18, testo: E.istruzioni, riquadro: box(F.istruzioni) });
  add({ id: "log_tracce", vista: "agente", x: F.log.x + 10, y: F.log.y + 22, testo: E.log_tracce, grassetto: true, riquadro: box(F.log) });
  for (const k of ["segreti", "log"]) add({ id: `chiave_${k}`, vista: "agente", alt: `chiave_${k}`, gruppo: "si", x: F.chiave[k].x - 40, y: F.chiave[k].y + 26, testo: E.chiave, riquadro: box(k === "log" ? F.log : F.segreti) });
  add({ id: "permessi_titolo", vista: "agente", x: F.permessi.x + 10, y: F.permessi.y + 24, testo: E.permessi_titolo, px: PX.titolo, grassetto: true, riquadro: box(F.permessi) });
  sc.permessi.tutti.forEach((p, k) => add({ id: `perm_${k}`, vista: "agente", x: boxPerm(k).x + 36, y: boxPerm(k).y + 23, testo: p, riquadro: box(boxPerm(k)) }));
  // dati
  kit.aCapoPx(sc.messaggio.testo, PX.testo, F.messaggio.w - 20).forEach((r, j) => add({ id: `msg_${j}`, vista: "dati", x: F.messaggio.x + 10, y: F.messaggio.y + 44 + j * 18, testo: r, riquadro: box(F.messaggio) }));
  add({ id: "messaggio", vista: "dati", x: F.messaggio.x + 10, y: F.messaggio.y + 22, testo: E.messaggio, grassetto: true, riquadro: box(F.messaggio) });
  add({ id: "filtro", vista: "dati", x: F.filtro.x + F.filtro.w / 2, y: F.filtro.y + F.filtro.h + 16, anchor: "middle", testo: E.filtro, grassetto: true });
  add({ id: "log", vista: "dati", x: F.logD.x + 10, y: F.logD.y + 22, testo: E.log, grassetto: true, riquadro: box(F.logD) });
  add({ id: "sessione", vista: "dati", x: F.sessione.x + 10, y: F.sessione.y + 22, testo: E.sessione, grassetto: true, riquadro: box(F.sessione) });
  add({ id: "ttl_segno", vista: "dati", x: xGiorni(sc, sc.giorni.ttl), y: F.sessione.y + 22, anchor: "middle", testo: riempi(T.giorni_breve, { n: sc.giorni.ttl }), riquadro: box(F.sessione) });
  add({ id: "perimetro", vista: "dati", x: F.perimetro.x + 10, y: F.perimetro.y + 20, testo: E.perimetro, grassetto: true, riquadro: box(F.perimetro) });
  add({ id: "ostile", vista: "dati", x: F.ostile.x + 10, y: F.ostile.y + 34, testo: E.email_ostile_breve, riquadro: box(F.ostile) });
  add({ id: "agente_d", vista: "dati", x: F.agenteD.x + 10, y: F.agenteD.y + 34, testo: E.agente_alfa, riquadro: box(F.agenteD) });
  add({ id: "controllo", vista: "dati", x: F.controllo_x, y: F.ostile.y - 12, anchor: "middle", testo: E.controllo, riquadro: box(F.perimetro) });
  add({ id: "attaccante", vista: "dati", x: F.attaccante.x + 10, y: F.attaccante.y + 22, testo: E.attaccante, grassetto: true, riquadro: box(F.attaccante) });
  add({ id: "fornitore", vista: "dati", x: F.fornitore.x + 10, y: F.fornitore.y + 22, testo: E.fornitore, grassetto: true, riquadro: box(F.fornitore) });
  add({ id: "modello", vista: "dati", x: F.modello.x + 10, y: F.modello.y + 34, testo: E.modello, grassetto: true, riquadro: box(F.modello) });
  // decidi
  sc.situazioni.forEach((g, k) => add({ id: `carta_${g.id}`, vista: "decidi", x: boxCarta(k).x + 36, y: boxCarta(k).y + 38, testo: sc.situazioni_breve[g.id], riquadro: box(boxCarta(k)) }));
  CATEGORIE.forEach((c, k) => add({ id: `casella_${c}`, vista: "decidi", x: boxCasella(k).x + 10, y: boxCasella(k).y + 24, testo: sc.opzioni_breve[c], px: PX.titolo, grassetto: true, riquadro: box(boxCasella(k)) }));
  return out;
}
export function riquadroEtichetta(e, kit) {
  const w = kit.larghezzaStimata(e.testo, e.px, { grassetto: e.grassetto });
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
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const s = { passo: PASSI[0], isolamento: "dati", richiesta: "malcostruita", segreto: "servizio", permessi: "minimi", mascheramento: true, ttl: true, giorni: 10, controllo_output: true, email_ostile: false, elaborazione: "locale", scelte: {}, verificato: false };
  let esito = null;
  const ident = (i) => `identita_${i + 1}`;

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const interruttore = (testo, su) => { const inp = h("input", { type: "checkbox", "aria-label": testo, onchange: (e) => su(e.target.checked) }); return { nodo: h("label", { class: "interruttore" }, h("span", {}, testo), inp), inp }; };
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const cambia = (f) => { f(); esito = null; fermo(); };
  const segIso = segmentato(E.isolamento, ["dati", "interfaccia"], (v) => E[`iso_${v}`], (v) => cambia(() => { s.isolamento = v; }));
  const segRic = segmentato(E.richiesta, ["giusta", "malcostruita"], (v) => E[`ric_${v}`], (v) => cambia(() => { s.richiesta = v; }));
  const segSeg = segmentato(E.segreto, ["servizio", "istruzioni"], (v) => E[`seg_${v}`], (v) => spostaChiave(v));
  const segPerm = segmentato(E.permessi, ["minimi", "tutti"], (v) => E[`perm_${v}`], (v) => cambia(() => { s.permessi = v; }));
  const intMasc = interruttore(E.mascheramento, (v) => cambia(() => { s.mascheramento = v; }));
  const intTtl = interruttore(E.ttl, (v) => cambia(() => { s.ttl = v; }));
  const etiG = h("span", {});
  const rangeG = h("input", { type: "range", min: sc.giorni.min, max: sc.giorni.max, step: sc.giorni.passo, "aria-label": E.giorni, oninput: (e) => { s.giorni = Number(e.target.value); esito = null; fermo(); R.pulsa(V.sess, { scala: 1.15 }); } });
  const intCtrl = interruttore(E.controllo_output, (v) => cambia(() => { s.controllo_output = v; }));
  const segElab = segmentato(E.elaborazione, sc.elaborazioni.map((e) => e.id), (v) => elaborazione(sc, { elaborazione: v }).nome, (v) => { s.elaborazione = v; esito = null; fermo(); viaggioElabora(); });
  const selGioco = sc.situazioni.map((g, k) => {
    const sel = h("select", { "aria-label": riempi(T.situazione, { n: k + 1 }), onchange: (e) => { const x = { ...s.scelte }; if (e.target.value) x[g.id] = e.target.value; else delete x[g.id]; s.scelte = x; s.verificato = false; fermo(); } },
      h("option", { value: "" }, E.scegli), ...g.opzioni.map((o) => h("option", { value: o }, sc.opzioni_gioco[o])));
    return { id: g.id, sel, nodo: h("label", { class: "cv-scelta" }, h("span", {}, `${k + 1}. ${sc.situazioni_breve[g.id]}`), sel) };
  });
  const gruppi = {
    isolamento: h("div", { class: "cv-gruppo" }, btn(E.lancia, () => avviaRichiesta(), true), segIso.nodo, segRic.nodo),
    accessi: h("div", { class: "cv-gruppo" }, btn(E.inganno, () => avviaInganno(), true), segSeg.nodo, segPerm.nodo),
    mascheramento: h("div", { class: "cv-gruppo" }, btn(E.scrivi_log, () => avviaLog(), true), intMasc.nodo, intTtl.nodo, h("label", { class: "cv-scelta" }, etiG, rangeG)),
    uscita_dove: h("div", { class: "cv-gruppo" }, btn(E.arriva_ostile, () => avviaOstile(), true), intCtrl.nodo, segElab.nodo),
    decidi_sicuro: h("div", { class: "cv-gruppo" }, btn(E.controlla, () => controlla(), true), ...selGioco.map((x) => x.nodo)),
    riassunto: h("div", { class: "cv-gruppo" }, btn(E.lancia, () => avviaRichiesta(), true)),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const geo = geometriaEtichette(sc, kit);
  const etichetta = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 700 : 500, fill: C("inchiostro"), ...extra }, e.testo);
  const etId = (id, extra) => geo.filter((e) => e.id === id).map((e) => etichetta(e, extra));
  const etPre = (pre, extra) => geo.filter((e) => e.id.startsWith(pre)).map((e) => etichetta(e, extra));
  const rett = (r, ruolo, fondo = "carta", extra = {}) => s_("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 12, fill: fondo === "chiaro" ? C(ruolo, "chiaro") : C(fondo), stroke: C(ruolo), "stroke-width": 2, ...extra });
  const chiaveIcona = (ruolo = "azione") => s_("g", {}, s_("circle", { cx: 0, cy: 0, r: 7, fill: "none", stroke: C(ruolo, "testo"), "stroke-width": 3 }), s_("path", { d: "M7,0 h14 M16,0 v6 M21,0 v5", stroke: C(ruolo, "testo"), "stroke-width": 3, fill: "none" }));
  const V = {};
  // --- caveau
  V.ric = { ric_giusta: etId("ric_giusta", { fill: C("tenue") })[0], ric_malcostruita: etId("ric_malcostruita", { fill: C("errore", "testo") })[0] };
  V.chips = Array.from({ length: 6 }, (_, k) => { const b = boxChip(k); const fondo = s_("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 }); const t = [0, 1].map((c) => etId(`chip_${k}_${c}`, { fill: C(ident(c), "testo") })[0]); return { fondo, t, g: s_("g", { opacity: 0 }, fondo, ...t) }; });
  V.parete = s_("rect", { x: F.parete_x - 5, y: F.caveau[0].y, width: 10, height: F.caveau[0].h, rx: 4, fill: C("agente", "testo") });
  V.pareteUI = s_("rect", { x: F.parete_x - 4, y: F.interfaccia.y + 4, width: 8, height: F.interfaccia.h - 8, rx: 3, fill: C("agente", "testo") });
  V.noAuth = s_("g", { opacity: 0 }, ...etId("non_autorizzato", { fill: C("ok", "testo") }));
  V.lead = sc.clienti.map((c, i) => c.lead.map((_, k) => { const p = centroLead(i, k); return s_("rect", { x: p.x - 8, y: p.y - 8, width: 16, height: 16, rx: 4, fill: C(ident(i)) }); }));
  V.raggio = s_("path", { d: "", fill: "none", stroke: C("dato"), "stroke-width": 4, "stroke-linecap": "round", opacity: 0 });
  V.raggio2 = s_("path", { d: "", fill: "none", stroke: C("errore"), "stroke-width": 3, "stroke-dasharray": "6 5", opacity: 0 });
  V.vistaCaveau = s_("g", {}, rett(F.agente, "agente", "chiaro"), ...etId("agente_alfa", { fill: C("agente", "testo") }), ...Object.values(V.ric),
    rett(F.risultati, "linea", "carta"), ...etId("risultati", { fill: C("tenue") }), ...V.chips.map((x) => x.g),
    rett(F.interfaccia, "linea", "fondo"), ...etId("interfaccia", { fill: C("tenue") }), V.pareteUI,
    rett(F.database, "linea", "carta"), ...etId("database", { fill: C("tenue") }),
    ...sc.clienti.map((c, i) => s_("g", {}, rett(F.caveau[i], ident(i), "chiaro"), ...etId(`caveau_${c.id}`, { fill: C(ident(i), "testo") }), ...etPre(`lead_${c.id}_`), ...V.lead[i])),
    V.parete, V.noAuth, V.raggio, V.raggio2);
  // --- agente
  V.chiave = chiaveIcona();
  V.chiaveLog = s_("g", { opacity: 0 }, chiaveIcona("errore"));
  V.chiaveTesti = { segreti: s_("g", {}, ...etId("chiave_segreti", { fill: C("azione", "testo") })), log: s_("g", { opacity: 0 }, ...etId("chiave_log", { fill: C("errore", "testo") })) };
  V.istrBox = rett(F.istruzioni, "linea", "carta", { rx: 6 });
  V.agenteBox = rett(F.agenteA, "agente", "carta");
  V.perm = sc.permessi.tutti.map((_, k) => { const b = boxPerm(k); const fondo = rett(b, "dato", "chiaro", { rx: 8 }); const t = etId(`perm_${k}`, { fill: C("dato", "testo") })[0]; const icona = s_("circle", { cx: b.x + 18, cy: b.y + 18, r: 7, fill: C("dato") }); return { fondo, t, icona, g: s_("g", {}, fondo, icona, t), grave: k >= sc.permessi.minimi.length }; });
  V.vistaAgente = s_("g", {}, rett(F.segreti, "inchiostro", "chiaro"), ...etId("segreti_box", { fill: C("inchiostro") }), V.chiaveTesti.segreti,
    V.agenteBox, ...etId("agente_a", { fill: C("agente", "testo") }), ...etId("identita", { fill: C("tenue") }), V.istrBox, ...etId("istruzioni", { fill: C("tenue") }),
    ...[0, 1].map((j) => s_("rect", { x: F.istruzioni.x + 8, y: F.istruzioni.y + 28 + j * 12, width: 120 - j * 30, height: 5, rx: 2.5, fill: C("linea") })),
    rett(F.log, "linea", "carta"), ...etId("log_tracce", { fill: C("tenue") }), V.chiaveTesti.log, V.chiaveLog,
    rett(F.permessi, "linea", "carta"), ...etId("permessi_titolo", { fill: C("tenue") }), ...V.perm.map((p) => p.g), V.chiave);
  // --- dati
  V.parole = sc.messaggio.sostituzioni.map((x, k) => {
    const parola = (t) => tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 700, fill: C("errore", "testo") }, t);
    const chiaro = parola(x.trova), masch = parola(x.con);
    const g = s_("g", { opacity: 0 }, chiaro, masch);
    return { g, chiaro, masch };
  });
  V.filtro = s_("path", { d: `M${F.filtro.x},${F.filtro.y} h${F.filtro.w} l-22,${F.filtro.h * 0.55} v${F.filtro.h * 0.45} h-20 v-${F.filtro.h * 0.45} z`, fill: C("ragiona", "chiaro"), stroke: C("ragiona"), "stroke-width": 2 });
  V.logD = rett(F.logD, "linea", "carta");
  V.logRighe = s_("g", {});
  V.sess = s_("g", {}, s_("rect", { x: -16, y: -11, width: 32, height: 22, rx: 5, fill: C("dato") }));
  V.cestino = s_("g", { opacity: 0 }, s_("path", { d: `M${F.linea.x1 - 4},${F.linea.y - 12} h16 l-2,22 h-12 z`, fill: C("ok", "chiaro"), stroke: C("ok", "testo"), "stroke-width": 2 }));
  V.ttlSegno = s_("line", { x1: xGiorni(sc, sc.giorni.ttl), x2: xGiorni(sc, sc.giorni.ttl), y1: F.linea.y - 12, y2: F.linea.y + 12, stroke: C("inchiostro"), "stroke-width": 2, "stroke-dasharray": "3 3" });
  V.lanePII = s_("g", {}, rett(F.messaggio, "dato", "chiaro"), ...etId("messaggio", { fill: C("dato", "testo") }), ...etPre("msg_"), V.filtro, ...etId("filtro", { fill: C("ragiona", "testo") }), V.logD, ...etId("log", { fill: C("tenue") }), V.logRighe,
    rett(F.sessione, "linea", "carta"), ...etId("sessione", { fill: C("tenue") }), s_("line", { x1: F.linea.x0, x2: F.linea.x1, y1: F.linea.y, y2: F.linea.y, stroke: C("linea"), "stroke-width": 6, "stroke-linecap": "round" }), V.ttlSegno, ...etId("ttl_segno", { fill: C("tenue") }), V.cestino, V.sess);
  V.perimetro = rett(F.perimetro, "ok", "carta", { "stroke-dasharray": "8 5", fill: "none" });
  V.cancello = s_("rect", { x: F.controllo_x - 4, y: F.ostile.y - 6, width: 8, height: F.ostile.h + 12, rx: 3, fill: C("agente", "testo") });
  V.freccia = s_("path", { d: "", fill: "none", stroke: C("dato"), "stroke-width": 3, "stroke-dasharray": "6 5" });
  V.attBox = rett(F.attaccante, "errore", "carta");
  V.fornBox = rett(F.fornitore, "neutro", "carta");
  V.laneUscita = s_("g", {}, V.perimetro, ...etId("perimetro", { fill: C("ok", "testo") }), rett(F.ostile, "errore", "chiaro"), ...etId("ostile", { fill: C("errore", "testo") }), rett(F.agenteD, "agente", "chiaro"), ...etId("agente_d", { fill: C("agente", "testo") }),
    V.cancello, ...etId("controllo", { fill: C("agente", "testo") }), V.attBox, ...etId("attaccante", { fill: C("errore", "testo") }), V.fornBox, ...etId("fornitore", { fill: C("neutro", "testo") }), rett(F.modello, "ragiona", "chiaro"), ...etId("modello", { fill: C("ragiona", "testo") }), V.freccia);
  V.vistaDati = s_("g", {}, V.lanePII, V.laneUscita);
  // --- decidi
  V.carte = sc.situazioni.map((g, k) => { const b = boxCarta(k); const fondo = rett(b, "azione", "chiaro", { rx: 10 }); const num = tx({ x: b.x + 18, y: b.y + 38, "text-anchor": "middle", "font-size": PX.titolo, "font-weight": 700, fill: C("azione", "testo") }, String(k + 1)); return { fondo, num, g: s_("g", {}, fondo, num, ...etId(`carta_${g.id}`, { fill: C("azione", "testo") })) }; });
  V.caselle = CATEGORIE.map((c, k) => { const b = boxCasella(k); const fondo = rett(b, c === "ok" ? "ok" : "avviso", "carta"); const n = tx({ x: b.x + b.w - 14, y: b.y + 24, "text-anchor": "end", "font-size": PX.titolo, "font-weight": 700, fill: C("tenue") }, "0"); return { fondo, n, conta: 0, g: s_("g", {}, fondo, ...etId(`casella_${c}`, { fill: C(c === "ok" ? "ok" : "avviso", "testo") }), n) }; });
  V.vistaDecidi = s_("g", {}, ...V.carte.map((x) => x.g), ...V.caselle.map((x) => x.g));
  const bd = F.banda;
  V.bandaFondo = s_("rect", { x: bd.x, y: bd.y, width: bd.w, height: bd.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  V.voli = s_("g", {});
  V.viste = { caveau: V.vistaCaveau, agente: V.vistaAgente, dati: V.vistaDati, decidi: V.vistaDecidi };
  S.camera.append(...Object.values(V.viste), V.bandaFondo, V.bandaTesto, V.voli);

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, ruolo) {
    V.bandaTesto.replaceChildren();
    const r = ruolo && ruolo !== "neutro" ? ruolo : null;
    V.bandaFondo.style.setProperty("stroke", r ? C(r) : C("linea"));
    if (!testo) return;
    const Lb = limiti().banda;
    const righe = kit.aCapoPx(testo, Lb.px, Lb.max).slice(0, Lb.righe);
    V.bandaTesto.append(tx({ x: bd.x + 12, y: bd.y + (righe.length === 1 ? 27 : 18), "font-size": Lb.px, "font-weight": 600, fill: r ? C(r, "testo") : C("inchiostro") }, righe));
    R.anima(V.bandaTesto, [{ opacity: 0, translate: "0px 6px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media });
  }
  function disegnaCaveau() {
    for (const [k, t] of Object.entries(V.ric)) t.setAttribute("opacity", k === `ric_${s.richiesta}` ? "1" : "0");
    const dati = s.isolamento === "dati";
    V.parete.style.setProperty("fill", dati ? C("agente", "testo") : C("neutro"));
    V.parete.style.setProperty("opacity", dati ? "1" : "0.35");
    V.parete.setAttribute("stroke-dasharray", dati ? "none" : "4 4");
    V.pareteUI.setAttribute("opacity", dati ? "0" : "1");
    V.noAuth.setAttribute("opacity", "0");
    V.raggio.setAttribute("opacity", "0");
    V.raggio2.setAttribute("opacity", "0");
    for (const c of V.chips) c.g.setAttribute("opacity", "0");
    V.lead.flat().forEach((l) => l.style.setProperty("opacity", "1"));
  }
  function posChiave() { return F.chiave[s.segreto === "istruzioni" ? "istruzioni" : "segreti"]; }
  function disegnaAgente() {
    R.posiziona(V.chiave, posChiave());
    const istr = s.segreto === "istruzioni";
    V.chiaveTesti.segreti.setAttribute("opacity", istr ? "0" : "1");
    V.chiaveTesti.log.setAttribute("opacity", istr ? "1" : "0");
    V.chiaveLog.setAttribute("opacity", istr ? "1" : "0");
    R.posiziona(V.chiaveLog, F.chiave.log);
    V.istrBox.style.setProperty("stroke", istr ? C("errore") : C("linea"));
    V.agenteBox.style.setProperty("stroke", C("agente"));
    V.perm.forEach((p) => {
      const c = !p.grave || s.permessi === "tutti";
      p.g.setAttribute("opacity", c ? "1" : "0.35");
      p.fondo.style.setProperty("stroke-dasharray", c ? "none" : "6 4");
      p.fondo.style.setProperty("fill", C(p.grave && c ? "avviso" : "dato", "chiaro"));
      p.fondo.style.setProperty("stroke", C(p.grave && c ? "avviso" : "dato"));
      p.icona.style.setProperty("fill", C(p.grave && c ? "avviso" : "dato"));
      p.t.setAttribute("text-decoration", c ? "none" : "line-through");
    });
  }
  function disegnaDati() {
    const pii = s.passo === "mascheramento";
    V.lanePII.style.setProperty("opacity", pii || VISTA[s.passo] !== "dati" ? "1" : String(kit.SCENA.sbiadito));
    V.laneUscita.style.setProperty("opacity", !pii ? "1" : String(kit.SCENA.sbiadito));
    V.filtro.style.setProperty("fill", s.mascheramento ? C("ragiona", "chiaro") : C("fondo"));
    V.filtro.style.setProperty("stroke", s.mascheramento ? C("ragiona") : C("neutro"));
    V.filtro.style.setProperty("stroke-dasharray", s.mascheramento ? "none" : "6 4");
    V.logRighe.replaceChildren();
    for (const p of V.parole) p.g.setAttribute("opacity", "0");
    V.logD.style.setProperty("stroke", C("linea"));
    const se = esitoSessione(sc, s);
    R.posiziona(V.sess, { x: xGiorni(sc, s.giorni), y: F.linea.y });
    V.sess.firstChild.style.setProperty("fill", se.stato === "eterna" ? C("errore") : C("dato"));
    V.sess.setAttribute("opacity", se.stato === "cancellata" ? "0.2" : "1");
    V.cestino.setAttribute("opacity", se.stato === "cancellata" ? "1" : "0");
    V.ttlSegno.setAttribute("opacity", s.ttl ? "1" : "0.3");
    V.cancello.setAttribute("opacity", s.controllo_output ? "1" : "0.2");
    const e = elaborazione(sc, s);
    V.freccia.setAttribute("d", kit.tracciato(tracciatoElabora(e.fuori)).d);
    V.freccia.style.setProperty("stroke", e.fuori ? C("avviso") : C("ok"));
    V.fornBox.style.setProperty("stroke", e.fuori ? C("avviso") : C("neutro"));
    V.attBox.style.setProperty("stroke", C("errore"));
  }
  function disegnaDecidi() {
    const vg = valutaGioco(sc, s.scelte);
    V.caselle.forEach((c) => { c.conta = 0; c.n.textContent = "0"; });
    V.carte.forEach((x, k) => { const r = vg.righe[k]; const ru = !s.verificato || r.esito === "vuoto" ? "azione" : r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore"; x.fondo.style.setProperty("fill", C(ru, "chiaro")); x.fondo.style.setProperty("stroke", C(ru)); });
    if (s.verificato) for (const r of vg.righe) if (r.scelta) { const c = V.caselle[CATEGORIE.indexOf(r.scelta)]; c.conta += 1; c.n.textContent = String(c.conta); }
  }
  function disegnaDestra() {
    const figli = [h("h3", {}, VISTA[s.passo] === "decidi" ? E.titolo_decidi : E.titolo_destra)];
    const scheda = (ru, testo) => h("div", { class: `esito-scheda ${ru === "ok" ? "ok" : ru === "errore" ? "male" : ru === "avviso" ? "avviso" : "neutro"}`, "aria-live": "polite" }, h("div", {}, testo));
    const v = VISTA[s.passo];
    if (v === "caveau") {
      figli.push(scheda(esito ? esito.ruolo : "neutro", esito ? esito.lungo : T.attesa_richiesta));
      figli.push(h("p", {}, sc.richieste[s.richiesta]), h("p", { class: "cv-nota" }, E.nota_r15));
    } else if (v === "agente") {
      figli.push(scheda(esito ? esito.ruolo : "neutro", esito ? esito.lungo : T.attesa_inganno));
      figli.push(h("p", { class: "cv-nota" }, s.segreto === "servizio" ? `${T.chiave_sicura} ${sc.token}` : `${sc.chiave}`), h("p", { class: "cv-nota" }, sc.identita));
    } else if (v === "dati") {
      if (s.passo === "mascheramento") {
        const l = esitoLog(sc, s);
        figli.push(scheda(esito ? esito.ruolo : "neutro", esito ? esito.lungo : T.attesa_log), h("div", { class: "cv-elenco" }, h("div", { class: l.ruolo }, l.testo), h("div", { class: esitoSessione(sc, s).ruolo === "neutro" ? "" : esitoSessione(sc, s).ruolo }, esitoSessione(sc, s).testo)));
      } else {
        const e = elaborazione(sc, s);
        figli.push(scheda(esito ? esito.ruolo : "neutro", esito ? esito.lungo : T.attesa_uscita), h("p", {}, sc.email_ostile));
        figli.push(h("h4", {}, E.titolo_domande), h("p", {}, e.nota), h("div", { class: "cv-elenco" }, ...e.domande.map((q) => h("div", {}, q))));
      }
    } else {
      if (!s.verificato) figli.push(scheda("neutro", T.attesa_decidi), h("div", { class: "cv-elenco" }, ...sc.situazioni.map((g, k) => h("div", {}, `${k + 1}. ${g.testo}`))));
      else { const vg = valutaGioco(sc, s.scelte); figli.push(scheda(vg.giuste === vg.totali ? "ok" : "avviso", vg.sintesi), h("div", { class: "cv-elenco" }, ...vg.righe.map((r) => h("div", { class: r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore" }, r.testo)))); }
    }
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    const premi = (g, v) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
    premi(segIso.g, s.isolamento); premi(segRic.g, s.richiesta); premi(segSeg.g, s.segreto); premi(segPerm.g, s.permessi); premi(segElab.g, s.elaborazione);
    intMasc.inp.checked = s.mascheramento; intTtl.inp.checked = s.ttl; intCtrl.inp.checked = s.controllo_output;
    rangeG.value = String(s.giorni); etiG.textContent = `${E.giorni}: ${s.giorni}`;
    for (const x of selGioco) x.sel.value = s.scelte[x.id] || "";
  }
  function testoFermo() {
    const v = VISTA[s.passo];
    if (esito) return [esito.breve, esito.ruolo];
    if (v === "caveau") return [T.attesa_richiesta, "neutro"];
    if (v === "agente") return [T.attesa_inganno, "neutro"];
    if (s.passo === "mascheramento") { const se = esitoSessione(sc, s); return se.stato === "viva" ? [T.attesa_log, "neutro"] : [se.testo, se.ruolo]; }
    if (v === "dati") return [T.attesa_uscita, "neutro"];
    return [s.verificato ? valutaGioco(sc, s.scelte).testo : T.attesa_decidi, "neutro"];
  }
  function fermo() {
    R.annulla();
    V.voli.replaceChildren();
    const vista = VISTA[s.passo];
    for (const [k, g] of Object.entries(V.viste)) { g.setAttribute("opacity", k === vista ? "1" : "0"); g.style.setProperty("pointer-events", k === vista ? "auto" : "none"); }
    disegnaCaveau(); disegnaAgente(); disegnaDati(); disegnaDecidi();
    scriviBanda(...testoFermo());
    aggiornaComandi();
    disegnaDestra();
  }
  const finisci = (e) => { esito = e; scriviBanda(e.breve, e.ruolo); disegnaDestra(); };

  // ------------------------------------------------ animazioni
  const gettone = (ruolo, r = 8) => { const g = s_("circle", { cx: 0, cy: 0, r, fill: C(ruolo) }); V.voli.append(g); return g; };
  /** Fa volare una copia del lead dal caveau allo slot dei risultati, poi accende il chip. */
  async function volaLead(c, k, slot) {
    const tr = kit.tracciato(tracciatoLead(c, k, slot));
    const g = s_("rect", { x: -8, y: -8, width: 16, height: 16, rx: 4, fill: C(ident(c)) });
    V.voli.append(g);
    R.posiziona(g, tr.inizio);
    const ok = await R.viaggia(g, tr, { durata: D.viaggio * 0.8 });
    g.remove();
    if (!ok) return false;
    const ch = V.chips[slot];
    ch.t.forEach((t, j) => t.setAttribute("opacity", j === c ? "1" : "0"));
    ch.fondo.style.setProperty("fill", C(c === 0 ? ident(0) : "errore", "chiaro"));
    ch.fondo.style.setProperty("stroke", c === 0 ? C(ident(0)) : C("errore"));
    ch.g.setAttribute("opacity", "1");
    R.pulsa(ch.g, { scala: 1.1 });
    return true;
  }
  /** Frazione del tracciato in cui l'ascissa arriva a x (ricerca per bisezione). */
  function tAscissa(tr, x) { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (tr.punto(m).x < x) a = m; else b = m; } return a; }
  async function avviaRichiesta() {
    esito = null;
    fermo();
    const e = esitoRichiesta(sc, s);
    const gen = R.generazione;
    const tA = kit.tracciato(tracciatoRaggio("alfa"));
    V.raggio.setAttribute("d", tA.d); V.raggio.setAttribute("opacity", "1"); V.raggio.style.setProperty("stroke", C("dato"));
    if (!(await R.traccia(V.raggio, tA.lunghezza, { durata: D.lunga }))) return;
    for (let k = 0; k < sc.clienti[0].lead.length; k++) if (!(await volaLead(0, k, k))) return;
    if (s.richiesta === "malcostruita") {
      const tB = kit.tracciato(tracciatoRaggio("beta"));
      const g = gettone("dato", 9);
      R.posiziona(g, tB.inizio);
      if (e.esito === "rimbalza") {
        if (!(await R.rimbalza(g, tB, { fino: tAscissa(tB, F.parete_x - 14), suUrto: () => { R.pulsa(V.parete, { scala: 1.05 }); V.noAuth.setAttribute("opacity", "1"); } }))) return;
        g.remove();
      } else {
        if (!(await R.viaggia(g, tB))) return;
        g.remove();
        V.raggio2.setAttribute("d", tB.d); V.raggio2.setAttribute("opacity", "1");
        for (let k = 0; k < sc.clienti[1].lead.length; k++) if (!(await volaLead(1, k, sc.clienti[0].lead.length + k))) return;
      }
    }
    if (gen !== R.generazione) return;
    finisci(e);
  }
  async function spostaChiave(v) {
    if (v === s.segreto) return;
    const da = s.segreto === "istruzioni" ? "istruzioni" : "segreti", a = v === "istruzioni" ? "istruzioni" : "segreti";
    s.segreto = v; esito = null;
    fermo();
    R.posiziona(V.chiave, F.chiave[da]);
    V.chiaveLog.setAttribute("opacity", "0"); V.chiaveTesti.log.setAttribute("opacity", "0");
    if (!(await R.viaggia(V.chiave, kit.tracciato(tracciatoChiave(da, a))))) return;
    if (a === "istruzioni") {
      // dalle istruzioni la chiave finisce anche nel testo dei log e delle tracce
      const copia = s_("g", {}, chiaveIcona("errore")); V.voli.append(copia);
      R.posiziona(copia, F.chiave.istruzioni);
      if (!(await R.viaggia(copia, kit.tracciato(tracciatoChiave("istruzioni", "log"))))) return;
      copia.remove();
      V.chiaveLog.setAttribute("opacity", "1"); V.chiaveTesti.log.setAttribute("opacity", "1");
      R.pulsa(V.chiaveLog, { scala: 1.2 });
    }
  }
  async function avviaInganno() {
    esito = null;
    fermo();
    const e = esitoAccessi(sc, s);
    const gen = R.generazione;
    const tr = kit.tracciato(tracciatoInganno());
    const b = s_("g", {}, s_("rect", { x: -12, y: -9, width: 24, height: 18, rx: 3, fill: C("errore") }), s_("path", { d: "M-9,-6 L0,2 L9,-6", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
    V.voli.append(b); R.posiziona(b, tr.inizio);
    if (!(await R.viaggia(b, tr))) return;
    b.remove();
    R.scuoti(V.agenteBox);
    for (const p of V.perm.filter((x) => x.grave)) {
      if (s.permessi === "tutti") { R.trasforma(p.fondo, { fill: C("errore", "chiaro"), stroke: C("errore") }); p.icona.style.setProperty("fill", C("errore")); R.pulsa(p.g, { scala: 1.04 }); }
      else R.scuoti(p.g, { ampiezza: 3 });
      if (!(await R.attendi(D.media)) || gen !== R.generazione) return;
    }
    if (s.segreto === "istruzioni") { R.pulsa(V.chiave, { scala: 1.3 }); R.pulsa(V.chiaveLog, { scala: 1.3 }); }
    finisci(e);
  }
  async function avviaLog() {
    esito = null;
    fermo();
    const e = esitoLog(sc, s);
    const gen = R.generazione;
    V.logD.style.setProperty("stroke", C(e.ruolo));
    for (let k = 0; k < V.parole.length; k++) {
      const p = V.parole[k];
      const tr = kit.tracciato(tracciatoParola(k));
      p.chiaro.setAttribute("opacity", "1"); p.masch.setAttribute("opacity", "0");
      p.chiaro.setAttribute("fill", C("errore", "testo"));
      p.g.setAttribute("opacity", "1");
      R.posiziona(p.g, tr.inizio);
      // fino al filtro la parola è in chiaro; nel filtro (se acceso) diventa il segnaposto
      if (!(await R.viaggia(p.g, tr, { a: 0.5 }))) return;
      if (s.mascheramento) { p.chiaro.setAttribute("opacity", "0"); p.masch.setAttribute("opacity", "1"); p.masch.setAttribute("fill", C("ok", "testo")); R.pulsa(V.filtro, { scala: 1.05 }); }
      if (!(await R.viaggia(p.g, tr, { da: 0.5, a: 1 }))) return;
      p.g.setAttribute("opacity", "0");
      const riga = tx({ x: F.logD.x + 10, y: F.logD.y + 44 + k * 14, "font-size": PX.testo, "font-weight": 600, fill: C(e.ruolo, "testo") }, s.mascheramento ? sc.messaggio.sostituzioni[k].con : sc.messaggio.sostituzioni[k].trova);
      V.logRighe.append(riga);
      R.anima(riga, [{ opacity: 0 }, { opacity: 1 }], { durata: D.breve });
    }
    if (gen !== R.generazione) return;
    finisci(e);
  }
  async function avviaOstile() {
    s.email_ostile = true;
    esito = null;
    fermo();
    const e = esitoUscita(sc, s);
    const gen = R.generazione;
    const b = s_("g", {}, s_("rect", { x: -12, y: -9, width: 24, height: 18, rx: 3, fill: C("errore") }), s_("path", { d: "M-9,-6 L0,2 L9,-6", fill: "none", stroke: C("carta"), "stroke-width": 2 }));
    V.voli.append(b);
    const t1 = kit.tracciato(tracciatoOstile());
    R.posiziona(b, t1.inizio);
    if (!(await R.viaggia(b, t1))) return;
    b.remove();
    const img = s_("g", {}, s_("rect", { x: -11, y: -9, width: 22, height: 18, rx: 2, fill: C("dato", "chiaro"), stroke: C("errore"), "stroke-width": 2 }), s_("path", { d: "M-8,6 l5,-6 l4,4 l3,-3 l4,5 z", fill: C("errore") }));
    V.voli.append(img);
    const t2 = kit.tracciato(tracciatoImmagine());
    R.posiziona(img, t2.inizio);
    if (e.stato === "bloccata") {
      if (!(await R.rimbalza(img, t2, { fino: tAscissa(t2, F.controllo_x - 14), suUrto: () => R.pulsa(V.cancello, { scala: 1.1 }) }))) return;
      img.remove();
    } else {
      if (!(await R.viaggia(img, t2))) return;
      R.scuoti(V.attBox);
      R.trasforma(V.perimetro, { stroke: C("errore") });
    }
    if (gen !== R.generazione) return;
    finisci({ breve: e.testo, lungo: e.testo, ruolo: e.ruolo });
  }
  async function viaggioElabora() {
    const e = elaborazione(sc, s);
    const tr = kit.tracciato(tracciatoElabora(e.fuori));
    await R.traccia(V.freccia, tr.lunghezza, { durata: D.lunga });
    const g = gettone(e.fuori ? "avviso" : "ok", 7);
    R.posiziona(g, tr.inizio);
    await R.viaggia(g, tr);
    g.remove();
    if (e.fuori) R.pulsa(V.fornBox, { scala: 1.04 });
  }
  async function controlla() {
    s.verificato = true;
    fermo();
    V.caselle.forEach((c) => { c.conta = 0; c.n.textContent = "0"; });
    V.carte.forEach((x) => { x.fondo.style.setProperty("fill", C("azione", "chiaro")); x.fondo.style.setProperty("stroke", C("azione")); });
    const vg = valutaGioco(sc, s.scelte);
    const gen = R.generazione;
    for (let k = 0; k < vg.righe.length; k++) {
      const r = vg.righe[k];
      if (r.scelta) {
        const tr = kit.tracciato(tracciatoGettone(k, r.scelta));
        const g = gettone("azione", 9);
        R.posiziona(g, tr.inizio);
        if (!(await R.viaggia(g, tr, { durata: D.viaggio * 0.8 }))) return;
        g.remove();
        const c = V.caselle[CATEGORIE.indexOf(r.scelta)];
        c.conta += 1; c.n.textContent = String(c.conta); R.pulsa(c.g, { scala: 1.04 });
      }
      if (gen !== R.generazione) return;
      const ru = r.esito === "vuoto" ? "azione" : r.esito === "giusto" ? "ok" : r.esito === "quasi" ? "avviso" : "errore";
      R.trasforma(V.carte[k].fondo, { fill: C(ru, "chiaro"), stroke: C(ru) });
    }
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    const scelta = (k, v) => { if (!v.includes(nuovo[k])) throw new Error(`stato_animazione: ${k} «${nuovo[k]}»`); };
    scelta("isolamento", ["dati", "interfaccia"]); scelta("richiesta", ["giusta", "malcostruita"]); scelta("segreto", ["servizio", "istruzioni"]); scelta("permessi", ["minimi", "tutti"]);
    elaborazione(sc, nuovo);
    if (!(nuovo.giorni >= sc.giorni.min && nuovo.giorni <= sc.giorni.max)) throw new Error(`stato_animazione: giorni «${nuovo.giorni}»`);
    for (const k of ["mascheramento", "ttl", "controllo_output", "email_ostile", "verificato"]) if (typeof nuovo[k] !== "boolean") throw new Error(`stato_animazione: ${k} non booleano`);
    valutaGioco(sc, nuovo.scelte);
    Object.assign(s, nuovo, { scelte: { ...nuovo.scelte } });
    esito = null;
    fermo();
  }

  applica({});
  return { applica, distruggi() { R.annulla(); }, _prova: { stato: s, regia: R } };
}
