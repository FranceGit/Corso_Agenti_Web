"""Migrazioni dello schema dell'archivio postgres (ONLINE-NEON, 26/11/2026).

Perche' SQL versionato e non alembic (come CWEG): lo schema sono tre tabelle e il server scrive SQL a mano; alembic
porterebbe due librerie in piu' (SQLAlchemy e alembic, con Mako) solo per eseguire file SQL in ordine. Qui restano le
stesse garanzie: file numerati NNNN_nome.sql in archivio.postgres.cartella_migrazioni, applicati in ordine, ognuno in
una transazione con la sua riga in corso_migrazioni (mai due volte), un blocco consultivo del database perche' due
lanci contemporanei (avvio su Render e PC di France) non si accavallino, e alla fine la versione dello schema (numero
dell'ultimo file) scritta in corso_meta: il server la confronta all'avvio e non parte se e' diversa. France puo'
leggere ogni migrazione prima di applicarla: e' un file SQL commentato.
"""
from __future__ import annotations

from typing import Callable

from .config import Config
from .deposito_postgres import (
    CHIAVE_VERSIONE, T_META, T_MIGRAZIONI, BancaDati, file_migrazioni, oscura_dsn, versione_attesa,
)

CREA_TABELLA_MIGRAZIONI = (f"CREATE TABLE IF NOT EXISTS {T_MIGRAZIONI} (numero integer PRIMARY KEY, nome text NOT NULL, "
                           "applicata timestamptz NOT NULL DEFAULT now())")


def applicate(banca: BancaDati) -> dict[int, str]:
    with banca.connessione() as conn:
        if not conn.execute("SELECT to_regclass(%s) IS NOT NULL", (T_MIGRAZIONI,)).fetchone()[0]:
            return {}
        return {r[0]: r[1] for r in conn.execute(f"SELECT numero, nome FROM {T_MIGRAZIONI}").fetchall()}


def applica(cfg: Config, dsn: str, stampa: Callable[[str], None]) -> list[int]:
    """Applica le migrazioni mancanti; restituisce i numeri applicati ora (vuoto = gia' tutto applicato)."""
    banca = BancaDati(cfg, dsn).apri()
    try:
        stampa(f"database: {oscura_dsn(banca.dsn)}")
        nuove = []
        for numero, file in file_migrazioni(cfg):
            with banca.connessione() as conn:
                with conn.transaction():
                    # blocco consultivo per tutta la transazione: un secondo lancio aspetta e poi trova la riga
                    conn.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (T_MIGRAZIONI,))
                    conn.execute(CREA_TABELLA_MIGRAZIONI)
                    if conn.execute(f"SELECT 1 FROM {T_MIGRAZIONI} WHERE numero = %s", (numero,)).fetchone():
                        continue
                    conn.execute(file.read_text(encoding="utf-8"))
                    conn.execute(f"INSERT INTO {T_MIGRAZIONI} (numero, nome) VALUES (%s, %s)", (numero, file.name))
                    conn.execute(f"INSERT INTO {T_META} (chiave, valore) VALUES (%s, %s) ON CONFLICT (chiave) "
                                 "DO UPDATE SET valore = EXCLUDED.valore", (CHIAVE_VERSIONE, str(numero)))
            nuove.append(numero)
            stampa(f"applicata {file.name}")
        versione = banca.verifica_schema()
        stampa(f"schema alla versione {versione}" + ("" if nuove else " (nulla da applicare)"))
        return nuove
    finally:
        banca.chiudi()


def stato(cfg: Config, dsn: str, stampa: Callable[[str], None]) -> bool:
    """Stampa versione attesa, versione nel database e migrazioni mancanti; vero se il database e' aggiornato."""
    banca = BancaDati(cfg, dsn).apri()
    try:
        fatte = applicate(banca)
        attesa = versione_attesa(cfg)
        trovata = banca.versione_schema()
        stampa(f"database: {oscura_dsn(banca.dsn)}")
        stampa(f"versione attesa dal codice: {attesa}; versione nel database: {trovata if trovata is not None else 'nessuna'}")
        mancanti = [f.name for n, f in file_migrazioni(cfg) if n not in fatte]
        stampa("migrazioni da applicare: " + (", ".join(mancanti) if mancanti else "nessuna"))
        return trovata == attesa and not mancanti
    finally:
        banca.chiudi()
