# O6 — Il laboratorio in cloud (esercizio 12)

Questo esercizio è un **approfondimento facoltativo**: il modulo O6 si supera con le schede e con l'esercizio guidato
del portale. Qui lavori nel Codespace, sul file vero.

Tutti i comandi si scrivono nel **terminale del Codespace**, restando nella cartella in cui il terminale si apre
(quella che contiene le cartelle `officina` e `strumenti`).

## I due file con lo stesso nome

| File (percorso dalla cartella di partenza) | Che cos'è | Lo modifichi? |
|---|---|---|
| `officina/o6/devcontainer.json` | la copia da sistemare: è il file dell'esercizio | sì |
| `.devcontainer/devcontainer.json` | il file vero del repo, quello che ha preparato il tuo Codespace: è il modello | no |

Il riassunto della quota gratuita è in `officina/o6/codespaces_piano_gratuito.md`.

## Parte vicina alle schede

1. **Apri i due file**, uno accanto all'altro, dall'elenco dei file a sinistra. Confronta riga per riga: la copia ha
   cinque difetti.

2. **Togli la chiave.** Nella copia c'è `containerEnv` con `GROQ_API_KEY` e un valore: cancella tutta la voce
   `containerEnv`. Al suo posto scrivi la dichiarazione, con il solo nome e una descrizione:

       "secrets": { "GROQ_API_KEY": { "description": "Chiave gratuita di Groq, solo per ASSISTENTE_BACKEND=groq" } }

3. **Abbassa il minimo della macchina.** `hostRequirements` chiede almeno 8 core: toglilo, oppure scrivi
   `"cpus": 2`. Così alla creazione si può scegliere la macchina da 2 core.

4. **Fissa l'immagine.** Al posto di `python:latest` scrivi un tag fisso, come nel file vero:
   `mcr.microsoft.com/devcontainers/python:1-3.12-bookworm` (Python 3.12).

5. **Installa le dipendenze una volta sola.** La copia le installa in `postStartCommand`, cioè a ogni accensione.
   Cambia il nome del campo in `postCreateCommand` (si esegue una volta, alla creazione).

6. **Prepara il pacchetto.** Scrivi:

       python strumenti/pacchetto.py o6

   Compare un testo che comincia con `{` e finisce con `}`, e la riga `# salvato in consegne/consegna_o6.json`.

7. **Consegna.** Nel portale, pagina «Esercizi», esercizio 12: incolla il testo del passo 6, rispondi alle scelte e
   premi «Verifica». Nell'elenco dei controlli, «Nessun valore segreto nel file» deve essere verde.

## Parte avanzata

8. **Docker dentro il Codespace.** Aggiungi l'aggiunta che porta Docker, come nel file vero:

       "features": { "ghcr.io/devcontainers/features/docker-in-docker:2": {} }

9. **Etichette delle porte.** Sotto `portsAttributes` dai un'etichetta alle porte 8000 e 8025; per la 8025 aggiungi
   `"onAutoForward": "silent"`, così si apre senza avvisi. Esempio nel file vero.

10. Ripeti i passi 6 e 7: ora tutti i controlli devono essere verdi.

## Nel Codespace vero (facoltativo)

11. **Il segreto.** Nelle impostazioni del tuo account GitHub crea il segreto del Codespace `GROQ_API_KEY` e abilitalo
    per questo repo. Poi «Stop codespace» e riapri il Codespace. Scrivi:

        python strumenti/codespaces/segreto.py GROQ_API_KEY

    Deve comparire `GROQ_API_KEY: presente`. Il comando non mostra mai il valore. Se compare `assente`, il Codespace
    era già acceso quando hai creato il segreto: fermalo e riaprilo.

12. **La porta.** Nella scheda PORTS, accanto al terminale, la porta 8000 deve essere privata.

I numeri della quota gratuita cambiano nel tempo: quelli veri li leggi nelle impostazioni di GitHub.
