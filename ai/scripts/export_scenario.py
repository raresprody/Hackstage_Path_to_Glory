"""Exportă o seară completă în web/public/demo/scenario.json (D9), pentru fallback-ul „Demo offline”:
zone, oferte, quest-uri, cele mai văzute 60 de clipuri aprobate și jurnalul de decizii.

Ofertele sunt semnate cu o cheie de demo generată acum; în fișier intră doar cheia publică.
Voucherele de demo expiră peste 30 de zile, ca scanner-ul să le poată valida oricând în demo.
Rulare: uv run python scripts/export_scenario.py [--seed 7] [--every 1]
"""

import argparse
import json
import time
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from pulse.engine import Engine
from pulse.explain import Explainer
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import NIGHT_MINUTES, ZONES, walk_table

ap = argparse.ArgumentParser()
ap.add_argument("--seed", type=int, default=7)
ap.add_argument("--every", type=int, default=1, help="un cadru la câte minute de festival")
args = ap.parse_args()

signer = Signer(Ed25519PrivateKey.generate())  # cheie de demo, doar cea publică ajunge în fișier
exported_at = int(time.time())
far = exported_at + 30 * 24 * 3600
engine = Engine(FestivalSim(seed=args.seed), signer, clock=lambda: float(exported_at))
engine.reset()

frames, offers, quests = [], {}, {}
explainer = Explainer()  # doar cache-ul: explicațiile Claude pregătite de scripts/explain_demo.py
while engine.sim.minute < NIGHT_MINUTES - 1:
    engine.tick()
    for type_, data in engine.drain():
        if type_ == "offer.created":
            o = engine.offers[data["offer_id"]]
            o.claim_until = far
            o.expires_at = far
            o.payload = signer.sign_offer(o.offer_id, o.shown_at, o.redeem_at, o.reward_type, far, far, o.stock_total)
            offers[o.offer_id] = o.to_model().model_dump() | {"from_minute": engine.sim.minute}
        elif type_ == "quest.created":
            quests[data["quest_id"]] = data | {"from_minute": engine.sim.minute}
        elif type_ == "quest.expired":
            quests[data["quest_id"]]["to_minute"] = engine.sim.minute
        elif type_ == "offer.expired":
            offers[data["offer_id"]]["to_minute"] = engine.sim.minute
            offers[data["offer_id"]]["claimed"] = data["claimed"]
    if engine.sim.minute % args.every == 0:
        st = engine.state()
        frames.append({
            "m": st.sim_minute,
            "t": st.sim_time,
            "zones": [[z.id, z.occupancy, z.people, z.queue_minutes, z.level, z.abandoned] for z in st.zones],
            "kpis": {k.id: k.value for k in st.kpis},
            "offers": [o.offer_id for o in st.offers],
            "quests": [q.quest_id for q in st.quests],
            "forecast": {f.zone: [f.queue_15, f.occupancy_15] for f in st.forecast},
        })

scenario = {
    "version": 1,
    "note": "Seară simulată, date fictive. Ofertele sunt semnate cu cheia de demo de mai jos.",
    "seed": args.seed,
    "exported_at": exported_at,
    "public_key_b64u": signer.public_b64u,
    "zone_fields": ["id", "occupancy", "people", "queue_minutes", "level", "abandoned"],
    "zones": [{"id": z.id, "name": z.name, "kind": z.kind, "capacity": z.capacity} for z in ZONES],
    "walk_minutes": walk_table(),
    "frames": frames,
    "offers": list(offers.values()),
    "quests": list(quests.values()),
    "clips": [
        c.to_model().model_dump() | {"from_minute": c.created_minute}
        for c in sorted(engine.quests.clip_list(), key=lambda c: c.views, reverse=True)
        if c.status == "approved"
    ][:60],
    "decisions": [
        d.model_dump(by_alias=True) | ({"ai_text": explainer.cached(d.text), "ai_model": "claude-opus-5-5"} if explainer.cached(d.text) else {})
        for d in reversed(engine.decisions)
    ],
}
out = Path(__file__).resolve().parents[2] / "web" / "public" / "demo" / "scenario.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(scenario, ensure_ascii=False, separators=(",", ":")))
print(f"scris {out}: {len(frames)} cadre, {len(offers)} oferte, {len(quests)} quest-uri, {out.stat().st_size // 1024} KB")
