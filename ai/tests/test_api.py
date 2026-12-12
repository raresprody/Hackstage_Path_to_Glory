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
