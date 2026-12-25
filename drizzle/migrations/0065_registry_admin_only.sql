-- Templates (registry_items) are added by administrators only: the « Ajouter » button of the Templates page is shown
-- to admins only (RegistryPage), and the database refuses the rest, whatever the browser sends.
--   · INSERT: only accounts with the admin role (has_role) may create items.
--   · UPDATE: a non-admin can never turn one of their items public (old items stay editable, kept private).
--   · Items already published by non-admin accounts become private: still in their owner's « Mes ressources »,
--     no longer shown to anyone else.
-- « Remixer » (registry_remix, security definer) still makes a private copy for the account itself: it is never
-- visible to others and adds nothing to the catalogue.
-- Rollback:
--   DROP POLICY IF EXISTS "Admins insert items" ON public.registry_items;
--   CREATE POLICY "Owners insert items" ON public.registry_items FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid() AND downloads = 0);
--   then restore registry_items_guard from migration 0017 (the items made private are not made public again).

DROP POLICY IF EXISTS "Owners insert items" ON public.registry_items;
DROP POLICY IF EXISTS "Admins insert items" ON public.registry_items;
CREATE POLICY "Admins insert items" ON public.registry_items FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND downloads = 0 AND public.has_role(auth.uid(), 'admin'::public.app_role));

-- Owners may edit their items but not inflate the download counter, change the owner, or (non-admins) publish.
CREATE OR REPLACE FUNCTION public.registry_items_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $fn$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    NEW.downloads := OLD.downloads;
    NEW.owner_id := OLD.owner_id;
    IF NEW.visibility = 'public' AND OLD.visibility IS DISTINCT FROM 'public' AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
      RAISE EXCEPTION 'ADMIN_ONLY' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.registry_items_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS registry_items_guard ON public.registry_items;
CREATE TRIGGER registry_items_guard BEFORE UPDATE ON public.registry_items
FOR EACH ROW EXECUTE FUNCTION public.registry_items_guard();

UPDATE public.registry_items SET visibility = 'private'
WHERE visibility = 'public' AND owner_id IS NOT NULL AND NOT public.has_role(owner_id, 'admin'::public.app_role);
