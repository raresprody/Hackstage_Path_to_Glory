import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyView, offerShownAt, reduce } from "./reducer.ts";
import { frameIndex, messagesBetween, seekMessages, type Scenario } from "./scenario.ts";
import { verifyPayload } from "./voucher.ts";

const sc: Scenario = JSON.parse(readFileSync(new URL("../public/demo/scenario.json", import.meta.url), "utf8"));

test("reluarea serii offline dă o stare completă, cu ofertă pe ecranul de la coadă", () => {
  const i = frameIndex(sc, 301);
  let v = emptyView("demo");
  for (const m of seekMessages(sc, i, 1797107400, 10)) v = reduce(v, m);
  assert.equal(v.state?.sim_time, "23:01");
  assert.equal(v.state?.zones.length, 4);
  assert.ok(v.decisions.length > 0 && v.decisions[0].sim_time <= "23:01");
  assert.ok(offerShownAt(v, "mainstage"));
  for (const m of messagesBetween(sc, i, i + 1, 1797107406, 10)) v = reduce(v, m);
  assert.equal(v.state?.sim_minute, sc.frames[i + 1].m);
});

test("ofertele din scenariu sunt semnate cu cheia de demo", async () => {
  assert.ok(await verifyPayload(sc.offers[0].payload, sc.public_key_b64u));
});

test("mesajele live actualizează oferte, explicații și clipuri", () => {
  let v = emptyView("live");
  for (const m of seekMessages(sc, frameIndex(sc, 301), 0, 10)) v = reduce(v, m);
  const o = offerShownAt(v, "mainstage")!;
  v = reduce(v, { type: "offer.rotated", ts: 1, data: { ...o, payload: "nou" } });
  assert.equal(offerShownAt(v, "mainstage")!.payload, "nou");
  v = reduce(v, { type: "offer.expired", ts: 2, data: { offer_id: o.offer_id, reason: "time", claimed: 1 } });
  assert.equal(offerShownAt(v, "mainstage"), null);
  const d = v.decisions[0];
  v = reduce(v, { type: "decision.explained", ts: 3, data: { id: d.id, ai_text: "explicat", ai_model: "claude-opus-5-5", label: "Generat de AI" } });
  assert.equal(v.decisions[0].ai_text, "explicat");
  v = reduce(v, { type: "sim.reset", ts: 4, data: { sim_time: "18:00" } });
  assert.equal(v.decisions.length, 0);
});
