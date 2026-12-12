import pytest

from pulse.engine import Engine
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import INDEX

T0 = 1797100000.0


@pytest.fixture
def engine():
    e = Engine(FestivalSim(seed=7), Signer.from_seed("A" * 43), clock=lambda: T0)
    e.reset()
    e.jump("headliner")
    while not e.quests.active():
        e.tick()
    return e


def test_quest_launches_in_free_zone_while_another_has_a_queue(engine):
    q = engine.quests.active()[0]
    occ, qmin = engine.sim.occupancy(), engine.sim.queue_minutes()
    assert occ[INDEX[q.zone]] < 0.5
    assert qmin[INDEX[q.relieves]] >= 10 or occ[INDEX[q.relieves]] >= 0.85
    assert q.reward_type in ("softdrink", "merch", "credits")
    assert engine.sim.quest_boost[INDEX[q.relieves], INDEX[q.zone]] > 0
    assert engine.state().quests[0].quest_id == q.quest_id


def test_phone_clip_reward_is_a_signed_voucher_for_the_quest_zone(engine):
    q = engine.quests.active()[0]
    c = engine.quests.submit(q.quest_id, "dv7k2m9q", "ana.test", "https://example.test/v/1")
    assert c.status == "pending" and c.url_hash and not hasattr(c, "url")
    engine.quests.approve(c.clip_id)
    [item] = [w for w in engine.wallet("dv7k2m9q") if w.source == "quest"]
    assert item.redeem_at == q.zone and item.status == "ready"
    assert engine.validate(item.voucher, "s1", q.zone, int(T0)).outcome == "valid"
    assert [w.status for w in engine.wallet("dv7k2m9q") if w.source == "quest"] == ["redeemed"]


def test_antifraud_duplicate_link_multi_account_and_one_reward_per_device(engine):
    q = engine.quests.active()[0]
    engine.quests.submit(q.quest_id, "dv7k2m9q", "ana.test", "https://example.test/v/1")
    with pytest.raises(ValueError):
        engine.quests.submit(q.quest_id, "zz11yy22", "alt.cont", "HTTPS://example.test/v/1 ")
    c2 = engine.quests.submit(q.quest_id, "dv7k2m9q", "alt.cont", "https://example.test/v/2")
    assert c2.status == "rejected" and "alt cont" in c2.flag
    c3 = engine.quests.submit(q.quest_id, "qq33ww44", "ana.test", "https://example.test/v/3")
    assert c3.status == "rejected" and "alt telefon" in c3.flag


def test_bots_and_deleted_clip_revoke_the_reward(engine):
    q = engine.quests.active()[0]
    c = engine.quests.submit(q.quest_id, "dv7k2m9q", "ana.test", "https://example.test/v/1")
    engine.quests.approve(c.clip_id)
    [item] = [w for w in engine.wallet("dv7k2m9q") if w.source == "quest"]
    engine.quests.demo_event(c.clip_id, "bots")
    assert c.status == "rejected" and c.flag
    assert engine.validate(item.voucher, "s1", q.zone, int(T0)).outcome == "revoked"

    d = engine.quests.submit(q.quest_id, "mm55nn66", "ion.test", "https://example.test/v/9")
    engine.quests.approve(d.clip_id)
    engine.quests.demo_event(d.clip_id, "deleted")
    assert d.status == "rejected" and "ion.test" in engine.quests.banned
    with pytest.raises(ValueError):
        engine.quests.submit(q.quest_id, "mm55nn66", "ion.test", "https://example.test/v/10")


def test_simulated_clips_fill_the_billboard_and_bots_get_caught(engine):
    for _ in range(40):
        engine.tick()
    clips = engine.quests.clip_list()
    assert any(c.status == "approved" for c in clips)
    for c in clips:
        if c.bot and engine.sim.minute - c.created_minute > 5:
            assert c.status == "rejected"
    assert engine.quests.totals()["visits"] > 0


def test_quests_bring_people_and_reduce_abandons_on_average():
    def night(seed, on):
        e = Engine(FestivalSim(seed=seed), Signer.from_seed("A" * 43), clock=lambda: T0)
        e.quests_on = on
        while e.sim.minute < 479:
            e.tick()
            e.drain()
        return e

    seeds = range(1, 7)
    off = [night(s, False) for s in seeds]
    on = [night(s, True) for s in seeds]
    assert all(e.quests.totals()["visits"] > 0 for e in on)
    assert sum(e.sim.abandoned.sum() for e in on) < sum(e.sim.abandoned.sum() for e in off)
