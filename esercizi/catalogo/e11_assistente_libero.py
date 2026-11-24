"""Esercizio 11 — Officina O5 «L'assistente su modelli gratuiti»: configurare l'assistente a tre backend senza chiavi nel repo.

Versione 2.0 (PO5.1-PO5.4). Dal lotto 1 (23/11/2026) e' un APPROFONDIMENTO facoltativo: il modulo O5 si supera con le
schede di nucleo PO5.N1-PO5.N8 e con l'esercizio guidato del portale. Lo studente sistema:
  - assistente.json (partenza: backend groq nel file, una chiave scritta, un modello fuori dal piano gratuito,
    perche' mancanti, ciclo_strumenti senza tetto ne' conferma);
  - schema_qualifica.json (partenza: categoria libera, punteggio stringa, motivo facoltativo, campi in piu' ammessi);
e risponde a 6 scelte. Il correttore usa lo STESSO validatore dell'assistente (esercizi/assistente/configurazione.py)
e lo stesso validatore minimo di schema (esercizi/assistente/schema_minimo.py), piu' controlli propri.
Modelli gratuiti, limiti del piano e output fissi del backend finto vengono dalla configurazione di riferimento
(esercizi/assistente/assistente.json, l'unico posto da cambiare quando Groq cambia); il resto della chiave da
esercizi/catalogo/dati/e11_assistente.json. Nessun modello viene chiamato: gli output si provano contro lo schema.
"""
from __future__ import annotations

import json
from pathlib import Path

from ..assistente.configurazione import FILE_PREDEFINITO, _segreti, valida
from ..assistente.schema_minimo import errori_schema, valida_valore
from ..motore.contratto import Controllo, Esito, testo
from ..officina import analisi as A
from ..officina.base import EsercizioOfficina, esito_si_no

FILE = "assistente.json"
SCHEMA = "schema_qualifica.json"
DATI = json.loads((Path(__file__).parent / "dati" / "e11_assistente.json").read_text(encoding="utf-8"))
RIFERIMENTO = json.loads(FILE_PREDEFINITO.read_text(encoding="utf-8"))
SCHEMA_RIFERIMENTO = json.loads((FILE_PREDEFINITO.parent / RIFERIMENTO["qualifica"]["schema"]).read_text(encoding="utf-8"))
CATEGORIE = SCHEMA_RIFERIMENTO["properties"]["categoria"]["enum"]


def _o(id_: str, it: str, en: str) -> dict:
    return {"id": id_, "testo": testo(it, en)}


class AssistenteLibero(EsercizioOfficina):
    numero = 11
    id = "officina_assistente_libero"
    versione = "2.1"  # 2.1: nomi degli output fissi del backend finto (chiave del correttore) inventati per il corso, 22/11/2026; 23/11: solo testi (output, backend)
    unita = "O5"
    titolo = testo("Officina O5 · L'assistente su modelli gratuiti", "Workshop O5 · The assistant on free models")
    sottotitolo = testo(
        "Approfondimento facoltativo. Un assistente, tre backend: finto per i test, Ollama sul tuo computer, Groq gratis in rete. La configurazione di partenza però porta una chiave nel repo.",
        "Optional deep dive. One assistant, three backends: fake for tests, Ollama on your computer, Groq free over the network. The starting configuration, though, puts a key in the repo.")
    consegna = [
        testo("Leggi l'assistente (assistente/__init__.py, backend.py, ciclo.py): chi sceglie il backend, da dove arriva la chiave, come si controlla un output, quando il ciclo si ferma.",
              "Read the assistant (assistente/__init__.py, backend.py, ciclo.py): who chooses the backend, where the key comes from, how an output is validated, when the loop stops."),
        testo(f"Sistema {FILE}: nel repo il backend resta «finto», nessuna chiave scritta (solo il nome della variabile), modello Groq del piano gratuito, un perché per ogni scelta.",
              f"Fix {FILE}: in the repo the backend stays «finto», no key written (only the variable name), a free-plan Groq model, a reason for every choice."),
        testo(f"Sistema {SCHEMA}: categoria da un elenco chiuso ({', '.join(CATEGORIE)}), punteggio intero da 0 a 100, motivo breve, tutti obbligatori, nessun campo in più.",
              f"Fix {SCHEMA}: category from a closed list ({', '.join(CATEGORIE)}), integer score from 0 to 100, short reason, all required, no extra field."),
        testo("Prova: python -m assistente --qualifica \"Marco Ruggeri\" --schema officina/o5/schema_qualifica.json con il backend finto: gli output sbagliati devono fermarsi con un errore che nomina il campo.",
              "Try: python -m assistente --qualifica \"Marco Ruggeri\" --schema officina/o5/schema_qualifica.json with the fake backend: wrong outputs must stop with an error naming the field."),
        testo(f"In {FILE} completa ciclo_strumenti: max_giri, strumenti che chiedono conferma, secondi di cache delle letture, richieste al minuto entro il limite indicativo del piano gratuito, ognuno col suo _why. Rispondi alle scelte.",
              f"In {FILE} complete ciclo_strumenti: max_giri, tools that ask for confirmation, read cache seconds, requests per minute within the free plan's indicative limit, each with its _why. Answer the choices."),
    ]
    FILE = [{"percorso": FILE, "iniziale": "o5/assistente.iniziale.json", "linguaggio": "json",
             "descrizione": testo("La configurazione dell'assistente (finisce nel repo).", "The assistant configuration (it ends up in the repo).")},
            {"percorso": SCHEMA, "iniziale": "o5/schema_qualifica.iniziale.json", "linguaggio": "json",
             "descrizione": testo("Lo schema della qualifica del lead: la forma che il modello deve rispettare.",
                                  "The lead qualification schema: the shape the model must respect.")}]
    MATERIALE = [
        {"titolo": testo("Come si usa l'assistente", "How to use the assistant"), "percorso": "o5/LEGGIMI.md"},
    ]
    SCELTE = [
        {"id": "chiave_assente", "domanda": testo("Backend groq e GROQ_API_KEY assente: che cosa fa l'assistente?",
                                                   "Groq backend and GROQ_API_KEY missing: what does the assistant do?"),
         "opzioni": [_o("errore_parlante", "Si ferma subito con un errore che nomina GROQ_API_KEY e dice come impostarla", "It stops at once with an error that names GROQ_API_KEY and says how to set it"),
                     _o("ripiega", "Passa da solo al backend finto", "It switches to the fake backend by itself"),
                     _o("vuota", "Risponde con una stringa vuota", "It answers with an empty string"),
                     _o("incorporata", "Usa una chiave di prova incorporata", "It uses a built-in test key")]},
        {"id": "limite_429", "domanda": testo("Groq risponde HTTP 429. Che cosa deve fare l'assistente?", "Groq answers HTTP 429. What must the assistant do?"),
         "opzioni": [_o("dire_e_attendere", "Dire che il limite gratuito è raggiunto e fra quanto riprovare, senza inventare una risposta", "Say the free limit is reached and when to retry, without inventing an answer"),
                     _o("finto_muto", "Rispondere col backend finto senza dirlo", "Answer with the fake backend without saying so"),
                     _o("ritenta", "Riprovare subito, all'infinito", "Retry at once, forever"),
                     _o("pagamento", "Passare a un modello a pagamento", "Switch to a paid model")]},
        {"id": "perche_finto", "domanda": testo("Perché test e correttore usano il backend finto?", "Why do tests and the grader use the fake backend?"),
         "opzioni": [_o("riproducibile", "Dà sempre la stessa risposta, senza rete né costi: il voto si ripete identico", "It always gives the same answer, with no network or cost: the score repeats identically"),
                     _o("migliore", "Risponde meglio del modello vero", "It answers better than the real model"),
                     _o("vietato", "Groq vieta di usare il piano gratuito per i test", "Groq forbids using the free plan for tests"),
                     _o("veloce", "È più veloce da scrivere", "It is quicker to write")]},
        {"id": "argomenti_groq", "domanda": testo("Groq risponde con tool_calls. In che forma arrivano gli argomenti?",
                                                   "Groq answers with tool_calls. In what form do the arguments arrive?"),
         "opzioni": [_o("stringa", "Una stringa JSON da leggere e validare", "A JSON string to parse and validate"),
                     _o("oggetto", "Un oggetto già validato", "An already validated object"),
                     _o("xml", "Un blocco XML", "An XML block"),
                     _o("testo", "Testo libero nella risposta", "Free text in the answer")]},
        {"id": "uscita_storta", "domanda": testo("Il modello restituisce punteggio «alto». Che cosa fa l'assistente?",
                                                  "The model returns score «alto». What does the assistant do?"),
         "opzioni": [_o("errore", "Un errore che nomina il campo; al massimo un nuovo tentativo dichiarato", "An error naming the field; at most one declared retry"),
                     _o("converte", "Converte «alto» in 80", "It converts «alto» into 80"),
                     _o("salta", "Salva il lead senza punteggio", "It saves the lead without a score"),
                     _o("ripete", "Ripete la richiesta finché non va", "It repeats the request until it works")]},
        {"id": "conto_chiamate", "domanda": testo("Un ciclo da 4 giri per 10 lead: quante chiamate al modello, senza cache?",
                                                   "A 4-round loop for 10 leads: how many calls to the model, without cache?"),
         "opzioni": [_o("40", "40", "40"), _o("10", "10", "10"), _o("4", "4", "4"), _o("14", "14", "14")]},
    ]
    RISPOSTE = {"chiave_assente": "errore_parlante", "limite_429": "dire_e_attendere", "perche_finto": "riproducibile",
                "argomenti_groq": "stringa", "uscita_storta": "errore", "conto_chiamate": "40"}
    PERCHE_SCELTE = {"chiave_assente": testo("BackendGroq.chiave()", "BackendGroq.chiave()"),
                     "limite_429": testo("mai un ripiego silenzioso", "never a silent fallback"),
                     "perche_finto": testo("e' lo stesso principio del registro del livello 1", "same principle as the level 1 log"),
                     "argomenti_groq": testo("function.arguments e' una stringa: json.loads e poi lo schema", "function.arguments is a string: json.loads and then the schema"),
                     "uscita_storta": testo("chiedi_strutturato in ciclo.py: nessun valore aggiustato", "chiedi_strutturato in ciclo.py: no value adjusted"),
                     "conto_chiamate": testo("ogni giro e' una chiamata: 4 x 10", "every round is a call: 4 x 10")}

    def chiave(self, seme: int) -> dict:
        g = RIFERIMENTO["groq"]
        return {"risposte": dict(self.RISPOSTE), "modelli_groq_gratuiti": list(g["modelli_free"]), "url_groq": g["url"],
                "limiti_groq": dict(g["limiti_free_indicativi"]), "uscite_finte": dict(RIFERIMENTO["finto"]["qualifiche"]),
                "schema_riferimento": SCHEMA_RIFERIMENTO, **{k: v for k, v in DATI.items() if not k.startswith("_")}}

    def controlli(self) -> list[Controllo]:
        return [
            Controllo("config_valida", testo("La configurazione passa il validatore dell'assistente", "The configuration passes the assistant's validator"), 12,
                      testo("Il verbale elenca i problemi del validatore: sono gli stessi che vedresti con python -m assistente.",
                            "The report lists the validator's problems: they are the same you would see with python -m assistente."),
                      self._c_valida),
            Controllo("nessuna_chiave", testo("Nessuna chiave nei file", "No key in the files"), 12,
                      testo("Togli il campo con la chiave: per Groq resta solo \"variabile_chiave\": \"GROQ_API_KEY\". La chiave vive nel segreto di Codespaces o nella variabile d'ambiente.",
                            "Remove the field holding the key: for Groq only \"variabile_chiave\": \"GROQ_API_KEY\" remains. The key lives in the Codespaces secret or in the environment variable."),
                      self._c_chiave, bloccante=True),
            Controllo("backend_finto", testo("Nel repo il backend è «finto»", "In the repo the backend is «finto»"), 9,
                      testo("\"backend\": \"finto\". Groq si accende da fuori con ASSISTENTE_BACKEND=groq, senza cambiare il file versionato.",
                            "\"backend\": \"finto\". Groq is switched on from outside with ASSISTENTE_BACKEND=groq, without changing the versioned file."),
                      self._c_finto),
            Controllo("groq_gratuito", testo("Groq: modello del piano gratuito", "Groq: free-plan model"), 9,
                      testo("Scegli un modello dell'elenco gratuito di assistente/assistente.json (groq.modelli_free, per esempio quello di groq.modello) e lascia l'URL ufficiale https://api.groq.com/...",
                            "Choose a model from the free list in assistente/assistente.json (groq.modelli_free, for example the one in groq.modello) and keep the official URL https://api.groq.com/..."),
                      self._c_groq),
            Controllo("perche", testo("Un perché per ogni scelta", "A reason for every choice"), 6,
                      testo("Servono _why in testa, _why_backend, _why_temperatura e un _why in ogni sezione (finto, ollama, groq).",
                            "You need _why at the top, _why_backend, _why_temperatura and a _why in every section (finto, ollama, groq)."),
                      self._c_perche),
            Controllo("schema_chiuso", testo("Schema della qualifica chiuso e rigoroso", "Closed, strict qualification schema"), 10,
                      testo(f"type object; categoria con enum {'/'.join(CATEGORIE)}; punteggio integer con minimum 0 e maximum 100; motivo string con maxLength; required con tutti e tre; additionalProperties false: è anche la forma che la modalità rigorosa richiede.",
                            f"type object; categoria with enum {'/'.join(CATEGORIE)}; punteggio integer with minimum 0 and maximum 100; motivo string with maxLength; required with all three; additionalProperties false: it is also the shape strict mode requires."),
                      self._c_schema),
            Controllo("simulazione_uscite", testo("Output nascosti contro lo schema", "Hidden outputs against the schema"), 15,
                      testo("Il correttore prova i 6 output fissi del backend finto (3 giusti; punteggio «alto», categoria «bollente», campo in più «azione») con il validatore minimo dell'assistente: i giusti passano, gli sbagliati si fermano. Provalo con --qualifica.",
                            "The grader tries the 6 fixed outputs of the fake backend (3 valid; score «alto», category «bollente», extra field «azione») with the assistant's minimal validator: valid ones pass, wrong ones stop. Try it with --qualifica."),
                      self._c_uscite),
            Controllo("ciclo_con_tetto", testo("Ciclo con tetto e conferma", "Loop with cap and confirmation"), 10,
                      testo(f"ciclo_strumenti.max_giri intero da 1 a {DATI['max_giri_massimo']} (un ciclo senza tetto può girare per sempre); {', '.join(DATI['strumenti_che_scrivono'])} fra gli strumenti_con_conferma.",
                            f"ciclo_strumenti.max_giri integer from 1 to {DATI['max_giri_massimo']} (a loop without a cap may run forever); {', '.join(DATI['strumenti_che_scrivono'])} among the strumenti_con_conferma."),
                      self._c_ciclo, bloccante=True),
            Controllo("bilancio_chiamate", testo("Bilancio delle chiamate", "Call budget"), 5,
                      testo("richieste_al_minuto non oltre il limite indicativo del piano gratuito (groq.limiti_free_indicativi del riferimento); cache_secondi_letture maggiore di zero.",
                            "richieste_al_minuto not above the free plan's indicative limit (groq.limiti_free_indicativi of the reference); cache_secondi_letture greater than zero."),
                      self._c_bilancio),
            self.controllo_scelte(12, testo("Errori, output e strumenti (scelte)", "Errors, outputs and tools (choices)")),
        ]

    @staticmethod
    def _testo(ctx, percorso: str) -> str | None:
        return ctx.foto["file"].get(percorso)

    def _assente(self, percorso: str) -> Esito:
        return Esito(False, testo(f"{percorso} non è nella fotografia (tentativo di una versione precedente dell'esercizio).",
                                  f"{percorso} is not in the snapshot (attempt from an earlier version of the exercise)."))

    def _schema_studente(self, ctx):
        t = self._testo(ctx, SCHEMA)
        if t is None:
            return None, self._assente(SCHEMA)
        try:
            s = json.loads(t)
        except ValueError:
            return None, Esito(False, testo(f"{SCHEMA} non è JSON valido.", f"{SCHEMA} is not valid JSON."))
        if not isinstance(s, dict):
            return None, Esito(False, testo(f"{SCHEMA} deve essere un oggetto JSON.", f"{SCHEMA} must be a JSON object."))
        return s, None

    def _c_schema(self, ctx) -> Esito:
        s, err = self._schema_studente(ctx)
        if err:
            return err
        props = s.get("properties") if isinstance(s.get("properties"), dict) else {}
        p = {k: props.get(k) if isinstance(props.get(k), dict) else {} for k in ("categoria", "punteggio", "motivo")}
        categorie = ctx.chiave["schema_riferimento"]["properties"]["categoria"]["enum"]
        lung = p["motivo"].get("maxLength")
        prove = {
            "oggetto": s.get("type") == "object" and not errori_schema(s),
            "categoria": p["categoria"].get("type") == "string" and isinstance(p["categoria"].get("enum"), list)
                         and sorted(p["categoria"]["enum"]) == sorted(categorie),
            "punteggio": p["punteggio"].get("type") == "integer" and p["punteggio"].get("minimum") == 0 and p["punteggio"].get("maximum") == 100,
            "motivo": p["motivo"].get("type") == "string" and isinstance(lung, int) and not isinstance(lung, bool)
                      and 0 < lung <= ctx.chiave["lunghezza_massima_motivo"],
            "obbligatori": isinstance(s.get("required"), list) and sorted(s["required"]) == ["categoria", "motivo", "punteggio"],
            "chiuso": s.get("additionalProperties") is False and sorted(props) == ["categoria", "motivo", "punteggio"],
        }
        it = {"oggetto": "type object (e schema scritto bene)", "categoria": f"categoria string con enum {categorie}",
              "punteggio": "punteggio integer con minimum 0 e maximum 100",
              "motivo": f"motivo string con maxLength fra 1 e {ctx.chiave['lunghezza_massima_motivo']}",
              "obbligatori": "required con i tre campi", "chiuso": "solo i tre campi e additionalProperties false"}
        en = {"oggetto": "type object (and a well-written schema)", "categoria": f"categoria string with enum {categorie}",
              "punteggio": "punteggio integer with minimum 0 and maximum 100",
              "motivo": f"motivo string with maxLength between 1 and {ctx.chiave['lunghezza_massima_motivo']}",
              "obbligatori": "required with the three fields", "chiuso": "only the three fields and additionalProperties false"}
        manca = [k for k, ok in prove.items() if not ok]
        return esito_si_no(not manca, "Schema chiuso: elenco chiuso, intero 0-100, motivo breve, tutti obbligatori.",
                           "Closed schema: closed list, integer 0-100, short reason, all required.",
                           "Manca: " + "; ".join(it[k] for k in manca) + ".", "Missing: " + "; ".join(en[k] for k in manca) + ".",
                           None if not manca else (len(prove) - len(manca)) / len(prove))

    def _c_uscite(self, ctx) -> Esito:
        s, err = self._schema_studente(ctx)
        if err:
            return err
        if errori_schema(s):
            return Esito(False, testo(f"Lo schema non è scritto bene: {'; '.join(errori_schema(s)[:2])}.",
                                      f"The schema is not well written: {'; '.join(errori_schema(s)[:2])}."))
        sbagliate_it, sbagliate_en = [], []
        uscite = ctx.chiave["uscite_finte"]
        for nome, uscita in sorted(uscite.items()):
            attesa = not valida_valore(uscita, ctx.chiave["schema_riferimento"])
            if (not valida_valore(uscita, s)) != attesa:
                sbagliate_it.append(f"{nome} ({'giusto ma fermato' if attesa else 'sbagliato ma accettato'})")
                sbagliate_en.append(f"{nome} ({'valid but stopped' if attesa else 'wrong but accepted'})")
        n = len(uscite)
        return esito_si_no(not sbagliate_it, f"I {n} output finiscono come devono: i giusti passano, gli sbagliati si fermano.",
                           f"The {n} outputs end as they should: valid ones pass, wrong ones stop.",
                           f"Output finiti male: {', '.join(sbagliate_it)}.", f"Outputs that ended badly: {', '.join(sbagliate_en)}.",
                           None if not sbagliate_it else (n - len(sbagliate_it)) / n)

    def _ciclo(self, ctx) -> dict:
        d = self._dati(ctx) or {}
        return d.get("ciclo_strumenti") if isinstance(d.get("ciclo_strumenti"), dict) else {}

    def _c_ciclo(self, ctx) -> Esito:
        c = self._ciclo(ctx)
        g, tetto = c.get("max_giri"), ctx.chiave["max_giri_massimo"]
        ok_g = isinstance(g, int) and not isinstance(g, bool) and 1 <= g <= tetto
        conferma = c.get("strumenti_con_conferma") if isinstance(c.get("strumenti_con_conferma"), list) else []
        senza = [s for s in ctx.chiave["strumenti_che_scrivono"] if s not in conferma]
        return esito_si_no(ok_g and not senza, f"Tetto di {g} giri; {', '.join(ctx.chiave['strumenti_che_scrivono'])} chiede conferma.",
                           f"Cap of {g} rounds; {', '.join(ctx.chiave['strumenti_che_scrivono'])} asks for confirmation.",
                           f"max_giri {'ok' if ok_g else f'non valido ({g!r}: serve un intero da 1 a {tetto})'}; senza conferma: {', '.join(senza) or 'nessuno'}.",
                           f"max_giri {'ok' if ok_g else f'not valid ({g!r}: an integer from 1 to {tetto} is needed)'}; without confirmation: {', '.join(senza) or 'none'}.")

    def _c_bilancio(self, ctx) -> Esito:
        c = self._ciclo(ctx)
        rpm, cache, limite = c.get("richieste_al_minuto"), c.get("cache_secondi_letture"), ctx.chiave["limiti_groq"]["richieste_al_minuto"]
        ok_r = isinstance(rpm, int) and not isinstance(rpm, bool) and 1 <= rpm <= limite
        ok_c = isinstance(cache, (int, float)) and not isinstance(cache, bool) and cache > 0
        return esito_si_no(ok_r and ok_c, f"{rpm} richieste al minuto (limite {limite}) e cache di {cache} secondi.",
                           f"{rpm} requests per minute (limit {limite}) and a {cache}-second cache.",
                           f"richieste_al_minuto {'ok' if ok_r else f'assente o oltre {limite}'}; cache_secondi_letture {'ok' if ok_c else 'assente o zero'}.",
                           f"richieste_al_minuto {'ok' if ok_r else f'missing or above {limite}'}; cache_secondi_letture {'ok' if ok_c else 'missing or zero'}.",
                           None if ok_r and ok_c else (ok_r + ok_c) / 2)

    @staticmethod
    def _dati(ctx):
        try:
            return json.loads(ctx.foto["file"][FILE])
        except ValueError:
            return None

    def _c_valida(self, ctx) -> Esito:
        d = self._dati(ctx)
        if d is None:
            return Esito(False, testo(f"{FILE} non è JSON valido.", f"{FILE} is not valid JSON."))
        problemi = valida(d)
        if not problemi:
            return Esito(True, testo("Il validatore dell'assistente non trova problemi.", "The assistant's validator finds no problems."))
        elenco = "; ".join(problemi[:4]) + ("…" if len(problemi) > 4 else "")
        return Esito(False, testo(f"{len(problemi)} problemi: {elenco}.", f"{len(problemi)} problems (in Italian, as printed by the assistant): {elenco}."),
                     frazione=max(0.0, 1 - len(problemi) / 6))

    def _c_chiave(self, ctx) -> Esito:
        d = self._dati(ctx)
        campi = _segreti(d) if d is not None else []
        schemi = sorted({s for t in ctx.foto["file"].values() for s in A.segreti_nel_testo(t)})
        if not campi and not schemi:
            return Esito(True, testo("Nessuna chiave nei file.", "No key in the files."))
        elenco = ", ".join(campi + [f"forma di chiave {s}" for s in schemi])
        return Esito(False, testo(f"Valori segreti nei file: {elenco}.", f"Secret values in the files: {elenco}."))

    def _c_finto(self, ctx) -> Esito:
        d = self._dati(ctx) or {}
        b = d.get("backend")
        return esito_si_no(b == "finto", "Backend del repo: finto.", "Repo backend: finto.",
                           f"Backend del repo: {b}. Test e correttore non sarebbero più ripetibili.", f"Repo backend: {b}. Tests and grader would no longer be repeatable.")

    def _c_groq(self, ctx) -> Esito:
        d = self._dati(ctx) or {}
        g = d.get("groq") if isinstance(d.get("groq"), dict) else {}
        ammessi = ctx.chiave["modelli_groq_gratuiti"]
        modello, url = g.get("modello"), str(g.get("url", ""))
        ok_m, ok_u = modello in ammessi, url == ctx.chiave["url_groq"]
        return esito_si_no(ok_m and ok_u, f"Modello gratuito {modello} sull'URL ufficiale.", f"Free model {modello} on the official URL.",
                           f"Modello «{modello}» {'ok' if ok_m else 'fuori dal piano gratuito'}; URL {'ok' if ok_u else 'non ufficiale'}.",
                           f"Model «{modello}» {'ok' if ok_m else 'outside the free plan'}; URL {'ok' if ok_u else 'not official'}.",
                           None if ok_m and ok_u else (ok_m + ok_u) / 2)

    def _c_perche(self, ctx) -> Esito:
        d = self._dati(ctx) or {}
        richiesti = {"_why": d, "_why_backend": d, "_why_temperatura": d}
        mancano = [k for k, nodo in richiesti.items() if not str(nodo.get(k, "")).strip()]
        mancano += [f"{s}._why" for s in ("finto", "ollama", "groq") if not (isinstance(d.get(s), dict) and str(d[s].get("_why", "")).strip())]
        return esito_si_no(not mancano, "Ogni scelta ha il suo perché.", "Every choice has its reason.",
                           f"Perché mancanti: {', '.join(mancano)}.", f"Missing reasons: {', '.join(mancano)}.",
                           None if not mancano else max(0.0, 1 - len(mancano) / 6))


ESERCIZIO = AssistenteLibero()
