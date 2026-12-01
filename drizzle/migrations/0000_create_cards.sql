CREATE TYPE public.link_type AS ENUM ('Google Review','WhatsApp','UPI','Instagram','Custom');
CREATE TABLE public.cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id text NOT NULL UNIQUE,
  user_id uuid,
  is_activated boolean NOT NULL DEFAULT false,
  link_type public.link_type,
  target_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.cards TO authenticated;
GRANT ALL ON public.cards TO service_role;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
CREATE INDEX cards_user_id_idx ON public.cards (user_id);
CREATE POLICY "Owners read cards" ON public.cards FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners update cards" ON public.cards FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
INSERT INTO public.cards (card_id) VALUES ('QB4098'),('QB4099'),('QB5000');