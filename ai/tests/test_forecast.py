import json
from pathlib import Path

from pulse.engine import Engine
from pulse.forecast import FEATURES, History, features, minutes_to_change
from pulse.signing import Signer
from pulse.sim import FestivalSim

RESULTS = json.loads((Path(__file__).resolve().parents[2] / "docs" / "results" / "t12-forecast.json").read_text())


def test_features_match_names_and_use_history():
    h = History()
    h.push([0.5, 0.3, 0.2, 0.4], [2, 0, 0, 1], [36, 0, 0, 14])
    h.push([0.6, 0.3, 0.2, 0.4], [4, 0, 0, 1], [72, 0, 0, 14])
    row = features(270, 0, h)
    assert len(row) == len(FEATURES)
    assert row[FEATURES.index("occ_d1")] == 0.6 - 0.5
    assert row[FEATURES.index("queue_d10")] == 4 - 2  # istoria scurtă se oprește la primul minut
    assert minutes_to_change("mainstage", 260) == 10


def test_model_beats_schedule_rule_on_unseen_nights():
    m = RESULTS["metrics"]
    for key in ("queue_15", "queue_30", "occ_15", "occ_30"):
        assert m[key]["mae_model"] < m[key]["mae_schedule"], key
        assert m[key]["mae_model"] < m[key]["mae_persistence"], key
    assert set(RESULTS["test_seeds"]).isdisjoint(RESULTS["train_seeds"])


def test_engine_publishes_forecast_and_warns_early():
    e = Engine(FestivalSim(seed=4), Signer.from_seed("A" * 43), clock=lambda: 1797100000.0)
    assert e.forecaster is not None
    e.reset()
    e.jump(250)
    st = e.state()
    assert {f.zone for f in st.forecast} == {"mainstage", "south_bar", "sponsor_arena", "underground"}
    assert all(f.queue_15 >= 0 for f in st.forecast)
    assert any(k.id == "forecast_error" for k in st.kpis)
    while e.sim.minute < 330:
        e.tick()
    assert any(d.text.startswith("Prognoză:") for d in e.decisions)
