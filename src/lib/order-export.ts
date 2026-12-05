import type { Database } from "@/integrations/supabase/types";

export type ExportOrder = Database["public"]["Tables"]["orders"]["Row"];

export function selectedOrders<T extends { id: string }>(orders: T[], ids: ReadonlySet<string>): T[] {
  return orders.filter((order) => ids.has(order.id));
}

export function orderExportValues(order: ExportOrder): (string | number)[] {
  return [`#${order.id.slice(0, 8).toUpperCase()}`, order.created_at, order.customer_name, order.customer_email ?? "", order.phone ?? "",
    order.shipping_address ?? "", order.city ?? "", order.state ?? "", order.pincode ?? "",
    order.product, order.quantity, order.amount ?? "", order.payment_method, order.payment_status,
    order.utr_number ?? "", order.payment_reference ?? "", (order.assigned_card_ids ?? []).join(", "),
    order.courier_name ?? "", order.tracking_number ?? "", order.shipping_date ?? "", order.tracking_link ?? "",
    order.delivered_at ? "Delivered" : order.shipping_date || order.tracking_number ? "Shipped" : "Not shipped",
    order.delivered_at ?? ""];
}

const columns = ["Order ID", "Order date", "Customer", "Email", "Phone", "Shipping address", "City", "State", "PIN code",
  "Product", "Quantity", "Amount (INR)", "Payment method", "Payment status", "UTR number", "Payment reference",
  "Assigned Card IDs", "Courier", "Tracking number", "Shipping date", "Tracking link", "Delivery status", "Delivered date"];

export async function buildOrdersExcel(orders: ExportOrder[]): Promise<Blob> {
  if (orders.length === 0) throw new Error("Select at least one order");
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  return writeXlsxFile([
    {
      sheet: "Orders",
      stickyRowsCount: 1,
      columns: columns.map((_, index) => ({ width: index === 5 || index === 16 || index === 20 ? 42 : 24 })),
      data: [
        columns.map((value) => ({ value, type: String, fontWeight: "bold" as const, height: 24 })),
        ...orders.map((order) => orderExportValues(order).map((value, index) => ({
          value,
          // Explicit string cells keep leading zeros and prevent formula injection.
          type: typeof value === "number" ? Number : String,
          alignVertical: "top" as const,
          wrap: true,
          ...(index === 11 && typeof value === "number" ? { format: "#,##0.00" } : {}),
        }))),
      ],
    },
    {
      sheet: "Summary",
      columns: [{ width: 30 }, { width: 30 }],
      data: [["JDD NFC Tags — Orders"], ["Exported at", new Date().toISOString()], ["Order count", orders.length],
        ["Total amount (INR)", orders.reduce((sum, order) => sum + (order.amount ?? 0), 0)]],
    },
  ]).toBlob();
}

export async function buildOrdersPdf(orders: ExportOrder[]): Promise<Blob> {
  if (orders.length === 0) throw new Error("Select at least one order");
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFontSize(18);
  doc.text("JDD NFC Tags — Orders", 14, 20);
  doc.setFontSize(10);
  doc.text(`Exported: ${new Date().toLocaleString("en-IN")} | Orders: ${orders.length}`, 14, 28);
  doc.text(`Total amount: INR ${orders.reduce((sum, order) => sum + (order.amount ?? 0), 0).toFixed(2)}`, 14, 35);
  orders.forEach((order, index) => {
    if (index > 0) doc.addPage();
    const values = orderExportValues(order);
    autoTable(doc, {
      startY: index === 0 ? 42 : 14,
      head: [["Order details", String(values[0])]],
      body: columns.slice(1).map((column, i) => [column, String(values[i + 1] ?? "") || "—"]),
      theme: "plain",
      styles: { fontSize: 9, cellPadding: 2, overflow: "linebreak" },
      headStyles: { fontStyle: "bold" },
      columnStyles: { 0: { cellWidth: 42 }, 1: { cellWidth: 140 } },
      margin: { top: 14, right: 14, bottom: 18, left: 14 },
      rowPageBreak: "avoid",
    });
  });
  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page);
    doc.setFontSize(9);
    doc.text(`Page ${page} of ${doc.getNumberOfPages()}`, 196, 289, { align: "right" });
  }
  return doc.output("blob");
}
