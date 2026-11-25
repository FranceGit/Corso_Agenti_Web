"""Turns the label given by the model into the status of the contact."""


def status_from_label(label):
    label = label.strip().lower()
    if "not interested" in label:
        return "not interested"
    elif "interested" in label:
        return "interested"
    elif "call back" in label:
        return "call back"
    else:
        return "unknown"
