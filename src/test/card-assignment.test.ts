import { describe, expect, it } from "vitest";
import { assignmentTotal, canUnassignCard } from "@/lib/card-assignment";
import { qrSheetLayout } from "@/lib/qr-layout";

describe("order assignment quantity", () => {
  it("counts existing assignments toward the purchased quantity", () => {
    const quantity = 2;
    expect(assignmentTotal(["TD0001"], ["TD0002"]) <= quantity).toBe(true);
    expect(assignmentTotal(["TD0001"], ["TD0002", "TD0003"]) <= quantity).toBe(false);
  });
  it("does not count repeated Card IDs as extra assignments", () => {
    expect(assignmentTotal(["TD0001"], ["td0001", "TD0002", "TD0002"])).toBe(2);
  });
  it("only unused, unowned cards can be returned to stock", () => {
    expect(canUnassignCard({ is_activated: false, user_id: null })).toBe(true);
    expect(canUnassignCard({ is_activated: true, user_id: null })).toBe(false);
    expect(canUnassignCard({ is_activated: false, user_id: "owner" })).toBe(false);
  });
});

describe("QR sheet bounds", () => {
  it("fits all QR codes and their labels inside A4 printable margins", () => {
    for (const count of [1, 2, 3, 7, 19, 20, 21, 500]) {
      const l = qrSheetLayout(count);
      expect(l.margin).toBe(10);
      expect(l.qr + 8).toBeLessThanOrEqual(l.cellW);
      expect(l.qr + 16).toBeLessThanOrEqual(l.cellH);
      expect(l.cols * l.cellW + 2 * l.margin).toBeCloseTo(210);
      expect(l.rows * l.cellH + 2 * l.margin).toBeCloseTo(297);
      expect(l.perPage).toBeGreaterThanOrEqual(Math.min(count, 20));
    }
  });
});