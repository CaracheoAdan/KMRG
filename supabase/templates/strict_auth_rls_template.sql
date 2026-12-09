-- ============================================================================
-- KMRG · PLANTILLA MANUAL OPCIONAL: SUPABASE AUTH + RLS ESTRICTO
-- ============================================================================
-- UBICACIÓN: `supabase/templates/` (NO se ejecuta automáticamente con `db push`).
--
-- INSTRUCCIONES:
-- 1. Crea las 2 cuentas de la pareja en Supabase Dashboard -> Authentication -> Users.
-- 2. Configura en `mobile-app/.env` y en los secretos de GitHub Actions (EAS):
--      EXPO_PUBLIC_ENABLE_SUPABASE_AUTH=true
--      EXPO_PUBLIC_JAVIER_EMAIL=javier@tu-correo.com
--      EXPO_PUBLIC_KARLA_EMAIL=karla@tu-correo.com
-- 3. Reemplaza los dos correos abajo en `is_kmrg_partner()` y ejecuta este
--    script manualmente en el SQL Editor de Supabase.
--
-- NOTA: No ejecutes este archivo antes de crear ambos usuarios y actualizar la app,
-- ya que cerrará el acceso anónimo (`anon`) a todas las tablas y al bucket de fotos.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_kmrg_partner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.role() = 'authenticated'
    AND (
      EXISTS (
        SELECT 1
        FROM public.couple_links
        WHERE javier_user_id = auth.uid()
           OR karla_user_id = auth.uid()
      )
      OR lower(coalesce(auth.jwt() ->> 'email', '')) IN (
        'javier@tu-correo.com',
        'karla@tu-correo.com'
      )
    );
$$;

-- Aplicar RLS estricto a todas las tablas del sistema KMRG
DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'messages', 'milestones', 'interactions', 'couple_states',
    'daily_answers', 'quiz_questions', 'quiz_attempts', 'gratitude_entries',
    'couple_events', 'important_dates', 'savings_goals', 'savings_contributions',
    'push_tokens', 'push_log', 'love_coupons', 'first_times', 'shared_doodles'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);

      FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
      END LOOP;

      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL USING (public.is_kmrg_partner()) WITH CHECK (public.is_kmrg_partner())',
        'KMRG solo pareja autenticada en ' || tbl,
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- Endurecer bucket de almacenamiento multimedia `kmrg-media` (solo pareja autenticada)
UPDATE storage.buckets
SET public = false
WHERE id = 'kmrg-media';

DROP POLICY IF EXISTS "Permitir lectura publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir subida publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir actualizacion publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir eliminacion publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "KMRG lectura publica multimedia" ON storage.objects;
DROP POLICY IF EXISTS "KMRG subida multimedia pareja" ON storage.objects;
DROP POLICY IF EXISTS "KMRG actualizacion multimedia pareja" ON storage.objects;
DROP POLICY IF EXISTS "KMRG storage solo pareja autenticada" ON storage.objects;

CREATE POLICY "KMRG storage solo pareja autenticada"
  ON storage.objects FOR ALL
  USING (bucket_id = 'kmrg-media' AND public.is_kmrg_partner())
  WITH CHECK (bucket_id = 'kmrg-media' AND public.is_kmrg_partner());
