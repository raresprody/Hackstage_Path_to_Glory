"""T18: cât valorează bandit-ul față de regula fixă și față de alegerea la întâmplare.

Pentru fiecare seed rulează aceeași seară cu fiecare politică și măsoară valoarea netă:
vânzări salvate din cozi − costul recompenselor date. „oracol” știe dinainte cea mai bună
recompensă (din parametrii ascunși ai simulatorului) și e plafonul.
„thompson, învățat” păstrează ce a învățat de la o seară la alta.
Rulare: cd ai && PYTHONPATH=. uv run python scripts/compare_rewards.py [--nights 10]
"""

import argparse
import json
from pathlib import Path

from pulse.bandit import COST_RON, RewardBandit
from pulse.engine import Engine
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import NIGHT_MINUTES

SIGNER = Signer.from_seed("A" * 43)


def night(seed: int, bandit: RewardBandit) -> dict:
    e = Engine(FestivalSim(seed=seed), SIGNER, clock=lambda: 1797100000.0, bandit=bandit)
    while e.sim.minute < NIGHT_MINUTES - 1:
        e.tick()
        e.drain()
    cost = sum(o.claimed * COST_RON[o.reward_type] for o in e.offers.values())
    mix = {}
    for o in e.offers.values():
        mix[o.reward_type] = mix.get(o.reward_type, 0) + 1
    return {
        "saved": e.sim.saved_ron,
        "cost": cost,
        "net": e.sim.saved_ron - cost,
        "claims": int(sum(o.claimed for o in e.offers.values())),
        "abandoned": int(e.sim.abandoned.sum()),
        "mix": mix,
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--nights", type=int, default=10)
    args = ap.parse_args()
    seeds = range(1, args.nights + 1)
    warm = RewardBandit(seed=99)
    policies = {
        "regula fixă": lambda s: RewardBandit(policy="rule"),
        "la întâmplare": lambda s: RewardBandit(seed=s, policy="random"),
        "thompson, de la zero": lambda s: RewardBandit(seed=s),
        "thompson, învățat": lambda s: warm,
        "oracol (softdrink)": lambda s: RewardBandit(policy="fixed:softdrink"),
    }
    rows = {}
    for name, make in policies.items():
        runs = [night(s, make(s)) for s in seeds]
        rows[name] = {
            "net_ron": round(sum(r["net"] for r in runs) / len(runs)),
            "saved_ron": round(sum(r["saved"] for r in runs) / len(runs)),
            "cost_ron": round(sum(r["cost"] for r in runs) / len(runs)),
            "claims": round(sum(r["claims"] for r in runs) / len(runs)),
            "abandoned": round(sum(r["abandoned"] for r in runs) / len(runs)),
            "last_mix": runs[-1]["mix"],
        }
    base = rows["regula fixă"]["net_ron"]
    print(f"Medie pe {args.nights} seri (valoare netă = vânzări salvate − costul recompenselor)\n")
    for name, r in rows.items():
        print(
            f"{name:22} net {r['net_ron']:>7} RON  ({(r['net_ron'] - base) / base:+.0%} față de regulă)  "
            f"salvat {r['saved_ron']:>7}  cost {r['cost_ron']:>6}  revendicări {r['claims']:>5}  "
            f"renunțări {r['abandoned']:>5}  ultima seară {r['last_mix']}"
        )
    print("\nCe a învățat bandit-ul după", args.nights, "seri:")
    for a in warm.snapshot():
        print(f"  {a['reward_type']:10} acceptare {a['accept_rate']:.1%} [{a['low']:.1%}–{a['high']:.1%}]  văzută de {a['shown']:>6}  valoare {a['value_ron']:5.2f} RON/om")
    out = Path(__file__).resolve().parents[2] / "docs" / "results" / "t18-bandit.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"nights": args.nights, "policies": rows, "learned": warm.snapshot()}, ensure_ascii=False, indent=1) + "\n")
    print("\nscris", out)


if __name__ == "__main__":
    main()
