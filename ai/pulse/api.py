"""API-ul Pulse: FastAPI + WebSocket (T04, D6, D7, D8).

Pornire locală:  uv run uvicorn pulse.api:app --reload --port 8000
Variabile:
  PULSE_SIGNING_KEY   cheia privată Ed25519, 32 bytes base64url (fără ea: cheie efemeră)
  PULSE_ADMIN_TOKEN   protejează /sim/* și crearea/oprirea ofertelor (header X-Pulse-Admin)
  SIM_SPEED           minute de festival pe minut real (implicit 10, D8)
  SIM_SEED            seed-ul simulării (implicit 7)
  SIM_START           minutul de pornire: număr, "start", "headliner" sau "underground_peak"
  SIM_LOOP_END        opțional: minutul (de la 18:00) la care seara se reia de la SIM_START,
                      ca demo-ul să rămână în fereastra cu cozi (ex. 380 = 00:20)
  PULSE_CORS_ORIGINS  listă separată prin virgulă (implicit *)
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import time
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .engine import Engine, OfferError
from .explain import Explainer
from .models import (
    Clip,
    ClipEvent,
    ClipSubmit,
    DecisionEntry,
    Quest,
    QuestCreate,
    WalletItem,
    Jump,
    ManualOffer,
    Offer,
    Override,
    Speed,
    State,
    ValidationBatch,
    ValidationResult,
    WsMessage,
)
from .signing import Signer
from .sim import FestivalSim
from .zones import JUMPS, NIGHT_MINUTES

log = logging.getLogger("pulse.api")
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

ADMIN_TOKEN = os.environ.get("PULSE_ADMIN_TOKEN")
TICK_POLL = 0.25


def make_engine() -> Engine:
    engine = Engine(
        FestivalSim(seed=int(os.environ.get("SIM_SEED", "7"))),
        Signer.from_env(),
        speed=float(os.environ.get("SIM_SPEED", "10")),
    )
    restart(engine)
    engine.drain()
    return engine


LOOP_END = min(NIGHT_MINUTES - 1, int(os.environ.get("SIM_LOOP_END") or NIGHT_MINUTES - 1))


def restart(engine: Engine) -> None:
    """Pornește seara de la SIM_START (la pornirea serverului și după ce se termină noaptea)."""
    engine.reset()
    start = os.environ.get("SIM_START", "0")
    if start != "0":
        engine.jump(start if start in JUMPS else int(start))


class Hub:
    """Clienții WebSocket conectați. Un client lent sau mort nu blochează pe ceilalți."""

    def __init__(self):
        self.clients: set[WebSocket] = set()

    async def send(self, ws: WebSocket, type_: str, data: dict) -> bool:
        msg = WsMessage(type=type_, ts=int(time.time()), data=data).model_dump_json()
        try:
            await asyncio.wait_for(ws.send_text(msg), timeout=2)
            return True
        except Exception:
            return False

    async def broadcast(self, messages: list[tuple[str, dict]]) -> None:
        if not messages or not self.clients:
            return
        dead = set()
        for ws in list(self.clients):
            for type_, data in messages:
                if not await self.send(ws, type_, data):
                    dead.add(ws)
                    break
        self.clients -= dead


engine = make_engine()
hub = Hub()
lock = asyncio.Lock()


async def runner() -> None:
    next_tick = time.monotonic()
    while True:
        await asyncio.sleep(TICK_POLL)
        async with lock:
            now = time.monotonic()
            if engine.running and engine.speed > 0 and now >= next_tick:
                engine.tick()
                next_tick = now + 60 / engine.speed
                if engine.sim.minute >= LOOP_END:
                    log.info("Seara a ajuns la SIM_LOOP_END, repornesc simularea de la SIM_START.")
                    restart(engine)
            engine.rotate()
            messages = engine.drain()
        await hub.broadcast(messages)


@contextlib.asynccontextmanager
async def lifespan(_: FastAPI):
    if engine.signer.ephemeral:
        log.warning("Cheie de semnare efemeră: setează PULSE_SIGNING_KEY pe server.")
    if not ADMIN_TOKEN:
        log.warning("PULSE_ADMIN_TOKEN lipsește: comenzile de admin sunt deschise.")
    engine.explainer = Explainer(
        on_ready=lambda e: engine.emit(
            "decision.explained", {"id": e.id, "ai_text": e.ai_text, "ai_model": e.ai_model, "label": "Generat de AI"}
        )
    )
    engine.explainer.start()
    tasks = [asyncio.create_task(runner()), asyncio.create_task(engine.explainer.run())]
    yield
    for t in tasks:
        t.cancel()
    engine.explainer.save()


app = FastAPI(title="Nibiru Pulse API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("PULSE_CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


def admin(x_pulse_admin: Annotated[str | None, Header()] = None) -> None:
    if ADMIN_TOKEN and x_pulse_admin != ADMIN_TOKEN:
        raise HTTPException(401, "Lipsește sau e greșit header-ul X-Pulse-Admin.")


Admin = Depends(admin)


async def flush() -> None:
    await hub.broadcast(engine.drain())


# ---------- citire ----------


class Health(BaseModel):
    ok: bool
    sim_time: str
    clients: int
    ephemeral_key: bool
    explanations: dict[str, int | bool] = Field(default_factory=dict, description="T19: activ, din cache, apeluri, respinse")


@app.get("/health")
def health() -> Health:
    ex = engine.explainer
    return Health(
        ok=True,
        sim_time=engine.state().sim_time,
        clients=len(hub.clients),
        ephemeral_key=engine.signer.ephemeral,
        explanations=({"enabled": ex.enabled, "cached": len(ex.cache)} | ex.stats) if ex else {},
    )


class PublicKey(BaseModel):
    alg: str = "Ed25519"
    public_key: str = Field(description="32 bytes, base64url fără padding")
    ephemeral: bool


@app.get("/keys")
def keys() -> PublicKey:
    """Cheia publică pentru scanner (D3). Cheia privată nu iese niciodată de pe server."""
    return PublicKey(public_key=engine.signer.public_b64u, ephemeral=engine.signer.ephemeral)


@app.get("/state")
def state() -> State:
    return engine.state()


@app.get("/offers")
def offers(include_expired: bool = False) -> list[Offer]:
    items = engine.offers.values() if include_expired else engine.active_offers()
    return [o.to_model() for o in items]


@app.get("/offers/{offer_id}")
def offer(offer_id: str) -> Offer:
    o = engine.offers.get(offer_id)
    if o is None:
        raise HTTPException(404, "Oferta nu există.")
    return o.to_model()


@app.get("/decisions")
def decisions(limit: int = 50) -> list[DecisionEntry]:
    return list(engine.decisions)[:limit]


# ---------- telefoane și scanere ----------


class ClaimRequest(BaseModel):
    device_id: str = Field(pattern=r"^[a-z0-9]{8}$")


class ClaimResponse(BaseModel):
    voucher: str = Field(description="V1.<device_id>.<payload> (D4)")
    offer: Offer


@app.post("/offers/{offer_id}/claim")
async def claim(offer_id: str, body: ClaimRequest) -> ClaimResponse:
    async with lock:
        try:
            o, voucher = engine.claim(offer_id, body.device_id)
        except KeyError:
            raise HTTPException(404, "Oferta nu există.")
        except OfferError as e:
            raise HTTPException(409, str(e))
        result = ClaimResponse(voucher=voucher, offer=o.to_model())
    await flush()
    return result


@app.post("/validations")
async def validations(batch: ValidationBatch) -> list[ValidationResult]:
    """Scanările făcute de /scanner, trimise la sincronizare (pot fi făcute offline)."""
    async with lock:
        out = [engine.validate(v.voucher, v.scanner_id, v.zone, v.scanned_at) for v in batch.items]
    await flush()
    return out


# ---------- operator (admin) ----------


@app.post("/offers", dependencies=[Admin])
async def create_offer(body: ManualOffer) -> Offer:
    async with lock:
        try:
            o = engine.manual(body.redeem_at, body.reward_type, body.limit)
        except OfferError as e:
            raise HTTPException(409, str(e))
        result = o.to_model()
    await flush()
    return result


@app.delete("/offers/{offer_id}", dependencies=[Admin])
async def stop_offer(offer_id: str) -> Offer:
    async with lock:
        try:
            result = engine.stop(offer_id).to_model()
        except KeyError:
            raise HTTPException(404, "Oferta nu există.")
    await flush()
    return result


class Autopilot(BaseModel):
    on: bool


@app.post("/sim/autopilot", dependencies=[Admin])
async def autopilot(body: Autopilot) -> State:
    async with lock:
        engine.autopilot = body.on
        engine.log("operator", "Autopilot pornit." if body.on else "Autopilot oprit, control manual.")
        result = engine.state()
    await flush()
    return result


@app.post("/sim/reset", dependencies=[Admin])
async def reset() -> State:
    async with lock:
        engine.reset()
        result = engine.state()
    await flush()
    return result


@app.post("/sim/jump", dependencies=[Admin])
async def jump(body: Jump) -> State:
    async with lock:
        engine.jump(body.to)
        result = engine.state()
    await flush()
    return result


@app.post("/sim/speed", dependencies=[Admin])
async def speed(body: Speed) -> State:
    async with lock:
        engine.speed = body.speed
        engine.running = body.speed > 0
        result = engine.state()
    await flush()
    return result


@app.post("/sim/override", dependencies=[Admin])
async def override(body: Override) -> State:
    async with lock:
        engine.override(body.zone, body.occupancy)
        result = engine.state()
    await flush()
    return result


# ---------- quest-uri și clipuri (T31, T22) ----------


@app.get("/quests")
def quests(include_inactive: bool = False) -> list[Quest]:
    return engine.quests.quest_models(include_inactive)


@app.get("/clips")
def clips(
    status: str | None = "approved", quest_id: str | None = None, device_id: str | None = None, limit: int = 30
) -> list[Clip]:
    """Pentru billboard: implicit doar clipurile aprobate, cele mai văzute primele."""
    items = [
        c
        for c in engine.quests.clip_list()
        if (status is None or status == "all" or c.status == status)
        and (quest_id is None or c.quest_id == quest_id)
        and (device_id is None or c.device_id == device_id)
    ]
    items.sort(key=lambda c: c.views, reverse=True)
    return [c.to_model() for c in items[:limit]]


@app.post("/quests/{quest_id}/clips")
async def submit_clip(quest_id: str, body: ClipSubmit) -> Clip:
    """Clip trimis din /app. Link-ul nu se păstrează, doar hash-ul lui."""
    async with lock:
        try:
            result = engine.quests.submit(quest_id, body.device_id, body.handle, body.url).to_model()
        except KeyError:
            raise HTTPException(404, "Quest-ul nu există.")
        except ValueError as e:
            raise HTTPException(409, str(e))
    await flush()
    return result


@app.get("/wallet/{device_id}")
def wallet(device_id: str) -> list[WalletItem]:
    return engine.wallet(device_id)


@app.post("/quests", dependencies=[Admin])
async def create_quest(body: QuestCreate) -> Quest:
    async with lock:
        q = engine.quests.create(body.zone, body.minutes, body.reward_type, body.slots, auto=False, area=body.area)
        engine.log("operator", f"Flash quest lansat manual la {q.zone}: {body.minutes} min, {body.slots} premii.", to=q.zone)
        result = q.to_model(engine.quests.clip_list())
    await flush()
    return result


@app.delete("/quests/{quest_id}", dependencies=[Admin])
async def stop_quest(quest_id: str) -> Quest:
    async with lock:
        try:
            q = engine.quests.stop(quest_id, "oprit de operator")
        except KeyError:
            raise HTTPException(404, "Quest-ul nu există.")
        result = q.to_model(engine.quests.clip_list())
    await flush()
    return result


def _clip_action(clip_id: str, fn) -> Clip:
    try:
        return fn(clip_id).to_model()
    except KeyError:
        raise HTTPException(404, "Clipul nu există.")


@app.post("/clips/{clip_id}/approve", dependencies=[Admin])
async def approve_clip(clip_id: str) -> Clip:
    async with lock:
        result = _clip_action(clip_id, engine.quests.approve)
    await flush()
    return result


@app.post("/clips/{clip_id}/reject", dependencies=[Admin])
async def reject_clip(clip_id: str) -> Clip:
    async with lock:
        result = _clip_action(clip_id, engine.quests.reject)
    await flush()
    return result


@app.post("/clips/{clip_id}/demo", dependencies=[Admin])
async def clip_demo(clip_id: str, body: ClipEvent) -> Clip:
    """Butoanele de demo: viral, boți, șters după premiu."""
    async with lock:
        result = _clip_action(clip_id, lambda cid: engine.quests.demo_event(cid, body.kind, body.views))
    await flush()
    return result


# ---------- WebSocket ----------


@app.websocket("/ws")
async def ws(socket: WebSocket) -> None:
    """Mesaje {type, ts, data} (D7). La conectare: `state` cu tot ce trebuie ca ecranul să se deseneze."""
    await socket.accept()
    hub.clients.add(socket)
    try:
        await hub.send(socket, "state", engine.state().model_dump(by_alias=True))
        while True:
            await socket.receive_text()  # clienții nu trimit nimic; ținem conexiunea deschisă
    except WebSocketDisconnect:
        pass
    finally:
        hub.clients.discard(socket)
