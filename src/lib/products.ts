export const PRODUCT_NAMES = ["Google Review Card", "Digital Business Card", "QR Standee"] as const;
export type ProductName = (typeof PRODUCT_NAMES)[number];

export type Product = {
  name: ProductName;
  price: number;
  mrp: number;
  tag: string;
  desc: string;
  glyph: string;
};

export const PRODUCTS: Product[] = [
  { name: "Google Review Card", price: 499, mrp: 999, tag: "Bestseller", desc: "Customers tap and land straight on your review page. More 5★ reviews, zero friction.", glyph: "★" },
  { name: "Digital Business Card", price: 799, mrp: 1499, tag: "New", desc: "Share your WhatsApp, Instagram or website with a single tap on any phone.", glyph: "◎" },
  { name: "QR Standee", price: 649, mrp: 1199, tag: "For counters", desc: "Acrylic counter standee with NFC + QR. Perfect for UPI payments and reviews.", glyph: "▦" },
];

export const MAX_QUANTITY = 20;

/**
 * The price always comes from this catalog, never from the browser, so a buyer
 * cannot lower the amount of an order by editing the form.
 */
export function orderAmount(productName: string, quantity: number): number | null {
  const product = PRODUCTS.find((p) => p.name === productName);
  if (!product) return null;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null;
  return product.price * quantity;
}
