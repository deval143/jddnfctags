ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS courier_name text,
  ADD COLUMN IF NOT EXISTS tracking_number text,
  ADD COLUMN IF NOT EXISTS shipping_date date,
  ADD COLUMN IF NOT EXISTS tracking_link text;

CREATE INDEX IF NOT EXISTS orders_customer_email_lower_idx ON public.orders (lower(customer_email));

CREATE OR REPLACE FUNCTION public.admin_assign_cards(p_order_id uuid, p_card_ids text[])
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_id text;
  v_card public.cards%ROWTYPE;
  v_result text[];
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF p_card_ids IS NULL OR array_length(p_card_ids, 1) IS NULL THEN RAISE EXCEPTION 'No Card IDs'; END IF;

  FOREACH v_id IN ARRAY p_card_ids LOOP
    v_id := upper(trim(v_id));
    IF v_id !~ '^[A-Z0-9]{4,16}$' THEN RAISE EXCEPTION 'Invalid Card ID %', v_id; END IF;
    INSERT INTO public.cards (card_id, is_activated) VALUES (v_id, false) ON CONFLICT (card_id) DO NOTHING;
    SELECT * INTO v_card FROM public.cards WHERE card_id = v_id FOR UPDATE;
    IF v_card.order_id IS NOT NULL AND v_card.order_id <> p_order_id THEN
      RAISE EXCEPTION 'Card % belongs to another order', v_id;
    END IF;
    IF v_card.order_id IS NULL AND (v_card.status <> 'available' OR v_card.user_id IS NOT NULL) THEN
      RAISE EXCEPTION 'Card % is already in use', v_id;
    END IF;
    UPDATE public.cards SET status = 'assigned', order_id = p_order_id WHERE id = v_card.id;
  END LOOP;

  SELECT array_agg(DISTINCT x ORDER BY x) INTO v_result
  FROM unnest(coalesce(v_order.assigned_card_ids, '{}'::text[]) || (SELECT array_agg(upper(trim(y))) FROM unnest(p_card_ids) y)) x;

  UPDATE public.orders SET assigned_card_ids = v_result WHERE id = p_order_id;
  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_assign_cards(uuid, text[]) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_assign_cards(uuid, text[]) TO service_role;