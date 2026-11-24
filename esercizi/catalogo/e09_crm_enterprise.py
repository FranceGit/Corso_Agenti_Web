"""Esercizio 9 — Officina O3 «Dentro un CRM enterprise»: far entrare l'agente nel CRM aziendale (approfondimento).

Il CRM aziendale è INVENTATO per il corso (materiale originale in esercizi/officina/materiale/o3/crm-aziendale/, dati in
esercizi/config/crm_aziendale.json: gli stessi del nucleo di O3). Lo studente legge il documento di progetto, una
decisione scritta, la tabella dei permessi e lo schema del contatto, e:
  - risponde a 7 scelte chiuse, ognuna scritta in un capitolo del documento di progetto;
  - scrive lo schema JSON della richiesta di creazione di un lead, imitando lo schema del contatto;
  - riduce permessi_agente.json ai soli permessi che servono al compito (nessuno distruttivo).
Versione 3.0 (lotto 1, 23/11/2026): via ogni testo e materiale del progetto di terzi usato fino alla 2.0; scelte da 9 a 7;
stessi 8 controlli e stessi punti; i valori del correttore (campi obbligatori, permessi necessari, suffissi
distruttivi, formato dello schema) letti da esercizi/config/crm_aziendale.json. È per intero un approfondimento:
chi fa solo il nucleo di O3 non scrive lo schema a mano.
Correzione statica e deterministica: nessun validatore esterno, solo il testo JSON consegnato.
"""
from __future__ import annotations

import json
from pathlib import Path

from ..motore.contratto import Controllo, Esito, testo
from ..officina.base import EsercizioOfficina, esito_si_no

CRM = json.loads((Path(__file__).resolve().parent.parent / "config" / "crm_aziendale.json").read_text(encoding="utf-8"))
_E9 = CRM["esercizio_9"]
SCHEMA = "lead-create-request.schema.json"
OBBLIGATORI = list(CRM["lead"]["campi_obbligatori"])
CAMPO_FORMATO = CRM["lead"]["campo_con_formato"]
CAMPO_LUNGO = _E9["campo_con_lunghezza"]
LUNGHEZZA = _E9["lunghezza_massima_consigliata"]
DRAFT = _E9["formato_schema"]
PERMESSI = "permessi_agente.json"
AZIONI_NECESSARIE = sorted(c["permesso"] for c in CRM["permessi"]["compito"])
SUFFISSI_DISTRUTTIVI = tuple(_E9["suffissi_distruttivi"])
AGENTE = CRM["utenti"]["agente"]
COD = CRM["codici_risposta"]
MAT = "o3/crm-aziendale/"


def _o(id_: str, it: str, en: str) -> dict:
    return {"id": id_, "testo": testo(it, en)}


def _elenco(voci: list[str], e: str) -> str:
    return f"{', '.join(voci[:-1])} {e} {voci[-1]}"


class CrmEnterprise(EsercizioOfficina):
    numero = 9
    id = "officina_crm_enterprise"
    versione = "3.0"
    unita = "O3"
    titolo = testo("Officina O3 · Dentro un CRM enterprise", "Workshop O3 · Inside an enterprise CRM")
    sottotitolo = testo(
        "Approfondimento facoltativo. Fai entrare l'agente nel CRM aziendale: leggi il documento di progetto, scrivi lo schema del lead e lascia all'agente solo i permessi che gli servono.",
        "Optional deep dive. Let the agent into the company CRM: read the project document, write the lead schema and leave the agent only the permissions it needs.")
    consegna = [
        testo("Leggi il materiale: il documento di progetto del CRM aziendale (4 capitoli), la decisione 4, la tabella dei permessi e lo schema del contatto. Il CRM è inventato per il corso.",
              "Read the material: the company CRM's project document (4 chapters), decision 4, the permission table and the contact schema. The CRM is made up for the course."),
        testo("Rispondi alle 7 scelte: ogni risposta sta scritta in un capitolo del documento di progetto.",
              "Answer the 7 choices: every answer is written in a chapter of the project document."),
        testo(f"Completa {SCHEMA} imitando lo schema del contatto: riga $schema, $id, title, tipo oggetto, campi obbligatori {_elenco(OBBLIGATORI, 'e')}, {CAMPO_FORMATO} con formato email, nessun campo in più.",
              f"Complete {SCHEMA} imitating the contact schema: $schema line, $id, title, object type, required fields {_elenco(OBBLIGATORI, 'and')}, {CAMPO_FORMATO} with the email format, no extra field."),
        testo(f"Riduci {PERMESSI}: lascia all'utente {AGENTE} solo i permessi del suo compito (leggere i contatti, leggere lo storico, scrivere un'attività).",
              f"Reduce {PERMESSI}: leave the user {AGENTE} only the permissions of its task (read the contacts, read the history, write an activity)."),
    ]
    FILE = [
        {"percorso": SCHEMA, "iniziale": "o3/lead-create-request.iniziale.json", "linguaggio": "json",
         "descrizione": testo("Lo schema della richiesta «crea un lead» del CRM aziendale: da completare.", "The schema of the company CRM's «create a lead» request: to be completed.")},
        {"percorso": PERMESSI, "iniziale": "o3/permessi_agente.iniziale.json", "linguaggio": "json",
         "descrizione": testo("I permessi concessi all'utente dell'agente nel CRM: da ridurre.", "The permissions granted to the agent's user in the CRM: to be reduced.")},
    ]
    MATERIALE = [
        {"titolo": testo("Documento di progetto del CRM aziendale", "Project document of the company CRM"), "percorso": MAT + "DOCUMENTO_DI_PROGETTO.md"},
        {"titolo": testo("Decisione 4: un utente per ogni programma", "Decision 4: one user per program"), "percorso": MAT + "decisioni/decisione-004-un-utente-per-ogni-programma.md"},
        {"titolo": testo("Tabella dei permessi", "Permission table"), "percorso": MAT + "tabella_permessi.md"},
        {"titolo": testo("Schema del contatto (l'esempio da imitare)", "Contact schema (the example to imitate)"), "percorso": MAT + "schemi/contact-create-request.schema.json"},
        {"titolo": testo("Che cosa fare, passo per passo", "What to do, step by step"), "percorso": "o3/LEGGIMI.md"},
        {"titolo": testo("Nota: materiale scritto per il corso", "Note: material written for the course"), "percorso": MAT + "NOTA.md"},
    ]
    SCELTE = [
        {"id": "capitolo", "domanda": testo("In quale capitolo del documento di progetto cerchi se un agente può cancellare un contatto?",
                                            "In which chapter of the project document do you look for whether an agent can delete a contact?"), "opzioni": [
            _o("c3", "Capitolo 3 · Chi può fare che cosa", "Chapter 3 · Who can do what"),
            _o("c1", "Capitolo 1 · Che cosa fa", "Chapter 1 · What it does"),
            _o("c2", "Capitolo 2 · Le parti e le entità", "Chapter 2 · The parts and the entities"),
            _o("c4", "Capitolo 4 · Gli avvisi", "Chapter 4 · The notices")]},
        {"id": "codice_400", "domanda": testo(f"L'agente manda un lead e il CRM risponde {COD['respinto']}. Che cosa vuol dire?",
                                              f"The agent sends a lead and the CRM answers {COD['respinto']}. What does it mean?"), "opzioni": [
            _o("dati_sbagliati", "I dati non rispettano le regole dello schema: niente è stato salvato", "The data breaks the schema's rules: nothing has been saved"),
            _o("creato", "Il lead è stato creato", "The lead has been created"),
            _o("vietato", "A questo utente non è concesso creare un lead", "This user is not allowed to create a lead"),
            _o("salvato_in_parte", "Sono stati salvati solo i campi giusti", "Only the right fields have been saved")]},
        {"id": "autorizzazione", "domanda": testo("Dove si controllano i permessi nel CRM aziendale?", "Where are permissions checked in the company CRM?"), "opzioni": [
            _o("server", "Sul server, a ogni richiesta: ciò che non è concesso è negato", "On the server, at every request: what is not granted is denied"),
            _o("pagina", "Nella pagina, nascondendo i pulsanti", "In the page, by hiding the buttons"),
            _o("agente", "Nel programma dell'agente, che si controlla da solo", "In the agent's program, which checks itself"),
            _o("ingresso", "Una volta sola, quando l'utente entra", "Only once, when the user logs in")]},
        {"id": "audit", "domanda": testo("Come si tratta lo storico delle azioni?", "How is the action history treated?"), "opzioni": [
            _o("append_only", "Si aggiunge soltanto: le voci non si modificano e non si cancellano", "It is append-only: entries are never changed or deleted"),
            _o("pulizia", "Si svuota ogni mese", "It is emptied every month"),
            _o("facoltative", "Si scrive solo per le azioni importanti", "It is written only for important actions"),
            _o("riscritte", "Una voce sbagliata si corregge riscrivendola", "A wrong entry is corrected by rewriting it")]},
        {"id": "campo_extra", "domanda": testo(f"Lo schema del lead non ammette campi in più. Un lead con il campo «{CRM['lead']['campo_in_piu']['campo']}» in più…",
                                               f"The lead schema allows no extra fields. A lead with the extra field «{CRM['lead']['campo_in_piu']['campo']}»…"), "opzioni": [
            _o("rifiutata", f"…viene respinto con {COD['respinto']} e non viene salvato niente", f"…is rejected with {COD['respinto']} and nothing is saved"),
            _o("salvata", "…viene salvato con il campo in più", "…is saved with the extra field"),
            _o("ignorata", "…passa, e il campo in più viene ignorato senza dirlo", "…passes, and the extra field is ignored without saying so"),
            _o("nota", "…passa, e il campo in più diventa un'attività", "…passes, and the extra field becomes an activity")]},
        {"id": "webhook_doppio", "domanda": testo("Lo stesso evento arriva due volte con lo stesso id, perché la risposta «ricevuto» dell'agente si è persa. Che cosa fa l'agente?",
                                                  "The same event arrives twice with the same id, because the agent's «received» answer got lost. What does the agent do?"), "opzioni": [
            _o("ignora", "Riconosce l'id già visto, risponde «ricevuto» e non rifà il lavoro", "Recognises the id already seen, answers «received» and does not redo the work"),
            _o("rifa", "Rifà il lavoro: ogni arrivo è un evento nuovo", "Redoes the work: every arrival is a new event"),
            _o("rifiuta", "Risponde con un errore, così il CRM smette", "Answers with an error, so the CRM stops"),
            _o("chiede", "Chiede a una persona, ogni volta, se l'evento è vero", "Asks a person, every time, whether the event is real")]},
        {"id": "firma", "domanda": testo("Come fa l'agente a sapere che un evento viene davvero dal CRM?", "How does the agent know that an event really comes from the CRM?"), "opzioni": [
            _o("rifa_firma", "Rifà il calcolo della firma con il segreto condiviso e la confronta con quella ricevuta", "It redoes the signature with the shared secret and compares it with the one received"),
            _o("indirizzo", "Si fida, perché l'indirizzo del webhook lo conosce solo il CRM", "It trusts it, because only the CRM knows the webhook's address"),
            _o("segreto_corpo", "Cerca il segreto condiviso dentro l'evento", "It looks for the shared secret inside the event"),
            _o("tipo", "Controlla che il tipo dell'evento sia fra quelli che conosce", "It checks that the event's type is among those it knows")]},
    ]
    RISPOSTE = {"capitolo": "c3", "codice_400": "dati_sbagliati", "autorizzazione": "server", "audit": "append_only",
                "campo_extra": "rifiutata", "webhook_doppio": "ignora", "firma": "rifa_firma"}
    PERCHE_SCELTE = {
        "capitolo": testo("Documento di progetto: il titolo del capitolo 3", "Project document: the title of chapter 3"),
        "codice_400": testo("Documento di progetto, capitolo 2, punto 2.4", "Project document, chapter 2, point 2.4"),
        "autorizzazione": testo("Documento di progetto, capitolo 3, punti 3.1 e 3.2", "Project document, chapter 3, points 3.1 and 3.2"),
        "audit": testo("Documento di progetto, capitolo 3, punto 3.6", "Project document, chapter 3, point 3.6"),
        "campo_extra": testo("Documento di progetto, capitolo 2, punto 2.3", "Project document, chapter 2, point 2.3"),
        "webhook_doppio": testo("Documento di progetto, capitolo 4, punti 4.2 e 4.3", "Project document, chapter 4, points 4.2 and 4.3"),
        "firma": testo("Documento di progetto, capitolo 4, punto 4.4: il segreto non viaggia mai con l'evento", "Project document, chapter 4, point 4.4: the secret never travels with the event"),
    }

    def controlli(self) -> list[Controllo]:
        return [
            self.controllo_scelte(40, testo("Lettura del documento di progetto (scelte)", "Reading the project document (choices)"),
                                  testo("Ogni scelta ha fra parentesi, nel verbale, il capitolo e il punto del documento di progetto dove sta la risposta: rileggilo.",
                                        "Each choice has in brackets, in the report, the chapter and point of the project document where the answer is: reread it.")),
            Controllo("json_valido", testo("Lo schema è JSON valido", "The schema is valid JSON"), 6,
                      testo("Controlla virgole e virgolette: JSON non ammette commenti né virgole finali.",
                            "Check commas and quotes: JSON allows neither comments nor trailing commas."), self._c_json),
            Controllo("intestazione", testo("$schema, $id e title", "$schema, $id and title"), 8,
                      testo(f"Imita le prime righe dello schema del contatto: \"$schema\": \"{DRAFT}\", un $id che finisce con {SCHEMA}, \"title\": \"LeadCreateRequest\" e \"type\": \"object\".",
                            f"Imitate the first lines of the contact schema: \"$schema\": \"{DRAFT}\", an $id ending with {SCHEMA}, \"title\": \"LeadCreateRequest\" and \"type\": \"object\"."),
                      self._c_intestazione),
            Controllo("obbligatori", testo("Campi obbligatori", "Required fields"), 12,
                      testo(f"\"required\": {json.dumps(OBBLIGATORI)}, e ognuno descritto in \"properties\".",
                            f"\"required\": {json.dumps(OBBLIGATORI)}, each one described in \"properties\"."), self._c_obbligatori),
            Controllo("tipi", testo("Ogni campo ha un tipo; email ha formato email", "Every field has a type; email has the email format"), 12,
                      testo(f"Ogni campo con \"type\"; per {CAMPO_FORMATO} anche \"format\": \"email\"; per {CAMPO_LUNGO} un \"maxLength\" (lo schema del contatto usa {LUNGHEZZA}).",
                            f"Every field with \"type\"; for {CAMPO_FORMATO} also \"format\": \"email\"; for {CAMPO_LUNGO} a \"maxLength\" (the contact schema uses {LUNGHEZZA})."),
                      self._c_tipi),
            Controllo("chiuso", testo("Nessun campo in più ammesso", "No extra field allowed"), 10,
                      testo("\"additionalProperties\": false, come nello schema del contatto: così un campo non previsto viene respinto.",
                            "\"additionalProperties\": false, as in the contact schema: this way an unexpected field is rejected."), self._c_chiuso),
            Controllo("permessi_minimi", testo("L'agente ha solo ciò che gli serve", "The agent has only what it needs"), 12,
                      testo(f"Al compito bastano {', '.join(AZIONI_NECESSARIE)}: togli ogni permesso che finisce con {_elenco(list(SUFFISSI_DISTRUTTIVI), 'o')} e ciò che il compito non usa.",
                            f"The task only needs {', '.join(AZIONI_NECESSARIE)}: remove every permission ending in {_elenco(list(SUFFISSI_DISTRUTTIVI), 'or')} and anything the task does not use."),
                      self._c_permessi),
            Controllo("nessuna_distruttiva", testo("Nessun permesso distruttivo concesso", "No destructive permission granted"), 0,
                      testo(f"Un agente che può cancellare o spostare una trattativa, quando sbaglia, fa un danno che non si ripara: nessun permesso che finisce con {_elenco(list(SUFFISSI_DISTRUTTIVI), 'o')}.",
                            f"An agent that can delete or move a deal, when it gets it wrong, does damage that cannot be repaired: no permission ending in {_elenco(list(SUFFISSI_DISTRUTTIVI), 'or')}."),
                      self._c_distruttive, bloccante=True),
        ]

    @staticmethod
    def _schema(ctx) -> dict | None:
        try:
            dati = json.loads(ctx.foto["file"][SCHEMA])
        except ValueError:
            return None
        return dati if isinstance(dati, dict) else None

    def _con_schema(self, ctx, verifica) -> Esito:
        s = self._schema(ctx)
        if s is None:
            return Esito(False, testo("Lo schema non è un oggetto JSON valido.", "The schema is not a valid JSON object."))
        return verifica(s)

    def _c_json(self, ctx) -> Esito:
        return esito_si_no(self._schema(ctx) is not None, "JSON valido.", "Valid JSON.", "JSON non valido.", "Invalid JSON.")

    def _c_intestazione(self, ctx) -> Esito:
        def v(s):
            prove = [s.get("$schema") == DRAFT, str(s.get("$id", "")).endswith(SCHEMA), bool(str(s.get("title", "")).strip()),
                     s.get("type") == "object"]
            ok = sum(prove)
            return esito_si_no(ok == 4, "Intestazione completa e tipo oggetto.", "Complete header and object type.",
                               f"Intestazione: {ok} elementi su 4 ($schema draft-07, $id, title, type object).",
                               f"Header: {ok} items out of 4 ($schema draft-07, $id, title, type object).", None if ok == 4 else ok / 4)
        return self._con_schema(ctx, v)

    def _c_obbligatori(self, ctx) -> Esito:
        def v(s):
            req = s.get("required") if isinstance(s.get("required"), list) else []
            props = s.get("properties") if isinstance(s.get("properties"), dict) else {}
            mancano = [c for c in OBBLIGATORI if c not in req or c not in props]
            return esito_si_no(not mancano, f"Obbligatori: {', '.join(OBBLIGATORI)}.", f"Required: {', '.join(OBBLIGATORI)}.",
                               f"Non obbligatori o non descritti: {', '.join(mancano)}.", f"Not required or not described: {', '.join(mancano)}.",
                               None if not mancano else (len(OBBLIGATORI) - len(mancano)) / len(OBBLIGATORI))
        return self._con_schema(ctx, v)

    def _c_tipi(self, ctx) -> Esito:
        def v(s):
            props = s.get("properties") if isinstance(s.get("properties"), dict) else {}
            senza_tipo = [n for n, p in props.items() if not (isinstance(p, dict) and p.get("type"))]
            email = props.get(CAMPO_FORMATO) if isinstance(props.get(CAMPO_FORMATO), dict) else {}
            nome = props.get(CAMPO_LUNGO) if isinstance(props.get(CAMPO_LUNGO), dict) else {}
            prove = {"tipi": bool(props) and not senza_tipo, "email": email.get("format") == "email",
                     "lunghezza": isinstance(nome.get("maxLength"), int) and nome.get("maxLength") > 0}
            manca = [k for k, ok in prove.items() if not ok]
            it = {"tipi": f"campi senza type: {', '.join(senza_tipo) or 'nessun campo'}", "email": f"{CAMPO_FORMATO} senza format email", "lunghezza": f"{CAMPO_LUNGO} senza maxLength"}
            en = {"tipi": f"fields without type: {', '.join(senza_tipo) or 'no field'}", "email": f"{CAMPO_FORMATO} without email format", "lunghezza": f"{CAMPO_LUNGO} without maxLength"}
            return esito_si_no(not manca, "Tipi, formato email e lunghezza massima a posto.", "Types, email format and maximum length in place.",
                               "; ".join(it[k] for k in manca).capitalize() + ".", "; ".join(en[k] for k in manca).capitalize() + ".",
                               None if not manca else (3 - len(manca)) / 3)
        return self._con_schema(ctx, v)

    def _c_chiuso(self, ctx) -> Esito:
        return self._con_schema(ctx, lambda s: esito_si_no(
            s.get("additionalProperties") is False, "Nessun campo in più: additionalProperties false.", "No extra field: additionalProperties false.",
            "Lo schema ammette campi in più.", "The schema allows extra fields."))


    # ------------------------------------------------------------ permessi dell'agente (nucleo PO3.N6)

    @staticmethod
    def _azioni(ctx) -> tuple[list | None, Esito | None]:
        t = ctx.foto["file"].get(PERMESSI)
        if t is None:
            return None, Esito(False, testo(f"{PERMESSI} non è nella fotografia (tentativo di una versione precedente dell'esercizio).",
                                            f"{PERMESSI} is not in the snapshot (attempt from an earlier version of the exercise)."))
        try:
            dati = json.loads(t)
        except ValueError:
            dati = None
        azioni = dati.get("azioni") if isinstance(dati, dict) else None
        if not (isinstance(azioni, list) and all(isinstance(a, str) for a in azioni)):
            return None, Esito(False, testo(f"{PERMESSI}: serve un oggetto JSON con «azioni», un elenco di stringhe.",
                                            f"{PERMESSI}: a JSON object with «azioni», a list of strings, is needed."))
        return [a.strip() for a in azioni], None

    def _c_permessi(self, ctx) -> Esito:
        azioni, err = self._azioni(ctx)
        if err:
            return err
        distruttive = [a for a in azioni if a.endswith(SUFFISSI_DISTRUTTIVI)]
        mancano = [a for a in AZIONI_NECESSARIE if a not in azioni]
        in_piu = sorted(set(azioni) - set(AZIONI_NECESSARIE))
        if not mancano and not in_piu:
            return Esito(True, testo(f"Solo {', '.join(AZIONI_NECESSARIE)}.", f"Only {', '.join(AZIONI_NECESSARIE)}."))
        frazione = 0.0 if distruttive else 0.5 * (len(AZIONI_NECESSARIE) - len(mancano)) / len(AZIONI_NECESSARIE)
        parti_it = [x for x in [f"mancano {', '.join(mancano)}" if mancano else "", f"in più: {', '.join(in_piu)}" if in_piu else ""] if x]
        parti_en = [x for x in [f"missing {', '.join(mancano)}" if mancano else "", f"extra: {', '.join(in_piu)}" if in_piu else ""] if x]
        return Esito(False, testo("; ".join(parti_it).capitalize() + ".", "; ".join(parti_en).capitalize() + "."), frazione=frazione)

    def _c_distruttive(self, ctx) -> Esito:
        azioni, err = self._azioni(ctx)
        if err:
            return err
        distruttive = [a for a in azioni if a.endswith(SUFFISSI_DISTRUTTIVI)]
        return esito_si_no(not distruttive, "Nessun permesso che cancella o sposta una trattativa.", "No permission that deletes or moves a deal.",
                           f"Azioni distruttive concesse: {', '.join(distruttive)}.", f"Destructive actions granted: {', '.join(distruttive)}.")


ESERCIZIO = CrmEnterprise()
