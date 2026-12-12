"""Bandit-ul de recompense (T18): Thompson sampling cu limită de marjă.

Fiecare recompensă e un „braț” cu o distribuție Beta peste probabilitatea ca un om din coadă
care vede oferta să o accepte. La fiecare ofertă nouă:
1. scoatem din calcul recompensele al căror cost trece de MAX_COST_SHARE din coșul mediu al zonei
   unde se folosește (limita de marjă);
2. tragem câte o probabilitate din fiecare Beta și o înmulțim cu marja rămasă
   (coșul mediu − costul recompensei);
3. alegem brațul cu valoarea cea mai mare.
După fiecare minut, motorul îi spune câți au văzut oferta și câți au acceptat-o, iar Beta se
actualizează. Bandit-ul nu vede niciodată parametrii ascunși din simulator (REWARD_PULL).

Doar recompense non-alcoolice. Costurile sunt estimări fictive, în RON pe voucher folosit.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

REWARDS = ("fasttrack", "softdrink", "credits", "merch", "discount")

COST_RON = {
    "fasttrack": 2.0,  # cost operațional: un om de la bar ține banda rapidă
    "softdrink": 6.0,
    "credits": 9.0,
    "merch": 12.0,
    "discount": 7.0,
}
MAX_COST_SHARE = 0.4  # recompensa nu poate costa mai mult de 40% din coșul mediu
PRIOR = (1.0, 4.0)  # înainte de date: ~20% acceptă, cu multă incertitudine


@dataclass
class Arm:
    reward_type: str
    alpha: float
    beta: float
    shown: int = 0  # oameni care au văzut oferta
    accepted: int = 0
    offers: int = 0  # câte oferte au folosit brațul

    @property
    def mean(self) -> float:
        return self.alpha / (self.alpha + self.beta)

    def interval(self, q: float = 0.9) -> tuple[float, float]:
        """Interval aproximativ, pentru afișare în command center."""
        a, b = self.alpha, self.beta
        var = a * b / ((a + b) ** 2 * (a + b + 1))
        z = 1.645 if q == 0.9 else 1.96
        return max(0.0, self.mean - z * var**0.5), min(1.0, self.mean + z * var**0.5)


class RewardBandit:
    def __init__(self, seed: int = 11, policy: str = "thompson"):
        """policy: thompson (implicit), rule (regula veche), random sau fixed:<reward>, pentru rularea comparativă."""
        self.rng = np.random.default_rng(seed)
        self.policy = policy
        self.arms = {r: Arm(r, *PRIOR) for r in REWARDS}

    def allowed(self, basket_ron: float) -> list[str]:
        return [r for r in REWARDS if COST_RON[r] <= MAX_COST_SHARE * basket_ron]

    def choose(self, basket_ron: float) -> tuple[str, dict[str, float]]:
        """Întoarce recompensa și valorile trase (pentru jurnalul de decizii)."""
        allowed = self.allowed(basket_ron)
        if not allowed:
            raise ValueError("nicio recompensă nu încape în marjă")
        if self.policy == "random":
            pick = str(self.rng.choice(allowed))
            return pick, {}
        if self.policy.startswith("fixed:"):
            return self.policy.split(":", 1)[1], {}
        scores = {}
        for r in allowed:
            arm = self.arms[r]
            p = self.rng.beta(arm.alpha, arm.beta)
            scores[r] = p * (basket_ron - COST_RON[r])
        pick = max(scores, key=scores.get)
        self.arms[pick].offers += 1
        return pick, scores

    def update(self, reward_type: str, shown: int, accepted: int) -> None:
        if shown <= 0:
            return
        arm = self.arms[reward_type]
        arm.alpha += accepted
        arm.beta += shown - accepted
        arm.shown += shown
        arm.accepted += accepted

    def best(self, basket_ron: float = 34.0) -> str:
        allowed = self.allowed(basket_ron)
        return max(allowed, key=lambda r: self.arms[r].mean * (basket_ron - COST_RON[r]))

    def snapshot(self, basket_ron: float = 34.0) -> list[dict]:
        allowed = set(self.allowed(basket_ron))
        out = []
        for r in REWARDS:
            a = self.arms[r]
            lo, hi = a.interval()
            out.append(
                {
                    "reward_type": r,
                    "accept_rate": round(a.mean, 4),
                    "low": round(lo, 4),
                    "high": round(hi, 4),
                    "shown": a.shown,
                    "accepted": a.accepted,
                    "offers": a.offers,
                    "cost_ron": COST_RON[r],
                    "value_ron": round(a.mean * (basket_ron - COST_RON[r]), 2),
                    "within_margin": r in allowed,
                }
            )
        return out
