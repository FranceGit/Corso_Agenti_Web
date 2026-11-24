# GitHub Codespaces: la quota gratuita in breve (account personale)

> Sintesi scritta per il corso dalla documentazione pubblica di GitHub su fatturazione e configurazione di Codespaces.
> I numeri del piano cambiano nel tempo: qui non ci sono. Quelli veri li leggi nelle impostazioni di GitHub.
> Nei conti qui sotto la quota è un **valore d'esempio** (80 ore-core), lo stesso delle schede: non è il piano di GitHub.

- **Quota gratuita**: ogni mese GitHub regala ore-core di calcolo e spazio per i file; a inizio mese ricomincia da capo.
- **Ore-core**: le ore di accensione moltiplicate per i core della macchina. Con la quota d'esempio di 80 ore-core:
  macchina da 2 core = 80 / 2 = 40 ore di lavoro; da 4 core = 20; da 8 core = 10. Per gli esercizi dell'Officina
  bastano 2 core.
- **hostRequirements** nel `devcontainer.json` è un requisito **minimo**: con `"cpus": 8` le macchine sotto gli 8
  core spariscono dalla scelta, quelle sopra restano. La macchina la scegli quando crei il Codespace.
- **Spazio**: si conta in GB-mese (1 GB tenuto per un mese intero) e conta anche quando il Codespace è **fermo**.
  Cancella i Codespace che non usi.
- **Arresto per inattività**: dopo un tempo senza uso (di norma 30 minuti, si cambia nelle impostazioni) GitHub
  ferma il Codespace. Chiudere il browser non lo ferma: meglio «Stop codespace» prima di ogni pausa.
- **Periodo di conservazione**: un Codespace fermo che nessuno riapre viene cancellato (di norma dopo 30 giorni).
  Quello che conta va mandato sul repo con `git commit` e poi `git push`.
- **Quota finita**: senza un modo di pagare registrato su GitHub, l'uso si blocca: fino al mese dopo non crei né
  riapri Codespace. Con un modo di pagare scegli un **tetto di spesa**: a zero ti fermi, sopra zero paghi oltre la
  quota, fino al tetto.
- **Segreti**: nelle impostazioni del tuo account GitHub crei il segreto del Codespace (per esempio `GROQ_API_KEY`) e
  lo abiliti per i repo che scegli; arriva nel Codespace come **variabile d'ambiente**. Nel `devcontainer.json` si
  può solo *dichiarare* che serve (campo `secrets`, con una descrizione): il valore non si scrive mai nel repo.
- **Docker dentro il Codespace**: l'aggiunta `ghcr.io/devcontainers/features/docker-in-docker:2`, sotto `features`.

## Segreti, variabili e porte (O6 · Approfondimento C)

- **Segreto creato a Codespace acceso**: nel terminale non c'è ancora. Ferma il Codespace e riaprilo. Il controllo
  `python strumenti/codespaces/segreto.py GROQ_API_KEY` dice solo «presente» o «assente», mai il valore.
- **Nomi**: solo lettere, numeri e trattino basso; non cominciano con un numero né con `GITHUB_`.
- **Di chi è un segreto**: il segreto del Codespace è tuo, nel tuo account; il repo e l'organizzazione possono avere i
  loro. Con lo stesso nome nel repo e nell'organizzazione vince quello del repo. La chiave di uno non si condivide.
- **Valori non segreti**: nel file, in `containerEnv` (vale per tutto il Codespace) o `remoteEnv` (vale per il
  terminale e gli strumenti).
- **Visibilità delle porte**: privata (di partenza, solo tu), pubblica (chiunque abbia l'indirizzo) e, solo nei piani
  a pagamento per le aziende, organizzazione (i membri dell'organizzazione che possiede il repo). Con dati di
  contatti mai pubblica. Si cambia nella scheda PORTS; dal terminale: `gh codespace ports visibility 8000:private`.
- **Etichette**: `portsAttributes` nel `devcontainer.json` dà un nome alle porte (`"label"`) e decide che cosa fare
  quando si aprono (`"onAutoForward": "silent"` = senza avvisi). La visibilità non sta nel file.

## Avvio veloce e lavoro in squadra (O6 · Approfondimento D)

- **Fasi dei comandi**: `onCreateCommand`, `updateContentCommand` e `postCreateCommand` si eseguono una volta, alla
  creazione; `postStartCommand` a **ogni accensione**; `postAttachCommand` a ogni collegamento (ogni volta che apri
  la finestra del Codespace). Un'installazione delle dipendenze in `postStartCommand` si ripete a ogni accensione:
  va in una fase di creazione. Se un comando fallisce, quelli delle fasi dopo non si eseguono.
- **Prebuild**: un Codespace preparato in anticipo da GitHub, con le fasi fino a `updateContentCommand`; consuma
  minuti di calcolo e spazio. Ha senso se la creazione è lenta (più di un paio di minuti): prima si misura.
- **In squadra**: un Codespace a testa, un ramo per persona, pull request per unire; ognuno con i propri segreti.
  Per lavorare insieme dal vivo c'è la sessione condivisa, solo con persone fidate.
