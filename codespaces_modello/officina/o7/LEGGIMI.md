# O7 — Rilasciare senza regressioni (esercizio 13)

La nuova versione dello smistatore delle risposte è pronta. Prima di rilasciarla:

1. `ricetta.json` — la ricetta dell'agente: istruzioni, modello, parametri, strumenti, casi di valutazione.
   - Modello con nome esatto (niente `latest`): con un alias mobile il modello di domani non è quello di oggi.
   - Versione salita con la regola MAGGIORE.MINORE.CORREZIONE: output incompatibile = maggiore; campo o strumento nuovo e compatibile = minore;
     ritocco di una frase = correzione. Temperatura 0 per confrontarsi con la base.
   - Nessuna chiave: la ricetta nomina al massimo la **variabile** (`GROQ_API_KEY`), mai il valore.
   - Ultimo passo: `python strumenti/ricetta.py impronta officina/o7/ricetta.json` e copia il valore nel campo `impronta`
     (l'impronta copre la ricetta senza il campo stesso **e** il testo di `istruzioni/risposte_lead.md`).
2. `valuta_agente.yml` — il workflow (nel repo andrebbe in `.github/workflows/`): parte anche quando cambiano ricetta, istruzioni e casi;
   la valutazione usa il backend finto e può fallire davvero; `rilascia` aspetta `valuta`; timeout breve.
3. `rilascio.json` — il canarino: quota iniziale bassa, assegnazione per lead, criteri di arresto, versione stabile a cui tornare.
   Prova: `python strumenti/canarino.py officina/o7/rilascio.json officina/o7/registro_richieste.jsonl` (registro illustrativo).
4. Le 5 scelte nel portale, poi `python strumenti/pacchetto.py o7` e importa il pacchetto.

Il portale legge i file come testo: nessun workflow viene eseguito. Facoltativo e non valutato: copiare il workflow in `.github/workflows/`
del proprio repo e vedere il cancello rosso o verde su GitHub (nei repo privati consuma il credito di minuti).
