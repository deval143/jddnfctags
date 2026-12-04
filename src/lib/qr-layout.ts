/** Millimetres; shared geometry keeps codes and labels inside printable margins. */
export function qrSheetLayout(count: number) {
  if (!Number.isInteger(count) || count < 1) throw new Error("Select at least one card");
  const n = Math.min(count, 20);
  const margin = 10, width = 210, height = 297;
  const cols = Math.ceil(Math.sqrt(n * (width / height)));
  const rows = Math.ceil(n / cols);
  const cellW = (width - margin * 2) / cols;
  const cellH = (height - margin * 2) / rows;
  const qr = Math.min(cellW - 8, cellH - 16);
  return { width, height, margin, cols, rows, cellW, cellH, qr, perPage: cols * rows };
}