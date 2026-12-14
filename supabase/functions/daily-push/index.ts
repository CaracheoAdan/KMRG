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

async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const bufA = new Uint8Array(hashA);
  const bufB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bufA.length; i += 1) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

const PAGE_SIZE = 1000;
const EXPO_PUSH_TIMEOUT_MS = 10_000;
const EXPO_PUSH_CHUNK_SIZE = 100;

async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => Promise<{ data: T[] | null; error: { message: string } | null }>,
  label: string,
): Promise<T[]> {
  const all: T[] = [];
  for (let offset = 0; offset < 50_000; offset += PAGE_SIZE) {
    const { data, error } = await fetchPage(offset, offset + PAGE_SIZE - 1);
    if (error) {
      console.warn(`[daily-push] Error leyendo ${label} (offset ${offset}):`, error.message);
      break;
    }
    const batch = data ?? [];
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return all;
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
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', Allow: 'POST' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Configuración interna incompleta' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // Verificación obligatoria (fail-closed) en tiempo constante (SHA-256 32B): exige x-cron-secret válido o Bearer service_role desde pg_cron
    const cronSecret = Deno.env.get('CRON_SECRET');
    const provided = req.headers.get('x-cron-secret') ?? '';
    const authHeader = req.headers.get('authorization') ?? '';
    const hasValidCronSecret = Boolean(
      cronSecret && provided && (await timingSafeEqual(provided, cronSecret))
    );
    const hasValidServiceRole = Boolean(
      serviceRoleKey && authHeader && (await timingSafeEqual(authHeader, `Bearer ${serviceRoleKey}`))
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

    // 1. Obtener tokens push activos (paginados) agrupados estrictamente por couple_id
    const tokenRows = await fetchAllRows<PushTokenRow>(
      (from, to) =>
        supabase
          .from('push_tokens')
          .select('couple_id, profile, token')
          .not('couple_id', 'is', null)
          .range(from, to),
      'push_tokens',
    );

    const tokensByCoupleAndProfile = new Map<string, string[]>();
    const tokensByCouple = new Map<string, Set<string>>();
    for (const row of tokenRows) {
      if (!row.token || !row.couple_id) continue;
      const cid = row.couple_id;
      const key = `${cid}:${row.profile}`;
      const list = tokensByCoupleAndProfile.get(key) ?? [];
      list.push(row.token);
      tokensByCoupleAndProfile.set(key, list);

      const coupleSet = tokensByCouple.get(cid) ?? new Set<string>();
      coupleSet.add(row.token);
      tokensByCouple.set(cid, coupleSet);
    }

    const getCoupleTokens = (coupleId?: string | null): string[] =>
      coupleId ? Array.from(tokensByCouple.get(coupleId) ?? []) : [];

    const getProfileTokens = (coupleId: string | null | undefined, profile: string): string[] =>
      coupleId ? tokensByCoupleAndProfile.get(`${coupleId}:${profile}`) ?? [] : [];

    const notificationsToSend: Array<{
      dedupKey: string;
      to: string[];
      title: string;
      body: string;
      data: Record<string, unknown>;
    }> = [];

    // 2. Cartas programadas para hoy no leídas (paginadas)
    const todayMessages = await fetchAllRows<MessageRow>(
      (from, to) =>
        supabase
          .from('messages')
          .select('id, couple_id, sender, recipient, scheduled_date')
          .eq('scheduled_date', todayStr)
          .eq('is_read', false)
          .range(from, to),
      'messages',
    );

    for (const msg of todayMessages) {
      if (!msg.couple_id) continue;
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

    // 3. Fechas importantes (paginadas)
    const importantDates = await fetchAllRows<ImportantDateRow>(
      (from, to) =>
        supabase
          .from('important_dates')
          .select('id, couple_id, title, kind, date, recurring_yearly')
          .range(from, to),
      'important_dates',
    );

    const todayDay = todayStr.slice(8, 10); // DD

    for (const item of importantDates) {
      if (!item.couple_id) continue;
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

    // 4. Eventos del calendario compartido para hoy (paginados)
    const coupleEvents = await fetchAllRows<CoupleEventRow>(
      (from, to) =>
        supabase
          .from('couple_events')
          .select('id, couple_id, title, event_date, event_time')
          .eq('event_date', todayStr)
          .range(from, to),
      'couple_events',
    );

    for (const ev of coupleEvents) {
      if (!ev.couple_id) continue;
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

    // 5. "Un día como hoy" (paginado)
    const milestones = await fetchAllRows<{ id: string; couple_id?: string | null; title: string; date: string }>(
      (from, to) =>
        supabase
          .from('milestones')
          .select('id, couple_id, title, date')
          .range(from, to),
      'milestones',
    );

    const currentYear = Number(todayStr.slice(0, 4));
    for (const m of milestones) {
      if (!m.couple_id) continue;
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
      // Reclamar idempotencia atómicamente en push_log ANTES de enviar para evitar race conditions
      const { data: claimed, error: claimErr } = await supabase
        .from('push_log')
        .upsert(
          [
            {
              dedup_key: item.dedupKey,
              payload: { title: item.title, body: item.body, data: item.data },
            },
          ],
          { onConflict: 'dedup_key', ignoreDuplicates: true },
        )
        .select('id');

      if (claimErr) {
        console.warn(`[daily-push] Error reclamando push_log (${item.dedupKey}):`, claimErr.message);
        continue;
      }

      if (!claimed || claimed.length === 0) {
        skippedCount += 1;
        continue;
      }

      const claimedId = claimed[0]?.id;
      let okTickets = 0;
      const staleTokens: string[] = [];
      let hadNetworkFailure = false;

      for (let i = 0; i < item.to.length; i += EXPO_PUSH_CHUNK_SIZE) {
        const chunkTokens = item.to.slice(i, i + EXPO_PUSH_CHUNK_SIZE);
        const expoPayloads = chunkTokens.map((token) => ({
          to: token,
          sound: 'default',
          title: item.title,
          body: item.body,
          data: item.data,
          priority: 'high',
        }));

        try {
          const expoRes = await fetch(EXPO_PUSH_URL, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(expoPayloads),
            signal: AbortSignal.timeout(EXPO_PUSH_TIMEOUT_MS),
          });

          if (expoRes.ok) {
            try {
              const expoJson = await expoRes.json();
              const tickets = Array.isArray(expoJson?.data)
                ? expoJson.data
                : expoJson?.data
                ? [expoJson.data]
                : [];
              tickets.forEach((ticket: { status?: string; details?: { error?: string } }, idx: number) => {
                if (ticket?.status === 'ok') {
                  okTickets += 1;
                } else if (ticket?.details?.error === 'DeviceNotRegistered' && chunkTokens[idx]) {
                  staleTokens.push(chunkTokens[idx]);
                }
              });
            } catch {
              okTickets += expoPayloads.length;
            }
          } else {
            hadNetworkFailure = true;
            const errText = await expoRes.text().catch(() => '');
            console.error(
              `[daily-push] Expo Push API respondió ${expoRes.status} para ${item.dedupKey}: ${errText}`,
            );
          }
        } catch (fetchErr) {
          hadNetworkFailure = true;
          console.error(`[daily-push] Timeout o error de red enviando ${item.dedupKey}:`, fetchErr);
        }
      }

      if (staleTokens.length > 0) {
        const { error: delErr } = await supabase.from('push_tokens').delete().in('token', staleTokens);
        if (delErr) {
          console.warn('[daily-push] Error limpiando tokens obsoletos:', delErr.message);
        }
      }

      if (okTickets > 0) {
        sentCount += okTickets;
      } else if (hadNetworkFailure && claimedId) {
        // Liberar el claim para permitir reintento si Expo falló por red/timeout
        await supabase.from('push_log').delete().eq('id', claimedId);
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
    console.error('[daily-push] Error inesperado:', err);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Internal server error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});
