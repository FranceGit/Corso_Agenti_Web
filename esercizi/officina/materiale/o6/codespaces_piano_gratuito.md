# GitHub Codespaces: il piano gratuito in breve (account personale)

> Sintesi scritta per il corso dalla documentazione pubblica di GitHub su fatturazione e configurazione di
> Codespaces, verificata il 20/11/2026. I numeri cambiano: vanno riverificati sulla pagina ufficiale.

- **Quota mensile gratuita** (account personale GitHub Free): **120 ore-core** di calcolo e **15 GB-mese** di spazio.
- **Ore-core**: le ore di calcolo si moltiplicano per i core della macchina. Macchina da 2 core = 120 / 2 = **60 ore**
  di lavoro al mese; da 4 core = 30 ore; da 8 core = 15 ore. Per gli esercizi dell'Officina bastano 2 core.
- **hostRequirements** nel `devcontainer.json` è un requisito **minimo**: con `"cpus": 8` le macchine sotto gli
  8 core spariscono dalla scelta, quelle sopra restano. La macchina la scegli alla creazione del codespace.
- **Spazio**: conta anche quando il codespace è **fermo** (il disco resta). Cancella i codespace che non usi.
- **Arresto per inattività**: dopo 30 minuti senza attività (valore predefinito, modificabile nelle impostazioni)
  il codespace si ferma e smette di consumare ore di calcolo.
- **Conservazione**: un codespace fermo e inutilizzato viene cancellato dopo un periodo di conservazione
  (predefinito 30 giorni). Quello che conta va committato e spinto sul repo.
- **Senza metodo di pagamento**: finita la quota gratuita l'uso di Codespaces si blocca fino al mese successivo.
  **Nessun addebito**.
- **Segreti**: Settings del profilo → Codespaces → Secrets. Ogni segreto (es. `GROQ_API_KEY`) si abilita per i
  repo scelti e arriva nel codespace come **variabile d'ambiente**. Nel `devcontainer.json` si può solo
  *dichiarare* che serve (proprietà `secrets`, con una descrizione): il valore non si scrive mai nel repo.
- **Docker dentro il codespace**: la feature `ghcr.io/devcontainers/features/docker-in-docker:2`.

## Segreti, variabili e porte (PO6.3)

> Verificato sulla documentazione di GitHub il 20/11/2026 (segreti dell'account, inoltro delle porte).

- **Segreto aggiunto a codespace acceso**: nel terminale non c'è ancora. Per usarlo bisogna **fermare il codespace
  e riavviarlo**. Nomi: solo lettere, numeri e trattino basso, non iniziano con una cifra né con `GITHUB_`.
- **Livelli**: i segreti personali (profilo) valgono per i repo che scegli; un'organizzazione o un repo possono
  avere i loro. Ognuno usa i suoi: la chiave di uno non va condivisa con la squadra.
- **Visibilità delle porte**: `private` (predefinita, solo tu), `org` (membri dell'organizzazione che possiede il
  repo, solo con GitHub Team o Enterprise Cloud), `public` (chiunque abbia l'indirizzo). Con dati di contatti mai
  `public`. Da terminale: `gh codespace ports visibility 8000:private`.
- **Etichette**: `portsAttributes` nel `devcontainer.json` dà un nome alle porte (`"label"`) e decide che cosa
  fare quando si aprono (`"onAutoForward": "silent"` = inoltra senza notifiche né schede nuove).

## Avvio veloce e lavoro in squadra (PO6.4)

- **Fasi del ciclo di vita**: `onCreateCommand`, `updateContentCommand` e `postCreateCommand` girano alla
  creazione del codespace; `postStartCommand` a **ogni avvio**; `postAttachCommand` a ogni collegamento.
  Un'installazione dei requisiti in `postStartCommand` si ripete a ogni riavvio: va in una fase di creazione.
- **Prebuild**: preparano il codespace in anticipo con GitHub Actions; consumano minuti di Actions e spazio.
  Hanno senso se la creazione è lenta: misura prima (qui meno di un minuto).
- **In squadra**: un codespace a testa, un ramo per persona, pull request per unire; ognuno con i propri segreti.
