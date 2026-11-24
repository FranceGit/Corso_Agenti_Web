# GitHub Actions in breve: il file del controllo, needs, i minuti

GitHub Actions è il servizio di GitHub che esegue controlli automatici a ogni modifica del repo. Il file che descrive un
controllo si chiama workflow. Riassunto scritto per il corso: piani e prezzi cambiano, controlla sulla documentazione di
GitHub prima di contarci.

## Il file in quattro righe
- Sta in `.github/workflows/<nome>.yml` nella **radice** del repo; si legge come YAML.
- `on:` dice quando parte: `push`, `pull_request`… Con `paths:` parte solo se cambia uno dei percorsi elencati (schemi con `*` e `**`).
  Attenzione: con `paths: ["**.py"]` una modifica a un file `.json` o `.md` **non** fa partire niente.
- `jobs:` sono i job, gruppi di passi eseguiti insieme su una macchina di GitHub; senza indicazioni partono **insieme**.
  `needs: valuta` fa aspettare un job e lo **salta** se `valuta` fallisce.
- Un passo con `continue-on-error: true` («vai avanti anche se fallisce») può fallire senza far fallire il job: sui casi di
  prova vuol dire che il controllo non ferma mai il rilascio. Lo stesso effetto ha `comando || true`.

## Le versioni delle actions
- `uses: actions/checkout@…` e `uses: actions/setup-python@…` hanno una versione esatta, come il nome esatto del modello:
  indicano sempre la stessa cosa finché non la cambi tu.

## Tempo e minuti
- Ogni job può avere `timeout-minutes`, il tempo massimo: se manca, GitHub ferma un job bloccato solo dopo ore, e intanto
  consuma i minuti del mese.
- Repo pubblici: le macchine standard di GitHub non costano. Repo privati: il piano gratuito dà un credito di minuti al mese.

## Segreti
- `${{ secrets.NOME }}` legge un segreto del repo. I casi di prova con il backend `finto` **non ne hanno bisogno**: niente
  chiavi, niente costi, lo stesso esito a ogni modifica.

## Per chi vuole il dettaglio: vietare l'unione
- GitHub può vietare di unire una modifica se un controllo fallisce. Senza un piano a pagamento lo fa solo nei repo
  pubblici. In un repo privato, quindi, a impedire il rilascio dopo dei casi rossi resta il file stesso: il job `rilascia`
  con `needs: valuta`.
