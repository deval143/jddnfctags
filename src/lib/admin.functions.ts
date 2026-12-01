import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateCardId, isAdminEmail } from "./admin";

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
      .from("cards").select("card_id, is_activated, link_type, target_url, user_id, created_at").order("created_at", { ascending: false }).limit(5000);
    if (error) throw new Error("Couldn't load cards");
    const emails = new Map<string, string>();
    for (let page = 1; page <= 20; page++) {
      const { data: u } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      (u?.users ?? []).forEach((x) => emails.set(x.id, x.email ?? ""));
      if ((u?.users ?? []).length < 1000) break;
    }
    return cards.map(({ user_id, ...c }) => ({ ...c, owner_email: user_id ? emails.get(user_id) ?? "" : "" }));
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
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("orders")
      .update({
        payment_status: data.decision === "approve" ? "paid" : "rejected",
        payment_reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.orderId);
    if (error) throw new Error("Couldn't update the order");
    return { ok: true };
  });
