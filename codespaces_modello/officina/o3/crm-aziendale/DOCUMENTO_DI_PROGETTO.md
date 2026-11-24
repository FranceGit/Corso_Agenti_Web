# CRM aziendale — Documento di progetto

Questo documento dice che cosa fa il CRM aziendale, come è diviso e chi può fare che cosa.
Si scrive prima del codice. Ciò che non è scritto qui non si dà per fatto: si chiede una decisione scritta
(cartella `decisioni/`).

(English version below.)

## Capitolo 1 · Che cosa fa

1.1 Il CRM aziendale serve alla rete di vendita: tiene i contatti, le aziende, le trattative e le cose da fare.
1.2 Lo usano le persone della rete di vendita e i programmi che lavorano per loro, come l'agente che qualifica i lead.

## Capitolo 2 · Le parti e le entità

2.1 Il CRM è diviso in cinque parti. Ogni parte conserva le sue entità:

| Parte | Entità che conserva |
|---|---|
| Contatti e aziende | Contatto, Azienda |
| Vendite | Opportunità |
| Attività | Attività |
| Storico | Voce dello storico |
| Cruscotto | nessuna: legge dalle altre quattro parti |

2.2 Ogni dato che entra nel CRM ha il suo schema, nella cartella `schemi/`. Lo schema dice quali campi sono
obbligatori, di che tipo sono e come devono essere scritti.
2.3 Uno schema non ammette campi in più: un dato con un campo non previsto viene respinto con il codice 400
e non viene salvato niente, nemmeno i campi giusti.
2.4 Codici di risposta del CRM: 201 = creato, il dato è stato salvato; 400 = i dati non rispettano le regole
dello schema, niente è stato salvato; 403 = vietato, a questo utente non è concesso farlo.
2.5 L'id di un dato salvato lo decide il server. Una richiesta che porta un id scelto da chi invia viene respinta.

## Capitolo 3 · Chi può fare che cosa

3.1 Ciò che non è concesso è negato.
3.2 I permessi si controllano sul server, a ogni richiesta. Nascondere un pulsante nella pagina non è un controllo:
un programma può mandare la richiesta direttamente.
3.3 Ogni persona e ogni programma entra con un utente suo (decisione 4). Nessun programma usa l'utente di una persona.
3.4 Un permesso si scrive «cosa:azione»: `contact:read` vuol dire leggere i contatti.
3.5 A ogni utente si danno solo i permessi che il suo compito usa. Chi ha che cosa è scritto nella tabella dei permessi
(`tabella_permessi.md`).
3.6 Lo storico delle azioni dice chi ha fatto che cosa e quando. Si aggiunge soltanto: le voci non si modificano
e non si cancellano. Un errore si corregge con una voce nuova.

## Capitolo 4 · Gli avvisi

4.1 Quando qualcosa cambia, il CRM manda un evento al webhook di chi si è iscritto, cioè al suo indirizzo.
4.2 Ogni evento ha un id: un codice unico. Due eventi con lo stesso id sono lo stesso evento.
4.3 Se la risposta «ricevuto» non arriva, il CRM manda di nuovo lo stesso evento, con lo stesso id.
Chi riceve riconosce l'id già visto, risponde «ricevuto» e non rifà il lavoro.
4.4 Ogni evento è firmato: la firma è un codice calcolato dal contenuto dell'evento e da un segreto che conoscono
solo il CRM e chi riceve. Chi riceve rifà il calcolo con lo stesso segreto: se le due firme sono uguali, l'evento viene dal CRM
e nessuno l'ha cambiato. Il segreto non viaggia mai insieme all'evento.

---

# Company CRM — Project document

This document says what the company CRM does, how it is divided and who can do what.
It is written before the code. What is not written here is not taken for granted: a written decision is requested
(`decisioni/` folder).

## Chapter 1 · What it does

1.1 The company CRM serves the sales network: it keeps contacts, companies, deals and things to do.
1.2 It is used by the people of the sales network and by the programs that work for them, such as the agent that qualifies leads.

## Chapter 2 · The parts and the entities

2.1 The CRM is divided into five parts. Each part keeps its entities:

| Part | Entities it keeps |
|---|---|
| Contacts and companies | Contact, Company |
| Sales | Opportunity |
| Activities | Activity |
| History | History entry |
| Dashboard | none: it reads from the other four parts |

2.2 Every piece of data entering the CRM has its schema, in the `schemi/` folder. The schema says which fields are
required, of what type they are and how they must be written.
2.3 A schema allows no extra fields: data with an unexpected field is rejected with code 400
and nothing is saved, not even the right fields.
2.4 The CRM's response codes: 201 = created, the data has been saved; 400 = the data breaks the schema's rules,
nothing has been saved; 403 = forbidden, this user is not allowed to do it.
2.5 The id of a saved piece of data is decided by the server. A request carrying an id chosen by the sender is rejected.

## Chapter 3 · Who can do what

3.1 What is not granted is denied.
3.2 Permissions are checked on the server, at every request. Hiding a button in the page is not a check:
a program can send the request directly.
3.3 Every person and every program logs in with a user of its own (decision 4). No program uses a person's user.
3.4 A permission is written «thing:action»: `contact:read` means read the contacts.
3.5 Each user gets only the permissions its task uses. Who has what is written in the permission table
(`tabella_permessi.md`).
3.6 The action history says who did what and when. It is append-only: entries are never changed
or deleted. A mistake is corrected with a new entry.

## Chapter 4 · The notices

4.1 When something changes, the CRM sends an event to the webhook of whoever subscribed, that is to their address.
4.2 Every event has an id: a unique code. Two events with the same id are the same event.
4.3 If the «received» answer does not arrive, the CRM sends the same event again, with the same id.
The receiver recognises the id already seen, answers «received» and does not redo the work.
4.4 Every event is signed: the signature is a code computed from the event's content and a secret known
only to the CRM and the receiver. The receiver redoes the calculation with the same secret: if the two signatures match, the event comes
from the CRM and nobody changed it. The secret never travels with the event.
