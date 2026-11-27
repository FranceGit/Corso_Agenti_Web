-- Migrazione 0002 (DISPOSITIVO-SEGNALAZIONI, 27/11/2026): allegati binari delle segnalazioni dei beta tester.
-- Applicata da strumenti/migrazioni_db.py (online_neon.ps1 -Azione migrazioni) in una transazione; ripetibile
-- (IF NOT EXISTS): rilanciarla non cambia nulla. Dopo questa migrazione il server pretende lo schema versione 2.
--
-- Che cosa NON serve migrare: le chiavi pubbliche dei browser legati agli inviti (spazio «dispositivi») e il testo
-- delle segnalazioni (spazio «segnalazioni») sono documenti JSON di corso_documenti, come inviti e sessioni.
-- corso_allegati: le schermate allegate alle segnalazioni (PNG o JPEG gia' ridotte e compresse nel browser, peso
--   massimo in config segnalazioni.immagine.byte_massimi). bytea e non base64 in un testo: un terzo di spazio in meno,
--   e Neon gratuito ha poco spazio. spazio/nome come corso_documenti (nome = <giorno>/<id della segnalazione>.<estensione>).

CREATE TABLE IF NOT EXISTS corso_allegati (
    spazio     text        NOT NULL,
    nome       text        NOT NULL,
    dati       bytea       NOT NULL,
    aggiornato timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (spazio, nome)
);
