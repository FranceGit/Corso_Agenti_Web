# O3 — Dentro un CRM enterprise

Materiale: estratti di nebula-insurance-crm (BLUEPRINT, uno schema JSON) e di nebula-agents (BOUNDARY-POLICY),
licenza MIT (LICENZA_nebula.txt). Il repo completo e' molto piu' grande: qui c'e' solo cio' che serve all'esercizio.

Da fare: rispondi alle scelte leggendo gli estratti, poi scrivi `lead-create-request.schema.json` per il CRM
dell'Officina con le stesse convenzioni di `contact-create-request.schema.json`.

Permessi dell'agente (PO3.3): sistema `permessi_agente.json`, le azioni concesse all'identita' dell'agente di
qualificazione. Il modello e' quello del BLUEPRINT §4.4 (azioni `risorsa:operazione`, controllate dal server).
Al compito servono solo leggere i contatti, scrivere un'attivita' e leggere la timeline: `contact:read`,
`activity:create`, `timeline:read`. Attenzione: `activity:create` e' un nome del CRM dell'Officina, non compare
nell'estratto di Nebula (che da' esempi). Ogni azione in piu' e' un danno possibile a ogni errore dell'agente.

Eventi (PO3.4): il BLUEPRINT di Nebula non prevede webhook. Le due scelte sugli eventi riguardano il CRM
dell'Officina: un evento puo' arrivare due volte con lo stesso id, e la firma si verifica ricalcolando l'HMAC.
