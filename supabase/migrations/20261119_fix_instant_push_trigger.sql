-- ============================================================================
-- MIGRACIÓN: CORRECCIÓN DEL TRIGGER DE PUSH INSTANTÁNEO (pg_net)
-- ============================================================================
-- 1. Fija `SET search_path = public` en la función SECURITY DEFINER.
-- 2. En `messages`, enruta la notificación usando `NEW.recipient` (normalizando
--    'Ella' -> 'Karla') en lugar de deducirlo de `NEW.sender`.
-- 3. Normaliza `sender_profile` ('Ella' -> 'Karla') en todos los eventos.
-- 4. Agrega soporte real y trigger para `milestones` (nuevos recuerdos).
-- ============================================================================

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
BEGIN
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
        IF NEW.scheduled_date > (NOW() AT TIME ZONE 'America/Mexico_City')::date THEN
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

    -- Buscar token push del destinatario en la tabla dedicada `push_tokens`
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
    END IF;

    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        -- Nunca bloquear el INSERT principal si pg_net no está activo o falla la red
        RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'milestones') THEN
        DROP TRIGGER IF EXISTS trg_instant_push_milestones ON milestones;
        CREATE TRIGGER trg_instant_push_milestones
            AFTER INSERT ON milestones
            FOR EACH ROW
            EXECUTE FUNCTION notify_partner_instant_push();
    END IF;
END $$;
