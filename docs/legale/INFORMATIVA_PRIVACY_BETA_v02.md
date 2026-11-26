<!-- BOZZA v02 (26/11/2026, dati di France: titolare FP, email, foro Milano, riservatezza 3 anni, conservazione 6 mesi) scritta da Claude: NON e' un parere legale. Da far rivedere a un avvocato prima della pubblicazione.
     I dati e le durate sono quelli configurati nel codice (config/piattaforma.json e MANUTENZIONE.md §9): se si cambiano li', va aggiornata anche l'informativa.
     I campi tra [[ ]] vanno completati; il punto 5 dipende dalla scelta del server. -->

# Informativa sul trattamento dei dati personali — beta del «Corso Agenti AI»
(articoli 13 e 14 del Regolamento UE 2016/679, «GDPR»)

Versione 1 — [[data]]

## 1. Titolare del trattamento
FP, email francesco.piu@gmail.com.

## 2. Quali dati trattiamo
2.1 **Dati dell'invito**: indirizzo email, identificativo dell'invito, data di firma dell'Accordo di riservatezza, data di scadenza. Del codice personale si conserva solo un'impronta cifrata, mai il codice in chiaro.
2.2 **Dati di uso del Corso**: progressi, risposte a quiz ed esercizi, punteggi, stato dei laboratori.
2.3 **Registro degli accessi**: per ogni evento (accesso riuscito o rifiutato, uscita, sessione sostituita, contenuto consegnato, limite superato) si registrano ora, tipo di evento, identificativo dell'invito (non l'email), identificativo del contenuto consegnato, **indirizzo IP troncato** (per IPv4 l'ultimo numero è azzerato; per IPv6 si conservano solo i primi 48 bit) e un'**impronta breve del browser** che indica solo se il dispositivo è cambiato. L'indirizzo IP intero non viene mai scritto.
2.4 **Segni di identificazione nei contenuti**: i contenuti consegnati riportano una filigrana visibile (identificativo dell'invito, email abbreviata con primo e ultimo carattere del nome, data) e segni non visibili collegati all'identificativo dell'invito.
2.5 **Sessione**: un cookie tecnico di sessione, necessario per restare collegati; del codice di sessione il server conserva solo un'impronta. Non usiamo cookie di profilazione né strumenti di analisi di terzi.
2.6 **Comunicazioni**: le email scambiate con il Titolare durante la beta.

## 3. Perché e su quale base
| Finalità | Dati | Base giuridica |
|---|---|---|
| Creare l'invito e permettere l'accesso al Corso | 2.1, 2.5 | esecuzione dell'accordo con il Tester (art. 6.1.b) |
| Erogare il Corso e salvare i progressi | 2.2 | esecuzione dell'accordo (art. 6.1.b) |
| Proteggere i contenuti da copie e abusi, e risalire alla fonte di una copia | 2.3, 2.4 | legittimo interesse del Titolare a tutelare il proprio lavoro (art. 6.1.f), bilanciato limitando i dati (IP troncato, nessuna email nel registro) |
| Migliorare il Corso con i riscontri | 2.2, 2.6 | legittimo interesse (art. 6.1.f) |
| Difendere un diritto in giudizio | quelli necessari | legittimo interesse (art. 6.1.f) |

Non prendiamo decisioni automatizzate con effetti giuridici sul Tester.

## 4. Per quanto tempo
4.1 Registro degli accessi: **90 giorni**, poi cancellazione automatica.
4.2 Copie di sicurezza: **14 giorni**.
4.3 Dati dell'invito, progressi e risposte: fino alla fine della beta e per 6 mesi successivi, poi cancellazione o anonimizzazione.
4.4 Se una copia non autorizzata è oggetto di contestazione, i dati necessari si conservano fino alla sua conclusione.

## 5. Chi tratta i dati oltre al Titolare
5.1 I fornitori che ospitano il Corso, come responsabili del trattamento: Render Services, Inc. (server dell'applicazione) e Neon, Inc. (database), entrambi con server nell'Unione europea (regione di Francoforte). [[regioni da confermare alla messa online]]
5.2 Entrambi i fornitori hanno sede negli Stati Uniti: il trasferimento è coperto dalle garanzie dei loro accordi sul trattamento dei dati (clausole contrattuali standard della Commissione europea). [[da verificare con l'avvocato sugli accordi dei due fornitori]]
5.3 I servizi di terzi che il Tester usa con un proprio account negli esercizi (per esempio GitHub) trattano i dati come titolari autonomi, secondo le loro informative.
5.4 I dati non vengono venduti né usati per pubblicità.

## 6. Diritti del Tester
Il Tester può chiedere in ogni momento, scrivendo a francesco.piu@gmail.com: accesso ai propri dati, rettifica, cancellazione, limitazione, portabilità, e opporsi ai trattamenti basati sul legittimo interesse (articoli 15-22 GDPR). Cancellare i dati dell'invito comporta la fine dell'accesso alla beta.
Il Tester può anche proporre reclamo al Garante per la protezione dei dati personali (www.garanteprivacy.it).

## 7. Obbligo di fornire i dati
L'email è necessaria per creare l'invito: senza, non è possibile partecipare alla beta. Gli altri dati si generano con l'uso del Corso.
