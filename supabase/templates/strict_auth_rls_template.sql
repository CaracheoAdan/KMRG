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

-- Aplicar RLS estricto preservando el aislamiento multi-pareja por `couple_id`
DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'messages', 'milestones', 'interactions', 'couple_states',
    'daily_answers', 'quiz_questions', 'quiz_attempts', 'gratitude_entries',
    'couple_events', 'important_dates', 'savings_goals', 'savings_contributions',
    'push_tokens', 'love_coupons', 'first_times', 'shared_doodles'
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
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_kmrg_partner() AND couple_id = public.current_couple_id()) WITH CHECK (public.is_kmrg_partner() AND couple_id = public.current_couple_id())',
        'KMRG solo pareja autenticada aislada en ' || tbl,
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- `push_log` permanece cerrado a clientes (solo service_role y triggers SECURITY DEFINER)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'push_log'
  ) THEN
    ALTER TABLE public.push_log ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Lectura push_log autenticada" ON public.push_log;
    DROP POLICY IF EXISTS "KMRG solo pareja autenticada en push_log" ON public.push_log;
  END IF;
END $$;

-- Endurecer bucket de almacenamiento multimedia `kmrg-media` (solo pareja autenticada y carpeta propia)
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
  TO authenticated
  USING (
    bucket_id = 'kmrg-media'
    AND public.is_kmrg_partner()
    AND (storage.foldername(name))[1] = public.current_couple_id()::text
  )
  WITH CHECK (
    bucket_id = 'kmrg-media'
    AND public.is_kmrg_partner()
    AND (storage.foldername(name))[1] = public.current_couple_id()::text
  );
