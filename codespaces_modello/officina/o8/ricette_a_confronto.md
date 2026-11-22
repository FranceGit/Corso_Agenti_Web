# Le due ricette a confronto (1.3.0 e 1.4.0)

| Campo | 1.3.0 (stabile) | 1.4.0 (candidata, al 5% dalla sera dell'incidente) |
|---|---|---|
| modello | qwen2.5:3b | qwen2.5:3b |
| temperatura | 0 | 0 |
| strumenti | cerca_lead, aggiorna_stato_lead, crea_bozza | uguali |
| output | etichetta, motivo | etichetta, motivo, priorita (facoltativo) |
| casi di valutazione | 6, tutti con email | gli stessi 6 |

## Istruzioni: la riga che manca nella 1.4.0

```diff
-1. Se il lead è senza email: etichetta Needs Follow-up e fermati, nessuna altra chiamata.
```

Senza questa riga l'agente prova a cercare il lead per email anche quando l'email non c'è: lo strumento `cerca_lead`
risponde «campo email mancante», l'agente riprova, e così via fino al tetto di sicurezza del ciclo.

Nessuno dei 6 casi di valutazione aveva un lead senza email: la valutazione era verde.
