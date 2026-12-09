-- ============================================================================
-- MIGRACIÓN: ENDURECIMIENTO DE couple_states, STORAGE Y PUSH SIN DUPLICADOS
-- ============================================================================
-- 1. Endurece las políticas RLS de `couple_states` (omitida en 20261104).
-- 2. Deduplica las políticas de Storage en el bucket `kmrg-media`.
-- 3. Actualiza `notify_partner_instant_push()` para registrar `push_log` en
--    cartas del mismo día (evitando push duplicado con `daily-push` a las 7 AM)
--    y emitir `RAISE WARNING` en caso de error en lugar de silenciarlo.
-- ============================================================================

-- 1. Endurecimiento RLS de `couple_states`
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

    CREATE POLICY "KMRG couple_states lectura acotada"
      ON public.couple_states FOR SELECT
      USING (
        state_key IN (
          'kmrg_home_sync_v2',
          'kmrg_movies_sync_v2',
          'kmrg_games_sync_v2',
          'kmrg_places_sync_v1',
          'sync_home_state',
          'sync_movies_state',
          'sync_games_state',
          'sync_places_state'
        )
      );

    CREATE POLICY "KMRG couple_states escritura acotada"
      ON public.couple_states FOR INSERT
      WITH CHECK (
        sender IN ('Javier', 'Karla', 'Ella')
        AND state_key IN (
          'kmrg_home_sync_v2',
          'kmrg_movies_sync_v2',
          'kmrg_games_sync_v2',
          'kmrg_places_sync_v1',
          'sync_home_state',
          'sync_movies_state',
          'sync_games_state',
          'sync_places_state'
        )
        AND pg_column_size(payload) <= 524288
      );

    CREATE POLICY "KMRG couple_states actualizacion acotada"
      ON public.couple_states FOR UPDATE
      USING (
        state_key IN (
          'kmrg_home_sync_v2',
          'kmrg_movies_sync_v2',
          'kmrg_games_sync_v2',
          'kmrg_places_sync_v1',
          'sync_home_state',
          'sync_movies_state',
          'sync_games_state',
          'sync_places_state'
        )
      )
      WITH CHECK (
        sender IN ('Javier', 'Karla', 'Ella')
        AND pg_column_size(payload) <= 524288
      );
  END IF;
END $$;

-- 2. Deduplicar políticas de Storage en `kmrg-media` (manteniendo límite 10 MB)
UPDATE storage.buckets
SET file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'audio/mp4', 'audio/mpeg', 'audio/m4a']
WHERE id = 'kmrg-media';

DROP POLICY IF EXISTS "Permitir lectura publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir subida publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir actualizacion publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "Permitir eliminacion publica kmrg-media" ON storage.objects;
DROP POLICY IF EXISTS "KMRG lectura publica multimedia" ON storage.objects;
DROP POLICY IF EXISTS "KMRG subida multimedia pareja" ON storage.objects;
DROP POLICY IF EXISTS "KMRG actualizacion multimedia pareja" ON storage.objects;

CREATE POLICY "KMRG lectura publica multimedia"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'kmrg-media');

CREATE POLICY "KMRG subida multimedia pareja"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'kmrg-media');

CREATE POLICY "KMRG actualizacion multimedia pareja"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'kmrg-media')
  WITH CHECK (bucket_id = 'kmrg-media');

-- 3. Trigger de push instantáneo con deduplicación en `push_log` y logging de errores
CREATE OR REPLACE FUNCTION notify_partner_instant_push()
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
    FROM push_tokens
    WHERE profile = recipient_profile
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

        -- Registrar en push_log para evitar duplicado con daily-push a las 7 AM
        IF dedup_key_val IS NOT NULL AND EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = 'push_log'
        ) THEN
            INSERT INTO push_log (dedup_key, payload)
            VALUES (
                dedup_key_val,
                jsonb_build_object('source', 'instant_trigger', 'type', notif_type, 'sender', sender_profile)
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
