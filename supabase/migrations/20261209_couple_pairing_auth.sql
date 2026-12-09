-- ============================================================================
-- MIGRACIÓN: EMPAREJAMIENTO DE CUENTAS POR CÓDIGO DE PAREJA (`couple_links`)
-- ============================================================================
-- Permite que Javier y Karla se registren con su correo (verificado por OTP
-- de Supabase Auth) y conecten sus dos cuentas mediante un código único
-- (ej. KMRG-4829), SIN borrar ni modificar ninguno de los datos ya existentes.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.couple_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invite_code VARCHAR(16) NOT NULL UNIQUE,
    javier_user_id UUID,
    javier_email VARCHAR(255),
    karla_user_id UUID,
    karla_email VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'connected')),
    paired_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_couple_links_javier_uid ON public.couple_links (javier_user_id);
CREATE INDEX IF NOT EXISTS idx_couple_links_karla_uid ON public.couple_links (karla_user_id);

ALTER TABLE public.couple_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "KMRG couple_links lectura propia" ON public.couple_links;
CREATE POLICY "KMRG couple_links lectura propia"
  ON public.couple_links FOR SELECT
  USING (
    auth.uid() IS NOT NULL
    AND (javier_user_id = auth.uid() OR karla_user_id = auth.uid())
  );

-- Habilitar Realtime para que ambos teléfonos vean "Conectados" al instante
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'couple_links'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.couple_links;
    END IF;
END $$;

-- RPC 1: Obtener el estado de conexión del usuario autenticado
CREATE OR REPLACE FUNCTION public.get_my_couple_link()
RETURNS SETOF public.couple_links
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT *
    FROM public.couple_links
    WHERE auth.uid() IS NOT NULL
      AND (javier_user_id = auth.uid() OR karla_user_id = auth.uid())
    ORDER BY updated_at DESC
    LIMIT 1;
$$;

-- RPC 2: Generar (o reutilizar) código de invitación KMRG-XXXX para el usuario autenticado
CREATE OR REPLACE FUNCTION public.create_couple_invite(p_role TEXT)
RETURNS public.couple_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_email TEXT := lower(coalesce(auth.jwt() ->> 'email', ''));
    v_role TEXT := CASE WHEN lower(coalesce(p_role, '')) IN ('karla', 'ella') THEN 'Karla' ELSE 'Javier' END;
    v_existing public.couple_links;
    v_code TEXT;
    v_attempts INT := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión con tu correo antes de generar un código.';
    END IF;

    -- Si el usuario ya tiene un vínculo activo o pendiente, devolverlo
    SELECT * INTO v_existing
    FROM public.couple_links
    WHERE javier_user_id = v_uid OR karla_user_id = v_uid
    ORDER BY updated_at DESC
    LIMIT 1;

    IF FOUND THEN
        RETURN v_existing;
    END IF;

    -- Generar código único formato KMRG-XXXX
    LOOP
        v_attempts := v_attempts + 1;
        v_code := 'KMRG-' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.couple_links WHERE invite_code = v_code) OR v_attempts >= 20;
    END LOOP;

    IF v_role = 'Javier' THEN
        INSERT INTO public.couple_links (invite_code, javier_user_id, javier_email, status)
        VALUES (v_code, v_uid, v_email, 'pending')
        RETURNING * INTO v_existing;
    ELSE
        INSERT INTO public.couple_links (invite_code, karla_user_id, karla_email, status)
        VALUES (v_code, v_uid, v_email, 'pending')
        RETURNING * INTO v_existing;
    END IF;

    RETURN v_existing;
END;
$$;

-- RPC 3: Unirse a la pareja usando el código KMRG-XXXX de la otra persona
CREATE OR REPLACE FUNCTION public.join_couple_with_code(p_invite_code TEXT, p_role TEXT)
RETURNS public.couple_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_email TEXT := lower(coalesce(auth.jwt() ->> 'email', ''));
    v_role TEXT := CASE WHEN lower(coalesce(p_role, '')) IN ('karla', 'ella') THEN 'Karla' ELSE 'Javier' END;
    v_clean_code TEXT := upper(trim(coalesce(p_invite_code, '')));
    v_link public.couple_links;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión con tu correo para conectar tu cuenta.';
    END IF;

    IF v_clean_code = '' THEN
        RAISE EXCEPTION 'Ingresa un código de conexión válido.';
    END IF;

    -- Normalizar si el usuario escribió solo 4 dígitos (ej. 4829 -> KMRG-4829)
    IF v_clean_code ~ '^[0-9]{4}$' THEN
        v_clean_code := 'KMRG-' || v_clean_code;
    END IF;

    SELECT * INTO v_link
    FROM public.couple_links
    WHERE upper(invite_code) = v_clean_code
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Código no encontrado. Verifica con tu pareja que sea correcto.';
    END IF;

    -- Si ya pertenece a este vínculo, devolverlo tal cual
    IF v_link.javier_user_id = v_uid OR v_link.karla_user_id = v_uid THEN
        RETURN v_link;
    END IF;

    -- Asignar al espacio disponible según el rol (o el espacio libre si el otro ya está tomado)
    IF v_role = 'Javier' THEN
        IF v_link.javier_user_id IS NOT NULL AND v_link.javier_user_id <> v_uid THEN
            RAISE EXCEPTION 'El perfil de Javier ya está conectado en este código.';
        END IF;
        UPDATE public.couple_links
        SET javier_user_id = v_uid,
            javier_email = v_email,
            status = CASE WHEN karla_user_id IS NOT NULL THEN 'connected' ELSE 'pending' END,
            paired_at = CASE WHEN karla_user_id IS NOT NULL THEN NOW() ELSE paired_at END,
            updated_at = NOW()
        WHERE id = v_link.id
        RETURNING * INTO v_link;
    ELSE
        IF v_link.karla_user_id IS NOT NULL AND v_link.karla_user_id <> v_uid THEN
            RAISE EXCEPTION 'El perfil de Karla ya está conectado en este código.';
        END IF;
        UPDATE public.couple_links
        SET karla_user_id = v_uid,
            karla_email = v_email,
            status = CASE WHEN javier_user_id IS NOT NULL THEN 'connected' ELSE 'pending' END,
            paired_at = CASE WHEN javier_user_id IS NOT NULL THEN NOW() ELSE paired_at END,
            updated_at = NOW()
        WHERE id = v_link.id
        RETURNING * INTO v_link;
    END IF;

    RETURN v_link;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_couple_link() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_couple_invite(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_couple_with_code(TEXT, TEXT) TO authenticated;
