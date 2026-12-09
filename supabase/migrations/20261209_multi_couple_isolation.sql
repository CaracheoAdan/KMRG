-- ============================================================================
-- MIGRACIÓN: AISLAMIENTO MULTI-PAREJA POR `couple_id` + CÓDIGO MAESTRO KMRG-8426
-- ============================================================================
-- 1. Crea el código maestro `KMRG-8426` en `couple_links` para Javier y Karla.
-- 2. Agrega `couple_id UUID` a todas las tablas de datos y migra el 100% de
--    los registros existentes al código `KMRG-8426` (0% pérdida de datos).
-- 3. Cualquier pareja nueva que genere su propio código obtiene un `couple_id`
--    distinto y arranca con su app 100% limpia y aislada por RLS en PostgreSQL.
-- 4. Actualiza claves compuestas y el trigger `notify_partner_instant_push()`
--    para que cada pareja solo reciba notificaciones de su propia pareja.
-- ============================================================================

-- 1. Garantizar que exista el registro maestro de Javier y Karla con código KMRG-8426
INSERT INTO public.couple_links (id, invite_code, status)
VALUES ('00000000-0000-4000-8000-000000008426', 'KMRG-8426', 'pending')
ON CONFLICT (invite_code) DO NOTHING;

-- 1b. Garantizar que exista `couple_states` si aún no se había creado en este proyecto
CREATE TABLE IF NOT EXISTS public.couple_states (
    state_key VARCHAR(120) PRIMARY KEY,
    sender VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Función helper que devuelve el `couple_id` del usuario autenticado actual
CREATE OR REPLACE FUNCTION public.current_couple_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.couple_links
  WHERE auth.uid() IS NOT NULL
    AND (javier_user_id = auth.uid() OR karla_user_id = auth.uid())
  ORDER BY updated_at DESC
  LIMIT 1;
$$;

-- 3. Agregar `couple_id` a todas las tablas, asignar TODOS los datos existentes a KMRG-8426 y fijar DEFAULT
DO $$
DECLARE
  v_founding_couple_id UUID;
  tbl TEXT;
BEGIN
  SELECT id INTO v_founding_couple_id
  FROM public.couple_links
  WHERE invite_code = 'KMRG-8426'
  LIMIT 1;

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
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS couple_id UUID REFERENCES public.couple_links(id) ON DELETE CASCADE', tbl);
      EXECUTE format('UPDATE public.%I SET couple_id = %L WHERE couple_id IS NULL', tbl, v_founding_couple_id);
      EXECUTE format('ALTER TABLE public.%I ALTER COLUMN couple_id SET DEFAULT public.current_couple_id()', tbl);
      EXECUTE format('ALTER TABLE public.%I ALTER COLUMN couple_id SET NOT NULL', tbl);
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (couple_id)', 'idx_' || tbl || '_couple_id', tbl);
    END IF;
  END LOOP;
END $$;

-- 4. Actualizar claves primarias / únicas a claves compuestas por `couple_id` (con guardas IF EXISTS)
DO $$
BEGIN
  -- couple_states: (couple_id, state_key) + Realtime
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'couple_states') THEN
    ALTER TABLE public.couple_states DROP CONSTRAINT IF EXISTS couple_states_pkey;
    ALTER TABLE public.couple_states ADD CONSTRAINT couple_states_pkey PRIMARY KEY (couple_id, state_key);
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'couple_states'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.couple_states;
    END IF;
  END IF;

  -- push_tokens: (couple_id, profile)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'push_tokens') THEN
    ALTER TABLE public.push_tokens DROP CONSTRAINT IF EXISTS push_tokens_pkey;
    ALTER TABLE public.push_tokens ADD CONSTRAINT push_tokens_pkey PRIMARY KEY (couple_id, profile);
  END IF;

  -- daily_answers: (couple_id, question_date, profile)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'daily_answers') THEN
    ALTER TABLE public.daily_answers DROP CONSTRAINT IF EXISTS daily_answers_question_date_profile_key;
    ALTER TABLE public.daily_answers DROP CONSTRAINT IF EXISTS daily_answers_couple_date_profile_key;
    ALTER TABLE public.daily_answers ADD CONSTRAINT daily_answers_couple_date_profile_key UNIQUE (couple_id, question_date, profile);
  END IF;

  -- gratitude_entries: (couple_id, entry_date, profile)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'gratitude_entries') THEN
    ALTER TABLE public.gratitude_entries DROP CONSTRAINT IF EXISTS gratitude_entries_entry_date_profile_key;
    ALTER TABLE public.gratitude_entries DROP CONSTRAINT IF EXISTS gratitude_entries_couple_date_profile_key;
    ALTER TABLE public.gratitude_entries ADD CONSTRAINT gratitude_entries_couple_date_profile_key UNIQUE (couple_id, entry_date, profile);
  END IF;

  -- quiz_attempts: (couple_id, question_id, profile)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'quiz_attempts') THEN
    ALTER TABLE public.quiz_attempts DROP CONSTRAINT IF EXISTS quiz_attempts_question_id_profile_key;
    ALTER TABLE public.quiz_attempts DROP CONSTRAINT IF EXISTS quiz_attempts_couple_question_profile_key;
    ALTER TABLE public.quiz_attempts ADD CONSTRAINT quiz_attempts_couple_question_profile_key UNIQUE (couple_id, question_id, profile);
  END IF;
END $$;

-- 5. Aislamiento estricto por pareja vía RLS en todas las tablas de datos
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
        'CREATE POLICY %I ON public.%I FOR ALL USING (couple_id = public.current_couple_id()) WITH CHECK (couple_id = public.current_couple_id())',
        'KMRG aislamiento por pareja en ' || tbl,
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- 6. Actualizar trigger de push instantáneo para buscar el token dentro del mismo `couple_id`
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
