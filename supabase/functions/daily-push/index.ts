// ============================================================================
// SUPABASE EDGE FUNCTION: daily-push
// Ejecutada diariamente por pg_cron a las 07:00 AM (America/Mexico_City).
// Busca:
//   1. Cartas desbloqueadas hoy (scheduled_date = HOY) aún no leídas.
//   2. Fechas importantes (important_dates) cuyo mes/día coincida con hoy.
//   3. Eventos del calendario compartido (couple_events) programados para hoy.
// Envía notificaciones remotas vía Expo Push API garantizando idempotencia
// mediante la tabla `push_log`.
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface PushTokenRow {
  couple_id?: string | null;
  profile: string;
  token: string;
}

interface MessageRow {
  id: string;
  couple_id?: string | null;
  sender: string;
  recipient: string;
  scheduled_date: string;
}

interface ImportantDateRow {
  id: string;
  couple_id?: string | null;
  title: string;
  kind?: string;
  date: string;
  recurring_yearly: boolean;
}

interface CoupleEventRow {
  id: string;
  couple_id?: string | null;
  title: string;
  event_date: string;
  event_time: string;
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  const maxLen = Math.max(bufA.length, bufB.length);
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0);
  }
  return diff === 0;
}

function getMexicoCityToday(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()); // YYYY-MM-DD
}

Deno.serve(async (req: Request) => {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Faltan variables SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // Verificación obligatoria (fail-closed) en tiempo constante: exige x-cron-secret válido o Bearer service_role desde pg_cron
    const cronSecret = Deno.env.get('CRON_SECRET');
    const provided = req.headers.get('x-cron-secret') ?? '';
    const authHeader = req.headers.get('authorization') ?? '';
    const hasValidCronSecret = Boolean(cronSecret && provided && timingSafeEqual(provided, cronSecret));
    const hasValidServiceRole = Boolean(
      serviceRoleKey && authHeader && timingSafeEqual(authHeader, `Bearer ${serviceRoleKey}`)
    );

    if (!hasValidCronSecret && !hasValidServiceRole) {
      return new Response(JSON.stringify({ error: 'No autorizado' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const todayStr = getMexicoCityToday();
    const todayMonthDay = todayStr.slice(5); // MM-DD

    // 1. Obtener tokens push activos agrupados por (couple_id, profile) y por couple_id
    const { data: tokenRows, error: tokenErr } = await supabase
      .from('push_tokens')
      .select('couple_id, profile, token');
    if (tokenErr) {
      console.error('[daily-push] Error leyendo push_tokens:', tokenErr.message);
      throw new Error(`Error leyendo push_tokens: ${tokenErr.message}`);
    }

    const tokensByCoupleAndProfile = new Map<string, string[]>();
    const tokensByCouple = new Map<string, Set<string>>();
    for (const row of (tokenRows ?? []) as PushTokenRow[]) {
      if (!row.token) continue;
      const cid = row.couple_id || 'default';
      const key = `${cid}:${row.profile}`;
      const list = tokensByCoupleAndProfile.get(key) ?? [];
      list.push(row.token);
      tokensByCoupleAndProfile.set(key, list);

      const coupleSet = tokensByCouple.get(cid) ?? new Set<string>();
      coupleSet.add(row.token);
      tokensByCouple.set(cid, coupleSet);
    }

    const getCoupleTokens = (coupleId?: string | null): string[] =>
      Array.from(tokensByCouple.get(coupleId || 'default') ?? []);

    const getProfileTokens = (coupleId: string | null | undefined, profile: string): string[] =>
      tokensByCoupleAndProfile.get(`${coupleId || 'default'}:${profile}`) ?? [];

    const notificationsToSend: Array<{
      dedupKey: string;
      to: string[];
      title: string;
      body: string;
      data: Record<string, unknown>;
    }> = [];

    // 2. Cartas programadas para hoy no leídas
    const { data: todayMessages, error: msgErr } = await supabase
      .from('messages')
      .select('id, couple_id, sender, recipient, scheduled_date')
      .eq('scheduled_date', todayStr)
      .eq('is_read', false);
    if (msgErr) {
      console.warn('[daily-push] Error leyendo messages:', msgErr.message);
    }

    for (const msg of (todayMessages ?? []) as MessageRow[]) {
      const recipient = msg.recipient === 'Ella' ? 'Karla' : msg.recipient || 'Karla';
      const senderDisplay = msg.sender === 'Karla' ? 'Karlita' : msg.sender || 'Javier';
      const targetTokens = getProfileTokens(msg.couple_id, recipient);

      if (targetTokens.length > 0) {
        notificationsToSend.push({
          dedupKey: `daily_letter:${msg.id}:${todayStr}`,
          to: targetTokens,
          title: '💌 ¡Tienes una carta nueva hoy!',
          body: `${senderDisplay} dejó una sorpresa especial lista para abrir hoy ❤️`,
          data: { type: 'daily_letter', messageId: msg.id, scheduledDate: todayStr },
        });
      }
    }

    // 3. Fechas importantes (aniversarios, mesiversarios, cumpleaños, etc.)
    const { data: importantDates, error: datesErr } = await supabase
      .from('important_dates')
      .select('id, couple_id, title, kind, date, recurring_yearly');
    if (datesErr) {
      console.warn('[daily-push] Error leyendo important_dates:', datesErr.message);
    }

    const todayDay = todayStr.slice(8, 10); // DD

    for (const item of (importantDates ?? []) as ImportantDateRow[]) {
      const itemDateStr = String(item.date);
      const matchesToday =
        item.kind === 'monthiversary'
          ? itemDateStr.slice(8, 10) === todayDay && itemDateStr <= todayStr
          : item.recurring_yearly
          ? itemDateStr.slice(5) === todayMonthDay
          : itemDateStr === todayStr;

      const coupleTokens = getCoupleTokens(item.couple_id);
      if (matchesToday && coupleTokens.length > 0) {
        const icon =
          item.kind === 'birthday'
            ? '🎂'
            : item.kind === 'anniversary'
            ? '💍'
            : item.kind === 'monthiversary'
            ? '💕'
            : '🎉';
        notificationsToSend.push({
          dedupKey: `important_date:${item.id}:${todayStr}`,
          to: coupleTokens,
          title: `${icon} ¡Hoy es un día especial!`,
          body: `Hoy celebramos: ${item.title} 💖`,
          data: { type: 'important_date', importantDateId: item.id, date: todayStr },
        });
      }
    }

    // 4. Eventos del calendario compartido para hoy
    const { data: coupleEvents, error: eventsErr } = await supabase
      .from('couple_events')
      .select('id, couple_id, title, event_date, event_time')
      .eq('event_date', todayStr);
    if (eventsErr) {
      console.warn('[daily-push] Error leyendo couple_events:', eventsErr.message);
    }

    for (const ev of (coupleEvents ?? []) as CoupleEventRow[]) {
      const coupleTokens = getCoupleTokens(ev.couple_id);
      if (coupleTokens.length > 0) {
        const timePart = ev.event_time ? ` a las ${ev.event_time}` : '';
        notificationsToSend.push({
          dedupKey: `couple_event:${ev.id}:${todayStr}`,
          to: coupleTokens,
          title: '📅 Cita en nuestro calendario hoy',
          body: `${ev.title}${timePart} ✨`,
          data: { type: 'couple_event', eventId: ev.id, date: todayStr },
        });
      }
    }

    // 5. "Un día como hoy" (aniversario anual de recuerdos/fotos en milestones)
    const { data: milestones, error: milestonesErr } = await supabase
      .from('milestones')
      .select('id, couple_id, title, date');
    if (milestonesErr) {
      console.warn('[daily-push] Error leyendo milestones:', milestonesErr.message);
    }

    const currentYear = Number(todayStr.slice(0, 4));
    for (const m of (milestones ?? []) as Array<{ id: string; couple_id?: string | null; title: string; date: string }>) {
      const mDate = String(m.date || '');
      const mYear = Number(mDate.slice(0, 4));
      const coupleTokens = getCoupleTokens(m.couple_id);
      if (mDate.slice(5) === todayMonthDay && mYear > 0 && mYear < currentYear && coupleTokens.length > 0) {
        const yearsAgo = currentYear - mYear;
        const yearsLabel = yearsAgo === 1 ? 'Hace 1 año' : `Hace ${yearsAgo} años`;
        notificationsToSend.push({
          dedupKey: `on_this_day:${m.id}:${todayStr}`,
          to: coupleTokens,
          title: `⏳ Un día como hoy (${yearsLabel})`,
          body: `Recuerdo guardado: ${m.title} 💖`,
          data: { type: 'on_this_day', milestoneId: m.id, date: mDate },
        });
      }
    }

    let sentCount = 0;
    let skippedCount = 0;

    for (const item of notificationsToSend) {
      // Verificar idempotencia antes de enviar para permitir reintentos si Expo Push API falla
      const { data: existingLog } = await supabase
        .from('push_log')
        .select('id')
        .eq('dedup_key', item.dedupKey)
        .maybeSingle();

      if (existingLog) {
        skippedCount += 1;
        continue;
      }

      const expoPayloads = item.to.map((token) => ({
        to: token,
        sound: 'default',
        title: item.title,
        body: item.body,
        data: item.data,
        priority: 'high',
      }));

      const expoRes = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(expoPayloads),
      });

      if (expoRes.ok) {
        let okTickets = 0;
        const staleTokens: string[] = [];
        try {
          const expoJson = await expoRes.json();
          const tickets = Array.isArray(expoJson?.data)
            ? expoJson.data
            : expoJson?.data
            ? [expoJson.data]
            : [];
          tickets.forEach((ticket: any, idx: number) => {
            if (ticket?.status === 'ok') {
              okTickets += 1;
            } else if (ticket?.details?.error === 'DeviceNotRegistered' && item.to[idx]) {
              staleTokens.push(item.to[idx]);
            }
          });
        } catch {
          okTickets = expoPayloads.length;
        }

        if (staleTokens.length > 0) {
          const { error: delErr } = await supabase.from('push_tokens').delete().in('token', staleTokens);
          if (delErr) {
            console.warn('[daily-push] Error limpiando tokens obsoletos:', delErr.message);
          }
        }

        if (okTickets > 0) {
          sentCount += okTickets;
          const { error: logErr } = await supabase.from('push_log').upsert(
            [
              {
                dedup_key: item.dedupKey,
                payload: { title: item.title, body: item.body, data: item.data },
              },
            ],
            { onConflict: 'dedup_key', ignoreDuplicates: true },
          );
          if (logErr) {
            console.warn('[daily-push] Error guardando push_log:', logErr.message);
          }
        }
      } else {
        const errText = await expoRes.text().catch(() => '');
        console.error(
          `[daily-push] Expo Push API respondió ${expoRes.status} para ${item.dedupKey}: ${errText}`
        );
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        date: todayStr,
        sent: sentCount,
        skipped: skippedCount,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        success: false,
        error: err instanceof Error ? err.message : 'Error interno en daily-push',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});
