"""The web service: one address starts the campaign, one says we are alive."""
import csv
import sys
import time
from pathlib import Path

from fastapi import FastAPI

import ai
import replies
import scoring

HERE = Path(__file__).parent
CONTACTS = HERE / "contacts.csv"
OUTBOX = HERE / "outbox"

# show every print in the log right away
sys.stdout.reconfigure(line_buffering=True)

app = FastAPI(title="campagne-crm")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/campaign")
async def campaign():
    with open(CONTACTS, newline="", encoding="utf-8") as f:
        contacts = list(csv.DictReader(f))

    OUTBOX.mkdir(exist_ok=True)
    counts = {"interested": 0, "not interested": 0, "call back": 0, "unknown": 0}
    sent = 0

    for contact in contacts:
        points = scoring.score(contact)
        print(f"{contact['name']}: score {points}")

        email_text = ai.write_email(contact)
        (OUTBOX / f"{contact['email']}.txt").write_text(email_text, encoding="utf-8")
        sent += 1
        print(f"email saved for {contact['email']}")

        label = ai.label_reply(contact["reply"])
        status = replies.status_from_label(label)
        counts[status] += 1
        print(f"reply of {contact['name']}: {status}")

        time.sleep(5)  # to be gentle with the API

    print(f"campaign completed: {sent} emails")
    return {"message": "Campaign completed", "emails_sent": sent, "replies": counts}
