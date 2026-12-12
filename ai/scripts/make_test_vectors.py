"""Scrie docs/test-vectors.json (D3): același payload trebuie să treacă în Python și în browser.

Cheia de aici e DOAR pentru teste (seed public, 32 de bytes 0x00..0x1f). Nu se folosește pe server.
Rulare: uv run python scripts/make_test_vectors.py
"""

import json
from pathlib import Path

from pulse.signing import Signer, b64u, parse_voucher, verify

TEST_SEED = b64u(bytes(range(32)))
signer = Signer.from_seed(TEST_SEED)
payload = signer.sign_offer("k3m9x2qa", "mainstage", "south_bar", "softdrink", 1797107430, 1797109200, 120)
body, _, sig = payload.rpartition(".")
tampered = payload.replace(".south_bar.", ".underground.")
voucher = f"V1.dv7k2m9q.{payload}"

assert verify(payload, signer.public_key) is not None
assert verify(tampered, signer.public_key) is None
assert parse_voucher(voucher) == ("dv7k2m9q", payload)

vectors = {
    "note": "Cheie DOAR pentru teste (seed 0x00..0x1f). Formatul e în docs/DECISIONS.md, D2-D4.",
    "alg": "Ed25519",
    "test_private_seed_b64u": TEST_SEED,
    "public_key_b64u": signer.public_b64u,
    "fields": {
        "offer_id": "k3m9x2qa",
        "shown_at": "mainstage",
        "redeem_at": "south_bar",
        "reward_type": "softdrink",
        "claim_until": 1797107430,
        "expires_at": 1797109200,
        "stock": 120,
    },
    "signed_message_utf8": body,
    "signature_b64u": sig,
    "payload": payload,
    "voucher": voucher,
    "claim_url": f"https://<vercel>/app/claim#{payload}",
    "must_fail": [
        {"case": "zonă schimbată după semnare", "payload": tampered},
        {"case": "semnătură trunchiată", "payload": payload[:-2]},
        {"case": "versiune greșită", "payload": "P2" + payload[2:]},
    ],
}
out = Path(__file__).resolve().parents[2] / "docs" / "test-vectors.json"
out.write_text(json.dumps(vectors, ensure_ascii=False, indent=2) + "\n")
print(f"scris {out}")
