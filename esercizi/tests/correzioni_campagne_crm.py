"""Correzioni previste dalla specifica per i difetti piantati di «campagne-crm» (O2), una funzione per difetto.

Ogni funzione corregge UNA COPIA del repo (mai l'originale, che deve restare difettoso) e si ferma con un errore
se non trova il testo difettoso esattamente una volta: così, se il repo cambia, la prova lo dice invece di
passare in silenzio. I valori (messaggi, immagine di base, utente, indirizzo della porta) vengono da
esercizi/config/campagne_crm.json; le versioni delle dipendenze dalle librerie installate nell'ambiente.
Le usa esercizi/tests/test_campagne_crm_difetti.py; possono servire da soluzione di riferimento dell'esercizio 8.
"""
from __future__ import annotations

from importlib import metadata
from pathlib import Path


def _sostituisci(file: Path, vecchio: str, nuovo: str) -> None:
    testo = file.read_text(encoding="utf-8")
    volte = testo.count(vecchio)
    if volte != 1:
        raise AssertionError(f"{file.name}: il testo da correggere compare {volte} volte invece di 1:\n{vecchio}")
    file.write_text(testo.replace(vecchio, nuovo), encoding="utf-8", newline="\n")


def correggi_d1(repo: Path, cfg: dict) -> None:
    """Chiave obbligatoria senza istruzioni: messaggio chiaro, .env.example con la chiave vuota, riga nel README."""
    chiave, messaggio = cfg["variabili"]["chiave"], cfg["correzioni"]["messaggio_chiave_mancante"]
    _sostituisci(repo / "settings.py", f'API_KEY = os.environ["{chiave}"]\n',
                 f'API_KEY = os.environ.get("{chiave}", "")\n'
                 f'if not API_KEY:\n    raise SystemExit("{messaggio}")\n')
    (repo / ".env.example").write_text(
        f"# Copy this file to .env and write your key after the = sign. Never commit .env.\n{chiave}=\n",
        encoding="utf-8", newline="\n")
    _sostituisci(repo / "README.md", "## Quick start\n",
                 f"## Quick start\n\nYou need an API key: copy `.env.example` to `.env` and write it in `{chiave}`.\n")


def correggi_d2(repo: Path, cfg: dict) -> None:
    """README che promette ciò che il codice non fa: il servizio usa la soglia; via la promessa della demo."""
    _sostituisci(repo / "server.py",
                 "        email_text = ai.write_email(contact)\n"
                 "        (OUTBOX / f\"{contact['email']}.txt\").write_text(email_text, encoding=\"utf-8\")\n"
                 "        sent += 1\n"
                 "        print(f\"email saved for {contact['email']}\")\n",
                 "        if points >= scoring.QUALIFIED_FROM:\n"
                 "            email_text = ai.write_email(contact)\n"
                 "            (OUTBOX / f\"{contact['email']}.txt\").write_text(email_text, encoding=\"utf-8\")\n"
                 "            sent += 1\n"
                 "            print(f\"email saved for {contact['email']}\")\n"
                 "        else:\n"
                 "            print(f\"no email for {contact['email']}: score under {scoring.QUALIFIED_FROM}\")\n")
    _sostituisci(repo / "README.md", f"- Works out of the box: {cfg['attesi']['readme']['promessa_demo']}\n", "")


def correggi_d3(repo: Path, cfg: dict) -> None:
    """Controlli nell'ordine sbagliato: prima «not interested»; etichetta in minuscolo e senza spazi attorno."""
    _sostituisci(repo / "replies.py",
                 '    if "interested" in label:\n'
                 '        return "interested"\n'
                 '    elif "not interested" in label:\n'
                 '        return "not interested"\n',
                 '    label = label.strip().lower()\n'
                 '    if "not interested" in label:\n'
                 '        return "not interested"\n'
                 '    elif "interested" in label:\n'
                 '        return "interested"\n')


def correggi_d4(repo: Path, cfg: dict) -> None:
    """Errore nascosto: l'errore passa, con un messaggio chiaro, e la campagna si ferma."""
    stato = cfg["modello_finto"]["stato_chiave_scaduta"]
    messaggio = cfg["correzioni"]["messaggio_chiave_non_valida"]
    _sostituisci(repo / "ai.py",
                 '    except Exception as e:\n'
                 '        print("model call failed:", e)\n'
                 '        return ""\n',
                 '    except httpx.HTTPStatusError as e:\n'
                 f'        if e.response.status_code == {stato}:\n'
                 f'            raise RuntimeError("{messaggio}") from e\n'
                 '        raise\n')


def correggi_d5(repo: Path, cfg: dict) -> None:
    """Attesa che blocca tutto: un'attesa che lascia lavorare il resto del servizio."""
    secondi = cfg["attesi"]["attesa_secondi"]
    _sostituisci(repo / "server.py", f"        time.sleep({secondi})", f"        await asyncio.sleep({secondi})")
    _sostituisci(repo / "server.py", "import time\n", "import asyncio\n")


def correggi_d6(repo: Path, cfg: dict) -> None:
    """Dipendenze senza versione, due inutili: versioni fissate (quelle installate), via le librerie non usate."""
    righe = [f"{nome}=={metadata.version(nome)}" for nome in cfg["correzioni"]["dipendenze_tenute"]]
    (repo / "requirements.txt").write_text("\n".join(righe) + "\n", encoding="utf-8", newline="\n")


def correggi_d7(repo: Path, cfg: dict) -> None:
    """Dockerfile: base aggiornata, dipendenze installate prima di copiare il codice, utente non amministratore
    (che deve poter scrivere la cartella outbox/ dentro /srv)."""
    c = cfg["correzioni"]
    _sostituisci(repo / "Dockerfile", f"FROM {cfg['attesi']['base_docker']}\n", f"FROM {c['base_docker']}\n")
    _sostituisci(repo / "Dockerfile", "COPY . .\nRUN pip install -r requirements.txt\n",
                 "COPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\n"
                 f"RUN useradd --create-home {c['utente_docker']} && chown -R {c['utente_docker']} /srv\n"
                 f"USER {c['utente_docker']}\n")


def correggi_d8(repo: Path, cfg: dict) -> None:
    """Porta aperta a tutta la rete: solo da questo computer."""
    porta = cfg["attesi"]["porta"]
    _sostituisci(repo / "docker-compose.yml", f'"{porta}:{porta}"', f'"{cfg["correzioni"]["indirizzo_porta"]}:{porta}:{porta}"')


# D9 (nessuna licenza, nella finzione) non ha una correzione nel codice: si chiede il permesso all'autore o si
# sceglie un altro programma. La prova mostra che il controllo «c'è una licenza?» cambia esito se l'autore ne mette una.
CORREZIONI = {"D1": correggi_d1, "D2": correggi_d2, "D3": correggi_d3, "D4": correggi_d4, "D5": correggi_d5,
              "D6": correggi_d6, "D7": correggi_d7, "D8": correggi_d8}


def correggi(repo: Path, cfg: dict, difetti=None) -> None:
    """Applica le correzioni indicate (tutte, se non si dice quali) alla copia «repo»."""
    for sigla in (CORREZIONI if difetti is None else difetti):
        CORREZIONI[sigla](repo, cfg)
