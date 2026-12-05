import { describe, expect, it } from "vitest";
import { buildOrdersExcel, buildOrdersPdf, orderExportValues, selectedOrders, type ExportOrder } from "@/lib/order-export";

const order: ExportOrder = {
  id: "order-a", created_at: "2026-12-05T05:00:00Z", customer_name: "=1+1", customer_email: "buyer@example.com",
  phone: "0987654321", phone_normalized: "0987654321", shipping_address: "10 Market Road", city: "Delhi",
  state: "Delhi", pincode: "001234", product: "NFC Card", quantity: 2, amount: 998, payment_method: "upi",
  payment_status: "approved", utr_number: "001234567890", payment_reference: null, payment_reviewed_at: null,
  payment_submitted_at: null, assigned_card_ids: ["TD4098", "TD4099"], courier_name: "Courier",
  tracking_number: "00042", shipping_date: "2026-12-05", tracking_link: "https://example.com/track",
  delivered_at: null,
};

function readBlob(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => reader.result instanceof ArrayBuffer ? resolve(reader.result) : reject(new Error("Expected bytes"));
    reader.readAsArrayBuffer(blob);
  });
}

describe("selected order exports", () => {
  it("exports only selected current orders, ignoring deleted and unchecked IDs", () => {
    expect(selectedOrders([order, { ...order, id: "order-b" }], new Set(["order-a", "deleted"]))).toEqual([order]);
    expect(selectedOrders([order], new Set())).toEqual([]);
  });
  it("includes assigned Card IDs and shipping details", () => {
    const values = orderExportValues(order);
    expect(values[16]).toBe("TD4098, TD4099");
    expect(values[18]).toBe("00042");
    expect(values[20]).toBe("https://example.com/track");
    expect(values[21]).toBe("Shipped");
  });
  it("creates a real Excel workbook with numeric amounts and literal identifiers", async () => {
    const { default: ExcelJS } = await import("exceljs");
    const blob = await buildOrdersExcel([order]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await readBlob(blob));
    const sheet = workbook.getWorksheet("Orders");
    expect(sheet?.rowCount).toBe(2);
    expect(sheet?.getCell("A2").value).toBe("#ORDER-A");
    expect(sheet?.getCell("C2").value).toBe("=1+1");
    expect(sheet?.getCell("E2").value).toBe("0987654321");
    expect(sheet?.getCell("L2").value).toBe(998);
    expect(sheet?.getCell("O2").value).toBe("001234567890");
    expect(workbook.getWorksheet("Summary")?.getCell("B4").value).toBe(998);
  });
  it("creates a PDF and rejects exports without selection", async () => {
    const pdf = await buildOrdersPdf([order]);
    expect(new TextDecoder().decode(await readBlob(pdf)).slice(0, 5)).toBe("%PDF-");
    await expect(buildOrdersPdf([])).rejects.toThrow("Select at least one order");
    await expect(buildOrdersExcel([])).rejects.toThrow("Select at least one order");
  });
  it("uses the same short uppercase Order ID in Excel and PDF as on screen", async () => {
    const fullId = "a1b2c3d4-68f7-463d-8628-9ca589146dfb";
    const example = { ...order, id: fullId };
    expect(orderExportValues(example)[0]).toBe("#A1B2C3D4");
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await readBlob(await buildOrdersExcel([example])));
    expect(workbook.getWorksheet("Orders")?.getCell("A2").value).toBe("#A1B2C3D4");
    const pdf = new TextDecoder().decode(await readBlob(await buildOrdersPdf([example])));
    expect(pdf).toContain("#A1B2C3D4");
    expect(pdf).not.toContain(fullId);
  });
});
