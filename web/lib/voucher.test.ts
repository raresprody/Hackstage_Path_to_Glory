// D3: aceleași rezultate ca backend-ul pe docs/test-vectors.json.  Rulare: pnpm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkVoucher, parsePayload, parseVoucher, usedKey, verifyPayload } from "./voucher.ts";

const tv = JSON.parse(readFileSync(new URL("../../docs/test-vectors.json", import.meta.url), "utf8"));

test("payload-ul semnat se verifică și dă câmpurile", async () => {
  const f = await verifyPayload(tv.payload, tv.public_key_b64u);
  assert.deepEqual(f, tv.fields);
});

test("cazurile must_fail pică", async () => {
  for (const c of tv.must_fail) assert.equal(await verifyPayload(c.payload, tv.public_key_b64u), null, c.case);
});

test("voucherul se desface ca pe server", () => {
  assert.deepEqual(parseVoucher(tv.voucher), { device_id: "dv7k2m9q", payload: tv.payload });
  assert.equal(parseVoucher("V2." + tv.voucher.slice(3)), null);
  assert.equal(parsePayload("P1.a.b"), null);
});

test("scanner-ul: valid, altă zonă, expirat, folosit", async () => {
  const o = { publicKey: tv.public_key_b64u, now: tv.fields.expires_at - 10 };
  assert.equal((await checkVoucher(tv.voucher, { ...o, zone: "south_bar" })).outcome, "valid");
  assert.equal((await checkVoucher(tv.voucher, { ...o, zone: "underground" })).outcome, "wrong_zone");
  assert.equal((await checkVoucher(tv.voucher, { ...o, zone: "south_bar", now: tv.fields.expires_at + 61 })).outcome, "expired");
  assert.equal((await checkVoucher(tv.voucher, { ...o, zone: "south_bar", now: tv.fields.expires_at + 59 })).outcome, "valid");
  const used = new Set([usedKey("k3m9x2qa", "dv7k2m9q")]);
  assert.equal((await checkVoucher(tv.voucher, { ...o, zone: "south_bar", used })).outcome, "used");
  assert.equal((await checkVoucher("nimic", { ...o, zone: "south_bar" })).outcome, "bad_signature");
  const forged = tv.voucher.replace("south_bar", "underground");
  assert.equal((await checkVoucher(forged, { ...o, zone: "underground" })).outcome, "bad_signature");
});
