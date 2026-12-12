"""Antrenează prognoza (T12) și o compară cu regula bazată doar pe program și cu persistența.

Antrenare pe 40 de seri simulate (seed 100-139), test pe 10 seri pe care modelul nu le-a văzut
(seed 1-10). Serile rulează cu motorul de oferte și cu quest-urile pornite, ca în producție.
Scrie ai/models/forecast_*.txt, ai/models/forecast_meta.json și docs/results/t12-forecast.json.
Rulare: cd ai && PYTHONPATH=. uv run python scripts/train_forecast.py
"""

import json
import time
from pathlib import Path

import lightgbm as lgb
import numpy as np

from pulse.engine import Engine
from pulse.forecast import FEATURES, HORIZONS, MODEL_DIR, TARGETS, ScheduleRule, record_night
from pulse.signing import Signer
from pulse.sim import FestivalSim
from pulse.zones import ZONE_IDS

SIGNER = Signer.from_seed("A" * 43)
TRAIN = range(100, 140)
TEST = range(1, 11)
PARAMS = dict(objective="regression_l1", learning_rate=0.05, num_leaves=15, min_data_in_leaf=40,
              feature_fraction=0.9, bagging_fraction=0.8, bagging_freq=1, verbose=-1, seed=7)


def nights(seeds):
    out = []
    for s in seeds:
        e = Engine(FestivalSim(seed=s), SIGNER, clock=lambda: 1797100000.0)
        e.use_forecast = False  # datele vin din motorul reactiv, ca prognoza să nu se antreneze pe ea însăși
        out.append(record_night(e))
    return out


def dataset(ns, target, h):
    X, y, now, minute, zone = [], [], [], [], []
    for n in ns:
        arr = n[target]
        T = len(arr)
        for i in range(T - h):
            for zi in range(len(ZONE_IDS)):
                X.append(n["rows"][i, zi])
                y.append(arr[i + h, zi])
                now.append(arr[i, zi])
                minute.append(int(n["rows"][i, zi, 0]))
                zone.append(zi)
    return np.array(X), np.array(y), np.array(now), np.array(minute), np.array(zone)


def mae(a, b, mask=None):
    d = np.abs(a - b)
    return float(d[mask].mean() if mask is not None else d.mean())


def main():
    t0 = time.time()
    train, test = nights(TRAIN), nights(TEST)
    print(f"{len(train)} seri de antrenare, {len(test)} de test, {time.time() - t0:.0f} s")
    rule = ScheduleRule.fit(train)
    MODEL_DIR.mkdir(exist_ok=True)
    metrics = {}
    for t in TARGETS:
        for h in HORIZONS:
            Xtr, ytr, *_ = dataset(train, t, h)
            Xte, yte, now, minute, zone = dataset(test, t, h)
            model = lgb.train(PARAMS, lgb.Dataset(Xtr, ytr, feature_name=list(FEATURES)), num_boost_round=250)
            model.save_model(str(MODEL_DIR / f"forecast_{t}_{h}.txt"))
            pred = np.clip(model.predict(Xte), 0, None)
            sched = np.array([rule.predict(t, z, m + h) for z, m in zip(zone, minute)])
            busy = (yte >= 5) if t == "queue" else (yte >= 0.85)  # momentele care contează
            unit = "min" if t == "queue" else "pp"
            k = 1 if t == "queue" else 100
            row = {
                "unit": unit,
                "mae_model": round(mae(pred, yte) * k, 2),
                "mae_schedule": round(mae(sched, yte) * k, 2),
                "mae_persistence": round(mae(now, yte) * k, 2),
                "mae_model_busy": round(mae(pred, yte, busy) * k, 2),
                "mae_schedule_busy": round(mae(sched, yte, busy) * k, 2),
                "mae_persistence_busy": round(mae(now, yte, busy) * k, 2),
                "busy_share": round(float(busy.mean()), 3),
            }
            if t == "queue":
                actual = yte >= 10
                for name, p in (("model", pred), ("schedule", sched), ("persistence", now)):
                    hit = p >= 10
                    tp = (hit & actual).sum()
                    row[f"recall10_{name}"] = round(float(tp / max(actual.sum(), 1)), 3)
                    row[f"precision10_{name}"] = round(float(tp / max(hit.sum(), 1)), 3)
            metrics[f"{t}_{h}"] = row
            print(f"{t:5} +{h}: model {row['mae_model']:6} {unit}  program {row['mae_schedule']:6}  persistență {row['mae_persistence']:6}"
                  f"   | când contează: model {row['mae_model_busy']:6}  program {row['mae_schedule_busy']:6}  persistență {row['mae_persistence_busy']:6}")
            if t == "queue":
                print(f"      coadă ≥10 min peste {h} min: model prinde {row['recall10_model']:.0%} (precizie {row['precision10_model']:.0%}), "
                      f"programul {row['recall10_schedule']:.0%} ({row['precision10_schedule']:.0%}), persistența {row['recall10_persistence']:.0%} ({row['precision10_persistence']:.0%})")
            imp = dict(zip(FEATURES, model.feature_importance("gain")))
            row["top_features"] = [k for k, _ in sorted(imp.items(), key=lambda kv: -kv[1])[:5]]
    meta = {"train_seeds": list(TRAIN), "test_seeds": list(TEST), "features": FEATURES, "metrics": metrics,
            "schedule_rule": {k: v.tolist() for k, v in rule.table.items()}}
    (MODEL_DIR / "forecast_meta.json").write_text(json.dumps(meta, ensure_ascii=False))
    out = Path(__file__).resolve().parents[2] / "docs" / "results" / "t12-forecast.json"
    out.write_text(json.dumps({k: v for k, v in meta.items() if k != "schedule_rule"}, ensure_ascii=False, indent=1) + "\n")
    print(f"scris {MODEL_DIR} și {out}, {time.time() - t0:.0f} s")


if __name__ == "__main__":
    main()
