import pytest

from pulse.engine import FILL_TO, Engine, OfferError
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import INDEX, NIGHT_MINUTES, ZONES

T0 = 1797100000


@pytest.fixture
def engine():
    clock = {"t": float(T0)}
    e = Engine(FestivalSim(seed=7), Signer.from_seed("A" * 43), clock=lambda: clock["t"])
    e.clock_state = clock
    e.reset()
    return e


def at_headliner(e):
    """Sare la headliner și întoarce prima ofertă creată după săritură, în minutul creării."""
    e.jump("headliner")
    known = set(e.offers)
    while True:
        e.tick()
        fresh = [o for oid, o in e.offers.items() if oid not in known]
        if fresh:
            return fresh[0]


def test_engine_offers_from_queue_to_free_zone(engine):
    o = at_headliner(engine)
    z = {x.id: x for x in engine.zones()}
    assert z[o.shown_at].queue_minutes >= 10
    assert o.redeem_at != o.shown_at
    assert z[o.redeem_at].occupancy < 0.65
    assert o.reward_type in ("fasttrack", "softdrink", "credits", "merch", "discount")


def test_stock_never_exceeds_free_capacity(engine):
    """Stocul plus ce e deja promis spre zonă nu trece de capacitatea liberă (până la FILL_TO)."""
    original = engine.create
    checked = []

    def create(shown_at, redeem_at, reward_type, stock, auto):
        i = INDEX[redeem_at]
        room = int(ZONES[i].capacity * FILL_TO - engine.sim.people()[i])
        promised = engine.promised(redeem_at)
        o = original(shown_at, redeem_at, reward_type, stock, auto)
        assert o.stock_total + promised <= room
        checked.append(o)
        return o

    engine.create = create
    while engine.sim.minute < NIGHT_MINUTES - 1:
        engine.tick()
    assert len(checked) > 5


def test_one_active_offer_per_screen(engine):
    for _ in range(300):
        engine.tick()
        screens = [o.shown_at for o in engine.active_offers()]
        assert len(screens) == len(set(screens))


def test_claim_is_idempotent_and_counts_stock(engine):
    o = at_headliner(engine)
    stock = o.stock
    _, v1 = engine.claim(o.offer_id, "dv7k2m9q")
    _, v2 = engine.claim(o.offer_id, "dv7k2m9q")
    assert v1 == v2 and v1.startswith("V1.dv7k2m9q.P1.")
    assert o.stock == stock - 1


def test_validation_outcomes(engine):
    o = at_headliner(engine)
    _, voucher = engine.claim(o.offer_id, "dv7k2m9q")
    now = engine.now()
    other = next(z.id for z in ZONES if z.id != o.redeem_at)
    assert engine.validate(voucher, "s1", other, now).outcome == "wrong_zone"
    assert engine.validate(voucher, "s1", o.redeem_at, now).outcome == "valid"
    assert engine.validate(voucher, "s1", o.redeem_at, now).outcome == "used"
    assert engine.validate(voucher, "s2", o.redeem_at, now).outcome == "duplicate"
    bad = voucher.replace(f".{o.redeem_at}.", f".{other}.")
    assert engine.validate(bad, "s1", other, now).outcome == "bad_signature"
    assert engine.validate("hello", "s1", other, now).outcome == "bad_signature"
    _, v3 = engine.claim(o.offer_id, "zz11yy22")
    assert engine.validate(v3, "s1", o.redeem_at, o.expires_at + 61).outcome == "expired"


def test_copied_screen_qr_stops_at_signed_stock(engine):
    """QR-ul de pe ecran poartă oferta semnată; telefoanele fără semnal își fac voucherul singure.
    Oricâte telefoane copiază QR-ul, la bar trec cel mult `stock` vouchere."""
    engine.autopilot = False
    engine.jump("headliner")
    o = engine.manual("south_bar", "softdrink", 3)
    now = engine.now()
    outcomes = [engine.validate(f"V1.phone{i:03d}.{o.payload}", "s1", "south_bar", now).outcome for i in range(6)]
    assert outcomes[: o.stock_total] == ["valid"] * o.stock_total
    assert set(outcomes[o.stock_total :]) == {"sold_out"}


def test_qr_rotates_every_30_seconds(engine):
    o = at_headliner(engine)
    first, until = o.payload, o.claim_until
    engine.clock_state["t"] = until
    engine.rotate()
    assert o.payload != first and o.claim_until == until + 30
    assert any(t == "offer.rotated" for t, _ in engine.drain())


def test_manual_offer_and_full_zone(engine):
    engine.autopilot = False
    engine.jump("headliner")
    o = engine.manual("south_bar", "softdrink", 50)
    assert o.stock_total <= 50 and o.shown_at != "south_bar"
    engine.override("south_bar", 1.0)
    with pytest.raises(OfferError):
        engine.manual("south_bar", "merch", 50)


def test_pulse_saves_sales_against_baseline():
    def night(pulse):
        e = Engine(FestivalSim(seed=7), Signer.from_seed("A" * 43), clock=lambda: float(T0))
        e.autopilot = pulse
        while e.sim.minute < NIGHT_MINUTES - 1:
            e.tick()
            e.drain()
        return e.sim

    base, pulse = night(False), night(True)
    assert pulse.saved_ron > 0
    assert pulse.abandoned.sum() < base.abandoned.sum()
    assert pulse.revenue.sum() > base.revenue.sum()
