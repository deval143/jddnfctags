ALTER TABLE public.orders ADD COLUMN payment_method text NOT NULL DEFAULT 'manual_upi';
ALTER TABLE public.orders ADD COLUMN payment_reference text;
ALTER TABLE public.orders ADD COLUMN payment_submitted_at timestamptz;
ALTER TABLE public.orders ADD COLUMN payment_reviewed_at timestamptz;