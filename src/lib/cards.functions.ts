import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LINK_TYPES, URL_PATTERN, maskEmail, normalizeCardId } from "./cards";

const cardIdSchema = z.string().min(1).max(32).transform(normalizeCardId);

export const resolveCard = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ cardId: cardIdSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: card, error } = await supabaseAdmin
      .from("cards")
      .select("is_activated, target_url")
      .eq("card_id", data.cardId)
      .maybeSingle();
    if (error) throw new Error("Lookup failed");
    if (!card) return { status: "invalid" as const };
    if (card.is_activated && card.target_url) return { status: "active" as const, url: card.target_url };
    return { status: "inactive" as const };
  });

export const activateCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        cardId: cardIdSchema,
        linkType: z.enum(LINK_TYPES),
        targetUrl: z.string().trim().regex(URL_PATTERN, "Enter a link starting with https:// or upi://"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: card } = await supabaseAdmin
      .from("cards")
      .select("id, user_id, status, order_id")
      .eq("card_id", data.cardId)
      .maybeSingle();
    if (!card) return { ok: false as const, error: "This Card ID doesn't exist. Check the code on your card." };
    if (card.status !== "assigned") return { ok: false as const, error: "This card hasn't been assigned to an approved order yet." };
    if (card.order_id) {
      const { data: order } = await supabaseAdmin.from("orders").select("customer_email, payment_status").eq("id", card.order_id).single();
      const { data: auth } = await context.supabase.auth.getUser();
      if (!auth.user?.email_confirmed_at || !auth.user.email || order?.payment_status !== "approved" || order.customer_email?.trim().toLowerCase() !== auth.user.email.trim().toLowerCase())
        return { ok: false as const, error: "Sign in with the email used at checkout to activate this card." };
    }
    if (card.user_id && card.user_id !== context.userId)
      return { ok: false as const, error: "This card is already linked to another account." };
    const { data: updated, error } = await supabaseAdmin
      .from("cards")
      .update({ user_id: context.userId, is_activated: true, link_type: data.linkType, target_url: data.targetUrl })
      .eq("id", card.id)
      .eq("status", "assigned")
      .or(`user_id.is.null,user_id.eq.${context.userId}`)
      .select("id");
    if (error || !updated?.length) return { ok: false as const, error: "Couldn't activate the card. Please try again." };
    return { ok: true as const };
  });

export const findLogin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ cardId: cardIdSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: card } = await supabaseAdmin
      .from("cards")
      .select("user_id")
      .eq("card_id", data.cardId)
      .maybeSingle();
    if (!card) return { found: false as const, message: "No card found with that ID." };
    if (!card.user_id) return { found: false as const, message: "This card hasn't been activated yet." };
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(card.user_id);
    const email = u.user?.email;
    if (!email) return { found: false as const, message: "Owner account not found." };
    return { found: true as const, masked: maskEmail(email) };
  });
