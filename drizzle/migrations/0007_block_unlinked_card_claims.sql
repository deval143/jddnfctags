CREATE OR REPLACE FUNCTION public.activate_owned_card(p_card_id text, p_user_id uuid, p_email text, p_link_type public.link_type, p_target_url text) RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE c public.cards%ROWTYPE; buyer_email text; payment text;
BEGIN
IF p_target_url !~* '^(https://|upi://)[^[:space:]]+$' THEN RAISE EXCEPTION 'Invalid destination'; END IF;
SELECT * INTO c FROM public.cards WHERE card_id = p_card_id FOR UPDATE;
IF NOT FOUND OR (c.user_id IS NOT NULL AND c.user_id <> p_user_id) THEN RETURN false; END IF;
IF c.user_id IS NULL AND c.order_id IS NULL AND c.owner_email IS NULL THEN RETURN false; END IF;
IF c.order_id IS NOT NULL THEN
SELECT lower(trim(customer_email)), payment_status INTO buyer_email, payment FROM public.orders WHERE id = c.order_id FOR SHARE;
IF payment IS DISTINCT FROM 'approved' OR p_email IS NULL OR buyer_email IS DISTINCT FROM lower(trim(p_email)) THEN RETURN false; END IF;
END IF;
IF c.owner_email IS NOT NULL AND (p_email IS NULL OR lower(trim(c.owner_email)) <> lower(trim(p_email))) THEN RETURN false; END IF;
IF c.status NOT IN ('available','assigned') THEN RETURN false; END IF;
UPDATE public.cards SET user_id = p_user_id, status = 'assigned', is_activated = true, link_type = p_link_type, target_url = p_target_url WHERE id = c.id;
RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.activate_owned_card(text,uuid,text,public.link_type,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_owned_card(text,uuid,text,public.link_type,text) TO service_role;