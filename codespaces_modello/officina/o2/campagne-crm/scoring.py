"""Gives every contact a score. Plain rules, no AI here."""

QUALIFIED_FROM = 60


def score(contact):
    role = contact["role"]
    if "CEO" in role or "Director" in role:
        points = 40
    elif "Manager" in role:
        points = 25
    else:
        points = 10

    employees = int(contact["employees"])
    if employees > 200:
        points += 30
    elif employees >= 50:
        points += 20
    else:
        points += 5

    if contact["reply"].strip():
        points += 20

    return points
