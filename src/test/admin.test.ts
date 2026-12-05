import { describe, expect, it } from "vitest";
import { cardQrUrl, generateCardId, isAdminEmail, QR_BASE_URL } from "@/lib/admin";

describe("admin rules", () => {
  it("defaults QR links to the published site", () => {
    expect(QR_BASE_URL).toBe("https://jddnfctags.lovable.app");
    expect(cardQrUrl(QR_BASE_URL, "TD4098")).toBe("https://jddnfctags.lovable.app/c/TD4098");
  });
  it("allows a future domain for new QR links", () => {
    expect(cardQrUrl("https://example.com/", "TD4098")).toBe("https://example.com/c/TD4098");
  });
  it("only the admin email gets in", () => {
    expect(isAdminEmail("devalgupta7840@gmail.com")).toBe(true);
    expect(isAdminEmail("someone@gmail.com")).toBe(false);
    expect(isAdminEmail(null)).toBe(false);
  });
  it("card IDs are 6 characters starting with the prefix", () => {
    for (let i = 0; i < 50; i++) {
      const id = generateCardId("TD");
      expect(id).toMatch(/^TD[A-Z0-9]{4}$/);
    }
  });
});
