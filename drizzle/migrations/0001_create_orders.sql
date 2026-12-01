CREATE UNIQUE INDEX IF NOT EXISTS cards_card_id_key ON public.cards (card_id);
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  customer_email text,
  phone text,
  shipping_address text,
  product text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  amount numeric(10,2),
  payment_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE INDEX orders_created_at_idx ON public.orders (created_at DESC);