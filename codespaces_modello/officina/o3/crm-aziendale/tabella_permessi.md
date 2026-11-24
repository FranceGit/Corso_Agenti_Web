# Tabella dei permessi

Utente per utente, i permessi concessi. Un permesso si scrive «cosa:azione».
Ciò che non è in questa tabella è negato (documento di progetto, capitolo 3).

| Permesso | Che cosa vuol dire |
|---|---|
| `contact:read` | leggere i contatti |
| `contact:update` | modificare un contatto |
| `contact:delete` | cancellare un contatto |
| `company:read` | leggere le aziende |
| `company:delete` | cancellare un'azienda |
| `timeline:read` | leggere lo storico |
| `opportunity:transition` | cambiare stato a una trattativa |
| `activity:create` | scrivere un'attività |

## Programmi

| Utente | Compito | Permessi |
|---|---|---|
| `agente-qualificazione` | leggere i contatti, leggere lo storico, scrivere un'attività | da scrivere: è il file `permessi_agente.json` dell'esercizio 9 |

I permessi che finiscono con `:delete` cancellano; quelli che finiscono con `:transition` spostano una trattativa
da uno stato all'altro. A un programma non si danno, se il suo compito non li usa: un errore non si potrebbe riparare.

---

# Permission table

User by user, the permissions granted. A permission is written «thing:action».
What is not in this table is denied (project document, chapter 3).

The meaning of each permission, in the order of the table above: read the contacts; edit a contact; delete a contact;
read the companies; delete a company; read the history; change a deal's stage; write an activity.

Programs: the user `agente-qualificazione` has the task of reading contacts, reading the history and writing an activity;
its permissions are to be written: that is the `permessi_agente.json` file of exercise 9.

Permissions ending in `:delete` delete; those ending in `:transition` move a deal from one stage to another.
A program does not get them if its task does not use them: a mistake could not be repaired.
