-- ============================================================================
-- KMRG · PLANTILLA MANUAL OPCIONAL: PRIVACIDAD DE CARTAS FUTURAS EN SERVIDOR
-- ============================================================================
-- UBICACIÓN: `supabase/templates/` (NO se ejecuta automáticamente con `db push`).
-- Complementa `supabase/templates/strict_auth_rls_template.sql`.
-- Garantiza a nivel de PostgreSQL (no solo en el cliente) que:
--   1. Una carta sorpresa con `scheduled_date > HOY` únicamente pueda ser leída
--      por su remitente (soportando el valor legacy 'Ella' como 'Karla').
--   2. El destinatario solo pueda marcar `is_read = true` en cartas desbloqueadas
--      y nunca modificar `content`, `sender`, `recipient`, `scheduled_date` ni `theme_color`.
--
-- INSTRUCCIONES:
-- 1. Ejecuta primero `strict_auth_rls_template.sql` con los correos reales.
-- 2. Reemplaza los dos correos abajo y ejecuta este script en el SQL Editor.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_kmrg_profile()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT CASE lower(coalesce(auth.jwt() ->> 'email', ''))
    WHEN 'javier@tu-correo.com' THEN 'Javier'
    WHEN 'karla@tu-correo.com' THEN 'Karla'
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.normalize_kmrg_profile(raw_profile TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN lower(coalesce(raw_profile, '')) IN ('ella', 'karla') THEN 'Karla'
    WHEN lower(coalesce(raw_profile, '')) = 'javier' THEN 'Javier'
    ELSE raw_profile
  END;
$$;

-- Reemplazar la política genérica de `messages` por políticas granulares por operación
DROP POLICY IF EXISTS "KMRG solo pareja autenticada en messages" ON public.messages;
DROP POLICY IF EXISTS "KMRG lectura segura de cartas presentes y propias" ON public.messages;
DROP POLICY IF EXISTS "KMRG escritura de cartas por pareja autenticada" ON public.messages;
DROP POLICY IF EXISTS "KMRG actualizacion de cartas por pareja autenticada" ON public.messages;
DROP POLICY IF EXISTS "KMRG eliminacion de cartas por remitente" ON public.messages;

-- SELECT: solo cartas de la propia pareja cuya fecha ya llegó (hora CDMX), o cartas escritas por el usuario autenticado
CREATE POLICY "KMRG lectura segura de cartas presentes y propias"
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (
    public.is_kmrg_partner()
    AND couple_id = public.current_couple_id()
    AND (
      scheduled_date <= (NOW() AT TIME ZONE 'America/Mexico_City')::date
      OR public.normalize_kmrg_profile(sender) = COALESCE(public.current_couple_role(), public.current_kmrg_profile())
    )
  );

-- INSERT: solo la pareja autenticada dentro de su couple_id y firmando con su propio perfil
CREATE POLICY "KMRG escritura de cartas por pareja autenticada"
  ON public.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_kmrg_partner()
    AND couple_id = public.current_couple_id()
    AND public.normalize_kmrg_profile(sender) = COALESCE(public.current_couple_role(), public.current_kmrg_profile())
  );

-- UPDATE: remitente puede editar sus cartas; destinatario solo cartas ya desbloqueadas de su pareja
CREATE POLICY "KMRG actualizacion de cartas por pareja autenticada"
  ON public.messages
  FOR UPDATE
  TO authenticated
  USING (
    public.is_kmrg_partner()
    AND couple_id = public.current_couple_id()
    AND (
      public.normalize_kmrg_profile(sender) = COALESCE(public.current_couple_role(), public.current_kmrg_profile())
      OR scheduled_date <= (NOW() AT TIME ZONE 'America/Mexico_City')::date
    )
  )
  WITH CHECK (
    public.is_kmrg_partner()
    AND couple_id = public.current_couple_id()
  );

-- Trigger de protección de columnas: impide que el destinatario altere campos distintos de `is_read`
CREATE OR REPLACE FUNCTION public.enforce_message_recipient_read_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  actor TEXT;
BEGIN
  actor := COALESCE(public.current_couple_role(), public.current_kmrg_profile());
  IF actor IS NOT NULL AND public.normalize_kmrg_profile(OLD.sender) <> actor THEN
    IF NEW.content IS DISTINCT FROM OLD.content
       OR NEW.sender IS DISTINCT FROM OLD.sender
       OR NEW.recipient IS DISTINCT FROM OLD.recipient
       OR NEW.scheduled_date IS DISTINCT FROM OLD.scheduled_date
       OR NEW.theme_color IS DISTINCT FROM OLD.theme_color
       OR NEW.couple_id IS DISTINCT FROM OLD.couple_id
    THEN
      RAISE EXCEPTION 'El destinatario solo puede actualizar el estado de lectura (is_read) de la carta.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_message_recipient_read_only ON public.messages;
CREATE TRIGGER trg_enforce_message_recipient_read_only
  BEFORE UPDATE ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_message_recipient_read_only();

-- DELETE: únicamente el remitente puede borrar una carta que escribió dentro de su pareja
CREATE POLICY "KMRG eliminacion de cartas por remitente"
  ON public.messages
  FOR DELETE
  TO authenticated
  USING (
    public.is_kmrg_partner()
    AND couple_id = public.current_couple_id()
    AND public.normalize_kmrg_profile(sender) = COALESCE(public.current_couple_role(), public.current_kmrg_profile())
  );
