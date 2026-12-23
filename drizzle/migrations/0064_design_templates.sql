-- Templates added by administrators from the admin console (Administration → Templates), no terminal needed: CV,
-- flyers, presentations, invitations, documents… one row per template, filed under its Créativité format.
-- The admin's browser turns the PDF (or pictures) into previews and editable layers (src/lib/template-import.ts) and
-- uploads them to the public bucket « design-templates » (<slug>/slide-NN.webp, thumb-NN.webp, bg-NN.webp,
-- bgthumb-NN.webp, layers.json); the original file (.pptx, .docx, .pdf…) goes to the private bucket
-- « design-template-sources » (<slug>/original.<ext>), downloaded only through the server function
-- designTemplateLink (plan checked, signed link 2 minutes).
-- Everyone reads published rows; only admins (has_role) write rows and files.
-- Rollback:
--   DROP TABLE IF EXISTS public.design_templates;
--   DELETE FROM storage.objects WHERE bucket_id IN ('design-templates', 'design-template-sources');
--   DELETE FROM storage.buckets WHERE id IN ('design-templates', 'design-template-sources');

CREATE TABLE IF NOT EXISTS public.design_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^u-[a-z0-9-]{4,80}$'),
  format text NOT NULL CHECK (format IN ('presentation', 'document', 'cv', 'invoice', 'brochure', 'flyer', 'instagram_post', 'story',
    'facebook_post', 'youtube_thumb', 'logo', 'bio', 'business_card', 'invitation', 'email', 'whiteboard')),
  title_fr text NOT NULL CHECK (char_length(title_fr) BETWEEN 1 AND 120),
  title_en text NOT NULL DEFAULT '' CHECK (char_length(title_en) <= 120),
  desc_fr text NOT NULL DEFAULT '' CHECK (char_length(desc_fr) <= 400),
  desc_en text NOT NULL DEFAULT '' CHECK (char_length(desc_en) <= 400),
  category text NOT NULL DEFAULT '' CHECK (char_length(category) <= 40),
  pages integer NOT NULL CHECK (pages BETWEEN 1 AND 120),
  -- Page size in points (aspect ratio of the pictures).
  w integer NOT NULL CHECK (w > 0),
  h integer NOT NULL CHECK (h > 0),
  fonts text[] NOT NULL DEFAULT '{}',
  layers boolean NOT NULL DEFAULT false,
  -- Original file in « design-template-sources », when one was given.
  source_ext text CHECK (source_ext IS NULL OR source_ext ~ '^[a-z0-9]{2,5}$'),
  source_bytes bigint,
  credit text NOT NULL DEFAULT '' CHECK (char_length(credit) <= 160),
  published boolean NOT NULL DEFAULT true,
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS design_templates_format_idx ON public.design_templates (format, created_at DESC);

ALTER TABLE public.design_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Published templates are public" ON public.design_templates;
CREATE POLICY "Published templates are public" ON public.design_templates FOR SELECT TO anon, authenticated
  USING (published OR public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins add templates" ON public.design_templates;
CREATE POLICY "Admins add templates" ON public.design_templates FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins change templates" ON public.design_templates;
CREATE POLICY "Admins change templates" ON public.design_templates FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins delete templates" ON public.design_templates;
CREATE POLICY "Admins delete templates" ON public.design_templates FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
GRANT SELECT ON public.design_templates TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.design_templates TO authenticated;

-- Previews and layers: public pictures (like public/media), 25 MB per file at most.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('design-templates', 'design-templates', true, 26214400, ARRAY['image/webp', 'image/png', 'image/jpeg', 'application/json'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
-- Original files: private, 100 MB at most.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('design-template-sources', 'design-template-sources', false, 104857600)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit;

DROP POLICY IF EXISTS "Admins write template files" ON storage.objects;
CREATE POLICY "Admins write template files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('design-templates', 'design-template-sources') AND public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins replace template files" ON storage.objects;
CREATE POLICY "Admins replace template files" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('design-templates', 'design-template-sources') AND public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins list template files" ON storage.objects;
CREATE POLICY "Admins list template files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('design-templates', 'design-template-sources') AND public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins delete template files" ON storage.objects;
CREATE POLICY "Admins delete template files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('design-templates', 'design-template-sources') AND public.has_role(auth.uid(), 'admin'::public.app_role));
