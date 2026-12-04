import { z } from "zod";
import { MAX_QUANTITY } from "./products";
import { PAYMENT_REF_PATTERN } from "./payment";

export const normalizePhone = (phone: string) => phone.replace(/\D/g, "");
export const orderSchema = z.object({
  product: z.string().trim().min(1).max(120),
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

/** Courier tracking links must be https so a stored link can't run script. */
export const shippingSchema = z.object({
  orderId: z.string().uuid(),
  courierName: z.string().trim().max(80).optional().default(""),
  trackingNumber: z.string().trim().max(80).optional().default(""),
  shippingDate: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a valid date").optional().default(""),
  trackingLink: z.string().trim().max(500).regex(/^(https:\/\/\S+)?$/i, "Tracking link must start with https://").optional().default(""),
});

export const MANUAL_PAYMENT_METHODS = ["manual_upi", "bank_transfer", "cash", "other"] as const;
export const manualOrderSchema = orderSchema.extend({
  utrNumber: z.string().trim().max(60).optional().default(""),
  paymentMethod: z.enum(MANUAL_PAYMENT_METHODS),
  paymentStatus: z.enum(["pending_approval", "approved"]),
  amount: z.number().min(0).max(10_000_000).nullable().optional(),
  autoAssign: z.boolean().default(true),
});

export const assignCardsSchema = z.object({
  orderId: z.string().uuid(),
  cardIds: z.array(z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,16}$/, "Card IDs are 4–16 letters or numbers")).min(1).max(100),
});

export const editPaymentSchema = z.object({
  orderId: z.string().uuid(),
  utrNumber: z.string().trim().regex(PAYMENT_REF_PATTERN, "Enter a valid UPI transaction ID / UTR"),
});

/** A customer may correct their UTR only while the order is not yet approved. */
export const canEditPayment = (status: string) => status === "pending_approval" || status === "rejected";

/** Product photos may be an https link or an uploaded file kept in storage. */
export const productSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(120),
  price: z.number().positive().max(10_000_000),
  mrp: z.number().positive().max(10_000_000).nullable().optional(),
  tag: z.string().trim().max(40).optional().default(""),
  desc: z.string().trim().max(600).optional().default(""),
  glyph: z.string().trim().max(4).optional().default("★"),
  imageUrl: z.string().trim().max(1000).regex(/^((https:\/\/|storage:)\S+)?$/i, "Image link must start with https://").nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});
