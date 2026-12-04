import QRCode from "qrcode";
import { cardQrUrl } from "./admin";
import { qrSheetLayout } from "./qr-layout";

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

/** A4 sheets with a count-fitted grid, printable margins and centred labels. */
export async function buildPdf(ids: string[], base: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const { cols, cellW, cellH, qr, margin, perPage } = qrSheetLayout(ids.length);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!id) continue;
    if (i > 0 && i % perPage === 0) doc.addPage();
    const k = i % perPage, x = margin + (k % cols) * cellW, y = margin + Math.floor(k / cols) * cellH;
    const top = y + (cellH - qr - 10) / 2;
    doc.addImage(await qrDataUrl(cardQrUrl(base, id)), "PNG", x + (cellW - qr) / 2, top, qr, qr);
    doc.setFont("courier", "bold"); doc.setFontSize(Math.min(14, (cellW - 6) / (id.length * 0.6) * 2.834));
    doc.text(id, x + cellW / 2, top + qr + 7, { align: "center" });
  }
  return doc.output("blob");
}

/** One PNG with every QR in a grid. */
export async function buildPng(ids: string[], base: string) {
  if (!ids.length) throw new Error("Select at least one card");
  const cols = Math.min(12, Math.ceil(Math.sqrt(ids.length * 210 / 297))), cell = 340, qr = 280;
  const rowsN = Math.ceil(ids.length / cols);
  const c = document.createElement("canvas");
  c.width = cols * cell; c.height = rowsN * cell;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Couldn't create QR image");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#000"; ctx.font = "bold 34px monospace"; ctx.textAlign = "center";
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!id) continue;
    const img = new Image(); img.src = await qrDataUrl(cardQrUrl(base, id)); await img.decode();
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
    ctx.drawImage(img, x + (cell - qr) / 2, y + 12, qr, qr);
    ctx.fillText(id, x + cell / 2, y + 326, cell - 24);
  }
  return new Promise<Blob>((resolve, reject) => c.toBlob((b) => b ? resolve(b) : reject(new Error("Couldn't export QR image")), "image/png"));
}
