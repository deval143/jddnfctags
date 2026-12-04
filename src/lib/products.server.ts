import type { SupabaseClient } from "@supabase/supabase-js";
import { STORAGE_IMAGE_PREFIX, type Product } from "./products";

type Row = { id: string; name: string; price: number | string; mrp: number | string | null; tag: string; description: string; glyph: string; image_url: string | null; is_active: boolean; sort_order: number };

export const PRODUCT_BUCKET = "product-images";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadCatalog(db: SupabaseClient<any>, opts: { includeHidden?: boolean; signImages?: boolean } = {}): Promise<Product[]> {
  let q = db.from("products").select("id,name,price,mrp,tag,description,glyph,image_url,is_active,sort_order").order("sort_order").order("created_at");
  if (!opts.includeHidden) q = q.eq("is_active", true);
  const { data, error } = await q;
  if (error) throw new Error("Couldn't load products");
  const rows = (data ?? []) as Row[];
  return rows.map((r) => {
    let imageUrl = r.image_url;
    if (imageUrl?.startsWith(STORAGE_IMAGE_PREFIX) && opts.signImages) {
      // No storage bearer links: only the visibility-checked endpoint, so hidden products show no photo.
      imageUrl = r.is_active ? `/api/public/product-image/${encodeURIComponent(r.id)}` : null;
    }
    return { id: r.id, name: r.name, price: Number(r.price), mrp: r.mrp === null ? null : Number(r.mrp), tag: r.tag, desc: r.description, glyph: r.glyph, imageUrl, isActive: r.is_active, sortOrder: r.sort_order };
  });
}
