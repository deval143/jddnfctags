import { describe, expect, it } from "vitest";
import { cardQrUrl, generateCardId, isAdminEmail, QR_BASE_URL } from "@/lib/admin";

describe("admin rules", () => {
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
