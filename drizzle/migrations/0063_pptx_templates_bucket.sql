-- PowerPoint templates (Templates → « Présentation et Canva » → Modèles PowerPoint).
-- The slide pictures are public files (public/media/pptx-templates/<slug>/), exported by PowerPoint itself with
-- scripts/import-pptx-templates.ps1 so they look exactly like the original. The editable .pptx files live in this
-- private bucket: no policy is created, so browsers can never list or read it; the server function
-- pptxTemplateLink (src/lib/pptx-templates.functions.ts) checks the plan and returns a signed link valid 2 minutes.
-- Upload the files with: node scripts/upload-pptx-templates.mjs (needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).
-- Rollback:
--   DELETE FROM storage.objects WHERE bucket_id = 'pptx-templates';
--   DELETE FROM storage.buckets WHERE id = 'pptx-templates';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pptx-templates', 'pptx-templates', false, 104857600,
  ARRAY['application/vnd.openxmlformats-officedocument.presentationml.presentation']
)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
