/** True when the bytes really are the claimed image format (magic-byte check). */
export function matchesImageType(b: Uint8Array, type: "image/jpeg" | "image/png" | "image/webp") {
  const at = (sig: number[], off = 0) => sig.every((v, i) => b[off + i] === v);
  if (type === "image/jpeg") return at([0xff, 0xd8, 0xff]);
  if (type === "image/png") return at([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return at([0x52, 0x49, 0x46, 0x46]) && at([0x57, 0x45, 0x42, 0x50], 8);
}
