"""Motorul de oferte (T04): reguli, stoc, semnare, revendicări și validări.

O ofertă pleacă dintr-o zonă cu coadă (`shown_at`, unde e ecranul) spre o zonă liberă
(`redeem_at`, singura unde se folosește). Regula, pe scurt:
- sursa: coadă de cel puțin SOURCE_QUEUE_MIN minute și nicio ofertă activă afișată acolo;
- ținta: sub TARGET_MAX_OCC din capacitate, iar omul câștigă cel puțin MIN_GAIN minute
  (coada de aici − drumul − coada de acolo);
- stocul: cel mult locurile libere din țintă până la FILL_TO din capacitate, minus ce au promis
  deja alte oferte active spre aceeași zonă, și cel mult cât stă la coadă la sursă.
Recompensa o alege bandit-ul (T18, `bandit.py`), care învață din cine acceptă și ține costul sub marjă.
Titlurile sunt șabloane fixe (D12); textul din jurnal e tot din șablon până la T19.
"""

from __future__ import annotations

import os
import secrets
import string
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Callable

import numpy as np

from .bandit import RewardBandit
from .forecast import Forecaster, History
from .models import BanditArm, DecisionEntry, ZoneForecast, Kpi, Offer, State, ValidationResult, WalletItem, Zone
from .quests import QuestBook
from .signing import Signer, parse_voucher, verify
from .sim import ActiveOffer, FestivalSim
from .zones import INDEX, JUMPS, NIGHT_MINUTES, ZONES, sim_clock, walk_minutes, walk_table

SOURCE_QUEUE_MIN = 10
TARGET_MAX_OCC = 0.65
MIN_GAIN = 5
FILL_TO = 0.9
MIN_STOCK = 20
AUTO_MAX_STOCK = 150
OFFER_SIM_MINUTES = 15  # cât timp se poate revendica, în minute de festival
ROTATE_SECONDS = 30  # D4
VOUCHER_TTL_SECONDS = 20 * 60  # cât timp e valabil voucherul după ce oferta s-a încheiat
CLOCK_SKEW = 60  # D4

TITLES = {
    "fasttrack": "Fast-track la bar",
    "softdrink": "Răcoritoare din partea casei",
    "credits": "Credite Nibiru x2",
    "merch": "-30% la merch",
    "discount": "-20% la bar",
}

NAME = {z.id: z.name for z in ZONES}
_ALPHABET = string.ascii_lowercase + string.digits


class OfferError(Exception):
    """Cerere de ofertă care nu se poate onora; mesajul e pentru operator."""


def choose_reward(target_kind: str, gain_minutes: float) -> str:
    """Regula de dinainte de bandit, păstrată ca termen de comparație (policy="rule")."""
    if target_kind == "activation":
        return "merch"
    if target_kind == "bar":
        return "softdrink"
    return "fasttrack" if gain_minutes >= 12 else "credits"


@dataclass
class OfferRecord:
    offer_id: str
    shown_at: str
    redeem_at: str
    reward_type: str
    stock_total: int
    created_minute: int
    created_ts: int
    auto: bool
    code: str
    claim_until: int = 0
    expires_at: int = 0
    payload: str = ""
    active: bool = True
    claimed: int = 0
    redeemed: int = 0
    devices: set[str] = field(default_factory=set)
    sim: ActiveOffer | None = None

    @property
    def stock(self) -> int:
        return max(0, self.sim.stock_left) if self.sim else 0

    def to_model(self) -> Offer:
        return Offer(
            offer_id=self.offer_id,
            shown_at=self.shown_at,
            redeem_at=self.redeem_at,
            reward_type=self.reward_type,
            title=TITLES[self.reward_type],
            walk_minutes=walk_minutes(self.shown_at, self.redeem_at),
            stock=self.stock,
            stock_total=self.stock_total,
            claimed=self.claimed,
            claim_until=self.claim_until,
            expires_at=self.expires_at,
            code=self.code,
            payload=self.payload,
            auto=self.auto,
        )


class Engine:
    def __init__(
        self,
        sim: FestivalSim,
        signer: Signer,
        clock: Callable[[], float] = time.time,
        speed: float = 10.0,
        bandit: RewardBandit | None = None,
    ):
        self.sim = sim
        self.signer = signer
        self.clock = clock
        self.speed = speed
        self.autopilot = True
        self.bandit = bandit or RewardBandit()
        self.running = True
        self.offers: dict[str, OfferRecord] = {}
        self.decisions: deque[DecisionEntry] = deque(maxlen=200)
        self.used: dict[tuple[str, str], str] = {}  # (offer_id, device_id) → scanner_id
        self.outbox: list[tuple[str, dict]] = []
        self._decision_id = 0
        self._codes = 0
        self.redeemed_total = 0
        self.quests = QuestBook(self)
        self.quests_on = True
        self.explainer = None  # T19, pornit de API
        self.history = History()
        self.forecaster = Forecaster.load()
        # Testat pe 10 seri: ofertele declanșate de prognoză salvează mai puțin decât cele reactive
        # (docs/results/t12-forecast.json), așa că prognoza doar avertizează în command center.
        self.use_forecast = False
        self._warned: dict[str, int] = {}
        self.forecast_now: dict[str, dict[str, float]] = {}

    # ---------- utilitare ----------

    def now(self) -> int:
        return int(self.clock())

    def emit(self, type_: str, data: dict) -> None:
        self.outbox.append((type_, data))

    def drain(self) -> list[tuple[str, dict]]:
        out, self.outbox = self.outbox, []
        return out

    def log(self, source: str, text: str, frm: str | None = None, to: str | None = None, offer_id: str | None = None):
        self._decision_id += 1
        entry = DecisionEntry(
            id=self._decision_id,
            ts=self.now(),
            sim_time=sim_clock(self.sim.minute),
            source=source,
            from_zone=frm,
            to=to,
            offer_id=offer_id,
            text=text,
        )
        if self.explainer is not None:
            self.explainer.submit(entry)  # din cache pe loc, altfel în fundal
        self.decisions.appendleft(entry)
        self.emit("decision", entry.model_dump(by_alias=True))
        return entry

    def active_offers(self) -> list[OfferRecord]:
        return [o for o in self.offers.values() if o.active]

    def promised(self, zone: str) -> int:
        return sum(o.stock for o in self.active_offers() if o.redeem_at == zone)

    def free_spots(self, zone: str) -> int:
        i = INDEX[zone]
        return int(ZONES[i].capacity * FILL_TO - self.sim.people()[i]) - self.promised(zone)

    def real_seconds(self, sim_minutes: float) -> int:
        return int(sim_minutes * 60 / self.speed) if self.speed > 0 else 3600

    # ---------- ciclul ----------

    def tick(self) -> None:
        """Un minut de festival: simulare, revendicări simulate, expirări, autopilot."""
        live = self.active_offers()
        res = self.sim.step([o.sim for o in live if o.sim])
        self.history.push(self.sim.occupancy(), self.sim.queue_minutes(), self.sim.queue_lengths())
        if self.forecaster is not None:
            self.forecast_now = self.forecaster.predict(self.sim.minute, self.history)
            self._early_warnings()
        for o in live:
            accepted = res.claims.get(o.offer_id, 0)
            o.claimed += accepted
            self.bandit.update(o.reward_type, res.exposures.get(o.offer_id, 0), accepted)
            if o.stock <= 0:
                self.expire(o, "stocul s-a terminat")
            elif self.sim.minute - o.created_minute >= OFFER_SIM_MINUTES:
                self.expire(o, "timpul ofertei a trecut")
        self.quests.tick(res.flows)
        if self.autopilot:
            made = self.plan()
            if self.quests_on:
                self.quests.plan(made)
        self.emit("state", self.state().model_dump(by_alias=True))

    def rotate(self) -> None:
        """Re-semnează QR-ul ofertelor active la fiecare ROTATE_SECONDS (D4)."""
        now = self.now()
        for o in self.active_offers():
            if now >= o.claim_until - 1:
                self.sign(o, now)
                self.emit("offer.rotated", o.to_model().model_dump())

    def sign(self, o: OfferRecord, now: int) -> None:
        o.claim_until = now + ROTATE_SECONDS
        end = o.created_ts + self.real_seconds(OFFER_SIM_MINUTES)
        o.expires_at = max(o.expires_at, end + VOUCHER_TTL_SECONDS)
        o.payload = self.signer.sign_offer(
            o.offer_id, o.shown_at, o.redeem_at, o.reward_type, o.claim_until, o.expires_at, o.stock_total
        )

    # ---------- decizia ----------

    def _early_warnings(self) -> None:
        """Avertizare în jurnal când prognoza vede o coadă care încă nu există (o dată la 20 de minute pe zonă)."""
        qmin = self.sim.queue_minutes()
        for i, zd in enumerate(ZONES):
            q15 = self.forecast_now.get(zd.id, {}).get("queue_15", 0.0)
            if q15 >= SOURCE_QUEUE_MIN and qmin[i] < SOURCE_QUEUE_MIN * 0.6:
                if self.sim.minute - self._warned.get(zd.id, -999) >= 20:
                    self._warned[zd.id] = self.sim.minute
                    self.log(
                        "engine",
                        f"Prognoză: la {zd.name} coada e acum de {qmin[i]:.0f} min, dar peste 15 min va fi de "
                        f"aproximativ {q15:.0f} min. Pregătiți barul; oferta pleacă atunci când coada apare.",
                        frm=zd.id,
                    )

    def plan(self) -> list[OfferRecord]:
        qmin = self.sim.queue_minutes()
        qlen = self.sim.queue_lengths()
        occ = self.sim.occupancy()
        # Cu prognoza (T12): ne uităm și la ce va fi peste 15 minute, ca oferta să plece înainte de coadă
        # și să nu trimitem oameni într-o zonă care se umple între timp.
        f = self.forecast_now if self.use_forecast else {}
        q15 = np.array([f.get(z.id, {}).get("queue_15", 0.0) for z in ZONES])
        o15 = np.array([f.get(z.id, {}).get("occ_15", 0.0) for z in ZONES])
        q_eff, occ_eff = np.maximum(qmin, q15), np.maximum(occ, o15)
        busy_screens = {o.shown_at for o in self.active_offers()}
        made = []
        for s in np.argsort(-q_eff):
            src = ZONES[s].id
            if q_eff[s] < SOURCE_QUEUE_MIN or src in busy_screens:
                continue
            best = None
            for t, zd in enumerate(ZONES):
                if t == s or occ_eff[t] >= TARGET_MAX_OCC:
                    continue
                walk = walk_minutes(src, zd.id)
                gain = q_eff[s] - walk - q_eff[t]
                free = self.free_spots(zd.id)
                if gain < MIN_GAIN or free < MIN_STOCK:
                    continue
                if best is None or (gain, free) > (best[1], best[2]):
                    best = (zd.id, gain, free, walk)
            if best is None:
                continue
            tgt, gain, free, walk = best
            stock = int(min(free, max(qlen[s], MIN_STOCK), AUTO_MAX_STOCK))
            basket = ZONES[INDEX[tgt]].price_ron
            if self.bandit.policy == "rule":
                reward, why = choose_reward(ZONES[INDEX[tgt]].kind, gain), ""
            else:
                reward, _ = self.bandit.choose(basket)
                arm = self.bandit.arms[reward]
                why = (
                    f" Recompensa: acceptare estimată {arm.mean:.0%} din {arm.shown} oameni care au văzut-o până acum."
                    if arm.shown
                    else " Recompensa: încă fără date, o testăm."
                )
            o = self.create(src, tgt, reward, stock, auto=True)
            self.log(
                "engine",
                (
                    f"{NAME[src]}: coadă de {qmin[s]:.0f} min acum, prognoza dă {q15[s]:.0f} min peste 15 min. "
                    if qmin[s] < SOURCE_QUEUE_MIN
                    else f"{NAME[src]}: coadă de {qmin[s]:.0f} min. "
                )
                + f"{NAME[tgt]} e la {occ[INDEX[tgt]]:.0%}, "
                f"cu {free} locuri libere și {walk} min de mers. Pe ecranele din {NAME[src]}: "
                f"„{TITLES[reward]}”, {stock} bucăți, valabil doar la {NAME[tgt]}. "
                f"Fiecare om câștigă cam {gain:.0f} min.{why}",
                frm=src,
                to=tgt,
                offer_id=o.offer_id,
            )
            busy_screens.add(src)
            made.append(o)
        return made

    def create(self, shown_at: str, redeem_at: str, reward_type: str, stock: int, auto: bool) -> OfferRecord:
        if shown_at == redeem_at:
            raise OfferError("Zona în care se afișează oferta trebuie să fie alta decât cea în care se folosește.")
        free = self.free_spots(redeem_at)
        if free <= 0:
            raise OfferError(f"{NAME[redeem_at]} nu mai are locuri libere.")
        stock = min(stock, free)
        offer_id = "".join(secrets.choice(_ALPHABET) for _ in range(8))
        self._codes += 1
        now = self.now()
        o = OfferRecord(
            offer_id=offer_id,
            shown_at=shown_at,
            redeem_at=redeem_at,
            reward_type=reward_type,
            stock_total=stock,
            created_minute=self.sim.minute,
            created_ts=now,
            auto=auto,
            code=f"PLS-{offer_id[:4].upper()}-{self._codes:02d}",
        )
        o.sim = ActiveOffer(offer_id, shown_at, redeem_at, reward_type, stock)
        self.sign(o, now)
        self.offers[offer_id] = o
        self.emit("offer.created", o.to_model().model_dump())
        return o

    def manual(self, redeem_at: str, reward_type: str, limit: int, shown_at: str | None = None) -> OfferRecord:
        qmin = self.sim.queue_minutes()
        if shown_at is None:
            busy = {o.shown_at for o in self.active_offers()}
            order = [ZONES[i].id for i in np.argsort(-qmin) if ZONES[i].id != redeem_at]
            shown_at = next((z for z in order if z not in busy), order[0])
        o = self.create(shown_at, redeem_at, reward_type, limit, auto=False)
        self.log(
            "operator",
            f"Ofertă lansată manual: „{TITLES[reward_type]}”, {o.stock_total} bucăți, "
            f"afișată la {NAME[shown_at]} (coadă de {qmin[INDEX[shown_at]]:.0f} min), valabilă la {NAME[redeem_at]}.",
            frm=shown_at,
            to=redeem_at,
            offer_id=o.offer_id,
        )
        return o

    def expire(self, o: OfferRecord, reason: str) -> None:
        if not o.active:
            return
        o.active = False
        if o.sim:
            o.sim.stock_left = 0
        self.emit("offer.expired", {"offer_id": o.offer_id, "reason": reason, "claimed": o.claimed})

    def stop(self, offer_id: str) -> OfferRecord:
        o = self.offers.get(offer_id)
        if o is None:
            raise KeyError(offer_id)
        if o.active:
            self.expire(o, "oprită de operator")
            self.log("operator", f"Oferta {o.code} a fost oprită.", frm=o.shown_at, to=o.redeem_at, offer_id=offer_id)
        return o

    # ---------- telefoane și scanere ----------

    def claim(self, offer_id: str, device_id: str) -> tuple[OfferRecord, str]:
        """Un telefon revendică oferta. Idempotent pe device: a doua oară primește același voucher."""
        o = self.offers.get(offer_id)
        if o is None:
            raise KeyError(offer_id)
        if device_id not in o.devices:
            if not o.active or o.stock <= 0:
                raise OfferError("Oferta s-a încheiat.")
            o.devices.add(device_id)
            o.sim.stock_left -= 1
            o.claimed += 1
            if o.stock <= 0:
                self.expire(o, "stocul s-a terminat")
        return o, f"V1.{device_id}.{o.payload}"

    def validate(self, voucher: str, scanner_id: str, zone: str, scanned_at: int) -> ValidationResult:
        def result(outcome: str, detail: str, offer_id=None, device_id=None):
            r = ValidationResult(
                offer_id=offer_id, device_id=device_id, scanner_id=scanner_id, outcome=outcome, detail=detail
            )
            self.emit("validation", r.model_dump() | {"zone": zone})
            return r

        parsed = parse_voucher(voucher)
        if parsed is None:
            return result("bad_signature", "Codul nu e un voucher Pulse.")
        device_id, payload = parsed
        fields = verify(payload, self.signer.public_key)
        if fields is None:
            return result("bad_signature", "Semnătura nu se verifică.", device_id=device_id)
        oid = fields["offer_id"]
        if fields["redeem_at"] != zone:
            return result("wrong_zone", f"Se folosește doar la {NAME.get(fields['redeem_at'], '?')}.", oid, device_id)
        if scanned_at > fields["expires_at"] + CLOCK_SKEW:
            return result("expired", "Voucherul a expirat.", oid, device_id)
        key = (oid, device_id)
        if key in self.quests.revoked:
            return result("revoked", "Premiul a fost anulat de anti-fraudă.", oid, device_id)
        if key in self.used:
            if self.used[key] == scanner_id:
                return result("used", "Voucherul a fost folosit deja.", oid, device_id)
            return result("duplicate", f"Folosit deja pe alt scanner ({self.used[key]}).", oid, device_id)
        # stocul e semnat în ofertă: un QR copiat pe multe telefoane nu trece de el la bar
        cap = fields["stock"]
        if cap > 0 and sum(1 for (o, _) in self.used if o == oid) >= cap:
            return result("sold_out", "Stocul ofertei s-a terminat.", oid, device_id)
        self.used[key] = scanner_id
        self.redeemed_total += 1
        if oid in self.offers:
            self.offers[oid].redeemed += 1
        return result("valid", "Valid.", oid, device_id)

    # ---------- comenzi de simulare ----------

    def reset(self) -> None:
        # Seara se reia identic (aceleași decizii, deci aceleași explicații din cache pentru demo).
        # Cu PULSE_KEEP_LEARNING=1, bandit-ul păstrează ce a învățat de la o seară la alta.
        if os.environ.get("PULSE_KEEP_LEARNING") != "1":
            self.bandit = RewardBandit(policy=self.bandit.policy)
        self.sim.reset()
        self.offers.clear()
        self.decisions.clear()
        self.used.clear()
        self.redeemed_total = 0
        self.quests.reset()
        self.history.clear()
        self.forecast_now = {}
        self._warned = {}
        self.outbox.clear()
        self.emit("sim.reset", {"sim_time": sim_clock(0)})
        self.log("system", "Simularea a pornit de la 18:00.")

    def jump(self, to: str | int) -> None:
        """Derulează repede, cu motorul pornit, până la minutul cerut (în minute de la 18:00)."""
        target = JUMPS[to] if isinstance(to, str) else int(to)
        target = max(0, min(target, NIGHT_MINUTES - 1))
        if target < self.sim.minute:
            self.reset()
        while self.sim.minute < target:
            self.tick()
            for o in self.active_offers():  # în derulare, ofertele vechi nu trebuie să rămână vii în timp real
                if self.sim.minute - o.created_minute >= OFFER_SIM_MINUTES:
                    self.expire(o, "timpul ofertei a trecut")
        self.outbox = [m for m in self.outbox if m[0] in ("sim.reset",)]
        for o in self.active_offers():
            o.created_ts = self.now()
            o.expires_at = 0
            self.sign(o, self.now())
            self.emit("offer.created", o.to_model().model_dump())
        for q in self.quests.active():
            left = q.minutes - (self.sim.minute - q.starts_minute)
            q.starts_at = self.now()
            q.ends_at = self.now() + self.real_seconds(left)
            self.emit("quest.created", q.to_model(self.quests.clip_list()).model_dump())
        self.log("system", f"Simularea a sărit la {sim_clock(self.sim.minute)}.")
        self.emit("state", self.state().model_dump(by_alias=True))

    def override(self, zone: str, occupancy: float) -> None:
        self.sim.set_occupancy(zone, occupancy)
        self.log("operator", f"{NAME[zone]} setată manual la {occupancy:.0%}.", frm=zone)
        self.emit("state", self.state().model_dump(by_alias=True))

    # ---------- citire ----------

    def zones(self) -> list[Zone]:
        sim = self.sim
        people, occ, qmin, qlen = sim.people(), sim.occupancy(), sim.queue_minutes(), sim.queue_lengths()
        out = []
        for i, zd in enumerate(ZONES):
            level = "crowd" if occ[i] >= 0.85 or qmin[i] >= SOURCE_QUEUE_MIN else "free" if occ[i] < TARGET_MAX_OCC and qmin[i] < 3 else "normal"
            out.append(
                Zone(
                    id=zd.id,
                    name=zd.name,
                    kind=zd.kind,
                    capacity=zd.capacity,
                    occupancy=round(float(occ[i]), 3),
                    people=int(people[i]),
                    queue_minutes=int(round(qmin[i])),
                    queue_length=int(qlen[i]),
                    level=level,
                    served_per_min=float(sim.served_last[i]),
                    revenue_ron=int(sim.revenue[i]),
                    abandoned=int(sim.abandoned[i]),
                )
            )
        return out

    def kpis(self) -> list[Kpi]:
        sim = self.sim
        qt = self.quests.totals()
        return [
            Kpi(id="saved_sales", label="Vânzări salvate din cozi", value=round(sim.saved_ron), unit="RON"),
            Kpi(id="queue_mainstage", label="Coada la Nibiru Arena", value=round(float(sim.queue_minutes()[INDEX["mainstage"]]), 1), unit="min"),
            Kpi(id="sponsor_visits", label="Vizite în Pavilionul partenerilor", value=sim.sponsor_visits, unit="oameni"),
            Kpi(id="abandoned", label="Au renunțat la coadă", value=int(sim.abandoned.sum()), unit="oameni"),
            Kpi(id="claims", label="Oferte revendicate", value=sim.claims_total + sum(len(o.devices) for o in self.offers.values()), unit="vouchere"),
            Kpi(id="quest_visits", label="Oameni aduși de quest-uri în zonele goale", value=qt["visits"], unit="oameni"),
            Kpi(id="ugc_clips", label="Clipuri aprobate", value=qt["clips"], unit="clipuri"),
            Kpi(id="ugc_views", label="Vizualizări (simulate)", value=qt["views"], unit="vizualizări"),
            Kpi(id="ugc_cpm", label="Cost la 1.000 de vizualizări", value=qt["cpm"], unit="RON"),
        ] + self._forecast_kpi()

    def _forecast_kpi(self) -> list[Kpi]:
        if self.forecaster is None:
            return []
        m = self.forecaster.metrics["queue_15"]
        return [
            Kpi(
                id="forecast_error",
                label=f"Eroarea prognozei cozii la 15 min (doar programul: {m['mae_schedule']} min)",
                value=m["mae_model"],
                unit="min",
            )
        ]

    def state(self) -> State:
        return State(
            now=self.now(),
            sim_time=sim_clock(self.sim.minute),
            sim_minute=self.sim.minute,
            speed=self.speed,
            running=self.running,
            zones=self.zones(),
            offers=[o.to_model() for o in self.active_offers()],
            kpis=self.kpis(),
            walk_minutes=walk_table(),
            bandit=[BanditArm(**a) for a in self.bandit.snapshot()],
            quests=self.quests.quest_models(),
            forecast=[
                ZoneForecast(
                    zone=z,
                    queue_15=round(v["queue_15"], 1),
                    queue_30=round(v["queue_30"], 1),
                    occupancy_15=round(v["occ_15"], 3),
                    occupancy_30=round(v["occ_30"], 3),
                )
                for z, v in self.forecast_now.items()
            ],
        )

    def wallet(self, device_id: str) -> list[WalletItem]:
        """Voucherele unui telefon: oferte revendicate și premii din quest-uri."""
        items = []
        for o in self.offers.values():
            if device_id in o.devices:
                items.append(
                    WalletItem(
                        source="offer",
                        id=o.offer_id,
                        title=TITLES[o.reward_type],
                        redeem_at=o.redeem_at,
                        voucher=f"V1.{device_id}.{o.payload}",
                        status="redeemed" if (o.offer_id, device_id) in self.used else "ready",
                    )
                )
        for item in self.quests.wallet_for(device_id):
            if item.status == "ready" and (item.id, device_id) in self.used:
                item = item.model_copy(update={"status": "redeemed"})
            items.append(item)
        return items
