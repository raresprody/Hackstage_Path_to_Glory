"""T12: motorul reactiv (pune oferta când coada există) față de cel cu prognoză (o pune când
prognoza vede coada peste 15 minute). Aceleași 10 seri de test, nevăzute la antrenare.
Rulare: cd ai && PYTHONPATH=. uv run python scripts/compare_forecast.py
"""

import json
import statistics as st
from pathlib import Path

from pulse.engine import Engine
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import NIGHT_MINUTES

SIGNER = Signer.from_seed("A" * 43)
SEEDS = range(1, 11)


def night(seed: int, use_forecast: bool) -> dict:
    e = Engine(FestivalSim(seed=seed), SIGNER, clock=lambda: 1797100000.0)
    e.use_forecast = use_forecast
    while e.sim.minute < NIGHT_MINUTES - 1:
        e.tick()
        e.drain()
    return {
        "saved_ron": e.sim.saved_ron,
        "abandoned": int(e.sim.abandoned.sum()),
        "lost_ron": float(e.sim.lost_ron.sum()),
        "revenue_ron": float(e.sim.revenue.sum()),
        "offers": len(e.offers),
        "max_occupancy": float(e.sim.max_occupancy.max()),
    }


def main():
    res = {}
    for name, on in (("reactiv", False), ("cu prognoză", True)):
        runs = [night(s, on) for s in SEEDS]
        res[name] = {k: round(st.mean(r[k] for r in runs), 1) for k in runs[0]}
        res[name]["abandoned_per_night"] = [r["abandoned"] for r in runs]
    a, b = res["reactiv"], res["cu prognoză"]
    for k in ("saved_ron", "abandoned", "lost_ron", "revenue_ron", "offers", "max_occupancy"):
        print(f"{k:14} {a[k]:>12} {b[k]:>12}  {(b[k] - a[k]) / a[k]:+.1%}")
    better = sum(x > y for x, y in zip(a["abandoned_per_night"], b["abandoned_per_night"]))
    print(f"mai puține renunțări cu prognoză în {better} din {len(SEEDS)} seri")
    path = Path(__file__).resolve().parents[2] / "docs" / "results" / "t12-forecast.json"
    data = json.loads(path.read_text())
    data["policy_comparison"] = res
    data["policy_note"] = (
        "Ofertele declanșate de prognoză (sursă la +15 min și ținte evitate dacă se vor umple) au salvat mai puțin "
        "decât motorul reactiv în toate serile de test; am testat și variante (doar sursa, doar ținta, pragul de 85%) "
        "fără câștig. Motorul rămâne reactiv, iar prognoza e folosită pentru avertizare în command center."
    )
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
