ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivered_at timestamptz;

CREATE OR REPLACE FUNCTION public.admin_delete_order(p_order_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM 1 FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  UPDATE public.cards SET status = 'available', order_id = NULL, owner_email = NULL
    WHERE order_id = p_order_id AND user_id IS NULL AND NOT is_activated;
  UPDATE public.cards SET order_id = NULL WHERE order_id = p_order_id;
  DELETE FROM public.orders WHERE id = p_order_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_delete_order(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_order(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_delete_card(p_card_id text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_card public.cards%ROWTYPE;
BEGIN
  SELECT * INTO v_card FROM public.cards WHERE card_id = upper(trim(p_card_id)) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Card not found'; END IF;
  UPDATE public.orders SET assigned_card_ids = NULLIF(array_remove(assigned_card_ids, v_card.card_id), '{}'::text[])
    WHERE v_card.card_id = ANY(assigned_card_ids);
  DELETE FROM public.cards WHERE id = v_card.id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_delete_card(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_card(text) TO service_role;