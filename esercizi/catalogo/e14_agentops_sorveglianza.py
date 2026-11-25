"""Esercizio 14 — Officina O8 «Sorvegliare l'agente»: strumentazione, telemetria, allarmi, caso dell'incidente.
Approfondimento facoltativo (O8-APPROFONDIMENTI, 24/11/2026): versione 1.1, cambiano solo i testi; l'etichetta attesa del
caso dell'incidente viene dalla config (parametri_esercizi.14.etichetta_incidente).

Partenza: span «passo», «llm», «tool» senza attributi GenAI, il prompt e l'email del lead negli attributi, un
«except Exception: pass» che inghiotte l'errore; telemetria verso la porta dell'interfaccia di Jaeger con la cattura dei
contenuti accesa; un allarme sui giri a vuoto che non suona mai e nessun allarme sul costo; il set di valutazione
senza il lead senza email che ha causato l'incidente (i casi di prova). strumentazione.py NON viene eseguito: si legge con l'albero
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
SOTTOTITOLO = testo("Approfondimento facoltativo. Stanotte l'agente delle risposte ha ripetuto la stessa chiamata per ore e nessuno se n'è accorto. Scrivi le righe della traccia senza testi dei clienti, gli allarmi e il caso di prova dell'incidente, seguendo i passi del LEGGIMI.", 'Optional deep dive. Last night the reply agent repeated the same call for hours and nobody noticed. Write the trace lines without customer text, the alerts and the incident test case, following the LEGGIMI steps.')
CONSEGNA = [
    testo("Apri officina/o8/LEGGIMI.md nel Codespace e segui i passi numerati: ognuno dice il file, che cosa scrivere e che cosa deve comparire.", 'Open officina/o8/LEGGIMI.md in the Codespace and follow the numbered steps: each one says the file, what to write and what must appear.'),
    testo("Parte 1, agente/strumentazione.py: nomi delle righe della traccia (span) con operazione e oggetto, cartellini di modello, fornitore, token, strumento e versione della ricetta, nessun testo dei clienti, errori registrati sulla riga. Prova: «python -m pytest officina/o8 -q».", 'Part 1, agente/strumentazione.py: names of the trace lines (spans) with operation and object, model, provider, token, tool and recipe-version tags, no customer text, errors recorded on the line. Try: «python -m pytest officina/o8 -q».'),
    testo("Parte 2, telemetria.json: nome del servizio, tracce verso la porta 4318 (la 16686 è solo la finestra per guardarle), «cattura_contenuti»: «NO_CONTENT».", 'Part 2, telemetria.json: service name, traces to port 4318 (16686 is only the window to look at them), «cattura_contenuti»: «NO_CONTENT».'),
    testo("Parte 3, allarmi.json: allarme sul giro a vuoto e allarme sul costo all'ora, ognuno con soglia, per quanto tempo, destinatario e prima cosa da fare.", 'Part 3, allarmi.json: alert on the loop and alert on the cost per hour, each with threshold, for how long, recipient and first thing to do.'),
    testo("Parte 4 e 5, valutazione/casi.jsonl: il caso di prova dell'incidente; poi le 5 scelte del post mortem e il pacchetto («python strumenti/pacchetto.py o8»).", 'Parts 4 and 5, valutazione/casi.jsonl: the incident test case; then the 5 post-mortem choices and the package («python strumenti/pacchetto.py o8»).'),
]
SCELTE = [
    {"id": 'primo_span', "domanda": testo("Nella traccia dell'incidente, quale riga (span) apri per prima?", 'In the incident trace, which line (span) do you open first?'),
     "opzioni": [
        _o('primo_rosso', 'Il primo «execute_tool cerca_lead» con stato ERROR', 'The first «execute_tool cerca_lead» with ERROR status'),
        _o('ultimo', "L'ultimo «chat», il più recente della traccia", 'The last «chat», the most recent in the trace'),
        _o('radice', 'Il primo span «invoke_agent», che contiene gli altri', 'The first «invoke_agent» span, which contains the others'),
        _o('crea_bozza', '«execute_tool crea_bozza», che non è mai partito', '«execute_tool crea_bozza», which never started'),
     ]},
    {"id": 'causa_radice', "domanda": testo("Qual è la causa radice dell'incidente?", 'What is the root cause of the incident?'),
     "opzioni": [
        _o('regola_tolta', 'La ricetta 1.4.0 ha tolto la regola sui lead senza email', 'Recipe 1.4.0 removed the rule for leads without email'),
        _o('errore_strumento', "L'errore «campo email mancante» restituito dallo strumento", 'The «email field missing» error that the tool returned'),
        _o('giro', 'Il giro a vuoto di 23 chiamate allo strumento', 'The loop of 23 calls to the same tool'),
        _o('lead', 'Il lead che ha scritto la risposta senza email', 'The lead who wrote back without an email'),
     ]},
    {"id": 'prima_mossa', "domanda": testo("L'allarme è attivo e il costo sale. Prima mossa?", 'The alert is firing and cost is climbing. First move?'),
     "opzioni": [
        _o('indietro', 'Ritorno indietro: quota_nuova a 0, tutti sulla 1.3.0', 'Rollback: quota_nuova to 0, everyone on 1.3.0'),
        _o('codice', 'Correggere subito la ricetta che i lead stanno usando', 'Fix at once the recipe that the leads are using'),
        _o('spegni', "Spegnere tutto l'agente, per tutti i lead", 'Switch off the whole agent, for every lead'),
        _o('aspetta', "Aspettare che l'allarme rientri da solo", 'Wait for the alert to clear by itself'),
     ]},
    {"id": 'senza_colpe', "domanda": testo('Quale frase va nel post mortem?', 'Which sentence goes in the post-mortem?'),
     "opzioni": [
        _o('sistema', 'I casi di prova non avevano nessun lead senza email', 'The test cases had no lead without an email'),
        _o('persona', 'Chi ha scritto la ricetta 1.4.0 non ha fatto attenzione', 'Whoever wrote recipe 1.4.0 was not careful enough'),
        _o('modello', 'Il modello si è comportato male con quel lead', 'The model behaved badly with that lead'),
        _o('sfortuna', 'È stata sfortuna: un caso così capita raramente', 'It was bad luck: a case like this rarely happens'),
     ]},
    {"id": 'azione', "domanda": testo("Quale voce è un'azione del post mortem?", 'Which item is a post-mortem action?'),
     "opzioni": [
        _o('file', 'Caso di prova e allarme sul giro, con responsabile e scadenza', 'Test case and loop alert, with owner and deadline'),
        _o('attenzione', 'Stare più attenti a ogni rilascio della ricetta', 'Be more careful with every recipe release'),
        _o('formazione', 'Ricordare a tutti, a ogni riunione, di rileggere le istruzioni', 'Remind everyone, at every meeting, to reread the instructions'),
        _o('migliorare', "Migliorare la qualità dell'agente delle risposte", 'Improve the quality of the reply agent'),
     ]},
]
RISPOSTE = {'primo_span': 'primo_rosso', 'causa_radice': 'regola_tolta', 'prima_mossa': 'indietro', 'senza_colpe': 'sistema', 'azione': 'file'}
PERCHE_SCELTE = {
    'primo_span': testo('la prima riga rossa è dove comincia il guasto', 'the first red line is where the failure starts'),
    'causa_radice': testo('il giro è il sintomo, l\'errore è il primo errore; la causa radice è ciò che è cambiato', 'the loop is the symptom, the error is the first error; the root cause is what changed'),
    'prima_mossa': testo('prima si ferma il danno', 'first stop the damage'),
    'senza_colpe': testo('cause nel sistema, non colpevoli', 'causes in the system, not culprits'),
    'azione': testo("un'azione dice che cosa cambia, con responsabile e scadenza", 'an action says what changes, with owner and deadline'),
}
NOMI = {
    'nomi_span': testo('Nomi degli span secondo le convenzioni', 'Span names following the conventions'),
    'attributi_genai': testo('Attributi di modello, provider, token, strumento e ricetta', 'Model, provider, token, tool and recipe attributes'),
    'errori_registrati': testo('Gli errori restano sullo span', 'Errors stay on the span'),
    'niente_dati_clienti': testo('Nessun testo dei clienti nelle tracce', 'No customer text in traces'),
    'esportatore': testo('Tracce verso Jaeger sulla porta giusta', 'Traces to Jaeger on the right port'),
    'allarme_giri': testo('Allarme sul giro a vuoto sensato', 'Sensible loop alert'),
    'allarme_costo': testo("Allarme sul costo all'ora", 'Cost-per-hour alert'),
    'allarmi_parlanti': testo('Ogni allarme ha destinatario e prima cosa da fare', 'Every alert has a recipient and a first thing to do'),
    'caso_incidente': testo("Il caso dell'incidente fra i casi di prova", 'The incident case among the test cases'),
    'scelte': testo('Post mortem (scelte)', 'Post-mortem (choices)'),
}
AIUTI = {
    'nomi_span': testo("«invoke_agent <agente>», «chat <modello>», «execute_tool <strumento>»: f-string con il nome dopo l'operazione.", '«invoke_agent <agent>», «chat <model>», «execute_tool <tool>»: f-string with the name after the operation.'),
    'attributi_genai': testo('set_attribute con gen_ai.operation.name, gen_ai.provider.name, gen_ai.request.model, gen_ai.usage.input_tokens, gen_ai.usage.output_tokens, gen_ai.tool.name e ricetta.versione.', 'set_attribute with gen_ai.operation.name, gen_ai.provider.name, gen_ai.request.model, gen_ai.usage.input_tokens, gen_ai.usage.output_tokens, gen_ai.tool.name and ricetta.versione.'),
    'errori_registrati': testo('Nel blocco except: span.record_exception(e) e span.set_status(Status(StatusCode.ERROR)), poi rilancia o restituisci un errore esplicito.', 'In the except block: span.record_exception(e) and span.set_status(Status(StatusCode.ERROR)), then re-raise or return an explicit error.'),
    'niente_dati_clienti': testo('Togli gli attributi «prompt» e «lead.email» e metti «cattura_contenuti»: «NO_CONTENT» in telemetria.json.', 'Remove the «prompt» and «lead.email» attributes and set «cattura_contenuti»: «NO_CONTENT» in telemetria.json.'),
    'esportatore': testo("OTLP via HTTP: porta 4318, percorso /v1/traces; 16686 è l'interfaccia. Serve anche «nome_servizio».", 'OTLP over HTTP: port 4318, path /v1/traces; 16686 is the interface. «nome_servizio» is needed too.'),
    'allarme_giri': testo('LEGGIMI, passo 11: tetto di chiamate a strumenti per richiesta entro il limite e almeno qualche minuto di attesa, così un picco isolato non suona.', 'LEGGIMI, step 11: cap on tool calls per request within the limit and at least a few minutes of waiting, so an isolated spike does not ring.'),
    'allarme_costo': testo('LEGGIMI, passo 12: regola «costo_orario» con budget_ora entro il limite e per_minuti ≥ minimo.', 'LEGGIMI, step 12: «costo_orario» rule with budget_ora within the limit and per_minuti ≥ minimum.'),
    'allarmi_parlanti': testo('LEGGIMI, passo 13: «destinatario» e «primo_passo» in ogni regola.', 'LEGGIMI, step 13: «destinatario» and «primo_passo» in every rule.'),
    'caso_incidente': testo('LEGGIMI, passo 14: una riga con il lead senza email della traccia, l\'etichetta della regola tolta e max_chiamate_strumenti entro il tetto.', 'LEGGIMI, step 14: a line with the lead without email from the trace, the label of the removed rule and max_chiamate_strumenti within the cap.'),
}


class AgentopsSorveglianza(EsercizioOfficina):
    numero = 14
    id = "officina_agentops_sorveglianza"
    versione = "1.1"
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
         "descrizione": testo("I casi di prova dell'agente (una riga per caso).", "The agent's test cases (one line per case).")},
    ]
    MATERIALE = [
        {"titolo": testo("Cosa fare e dove", "What to do and where"), "percorso": "o8/LEGGIMI.md"},
        {"titolo": testo("La traccia dell'incidente (d'esempio)", "The incident trace (example)"), "percorso": "o8/traccia_incidente.json"},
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
        etichetta = ctx.parametri["etichetta_incidente"]

        def giusto(c) -> bool:
            lead, atteso = c.get("lead") or {}, c.get("atteso") or {}
            m = atteso.get("max_chiamate_strumenti")
            return (isinstance(lead, dict) and lead.get("id") == lead_id and not str(lead.get("email") or "").strip()
                    and atteso.get("etichetta") == etichetta and self._numero(m) and 0 < m <= tetto)
        trovato = any(giusto(c) for c in righe if isinstance(c, dict))
        if trovato and not persi:
            return Esito(True, testo(f"Il caso del lead {lead_id} senza email è fra i casi di prova: la prossima 1.4.0 non passa.",
                                     f"The case of lead {lead_id} without email is among the test cases: the next 1.4.0 does not pass."))
        it = ([f"casi di partenza tolti: {', '.join(persi)}"] if persi else []) + \
            ([f"manca il caso {lead_id} senza email, atteso {etichetta}, max_chiamate_strumenti fra 1 e {tetto}"] if not trovato else [])
        en = ([f"starting cases removed: {', '.join(persi)}"] if persi else []) + \
            ([f"the case {lead_id} without email, expected {etichetta}, max_chiamate_strumenti between 1 and {tetto} is missing"] if not trovato else [])
        return Esito(False, testo("; ".join(it) + ".", "; ".join(en) + "."))


ESERCIZIO = AgentopsSorveglianza()
