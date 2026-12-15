import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { usdCents, usdString, validBachsSignature } from "@/lib/bachs";

const secret = "whsec_test";
const body = '{"id":"evt_1","type":"collection.succeeded"}';
const sign = (ts: number, b = body) => createHmac("sha256", secret).update(`${ts}.${b}`).digest("hex");
const now = 1_800_000_000_000;
const t = now / 1000;

describe("bachs webhook signature", () => {
  it("accepts a good V2 signature", () => {
    expect(validBachsSignature(body, { v2: `t=${t},v1=${sign(t)}`, timestamp: null, signature: null }, secret, now)).toBe(true);
  });
  it("accepts any v1 during a secret rotation and the older header pair", () => {
    expect(validBachsSignature(body, { v2: `t=${t},v1=${"0".repeat(64)},v1=${sign(t)}`, timestamp: null, signature: null }, secret, now)).toBe(true);
    expect(validBachsSignature(body, { v2: null, timestamp: String(t), signature: sign(t) }, secret, now)).toBe(true);
  });
  it("refuses a changed body, wrong secret, old timestamp, or missing secret", () => {
    expect(validBachsSignature(body + " ", { v2: `t=${t},v1=${sign(t)}`, timestamp: null, signature: null }, secret, now)).toBe(false);
    expect(validBachsSignature(body, { v2: `t=${t},v1=${sign(t)}`, timestamp: null, signature: null }, "other", now)).toBe(false);
    expect(validBachsSignature(body, { v2: `t=${t - 301},v1=${sign(t - 301)}`, timestamp: null, signature: null }, secret, now)).toBe(false);
    expect(validBachsSignature(body, { v2: `t=${t},v1=${sign(t)}`, timestamp: null, signature: null }, "", now)).toBe(false);
    expect(validBachsSignature(body, { v2: null, timestamp: null, signature: null }, secret, now)).toBe(false);
  });
});

describe("naira to dollars", () => {
  it("rounds up to the cent and never goes under $1", () => {
    expect(usdCents(15_000_000, 1500)).toBe(10_000); // ₦150,000 at ₦1,500 = $100.00
    expect(usdCents(100_001, 1500)).toBe(100); // tiny order floors at $1.00
    expect(usdCents(1_000_001, 1500)).toBe(667); // 6.666.. rounds up
    expect(usdCents(5000, 0)).toBe(0);
    expect(usdString(667)).toBe("6.67");
  });
});
