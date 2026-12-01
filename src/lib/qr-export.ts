import QRCode from "qrcode";
import { cardQrUrl } from "./admin";

export async function qrDataUrl(url: string) {
  return QRCode.toDataURL(url, { margin: 1, width: 400, errorCorrectionLevel: "M" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function buildCsv(ids: string[], base: string) {
  return new Blob(["card_id,qr_url\n" + ids.map((id) => `${id},${cardQrUrl(base, id)}`).join("\n") + "\n"], { type: "text/csv;charset=utf-8" });
}

/** A4 sheet, 4 x 5 grid, card ID under each QR. */
export async function buildPdf(ids: string[], base: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const cols = 4, rows = 5, cellW = 210 / cols, cellH = 297 / rows, qr = 38;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i]!;
    if (i > 0 && i % (cols * rows) === 0) doc.addPage();
    const k = i % (cols * rows), x = (k % cols) * cellW, y = Math.floor(k / cols) * cellH;
    doc.addImage(await qrDataUrl(cardQrUrl(base, id)), "PNG", x + (cellW - qr) / 2, y + 8, qr, qr);
    doc.setFont("courier", "bold"); doc.setFontSize(14);
    doc.text(id, x + cellW / 2, y + 8 + qr + 7, { align: "center" });
  }
  return doc.output("blob");
}

/** One PNG with every QR in a grid. */
export async function buildPng(ids: string[], base: string) {
  const cols = 6, cell = 300, qr = 240, labelH = 50;
  const rowsN = Math.ceil(ids.length / cols);
  const c = document.createElement("canvas");
  c.width = cols * cell; c.height = rowsN * (cell + labelH);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#000"; ctx.font = "bold 34px monospace"; ctx.textAlign = "center";
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i]!;
    const img = new Image(); img.src = await qrDataUrl(cardQrUrl(base, id)); await img.decode();
    const x = (i % cols) * cell, y = Math.floor(i / cols) * (cell + labelH);
    ctx.drawImage(img, x + (cell - qr) / 2, y + 20, qr, qr);
    ctx.fillText(id, x + cell / 2, y + 20 + qr + 40);
  }
  return new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/png"));
}
