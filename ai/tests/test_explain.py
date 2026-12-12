import asyncio
from types import SimpleNamespace

from pulse.engine import Engine
from pulse.explain import Explainer, numbers_ok
from pulse.models import DecisionEntry
from pulse.signing import Signer
from pulse.sim import FestivalSim


def entry(text, source="engine", i=1):
    return DecisionEntry(id=i, ts=0, sim_time="23:00", source=source, text=text)


class FakeMessages:
    def __init__(self, reply, stop="end_turn"):
        self.reply, self.stop, self.calls = reply, stop, []

    async def create(self, **kw):
        self.calls.append(kw)
        return SimpleNamespace(stop_reason=self.stop, content=[SimpleNamespace(type="text", text=self.reply)])


def explainer(tmp_path, reply, stop="end_turn"):
    ex = Explainer(cache_path=tmp_path / "c.json")
    fake = FakeMessages(reply, stop)
    ex.client = SimpleNamespace(beta=SimpleNamespace(messages=fake))
    ex.enabled = True
    ex.queue = asyncio.Queue()
    return ex, fake


DECISION = "Mainstage Orbit: coadă de 18 min. South Bar Sector e la 41%, cu 240 locuri libere și 3 min de mers."


def test_numbers_must_come_from_the_decision():
    assert numbers_ok(DECISION, "Coada de 18 minute se mută la South Bar, la 3 minute de mers.")
    assert not numbers_ok(DECISION, "Asta aduce 5000 RON în plus.")


def test_explains_in_background_caches_and_notifies(tmp_path):
    ex, fake = explainer(tmp_path, "**Coada de 18 min** de la Mainstage se mută la South Bar, liber și la 3 min.")
    ready = []
    ex.on_ready = ready.append

    async def go():
        e = entry(DECISION)
        ex.submit(e)
        worker = asyncio.create_task(ex.run())
        await ex.queue.join()
        worker.cancel()
        return e

    e = asyncio.run(go())
    assert e.ai_text and "*" not in e.ai_text and e.ai_model == "claude-opus-5-5"
    assert ready == [e]
    call = fake.calls[0]
    assert call["model"] == "claude-opus-5-5" and call["fallbacks"] == "default"
    assert "thinking" not in call  # pe Opus 5.5 thinking-ul nu se poate opri; controlăm doar effort
    ex.save()
    again = Explainer(cache_path=tmp_path / "c.json")
    e2 = entry(DECISION, i=2)
    again.submit(e2)  # fără client: vine din cache, pe loc
    assert e2.ai_text == e.ai_text


def test_rejects_invented_numbers_refusals_and_skips_system_entries(tmp_path):
    ex, fake = explainer(tmp_path, "Asta aduce 5000 RON în plus.")
    assert asyncio.run(ex.explain(DECISION)) is None
    ex2, _ = explainer(tmp_path, "orice", stop="refusal")
    assert asyncio.run(ex2.explain(DECISION)) is None
    ex.submit(entry("Anti-fraudă: clipul lui @ana.test scos de pe ecrane.", source="system"))
    assert ex.queue.empty()


def test_handles_are_never_sent(tmp_path):
    ex, fake = explainer(tmp_path, "Un clip a fost scos de pe ecrane.")
    asyncio.run(ex.explain("Operatorul a respins clipul lui @ana.test la Underground Stage."))
    assert "@ana.test" not in fake.calls[0]["messages"][0]["content"]


def test_engine_without_key_still_works_and_uses_cache(tmp_path):
    e = Engine(FestivalSim(seed=7), Signer.from_seed("A" * 43), clock=lambda: 1797100000.0)
    e.explainer = Explainer(cache_path=tmp_path / "none.json")
    e.reset()
    e.jump("headliner")
    assert all(d.ai_text is None for d in e.decisions)
    first = next(d for d in e.decisions if d.source == "engine")
    e.explainer.cache[__import__("pulse.explain", fromlist=["_key"])._key(first.text)] = "Explicație din cache."
    e.reset()
    e.jump("headliner")
    assert any(d.ai_text == "Explicație din cache." for d in e.decisions)
