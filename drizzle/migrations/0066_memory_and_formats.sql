-- 1) Chat memory: what TechNova remembers about each user across conversations (src/lib/memory.server.ts).
--    One short text per account (durable facts the user gave about themself: name, job, business, city, goals,
--    style preferences), written only by /api/chat with the service role; the owner reads and clears it in
--    Settings → « Mémoire », and can switch it off (profiles.chat_memory = false: nothing read, nothing written).
-- 2) design_templates: six more Créativité formats for the admin's templates (poster, menu, letterhead, diploma,
--    border, other).
-- Rollback: DROP TABLE IF EXISTS public.user_memories; ALTER TABLE public.profiles DROP COLUMN IF EXISTS chat_memory;
--   (and restore the 0064 format list).

CREATE TABLE IF NOT EXISTS public.user_memories (
  owner_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '' CHECK (char_length(content) <= 2000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_memories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Owners read their memory" ON public.user_memories;
CREATE POLICY "Owners read their memory" ON public.user_memories FOR SELECT TO authenticated USING (owner_id = auth.uid());
DROP POLICY IF EXISTS "Owners clear their memory" ON public.user_memories;
CREATE POLICY "Owners clear their memory" ON public.user_memories FOR DELETE TO authenticated USING (owner_id = auth.uid());
-- No insert / update policy: only the server (service role) writes the memory.
REVOKE INSERT, UPDATE ON public.user_memories FROM anon, authenticated;
GRANT SELECT, DELETE ON public.user_memories TO authenticated;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS chat_memory boolean NOT NULL DEFAULT true;

DO $$
DECLARE c text;
BEGIN
  SELECT con.conname INTO c FROM pg_constraint con
    JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = ANY (con.conkey)
   WHERE con.conrelid = 'public.design_templates'::regclass AND con.contype = 'c' AND a.attname = 'format' LIMIT 1;
  IF c IS NOT NULL THEN EXECUTE format('ALTER TABLE public.design_templates DROP CONSTRAINT %I', c); END IF;
END $$;
ALTER TABLE public.design_templates ADD CONSTRAINT design_templates_format_check CHECK (format IN (
  'presentation', 'document', 'cv', 'invoice', 'brochure', 'flyer', 'instagram_post', 'story', 'facebook_post',
  'youtube_thumb', 'logo', 'bio', 'business_card', 'invitation', 'email', 'whiteboard',
  'poster', 'menu', 'letterhead', 'diploma', 'border', 'other'));
