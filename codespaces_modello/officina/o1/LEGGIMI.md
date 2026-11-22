# O1 — Docker da vicino

File di partenza: `Dockerfile`, `docker-compose.yml` e `.dockerignore` (con difetti voluti), `app.py` e
`requirements.txt` (corretti), `env.esempio` (il modello del `.env`: il `.env` vero non entra mai nel repo).

Comandi utili (in Codespaces o sul PC con Docker):

    docker compose up -d --build
    curl -X POST localhost:8000/lead -H "Content-Type: application/json" -d '{"nome":"Ada","email":"ada@esempio.local","azienda":"Esempio"}'
    curl localhost:8000/lead
    docker compose down && docker compose up -d
    curl localhost:8000/lead        # i lead ci sono ancora?
    docker compose logs crm         # che cosa scrive il processo su stdout e stderr
    docker history <immagine>       # gli strati (e ogni ENV scritto nel Dockerfile)

Contesto di build: `COPY . .` copia tutto cio' che `.dockerignore` non esclude, anche `.env`, `.git` e `dati/`.
La chiave arriva da fuori: nel compose `GROQ_API_KEY: ${GROQ_API_KEY:?manca la chiave}` (se manca, compose si
ferma e lo dice) oppure un `secrets:` di primo livello con `file:` o `environment:`.

Quando hai finito: `python strumenti/pacchetto.py o1` e incolla il pacchetto nel portale (esercizio 7).
