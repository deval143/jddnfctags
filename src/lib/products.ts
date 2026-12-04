export type Product = {
  id: string;
  name: string;
  price: number;
  mrp: number | null;
  tag: string;
  desc: string;
  glyph: string;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
};

export const MAX_QUANTITY = 20;

/** Uploaded photos are stored as "storage:<path>" and turned into signed links on the server. */
export const STORAGE_IMAGE_PREFIX = "storage:";

/**
 * The price always comes from the stored catalog, never from the browser, so a
 * buyer cannot lower the amount of an order by editing the form. Hidden products
 * cannot be bought.
 */
export function orderAmount(catalog: Pick<Product, "name" | "price" | "isActive">[], productName: string, quantity: number): number | null {
  const product = catalog.find((p) => p.name === productName && p.isActive);
  if (!product) return null;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null;
  return product.price * quantity;
}
