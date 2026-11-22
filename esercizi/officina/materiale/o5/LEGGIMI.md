# O5 — L'assistente su modelli gratuiti (esercizio 11)

Il pacchetto `assistente/` del repo ha tre backend dietro la stessa funzione `chiedi`:
`finto` (predefinito: deterministico, per test e correttore), `ollama` (locale), `groq` (piano gratuito).
Modello Groq, limiti del piano gratuito e data dell'ultima verifica stanno in `assistente/assistente.json`
(sezione `groq`): il codice li legge da li', non li riscrive.

    python -m assistente "ciao"                          # backend finto
    ASSISTENTE_BACKEND=groq python -m assistente "ciao"  # serve il segreto GROQ_API_KEY
    python -m pytest tests -q                            # tutti i test, senza rete

Uscite strutturate (PO5.3): il modello risponde nella forma di uno schema e l'assistente la valida dal suo lato.

    python -m assistente --qualifica "Marco Ruggeri"                                       # schema giusto: l'uscita storta si ferma
    python -m assistente --qualifica "Marco Ruggeri" --schema officina/o5/schema_qualifica.json   # il tuo schema

Con il backend finto le uscite sono fisse: tre valide (Sara Conti, Elena Vitale, Noemi Galbiati) e tre storte
(Marco Ruggeri, Pietro Gatti, Nadia Russo). Uno schema giusto ferma le tre storte con un errore che nomina il campo.

Ciclo degli strumenti (PO5.4): tetto dei giri, conferma prima di `invia_email`, cache delle letture, ritmo.

    python -m assistente --ciclo "Scrivi a Marco Ruggeri"
    python -m assistente --config officina/o5/assistente.json --ciclo "Scrivi a Marco Ruggeri"   # con la tua configurazione

Esercizio 11: sistema `officina/o5/assistente.json` (backend, chiave, modello, perche', `ciclo_strumenti`) e
`officina/o5/schema_qualifica.json` (categoria da un elenco chiuso, punteggio intero 0-100, motivo breve, tutti
obbligatori, nessun campo in piu'), poi rispondi alle scelte.
