ALTER TABLE public.cards ADD COLUMN IF NOT EXISTS owner_email text;
CREATE INDEX IF NOT EXISTS cards_owner_email_idx ON public.cards(lower(owner_email));
CREATE INDEX IF NOT EXISTS cards_user_id_idx ON public.cards(user_id);
UPDATE public.cards c SET owner_email = lower(trim(o.customer_email)) FROM public.orders o WHERE c.order_id = o.id AND o.payment_status = 'approved';
CREATE OR REPLACE FUNCTION public.set_card_order_email() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
IF NEW.order_id IS NOT NULL AND NEW.status = 'assigned' THEN
SELECT lower(trim(customer_email)) INTO NEW.owner_email FROM public.orders WHERE id = NEW.order_id;
END IF;
RETURN NEW;
END; $$;
CREATE TRIGGER cards_order_email BEFORE INSERT OR UPDATE OF order_id, status ON public.cards FOR EACH ROW EXECUTE FUNCTION public.set_card_order_email();
REVOKE ALL ON FUNCTION public.set_card_order_email() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_card_order_email() TO service_role;
CREATE OR REPLACE FUNCTION public.claim_email_cards(p_user_id uuid, p_email text) RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
IF p_email IS NULL OR trim(p_email) = '' THEN RETURN; END IF;
UPDATE public.cards c SET user_id = p_user_id WHERE c.user_id IS NULL AND lower(trim(c.owner_email)) = lower(trim(p_email)) AND c.status = 'assigned' AND (c.order_id IS NULL OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = c.order_id AND o.payment_status = 'approved'));
END; $$;
REVOKE ALL ON FUNCTION public.claim_email_cards(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_email_cards(uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.activate_owned_card(p_card_id text, p_user_id uuid, p_email text, p_link_type public.link_type, p_target_url text) RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE c public.cards%ROWTYPE; buyer_email text; payment text;
BEGIN
IF p_target_url !~* '^(https://|upi://)[^[:space:]]+$' THEN RAISE EXCEPTION 'Invalid destination'; END IF;
SELECT * INTO c FROM public.cards WHERE card_id = p_card_id FOR UPDATE;
IF NOT FOUND OR (c.user_id IS NOT NULL AND c.user_id <> p_user_id) THEN RETURN false; END IF;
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