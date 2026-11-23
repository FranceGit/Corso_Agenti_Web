"""Turns the label given by the model into the status of the contact."""


def status_from_label(label):
    if "interested" in label:
        return "interested"
    elif "not interested" in label:
        return "not interested"
    elif "call back" in label:
        return "call back"
    else:
        return "unknown"
