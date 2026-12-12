"""Prognoza cozii și a ocupării pe zone, la +15 și +30 de minute (T12).

Un model LightGBM pentru fiecare țintă (coada în minute, ocuparea) și fiecare orizont, antrenat
pe seri simulate cu alte seed-uri decât cele de test. Intrările sunt starea zonei acum, cum s-a
schimbat în ultimele 1, 5 și 10 minute, și programul scenelor acum, la +15 și la +30.

Termenul de comparație cerut de brief e „regula bazată doar pe program”: pentru ora de festival
din viitor, media din serile de antrenare (`ScheduleRule`). Mai raportăm și „rămâne cum e acum”
(persistența), care e greu de bătut pe termen scurt.

Aceeași funcție `features` se folosește la antrenare și live, ca să nu apară diferențe.
"""

from __future__ import annotations

import json
from collections import deque
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .zones import NIGHT_MINUTES, SETS, ZONE_IDS, ZONES, attraction

HORIZONS = (15, 30)
TARGETS = ("queue", "occ")
LAGS = (1, 5, 10)
HISTORY = max(LAGS) + 1
MODEL_DIR = Path(__file__).resolve().parents[1] / "models"
FEATURES = (
    ["minute", "zone", "occ", "queue", "queue_len"]
    + [f"{k}_d{lag}" for lag in LAGS for k in ("occ", "queue")]
    + [f"attr_{h}" for h in (0, 15, 30)]
    + [f"attr_others_{h}" for h in (15, 30)]
    + ["to_change"]
)


@dataclass
class Snapshot:
    occ: np.ndarray
    queue: np.ndarray
    queue_len: np.ndarray


class History:
    """Ultimele HISTORY minute de stare, pe toate zonele."""

    def __init__(self):
        self.items: deque[Snapshot] = deque(maxlen=HISTORY)

    def push(self, occ, queue, queue_len) -> None:
        self.items.append(Snapshot(np.asarray(occ, float), np.asarray(queue, float), np.asarray(queue_len, float)))

    def clear(self) -> None:
        self.items.clear()

    def ago(self, k: int) -> Snapshot:
        return self.items[max(0, len(self.items) - 1 - k)]


def minutes_to_change(zone: str, minute: int) -> int:
    """Minute până începe sau se termină un set în zonă (plafonat la 120)."""
    edges = [t for z, a, b, _, _ in SETS if z == zone for t in (a, b) if t > minute]
    return min(min(edges) - minute, 120) if edges else 120


def features(minute: int, zi: int, hist: History) -> list[float]:
    now = hist.ago(0)
    zone = ZONE_IDS[zi]
    row = [minute, zi, now.occ[zi], now.queue[zi], now.queue_len[zi]]
    for lag in LAGS:
        prev = hist.ago(lag)
        row += [now.occ[zi] - prev.occ[zi], now.queue[zi] - prev.queue[zi]]
    row += [attraction(zone, minute + h) for h in (0, 15, 30)]
    row += [sum(attraction(z, minute + h) for z in ZONE_IDS if z != zone) for h in (15, 30)]
    row.append(minutes_to_change(zone, minute))
    return row


class ScheduleRule:
    """Regula bazată doar pe program: media țintei la ora respectivă, din serile de antrenare."""

    def __init__(self, table: dict[str, list[list[float]]]):
        self.table = {k: np.asarray(v) for k, v in table.items()}  # țintă → [zonă][minut]

    @classmethod
    def fit(cls, nights: list[dict]) -> "ScheduleRule":
        table = {}
        for t in TARGETS:
            stack = np.stack([n[t] for n in nights])  # [noapte, rând, zonă]; rândul i = minutul i + 1
            stack = np.concatenate([stack[:, :1], stack], axis=1)  # acum indexul = minutul
            table[t] = stack.mean(axis=0).T.tolist()
        return cls(table)

    def predict(self, target: str, zi: int, minute: int) -> float:
        row = self.table[target][zi]
        return float(row[min(minute, len(row) - 1)])


class Forecaster:
    def __init__(self, models: dict, rule: ScheduleRule, metrics: dict):
        self.models = models  # (țintă, orizont) → lightgbm.Booster
        self.rule = rule
        self.metrics = metrics

    @classmethod
    def load(cls, path: Path = MODEL_DIR) -> "Forecaster | None":
        try:
            import lightgbm as lgb

            models = {(t, h): lgb.Booster(model_file=str(path / f"forecast_{t}_{h}.txt")) for t in TARGETS for h in HORIZONS}
            meta = json.loads((path / "forecast_meta.json").read_text())
        except Exception:
            return None
        return cls(models, ScheduleRule(meta["schedule_rule"]), meta["metrics"])

    def predict(self, minute: int, hist: History) -> dict[str, dict[str, float]]:
        """zonă → {queue_15, queue_30, occ_15, occ_30}."""
        if not hist.items:
            return {}
        X = np.array([features(minute, zi, hist) for zi in range(len(ZONES))])
        out = {z: {} for z in ZONE_IDS}
        for (t, h), m in self.models.items():
            pred = m.predict(X)
            for zi, z in enumerate(ZONE_IDS):
                out[z][f"{t}_{h}"] = float(max(0.0, pred[zi]))
        return out


def record_night(engine) -> dict:
    """Rulează o seară întreagă cu motorul dat și întoarce matricele de stare și rândurile de trăsături."""
    hist = History()
    rows, occ, queue = [], [], []
    while engine.sim.minute < NIGHT_MINUTES - 1:
        engine.tick()
        engine.drain()
        sim = engine.sim
        o, q, ql = sim.occupancy(), sim.queue_minutes(), sim.queue_lengths()
        hist.push(o, q, ql)
        occ.append(o.copy())
        queue.append(q.copy())
        m = sim.minute
        rows.append([features(m, zi, hist) for zi in range(len(ZONES))])
    return {"rows": np.array(rows), "occ": np.array(occ), "queue": np.array(queue)}
