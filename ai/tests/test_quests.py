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


def test_daily_zone_quests_are_seeded_and_survive_reset(engine):
    daily = [q for q in engine.state().quests if q.kind == "daily"]
    assert len(daily) == 17 and {q.area for q in daily} == {"main-stage", "stage-b", "food-court", "chill-zone", "entrance", "home"}
    assert {q.difficulty for q in daily if q.mode == "festival"} == {"easy", "medium", "hard"}
    assert len([q for q in daily if q.mode == "home"]) == 3 and all(len(q.milestones) == 4 for q in daily)
    assert all(q.format_tag and q.reward_type in ("softdrink", "merch", "credits") for q in daily)
    assert all(q.kind == "flash" for q in engine.quests.active())  # nu intră în limita flash-urilor
    engine.reset()
    assert len([q for q in engine.state().quests if q.kind == "daily"]) == 17


def test_zone_master_bonus_after_two_quests_in_the_same_area(engine):
    stage_b = [q for q in engine.quests.daily.values() if q.area == "stage-b"]
    dev = "dv7k2m9q"
    c1 = engine.quests.submit(stage_b[0].quest_id, dev, "ana.test", "https://example.test/v/1")
    engine.quests.approve(c1.clip_id)
    assert engine.quests.area_done(dev, "stage-b") == 1
    assert not [w for w in engine.wallet(dev) if w.id == engine.quests.bonus_id["stage-b"]]
    c2 = engine.quests.submit(stage_b[1].quest_id, dev, "ana.test", "https://example.test/v/2")
    engine.quests.approve(c2.clip_id)
    [bonus] = [w for w in engine.wallet(dev) if w.id == engine.quests.bonus_id["stage-b"]]
    assert bonus.status == "ready" and bonus.redeem_at == "underground"
    engine.quests.demo_event(c2.clip_id, "deleted")  # clipul șters după premiu ia și premiul secret
    assert engine.validate(bonus.voucher, "s1", "underground", int(T0)).outcome == "revoked"


def test_flash_on_an_app_area_keeps_the_area_and_its_d1_zone(engine):
    q = engine.quests.create("mainstage", 30, None, 25, auto=False, area="stage-b")
    m = q.to_model([])
    assert m.kind == "flash" and m.area == "stage-b" and m.zone == "underground" and m.format_tag is None


def _ladder_quest(engine, difficulty):
    return next(q for q in engine.quests.daily.values() if (q.difficulty or "home") == difficulty)


def _ladder_items(engine, dev, q):
    return [w for w in engine.wallet(dev) if w.id.startswith(f"{q.quest_id}-m")]


def test_milestones_need_views_and_likes_and_never_duplicate(engine):
    q = _ladder_quest(engine, "easy")
    dev = "dv7k2m9q"
    c = engine.quests.submit(q.quest_id, dev, "ana.test", "https://example.test/v/1")
    engine.quests.approve(c.clip_id)
    assert [w.title for w in _ladder_items(engine, dev, q)] == ["Apă gratuită + 10 credite"]  # treapta „postat”
    rec = engine.quests.clips[c.clip_id]
    rec.views, rec.likes = 6000, 100  # destule vizualizări, prea puține like-uri
    engine.quests._ladders()
    assert len(_ladder_items(engine, dev, q)) == 1
    rec.likes = 300
    engine.quests._ladders()
    engine.quests._ladders()
    items = _ladder_items(engine, dev, q)
    assert len(items) == 2 and c.to_model().unlocked == [0, 1]
    assert engine.validate(items[1].voucher, "s1", q.zone, int(T0)).outcome == "valid"


def test_boost_unlocks_steps_without_tripping_antifraud(engine):
    q = _ladder_quest(engine, "hard")
    dev = "dv7k2m9q"
    c = engine.quests.submit(q.quest_id, dev, "ana.test", "https://example.test/v/1")
    engine.quests.approve(c.clip_id)
    for v in (5000, 25000, 100000):
        engine.quests.demo_event(c.clip_id, "boost", v)
        assert c.status == "approved" and c.flag is None
    assert c.to_model().unlocked == [0, 1, 2]  # 130k: treapta de 150k încă blocată
    engine.tick()
    assert c.status == "approved"
    engine.quests.demo_event(c.clip_id, "deleted")  # boții prind doar clipurile mici; ștergerea revocă tot
    assert c.status == "rejected"
    assert all(w.status == "revoked" for w in _ladder_items(engine, dev, q))


def test_home_ladder_and_milestone_qr_lasts_five_minutes(engine):
    q = _ladder_quest(engine, "home")
    assert q.mode == "home" and q.zone == "mainstage"
    dev = "dv7k2m9q"
    c = engine.quests.submit(q.quest_id, dev, "ana.test", "https://example.test/v/1")
    engine.quests.approve(c.clip_id)
    [item] = _ladder_items(engine, dev, q)
    assert engine.validate(item.voucher, "s1", "mainstage", int(T0) + 400).outcome == "expired"
