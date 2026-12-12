"""T31: ce aduc quest-urile peste ofertele de la coadă. Aceleași seri, cu și fără quest-uri.
Rulare: cd ai && PYTHONPATH=. uv run python scripts/compare_quests.py [--nights 10]
"""

import argparse
import json
import statistics as st
from pathlib import Path

from pulse.engine import Engine
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import NIGHT_MINUTES

SIGNER = Signer.from_seed("A" * 43)


def night(seed: int, quests: bool) -> dict:
    e = Engine(FestivalSim(seed=seed), SIGNER, clock=lambda: 1797100000.0)
    e.quests_on = quests
    while e.sim.minute < NIGHT_MINUTES - 1:
        e.tick()
        e.drain()
    t = e.quests.totals()
    clips = e.quests.clip_list()
    return {
        "abandoned": int(e.sim.abandoned.sum()),
        "lost_ron": float(e.sim.lost_ron.sum()),
        "revenue_ron": float(e.sim.revenue.sum()),
        "saved_ron": float(e.sim.saved_ron),
        "quests": len(e.quests.quests),
        "visits": t["visits"],
        "clips_approved": t["clips"],
        "clips_flagged": sum(c.flag is not None for c in clips),
        "views_simulated": t["views"],
        "reward_cost_ron": e.quests.reward_cost,
        "cpm_ron": t["cpm"],
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--nights", type=int, default=10)
    args = ap.parse_args()
    seeds = range(1, args.nights + 1)
    out = {}
    for name, on in (("doar oferte", False), ("oferte + quest-uri", True)):
        runs = [night(s, on) for s in seeds]
        out[name] = {k: round(st.mean(r[k] for r in runs), 1) for k in runs[0]}
        out[name]["abandoned_per_night"] = [r["abandoned"] for r in runs]
    a, b = out["doar oferte"], out["oferte + quest-uri"]
    print(f"Medie pe {args.nights} seri\n")
    for k in ("abandoned", "lost_ron", "revenue_ron", "quests", "visits", "clips_approved", "clips_flagged", "views_simulated", "reward_cost_ron", "cpm_ron"):
        print(f"{k:18} {a[k]:>12} {b[k]:>12}")
    better = sum(x > y for x, y in zip(a["abandoned_per_night"], b["abandoned_per_night"]))
    print(f"\nRenunțări: {(b['abandoned'] - a['abandoned']) / a['abandoned']:+.1%}; mai puține în {better} din {args.nights} seri.")
    path = Path(__file__).resolve().parents[2] / "docs" / "results" / "t31-quests.json"
    path.write_text(json.dumps({"nights": args.nights, "runs": out}, ensure_ascii=False, indent=1) + "\n")
    print("scris", path)


if __name__ == "__main__":
    main()
