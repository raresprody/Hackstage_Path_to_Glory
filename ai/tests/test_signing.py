import json
from pathlib import Path

from pulse.signing import Signer, parse_voucher, public_key_from_b64u, verify

VECTORS = json.loads((Path(__file__).resolve().parents[2] / "docs" / "test-vectors.json").read_text())


def test_vector_signs_the_same():
    signer = Signer.from_seed(VECTORS["test_private_seed_b64u"])
    f = VECTORS["fields"]
    payload = signer.sign_offer(
        f["offer_id"], f["shown_at"], f["redeem_at"], f["reward_type"], f["claim_until"], f["expires_at"], f["stock"]
    )
    assert payload == VECTORS["payload"]
    assert signer.public_b64u == VECTORS["public_key_b64u"]


def test_vector_verifies_and_rejects_tampering():
    pk = public_key_from_b64u(VECTORS["public_key_b64u"])
    assert verify(VECTORS["payload"], pk) == VECTORS["fields"]
    for case in VECTORS["must_fail"]:
        assert verify(case["payload"], pk) is None, case["case"]


def test_voucher_roundtrip():
    assert parse_voucher(VECTORS["voucher"]) == ("dv7k2m9q", VECTORS["payload"])
    assert parse_voucher("V2.x." + VECTORS["payload"]) is None
    assert parse_voucher("V1..") is None


def test_rejects_dots_in_fields():
    signer = Signer.from_seed(VECTORS["test_private_seed_b64u"])
    try:
        signer.sign_offer("a.b", "mainstage", "south_bar", "softdrink", 1, 2, 3)
    except ValueError:
        return
    raise AssertionError("un câmp cu punct ar fi stricat formatul")
