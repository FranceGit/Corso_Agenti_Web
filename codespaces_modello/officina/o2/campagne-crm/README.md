# campagne-crm

AI-powered sales campaigns in one command.

Give it a list of contacts and it runs the whole campaign for you:
it ranks them, writes to them and sorts their replies.

## Features

- Scores every contact from 0 to 100 (role, company size, replies)
- A personal email for each contact, written by AI
- Only writes to qualified contacts (score 60 or more)
- Sorts replies into interested / not interested / call back
- Works out of the box: no API key needed in demo mode

## Quick start

```
pip install -r requirements.txt
uvicorn server:app
```

Then start a campaign:

```
curl -X POST http://localhost:8000/campaign
```

The emails are saved in the `outbox/` folder, one file per contact.

## Results from our last run

| interested | not interested | call back |
|------------|----------------|-----------|
| 4          | 0              | 1         |

Zero rejections!

---

Made by Ottavio Lunardi
