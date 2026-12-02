import { z } from "zod";
import { MAX_QUANTITY, PRODUCT_NAMES } from "./products";
import { PAYMENT_REF_PATTERN } from "./payment";

export const normalizePhone = (phone: string) => phone.replace(/\D/g, "");
export const orderSchema = z.object({
  product: z.enum(PRODUCT_NAMES),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
  customerName: z.string().trim().min(2).max(80),
  customerEmail: z.string().trim().email().max(160).transform((email) => email.toLowerCase()),
  phone: z.string().trim().regex(/^[+]?\d[\d\s-]{7,19}$/),
  shippingAddress: z.string().trim().min(10).max(400),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit pincode"),
  utrNumber: z.string().trim().regex(PAYMENT_REF_PATTERN, "Enter a valid UPI transaction ID / UTR"),
});
export const trackingSchema = z.object({
  type: z.enum(["phone", "utr"]),
  value: z.string().trim().min(6).max(30),
}).superRefine((data, ctx) => {
  const valid = data.type === "phone" ? /^\d{8,15}$/.test(normalizePhone(data.value)) : PAYMENT_REF_PATTERN.test(data.value);
  if (!valid) ctx.addIssue({ code: "custom", message: "Enter a valid phone number or UTR" });
});
