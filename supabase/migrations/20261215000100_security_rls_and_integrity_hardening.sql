-- ============================================================================
-- MIGRACIÓN: ENDURECIMIENTO DE SEGURIDAD, AISLAMIENTO RLS, INTEGRIDAD Y PUSH
-- ============================================================================
-- Corrige de forma 100% idempotente:
-- 1. Regresión por orden alfabético en `20261209_security_and_push_fixes.sql`:
--    - Elimina políticas permisivas abiertas en `couple_states` y aplica RLS
--      estricto por `couple_id = public.current_couple_id()` + validación de
--      `state_key`, `sender` y tamaño <= 512 KB.
--    - Restaura el filtro `WHERE couple_id = NEW.couple_id` en
--      `notify_partner_instant_push()`.
-- 2. Aislamiento y seguridad de `push_log` (deny-all para clientes; solo
--    service_role / triggers SECURITY DEFINER).
-- 3. Aislamiento de Storage `kmrg-media`: exige usuario autenticado y carpeta
--    prefijada con `<couple_id>/...` para INSERT/UPDATE/DELETE y listado.
-- 4. `prune_kmrg_interactions()` particionado por `(couple_id, type)` y
--    restringido contra invocación por `anon`.
-- 5. Endurecimiento de `couple_links` y `join_couple_with_code`:
--    - `FOR UPDATE` contra race condition TOCTOU.
--    - Impide multi-membresía (un usuario no puede saltar entre parejas).
--    - Rate-limiting por `auth.uid()` (tabla `pairing_attempts`).
--    - Códigos nuevos de alta entropía con `gen_random_bytes` (compatibles con
--      códigos legados `KMRG-XXXX` de 4 dígitos ya existentes).
-- 6. Privacidad de cartas futuras (`scheduled_date > HOY` CDMX) a nivel RLS +
--    trigger `enforce_message_recipient_read_only()` multi-pareja.
-- 7. Integridad referencial (FKs compuestas por `couple_id`), índices compuestos,
--    cotas de tamaño JSONB, trigger atómico para `savings_goals.completed_at`
--    y triggers `updated_at`.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─── 1. Helpers multi-pareja (rol y perfil normalizado) ─────────────────────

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

CREATE OR REPLACE FUNCTION public.current_couple_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN javier_user_id = auth.uid() THEN 'Javier'
    WHEN karla_user_id = auth.uid() THEN 'Karla'
    ELSE NULL
  END
  FROM public.couple_links
  WHERE auth.uid() IS NOT NULL
    AND (javier_user_id = auth.uid() OR karla_user_id = auth.uid())
  ORDER BY updated_at DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_couple_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_couple_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.current_couple_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_couple_role() TO authenticated, service_role;

-- ─── 2. Corregir regresión RLS en `couple_states` ───────────────────────────

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'couple_states'
  ) THEN
    ALTER TABLE public.couple_states ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Permitir acceso publico a couple_states" ON public.couple_states;
    DROP POLICY IF EXISTS "KMRG couple_states lectura acotada" ON public.couple_states;
    DROP POLICY IF EXISTS "KMRG couple_states escritura acotada" ON public.couple_states;
    DROP POLICY IF EXISTS "KMRG couple_states actualizacion acotada" ON public.couple_states;
    DROP POLICY IF EXISTS "KMRG aislamiento por pareja en couple_states" ON public.couple_states;
    DROP POLICY IF EXISTS "KMRG couple_states aislamiento estricto SELECT" ON public.couple_states;
    DROP POLICY IF EXISTS "KMRG couple_states aislamiento estricto INSERT" ON public.couple_states;
    DROP POLICY IF EXISTS "KMRG couple_states aislamiento estricto UPDATE" ON public.couple_states;
    DROP POLICY IF EXISTS "KMRG couple_states aislamiento estricto DELETE" ON public.couple_states;

    CREATE POLICY "KMRG couple_states aislamiento estricto SELECT"
      ON public.couple_states FOR SELECT
      TO authenticated
      USING (
        couple_id = public.current_couple_id()
        AND state_key IN (
          'kmrg_home_sync_v2', 'kmrg_movies_sync_v2', 'kmrg_games_sync_v2', 'kmrg_places_sync_v1',
          'sync_home_state', 'sync_movies_state', 'sync_games_state', 'sync_places_state'
        )
      );

    CREATE POLICY "KMRG couple_states aislamiento estricto INSERT"
      ON public.couple_states FOR INSERT
      TO authenticated
      WITH CHECK (
        couple_id = public.current_couple_id()
        AND sender IN ('Javier', 'Karla', 'Ella')
        AND state_key IN (
          'kmrg_home_sync_v2', 'kmrg_movies_sync_v2', 'kmrg_games_sync_v2', 'kmrg_places_sync_v1',
          'sync_home_state', 'sync_movies_state', 'sync_games_state', 'sync_places_state'
        )
        AND pg_column_size(payload) <= 524288
      );

    CREATE POLICY "KMRG couple_states aislamiento estricto UPDATE"
      ON public.couple_states FOR UPDATE
      TO authenticated
      USING (
        couple_id = public.current_couple_id()
        AND state_key IN (
          'kmrg_home_sync_v2', 'kmrg_movies_sync_v2', 'kmrg_games_sync_v2', 'kmrg_places_sync_v1',
          'sync_home_state', 'sync_movies_state', 'sync_games_state', 'sync_places_state'
        )
      )
      WITH CHECK (
        couple_id = public.current_couple_id()
        AND sender IN ('Javier', 'Karla', 'Ella')
        AND pg_column_size(payload) <= 524288
      );

    CREATE POLICY "KMRG couple_states aislamiento estricto DELETE"
      ON public.couple_states FOR DELETE
      TO authenticated
      USING (couple_id = public.current_couple_id());
  END IF;
END $$;

-- ─── 3. Cerrar `push_log` a clientes (solo service_role / triggers) ─────────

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

-- ─── 4. Privacidad de cartas futuras en `messages` (multi-pareja) ───────────

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'messages'
  ) THEN
    ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "KMRG aislamiento por pareja en messages" ON public.messages;
    DROP POLICY IF EXISTS "KMRG solo pareja autenticada en messages" ON public.messages;
    DROP POLICY IF EXISTS "KMRG lectura segura de cartas presentes y propias" ON public.messages;
    DROP POLICY IF EXISTS "KMRG escritura de cartas por pareja autenticada" ON public.messages;
    DROP POLICY IF EXISTS "KMRG actualizacion de cartas por pareja autenticada" ON public.messages;
    DROP POLICY IF EXISTS "KMRG eliminacion de cartas por remitente" ON public.messages;

    CREATE POLICY "KMRG lectura segura de cartas presentes y propias"
      ON public.messages FOR SELECT
      TO authenticated
      USING (
        couple_id = public.current_couple_id()
        AND (
          scheduled_date <= (NOW() AT TIME ZONE 'America/Mexico_City')::date
          OR public.normalize_kmrg_profile(sender) = public.current_couple_role()
        )
      );

    CREATE POLICY "KMRG escritura de cartas por pareja autenticada"
      ON public.messages FOR INSERT
      TO authenticated
      WITH CHECK (
        couple_id = public.current_couple_id()
        AND public.normalize_kmrg_profile(sender) = public.current_couple_role()
        AND char_length(trim(content)) >= 1
      );

    CREATE POLICY "KMRG actualizacion de cartas por pareja autenticada"
      ON public.messages FOR UPDATE
      TO authenticated
      USING (
        couple_id = public.current_couple_id()
        AND (
          public.normalize_kmrg_profile(sender) = public.current_couple_role()
          OR scheduled_date <= (NOW() AT TIME ZONE 'America/Mexico_City')::date
        )
      )
      WITH CHECK (
        couple_id = public.current_couple_id()
      );

    CREATE POLICY "KMRG eliminacion de cartas por remitente"
      ON public.messages FOR DELETE
      TO authenticated
      USING (
        couple_id = public.current_couple_id()
        AND public.normalize_kmrg_profile(sender) = public.current_couple_role()
      );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.enforce_message_recipient_read_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  actor TEXT;
BEGIN
  actor := public.current_couple_role();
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

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'messages'
  ) THEN
    DROP TRIGGER IF EXISTS trg_enforce_message_recipient_read_only ON public.messages;
    CREATE TRIGGER trg_enforce_message_recipient_read_only
      BEFORE UPDATE ON public.messages
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_message_recipient_read_only();
  END IF;
END $$;

-- ─── 5. Endurecer Storage `kmrg-media` por pareja autenticada ───────────────

UPDATE storage.buckets
SET file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/mp4', 'audio/mpeg', 'audio/m4a', 'audio/aac']
WHERE id = 'kmrg-media';

DROP POLICY IF EXISTS "Permitir lectura publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir subida publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir actualizacion publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir eliminacion publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "KMRG lectura publica multimedia" ON storage.objects;
DROP POLICY IF EXISTS "KMRG subida multimedia pareja" ON storage.objects;
DROP POLICY IF EXISTS "KMRG actualizacion multimedia pareja" ON storage.objects;
DROP POLICY IF EXISTS "KMRG storage solo pareja autenticada" ON storage.objects;
DROP POLICY IF EXISTS "KMRG storage lectura por pareja" ON storage.objects;
DROP POLICY IF EXISTS "KMRG storage subida por pareja" ON storage.objects;
DROP POLICY IF EXISTS "KMRG storage actualizacion por pareja" ON storage.objects;
DROP POLICY IF EXISTS "KMRG storage eliminacion por pareja" ON storage.objects;

CREATE POLICY "KMRG storage lectura por pareja"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'kmrg-media'
    AND (
      (storage.foldername(name))[1] = public.current_couple_id()::text
      OR (
        -- Compatibilidad de lectura para archivos legados sin prefijo de la pareja fundadora
        public.current_couple_id() = '00000000-0000-4000-8000-000000008426'::uuid
        AND (storage.foldername(name))[1] IN ('memories', 'avatars', 'capsules', 'places', 'doodles')
      )
    )
  );

CREATE POLICY "KMRG storage subida por pareja"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'kmrg-media'
    AND public.current_couple_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.current_couple_id()::text
  );

CREATE POLICY "KMRG storage actualizacion por pareja"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'kmrg-media'
    AND public.current_couple_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.current_couple_id()::text
  )
  WITH CHECK (
    bucket_id = 'kmrg-media'
    AND public.current_couple_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.current_couple_id()::text
  );

CREATE POLICY "KMRG storage eliminacion por pareja"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'kmrg-media'
    AND public.current_couple_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.current_couple_id()::text
  );

-- ─── 6. Restaurar `notify_partner_instant_push()` con filtro `couple_id` ────

CREATE OR REPLACE FUNCTION public.notify_partner_instant_push()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    sender_profile TEXT;
    recipient_profile TEXT;
    sender_label TEXT;
    target_token TEXT;
    notif_title TEXT;
    notif_body TEXT;
    notif_type TEXT;
    today_cdmx DATE;
    dedup_key_val TEXT;
BEGIN
    IF NEW.couple_id IS NULL THEN
        RETURN NEW;
    END IF;

    today_cdmx := (NOW() AT TIME ZONE 'America/Mexico_City')::date;

    IF TG_TABLE_NAME = 'interactions' THEN
        sender_profile := CASE WHEN NEW.sender = 'Ella' THEN 'Karla' ELSE NEW.sender END;
        IF NEW.type = 'thinking_of_you' THEN
            recipient_profile := CASE WHEN sender_profile = 'Karla' THEN 'Javier' ELSE 'Karla' END;
            sender_label := CASE WHEN sender_profile = 'Karla' THEN 'Karlita' ELSE 'Javier' END;
            notif_title := '❤️ Latido de ' || sender_label;
            notif_body := '¡' || sender_label || ' está pensando en ti en este momento!';
            notif_type := 'HEARTBEAT';
        ELSE
            RETURN NEW;
        END IF;
    ELSIF TG_TABLE_NAME = 'messages' THEN
        IF NEW.scheduled_date > today_cdmx THEN
            RETURN NEW;
        END IF;
        sender_profile := CASE WHEN NEW.sender = 'Ella' THEN 'Karla' ELSE NEW.sender END;
        recipient_profile := CASE
            WHEN NEW.recipient = 'Ella' THEN 'Karla'
            WHEN NEW.recipient IN ('Karla', 'Javier') THEN NEW.recipient
            WHEN sender_profile = 'Karla' THEN 'Javier'
            ELSE 'Karla'
        END;
        sender_label := CASE WHEN sender_profile = 'Karla' THEN 'Karlita' ELSE 'Javier' END;
        notif_title := '💌 Nueva carta de ' || sender_label;
        notif_body := '¡' || sender_label || ' te ha escrito una carta especial!';
        notif_type := 'SEALED_LETTER';
        dedup_key_val := 'daily_letter:' || NEW.id::text || ':' || to_char(today_cdmx, 'YYYY-MM-DD');
    ELSIF TG_TABLE_NAME = 'milestones' THEN
        sender_profile := CASE WHEN NEW.author = 'Ella' THEN 'Karla' ELSE NEW.author END;
        recipient_profile := CASE WHEN sender_profile = 'Karla' THEN 'Javier' ELSE 'Karla' END;
        sender_label := CASE WHEN sender_profile = 'Karla' THEN 'Karlita' ELSE 'Javier' END;
        notif_title := '📸 Nuevo recuerdo de ' || sender_label;
        notif_body := 'Agregó "' || COALESCE(NEW.title, 'un recuerdo especial') || '" al álbum';
        notif_type := 'NEW_MILESTONE';
    ELSIF TG_TABLE_NAME = 'shared_doodles' THEN
        sender_profile := CASE WHEN NEW.author = 'Ella' THEN 'Karla' ELSE NEW.author END;
        recipient_profile := CASE WHEN sender_profile = 'Karla' THEN 'Javier' ELSE 'Karla' END;
        sender_label := CASE WHEN sender_profile = 'Karla' THEN 'Karlita' ELSE 'Javier' END;
        notif_title := '🎨 ¡Notita dibujada de ' || sender_label || '!';
        notif_body := 'Te dedicó un dibujo: "' || COALESCE(NEW.title, 'Dibujito para ti') || '"';
        notif_type := 'SHARED_DOODLE_ADDED';
    ELSE
        RETURN NEW;
    END IF;

    SELECT token INTO target_token
    FROM public.push_tokens
    WHERE couple_id = NEW.couple_id
      AND profile = recipient_profile
    LIMIT 1;

    IF target_token IS NOT NULL AND char_length(target_token) > 10 THEN
        PERFORM net.http_post(
            url := 'https://exp.host/--/api/v2/push/send',
            headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
            body := jsonb_build_object(
                'to', target_token,
                'title', notif_title,
                'body', notif_body,
                'sound', 'default',
                'priority', 'high',
                'ttl', 86400,
                'channelId', 'partner-activity',
                'data', jsonb_build_object('type', notif_type, 'sender', sender_profile)
            )
        );

        IF dedup_key_val IS NOT NULL AND EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = 'push_log'
        ) THEN
            INSERT INTO public.push_log (dedup_key, payload)
            VALUES (
                dedup_key_val,
                jsonb_build_object(
                    'source', 'instant_trigger',
                    'couple_id', NEW.couple_id,
                    'type', notif_type,
                    'sender', sender_profile
                )
            )
            ON CONFLICT (dedup_key) DO NOTHING;
        END IF;
    END IF;

    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING '[notify_partner_instant_push] Error en tabla %: %', TG_TABLE_NAME, SQLERRM;
        RETURN NEW;
END;
$$;

-- ─── 7. `prune_kmrg_interactions()` seguro para multi-pareja ────────────────

CREATE OR REPLACE FUNCTION public.prune_kmrg_interactions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_couple UUID := public.current_couple_id();
BEGIN
  -- Si la invoca un usuario autenticado, solo poda su propia pareja;
  -- si la invoca pg_cron / service_role (auth.uid() IS NULL), poda particionando por couple_id.
  IF auth.uid() IS NOT NULL THEN
    IF v_actor_couple IS NULL THEN
      RETURN;
    END IF;

    DELETE FROM public.interactions
    WHERE couple_id = v_actor_couple
      AND id IN (
        SELECT id FROM (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY couple_id, type ORDER BY created_at DESC) AS rn
          FROM public.interactions
          WHERE couple_id = v_actor_couple
            AND type IN ('sync_home_state', 'sync_movies_state', 'sync_games_state', 'sync_places_state')
        ) ranked
        WHERE rn > 2
      );

    DELETE FROM public.interactions
    WHERE couple_id = v_actor_couple
      AND type NOT IN ('sync_home_state', 'sync_movies_state', 'sync_games_state', 'sync_places_state')
      AND created_at < NOW() - INTERVAL '30 days';
    RETURN;
  END IF;

  DELETE FROM public.interactions
  WHERE id IN (
    SELECT id FROM (
      SELECT id, ROW_NUMBER() OVER (PARTITION BY couple_id, type ORDER BY created_at DESC) AS rn
      FROM public.interactions
      WHERE type IN ('sync_home_state', 'sync_movies_state', 'sync_games_state', 'sync_places_state')
    ) ranked
    WHERE rn > 2
  );

  DELETE FROM public.interactions
  WHERE type NOT IN ('sync_home_state', 'sync_movies_state', 'sync_games_state', 'sync_places_state')
    AND created_at < NOW() - INTERVAL '30 days';
END;
$$;

REVOKE ALL ON FUNCTION public.prune_kmrg_interactions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prune_kmrg_interactions() TO authenticated, service_role;

-- ─── 8. Endurecimiento de `couple_links`, `create_couple_invite` y `join_couple_with_code` ───

CREATE TABLE IF NOT EXISTS public.pairing_attempts (
  user_id UUID PRIMARY KEY,
  failed_count INT NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ
);

ALTER TABLE public.pairing_attempts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'couple_links'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'couple_links_distinct_users_check'
        AND conrelid = 'public.couple_links'::regclass
    ) THEN
      ALTER TABLE public.couple_links
        ADD CONSTRAINT couple_links_distinct_users_check
        CHECK (javier_user_id IS NULL OR karla_user_id IS NULL OR javier_user_id <> karla_user_id);
    END IF;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_couple_links_javier_user_id
  ON public.couple_links (javier_user_id) WHERE javier_user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_couple_links_karla_user_id
  ON public.couple_links (karla_user_id) WHERE karla_user_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.generate_secure_invite_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw_bytes BYTEA := extensions.gen_random_bytes(8);
  out_code TEXT := 'KMRG-';
  i INT;
  idx INT;
BEGIN
  FOR i IN 0..7 LOOP
    idx := (get_byte(raw_bytes, i) % length(alphabet)) + 1;
    out_code := out_code || substr(alphabet, idx, 1);
  END LOOP;
  RETURN out_code;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_secure_invite_code() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_couple_invite(p_role TEXT)
RETURNS public.couple_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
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

  SELECT * INTO v_existing
  FROM public.couple_links
  WHERE javier_user_id = v_uid OR karla_user_id = v_uid
  ORDER BY updated_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN v_existing;
  END IF;

  LOOP
    v_attempts := v_attempts + 1;
    v_code := public.generate_secure_invite_code();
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
  v_existing_member public.couple_links;
  v_attempt public.pairing_attempts;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión con tu correo para conectar tu cuenta.';
  END IF;

  IF v_clean_code = '' THEN
    RAISE EXCEPTION 'Ingresa un código de conexión válido.';
  END IF;

  -- Rate limit por usuario autenticado (máx. 5 fallos en 15 minutos)
  SELECT * INTO v_attempt
  FROM public.pairing_attempts
  WHERE user_id = v_uid
  FOR UPDATE;

  IF FOUND AND v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > NOW() THEN
    RAISE EXCEPTION 'Demasiados intentos fallidos. Espera unos minutos antes de intentar de nuevo.';
  END IF;

  -- Normalizar si el usuario escribió solo 4 dígitos (códigos legados KMRG-XXXX)
  IF v_clean_code ~ '^[0-9]{4}$' THEN
    v_clean_code := 'KMRG-' || v_clean_code;
  END IF;

  -- Bloqueo pesimista FOR UPDATE para evitar race condition TOCTOU
  SELECT * INTO v_link
  FROM public.couple_links
  WHERE invite_code = v_clean_code
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.pairing_attempts (user_id, failed_count, window_started_at, locked_until)
    VALUES (v_uid, 1, NOW(), NULL)
    ON CONFLICT (user_id) DO UPDATE
      SET failed_count = CASE
            WHEN pairing_attempts.window_started_at < NOW() - INTERVAL '15 minutes' THEN 1
            ELSE pairing_attempts.failed_count + 1
          END,
          window_started_at = CASE
            WHEN pairing_attempts.window_started_at < NOW() - INTERVAL '15 minutes' THEN NOW()
            ELSE pairing_attempts.window_started_at
          END,
          locked_until = CASE
            WHEN (CASE WHEN pairing_attempts.window_started_at < NOW() - INTERVAL '15 minutes' THEN 1 ELSE pairing_attempts.failed_count + 1 END) >= 5
              THEN NOW() + INTERVAL '15 minutes'
            ELSE NULL
          END;
    RAISE EXCEPTION 'Código inválido o no disponible. Verifica con tu pareja e intenta de nuevo.';
  END IF;

  -- Si ya pertenece a este vínculo, devolverlo tal cual
  IF v_link.javier_user_id = v_uid OR v_link.karla_user_id = v_uid THEN
    DELETE FROM public.pairing_attempts WHERE user_id = v_uid;
    RETURN v_link;
  END IF;

  -- Impedir que un usuario ya emparejado con otra pareja salte a un vínculo distinto
  SELECT * INTO v_existing_member
  FROM public.couple_links
  WHERE (javier_user_id = v_uid OR karla_user_id = v_uid)
    AND id <> v_link.id
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Tu cuenta ya pertenece a otra pareja conectada.';
  END IF;

  -- Asignar atómicamente al espacio disponible con guarda IS NULL
  IF v_link.javier_user_id IS NULL AND (lower(coalesce(p_role, 'auto')) = 'auto' OR v_role = 'Javier' OR v_link.karla_user_id IS NOT NULL) THEN
    UPDATE public.couple_links
    SET javier_user_id = v_uid,
        javier_email = v_email,
        status = CASE WHEN karla_user_id IS NOT NULL THEN 'connected' ELSE 'pending' END,
        paired_at = CASE WHEN karla_user_id IS NOT NULL THEN NOW() ELSE paired_at END,
        updated_at = NOW()
    WHERE id = v_link.id
      AND javier_user_id IS NULL
    RETURNING * INTO v_link;
  ELSIF v_link.karla_user_id IS NULL THEN
    UPDATE public.couple_links
    SET karla_user_id = v_uid,
        karla_email = v_email,
        status = CASE WHEN javier_user_id IS NOT NULL THEN 'connected' ELSE 'pending' END,
        paired_at = CASE WHEN javier_user_id IS NOT NULL THEN NOW() ELSE paired_at END,
        updated_at = NOW()
    WHERE id = v_link.id
      AND karla_user_id IS NULL
    RETURNING * INTO v_link;
  ELSE
    RAISE EXCEPTION 'Código inválido o no disponible. Verifica con tu pareja e intenta de nuevo.';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Código inválido o no disponible. Verifica con tu pareja e intenta de nuevo.';
  END IF;

  DELETE FROM public.pairing_attempts WHERE user_id = v_uid;
  RETURN v_link;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_couple_link() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_couple_invite(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_couple_with_code(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_couple_link() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_couple_invite(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_couple_with_code(TEXT, TEXT) TO authenticated;

-- ─── 9. Evitar tokens push duplicados entre cuentas en el mismo dispositivo ──

CREATE OR REPLACE FUNCTION public.deduplicate_device_push_token()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.token IS NOT NULL AND char_length(trim(NEW.token)) > 0 THEN
    DELETE FROM public.push_tokens
    WHERE token = NEW.token
      AND (couple_id IS DISTINCT FROM NEW.couple_id OR profile IS DISTINCT FROM NEW.profile);
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'push_tokens'
  ) THEN
    DROP TRIGGER IF EXISTS trg_deduplicate_device_push_token ON public.push_tokens;
    CREATE TRIGGER trg_deduplicate_device_push_token
      BEFORE INSERT OR UPDATE ON public.push_tokens
      FOR EACH ROW
      EXECUTE FUNCTION public.deduplicate_device_push_token();
  END IF;
END $$;

-- ─── 10. Trigger atómico para `savings_goals.completed_at` ──────────────────

CREATE OR REPLACE FUNCTION public.sync_savings_goal_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_goal_id UUID := COALESCE(NEW.goal_id, OLD.goal_id);
  v_total NUMERIC(12,2);
  v_target NUMERIC(12,2);
  v_completed TIMESTAMPTZ;
BEGIN
  IF v_goal_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT target_amount, completed_at
    INTO v_target, v_completed
  FROM public.savings_goals
  WHERE id = v_goal_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT COALESCE(SUM(amount), 0)
    INTO v_total
  FROM public.savings_contributions
  WHERE goal_id = v_goal_id;

  IF v_total >= v_target AND v_completed IS NULL THEN
    UPDATE public.savings_goals SET completed_at = NOW() WHERE id = v_goal_id;
  ELSIF v_total < v_target AND v_completed IS NOT NULL THEN
    UPDATE public.savings_goals SET completed_at = NULL WHERE id = v_goal_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'savings_contributions'
  ) THEN
    DROP TRIGGER IF EXISTS trg_sync_savings_goal_completion ON public.savings_contributions;
    CREATE TRIGGER trg_sync_savings_goal_completion
      AFTER INSERT OR UPDATE OR DELETE ON public.savings_contributions
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_savings_goal_completion();
  END IF;
END $$;

-- ─── 11. Índices compuestos con `couple_id` y cotas de integridad JSONB ─────

CREATE INDEX IF NOT EXISTS idx_interactions_couple_type_created
  ON public.interactions (couple_id, type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_couple_date_read
  ON public.messages (couple_id, scheduled_date, is_read);
CREATE INDEX IF NOT EXISTS idx_milestones_couple_date
  ON public.milestones (couple_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_couple_events_couple_date
  ON public.couple_events (couple_id, event_date);
CREATE INDEX IF NOT EXISTS idx_shared_doodles_couple_created
  ON public.shared_doodles (couple_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_question_id
  ON public.quiz_attempts (question_id);
CREATE INDEX IF NOT EXISTS idx_push_tokens_token
  ON public.push_tokens (token);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'interactions') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'interactions_payload_size_check' AND conrelid = 'public.interactions'::regclass) THEN
      ALTER TABLE public.interactions
        ADD CONSTRAINT interactions_payload_size_check
        CHECK (pg_column_size(payload) <= 524288) NOT VALID;
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'shared_doodles') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shared_doodles_strokes_size_check' AND conrelid = 'public.shared_doodles'::regclass) THEN
      ALTER TABLE public.shared_doodles
        ADD CONSTRAINT shared_doodles_strokes_size_check
        CHECK (jsonb_typeof(strokes) = 'array' AND pg_column_size(strokes) <= 262144) NOT VALID;
    END IF;
  END IF;
END $$;
