import { describe, expect, it } from "vitest";
import { assignCardsSchema, canEditPayment, shippingSchema } from "@/lib/order-rules";

const id = "00000000-0000-4000-8000-000000000000";
describe("admin manual tools rules", () => {
  it("customers can edit payment only before approval", () => {
    expect(canEditPayment("pending_approval")).toBe(true);
    expect(canEditPayment("rejected")).toBe(true);
    expect(canEditPayment("approved")).toBe(false);
  });
  it("tracking link must be https", () => {
    expect(shippingSchema.safeParse({ orderId: id, trackingLink: "javascript:alert(1)" }).success).toBe(false);
    expect(shippingSchema.safeParse({ orderId: id, trackingLink: "http://x.com" }).success).toBe(false);
    expect(shippingSchema.safeParse({ orderId: id, trackingLink: "https://track.in/1", shippingDate: "2026-12-03" }).success).toBe(true);
  });
  it("manual card IDs are uppercased and validated", () => {
    expect(assignCardsSchema.parse({ orderId: id, cardIds: ["td84k2"] }).cardIds).toEqual(["TD84K2"]);
    expect(assignCardsSchema.safeParse({ orderId: id, cardIds: ["bad id!"] }).success).toBe(false);
  });
});
