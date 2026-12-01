import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { orderAmount } from "./products";
import { normalizePhone, orderSchema, trackingSchema } from "./order-rules";

export type OrderInput = z.input<typeof orderSchema>;

/**
 * Public checkout: anyone can place an order without signing in. The amount is
 * recomputed here from the catalog price, so the browser never decides it.
 */
export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => orderSchema.parse(d))
  .handler(async ({ data }) => {
    const amount = orderAmount(data.product, data.quantity);
    if (amount === null) return { ok: false as const, error: "That product isn't available right now." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("orders").insert({
      customer_name: data.customerName,
      customer_email: data.customerEmail,
      phone: data.phone,
      shipping_address: data.shippingAddress,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      utr_number: data.utrNumber,
      phone_normalized: normalizePhone(data.phone),
      assigned_card_ids: null,
      product: data.product,
      quantity: data.quantity,
      amount,
      payment_status: "pending_approval",
      payment_method: "manual_upi",
      payment_submitted_at: new Date().toISOString(),
    }).select("id").single();

    if (error || !row) return { ok: false as const, error: "Couldn't place the order. Please try again." };
    return { ok: true as const, amount, orderId: row.id };
  });

/** Exact lookup returns only fulfillment status and codes, never contact or shipping data. */
export const trackOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => trackingSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: orders, error } = await supabaseAdmin
      .from("orders")
      .select("id, product, quantity, payment_status, assigned_card_ids, created_at")
      .eq(data.type === "phone" ? "phone_normalized" : "utr_number", data.type === "phone" ? normalizePhone(data.value) : data.value)
      .order("created_at", { ascending: false }).limit(10);
    if (error) throw new Error("Couldn't check the order");
    return { orders: (orders ?? []).map((order) => ({ ...order, assigned_card_ids: order.payment_status === "approved" ? order.assigned_card_ids : null })) };
  });
