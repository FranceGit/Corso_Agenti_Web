-- Migrazione 0001 (ONLINE-NEON, 26/11/2026): schema iniziale dell'archivio postgres del corso.
-- Applicata da strumenti/migrazioni_db.py in una transazione; ogni istruzione e' ripetibile (IF NOT EXISTS / upsert):
-- rilanciarla non cambia nulla. Il numero del file (0001) e' la versione dello schema che il server pretende.
--
-- corso_documenti: i documenti di testo che sul PC sono file JSON (stato degli studenti dei due livelli, consegne con
--   quota, sessioni, inviti, verbali degli esercizi). spazio = che cosa sono, nome = il nome del file di sempre
--   (impronte, mai email). testo = il JSON esattamente come sul file: colonna text, non jsonb (jsonb riordina le
--   chiavi e nessuna richiesta guarda dentro i documenti). versione cresce a ogni riscrittura: il server rilegge la
--   tabella degli inviti solo quando cambia.
-- corso_registro: il registro degli accessi, una riga JSON per evento (mai email, indirizzo troncato) con il suo
--   giorno UTC; la pulizia dei 90 giorni cancella per giorno (indice).
-- corso_meta: la versione dello schema.

CREATE TABLE IF NOT EXISTS corso_meta (
    chiave text PRIMARY KEY,
    valore text NOT NULL
);

CREATE TABLE IF NOT EXISTS corso_documenti (
    spazio     text        NOT NULL,
    nome       text        NOT NULL,
    testo      text        NOT NULL,
    versione   bigint      NOT NULL DEFAULT 1,
    aggiornato timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (spazio, nome)
);

CREATE TABLE IF NOT EXISTS corso_registro (
    n      bigserial PRIMARY KEY,
    giorno date      NOT NULL,
    riga   text      NOT NULL
);

CREATE INDEX IF NOT EXISTS corso_registro_giorno ON corso_registro (giorno);
