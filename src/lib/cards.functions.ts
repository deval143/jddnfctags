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
    const { data: auth, error: authError } = await context.supabase.auth.getUser();
    if (authError || !auth.user) throw new Error("Sign in to activate your card.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: activated, error } = await supabaseAdmin.rpc("activate_owned_card", {
      p_card_id: data.cardId, p_user_id: context.userId,
      p_email: auth.user.email_confirmed_at ? auth.user.email?.trim().toLowerCase() ?? "" : "",
      p_link_type: data.linkType, p_target_url: data.targetUrl,
    });
    if (error) throw new Error("Couldn't activate the card. Please try again.");
    if (!activated) return { ok: false as const, error: "Check your Card ID and sign in with the email used at checkout. Assigned cards must have approved payment." };
    return { ok: true as const };
  });

export const listMyCards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: auth, error: authError } = await context.supabase.auth.getUser();
    if (authError || !auth.user) throw new Error("Sign in to see your cards.");
    if (auth.user.email_confirmed_at && auth.user.email) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.rpc("claim_email_cards", { p_user_id: context.userId, p_email: auth.user.email.trim().toLowerCase() });
      if (error) throw new Error("Couldn't link your assigned cards. Please try again.");
    }
    const { data, error } = await context.supabase.from("cards")
      .select("id, card_id, is_activated, link_type, target_url")
      .eq("user_id", context.userId).order("created_at").limit(5000);
    if (error) throw new Error("Couldn't load your cards.");
    return data;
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
