"""The two questions we ask the language model."""
import httpx

import settings


def _client():
    return httpx.Client()


def ask_model(prompt):
    try:
        response = _client().post(
            f"{settings.BASE_URL}/chat/completions",
            headers={"Authorization": f"Bearer {settings.API_KEY}"},
            json={
                "model": settings.MODEL,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.7,
            },
            timeout=30,
        )
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"]
    except Exception as e:
        print("model call failed:", e)
        return ""


def write_email(contact):
    prompt = (
        "Write a short sales email, five lines at most, to "
        f"{contact['name']}, {contact['role']} at {contact['company']}. "
        "Be polite and end by proposing a call."
    )
    return ask_model(prompt)


def label_reply(reply_text):
    prompt = (
        "A contact answered our sales email. Reply with one label only, "
        "chosen from: interested, not interested, call back.\n"
        f"Their answer: {reply_text}"
    )
    return ask_model(prompt)
