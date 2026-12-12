from fastapi.testclient import TestClient

from pulse.api import app, engine


def test_state_offers_claim_validate_and_ws():
    with TestClient(app) as client:
        r = client.post("/sim/jump", json={"to": "headliner"})
        assert r.status_code == 200
        state = r.json()
        assert {z["id"] for z in state["zones"]} == {"mainstage", "south_bar", "sponsor_arena", "underground"}
        assert state["walk_minutes"]["mainstage>south_bar"] == 3

        r = client.post("/offers", json={"redeem_at": "south_bar", "reward_type": "softdrink", "limit": 30})
        assert r.status_code == 200, r.text
        offer = r.json()
        assert offer["payload"].startswith("P1." + offer["offer_id"] + ".")

        r = client.post(f"/offers/{offer['offer_id']}/claim", json={"device_id": "dv7k2m9q"})
        voucher = r.json()["voucher"]
        assert client.post(f"/offers/{offer['offer_id']}/claim", json={"device_id": "BAD"}).status_code == 422

        scan = {"voucher": voucher, "scanner_id": "bar-s1", "zone": "south_bar", "scanned_at": engine.now(), "local_outcome": "valid"}
        r = client.post("/validations", json={"items": [scan, scan | {"scanner_id": "bar-s2"}]})
        assert [x["outcome"] for x in r.json()] == ["valid", "duplicate"]

        assert client.get("/keys").json()["public_key"] == engine.signer.public_b64u
        assert client.get("/decisions").json()[0]["source"] in ("operator", "system", "engine")

        with client.websocket_connect("/ws") as ws:
            msg = ws.receive_json()
            assert msg["type"] == "state" and "zones" in msg["data"]

        assert client.delete(f"/offers/{offer['offer_id']}").json()["offer_id"] == offer["offer_id"]
        assert offer["offer_id"] not in [o["offer_id"] for o in client.get("/offers").json()]


def test_quest_endpoints():
    with TestClient(app) as client:
        client.post("/sim/jump", json={"to": "headliner"})
        r = client.post("/quests", json={"zone": "underground", "minutes": 20, "slots": 5})
        assert r.status_code == 200, r.text
        q = r.json()
        assert q["reward_type"] in ("softdrink", "merch", "credits")
        r = client.post(f"/quests/{q['quest_id']}/clips", json={"device_id": "ab12cd34", "handle": "test.user", "url": "https://example.test/x"})
        clip = r.json()
        assert clip["status"] == "pending" and "url" not in clip
        assert client.post(f"/quests/{q['quest_id']}/clips", json={"device_id": "ab12cd35", "handle": "other.user", "url": "https://example.test/x"}).status_code == 409
        assert client.post(f"/clips/{clip['clip_id']}/approve").json()["status"] == "approved"
        wallet = client.get("/wallet/ab12cd34").json()
        assert wallet[0]["source"] == "quest" and wallet[0]["voucher"].startswith("V1.ab12cd34.P1.")
        assert any(c["clip_id"] == clip["clip_id"] for c in client.get("/clips", params={"quest_id": q["quest_id"]}).json())
        assert client.post(f"/clips/{clip['clip_id']}/demo", json={"kind": "bots"}).json()["status"] == "rejected"
        assert client.get("/wallet/ab12cd34").json()[0]["status"] == "revoked"



def test_ladder_quest_over_http_approve_boost_and_clip_filter():
    with TestClient(app) as client:
        client.post("/sim/reset")
        q = next(x for x in client.get("/quests").json() if x["kind"] == "daily" and x["difficulty"] == "easy")
        assert len(q["milestones"]) == 4 and q["milestones"][1]["min_likes"] > 0
        c = client.post(f"/quests/{q['quest_id']}/clips", json={"device_id": "dv7k2m9q", "handle": "ana.test", "url": "https://example.test/v/9"}).json()
        assert client.post(f"/clips/{c['clip_id']}/approve", json={}).status_code == 200
        r = client.post(f"/clips/{c['clip_id']}/demo", json={"kind": "boost", "views": 25000})
        assert r.status_code == 200, r.text
        [mine] = client.get("/clips", params={"status": "all", "device_id": "dv7k2m9q"}).json()
        assert mine["status"] == "approved" and mine["unlocked"] == [0, 1, 2]
        ids = [w["id"] for w in client.get("/wallet/dv7k2m9q").json()]
        assert sorted(i for i in ids if i.startswith(q["quest_id"])) == [f"{q['quest_id']}-m{k}" for k in range(3)]
