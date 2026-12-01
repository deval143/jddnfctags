REVOKE UPDATE ON public.cards FROM authenticated;
GRANT UPDATE (target_url, is_activated, link_type) ON public.cards TO authenticated;