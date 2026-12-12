"""Contractul dintre backend și ecrane (T02, D6).

Sursa unică: modelele de aici. FastAPI le publică la /openapi.json, iar web/lib/api-types.ts
se generează din ele cu `pnpm gen:api`. Formele oglindesc web/data/mockPulseData.ts (FE),
ca UI-ul să treacă de pe mock pe backend fără rescrieri.

Timpii reali sunt secunde Unix UTC. Timpul din simulare e un câmp separat, `sim_time` ("23:40").
"""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, Field

ZoneId = Literal["mainstage", "south_bar", "sponsor_arena", "underground"]  # D1
ZoneKind = Literal["stage", "bar", "activation"]
RewardType = Literal["fasttrack", "softdrink", "credits", "merch", "discount"]  # D2
Level = Literal["crowd", "normal", "free"]
ScanOutcome = Literal["valid", "wrong_zone", "used", "expired", "bad_signature", "duplicate", "revoked", "sold_out"]
QuestReward = Literal["softdrink", "merch", "credits"]  # doar non-alcoolice
ClipStatus = Literal["pending", "approved", "rejected"]

OfferId = Annotated[str, Field(pattern=r"^[a-z0-9]{8}$")]


class Zone(BaseModel):
    id: ZoneId
    name: str
    kind: ZoneKind
    capacity: int = Field(description="oameni care încap în zonă")
    occupancy: float = Field(ge=0, description="oameni / capacitate; peste 1 = depășire")
    people: int
    queue_minutes: int = Field(description="așteptarea estimată la barul zonei")
    queue_length: int
    level: Level
    served_per_min: float
    revenue_ron: int = Field(description="venit cumulat în seara asta")
    abandoned: int = Field(description="oameni care au renunțat la coadă, cumulat")


class Offer(BaseModel):
    offer_id: OfferId
    shown_at: ZoneId = Field(description="zona cu coadă, unde e ecranul")
    redeem_at: ZoneId = Field(description="zona liberă, singura unde se folosește")
    reward_type: RewardType
    title: str = Field(description="șablon fix (D12), niciodată text de LLM")
    walk_minutes: int
    stock: int = Field(description="rămase; ≤ capacitatea liberă din redeem_at")
    stock_total: int
    claimed: int
    claim_until: int = Field(description="se rotește la 30 s (D4)")
    expires_at: int
    code: str = Field(description="codul uman de pe cotor, ex. PLS-8F2K-41")
    payload: str = Field(description="string-ul semnat din QR (D2), rotația curentă")
    auto: bool = Field(description="creată de motor, nu de operator")


class DecisionEntry(BaseModel):
    id: int
    ts: int
    sim_time: str
    source: Literal["engine", "operator", "system"]
    from_zone: ZoneId | None = Field(default=None, alias="from")
    to: ZoneId | None = None
    offer_id: str | None = None
    text: str = Field(description="decizia din șablon, cu cifrele exacte")
    ai_text: str | None = Field(default=None, description="explicația scrisă de Claude (T19); se afișează cu eticheta „Generat de AI”")
    ai_model: str | None = None

    model_config = {"populate_by_name": True}


class Kpi(BaseModel):
    id: Literal[
        "saved_sales", "queue_mainstage", "sponsor_visits", "abandoned", "claims",
        "quest_visits", "ugc_clips", "ugc_views", "ugc_cpm", "forecast_error",
    ]
    label: str
    value: float
    unit: str


class BanditArm(BaseModel):
    """Ce a învățat bandit-ul despre o recompensă (T18). Doar pentru command center."""

    reward_type: RewardType
    accept_rate: float = Field(description="media Beta: cât din cei care văd oferta o acceptă")
    low: float
    high: float
    shown: int
    accepted: int
    offers: int
    cost_ron: float
    value_ron: float = Field(description="accept_rate × (coș mediu − cost), la coșul de 34 RON")
    within_margin: bool


class Quest(BaseModel):
    """Provocare video într-o zonă goală (T31). Textele sunt șabloane fixe."""

    quest_id: OfferId
    kind: Literal["flash", "daily"]
    zone: ZoneId = Field(description="zona goală unde se filmează și unde se folosește premiul")
    relieves: ZoneId | None = Field(description="zona cu coadă pe care o descarcă")
    linked_offer_id: str | None = Field(description="oferta lansată în același moment spre aceeași zonă")
    title: str
    prompt: str
    hashtag: str
    reward_type: QuestReward
    reward_label: str
    reward_ron: float = Field(description="costul estimat pentru organizator")
    slots: int
    slots_used: int
    starts_at: int
    ends_at: int
    active: bool
    auto: bool
    visits: int = Field(description="oameni aduși în zonă de quest (estimare din simulare)")
    clips: int
    views: int
    area: str | None = Field(
        default=None,
        description="zona din /app (entrance, main-stage, stage-b, food-court, chill-zone, home); doar la quest-urile zilnice",
    )
    format_tag: str | None = Field(default=None, description="formatul TikTok (POV, Montage...); doar la quest-urile zilnice")
    mode: Literal["festival", "home"] | None = Field(default=None, description="festival sau acasă (bilete); doar la quest-urile zilnice")
    difficulty: Literal["easy", "medium", "hard"] | None = Field(default=None, description="doar la quest-urile zilnice")
    milestones: list["Milestone"] | None = Field(
        default=None, description="scara de premii pe vizualizări: 4 trepte, prima = postat (clip aprobat)"
    )


class Milestone(BaseModel):
    """O treaptă din scara de premii a unui quest. Like-urile minime țin vizualizările cumpărate afară."""

    views: int
    min_likes: int
    reward_label: str
    reward_type: Literal["softdrink", "merch", "credits", "ticket"]
    sponsor: bool = False


class Clip(BaseModel):
    """Un clip trimis la un quest. Creatorii simulați sunt fictivi; din link păstrăm doar un hash."""

    clip_id: str
    quest_id: str
    zone: ZoneId
    creator: str = Field(description="handle fictiv sau ales de om în /app, fără @")
    device_id: str | None
    simulated: bool
    status: ClipStatus
    views: int
    likes: int
    views_prev: int = Field(description="vizualizări acum un minut de festival, pentru „viral acum”")
    public: bool = Field(description="false = șters sau făcut privat după trimitere")
    flag: str | None = Field(description="motivul anti-fraudă, dacă există")
    created_at: int
    unlocked: list[int] | None = Field(
        default=None, description="indicii treptelor deblocate din scara quest-ului (doar clipurile din /app, la quest-uri cu scară)"
    )


class ClipSubmit(BaseModel):
    device_id: str = Field(pattern=r"^[a-z0-9]{8}$")
    handle: str = Field(min_length=2, max_length=30, pattern=r"^[A-Za-z0-9._]+$")
    url: str = Field(max_length=300, description="nu se păstrează; doar hash-ul, pentru link duplicat")


class QuestCreate(BaseModel):
    zone: ZoneId
    minutes: int = Field(default=30, ge=5, le=120, description="minute de festival")
    reward_type: QuestReward | None = None
    slots: int = Field(default=50, ge=1, le=500)
    area: Literal["main-stage", "stage-b", "food-court", "chill-zone", "entrance"] | None = Field(
        default=None, description="zona din /app unde apare flash-ul; trebuie să fie pe aceeași zonă D1 ca `zone`"
    )


class ClipEvent(BaseModel):
    kind: Literal["viral", "bots", "deleted", "boost"]
    views: int = Field(default=0, ge=0, le=1_000_000, description="doar la boost: vizualizări adăugate, cu 5% like-uri")




class WalletItem(BaseModel):
    source: Literal["offer", "quest"]
    id: str
    title: str
    redeem_at: ZoneId
    voucher: str
    status: Literal["ready", "redeemed", "revoked"]


class ZoneForecast(BaseModel):
    """Prognoza pentru o zonă (T12), din modelul LightGBM."""

    zone: ZoneId
    queue_15: float = Field(description="coada estimată peste 15 minute de festival, în minute")
    queue_30: float
    occupancy_15: float
    occupancy_30: float


class State(BaseModel):
    now: int
    sim_time: str
    sim_minute: int = Field(description="minute de la 18:00")
    speed: float
    running: bool
    zones: list[Zone]
    offers: list[Offer]
    kpis: list[Kpi]
    walk_minutes: dict[str, int] = Field(description='cheie "mainstage>south_bar"')
    bandit: list[BanditArm] = Field(default_factory=list, description="T18, doar pentru command center")
    quests: list[Quest] = Field(default_factory=list, description="quest-urile active (T31)")
    forecast: list[ZoneForecast] = Field(default_factory=list, description="prognoza pe zone (T12)")


class Validation(BaseModel):
    """O scanare făcută de /scanner, trimisă la sincronizare (poate fi offline la momentul scanării)."""

    voucher: str = Field(description="V1.<device_id>.<payload> (D4)")
    scanner_id: str
    zone: ZoneId
    scanned_at: int
    local_outcome: ScanOutcome = Field(description="ce a decis scanner-ul offline")


class ValidationResult(BaseModel):
    offer_id: str | None
    device_id: str | None
    scanner_id: str
    outcome: ScanOutcome = Field(description="decizia serverului; `duplicate` = folosit și pe alt scanner")
    detail: str


class ValidationBatch(BaseModel):
    items: list[Validation]


class ManualOffer(BaseModel):
    redeem_at: ZoneId
    reward_type: RewardType
    limit: int = Field(default=50, ge=1, le=500)


class Jump(BaseModel):
    to: Literal["headliner", "underground_peak", "start"] | int = "headliner"


class Speed(BaseModel):
    speed: float = Field(ge=0, le=120)


class Override(BaseModel):
    zone: ZoneId
    occupancy: float = Field(ge=0, le=1)


class WsMessage(BaseModel):
    """Plicul tuturor mesajelor de pe /ws (D7)."""

    type: Literal[
        "state", "offer.created", "offer.rotated", "offer.expired", "validation", "decision", "sim.reset",
        "quest.created", "quest.expired", "clip.created", "clip.approved", "clip.flagged", "clips.views",
        "wallet.reward", "decision.explained",
    ]
    ts: int
    data: dict
