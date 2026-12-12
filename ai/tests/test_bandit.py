import numpy as np

from pulse.bandit import COST_RON, MAX_COST_SHARE, RewardBandit
from pulse.engine import Engine
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import NIGHT_MINUTES


def test_margin_limit_excludes_expensive_rewards():
    b = RewardBandit()
    allowed = b.allowed(28)  # coșul de la Sponsor Arena
    assert "merch" not in allowed  # 12 RON > 40% din 28
    assert all(COST_RON[r] <= MAX_COST_SHARE * 28 for r in allowed)
    for _ in range(200):
        assert b.choose(28)[0] in allowed


def test_update_is_beta_bernoulli():
    b = RewardBandit()
    a0, b0 = b.arms["softdrink"].alpha, b.arms["softdrink"].beta
    b.update("softdrink", shown=10, accepted=3)
    assert b.arms["softdrink"].alpha == a0 + 3 and b.arms["softdrink"].beta == b0 + 7
    b.update("softdrink", shown=0, accepted=0)
    assert b.arms["softdrink"].shown == 10


def test_converges_on_synthetic_arms():
    true = {"fasttrack": 0.2, "softdrink": 0.6, "credits": 0.3, "merch": 0.35, "discount": 0.45}
    rng = np.random.default_rng(0)
    b = RewardBandit(seed=1)
    picks = []
    for _ in range(400):
        r, _ = b.choose(34)
        picks.append(r)
        shown = 20
        b.update(r, shown, int(rng.binomial(shown, true[r])))
    assert b.best(34) == "softdrink"
    assert picks[-100:].count("softdrink") > 80


def test_engine_learns_and_exposes_bandit_in_state():
    e = Engine(FestivalSim(seed=3), Signer.from_seed("A" * 43), clock=lambda: 1797100000.0)
    while e.sim.minute < NIGHT_MINUTES - 1:
        e.tick()
        e.drain()
    arms = {a.reward_type: a for a in e.state().bandit}
    assert set(arms) == {"fasttrack", "softdrink", "credits", "merch", "discount"}
    assert sum(a.shown for a in arms.values()) > 1000
    # după o seară, cele două recompense bune (apropiate ca valoare) au luat locul celor slabe
    assert e.bandit.best() in ("softdrink", "discount")
    top = arms["softdrink"].shown + arms["discount"].shown
    assert top > 0.7 * sum(a.shown for a in arms.values())
    assert any("acceptare estimată" in d.text for d in e.decisions)
