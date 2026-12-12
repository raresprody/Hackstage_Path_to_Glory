"""Quest-uri video în zonele goale (T31) și anti-frauda lor (T22).

Bucla: când motorul vede o zonă cu coadă și o zonă goală, pe lângă oferta de la bar lansează și un
flash quest în zona goală. Cât e activ, zona e mai atractivă în simulare (oamenii vin să filmeze),
iar clipurile aprobate urcă pe ecranele de lângă coadă și îi trag și pe alții acolo.

Premiile sunt doar non-alcoolice și vin ca vouchere semnate în formatul P1 (D2), cu
`shown_at = redeem_at = zona quest-ului`, deci le validează același scanner, offline.

Clipuri: în simulare, oamenii din zonă postează clipuri cu creatori fictivi. Din /app, omul trimite
un link; nu păstrăm link-ul, doar un hash (pentru „link duplicat”). Vizualizările sunt simulate.

Anti-fraudă (T22):
- link duplicat (același hash) → respins pe loc;
- același device cu alt handle, sau același handle de pe alt device → marcat, nu primește premiu;
- un premiu per device per quest;
- vizualizări fără like-uri (sub 0,3% la peste 5.000) sau un salt de peste 20x într-un minut → boți:
  clipul dispare de pe ecrane, iar premiul e revocat;
- clip șters sau făcut privat după premiu → premiul e revocat, creatorul e blocat.
"""

from __future__ import annotations

import hashlib
import math
import secrets
import string
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

import numpy as np

from .bandit import COST_RON
from .models import Clip, Quest, WalletItem
from .zones import INDEX, ZONES

if TYPE_CHECKING:
    from .engine import Engine

HASHTAG = "NibiruPulse"
QUEST_PULL = 0.6  # atracție în plus spre zona quest-ului, pentru cei care văd ecranele de la coadă
COOLDOWN = 20  # minute de festival până la următorul quest în aceeași zonă
FLASH_MINUTES = 30
FLASH_SLOTS = 50
MAX_ACTIVE = 2
FREE_OCC = 0.5
STOP_OCC = 0.75  # quest-ul se oprește singur când zona se umple
STOP_QUEUE = 4  # sau când la barul ei se face coadă
CLIP_RATE = 0.0015  # clipuri pe minut, pe om aflat în zonă
BOT_SHARE = 0.06  # cât din clipurile simulate primesc vizualizări cumpărate
BOT_LIKE_RATIO = 0.003
BOT_MIN_VIEWS = 5000
BOT_JUMP = 20
AUTO_APPROVE_AFTER = 2  # minute de festival pentru clipurile simulate
REWARD_TTL_SECONDS = 2 * 3600

REWARD_LABEL = {
    "softdrink": "Răcoritoare din partea casei",
    "merch": "Tricou Nibiru Pulse",
    "credits": "Credite Nibiru x2",
}
PROMPTS = {
    "underground": ("Underground, la prima mână", "Filmează 10 secunde din fața scenei B, cu sunetul serii."),
    "sponsor_arena": ("Arena e a ta", "Arată-ne cea mai bună mișcare din Sponsor Arena."),
    "south_bar": ("Barul fără coadă", "Filmează-ți comanda de la South Bar, de la cerere la primul gât."),
    "mainstage": ("Din mijlocul mulțimii", "10 secunde din fața scenei principale."),
}
# creatori fictivi pentru clipurile simulate, clar marcați ca demo
FIRST = ("luna", "matei", "ioana", "vlad", "sara", "tudor", "mara", "radu", "irina", "dan", "ana", "bogdan")
SECOND = ("vibes", "drops", "nights", "moves", "beats", "pulse", "wave", "loop")
_ALPHABET = string.ascii_lowercase + string.digits


def _id(n: int = 8) -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(n))


@dataclass
class QuestRecord:
    quest_id: str
    kind: str
    zone: str
    relieves: str | None
    linked_offer_id: str | None
    reward_type: str
    slots: int
    starts_minute: int
    minutes: int
    starts_at: int
    ends_at: int
    auto: bool
    active: bool = True
    slots_used: int = 0
    visits: float = 0.0
    rewarded: set[str] = field(default_factory=set)  # device_id-uri care au primit premiul

    def to_model(self, clips: list["ClipRecord"]) -> Quest:
        title, prompt = PROMPTS[self.zone]
        mine = [c for c in clips if c.quest_id == self.quest_id]
        return Quest(
            quest_id=self.quest_id,
            kind=self.kind,
            zone=self.zone,
            relieves=self.relieves,
            linked_offer_id=self.linked_offer_id,
            title=title,
            prompt=prompt,
            hashtag=HASHTAG,
            reward_type=self.reward_type,
            reward_label=REWARD_LABEL[self.reward_type],
            reward_ron=COST_RON[self.reward_type],
            slots=self.slots,
            slots_used=self.slots_used,
            starts_at=self.starts_at,
            ends_at=self.ends_at,
            active=self.active,
            auto=self.auto,
            visits=int(self.visits),
            clips=len(mine),
            views=int(sum(c.views for c in mine if c.status == "approved")),
        )


@dataclass
class ClipRecord:
    clip_id: str
    quest_id: str
    zone: str
    creator: str
    device_id: str | None
    simulated: bool
    created_minute: int
    created_at: int
    virality: float
    status: str = "pending"
    views: float = 0.0
    likes: float = 0.0
    views_prev: float = 0.0
    public: bool = True
    flag: str | None = None
    bot: bool = False
    url_hash: str | None = None

    def to_model(self) -> Clip:
        return Clip(
            clip_id=self.clip_id,
            quest_id=self.quest_id,
            zone=self.zone,
            creator=self.creator,
            device_id=self.device_id,
            simulated=self.simulated,
            status=self.status,
            views=int(self.views),
            likes=int(self.likes),
            views_prev=int(self.views_prev),
            public=self.public,
            flag=self.flag,
            created_at=self.created_at,
        )


class QuestBook:
    def __init__(self, engine: "Engine", seed: int = 5):
        self.e = engine
        self.rng = np.random.default_rng(seed)
        self.reset()

    def reset(self) -> None:
        self.quests: dict[str, QuestRecord] = {}
        self.clips: dict[str, ClipRecord] = {}
        self.url_hashes: dict[str, str] = {}  # hash → clip_id
        self.device_handle: dict[str, str] = {}
        self.handle_device: dict[str, str] = {}
        self.banned: set[str] = set()
        self.wallet: dict[str, dict[str, WalletItem]] = {}  # device_id → quest_id → premiu
        self.revoked: set[tuple[str, str]] = set()  # (quest_id, device_id)
        self.reward_cost = 0.0
        self.cooldown: dict[str, int] = {}
        self.e.sim.quest_boost[:] = 0

    # ---------- citire ----------

    def active(self) -> list[QuestRecord]:
        return [q for q in self.quests.values() if q.active]

    def clip_list(self) -> list[ClipRecord]:
        return list(self.clips.values())

    def quest_models(self, include_inactive: bool = False) -> list[Quest]:
        clips = self.clip_list()
        items = self.quests.values() if include_inactive else self.active()
        return [q.to_model(clips) for q in items]

    def totals(self) -> dict[str, float]:
        approved = [c for c in self.clips.values() if c.status == "approved"]
        views = sum(c.views for c in approved)
        return {
            "visits": int(sum(q.visits for q in self.quests.values())),
            "clips": len(approved),
            "views": int(views),
            "cpm": round(self.reward_cost / views * 1000, 2) if views else 0.0,
        }

    # ---------- lansare ----------

    def plan(self, new_offers: list) -> None:
        """După ce motorul a decis ofertele minutului: quest în zona goală, dacă e coadă undeva."""
        sim = self.e.sim
        occ, qmin = sim.occupancy(), sim.queue_minutes()
        crowded = [ZONES[i].id for i in np.argsort(-qmin) if qmin[i] >= 10 or occ[i] >= 0.85]
        if not crowded:
            return
        busy = {q.zone for q in self.active()}
        for i in np.argsort(occ):
            if len(self.active()) >= MAX_ACTIVE:
                return
            zone = ZONES[i].id
            if occ[i] >= FREE_OCC or zone in busy or zone in crowded:
                continue
            if self.cooldown.get(zone, -1) > sim.minute:
                continue
            linked = next((o for o in new_offers if o.redeem_at == zone), None)
            relieves = linked.shown_at if linked else crowded[0]
            q = self.create(zone, FLASH_MINUTES, None, FLASH_SLOTS, auto=True, relieves=relieves, linked=linked)
            self.e.log(
                "engine",
                f"{ZONES[i].name} e la {occ[i]:.0%} cât {ZONES[INDEX[relieves]].name} are coadă de "
                f"{qmin[INDEX[relieves]]:.0f} min. Flash quest de {FLASH_MINUTES} min: „{PROMPTS[zone][0]}”, "
                f"premiu {REWARD_LABEL[q.reward_type].lower()} pentru primele {q.slots} clipuri aprobate.",
                frm=relieves,
                to=zone,
                offer_id=linked.offer_id if linked else None,
            )
            busy.add(zone)

    def create(self, zone, minutes, reward_type, slots, auto, relieves=None, linked=None) -> QuestRecord:
        if relieves is None:  # quest lansat manual: descarcă zona cu cea mai mare coadă
            qmin = self.e.sim.queue_minutes()
            relieves = next(ZONES[i].id for i in np.argsort(-qmin) if ZONES[i].id != zone)
        if reward_type is None:
            reward_type = "merch" if ZONES[INDEX[zone]].kind == "activation" else "softdrink"
        now = self.e.now()
        q = QuestRecord(
            quest_id=_id(),
            kind="flash",
            zone=zone,
            relieves=relieves,
            linked_offer_id=linked.offer_id if linked else None,
            reward_type=reward_type,
            slots=slots,
            starts_minute=self.e.sim.minute,
            minutes=minutes,
            starts_at=now,
            ends_at=now + self.e.real_seconds(minutes),
            auto=auto,
        )
        self.quests[q.quest_id] = q
        self._boost()
        self.e.emit("quest.created", q.to_model(self.clip_list()).model_dump())
        return q

    def stop(self, quest_id: str, reason: str) -> QuestRecord:
        q = self.quests[quest_id]
        if q.active:
            q.active = False
            self.cooldown[q.zone] = self.e.sim.minute + COOLDOWN
            self._boost()
            self.e.emit("quest.expired", {"quest_id": q.quest_id, "reason": reason, "visits": int(q.visits)})
        return q

    def _boost(self) -> None:
        self.e.sim.quest_boost[:] = 0
        for q in self.active():
            if q.relieves:
                self.e.sim.quest_boost[INDEX[q.relieves], INDEX[q.zone]] = QUEST_PULL

    # ---------- un minut ----------

    def tick(self, flows: np.ndarray | None) -> None:
        sim, m = self.e.sim, self.e.sim.minute
        share = 1 - math.exp(-1.6 * QUEST_PULL)  # cât din sosiri se datorează quest-ului (estimare)
        people, occ, qmin = sim.people(), sim.occupancy(), sim.queue_minutes()
        for q in self.active():
            zi = INDEX[q.zone]
            if flows is not None and q.relieves:
                q.visits += float(flows[INDEX[q.relieves], zi]) * share
            if m - q.starts_minute >= q.minutes:
                self.stop(q.quest_id, "timpul quest-ului a trecut")
                continue
            if occ[zi] >= STOP_OCC or qmin[zi] >= STOP_QUEUE:
                self.stop(q.quest_id, "zona s-a umplut")
                self.e.log("engine", f"Quest-ul de la {ZONES[zi].name} s-a oprit: zona e la {occ[zi]:.0%}, coadă de {qmin[zi]:.0f} min.", to=q.zone)
                continue
            for _ in range(self.rng.poisson(people[zi] * CLIP_RATE)):
                self._simulated_clip(q)
        self._grow_views()
        self._moderate()

    def _simulated_clip(self, q: QuestRecord) -> None:
        handle = f"{self.rng.choice(FIRST)}.{self.rng.choice(SECOND)}{self.rng.integers(10, 99)}"
        c = ClipRecord(
            clip_id=_id(10),
            quest_id=q.quest_id,
            zone=q.zone,
            creator=handle,
            device_id=None,
            simulated=True,
            created_minute=self.e.sim.minute,
            created_at=self.e.now(),
            virality=float(self.rng.lognormal(0, 0.9)),
            bot=bool(self.rng.random() < BOT_SHARE),
        )
        self.clips[c.clip_id] = c
        self.e.emit("clip.created", c.to_model().model_dump())

    def _grow_views(self) -> None:
        m = self.e.sim.minute
        updates = []
        for c in self.clips.values():
            if not c.public or c.status == "rejected":
                continue
            age = m - c.created_minute
            c.views_prev = c.views
            new = c.virality * 60 * math.exp(-age / 45) * self.rng.uniform(0.6, 1.4)
            c.views += new
            c.likes += new * self.rng.uniform(0.05, 0.11)
            if c.bot and age == 4:  # vizualizări cumpărate, fără like-uri
                c.views += 40000
            updates.append(c)
        top = sorted(updates, key=lambda c: c.views - c.views_prev, reverse=True)[:12]
        if top:
            self.e.emit("clips.views", {"clips": [{"clip_id": c.clip_id, "views": int(c.views), "likes": int(c.likes), "views_prev": int(c.views_prev)} for c in top]})

    def _moderate(self) -> None:
        m = self.e.sim.minute
        for c in list(self.clips.values()):
            if c.status == "rejected":
                continue
            reason = self.bot_reason(c)
            if reason:
                self.flag(c, reason)
                continue
            if not c.public:
                self.flag(c, "clip șters sau făcut privat după trimitere")
                if c.device_id:
                    self.banned.add(c.creator)
                continue
            if c.simulated and c.status == "pending" and m - c.created_minute >= AUTO_APPROVE_AFTER:
                self.approve(c.clip_id)

    @staticmethod
    def bot_reason(c: ClipRecord) -> str | None:
        if c.views >= BOT_MIN_VIEWS and c.likes / max(c.views, 1) < BOT_LIKE_RATIO:
            return f"vizualizări fără like-uri ({int(c.views)} vizualizări, {int(c.likes)} like-uri)"
        if c.views_prev >= 50 and c.views > BOT_JUMP * c.views_prev:
            return "salt de vizualizări suspect într-un minut"
        if c.views - c.views_prev > 20000 and c.likes / max(c.views, 1) < 0.01:
            return "vizualizări cumpărate"
        return None

    # ---------- clipuri din /app ----------

    def submit(self, quest_id: str, device_id: str, handle: str, url: str) -> ClipRecord:
        q = self.quests.get(quest_id)
        if q is None:
            raise KeyError(quest_id)
        if not q.active:
            raise ValueError("Quest-ul s-a încheiat.")
        handle = handle.lstrip("@").lower()
        if handle in self.banned:
            raise ValueError("Contul e blocat pentru quest-uri.")
        h = hashlib.sha256(url.strip().lower().encode()).hexdigest()
        if h in self.url_hashes:
            raise ValueError("Clipul ăsta a fost deja trimis.")
        flag = None
        if self.device_handle.get(device_id, handle) != handle:
            flag = "același telefon, alt cont"
        elif self.handle_device.get(handle, device_id) != device_id:
            flag = "același cont, alt telefon"
        self.device_handle.setdefault(device_id, handle)
        self.handle_device.setdefault(handle, device_id)
        c = ClipRecord(
            clip_id=_id(10),
            quest_id=quest_id,
            zone=q.zone,
            creator=handle,
            device_id=device_id,
            simulated=False,
            created_minute=self.e.sim.minute,
            created_at=self.e.now(),
            virality=float(self.rng.lognormal(0.3, 0.6)),
            url_hash=h,
        )
        self.url_hashes[h] = c.clip_id
        self.clips[c.clip_id] = c
        self.e.emit("clip.created", c.to_model().model_dump())
        if flag:
            self.flag(c, flag)
        return c

    def approve(self, clip_id: str) -> ClipRecord:
        c = self.clips[clip_id]
        if c.status != "pending":
            return c
        q = self.quests[c.quest_id]
        c.status = "approved"
        self.e.emit("clip.approved", c.to_model().model_dump())
        if q.slots_used >= q.slots:
            return c
        if c.device_id and c.device_id in q.rewarded:
            return c
        q.slots_used += 1
        self.reward_cost += COST_RON[q.reward_type]
        if c.device_id:
            q.rewarded.add(c.device_id)
            expires = max(q.ends_at, self.e.now()) + REWARD_TTL_SECONDS
            payload = self.e.signer.sign_offer(q.quest_id, q.zone, q.zone, q.reward_type, expires, expires, q.slots)
            item = WalletItem(
                source="quest",
                id=q.quest_id,
                title=REWARD_LABEL[q.reward_type],
                redeem_at=q.zone,
                voucher=f"V1.{c.device_id}.{payload}",
                status="ready",
            )
            self.wallet.setdefault(c.device_id, {})[q.quest_id] = item
            self.e.emit("wallet.reward", {"device_id": c.device_id, "item": item.model_dump()})
        return c

    def reject(self, clip_id: str, reason: str = "respins la moderare") -> ClipRecord:
        c = self.clips[clip_id]
        self.flag(c, reason)
        return c

    def flag(self, c: ClipRecord, reason: str) -> None:
        was_approved = c.status == "approved"
        c.status = "rejected"
        c.flag = reason
        if c.device_id:
            key = (c.quest_id, c.device_id)
            item = self.wallet.get(c.device_id, {}).get(c.quest_id)
            if item and item.status == "ready":
                item.status = "revoked"
                self.revoked.add(key)
        self.e.emit("clip.flagged", c.to_model().model_dump() | {"was_on_screens": was_approved})
        if c.device_id or was_approved:
            self.e.log("system", f"Anti-fraudă: clipul lui @{c.creator} scos de pe ecrane ({reason}).", to=c.zone)

    def demo_event(self, clip_id: str, kind: str) -> ClipRecord:
        """Butoanele de demo din command center: viral, boți, șters după premiu."""
        c = self.clips[clip_id]
        if kind == "viral":
            c.virality *= 25
            c.likes += c.views * 0.5
        elif kind == "bots":
            c.views_prev = c.views
            c.views += 40000
            c.likes += 35
        elif kind == "deleted":
            c.public = False
        self._moderate()
        return c

    def wallet_for(self, device_id: str) -> list[WalletItem]:
        return list(self.wallet.get(device_id, {}).values())
