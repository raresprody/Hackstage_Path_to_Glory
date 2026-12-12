"""Simulatorul de mulțime (T03).

Câteva mii de participanți virtuali, fiecare cu o zonă, o sete și, uneori, un loc la coadă.
Un pas = un minut de festival. Totul e vectorizat cu numpy, ca o seară întreagă (480 de pași)
să ruleze în sub o secundă, inclusiv pentru rularea comparativă (T11).

Mecanisme:
- mișcare: la fiecare minut, o parte din oameni își aleg din nou zona, după atracția programului
  minus o penalizare de aglomerație;
- coadă: cine vrea să bea intră la coada barului din zona lui; barurile servesc un număr fix pe minut;
- abandon: la intrare, cu cât coada e mai lungă, cu atât mai mulți renunță din prima; cine e deja
  la coadă poate renunța după 12 minute. Fiecare abandon e o vânzare pierdută;
- răspuns la ofertă: oamenii din coada zonei `shown_at` văd oferta cu o probabilitate și o acceptă
  după câte minute câștigă (coada de aici minus drumul minus coada de acolo) și după recompensă.
  Parametrii de răspuns sunt „adevărul ascuns” pe care bandit-ul (T18) trebuie să-l învețe.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from .zones import BASE_ATTRACTION, INDEX, NIGHT_MINUTES, SETS, ZONES, walk_minutes

N_PEOPLE = 4400  # bilete vândute; câți vin efectiv variază de la o seară la alta

# răspunsul „adevărat” la fiecare recompensă (log-odds în plus); bandit-ul nu le vede
# În zona liberă nu e coadă, deci fast-track-ul valorează puțin; o răcoritoare gratuită trage cel mai tare.
REWARD_PULL = {"fasttrack": -0.2, "softdrink": 0.8, "credits": 0.3, "merch": 0.45, "discount": 0.6}


@dataclass
class ResponseModel:
    """Parametrii modelului de răspuns, afișați în command center ca să fie verificabili."""

    see_prob: float = 0.45  # cât din coadă vede oferta (ecranul de lângă coadă + aplicația)
    minutes_weight: float = 0.16  # log-odds pe minut câștigat
    bias: float = -1.6
    pessimistic: bool = False

    def accept_prob(self, gain_minutes: np.ndarray | float, reward: str) -> np.ndarray | float:
        pull = REWARD_PULL[reward] * (0.5 if self.pessimistic else 1.0)
        x = self.bias + self.minutes_weight * gain_minutes + pull
        if self.pessimistic:
            x = x - 1.0
        return 1.0 / (1.0 + np.exp(-x))


@dataclass
class ActiveOffer:
    offer_id: str
    shown_at: str
    redeem_at: str
    reward_type: str
    stock_left: int


@dataclass
class StepResult:
    claims: dict[str, int] = field(default_factory=dict)  # offer_id → câți au acceptat în pasul ăsta
    exposures: dict[str, int] = field(default_factory=dict)  # offer_id → câți au văzut oferta (până s-a terminat stocul)
    sponsor_arrivals: int = 0
    arrivals: np.ndarray | None = None  # oameni care au intrat în fiecare zonă în pasul ăsta
    flows: np.ndarray | None = None  # [de unde, unde] oameni mutați în pasul ăsta


class FestivalSim:
    def __init__(
        self, seed: int = 7, n_people: int = N_PEOPLE, response: ResponseModel | None = None, vary: bool = True
    ):
        self.vary = vary
        self.seed = seed
        self.n = n_people
        self.response = response or ResponseModel()
        self.reset()

    # ---------- stare ----------

    def reset(self) -> None:
        rng = self.rng = np.random.default_rng(self.seed)
        n, z = self.n, len(ZONES)
        self.minute = 0
        # Variația dintre seri, pe care programul nu o știe: câți vin, cât de devreme, cât de cald e,
        # cât de mult trage fiecare set. Prognoza (T12) o poate vedea doar din starea de acum.
        v = self.vary
        self.attendance = rng.uniform(0.75, 1.0) if v else 0.9
        self.arrival_shift = int(rng.integers(-20, 41)) if v else 0
        self.thirst = rng.uniform(0.8, 1.25) if v else 1.0
        self.set_mult = rng.uniform(0.6, 1.4, len(SETS)) if v else np.ones(len(SETS))
        self.arrive_at = rng.integers(0, 180, n) + self.arrival_shift  # sosesc în jur de 18:00-21:00
        self.arrive_at[rng.random(n) > self.attendance] = NIGHT_MINUTES + 1  # n-au mai venit
        self.leave_at = np.where(rng.random(n) < 0.35, rng.integers(390, 480, n), NIGHT_MINUTES + 1)
        self.zone = rng.choice(z, n, p=[0.45, 0.25, 0.1, 0.2])
        self.next_drink = self.arrive_at + rng.exponential(35 / self.thirst, n).astype(int)
        self.queue_zone = np.full(n, -1)  # -1 = nu stă la coadă
        self.queue_since = np.zeros(n, dtype=int)  # minutul de la care poate fi servit (include drumul)
        self.via_offer = np.zeros(n, dtype=bool)  # a venit la coada asta datorită unei oferte
        self.service_credit = np.zeros(z)
        # cumulative
        self.revenue = np.zeros(z)
        self.abandoned = np.zeros(z, dtype=int)
        self.lost_ron = np.zeros(z)
        self.served_total = np.zeros(z, dtype=int)
        self.saved_sales = 0  # vânzări făcute de oameni mutați de o ofertă
        self.saved_ron = 0.0
        self.sponsor_visits = 0
        self.claims_total = 0
        self.served_last = np.zeros(z)
        self.max_occupancy = np.zeros(z)
        self.quest_boost = np.zeros((z, z))  # [de unde, spre ce zonă]: atracția unui quest activ

    def attraction(self, zone: str, minute: int) -> float:
        """Atracția reală din seara asta (programul × cât de mult trage fiecare set azi)."""
        a = BASE_ATTRACTION[zone]
        for k, (z, start, end, boost, _) in enumerate(SETS):
            if z == zone and start <= minute < end:
                a += boost * self.set_mult[k]
        return a

    # ---------- citire ----------

    def present(self) -> np.ndarray:
        m = self.minute
        return (self.arrive_at <= m) & (self.leave_at > m)

    def people(self) -> np.ndarray:
        return np.bincount(self.zone[self.present()], minlength=len(ZONES))

    def queue_lengths(self) -> np.ndarray:
        q = self.queue_zone[(self.queue_zone >= 0) & (self.queue_since <= self.minute)]
        return np.bincount(q, minlength=len(ZONES))

    def queue_minutes(self) -> np.ndarray:
        rates = np.array([zd.service_per_min for zd in ZONES])
        return self.queue_lengths() / rates

    def occupancy(self) -> np.ndarray:
        caps = np.array([zd.capacity for zd in ZONES])
        return self.people() / caps

    # ---------- un minut ----------

    def step(self, offers: list[ActiveOffer] | None = None) -> StepResult:
        rng, m = self.rng, self.minute
        res = StepResult()
        here = self.present()
        caps = np.array([zd.capacity for zd in ZONES])
        rates = np.array([zd.service_per_min for zd in ZONES])
        prices = np.array([zd.price_ron for zd in ZONES])

        # cine a plecat acasă iese și din coadă
        gone = ~here & (self.queue_zone >= 0)
        self.queue_zone[gone] = -1

        # 1. mișcare: cine nu stă la coadă își poate schimba zona
        occ = np.bincount(self.zone[here], minlength=len(ZONES)) / caps
        util = np.array([self.attraction(zd.id, m) for zd in ZONES]) - 1.6 * np.clip(occ - 0.7, 0, None) ** 2 * 4
        movers = np.flatnonzero(here & (self.queue_zone < 0) & (rng.random(self.n) < 0.07))
        from_zone = self.zone[movers]
        new_zone = np.empty(movers.size, dtype=int)
        for zf in range(len(ZONES)):
            sel = from_zone == zf
            if not sel.any():
                continue
            # clipurile de pe ecranele din zona zf trag spre zona quest-ului doar pe cei de aici
            probs = np.exp(1.6 * (util + self.quest_boost[zf]))
            probs /= probs.sum()
            new_zone[sel] = rng.choice(len(ZONES), sel.sum(), p=probs)
        sponsor = INDEX["sponsor_arena"]
        res.sponsor_arrivals += int(((new_zone == sponsor) & (from_zone != sponsor)).sum())
        moved = new_zone != from_zone
        res.arrivals = np.bincount(new_zone[moved], minlength=len(ZONES))
        res.flows = np.zeros((len(ZONES), len(ZONES)), dtype=int)
        np.add.at(res.flows, (from_zone[moved], new_zone[moved]), 1)
        self.zone[movers] = new_zone

        # 2. sete: cine vrea să bea intră la coadă sau renunță din prima
        qmin = self.queue_minutes()
        thirsty = here & (self.queue_zone < 0) & (self.next_drink <= m)
        idx = np.flatnonzero(thirsty)
        waits = qmin[self.zone[idx]]
        balk = rng.random(idx.size) < np.clip((waits - 8) / 35, 0, 0.85)

        # 3. oferta: cei care stau sau vor să stea la coada din shown_at o pot vedea
        for off in offers or []:
            if off.stock_left <= 0:
                continue
            s, t = INDEX[off.shown_at], INDEX[off.redeem_at]
            walk = walk_minutes(off.shown_at, off.redeem_at)
            gain = qmin[s] - walk - qmin[t]
            p_acc = float(self.response.accept_prob(gain, off.reward_type))
            in_queue = np.flatnonzero((self.queue_zone == s) & (self.queue_since <= m) & ~self.via_offer)
            joining = idx[(self.zone[idx] == s)]
            cand = np.concatenate([in_queue, joining])
            see = self.response.see_prob * (0.5 if self.response.pessimistic else 1.0)
            seen = cand[rng.random(cand.size) < see * 0.25]  # ~un sfert din audiență pe minut
            says_yes = rng.random(seen.size) < p_acc
            # se observă doar răspunsurile date până s-a terminat stocul
            cut = np.searchsorted(np.cumsum(says_yes), off.stock_left, side="left") + 1
            observed = min(int(cut), seen.size)
            acc = seen[:observed][says_yes[:observed]]
            res.exposures[off.offer_id] = res.exposures.get(off.offer_id, 0) + observed
            if acc.size:
                self.zone[acc] = t
                self.queue_zone[acc] = t
                self.queue_since[acc] = m + walk
                self.via_offer[acc] = True
                self.next_drink[acc] = NIGHT_MINUTES + 10  # au intrat deja la coadă
                off.stock_left -= acc.size
                res.claims[off.offer_id] = int(acc.size)
                self.claims_total += int(acc.size)
                if t == sponsor:
                    res.sponsor_arrivals += int(acc.size)
                # cei acceptați din „joining” nu mai renunță
                balk &= ~np.isin(idx, acc)
                idx_mask = ~np.isin(idx, acc)
                idx, waits, balk = idx[idx_mask], waits[idx_mask], balk[idx_mask]

        lost = idx[balk]
        np.add.at(self.abandoned, self.zone[lost], 1)
        np.add.at(self.lost_ron, self.zone[lost], prices[self.zone[lost]])
        self.next_drink[lost] = m + rng.exponential(30, lost.size).astype(int) + 10
        join = idx[~balk]
        self.queue_zone[join] = self.zone[join]
        self.queue_since[join] = m
        self.via_offer[join] = False

        # 4. abandon din coadă după 12 minute
        waiting = np.flatnonzero((self.queue_zone >= 0) & (self.queue_since <= m))
        waited = m - self.queue_since[waiting]
        quit_ = waiting[(rng.random(waiting.size) < np.clip((waited - 12) / 120, 0, 0.08)) & ~self.via_offer[waiting]]
        np.add.at(self.abandoned, self.queue_zone[quit_], 1)
        np.add.at(self.lost_ron, self.queue_zone[quit_], prices[self.queue_zone[quit_]])
        self.next_drink[quit_] = m + rng.exponential(40, quit_.size).astype(int) + 15
        self.queue_zone[quit_] = -1

        # 5. servire: fiecare bar servește în ordinea venirii
        self.service_credit += rates
        self.served_last[:] = 0
        for zi in range(len(ZONES)):
            ready = np.flatnonzero((self.queue_zone == zi) & (self.queue_since <= m))
            k = int(min(self.service_credit[zi], ready.size))
            self.service_credit[zi] -= k
            self.service_credit[zi] = min(self.service_credit[zi], rates[zi])
            if k == 0:
                continue
            served = ready[np.argsort(self.queue_since[ready], kind="stable")[:k]]
            self.revenue[zi] += k * prices[zi]
            self.served_total[zi] += k
            self.served_last[zi] = k
            from_offer = self.via_offer[served]
            self.saved_sales += int(from_offer.sum())
            self.saved_ron += float(from_offer.sum() * prices[zi])
            self.queue_zone[served] = -1
            self.via_offer[served] = False
            self.next_drink[served] = m + rng.exponential(55 / self.thirst, k).astype(int) + 15

        self.sponsor_visits += res.sponsor_arrivals
        self.max_occupancy = np.maximum(self.max_occupancy, self.occupancy())
        self.minute = (m + 1) if m + 1 < NIGHT_MINUTES else NIGHT_MINUTES - 1
        return res

    def set_occupancy(self, zone: str, occupancy: float) -> None:
        """Mută oameni (care nu stau la coadă) în zonă sau din ea, până la ocuparea cerută."""
        zi = INDEX[zone]
        here = self.present() & (self.queue_zone < 0)
        want = int(ZONES[zi].capacity * occupancy)
        inside = np.flatnonzero(here & (self.zone == zi))
        if want < inside.size:
            out = self.rng.choice(inside, inside.size - want, replace=False)
            others = [i for i in range(len(ZONES)) if i != zi]
            self.zone[out] = self.rng.choice(others, out.size)
        elif want > inside.size:
            outside = np.flatnonzero(here & (self.zone != zi))
            k = min(want - inside.size, outside.size)
            self.zone[self.rng.choice(outside, k, replace=False)] = zi

    def run_until(self, minute: int, offers_fn=None) -> None:
        while self.minute < min(minute, NIGHT_MINUTES - 1):
            self.step(offers_fn(self) if offers_fn else None)
