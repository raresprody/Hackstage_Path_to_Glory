"""Semnarea ofertelor (D2, D3).

Payload-ul e un string fix, nu JSON:
    P1.<offer_id>.<shown_at>.<redeem_at>.<reward_type>.<claim_until>.<expires_at>.<stock>.<sig>
Se semnează exact bytes-ii UTF-8 ai tot ce e înaintea ultimului ".". Verificarea taie la ultimul
"." și verifică pe ce a rămas, fără să reconstruiască nimic.

Cheia privată vine din PULSE_SIGNING_KEY (32 bytes raw, base64url). Fără ea, pornim cu o cheie
efemeră și o spunem în log: semnăturile de pe un laptop nu vor trece pe alt backend.
"""

from __future__ import annotations

import base64
import logging
import os
import re

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.serialization import Encoding, NoEncryption, PrivateFormat, PublicFormat

log = logging.getLogger("pulse.signing")

VERSION = "P1"
FIELD = re.compile(r"^[A-Za-z0-9_\-]+$")


def b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def unb64u(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


class Signer:
    def __init__(self, private_key: Ed25519PrivateKey, ephemeral: bool = False):
        self._key = private_key
        self.ephemeral = ephemeral
        self.public_key = private_key.public_key()

    @classmethod
    def from_env(cls) -> "Signer":
        raw = os.environ.get("PULSE_SIGNING_KEY")
        if raw:
            return cls(Ed25519PrivateKey.from_private_bytes(unb64u(raw)))
        log.warning("PULSE_SIGNING_KEY lipsește: folosesc o cheie efemeră, doar pentru dezvoltare.")
        return cls(Ed25519PrivateKey.generate(), ephemeral=True)

    @classmethod
    def from_seed(cls, seed_b64u: str) -> "Signer":
        return cls(Ed25519PrivateKey.from_private_bytes(unb64u(seed_b64u)))

    @property
    def public_b64u(self) -> str:
        return b64u(self.public_key.public_bytes(Encoding.Raw, PublicFormat.Raw))

    @property
    def private_b64u(self) -> str:
        return b64u(self._key.private_bytes(Encoding.Raw, PrivateFormat.Raw, NoEncryption()))

    def sign_offer(
        self,
        offer_id: str,
        shown_at: str,
        redeem_at: str,
        reward_type: str,
        claim_until: int,
        expires_at: int,
        stock: int,
    ) -> str:
        fields = [VERSION, offer_id, shown_at, redeem_at, reward_type, str(claim_until), str(expires_at), str(stock)]
        for f in fields:
            if not FIELD.match(f):
                raise ValueError(f"câmp invalid în payload: {f!r}")
        body = ".".join(fields)
        return f"{body}.{b64u(self._key.sign(body.encode()))}"


def verify(payload: str, public_key: Ed25519PublicKey) -> dict | None:
    """Întoarce câmpurile dacă semnătura e bună, altfel None."""
    body, _, sig = payload.rpartition(".")
    if not body or not sig:
        return None
    try:
        public_key.verify(unb64u(sig), body.encode())
    except (InvalidSignature, ValueError):
        return None
    parts = body.split(".")
    if len(parts) != 8 or parts[0] != VERSION:
        return None
    _, offer_id, shown_at, redeem_at, reward_type, claim_until, expires_at, stock = parts
    return {
        "offer_id": offer_id,
        "shown_at": shown_at,
        "redeem_at": redeem_at,
        "reward_type": reward_type,
        "claim_until": int(claim_until),
        "expires_at": int(expires_at),
        "stock": int(stock),
    }


def parse_voucher(voucher: str) -> tuple[str, str] | None:
    """V1.<device_id>.<payload> → (device_id, payload)."""
    if not voucher.startswith("V1."):
        return None
    rest = voucher[3:]
    device_id, _, payload = rest.partition(".")
    if not device_id or not payload.startswith(VERSION + "."):
        return None
    return device_id, payload


def public_key_from_b64u(text: str) -> Ed25519PublicKey:
    return Ed25519PublicKey.from_public_bytes(unb64u(text))
