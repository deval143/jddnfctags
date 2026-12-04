import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { matchesImageType } from "./image-bytes";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateCardId, isAdminEmail } from "./admin";
import { STORAGE_IMAGE_PREFIX, orderAmount } from "./products";
import { assignmentTotal, canUnassignCard } from "./card-assignment";
import { assignCardsSchema, manualOrderSchema, normalizePhone, productSchema, shippingSchema } from "./order-rules";

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (!isAdminEmail(data.user?.email)) throw new Error("Not authorized");
  return supabaseAdmin;
}

export const checkAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try { await assertAdmin(context.userId); return { admin: true }; } catch { return { admin: false }; }
  });

export const generateBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ prefix: z.string().trim().max(4).regex(/^[A-Za-z0-9]*$/), quantity: z.number().int().min(1).max(500) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const created: string[] = [];
    for (let attempt = 0; attempt < 20 && created.length < data.quantity; attempt++) {
      const want = new Set<string>();
      while (want.size < data.quantity - created.length) want.add(generateCardId(data.prefix));
      const { data: rows, error } = await db
        .from("cards")
        .upsert([...want].map((card_id) => ({ card_id, is_activated: false })), { onConflict: "card_id", ignoreDuplicates: true })
        .select("card_id");
      if (error) throw new Error("Couldn't save the cards");
      created.push(...(rows ?? []).map((r) => r.card_id));
    }
    return { cardIds: created };
  });

export const listAllCards = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await assertAdmin(context.userId);
    const { data: cards, error } = await db
      .from("cards").select("card_id, is_activated, status, order_id, link_type, target_url, user_id, created_at").order("created_at", { ascending: false }).limit(5000);
    if (error) throw new Error("Couldn't load cards");
    const emails = new Map<string, string>();
    for (let page = 1; page <= 20; page++) {
      const { data: u } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      (u?.users ?? []).forEach((x) => emails.set(x.id, x.email ?? ""));
      if ((u?.users ?? []).length < 1000) break;
    }
    return cards.map(({ user_id, ...c }) => ({ ...c, can_unassign: canUnassignCard({ is_activated: c.is_activated, user_id }), owner_email: user_id ? emails.get(user_id) ?? "" : "" }));
  });

export const listOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await assertAdmin(context.userId);
    const { data, error } = await db.from("orders").select("*").order("created_at", { ascending: false }).limit(1000);
    if (error) throw new Error("Couldn't load orders");
    return data.map((o) => ({ ...o, amount: o.amount === null ? null : Number(o.amount) }));
  });

export const reviewPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ orderId: z.string().uuid(), decision: z.enum(["approve", "reject"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    if (data.decision === "approve") {
      const { data: o } = await db.from("orders").select("customer_email,amount,utr_number").eq("id", data.orderId).maybeSingle();
      if (o?.customer_email && isAdminEmail(o.customer_email)) throw new Error("Admins can't approve their own orders");
      if (!o || !(Number(o.amount) > 0) || !o.utr_number) throw new Error("Only paid orders with a payment reference can be approved");
    }
    const { data: assignedCardIds, error } = await db.rpc("review_order_payment", { p_order_id: data.orderId, p_decision: data.decision });
    if (error) throw new Error("Couldn't update the order");
    return { ok: true, assignedCardIds: assignedCardIds ?? [] };
  });

/** Admin-entered order; amount defaults to the catalog price unless the admin overrides it. */
export const createManualOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => manualOrderSchema.parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    if (data.paymentStatus === "approved" && isAdminEmail(data.customerEmail)) throw new Error("Admins can't approve their own orders");
    if (data.paymentStatus === "approved" && !data.utrNumber) throw new Error("Add the payment reference (UTR) before approving");
    const { loadCatalog } = await import("./products.server");
    const catalog = await loadCatalog(db, { includeHidden: true });
    if (!catalog.some((p) => p.name === data.product)) throw new Error("Unknown product");
    const catalogAmount = orderAmount(catalog.map((p) => ({ ...p, isActive: true })), data.product, data.quantity);
    // Approved orders must charge at least the catalog price, so no free inventory.
    if (data.paymentStatus === "approved" && data.amount != null && (catalogAmount == null || data.amount < catalogAmount)) throw new Error("Approved orders can't be cheaper than the catalog price");
    const amount = data.amount ?? orderAmount(catalog.map((p) => ({ ...p, isActive: true })), data.product, data.quantity);
    const { data: row, error } = await db.from("orders").insert({
      customer_name: data.customerName,
      customer_email: data.customerEmail,
      phone: data.phone,
      phone_normalized: normalizePhone(data.phone),
      shipping_address: data.shippingAddress,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      utr_number: data.utrNumber || null,
      product: data.product,
      quantity: data.quantity,
      amount,
      payment_method: data.paymentMethod,
      payment_status: "pending_approval",
      payment_submitted_at: new Date().toISOString(),
    }).select("id").single();
    if (error || !row) throw new Error("Couldn't save the order");
    let assignedCardIds: string[] = [];
    if (data.paymentStatus === "approved") {
      if (data.autoAssign) {
        const { data: ids, error: e } = await db.rpc("review_order_payment", { p_order_id: row.id, p_decision: "approve" });
        if (e) throw new Error("Order saved, but approval failed");
        assignedCardIds = ids ?? [];
      } else {
        const { error: e } = await db.from("orders").update({ payment_status: "approved", payment_reviewed_at: new Date().toISOString() }).eq("id", row.id);
        if (e) throw new Error("Order saved, but approval failed");
      }
    }
    return { orderId: row.id, assignedCardIds };
  });

export const assignCards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => assignCardsSchema.parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const { data: o } = await db.from("orders").select("customer_email, quantity, assigned_card_ids").eq("id", data.orderId).maybeSingle();
    if (o?.customer_email && isAdminEmail(o.customer_email)) throw new Error("Admins can't approve their own orders");
    if (!o) throw new Error("Order not found");
    if (assignmentTotal(o.assigned_card_ids ?? [], data.cardIds) > o.quantity) throw new Error(`Assignment exceeds order quantity (${o.quantity})`);
    const { data: ids, error } = await db.rpc("admin_assign_cards", { p_order_id: data.orderId, p_card_ids: data.cardIds });
    if (error) throw new Error(/belongs to another order|already in use|Invalid Card ID|Assignment exceeds order quantity/.test(error.message) ? error.message : "Couldn't assign the cards");
    return { assignedCardIds: ids ?? [] };
  });

export const listAvailableCards = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await assertAdmin(context.userId);
    const { data, error } = await db.from("cards").select("card_id").eq("status", "available").is("user_id", null).is("order_id", null).order("created_at").limit(500);
    if (error) throw new Error("Couldn't load cards");
    return data.map((c) => c.card_id);
  });

export const unassignCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid(), cardId: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,16}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const { data: ids, error } = await db.rpc("admin_unassign_card", { p_order_id: data.orderId, p_card_id: data.cardId });
    if (error) throw new Error(/cannot be unassigned|not assigned to this order/.test(error.message) ? error.message : "Couldn't unassign the card");
    return { assignedCardIds: ids ?? [] };
  });

export const updateShipping = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => shippingSchema.parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const { error } = await db.from("orders").update({
      courier_name: data.courierName || null,
      tracking_number: data.trackingNumber || null,
      shipping_date: data.shippingDate || null,
      tracking_link: data.trackingLink || null,
    }).eq("id", data.orderId);
    if (error) throw new Error("Couldn't save shipping details");
    return { ok: true };
  });

export const setDelivered = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid(), delivered: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const { error } = await db.from("orders").update({ delivered_at: data.delivered ? new Date().toISOString() : null }).eq("id", data.orderId);
    if (error) throw new Error("Couldn't update delivery status");
    return { ok: true };
  });

export const deleteOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const { error } = await db.rpc("admin_delete_order", { p_order_id: data.orderId });
    if (error) throw new Error("Couldn't delete the order");
    return { ok: true };
  });

export const deleteCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ cardId: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,16}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const { error } = await db.rpc("admin_delete_card", { p_card_id: data.cardId });
    if (error) throw new Error("Couldn't delete the card");
    return { ok: true };
  });

export const listAllProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await assertAdmin(context.userId);
    const { loadCatalog } = await import("./products.server");
    const [raw, signed] = await Promise.all([loadCatalog(db, { includeHidden: true }), loadCatalog(db, { includeHidden: true, signImages: true })]);
    return raw.map((p, i) => ({ ...p, previewUrl: signed[i]?.imageUrl ?? null }));
  });

export const saveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => productSchema.parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const row = { name: data.name, price: data.price, mrp: data.mrp ?? null, tag: data.tag, description: data.desc, glyph: data.glyph || "★", image_url: data.imageUrl || null, is_active: data.isActive, sort_order: data.sortOrder };
    const { error } = data.id ? await db.from("products").update(row).eq("id", data.id) : await db.from("products").insert(row);
    if (error) throw new Error(error.code === "23505" ? "A product with this name already exists" : "Couldn't save the product");
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const { error } = await db.from("products").delete().eq("id", data.id);
    if (error) throw new Error("Couldn't delete the product");
    return { ok: true };
  });

const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export const uploadProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ contentType: z.enum(["image/jpeg", "image/png", "image/webp"]), base64: z.string().min(10).max(4_200_000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const { PRODUCT_BUCKET } = await import("./products.server");
    const path = `${crypto.randomUUID()}.${IMAGE_TYPES[data.contentType]}`;
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    if (!matchesImageType(bytes, data.contentType)) throw new Error("That file isn't a real JPG, PNG or WebP image");
    const { error } = await db.storage.from(PRODUCT_BUCKET).upload(path, bytes, { contentType: data.contentType });
    if (error) throw new Error("Couldn't upload the image");
    return { imageUrl: `${STORAGE_IMAGE_PREFIX}${path}` };
  });
