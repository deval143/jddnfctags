import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { STORAGE_IMAGE_PREFIX } from "./products";
import { PRODUCT_BUCKET } from "./products.server";

const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response("Photo not found", { status: 404, headers });

/** Check catalog visibility on every request; never expose storage bearer links. */
export async function productImageResponse(db: SupabaseClient<Database>, productId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) return missing();
  const { data: product, error } = await db.from("products")
    .select("image_url").eq("id", productId).eq("is_active", true).maybeSingle();
  if (error || !product?.image_url?.startsWith(STORAGE_IMAGE_PREFIX)) return missing();
  const path = product.image_url.slice(STORAGE_IMAGE_PREFIX.length);
  const { data: image, error: downloadError } = await db.storage.from(PRODUCT_BUCKET).download(path);
  if (downloadError || !image) return missing();
  // Recheck after download so hiding a product during the read also denies access.
  const { data: current } = await db.from("products").select("image_url")
    .eq("id", productId).eq("is_active", true).maybeSingle();
  if (current?.image_url !== product.image_url) return missing();
  if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) return missing();
  return new Response(image, { headers: { ...headers, "Content-Type": image.type } });
}