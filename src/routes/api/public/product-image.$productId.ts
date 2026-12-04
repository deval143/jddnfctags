import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/product-image/$productId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { productImageResponse } = await import("@/lib/product-image.server");
        // Privileged storage read is restricted to the active product's stored path.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        return productImageResponse(supabaseAdmin, params.productId);
      },
    },
  },
});