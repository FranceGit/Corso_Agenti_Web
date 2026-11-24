# Decisione 4 · Un utente per ogni programma

Stato: accettata.

## Problema
Un programma, per esempio l'agente che qualifica i lead, deve entrare nel CRM aziendale. Con quale utente?

## Alternative scartate
1. L'utente di una persona della rete di vendita. Scartata: nello storico delle azioni risulterebbe lei,
   anche quando ha agito il programma.
2. L'utente che può tutto. Scartata: il programma avrebbe molti più permessi di quelli che il suo compito usa;
   se sbaglia, può usarli.

## Scelta
Ogni programma entra con un utente suo, con i soli permessi che il suo compito usa.

## Conseguenze
- Lo storico delle azioni dice sempre se ha agito una persona o un programma.
- Per ogni programma nuovo va aggiunta una riga alla tabella dei permessi.

---

# Decision 4 · One user per program

Status: accepted.

## Problem
A program, for example the agent that qualifies leads, must log in to the company CRM. As which user?

## Discarded alternatives
1. The user of a person in the sales network. Discarded: the action history would show her,
   even when the program acted.
2. The user who can do everything. Discarded: the program would have many more permissions than its task uses;
   if it gets it wrong, it can use them.

## Choice
Every program logs in with a user of its own, with only the permissions its task uses.

## Consequences
- The action history always says whether a person or a program acted.
- For every new program a row must be added to the permission table.
