CREATE TABLE public.user_collections (
  user_id uuid NOT NULL,
  collection text NOT NULL CHECK (collection IN ('products','clients','offers','messages','sales-plans','campaigns','gallery','profile')),
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, collection)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_collections TO authenticated;
GRANT ALL ON public.user_collections TO service_role;
ALTER TABLE public.user_collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own rows select" ON public.user_collections FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Own rows insert" ON public.user_collections FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Own rows update" ON public.user_collections FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Own rows delete" ON public.user_collections FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
CREATE OR REPLACE FUNCTION public.touch_user_collections() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); NEW.user_id = OLD.user_id; RETURN NEW; END $$;
CREATE TRIGGER user_collections_touch BEFORE UPDATE ON public.user_collections FOR EACH ROW EXECUTE FUNCTION public.touch_user_collections();