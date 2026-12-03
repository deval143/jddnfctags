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
/** Tracking needs both the phone and the UTR from checkout, so one guessable value can't reveal an order. */
export const trackingSchema = z.object({
  phone: z.string().trim().max(30).refine((v) => /^\d{8,15}$/.test(normalizePhone(v)), "Enter a valid phone number"),
  utrNumber: z.string().trim().regex(PAYMENT_REF_PATTERN, "Enter a valid UPI transaction ID / UTR"),
});
