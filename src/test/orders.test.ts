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

import { hasBankDetails, PAYMENT_DETAILS, PAYMENT_REF_PATTERN, PAYMENT_STATUSES, upiPayLink } from "@/lib/payment";
import { orderSchema, trackingSchema, normalizePhone } from "@/lib/order-rules";
describe("manual payment", () => {
  it("uses only pending approval, approved and rejected states", () => {
    expect(PAYMENT_STATUSES).toEqual(["pending_approval", "approved", "rejected"]);
  });
  it("validates UTR format", () => {
    expect(PAYMENT_REF_PATTERN.test("412345678901")).toBe(true);
    expect(PAYMENT_REF_PATTERN.test("12 3")).toBe(false);
  });
});

const checkout = { product: "Google Review Card", quantity: 2, customerName: "Approval Test", customerEmail: "buyer@example.com", phone: "9876543210", shippingAddress: "123 Test Street", city: "Delhi", state: "Delhi", pincode: "110001", utrNumber: "412345678901" };
describe("approval checkout", () => {
  it("requires a UTR before accepting an order", () => {
    expect(orderSchema.safeParse(checkout).success).toBe(true);
    expect(orderSchema.safeParse({ ...checkout, utrNumber: "" }).success).toBe(false);
  });
  it("requires city, state and six-digit Indian pincode", () => {
    expect(orderSchema.safeParse({ ...checkout, city: "" }).success).toBe(false);
    expect(orderSchema.safeParse({ ...checkout, state: "" }).success).toBe(false);
    expect(orderSchema.safeParse({ ...checkout, pincode: "11000" }).success).toBe(false);
    expect(orderSchema.safeParse({ ...checkout, pincode: "110001" }).success).toBe(true);
  });
  it("requires both phone and UTR to track, not wildcard searches", () => {
    expect(normalizePhone("+91 98765-43210")).toBe("919876543210");
    expect(trackingSchema.safeParse({ phone: "9876543210", utrNumber: "412345678901" }).success).toBe(true);
    expect(trackingSchema.safeParse({ phone: "9876543210" }).success).toBe(false);
    expect(trackingSchema.safeParse({ utrNumber: "412345678901" }).success).toBe(false);
    expect(trackingSchema.safeParse({ phone: "9876543210", utrNumber: "%12345" }).success).toBe(false);
  });
});

describe("payee details", () => {
  it("shows the owner's real UPI ID at checkout", () => {
    expect(PAYMENT_DETAILS.upiId).toBe("devalgupta80@kotakbank");
    expect(upiPayLink(998, "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee")).toContain("pa=devalgupta80%40kotakbank");
  });
  it("hides bank transfer until real account details are added", () => {
    expect(hasBankDetails()).toBe(false);
  });
});
