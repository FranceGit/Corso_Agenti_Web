"""Esercizio 13 — Officina O7 «Rilasciare senza regressioni»: ricetta con impronta, workflow-cancello, canarino.

Partenza: ricetta con alias mobile («latest»), temperatura 0.7, versione ferma a 1.3.0, impronta vecchia e una chiave;
workflow che parte solo sui .py, valutazione con continue-on-error, rilascio che non aspetta la valutazione,
backend groq con il segreto del repo e nessun timeout; canarino al 50% casuale, senza criteri di arresto, con la
stabile uguale alla candidata. Il correttore legge i file come testo (JSON, YAML con PyYAML) e ricalcola l'impronta con
la STESSA funzione di strumenti/ricetta.py del Codespace (esercizi/officina/agentops.py): nessun workflow viene eseguito.
"""
from __future__ import annotations

from ..motore.contratto import Controllo, Esito, testo
from ..officina import agentops as O
from ..officina import analisi as A
from ..officina import lettura as L
from ..officina.base import EsercizioOfficina, esito_si_no, leggi_materiale

RICETTA, WORKFLOW, RILASCIO = "ricetta.json", ".github/workflows/valuta_agente.yml", "rilascio.json"
ISTRUZIONI = "o7/istruzioni/risposte_lead.md"   # entrano nell'impronta: lo studente non le cambia
PREFISSO_KIT = "officina/o7/"                     # nel repo studente i file stanno qui: i filtri possono nominarli cosi'


def _o(id_: str, it: str, en: str) -> dict:
    return {"id": id_, "testo": testo(it, en)}


def illeggibile(nome: str, errore: str) -> Esito:
    return Esito(False, testo(f"{nome} illeggibile: {errore}.", f"Unreadable {nome}: {errore}."))


def scoperti(evento: dict, percorsi: list[str], prefisso: str) -> list[str]:
    """Percorsi che non farebbero partire il workflow, provando sia la forma nuda sia quella con il prefisso del kit."""
    return [p for p in percorsi if O.percorsi_scoperti(evento, [p]) and O.percorsi_scoperti(evento, [prefisso + p])]


def esito_cancello(dati: dict, comando: str) -> Esito:
    """Il lavoro «valuta» puo' fallire davvero e «rilascia» lo aspetta (riusato dalla tappa 3 dell'esercizio 16)."""
    jobs = O.lavori(dati)
    valuta, rilascia = jobs.get("valuta"), jobs.get("rilascia")
    if valuta is None or rilascia is None:
        return Esito(False, testo("Servono i lavori «valuta» e «rilascia».", "The «valuta» and «rilascia» jobs are needed."))
    problemi_it, problemi_en = [], []
    passi_valuta = [p for p in O.passi(valuta) if comando in str(p.get("run", ""))]
    if not passi_valuta:
        problemi_it.append(f"nessun passo di «valuta» lancia {comando}")
        problemi_en.append(f"no «valuta» step runs {comando}")
    if O.valore_vero(valuta.get("continue-on-error")) or any(O.valore_vero(p.get("continue-on-error")) for p in O.passi(valuta)):
        problemi_it.append("continue-on-error: true in «valuta»")
        problemi_en.append("continue-on-error: true in «valuta»")
    if any("|| true" in str(p.get("run", "")) for p in O.passi(valuta)):
        problemi_it.append("«|| true» su un comando di «valuta»")
        problemi_en.append("«|| true» on a «valuta» command")
    if "valuta" not in O.bisogni(rilascia):
        problemi_it.append("«rilascia» non ha needs: valuta")
        problemi_en.append("«rilascia» has no needs: valuta")
    if not problemi_it:
        return Esito(True, testo("Valutazione rossa = niente rilascio.", "Red evaluation = no release."))
    return Esito(False, testo("Il cancello non chiude: " + "; ".join(problemi_it) + ".",
                              "The gate does not close: " + "; ".join(problemi_en) + "."))


TITOLO = testo('Officina O7 · Rilasciare senza regressioni', 'Workshop O7 · Releasing without regressions')
SOTTOTITOLO = testo("La nuova versione dell'agente che risponde ai lead è pronta, ma la ricetta usa un alias mobile, il workflow non blocca nulla e il canarino parte dal 50% senza criteri di arresto. Metti in sicurezza il rilascio.", 'The new version of the agent that replies to leads is ready, but the recipe uses a moving alias, the workflow blocks nothing and the canary starts at 50% with no stop criteria. Make the release safe.')
CONSEGNA = [
    testo('Leggi il LEGGIMI, la differenza fra le istruzioni 1.3.0 e quelle nuove e il riassunto di GitHub Actions (piano gratuito e rami protetti).', 'Read the LEGGIMI, the difference between the 1.3.0 instructions and the new ones and the GitHub Actions summary (free plan and protected branches).'),
    testo("ricetta.json: modello con nome esatto (niente «latest»), versione salita secondo la regola MAGGIORE.MINORE.CORREZIONE, temperatura 0, nessuna chiave; poi nel Codespace lancia «python strumenti/ricetta.py impronta» e copia l'impronta nel campo «impronta».", 'ricetta.json: model with its exact name (no «latest»), version raised according to the MAJOR.MINOR.PATCH rule, temperature 0, no key; then in the Codespace run «python strumenti/ricetta.py impronta» and copy the fingerprint into the «impronta» field.'),
    testo('valuta_agente.yml: il workflow parte anche quando cambiano ricetta, istruzioni e casi; la valutazione usa il backend finto e può fallire davvero; «rilascia» aspetta «valuta»; timeout breve.', 'valuta_agente.yml: the workflow also starts when recipe, instructions and cases change; the evaluation uses the fake backend and can really fail; «rilascia» waits for «valuta»; short timeout.'),
    testo('rilascio.json: canarino con quota iniziale bassa, assegnazione per lead, criteri di arresto e versione stabile a cui tornare. Prova con «python strumenti/canarino.py» sul registro di richieste illustrativo.', 'rilascio.json: canary with a low initial share, per-lead assignment, stop criteria and a stable version to return to. Try it with «python strumenti/canarino.py» on the illustrative request log.'),
    testo('Rispondi alle 5 scelte e importa il pacchetto di consegna («python strumenti/pacchetto.py o7»).', 'Answer the 5 choices and import the delivery package («python strumenti/pacchetto.py o7»).'),
]
SCELTE = [
    {"id": 'alias_latest', "domanda": testo("Il fornitore aggiorna il modello dietro «latest». Che cosa succede all'impronta della ricetta?", 'The provider updates the model behind «latest». What happens to the recipe fingerprint?'),
     "opzioni": [
        _o('niente', "Niente: il file non cambia, ma l'agente sì", 'Nothing: the file does not change, but the agent does'),
        _o('cambia', 'Cambia da sola al primo avvio', 'It changes by itself at the first start'),
        _o('ci_rossa', 'La CI la ricalcola e fallisce', 'CI recomputes it and fails'),
        _o('rifiuta', "Ollama rifiuta l'alias e si ferma", 'Ollama refuses the alias and stops'),
     ]},
    {"id": 'quale_cifra', "domanda": testo("Le istruzioni nuove aggiungono il campo facoltativo «priorita» all'output e i vecchi campi restano. Quale cifra sale?", 'The new instructions add the optional «priorita» field to the output and the old fields stay. Which digit goes up?'),
     "opzioni": [
        _o('minore', 'La minore: 1.4.0', 'The minor: 1.4.0'),
        _o('correzione', 'La correzione: 1.3.1', 'The patch: 1.3.1'),
        _o('maggiore', 'La maggiore: 2.0.0', 'The major: 2.0.0'),
        _o('nessuna', 'Nessuna: cambiano solo le istruzioni', 'None: only the instructions change'),
     ]},
    {"id": 'privato_free', "domanda": testo('Repo privato con piano Free: che cosa impedisce davvero il rilascio se la valutazione fallisce?', 'Private repo on the Free plan: what really prevents the release if the evaluation fails?'),
     "opzioni": [
        _o('needs', 'Il job «rilascia» con «needs: valuta»', 'The «rilascia» job with «needs: valuta»'),
        _o('rami', 'La protezione del ramo main', 'Protection of the main branch'),
        _o('email', "L'email di notifica di GitHub", "GitHub's notification email"),
        _o('niente', 'Niente: in un repo privato non si può', 'Nothing: it cannot be done in a private repo'),
     ]},
    {"id": 'canarino_rosso', "domanda": testo('Al 5% la candidata supera il criterio di costo medio. Qual è la prima mossa?', 'At 5% the candidate exceeds the average-cost criterion. What is the first move?'),
     "opzioni": [
        _o('indietro', 'Quota a 0: tutti sulla stabile, poi la diagnosi', 'Share to 0: everyone on stable, then the diagnosis'),
        _o('sali', 'Salire al 25% per avere più dati', 'Go up to 25% to get more data'),
        _o('correggi', 'Correggere la ricetta direttamente in produzione', 'Fix the recipe directly in production'),
        _o('cancella', 'Cancellare la ricetta stabile, ormai vecchia', 'Delete the stable recipe, it is old anyway'),
     ]},
    {"id": 'ci_finto', "domanda": testo('Perché nel workflow la valutazione usa il backend finto?', 'Why does the evaluation use the fake backend in the workflow?'),
     "opzioni": [
        _o('ripetibile', 'Esito ripetibile, nessuna chiave, nessun costo', 'Repeatable result, no key, no cost'),
        _o('rete', 'Perché i runner di Actions non hanno rete', 'Because Actions runners have no network'),
        _o('veloce', 'Solo perché è più veloce', 'Only because it is faster'),
        _o('vietato', 'Perché i modelli veri sono vietati in CI', 'Because real models are forbidden in CI'),
     ]},
]
RISPOSTE = {'alias_latest': 'niente', 'quale_cifra': 'minore', 'privato_free': 'needs', 'canarino_rosso': 'indietro', 'ci_finto': 'ripetibile'}
PERCHE_SCELTE = {
    'alias_latest': testo("l'impronta vede solo il file", 'the fingerprint only sees the file'),
    'quale_cifra': testo('campo nuovo compatibile = minore', 'new compatible field = minor'),
    'privato_free': testo('rami protetti: solo repo pubblici sul piano Free', 'protected branches: public repos only on the Free plan'),
    'canarino_rosso': testo('prima si ferma il danno', 'first stop the damage'),
    'ci_finto': testo('nessun segreto nel workflow', 'no secret in the workflow'),
}
NOMI = {
    'modello_esatto': testo('Modello con nome esatto e temperatura 0', 'Model with exact name and temperature 0'),
    'versione_salita': testo('Versione salita nel modo giusto', 'Version raised the right way'),
    'impronta_coerente': testo('Impronta coerente con il contenuto', 'Fingerprint consistent with the content'),
    'nessun_segreto': testo('Nessuna chiave nei tre file', 'No key in the three files'),
    'ci_parte_giusto': testo('Il workflow parte quando cambia la ricetta', 'The workflow starts when the recipe changes'),
    'cancello_attivo': testo('Il cancello blocca davvero', 'The gate really blocks'),
    'ci_finto_breve': testo('CI senza chiavi e con timeout breve', 'CI without keys and with a short timeout'),
    'canarino_quota': testo('Canarino piccolo e stabile per lead', 'Small canary, sticky per lead'),
    'canarino_ritorno': testo('Criteri di arresto e versione a cui tornare', 'Stop criteria and a version to return to'),
    'scelte': testo('Cosa hai trovato (scelte)', 'What you found (choices)'),
}
AIUTI = {
    'modello_esatto': testo('Scrivi il tag preciso, per esempio «qwen2.5:3b»: con «latest» il modello di domani non è quello di oggi. Temperatura 0, come la linea di base.', "Write the precise tag, for example «qwen2.5:3b»: with «latest» tomorrow's model is not today's. Temperature 0, like the baseline."),
    'versione_salita': testo("Campo nuovo e compatibile nell'output: sale la cifra di mezzo.", 'New compatible field in the output: the middle digit goes up.'),
    'impronta_coerente': testo("Rilancia «python strumenti/ricetta.py impronta» dopo l'ultima modifica e copia il valore.", 'Run «python strumenti/ricetta.py impronta» again after the last change and copy the value.'),
    'nessun_segreto': testo('Togli il campo con la chiave: la ricetta nomina la variabile, non il valore.', 'Remove the field with the key: the recipe names the variable, not the value.'),
    'ci_parte_giusto': testo('Nel filtro «paths» servono anche ricetta.json, istruzioni/** e valutazione/** (oppure nessun filtro).', 'The «paths» filter also needs ricetta.json, istruzioni/** and valutazione/** (or no filter).'),
    'cancello_attivo': testo('Nessun «continue-on-error: true» nel job «valuta» (job o passo) e «needs: valuta» nel job «rilascia».', 'No «continue-on-error: true» in the «valuta» job (job or step) and «needs: valuta» in the «rilascia» job.'),
    'ci_finto_breve': testo("ASSISTENTE_BACKEND: finto nell'ambiente del job e «timeout-minutes» entro il limite.", 'ASSISTENTE_BACKEND: finto in the job environment and «timeout-minutes» within the limit.'),
    'canarino_quota': testo('Quota iniziale bassa (entro il limite) e «assegnazione»: «per_lead».', 'Low initial share (within the limit) and «assegnazione»: «per_lead».'),
    'canarino_ritorno': testo('«criteri_arresto» con tasso_errori_max, costo_medio_max_rapporto e passi_medi_max; «stabile» = 1.3.0, «candidata» = la versione della ricetta.', '«criteri_arresto» with tasso_errori_max, costo_medio_max_rapporto and passi_medi_max; «stabile» = 1.3.0, «candidata» = the recipe version.'),
}


class AgentopsRilascio(EsercizioOfficina):
    numero = 13
    id = "officina_agentops_rilascio"
    versione = "1.0"
    unita = "O7"
    titolo = TITOLO
    sottotitolo = SOTTOTITOLO
    consegna = CONSEGNA
    SCELTE = SCELTE
    RISPOSTE = RISPOSTE
    PERCHE_SCELTE = PERCHE_SCELTE
    FILE = [
        {"percorso": RICETTA, "iniziale": "o7/ricetta.iniziale.json", "linguaggio": "json",
         "descrizione": testo("La ricetta dell'agente che risponde ai lead.", "The recipe of the agent that replies to leads.")},
        {"percorso": WORKFLOW, "iniziale": "o7/valuta_agente.iniziale.yml", "linguaggio": "yaml",
         "descrizione": testo("Il workflow di GitHub Actions che valuta e rilascia l'agente.",
                              "The GitHub Actions workflow that evaluates and releases the agent.")},
        {"percorso": RILASCIO, "iniziale": "o7/rilascio.iniziale.json", "linguaggio": "json",
         "descrizione": testo("La configurazione del rilascio canarino.", "The canary release configuration.")},
    ]
    MATERIALE = [
        {"titolo": testo("Cosa fare e dove", "What to do and where"), "percorso": "o7/LEGGIMI.md"},
        {"titolo": testo("Istruzioni: 1.3.0 e nuove, con la differenza", "Instructions: 1.3.0 and new, with the difference"),
         "percorso": "o7/istruzioni_differenza.md"},
        {"titolo": testo("GitHub Actions in breve: piano gratuito, needs, rami protetti", "GitHub Actions in short: free plan, needs, protected branches"),
         "percorso": "o7/actions_in_breve.md"},
        {"titolo": testo("Casi di valutazione e linea di base", "Evaluation cases and baseline"), "percorso": "o7/casi_e_base.md"},
    ]

    def controlli(self) -> list[Controllo]:
        def c(id_, peso, verifica, bloccante=False):
            return Controllo(id_, NOMI[id_], peso, AIUTI[id_], verifica, bloccante)
        return [
            c("modello_esatto", 10, self._con(RICETTA, self._c_modello)),
            c("versione_salita", 10, self._con(RICETTA, self._c_versione)),
            c("impronta_coerente", 10, self._con(RICETTA, self._c_impronta)),
            c("nessun_segreto", 10, self._c_segreti, bloccante=True),
            c("ci_parte_giusto", 10, self._con(WORKFLOW, self._c_parte)),
            c("cancello_attivo", 15, self._con(WORKFLOW, self._c_cancello), bloccante=True),
            c("ci_finto_breve", 5, self._con(WORKFLOW, self._c_finto_breve)),
            c("canarino_quota", 10, self._con(RILASCIO, self._c_quota)),
            c("canarino_ritorno", 10, self._con(RILASCIO, self._c_ritorno)),
            self.controllo_scelte(10, NOMI["scelte"]),
        ]

    # ------------------------------------------------------------ lettura

    @staticmethod
    def _leggi(ctx, nome: str) -> dict:
        t = ctx.foto["file"][nome]
        return A.carica_yaml(t) if nome == WORKFLOW else L.carica_json(t)

    def _con(self, nome: str, verifica):
        def v(ctx) -> Esito:
            r = self._leggi(ctx, nome)
            return verifica(ctx, r["dati"]) if "dati" in r else illeggibile(nome, r["errore"])
        return v

    # ------------------------------------------------------------ ricetta

    def _c_modello(self, ctx, d) -> Esito:
        p = ctx.parametri
        modello, temp = d.get("modello"), d.get("temperatura")
        ok_m = isinstance(modello, str) and modello in p["modelli_ammessi"] and "latest" not in modello
        ok_t = temp == p["temperatura_attesa"] and not isinstance(temp, bool)
        if ok_m and ok_t:
            return Esito(True, testo(f"Modello {modello}, temperatura {temp}.", f"Model {modello}, temperature {temp}."))
        it, en = [], []
        if not ok_m:
            it.append(f"modello {modello!r} non è un nome esatto ammesso ({', '.join(p['modelli_ammessi'])})")
            en.append(f"model {modello!r} is not an allowed exact name ({', '.join(p['modelli_ammessi'])})")
        if not ok_t:
            it.append(f"temperatura {temp!r} invece di {p['temperatura_attesa']}")
            en.append(f"temperature {temp!r} instead of {p['temperatura_attesa']}")
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."), frazione=(ok_m + ok_t) / 2)

    def _c_versione(self, ctx, d) -> Esito:
        v, attesa = d.get("versione"), ctx.parametri["versione_attesa"]
        if O.versione(v) is None:
            return Esito(False, testo(f"Versione {v!r} non nella forma MAGGIORE.MINORE.CORREZIONE.", f"Version {v!r} not in the MAJOR.MINOR.PATCH form."))
        return esito_si_no(v == attesa, f"Versione {v}: campo nuovo compatibile, sale la minore.", f"Version {v}: new compatible field, the minor goes up.",
                           f"Versione {v}: con un campo nuovo e compatibile nell'output la versione giusta è un'altra.",
                           f"Version {v}: with a new compatible output field the right version is a different one.")

    def _c_impronta(self, ctx, d) -> Esito:
        calcolata = O.impronta_ricetta(d, leggi_materiale(ISTRUZIONI))
        dichiarata = d.get(O.CAMPO_IMPRONTA)
        return esito_si_no(dichiarata == calcolata, "L'impronta corrisponde a ricetta e istruzioni.", "The fingerprint matches recipe and instructions.",
                           f"Impronta dichiarata {str(dichiarata)[:12]}…, calcolata {calcolata[:12]}…: rilancia strumenti/ricetta.py dopo l'ultima modifica.",
                           f"Declared fingerprint {str(dichiarata)[:12]}…, computed {calcolata[:12]}…: run strumenti/ricetta.py again after the last change.")

    def _c_segreti(self, ctx) -> Esito:
        f = ctx.foto["file"]
        trovati = sorted({f"{nome}: {s}" for nome, t in f.items() for s in A.segreti_nel_testo(t)})
        for nome in (RICETTA, RILASCIO):
            r = L.carica_json(f[nome])
            trovati += [f"{nome}: {p}" for p in L.valori_segreti(r.get("dati") or {})]
        y = A.carica_yaml(f[WORKFLOW]).get("dati") or {}
        for nome_job, job in O.lavori(y).items():
            for passo in [None] + O.passi(job):
                trovati += [f"{WORKFLOW}: {k}" for k, val in O.ambiente_unito(y, job, passo).items()
                            if A.valore_sembra_segreto(k, val) and "${{" not in str(val)]
        trovati = sorted(set(trovati))
        if not trovati:
            return Esito(True, testo("Nessuna chiave nei tre file.", "No key in the three files."))
        return Esito(False, testo(f"Valori segreti scritti: {', '.join(trovati)}.", f"Secret values written: {', '.join(trovati)}."))

    # ------------------------------------------------------------ workflow

    def _c_parte(self, ctx, d) -> Esito:
        eventi = O.eventi_workflow(d)
        percorsi = ctx.parametri["percorsi_da_coprire"]
        mancano = [e for e in ("push", "pull_request") if e not in eventi]
        buchi = sorted({p for e in ("push", "pull_request") if e in eventi for p in scoperti(eventi[e], percorsi, PREFISSO_KIT)})
        if not mancano and not buchi:
            return Esito(True, testo("Il workflow parte su push e pull_request quando cambiano ricetta, istruzioni o casi.",
                                     "The workflow starts on push and pull_request when recipe, instructions or cases change."))
        it = ([f"eventi mancanti: {', '.join(mancano)}"] if mancano else []) + ([f"non coperti dal filtro paths: {', '.join(buchi)}"] if buchi else [])
        en = ([f"missing events: {', '.join(mancano)}"] if mancano else []) + ([f"not covered by the paths filter: {', '.join(buchi)}"] if buchi else [])
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."))

    def _c_cancello(self, ctx, d) -> Esito:
        return esito_cancello(d, ctx.parametri["comando_valutazione"])

    def _c_finto_breve(self, ctx, d) -> Esito:
        valuta = O.lavori(d).get("valuta") or {}
        comando = ctx.parametri["comando_valutazione"]
        passi = [p for p in O.passi(valuta) if comando in str(p.get("run", ""))]
        finto = bool(passi) and all(O.ambiente_unito(d, valuta, p).get("ASSISTENTE_BACKEND") == "finto" for p in passi)
        senza_segreti = "secrets." not in ctx.foto["file"][WORKFLOW]
        t = valuta.get("timeout-minutes")
        limite = ctx.parametri["timeout_minuti_max"]
        breve = isinstance(t, int) and not isinstance(t, bool) and 0 < t <= limite
        voci = [finto, senza_segreti, breve]
        if all(voci):
            return Esito(True, testo(f"Backend finto, nessun segreto, timeout {t} minuti.", f"Fake backend, no secrets, {t}-minute timeout."))
        it = [x for x, ok in zip(("ASSISTENTE_BACKEND diverso da finto nella valutazione", "riferimenti a secrets.",
                                  f"timeout-minutes di «valuta» assente o oltre {limite}"), voci) if not ok]
        en = [x for x, ok in zip(("ASSISTENTE_BACKEND other than finto in the evaluation", "references to secrets.",
                                  f"«valuta» timeout-minutes missing or over {limite}"), voci) if not ok]
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."), frazione=sum(voci) / len(voci))

    # ------------------------------------------------------------ canarino

    def _c_quota(self, ctx, d) -> Esito:
        q, limite = d.get("quota_candidata"), ctx.parametri["quota_canarino_max"]
        ok_q = isinstance(q, (int, float)) and not isinstance(q, bool) and 0 < q <= limite
        ok_a = d.get("assegnazione") == "per_lead"
        if ok_q and ok_a:
            return Esito(True, testo(f"Canarino al {q}% assegnato per lead.", f"Canary at {q}% assigned per lead."))
        it = ([f"quota {q!r} (serve fra 0 e {limite}, escluso 0)"] if not ok_q else []) + (["assegnazione non per_lead"] if not ok_a else [])
        en = ([f"share {q!r} (needs between 0 and {limite}, 0 excluded)"] if not ok_q else []) + (["assignment not per_lead"] if not ok_a else [])
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."), frazione=(ok_q + ok_a) / 2)

    def _c_ritorno(self, ctx, d) -> Esito:
        p = ctx.parametri
        criteri = d.get("criteri_arresto") if isinstance(d.get("criteri_arresto"), dict) else {}
        mancanti = [k for k in p["criteri_arresto_obbligatori"]
                    if not (isinstance(criteri.get(k), (int, float)) and not isinstance(criteri.get(k), bool) and criteri[k] > 0)]
        ricetta = L.carica_json(ctx.foto["file"][RICETTA]).get("dati") or {}
        candidata_attesa = ricetta.get("versione", p["versione_attesa"])
        it, en = [], []
        if mancanti:
            it.append(f"criteri di arresto mancanti o non positivi: {', '.join(mancanti)}")
            en.append(f"stop criteria missing or not positive: {', '.join(mancanti)}")
        if d.get("stabile") != p["versione_base"]:
            it.append(f"stabile {d.get('stabile')!r}: si torna alla versione in produzione {p['versione_base']}")
            en.append(f"stable {d.get('stabile')!r}: you return to the production version {p['versione_base']}")
        if d.get("candidata") != candidata_attesa:
            it.append(f"candidata {d.get('candidata')!r} diversa dalla versione della ricetta {candidata_attesa}")
            en.append(f"candidate {d.get('candidata')!r} differs from the recipe version {candidata_attesa}")
        if not it:
            return Esito(True, testo(f"Si ferma con {len(criteri)} criteri e torna alla {d['stabile']}.",
                                     f"It stops with {len(criteri)} criteria and returns to {d['stabile']}."))
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."))


ESERCIZIO = AgentopsRilascio()
