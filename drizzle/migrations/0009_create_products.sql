CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  price numeric NOT NULL CHECK (price > 0),
  mrp numeric,
  tag text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  image_url text,
  glyph text NOT NULL DEFAULT '★',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.products TO anon, authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads active products" ON public.products FOR SELECT TO anon, authenticated USING (is_active);
INSERT INTO public.products (name, price, mrp, tag, description, glyph, sort_order) VALUES
 ('Google Review Card', 499, 999, 'Bestseller', 'Customers tap and land straight on your review page. More 5★ reviews, zero friction.', '★', 1),
 ('Digital Business Card', 799, 1499, 'New', 'Share your WhatsApp, Instagram or website with a single tap on any phone.', '◎', 2),
 ('QR Standee', 649, 1199, 'For counters', 'Acrylic counter standee with NFC + QR. Perfect for UPI payments and reviews.', '▦', 3);
CREATE POLICY "Public reads product images" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'product-images');