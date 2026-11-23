import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from scoring import score


def test_ceo_of_a_small_company_who_replied():
    contact = {"role": "CEO", "employees": "30", "reply": "Tell me more."}
    assert score(contact) == 65


def test_generic_role_small_company_no_reply():
    contact = {"role": "Assistant", "employees": "12", "reply": ""}
    assert score(contact) == 15
