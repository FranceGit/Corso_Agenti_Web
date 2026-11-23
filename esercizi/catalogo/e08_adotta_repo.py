"""Esercizio 8 — Officina O2 «Adotta un repo»: campagne-crm reso adottabile e il suo difetto corretto.

Repo adottato: esercizi/officina/materiale/o2/campagne-crm, programma ORIGINALE del corso con difetti piantati apposta
(nella storia: «trovato in rete, senza licenza»; nella realta': nostro, licenza MIT, vedi NOTA_DIDATTICA.md accanto).
Difetto principale: in replies.py il controllo `"interested" in label` viene PRIMA di `"not interested" in label`,
quindi ogni rifiuto diventa «interested» (il README vanta «not interested: 0»).
Il correttore:
  - esegue il replies.py consegnato nel BANCO (esercizi/officina/banco_risposte.py: controllo dell'albero sintattico,
    processo isolato, tempo massimo) al momento della fotografia;
  - legge Dockerfile, requirements.txt, .env.example e docker-compose.yml come testo (analisi statica).
Versione 3.0 (V5, 23/11/2026): riscritto sul repo originale. Nessun valore qui: dipendenze necessarie e inutili, nome
della chiave, versione minima di Python, pesi dei controlli e casi del banco stanno in
esercizi/config/campagne_crm.json; se una chiave manca il modulo non si carica e l'errore la nomina.
"""
from __future__ import annotations

import json
from pathlib import Path

from ..motore.contratto import Controllo, Esito, testo
from ..officina import analisi as A
from ..officina import banco_risposte as banco
from ..officina.base import EsercizioOfficina, esito_si_no

FILE_CONFIG = Path(__file__).resolve().parent.parent / "config" / "campagne_crm.json"
CFG = json.loads(FILE_CONFIG.read_text(encoding="utf-8"))
E8 = CFG["esercizio_8"]
REPO = "o2/" + CFG["percorsi"]["repo"] + "/"
RISPOSTE_PY = banco.FILE
CHIAVE = CFG["variabili"]["chiave"]
PACCHETTI_NECESSARI = list(CFG["correzioni"]["dipendenze_tenute"])
PACCHETTI_INUTILI = list(CFG["attesi"]["dipendenze_inutili"])
PYTHON_MINIMO = tuple(E8["python_minimo"])
BASE_VECCHIA, BASE_NUOVA = CFG["attesi"]["base_docker"], CFG["correzioni"]["base_docker"]
PORTA, LOCALE = CFG["attesi"]["porta"], CFG["correzioni"]["indirizzo_porta"]
INDIRIZZI_LOCALI = tuple(E8["indirizzi_locali"])
PUNTI = E8["punti"]
DIFETTO = banco.GRUPPI["difetto"][0]          # l'etichetta del caso bloccante: «not interested»
N_CONTATTI = CFG["attesi"]["contatti"]
MESSAGGIO_OK = CFG["attesi"]["chiave_scaduta"]["message"]
PY_MIN = f"{PYTHON_MINIMO[0]}.{PYTHON_MINIMO[1]}"
NEC, INU = ", ".join(PACCHETTI_NECESSARI), ", ".join(PACCHETTI_INUTILI)


class AdottaRepo(EsercizioOfficina):
    numero = 8
    id = "officina_adotta_repo"
    versione = E8["versione"]
    unita = "O2"
    titolo = testo("Officina O2 · Adotta un repo", "Workshop O2 · Adopt a repo")
    sottotitolo = testo(
        "campagne-crm, un programma per campagne di vendita trovato in rete: dipendenze senza versione, una chiave che nessuno ti dice di impostare e un difetto che conta i «no» fra gli interessati. Adottalo davvero.",
        "campagne-crm, a sales-campaign program found online: unversioned dependencies, a key nobody tells you to set and a defect that counts every «no» as interested. Adopt it for real.")
    consegna = [
        testo("Leggi la nota didattica, poi il README e server.py: segui un contatto dal file contacts.csv al riepilogo della campagna.",
              "Read the teaching note, then the README and server.py: follow a contact from contacts.csv to the campaign summary."),
        testo(f"Il README vanta «not interested: 0» su {N_CONTATTI} contatti, ma in contacts.csv due persone hanno risposto di no. Trova in {RISPOSTE_PY} perché quel numero non può che essere 0.",
              f"The README boasts «not interested: 0» out of {N_CONTATTI} contacts, but in contacts.csv two people said no. Find in {RISPOSTE_PY} why that number can only be 0."),
        testo(f"Correggi {RISPOSTE_PY} senza rompere gli altri casi (interested, call back, etichetta vuota o sconosciuta → unknown).",
              f"Fix {RISPOSTE_PY} without breaking the other cases (interested, call back, empty or unknown label → unknown)."),
        testo("Leggi il log della campagna con la chiave scaduta (materiale) e indica la prima causa.",
              "Read the log of the campaign with the expired key (material) and point out the first cause."),
        testo(f"requirements.txt con versioni fissate (==) per le dipendenze che il codice usa davvero, senza quelle che nessun file chiama con import; Dockerfile con Python ≥ {PY_MIN} fissato, dipendenze prima del codice, utente non root.",
              f"requirements.txt with pinned versions (==) for the dependencies the code really uses, without those no file imports; Dockerfile with pinned Python ≥ {PY_MIN}, dependencies before code, non-root user."),
        testo("Nella storia il repo non ha un file LICENSE: scegli che cosa puoi farne.",
              "In the story the repo has no LICENSE file: choose what you may do with it."),
        testo(f".env.example con {CHIAVE} vuota; nel compose la porta solo su {LOCALE}. In Codespaces: python -m pytest officina/o2/test_risposte.py -q, poi python strumenti/pacchetto.py o2.",
              f".env.example with an empty {CHIAVE}; in the compose the port only on {LOCALE}. In Codespaces: python -m pytest officina/o2/test_risposte.py -q, then python strumenti/pacchetto.py o2."),
    ]
    FILE = [
        {"percorso": RISPOSTE_PY, "iniziale": REPO + RISPOSTE_PY, "linguaggio": "python",
         "descrizione": testo("Lo smistamento delle risposte: qui sta il difetto.", "The sorting of the replies: the defect is here.")},
        {"percorso": "requirements.txt", "iniziale": REPO + "requirements.txt", "linguaggio": "text",
         "descrizione": testo("Le dipendenze: oggi senza versione, due inutili.", "The dependencies: unversioned today, two of them unused.")},
        {"percorso": "Dockerfile", "iniziale": REPO + "Dockerfile", "linguaggio": "dockerfile",
         "descrizione": testo(f"L'immagine del programma ({BASE_VECCHIA}, fuori supporto).", f"The program's image ({BASE_VECCHIA}, out of support).")},
        {"percorso": "docker-compose.yml", "iniziale": REPO + "docker-compose.yml", "linguaggio": "yaml",
         "descrizione": testo("Il servizio e la porta che pubblica.", "The service and the port it publishes.")},
        {"percorso": ".env.example", "iniziale": "o2/env.example.iniziale", "linguaggio": "text",
         "descrizione": testo("Il modello del file .env da mettere nel repo (il .env vero mai).", "The template of the .env file to put in the repo (never the real .env).")},
    ]
    MATERIALE = [
        {"titolo": testo("Nota didattica: che cos'è campagne-crm", "Teaching note: what campagne-crm is"), "percorso": "o2/" + CFG["percorsi"]["nota_didattica"]},
        {"titolo": testo("README.md (le promesse)", "README.md (the promises)"), "percorso": REPO + "README.md"},
        {"titolo": testo("contacts.csv (i contatti e le loro risposte)", "contacts.csv (the contacts and their replies)"), "percorso": REPO + "contacts.csv"},
        {"titolo": testo("server.py (il flusso della campagna)", "server.py (the campaign flow)"), "percorso": REPO + "server.py"},
        {"titolo": testo("ai.py (le chiamate al modello)", "ai.py (the model calls)"), "percorso": REPO + "ai.py"},
        {"titolo": testo("settings.py (le impostazioni)", "settings.py (the settings)"), "percorso": REPO + "settings.py"},
        {"titolo": testo("Log della campagna con la chiave scaduta", "Log of the campaign with the expired key"),
         "percorso": "o2/" + CFG["percorsi"]["log_chiave_scaduta"]},
    ]
    SCELTE = [
        {"id": "sintomo", "domanda": testo(f"Il README dice «not interested: 0» su {N_CONTATTI} contatti, ma in contacts.csv due persone hanno risposto di no. Perché?",
                                            f"The README says «not interested: 0» out of {N_CONTATTI} contacts, but in contacts.csv two people said no. Why?"),
         "opzioni": [
             {"id": "ordine_controlli", "testo": testo("Il controllo «interested» viene prima, e «not interested» contiene «interested»", "The «interested» check comes first, and «not interested» contains «interested»")},
             {"id": "tutti_interessati", "testo": testo(f"I {N_CONTATTI} contatti erano davvero tutti interessati", f"The {N_CONTATTI} contacts really were all interested")},
             {"id": "modello_mai", "testo": testo("Il modello non risponde mai «not interested»", "The model never answers «not interested»")},
             {"id": "csv_tronca", "testo": testo("Il file dei contatti tronca la colonna delle risposte", "The contacts file truncates the replies column")}]},
        {"id": "chiave_scaduta", "domanda": testo("Con una chiave scaduta, che cosa produce la campagna?",
                                                   "With an expired key, what does the campaign produce?"),
         "opzioni": [
             {"id": "silenzio", "testo": testo(f"Gira lo stesso: risponde «{MESSAGGIO_OK}», salva {N_CONTATTI} email vuote e mette ogni risposta in «unknown»",
                                               f"It runs anyway: it answers «{MESSAGGIO_OK}», saves {N_CONTATTI} empty emails and puts every reply in «unknown»")},
             {"id": "si_ferma", "testo": testo("Si ferma con un errore che dice che la chiave non vale", "It stops with an error saying the key is invalid")},
             {"id": "riserva", "testo": testo("Passa a un modello locale di riserva", "It switches to a local backup model")},
             {"id": "salta", "testo": testo("Salta i contatti e non scrive nulla", "It skips the contacts and writes nothing")}]},
        {"id": "dove_chiave", "domanda": testo(f"In Codespaces, dove deve stare {CHIAVE}?", f"In Codespaces, where should {CHIAVE} live?"),
         "opzioni": [
             {"id": "segreto", "testo": testo("In un segreto di Codespaces, che arriva come variabile d'ambiente", "In a Codespaces secret, which arrives as an environment variable")},
             {"id": "env_repo", "testo": testo("In un .env salvato nel repo", "In a .env saved in the repo")},
             {"id": "dockerfile", "testo": testo("Nel Dockerfile, con ENV", "In the Dockerfile, with ENV")},
             {"id": "settings_py", "testo": testo("In settings.py come valore predefinito", "In settings.py as a default value")}]},
        {"id": "prima_causa", "domanda": testo("Nel log della campagna con la chiave scaduta, qual è la prima causa?",
                                                "In the log of the campaign with the expired key, what is the first cause?"),
         "opzioni": [
             {"id": "chiamata_modello", "testo": testo("La chiamata al modello è rifiutata (401) e ask_model restituisce un testo vuoto", "The model call is rejected (401) and ask_model returns an empty text")},
             {"id": "punteggio", "testo": testo("Il punteggio dei contatti è calcolato male", "The contacts' score is computed wrongly")},
             {"id": "csv", "testo": testo("Il file dei contatti ha colonne mancanti", "The contacts file has missing columns")},
             {"id": "outbox", "testo": testo("La cartella outbox non si può scrivere", "The outbox folder cannot be written")}]},
        {"id": "licenza", "domanda": testo("Nella storia campagne-crm non ha un file LICENSE. Che cosa puoi farne?",
                                            "In the story campagne-crm has no LICENSE file. What may you do with it?"),
         "opzioni": [
             {"id": "studio", "testo": testo("Solo leggerlo e studiarlo: per usarlo, modificarlo o consegnarlo serve il consenso scritto dell'autore", "Only read and study it: using, changing or handing it over requires the author's written consent")},
             {"id": "libero", "testo": testo("Tutto: senza licenza il codice pubblico è libero", "Anything: without a licence public code is free")},
             {"id": "mit", "testo": testo("Trattarlo come MIT, la licenza più comune", "Treat it as MIT, the most common licence")},
             {"id": "citare", "testo": testo("Consegnarlo a un cliente, purché si citi l'autore", "Hand it to a client, as long as you credit the author")}]},
    ]
    RISPOSTE = {"sintomo": "ordine_controlli", "chiave_scaduta": "silenzio", "dove_chiave": "segreto",
                "prima_causa": "chiamata_modello", "licenza": "studio"}
    PERCHE_SCELTE = {
        "sintomo": testo(f"rileggi l'if/elif di {RISPOSTE_PY}", f"reread the if/elif of {RISPOSTE_PY}"),
        "chiave_scaduta": testo("ask_model nasconde l'errore e restituisce \"\": il programma va avanti con testi vuoti", "ask_model hides the error and returns \"\": the program carries on with empty texts"),
        "dove_chiave": testo("un segreto non entra mai nel repo ne' nell'immagine", "a secret never enters the repo or the image"),
        "prima_causa": testo("la prima riga che va storta e' «model call failed … 401»: le altre vengono a cascata", "the first line that goes wrong is «model call failed … 401»: the others cascade from it"),
        "licenza": testo("senza licenza tutti i diritti restano all'autore", "without a licence all rights stay with the author"),
    }

    # ------------------------------------------------------------ fotografia: il banco del difetto

    def fatti(self, file: dict) -> dict:
        r = banco.esegui(file[RISPOSTE_PY])
        return {"banco": {"ammesso": r["ammesso"], "violazioni": r["violazioni"], "errore": r["errore"], "esiti": r["esiti"]}}

    # ------------------------------------------------------------ controlli

    def controlli(self) -> list[Controllo]:
        return [
            Controllo("difetto_corretto", testo("«not interested» resta «not interested»", "«not interested» stays «not interested»"), PUNTI["difetto_corretto"],
                      testo("Controlla «not interested» PRIMA di «interested» (o confronta l'etichetta intera, senza «contiene»). Prova: python -m pytest officina/o2/test_risposte.py -q.",
                            "Check «not interested» BEFORE «interested» (or compare the whole label, without «contains»). Try: python -m pytest officina/o2/test_risposte.py -q."),
                      self._c_difetto, bloccante=True),
            Controllo("robustezza", testo("Etichette scritte in modo diverso", "Labels written differently"), PUNTI["robustezza"],
                      testo("Il modello può scrivere «Not Interested» con le maiuscole o mettere spazi attorno: normalizza (strip, minuscole) prima di confrontare.",
                            "The model may write «Not Interested» with capitals or add spaces around: normalise (strip, lower case) before comparing."),
                      self._c_robustezza),
            Controllo("nessuna_regressione", testo("Gli altri casi funzionano come prima", "The other cases work as before"), PUNTI["nessuna_regressione"],
                      testo("interested → interested, call back → call back, etichetta vuota → unknown, frase sconosciuta → unknown.",
                            "interested → interested, call back → call back, empty label → unknown, unknown sentence → unknown."),
                      self._c_regressione),
            Controllo("requisiti_fissati", testo("Dipendenze fissate e complete", "Pinned and complete dependencies"), PUNTI["requisiti_fissati"],
                      testo(f"Ogni riga con «==versione» e almeno le dipendenze che il codice usa: {NEC}. In un container pulito: pip install ... poi pip freeze.",
                            f"Every line with «==version» and at least the dependencies the code uses: {NEC}. In a clean container: pip install ... then pip freeze."),
                      self._c_requisiti),
            Controllo("dipendenze_inutili", testo("Nessuna dipendenza inutile", "No unused dependency"), PUNTI["dipendenze_inutili"],
                      testo(f"{INU}: nessun file del repo le chiama con import. Toglile: ognuna è codice in più da aggiornare (e da controllare con pip-audit).",
                            f"{INU}: no file of the repo imports them. Remove them: each one is extra code to update (and to check with pip-audit)."),
                      self._c_inutili),
            Controllo("dockerfile_sano", testo("Dockerfile da adottare", "An adoptable Dockerfile"), PUNTI["dockerfile_sano"],
                      testo(f"FROM {BASE_NUOVA} ({BASE_VECCHIA} è fuori supporto), COPY requirements.txt e pip install prima di COPY . ., poi USER non root.",
                            f"FROM {BASE_NUOVA} ({BASE_VECCHIA} is out of support), COPY requirements.txt and pip install before COPY . ., then a non-root USER."),
                      self._c_dockerfile),
            Controllo("compose_sano", testo("Compose: porta solo locale", "Compose: local port only"), PUNTI["compose_sano"],
                      testo(f"«{PORTA}:{PORTA}» apre la porta a tutta la rete: scrivi «{LOCALE}:{PORTA}:{PORTA}». Se aggiungi un'immagine, fissane la versione.",
                            f"«{PORTA}:{PORTA}» opens the port to the whole network: write «{LOCALE}:{PORTA}:{PORTA}». If you add an image, pin its version."),
                      self._c_compose),
            Controllo("chiave_fuori", testo("Nessuna chiave nel repo", "No key in the repo"), PUNTI["chiave_fuori"],
                      testo(f"Nel .env.example la riga resta «{CHIAVE}=» senza valore; la chiave vera va nel .env (ignorato da git) o in un segreto di Codespaces.",
                            f"In .env.example the line stays «{CHIAVE}=» with no value; the real key goes in .env (ignored by git) or in a Codespaces secret."),
                      self._c_chiave, bloccante=True),
            self.controllo_scelte(PUNTI["scelte"], testo("Diagnosi (scelte)", "Diagnosis (choices)")),
        ]

    # ------------------------------------------------------------ banco

    @staticmethod
    def _banco(ctx) -> dict:
        return ctx.foto["fatti"]["banco"]

    def _non_eseguibile(self, ctx) -> Esito | None:
        b = self._banco(ctx)
        if not b["ammesso"]:
            v = "; ".join(b["violazioni"][:3])
            return Esito(False, testo(f"Il banco non esegue il file: {v}.", f"The test bench does not run the file: {v}."))
        if b["errore"]:
            return Esito(False, testo(f"Il file non si è potuto provare: {b['errore']}.", f"The file could not be tried: {b['errore']}."))
        return None

    def _gruppo(self, ctx, gruppo: str) -> tuple[list, dict]:
        v = banco.valuta(self._banco(ctx)["esiti"])[gruppo]
        return v["giusti"], v["sbagliati"]

    def _c_difetto(self, ctx) -> Esito:
        blocco = self._non_eseguibile(ctx)
        if blocco:
            return blocco
        _, sbagliati = self._gruppo(ctx, "difetto")
        if not sbagliati:
            return Esito(True, testo(f"L'etichetta «{DIFETTO}» ora diventa lo stato «{banco.CASI[DIFETTO]}».",
                                     f"The label «{DIFETTO}» now becomes the status «{banco.CASI[DIFETTO]}»."))
        uscito = sbagliati[DIFETTO]
        return Esito(False, testo(f"L'etichetta «{DIFETTO}» diventa ancora «{uscito}».",
                                  f"The label «{DIFETTO}» still becomes «{uscito}»."))

    def _casi(self, ctx, gruppo: str, it_ok: str, en_ok: str) -> Esito:
        blocco = self._non_eseguibile(ctx)
        if blocco:
            return blocco
        giusti, sbagliati = self._gruppo(ctx, gruppo)
        n = len(giusti) + len(sbagliati)
        if not sbagliati:
            return Esito(True, testo(it_ok, en_ok))
        dett = ", ".join(f"{banco.mostra(c)} → {u}" for c, u in sbagliati.items())
        return Esito(False, testo(f"Casi sbagliati {len(sbagliati)} su {n}: {dett}.", f"Wrong cases {len(sbagliati)} out of {n}: {dett}."),
                     frazione=len(giusti) / n)

    def _c_robustezza(self, ctx) -> Esito:
        return self._casi(ctx, "robustezza", "Maiuscole e spazi attorno all'etichetta sono smistati bene.",
                          "Capitals and spaces around the label are sorted correctly.")

    def _c_regressione(self, ctx) -> Esito:
        return self._casi(ctx, "regressione", "interested, call back, etichetta vuota e frase sconosciuta funzionano come prima.",
                          "interested, call back, empty label and unknown sentence work as before.")

    # ------------------------------------------------------------ file

    def _c_requisiti(self, ctx) -> Esito:
        req = A.requisiti(ctx.foto["file"]["requirements.txt"])
        nomi = {r["nome"]: r for r in req}
        mancanti = [p for p in PACCHETTI_NECESSARI if p not in nomi]
        liberi = [r["nome"] for r in req if not r["fissato"]]
        punti = (len(PACCHETTI_NECESSARI) - len(mancanti)) / len(PACCHETTI_NECESSARI) * 0.5 + (0.5 if req and not liberi else 0)
        if not mancanti and not liberi and req:
            return Esito(True, testo(f"{len(req)} dipendenze, tutte con versione fissata.", f"{len(req)} dependencies, all pinned."))
        parti_it, parti_en = [], []
        if mancanti:
            parti_it.append(f"mancano {', '.join(mancanti)}")
            parti_en.append(f"missing {', '.join(mancanti)}")
        if liberi:
            parti_it.append(f"senza versione fissata: {', '.join(liberi[:6])}")
            parti_en.append(f"not pinned: {', '.join(liberi[:6])}")
        return Esito(False, testo("; ".join(parti_it).capitalize() + ".", "; ".join(parti_en).capitalize() + "."), frazione=punti)

    def _c_inutili(self, ctx) -> Esito:
        nomi = {r["nome"] for r in A.requisiti(ctx.foto["file"]["requirements.txt"])}
        restano = [p for p in PACCHETTI_INUTILI if p in nomi]
        return esito_si_no(not restano, "Solo le dipendenze che il codice usa.", "Only the dependencies the code uses.",
                           f"Dipendenze che nessun file chiama con import: {', '.join(restano)}.", f"Dependencies no file imports: {', '.join(restano)}.",
                           None if not restano else (len(PACCHETTI_INUTILI) - len(restano)) / len(PACCHETTI_INUTILI))

    def _c_dockerfile(self, ctx) -> Esito:
        istr = A.istruzioni_dockerfile(ctx.foto["file"]["Dockerfile"])
        img = A.immagine_base(istr)
        ver = A.versione_python(img)
        prove = {
            "python": A.tag_fissato(img) and ver is not None and ver >= PYTHON_MINIMO,
            "ordine": A.ordine_strati(istr)["ok"],
            "utente": A.non_root(istr),
        }
        nomi_it = {"python": f"Python ≥ {PY_MIN} fissato (ora: {img})", "ordine": "dipendenze prima del codice", "utente": "utente non root"}
        nomi_en = {"python": f"pinned Python ≥ {PY_MIN} (now: {img})", "ordine": "dependencies before code", "utente": "non-root user"}
        manca = [k for k, ok in prove.items() if not ok]
        if not manca:
            return Esito(True, testo(f"Base {img}, dipendenze prima del codice, utente non root.", f"Base {img}, dependencies before code, non-root user."))
        return Esito(False, testo("Manca: " + ", ".join(nomi_it[k] for k in manca) + ".", "Missing: " + ", ".join(nomi_en[k] for k in manca) + "."),
                     frazione=(len(prove) - len(manca)) / len(prove))

    def _c_compose(self, ctx) -> Esito:
        c = A.carica_yaml(ctx.foto["file"]["docker-compose.yml"])
        if "errore" in c:
            return Esito(False, testo(f"Compose illeggibile: {c['errore']}.", f"Unreadable compose: {c['errore']}."))
        servizi = c["dati"].get("services") or {}
        sciolte = [f"{n} ({s['image']})" for n, s in servizi.items() if isinstance(s, dict) and s.get("image") and not A.tag_fissato(str(s["image"]))]
        porte = [(n, p) for n, s in servizi.items() if isinstance(s, dict) for p in A.porte_pubblicate(s)]
        aperte = [f"{n} {p['host']}" for n, p in porte if p["ip"] not in INDIRIZZI_LOCALI]
        if not servizi:
            return Esito(False, testo("Nel compose non c'è nessun servizio.", "The compose has no service."))
        if not sciolte and not aperte:
            return Esito(True, testo(f"Porte pubblicate solo su {LOCALE}; nessuna immagine senza versione.", f"Ports published only on {LOCALE}; no unversioned image."))
        it = "; ".join(x for x in [f"immagini senza tag fisso: {', '.join(sciolte)}" if sciolte else "",
                                   f"porte aperte alla rete: {', '.join(aperte)}" if aperte else ""] if x)
        en = "; ".join(x for x in [f"images without a pinned tag: {', '.join(sciolte)}" if sciolte else "",
                                   f"ports open to the network: {', '.join(aperte)}" if aperte else ""] if x)
        return Esito(False, testo(it.capitalize() + ".", en.capitalize() + "."), frazione=0.5 if (not sciolte or not aperte) else 0)

    def _c_chiave(self, ctx) -> Esito:
        schemi = sorted({s for t in ctx.foto["file"].values() for s in A.segreti_nel_testo(t)})
        righe = {}
        for r in ctx.foto["file"][".env.example"].splitlines():
            r = r.strip()
            if r and not r.startswith("#") and "=" in r:
                nome, _, valore = r.partition("=")
                righe[nome.strip()] = valore.split("#", 1)[0].strip()
        if CHIAVE not in righe:
            return Esito(False, testo(f"Nel .env.example manca la riga {CHIAVE}= (chi adotta il repo non sa che serve).",
                                      f"The .env.example lacks the {CHIAVE}= line (whoever adopts the repo does not know it is needed)."))
        piene = [n for n, v in righe.items() if A.valore_sembra_segreto(n, v)]
        if schemi or piene:
            elenco = ", ".join(piene + [f"forma di chiave {s}" for s in schemi])
            return Esito(False, testo(f"Valori da segreto scritti nei file: {elenco}.", f"Secret-like values written in the files: {elenco}."))
        return Esito(True, testo(f"{CHIAVE} è dichiarata ma vuota; nessuna chiave nei file.", f"{CHIAVE} is declared but empty; no key in the files."))


ESERCIZIO = AdottaRepo()
