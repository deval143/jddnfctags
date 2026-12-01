ALTER TABLE public.orders ADD COLUMN city text, ADD COLUMN state text, ADD COLUMN pincode text, ADD COLUMN utr_number text, ADD COLUMN assigned_card_ids text[], ADD COLUMN phone_normalized text;
UPDATE public.orders SET utr_number = payment_reference, phone_normalized = regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), payment_status = CASE payment_status WHEN 'awaiting_approval' THEN 'pending_approval' WHEN 'paid' THEN 'approved' WHEN 'pending' THEN 'pending_approval' ELSE payment_status END;
ALTER TABLE public.orders ALTER COLUMN payment_status SET DEFAULT 'pending_approval';
COMMENT ON COLUMN public.orders.payment_reference IS 'DEPRECATED: replaced by utr_number';
ALTER TABLE public.cards ADD COLUMN status text NOT NULL DEFAULT 'available', ADD COLUMN order_id uuid REFERENCES public.orders(id);
UPDATE public.cards SET status = 'assigned' WHERE user_id IS NOT NULL OR is_activated;
CREATE INDEX cards_available_idx ON public.cards(status, created_at);
CREATE INDEX cards_order_id_idx ON public.cards(order_id);
CREATE INDEX orders_phone_normalized_idx ON public.orders(phone_normalized);
CREATE INDEX orders_utr_number_idx ON public.orders(utr_number);
ALTER TABLE public.cards ADD CONSTRAINT cards_inventory_status CHECK (status IN ('available', 'assigned'));
CREATE OR REPLACE FUNCTION public.review_order_payment(p_order_id uuid, p_decision text) RETURNS text[] LANGUAGE plpgsql SET search_path = public AS $$
DECLARE o public.orders%ROWTYPE; picked text[] := ARRAY[]::text[]; c record; candidate text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i integer;
BEGIN
IF p_decision NOT IN ('approve','reject') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
IF o.payment_status = 'approved' AND p_decision = 'approve' THEN RETURN o.assigned_card_ids; END IF;
IF o.payment_status <> 'pending_approval' THEN RAISE EXCEPTION 'Order is not awaiting approval'; END IF;
IF p_decision = 'reject' THEN UPDATE public.orders SET payment_status = 'rejected', payment_reviewed_at = now() WHERE id = p_order_id; RETURN picked; END IF;
IF o.quantity < 1 OR o.quantity > 20 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
FOR c IN SELECT id, card_id FROM public.cards WHERE status = 'available' AND order_id IS NULL AND user_id IS NULL AND NOT is_activated ORDER BY created_at, id LIMIT o.quantity FOR UPDATE SKIP LOCKED LOOP
 UPDATE public.cards SET status = 'assigned', order_id = p_order_id WHERE id = c.id;
 picked := array_append(picked, c.card_id);
END LOOP;
WHILE cardinality(picked) < o.quantity LOOP
 candidate := 'TD';
 FOR i IN 1..4 LOOP candidate := candidate || substr(alphabet, 1 + floor(random()*length(alphabet))::int, 1); END LOOP;
 INSERT INTO public.cards(card_id,status,order_id,is_activated) VALUES(candidate,'assigned',p_order_id,false) ON CONFLICT(card_id) DO NOTHING;
 IF FOUND THEN picked := array_append(picked,candidate); END IF;
END LOOP;
UPDATE public.orders SET payment_status = 'approved', assigned_card_ids = picked, payment_reviewed_at = now() WHERE id = p_order_id;
RETURN picked;
END;
$$;
REVOKE ALL ON FUNCTION public.review_order_payment(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_order_payment(uuid,text) TO service_role;