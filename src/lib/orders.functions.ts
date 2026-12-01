import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAX_QUANTITY, PRODUCT_NAMES, orderAmount } from "./products";

const orderSchema = z.object({
  product: z.enum(PRODUCT_NAMES),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
  customerName: z.string().trim().min(2, "Enter your name").max(80),
  customerEmail: z.string().trim().email("Enter a valid email").max(160),
  phone: z.string().trim().regex(/^[+]?[\d][\d\s-]{7,19}$/, "Enter a valid phone number"),
  shippingAddress: z.string().trim().min(10, "Enter the full shipping address").max(400),
});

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
    const { error } = await supabaseAdmin.from("orders").insert({
      customer_name: data.customerName,
      customer_email: data.customerEmail,
      phone: data.phone,
      shipping_address: data.shippingAddress,
      product: data.product,
      quantity: data.quantity,
      amount,
      payment_status: "pending",
    });

    if (error) return { ok: false as const, error: "Couldn't place the order. Please try again." };
    return { ok: true as const, amount };
  });
