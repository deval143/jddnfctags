import { describe, expect, it } from "vitest";
import { MAX_QUANTITY, PRODUCTS, orderAmount } from "@/lib/products";

describe("order rules", () => {
  it("prices an order from the catalog, not from the buyer", () => {
    expect(orderAmount("Google Review Card", 2)).toBe(998);
    expect(orderAmount("QR Standee", 3)).toBe(1947);
    expect(orderAmount("Digital Business Card", 1)).toBe(799);
  });

  it("refuses unknown products and impossible quantities", () => {
    expect(orderAmount("Free Card", 1)).toBeNull();
    expect(orderAmount("Google Review Card", 0)).toBeNull();
    expect(orderAmount("Google Review Card", MAX_QUANTITY + 1)).toBeNull();
    expect(orderAmount("Google Review Card", 1.5)).toBeNull();
    expect(orderAmount("Google Review Card", -3)).toBeNull();
  });

  it("keeps every catalog price positive", () => {
    for (const p of PRODUCTS) expect(p.price).toBeGreaterThan(0);
  });
});

import { canSubmitPayment, PAYMENT_REF_PATTERN } from "@/lib/payment";
describe("manual payment", () => {
  it("customer can submit a reference only when unpaid or rejected", () => {
    expect(canSubmitPayment("pending")).toBe(true);
    expect(canSubmitPayment("rejected")).toBe(true);
    expect(canSubmitPayment("awaiting_approval")).toBe(false);
    expect(canSubmitPayment("paid")).toBe(false);
  });
  it("validates UTR format", () => {
    expect(PAYMENT_REF_PATTERN.test("412345678901")).toBe(true);
    expect(PAYMENT_REF_PATTERN.test("12 3")).toBe(false);
  });
});
