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
