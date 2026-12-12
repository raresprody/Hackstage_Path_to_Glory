"""Zonele (D1), programul scenelor și distanțele. Totul e fictiv: fără artiști sau mărci reale."""

from __future__ import annotations

from dataclasses import dataclass

START_HOUR = 18  # minutul 0 al simulării = 18:00
NIGHT_MINUTES = 8 * 60  # 18:00 → 02:00


@dataclass(frozen=True)
class ZoneDef:
    id: str
    name: str
    kind: str  # stage | bar | activation
    capacity: int  # oameni
    service_per_min: float  # câte comenzi servesc barurile zonei pe minut
    price_ron: int  # coșul mediu


ZONES: tuple[ZoneDef, ...] = (
    ZoneDef("mainstage", "Mainstage Orbit", "stage", capacity=3000, service_per_min=18, price_ron=34),
    ZoneDef("south_bar", "South Bar Sector", "bar", capacity=700, service_per_min=22, price_ron=32),
    ZoneDef("sponsor_arena", "Sponsor Arena", "activation", capacity=500, service_per_min=10, price_ron=28),
    ZoneDef("underground", "Underground Stage", "stage", capacity=1400, service_per_min=14, price_ron=34),
)
ZONE_IDS = tuple(z.id for z in ZONES)
INDEX = {z.id: i for i, z in enumerate(ZONES)}

# minute de mers între zone, simetric
_WALK = {
    ("mainstage", "south_bar"): 3,
    ("mainstage", "sponsor_arena"): 5,
    ("mainstage", "underground"): 6,
    ("south_bar", "sponsor_arena"): 4,
    ("south_bar", "underground"): 5,
    ("sponsor_arena", "underground"): 4,
}


def walk_minutes(a: str, b: str) -> int:
    if a == b:
        return 0
    return _WALK.get((a, b)) or _WALK[(b, a)]


def walk_table() -> dict[str, int]:
    return {f"{a}>{b}": walk_minutes(a, b) for a in ZONE_IDS for b in ZONE_IDS if a != b}


# Programul: (zonă, început, sfârșit, atracție). Minute de la 18:00.
# Atracția de bază a fiecărei zone se adună cu seturile active.
BASE_ATTRACTION = {"mainstage": 0.55, "south_bar": 0.45, "sponsor_arena": 0.35, "underground": 0.35}
SETS: tuple[tuple[str, int, int, float, str], ...] = (
    ("mainstage", 60, 105, 0.6, "set de deschidere"),
    ("mainstage", 150, 210, 1.0, "set de seară"),
    ("mainstage", 270, 360, 2.4, "headliner"),
    ("mainstage", 390, 450, 0.9, "set de închidere"),
    ("underground", 120, 480, 0.5, "DJ set"),
    ("underground", 360, 480, 0.9, "vârful scenei B"),
    ("sponsor_arena", 180, 240, 0.4, "activare partener"),
)

JUMPS = {"start": 0, "headliner": 285, "underground_peak": 380}


def attraction(zone: str, minute: int) -> float:
    a = BASE_ATTRACTION[zone]
    for z, start, end, boost, _ in SETS:
        if z == zone and start <= minute < end:
            a += boost
    return a


def now_playing(minute: int) -> dict[str, str | None]:
    out: dict[str, str | None] = {z: None for z in ZONE_IDS}
    for z, start, end, _, label in SETS:
        if start <= minute < end:
            out[z] = label
    return out


def sim_clock(minute: int) -> str:
    total = START_HOUR * 60 + minute
    return f"{(total // 60) % 24:02d}:{total % 60:02d}"
