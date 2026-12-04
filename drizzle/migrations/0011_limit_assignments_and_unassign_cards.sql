CREATE OR REPLACE FUNCTION public.admin_assign_cards(p_order_id uuid, p_card_ids text[])
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_order public.orders%ROWTYPE; v_id text; v_card public.cards%ROWTYPE; v_result text[];
BEGIN
 SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 IF p_card_ids IS NULL OR cardinality(p_card_ids) = 0 THEN RAISE EXCEPTION 'No Card IDs'; END IF;
 SELECT array_agg(DISTINCT x ORDER BY x) INTO v_result FROM (
   SELECT upper(trim(y)) x FROM unnest(p_card_ids) y
   UNION SELECT card_id FROM public.cards WHERE order_id = p_order_id
   UNION SELECT unnest(coalesce(v_order.assigned_card_ids, '{}'::text[]))
 ) all_ids;
 IF cardinality(v_result) > v_order.quantity THEN RAISE EXCEPTION 'Assignment exceeds order quantity (%)', v_order.quantity; END IF;
 FOREACH v_id IN ARRAY p_card_ids LOOP
  v_id := upper(trim(v_id));
  IF v_id IS NULL OR v_id !~ '^[A-Z0-9]{4,16}$' THEN RAISE EXCEPTION 'Invalid Card ID'; END IF;
  INSERT INTO public.cards(card_id, is_activated) VALUES(v_id, false) ON CONFLICT(card_id) DO NOTHING;
  SELECT * INTO v_card FROM public.cards WHERE card_id = v_id FOR UPDATE;
  IF v_card.order_id IS NOT NULL AND v_card.order_id <> p_order_id THEN RAISE EXCEPTION 'Card % belongs to another order', v_id; END IF;
  IF v_card.order_id IS NULL AND (v_card.status <> 'available' OR v_card.user_id IS NOT NULL OR v_card.owner_email IS NOT NULL OR v_card.is_activated) THEN RAISE EXCEPTION 'Card % is already in use', v_id; END IF;
  UPDATE public.cards SET status = 'assigned', order_id = p_order_id, owner_email = lower(v_order.customer_email) WHERE id = v_card.id;
 END LOOP;
 UPDATE public.orders SET assigned_card_ids = v_result WHERE id = p_order_id;
 RETURN v_result;
END; $$;
REVOKE EXECUTE ON FUNCTION public.admin_assign_cards(uuid,text[]) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_assign_cards(uuid,text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_unassign_card(p_order_id uuid, p_card_id text)
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_card public.cards%ROWTYPE; v_result text[];
BEGIN
 PERFORM 1 FROM public.orders WHERE id = p_order_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 SELECT * INTO v_card FROM public.cards WHERE card_id = upper(trim(p_card_id)) FOR UPDATE;
 IF NOT FOUND OR v_card.order_id IS DISTINCT FROM p_order_id THEN RAISE EXCEPTION 'Card is not assigned to this order'; END IF;
 IF v_card.is_activated OR v_card.user_id IS NOT NULL THEN RAISE EXCEPTION 'Activated or account-owned cards cannot be unassigned'; END IF;
 UPDATE public.cards SET status = 'available', order_id = NULL, owner_email = NULL, link_type = NULL, target_url = NULL WHERE id = v_card.id;
 UPDATE public.orders SET assigned_card_ids = NULLIF(array_remove(assigned_card_ids, v_card.card_id), '{}'::text[]) WHERE id = p_order_id RETURNING assigned_card_ids INTO v_result;
 RETURN coalesce(v_result, '{}'::text[]);
END; $$;
REVOKE EXECUTE ON FUNCTION public.admin_unassign_card(uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_unassign_card(uuid,text) TO service_role;

CREATE OR REPLACE FUNCTION public.review_order_payment(p_order_id uuid,p_decision text)
RETURNS text[] LANGUAGE plpgsql SET search_path = public AS $$
DECLARE o public.orders%ROWTYPE; picked text[] := '{}'::text[]; c record; candidate text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i integer;
BEGIN
 IF p_decision NOT IN ('approve','reject') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 IF o.payment_status = 'approved' AND p_decision = 'approve' THEN RETURN o.assigned_card_ids; END IF;
 IF o.payment_status <> 'pending_approval' THEN RAISE EXCEPTION 'Order is not awaiting approval'; END IF;
 IF p_decision = 'reject' THEN UPDATE public.orders SET payment_status = 'rejected', payment_reviewed_at = now() WHERE id = p_order_id; RETURN picked; END IF;
 IF o.quantity < 1 OR o.quantity > 20 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
 SELECT coalesce(array_agg(card_id ORDER BY card_id), '{}'::text[]) INTO picked FROM public.cards WHERE order_id = p_order_id;
 IF cardinality(picked) > o.quantity THEN RAISE EXCEPTION 'Assignment exceeds order quantity (%)', o.quantity; END IF;
 FOR c IN SELECT id,card_id FROM public.cards WHERE status = 'available' AND order_id IS NULL AND user_id IS NULL AND owner_email IS NULL AND NOT is_activated ORDER BY created_at,id LIMIT (o.quantity - cardinality(picked)) FOR UPDATE SKIP LOCKED LOOP
  UPDATE public.cards SET status = 'assigned', order_id = p_order_id, owner_email = lower(o.customer_email) WHERE id = c.id;
  picked := array_append(picked,c.card_id);
 END LOOP;
 WHILE cardinality(picked) < o.quantity LOOP
  candidate := 'TD';
  FOR i IN 1..4 LOOP candidate := candidate || substr(alphabet,1 + floor(random()*length(alphabet))::int,1); END LOOP;
  INSERT INTO public.cards(card_id,status,order_id,is_activated,owner_email) VALUES(candidate,'assigned',p_order_id,false,lower(o.customer_email)) ON CONFLICT(card_id) DO NOTHING;
  IF FOUND THEN picked := array_append(picked,candidate); END IF;
 END LOOP;
 UPDATE public.orders SET payment_status = 'approved', assigned_card_ids = picked, payment_reviewed_at = now() WHERE id = p_order_id;
 RETURN picked;
END; $$;
REVOKE ALL ON FUNCTION public.review_order_payment(uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_order_payment(uuid,text) TO service_role;