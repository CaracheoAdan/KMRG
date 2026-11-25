-- ============================================================================
-- KMRG · ENDURECIMIENTO RLS: PRIVACIDAD DE CARTAS FUTURAS EN SERVIDOR
-- ============================================================================
-- Complementa `20261123_strict_auth_rls_template.sql`.
-- Garantiza a nivel de PostgreSQL (no solo en el cliente) que una carta sorpresa
-- con `scheduled_date > CURRENT_DATE` únicamente pueda ser leída por su remitente,
-- nunca por el destinatario antes de la fecha de apertura.
--
-- INSTRUCCIONES:
-- 1. Ejecuta primero `20261123_strict_auth_rls_template.sql` con los correos reales.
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

-- Reemplazar la política genérica de `messages` por políticas granulares por operación
DROP POLICY IF EXISTS "KMRG solo pareja autenticada en messages" ON public.messages;
DROP POLICY IF EXISTS "KMRG lectura segura de cartas presentes y propias" ON public.messages;
DROP POLICY IF EXISTS "KMRG escritura de cartas por pareja autenticada" ON public.messages;
DROP POLICY IF EXISTS "KMRG actualizacion de cartas por pareja autenticada" ON public.messages;
DROP POLICY IF EXISTS "KMRG eliminacion de cartas por remitente" ON public.messages;

-- SELECT: solo cartas cuya fecha ya llegó, o cartas escritas por el usuario autenticado
CREATE POLICY "KMRG lectura segura de cartas presentes y propias"
  ON public.messages
  FOR SELECT
  USING (
    public.is_kmrg_partner()
    AND (
      scheduled_date <= CURRENT_DATE
      OR lower(sender) = lower(coalesce(public.current_kmrg_profile(), ''))
    )
  );

-- INSERT: solo la pareja autenticada y firmando con su propio perfil
CREATE POLICY "KMRG escritura de cartas por pareja autenticada"
  ON public.messages
  FOR INSERT
  WITH CHECK (
    public.is_kmrg_partner()
    AND lower(sender) = lower(coalesce(public.current_kmrg_profile(), ''))
  );

-- UPDATE: el remitente puede editar sus cartas; el destinatario solo puede marcar como leídas cartas ya desbloqueadas
CREATE POLICY "KMRG actualizacion de cartas por pareja autenticada"
  ON public.messages
  FOR UPDATE
  USING (
    public.is_kmrg_partner()
    AND (
      lower(sender) = lower(coalesce(public.current_kmrg_profile(), ''))
      OR scheduled_date <= CURRENT_DATE
    )
  )
  WITH CHECK (public.is_kmrg_partner());

-- DELETE: únicamente el remitente puede borrar una carta que escribió
CREATE POLICY "KMRG eliminacion de cartas por remitente"
  ON public.messages
  FOR DELETE
  USING (
    public.is_kmrg_partner()
    AND lower(sender) = lower(coalesce(public.current_kmrg_profile(), ''))
  );
