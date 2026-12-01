import { describe, expect, it } from "vitest";
import { maskEmail, normalizeCardId, URL_PATTERN } from "@/lib/cards";

describe("cards rules", () => {
  it("masks the owner's email", () => {
    expect(maskEmail("devalgupta@gmail.com")).toBe("de*******a@gmail.com");
    expect(maskEmail("devalgupta@gmail.com")).not.toContain("devalgupta");
  });
  it("normalizes card ids", () => expect(normalizeCardId(" qb4098 ")).toBe("QB4098"));
  it("accepts https and upi links only", () => {
    expect(URL_PATTERN.test("upi://pay?pa=a@upi")).toBe(true);
    expect(URL_PATTERN.test("javascript:alert(1)")).toBe(false);
  });
});
