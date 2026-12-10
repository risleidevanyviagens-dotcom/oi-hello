BEGIN;
CREATE FUNCTION public.ai_reserve_individual(
  _user uuid, _request uuid, _kind text, _operation text
)
RETURNS TABLE(reservation_id uuid, model text, reason text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  s public.ai_settings;
  m public.ai_models;
  g uuid;
  new_id uuid;
  per date := date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo')::date;
  est numeric;
  spent numeric;
  quota integer := 0;
  used bigint;
BEGIN
  IF _user IS NULL OR _request IS NULL OR _kind IS NULL OR _operation IS NULL
    OR _kind IS DISTINCT FROM (CASE
      WHEN _operation IN ('offers','messages','sales-today','calendar') THEN 'text'
      WHEN _operation = 'image-edit' THEN 'imageEdit'
      WHEN _operation IN ('image-banner','image-social') THEN 'imageCreate'
      ELSE NULL END)
  THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text, 'invalid_operation'::text; RETURN;
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('ai_budget'));
  IF EXISTS (SELECT 1 FROM public.ai_operations o WHERE o.user_id = _user AND o.request_id = _request) THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text, 'duplicate'::text; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_ai_tool_permissions p
    WHERE p.user_id = _user AND p.operation = _operation AND NOT p.enabled) THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text, 'tool_blocked'::text; RETURN;
  END IF;
  SELECT * INTO s FROM public.ai_settings WHERE id = true FOR UPDATE;
  IF NOT FOUND OR NOT s.generation_enabled OR s.monthly_budget_credits <= 0 THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text, 'disabled'::text; RETURN;
  END IF;
  SELECT * INTO m FROM public.ai_models WHERE kind = _kind FOR SHARE;
  IF NOT FOUND OR NOT m.enabled THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text, 'model_disabled'::text; RETURN;
  END IF;
  SELECT CASE WHEN _kind = 'text' THEN p.text_limit ELSE p.image_limit END INTO quota
  FROM public.user_ai_plans u JOIN public.ai_plans p ON p.id = u.plan_id
  WHERE u.user_id = _user AND u.status IN ('active','trial')
    AND now() >= u.starts_at AND now() < u.ends_at AND p.enabled;
  SELECT count(*) INTO used FROM public.ai_operations o
  WHERE o.user_id = _user AND o.period = per AND o.status <> 'refunded'
    AND (o.kind = 'text') = (_kind = 'text')
    AND NOT EXISTS (SELECT 1 FROM public.ai_credit_consumptions c WHERE c.operation_id = o.id);
  IF used >= coalesce(quota,0) THEN
    SELECT a.id INTO g FROM public.ai_credit_grants a
    WHERE a.user_id = _user AND a.kind = CASE WHEN _kind = 'text' THEN 'text' ELSE 'image' END
      AND a.revoked_at IS NULL AND (a.expires_at IS NULL OR a.expires_at > now())
      AND a.quantity > (SELECT count(*) FROM public.ai_credit_consumptions c WHERE c.grant_id = a.id)
    ORDER BY a.expires_at NULLS LAST, a.created_at, a.id LIMIT 1 FOR UPDATE;
    IF g IS NULL THEN
      RETURN QUERY SELECT NULL::uuid, NULL::text, 'limit'::text; RETURN;
    END IF;
  END IF;
  est := CASE WHEN _kind = 'text' THEN s.estimated_text_credits ELSE s.estimated_image_credits END;
  SELECT coalesce(sum(coalesce(o.actual_credits,o.estimated_credits)),0) INTO spent
  FROM public.ai_operations o WHERE o.period = per AND o.status <> 'refunded';
  IF spent + est > s.monthly_budget_credits THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text, 'budget'::text; RETURN;
  END IF;
  INSERT INTO public.ai_operations(user_id,request_id,operation,kind,model,period,estimated_credits)
  VALUES (_user,_request,_operation,_kind,m.model,per,est) RETURNING id INTO new_id;
  IF g IS NOT NULL THEN
    INSERT INTO public.ai_credit_consumptions(grant_id,operation_id) VALUES (g,new_id);
  END IF;
  RETURN QUERY SELECT new_id,m.model,NULL::text;
END;
$$;
REVOKE ALL ON FUNCTION public.ai_reserve_individual(uuid,uuid,text,text)
FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ai_reserve_individual(uuid,uuid,text,text) TO service_role;
REVOKE EXECUTE ON FUNCTION public.ai_reserve(uuid,uuid,text,text) FROM service_role;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.ai_settings WHERE id AND NOT generation_enabled AND monthly_budget_credits = 0)
    OR EXISTS (SELECT 1 FROM public.ai_models WHERE enabled) THEN
    RAISE EXCEPTION 'Configuração insegura';
  END IF;
END;
$$;
COMMIT;
