# Progetto finale, tappa 1: il container dell'agente delle risposte (versione di partenza).
# Pezzi pronti, già giusti: immagine con versione fissa, utente con pochi poteri, requisiti installati prima del codice.
# Da sistemare (pezzo di nucleo): la riga con la chiave. La chiave è un segreto del Codespace, mai una riga del Dockerfile.
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
ENV LLM_API_KEY=incolla-qui-la-tua-chiave
RUN useradd --create-home agente
USER agente
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
