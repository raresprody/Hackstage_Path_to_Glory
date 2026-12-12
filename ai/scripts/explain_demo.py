"""Pregătește explicațiile Claude pentru seara de demo (T19, D12) și le pune în cache.

Rulează serile pe care le arată serverul (SIM_SEED, de la 18:00 și de la headliner), adună
deciziile motorului și ale operatorului, cere explicații doar pentru cele care lipsesc din
ai/cache/explanations.json și le salvează. Apoi reexportă web/public/demo/scenario.json, ca
modul „Demo offline” să aibă și el explicațiile.

Are nevoie de credențiale Anthropic: `ant auth login` sau ANTHROPIC_API_KEY.
Rulare: cd ai && PYTHONPATH=. uv run python scripts/explain_demo.py [--dry-run]
"""

import argparse
import asyncio
import os
import subprocess
import sys

from pulse.engine import Engine
from pulse.explain import SOURCES, Explainer, _key
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import NIGHT_MINUTES


def decisions(seed: int, start: str) -> list[str]:
    e = Engine(FestivalSim(seed=seed), Signer.from_seed("A" * 43), clock=lambda: 1797100000.0)
    e.reset()
    if start != "0":
        e.jump(start)
    while e.sim.minute < NIGHT_MINUTES - 1:
        e.tick()
        e.drain()
    return [d.text for d in reversed(e.decisions) if d.source in SOURCES]


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="doar numără ce lipsește, fără apeluri")
    args = ap.parse_args()
    seed = int(os.environ.get("SIM_SEED", "7"))
    texts = list(dict.fromkeys(decisions(seed, "0") + decisions(seed, "headliner")))
    ex = Explainer()
    missing = [t for t in texts if _key(t) not in ex.cache]
    print(f"{len(texts)} decizii unice, {len(texts) - len(missing)} în cache, {len(missing)} de explicat")
    if args.dry_run or not missing:
        return
    os.environ.setdefault("PULSE_EXPLAIN_FORCE", "1")  # credențialele pot veni și din `ant auth login`
    ex.start()
    sem = asyncio.Semaphore(4)

    async def one(t):
        async with sem:
            return await ex.explain(t)

    results = await asyncio.gather(*(one(t) for t in missing))
    ex.save()
    ok = sum(r is not None for r in results)
    print(f"explicate {ok} din {len(missing)}; statistici {ex.stats}")
    for t, r in list(zip(missing, results))[:3]:
        print(f"\n  decizie: {t}\n  explicație: {r}")
    subprocess.run([sys.executable, "scripts/export_scenario.py"], check=True)


if __name__ == "__main__":
    asyncio.run(main())
