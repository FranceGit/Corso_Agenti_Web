# Progetto finale, tappa 1: il container dell'agente CRM (versione di partenza, da sistemare).
FROM python:latest
WORKDIR /app
COPY . .
RUN pip install -r requirements.txt
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
