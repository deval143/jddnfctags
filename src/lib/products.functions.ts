import { createServerFn } from "@tanstack/react-start";

/** Public storefront catalog: only switched-on products, with viewable photo links. */
export const listProducts = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { loadCatalog } = await import("./products.server");
  return loadCatalog(supabaseAdmin, { signImages: true });
});
