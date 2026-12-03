import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { orderAmount } from "./products";
import { canEditPayment, editPaymentSchema, normalizePhone, orderSchema, trackingSchema } from "./order-rules";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
      .select("id, product, quantity, payment_status, assigned_card_ids, created_at, courier_name, tracking_number, shipping_date, tracking_link")
      .eq("phone_normalized", normalizePhone(data.phone))
      .eq("utr_number", data.utrNumber)
      .order("created_at", { ascending: false }).limit(10);
    if (error) throw new Error("Couldn't check the order");
    return { orders: (orders ?? []).map((order) => ({ ...order, assigned_card_ids: order.payment_status === "approved" ? order.assigned_card_ids : null })) };
  });

async function verifiedEmail(supabase: { auth: { getUser: () => Promise<{ data: { user: { email?: string; email_confirmed_at?: string } | null } }> } }) {
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email_confirmed_at && data.user.email ? data.user.email.trim().toLowerCase() : null;
  if (!email) throw new Error("Sign in with a verified email to see your orders.");
  return email;
}

/** Orders placed with the signed-in user's verified checkout email. */
export const listMyOrders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = await verifiedEmail(context.supabase as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("orders")
      .select("id, product, quantity, amount, payment_status, utr_number, assigned_card_ids, created_at, courier_name, tracking_number, shipping_date, tracking_link")
      .ilike("customer_email", email.replace(/[\\%_]/g, (c) => "\\" + c))
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("Couldn't load your orders.");
    return data.map((o) => ({ ...o, amount: o.amount === null ? null : Number(o.amount) }));
  });

/** The owner of the checkout email can correct their UTR until the payment is approved; it goes back for review. */
export const editMyPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => editPaymentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await verifiedEmail(context.supabase as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin.from("orders").select("id, customer_email, payment_status").eq("id", data.orderId).maybeSingle();
    if (!order || order.customer_email?.trim().toLowerCase() !== email) throw new Error("Order not found.");
    if (!canEditPayment(order.payment_status)) throw new Error("This payment is already approved.");
    const { error } = await supabaseAdmin.from("orders")
      .update({ utr_number: data.utrNumber, payment_status: "pending_approval", payment_submitted_at: new Date().toISOString() })
      .eq("id", data.orderId).in("payment_status", ["pending_approval", "rejected"]);
    if (error) throw new Error("Couldn't update payment details.");
    return { ok: true };
  });
