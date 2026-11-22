"""Esercizio 14 — Officina O8 «Sorvegliare l'agente»: strumentazione, telemetria, allarmi, caso dell'incidente.

Partenza: span «passo», «llm», «tool» senza attributi GenAI, il prompt e l'email del lead negli attributi, un
«except Exception: pass» che inghiotte l'errore; telemetria verso la porta dell'interfaccia di Jaeger con la cattura dei
contenuti accesa; un allarme sui giri a vuoto che non suona mai e nessun allarme sul costo; il set di valutazione
senza il lead senza email che ha causato l'incidente. strumentazione.py NON viene eseguito: si legge con l'albero
sintattico di Python (ast); nel Codespace lo provano i test di officina/o8 con un esportatore in memoria.
"""
from __future__ import annotations

import ast

from ..motore.contratto import Controllo, Esito, testo
from ..officina import agentops as O
from ..officina import lettura as L
from ..officina.base import EsercizioOfficina, esito_si_no, leggi_materiale

STRUMENTAZIONE, TELEMETRIA, ALLARMI, CASI = "agente/strumentazione.py", "telemetria.json", "allarmi.json", "valutazione/casi.jsonl"
APRI_SPAN = ("start_as_current_span", "start_span")
ETICHETTA_INCIDENTE = "Needs Follow-up"


def _o(id_: str, it: str, en: str) -> dict:
    return {"id": id_, "testo": testo(it, en)}


def illeggibile(nome: str, errore: str) -> Esito:
    return Esito(False, testo(f"{nome} illeggibile: {errore}.", f"Unreadable {nome}: {errore}."))


def _nome_chiamata(nodo: ast.Call) -> str:
    f = nodo.func
    return f.attr if isinstance(f, ast.Attribute) else f.id if isinstance(f, ast.Name) else ""


def _inizio_letterale(nodo) -> str | None:
    """La parte fissa iniziale di una stringa o f-string (None se il primo argomento non e' una stringa)."""
    if isinstance(nodo, ast.Constant) and isinstance(nodo.value, str):
        return nodo.value
    if isinstance(nodo, ast.JoinedStr):
        return "".join(v.value for v in nodo.values[:1] if isinstance(v, ast.Constant) and isinstance(v.value, str))
    return None


def analizza_strumentazione(testo_py: str) -> dict:
    """Fatti statici del file: nomi degli span, chiavi degli attributi, gestori di eccezioni. Mai eseguito."""
    try:
        albero = ast.parse(testo_py or "")
    except SyntaxError as e:
        return {"errore": f"sintassi alla riga {e.lineno}: {e.msg}"}
    span, chiavi, gestori = [], [], []
    for nodo in ast.walk(albero):
        if isinstance(nodo, ast.Call):
            nome = _nome_chiamata(nodo)
            if nome in APRI_SPAN:
                span.append(_inizio_letterale(nodo.args[0]) if nodo.args else None)
                for kw in nodo.keywords:
                    if kw.arg == "attributes" and isinstance(kw.value, ast.Dict):
                        chiavi += [k.value for k in kw.value.keys if isinstance(k, ast.Constant) and isinstance(k.value, str)]
            elif nome == "set_attribute" and nodo.args and isinstance(nodo.args[0], ast.Constant) and isinstance(nodo.args[0].value, str):
                chiavi.append(nodo.args[0].value)
            elif nome == "set_attributes" and nodo.args and isinstance(nodo.args[0], ast.Dict):
                chiavi += [k.value for k in nodo.args[0].keys if isinstance(k, ast.Constant) and isinstance(k.value, str)]
        elif isinstance(nodo, ast.ExceptHandler):
            chiamate = [_nome_chiamata(n) for n in ast.walk(nodo) if isinstance(n, ast.Call)]
            errore = any(isinstance(n, ast.Attribute) and n.attr == "ERROR" for n in ast.walk(nodo))
            solo_pass = all(isinstance(s, ast.Pass) for s in nodo.body)
            gestori.append({"riga": nodo.lineno, "record_exception": "record_exception" in chiamate,
                            "stato_errore": "set_status" in chiamate and errore, "solo_pass": solo_pass})
    return {"span": span, "chiavi": chiavi, "gestori": gestori}


TITOLO = testo("Officina O8 · Sorvegliare l'agente", 'Workshop O8 · Monitoring the agent')
SOTTOTITOLO = testo("Stanotte l'agente dei lead ha girato a vuoto per ore e nessuno se n'è accorto. Strumenta le tracce senza dati dei clienti, scrivi gli allarmi, trova la causa nella traccia e chiudi il cerchio.", 'Last night the leads agent looped for hours and nobody noticed. Instrument the traces without customer data, write the alerts, find the cause in the trace and close the loop.')
CONSEGNA = [
    testo("Leggi il LEGGIMI, la traccia dell'incidente e il riassunto delle convenzioni GenAI di OpenTelemetry.", 'Read the LEGGIMI, the incident trace and the summary of the OpenTelemetry GenAI conventions.'),
    testo('strumentazione.py: nomi degli span secondo le convenzioni, attributi di modello, provider, token e strumento, versione della ricetta; nessun testo dei clienti negli attributi; gli errori registrati sullo span. Prova nel Codespace con «python -m pytest officina/o8» (InMemorySpanExporter).', 'strumentazione.py: span names following the conventions, model, provider, token and tool attributes, recipe version; no customer text in the attributes; errors recorded on the span. Try it in the Codespace with «python -m pytest officina/o8» (InMemorySpanExporter).'),
    testo("telemetria.json: nome del servizio, esportatore OTLP verso Jaeger sulla porta giusta, cattura dei contenuti spenta. Facoltativo: avvia Jaeger con «docker compose -f officina/o8/compose.yml up» e guarda l'albero.", 'telemetria.json: service name, OTLP exporter to Jaeger on the right port, content capture off. Optional: start Jaeger with «docker compose -f officina/o8/compose.yml up» and look at the tree.'),
    testo("allarmi.json: allarme sui giri a vuoto e allarme sul costo all'ora, ognuno con soglia, durata, destinatario e primo passo.", 'allarmi.json: alert on loops and alert on cost per hour, each with threshold, duration, recipient and first step.'),
    testo("valutazione/casi.jsonl: aggiungi il caso che riproduce l'incidente. Poi rispondi alle 5 scelte del post mortem e importa il pacchetto («python strumenti/pacchetto.py o8»).", 'valutazione/casi.jsonl: add the case that reproduces the incident. Then answer the 5 post-mortem choices and import the package («python strumenti/pacchetto.py o8»).'),
]
SCELTE = [
    {"id": 'primo_span', "domanda": testo("Nella traccia dell'incidente, quale span apri per primo?", 'In the incident trace, which span do you open first?'),
     "opzioni": [
        _o('primo_rosso', 'Il primo «execute_tool cerca_lead» con stato ERROR', 'The first «execute_tool cerca_lead» with ERROR status'),
        _o('ultimo', "L'ultimo «chat», il più recente", 'The last «chat», the most recent'),
        _o('radice', 'Lo span radice «invoke_agent»: dura di più', 'The root «invoke_agent» span: it lasts longest'),
        _o('crea_bozza', '«execute_tool crea_bozza», che non è mai partito', '«execute_tool crea_bozza», which never started'),
     ]},
    {"id": 'causa_radice', "domanda": testo("Qual è la causa radice dell'incidente?", 'What is the root cause of the incident?'),
     "opzioni": [
        _o('regola_tolta', 'La ricetta 1.4.0 ha tolto la regola «senza email: Needs Follow-up e fermati»', 'Recipe 1.4.0 removed the rule «no email: Needs Follow-up and stop»'),
        _o('errore_strumento', "L'errore «campo email mancante» dello strumento", "The tool's «email field missing» error"),
        _o('giro', 'Il giro a vuoto di 23 chiamate', 'The 23-call loop'),
        _o('lead', 'Il lead che ha scritto senza email', 'The lead who wrote without an email'),
     ]},
    {"id": 'prima_mossa', "domanda": testo("L'allarme è attivo e il costo sale. Prima mossa?", 'The alert is firing and cost is climbing. First move?'),
     "opzioni": [
        _o('indietro', 'Quota del canarino a 0: tutti sulla 1.3.0', 'Canary share to 0: everyone on 1.3.0'),
        _o('codice', 'Correggere subito la ricetta in produzione', 'Fix the recipe in production right away'),
        _o('spegni', "Spegnere tutto l'agente", 'Switch off the whole agent'),
        _o('aspetta', "Aspettare che l'allarme rientri", 'Wait for the alert to clear'),
     ]},
    {"id": 'senza_colpe', "domanda": testo('Quale frase va nel post mortem?', 'Which sentence goes in the post-mortem?'),
     "opzioni": [
        _o('sistema', 'Il set di valutazione non conteneva un lead senza email, quindi la regola tolta non è stata notata', 'The evaluation set had no lead without email, so the removed rule went unnoticed'),
        _o('persona', 'Chi ha scritto la 1.4.0 non ha fatto attenzione', 'Whoever wrote 1.4.0 was not careful'),
        _o('modello', 'Il modello si è comportato male', 'The model behaved badly'),
        _o('sfortuna', 'È stata sfortuna: capita raramente', 'It was bad luck: it rarely happens'),
     ]},
    {"id": 'azione', "domanda": testo("Quale voce è un'azione del post mortem?", 'Which item is a post-mortem action?'),
     "opzioni": [
        _o('file', "Aggiungere il caso al set e l'allarme sui giri a vuoto, con responsabile e scadenza", 'Add the case to the set and the loop alert, with owner and deadline'),
        _o('attenzione', 'Stare più attenti ai rilasci', 'Be more careful with releases'),
        _o('formazione', 'Ricordare a tutti di rileggere le istruzioni', 'Remind everyone to reread the instructions'),
        _o('migliorare', "Migliorare la qualità dell'agente", "Improve the agent's quality"),
     ]},
]
RISPOSTE = {'primo_span': 'primo_rosso', 'causa_radice': 'regola_tolta', 'prima_mossa': 'indietro', 'senza_colpe': 'sistema', 'azione': 'file'}
PERCHE_SCELTE = {
    'primo_span': testo('il primo span rosso è dove nasce il guasto', 'the first red span is where the failure starts'),
    'causa_radice': testo('errore e giro sono sintomo e causa vicina; la radice è ciò che è cambiato', 'error and loop are symptom and proximate cause; the root is what changed'),
    'prima_mossa': testo('prima si ferma il danno', 'first stop the damage'),
    'senza_colpe': testo('cause nel sistema, non colpevoli', 'causes in the system, not culprits'),
    'azione': testo("un'azione è un file che cambia", 'an action is a file that changes'),
}
NOMI = {
    'nomi_span': testo('Nomi degli span secondo le convenzioni', 'Span names following the conventions'),
    'attributi_genai': testo('Attributi di modello, provider, token, strumento e ricetta', 'Model, provider, token, tool and recipe attributes'),
    'errori_registrati': testo('Gli errori restano sullo span', 'Errors stay on the span'),
    'niente_dati_clienti': testo('Nessun testo dei clienti nelle tracce', 'No customer text in traces'),
    'esportatore': testo('Tracce verso Jaeger sulla porta giusta', 'Traces to Jaeger on the right port'),
    'allarme_giri': testo('Allarme sui giri a vuoto sensato', 'Sensible loop alert'),
    'allarme_costo': testo("Allarme sul costo all'ora", 'Cost-per-hour alert'),
    'allarmi_parlanti': testo('Ogni allarme dice a chi va e che cosa fare', 'Every alert says who gets it and what to do'),
    'caso_incidente': testo("Il caso dell'incidente nel set di valutazione", 'The incident case in the evaluation set'),
    'scelte': testo('Post mortem (scelte)', 'Post-mortem (choices)'),
}
AIUTI = {
    'nomi_span': testo("«invoke_agent <agente>», «chat <modello>», «execute_tool <strumento>»: f-string con il nome dopo l'operazione.", '«invoke_agent <agent>», «chat <model>», «execute_tool <tool>»: f-string with the name after the operation.'),
    'attributi_genai': testo('set_attribute con gen_ai.operation.name, gen_ai.provider.name, gen_ai.request.model, gen_ai.usage.input_tokens, gen_ai.usage.output_tokens, gen_ai.tool.name e ricetta.versione.', 'set_attribute with gen_ai.operation.name, gen_ai.provider.name, gen_ai.request.model, gen_ai.usage.input_tokens, gen_ai.usage.output_tokens, gen_ai.tool.name and ricetta.versione.'),
    'errori_registrati': testo('Nel blocco except: span.record_exception(e) e span.set_status(Status(StatusCode.ERROR)), poi rilancia o restituisci un errore esplicito.', 'In the except block: span.record_exception(e) and span.set_status(Status(StatusCode.ERROR)), then re-raise or return an explicit error.'),
    'niente_dati_clienti': testo('Togli gli attributi «prompt» e «lead.email» e metti «cattura_contenuti»: «NO_CONTENT» in telemetria.json.', 'Remove the «prompt» and «lead.email» attributes and set «cattura_contenuti»: «NO_CONTENT» in telemetria.json.'),
    'esportatore': testo("OTLP via HTTP: porta 4318, percorso /v1/traces; 16686 è l'interfaccia. Serve anche «nome_servizio».", 'OTLP over HTTP: port 4318, path /v1/traces; 16686 is the interface. «nome_servizio» is needed too.'),
    'allarme_giri': testo('Tetto di chiamate a strumenti per invocazione entro il limite e una durata minima, così un picco isolato non suona.', 'Cap on tool calls per invocation within the limit and a minimum duration, so an isolated spike does not ring.'),
    'allarme_costo': testo('Regola «costo_orario» con budget_ora entro il limite e per_minuti ≥ minimo.', '«costo_orario» rule with budget_ora within the limit and per_minuti ≥ minimum.'),
    'allarmi_parlanti': testo('«destinatario» e «primo_passo» in ogni regola.', '«destinatario» and «primo_passo» in every rule.'),
    'caso_incidente': testo('Una riga con il lead senza email della traccia (id L-0457), etichetta attesa «Needs Follow-up» e max_chiamate_strumenti entro il tetto.', 'A line with the lead without email from the trace (id L-0457), expected label «Needs Follow-up» and max_chiamate_strumenti within the cap.'),
}


class AgentopsSorveglianza(EsercizioOfficina):
    numero = 14
    id = "officina_agentops_sorveglianza"
    versione = "1.0"
    unita = "O8"
    titolo = TITOLO
    sottotitolo = SOTTOTITOLO
    consegna = CONSEGNA
    SCELTE = SCELTE
    RISPOSTE = RISPOSTE
    PERCHE_SCELTE = PERCHE_SCELTE
    FILE = [
        {"percorso": STRUMENTAZIONE, "iniziale": "o8/strumentazione.iniziale.py", "linguaggio": "python",
         "descrizione": testo("Le funzioni che aprono gli span dell'agente.", "The functions that open the agent's spans.")},
        {"percorso": TELEMETRIA, "iniziale": "o8/telemetria.iniziale.json", "linguaggio": "json",
         "descrizione": testo("Dove vanno le tracce e che cosa contengono.", "Where traces go and what they contain.")},
        {"percorso": ALLARMI, "iniziale": "o8/allarmi.iniziale.json", "linguaggio": "json",
         "descrizione": testo("Le regole di allarme dell'agente.", "The agent's alert rules.")},
        {"percorso": CASI, "iniziale": "o8/casi.iniziale.jsonl", "linguaggio": "jsonl",
         "descrizione": testo("Il set di valutazione dell'agente (una riga per caso).", "The agent's evaluation set (one line per case).")},
    ]
    MATERIALE = [
        {"titolo": testo("Cosa fare e dove", "What to do and where"), "percorso": "o8/LEGGIMI.md"},
        {"titolo": testo("La traccia dell'incidente (illustrativa)", "The incident trace (illustrative)"), "percorso": "o8/traccia_incidente.json"},
        {"titolo": testo("Convenzioni GenAI di OpenTelemetry in breve", "OpenTelemetry GenAI conventions in short"),
         "percorso": "o8/convenzioni_genai_in_breve.md"},
        {"titolo": testo("Le due ricette a confronto (1.3.0 e 1.4.0)", "The two recipes compared (1.3.0 and 1.4.0)"),
         "percorso": "o8/ricette_a_confronto.md"},
    ]

    def controlli(self) -> list[Controllo]:
        def c(id_, peso, verifica, bloccante=False):
            return Controllo(id_, NOMI[id_], peso, AIUTI[id_], verifica, bloccante)
        return [
            c("nomi_span", 10, self._con_ast(self._c_nomi)),
            c("attributi_genai", 15, self._con_ast(self._c_attributi)),
            c("errori_registrati", 10, self._con_ast(self._c_errori)),
            c("niente_dati_clienti", 10, self._c_dati_clienti, bloccante=True),
            c("esportatore", 10, self._con_json(TELEMETRIA, self._c_esportatore)),
            c("allarme_giri", 10, self._con_json(ALLARMI, self._c_giri)),
            c("allarme_costo", 10, self._con_json(ALLARMI, self._c_costo)),
            c("allarmi_parlanti", 5, self._con_json(ALLARMI, self._c_parlanti)),
            c("caso_incidente", 10, self._c_caso),
            self.controllo_scelte(10, NOMI["scelte"]),
        ]

    @staticmethod
    def _con_ast(verifica):
        def v(ctx) -> Esito:
            a = analizza_strumentazione(ctx.foto["file"][STRUMENTAZIONE])
            return verifica(ctx, a) if "errore" not in a else illeggibile(STRUMENTAZIONE, a["errore"])
        return v

    @staticmethod
    def _con_json(nome: str, verifica):
        def v(ctx) -> Esito:
            r = L.carica_json(ctx.foto["file"][nome])
            return verifica(ctx, r["dati"]) if "dati" in r else illeggibile(nome, r["errore"])
        return v

    # ------------------------------------------------------------ strumentazione (ast)

    def _c_nomi(self, ctx, a) -> Esito:
        prefissi = ctx.parametri["prefissi_span"]
        sbagliati = [str(s) for s in a["span"] if s is None or not str(s).startswith(tuple(prefissi))]
        mancanti = [p.strip() for p in prefissi if not any(str(s).startswith(p) for s in a["span"] if s)]
        if a["span"] and not sbagliati and not mancanti:
            return Esito(True, testo(f"{len(a['span'])} span con nome operazione + oggetto.", f"{len(a['span'])} spans named operation + object."))
        it = ([f"nomi fuori convenzione: {', '.join(sbagliati)}"] if sbagliati else []) + ([f"manca uno span {', '.join(mancanti)}"] if mancanti else [])
        en = ([f"names outside the conventions: {', '.join(sbagliati)}"] if sbagliati else []) + ([f"missing a {', '.join(mancanti)} span"] if mancanti else [])
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."))

    def _c_attributi(self, ctx, a) -> Esito:
        obbligatori = ctx.parametri["attributi_obbligatori"]
        mancano = [k for k in obbligatori if k not in a["chiavi"]]
        if not mancano:
            return Esito(True, testo(f"Tutti i {len(obbligatori)} attributi obbligatori.", f"All {len(obbligatori)} required attributes."))
        n = len(obbligatori) - len(mancano)
        return Esito(False, testo(f"Attributi mancanti: {', '.join(mancano)}.", f"Missing attributes: {', '.join(mancano)}."), frazione=n / len(obbligatori))

    def _c_errori(self, ctx, a) -> Esito:
        cattivi = [g["riga"] for g in a["gestori"] if g["solo_pass"] or not (g["record_exception"] and g["stato_errore"])]
        return esito_si_no(not cattivi, "Ogni errore resta sullo span (eccezione registrata e stato ERROR).",
                           "Every error stays on the span (exception recorded and ERROR status).",
                           f"Errori inghiottiti o non registrati nel blocco except alla riga {', '.join(map(str, cattivi))}.",
                           f"Errors swallowed or not recorded in the except block at line {', '.join(map(str, cattivi))}.")

    def _c_dati_clienti(self, ctx) -> Esito:
        vietate = [v.lower() for v in ctx.parametri["chiavi_vietate"]]
        a = analizza_strumentazione(ctx.foto["file"][STRUMENTAZIONE])
        tel = L.carica_json(ctx.foto["file"][TELEMETRIA])
        it, en = [], []
        if "errore" in a:
            it.append(f"{STRUMENTAZIONE} illeggibile ({a['errore']})")
            en.append(f"unreadable {STRUMENTAZIONE} ({a['errore']})")
        else:
            trovate = sorted({k for k in a["chiavi"] if any(v in k.lower() for v in vietate)})
            if trovate:
                it.append(f"attributi con testo dei clienti: {', '.join(trovate)}")
                en.append(f"attributes with customer text: {', '.join(trovate)}")
        cattura = (tel.get("dati") or {}).get("cattura_contenuti")
        if cattura != "NO_CONTENT":
            it.append(f"cattura_contenuti {cattura!r} (serve NO_CONTENT)")
            en.append(f"cattura_contenuti {cattura!r} (NO_CONTENT needed)")
        if not it:
            return Esito(True, testo("Nessun testo dei clienti: solo identificativi negli attributi, contenuti non catturati.",
                                     "No customer text: only identifiers in the attributes, contents not captured."))
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."))

    # ------------------------------------------------------------ telemetria e allarmi

    def _c_esportatore(self, ctx, d) -> Esito:
        nome = str(d.get("nome_servizio") or "").strip()
        esp, endpoint = d.get("esportatore"), str(d.get("endpoint") or "")
        porta = ctx.parametri["porta_otlp_http"]
        ok_esp = esp == "console" or (esp == "otlp_http" and endpoint.rstrip("/").endswith(f":{porta}/v1/traces"))
        if nome and ok_esp:
            return Esito(True, testo(f"Servizio «{nome}», tracce via {esp}.", f"Service «{nome}», traces via {esp}."))
        it = (["manca nome_servizio"] if not nome else []) + ([f"endpoint {endpoint!r}: OTLP via HTTP va sulla porta {porta}, percorso /v1/traces"] if not ok_esp else [])
        en = (["nome_servizio missing"] if not nome else []) + ([f"endpoint {endpoint!r}: OTLP over HTTP goes to port {porta}, path /v1/traces"] if not ok_esp else [])
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."))

    @staticmethod
    def _numero(v) -> bool:
        return isinstance(v, (int, float)) and not isinstance(v, bool)

    def _c_giri(self, ctx, d) -> Esito:
        r = d.get("giro_a_vuoto") if isinstance(d.get("giro_a_vuoto"), dict) else {}
        tetto, minuti = r.get("tetto_chiamate_strumenti"), r.get("per_minuti")
        p = ctx.parametri
        ok = self._numero(tetto) and 0 < tetto <= p["tetto_chiamate_max"] and self._numero(minuti) and minuti >= p["per_minuti_min"]
        return esito_si_no(ok, f"Suona sopra {tetto} chiamate per invocazione, se dura almeno {minuti} minuti.",
                           f"It rings above {tetto} calls per invocation, if it lasts at least {minuti} minutes.",
                           f"giro_a_vuoto: tetto {tetto!r} (massimo {p['tetto_chiamate_max']}), per_minuti {minuti!r} (minimo {p['per_minuti_min']}).",
                           f"giro_a_vuoto: cap {tetto!r} (maximum {p['tetto_chiamate_max']}), per_minuti {minuti!r} (minimum {p['per_minuti_min']}).")

    def _c_costo(self, ctx, d) -> Esito:
        r = d.get("costo_orario")
        if not isinstance(r, dict):
            return Esito(False, testo("Manca la regola costo_orario.", "The costo_orario rule is missing."))
        budget, minuti = r.get("budget_ora"), r.get("per_minuti")
        p = ctx.parametri
        ok = self._numero(budget) and 0 < budget <= p["budget_ora_max"] and self._numero(minuti) and minuti >= p["per_minuti_min"]
        return esito_si_no(ok, f"Suona sopra {budget} all'ora per almeno {minuti} minuti.", f"It rings above {budget} per hour for at least {minuti} minutes.",
                           f"costo_orario: budget_ora {budget!r} (fra 0 e {p['budget_ora_max']}), per_minuti {minuti!r} (minimo {p['per_minuti_min']}).",
                           f"costo_orario: budget_ora {budget!r} (between 0 and {p['budget_ora_max']}), per_minuti {minuti!r} (minimum {p['per_minuti_min']}).")

    def _c_parlanti(self, ctx, d) -> Esito:
        regole = {k: v for k, v in d.items() if not str(k).startswith("_") and isinstance(v, dict)}
        muti = [k for k, v in regole.items() if not str(v.get("destinatario") or "").strip() or not str(v.get("primo_passo") or "").strip()]
        if regole and not muti:
            return Esito(True, testo(f"Le {len(regole)} regole dicono a chi vanno e che cosa fare.", f"The {len(regole)} rules say who gets them and what to do."))
        return Esito(False, testo(f"Senza destinatario o primo passo: {', '.join(muti) or 'nessuna regola'}.",
                                  f"Without recipient or first step: {', '.join(muti) or 'no rule'}."))

    # ------------------------------------------------------------ set di valutazione

    def _c_caso(self, ctx) -> Esito:
        righe, errori = O.leggi_jsonl(ctx.foto["file"][CASI])
        if errori:
            return Esito(False, testo(f"{CASI}: {'; '.join(errori[:3])}.", f"{CASI}: {'; '.join(errori[:3])}."))
        iniziali, _ = O.leggi_jsonl(leggi_materiale("o8/casi.iniziale.jsonl"))
        persi = sorted({c["id"] for c in iniziali} - {c.get("id") for c in righe})
        allarmi = L.carica_json(ctx.foto["file"][ALLARMI]).get("dati") or {}
        tetto = (allarmi.get("giro_a_vuoto") or {}).get("tetto_chiamate_strumenti") if isinstance(allarmi.get("giro_a_vuoto"), dict) else None
        tetto = tetto if self._numero(tetto) else ctx.parametri["tetto_chiamate_max"]
        lead_id = ctx.parametri["lead_incidente"]

        def giusto(c) -> bool:
            lead, atteso = c.get("lead") or {}, c.get("atteso") or {}
            m = atteso.get("max_chiamate_strumenti")
            return (isinstance(lead, dict) and lead.get("id") == lead_id and not str(lead.get("email") or "").strip()
                    and atteso.get("etichetta") == ETICHETTA_INCIDENTE and self._numero(m) and 0 < m <= tetto)
        trovato = any(giusto(c) for c in righe if isinstance(c, dict))
        if trovato and not persi:
            return Esito(True, testo(f"Il caso del lead {lead_id} senza email è nel set: la prossima 1.4.0 non passa.",
                                     f"The case of lead {lead_id} without email is in the set: the next 1.4.0 does not pass."))
        it = ([f"casi di partenza tolti: {', '.join(persi)}"] if persi else []) + \
            ([f"manca il caso {lead_id} senza email, atteso {ETICHETTA_INCIDENTE}, max_chiamate_strumenti fra 1 e {tetto}"] if not trovato else [])
        en = ([f"starting cases removed: {', '.join(persi)}"] if persi else []) + \
            ([f"the case {lead_id} without email, expected {ETICHETTA_INCIDENTE}, max_chiamate_strumenti between 1 and {tetto} is missing"] if not trovato else [])
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."))


ESERCIZIO = AgentopsSorveglianza()
