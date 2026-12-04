import { describe, expect, it } from "vitest";
import { matchesImageType } from "@/lib/image-bytes";
describe("product photo uploads", () => {
  it("accepts a real PNG", () => expect(matchesImageType(new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0]), "image/png")).toBe(true));
  it("rejects HTML claiming to be a PNG", () => expect(matchesImageType(new TextEncoder().encode("<html><script>"), "image/png")).toBe(false));
  it("rejects a JPEG claimed as WebP", () => expect(matchesImageType(new Uint8Array([0xff,0xd8,0xff,0,0,0,0,0,0,0,0,0]), "image/webp")).toBe(false));
});
