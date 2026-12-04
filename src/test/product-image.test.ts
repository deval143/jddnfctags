import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { productImageResponse } from "@/lib/product-image.server";
import { loadCatalog } from "@/lib/products.server";

const id = "22708226-6861-4024-86db-1a6bfa9ad337";
const maybeSingle = vi.fn(), download = vi.fn(), eq = vi.fn(), createSignedUrls = vi.fn();
const query = { select: vi.fn(), eq, maybeSingle, order: vi.fn() };
const db = { from: vi.fn(() => query), storage: { from: vi.fn(() => ({ download, createSignedUrls })) } } as unknown as SupabaseClient<Database>;
beforeEach(() => {
  vi.clearAllMocks();
  eq.mockReturnValue(query);
  query.select.mockReturnValue(query);
  query.order.mockReturnValue(query);
  maybeSingle.mockResolvedValue({ data: { image_url: "storage:photo.png" }, error: null });
  download.mockResolvedValue({ data: new Blob(["photo"], { type: "image/png" }), error: null });
});
describe("product photo visibility", () => {
  it("serves active photos without caching or exposing bearer links", async () => {
    const response = await productImageResponse(db, id);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(eq).toHaveBeenCalledWith("is_active", true);
    expect(download).toHaveBeenCalledWith("photo.png");
    expect(createSignedUrls).not.toHaveBeenCalled();
  });
  it("denies a saved photo URL immediately after hiding the product", async () => {
    expect((await productImageResponse(db, id)).status).toBe(200);
    download.mockClear();
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect((await productImageResponse(db, id)).status).toBe(404);
    expect(download).not.toHaveBeenCalled();
  });
  it("denies a product hidden while its image downloads", async () => {
    maybeSingle.mockResolvedValueOnce({ data: { image_url: "storage:photo.png" }, error: null }).mockResolvedValueOnce({ data: null, error: null });
    expect((await productImageResponse(db, id)).status).toBe(404);
  });
  it("never accepts an arbitrary storage path as a product identifier", async () => {
    expect((await productImageResponse(db, "../photo.png")).status).toBe(404);
    expect(db.from).not.toHaveBeenCalled();
  });
  it("public catalog returns checked photo URLs rather than signed storage URLs", async () => {
    const rows = [{ id, name: "Test Card", price: 499, mrp: null, tag: "", description: "", glyph: "★", image_url: "storage:photo.png", is_active: true, sort_order: 1 }];
    const catalogQuery = { ...query, then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve) };
    query.order.mockReturnValue(catalogQuery);
    eq.mockReturnValue(catalogQuery);
    const products = await loadCatalog(db, { signImages: true });
    expect(products[0]?.imageUrl).toBe(`/api/public/product-image/${id}`);
    expect(createSignedUrls).not.toHaveBeenCalled();
  });
});