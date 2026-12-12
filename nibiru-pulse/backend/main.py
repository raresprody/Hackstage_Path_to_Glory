"""
NIBIRU PULSE - optional LAN relay (FastAPI)
===========================================
The Next.js app works with ZERO backend (BroadcastChannel + LocalStorage sync
between tabs of the same browser). Use this tiny relay only when you want
*different devices* (projector laptop + phones on the same Wi-Fi) in one demo.

Run:
    cd backend
    python -m venv .venv && source .venv/bin/activate   # Windows: .venv\\Scripts\\activate
    pip install -r requirements.txt
    uvicorn main:app --host 0.0.0.0 --port 8000

Then open on every device once:
    http://<laptop-ip>:3000/command-center?sync=http://<laptop-ip>:8000
    (?sync=off disables it again)
"""
from __future__ import annotations

import hashlib
import hmac
import json
import time
from typing import Any, Optional

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

EDGE_KEY = b"NIBIRU-PULSE//HACKSTAGE-2026//edge-key-v1"  # must match src/lib/crypto.ts

app = FastAPI(title="Nibiru Pulse relay", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

STATE: dict[str, Any] = {"rev": 0, "state": None, "updated_at": 0.0}


@app.get("/health")
def health() -> dict[str, Any]:
    return {"ok": True, "rev": STATE["rev"], "updated_at": STATE["updated_at"]}


@app.get("/state")
def get_state(since: int = -1) -> dict[str, Any]:
    """Returns the latest snapshot, or state=null if the client is already up to date."""
    if STATE["state"] is None or STATE["rev"] <= since:
        return {"rev": STATE["rev"], "state": None}
    return {"rev": STATE["rev"], "state": STATE["state"]}


@app.post("/state")
async def put_state(request: Request) -> dict[str, Any]:
    body = await request.json()
    rev = int(body.get("rev", 0))
    if rev >= STATE["rev"]:  # last-writer-wins on revision
        STATE.update(rev=rev, state=body, updated_at=time.time())
        return {"accepted": True, "rev": rev}
    return {"accepted": False, "rev": STATE["rev"]}


@app.post("/reset")
def reset() -> dict[str, Any]:
    STATE.update(rev=0, state=None, updated_at=time.time())
    return {"ok": True}


class Token(BaseModel):
    id: str
    title: str
    sector: str
    exp: int
    nonce: str
    v: float
    sig: str


REDEEMED: set[str] = set()


@app.post("/verify")
def verify(token: Token, redeem: bool = False) -> dict[str, Any]:
    """Server-side mirror of the scanner's offline check (same HMAC-SHA256 canonical string)."""
    v = int(token.v) if float(token.v).is_integer() else token.v
    canonical = "|".join([token.id, token.title, token.sector, str(token.exp), token.nonce, str(v)])
    expected = hmac.new(EDGE_KEY, canonical.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, token.sig):
        return {"verdict": "forged"}
    if token.exp < int(time.time() * 1000):
        return {"verdict": "expired"}
    if token.nonce in REDEEMED:
        return {"verdict": "double"}
    if redeem:
        REDEEMED.add(token.nonce)
    return {"verdict": "valid", "ron": token.v}


@app.get("/kpis")
def kpis() -> dict[str, Optional[Any]]:
    s = STATE["state"]
    if not s:
        return {"revenue": None}
    live = sum(r["ron"] for r in s.get("redemptions", []))
    fresh = [x for x in s.get("submissions", []) if not x.get("seed")]
    return {
        "revenue": s["baseline"]["revenue"] + live,
        "views": s["baseline"]["views"] + sum(x["views"] for x in fresh),
        "videos": s["baseline"]["videos"] + len(fresh),
        "redemptions": len(s.get("redemptions", [])),
    }
