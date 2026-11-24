# O3 — Dentro un CRM enterprise (esercizio 9, approfondimento facoltativo)

Il CRM aziendale di questa cartella è inventato per il corso (vedi `crm-aziendale/NOTA.md`).
Farai tre cose: rispondere a 7 domande a scelta, completare lo schema del lead, ridurre i permessi dell'agente.

## Che cosa c'è nella cartella `officina/o3/`

| File | A che cosa serve | Si modifica? |
|---|---|---|
| `crm-aziendale/DOCUMENTO_DI_PROGETTO.md` | il documento di progetto: 4 capitoli | no, si legge |
| `crm-aziendale/decisioni/decisione-004-un-utente-per-ogni-programma.md` | una decisione scritta | no, si legge |
| `crm-aziendale/tabella_permessi.md` | gli 8 permessi con il loro significato | no, si legge |
| `crm-aziendale/schemi/contact-create-request.schema.json` | lo schema del contatto: è l'esempio da imitare | no, si legge |
| `lead-create-request.schema.json` | lo schema del lead, da completare | sì |
| `permessi_agente.json` | i permessi dell'agente, da ridurre | sì |

## Passo per passo

1. **Dove:** nel Codespace, colonna di sinistra (l'elenco dei file). **Fai:** apri la cartella `officina`, poi `o3`,
   poi `crm-aziendale`, e clicca `DOCUMENTO_DI_PROGETTO.md`. **Deve comparire:** il documento, con i capitoli da 1 a 4.
2. **Dove:** nel portale, esercizio 9. **Fai:** rispondi alle 7 scelte. Ogni risposta sta scritta nel documento
   di progetto: accanto a ogni scelta sbagliata il verbale ti dice in quale capitolo rileggere.
3. **Dove:** nel Codespace. **Fai:** apri `crm-aziendale/schemi/contact-create-request.schema.json` e guardalo riga per riga:
   è lo schema da imitare.
4. **Fai:** apri `lead-create-request.schema.json` (nella cartella `o3`). Oggi ha solo il titolo e tre campi senza regole.
   Scrivi, imitando lo schema del contatto:
   1. la riga `"$schema": "http://json-schema.org/draft-07/schema#"`;
   2. una riga `"$id"` che finisce con `lead-create-request.schema.json`;
   3. `"type": "object"` (c'è già) e `"title"` (c'è già);
   4. `"required": ["nome", "email", "azienda"]`: i tre campi obbligatori;
   5. in `"properties"`, per ogni campo, `"type": "string"`; per `nome` anche `"maxLength": 255`;
      per `email` anche `"format": "email"`;
   6. `"additionalProperties": false`: nessun campo in più.
5. **Deve comparire:** nessuna sottolineatura rossa nel file. **Se compare una sottolineatura rossa:** il file non è
   più un JSON valido. Di solito manca una virgola fra due righe, o ce n'è una di troppo dopo l'ultima riga di un blocco.
   Confronta con lo schema del contatto.
6. **Fai:** apri `permessi_agente.json`. Elenca 8 permessi. Il compito dell'agente è: leggere i contatti, leggere lo storico,
   scrivere un'attività. Apri `crm-aziendale/tabella_permessi.md`, trova i tre permessi che servono e cancella gli altri cinque
   dall'elenco `"azioni"`. **Deve restare:** un elenco di tre permessi, nessuno che finisce con `:delete` o `:transition`.
7. **Dove:** nel terminale del Codespace. **Fai:** scrivi il comando qui sotto e premi Invio.

       python strumenti/pacchetto.py o3

   **Deve comparire:** un blocco di testo che comincia con `{` e, in fondo, la riga
   `# salvato in consegne/consegna_o3.json`. **Se compare «manca officina/o3/…»:** uno dei due file ha cambiato nome
   o cartella: devono chiamarsi `lead-create-request.schema.json` e `permessi_agente.json` e stare in `officina/o3/`.
8. **Dove:** nel portale, esercizio 9, riquadro «Importa il pacchetto di consegna». **Fai:** incolla il blocco di testo, dalla prima `{` all'ultima `}`, premi «Importa», poi premi «Verifica».
   **Deve comparire:** il verbale con il voto e, per ogni controllo non superato, che cosa correggere.

## Se il verbale dice…

| Messaggio | Che cosa fare |
|---|---|
| «JSON non valido» | torna al passo 5: una virgola manca o è di troppo |
| «Intestazione: … elementi su 4» | controlla le righe `$schema`, `$id`, `title`, `type` (passo 4, punti 1-3) |
| «Non obbligatori o non descritti: …» | il campo nominato manca in `required` o in `properties` (passo 4, punti 4-5) |
| «Lo schema ammette campi in più» | manca `"additionalProperties": false` (passo 4, punto 6) |
| «In più: …» oppure «Azioni distruttive concesse: …» | in `permessi_agente.json` c'è un permesso che il compito non usa (passo 6) |

Le lezioni che spiegano queste cose: nel nucleo «Lo schema: le regole di un dato» e «Pochi permessi: solo quelli del compito»;
negli approfondimenti «Eventi firmati» per le due scelte sugli eventi.
