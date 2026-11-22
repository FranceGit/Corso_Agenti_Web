# GitHub Actions in breve: piano gratuito, needs, rami protetti

Riassunto scritto per il corso [gha_doc], verificato il 20/11/2026: i piani cambiano, ricontrolla prima di contarci.

## Un workflow in quattro righe
- Sta in `.github/workflows/<nome>.yml` nella **radice** del repo; si legge come YAML.
- `on:` dice quando parte: `push`, `pull_request`… Con `paths:` parte solo se cambia uno dei percorsi elencati (schemi con `*` e `**`).
  Attenzione: con `paths: ["**.py"]` una modifica a un file `.json` o `.md` **non** fa partire niente.
- `jobs:` sono i lavori; senza indicazioni girano **in parallelo**. `needs: valuta` fa aspettare un lavoro e lo **salta** se `valuta` fallisce.
- Un passo con `continue-on-error: true` può fallire senza far fallire il lavoro: su una valutazione significa «il cancello non chiude mai».
  Lo stesso effetto ha `comando || true`.

## Tempo e costi
- Ogni lavoro ha `timeout-minutes`: se manca vale **360 minuti**. Un lavoro bloccato consuma il credito del mese.
- Repo pubblici: minuti dei runner standard gratuiti. Repo privati sul piano Free: un credito mensile in dollari (circa 12 USD al mese
  al momento della verifica, un ordine di grandezza di circa 2000 minuti Linux: stima derivata, non un numero ufficiale in minuti).

## Segreti
- `${{ secrets.NOME }}` legge un segreto del repo. Una valutazione che usa il backend `finto` **non ne ha bisogno**: niente chiavi, niente costi,
  esito ripetibile.

## Rami protetti
- La protezione del ramo `main` (per esempio «serve un controllo verde prima di unire») sul piano Free è disponibile **solo per i repo pubblici**.
- In un repo privato sul piano Free, quindi, a impedire il rilascio dopo una valutazione rossa resta il workflow stesso: il lavoro `rilascia`
  con `needs: valuta`.
