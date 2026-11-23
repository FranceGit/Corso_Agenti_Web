// Lezione interattiva "Il punteggio dei lead: regole o modello?" (P3.2), con il kit delle animazioni (contesto.kit, carta
// di stile docs/CARTA_STILE_ANIMAZIONI.md). In alto la scheda del lead scelto con i quattro criteri e la «bilancia»:
// una barra 0-100 fatta dei quattro contributi pesati, sopra la striscia delle fasce. Sotto, due binari con i 10 lead
// come pallini colorati per fascia: le regole sopra, il modello (o la soluzione mista) sotto. Muovere un peso fa
// scorrere i pallini; il modello senza criteri ammucchia tutti in alto; «Valuta 5 volte» lancia cinque puntini che si
// allargano o si stringono; le linee tratteggiate collegano i disaccordi; «Da dove viene?» traccia il filo dalla
// motivazione alla scheda, alla nota o al vuoto; i ✓ e i contatori mostrano la calibrazione. Testi dallo scenario.

const COMPONENTE = "punteggio_lead";
const PASSI = ["regole", "vaghe", "criteri", "confronto", "mista"];
const PX = { titolo: 15, nome: 15, testo: 14, numero: 26 };

const STILE = `
.lz-${COMPONENTE} .pu-gruppo { display: grid; gap: 6px; margin: 6px 0 10px; }
.lz-${COMPONENTE} .pu-gruppo .btn { justify-content: center; width: 100%; }
.lz-${COMPONENTE} .pu-cursore { display: grid; grid-template-columns: 8.6em 1fr 1.6em; gap: 2px 6px; font-size: 14px; align-items: center; }
.lz-${COMPONENTE} .pu-cursore input { width: 100%; min-width: 0; }
.lz-${COMPONENTE} .pu-cursore b { text-align: right; }
.lz-${COMPONENTE} .pu-lead { display: grid; gap: 3px; font-size: 14px; }
.lz-${COMPONENTE} .pu-cursore b { font-variant-numeric: tabular-nums; }
.lz-${COMPONENTE} .pu-righe { display: grid; gap: 5px; margin: 6px 0; }
.lz-${COMPONENTE} .pu-righe div { font-size: 14px; padding: 5px 8px; border-radius: 8px; background: var(--ka-neutro-chiaro); color: var(--ka-neutro-testo); }
.lz-${COMPONENTE} .pu-righe div.ok { background: var(--ka-ok-chiaro); color: var(--ka-ok-testo); }
.lz-${COMPONENTE} .pu-righe div.no { background: var(--ka-errore-chiaro); color: var(--ka-errore-testo); }
.lz-${COMPONENTE} .pu-motivo { font-size: 14px; padding: 6px 10px; border-left: 4px solid var(--ka-ragiona); background: var(--ka-ragiona-chiaro); border-radius: 0 8px 8px 0; margin: 6px 0; }
.lz-${COMPONENTE} .pu-scheda { font-size: 14px; display: grid; gap: 2px; margin: 4px 0; }
`;

// ------------------------------------------------------------------ logica (pura)

export function riempi(modello, valori = {}) {
  if (typeof modello !== "string") throw new Error(`testo mancante nello scenario (${modello})`);
  return modello.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in valori)) throw new Error(`segnaposto {${k}} senza valore`);
    return String(valori[k]);
  });
}
export function leadDi(sc, id) {
  const l = sc.lead.find((x) => x.id === id);
  if (!l) throw new Error(`lead sconosciuto: ${id}`);
  return l;
}
/** Valore 0..1 di ogni criterio per un lead (regole dello scenario). */
export function valoriCriteri(sc, lead) {
  const R = sc.regole;
  const settore = R.settori[lead.settore];
  if (!settore) throw new Error(`settore sconosciuto: ${lead.settore}`);
  const dim = R.fasce_dimensione.find((f) => f.fino_a === undefined || lead.dipendenti <= f.fino_a).valore;
  const comp = Math.min(1, (lead.visite + R.comportamento.peso_download * lead.download) / R.comportamento.pieno_a);
  const ruolo = R.valore_ruolo[lead.livello_ruolo];
  if (ruolo === undefined) throw new Error(`livello di ruolo sconosciuto: ${lead.livello_ruolo}`);
  return { settore: settore.prioritario ? R.valore_settore.prioritario : R.valore_settore.altro, dimensione: dim, comportamento: comp, ruolo };
}
/** Contributi (punti) dei criteri al punteggio 0-100: la loro somma arrotondata e' il punteggio delle regole. */
export function contributi(sc, pesi, lead) {
  const v = valoriCriteri(sc, lead);
  const totale = sc.criteri.reduce((n, c) => n + Number(pesi[c.id] || 0), 0);
  return sc.criteri.map((c) => ({ id: c.id, punti: totale === 0 ? 0 : (100 * Number(pesi[c.id] || 0) * v[c.id]) / totale, valore: v[c.id] }));
}
export function punteggioRegole(sc, pesi, lead) {
  return Math.round(contributi(sc, pesi, lead).reduce((n, c) => n + c.punti, 0));
}
export function fascia(punti, alta, media) {
  if (punti >= alta) return "alta";
  if (punti >= media) return "media";
  return "bassa";
}
/** Un metodo «indovina» un lead se da' Alta a chi e' diventato cliente e non la da' agli altri. */
function indovinati(righe, chiave) { return righe.filter((r) => (r[chiave] === "alta") === r.cliente).length; }

export function calcola(sc, s) {
  const righe = sc.lead.map((ld) => {
    const regole = punteggioRegole(sc, s.pesi, ld);
    const vaghe = ld.llm.vaghe.punti[0], espl = ld.llm.esplicite.punti[0];
    const mista = ld.llm.esplicite.fonte.tipo === "nota" ? espl : regole;
    const f = (p) => fascia(p, s.soglia_alta, s.soglia_media);
    return {
      id: ld.id, regole, fReg: f(regole), vaghe, fVaghe: f(vaghe), espl, fEspl: f(espl), mista, fMista: f(mista),
      disaccordo: f(regole) !== f(espl), fonte: ld.llm.esplicite.fonte.tipo, cliente: Boolean(ld.cliente),
    };
  });
  return { righe, accordo: { regole: indovinati(righe, "fReg"), vaghe: indovinati(righe, "fVaghe"), esplicite: indovinati(righe, "fEspl"), mista: indovinati(righe, "fMista"), totale: righe.length } };
}
/** Che cosa mostra il binario di sotto: nascosto, modello (vaghe | esplicite) o mista. */
export function binarioSotto(s) {
  if (s.passo === "mista") return "mista";
  if (s.llm === "nascosto") return "nascosto";
  if (!["vaghe", "esplicite"].includes(s.llm)) throw new Error(`llm sconosciuto: ${s.llm}`);
  return s.llm;
}
export function punteggioSotto(r, tipo) {
  return { vaghe: r.vaghe, esplicite: r.espl, mista: r.mista }[tipo];
}
export function testoFonte(sc, lead) {
  const f = lead.llm.esplicite.fonte;
  const T = sc.testi;
  if (f.tipo === "scheda") return riempi(T.fonte_scheda, { testo: f.testo });
  if (f.tipo === "nota") return riempi(T.fonte_nota, { testo: f.testo });
  if (f.tipo === "nessuna") return T.fonte_nessuna;
  throw new Error(`tipo di fonte sconosciuto: ${f.tipo}`);
}
/** Riscontro del «Decidi tu» (confronto): per ogni disaccordo, la marcatura e' giusta? Risposta costante = nessun punto. */
export function verifica(sc, s) {
  const T = sc.testi;
  const calc = calcola(sc, s);
  const righe = calc.righe.filter((r) => r.disaccordo).map((r) => {
    const ld = leadDi(sc, r.id);
    const atteso = r.fonte === "nessuna" ? "inventa" : "aiuta";
    const scelto = s.marcature[r.id];
    let esito, classe;
    if (!scelto) { esito = "manca"; classe = "manca"; } else if (scelto === atteso) { esito = `${atteso}_ok`; classe = "ok"; } else { esito = `${scelto}_no`; classe = "no"; }
    return { id: r.id, atteso, scelto: scelto || null, classe, testo: riempi(T[`ver_${esito}`], { nome: ld.nome }) };
  });
  const scelte = righe.map((r) => r.scelto);
  const costante = righe.length > 1 && scelte.every((x) => x && x === scelte[0]);
  const giusti = costante ? 0 : righe.filter((r) => r.classe === "ok").length;
  const sintesi = costante ? T.ver_costante : giusti === righe.length ? T.ver_tutto : giusti === 1 ? riempi(T.ver_sintesi_1, { totale: righe.length }) : riempi(T.ver_sintesi, { giusti, totale: righe.length });
  return { righe, giusti, totale: righe.length, sintesi, costante };
}
/** Esito del passo (riga della banda e della finestra 4). */
export function esitoPasso(sc, s) {
  const T = sc.testi;
  const calc = calcola(sc, s);
  const r = calc.righe.find((x) => x.id === s.lead);
  const ld = leadDi(sc, s.lead);
  const E = sc.etichette;
  if (s.passo === "regole") return riempi(T.esito_regole, { nome: ld.nome, n: r.regole, fascia: E[r.fReg].toLowerCase() });
  if (s.passo === "vaghe" || (s.passo === "criteri" && !s.cinque)) {
    if (s.llm === "nascosto") return riempi(T.esito_regole, { nome: ld.nome, n: r.regole, fascia: E[r.fReg].toLowerCase() });
    const v = calc.righe.map((x) => punteggioSotto(x, s.llm));
    return riempi(T.esito_vaghe, { min: Math.min(...v), max: Math.max(...v) });
  }
  if (s.passo === "criteri") {
    const p = ld.llm[s.llm === "nascosto" ? "vaghe" : s.llm].punti;
    return riempi(T.esito_cinque, { nome: ld.nome, min: Math.min(...p), max: Math.max(...p), scarto: Math.max(...p) - Math.min(...p) });
  }
  if (s.passo === "confronto") {
    const dis = calc.righe.filter((x) => x.disaccordo);
    return riempi(T.esito_confronto, { n: dis.length, marcati: dis.filter((x) => s.marcature[x.id]).length });
  }
  return riempi(T.esito_mista, { regole: calc.accordo.regole, mista: calc.accordo.mista, tot: calc.accordo.totale });
}

// ------------------------------------------------------------------ geometria (pura)

export const FORMATI = {
  unico: {
    vb: { w: 600, h: 440 },
    scheda: { x: 8, y: 32, w: 236, h: 162, riga0: 109, passo: 17, barra_x: 132, barra_w: 70 },
    bilancia: { x0: 258, x1: 592, y_testa: 50, y_barra: 58, h_barra: 22, y_fasce: 86, h_fasce: 8, y_tacche: 110, y_riga1: 134, y_riga2: 170 },
    binari: { x0: 124, x1: 584, y1: 256, y2: 338, alto: 62, r: 9, etichetta_x: 12 },
    banda: { x: 8, y: 396, w: 584, h: 40 },
  },
};
const F = FORMATI.unico;
export const VIEWBOX = F.vb;
export function sceltaFormato() { return "unico"; }
export const xBilancia = (p) => F.bilancia.x0 + ((F.bilancia.x1 - F.bilancia.x0) * Math.max(0, Math.min(100, p))) / 100;
export const xBinario = (p) => F.binari.x0 + ((F.binari.x1 - F.binari.x0) * Math.max(0, Math.min(100, p))) / 100;
/**
 * Pallini su un binario senza sovrapposizioni (sciame deterministico): in ordine di punteggio, ogni pallino prende il
 * primo posto libero fra la sua x esatta su tre file (0, sopra, sotto) e poi spostamenti laterali crescenti.
 */
export function disponi(punti, r = F.binari.r) {
  const d = 2 * r + 2;
  const file = [0, -d, d];
  const ordine = punti.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p || a.i - b.i);
  const posti = [];
  const out = new Array(punti.length);
  const libero = (x, y) => posti.every((q) => Math.hypot(q.x - x, q.y - y) >= d - 0.01);
  for (const { p, i } of ordine) {
    const x0 = xBinario(p);
    let scelto = null;
    for (let k = 0; k < 40 && !scelto; k++) {
      const spost = k === 0 ? [0] : [k * (r + 1), -k * (r + 1)];
      for (const dx of spost) {
        const x = Math.max(F.binari.x0 + r, Math.min(F.binari.x1 - r, x0 + dx));
        for (const dy of file) if (!scelto && libero(x, dy)) scelto = { x, y: dy };
      }
    }
    if (!scelto) throw new Error("disponi: troppi pallini sul binario");
    posti.push(scelto);
    out[i] = scelto;
  }
  return out;
}
export function limiti() {
  return {
    banda: { max: F.banda.w - 24, righe: 2, px: PX.testo },
    nome: { max: F.scheda.w - 16, px: PX.nome },
    riga_scheda: { max: F.scheda.w - 16, px: PX.testo },
    criterio: { max: F.scheda.barra_x - F.scheda.x - 12, px: PX.testo },
    riga_bilancia: { max: F.bilancia.x1 - F.bilancia.x0, px: PX.testo },
    etichetta_binario: { max: F.binari.x0 - F.binari.etichetta_x - 16, px: PX.nome },
  };
}
export function geometriaEtichette(sc, kit, s) {
  const E = sc.etichette;
  const out = [];
  const box = (r) => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });
  out.push({ id: "titolo", x: 10, y: 22, anchor: "start", testo: E.titolo_scena, px: PX.titolo, grassetto: true });
  sc.criteri.forEach((c, k) => out.push({ id: `cr_${c.id}`, x: F.scheda.x + 8, y: F.scheda.riga0 + k * F.scheda.passo, anchor: "start", testo: c.nome, px: PX.testo, riquadro: box(F.scheda) }));
  out.push({ id: "bil_testa", x: F.bilancia.x0, y: F.bilancia.y_testa - 4, anchor: "start", testo: E.punteggio_regole, px: PX.testo });
  for (const [k, p] of [["t0", 0], ["tm", s.soglia_media], ["ta", s.soglia_alta], ["t100", 100]]) out.push({ id: k, x: xBilancia(p), y: F.bilancia.y_tacche, anchor: p === 0 ? "start" : p === 100 ? "end" : "middle", testo: String(p), px: PX.testo });
  const B = F.binari;
  out.push({ id: "bin_regole", x: B.etichetta_x, y: B.y1 + 5, anchor: "start", testo: E.riga_regole, px: PX.nome, grassetto: true });
  out.push({ id: "bin_sotto", x: B.etichetta_x, y: B.y2 + 5, anchor: "start", testo: binarioSotto(s) === "mista" ? E.riga_mista : E.riga_modello, px: PX.nome, grassetto: true });
  for (const f of ["bassa", "media", "alta"]) {
    const [a, b] = f === "bassa" ? [0, s.soglia_media] : f === "media" ? [s.soglia_media, s.soglia_alta] : [s.soglia_alta, 100];
    out.push({ id: `fascia_${f}`, x: (xBinario(a) + xBinario(b)) / 2, y: B.y1 - B.alto / 2 - 6, anchor: "middle", testo: E[f], px: PX.testo, grassetto: true, larghezza_max: xBinario(b) - xBinario(a) - 4 });
  }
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
  const E = sc.etichette;
  const T = sc.testi;
  const R = kit.regia();
  const C = kit.C;
  const D = kit.DURATE;
  R.inserisciStile(COMPONENTE, STILE);
  const s_ = R.svg, h = R.html, tx = R.testo;
  const coloreFascia = (f) => sc.colori_fascia[f];
  const B = F.binari, BL = F.bilancia, SK = F.scheda;

  const s = { passo: "regole", pesi: { settore: 3, dimensione: 3, comportamento: 3, ruolo: 3 }, soglia_alta: 70, soglia_media: 40, llm: "nascosto", cinque: false, lead: "marco", fonte: false, marcature: {}, verificato: false };
  let pallini = { regole: {}, sotto: {} };

  // ------------------------------------------------ ③ comandi
  const comandi = h("aside", { class: "pannello" });
  const btn = (testo, azione, primario) => h("button", { class: `btn${primario ? " btn-primario" : ""}`, onclick: azione }, testo);
  const segmentato = (titolo, valori, nome, su) => {
    const g = h("div", { class: "segmentato", role: "group", "aria-label": titolo }, ...valori.map((v) => h("button", { "data-v": v, onclick: () => su(v) }, nome(v))));
    return { nodo: h("div", {}, h("h4", {}, titolo), g), g };
  };
  const cursore = (testo, min, max, passo, su) => {
    const val = h("b", {}, "");
    const inp = h("input", { type: "range", min, max, step: passo, "aria-label": testo, oninput: (e) => su(Number(e.target.value)) });
    return { nodo: h("label", { class: "pu-cursore" }, h("span", {}, testo), inp, val), inp, val };
  };
  const selLead = () => {
    const sel = h("select", { class: "scelta", "aria-label": E.lead_scelto, onchange: (e) => scegliLead(e.target.value) }, ...sc.lead.map((l) => h("option", { value: l.id }, l.nome)));
    return { nodo: h("label", { class: "pu-lead" }, h("span", {}, E.lead_scelto), sel), sel };
  };
  const cursoriPesi = Object.fromEntries(sc.criteri.map((c) => [c.id, cursore(c.nome, sc.pesi.min, sc.pesi.max, sc.pesi.passo, (v) => cambia({ pesi: { ...s.pesi, [c.id]: v } }))]));
  const curAlta = cursore(sc.soglia_alta.etichetta, sc.soglia_alta.min, sc.soglia_alta.max, sc.soglia_alta.passo, (v) => cambia({ soglia_alta: Math.max(v, s.soglia_media + sc.soglia_alta.passo) }));
  const curMedia = cursore(sc.soglia_media.etichetta, sc.soglia_media.min, sc.soglia_media.max, sc.soglia_media.passo, (v) => cambia({ soglia_media: Math.min(v, s.soglia_alta - sc.soglia_media.passo) }));
  const curRuoloMista = cursore(E.solo_ruolo, sc.pesi.min, sc.pesi.max, sc.pesi.passo, (v) => cambia({ pesi: { ...s.pesi, ruolo: v } }));
  const segLlm = segmentato(E.modello, ["vaghe", "esplicite"], (v) => E[v], (v) => cambia({ llm: v, cinque: false }));
  const segMarca = segmentato(E.giudizio, ["aiuta", "inventa"], (v) => E[v], (v) => marca(v));
  const sel = { regole: selLead(), vaghe: selLead(), criteri: selLead(), confronto: selLead() };
  const gruppi = {
    regole: h("div", { class: "pu-gruppo" }, h("h4", {}, E.pesi), ...Object.values(cursoriPesi).map((c) => c.nodo), h("h4", {}, E.soglie), curAlta.nodo, curMedia.nodo, sel.regole.nodo),
    vaghe: h("div", { class: "pu-gruppo" }, sel.vaghe.nodo),
    criteri: h("div", { class: "pu-gruppo" }, segLlm.nodo, btn(E.cinque_volte, () => cinqueVolte(), true), sel.criteri.nodo),
    confronto: h("div", { class: "pu-gruppo" }, sel.confronto.nodo, btn(E.da_dove, () => daDove(), true), segMarca.nodo, btn(E.controlla, () => controlla())),
    mista: h("div", { class: "pu-gruppo" }, curRuoloMista.nodo),
  };
  comandi.append(h("h3", {}, E.titolo_comandi), ...Object.values(gruppi));

  // ------------------------------------------------ ② scena
  const scena = h("div", { class: "scena" });
  const S = R.scena({ viewBox: F.vb, etichetta: E.descrizione_scena });
  scena.append(S.svg);
  const cam = S.camera;
  const V = {};
  const testoEt = (e, extra = {}) => tx({ x: e.x, y: e.y, "text-anchor": e.anchor, "font-size": e.px, "font-weight": e.grassetto ? 800 : 500, fill: C("inchiostro"), ...extra }, e.testo);
  const geo0 = geometriaEtichette(sc, kit, s);
  const et = (id, extra) => testoEt(geo0.find((e) => e.id === id), extra);
  V.titolo = et("titolo", { fill: C("tenue") });
  // scheda del lead
  V.schedaFondo = s_("rect", { x: SK.x, y: SK.y, width: SK.w, height: SK.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.nome = tx({ x: SK.x + 8, y: SK.y + 22, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, " ");
  V.ruolo = tx({ x: SK.x + 8, y: SK.y + 40, "font-size": PX.testo, fill: C("tenue") }, " ");
  V.azienda = tx({ x: SK.x + 8, y: SK.y + 57, "font-size": PX.testo, fill: C("tenue") }, " ");
  V.criteri = sc.criteri.map((c, k) => {
    const y = SK.riga0 + k * SK.passo;
    const fondo = s_("rect", { x: SK.barra_x, y: y - 10, width: SK.barra_w, height: 10, rx: 3, fill: C("neutro", "chiaro") });
    const barra = s_("rect", { x: SK.barra_x, y: y - 10, width: 0, height: 10, rx: 3, fill: C(c.ruolo) });
    const peso = tx({ x: SK.x + SK.w - 8, y, "text-anchor": "end", "font-size": PX.testo, "font-weight": 800, fill: C(c.ruolo, "testo") }, " ");
    const g = s_("g", {}, et(`cr_${c.id}`, { fill: C(c.ruolo, "testo") }), fondo, barra, peso);
    return { id: c.id, g, barra, peso, y };
  });
  V.nota = tx({ x: SK.x + 8, y: SK.y + SK.h - 12, "font-size": PX.testo, "font-weight": 600, fill: C("ragiona", "testo") }, " ");
  V.gScheda = s_("g", {}, V.schedaFondo, V.nome, V.ruolo, V.azienda, ...V.criteri.map((x) => x.g), V.nota);
  // bilancia
  V.bilTesta = et("bil_testa", { fill: C("tenue") });
  V.numero = tx({ x: BL.x1, y: BL.y_testa, "text-anchor": "end", "font-size": PX.numero, "font-weight": 800, fill: C("inchiostro") }, "0");
  V.fasciaNome = tx({ x: BL.x1 - 60, y: BL.y_testa - 4, "text-anchor": "end", "font-size": PX.nome, "font-weight": 800, fill: C("tenue") }, " ");
  V.barraFondo = s_("rect", { x: BL.x0, y: BL.y_barra, width: BL.x1 - BL.x0, height: BL.h_barra, rx: 6, fill: C("neutro", "chiaro") });
  V.segmenti = sc.criteri.map((c) => s_("rect", { x: BL.x0, y: BL.y_barra, width: 0, height: BL.h_barra, fill: C(c.ruolo), stroke: C("carta"), "stroke-width": 1 }));
  V.fasce = ["bassa", "media", "alta"].map((f) => s_("rect", { x: BL.x0, y: BL.y_fasce, width: 0, height: BL.h_fasce, fill: C(coloreFascia(f)) }));
  V.tacche = { tm: et("tm", { fill: C("tenue") }), ta: et("ta", { fill: C("tenue") }) };
  V.riga1 = tx({ x: BL.x0, y: BL.y_riga1, "font-size": PX.testo, "font-weight": 600, fill: C("ragiona", "testo") }, " ");
  V.riga2 = tx({ x: BL.x0, y: BL.y_riga2, "font-size": PX.testo, "font-weight": 600, fill: C("ragiona", "testo") }, " ");
  V.puntini = s_("g", {});
  V.gBilancia = s_("g", {}, V.bilTesta, V.fasciaNome, V.numero, V.barraFondo, ...V.segmenti, ...V.fasce, et("t0", { fill: C("tenue") }), V.tacche.tm, V.tacche.ta, et("t100", { fill: C("tenue") }), V.riga1, V.riga2, V.puntini);
  // binari
  const fondoBinario = (y) => ["bassa", "media", "alta"].map((f) => s_("rect", { x: B.x0, y: y - B.alto / 2, width: 0, height: B.alto, fill: C(coloreFascia(f), "chiaro") }));
  V.fondi1 = fondoBinario(B.y1);
  V.fondi2 = fondoBinario(B.y2);
  V.nomiFasce = ["bassa", "media", "alta"].map((f) => tx({ x: 0, y: B.y1 - B.alto / 2 - 6, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C(coloreFascia(f), "testo") }, E[f]));
  V.etRegole = et("bin_regole");
  V.etSotto = tx({ x: B.etichetta_x, y: B.y2 + 5, "font-size": PX.nome, "font-weight": 800, fill: C("inchiostro") }, E.riga_modello);
  V.contaRegole = tx({ x: B.etichetta_x, y: B.y1 + 23, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, " ");
  V.contaSotto = tx({ x: B.etichetta_x, y: B.y2 + 23, "font-size": PX.testo, "font-weight": 700, fill: C("ok", "testo") }, " ");
  V.nascosto = tx({ x: (B.x0 + B.x1) / 2, y: B.y2 + 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 600, fill: C("tenue") }, E.modello_nascosto);
  V.linee = s_("g", {});
  V.gPall1 = s_("g", {});
  V.gPall2 = s_("g", {});
  V.gBinari = s_("g", {}, ...V.fondi1, ...V.fondi2, ...V.nomiFasce, V.etRegole, V.etSotto, V.contaRegole, V.contaSotto, V.nascosto, V.linee, V.gPall1, V.gPall2);
  V.filo = s_("path", { d: "M0,0", fill: "none", stroke: C("ragiona"), "stroke-width": 3, opacity: 0 });
  V.segnoFonte = s_("g", { opacity: 0 });
  // banda
  V.bandaFondo = s_("rect", { x: F.banda.x, y: F.banda.y, width: F.banda.w, height: F.banda.h, rx: 12, fill: C("carta"), stroke: C("linea"), "stroke-width": 1.5 });
  V.bandaTesto = s_("g", {});
  cam.append(V.titolo, V.gScheda, V.gBilancia, V.gBinari, V.filo, V.segnoFonte, V.bandaFondo, V.bandaTesto);

  // pallini dei 10 lead, uno per binario
  const nuovoPallino = (ld, g) => {
    const cerchio = s_("circle", { cx: 0, cy: 0, r: B.r, fill: C("neutro", "testo"), stroke: C("carta"), "stroke-width": 1.5 });
    const anello = s_("circle", { cx: 0, cy: 0, r: B.r + 4, fill: "none", stroke: C("inchiostro"), "stroke-width": 2.5, opacity: 0 });
    const segno = tx({ x: 0, y: 5, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("carta") }, " ");
    const p = s_("g", {}, anello, cerchio, segno);
    R.cliccabile(p, riempi(T.apri_lead, { nome: ld.nome }), () => scegliLead(ld.id));
    R.posiziona(p, { x: B.x0 + B.r + 4, y: g === V.gPall1 ? B.y1 : B.y2 });
    g.append(p);
    return { g: p, cerchio, anello, segno };
  };
  for (const ld of sc.lead) { pallini.regole[ld.id] = nuovoPallino(ld, V.gPall1); pallini.sotto[ld.id] = nuovoPallino(ld, V.gPall2); }

  const destra = h("aside", { class: "pannello destra" });
  radice.replaceChildren(h("div", { class: `banco lz-${COMPONENTE}` }, comandi, scena, destra));

  // ------------------------------------------------ disegno
  function scriviBanda(testo, classe) {
    V.bandaTesto.replaceChildren();
    const ruolo = { ok: "ok", avviso: "avviso", male: "errore", neutro: "tenue" }[classe || "neutro"];
    V.bandaFondo.style.setProperty("stroke", !classe || classe === "neutro" ? C("linea") : C(ruolo));
    const L = limiti().banda;
    const righe = kit.aCapoPx(testo, L.px, L.max, { grassetto: true }).slice(0, L.righe);
    V.bandaTesto.append(tx({ x: F.banda.x + 12, y: F.banda.y + (righe.length === 1 ? 25 : 17), "font-size": L.px, "font-weight": 700, fill: C(ruolo, "testo") }, righe));
  }
  const muovi = (el, verso, animato) => (animato ? R.trasforma(el, verso, { durata: D.lunga, curva: kit.CURVE.muove }) : (Object.entries(verso).forEach(([k, v]) => el.style.setProperty(k, String(v))), Promise.resolve(true)));
  function disegnaScheda(ld, animato) {
    const L = limiti();
    V.nome.textContent = ld.nome;
    V.ruolo.textContent = ld.ruolo;
    V.azienda.textContent = `${ld.azienda} · ${riempi(T.dipendenti, { n: ld.dipendenti })}`;
    if (kit.larghezzaStimata(V.azienda.textContent, L.riga_scheda.px) > L.riga_scheda.max) V.azienda.textContent = ld.azienda;
    const cont = contributi(sc, s.pesi, ld);
    V.criteri.forEach((c, k) => {
      c.peso.textContent = `×${s.pesi[c.id]}`;
      muovi(c.barra, { width: `${(SK.barra_w * cont[k].valore).toFixed(1)}px` }, animato);
    });
    V.nota.textContent = ld.nota ? E.nota_presente : E.nota_assente;
    V.nota.setAttribute("fill", ld.nota ? C("ragiona", "testo") : C("tenue"));
  }
  function disegnaBilancia(ld, animato) {
    const cont = contributi(sc, s.pesi, ld);
    let x = BL.x0;
    const w = BL.x1 - BL.x0;
    cont.forEach((c, k) => {
      const lw = (w * c.punti) / 100;
      muovi(V.segmenti[k], { x: `${x.toFixed(1)}px`, width: `${lw.toFixed(1)}px` }, animato);
      x += lw;
    });
    const punti = punteggioRegole(sc, s.pesi, ld);
    const f = fascia(punti, s.soglia_alta, s.soglia_media);
    const da = Number(V.numero.textContent) || 0;
    if (animato) R.contatore(V.numero, da, punti, { durata: D.lunga }); else V.numero.textContent = String(punti);
    V.fasciaNome.textContent = E[f];
    V.fasciaNome.setAttribute("fill", C(coloreFascia(f), "testo"));
    const lim = [[0, s.soglia_media], [s.soglia_media, s.soglia_alta], [s.soglia_alta, 100]];
    lim.forEach(([a, b], k) => {
      muovi(V.fasce[k], { x: `${xBilancia(a).toFixed(1)}px`, width: `${(xBilancia(b) - xBilancia(a)).toFixed(1)}px` }, animato);
      muovi(V.fondi1[k], { x: `${xBinario(a).toFixed(1)}px`, width: `${(xBinario(b) - xBinario(a)).toFixed(1)}px` }, animato);
      muovi(V.fondi2[k], { x: `${xBinario(a).toFixed(1)}px`, width: `${(xBinario(b) - xBinario(a)).toFixed(1)}px` }, animato);
      V.nomiFasce[k].setAttribute("x", ((xBinario(a) + xBinario(b)) / 2).toFixed(1));
    });
    V.tacche.tm.setAttribute("x", xBilancia(s.soglia_media).toFixed(1));
    V.tacche.tm.textContent = String(s.soglia_media);
    V.tacche.ta.setAttribute("x", xBilancia(s.soglia_alta).toFixed(1));
    V.tacche.ta.textContent = String(s.soglia_alta);
  }
  /** Righe del modello nella bilancia: un puntino (il voto) o cinque (i tentativi), per il lead scelto e il suo gemello. */
  function disegnaRighe() {
    V.puntini.replaceChildren();
    const ld = leadDi(sc, s.lead);
    const tipo = s.llm === "nascosto" ? null : s.llm;
    const righe = [ld];
    if (s.passo === "criteri" && sc.gemelli[ld.id]) righe.push(leadDi(sc, sc.gemelli[ld.id]));
    V.riga1.textContent = " ";
    V.riga2.textContent = " ";
    if (!tipo || s.passo === "mista") return [];
    const nodi = [];
    righe.forEach((l, k) => {
      const testo = k === 0 ? V.riga1 : V.riga2;
      const y = (k === 0 ? BL.y_riga1 : BL.y_riga2) + 14;
      const p = l.llm[tipo].punti;
      if (s.cinque) testo.textContent = riempi(E.riga_tentativi, { nome: l.nome, min: Math.min(...p), max: Math.max(...p) });
      else if (s.passo === "criteri") testo.textContent = riempi(E.riga_senza, { nome: l.nome });
      else testo.textContent = riempi(E.riga_uno, { nome: l.nome, n: p[0] });
      const quanti = s.cinque ? p.length : s.passo === "criteri" ? 0 : 1;
      V.puntini.append(s_("line", { x1: BL.x0, x2: BL.x1, y1: y, y2: y, stroke: C("linea"), "stroke-width": 1.5 }));
      for (let j = 0; j < quanti; j++) {
        const f = fascia(p[j], s.soglia_alta, s.soglia_media);
        const pt = s_("circle", { cx: 0, cy: 0, r: 6, fill: C(coloreFascia(f), "testo"), stroke: C("carta"), "stroke-width": 1.5 });
        R.posiziona(pt, { x: xBilancia(p[j]), y });
        V.puntini.append(pt);
        nodi.push({ pt, x: xBilancia(p[j]), y });
      }
    });
    return nodi;
  }
  function disegnaBinari(animato) {
    const calc = calcola(sc, s);
    const tipo = binarioSotto(s);
    const pos1 = disponi(calc.righe.map((r) => r.regole));
    const pos2 = tipo === "nascosto" ? null : disponi(calc.righe.map((r) => punteggioSotto(r, tipo)));
    V.etSotto.textContent = tipo === "mista" ? E.riga_mista : E.riga_modello;
    V.nascosto.setAttribute("opacity", tipo === "nascosto" ? "1" : "0");
    V.linee.replaceChildren();
    const mostraCliente = s.passo === "mista";
    calc.righe.forEach((r, i) => {
      for (const [quale, pos, f] of [["regole", pos1, r.fReg], ["sotto", pos2, tipo === "nascosto" ? null : r[{ vaghe: "fVaghe", esplicite: "fEspl", mista: "fMista" }[tipo]]]]) {
        const p = pallini[quale][r.id];
        if (!pos) { p.g.setAttribute("opacity", "0"); p.g.setAttribute("display", "none"); R.posiziona(p.g, { x: B.x0 + B.r + 4, y: B.y2 }); continue; }
        p.g.setAttribute("opacity", "1");
        p.g.removeAttribute("display");
        const y = (quale === "regole" ? B.y1 : B.y2) + pos[i].y;
        const verso = { transform: `translate(${pos[i].x.toFixed(1)}px, ${y.toFixed(1)}px)` };
        if (animato) R.trasforma(p.g, verso, { durata: D.lunga, curva: kit.CURVE.muove }); else p.g.style.setProperty("transform", verso.transform);
        const colore = C(coloreFascia(f), "testo");
        if (animato) R.trasforma(p.cerchio, { fill: colore }, { durata: D.media }); else p.cerchio.style.setProperty("fill", colore);
        // anello: lead scelto (inchiostro) o, dopo «Controlla», esito della marcatura (ok / errore); lettera della marcatura
        const marcato = quale === "sotto" && s.passo === "confronto" ? s.marcature[r.id] : null;
        const esitoMarca = marcato && s.verificato ? (verifica(sc, s).righe.find((q) => q.id === r.id) || {}).classe : null;
        p.anello.setAttribute("opacity", r.id === s.lead || esitoMarca ? "1" : "0");
        p.anello.setAttribute("stroke", esitoMarca === "ok" ? C("ok") : esitoMarca === "no" ? C("errore") : C("inchiostro"));
        p.segno.textContent = mostraCliente && r.cliente ? "✓" : marcato ? E[`marcato_${marcato}`] : " ";
      }
      // disaccordi: linea tratteggiata fra i due pallini dello stesso lead
      if (s.passo === "confronto" && pos2 && r.disaccordo) {
        const y1 = B.y1 + pos1[i].y + B.r, y2 = B.y2 + pos2[i].y - B.r;
        const marcato = s.marcature[r.id];
        const linea = s_("line", { x1: pos1[i].x, y1, x2: pos2[i].x, y2, stroke: C("avviso"), "stroke-width": 2.5, "stroke-dasharray": "6 4" });
        V.linee.append(linea);
        if (marcato) linea.setAttribute("stroke-dasharray", "none");
      }
    });
    if (s.passo === "mista") {
      V.contaRegole.textContent = riempi(E.indovina, { n: calc.accordo.regole, tot: calc.accordo.totale });
      V.contaSotto.textContent = riempi(E.indovina, { n: calc.accordo.mista, tot: calc.accordo.totale });
    } else { V.contaRegole.textContent = " "; V.contaSotto.textContent = " "; }
    return { pos1, pos2, calc };
  }
  function disegnaDestra() {
    const ld = leadDi(sc, s.lead);
    const figli = [h("h3", {}, E.titolo_destra)];
    if (s.passo === "confronto" && s.verificato) {
      const v = verifica(sc, s);
      figli.push(h("div", { class: `esito-scheda ${v.giusti === v.totale ? "ok" : "avviso"}`, "aria-live": "polite" }, h("div", {}, v.sintesi)));
      figli.push(h("div", { class: "pu-righe" }, ...v.righe.map((r) => h("div", { class: r.classe }, r.testo))));
    } else figli.push(h("div", { class: "esito-scheda neutro", "aria-live": "polite" }, h("div", {}, esitoPasso(sc, s))));
    figli.push(h("h4", {}, ld.nome), h("div", { class: "pu-scheda" },
      h("div", {}, `${ld.ruolo} · ${ld.azienda}`),
      h("div", {}, `${E.settore}: ${sc.regole.settori[ld.settore].nome}`),
      h("div", {}, `${E.dimensione}: ${riempi(T.dipendenti, { n: ld.dipendenti })}`),
      h("div", {}, `${E.comportamento}: ${riempi(T.comportamento, { visite: ld.visite, download: ld.download })}`),
      h("div", {}, `${E.ruolo}: ${sc.livelli_ruolo[ld.livello_ruolo]}`),
      h("div", {}, `${E.nota}: ${ld.nota || T.nessuna_nota}`)));
    if (s.llm !== "nascosto" && s.passo !== "mista") {
      figli.push(h("h4", {}, E.motivazione), h("div", { class: "pu-motivo" }, ld.llm[s.llm].motivazione));
      figli.push(h("p", { class: "pu-scheda" }, s.llm === "vaghe" ? T.nota_vaghe : T.nota_esplicite));
      if (s.passo === "confronto" && s.fonte) figli.push(h("div", { class: "pu-motivo" }, testoFonte(sc, ld)));
    }
    if (s.passo === "mista") figli.push(h("p", { class: "pu-scheda" }, T.nota_mista), h("p", { class: "pu-scheda" }, T.spiega_calibrazione), h("p", { class: "pu-scheda" }, ld.cliente ? T.cliente_si : T.cliente_no));
    destra.replaceChildren(...figli);
  }
  function aggiornaComandi() {
    for (const [p, g] of Object.entries(gruppi)) g.classList.toggle("nascosto", p !== s.passo);
    for (const [id, c] of Object.entries(cursoriPesi)) { c.inp.value = String(s.pesi[id]); c.val.textContent = String(s.pesi[id]); }
    curAlta.inp.value = String(s.soglia_alta); curAlta.val.textContent = String(s.soglia_alta);
    curMedia.inp.value = String(s.soglia_media); curMedia.val.textContent = String(s.soglia_media);
    curRuoloMista.inp.value = String(s.pesi.ruolo); curRuoloMista.val.textContent = String(s.pesi.ruolo);
    for (const x of Object.values(sel)) x.sel.value = s.lead;
    segLlm.g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.llm)));
    segMarca.g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s.marcature[s.lead])));
  }
  function disegna(animato) {
    if (!animato) R.annulla();
    V.filo.setAttribute("opacity", "0");
    V.segnoFonte.setAttribute("opacity", "0");
    const ld = leadDi(sc, s.lead);
    disegnaScheda(ld, animato);
    disegnaBilancia(ld, animato);
    disegnaRighe();
    const b = disegnaBinari(animato);
    const classe = s.passo === "confronto" && s.verificato ? (verifica(sc, s).giusti === verifica(sc, s).totale ? "ok" : "avviso") : "neutro";
    scriviBanda(s.passo === "confronto" && s.verificato ? verifica(sc, s).sintesi : esitoPasso(sc, s), classe);
    aggiornaComandi();
    disegnaDestra();
    return b;
  }

  // ------------------------------------------------ azioni
  function cambia(diff) {
    R.annulla();
    const llmPrima = s.llm;
    Object.assign(s, diff);
    s.fonte = false;
    disegna(true);
    if (diff.llm && diff.llm !== llmPrima) entraModello();
  }
  function scegliLead(id) {
    leadDi(sc, id);
    R.annulla();
    s.lead = id;
    s.fonte = false;
    disegna(true);
    R.pulsa(V.gScheda, { scala: 1.02 });
  }
  /** Il modello vota: i pallini del binario di sotto scendono dall'alto uno dopo l'altro e si ammucchiano. */
  function entraModello() {
    const tipo = binarioSotto(s);
    if (tipo === "nascosto") return;
    sc.lead.forEach((ld, i) => {
      const p = pallini.sotto[ld.id];
      R.anima(p.cerchio, [{ opacity: 0, translate: "0px -60px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.lunga, ritardo: i * D.breve * 0.6, curva: kit.CURVE.rimbalzo });
    });
  }
  async function cinqueVolte() {
    R.annulla();
    s.cinque = true;
    if (s.llm === "nascosto") s.llm = "vaghe";
    disegna(false);
    const nodi = [...V.puntini.querySelectorAll("circle")];
    const ld = leadDi(sc, s.lead);
    const da = { x: SK.x + SK.w, y: SK.y + 30 };
    // i puntini partono dalla scheda e cadono sulla riga, uno alla volta
    const posti = nodi.map((pt) => { const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(pt.style.transform); return { x: Number(m[1]), y: Number(m[2]) }; });
    nodi.forEach((pt) => pt.setAttribute("opacity", "0"));
    for (let j = 0; j < nodi.length; j++) {
      const a = posti[j];
      const tr = kit.tracciato([{ cubica: [da, { x: da.x + 40, y: da.y - 30 }, { x: a.x, y: a.y - 50 }, a] }]);
      R.posiziona(nodi[j], da);
      nodi[j].setAttribute("opacity", "1");
      if (!(await R.viaggia(nodi[j], tr, { durata: D.viaggio * 0.6 }))) return;
    }
    // parentesi dello scarto sotto ogni riga
    const righe = [ld];
    if (sc.gemelli[ld.id]) righe.push(leadDi(sc, sc.gemelli[ld.id]));
    righe.forEach((l, k) => {
      const p = l.llm[s.llm].punti;
      const y = (k === 0 ? BL.y_riga1 : BL.y_riga2) + 24;
      const x1 = xBilancia(Math.min(...p)), x2 = xBilancia(Math.max(...p));
      const g = s_("g", {}, s_("path", { d: `M${x1},${y - 4} L${x1},${y} L${x2},${y} L${x2},${y - 4}`, fill: "none", stroke: C("ragiona"), "stroke-width": 2 }));
      V.puntini.append(g);
      R.anima(g, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media });
    });
    scriviBanda(esitoPasso(sc, s), "neutro");
    disegnaDestra();
  }
  async function daDove() {
    R.annulla();
    s.fonte = true;
    const b = disegna(false);
    const ld = leadDi(sc, s.lead);
    const i = sc.lead.findIndex((x) => x.id === ld.id);
    const f = ld.llm.esplicite.fonte.tipo;
    const da = b.pos2 ? { x: b.pos2[i].x, y: B.y2 + b.pos2[i].y - B.r } : { x: (B.x0 + B.x1) / 2, y: B.y2 };
    let a;
    if (f === "nota") a = { x: SK.x + SK.w - 12, y: SK.y + SK.h - 14 };
    else if (f === "scheda") a = { x: SK.x + SK.w - 4, y: SK.riga0 + 1.5 * SK.passo - 5 };
    else a = { x: SK.x + 50, y: SK.y + SK.h + 2 };
    const d = `M${da.x.toFixed(1)},${da.y.toFixed(1)} C${da.x.toFixed(1)},${(da.y - 60).toFixed(1)} ${(a.x + 80).toFixed(1)},${(a.y + 30).toFixed(1)} ${a.x.toFixed(1)},${a.y.toFixed(1)}`;
    V.filo.setAttribute("d", d);
    V.filo.setAttribute("stroke", C(f === "nessuna" ? "errore" : "ragiona"));
    V.filo.setAttribute("stroke-dasharray", f === "nessuna" ? "6 5" : "none");
    V.filo.setAttribute("opacity", "1");
    const lung = kit.tracciato([{ cubica: [da, { x: da.x, y: da.y - 60 }, { x: a.x + 80, y: a.y + 30 }, a] }]).lunghezza;
    if (f !== "nessuna" && !(await R.traccia(V.filo, lung, { durata: D.lunga }))) return;
    if (f === "nessuna") {
      if (!(await R.traccia(V.filo, lung, { durata: D.lunga }))) return;
      V.filo.setAttribute("stroke-dasharray", "6 5");
      const w = kit.larghezzaStimata(E.nessuna_fonte, PX.testo, { grassetto: true }) + 16;
      V.segnoFonte.replaceChildren(s_("rect", { x: SK.x, y: a.y + 3, width: w, height: 24, rx: 8, fill: C("errore", "chiaro"), stroke: C("errore"), "stroke-width": 2 }),
        tx({ x: SK.x + w / 2, y: a.y + 20, "text-anchor": "middle", "font-size": PX.testo, "font-weight": 800, fill: C("errore", "testo") }, E.nessuna_fonte));
      V.segnoFonte.setAttribute("opacity", "1");
      await R.scuoti(V.segnoFonte);
    } else if (f === "nota") await R.pulsa(V.nota, { scala: 1.08 });
    else await R.pulsa(V.criteri[1].g, { scala: 1.05 });
  }
  function marca(v) {
    R.annulla();
    s.marcature = { ...s.marcature, [s.lead]: v };
    s.verificato = false;
    disegna(false);
    R.pulsa(pallini.sotto[s.lead].g, { scala: 1.25 });
  }
  async function controlla() {
    R.annulla();
    s.verificato = true;
    disegna(false);
    const v = verifica(sc, s);
    for (const r of v.righe) {
      const p = pallini.sotto[r.id];
      if (r.classe === "no") { if (!(await R.scuoti(p.g, { ampiezza: 5 }))) return; } else if (!(await R.pulsa(p.g, { scala: 1.3 }))) return;
    }
  }

  function applica(stato) {
    const ammessi = Object.keys(s);
    for (const k of Object.keys(stato || {})) if (!ammessi.includes(k)) throw new Error(`stato_animazione: chiave non prevista «${k}»`);
    const nuovo = { ...s, ...(stato || {}) };
    nuovo.pesi = { ...s.pesi, ...((stato && stato.pesi) || {}) };
    nuovo.marcature = { ...((stato && stato.marcature) || {}) };
    if (!PASSI.includes(nuovo.passo)) throw new Error(`stato_animazione: passo sconosciuto «${nuovo.passo}»`);
    if (!["nascosto", "vaghe", "esplicite"].includes(nuovo.llm)) throw new Error(`stato_animazione: llm «${nuovo.llm}»`);
    leadDi(sc, nuovo.lead);
    for (const c of sc.criteri) if (!Number.isInteger(nuovo.pesi[c.id]) || nuovo.pesi[c.id] < sc.pesi.min || nuovo.pesi[c.id] > sc.pesi.max) throw new Error(`stato_animazione: peso ${c.id}`);
    if (!(nuovo.soglia_media < nuovo.soglia_alta)) throw new Error("stato_animazione: soglia media >= alta");
    for (const [k, v] of Object.entries(nuovo.marcature)) { leadDi(sc, k); if (!["aiuta", "inventa"].includes(v)) throw new Error(`stato_animazione: marcatura «${v}»`); }
    Object.assign(s, nuovo);
    disegna(false);
    // ingresso: i pallini delle regole si dispongono sul binario da sinistra, la barra si riempie
    (async () => {
      sc.lead.forEach((ld, i) => R.anima(pallini.regole[ld.id].cerchio, [{ opacity: 0, translate: "-30px 0px" }, { opacity: 1, translate: "0px 0px" }], { durata: D.media, ritardo: i * D.riga }));
      if (binarioSotto(s) !== "nascosto") entraModello();
      await Promise.all(V.segmenti.map((x, k) => R.anima(x, [{ opacity: 0 }, { opacity: 1 }], { durata: D.media, ritardo: k * D.breve })));
    })();
  }

  applica({});
  return {
    applica,
    distruggi() { R.annulla(); },
    _prova: { stato: s, regia: R, cambia, scegliLead, cinqueVolte, daDove, marca, controlla },
  };
}
